# O banco

## Console administrativo — entrega em desenvolvimento

Duas abas, criadas por `configurarAdministrador()` ou `setupRama()`:

- **ADMIN_OPERACOES** — uma linha por operação confirmada, com a marca dos argumentos, o
  estado e o resultado. É o que impede aplicar duas vezes e permite retomar uma rotina.
- **ADMIN_AUDITORIA** — autor, data do servidor, ação, alvo, operação, resultado e o antes e o
  depois resumidos. Só recebe linhas.

Nenhuma das duas guarda senha, token, código completo ou conteúdo de ficha.

Propriedades do script: `RAMA_ADMIN_CONTA` (o id da conta), `RAMA_ADMIN_CREDENCIAL` (a senha
derivada, com salt próprio), `RAMA_ADMIN_ELEVACOES`, `RAMA_ADMIN_FREIO` e `RAMA_ACESSO_SKINS`
(o acesso das skins mudado pelo console; vale sobre o catálogo).

## Regras da mesa (Ordem I) — entrega em desenvolvimento

Nenhuma aba nova (**`setupRama()` não é necessário**). O `dadosJson` da
campanha pode trazer `regrasOrdem: { operacoes, historico }` — operações
`{ id, alvo, valor | operacao: "multiplicar", fator | operacao: "formula",
formula, arredondar?, motivo, ativo? }` e até 60 linhas de histórico
`{ em, autor, papel, mudancas }`. Na ficha, `ordem.ajustes` aceita as mesmas
operações (os ajustes antigos continuam `{ id, alvo, valor, motivo, manual }`)
e `ordem.heranca` guarda a modalidade por valor. Nenhum resultado é gravado;
nenhum registro antigo é regravado.

## TUTORIAIS_PROGRESSO — entrega em desenvolvimento

Criada por `setupRama()`. Uma linha por conta, tutorial e capítulo
(`id` = os três juntos): `roteiro, tentativa, rev, situacao, etapa, feitasJson,
iniciadoEm, atualizadoEm, concluidoEm`. As pesadas são `opsJson` (as últimas
operações, contra repetição) e `dadosJson` (as fichas de exercício e, em Ordem, o
rascunho da criação e os planos; em BRUTAL, o rascunho e o Thriller fictício). Separada de
`preferenciasJson`: concluir o tutorial inicial ou trocar o tema não mexe nela.

## Ações Homebrew nas fichas de sistema — v9.35

Nenhuma aba nova. O item Universal com ações, numa ficha de sistema, fica
em `inventario.itens` (o inventário comum de toda ficha), com
`universal.estado.usos`. Os recursos gastos ou recuperados são os do
bloco do sistema (`ordem.recursos`, `tormenta20.recursos`,
`goblins.ferimentos`, `vampiro.vitalidade`…).

## Opções das variantes de Goblins — v9.33

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `pokepraga` e
`receita`. Na ficha de Goblins, `goblins.homebrew.pragas` e
`goblins.homebrew.receitas` guardam as cópias; `pragas[].bicho`,
`encontrada.bicho` e as chaves de `vale.pratos` aceitam essas chaves
(`hbgp-…`, `hbgr-…`). Opcional.

## Modelos de mesa de BRUTAL — v9.32

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `assassino`,
`ameaca` e `apavoro`. No estado da mesa, `homebrew.assassinos`,
`homebrew.ameacas` e `homebrew.apavoros` guardam as cópias;
`assassino.modelo`, `assassino.ameacas` e `assassino.apavoro` aceitam as
chaves (`hbbk-…`, `hbbm-…`, `hbbp-…`). Opcional.

## Habilidade Homebrew de Oblívio — v9.31

Nenhuma aba nova. Registro do tipo `habilidade` (subtipo `habilidade`),
com `modelo.def` = `{ acao, limite, vezes, custo, alvo, requisitos }` e o
texto na descrição. Na ficha de Oblívio, `oblivio.homebrew.habilidades`
guarda as cópias; `habilidades[].chave` aceita as chaves `hboh-…`.
Opcional.

## Magia e Técnica Homebrew de Goblins — v9.30

Nenhuma aba nova. Registros do tipo `habilidade`: subtipo `magia`
(`modelo.def` = `{ r0..r3, e0..e3 }`, o texto e o efeito de cada
resultado) e `tecnica` (`{ uso }`, com o texto na descrição). Na ficha de
Goblins, `goblins.tecnicasHb` lista as técnicas concedidas;
`goblins.homebrew.magias` e `goblins.homebrew.tecnicas` guardam as
cópias; `escolhas.magias` aceita as chaves `hbgm-…`. Opcional.

## Poder de Disciplina Homebrew de Vampiro — v9.29

Nenhuma aba nova. O registro é do tipo `habilidade` (subtipo
`disciplina`), com `modelo.def` = `{ disciplina, nivel, checagens,
atributo, duracao, requisitos }`. Na ficha de Vampiro,
`vampiro.homebrew.poderes` guarda as cópias; `poderes[].chave` aceita
essas chaves (`hbvq-…`). Opcional.

## Ficha de Conhecimento Homebrew de Vampiro — v9.27

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `conhecimento`.
Na ficha de Vampiro, `vampiro.homebrew.fichas` guarda as cópias;
`fichas[].ficha` aceita essas chaves (`hbvf-…`). Opcional.

## Perfil e Ocupação Homebrew de Ordem II — v9.21

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `perfil`. Na
ficha de Ordem II, `ordem2.homebrew` guarda as cópias (`perfis`,
`ocupacoes`); `perfil` e `ocupacao.id` aceitam essas chaves. Opcional.

## Clã, Predador, Disciplina e Vantagem Homebrew de Vampiro — v9.20

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `cla`, `predador`,
`disciplina` e `vantagem`. Na ficha de Vampiro, `vampiro.homebrew` guarda
as cópias (`clas`, `predadores`, `disciplinas`, `vantagens`); `cla`,
`predador`, as chaves de `disciplinas`, `poderes[].chave` e
`vantagens[].chave` aceitam essas chaves. Opcional.

## Papel, Motivação, Mazela e Fardo Homebrew de Oblívio — v9.19

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `papel`,
`motivacao`, `mazela` e `fardo`. Na ficha de Oblívio, `oblivio.homebrew`
guarda as cópias (`papeis`, `motivacoes`, `mazelas`, `fardos`); `papel`,
`motivacao.chave`, `mazelas[].chave`, `fardos[].chave` e as Habilidades
`<papel>-h…` aceitam essas chaves. Opcional.

## Arquétipo e Estilo Homebrew de BRUTAL — v9.18

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `arquetipo` e
`estilo`. Na ficha de BRUTAL, `brutal.homebrew` guarda a cópia do
Arquétipo (`hbba-…`) e dos Estilos Homebrew dele (`hbbe-…`). No estado da
mesa de BRUTAL (`CAMPANHA_BRUTAL`), `homebrew` guarda as mesmas cópias.
Opcional.

## Ocupação e Descritor Homebrew de Malditos Goblins — v9.17

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `ocupacao` e
`descritor`. Na ficha de Goblins, `goblins.homebrew` guarda as cópias
(`ocupacoes` com chave `hbgo-…`, `descritores` com `hbgd-…`); `ocupacao`,
`descritor` e `epicas[].ocupacao` aceitam essas chaves. Opcional.

## Magia e Poder Homebrew de Tormenta20 — v9.14

Nenhuma coluna nova: continuam na coluna `habilidade` do `HOMEBREW`
(`modelo.subtipo` igual a `magia` ou `poder`). Na ficha de Tormenta20,
`tormenta20.homebrew` ganhou `magias` (chave `hbmg-…`) e `poderes`
(chave `hbpd-…`); `magias[].id`, `poderes[].id` e o poder escolhido num
nível aceitam essas chaves. Opcional.

## Tipos Homebrew de Tormenta20 — v9.13

Nenhuma coluna nova. As definições guardadas (no `HOMEBREW` e nas cópias
em `tormenta20.homebrew`) aceitam `acao` nos poderes e habilidades,
`escolhas` do tipo `magia` e `variantes` na raça. Tudo é opcional.

## Classe Homebrew de Tormenta20 — v9.12

Nenhuma aba nova. A classe de T20 usa a coluna `classe` do `HOMEBREW`
(com `modelo.sistema` igual a `tormenta20`). Na ficha de Tormenta20,
`tormenta20.homebrew.classes` guarda as cópias (chave `hbcl-…`), e
`niveis[].classe` aceita essas chaves. Opcional: nada existente muda.

## Origem e Divindade Homebrew de Tormenta20 — v9.11

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `divindade`; a
origem de T20 usa a coluna `origem` (com `modelo.sistema` igual a
`tormenta20`). Na ficha de Tormenta20, `tormenta20.homebrew` ganhou
`origens` (chave `hbor-…`) e `deuses` (chave `hbdv-…`), e `origem.id` e
`divindade.id` aceitam essas chaves. Tudo é opcional.

## Raça Homebrew de Tormenta20 — v9.10

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `raca`
(`modelo.sistema` igual a `tormenta20`, `modelo.grupo` igual a
`estrutural`). Na ficha de Tormenta20, `tormenta20.homebrew.racas` guarda
a cópia da raça Homebrew usada (chave `hbr-…`), e `tormenta20.raca.id`
aceita essa chave. É opcional: as fichas existentes não mudam.

## Origem e Trilha Homebrew de Ordem — v9.9

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `origem` e
`trilha` (`modelo.grupo` igual a `estrutural`). Na ficha de Ordem,
`ordem.homebrew` ganhou `origens` e `trilhas` (cópias, chaves `hbo-…` e
`hbt-…`), e `ordem.origem` / `ordem.trilha` aceitam essas chaves. Tudo é
opcional: nada existente muda.

## Elemento e Classe Homebrew de Ordem — v9.8

Nenhuma aba nova. No `HOMEBREW`, a coluna `tipo` aceita `classe` e
`elemento`, com `modelo.grupo` igual a `estrutural`. Na ficha de Ordem:
- `ordem.homebrew = { versao, classes: { hbc-…: def }, elementos: { hbe-…: def } }`
  guarda as cópias usadas;
- os blocos de ritual, criatura e item podem trazer `elementosHomebrew`;
- `ordem.afinidade.elemento` aceita uma chave `hbe-…`.

Tudo é opcional: nada existente muda.

## Homebrew por sistema — v9.7

Nenhuma aba nova (**`setupRama()` não é necessário**). O `dadosJson` do
`HOMEBREW` pode trazer `sistema`, `modelo: { versao, sistema, grupo,
subtipo, def }` e `universal: { versao, rotuloTipo, campos, valores, acoes }`.
Os registros antigos não são regravados.

Na ficha, um item do inventário pode trazer `universal`, com
`estado.usos[chaveDaAcao]` guardando os usos gastos.

## Pacotes de Homebrew — v9.6

**Rode `setupRama()`**: são cinco abas novas.

