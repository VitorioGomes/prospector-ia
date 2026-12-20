# Prospector IA

Ferramenta que encontra clientes novos: busca negócios no Google Maps, por cidade e por tipo de
negócio, envia a primeira mensagem pelo seu WhatsApp e acompanha quem respondeu num funil. Roda
no seu computador.

- **Buscar:** o nicho e a cidade, com os negócios aparecendo no mapa durante a busca.
- **Leads:** cada negócio com nota de 0 a 100, o que falta nele (sem site, sem Instagram) e
  filtros por lista, situação e site.
- **Inteligência:** o retrato de cada lista: o que mais falta nos negócios e os melhores bairros.
- **Envio:** a mesma mensagem para todos, com o nome de cada negócio, ou uma para cada lead,
  escrita pela IA. Texto, imagem, vídeo, áudio ou documento, na hora ou agendado, no ritmo que
  você escolher.
- **Funil:** quem responde vai para Negociando e quem pede para parar vai para Descartado.
  Mensagem automática de empresa não conta como resposta.

A IA é opcional. Com o Claude Code no computador, a tela escreve uma mensagem diferente para cada
lead, usando a sua assinatura do Claude, sem chave de API.

## Como instalar

### No Windows, sem precisar de IA

1. Baixe o **Prospector IA.zip** em
   [Releases](https://github.com/VitorioGomes/prospector-ia/releases/latest).
2. Clique com o botão direito no arquivo e escolha **Extrair tudo**.
3. Dentro da pasta extraída, abra **Instalar Prospector IA**. Se o Windows pedir confirmação,
   confirme que quer executar.

Ele instala em `Documentos\Prospector IA`, cria o atalho **Prospector IA** na área de trabalho e
abre a tela. Se o computador não tiver o Node, ele baixa uma cópia só para o Prospector. Para
atualizar, faça o mesmo com o zip novo: os leads, a conexão do WhatsApp e o seu perfil ficam.

Na primeira vez, a tela pergunta o que você vende e para quem. É isso que a IA usa para escrever
as mensagens.

### Com uma IA (Windows, Mac ou Linux)

Você precisa do [Node.js](https://nodejs.org) (versão LTS), do [Git](https://git-scm.com) e de
uma IA que trabalha nos arquivos do computador: o Claude Code (no aplicativo do Claude ou no VS
Code), o Codex ou o Gemini CLI.

Abra a IA numa pasta vazia e cole:

```
Clone o repositório https://github.com/VitorioGomes/prospector-ia e siga o roteiro em skill/PROSPECTAR.md.
```

Ela instala, pergunta o que você vende e faz a primeira busca com você.

## O que saber antes

- A busca não pede cadastro nem chave. Na primeira vez, baixa um programa de cerca de 60 MB.
- Para enviar pelo sistema, você conecta um número de WhatsApp: o do seu atendimento ou um chip
  só para isso. Mensagem para quem não conhece o número pode levar o WhatsApp a bloqueá-lo, e um
  chip separado protege o número principal. Envie aos poucos.
- Nada é enviado sem você ler e aprovar.
- O sistema lê as respostas só enquanto está aberto. O que chegar com ele fechado entra no funil
  quando você abrir de novo. Quem conversa com o lead é você, pelo celular.
- Testado em Windows.

## Licença

MIT. Veja [LICENSE](LICENSE). O que veio de outros projetos (o Garimpo, o mapa, a busca no Maps
e a fonte Inter) está em [CREDITOS.md](CREDITOS.md).
