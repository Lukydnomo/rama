# Entrega em desenvolvimento

O estado da entrega aberta — o que já foi feito desde a última versão publicada
e o que falta. O fluxo está no [CLAUDE.md](../CLAUDE.md): os pedidos se acumulam
aqui, sem commit e sem registro em `js/versao.js`, até a pessoa dizer “fecha
essa versão”. No fechamento, este arquivo vira o resumo da versão e entra no
commit; o pedido seguinte recomeça a partir do modelo no fim.

## Situação

- **Estado:** fechada — v11.0 CONSTELAÇÃO, 27/12/2026 (o commit que traz este arquivo)
- **Base:** v10.0 TRILHA (commit `005f643`)
- **Aberta em:** 12/12/2026
- **Classe:** major (justificativa em Fechamentos).

## Pedidos desta entrega

### 1. Ordem I: espaço sobrando acima da legenda das siglas na Revisão (12/12/2026)

**Comportamento implementado:** na etapa Revisão da criação de Ordem I, «O que significam as siglas» fica logo
abaixo de Recursos e Defesa e Atributos. Antes, herdava o espaço entre seções da faixa (`--e4`). A legenda sobe
com `margin-top` negativo (`.criacao-revisao__legenda` em `css/componentes.css`, que vale para Legacy e Modern20).
Depois do retorno da pessoa ("tá na mesma"): o resumo também perdeu a altura cheia de toque (44 → 32 px), e a faixa encolhe `--e2` embaixo. Assim some o vazio dos dois lados.

**Verificado:** no `rama-medicao`, com a mesma estrutura de classes dentro da janela de criação, a distância dos números até a caixa do resumo caiu de 20 px para 4 px (o texto fica centrado nos 40 px de toque). `executar-tema.js` sem falha. A Revisão completa não foi preenchida no navegador. **Depende do teste da pessoa:** abrir a Revisão de um personagem de Ordem. **Backend:** nada; atualizar a página basta.

### 2. Hora de Aventura: Roleplaying Game como sistema nativo (18–19/12/2026)

Fonte: livro da RetroPunk (1ª ed., 2017). Sistema `hda`, bloco `ficha.hda`, **schema 42**. Regras,
cobertura do livro, efeitos, interpretações, Homebrew e limitações: [`docs/HDA.md`](HDA.md).

**Comportamento implementado:**
- **Sistema e capa**: registro em `js/sistemas.js` e `backend/Sistemas.gs`; capa na escolha de
  sistema, na lista de personagens e de campanhas.
- **Criação guiada** (6 etapas: quem é, atributos 5/4/3 ou alternativa, proezas e magia pelos
  espaços, defeito, equipamento inicial, revisão). Ao concluir: objetos na ficha e 5 PH, uma vez
  só. Refeita no pedido 3 como janela única em Personagens.
- **Ficha** (Legacy e Modern20, Normal e Edição): Aventura (atributos clicáveis, saúde, PH, XP,
  estados, 48 ações + Conjurar, rolagem livre, mesa local), Proezas, Equipamento e magia,
  Experiência (lançamentos, compras com XP desfazíveis), Anotações.
- **Teste interativo**: reserva com a origem de cada parcela, condicionais marcáveis,
  dificuldade, circunstância, PH (+2 dados, também comprado na hora por 2 XP); dados na mesa,
  conversões, repetições, travar, reações, ajuda, competição, alocação dos magníficos, aplicação.
- **Mesa de Ooo** (campanha): tempo, combate e iniciativa, áreas, personagens do mestre (livro,
  em branco ou Homebrew; ocultos e o que revelar), dano, cura, estados, PH (inclusive o do mestre,
  p. 212), XP, registro e notas privadas; os jogadores veem a vista calculada no servidor.
- **Catálogo**: proezas (182), ações (49), estados, defeitos, equipamento, objetos especiais,
  magia, regras rápidas e personagens e criaturas (74), com cópia para o Homebrew.
- **Homebrew**: proeza, objeto/arma/armadura/narrativo, personagem ou criatura, defeito, estado e
  ação, com cópias versionadas e efeitos só declarativos; pacotes e recursos (Saúde) das ações
  Universais.
- **Exportação** PDF/PNG com modelo próprio (refeita no pedido 3, no desenho da folha); **Ajuda**:
  artigo, percurso de 5 etapas e a demonstração `ficha/?demo=hda`.

**Decisões:** as interpretações numeradas em `docs/HDA.md` (1–15). Criaturas de Hora de Aventura
ficam fora dos combates de Ordem e da Universal. Pontos de Herói ficam fora dos recursos das
ações Universais (o gasto segue a mesa).

**Verificado** (na época; os números atuais estão no pedido 3): todas as suítes
`testes/executar*.js` sem falha (inclusive o servidor de testes, 43 ok); `executar-hda.js` 184,
`executar-backend.js` 2583 (com `hda-backend.js`: mesa, diário, permissões, troca de sistema e
Homebrew no servidor), `executar.js` 4523,
`executar-catalogo.js` 65, `executar-exportar.js` 75. No navegador (`rama-medicao`): criação
completa, teste com condicional e aplicação, proeza/estado/criatura Homebrew criados e usados
na ficha e na Mesa de Ooo, compra com XP de proeza Homebrew, Catálogo, demonstração da Ajuda
(etapa de teste concluída rolando), exportação (1 página com os estados), 375 px, claro e
escuro, Modern20, compacta e 150%, sem erro no console.

**Defeitos achados e corrigidos na verificação:** a aba Proezas do Catálogo sumia (o texto dos
efeitos quebrava em 4 proezas do livro); os níveis de encantamento iam até 5 (são 0–3); o
"-1" sem o sinal de menos; o título do editor dizia "habilidade"; a revisão do editor não
mostrava o efeito; as compras com XP não listavam proezas da biblioteca; textos de destino do
Homebrew prometiam o defeito "na ficha".

**Depende do teste da pessoa:** uma campanha de verdade com duas contas (mestre e jogadora) no
`Abrir testes.cmd`, depois de reiniciar o servidor de testes; e, no Apps Script, o
`setupRama()`.

**Backend:** arquivo novo `HoraDeAventura.gs`; atualizar `Sistemas.gs`, `Dados.gs`,
`Campanhas.gs`, `Codigo.gs` e `HomebrewPacotes.gs`; rodar `setupRama()` uma vez (cria
`CAMPANHA_HDA`) e publicar nova versão da implantação. Depois de mudar o motor:
`deno run --allow-read --allow-write testes/gerar-hda-gs.js`.

**Dados:** schema da ficha 41 → 42 (sem conversão; as outras fichas não mudam). Fichas de
exemplo da Ajuda regeneradas (`testes/gerar-demos-ajuda.js`), inclusive `hda.json`.

**Pendências / no fechamento:** trocar "entrega em desenvolvimento" pelo número da versão nas
seções novas dos `docs/`; há rótulos antigos iguais de seções já publicadas (v10.0 e
anteriores) em API, DATABASE, CHARACTER_SCHEMA, PERMISSIONS, CAMPAIGNS e ORDEM-REGRAS para
revisar.

### 3. Hora de Aventura: revisão corretiva, folha temática e criação em janela (19/12/2026)

Pedido com a folha original em PDF. Regras, interpretações novas (16–25), integridade e
limitações: [`docs/HDA.md`](HDA.md).

**Comportamento implementado:**
- **Criação em janela única** (Personagens), no padrão dos outros sistemas: seis etapas com
  navegação direta, o que falta em cada uma, rodapé Voltar / Continuar / Salvar sem concluir /
  Concluir. Abrir não grava; "Salvar sem concluir" cria uma ficha só (clique duplo e resposta
  perdida não duplicam); concluir aplica os benefícios uma vez; a ficha em andamento retoma a
  janela na etapa salva; reabrir uma ficha concluída edita um rascunho separado que preserva o
  jogo; "Trocar o defeito" (modo Edição) abre na etapa Defeito; caminho rápido por modelo do livro
  para personagens que não são heróis.
- **Folha temática** de duas páginas, reproduzindo a original (pergaminho, moldura e barras
  douradas, letra manuscrita (a do sistema; ver o pedido 8), artes tiradas do PDF em `assets/hda/ficha/`, crédito
  "TM & © Cartoon Network 2017"): página 1 Aventureiro e página 2 Diário, tudo clicável (teste,
  consulta de proeza, PH, estado, defeito, experiência); retrato redondo pelo mecanismo de
  retratos; painéis conforme os destaques (2, 3, 4 ou mais); Legacy, Modern20, escuro, 375 px e
  150%. As abas continuam abaixo; as 48 ações ficam agrupadas por atributo, com busca. Campo
  novo de texto: o diário (conhecidos e notas já existiam e ganharam lugar na página 2).
- **Exportação** no mesmo desenho: duas páginas e continuações no mesmo estilo, sem encolher o
  texto; só proezas ativas nos painéis; compras ativas e desfeitas marcadas; biografia separada do
  registro mecânico; estados Homebrew pelo nome; retrato; artes e fonte carregadas antes de
  desenhar (gancho `preparar` novo em `js/exportar/motor.js`), com desenho vetorial se faltarem.
- **Os oito defeitos**, cada um com regressão escrita antes (grupo K de `executar-hda.js`):
  1. o histórico narrativo sumia na normalização → `historico` é a biografia (texto), `registro`
     a lista mecânica e `diario` o diário; limites iguais na tela e na gravação; a lista antiga
     vira registro, sem `[object Object]`;
  2. a reação podia ser rolada de novo sem custo → recusado; repetir só com 1 PH; recusar depois
     de ver os dados não vale;
  3. resoluções pendentes caíam no limite de 30 → só as encerradas cedem; com 30 pendentes, a
     nova é recusada antes de qualquer gasto;
  4. desfazer o atributo novo deixava a melhoria dependente ativa → recusado, dizendo o que
     desfazer antes;
  5. lançamentos antigos de XP saíam do saldo → nada que conta é cortado; limite declarado, com
     recusa antes de gravar (301 lançamentos somam 301; 202 compras mantêm o atributo antigo);
  6. magia de nível 5 e escola alheia passavam → níveis 0–3 e escola válida na tela, no motor, na
     normalização e no servidor;
  7. o mesmo magnífico reduzia o custo uma vez por alvo → a redução é do teste inteiro (nível 2
     com um magnífico custa 1, não 0);
  8. a mesma poção servia duas vezes → a poção em uso fica reservada; trocada por outra de mesmo
     nome, o teste não aplica nem cobra.
- **Lacunas completadas** (grupo L): competições (p. 65); áreas, alcance e dificuldade à
  distância e economia de ações, opcionais no painel "Regras da mesa"; magia improvisada com
  efeitos e modificadores; proezas que agora agem (Astuto, Invisibilidade, Atento, Metamorfo,
  Preciso, Mudança de tamanho, Rebelde, Contra-ataque, Investida, Birrento, Insistente); regras de
  PH (ajuda, uma finalidade por turno, ponto de 2 XP); defeito Homebrew na Edição e ações Homebrew
  na lista de ações; prévia "Ao aplicar"; histórico de rolagens da campanha com o total.
- **Persistência e campanha** (grupos M e N, `hda-backend.js`, `casos.js`): nova tentativa com o
  mesmo `opId`, guardada na aba (faixa "Tentar de novo" / "Descartar", também depois de
  recarregar); respostas fora de ordem ignoradas; falha de leitura não vira mesa avulsa nem dá
  papel de mestre; prévia assinada e revalidação na aplicação ("A situação mudou"); compras
  concorrentes entre abas (vale a gravada antes, a outra volta inteira com o XP); diário que
  confere o pagamento antes e nunca dá benefício sem débito; vista sem `dono`, `autor`, decisões
  e reservas alheias, alvos ocultos e rolagens ocultas.

**Auditoria dos efeitos** (`RAMAHdA.auditoriaDeProezas`): efeitos 109 automáticos, 71
condicionais e 35 assistidos (215); proezas 91, 60 e 31 (182). Antes da auditoria: 132/71/12 e
108/64/10 — 23 efeitos que dependem de escolha passaram a assistidos.

**Defeitos achados na verificação e corrigidos:** a tela da jogadora quebrava quando um
personagem do mestre preparava um teste contra a personagem dela (a vista reduzida não manda as
parcelas da reserva; `hda-comum.js`); na distribuição alternativa da criação, os nomes dos
atributos ficavam espremidos letra a letra (`.hda-passo`, `css/hda.css`); a folha usava
`overflow-wrap: anywhere`, que o teste de tema proíbe; a exportação repetia "(continuação)
(cont.)" no título e partia o equipamento.

**Verificado:**
- Terminal: `executar-hda.js` 357 (grupos K, L, M e N novos), `executar-backend.js` 2601 (prévia,
  situação mudou, privacidade, diário sem benefício sem débito), `executar.js` 4527 (mescla da
  ficha de HdA), `executar-exportar.js` 101 (folha temática: páginas, continuações, artes; 3, 4
  e 6 destaques dentro da moldura), `executar-tema.js` 352, `executar-ajuda.js` 112, servidor de
  testes 43; todas as outras `testes/executar*.js` sem falha, rodadas de novo depois da última
  mudança. Cópia do motor regenerada (`gerar-hda-gs.js`).
- Navegador (`rama-medicao`; mestre, dona e leitora em contextos separados): criação pela janela
  (salvar sem concluir, retomar, concluir, reabrir e cancelar, clique duplo, resposta perdida),
  4 destaques, folha em Legacy, Modern20, 375 px e escuro a ~150%; teste com condicional,
  conversão do 6, decisão, prévia e aplicação; campanha criada pelo mestre, personagem da dona
  vinculada, personagem do mestre do livro e combate; maga com Conjurar e prévia de custo, poção
  preparada e usada, competição com vencedor nas duas contas, economia de ações, Investida
  oferecida ao mestre, dano aplicado com a prévia; ação sem resposta e "Tentar de novo" sem
  duplicar; leitora só leitura; jogadora vendo o teste do mestre contra ela (reserva reduzida,
  sem erro); exportação real (PDF A4 de 3 páginas e 3 PNG de 1488×2105, abertos e conferidos);
  "Trocar o defeito" abrindo na etapa 4; percurso da Ajuda (destaque no medalhão, etapa de teste
  concluída ao rolar). Sem erro no console.
- **Só nos testes do terminal** (não passaram pelo navegador): o botão de Contra-ataque, as
  escolhas de Birrento, Insistente e Preciso, a dificuldade dita pelo mestre com áreas
  controladas, e o fim da sequência de duas contas (encerrar a cena, distribuir XP, comprar uma
  melhoria, recarregar as duas contas e conferir).

**Correção ao relatório deste pedido:** o relatório dizia que a ficha de teste Lia Lume
manteve Aplicado, Astuto e Mago e que a causa não fora encontrada. Estava errado: o Astuto se
perdeu de fato, e a causa foi achada no pedido 4 (ver “Astuto” lá).

**Depende do teste da pessoa:** a sequência completa com duas contas no `Abrir testes.cmd`
(reiniciar o servidor de testes antes, por causa do `.gs`), observando se alguma proeza some da
ficha depois do jogo na mesa; a comparação da folha com a impressa.

**Backend:** atualizar `HoraDeAventura.gs` (parte escrita à mão: respostas com `mudou` e
`estrutural`, pagamento conferido antes de gravar, diário que grava primeiro quem paga, linha
privada para o mestre, histórico de rolagens com o total, fichas ocultas fora da lista da
jogadora; e a cópia do motor, regenerada). Nenhuma aba nova: o `setupRama()` do pedido 2 basta.

**Dados:** dentro do schema 42, ainda não publicado: `hda.historico` passa a texto, `hda.registro`
(lista) e `hda.diario` são novos; uma ficha com a lista antiga em `historico` tem a lista lida
como registro (sem conversão destrutiva). Na mescla entre abas, `hda.registro` une por `id`
(`js/sync.js`). A ficha de exemplo da Ajuda de HdA (`assets/ajuda/demos/hda.json`) foi
regenerada no formato novo; as dos outros sistemas ficaram como estavam (o gerador só trocaria
ids e datas).

### 4. Hora de Aventura: experiência digital e direção de arte (19–20/12/2026)

A ficha deixa de imitar as duas páginas impressas e passa a ser **uma experiência só**, organizada
pelo uso. A folha impressa fica só na exportação PDF/PNG (`js/exportar/modelo-hda.js`, desenho
mantido). O bloco `hda`, o motor e as operações são os mesmos: nenhuma representação paralela.

**Cabeçalho** (`.hda-topo-ficha`):
- Retrato na nuvem (ou iniciais), nome, conceito, tipo, tamanho, formas e escola.
- O defeito abre gatilho, consequência e enfrentamento.
- Quatro recursos (corações de saúde, escudo de PH, medalha de XP, estados) abrem uma gaveta
  com o que se faz com cada um:
  - dano e recuperação, para o mestre ou a mesa local;
  - curar com PH, ignorar estado, pagar com 2 XP;
  - tirar e aplicar estados.
- A linha da mesa (campanha, aventura, sessão, cena) tem “Fim do meu turno” quando é a vez da
  pessoa.
- Em 320 px os quatro recursos ficam numa linha só.

**Aventura**:
- Atributos como medalhões. Os em destaque são maiores, e 2, 3 ou 4 destaques mudam a grade.
- **Painel de ação** (`js/hda/telas/hda-painel.js`):
  - o início mostra o BMO, “Esperando por você” e atalhos (teste improvisado, conjurar, usar ou
    preparar poção);
  - a busca cobre as 48 ações, Conjurar e as ações Homebrew;
  - o atributo mostra as próprias proezas, as ações dele e as que ele faz por proeza (“Também
    com Músculos, por Bruto”).
- No computador o painel fica ao lado, fixo; no celular entra logo abaixo do que foi tocado.
- A faixa “Uma decisão espera você”, no topo, leva a qualquer decisão pendente, de qualquer aba.

**Teste em etapas** (`hda-rolagem.js`, reescrito):
- Antes de rolar, nesta ordem:
  1. escolher;
  2. reserva: total grande, dados, limiar e de onde vem cada parte, atualizada ao vivo;
  3. dificuldade num controle único: opções do livro + “Outra”;
  4. condicionais e alvos em fichas marcáveis;
  5. “Ajustes” recolhidos: circunstância, atributo alternativo, PH +2/+3, contra quem,
     dificuldade do mestre;
  6. custo escrito antes dos botões “Rolar N dados” e “Só preparar”.
- Depois de rolar:
  - dados na mesa: repetir, converter, confirmar;
  - reações;
  - magníficos agrupados (geral, “para o teste inteiro”, por alvo), com saldo vivo e prévia do
    efeito; o passo dos magníficos para no saldo;
  - “Ao aplicar” antes de Aplicar.
- Recolher não desfaz nem repete: a resolução segue na mesa.

**Proezas**:
- Coleção agrupada por atributo, com filtros.
- Cada cartão mostra:
  - o tipo de uso (ativável, condicional, de mesa, sempre vale);
  - condição, custo e magníficos;
  - o texto longo, expansível;
  - as ações (forma, ativar com PH, tamanho).
- O modo Edição usa a mesma organização, com Tirar e “+ Proeza de X”.

**Equipamento e magia**:
- Grupos: em uso, poções, mochila, fora de alcance. “Usar a poção” abre o painel.
- A magia mostra escola e foco, e os encantamentos com Conjurar (já com Teimosia ou com o
  substituto por proeza).
- Também improvisar e preparar poção.

**Personagem e diário** (aba nova, `RAMASecaoHdaPersonagem`): quem é, defeito, histórico,
conhecidos, diário e notas. Os textos são editáveis a qualquer hora, fora do modo Edição.

**Experiência**:
- Medalha; melhorias com custo, explicação e motivo; compras com Desfazer.
- Recolhidos: XP recebido, critérios e registro.

**Mesa de Ooo** (`campanha-hda.js`):
- Faixa de situação:
  - a ação principal (Iniciar combate / Passar a vez);
  - Fim da cena;
  - o resto num menu.
- Decisões em andamento vêm primeiro.
- Cartões:
  - mostram iniciais, escudo, corações, atributos e estados;
  - Agir abre o mesmo painel da ficha, dentro do cartão;
  - Dano, Curar e um menu.
- Vista da jogadora, sem os controles do mestre:
  - “Sua personagem” (Agir, Abrir a ficha);
  - decisões e competições;
  - quem está na cena e o registro.

**Criação**:
- A janela segue o tema.
- No celular:
  - o rodapé tem Voltar e Continuar;
  - “Salvar sem concluir” vira link;
  - “Concluir” só aparece na última etapa.

**Identidade** (`css/hda-ficha.css`, reescrito):
- Variáveis `--hf-*`.
- `.hda-tema` aplica, no claro e no escuro:
  - pergaminho;
  - moldura e caixa desenhadas;
  - barras douradas;
  - a fonte manuscrita.
- `:root[data-hda-apresentacao="rama"]` desliga a identidade e deixa os tokens do site. Serve
  de base para o seletor global futuro (não implementado).
- Respeita Legacy/Modern20, densidade, escala, foco, movimento reduzido e cores forçadas.

**Tutorial e Ajuda**: o percurso de HdA fala do painel de ação, dos tipos de uso das proezas, do
escudo e da medalha.

**Astuto (causa encontrada)**:
- O defeito:
  - as janelas de escolher proeza e de comprar melhoria guardavam a ficha **do momento em que
    abriam**;
  - ao confirmar, gravavam a escolha sobre essa cópia;
  - se outra mudança entrasse no meio (outra proeza escolhida, uma sincronização da mesa), a
    gravação devolvia a ficha ao estado da abertura, e o que entrou depois sumia;
  - foi o que levou o Astuto da Lia Lume.
- A correção:
  - as duas janelas leem `ctx.ficha.hda` na hora de confirmar;
  - acrescentam por `RAMAHdA.acrescentarProeza`, que trabalha numa cópia normalizada, recusa
    duplicata, falta de especificação e falta de espaço de criação, e leva junto a cópia
    Homebrew.
- Testes em `executar-hda.js`: O1 (o defeito reproduzido e o certo), O2 e O3.

**Verificado no navegador** (`rama-medicao`; dona, mestre e leitora em contextos separados):
- Ficha:
  - fichas sintéticas com 2, 3 e 4 destaques; cabeçalho e gavetas;
  - atributo → ações → preparo → rolar → confirmar → aplicar;
  - condicional mudando a reserva ao vivo; PH em Ajustes;
  - Conjurar pelo cartão do encantamento (Teimosia, magnífico reduzindo o custo, com prévia);
  - Atacar por Músculos via Bruto;
  - Proezas; Personagem e diário (diário gravado); Experiência (comprar e desfazer).
- Campanha HdA nova:
  - o mestre acrescenta Lobos do Abraço e age pelo cartão (Assustar contra a Finna);
  - a jogadora vê a faixa na ficha e reage;
  - o mestre aplica;
  - vista da jogadora na Mesa.
- Leitora: só consulta (ações com “?”, gaveta “Só leitura”).
- Criação em 375 px; Edição em densidade compacta a 375 px.
- Matriz visual:
  - escuro e claro; Legacy e Modern20;
  - 1440, 1280, 375 e 320 px;
  - escala 150% pela preferência real (`rama.pref.escala`);
  - apresentação “rama”.
- Sem erro no console.
- Ajustes que saíram dessa verificação:
  - medalhão marcado herdando fundo escuro;
  - mesa local empurrada pelo painel;
  - Conjurar herdando Músculos;
  - foco do Diário;
  - painel sob o cabeçalho fixo no celular;
  - chips esticados;
  - compra desfeita com “?”;
  - recursos 3+1 em 320 px;
  - ícone do dado do botão Rolar (desenhado em CSS);
  - alvos sem marca;
  - decisão repetida na lista e no painel.

**Ficou sem ver no navegador** e foi visto no pedido 8: competições, poções, recuperação de
operação, tutorial completo e exportação. Continua sem ver: o zoom real do navegador.

**Depende do teste da pessoa**:
- jogar uma cena em duas contas no `Abrir testes.cmd`, usando o painel na ficha e na Mesa
  (reiniciar o servidor antes: o `.gs` mudou);
- conferir em telas reais de celular;
- dizer se a identidade visual está no tom.

**Backend:** só a cópia do motor em `HoraDeAventura.gs`, regenerada por
`testes/gerar-hda-gs.js` por causa de `acrescentarProeza`. Sem schema novo, sem aba nova.

### 5. Personagens: atalhos Por sistema sem depender do agrupamento (20/12/2026)

- Com **Pastas laterais** no computador, a seção “Por sistema” fica sempre visível. Antes, ela
  só aparecia com “Agrupar por sistema” ligado.
- “Agrupar por sistema” agora só organiza os resultados em blocos. Ligar ou desligar o
  agrupamento mantém o sistema escolhido, a pasta e a busca.
- Mudança em `js/paginas/personagens.js`: `atalhosLigados()` deixa de olhar `estado.agrupar`.
  Quem usa essa condição herda o comportamento novo: `conferirAtalhoDeSistema`,
  `atalhosDeSistema`, `trocarPastaLateral` (“Todos” limpa o filtro de sistema).
- Em Abas e no celular, os atalhos continuam fora e o filtro deles sai junto.
- O texto da Ajuda foi ajustado (`js/ajuda/artigos.js`).
- Ajuste pedido em seguida: nas Pastas laterais a opção “Agrupar por sistema” some e a lista não
  se agrupa (a navegação por sistema fica na lateral). A escolha fica guardada e volta a valer
  no modo Abas. Conferido no navegador: Abas → caixa e grupos; Pastas laterais → sem caixa, sem
  grupos, com atalhos; Abas de novo → caixa e grupos de volta.

**Verificado no navegador** (`rama-medicao`, dona, 1280 px):
- atalhos com o agrupamento desligado, com as contagens certas;
- Ordem Paranormal selecionado, com o agrupamento ligado e desligado mantendo a seleção;
- pasta “Sem pasta” com busca, mantidas ao alternar o agrupamento;
- “Todos” devolve a lista inteira;
- recarregar a página mantém os atalhos;
- trocar para Abas, ou ir para 375 px, não deixa filtro preso;
- Modern20.

**Testes:** `executar-pastas` 57, `executar-frontend` 249, `executar` 4527, `executar-ajuda` 112.

Arquivos: `js/paginas/personagens.js`, `js/ajuda/artigos.js`.

### 6. Resultados de rolagem: repetidas e extensas legíveis (20–21/12/2026)

**Causas do corte** (reproduzido com `6#4d6d1` → 7, 15, 11, 9, 18, 15, antes de mexer):
- `.rolagens` tinha `max-height: 70vh`, `overflow: hidden` e alinhamento embaixo: o excesso
  sumia por cima, justo onde ficam o nome e o fechar.
- O cartão crescia sem limite: os seis resultados juntos numa frase em corpo 40 px, numa coluna
  de ~170 px, mais 24 faces e 6 linhas de conta. Medido a 1280×620: cartão de 499 px numa pilha
  de 434 (55 px cortados); `12#4d6d1`, 469 px cortados; `20#1d20`, 518; `6#4d6d1` a 150%, 666.
  Em todos, o fechar ficava fora de alcance.

**Agora** (critérios em `docs/INTERFACE.md`, “Resultado de rolagem”):
- Simples: como antes, sem nada a abrir; comparação ganha o selo “✓ Sucesso” / “✗ Falha”.
- Repetida: uma casa numerada por resultado, na ordem; tocar numa mostra só a conta dela.
- Extensa: total, “69 dados · 9 de explosão” e “Ver detalhes”, que abre no próprio cartão.
- Tempo: 5 s, parado com mouse, teclado, dedo ou detalhes abertos; recomeça inteiro depois.
- Pilha: até 4; antigas viram uma linha quando falta altura; a consulta aberta nunca sai.
- Tema dos dados: placas da cor de superfície do tema atrás do texto; a arte continua.

**Perdas no transporte, corrigidas:** quem recebia `6#4d6d1` via “75” (a soma), sem os
resultados nem o sucesso/falha; Fate chegava como −1/0/1; as marcas de face paravam em 60 e o
texto dos resultados em 200 letras. `RAMAHistorico.dadosDe` / `paraExibir` são agora o par único
da ficha, da rolagem livre da campanha, da notificação e do histórico. Também: uma recusa por
tamanho (`dados_grandes`) travava a fila de envio para sempre; agora é descartada como as outras.

**Dados:** campos novos e opcionais no JSON do resultado (`repeticoes`, `rodadas`, `fate`,
`sucesso`, `resumida`). O backend já guardava o resultado como veio: **nenhum `.gs` muda**, sem
schema nem migração. Registro antigo abre com o que tem (os valores saem das parcelas `#n`).

**Limitações:**
- As notas do cartão (munição, condições) não vão para a campanha, como antes.
- Uma fórmula perto do limite (20 × centenas de dados) não cabe na célula: vão todos os
  resultados, e a conta sai resumida, com aviso.
- Registro antigo não tem as faces por execução: mostra a conta escrita.
- Tema de dados recebido por outra conta: conferido pelo mesmo componente, não ponta a ponta (as
  contas de teste não têm tema concedido).

**Verificado no navegador** (`rama-medicao`): matriz de 13 fórmulas × nome curto e longo × com e
sem tema, fechada, aberta e em pilha com consulta (138 medições por tela), sem corte nem controle
inacessível: Legacy a 1366×768, 1280×600, 375 e 320 px; Legacy 150% a 320; Modern20 a 1366×768 e 320;
Modern20 150% a 1366×768, 1280×600 e 320, e a 375 com Compacta; Legacy Compacta a 320. Contraste mínimo medido
nos 11 temas, com branco, preto, magenta e amarelo puros por trás: 5,4:1. Tempo, saída
interrompida, toque, teclado (Tab, Enter, Esc e a volta do foco), campo em edição com foco e
cursor mantidos, duas contas (dona rola, mestre recebe e recarrega o histórico), registros
feitos antes da mudança, rolagem livre da campanha, prévias do editor, cartão fora da pilha (como
no painel da criatura). Conferidos só por simulação: a prévia do Perfil (a conta de teste não
tem recompensa) e a pilha com o painel do tutorial no celular.

**Testes:** novo `testes/executar-apresentacao-rolagens.js` (34); as outras 59 suítes do terminal
passam. Motor comparado com o da v10.0: 4.500 rolagens com a mesma semente, idênticas.

Arquivos: `js/dados.js`, `js/historico.js`, `js/paginas/ficha-rolagens.js`,
`js/paginas/campanha.js`, `js/paginas/campanha-secoes.js`, `js/paginas/perfil.js`,
`js/tema-editor.js`, `css/componentes.css`, `css/campanha.css`, `css/ajuda.css`,
`css/modern20/componentes.css`, `css/modern20/campanha.css`, `docs/INTERFACE.md`, `docs/API.md`,
`testes/executar-apresentacao-rolagens.js`.

### 7. Página “Sobre o R.A.M.A.” e vereditos nas repetidas longas (21/12/2026)

**Página nova `/sobre/`**: história (carta do Luky, com a primeira versão e a atual), equipe, uso
de IA, sistemas de referência e agradecimentos. Legacy e Modern20 com composição própria.
- Três acessos: última seção da Home, menu do agente e “Sobre” no rodapé. A navegação principal
  não muda, e o número da versão continua abrindo o histórico.
- Exige sessão como as outras páginas; não pede nada ao servidor.
- Créditos centralizados em `js/creditos.js`; imagens em `assets/equipe/` (vazia por enquanto:
  todos com iniciais). Como manter: `docs/INTERFACE.md`, “Página Sobre”.
- Idro consta como **beta tester no mobile**, na etiqueta e no texto do cartão (a pedido, em
  23/12/2026). Com letra grande em tela estreita, o retrato dos cartões menores sobe, e o texto
  usa a largura toda (antes partia palavras).

**Vereditos perdidos, corrigido:** uma repetida com comparação cuja conta não cabia no registro
chegava aos outros, e ao histórico, com os valores certos e sem dizer quais passaram. Agora vai o
campo opcional `vereditos`. Rolagem sem comparação não ganha marca; registros já resumidos antes
da correção continuam sem o veredito (ele nunca foi gravado).
**Placas dos temas:** de 90% para 62% e 74%, para a arte aparecer, sem baixar de 5,8:1.

**Dados:** nenhum `.gs` muda por causa deste pedido, sem schema nem migração.

**Créditos dos sistemas** (completados em seguida, com o que a pessoa enviou): criação, autoria,
publicação e páginas oficiais dos oito sistemas de terceiros. Os nomes seguem a página de
créditos dos próprios livros; os de Oblívio, cujo PDF não traz uma, seguem o que a pessoa
informou. BRUTAL é da New Order (prevista); o RPGpédia só distribuiu a demo. Todos os links foram
abertos em 21/12/2026. Só falta a edição de Oblívio.
**Ajuste da seção:** grade de duas colunas em vez de quatro, capas maiores, e os suplementos de
Ordem num bloco abaixo da grade (abertos, esticavam a linha das outras obras). Em telas estreitas
com letra grande, o rótulo fica em cima do nome.

**Feedback a partir da página Sobre:** chegava como “Outra página”; corrigido no pedido 8.

**Verificado no navegador** (`rama-medicao`):
- os três acessos, recarga direta, e sem sessão só a tela de entrada;
- 1366, 375 e 320 px, 150%, Compacta, claro e escuro, nos dois estilos: sem rolagem horizontal
  nem corte;
- cartão simulado, sem deixar nada no projeto: imagem retrato, pixel art, recado longo, link,
  link inválido (some) e imagem inexistente (iniciais);
- `20#100d1000+… >= 300000` registrada numa campanha e relida do servidor: 20 valores e 20
  vereditos iguais aos do cartão de quem rolou. `6#4d6d1` sem marcas.

**Testes:** novo `testes/executar-sobre.js` (25) e um grupo novo em
`executar-apresentacao-rolagens`. As 61 suítes do terminal passam (todas, menos a do servidor de
testes, que não foi rodada).

### 8. Hora de Aventura, rodada 4: estabilização, visual e fluxos de jogo (21–22/12/2026)

**Integridade** (causa → o que vale agora):
- **Compra com oferta velha**: confirmar lia a ficha de agora sem comparar com o que a janela
  mostrava. Agora cada oferta tem uma assinatura (saldo, custo, valor de origem e de destino,
  proezas). Se mudou, nada é comprado, a janela diz o que mudou e pede outra confirmação. Diário,
  dano ou PH não interferem. Duas abas confirmando ao mesmo tempo: a mescla fica com uma compra.
- **Editar objetos e encantamentos**: Guardar regravava o registro inteiro da abertura. Agora
  aplica só os campos mudados sobre o registro atual; o mesmo campo mudado nos dois lados vira
  escolha (“Ficar com o meu”, “Usar o da ficha”, “Juntar os dois”); item tirado é avisado e nunca
  volta sozinho. A criação reaberta segue a mesma regra.
- **Ficha aberta sem saber da mesa**: o que mudava entre abrir a ficha e a primeira pergunta da
  sincronia (até 8 s) só aparecia na mudança seguinte: um ataque podia ficar sem aviso.
- **Contra-ataque e investida** nasciam sem ninguém avisar quem pode fazê-los. Entram na faixa
  “Você pode agir de graça”, com “Agora não”.
- **“Testar de novo”** depois de preparar poção (ou de improvisar encantamento) perdia o que se
  preparava e virava um “Cozinhar” comum.

**Tela:**
- Cabeçalho do celular: 377 → 272 px de altura em 320 px. Atributos em destaque se ajustam a 2,
  3 ou 4 sem sobra.
- Tema contínuo em todas as abas, janelas, gavetas, Edição, seletor de proezas e nas seções da
  Mesa de Ooo; hover no tema (antes cinza); escudo, medalha e anéis visíveis no escuro.
- Preparo: a reserva ocupa uma linha quando só o atributo conta; o custo só aparece se houver;
  campos empilhados sem vão embaixo; a poção reservada se explica no cartão dela.
- Resultado em palavras: “Falha: 2 sucessos não passam da dificuldade 2”.
- Áreas controladas: a dificuldade de cada alvo aparece com a distância; o mestre escolhe entre
  “Pelas áreas” e “Dita pelo mestre”.
- “Biografia” e “Lembretes da ficha” no lugar de “Histórico” e “Notas”, com um guia curto de onde
  escrever o quê. A folha exportada continua com os nomes dela.
- Fonte manuscrita: o arquivo extraído do PDF era um recorte sem h, t, l e acentos, e o navegador
  o recusava. Saiu do projeto; vale a letra do sistema.
- Em qualquer sistema: a ficha aberta só em leitura mostrava “Carregando” para sempre.

**Feedback:** a página Sobre passa a se identificar como “Sobre”, com ou sem `index.html`, em
subdiretório, e sem parâmetros nem fragmento.

**Verificado no navegador** (`rama-medicao`: servidor de verdade, dados na memória):
- Duas contas (dona e editora): ataque, reação e contra-ataque; Preciso com dano. Com o mestre:
  competição, dificuldade ditada, áreas, XP com cliques repetidos, fim de cena e sessão.
- Duas abas da mesma conta: compra com oferta velha, só o diário mudando, nota de poção editada
  enquanto ela é usada, nome e efeito do encantamento, mesmo campo, item tirado, Astuto e
  Aplicado escolhidos ao mesmo tempo.
- Resposta perdida (simulada no navegador, depois de o servidor gravar): “Tentar de novo” deixa um
  efeito só.
- Preparar e usar poção; Birrento e Insistente; tutorial até o fim; leitora com a ficha
  compartilhada (vê as proezas, sem botões de jogo).
- PDF (3 páginas) e PNG (3 imagens) gerados pelos botões e abertos: diário de 3.099 caracteres
  inteiro, Astuto presente.
- 320, 375, 853 e 1280 px; Legacy escuro e Modern20 claro; escala da interface a 150%; Compacta;
  apresentação “rama”. Sem rolagem horizontal nas seis abas a 320 px.

**Não verificado:** o zoom real do navegador a 150% (o painel de teste não tem esse controle; foi
vista a largura equivalente, 853 px); celular de verdade; a versão publicada no Apps Script.

**O mesmo atraso em BRUTAL e Ordem 2:** corrigido no pedido 9.

**Backend:** só a cópia do motor em `HoraDeAventura.gs`, regenerada. Sem `setupRama`, propriedade,
schema ou migração. Reiniciar o servidor de testes.

**Testes:** novo `testes/executar-hda-telas.js` (75: os controles reais num DOM mínimo; o código
antigo falhava em 34 dos 46 que ele tinha no início); `executar-hda.js` 366; `executar-feedback.js`
96. As 62 suítes do terminal passam (todas, menos a do servidor de testes, que não foi rodada).

### 9. A ficha acompanha a mesa desde o começo: BRUTAL e Ordem 2 (22/12/2026)

- **Atraso corrigido** nos dois sistemas: o que o mestre mudava entre abrir a ficha e a primeira
  pergunta da sincronia (até 8 s) só aparecia na mudança seguinte.
- **Mudança que se perdia**, nos dois e em Hora de Aventura: se a releitura falhava, ou se a
  mudança chegava no meio de uma ação recusada, a ficha não tentava de novo.
- **Conexão que cai com a mesa aberta**: a mesa fica como estava. Antes, em BRUTAL e Ordem 2, a
  ficha passava para o jogo local sem avisar.
- **Quem é tirado da campanha** deixa de ver a mesa na ficha aberta, nos três sistemas.
- Reler sem mudança não redesenha a tela.

**Verificado no navegador** (`rama-medicao`, contas mestre e dona): mudança de cena em BRUTAL,
pedido de teste em Ordem 2 e fim de cena em HdA, feitos logo depois de a ficha abrir, apareceram
sozinhos; em Ordem 2, tirar a dona da campanha tirou a mesa da tela. A queda de conexão e a
mudança durante uma ação só foram vistas nos testes do terminal.

**Backend:** nenhum `.gs` muda por causa deste pedido.

**Testes:** novo `testes/executar-sincronia-fichas.js` (27, com a sincronia de verdade; servidor e
relógio simulados). As 63 suítes do terminal passam (todas, menos a do servidor de testes).

### 10. Hora de Aventura, rodada 4B: redesenho da experiência (22/12/2026)

A direção de arte desta rodada (paisagem e ícones feitos por script, cores próprias) foi
**reprovada e substituída pelo pedido 11**. Ficou o que é funcional:

**O que mudou de lugar**
- **Cabeçalho**: retrato, nome, recursos e estados numa composição só. O nome aparece uma vez;
  rolando, ele passa para a barra do alto.
- **Abas**: seis, todas à vista em qualquer largura, com nome curto no celular.
- **Rolagem livre**: saiu do topo e fica no fim da Aventura.
- **Decisões**: cada uma num lugar só, o painel ou a faixa do topo. A faixa vale em todas as abas.
- **Atributos**: os em destaque aparecem com as proezas; os outros, numa lista compacta.
- **Magia**: encantamentos guardados e o seletor 0/1/2/3 na mesma tela. A poção reservada aparece
  desligada, com o teste que a segura.
- **Criação guiada**: trilha com o estado de cada etapa, prévia da personagem e distribuição de
  5/4/3 por toque.
- **Mesa de Ooo**: as minhas decisões separadas das dos outros, faixa de iniciativa e “É a sua vez!”.

**Defeitos encontrados no caminho, já corrigidos**
- A busca de proezas perdia o cursor na primeira letra digitada.
- A faixa de decisões não aparecia fora da aba Aventura.
- Comprar uma proeza era escolher um nome numa lista, sem dizer o que ela faz. Agora são cartões.
- “Fim da cena”, sem campanha, curava e tirava os estados num toque. Agora diz antes o que muda.
- Quem se defendia via o resultado em vermelho, como derrota.
- Confirmar, aplicar e cancelar soltavam o foco do teclado no começo da página.
- “Alterações pendentes” saía cortado no celular (vira “Pendente”).
- Passar o mouse sobre uma opção parecia escolhê-la (mesma borda). O realce do ponteiro agora é
  neutro.
- Em 360 px, “2 proezas” quebrava e dois nomes de atributo encostavam na borda do cartão.

**Para outros sistemas**: `js/sistemas.js` ganhou campos opcionais (`apresentacao`, `curto`
nas abas, `rolagemLivre`, `topoSegueAba`), descritos em `docs/INTERFACE.md`, “Identidade
própria de um sistema”. Só Hora de Aventura os usa.

As medições daquela tela foram refeitas no pedido 11.

**Backend:** nenhum `.gs` muda por causa deste pedido.

### 11. Hora de Aventura, rodada 4C: direção de arte refeita (22/12/2026)

**Por que a 4B falhou.** Ela repintou a plataforma (fundo, painel, botão, letra) e pôs no lugar uma
Terra de Ooo inventada por script. Perdeu o R.A.M.A. e não ganhou a série: sem o BMO, servia para
qualquer fantasia colorida. A identidade de verdade já estava no livro.

**A direção.** A plataforma cuida da interface; a obra, da arte. A ficha usa painéis, abas, botões,
cores e letra do site, no estilo e no tema da pessoa. A série entra por peças do livro presas a uma
informação: emblema no atributo, nuvem no retrato, coração, escudo e medalha nos recursos, cena da
carta no estado. O ouro da folha é a única cor a mais. As regras estão em `docs/INTERFACE.md`; a
procedência da arte, em `docs/HDA.md`, “De onde vem a arte”.

**Saiu**: paisagem, 25 ícones, fundos e botões próprios, sombra embaixo de componente, moldura
tracejada, cartão dentro de cartão, etiqueta para texto comum, desenho nas abas.
**Ficou**: toda a organização e os fluxos do pedido 10.

**Problemas de uso corrigidos**
- O aviso “Uma decisão espera você” flutuava sobre o texto e o botão. Agora fica na barra do alto,
  logo abaixo das abas, e só quando a faixa saiu da tela.
- A página pulava quando o nome entrava na barra, e o toque caía em outro lugar.
- Com letra a 150% no computador, a barra se achava mais baixa do que era e o aviso demorava a vir.
- Teclado: abrir a decisão pelo aviso perdia o foco; “Guardar” e “Pôr em uso” o levavam para fora da
  tela.
- Celular: o código do registro, o nome e “Salvo agora” aparecem inteiros.
- Conjurar, poção e resultado: campos próximos, sem altura artificial nem informação repetida.
- Criação em 320 px com letra a 150%: a prévia tomava a tela e escondia a etapa.
- Toque: os botões pequenos da ficha e da Mesa tinham 28 px; agora têm 38, e “Fazer um teste”, o
  alvo inteiro do site.
- Um teste já rolado dizia “resolvida” ao lado de “Sua vez”; agora diz “falta aplicar”. Um objeto só
  narrativo não diz mais que conta nos testes.

**Verificado** no Chrome, em `rama-medicao`, com dados fictícios:
- Legacy e Modern20, claro e escuro, de 320 a 1440 px, letra a 100% e 150%, densidade compacta, tela
  de 620 px e a apresentação comum: nada rola de lado, nada cortado além do conceito (tem “mais”).
- Poção em preparo com decisão pendente em seis telas, inclusive altura de teclado aberto e celular
  deitado: efeito legível, botão de rolar e aviso alcançáveis.
- XP de 0 a 10.000 inteiro; compra de 30 XP com 150 mostra 120 antes de confirmar.
- Decidir com outra aba aberta, reagir, contra-atacar, investida, magníficos, recolher e retomar.
- Criação inteira em 375 px: começar, salvar, retomar, concluir.
- Mesa com seis participantes, nomes longos e decisões simultâneas, como mestre e como jogadora.
- Conta leitora: consulta tudo, sem jogar, comprar nem editar.
- Apresentação comum: nenhuma arte nas seis abas, na Mesa e na criação, fora o crédito.
- As fichas de exemplo dos outros sete sistemas, iguais às de antes, pixel a pixel. Em 4 das 14
  fotos muda só a suavização do círculo da conta, no cabeçalho do site.

**Não verificado**: celular ou tablet de verdade, Safari, Firefox e leitor de tela.

**Limites conhecidos**
- Celular com letra a 150% e quatro atributos em destaque: o painel de ações começa a 1498 px do
  topo. “Fazer um teste”, no cabeçalho, e o toque num atributo levam até ele.
- As cartas de estado do livro (p. 69) podem ser impressas por quem o tem; publicar na web não está
  previsto. Rever `assets/hda/estados/` se o site deixar de ser privado.

**Backend:** nenhum `.gs` muda. Regras, dados, exportação e permissões não mudam.

**Testes:** `executar-hda-telas.js` tem 108 verificações. As 63 suítes do terminal passam (todas,
menos a do servidor de testes, que não foi tocado).

### 12. Hora de Aventura, rodada 4D: quem recebe cada efeito e acabamento (22/12/2026)

**O defeito.** Um ataque sem alvo, com 6 e 5 e “Aturdido”, aturdia quem atacou. O motor tratava lista
de alvos vazia como “em mim”. A mesma causa aparecia em outras ações, com e sem alvo. A tabela de quem
recebe o quê, a auditoria e as decisões com página do livro estão em `docs/HDA.md` (“Quem recebe cada
efeito” e interpretações 26 a 40).

**Regras corrigidas**
- Sem alvo, nada cai em quem age: sai escrito em “Para resolver na mesa”.
- Efeito de gente apontada (Ciência, Jogar, Cozinhar, Soltar-se, companheiros de Nadar, Saltar,
  Escalar e Correr) ia para quem agiu, ou para ninguém.
- Efeito em si mesmo se perdia quando o teste tinha alvo (Equipar-se, Inventar, Dançar).
- Empurrar: “1 nível de dano” tirava 2. Animar, Impressionar e Dançar perdiam a intensidade.
- Líder, Estratégia e Hipnose não faziam nada. Estudar, Imitar, a proeza dada por um objeto e o efeito
  de Cantar também não.
- Espreitar surpreendia sem conferir se a vítima já tinha agido. Soltar-se tirava três estados de uma vez.
- Poção: o custo de quem usa era anunciado como já pago (paga-se de novo, p. 90).
- Defender-se com Raios oculares saía de graça. Mente científica oferecia Cachola contra ataques comuns.
- Objeto recuperado entrava direto em uso; agora volta à mochila.

**Mesa e recuperação**
- Magníficos e aplicação vão numa operação só. Antes, uma queda de rede deixava metade gravada.
- Olhar a prévia mexia na resolução de quem olhava, e o servidor recusava aplicar sempre que havia um
  magnífico marcado.
- Alvo que sai no meio não prende o teste. Dá para escolher quem recebe depois de rolar.
- O nome de quem o mestre ocultou não aparece mais em recusa nem no registro.

**Tela**
- Quem recebe vem antes da dificuldade. A dificuldade de Curar, Segurar e Empurrar já vem marcada, com
  o motivo (“Tibo tem 2 níveis de saúde agora”).
- A prévia diz por pessoa o que muda. Se não há o que recuperar, diz.
- As frases não pedem mais o impossível: repetir sem dados, converter sem 6, gastar um ponto que não
  traria dado nenhum. Ficha e Mesa dizem o mesmo.
- O teste que falhou diz “falta concluir”. Curar é “em” alguém, não “contra”.
- Celular: barra mais baixa, quatro destaques em 2×2 com o nome ao lado, seis abas à vista, criação
  guiada usável com o teclado aberto. O painel de ações subiu, na ficha com quatro destaques: 1100 → 912
  px em 320, 1742 → 1478 px em 320 com letra a 150%, 1498 → 1312 px em 375 com 150%. Em 375 a 100%
  ele desceu 20 px, pelo 2×2.
- Modo Edição: um aviso só, sem o flutuante (`modoSoNaFaixa`).

A direção de arte da 4C não mudou.

**Expectativas antigas que mudaram, e por quê**
- `executar-hda.js`: mirar alguém já oculto agora é recusado. O teste oculta o alvo depois do início.
- `hda-backend.js`: a ação Homebrew mirava uma ficha que já tinha saído da campanha; agora mira o Lich.
- `executar-hda-telas.js`: a frase de quem ficou sem alvo mudou.

**Verificado** no Chrome, em `rama-medicao`, com cliques de verdade e contas separadas:
- Dona e editora na mesma campanha: curar, atacar com e sem alvo, reagir, contas exatas na outra tela
  sem recarregar, histórico depois de recarregar.
- Editora com permissão de edição na ficha da dona; leitora, que só lê (o servidor também recusa);
  mestre abrindo a ficha de outra pessoa; ficha sem campanha.
- Resposta perdida, recarregar e retomar; a mesma aplicação por dois aparelhos e pelo mestre: vale uma
  vez. Alvo que sai no preparo. Cena encerrada com teste aberto. Poção reservada.
- Legacy e Modern20, claro e escuro, apresentação comum, 320 a 1440 px, letra a 100, 125 e 150%,
  compacta, tela baixa e deitada: nada rola de lado e nenhuma palavra parte. Foco do teclado nos fluxos
  de teste, itens, edição e criação.

**Não verificado**: celular ou tablet de verdade, Safari, Firefox, leitor de tela e o zoom do próprio
navegador (a escala testada é a do site). XP de cinco dígitos não foi visto de novo depois das
mudanças do cabeçalho no celular.

**Interpretações que a mesa pode querer rever**: 28 (Líder), 29 (Cavalgar), 30 (metade dos comensais).

**Backend:** colar de novo `backend/HoraDeAventura.gs` e publicar nova versão da implantação. Sem
`setupRama()` por causa deste pedido, sem aba nova, sem mudança de formato: fichas, campanhas e testes
abertos de antes continuam.

**Testes:** `executar-hda-acoes.js` é novo (150 verificações): 48 ações, cada magnífico, com dados
fixos, comparando o estado final de três fichas, e 477 aplicações em que a prévia tem de bater com a
ficha. `executar-hda-telas.js` tem 146. Passaram as 64 suítes do terminal e a do servidor de testes.

### 13. Hora de Aventura, rodada 4E: fluidez e validação final (22/12/2026)

**Fluidez** (cliques, antes → depois)

| Situação | Antes | Depois |
|---|---|---|
| Reserva vazia, falha sem consequência | 3 | 1 |
| Reserva vazia contra alguém | 3, mais a reação do alvo | 1, sem incomodar o alvo |
| Reserva vazia com consequência própria | 3 | 2 (a consequência se confere) |
| Dados sem 6 e sem repetição possível | rolar + confirmar | rolar |
| Reação sem nada a decidir | 2 | 1 |

- Reserva vazia que um ponto de Herói resolve: a oferta fica ao lado do botão.
- Continuam parando: 6 para converter, repetição que ainda cabe, cooperação, Contra-ataque, Birrento,
  custo e consequência da falha.
- Os campos `seguir` e `concluir` são opcionais: testes em andamento e telas antigas funcionam igual.

**Linguagem e prévias**
- Selo, frase, título da prévia e botão dizem a mesma etapa. Só narrativo: “concluir”, nunca “aplicar”.
- O mestre lê “Com X: falta … . Você também pode conduzir.”; o jogador, “Sua vez” ou “Esperando X”.
- Prévia com “custo” (de quem age), “estimativa” (ficha que não se vê inteira) e “Para resolver na mesa”.
- Com outra decisão já aberta: “Mais uma decisão espera você”.
- Conjurar dizia “sem reação”; agora diz que quem não quiser o efeito reage (p. 87). O motor já fazia certo.

**Defeitos corrigidos**
- Rebelde com dados rolados à mão: a mesa mudava e não havia onde informar as faces. Agora a tela
  pergunta, e nada muda antes.
- Muitos estados espremiam o nome a uma letra por linha no computador (912 → 454 px até a faixa).
  Nome comprido não parte mais palavra. Cinco a nove atributos em destaque também cabem.
- No celular, o aviso passageiro cobria “Rolar”; foi para o alto. “Atualizando…” ficava sobre o painel; na
  ficha, no celular, não aparece mais. A faixa de decisão encostava em “Recolher”.
- O tutorial de Hora de Aventura destacava um elemento que já não existia.

**Livro reconferido**: poções (p. 90) estão certas, com o custo pago duas vezes. Líder (p. 49), Cavalgar
(p. 98) e metade dos comensais (p. 100) são ambíguos: ficou a leitura atual, com a alternativa escrita em
`docs/HDA.md` (28 a 30).

**Verificado** no `rama-medicao`:
- Sessão inteira pela tela, com três contas: criação concluída, compra com XP, equipamento, encantamento,
  poção, combate, reação, duas decisões ao mesmo tempo, fim da cena, recarregar.
- XP de 10.000 e 99.999, nome de 67 letras, sem retrato, seis estados: 320 a 1440 px, letra a 100, 125 e
  150%, Legacy e Modern20, claro e escuro, com e sem o tema (amostras, sem cruzar todas as combinações). Nada cortado nem
  rolando de lado.
- Zoom de verdade do Chrome: 100, 125, 150, 200 e 400%.
- Resposta perdida ao rolar e ao aplicar, com recarga no meio: vale uma vez.

**Não verificado**: Firefox, Safari e Edge (só o Chrome está instalado), aparelho físico e leitor de tela.

**Backend:** colar de novo `backend/HoraDeAventura.gs` e publicar nova versão da implantação. Sem
`setupRama()`, sem mudança de formato.
No teste local, reiniciar o servidor.

**Testes:** W10 a W14 em `executar-hda-telas.js` (170) e um grupo novo em `hda-backend.js`.

### 14. Importador do CRIS retirado (22/12/2026)

**O que saiu**: o cartão “Ficha do CRIS” e a janela dele, a conversão, a leitura externa pelo Apps Script, o
CRIS simulado do servidor de testes e as orientações da Ajuda. `ler_ficha_cris` responde
`acao_desconhecida` e nada consulta o CRIS.

**Perfil → Importações**: só Ficha do R.A.M.A. e Item para o Homebrew, lado a lado quando cabem e um
embaixo do outro quando não.

**O que fica, por ser dado de fichas existentes** (não remover, não converter, schema igual):
`ordem.importacao`, `ajustesImportados`, `equipadoNaOrigem`, `ordem.extras`, o painel “Ficha importada” da
Progressão (reconstruir, trocar, desfazer) e os ajustes com motivo. Também ficam a menção na página
Sobre e os registros antigos de versão.

- No motor de Ordem saíram só quatro funções que o conversor usava sozinho (`cabeNaVaga`,
  `compatibilidadeNaVaga`, `compatibilidadeDeRituais`, `converterEmExtra`). Nenhuma conta mudou.
- O Perfil deixou de carregar `itens.js`, `biblioteca.js` e `criaturas.js` de Ordem. Os outros módulos
  continuam: a importação nativa depende dos `arquivo2.js` a `arquivo9.js`.
- `.cris-check` e `.cris-detalhes` eram usadas pela ficha de Ordem: agora `.ordem-caixa` e `.ordem-detalhes`.

**Verificado**
- Antes de apagar, 11 fichas foram convertidas, ficaram com nomes, links e ids fictícios, e tiveram os valores
  gravados. Depois da remoção dão os mesmos valores ao abrir, editar, salvar, exportar e reimportar.
- No navegador: três delas importadas pela tela; uma com PV alterado e foto, salva e recarregada; item do
  Homebrew importado; busca por “cris” na Ajuda sem resultado; Importações de 320 a 1440 px em Legacy e
  Modern20, claro e escuro.
- Todas as suítes, e a do servidor de testes (43).

**Não verificado**: uma ficha real importada, na versão publicada.

**Backend (Apps Script):** colar de novo o `Codigo.gs`; apagar o arquivo `Cris.gs` do projeto; publicar nova
versão da implantação. Sem `setupRama()`. Manter a permissão de requisição externa: o `Feedback.gs` usa.
`Feedback.gs`, `Oblivio.gs` e `Ordem2.gs` só mudaram comentário. No teste local, reiniciar o servidor.

**No fechamento:** a nota do README precisa dizer para apagar o `Cris.gs`, e não só o que colar.

### 15. Personagens no celular: pastas em ícones e atalhos por sistema (22/12/2026)

> A grade do modo Ícones em Meus personagens foi substituída no pedido 21. O resto deste pedido continua valendo.

**Ordem da página no celular** (até 760 px, nas Abas e nos Ícones): busca, Por sistema, Pastas (com a escolha
Abas | Ícones ao lado do título) e conteúdo. O computador não mudou.

**Por sistema**: fileira de capas (`capa-sistema.js`) que rola de lado, com nome e contagem, ligada ou não a
“Agrupar por sistema”. Mostra as fichas do sistema em qualquer pasta. **Tocar de novo na capa aberta volta à
visão geral** (pedido da pessoa: sem botão de voltar); escolher uma pasta também sai, sem filtro residual.
- Sem capa (Universal, sistema futuro ou não reconhecido): lombada com a inicial, ou “?”.
- Some para quem tem um sistema só. Não recebe arraste.
- Testada contra cartões deitados: cabiam 2 a 3 sistemas na tela, contra 4 a 5 capas.

**Pastas em ícones**: formato de pasta com aba, 1 a 4 retratos no maior tamanho que couber e contagem no canto.
Todos é uma pilha; vazia, só o contorno; Nova pasta, tracejada; escolhida, traço forte e nome marcado.
- Com sistema aberto ou busca, as pastas viram uma fila só, e a busca nos Ícones lista os achados de todas.
- Muitas pastas dobram em “Mais N pastas” (acima de 9 nas Abas e de 21 nos Ícones).
- Um arraste mostra todas enquanto dura, sem tirar do lugar o que está sob o dedo.

**Refinamento: no Legacy, as pastas em ícones são dossiês do R.A.M.A.** (22/12/2026; o Modern20 não mudou)
- Silhueta reta, com cantos e aba recortados em degraus de pixel, papel com linhas de monitor e marcas de corte.
- A contagem mora na aba, atrás do sinal quadrado do terminal: cheio com gente, vazado na vazia. Com busca ou
  sistema, a aba cresce para caber “12 de 48”.
- Fotos sempre quadradas: uma, duas lado a lado, uma maior e duas, ou a folha de quatro. Iniciais na letra pixel.
- Todos é uma pilha, a mesma das capas de sistema. A vazia tem uma bandeja em pixel; a sem achados, um traço; Nova
  pasta, contorno tracejado e “+” em pixel.
- Escolhida: aba e nome invertidos e moldura grossa. Foco: contorno em volta do botão inteiro. Arraste: destinos
  tracejados; o que aceita acende em roxo, o que recusa, em vermelho (antes os dois ficavam roxos no Legacy).
- O estilo fica no fim de `css/personagens.css`, sob `html:not([data-interface="modern20"])`. No JavaScript só
  entraram a marca (escondida no Modern20) e a classe `pasta-icone--filtrada`.
- Verificado: Modern20 (7 cenas), Abas e computador iguais às imagens de antes; 144 medidas de 320 a 760 px, texto a
  100% e 150%, claro e escuro, sem conta, foto ou nome cortado, até com “120 de 480”; mesmas pastas por linha.

**“Agrupar por sistema” só nas Abas** (pedido da pessoa): nos Ícones a opção não aparece nem age; o valor
fica guardado. Saíram os grupos de sistema em ícones, que repetiriam a fileira.

**Voltar ao lugar**: pasta ou sistema, busca, posição e painel aberto voltam ao retornar da ficha (histórico,
recarregar ou a seta dela), também no computador. Fica em `sessionStorage`, só para a mesma conta e por 6 h.
Girar o aparelho mantém o sistema e a pasta aberta.

**Corrigido junto**: a última ficha de um sistema excluída com o atalho aberto deixava a lista presa em “Nada
encontrado”. Conta sem personagens nem pastas abre direto no convite para criar, sem grade vazia.

**Verificado** (dados fictícios, Chrome sem janela)
- O exemplo do pedido (9, 2 e 1), busca no sistema, troca, saída, ficha e volta, giro, mudança de tela,
  arraste por toque, mover e excluir, com 48 personagens em 14 pastas e 40 em 34.
- 320, 375, 390 e 430 px, texto a 100% e 150%, duas densidades, claro e escuro, Legacy e Modern20: sem rolagem
  lateral da página, controle cortado ou sobreposto.
- Computador, Abas e Pastas laterais: imagens idênticas pixel a pixel às de antes. Chamadas ao servidor ao abrir
  a página: as mesmas.

**Não verificado**: um celular de verdade e o iOS/Safari.

**Backend:** nada muda.

### 16. Homebrew: pastas na biblioteca e correções pendentes (22/12/2026)

> A tela das pastas, com um nível só, foi refeita no pedido 22: é lá que está como a biblioteca funciona. Daqui continuam valendo as correções, a integridade ao
> criar e o controle de concorrência nas gravações.

**Persistência:** pasta com id `hb-…` em `PASTAS`; vínculo em `PERSONAGENS_ORGANIZACAO`, com `sistema` = `homebrew`. Organizar nunca toca a aba HOMEBREW.

**Correções**
- Personagens, Modern20: o destino recusado ficava com a cor do válido.
- Filtro de sistema que continuava ligado sem controle à vista: sai sozinho, e Minhas e Públicas têm
  filtros separados.
- Resposta perdida ao mover ou excluir (Personagens e Homebrew): a tela dizia “Nada mudou” com a mudança
  feita. Agora relê e mostra o que vale; sem conseguir reler, não afirma. Repetir a criação de uma pasta não
  duplica nem acusa nome repetido.
- Homebrew a 320 px com texto a 150%: “Pacotes” saía cortado.

**Pendências antigas, classificadas**
- *Defeitos reproduzíveis*: os quatro acima. Nenhum outro apareceu.
- *Conferidas agora, sem defeito*: poção de Hora de Aventura pela tela, com dados informados (preparar com
  PH e 6 convertido, custo, inventário, usar com um ataque aberto contra a mesma ficha, saúde
  insuficiente, pagar com PH, resposta perdida ao aplicar as duas vezes, recarregar: tudo vale uma vez);
  as 11 fichas importadas (abrir, editar, exportar, importar no Perfil: mesmos valores); a Revisão de
  Ordem do pedido 1 preenchida (4 px até a legenda). Zoom real e XP de cinco dígitos: vistos no pedido 13.
- *Decisão da pessoa*: Líder (28), Cavalgar (29) e metade dos comensais (30) em `docs/HDA.md`; edição de
  Oblívio nos créditos, que precisa de documento.
- *Dependem de fora*: celular e tablet de verdade, Safari, Firefox, Edge, leitor de tela; ficha real
  importada na versão publicada; tema de dados recebido por outra conta.
- *Só no fechamento*: trocar “entrega em desenvolvimento” nos `docs/`; nota do README, com o aviso de
  apagar `Cris.gs`; versão, codinome e classe.

**Verificado** no Chrome, em `rama-medicao`, com cinco contas fictícias: criar, duplicar, editar, publicar, importar (Homebrew, Perfil, pacote) e copiar de Públicas;
Personagens igual ao de antes, por comparação de imagens. O que era da tela antiga foi verificado de novo no pedido 22.

**Backend:** ver o procedimento do pedido 22.

**Refinamento: integridade ao criar (22/12/2026)**
- Defeito: criatura (Ordem, universal e as dos outros sistemas) e modelo de progressão não devolviam o id
  salvo. A página movia tudo o que tivesse surgido entre duas listas, inclusive o criado em outra aba, até
  tirando da pasta certa. Agora `aoSalvar(id)` leva o id do servidor e só ele é movido. Sem id, ninguém é
  movido e o aviso traz “Ver Sem pasta”.
- Defeito: resposta perdida ao guardar a criação nova (ou a cópia) dizia “ficou em Sem pasta” com ela já na
  pasta. Agora a lista é relida antes; sem releitura, o aviso diz que não deu para confirmar e oferece
  “Conferir de novo”, que só lê.
- Achados na revisão, também corrigidos: fechar o editor durante a gravação e abrir outro trocava os
  destinos; uma recarga no meio deixava a criação fora da pasta; pasta excluída em outra sessão não gerava
  aviso; uma lista pedida antes trazia de volta uma criação excluída e sumia com uma pasta recém-criada.
- Decisão: a cópia vai para a pasta em que o original aparecia no clique, mesmo que ele tenha sido movido em
  outra sessão.
- Defeito (achado aqui, corrigido a pedido): com a resposta da gravação do CONTEÚDO perdida, apertar Criar de
  novo fazia duas criações. Agora o pedido leva um id de operação, e o id do registro sai dele e da conta (sem
  coluna nova). As regras estão no refinamento final, abaixo.
- Verificado no Chrome com sessões simultâneas da mesma conta: os sete critérios do pedido, importação pelo
  Perfil e de pacote no meio, 18 editores criando ao lado de uma vizinha alheia, Ícones no celular.

**Refinamento final: concorrência nas gravações (22/12/2026)**
- Defeito: uma tentativa antiga que chegava depois da corrigida desfazia a correção (C, A, B terminava em B).
  Cada tentativa agora leva o número da versão do rascunho, e a `rev` da criação guarda a mais nova. Uma
  atrasada não grava nada; a idêntica não muda revisão nem data.
- Defeito: retomar uma criação pedia de novo a pasta de origem e desfazia o que outra sessão tinha organizado.
  A pasta vai no próprio pedido de criar e só vale quando o registro nasce. A retomada não move nada: diz onde a
  criação está e oferece mover.
- Edição em outra sessão: repetir reconhece a criação, mantém a edição e avisa. Uma correção do rascunho é
  recusada, continua no editor e, se a pessoa repetir, entra como outra criação.
- Achados na revisão, também corrigidos: uma criação excluída em outra sessão renascia com a repetição; a
  imagem da retomada (ou atrasada) trocava a que outra sessão tinha posto; o ritual e o elemento sorteavam ids
  a cada clique; com outra conta aberta em outra aba, o rascunho iria para a conta errada (agora nada é enviado).
- Duplicar, copiar e importar não comparam mais conteúdos. Cada clique é uma criação; só “Tentar de novo”, no
  aviso, que agora fica até ser fechado, retoma a mesma. Na janela de Importar, repetir o mesmo arquivo retoma.
- Limites conhecidos: fechar o aviso ou a página perde a retomada (a pessoa confere na biblioteca); a marca de
  exclusão fica no cache do Apps Script, até 6 h, e pode sair antes; editar um registro que já existia e
  mover pelo menu continuam com a última gravação valendo, sem controle de ordem.
- Verificado no Chrome, com a ordem invertida de verdade (os pedidos retidos chegam ao servidor depois): C, A,
  B em quatro editores; mover, retirar, editar e excluir em outra sessão; imagens; cópia pelo Catálogo em
  Tormenta20, Ordem II, Hora de Aventura e Ordem; Defeito de Hora de Aventura preenchido; importar e duplicar
  em sequência; troca de conta; envio pela ficha. As repetições idênticas foram conferidas em todos os editores
  que o roteiro conseguiu preencher.
- **Backend:** `Codigo.gs` (`salvar_homebrew`, `excluir_homebrew`, `salvar_imagem_criatura`), já no procedimento do pedido 22. Com o servidor antigo, criar
  continua funcionando, sem estas proteções.

### 17. Ordem I: itens do inventário redesenhados para consulta em sessão (22/12/2026)

**Problemas encontrados:** toda informação tinha o mesmo peso, numa lista de duas colunas. No fuzil de referência
aberto a 390 px, os botões Ataque e Dano ficavam a 1205 px do topo do cartão. No computador, o item aberto ficava
preso numa coluna de 298 px, com o resto da tela vazio. Categoria, base e justificativa vinham numa frase só, uma
proteção superada aparecia como “Guardada”, e as ações de jogo dos suplementos moravam só no menu.

**Comportamento implementado** (`js/ordem/telas/ficha-item.js`, `css/ordem-item.css`, `css/modern20/ordem-item.css`):
- **Fechado:** nome, tipo, avisos curtos, categoria e espaços, e as leituras do tipo. Arma: Ataque, Dano, Crítico e
  Alcance. Proteção: Defesa e Uso (Em uso, Guardada ou Superada). Mochila: capacidade. Item com carga ou usos: o saldo.
  Ataque e Dano são os próprios botões. No computador, todos têm a mesma largura e as mesmas colunas.
- **Aberto:** avisos, modificações e maldições uma a uma, características, “De onde vêm os números” e a descrição
  (organização final no refinamento, abaixo). O valor efetivo vem em destaque; a base, menor, só quando é diferente.
- **Avisos** com tom (restrição, condição, ativo) e aplicação (a ficha já conta, ou aplique na mesa). Os módulos dos
  suplementos informam isso por metadados; os textos deles continuam inteiros.
- **Ações de jogo** (Usar, Aplicar, Recarregar…) viram botões. O menu continua com todas, mais a administração.
- **Grade opcional:** “Consultar”, na barra da peça escolhida, abre o mesmo cartão numa janela.
- Nenhuma regra ou conta mudou. Penalidades informativas continuam informativas.

**Retorno da pessoa (Dedo Decepado, 22/12/2026):** os itens sem número de combate ocupavam meia linha e deixavam um
buraco ao lado. Agora todos ocupam a linha inteira. Na mesma revisão: palavras partidas (“Classificação”,
“Conhecimento”) e o botão Usar fora da coluna do Tirar de uso.

**Verificado no Chrome** (personagem fictício, 28 itens): 8 larguras (320 a 1440) × Legacy e Modern20 × letra 100, 125
e 150% e densidade compacta, abertos e fechados, 128 medições sem rolagem lateral, corte, sobreposição, palavra
partida ou coluna desalinhada. Antiga e nova lado a lado, com o mesmo sorteio: 18 de 18 rolagens iguais, 28 de 28
menus iguais, Defesa igual em cinco trocas de proteção.

| Fuzil aberto | antes | depois |
|---|---|---|
| até Ataque e Dano, 390 px | 1205 px | 91 px |
| até Ataque e Dano, 1280 px | 1282 px | 9 px |
| altura, 390 / 1280 px | 1258 / 1335 px | 1615 / 766 px |

**Limite daquela etapa:** o cartão aberto e a lista fechada tinham ficado mais altos que os antigos. O refinamento
abaixo tratou disso.

**Backend:** nada; atualizar a página basta.

### 18. Ordem I: editar proficiências e resistências (22/12/2026)

**Comportamento implementado:** no modo Edição, o painel Proficiências e resistências da aba Geral passou a ser
editável. As proficiências são marcadas e desmarcadas (as do livro, as que a ficha já tem e outras escritas à mão),
com a origem de cada uma. Cada resistência tem um ajuste que soma ao das regras; dá para criar uma nova e tirar o
ajuste. A proficiência corrigida vale para o aviso de arma; a penalidade continua manual.
- **Dados:** `ordem.proficienciasManuais` (opcional, só a diferença para as regras), dentro do schema 42 desta
  entrega. O ajuste de resistência usa `ordem.ajustes`, que já existia, e aparece também na aba Regras.
- **Corrigido junto:** a exportação em PDF/PNG nunca imprimia as resistências a dano; agora imprime.
- Vulnerabilidades continuam só de leitura.

**Verificado:** no Chrome, marcar, escrever outra, criar resistência, mudar o valor, recusar texto, voltar ao Normal e
recarregar a página. Regras em `testes/executar-mesa-regras.js`. **Backend:** nada.

### Refinamento dos pedidos 17 e 18 (22/12/2026)

**Inventário:**
- **Lista fechada mais baixa**, com todos os itens na largura inteira e as mesmas colunas. O tipo e os avisos correm na
  linha do nome quando cabem. Confortável e Compacta diferem de verdade; a letra não diminuiu. No toque, o menor alvo
  tem 40 px, mesmo na Compacta.
- **Cartão aberto sem repetição:** cada modificação separa “Já na conta” de “Na mesa” (com o custo em destaque); a
  categoria e a carga em conta ficam em “De onde vêm os números”; descrição e regras gerais, recolhidas.
- **Símbolo por dado do item** (`visualDe`, nunca pelo nome): corpo a corpo, fogo, disparo, arremesso, outra à
  distância, proteção, escudo, munição, consumível, granada, mochila, paranormal; caixa quando o dado não diz. A imagem
  própria tem prioridade. Maldição de elemento marca o símbolo da arma.
- **Proteções:** a Superada oferece “Trocar por esta” e “Tirar de uso”. **Corrigido:** tirar uma proteção de uso
  desmarcava todas as vestidas; agora só ela sai, e a que continuava marcada passa a valer.

**Proficiências e resistências:**
- **Nomes parecidos** (“Teste A”, “Teste-A”) geravam o mesmo id no HTML; cada caixa e rótulo tem agora o seu.
- **Limite de 40 correções** (e de 300 regras na ficha): a recusa era muda. Agora a caixa volta, um aviso explica e a
  tela mostra “Correções à mão: N de 40”. Remover uma libera a vaga.
- **Voltar ao automático:** uma correção igual ao que a classe passou a dar continuava gravada sem aparecer. Toda
  correção aparece, com botão para desfazer. A recém-desmarcada fica na lista até o fim da edição.
- **Resistência:** origens, ajuste e total na mesma linha, e um aviso quando o ajuste não entra (regra da campanha,
  operação desligada ou fórmula).

**Exportação de Ordem I (PDF/PNG), corrigido:** a Carga era empurrada para fora da primeira página por listas longas;
o inventário saía com a categoria e a Defesa sem as modificações. Testes de resistência e resistência a efeitos
paranormais também passam a ser impressos.

**Alturas, 28 itens fechados** (antes → agora, em px; o “antes” é a primeira versão do pedido 17):

| | 390 px | 1280 px |
|---|---|---|
| Legacy · Confortável | 4233 → 3189 (−25%) | 2172 → 1440 (−34%) |
| Legacy · Compacta | 3813 → 2674 (−30%) | 1956 → 1101 (−44%) |
| Modern20 · Confortável | 4615 → 3325 (−28%) | 2341 → 1477 (−37%) |
| Modern20 · Compacta | 4058 → 2647 (−35%) | 2053 → 1140 (−44%) |

**Verificado no Chrome** (fichas fictícias): inventário aberto e fechado e painel de Edição, nas duas interfaces, claro
e escuro, 320 a 1440 px, letra 100 e 150%; 18 rolagens e 28 menus iguais aos de antes; consumo, proteções, grade
opcional, conta só de leitura; correções após salvar, recarregar, trocar de classe e mudar a fonte; regra da campanha;
PDF e PNG gerados pela tela e abertos (vazia, média, campanha, extensa e com 40 correções).

**Limites:** a 1280 px a lista ainda é mais alta que a de quatro colunas anterior ao pedido 17 (1151 px) na
Confortável. Impressão em papel, leitor de tela e aparelhos reais não foram verificados.

**Backend:** nada; atualizar a página basta. O formato dos dados não mudou.

**Testes (pedidos 17 e 18):** as 65 suítes do terminal e a do servidor de testes (43) passam.

**Depende do teste da pessoa:** pelo `Abrir testes.cmd`, abrir uma ficha de Ordem com armas e proteções, no celular e
no computador, nas duas densidades (Perfil → Aparência); tirar e pôr proteções em uso; depois Edição → Geral →
Proficiências e resistências: desmarcar “Armas simples”, conferir o aviso na arma e voltar ao automático; por fim,
exportar a ficha.

### 19. Universal: experiência de edição reformulada (22/12/2026)

Vale só para a ficha Universal, inclusive as antigas sem `tipoFicha` (nada é convertido). Modo Normal, cálculos, formato
dos dados e os outros sistemas ficam como estavam.

**O que atrapalhava:** entrar em Edição abria todos os formulários de todos os componentes (18.092 px de perícias a 1280 px
numa ficha de 35 perícias; 470 controles), com o avançado e o "Remover" repetidos em cada um; esconder e excluir usavam a
mesma lixeira; tudo valia a cada tecla, sem cancelar; trocar o tipo de um campo descartava valores sem avisar.

**Comportamento implementado:**
- **Padrão único**: número rápido no cartão (vale na hora), Editar (janela com Aplicar/Cancelar), ⋯ (mover, duplicar,
  esconder, remover), + (criar). O avançado ligado aparece escrito no resumo.
- **Janela como rascunho**: nada sai dela antes de Aplicar; uma gravação por confirmação; abrir e aplicar sem mudar não
  grava; criar e cancelar não deixa nada; recusa de validação mantém o que foi escrito; ao fechar, o foco e a posição
  voltam ao componente. Janela aberta de dentro de outra (subperícia, regras) só vale quando a de fora é aplicada.
- **Ficha que muda com a janela aberta**: o que não se cruza é juntado; o mesmo valor mudado dos dois lados pergunta;
  componente apagado em outro lugar pergunta antes de trazer de volta; acesso retirado não grava e mantém o texto.
- **Identidade**: resumo com Editar; campanha só para o dono. **Atributos**: valor no cartão, "Rola …" diz o que rola de
  fato; renomear a sigla atualiza as fórmulas que a citam, só ao aplicar. **Status**: atual e máximo no cartão.
  **Defesa**: esconder (valor guardado, "Mostrar …") separado de excluir. **Campos**: o tipo primeiro, com explicação;
  a troca de tipo diz o que se perde. **Perícias**: lista em colunas com Localizar (a partir de 12), subperícia diz o
  que herda e de quem, e voltar a herdar mostra o valor da principal. **Habilidades, rituais, inventário, aliados,
  anotações e progressão** já editavam por contexto e foram mantidas; as três primeiras passaram a preservar o que mudou por
  fora ao salvar.
- **Telas**: no celular os botões da janela ficam lado a lado e acima do teclado, e os botões da seção deixam de cobrir o
  título; de 561 a 900 px o retrato não ocupa mais a primeira tela da edição. Trocar de modo na Universal não abre mais o
  aviso flutuante, que cobria o Aplicar (a faixa e o leitor de tela continuam dizendo).
- **Ajuda e tutorial**: artigos e os cinco capítulos da Universal descrevem os controles novos.

**Pendências dos pedidos 17 e 18 (Ordem I), resolvidas:** incluir de novo uma proficiência que já existe mantém a correção
feita; nomes como "Constructor" são aceitos e aparecem; o foco não confunde mais uma proficiência "Outra" com o botão de
outra; PDF e PNG distinguem "em uso", "superada por …" e "guardada".

**Medido** (mesma ficha extensa, Legacy Confortável; altura em px, antes → depois): a 1280 px, Atributos 1238 → 444, Status
296 → 248, Defesa 260 → 240, Campos 1732 → 274, Perícias 18.092 → 658 (470 → 104 controles); a 390 px, 2138 → 807, 816 → 672,
414 → 539 (a Defesa cresce: cada campo tem cartão e botão com nome), 1892 → 742 e 22.548 → 1749. Sem rolagem lateral em 320 (150%),
390, 760, 1024 (150%), 1280 e 1440 px, nas duas interfaces.

**Verificado no navegador** (`rama-medicao`): 51 provas de integridade (salvar, cancelar, concorrência, exemplos A–F); dono, editora
e leitora, e acesso revogado; 49 rolagens idênticas às de antes com os mesmos dados sorteados; exportar e importar a ficha
extensa mantém vínculos e prévias; ação Homebrew com custo e uso gasta uma vez, mesmo com clique duplo; abrir os editores
da progressão não muda o histórico; modo Normal sem diferença nas três telas comparadas; quatro abas de Ordem I sem diferença além da
animação de uma janela; tutorial pelos destaques a 1280 e 390 px. **Testes:** 66 suítes do terminal
(`executar-edicao-universal.js` é nova) e a do servidor (43). **Não verificado:** aparelho real, teclado virtual real e leitor de tela.

**Backend:** nada deste pedido; atualizar a página basta. O formato dos dados não mudou.

**Depende do teste da pessoa:** pelo `Abrir testes.cmd`, conta dona, uma ficha Universal → Edição: mudar um valor no
cartão; Editar um atributo, trocar a sigla e cancelar, depois aplicar; editar uma perícia do fim da lista e uma subperícia;
trocar o tipo de um campo. Repetir no celular, com o teclado aberto na janela.

**Correção (22/12/2026) — fórmulas que trocavam de atributo.** Uma fórmula agora segue o atributo que cita (o id), não o texto da sigla
(`js/testes-universais.js`, “De quem é cada referência”). Vale para campos, perícias, padrões, regras e ganhos da Progressão.
- **Sigla repetida**: Aplicar recusa sigla ou nome que já é de outro atributo (sem diferença de maiúsculas nem acento), de um eixo ou
  contador da Progressão, ou “Atributo”; diz com quem colide e mantém o rascunho. Antes, AGI → FOR → AGI transformava `2d6 + @FOR` em
  `2d6 + @AGI`. **Ficha antiga com a sigla repetida** abre e edita normalmente, com a marca “sigla repetida” no cartão; a janela do
  atributo lista cada fórmula em dúvida e de quem ela é hoje, e o vínculo só muda se a pessoa escolher. Mover não troca o dono, e
  remover diz quem herda as fórmulas.
- **Duas pessoas ao mesmo tempo**: escrever uma fórmula de um lado e renomear o atributo do outro se junta sozinho, com a sigla nova. Se os
  dois mudaram a mesma fórmula, a janela de conflito pergunta e mostra os dois textos com os nomes que vão valer. Se o atributo foi
  excluído (ou a sigla passou a outro) com a janela aberta, nada é gravado: a janela explica, guarda o texto e deixa corrigir ou aplicar
  assim mesmo. Fórmula que a própria pessoa deixou incompleta continua aceita.
- **Celular**: “Recolher resumo” / “Mostrar resumo” (até 900 px) esconde Atributos, Status e Defesa. Preferência do aparelho, sem gravar.
  Da ponta da página à barra de abas / à primeira perícia, na mesma ficha extensa, modo Normal, 390 px: Legacy 1356/1485 → 269/398;
  Modern20 1541/1694 → 326/480. Edição, 390 px: Legacy 2583/2876 → 393/686; Modern20 2734/3060 → 450/776. A 320 px com texto a 150%, Normal:
  3209 → 411 e 3527 → 464 até as abas. Aberto, o resumo ficou cerca de 50 px mais alto (o botão novo). A 1280 px nada muda. O seletor “Ordenar” deixou de
  sair da tela a 320 px com texto a 150% no modo Normal.
- **Verificado no navegador**, com duas páginas e o servidor de testes: os casos de sigla, edição simultânea, conflito, exclusão e ficha antiga
  (código anterior e atual); o recolher em 32 combinações (Legacy/Modern20, claro/escuro, duas densidades, 320 a 150%, 390, 768 e 1280 px),
  com teclado, troca de aba, edição, mudança vinda de outro aparelho e recarga, sem gravação. **Só no motor:** Progressão, colisão por
  nome, várias renomeações juntas, sigla reaproveitada. **Limite:** se uma compra da Progressão feita e ainda não salva cita um atributo que outra
  pessoa renomeou, ela pode pedir “conferir de novo”.
- **Como testar**: ficha Universal → Edição → Editar Agilidade, sigla FOR, Aplicar (recusa). No celular, Recolher resumo e trocar de aba.

**Refinamento (22/12/2026) — a proteção vale até a gravação confirmada.** Reproduzido antes de corrigir, com duas páginas e o servidor de testes:

| Caso | Antes | Agora |
|---|---|---|
| `2d6 + @AGI` (AGI 3) aplicada; no outro aparelho AGI sai e volta como Agouro, 9 | gravava 2d6 + 9 | para e pergunta: Agouro (9), o número 3, outro atributo ou não rolar |
| FOR→POT aqui, AGI→POT lá (com ou sem o nome “Poder” nos dois) | dois POT; 2 + 2 | janela com os dois atributos; depois de separar, 2 + 3 |
| Força → “Força de ataque brutal” em 7 `@Força` ` + 10` | cortada em 200; 1d20 + 14 | usa `@FOR`, 58 caracteres; 1d20 + 24 |
| Ficha antiga, Força/FOR 2 e 3: mover a segunda para antes | 2d6 + 2 virava 2d6 + 3 | pede nome, sigla e dono de cada fórmula antes de mover |

- **Decisão pendente**: nada é gravado enquanto falta resposta. “Resolver depois” deixa a ficha em Conflito, com o que foi escrito na tela, e
  Resolver refaz a pergunta com a tela e o servidor de agora. Revisão nova durante a decisão é conferida outra vez. O que se digita enquanto
  o conflito está aberto não se perde mais (perdia, em todos os sistemas: `js/salvar.js`). O que não se cruza continua juntando sozinho.
- **Limite**: renomear reescreve todas as fórmulas ou nenhuma. Se o nome não cabe, usa a sigla; sem forma curta que não deixe dúvida, Aplicar
  recusa, diz quais fórmulas ajustar e guarda o rascunho. Fórmula importada acima de 200 fica inteira e não rola, em vez de ser cortada. A
  opção de uma distribuição da Progressão, que cortava em 40, passou a 200 como as outras.
- **Verificado no navegador** (os quatro casos, antes e depois; 320 e 390 px com texto a 130% e 1280 px; Legacy e Modern20). **Só por
  automação** (`executar-edicao-universal`, com o salvador real e um servidor simulado): terceira revisão durante a decisão, perícia ligada a um
  atributo excluído, 199/200/201 caracteres, exportar e importar.
- **Limites conhecidos**: fechar a página com a decisão pendente descarta o que não foi gravado (o navegador avisa antes).
- **Como testar**: a mesma ficha Universal em duas abas, em Edição. Na segunda, remover Agilidade e criar outro atributo AGI; na primeira, sem
  recarregar, pôr `2d6 + @AGI` num campo, aplicar e esperar a gravação.

**Integridade (22/12/2026) — o tamanho conferido no fim, e a Progressão com as mesmas garantias.** Reproduzido antes de corrigir:

| Caso | Antes | Agora |
|---|---|---|
| `1d20 +` sete `@Força` `+ 10` numa aba, Força → “Força de ataque brutal” na outra (as duas ordens) | gravava 205 caracteres; não rolava | `@FOR`, 58 caracteres; 1d20 + 24 |
| o mesmo, sem forma curta que não deixe dúvida (dois atributos FOR) | gravava 376 caracteres | nada sobe; a janela mostra tamanho e limite e pede a fórmula mais curta |
| eixo EXP (12) → EXC, com `1d20 + @EXP + @FOR` | não rolava | `@EXC`; 1d20 + 14, e + 17 com o eixo em 15 |
| excluir o eixo e dar EXP a um contador | a fórmula passava para o contador | pergunta antes de salvar o modelo |

- **Causa**: a conciliação escrevia o nome novo por extenso antes da conferência, e no fim o texto “não tinha mudado”, então ninguém o media.
  Agora vale o estado final, em cada fórmula. A que já não valia antes da transformação não prende o resto da ficha.
- **Nada sobe com decisão pendente**, nem o que se digita com a janela de conflito aberta: se isso trouxer outra dúvida, ela também é perguntada.
  A janela de edição não aceita mais “aplicar de novo” para uma fórmula acima do limite.
- **Eixos e contadores** seguem o id: nome, sigla e ordem mudam e as fórmulas da ficha e do próprio modelo acompanham (o aviso diz quantas).
  Excluir ou reaproveitar a sigla pergunta; dar a sigla de um atributo avisa antes. Voltar ao modelo não muda nada. Aplicar, trocar e atualizar um
  modelo passam pelo mesmo caminho, e no Homebrew o editor faz a mesma pergunta. O modelo salvo se junta ao que mudou na ficha com ele aberto (antes
  sobrescrevia). Uma compra por gravar não é mais recusada só porque um nome citado mudou em outro aparelho.
- **Verificado no navegador**: os quatro casos, antes e depois, a 320, 390 e 1280 px, Legacy e Modern20; o editor do Homebrew a 390 e 1280 px. **Só por
  automação** (`executar-edicao-universal`, 182): 199/200/201, terceira revisão, colisão resolvida com nome longo, digitação durante o conflito,
  modelo numa aba e fórmula ou atributo na outra, contadores, reordenar, cancelar, exportar e importar.
- **Limites conhecidos**: uma fórmula que já foi gravada acima de 200 não é encurtada sozinha; ela continua sem rolar até ser editada, ou até o
  atributo ser renomeado. Fórmula que já citava uma sigla errada não tem como ser religada.
- **Como testar**: ficha Universal com Progressão, campo `1d20 + @EXP + @FOR`; em Editar modelo, trocar nome e sigla do eixo e salvar.

### 20. Ordem I: Golpe de Sorte na conta e afinidade automática (22/12/2026)

**Golpe de Sorte** (OPRPG p. 115): +1 na margem de ameaça de todas as armas do personagem e, com a afinidade, +1 no
multiplicador de crítico. Vale no cartão do item, na lista de ataques, nas rolagens de ataque e dano, em Marteladas (que usava
20/x2 fixo) e no PDF/PNG. O cartão mostra as parcelas em “De onde vêm os números”; a etiqueta passou de “anotação” para
“entra na conta”. Soma depois do que dobra a margem (Predadora); arma sem crítico continua sem; não vale para aliados.

**Afinidade automática (novo padrão, para todos os poderes paranormais):** desenvolvida a afinidade, os poderes do elemento dela,
os já escolhidos e os futuros, passam sozinhos para a versão com afinidade — na conta e nos botões de uso (Ácido Corrosivo, Dead
Man Switch, Foco Gravitacional…). A afinidade continua se desenvolvendo ao transcender a partir de NEX 50%: escolher o elemento é
só a conexão. A lista de poderes marca os que “vêm com a afinidade” e não oferece mais a segunda escolha.

**Regra opcional nova — “Afinidade pela segunda escolha”** (`ordem.opcionais.afinidadeSegundaEscolha`, aba Regras → Poderes e
trilhas, desligada): ligada, volta a ser como antes e como no livro (p. 114).

**Fichas que já tinham a segunda escolha:** nada é apagado e nenhum total muda; a segunda não soma de novo e a Progressão avisa que
a etapa pode receber outro poder. **Expansão de Conhecimento:** a afinidade abre na Progressão a escolha do segundo poder.

**Verificado:** `executar-rolagens-efeitos.js` (grupos Golpe de Sorte e Afinidade), `casos.js` e `executar-ordem-item.js` com casos
novos; as 66 suítes do terminal e o servidor de testes (43) passam. No navegador (`rama-medicao`, Legacy e Modern20): Faca
19–20/x2 → 18–20/x3 com o poder e a afinidade; ligar a regra na aba Regras volta a 18–20/x2; natural 19 vira crítico e rola 3d4;
a escolha de Expansão de Conhecimento abre na Progressão.

**Correção (22/12/2026) — afinidade que não era reconhecida:**
- **Poder Homebrew sem o texto da afinidade** (só com os efeitos) não ganhava a versão com afinidade: Couraça de Ossos ficava em +2 e agora
  vai a +3, com ou sem descrição, e o cartão escreve o que soma. Com a regra opcional, uma escolha vale +2 e duas, +3. Poder só narrativo
  mostra a versão com afinidade sem inventar efeito. O editor de Homebrew explica e mostra a prévia dos dois estados.
- **Resistir a Elemento de ficha importada** não tinha o elemento lido: com afinidade em Morte, Morte vai de 10 a 20 e Sangue fica em 10, igual à
  Progressão; reconstruir ou converter em extra não passa de 20. O importador do CRIS já não existe (pedido 14): só fichas antigas têm
  esse formato.
- Efeitos desativados na segunda escolha não voltam ao ligar e desligar a regra; a escolha de Expansão de Conhecimento fica guardada e
  volta a valer.
- **Marteladas, pela tela** (três 19 naturais, dano desarmado 1d10, atributo 2, dados de dano em 1): 12 sem a afinidade desenvolvida e
  15 com ela; 3 PE no total nos dois casos. Testes: `executar-homebrew-ordem`, `-fichas-importadas`, `-rolagens-efeitos`.

**Refinamento (22/12/2026) — cada aquisição de um poder repetível tem a afinidade dela.** Couraça de Ossos Homebrew repetível (+2 de Defesa, +1 com
afinidade), só o que ela soma:

| Situação | Antes | Agora |
|---|---|---|
| automática, com afinidade: 1 / 2 / 3 aquisições | +3 / +5 / +7 | +3 / +6 / +9 |
| duas, desativada a 1ª / a 2ª / as duas | +2 / +2 / 0 | +3 / +3 / 0 |
| regra opcional, duas aquisições | +4, sem como desenvolver | +4; +5 com uma desenvolvida, +6 com as duas |

- **Progressão, com a regra ligada**: escolher de novo pergunta “Adquirir novamente” ou “Desenvolver afinidade” e, neste caso, qual aquisição (etapa,
  opções, nome próprio). A já desenvolvida aparece impedida, com o motivo. Com a afinidade automática não há pergunta.
- **O vínculo fica na escolha** (`aprimora`, com o id da aquisição; `nova` para uma aquisição declarada) e acompanha reordenar, reconstruir ficha
  importada, converter em extra, exportar e importar. Tirada a aquisição, o aprimoramento não passa para outra nem vira aquisição: fica
  pendente na Progressão. Excluir avisa antes.
- **Cartões** dizem “com afinidade”, “só o básico”, “efeitos desativados” ou “não soma nada agora”. No celular a origem quebra de linha, em vez
  de partir o nome do poder.
- **Fichas antigas**: escolhas repetidas de um poder repetível continuam sendo aquisições; com a afinidade desenvolvida elas passam a somar mais (tabela).
  Poder que não se repete, escolhido duas vezes, continua valendo uma vez, com a afinidade.
- A regra opcional é só da ficha; a campanha não tem como mudá-la, então não há precedência a resolver.
- **Verificado no navegador**: cartões, as duas operações, escolha da segunda de três e a regra ligada, desligada e religada (+5, +6, +5), a 320, 390 e
  1280 px. **Só por automação** (`executar-afinidade-aquisicoes`, nova, 67 verificações): reconstruir, reordenar, exportar/importar, remoção.
- **Limites conhecidos**: desfazer uma reconstrução que tinha movido uma aquisição já desenvolvida deixa a escolha pendente.
- **Como testar**: criar um poder paranormal Homebrew repetível com efeito e efeito de afinidade, escolhê-lo duas vezes e ligar “Afinidade pela segunda escolha”
  na aba Regras; na próxima escolha, Transcender → o mesmo poder.

**Integridade (22/12/2026) — atualizar o Homebrew não muda o que cada escolha é.** Duas Couraças independentes (NEX 15% e 75%), regra ligada:

| Versão do poder | Antes | Agora |
|---|---|---|
| repetível | +4 | +4 |
| passa a não repetível | +3 (a segunda contava como afinidade) | +2; a segunda fica guardada, pendente na Progressão |
| volta a repetível / reaberta | +3, com `nova` e `aprimora` juntas | +4 |
| regra desligada / religada | +3 / +3 | +6 / +4 |

- **Causa**: com o poder não repetível, a segunda aquisição era lida como o desenvolvimento da primeira, e a volta gravava essa leitura.
- **Agora** a escolha guarda o que a pessoa decidiu e a definição só diz se ela vale. Revisar oferece deixá-la separada, desenvolver a afinidade
  de outra (com a regra ligada), trocar o poder ou manter mesmo assim. O que for decidido fica. A segunda escolha legítima de um poder não repetível
  continua sendo o desenvolvimento da primeira. Vale para extras; personalizações, efeitos desativados e vínculos acompanham a versão nova.
- **Fichas já afetadas** se corrigem ao abrir: a escolha com as duas marcas volta a ser aquisição, a menos que o nome guardado diga que foi
  “desenvolver a afinidade”; aí ela não soma e a Progressão pergunta (`duvida`).
- **Verificado no navegador**: o ciclo inteiro pelo botão Atualizar da ficha, a regra ligada, desligada e religada, e as fichas contraditórias, a 320, 390 e
  1280 px. **Só por automação** (`executar-afinidade-aquisicoes`, 113): exemplos C e D, cinco ciclos, extras, só a descrição, valores
  novos, remoção, exportar e importar.
- **Muda um total**: ficha que hoje está na versão não repetível com uma segunda aquisição declarada passa de +3 para +2 ao abrir, com a pendência à vista.
- **Limites conhecidos**: uma escolha antiga, feita antes de existir a pergunta (sem `nova`), que já tenha sido convertida é igual a um
  desenvolvimento legítimo e continua como está; se era outra aquisição, é abrir a escolha e marcar “Adquirir novamente”.
- **Como testar**: na biblioteca, tirar “repetível” do poder; na ficha, Progressão → Homebrew desta ficha → Procurar versões novas → Atualizar; depois voltar.

**Depende do teste da pessoa:** quem somou o crítico à mão na arma ou numa regra da mesa deve tirar, para não contar duas vezes.
Fichas com afinidade desenvolvida e poderes escolhidos uma vez só passam a ter bônus maiores.
**Backend:** nada; atualizar a página basta. Só uma chave nova (opcional) em `ordem.opcionais` e `aprimora`/`nova`/`duvida` (opcionais) nas opções da escolha; o
schema não muda.

### 21. Personagens no celular: o modo Ícones vira uma tela inicial (rodada 6B, 23/12/2026)

Só em Meus personagens, no modo Ícones, até 760 px, no Legacy e no Modern20. Substitui a grade de pastas com lista
embaixo do pedido 15. Abas, computador, Compartilhados comigo e Homebrew não mudaram.

**Comportamento implementado**
- **Uma grade só**: pastas, personagens soltos e Adicionar (Nova pasta ou personagem), na ordem que a pessoa quiser. Ícone com retrato (ou
  iniciais), nome em até duas linhas (o inteiro no menu e para leitor de tela) e sistema. A pasta mostra os quatro primeiros, na ordem dela.
- **Toque** abre. **Toque longo** (0,42 s) abre as opções; seguir o gesto vira arraste. Dedo que anda antes disso é rolagem.
- **Arrastar**: mudar de lugar, pôr numa pasta, tirar (a faixa no alto da janela, ou levando para fora dela), passar de uma pasta para outra, e soltar
  um personagem sobre outro para **criar uma pasta** com os dois (sugere o nome quando há algo em comum; cancelar não muda nada). A página rola
  sozinha perto da borda. O rótulo diz o que vai acontecer; o que recusa fica vermelho. Esc, segundo dedo, girar, ligação ou soltar fora desistem.
- **Sem arrastar**: Mover de lugar (setas e Concluir), Mover para pasta…, Criar pasta com…, Retirar da pasta, Trazer personagens…; Organizar mostra
  “…” em cada ícone. Teclado: Shift+F10 ou a tecla de menu.
- **Pasta**: janela proporcional ao conteúdo (até 75% da altura, rolagem própria) e Expandir, com busca e sistema só dela. O Voltar desfaz um degrau por
  vez: tela cheia, janela, tela inicial. Voltar da ficha e recarregar devolvem a pasta, a busca e a posição.
- **Busca e sistema** na tela inicial listam os achados de todas as pastas, com a origem, e Ver em “…”. Reordenar com filtro dentro de
  uma pasta mantém os escondidos na ordem em que estavam.
- **Excluir pasta** explica antes: os personagens ocupam o lugar dela, na ordem de dentro. Nenhum é excluído.

**Decisões de persistência**
- Coluna nova `posicao` nas abas `PASTAS` e `PERSONAGENS_ORGANIZACAO`; nenhuma planilha ou aba nova, nada na ficha (sem `rev`, datas, campanha ou histórico).
- Cada gesto é **um** pedido (`organizar_personagens`), sob a trava do servidor. A conta mora em `js/ordem-manual.js`, a mesma nos dois lados.
- Operação interrompida, resposta perdida e duas telas ao mesmo tempo: ver o refinamento, no fim deste pedido.

**Contas que já existem**: abrir não grava nada. Até o primeiro gesto a ordem é pastas por nome e depois as fichas da mais recente; o primeiro gesto
fixa o que estava na tela. A partir daí, editar uma ficha não a muda de lugar; ficha nova entra no fim. A lista das Abas segue por data.

**Corrigido junto**: ir para Compartilhados comigo com uma pasta aberta parava com erro (função chamada pelo nome antigo).

**Verificado**
- Terminal: 68 suítes sem falha, com a nova `executar-ordem-manual` (55) e `ordem-manual-backend` (dentro de `executar-backend`, 2.726: os exemplos do
  pedido, repetição, falha no meio, conta antiga, permissão, coluna ausente, `setupRama`).
- Chrome sem janela, com **emulação de toque**, nas duas interfaces: os exemplos A a G, cancelamentos, conflito, resposta perdida, sem rede, dois gestos com
  rede lenta, teclado, busca, filtro, degraus do Voltar, segundo aparelho e arraste com mouse, sem erro no console.
- 48 personagens numa pasta e 14 pastas na tela; 320, 390 e 760 px, texto a 100%, 130% e 150%, compacta e confortável, claro e escuro: sem rolagem
  lateral nem ícone cortado. Passar para 1280 px fecha a janela e mostra as Abas; voltar a reabre.
- **Antes e depois, em imagem**, nas duas interfaces: Abas, pasta nas Abas, computador (abas e laterais), Compartilhados comigo e Homebrew (celular e
  computador), sem diferença visível: iguais pixel a pixel, salvo 2 pixels com 1 tom de diferença nas Pastas laterais do Legacy.
- Site novo com o servidor antigo: mover para pasta e retirar funcionam; a ordem e juntar dois avisam que falta atualizar.

**Depende do teste da pessoa**: um celular de verdade (Android e iPhone). A emulação não reproduz a vibração, o menu próprio do navegador no toque
longo, a faixa de voltar da borda do iPhone nem a sensação dos tempos. Leitor de tela também não foi testado.

**Limitações**: sem subpastas; fichas recebidas ficam fora da ordem; na tela inicial, com busca ou sistema ligado, não se reordena (só dentro da pasta);
as do refinamento, abaixo.

**Como testar**: `Abrir testes.cmd` (reiniciar o servidor antes) → dona → Personagens com a janela em até 760 px, ou no celular → Ícones. Segurar um
ícone; arrastar um personagem sobre outro; abrir a pasta e expandir; reordenar, recarregar e entrar em outro navegador.

**Backend (Apps Script), valendo para 6B, 6C e 6D** (o procedimento do pedido 22 já inclui este; feito uma vez, serve aos dois):
1. Colar `Dados.gs` e `Codigo.gs`.
2. Rodar `setupRama()` uma vez, **também quem já tinha rodado antes**: cria as colunas `posicao`, `movimento` e `movidoPor` em `PASTAS` e
   `PERSONAGENS_ORGANIZACAO`, cria a aba `ORGANIZACAO_CONTAS` na mesma planilha e traz os registros `RAMA_ORG.*` das propriedades, se houver.
   O relatório diz quantos trouxe; se disser que faltam, rodar de novo. Não apagar propriedade nenhuma à mão: ele apaga as que já trouxe.
3. Publicar nova versão da implantação, e só depois o site.

Nada a habilitar: o serviço avançado do Sheets continua opcional. Os outros `.gs` da entrega entram no fechamento.

#### Refinamento: integridade da organização e reordenações simultâneas (Rodada 6C, 23/12/2026)

> A Rodada 6D, abaixo, trocou o lugar do registro (propriedades → planilha) e o modo de reconhecer pedidos antigos. O comportamento desta seção continua.

**Defeitos reproduzidos antes de mudar** (no simulador): exclusão interrompida deixava parte dos personagens na tela inicial e a pasta de pé; criação
interrompida deixava os dois apontando para uma pasta que não existia; e duas telas levando o mesmo item a pontas opostas do mesmo lugar: a última
vencia sem perguntar. No caminho apareceu outro: a tela tratava toda resposta boa como perdida e mandaria cada pedido duas vezes (só nesta entrega).

**Comportamento**
- **Inteira ou por terminar**: cada operação de várias linhas é anotada antes de tocar nas abas, com o antes e o depois de cada linha. Parou
  antes da anotação: nada mudou. Parou depois: a próxima listagem ou gravação da conta, de qualquer aparelho, termina. Enquanto não dá para gravar, a
  lista mostra o resultado da operação, nunca o meio dela, e a tela tenta terminar em segundo plano.
- **Repetir** devolve o resultado da primeira vez, e nunca desfaz um movimento posterior.
- **Mesmo item, duas telas**: também dentro do mesmo lugar, nada é gravado e a tela pergunta, com nomes ("no início da tela inicial, antes de Íris"):
  Deixar onde está ou Usar a minha posição. Mudou outra vez com a pergunta aberta: pergunta de novo. Itens diferentes, inserções, nomes novos e
  renumeração não perguntam; o mesmo resultado nas duas telas também não.
- **O lugar escolhido sumiu** (os dois vizinhos mudaram): a tela diz, e Pôr no fim é escolha da pessoa.
- **Sem resposta**: o mesmo pedido vai mais uma vez; se ainda assim não der, a tela volta ao último estado confirmado, diz que não deu para confirmar e
  oferece Conferir. Só diz que nada mudou quando o servidor recusou sem começar. Os gestos seguintes esperam o que está sem confirmação.
- **Dados que não bastam** (linha editada à mão no meio, registro ilegível): a linha fica como está, a pasta que ela usa não sai e a conta é avisada.
- **Vínculos órfãos antigos**: continuam aparecendo na tela inicial, e o próximo gesto da conta os acerta.

**Verificado no simulador** (`executar-organizacao-integridade`, 100 verificações, com e sem o serviço avançado): os cenários A a O; a execução encerrada
em cada gravação de 9 operações, com e sem perda do buffer, e a recuperação também encerrada em cada gravação dela; resposta das APIs e linhas cruas;
linhas de outra conta e do Homebrew e as fichas intactas; e a tela de verdade em dois aparelhos contra o backend de verdade.
**No Chrome** (sem janela, toque emulado, Legacy e Modern20): conflito entre duas telas, as duas escolhas, servidor encerrado no meio, planilha recusando
e recuperação por outro aparelho, sem rede e Conferir, três gestos com 900 ms de rede. **Suítes**: 69 sem falha (11.068 verificações) e as 43 do servidor.

**Limitações**: o site anterior a esta entrega, contra este servidor, segue sem a pergunta dentro do mesmo lugar.

**Como testar**: duas janelas em até 760 px, na conta dona, em Ícones. Numa, levar um personagem para o início; na outra, sem recarregar, levar o mesmo para
o fim. Para as falhas, no servidor de testes: `/__falha?modo=encerrar`, `recusar`, `sem-ler` ou `nenhuma`.

#### Refinamento: falha de leitura, pedidos antigos e espaço das propriedades (Rodada 6D, 23/12/2026)

**Defeitos reproduzidos antes de mudar** (com e sem o serviço avançado; os dois estão na suíte nova)
- **Falha passageira virava corrupção.** Exclusão da Campanha A (152 personagens) interrompida, e uma leitura do registro falhando. Antes: Otto era
  aceito, a exclusão era descartada e a Campanha A sobrava vazia, com aviso de registro ilegível. Agora: Otto é recusado sem gravar nada e, com o
  serviço de volta, a exclusão termina.
- **Pedido antigo voltava a valer.** Caio foi ao início, voltou, Luna se moveu 80 vezes e o primeiro pedido foi reenviado. Antes: Caio ia para o início
  sem pergunta. Agora: o pedido é reconhecido como repetido, e Caio fica.
- **Espaço.** Simulando a 6C com o histórico cheio (4,4 KB por conta), os 500 KB das propriedades acabavam na 115ª conta, e dali em diante os movimentos
  eram recusados.
- **No caminho, um da tela (6C)**: com a planilha recusando gravar e a listagem abrindo, o gesto voltava ao lugar **sem aviso**. Agora avisa e oferece Conferir.

**Decisões**
- **Cada item leva o número do próprio movimento** (`movimento`) e as últimas 4 operações que o moveram (`movidoPor`). O número só cresce: ir e voltar ao
  mesmo lugar não engana. Não há mais histórico por conta, então nada vence por quantidade nem por tamanho. Quando não dá para provar que o pedido é novo,
  a tela diz que ele é antigo, onde o item está, e pergunta.
- **A operação por terminar mora na planilha**, na aba `ORGANIZACAO_CONTAS`: uma linha curta por conta que precisou dela, esvaziada ao concluir. O R.A.M.A. não
  grava mais nenhuma propriedade para isto.
- **Mover um item** costuma mudar uma linha só, numa gravação que já é inteira ou nenhuma: não precisa de anotação.
- **Não conseguir ler ≠ estar corrompido.** Leitura que falha (serviço fora, cota): nada é gravado e a anotação fica. A lista abre com todos, diz que não pôde
  conferir e tenta de novo. Só o que foi lido e não confere é tratado como corrompido: nada dele é aplicado, o original vai para uma linha própria que
  nenhuma operação regrava, e a conta é avisada.
- **Migração**: por `setupRama()` ou no primeiro gesto de cada conta. A linha é gravada antes de a propriedade sair; interrompida, rodar de novo continua.
  Sem `setupRama()`, tudo segue como na 6B; só uma conta com operação pendente no registro antigo espera por ele para organizar.

**Antes e depois** (simulador; 65 movimentos por conta e, em 1 de cada 5, a exclusão de uma pasta com 60 interrompida; KB = 1.024 bytes)

| | 6C | 6D |
|---|---|---|
| Propriedades, permanente: 10 / 50 / 100 / 250 contas | 44 / 218 / 436 KB / esgota na 115ª | 0 / 0 / 0 / 0 |
| Propriedades, com as operações grandes pendentes | 51 / 257 / 499 KB (no limite) / esgota | 0 / 0 / 0 / 0 |
| Planilha | nada | ver a tabela do ajuste final, abaixo |
| Listar (60 fichas) | 3 leituras, 2 de propriedade | 4 leituras (5 logo depois de um movimento), 1 de propriedade |
| Listar, com o serviço avançado | 1 leitura | 2 leituras (3 logo depois de um movimento) |
| Mover um | 4 leituras, 1 gravação; 2 leituras e 2 gravações de propriedade | 5 leituras, 1 gravação; 1 leitura de propriedade |
| Excluir pasta com 50 | 4 leituras, 2 gravações; 2 e 2 de propriedade | 5 leituras, 4 gravações; 1 leitura de propriedade |

Medido no simulador: tudo na tabela. Limites oficiais do Google: 500 KB de propriedades por script e 9 KB por valor. Calculado: a linha de uma operação cabe em
6 células de 45.000 caracteres, uns 4 mil personagens movidos de uma vez; acima disso o pedido é recusado inteiro.

**Verificado**
- `executar-organizacao-registro` (nova) e `executar-organizacao-integridade` (100, os cenários A a O no registro novo), com e sem o serviço avançado: os 16
  critérios da rodada, 64 combinações de falha repetida na recuperação, 58 pontos de interrupção da migração. O crescimento está em `executar-organizacao-crescimento` (ajuste final).
- Uma planilha e propriedades gravadas pelo código da 6C de verdade, abertas pelo de agora: com o histórico cheio e com a exclusão pendente em 3 partes.
- No Chrome (sem janela, toque emulado, Legacy e Modern20): pedido antigo reenviado, servidor sem conseguir ler ao mover e ao abrir, e os cenários da 6C.

**Limitações**
- Nada disto foi medido no Apps Script real. A garantia depende de o Google cumprir o que documenta: `flush()` manda as gravações, e uma gravação de uma
  faixa de linha entra inteira.
- A listagem custa 1 leitura a mais, e excluir uma pasta, 2 gravações a mais: é o preço de sair das propriedades.
- Uma tela que estava aberta e atrasada durante a atualização pode perguntar uma vez a mais. Quem edita à mão as colunas `movimento` ou `movidoPor` perde esta proteção.
- Mover pelas Abas reconhece a repetição do próprio pedido, mas não pergunta sobre posição (as Abas não escolhem posição).

**Como testar**: reiniciar o servidor de testes. Em Ícones, na conta dona: mover, criar e excluir pastas, e recarregar. Depois abrir
`/__falha?modo=sem-ler`, recarregar Personagens (abre com aviso), tentar mover (recusa sem mudar nada), voltar com `/__falha?modo=nenhuma` e tentar de novo.

#### Ajuste final: conflito ao criar pasta por sobreposição, e a medição da planilha (23/12/2026)

**O conflito.** Ao arrastar Luna sobre Otto a partir de uma tela atrasada, só Luna era conferida. Se outra tela tivesse movido Otto, a pasta nascia no novo lugar
dele sem pergunta. Agora os dois contam (`juntar` em `js/ordem-manual.js`, copiado para `Codigo.gs`):
- A recusa diz quem mudou (`itens`), e a pergunta fala de Otto, de Luna ou dos dois, com o lugar atual de cada um.
- Ser empurrado ou renumerado por movimentos de outros itens continua não contando. Ir e voltar ao mesmo lugar conta.
- “Criar mesmo assim” vale para a organização que estava na tela quando a pergunta abriu: se um deles se mover de novo, pergunta de novo, mesmo que a lista
  tenha se atualizado por baixo.
- Otto numa pasta: só o aviso, sem oferecer criar (não há subpastas).
- “Este pedido é antigo” só aparece quando nenhum dos dois consegue provar que o pedido nunca foi feito.

**A medição.** O número anterior (“cerca de 45 caracteres por conta”) saiu de um diagnóstico avulso, descontava o que a exclusão das pastas tinha liberado e
não era o cenário da suíte, que fazia 6 movimentos por conta e contava só `ORGANIZACAO_CONTAS`. Refeita em `executar-organizacao-crescimento.js`: 65 movimentos
efetivos por conta (a marca final é conferida), 1 conta em cada 5 com a exclusão de uma pasta de 60 personagens interrompida.

Em caracteres. Tudo o que se grava aqui é ASCII, então cada caractere é 1 byte de conteúdo (a suíte confere). Não inclui o que o Google ocupa por dentro, por
célula ou linha, que ele não documenta.

| Os 65 movimentos num personagem só | 10 contas | 50 | 100 | 250 |
|---|---|---|---|---|
| Permanente, linhas de conta (2 / 10 / 20 / 50 linhas) | 244 | 1.220 | 2.440 | 6.100 |
| Permanente, por personagem (`movimento`, `movidoPor`) | 635 | 3.162 | 6.336 | 15.836 |
| Permanente, por pasta (as mesmas colunas) | 0 | 0 | 0 | 0 |
| Temporário, operações interrompidas | 7.926 | 39.630 | 79.260 | 198.150 |
| **Total a mais na planilha**: no pico | 8.805 | 44.012 | 88.036 | 220.086 |
| **Total a mais na planilha**: depois de concluir | 879 | 4.382 | 8.776 | 21.936 |
| Propriedades do Apps Script | 0 | 0 | 0 | 0 |

| Os 65 divididos entre a pasta e 4 personagens | 10 contas | 50 | 100 | 250 |
|---|---|---|---|---|
| Permanente, linhas de conta | 244 | 1.220 | 2.440 | 6.100 |
| Permanente, por personagem | 2.524 | 12.688 | 25.329 | 63.319 |
| Permanente, por pasta | 630 | 3.147 | 6.332 | 15.817 |
| Temporário, operações interrompidas | 7.844 | 39.220 | 78.440 | 196.100 |
| **Total a mais na planilha**: no pico | 11.242 | 56.275 | 112.541 | 281.336 |
| **Total a mais na planilha**: depois de concluir | 3.272 | 16.425 | 32.830 | 82.065 |
| Propriedades do Apps Script | 0 | 0 | 0 | 0 |

- O que cresce é a quantidade de **itens já movidos**, não a de movimentos: cada um ocupa uns 63 caracteres (o número e as últimas 4 operações) e para aí. A linha
  de conta ocupa 122, e só existe para quem precisou de uma operação de várias linhas.
- Os valores por item variam alguns caracteres entre execuções com outros ids (o resumo da operação não tem tamanho fixo).
- Na segunda tabela, o total depois é menor que a soma dos permanentes porque as pastas excluídas levam as colunas delas.

**Apps Script**: o procedimento da 6D não muda. Não há aba, coluna nem propriedade nova; quem já o fez só cola `Codigo.gs` de novo e publica nova versão da
implantação, sem outro `setupRama()`. O site anterior contra este servidor também passa a perguntar, mas nomeia só um dos dois.

**Verificado**: as 71 suítes sem falha (14.745 verificações) e as 43 do servidor de testes; `registro` (114, 21 delas novas para isto) e
`integridade` (100) também com o serviço avançado. No Chrome (sem janela, toque emulado), Legacy e Modern20: Otto mudou, os dois mudaram,
cancelar, mudar de novo com a pergunta aberta e confirmar.

**Como testar**: duas janelas em até 760 px, na conta dona, em Ícones. Na primeira, levar Otto (ou qualquer personagem solto) para o fim. Na segunda, sem
recarregar, arrastar outro personagem sobre ele e criar a pasta: ela pergunta e diz quem mudou. Repetir movendo os dois, e movendo só um terceiro (não pergunta).

### 22. Homebrew: a biblioteca vira um gerenciador de arquivos (rodada 7B, 23/12/2026)

A página Homebrew refeita no Legacy e no Modern20, no computador e no celular. Substitui a tela de pastas do pedido 16. Os editores, a consulta de uma criação,
os seletores das fichas, o Catálogo e a página Personagens continuam como estavam.

**Comportamento implementado**
- **Quatro áreas**: Minha biblioteca (a raiz, as pastas, Todas as criações e Sem pasta), Favoritos, Públicas e Pacotes.
- **Pastas dentro de pastas**: criar, renomear, mover e excluir. No computador, a árvore fica ao lado e o caminho, no alto, é clicável; “Pastas ao lado” esconde a
  árvore, e nada depende dela. No celular, uma pasta por vez, com o caminho e a seta de voltar no alto.
- **Lista e grade**, com uma preferência para o computador e outra para o celular, guardadas na conta. Ordem personalizada, nome, tipo, sistema e atualização.
- **Seleção múltipla** de pastas, criações e favoritos. A barra diz o que está marcado e só oferece o que serve para todos.
- **Mover** arrastando (para uma pasta, a árvore, o caminho, ou entre dois itens), por “Mover para…” (a árvore inteira, com pasta nova ali mesmo) ou pelo teclado. O
  destino que não serve diz por quê.
- **Favoritos**: a estrela guarda uma criação pública de outra conta. Ela aparece em Favoritos e na pasta em que a pessoa quiser, ao lado das próprias.
- **Excluir pasta**: só ela, e o conteúdo sobe; ou tudo o que há nela, com a lista do que sai e outra confirmação.
- **Busca e filtros** (tipo, sistema, origem): nesta pasta, com as subpastas ou na biblioteca toda. O resultado diz onde está, e a ordem guardada não muda.
- **Voltar** desfaz um degrau por vez: menu, janela, seleção (no celular), pasta. Recarregar, abrir o endereço de uma pasta e voltar do editor mantêm o lugar.

**Como se usa**

| | Computador | Celular |
|---|---|---|
| Abrir | clique | toque |
| Opções | ⋯ ou botão direito | segurar, ou ⋯ |
| Marcar vários | a caixa, Ctrl+clique, Shift+clique, Ctrl+A | segurar → Selecionar, e tocar nos outros |
| Mover | arrastar, ou Mover para… | segurar e arrastar, ou Mover para… |
| Mudar a posição | arrastar entre dois itens, ou Ctrl+Shift+↑/↓ | segurar e arrastar, ou Mudar a posição… |
| Subir uma pasta | o caminho, a árvore, Backspace ou Voltar | a seta no alto ou o Voltar do aparelho |

Pelo teclado: setas, Home, End e as letras do nome andam; Enter abre; Espaço marca; F2 renomeia a pasta; Delete exclui; Shift+F10 abre as opções; Esc desiste.

**Regras adotadas**
- *Hierarquia*: até 8 níveis e 300 pastas por conta. No mesmo lugar não há duas pastas com o mesmo nome (maiúscula e acento não contam); em lugares diferentes, sim.
  Uma pasta não entra nela mesma nem em algo de dentro dela. Marcar a pasta e o que há nela move a árvore uma vez só. Chegando a um destino com o nome repetido,
  a pessoa escolhe outro nome; nada é mesclado nem substituído.
- *Excluir só a pasta*: o conteúdo sobe um nível e ocupa o lugar dela, na mesma ordem. *Excluir tudo*: o servidor diz o que sai (pastas, criações próprias, quais
  são públicas, favoritos), as criações que usam alguma delas e os pacotes com cópia. Com criações dentro, pede para marcar “Entendi”; com 10 ou mais, para
  digitar o nome da pasta. De outra pessoa só sai a referência. Fichas e pacotes guardam a própria cópia e não mudam.
- *Favoritos*: são referências, uma por conta, até 1.000. Não dão autoria nem permissão, e o original segue atualizado. Privada ou excluída pelo autor, ela
  vira “Criação indisponível”, sem nome e sem dizer qual dos dois; voltando a ser pública, funciona de novo no mesmo lugar. Copiar cria outra criação, independente do
  favorito. O autor não é avisado.
- *Ordem*: a personalizada só existe dentro de uma pasta (ou na raiz). Em busca, filtro, Todas, Favoritos e Públicas vale outra ordem, e não se arrasta entre dois itens.
- Nada disto entra no conteúdo publicado, exportado, copiado ou incorporado, nem muda revisão e datas da criação.

**Contas que já existem**: as pastas do pedido 16 aparecem na raiz, com o que tinham dentro. Abrir não grava nada, e não há conversão a fazer. Enquanto o Apps Script ou a
planilha não estiverem atualizados, a página funciona no modo de antes (pastas de um nível, uma mudança por vez, sem favoritos) e avisa o que falta.

**Garantias e limites das ações em conjunto**
- Um gesto é um pedido só, de até 500 itens, e vale inteiro ou não vale. Mudou uma linha: é uma gravação. Mudou várias: a operação é anotada antes, no registro do
  pedido 21 (`ORGANIZACAO_CONTAS`), e a interrompida é terminada pela próxima consulta ou mudança da conta, em qualquer aparelho.
- Repetir um pedido não aplica duas vezes nem desfaz o que veio depois.
- Duas telas: itens diferentes não se atrapalham. No mesmo item, o resto do conjunto vai e a tela pergunta só do disputado. O que já não existe fica de fora, e ela diz.
- Excluir leva o selo do que a pessoa conferiu. Mudou alguma coisa do que a janela mostrava, nada sai, e ela diz a diferença (completado na 7C, abaixo).
- Sem resposta, a tela volta ao último estado confirmado, diz que não deu para confirmar e oferece Conferir, que repete o mesmo pedido.

**Medido**

| Abrir a biblioteca, no Chrome | Antes | Agora |
|---|---|---|
| Conta vazia | 3 pedidos, 32 consultas à planilha, 5 KB | 3, 28, 1 KB |
| 23 criações | 4, 47, 25 KB; 1.129 elementos na página | 4, 39, 20 KB; 738 |
| 320 criações | 4, 31, 171 KB; 11.762 elementos | 3, 28, 161 KB; 2.322 |

- Conta extensa, no simulador (607 criações, 201 favoritos, 66 pastas): 19 consultas à planilha (5 com o serviço avançado), as mesmas de uma conta com 7 criações, nenhuma
  gravação e 1.362 KB, contra 5.131 KB da lista inteira de antes. Com o cache vazio, 44 consultas.
- Com 320 criações: trocar de pasta leva uns 16 ms (o pior, 25), Todas, 31 ms, e trocar lista por grade, 23 ms, sem pedido de dados ao servidor.
- Gravações por gesto: mover uma pasta com três níveis dentro, 1; mover 50 itens, 3 ou 4; excluir uma pasta com 60 criações e 3 favoritos, 8; excluir mantendo o conteúdo, 8.
- Crescimento: depois de 260 operações, a linha da conta tem 1,9 KB e para aí (lembra até 120 operações). Só o registro das exclusões continua crescendo (7C). Nada nas propriedades do Apps Script.

**Verificado**
- *Terminal, contra o backend simulado*: seis suítes novas (`executar-biblioteca-arvore`, `-integridade`, `-servidor`, `-organizador`, `-acervo` e `-pagina`), com e sem o
  serviço avançado nas duas que o usam. A execução encerrada em cada gravação de 14 operações, com e sem perda do que estava por gravar, e a recuperação também encerrada: o
  estado é sempre o de antes ou o de depois, sem sobras, e nada muda em outras contas nem em Personagens.
- *Chrome sem janela, com o servidor simulado* (mouse, teclado e **toque emulado**), nas duas interfaces, a 320, 390, 760 e 1280 px, texto a 150%, compacta e confortável: os exemplos A
  a I do pedido; duas contas (favorito tornado privado, excluído e publicado de novo; pedidos diretos ao conteúdo dele são recusados); duas abas; resposta perdida, sem rede e servidor
  encerrado no meio; ficha com a cópia de um favorito; pacotes; servidor antigo e planilha sem as colunas.
- *Personagens*: 36 passos comparados antes e depois da limpeza do código que as duas páginas dividiam, sem diferença.

**Depende de ambiente real** (nada disto foi testado): o Apps Script e a planilha de verdade, com os tempos deles; um celular de verdade (vibração, menu próprio do navegador
no toque longo, a borda de voltar do iPhone); Safari e Firefox; leitor de tela.

**Limitações**
- Uma conta com mais de 500 criações numa pasta exclui em partes; a janela diz isso antes.
- Um gesto que não chegou ao servidor só é lembrado enquanto a página está aberta. Fechada antes de Conferir, a biblioteca abre no último estado gravado.
- O favorito indisponível não diz o nome da criação, de propósito.
- Não há “desfazer” para mover: move-se de volta. Excluir com o conteúdo não tem volta.

**Como testar**: `Abrir testes.cmd` (reiniciar o servidor antes) → dona → Homebrew. Criar uma pasta dentro de outra; marcar uma pasta e duas criações e mover; em Públicas, tocar numa
estrela e levar o favorito para uma pasta; excluir uma pasta dos dois jeitos. Repetir com a janela em até 760 px, segurando o item. Com duas janelas na mesma conta: numa, mover uma criação;
na outra, sem recarregar, mover a mesma para outro lugar (ela pergunta).

**Backend (Apps Script), já com o que o pedido 21 pede:**
1. Criar o arquivo `HomebrewBiblioteca.gs` no projeto e colar; colar de novo `Dados.gs`, `Codigo.gs` e `HomebrewPacotes.gs`.
2. Rodar `setupRama()` uma vez, **também quem já tinha rodado antes**. Além do que o pedido 21 cria, vêm a aba `HOMEBREW_FAVORITOS` e as colunas `paiId` (em `PASTAS`) e `resumo` (em
   `HOMEBREW`), na mesma planilha. Ele também prepara a versão leve das criações; se o relatório disser que faltam, rodar de novo. Até lá a lista só abre mais devagar.
3. Publicar nova versão da implantação, e só depois o site.

Faltando um dos passos, a página avisa e segue no modo de antes, e `conferirInstalacao()` diz o que falta. Nada a habilitar: o serviço avançado do Sheets continua opcional.

#### Refinamento: o que foi decidido não volta atrás sozinho (Rodada 7C, 23/12/2026)

Integridade, concorrência e privacidade da biblioteca. A aparência e os gestos da 7B não mudaram; só as confirmações e os conflitos dizem mais.

**Reprodução, no código da 7B** (backend de verdade no simulador, com e sem o serviço avançado, mesmos resultados). Nenhum dos oito estava corrigido:

| | O que acontecia | Causa |
|---|---|---|
| A. Excluída, e o pedido que a criou chega de novo | voltava com a mesma identidade, pública, e quem a favoritou a via (4 variações em 4) | só uma marca no cache, por 6 horas, lembrava a exclusão |
| B, C. Movida com a confirmação aberta | excluída mesmo assim | o selo não incluía o lugar nem os nomes |
| D. Nome trocado em outra tela | a janela citava o nome velho | a prévia só trazia ids; os nomes vinham da tela |
| E. Uma trilha passa a usar a classe no meio | a classe saía, sem dizer nada | o selo não incluía quem usa, nem os pacotes |
| F. Resposta atrasada, nas duas direções | nome e autor do favorito reapareciam | cada lista gravava o que chegasse, sem saber quem perguntou antes |
| G. Renomeação antiga, com 4, 20 e 150 trocas depois | “Novo” passava por cima de “Relíquias” | comparava o texto; a memória da linha só tem 4 operações |
| H. Excluir só a pasta, sem ordem própria | os filhos se espalhavam pela raiz | só numerava o destino se ele já tivesse números |

**Outros da mesma natureza, reproduzidos e corrigidos**
- *Presos na rede*: uma edição antiga passava por cima da mais nova, publicava de novo o que ficou privado ou recriava, pública, a que já tinha saído; “Tornar pública” repetido desfazia o
  “Tornar privada”; uma imagem antiga trocava a mais nova.
- *Pacotes*: reenviar uma importação trazia de volta as cópias excluídas; interrompida e reenviada, deixava três cópias em vez de duas; reenviar a criação de um pacote excluído o refazia, público.
- *Pastas*: a ação de uma página antiga refazia uma pasta excluída; a pergunta com o nome velho excluía a pasta renomeada; resolver um conflito de nome ao mover desfazia uma renomeação feita em
  outra tela; cinco renomeações em outro aparelho viravam um conflito falso ao mover.
- *Confirmação*: trocar a imagem, renomear uma subpasta ou copiar a criação para um pacote com a janela aberta não pedia nova conferência.
- *Na tela*: o conteúdo pedido antes da perda abria depois dela; uma lista antiga mostrava de novo “pública”; um editor dizia “atualizado” quando tinha criado outra.

**Como ficou**
- **O que foi excluído não volta**, por mais tarde que o pedido chegue, em qualquer aparelho, com o cache vazio. A conta guarda uma impressão digital de 12 caracteres de cada criação excluída (sem
  nome nem conteúdo), gravada antes de ela sair e na mesma operação: interrompida, quem termina faz as duas coisas. Criar outra igual, de propósito, é outra criação, e o favorito antigo não passa para
  ela. Resposta perdida sem exclusão continua devolvendo a mesma, uma só.
- **Excluir é o que a pessoa leu.** A janela vem inteira do servidor: nomes, lugar, o que é público, quem usa, pacotes. Mudou algo disso, nada sai: a janela diz o que mudou, uma linha para cada coisa, e
  recomeça, com a caixa desmarcada e a palavra vazia. Uma terceira mudança recomeça outra vez. O que não tem a ver (editar outra criação, mudar a ordem) não pergunta.
- **Renomear** olha quem deu nome à pasta por último, e não o texto. Mover num aparelho e renomear em outro convivem.
- **Salvar** no editor avisa se outra tela mudou a criação, com o rascunho aberto. Salvar de novo põe a versão da pessoa. A visibilidade só vai quando foi trocada ali.
- **O favorito que saiu do ar** some de todo lugar ao mesmo tempo, e só uma consulta feita depois o traz de volta, no mesmo lugar. Sem conexão é outra mensagem, e nada some.
- **Excluir só a pasta** põe os filhos no lugar dela, juntos e na ordem, também na primeira organização da conta. Se a pessoa está vendo por nome ou por tipo, a tela continua por nome ou por tipo.

**O que não dá para garantir**
- Um pedido sem identificação de operação (a v10.0 e as anteriores não mandam) não se distingue de um novo. Ele cria outra criação, com outra identidade e com a visibilidade que ele pede: a antiga e os
  favoritos dela não voltam. O site da v10.0 não repete esse pedido sozinho. A tabela por tipo de página está na 7D, abaixo.
- O que foi excluído antes desta versão do servidor não deixou impressão. Em produção isso não abre brecha para a criação: nenhuma das que existem lá nasceu de uma operação identificada. Editar uma delas
  depois de excluída, numa página da v10.0, faz outra; no site atual, avisa.
- Uma página da v10.0 ainda aberta não diz o que viu: ao editar, excluir ou mover, vale o último pedido, como hoje.
- Apagar à mão uma linha `excluidas` da planilha faz a conta esquecer. Sem `setupRama()`, a proteção é a de antes (6 horas).
- Dentro de uma ficha, “Guardar na biblioteca” é uma ordem de quem está com a cópia na mão: grava por cima, sem perguntar. (Repetir o mesmo envio, ou enviar com uma pergunta aberta, não: ver a 7D e a 7E.)

**Contas e dados que já existem**: nada é convertido, e nenhuma criação, pasta, favorito ou ficha é tocada. As garantias valem do primeiro uso em diante.

**Medido no simulador** (607 criações, 201 favoritos, 66 pastas; chamadas à planilha e gravações, antes → agora):

| | chamadas | gravações |
|---|---|---|
| abrir a biblioteca | 19 → 19 (5 → 5 com o serviço avançado) | 0 |
| criar | 7 → 9 | 1 |
| repetir o pedido de criar | 7 → 7 | 0 |
| editar; tornar pública; renomear uma pasta; mover 50 | 8; 9; 18; 21, iguais | 1; 1; 1; 3, iguais |
| conferir a exclusão de uma criação, ou de uma classe com dez trilhas | 30 → 34; 30 → 33 | 0 |
| excluir uma, conferida | 24 → 36 | 6 → 7 |
| excluir uma pasta com 59 criações e 3 favoritos | 31 → 42 | 7 → 8 |
| excluir só a pasta | 34 → 34 | 8 → 8 |

- Confirmar uma exclusão relê a biblioteca dentro da trava, para comparar com o que foi lido: é de onde vêm as chamadas a mais.
- *Permanente, por conta*: 11,6 caracteres por exclusão. Medido até 10.000 criações feitas e excluídas (100: 1,3 mil caracteres; 1.000: 11,7 mil; 10.000: 115,9 mil, em uma linha), com uma consulta a mais ao
  criar e nenhuma ao abrir. Com o registro preenchido direto até 100.000: 1,16 milhão, em cinco linhas, com cinco consultas a mais ao criar e a primeira exclusão ainda reconhecida. É a única coisa que
  só cresce: um registro com prazo ou limite deixaria passar o pedido que chegasse depois.
- *Permanente, por item*: até 74 caracteres por pasta (eram 66), e para aí. *Temporário*: a anotação da operação, que sai ao terminar. Propriedades do Apps Script: nada.
- Com a planilha de verdade, o tempo de cada chamada é outro, e não foi medido.

**Verificado**
- *Simulador*: as 79 suítes sem falha (15.542 verificações) e as 43 do servidor de testes. As da biblioteca são oito agora, com 843 verificações; as novas são `executar-biblioteca-decisoes` (160) e
  `-janelas` (125). Contra o código da 7B, `-decisoes` acusa 27 falhas antes de parar, na falta do registro das exclusões, e `-integridade`, 11. A execução foi encerrada em cada gravação das
  exclusões, com e sem perda do que estava por gravar, com o pedido de criar chegando logo depois e com a recuperação também encerrada: nada volta, nada sobra. Organização de Personagens:
  `-integridade` 100, `-registro` 114, `-crescimento` 8, com os mesmos números de espaço.
- *Chrome sem janela, com o servidor simulado*, Legacy e Modern20, a 1280, 390 e 320 px (nos dois últimos, texto a 150%): duas abas da mesma conta e duas contas. Nada cortado nem fora da tela.
- *Ambiente real*: nada. Apps Script, planilha e celular de verdade continuam por testar.

**Como testar**: fechar e abrir de novo o `Abrir testes.cmd` (o servidor mudou), conta dona → Homebrew, em duas janelas.
1. Janela 1: ⋯ de uma criação solta → Excluir…, sem confirmar. Janela 2: mover a mesma criação para uma pasta. Janela 1: Excluir. Nada sai, e ela diz onde a criação está; confirmar de novo exclui.
2. Janela 1: renomear uma pasta, sem confirmar. Janela 2: renomear a mesma. Janela 1: confirmar. Ela mostra os dois nomes e pergunta.
3. Excluir… numa pasta com subpastas → Excluir só a pasta. As subpastas ficam no lugar dela, também depois de recarregar.
4. Outro navegador na conta editora: tornar pública uma criação. Na dona: favoritar em Públicas. Na editora: tornar privada. Na dona: abrir o favorito. Vira “Criação indisponível” em todo lugar. Tornando pública de novo,
   a dona atualiza a página e ele volta no mesmo lugar.
5. Janela 1: editar uma criação e deixar o editor aberto. Janela 2: mudar e salvar a mesma. Janela 1: salvar. Avisa, com o rascunho no lugar; salvar de novo põe a versão da janela 1.

**Backend (Apps Script)**: colar de novo `Codigo.gs`, `HomebrewBiblioteca.gs` e `HomebrewPacotes.gs` (em `Dados.gs` mudou só um comentário) e publicar nova versão da implantação, antes do site. Não há aba, coluna,
propriedade nem migração nova. `setupRama()` só para quem ainda não rodou o do pedido 22, que cria tudo o que esta rodada usa.

#### Refinamento: criar público, retirar imagem, guardar da ficha e excluir pacote (Rodada 7D, 24/12/2026)

Quatro problemas de integridade achados numa revisão independente da 7C. A biblioteca, os gestos e a aparência não mudaram; alguns avisos dizem mais.

**Reprodução, no código da 7C** (backend de verdade no simulador, com e sem o serviço avançado, mesmos resultados; depois nas telas, pelos editores e fichas de verdade)

| | O que acontecia | Causa | Agora |
|---|---|---|---|
| A. Ritual ou habilidade criado como Público | dizia que criou, e ficava privado, também pela página da v10.0. Item e criatura saíam certos | os dois já saem do editor com um id da página, e o servidor tomava todo id desconhecido pela edição de algo que sumiu | o pedido diz se cria ou edita. A nova nasce com a visibilidade escolhida, e outra conta a encontra na hora |
| B. Imagem retirada, e um envio antigo dela chega | voltava, com a miniatura, também para outra conta | retirar apagava a linha, e a criação ficava igual a uma que nunca teve imagem | não ter imagem também tem versão: o envio antigo é recusado, e pôr outra continua possível |
| C. “Tentar de novo” na ficha depois de a criação mudar na biblioteca | a cópia da ficha passava por cima, com “foi guardado”; excluída, a criação era refeita, sem dizer nada | cada tentativa era um pedido novo, que não dizia o que havia lá. Em item, habilidade, habilidade personalizada e modelo de progressão; ritual já estava certo | tentar de novo é o mesmo pedido. Se mudou no meio, nada se grava, e a pessoa decide |
| D. Exclusão de pacote parada no meio | o pacote sumia, e as entradas, imagens, capa e recibos ficavam na planilha para sempre (até 101 linhas e 623 KB); excluir de novo dizia “não encontrado” | a linha do pacote saía primeiro | uma célula o tira do ar, e o resto sai depois; quem volta a mexer em pacotes termina o que faltou |

**Outros da mesma natureza, reproduzidos e corrigidos**
- *Leitura cruzada*: enquanto o pacote de uma conta era excluído, quem abria outro naquele instante podia receber o conteúdo do vizinho, privado. As linhas agora ficam vagas, sem se deslocar.
- *Pacote criado, alterado ou importado pela metade*: repetir a criação respondia que deu certo, com o pacote por montar; alterar e importar deixavam uma imagem sem dono. Repetir agora termina, sem sobras.
- *Linhas vagas*: criar e excluir pacotes em seguida aumentava as abas sem parar, porque só as primeiras vagas eram consideradas. Agora para em 175 linhas (medido com 100, 1.000 e 10.000).

**Como ficou**
- **Criar**: vale a visibilidade escolhida. O mesmo pedido, repetido, é a mesma criação, e uma correção feita antes de repetir entra nela.
- **Editar**: leva a versão que a pessoa abriu. A criação guarda quem fez a última gravação (coluna `gravacao`): a correção do próprio rascunho, cuja resposta se perdeu, entra; a de quem gravou depois é respeitada, mesmo que
  o texto tenha voltado a ser igual. Excluída em outra tela, nada volta: salvar de novo, por decisão da pessoa, faz outra, privada.
- **Copiar** a de outra conta: identidade própria e privada, e a original não muda.
- **Imagem**: pôr, trocar e retirar são decisões com versão. Um envio atrasado não troca, não apaga e não traz de volta.
- **Guardar na biblioteca, pela ficha**: um clique novo troca o que está lá, como antes. Repetir o mesmo clique nunca passa por cima do que veio depois dele: o aviso fica na tela, diz o que houve e oferece “Guardar a da ficha” (mudou)
  ou “Guardar como nova” (excluída). Fechar o aviso não perde nada: a ficha guarda a própria cópia.
- **Excluir**: a criação leva a imagem ou a marca da retirada, e ninguém herda o favorito. O pacote sai do ar numa gravação; as cópias que outras contas importaram continuam, com as imagens. Repetir termina o que faltar.
- **Pacote excluído em outra tela**: excluir de novo e salvar um editor aberto dizem isso, em vez de um erro.
- **O que interrupções antigas deixaram na planilha**: no console, `/manutencao homebrew` conta e `/manutencao limpar-homebrew` recolhe, só o que comprovadamente não tem dono.

**O que cada página garante contra o servidor novo**

| | site atual | página da v10.0 ainda aberta |
|---|---|---|
| criar como Público | pública | pública |
| exatamente o mesmo pedido de criar, reenviado | a mesma | ritual e habilidade: a mesma; o resto: duas |
| criar sem resposta, e a pessoa clicar em Criar de novo | a mesma | **duas**, também em ritual e habilidade: cada clique sorteia outro id |
| o mesmo pedido de criar chega depois de ela ser excluída | recusado | ritual e habilidade: recusado; o resto: **outra** criação, com identidade nova e a visibilidade daquele pedido |
| editar o que mudou em outra tela | avisa e pergunta | vale o último que chegar |
| editar o que foi excluído | avisa, e salvar de novo faz outra, privada | recusado; se saiu antes de o servidor ser atualizado, faz outra |
| a nova herda o favorito da antiga | nunca | nunca |
| um envio antigo põe a imagem de volta | não | pode: ela não diz o que viu |
| enviar pela ficha outra vez, sem ter tido resposta | o mesmo pedido, que não passa por cima do que veio depois | pedido novo, vale o último |
| criar, alterar ou importar pacote, repetido | uma vez só | uma vez só |

A v10.0 repete sozinha, até três vezes, o envio de imagem e o de salvar ou importar pacote; criar, editar e excluir uma criação, nunca. Um pedido dela sem id nenhum não se distingue de um novo: em vez de esconder uma criação
pública legítima só porque a página é antiga, ele vale como o que diz ser.

**Medido no simulador** (607 criações, 400 públicas de outra conta, 12 pacotes; a tabela inteira está em [PERFORMANCE](PERFORMANCE.md))
- *Sem diferença de chamadas*: criar, editar, repetir, excluir uma criação, pôr e trocar imagem, listar e abrir pacotes, importar. Abrir a biblioteca: 19 → 20.
- *Mais caro*: guardar a partir da ficha, 8 → 12 (pergunta antes qual é a versão de lá); excluir um pacote, 29 → 35; alterar, 71 → 76. *Mais barato*: criar um pacote, 50 → 41; retirar a imagem, 13 → 12.
- *Espaço permanente*: criação, até 20 caracteres (trocados a cada gravação); imagem retirada, uma linha de 105, que não cresce com 10.000 trocas e sai com a criação; pacote excluído, 11,6. Nada nas propriedades.
- *Espaço temporário*: uma exclusão parada ocupa no máximo o próprio pacote (o maior possível, 102 linhas e 624 KB) e chega a zero na vez seguinte, de qualquer um dos 14 pontos.
- O único registro que cresce com o histórico é o das exclusões, o mesmo da 7C: 116 mil caracteres depois de 10.000. Numa linha cabem mais de 20 mil exclusões; cheia, a conta ganha outra, e nada é descartado.
- O tempo real do Google (rede, trava, planilha) não foi medido.

**Verificado**
- *Simulador*: 82 suítes sem falha (15.809 verificações), dez delas também com o serviço avançado, e as 43 do servidor de testes. Novas desta rodada: `executar-biblioteca-repeticoes` (144) e `executar-pacotes-integridade` (39).
- *Linhas da planilha*, comparadas uma a uma, com um pacote simples e um com capa, imagens e recibos: exclusão encerrada em cada gravação, com e sem perda do que estava por gravar (22 e 28 casos), a recuperação encerrada também (58 e 96), uma leitura falhando em cada ponto (35 e 39),
  outros pacotes criados, importados, alterados e excluídos logo depois da queda (28), e quem lê no meio (64). Nada do pacote sobra, e nada de outra conta muda.
- *Chrome sem janela, com o servidor simulado*: Legacy e Modern20 a 1280, Modern20 a 390 e Legacy a 320 px com texto a 150%, duas abas da mesma conta e uma segunda conta. Seis roteiros, 112 conferências em cada configuração, sem falha;
  os dois que têm avisos novos (ficha e pacotes) também no Modern20 a 320 px e no Legacy a 390, com texto a 150%.
  A 320 px com letra grande, o botão dos avisos saía da tela; agora desce para baixo do texto. O roteiro abaixo foi seguido à risca nas duas interfaces.
- *Ambiente real*: nada. Apps Script, planilha e celular de verdade continuam por testar.

**Limitações**
- Uma imagem retirada antes de o servidor ser atualizado não deixou marca: para ela, um envio antigo ainda entra.
- Clicar em “Enviar à biblioteca” depois de recarregar a ficha é uma decisão nova, e troca o que está lá.
- Sem a coluna `gravacao` (falta `setupRama()`), corrigir um rascunho cuja resposta se perdeu pergunta antes de entrar.
- `/manutencao limpar-homebrew` não recolhe o que não prova que sobrou: linhas sem id, ou tudo, se a aba de referência estiver vazia ou mexida à mão. Ele diz quantas ficaram.

**Como testar**: fechar e abrir de novo o `Abrir testes.cmd` (o servidor mudou). Conta dona, com a editora em outro navegador.
1. Dona → Homebrew: criar um ritual de Ordem e uma habilidade, Públicos. Na editora, Públicas: os dois estão lá, abrem e aceitam favorito.
2. Dona, em duas janelas, na mesma criação com imagem: na janela 1, abrir o editor; na 2, retirar a imagem e salvar; na 1, trocar a imagem e salvar. Ela avisa que em outra tela
   tiraram a que havia, e a criação continua sem nenhuma. Abrindo o editor de novo, pôr outra funciona.
3. Dona, ficha de Ordem, Inventário: ⋯ de um item → Enviar à biblioteca. Desligar a rede da página (F12 → Rede → Off-line) e enviar de novo: o aviso diz que nada foi enviado. Em outra janela, editar o item em Homebrew.
   Religar e tocar em “Tentar de novo” (o aviso some em 12 segundos; se sumir, enviar pelo menu dá no mesmo): nada muda lá, e o aviso oferece “Guardar a da ficha”.
4. Dona → Homebrew → Pacotes: abrir `/__falha?modo=encerrar&vez=2` em outra aba e excluir um pacote. Dá erro, mas ele já não aparece ao atualizar, nem para a editora em Públicos.

**Backend (Apps Script)**: colar de novo `Dados.gs`, `Codigo.gs`, `HomebrewBiblioteca.gs`, `HomebrewPacotes.gs` e `Admin.gs`; rodar **`setupRama()` uma vez, também quem já rodou** (cria a coluna `gravacao`, no fim de `HOMEBREW`; repetir
não muda nada); publicar nova versão da implantação, e só depois o site. Nenhuma linha existente é convertida.

### 23. Console: excluir conta, nome de exibição, login e foto (24/12/2026)

Comandos novos do console administrativo, para a conta que administra. Nada muda nas outras telas.

| Comando | O que faz |
|---|---|
| `/conta nome <conta> "Nome novo"` | troca o nome de exibição (também `/conta renomear`) |
| `/conta login <conta> <login novo>` | troca o login. A senha e as sessões abertas continuam |
| `/conta limpar-foto <conta>` | tira a foto do perfil |
| `/conta excluir <conta>` | exclui a conta de vez (também `/conta deletar` e `/conta apagar`) |
| `/conta ver <conta>` | agora diz também quantas fichas, campanhas, criações e pacotes ela tem |

Criar, bloquear, desbloquear, trocar a senha e encerrar sessões já existiam.

**Excluir uma conta**
- Antes de confirmar, mostra o que sai, quais campanhas acabam para outras pessoas e o que fica. Pede o **login digitado**: não há botão de um toque, e “sim” não basta.
- Ao confirmar, a conta fica bloqueada e as sessões caem na hora. O resto sai em partes, com uma barra, e leva uns 40 segundos a mais no fim: é a folga para um pedido dela que já estava no servidor não deixar nada para trás.
- *Sai*: o perfil, as fichas, as campanhas que ela criou (para todo mundo) e o Homebrew dela. *Fica*: as cópias que outras pessoas fizeram, as fichas delas (sem a campanha que acabou), as rolagens dela em campanhas de outros, sem
  nome, e a auditoria. A tabela está em [DATABASE](DATABASE.md#o-que-conta-excluir-tira-e-o-que-fica).
- Interrompida (página fechada, queda), a conta continua bloqueada, `/conta ver` diz “exclusão por terminar”, e `/rotina retomar` continua. Não dá para desbloquear no meio.
- A conta que administra não pode excluir a si mesma. Não tem volta: para só impedir alguém de entrar, `/conta bloquear`.
- O login fica livre, e quem o usar de novo começa vazio.

**Verificado**
- *Simulador*: `executar-conta-exclusao` (62, também com o serviço avançado), com três contas e algo de cada uma em todas as abas. A execução encerrada em cada uma das 137 gravações, com e sem perda do que estava por gravar, a
  recuperação e a confirmação também, uma falha em cada leitura: retomar chega sempre às mesmas linhas, e as das outras contas ficam iguais, célula por célula, menos o vínculo com a campanha que acabou. Quem lê enquanto ela sai (194
  casos) nunca recebe nada de outra pessoa. Uma aba nova sem destino declarado faz a suíte falhar. `admin-backend` ganhou 19 conferências, e `executar-admin` segue com 37.
- *Chrome sem janela, com o servidor simulado*: Legacy e Modern20 a 1280, Modern20 a 390 e Legacy a 320 px com texto a 150%, 33 conferências em cada, com a espera encurtada para 6 s, e uma vez com a espera real (41 s até o fim, com 320 criações). A saída do console agora acompanha o fim também no celular.
- *Ambiente real*: nada.

**Limitações**: quem está com a página aberta numa campanha que acabou lê “não encontrado” na próxima atualização. Uma conta muito grande anda por vários lotes, com o console aberto; se ele bloquear por tempo, a rotina para e pode ser retomada.

**Como testar**, com uma conta descartável, sem tocar nas outras: `Abrir testes.cmd` (reiniciar antes) → conta dona → menu → Console administrativo (a senha de teste aparece em `/__testes`).
1. `/conta criar descartavel "Conta Descartável"`; a senha dela é pedida ali. Entrar com ela em outro navegador e criar uma ficha e uma campanha.
2. No console: `/conta ver descartavel` e `/conta nome descartavel "Outro Nome"`.
3. `/conta excluir descartavel`: ler o que sai, digitar o login e esperar uns 40 segundos. A outra janela perde o acesso na hora, e a conta não entra mais.

**Backend (Apps Script)**: `Admin.gs`, junto dos arquivos da 7D (usa funções deles). Nenhuma aba, coluna ou propriedade nova.

### Rodada 7E: refinamento dos pedidos 22 e 23 (24/12/2026)

Dois defeitos encontrados numa revisão independente da 7D, reproduzidos antes de mexer, e uma correção na tabela da v10.0.

**O que acontecia**
- *Avisos*: “Tentar de novo” guardava a gravação, e não o momento. Depois de a pessoa resolver por outro caminho, o botão antigo ainda servia, e valia como uma ordem nova: passou 1d6 por cima de um 1d10 mais novo, trouxe de volta uma criação
  excluída e fez cópias a mais de um ritual. O mesmo em Duplicar, em copiar uma criatura ou uma ameaça para o Homebrew e em copiar uma ficha. (111 de 152 conferências falhavam.)
- *Excluir conta*: a confirmação só marcava as quantidades. Entrar gente numa campanha, trocar uma campanha por outra, mudar um nome ou trocar uma ficha entre a pergunta e o login digitado não era percebido, e a exclusão começava.

**Avisos: como ficou**
- Um aviso vale para o que ele mostrou. Quando a gravação termina, é refeita ou passa a pedir outra decisão, ele sai da tela, e o botão dele, se ainda for acionado, não manda nada e não mostra nada.
- “Tentar de novo” só repete aquele envio. Trocar a de lá é “Guardar a da ficha”; fazer outra é “Guardar como nova”. Se a biblioteca mudar enquanto a pessoa decide, a decisão não é usada, e o aviso volta com o que há agora.
- Com uma pergunta aberta, enviar pelo menu pergunta de novo. Fechar a pergunta no × encerra o assunto: o envio seguinte é uma gravação nova. Fechar “Tentar de novo” não perde o envio: o menu o retoma. Nenhum dos dois mexe na ficha ou na biblioteca.
- Avisos de itens diferentes convivem, e cada um diz o nome do item.
- Vale em: item, habilidade, ritual, modelo de progressão, item e habilidade de Ordem I, Duplicar, copiar criatura, copiar ameaça do Catálogo, copiar uma ficha aberta e uma recebida. Se outra conta entrou no navegador, nenhum deles grava.

**Excluir conta: o que faz perguntar de novo**

| Mudou entre a pergunta e a confirmação | |
|---|---|
| login ou nome da conta | pergunta de novo |
| uma campanha dela entrou, saiu ou foi trocada | pergunta de novo |
| nome de uma campanha que tem outras pessoas | pergunta de novo |
| quem participa das campanhas dela, também com a mesma quantidade | pergunta de novo |
| uma ficha, criação ou pacote dela entrou, saiu ou foi trocado | pergunta de novo |
| rolagem, ordem ou pasta, conteúdo de uma ficha ou criação, foto, tema, nome de uma campanha em que só ela está | segue |

- Vale também para o que a lista da pergunta resume (“e mais 3”). O console diz o que mudou e que nada foi excluído, mostra o impacto de agora e pede o login outra vez, quantas vezes for preciso. Até começar, a conta, as sessões e os dados ficam como estavam.
- A conferência é feita com os dados do servidor, dentro da mesma trava que bloqueia a conta.
- Depois do bloqueio, a exclusão já começou: interrompida, ela é retomada sem perguntar de novo. Interrompida **antes** do bloqueio, não começou, e é conferida como nova. (Essa brecha apareceu nesta rodada: valia sem conferir.)
- Os outros comandos do console confirmam como antes.

**A v10.0, corrigida** (tabela da 7D): os editores dela sorteiam um id a cada clique em Criar. Reenviar exatamente o mesmo pedido dá na mesma criação; clicar em Criar de novo faz outra, também em ritual e habilidade. Conferido com a página do commit `005f643`
contra o servidor de agora.

**Medido no simulador** (preparar e confirmar, antes → agora): chamadas à planilha 29 e 44 numa conta pequena, 31 e 46 numa com 60 campanhas, 150 fichas e 2.000 criações, **iguais**; volume lido, igual (4 e 5 KB; 205 e 209 KB). A confirmação foi
de 143 para 206 caracteres, do mesmo tamanho para qualquer conta, sem nomes nem ids; o registro da operação cresce 36. Guardar pela ficha: as mesmas chamadas da 7D.

**Verificado**
- *Simulador*: 83 suítes sem falha (16.015 verificações), onze delas também com o serviço avançado, e as 43 do servidor de testes.
  Nova: `executar-biblioteca-avisos` (152), com os avisos do `js/ui.js` de verdade e os botões antigos guardados e acionados depois. `executar-conta-exclusao` foi de 62 para 114, com o `console.js` de verdade; `executar-biblioteca-repeticoes`, de 144 para 146.
  Retirar a proteção dos avisos faz falhar 42 conferências; a pergunta do menu, 11; a da exclusão não começada, 1.
- *Chrome sem janela, com o servidor simulado*: Legacy e Modern20 a 1280, Modern20 a 390, Legacy a 390 e 320 e Modern20 a 320 px, os três últimos com texto a 150%. Avisos: 23 conferências em cada. Console: 15 em cada, com a espera encurtada para 4 s. Sem falha.
- *Ambiente real*: nada.

**Limitações**
- Os avisos vivem na página: recarregar a ficha os esquece, e o envio seguinte é uma decisão nova (como na 7D).
- Num Duplicar ou numa cópia sem resposta, se outra conta entrar no navegador, o aviso só pede para recarregar; não há como retomar aquela cópia.
- Só o nome e a composição do que sai são comparados. Editar o conteúdo de uma ficha entre a pergunta e o login não pergunta de novo.

**Como testar**: fechar e abrir de novo o `Abrir testes.cmd` (o servidor mudou). Nada aqui pede restaurar os dados.
1. Conta dona, ficha com um item que já foi enviado à biblioteca. F12 → Rede → Off-line, ⋯ do item → Enviar à biblioteca: aparece “Tentar de novo”, com o nome do item. Religar a rede. Em outra janela, mudar o dano dele em Homebrew.
   Na ficha, enviar de novo pelo menu: o aviso antigo dá lugar a “Guardar a da ficha”, e a biblioteca continua com o dano novo até você decidir.
2. Repetir com dois itens: são dois avisos, e resolver um não tira o outro.
3. Console: `/conta criar descartavel "Conta Descartável"`. Entrar com ela em outro navegador, criar uma campanha e pôr a leitora nela. No console, `/conta excluir descartavel`, **sem digitar o login ainda**. No outro navegador, tirar a leitora.
   Digitar o login: o console diz o que mudou, mostra de novo e pede o login outra vez; o outro navegador continua conectado. Digitar de novo, sem mexer em nada: exclui.

**Backend (Apps Script)**: só `Admin.gs` muda em relação à 7D. Nenhuma aba, coluna ou propriedade nova, e nenhum `setupRama()` além do que a 7D já pede.

### Rodada 9A: textos que a planilha interpretava e leituras cruzadas (24/12/2026)

Corrige os problemas 1 e 2 da lista da revisão integrada, no backend. O contrato, os dados de antes e o roteiro para o Google estão em [DATABASE](DATABASE.md) (“Texto continua texto” e “A linha certa”); as permissões, em
[PERMISSIONS](PERMISSIONS.md); os custos, em [PERFORMANCE](PERFORMANCE.md).

**Textos.** `ABAS` declara quais colunas são número (`numeros`) ou verdadeiro/falso (`logicos`); todas as outras são texto. O texto que a planilha poderia ler como fórmula, número, data ou booleano vai com o apóstrofo de texto literal, posto na
última linha antes da planilha, e a célula recebe junto um formato que não é o de texto simples. O apóstrofo não volta para a API; um apóstrofo da pessoa continua sendo dela. Vale para inserir, atualizar, gravar colunas e lote, com e sem o
serviço avançado, e para qualquer versão do site. JSON, imagens, blocos e registros de recuperação ficam como estavam.

**Leituras.** O número da linha não vale mais como identidade: o id e as colunas de acesso são lidos com o conteúdo, ou depois dele, e comparados. Mudou, a ação é refeita com o acesso decidido de novo, até três vezes; depois disso responde
`ocupado`, que se tenta de novo. Imagem e versão saem da mesma leitura. Uma falha de leitura não vira mais “não existe” nem “revisão 0”. Ler continua sem pegar a trava.

**Dados antigos.** Nada é convertido ao abrir páginas nem no `setupRama()`. `conferirInstalacao()` e `/diagnostico instalacao` contam, por coluna e sem mostrar conteúdo, os textos que viraram fórmula, número, data ou booleano. O que virou
fórmula vira texto com `recuperarTextosDeFormulas()` (ver o refinamento, abaixo). O que virou número ou data (“0042” → 42) **perdeu o original** e precisa ser escrito de novo; o nome de uma ficha ou de uma criação volta quando ela é salva.

**Site.** Uma foto que o servidor não conseguiu ler naquela hora não fica mais marcada como “sem imagem” (`js/imagens.js`), e a imagem de um documento, nesse caso, diz o motivo com “Tentar novamente” (`js/paginas/campanha-secoes.js`).

**Achado no caminho e corrigido**: `Admin.gs` só carregava se `Dados.gs` viesse antes dele no projeto, porque uma constante somava outra de lá. Com os arquivos em ordem alfabética, o backend inteiro pararia. Cada `.gs` voltou a carregar
sozinho, como o README promete, e `executar-backend.js` confere os 18.

**Custo** (`testes/medir.js`, com `--grande` e `--no-meio`; contagem do simulador, não tempo). Soma de 58 operações, antes → depois: conta pequena 766 → 776 chamadas (483 → 467 com o serviço avançado); grande, 768 → 778 (486 → 470). Volume: 2,9 → 3,0
MB na pequena, 6,8 → 7,6 MB na grande. Gravar leva as mesmas chamadas, menos trocar o nome de exibição (5 → 8). O que mais cresceu foi a miniatura de criações com GIF: até 45 KB a mais por GIF. Com outra pessoa excluindo no meio, a maioria dos
pontos não relê nada; no pior, a leitura se repete uma vez.

**Limites aceitos**: quem participa de uma campanha é decidido no começo do pedido, então quem sai dela no meio de uma leitura pode receber o que já estava sendo lido, e é recusado na seguinte. Na sincronização do histórico da mesa, se o de
outra campanha for apagado no mesmo instante em que entra uma rolagem nova nesta, uma rolagem antiga pode faltar naquela resposta e vir na seguinte; nunca vem a de outra campanha.

**Verificado** (dados fictícios): as 85 suítes, 16.219 verificações, e 13 delas também com `--servico-avancado`, 4.140, nenhuma falha; o servidor de testes, 43. Novas: `testes/executar-textos-planilha.js` (102; 109 com o serviço) e
`testes/executar-leituras-simultaneas.js` (79 nos dois modos). `executar-conta-exclusao.js` ganhou a confirmação com nomes como “0042” e “=Luz do Farol”. Cada proteção retirada, uma por vez, faz alguma delas reprovar; no backend de antes, a das leituras reprovava em 48 de 62. Navegador, em Legacy e Modern20 a 1280 px, Modern20 a
390 e Legacy a 320 com texto a 150%: escrever, recarregar, buscar e editar “=Luz do Farol”, “0042”, “'Relíquias”, “+2 de Defesa”, “@FOR”, “001/2026”, “1E10” e “=Ana” (27 conferências em cada); e o erro recuperável na ficha, foto, Personagens,
campanha, notas, documento, lista de campanhas, biblioteca e miniaturas (28 em cada). O site da v10.0 contra o servidor de agora: 9 conferências em cada interface. O diagnóstico no console: 8, no Legacy a 1280 e no Modern20 a 390.

**Como testar**: fechar e abrir de novo o `Abrir testes.cmd` (o servidor mudou). Nada aqui pede restaurar os dados.
1. Console: `/conta criar descartavel "Conta Descartável"` (ele pede uma senha inicial). Entrar com ela em outro navegador.
2. Personagens: criar a ficha “0042” e a pasta “=Arquivo”, pôr uma na outra e recarregar. Os nomes têm de continuar iguais, também depois de renomear a ficha para “=Luz do Farol” e trocar a foto.
3. Homebrew: criar um item “+2 de Defesa”, recarregar e buscar por “+2”. Perfil: trocar o nome de exibição para “'Relíquias”, com o apóstrofo, e recarregar.
4. Console: `/diagnostico instalacao` diz se há textos convertidos de antes. No fim, `/conta excluir descartavel`.

**Depende de você, antes de atualizar o Apps Script do site**: rodar `testarPlanilha()` num projeto de teste separado ([DATABASE](DATABASE.md), “Conferir no Google de verdade”). **Nada foi testado no Google de verdade**: o simulador imita a planilha
pela pior leitura, e só ela confirma que o apóstrofo gravado não volta na leitura.

**Backend (Apps Script)**: `Dados.gs`, `Codigo.gs`, `Campanhas.gs`, `Admin.gs`, `HomebrewPacotes.gs`, `Sistemas.gs`, `Ordem.gs`, `Ordem2.gs`, `Oblivio.gs`, `Vampiro.gs`, `Goblins.gs`, `Brutal.gs`, `HoraDeAventura.gs` e `Tormenta20.gs`. Nenhuma
aba ou coluna nova, e nenhum `setupRama()` por causa dela; a entrega como um todo o pede.

#### Refinamento da 9A: a mesma célula várias vezes, e a fórmula ambígua (24/12/2026)

**Problema A, textos seguidos na mesma célula.** Numa coluna `somenteTexto`, “0042”, “+2 de Defesa”, “0042”, “01/02” voltavam como “0042”, “+2 de Defesa”, 42 e uma data: o segundo trocava o formato da célula, e os seguintes contavam com o formato
antigo. A decisão sai agora só do texto que vai ser gravado, qualquer que seja o formato que a célula já tem. **Nenhum fluxo real chegava lá**: nas suítes, com o backend de antes, essas colunas só receberam JSON, blocos, continuações, diários e
resumos, que a planilha não lê de outro jeito. Só a coluna de `testarPlanilha()` era atingida. `executar-textos-planilha.js` confere isso no que ela grava.

**Problema B, a fórmula que não diz o que foi digitado.** “=+2 de Defesa” virava “+2 de Defesa” e era dado como recuperado, mas os dois textos ficavam iguais na planilha. A fórmula vira texto inteira, com o “=”. Só o nome guardado no conteúdo da
mesma ficha ou criação decide pelo texto sem o sinal; sem ele, a linha entra na lista “para conferir com quem escreveu”. Vale também quando se muda outra coluna do registro.

**Fórmula que resulta num texto comum** (`="oi"`). Uma regravação guardava o resultado e perdia a expressão. Até `recuperarTextosDeFormulas()` terminar uma vez, quem regrava uma linha com texto de alguém pergunta antes se há fórmula nela. Depois, não.
Quem guarda isso é a propriedade `RAMA_TEXTOS_CONFERIDOS`, com o id da planilha.

**`testarPlanilha()`** separa proteção, linha certa, caminhos de leitura, o que a planilha faz sem proteção, diagnóstico, recuperação e ambíguos. O Google ler um texto cru de outro jeito não reprova; um texto protegido que muda, sim. A aba tem nome
próprio, e uma `RAMA_TESTE` que já existia não é tocada. O roteiro funciona num projeto só com `Dados.gs` e `Codigo.gs`.

**Achado no caminho**: `setupRama()` contava registros pelo serviço avançado antes de enviar o que tinha acabado de gravar. Agora envia antes.

**Simulador**: uma fórmula que é só um texto entre aspas passa a resultar nele, como na planilha, em vez de `#ERROR!`; sem isso o caso acima não existiria ali. `interpretarComo()` simula uma planilha que lê o texto cru de outro jeito; só os testes o ligam.

**Custo**: gravar leva as mesmas leituras, gravações e formatações da 9A. Até a recuperação, uma consulta a mais em salvar ficha, criação, nota, documento, campanha, pasta ou nome de exibição ([PERFORMANCE](PERFORMANCE.md)).

**Limites**: número e data continuam sem volta; um texto que a planilha mudou sem deixar sinal não se acha; uma fórmula que cita célula ou função pode ter sido reescrita por ela; e a que mostra um texto diferente a cada cálculo só se salva se a
recuperação vier antes da regravação. A lista detalhada está em [DATABASE](DATABASE.md), “Os dados de antes”.

**Verificado** (dados fictícios, simulador): as 85 suítes, 16.286 verificações, e 13 delas também com `--servico-avancado`, 4.208, nenhuma falha; o servidor de testes, 43. `executar-textos-planilha.js` foi de 102 para 168 (de 109 para 176 com o serviço):
a sequência do pedido em seis formatos de partida, 400 pares de textos, 120 trocas na mesma célula, cada porta de gravação, linhas reocupadas, a recuperação encerrada em cada gravação e `testarPlanilha()` com defeitos postos de propósito. Com a regra de antes, ele reprova a proteção. **Nada foi testado no Google de verdade.**

**Como testar**: fechar e abrir de novo o `Abrir testes.cmd` (o servidor mudou). O roteiro da 9A, acima, continua valendo. Os dados locais não têm fórmula antiga, então na tela nada muda.

**Backend (Apps Script)**: só `Dados.gs` e `Codigo.gs` em relação à 9A. A ordem de atualização mudou no passo 5, abaixo.

### Rodada 9B: campanhas excluídas até o fim, gravações simultâneas e avisos antigos (25/12/2026)

Corrige os problemas 3, 4 e 8 da lista da revisão integrada. Contratos: [DATABASE](DATABASE.md) (“Excluir uma campanha”, “O que cada decisão do mestre guarda”, “O que uma ação em várias partes guarda”), [API](API.md) (“As decisões do mestre” e as duas seções
seguintes), [PERMISSIONS](PERMISSIONS.md) (“Gravar numa campanha”) e [CAMPAIGNS](CAMPAIGNS.md) (“Tentar de novo”). Custos: [PERFORMANCE](PERFORMANCE.md).

**O que acontecia** (reproduzido antes de mexer, com e sem o serviço avançado)
- *Excluir*: uma campanha com linhas em 21 abas deixava uma em cada uma das 11 mesas dos sistemas. Encerrada em qualquer gravação depois da primeira, ela já tinha sumido, de 11 a 20 abas ficavam com linhas para sempre, e pedir de novo respondia “não encontrado”.
- *Rolar*: a campanha excluída entre a conferência e a gravação recebia a rolagem. Pelo mesmo caminho entravam a de quem tinha acabado de sair da mesa e, como pública, a do mestre que tinha acabado de ligar a ocultação.
- *Tentar de novo*: Privada e Ocultas, já gravado, voltava a Pública e Visíveis pelo aviso do envio anterior, tivesse ele chegado ao servidor ou não. Com o formulário mudado no meio, gravava uma mistura dos dois momentos.

**O mesmo em outros lugares, também reproduzido e corrigido**
- *Avisos com valores antigos*: participantes, ligar uma mecânica, trocar de sistema, retirar a capa, ocultar os status, desvincular uma ficha, suplementos, regras da mesa e a missão de Oblívio.
- *Resposta perdida, o mesmo botão de novo, e valia duas vezes*: criar campanha, documento, nota e combate; dano, XP, marcadores, recompensas e contadores em Vampiro, Goblins, Tormenta20, BRUTAL, Ordem II, Hexatombe e Viagens.
- *Por cima de outro mestre, sem dizer nada*: nota do mestre, Hacking, nota de Viagens, ponto e biblioteca de Ordem II, nota de uma criatura no combate, Morrendo ligado de novo em quem já tinha sido estabilizado.
- *De volta depois de excluído*: salvar um documento, uma nota ou um combate que outra tela tinha excluído o recriava. Tirar uma ficha por uma lista antiga a tirava da campanha nova dela. Trocar os participantes, com a execução encerrada no meio, deixava a mesa sem ninguém.
- *Ação interrompida entre as fichas*: a repetição dizia “feita” com só uma parte gravada (Goblins, Tormenta20, Vampiro e Ordem II) ou dava o dano duas vezes (Oblívio). No combate de Ordem, o turno passava e Morrendo não contava.
- *Rolagens à espera de conexão*: iam para a campanha em que a ficha estivesse depois, com o autor que estivesse no navegador, e a oculta podia virar pública. A “Rolagem livre” da página da campanha não se repetia, e dizia que não tinha entrado no histórico a que tinha entrado.

**Como ficou**
- **Excluir é uma decisão só.** Numa gravação, a campanha passa a “em exclusão”: antes dela, nada mudou; depois dela, não existe para ninguém e nada mais entra. O resto é limpeza, que o próprio pedido faz por até 15 s, soltando a trava a cada 4 s. O que faltar é terminado por
  quem vier depois: pedir de novo, abrir a lista de campanhas em qualquer aparelho, excluir a conta do dono ou o console. A linha da campanha sai por último, e é ela que diz que ainda falta. Vale para tudo o que a campanha teve, inclusive de sistemas que deixou e mecânicas desligadas.
- **Cada aba declara o destino** (`campanha`, no esquema de `Dados.gs`): `raiz`, `sai`, `solta` (a ficha só perde o vínculo) ou `fica`. A exclusão, a da conta e o diagnóstico usam a mesma lista, e uma aba nova que cite campanha sem dizer o destino reprova `executar-campanha-exclusao.js`.
- **Gravar confere na hora de gravar**, com a trava: a campanha existe, a pessoa ainda está nela, a ficha ainda está nela, a visibilidade é a de agora. A que o mestre fez escondida continua escondida se chegar atrasada.
- **“Tentar de novo” repete a escolha, e não a tela.** Cada escolha do mestre tem um id e guarda a versão que ele tinha na frente, por assunto (configuração, participantes, capa, sistema, cada mecânica…). Uma escolha posterior, aqui ou em outra tela, a supera: o aviso sai, e o botão antigo não grava
  nem chamado por fora. A que já tinha valido é reconhecida e não se repete. Assuntos diferentes não se atrapalham. Num conflito, a tela mostra o que vale agora e o que a pessoa tinha escrito.
- **As mesas dos sistemas** têm dois jeitos: a que é gravada inteira guarda a ação presa, com id e revisão (`RAMAFila.mesa`); a ação que se soma vai de novo com o mesmo id enquanto for igual e estiver sem resposta (`gesto`, em `js/api.js`), e a mensagem fica dentro da janela aberta.
- **Uma ação em várias fichas** diz, em cada gravação, quais ainda vinham. Repetida, completa só o que se prova que faltou; sem essa prova, conta como terminada, e ninguém recebe duas vezes. Quando o resto dependia dos dados já rolados, a mensagem diz quem já recebeu, para o mestre acertar à
  mão. Ordem II refaz com os mesmos dados. A rolagem entra no histórico assim que a ação passa a valer.
- **Uma ficha que não se monta** faz a ação que a alcança ser recusada inteira, com o nome dela. Antes a ação valia para as outras, e ela nunca recebia. O que não mexe nela continua, e tirá-la da campanha libera o resto.
- **Uma janela sabe o que ela mesma mandou**: um envio dela que chegou sem resposta não aparece como “mudou em outra tela”, e o mesmo botão o reconhece mesmo depois de fechar e abrir a janela.
- **Sobras antigas**, no console: `/manutencao campanhas` conta por aba, sem mudar nada; `/manutencao limpar-campanhas` mostra o impacto, pede confirmação e recolhe em lotes que se retomam. Só conta como sobra a linha que cita uma campanha que não está numa leitura inteira de `CAMPANHAS`. Leitura que
  falhou, aba vazia, linha sem id ou campanha em exclusão: nada é autorizado, e o diagnóstico diz. Nada disso roda sozinho.

**Destino do que é da campanha, na exclusão**

| | |
|---|---|
| Sai | participantes, rolagens, documentos e imagens deles, notas, combates e blocos deles, capa, e as 11 mesas: Hexatombe, Hacking, Perigos, Viagens, Oblívio, Vampiro, Goblins, BRUTAL, Tormenta20, Ordem II e Hora de Aventura |
| Fica, só sem a campanha | as fichas, de qualquer conta, com conteúdo, foto, histórico e o que o sistema delas guardou (em que Hexatombe participou, a missão da recompensa) |
| Fica | registros do console (operações e auditoria) |
| Nunca entra | contas, Homebrew, favoritos, pacotes e organização: nenhuma delas cita campanha |

**O site da v10.0 contra este servidor** (o contrário, este site com um servidor antigo, funciona, mas criar com resposta perdida ainda duplica)
- *Protegido só pelo servidor*: excluir até o fim, as rolagens, tirar a ficha de outra campanha, salvar o que foi excluído, os participantes nunca vazios e as ações interrompidas que o site antigo repete com o mesmo id.
- *Só com o site novo*: os avisos com valores antigos (configuração, participantes, mecânicas, sistema, capa, status), a criação repetida e a nota escrita por cima. O pedido antigo não diz que versão a pessoa tinha na frente, e o servidor não tem como saber.

**Custo** (simulador, mesmos dados, leituras / gravações, antes → depois; contagem, não tempo): abrir, listar, sincronizar e ler o histórico, iguais. Salvar configurações, 7/1 → 2/1; participantes, 16/3 → 9/3; rolagem, 12/1 → 12/1, com 2 → 4 leituras na trava; excluir uma pequena, 23/6 → 56/8, com metade
do volume lido; uma que passou por todos os sistemas, 25/11 → 73/23; uma grande, 25/1.764 → 60/16. Formatação: uma chamada a mais em participantes, mecânica e capa, e duas na exclusão. A linha da campanha cresce de 465 para cerca de 800 caracteres, mais 13 por ficha da mesa e por documento, nota ou combate excluído (até 40). Cada campanha excluída deixa 13 na linha da conta. Nenhuma aba, coluna ou propriedade nova.

**Verificado** (simulador e navegador, dados sintéticos)
- Cinco conjuntos novos, com e sem o serviço avançado: `executar-campanha-exclusao.js` (74), `-simultaneas.js` (137), `-avisos.js` (174), `-mesas.js` (355) e `-filas.js` (157). Contra o código de antes, eles falham nos problemas acima.
- *Excluir*: encerrada em 66 pontos de gravação, com 168 falhas de leitura e a retomada encerrada em outros 178. A mesa vizinha, com linhas parecidas nas mesmas abas, fica idêntica, e as fichas de outras contas também.
- *Gravar com a exclusão no meio*: 32 gravações diferentes, nas duas ordens, sem sobrar linha. *Ações em várias fichas*: interrompidas em cada gravação, e repetidas dão o mesmo que a ação inteira, ou dizem quem já recebeu.
- Bateria completa: 90 conjuntos, 17.188 verificações; mais 18 com o serviço avançado, 5.110; servidor de testes, 43. Nenhuma falha. (Antes da rodada: 85 e 16.286.)
- *No navegador*, em Legacy e Modern20, a 1280, 390 e 320 px com texto a 150%: o aviso antigo da configuração, os participantes, a exclusão encerrada no meio e terminada em outro aparelho, o console e as janelas das mesas. O código de antes, ao lado, mostra os defeitos.
- Duas revisões independentes do conjunto pronto, uma do site e outra do servidor. Dos defeitos achados, um ficou como limite (abaixo); os outros foram corrigidos, com teste que falha sem a correção.

**Limitações**
- Interrompida no meio e com dados já rolados, uma ação de várias fichas pode pedir acerto à mão (Goblins: Grito de Guerra, magia e ataque; Tormenta20: dano, ataques e magias; Oblívio: habilidades e ações). A rolagem só falta no histórico se a execução acaba exatamente na gravação dela.
- O turno do combate que faltou numa ficha só é completado por quem repete aquele lote, e enquanto não houver outro depois.
- Um “início da cena” de Oblívio que chega atrasado, com a cena ainda a mesma, encerra também o que a ficha ganhou nela.
- As listas de repetição têm o tamanho de antes (120 a 300 ações por ficha, 80 a 200 por mesa), com as marcas das 12 últimas ações em várias partes. Fora delas, a ação conta como terminada. A exceção é uma ação de Oblívio que só mexe na mesa: repetida depois de 80 gravações dela, vale outra vez.
- Os ids de documentos, notas e combates excluídos são os 40 últimos por campanha. A página lembra até 60 ações sem resposta. Uma ação de Vampiro que o servidor antigo deixou pela metade conta como terminada no novo.
- Excluir com mais de 25 trechos espalhados numa aba deixa linhas vazias, que `/manutencao limpar-campanhas` recolhe. Se `CAMPANHAS` estiver vazia ou com linha sem id, nenhuma sobra é autorizada.
- Os avisos vivem na página: recarregar os esquece, e o envio seguinte é uma decisão nova.
- **Nada foi testado no Google de verdade.** O simulador não mede tempo, não disputa a trava com outros servidores e não reproduz a ordem em que o Google envia as gravações.

**Como testar**: fechar e abrir de novo o `Abrir testes.cmd` (o servidor mudou). Nada aqui pede restaurar os dados; use uma campanha nova, que sai no fim.
1. Conta dona: criar a campanha “Mesa 9B”. Configurações, F12 → Rede → Off-line, marcar Pública e salvar: aparece “Tentar de novo”. Religar a rede, marcar Privada e ocultar as rolagens do mestre, salvar. O aviso antigo some, e recarregando continua Privada e Ocultas.
2. Duas janelas em Participantes. Numa, off-line, marcar a editora e a leitora e salvar; na outra, marcar a editora e a conta mestre e salvar. Religar a primeira: a lista mostra a gravada, diz o que mudou e guarda o que você tinha marcado.
3. Configurar um sistema com mesa própria (Vampiro, por exemplo), usar um pouco, trocar para outro. Abrir `http://localhost:8124/__falha?modo=encerrar&vez=3` numa aba e, em seguida, excluir a campanha: “O servidor não respondeu”. Em outro navegador, na mesma conta, abrir Campanhas: ela termina sozinha.
4. Console: `/manutencao campanhas` conta o que exclusões antigas deixaram. `/manutencao limpar-campanhas` pergunta antes; cancelar não muda nada.

**Backend (Apps Script)**: `Admin.gs`, `Brutal.gs`, `Campanhas.gs`, `Codigo.gs`, `Dados.gs`, `Goblins.gs`, `HomebrewPacotes.gs`, `HoraDeAventura.gs`, `Oblivio.gs`, `Ordem.gs`, `Ordem2.gs`, `Tormenta20.gs` e `Vampiro.gs`. Nenhuma aba ou coluna nova, e nenhum `setupRama()` por causa dela; a
entrega como um todo o pede. Depois de publicar, quando quiser, `/manutencao campanhas`.

### Cinco correções de interface: avisos, console, inventário e mensagens (25/12/2026)

Itens 5, 6, 7, 9 e 19 da revisão integrada. Só o site muda: nenhum `.gs`, nenhuma requisição a mais, nada guardado no navegador.

**O que mudou**
- **Avisos** (`js/ui.js`). Um passageiro não tem o que decidir e sai sozinho; um que espera decisão ganhou **Recolher**, ao lado do ×. Os que não cabem (metade da altura no celular, 60% no computador) ficam atrás de um botão, “Mais 2 avisos”, que mostra todos.
  Ficam sempre à vista a decisão mais nova e a resposta mais nova. Recolher não dispensa, não cancela e não muda o que o botão faz; um aviso superado sai da conta e não volta, nem recolhido, nem escondido.
- **O que está embaixo**. A página ganha no fim o espaço dos avisos que esperam decisão. Um menu aberto embaixo deles fica livre, e eles voltam quando ele fecha. Uma janela os recolhe; a falha da própria janela aparece, e a janela abre lugar para ela.
  Vale em Hora de Aventura (avisos no alto, no celular) e acima do painel do tutorial.
- **Console**: “Atualizando…” fica na linha do título, num lugar reservado. As outras páginas continuam com o selo no canto.
- **Inventário no Legacy**: “+ Adicionar” e “Da biblioteca” descem de linha quando não cabem ao lado do título, na lista comum e na da grade. Com espaço, nada muda.
- **“Usar modelo da biblioteca”**: a falha diz o motivo, dentro da janela. O modelo escolhido que não abre também: a janela e a lista continuam ali.
- **Cópia de ficha** (aberta ou recebida): o aviso diz que o botão de copiar retoma a mesma, enquanto não se sai da página. Duplicar uma criação e copiar do catálogo continuam dizendo que o botão de origem faz outra, porque fazem.

**Verificado**
- Reproduzido antes, com os mesmos dados, em Legacy e Modern20 a 1280, 390 e 320 px com texto a 150%; depois, as opções do menu e os botões da janela ficam livres nas seis telas. Fotos também de Hora de Aventura, do tutorial, da grade e das mensagens.
- Novo: `executar-avisos-pilha.js` (47). Mais 18 conjuntos das áreas tocadas, sem falha. A bateria completa **não** foi repetida.

**Limitações**
- A 320 px com texto a 150%, dois avisos abertos à mão passam da tela, e a coluna rola. O mesmo vale com o painel do tutorial aberto.
- Com um menu aberto por cima, um passageiro que chega espera o menu fechar para aparecer.

**Como testar**: atualizar a página basta. Numa ficha com vários itens, conta dona: F12 → Rede → Off-line, “Enviar à biblioteca” em dois itens, e abrir o menu ⋯ do último; usar Recolher; abrir Editar com os avisos na tela.
No console, digitar enquanto “Atualizando…” aparece. Off-line, Progressão → Usar modelo da biblioteca (na Universal).

**Backend (Apps Script)**: nada.

### Três correções: inventário, ponto de interesse e goblin sem ocupação (25/12/2026)

Itens 20, 13 e 14 da revisão integrada.

**O que mudou**
- **Inventário no Modern20** (`css/modern20/componentes.css`, `ficha.css`). O seletor “Ordenar” tem largura mínima em rem e, ao lado do rótulo, passava 19 px da tela a 320 px com texto a 150%; agora desce de linha quando não cabe. O título “Inventário”,
  que ficava espremido atrás dos botões, tem o lugar dele. Em `css/ficha.css` saiu um resto da correção anterior: o fundo fixo de “+ Adicionar” e “Da biblioteca”, que tirava o realce ao passar o mouse nas duas interfaces.
- **Ordem II, ponto de interesse** (`js/ordem2/telas/campanha-o2.js`). O editor abre no Contemporâneo e na Vigília. Uma pista com especialização de fora da ambientação, sem acento, com nome antigo ou própria aparece certa e não troca sozinha ao salvar outra coisa.
- **Goblins, “Derrotou um oponente”** (`js/goblins/regras.js`, copiado para `backend/Goblins.gs`; telas da ficha e da campanha). Sem ocupação válida, recusa antes de rolar e diz para escolher uma na ficha, que ganhou o botão “Escolher a ocupação”.
  Uma ocupação que não existe mais fica guardada como estava até a pessoa escolher outra: antes, abrir e salvar a ficha a apagava. A progressão, o épico e as adaptações não mudaram.

**Verificado**
- Excesso de largura antes e depois, com 13 itens, nomes longos e 8 categorias, na lista, na grade e na lista da grade: 19 → 0 px no Modern20 a 320 px/150%; 0 nos outros tamanhos (390 e 1280 px) e no Legacy.
- No navegador, nas duas interfaces: criar, salvar, reabrir, mudar a DT, pôr perícia alternativa e cancelar um ponto, nas duas ambientações; quem joga não recebe a descrição contextual nem a nota. Goblin sem ocupação e com ocupação antiga: recusa na ficha, e escolher outra não repete o equipamento. Na campanha, no navegador, o caso sem ocupação.
- Testes: goblins (275), homebrew-goblins (53), backend (2784), campanha-mesas (370, com o editor de pontos e a recusa), ordem2 (171), ordem2-missoes (140), ordem2-unificada (49), homebrew-ordem2 (12), ordem-item (57), tema (353), avisos-pilha (47), edicao-universal (182). A bateria completa **não** foi repetida.

**Limitações**
- Enquanto o `Goblins.gs` antigo estiver no ar, salvar a ficha ainda apaga uma ocupação desconhecida, e a campanha ainda pode dar erro. As que já foram apagadas não voltam.
- Escolher a ocupação passa pela janela da criação, que pede de novo a opção de equipamento; ela não acrescenta itens a quem já os recebeu.

**Como testar**: reiniciar o servidor de testes (`Goblins.gs` mudou).
1. Ficha de Ordem com vários itens, Modern20, tela de 320 px e texto a 150%: a aba Inventário não rola de lado.
2. Numa campanha descartável de Ordem II, Mesa → Quadro → “+ Ponto de interesse”.
3. Num goblin novo, “Salvar sem concluir” sem escolher ocupação, pôr na campanha e, no Covil, tocar “Derrotou um oponente”.

**Backend (Apps Script)**: `Goblins.gs`. Sem `setupRama()` por causa desta rodada.

### Importar sem campanha e escolhas antigas dos Goblins (25/12/2026)

Itens 15 e 21 da revisão integrada, os dois reproduzidos antes de corrigir.

**O que mudou**
- **Importar uma ficha** (`js/validacao.js`, `js/importar.js`). A prévia dizia que a campanha não vinha, mas o arquivo a levava e o servidor aceitava o vínculo de quem participa dela. Agora a ficha importada sempre começa sem campanha, também a de um arquivo antigo, e a janela diz isso.
  O arquivo exportado não leva mais a campanha, nem a do Hexatombe (Ordem); a ficha original não muda. Criar escolhendo a campanha e mudar o vínculo pela ficha continuam iguais.
- **Ligações dentro da ficha.** Três se perdiam ao importar: o anel e o efeito que ele dá (Goblins), o Pilar e a Convicção dele (Vampiro), a compra com XP e as proezas dela (Hora de Aventura). Agora atravessam como as outras (`LISTAS_REF`).
- **Goblins** (`js/goblins/regras.js`, copiado para `backend/Goblins.gs`; ficha e janela da criação). Um descritor ou uma característica que o catálogo não conhece fica guardado, na ordem e com a quantidade, até a pessoa trocar ou tirar. Aparece como “(indisponível)”, não vale nada nas contas
  e não serve para concluir uma criação nova. Numa ficha já criada, não impede de trocar a ocupação. O botão “Rever as escolhas” abre a janela na etapa certa, e “Trocar por” põe a nova característica no lugar da antiga. Se a definição voltar, a escolha volta a valer.

**Verificado**
- `testes/executar-importacao.js` (52, novo; também com `--servico-avancado`): A a L dos critérios, com releitura do que ficou gravado. Contra as cópias de antes, falham os casos dos dois defeitos.
- No navegador, Legacy e Modern20, a 390 e 1280 px: importar um arquivo com campanha; abrir, editar, salvar e recarregar um goblin com escolhas antigas; trocar a segunda característica. Sem erro no console nem rolagem lateral.
- Testes: casos (4529), backend (2784), goblins (275), homebrew-goblins (53), vampiro (257), homebrew-vampiro (42), hda (366), hda-acoes (150), exportar (108), campanha-mesas (370), sincronia-fichas (27), homebrew-sistemas (59), homebrew-ordem2 (12), mesa-regras (107), progressao (381), idade (71), testes-universais (82), fichas-importadas (177), tormenta20 (114), ajuda (112), tema (353). A bateria completa **não** foi repetida.

**Leituras e gravações na planilha**: nenhuma a mais.

**Limitações**
- Enquanto o `Goblins.gs` antigo estiver no ar, salvar a ficha ainda apaga um descritor ou uma característica desconhecidos. O que já foi apagado não volta.
- A proteção da importação está no site: o servidor não distingue importar de criar. Uma página aberta desde antes ainda importa do jeito antigo, até ser atualizada.
- Fichas importadas antes, já vinculadas, ficam como estão: dá para desvincular na ficha.
- Uma escolha indisponível mostra a chave guardada (“olhosDeVidro”), porque o nome não está na ficha.

**Como testar**: reiniciar o servidor de testes (`Goblins.gs` mudou). Com uma campanha e uma ficha descartáveis: vincular a ficha, exportar e importar em Perfil → Importações. A original continua na campanha, e a nova aparece como avulsa.

**Backend (Apps Script)**: `Goblins.gs`. Sem `setupRama()` por causa desta rodada.

### Importação sem resposta, arma favorita e magias do Bruxo (25/12/2026)

Itens 22 e 23 da revisão integrada, os dois reproduzidos antes de corrigir.

**O que mudou**
- **Importar com a resposta perdida** (`js/paginas/perfil.js`, `js/api.js` `importarPersonagem`, `js/ui.js`). Cada toque em “Importar” levava outra identificação, e o segundo criava outra ficha. Agora a janela guarda a mesma para o mesmo arquivo, e o servidor devolve a ficha que ela já criou, com o que tiver mudado nela.
  Outro arquivo é outra importação; só espaços diferentes, não. Com outra conta no navegador, nada sai: antes, a ficha ia parar nela. A janela diz como repetir e até onde isso vale; o texto antigo prometia um envio automático que não existe.
- **Servidor** (`backend/Codigo.gs`). A marca de quem criou a ficha sumia na primeira edição e só durava no cache, 10 minutos: repetir depois disso criava outra. Agora ela fica no manifesto (`criacao`, na célula `armazenamento` que já existe). Vale também para duplicar e copiar, que usam o mesmo reconhecimento.
- **Goblins** (`js/goblins/regras.js`, copiado para `backend/Goblins.gs`; ficha e janela da criação). Uma arma favorita ou magia do Bruxo que o catálogo não conhece fica guardada, na ordem, até a pessoa trocar ou tirar. A arma não dá o bônus de Mestre de Armas; a magia não se conjura e ocupa uma das três.
  Marcar outra com três escolhidas não tira nenhuma: a tela diz para trocar ou tirar a antiga. Uma criação nova não conclui com elas. Uma arma de adaptação desligada aparece como “(adaptação desligada)”. Os controles das duas telas são os mesmos (`js/goblins/telas/goblins-comum.js`) e aparecem também para a ocupação épica.

**Verificado**
- `testes/executar-importacao.js` (104; também com `--servico-avancado`): A a O dos critérios, com releitura do que ficou gravado. No código de antes, os dois defeitos aparecem.
- No navegador, Legacy e Modern20, a 390 e 1280 px: perder a resposta, repetir e abrir a ficha; editar e salvar um Mercenário e um Bruxo com escolhas antigas; trocar a arma. Sem erro no console nem rolagem lateral.
- Testes: casos (4529), backend (2784), goblins (275), homebrew-goblins (53), exportar (108), ajuda (112), tema (353), campanha-mesas (370), campanha-avisos (174), sincronia-fichas (27), biblioteca-avisos (152), biblioteca-repeticoes (146), avisos-pilha (47), textos-planilha (168), conta-exclusao (117). A bateria completa **não** foi repetida.

**Leituras e gravações na planilha**, antes → depois (`--custo`): importar, 12 e 3 → iguais; repetir pelo botão, 5 e 3 → 1 e 0; repetir sem o cache, 12 e 3 → 7 e 0; salvar um goblin, 6 e 2 (4 e 2 no seguinte) → iguais. A marca acrescenta cerca de 50 caracteres por ficha criada.

**Limitações**
- A proteção vale enquanto a janela está aberta. Fechá-la, ou recarregar a página, começa outra importação: conferir em Personagens antes.
- Se a ficha criada for excluída antes de repetir, a repetição cria outra.
- Com o `Codigo.gs` antigo no ar, repetir mais de 10 minutos depois, com a ficha já editada, ainda cria outra. Com o `Goblins.gs` antigo, salvar ainda apaga essas escolhas. O que já foi apagado não volta.
- Uma escolha indisponível mostra a chave guardada, porque o nome não está na ficha.

**Como testar**: reiniciar o servidor de testes (`Codigo.gs` e `Goblins.gs` mudaram). Em Perfil → Importações, colar o arquivo de uma ficha descartável, desligar a rede do navegador (F12 → Rede → Offline), tocar “Importar”, religar e tocar de novo: entra uma ficha só.

**Backend (Apps Script)**: `Codigo.gs` e `Goblins.gs`. Sem `setupRama()` por causa desta rodada.

### Criar sem repetir, WarGoblin e Cthulin (25/12/2026)

Itens 24 e 25 da revisão integrada, os dois reproduzidos antes de corrigir, e a conferência das outras ocorrências das mesmas causas.

**Todas as entradas que criam uma ficha**

| Entrada | Antes | Agora |
|---|---|---|
| Universal, Ordem, Oblívio, Vampiro, Goblins, BRUTAL e Tormenta20 | cada toque era outra criação; Goblins sorteava de novo | corrigidas |
| Ordem II | a mesma escolha repetia certo; mudar o formulário criava outra, sem perguntar | corrigida |
| Hora de Aventura | não duplicava, mas mudar o formulário devolvia a ficha antiga, e a mudança sumia sem aviso | corrigida |
| “Fazer o próximo goblin” | cada toque era outro parente, com outro sorteio, e a linhagem apontava só para o último | corrigida |
| Duplicar uma ficha | cada toque era outra cópia | corrigida |
| Importar uma ficha; copiar uma ficha compartilhada | protegidas (item 22 e antes) | iguais |
| Exercícios dos cursos de Ordem e BRUTAL | não gravam na conta, de propósito | iguais |

**O que mudou**
- **Um envio só para as nove janelas**: `RAMAUI.criacaoDeFicha` (`js/ui.js`). O primeiro toque monta a ficha e a guarda inteira, com sorteios, equipamento e ids. Sem resposta, tocar de novo manda essa mesma, com a mesma identificação.
  Uma recusa do servidor não criou nada: corrigir e mandar segue normal. Fechar a janela ou recarregar a página começa outra criação, como na importação.
- **Formulário mudado sem resposta**: nada sai, e a janela pergunta: retomar a primeira, criar outra ou continuar editando. Retomada a primeira, o que mudou não entra nela nem some: dá para abrir a ficha ou continuar no formulário. O mesmo vale para mudar com o pedido a caminho.
- **Janela fechada no meio**: a resposta que chega depois só avisa, com “Abrir ficha”. Antes, ela trocava de página por cima do que a pessoa estivesse fazendo.
- **Foto**: falhar nela não mexe na ficha. A janela oferece mandar só a imagem de novo ou seguir sem ela; antes, abria a ficha e o aviso se perdia na troca de página. A repetição da foto ainda podia passar por cima da de outra tela: corrigido na seção seguinte. A campanha já ia no mesmo pedido da criação.
- **Rascunhos**: Oblívio, Vampiro e Tormenta20 concluíam o próprio rascunho antes de enviar; agora concluem uma cópia.
- **Próximo goblin** (`js/goblins/telas/ficha-goblins.js`): a identificação sai do goblin que morreu, e vale até depois de recarregar a página. Cancelar antes de confirmar continua sorteando outro. A página só muda depois de a ligação entre os dois ser salva; se ela falhar, um aviso diz, e o botão só liga os dois.
- **WarGoblin e Cthulin** (`js/goblins/regras.js`, copiado para `backend/Goblins.gs`; ficha e janela da criação): turminha, os dois equipamentos (na ordem) e o item inicial que não são mais uma opção ficam guardados até a pessoa trocar ou tirar, um de cada vez. Escolher outra turminha traz a ocupação dela, como sempre; deixar a antiga não mexe na ocupação.
  Com a adaptação desligada, ficam sem aviso e sem efeito. Uma criação nova não conclui com eles. Um item que ainda existe no catálogo, mas saiu das opções (o Chapéu), também conta como indisponível: a escolha é uma coisa, o item no inventário é outra.
- **Outras escolhas do goblin**: uma magia que existe mas não é mais do Bruxo sumia do mesmo jeito; agora fica guardada, sem poder ser conjurada. Ocupação, épicas, descritor, características e arma já estavam certos; atributos escolhidos são fixos, a espécie inimiga é texto livre, e o equipamento inicial guarda o número.
- **Concluir de novo uma ficha já criada** nunca repõe equipamento, e agora também não devolve a PokéPraga inicial a quem ficou sem nenhuma. Quem acaba de virar Treinador ainda ganha a dele.

**Verificado**
- `testes/executar-criacao.js` (novo, 142; também com `--servico-avancado`): as nove janelas (uma por sistema) clicadas de verdade, A a K dos critérios, com o que ficou na planilha. No código de antes, 72 falham (algumas só porque a pergunta e os avisos novos não existiam).
- `testes/executar-importacao.js` (132, 27 novas; também com `--servico-avancado`): L a R, com releitura do servidor.
- No navegador, Legacy e Modern20, a 390 e 1280 px: a janela da Universal inteira (perder, mudar, cancelar, retomar, criar outra), Ordem II, o goblin com escolhas antigas e o próximo goblin. Sem erro no console nem rolagem lateral. As outras sete janelas foram conferidas só no simulador.
- Testes: casos (4529), backend (2784), goblins (275), homebrew-goblins (53), exportar (108), ajuda (112), tema (353), frontend (249), campanha-mesas (370), avisos-pilha (47), biblioteca-avisos (152), biblioteca-repeticoes (146), textos-planilha (168), sincronia-fichas (27), ordem-manual (65), os dos outros sistemas e os dois cursos com exercício de criação. A bateria completa **não** foi repetida.

**Leituras e gravações na planilha**, antes → depois (`--custo`): criar, 8 e 3 num pedido só → iguais; repetir pelo botão, 5 e 3 → 1 e 0; repetir sem o cache, 12 e 3 → 7 e 0; salvar um goblin, 6 e 2 (4 e 2 no seguinte) → iguais. A mais, e só depois de uma resposta perdida: uma leitura da foto, se havia foto, e uma do goblin recuperado, para o nome.

**Limitações**
- Se a ficha criada for excluída antes de repetir, a repetição cria outra.
- Fichas já duplicadas ficam como estão. Escolhas já apagadas não voltam.
- Uma escolha indisponível mostra a chave guardada, porque o nome não está na ficha.
- Com o `Goblins.gs` antigo no ar, uma ação da mesa ainda apaga essas escolhas. Uma página aberta desde antes cria do jeito antigo até ser atualizada.
- Nada disto foi visto no Google de verdade: a trava, o cache e a demora de lá são simulados.

**Como testar**: reiniciar o servidor de testes (`Goblins.gs` mudou). Em Personagens → Adicionar personagem → Universal, preencher um nome descartável, desligar a rede do navegador (F12 → Rede → Offline), tocar “Criar registro” e esperar o aviso na janela. Religar e tocar de novo: entra uma ficha só. Para ver a pergunta, mudar o nome antes de tocar de novo.

**Backend (Apps Script)**: `Goblins.gs`. Sem `setupRama()` por causa desta rodada.

### Foto da criação e técnica concedida sem definição (25/12/2026)

Dois defeitos achados numa investigação do código: a foto de uma criação, reenviada, desfazia o que outra tela tinha decidido depois; e o item 26. Reproduzidos antes, com e sem o serviço avançado simulado.

**Causas**
- **Foto**: `salvar_foto` gravava sempre, e “Tentar de novo” mandava direto. Só uma ficha recuperada perguntava antes se havia foto, e essa pergunta não via uma foto já retirada nem a que entrasse entre a pergunta e a gravação. Com outra conta no navegador, o envio também saía.
- **Técnica**: `normalizar` só mantinha a referência se a definição estivesse carregada. A biblioteca chega depois da ficha, e o servidor nem a tem: salvar qualquer campo, importar ou uma ação da mesa apagava as outras.

**O que mudou**
- **Foto** (`backend/Codigo.gs`, `js/api.js`, `js/ui.js`): o envio da criação leva `soSeNaoHouver`, e o servidor confere e grava sob a mesma trava. Só entra onde ninguém decidiu nada ainda; tirar a foto também é uma decisão. Sem coluna nova: a foto que nasce com a ficha guarda a data de criação da ficha, e toda escolha depois dela recebe uma data posterior.
  Assim, a repetição da própria foto é reconhecida sem gravar, e nenhuma imagem é lida para comparar. Se a foto já é outra, ou foi retirada, volta `foto_mudou`, e a janela diz que a ficha existe, que a foto ficou como está na outra tela e que dá para trocá-la na ficha. Trocar e tirar pela ficha não mudou.
- **Técnica** (`js/goblins/regras.js`, copiado para `backend/Goblins.gs`; `ficha-goblins.js`): a referência fica, na ordem, com o uso do dia e o limite de 12 de sempre. Sem definição, não entra em conta nenhuma nem pode ser usada; a seção “Técnicas concedidas pela mesa” a mostra como indisponível, com o código e o botão de tirar no modo Edição.
  Se a definição volta (mesma chave, nunca pelo nome), ela vale de novo sem outra concessão, e o uso gasto continua gasto. Conceder a 13ª agora avisa; antes, ela sumia calada.

**Verificado**
- `testes/executar-criacao.js` (163, 21 novas) e `testes/executar-homebrew-goblins.js` (71, 18 novas; a expectativa antiga de a técnica sumir mudou), com e sem `--servico-avancado`, pelo que ficou na planilha. No código de antes falhavam 10 e 13 (duas destas por um método que faltava no teste).
- Também: backend (2784), goblins (275), importacao (132, com e sem o serviço), leituras-simultaneas (79), exportar (108), frontend (249), tema (353), avisos-pilha (47). A bateria completa **não** foi repetida.
- No navegador, Legacy e Modern20, a 390 e 1280 px: a janela da foto e a seção das técnicas, com a foto e a ficha relidas do servidor simulado. Sem erro no console nem rolagem lateral.

**Leituras e gravações na planilha**, antes → depois (`--custo`): criar sem foto, 8 e 3 → igual; com foto, 11 e 4 → igual; trocar ou tirar a foto pela ficha, 3 e 1 → igual; repetir uma foto que já tinha entrado, 3 e 1 → 4 e 0; repetir depois de outra tela trocar, 3 e 1 → 4 e 0; recuperar a criação e subir a foto, 5 e 1 → 4 e 1, com um pedido a menos (`ler_foto`); salvar um goblin, 6 e 2 → igual.

**Limitações**
- As duas correções dependem do backend novo. Com o antigo no ar, `soSeNaoHouver` é ignorado e a foto passa por cima; por isso ele vem antes do site, como sempre. Uma página aberta desde antes também age do jeito antigo até ser atualizada.
- Uma foto gravada pelo backend antigo e repetida logo depois da troca de versão aparece como “mudou em outra tela”: nada se perde, só o aviso é impreciso.
- Fotos já sobrescritas e técnicas já apagadas não voltam.
- Nada disto foi visto no Google de verdade: a trava e a demora de lá são simuladas.

**Como testar**: reiniciar o servidor de testes (`Codigo.gs` e `Goblins.gs` mudaram). Com um personagem descartável: em Personagens → Adicionar personagem → Universal, escolher uma foto, abrir o Console (F12) e colar a linha abaixo, que faz falhar só o envio da foto naquela página. Criar, esperar “a imagem não subiu” e, em outra aba, pôr outra foto nessa ficha. Colar `window.fetch = f0` e tocar “Tentar de novo”: fica a da outra aba, e a janela diz.

```js
window.f0 = window.fetch; window.fetch = (u, o) => /"salvar_foto"/.test(o && o.body) ? Promise.reject(new TypeError("x")) : f0(u, o)
```

### Campanhas: histórico limpo, encerrar o combate certo e Desejo Obscuro (25/12/2026)

Os itens 16, 17 e 18. Reproduzidos antes de mexer, com testes que falhavam no código anterior.

**Causas**
- **16**: depois de uma limpeza, só o cache (30 minutos) lembrava que a rolagem já tinha entrado. Sem ele, a repetição era gravada como nova.
- **17**: “Encerrar” não dizia qual. Reproduzido em BRUTAL e Ordem II (também em “Escapar” e “Nova cena”); em Goblins, só quando a página relia o Covil com a pergunta aberta. **Tormenta20 e Hora de Aventura já estavam protegidos** (toda gravação leva a versão vista): nada mudou neles, só ganharam testes.
- **18**: a marca na ficha vinha depois da mesa, e uma falha era engolida. A repetição respondia “feito” sem olhar a ficha.

**O que mudou**
- **Histórico** (`Campanhas.gs`, `Codigo.gs`; `js/historico.js`, `js/api.js`, `js/rede.js`): limpar grava antes, na campanha, a hora da limpeza (uma só, substituída a cada vez). Cada rolagem leva a última hora do servidor que a página conhecia. Se o histórico foi limpo depois, o servidor recusa, sem cache.
  A que **pode ter entrado** (resposta perdida) sai da fila, com aviso, e a seguinte segue. A que **com certeza não chegou** (feita sem conexão, ou recusada por servidor ocupado) entra depois da limpeza, como sempre entrou.
- **Encerrar**: o Encontro e o combate de Ordem II ganharam um id próprio, conferido na trava. Já é outro: nada é gravado, a tela se atualiza e diz para conferir. Um combate aberto antes desta versão não tem id e também é reconhecido. Em Goblins, a pergunta aberta sobre um Covil que mudou é recusada na tela; o servidor já conferia a versão. Os fins automáticos não mudaram.
- **Desejo** (`Brutal.gs`; `brutal-comum.js`, `campanha-brutal.js`): o que falta se vê nas próprias abas (revelado na mesa, ainda não no resumo da ficha), sem registro novo. Repetir, fazer outra ação ou só abrir o Thriller completa. Entra só a marca: PT nenhum, e o que mudou na ficha fica. Enquanto falta, a tela diz, só a quem conduz a ficha.

**Verificado**
- Novo: `testes/executar-campanha-desfechos.js` (121: histórico 23, encerrar 67, desejo 31), com e sem `--servico-avancado`. No código anterior, 50 falhavam. A cada escrita interrompida, o resultado foi conferido no que ficou na planilha.
- Com e sem o serviço: campanha-filas (157), -mesas (370), -simultaneas (137), -avisos (174), -exclusao (74), leituras-simultaneas (79). Sem: backend (2784), frontend (249), brutal (122), ordem2 (171) e ordem2-unificada, goblins, tormenta20 (114), hda e hda-acoes, sincronia-fichas, tutorial-brutal (87), homebrew-brutal, ajuda, textos-planilha (168), avisos-pilha (47). A bateria completa **não** foi repetida.
- `testes/lote-backend.js`: a comparação com e sem o serviço passou a ignorar `hora`, que é de cada resposta.
- No navegador, Legacy e Modern20, a 390 e 1280 px, com duas telas da mesma conta: histórico, Encontro e aviso do Desejo. Sem erro no console nem rolagem lateral. O layout não mudou.

**Leituras e gravações na planilha**, antes → depois (`--custo`): registrar uma rolagem, 5 e 1 → igual; repetir sem cache, 12 e 0 → igual; limpar 31 rolagens, 5 e 1 → 5 e 2 (a hora da limpeza); ler a mesa de BRUTAL, 16 e 0 → igual; ação comum, 9 e 1 → igual; revelar o Desejo, 14 e 3 → igual. Só na recuperação: ler completando a ficha, 16 e 0 → 28 e 2, uma vez.
Nenhum pedido novo no uso normal. A primeira rolagem de uma página que ainda não soube de uma limpeza pode custar um pedido a mais.

**Limitações**
- O backend vem antes do site. Uma página aberta desde antes não manda `visto`, `de` nem `combate`, e age do jeito antigo até ser atualizada.
- Quando não dá para saber se a rolagem tinha entrado, ela não volta: pode se perder uma que nunca chegou. O aviso diz isso.
- A ficha que sai da campanha com a marca faltando: corrigido na seção seguinte. A data de revelação é a da recuperação. Enquanto a ficha continuar ilegível, cada leitura da mesa tenta de novo, com a trava.
- A ordem entre rolar e limpar depende do relógio dos servidores do Google. Trava, relógio e quedas foram só simulados.

**Como testar**: reiniciar o servidor de testes (há `.gs` novos). Usar uma campanha de BRUTAL descartável e uma ficha descartável.
1. Encontro: iniciar um, tocar “Encerrar o Encontro” e deixar a pergunta aberta. Em outra aba, encerrar e iniciar outro. Confirmar na primeira: o novo continua, e a tela avisa.
2. Histórico: na aba Rolagens, colar no Console a linha abaixo e rolar uma vez. Em outra aba, limpar o histórico. Na primeira, colar `window.fetch = f0` e esperar: a rolagem não volta. Rolar de novo: a nova entra.
3. Desejo: revelar pela ficha. Os PT entram uma vez, e outro Thriller com a mesma ficha já o mostra revelado. A interrupção no meio só se provoca nos testes automáticos.

```js
window.f0 = window.fetch; window.fetch = (u, o) => /"registrar_rolagem"/.test(o && o.body) ? f0(u, o).then(() => { throw new TypeError("x") }) : f0(u, o)
```

### Campanhas: Desejo Obscuro ao trocar de Thriller e limpeza no mesmo instante (25/12/2026)

Refinamento dos itens 16 e 18. Dois cenários que uma revisão independente achou, reproduzidos antes de mexer, com e sem o serviço avançado simulado.

**Causas**
- **Desejo**: o que faltava gravar só era procurado na campanha em que a ficha está. Se ela saía antes, ninguém mais olhava a mesa antiga, e o Desejo voltava a ficar livre, com outros 3 PT. Acontecia por todas as saídas: transferir, tirar da campanha, trocar pela própria ficha, tirar o dono dos participantes, excluir a campanha e excluir a conta da Diretora no console.
- **Histórico**: a limpeza anotava a hora dela, e a comparação era estrita. Com a hora igual à que a página conhecia, a rolagem apagada passava por posterior. Também não havia limite para uma rolagem nova que encontrasse uma limpeza a cada envio.

**O que mudou**
- **Desejo** (`Brutal.gs`, `Campanhas.gs`, `Codigo.gs`, `Admin.gs`): a ficha só deixa a campanha com a marca. Ao transferir ou tirar, a marca e o vínculo novo entram na mesma gravação. Ao trocar pela ficha, o servidor grava a marca e devolve um conflito: a página junta as duas mudanças sozinha e reenvia. Ao tirar o dono ou excluir, as marcas entram antes de tudo.
  Se a ficha ou a mesa não se deixa ler, nada sai: `marca_pendente`, com o nome da ficha. Vale a mesa guardada, mesmo que a campanha já seja de outro sistema. Quem pode fazer cada coisa não mudou.
- **Histórico** (`Campanhas.gs`, `js/historico.js`): a limpeza fica sempre um milissegundo à frente do relógio e da anterior, então não há empate; a comparação continua estrita. A página guarda a última limpeza de que soube, por campanha, e uma rolagem nova vai de novo no máximo 3 vezes por causa de limpezas.

**Verificado**
- `testes/executar-campanha-desfechos.js`: 198 (histórico 36, encerrar 67, desejo 95), com e sem `--servico-avancado` nas partes histórico e desejo. No código anterior falhavam 7 do histórico e 55 do desejo. Cada saída foi interrompida em cada escrita e repetida, e conferida pelo que ficou na planilha.
- Também passaram, com e sem o serviço: campanha-exclusao (74), -simultaneas (137), -filas (157), conta-exclusao (117), leituras-simultaneas (79). Sem: campanha-avisos (174), backend (2784), brutal (122), frontend (249), admin, sincronia-fichas, edicao-universal. A bateria completa **não** foi repetida, nem o navegador: só entrou uma frase de erro nova.
- Um teste antigo mudou: tirar da campanha com a marca faltando a deixava faltando até a ficha voltar; agora ela entra na saída.

**Leituras e gravações na planilha**, antes → depois (`--custo`): transferir ou tirar ficha de outro sistema, 5 e 4 / 5 e 3 → igual; salvar ficha de outro sistema, 6 e 2 → igual; transferir BRUTAL já marcado, 5 e 4 → igual; BRUTAL que nunca revelou, 5 e 4 → 7 e 4; com pendência, 12 e 4 → 19 e 3, uma vez.
Tirar um participante, 11 e 3 → 12 e 3 (13 em BRUTAL); excluir uma campanha, 30 e 5 → 31 e 5; em BRUTAL, 31 e 6 → 34 e 6; com pendência, 37 e 6 → 46 e 8. Abrir a mesa, agir, revelar, rolar, repetir e limpar: iguais. A ficha ilegível custa o mesmo de antes a cada leitura da mesa.

**Limitações**
- Uma ficha que já saiu da campanha com a marca faltando, antes desta correção, não é descoberta: seria preciso ler todas as mesas.
- Com a ficha (ou a mesa) ilegível e a marca faltando, a campanha não pode ser excluída, nem o dono tirado, até a recuperação ou até o dono excluir a ficha.
- Relógios de servidores diferentes do Google podem discordar por mais de um milissegundo; não foi visto lá.

**Como testar**: reiniciar o servidor de testes (há `.gs` novos). Com uma ficha descartável de BRUTAL e duas campanhas: revelar o Desejo na primeira, transferir a ficha para a segunda em “Adicionar personagem” e conferir que ele aparece como já revelado. A interrupção no meio e o relógio parado só existem nos testes automáticos.

### Foto trocada em outra tela e cópia de BRUTAL com o Desejo pendente (26/12/2026)

Os itens 27 e 28. Reproduzidos antes de mexer, com e sem o serviço avançado simulado.

**Causas**
- **27**: `salvar_foto` gravava sempre. Quando o Google devolvia erro ou o prazo acabava, o site mandava de novo sozinho, e “Tentar de novo” fazia o mesmo. Essa repetição não dizia que era a mesma escolha: a foto antiga voltava por cima da que outra tela pôs, ou de uma que tinham tirado.
- **28**: a cópia é feita só do que está na ficha. Com o Desejo revelado na mesa e a marca ainda faltando na ficha, ela nascia com ele livre, e valia outros 3 PT. Acontecia ao duplicar e ao copiar como Leitor ou Editor, dentro e fora da campanha.

**O que mudou**
- **Foto** (`Codigo.gs`, `Dados.gs`; `js/api.js`, `ficha.js`, `ficha-geral.js`, `retratos.js`): cada escolha vai com uma identificação, a versão que a página conhecia e a hora em que foi feita (na hora do servidor, sem usar o relógio do aparelho). A repetição leva as mesmas. Vale a **última escolha**, não o último envio: se outra tela decidiu depois, nada é gravado, a ficha mostra a foto de agora e avisa. Escolher de novo já é outra escolha, e entra.
  A identificação fica na própria data da foto, em algarismos depois dos milésimos: sem coluna, aba ou registro novo, e nenhuma imagem é lida para comparar. `js/rede.js` não mudou.
- **Cópia** (`Brutal.gs`, `Codigo.gs`): só numa ficha de BRUTAL com campanha e ainda sem a marca, o servidor consulta a mesa e grava a cópia já com ela. A original não é alterada, e nada da mesa vai para quem copia. Se a mesa não se deixa ler, nada é criado, e a pessoa é avisada (`copia_sem_conferir`).
- **Achado no caminho**: com a identificação na data, o JavaScript a lia até 1 segundo no futuro quando os milésimos começavam por zero (uma foto em dez). Só existiu durante esta correção; a leitura (`instanteDe`) agora corta a identificação antes, e há teste.

**Verificado**
- Novo: `testes/executar-foto.js` (141), com e sem `--servico-avancado`. `testes/executar-campanha-desfechos.js` foi a 247, com as cópias. No código anterior falhavam 61 de 100 da foto e 25 das cópias.
- Também passaram, com e sem o serviço: criacao (163), conta-exclusao (117), leituras-simultaneas (79), campanha-filas (157), campanha-simultaneas (137), importacao (132), textos-planilha (168/176). Sem: backend (2784), frontend (249), brutal (122), edicao-universal (182), biblioteca-repeticoes (146), sincronia-fichas (27). A bateria completa **não** foi repetida.
- `executar-leituras-simultaneas.js` passou a ignorar `hora`, que é de cada resposta e agora vem também nas de imagem.
- No navegador, Legacy e Modern20, a 390 e 1280 px, com duas telas da dona e a editora: foto e cópia, pela ficha e pela lista. Sem erro no console nem rolagem lateral.

**Leituras e gravações na planilha**, antes → depois (`--custo`): primeira foto, 2 e 1 → 1 e 1; trocar ou tirar, 3 e 1 → igual, com menos células lidas (41 → 30); repetir o que já entrou, 3 e 1 → 3 e 0; repetir o que foi superado, 3 e 1 (gravava errado) → 6 e 0, com um pedido a mais, para mostrar a foto de agora; ficha com foto, 11 e 4 → 10 e 4.
Copiar ou duplicar ficha de outro sistema, BRUTAL sem campanha ou já marcado: igual. BRUTAL com o Desejo livre: duplicar, 17 e 3 → 19 e 3; copiar, 16 e 3 → 18 e 3; com a marca pendente, 24 → 27 e 21 → 24 leituras. Nenhum pedido novo.

**Limitações**
- O backend vem antes do site. Uma página aberta desde antes não manda a identificação, e age do jeito antigo até ser atualizada.
- Uma página que ainda não ouviu a hora do servidor nem leu a foto tem a primeira escolha recusada uma vez, com a foto de agora na tela.
- A ordem entre duas escolhas depende do relógio dos servidores do Google e erra para o lado de recusar e avisar, na demora de uma resposta. Trava, relógio e quedas foram só simulados.
- Cópias que já nasceram com o Desejo livre, antes desta correção, não são descobertas.

**Como testar**: reiniciar o servidor de testes (há `.gs` novos). Usar uma ficha descartável com dois retratos na biblioteca.
1. Abrir a ficha em duas abas. Na primeira, colar no Console a linha abaixo e escolher o retrato 1 para Normal. Antes de 20 segundos, na segunda aba, escolher o retrato 2. A primeira avisa que a foto das listas já é outra, e em Personagens fica o 2.
2. BRUTAL: com uma campanha e uma ficha descartáveis, revelar o Desejo e duplicar a ficha: a cópia aparece com ele já revelado. A interrupção no meio só existe nos testes automáticos.

```js
window.f0 = window.fetch; window.fetch = (u, o) => /"salvar_foto"/.test(o && o.body) && !window.foi ? (window.foi = 1, f0(u, o).then(() => new Promise((r) => setTimeout(() => r(new Response("<html>", { status: 502 })), 20000)))) : f0(u, o)
```

### Campanha que ficou parada: marcas criadas de novo (26/12/2026)

Primeira etapa do plano do diagnóstico de desempenho, a única autorizada («Só as marcas»). As outras do plano **não** foram feitas.

**Causa:** a campanha aberta pergunta o que mudou por marcas no cache, que duram no máximo seis horas. Sem elas, cada página relia todas as partes a cada minuto, até alguém gravar cada parte.

**O que mudou** (só `backend/Campanhas.gs`): a primeira pergunta de quem é da mesa cria as marcas que faltam. Cada página relê essas partes uma vez, e daí em diante só o que mudar.
- Um id qualquer não enche o cache: só cria quem alcança a campanha. (Desde a rodada das marcas antigas, também quem só assiste, e só as duas que recebe.)
- Vale o que o cache devolve depois de gravar. Se ele não guarda, não aceita gravar ou não se deixa ler, continua o valor que muda a cada minuto.
- `ler_campanha` não cria: uma marca criada depois de ler os dados esconderia o que entrasse no meio.

**Verificado**
- Novo: `testes/executar-campanha-marcas.js` (36), com e sem `--servico-avancado`: marca perdida no meio, duas pessoas criando juntas, rolagem gravada nos dois instantes possíveis, cache sem ler, sem gravar e sem guardar, quem pode criar e a página de verdade. No código anterior, 13 de 35 falhavam.
- Também passaram: `executar.js` (4529), backend (2785), sincronia-fichas (27), admin (37), conta-exclusao (117), leituras-simultaneas (79); com e sem o serviço, campanha-exclusao (74), simultaneas (137), avisos (174), mesas (370), filas (157) e desfechos (247). Não foi aberto no navegador: nenhum arquivo do site mudou.
- Em `executar-backend.js`, a verificação que apagava o cache e esperava a reserva passou a esperar as marcas criadas, e a da reserva usa um cache que não guarda.

**Medido no simulador** (pedidos / leituras, cinco pessoas, começando sem marcas): 10 minutos sem ninguém mexer, 525 / 1.123 → 375 / 68; sessão de 4 h, 6.994 / 24.438 → 5.700 / 14.268; movimentada, 16.361 / 62.585 → 14.260 / 45.622. Tabela em [PERFORMANCE](PERFORMANCE.md).

**Limitações**
- Trocar o nome de exibição ou a foto da conta não troca marca. Numa campanha sem marcas, isso aparecia em Participantes em até um minuto, por acaso; agora aparece ao recarregar ou na próxima mudança da campanha, como já era nas outras.
- O ganho real depende de quanto o Google mantém as marcas, o que só se vê em produção.

**Como testar**: reiniciar o servidor de testes. Entrar como mestre e, noutro navegador, como jogadora da mesma campanha. No F12 → Rede da mestre, deixar a página parada três minutos: depois da primeira pergunta, só aparecem as perguntas periódicas. Uma rolagem da jogadora tem de chegar à mestre em até uns 25 segundos.

### Campanha aberta: buscas numa requisição só (26/12/2026)

Segunda etapa do plano do diagnóstico de desempenho. As outras (rolagens buscadas duas vezes, sincronização incremental, regras do combate) **não** foram feitas.

**Causa:** um PV que muda troca as marcas de `personagens` e de `combates`. Com o Combate aberto, cada página fazia uma requisição para cada, e o servidor lia as mesmas fichas nas duas (os resumos, a maior parte do peso).

**O que mudou**
- **Site**: as buscas que uma mesma resposta da sincronização pede (mesa, combates, documentos, rolagens) saem num `lote` (`RAMAApi.juntas`, `js/api.js`), sem esperar nada para se juntar. Uma busca só vai como antes. Um servidor sem o lote recebe tudo separado.
- **Fora do lote**, como antes: `ler_campanha`, que vai primeiro porque decide se ainda há acesso, e as leituras das mesas dos sistemas (`ler_brutal` e outras podem completar uma gravação). Nenhuma gravação entra.
- **Servidor**: dentro da mesma execução, os resumos das fichas são montados uma vez (`projecoesDosPersonagens`, `Campanhas.gs`). O filtro de permissão continua em cada ação, e nada disso vai para o cache. Com o serviço avançado, os combates entram na leitura antecipada do lote só quando ela já ia acontecer (`Codigo.gs`), para não gastar mais chamadas dele.
- **O que se perdia e deixou de se perder**: uma busca que falhava só voltava na mudança seguinte; agora volta sozinha nas perguntas de sempre, cada vez mais espaçada (até 1 minuto), sem perguntas a mais (`js/sincronia.js`). Uma resposta atrasada da mesa não passa por cima da mais nova, e uma mudança que chega com a lista dos combates a caminho pede outra.

**Medido no simulador, com a página de verdade** (antes → depois):

| cenário (5 pessoas) | requisições | leituras da planilha | lido da planilha | ao navegador |
|---|---|---|---|---|
| 10 min, ninguém mexe | 376 → 376 | 68 → 68 | 0,1 MB, igual | 0,3 MB, igual |
| 10 min, 20 rolagens | 496 → 496 | 691 → 691 | 1,6 MB, igual | 0,6 MB, igual |
| 10 min, aba Rolagens, 20 rolagens | 370 → 270 (−27%) | 1.169 → 789 (−33%) | 3,2 → 2,4 MB | 1,2 MB, igual |
| 10 min, combate | 1.193 → 909 (−24%) | 5.867 → 4.621 (−21%) | 57,3 → 41,3 MB | 6,2 → 6,3 MB |
| sessão de 4 h | 5.815 → 5.302 (−9%) | 15.027 → 12.735 (−15%) | 133,3 → 102,9 MB | 22,1 MB, igual |
| sessão de 4 h, intensa | 14.997 → 12.793 (−15%) | 50.579 → 40.691 (−20%) | 475,3 → 346,9 MB | 63,3 → 63,5 MB |
| combate, com o serviço avançado | 1.195 → 909 (−24%) | 4.615 → 3.368 (−27%) | 57,7 → 41,8 MB | 6,2 MB, igual |
| 4 h, com o serviço avançado | 5.815 → 5.302 (−9%) | 11.388 → 9.096 (−20%) | 133,9 → 103,5 MB | 22,1 MB, igual |
| 4 h intensa, com o serviço avançado | 14.997 → 12.793 (−15%) | 38.817 → 28.929 (−25%) | 477,1 → 348,7 MB | 63,3 → 63,5 MB |

O total de operações, as gravações, o que acontece com a trava presa e as chamadas ao serviço avançado ficaram iguais em todos.

**Verificado**
- Novo: `testes/executar-campanha-lote.js` (57; 56 com `--servico-avancado`), critérios A a N do pedido. No código anterior, 18 de 55 falhavam.
- Também passaram: `executar.js` (4529), backend (2785), frontend (249), coordenacao (19), sincronia-fichas (27), movimento (59), avisos-pilha (47), homebrew-goblins (71), hda (366), hda-telas (170), mesa-regras (107), textos-planilha (168); com e sem o serviço, campanha-marcas (36), exclusao (74), simultaneas (137), avisos (174), mesas (370), filas (157), desfechos (247), leituras-simultaneas (79), conta-exclusao (117), foto (141) e criacao (163).
- No navegador (servidor próprio, dados na memória), mestre e jogadora no mesmo combate: turno e rolagem chegaram numa requisição, PV mudado na ficha em outra; o que é só do mestre não aparece nas respostas da jogadora; sem erro no console.
- `testes/biblioteca-cliente.js` e `campanha-pagina.js`: o que se arma para uma ação vale também quando ela vai num lote.

**Instrumentos guardados** em `testes/desempenho/` (`cenarios.js`, `sessao.js`, `operacoes.js`, `comum.js`, `metro.js`), com [LEIA-ME](../testes/desempenho/LEIA-ME.md). O padrão mede o site de verdade; `--modelo` e `--ideias` são projeção, e a saída diz.

**Limitações**
- Com uma parte só mudada (rolagens fora de combate) não há o que juntar: nada muda.
- Tempo de resposta, fila e cotas dependem do Google; o simulador só conta.

**Backend:** colar de novo `Campanhas.gs` e `Codigo.gs` (já estão na lista abaixo). Esta mudança não precisa de `setupRama()`; a entrega, sim. Site novo com servidor antigo, e o contrário, funcionam.

**Como testar**: reiniciar o servidor de testes. Mestre num navegador e jogadora noutro, os dois na aba Combate da mesma campanha, com um combate liberado para ela. No F12 → Rede de um deles, mudar o PV de um personagem do combate pelo outro: depois da pergunta de sempre sai **uma** requisição (`lote`, com `listar_personagens_campanha` e `listar_combates`), e o número muda nas duas telas em até uns 10 segundos. Deixar parado um minuto: só as perguntas.

### Campanha aberta: a busca que falha volta, na página e nas mesas (26/12/2026)

Corrige o item 29 e um defeito da recuperação criada na mudança anterior.

**Causas**
- **Resposta atrasada**: qualquer resposta boa limpava a pendência, mesmo a de uma busca começada antes da mudança. O PV 30 que chegava depois de a busca do 9 falhar encerrava a recuperação, e a página ficava no 30.
- **Mesas dos sistemas**: a sincronização dava a marca nova por vista antes de a mesa ler. Se a leitura caía, ou se a mesa estava ocupada com uma ação, nada voltava a pedir. As **onze** estavam assim.
- **Achado ao reproduzir, no mesmo mecanismo**: se a primeira carga da lista de personagens falhava, a página pedia de novo sem parar (mais de 1.000 pedidos seguidos no simulador). Agora mostra a falha e se recupera pelas perguntas de sempre.

**O que mudou** (só no site)
- `js/sincronia.js`: cada busca tem o nome de quem a pediu (`rolagens:aba`, `rolagens:recebidas`, `goblins:mesa`, `personagens:fichas`…) e um número de ordem de **início**. Só o sucesso de uma busca começada depois da falha a encerra; falha velha não reabre o que já veio; o sucesso de um não esconde a falha do outro. Quem falhou entra numa pergunta seguinte, com espera que dobra até 1 minuto. Mesa ocupada tenta na pergunta seguinte. Não há pergunta nem relógio novo.
- `js/paginas/campanha.js` e `campanha-combate.js`: usam isso em personagens, combates, documentos, rolagens, na ficha aberta ao lado do combate e na mesa aberta. A mesa que não está à vista não é lida, e o que faltava dela é esquecido (ao abrir, ela lê).
- As onze mesas dizem se a leitura veio, falhou ou não saiu. As fichas que acompanham a mesa (BRUTAL, Ordem II, Hora de Aventura) usam o mesmo mecanismo.
- `js/api.js` e `js/util.js`: dentro de `juntas`, uma busca nunca reaproveita outra que já estava no ar; duas leituras de mesa com a mesma revisão ficam na ordem em que foram pedidas; leitura de campanha que estava no ar quando outra conta entrou neste navegador é descartada.

| mesa | falha temporária | ocupada | nova mudança com a leitura no ar | agora |
|---|---|---|---|---|
| Hexatombe, Hacking, Perigos, Viagens, Oblívio, Vampiro, Goblins, BRUTAL, Tormenta20, Ordem II, Hora de Aventura | não voltava, nas onze | não voltava, nas onze | perdia, nas onze | se recupera nos três casos, nas onze |

Tudo da tabela foi **executado** no simulador, antes e depois; no navegador, só Malditos Goblins.

**Custo** (5 pessoas, 10 min, mesmos comandos antes e depois; requisições / leituras)

| cenário | antes | depois |
|---|---|---|
| parada | 376 / 68 | igual |
| 20 rolagens | 496 / 691 | igual |
| aba Rolagens, 20 rolagens | 270 / 789 | igual |
| mestre no Combate, jogadores nas fichas | 136 / 520 | igual |
| combate | 909 / 4.621 | igual |
| um PV muda, sem falha | 382 / 118 | igual |
| … e a busca falha uma vez para cada pessoa | 387 / 162 | igual |
| … e a busca falha por 4 min | 411 / 383 | igual |

- Uma falha isolada custa uma busca a mais por pessoa. Em 4 minutos de falha, 6 a mais por pessoa, espaçadas; depois de voltar, nenhuma. O caso simples de falha na lista já se recuperava antes; por isso as últimas linhas não mudam.
- Mesas: antes, nenhuma nova tentativa, e a tela ficava velha. Agora uma leitura a mais numa falha isolada, e 5 em 4 minutos de falha.
- As sessões de 4 h não foram repetidas: o caminho normal ficou idêntico, linha a linha, em todos os cenários de 10 minutos.

**Verificado**
- `testes/executar-campanha-lote.js` ganhou os critérios A a T (`--parte=recuperacao`, 92, com e sem o serviço avançado); no código anterior, 61 deles falham. `--parte=lote` continua com 57 (56 com o serviço).
- `executar-sincronia-fichas.js` (38): entraram a espera progressiva, a mudança com a leitura no ar e a ficha em edição. O caso “tenta de novo” passou a adiantar o relógio, porque agora há espera.
- Também passaram: `executar.js` (4529), backend (2785), frontend (249), coordenacao (19), avisos-pilha (47), homebrew-goblins (71), hda (366), hda-telas (170), hda-acoes (150), mesa-regras (107), movimento (59), tutorial-brutal (87), apresentacao-rolagens (46), ajuda (112), edicao-universal (182), campanha-exclusao (74), simultaneas (137), filas (157), desfechos (247), leituras-simultaneas (79), criacao (163), foto (141), conta-exclusao (117); com e sem o serviço, campanha-mesas (370), marcas (36) e avisos (174).
- No navegador (servidor próprio, dados na memória): em Personagens, a busca do 6 falhou com a do 30 ainda no ar, o 30 chegou depois, e a página foi ao 6 sozinha 7 s depois, com uma busca a mais. No Covil, com a leitura cortada duas vezes, o dia novo apareceu sozinho e as leituras pararam. Sem erro no console.

**Limitações**
- A recuperação aproveita as perguntas de sempre: numa mesa de sistema (uma a cada 20 s), a primeira nova tentativa vem em uns 20 s; depois de falha longa, em até um minuto e pouco.
- Um pedido preso por mais de 20 s já era repetido pela camada de rede. Se essa repetição trouxer o dado novo, ainda sai uma busca de confirmação.
- Nada foi conferido no Google de verdade.

**Backend:** nenhum `.gs` mudou, e esta mudança não pede `setupRama()` (a entrega, sim, pela lista abaixo). Publicar só o site basta para ela.

**Como testar** (não precisa reiniciar o servidor; atualizar a página basta): entrar como mestre, abrir uma campanha de Malditos Goblins na aba Covil e, noutro navegador, a mesma campanha com outra conta que possa mexer no Covil. No primeiro, F12 → Rede → marcar **Offline**; mudar algo no segundo; esperar meio minuto e desmarcar. (Offline corta também a pergunta; o corte só da leitura está coberto pelos testes.) A mudança aparece sozinha em até um minuto e pouco, sem ninguém mexer de novo. Parado depois disso, só a pergunta de sempre.

### Campanha aberta: as mesas acompanham as fichas, com qualquer aba aberta antes (26/12/2026)

Corrige os itens 31 e 32.

**Causas**
- **31**: em `aoMudarNaMesa` (`js/paginas/campanha.js`), avisar a mesa aberta de que uma ficha mudou dependia de a lista geral de personagens já estar carregada. Goblins, BRUTAL, Tormenta20 e Ordem II não a carregam (leem as fichas na própria leitura); quem abria direto nunca era avisado.
- **Mesa de Ooo**: ela pede a lista só para os rostos, e por isso funcionava. Se essa busca falhava, a lista continuava vazia, `mem.buscouRostos` impedia outro pedido, e caía no mesmo defeito.
- **32**: a Crônica guardava os personagens da última `ler_vampiro` e só olhava a lista da campanha se eles fossem **zero**. A lista nova chegava, a tela era redesenhada, e com os nomes velhos.

**O que mudou** (só no site)
- `js/paginas/campanha.js`: avisar a mesa e atualizar a lista são duas decisões. As cinco que ouvem “fichas” leem uma vez quando a mesa, as fichas ou as duas mudam, sem buscar a lista. A lista que falhou volta se a aba aberta a usa, e a chegada dela não reconstrói a mesa.
- `js/vampiro/telas/campanha-vampiro.js`: a lista da campanha, que já vinha, passa a valer para os PCs (id e nome é tudo o que a projeção de Vampiro traz), sem outra leitura da crônica. Vazia é resposta. Uma `ler_vampiro` pedida antes da lista não traz de volta quem saiu. Uma ficha ilegível no momento continua onde estava. Para o **jogador**, a crônica é lida de novo só quando muda quais fichas são dele: favores e memoriams visíveis dependem disso, e quem decide é o servidor.
- `js/util.js`, **quem recebe a ação** (`U.campoDeAlvo`, `U.alvoDe`): o seletor continua em quem estava, pelo id. Se essa ficha saiu, mostra “Escolha (Alice saiu)” e a ação é recusada até a pessoa escolher. As caixas de cada pessoa seguem o id, não o nome. Onde todos nascem marcados, quem chega depois de a pessoa ter mexido na lista entra desmarcado.
- Isso vale na Crônica (Máculas, dano, Checagem, Diablerie, XP, Coterie, Relações, Favores, Memoriam, conflito, encerrar a sessão) e nos controles iguais das outras: Negociador (Goblins), Quem (perigo, Tormenta20), Alvo, Vítima e Quem testa (BRUTAL), Pedir teste, Iniciar combate, Para quem e Aceitar uma resposta (Ordem II).
- Nada do que a crônica guarda é apagado: relações, favores e memoriams de quem saiu ficam, com “—” no nome, como já era ao reabrir.

**No servidor** (sem mudança): dano, Máculas e Diablerie numa ficha que saiu com o pedido a caminho são recusados inteiros; XP e Checagem pulam quem saiu e respondem “ok”. A tela agora diz quando alguém ficou de fora.

| sistema, aberto direto | nome ou valor da ficha muda: antes | agora |
|---|---|---|
| Goblins, BRUTAL, Tormenta20, Ordem II | não aparecia | aparece, com uma leitura da mesa e nenhuma da lista |
| Hora de Aventura | aparecia; se a primeira lista falhasse, nunca mais | aparece nos dois casos; os rostos voltam sozinhos |
| Vampiro | entrar, sair, trocar e mudar de nome não apareciam (só o primeiro PC) | aparecem, sem leitura a mais para o Narrador |

**Custo** (5 pessoas; requisições / leituras em 3 minutos depois de uma ficha mudar, mesa aberta direto)

| mesa | antes | agora | o que é a diferença |
|---|---|---|---|
| Goblins e Ordem II | 45 / 18 | 50 / 57 | 5 leituras da mesa que faltavam, uma por tela |
| BRUTAL | 44 / 16 | 49 / 55 | igual |
| Tormenta20 | 46 / 16 | 51 / 55 | igual |
| Hora de Aventura | 54 / 124 | 54 / 124 | nada |
| Vampiro | 51 / 45 | 51 / 45 | nada |

- Vindo de Personagens (56 / 85 nos Goblins), parada, e com a mesa e a ficha mudando juntas: igual a antes nas seis. A tabela inteira está em [PERFORMANCE](PERFORMANCE.md).
- Referência, mesmos comandos e ordem: 376/68, 496/691, 270/789, 136/520, 909/4.621, e as três de falha. Idênticas, linha a linha.

**Verificado**
- `testes/executar-campanha-lote.js --parte=fichas` (novo, critérios A a X, com fichas gravadas de verdade): 78, com e sem o serviço avançado. No código anterior, 41 falham.
- Também passaram: as outras duas partes (57 e 92; 56 e 92 com o serviço), mesas (370, com e sem), sincronia-fichas (38), avisos (174), filas (157), desfechos (247), simultaneas (137), marcas (36), exclusao (74), avisos-pilha (47), coordenacao (19), frontend (249), edicao-universal (182), hda-telas (170), tutorial-brutal (87), brutal (122), goblins (275), ordem2 (171), ordem2-unificada (49), ordem2-missoes (140), tormenta20 (114), vampiro (257), homebrew-vampiro (42), `executar.js` (4529).
- O DOM dos testes não tinha `labels`: campos diferentes pareciam o mesmo. Agora tem (`testes/dom-minimo.js`).
- No navegador (servidor próprio, dados na memória), duas contas: Covil aberto direto, com nome mudado e Negociador tirado; Crônica com XP e dano começados, Alice saindo e Bruno sem herdar nada; Legacy e Modern20, computador e celular.

**Limitações**
- Quando a mesa passa por zero personagens, o formulário some e o rascunho dele também.
- O seletor de Tormenta20 e os de Alvo e Vítima de BRUTAL usam a mesma função, mas não têm caso próprio nos testes.
- Uma janela aberta (por exemplo, a de dano de Ordem II) continua com a ficha para a qual foi aberta; se ela saiu, quem recusa é o servidor.
- Nada foi conferido no Google de verdade.

**Backend:** nenhum `.gs` mudou.

**Como testar** (não precisa reiniciar o servidor; atualizar a página basta): com uma conta, abrir uma campanha de Vampiro direto na aba Crônica; com outra, noutro navegador, vincular duas fichas. Na primeira, digitar 4 em Dano → Quanto e deixar um personagem escolhido; na segunda, desvincular esse personagem. Em até uns 20 s o seletor mostra “Escolha (… saiu)”, o 4 continua, e Aplicar só pede a escolha. Nos Goblins: abrir direto o Covil e mudar o nome da ficha na outra conta; o Negociador mostra o nome novo.

### BRUTAL: quem recebe a ação, e quem sai da campanha no meio do Encontro (26/12/2026)

**Causas**
- **ASSUSTAR em quem não foi marcado**: no motor (`js/brutal/mesa.js`), uma lista de alvos vazia valia como “não disse quem”, e virava todas. A janela de iniciar Encontro tinha o mesmo defeito (confirmado): desmarcar todas incluía todas.
- **FERIR em quem saiu**: `foraDaCampanha` só era olhado no elenco. `emEncontro` e `restantesNoEncontro`, de onde saem o Alvo e quase todas as conferências, não olhavam; e nenhuma operação da Diretora conferia o alvo.

**O que mudou**
- **Lista vazia é ninguém.** `alvos` ou `participantes` que não vêm na operação seguem a regra da ação (ASSUSTAR no Encontro continua sem lista, atingindo quem está nele); vazios são recusados antes de qualquer custo. Na tela, ASSUSTAR em Livre, Pedir o teste e Começar o Encontro sem ninguém marcado só avisam, sem requisição.
- **Quem saiu não é alvo nem age**, conferido no servidor dentro da trava, com as fichas que ele já lia. Uma conferência cobre toda operação da Diretora sobre uma Sobrevivente e outra toda ação feita por ela; as que citam uma segunda pessoa (a possuída, Sua Hora Chegou!, Ajudar Alguém, livrar a aliada, Compartilhar Forças, Tomar Jeito) conferem essa também.
- **Nada do que ela tinha muda**: voltando no mesmo Encontro, está como saiu, no lugar dela.

**Quem sai no meio do Encontro**
| Situação | O que acontece |
|---|---|
| É a vez dela | A tela diz que ela saiu; “Passar a vez dela” segue. Nas rodadas seguintes, ninguém espera por ela |
| Um 6 do FERIR espera a decisão | A decisão fica guardada e não para a mesa (`seisAberto`). O dado gasto e a Sequela ficam. Se ela volta, a decisão volta; se o Encontro acaba antes, some com ele, como já era. Se cair outro 6 enquanto isso, vale o novo, e o registro da Diretora diz |
| Um teste dela espera confirmação | A vez passa sem mover dado. Se volta no mesmo Encontro, confirma o que rolou. Se ele já acabou, o teste se conclui e a ação não tem efeito (antes, isso falhava e ela ficava presa) |
| Um teste pedido a várias | Encerra-se quando as que ficaram respondem |
| A possuída em 6 | A vez dela passa, e o marcador fica com ela |
| Alguém a ajudava, com o teste por confirmar | Nenhum dado troca de mãos, e a vez segue |
| É a última | A Diretora encerra o Encontro, ou ele se encerra ao passar a vez ou acabar o turno |

Quando o Encontro acaba sem ela, só o que era dele se desfaz (os dados da Fuga voltam à Pilha, SEGURADA e “escapou” saem), como já era.

**Decidido pela pessoa** (26/12, fica como era): quem saiu ainda conta nos Intentos conferidos no fim. Se ela saiu com uma Ferida, a Diretora ganha +1 PH no fim do Encontro; e, se não tentou escapar no 1º turno, “todas tentaram escapar” (+4 PH) não vale.

**Custo** (5 pessoas; leituras e gravações, todas dentro da trava, menos abrir)
| | antes | agora | com o serviço avançado |
|---|---|---|---|
| Abrir o Thriller (`ler_brutal`) | 7 e 0 | 7 e 0 | 6 e 0 |
| ASSUSTAR com alvos | 8 e 1 | 8 e 1 | 8 e 1 |
| FERIR com alvo válido | 8 e 2 | 8 e 2 | 8 e 2 |
| FERIR em quem saiu | 8 e 2 (valia) | 6 e 0 (recusado) | 6 e 0 |
| Lista vazia, na tela | uma requisição | nenhuma | nenhuma |
| Sair da campanha num Encontro | 7 e 3 | 7 e 3 | 7 e 3 |

Com as cinco páginas abertas, antes e agora são iguais, linha a linha: abrir 29 requisições e 83 leituras; 10 minutos parada 148 e 64; ASSUSTAR 53 e 61; FERIR 51 e 67; uma saindo 51 e 65 (as três últimas em 3 minutos).

**Verificado**
- `testes/executar-brutal-saidas.js` (novo, critérios A a X; confere a linha gravada): 146, com e sem o serviço avançado. No código anterior, 78 de 143 falham.
- Também passaram: brutal (122), homebrew-brutal (33), tutorial-brutal (87), ajuda (112), sincronia-fichas (38), campanha-lote fichas (78) e recuperacao (92), mesas (370), desfechos encerrar (67) e desejo (144), simultaneas (137), as seis últimas também com o serviço; frontend (249) e `executar.js` (4529).
- No navegador (servidor próprio, dados na memória), duas contas: ASSUSTAR sem ninguém e com a página atrasada, janela do Encontro, a vez de quem saiu, Alvo com nome trocado e saída, FERIR em Bruno. Legacy 1280 e 390, Modern20 390 e 1280.

**Limitações**
- A lista da iniciativa mostra quem saiu com o nome que a mesa gravou por último: um nome trocado logo antes de sair pode não aparecer ali.
- As janelas da ficha (Ajudar Alguém, por exemplo) abertas antes da saída ainda mostram quem saiu; quem recusa é o servidor.
- Nada foi conferido no Google de verdade.

**Backend:** `Brutal.gs` (já na lista). Sem `setupRama()` por causa disto: nenhuma aba, coluna ou campo novo.

**Como testar** (reiniciar o servidor de testes; os dados continuam): com a dona, uma campanha de BRUTAL e três Sobreviventes da editora. Em “Quem testa”, deixar só Alice marcada; a editora desvincula Alice; em uns 20 s as outras duas continuam desmarcadas, e ASSUSTAR só avisa. Vincular Alice de novo, começar um Encontro e passar as vezes até o Assassino; escolher Alice em Alvo e desvinculá-la: o campo pede outra escolha, e FERIR só vale depois dela. Repetir desvinculando na vez de Alice: “Passar a vez dela” leva à próxima.

### BRUTAL: as recargas de quem está fora da campanha (26/12/2026)

Corrige o item 33.

**Causa**: `novaSessao` e `recarregar` (`js/brutal/mesa.js`) percorriam `elenco(e)`, que não traz quem saiu. Uma sessão, uma cena Livre ou um Encontro passavam para as outras, e os usos dela continuavam gastos.

**O que mudou**: as duas usam `todas(e)`, as Sobreviventes guardadas naquele Thriller. `elenco(e)` continua igual, e com ele alvos, iniciativa, Intentos e a contagem de intérpretes. Só os usos voltam; o resto dela fica como estava.

| Recarga | Quem usa | Fora da campanha, antes | Agora |
|---|---|---|---|
| Por sessão, em `sessaoUsos` | Item Icônico, Relação Afetiva, Arriscar Tudo, Memória Fotográfica, Carência, Intento da primeira Sequela | não voltava | **corrigido** |
| Início da sessão | Vantagens da mesa | não voltava | **corrigido** |
| Fim de um Encontro | Resiliência, Olé, Tratar Feridas, Compartilhar Forças, Resistir à Dor, Surpreender | não voltava | **corrigido** |
| Início de um Encontro | Cara Lavada, Vantagens da mesa | não voltava | **corrigido** |
| Cena Livre, e “um Encontro ou uma cena Livre” | Choque de Realidade, Vantagens da mesa | não voltava | **corrigido** |
| Planejar Fuga | espera ser usada num Encontro dela | esperava | igual: depende de ela participar |
| Sem restrição | Benefício da Dúvida, Egocêntrica, Até o Fim, Tomar Jeito, Caçar Recursos | não se gasta | igual |
| Desejo Obscuro | uma vez só | continuava revelado | igual |
| Apavoros | da Diretora | voltavam | igual |

**Por que sem participar**: a recarga já valia para quem estava na campanha mas fora da cena ou do Encontro. É o tempo do Thriller, não um prêmio por jogar. PT, dados, Intentos e efeitos pendentes continuam exigindo participar.

**Custo** (leituras e gravações): igual, linha a linha, com e sem o serviço avançado. Nova sessão 8 e 1; abrir o Thriller 7 e 0 (6 com o serviço); desvincular 7 e 3; vincular de novo 5 e 4; Item Icônico ou Relação Afetiva 8 e 1. Nada novo é guardado: a linha fica um pouco menor, sem os usos vencidos.

**Verificado**
- `testes/executar-brutal-saidas.js --parte=rec` (novo, critérios A a L, lendo a linha gravada): 31, com e sem o serviço avançado. No código anterior, 15 falham. O critério M é o resto da suíte: 146, também nos dois modos.
- Também passaram: brutal (122), homebrew-brutal (33), tutorial-brutal (87), desfechos desejo (144), backend (2785), sincronia-fichas (38) e frontend (249).
- A interface não mudou, então nada foi conferido no navegador. Nem no Google de verdade.

**Limitação**: o que já passou não se corrige sozinho. O Thriller não guarda em que sessão cada uso foi feito, então um uso vencido antes da atualização fica gasto até a próxima “Nova sessão” (ou cena Livre, ou Encontro, conforme a recarga). Depois de atualizar, a Diretora não precisa esperar a Sobrevivente voltar para isso.

**Backend:** `Brutal.gs` (já na lista). Sem `setupRama()` por causa disto.

**Como testar** (reiniciar o servidor de testes; os dados continuam): com a editora, usar o Item Icônico de uma Sobrevivente e desvinculá-la. Com a dona, “Nova sessão”. Vincular de novo: o Item Icônico vale mais uma vez. Sem a “Nova sessão” no meio, continua recusado.

### Combate: a imagem de quem está com a vez, sem buscar de novo (26/12/2026)

Corrige a parte das imagens do item 30.

**Causa** (medida, em 10 minutos de combate): dos 84 pedidos, 24 eram a primeira busca e 60 eram repetição, todas porque o guardado da página vencia em 2 minutos (36 da mesma foto, 24 de quem não tem imagem). Nenhuma por reconstrução da tela ou pedido simultâneo. Lendo o código: o servidor lia as fichas atrás de um nome que a página não usa; depois de uma falha, o painel ficava com as iniciais até a vez mudar; e um nome trocado durante a vez não aparecia.

**O que mudou**
- Personagem da mesa: a foto vale pela versão que a lista de personagens já traz, com o mesmo guardado dos cartões. Trocar, pôr ou tirar aparece na atualização seguinte. Sem foto, nada é pedido.
- Criatura do catálogo ou escrita na hora: o combate já diz o retrato (`ativo.retrato`), sem pedido.
- Criação da biblioteca, e personagem que saiu da mesa: continuam por `ler_imagem_do_turno`. Depois de 2 minutos a tela diz a versão que tem, e a imagem só volta se mudou.
- Falha: iniciais, sem dizer “sem imagem”, e nova tentativa junto da pergunta de sempre, espaçada até 1 minuto (`BUSCA`, em `campanha-combate.js`). Sem temporizador novo.
- `js/imagens.js` deixou de guardar uma falha passageira como “não tem foto”. Vale também para os cartões.
- A busca de um participante não pega mais carona na de outro, ainda no ar.

**Ganho** (5 pessoas; tabela inteira em [PERFORMANCE](PERFORMANCE.md)): nas imagens, 564 → 60 leituras em 10 minutos de combate e 4.838 → 25 na sessão intensa. No total da sessão, −11% e −12% das leituras; −6% numa sessão comum de 4 h. Parada e só com rolagens, igual. Gravações, iguais.

**Verificado**
- `testes/executar-imagem-do-turno.js` (novo, critérios A a Z): 57, com e sem o serviço avançado. No código anterior, 24 de 56 falham.
- Também passaram: backend (2785), executar (4529), frontend (249), campanha-lote (57, 92 e 78), leituras-simultaneas (79), filas (157), marcas (36), avisos (174), simultaneas (137), exclusao (74), desfechos encerrar (67), foto (141), criaturas (188), sincronia-fichas (38), coordenacao (19) e hda-telas (170). leituras, filas, foto e a recuperação do lote, também com o serviço avançado.
- No navegador, mestre e jogadora: uma volta inteira, troca com a rede caída e recuperação, remoção, catálogo; Legacy e Modern20, 1024 e 390 px. Não no Google de verdade.

**Limitações**
- A imagem de uma criação trocada aparece em até uns 2 minutos, e só quando o combate se redesenha ou a vez volta, como antes: nenhuma marca avisa dessa troca. A conferência lê quase o mesmo que buscar; poupa a transferência.
- Entre a foto velha e a nova aparecem as iniciais por um instante, para nunca mostrar uma que já foi tirada.
- Abrindo o Combate direto, a primeira foto espera a lista de personagens, que já era pedida.

**Backend:** `Campanhas.gs` (já na lista). Sem `setupRama()` por causa disto. Site novo com o servidor antigo, e o contrário, continuam funcionando, sem a economia toda.

**Como testar** (reiniciar o servidor de testes; os dados continuam): um combate em andamento, com o mestre numa janela e um jogador em outra, na aba Combate. 1) Passar uma volta: cada um com a sua imagem. 2) Com a vez de um personagem, trocar a foto dele na ficha: o painel do jogador acompanha em uns 8 segundos. 3) Tirar a foto: iniciais. 4) Trocar só o nome: o painel mostra o novo. 5) Desligar a rede do jogador, trocar a foto, religar: ela aparece sozinha, em até 1 minuto.

### Combate: a resposta atrasada que devolvia a imagem antiga (26/12/2026)

Corrige um defeito da mudança acima, só no site (`js/paginas/campanha-combate.js`).

**Causa**: `ler_imagem_do_turno` responde por quem está com a vez, que pode não ser quem motivou a busca. Assim, duas buscas podiam trazer a imagem da mesma criatura, e a que chegasse por último ficava, com prazo novo. Uma imagem trocada ou tirada voltava ao painel.

**O que mudou**
- Entre duas versões, vale a mais nova. A ausência não tem versão: aí vale a busca que saiu por último (`guardarDaVez`).
- O prazo de 2 minutos conta da saída da busca, não da chegada da resposta.
- A busca antiga de uma criatura não mexe mais nas tentativas da que está com a vez.
- Quando a resposta é de outro participante, a página espera o combate andar para perguntar de novo. Antes, pedia outra vez, à toa, uma imagem que acabara de receber.

**Verificado**
- `testes/executar-imagem-do-turno.js`: 74 (17 novas, “ordem A” a “ordem J”), com e sem o serviço avançado. No código anterior, falham 6: as trocas e a remoção (A, B, C, E), o pedido à toa (D) e o prazo renovado (F).
- Também passaram: frontend (249), campanha-lote recuperacao (92) e lote (57), filas (157), avisos (174), criaturas (188), desfechos encerrar (67) e foto (141).
- Desempenho (`cenarios.js --so F,M,N,O`, e F, M e O com o serviço avançado): os mesmos números da tabela do [PERFORMANCE](PERFORMANCE.md). F: 836 requisições, 4.114 leituras, 12 pedidos e 60 leituras de imagem, 140 gravações.
- A aparência não mudou, e nada foi conferido de novo no navegador nem no Google de verdade.

**Limitação**: se a imagem for posta ou tirada no instante exato em que duas buscas se cruzam no servidor, em ordem trocada, a tela pode ficar com a anterior até a conferência de 2 minutos.

**Backend:** nada. **Como testar:** a corrida depende de uma resposta presa na rede; quem a reproduz é a suíte. À mão, basta ver que o combate continua como no roteiro acima.

### Campanha: as rolagens buscadas uma vez (26/12/2026)

Fecha o item 30.

**Causa**: uma rolagem nova interessa ao histórico da aba Rolagens e ao aviso no canto, e cada um pedia a sua: 25 a 200 e 10. Iam no mesmo lote, mas eram duas operações no servidor.

**O que mudou** (`js/paginas/campanha.js`, `js/paginas/campanha-secoes.js`)
- Cada mudança tem uma busca só, do tamanho do histórico, e o aviso olha as 10 primeiras da resposta (`rolagensDoTopo`). Com outra aba aberta, a consulta continua a de 10.
- Só serve a busca que saiu para aquela mudança. A que já estava no ar não vale para a mudança seguinte, e nenhuma vale depois de o histórico recomeçar (limpo ou carregado de novo).
- “Carregar mais” continua à parte, por cursor. Se uma rolagem chega com uma página vindo, o aviso faz a consulta curta, sem esperar.
- Cada um continua com o próprio nome na recuperação (`rolagens:aba`, `rolagens:recebidas`). Se a busca falha, a tentativa também é uma só; se a pessoa saiu da aba, volta só a de 10.
- **Corrigido junto**: quem perdia o acesso à campanha com a busca no ar ainda via o aviso daquela rolagem.

**Ganho** (5 pessoas; tabela em [PERFORMANCE](PERFORMANCE.md)): na aba Rolagens, com 20 rolagens em 10 minutos, 367 → 269 operações, 779 → 681 leituras (−12,6%, igual à projeção) e 98 → 0 lotes em dobro. Numa sessão de 4 h, −0,8% das leituras; na intensa, −0,5%.

**Verificado**
- `testes/executar-campanha-lote.js --parte=rolagens` (novo, critérios A a Z): 43, com e sem o serviço avançado. No código anterior, 16 falham.
- A parte `recuperacao` tinha 2 verificações que descreviam as duas buscas separadas; passaram a descrever a compartilhada e a curta. O T é da suíte dos desfechos.
- Também passaram: lote (57), recuperacao (92) e fichas (78), desfechos historico (36), filas (157), avisos (174), simultaneas (137), leituras-simultaneas (79), marcas (36), coordenacao (19), imagem-do-turno (74) e frontend (249). recuperacao, historico e filas, também com o serviço avançado.
- No navegador, mestre e jogadora: histórico, aviso, “Carregar mais”, a oculta (fora das respostas de rede da jogadora) e a consulta curta em outra aba, em Legacy e Modern20. Não no Google de verdade.

**Limitações**: duas abas do mesmo navegador buscam cada uma a sua. Uma rolagem que chega durante o “Carregar mais” ainda custa duas buscas, porque só depois se sabe o tamanho do histórico.

**Backend:** nada.

**Como testar** (basta atualizar a página): mestre numa janela e um jogador em outra, na aba Rolagens. 1) Rolar com o mestre: em uns 20 segundos aparece no histórico do jogador, com um aviso só. 2) No jogador, “Carregar mais” e outra rolagem: o histórico continua aberto, com a nova em cima. 3) Trocar o jogador para Personagens e rolar: só o aviso. 4) Ligar as rolagens ocultas do mestre e rolar: o jogador não vê nada.

### Campanha: limpar o histórico com respostas antigas a caminho (26/12/2026)

**Defeito** (anterior à busca única): depois da limpeza confirmada, uma resposta que já estava a caminho redesenhava as rolagens apagadas e disparava o aviso delas. A planilha sempre esteve certa.

**Causa, em três partes**
- A limpeza impedia que outra busca reaproveitasse a antiga, mas quem já esperava a antiga continuava com ela até o fim.
- `js/api.js` entrega a uma leitura nova a resposta de outra igual que está no ar. Com a limpeza feita em outra tela e a aba Rolagens abrindo, a busca nova recebia a resposta antiga, e o apagado **ficava** na tela até a rolagem seguinte.
- A confirmação só valia para o desenho da aba que pediu. Quem saía e voltava antes dela via o apagado.

**O que mudou** (`js/paginas/campanha.js`, `js/paginas/campanha-secoes.js`)
- Limpeza confirmada: a lista esvazia na hora (“Consultando histórico”), a busca nova sai sem esperar a antiga, e nada pedido antes vale mais, nem para o aviso.
- Limpeza em outra tela: nada pedido antes de a página saber dela vale. O “Carregar mais” que estava a caminho volta junto na busca seguinte. (Como a página distingue limpeza de rolagem nova: rodada seguinte.)
- As buscas do começo da lista nunca reaproveitam uma leitura que já estava no ar.
- Se falha a busca do histórico ao abrir ou recomeçar, a sincronização tenta de novo sozinha. O botão da tela de erro continua lá.

**Custo**: igual. Nos cenários A, C, D e G, as mesmas requisições, operações, leituras, gravações e leituras na trava; D e G também com o serviço avançado, e P, Q, R e S sem ele.

**Verificado**
- `testes/executar-campanha-lote.js --parte=limpeza` (novo, critérios A a O): 43, com e sem o serviço avançado, olhando cada desenho e cada aviso com as respostas retidas. No código anterior, 29 falham.
- Também passaram: rolagens (43), recuperacao (92), desfechos historico (36) e filas (157), nos dois modos; lote (57), fichas (78), avisos (174), marcas (36), simultaneas (137), coordenacao (19) e frontend (249).
- No navegador, mestre e jogadora, com as respostas retidas: o roteiro do defeito em Legacy, e a rolagem seguinte em Modern20. Não no Google de verdade.

**Limitações**: dez ou mais rolagens durante uma única busca podem deixar as anteriores sem aviso (elas entram no histórico).

**Backend:** nada.

**Como testar** (basta atualizar a página): mestre na aba Rolagens e um jogador em outra janela. 1) O jogador rola e, logo em seguida, o mestre limpa: a lista esvazia e nada antigo volta nem avisa. 2) O jogador rola de novo: aparece uma vez, com um aviso. 3) Limpar e cancelar: nada muda.

### Campanha: rolagens que não param, em conexão lenta (26/12/2026)

**Defeito** (criado pela rodada anterior): com uma rolagem nova em cada intervalo e buscas mais lentas que ele, o histórico e os avisos paravam até haver uma pausa. Em Personagens e Combate, os avisos mais antigos se perdiam.

**Causa**: a marca `rolagens` muda igual com uma rolagem e com uma limpeza. Sem saber qual foi, a página descartava ou segurava toda resposta que chegasse depois de outra mudança. Sempre havia outra.

**O que mudou**
- `backend/Campanhas.gs`: marca nova `limpeza`, só no cache, com a hora da última limpeza (`rolagensLimpasEm`, que já existia). Quem limpa e quem registra uma rolagem a gravam dentro da trava, com a campanha que já tinham lido. `Brutal.gs`, `Goblins.gs`, `HoraDeAventura.gs`, `Ordem2.gs` e `Tormenta20.gs` fazem o mesmo nas rolagens da mesa.
- `js/paginas/campanha.js`: só uma limpeza, ou a dúvida (`limpeza` diferente ou ausente), derruba o que estava a caminho. Depois de uma rolagem comum, a resposta é desenhada e avisada, e a busca seguinte sai em seguida.
- `js/paginas/campanha-secoes.js`: no histórico, uma atualização no ar e no máximo uma esperando, por mais mudanças que cheguem. Um “Carregar mais” que esperava a vez quando a lista foi limpa não sai mais com o cursor antigo.
- A lista de rolagens já avisadas, que crescia enquanto a página ficasse aberta, guarda no máximo 400.
- Descartado: pôr a hora da limpeza na resposta de `listar_rolagens`. A listagem lê a campanha antes das linhas e sem trava; no meio de uma limpeza, linhas antigas sairiam com a hora nova.

**12 rolagens, uma por pergunta, cada resposta presa até a mudança seguinte** (a mais nova na tela, por ciclo; 12 buscas nos dois)

| aba | antes | agora |
|---|---|---|
| Rolagens, histórico e avisos | 0 em todos | 0 1 2 … 11 |
| Personagens e Combate, avisos | 0 em todos | 0 1 2 … 11 |
| avisos depois da pausa, em Personagens e Combate | 10 de 12 | 12 de 12 |

Em 60 ciclos: no máximo 1 rolagem de atraso com a resposta uma pergunta atrasada, 5 com três. Uma busca no ar e uma esperando, os 60 avisos uma vez cada.

**Custo**: igual em A, C, D, F e G e em cada operação ([PERFORMANCE](PERFORMANCE.md)). De 15 a 36 bytes a mais por pergunta.

**Verificado**
- `testes/executar-campanha-lote.js --parte=atividade` (63) e `--parte=cache` (27), novos, critérios A a Y, com e sem o serviço avançado.
- Também passaram: limpeza (43), rolagens (43), recuperacao (92), desfechos historico (36), filas (157) e marcas (36), nos dois modos; lote (57), fichas (78), avisos (174), simultaneas (137), mesas (370), brutal-saidas (177), hda-acoes (150), sincronia-fichas (38), leituras-simultaneas (79), imagem-do-turno (74), coordenacao (19), frontend (249) e backend (2785).
- `executar-campanha-marcas.js` e duas contagens de `executar-backend.js` passaram a conhecer a marca nova.
- No navegador, mestre e jogadora: no ritmo real (20 s), com cada resposta presa até a pergunta seguinte, o histórico e os avisos andaram a cada pergunta; depois de uma limpeza vinda de fora da tela, a resposta antiga foi solta e não apareceu nem avisou, e só as rolagens de depois entraram. Em Legacy. Não no Google de verdade.

**Limitações**
- Se o cache não guarda nada, a página volta à regra cautelosa e anda uma vez por minuto, como já era sem cache.
- Se a gravação da marca falhar justamente na limpeza, as outras telas só sabem dela na rolagem seguinte (já era assim).
- Se o Google entregar as duas marcas em momentos diferentes, a resposta que chegar nesse intervalo aparece e some na pergunta seguinte.
- Mais de quatro rolagens numa resposta só: quatro avisos, o limite de sempre.
- `js/rede.js` (sem mudança) desiste da primeira tentativa de uma leitura aos 12 s e tenta de novo com 30. Com respostas mais lentas que isso a página anda, mas em saltos: no navegador, de três em três rolagens.
- Com o servidor antigo e o site novo, vale a regra cautelosa: seguro, mas sem avançar em conexão lenta.

**Backend:** colar os seis `.gs` acima e publicar nova versão da implantação **antes** do site. Esta rodada não precisa de `setupRama()`.

**Como testar** (reiniciar o servidor de testes, os dados continuam): mestre na aba Rolagens e jogador em outra janela. Nas ferramentas do navegador do mestre, aba Rede, escolher uma velocidade lenta. 1) O jogador rola várias vezes, sem parar: o histórico e os avisos do mestre vão andando. 2) No meio disso, o mestre limpa: a lista esvazia, e só voltam as rolagens de depois. 3) O mestre vai para Combate e o jogador continua: um aviso por rolagem.

### Campanha aberta: a marca antiga que voltava e escondia a mudança (26/12/2026)

**Defeito** (anterior à marca da limpeza): uma mudança gravada no meio da renovação das marcas não chegava às páginas abertas. A planilha ficava certa, e a página, com o histórico apagado, sem a rolagem nova ou com 41 PV no lugar de 9, até alguém mexer de novo na mesma parte.

**Causa**: `lerMarcas` esticava o prazo das marcas a cada 4 horas, regravando os valores que tinha acabado de ler. Quem gravava entre a leitura e a regravação tinha a marca nova trocada pela antiga. A chave que marcava a hora da renovação também podia ser descartada pelo cache, e aí acontecia a qualquer momento.

**Partes afetadas**: todas. Reproduzido em limpeza, rolagem, PV, turno, iniciativa, documentos, participantes e nas mesas dos onze sistemas. Com `membros`, e só quando a chave da renovação sumia antes da hora, quem tinha saído da campanha seguia como jogador na pergunta de sincronização por até 5 minutos, o prazo do papel guardado. As consultas de conteúdo recusaram certo o tempo todo: não houve exposição, só uma página que demorava a saber.

**O que mudou** (só `backend/Campanhas.gs`)
- Não há mais renovação, nem a chave dela. A pergunta só lê. A marca vence em 6 horas e é criada de novo, como as que o cache perde.
- Só se grava valor inédito: o de uma mudança ou o de uma marca que faltava. Em qualquer ordem, o que fica é diferente do que a página conhece. (`limpeza` é a hora que está na planilha, gravada dentro da trava.)
- Se o cache recusa a marca de uma mudança, a antiga é apagada; antes ficava lá, com o mesmo resultado deste defeito.
- Quem só assiste a uma campanha pública cria as duas marcas que recebe. Sem isso, e sem a renovação, releria a campanha a cada minuto quando não houvesse ninguém da mesa.

**Descartado**: ler de novo antes de renovar (o intervalo fica menor, mas continua lá) e renovar dentro da trava (seguro, mas disputa a trava com as gravações e depende de toda marca ser posta dentro dela, para poupar uma releitura a cada 6 horas).

**Custo** ([PERFORMANCE](PERFORMANCE.md)): igual em A, C, D, F, G, na sessão de 4 h e em 12 h só de rolagens. Em 12 h de campanha parada com cinco pessoas, +20 requisições em 27.024 e +204 leituras em 4.874. Nenhuma trava a mais.

**Verificado**
- `testes/executar-campanha-lote.js --parte=manutencao` (93, novo, critérios A a V), com e sem o serviço avançado; no servidor anterior, 38 falham. `testes/executar-campanha-marcas.js` (38), nos dois modos: as que descreviam a renovação passaram a descrever o vencimento, e a do espectador, as duas marcas dele.
- Também passaram: limpeza (43), cache (27), recuperacao (92) e atividade (63), nos dois modos; lote (57), fichas (78), rolagens (43), backend (2785), filas (157), avisos (174), simultaneas (137), mesas (370), desfechos historico (36), sincronia-fichas (38), leituras-simultaneas (79), imagem-do-turno (74), brutal-saidas (177), campanha-exclusao (74), conta-exclusao (117), coordenacao (19) e frontend (249).
- Não foi aberto no navegador: nenhum arquivo do site mudou. Não no Google de verdade.

**Limitações**
- Se o cache recusar a marca **e** a remoção da antiga, continuando a entregá-la, a mudança só aparece na seguinte ou quando a marca vencer.
- Enquanto a implantação antiga estiver no ar, ela ainda renova.

**Backend:** colar `Campanhas.gs` e publicar nova versão da implantação. Sem `setupRama()`.

**Como testar** (reiniciar o servidor de testes): a corrida em si não dá para provocar à mão. O que se confere é o dia a dia: mestre e jogador na mesma campanha; mudar um PV, passar o turno, rolar e limpar o histórico, e ver cada mudança na outra janela em até uns 25 segundos.

### Campanha aberta: mudança no meio da abertura (item 34, 26/12/2026)

**Defeito**: quem abria a campanha no instante em que o mestre mudava o nome, a visibilidade, os participantes ou ligava uma mecânica podia ficar com o que valia antes, até a próxima mudança da campanha ou recarregar.

**Causa**: `ler_campanha` lia os dados e só depois as marcas. O que se gravava entre as duas leituras saía com a marca nova e o dado velho, e a página não tinha como saber. No lote (como o site abre) o intervalo era maior: as abas são carregadas antes de a ação começar.

**O que mudou**
- `Campanhas.gs`: `anotarMarcas` lê as marcas antes de qualquer dado da campanha. Quem muda no meio deixa a página com a marca de antes, e a primeira pergunta busca a parte.
- `Codigo.gs`: o lote anota as marcas antes de carregar as abas.
- `Dados.gs`: quando a planilha muda de lugar e a leitura recomeça, as marcas anotadas ficam.

**Verificado**
- `testes/executar-campanha-lote.js --parte=abertura` (21, novo), com e sem o serviço avançado: a mudança cai em cada leitura da abertura (27 a 34 instantes), no lote e sozinha, com cinco tipos de mudança, incluindo quem está abrindo sair da mesa; e no servidor, com outras buscas do lote na frente e a leitura recomeçando. No servidor anterior, 9 falham.
- Também passaram, das campanhas: manutencao (93), lote (57), recuperacao (92), fichas (78), limpeza (43), atividade (63), cache (27), marcas (38, nos dois modos), filas (157), avisos (174), simultaneas (137), mesas (370) e exclusao (74); e backend (2785), leituras-simultaneas (79, nos dois modos), imagem-do-turno (74), sincronia-fichas (38) e frontend (249).
- Custo igual: A, C, D, F, G e cada operação medida, inclusive abrir a campanha. Só quando algo muda durante a abertura há uma busca a mais da campanha.
- Não foi aberto no navegador: nenhum arquivo do site mudou. Não no Google de verdade.

**Backend:** colar `Campanhas.gs`, `Codigo.gs` e `Dados.gs` juntos e publicar nova versão da implantação. Sem `setupRama()`.

**Como testar** (reiniciar o servidor de testes): o instante não dá para acertar à mão. Conferir que abrir a campanha continua normal e que, com ela aberta como jogador, uma troca de nome feita pelo mestre aparece em até uns 25 segundos.

### Ordem II: Playtest Gamma (26/12/2026)

As regras gerais de Ordem Paranormal RPG II passam a seguir o Playtest Gamma, depois o Beta, depois o Alpha, num conjunto só. Ordem I não muda. Regras, exceções, interpretações e o formato: [ORDEM2.md](ORDEM2.md), seção “Playtest Gamma”.

**Oficial (Gamma)**
- **Criação**: Criação rápida (perfil + vocação + ocupação), Ficha pronta (as cinco do Gamma, com retrato, e as anteriores) e Ficha livre. A guiada saiu da tela.
- **Ficha**: vocação, natureza, patamar, riqueza e compras, carga, itens vestidos, proficiências, pontos temporários e condições.
- **Progressão**: tabela do 1 ao 10, treinamento com os passos da Mente, naturezas.
- **Mesa**: testes abertos e estendidos, combate em três fases com sacar, rajada, agarrar, munição e condições; furtividade, perseguição, acesso, hack e investigação montados pelo Mestre numa campanha vazia.
- **Catálogo**: vocações, ocupações, Arsenal, condições, riqueza e páginas do Gamma. Krampus só como criatura.

**Do R.A.M.A.**: Homebrew de Vocação e Ocupação com números para a criação rápida; revisão assistida de fichas antigas; progressão por marcos e livre; paranormal, rituais e exposição, experimentais como antes.

**Lacuna do playtest**: poderes gerais (2, 5, 8) e habilidades de especialização (4, 7, 10) não foram publicados. O nível sobe e a escolha fica pendente ou recebe um texto próprio.

**Fora, de propósito**: a aventura do playtest inteira.

**Corrigido no caminho**
- Ocupação Homebrew perdia as perícias ao ser guardada.
- Exportar e importar uma ficha de Ordem II perdia a ligação da vocação, da ocupação e das condições com o catálogo (sobrava o nome). `js/validacao.js`.

**Verificado**
- Sem falha: `executar-ordem2` (164), `-etapa3` (78), `-etapa4` (31), `-unificada` (49), `-missoes` (140), `-gamma` (77, nova); homebrew: `-ordem2` (22), `-acoes` (22), `-matriz` (45), `-sistemas` (59); `criacao` (163), `importacao` (132), `exportar` (108), `ajuda` (112), `fichas-importadas` (177), `pacotes-integridade` (39), `biblioteca-arvore` (72), `-servidor` (168), `-repeticoes` (146), `sincronia-fichas` (38); campanhas: `mesas` (371), `desfechos` (247), `filas` (157), `avisos` (174), `marcas` (38), `simultaneas` (137), `exclusao` (74), `lote --parte=fichas` (78); `executar.js` (4529).
- Também com o serviço avançado: `mesas`, `criacao`, `desfechos`, `filas`, `importacao`, `pacotes-integridade`, `simultaneas`, `lote --parte=fichas`.
- No navegador, com contas fictícias, em Legacy e Modern20, a 390 e 1280 px: as três criações, ficha, subida de nível, ficha antiga aberta e regravada, Homebrew, Catálogo e a Mesa do Mestre; mestre e jogadora ao mesmo tempo em teste, perseguição, furtividade, hack escondido e combate. Nem toda ação foi repetida nas quatro combinações.
- Não rodado: a bateria inteira do R.A.M.A. nem nada no Google de verdade.

**Backend:** colar `Ordem2.gs` e `Codigo.gs` (tipo Homebrew “vocação”) e publicar nova versão da implantação. **Sem `setupRama()`** por causa deste pedido: nenhuma aba, coluna ou schema novo. O `setupRama()` da entrega, abaixo, continua necessário.

**Como testar** (reiniciar o servidor de testes): em Personagens, criar Executor + Curandeiro + Cientista na Criação rápida (8 PV, 10 PD) e subir ao nível 3 em Evolução; abrir uma ficha antiga de Ordem II e ver que os números não mudaram; com a conta mestre, numa campanha de Ordem II, começar um combate e uma perseguição, com a jogadora em outro navegador.

### Ordem II: pontos temporários e Curandeiro ao motivar (26/12/2026)

**Defeitos** (reproduzidos antes de corrigir)
- **Dano com pontos temporários**: com 0 PD e 4 temporários, 2 de dano emocional pediam teste de trauma. No físico era o contrário: o golpe que levava exatamente os últimos PV temporários não pedia o de lesão.
- **Motivar** ignorava a vocação Curandeiro, e a mensagem dizia o valor inteiro mesmo quando o máximo cortava.
- **Motivar interrompido entre as duas fichas** (visto ao testar a repetição): com a relação já gasta e o aliado ainda sem os PD, repetir era recusado e a recuperação se perdia.

**Comportamento implementado**
- O teste vem quando a reserva (convencionais + temporários) passa de alguma coisa para zero, ou com dano já em zero, em PV e PD. Gasto voluntário continua sem trauma. Quem só tem PV temporário ainda age no combate.
- Motivar soma +2, +3, +4 ou +5 pelo patamar de quem motiva, uma vez. Mensagem, registro da mesa e histórico mostram dados, bônus e o que foi recuperado de fato; sem ficha ligada, o valor para aplicar à mão já vem somado.
- Repetir um Motivar interrompido termina só o que faltava, com os mesmos dados.

**Verificado**
- `executar-ordem2-gamma` (107; 30 novos, 18 falhavam antes) e `executar-campanha-mesas` (375; 4 novos: Motivar parado em cada gravação, 32 pontos, nas duas ordens das fichas), este também com o serviço avançado.
- Sem falha: `executar-ordem2` (164), `-etapa3` (78), `-etapa4` (31), `-unificada` (49), `-missoes` (140), `homebrew-ordem2` (22), `homebrew-acoes` (22), `sincronia-fichas` (38), `backend` (2786), `campanha-lote --parte=rolagens` (43); `campanha-desfechos` (247), `-filas` (157) e `-simultaneas` (137), nos dois modos.
- No navegador, com contas fictícias: Motivar com e sem ficha ligada no histórico da campanha, e dois danos seguidos sobre 4 PD temporários. Não no Google de verdade.

**Backend:** colar `Ordem2.gs` de novo e publicar nova versão da implantação. Sem `setupRama()`.

**Como testar** (reiniciar o servidor de testes): numa campanha de Ordem II, o Mestre dá 4 PD temporários a quem está com 0 PD e aplica 2 de dano emocional duas vezes; só a segunda pede o teste. Depois, uma ficha Curandeira usa “Motivar (ação)” numa relação de Vínculo.

### Ordem II: três ferramentas de cena para o Mestre (26/12/2026)

Primeira parte escolhida depois da auditoria de conteúdo de aventuras: o que só as missões prontas usavam passa a existir para qualquer campanha de Ordem II, montado pelo Mestre. Detalhes: [ORDEM2.md](ORDEM2.md), “Ferramentas de cena que o Mestre monta”.

**Comportamento implementado**
- **Pergunta e resposta** (Desafios): escrita ou por opções, com limite de erros, trava por rodadas, dano e texto ao errar.
- **Efeito em grupo** (Encontro): guardado na campanha, aplicado só em quem for marcado; ninguém marcado não vira todos.
- **Encontro em etapas e ondas** (Encontro): etapas que passam pelo Mestre, por rodadas ou por derrota; ondas do catálogo ou do Homebrew. Em andamento, o painel abre a aba.
- Duas telas do Mestre editando o mesmo: a atrasada recebe aviso, sem perder o que digitou.

**Verificado**
- `executar-ordem2-ferramentas-mestre` (62, nova). Sem falha: `executar-tema`, `executar-ordem2` (164), `-etapa3` (78), `-etapa4` (31), `-unificada` (49), `-missoes` (140), `-gamma` (107), `homebrew-ordem2` (22), `sincronia-fichas` (38), `imagem-do-turno` (74), `campanha-mesas` (375), `executar` (4529); `backend` (2786) nos dois modos.
- No navegador, com contas fictícias: Mestre criando os três, passagem de etapa com onda, efeito em quem foi marcado, conflito entre telas; jogadora errando e acertando a pergunta. Legacy a 1200 e 375 px; Modern20 a 1200 px. Nada no Google de verdade.

**Backend:** colar `Ordem2.gs` de novo e publicar nova versão da implantação. Sem `setupRama()`.

**Como testar** (reiniciar o servidor de testes): com a conta mestre, numa campanha de Ordem II, aba Mesa. Em Desafios, criar uma “Pergunta e resposta” e responder com a jogadora em outro navegador. Em Combate, iniciar; em Encontro, montar um encontro de duas etapas com ondas, iniciar e passar as rodadas.

### Aventuras prontas retiradas; pistas que levam a documentos (27/12/2026)

**Retirado**
- **Ordem I, AS11**: a missão Carcaças Vermelhas inteira (painel, cenas, perseguição, confrontos, cardápio, dados de caçada, reféns, desfecho), com telas, operações e textos da Ajuda.
- **Ordem II**: a missão do Alpha, as duas do Beta e tudo o que só existia por elas (pacotes, cenas, roteiros por rodada, anexos, itens, ameaças sem ficha). `backend/Ordem2Pacotes.local.gs` foi apagado.

**Preservado**: o resto do AS11 (viagens, veículos, navegação, encontros, acidentes, regalias, aliados, origem, Limite de Dados), Hexatombe, as 19 fichas prontas, Afogado, Aughisk, Cria da Floresta e Krampus, as regras do Gamma, as ferramentas da Ordo Realitas e tudo o que o Mestre monta.

**Novo: pista ligada a documento** (Ordem II; [ORDEM2.md](ORDEM2.md), “Pistas que levam a documentos da campanha”)
- Cada pista de um ponto pode apontar para um documento da campanha. Quem a descobre abre o documento pela ficha **se já puder vê-lo**; quem não pode não vê sinal dele.
- Ao revelar, ou depois, o Mestre pode compartilhar: a tela diz o nome de quem vai ganhar acesso e o servidor só libera essas contas.
- Renomear mantém a ligação; tirar o acesso ou excluir o documento deixa a pista legível e o ponto editável.
- “O que as ferramentas da Ordo Realitas mostram aqui” passou a ser escrito pelo Mestre no ponto.

**Dados antigos**: abrir não grava nada. O que era da missão sai na leitura e a primeira operação grava limpo; o resto fica (viagem com veículos e perdas, combate, descobertas, pontos e desafios do Mestre). Nas fichas, saem só os temporários que a missão do AS11 deu. Uma página antiga que peça uma operação retirada recebe recusa.

**Corrigido no caminho**
- Ponto de interesse editado pelo Mestre perdia a edição na gravação seguinte (item 40).
- O nome que o Mestre dá ao encontro preparado ia para o registro que os jogadores leem.
- Catálogo de Ordem II: Krampus aparecia como Beta (é Gamma) e o filtro oferecia tipos de ameaça sem nenhuma entrada.

**Pedido extra: Ambientação fora da criação de personagem de Ordem II.** A janela não pergunta mais. A ficha segue a mesa da campanha ou nasce contemporânea; ainda dá para trocar na ficha e na Configuração da mesa.

**Diretriz permanente** gravada no `CLAUDE.md`: aventuras e missões prontas só com pedido expresso.

**Verificado**
- Sem falha: `executar-ordem2-procedimentos` (72, nova), `executar-ordem2` (164), `-etapa3` (77), `-etapa4` (31), `-unificada` (49), `-gamma` (107), `-ferramentas-mestre` (59), `homebrew-ordem2` (22), `as11` (81), `companheiro` (75), `suplementos` (56), `ajuda` (112), `tema` (353), `exportar` (108), `importacao` (132), `sincronia-fichas` (38), `imagem-do-turno` (74), `campanha-avisos` (172), `-exclusao` (74), `-filas` (157), `executar` (4529). Nos dois modos (com e sem o serviço avançado): `backend` (2779), `campanha-mesas` (375), `-simultaneas` (132), `criacao` (163). A bateria inteira não foi rodada.
- No navegador, com contas fictícias, Mestre e jogadora em sessões separadas: ligar, revelar com e sem compartilhar, abrir pela ficha, renomear, tirar o acesso e excluir o documento; três ondas de uma ameaça do Homebrew, com a rodada pedida de novo sem repetir onda; efeito em três personagens com resultados diferentes, e sem ninguém marcado; pergunta escrita até o limite e por opções; duas telas do Mestre no mesmo efeito. Conteúdo da rede conferido: nada do Mestre chega à jogadora.
- Mesa do Mestre e da jogadora em Legacy e Modern20, a 390 e 1280 px, sem rolagem lateral. Viagens e Hexatombe abertos e em uso a 1280 px. As ações de compartilhar foram feitas em Legacy, a 554 px.
- Nada no Google de verdade.

**Backend:** colar `Ordem.gs`, `Ordem2.gs`, `Campanhas.gs` e `Dados.gs`; **apagar `Ordem2Pacotes`** do projeto; publicar nova versão da implantação. Este pedido não precisa de `setupRama()`.

**Como testar** (reiniciar o servidor de testes): conta mestre, campanha de Ordem II com uma ficha da editora. 1) Em Documentos, criar um documento sem marcar ninguém. 2) Mesa → Quadro → “+ Ponto de interesse”, com uma pista ligada a ele. 3) Revelar sem compartilhar: na ficha da editora, em outro navegador, só o texto. 4) No Quadro, “Compartilhar documento…”: o botão “Abrir documento” aparece na ficha. 5) Numa campanha de Ordem com o AS11, abrir Viagens: só viagens livres. 6) Criar uma ficha de Ordem II: sem a pergunta de Ambientação.

### Ordem II: relações interrompidas, temporários, cura e ambientação na criação (27/12/2026)

**Defeitos** (os itens 36 a 39 e um novo, reproduzidos no código de antes)
- Ajudar, o dado e a ação extra de uma relação, parados entre as gravações, deixavam a relação gasta e recusavam a repetição.
- Arrombar, rituais e Elaborar conferiam só os pontos convencionais.
- O estimulante somava +1 PD por dado da Técnica Medicinal; o histórico não dizia de onde vinha o bônus nem quanto a ficha recuperou.
- Na criação, uma consulta à mesa que falhava, ou ainda não tinha voltado, virava “contemporâneo”.

**Comportamento implementado** (detalhes em [ORDEM2.md](ORDEM2.md))
- Repetir termina a mesma ação, uma vez, com os mesmos dados, mesmo de outra página e sem o cache. Na relação, o botão “Terminar”. Ajudar que não vale mais devolve a relação. Encerrar ou trocar de combate zera a ação extra.
- Todo custo aceita temporários, antes dos convencionais, com a mesma regra na tela e no servidor.
- O bônus por dado só entra em PV. Mensagem e histórico mostram dados, bônus com origem, total e o que foi recuperado.
- A ambientação espera a consulta antes de enviar. Se ela falhar, a janela avisa, guarda o que foi preenchido e oferece “Tentar de novo”. Respostas atrasadas ficam na campanha delas. Ficha pronta não consulta.

**Verificado**
- Com e sem o serviço avançado: `executar-campanha-mesas` (410) e `executar-criacao` (184). No código de antes, 20 e 8 dessas falham.
- Sem falha: `executar-ordem2` (164), `-gamma` (128), `-unificada` (49), `-procedimentos` (72), `-ferramentas-mestre` (59), `-etapa3` (77), `-etapa4` (31), `homebrew-ordem2` (22), `backend` (2779), `executar` (4529), `campanha-simultaneas` (132), `-filas` (157), `-desfechos` (247), `-lote` (517), `sincronia-fichas` (38), `apresentacao-rolagens` (48), `ajuda` (112), `tema` (353), `exportar` (108), `importacao` (132), `companheiro` (75), `suplementos` (56).
- No navegador: histórico das três curas a 375 px e aviso da criação a 375 px, em Legacy e Modern20; “Tentar de novo” na largura do painel, em Modern20; botão “Terminar”, com a parada simulada. Nada no Google de verdade.

**Backend:** colar `Ordem2.gs` de novo e publicar nova versão da implantação, antes do site. Sem `setupRama()` por causa desta rodada.

**Como testar** (reiniciar o servidor de testes): criar uma ficha livre numa campanha da Vigília e conferir “Contos da Vigília” nela; usar um cicatrizante em alguém quase cheio e abrir os Detalhes no histórico; com 0 PD e 4 temporários, usar Elaborar.

### Ordem II: usar itens, curas e rituais com a gravação parada no meio (item 41, 27/12/2026)

**Defeito** (reproduzido no código de antes, em 12 de 14 usos): a repetição refazia a ação do zero e conferia de novo o que a ficha já tinha gasto. O item tinha acabado, a cura por teste já constava na cena, o ritual já não tinha PD, componente ou etapa em andamento. Quem receberia ficava sem o efeito, e a mesa sem o registro.

**Comportamento implementado** (detalhes em [ORDEM2.md](ORDEM2.md), “Quando um item, uma cura ou um ritual para no meio”)
- O começo da ação guarda o item, os dados, os bônus e o efeito. Repetir completa só o que falta, sem depender do cache nem do inventário, e não desfaz o que mudou nas fichas depois.
- Cura chega em qualquer cena. O que dura até o fim da cena só vale nela; o que não chegou devolve o item, uma vez.
- Botão “Terminar” em Inventário, Habilidades ou Paranormal, também depois de reabrir a página, só para quem conduz o personagem e para o Mestre.
- Preparado com um alvo que não está na mesa agora é recusado; antes valia em quem usava.

**Verificado**
- Nova `executar-ordem2-itens` (52), com e sem o serviço avançado: 14 usos, parados em cada gravação, nas duas ordens das fichas, repetidos de quatro jeitos; mudança de cena, combate, ficha, campanha e acesso no meio.
- Sem falha: `executar-campanha-mesas` (410, com e sem o serviço), `executar-ordem2` (164), `-gamma` (128), `-unificada` (49), `-procedimentos` (72), `-ferramentas-mestre` (59), `-etapa3` (77), `-etapa4` (31), `homebrew-ordem2` (22), `sincronia-fichas` (38), `apresentacao-rolagens` (48), `campanha-simultaneas` (132), `tema` (353), `backend` (2779), `executar` (4529).
- No navegador, a 375 px, em Legacy e Modern20: o aviso e o botão no Inventário, com a pendência simulada na página. Nada no Google de verdade.

**Limites:** um uso parado ANTES desta atualização não guardou o que falta e segue como antes. Num ritual interrompido, o efeito que era da cena se perde se ela mudar, e o custo não volta.

**Backend:** colar `Ordem2.gs` de novo e publicar nova versão da implantação, antes do site. Sem `setupRama()` por causa desta rodada.

**Como testar** (reiniciar o servidor de testes): usar o último cicatrizante em outro personagem e conferir vida, inventário e uma só linha no histórico; usar um item com três unidades e ver duas; tentar usar o que acabou.

## Para a revisão integrada: problemas fora do escopo de cada rodada

Reproduzidos no simulador ou na tela em 24 e 25/12/2026, salvo onde diz “lido”. Os itens 1 e 2 foram corrigidos na Rodada 9A, os itens 3, 4 e 8 na 9B, os itens 5, 6, 7, 9 e 19 nas correções de interface de 25/12, os itens 13, 14 e 20 nas três correções do mesmo dia, os itens 15, 21, 22 e 23 nas duas correções seguintes, e os itens 24 e 25 na última; os outros **não** foram corrigidos.

1. **Corrigido na 9A.** **Texto que vira fórmula (segurança).** Um nome que começa com `=` é gravado como fórmula na planilha: nome de exibição, ficha, campanha, nota do mestre, criação e pasta. Qualquer conta consegue. Uma fórmula do Google pode ler outras
   células e consultar endereços de fora, e as abas de contas e sessões estão na mesma planilha. Só o conteúdo das fichas e os argumentos do console estão protegidos. Pelo mesmo caminho, um nome “0042” vira “42”.
2. **Corrigido na 9A.** **Leitura cruzada fora do Homebrew (privacidade).** Se uma ficha ou campanha é excluída no instante em que outra conta lê, as linhas se deslocam e a leitura pode trazer o que é do vizinho. Reproduzido em `ler_foto`, `ler_fotos`,
   `ler_imagens_personagem`, `listar_notas_mestre` e `ler_imagem_documento`, num ponto de cada; em outro ponto, respondem “não encontrado” sem ser verdade. Causa: `acharPor` e `lerCelulas` (`Dados.gs`) confiam no número da linha.
3. **Corrigido na 9B.** **Excluir uma campanha deixa linhas** em 11 abas: Hexatombe, Hacking, Perigos, Viagens, Oblívio, Vampiro, Goblins, BRUTAL, Tormenta20, Ordem II e, nesta entrega, Hora de Aventura. Ninguém as alcança, mas nada as recolhe. (`/conta excluir` as tira.)
4. **Corrigido na 9B.** **Uma rolagem pode entrar numa campanha que acabou de ser excluída**: `acaoRegistrarRolagem` confere a campanha fora da trava.
5. **Corrigido em 25/12.** **Progressão, “Usar modelo da biblioteca”**: quando a lista falha, o texto do erro sai como `[object Object]` (`js/paginas/ficha-progressao.js`, `abrirBiblioteca`).
6. **Corrigido em 25/12.** **Inventário no Legacy a 320 px com texto a 150%**: “+ Adicionar” e “Da biblioteca” ficam por cima dos filtros de categoria.
7. **Corrigido em 25/12.** **Avisos por cima dos controles (visual).** Os avisos ficam presos embaixo, na frente de tudo, e no celular podem cobrir por algum tempo o que está ali, inclusive botões de fechar. *Reproduzido na 7E*: com um aviso aberto, o menu ⋯ de um
   item que está embaixo dele abre por trás, e o toque cai no aviso; também a 1280 px, com o item no fim da página. Rolar a página ou fechar o aviso resolve; a 320 px com texto a 150%, dois avisos ocupam mais da metade da tela.
8. **Corrigido na 9B.** **“Tentar de novo” com valores antigos, nas campanhas.** *Reproduzido na 9B, em todos os citados*: em `js/paginas/campanha.js` (gravar a campanha, ligar uma mecânica, participantes, trocar de sistema, retirar a capa) e
   `campanha-personagens.js` (ocultar os status, desvincular), o botão repete os valores do primeiro envio. Se a pessoa já gravou outros, eles voltariam por cima. O aviso some em 12 segundos, o que torna o caso raro.
9. **Corrigido em 25/12.** **Mensagem errada nas cópias de fichas abertas e recebidas.** O botão original retoma a cópia pendente, mas o aviso diz que ele cria outra. *Confirmado* numa conferência independente depois da 7E.
10. **Um código de resgate escrito por extenso** em `cadastrarCodigoReal` (`Codigo.gs`), desde antes desta entrega. Visto na 9A, que não mexeu nele. Os outros códigos só existem na planilha, como impressão digital.
11. **Miniaturas de Homebrew com GIF**: avaliar quanto se lê da planilha para mostrar a biblioteca.
12. **Google de verdade**: nada desta entrega foi testado numa planilha real (textos, trava, tempo de cada execução).

Vistos na 9B, sem mexer:

13. **Corrigido em 25/12.** **Ordem II, “+ Ponto de interesse” não abre** (`editorDePonto` procura as especializações pela chave errada). Já é assim na v10.0 publicada.
14. **Corrigido em 25/12.** **Goblins, “Derrotou um oponente”**: com um goblin sem ocupação e 6 no dado, o servidor responde erro (`derrotouOponente`, em `js/goblins/regras.js`).
15. **Corrigido em 25/12.** **Importar uma ficha exportada** pode ligá-la de novo à campanha de quando foi exportada: o arquivo leva `campanhaId` (`js/importar.js`). *Reproduzido.*
16. **Corrigido em 25/12.** **Limpar as rolagens** com uma ainda sem resposta: depois de 30 minutos, a repetição dela a põe no histórico já limpo.
17. **Corrigido em 25/12** (Tormenta20 e Hora de Aventura já estavam protegidos). **“Encerrar o Encontro” (BRUTAL) e “Encerrar combate”** (Goblins, Tormenta20, Ordem II, Hora de Aventura) não dizem qual: com outra tela no meio, encerram o que estiver aberto. *Reproduzido em BRUTAL, Ordem II e Goblins.*
18. **Corrigido em 25/12.** **BRUTAL, a marca de um desejo** pode faltar na ficha se a execução for encerrada entre a mesa e ela. *Reproduzido.*
19. **Corrigido em 25/12.** **O chip “Atualizando…”** cobre por um instante o começo do campo de comando do console. É do item 7.

Visto nas correções de interface, sem mexer:

20. **Corrigido em 25/12.** **Inventário de Ordem no Modern20, a 320 px com texto a 150%**: a página fica 19 px mais larga que a tela e rola de lado.

Visto nas três correções, sem mexer:

21. **Corrigido em 25/12.** **Goblins, descritor ou característica que não existe mais** some da ficha ao salvar, sem aviso (`normalizar`, em `js/goblins/regras.js`). *Reproduzido.*

Vistos na correção dos itens 15 e 21, sem mexer:

22. **Corrigido em 25/12.** **Importar uma ficha com a resposta perdida**: a janela continua aberta, e tocar “Importar” de novo pode criar uma segunda ficha, porque cada toque leva outra identificação (`importarFicha`, em `js/paginas/perfil.js`). A importação de item já trata isso. *Reproduzido.*
23. **Corrigido em 25/12.** **Goblins, arma favorita e magias do Bruxo que não existem mais** também somem da ficha ao salvar (`escolhas`, em `normalizar`). *Reproduzido.*

Vistos na correção dos itens 22 e 23, sem mexer:

24. **Corrigido em 25/12.** **Criar uma ficha com a resposta perdida**, nas janelas de criação da Universal, de Ordem, Oblívio, Vampiro, Goblins, BRUTAL e Tormenta20: a mesma causa do item 22, cada toque leva outra identificação. Ordem II e Hora de Aventura já repetem a mesma. *Reproduzido, e as duas também tinham defeito: ver a seção da correção.*
25. **Corrigido em 25/12.** **Goblins, turminha e equipamento do WarGoblin e começo do Cthulin que não existem mais** também somem ao salvar (`escolhas`, em `normalizar`). *Reproduzido.*

Visto na correção dos itens 24 e 25, sem mexer:

26. **Corrigido em 25/12.** **Goblins, técnica Homebrew concedida pela mesa sem cópia nem biblioteca** (`tecnicasHb`, em `normalizar`) some ao salvar. Não é escolha da criação, e a cópia fica na ficha desde que a mesa a concede: só acontece se a cópia faltar. *Reproduzido.*

Vistos na correção da foto e do item 26, sem mexer:

27. **Corrigido em 26/12.** **Trocar a foto pela ficha, com a conexão falhando**: o site repete o envio sozinho por alguns segundos, e essa repetição ainda pode passar por cima de uma troca feita em outra tela nesse intervalo (`salvar_foto` sem `soSeNaoHouver`). Só o envio da criação ficou protegido. *Lido.*

Visto no refinamento dos itens 16 e 18, sem mexer:

28. **Corrigido em 26/12.** **BRUTAL, duplicar uma ficha com o Desejo revelado na mesa e a marca ainda faltando nela**: a cópia nasce com o Desejo livre. Depois de a original se completar, a cópia sai com ele revelado. *Reproduzido.*

Vistos ao juntar as buscas da campanha, sem mexer:

29. **Corrigido em 26/12.** **Mesas dos sistemas (BRUTAL, Goblins, Hora de Aventura e outras): uma busca que falha na atualização automática** só volta na mudança seguinte daquela mesa. As partes comuns da campanha já se recuperam sozinhas. *Lido.*
30. **Corrigido em 26/12.** **Desempenho: a imagem de quem está na vez** (`ler_imagem_do_turno`) era pedida de novo com frequência, mesmo quando não havia imagem; e a aba Rolagens buscava as rolagens duas vezes.

Vistos ao corrigir a recuperação das buscas, sem mexer:

31. **Corrigido em 26/12.** **Abrir direto a mesa de Goblins, BRUTAL, Tormenta20, Ordem II ou Hora de Aventura, sem ter passado por Personagens**: uma mudança só nas fichas (um PV, por exemplo) não atualiza os números delas na mesa, até a própria mesa mudar ou a aba ser reaberta. Essas abas não estão entre as que carregam a lista (`PRECISAM_DA_MESA`, `campanha.js`). *Lido.*
32. **Corrigido em 26/12.** **Vampiro, crônica aberta**: um personagem recém-vinculado só aparece nela quando a crônica muda ou é reaberta. *Lido.*

Visto ao corrigir as saídas de BRUTAL, sem mexer:

33. **Corrigido em 26/12.** **BRUTAL, “Nova sessão” com uma Sobrevivente fora da campanha**: os usos “uma vez por sessão” dela (Apegos, Arriscar Tudo) não se renovam; se ela voltar nessa sessão, continuam gastos até a próxima. *Lido.*

Vistos ao corrigir a marca antiga que voltava, sem mexer:

34. **Corrigido em 26/12.** **Abrir a campanha no instante em que o mestre muda o nome, a visibilidade ou outra configuração**: a página pode ficar com o que valia antes até a próxima mudança da campanha ou ser recarregada. `ler_campanha` lê os dados e só depois as marcas; quem grava entre as duas leituras entrega a marca nova com o dado velho. *Reproduzido no simulador.* As outras partes são buscadas depois das marcas e não têm isso.
35. **A marca entra no cache antes de a planilha confirmar a gravação** (`marcarMesa` roda antes do `flush()` de `comTrava`): uma página que pergunte e busque nesse intervalo poderia ler o dado velho já com a marca nova. *Hipótese*: o simulador não tem esse intervalo, e só o Google de verdade diria o tamanho dele.

Vistos ao corrigir os pontos temporários e o Motivar de Ordem II, sem mexer (*lidos no código*):

36. **Corrigido em 27/12.** **Ordem II, Ajudar com uma relação, interrompido entre a ficha e a mesa**: a relação fica gasta e repetir é recusado, com o aviso de que a ação parou no meio. O mesmo vale para o dado e a ação extra da relação.
37. **Corrigido em 27/12.** **Ordem II, custos que não olham os temporários**: Arrombar (PV), rituais (PD e PV) e o botão “Elaborar o plano” recusam quem só tem pontos temporários.
38. **Corrigido em 27/12.** **Ordem II, estimulante usado por quem tem a Técnica Medicinal (Alpha)**: somava +1 PD por dado, e o texto da habilidade só fala de PV. (Registrado antes como “Curandeiro do Beta”, por engano: aquela habilidade é outra e nunca somou em itens.)
39. **Corrigido em 27/12.** **Ordem II, histórico do cicatrizante e do estimulante**: o total inclui o Curandeiro, mas a linha do histórico não mostra a parcela (a mensagem mostra).

Visto na auditoria de conteúdo de aventuras, sem mexer:

40. **Corrigido em 27/12.** **Ordem II, ponto de interesse de um pacote editado pelo Mestre** perde a edição na gravação seguinte da mesa (`normalizarPontoV91` descarta `editado`, em `js/ordem2/mesa.js`). *Reproduzido.*

Visto ao corrigir os itens 36 a 39, sem mexer:

41. **Corrigido em 27/12.** **Ordem II, a última unidade de um cicatrizante ou estimulante usada em outra pessoa, interrompida entre as duas fichas**: o item já saiu, repetir é recusado (“acabou”) e quem receberia fica sem a cura. *Reproduzido no motor.*

Visto ao corrigir o item 41:

42. **Corrigido em 27/12.** **Ordem II, item com cargas e mais de uma unidade**: a unidade seguinte entrava vazia, rendia um uso só e a conta ficava em −1. Agora ela entra cheia, e nada fica negativo. Devolver um uso interrompido repõe uma carga só, também na passagem entre unidades.
   - Ficha antiga com carga negativa e unidades sobrando: só esta conta deixava assim, e elas contam como cheias ao ler. Com zero, não dá para distinguir de uma unidade esvaziada à mão: “Usar” fica bloqueado, dizendo para ajustar no modo Edição.
   - Verificado: `executar-ordem2-itens` (65, com e sem o serviço avançado; 5 das novas falham no código de antes), `executar-ordem2` (164), `-gamma` (128), `-unificada` (49), `-procedimentos` (72), `-etapa3` (77), `homebrew-ordem2` (22), `sincronia-fichas` (38). Nada no Google de verdade.
   - Arquivos: `js/ordem2/` (mesa, regras, telas/ficha-o2), `backend/Ordem2.gs`, `testes/executar-ordem2-itens.js`. Colar `Ordem2.gs` de novo; sem `setupRama()` por causa disto.

## Backend desta entrega, para quem atualiza uma vez só

0. Antes de tudo, `testarPlanilha()` num projeto de teste separado, com `Dados.gs` e `Codigo.gs` ([DATABASE](DATABASE.md), “Conferir no Google de verdade”). Se não terminar em “TUDO CERTO”, não atualizar.
1. **Apagar** `Cris.gs` e `Ordem2Pacotes` do projeto. **Criar** `HoraDeAventura.gs` e `HomebrewBiblioteca.gs`.
2. **Colar de novo** `Admin.gs`, `Brutal.gs`, `Campanhas.gs`, `Codigo.gs`, `Dados.gs`, `Feedback.gs`, `Goblins.gs`, `HomebrewPacotes.gs`, `Oblivio.gs`, `Ordem.gs`, `Ordem2.gs`, `Sistemas.gs`, `Tormenta20.gs` e `Vampiro.gs`.
3. Rodar **`setupRama()`** uma vez, também quem já o rodou no meio desta entrega. Se o relatório disser que falta alguma coisa, rodar de novo.
4. Publicar **nova versão da implantação**, e só depois o site. `conferirInstalacao()` diz se faltou algo; até o passo 5 ele lembra que falta rodá-lo.
5. Uns minutos depois de publicar, rodar **`recuperarTextosDeFormulas()`** uma vez, **sempre**, mesmo sem nenhuma fórmula listada (9A). Se disser que falta, rodar de novo. O que ele listar “para conferir” é com quem escreveu.
   Não rodar antes de publicar: a versão antiga, ainda no ar, poderia gravar outra fórmula. Se quiser guardar os dados de antes como estão, fazer uma cópia da planilha antes do passo 1.
6. Quando quiser, no console: `/manutencao campanhas` conta o que campanhas já excluídas deixaram, e `/manutencao limpar-campanhas` recolhe, com confirmação (9B). Não é obrigatório.

## Arquivos tocados

Usos interrompidos em Ordem II, de 27/12 — `js/ordem2/` (mesa, paranormal; telas ficha-o2, o2-comum, o2-paranormal), `backend/Ordem2.gs` (a parte à mão e a gerada); novo `testes/executar-ordem2-itens.js`; `CLAUDE.md`, `docs/` (ORDEM2, API, DATABASE).

Relações interrompidas, temporários, cura e ambientação em Ordem II, de 27/12 — `js/ordem2/` (mesa, motor, paranormal, procedimentos; telas ficha-o2, o2-comum, o2-criar), `js/ui.js`, `backend/Ordem2.gs` (a parte à mão e a gerada); `testes/` (executar-ordem2-gamma, executar-campanha-mesas, executar-criacao, executar-apresentacao-rolagens); `docs/` (ORDEM2, API, DATABASE).

Aventuras retiradas e pistas com documento, de 27/12 — apagados: `backend/Ordem2Pacotes.local.gs`, `testes/executar-ordem2-missoes.js`, `testes/fixtures/ordem2-pacote-sintetico.js`. Novos: `testes/executar-ordem2-procedimentos.js`, `testes/fixtures/` (ordem2-mesas-antigas, viagem-antiga). Alterados: `js/ordem/` (viagens, regras; telas campanha-viagens, ficha-arquivo11, ficha-ordem), `js/ordem2/` (ameacas, catalogo, mesa, procedimentos; telas campanha-o2, ficha-o2, o2-criar, o2-procedimentos), `js/` (ficha, sync, sistemas, suplementos, fichas-nativas, ajuda/artigos, paginas/campanha, paginas/catalogo), `ficha/index.html`; `backend/` (Ordem e Ordem2, gerados em parte; Campanhas, Dados); `css/` (ordem2, viagens, modern20/viagens); `testes/` (executar-as11, viagens-backend, ordem2-backend, servidor-local, `-campanha-avisos`, `-mesas`, `-simultaneas`, `-ordem2-etapa3`, `-etapa4`, `-ferramentas-mestre`, `-gamma`, `-unificada`); `docs/` (ORDEM2, API, DATABASE, PERMISSIONS, ORDEM-REGRAS, CHARACTER_SCHEMA), `README.md`, `CLAUDE.md`, `.gitignore`.

Ferramentas de cena do Mestre em Ordem II, de 26/12 — novo: `testes/executar-ordem2-ferramentas-mestre.js`. Alterados: `js/ordem2/` (procedimentos, mesa, telas/o2-procedimentos), `backend/Ordem2.gs` (gerado), `css/ordem2.css`; `docs/` (ORDEM2, API, DATABASE), `CLAUDE.md`.

Pontos temporários e Motivar de Ordem II, de 26/12 — `js/ordem2/` (motor, mesa, procedimentos), `backend/Ordem2.gs` (gerado, e o histórico das rolagens); `testes/` (executar-ordem2-gamma, executar-campanha-mesas); `docs/ORDEM2.md`.

Ordem II, Playtest Gamma, de 26/12 — novos: `js/ordem2/gamma.js`, `assets/ordem2/` (5 retratos e LEIA-ME), `testes/executar-ordem2-gamma.js`. Alterados: `js/ordem2/` (ameacas, catalogo, evolucao, homebrew-ordem2, mesa, motor, procedimentos, regras) e `telas/` (campanha-o2, ficha-o2, o2-comum, o2-criar, o2-evolucao, o2-paranormal, o2-procedimentos); `js/validacao.js`, `js/creditos.js`, `js/homebrew-adaptadores.js`, `js/pacotes-homebrew.js`, `js/exportar/modelo-ordem.js`, `js/ajuda/` (artigos, tutoriais-sistemas), `js/paginas/` (catalogo, homebrew, homebrew-editor, homebrew-ordem2); `css/ordem2.css`, `css/modern20/ordem2.css`; os `index.html` de personagens, ficha, campanha, catalogo e homebrew; `backend/Ordem2.gs` (gerado), `backend/Codigo.gs`; `assets/ajuda/demos/ordem2.json`; `testes/` (executar, executar-ordem2 e `-etapa3`, `-etapa4`, `-missoes`, `-unificada`, executar-homebrew-ordem2, `-acoes`, `-matriz`, `-sistemas`, executar-campanha-mesas, `-desfechos`, executar-criacao, executar-biblioteca-arvore, campanha-pagina, gerar-demos-ajuda, gerar-ordem2-gs); `docs/` (ORDEM2, HOMEBREW-SISTEMAS, CHARACTER_SCHEMA), `CLAUDE.md`.

Mudança no meio da abertura, de 26/12 — `backend/` (Campanhas, Codigo, Dados); `testes/` (executar-campanha-lote, executar-campanha-simultaneas); `docs/` (CAMPAIGNS, API), `CLAUDE.md`.

Marca antiga que escondia a mudança, de 26/12 — `backend/Campanhas.gs`; `testes/` (executar-campanha-lote, executar-campanha-marcas, desempenho/operacoes, desempenho/cenarios); `docs/` (CAMPAIGNS, API, PERFORMANCE), `CLAUDE.md`.

Rolagens em conexão lenta, de 26/12 — `backend/` (Campanhas, Brutal, Goblins, HoraDeAventura, Ordem2, Tormenta20); `js/paginas/` (campanha, campanha-secoes); `testes/` (executar-campanha-lote, executar-campanha-marcas, executar-backend, desempenho/operacoes); `docs/` (CAMPAIGNS, API, PERFORMANCE), `CLAUDE.md`.

Limpar com respostas antigas a caminho, de 26/12 — `js/paginas/` (campanha, campanha-secoes); `testes/executar-campanha-lote.js`; `docs/CAMPAIGNS.md`, `CLAUDE.md`.

Rolagens buscadas uma vez, de 26/12 — `js/paginas/` (campanha, campanha-secoes); `testes/` (executar-campanha-lote, desempenho/comum, desempenho/cenarios, desempenho/sessao, desempenho/LEIA-ME); `docs/` (PERFORMANCE, CAMPAIGNS), `CLAUDE.md`.

Resposta atrasada da imagem do turno, de 26/12 — `js/paginas/campanha-combate.js`, `testes/executar-imagem-do-turno.js`.

Imagem de quem está com a vez, de 26/12 — novo: `testes/executar-imagem-do-turno.js`. Alterados: `backend/Campanhas.gs`; `js/api.js`, `js/imagens.js`, `js/paginas/` (campanha, campanha-combate); `testes/` (executar-backend, desempenho/comum, desempenho/cenarios, desempenho/LEIA-ME); `docs/` (API, CAMPAIGNS, PERFORMANCE, PERMISSIONS), `CLAUDE.md`.

BRUTAL, recargas de quem está fora, de 26/12 — `js/brutal/mesa.js`, `backend/Brutal.gs` (gerado dele), `testes/executar-brutal-saidas.js`, `docs/BRUTAL.md`, `CLAUDE.md`.

BRUTAL, alvos e saídas, de 26/12 — novo: `testes/executar-brutal-saidas.js`. Alterados: `js/brutal/mesa.js`, `backend/Brutal.gs` (gerado dele), `js/brutal/telas/` (campanha-brutal, ficha-brutal), `js/ajuda/tutorial-brutal.js`; `docs/BRUTAL.md`, `CLAUDE.md`.

As mesas acompanham as fichas, de 26/12 — novo: `testes/desempenho/mesas.js`. Alterados: `js/util.js`, `js/paginas/campanha.js`; `js/vampiro/telas/campanha-vampiro.js`, `js/goblins/telas/campanha-goblins.js`, `js/tormenta20/telas/campanha-t20.js`, `js/brutal/telas/campanha-brutal.js`, `js/ordem2/telas/` (campanha-o2, o2-procedimentos); `testes/` (executar-campanha-lote, dom-minimo, desempenho/comum, desempenho/LEIA-ME); `docs/` (CAMPAIGNS, INTERFACE, PERFORMANCE), `CLAUDE.md`.

Recuperação das buscas, de 26/12 — `js/sincronia.js`, `js/api.js`, `js/util.js`, `js/paginas/` (campanha, campanha-combate, ficha); as mesas: `js/ordem/telas/campanha-` (hexatombe, hacking, perigos, viagens), `campanha-oblivio`, `campanha-vampiro`, `campanha-goblins`, `campanha-brutal`, `campanha-t20`, `campanha-o2`, `campanha-hda`; `brutal-comum`, `o2-comum`, `hda-comum`; `testes/` (executar-campanha-lote, executar-campanha-mesas, executar-sincronia-fichas, executar-hda-telas, campanha-pagina, desempenho/comum, desempenho/cenarios); `docs/` (CAMPAIGNS, PERFORMANCE, API), `CLAUDE.md`.

Buscas juntas, de 26/12 — novos: `testes/executar-campanha-lote.js`, `testes/desempenho/` (LEIA-ME, comum, metro, cenarios, sessao, operacoes). Alterados: `backend/Campanhas.gs`, `backend/Codigo.gs`; `js/api.js`, `js/sincronia.js`, `js/util.js`, `js/paginas/` (campanha, campanha-combate, campanha-secoes); `testes/` (biblioteca-cliente, campanha-pagina); `docs/` (API, CAMPAIGNS, PERFORMANCE), `CLAUDE.md`.

Marcas da mesa, de 26/12 — novo: `testes/executar-campanha-marcas.js`. Alterados: `backend/Campanhas.gs`; `testes/executar-backend.js`; `docs/` (API, CAMPAIGNS, PERFORMANCE), `CLAUDE.md`.

Itens 27 e 28, de 26/12 — novo: `testes/executar-foto.js`. Alterados: `backend/` (Codigo, Brutal, Dados); `js/api.js`, `js/retratos.js`, `js/paginas/` (ficha, ficha-geral); `testes/` (executar-campanha-desfechos, executar-criacao, executar-leituras-simultaneas); `docs/` (API, DATABASE), `CLAUDE.md`.

Refinamento dos itens 16 e 18 — `backend/` (Brutal, Campanhas, Codigo, Admin); `js/historico.js`, `js/api.js`, `js/salvar.js`; `testes/executar-campanha-desfechos.js`; `docs/` (API, DATABASE).

Itens 16, 17 e 18, de 25/12 — novo: `testes/executar-campanha-desfechos.js`. Alterados: `backend/` (Codigo, Campanhas, Brutal; Ordem2 gerado); `js/historico.js`, `js/api.js`, `js/rede.js`; `js/brutal/mesa.js`, `js/brutal/telas/` (brutal-comum, campanha-brutal); `js/ordem2/mesa.js`, `js/ordem2/telas/campanha-o2.js`; `js/goblins/telas/campanha-goblins.js`; `testes/lote-backend.js`; `docs/` (API, DATABASE, CAMPAIGNS), `CLAUDE.md`.

Foto da criação e item 26, de 25/12 — `backend/Codigo.gs`, `backend/Goblins.gs` (gerado); `js/ui.js`, `js/api.js`; `js/goblins/regras.js`, `js/goblins/telas/ficha-goblins.js`; `testes/` (executar-criacao, executar-homebrew-goblins); `docs/` (API, DATABASE), `CLAUDE.md`.

Itens 24 e 25, de 25/12 — novo: `testes/executar-criacao.js`. Alterados: `js/ui.js`, `js/api.js`, `js/paginas/` (personagens, perfil, ficha); as janelas de criação: `ordem-criar`, `oblivio-criar`, `vampiro-criar`, `goblins-criar`, `brutal-criar`, `t20-criar`, `o2-criar`, `hda-criar`;
`js/goblins/regras.js`, `js/goblins/telas/` (goblins-comum, ficha-goblins); `backend/Goblins.gs` (gerado); `testes/` (executar-importacao, executar-tutorial-ordem, executar-tutorial-brutal); `docs/API.md`, `CLAUDE.md`.

Itens 22 e 23, de 25/12 — `js/importar.js`, `js/api.js`, `js/ui.js`, `js/paginas/perfil.js`; `js/goblins/regras.js`, `js/goblins/telas/` (goblins-comum, goblins-criar, ficha-goblins); `backend/Codigo.gs`, `backend/Goblins.gs` (gerado); `testes/executar-importacao.js`; `docs/DATABASE.md`, `CLAUDE.md`.

Itens 15 e 21, de 25/12 — novo: `testes/executar-importacao.js`. Alterados: `js/validacao.js`, `js/importar.js`, `js/ajuda/artigos.js`; `js/goblins/regras.js`, `js/goblins/telas/` (ficha-goblins, goblins-criar), `js/exportar/modelo-goblins.js`; `backend/Goblins.gs` (gerado);
`testes/executar-homebrew-goblins.js`; `docs/CHARACTER_SCHEMA.md`, `CLAUDE.md`.

Três correções de 25/12 — alterados: `css/ficha.css`, `css/modern20/` (componentes, ficha); `js/ordem2/telas/campanha-o2.js`; `js/goblins/regras.js`, `js/goblins/telas/` (ficha-goblins, campanha-goblins); `backend/Goblins.gs` (gerado);
`testes/` (executar-goblins, executar-homebrew-goblins, executar-campanha-mesas, goblins-backend).

Correções de interface de 25/12 — novo: `testes/executar-avisos-pilha.js`. Alterados: `js/ui.js`, `js/admin/console.js`, `js/paginas/` (ficha, ficha-inventario, ficha-progressao, personagens); `css/` (componentes, ficha, admin, ajuda, hda-ficha), `css/modern20/` (componentes, ficha);
`testes/executar-biblioteca-janelas.js`; `docs/INTERFACE.md`, `README.md`, `CLAUDE.md`.

Rodada 9B — novos: `testes/executar-campanha-exclusao.js`, `-simultaneas.js`, `-avisos.js`, `-mesas.js`, `-filas.js`, `testes/campanha-cenario.js`, `testes/campanha-pagina.js`. Alterados: `backend/` (Admin, Brutal, Campanhas, Codigo, Dados, Goblins,
HomebrewPacotes, HoraDeAventura, Oblivio, Ordem, Ordem2, Tormenta20, Vampiro); `js/` (admin/comandos, api, combate-fila, fila, historico, rede, suplementos, ui, util, hda/mesa, oblivio/regras, ordem/viagens, ordem2/mesa, tormenta20/regras); as telas de campanha e de mesa em `js/paginas/`
(campanha, campanhas, campanha-combate, campanha-personagens, campanha-secoes) e em `js/{brutal,goblins,hda,oblivio,ordem,ordem2,tormenta20,vampiro}/telas/`; `css/componentes.css`, `css/modern20/componentes.css`; `testes/` (as5-backend, biblioteca-cliente,
dados-backend, executar-backend, executar-conta-exclusao, executar-sincronia-fichas, oblivio-backend, servidor-local); `docs/` (API, CAMPAIGNS, DATABASE, INTERFACE, PERFORMANCE, PERMISSIONS, SISTEMAS), `README.md`, `CLAUDE.md`.

Rodada 9A — novos: `testes/executar-textos-planilha.js`, `testes/executar-leituras-simultaneas.js`. Alterados: `backend/` (Dados, Codigo, Campanhas, Admin, HomebrewPacotes, Sistemas, Ordem, Ordem2, Oblivio, Vampiro, Goblins, Brutal,
HoraDeAventura, Tormenta20); `js/imagens.js`, `js/paginas/campanha-secoes.js`; `testes/` (apps-script-simulado, servidor-local, biblioteca-cenario, admin-backend, ordem-manual-backend, lote-backend, executar-organizacao-integridade,
executar-biblioteca-servidor, executar-backend, executar-conta-exclusao, medir); `docs/` (DATABASE, API, PERMISSIONS, PERFORMANCE, INTERFACE), `README.md`, `CLAUDE.md`.

Pedido 1: `css/componentes.css`.

Pedido 2 — novos: `js/hda/` (catalogo, acoes, proezas, bestiario, motor, regras, mesa,
homebrew-hda, carregar e `telas/`), `css/hda.css`, `css/modern20/hda.css`,
`js/exportar/modelo-hda.js`, `backend/HoraDeAventura.gs`, `assets/sistemas/hda-capa*.webp`,
`assets/ajuda/demos/hda.json`, `docs/HDA.md`, `testes/executar-hda.js`, `testes/hda-backend.js`,
`testes/gerar-hda-gs.js`. Alterados: `backend/` (Sistemas, Dados, Campanhas, Codigo,
HomebrewPacotes); `js/` (sistemas, ficha, api, sync, ui, retratos, criaturas, fichas-nativas,
campanha-painel, homebrew-adaptadores, homebrew-recursos, homebrew-versoes, pacotes-homebrew,
exportar/motor, ajuda/artigos, ajuda/demos, ajuda/tutoriais-sistemas, paginas/campanha,
paginas/catalogo, paginas/homebrew, paginas/homebrew-editor,
paginas/homebrew-criatura-sistemas, paginas/personagens); páginas `campanha/`, `catalogo/`,
`ficha/`, `homebrew/`, `personagens/`; `css/componentes.css`; as fichas de exemplo dos outros
sistemas (schema 42); `docs/` (AJUDA, API, CAMPAIGNS, CHARACTER_SCHEMA, DATABASE,
HOMEBREW-COBERTURA, HOMEBREW-SISTEMAS, PERMISSIONS, SISTEMAS); testes (`casos`, `executar-as7`,
`-as9`, `-as11`, `-backend`, `-catalogo`, `-criaturas-pagina`, `-exportar`, `-pastas`,
`-progressao`, `-suplementos`, `exportar-amostras`, `gerar-demos-ajuda`, `servidor-local`).

Pedido 3 — novos: `css/hda-ficha.css`, `assets/hda/ficha/`.
Alterados: `js/hda/` (motor, regras, mesa,
carregar e as telas), `css/hda.css`, `js/exportar/modelo-hda.js`, `js/exportar/motor.js`,
`js/sync.js`, `js/paginas/personagens.js`, `ficha/index.html`,
`assets/ajuda/demos/hda.json`, `backend/HoraDeAventura.gs`, `docs/` (HDA, API, CAMPAIGNS,
CHARACTER_SCHEMA, DATABASE, PERMISSIONS), testes (`executar-hda`, `hda-backend`, `casos`,
`executar`, `executar-exportar`, `exportar-amostras`, `executar-tema`).

Pedido 4:
- Novo: `js/hda/telas/hda-painel.js`. A folha `ficha-hda-folha.js` do pedido 3 saiu.
- Reescritos: `js/hda/telas/ficha-hda.js`, `js/hda/telas/hda-rolagem.js`, `css/hda-ficha.css`.
- Alterados:
  - `js/hda/regras.js` (`acrescentarProeza`) e `js/hda/carregar.js`;
  - telas de HdA: `hda-comum.js`, `campanha-hda.js`, `hda-criar.js`;
  - `js/sistemas.js` (aba Personagem e diário);
  - `js/exportar/modelo-hda.js` (só o comentário);
  - `js/ajuda/tutoriais-sistemas.js`;
  - páginas: `ficha/index.html`, `campanha/index.html`;
  - `backend/HoraDeAventura.gs` (regenerado);
  - `testes/executar-hda.js`;
  - `docs/` (HDA, INTERFACE).

Pedido 7:
- Novos: `sobre/index.html`, `js/creditos.js`, `js/paginas/sobre.js`, `css/sobre.css`,
  `css/modern20/sobre.css`, `assets/equipe/LEIA-ME.md`, `testes/executar-sobre.js`.
- Alterados: `js/app.js`, `js/ui.js`, `js/paginas/home.js`, `js/historico.js`,
  `js/paginas/ficha-rolagens.js`, `css/layout.css`, `css/home.css`, `css/modern20/home.css`,
  `css/componentes.css`, `docs/` (INTERFACE, API), testes (`executar-apresentacao-rolagens`,
  `-tema`, `-feedback`, `-movimento`).

Pedido 8:
- Novos: `testes/dom-minimo.js`, `testes/executar-hda-telas.js`.
- Alterados: `js/hda/regras.js`, `js/hda/mesa.js`, todas as telas de `js/hda/telas/`,
  `css/hda-ficha.css`, `css/hda.css`, `js/feedback.js`, `js/paginas/ficha.js`,
  `testes/executar-feedback.js`, `backend/HoraDeAventura.gs` (regenerado), `docs/HDA.md`,
  `CLAUDE.md` (lista de testes).

Pedido 9:
- Novo: `testes/executar-sincronia-fichas.js`.
- Alterados: `js/sincronia.js`, `js/brutal/telas/brutal-comum.js`,
  `js/ordem2/telas/o2-comum.js`, `js/hda/telas/hda-comum.js`, `docs/HDA.md`, `CLAUDE.md`.

Pedidos 10 e 11:
- Novos: `testes/preparar-arte-hda.py`, `assets/hda/emblemas/`, `assets/hda/glifos/`,
  `assets/hda/estados/`, `assets/fonts/WalterTurncoat-Regular.ttf` e `WalterTurncoat-LICENSE.txt`.
  O que a 4B tinha criado em `assets/hda/cena/` e `icones/` saiu, com o gerador.
- Alterados: todas as telas de `js/hda/telas/`, `js/hda/carregar.js`, `css/hda-ficha.css` e
  `css/hda.css` (reescritos), `css/modern20/hda.css`, `js/sistemas.js`, `js/paginas/ficha.js`,
  `ficha/index.html`, `campanha/index.html`, testes (`executar-hda-telas`, `-tema`), `docs/` (HDA,
  INTERFACE), `README.md`, `assets/fonts/LEIA-ME.md`.

Pedido 12:
- Novo: `testes/executar-hda-acoes.js`.
- Alterados: `js/hda/` (acoes, proezas, motor, regras, mesa; telas `ficha-hda`, `hda-rolagem`,
  `campanha-hda`), `css/hda-ficha.css`, `css/hda.css`, `js/sistemas.js`, `js/paginas/ficha.js`,
  `js/exportar/modelo-hda.js`, `backend/HoraDeAventura.gs` (regenerado), testes (`executar-hda`,
  `-hda-telas`, `hda-backend`), `docs/` (HDA, INTERFACE, API), `CLAUDE.md` (lista de testes).

Pedido 13:
- Alterados: `js/hda/mesa.js`, telas `hda-rolagem`, `hda-painel`, `ficha-hda` e `campanha-hda`,
  `css/hda.css`, `css/hda-ficha.css`, `js/ajuda/tutoriais-sistemas.js`, `backend/HoraDeAventura.gs`
  (parte escrita à mão e cópia do motor), testes (`executar-hda-telas`, `hda-backend`), `docs/` (HDA,
  INTERFACE, API).

Pedido 14:
- Apagados: `js/importar-cris.js`, `js/importar-cris-tela.js`, `backend/Cris.gs`, `testes/executar-cris.js`,
  `testes/cris-backend.js`, `testes/fixtures/cris/` (cinco arquivos).
- Novos: `testes/executar-fichas-importadas.js`, `testes/fichas-importadas.js`, `testes/importadas-backend.js`,
  `testes/fixtures/importadas/` (11 fichas fictícias).
- Alterados: `perfil/index.html`, `js/paginas/perfil.js`, `css/perfil.css`, `css/componentes.css`,
  `css/modern20/componentes.css`, `js/api.js`, `js/importar.js`, `js/ajuda/artigos.js`,
  `js/ordem/progressao.js`, `js/ordem/regras.js` (comentário), telas `ficha-ordem` e `ordem-escolhas` (nome
  de classe), `backend/Codigo.gs`, comentários em `Feedback.gs`, `Oblivio.gs` e `Ordem2.gs`,
  `testes/medicao-fichas.js`, `testes/servidor-local.js`, `testes/executar-backend.js`, `README.md`,
  `CLAUDE.md` (lista de testes), `docs/` (API, CHARACTER_SCHEMA, ORDEM-REGRAS, INTERFACE, PERFORMANCE, ORDEM2).

Pedido 15:
- Alterados: `js/paginas/personagens.js`, `js/personagens-organizacao.js`, `css/layout.css`, `css/personagens.css`,
  `css/modern20/layout.css`, `css/modern20/personagens.css`, `js/ajuda/artigos.js`, `testes/executar-pastas.js`,
  `testes/executar-tema.js` (onde fica o controle de Exibição), `README.md`, `docs/INTERFACE.md`.

Pedido 16:
- Novo: `js/pastas-tela.js` (a tela das pastas, tirada de `js/paginas/personagens.js`).
- Alterados: `backend/Codigo.gs`, `backend/Dados.gs`, `js/api.js`, `js/preferencias.js`, `js/ui.js`,
  `js/personagens-organizacao.js`, `js/paginas/` (homebrew, homebrew-criatura,
  homebrew-criatura-sistemas, homebrew-progressao, homebrew-editor, homebrew-classe, homebrew-origem-trilha,
  homebrew-raca-t20, homebrew-origem-divindade-t20, homebrew-pacotes, personagens, perfil, catalogo,
  criaturas-biblioteca, ficha-habilidades, ficha-inventario, ficha-rituais, ficha-progressao), `js/importar.js`,
  `js/homebrew-imagem.js`, `js/homebrew-adaptadores.js`, `js/ordem/telas/ficha-ordem.js`,
  `homebrew/index.html`, `personagens/index.html`, `css/homebrew.css`, `css/layout.css`,
  `css/modern20/homebrew.css`, `js/ajuda/artigos.js`, testes (`pastas-backend`, `executar-backend`,
  `-pastas`, `-tema`, `-movimento`), `docs/` (API, DATABASE, PERMISSIONS, INTERFACE, PERFORMANCE,
  HOMEBREW-SISTEMAS), `README.md`.

Pedido 17:
- Novos: `js/ordem/telas/ficha-item.js`, `css/ordem-item.css`, `css/modern20/ordem-item.css`, `testes/executar-ordem-item.js`.
- Alterados: `ficha/index.html`, `js/paginas/ficha-inventario.js`, `js/paginas/ficha.js`, `js/ordem/telas/` (ficha-ordem,
  ficha-grade, ficha-maldicoes, ficha-idade, ficha-arquivo2, 3, 4, 5, 6, 7 e 9), `css/ficha.css`, `css/modern20/ficha.css`,
  `testes/arrastar.html`, `CLAUDE.md`, `docs/` (INTERFACE, ORDEM-REGRAS, FICHA-ORDEM).

Pedido 18:
- Alterados: `js/ordem/regras.js`, `js/ordem/telas/ficha-ordem.js`, `js/sync.js`, `js/exportar/modelo-ordem.js`,
  `css/ficha.css`, `testes/executar-mesa-regras.js`, `docs/` (CHARACTER_SCHEMA, FICHA-ORDEM).

Refinamento dos pedidos 17 e 18: `js/ordem/telas/` (ficha-item, ficha-ordem), `js/ordem/regras.js`, `js/ui.js` (símbolos),
  `js/exportar/modelo-ordem.js`, `css/ordem-item.css`, `css/modern20/ordem-item.css`, `css/ficha.css`, testes
  (`executar-ordem-item`, `-mesa-regras`, `-exportar`), `docs/` (INTERFACE, FICHA-ORDEM).

Pedido 19:
- Novos: `js/paginas/ficha-edicao.js`, `css/edicao-universal.css`, `css/modern20/edicao-universal.css`, `testes/executar-edicao-universal.js`.
- Alterados: `ficha/index.html`, `js/paginas/` (ficha, ficha-geral, ficha-pericias, ficha-regras-teste, ficha-habilidades,
  ficha-rituais, ficha-inventario), `js/` (sistemas, sync, util), `js/ajuda/` (artigos, tutorial-inicial, tutorial-universal),
  `css/` (ficha, densidade, modern20/ficha: regras sem uso retiradas), `testes/arrastar.html`, `CLAUDE.md`, `docs/INTERFACE.md`.
- Pendências de Ordem I: `js/ordem/regras.js`, `js/ordem/telas/` (ficha-ordem, ficha-item), `js/exportar/modelo-ordem.js`, testes
  (`executar-mesa-regras`, `-exportar`), `docs/FICHA-ORDEM.md`.

Pedido 20: `js/ordem/` (poderes, regras, progressao, opcionais, ramificacao, arquivo4, arquivo5, arquivo6), `js/ordem/telas/`
  (ficha-item, ficha-ordem, ordem-escolhas, ficha-arquivo2, ficha-arquivo3, ficha-origens, ficha-consumo), `js/ajuda/artigos.js`,
  `docs/ORDEM-REGRAS.md`, testes (`casos`, `executar-rolagens-efeitos`, `-ordem-item`).

Correção dos pedidos 19 e 20: `js/` (dados, testes-universais, ficha, sync), `js/paginas/` (ficha-edicao, ficha-geral, ficha-regras-teste,
  ficha-habilidades, homebrew-origem-trilha), `js/ordem/` (poderes, progressao, homebrew-ordem, biblioteca, companheiro), `js/ordem/telas/`
  (ficha-ordem, ordem-escolhas), `css/` (ficha, edicao-universal), testes (`executar-edicao-universal`, `-homebrew-ordem`,
  `-fichas-importadas`, `-rolagens-efeitos`, `dom-minimo`), `docs/` (CHARACTER_SCHEMA, INTERFACE, ORDEM-REGRAS).

Refinamento dos pedidos 19 e 20: novos `js/paginas/ficha-referencias.js`, `testes/executar-afinidade-aquisicoes.js`; alterados `ficha/index.html`,
  `js/` (dados, ficha, progressao, salvar, sync, testes-universais), `js/paginas/` (ficha, ficha-edicao, ficha-geral, ficha-pericias,
  ficha-regras-teste, progressao-editor), `js/ordem/` (progressao, homebrew-ordem, opcionais), `js/ordem/telas/` (ficha-ordem, ordem-escolhas),
  `js/ajuda/artigos.js`, `css/` (componentes, edicao-universal), `testes/executar-edicao-universal.js`, `CLAUDE.md`, `docs/` (os mesmos três).

Integridade dos pedidos 19 e 20: `homebrew/index.html`, `js/` (testes-universais, sync, salvar, progressao), `js/paginas/` (ficha-edicao,
  ficha-referencias, ficha-progressao, progressao-editor), `js/ordem/` (progressao, homebrew-ordem), `js/ordem/telas/` (ficha-ordem, ordem-escolhas),
  testes (`executar-edicao-universal`, `-afinidade-aquisicoes`), `docs/` (os mesmos três).

Pedido 21:
- Novos: `js/ordem-manual.js`, `js/gesto-icones.js`, `js/personagens-icones.js`, `css/personagens-icones.css`,
  `css/modern20/personagens-icones.css`, `testes/executar-ordem-manual.js`, `testes/ordem-manual-backend.js`.
- Alterados: `backend/Dados.gs`, `backend/Codigo.gs`, `personagens/index.html`, `js/` (api, ui, pastas-tela), `js/paginas/personagens.js`,
  `js/ajuda/artigos.js`, testes (`executar-backend`, `-tema`), `CLAUDE.md`, `README.md`, `docs/` (API, DATABASE, INTERFACE, PERMISSIONS).
- Refinamento 6C: `backend/Dados.gs`, `backend/Codigo.gs`, `js/` (ordem-manual, personagens-icones, api), `js/paginas/personagens.js`, testes (novo
  `executar-organizacao-integridade`; `executar-ordem-manual`, `ordem-manual-backend`, `apps-script-simulado`, `servidor-local`), `CLAUDE.md`,
  `README.md`, `docs/` (API, DATABASE).
- Ajuste final do 21: `js/ordem-manual.js`, `backend/Codigo.gs`, `js/personagens-icones.js`, testes (novo `executar-organizacao-crescimento`;
  `executar-organizacao-registro`), `CLAUDE.md`, `docs/API.md`.
- Refinamento 6D: `backend/Dados.gs`, `backend/Codigo.gs`, `js/personagens-icones.js`, `js/api.js`, `js/paginas/personagens.js`, testes (novo
  `executar-organizacao-registro`; `executar-organizacao-integridade`, `ordem-manual-backend`, `apps-script-simulado`, `servidor-local`), `CLAUDE.md`,
  `docs/` (API, DATABASE).

Pedido 22:
- Novos: `backend/HomebrewBiblioteca.gs`; `js/` (homebrew-biblioteca, homebrew-organizador, homebrew-acervo, homebrew-arvore, homebrew-arvore-tela, homebrew-gestos,
  homebrew-dialogos, homebrew-itens, homebrew-leve); `css/homebrew-biblioteca.css`, `css/modern20/homebrew-biblioteca.css`; testes (`biblioteca-cenario` e
  `executar-biblioteca-arvore`, `-integridade`, `-servidor`, `-organizador`, `-acervo`, `-pagina`).
- Alterados: `backend/` (Codigo, Dados, HomebrewPacotes); `homebrew/index.html`; `js/paginas/` (homebrew, homebrew-editor, homebrew-pacotes, personagens); `js/` (api, preferencias, ui,
  ordem-manual, gesto-icones, homebrew-imagem); `js/ordem/homebrew-ordem.js`; `js/ajuda/artigos.js`; testes (`executar-backend`, `-pastas`, `-tema`, `-ordem-manual`, `-homebrew-ordem`,
  `-organizacao-integridade`, `-organizacao-registro`, `-organizacao-crescimento`, `pastas-backend`, `apps-script-simulado`, `servidor-local`); `CLAUDE.md`, `README.md`, `docs/` (API,
  DATABASE, INTERFACE, PERFORMANCE, PERMISSIONS, SISTEMAS, HOMEBREW-SISTEMAS, HOMEBREW-PACOTES).
- Encolhidos, porque só Personagens os usa agora: `js/pastas-tela.js`, `js/personagens-organizacao.js`, `js/personagens-icones.js` (só comentários), `css/homebrew.css` e
  `css/modern20/homebrew.css` (as regras da lista antiga).
- Refinamento 7C: `backend/` (Codigo, HomebrewBiblioteca, HomebrewPacotes; Dados, só um comentário); `js/` (api, ui, homebrew-arvore, homebrew-acervo, homebrew-organizador, homebrew-biblioteca, homebrew-dialogos,
  homebrew-imagem); `js/paginas/` (homebrew, homebrew-editor, homebrew-classe, homebrew-criatura, homebrew-criatura-sistemas, homebrew-origem-trilha, homebrew-origem-divindade-t20, homebrew-raca-t20, homebrew-progressao,
  ficha-habilidades, ficha-inventario, ficha-progressao); `js/ordem/telas/ficha-ordem.js`; `css/homebrew-biblioteca.css`; `js/ajuda/artigos.js`; testes (novos `executar-biblioteca-decisoes` e `-janelas`; alterados
  `biblioteca-cenario`, as outras seis da biblioteca, `pastas-backend` e `goblins-backend`, que falhava às vezes por sorteio); `CLAUDE.md`, `README.md`, `docs/` (API, DATABASE, HOMEBREW-PACOTES, INTERFACE,
  PERFORMANCE, PERMISSIONS).
- Refinamento 7D: `backend/` (Codigo, Dados, HomebrewBiblioteca, HomebrewPacotes, Admin); `js/` (api, ui, homebrew-acervo, homebrew-biblioteca, homebrew-imagem, `admin/comandos`); `js/paginas/` (homebrew-pacotes, ficha-habilidades,
  ficha-inventario, ficha-progressao, ficha-rituais); `js/ordem/telas/ficha-ordem.js`; `css/componentes.css` (o aviso com botão); testes (novos `biblioteca-cliente`, `executar-biblioteca-repeticoes` e `executar-pacotes-integridade`;
  alterados `biblioteca-cenario`, `executar-biblioteca-decisoes`, `-pagina`, `-servidor`, `executar-tema`, `pastas-backend`, `servidor-local`); `CLAUDE.md`, `README.md`, `docs/` (API, DATABASE, HOMEBREW-PACOTES, INTERFACE,
  PERFORMANCE, PERMISSIONS).

- Refinamento 7E (pedidos 22 e 23): `backend/Admin.gs`; `js/` (api, ui, `admin/console`); `js/paginas/` (catalogo, criaturas-biblioteca, ficha, ficha-habilidades, ficha-inventario, ficha-progressao, ficha-rituais, homebrew, personagens);
  `js/ordem/telas/ficha-ordem.js`; testes (novos `executar-biblioteca-avisos` e `biblioteca-fluxos`; alterados `biblioteca-cliente`, `dom-minimo`, `executar-biblioteca-pagina`, `-repeticoes`, `executar-conta-exclusao`); `CLAUDE.md`, `README.md`,
  `docs/` (API, HOMEBREW-SISTEMAS, INTERFACE, PERFORMANCE, PERMISSIONS).

Pedido 23: `backend/Admin.gs`; `js/admin/` (comandos, console); testes (novo `executar-conta-exclusao`; alterados `admin-backend` e `executar-admin`); `CLAUDE.md`, `README.md`, `docs/` (API, DATABASE, PERFORMANCE, PERMISSIONS).

## Fechamentos

<!-- Ao fechar: “vX.Y.Z CODINOME — commit abc1234 — DD/MM/AAAA”, e a Situação
     passa a “fechada”. Um novo pedido zera as seções acima com o modelo. -->

- v11.0 CONSTELAÇÃO — commit `v11.0 CONSTELAÇÃO` (o próprio commit que traz este
  arquivo; o hash está no `git log`) — 27/12/2026. Pedidos 1 a 23 e as rodadas
  seguintes, com a Nota do dev literal da pessoa em `notaDev`.
  - **Classe: major.** Sete evoluções independentes: Hora de Aventura;
    biblioteca de Homebrew; Personagens no celular; edição da Universal;
    inventário e afinidade em Ordem; Ordem II no Gamma com as ferramentas do
    Mestre; leitura das rolagens. Passou de cinco, então reavaliei.
  - Primeiro concluí 10.1 com destaque, porque cada uma muda a própria área. A
    pessoa questionou, e a reavaliação mudou a conclusão: juntas, refazem
    fluxos principais (organizar as criações, achar e organizar as fichas no
    celular, editar a Universal, criar e jogar Ordem II) e trazem uma jornada
    completa nova, da criação à mesa. Oblívio, Vampiro, Goblins e Ordem II também
    abriram major. O número de sistemas, sozinho, não decidiu.
  - Backend: a seção “Backend desta entrega”, acima.
  - Todas as suítes `testes/executar*.js` passaram no fechamento (inclusive o
    servidor de testes). Nada foi testado no Google de verdade.

- v10.0 TRILHA — commit `v10.0 TRILHA` (o próprio commit que traz este
  arquivo; o hash está no `git log`) — 12/12/2026. Pedidos 1 a 42, com a Nota
  do dev literal da pessoa em `notaDev`.
  - **Classe: major.** Agrupando os pedidos, há nove evoluções independentes,
    sete delas de nível minor: progressão personalizada; regras de teste,
    referências e campos da Universal; regras da mesa, exceções, revisão e
    registros em Ordem; efeitos com rolagem, suplementos e filtros em Ordem;
    cursos e tutorial inicial; revisão de interface em todo o app; console
    administrativo. Por passar do limiar de cinco, reavaliei.
  - Primeiro pesei 9.29 com destaque, porque os fluxos continuam os mesmos.
    A pessoa questionou, e a reavaliação mudou a conclusão. Os pedidos 20 a 34
    reorganizaram, juntos, as fichas dos oito sistemas, a criação, Campanhas e
    a navegação (listas, abas, Home, Perfil, Ajuda), nos dois estilos. É o
    caso que a política descreve como major: "mudanças coordenadas em fichas,
    campanhas e navegação que reorganizam a experiência principal". Com isso,
    a ficha Universal passa a ser montável de verdade (regras e progressão), e
    quem entra pela primeira vez aprende por cursos. A diferença percebida
    antes e depois atinge todas as jornadas, e não só uma área.
  - Volume e número de pedidos não pesaram.
  - Backend: `Codigo.gs`, `Dados.gs`, `Ordem.gs`, `Campanhas.gs`, `Admin.gs`
    (novo), `setupRama()` e nova versão da implantação; o console é opcional
    (`configurarAdministrador()`).
  - Todas as suítes `testes/executar*.js` passaram no fechamento (inclusive o
    servidor de testes). `testes/__pycache__/` ficou fora do commit.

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