| Aba | O que guarda |
|---|---|
| `PACOTES_HOMEBREW` | Metadados leves: `id, ownerId, sistema, nome, visibilidade, estado, rev, qtd, tiposJson, temCapa, codigoHash, codigoEm, opCriacao, criadoEm, atualizadoEm`. As pesadas são `descricao` e `opsJson`. `codigoHash` é só o hash do código. `estado` = `montando` enquanto uma gravação troca as entradas. |
| `PACOTES_HOMEBREW_ENTRADAS` | Uma linha por entrada: `id, pacoteId, ownerId, tipo, nome, ordem, origemId, copiadoEm, origemAtualizadaEm, dadosJson` (a cópia). |
| `PACOTES_HOMEBREW_IMAGENS` | A imagem copiada da criação (`imagem` + `imagemCont` + `miniatura`; de qualquer tipo desde a v9.14), lida por `ler_imagens_pacote` pela entrada — nunca pela original. |
| `PACOTES_HOMEBREW_CAPAS` | A capa 320 × 480 (`imagem` + `imagemCont`). |
| `PACOTES_HOMEBREW_IMPORTACOES` | Recibos: `id, pacoteId, entradaId, userId, homebrewId, opId, criadoEm`. |

As cópias importadas são linhas novas do `HOMEBREW` (privadas) com
`dadosJson.pacote = { id, entradaId, nome, rev, importadoEm }`. Nada
existente muda, e `PLANOS_EVOLUCAO` continua igual.

## Ordem Paranormal · Ramificação — v9.5

Aba nova **`PLANOS_EVOLUCAO`** (`personagemId`, `ownerId`, `atualizadoEm`,
`rev`, `opsJson`, `dadosJson`; chave `personagemId`; **rode `setupRama()`**).
Uma linha por ficha de Ordem com os planos de evolução do dono (até 8). As
cópias de ritual vão como referência (`compacto`, `origemCatalogoId`,
`elemento`) e são refeitas pelo catálogo no navegador. Excluir a ficha apaga a
linha.

Na ficha, o bloco `ordem` ganha `ramificacao` (`planoId`, `nomePlano`, `tipo`,
`ativadoEm`, `processado`, `recibos[]`, `pendentes[]`, `ultimoResumo`,
`pausado`), e cada registro de `ordem.escolhas` pode ter `procedencia`. Tudo
opcional: fichas antigas não mudam e o schema não sobe.

## Ordem Paranormal RPG II · regras unificadas — v9.4

Nenhuma aba nova (**`setupRama()` não é necessário**). O bloco `ordem2` da ficha
troca `perfilRegras` por `regras` + `versaoRegras` (+ `migracao` com o perfil
antigo e os avisos); perícias ganham `origens` (os caminhos antigos dos ganhos,
quando houve alias); a procedência ganha `origem` e `habilidadesOriginais`.
`CAMPANHA_ORDEM2.dadosJson` troca `perfil` por `regras` + `versaoRegras` (+
`migracao` com as pendências). A conversão é feita ao ler e gravada na próxima
escrita normal — nenhum dado é apagado.

## Ordem Paranormal RPG II · evolução e paranormal — v9.2

Nenhuma aba nova (**`setupRama()` não é necessário**). `CAMPANHA_ORDEM2.dadosJson`
ganha `modulos` (`evolucao`: modo, PV/PD por escolha, teto; `paranormal`:
ativo, atributo, perícia, DTs, custos, forçar) e `paranormal` (biblioteca do
Mestre, pendências, histórico). O bloco `ordem2` da ficha ganha `evolucao`
(`nex`, `pendente`, `registros` com os ganhos — separados dos valores impressos
em `base`) e `paranormal` (`rituais` copiados da biblioteca, `emAndamento`,
`ativos`, `historico`); habilidades ganhas por evolução levam
`origemEvolucao`. A projeção (`resumoParaMesa`) leva o resumo dos dois. Fichas
antigas normalizam com os blocos vazios (nada migra nem se perde).

## Ordem Paranormal RPG II · procedimentos — v9.1

Nenhuma aba nova (**`setupRama()` não é necessário**). `CAMPANHA_ORDEM2.dadosJson`
ganha o campo `proc` (versão 1): o pacote e a cena carregados, a rodada da cena
e as já encerradas, presentes, número de jogadores, pontos anunciados, flags,
pistas do grupo, ligações de anexos, itens de cena, posse e cargas das
ferramentas, compêndio (portador, permitidos, marcas), as instâncias de desafio
(com o `segredo` — senha, resposta, ordem — que só o Mestre recebe), tabelas por
rodada, quem causou dano em cada rodada, agarres, encontro (ondas geradas,
bloqueio), perseguição, esconderijo e recursos de cena. O **conteúdo** do
pacote (pontos, pistas, contexto, soluções) não é gravado: é hidratado do
arquivo `Ordem2Pacotes` do Apps Script a cada leitura/operação; só os pontos
que o Mestre editou ficam no estado (`editado: true`). As descobertas guardam
também `anexo`, `ferramenta`, `conjuntos` (rádio), `area` (laser) e `sucesso`
(laboratório). Revelar uma pista com anexo ligado a um documento acrescenta
contas ao `CAMPANHA_DOCUMENTOS.visiveisJson` daquele documento (nunca remove;
`rev` sobe). Uma criatura de Homebrew pode ter `sistema: "ordem2"` com o bloco
`ordem2` (o resumo da biblioteca leva os PV).

## Ordem Paranormal RPG II — v9.0

> **Atualizando para a v9.0:** crie o arquivo `Ordem2` com `backend/Ordem2.gs`,
> troque `Sistemas.gs`, `Dados.gs` e `Campanhas.gs`, rode **`setupRama()`** uma
> vez (cria a aba `CAMPANHA_ORDEM2`; repetir não muda nada) e crie uma nova
> versão da implantação.

**CAMPANHA_ORDEM2** — `campanhaId · atualizadoEm · rev · opsJson · dadosJson`
(leves: as três primeiras; pesada: `dadosJson`). `dadosJson` é a mesa
normalizada por `RAMAOrdem2Mesa` (cópia fiel de `js/ordem2/mesa.js` em
`Ordem2.gs`): perfil e ambientação, missão e cena, combate em fases (NPCs com
bloco próprio), investigação (pistas e notas privadas), pedidos, ajudas, testes
aguardando escolhas, reserva do grupo, rolagens e registros. `opsJson`: os
últimos 160 `opId`. As fichas continuam em `PERSONAGENS` (bloco `ordem2`), e o
que a mesa muda nelas leva o `opId` no bloco; a projeção do painel ganha o
bloco `ordem2` (`resumoParaMesa`, calculado no servidor). A parte de
sincronia é `ordem2`.

## Tormenta20 — v8.0

> **Atualizando para a v8.0:** crie os arquivos `Tormenta20` e
> `Tormenta20Dados` com `backend/Tormenta20.gs` e `backend/Tormenta20Dados.gs`,
> troque `Sistemas.gs`, `Dados.gs`, `Campanhas.gs` e `Codigo.gs`, rode
> **`setupRama()`** uma vez (cria a aba `CAMPANHA_TORMENTA20`; repetir não muda
> nada) e crie uma nova versão da implantação.

**CAMPANHA_TORMENTA20** — `campanhaId · atualizadoEm · rev · opsJson · dadosJson`
(leves: as três primeiras; pesada: `dadosJson`). `dadosJson` é a Mesa
normalizada por `RAMATormenta20Mesa` (cópia fiel de `js/tormenta20/mesa.js` em
`Tormenta20.gs`): dia e cena, regras da campanha (parceiros vulneráveis, avanço
por marcos, custo de vida), combate (participantes: PCs por id da ficha e
ameaças como ocorrências independentes com PV, PM, condições e recargas
próprias; ordem, rodada, vez, surpresa), encontros salvos, desafios, tesouros
rolados (por `opId`), distribuições, perigos complexos em andamento, notas do
mestre e registro. `opsJson` guarda os últimos `opId` aplicados.

As fichas continuam em `PERSONAGENS` (o bloco `tormenta20`); a projeção do
painel ganha o bloco `tormenta20` (`resumoParaMesa`, calculado no servidor).
Rolagens do servidor entram em `CAMPANHA_ROLAGENS` (id `t20-<opId>-<sufixo>`,
sem duplicar). Ameaças de Tormenta20 do Homebrew ficam em `HOMEBREW`
(`tipo: "criatura"`, `sistema: "tormenta20"`, bloco `tormenta20`).

## BRUTAL — v7.0

> **Atualizando para a v7.0:** crie o arquivo `Brutal` com `backend/Brutal.gs`,
> troque `Sistemas.gs`, `Dados.gs` e `Campanhas.gs`, rode **`setupRama()`** uma
> vez (cria a aba `CAMPANHA_BRUTAL`; repetir não muda nada) e crie uma nova
> versão da implantação.

**CAMPANHA_BRUTAL** — `campanhaId · atualizadoEm · rev · opsJson · dadosJson`
(leves: as três primeiras; pesada: `dadosJson`). `dadosJson` é o Thriller
normalizado por `RAMABrutalMesa` (cópia fiel de `js/brutal/mesa.js` em
`Brutal.gs`): sessão, cena, o Assassino, a Pilha e os Pontos de Horror da
Diretora, o Descarte, as lacunas configuradas, as Vantagens da mesa, o estado
de jogo de cada Sobrevivente (por id da ficha), o Encontro, testes pedidos,
decisões, rolagens e os registros público e privado. `opsJson` guarda os
últimos 120 `opId` aplicados. Quando não cabe na célula, registros e rolagens
mais antigos cedem primeiro. Trocar o sistema não apaga a linha.

As fichas continuam em `PERSONAGENS` (o bloco `brutal`: quem a Sobrevivente é,
não o jogo); a projeção do painel ganha `tipo: "brutal"` e o bloco `brutal`
(`resumoParaMesa`). Rolagens feitas pelo servidor entram em
`CAMPANHA_ROLAGENS` (`tipo: "brutal"`).

## Malditos Goblins — v6.0

> **Atualizando para a v6.0:** crie o arquivo `Goblins` com `backend/Goblins.gs`,
> troque `Sistemas.gs`, `Dados.gs` e `Campanhas.gs`, rode **`setupRama()`** uma
> vez (cria a aba `CAMPANHA_GOBLINS`; repetir não muda nada) e crie uma nova
> versão da implantação.

**CAMPANHA_GOBLINS** — `campanhaId · atualizadoEm · rev · opsJson · dadosJson`
(leves: as três primeiras; pesada: `dadosJson`). `dadosJson` é o Covil
normalizado por `RAMAGoblinsMesa` (cópia fiel de `js/goblins/mesa.js` em
`Goblins.gs`): regras da campanha, dia, combate (participantes com `null` para
atributo inexistente, proteção à parte, efeitos, ordem, rodada, ações
demoradas, efeitos da mesa), sorteios, masmorras, Bando Rival, negociações,
notas e registro. Quando não cabe na célula, o registro e os sorteios mais
antigos cedem primeiro. Trocar o sistema não apaga a linha.

As fichas continuam em `PERSONAGENS` (o bloco `goblins`); a projeção do painel
ganha `tipo: "goblins"` e o bloco `goblins` (`resumoParaMesa`). Rolagens feitas
pelo servidor (ataques e magias de jogador, Grito de Guerra) entram em
`CAMPANHA_ROLAGENS` como as do navegador.

## Vampiro — v5.0

