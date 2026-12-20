import assert from "node:assert/strict";
import { test } from "node:test";
import { acharLead, aplicarMensagem, classificar, corrigirResposta, textoDaMensagem } from "../src/lib/respostas.mjs";
import { etapaDe, moverNoFunil } from "../src/lib/funil.mjs";
import { tempoDigitando, textoDaRestricao } from "../src/lib/envio.mjs";

test("resposta: pedido para parar", () => {
  for (const texto of [
    "Não tenho interesse, obrigado",
    "nao temos interesse",
    "Sem interesse",
    "não quero",
    "PARE",
    "pode parar de mandar mensagem",
    "para de me mandar isso",
    "me tira da lista",
    "Por favor remova meu número",
    "não me mande mais mensagem",
    "isso é spam",
    "como conseguiu meu número?",
  ]) {
    assert.equal(classificar(texto), "parar", texto);
  }
});

test("resposta: 'para' de preposição não é pedido para parar", () => {
  for (const texto of ["Olá! Quanto custa para uma clínica pequena?", "Pode mandar para o meu e-mail", "Tenho interesse sim, me explica melhor", "Quero saber mais"]) {
    assert.equal(classificar(texto), "resposta", texto);
  }
});

test("resposta: mensagem automática de empresa não conta", () => {
  for (const texto of [
    "Olá! Obrigado por entrar em contato com a Clínica X. Em breve retornaremos.",
    "Nosso horário de atendimento é de segunda a sexta, das 8h às 18h.",
    "Seja bem-vindo à Pet Shop Y! Digite o número da opção desejada.",
    "Agradecemos o seu contato! Aguarde um atendente.",
    "Estamos fechados no momento.",
  ]) {
    assert.equal(classificar(texto), "automatica", texto);
  }
  // Chegou 4 segundos depois da nossa mensagem: ninguem leu e escreveu tao rapido.
  assert.equal(classificar("Oi, tudo bem? Como posso ajudar?", 4_000), "automatica");
  assert.equal(classificar("Oi, tudo bem? Como posso ajudar?", 90_000), "resposta");
  // Pedido para parar vale mesmo rapido.
  assert.equal(classificar("não tenho interesse", 3_000), "parar");
});

test("resposta: acha o lead pelo telefone, com ou sem o 9, ou pelo endereço", () => {
  const negocios = [
    { n: 1, telefone: "5588999990001" },
    { n: 2, telefone: "558836110000" },
    { n: 3, telefone: "5511988887777", jid: "123456789@lid" },
  ];
  assert.equal(acharLead(negocios, { telefones: ["5588999990001"] }).n, 1);
  assert.equal(acharLead(negocios, { telefones: ["558899990001"] }).n, 1);
  assert.equal(acharLead(negocios, { telefones: ["558836110000"] }).n, 2);
  assert.equal(acharLead(negocios, { jid: "123456789@lid", telefones: [] }).n, 3);
  assert.equal(acharLead(negocios, { telefones: ["5521900000000"] }), null);
});

const enviadoEm = "2026-11-28T12:00:00.000Z";
const contatado = () => ({ n: 1, nome: "Clínica X", situacao: "enviado", enviadoEm, telefone: "5588999990001" });
const msg = (texto, minutos, extra = {}) => ({ id: `m${minutos}`, em: new Date(Date.parse(enviadoEm) + minutos * 60_000).toISOString(), texto, ...extra });

test("resposta: quem responde vai para Negociando, e a resposta fica guardada", () => {
  const lead = contatado();
  assert.equal(aplicarMensagem(lead, msg("Oi! Quanto custa?", 30)), "negociando");
  assert.equal(etapaDe(lead), "negociando");
  assert.equal(lead.respondeuEm, msg("", 30).em);
  assert.equal(lead.respostas[0].texto, "Oi! Quanto custa?");
  assert.equal(lead.historico.at(-1).motivo, "respondeu");
  // A mesma mensagem de novo (o WhatsApp reentrega): nada muda.
  assert.equal(aplicarMensagem(lead, msg("Oi! Quanto custa?", 30)), null);
  assert.equal(lead.respostas.length, 1);
  // Outra resposta, ja em Negociando: so guarda.
  assert.equal(aplicarMensagem(lead, msg("Pode me ligar?", 40)), "resposta");
  assert.equal(lead.respostas.length, 2);
});

