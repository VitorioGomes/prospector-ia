/**
 * Busca negocios no Google Maps e junta na lista. Usada pelo comando (npm run buscar) e
 * pela tela, para os dois trazerem a mesma coisa.
 *
 * Primeiro a cidade, depois um ou mais jeitos de dizer o nicho. Cada termo traz ate 20
 * negocios; varios termos juntos trazem mais, porque o Maps mostra lugares diferentes para
 * cada um. Sem chave e sem cadastro: ver maps.mjs.
 *
 * Regra do dono (12/11/2026): negocio sem telefone nao entra na lista. Sem telefone nao
 * ha como entrar em contato.
 */
import { completar, tipoDoSite, visitarSites } from "./analise.mjs";
import { gravarNegocios } from "./arquivos.mjs";
import { registrarBusca } from "./buscas.mjs";
import { acharOuCriar, lerTudo, nomeAutomatico } from "./listas.mjs";
import { ErroDaBusca, buscarRapido, centroDosLugares, ficaNaCidade, garantirPrograma, localizarCidade } from "./maps.mjs";
import { ehCelular, normalizar } from "./telefone.mjs";

export const MAX_TERMOS = 8;
/** O maximo que se pode pedir numa busca. Acima disso sao buscas demais em seguida no Maps. */
export const QUANTOS_MAX = 200;

/**
 * Pontos em volta do centro da cidade, em km (para o norte, para o leste), do mais perto
 * para o mais longe. Cada busca traz ate 20 negocios por termo: para trazer mais, a busca
 * se repete ponto a ponto. Medido em 14/11/2026 (barbearia, Fortaleza): com a cidade no
 * texto da busca, o Maps devolve os mesmos 20 em qualquer ponto; so com o termo puro e o
 * mapa bem de perto cada ponto traz negocios novos (17 a 20 por ponto).
 */
const EM_VOLTA = [
  [0, 0],
  [2.5, 0], [0, 2.5], [-2.5, 0], [0, -2.5],
  [3, 3], [-3, 3], [-3, -3], [3, -3],
  [5, 0], [0, 5], [-5, 0], [0, -5],
  [5.5, 5.5], [-5.5, 5.5], [-5.5, -5.5], [5.5, -5.5],
  [8, 0], [0, 8], [-8, 0], [0, -8],
];
/** Cidade pequena acaba logo: depois de tantos pontos sem nada novo, a busca para. */
const PONTOS_VAZIOS_PARA_PARAR = 3;
const deslocar = ({ lat, lon }, [norteKm, lesteKm]) => ({
  lat: lat + norteKm / 111,
  lon: lon + lesteKm / (111 * Math.cos((lat * Math.PI) / 180)),
});

function paraNegocio(lugar, busca) {
  const telefone = normalizar(lugar.phone);
  const lat = Number(lugar.latitude);
  const lon = Number(lugar.longtitude ?? lugar.longitude);
  const negocio = {
    n: 0,
    id: lugar.data_id || lugar.place_id || lugar.cid || `${lugar.title}|${lugar.address}`,
    nome: lugar.title ?? "",
    tipo: lugar.category || lugar.categories?.[0] || "",
    endereco: lugar.address ?? "",
    telefone,
    celular: ehCelular(telefone),
    site: lugar.web_site ?? "",
    nota: lugar.review_rating || null,
    avaliacoes: lugar.review_count ?? 0,
    maps: lugar.link || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lugar.title} ${lugar.address ?? ""}`)}`,
    lat: Number.isFinite(lat) && lat !== 0 ? lat : null,
    lon: Number.isFinite(lon) && lon !== 0 ? lon : null,
    temHorario: Boolean(lugar.open_hours && Object.keys(lugar.open_hours).length),
    tipoSite: tipoDoSite(lugar.web_site),
    busca,
    mensagem: null,
    situacao: "novo",
  };
  completar(negocio);
  return negocio;
}

/**
 * Separa o que entra na lista do que fica de fora. Sem rede e sem arquivo, para poder
 * ser testada. Devolve os negocios novos (ja numerados) e a conta do que ficou de fora.
 */
export function escolherNovos(lugares, negocios, cidade, busca) {
  const conhecidos = new Set(negocios.map((n) => n.id));
  let proximoNumero = negocios.reduce((maior, n) => Math.max(maior, n.n), 0) + 1;
  const vistosAgora = new Set();
  const novos = [];
  let repetidos = 0;
  let deFora = 0;
  let semTelefone = 0;

  for (const lugar of lugares) {
    const negocio = paraNegocio(lugar, busca);
    if (vistosAgora.has(negocio.id)) continue;
    vistosAgora.add(negocio.id);
    if (!ficaNaCidade(lugar, cidade)) {
      deFora += 1;
      continue;
    }
    if (conhecidos.has(negocio.id)) {
      repetidos += 1;
      continue;
    }
    if (!negocio.telefone) {
      semTelefone += 1;
      continue;
    }
    negocio.n = proximoNumero++;
    novos.push(negocio);
  }
  return { novos, repetidos, deFora, semTelefone };
}

