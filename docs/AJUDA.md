# Ajuda e tutoriais

A aba **Ajuda** (`ajuda/`), o **tutorial inicial** obrigatório e os
**tutoriais por sistema**. Entrega em desenvolvimento — ver
[ENTREGA.md](ENTREGA.md).

## Onde mora cada coisa

| Arquivo | O quê |
|---|---|
| `js/ajuda/artigos.js` | Todos os artigos (guias por área, primeiros passos, perguntas frequentes, tutoriais por sistema), as fontes e a busca (`RAMAAjuda.buscar`). Um lugar só: a página Ajuda, o “Ajuda desta tela” e a etapa da Ajuda no tutorial inicial leem daqui. |
| `js/paginas/ajuda.js`, `ajuda/index.html`, `css/ajuda.css`, `css/modern20/ajuda.css` | A página Ajuda. `ajuda/?guia=<id>` abre um artigo; `ajuda/?busca=<texto>`, a busca. |
| `js/tutorial.js` | O motor das etapas (painel, estados da tarefa, dica, destaque do controle, trava de saída do obrigatório, carregamento sob demanda). Incluído só na página da ficha. |
| `js/ajuda/tutorial-inicial.js` | As doze etapas do tutorial inicial e o que cada prática aceita. |
| `js/ajuda/assistente.js`, `assets/assistente/` | O personagem ao lado do painel: skins, poses e reservas. |
| `js/ajuda/tutoriais-sistemas.js` | Um percurso curto por sistema, menos a Universal, Ordem Paranormal e BRUTAL. |
| `js/ajuda/tutorial-universal.js`, `js/ajuda/tutorial-ordem.js`, `js/ajuda/tutorial-brutal.js` | Os capítulos e as fichas de exercício de cada curso. |
| `js/ajuda/curso.js`, `js/ajuda/progresso.js` | O que os cursos têm em comum (práticas, cenários, mapa dos capítulos) e o avanço guardado na conta. |
| `js/ajuda/demos.js` | As fichas de exemplo: a Universal é montada no código; as dos sistemas vêm de `assets/ajuda/demos/<sistema>.json`. |
| `testes/gerar-demos-ajuda.js` | Gera os JSON das fichas de exemplo com os motores de cada sistema (as receitas dos testes). Rode de novo quando o schema da ficha ou um motor mudar. |

## A demonstração

`ficha/?tutorial=inicial` e `ficha/?demo=<sistema>` abrem a página da ficha de
verdade com uma ficha que só existe na página:

- `RAMAApi.modoDemonstracao(true)`: toda ação que não for leitura, `logout`,
  `concluir_tutorial` ou `salvar_progresso_tutorial` volta com o erro local
  `demonstracao`, sem viajar;
- o salvador é o de sempre, com um envio que termina na própria página;
- o histórico da mesa não é ligado; Copiar não aparece; Compartilhar…
  aparece nas Opções da ficha só para explicar (não abre a janela);
- a ficha avisa o tutorial pelo evento `rama:demo` (`alterou`, `modo`, `aba`,
  `rolagem`), e expõe `RAMAFichaDemo` (aba, modo, trocar de aba);
- a prévia de aparência usa `definirPrevia` de interface, tema e densidade, e é
  desfeita ao sair da etapa.

Recarregar recomeça da primeira etapa, com ids novos. Só os cursos em capítulos
são retomados.

Hora de Aventura (`ficha/?demo=hda`, entrega em desenvolvimento): a ficha de exemplo
(Lina Pé-de-Vento) vem de `assets/ajuda/demos/hda.json`; o percurso tem cinco etapas
(abertura, teste, proezas, PH e experiência, campanha). A etapa de teste conclui quando a
mesa local rola (`hda-comum.js` avisa `rama:demo` com `tipo: "rolagem"`, só na
demonstração).

## Uma etapa prática

- `tarefa` diz o que fazer; só `api.feito()` libera o avanço, e quem chama é a
  ação pedida (PV que desceu, Investigação rolada), nunca um clique qualquer.
- `api.corrigir(texto)`: a pessoa respondeu errado ou usou o controle ao
  contrário. Motivo, orientação e nova tentativa, sem limite. Explorar, trocar
  de aba ou tirar um resultado baixo não passa por aqui.