test("resposta: quem pede para parar vai para Descartado, até de Negociando", () => {
  const lead = contatado();
  assert.equal(aplicarMensagem(lead, msg("não tenho interesse", 20)), "descartado");
  assert.equal(etapaDe(lead), "descartado");
  assert.equal(lead.historico.at(-1).motivo, "pediu para não receber mais");

  const negociando = { ...contatado(), etapa: "negociando" };
  assert.equal(aplicarMensagem(negociando, msg("pensei melhor, não quero", 60)), "descartado");
  // Fechado nao cai para Descartado por uma frase.
  const fechado = { ...contatado(), etapa: "fechado" };
  assert.equal(aplicarMensagem(fechado, msg("pode parar de mandar promoção", 60)), "resposta");
  assert.equal(etapaDe(fechado), "fechado");
});

test("resposta: automática fica guardada e não move", () => {
  const lead = contatado();
  assert.equal(aplicarMensagem(lead, msg("Obrigado por entrar em contato! Em breve retornaremos.", 0.05)), "automatica");
  assert.equal(etapaDe(lead), "contatado");
  assert.equal(lead.respostas[0].tipo, "automatica");
  assert.equal(lead.respondeuEm, undefined);
});

test("resposta: só conta depois do contato", () => {
  // Ainda em Novo: mensagem dele nao mexe (pode ser cliente antigo da pessoa).
  const novo = { n: 2, situacao: "pronto", telefone: "5588999990002", busca: { em: enviadoEm } };
  assert.equal(aplicarMensagem(novo, msg("oi", 10)), null);
  assert.equal(etapaDe(novo), "novo");
  // Conversa de antes do envio nao e resposta.
  assert.equal(aplicarMensagem(contatado(), msg("oi", -60)), null);
});

test("resposta: mensagem que a pessoa manda pelo celular põe o lead de Novo em Contatado", () => {
  const novo = { n: 2, situacao: "pronto", telefone: "5588999990002", busca: { em: enviadoEm } };
  assert.equal(aplicarMensagem(novo, msg("Oi! Vi vocês no Maps...", 5, { deMim: true })), "contatado");
  assert.equal(etapaDe(novo), "contatado");
  assert.equal(novo.historico.at(-1).motivo, "você mandou mensagem pelo celular");
  // Conversa de antes de o lead ser encontrado nao conta.
  const outro = { n: 3, situacao: "novo", telefone: "5588999990003", busca: { em: enviadoEm } };
  assert.equal(aplicarMensagem(outro, msg("oi", -100, { deMim: true })), null);
  // Quem ja esta adiante nao volta.
  const neg = { ...contatado(), etapa: "negociando" };
  assert.equal(aplicarMensagem(neg, msg("segue a proposta", 90, { deMim: true })), null);
});

test("resposta: texto dos tipos de mensagem do WhatsApp", () => {
  assert.equal(textoDaMensagem({ conversation: "oi" }), "oi");
  assert.equal(textoDaMensagem({ extendedTextMessage: { text: "olá" } }), "olá");
  assert.equal(textoDaMensagem({ imageMessage: { caption: "foto" } }), "foto");
  assert.equal(textoDaMensagem({ imageMessage: {} }), "[imagem]");
  assert.equal(textoDaMensagem({ audioMessage: {} }), "[áudio]");
  assert.equal(textoDaMensagem({ ephemeralMessage: { message: { conversation: "sumiu" } } }), "sumiu");
  assert.equal(textoDaMensagem({ reactionMessage: { text: "👍" } }), null);
});

test("digitando: dura conforme o tamanho do texto", () => {
  assert.equal(tempoDigitando("", 0.5), 3_000);
  assert.equal(tempoDigitando("x".repeat(100), 0.5), 7_000);
  assert.equal(tempoDigitando("x".repeat(1000), 0.5), 14_000);
  assert.ok(tempoDigitando("x".repeat(100), 0) < tempoDigitando("x".repeat(100), 1));
});

test("restrição: o motivo diz até quando", () => {
  const texto = textoDaRestricao({ ate: "2026-11-28T18:30:00.000Z" });
  assert.match(texto, /restringiu este número para conversas novas até \d\d\/\d\d/);
  assert.match(textoDaRestricao({ ate: null }), /restringiu este número para conversas novas\. Espere/);
});