> **Atualizando para a v5.0:** crie o arquivo `Vampiro` com `backend/Vampiro.gs`,
> troque `Sistemas.gs`, `Dados.gs` e `Campanhas.gs`, rode **`setupRama()`** uma
> vez (cria a aba `CAMPANHA_VAMPIRO`; repetir não muda nada) e crie uma nova
> versão da implantação.

**CAMPANHA_VAMPIRO** — `campanhaId · atualizadoEm · rev · opsJson · dadosJson`
(leves: as três primeiras; pesada: `dadosJson`). `dadosJson` é a crônica
normalizada por `RAMAVampiroCronica` (cópia fiel de `js/vampiro/cronica.js` em
`Vampiro.gs`): época, sessão e noite, história, cena (tipo, modo, turno),
Princípios, coterie (tipo, membros, Domínio, Antecedentes e Defeitos), PNs
(modelo copiado, visível ou não, notas públicas e privadas), grupos,
relações (o Mapa de Relacionamentos, por id), conflitos, testes estendidos,
Memoriam, favores e o registro (até 300 linhas; cede primeiro quando a célula
enche). `opsJson` guarda os últimos 80 `opId` aplicados.

As fichas de Vampiro continuam em `PERSONAGENS` (o bloco `vampiro` dentro da
ficha); a projeção do painel ganha `tipo: "vampiro"` e o bloco `vampiro`
calculado no servidor.

## O sistema da campanha — v4.0

Nenhuma aba ou coluna nova: o sistema mora no `dadosJson` da linha de
**CAMPANHAS**, junto da descrição — `sistema` (`ordem`, `oblivio`, `vampiro`,
`universal`) e, depois de uma troca, `sistemaDesde` (quando). `listar_campanhas`
e `ler_campanha` já liam esse JSON; nenhuma leitura nova.

Campanha sem `sistema` (anterior à v4.0) não é reescrita por ler: o sistema sai
da regra de compatibilidade (`Sistemas.gs`) e só fica escrito na próxima
gravação das configurações. A coluna `CAMPANHA_OBLIVIO.ativo` (a chave da v3.0)
continua onde está, lida só por essa regra; gravar a mesa não a muda mais.

Trocar o sistema não apaga linha nenhuma: `CAMPANHA_HEXATOMBE`,
`CAMPANHA_HACKING`, `CAMPANHA_PERIGOS`, `CAMPANHA_OBLIVIO` e os combates ficam
como estão, e voltam a responder quando a campanha voltar ao sistema dono deles.

## Oblívio — v3.0

> **Atualizando para a v3.0:** crie o arquivo `Oblivio` com `backend/Oblivio.gs`,
> troque `Dados.gs`, `Codigo.gs` e `Campanhas.gs`, rode **`setupRama()`** (cria a
> aba `CAMPANHA_OBLIVIO`; repetir não muda nada) e crie uma nova versão da
> implantação. Nada existente é convertido nem apagado.

**CAMPANHA_OBLIVIO** — `campanhaId · ativo · atualizadoEm · rev · opsJson ·
dadosJson`. Uma linha por campanha, criada na primeira gravação da Testemunha.
`dadosJson` é a mesa normalizada por `RAMAOblivioMesa` (cópia fiel de
`js/oblivio/mesa.js` em `Oblivio.gs`): partida, Missão e missões concluídas, cena
(tipo, rodada, turno, Ordem de Ação, Tensão), fileiras, Farol, encontro (instâncias
de Ameaça, Proteção por alvo, analisados, ataques pendentes), Buraco e até 200
linhas de registro. `opsJson` guarda os últimos 80 `opId`. A coluna leve `ativo`
responde a `ler_campanha` sem abrir o estado.

As fichas de Oblívio continuam em `PERSONAGENS` (o bloco `oblivio` dentro da
ficha; ver [CHARACTER_SCHEMA.md](CHARACTER_SCHEMA.md)); a projeção (`resumo`)
ganha `tipo: "oblivio"`.

## Viagens nas estradas (Arquivos Secretos 11) — entrega em desenvolvimento

> **Atualizando:** troque `Ordem.gs`, `Dados.gs`, `Sistemas.gs`, `Campanhas.gs`
> e `Codigo.gs`, rode **`setupRama()`** (cria a aba `CAMPANHA_VIAGENS`; repetir
> não muda nada) e crie uma nova versão da implantação.

**CAMPANHA_VIAGENS** — `campanhaId · ativo · atualizadoEm · rev · opsJson ·
dadosJson`. Uma linha por campanha, criada na primeira operação do mestre.
`dadosJson` é o estado normalizado por `RAMAViagens` (cópia fiel de
`js/ordem/viagens.js` dentro de `Ordem.gs`): até 8 viagens (etapas, veículos com
vínculo opcional a um veículo operacional de ficha, encontros, acidentes,
registros de perda e dano, testes estendidos, trechos; numa delas, `carcacas`)
e até 100 linhas de histórico com autor, efeitos e o resultado gravado. Cede o
histórico e os encontros de viagens antigas quando não cabe na célula.
`opsJson` guarda os últimos 80 `opId`. A campanha ganha `limiteDeDados` no
`dadosJson` (Limite de Dados nas ameaças).

Nas fichas: `ordem.arquivo11` (temporários do Sonnenblume com origem e missão,
o Apfelstrudel) — schema 38.

## Arquivos Secretos 5 e perigos complexos — v2.48

> **Atualizando para a v2.48:** troque `Codigo.gs`, `Campanhas.gs` e `Dados.gs`,
> rode **`setupRama()`** (cria a aba `CAMPANHA_PERIGOS`; repetir não muda nada) e
> crie uma nova versão da implantação. Nada existente é convertido nem apagado.

**CAMPANHA_PERIGOS** — `campanhaId · ativo · atualizadoEm · rev · opsJson ·
dadosJson`. Uma linha por campanha, criada na primeira gravação do mestre (sem
linha, a mecânica está desligada). `dadosJson` é o estado normalizado pelo módulo
`RAMAPerigos` (cópia fiel de `js/ordem/perigos.js` dentro de `Campanhas.gs`): até
20 instâncias, cada uma com o modelo, a duração e o elemento sorteados, rodada,
DT da rodada, PV da horda, área, sucessos e falhas do grupo, até 12 participantes
(personagem da campanha opcional, sucessos, estado, zona, ações da rodada) e até
80 linhas de registro (com a natureza — dano ou perda — e a marca de
irredutível). `opsJson` guarda os últimos 50 `opId`. A coluna leve `ativo`
responde a `ler_campanha` sem abrir o estado.

A Sincronia Conectiva não tem aba: as operações ficam em
`ordem.arquivo5.transmissao.sincronia.operacoes` das duas fichas, dentro dos
blocos que já existem. A ficha ganha `ordem.arquivo5` (schema 23).

## PERSONAGENS_ACESSOS — v2.44

> **Atualizando para a v2.44:** troque `Codigo.gs`, `Campanhas.gs` e `Dados.gs`, rode
> `setupRama()` (cria a aba; repetir não muda nada) e crie uma versão nova da implantação.
> Nenhuma ficha é migrada.

| coluna | |
|---|---|
| `id` | do servidor |
| `personagemId` | a ficha compartilhada |
| `ownerId` | o dono da ficha quando a linha foi criada (diagnóstico; a permissão vale pelo dono atual) |
| `userId` | a conta que recebeu — sempre pelo ID |
| `papel` | `editor` ou `leitor` (qualquer outro valor é ignorado) |
| `criadoEm`, `atualizadoEm` | |

Uma linha por par ficha–conta (`salvar_compartilhamentos` desfaz uma repetição). Fora
da ficha e fora de `PERSONAGENS`: salvar o conteúdo nunca toca aqui, exportar e importar
não levam nada daqui, e a cópia não herda. Excluir a ficha apaga as linhas dela. A
"versão" da lista é o resumo dos pares conta:papel (não há coluna para isso). Tudo leve.

## Temas de dados — v2.40

> **Atualizando para a v2.40:** troque `Codigo.gs`, `Campanhas.gs` e `Dados.gs`, rode
> **`setupRama()`** (cria `DESBLOQUEIOS`, `CODIGOS_RESGATE` e `RESGATES`; repetir é
> seguro) e crie uma nova versão da implantação. Nada existente é convertido.

**DESBLOQUEIOS** — `id · userId · tipo · recompensaId · origemCodigoId ·
concedidoEm`. Uma linha por conta e recompensa (`tipo: "temaDados"`). Só o resgate
escreve aqui. Lida pelo cache (`rama.desbloqueios.<userId>`, 6 h), apagado a cada
concessão.

**CODIGOS_RESGATE** — `id · codigoHash · rotulo · recompensasJson · ativo ·
criadoEm · atualizadoEm · nota`. Configuração privada: o código fica só como
SHA-256(`RAMA_PEPPER` + "|codigo-resgate|" + código normalizado); `rotulo` é uma
pista ("NE…26 (8)"). Mantida pelo console administrativo e pelas funções do editor `cadastrarCodigo`,
`desativarCodigo`, `reativarCodigo` e `listarCodigos` (fora do roteamento).

**RESGATES** — `id · userId · codigoId · operacaoId · criadoEm · recompensasJson`.
Um código, uma vez por conta; o `operacaoId` reconhece a repetição do mesmo
pedido.

A ficha guarda a escolha em `aparencia.dados = { id }` (schema 18) e a rolagem, a
aparência do momento dentro do `dadosJson` de `CAMPANHA_ROLAGENS` — sem coluna
nova. O freio de resgate fica no CacheService (`rama.resgate.falhas.<userId>`).

## Arquivos Secretos 4 e Hacking — v2.38

> **Atualizando para a v2.38:** troque `Codigo.gs`, `Campanhas.gs` e `Dados.gs`,
> rode **`setupRama()`** (cria a aba `CAMPANHA_HACKING`; repetir não muda nada) e
> crie uma nova versão da implantação. Nada existente é convertido nem apagado.

**CAMPANHA_HACKING** — `campanhaId · ativo · atualizadoEm · rev · opsJson ·
dadosJson`. Uma linha por campanha, criada na primeira gravação do mestre (sem
linha, a regra está desligada). `dadosJson` é o estado normalizado pelo módulo
`RAMAHacking` (cópia fiel de `js/ordem/hacking.js` dentro de `Campanhas.gs`): até
12 cenas, cada uma com sistema, notas do mestre, PS, rodada, até 6 agentes (treino,
Intelecto, dados virtuais, tentativas, marcas do turno), acesso aberto, até 10
backdoors, 6 vírus, 40 imprevistos e 60 entradas de histórico. `opsJson` guarda os
últimos 50 `opId`. As colunas leves (`ativo`) respondem a `ler_campanha` sem abrir
o estado. A ficha ganha `ordem.arquivo4` (schema 17) e a ocorrência de criatura,
`instancia.procedimentos`, dentro dos blocos que já existem.

## Arquivos Secretos 3 — v2.33

Nenhuma aba nova e nenhuma coluna nova: `setupRama()` não é necessário. O estado do
Hexatombe (`CAMPANHA_HEXATOMBE.dadosJson`) ganha `regrasAs3 { trocas, construcao }`,
`equipes[].obras` (até 8 por equipe) e `trocas` (até 40), normalizados pela mesma
cópia de `js/ordem/hexatombe.js` dentro de `Campanhas.gs`. A ficha ganha
`ordem.arquivo3` dentro do bloco já existente.

