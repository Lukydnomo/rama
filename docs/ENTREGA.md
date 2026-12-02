# Entrega em desenvolvimento

O estado da entrega aberta — o que já foi feito desde a última versão publicada
e o que falta. O fluxo está no [CLAUDE.md](../CLAUDE.md): os pedidos se acumulam
aqui, sem commit e sem registro em `js/versao.js`, até a pessoa dizer “fecha
essa versão”. No fechamento, este arquivo vira o resumo da versão e entra no
commit; o pedido seguinte recomeça a partir do modelo no fim.

## Situação

- **Estado:** fechada — v9.28 GRISALHO (02/12/2026)
- **Base:** v9.27 MOLDE (commit `7825ba9`)
- **Aberta em:** 29/11/2026
- **Classe prevista:** decidida no fechamento, pelo efeito conjunto.

## Pedidos desta entrega

### 1. Mais efeitos na conta da ficha nos Homebrew de Ordem (29/11/2026)

**Comportamento implementado**

- "Efeito na conta da ficha" (origem, trilha, poder paranormal e poder de
  classe Homebrew — `js/ordem/homebrew-ordem.js`, editor em
  `js/paginas/homebrew-origem-trilha.js`) e os passivos das habilidades de
  classe (`js/ordem/habilidades-classe.js`, editor em
  `js/paginas/homebrew-classe.js`) ganharam: **Esquiva**, **Bloqueio**,
  **Deslocamento (m)**, **Atributo** (com o atributo), **SAN (fixo)**,
  **Limite de PE por rodada** e **Resistência a dano** (com o tipo: todos,
  balístico, impacto, perfuração, corte, mental, paranormal e os elementos).
  Faixas próprias por tipo (atributo ±2, deslocamento −9 a 18 m…).
- Motor (`js/ordem/regras.js`): Esquiva e Bloqueio passam a somar efeitos
  desses tipos; SAN soma `sanFixo`; "Dano de corte" no rótulo das
  resistências. Nenhum conteúdo oficial usa esses tipos (nada muda nele).
- Atributo: de poder/trilha entra pelo caminho de sempre; de habilidade de
  classe, no valor do atributo pelo estado da progressão; de **origem
  Homebrew**, desde o início do percurso (só Homebrew) e na composição do
  atributo, com a origem. PV/Defesa acompanham o atributo.
- Os efeitos antigos não ganham campo nenhum: definições e chaves existentes
  ficam iguais.

**Verificado**

- `executar-homebrew-ordem.js` 175 (Esquiva +2, Bloqueio +3, SAN +4, Vigor +1
  no valor e na composição, PV acompanhando, deslocamento +3 m, limite +1,
  resistência 5 a impacto, parcelas com a origem, efeitos antigos e chaves
  iguais) e `executar-habilidades-classe.js` 59 (Agilidade +1 com Defesa,
  Esquiva, resistência mental, reabrir sem somar); todas as demais
  `executar*.js` sem falha.
- Navegador: o menu de efeitos da origem mostra os tipos novos; Atributo
  pede o atributo e a revisão diz "+1 em Vigor".

**Depende do teste da pessoa**

- Criar uma origem/trilha/poder com os efeitos novos e conferir na ficha.

### 2. Efeitos nas habilidades à mão e nos rituais, poder geral e item amaldiçoado (29/11/2026)

**Comportamento implementado**

- **Habilidade criada à mão com efeito na conta**: o editor de habilidade da
  ficha (só em ficha de Ordem) e o da biblioteca Homebrew ganharam o bloco
  "Efeito na conta" (mesma lista fechada do pedido 1; editor novo em
  `js/paginas/efeitos-ordem-editor.js`). A habilidade guarda `efeitosOrdem`
  só quando há efeito (`js/habilidades.js`). Como o motor calcula só com o
  bloco `ordem`, a ficha mantém um índice derivado
  `ordem.efeitosDeHabilidades`, refeito da árvore a cada leitura
  (`normalizarFicha`) e a cada alteração (`ctx.alterou`) — nunca editado à
  mão (`js/ficha.js`, `js/ordem/regras.js`, `js/ordem/progressao.js`). Os
  números aparecem com o nome da habilidade como origem; tirar a habilidade
  tira o efeito. O índice entra na assinatura do cache da conta (sem isso o
  cabeçalho só mudava ao recarregar).
