# A API

## Hora de Aventura — entrega em desenvolvimento

Rotas de `HoraDeAventura.gs`; só respondem numa campanha de Hora de Aventura
(`exigirFerramenta('mesaHda')`, senão `outro_sistema`). Fora da campanha: `nao_encontrado`;
espectador: `sem_permissao`.

- `ler_hda { campanhaId }` → `{ rev, dados }`. O mestre recebe
  `{ mestre: true, rev, estado, personagens, controla, fichas, pendentes }` (`fichas`: o bloco
  `hda` de cada ficha vinculada); a jogadora,
  `{ mestre: false, rev, vista, personagens, controla, fichas, pendentes }` — `vista` é
  `RAMAHdAMesa.vista` e `fichas` só traz as que ela controla.
- `hda_operar { campanhaId, opId, operacao, rev? }` — toda mudança da mesa. `opId`:
  `/^[A-Za-z0-9_-]{8,80}$/`. `operacao.tipo` é um dos 30 do mestre (tempo, combate,
  iniciativa, participantes, áreas, dano, cura, estados, PH, PH do mestre, XP, notas, regras da
  mesa — `configurarMesa` — e competições: abrir, ajustar, registrar à mão, encerrar, cancelar)
  ou dos 23 do participante (resolução: iniciar, escolher quem recebe — `definirAlvos` —, rolar, converter, somar o extra, repetir,
  travar, ajudar, reagir, converter, travar, recusar e repetir a reação, alocar, aplicar,
  cancelar; ação gratuita — contra-ataque, investida —; gastar e ganhar PH, forma, tamanho,
  mover, fim do turno). Os do mestre exigem o mestre (menos `moverParticipante`); os do
  participante exigem controlar o ator. Os dados são rolados no servidor. Respostas:
  - sucesso: `{ rev, dados: (como ler_hda), resultado: { resolucao, rolagens, historico } }`;
  - `opId` repetido: `{ repetida: true, rev, dados }`, sem aplicar de novo;
  - `seguir: true` (em rolar, converter, repetir, travar, reagir, mexer na reação e escolher quem
    recebe): a mesma operação passa sozinha pelas etapas em que ninguém tem o que decidir. Com
    `concluir: true`, também encerra o teste que falhou sem nenhuma consequência. Sem os campos, tudo
    anda passo a passo, como antes;
  - Rebelde com dados informados à mão: `dados_invalidos` com
    `faltaRebelde: { pid, nome, quantos }`, sem mudar a mesa, até virem as faces repetidas;
  - `rev` é a revisão da mesa que a pessoa tinha na frente, e vale em toda ação. Se outra decisão veio
    depois sobre o mesmo assunto (a área de alguém, a vez, uma nota, uma regra), `conflito`, com o estado
    atual, mesmo que o valor tenha voltado ao de antes. O que só soma (dano, um teste) cai apenas se a cena
    já acabou, e o que não tem relação segue. Mais de 200 revisões atrás, também `conflito`. Sem `rev`,
    nada disso é conferido;
  - recusa do motor: `dados_invalidos` com `motivo` (e `precisaEscolha` quando falta uma
    escolha). Um pagamento (ponto de Herói, 2 XP) que não fecha recusa antes de gravar, com a
    `rev` inalterada;
  - `aplicarResolucao` leva `magnificos` (as escolhas, gravadas junto com a aplicação) e `previas`
    (a assinatura da prévia de cada ficha que a pessoa viu; `previa`, a única de antes, ainda
    vale) e é revalidada
    contra a mesa e as fichas de agora. As recusas vêm como `conflito`, com o estado atual: a
    prévia que não bate mais ("confira de novo"); a situação que mudou (`mudou` com o que mudou,
    `estrutural: false`), que se aplica repetindo com `confirmarMudancas: true`, só ao que
    continua valendo; e a mudança estrutural (`estrutural: true`: o autor saiu da mesa, a poção
    sumiu, o mago perdeu o foco, a escola ou a proeza), que pede cancelar o teste.
    `refazerMagnificos: true` pede só outro destino para os magníficos;
  - `iniciarResolucao` e `definirAlvos` com alguém fora da cena: `alvoAusente: true`;
  - uma ficha não gravada no meio: `parcial` com `pendente: true` — repetir o mesmo `opId`
    termina sem aplicar duas vezes;
  - estado grande demais: `dados_grandes`; aba não criada: `instalacao_incompleta`.
- `salvar_homebrew`: o grupo `estrutural` de `hda` aceita `defeito`, `estado` e `acao`; a
  criatura aceita `sistema: "hda"` com o bloco `hda`. As cópias que chegam pela mesa
  (`acaoHomebrew`, `estado.homebrew`, `modeloHomebrew`) são normalizadas de novo no servidor.

## Console administrativo — entrega em desenvolvimento

Tudo em `backend/Admin.gs`. Cada ação exige a sessão da conta autorizada e, menos nas três
primeiras, a elevação (`adminChave`). Outra conta recebe `sem_permissao` antes de qualquer
leitura; sem elevação válida, `admin_bloqueado`. Toda resposta traz `painel: { restaMs }`.

| Ação | Pedido | O que faz |
|---|---|---|
| `admin_estado` | — | diz se esta conta administra |
| `admin_entrar` | `senha` | devolve `{ chave, restaMs }`; 5 erros em 15 min: `admin_tentativas` |
| `admin_sair` | `adminChave` | revoga a elevação |
| `admin_consultar` | `comando, args, pagina, parte` | comandos que só leem |
| `admin_sugerir` | `tipo, texto` | contas, códigos, fichas e rotinas para completar |
| `admin_preparar` | `comando, args, segredos, operacaoId` | resolve o alvo, descreve o impacto e devolve uma `confirmacao` assinada, de 5 min. Com `digitar`, a pessoa precisa escrever aquele texto; a tela não aceita só “sim” |
| `admin_executar` | o mesmo, com `confirmacao` | aplica uma vez |
| `admin_operacao` | `operacaoId` | como a operação terminou |
| `admin_lote` | `operacaoId, passo` | o lote seguinte de uma rotina |
| `admin_rotina` | `fazer: retomar \| parar, operacaoId` | continua ou interrompe |

- Os comandos são a lista fechada de `js/admin/comandos.js`, copiada no `Admin.gs`.
- A `confirmacao` vale para a operação, os argumentos, a elevação e o estado do alvo. Se algo
  mudou: `confirmacao`, e é preciso preparar de novo.
- Na exclusão de uma conta, o estado são as identidades, e não as quantidades: o login e o nome, as campanhas, o nome e os
  participantes das que têm outras pessoas, as fichas, as criações e os pacotes. A recusa traz `revisar: true` e diz na
  `mensagem` o que mudou; nada começou. O texto da confirmação leva só marcas (cerca de 200 caracteres, para qualquer conta),
  sem nomes nem ids. A conferência acontece na mesma trava que bloqueia a conta. Dali em diante, o mesmo `operacaoId`
  continua sem conferir; uma operação que caiu antes do bloqueio não começou, e é conferida outra vez.
- Em `/manutencao limpar-campanhas`, o estado são os ids que não existem mais. Se outra campanha sumiu depois da pergunta, é preciso conferir de novo.
- O mesmo `operacaoId` de novo devolve o resultado gravado (`repetida: true`); com outros
  argumentos: `operacao`.
- As rotinas (`/campanha recalcular`, `/manutencao …`, `/conta excluir`) andam em lotes: `admin_executar`
  e `admin_lote` devolvem `rotina: { nome, feitos, total, fim }`. Um lote pode pedir `espere` (ms antes do próximo) e
  dizer `mudou` (o tipo de sugestão que ficou velho). Fechada a página, `/rotina retomar` continua de onde parou.
- `login` e `sessao` devolvem `agente.administracao: true` só para a conta autorizada.
- `ler_personagem` devolve `skinIndisponivel: true` quando a skin da ficha deixou de estar
  disponível para o dono.

**Os comandos de conta** (os de ler, criar, bloquear, senha e sessões já existiam):

| Comando | O que faz |
|---|---|
| `/conta nome <conta> "Nome novo"` | troca o nome de exibição (até 80 caracteres). Aparece na hora para todo mundo |
| `/conta login <conta> <login novo>` | troca o login. As sessões abertas continuam, e o login em uso por outra conta é recusado |
| `/conta limpar-foto <conta>` | tira a foto do perfil |
| `/conta excluir <conta>` | exclui a conta e o que é só dela (também `/conta deletar` e `/conta apagar`) |

