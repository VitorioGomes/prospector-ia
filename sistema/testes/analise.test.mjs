import assert from "node:assert/strict";
import { test } from "node:test";
import { VERSAO_DA_NOTA, completar, lacunas, lerPagina, localDe, pontuar, redeDoEndereco, tipoDoSite, visitarSites } from "../src/lib/analise.mjs";
import { escolherNovos } from "../src/lib/busca.mjs";

test("site: separa próprio, rede social, plataforma e nenhum", () => {
  assert.equal(tipoDoSite(""), "nenhum");
  assert.equal(tipoDoSite(null), "nenhum");
  assert.equal(tipoDoSite("https://clinicasimetria.com.br"), "proprio");
  assert.equal(tipoDoSite("clinicasimetria.com.br/contato"), "proprio");
  assert.equal(tipoDoSite("https://instagram.com/simetriasobral?igshid=x"), "rede social");
  assert.equal(tipoDoSite("https://www.facebook.com/pizzaria"), "rede social");
  assert.equal(tipoDoSite("https://linktr.ee/barbearia"), "plataforma");
  assert.equal(tipoDoSite("https://www.ifood.com.br/delivery/sobral-ce/x"), "plataforma");
  assert.equal(tipoDoSite("https://loja.negocio.site"), "plataforma");
  assert.equal(tipoDoSite("https://sites.google.com/view/academia"), "plataforma");
  // "x.com" e uma rede, mas "box.com" e site proprio.
  assert.equal(tipoDoSite("https://x.com/loja"), "rede social");
  assert.equal(tipoDoSite("https://box.com.br"), "proprio");
  // Site proprio com "cardapio" no caminho continua proprio.
  assert.equal(tipoDoSite("https://restaurante.com.br/cardapio"), "proprio");
});

test("página: acha e-mail e redes, sem os falsos", () => {
  const html = `
    <a href="mailto:Contato@ClinicaX.com.br">fale</a>
    <img src="logo@2x.png"> <span>seuemail@dominio.com</span> <p>exemplo@example.com</p>
    <a href="https://www.instagram.com/clinicax/?hl=pt">ig</a>
    <a href="https://www.instagram.com/p/AbC123/">post</a>
    <a href="https://www.facebook.com/sharer/sharer.php?u=x">compartilhar</a>
    <a href="https://pt-br.facebook.com/ClinicaX.Sobral">fb</a>
    <a href="https://www.tiktok.com/@clinicax">tt</a>
    <a href="https://youtube.com/@ClinicaX">yt</a>
    <a href="https://br.linkedin.com/company/clinica-x">in</a>
    atendimento&#64;clinicax.com.br`;
  const { emails, redes } = lerPagina(html);
  assert.deepEqual(emails, ["contato@clinicax.com.br", "atendimento@clinicax.com.br"]);
  assert.equal(redes.instagram, "https://instagram.com/clinicax");
  assert.equal(redes.facebook, "https://facebook.com/ClinicaX.Sobral");
  assert.equal(redes.tiktok, "https://tiktok.com/@clinicax");
  assert.equal(redes.youtube, "https://youtube.com/@ClinicaX");
  assert.equal(redes.linkedin, "https://linkedin.com/company/clinica-x");
  assert.deepEqual(lerPagina(""), { emails: [], redes: {} });
  // Botao para o Instagram do proprio WhatsApp, e o verdadeiro depois.
  const comBotao = lerPagina('<a href="https://instagram.com/whatsapp">x</a> <a href="https://instagram.com/academia_real">ig</a>');
  assert.equal(comBotao.redes.instagram, "https://instagram.com/academia_real");
  assert.equal(lerPagina('<a href="https://www.facebook.com/profile.php?id=100063">fb</a>').redes.facebook, "https://facebook.com/profile.php?id=100063");
});