- **Poder de classe Homebrew "geral"**: no seletor de classe do poder,
  "Poder geral (qualquer classe)". Entra na vaga de poder de qualquer classe
  (oficial ou Homebrew) e cabe nas duas vagas da Evolução Modular
  (`js/ordem/homebrew-ordem.js`, `js/ordem/poderes.js`,
  `js/paginas/homebrew-origem-trilha.js`).
- **Ritual com efeito na ficha ao usar**: cada versão do ritual (editor da
  ficha de Ordem e Homebrew de Ordem) tem "Efeito na ficha ao usar" — até 8
  modificadores da lista da aba Condições (Defesa, perícias, dados…),
  guardados em `versoes[].modificadores` só quando há
  (`js/paginas/ficha-rituais.js`, `js/ficha.js`). Na ficha, Adicionar
  condição → Efeito de ritual mostra o ritual com "bônus na conta" e traz os
  modificadores da versão escolhida, com a duração do ritual; sem duração
  escrita, vale a cena (`js/ordem/telas/efeitos-janela.js`).
- **Item amaldiçoado** no Homebrew de Ordem (ex.: as Faixas da Vidência):
  elemento, categoria, espaços e "é vestimenta" (avançado); na ficha fica no
  grupo amaldiçoado e na mesma gaveta (filtro) dos oficiais, "Itens
  amaldiçoados" — antes criava um filtro "Amaldiçoado" à parte
  (`js/homebrew-adaptadores.js`; teste em `executar-homebrew-ordem.js`).

**Verificado**

- `executar-homebrew-ordem.js` 191 (efeitos da habilidade à mão: índice,
  Esquiva/Vigor com a origem, remoção, exportar/importar com ids novos, reler
  sem duplicar, cache; poder geral no Ocultista e no Combatente e grupo
  modular; modificadores por versão do ritual; item amaldiçoado salvo e na
  ficha). Todas as `testes/executar*.js` e o servidor de testes sem falha.
- Navegador (`rama-medicao`, conta dona, ficha Jeff): habilidade com Defesa
  +1 sobe DEF 17 → 18 e volta ao tirar, na hora; ritual novo com Defesa +5
  aplicado pela aba Condições leva DEF 17 → 22; no Homebrew aparecem o bloco
  da habilidade, "Poder geral (qualquer classe)", o editor de modificadores
  do ritual e "Item amaldiçoado" com os campos.

**Depende do teste da pessoa**

- Criar uma habilidade com efeito numa ficha de Ordem, um ritual Homebrew com
  efeito e aplicá-lo pela aba Condições, um poder geral e um item
  amaldiçoado.

**Backend**

- Nenhum `.gs` muda neste pedido.

### 3. Efeito na conta nos itens Homebrew de Ordem (29/11/2026)

**Comportamento implementado**

- O editor de item Homebrew de Ordem (todos os tipos menos munição e
  consumível) ganhou "Efeito na conta da ficha" (até 4, editor de
  `js/paginas/efeitos-ordem-editor.js`, agora com filtro de tipos e aviso de
  mudança) e "O efeito vale": **em uso** (padrão) ou **enquanto estiver no
  inventário** (`js/homebrew-adaptadores.js`, `js/paginas/homebrew-editor.js`).
- Tipos para item: Defesa, Esquiva, Bloqueio, Deslocamento, Resistência a
  dano e Bônus em perícia (`EFEITOS_DE_ITEM` em `js/ordem/homebrew-ordem.js`).
  **Decisão:** PV/PE/SAN, limite de PE e Atributo ficam de fora, porque essas
  contas são feitas sem o inventário — o item não mudaria nada.
- O item guarda `ordem.efeitos` (e `efeitosEm: "inventario"`) só quando há
  (`js/ordem/inventario.js`); item sem efeito fica igual.
- Motor (`js/ordem/regras.js`, `montarModificadores`): soma os efeitos com o
  nome do item como origem. "Em uso" = proteção em uso, ou item com
  `emUso`/vestido/empunhado (`RAMAOrdemRegras.itemEmUso`).
- Ficha (`js/paginas/ficha-inventario.js`): o menu do item ganha "Usar X
  (efeito na conta)" / "Tirar de uso" (a proteção usa o botão Usar dela); o
  cartão mostra "Efeito na conta: +2 em Defesa — valendo (em uso)".
- Item enviado da ficha à biblioteca leva os efeitos para o editor.