## Hexatombe — v2.30

> **Atualizando para a v2.30:** troque os três `.gs`, rode `setupRama()` (cria a aba
> `CAMPANHA_HEXATOMBE`) e crie uma nova versão da implantação. Nada existente é
> convertido.

**CAMPANHA_HEXATOMBE** — `campanhaId · ativo · dia · atualizadoEm · rev · opsJson ·
dadosJson`. Uma linha por campanha, criada na primeira gravação do mestre.
`dadosJson` é o estado normalizado pelo módulo `RAMAHexatombe` (cópia fiel de
`js/ordem/hexatombe.js` dentro de `Campanhas.gs`): até 8 equipes, 48 participantes,
24 sacrifícios, 40 áreas, 80 caminhos, 60 entradas de diário e 60 lançamentos
pendentes. Acima de 45.000 caracteres, o servidor encurta o diário antes de
recusar (`dados_grandes`). `opsJson` guarda os últimos 50 `opId` aplicados. As
colunas leves (`ativo`, `dia`) respondem a `ler_campanha` sem abrir o estado. Os
lançamentos na ficha vão no bloco `ordem.hexatombe` da própria ficha (nos blocos
dela), não nesta aba.

## Imagem em até 32 células — v9.19.2

O GIF animado passou a ir até **1 MB** (~1,4 milhão de caracteres em data URL).
As oito abas de imagem (`PERFIS` com `avatar`; `PERSONAGENS_FOTOS`,
`PERSONAGENS_IMAGENS`, `CRIATURAS_IMAGENS`, `PACOTES_HOMEBREW_IMAGENS`,
`PACOTES_HOMEBREW_CAPAS`, `CAMPANHA_DOCUMENTOS_IMAGENS` e `CAMPANHA_CAPAS` com
`imagem`) ganharam as colunas `…Cont2` a `…Cont31`, depois da `…Cont` de sempre
(rode `setupRama()`; ele cria as colunas e as deixa como texto puro). Cada
continuação leva o `~` na frente; a imagem ocupa só as células de que precisa e
as outras ficam vazias. Limite: 32 × 45.000 − 1 caracteres. Na leitura em lote,
da segunda continuação em diante só se lê a célula seguinte das imagens cuja
anterior veio cheia — imagem pequena não custa leitura a mais. Sem o
`setupRama()` desta versão valem as colunas que existem: imagem que precise de
mais é recusada (`instalacao_incompleta`), nunca cortada. Nada do que já estava
gravado muda.

## Imagem em duas células — v2.28.1

GIF animado vai inteiro, com até 50 KB — ~68 mil caracteres em data URL, mais que
uma célula do Google. `PERSONAGENS_FOTOS`, `CRIATURAS_IMAGENS`,
`CAMPANHA_DOCUMENTOS_IMAGENS` e `CAMPANHA_CAPAS` ganharam a coluna `imagemCont`, e
`PERFIS`, `avatarCont` (rode `setupRama()`). A imagem fica na coluna de sempre até
45.000 caracteres e o resto na de continuação, depois de um `~` que impede a
planilha de interpretar o pedaço. Limite: 89.999 caracteres. Imagens antigas e
pequenas não mudam (a continuação fica vazia). Ver `aplicarImagem`, `imagemDe` e
`imagensDasLinhas` em `Dados.gs`.

## Criaturas e combate em blocos — v2.28

> **Atualizando para a v2.28:** rode `setupRama()` de novo. Ele cria a aba
> `CAMPANHA_COMBATES_BLOCOS` (conteúdo marcado como texto puro) e acrescenta a
> coluna `armazenamento` no fim de `CAMPANHA_COMBATES` — e **não converte combate
> nenhum**. Um combate só vai para blocos na primeira gravação em que passar do
> limite seguro de uma célula; os pequenos continuam inteiros em `dadosJson`.

O catálogo oficial de criaturas **não mora na planilha**: é um arquivo do site
(`js/ordem/criaturas-dados.js`), carregado só quando a biblioteca abre. O que vai
para o banco é a CÓPIA que alguém escolheu — no Homebrew (`HOMEBREW.dadosJson`,
uma criatura de Ordem tem de 2 a 8 KB), num combate (`snapshot` do participante)
ou como aliado (dentro da ficha, nos blocos dela). As imagens do catálogo também
são arquivos do site (`assets/criaturas/`), não linhas de `CRIATURAS_IMAGENS`.

**CAMPANHA_COMBATES_BLOCOS** — `combateId · geracao · indice · total · tamanho ·
criadoEm · conteudo`. As mesmas regras de `PERSONAGENS_BLOCOS` (geração, SHA-256 do
texto inteiro, conferência antes de publicar, pista de linha no manifesto). Duas
gerações ficam vivas — a que vale e a anterior —, e a gravação seguinte escreve
sobre a faixa de duas gerações atrás, conferida linha a linha: a aba não cresce
com o uso. Voltar a caber numa célula limpa os blocos; excluir o combate ou a
campanha também. Limite total de um combate: 900.000 caracteres.

`CAMPANHA_COMBATES.armazenamento` é o manifesto (`formato: "blocos"`, `versao: 1`).
Com ele preenchido, `dadosJson` guarda só um aviso, para um servidor antigo não
abrir o combate como se estivesse vazio. Blocos que não conferem nunca são
sobrescritos: o combate aparece como ilegível e a gravação é recusada.

Na v2.24.1, GIFs são guardados integralmente nos mesmos campos de imagem já
existentes (ou nos blocos da ficha, para aliados). Não há conversão para quadro
estático. O seletor limita o original a 29.982 bytes para caber em uma data URL
de até 40.000 caracteres. Arquivos maiores são recusados antes do envio, sem
apagar a imagem anterior. Nenhuma aba/coluna é acrescentada para GIFs.

## Aliados — v2.24

Aliados e imagens integram o JSON da ficha e usam os blocos existentes de
`PERSONAGENS_BLOCOS`; não são concatenados em uma célula de Homebrew. O seletor,
recorte e compressão de `js/imagem.js` são reutilizados. Importar lê a imagem
pela API autorizada e a incorpora à ocorrência. O modelo continua usando
`CRIATURAS_IMAGENS` e não é alterado.

Revisão, integridade, geração de recuperação, idempotência e limite total seguem
iguais: **1.000.000 de caracteres por ficha**, incluindo aliados e imagens.
Exceder gera erro explícito e mantém o trabalho na tela com opção de exportação;
nunca truncar imagem/ficha. Projeções de cartões não carregam aliados ou imagens.
Não há novas abas/colunas nem migração. Em uma instalação na v2.23, não é necessário
rodar `setupRama()` novamente.

Uma planilha do Google, dezenove abas. Criadas e mantidas por `setupRama()` — não
monte nada à mão.

