/**
 * Mostra o historico das buscas, da mais nova para a mais antiga.
 *
 *   npm run buscas            as ultimas 20
 *   npm run buscas -- 100     as ultimas 100
 */
import { lerBuscas } from "./lib/buscas.mjs";

const quantas = Number(process.argv[2]) || 20;
const buscas = lerBuscas().slice(-quantas).reverse();
if (!buscas.length) {
  console.log("\nNenhuma busca feita ainda.\n");
} else {
  console.log("");
  for (const b of buscas) {
    const quando = new Date(b.em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    const oque = `${(b.termos ?? []).join(", ")} em ${b.cidade}`;
    if (b.erro) {
      console.log(`${quando}  ${oque}\n  Deu erro: ${b.erro.split("\n")[0]}\n`);
      continue;
    }
    const quentes = b.quentes ?? 0;
    const partes = [`${b.novos} ${b.novos === 1 ? "lead novo" : "leads novos"}`, `${quentes} ${quentes === 1 ? "quente" : "quentes"}`, `${b.celulares} com celular`];
    if (b.comEmail) partes.push(`${b.comEmail} com e-mail`);
    if (b.lista) partes.push(`lista "${b.lista.nome}"`);
    console.log(`${quando}  ${oque}${b.pedidos ? ` (pediu ${b.pedidos})` : ""}\n  ${partes.join(" · ")} · ${b.segundos} s\n`);
  }
}
