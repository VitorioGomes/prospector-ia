/**
 * Conexao com o WhatsApp para a prospeccao, pelo Baileys.
 *
 * E uma conexao propria, em pasta propria (dados/whatsapp). O numero e escolha da pessoa:
 * pode ser um chip so para prospectar, que protege o numero principal de um bloqueio, ou o
 * mesmo numero do atendimento, ligado aqui como mais um aparelho conectado.
 *
 * Quem usa e a tela (src/servidor.mjs), que fica aberta: por isso a conexao e uma so, de
 * vida longa, e se religa sozinha quando cai.
 */
import { existsSync, readFileSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import makeWASocket, { Browsers, DisconnectReason, fetchLatestBaileysVersion, useMultiFileAuthState } from "baileys";
import pino from "pino";
import QRCode from "qrcode";
import { caminhos } from "./arquivos.mjs";
import { textoDaMensagem } from "./respostas.mjs";
import { variantes } from "./telefone.mjs";

const MAX_TENTATIVAS = 5;

// A biblioteca de criptografia que o Baileys usa (libsignal) escreve no console a sessao
// inteira, com as chaves, a cada troca de sessao. Isso iria parar em dados/tela.log, que a
// pessoa pode mandar para o suporte. Nada disso e registrado.
const DA_LIBSIGNAL =
  /^(Closing session|Opening session|Removing old closed session|Migrating session|Session already|Closing open session|Decrypted message with closed session|Failed to decrypt message with any known session|Session error|V1 session storage migration error)/;
for (const nivel of ["info", "warn", "error"]) {
  const original = console[nivel].bind(console);
  console[nivel] = (...partes) => {
    if (typeof partes[0] === "string" && DA_LIBSIGNAL.test(partes[0])) return;
    original(...partes);
  };
}

/**
 * fase: "desligado" | "ligando" | "qr" | "conectado"
 * qr: a imagem do QR Code (data URL), so na fase "qr"
 * aviso: por que desligou, para a pessoa ler
 */
const estado = { fase: "desligado", qr: null, numero: "", aviso: "", restricao: null };
/** Quem quer saber das mensagens que chegam (o leitor de respostas). Recebe uma lista. */
let aoChegar = null;

/** Registra quem recebe as mensagens novas: fn([{ id, em, texto, deMim, jid, telefones }]). */
export function aoReceberMensagens(fn) {
  aoChegar = fn;
}

/**
 * A restricao do WhatsApp a conversas novas ("reachout timelock"): o numero continua
 * conversando com quem ja falou com ele, mas nao pode comecar conversa. O envio para
 * enquanto ela durar. Devolve { ate } ou null.
 */
export function restricaoAtiva(agora = new Date()) {
  const r = estado.restricao;
  if (!r) return null;
  if (r.ate && new Date(r.ate) <= agora) {
    estado.restricao = null;
    return null;
  }
  return r;
}
let socket = null;
let tentativas = 0;
/** Cada tentativa tem um numero. Evento de tentativa antiga e ignorado. */
let geracao = 0;

/** Ja leu o QR Code alguma vez? O arquivo existe desde a primeira tentativa; o "me" so depois de parear. */
export function sessaoExiste() {
  const arquivo = path.join(caminhos.sessao, "creds.json");
  if (!existsSync(arquivo)) return false;
  try {
    return Boolean(JSON.parse(readFileSync(arquivo, "utf8")).me);
  } catch {
    return false;
  }
}

export async function apagarSessao() {
  estado.restricao = null;
  await rm(caminhos.sessao, { recursive: true, force: true });
}

export function situacaoDaConexao() {
  return { ...estado };
}

/** O socket, so quando da para enviar por ele. */
export function socketAtual() {
  return estado.fase === "conectado" ? socket : null;
}

function encerrar(s) {
  try {
    s?.end(undefined);
  } catch {
    /* ja estava fechado */
  }
}

function desligar(aviso) {
  geracao += 1;
  encerrar(socket);
  socket = null;
  estado.fase = "desligado";
  estado.qr = null;
  estado.numero = "";
  estado.aviso = aviso;
  // A restricao fica: ela e do numero, nao da conexao. Sem isso, uma queda de internet com a
  // pergunta ao religar falhando liberaria o envio com o numero ainda restrito. Ela vence
  // sozinha na data, e some quando a sessao e apagada (pode entrar outro numero).
}

/** Comeca a conectar. Sem sessao, o WhatsApp devolve um QR Code, que aparece em situacaoDaConexao(). */
export function ligar() {
  if (estado.fase !== "desligado") return;
  estado.fase = "ligando";
  estado.aviso = "";
  tentativas = 0;
  void tentar();
}

async function tentar() {
  const minha = ++geracao;
  try {
    await mkdir(caminhos.sessao, { recursive: true });
    const { state, saveCreds } = await useMultiFileAuthState(caminhos.sessao);

    let version;
    try {
      ({ version } = await fetchLatestBaileysVersion());
    } catch {
      /* sem internet para consultar: o Baileys usa a versao do pacote */
    }
    if (minha !== geracao) return;

    const s = makeWASocket({
      auth: state,
      version,
      logger: pino({ level: "silent" }),
      // Nome que aparece em "Aparelhos conectados" no celular.
      browser: Browsers.ubuntu("Prospeccao"),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      shouldIgnoreJid: (jid) => jid.endsWith("@g.us") || jid === "status@broadcast",
    });
    socket = s;

    s.ev.on("creds.update", () => void saveCreds());

    // As mensagens que chegam (e as que a pessoa manda pelo celular), para o funil.
    s.ev.on("messages.upsert", ({ messages }) => {
      if (minha !== geracao || !aoChegar) return;
      void traduzir(s, messages ?? [])
        .then((lidas) => lidas.length && aoChegar(lidas))
        .catch((erro) => console.error(new Date().toISOString(), "respostas", erro?.message ?? erro));
    });

    s.ev.on("connection.update", (u) => {
      if (minha !== geracao) return;

      if (u.qr) {
        estado.fase = "qr";
        QRCode.toDataURL(u.qr, { margin: 1, width: 300 }).then((png) => {
          if (minha === geracao && estado.fase === "qr") estado.qr = png;
        });
      }

      if (u.reachoutTimeLock) {
        const r = u.reachoutTimeLock;
        estado.restricao = r.isActive ? { ate: r.timeEnforcementEnds ? new Date(r.timeEnforcementEnds).toISOString() : null, desde: new Date().toISOString() } : null;
      }

      if (u.connection === "open") {
        if (estado.fase !== "conectado") estado.conectadoEm = new Date().toISOString();
        estado.fase = "conectado";
        estado.qr = null;
        estado.numero = (s.user?.id ?? "").split(":")[0].split("@")[0];
        tentativas = 0;
        // Pergunta se o numero ja esta restrito: o aviso de restricao so chega quando muda.
        s.fetchAccountReachoutTimelock?.().catch(() => {});
        return;
      }

      if (u.connection === "close") {
        const motivo = u.lastDisconnect?.error?.output?.statusCode;
        const estavaNoQr = estado.fase === "qr";

        if (motivo === DisconnectReason.loggedOut || motivo === DisconnectReason.forbidden) {
          desligar("O WhatsApp foi desconectado pelo celular. Conecte o número de novo.");
          void apagarSessao();
          return;
        }
        if (motivo === DisconnectReason.connectionReplaced) {
          desligar("Outro programa está usando esta mesma conexão do WhatsApp. Feche o outro e conecte de novo.");
          return;
        }
        // 515 faz parte do pareamento: o WhatsApp manda reiniciar logo depois do QR Code.
        if (motivo === DisconnectReason.restartRequired) {
          encerrar(s);
          estado.fase = "ligando";
          estado.qr = null;
          setTimeout(() => minha === geracao && void tentar(), 300);
          return;
        }
        if (estavaNoQr) {
          desligar("O QR Code venceu sem ser lido. Clique em conectar de novo com o celular na mão.");
          void apagarSessao();
          return;
        }
        tentativas += 1;
        if (tentativas > MAX_TENTATIVAS) {
          desligar("Não consegui conectar ao WhatsApp. Confira a internet e conecte de novo.");
          return;
        }
        encerrar(s);
        estado.fase = "ligando";
        setTimeout(() => minha === geracao && void tentar(), 4000);
      }
    });
  } catch (erro) {
    if (minha !== geracao) return;
    desligar(`Não consegui conectar ao WhatsApp. ${erro?.message ?? ""}`.trim());
  }
}

/** So o que e conversa de uma pessoa: grupo, status e canal ficam de fora. */
const ehConversa = (jid) => /@(s\.whatsapp\.net|lid)$/.test(jid ?? "");
const digitosDe = (jid) => (/@s\.whatsapp\.net$/.test(jid ?? "") ? jid.split("@")[0].split(":")[0] : null);

/**
 * Do formato do Baileys para o do leitor de respostas. O WhatsApp esta trocando o numero por
 * um endereco anonimo (o "lid"): o telefone vem ao lado (remoteJidAlt) ou e pedido ao mapa
 * que o Baileys guarda.
 */
export async function traduzir(s, mensagens) {
  const lidas = [];
  for (const m of mensagens) {
    const jid = m.key?.remoteJid;
    if (!ehConversa(jid) || !m.message || m.message.protocolMessage) continue;
    const telefones = [digitosDe(jid), digitosDe(m.key.remoteJidAlt)].filter(Boolean);
    if (!telefones.length && jid.endsWith("@lid")) {
      const pn = await s.signalRepository?.lidMapping?.getPNForLID?.(jid).catch(() => null);
      if (digitosDe(pn)) telefones.push(digitosDe(pn));
    }
    const segundos = Number(m.messageTimestamp?.low ?? m.messageTimestamp ?? 0);
    lidas.push({
      id: m.key.id,
      em: new Date(segundos ? segundos * 1000 : Date.now()).toISOString(),
      texto: textoDaMensagem(m.message),
      deMim: Boolean(m.key.fromMe),
      jid,
      telefones,
    });
  }
  return lidas;
}

/** Desconecta o numero de vez: sai do "Aparelhos conectados" e apaga a sessao daqui. */
export async function sair() {
  const s = socket;
  if (s && estado.fase === "conectado") await s.logout().catch(() => {});
  desligar("");
  await apagarSessao();
}

/** Fecha a conexao sem desconectar o numero: e o que acontece quando a tela e fechada. */
export function soltar() {
  desligar("");
}

/** O endereco do numero no WhatsApp, com ou sem o 9, ou null quando ele nao tem WhatsApp. */
export async function acharNoWhatsapp(s, numero) {
  const achados = await s.onWhatsApp(...variantes(numero));
  return achados?.find((a) => a.exists)?.jid ?? null;
}