`/conta excluir` mostra antes o que sai, pede o **login digitado** e não tem volta. A própria conta que administra é
recusada. Ao confirmar, a conta fica bloqueada e as sessões caem na mesma hora; o resto sai em lotes, um por vez,
cada um com a trava. A linha da conta é a última a sair, e só 40 segundos depois da última retirada: é o tempo de um
pedido dela que já estava no servidor terminar, para não sobrar nada sem dono. O que sai e o que fica está em
[DATABASE](DATABASE.md#o-que-conta-excluir-tira-e-o-que-fica).

## Regras da mesa sobre valores calculados (Ordem I) — entrega em desenvolvimento

- `salvar_campanha { campanhaId, rev, dados: { regrasOrdem: { operacoes } } }` —
  só o mestre (`exigirMestre`). A lista vem inteira; o servidor normaliza com
  `RAMAOrdemMesa` (cópia em `Ordem.gs`) e recusa alvo desconhecido ou de uma
  ficha só, fórmula que não se lê, referência inválida e ciclo entre fórmulas
  ativas: `dados_invalidos`, `campo: "regrasOrdem"`, `problemas: [...]`, sem
  gravar nada. Uma mudança efetiva acrescenta ao histórico `{ em, autor,
  papel: "mestre", mudancas }` (hora e conta do servidor; o histórico mandado
  pelo navegador é ignorado) e marca `personagens` e `combates`. A resposta
  traz `regrasOrdem`.
- `listar_campanhas` traz `regrasOrdem: { operacoes }`; `ler_campanha`, também
  o `historico`.
- `ler_personagem` traz `mesa: { campanhaId, nome, operacoes }` quando a ficha
  de Ordem está numa campanha (pela coluna do vínculo) — inclusive para quem
  abre uma ficha compartilhada sem ser da mesa. Não dá acesso à campanha.
- `copiar_personagem` (que não leva campanha) grava na cópia as regras da
  campanha como operações da ficha (`levarCampanha`); `duplicar_personagem`
  mantém a campanha e herda as regras dela.

## Viagens nas estradas (Arquivos Secretos 11) — entrega em desenvolvimento

- `ler_viagens` (leitura; `campanhaId`, `incluirVeiculos`): exige a campanha de
  Ordem (`outro_sistema` em outra) e quem não é espectador. Mestre: `{ mestre:
  true, rev, estado, vinculados, personagens }` e, com `incluirVeiculos`,
  `veiculosOperacionais` (os veículos do AS3 das fichas da campanha). Jogador:
  `{ mestre: false, rev, vista, vinculados, personagens, meus }` — a vista vem
  de `RAMAViagens.vistaDoJogador` (sem notas, encontros futuros, etapas fixas
  não reveladas, remissões e linhas privadas do histórico).
- `viagem_operar` (gravação; `campanhaId`, `opId`, `operacao: { tipo, … }`): uma
  operação de `RAMAViagens.OPS_DO_MESTRE` (só o mestre) ou `OPS_DO_JOGADOR`
  (`querida` — o dono do agente ou o mestre). Suplemento `ordem.as11` desligado na campanha: `suplemento_desligado`
  (desligar a ferramenta continua). Regra recusada: `operacao_recusada` com
  `motivo`. O servidor rola os dados da operação; o mesmo `opId` de novo devolve
  `{ repetida: true, resultado }` gravado, sem rolar nem cobrar. As operações da
  missão pronta que existiu (`carcacas_iniciar`, `cena`, `perseguicao`…) são recusadas. Resposta: `{ ok, rev,
  dados, resultado: { texto, resultado } }`.
- `salvar_campanha` aceita `limiteDeDados` (booleano; ligar exige o AS11
  permitido); `ler_campanha` devolve `limiteDeDados`.
- Exige `Ordem.gs`, `Dados.gs`, `Sistemas.gs`, `Campanhas.gs` e `Codigo.gs`
  atualizados, `setupRama()` (aba `CAMPANHA_VIAGENS`) e nova versão da
  implantação.

## Tutorial inicial — entrega em desenvolvimento

- `concluir_tutorial` (gravação, sem campos): grava a conclusão do tutorial
  inicial na conta **da sessão**, em `preferenciasJson.tutorial.inicial` (data
  ISO). Idempotente: repetir devolve a mesma data com `repetida: true`, sem
  regravar. Resposta: `{ ok, tutorial: { inicial } }`.
- `login` e `sessao`: o agente traz `tutorial: { inicial: "" | data }`. `""` é
  pendente (inclui a conta antiga, sem o registro). A presença do campo diz ao
  site que o servidor sabe gravar a conclusão; servidor anterior não traz o
  campo e o site não exige o tutorial.
- `salvar_perfil` recusa a chave `tutorial` (`dados_invalidos`) e, como sempre,
  só mexe nas chaves pedidas: gravar o tema numa aba antiga não apaga a
  conclusão. `ler_perfil` mostra a chave (só leitura).
- Na página de demonstração (`ficha/?tutorial=inicial`, `ficha/?demo=<sistema>`),
  `RAMAApi.modoDemonstracao(true)` recusa no próprio site toda ação que não seja
  leitura, `logout`, `concluir_tutorial` ou `salvar_progresso_tutorial` (erro
  local `demonstracao`, sem viajar).
- Exige atualizar `Codigo.gs` e criar uma nova versão da implantação. Sem aba,
  coluna ou `setupRama`.

## Avanço dos tutoriais — entrega em desenvolvimento

Sempre da conta **da sessão**. Só aceita os tutoriais e capítulos de
`TUTORIAIS_COM_PROGRESSO` (`universal` e `ordem`).

- `ler_progresso_tutorial` `{ tutorial }`: o resumo de cada capítulo começado,
  sem a ficha. Com `capitulo`: `{ rev, dados }` inteiro (`dados: null` = nunca
  começou).
- `salvar_progresso_tutorial` `{ tutorial, capitulo, rev, operacaoId, dados }`,
  com `dados = { roteiro, tentativa, etapa, feitas, concluida, estado: { ficha,
  memo, fichas, apoio } }`. Da ficha ficam só as partes do exercício daquele tutorial;
  imagem é recusada. `fichas`: os outros personagens do capítulo. `apoio`: em `ordem`,
  o rascunho da criação e os planos do exercício; em `brutal`, o rascunho da
  criação e o Thriller fictício (`criacao`, `thriller`).
- `rev` diferente da guardada: `conflito`, com o que está na conta. O mesmo
  `operacaoId`: `repetida: true`, sem gravar de novo. A primeira `concluidoEm` fica.
- Outros erros: `dados_invalidos`, `dados_grandes`, `instalacao_incompleta` (falta
  a aba; o site guarda só no aparelho).
- Exige `Codigo.gs`, `Dados.gs`, `setupRama()` e nova versão da implantação.

## Dependências nos pacotes — v9.34

- `ler_pacote` / `abrir_pacote_codigo`: cada entrada traz `depende`, a
  lista dos ids das entradas do mesmo pacote que ela usa (a origem não
  sai).
- `importar_pacote`: as chaves Homebrew que apontam para outras entradas
  (importadas agora ou antes) são remapeadas para as cópias.

## Opções das variantes de Goblins — v9.33

- `salvar_homebrew`: o grupo `estrutural` de `goblins` aceita
  `pokepraga` e `receita`.

## Modelos de mesa de BRUTAL — v9.32

- `salvar_homebrew`: o grupo `estrutural` de `brutal` aceita `assassino`,
  `ameaca` e `apavoro`.
- Operação da mesa `configurarAssassino`: aceita `homebrew` (as cópias
  dos modelos usados). Operações novas da Diretora: `apavoroHomebrew` e
  `intentoUnicoHomebrew`.

## Ficha de Conhecimento Homebrew de Vampiro — v9.27

- `salvar_homebrew`: o grupo `estrutural` de `vampiro` aceita
  `conhecimento`.
- O motor do servidor mantém as cópias em `vampiro.homebrew.fichas`.

## Perfil e Ocupação Homebrew de Ordem II — v9.21

- `salvar_homebrew`: o grupo `estrutural` de `ordem2` aceita `perfil` e
  `ocupacao` (a coluna `ocupacao` serve a Goblins e a Ordem II).
- O motor do servidor mantém as cópias em `ordem2.homebrew`.

## Clã, Predador, Disciplina e Vantagem Homebrew de Vampiro — v9.20

- `salvar_homebrew`: o grupo `estrutural` de `vampiro` aceita `cla`,
  `predador`, `disciplina` e `vantagem` (Vantagem e Defeito; o tipo está
  em `modelo.def.tipo`).
- O motor do servidor mantém as cópias em `vampiro.homebrew`.

## Papel, Motivação, Mazela e Fardo Homebrew de Oblívio — v9.19

- `salvar_homebrew`: o grupo `estrutural` de `oblivio` aceita `papel`,
  `motivacao`, `mazela` e `fardo`.
- O motor do servidor mantém as cópias em `oblivio.homebrew`.

## Arquétipo e Estilo Homebrew de BRUTAL — v9.18

- `salvar_homebrew`: o grupo `estrutural` de `brutal` aceita `arquetipo` e
  `estilo`.
- A mesa de BRUTAL (`salvar_brutal` e a sincronia do elenco) guarda as
  cópias em `estado.homebrew`.

## Ocupação e Descritor Homebrew de Malditos Goblins — v9.17

- `salvar_homebrew`: o grupo `estrutural` de `goblins` aceita `ocupacao` e
  `descritor`; em outros sistemas, `dados_invalidos` (`detalhe: subtipo`).
- O motor do servidor mantém as cópias em `goblins.homebrew`.

## Classe Homebrew de Tormenta20 — v9.12

- `salvar_homebrew`: o grupo `estrutural` de Tormenta20 aceita também
  `classe`. A coluna `classe` serve a Ordem e a T20 (`modelo.sistema`).
- O motor do servidor mantém as cópias em `tormenta20.homebrew.classes`.

## Origem e Divindade Homebrew de Tormenta20 — v9.11

- `salvar_homebrew`: o grupo `estrutural` de Tormenta20 aceita `raca`,
  `origem` e `divindade`. `divindade` em outro sistema é `dados_invalidos`
  (`detalhe: subtipo`).
- `listar_homebrew` aceita `tipos: ["origem", "divindade"]` (a coluna
  `origem` serve a Ordem e a T20; o sistema está em `modelo.sistema`).
- O motor do servidor mantém as cópias em `tormenta20.homebrew.origens` e
  `tormenta20.homebrew.deuses`.

## Raça Homebrew de Tormenta20 — v9.10

- `salvar_homebrew`: o grupo `estrutural` de Tormenta20 aceita `raca`.
  Outros subtipos estruturais de T20 continuam `dados_invalidos`
  (`detalhe: subtipo`).
- `listar_homebrew` aceita `tipos: ["raca"]`.
- O motor do servidor (`RAMATormenta20.normalizar`, usado pela Mesa)
  mantém a cópia da raça em `tormenta20.homebrew.racas`.

## Origem e Trilha Homebrew de Ordem — v9.9

- `salvar_homebrew`: o grupo `estrutural` de Ordem aceita também `origem`
  e `trilha`. Em outros sistemas, continua `dados_invalidos`
  (`detalhe: subtipo`).
- `listar_homebrew` aceita `tipos: ["origem", "trilha"]`.

## Elemento e Classe Homebrew de Ordem — v9.8

- `salvar_homebrew`: `modelo.grupo` igual a `estrutural` só para os
  subtipos que o sistema usa de verdade (Ordem: `classe`, `elemento`).
  Outros sistemas respondem `dados_invalidos` (`detalhe: subtipo`).
- `listar_homebrew` aceita `tipos: ["classe", "elemento"]`.
- O resumo de criatura traz `nomesDeElementos` para os elementos Homebrew.

## Homebrew por sistema — v9.7

- `salvar_homebrew`: um registro com `modelo` (`{ versao, sistema, grupo:
  item|habilidade, subtipo, def }`) passa a ser conferido. O sistema precisa
  existir em `SISTEMAS_DO_RAMA`, o subtipo precisa ser `[a-z0-9]{1,30}`,
  `def` precisa ser um objeto, e `dados.sistema` precisa ser igual a
  `modelo.sistema`. Senão, a resposta é `dados_invalidos` com `detalhe`.
- A coluna `tipo` fica restrita ao que o sistema aceita: Ordem e Universal
  usam `item`, `arma`, `armadura`, `mochila`, `habilidade` ou `ritual`; os
  outros sistemas usam `item` ou `habilidade`.
- Registro sem `modelo`: como antes.
- Pacotes: um registro com `modelo` só entra em pacote do próprio sistema,
  e Universal entra em qualquer um (`incompativel` com o motivo). As rotas
  não mudaram.

## Pacotes de Homebrew — v9.6

Rotas de `HomebrewPacotes.gs`. Todas exigem sessão. Detalhes em
`docs/HOMEBREW-PACOTES.md`.

- `listar_pacotes {escopo: meus|publicos}`: leve (sem capa, sem conteúdo).
  `publicos` traz só os públicos e prontos de outras contas.
- `ler_pacote {pacoteId, codigo?}` / `abrir_pacote_codigo {codigo}`:
  metadados, descrição e entradas (`id, tipo, nome, dados, temImagem,
  importada` e, para o dono, `origemExiste, origemMudou, copiadoEm`). Privado
  sem o dono nem um código válido responde `nao_encontrado`; código inválido,
  revogado ou trocado, `codigo_invalido`.
- `ler_capas_pacotes {pacoteIds ≤ 24, codigo?}` → `{ dados: { id: dataURL } }`,
  só das que a conta alcança.
- `salvar_pacote {pacoteId?, rev, opId, dados: {sistema, nome, descricao,
  visibilidade}, conteudo?: {manter, adicionar, atualizar}, capa?: {acao:
  trocar, imagem} | {acao: remover}}`. O conteúdo são **ids**: o servidor lê
  as criações do dono. Erros: `conflito` (rev), `repetida` (o mesmo opId),
  `incompativel` (com `itens[{id, nome, motivo}]`), `limite`, `dados_grandes`,
  `nao_encontrado` (pacote ou criação de outra conta), `dados_invalidos`.
- `codigo_pacote {pacoteId, tipo: gerar|revogar}`: só o dono. `gerar`
  devolve `dados.codigo` uma única vez.
- `excluir_pacote {pacoteId}`: só o dono. A partir da resposta, ou de a execução cair depois da primeira gravação, o
  pacote não existe para mais ninguém: nenhuma leitura, código, capa, importação ou gravação o encontra. Repetir termina o
  que faltar sair (`repetida: true` se só restavam sobras). `salvar_pacote` com o `opId` que criou um pacote já excluído:
  `nao_encontrado` com `detalhe: "pacote_excluido"`.
- `importar_pacote {pacoteId, codigo?, rev, opId, entradas ≤ 40}` →
  `{ copiados, existentes, falhas }`. `pacote_mudou` (com `rev`) quando a
  prévia ficou velha. O mesmo opId devolve as mesmas cópias, sem duplicar.

## Ordem Paranormal · Ramificação (planos de evolução) — v9.5

- `ler_planos_evolucao {personagemId}` → `{ ok, rev, dados: { rev, formato,
  planos, limite, atualizadoEm } }`. Só o **dono** da ficha (`exigeDono`):
  Mestre, Editor e Leitor recebem `sem_permissao`; quem não alcança a ficha,
  `nao_encontrado`. Leitura idempotente.
- `salvar_planos_evolucao {personagemId, rev, opId, dados: { formato, planos }}`
  → `{ ok, rev, dados }`. Só o dono. `rev` velha: `conflito` (com `dados`
  atuais); o mesmo `opId`: `repetida`, sem gravar de novo (gravação
  repetível); mais de 8 planos: `limite`; maior que uma célula:
  `dados_grandes`; forma errada (id repetido, planos que não são lista,
  sem opId): `dados_invalidos`; sem a aba: `instalacao_incompleta`. Campos
  desconhecidos e chaves de vaga inválidas são descartados. **Não grava a
  ficha nem muda a revisão dela.**
- `excluir_personagem` apaga também os planos da ficha.
- A ativação e os recibos da aplicação automática ficam DENTRO da ficha
  (`ordem.ramificacao`) e sobem com `salvar_personagem`, como sempre.

## Suplementos — v6.1

- `salvar_campanha { dados: { suplementos: { sistema, ids } } }` — só o mestre.
  `ids` lista (vazia = só o livro básico) ou `null` (volta ao padrão: todos).
  Muda só o sistema pedido. Sistema sem suplementos: `dados_invalidos`.
- `ler_campanha` e `listar_campanhas` trazem `suplementos` (mapa por sistema).
- `salvar_hexatombe`, `lancar_hexatombe`, `salvar_hacking`, `salvar_perigos` e
  `sincronia_operar` recusam com `suplemento_desligado` quando a campanha não
  permite o suplemento dono da ferramenta (desligar a mecânica com
  `estado.ativo: false` continua aceito). As leituras não mudam.

## Ordem Paranormal RPG II · regras unificadas — v9.4

- `ordem2_operar {configurar}`: só `ambientacao` (e `migracaoVista`); `perfil`
  de uma aba antiga é ignorado. `conflitoAlpha`: sempre recusado.
- `ordem2_operar {dano}` aceita `ator` (participante que causou), para as
  isenções da cena.
- `ler_ordem2`: estado/vista com `regras`, `versaoRegras`, `ambientacao` e
  `migracao` (sem `perfil`); `personagens[].resumo` com `ambientacao` (sem
  `perfilRegras`).
- `salvar_personagem`: toda ficha de Ordem II passa por `RAMAOrdem2.normalizar`
  (migração gravada no fluxo normal).

## Ordem Paranormal RPG II · progressão — v9.3

- `subirNivel {personagem, nivelAntes?}` — só no modo "por marcos" da mesa
  (o campo `local` deixou de valer); `nivelAntes` diferente do atual: recusa.
- `escolherMelhoria`, `aprovarHabilidade`, `cancelarSubida` aceitam `pendente`
  (id do marco) e recusam marco trocado; com proposta aguardando, quem joga não
  escolhe outra. Habilidade personalizada exige `nome` e `texto`.
- `definirNivel` e `desfazerEvolucao` recusam com marco pendente.
- `personagens[].resumo.evolucao` ganha `pendente.id`, `pendente.nivelAntes` e
  `desfazivel` (o registro que dá para desfazer agora).
- `salvar_personagem` (Codigo.gs): numa campanha de Ordem II, `ordem2.nivel`,
  `ordem2.evolucao` e as habilidades com `origemEvolucao` ficam os gravados.

## Ordem Paranormal RPG II · evolução e paranormal — v9.2

Mesmas rotas (`ler_ordem2`, `ordem2_operar` com `opId`); novos tipos de
`operacao`, todos "Experimental — regra do R.A.M.A.":

- Evolução — Mestre: `evolucaoConfigurar {config: {modo: livre|marcos,
  pvPorEscolha, pdPorEscolha, teto}}` (com `rev`), `definirNivel {personagem,
  nivel, nota?}` (livre), `subirNivel {personagem}` (marcos; sem ficha de
  campanha, `local: true`), `aprovarHabilidade {personagem, aprovar?}`,
  `cancelarSubida {personagem}`, `desfazerEvolucao {personagem, registro}`
  (recusa com a lista de `dependentes` quando um registro posterior depende
  deste). Personagem: `escolherMelhoria {escolha: {tipo: atributo|pericia|pv|pd|
  habilidade, chave?, habilidade?}}` (habilidade fica como proposta até o
  Mestre aprovar), `nex {valor}` (só anotação).
- Paranormal — Mestre: `paranormalConfigurar {config: {ativo, atributo, pericia,
  dts, custos, forcar: {permitido, pv, passos, alternativa}}}` (com `rev`),
  `ritualSalvar {ritual}` / `ritualRemover {id}` (biblioteca; `versao` sobe),
  `ritualEnsinar {ritual, para: [pids]}` (cópia na ficha),
  `efeitoRitualEncerrar {personagem, efeito, como?: "finalizar"}`,
  `pendenteRitual {id, resposta}`. Personagem: `conjurar {ritual, alvos?,
  forcar?: {dado}, confirmar?}` — sem `confirmar` devolve só
  `resultado.previa` (ação, teste, DT, custo, alvo, problemas); elaborado
  começa `emAndamento` —, `ritualEtapa {etapa, confirmar?, forcar?}` (ordem
  conferida; a última etapa executa), `ritualInterromper {descartar?}`.
- Custos cobrados uma vez na confirmação (também na falha); o mesmo `opId` não
  cobra de novo. Recusas: módulo desligado, entrada de procedimento/consulta,
  PD/PV insuficientes, componente faltando, fora de ordem.
- `ler_ordem2`: o jogador recebe `vista.paranormal` sem a biblioteca (só as
  próprias pendências e o histórico recente); `personagens[].resumo` ganha
  `evolucao` (pendente, últimos registros) e `paranormal` (rituais, em
  andamento, ativos).

## Ordem Paranormal RPG II · procedimentos de cena — v9.1

Mesmas duas rotas; novos tipos de `operacao` (registrados por
`js/ordem2/procedimentos.js` na porta `RAMAOrdem2Mesa.aplicar`).

- `ler_ordem2` — o Mestre recebe também `documentos` (`[{ id, nome, visiveis }]`, os
  documentos da campanha e as contas que já veem cada um) e, em cada personagem,
  `dono` (a conta). O `estado` do Mestre vem inteiro; o do jogador (`vista`) ganha
  `proc`: desafios visíveis sem segredo (senha, resposta, ordem) nem config oculta,
  pistas do grupo, posse e cargas das ferramentas, o compêndio **só** se um dos
  personagens dele o carrega ou tem permissão, tabelas ativas, perseguição,
  esconderijo (dados próprios; dos outros, a contagem). Uma pista descoberta leva
  `documento: { id, nome }` **só** quando a conta que pede pode ver o documento.
- Operações do Mestre: `configurarCena`, `revelarPista {ponto, pista | texto, para:
  [pids] | "grupo", compartilhar?, documentoId?, contas?}`, `concederPista
  {solicitacao, ponto?, pista? | texto}`, `compartilharDocumento {ponto, pista,
  para: [pids], documentoId, contas}`, `desafioMestre {id, acao: anunciar|resolver|reabrir|danificar|ajustar|
  aceitarResposta|criar|remover}`, `ferramentaPosse`,
  `tabela {id, acao: criar|ativar|suspender|isentar}`, `encerrarRodada
  {rodada}`, `encontro {acao: iniciar|etapa|ondas|ondaAgora|bloqueio|encerrar}`,
  `adicionarAmeaca {ameaca | ficha, quantidade, rd?}`, `adicionarObjeto`,
  `efeitoEmGrupo {efeito, alvos?, abrigo?}`, `acaoEspecial {ator, especial,
  alvo?, esquivou?, concluir?}`, `perseguicao {acao: iniciar|encerrar}`,
  `desempatePerseguicao`, `esconderijo {acao: iniciar|criaturas|chegou|encerrar}`.
- Ferramentas montadas pelo Mestre: `preparadoSalvar {que: "efeito" |
  "encontro", dado}` e `preparadoRemover {que, id}` guardam em `proc.preparados`;
  `efeitoEmGrupo` aceita o `id` de um efeito guardado (e aí exige `alvos`) e
  `encontro {acao: "iniciar", preparado: id}` começa um encontro guardado (exige
  combate aberto e nenhum encontro em andamento). `preparadoSalvar`,
  `preparadoRemover` e `encontro` aceitam `de`, o estado que a tela via: se outra
  tela mudou antes, `conflito` e nada muda. O jogador não recebe `preparados`.
- Desafio `resposta` (`desafioMestre {acao: criar, tipo: "resposta", …}`): quem
  joga manda `desafioAgir {id, acao: "responder", quem, texto | escolhas}`. A vista
  leva pergunta, modo, opções, limite e erros; nunca a resposta nem o dano por erro.
- Operações de personagem (o dono de `quem`, ou o Mestre): `desafioAgir {id,
  acao, quem, …}`, `usarFerramenta {quem, ferramenta, ponto | area}`,
  `passarFerramenta`, `laboratorio {id, acao: rolar|rerrolar|concluir}`,
  `compendium {acao: permitir|marcar}`, `perseguir {quem, acao:
  avancar|carregar|recuperar|sacrificio|outra, folego?, esforco?, pericia?,
  alvo?}`, `esconder {quem, acao: inicial|esconderSe|distrair|chamarAtencao|
  chamativa|sopro|parar}`, `usarRecurso`.
- `encerrarRodada` e `proximaRodada` aceitam `rodada`: se não for a atual,
  `dados_invalidos` ("já foi encerrada") — além do `opId` repetido, que devolve
  `repetida`. Sobrecarga, afogamento, sustentar, ondas e dano de perseguição não
  aplicam duas vezes.
- `configurarFases {preset: "tres" | "quatro"}` remapeia as declarações da
  rodada para a fase equivalente sem perder nem repetir ação.
- Documento de uma pista: `ponto` aceita `documentoId` em cada pista e recusa o
  que não é da campanha. Revelar **não** dá acesso. Com `compartilhar: true`,
  `documentoId` e `contas` (as que a tela mostrou), o servidor acrescenta essas contas
  ao `visiveisJson` do documento, na mesma gravação; se as contas não são mais as de
  quem recebe a pista, ou o documento mudou, `conflito` e nada muda.
- Retiradas em 27/12/2026: `carregarCena`, `descarregarCena`, `flag`, `anexo`, `item`,
  `passarItem` e as dos roteiros prontos. Uma página antiga recebe recusa.
- `respostaDaFechadura` (motor) passou a dizer onde está a senha (o exemplo do
  livro: 3-5-2 × 4-5-1 → baixo, exato, alto); a v9.0 respondia ao contrário.

## Ordem Paranormal RPG II — v9.0

Só numa campanha de Ordem II (ferramenta `mesaOrdem2`; de outro sistema:
`outro_sistema`). Espectador: `sem_permissao`.

- `ler_ordem2 { campanhaId }` — membro. O Mestre recebe `{ mestre: true, rev,
  estado, personagens, pode }`; o jogador, `{ mestre: false, rev, vista,
  personagens, pode }` — a vista não tem nota privada, descrição contextual, DT
  nem pistas não descobertas (só as perícias listadas de cada ponto), nem NPCs
  ocultos; NPCs aparecem só com a situação (de pé, ferido, caído, fora).
  `pode` são os personagens da campanha que a conta conduz. `paradas`: os
  pedidos com relação que pararam no meio nesta missão, prontos para mandar de
  novo; o jogador só recebe os dos personagens que conduz. Os de item,
  preparado, cura por teste e ritual vêm de qualquer missão, com `nome`, `para`
  e `retomar` (o `opId` do uso): com `retomar`, o pedido só termina aquele uso;
  se já terminou, volta `repetida`; se não existe ou o pedido é outro, é
  recusado, sem usar nada.
- `ordem2_operar { campanhaId, opId, operacao, rev? }` — TODA ação (testes,
  escolhas pós-rolagem, habilidades, ajuda, relações, investigação, combate,
  dano, cura, pavor, condições, correções, configuração). `operacao.tipo` é uma
  de `RAMAOrdem2Mesa.OPS_DO_MESTRE` (só o Mestre) ou `OPS_DO_PERSONAGEM` (o
  dono do personagem `quem`, ou o Mestre). Os dados são rolados no servidor e
  entram em `CAMPANHA_ROLAGENS` (tipo `ordem2`; id derivado do opId). A segunda
  chegada do mesmo `opId` responde `{ ok: true, repetida: true }` sem aplicar
  nada — nem custo, nem dano; a de uma ação que parou no meio a termina.
  `encerrarCombate` e `novaCena` aceitam `combate` (o id do que a tela mostrava,
  `daqui`): já é outro, `conflito`
  (“Uma ação da mesa em várias partes”). `novaMissao`, `novaCena`,
  `iniciarCombate`, `aplicarFase`, `configurarCena`, `ritualSalvar` e
  `ritualRemover` aceitam `de`, o ponto de onde a tela partia
  (`RAMAOrdem2Mesa.daqui`): a mesa já em outro, `conflito`. `configurar`, `ponto`, `removerPonto` e
  `configurarFases` aceitam `rev` (estado velho: `conflito`, com os dados
  atuais). Resposta: `{ ok, rev, dados (como ler_ordem2), resultado: { eventos,
  tocadas, resultado } }`; recusa da regra: `dados_invalidos` com `motivo`.

## Tormenta20 — v8.0

Rotas de `Tormenta20.gs`; só respondem numa campanha de Tormenta20
(ferramenta `mesaT20`, senão `outro_sistema`).

- `ler_tormenta20 { campanhaId }` — membro (espectador: `sem_permissao`). O
  mestre recebe `{ mestre: true, rev, estado, personagens }`; quem joga,
  `{ mestre: false, rev, vista, personagens }` (`RAMATormenta20Mesa.vistaDosJogadores`:
  ameaças ocultas somem; PV das ameaças viram estado aparente; sem notas do
  mestre, tesouros não distribuídos e registro privado).
- `salvar_tormenta20 { campanhaId, rev, opId, estado }` — só o mestre. `rev`
  velha: `conflito` (com o estado atual). O servidor preserva as distribuições
  e os desafios e tesouros já distribuídos contra um estado vindo do cliente.
- `tormenta20_operar { campanhaId, opId, operacao }` — operações que mudam
  fichas (e a mesa), roladas e aplicadas aqui, uma vez por `opId` (repetir
  devolve `repetida`; o `opId` fica na mesa e em cada ficha tocada; a que parou
  no meio: “Uma ação da mesa em várias partes”).
  Do mestre: `recompensa` (XP, tibares e itens por ficha), `dano`, `curar`,
  `condicao`, `descanso`, `fimDeCena`, `ataqueAmeaca` (ataque de uma ameaça
  contra a Defesa da ficha), `sangramento`, `manobraDeAmeaca`. De quem conduz
  o personagem (`operacao.quem`): `iniciativa`, `atacarAmeaca` (confere e gasta
  a munição), `magiaAmeaca` (cobra PM, rola dano e resistências das ameaças),
  `manobraContraAmeaca`. Recusas: `sem_permissao`, `nao_encontrado`,
  `dados_invalidos` com `motivo`. Rolagens vão para `CAMPANHA_ROLAGENS`.

## BRUTAL — v7.0

Rotas de `Brutal.gs`; só respondem numa campanha de BRUTAL
(`exigirFerramenta('diretora')`, senão `outro_sistema`).

- `ler_brutal { campanhaId }` — membro (espectador: `sem_permissao`). A
  Diretora (mestre) recebe `{ mestre: true, rev, estado, personagens, pode }`;
  a jogadora, `{ mestre: false, rev, vista, personagens, pode }`
  (`RAMABrutalMesa.vista`: sem Pontos de Horror, ficha do Assassino, meta da
  Fuga, Testes de Susto restantes, decisões e registro privado; a meta só para
  a Nerd que a descobriu). `pode`: as Sobreviventes que a conta conduz.
- `brutal_operar { campanhaId, opId, operacao, rev? }` — toda mudança do
  Thriller. `operacao.tipo` da Diretora (configurar o Assassino e as lacunas,
  cenas, sessão, PT, ajustes, marcadores, testes pedidos, Encontro, ações do
  Assassino…) exige mestre; o das Sobreviventes (`teste`, `confirmarTeste`,
  `repetirSusto`, `acaoEncontro`, `habilidade`, `vantagem`, `apego`, `recurso`,
  `dadoManual`, `usarPlanejarFuga`, `preferencia`) exige ser a dona da ficha (ou
  a Diretora). O motor valida cena, vez, custos e recargas: recusa é
  `dados_invalidos` com `motivo`. Os dados são rolados aqui e gravados em
  `CAMPANHA_ROLAGENS`. `opId` repetido devolve `repetida` com o estado atual;
  `rev` velha numa configuração devolve `conflito`. `marcador`, `passarVez`,
  `novaSessao`, `encerrarEncontro` e `escapar` aceitam `de` (o valor, de quem é
  a vez, a sessão, o Encontro que a tela mostrava, `RAMABrutalMesa.qualEncontro`):
  já é outro, `conflito`. Resposta:
  `{ rev, dados: (como ler_brutal), resultado: { eventos, pendente, rolagens, faltam } }`
  (eventos privados só para a Diretora). Revelar o Desejo Obscuro grava também
  a ficha, depois da mesa. Se ela não recebeu a marca, `dados.fichasPendentes`
  traz os ids (aqui e em `ler_brutal`, só das fichas que a conta conduz; ausente
  quando não falta nada): qualquer `ler_brutal`, ação ou repetição completa.

## Malditos Goblins — v6.0

Rotas de `Goblins.gs`; só respondem numa campanha de Malditos Goblins
(ferramenta `covil`; em outra campanha, `outro_sistema`).

- `ler_goblins { campanhaId }` — membro (espectador: `sem_permissao`). O mestre
  recebe `{ mestre: true, rev, estado }`; quem joga, `{ mestre: false, rev, vista }`
  (`RAMAGoblinsMesa.vistaDosJogadores`: sem notas, registro privado,
  participantes, sorteios e masmorras ocultos). Os dois recebem `personagens`
  (`id`, `nome`, `meu`, `resumo` — a projeção calculada no servidor).
- `salvar_goblins { campanhaId, rev, opId, estado }` — só o mestre. `opId`
  repetido devolve `repetida`; rev velha, `conflito` com os dados atuais. Goblins
  de jogador de fora da campanha saem do combate.
- `goblins_operar { campanhaId, opId, operacao }` — aplicado com o motor em
  todas as fichas que a operação toca; o opId fica em cada ficha e no Covil. A
  que parou no meio: “Uma ação da mesa em várias partes”.
  - do mestre: `momentos { momentos: [{ tipo: novoDia|iniciarBatalha|fimDaBatalha|fimDoTurno, descansou, personagemId }] }`,
    `dano { personagem, acertos, distancia, fogo, armaDeFogo, etereo, automatico, esquiva, protecaoId, sorteId, paraParceiro, fonte }`,
    `curar { personagem, valor }`, `efeito { personagens, efeito }`, `medo { personagens, valor, fonte }`,
    `progressao { personagem, oponente }` (rola no servidor), `explodir { personagem, causa }`, `regras { regras }`.
  - de quem joga (precisa agir pelo goblin na mesa: dono ou mestre):
    `gritoDeGuerra { quem }` (aliados: os outros goblins da campanha),
    `humilhacao { quem, aliados: [1] }`,
    `conjurar { quem, magia, fonte, condutorId, ciranda, dificuldade, implacavel, aliados, inimigos }`,
    `atacarInimigo { quem, alvo, pedido: { armaId, modo, dificuldade, furtivo, brutal, tiroCerteiro, duasArmas, cacunda, giratorio }, alvoBloqueia }`.
    Rolados no servidor e gravados em `CAMPANHA_ROLAGENS` (`tipo: "goblins"`,
    `marcas` com `explosao`).
- `ler_campanha` traz a ferramenta `covil`; `sincronizar_campanha` tem a parte
  `goblins`.

## Vampiro: A Máscara — v5.0

Rotas de `Vampiro.gs`; só respondem numa campanha de Vampiro (as outras
recebem `outro_sistema`). Ver [VAMPIRO.md](VAMPIRO.md).

- `ler_vampiro { campanhaId }` — membro da campanha (espectador:
  `sem_permissao`). O Narrador recebe `{ mestre: true, rev, estado }`, a crônica
  inteira; o jogador, `{ mestre: false, rev, vista }` —
  `RAMAVampiroCronica.vistaDosJogadores`, calculada no servidor: sem PNs ocultos,
  sem notas privadas, sem relações privadas ou que toquem um PN oculto, sem o
  registro privado. Os dois recebem `personagens: [{ id, nome }]` (as fichas de
  Vampiro da campanha, pela projeção).
- `salvar_vampiro { campanhaId, rev, opId, estado }` — só o Narrador. `opId`
  repetido devolve `repetida: true`; `rev` diferente, `conflito` com a crônica
  atual. A coterie só aceita personagens desta campanha. Sem a aba:
  `instalacao_incompleta` (`CAMPANHA_VAMPIRO`).
- `vampiro_operar { campanhaId, opId, operacao }` — o que toca fichas, aplicado
  pela cópia do motor e gravado ficha a ficha com o `opId` em cada uma
  (repetir não aplica de novo):
  - do Narrador: `momentos` (`inicioDaSessao`, `fimDaSessao` com
    `ambicao: { id: bool }` e `xp`, `novaNoite`, `novaCena`, `fimDaCena`,
    `fimDoTurno`, `checagem` de um personagem) em todas as fichas de Vampiro da
    campanha, com o dado do servidor; `xp { personagens, valor, motivo }`;
    `maculas { persona, valor, motivo, convicao? }`; `dano { persona, trilha,
    tipoDeDano, valor, fonte, naoDividir? }`; `pilar { persona, pilar, evento }`;
    `diablerie { quem, vitima }`;
  - de quem joga: `alimentarDeVampiro { quem, doador, fome }` e
    `diretoDaFonte { quem, doador, disciplina }` — quem pede precisa poder editar
    as DUAS fichas (ou ser o Narrador). A outra ficha só recebe o efeito da
    regra; nada dela volta além dos eventos.
- `ler_campanha` traz a ferramenta `cronica` numa campanha de Vampiro e, depois
  de uma troca de sistema, entre as `guardadas` (se houver crônica gravada);
  `sincronizar_campanha` tem a parte `vampiro`.
- Rolagem (`registrar_rolagem`): o resultado pode levar `marcas` — uma por
  face, `"fome"` nos dados de Fome; o histórico mostra "de Fome: …".
- Rolagem repetida ou longa: o resultado também pode levar `repeticoes` (os
  valores, na ordem), `rodadas` (`[{ valor, sucesso?, dados: [{ texto,
  rolagens, marcas?, eleito?, sucessos?, fate? }] }]`), `vereditos` (uma letra
  por posição de `repeticoes`: `s` passou, `f` falhou, `-` sem comparação; só
  existe quando houve comparação e vai mesmo com a conta resumida), `fate`,
  `sucesso` e `resumida` (a conta não coube inteira). São opcionais, guardados
  como vieram; registros anteriores não os têm.

## A plataforma e os sistemas — v4.0

Ver [SISTEMAS.md](SISTEMAS.md). As ações de um sistema vêm do arquivo dele
(`Ordem.gs`, `Oblivio.gs`) pelo registro em `Sistemas.gs`; sem o arquivo, elas
respondem `acao_desconhecida`.

- `criar_campanha { dados: { nome, sistema, descricao?, visibilidade? } }` —
  `sistema` é obrigatório e precisa ser um do registro (`ordem`, `oblivio`,
  `universal`; maiúsculas não importam). Sem ele, ou desconhecido:
  `dados_invalidos` com `campo: "sistema"`. Resposta: `{ id, sistema }`.
- `salvar_campanha { campanhaId, rev, dados: { sistema? … } }` — só o mestre.
  `sistema` troca o sistema da campanha: desconhecido → `dados_invalidos`. Não
  converte fichas, não desvincula ninguém e não apaga nada; ao trocar, marca
  `campanha`, `personagens` e `combates`. Toda gravação de uma campanha antiga
  (sem `sistema`) escreve o sistema da regra de compatibilidade. A resposta traz
  `dados.sistema` — um servidor anterior à v4.0 não o traz, e o site avisa que
  nada mudou.
- `ler_campanha` devolve `sistema`, `sistemaHerdado` (o sistema veio da regra
  das campanhas antigas), cada ferramenta e mecânica do sistema atual pela chave
  (ferramenta: `true`; mecânica opcional: ligada ou não — `combate`,
  `condicoes`, `sincronia`, `hexatombe`, `hacking`, `perigos` em Ordem;
  `oblivio` em Oblívio; `combate` em Universal) e `guardadas`: as ferramentas de
  outro sistema com estado gravado (suspensas, intactas). As chaves de outro
  sistema não vêm.
- `listar_campanhas` devolve `sistema` em cada campanha.
- **`outro_sistema`** (erro novo): uma ferramenta de um sistema numa campanha de
  outro — `ler_/salvar_hexatombe`, `lancar_hexatombe`, `ler_/salvar_hacking`,
  `ler_/salvar_perigos`, `sincronia_operar` (fora de Ordem), `ler_/salvar_oblivio`,
  `oblivio_operar` (fora de Oblívio), `salvar_combate` e `atualizar_combate` (em
  Oblívio). Vem com `sistema` (o da campanha) e `ferramenta`. `listar_combates`
  continua respondendo: os combates de antes ficam legíveis.
- `listar_personagens_campanha`: `tipoFicha` é o sistema que a projeção guardou
  (vazio numa ficha ilegível — nenhum sistema suposto); o resto do cartão é do
  módulo do sistema da ficha. Um sistema desconhecido, ou sem o arquivo, sai só
  com a identificação.
- `ajustar_personagem`: `status` e `atributo` são do núcleo; `recurso` é de
  Ordem e só vale numa ficha de Ordem com o bloco.

## Feedback — v2.50

Uma ação nova, em arquivo novo (`backend/Feedback.gs`), anunciada ao núcleo por
`rotasDoFeedback()` — o mesmo contrato do `Campanhas.gs`: sem o arquivo, a ação
responde `acao_desconhecida`.

#### `solicitar_acesso` (v6.6, pública)

```jsonc
{ acao: "solicitar_acesso", operacaoId: "op-…",   // sem token
  dados: { nome: "…",       // nome de exibição, 1 a 80 depois de aparar
           usuario: "…",    // as regras de criarUsuario: aparado, minúsculas, /^[a-z0-9._-]{3,40}$/, ainda inexistente
           senha: "…" } }   // 8 a 200, sem controle e sem espaço nas pontas; NUNCA alterada
→ { ok: true }   // só quando o Discord confirma a mensagem criada
```

- Rota **pública e própria** (o portão não tem sessão); `enviar_feedback`
  continua exigindo sessão. Publica no webhook `RAMA_FEEDBACK_WEBHOOK` um embed
  "Solicitação de acesso — RAMA" com nome, usuário e a senha provisória como
  digitada — num bloco de código (ou, com acento grave na senha, com a
  marcação escapada, que o Discord mostra e copia sem as barras).
  `allowed_mentions: { parse: [] }`.
- Não cria conta, não abre sessão, não grava planilha. Quem administra cadastra
  com `criarUsuario(usuario, nome, senha)` no editor.
- Freio sem sessão (CacheService): por usuário pedido, 1 a cada 60 s e 3 por
  hora; para o canal, 1 a cada 5 s e 20 por hora. Falha de entrega devolve a
  reserva. O mesmo `operacaoId` já entregue responde `{ ok: true, repetido: true }`
  sem repostar.
- Erros: `acesso_invalido` (com `campo` e `motivo`: `formato`, `curta`, `longa`,
  `controle`, `espacos`, `vazio`, `longo`, `existe`), `acesso_limite`
  (`segundos`), `acesso_em_andamento`, `acesso_ocupado`, `acesso_falhou`,
  `acesso_indisponivel`. O log só leva o código HTTP — nunca senha nem webhook.

#### `enviar_feedback`

```jsonc
{ acao: "enviar_feedback", token: "...", operacaoId: "op-…",
  dados: { categoria: "sugestao" | "bug" | "outro",
           assunto: "…",            // 3 a 120 caracteres, uma linha
           descricao: "…",          // 10 a 3000
           passos: "…", esperado: "…", observado: "…",   // só num bug, opcionais (1000, 500, 500)
           versao: "2.50.0",        // fora do formato X.Y.Z vira "não informada"
           pagina: "Ficha — Inventário",                   // rótulo da interface, até 80
           identificar: false } }    // só true mostra o nome do agente
→ { ok: true }
```

- **Sessão obrigatória** (no `doPost`, como toda ação não pública). A conta é
  usada para o freio e, só com `identificar: true`, para o nome; o id, o login e
  o token nunca vão ao Discord.
- **Validação no servidor**: só as chaves acima são lidas; o resto do pedido é
  ignorado. Texto fora do limite é **recusado** (`feedback_invalido`, com
  `campo`, `motivo` e `limite`/`minimo`), nunca cortado. Controle e caracteres
  invisíveis de direção saem; quebras de linha ficam.
- **Mensagem**: um embed com cabeçalho fixo, título = assunto, descrição =
  descrição, campos Tipo, Usuário (nome ou "Anônimo"), Versão, Página e, num bug,
  só os extras preenchidos; rodapé com data e hora de Brasília; cor por
  categoria. `username` fixo e `allowed_mentions: { parse: [] }`; `@everyone`,
  `@here` e menções de pessoa, cargo e canal ganham um espaço invisível. Os
  limites somados cabem no embed do Discord (6000); se a formatação passar de
  algum teto, o envio é recusado com `motivo: "formatado"`.
- **Entrega**: `POST` em JSON para o webhook com `?wait=true`, sem seguir
  redirecionamento. Sucesso só com 200 + mensagem criada (ou 204). 429 →
  `feedback_ocupado` com `segundos`; 401/403/404 → `feedback_indisponivel`;
  outro código, resposta ilegível ou falha de rede → `feedback_falhou`.
- **Freio**: por conta, um envio a cada 30 s e 8 por hora; no canal, 60 por
  hora → `feedback_limite` com `segundos` (e `geral: true` no do canal). Um envio
  da mesma conta em andamento → `feedback_em_andamento`. CacheService, com a trava
  do script só para contar (sem ela → `ocupado`, nada enviado). Envio que falha
  não conta.
- **Repetição**: `operacaoId` (`op-…`) entregue fica lembrado por 6 h, por
  conta; a mesma operação de novo responde `{ ok: true }` sem repostar. O site
  não repete sozinho — só a pessoa, em "Tentar novamente", com o mesmo id
  enquanto o texto não mudar.
- Não entra no `lote`. Não grava nada na planilha.

## Oblívio — v3.0

- `ler_oblivio { campanhaId, personagemId? }` — membro da campanha (espectador:
  `sem_permissao`; de fora: `nao_encontrado`). Mestre (a Testemunha):
  `{ mestre: true, rev, estado }`. Jogador: `{ mestre: false, rev, vista }`
  (`RAMAOblivioMesa.vistaDosJogadores`: Ameaças só com nome, Grau, estado, casas,
  "% ferida" e número de regiões; cartas do Buraco só reveladas; registro sem o
  privado; sem `operacoes`). Sempre: `personas: [{ id, nome }]` — as fichas de
  Oblívio da campanha, pela projeção guardada. Com `personagemId` na fileira:
  `grupo: { bonus: [{ fonte, valor }] }` (Escudo Humano, calculado com as fichas à
  frente; nada da ficha delas volta).
- `salvar_oblivio { campanhaId, rev, opId, estado }` — só o mestre. `opId`
  repetido → `repetida: true`; `rev` diferente → `conflito` com o estado atual.
  Normalizado pela cópia de `js/oblivio/mesa.js`; Personas de fora da campanha
  saem da fileira e do Farol. Desde a v4.0 a mesa é do sistema da campanha:
  `estado.ativo` não liga nem desliga nada, e a coluna `ativo` só é lida pela
  regra das campanhas antigas. Fora de uma campanha de Oblívio: `outro_sistema`.
  Sem a aba:
  `instalacao_incompleta`; grande demais: `dados_grandes` (o registro cede antes).
- `oblivio_operar { campanhaId, opId, operacao }` — operações que tocam fichas.
  `operacao.tipo`:
  - `momentos` (mestre): `{ momentos: [{ tipo: fimDoTurno|fimDaRodada|inicioDaCena|
    iniciarMissao|concluirMissao|inicioDoTurno, persona?, rodada?, missao?, mortos? }] }`
    — aplicados em todas as fichas de Oblívio da campanha (as outras ficam de fora).
  - `estresse` (mestre): `{ persona, valor, regiao?, item? }`.
  - `habilidade` / `acao` (quem pode editar a Persona `quem`, ou o mestre):
    `{ quem, chave, alvos: [ids], param }` — `RAMAOblivioHabilidades.usar`/`agir`
    no servidor; alvos só da mesma campanha e de Oblívio. Recusa da regra →
    `dados_invalidos` com `motivo`.
  - `ataqueAmeaca` (idem): `{ quem, alvo, sucessos, semRegioes?, dano?, corpoACorpo?,
    mirar?, classe?, corrompido? }` — desgasta a Proteção da instância, aplica o dano
    se acertar, Toque Corrosivo em quem acertou, Sede de Sangue ao eliminar.
  - `receberAtaque` (idem): `{ quem, pendente, regiao, item? }` — resolve um acerto
    de Ameaça que a mesa registrou em `encontro.ataquesPendentes`; o valor é o da
    mesa (o pedido não informa dano); Proteção Maximizada/Elevada reduzem;
    Armadura de Espinhos vai ao registro.

  Resposta: `{ rev, dados: { eventos, acerto, gravadas, efeitoNoAlvo } }`. A
  repetição do mesmo `opId` não aplica de novo (pela mesa ou por qualquer ficha
  tocada). Fichas alteradas sobem a revisão e marcam `personagens`.
- `ler_campanha` devolve `oblivio: true` numa campanha de Oblívio (v4.0); `sincronizar_campanha` tem a
  parte `oblivio`.
- Nas listagens, uma ficha de Oblívio sai com `sistema`/`tipoFicha: "oblivio"` e,
  no painel da mesa, `oblivio` (só o Papel com "Esconder status dos jogadores").

## Arquivos Secretos 5, perigos complexos e Sincronia — v2.48

- `ler_perigos { campanhaId }` — membro da campanha (espectador:
  `sem_permissao`; de fora: `nao_encontrado`). Mestre: `{ mestre: true, rev,
  estado }`. Jogador: `{ mestre: false, rev, vista }`, montada no servidor
  (`RAMAPerigos.vistaDoJogador`): só os perigos em que um personagem dele
  participa, com objetivo, efeito, rodada, duração sorteada, DT da rodada,
  sucessos e estado de cada participante (o dele marcado `meu`) e as últimas 20
  linhas do registro que são dele ou da rodada. Sem linha gravada: `{ ativo: false,
  perigos: [] }`, `rev: 0`.
- `salvar_perigos { campanhaId, rev, opId, estado }` — só o mestre
  (`sem_permissao`). `opId` (`/^[A-Za-z0-9_-]{8,80}$/`) já aplicado devolve
  `repetida: true` sem gravar; `rev` diferente devolve `conflito` com o estado
  atual. O estado é normalizado pela cópia de `js/ordem/perigos.js` (modelo
  desconhecido sai; até 20 perigos, 12 participantes, 80 linhas de registro);
  vínculo com personagem de fora da campanha é desfeito. Sem a aba:
  `instalacao_incompleta`; grande demais: `dados_grandes`. Marca a parte
  `perigos` da mesa (e `campanha` quando liga ou desliga).
- `ler_campanha` devolve `perigos: true|false`; `sincronizar_campanha` tem a
  marca nova `perigos`.
- `sincronia_operar { campanhaId, personagemId, alvoId, tipo, valor, opId,
  recurso?, natureza? }` — Sincronia Conectiva. `personagemId` é a ficha de quem
  age: o pedido precisa vir do dono ou do mestre dela (compartilhamento não
  conta). As duas fichas são de Ordem, da mesma campanha, e **as duas** marcaram
  uma à outra em `ordem.arquivo5.transmissao.sincronia.participantes`
  (`personagemId`); senão `sem_sincronia`.
  - `tipo: "pe"`: gasta `valor` PE **do alvo** (o atual; sem atual, o máximo do
    resumo). Faltando: `sem_recursos` com `disponivel`.
  - `tipo: "redirecionar"`, `recurso: "pv"|"pe"`, `natureza: "dano"|"perda"`: quem
    age sofre o valor no lugar do alvo; o alvo só recebe o registro. SAN é sempre
    `dados_invalidos`.
  - Cada ficha guarda a operação em `sincronia.operacoes` com o `opId`: repetir
    devolve `repetida: true` sem cobrar de novo. Grava pelo mesmo caminho das
    fichas (revisão, blocos, mesa `personagens`).
  - As duas fichas precisam da regra opcional `poderesDeTransmissao` ligada
    (`ordem.opcionais`, v2.48.2); senão `sem_sincronia` com
    `detalhe: "regra_desligada"`, sem cobrar nada.
  - Erros: `dados_invalidos` (tipo, valor fora de 1–999, opId, mesmo
    personagem), `nao_encontrado`, `sem_permissao`, `sem_sincronia`,
    `sem_recursos`.
- Ficha: schema 23 (`ordem.arquivo5`, `invertido` no efeito, `selo`/`pecas`/
  `modoSkate` no item, regalia `extra`). Nenhuma outra ação nova; o resto do AS5
  vive na própria ficha.

## Compartilhamento de fichas — v2.44

Todas exigem sessão. Capacidades conferidas no servidor em cada chamada.

- `ler_personagem` (leitura) passa a responder também `capacidades`
  `{ ler, editar, copiar, gerenciar, dono }` e `acesso`
  `{ papel: "dono"|"mestre"|"editor"|"leitor", compartilhada, mestre, dono: { id, nome, usuario },
  compartilhamentos? }` — `compartilhamentos` (quantos receberam) só para o dono. `dono` e
  `mestre` continuam como antes. O Leitor recebe a ficha; gravar é outra conferência.
- `acesso_personagem { personagemId }` — leitura leve (lote): `{ rev, dados: { capacidades,
  acesso } }`, ou `nao_encontrado` quando o acesso acabou ou a ficha foi excluída. É a vigia
  da ficha aberta.
- `listar_compartilhamentos { personagemId }` — só o dono (`sem_permissao` para quem
  alcança a ficha por outra porta, `nao_encontrado` para quem não alcança).
  `{ versao, acessos: [{ userId, nome, usuario, ativo, avatarVersao, papel, criadoEm,
  viaMestre }], mestres: [userId] }`.
- `salvar_compartilhamentos { personagemId, versao, acessos: [{ userId, papel }] }` — só o
  dono; substitui a lista inteira. Recusa (`dados_invalidos`, com `motivo` `dono`,
  `repetido` ou `conta`) o próprio dono, a mesma conta duas vezes, conta inexistente ou
  inativa e papel fora de `editor`/`leitor`; até 50 contas. Versão diferente da atual →
  `conflito` com `dados: { versao, acessos }` atuais. Não toca na ficha nem na revisão dela.
  Fora do lote e da repetição automática.
- `listar_compartilhados_comigo` — leitura (lote): as fichas que outras contas
  compartilharam com a sessão, uma vez cada: `{ id, nome, classe, origem, criadoEm,
  atualizadoEm, rev, fotoVersao, sistema, papel, dono: { id, nome, usuario } }`. Sem
  ficha, sem pasta do dono e sem campanha. `disponivel: false` antes do `setupRama()`.
- `copiar_personagem { personagemId, operacaoId, pastaId? }` — quem tem a capacidade
  `copiar`. Cria a cópia na conta da sessão a partir da original lida no servidor (qualquer
  `dados` no pedido é ignorado): id e revisão novos, sem campanha, sem acessos, na
  `pastaId` só se for desta conta. Repetível com o mesmo `operacaoId` (devolve a mesma
  cópia, `repetida: true`). `avisos` quando o tema de dados não é desta conta.
- `ler_fotos` inclui as fichas compartilhadas com a sessão. `salvar_personagem`,
  `salvar_foto` e `atualizar_resumo_personagem` exigem `editar` (Leitor → `sem_permissao`);
  `registrar_rolagem`, `ajustar_personagem` e `efeito_personagem` exigem dono ou mestre.
  `excluir_personagem` apaga também os compartilhamentos da ficha.

## Temas de dados — v2.40

- `resgatar_codigo { codigo, operacaoId }` — a conta é a da sessão. `codigo` é
  normalizado no servidor (NFKC; sem espaços, hífens, pontos e sublinhados;
  maiúsculas; sobram A–Z e 0–9, de 4 a 40). `operacaoId`
  (`/^[A-Za-z0-9_-]{8,80}$/`) identifica a intenção: a MESMA operação chegando de
  novo depois de uma falha de rede devolve `{ ok: true, repetida: true, dados }` com
  a concessão já feita. Sucesso: `{ ok: true, dados: { recompensas: [{ tipo:
  "temaDados", id, nome, novo }], desbloqueios: [{ id, concedidoEm }] } }` — `novo`
  é falso para um tema que a conta já tinha (a coleção não duplica). Erros:
  `codigo_invalido`, `codigo_desativado`, `ja_resgatado` (com `dados.recompensas`),
  `muitas_tentativas` (10 códigos errados ou desativados em 15 minutos, por conta),
  `instalacao_incompleta` (abas ou `RAMA_PEPPER`). Tudo dentro da trava: pedidos
  simultâneos não concedem duas vezes. Repetível pelo navegador com o mesmo
  `operacaoId`.
- `listar_desbloqueios` — `{ temasDados: [{ id, concedidoEm }], publicos: [id] }`: os
  desbloqueios da conta da sessão e os temas públicos agora (o console administrativo vale
  sobre o catálogo). Nenhuma outra ação concede: `salvar_perfil` não conhece desbloqueios, e
  salvar ou importar uma ficha não muda a coleção.
- `criar_personagem` / `salvar_personagem` — `aparencia.dados = { id }` só fica se o
  tema é público ou a conta DONA da ficha o desbloqueou; senão sai e a resposta traz
  `avisos: ["tema_dados_indisponivel"]`. Gravar outro campo (o mestre, por
  exemplo) não tira uma escolha legítima. Um pedido de schema < 18 sem
  `aparencia.dados` mantém o que está gravado.
- `registrar_rolagem` — `dados.aparencia` (opcional) é conferida com a régua de
  `js/temas-dados.js`: `{ v: 1, tema?: { id, versao }, padrao?: { superficie,
  texto, texto2, texto3, tracoForte, tracoMedia, tracoFraca, selecao, selecaoTexto,
  paranormal, erro, aviso } }`. Tema só com id e versão do catálogo e só se a
  conta dona do personagem (ou quem rolou, sem personagem) o tem; cores só em
  `#rrggbb`. O que não confere sai — nunca recusa a rolagem. `listar_rolagens`
  devolve a aparência dentro de `resultado`, normalizada de novo na leitura.
- `ler_campanha` devolve `agora` (hora do servidor): o navegador só notifica
  rolagens recebidas depois dela.

## Arquivos Secretos 4 e Hacking — v2.38

- `ler_hacking { campanhaId }` — membro da campanha (espectador não). Mestre:
  `{ mestre: true, rev, estado }`. Jogador: `{ mestre: false, rev, vista }`, a
  vista montada no servidor (`RAMAHacking.vistaDoJogador`): a regra ligada e só
  as cenas em que um personagem dele participa, sem as notas do mestre e com os
  PS `null` quando o mestre não os mostra. Desligada: `{ ativo: false, cenas: [] }`.
- `salvar_hacking { campanhaId, rev, opId, estado }` — só o mestre. `opId`
  (`/^[A-Za-z0-9_-]{8,80}$/`) já aplicado devolve `repetida: true` sem gravar;
  `rev` diferente da atual devolve `conflito` com o estado atual. O estado é
  normalizado pela cópia de `js/ordem/hacking.js` (até 12 cenas, 6 agentes por
  cena, ≤ 2 ações por turno, PS ≤ máximo, treino conhecido); vínculo com
  personagem de fora da campanha é desfeito. Acima de 45.000 caracteres, o
  histórico cede antes de recusar (`dados_grandes`). Sem a aba:
  `instalacao_incompleta`. Marca a parte `hacking` da mesa (e `campanha` quando
  liga ou desliga).
- `ler_campanha` devolve `hacking: true|false`; `sincronizar_campanha` tem a
  marca nova `hacking`.
- Operação de combate `criatura_instancia` aceita a chave
  `procedimento:<id>` (o andamento do Exorcismo Digital: estado, participantes,
  requisitos marcados, sucessos, falhas e testes; `null` recomeça), conferida no
  servidor com a mesma régua de `js/criaturas.js`.
- Ficha: schema 17 (`ordem.arquivo4` e os campos novos do item). Nenhuma ação
  nova para a ficha.

## Estilo da interface — v2.49

Nenhuma ação nova. `salvar_perfil` aceita a preferência
`estiloInterface: "legacy" | "modern20"` — a linguagem visual do site (letra,
forma, organização), independente do tema de cores. `login`, `sessao` e
`ler_perfil` a devolvem em `preferencias`; na sessão, sem valor gravado, vale
`"legacy"` (desde a v2.49.2; antes, `"modern20"`). É remendo como as outras: salvar o estilo não toca em `tema`,
`temaAtivo`, `temas` nem `exibicaoPastas`. Valor fora da lista é recusado com
`dados_invalidos`, sem gravar nada; `null` apaga a chave (volta ao padrão).
Servidor anterior à v2.49 recusa a chave nova com `dados_invalidos`: a página
mantém a escolha neste aparelho (estado `local`) e o Perfil avisa que falta
atualizar o Apps Script. Ver docs/INTERFACE.md.

## Temas personalizáveis — v2.36

Nenhuma ação nova. `salvar_perfil` aceita, além de `tema` e `exibicaoPastas`:

- `tema: "personalizado"` — a conta usa o tema indicado em `temaAtivo`;
- `temaAtivo: "<id>"` (`/^[a-z0-9-]{1,40}$/`) — qual dos temas da conta está em uso;
- `temas: [ tema, … ]` — a lista de temas da conta, no máximo 12, ids únicos.

Cada tema é **dado estruturado** — cores em hexadecimal, transparência, tipo de
preenchimento e parâmetros de gradiente, nunca CSS:

```jsonc
{
  "v": 1,
  "id": "t-a1b2c3d4e5",            // só nos temas da conta; a cópia numa ficha não tem
  "nome": "Noite roxa",            // até 40 caracteres, sem < > nem controle
  "base": "claro" | "escuro",      // o que não foi mudado segue esta paleta
  "valores": {                     // só o que mudou; chave = propriedade do editor
    "fundo":      { "tipo": "linear", "angulo": 180, "pontos": [ { "cor": "#08080a", "alfa": 1, "pos": 0 }, { "cor": "#3a1030", "alfa": 1, "pos": 100 } ] },
    "cabecalho":  { "tipo": "radial", "forma": "elipse" | "circulo", "x": 50, "y": 50, "pontos": [ ... ] },
    "superficie": { "tipo": "cor", "cor": "#1a0a18", "alfa": 0.9 }
  }
}
```

Tipos aceitos por propriedade (as mesmas listas de `js/tema-modelo.js`, conferidas
por teste): **cor ou gradiente** (`fundo`, `superficie`, `superficie2`,
`cabecalho`, `selecao`, `botao`, `botaoHover`, `botaoComum`; gradiente de 2 a 8
pontos), **cor com transparência** (sombras e véus) e **cor sólida opaca** (texto,
bordas, mensagens, destaque). **O tema da conta é do site inteiro (v2.37):** só
aceita essas propriedades gerais. As de um sistema — os elementos e os graus de
Ordem Paranormal (`grau`, `elementoSangue`, `elementoMorte`,
`elementoConhecimento`, `elementoEnergia`, `elementoMedo`) — só ficam no tema
de uma ficha de Ordem; na lista da conta e numa ficha universal, caem fora. As
cores das barras da mesa (PV, PE, SAN, status universais) não são
personalizáveis.
O servidor confere a ESTRUTURA (lista, ids, base) e recusa com `dados_invalidos`;
dentro de um tema válido, um valor que não serve (cor com `url()`, gradiente em
cor de texto, propriedade desconhecida) é descartado e a propriedade volta à
base. As preferências juntas (depois do remendo) passam de 45 000 caracteres →
`dados_grandes`, sem gravar nada. Excluir da lista o tema ativo sem mandar outro
`tema` grava `tema: "sistema"` — a conta nunca fica num personalizado que não existe.

`login` e `sessao` devolvem em `agente.preferencias` também `temaAtivo` e
`temaPersonalizado` (o tema ativo inteiro, ou `null`), para a página pintar sem
outra viagem; a lista inteira vem só em `ler_perfil`. Cliente antigo que manda só
`{ tema: "claro" }` não apaga lista nem tema ativo.

**O tema de uma ficha** mora na própria ficha (`aparencia`, schema 16 — ver
[CHARACTER_SCHEMA.md](CHARACTER_SCHEMA.md)). `criar_personagem` e
`salvar_personagem` saneiam o bloco com as mesmas regras (inválido →
`{ v: 1, modo: "conta" }`). Uma gravação sem o campo vinda de uma versão que se
declara anterior (schema 1 a 15) mantém o bloco gravado; `duplicar_personagem`
e a exportação levam o bloco junto.

### Arquivo de tema (.json) — v2.37

Exportar e importar acontecem só no navegador (nenhuma ação nova). O arquivo é
um pacote do R.A.M.A., sem id — quem importa recebe um tema novo:

```jsonc
{ "rama": true, "tipo": "tema", "versaoTema": 1, "geradoEm": "ISO",
  "sistema": "geral" | "ordem" | "universal",   // de onde saiu (informativo)
  "dados": { "nome": "…", "base": "claro" | "escuro", "valores": { … } } }
```

Na importação (`RAMATemaModelo.importarTema`), o arquivo passa pela mesma
normalização de tudo o mais, para o contexto de destino: até 200 KB, `rama`,
`tipo: "tema"` e versão conferidos; CSS, `url()`, propriedades desconhecidas e
cores de outro sistema ficam de fora, e a prévia diz o que ficou. O tema entra no
rascunho do editor e só é gravado em Salvar (conta) ou Aplicar (ficha).

## Lista ou grade na biblioteca de Homebrew — entrega em desenvolvimento

Nenhuma ação nova. `salvar_perfil` aceita `preferencias.bibliotecaNoComputador` e `preferencias.bibliotecaNoCelular`, cada uma
`"lista"` ou `"grade"`; `login` e `sessao` as devolvem (padrão: `"lista"` e `"grade"`). `exibicaoPastasHomebrew`, da primeira versão das
pastas, continua aceita e nenhuma tela a usa. Num servidor anterior, a escolha fica no aparelho.

## Exibição das pastas — v2.35

Nenhuma ação nova. `salvar_perfil` aceita a preferência
`exibicaoPastas: "abas" | "icones"` (como a página Personagens mostra as
pastas), e `login` e `sessao` devolvem `agente.preferencias` com
`{ tema, exibicaoPastas }` — cada uma com o padrão quando não há valor gravado
(`"sistema"` e `"abas"`). O pedido continua sendo remendo: salvar a exibição
não toca no tema. Servidor anterior à v2.35 recusa a chave nova com
`dados_invalidos`; a página mantém a escolha no aparelho e avisa.

## Importação do CRIS — retirada

A ação `ler_ficha_cris` e o arquivo `Cris.gs` não existem mais: o pedido responde
`acao_desconhecida`, e o servidor não consulta o CRIS. As fichas já importadas
são personagens comuns, gravadas e lidas pelas ações de sempre; o bloco
`ordem.importacao` delas está em
[CHARACTER_SCHEMA.md](CHARACTER_SCHEMA.md#importação-do-cris--v234--schema-15).

**Para retirar de um projeto do Apps Script já publicado:**

1. Cole de novo o `Codigo.gs`.
2. Apague o arquivo `Cris.gs` do projeto (⋮ ao lado do nome → Excluir).
3. Implantar → Gerenciar implantações → editar → **Nova versão** → Implantar.

Não rode `setupRama()` por causa disso: nenhuma aba ou propriedade era do
importador. Mantenha o escopo `script.external_request` do manifesto; o
`Feedback.gs` usa a mesma permissão para o Discord.

## Arquivos Secretos 3 — v2.33

Nenhuma ação nova. `ler_hexatombe` (jogador) passa a trazer `regrasAs3`, as `obras`
das próprias equipes e só as `trocas` delas (o conteúdo de uma troca nunca chega a
outra equipe). `salvar_hexatombe` normaliza os campos novos. Na operação de
combate `criatura_instancia` com `chave: "forma"`, uma forma com `somaAtuais`
(Hora do Show) soma esses PV aos atuais ao entrar, até o máximo da forma.

## Hexatombe e Arquivos Secretos 2 — v2.30

- `ler_hexatombe { campanhaId }` — membro da campanha (espectador não). Mestre:
  `{ mestre: true, rev, estado }`; jogador: `{ mestre: false, rev, vista }`, a vista
  montada no servidor (`RAMAHexatombe.vistaDoJogador`) com os personagens dele
  nesta campanha. Com o modo desligado, a vista é `{ ativo: false }`.
- `salvar_hexatombe { campanhaId, rev, opId, estado }` — só o mestre. `opId`
  (8–80 caracteres) repetido devolve `repetida: true` sem gravar; `rev` diferente
  devolve `conflito` com o estado atual. O estado é normalizado e os vínculos com
  personagens de fora da campanha são desfeitos. Marca a parte `hexatombe` da mesa
  (e `campanha`, quando o modo liga ou desliga).
- `lancar_hexatombe { campanhaId, personagemId, operacaoId, dia, itens }` — só o
  mestre, num personagem desta campanha (de fora: `nao_encontrado`). `itens`
  (até 30): `{ lancamento: { id, tipo, valor, dia, motivo, origem, atualPv?, refazer? },
  desfazer? }`. Id já presente não lança de novo; `desfazer` marca; `refazer` tira a
  marca; `atualPv` negativo desce os PV atuais guardados. Tipos: `pvMax`, `peMax`,
  `pvMetade`, `rd`, `testes`, `dadosTestes`, `dano`, `nota`.
  **v2.31:** com `ordem.opcionais.participacaoHexatombe` desligada na ficha, nenhum
  lançamento novo entra: a resposta traz `recusados: [ids]` e
  `motivo: "participacao_desligada"` (desfazer continua valendo).
- `ler_campanha` devolve `hexatombe: true|false` (só se o modo está ligado).
- `sincronizar_campanha` tem a marca nova `hexatombe`.
- `atualizar_combate`, operação `criatura_instancia`: chave `forma` (id de
  `ordem.formas` ou `""`) troca a forma da ocorrência — PV máximos da forma, atuais
  presos no novo máximo, nunca restaurados.

## Criaturas — v2.28

- `listar_homebrew` aceita `resumo: true`: cada criatura volta só com `id`, `tipo`,
  `nome`, `visibilidade`, `meu`, datas e `resumo { sistema, natureza, categoria,
  pv, vd, nivel, elementos, tamanho, tipo }`. A ficha inteira vem por
  `ler_homebrew`, que reconfere o acesso. Sem `resumo`, a resposta é a de antes.
- `atualizar_combate` ganhou a operação `criatura_instancia`
  (`participanteId`, `chave`, `valor`) — ver a tabela abaixo.
- `ler_imagem_do_turno` devolve `retratoCatalogo` (o id do catálogo, como
  `op.criatura.zumbi-de-sangue`) quando a criatura do turno vem do catálogo e não
  tem imagem enviada; o site monta o caminho em `assets/criaturas/`. O campo só
  existe quando há o que mostrar. A criatura que não pode ter imagem enviada (veio
  do catálogo, ou foi escrita na hora) nem precisa do pedido: `listar_combates` já
  traz esse id em `ativo.retrato`, vazio se não há nenhum.
- Combates grandes vão para blocos (`CAMPANHA_COMBATES_BLOCOS`) sem mudar
  nenhuma ação: `listar_combates` e `atualizar_combate` respondem igual. Blocos
  que não conferem fazem o combate vir com `ilegivel: true` (sem participantes) e
  qualquer gravação nele responde `armazenamento_falhou` — nada é sobrescrito.
  Sem a aba (setupRama não rodado), um combate grande demais para a célula
  responde `instalacao_incompleta`.

GIFs (v2.24.1) usam as mesmas ações de foto, avatar, criatura e documento, com
`data:image/gif;base64,…`. A capa também passa a aceitar esse formato no servidor.
O cliente preserva o arquivo animado completo, com até 29.982 bytes, para caber
na saída de 40.000 caracteres. Permissões e limites do servidor permanecem iguais.

## Aliados e nomes atuais — v2.24

Sem novas ações: `aliados` e `modulos` integram os dados de `criar_personagem`,
`ler_personagem` e `salvar_personagem`, com as mesmas revisões, IDs de operação,
limites e autorizações. A configuração modular não é permissão.

Importar consulta `listar_homebrew` (criatura), `ler_homebrew` e
`ler_imagem_criatura`. Leituras individuais reconferem acesso no servidor;
criatura privada alheia permanece indisponível mesmo com ID conhecido. Salvar
a cópia usa apenas `salvar_personagem`.

`registrar_rolagem` recebe o resultado pronto, o personagem como contexto e o
nome do aliado na ação. Mantém visibilidade e o mesmo ID/resultado nas retentativas.

Combates consultam o nome atual do personagem vinculado.
Exige atualizar `Campanhas.gs` na implantação. Não altera ID, iniciativa ou revisão
do combate; o frontend recebe o nome mesmo com revisão igual. Nomes históricos
das ações não são reescritos.

Um endereço só, sempre `POST`, sempre JSON. A operação vai no campo `acao`.

```js
RAMAApi.post({ acao: "ler_personagem", personagemId: "..." })
```

O `token` é acrescentado pela camada de API — nenhuma tela o manipula.

Um segundo argumento, opcional, marca a operação como de **segundo plano**:

```js
RAMAApi.post({ acao: "listar_combates", campanhaId: "..." }, { segundoPlano: true })
```

É o que a atualização automática da campanha usa. Toda operação, de primeiro ou de
segundo plano, é anunciada quando começa e quando termina (`RAMAApi.aoOperar(fn)`,
ou o evento `rama:operacao` no `document`, com `{ fase, operacao: { acao, tipo,
segundoPlano }, ok, erro, resumo }`); é disso que vivem a barra de atividade e o selo
"Atualizando…". Ver "Carregamento e gravação" em [CAMPAIGNS.md](CAMPAIGNS.md).

## O transporte

```
POST https://script.google.com/macros/s/.../exec
Content-Type: text/plain;charset=utf-8
```

**O tipo de conteúdo é `text/plain` de propósito.** Com `application/json` o
navegador manda um `OPTIONS` de verificação antes, e o Apps Script não responde
a `OPTIONS` — a requisição morreria no preflight. O corpo continua sendo JSON;
só o cabeçalho é que finge outra coisa.

## As respostas

Sucesso:

```json
{ "ok": true, "dados": ... }
```

Com revisão (leitura e gravação de registro versionado):

```json
{ "ok": true, "rev": 14, "dados": { } }
```

Erro:

```json
{ "ok": false, "erro": "codigo" }
```

Conflito — o único erro que traz dados junto, porque quem chamou precisa deles
para conciliar:

```json
{ "ok": false, "erro": "conflito", "rev": 13, "dados": { } }
```

**Nunca** volta HTML como resposta normal. Se voltar (o Apps Script devolve uma
página de erro quando estoura), o `rede.js` reconhece pelo que é e converte em
`servidor_falhou` com o texto no console — jamais em "sua internet caiu".

---

## Códigos de erro

| Código             | O que aconteceu                                      |
|--------------------|------------------------------------------------------|
| `sem_configuracao` | `API_URL` não preenchida no `config.js` (só local)   |
| `sem_conexao`      | a requisição não saiu deste aparelho (só local)      |
| `prazo`            | o servidor não respondeu a tempo (só local)          |
| `servidor_falhou`  | resposta inesperada, sem JSON                        |
| `acao_desconhecida`| o campo `acao` não existe                            |
| `dados_invalidos`  | o corpo não passou na validação                      |
| `dados_grandes`    | um campo de célula única (imagem, nota do mestre, homebrew, combate) passou do limite seguro da célula. Numa **ficha** só aparece com servidor anterior à v2.15 |
| `ficha_grande_demais` | a ficha inteira passou do limite operacional (`LIMITE_TOTAL_FICHA`); vem com `tamanho` e `limite`. Nada é gravado |
| `ficha_ilegivel`   | o conteúdo guardado da ficha não se montou; vem com `motivo`. Nada é gravado, nunca volta ficha vazia. Numa ação da mesa, o `motivo` é uma frase com o nome da ficha |
| `marca_pendente`   | a ficha ia deixar a campanha de BRUTAL devendo uma marca (o Desejo Obscuro já revelado na mesa), e não foi possível gravá-la nela. Vem com `motivo`; nada muda, e ela continua na campanha. De `vincular_personagem`, `salvar_personagem` (trocando a campanha), `salvar_participantes` e `excluir_campanha` |
| `armazenamento_falhou` | a planilha não confirmou a gravação dos blocos; vem com `etapa`. A versão anterior continua valendo — repetir o mesmo pedido é seguro |
| `sem_token`        | não veio token                                       |
| `sessao`           | token não reconhecido ou encerrado                   |
| `expirada`         | sessão vencida                                       |
| `inativo`          | conta desativada                                     |
| `credenciais`      | usuário ou senha errados                             |
| `bloqueado`        | tentativas demais; vem com `minutos`                 |
| `nao_encontrado`   | não existe **ou não é seu**                          |
| `conflito`         | a revisão mudou; vem com `rev` e `dados`             |
| `homebrew_editado` | a criação já não é a que a pessoa abriu; vem com `id`, `nome`, `visibilidade` e `atualizadoEm`. Nada é gravado |
| `homebrew_excluido` | o pedido é de uma criação que a conta excluiu, ou a edição de uma que não está mais lá: ela não volta |
| `homebrew_alterado` | a correção de uma tentativa de criar chegou depois de a criação ser editada |
| `imagem_mudou`     | a imagem da criação já é outra, ou foi retirada (`removida: true`); fica como está |
| `foto_mudou`       | esta foto não entrou: a da ficha foi trocada ou retirada depois da escolha, e fica como está |
| `copia_sem_conferir` | BRUTAL: a mesa não se deixou ler, e a cópia poderia sair com o Desejo Obscuro livre; nada foi criado |
| `nome_mudou`       | a pasta mudou de nome em outra tela, mesmo que tenha voltado ao texto de antes; vem com o nome |
| `previa_mudou`     | o que sairia numa exclusão já não é o que foi conferido; vem com a prévia nova, e nada sai |
| `ocupado`          | a trava não foi obtida em 25 s; ou, numa leitura, a planilha mudou no meio dela três vezes seguidas. Nada foi gravado, e o mesmo pedido pode ser feito de novo |
| `sem_permissao`    | você alcança a campanha, mas não esta ação nela      |
| `parou_no_meio`    | uma ação da mesa foi interrompida entre as fichas, e o resto dependia dos dados já rolados; `motivo` diz quem já recebeu. Nada é rolado de novo, e repetir responde o mesmo |
| `feedback_invalido` | um campo do feedback foi recusado; vem com `campo` e `motivo` (`vazio`, `curto`, `longo`, `tipo`, `categoria`, `formatado`) |
| `feedback_limite`  | freio do feedback; vem com `segundos` (e `geral: true` no limite do canal) |
| `feedback_em_andamento` | outro envio de feedback da mesma conta ainda não terminou |
| `feedback_ocupado` | o Discord pediu para esperar (429); vem com `segundos` |
| `feedback_falhou`  | o Discord não confirmou a entrega (código inesperado, resposta ilegível, rede) |
| `feedback_indisponivel` | webhook não configurado, inválido, apagado ou sem autorização de `UrlFetchApp` |
| `instalacao_incompleta` | falta um dos três `.gs`, o cabeçalho de uma aba ficou ilegível, ou o `setupRama()` desta versão não rodou (a aba `PERSONAGENS_BLOCOS` não existe) |

> **`nao_encontrado` também cobre "existe, mas é de outra conta".** Distinguir os
> dois confirmaria que aquele id existe — o mesmo motivo pelo qual login errado
> não diz se foi o usuário ou a senha.

---

## Leitura e gravação

Leitura é idempotente e pode ser repetida quando o Apps Script tropeça no
próprio redirecionamento (404 e 5xx passageiros). Gravação **não** pode:
repetir `criar_personagem` cria dois personagens.

A lista de leituras é explícita no `api.js`, e não deduzida do nome da ação —
nome é fácil de errar, lista é fácil de conferir.

```
ping · sessao · resumo · listar_personagens · ler_personagem · ler_foto
ler_fotos · ler_avatares
listar_homebrew · ler_homebrew · ler_imagem_criatura
biblioteca_homebrew · previa_excluir_homebrew
listar_campanhas · ler_campanha · listar_usuarios · sincronizar_campanha
listar_personagens_campanha · listar_rolagens · listar_documentos
ler_imagem_documento · listar_notas_mestre · listar_combates · ler_perfil
ler_capa_campanha
```

Algumas GRAVAÇÕES também entram na lista, porque SUBSTITUEM um valor em vez de
criar registro — repetir não cria nada:

```
salvar_foto · salvar_perfil · salvar_imagem_criatura · salvar_imagem_documento
salvar_capa_campanha · visibilidade_homebrew
```

`salvar_imagem_criatura` e `visibilidade_homebrew` levam `visto`: repetidas depois de outra decisão, elas são recusadas em vez de passar por cima.

E `lote`, que só carrega leitura.

E três casos especiais, que só estão aqui por causa de uma chave:

- `registrar_rolagem` carrega um id próprio, e o servidor reconhece a segunda
  chegada como repetição. **Sem essa chave ela não poderia estar aqui.**
- `atualizar_combate` carrega um `opId` por lote, guardado com o combate: o mesmo
  lote chegando de novo responde `repetida: true` e **não** é aplicado outra vez.
- `atualizar_resumo_personagem` substitui um valor derivado, e só se a revisão da
  ficha ainda for a mesma: repetir grava o mesmo número ou é recusado por revisão.

**Uma leitura pode responder `ocupado`** (entrega em desenvolvimento). Se outra execução muda a
planilha enquanto uma leitura acontece, a ação é refeita com o acesso de agora, até três vezes; o
que ainda assim não puder ser provado do registro pedido não sai ([DATABASE](DATABASE.md), “A linha
certa”). Num lote, só a sub-ação afetada vem com `ocupado`, e as outras seguem. Um registro excluído
no meio é `nao_encontrado`, ou fica de fora nas consultas por lista (`ler_fotos`, `ler_miniaturas_homebrew`…).
O site trata `ocupado` e `servidor_falhou` como passageiros: mostra “Tentar novamente” e não guarda a
falha como se fosse “não tem imagem”.

**Todo texto volta como foi enviado**: “=Luz do Farol”, “0042”, “+2 de Defesa” ou “'Relíquias”, em
qualquer campo de texto e por qualquer versão do site. O que protege o texto na planilha não aparece em
resposta nenhuma. A exceção é o que uma versão anterior já tinha deixado a planilha converter: um nome
desses chega como a célula o tem, e pode vir como número ([DATABASE](DATABASE.md), “Os dados de antes”).

E, desde a v2.15, as gravações de ficha levam um `operacaoId` (texto de 8 a 80
caracteres, `[A-Za-z0-9_-]`):

- `criar_personagem` e `duplicar_personagem` **com** `operacaoId` podem ser repetidas
  pelo transporte: a mesma criação chegando de novo devolve o personagem que a
  primeira criou (`repetida: true`), em vez de criar outro. Sem o id, continuam sendo
  tentadas uma vez só.
- `salvar_personagem` e `ajustar_personagem` NÃO são repetidas pelo transporte —
  quem as repete é o salvador da ficha e a fila do painel, com espera crescente e o
  **mesmo** pedido (mesma ficha, mesma revisão, mesmo id). O servidor reconhece a
  repetição pelo manifesto da ficha e responde `{ ok: true, repetida: true }` sem
  aplicar de novo.

---

## Ações

### O campo `diag` (v2.16)

Com o diagnóstico ligado no servidor (`ligarDiagnostico()`, no editor do Apps
Script), **toda** resposta ganha um campo a mais:

```jsonc
"diag": { "acao": "listar_personagens_campanha", "ms": 812, "sessaoMs": 34,
          "travaMs": 0, "presaMs": 0, "sheets": 13, "leituras": 5, "escritas": 0,
          "celulas": 1840, "cache": "3/4", "fichas": 0, "blocos": 0,
          "resumos": "8/8", "resposta": 6612 }
```

São números, nunca conteúdo: nada de token, id de conta, nome ou ficha. Ele existe
para separar o tempo do servidor da latência da viagem — o navegador mede a viagem
inteira e desconta o `ms` (ver `RAMARede.medicoes()` em `js/rede.js`). Desligado, o
campo não existe, e o resto da resposta é idêntico.

### Sessão

#### `ping` — pública
Sem entrada. Devolve `{ servico, planilha, quando }`. Serve para testar a
publicação.

#### `login` — pública
```js
{ acao: "login", usuario: "agente", senha: "..." }
→ { ok: true, token: "...", agente: { id, usuario, nome, avatar, preferencias: { tema, exibicaoPastas, estiloInterface, temaAtivo, temaPersonalizado } } }
→ { ok: false, erro: "credenciais", restam: 6 }
→ { ok: false, erro: "bloqueado", minutos: 15 }
→ { ok: false, erro: "instalacao_incompleta" }
```
O `instalacao_incompleta` aqui quer dizer que a aba `USUARIOS` perdeu uma
coluna essencial do cabeçalho e ela volta vazia — nenhuma senha conferiria.
Ele sai **antes** de procurar a conta, para não revelar se o usuário existe.
Rode `conferirInstalacao()` no editor do Apps Script para ver qual aba é.

A senha viaja uma vez e não volta nunca. O que fica no navegador é o token.

#### `sessao`
Confere o token e devolve o agente. **É a única resposta que vale**: um token
presente no `localStorage` não prova nada.

```js
→ { ok: true, agente: { id, usuario, nome, avatar, preferencias: { tema, exibicaoPastas, estiloInterface, temaAtivo, temaPersonalizado } } }
```
`tema` (v2.25) é a preferência salva na conta — `"sistema"`, `"claro"` ou
`"escuro"`; conta sem preferência (ou com a célula ilegível) vem `"sistema"`. Vem
com o login e a sessão para a página aplicar o tema sem outra consulta.

#### `logout`
Encerra a sessão do token enviado.

#### `lote`
Várias leituras numa requisição só.

```js
{ acao: "lote", token: "...", pedidos: [
    { acao: "sessao" },
    { acao: "ler_personagem", personagemId: "..." },
    { acao: "ler_foto", personagemId: "..." },
] }
→ { ok: true, dados: { respostas: [ {...}, {...}, {...} ] } }
```

`respostas` tem o mesmo tamanho de `pedidos` e vem na mesma ordem. Cada
resposta é exatamente a que a ação devolveria sozinha, mais um campo `acao`.

**O ganho é de latência.** Cada chamada ao Apps Script paga o custo de preparar uma
execução; abrir uma ficha pedia quatro chamadas em duas ondas e passou a pedir uma. Há ganho de
planilha quando as sub-ações usam as mesmas linhas: a execução as lê uma vez só
(`listar_personagens_campanha` com `listar_combates`, por exemplo).

A campanha aberta usa o lote na atualização automática: as buscas que uma mesma resposta de
`sincronizar_campanha` pede (`listar_personagens_campanha`, `listar_combates`,
`listar_documentos`, `listar_rolagens`) vão juntas (`RAMAApi.juntas`). `ler_campanha` vai antes e
sozinha, porque decide se ainda há acesso; as leituras das mesas dos sistemas vão depois, em
separado, porque algumas completam uma gravação interrompida. Uma leitura pedida dentro de
`juntas` nunca reaproveita outra igual que já estava no ar: ela pode ter começado antes da mudança.

Quatro coisas que valem sempre:

- **só leitura.** A lista de ações aceitas é fechada no servidor. Gravação
  dentro de um lote responde `acao_desconhecida` — repetir um lote (ele é
  idempotente) repetiria a gravação, e uma falha no meio deixaria metade
  aplicada, sem transação para desfazer;
- **a permissão não afrouxa.** Cada sub-ação chama a mesma função que
  chamaria sozinha, com o usuário da sessão. Pedir a ficha de outra conta
  dentro de um lote é recusado pela mesma linha de código;
- **a sessão é validada uma vez, antes de tudo.** Token inválido recusa o
  lote inteiro e nenhuma sub-ação chega a rodar;
- **no máximo 8 pedidos.** Acima disso, `dados_invalidos`.

Uma sub-ação que falha não derruba as outras: ela devolve o próprio erro na
posição dela.

**O lote é otimização, não requisito.** O site e o Apps Script são publicados
separadamente e podem estar em versões diferentes. Um servidor que ainda não
conhece esta ação responde `acao_desconhecida`, e o cliente volta a pedir uma
coisa de cada vez — a tela demora mais e nada quebra. Qualquer código novo que
dependa do lote precisa continuar funcionando sem ele.

---

### Panorama

#### `resumo`
```js
→ { ok: true, dados: {
      contagens: { personagens, campanhas, homebrew },
      recentes: [ { tipo, id, nome, campanha?, subtipo?, atualizadoEm } ]
   } }
```
Uma chamada só para contagens e últimos registros. A Home deixou de usá-la na
v2.4.1, quando passou a ser uma página de apresentação sem consulta ao
servidor. A ação continua no backend: tirá-la exigiria uma nova implantação
do Apps Script sem ganho nenhum, e ela não expõe nada além do que é da
própria conta.

---

### Personagens

#### `listar_personagens`
Devolve o **cabeçalho** de cada ficha — nome, campanha, classe, origem, datas,
`rev` e `fotoVersao` — nunca o `fichaJson`. Trinta fichas completas para desenhar
trinta nomes seriam megabytes por tela.

`fotoVersao` (v2.16) é a data da última gravação da foto, não a foto: o navegador
pede as imagens em lote por `ler_fotos`, e só as que ainda não tem. Antes, abrir
"Meus personagens" baixava as fotos todas a cada visita.

**Sistema e pasta (v2.26).** Cada item traz também `sistema` e `pastaId`, e a
resposta ganha `organizacao` ao lado de `dados` (que continua sendo a lista — um
site antigo lê o que sempre leu):

```js
→ { ok: true,
    dados: [ { id, nome, …, sistema: "ordem" | "universal" | "" | "<outro>" | null,
               pastaId: "<id>" | null } ],
    organizacao: { disponivel: true, pastas: [ { id, nome, criadoEm } ] } }
```

`sistema` é o `tipoFicha` da ficha como ela o guarda: `""` é ficha antiga, sem o
campo (o site a trata como universal); um identificador desconhecido vem como está;
`null` quer dizer que o servidor ainda não sabe. Os dois vêm do índice leve
`PERSONAGENS_ORGANIZACAO` — a listagem não abre fichas. Uma ficha anterior ao
índice tem o sistema lido dela uma vez (até 25 por listagem) e anotado.
`disponivel: false` quer dizer que as abas novas não existem (falta `setupRama()`):
a lista vem completa, sem pastas.

#### `criar_pasta` · `renomear_pasta` · `excluir_pasta` · `mover_personagem` (v2.26)
```js
{ acao: "criar_pasta", nome: "Campanha de sábado", operacaoId: "op-..." }
→ { ok: true, dados: { id, nome, criadoEm } }     // a mesma operacaoId de novo: a mesma pasta, repetida: true
{ acao: "renomear_pasta", pastaId: "...", nome: "Sábado à noite" }
→ { ok: true, dados: { id, nome, criadoEm } }     // o id não muda
{ acao: "excluir_pasta", pastaId: "..." }
→ { ok: true, dados: { pastaId, liberados: 2 } }  // os personagens dela vão para Sem pasta
{ acao: "mover_personagem", personagemId: "...", pastaId: "..." | null }
→ { ok: true, dados: { personagemId, pastaId } }  // null: Sem pasta
```
Só o **dono** — o da sessão. Pasta ou personagem de outra conta respondem como
inexistentes (`nao_encontrado`; destino de mover: `pasta_nao_encontrada`); ser
mestre da mesa não muda isso. Nome: texto de 1 a 60 caracteres (espaços juntados),
único por conta sem diferenciar maiúsculas (`pasta_repetida`); até 100 pastas
(`limite_pastas`). Ids malformados: `dados_invalidos`. Sem as abas:
`instalacao_incompleta`. Mover grava só no índice — não sobe a `rev`, não muda
campanha, datas nem conteúdo. `criar_pasta` repete com segurança pelo
`operacaoId`; `renomear_pasta` grava um valor e também pode ser repetido.
`mover_personagem` aceita `operacaoId` (opcional): repetido, não desfaz um
movimento posterior.

#### `organizar_personagens` (entrega em desenvolvimento)
Um gesto da tela inicial (modo Ícones), inteiro, num pedido só:

```js
{ acao: "organizar_personagens", operacaoId: "op-...", vista: ["p:<id>", "c:<id>", …], pedido: …,
  viu: { marca, minhas: ["op-...", …] } }                   // a organização que a tela mostrava
  { tipo: "mover", item: "c:<id>" | "p:<id>", de: "<pasta>" | null, para: "<pasta>" | null,
    antes: "<chave>" | null, depois: "<chave>" | null,    // antes de quem; ou depois de quem; sem os dois, o fim
    lugar: "inicio" | "fim" | "entre" }                    // opcional: o que a pessoa escolheu
  { tipo: "juntar", alvo: "c:<id>", item: "c:<id>", de: "<pasta>" | null, nome: "Investigadores" }
  { tipo: "excluir_pasta", pastaId: "<id>" }               // os personagens ocupam o lugar dela, na ordem de dentro
  { tipo: "fixar" }                                        // guarda a ordem atual de quem nunca organizou
  { tipo: "conferir" }                                     // termina o que ficou por terminar e dá o aviso por lido
→ { ok: true, dados: { organizacao, pastaId?, liberados?, repetida? } }
→ { ok: false, erro, dados: { organizacao, pastaId?, item?, itens?, antigo? } }
```
- `c:` é personagem, `p:` é pasta. `organizacao` é a da conta inteira **depois** do pedido
  (`pastas`, `itens: { <personagemId>: { pastaId, posicao } }`, `ordem: { disponivel, marca }`) e vem também nas
  recusas: a tela adota o estado de verdade sem outra leitura.
- `de` é onde a pessoa viu o item. Se outra tela o levou para um terceiro lugar: `organizacao_mudou`, com o
  lugar de agora, e nada é gravado. Se já está no destino, o pedido está cumprido.
- `vista` só importa para quem nunca organizou: a ordem que estava na tela é a que passa a valer.
- `viu` protege o item: se ele foi movido depois de `marca` por uma operação fora de `minhas` (as do próprio aparelho), `organizacao_mudou`, mesmo que
  tenha voltado ao mesmo lugar. Não há prazo: cada item leva o número do próprio movimento. Marca que a conta nunca teve, `null` ou anterior à
  migração não prova nada, e também pergunta. Inserção, exclusão, nome e renumeração não contam. Sem `viu` (site antigo), só `de` protege.
- Em `juntar`, `viu` protege os dois participantes: `itens` traz quem mudou (o alvo primeiro) e `item`, o primeiro deles.
- `antigo: true` na recusa: este mesmo pedido pode já ter sido feito e esquecido; a tela não deve dizer que foi outro aparelho.
- Vizinho que sumiu ou foi movido não serve de referência: vale o outro. Com `lugar: "entre"` e nenhum dos dois,
  `destino_mudou`, e nada é gravado; `inicio` e `fim` valem sempre.
- A operação vale inteira ou não vale: é anotada antes de tocar nas abas (docs/DATABASE.md, `ORGANIZACAO_CONTAS`). Um
  `servidor_falhou` não diz qual dos dois foi: repita com a mesma `operacaoId`, ou leia a lista.
- Repetir a mesma `operacaoId` devolve o resultado da primeira, sem reaplicar. Em `juntar` a marca também fica na
  linha da pasta (`PASTAS.operacao`); em todos, na linha de cada item movido, até ele ser movido mais 4 vezes. Depois disso o pedido pergunta.
- `organizacao_indisponivel`: o estado da conta não pôde ser lido agora. `organizacao_sem_espaco`: não há onde anotar a operação. Nos dois, esta tentativa
  não gravou nada; se uma anterior do mesmo pedido ficou sem resposta, o resultado dela continua desconhecido.
- Recusas: `dados_invalidos` (também pasta dentro de pasta), `nao_encontrado`, `pasta_nao_encontrada`,
  `pasta_repetida`, `limite_pastas`, `organizacao_mudou`, `destino_mudou`, `instalacao_incompleta` e `ordem_indisponivel` (falta a
  coluna `posicao`; mover para pasta, retirar, juntar e excluir funcionam sem ela).
- Só o dono, como nas ações acima. Grava só em `PASTAS`, `PERSONAGENS_ORGANIZACAO` e `ORGANIZACAO_CONTAS`.

`listar_personagens` traz `posicao` (número ou `null`) em cada pasta e personagem da organização e
`organizacao.ordem` (`disponivel`, `marca`). `organizacao.incerta: true` (com `marca: null`): o estado da conta não pôde ser lido; a lista vem como está nas
abas, e um `conferir` resolve. `organizacao.pendente: true`: há uma operação ainda não gravada nas abas, e a
lista já traz o resultado dela. `organizacao.aviso: { tipo, itens }`: algo não pôde ser concluído com certeza. `excluir_pasta` e `mover_personagem` seguem com o contrato de antes e usam a mesma conta.

As pastas do Homebrew têm rotas próprias: ver [A biblioteca de Homebrew](#a-biblioteca-de-homebrew-entrega-em-desenvolvimento).

#### `ler_personagem`
```js
{ acao: "ler_personagem", personagemId: "..." }
→ { ok: true, rev: 12, dono, mestre, dados: { ...ficha } }
→ { ok: false, erro: "ficha_ilegivel", motivo: "bloco_ausente" }
```
A ficha vem montada e conferida, no formato em que estiver guardada — numa célula
(formato antigo) ou em blocos (v2.15); quem chama não vê diferença. `rev` é a da
mesma leitura. `dados.campanhaId` vem da **coluna** do personagem, que é o que
decide permissão. Se o conteúdo não se montar, a resposta é `ficha_ilegivel` com o
motivo — **nunca** uma ficha vazia.

#### `criar_personagem`
```js
{ acao: "criar_personagem", dados: { ...ficha }, operacaoId?: "op-..." }
→ { ok: true, rev: 1, dados: { id: "..." } }
→ { ok: true, rev: 1, dados: { id: "..." }, repetida: true }   // a mesma criação de novo
→ { ok: false, erro: "ficha_grande_demais", tamanho: 1234567, limite: 1000000 }
```
É também a ação da importação. A ficha nasce em blocos. Sem resposta, repetir com o
mesmo `operacaoId` devolve a ficha já criada, como está agora, sem ler os `dados`: quem
mudou o formulário precisa de outra identificação (`RAMAUI.criacaoDeFicha` cuida disso).
`ownerId` e `id` que venham no corpo são **descartados**. O dono sai da sessão;
o id nasce no servidor. `campanhaId` só vale se a conta for mestre ou jogadora
daquela campanha; senão vira vazio — na coluna e dentro da ficha guardada.

`dados.resumoRecursos` (ficha de Ordem): `{ pv, pe, san }`, o máximo calculado pelas
regras no navegador, para a mesa ver sem receber a ficha — ver
`atualizar_resumo_personagem`. Validado no servidor; forma inválida é descartada, e
ficha universal não guarda resumo.

#### `salvar_personagem`
```js
{ acao: "salvar_personagem", personagemId: "...", rev: 12, dados: { ...ficha }, operacaoId?: "op-..." }
→ { ok: true, rev: 13 }
→ { ok: true, rev: 13, repetida: true }       // este mesmo pedido já tinha sido gravado
→ { ok: false, erro: "conflito", rev: 13, dados: { ...estadoDoServidor } }
→ { ok: false, erro: "ficha_grande_demais", tamanho, limite }
→ { ok: false, erro: "armazenamento_falhou", etapa: "blocos" | "conferencia" | "publicacao" }
→ { ok: false, erro: "ficha_ilegivel", motivo }   // conflito, e o estado atual não se monta
```
Se a revisão no servidor ainda for 12, grava e sobe para 13. Se já estiver em
13, **recusa** e devolve o estado atual. Sobrescrever em silêncio seria mais
simples de programar e apagaria o trabalho de alguém sem ninguém perceber.

A exceção é a repetição: se a revisão mudou porque ESTE pedido já foi gravado — o
`operacaoId` é o da última gravação que subiu a revisão —, a resposta é
`repetida: true`. É o caso do servidor que terminou a gravação quando o navegador já
tinha desistido de esperar a resposta.

A gravação é em blocos, conferida antes de publicar, e troca conteúdo, revisão e
espelhos numa gravação de uma linha — ver [DATABASE.md](DATABASE.md). A migração de
uma ficha antiga para blocos acontece aqui, na primeira gravação que der certo.

`dados.campanhaId`: do **dono**, vale se ele for mestre ou jogador da campanha
(senão vira vazio). De quem **não é dono** (o mestre editando a ficha de um
jogador) é ignorado — a campanha continua a que estava. Nos dois casos a campanha
que ficou valendo é gravada também dentro da ficha, para coluna e ficha não
discordarem.

`dados.resumoRecursos` vale como em `criar_personagem`. Uma gravação sem resumo —
de uma versão do site que não o calculava — mantém o que já estava.

#### `excluir_personagem`
Remove a ficha, os blocos dela (todas as gerações, e só as dela), a foto e a linha
dela no índice de organização (a pasta fica).

#### `duplicar_personagem`
```js
{ acao: "duplicar_personagem", personagemId: "...", operacaoId?: "op-..." }
→ { ok: true, dados: { id: "..." } }
```
Copia ficha e foto num registro novo, com `rev` 1, " (cópia)" no nome e blocos
próprios. A cópia fica na mesma pasta e com o mesmo sistema da original (v2.26),
sem criar pasta. Em BRUTAL, um Desejo Obscuro revelado na mesa sai revelado na cópia,
mesmo que a ficha ainda não tenha a marca (`copiar_personagem` também); se a mesa não se
deixa ler, `copia_sem_conferir`. Uma ficha que não se monta não é duplicada (`ficha_ilegivel`) — a cópia
seria vazia.

---

### Fotos

#### `ler_foto` / `salvar_foto`
```js
{ acao: "salvar_foto", personagemId: "...", imagem: "data:image/webp;base64,..." }
```
Só aceita data URL de imagem, dentro do limite de célula. A foto anda **fora**
do `fichaJson` para não subir junto a cada tecla digitada numa anotação.

`soSeNaoHouver: true` é da foto que acompanha uma **criação**: ela só entra se
ninguém decidiu nada sobre a foto dessa ficha, e tirar também é decidir. A
própria foto chegando de novo volta `repetida: true`, sem gravar; com outra
decisão no lugar, volta `foto_mudou` e nada muda. Conferência e gravação
acontecem sob a mesma trava.

Trocar ou tirar pela ficha leva a escolha identificada, e a repetição manda os mesmos
valores:

- `base`: a `versao` que a página conhecia (`""`: nenhuma). `ler_foto` e `salvar_foto`
  devolvem `versao`, a data da linha.
- `operacaoId`: a escolha. `minhas`: até 8 da mesma página que ficaram sem resposta.
- `escolhidaEm`: quando a pessoa escolheu, em ms, na hora do servidor (a `hora` das
  respostas mais o que passou desde então).

Entra se a gravada é a `base`, é uma das `minhas` ou é de antes de `escolhidaEm`. Se já é
desta escolha, volta `repetida: true`, sem gravar. Senão, `foto_mudou`. Sem `base` (página
de uma versão anterior), a foto é trocada ou retirada, como sempre.

#### `ler_fotos` / `ler_avatares` / `ler_capas` (v2.16)
```js
{ acao: "ler_fotos", personagemIds: ["...", "..."] }       // no máximo 40
→ { ok: true, dados: { "id": { imagem: "data:...", versao: "2026-09-19T…" } } }

{ acao: "ler_avatares", userIds: ["...", "..."] }          // no máximo 40
→ { ok: true, dados: { "userId": { imagem: "data:...", versao: "…" } } }
{ acao: "ler_capas", campanhaIds: ["...", "..."] }         // no máximo 40
→ { ok: true, dados: { "campanhaId": { imagem: "data:...", versao: "..." } } }
```
Várias imagens numa viagem, para as listagens não precisarem carregá-las. Quem
não aparecer na resposta é quem não tem imagem **ou quem a conta não alcança** —
a resposta não distingue os dois casos.

A permissão é a mesma que o painel aplicava ao mandar a foto embutida: o dono do
personagem e quem joga na mesma mesa que ele (mestre ou jogador; espectador não).
O avatar segue a regra que já existia — toda conta ativa aparece em
A capa segue a regra que já existia — toda conta ativa aparece em `listar_usuarios` para quem está conectado, e o avatar vai junto. A capa segue a regra de `ler_capa_campanha`: quem alcança a campanha (membro, ou espectador de campanha pública). Lista vazia ou com mais de 40 ids: `dados_invalidos`.

---

### Homebrew

#### `listar_homebrew`
```js
{ acao: "listar_homebrew", escopo?, tipo?, tipos?, comOrganizacao? }
→ { ok: true, dados: [ { id, tipo, nome, visibilidade, meu, criadoEm, atualizadoEm, ... } ] }
```
`comOrganizacao: true` com escopo `meus` (entrega em desenvolvimento; a página Homebrew só o usa quando o
servidor ainda não conhece `biblioteca_homebrew`) acrescenta, ao lado de `dados`:

```js
organizacao: { disponivel: true, pastas: [ { id, nome, criadoEm } ],
               vinculos: { "<id da criação>": "<id da pasta>" },
               comImagem: [ "<id>", … ] }   // quais têm imagem; nunca a imagem
```
Os registros não mudam: nenhum traz pasta. Falha ao ler as pastas vira
`disponivel: false`, com a lista inteira; falha ao ler as imagens só tira `comImagem`.
Públicas e os seletores nunca recebem `organizacao`.

Os modelos que a conta **alcança**, com o conteúdo — são registros pequenos.

- `escopo`: `meus` (padrão), `publicos` (só o que OUTRAS contas publicaram) ou
  `todos` (os dois juntos). O padrão é o mais restrito de propósito, e **em
  nenhum escopo** entra registro privado de outra conta.
- `tipo`: um tipo só, como a aba Habilidades da ficha pede.
- `tipos`: uma **lista** de tipos, como as bibliotecas da ficha pedem — a de itens
  manda `["item", "arma", "armadura", "mochila"]`, a de rituais manda `["ritual"]`.
  Só tipos conhecidos passam; uma lista sem nenhum tipo válido devolve lista vazia,
  não tudo. O filtro roda **antes** de ler o conteúdo das linhas, e depois de novo
  sobre o tipo lido do conteúdo — uma habilidade antiga gravada com a coluna `item`
  não vira item.

Um servidor anterior à v2.13 ignora `tipos` e devolve tudo do escopo; o navegador
filtra de novo por isso.

#### `salvar_homebrew`
Criar ou editar é o que o pedido **diz**, e nunca o que se adivinha pelo conteúdo:

| O pedido traz | É |
| --- | --- |
| nenhum `dados.id` | uma criação nova, com a visibilidade escolhida |
| `base` | a edição da versão que a pessoa abriu. Se ela não está mais lá, `homebrew_excluido`, e nada nasce no lugar |
| `dados.id` sem `base` (página da v10.0 ou de antes) | da conta: a edição, e vale o último pedido. De outra conta: uma cópia, **privada**. De ninguém: uma criação nova com a visibilidade escolhida, porque aquele id foi a própria página que deu |

Três campos opcionais acompanham uma CRIAÇÃO (entrega em desenvolvimento) e nunca entram
no conteúdo:

- `operacaoId`: o id do registro novo é calculado dele e da conta. O mesmo pedido chegando
  de novo devolve o registro que já existe (`repetida: true`). Sem ele, num registro novo que
  veio com id, o id faz as vezes da operação: o mesmo pedido é a mesma criação, e outro
  conteúdo é outra. Os editores da v10.0 sorteiam um id a cada clique em Criar: outro clique
  é outro pedido, e faz outra criação.
- `tentativa` (1, 2, 3…; sem ela, 1): a versão do rascunho, que só sobe quando ele muda. A
  `rev` de uma criação guarda a mais nova já gravada; por isso uma criação corrigida
  pode nascer com `rev` maior que 1.
- `pastaId`: guarda a criação na pasta, no mesmo pedido, e só quando o registro nasce. A
  resposta traz `pasta: { pastaId, erro? }`; pasta inválida não impede a criação.

| O registro já existe e… | Resultado |
| --- | --- |
| a tentativa é a mesma | devolve o registro; `rev` e datas não mudam |
| a tentativa é mais nova | substitui; `rev` passa a ser a da tentativa |
| a tentativa é mais velha (chegou atrasada) | não grava nada |
| foi editado depois de criado | a edição fica (`editada: true`); uma correção (tentativa 2 em diante) com outro conteúdo é recusada com `homebrew_alterado` |
| foi excluído | recusa com `homebrew_excluido`, sem prazo. A conta guarda a impressão digital do id, e nada do conteúdo ([DATABASE](DATABASE.md), área `excluidas`) |

"Editado depois" se vê pelas datas do servidor: enquanto ninguém editou, `criadoEm` é
igual a `atualizadoEm` (a correção do rascunho renova as duas). Uma repetição nunca mexe
na pasta. O site não repete esta ação sozinho.

Uma EDIÇÃO leva `base`, `operacaoId` e `tentativa`:

- `base`: o `atualizadoEm` da versão que a pessoa abriu. Se a criação já é outra, nada é
  gravado, e volta `homebrew_editado` com `dados: { id, nome, visibilidade, atualizadoEm }`:
  gravar por cima exige mandar de novo com a `base` de agora. Igual ao que já está
  gravado, é o mesmo pedido chegando de novo (`repetida: true`).
- `operacaoId` e `tentativa`: a criação guarda quem fez a **última** gravação (coluna `gravacao`).
  Se foi este mesmo pedido e a resposta se perdeu, a correção do rascunho entra (tentativa maior), e
  o rascunho velho que chega atrasado não grava nada. Se outra tela gravou depois, volta
  `homebrew_editado`, ainda que ela tenha voltado ao mesmo texto: conteúdo igual não prova nada.
- Com operação e sem `base` (nenhuma página publicada manda assim), a operação vale uma vez:
  repetida depois de outra gravação, `homebrew_editado`.

Sem `visibilidade` em `dados`, fica a que a criação tem. O site só a manda quando ela foi
trocada naquele editor, para guardar um texto não publicar de novo o que outra tela tornou privado.

```js
{ acao: "salvar_homebrew", dados: { id?, tipo, nome, ... }, operacaoId?, tentativa?, pastaId?, base? }
→ { ok: true, dados: { id, atualizadoEm }, rev, repetida?, editada? }
```
O id de algo que a conta excluiu é `homebrew_excluido`. Se foi excluído antes desta versão do
servidor, não ficou impressão, e um pedido antigo com aquele id não se distingue de uma criação nova.

**Guardar a partir de uma ficha** é uma edição como as outras, feita por quem não abriu a criação.
O site pergunta antes a versão de agora, com `ler_homebrew { homebrewId, versao: true }`
→ `{ ok: true, rev, dados: { id, nome, visibilidade, atualizadoEm, meu, agora } }` (uma leitura
leve, sem o conteúdo; `agora` é o relógio do servidor), e manda a cópia com essa `base`. “Tentar
de novo” repete o mesmo pedido, com a mesma `base`.

`tipo` aceita `item`, `arma`, `armadura`, `mochila`, `criatura`, `habilidade` e
`ritual`; qualquer outro vira `item`. Um `ritual` guarda o mesmo schema do ritual
da ficha (campos, versões com custo e rolagens e o bloco `ordem`) — não existe um
segundo formato de ritual no sistema. Até a v2.4.2 `habilidade` não estava na lista, e as
habilidades enviadas à biblioteca ficaram com a coluna `tipo = item`. Elas não são
reescritas: `listar_homebrew` e `ler_homebrew` leem o tipo do conteúdo guardado
(que sempre disse `habilidade`), e o próximo salvamento do registro corrige a
coluna.

#### `salvar_imagem_criatura`
```js
{ acao: "salvar_imagem_criatura", criaturaId, imagem, miniatura?, visto?, soSeNaoHouver? }   // imagem "": retira
→ { ok: true, dados: { atualizadoEm, removida?, mantida? }, repetida? }
→ { ok: false, erro: "imagem_mudou", dados: { versao, removida } }
```
A imagem tem versão, e a **falta** dela também: retirar é uma decisão com hora.

- `visto`: a versão que a pessoa tinha na frente. `""` é “nunca houve nenhuma”, e não vale para uma
  criação cuja imagem foi retirada. Se a de agora é outra, nada muda, e volta `imagem_mudou`
  (`removida: true`: a de agora é nenhuma). Se o que se pede já é o que está lá, `repetida: true`.
- `soSeNaoHouver: true`: a imagem que acompanha uma criação. Só entra onde ninguém decidiu nada ainda;
  senão a resposta traz `mantida: true` ou `removida: true`, e fica como estava.
- Sem nenhum dos dois (página da v10.0), vale o último pedido que chegar.

A versão vem em `ler_imagem_criatura` (`{ imagem, versao }`, também com a imagem vazia), em
`ler_miniaturas_homebrew` (`{ miniatura, versao }`) e na resposta de cada gravação.

#### `excluir_homebrew`
```js
{ acao: "excluir_homebrew", homebrewId, visto? }
```
Uma criação. Não afeta as fichas que já usam uma cópia daquele modelo. Com `visto` (o `atualizadoEm` do que
foi conferido) diferente do de agora: `homebrew_editado`, e nada sai. A página Homebrew exclui por
`organizar_homebrew`, que confere a prévia inteira.

### A biblioteca de Homebrew (entrega em desenvolvimento)

Rotas de `HomebrewBiblioteca.gs`, usadas pela página Homebrew. Os seletores das fichas, o Catálogo, o combate e as campanhas continuam com `listar_homebrew` e
`ler_homebrew`.

As chaves dizem o que é cada item: `p:<id>` pasta, `c:<id>` criação da conta, `f:<id da criação original>` favorito. `""` é a raiz da biblioteca. O id de pasta começa por `hb-`.

#### `biblioteca_homebrew`
```js
{ acao: "biblioteca_homebrew", area: "minha" }            // o padrão
→ { ok: true, dados: {
      registros: [ { id, tipo, nome, visibilidade, meu: true, leve: true, criadoEm, atualizadoEm, … } ],
      favoritos: [ { …, meu: false, leve: true, autor } ],   // só os que continuam públicos
      comImagem: [ "<id>", … ],                              // quais têm imagem; nunca a imagem
      organizacao: {
        disponivel: true, completa: true, marca: 41, pendente, incerta, aviso,
        pastas: [ { id, nome, paiId, posicao: number | null, criadoEm, atualizadoEm } ],   // atualizadoEm: quando ganhou este nome
        vinculos: { "<id da criação>": ["<pasta>", posicao?] },     // só quem está numa pasta ou tem lugar
        favoritos: [ { id, pastaId, posicao, desde } ],              // todos, também os indisponíveis
        limites: { niveis: 8, pastas: 300, favoritos: 1000, conjunto: 500 } } } }

{ acao: "biblioteca_homebrew", area: "publicas" }
→ { ok: true, dados: { registros: [ { …, meu: false, autor } ], comImagem: [ … ] } }   // só de outras contas
```
- **Registro leve** (`leve: true`): o mesmo formato, sem o conteúdo inteiro (`js/homebrew-leve.js`). Serve para listar, buscar e filtrar. Para abrir, editar, copiar ou
  exportar, `ler_homebrew`. `salvar_homebrew` recusa um registro com essa marca (`dados_invalidos`).
- **Favorito indisponível**: está em `organizacao.favoritos` e não em `favoritos`. O autor o tornou privado ou o excluiu; a resposta não diz qual, nem o nome. Uma
  falha ao ler a planilha é erro da consulta inteira, e nunca vira “indisponível”.
- `marca`, `pendente`, `incerta` e `aviso`: como em `organizar_personagens`; `aviso.itens` traz chaves `c:`, `p:` ou `f:`.
- **Sem a estrutura nova** (falta `setupRama()`): `organizacao: { completa: false, disponivel, pastas, vinculos: { "<id>": "<pasta>" } }`, com as pastas num nível só, e
  `favoritos: []`. Um servidor de antes responde `acao_desconhecida`, e a página volta a `listar_homebrew` com `comOrganizacao`. Nos dois casos ela avisa o que falta.
- Nenhuma escrita: abrir a biblioteca só grava se houver uma operação interrompida para terminar.

#### `organizar_homebrew`
Um gesto inteiro num pedido só. Toda resposta, também a recusa, traz `dados.organizacao` como ficou.

```js
{ acao: "organizar_homebrew", operacaoId: "op-...", viu: { marca, minhas: ["op-...", …] }, pedido: … }
  { tipo: "mover", itens: ["p:…", "c:…", "f:…"], para: "<pasta>" | "",
    antes: "<chave>", depois: "<chave>", lugar: "inicio" | "fim" | "entre",   // opcionais: a posição
    nomes: { "<pasta>": "nome novo" } }                                      // resolve nomes_em_conflito
  { tipo: "criar_pasta", pasta: { id: "hb-<uuid>", nome }, para }             // o id nasce no site
  { tipo: "renomear_pasta", pastaId, nome, visto: "o nome que estava na tela" }
  { tipo: "excluir_pasta", pastaId, visto?, nomes? }                          // só a pasta: o conteúdo ocupa o lugar dela
  { tipo: "favoritar", itens: ["f:…"], para }
  { tipo: "desfavoritar", itens: ["f:…"], desde: { "f:…": "<a data vista>" } }
  { tipo: "excluir", itens, selo }                                            // com tudo o que houver dentro
  { tipo: "conferir" }                                                        // sem operacaoId: termina o pendente e dá o aviso por lido
→ { ok: true,  dados: { organizacao, pastaId?, liberados?, faltaram?, jaEram?, indisponiveis?, repetida? } }
→ { ok: false, erro, dados: { organizacao, itens?, conflitos?, limite?, nome?, previa?, antigo? } }
```
- `mover`: `antes` é o item que fica logo depois do lugar escolhido, e `depois`, o que fica logo antes. Sem posição, o item vai para a pasta e entra na ordem natural. O que está
  dentro de uma pasta que também vai não conta de novo. `faltaram`: o que já não existe; o resto vai.
- `excluir` só vale com o `selo` de uma prévia que ainda corresponda ao que há lá. Senão, `previa_mudou`, com a prévia nova, e nada sai.
- `renomear_pasta` compara quem deu nome à pasta por último, e não o texto: se foi outra tela, depois de `viu.marca`, `nome_mudou`, mesmo que o nome de agora seja igual ao
  `visto`. Um pedido sem `viu` só renomeia quem nunca mudou de nome. Mover não conta: as duas coisas de dois aparelhos convivem.
- `excluir_pasta` com `visto` diferente do nome de agora: `nome_mudou`. Os filhos diretos entram no lugar da pasta, juntos e na ordem que tinham, também numa conta que
  nunca arrumou nada (o destino é numerado na mesma operação).
- `nomes`: o nome escolhido para resolver um conflito. Se outra tela renomeou a pasta depois de `viu.marca`, vale o nome de lá; se ele também se repete no destino,
  `nomes_em_conflito` de novo.
- `favoritar`: só criação pública de outra conta. Repetida, volta em `jaEram`; as que deixaram de ser públicas, em `indisponiveis`. `desfavoritar` com um `desde` que não é
  o de agora é outra referência (saiu e voltou): `organizacao_mudou`.
- `viu` e `antigo`: como em `organizar_personagens`. Se outra tela moveu parte do conjunto, `organizacao_mudou` com `itens`, e nada é gravado; o site manda de novo o que não está
  em disputa e pergunta do resto.
- Repetir a mesma `operacaoId` devolve `repetida: true`, sem reaplicar.
- Recusas, todas sem gravar nada: `dados_invalidos`, `muitos_itens` (`limite`: 500 chaves, ou 500 criações numa exclusão), `nao_encontrado`, `pasta_nao_encontrada`, `pasta_repetida`,
  `nomes_em_conflito` (`conflitos: [{ id, nome, com, sugestao }]`), `nome_mudou` (`nome`), `destino_dentro`, `destino_mudou`, `profundidade` (`limite`), `limite_pastas`, `limite_favoritos`,
  `organizacao_mudou`, `previa_mudou`, `instalacao_incompleta`, `ocupado`, `organizacao_indisponivel` e `organizacao_sem_espaco`.
- `servidor_falhou`, ou nenhuma resposta, não diz se valeu: repita com a mesma `operacaoId`, ou leia a biblioteca.
- Só da conta da sessão: pasta, criação ou favorito de outra pessoa é `nao_encontrado` ou `pasta_nao_encontrada`. Grava em `PASTAS`, `PERSONAGENS_ORGANIZACAO`, `HOMEBREW_FAVORITOS` e
  `ORGANIZACAO_CONTAS`; em `HOMEBREW` e `CRIATURAS_IMAGENS`, só ao excluir.

#### `previa_excluir_homebrew`
```js
{ acao: "previa_excluir_homebrew", itens: ["p:…", "c:…"] }
→ { ok: true, dados: { selo,
      escolhidos: [ { chave, caminho: [ { id, nome } ] } ],   // o que foi marcado e onde está, da raiz para dentro
      itens: { "<chave>": { nome, pasta, publica?, versao?, desde? } },   // tudo o que sairia, com o nome de agora
      ausentes: 0,                              // marcados que já não existem
      pastas: [ids], criacoes: [ids], publicas: [ids], favoritos: [ids],
      pacotes: [ { id, nome, criacoes, origens: [ids] } ],   // da conta, com CÓPIA de alguma: não mudam
      usadas:  [ { id, nome, usa: [ids] } ],    // outras criações da conta que usam alguma
      limite?: 500 } }                          // passou do que cabe numa exclusão
```
Só leitura. `organizacao_indisponivel` enquanto houver uma operação por terminar: sem saber como a árvore ficou, não se diz o que sairia.

- A janela usa só isto, e não o que o aparelho tem guardado. `versao` muda quando a criação é editada, publicada, tornada privada ou troca de imagem; `desde` é quando o favorito
  foi guardado, e o nome dele só vem se o original continua público.
- O `selo` resume o que a pessoa lê: o caminho dos escolhidos (ids e nomes), o nome, a pasta, a `versao` e a visibilidade de cada coisa que sai, os pacotes e quem usa.
- Ficam fora do selo: a posição entre irmãos, a edição de uma criação que fica (se a ligação é a mesma), a `rev` de um pacote e o que o autor de um favorito faz com o original.

#### `visibilidade_homebrew`
```js
{ acao: "visibilidade_homebrew", homebrewId, visibilidade: "publico" | "privado", visto? }
→ { ok: true, rev, dados: { id, visibilidade, atualizadoEm } }
```
Muda só a visibilidade, sem mandar o conteúdo de volta: uma edição feita em outro aparelho fica. Já estando assim, não grava nada. Com `visto` (o `atualizadoEm` do que a pessoa
tinha na frente) diferente do de agora, `homebrew_editado`: um “publicar” atrasado não desfaz o “tornar privada” que veio depois.

#### `criar_pasta_homebrew` · `renomear_pasta_homebrew` · `excluir_pasta_homebrew` · `mover_homebrew`
As ações da primeira versão das pastas, com o contrato de `criar_pasta` e companhia (`mover_homebrew { homebrewId, pastaId | null }`). Ficam para uma página antiga ainda aberta e
para a planilha sem a estrutura nova; uma área não alcança as pastas da outra. Com a estrutura nova passam pela mesma operação de `organizar_homebrew`: criar é sempre na raiz, e
excluir sobe o conteúdo um nível (se o nome repetir, com o nome sugerido).

Aqui `visto`, em renomear e excluir, é o `atualizadoEm` da pasta (quando ela ganhou o nome que estava na tela). Diferente do de agora, `nome_mudou`. Uma página que não o manda só
renomeia quem nunca mudou de nome: sem saber o que ela via, não há como distinguir um pedido novo de um atrasado. `criar_pasta_homebrew` repetido com o mesmo `operacaoId` não refaz
uma pasta já excluída. `mover_homebrew` não tem essa proteção: vale o último que chegar.

---

### Campanhas

`listar_campanhas`, `ler_campanha`, `criar_campanha`,
`salvar_campanha` (com `rev`), `excluir_campanha`, e as demais em
[Ações de campanha](#ações-de-campanha).

Excluir uma campanha **não** apaga personagens: ela é um agrupamento, e apagar o
agrupamento não pode apagar o que estava agrupado. Os personagens ficam sem
campanha.

---

### Perfil

#### `ler_perfil`
```js
→ { ok: true, dados: { id, usuario, nome, avatar, criadoEm, preferencias } }
```

#### `salvar_perfil`
```js
{ acao: "salvar_perfil", dados: { nome?, avatar?, preferencias? } }
→ { ok: true }                                   // sem preferências no pedido
→ { ok: true, preferencias: { tema, ... } }      // com: o objeto como ficou gravado
→ { ok: false, erro: "dados_invalidos" }
→ { ok: false, erro: "dados_grandes" }           // v2.36: preferências maiores que a célula
```
Só os campos enviados mudam. A conta é sempre a da sessão — um `userId` no corpo
é ignorado.

**`preferencias` é um remendo, não uma substituição (v2.25).** Vão só as chaves
que mudaram; o servidor relê `preferenciasJson` dentro da trava, troca essas
chaves e mantém as outras. `null` apaga a chave (volta ao padrão). Cada chave tem
lista de valores aceitos — `tema: "sistema" | "claro" | "escuro" | "personalizado"`
(o último na v2.36), (v2.35) `exibicaoPastas: "abas" | "icones"`, (v2.49)
`estiloInterface: "legacy" | "modern20"` e, com
validação própria (v2.36), `temaAtivo` e `temas` (ver o topo); chave
desconhecida, valor fora da lista, objeto vazio ou algo que não seja objeto é
recusado com `dados_invalidos`, sem gravar nada. **Não existe troca de senha por aqui** — senha é
assunto exclusivo do editor do Apps Script.

---

## Ações de campanha

Todas em `backend/Campanhas.gs`. A primeira linha de cada uma é
`contextoDaCampanha()` ou `exigirMestre()` — não existe caminho que pule isso.
As que gravam conferem **dentro da trava**: vale a campanha, o papel e a configuração do momento em que se grava, e não os de quando o pedido chegou.

| Ação | Quem | Observação |
|---|---|---|
| `ler_campanha` | membro ou espectador | espectador não recebe a lista de membros; traz `rolagensMestreOcultas`, `ocultarStatusJogadores`, `capa` (só se existe, tamanho e data) e `marcas` |
| `sincronizar_campanha` | membro ou espectador | só as marcas de cada parte, lidas do cache (espectador: `campanha` e `membros`) |
| `criar_campanha` | qualquer | nasce privada; repetível com a mesma `operacaoId` |
| `salvar_campanha` | mestre | com `rev`, ou `visto` e `operacaoId` (“As decisões do mestre”, abaixo); aceita `ocultarStatusJogadores` e devolve o valor gravado; aceita `regrasOrdem` (regras da mesa de Ordem, conferidas e com histórico) |
| `excluir_campanha` | **criador** | leva tudo o que é da mesa, de todos os sistemas por que ela passou; fichas ficam só sem campanha (“Excluir uma campanha”, abaixo) |
| `ler_capa_campanha` | membro ou espectador | a imagem da capa; acesso conferido de novo; aceita no `lote` |
| `salvar_capa_campanha` | mestre | substitui; `imagem` vazia remove; aceita `visto` e `operacaoId` |
| `listar_usuarios` | qualquer | diretório mínimo: id, usuario, nome, `avatarVersao` (a imagem vem por `ler_avatares`) |
| `listar_campanhas` | qualquer | as suas, as que joga e as públicas, com `capaVersao` (a imagem vem por `ler_capas`). Continua as exclusões paradas desta conta; se faltar, `excluindo: [{ id, nome }]`, fora de `dados` |
| `salvar_participantes` | mestre | ids de usuário; quem sai leva os personagens junto; aceita `visto` e `operacaoId`, e devolve `{ membros, decisoes }` |
| `listar_personagens_campanha` | membro | identificação para todos; recursos atuais e máximos dos outros só com a ocultação desligada; dados de cálculo e `resumoRecursos` só para mestre e dono; nunca a ficha inteira. Espectador recebe lista vazia |
| `atualizar_resumo_personagem` | dono ou mestre | máximo de PV, PE e SAN de ficha de Ordem, **com `rev`**; a revisão não sobe |
| `vincular_personagem` | dono ou mestre | só entra ficha de quem é mestre ou jogador da campanha; tira da campanha anterior; é o que o botão "Adicionar personagem" usa. Grava só colunas (e o manifesto, que acompanha a revisão) — a ficha não é lida nem reescrita |
| `ajustar_personagem` | dono ou mestre | um campo, por id, **com `rev`** e `operacaoId` opcional |
| `registrar_rolagem` | membro | idempotente pelo `rolagemId`; a campanha, o papel, o vínculo da ficha e a visibilidade são os do momento da gravação |
| `listar_rolagens` | membro | paginado **por cursor**; oculta do mestre não sai para jogador |
| `limpar_rolagens` | mestre | só daquela campanha; anota antes a hora da limpeza, que barra a repetição atrasada (`historico_limpo`) |
| `listar_documentos` | membro | filtrado no servidor |
| `salvar_documento` / `excluir_documento` | mestre | `visiveis` só aceita membros; criar é repetível com a mesma `operacaoId`; excluir aceita `visto` (o `rev` à vista) |
| `ler_imagem_documento` | quem pode ver o documento | permissão conferida de novo |
| `salvar_imagem_documento` | mestre | aceita `visto` (o `atualizadoEm` do documento à vista) |
| `listar_notas_mestre` / `salvar_nota_mestre` / `excluir_nota_mestre` | **mestre** | não existe variação para jogador; criar é repetível com a mesma `operacaoId`; editar e excluir aceitam `visto` (o `atualizadoEm` à vista) |
| `listar_combates` | membro autorizado | com `turno`; jogador não recebe o snapshot das criaturas nem `visiveis`; recursos de personagem pela regra dos cartões |
| `salvar_combate` / `excluir_combate` | mestre | `salvar_combate`, com `rev`, cria (repetível com a mesma `operacaoId`) e é o caminho das versões anteriores do site: preserva turno e `opId` guardados; excluir aceita `visto` (o `rev` à vista) e `minha` (o `opId` do lote desta tela ainda sem resposta: se só ele entrou depois do que ela via, ninguém mais mexeu, e não é conflito) |
| `atualizar_combate` | mestre | lote de operações, **com `rev` e `opId`**; tudo ou nada |

### As decisões do mestre (entrega em desenvolvimento)

```js
{ acao: "salvar_campanha", campanhaId, rev, visto: { config: 4 }, operacaoId: "op-...", dados: { visibilidade: "privado" } }
→ { ok: true, rev, dados: { nome, …, decisoes: { inicio, de: { assunto: [versão, operação] } } } }
→ { ok: true, repetida: true, … }                       // esta mesma decisão já tinha valido: nada é gravado
→ { ok: false, erro: "conflito", rev, dados: { … } }    // outra decisão veio depois: nada é gravado, e `dados` é como está
```

- **`visto`** diz a versão de cada assunto que a pessoa tinha na frente. Vem em `decisoes`, de `ler_campanha` e de cada gravação, só para o mestre. O que não estiver em `de` está em `inicio`. Os
  assuntos estão em [DATABASE.md](DATABASE.md). Com `visto`, a `rev` da campanha não decide: mudar o nome não derruba uma remoção de capa à espera.
- **`operacaoId`** é o da escolha, o mesmo em toda repetição dela. Quem repete manda também o mesmo `visto`: trocar pelo de agora seria decidir de novo.
- Vale também em `salvar_participantes`, `salvar_capa_campanha` e, ao ligar ou desligar, `salvar_hexatombe`, `salvar_hacking`, `salvar_perigos` e `viagem_operar`.
- **Sem `visto`** (o site da v10.0 e antes), vale a regra de sempre, pela `rev`. A proteção contra um pedido antigo depende de o site mandar os dois.
- `vincular_personagem` tem o `visto` dele, para pôr e para tirar: a revisão da ficha na lista de quem pede. A que mudou de mesa depois disso responde `conflito`. Tirar uma ficha que não está nesta campanha responde
  `{ ok: true, jaFora: true }`, sem mexer nela, esteja onde estiver.

**Criar** (`criar_campanha`, e um documento, nota ou combate novo) com `operacaoId`: repetido, responde `{ ok: true, repetida: true, igual, rev, editada, dados }` com o que já nasceu, sem
gravar. `igual: false` quer dizer que o conteúdo pedido agora é outro, e a página o leva como edição. Se o registro foi excluído depois: `{ ok: false, erro: "nao_encontrado", excluido: true }`,
a mesma resposta de editar um documento ou nota que não existe mais. Nenhum dos dois o recria.

### Excluir uma campanha (entrega em desenvolvimento)

```js
{ acao: "excluir_campanha", campanhaId }
→ { ok: true, dados: { estado: "concluida" } }
→ { ok: true, dados: { estado: "limpando" } }    // vale desde já; ainda há o que tirar
→ { ok: false, erro: "nao_encontrado" }          // não há mais nada, ou não é de quem pede
→ { ok: false, erro: "instalacao_incompleta", detalhe: "ABA.coluna" }   // não dá para saber o que é dela nesta aba: nem começa
```

Uma recusa ou uma falha antes da aceitação deixa a campanha inteira. Depois dela, a campanha responde `nao_encontrado` a todos (para quem a excluiu, com `excluindo: true`), e
pedir de novo continua a mesma exclusão. `listar_campanhas` também continua, em qualquer aparelho. Sem resposta, repetir é seguro. O contrato inteiro está em [DATABASE.md](DATABASE.md).

### Uma ação da mesa em várias partes (entrega em desenvolvimento)

Nas rotas `*_operar`, uma ação pode mexer na mesa e em várias fichas. São gravações separadas, e a execução pode acabar entre duas. O mesmo pedido de novo, com o mesmo `opId`:

| Como ela ficou | Resposta |
|---|---|
| Chegou ao fim | `{ ok: true, repetida: true }`; nada é aplicado |
| Parou, e o que falta não depende de dados | Segue nas fichas que faltam. Quem já recebeu não recebe de novo |
| Parou, e o resto dependia dos dados já rolados | `{ ok: false, erro: "parou_no_meio", motivo }`; o motivo diz quem já recebeu |
| Uma das fichas que ela alcança não se monta | `{ ok: false, erro: "ficha_ilegivel", motivo }`, com o nome dela, sem aplicar nada em ninguém. As ações que não mexem nela continuam |

- O terceiro caso é o de `gritoDeGuerra`, `conjurar` e `atacarInimigo` (Goblins), `habilidade` e `acao` (Oblívio) e, em Tormenta20, de tudo menos `recompensa`, `condicao`, `descanso` e `fimDeCena`.
- O que se vê é o que se prova: uma ficha que saiu da campanha, ou que já passou por muitas outras ações, não conta como faltando ([DATABASE.md](DATABASE.md), “O que uma ação em várias partes guarda”).
- Em Ordem II, a ação é refeita sobre a mesa de agora, com os dados da primeira vez, e as fichas que já a receberam ficam como estão. Se a ficha que já pagou não deixa refazer, a resposta é `dados_invalidos`, e o motivo diz quem recebeu.
- Em Hora de Aventura, o diário (`pendentes`) é terminado pela próxima chamada de quem estiver na mesa. Se uma ficha dele deixou de se montar, a parte dela espera, e o pedido repetido responde `parcial` até ela ser recuperada.
- A rolagem entra no histórico logo depois da primeira gravação da ação: a que não chegou a valer não aparece, e a que valeu aparece. Só falta se a execução acaba exatamente na gravação dela.
- `opId` novo é ação nova. O site só o repete enquanto a ação anterior, igual, estiver sem resposta.

### `ajustar_personagem`

```js
{ acao: "ajustar_personagem", personagemId, rev, campanhaId?,
  alvo: "status" | "atributo" | "recurso", itemId, campo, valor }
```

`campo` só aceita `atual` e `maximo` para status, `valor` para atributo e `atual`
para recurso (ficha de Ordem; `itemId` é `pv`, `pe`, `san` ou `pd`, piso −99). `valor`
precisa ser número — vazio, `null` ou texto responde `dados_invalidos` em vez de
virar 0. Com `campanhaId`, o personagem precisa continuar vinculado a ela
(`nao_encontrado` se não estiver). Alvo ou campo fora dessa lista responde
`dados_invalidos`. **Não é um caminho
paralelo mais frouxo** — é o mesmo controle de revisão sobre um payload menor.

Desde a v2.15 o ajuste lê a ficha inteira, conferida, e a grava de novo em blocos: o
pedido é pequeno, o conteúdo é um só. Ficha que não se monta não é ajustada
(`ficha_ilegivel`). Com `operacaoId`, o mesmo ajuste chegando de novo responde
`{ ok: true, repetida: true, dados: { valor } }` sem aplicar outra vez.

### `registrar_rolagem`

```js
{ acao: "registrar_rolagem", campanhaId, rolagemId, personagemId, tipo, nome, dados, visto? }
```

`visto` (entrega em desenvolvimento) é a última hora do servidor que a página conhecia quando rolou: `hora`, em milissegundos, nas respostas de `lote`,
`sincronizar_campanha`, `registrar_rolagem` e `limpar_rolagens`. Se o histórico foi limpo depois dela, a resposta é `historico_limpo`, com `dados.limpoEm`, e nada
é gravado. Quem tem certeza de que aquela rolagem nunca chegou manda de novo, com o mesmo `rolagemId` e `visto: limpoEm`; quem não tem, desiste. Sem `visto`, vale o comportamento antigo.

O `rolagemId` é gerado por quem rolou. **Nunca gere um id novo ao repetir o
envio**: é ele que impede a mesma rolagem de virar duas linhas. A resposta traz
`repetida: true`, em `dados`, quando o servidor reconhece a segunda chegada.

Quem grava é a execução que tem a trava, e nela se confere de novo: numa campanha excluída, ou de que o autor saiu, a resposta é `nao_encontrado`; com a
ficha já fora da mesa, `sem_permissao`; nada fica gravado. A visibilidade é a da configuração daquele momento.

A `visibilidade` **não é aceita do cliente**. Rolagem de jogador é sempre
pública na mesa; a do mestre segue a configuração da campanha.

`dados.oculta: true` (entrega em desenvolvimento) diz que o mestre rolou com as rolagens dele escondidas. Só esconde: chegando atrasada, a rolagem entra oculta mesmo que a campanha já as
mostre; de quem não é mais mestre, `sem_permissao`. O campo não é guardado com o resultado.

### `listar_rolagens`

```js
{ acao: "listar_rolagens", campanhaId, limite: 25, cursor? }
→ { ok: true, dados: {
      rolagens: [ { id, autorUserId, autor, personagemId, tipo, nome, oculta, criadoEm, resultado } ],
      fim: false,             // true quando não há mais nada antes desta página
      proximo: "…"            // o cursor da página seguinte; null quando acabou
   } }
```

A página seguinte é pedida **por cursor** (v2.16): mande de volta o `proximo` que
veio. Não é "pule 25" — é "mais velhas que esta", e por isso uma rolagem nova no
topo não empurra a paginação nem faz a última linha de uma página reaparecer na
seguinte.

O cursor é opaco: trate como texto e não o interprete. Ele vale enquanto a rolagem
que o gerou existir; limpar o histórico entre duas páginas devolve uma página vazia
com `fim: true`, que é o correto — o histórico acabou.

`limite` vai de 1 a 200 (padrão 25). O `pulo` da v2.15 continua aceito, para um
site que ainda não foi publicado com esta versão, e custa ler as linhas que ele
manda pular. **`total` não vem mais**: contar o que uma pessoa pode ver exigiria
varrer o histórico inteiro a cada página — ver [DATABASE.md](DATABASE.md).

### `sincronizar_campanha`

```js
{ acao: "sincronizar_campanha", campanhaId }
→ { ok: true, dados: { papel: "jogador", mestre: false,
      marcas: { campanha, membros, personagens, combates, documentos, rolagens, limpeza, … } } }
→ { ok: false, erro: "nao_encontrado" }   // esta conta não alcança mais a campanha
```

A pergunta leve da atualização automática. As marcas são carimbos opacos: compare
com as anteriores e, na parte que mudou, busque pelo caminho normal
(`ler_campanha`, `listar_personagens_campanha`, `listar_combates`,
`listar_documentos`, `listar_rolagens`). Com as marcas e o papel no cache, nenhuma
aba da planilha é lida. Uma marca que o cache perdeu é criada de novo na pergunta
de quem alcança a campanha (espectador: só as duas que ele recebe): a parte
é buscada uma vez, e só volta a ser quando mudar. Se o cache não a guarda, ela vira
`r` + o minuto atual, e a parte é buscada no máximo uma vez por minuto. A exceção é
`limpeza` (a última limpeza do histórico), que então não vem: diferente ou ausente, o que foi
pedido de `listar_rolagens` antes desta resposta pode ter sido apagado. `ler_campanha`
não cria: pode trazer `r…`, que a primeira pergunta troca. As que ela traz foram
lidas antes dos dados: o que mudar durante a leitura aparece na primeira pergunta. Ver
[CAMPAIGNS.md](CAMPAIGNS.md#atualização-automática).

### `ler_capa_campanha` / `salvar_capa_campanha`

```js
{ acao: "ler_capa_campanha", campanhaId }
→ { ok: true, dados: { imagem: "data:image/webp;base64,...", atualizadoEm, largura, altura } }
   // sem capa: imagem "", largura 0, altura 0

{ acao: "salvar_capa_campanha", campanhaId, imagem: "data:image/webp;base64,...", largura: 1500, altura: 500 }
→ { ok: true, dados: { existe: true, atualizadoEm, largura, altura } }

{ acao: "salvar_capa_campanha", campanhaId, imagem: "" }
→ { ok: true, dados: { existe: false } }
```

`imagem` precisa ser `data:image/(webp|jpeg|png|gif);base64,…`, com `largura` e `altura`
inteiras de 1 a 4096. Acima do limite da célula responde `dados_grandes` — nunca é
truncada. Só o mestre grava. A leitura passa por `contextoDaCampanha`: a capa de
campanha privada não sai para quem está de fora, nem pelo id direto. `ler_campanha`
diz se há capa (`capa: { existe, atualizadoEm, largura, altura }`) sem trazer a
imagem.

### `listar_personagens_campanha`

```js
{ acao: "listar_personagens_campanha", campanhaId }
→ { ok: true, config: { ocultarStatusJogadores: false }, dados: [ {
      id, nome, tipoFicha: "ordem" | "universal", classe, origem, ownerId, dono, fotoVersao, rev,
      souDono, detalhado, podeEditarRecursos, podeAbrirFicha, recursosVisiveis,

      // Ordem — mestre ou dono (detalhado):
      ordem: { ...dados de cálculo }, inventario: { itens }, resumoRecursos,
      // Ordem — outro jogador:
      ordem: { classe, trilha, nex, nivel, opcionais: { nexExperiencia } },
      recursos: [ { chave: "pv", rotulo: "PV", atual: 18, maximo: 32 } ],  // ou recursosPendentes: true
      // Universal:
      atributos: [ { id, nome, sigla, valor, dado } ],
      status: [ { id, nome, atual, maximo } ],
   } ] }
```

Com `recursosVisiveis: false` (ocultação ligada, personagem de outra conta),
`recursos` e `status` **não vêm** — não há o que esconder na tela.
`fichaIlegivel: true` (v2.15): a ficha daquele personagem não se montou; o cartão
vem só com a identificação, sem números e com `podeEditarRecursos: false`, e as
outras fichas da mesa carregam normalmente.
`recursosPendentes: true` quer dizer que a ficha de Ordem ainda não tem resumo
guardado. `podeEditarRecursos`, `podeAbrirFicha` e `recursosVisiveis` são rótulos
para a tela: `ajustar_personagem` e `ler_personagem` conferem de novo.

**Desde a v2.16 esta ação não abre ficha nenhuma.** Os campos acima saem da
projeção gravada junto com a ficha (a coluna `resumo`, em
[DATABASE.md](DATABASE.md)); só as fichas cuja projeção não vale é que são
remontadas. A resposta é a mesma de antes, menos a `foto`, que virou `fotoVersao`.

Consequência a conhecer: com a projeção em dia, o cartão continua de pé mesmo que
os blocos daquela ficha tenham se perdido — ele mostra os últimos números
confirmados. O erro aparece onde ele importa, ao abrir ou ajustar a ficha, que são
os caminhos que tocam o conteúdo. `fichaIlegivel: true` continua aparecendo quando
não há projeção que valha (ficha ainda no formato antigo, por exemplo).

### `atualizar_resumo_personagem`

```js
{ acao: "atualizar_resumo_personagem", personagemId, rev: 7, resumo: { pv: 32, pe: 9, san: null } }
→ { ok: true, rev: 7, dados: { mudou: true } }
→ { ok: false, erro: "conflito", rev: 8 }
```

Só ficha de Ordem (`dados_invalidos` na universal), só dono ou mestre da campanha
da ficha, revisão obrigatória. Grava o resumo dentro da ficha **sem subir a
revisão** — o resumo é derivado, e subir a revisão poria em conflito a ficha aberta
em outro aparelho. Inteiros de −999 a 99.999; `san` pode ser `null` ("Jogando sem
Sanidade"). O atual de cada recurso não entra: ele é lido de `ordem.recursos` na
hora.

### `listar_combates`

```js
{ acao: "listar_combates", campanhaId }
→ { ok: true, dados: [ {
      id, nome, estado: "preparando" | "ativo" | "encerrado", rev, criadoEm, atualizadoEm,
      turno: { rodada: 2, ativoId: "pt-..." },
      participantes: [ { id, tipo, nome, ordem, personagemId, recursos?, recursosPendentes? } ],
      visiveis: [ ...ids ]   // só para o mestre
   } ] }
```

O mestre recebe cada participante inteiro (a criatura com `snapshot` e `origemId`).
O jogador recebe de cada um só `id`, `tipo`, `nome`, `ordem` e `personagemId` (nulo
em criatura) e, em personagem, `recursos` pela regra dos cartões: os dos próprios
personagens sempre, os dos outros só com a ocultação desligada. As `condicoes`
(v2.19: `chave`, `nome`, `oficial`, `ativa`, `contagem`, `limite`, sem eventos)
seguem a mesma regra. Um combate em
andamento sem turno guardado (anterior à v2.12) vem com rodada 1 e o primeiro da
ordem.

### `atualizar_combate`

```js
{ acao: "atualizar_combate", campanhaId, combateId, rev: 14, opId: "lote-3f9c2a1b",
  ops: [
    { tipo: "iniciativa", participanteId: "pt-lia", valor: 18 },
    { tipo: "turno", direcao: "proximo" }
  ] }
→ { ok: true, rev: 15, avisos: [], dados: { ...combate como o mestre vê } }
→ { ok: true, repetida: true, rev: 15, dados: { ... } }                 // o mesmo opId de novo
→ { ok: false, erro: "conflito", rev: 15, dados: { ...estado atual } }  // o combate mudou
→ { ok: false, erro: "dados_invalidos", indice: 1, motivo: "estado" }
```

| operação | campos | regra |
|---|---|---|
| `iniciativa` | `participanteId`, `valor` | número de verdade (texto é recusado), até ±9999 |
| `criatura_status` | `participanteId`, `statusId`, `valor` | só criatura; muda o snapshot **deste** combate, de 0 ao máximo (sem máximo, até 999.999) |
| `criatura_instancia` (v2.28) | `participanteId`, `chave`, `valor` | só criatura; o estado **desta** ocorrência em `snapshot.instancia`: `estado:<id>` (inteiro de 0 ao máximo de um estado que a ficha tem), `uso:<id>` (inteiro 0–999), `marcador:<id>` (booleano), `enigma` (booleano), `nota` (texto até 1000). Ocorrência que já saiu é ignorada, sem recusar o lote |
| `turno` | `direcao`: `"proximo"` ou `"anterior"` | só com o combate `ativo`; voltar do primeiro turno da rodada 1 não muda nada e devolve o aviso `{ aviso: "inicio" }` |
| `estado` | `valor`: `"ativo"` ou `"encerrado"` | só `preparando → ativo → encerrado`; iniciar põe rodada 1 e o primeiro da ordem; pedir o estado atual não é erro |
| `adicionar` | `participantes` | personagem só da mesa e sem repetir; criatura entra como snapshot; até 200 no combate |
| `remover` | `participanteId` | tirar quem tem o turno passa a vez a quem vinha depois; tirar quem já saiu não é erro |
| `renomear` | `nome` | até 120 caracteres, não vazio |
| `visiveis` | `lista` | ids de usuário; quem não é da mesa é descartado |

- `opId`: 8 a 80 caracteres `[A-Za-z0-9_-]`, **o mesmo em toda repetição** do
  lote. O servidor guarda os 40 últimos com o combate e confere o `opId` **antes**
  da revisão: o lote que já entrou subiu a revisão, e a segunda chegada dele
  pareceria um conflito.
- Até 100 operações por lote, aplicadas em ordem e **todas ou nenhuma**.
- Só o mestre (`exigirMestre`).
- Desde a v2.19, um lote que começa o turno de um personagem com morrendo,
  enlouquecendo ou contador da mesa ativo grava também o início de turno na ficha
  dele, depois de gravar o combate (ver [CAMPAIGNS.md](CAMPAIGNS.md#condições-pelo-turno-do-combate-v219)).
  Uma ficha que não se monta não é tocada, e `avisos` traz
  `{ aviso: "condicao_nao_contada", personagemId }`.
- Se a execução acabou depois de gravar o combate e antes das fichas, o mesmo lote de
  novo conta o turno nas que ninguém gravou desde então (entrega em desenvolvimento), e a
  resposta repetida também traz `avisos`. Vale enquanto ele for o último lote do combate.

As regras de turno estão em [CAMPAIGNS.md](CAMPAIGNS.md#turnos-e-rodadas).

Operação `{ tipo: "config", mostrarVidaCriaturas: boolean }` (v2.20): só o mestre.
O combate devolvido ganha `config` e, para jogadores, `ativo { participanteId, tipo,
nome }` e — só com a configuração ligada — `vida { atual, maximo }` nas criaturas.

### `efeito_personagem` (v2.20)

`{ campanhaId, personagemId, operacaoId, op, ... }`, repetível pela `operacaoId`
(o mesmo pedido não aplica duas vezes). `op`:

- `aplicar` — `efeito` (uma instância, ver CHARACTER_SCHEMA.md) e, opcional,
  `encerrar` (id da aplicação que a repetição substitui). O servidor normaliza os
  modificadores, recusa modelos de rastreador (morrendo, enlouquecendo,
  inconsciente, perturbado) e imunidade (`dados_invalidos`, `motivo: "imune"`), e
  grava `aplicadoPor`/`aplicadoEm` pela sessão;
- `renovar` — `efeitoId`, `duracao` e, opcional, `visto`;
- `encerrar` — `efeitoId`;
- `rastreador` — `chave` (`morrendo`, `enlouquecendo`, `inconsciente`,
  `perturbado`) e, opcionais, `encerrar` e `visto`.

`visto: { valendo, desde }` (entrega em desenvolvimento) é como o contador ou o efeito estava para quem
pediu. Se ele foi ligado, renovado ou encerrado depois, `conflito`, sem gravar: um pedido atrasado não
liga de novo o que já acabou.

Dono ou mestre da campanha; outro jogador recebe `nao_encontrado`, mesmo
trocando o id. Grava pela mesma gravação da ficha (revisão, blocos, projeção).

### O resumo de Ordem que os colegas recebem (v2.21)

`listar_personagens_campanha` manda, para quem não é dono nem mestre, só
`{ classe, trilha, nex, nivel, estagio, opcionais: { nexExperiencia } }` do bloco de
Ordem — o estágio entrou para o cartão mostrar "Sobrevivente · Estágio 3". Escolhas,
trajetória e sacrifícios continuam fora.

### `ler_imagem_do_turno` (v2.20)

`{ campanhaId, combateId }` → `{ participanteId, tipo, imagem, versao }` de quem tem
o turno: a foto do personagem ou a imagem da criatura. Só para quem pode ver o
combate, e só com o combate em andamento. O nome não vem: já está no combate.

`participanteId` e `versao`, no pedido, dizem que imagem a tela já tem. Se a vez e a
versão ainda são essas, volta `{ participanteId, tipo, versao, mesma: true }`, sem a
imagem. Nenhum dos dois escolhe a imagem: ela é sempre a de quem está com a vez.

O site só usa esta ação para uma criação da biblioteca e para o personagem que
ficou no combate depois de sair da mesa. A foto de quem está na mesa vem por
`ler_fotos`, com a `fotoVersao` que `listar_personagens_campanha` traz.

---

## Segurança — o contrato

O frontend roda no navegador de outra pessoa. Pode ser lido inteiro, alterado
pelo console e chamado por fora da interface. Então:

1. **O `ownerId` nunca vem do pedido.** É derivado da sessão, no servidor.
2. **Toda leitura e toda gravação conferem o dono**, mesmo que a tela já tivesse
   escondido o botão. Esconder é conveniência visual; recusar é no servidor.
3. **Trocar o id no pedido não abre o registro de outra conta.**
4. **Token expirado ou inexistente não funciona**, e a resposta é a mesma nos
   dois casos.
5. **A senha existe só no Apps Script.** O navegador guarda o token de sessão e
   os dados públicos do perfil — nunca senha, hash, sal ou segredo.
6. **Estar logado na tela não é autorização.** Se este frontend inteiro fosse
   adulterado, o servidor continuaria recusando o que precisa recusar.
7. **Papel de campanha vem do banco.** Mandar `papel: "mestre"` ou
   `ehMestre: true` no corpo não promove ninguém.
8. **Ser mestre dá acesso à FICHA vinculada, não à conta.** O `ownerId` nunca
   muda, e apagar ou duplicar o personagem de outra pessoa continua fora de
   alcance.
9. **O que a pessoa não pode ver não sai do servidor.** Recursos escondidos pelo
   mestre, snapshot de criatura, notas, documentos não liberados e rolagens ocultas
   não chegam ao navegador — `display: none` nunca é a proteção.

Essas nove linhas são o que os testes de segurança conferem, entre as 447
verificações de `testes/executar-backend.js`. A matriz completa está em
[PERMISSIONS.md](PERMISSIONS.md).