**Verificado**

- `executar-homebrew-ordem.js` 202 (tipos filtrados, item sem campo novo,
  guardado não soma, em uso +2 Defesa com o item como origem, `emUso` relido,
  no inventário: resistência mental 5 e +3 m, proteção em uso soma o efeito,
  munição/consumível sem o campo). Todas as `testes/executar*.js` sem falha.
- Navegador (`rama-medicao`, dona): item amaldiçoado com Defesa +2 criado no
  Homebrew, adicionado ao Jeff pela biblioteca: DEF 17 guardado → 19 ao usar.

**Depende do teste da pessoa**

- Criar um item com efeito, levar à ficha, Usar/Tirar de uso e conferir a
  Defesa; um com "Enquanto estiver no inventário".

**Pendências / observação**

- O editor de item da própria ficha não edita os efeitos (só o Homebrew).

**Backend**

- Nenhum `.gs` muda neste pedido.

### 4. Filtros de livro só com o que tem conteúdo (29/11/2026)

**Comportamento implementado**

- Na janela de escolha de poder da progressão de Ordem (poder de classe,
  paranormal, geral, trilha…), o filtro "Livro" mostra só os livros que têm
  ao menos uma opção naquela vaga, e o filtro "Elemento" só os elementos
  presentes. O filtro já escolhido continua à vista (para desmarcar); com uma
  opção só, o grupo some (`js/ordem/telas/ordem-escolhas.js`).
- Conferido: os outros filtros de livro de Ordem (catálogo, biblioteca de
  habilidades da ficha, biblioteca de itens, abas de origem da criação) já
  montavam as opções a partir do conteúdo — não mudaram.

**Verificado**

- Todas as `testes/executar*.js` sem falha.
- Navegador (`rama-medicao`, Jeff, poder de classe do NEX 15%): somem AS7,
  AS11 e Extra; o AS9 fica (4 poderes de Combatente).

**Depende do teste da pessoa**

- Abrir vagas de poder de outras classes e conferir os livros listados.

**Backend**

- Nenhum `.gs` muda neste pedido.

### 5. Personagens de Idade Variada em Ordem Paranormal I (02/12/2026)

**Comportamento implementado**

- Regra opcional nova `idadeVariada` (OPRPG p. 172-174), a mesma chave na
  criação e na aba Regras (categoria Personagem e progressão), começa
  desligada. Regras em `js/ordem/idade.js` (novo); tela da ficha em
  `js/ordem/telas/ficha-idade.js` (novo). A idade fica em `ordem.idade` — só
  existe quando há algo (ficha antiga continua sem o campo e igual).
- **Criação** (`js/ordem/telas/ordem-criar.js`): na etapa Conceito, "Idade
  (anos)" e o interruptor "Aplicar regras de idade" antes da forma de
  progressão, com a faixa, os traços e o motivo quando é só informativa
  (Mundano, Sobrevivente, Patentes). Com a regra ligada a idade é obrigatória
  (9+). NEX/nível mostram "informado + ajuste = final" (Maduro +5% / Idoso
  +10%; Nível + NEX: +1 / +2 níveis sem exposição) e o final concede os marcos.
  Atributos com base e teto por faixa (Criança: For/Vig 0 até 1; Adolescente:
  For 0 até 2) — o zero obrigatório não rende ponto. Origem: Página em Branco /
  Anos de Formação escolhem os benefícios (perícias e poder); a perícia que
  fica de fora volta a ser escolhível nas perícias. Revisão com a idade e as
  pendências (O Peso da Idade, Vivência) no fluxo existente.
- **Motor** (`js/ordem/regras.js`, `js/ordem/progressao.js`): traços da faixa e
  desvantagens como modificadores com a origem identificada; resistência +5 numa
  conta separada (nunca Bloqueio/Esquiva); deslocamento 6 m da Criança no lugar
  dos 9; `soTeste` para os "–5 em testes" (Bloqueio e Esquiva não mudam);
  Rabugento pelo atributo que a perícia usa (`modTestesDoAtributo`); Frágil e
  Melancólico por degrau (PD com Jogando sem Sanidade). Poder de origem não
  escolhido não vale (efeitos, vaga de opção, AS5/AS9, cartão "suspenso") e as
  perícias de origem não escolhidas contam como destreinadas enquanto a regra
  vale. Vagas novas: `i.vivencia` (poder de classe), `i.beneficiosOrigem` e
  `i.desvantagens` (tipo `idade`, janela em ficha-idade.js). Decrepitude recusa
  Agi/For/Vig nos Aumentos de Atributo recebidos como idoso.