- `api.orientar(texto)`: fez algo válido que ainda não é a tarefa.
- `disponivel()` devolve `false` se a pessoa apagou ou escondeu o que a etapa
  usa: o painel oferece restaurar a ficha de exemplo, sem perder etapas.
- O que já foi feito vale até a página fechar; voltar não apaga.

## Os cursos em capítulos (Universal, Ordem Paranormal e BRUTAL)

`ficha/?demo=universal`, `ficha/?demo=ordem` e `ficha/?demo=brutal` abrem a lista de capítulos;
`&capitulo=<id>` abre um, e `&recomecar=1` pede para recomeçar. Um capítulo
essencial e os outros opcionais, cada um com a própria ficha de exercício, o
próprio avanço e a própria conclusão. A lista mora em `CAPITULOS` (`js/ajuda/artigos.js`) e repete no
servidor (`TUTORIAIS_COM_PROGRESSO`); o teste cobra as duas iguais.

**O que fica guardado**, por conta e capítulo: versão do roteiro, tentativa,
etapa, etapas feitas, um recorte da ficha de exercício com os ids dela e
anotações curtas (`memo`). Sem imagens e sem histórico de rolagens: o que
depende de `ultimo()` pede uma rolagem nova.

**Mudar o roteiro:**

- texto, dica, ordem ou etapa nova: nada a fazer. Etapa nova antes de onde a
  pessoa parou vem primeiro;
- trocar o id de uma etapa ou de um objeto `ex-…` faz a etapa ficar pendente;
- a ficha de exercício antiga não serve mais: suba `roteiro` e `minimo`. Quem
  tinha uma tentativa escolhe entre manter as etapas feitas e recomeçar.

**Uma prática** (`pratica`) diz em `conferir` o que conta como feito, pela ficha
ou pela rolagem, por qualquer caminho da interface. `usa`, `modulos` e `tem` são
o que a etapa precisa; se faltar, “Trazer de volta” repõe só isso (`refazer`
remonta o que as etapas anteriores criaram, nunca a tarefa da vez).

**Cenários.** Um capítulo pode trocar de personagem (`cenarios`, e `cenario` em
cada etapa). A ficha que sai fica guardada e volta como estava. Trocar de ficha
não é revisão: o histórico automático de Ordem recomeça da ficha nova.

**Ordem Paranormal** guarda também o que tem gravação própria na ficha comum
(`apoio`): o rascunho da criação guiada e os planos da Ramificação.

- A criação roda com `exercicio` (`js/ordem/telas/ordem-criar.js`): o botão final
  entrega a ficha ao tutorial, sem `criarPersonagem` e sem sair da página.
- A Ramificação usa o armazém do curso (`RAMAFichaRamificacao.usarArmazem`).
- Tudo o mais que grava continua recusado por `modoDemonstracao`.

**BRUTAL** guarda no `apoio` o rascunho da criação e um **Thriller fictício** (o
das cenas de Encontro e da Mesa), além do treino que já vive em `ficha.brutal.treino`.

- `RAMABrutalThriller.usarExercicio(provedor)` (`js/brutal/telas/brutal-comum.js`)
  liga o Thriller do curso. Só vale com `modoDemonstracao` e numa ficha sem
  campanha; fora disso, a ficha usa a campanha ou o treino de sempre.
- “Ver como” Diretora ou Sobrevivente é **simulação**: troca a vista do motor
  (`RAMABrutalMesa.vista`), sem permissão nenhuma no servidor. Como Diretora, a
  aba Thriller mostra a Mesa real (`RAMACampanhaBrutal.aba({ fonte })`), que lê e
  opera o Thriller do curso em vez de `ler_brutal`/`brutal_operar`.
- A criação roda com `exercicio` (`js/brutal/telas/brutal-criar.js`): sem campo de
  campanha nem biblioteca Homebrew; o botão final entrega a ficha ao tutorial.
- Cada operação avisa o painel por `rama:demo` (`tipo: "brutal"`), só na demonstração.

Página de regra citada numa etapa precisa estar conferida no projeto. Quando a
ficha só anota e a pessoa aplica, a etapa diz isso.

