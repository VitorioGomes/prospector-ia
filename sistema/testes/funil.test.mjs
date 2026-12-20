import assert from "node:assert/strict";
import { test } from "node:test";
import { contarNoFunil, etapaDe, moverNoFunil } from "../src/lib/funil.mjs";
import { montarFila } from "../src/lib/regras.mjs";
import { filaDaCampanha } from "../src/lib/campanhas.mjs";

const mensagem = "Oi, aqui é o Vitório. Vi a clínica de vocês no Maps e fiquei com uma dúvida: quem responde o WhatsApp à noite?";

test("funil: lead nunca movido tira a etapa da situação", () => {
  assert.equal(etapaDe({ situacao: "novo" }), "novo");
  assert.equal(etapaDe({ situacao: "pronto" }), "novo");
  assert.equal(etapaDe({ situacao: "enviado" }), "contatado");
  assert.equal(etapaDe({ situacao: "descartado" }), "descartado");
  assert.equal(etapaDe({ situacao: "falhou" }), "novo");
  // Movido para Novo e depois enviado: Contatado.
  assert.equal(etapaDe({ situacao: "enviado", etapa: "novo" }), "contatado");
  assert.equal(etapaDe({ situacao: "enviado", etapa: "negociando" }), "negociando");
  // Descartado na lista ganha da etapa guardada.
  assert.equal(etapaDe({ situacao: "descartado", etapa: "negociando" }), "descartado");
});

test("funil: mover guarda a etapa, a data e o histórico", () => {
  const lead = { situacao: "enviado" };
  const quando = new Date("2026-11-28T12:00:00Z");
  assert.equal(moverNoFunil(lead, "negociando", quando), null);
  assert.equal(lead.etapa, "negociando");
  assert.equal(lead.etapaEm, "2026-11-28T12:00:00.000Z");
  assert.deepEqual(lead.historico, [{ em: "2026-11-28T12:00:00.000Z", de: "contatado", para: "negociando" }]);
  assert.equal(moverNoFunil(lead, "fechado", quando), null);
  assert.equal(lead.historico.length, 2);
  // Mesma etapa: nada muda.
  assert.equal(moverNoFunil(lead, "fechado", quando), null);
  assert.equal(lead.historico.length, 2);
  assert.match(moverNoFunil(lead, "novo"), /já teve contato/);
  assert.match(moverNoFunil(lead, "ganho"), /etapa desconhecida/);
});

test("funil: descartar antes do envio tira do envio, e voltar devolve", () => {
  const pronto = { situacao: "pronto", mensagem };
  assert.equal(moverNoFunil(pronto, "descartado"), null);
  assert.equal(pronto.situacao, "descartado");
  assert.equal(moverNoFunil(pronto, "novo"), null);
  assert.equal(pronto.situacao, "pronto");
  assert.equal(pronto.situacaoAntes, undefined);

  const semZap = { situacao: "sem_whatsapp" };
  moverNoFunil(semZap, "descartado");
  moverNoFunil(semZap, "novo");
  assert.equal(semZap.situacao, "sem_whatsapp");

  // Sair de Descartado direto para Negociando tambem devolve a situacao.
  const outro = { situacao: "novo" };
  moverNoFunil(outro, "descartado");
  moverNoFunil(outro, "negociando");
  assert.equal(outro.situacao, "novo");
  assert.equal(etapaDe(outro), "negociando");
});

test("funil: só quem está em Novo recebe mensagem", () => {
  const negocios = [
    { n: 1, lista: "l", situacao: "pronto", telefone: "5588999990001", mensagem },
    { n: 2, lista: "l", situacao: "pronto", telefone: "5588999990002", mensagem, etapa: "contatado" },
    { n: 3, lista: "l", situacao: "pronto", telefone: "5588999990003", mensagem, etapa: "negociando" },
    { n: 4, lista: "l", situacao: "novo", telefone: "5588999990004", etapa: "fechado" },
    { n: 5, lista: "l", situacao: "novo", telefone: "5588999990005" },
  ];
  assert.deepEqual(montarFila(negocios, []).map((n) => n.n), [1]);
  assert.deepEqual(filaDaCampanha(negocios, [], { modo: "mesma", lista: { id: "l" }, id: "c" }).map((n) => n.n), [1, 5]);
});

test("funil: conta por etapa", () => {
  const conta = contarNoFunil([{ situacao: "novo" }, { situacao: "enviado" }, { situacao: "enviado", etapa: "fechado" }, { situacao: "descartado" }]);
  assert.deepEqual(conta, { novo: 1, contatado: 1, negociando: 0, fechado: 1, descartado: 1 });
});

test("funil: quem teve contato e foi descartado volta para onde estava, nunca para Novo", async () => {
  const { voltar } = await import("../src/lib/lista.mjs");
  const { aplicarMensagem } = await import("../src/lib/respostas.mjs");
  const em = (min) => new Date(Date.parse("2026-11-28T12:00:00.000Z") + min * 60_000).toISOString();
  // Mandou pelo celular (fica "pronto" na situacao), depois o lead pediu para parar.
  const lead = { n: 1, situacao: "pronto", mensagem: "Oi!", telefone: "5588999990001", busca: { em: em(0) } };
  aplicarMensagem(lead, { id: "a", em: em(5), texto: "Oi! Vi vocês no Maps", deMim: true });
  assert.equal(etapaDe(lead), "contatado");
  aplicarMensagem(lead, { id: "b", em: em(30), texto: "não tenho interesse" });
  assert.equal(etapaDe(lead), "descartado");
  assert.equal(voltar(lead), null);
  assert.equal(etapaDe(lead), "contatado");
  assert.match(moverNoFunil(lead, "novo"), /já teve contato/);

  // Estava negociando e foi descartado: volta para Negociando.
  const neg = { n: 2, situacao: "enviado", enviadoEm: em(0), etapa: "negociando" };
  moverNoFunil(neg, "descartado");
  voltar(neg);
  assert.equal(etapaDe(neg), "negociando");

  // Nunca teve contato: volta para Novo, para a lista.
  const novo = { n: 3, situacao: "pronto", mensagem: "Oi!" };
  moverNoFunil(novo, "descartado");
  voltar(novo);
  assert.equal(etapaDe(novo), "novo");
  assert.equal(novo.situacao, "pronto");
});
