/**
 * Muda a situacao de negocios da lista, pelo numero. E o mesmo que os botoes da tela
 * fazem, para quando a pessoa pede pela conversa.
 *
 *   npm run marcar -- descartar 4 9     nao abordar esses
 *   npm run marcar -- voltar 4          desfaz o descarte
 *   npm run marcar -- enviado 3         ja mandei a mensagem a mao
 *   npm run marcar -- desfazer 3        marquei como enviado, mas nao mandei
 *   npm run marcar -- repetir 7         o envio falhou: volta para a fila
 *
 * As etapas do funil (Novo, Contatado, Negociando, Fechado, Descartado):
 *
 *   npm run marcar -- contatado 5       ja falei com ele por fora (nao recebe mais mensagem)
 *   npm run marcar -- negociando 5      respondeu e estamos conversando
 *   npm run marcar -- fechado 5         virou cliente
 *   npm run marcar -- descartar 5       nao quer (vale tambem para quem ja recebeu)
 *   npm run marcar -- novo 5            volta para Novo (so quem ainda nao recebeu mensagem)
 */
import { falhar } from "./lib/arquivos.mjs";
import { acaoExiste, aplicar } from "./lib/lista.mjs";

const [acao, ...numeros] = process.argv.slice(2);

if (!acaoExiste(acao ?? "") || numeros.length === 0) {
  falhar(
    "Use assim:\n  npm run marcar -- descartar 4 9\n  npm run marcar -- voltar 4\n  npm run marcar -- enviado 3\n  npm run marcar -- desfazer 3\n  npm run marcar -- repetir 7\n" +
      "No funil:\n  npm run marcar -- contatado 5\n  npm run marcar -- negociando 5\n  npm run marcar -- fechado 5\n  npm run marcar -- novo 5",
  );
}

let mudados = 0;
for (const numero of numeros) {
  const problema = aplicar(numero, acao);
  if (problema) console.log(`  nº ${numero}: ${problema}`);
  else mudados += 1;
}
console.log(`\nAtualizados: ${mudados}\n`);
