/**
 * As respostas dos leads (decisao do dono, 28/11/2026): o sistema le o que chega no WhatsApp
 * conectado e move o lead no funil. **Nao responde nada**: quem conversa e a pessoa, pelo
 * celular. Desfaz a regra antiga de "o sistema so manda a primeira mensagem e nao le
 * resposta".
 *
 *  - Resposta de verdade: Contatado vai para Negociando.
 *  - Pedido para parar ("nao tenho interesse", "me tira da lista"): vai para Descartado.
 *  - Resposta automatica de empresa (horario de atendimento, "em breve retornaremos"): fica
 *    guardada, mas nao conta como resposta.
 *  - Mensagem que a propria pessoa mandou pelo celular para um lead em Novo: Contatado.
 *
 * So le enquanto a tela esta ligada (e ela que mantem a conexao). O que chegou com a tela
 * fechada o WhatsApp entrega quando ela liga de novo.
 *
 * As frases de "parar" e de resposta automatica vieram do Garimpo
 * (github.com/Willclaf/garimpo, MIT) e foram aumentadas.
 */
import { lerNegocios, gravarNegocios } from "./arquivos.mjs";
import { etapaDe, moverNoFunil } from "./funil.mjs";
import { variantes } from "./telefone.mjs";

const PARAR = new RegExp(
  [
    "n[aã]o (tenho|temos|tem) (mais )?interesse", "sem interesse",
    // "nao quero" sim; "nao quero perder essa promocao" nao. "Nao preciso" sim; "nao precisa ser hoje" nao.
    "n[aã]o (quero|queremos)\\b(?! (perder|deixar|esperar|ficar sem))", "n[aã]o (preciso|precisamos|necessito|necessitamos)\\b",
    // "para" sozinho e preposicao: so conta "pare", "pode parar", "parar de mandar" e "parar" sozinho.
    "\\bpare\\b", "pode parar", "\\bparar? de (me )?(mandar|enviar|chamar|ligar)", "^\\s*parar?\\s*[.!]*\\s*$",
    // "remova meu numero" sim; "voces fazem remocao de tatuagem?" nao.
    "remov\\w* (meu|o meu|esse|este|o|nosso) (n[uú]mero|contato|telefone)", "remov\\w* (da|dessa|desta) lista", "descadastr",
    "me (tira|tire|exclu)", "(tira|tire|exclua|retire) (meu|o meu|esse|este|nosso) (n[uú]mero|contato)",
    // "nao me mande mais" sim; "ainda nao mandaram o orcamento?" nao.
    "n[aã]o me (mande|mandem|envie|enviem|chame|chamem|ligue|liguem)", "n[aã]o (mande|mandem|envie|enviem) mais",
    "bloque", "spam", "n[aã]o autorizei", "como (conseguiu|pegou|conseguiram|pegaram) (meu|esse|o meu) n[uú]mero",
  ].join("|"),
  "i",
);

const AUTOMATICA = new RegExp(
  [
    "hor[aá]rio de (funcionamento|atendimento)", "nosso hor[aá]rio", "fora do (nosso )?hor[aá]rio", "no momento n[aã]o (estamos|podemos|conseguimos)",
    "estamos (fechados|ausentes)", "retornaremos", "responderemos", "mensagem autom[aá]tica", "resposta autom[aá]tica",
    "obrigad[oa] (por|pelo) (entrar em |seu |o )?contato", "agradecemos (o |seu |pelo |a sua )?(contato|mensagem)", "\\b(seja|sejam) (muito )?bem[- ]?vind[oa]", "bem[- ]vind[oa]\\(",
    "em breve (um|nosso|nossa|retorn|respond|entraremos)", "aguarde (que |um |nosso |nossa |o )?(atendente|atendimento|retorno)",
    "digite (o n[uú]mero|a op[cç][aã]o|1)", "escolha uma (das )?op[cç]", "selecione uma (das )?op[cç]",
    "(vou|vamos|irei) (chamar|transferir|encaminhar|direcionar)[^.!?]{0,30}(algu[eé]m|atendente|setor|equipe)",
    "(um|uma) (de nossos |de nossas |dos nossos |das nossas )?(atendentes?|especialistas?|consultor[ae]?s?) (ir[aá]|vai|entrar[aá]|j[aá] vai)",
    "(logo|em instantes|em breve|assim que poss[ií]vel|t[aã]o r[aá]pido quanto poss[ií]vel)[^.!?]{0,40}(atend|respond|retorn)",
    "assistente virtual", "atendimento (virtual|autom[aá]tico)", "deixe (a )?sua mensagem",
    "para (que possamos|podermos) (te |lhe )?(atend|ajud)", "(poderia|pode) (nos )?informar (o )?seu nome",
  ].join("|"),
  "i",
);

