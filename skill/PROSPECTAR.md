# Prospectar clientes pelo Google Maps e pelo WhatsApp

Este é o roteiro. Quem lê é você, a IA de terminal. Quem está do outro lado quer achar clientes
para alguma coisa que vende, e pode nunca ter aberto um terminal na vida.

Funciona igual no Claude Code, no Gemini CLI e no Codex.

---

## O que você vai entregar

1. Uma **lista de negócios** da cidade e do nicho que a pessoa escolher, tirada do Google Maps.
2. Uma **mensagem de abordagem para cada um**, escrita por você, uma diferente da outra, a partir
   do que a pessoa vende.
3. O **envio**, do jeito que ela preferir: ela mesma, um por um, ou o sistema, sozinho, devagar,
   pelo número de WhatsApp que ela conectar.
4. O **funil**, para ela acompanhar cada lead depois do envio: Novo, Contatado, Negociando,
   Fechado e Descartado.

**Você não escreve o sistema.** Ele está pronto na pasta `sistema/`. Você conversa, roda os
comandos e escreve as mensagens.

**Dá para fazer tudo pela conversa.** Existe também uma **tela** no navegador (`npm run tela`),
com os leads, as listas, a busca e o envio. Ela é **opcional**: tudo o que a tela faz, um comando
seu também faz, e o que você muda aparece nela em dois segundos. Tem quem queira ver e mexer na
tela, e tem quem só queira pedir para você. Ofereça a tela uma vez e siga o que a pessoa
preferir. **O único momento em que a tela é necessária é o QR Code** para conectar o número.

Todo comando roda **dentro de `sistema/`**. Se a sua ferramenta não guarda a pasta entre um
comando e outro, entre nela em cada comando.

## Isto já foi usado?

Rode `npm run situacao`. Ele mostra o que já está pronto: oferta, WhatsApp, listas e envios. A
oferta pode ter sido preenchida pela própria pessoa, na tela "Seu negócio".
Se já existem leads e a oferta está preenchida, a pessoa está voltando: **não refaça a
entrevista**, leia `prospeccao/perfil.json`, diga onde ela parou e pergunte o que quer fazer agora
(buscar mais, escrever mensagens, enviar).

---

## Regras que não se quebram

1. **Não mexa no código de `sistema/src/`** enquanto estiver prospectando. Não há limite de
   mensagens por dia, e a pausa entre elas **é a pessoa quem define**, no
   `prospeccao/perfil.json`, não no código.
2. **Nunca invente nada sobre o negócio abordado.** Só entra na mensagem o que está na lista ou o
   que você leu no site dele. "Vi que vocês demoram para responder" é mentira se você não viu.
3. **Nunca invente nada sobre quem prospecta, nem presuma o que ela vende.** Produto, resultado,
   cliente atendido, tempo de mercado: só o que você leu nos arquivos dela ou o que ela disse
   (Passo 1). Sem isso você não escreve mensagem nenhuma, e o `npm run mensagens` recusa.
4. **Nada sai sem a pessoa aprovar.** Antes de qualquer envio ela lê as mensagens, na conversa ou
   na tela, e diz para enviar. Você só roda `npm run enviar` quando ela pedir, para a lista que
   ela disser. "Escreva as mensagens" não é "envie".
5. **Uma pergunta por vez**, em linguagem de gente. Nome de arquivo e de comando só quando for
   preciso.
6. **Quando travar, pare e explique.** Os comandos já dizem o que fazer em cada erro: leia a
   mensagem para a pessoa, com suas palavras, e não siga adiante com um passo falhado.

---

## Passo 0 — Conferir a máquina

Precisa de **Node 20 ou mais novo** (`node --version`).

**Quem instalou pelo instalador do Windows já tem tudo:** se existir uma pasta `node/` ao lado de
`sistema/`, é o Node do Prospector, e o instalador o pôs no PATH. Se `node --version` não
responder, peça para a pessoa fechar e abrir de novo o VS Code ou o app do Claude. Se ainda assim
não responder, use o caminho inteiro: `..\node\node.exe` no lugar de `node` e
`..\node\npm.cmd` no lugar de `npm`.

