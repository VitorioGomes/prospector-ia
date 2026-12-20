/**
 * O que se sabe de cada lead alem do que o Maps entrega: o tipo do site, o e-mail e as
 * redes achados no site, a nota de 0 a 100 e as etiquetas do que falta no negocio.
 *
 * Decisao do dono (28/11/2026): a nota tem formula fixa, igual para todo mundo, e mede
 * contato e porte. Ela nao depende do que a pessoa vende: uma nota por nicho ou por oferta
 * tem variaveis demais e quebra facil. O que falta no negocio (sem site, sem Instagram,
 * poucas avaliacoes) fica separado, em etiquetas, para filtrar.
 *
 * A visita ao site e gratuita: le a pagina inicial e procura e-mail e links de redes. So
 * funciona com quem tem site proprio. Ideia e listas de plataformas vindas do Garimpo
 * (github.com/Willclaf/garimpo, MIT).
 */

/** Sobe quando a formula muda: os leads guardados sao recalculados na proxima leitura. */
export const VERSAO_DA_NOTA = 1;

const REDES_SOCIAIS = ["instagram.com", "facebook.com", "fb.com", "tiktok.com", "youtube.com", "twitter.com", "x.com", "linkedin.com", "pinterest."];
const PLATAFORMAS = [
  "ifood.", "ola.click", "cardapioweb", "anota.ai", "goomer", "linktr.ee", "linkme", "beacons.ai", "wa.me", "whatsapp.com",
  "rappi", "aiqfome", "booking.com", "tripadvisor", "doctoralia", "agendor", "trinks", "booksy", "gendo", "cardapio",
  "menudino", "deliverydireto", "delivery.", "getninjas", "sites.google", "wixsite", "negocio.site", "business.site",
  "linkr.bio", "bio.link",
];

