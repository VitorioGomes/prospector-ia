/**
 * O funil de vendas (decisao do dono, 28/11/2026): Novo, Contatado, Negociando, Fechado e
 * Descartado. Desfaz a regra antiga de "a tela para no enviado".
 *
 * A etapa e um campo a parte da situacao (que fala da mensagem e do envio), e as duas
 * conversam:
 *  - quem recebeu mensagem esta, no minimo, em Contatado;
 *  - lead descartado na lista (situacao "descartado") esta em Descartado;
 *  - so recebe mensagem quem esta em Novo (ver montarFila, em regras.mjs).
 * Lead que nunca foi movido nao tem o campo "etapa": ela sai da situacao.
 */

export const ETAPAS = ["novo", "contatado", "negociando", "fechado", "descartado"];
export const NOMES_DAS_ETAPAS = {
  novo: "Novo",
  contatado: "Contatado",
  negociando: "Negociando",
  fechado: "Fechado",
  descartado: "Descartado",
};

/** A etapa do lead no funil. */
export function etapaDe(negocio) {
  if (negocio.situacao === "descartado") return "descartado";
  const etapa = ETAPAS.includes(negocio.etapa) ? negocio.etapa : "novo";
  if (etapa === "novo" && negocio.situacao === "enviado") return "contatado";
  return etapa;
}

const DE_CONTATO = new Set(["contatado", "negociando", "fechado"]);

/**
 * O lead ja teve contato: recebeu mensagem (pelo sistema ou marcada a mao), respondeu, ou passou
 * por uma etapa de contato (a pessoa mandou pelo celular, ou moveu). Esse nunca volta para Novo,
 * porque Novo e quem pode receber a primeira mensagem.
 */
export function jaTeveContato(negocio) {
  if (negocio.situacao === "enviado" || negocio.respondeuEm || negocio.respostas?.length) return true;
  return (negocio.historico ?? []).some((h) => DE_CONTATO.has(h.para) || DE_CONTATO.has(h.de));
}

/** Situacoes em que o lead ainda pode receber a primeira mensagem. */
const ANTES_DO_ENVIO = new Set(["novo", "pronto", "falhou", "sem_whatsapp"]);

/**
 * Move o lead para a etapa. Mexe no negocio e devolve o problema, ou null.
 *  - Descartado antes do envio tambem tira o lead do envio (situacao "descartado").
 *  - Sair de Descartado devolve o lead a lista, se ele tinha sido tirado do envio.
 *  - Quem ja teve contato (jaTeveContato) nao volta para Novo.
 */
export function moverNoFunil(negocio, etapa, agora = new Date()) {
  if (!ETAPAS.includes(etapa)) return `etapa desconhecida: use ${ETAPAS.join(", ")}`;
  const antes = etapaDe(negocio);
  if (antes === etapa) return null;
  if (etapa === "novo" && jaTeveContato(negocio)) return "já teve contato: fica em Contatado ou depois";

  if (etapa === "descartado") {
    if (ANTES_DO_ENVIO.has(negocio.situacao)) negocio.situacaoAntes = negocio.situacao;
    if (ANTES_DO_ENVIO.has(negocio.situacao)) negocio.situacao = "descartado";
  } else if (negocio.situacao === "descartado") {
    negocio.situacao = negocio.situacaoAntes && negocio.situacaoAntes !== "falhou" ? negocio.situacaoAntes : negocio.mensagem ? "pronto" : "novo";
    delete negocio.situacaoAntes;
  }

  negocio.etapa = etapa;
  negocio.etapaEm = agora.toISOString();
  negocio.historico = [...(negocio.historico ?? []), { em: negocio.etapaEm, de: antes, para: etapa }].slice(-50);
  return null;
}

/** Quantos leads em cada etapa. */
export function contarNoFunil(negocios) {
  const conta = Object.fromEntries(ETAPAS.map((e) => [e, 0]));
  for (const n of negocios) conta[etapaDe(n)] += 1;
  return conta;
}