- **Bônus inicial com procedência**: `bonusInicial { modo, valor, delta,
  informado }`; ligar/desligar/religar, trocar a forma de progressão (todas as
  chaves passam por `RAMAOrdemIdade.alternarRegra` em ficha-ordem.js) e
  corrigir a criação aplicam exatamente uma vez; desligar tira e guarda.
- **Ficha**: cartão da regra com idade (editável mesmo desligada), faixa,
  situação, faixa da criação, bônus, traços, desvantagens (com etiqueta de
  automação), benefícios de origem, avisos (atributos acima do limite) e a
  simulação "Ao ligar/desligar". Mudar de faixa pergunta: **envelheceu em jogo**
  (só desvantagem nova, histórico para a Decrepitude) ou **corrigir a criação**
  (bônus acompanha, uma vez; atributos nunca redistribuídos). Aba Geral: painel
  assistido (Tosse 1d6, "usei a esquiva: Gota", "investida: Fatigado até o fim
  da cena", lembretes). Resultado de teste/ataque: Gota e Pulmão Ruim pelo
  atributo usado (dano 1d6 uma vez por resultado), Tosse em Presença, Rabugento
  em teste de Presença puro, notas de Pequeno/manobras/investida; inventário
  avisa a restrição de mãos do Pequeno sem apagar a arma.
- Exportação de Ordem (PDF/PNG) com a linha "Idade" (`js/exportar/modelo-ordem.js`);
  normalização, exportar/importar e sincronização preservam tudo.
- Scripts incluídos em todas as páginas que carregam o motor de Ordem.

**Decisões**

- O bônus de Maduro/Idoso é o único efeito gravado no valor (NEX/nível), com
  estado para não duplicar; todo o resto é recalculado.
- Ligar numa ficha pronta registra a idade atual como faixa da criação (com
  simulação antes). Quem não era agente na criação nunca recebe bônus inicial.
- Benefício de origem sem escolha (ficha antiga ao ligar): poder suspenso até
  decidir; perícias só saem depois da escolha.
- Sem evento confiável de início de rodada, cena ou descanso: Tosse, Distraído,
  Sono Ruim e Teimoso ficam como ação assistida/lembrete.

**Verificado**

- `testes/executar-idade.js` (novo, 71): fronteiras 12/13…64/65; ficha sem
  idade e 70 anos desligada iguais; Mundano/Patentes informativos; Maduro 5%→10%
  e Idoso 5%→15% sem duplicar ao reabrir/religar; ligar numa ficha pronta e a
  simulação; Idoso em Nível + NEX nível 1→3 com exposição 0%; troca de forma;
  Frágil –20 PV e Melancólico –10 PE/PD no nível 10; Criança Defesa/deslocamento/
  resistência separada/Furtividade; Juntas Duras/Definhamento sem mexer em
  Esquiva/Bloqueio; Rabugento pelo atributo usado; Gota/Pulmão; Pequeno e armas;
  benefícios de origem (poder, perícia destreinada, desligar devolve);
  Vivência; Decrepitude; envelhecer × corrigir; normalizar/importar/exportar.
  `testes/casos.js` atualizado (34 regras). Todas as `testes/executar*.js` e o
  servidor de testes sem falha.
- Navegador (`rama-medicao`, conta dona): criação Maduro (NEX 10%, PV 30 → 26
  com Frágil, pendências O Peso da Idade e Trilha), reabrir mantém 10%,
  desligar/religar 5% ↔ 10%, PV gasto não volta ao mudar o máximo, envelhecer
  50→70 (NEX igual, 3ª desvantagem pendente), Gota no teste de Reflexos aplicada
  uma vez; criação Criança (teto e zero obrigatório, Página em Branco, Defesa
  15, deslocamento 6 m, Furtividade +5, poder de origem suspenso); etapa 1 em
  Nível + NEX (nível 1 + 2 = 3, exposição 5%) e Patentes (informativa). Cartão
  conferido também no Modern20. Console sem erros.

**Depende do teste da pessoa**

- Criar personagens de várias idades nos dois modos, conferir a ficha, ligar a
  regra numa ficha pronta, envelhecer e corrigir a idade, e as ações assistidas.

**Backend**

- Nenhum `.gs` muda neste pedido (o servidor guarda `ordem.idade` como vem).

## Arquivos tocados

`js/ordem/regras.js`, `js/ordem/homebrew-ordem.js`,
`js/ordem/habilidades-classe.js`, `js/ordem/progressao.js`,
`js/paginas/homebrew-origem-trilha.js`, `js/paginas/homebrew-classe.js`,
`testes/executar-homebrew-ordem.js`, `testes/executar-habilidades-classe.js`,
`js/paginas/efeitos-ordem-editor.js` (novo), `js/habilidades.js`,
`js/ficha.js`, `js/paginas/ficha.js`, `js/paginas/ficha-habilidades.js`,
`js/paginas/ficha-rituais.js`, `js/paginas/homebrew.js`,
`js/ordem/poderes.js`, `js/ordem/telas/efeitos-janela.js`,
`js/homebrew-adaptadores.js`, `ficha/index.html`, `homebrew/index.html`,
`js/ordem/inventario.js`, `js/paginas/homebrew-editor.js`,
`js/paginas/ficha-inventario.js`, `css/homebrew.css`,
`js/ordem/telas/ordem-escolhas.js`, `js/ordem/idade.js` (novo),
`js/ordem/telas/ficha-idade.js` (novo), `testes/executar-idade.js` (novo),
`js/ordem/opcionais.js`, `js/ordem/telas/ordem-criar.js`,
`js/ordem/telas/ficha-ordem.js`, `js/ordem/telas/ficha-origens.js`,
`js/ordem/telas/ficha-arquivo5.js`, `js/ordem/telas/ficha-arquivo9.js`,
`js/ordem/arquivo5.js`, `js/exportar/modelo-ordem.js`, `testes/casos.js`,
`docs/ORDEM-REGRAS.md`, `CLAUDE.md` e as páginas `index.html`,
`personagens/`, `ficha/`, `campanha/`, `campanhas/`, `perfil/`, `homebrew/`,
`testes/index.html`, `testes/biblioteca.html`, `testes/arrastar.html`;
`docs/ENTREGA.md`.

## Fechamentos

<!-- Ao fechar: “vX.Y.Z CODINOME — commit abc1234 — DD/MM/AAAA”, e a Situação
     passa a “fechada”. Um novo pedido zera as seções acima com o modelo. -->

- v9.28 GRISALHO — commit `v9.28 GRISALHO` (o próprio commit que traz este
  arquivo; o hash está no `git log`) — 02/12/2026. Pedidos 1 a 5. Classe
  minor: capacidades novas e compatíveis (regra de idade, efeitos na conta em
  habilidades/itens/rituais, poder geral, item amaldiçoado), sem reorganizar
  a experiência central nem mudar dados de forma incompatível. Backend: nenhum
  `.gs`. Todas as suítes `testes/executar*.js` passaram no fechamento
  (inclusive o servidor de testes).

- v9.27 MOLDE — commit `v9.27 MOLDE` (o próprio commit que traz este
  arquivo; o hash está no `git log`) — 28/11/2026. Pedidos 1 e 2. Backend:
  `Feedback.gs` e nova versão da implantação. Todas as suítes
  `testes/executar*.js` passaram no fechamento (inclusive o servidor de testes).

- v9.26.0 TRANSCRITO — commit `v9.26.0 TRANSCRITO` (o próprio commit que traz
  este arquivo; o hash está no `git log`) — 28/11/2026. Pedidos 1 a 8.
  Backend: `Ordem.gs`, `Dados.gs`, `Sistemas.gs`, `Campanhas.gs`, `Codigo.gs`,
  `setupRama()` e nova versão da implantação. Todas as suítes
  `testes/executar*.js` passaram no fechamento (inclusive o servidor de testes).

---

## Modelo (para abrir a próxima entrega)

```
## Situação
- **Estado:** aberta
- **Base:** vX.Y.Z CODINOME (commit `abc1234`)
- **Aberta em:** DD/MM/AAAA
- **Classe prevista:** revisão | minor | major — efeito conjunto (decidida no fechamento)

## Pedidos desta entrega
### 1. Título (DD/MM/AAAA)
**Comportamento implementado** · **Decisões** · **Verificado** ·
**Depende do teste da pessoa** · **Backend** · **Pendências**

## Arquivos tocados
```