/** "proprio", "rede social", "plataforma" ou "nenhum". */
export function tipoDoSite(endereco) {
  const url = String(endereco ?? "").toLowerCase().trim();
  if (!url) return "nenhum";
  let host = url;
  try {
    host = new URL(/^https?:\/\//.test(url) ? url : `https://${url}`).hostname;
  } catch {
    /* fica o texto como veio */
  }
  // Pelo dominio: "x.com" nao pode casar com "box.com".
  const ehDoDominio = (bruto) => {
    const d = bruto.replace(/\.$/, "");
    return host === d || host.endsWith(`.${d}`) || host.startsWith(`${d}.`) || host.includes(`.${d}.`);
  };
  if (REDES_SOCIAIS.some(ehDoDominio)) return "rede social";
  // Plataforma sem ponto no nome ("goomer", "cardapioweb") vale em qualquer parte do dominio.
  if (PLATAFORMAS.some((p) => ehDoDominio(p) || (!p.includes(".") && host.includes(p)))) return "plataforma";
  return "proprio";
}

// ---- Redes e e-mail dentro da pagina --------------------------------------------------------
const PADROES_DE_REDE = {
  instagram: /https?:\/\/(?:www\.)?instagram\.com\/(?!p\/|reel|explore|stories|accounts|share)([A-Za-z0-9_.]{2,30})/i,
  facebook: /https?:\/\/(?:www\.|m\.|pt-br\.)?(?:facebook|fb)\.com\/(?!sharer|share|plugins|tr\b|tr\?|dialog|login|watch|events)([A-Za-z0-9_.\-]{2,80})/i,
  tiktok: /https?:\/\/(?:www\.)?tiktok\.com\/@([A-Za-z0-9_.]{2,30})/i,
  youtube: /https?:\/\/(?:www\.)?youtube\.com\/(@[A-Za-z0-9_.\-]{2,40}|channel\/[A-Za-z0-9_\-]{10,40}|c\/[A-Za-z0-9_\-]{2,40}|user\/[A-Za-z0-9_\-]{2,40})/i,
  linkedin: /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/(company\/[A-Za-z0-9_\-%]{2,80}|in\/[A-Za-z0-9_\-%]{2,80})/i,
};
const BASE_DA_REDE = {
  instagram: (v) => `https://instagram.com/${v}`,
  facebook: (v) => `https://facebook.com/${v}`,
  tiktok: (v) => `https://tiktok.com/@${v}`,
  youtube: (v) => `https://youtube.com/${v}`,
  linkedin: (v) => `https://linkedin.com/${v}`,
};

const EMAIL = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g;
/** E-mails que aparecem em pagina mas nao sao do negocio: imagens, exemplos, servicos de site. */
const EMAIL_FALSO = /\.(png|jpe?g|gif|webp|svg|css|js)$|@(\d+x|example|exemplo|email|seudominio|dominio|sentry|wixpress|sentry-next)\.|^(nome|seu|seuemail|email|usuario)@/i;

/**
 * Perfis que aparecem em pagina de qualquer negocio e nao sao dele: a propria rede, quem fez
 * o site, botoes de compartilhar. Medido em 28/11/2026: um site de academia com um botao
 * "instagram.com/whatsapp".
 */
const PERFIL_GENERICO = /^(whatsapp|instagram|facebook|meta|wix|wixcom|wordpress|hostinger|shopify|nuvemshop|google|youtube|tiktok|linkedin|home|login|share|sharer|intent|explore|profile|pages|groups|people|hashtag|tr)$/i;

/** Procura e-mails e redes no HTML. Sem rede: recebe o texto da pagina. */
export function lerPagina(html) {
  const texto = String(html ?? "");
  const redes = {};
  // Perfil do Facebook sem nome proprio: o numero vem em "profile.php?id=".
  const perfilFb = texto.match(/https?:\/\/(?:www\.|m\.)?facebook\.com\/profile\.php\?id=(\d{5,20})/i);
  if (perfilFb) redes.facebook = `https://facebook.com/profile.php?id=${perfilFb[1]}`;
  for (const [rede, padrao] of Object.entries(PADROES_DE_REDE)) {
    if (redes[rede]) continue;
    const global = new RegExp(padrao.source, "gi");
    for (const achado of texto.matchAll(global)) {
      const valor = achado[1].replace(/[?#].*$/, "").replace(/\/$/, "");
      if (PERFIL_GENERICO.test(valor.replace(/^@|\.php$/g, ""))) continue;
      redes[rede] = BASE_DA_REDE[rede](valor);
      break;
    }
  }
  const emails = [];
  const decodificado = texto.replace(/&#64;|\[at\]|\(at\)/gi, "@").replace(/%40/g, "@");
  for (const bruto of decodificado.match(EMAIL) ?? []) {
    const email = bruto.toLowerCase().replace(/^mailto:/, "").replace(/\.$/, "");
    if (EMAIL_FALSO.test(email) || emails.includes(email)) continue;
    emails.push(email);
    if (emails.length >= 3) break;
  }
  return { emails, redes };
}

/** A rede que o proprio site do Maps ja e (o "site" e um link do Instagram, por exemplo). */
export function redeDoEndereco(endereco) {
  return lerPagina(String(endereco ?? "").replace(/^(?!https?:\/\/)/, "https://")).redes;
}

const TEMPO_DA_VISITA_MS = 8_000;
const TAMANHO_MAX_DA_PAGINA = 1_500_000;

/** Le a pagina inicial do site. Devolve o HTML, ou null se nao deu. */
export async function baixarPagina(endereco) {
  const url = /^https?:\/\//i.test(endereco) ? endereco : `https://${endereco}`;
  try {
    const resposta = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(TEMPO_DA_VISITA_MS),
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
        "Accept-Language": "pt-BR,pt;q=0.9",
      },
    });
    if (!resposta.ok || !/html/i.test(resposta.headers.get("content-type") ?? "html")) return null;
    const leitor = resposta.body.getReader();
    const partes = [];
    let tamanho = 0;
    while (tamanho < TAMANHO_MAX_DA_PAGINA) {
      const { done, value } = await leitor.read();
      if (done) break;
      partes.push(value);
      tamanho += value.length;
    }
    leitor.cancel().catch(() => {});
    return Buffer.concat(partes).toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Visita o site de cada negocio que tem site proprio e guarda e-mail e redes. Mexe nos
 * negocios. avisar(feitos, total) conta o andamento. Varios sites ao mesmo tempo, para
 * 200 leads nao levarem minutos.
 */
export async function visitarSites(negocios, { avisar = () => {}, aoMesmoTempo = 8, baixar = baixarPagina } = {}) {
  const fila = negocios.filter((n) => n.tipoSite === "proprio" && !n.siteVisitado);
  const total = fila.length;
  let feitos = 0;
  const trabalhar = async () => {
    for (let negocio = fila.shift(); negocio; negocio = fila.shift()) {
      const html = await baixar(negocio.site);
      negocio.siteVisitado = html === null ? "falhou" : "ok";
      if (html !== null) {
        const { emails, redes } = lerPagina(html);
        negocio.emails = [...new Set([...(negocio.emails ?? []), ...emails])].slice(0, 3);
        negocio.redes = { ...redes, ...(negocio.redes ?? {}) };
      }
      negocio.analise = pontuar(negocio);
      avisar(++feitos, total, negocio);
    }
  };
  await Promise.all(Array.from({ length: Math.min(aoMesmoTempo, fila.length) }, trabalhar));
  return feitos;
}

// ---- A nota ---------------------------------------------------------------------------------
export const ETIQUETAS = {
  "sem-site": "Sem site",
  "site-rede-social": "Site é rede social",
  "so-plataforma": "Só plataforma",
  "sem-instagram": "Instagram não achado",
  "nota-baixa": "Nota baixa",
  "poucas-avaliacoes": "Poucas avaliações",
  "sem-horario": "Sem horário no Google",
};

/**
 * Nota de 0 a 100, em tres partes:
 *  - contato (ate 45): celular com WhatsApp vale mais que fixo; e-mail e Instagram somam;
 *  - porte (ate 40): o numero de avaliacoes no Google diz quanto movimento o negocio tem;
 *  - reputacao (ate 15): a nota no Google.
 * Quente a partir de 70, morno a partir de 45, frio abaixo.
 */
export function pontuar(negocio) {
  const motivos = [];
  const somar = (grupo, pontos, texto) => motivos.push({ grupo, pontos, texto });

  // Contato
  if (negocio.celular) somar("contato", 30, "Celular com WhatsApp");
  else if (negocio.telefone) somar("contato", 10, "Só telefone fixo");
  if (negocio.emails?.length) somar("contato", 8, "E-mail achado");
  if (negocio.redes?.instagram) somar("contato", 7, "Instagram achado");

  // Porte
  const avaliacoes = Number(negocio.avaliacoes) || 0;
  const porte = [[500, 40], [200, 32], [100, 25], [50, 18], [20, 10], [5, 5]].find(([minimo]) => avaliacoes >= minimo);
  if (porte) somar("porte", porte[1], `${avaliacoes} avaliações no Google`);
  else somar("porte", 0, avaliacoes ? `Só ${avaliacoes} avaliações` : "Nenhuma avaliação");

  // Reputacao
  const nota = Number(negocio.nota) || 0;
  if (nota) {
    const pontos = nota >= 4.5 ? 15 : nota >= 4.2 ? 12 : nota >= 4 ? 9 : nota >= 3.5 ? 5 : 2;
    somar("reputacao", pontos, `Nota ${nota.toFixed(1).replace(".", ",")} no Google`);
  }

  const pontos = Math.min(100, motivos.reduce((soma, m) => soma + m.pontos, 0));
  const temperatura = pontos >= 70 ? "quente" : pontos >= 45 ? "morno" : "frio";
  return { versao: VERSAO_DA_NOTA, pontos, temperatura, motivos, lacunas: lacunas(negocio) };
}

/** O que falta no negocio, em codigos de ETIQUETAS. */
export function lacunas(negocio) {
  const faltas = [];
  const tipo = negocio.tipoSite ?? tipoDoSite(negocio.site);
  if (tipo === "nenhum") faltas.push("sem-site");
  else if (tipo === "rede social") faltas.push("site-rede-social");
  else if (tipo === "plataforma") faltas.push("so-plataforma");
  if (!negocio.redes?.instagram) faltas.push("sem-instagram");
  const avaliacoes = Number(negocio.avaliacoes) || 0;
  if (negocio.nota && Number(negocio.nota) < 4 && avaliacoes >= 5) faltas.push("nota-baixa");
  if (avaliacoes < 30) faltas.push("poucas-avaliacoes");
  if (negocio.temHorario === false) faltas.push("sem-horario");
  return faltas;
}

/**
 * Completa o lead guardado antes destes campos existirem, ou com a nota de uma formula
 * antiga. Sem rede. Devolve true se mudou algo.
 */
export function completar(negocio) {
  let mudou = false;
  if (negocio.tipoSite === undefined) {
    negocio.tipoSite = tipoDoSite(negocio.site);
    mudou = true;
  }
  if (negocio.redes === undefined) {
    negocio.redes = redeDoEndereco(negocio.site);
    negocio.emails = negocio.emails ?? [];
    mudou = true;
  }
  if (negocio.analise?.versao !== VERSAO_DA_NOTA) {
    negocio.analise = pontuar(negocio);
    mudou = true;
  }
  return mudou;
}

const CEP = /,?\s*\d{5}-?\d{3}\s*$/;
const NAO_E_BAIRRO = /^(\d|(r|rua|av|avenida|estr|estrada|rod|rodovia|al|alameda|tv|travessa|p[cç]a|pra[cç]a|lgo|largo|km)\.?\s|(s\/?n|sl|sala|loja|lj|bloco|bl|apto|ap|andar|box|galp[aã]o|qd|quadra|lote|lt)\b)/i;

/**
 * Bairro e cidade a partir do endereco do Maps ("R. X, 171 - Vila Sao Roberto, Itaquaquecetuba - SP,
 * 08572-000"). Devolve { bairro, cidade }; bairro fica "" quando o endereco nao diz.
 */
export function localDe(endereco) {
  const partes = String(endereco ?? "").replace(CEP, "").split(",").map((p) => p.trim()).filter(Boolean);
  const ultima = partes.at(-1) ?? "";
  const cidade = / - [A-Z]{2}$/.test(ultima) ? ultima.replace(/ - [A-Z]{2}$/, "").trim() : "";
  if (!cidade || partes.length < 2) return { bairro: "", cidade };
  let trecho = partes.at(-2);
  // "171 - Vila Sao Roberto" ou "1008 - Sl 505 - Alto do Cristo": o bairro e o ultimo pedaco.
  trecho = trecho.includes(" - ") ? trecho.split(" - ").at(-1).trim() : trecho.replace(/^\d+[a-z]?\s+(?=\D)/i, "");
  if (!trecho || NAO_E_BAIRRO.test(trecho) || trecho.toLowerCase() === cidade.toLowerCase()) return { bairro: "", cidade };
  return { bairro: trecho, cidade };
}