test("whatsapp: traduz as mensagens do Baileys, com o endereço novo (lid)", async () => {
  const { traduzir } = await import("../src/lib/whatsapp.mjs");
  const mapa = { "999@lid": "5588911112222@s.whatsapp.net" };
  const s = { signalRepository: { lidMapping: { getPNForLID: async (lid) => mapa[lid] ?? null } } };
  const lidas = await traduzir(s, [
    { key: { id: "a", remoteJid: "5588999990001@s.whatsapp.net", fromMe: false }, messageTimestamp: 1764331200, message: { conversation: "oi" } },
    { key: { id: "b", remoteJid: "777@lid", remoteJidAlt: "5588933334444@s.whatsapp.net", fromMe: false }, messageTimestamp: { low: 1764331260 }, message: { extendedTextMessage: { text: "quanto custa?" } } },
    { key: { id: "c", remoteJid: "999@lid", fromMe: true }, messageTimestamp: 1764331300, message: { conversation: "segue" } },
    { key: { id: "d", remoteJid: "123@g.us" }, message: { conversation: "grupo" } },
    { key: { id: "e", remoteJid: "5588999990001@s.whatsapp.net" }, message: { protocolMessage: {} } },
    { key: { id: "f", remoteJid: "5588999990001@s.whatsapp.net" } },
  ]);
  assert.deepEqual(lidas.map((l) => [l.id, l.telefones, l.texto, l.deMim]), [
    ["a", ["5588999990001"], "oi", false],
    ["b", ["5588933334444"], "quanto custa?", false],
    ["c", ["5588911112222"], "segue", true],
  ]);
  assert.equal(lidas[0].em, "2025-11-28T12:00:00.000Z");
  assert.equal(lidas[1].em, "2025-11-28T12:01:00.000Z");
});

test("resposta: frase de quem está interessado não é pedido para parar", () => {
  for (const texto of [
    "Ainda não mandaram o orçamento?",
    "não quero perder essa promoção",
    "Não precisa ser hoje, pode ser amanhã",
    "Vocês fazem remoção de tatuagem?",
    "Não para de chegar cliente aqui, preciso de ajuda",
    "Quando vocês param de atender?",
  ]) {
    assert.equal(classificar(texto, 60_000), "resposta", texto);
  }
  for (const texto of ["não quero, obrigado", "Não preciso", "parar", "Pode parar", "Não me chamem mais", "não mandem mais isso", "remove meu contato"]) {
    assert.equal(classificar(texto, 60_000), "parar", texto);
  }
});

test("resposta: telefone repetido em dois negócios vai para quem foi contatado", () => {
  const negocios = [
    { n: 1, telefone: "5588999990001", situacao: "pronto" },
    { n: 2, telefone: "5588999990001", situacao: "enviado", enviadoEm, jid: "5588999990001@s.whatsapp.net" },
  ];
  assert.equal(acharLead(negocios, { telefones: ["5588999990001"] }).n, 2);
  assert.equal(acharLead(negocios, { jid: "5588999990001@s.whatsapp.net", telefones: [] }).n, 2);
});

test("resposta: robô que demora ou escreve diferente também é automático", () => {
  for (const texto of [
    "Vou chamar alguém para lhe ajudar melhor.\n\nTão rápido quanto possível uma atendente irá lhe ajudar.",
    "Olá! Seja muito bem-vindo(a) ao Consultório X! Poderia nos informar seu nome?",
    "Oi, sou a assistente virtual da Clínica Y.",
    "Em instantes nossa equipe vai te atender",
    "Para que possamos te atender, informe seu nome e o assunto",
  ]) {
    assert.equal(classificar(texto, 41_000), "automatica", texto);
  }
  for (const texto of ["Vou chamar a doutora, um momento", "Pode mandar a ideia", "Quem é?", "Sim, gostaria de ver", "Vou falar com o dono e te respondo"]) {
    assert.equal(classificar(texto, 41_000), "resposta", texto);
  }
});

test("resposta: mensagem colada numa automática também é do robô", () => {
  const lead = contatado();
  assert.equal(aplicarMensagem(lead, msg("Seja bem-vindo!", 1)), "automatica");
  assert.equal(aplicarMensagem(lead, { id: "b", em: new Date(Date.parse(enviadoEm) + 63_000).toISOString(), texto: "Rua das Flores, 10" }), "automatica");
  assert.equal(aplicarMensagem(lead, msg("Oi, pode mandar", 5)), "negociando");
});

test("resposta: corrigir a leitura leva o funil junto", () => {
  const lead = contatado();
  aplicarMensagem(lead, msg("Texto de robô diferente", 1));
  assert.equal(etapaDe(lead), "negociando");
  assert.equal(corrigirResposta(lead, "m1", "automatica"), null);
  assert.equal(etapaDe(lead), "contatado");
  assert.equal(lead.respondeuEm, undefined);
  assert.equal(lead.historico.length, 0);
  assert.equal(corrigirResposta(lead, "m1", "resposta"), null);
  assert.equal(etapaDe(lead), "negociando");
  // Fechado pela pessoa depois: corrigir nao mexe na etapa.
  const fechado = contatado();
  aplicarMensagem(fechado, msg("Texto de robô diferente", 1));
  moverNoFunil(fechado, "fechado");
  corrigirResposta(fechado, "m1", "automatica");
  assert.equal(etapaDe(fechado), "fechado");
});