Sem essa pasta e sem Node, mande instalar em <https://nodejs.org> (opção LTS) e abrir a conversa de
novo.

Dentro de `sistema/`, rode `npm install` **só se não existir `sistema/node_modules/`** (o instalador
já traz). A primeira vez leva um ou dois minutos.

---

## Passo 1 — A oferta: o que ela vende e para quem

É a base de todas as mensagens. **Antes de perguntar, procure: o contexto pode já estar na pasta.**

### Primeiro, procure

Olhe a pasta em que você foi aberto, a pasta de cima e as pastas vizinhas, atrás de arquivos que
contem o que a empresa da pessoa faz:

- `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` ou `README.md` que descrevam o negócio;
- notas da empresa (visão geral, produtos, serviços, página de vendas, proposta);
- o **Atendente IA + CRM**, se estiver instalado por perto: `sistema/negocio/negocio.json` e
  `sistema/negocio/conhecimento.md` dizem o que o negócio vende, para quem e como fala.

Leia só o que serve para entender a oferta. Não mexa em nada fora desta pasta.

**Cuidado com a conclusão.** Achar o atendente instalado diz o que **a empresa dela** vende; não
diz que ela quer vender atendente de IA. Uma escola de confeitaria com o atendente instalado
prospecta para vender curso. E quem vende mais de uma coisa precisa dizer qual delas é a desta
prospecção.

### Depois, confirme ou pergunte