**Gravação** (`js/ajuda/progresso.js`): primeiro no aparelho, numa chave por
conta, e depois na conta, pela fila de `js/salvar.js`. Trocar de etapa envia na
hora; mexer na ficha espera 5 s. “Salvo na sua conta” só aparece depois da
resposta. Se outra aba ou aparelho avançou, a pessoa escolhe qual continua, e a
versão não escolhida só some depois disso.

## O assistente

Fica de pé ao lado do painel (no celular, na beira dele), não recebe clique e
some da frente do controle da etapa. As poses vêm das finalidades `esperar`,
`falar`, `apontar` e `corrigir`, escolhidas pelo motor a partir do estado da
tarefa. A arte atual é provisória: para trocá-la, ponha os arquivos (corpo
inteiro, retrato 1:2, fundo transparente, pés na base) em
`assets/assistente/<skin>/` e ajuste `SKINS` em `js/ajuda/assistente.js`. Uma
skin pode ter menos poses ou usar a mesma para várias finalidades; o que faltar
cai na reserva.

## O tutorial obrigatório

- `RAMAApp.iniciar` desvia toda página (menos a ficha embutida, `semCasca`)
  para `ficha/?tutorial=inicial&voltar=<endereço pedido>` enquanto
  `RAMAAuth.tutorialPendente()`.
- Pendente = a sessão trouxe `tutorial.inicial` vazio. Sem o campo (servidor
  anterior), nada é exigido.
- No obrigatório não há Encerrar, Escape nem clique fora; links e itens do menu
  do agente que levam a outras páginas são segurados com uma explicação, até a
  conclusão. Quem decide se é obrigatório é a conta, não o `&revisao=1`. Sair da conta continua no menu do
  agente; se a ficha de exemplo não abrir, a página explica e oferece
  recarregar, Feedback e sair.
- **Concluir tutorial** chama `concluir_tutorial`; só depois da confirmação
  aparecem os atalhos (incluindo “Continuar de onde eu vinha”, com o `voltar`
  conferido: só caminhos do próprio site). Falha: a etapa final fica, com
  “Tentar de novo”.
- Se outra conta entrou no mesmo navegador, concluir pede para recarregar, em
  vez de concluir o tutorial dela.
- Outras abas da mesma conta sabem da conclusão pelo `storage`
  (`rama.tutorial.concluido`).
- O aviso de novidades não abre na página do tutorial; abre na página seguinte,
  no fluxo de sempre.

A revisão (`&revisao=1`, Ajuda → Refazer tutorial inicial) tem Encerrar e não
grava nada.

## Fontes

Todo bloco de artigo tem `fonte`:

- `{ rama: true }` → “Funcionamento do RAMA” (interface e comportamento da
  plataforma; a Universal não ganha livro inventado);
- `{ livro, edicao, paginas }` → página **impressa**, conferida no catálogo do
  sistema ou em `docs/` (ORDEM-REGRAS, VAMPIRO, TORMENTA20, GOBLINS, OBLIVIO,
  BRUTAL, ORDEM2, HDA);
- sem página verificada: `{ livro, edicao, secao }` — o texto diz “sem página
  verificada”;
- `{ fa: true }` (conteúdo de fã) e `{ interpretacao: true }` (regra unificada
  ou leitura própria do RAMA) aparecem marcados.

Fontes sem página verificada hoje: *Ordem Paranormal — conteúdo oficial
avulso (Extras)* (Inventário em grade; o material não tem página), *Melhor
Amigo da Ordem* (suplemento de fã; citado pelo suplemento inteiro) e as regras
opcionais do *Sobrevivendo ao Horror* citadas em conjunto (cada regra tem a
página dela na aba Regras da ficha). Na busca e no teste
(`testes/executar-ajuda.js`), página estimada é recusada.

## Um sistema novo

1. Um artigo `tutorial-<id>` em `js/ajuda/artigos.js`, com a ação
   `ficha/?demo=<id>` e as fontes.
2. Um percurso em `js/ajuda/tutoriais-sistemas.js`, com uma etapa `teste`.
3. Uma receita em `testes/gerar-demos-ajuda.js` (o id em
   `SISTEMAS_COM_DEMO`, `js/ajuda/demos.js`) e rodar o gerador.
4. `testes/executar-ajuda.js` recusa sistema registrado sem os três.
