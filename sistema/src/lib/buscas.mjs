/**
 * O historico das buscas (decisao do dono, 28/11/2026): cada busca feita, pela tela ou pela
 * conversa, com o que trouxe. Fica em dados/buscas.json, da mais antiga para a mais nova.
 * A que deu erro tambem fica, com o motivo.
 */
import { randomBytes } from "node:crypto";
import { caminhos, gravarJson, lerJson } from "./arquivos.mjs";

/** Guarda so as ultimas, para o arquivo nao crescer para sempre. */
const MAXIMO = 500;

export const lerBuscas = () => lerJson(caminhos.buscas, []);

export function registrarBusca(busca) {
  const registro = { id: `b${randomBytes(4).toString("hex")}`, ...busca };
  gravarJson(caminhos.buscas, [...lerBuscas(), registro].slice(-MAXIMO));
  return registro;
}