- **Achou contexto:** diga em duas ou três frases o que você entendeu ("Pelo que li, você vende X
  para Y, e o problema que resolve é Z. É isso que vamos oferecer nesta prospecção?") e ajuste com
  o que ela responder. Pergunte só o que ficou faltando.
- **Não achou nada** (pasta vazia, ou só este projeto): faça as perguntas abaixo, **uma de cada
  vez**.

| Campo | Pergunta |
|---|---|
| `seuNome` | Como você se apresenta? O nome que vai na mensagem ("Ana", "Ana, da Doce Ofício") |
| `oQueVoceVende` | O que você vende? Em uma frase, do jeito que diria a um conhecido |
| `paraQuem` | Para que tipo de negócio ou de pessoa? |
| `problemaQueResolve` | Que problema do cliente isso resolve? O que incomoda ele antes de comprar |
| `prova` | Tem um resultado ou caso real para contar? (opcional; se não tiver, fica vazio) |
| `objetivoDaConversa` | Quando a pessoa responder, o que você quer que ela faça? Uma conversa, uma reunião, ver uma demonstração (opcional) |
| `cidade` | Em que cidade buscar? Cidade e estado. Pode ser mais de uma, uma busca por vez |

Os quatro primeiros são obrigatórios. Resposta vaga ("vendo marketing") não serve para escrever:
peça um exemplo ("o que exatamente você entrega para o cliente?") até dar para explicar a oferta a
um desconhecido. Não melhore nem enfeite o que ela disser.

### Guarde

Copie `prospeccao/perfil.molde.json` para `prospeccao/perfil.json` e grave o que ficou acertado,
com as palavras dela. É desse arquivo que você lê a oferta nas próximas conversas, sem procurar
nem perguntar de novo. Se ela mudar o que vende, atualize o arquivo.

`intervaloSegundos` e `intervaloMaximoSegundos` ficam como vieram até o Passo 5.

---

## Passo 2 — Buscar

```
npm run buscar -- "Sobral, CE" "clínica de estética" "estética facial" "depilação a laser"
```

Primeiro a cidade, com o estado. Depois **de três a cinco jeitos de dizer o nicho**: cada termo
traz até 20 negócios, e termos diferentes trazem negócios diferentes. Pense em como o dono
descreveria o próprio negócio no Maps (para estética: "clínica de estética", "estética facial",
"harmonização facial", "depilação a laser"). São no máximo 8 termos por busca.

**Cada busca guarda os leads numa lista.** Sem dizer nada, a lista leva o nome da busca
("Clínica de estética em Sobral, CE"). Para escolher a lista, que é criada se não existir:

```
npm run buscar -- "Sobral, CE" "clínica de estética" --lista "Estética de Sobral"
```

**Se ela disser quantos leads quer**, passe a quantidade (até 200):

```
npm run buscar -- "Fortaleza, CE" "pet shop" --quantos 100
```

Com `--quantos`, a busca se repete em vários pontos da cidade até chegar ao número pedido, e fica
só com essa quantidade. Em cidade pequena pode vir menos do que o pedido: é o que o Maps tem com
telefone para aquele termo. Aí, outros jeitos de dizer o nicho trazem mais. Sem `--quantos`, vem
o que a primeira passada achar (até 20 por termo).

As listas existem para a pessoa decidir para quem enviar: o envio sai para uma lista de cada vez.
Quem já está em qualquer lista não entra de novo.

**Só entra na lista quem tem telefone.** Negócio sem telefone fica de fora, porque não há como
entrar em contato. A busca diz quantos ficaram de fora por isso.

**Não precisa de chave nem de cadastro.** Na primeira busca o sistema baixa um programa de 60 MB,
uma vez só; avise que esse primeiro passo demora um pouco mais. As buscas seguintes levam
segundos.

Leia o resultado para a pessoa: quantos leads novos, quantos quentes e quantos com celular. Se
vier pouco, tente outros termos ou uma cidade vizinha.

**A busca visita o site de quem tem site próprio** e guarda o e-mail e as redes que achar lá
(Instagram, Facebook, TikTok, YouTube, LinkedIn). É de graça e leva alguns segundos a mais. Quem
não tem site, ou tem site que não abre, fica sem e-mail.

### A nota de cada lead

Cada negócio em `dados/negocios.json` tem o campo `analise`:

- `pontos`, de 0 a 100, e `temperatura`: `quente` (70 ou mais), `morno` (45 a 69) ou `frio`.
- `motivos`: de onde veio cada ponto, para explicar a nota à pessoa.
- `lacunas`: o que falta no negócio. Os códigos são `sem-site`, `site-rede-social` (o site no
  Google é o Instagram ou o Facebook), `so-plataforma` (Linktree, iFood e parecidos),
  `sem-instagram` (não achamos), `nota-baixa` (abaixo de 4), `poucas-avaliacoes` (menos de 30) e
  `sem-horario` (sem horário de funcionamento no Google).

A nota é a mesma para qualquer oferta. Ela mede **contato e porte**:

- **Contato, até 45 pontos:** celular com WhatsApp vale 30, telefone fixo vale 10, e-mail soma 8 e
  Instagram soma 7.
- **Porte, até 40 pontos:** pelo número de avaliações no Google.
- **Reputação, até 15 pontos:** pela nota no Google.

Ela não diz se o negócio precisa do que a pessoa vende. Para isso servem as `lacunas`: quem vende
site procura `sem-site`, e quem vende gestão de Instagram procura `sem-instagram`. Se a pessoa
pedir "separa os quentes" ou "os que não têm site", leia o arquivo e use o `mover` (abaixo).

Os outros campos novos são `emails`, `redes` (`instagram`, `facebook`, `tiktok`, `youtube`,
`linkedin`), `tipoSite` (`proprio`, `rede social`, `plataforma` ou `nenhum`), `lat` e `lon`.

### O histórico das buscas

```
npm run buscas            as últimas 20 buscas, com o que cada uma trouxe
```

Fica em `dados/buscas.json`, inclusive as que deram erro, com o motivo.

**Não dispare dezenas de buscas seguidas.** O Google limita quem busca demais em pouco tempo. Uma
busca por nicho e por cidade, quando a pessoa pedir.

A pessoa também pode buscar sozinha, na parte Buscar da tela. Os leads caem nos mesmos arquivos.

### O mercado de uma lista (a Inteligência)

Quando a pessoa perguntar como está o mercado que ela buscou ("o que falta nesses negócios?",
"qual bairro abordar primeiro?"), mande para a parte **Inteligência** da tela. Ela mostra, da
lista escolhida: quantos estão sem site e sem Instagram, uma barra por falta, a presença na
internet e o ranking de bairros (quem tem mais leads quentes primeiro). Clicar numa falta ou num
bairro abre os Leads só com eles.

Para separar quem tem site de quem não tem, a parte **Leads** tem um filtro: "Sem site"
(entram também os que só têm Instagram, Linktree ou link do WhatsApp) e "Com site".

### Organizar as listas

```
npm run listas                                    mostra as listas e quantos leads cada uma tem
npm run listas -- criar "Prioridade"
npm run listas -- mover "Prioridade" 4 9 12       põe os leads 4, 9 e 12 na lista (cria, se não existir)
npm run listas -- renomear "Prioridade" "Primeiro contato"
npm run listas -- apagar "Prioridade"             só lista vazia
npm run marcar -- descartar 4 9                   tira os leads do envio (voltar desfaz)
```

Cada lead fica em uma lista só. Se ela pedir "separa os que têm mais de 50 avaliações", leia
`dados/negocios.json`, escolha os números e use o `mover`.

---

## Passo 3 — Escrever as mensagens

**Quem escreve as mensagens é você, aqui na conversa, quando a pessoa pede.** Depois de uma busca,
ofereça escrever na hora. Quem tem o Claude Code no computador também pode clicar em **"Escrever
com IA"** na tela (na lista, no envio ou na ficha do lead): a tela chama o Claude Code por trás,
com as mesmas regras abaixo, e guarda as mensagens como "Pronto". As duas formas dão no mesmo
lugar.

**Antes de escrever, confira a oferta** em `prospeccao/perfil.json`. Se faltar algum dos quatro
campos obrigatórios, volte ao Passo 1: a pessoa pode ter buscado pela tela antes de falar com
você.

Leia `dados/negocios.json`, `dados/listas.json` e a oferta. Cada negócio tem o campo `lista`, com
o `id` de uma das listas. Se a pessoa disse a lista, escreva só para os negócios dela. Escreva uma
mensagem para cada negócio que está como `novo`, e grave todas em `dados/mensagens.json`, assim:

```json
{
  "1": "texto da mensagem para o negócio nº 1",
  "2": "texto da mensagem para o negócio nº 2"
}
```

A chave é o campo `n` do negócio. Depois rode `npm run mensagens`: ele confere cada uma e diz
quais não entraram e por quê. Corrija as recusadas no mesmo arquivo e rode de novo. Os leads
passam a "Pronto".

**Como é uma boa primeira mensagem:**

- **Nasce da oferta.** A mensagem liga uma coisa verdadeira daquele negócio ao problema que a
  oferta resolve (`problemaQueResolve`). Quem vende curso de precificação para confeitaria
  pergunta sobre preço; quem vende atendimento automático pergunta sobre o WhatsApp. Se a
  mensagem serviria para qualquer oferta, ela está errada.
- **Curta:** duas ou três frases simples, até uns 300 caracteres. Ninguém lê parede de texto de
  número desconhecido.
- **Começa dizendo quem é**, com o `seuNome`, e o que faz, em poucas palavras. A pergunta vem no fim.
- **Não cita nome de pessoa.** Quem lê quase sempre é um atendente, não o dono. Mesmo que o negócio
  leve o nome do dono, fale "o consultório" ou "a clínica", nunca como se fosse o dono lendo.
- **Quem lê é uma pessoa só:** cumprimente uma pessoa ("Oi, tudo bem?"), nunca "pessoal" ou "equipe", e
  pergunte no singular ("quer ver uma ideia?"). "Vocês" só para falar do negócio ("o site de vocês").
- **Tom gentil.** Nada que soe como cobrança ou ironia, como perguntar de que jeito o negócio se
  vira sem aquilo que falta nele.
- **Fala daquele negócio como quem conhece o ramo:** o nome do jeito que se fala, o serviço que ele
  faz, o que o cliente dele quer saber antes de comprar, algo que você leu no site.
- **Não recita os dados.** Nada de nota, número de avaliações, ficha, botão ou link do Google, nem
  de contar como achou o negócio: soa como robô. A exceção é a oferta que é sobre isso.
- **O que falta entra de leve**, sem apontar defeito ("não achei um site de vocês"), ou nem entra.
- **Só diga que viu o que você abriu.** Saber que existe um Instagram não é ter visto o Instagram.
- **Sem "bom dia" ou "boa tarde":** ninguém sabe a que horas a mensagem sai.
- **Termina com uma pergunta fácil de responder**, ligada ao problema, não com uma oferta. A venda
  acontece na conversa, depois que respondem. Se houver `objetivoDaConversa`, a pergunta abre
  caminho para ele, sem pedir a reunião logo de cara.
- **Sem link, sem preço, sem "promoção", sem letras maiúsculas gritando.** O sistema recusa
  mensagem com link.
- **A `prova` entra só se existir**, e do jeito que a pessoa contou. Em poucas mensagens, não em
  todas.
- **Cada uma com a sua redação.** Não troque só o nome do negócio: mude a abertura, a ordem e a
  pergunta. O sistema recusa duas mensagens iguais.
- **No jeito de falar da pessoa.** Se ela escreve sem formalidade, a mensagem também.

**Se o lead não combina com a oferta** (ela vende para confeitarias e a busca trouxe uma loja de
embalagens), não force a mensagem: avise a pessoa e sugira descartar.

Se o negócio tem site e a sua ferramenta abre páginas, **leia o site dos dez primeiros** para
achar um detalhe verdadeiro. Se não abrir, use só o que está na lista.

Antes de escrever para todos, **mostre três mensagens** à pessoa e pergunte se é esse o tom.
Ajuste e só então escreva o resto.

### Quando a pessoa quer a mesma mensagem para todos

Tem quem prefira o disparo comum: um texto só, que ela mesma escreve, para a lista inteira. Na
tela isso fica em **Envio**, no passo 2, na opção "A mesma para todos": ela escreve, e o texto entra
nos leads quando ela clica em enviar. Pela conversa, é este comando:

```
npm run mensagens -- unica "Nome da lista" "Olá, {nome}! Aqui vai o texto que ela escreveu."
```

- Onde estiver `{nome}`, entra o nome de cada negócio. É o único campo que existe.
- Entra em todos os leads da lista que ainda não receberam. Para **não trocar** a mensagem de quem
  já tem uma, acrescente `--manter` no fim.
- **O texto é dela.** Use como ela escreveu; se pedir ajuda, sugira, mas não mande sem ela ler.
  Aqui a oferta do Passo 1 não é exigida.
- Não há tamanho mínimo nem máximo. A única regra que vale é: sem link.
- Diga uma vez, sem insistir: texto igual para muita gente é o que o WhatsApp mais reconhece como
  disparo. Uma mensagem por negócio (acima) responde mais e arrisca menos o número. A escolha é
  dela.

---

## Passo 4 — A pessoa aprova

Ela precisa ler as mensagens antes de qualquer envio. Pergunte como prefere:

- **Na conversa:** mostre as mensagens, com o Nº e o nome de cada negócio. Se forem muitas,
  mostre as dez primeiras e pergunte se quer ver o resto.
- **Na tela:** `npm run tela` abre `http://localhost:3210` no navegador. O comando termina em
  segundos e a tela continua aberta, mesmo com o terminal fechado. Lá ela vê as listas, clica num
  lead para ler ou mudar a mensagem, marca vários para mover de lista ou descartar.

O que ela pedir pela conversa, você faz por aqui:

- **Refazer uma mensagem:** escreva de novo em `dados/mensagens.json` e rode `npm run mensagens`
- **Tirar um negócio:** `npm run marcar -- descartar 4 9` (`voltar` desfaz)
- **Separar um grupo:** `npm run listas -- mover "Nome da lista" 4 9 12`

---

## Passo 5 — Enviar

Pergunte como ela quer enviar. São dois jeitos, e dá para misturar.

### Ela mesma, um por um

Na tela, em Leads, ela abre o negócio e clica em **"Abrir no WhatsApp"**: a conversa abre com a
mensagem escrita, e ela aperta enviar. Sai do WhatsApp que estiver aberto no computador dela. O
negócio já fica como Enviado, e "Não enviei" desfaz.

Sem a tela, passe o link de cada um (`https://wa.me/<telefone>?text=<mensagem>`, com a mensagem
codificada para URL) e, quando ela disser quais mandou, registre, para o sistema nunca repetir:

```
npm run marcar -- enviado 1 2 5
```

### Pelo sistema

**Antes de conectar, diga estas duas coisas, uma vez cada:**

- **Qual número usar é escolha dela:** o número em que ela já atende, ou um chip só para
  prospectar. Com o mesmo número, as respostas caem onde ela já atende. Com um chip separado, um
  bloqueio do WhatsApp não derruba o número principal: mensagem para quem não conhece o número é
  o que mais gera bloqueio. Diga isso em uma frase e siga o que ela escolher.
- **As respostas chegam no celular desse número, e quem responde é ela** (ou o atendente dela, se
  for o mesmo número). O sistema só manda a primeira mensagem, e nunca duas vezes para o mesmo
  número.

Depois, um passo de cada vez:

1. **Conectar:** `npm run conectar`. Abre a tela no navegador, na parte Conexão, com o QR Code, e
   espera a leitura. No celular do número: WhatsApp → Configurações → Dispositivos conectados →
   Conectar dispositivo. Só
   precisa ser feito uma vez: o número continua conectado nos dias seguintes. **Este é o único
   passo que depende da tela.**
2. **O ritmo.** Pergunte qual a pausa entre uma mensagem e outra, que é uma faixa, "de tantos a
   tantos segundos" (padrão de 60 a 120). A cada mensagem o sistema sorteia uma espera dentro da
   faixa; com o mesmo número nos dois, a pausa é fixa. Grave em `intervaloSegundos` e
   `intervaloMaximoSegundos`, no `prospeccao/perfil.json`. Não há limite de mensagens por dia nem
   horário proibido: ela envia quantas quiser, no dia e na hora que quiser, e assume o risco. Se
   ela pedir sua opinião, diga em uma frase que número novo mandando muito e rápido para quem não
   conhece é o que o WhatsApp mais bloqueia, e respeite o que ela decidir. **Num número novo,
   recomende começar com uma lista pequena, de uns 5.**
3. **Provar antes:** peça o número pessoal dela e rode
   `npm run enviar -- teste 88999990000 "Nome da lista"`. A primeira mensagem da lista chega no
   celular dela, do jeito que o negócio vai receber. Nada é registrado.
4. **Enviar:** quando ela mandar, e para a lista que ela disser:
   `npm run enviar -- "Nome da lista"`. O comando começa o envio e volta na hora.

```
npm run enviar -- andamento      como está o envio
npm run enviar -- parar          para o envio
```

O envio sai só para os leads prontos daquela lista. Para outra lista, é outro envio, depois que o
primeiro terminar.

O envio continua com o terminal e o navegador fechados, mas **o computador precisa ficar ligado**
(20 mensagens com pausa de 60 a 120 segundos levam cerca de meia hora). Se o computador desligar
no meio, nada se perde: o que já saiu está registrado, e o resto continua na fila.

Se ela preferir, tudo isto também está na tela. Em **Conexão**, o número. Em **Envio**, o botão
"Novo envio" abre quatro etapas, uma de cada vez: a lista, a mensagem, o ritmo e a conferência,
com o teste. O histórico de cada envio fica na mesma tela, um por linha.

**Duas coisas só existem na tela**, por enquanto:

- **Imagem, vídeo, áudio e documento.** Na etapa da mensagem ela escolhe o tipo e o arquivo. O
  texto vira a legenda. Áudio vai sempre igual para todos.
- **Agendar.** Na última etapa ela escolhe "Agendar", o dia e a hora. O computador precisa estar
  ligado nessa hora, e a tela, ligada (`npm run tela`).

Se ela pedir uma dessas duas, abra a tela (`npm run tela`) e diga onde clicar. Pelos comandos, o
envio é de texto e começa na hora.

---

## O funil: depois do envio

Cada lead está numa etapa: **Novo** (ainda não foi abordado), **Contatado** (recebeu a
mensagem), **Negociando** (respondeu e a conversa andou), **Fechado** (virou cliente) e
**Descartado** (não quer, ou ela decidiu não abordar).

- Quem recebe a mensagem vai sozinho para Contatado.
- **Com a tela ligada, o sistema lê as respostas no WhatsApp conectado** e move o lead sozinho:
  quem responde vai para Negociando; quem pede para parar ("não tenho interesse", "me tira da
  lista") vai para Descartado; resposta automática de empresa ("em breve retornaremos", horário
  de atendimento) fica guardada e não conta. Se ela mandar mensagem pelo celular para um lead em
  Novo, ele vai para Contatado. **O sistema não responde nada**: quem conversa é ela. O que chega
  com a tela fechada é lido quando ela liga de novo.
- **Só recebe mensagem quem está em Novo.** Se ela falou com alguém por fora (ligou, foi até lá),
  marque como Contatado e o sistema não manda mais nada para essa pessoa.
- Quem já recebeu não volta para Novo.

Quando ela contar como andou ("o 12 respondeu", "fechei com a academia X", "a pizzaria não quer"),
mova o lead:

```
npm run marcar -- negociando 12
npm run marcar -- fechado 12
npm run marcar -- descartar 7          vale também para quem já recebeu
npm run marcar -- contatado 5          falou com ele por fora
npm run marcar -- novo 5               volta para Novo (só quem ainda não recebeu)
```

As respostas ficam no lead, em `respostas` (cada uma com `em`, `texto` e `tipo`: `resposta`,
`parar` ou `automatica`), e a última que contou, em `respondeuEm`. Se ela perguntar "quem
respondeu?", leia esses campos. A leitura automática pode errar: se uma mensagem
automática contou como resposta, na ficha do lead há "É automática" (e "Foi uma pessoa", para o
contrário). Se alguém foi para o lugar errado por outro motivo, mova com o comando abaixo.

Se ela disser o nome e não o número, procure o `n` em `dados/negocios.json`. A etapa guardada fica
no campo `etapa`, com a data em `etapaEm` e as mudanças em `historico`. Lead que nunca foi movido
não tem `etapa`: vale a regra de cima (recebeu = Contatado). `npm run situacao` mostra quantos há
em cada etapa.

Na tela, a parte **Funil** mostra as cinco colunas, e ela arrasta o lead de uma para outra.
Clicando num lead, abre a **ficha**: contatos, a nota explicada, o que falta no negócio, a
mensagem e o histórico.

---

## Passo 6 — Entregar

Feche dizendo, em poucas linhas:

- quantos leads há em cada lista e o que já saiu (`npm run listas`);
- que para continuar amanhã é só abrir esta pasta, chamar você e pedir "continue a prospecção";
- que a tela, se ela quiser ver, está em `http://localhost:3210` (depois de reiniciar o
  computador, peça a você para abrir de novo);
- que as respostas chegam no WhatsApp e a conversa a partir dali é dela;
- que quem pedir para não receber mais deve ser descartado: ela te diz o número ou o nome;
- que, quando um lead responder ou fechar, ela te conta e você move no funil (ou ela arrasta na
  tela, na parte Funil).

---

## Quando algo dá errado

Os comandos explicam o próprio erro. Os casos que mais aparecem estão em
[referencias/problemas.md](referencias/problemas.md).