/**
 * Faz a busca e grava. avisar(texto) recebe o que esta acontecendo, para quem espera.
 * Lanca ErroDaBusca com a mensagem para a pessoa. Devolve o resumo.
 *
 * Os novos entram numa lista: a de id listaId, ou a de nome nomeDaLista (criada se nao
 * existir). Sem nenhum dos dois, o nome vem da propria busca.
 */
export async function buscar(pedido) {
  const comeco = Date.now();
  const base = { em: new Date(comeco).toISOString(), cidade: String(pedido.cidade ?? "").trim(), termos: pedido.termos ?? [], pedidos: pedido.quantos ?? null };
  try {
    const resultado = await buscarSemRegistro(pedido);
    registrarBusca({ ...base, ...resultado, segundos: Math.round((Date.now() - comeco) / 1000) });
    return resultado;
  } catch (falha) {
    // Pedido que nem chegou a buscar (sem cidade, termos demais) nao vira historico.
    if (falha instanceof ErroDaBusca && base.cidade && base.termos.length && base.termos.length <= MAX_TERMOS) {
      registrarBusca({ ...base, erro: falha.message, segundos: Math.round((Date.now() - comeco) / 1000) });
    }
    throw falha;
  }
}

async function buscarSemRegistro({ cidade, termos, listaId = null, nomeDaLista = "", quantos = null, avisar = () => {}, aoVivo = {} }) {
  cidade = String(cidade ?? "").trim();
  termos = (termos ?? []).map((t) => String(t).trim()).filter(Boolean);
  if (!cidade || termos.length === 0) {
    throw new ErroDaBusca('Diga a cidade, com o estado, e o que buscar. Exemplo: "Sobral, CE" e "clínica de estética".');
  }
  if (termos.length > MAX_TERMOS) {
    throw new ErroDaBusca(`São no máximo ${MAX_TERMOS} termos por busca. Faça outra busca com os que sobraram.`);
  }

  // aoVivo: quem acompanha a busca na tela (o radar). Cada funcao e opcional.
  const fase = (nome) => aoVivo.fase?.(nome);
  fase("cidade");
  const programa = await garantirPrograma(avisar);
  const consultas = termos.map((termo) => `${termo} em ${cidade}`);
  const pedidos = Number.isInteger(quantos) && quantos > 0 ? Math.min(quantos, QUANTOS_MAX) : null;
  const jaTenho = lerTudo().negocios;
  /** Mostra o que ja apareceu, na mesma ordem e no mesmo corte do resultado final. */
  const mostrar = () => aoVivo.lugares?.(escolherNovos(encontrados, jaTenho, cidade, null).novos.slice(0, pedidos ?? Infinity));

  // 1. Ponto de partida aproximado, olhando a regiao inteira.
  avisar("Localizando a cidade...");
  const partida = await localizarCidade(cidade);
  aoVivo.centro?.(partida);
  fase("mapa");
  avisar("Buscando no Google Maps...");
  const daRegiao = await buscarRapido(programa, { consultas: [consultas[0]], ...partida, raioM: 50_000, zoom: 10 });

  // 2. Com o que apareceu, acha onde a cidade fica de verdade e busca de perto, com todos os termos.
  const centro = centroDosLugares(daRegiao.filter((l) => ficaNaCidade(l, cidade))) ?? partida;
  aoVivo.centro?.(centro);
  const dePerto = await buscarRapido(programa, { consultas, ...centro, raioM: 10_000, zoom: 13 });

  const encontrados = [...dePerto, ...daRegiao];
  mostrar();

  // 3. A pessoa pediu uma quantidade e ainda falta: busca em volta do centro, ponto a ponto,
  //    ate chegar la ou acabarem os pontos.
  if (pedidos) {
    const contar = () => escolherNovos(encontrados, jaTenho, cidade, null).novos.length;
    let tenho = contar();
    let vazios = 0;
    for (const ponto of EM_VOLTA) {
      if (tenho >= pedidos || vazios >= PONTOS_VAZIOS_PARA_PARAR) break;
      avisar(`Buscando mais em volta: ${tenho} de ${pedidos}...`);
      // Termo puro, sem a cidade: quem decide o lugar e o ponto no mapa. O que cair fora da
      // cidade sai depois, pelo endereco.
      aoVivo.ponto?.(deslocar(centro, ponto));
      encontrados.push(...(await buscarRapido(programa, { consultas: termos, ...deslocar(centro, ponto), raioM: 3_000, zoom: 15 })));
      mostrar();
      const agora = contar();
      vazios = agora > tenho ? 0 : vazios + 1;
      tenho = agora;
    }
  }
  if (encontrados.length === 0) {
    throw new ErroDaBusca(
      "A busca não trouxe nenhum negócio. Tente outro jeito de dizer o nicho, ou confira o nome da cidade.\n" +
        "Se já funcionou antes e parou, o Google pode ter limitado as buscas desta internet: espere uma hora e tente de novo.",
    );
  }

  // 4. Visita o site de quem tem site proprio, atras de e-mail e redes. Leva alguns segundos,
  //    por isso roda antes de ler os leads guardados, e o que achou e copiado pelo id.
  const candidatos = escolherNovos(encontrados, lerTudo().negocios, cidade, null).novos.slice(0, pedidos ?? Infinity);
  const comSite = candidatos.filter((c) => c.tipoSite === "proprio").length;
  if (comSite) {
    fase("sites");
    avisar(`Visitando os sites: 0 de ${comSite}...`);
    await visitarSites(candidatos, {
      avisar: (feitos, total, negocio) => {
        avisar(`Visitando os sites: ${feitos} de ${total}...`);
        aoVivo.site?.(negocio);
      },
    });
  }
  const visitados = new Map(candidatos.map((c) => [c.id, c]));

  // Os leads sao lidos so agora: a busca leva segundos, e eles podem ter mudado nesse tempo.
  const { listas, negocios } = lerTudo();
  const busca = { termo: termos.join(", "), cidade, em: new Date().toISOString() };
  const escolhidos = escolherNovos(encontrados, negocios, cidade, busca);
  const { repetidos, deFora, semTelefone } = escolhidos;
  // Vieram mais do que o pedido: ficam os primeiros. Os outros aparecem numa proxima busca.
  const novos = (pedidos ? escolhidos.novos.slice(0, pedidos) : escolhidos.novos).map((novo) => {
    const visitado = visitados.get(novo.id);
    return visitado ? { ...visitado, n: novo.n, busca } : novo;
  });

  // A lista so e criada se tem quem por nela.
  let lista = listaId ? listas.find((l) => l.id === listaId) : null;
  if (listaId && !lista) throw new ErroDaBusca("A lista escolhida não existe mais. Escolha outra e busque de novo.");
  if (!lista && novos.length) {
    const criada = acharOuCriar(String(nomeDaLista ?? "").trim() || nomeAutomatico(termos, cidade));
    if (criada.erro) throw new ErroDaBusca(criada.erro);
    lista = criada.lista;
  }
  for (const novo of novos) novo.lista = lista.id;
  gravarNegocios([...negocios, ...novos]);

  return {
    cidade,
    termos,
    lista: lista ? { id: lista.id, nome: lista.nome } : null,
    pedidos,
    novos: novos.length,
    celulares: novos.filter((n) => n.celular).length,
    quentes: novos.filter((n) => n.analise?.temperatura === "quente").length,
    comEmail: novos.filter((n) => n.emails?.length).length,
    comInstagram: novos.filter((n) => n.redes?.instagram).length,
    repetidos,
    deFora,
    semTelefone,
    total: negocios.length + novos.length,
  };
}