/** Resposta que chega tao rapido nao foi escrita por gente: e mensagem automatica. */
const RAPIDA_DEMAIS_MS = 10_000;
/** Os robos mandam varias mensagens em fila: a que vem colada numa automatica tambem e. */
const COLADA_MS = 8_000;

/** "parar", "automatica" ou "resposta". */
export function classificar(texto, msDepoisDoEnvio = Infinity) {
  const limpo = String(texto ?? "").trim();
  if (limpo && PARAR.test(limpo)) return "parar";
  if (AUTOMATICA.test(limpo)) return "automatica";
  if (msDepoisDoEnvio >= 0 && msDepoisDoEnvio < RAPIDA_DEMAIS_MS) return "automatica";
  return "resposta";
}

/**
 * O lead daquele endereco do WhatsApp ou daquele telefone (com ou sem o 9). Dois negocios do
 * Maps podem ter o mesmo telefone (filiais, cadastro repetido): vale primeiro o endereco que o
 * envio guardou, depois quem ja foi contatado, e so entao quem esta em Novo.
 */
export function acharLead(negocios, { telefones = [], jid = "" }) {
  if (jid) {
    const peloEndereco = negocios.find((n) => n.jid === jid);
    if (peloEndereco) return peloEndereco;
  }
  const procurados = new Set(telefones.flatMap((t) => variantes(t)));
  const doTelefone = negocios.filter((n) => n.telefone && variantes(n.telefone).some((v) => procurados.has(v)));
  return doTelefone.find((n) => etapaDe(n) !== "novo") ?? doTelefone[0] ?? null;
}

const MAX_RESPOSTAS = 30;

/**
 * Aplica uma mensagem no lead. Mexe no negocio e devolve o que aconteceu ("negociando",
 * "descartado", "automatica", "resposta", "contatado") ou null quando nada mudou.
 * mensagem: { id, em (ISO), texto, deMim }.
 */
export function aplicarMensagem(negocio, mensagem) {
  const respostas = negocio.respostas ?? [];
  if (mensagem.id && respostas.some((r) => r.id === mensagem.id)) return null;
  const etapa = etapaDe(negocio);

  // A propria pessoa mandou, pelo celular, para quem ainda estava em Novo.
  if (mensagem.deMim) {
    if (etapa !== "novo") return null;
    if (negocio.busca?.em && mensagem.em < negocio.busca.em) return null;
    moverNoFunil(negocio, "contatado", new Date(mensagem.em));
    negocio.historico.at(-1).motivo = "você mandou mensagem pelo celular";
    return "contatado";
  }

  // So conta o que chegou depois do primeiro contato: conversa antiga nao e resposta.
  const contatoEm = negocio.enviadoEm ?? negocio.etapaEm;
  if (etapa === "novo" || !contatoEm || mensagem.em < contatoEm) return null;

  let tipo = classificar(mensagem.texto, new Date(mensagem.em) - new Date(negocio.enviadoEm ?? 0));
  const anterior = respostas.at(-1);
  if (tipo === "resposta" && anterior?.tipo === "automatica" && Math.abs(new Date(mensagem.em) - new Date(anterior.em)) < COLADA_MS) tipo = "automatica";
  negocio.respostas = [...respostas, { id: mensagem.id, em: mensagem.em, texto: String(mensagem.texto ?? "").slice(0, 600), tipo }].slice(-MAX_RESPOSTAS);
  if (tipo === "automatica") return "automatica";

  negocio.respondeuEm = mensagem.em;
  if (tipo === "parar" && etapa !== "fechado" && etapa !== "descartado") {
    moverNoFunil(negocio, "descartado", new Date(mensagem.em));
    negocio.historico.at(-1).motivo = "pediu para não receber mais";
    return "descartado";
  }
  if (etapa === "contatado") {
    moverNoFunil(negocio, "negociando", new Date(mensagem.em));
    negocio.historico.at(-1).motivo = "respondeu";
    return "negociando";
  }
  return "resposta";
}