test("página: o site do Maps que já é o Instagram conta como Instagram", () => {
  assert.equal(redeDoEndereco("https://instagram.com/casaassuncaoltda?utm_medium=copy_link").instagram, "https://instagram.com/casaassuncaoltda");
  assert.equal(redeDoEndereco("instagram.com/barbearia_do_ze").instagram, "https://instagram.com/barbearia_do_ze");
  assert.deepEqual(redeDoEndereco(""), {});
});

const lead = (extra = {}) => ({ telefone: "5588999990000", celular: true, avaliacoes: 0, nota: null, tipoSite: "nenhum", redes: {}, emails: [], ...extra });

test("nota: contato, porte e reputação somam, com teto de 100", () => {
  const grande = pontuar(lead({ avaliacoes: 800, nota: 4.8, emails: ["a@b.com"], redes: { instagram: "x" } }));
  assert.equal(grande.pontos, 100);
  assert.equal(grande.temperatura, "quente");
  assert.equal(grande.versao, VERSAO_DA_NOTA);

  // Celular (30) + 100 avaliacoes (25) + nota 4,7 (15) = 70: quente.
  assert.equal(pontuar(lead({ avaliacoes: 100, nota: 4.7 })).pontos, 70);
  assert.equal(pontuar(lead({ avaliacoes: 100, nota: 4.7 })).temperatura, "quente");
  // Celular (30) + 20 avaliacoes (10) + nota 4,2 (12) = 52: morno.
  assert.equal(pontuar(lead({ avaliacoes: 20, nota: 4.2 })).temperatura, "morno");
  // Fixo (10) + 20 avaliacoes (10) + nota 4,2 (12) = 32: frio.
  const fixo = pontuar(lead({ celular: false, telefone: "558836110000", avaliacoes: 20, nota: 4.2 }));
  assert.equal(fixo.pontos, 32);
  assert.equal(fixo.temperatura, "frio");
  // Sem avaliacao nenhuma: so o contato.
  assert.equal(pontuar(lead()).pontos, 30);
});

test("nota: cada ponto tem o motivo, para a ficha mostrar", () => {
  const { motivos } = pontuar(lead({ avaliacoes: 230, nota: 3.8 }));
  assert.deepEqual(
    motivos.map((m) => [m.grupo, m.pontos, m.texto]),
    [
      ["contato", 30, "Celular com WhatsApp"],
      ["porte", 32, "230 avaliações no Google"],
      ["reputacao", 5, "Nota 3,8 no Google"],
    ],
  );
});

test("etiquetas: o que falta no negócio fica separado da nota", () => {
  assert.deepEqual(lacunas(lead({ avaliacoes: 10, temHorario: false })), ["sem-site", "sem-instagram", "poucas-avaliacoes", "sem-horario"]);
  assert.deepEqual(lacunas(lead({ tipoSite: "rede social", redes: { instagram: "x" }, avaliacoes: 200, nota: 3.5, temHorario: true })), ["site-rede-social", "nota-baixa"]);
  assert.deepEqual(lacunas(lead({ tipoSite: "plataforma", avaliacoes: 40, nota: 4.5 })), ["so-plataforma", "sem-instagram"]);
  assert.deepEqual(lacunas(lead({ tipoSite: "proprio", redes: { instagram: "x" }, avaliacoes: 40, nota: 4.5 })), []);
  // Lead de antes (sem temHorario guardado) nao ganha "sem horario": nao da para saber.
  assert.ok(!lacunas(lead({ avaliacoes: 40 })).includes("sem-horario"));
});

test("lead antigo ganha tipo do site, redes e nota na leitura", () => {
  const antigo = { telefone: "5588999990000", celular: true, site: "https://instagram.com/simetriasobral?igshid=x", nota: 4.8, avaliacoes: 115 };
  assert.equal(completar(antigo), true);
  assert.equal(antigo.tipoSite, "rede social");
  assert.equal(antigo.redes.instagram, "https://instagram.com/simetriasobral");
  assert.equal(antigo.analise.pontos, 77);
  assert.equal(completar(antigo), false);
  // Formula nova: recalcula.
  antigo.analise.versao = 0;
  assert.equal(completar(antigo), true);
});