// ---- A busca pedida pela tela: uma por vez, com o andamento a mostra ----------------------
// O radar da tela le o "ao vivo": o centro da cidade, cada negocio assim que aparece (com a
// nota) e um registro do que aconteceu, com a hora. Fica guardado ate a proxima busca, para
// o mapa continuar mostrando a ultima.
const estado = { rodando: false, etapa: "", resultado: null, erro: null };
let aoVivo = vazio();

function vazio(pedido = {}) {
  return { cidade: pedido.cidade ?? "", termos: pedido.termos ?? [], pedidos: pedido.quantos ?? null, comecou: null, terminou: null, fase: "", centro: null, varrendo: null, pontos: new Map(), registro: [] };
}

/** O resumo de um negocio que o radar precisa. */
function paraOMapa(n) {
  return {
    id: n.id, nome: n.nome, tipo: n.tipo, lat: n.lat, lon: n.lon,
    pontos: n.analise?.pontos ?? 0, temperatura: n.analise?.temperatura ?? "frio",
    nota: n.nota, avaliacoes: n.avaliacoes, celular: n.celular, telefone: n.telefone,
    instagram: n.redes?.instagram ?? "", email: n.emails?.[0] ?? "", tipoSite: n.tipoSite, lacunas: n.analise?.lacunas ?? [], maps: n.maps,
  };
}

