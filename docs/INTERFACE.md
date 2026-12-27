# Estilo da interface: Legacy e Modern20 (v2.49)

O R.A.M.A. tem dois estilos de interface, à escolha de cada conta:

- **Modern20** — a identidade nova, à escolha no Perfil.
  Ferramenta de mesa: letra de leitura (a sem serifa do sistema), números com
  algarismos de largura fixa, cantos leves, superfícies separadas por traço
  discreto, sombra só no que sai do plano da página (ver [Sombra](#sombra)),
  cor com função (recurso, estado, destaque).
- **Legacy** — a aparência da v2.48.4, exatamente: fonte pixel, caixa-alta,
  traço fino, seleção invertida e o véu de tela antiga. É o padrão de quem
  ainda não escolheu (desde a v2.49.2; na v2.49.0 e na v2.49.1 era o Modern20).

O estilo é **linguagem visual**, não cor. Claro, Escuro, Sistema, os temas
personalizados da conta e o tema próprio de uma ficha continuam definindo as
cores nos dois estilos, pela mesma hierarquia de sempre (js/tema.js). A aparência
dos dados (temas de dados) é outra configuração, separada.

## Como trocar

Perfil → lápis ao lado do avatar ("Tema e estilo do site") → seção **Estilo da
interface**, no alto do editor. É o único lugar: a aparência inteira (tema,
estilo e efeito) mora no editor, sem botão repetido em Exibição (v2.49.1). Cada
opção tem uma miniatura que desenha o próprio estilo e o selo "Selecionado".

Debaixo do Legacy fica o interruptor **Efeito de tela antiga** (linhas e
vinheta). É deste aparelho, não da conta (`rama.pref.efeitos`), e só aparece no
Legacy; a miniatura do Legacy acompanha. Ele segue o editor como o resto: mostra
na hora, **Salvar tema** guarda, **Cancelar** desfaz. Mudar só o efeito não faz
pedido nenhum ao servidor. O atalho "Ligar/Desligar efeitos" do menu da conta
continua.

Escolher mostra a **prévia** na página inteira, com o editor aberto. **Salvar
tema** grava a preferência na conta; **Cancelar**, Esc ou o X devolvem o estilo
confirmado. Só o que mudou é gravado: trocar apenas o estilo não regrava tema
nem lista de temas.

## Onde a preferência mora

| Onde | O quê |
|---|---|
| Planilha | `PERFIS.preferenciasJson.estiloInterface`: `"legacy"` ou `"modern20"`; ausente vale `"legacy"` |
| Sessão | `login`, `sessao` e `ler_perfil` devolvem `preferencias.estiloInterface` |
| Navegador | `rama.interface.<userId>`: cópia **por conta**, só para pintar antes da sessão responder |

- `js/interface.js` roda no `<head>` de toda página, logo depois de `tema.js`
  e antes das folhas: lê a conta guardada e o cache dela e põe
  `data-interface` no `<html>` antes da primeira pintura. Sem conta, sem cache
  ou com valor desconhecido, vale Legacy.
- `auth.js` sincroniza a cada login e retomada; sair volta ao padrão sem apagar
  o cache da conta. Trocar de conta nunca herda o estilo da anterior.
- Cada pessoa vê o **próprio** estilo: abrir a ficha ou a campanha de outra
  conta (editor, leitor, mestre, a ficha embutida no combate) não troca nada.
- Salvar segue o desenho das outras preferências: otimista na tela, um pedido
  por vez, só a última escolha vai, resposta antiga não passa por cima da nova,
  falha não vira "salvo" (a tela e o cache voltam ao estilo que a conta tem).
  Servidor anterior à v2.49 recusa a chave (`dados_invalidos`): a escolha fica
  no aparelho e o estado diz `local`.
- Outra aba da mesma conta acompanha pelo evento `storage`.

## Como os estilos convivem sem vazar

1. **O Legacy não conhece o Modern20.** `css/tokens.css`, `base.css`,
   `componentes.css`, `layout.css` e as demais folhas do Legacy partiram da
   v2.48.4 e recebem os componentes novos e os refinamentos de composição que
   valem para os dois estilos (ver [Composição](#composição-critérios-comuns));
   um teste confere que nenhuma delas menciona `data-interface` nem
   `modern20`.
2. **O Modern20 é uma camada.** `css/modern20/` tem uma folha par para cada
   folha do Legacy, carregada **logo depois dela** em cada página. Toda regra
   mora dentro de `:root[data-interface="modern20"]` — com `:where()`, sem peso
   de especificidade, nas folhas de componente. Fora disso, só `@keyframes`
   com prefixo `m20-`. Um teste lê as folhas e recusa qualquer regra solta e
   qualquer `!important`.
3. **Por que a ordem e o `:where()` importam.** A regra do Modern20 empata em
   especificidade com a do Legacy que ela redesenha e vence por vir depois. Um
   modificador do Legacy numa folha seguinte (o traço vermelho de
   `.ordem-poder--suspensa`, em ficha.css, sobre o `.recolhivel` de
   componentes.css) continua vencendo o componente de base do Modern20 — a
   forma de cada estado é a mesma nos dois estilos.
4. **Regra de escrita:** num componente que tem modificadores de borda ou de
   fundo no Legacy (`.recolhivel`, `.r-etiqueta`, `.bib-item`, `.condicao`,
   `.efeito`…), o Modern20 não usa o atalho `border:` e não troca a cor da
   borda; muda canto, espaçamento e letra. Quando troca uma propriedade que um
   modificador da MESMA folha também usa, ele declara o modificador de novo,
   logo abaixo (`.r-botao--perigo`, `.rolagem--critico`, `.tema-opcao--marcada`).
5. **Cores derivadas por contexto.** Os tons `--m20-*` (borda suave, realce,
   seleção suave, sombras) são misturas dos papéis do tema, declaradas no
   `<html>` e em todo `[data-tema-contexto]` (a janela do editor, a caixa de
   prévia) — para a mistura sair das cores daquele contexto. `--fundo-*` (que
   pode ser gradiente) só entra em `background`, nunca em `color-mix`.
6. **A estrutura é uma só.** O HTML que js/ui.js e as páginas montam é o mesmo
   nos dois estilos; o Modern20 não depende de classe nova. Única adição:
   `data-recurso` no recurso da ficha de Ordem (pv, pe, san, pd), que o Legacy
   não lê.

### O cabeçalho no Modern20

No desktop é uma barra só — marca, seções, espaço, agente e menu —, sem mudar o
HTML: a faixa interna vira `display: contents` e os filhos dela, junto da
`<nav>`, ficam na mesma linha. No celular a lista de seções volta a ser o painel
que o botão ☰ abre.

### Trocar com a página aberta

Só o atributo do `<html>` muda: nada é redesenhado, nenhuma consulta é feita,
nenhuma ficha é marcada como alterada. Antes de trocar, `interface.js` guarda o
que está no alto da página (ignorando janelas e avisos fixos) e, se o foco está
numa janela que rola, a posição dele; depois corrige as duas rolagens. Janelas,
avisos e notificações abertos recebem `.interface-entrou` e não repetem a
animação de entrada.

## Composição: critérios comuns

Estabelecidos no fluxo de personagens (página Personagens, escolha do sistema,
criação guiada de Ordem I e a Revisão dela) e válidos para as próximas telas.
A estrutura (HTML) é uma só; cada critério abaixo vale nos dois estilos, e o
que cada estilo decide diferente está em [Decisões de cada estilo](#decisões-de-cada-estilo).

### Ordem de leitura

Cada tela tem quatro camadas, com pesos distintos — nessa ordem:

1. **O que a pessoa veio fazer**: o conteúdo principal e a ação principal. Uma
   só ação principal por contexto, com o preenchimento cheio
   (`.r-botao--principal`): "+ Adicionar personagem" na página, "Continuar" ou
   "Criar personagem" na criação.
2. **Ações secundárias**: com peso proporcional. "Voltar" é botão comum;
   "Cancelar" numa janela que já tem o X é ação de texto; "Editar"/"Alterar"
   ao lado de um dado da Revisão são ação de texto sublinhada, não botões
   emoldurados no meio dos dados. Discreta na aparência, inteira na área:
   ação de texto também tem `min-height`/`min-width` de `--alvo-toque`
   (40 px no toque; 32 px só na Compacta com mouse), espaço entre vizinhas e
   o anel de foco do teclado — nada de área clicável sobreposta.
3. **Metadados**: o que identifica sem decidir — data, código de registro,
   contagens. Letra menor e tom recuado (`--cor-texto-3`), longe do nome.
4. **Ajuda**: o que só uma parte das pessoas precisa ler. Recolhida num
   `<details>` (teclado, toque e leitor de tela, sem depender de hover) ou dita
   uma vez, no lugar em que vale — nunca repetida sob cada título. O
   componente comum é `.r-ajuda-recolhida` (resumo sublinhado pontilhado, com
   a altura do alvo de toque): "Como mover para uma pasta" em Personagens, "O
   que significam as siglas" na Revisão. Uma legenda para o grupo, não um botão
   por sigla; abrir a legenda não muda nada na ficha.

### Agrupar

- **Proximidade antes de moldura.** O que é do mesmo grupo fica junto; uma
  moldura só para o grupo inteiro, não uma para cada item. Exemplo: os
  registros de Personagens são uma lista (`.registros--personagens`): uma
  moldura com linhas separadas por traço, em vez de onze cartões emoldurados.
- **Identidade separada do contexto.** Na linha do registro, o nome e, logo
  abaixo, quem ele é (etiqueta do sistema, classe, origem); depois, recuado,
  onde ele está (campanha, pasta). Ausência não vira texto: sem campanha, a
  linha de contexto não existe (nada de "Sem campanha").
- **A mensagem mora perto de quem a causou.** O que o "Continuar" tem a dizer
  (impedimento, aviso de fora das regras) fica no rodapé, ao lado dele, à
  vista mesmo com o corpo rolado — não no fim do corpo.
- **A limitação vem antes da escolha.** "O sistema fica gravado na ficha e não
  muda depois" abre a escolha do sistema, em uma frase, sem a justificativa
  interna.

### Estrutura conforme a função

| Conteúdo | Estrutura | Exemplo |
|---|---|---|
| itens do mesmo tipo, lidos de cima para baixo e comparados | lista em linhas | registros de Personagens; entradas do Catálogo e das bibliotecas das fichas (`.bib-itens`); criações do Homebrew |
| opções diferentes entre si, para escolher uma | cartões (a área inteira escolhe) | sistemas na escolha do tipo de ficha |
| um dossiê lido em ordem | faixas de largura total; duas colunas só entre blocos que se relacionam | Revisão: identidade → números → escolhas → conferência |
| números para comparar | indicadores com a sigla à vista e o nome por extenso para o leitor de tela (`abbr` + `.so-leitor`); para quem enxerga, a legenda recolhida logo abaixo, com só as siglas que a ficha usa | PV, PE, SAN ou PD, DEF e atributos na Revisão |
| estado que pede atenção | um traço lateral; a forma do traço distingue o tipo, não só a cor | Falta decidir (traço cheio) × Fora das regras (tracejado) |

- Os cartões de uma fileira têm a mesma altura e o conteúdo começa no alto,
  alinhado entre vizinhos (`.tipos-ficha`).
- Uma situação, uma linha: a Conferência final diz a situação uma vez ("Dá para
  criar agora. 1 decisão pendente fica na aba Progressão; 2 exceções aceitas
  ficam registradas nas Anotações.") e os grupos abaixo dizem o que fazer com
  cada coisa.

### Medidas e conteúdo variável

- **Nada de corte no que identifica.** Nome de personagem, de campanha e de
  pasta quebram linha (`overflow-wrap: break-word`), sem reticências; só
  rótulos curtos de navegação (abas de pasta) podem abreviar, com o nome
  inteiro no `aria-label`.
- **No celular, a identidade ocupa a largura**: retrato e alça numa coluna
  estreita, menu no alto, data numa linha só sob o contexto — em vez de
  colunas altas e vazias.
- **Etapas no celular**: um número solto não diz para onde se vai. Na criação
  de Ordem, até 560 px, a trilha dá lugar a "Etapa N de 6" sobre o nome da
  etapa e a um seletor "Ir para outra etapa…" com "número. nome" de cada uma
  — a atual marcada "(atual)", as ainda não alcançadas "(ainda não)" e
  desativadas. Voltar pelo seletor mantém o rascunho (e, vindo da Revisão,
  mostra "Voltar à revisão"); ir adiante passa pelas mesmas validações do
  Continuar. Na tela larga a trilha continua, com o nome de todas, e cada
  etapa já alcançada (menos a atual) é um botão de texto sublinhado com a
  altura do alvo de toque — o mesmo `irPara` do seletor; as não alcançadas
  ficam como texto, sem ação.
- **Escala de texto ampliada**: controles que não cabem encolhem (o campo cede,
  `min-width: 0`) em vez de empurrar a página para o lado.
- O rodapé da janela no celular põe Voltar e Continuar lado a lado e o
  Cancelar embaixo, como texto — nada de três faixas cheias empilhadas.

### Sombra

Sombra marca o que **sai do plano da página**, em quatro papéis
(`--m20-sombra-*`, só no Modern20; o Legacy não usa sombra difusa — o volume
da capa é um traço deslocado, reto):

| Papel | Sombra | Exemplos |
|---|---|---|
| flutua sobre a página | 2 ou 3, em repouso | janela (`.r-modal`, 3), menu, aviso, tutorial, fantasma de arraste, barras presas (`position: sticky`/fixas) |
| responde ao ponteiro como um objeto inteiro | 2, só em hover/foco | cartão que abre algo (`.r-cartao`, `.tipo-ficha`, `.home-sistema`) |
| controle que se aperta, objeto desenhado | 1 | botão, opção marcada de segmento, capa do sistema, dado |
| conteúdo no fluxo | nenhuma | painel (`.r-painel`), seção, lista, recolhível, resumo, cartão de dados em repouso |

Estado (crítico, em uso, a vez) se diz com traço, fundo e texto — não com
sombra. Uma linha de lista sob o ponteiro ganha o realce de fundo, não uma
sombra de cartão solto.

### Decisões de cada estilo

| Critério | Legacy | Modern20 |
|---|---|---|
| seleção (pasta aberta, Exibição, etapa atual) | inversão (fundo do texto, texto do fundo) — a assinatura do estilo | fundo suave da seleção (`--m20-selecao-suave`) com o traço; o preenchimento cheio fica só para a ação principal |
| lista em linhas | traço reto, fonte pixel no nome, metadados em caixa-alta miúda | cantos leves na moldura, realce de fundo na linha, código de registro na monoespaçada |
| ação de texto (Editar, Cancelar) | caixa-alta miúda sublinhada | letra de leitura sublinhada em tom de borda; o sublinhado acende no hover |
| números da Revisão | pixel, caixas retas | peso 650, algarismos de largura fixa |
| sombra | nenhuma difusa (volume da capa em traço deslocado) | pelos papéis acima |

### Consultar, filtrar e voltar (Catálogo, bibliotecas e Homebrew)

Três contextos, cada um com a sua regra — a aparência é a mesma, o que vale
não é:

| Contexto | O que o filtro de fonte faz | Ações |
|---|---|---|
| Catálogo geral | só recorta a consulta; não liga suplemento nem altera ficha ou campanha (dito uma vez, na ajuda da lista que tem o filtro) | consultar e as cópias já oferecidas (ex.: copiar criatura para o Homebrew); nada que dependa de uma ficha |
| biblioteca aberta numa ficha | respeita ficha ∩ campanha (`js/suplementos.js`): o que está fora não aparece para novas escolhas | as da ficha (adicionar, aprender, aplicar) |
| Homebrew | — (filtra por tipo e por sistema) | por registro e por posse: o dono edita, duplica, exporta e exclui; o de outra conta consulta, copia e exporta |

- **Lista em linhas**: as entradas de uma biblioteca formam uma moldura só,
  com uma linha entre elas (`.bib-item + .bib-item`); a entrada aberta ganha
  o fundo da área secundária. Os detalhes abrem no lugar (a posição não muda).
- **Linha para reconhecer e comparar; detalhes para o resto**: na linha, nome,
  tipo e o dado que decide (dano e crítico, Defesa, elemento, círculo, VD,
  categoria e espaços), mais as marcas (elemento, fonte e página). A descrição,
  os efeitos, as formas e os requisitos ficam nos detalhes. O resumo não repete
  o que a linha do tipo já disse ("Arma · Ordem Paranormal" e, embaixo, a
  mecânica — não "Arma" de novo).
- **Situação da consulta**: uma linha diz quantas entradas e quais filtros
  valem, por extenso ("24 de 108 entradas · Elemento: Energia"), com
  "Limpar filtros" ao lado só quando há o que limpar. Três estados distintos:
  busca sem correspondência (com "Limpar busca e filtros"), categoria sem
  conteúdo e falha de carregamento (com "Tentar de novo").
- **Não saber não é não ter**: uma imagem só some quando o servidor diz que não
  há. Se ele não conseguiu ler naquela hora (`ocupado`, `servidor_falhou`), a
  foto é pedida de novo no próximo desenho, e a imagem de um documento diz o
  motivo com "Tentar novamente".
- **Voltar sem perder o lugar**: no Catálogo, voltar pelo navegador
  reencontra busca, filtros, entradas abertas e a rolagem (sessão da aba, só
  em voltar/avançar; entrar pelo menu começa do zero). No Homebrew, salvar,
  duplicar ou excluir recarrega a mesma área sem o esqueleto: a lista fica à
  vista, a rolagem e o foco voltam ao lugar. Trocar de área — inclusive a ida a
  Minha biblioteca depois de criar a partir de Públicas ou Pacotes — começa do
  topo, com os filtros zerados. A biblioteca de criaturas embutida no
  Catálogo devolve o mesmo (busca, livro, natureza, elementos, VD, entradas
  abertas, limite) pela `consulta()` dela, e a rolagem só depois que a lista
  pinta (`aoCarregar`).
- **A etiqueta não se repete na linha**: o que a marca já mostra (o elemento
  do ritual) não volta no texto da linha ("1º círculo", não "1º círculo ·
  Energia" ao lado da etiqueta Energia); fica só o que a marca não diz
  ("exige todos os elementos"). Só na apresentação; os dados não mudam.
- **Filtros na mesma faixa**: busca, tipos e sistema numa barra só; o
  seletor de sistema não ocupa uma faixa inteira na tela larga. No celular,
  as três áreas do Homebrew cabem na largura.
- **Capa desenhada** (pacote sem imagem): o recuo da lombada em `%` mede o
  pai, não o volume; nos tamanhos de largura fixa o recuo vem da própria
  largura.
- **Conjuração no celular**: o símbolo sobe e os campos usam a largura toda
  (duas colunas), em vez de uma tira ao lado do símbolo.
- **Uma ação por linha, na linha**: quando a única ação de uma entrada é
  secundária (copiar uma criatura do Catálogo para o Homebrew), ela fica na
  linha do topo, ao lado das marcas, com o nome no rótulo acessível ("Copiar
  Aberração de Carne para o Homebrew") — não uma faixa a mais em cada entrada.
  Onde há ações de ficha (adicionar, aplicar), a faixa de ações continua.
- **Valor longo quebra dentro do par**: os pares rótulo–valor do cartão
  fechado (`.item-dados__par`) ficam numa linha quando cabem; um valor maior
  que a linha quebra nela, sem alargar a janela. Tabela de referência larga
  (valores médios da criatura) rola dentro do próprio bloco.
- **Estante de sistemas no celular**: quatro capas por fileira (a estante
  inteira à vista, sem rolar de lado); as categorias continuam quebrando em
  linhas (decisão da v6.12), não rolando.
- **Contexto implícito não se repete**: num pacote de um sistema, a entrada
  não repete o sistema ("Criatura", não "Criatura · Ordem Paranormal").

### A biblioteca de Homebrew (entrega em desenvolvimento)

Um gerenciador de arquivos com a cara do R.A.M.A.: no Legacy, um diretório de terminal com dossiês; no Modern20, superfícies e cantos do resto do site. As duas usam a mesma
estrutura (`js/homebrew-biblioteca.js`), e só as folhas mudam.

- **Áreas**: Minha biblioteca, Favoritos, Públicas e Pacotes. Em Minha biblioteca a pessoa está num diretório (a raiz ou uma pasta) ou numa consulta que atravessa as
  pastas (Todas as criações, Sem pasta, ou uma busca).
- **Computador**: atalhos e árvore ao lado, caminho clicável, ferramentas (Nova pasta, ordem, lista ou grade, Pastas ao lado). Escondida a árvore, os atalhos viram um segmento sobre
  a lista: nada depende dela. Um caminho comprido dobra o meio num “…”.
- **Celular (até 760 px)**: uma pasta por vez, com a seta, o caminho e “+” no alto. Filtros numa janela; a barra da seleção no pé da tela, com o espaço dela
  reservado para a lista não andar.
- **Lista ou grade**: uma preferência para cada tamanho de tela. A lista tem colunas (nome, tipo, sistema, atualização) no computador; no celular, nome, tipo e sistema, e o resumo.
- **O estado de cada item** tem símbolo e nome, nunca só cor: cadeado (privada), globo (pública), estrela (favorito), círculo cortado (indisponível). O leitor de tela ouve tudo numa frase.
- **Uma conta só diz o que cada item permite** (`acoes` e `acoesDoConjunto` em `js/homebrew-itens.js`): o ⋯, o botão direito, o toque longo e a barra da seleção oferecem o
  mesmo, e o que não se aplica não aparece.
- **Arrastar**: a sombra leva quantos vão e o destino diz o que vai acontecer; o que não serve diz por quê. No meio de uma pasta entra nela; na beirada, cai entre dois itens, só na
  Ordem personalizada. Parar sobre um ramo fechado da árvore o abre. Esc, segundo dedo ou soltar fora desistem.
- **Teclado**: a lista e a árvore têm um ponto de Tab cada. Setas, Home, End e as letras do nome andam; Enter abre; Espaço marca; Shift com setas estende; Ctrl+A marca tudo; Ctrl+Shift+↑/↓
  muda de lugar (Enter conclui); F2 renomeia; Delete exclui; Backspace sobe; Shift+F10 abre as opções; Esc larga.
- **O Voltar** fecha primeiro o que está por cima (arraste, menu, janela, seleção no celular) e depois sai da pasta. O endereço leva o lugar e os filtros; a rolagem e a busca
  ficam no histórico da aba.
- **Excluir** é o único gesto que não aparece antes de o servidor confirmar. Os outros aparecem na hora, e voltam, com um aviso, se forem recusados.
- **A janela de excluir só mostra o que o servidor respondeu**: nomes, lugar, quem é público, quem usa, pacotes. Nada vem da lista da tela. Se a tela estava atrasada, ou se algo mudou com
  a janela aberta, a primeira caixa (`.hbb-impacto__mudou`, `role="alert"`) diz o quê, uma mudança por linha, e afirma que nada foi excluído só quando isso é certo. A caixa “Entendi” volta
  desmarcada, a palavra digitada volta vazia, e o foco vai para Cancelar. Mudar de novo pergunta de novo.
- **Decidir outra vez** é a mesma regra nas outras janelas: renomear, tornar pública ou privada, mover e o editor dizem o que está lá agora e o que a pessoa tinha escolhido.
- **O favorito que saiu do ar** perde nome, autor, resumo, imagem e ações em todo lugar ao mesmo tempo (as quatro áreas, busca, prévia de pasta, menu e consulta abertos, imagem ampliada). Sem
  conexão é outra coisa: nada some, e há Tentar de novo.
- **Um aviso com botão vale para o que ele mostrou.** Quando a gravação termina, é refeita ou passa a pedir outra decisão, `RAMAUI.avisoDeFalha` fecha o aviso, e o botão antigo não faz nada. Passe
  `r.retomar` ao botão (nunca a gravação) e `nome`, para o aviso dizer de qual item fala: dois podem estar na tela.
- **Os avisos dividem a tela com a página.** Os que não cabem vão para “Mais N avisos”; à vista ficam sempre a decisão mais nova e a resposta mais nova. **Recolher não é fechar**: não chama `aoDispensar` nem mexe na operação. Um menu
  embaixo deles os esconde até fechar, e uma janela os recolhe. Tudo isso é de `RAMAUI.aviso`: nenhuma tela precisa se ajustar, nem subir o `z-index` de nada.
- **O botão de origem retoma ou faz outra?** `avisoDeFalha` diz “faz outra”. Onde ele retoma a mesma operação (as cópias de ficha), passe `origemRetoma: true`.
- **“Atualizando…”** aparece no canto. Uma página que tenha um controle ali põe `data-selo-de-atividade` onde ele deve ficar, com o lugar reservado (o console).
- **Uma janela sabe o que ela mesma mandou.** Enquanto um envio dela não tem resposta, encontrar aqueles valores no registro não é “mudou em outra tela”: é o envio que chegou (`RAMAUI.edicao`, `perdidos`). E fechar a janela não solta uma ação da mesa: a mesma tabela, aberta em
  dois lugares, tem uma ação presa só (`RAMAFila.mesa`, `chave`).
- **O que uma janela precisa dizer, ela diz dentro dela** (`RAMAUI.recado`, `.r-modal__recado`): “mudou em outra tela enquanto você editava” fica acima dos botões, com `role="alert"`, e sai na tentativa seguinte.
  Num aviso por cima, no celular, ele cobria o próprio Salvar.
- **Quando é a janela que está esperando** (o botão do rodapé com `aria-busy`), `RAMAUI.mostrarFalha` diz dentro dela a falta de resposta de uma ação que se soma e a ação que parou no meio.
  Sem janela, é um aviso comum. Repetir a ação fecha o que se disse da tentativa anterior.

### Fichas em uso (Universal e Ordem I)

A ficha é lida no meio da sessão: o que se usa agora vem antes do que se
consulta de vez em quando, e consultar nunca age.

- **Ordem de cada aba**: dado de uso imediato e ações primeiro; estado de
  atenção (pendência, efeito ativo, limite excedido) junto do dado que ele
  afeta; informação secundária e configuração por último. Universal, aba
  Geral: campos personalizados antes do registro (código, datas, revisão), e
  o registro numa linha só. Ordem, aba Progressão: escolhas pendentes logo
  abaixo do NEX que as abre; o planejador (Ramificação) depois delas.
- **Consultar não age**: nome da perícia (usos), total (a conta), "?" da
  Universal e descrições abrem janelas; só o dado rola, só o botão de recurso
  gasta. Nenhuma consulta marca a ficha como alterada, salva ou chama o
  Apps Script.
- **Nome inteiro**: nomes de perícia, subperícia e status quebram a linha
  em vez de terminar em reticências; a informação não depende do `title`.
- **Grupo junto**: na Universal, a perícia principal e as subperícias formam
  um bloco (subperícia recuada) e as perícias correm em colunas
  (`.pericias--colunas`, `columns`), sem buracos na grade quando um grupo é
  mais alto. Em `js/criatura-painel.js` a grade `.pericias` continua.
- **Campos lado a lado**: na Universal, os campos personalizados ficam em
  colunas (`.campos-pers--grade`, ~24rem × escala); a anotação ocupa a linha
  toda. O nome fica perto do valor e da ação.
- **Edição por componente** (só a Universal; `js/paginas/ficha-edicao.js`,
  `css/edicao-universal.css`): a ficha continua reconhecível e nenhum
  formulário fica aberto. Quatro lugares, sempre os mesmos: o **número do dia
  a dia** muda no cartão e vale na hora; **Editar** abre a janela daquela
  parte; o menu **⋯** guarda mover, duplicar, esconder e remover; **+** cria.
  O que está ligado de avançado (fórmula, automação, padrão, "não rola")
  aparece escrito no resumo.
- **A janela é um rascunho** (`RAMAEdicaoUniversal.editar`): trabalha numa
  cópia da ficha e só entra em Aplicar, numa gravação; janela aberta de dentro
  de outra usa o rascunho dela. Ao aplicar, a cópia é mesclada com a ficha de
  agora (`RAMASync.mesclar`): o que não se cruza se junta, o que se cruza
  pergunta. Seções compartilhadas (habilidades, rituais, inventário) juntam por
  campo com `U.juntarEdicao`.
- **Decisão que falta não é gravada**: o conflito de valores e as fórmulas que
  perderam o atributo (`RAMAReferencias.resolver`) usam a mesma sequência de
  janelas (`RAMASync.decidir`). Cada opção mostra a fórmula e a conta; nada vem
  marcado; "Resolver depois" mantém a tela, em Conflito, com Resolver no aviso.
- **Tela estreita com texto ampliado**: as quebras da edição usam consulta de
  contêiner em `em`, que acompanha o tamanho do texto; largura em px não.
- **Modo Edição por fora**: a moldura de aviso fica do lado de fora da ficha
  (`outline-offset` positivo); por dentro, ela riscava rótulos e campos.
- **Botões de item quebram inteiros**: Ataque, Dano e um terceiro ("Dano ·
  duas mãos") dividem a linha pelo rótulo; o que não cabe desce para a linha
  de baixo, sem texto em três linhas dentro de um botão estreito.
- **Carga e categorias lado a lado (Ordem)**: na tela larga, a conta da
  capacidade e os limites por categoria dividem o painel (`.ordem-carga`);
  no celular, um embaixo do outro.

No celular (≤ 560 px, inclusive o painel do combate, que é a mesma ficha em
`?painel=1` com 465–700 px):

- **Cabeçalho em uma linha**: o selo do salvamento cede largura (quebra em
  duas linhas) antes de o menu "…" cair sozinho numa linha nova — nunca
  abaixo da palavra mais longa (`min-width: min-content`); com o texto
  ampliado, o "…" desce de linha em vez de o selo passar por baixo do
  seletor de modo.
- **Bloco de cima mais baixo**: até três atributos por linha (dois com texto
  ampliado; com quatro atributos, dois por linha) — o teto evita "4 + 1" no
  painel; status e defesa em `auto-fill` pela largura. Na Universal com cinco
  atributos as abas subiram de 1.457 para 1.093 px a 375 px.
- **Perícias de Ordem em duas linhas**: fora da edição, nome, marcas, total e
  dado em cima; atributo, grau, treino e extra embaixo, em letra pequena (o
  rótulo só onde dois números ficam lado a lado). A edição mantém o bloco com
  rótulo em cada campo.
- **Medida pelo próprio bloco, em `em`**: onde o aperto vem da coluna e não
  da tela (cabeçalho da ficha com selo, modo, lápis e menu; perícias rápidas
  numa coluna estreita), a regra é `@container` com limite em `em` — o
  tamanho do texto entra na conta sozinho (`--texto-base` acompanha a
  escala). Cabeçalho de Ordem a 125/150%: o selo do salvamento ocupa a linha e
  os controles descem juntos; perícia rápida estreita: nome numa linha,
  atributo, grau e total embaixo, dado ao lado das duas. O nome nunca
  termina em reticências.
- **Atalho até as abas no celular**: quando identidade e recursos empurram as
  abas para baixo, "Ir para as seções ↓" no fim da identidade rola até a aba
  aberta (descontando o topo fixo, sem animação com movimento reduzido) e põe
  o foco nela.
- **Recolher o resumo (Universal, até 900 px)**: "Recolher resumo" / "Mostrar
  resumo", ao lado desse atalho, esconde Atributos, Status e Defesa de uma vez e
  deixa a foto pequena; nome, classe e origem continuam no cabeçalho, e o Editar
  da identidade, no lugar. É um botão só, não um por painel: três controles a
  mais ocupariam o espaço que se quer ganhar. O estado fica no aparelho
  (`rama.ficha.resumo`), sobrevive a troca de aba, redesenho e recarga, e não
  grava nada na ficha. Num tutorial o resumo aparece sempre.
- **Cartão fechado responde o essencial**: o ritual fechado mostra o que se
  consulta antes de usar — custo, execução, alcance, "+ N formas avançadas" —
  e o valor desta ficha como etiqueta separada ("DT N nesta ficha", "Retido ·
  X PE"), para não se confundir com o dado do livro. A ação ("Usar ritual")
  fica no cartão aberto.
- **Topo fixo solta em tela baixa**: com pouca altura (até 560 × 640, ou 480
  de altura) o cabeçalho da ficha rola com a página — preso, com texto
  ampliado, ele e a barra fixa de ações tomavam metade da tela.

### Fichas dos outros sistemas (Ordem II, Tormenta20, Vampiro, Oblívio, BRUTAL, Goblins)

Os mesmos critérios valem para as fichas de cada sistema, sem trocar a
identidade de cada uma (o livro de Ordem II, o tabuleiro de BRUTAL, o corpo
de Oblívio). O que esta rodada acrescentou:

- **Retrato do tamanho de um cabeçalho**: `.ficha-foto` é quadrada e ocupa a
  largura do pai; num bloco de identidade em linha (flex), cada sistema fixa
  a largura — 5,5 a 6,5rem na tela larga, 4 a 4,5rem no celular. Sem foto, o
  retrato vazio não pode empurrar recursos e abas para baixo da dobra (em
  Oblívio ele chegava a ~690 px e as abas, a 966 px).
- **Escolha feita, catálogo recolhido**: o que já foi escolhido vem primeiro
  (o Arquétipo de BRUTAL e o que ele dá); o catálogo para trocar (as oito
  cartas) fica num `<details>` logo embaixo, aberto só quando ainda não há
  escolha. Um atalho que leva à troca (o ✎ do cartão do Arquétipo) abre o
  `<details>`; na mesma aba, abre o que está na tela — a atualização parcial
  devolve o estado aberto ou fechado que já estava lá — e rola para baixo do
  topo fixo da ficha.
- **Ação da sessão antes da consulta**: o tempo de jogo de Vampiro (sessão,
  noite, cena, turno) vem antes da identidade.
- **Título recolhível inteiro**: dentro da ficha, o título de uma seção
  recolhível quebra a linha em vez de terminar em reticências — páginas de
  referência ("Minijogos (Alpha pp. 24–25; Beta pp. 16–17)") e qualificadores
  ("(experimental)") são informação. Vale também nas campanhas
  (`#painel-campanha`) e nas listas do Catálogo (a 375 px com 150%, nenhum
  título cortado).
- **Alvo de toque nas ações de texto**: nome que rola teste (Vampiro, Goblins),
  ícone de ação (✎ de BRUTAL) e botão pequeno ("Ver progressão" de Ordem II)
  ganham `--alvo-toque` com `@media (pointer: coarse)`; com mouse continuam
  como estão. A pílula de página no meio do texto (Goblins) chega aos 24 px do
  mínimo, sem quebrar a linha do texto.
- **Trilha longa no celular**: com mais de oito etapas (ou oito que ocupam
  três linhas), a criação troca a trilha, no celular (≤ 560 px), por "Etapa N
  de M" e o seletor `.criacao-nav` de Ordem I. Em fluxo de navegação livre
  (Vampiro, Oblívio) todas as etapas ficam no seletor, com a mesma marca da
  trilha (✓ feita, "· pendente"); em fluxo sequencial (Ordem I) as não
  alcançadas aparecem desligadas. Depois de ir, o foco volta ao seletor. Trilha
  curta (Goblins, Tormenta20 — duas linhas a 375 px) continua trilha.
- **Referência com frase quebra a linha**: a fonte curta ("p. 14") fica numa
  linha; com uma frase antes ("1º dado coluna, 2º linha… · p. 4"), quebra
  como texto e só "p. N" fica inteiro — com o texto a 150%, uma frase sem
  quebra fazia a janela de criação rolar de lado.
- **Barra fixa com o que não cabe num menu**: no celular, a barra de ações de
  Tormenta20 mostra as ações de teste (que rolam de lado) e "Turno e cena ▴",
  um menu que abre para cima (a barra está na base) com Início do turno, Fim
  de cena, Descansar e Condição; o estado urgente (Sangrando) continua à
  vista. Nada que se usa na sessão fica escondido fora da tela.
- **Pontos com alvo inteiro e contíguo**: na criação do Vampiro cada ponto é
  um botão de 28 px (36 no toque), sem vão entre eles; o círculo é desenhado
  por dentro, então o alvo cresce sem o desenho mudar.
- **Nome perto do valor na tela larga**: em linhas nome–pontos, o nome tem
  coluna própria (10em) e os pontos vêm logo depois — não no outro extremo de
  uma coluna de 400 px. Barras de leitura (Estresse do Oblívio) têm largura
  máxima (34em); esticadas a ~900 px perdem a proporção.

### Hora de Aventura: identidade, organização e folha impressa

Três camadas, que não se confundem.

**Identidade artística** (`css/hda-ficha.css`, `css/hda.css`, `assets/hda/`):
- **A plataforma cuida da interface; a obra, da arte.** Painéis, abas, botões, campos, fundo, cores
  e letra de leitura são os do site, em cada estilo e tema. A série entra por peças do livro, cada
  uma presa a uma informação: emblema no atributo, nuvem no retrato, coração, escudo e medalha nos
  recursos, cena da carta no estado, divisória no diário.
- **Sem o cabeçalho do site, ainda se vê o R.A.M.A.; sem o nome do sistema, ainda se vê a série.**
  Se uma mudança quebra uma das duas, está errada.
- **O ouro da folha é a única cor a mais** (`--hf-ouro`): o que está escolhido e o que espera
  decisão. O botão principal é o do site.
- **A letra feita à mão** (`--hf-letra`) é só para nome da personagem, atributos em destaque, número
  do emblema, título do momento no painel, veredito e títulos do diário, da escola e da situação na
  Mesa. Regra, controle, campo e número de recurso usam a letra do site.
- **Caixa só no primeiro nível** (o painel do site). Dentro dele, linha divisória e espaço: nada de
  cartão dentro de cartão, etiqueta para texto comum nem sombra embaixo de componente.
- **Desenho só o oficial.** Onde o livro não tem arte para aquilo, vale a linguagem do site, sem
  ícone nem ilustração feita por script. Personagens da série aparecem em três lugares: Jake no
  retrato, BMO no começo do painel de ações e da criação, o biscoito no diário.
- Como liga: `.hda-tema` na raiz da ficha, nas janelas do sistema e na Mesa de Ooo. Nada alcança o
  cabeçalho do site nem os outros sistemas.
- `:root[data-hda-apresentacao="rama"]` troca `.hda-tema` por `.hda-rama`: mesma organização, sem
  arte, ouro nem letra da série (fica só o crédito). O seletor global ainda não existe.
- **Painel** de HdA: `T().painel(titulo, conteudo)`, que põe o espaçamento num `div.hda-corpo` de
  dentro. Não mude o `display` de `.r-painel`: o Modern20 desenha o título com a grade dele.

**Organização funcional** (`js/hda/telas/ficha-hda.js`, `hda-painel.js`, `hda-rolagem.js`,
`campanha-hda.js`):
- **Abas pelo uso**: Aventura, Proezas, Equipamento e magia, Personagem e diário, Experiência,
  Anotações.
- **Cabeçalho de identidade e recursos**, igual em todas as abas.
- **Painel de ação**:
  - um só, para a ficha e para a Mesa;
  - ao lado e fixo no computador (≥960 px), abaixo do que foi tocado no celular.
- **Teste em etapas**:
  - antes de rolar, o custo fica escrito (ou o que falta para poder rolar);
  - nada se aplica sem “Ao aplicar”; quando nada muda em ficha nenhuma, selo, frase, prévia e botão
    dizem “concluir” (`verboDoFim`);
  - etapa em que ninguém tem o que decidir não pede clique.
- **Avisos no celular**: em Hora de Aventura eles aparecem no alto, porque no pé ficam “Rolar” e
  “Aplicar”. O painel para abaixo do aviso de decisão, sem encostar.
- **Nome comprido**: entre 58 e 68em, os recursos descem para a linha de baixo. Seis ou mais
  atributos em destaque ocupam mais de uma linha.
- **Modo Edição**: a mesma organização, com as ações de edição. No celular, a faixa não repete o
  botão de sair, que está no seletor logo acima.
- **Quem recebe vem antes da dificuldade**, e nada é marcado sozinho além da dificuldade que o livro
  tira da ficha (com o motivo escrito).
- **A frase do momento** diz só o que dá para fazer agora: sem 6 não fala em converter, sem ponto de
  Herói não fala em repetir, sem dados não fala em rolar. A ficha e a Mesa usam a mesma frase
  (`RAMAHdARolagem.quemAge` e `oQueFalta`).
- **Cabeçalho no celular**: enquanto salva bem, o selo divide uma linha com o que couber; uma falha
  ganha linha própria, na parte que fica presa à tela.
- **Quatro atributos em destaque**: 2×2 abaixo de 23em, com o nome ao lado do emblema; abaixo de
  16,6em, o nome vai para baixo. As medidas são em letra, então 320 px e 150% se resolvem juntos.
- A organização vale com ou sem a identidade.

**Reprodução impressa** (`js/exportar/modelo-hda.js`):
- As duas páginas da folha original (Aventureiro e Diário), desenhadas no canvas da exportação
  PDF/PNG.
- É o único lugar com paginação física: a tela não tem “página 1/2”.

### Identidade própria de um sistema

Não há infraestrutura genérica de temas: um sistema que queira arte própria declara quatro campos
opcionais em `js/sistemas.js`, dentro de `ficha`. Quem não declara fica como sempre foi.

| Campo | O que faz em `js/paginas/ficha.js` |
|---|---|
| `apresentacao: "Modulo"` | A raiz da ficha ganha `Modulo.classeTema()` e `data-sistema` |
| `abas[].curto` | O nome curto da aba (entra quando a letra não cabe) |
| `rolagemLivre: "propria"` | A barra de rolagem livre sai do topo; o sistema a põe onde fizer sentido |
| `topoSegueAba: true` | Trocar de aba também refaz o bloco do topo; o contexto diz qual está aberta em `ctx.aba()` |
| `modoSoNaFaixa: true` | Entrar no modo Edição não abre mais um aviso flutuante: a faixa e o seletor já dizem, e o leitor de tela ouve por `#ficha-dito`. Usam Hora de Aventura e a Universal (nela, o aviso cobria o Aplicar das janelas); vale considerar para todos |

Para um sistema novo ganhar a própria arte:
1. **Organização primeiro**, lendo só variáveis (`--xx-*`) que no `:root` apontam para os tokens do
   site. Assim a ficha funciona inteira sem tema.
2. **Identidade depois**, numa classe só (`.xx-tema`), com poucas variáveis próprias. Ela não
   repinta fundo, painel, botão nem letra de leitura: esses são da plataforma.
3. **Arte da obra em `assets/<sistema>/`**, servida pelo próprio site, com a procedência escrita na
   documentação do sistema e o crédito na ficha. Poucas peças, cada uma dizendo alguma coisa.

O que ainda não é compartilhado, de propósito: os componentes de HdA (emblema, painel de ação,
faixa de decisões) têm nomes `hda-*`. Vale extraí-los quando um segundo sistema precisar deles.

### Campanhas: listagem, navegação e mesas

A campanha é usada durante a sessão: o que está acontecendo agora (rodada,
vez, cena, pendências) e as ações frequentes vêm antes da preparação e da
configuração, e nenhum redesenho tira da pessoa o que ela está fazendo.

- **Listagem em linhas**: como Personagens, uma moldura com linhas
  (`.registros--campanhas`). Nome inteiro (quebra a linha); logo abaixo
  sistema e papel (etiquetas); o contexto recua ("2 personagem(ns) seu(s)…",
  "Você não participa"; para quem conduz, só quando há personagem dele); a
  descrição em duas linhas, menor — inteira na Visão geral; data e código de
  registro por último. Quem não participa de uma campanha pública não tem
  etiqueta de papel: "Pública" uma vez só.
- **Cabeçalho que não empurra**: título, trilha (sistema · papel ·
  visibilidade · código) e "Todas as campanhas". A descrição mora na Visão
  geral; repetida em cima de toda aba, ela afastava a mesa e o combate.
  Sem capa, o convite do mestre é uma linha ("Esta campanha ainda não tem
  capa. + Adicionar capa"), não a faixa 3:1 vazia.
- **Aba aberta sempre à vista**: a tira de abas rola de lado quando não cabe;
  a cada desenho a aba aberta volta à vista (centralizada, sem rolar a
  página) e a borda esmaece do lado em que há mais abas (`data-mais`). Vale
  com onze abas (Ordem com as quatro mecânicas) a 375 px.
- **Consultar não é passar a vez**: no combate compartilhado, a ficha
  consultada (painel ao lado ou gaveta) traz em cima "Vez de X · Exibindo Y"
  e, embaixo, o que se pode fazer ali, fiel à permissão ("Rodada N. Ajustar PV
  e notas desta criatura aqui não passa a vez — passar é em “Próximo
  turno”"; na ficha, "Ajustar a ficha aqui…") — nunca "só consulta" onde se
  edita. Traço tracejado na linha selecionada; na vez, cheio. Fechar devolve
  o foco ao botão que abriu; trocar de participante com gravação pendente
  espera a gravação.
- **Uma ação principal por mesa**: a principal é a de toda hora ("Pedir" um
  teste, na Mesa de Ordem II). O que é raro e tem consequência ("Carregar a
  cena", "Encerrar a cena e abrir a próxima") é botão comum, num painel
  próprio, com as consequências escritas à vista e repetidas na confirmação
  ("Não dá para voltar à cena encerrada.").
- **Lista longa de estados em linhas curtas**: Intenções da Hexatombe — nome,
  etiqueta (Desbloqueada/Bloqueada) e estado numa linha; missão e recompensa
  num `<details>`; as desbloqueadas primeiro e a contagem no título.
- **Cada Salvar diz o que grava**: o botão e, ao lado, o alcance ("Grava
  nome, descrição, visibilidade e rolagens do mestre — só este bloco";
  "Grava só a lista de participantes…"); o que vale na hora diz isso
  ("Cada caixa vale na hora, sem botão de salvar"). Ordem de Configurações:
  dados de sempre (campanha, participantes), o que define a mesa (sistema,
  suplementos, mecânicas, regras), zona de risco. A troca de sistema — rara e
  com consequências — fica recolhida sob o sistema de agora, com a garantia
  ("nada é apagado nem convertido") antes das opções.
- **Quem recebe, pelo nome**: no documento, o mestre lê "para Dona", "toda a
  mesa" ou "só você" — não "2 com acesso". O rótulo cede largura ao título e
  quebra a linha no celular; o título do documento não corta.
- **Preparação recolhida, estado à vista**: nas ferramentas, o que existe e
  está em curso fica aberto; o formulário de criar algo novo ("+ Novo PN",
  "+ Nova relação", "+ Novo conflito"… na Crônica) e a configuração da mesa
  (regras opcionais dos Goblins, com "N ligada(s)" no resumo) ficam num
  `<details>`. O título do resumo não muda com a contagem: aberto, continua
  aberto depois de salvar (a troca da tela devolve o recolhível pelo texto).
- **Ações juntas do objeto**: numa lista de personagens com ações (Mesa de
  Tormenta20), quem é e como está à esquerda; Dano, Condição e Sangramento
  juntos à direita — no estreito, descem inteiros para a linha de baixo.
- **Resumo inteiro no painel da mesa**: nome e linhas do cartão de personagem
  quebram a linha ("Guerreiro 1 · nível 1 · PV…", "Torso 0/4 · Braço…"), sem
  reticências, e o nome na ordem de combate também (a etiqueta do tipo desce);
  o que o mestre veio consultar não pode sumir no corte.
- **Rascunho sobrevive à sincronização** (`U.manterRascunhos`): as
  ferramentas que redesenham inteiras devolvem o texto, a seleção ou a caixa
  de marcar que a pessoa mexeu e não mandou, com foco, cursor e seleção.
  Identidade: registro (cadeia explícita de `data-registro`: id do PN, da
  relação, da intenção; sem id, o nome do item; com nomes repetidos, não
  adivinha pela posição) + formulário (`data-formulario` ou o título do
  `<details>` sem algarismos) + rótulo, dentro do escopo (conta, campanha,
  ferramenta, papel, exercício). O mesmo rótulo em dois formulários
  ("Nome" do PN e do conflito) precisa de formulário diferente — onde não há
  recolhível, marque com `data-formulario` (sem caixa própria:
  `.formulario-contido`, `display: contents`). Os `<details>` abertos seguem o
  registro, e o recolhível em volta de um campo com foco reabre antes de o
  foco voltar. Reordenar leva o rascunho junto; tirar um item e incluir outro
  não passa o texto a ninguém. Para conferir uma tela:
  `U.diagnosticoDeRascunhos(raiz, botão)` lista as chaves, as repetidas (não
  se restauram) e o que um botão mandaria.
- **Quem recebe a ação não muda sozinho** (`U.campoDeAlvo`, `U.alvoDe`): um
  seletor de personagem mostra alguém mesmo sem a pessoa tocar nele. Marcado
  com `U.campoDeAlvo(campo)`, ele continua no mesmo id quando a lista muda; se
  a ficha saiu, mostra "Escolha (Alice saiu)", e `U.alvoDe(campo)` devolve ""
  e pede a escolha. A caixa de uma pessoa leva `data-rascunho="de:<id>"`; numa
  lista que nasce toda marcada, também `data-todos`, e quem chega depois de a
  pessoa ter mexido nela entra desmarcado.
- **A própria ação limpa só o que mandou** (`U.prepararEnvio`,
  `U.confirmarEnvio`): manda o próprio campo (se é a mudança dele que grava),
  o `data-formulario` do botão ou, sem ele, o grupo mais próximo com campos —
  se não tiver outros botões fora do ramo do botão, sem atravessar item de
  lista, registro, `<details>` ou `<summary>`; o botão que leva só parte do
  formulário declara qual com `data-envia` (ASSUSTAR: só os alvos); nunca um
  campo que grava sozinho — reconhecido desde a primeira tentativa, porque
  toda operação começa com `U.tentarGravar(alvo)`, antes de recusar por já
  estar gravando. Botão de lista ("Tirar") ou de painel ("Nova noite", "Novo
  dia") não manda nada. Confirmado, o valor enviado vira a base no primeiro
  redesenho seguinte (de fundo ou da ação); sai só o que continua igual ao
  envio; qualquer outro valor — até voltar ao de antes — é edição feita no
  trânsito e fica, sem conflito nem novo envio, se o desenho novo mostrar o
  valor confirmado ou, só no formulário de criação, a partida (zerado). No
  campo persistido — o que grava sozinho ou está num `data-persistido` (notas,
  regras e configurações com botão "Salvar"; marque os novos) — outro valor,
  até o de antes do envio, é revisão mais nova: conflito. Restaurar nunca
  grava (`U.restaurandoRascunhos`).
- **Conflito recuperável enquanto o campo existir**: vale o servidor; a
  recuperação (texto, até vazio; seleção cuja opção ainda existe; caixa)
  volta a cada redesenho — inclusive o final da operação já confirmada — até
  ser usada, ou até o registro sumir, o campo ficar só leitura, perder a
  opção, o escopo mudar, o servidor chegar à mesma escolha ou a gravação
  daquele mesmo valor ser confirmada (uma edição posterior continua). Recuperar põe o
  valor no campo sem gravar; no texto, sair do campo grava.
- **Leitura atrasada não volta a tela** (`U.ordemDeLeituras`): resposta de
  leitura pedida antes de uma gravação, ou com revisão menor que a da tela, é
  descartada; sem revisão, vale a ordem do pedido; trocar de campanha,
  ferramenta ou papel descarta as respostas pendentes. A gravação conta assim
  que o servidor confirma (`gravou` antes dos efeitos nas fichas), não quando
  a ação inteira termina. A confirmação atrasada não volta uma revisão mais
  nova já aceita: `if (leituras.gravou(rev)) receber(g)` — o envio confirma
  e os efeitos seguem, mas o estado e a revisão continuam os da mais nova.

### Home, Perfil, Ajuda, tutoriais, entrada e suporte

Nas telas de passagem, a pessoa veio fazer uma coisa: a ação vem antes da
apresentação, cada escolha diz onde vale e cada falha diz o que resolve.

- **Ação antes da explicação (Home)**: logo abaixo do título, "+ Criar
  personagem" (principal, `personagens/?novo=1`) e "Ver meus personagens";
  em seguida os outros destinos (Campanhas, Catálogo, Homebrew, Ajuda), cada
  um com uma linha do que tem. O parágrafo de apresentação e o leque de capas
  (decorativo) vêm depois; no celular o leque não sobe acima do texto. Nada
  de contagens que só repetem o que os destinos já dizem.
- **Onde cada escolha vale, junto dela (Perfil)**: o bloco do editor diz
  "segue a conta" ao lado do tema e do estilo em uso e "só neste navegador"
  ao lado da tela antiga (que só aparece no Legacy); tamanho e densidade num
  bloco à parte com a etiqueta "navegador". O valor em uso é o confirmado,
  não o da prévia do editor aberto por cima. Um controle mora num lugar só:
  a tela antiga continua no editor, ao lado do Legacy.
- **Coleção por origem**: temas de dados em "Desbloqueados nesta conta"
  (ou o caminho para resgatar um código) e "Públicos · de todas as contas".
- **Escolha pelo que a pessoa tem**: Importações em cartões com o nome do
  formato ("Ficha do R.A.M.A.", "Item para o Homebrew"), uma linha "Tenho …" e o
  verbo do botão ("Escolher arquivo"). Dois lado a lado quando cabem, um
  embaixo do outro quando não.
- **A busca mora no endereço (Ajuda)**: cada digitação e cada sugestão fazem
  `replaceState` com `?busca=`; abrir um resultado guarda no estado da
  entrada o guia aberto (`history.state.resultado`). Voltar devolve o termo,
  os resultados e o foco no resultado consultado, sem Enter. `?guia=` direto
  continua abrindo o artigo.
- **Um destaque por curso**: na lista de capítulos só um botão principal — o
  Continuar da tentativa mais recente, ou o primeiro capítulo a fazer. A
  tentativa em andamento ganha uma faixa no alto ("Em andamento", o nome, a
  situação e "Continuar"); o atalho do topo do artigo fica comum.
- **Painel do tutorial pela tarefa**: em cima, nome, etapa e situação do
  exercício; no meio, título, contexto, a tarefa ("Sua vez" / "Tente de
  novo" / "Feito") e o conteúdo; embaixo, Voltar, Dica, "Ir até o controle"
  e Próximo. A tarefa fica presa na base da área rolável (`position:
  sticky`, fundo opaco): com texto longo, texto a 150% ou pouca altura, o
  contexto rola por trás e a instrução não sai de vista. Nenhum texto é
  escondido por regra automática — a situação de uma pergunta costuma estar
  no último parágrafo. A dica abre sob demanda. O assistente é decorativo
  (`aria-hidden`); a instrução vale sem ele. Recolhido, o painel continua com
  a tarefa e o Próximo.
- **Um destaque por tela**: com uma tentativa de curso em andamento, a faixa
  "Em andamento · Continuar" é o único botão principal; os cartões dos
  capítulos ficam com botões comuns.
- **Cada falha pelo que resolve (entrada e suporte)**: preenchimento diz o
  campo que falta e põe o cursor lá; conexão (sem resposta, prazo, servidor
  fora) diz que nada foi enviado e que "Tentar novamente" não duplica — o
  usuário (ou o texto) continua no campo. No pedido de acesso e no Feedback,
  sem resposta não dá para saber se chegou: "Não conseguimos confirmar o
  envio. Confira a conexão e tente novamente", com os dados mantidos, a senha
  mascarada e o mesmo id de operação no reenvio (não chega duas vezes);
  recusa confirmada diz o que falhou e o que fazer ("Canal ocupado… (cerca de
  N s)"); senha recusada pede conferir;
  sessão expirada pede "Entrar". No pedido de acesso, a prévia fica entre os
  campos e o botão, e a confirmação diz que a conta só existe depois do
  cadastro pelo administrador. No Feedback, o que vai junto (versão, página,
  data) é uma lista à vista antes de enviar.
- **Histórico em camadas**: "Versão atual" aberta no alto; "Versões
  anteriores" por série (`details.versao-serie`, a série atual aberta, as
  antigas recolhidas); os títulos quebram a linha no celular.

## Resultado de rolagem

Um componente só (`js/paginas/ficha-rolagens.js`) para a rolagem local, a recebida, a rolagem
livre da campanha, os detalhes do histórico e as prévias de tema.

- **Três formas.** Simples: total grande e faces, sem nada a abrir. Repetida: uma casa numerada
  por resultado (`#1 7`), na ordem, em linhas iguais (2 × 3, nunca 5 + 1); a soma só aparece nos
  detalhes. Extensa (mais de 15 faces, conta ou nota longa): total e resumo.
- **Nada some sem consulta.** O que o resumo encurta (nome em duas linhas, expressão, notas,
  faces) está inteiro em “Ver detalhes”, dentro do cartão, sem janela por cima.
- **Cabeçalho e rodapé fixos.** Só o miolo e os detalhes rolam. Identificação, fechar e
  “Recolher” estão sempre ao alcance.
- **Altura.** O limite é o `max-height` de `.rolagens`, sem `overflow: hidden`. Falta de altura
  se resolve em `arrumar()`: antigas em uma linha → consulta encolhe até 320 px → mais velhas
  saem → consulta e mais nova no mínimo. A consulta aberta nunca é removida; uma por vez.
- **Tempo.** 5 s sem interação. Mouse em cima, foco de teclado (`:focus-visible`), dedo na tela,
  rolagem interna e detalhes abertos suspendem; depois, recomeça inteiro. Um toque não prende.
- **Foco.** O cartão nunca pega o foco. Esc recolhe os detalhes; dispensar pelo teclado devolve
  o foco para onde estava.
- **Contraste com a arte do tema.** Texto sempre sobre uma placa da superfície do tema:
  `--placa-dados` (62%) atrás do nome, do total e das faces; `--placa-dados-densa` (74%) atrás de
  conta, notas e detalhes, onde a letra é miúda. A arte aparece em volta e através da placa.
  Medido contra os pixels da arte dos 11 temas, com o texto de apoio: 5,8:1 no pior caso a 62%,
  7,9:1 a 74%. Tema novo com arte muito clara: escureça pelo `veu` do tema, não pela placa. Texto
  novo no cartão entra na lista de placas de `css/componentes.css`.
- **Estado nunca só por cor.** Descartado: riscado e tracejado. Falha: ✗ e tracejado. Fome e
  explosão: borda dupla e texto de leitor de tela.
- **Transporte.** Campo novo do resultado que apareça na tela entra em `RAMAHistorico.dadosDe` e
  em `paraExibir`, juntos. Sempre opcional: registro antigo não o tem.
- **O veredito de cada repetição** viaja em `vereditos`, calculado no dispositivo que rolou, e
  sobrevive ao resumo da conta. A tela nunca o recalcula pela fórmula. Sem comparação, não
  existe e nenhuma marca aparece.

## Página Sobre

`sobre/index.html`, `js/paginas/sobre.js`, `css/sobre.css` e `css/modern20/sobre.css`. Chega-se
pela última seção da Home, pelo menu do agente e pelo “Sobre” do rodapé; não entra na navegação
principal. Exige sessão, como as outras páginas.

Os créditos ficam **num lugar só**: `js/creditos.js`. É texto escrito à mão; a página não lê
conta, cadastro nem perfil.

- **Pessoa nova**: um item em `EQUIPE`, com `id` inédito e o próximo número de `ordem`.

  ```js
  {
    id: "exemplo", ordem: 5, nome: "Exemplo",
    funcoes: ["Beta tester"],
    descricao: "O que a pessoa faz no projeto.",
    imagem: { arquivo: "exemplo.webp", alt: "O que a imagem mostra" },
    mensagem: "Recado escrito pela própria pessoa.",
    links: [{ rotulo: "Portfólio", url: "https://…" }],
  },
  ```

- **Função**: texto a mais em `funcoes`. `nucleo: true` dá o cartão maior.
- **Imagem**: arquivo em `assets/equipe/` (formato e tamanho no `LEIA-ME.md` de lá) e `imagem` na
  pessoa. Pixel art leva `pixel: true`. Sem imagem, ou se ela não abrir, aparecem as iniciais.
- **Recado e links**: só com o que a pessoa escreveu ou autorizou. Link só `https`. Sem eles, a
  região não existe.
- **Ferramentas de IA**: `FERRAMENTAS`, sem número de versão de modelo.
- **Sistemas**: a lista vem de `RAMASistemas`. `REFERENCIAS`, pelo id do sistema, acrescenta
  `criacao`, `autores`, `arte`, `publicacao`, `edicao` e `links`. Os nomes seguem a página de
  créditos do próprio material; o que faltar não aparece. Os suplementos ficam abaixo da grade, na
  largura toda, para a lista aberta não esticar a linha das outras obras.

Os textos fixos (história, IA, agradecimentos) estão em `js/paginas/sobre.js`. Depois de mudar:
`deno run --allow-read testes/executar-sobre.js`.

## Densidade — Confortável ou Compacta (v5.2)

Uma preferência à parte do estilo, das cores e do tamanho: **Perfil → Exibição →
Densidade**. Confortável é a apresentação de sempre e o padrão de quem nunca
escolheu; Compacta aproxima painéis, listas e seções para caber mais informação.

| | Estilo (Legacy/Modern20) | Densidade |
|---|---|---|
| o que muda | a linguagem visual | o espaço entre as coisas |
| onde mora | na conta (cache por conta) | só neste aparelho (`rama.pref.densidade`) |
| atributo | `data-interface` | `data-densidade` |
| quem aplica | `js/interface.js`, no `<head>` | `js/densidade.js`, no `<head>`, logo depois |
| folhas | `css/modern20/*.css` | `css/densidade.css` + `css/modern20/densidade.css`, por último |

- **Antes da primeira pintura**: o atributo entra no `<html>` antes das folhas,
  em todas as páginas; nada abre numa densidade e salta para a outra.
- **Trocar é só o atributo**: nenhum pedido ao servidor, nenhuma gravação de
  ficha, nada redesenhado. Campos preenchidos, alterações não salvas, filtros,
  abas, seções abertas e o foco ficam; o lugar na página é devolvido como na
  troca de estilo (`RAMAInterface.guardarLugar` / `voltarAoLugar`). Outra aba do
  mesmo navegador acompanha.
- **O que compacta**: margens internas de painéis, cartões, recolhíveis e
  janelas; distância entre seções (`.pilha`, `.grade`, corpo da página); altura
  das linhas (perícias, tabela de perícias de Ordem, registros da lista,
  rolagens, combate); cabeçalhos, abas, filtros, botões e campos; e os
  componentes de cada sistema (Ordem, Oblívio, Vampiro, mesa da campanha).
- **O que não muda**: letra (nada de `zoom`, `transform` ou fonte menor), a
  entrelinha dos textos longos, os tokens de espaço `--e1…--e8` e nenhuma função
  some ou passa a pedir um clique a mais.
- **Alvo de toque**: `--alvo-toque` cai de 40 para 32 px **só com ponteiro fino**
  (`@media (pointer: fine)`); no celular e em telas de toque continua 40.
- **Modern20**: a mesma base, mais o que ele desenha diferente (título do painel
  dentro da grade, folga maior das janelas) em `css/modern20/densidade.css`.
- **Conferência no navegador**: `testes/medir-densidade.js` percorre as abas da
  página aberta nas duas densidades e nos dois estilos e devolve a altura de cada
  aba, elementos que passam da largura e margens indevidas em grades.

## Movimento no Modern20 (v9.17)

Uma linguagem só de movimento, com a mesma família de durações e curvas em
toda a camada. O Legacy não muda: tudo abaixo vale com
`data-interface="modern20"`, e com `prefers-reduced-motion` todo estado chega
na hora (inclusive se a preferência mudar com a página aberta).

### Tokens (`css/modern20/tokens.css`)

| Token | Valor | Uso |
|---|---|---|
| `--m20-mov-toque` | 100 ms | pressionar, marcar, responder a um controle |
| `--m20-mov-estado` | 150 ms | hover, foco, mudança pequena de estado, saída de janela e aviso |
| `--m20-mov-navegar` | 200 ms | abas, menus, recolhíveis, indicadores, troca de etapa |
| `--m20-mov-janela` | 240 ms | entrada de janela, folha, aviso |
| `--m20-mov-especial` | 340 ms | apresentação (novidades da versão, abertura da Home) |
| `--m20-curva-sair` | `cubic-bezier(0.16, 1, 0.3, 1)` | entrada (desacelera, chega macio) |
| `--m20-curva-mover` | `cubic-bezier(0.3, 0, 0, 1)` | deslocamento e indicadores |
| `--m20-curva-fechar` | `cubic-bezier(0.4, 0, 1, 1)` | saída (acelera, sai sem pedir atenção) |
| `--m20-desloc-curto` / `--m20-desloc` / `--m20-desloc-folha` | 4 / 8 / 32 px | distâncias |
| `--m20-pressao` | 0.97 | a escala ao pressionar (propriedade `scale`) |
| `--m20-inclinacao` | 6 | graus máximos da capa sob o mouse |

`--tempo-seco`, `--tempo-curto`, `--tempo-medio` e `--curva` (os do Legacy,
usados em toda transição antiga) apontam para os degraus acima no Modern20. Com
movimento reduzido, os cinco degraus valem 0, a pressão vale 1 e a inclinação
0 — dentro do próprio bloco do Modern20, porque a regra do Legacy (em `:root`)
perderia para ele.

### Regras de escrita

- Só `transform`, `scale`, `translate`, `rotate` e `opacity` no que se move
  (a altura dos recolhíveis e a largura das barras são as exceções medidas).
- A pressão e a inclinação usam as propriedades individuais `scale` e
  `rotate`: compõem com o `transform` que o elemento já tem (capas, arraste,
  indicadores) em vez de sobrescrevê-lo.
- Keyframes novos com prefixo `m20-`, regras dentro de
  `:where(:root[data-interface="modern20"])` (o teste de tema confere).
- Nada contínuo e decorativo: o que pulsa é estado (salvando, sincronizando,
  carregando). Nada de balanço em controle de formulário, zoom grande ou texto
  animado durante a leitura.
- Hover só com `(hover: hover) and (pointer: fine)`; no toque, a pressão.

### O módulo (`js/movimento.js`, `RAMAMovimento`)

Carregado em toda página antes de `js/ui.js`. Todas as funções aplicam o estado
final na hora (e devolvem promessa resolvida) no Legacy, com movimento reduzido
ou sem a Web Animations API.

| Função | Para quê |
|---|---|
| `entrar(el, { de })` | o conteúdo que acabou de ser trocado (`de`: baixo, direita, esquerda, nada) |
| `altura(el, abrir, { ate, aoFim })` | abrir e fechar medindo a altura; nenhuma altura fixa fica no fim |
| `sair(el)` | saída antes de remover |
| `destacar(el)` | um valor que mudou (fundo breve; o número já está certo) |
| `lembrar(raiz)` / `continuar(raiz, foto)` | barras e números que atravessam um redesenho, da largura antiga à nova |
| `flip(itens, mudar)` | reposicionar poucos itens (até 40) |
| `rearranjar(raiz, mudar, { seletor, chave, pilula })` | trocar o arranjo da tela inteira (v9.18.9, exibição de Personagens): cada elemento com a mesma chave desliza com mola do lugar antigo ao novo; o novo surge; a pílula do seletor segmentado corre |
| `apresentar(lista)` | primeira apresentação: os 8 primeiros em escada de no máximo 160 ms, uma vez por lista |
| `animar(el, canal, quadros, opcoes)` | o núcleo: um canal por propósito |
| `pararTudo()` | estado final em tudo (troca de estilo, preferência mudando) |

**Interrompível:** cada elemento tem canais (`entrada`, `altura`, `abas`…); um
movimento novo no mesmo canal cancela o anterior e parte do estado de agora.
**Uma vez só:** toda promessa resolve uma vez — no fim, no cancelamento ou num
prazo (duração + 120 ms) — e nenhuma função depende de um evento que talvez não
venha (`animationend`, `onfinish`). **Apresentação, nunca dado:** o módulo não
grava, não pede ao servidor e não decide sucesso; um teste confere.

### Sem pedir nada à tela (delegação de evento)

Três comportamentos ouvem o gesto da pessoa no documento — sem observar
mutações — e só agem no Modern20 com movimento liberado:

- **Abas** (`.r-abas`, `[role=tablist]`): no clique, guarda onde estava a aba
  selecionada; no fim da propagação (a tela já trocou — às vezes redesenhando a
  lista inteira, achada pelo lugar), um traço desliza da posição antiga à nova
  e o painel da aba (`aria-controls`) entra. Clicar de novo no meio parte de
  onde o traço está. O Perfil e as pastas laterais têm indicador próprio,
  persistente, com transição CSS (interrompível por natureza); a troca de pasta
  agora parte da posição visual do indicador, não do último destino.
- **`<details>`**: abrir cresce a altura (open na hora); fechar encolhe e o
  `open` cai no fim; clicar no meio inverte. `aria-expanded` acompanha a
  intenção, na hora, e a seta segue ele. Desligar num trecho:
  `data-sem-movimento`. Restaurar o estado depois de um redesenho
  (`devolverTela` da ficha) muda `open` direto, sem animar.
- **Capas** (`.capa-sistema`): inclinação leve sob o mouse, em `rotate`, com a
  perspectiva no pai; volta ao repouso ao sair.

### Pontos de integração nas telas

| Onde | O quê |
|---|---|
| `RAMAUI.modal` | entrada de fundo e janela juntos; saída de toda janela (fundo `.r-fundo--saindo` sem clique na hora, removido por prazo). Pilha, foco, rolagem e `aoFechar` seguem imediatos e únicos; janelas empilhadas e a confirmação de clique fora continuam iguais |
| `RAMAUI.aviso` | entrada e saída curtas (remoção por prazo, fechar duas vezes é inofensivo) |
| `RAMAUI.menu` | surge do gatilho (`transform-origin` no canto do lado aberto) |
| `RAMAUI.ocupar` | largura segura (já existia), a esteira aparece com fade; depois da resposta, `.r-botao--concluido` ou `--falhou` por 900 ms, só se a resposta disser `ok` |
| barra de atividade e selo | a barra continua acendendo na hora; o selo de segundo plano e a tela de carregamento só aparecem depois de ~200 ms (sem pisca-pisca) |
| Perfil | troca de seção e blocos que abrem pelo `entrar` |
| Personagens / Campanhas | troca de pasta pelo `entrar`; primeira apresentação da lista pelo `apresentar` |
| Ficha | `atualizar` lembra e continua barras e números; o ajuste manual destaca o número do resumo; as barras deslizam por transição de largura |
| Criação de Ordem | só a troca de etapa anima: avançar entra da direita, voltar da esquerda; recalcular não anima |
| Home e novidades | abertura em escada curta; o aviso de versão nova usa `--m20-mov-especial` |
| Troca de estilo | `interface.js` chama `pararTudo()` e marca só o que está à vista com `.interface-entrou` |

Para uma tela nova: use os componentes de `js/ui.js` (já animam), chame
`RAMAMovimento.entrar(area)` só na navegação explícita e nunca numa atualização
de dados ou de segundo plano, e use os tokens em qualquer transição CSS.

## Skeleton Loading exclusivo do Modern20 (v9.19.0)

Enquanto o conteúdo de uma área ainda não chegou, o Modern20 mostra um
esqueleto da tela que vai ocupá-la — retratos, capas, títulos, linhas,
cartões, recursos e seções — em vez de marca, mensagem e barra. **O Legacy não
muda:** `RAMAUI.carregando` devolve lá exatamente a estrutura de sempre, com ou
sem opções, e o mesmo vale enquanto a interface ainda não foi identificada.

### A chamada

`RAMAUI.carregando(mensagem, opcoes)` — a mensagem continua sendo a de antes
(no Modern20 ela vira o texto do `role="status"`, só para leitor de tela). A
forma vem SEMPRE das opções, nunca do texto:

| Forma | Para quê | Opções úteis |
|---|---|---|
| `lista` | personagens, catálogos, bibliotecas, histórico, acessos | `retrato` (`true`, `false`, `"quadrado"`), `linhas`, `etiquetas`, `plana` (linhas sem cartão), `faixa` (pastas em abas), `lateral` (pastas laterais), `filtros`, `lado` |
| `cartoes` | campanhas, pacotes | `capa` (`true`, `false`, `"livro"`), `proporcao` |
| `icones` | Personagens em Ícones, no celular | — |
| `ficha` | a ficha de um personagem | `sistema` (recursos e atributos dele; sem sistema, neutra), `recursos`, `atributos`, `abas`, `secoes` |
| `painel` | página de campanha, painéis de mesa dentro da ficha, ficha de criatura | `abas`, `secoes`, `linhas` |
| `mesa` | mesas dos sistemas e combate | `recursos` (barras por participante), `abas` |
| `retratos` | biblioteca de retratos e imagens | `proporcao` |
| `relatorio` | Perfil (identificação e grupos de configuração) | `cabeca`, `linhas` |
| `imagem` | uma imagem que chega depois (capa, documento) | — |
| `blocos` | o padrão sem forma: linhas neutras | — |

Comuns a todas: `quantidade` ou `tamanho` (`"curto"`, `"medio"`, `"grande"`),
com no máximo 12 repetições. `legado: function () { return elemento; }` mantém,
no Legacy, o placeholder próprio de uma tela (o texto "Carregando capa…", por
exemplo) — ele só ganha a classe-marcador `.r-pendente`, sem estilo.

As primitivas ficam em `RAMAUI.esqueleto` (`linha`, `bloco`, `retrato`, `capa`,
`etiqueta`, `cartao`, `compor`); as formas são composições delas. As formas de
ficha por sistema estão em `RAMAUI.esqueleto.ficha`.

### Ciclo de vida

- **Aparece sem piscar:** o `.r-carregando` do Modern20 já entra com ~160 ms de
  atraso; uma resposta mais rápida nem mostra o esqueleto. Nada espera a
  animação para mostrar dados.
- **Chega com transição curta:** quando o conteúdo entra por `U.trocar` no pai
  do esqueleto (o caminho de todas as telas), o que ocupou o lugar dele aparece
  com opacidade (`RAMAMovimento`, `--m20-mov-estado`) — só se o esqueleto chegou
  a aparecer. `U.trocar` continua síncrono.
- **Troca de estilo com a tela carregando:** `interface.js` chama
  `RAMAUI.readaptarCarregamentos()`; o MESMO nó troca de apresentação (a
  consulta segue, referências continuam válidas, nada é ouvido de novo). O
  placeholder próprio (`legado`) é trocado no lugar. A abertura protegida faz o
  mesmo.
- **Sem timers nem ouvintes:** o brilho é uma animação de CSS (`transform`,
  `m20-esq-brilho`); o esqueleto sai junto com o nó. Vazio e erro substituem o
  esqueleto como antes; a resposta antiga que não vale mais continua sendo
  descartada pelas telas.
- **Acessibilidade:** `role="status"` e `aria-busy="true"` no esqueleto, uma
  mensagem curta por região, desenhos com `aria-hidden` e `inert` (nada
  recebe foco nem clique).
- **Movimento reduzido:** esqueleto parado, sem brilho nem entrada.

### Onde está

Abertura protegida (neutra: nada da conta antes da sessão conferida),
Personagens (Abas com a faixa de pastas, Pastas laterais e Ícones),
compartilhados, Campanhas, página da campanha e as seções dela (histórico,
documentos com imagem, notas, agentes, mesa, combate), fichas (com o sistema
que a lista deixou de dica em `sessionStorage`, só a forma; sem dica, neutra),
mesas de Ordem, Ordem II, Oblívio, Vampiro, Goblins, BRUTAL e Tormenta20,
painéis de mesa dentro das fichas, Catálogo, biblioteca de criaturas,
Homebrew e pacotes, bibliotecas das fichas (habilidades, rituais, itens,
Homebrew, classes e trilhas), Perfil (e a coleção, cujo esqueleto já existia e
ganhou o brilho), compartilhamento, temas da conta, biblioteca de retratos e
as imagens que chegam depois.

**Imagens que chegam depois** (`RAMAImagens.aplicar`): a caixa ganha
`.r-imagem--carregando` (o espaço reservado brilha, depois de ~160 ms),
nenhuma classe quando a imagem é ausente (as iniciais de sempre) e
`.r-imagem--falhou` quando ela não abre (moldura tracejada). Só o Modern20
desenha essas classes; o carregamento sob demanda continua igual.

**O que não vira esqueleto:** `RAMAUI.ocupar` (salvar, criar, excluir,
enviar, importar continuam dizendo a ação no botão, com largura segura),
uploads com progresso, a barra de atividade e o selo de sincronização, e as
atualizações em segundo plano — conteúdo válido fica na tela.

## Inventário de telas e componentes

Levantado antes do redesenho, a partir das páginas (`js/paginas/*`) e das seções
das folhas. Cada linha diz onde o Modern20 a trata.

| Área | Componentes | Modern20 |
|---|---|---|
| Entrada e sessão | portão (usuário, senha com olho), tela cheia de carregamento | layout.css |
| Home | abertura (ações e outros destinos antes do texto), seções com miniaturas, aviso | home.css |
| Casca | cabeçalho, marca, navegação (desktop e celular), agente, menu da conta (com ícones; Feedback desde a v2.50), rodapé, versão, histórico de versões | layout.css |
| Feedback (v2.50) | janela do menu da conta: três tipos em cartões (uma coluna no celular), campos com contador, detalhes do bug, nome opcional, faixa de falha com "Tentar novamente", confirmação de sucesso | componentes.css |
| Personagens | título e trilha, abas Meus/Compartilhados, estante de sistemas do celular (`.estante-pessoal`: capa, nome e contagem; a aberta tem borda, × e `aria-pressed`), pastas em abas e em ícones (`.pasta-icone`: pasta com aba e retratos, pilha de Todos, vazia só no contorno; **no Legacy são dossiês** — silhueta e aba recortadas em pixel, contagem com sinal de estado na aba, fotos quadradas, marcas `.pasta-icone__marca` —, tudo no fim de personagens.css sob `html:not([data-interface="modern20"])`; `.pastas-celular--fila` com sistema aberto ou busca), painel da pasta, ajuda recolhida de mover, filtros, busca, sistema, agrupar (só nas Abas), lista de registros em linhas (identidade e contexto), alça de arrastar, estados (pasta, compartilhado, papel) | layout.css, personagens.css, componentes.css |
| Tela inicial de Personagens (entrega em desenvolvimento) | o modo Ícones de Meus personagens até 760 px: `.tela-icones` (`.icone-lugar` com `.icone` ou `.pasta-icone`), janela da pasta (`.r-modal--janela-pasta`, `--janela-expandida`), menu junto do ícone (`.menu-icone` sobre um véu, com uma cópia do ícone), o que segue o dedo (`.icone-fantasma` e o rótulo que diz o que vai acontecer), destinos (`--vaga` tracejado, `--recebe`, `--junta`, `--recusa`) e a barra Mover de lugar (`.icones-barra`). Legacy: cantos em degrau de pixel, passos secos. Modern20: retratos arredondados, fundo desfocado, movimento contínuo; com movimento reduzido, nada anima | personagens-icones.css (as duas) |
| Biblioteca de Homebrew (entrega em desenvolvimento) | `.hbb`: áreas (`.hb-abas`), árvore ao lado (`.hbb-lateral`, `.hbb-no`), caminho (`.hbb-caminho`, `.hbb-migalhas`; no celular `.hbb-onde`), busca e filtros (`.hbb-filtros`; janela `.hbb-filtragem` no celular), a faixa que conta ou mostra a seleção (`.hbb-faixa`, `--selecao`; no pé da tela no celular), itens em lista (`.hbb-linha`) e em grade (`.hbb-quadro`), com o selo do estado (`.hbb-selo`), menu, fantasma do arraste, faixa de pastas de cima (`.hbb-destinos`), barra de posição (`.hbb-passo`), janelas de destino, nomes e exclusão (`.hbb-destino`, `.hbb-nomes`, `.hbb-excluir`). As pastas da grade são as de Personagens (dossiês no Legacy) | homebrew-biblioteca.css, personagens.css, personagens-icones.css |
| Criação de ficha | tipo de ficha (cartões com a capa do sistema, v3.0, aviso antes da grade), criação guiada de Ordem (trilha numerada; no celular, "Etapa N de 6" e seletor com o nome das etapas; atributos, opções, perícias, mensagem no rodapé), revisão (faixas, indicadores, legenda recolhida das siglas, ações de texto com área de toque, conferência com uma linha de situação), ajuda recolhida comum (`.r-ajuda-recolhida`) | componentes.css |
| Sistema da campanha (v4.0) | escolha do sistema na criação da campanha (rádios com a capa e o que a mesa oferece, `.escolha-sistema`), painel "Sistema da campanha" em Configurações (o atual com a capa, a troca e a janela de impactos, `.sistema-atual`, `.impacto-troca`), sistema na lista de campanhas, no topo da campanha e no seletor de campanha da ficha | componentes.css |
| Oblívio (v3.0) | capa do sistema (`js/capa-sistema.js`: volume com lombada, três tamanhos, lombada desenhada sem capa), criação guiada em 8 etapas (Papéis em cartões, atributos, especializações, corpo, catálogo de equipamentos, Motivação, revisão), bloco da Persona (fixos, mutáveis, Coragem, pendências, faixa "Na mesa"), diagrama do corpo (figura `aria-hidden` + lista de botões com tudo em texto), Conhecimentos, ataque com resolução pendente e dados por resultado, inventário, habilidades, Mazelas, aba Oblívio da campanha (Ordem de Ação, fileiras, Farol, Ameaças, mapa do Buraco) | oblivio.css |
| Vampiro (v5.0) | criação guiada em 12 etapas (trilha de passos com ✓ e "pendente", cartões de clã, idade e Predador, pontos ●○ clicáveis, contadores ao vivo, pendências por etapa), bloco superior (trilhas de Vitalidade e Força de Vontade com "/" e "X", Fome em losangos, Humanidade com Máculas tracejadas, Potência), atributos e Habilidades com composição, janela da rolagem pendente (dado de Fome em losango com símbolo ◆ ☠ ✶ e rótulo de leitor; seleção de até 3 dados para rerrolar), Disciplinas e poderes em cartões, Sangue, Humanidade, Vantagens, Experiência, Equipamento, aba Crônica da campanha (tempo, fichas, coterie e Domínio, PNs, Mapa de Relacionamentos em lista, conflitos, testes estendidos, Memoriam, favores, registro) | vampiro.css |
| Ficha (todas) | topo fixo, modo Normal/Edição, estado do salvamento, avisos (edição, mestre, acesso, leitura), foto, abas | ficha.css |
| Ficha universal | atributos, status com barra, defesa, perícias, inventário, anotações (árvore e editor), habilidades (árvore e pastas) | ficha.css, componentes.css |
| Ficha de Ordem (v6.4: ver FICHA-ORDEM.md) | bloco compacto com resumo de sessão, tira em grupos, Geral em duas colunas, pentagrama de atributos, ataques e perícias rápidas na Geral, condições críticas no topo, atributos, recursos (PV, PE, SAN, PD com cor), calculados e composição, perícias em tabela (desktop e celular), progressão, pendências e escolhas, poderes, condições e efeitos, consumo, carga, aba Regras (categorias, busca, filtro, interruptor), Arquivos Secretos 2–5, aliados | ficha.css, componentes.css |
| Item do inventário de Ordem I (entrega em desenvolvimento) | `js/ordem/telas/ficha-item.js`: faixa fechada com nome, tipo, avisos curtos, categoria e espaços; leituras do tipo (Ataque, Dano, Crítico, Alcance; Defesa e Uso; capacidade, cargas), em que Ataque e Dano são os botões; símbolo pelo dado do item (`visualDe`), com a imagem própria antes; botões de jogo dos módulos (`jogo`); aberto, avisos com tom (restrição, condição, ativo) e aplicação, modificações e maldições separando “Já na conta” de “Na mesa”, características, e recolhidos “De onde vêm os números” (categoria e carga em conta) e a descrição com as regras gerais. Os degraus de largura são da lista (container `oi-lista`). A consulta da grade usa o mesmo cartão numa janela | ordem-item.css |
| Rituais e inventário | cartões de ritual (marcas, conjuração, formas, complemento), danos, versões, itens e armas, biblioteca "Da biblioteca" | componentes.css, ficha.css |
| Campanhas | lista em linhas (`.registros--campanhas`: nome, sistema e papel, contexto, descrição em duas linhas, data e código), tira de abas com a aberta à vista e bordas esmaecidas, capa (com imagem; sem, uma linha com o convite), descrição na Visão geral, mesa (participantes), personagens da mesa (cartões, recursos, estatísticas, condições, ocultação), rolagens (histórico, rolagem livre), documentos (quem recebe pelo nome), notas, combate (nota de consulta no painel e na gaveta), configurações (alcance de cada Salvar, troca de sistema recolhida) | layout.css, campanha.css |
| Combate | turno e rodada, pendências, linhas de iniciativa (vez, selecionada, pendente), recursos, condições, painel da ficha (iframe) e da criatura, gaveta no celular, Hexatombe, Hacking, Perigos (quando ligados) | campanha.css, componentes.css |
| Homebrew e catálogos | biblioteca, ficha de criatura; o catálogo oficial mora na página Criaturas (v6.6) | componentes.css |
| Ficha de criatura por sistema (v6.7) | Ordem (criatura-painel.js): destaques, colunas números × ações, forma vista na consulta; Oblívio, Vampiro (compacto e completo) e Goblins (js/fichas-nativas.js); Universal inalterada | componentes.css |
| Criaturas (v6.6) | seletor de sistema, Catálogo (a biblioteca embutida em Ordem; catálogos nativos em Oblívio, Vampiro e Goblins) e Geradores (js/geradores-criaturas.js) | componentes.css |
| Portão: pedido de acesso (v6.6) | link abaixo do login, janela com campos e prévia (lado a lado no PC, embaixo no celular) | componentes.css |
| Perfil | identidade, temas de dados (desbloqueados e públicos) e resgate, aparência (o editor com o alcance de cada valor; tamanho e densidade deste navegador), importações por formato, sessão | perfil.css, componentes.css |
| Editores | editor de temas (escolhas, estilo da interface, personalizar, gradiente, contraste, prévia, exportar/importar), editor de imagem (palco, controles, GIF) | componentes.css, interface.css |
| Janelas e avisos | modal (e folha no celular), confirmação, pedir texto, menu suspenso, aviso passageiro (com botão, os dois ficam lado a lado enquanto o texto couber; senão o botão desce. O que espera uma decisão fica na tela até a pessoa fechar: `RAMAUI.aviso`, `fixo`), notificação de rolagem, barra de atividade, selo de sincronia, botão ocupado | componentes.css |
| Estados | vazio, carregando, erro de tela, leitura, desabilitado, foco, arraste (alvo, recusado) | componentes.css, base.css |

## Verificação

- `deno run --allow-read testes/executar-tema.js` — a preferência (padrão,
  cache por conta, sessão, salvar, falha, servidor antigo, escolhas rápidas,
  prévia, troca de conta, outra aba) e o isolamento das folhas (ordem nas
  páginas, folhas do Legacy intocadas, regras do Modern20 presas ao atributo,
  nenhum `!important`).
- `deno run --allow-read testes/executar-movimento.js` — o movimento (v9.17):
  nada anima no Legacy nem com movimento reduzido (também mudando no meio),
  interromper cancela o anterior no mesmo canal, cada fim roda uma vez (no
  fim, no cancelamento ou no prazo, sem depender do evento), parar tudo limpa o
  registro, a altura não deixa valor fixo, a primeira apresentação é limitada e
  única, e as folhas e telas usam os tokens, `scale` na pressão e prazos em vez
  de `animationend`. No navegador, `testes/janelas.html` roda a bateria de
  janelas nos dois estilos e confere a saída com movimento (uma vez, sem
  bloquear, removida por prazo). Desde a v9.19.0, também confere na fonte o
  Skeleton Loading: o Legacy montando marca, mensagem e barra, a forma vinda
  das opções em todo carregamento das telas, a abertura neutra, os estados de
  imagem e o movimento reduzido.
- `testes/esqueleto.html` (navegador) — Skeleton Loading no DOM real: a
  estrutura do Legacy idêntica à de antes (com e sem opções, e sem interface
  identificada), o esqueleto acessível e limitado do Modern20, todas as formas
  sem texto decorativo, a ficha neutra e por sistema, a troca de estilo no
  mesmo nó, a concorrência entre regiões, vazio e erro substituindo o
  esqueleto e a transição só depois do esqueleto à vista. Embaixo, uma galeria
  das formas para conferir tema e densidade.
- `testes/tema-backend.js` (dentro de `executar-backend.js`) — o servidor
  aceita, devolve e recusa `estiloInterface`.
- `deno run --allow-read testes/executar-feedback.js` — a janela de Feedback
  tem estilo no Legacy sem regra de Modern20, o ajuste do Modern20 fica no escopo
  dele e as cores vêm só dos papéis do tema (claro, escuro e personalizados).
- **Sistema da campanha (v4.0):** criação e troca revisadas no navegador no
  Legacy e no Modern20, e a 375 px sem rolagem horizontal. A opção marcada se diz
  pelo rádio e pelo traço do cartão, nunca só pela cor.
- **Oblívio (v3.0):** `css/oblivio.css` (Legacy) e `css/modern20/oblivio.css`,
  revisados no navegador nos dois estilos e a 375 px (sem rolagem horizontal).
  Estado nunca só por cor: região esgotada riscada, prótese tracejada, ausente
  pontilhada, resultado do dado escrito e com traço lateral próprio.
- **Vampiro (v5.0):** `css/vampiro.css` (Legacy) e `css/modern20/vampiro.css`,
  revisados no navegador nos dois estilos e a 375 px (sem rolagem horizontal na
  ficha e na crônica). As cores vêm só dos tokens do tema (`--cor-elemento-sangue`
  na Fome, `--cor-vida`, `--cor-sanidade`); o vermelho fica reservado à Fome.
  Estado nunca só por cor: "/" Superficial, "X" Agravado, Mácula tracejada, dado
  de Fome em losango com símbolo e texto ("dado de Fome: 10, crítico de Fome"),
  `forced-colors` respeitado.
- **Densidade (v5.2):** `testes/executar-tema.js` confere o padrão, a escolha
  guardada já na abertura, valor desconhecido, troca sem pedido ao servidor, a
  outra aba, o carregamento no `<head>` e por último em toda página, e que a
  folha não usa zoom, transform, fonte nem tokens de espaço. No navegador
  (`testes/medir-densidade.js`): fichas de Ordem, Oblívio e Vampiro e as
  campanhas dos três, nos dois estilos — de 9% a 20% menos altura por aba na
  Compacta, sem transbordo nem margem indevida —, também a 375 px (toque: alvo
  de 40 px) e com escala 150%.
- **Regressão do Legacy:** a v2.48.4 servida lado a lado
  (`testes/servidor-local.js --site <pasta da v2.48.4>`) e, em cada página, a
  comparação dos estilos calculados de todos os elementos (55 propriedades e os
  pseudo-elementos) entre a versão nova em Legacy e a original.

- **Composição do fluxo de personagens:** `testes/executar-tema.js` (grupo
  "Acabamento do fluxo de personagens") confere a sombra por papel, a lista em
  linhas sem corte do nome, a identidade separada do contexto, a ajuda
  recolhida, o aviso antes da grade, a mensagem no rodapé da criação, o
  seletor de etapas, a área de toque das ações de texto e a legenda das
  siglas. No
  navegador, as mesmas telas foram capturadas antes e depois, com os mesmos
  dados sintéticos, nos dois estilos, claro e escuro, a 1280 e 375 px (Chrome
  sem janela pelo protocolo de depuração, contra o `rama-medicao`), medindo a
  rolagem horizontal da página e do corpo das janelas — também com escala
  150% e densidade Compacta. Na segunda rodada: o tamanho e a sobreposição das
  ações da Revisão (Editar, Alterar, Rever em, a legenda), o uso por teclado
  com 150% + Compacta, o seletor de etapas nos dois sentidos, dois temas
  personalizados (um claro, um escuro, com cores fora do padrão), o Legacy
  com o efeito de tela antiga ligado e desligado, e Home, Campanha, Perfil,
  Ajuda, ficha de Ordem, Ordem II e a Mesa de Tormenta20 no Modern20 claro e
  escuro, com e sem as sombras de repouso antigas reinjetadas.

## Limitações conhecidas

- O Modern20 usa as fontes do sistema (Inter, se instalada; senão Segoe UI,
  San Francisco, Roboto…). Nenhuma fonte é baixada: a letra muda um pouco de um
  aparelho para outro.
- O efeito de tela antiga (no editor, debaixo do Legacy) só aparece no Legacy.
- A ficha embutida no combate (iframe) acompanha a troca feita em outra aba pelo
  evento `storage`; a prévia do editor vale só na página do Perfil.