test("busca: o negócio já chega com coordenadas, horário, tipo do site e nota", () => {
  const lugar = {
    title: "Barbearia do Zé", address: "Rua A, 10, Centro, Sobral - CE", phone: "(88) 99999-0000", web_site: "https://linktr.ee/ze",
    review_count: 60, review_rating: 4.6, latitude: -3.68, longtitude: -40.35, open_hours: { segunda: ["08–18"] }, data_id: "z1",
  };
  const [n] = escolherNovos([lugar], [], "Sobral, CE", null).novos;
  assert.equal(n.lat, -3.68);
  assert.equal(n.lon, -40.35);
  assert.equal(n.temHorario, true);
  assert.equal(n.tipoSite, "plataforma");
  assert.equal(n.analise.pontos, 63);
  assert.equal(n.analise.temperatura, "morno");
  assert.deepEqual(n.analise.lacunas, ["so-plataforma", "sem-instagram"]);
});

test("visita aos sites: só quem tem site próprio, e a nota sobe com o que achou", async () => {
  const negocios = [
    lead({ id: 1, tipoSite: "proprio", site: "https://a.com.br", avaliacoes: 100, nota: 4.7 }),
    lead({ id: 2, tipoSite: "rede social", site: "https://instagram.com/b" }),
    lead({ id: 3, tipoSite: "proprio", site: "https://fora-do-ar.com.br" }),
  ];
  for (const n of negocios) n.analise = pontuar(n);
  const visitados = [];
  const baixar = async (url) => {
    visitados.push(url);
    return url.includes("fora-do-ar") ? null : '<a href="mailto:oi@a.com.br"></a><a href="https://instagram.com/a_oficial">ig</a>';
  };
  const feitos = await visitarSites(negocios, { baixar });
  assert.equal(feitos, 2);
  assert.deepEqual(visitados.sort(), ["https://a.com.br", "https://fora-do-ar.com.br"]);
  assert.deepEqual(negocios[0].emails, ["oi@a.com.br"]);
  assert.equal(negocios[0].redes.instagram, "https://instagram.com/a_oficial");
  assert.equal(negocios[0].siteVisitado, "ok");
  assert.equal(negocios[0].analise.pontos, 85);
  assert.equal(negocios[2].siteVisitado, "falhou");
  // Ja visitado nao e visitado de novo.
  assert.equal(await visitarSites(negocios, { baixar }), 0);
});

test("local: bairro e cidade pelo endereço do Maps", () => {
  const casos = [
    ["R. Macaé, 171 - Vila Sao Roberto, Itaquaquecetuba - SP, 08572-000", "Vila Sao Roberto", "Itaquaquecetuba"],
    ["Edificio JEBC, R. Antônio Félix Ibiapina, 1008 - Sl 505 - Alto do Cristo, Sobral - CE, 62020-390", "Alto do Cristo", "Sobral"],
    ["Centro, Sobral - CE, 62010-100", "Centro", "Sobral"],
    ["Rua dois, 386 Jardim Santa Rita 2, Itaquaquecetuba - SP, 08596-570", "Jardim Santa Rita 2", "Itaquaquecetuba"],
    ["391 Rua Salesópolis B, Vila Monte Belo, Itaquaquecetuba - SP, 08577-470", "Vila Monte Belo", "Itaquaquecetuba"],
    ["Av. Cel. José Euclides Ferreira Gomes - Parque Silvana, Sobral - CE, 62039-010", "Parque Silvana", "Sobral"],
    ["Rua Boulevard, R. João Barbosa, 615, Sobral - CE, 62010-190", "", "Sobral"],
    ["R. Dr. João do Monte, 812 - Sala 104, Sobral - CE", "", "Sobral"],
    ["", "", ""],
  ];
  for (const [endereco, bairro, cidade] of casos) assert.deepEqual(localDe(endereco), { bairro, cidade }, endereco);
});