/**
 * Troca a leitura de uma resposta ja guardada: "automatica" (a IA ou a pessoa viu que era robo)
 * ou "resposta" (era gente). O funil acompanha, mas so desfaz o que a propria resposta fez:
 * quem a pessoa moveu depois fica onde esta. Devolve o problema, ou null.
 */
export function corrigirResposta(negocio, id, tipo) {
  const resposta = (negocio.respostas ?? []).find((r) => r.id === id);
  if (!resposta || !["automatica", "resposta"].includes(tipo)) return "não tem essa resposta";
  if (resposta.tipo === tipo) return null;
  resposta.tipo = tipo;
  const deGente = negocio.respostas.filter((r) => r.tipo !== "automatica").at(-1);
  if (deGente) negocio.respondeuEm = deGente.em;
  else delete negocio.respondeuEm;

  if (tipo === "resposta" && etapaDe(negocio) === "contatado") {
    moverNoFunil(negocio, "negociando", new Date(resposta.em));
    negocio.historico.at(-1).motivo = "respondeu";
  }
  const ultima = negocio.historico?.at(-1);
  if (!deGente && etapaDe(negocio) === "negociando" && ultima?.motivo === "respondeu" && ultima.para === "negociando") {
    negocio.historico.pop();
    negocio.etapa = ultima.de;
    negocio.etapaEm = negocio.historico.at(-1)?.em ?? negocio.enviadoEm;
  }
  return null;
}

/** O mesmo, lendo e gravando o arquivo. */
export function corrigirNoArquivo(n, id, tipo) {
  const negocios = lerNegocios();
  const negocio = negocios.find((o) => o.n === Number(n));
  if (!negocio) return "não existe";
  const problema = corrigirResposta(negocio, id, tipo);
  if (!problema) gravarNegocios(negocios);
  return problema;
}

/**
 * Le os leads, aplica as mensagens que chegaram e grava. Devolve o que aconteceu, para a tela
 * avisar: [{ n, nome, resultado, texto }].
 */
export function receber(mensagens) {
  const negocios = lerNegocios();
  const feitos = [];
  for (const m of mensagens) {
    // Reacao, aviso de sistema e mensagem apagada nao tem texto: nao sao resposta.
    if (!m.deMim && !m.texto) continue;
    const negocio = acharLead(negocios, m);
    if (!negocio) continue;
    const resultado = aplicarMensagem(negocio, m);
    if (resultado) feitos.push({ id: m.id, n: negocio.n, nome: negocio.nome, resultado, texto: m.texto, em: m.em });
  }
  if (feitos.length) gravarNegocios(negocios);
  return feitos;
}

/** O texto de uma mensagem do Baileys, ou como a pessoa le o tipo dela. */
export function textoDaMensagem(conteudo) {
  const m = conteudo?.ephemeralMessage?.message ?? conteudo?.viewOnceMessage?.message ?? conteudo ?? {};
  return (
    m.conversation ??
    m.extendedTextMessage?.text ??
    m.imageMessage?.caption ??
    m.videoMessage?.caption ??
    m.documentMessage?.caption ??
    m.buttonsResponseMessage?.selectedDisplayText ??
    m.listResponseMessage?.title ??
    (m.audioMessage ? "[áudio]" : m.imageMessage ? "[imagem]" : m.videoMessage ? "[vídeo]" : m.documentMessage ? "[documento]" : m.stickerMessage ? "[figurinha]" : m.contactMessage ? "[contato]" : m.locationMessage ? "[localização]" : m.reactionMessage ? null : "")
  );
}