> **Atualizando para a v2.15:** rode `setupRama()` de novo. Ele cria a aba
> `PERSONAGENS_BLOCOS`, acrescenta a coluna `armazenamento` no fim de `PERSONAGENS`
> e marca o conteúdo dos blocos como texto puro — e **não converte ficha nenhuma**.
> Toda ficha antiga continua no formato antigo e abre normalmente; cada uma passa
> para blocos sozinha, na próxima gravação que der certo. Rodar duas vezes dá o
> mesmo resultado, e nenhuma aba, linha ou coluna existente é apagada ou movida. O
> relatório do setup diz quantas fichas já estão em blocos. Antes de voltar a uma
> versão anterior do backend, leia "Voltar a uma versão anterior", no fim de
> [A ficha em blocos](#personagens_blocos--a-ficha-em-blocos).

> **Atualizando para a v2.12:** rode `setupRama()` de novo. Ele cria a aba
> `CAMPANHA_CAPAS` e **não toca em nada que já existe** — nenhuma aba é recriada,
> nenhuma linha é apagada, nenhuma coluna muda de lugar. Rodar duas vezes dá o
> mesmo resultado. Campanhas, combates e fichas antigos não precisam de migração:
> o que falta (capa, turno, resumo de recursos, a chave de ocultação) é lido como
> ausente e preenchido na primeira gravação.

> **Atualizando da v1 para a v2:** rode `setupRama()` de novo. Ele cria as seis
> abas novas, acrescenta a coluna `visibilidade` em `HOMEBREW` e `CAMPANHAS`, e
> **não toca em nada que já existe**. Coluna nova entra no fim e fica vazia nas
> linhas antigas; vazio é lido como `privado`.

## Duas decisões que explicam o formato

**Colunas para o que se procura; JSON para o que se lê inteiro.**
Uma ficha é sempre lida por completo e nunca consultada por campo. Já o nome, a
campanha e a data aparecem na listagem sem ninguém abrir a ficha. Por isso
esses saem para colunas próprias e o resto vira `fichaJson`.

**Nada de uma coluna por perícia.** A ficha é extensível: o usuário cria status
e perícias novos. Uma coluna por campo viraria centenas de colunas e uma
migração a cada personagem que inventasse "Carga Paranormal".

**Todo registro tem id permanente e independente do nome.** Nunca use a posição
na planilha, o índice de um array ou o nome como identificador — renomear
quebraria toda referência.

---

## USUARIOS

| Coluna         | Conteúdo                                                    |
|----------------|-------------------------------------------------------------|
| `id`           | UUID, permanente. É o `ownerId` de tudo que a pessoa cria   |
| `usuario`      | login, minúsculas, único                                     |
| `nome`         | como aparece na interface                                    |
| `hashSenha`    | 64 hex — PBKDF2-HMAC-SHA256, 32 bytes                        |
| `salt`         | 32 hex, um por usuário                                       |
| `iteracoes`    | quantas voltas geraram aquele hash                           |
| `ativo`        | `true` / `false`                                             |
| `criadoEm`     | ISO 8601                                                     |
| `atualizadoEm` | ISO 8601                                                     |

O `iteracoes` é gravado **por linha**, e não lido de uma configuração global, para
o custo poder subir no futuro sem invalidar as senhas já cadastradas: cada uma
é conferida com o número que a gerou.

O *pepper* **não está aqui**. Ele vive nas Script Properties, e é isso que faz
uma cópia vazada da planilha continuar inútil para quem quer testar senhas.

## SESSOES

| Coluna            | Conteúdo                                        |
|-------------------|-------------------------------------------------|
| `tokenHash`       | SHA-256 do token — **o token nunca é guardado** |
| `userId`          | dono da sessão                                  |
| `criadoEm`        | epoch ms                                        |
| `ultimaAtividade` | epoch ms                                        |
| `expiraEm`        | epoch ms                                        |
| `ativo`           | `true` / `false`                                |
| `agente`          | texto livre, para reconhecer o aparelho         |

Guardar o hash e não o token segue o mesmo raciocínio da senha: quem ler a
planilha vê 64 caracteres que não entram em lugar nenhum.

A atividade é renovada no máximo **uma vez por hora**. Gravar a cada requisição
dobraria as escritas e disputaria a trava com o salvamento da ficha, para
ganhar uma precisão que ninguém usa.

Sessões vencidas ou encerradas há mais de 30 dias são removidas a cada login —
validar sessão lê a aba inteira, e uma aba que só cresce deixa o login mais
lento a cada entrada.

## PERFIS

| Coluna             | Conteúdo                          |
|--------------------|-----------------------------------|
| `userId`           | chave                             |
| `avatar`           | data URL da miniatura             |
| `preferenciasJson` | objeto JSON: `{ tema, exibicaoPastas, temaAtivo, temas, estiloInterface }` (v2.25, v2.35, v2.36, v2.49) |
| `atualizadoEm`     | ISO 8601                          |

`preferenciasJson.tema` é a preferência de tema da conta: `"sistema"` (segue o
aparelho), `"claro"` ou `"escuro"`. Ausente vale `"sistema"`. O servidor grava por
remendo (`salvar_perfil`): outras chaves que estejam na célula ficam. O navegador
guarda uma cópia por conta em `rama.tema.<userId>` só para aplicar o tema antes da
sessão responder; a planilha é a fonte.

`preferenciasJson.exibicaoPastas` (v2.35) é como a página Personagens mostra as
pastas: `"abas"` (padrão, ausente vale isto) ou `"icones"`. Mesmo remendo e mesma
cópia por conta no navegador (`rama.pref.<userId>.exibicaoPastas`). É
apresentação: pasta aberta, busca e filtros continuam no endereço da página, e
nada da organização (pastas, sistema das fichas) muda com ela.

`preferenciasJson.estiloInterface` (v2.49) é o estilo da interface da conta:
`"legacy"` (a aparência da v2.48.4; padrão desde a v2.49.2, ausente vale isto) ou `"modern20"`.
É linguagem visual, não cor — o tema continua em `tema`/`temas`. Mesmo remendo,
e uma cópia por conta no navegador (`rama.interface.<userId>`), lida no `<head>`
de cada página para pintar o estilo certo antes da primeira pintura. Cada pessoa
vê o próprio estilo, inclusive nas fichas e campanhas de outras contas. Sem
coluna nova e sem `setupRama()`.

`preferenciasJson.temas` (v2.36) é a lista de temas personalizados da conta (no
máximo 12, só com propriedades gerais — nada de um sistema, v2.37) e `temaAtivo` o id do que está em uso quando `tema` é
`"personalizado"`. Cada tema é dado estruturado e versionado (`v: 1`, `nome`,
`base`, `valores` com cores hexadecimais, transparência e gradientes) — formato
em [API.md](API.md#temas-personalizáveis--v236). Nenhum CSS é guardado: o
navegador gera as propriedades a partir dos valores. A célula inteira cabe em
45 000 caracteres (o servidor recusa o que passar). O navegador guarda, por
conta, o tema ativo em `rama.tema.personalizado.<userId>` e, por conta e ficha,
o tema de cada ficha que tem um próprio em `rama.tema.ficha.<userId>.<fichaId>`
— só para pintar antes da resposta; a planilha (e a ficha) são a fonte.

Separado de `USUARIOS` de propósito: o avatar tem dezenas de milhares de
caracteres, e a aba de usuários é lida em **todo** login e em **toda**
validação de sessão. Junto, cada requisição arrastaria a imagem.

## PERSONAGENS

| Coluna         | Conteúdo                                      |
|----------------|-----------------------------------------------|
| `id`           | UUID                                          |
| `ownerId`      | derivado da sessão, **nunca do pedido**       |
| `nome`         | espelho, para a listagem                      |
| `campanhaId`   | espelho; só aceito se a campanha for da conta |
| `classe`       | espelho                                       |
| `origem`       | espelho                                       |
| `criadoEm`     | ISO 8601                                      |
| `atualizadoEm` | ISO 8601                                      |
| `rev`          | inteiro, sobe a cada gravação                 |
| `fichaJson`    | formato antigo: a ficha inteira — ver CHARACTER_SCHEMA.md. Em blocos: só um aviso para servidor antigo |
| `armazenamento`| vazio no formato antigo; em blocos, o **manifesto** (v2.15) |
| `resumo`       | a **projeção** do painel da mesa (v2.16); vazio quer dizer "não tenho" |

A ficha — em `fichaJson` ou nos blocos — é a mesma, descrita em
[CHARACTER_SCHEMA.md](CHARACTER_SCHEMA.md). Numa ficha de Ordem ela leva também
`resumoRecursos` `{ versao, pv, pe, san }` (v2.12): o máximo de PV, PE e Sanidade
calculado por quem pode editar a ficha, para a mesa ver sem receber a ficha. Ele é
derivado — gravá-lo por `atualizar_resumo_personagem` não sobe o `rev`. Ver "Painel
da mesa" em [CAMPAIGNS.md](CAMPAIGNS.md).

As colunas de espelho existem para a listagem não precisar abrir e interpretar
a ficha de trinta personagens só para escrever trinta nomes. Nome, classe e origem
são reescritos a partir da ficha em toda gravação, e entram na MESMA gravação de
linha que troca o conteúdo — não têm como divergir.

**A coluna `campanhaId` é a que vale (v2.15).** É ela que decide permissão, e a
leitura da ficha a coloca dentro do que sai para o navegador. Tirar um jogador da
mesa (`salvar_participantes`, `excluir_campanha`) limpa só a coluna, e
`vincular_personagem` também só grava colunas — nenhum dos três relê ou reescreve a
ficha. Uma ficha antiga com outra campanha escrita dentro do JSON abre dizendo a da
coluna, e a próxima gravação a corrige lá dentro.

`armazenamento` e `resumo` ficam depois de `fichaJson` de propósito: numa planilha
atualizada o `setupRama()` as acrescenta no fim, e declaradas no mesmo lugar as duas
ordens coincidem. Nenhuma das duas está entre as colunas leves — a listagem de
personagens não lê nem uma nem outra.

### `resumo`: a projeção do painel (v2.16)

O painel da mesa desenha cartões: nome, foto, recursos, e — numa ficha de Ordem —
os dados de entrada do cálculo de PV, PE e Sanidade. Até a v2.15 ele remontava a
ficha INTEIRA de cada personagem para isso e jogava fora quase tudo o que leu. Numa
mesa de oito fichas com anotações de verdade, meio megabyte atravessava o serviço
do Sheets para desenhar oito caixinhas.

A projeção é esse recorte, gravado:

```jsonc
{
  "v": 1,                       // versão do formato da projeção
  "tipo": "ordem",              // ou "universal"
  "ordem": { … },               // o bloco de Ordem do painel, sem textos longos
  "itens": [ … ],               // id, tipo, nome, defesa e bloco de Ordem de cada item
  "resumoRecursos": { … },      // { pv, pe, san } validado
  "atributos": [ … ],           // ficha universal
  "status": [ … ],              // ficha universal
  "geracao": "g-…",             // a geração da ficha de onde ela saiu
  "rev": 12                     // a revisão da linha quando ela foi escrita
}
```

**Ela não calcula nada.** O máximo de PV/PE/Sanidade de uma ficha de Ordem sai do
motor de regras, que mora no navegador (`js/ordem/regras.js`). A projeção guarda as
mesmas ENTRADAS que a v2.15 mandava para o painel, montadas pelas MESMAS funções
(`ordemParaPainel`, `itensParaPainel`, `resumoRecursos`). Não existe uma segunda
fórmula no servidor: existe o mesmo recorte, gravado em vez de recalculado.

**Quando ela vale.** Enquanto a `rev` dela for a da linha — e a `rev` está entre as
colunas leves, então conferir isso não custa leitura nenhuma. Quando não bate, a
`geracao` decide: há gravações que sobem a revisão sem tocar no conteúdo (entrar e
sair de uma mesa), e nessas a projeção continua valendo. Não valendo — ficha ainda
no formato antigo, coluna vazia, projeção de outra versão do formato, gravação feita
por um backend que não conhece a coluna —, o painel remonta AQUELA ficha e monta o
cartão como sempre fez.

**Ela entra na mesma gravação de uma linha que publica o manifesto.** Conteúdo,
manifesto e projeção nunca ficam de versões diferentes, porque são a mesma escrita —
e essa escrita só acontece depois de a geração nova ter sido conferida.

**Listar nunca grava para consertar projeção.** Uma tela de leitura que grava é uma
tela de leitura que disputa a trava. A próxima gravação da ficha resolve sozinha, e
`reconstruirResumos()` resolve em lote (ver "Recuperação").

A projeção é derivada e recuperável: perder a coluna inteira custa desempenho,
nunca dado. A ficha continua sendo a fonte.

## PASTAS (v2.26)

| Coluna         | Conteúdo                                                   |
|----------------|------------------------------------------------------------|
| `id`           | chave, do servidor; renomear não muda                      |
| `ownerId`      | a conta dona — só ela vê e altera                          |
| `nome`         | 1 a 60 caracteres, único por conta                         |
| `operacao`     | o id da criação: a mesma criação repetida devolve esta     |
| `criadoEm`     | ISO 8601                                                   |
| `atualizadoEm` | ISO 8601                                                   |

## PERSONAGENS_ORGANIZACAO (v2.26)

O índice da página Personagens: uma linha por personagem, toda leve.

| Coluna         | Conteúdo                                                   |
|----------------|------------------------------------------------------------|
| `personagemId` | chave                                                      |
| `ownerId`      | o dono da ficha                                            |
| `sistema`      | o `tipoFicha` da ficha como estava; vazio = ficha antiga   |
| `pastaId`      | a pasta, ou vazio (Sem pasta)                              |
| `atualizadoEm` | ISO 8601                                                   |

**Metadado próprio.** A pasta não está na ficha nem na linha de `PERSONAGENS`:
salvar a ficha não reescreve esta aba (só cria a linha que falta, sem pasta), então
uma gravação atrasada nunca devolve uma pasta antiga, e mover não muda revisão,
campanha, datas nem conteúdo. A linha nasce na criação e na duplicação (com a pasta
da original); fichas anteriores entram na primeira listagem da conta ou por
`indexarPersonagens()`. Excluir a pasta esvazia o `pastaId` das linhas dela;
excluir o personagem apaga a linha. `setupRama()` cria as duas abas sem mexer nas
outras, e pode ser rodado de novo.

## PERSONAGENS_FOTOS

| Coluna         | Conteúdo                              |
|----------------|---------------------------------------|
| `personagemId` | chave                                 |
| `ownerId`      | repetido aqui, de propósito           |
| `imagem`       | data URL, ~256 px, comprimida         |
| `atualizadoEm` | ISO 8601                              |

**Por que a foto mora fora da ficha:** ela é o campo mais pesado e o que menos
muda. Dentro do `fichaJson`, cada tecla digitada numa anotação reenviaria a
imagem inteira — e a célula tem limite.

O `ownerId` é repetido para a conferência de permissão não precisar consultar a
aba de personagens antes de decidir.

## PERSONAGENS_IMAGENS — retratos e imagens das anotações (v9.13)

| Coluna         | Conteúdo                                                        |
|----------------|-----------------------------------------------------------------|
| `id`           | a linha (UUID do servidor)                                      |
| `personagemId` | de quem é a imagem                                              |
| `ref`          | o nome da imagem dentro da ficha (a tela escolhe; uma cópia do personagem leva a mesma ref) |
| `ownerId`      | o dono do personagem                                            |
| `tipo`         | `retrato` (biblioteca) ou `anotacao`                            |
| `nome`         | nome na biblioteca, ou o arquivo de origem                      |
| `alvo`         | a nota, numa imagem de anotação                                 |
| `criadoEm` / `atualizadoEm` | ISO 8601                                           |
| `imagem` / `imagemCont` | data URL (até duas células)                            |

A ficha guarda só as refs: `nota.imagens` e os conjuntos de `ficha.retratos`
(schema 36). Ler (`listar_imagens_personagem`, `ler_imagens_personagem`) pede a
leitura da ficha; gravar e excluir (`salvar_imagem_personagem`,
`excluir_imagem_personagem`), a edição — sempre conferidas pelo personagem, e
uma ref de outra ficha não é achada. Limites: 30 retratos e 60 imagens de
anotação por personagem (12 por nota); acima, `limite`, sem tocar no que existe.
Duplicar o personagem copia as linhas; excluir o personagem as apaga.

## PERSONAGENS_BLOCOS — a ficha em blocos

| Coluna         | Conteúdo                                                      |
|----------------|---------------------------------------------------------------|
| `personagemId` | de quem é o bloco                                             |
| `geracao`      | a gravação a que o bloco pertence (`g-` + UUID)               |
| `indice`       | a posição do bloco, a partir de 0                             |
| `total`        | quantos blocos a geração tem                                  |
| `tamanho`      | quantos caracteres da ficha o bloco carrega                   |
| `criadoEm`     | ISO 8601                                                      |
| `conteudo`     | `RB\|` + um pedaço do JSON da ficha + `\|RB`                   |

**Por que existe.** Até a v2.14 a ficha inteira ficava numa célula, `fichaJson`, e
uma célula do Google aceita 50 000 caracteres. Uma ficha com muitas anotações,
rituais e habilidades passava disso e **deixava de salvar** — o servidor recusava
com `dados_grandes`, e o site tentava de novo para sempre. Aumentar o limite não
resolve (o teto é do Google), e comprimir só adia (texto cresce). Desde a v2.15 a
ficha é guardada em quantos blocos forem precisos, cada um abaixo do limite seguro
da célula (`MAX_CELULA`, 45 000 caracteres, com os marcadores).

**Geração.** Os blocos de uma gravação formam uma geração, escrita de uma vez e
**nunca alterada depois**. Gravar de novo é escrever uma geração nova. É isso que
deixa a versão anterior sempre inteira enquanto a nova ainda não foi confirmada.

**O manifesto** mora na coluna `armazenamento` de `PERSONAGENS` e diz qual geração
vale e como conferi-la:

```jsonc
{
  "formato": "blocos", "versao": 1,
  "geracao": "g-…",               // a geração que vale
  "blocos": 4,                    // quantos blocos ela tem
  "tamanho": 137915,              // caracteres do texto inteiro
  "hash": "sha256:…",             // SHA-256 do texto inteiro, em UTF-8
  "rev": 9,                       // a revisão da linha quando o manifesto foi escrito
  "operacao": "op-…",             // o id da última gravação que subiu a revisão
  "gravadoEm": "2026-09-18T…",
  "local": { "linha": 214, "blocos": 4 },   // onde ela foi escrita (v2.16) — pista, não prova
  "anterior": { "geracao": "g-…", "blocos": 3, "tamanho": 131002, "hash": "sha256:…",
                "rev": 8, "gravadoEm": "…", "local": { … } },      // o ponto de volta
  "reutilizavel": { "geracao": "g-…", "local": { … } }             // a faixa livre (v2.16)
}
```

`rev` continua sendo a revisão **lógica** da ficha — a que o navegador manda e o
conflito confere. A geração é só a identidade física do conteúdo: ela muda sem a
revisão mudar (o resumo de recursos, que é derivado) e a revisão muda sem a geração
mudar (o vínculo de campanha, que é coluna).

### O localizador, e por que a gravação não apaga mais linhas (v2.16)

Até a v2.15, achar os blocos de uma ficha custava uma varredura das seis colunas
curtas da aba INTEIRA — todas as fichas, todas as gerações — para ficar com duas
linhas. Numa planilha com centenas de personagens isso era o custo dominante de
abrir uma ficha.

Agora o manifesto guarda `local: { linha, blocos }`, e a leitura vai direto nessas
linhas, numa chamada. **É pista, não prova:** ela confere tudo o que já conferia —
personagem, geração, posição, marcadores, tamanho e SHA-256 do texto inteiro — e,
se a pista falhar, acha os blocos pelo índice de duas colunas (personagem +
geração). Nenhum checksum, nenhuma conferência de completude e nenhuma retentativa
foram removidos para isto caber.

Um número de linha só envelhece quando alguém APAGA uma linha acima dele. Então a
gravação parou de apagar: ela deixa a faixa descartada **em branco** e, quando o
tamanho permite, escreve a geração nova exatamente nela. Três faixas ficam vivas
por ficha, e cada uma tem um papel:

| faixa | quem aponta para ela | pode ser escrita? |
|---|---|---|
| a que vale | o manifesto | não |
| a anterior | `manifesto.anterior` — ponto de volta e leitura em andamento | não |
| a reutilizável | `manifesto.reutilizavel` — ninguém | **sim**: é onde a próxima gravação escreve |

Escrever sobre a reutilizável, e não sobre a anterior, é o que faz uma gravação que
morre no meio não destruir o ponto de volta: o estrago cai sempre numa faixa que já
não servia para nada. E é o que impede a aba de crescer — um personagem salvo cem
vezes roda entre as mesmas três faixas, sem apagar linha nenhuma e sem deslocar o
localizador de ninguém.

Apagar de verdade ficou para a manutenção do editor (`limparBlocosOrfaos()`), que
roda raramente. Depois dela, a primeira leitura de cada ficha cai no índice — que é
o caminho correto, só mais lento — e a gravação seguinte grava a pista nova.

### Formato antigo e blocos: o marcador

| `armazenamento` | onde está a ficha | `fichaJson` guarda |
|---|---|---|
| vazio | formato antigo, em `fichaJson` | a ficha inteira |
| manifesto `formato: "blocos"`, `versao: 1` | nos blocos da geração do manifesto | um **aviso** (abaixo) |
| qualquer outra coisa | desconhecido: nada é lido **nem gravado por cima** | — |

O aviso em `fichaJson` é um JSON pequeno com `_armazenamento: "blocos"`,
`schemaVersion: 999999` e um nome que diz o que houve. Ele existe para uma versão
**antiga** do servidor, que leria a célula como a ficha inteira: vazia, ela
apareceria como uma ficha em branco; com o aviso, o site recusa abrir para edição
(é uma ficha "de versão mais nova"). O aviso nunca é lido como ficha pelo servidor
atual — sem manifesto ao lado, a leitura responde `ficha_ilegivel`.

### Gravar

Tudo dentro da trava, e nesta ordem:

| passo | o que acontece | se parar aqui |
|---|---|---|
| 1 | confere sessão, acesso, revisão e tamanho | nada foi escrito |
| 2 | decide ONDE escrever: confere a faixa reutilizável (uma chamada, colunas curtas). Sem pista boa, decide pelo índice o que é lixo deste personagem | nada foi escrito |
| 3 | escreve a geração nova — na faixa reutilizável, ou no fim da aba se não couber | a faixa reutilizável fica com lixo; a que vale e a anterior continuam inteiras |
| 4 | lê essas linhas de volta e confere o texto inteiro, caractere por caractere | idem, e a resposta é `armazenamento_falhou` |
| 5 | grava a linha do personagem: manifesto novo (com o localizador), projeção, aviso, revisão, nome, classe, origem, campanha — **uma** gravação de uma linha | idem: é esta gravação que troca de versão, e ela entra inteira ou não entra |
| 6 | deixa EM BRANCO o que sobrou da faixa reaproveitada (ou o lixo que o índice apontou) | sobra espaço ocupado, que a próxima gravação ou `limparBlocosOrfaos()` recolhe |
| 7 | `SpreadsheetApp.flush()` antes de soltar a trava e de responder | a resposta é erro — nunca "salvo" |

O Sheets não tem transação: várias escritas não viram uma. A segurança vem da ordem
(nada que alguém aponte é tocado antes de a versão nova estar provada) e da troca de
uma linha só no passo 5.

Uma gravação que morre entre 3 e 5 leva junto a faixa reutilizável — e só ela. A que
vale e o ponto de volta ficam. A gravação seguinte percebe que a pista não confere e
recomeça pelo índice.

### Ler

A leitura vai direto às linhas que o localizador aponta (v2.16) — uma chamada — e,
sem ele ou com ele errado, acha as linhas pelo índice de duas colunas curtas
(personagem + geração), que nunca traz o conteúdo de outras fichas. Em qualquer dos
dois caminhos ela confere tudo **antes** de interpretar o JSON:

- cada linha é mesmo deste personagem e desta geração;
- cada posição de 0 a `blocos − 1` aparece uma vez (uma cópia idêntica é tolerada;
  duas diferentes, não);
- marcadores e tamanho de cada bloco batem;
- o texto remontado tem o tamanho e o SHA-256 do manifesto.

A leitura corre fora da trava. Se uma gravação trocar a geração no meio, a leitura
percebe (linha fora do lugar, bloco ausente), lê a linha do personagem de novo e
tenta com o manifesto novo, até três vezes. Uma falha que continua com o mesmo
manifesto é defeito de verdade. Desde a v2.16 a gravação não desloca mais linha
nenhuma, então esse caminho ficou raro: ele cobre a manutenção
(`limparBlocosOrfaos()`), que é a única coisa que apaga linhas.

**Ler nunca devolve ficha vazia.** Bloco ausente, bloco trocado, texto que não
confere, JSON inválido — no formato antigo ou em blocos — respondem `ficha_ilegivel`
com o `motivo` (`bloco_ausente`, `bloco_duplicado`, `integridade`, `json`, `vazia`,
`manifesto_ausente`, `manifesto_ilegivel`, `formato_desconhecido`). Até a v2.14, JSON
corrompido virava ficha em branco — e ficha em branco na tela é ficha que alguém
edita e salva por cima da original. Nenhuma gravação parcial (ajuste do mestre,
resumo, duplicação) toca numa ficha que não se montou.

### Uma resposta perdida não aplica duas vezes

Cada gravação de ficha leva um `operacaoId`. Quando a resposta não chega (prazo,
rede), o navegador repete o **mesmo** pedido — mesma ficha, mesma revisão, mesmo id.
O manifesto guarda o id da última gravação que subiu a revisão e a revisão que ela
produziu: se os dois batem, a gravação já está aplicada, e o servidor responde
`{ ok: true, repetida: true }` sem aplicar de novo — em vez de acusar conflito com a
própria gravação. Criar e duplicar guardam o id no manifesto do personagem criado (e,
por dez minutos, no cache): a mesma criação chegando de novo devolve o personagem
que a primeira criou.

### A migração

Não há migração em massa. `setupRama()` cria a aba e a coluna e não toca em ficha
nenhuma. Uma ficha no formato antigo é lida como sempre foi e passa para blocos na
**primeira gravação que der certo** — a ficha salva, o ajuste do mestre, o resumo
de recursos. Até lá nada muda para ela. Planilha sem o setup desta versão: as fichas
antigas abrem; salvar responde `instalacao_incompleta`, sem gravar nada.

### A limpeza

Cada gravação deixa em branco o que sobrou da própria ficha (passo 6), sem apagar
linha nenhuma. Excluir um personagem esvazia todas as gerações dele, e só dele.

`limparBlocosOrfaos()`, rodada à mão no editor, é a faxina: ela APAGA as linhas que
nenhuma ficha aponta (uma exclusão cuja limpeza falhou, uma criação que parou antes
da linha) e as linhas em branco que as gravações deixaram para trás. Nunca toca na
geração ativa, na anterior nem na reutilizável de ninguém, nem nos blocos de uma
ficha cujo manifesto esta versão não entende, e espera dez minutos antes de apagar
blocos de um personagem que não existe. Como ela apaga, ela DESLOCA: depois dela os
localizadores apontam para o lugar errado, a leitura cai no índice (e devolve a
ficha inteira do mesmo jeito) e a gravação seguinte grava a pista nova.

`conferirInstalacao()` avisa quando há blocos sem dono e quando há muita linha em
branco.

### Recuperação

Rodadas à mão no editor do Apps Script (nenhuma está no roteamento):

- `diagnosticarPersonagem(id)` — formato, manifesto, revisão do manifesto contra a da
  linha, e a conferência da geração ativa e da anterior (CONFERE / NÃO CONFERE, com o
  motivo). Não imprime o conteúdo da ficha.
- `restaurarGeracaoAnterior(id)` — confere a geração anterior inteira e a faz voltar
  a valer; a revisão sobe, a geração que valia vira a "anterior" sem ser apagada, e a
  projeção do painel é refeita a partir do conteúdo restaurado. Com a geração ativa
  conferindo, recusa — a menos que se passe `true` como segundo argumento, para
  desfazer a última gravação de propósito.
- `reconstruirResumos([quantos])` — refaz a projeção do painel das fichas que
  estiverem sem ela, em lotes de 25 por chamada, com ponto de retomada: chamar de
  novo continua de onde parou, e o relatório diz quantas faltam. Escreve SÓ a coluna
  `resumo` — nem manifesto, nem blocos, nem revisão. Nada disto é obrigatório: uma
  ficha sem projeção só faz o painel remontá-la, e a primeira gravação dela já
  resolve.
- `ligarDiagnostico()` / `desligarDiagnostico()` — a medição por requisição (ver
  [PERFORMANCE.md](PERFORMANCE.md)).

Se nem a anterior conferir: a cópia exportada da ficha (Opções da ficha → Exportar
ficha → Baixar arquivo, importável no Perfil) ou o histórico de versões da planilha
no Google Drive.

### Voltar a uma versão anterior do backend

Uma implantação **anterior à v2.15** não entende blocos. Com ela:

- fichas no formato antigo continuam funcionando normalmente;
- fichas em blocos aparecem como o **aviso**: o site recusa abrir para edição. Um
  site anterior a esse cuidado mostraria uma ficha com o nome "⚠ … — atualize o
  servidor";
- uma gravação feita assim mesmo por um servidor antigo só reescreve a linha até
  `fichaJson`: o manifesto (`armazenamento`, depois dela) e os blocos ficam intactos,
  e voltam a valer quando a v2.15 for implantada de novo. O que se escreveu por cima
  do aviso nessa janela se perde (era edição do aviso, não da ficha), o nome da
  listagem fica o do aviso até a próxima gravação, e `diagnosticarPersonagem` aponta
  a revisão do manifesto diferente da coluna.

Isso foi conferido rodando o backend **real** da v2.14 sobre a mesma planilha
simulada: gravar pela v2.14 e reimplantar a v2.15 devolve a ficha idêntica. E só é
verdade porque o mapa de colunas guardado no cache leva a assinatura do esquema
(ver "Por que os cabeçalhos ficam em cache" em `Dados.gs`): sem ela, a v2.14 usaria
o mapa da v2.15 — onze colunas — e gravaria vazio no manifesto.

Por isso: **não volte a implantação sem necessidade**. Se precisar, volte e
reimplante a v2.15 o quanto antes. Para desfazer a v2.15 de verdade seria preciso
converter as fichas em blocos de volta para `fichaJson` — o que só cabe para as
fichas abaixo de 45 000 caracteres, justamente as que não precisavam de blocos.

### Permissões

Nenhuma ação lê ou recebe blocos, gerações ou manifestos. Tudo passa pela mesma
conferência de acesso do personagem (`personagemAcessivel`): conhecer o id de um
personagem ou de uma geração não abre nada. As ferramentas de diagnóstico,
restauração e limpeza só rodam no editor do Apps Script.

## HOMEBREW

| Coluna         | Conteúdo                                   |
|----------------|--------------------------------------------|
| `id`           | UUID                                       |
| `ownerId`      | da sessão                                  |
| `tipo`         | `item` / `arma` / `armadura` / `mochila` / `criatura` / `habilidade` |
| `visibilidade` | `privado` (padrão) / `publico` — vazio é privado |
| `nome`         | espelho, para busca e ordenação            |
| `criadoEm`     | ISO 8601                                   |
| `atualizadoEm` | ISO 8601                                   |
| `rev`          | inteiro                                    |
| `dadosJson`    | o item completo                            |

A relação com o inventário de uma ficha é de **modelo e cópia**, nunca de
vínculo vivo: o item na ficha guarda `origemHomebrewId` só como rastro. Editar o
modelo aqui não muda, semanas depois, a espada de um personagem em jogo.

## CAMPANHAS

| Coluna         | Conteúdo                       |
|----------------|--------------------------------|
| `id`           | UUID                           |
| `ownerId`      | da sessão                      |
| `nome`         | espelho                        |
| `criadoEm`     | ISO 8601                       |
| `atualizadoEm` | ISO 8601                       |
| `visibilidade` | `privado` (padrão) / `publico` |
| `rev`          | inteiro                        |
| `dadosJson`    | `{ descricao, rolagensMestreOcultas, ocultarStatusJogadores }` |

O que cresce, tem permissão própria ou carrega imagem NÃO fica aqui: mora em
tabela própria. Ver `CAMPANHA_MEMBROS` e as demais, abaixo.

**O vínculo personagem↔campanha mora no personagem** (`campanhaId`), e só nele.
Guardar dos dois lados exigiria manter dois lugares em sincronia, e a primeira
gravação que falhasse deixaria um personagem numa campanha que não sabe dele.

## As tabelas da campanha

Sete, e nenhuma delas cabia no `dadosJson`: rolagens crescem sem fim, documentos
e a capa carregam imagem, notas e combates têm permissão própria e são editados de
forma independente. Enfiados num só JSON, abrir a campanha baixaria tudo e uma nota
nova reescreveria o histórico inteiro.

### CAMPANHA_MEMBROS

`id · campanhaId · userId · papel · criadoEm`

O vínculo entre conta e campanha, **por ID permanente**. Nunca por nome ou
username: renomear uma conta não pode dar nem tirar acesso de ninguém.

O criador não tem linha aqui — ele é mestre por ser dono da campanha. Uma
campanha recém-criada não teria nenhuma linha, e o dono ficaria trancado para
fora da própria mesa.

### CAMPANHA_ROLAGENS

`id · campanhaId · autorUserId · personagemId · tipo · nome · visibilidade · criadoEm · dadosJson`

O `id` vem do CLIENTE e é a chave de idempotência: uma retentativa de rede
encontra a linha que já existe e não cria a segunda. `visibilidade` é decidida
no servidor, nunca aceita do pedido.

**A aba que mais cresce, e a página que não cresce com ela (v2.16).** Até a v2.15
cada página do histórico varria as oito colunas curtas da aba INTEIRA — 1 500
rolagens para mostrar 25 —, ordenava tudo e fatiava. O custo era o do histórico,
não o da página.

Agora são duas coisas: um índice, que é UMA chamada lendo UMA coluna
(`campanhaId`) e devolve os números de linha desta campanha em ordem cronológica —
porque rolagem só entra no fim da aba, nunca no meio —, e a página, que lê do fim
do índice para trás só as linhas que ela vai mostrar, mais uma margem para o que a
filtragem descartar.

A página seguinte é pedida por **cursor**, não por posição: o servidor devolve
`proximo`, e mandá-lo de volta continua de onde parou. O cursor carrega a data, a
linha e o id da última rolagem entregue, e quem localiza é o **id** — assim uma
rolagem nova no topo não empurra a paginação, e limpar o histórico de outra
campanha (que desloca as linhas desta) não repete nem pula nada. A primeira página
lê uma coluna; as seguintes leem duas vizinhas (`id` e `campanhaId`), que é o preço
de achar o cursor sem varrer.

Se o id não estiver mais lá — o histórico foi limpo entre uma página e outra —,
sobra a pista da linha, com a data conferindo. No pior caso uma rolagem já mostrada
aparece de novo e a tela a reconhece pelo id; rolagem mais antiga não some.

O **total exato** deixou de ser calculado: contar o que uma pessoa pode ver exige
aplicar a filtragem de ocultas em todas as linhas, que é a varredura que esta
mudança existe para não fazer. A tela mostra "Carregar mais" em vez de "N
restantes".

### CAMPANHA_DOCUMENTOS + CAMPANHA_DOCUMENTOS_IMAGENS

`id · campanhaId · nome · descricao · visiveisJson · criadoEm · atualizadoEm · rev`
`documentoId · campanhaId · imagem · atualizadoEm`

`visiveisJson` é um array de ids de usuário. **Array vazio significa ninguém
além do mestre** — nunca "todos". A imagem fica em tabela separada porque é o
campo mais pesado e o que menos muda. Trocar a imagem atualiza também o
`atualizadoEm` do documento (não o `rev`): é por ele que a aba Documentos sabe que
precisa baixar a imagem de novo.

### CAMPANHA_NOTAS

`id · campanhaId · personagemId · pasta · titulo · criadoEm · atualizadoEm · conteudo`

Privadas do mestre. Nenhuma resposta destinada a jogador toca nesta aba.

### CAMPANHA_COMBATES

`id · campanhaId · nome · estado · visiveisJson · criadoEm · atualizadoEm · rev · dadosJson · armazenamento`

`armazenamento` (v2.28): manifesto do combate em `CAMPANHA_COMBATES_BLOCOS`, vazio
quando ele cabe inteiro em `dadosJson` — ver o topo deste documento.

`dadosJson` guarda `{ participantes, turno, ops }`:

- `participantes` — cada criatura entra como **snapshot** com id próprio, então duas
  ocorrências do mesmo modelo têm estados independentes;
- `turno` — `{ rodada, ativoId }`, o turno pelo **id** do participante (v2.12).
  Ausente num combate antigo: em andamento vale rodada 1 e o primeiro da ordem;
- `ops` — os `{ id, rev }` dos últimos 40 lotes aplicados por `atualizar_combate`,
  para reconhecer um lote repetido (v2.12).

`salvar_combate` (a gravação completa) preserva `turno` e `ops` que já estavam lá.

Desde a v2.19, um lote de `atualizar_combate` que começa o turno de um personagem
com condição contada ativa (morrendo, enlouquecendo ou um contador da mesa) grava,
depois da linha do combate, a ficha desse personagem em PERSONAGENS e
PERSONAGENS_BLOCOS — pelo mesmo `publicarFicha` de qualquer gravação, com a revisão
subindo, a projeção nova e o id de operação `turno-<opId>`. Nenhuma coluna nova: o
evento mora dentro da ficha (`ordem.condicoes`, ver
[CHARACTER_SCHEMA.md](CHARACTER_SCHEMA.md#condições-v219)).

### CAMPANHA_CAPAS

`campanhaId · atualizadoEm · largura · altura · imagem`

A capa da campanha (v2.12), uma linha por campanha. Fora do `dadosJson` pela mesma
razão da foto de personagem: dentro do JSON, salvar a descrição reenviaria a imagem
inteira. As quatro primeiras colunas são leves — dá para saber se há capa, de que
tamanho e de quando sem ler a imagem. `imagem` é uma data URL WebP, JPEG, PNG ou GIF que
cabe na célula; acima disso a gravação é recusada, nunca truncada. Excluir a
campanha apaga a linha.

### CRIATURAS_IMAGENS

`criaturaId · ownerId · imagem · atualizadoEm · imagemCont · miniatura`

Mesma razão da foto de personagem: imagem fora do JSON que é reenviado a cada
edição. Desde a v9.14 guarda a imagem de **qualquer** criação do Homebrew
(retrato, ilustração ou símbolo — a forma vem de
`RAMAHomebrewAdaptadores.imagemDe`), pela id do registro; o nome ficou por
compatibilidade. `miniatura` (até ~14 mil caracteres, gerada no navegador) é o
que as listas pedem em lote (`ler_miniaturas_homebrew`, até 40 ids, só as que a
conta alcança); um retrato antigo sem ela devolve a imagem inteira. Gravar e
remover (`salvar_imagem_criatura`, imagem vazia remove) é do dono do registro;
ler, de quem lê o registro.

---

## O cabeçalho manda, não a posição

As posições das colunas saem do **cabeçalho real da aba**, não da ordem em
que o código as declara. Isso não é preciosismo: o `setupRama()` acrescenta
coluna nova no **fim** da aba, porque é a única forma de não mover dado de
lugar — mas o código pode declarar essa mesma coluna no meio da lista.

Foi o que aconteceu com `visibilidade`, acrescentada na v2 ao HOMEBREW e às
CAMPANHAS. Numa planilha criada já na v2, a ordem física e a declarada
coincidem. Numa planilha que veio da v1, não coincidem — e ler por posição
devolveria uma coluna pelo valor de outra.

### Duas gramáticas na mesma aba

Numa planilha atualizada da v1 para a v2, a aba pode ter linhas de duas
formas:

| origem da linha | como ela está |
|---|---|
| gravada pela v1 | segue o cabeçalho, com a coluna nova vazia no fim |
| gravada pela v2 | segue a ordem declarada, com a coluna nova no meio |

Nenhuma leitura única serve para as duas. Desde a v2.1.0, cada linha diz de
qual forma ela é, e o sinal é o JSON: numa aba dessas há sempre uma coluna que
guarda um objeto serializado, e um objeto serializado começa com chave. A
célula que estiver com o JSON revela qual leitura vale para aquela linha.

**Nada é movido.** A escolha é de leitura. A primeira gravação numa linha da
v2 reescreve todas as colunas pelo cabeçalho, e ela passa a ser uma linha
normal — o conserto é progressivo e nunca precisa de uma passagem que
reorganize a planilha inteira.

### Quando o nome não está lá

Ler pelo nome resolve a aba desalinhada e cria um problema novo: se o
cabeçalho não tiver o nome exato, a coluna passaria a ser lida como **vazia**.
Numa aba `USUARIOS` sem `hashSenha` no cabeçalho, toda senha do mundo estaria
errada, e a tela diria "usuário ou senha incorretos" para sempre, sem nenhuma
pista de que o problema é a planilha. Foi um defeito real da v2.1.0, corrigido
na v2.3.1.

A regra completa, desde a v2.3.1:

| situação | o que acontece |
|---|---|
| o nome está no cabeçalho | manda o nome, em qualquer posição |
| o nome sumiu, e a posição declarada está livre | lê pela posição declarada |
| o nome sumiu, e a posição declarada é de outra coluna declarada | a coluna fica ilegível |

A rede nunca lê a coluna do vizinho: ler o valor errado é pior do que ler
vazio. `conferirInstalacao()` lista as duas últimas situações aba por aba — as
recuperadas como aviso, as ilegíveis como problema.

Uma coluna ilegível em `USUARIOS` faz o `login` recusar com
`instalacao_incompleta` em vez de `credenciais`. O aviso sai antes de procurar
a conta, então ele não revela se aquele usuário existe.

### Se você mexer nas colunas à mão

Rode `setupRama()` depois. Ele avança a época, que joga fora os cabeçalhos
guardados em cache. Sem isso, o sistema continua trabalhando com o desenho
anterior por até seis horas.

---

## Coluna leve e coluna pesada

Toda aba tem colunas curtas — id, dono, nome, datas — e normalmente uma que
carrega o peso: a imagem em base64, o conteúdo de um bloco, o `dadosJson`. O campo
`leves` de cada definição diz quantas colunas do começo são as curtas, e `pesadas`
diz quais são as caras de verdade (v2.16).

A diferença entre as duas listas importa numa decisão só, mas é a que mais pesou:
para ler uma coluna de um punhado de linhas espalhadas, vale mais uma faixa que
arrasta as linhas do meio ou uma chamada por linha? A conta usa o preço de uma
célula desperdiçada — e uma célula com 15 KB de imagem não vale o mesmo que uma
com uma data. Sem essa distinção, a tela "Meus personagens" arrastava as sessenta
fotos da planilha para mostrar as quatro do dono.

Com isso dá para varrer uma aba inteira sem tocar no peso: descobrir **quais**
registros interessam custa pouco, e só então o conteúdo dos escolhidos é
buscado.

Registros lidos assim vêm marcados e **não podem ser gravados de volta** —
escrever um registro sem as colunas pesadas apagaria o conteúdo de alguém. A
camada recusa, e há teste para isso.

Detalhes em [PERFORMANCE.md](PERFORMANCE.md).

---

## Datas

No banco, sempre ISO 8601 em UTC (`2026-09-03T16:30:00.000Z`), exceto os
carimbos de sessão, que são epoch em milissegundos porque só servem para
comparar. A interface converte para o horário local de quem está olhando e
mostra `03/09/2026 13:30`.

Nunca grave data já formatada como valor principal: `03/09/26` não diz o
século, nem o fuso, e não ordena.

## Concorrência

Dois mecanismos, para dois problemas:

| | O que resolve |
|---|---|
| **LockService** | duas execuções do script escrevendo ao mesmo tempo e embaralhando linhas |
| **`rev`** | alguém salvando por cima de uma versão que já mudou |
| **id da operação** | a mesma gravação chegando duas vezes porque a resposta se perdeu — o `id` da rolagem em `CAMPANHA_ROLAGENS`, o `opId` do lote em `CAMPANHA_COMBATES`, o `operacaoId` da ficha no manifesto (v2.15) |
| **`SpreadsheetApp.flush()`** | a trava solta com escritas ainda no buffer do Apps Script, e a próxima execução lendo a planilha sem elas (v2.15) |
| **linha que não se mexe** | um número de linha guardado (o localizador de blocos, o índice do histórico) apontando para outra coisa depois que alguém apagou uma linha acima. A gravação de ficha deixa em branco em vez de apagar (v2.16); quem apaga é a manutenção, e toda pista é conferida antes de ser usada |

Nenhum substitui os outros. Sem trava, duas gravações simultâneas podem corromper
a linha; sem `rev`, a segunda apaga em silêncio o trabalho da primeira mesmo
tendo esperado a vez; sem o id da operação, repetir um envio pela rede rolaria de
novo ou passaria dois turnos.

## Limites

Três números diferentes, centralizados em `backend/Dados.gs`:

| limite | quanto | o que protege |
|---|---|---|
| `MAX_CELULA` | 45 000 caracteres | **uma célula.** O Google aceita 50 000; 45 000 deixa margem. Vale para cada bloco de ficha e para todo campo que ainda mora numa célula só. Acima dele o servidor recusa com `dados_grandes` — recusar é melhor do que truncar, que perderia dados sem avisar. |
| `LIMITE_TOTAL_FICHA` | 1 000 000 caracteres | **uma ficha inteira.** Não é teto do Google (são 23 blocos). É o ponto a partir do qual cada salvamento automático — que envia e regrava a ficha inteira — segura a trava de todo o sistema por segundos, e numa mesa de vinte pessoas a gravação de uma vira espera para as outras. Acima dele: `ficha_grande_demais`, com o tamanho e o limite; nada é gravado, e o site mantém tudo na tela, oferece exportar e não fica tentando de novo sozinho. Quem precisar de mais muda o número — o site não guarda cópia dele. |
| requisição e execução | 6 min por execução no Apps Script | uma ficha dentro do limite acima fica muito longe dos dois. |

Uma ficha deixou de ter o limite de uma célula (v2.15). Os campos de dentro da
ficha continuam com os limites próprios do modelo, em `js/ficha.js` — uma anotação
tem até 20 000 caracteres, a descrição de um ritual até 8 000, a de um item até
2 000; a ficha cresce com mais anotações, rituais e habilidades, não com um campo
só. Esses limites não são do armazenamento.

A **projeção** do painel (`resumo`, v2.16) mora numa célula e tem teto próprio:
40 000 caracteres. Uma projeção real fica muito abaixo disso — ela já deixa os
textos longos de fora —, mas se passar, a coluna guarda só um marcador e o painel
remonta aquela ficha. Nada é cortado, e a ficha não é afetada.

### Os outros campos grandes

Conferidos na v2.15. Todos recusam acima de `MAX_CELULA` em vez de cortar; nenhum
foi migrado — a camada de blocos (`gravarGeracao` / `lerGeracoes` em `Dados.gs`)
recebe a aba de blocos como parâmetro e pode ser usada por outro deles quando
precisar, com uma aba `_BLOCOS` própria.

| campo | o que guarda | risco de passar do limite |
|---|---|---|
| `CAMPANHA_COMBATES.dadosJson` | participantes (até 200, criaturas com o snapshot inteiro), turno e os últimos 40 `opId` | **resolvido na v2.28** — acima do limite, o combate vai para `CAMPANHA_COMBATES_BLOCOS` |
| `CAMPANHA_NOTAS.conteudo` | uma nota do mestre | médio — nota muito longa; dá para dividir em duas |
| `HOMEBREW.dadosJson` | um item, criatura, habilidade ou ritual | baixo — só uma criatura com textos enormes |
| imagens (`PERFIS.avatar`, `PERSONAGENS_FOTOS`, `CRIATURAS_IMAGENS`, `CAMPANHA_DOCUMENTOS_IMAGENS`, `CAMPANHA_CAPAS`) | data URL comprimida no navegador | baixo — o navegador reduz antes de enviar |
| `CAMPANHAS.dadosJson`, `CAMPANHA_ROLAGENS.dadosJson`, `visiveisJson`, `preferenciasJson` | configuração, uma rolagem, listas de ids | nenhum na prática |