const MAX_REGISTRO = 400;
function registrar(tipo, texto, extra = {}) {
  aoVivo.registro.push({ em: new Date().toISOString(), tipo, texto, ...extra });
  if (aoVivo.registro.length > MAX_REGISTRO) aoVivo.registro.splice(0, aoVivo.registro.length - MAX_REGISTRO);
}

const FRASE_DA_FASE = {
  cidade: "Localizando a cidade",
  mapa: "Varrendo o mapa",
  sites: "Lendo os sites dos negócios",
};

export function situacaoDaBusca() {
  return { ...estado };
}

/** O que o radar mostra. desde: quantas linhas do registro a tela ja tem. */
export function buscaAoVivo(desde = 0) {
  return {
    ...estado,
    cidade: aoVivo.cidade, termos: aoVivo.termos, pedidos: aoVivo.pedidos,
    comecou: aoVivo.comecou, terminou: aoVivo.terminou, fase: aoVivo.fase,
    centro: aoVivo.centro, varrendo: aoVivo.varrendo,
    pontos: [...aoVivo.pontos.values()],
    registro: aoVivo.registro.slice(Math.max(0, Number(desde) || 0)),
    totalDoRegistro: aoVivo.registro.length,
  };
}

/** Comeca a busca e volta na hora. Devolve o motivo de nao ter comecado, ou null. */
export function comecarBusca({ cidade, termos, listaId, nomeDaLista, quantos }) {
  if (estado.rodando) return "Já tem uma busca rodando. Espere ela terminar.";
  Object.assign(estado, { rodando: true, etapa: "Começando...", resultado: null, erro: null });
  aoVivo = vazio({ cidade, termos, quantos });
  aoVivo.comecou = new Date().toISOString();
  registrar("fase", `Nova busca: ${(termos ?? []).join(", ")} em ${cidade}${quantos ? `, até ${quantos} lugares` : ""}`);

  const acompanhar = {
    fase: (nome) => {
      aoVivo.fase = nome;
      if (FRASE_DA_FASE[nome]) registrar("fase", FRASE_DA_FASE[nome]);
    },
    centro: (centro) => (aoVivo.centro = centro),
    ponto: (ponto) => (aoVivo.varrendo = ponto),
    lugares: (negocios) => {
      for (const n of negocios) {
        if (aoVivo.pontos.has(n.id)) continue;
        const ponto = paraOMapa(n);
        aoVivo.pontos.set(n.id, ponto);
        registrar("lead", n.nome, { id: n.id, pontos: ponto.pontos, temperatura: ponto.temperatura, categoria: n.tipo });
      }
      // Corte do pedido: quem saiu do corte sai do mapa.
      const ficam = new Set(negocios.map((n) => n.id));
      for (const id of aoVivo.pontos.keys()) if (!ficam.has(id)) aoVivo.pontos.delete(id);
    },
    site: (negocio) => {
      const antes = aoVivo.pontos.get(negocio.id);
      if (!antes) return;
      const depois = paraOMapa(negocio);
      aoVivo.pontos.set(negocio.id, depois);
      const achou = [depois.instagram && !antes.instagram ? "Instagram" : "", depois.email && !antes.email ? "e-mail" : ""].filter(Boolean);
      if (achou.length) registrar("site", negocio.nome, { id: negocio.id, achou, pontos: depois.pontos, temperatura: depois.temperatura });
    },
  };

  buscar({ cidade, termos, listaId, nomeDaLista, quantos, avisar: (texto) => (estado.etapa = texto), aoVivo: acompanhar })
    .then((resultado) => {
      estado.resultado = resultado;
      registrar("fim", `Pronto: ${resultado.novos} ${resultado.novos === 1 ? "lead novo" : "leads novos"}, ${resultado.quentes} ${resultado.quentes === 1 ? "quente" : "quentes"}`);
    })
    .catch((falha) => {
      estado.erro = falha instanceof ErroDaBusca ? falha.message : "A busca deu um erro que eu não esperava. Tente de novo.";
      registrar("erro", estado.erro.split(/\r?\n/)[0]);
      if (!(falha instanceof ErroDaBusca)) console.error(new Date().toISOString(), "busca", falha);
    })
    .finally(() => {
      estado.rodando = false;
      estado.etapa = "";
      aoVivo.fase = estado.erro ? "erro" : "pronto";
      aoVivo.varrendo = null;
      aoVivo.terminou = new Date().toISOString();
    });
  return null;
}
