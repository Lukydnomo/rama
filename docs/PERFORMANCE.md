# Desempenho

## v2.46 — menos trabalho na tela, no salvamento, entre abas e no Sheets

Cinco frentes, cada uma medida antes e depois **no mesmo cenário**. A referência
"antes" é a v2.45.0 (commit `ede1b1a`), guardada com `git archive` e servida ou
carregada lado a lado com a atual. Três tipos de número aparecem abaixo, e eles não
se misturam:

- **contagem do simulador** (`testes/medir.js`, `testes/executar-coordenacao.js`,
  `testes/medir-salvamento.js`): viagens ao Sheets, células, envios, perguntas.
  Propriedade do código, não do ambiente — o simulador não tem latência;
- **navegador local** (`testes/medir-interface.js` contra `testes/servidor-local.js`):
  redesenhos, nós de DOM inseridos e milissegundos de JavaScript nesta máquina, com o
  backend simulado. Tempos variam entre máquinas e execuções;
- **implantação**: nenhum número desta seção veio de uma implantação real do Apps
  Script. O roteiro para medir lá está em "Validar numa implantação", abaixo.

Menos viagens num simulador não são, por si, a mesma porcentagem de tempo a menos no
Google.

### 1. Atualizar só o que mudou (js/paginas/ficha.js)

A ficha passou a ser desenhada em cinco **regiões** — topo, avisos, bloco superior,
tira de abas e seção aberta —, cada uma num invólucro `display: contents` (a caixa
visual é a mesma). `desenhar()` monta as cinco e continua sendo o caminho das mudanças
estruturais (modo, tipo, permissões, versão nova do servidor, módulos). `atualizar()`
troca só as regiões pedidas:

| mudança | regiões refeitas |
|---|---|
| trocar de seção | abas + seção |
| recurso, condição, efeito, cena, ação de recurso (estado de jogo) | bloco + seção — a seção é poupada quando não depende disso (Anotações) |
| `ctx.redesenhar()` das seções | bloco + abas + seção (o rótulo de Rituais e os módulos mudam a tira) |
| nome, campanha | `atualizarTitulo()`, no lugar |

Na ficha de Ordem, desde a v6.4, o bloco superior é só a identificação e o resumo de
sessão; atributos, recursos, condições e defesa moram na aba Geral, que é refeita junto
(estado de jogo). O ajuste manual de um recurso continua sem redesenho: o resumo e a
barra acompanham no lugar (`sincronizarRecursos`).

O bloco superior é a menor unidade que se refaz: atributos podem depender de condições
(dados de teste), e granular mais exigiria uma segunda implementação das regras para
saber o que mudou. Foco, seleção, texto ainda não confirmado e recolhíveis abertos são
lembrados e devolvidos — no desenho completo também (antes, um redesenho fechava o que
estava aberto). Campos sem `data-foco` são achados pela posição (região, tipo, rótulo e
ordem entre os iguais), porque `UI.campo` gera um `id` novo a cada desenho.

Ficha de Ordem do Jeff (retrato do CRIS + 5 itens, 8 rituais, condições ativas),
dona, aba na frente, 3 repetições, mesma máquina, v2.45 → v2.46:

| cenário | redesenhos completos | nós inseridos | ms (JS) | gravações |
|---|---|---|---|---|
| ajuste manual + e − no PV | 0 → 0 | 402 → 402 | 10,5 → 13,1 | 1 → 0 |
| Dano e Cura no PV | 6 → 0 | 1593 → 1359 | 45 → 34 | 1 → 1 |
| Nova cena (com a confirmação) | 3 → 0 | 780 → 663 | 10,5 → 9,9 | 1 → 1 |
| Dano e Cura com Perícias aberta | 9 → 0 | 7026 → 6141 | 133 → 113 | 1 → 1 |
| Dano e Cura com Anotações aberta | 9 → 0 | 2679 → 1398 | 59 → 42 | 1 → 1 |
| trocar 3 abas | 9 → 0 | 5628 → 3675 | 95 → 56 | 0 → 0 |

Conferido no navegador: depois de várias atualizações parciais, o texto da ficha é
idêntico ao de um desenho completo do mesmo estado (cinco abas); recolhíveis abertos
continuam abertos (na v2.45 fechavam); a rolagem fica; o campo em edição mantém foco,
seleção e texto não confirmado; o modo Leitor sai só de leitura nas regiões trocadas;
página inteira e painel da campanha (`?painel=1`).

### 2. Um cálculo por ciclo (js/ordem/regras.js, js/ordem/progressao.js)

O estado da progressão tinha um cache por **assinatura** — um `JSON.stringify` de
metade da ficha a cada pergunta. Um desenho perguntava centenas de vezes (cada
atributo, cada perícia, cada modificador). Agora `RAMAOrdemRegras.ciclo(fn)` abre um
ciclo de cálculo em volta de cada desenho: dentro dele, o estado da progressão, a lista
de modificadores e `calcular()` são feitos uma vez para a mesma ficha e reaproveitados
pela **identidade** e por uma marca de referências e números (nada serializado). O
ciclo acaba com o desenho — então nunca há valor de antes de uma mudança local, salva
ou não, e não há invalidação para lembrar. Fora de um ciclo, nada muda.

| medida (Deno, carga de um desenho com a aba Perícias) | sem ciclo | com ciclo |
|---|---|---|
| tempo | ~3,5 ms | ~0,8 ms |
| `JSON.stringify` | 624 | 4 |

No navegador, o mesmo desenho reaproveita a progressão centenas de vezes por
atualização (`RAMAMedicao`: `progressao.reaproveitada`). `testes/executar-fichas-importadas.js`
confere, em duas fichas importadas, que valores e composições são idênticos
dentro e fora do ciclo, e que uma lista ou um recurso trocado no meio do ciclo é
recalculado.

### 3. O salvamento (js/salvar.js, js/config.js)

| o quê | antes | agora |
|---|---|---|
| espera para juntar alterações | 400 ms | 800 ms (`DEBOUNCE_MS`) |
| prazo máximo desde a 1ª alteração pendente | nenhum (digitar sem parar adiava para sempre) | 4 s (`DEBOUNCE_MAXIMO_MS`) |
| alteração durante uma gravação | subia imediatamente depois dela | espera a vez, com o mesmo prazo |
| conteúdo igual ao que o servidor tem (só `atualizadoEm` mudou) | gravava | não grava; volta a "Salvo" |
| cópia do que vai | `structuredClone` | a mesma serialização da comparação |

`testes/medir-salvamento.js` roda o salvar.js de verdade (e o da v2.45) com relógio
virtual, servidor de 900 ms e sequências fixas:

| sequência | v2.45 | 800 ms + 4 s (v2.46) | latência média → máxima (v2.46) |
|---|---|---|---|
| digitar uma anotação, com pausas (98 teclas) | 22 envios | 9 | 1,5 s → 4,0 s |
| texto contínuo, 12 s sem parar | 1 (12,3 s pendente) | 3 | 2,1 s → 4,0 s |
| 8 cliques no recurso, a cada 600 ms | 6 | 2 | 2,1 s → 4,0 s |
| 8 cliques rápidos, a cada 250 ms | 1 | 1 | 1,7 s → 2,6 s |
| 6 campos, a cada 2–3 s | 6 | 6 | 0,8 s → 0,8 s |
| marcar e desmarcar | 1 | 0 | — |
| **total** | **37** | **21** | |

1000 ms juntaria um pouco mais (19), com cada campo isolado esperando 1 s; 800 ms foi o
equilíbrio. "Salvar agora", fechar a aba, esconder a página e aplicar um tema continuam
chamando `agora()`, sem espera. A ficha inteira vai a cada envio, então juntar nunca
funde ações: dois gastos registrados viram um envio com os dois registros. Revisão,
conciliação, repetição com o mesmo id de operação, indicadores e o aviso de saída com
pendência não mudaram (`testes/executar-frontend.js`).

### 4. Entre abas do mesmo navegador (js/coordenacao.js)

`BroadcastChannel` divide o resultado de **leituras equivalentes** — a pergunta da
sincronização da campanha (`sinc:<campanha>`) e a vigia da ficha compartilhada
(`acesso:<personagem>`):

- antes de perguntar, a aba usa a resposta de outra se ela for mais nova que 90% do
  próprio intervalo;
- se outra aba anunciou que está perguntando, espera a resposta dela (até 6 s);
- senão, anuncia, pergunta e espalha — e as outras recebem na hora, como se fosse a
  própria resposta (mesma comparação de marcas, mesmo `aoMudar`).

Não há líder a eleger: quem chega primeiro pergunta; se essa aba fecha, suspende, perde
a rede ou falha (falha avisa as outras), a espera vence e cada aba volta a perguntar.
Toda mensagem leva a conta; resposta de outra conta é ignorada, e trocar de sessão (o
token no `localStorage`) apaga o que estava guardado. Uma resposta que voava quando a
conta trocou não é espalhada; uma resposta de uma pergunta mais velha não passa por cima
da mais nova. Nenhuma credencial vai pelo canal, e nenhuma gravação é coordenada. A
pausa com a página escondida e a espera crescente depois de falhas continuam iguais.
Sem `BroadcastChannel`, cada aba pergunta sozinha.

| medida | sem coordenação | com |
|---|---|---|
| simulador, 3 abas, intervalo de 150 ms, 1,5 s | 23–24 perguntas | 12–13 |
| navegador local, 2 cópias ativas da campanha (iframes), 60 s, aba Personagens | 14 (v2.45) | 8 |
| navegador local, 2 cópias ativas da ficha compartilhada (Editora), 60 s | ~4,8 esperadas | 3 |

No navegador, uma rolagem registrada pelo mestre apareceu nas **duas** cópias no mesmo
instante (6,9 s) a partir de uma única pergunta, cada uma buscou e exibiu, e nenhuma a
registrou de novo. Observação: o navegador embutido do app congela os timers de uma aba
de fundo depois de ~25 s (embora ela se declare visível) — por isso a medição usa duas
cópias na mesma aba.

### 5. Leituras do Google Sheets (backend/Dados.gs, Codigo.gs, Campanhas.gs)

**Cortes que valem sempre** (sem configuração nenhuma):

- linha completa lida uma vez por execução — `ler_personagem` e `ler_foto` no mesmo
  lote leem a linha da ficha uma vez;
- o salvamento do dono só confere a campanha quando ela **muda** (vincular confere, e
  sair da mesa ou excluir a campanha já limpa o vínculo);
- a linha do índice de pastas não é procurada a cada gravação: uma marca no cache diz
  que ela existe (sem a marca, a varredura volta; com a marca errada, a listagem recria
  a linha, como sempre);
- a quantidade de compartilhamentos de cada ficha fica no cache: "0" pula a varredura
  de `PERSONAGENS_ACESSOS`. Ela só pode errar para o lado de negar — conceder grava a
  contagem nova na mesma requisição, e uma contagem velha maior só faz varrer;
- a pergunta de acesso (`acesso_personagem`) lê só as colunas leves.

**O caminho opcional com o serviço avançado** (`Sheets.Spreadsheets.Values.batchGet`):
várias faixas, de abas diferentes, numa viagem, com faixa aberta no fim (sem
`getLastRow`). Cada ação diz quais abas vai varrer (`abasDaAcao` em Codigo.gs) e elas
vêm juntas; o lote une as de todas as sub-ações; cabeçalhos que o cache não tem vêm
numa primeira viagem para todas as abas; leituras espalhadas (`lerCelulas`,
`lerLinhas`) viram uma viagem; gravações pré-carregam dentro da trava (que esvazia a
memória ao ser obtida). Ver "Leituras em lote" abaixo para ligar.

Conferido nos dois caminhos: **a suíte inteira do backend passa com o serviço desligado
e ligado** (`executar-backend.js` e `executar-backend.js --servico-avancado`, 1467
verificações cada), e `testes/lote-backend.js` confere registro a registro (células
vazias no fim, zero e falso, colunas extras, linhas espalhadas, conteúdo grande,
cabeçalhos montados pelo lote) e as voltas ao caminho padrão (erro passageiro, API
desabilitada, faixas a menos ou trocadas, data que não é ISO, `RAMA_SHEETS_API = 0`).

Viagens ao Sheets, `testes/medir.js`, mesma mesa (20 contas, 61 fichas, 1 500 rolagens,
uma ficha compartilhada), respostas com o MESMO tamanho nas três colunas:

| operação | v2.45 | v2.46 padrão | v2.46 com lote |
|---|---|---|---|
| resumo (tela inicial) | 13 | 13 | 5 |
| listar_personagens | 19 | 19 | 2 |
| ler_personagem (ficha pequena) | 10 | 10 | 4 |
| ler_personagem (Editor, ficha compartilhada) | 19 | 19 | 8 |
| acesso_personagem (a vigia) | 14 | 13 | 3 |
| listar_compartilhados_comigo | 17 | 17 | 5 |
| listar_campanhas | 10 | 10 | 4 |
| ler_campanha (mestre) | 18 | 18 | 3 |
| listar_personagens_campanha — 8 fichas | 13 | 13 | 5 |
| listar_personagens_campanha — cache vazio | 24 | 24 | 8 |
| salvar_personagem (ficha pequena) | 22 | 11 | 10 |
| salvar_personagem (ficha de 300 KB) | 15 | 11 | 10 |
| ajustar_personagem (botão do mestre) | 17 | 14 | 10 |
| ler_fotos (8 cartões) | 16 | 16 | 5 |
| LOTE abrir ficha | 28 | 24 | 8 |
| LOTE abrir ficha compartilhada | 31 | 30 | 9 |
| LOTE abrir campanha | 30 | 29 | 7 |
| recusa a ficha alheia | 20 | 17 | 4 |
| **soma dos 33 cenários** | **470** | **442** | **218** |

Os dados que atravessam entre o Sheets e o script praticamente não mudam (2 233 KB →
2 214 KB → 2 244 KB): o lote pode trazer uma aba que a ação acabou não usando — custa
células, nunca uma decisão.

**O que não mudou de propósito:** a trava continua obtida antes das conferências de
revisão, autorização e integridade dos blocos, e o manifesto continua sendo publicado
do mesmo jeito; a pré-carga entra DEPOIS de obter a trava, então o tempo segurando a
trava cai porque há menos viagens, não porque alguma verificação saiu dela.

### Leituras em lote — como ligar (opcional)

1. No editor do Apps Script: **Serviços** (o "+" ao lado de "Serviços") → **Google
   Sheets API** → versão **v4** → identificador **`Sheets`** → **Adicionar**. Isso
   acrescenta ao `appsscript.json`:
   ```json
   "dependencies": { "enabledAdvancedServices": [
     { "userSymbol": "Sheets", "serviceId": "sheets", "version": "v4" } ] }
   ```
   O `backend/appsscript.json` do repositório fica com `"dependencies": {}` de
   propósito — o serviço é opcional. Colar aquele arquivo por cima do manifesto
   depois de ligar o serviço o desliga (e tudo continua funcionando).
2. Crie uma versão nova da implantação (Implantar → Gerenciar implantações → editar →
   Nova versão). O manifesto já declara o escopo `spreadsheets`, que é o que o
   `batchGet` usa; se o Google ainda assim pedir autorização, autorize com a conta
   que publica.
3. Para desligar sem tirar o serviço: Script Properties → `RAMA_SHEETS_API` = `0`.

**Desligado ou ausente:** `Sheets` não existe no script e toda leitura segue por
`getValues`, como na v2.45 (com os cortes que valem sempre). **Falhando:** o erro vai
para o log — `console.error` quando é configuração ou autorização (API não liberada no
projeto, permissão), `console.warn` quando é passageiro — e a requisição inteira volta
ao caminho padrão. **Cota:** a API do Sheets tem limite de leituras por minuto, por
projeto e por usuário — e o app da Web roda como quem publica, então todas as
requisições da mesa contam para a mesma conta. Uma mesa muito movimentada pode
estourar esse limite; aí o lote falha com aviso (`loteFalhou: 1`) e a requisição
segue pelo `getValues`, mais lenta, mas certa. Se isso aparecer com frequência no
log, `RAMA_SHEETS_API` = `0`. Datas: o R.A.M.A. grava datas como texto ISO ou milissegundos; uma
célula que a planilha tenha transformado em data faz aquela faixa voltar ao
`getValues` (que devolve um objeto Date), para o resultado ser o mesmo.

### Validar numa implantação

Numa implantação **de teste** (nunca na que a mesa usa):

1. Atualize os três `.gs` e crie uma versão nova da implantação.
2. No editor, rode `ligarDiagnostico()`.
3. Abra a página Personagens e uma ficha. Em **Execuções**, cada requisição tem uma
   linha `R.A.M.A. perf {…}`. Sem o serviço avançado: `lotes: 0`. Com ele: `lotes ≥ 1`,
   `preCarregadas` com as abas trazidas e `sheets` menor para `listar_personagens`,
   `ler_personagem` e o `lote` da abertura da ficha. `loteFalhou: 1` quer dizer que o
   lote falhou e a requisição voltou ao caminho padrão — o motivo está no log logo acima.
4. Compare o `ms` de três aberturas seguidas com e sem o serviço (Script Properties
   `RAMA_SHEETS_API` = `0` desliga sem mexer na implantação). Descarte a primeira de
   cada série (arranque do contêiner).
5. No navegador, `RAMARede.medicoes()` separa o tempo do servidor do da rede, e
   `RAMAMedicao.ver()` mostra redesenhos, cálculos reaproveitados, envios poupados e
   perguntas divididas entre abas.
6. Rode `desligarDiagnostico()` ao terminar.

### As ferramentas

```bash
deno run --allow-read testes/medir.js [--servico-avancado] [--grande] [--no-meio] [--backend pasta] [--rastro "rótulo"] [--json saida.json] [--comparar antes.json]
deno run --allow-read testes/medir-salvamento.js [--anterior caminho/do/salvar.js]
deno run --allow-read testes/executar-coordenacao.js
deno run --allow-read testes/desempenho/sessao.js   # e cenarios.js, operacoes.js: ver testes/desempenho/LEIA-ME.md
deno run --allow-read --allow-env testes/executar-backend.js [--servico-avancado]
deno run --allow-read --allow-net --allow-env testes/servidor-local.js [--porta 8124] [--backend pasta] [--site pasta] [--dados arquivo]
```

`testes/servidor-local.js` serve o site com o backend no simulador, contas e fichas
sintéticas (a de Ordem vem de `testes/fixtures/importadas`, por `testes/medicao-fichas.js`) e os
contadores do backend em `/__backend`. Na página da ficha:

```js
const m = await import("/testes/medir-interface.js");
await m.medirFicha({ repeticoes: 3 });
```

---

## A biblioteca de Homebrew (entrega em desenvolvimento)

- **Um pedido só para abrir**: criações, favoritos e organização vêm juntos (`biblioteca_homebrew`), e nada é gravado. O número de leituras da planilha não depende de
  quantas criações, pastas ou favoritos a conta tem.
- **A lista não lê o conteúdo**: cada criação tem a versão leve na coluna `resumo`; o registro inteiro vem por `ler_homebrew`, quando alguém abre. Públicas só é pedida quando a
  pessoa entra nela.
- **Miniaturas em lote**, só das criações à vista que `comImagem` diz terem imagem.
- **Trocar de pasta não vai ao servidor.** A lista entra em levas de 60, e os itens que continuam na tela não são refeitos.
- **Um gesto, uma operação**, qualquer que seja o tamanho do conjunto. Mover uma pasta grava uma linha, com o que quer que tenha dentro.
- **Console**: `/conta excluir` anda em lotes (10 campanhas, 20 fichas, 4 pacotes ou 300 criações por vez), cada um com a trava só dele: as outras contas usam o site nos intervalos.
  Perguntar e confirmar comparam identidades com as mesmas leituras que já contavam o que sai: 29 e 44 chamadas numa conta pequena, 31 e 46 (205 e 209 KB) numa com 60 campanhas,
  150 fichas e 2.000 criações. A confirmação tem 206 caracteres nas duas.

Medido no simulador do Apps Script (os KB são da resposta; “chamadas” são as idas à planilha):

| | chamadas | com o serviço avançado | gravações | KB |
|---|---|---|---|---|
| abrir, 607 criações, 201 favoritos, 66 pastas | 19 (44 com o cache vazio) | 5 | 0 | 1.362 |
| abrir, 7 criações | 19 | 5 | 0 | — |
| a lista de antes, com as mesmas 607 | — | — | 0 | 5.131 |
| criar uma criação | 9 | 9 | 1 | — |
| o mesmo pedido de criar outra vez | 7 | 6 | 0 | — |
| renomear uma pasta | 18 | 17 | 1 | — |
| mover 50 itens | 21 | 21 | 3 | — |
| mover uma pasta com três níveis dentro | — | — | 1 | — |
| conferir a exclusão de uma criação | 34 | 33 | 0 | — |
| excluí-la, depois de conferida | 36 | 36 | 7 | — |
| conferir uma pasta com 59 criações e 3 favoritos | 29 | 28 | 0 | — |
| excluir essa pasta e tudo dentro | 42 | 42 | 8 | — |
| excluir a pasta e manter o conteúdo | 34 | 34 | 8 | — |

**A confirmação de uma exclusão refaz a prévia dentro da trava**, com os nomes, os lugares, as versões, as imagens, os pacotes e quem usa o que vai sair: lê da planilha o mesmo que
abrir a biblioteca. É o preço de não excluir o que a pessoa não viu, e só se paga ao excluir.

Medido no Chrome sem janela, com o mesmo simulador, antes (a página do pedido 16) e agora:

| | pedidos | chamadas à planilha | KB | elementos na página |
|---|---|---|---|---|
| conta vazia | 3 → 3 | 32 → 28 | 5 → 1 | — |
| 23 criações | 4 → 4 | 47 → 39 | 25 → 20 | 1.129 → 738 |
| 320 criações | 4 → 3 | 31 → 28 | 171 → 161 | 11.762 → 2.322 |

As criações de teste são pequenas; com conteúdo de verdade a diferença em KB fica perto da conta de 607. O tempo até o primeiro item foi igual nas duas (35 a 65 ms, sem rede de
verdade). Com 320 criações: trocar de pasta, 16 ms (o pior, 25); Todas as criações, 31 ms; lista para grade, 23 ms; mover 50, um pedido, com a tela ocupada por no máximo 82 ms.

**Crescimento.** O que fica na planilha por conta: uma linha de poucas dezenas de caracteres por pasta, por criação que já teve lugar e por favorito, e uma linha em `ORGANIZACAO_CONTAS`
que para em cerca de 1,9 KB (medido depois de 260 operações). Nada nas propriedades do Apps Script. O tempo do Google (rede, trava, planilha de verdade) não foi medido.

A única coisa que só cresce é o registro do que foi excluído, com 11,6 caracteres por exclusão ([DATABASE](DATABASE.md), área `excluidas`). Medido com uma criação feita e excluída por vez (a última linha, com o registro
preenchido direto pela função do servidor):

| criações feitas e excluídas, numa conta | o registro | linhas | lido a mais por criar ou excluir | abrir a biblioteca |
|---|---|---|---|---|
| 100 | 1,3 mil caracteres | 1 | 1 chamada, 1 KB | igual |
| 1.000 | 11,7 mil | 1 | 1 chamada, 11 KB | igual |
| 10.000 | 115,9 mil | 1 | 1 chamada, 113 KB | igual |
| 100.000 | 1,16 milhão | 5 | 5 chamadas, 1,1 MB | igual |

Cada exclusão regrava só a célula em uso, de no máximo 45 mil caracteres. As vagas que ela deixa em `HOMEBREW` guardam só a hora (24 caracteres) e são ocupadas por criações novas depois de 35 minutos.

**O preço das correções da Rodada 7D**, na mesma conta de 607 criações, com 12 pacotes (chamadas à planilha, gravações e KB lidos, antes → agora; o serviço avançado segue o mesmo desenho):

| | chamadas | gravações | KB lidos |
|---|---|---|---|
| abrir a biblioteca | 19 → 20 | 0 | 1.404 → 1.408 |
| criar; editar; repetir um dos dois; excluir | iguais | iguais | iguais |
| guardar a partir da ficha, já ligada (agora com uma consulta leve antes) | 8 → 12 | 1 | 127 → 245 |
| “Tentar de novo” do mesmo envio | 8 → 7 | 1 → 0 | iguais |
| pôr ou trocar uma imagem | iguais | iguais | iguais |
| retirar a imagem | 13 → 12 | 2 → 1 | iguais |
| listar ou abrir pacotes, importar | iguais | iguais | iguais |
| criar um pacote de 10 entradas | 50 → 41 | 15 → 6 | 250 → 270 |
| alterar esse pacote | 71 → 76 | 14 → 16 | 512 → 535 |
| excluir esse pacote | 29 → 35 | 6 → 11 | 29 → 150 |

- **Imagem retirada**: uma linha de 105 caracteres, no máximo uma por criação, que volta a ser a linha da imagem e sai com a criação. Pôr e tirar 100, 1.000 ou 10.000 vezes deixa a mesma linha. Com 10.000
  criações de imagem retirada, cerca de 1 MB na instalação inteira.
- **Pacotes criados e excluídos**: 11,6 caracteres por pacote no registro do que foi excluído. As linhas vagas param em 175 (um pacote por minuto, cinco linhas cada, 35 minutos), depois de 100, 1.000 ou 10.000.
- **Exclusão interrompida**: no pior ponto, o espaço é o do próprio pacote (o maior possível, 102 linhas e 624 KB), até a próxima vez em que o dono mexe em pacotes. Antes sobravam até 101 linhas, para sempre.
- Nada nas propriedades do Apps Script.

---

## Textos protegidos e leituras conferidas (entrega em desenvolvimento)

Dois custos novos: dizer o formato das células que levam um texto protegido, e ler o id junto com o
conteúdo ([DATABASE](DATABASE.md), “Texto continua texto” e “A linha certa”). Medido com `testes/medir.js`,
no simulador, antes → agora, em chamadas à planilha. “Pequena” é a mesa de sempre; “grande” é `--grande`
(a conta tem 60 fichas, 300 criações e 30 campanhas; a mesa, 60 notas e 30 documentos). Os KB somam o que se
lê e o que se grava, na grande, sem o serviço avançado:

| | pequena | + serviço | grande | + serviço | KB |
|---|---|---|---|---|---|
| listar personagens, com pastas | 22 → 23 | 3 → 3 | 24 → 25 | 6 → 6 | 58 → 66 |
| abrir uma ficha | 14 → 14 | 5 → 5 | 14 → 14 | 5 → 5 | 32 → 32 |
| abrir a página da ficha (lote) | 25 → 25 | 9 → 8 | 25 → 25 | 9 → 8 | 63 → 67 |
| uma foto | 9 → 8 | 7 → 6 | 9 → 8 | 7 → 6 | 42 → 41 |
| as fotos da lista (3; na grande, 40) | 19 → 17 | 5 → 3 | 19 → 17 | 5 → 3 | 1.343 → 1.350 |
| as imagens de uma ficha (4; 20) | 9 → 8 | 7 → 6 | 9 → 8 | 7 → 6 | 597 → 604 |
| listar campanhas (3; 30) | 10 → 10 | 4 → 3 | 10 → 10 | 4 → 3 | 12 → 16 |
| abrir uma campanha (lote) | 35 → 38 | 7 → 6 | 35 → 38 | 7 → 6 | 55 → 59 |
| notas do mestre (6; 60) | 9 → 9 | 9 → 9 | 9 → 9 | 9 → 9 | 252 → 268 |
| documento com imagem | 12 → 12 | 12 → 12 | 12 → 12 | 12 → 12 | 32 → 32 |
| abrir a biblioteca | 22 → 23 | 23 → 23 | 22 → 23 | 23 → 23 | 246 → 252 |
| miniaturas de criações com imagem comum (5; 32) | 9 → 9 | 9 → 8 | 9 → 9 | 9 → 8 | 319 → 323 |
| miniaturas, com GIFs (6, sendo 1; 40, sendo 8) | 9 → 9 | 9 → 8 | 9 → 9 | 9 → 8 | 382 → **1.047** |
| trocar o nome de exibição | 5 → 8 | 5 → 8 | 5 → 8 | 5 → 8 | 4 → 7 |
| salvar ficha; criar e editar criação, nota, documento e campanha; criar, renomear e mover pastas e personagens | iguais | iguais | iguais | iguais | iguais |
| **soma das 58 operações** | 766 → 776 | 483 → 467 | 768 → 778 | 486 → 470 | 6.982 → 7.782 |

- **Gravar** leva as mesmas chamadas e as mesmas células, com um caractere a mais por texto protegido. A instrução de formato vai no mesmo envio da gravação, para uma a seis
  células nas gravações comuns, e só quando há texto protegido nelas; ela aparece à parte (`formatos`, no diagnóstico). Dentro da trava não
  entrou nenhuma ida nova à planilha, então a fila das gravações não cresce por isso.
- **O nome de exibição** é a exceção: três chamadas, para o nome antigo não ficar até dois minutos no cache das sessões.
- **As miniaturas com GIF** são o que mais cresceu em volume. A versão tem de vir na mesma faixa da miniatura, e entre as
  duas fica a segunda célula da imagem inteira, que só uma imagem com mais de 45 mil caracteres enche: até 45 KB a mais por GIF.
- **Ler não pega a trava**, nem espera por ela. Não há fila nova.
- **Quase nada a mais guardado**: nenhuma aba ou coluna, e uma propriedade só (`RAMA_TEXTOS_CONFERIDOS`), de tamanho fixo. O apóstrofo não ocupa lugar no valor da célula.

**O refinamento da 9A.** O formato que a célula já tem deixou de contar, e uma fórmula antiga deixou de se perder numa regravação.
Chamadas contadas no simulador, em 16 gravações comuns, iguais com e sem o serviço avançado. “Antes da recuperação” é enquanto
`recuperarTextosDeFormulas()` não terminou uma vez ([DATABASE](DATABASE.md), “Os dados de antes”):

| | leituras de valor | gravações de valor (células) | formatação (células) | busca de fórmula, antes da recuperação | depois |
|---|---|---|---|---|---|
| salvar ficha, com nome comum ou “0042” | 4 | 2 (19) | 1 (3) | **1** | 0 |
| criar ficha | 3 | 3 (27) | 2 (4) | 0 | 0 |
| trocar a foto | 2 | 1 (35) | 0 | 0 | 0 |
| mover ficha de pasta | 5 | 1 (5) | 1 (1) | 0 | 0 |
| renomear pasta | 2 | 1 (10) | 1 (1) | **1** | 0 |
| criar criação | 3 | 1 (11) | 1 (3) | 0 | 0 |
| editar criação | 4 | 2 (27) | 2 (6) | **1** | 0 |
| mover criação de pasta | 6 | 1 (8) | 1 (2) | 0 | 0 |
| excluir pasta da biblioteca | 7 | 4 (50) | 3 (6 → **7**) | 0 | 0 |
| salvar nota do mestre | 4 | 1 (8) | 1 (2) | **1** | 0 |
| salvar documento | 3 | 1 (8) | 1 (2) | **1** | 0 |
| salvar campanha | 2 | 1 (8) | 1 (2) | **1** | 0 |
| registrar rolagem | 2 | 1 (9) | 1 (4) | 0 | 0 |
| trocar o nome de exibição | 2 | 1 (9) | 1 (4) | **1** | 0 |

Leituras, gravações e formatação são as mesmas da 9A; a exceção é uma célula a mais formatada ao excluir uma pasta. Isso é o que o
código chama. Que o Google junte a formatação e os valores num envio só é uma **estimativa**, baseada em ele adiar as gravações; não foi medido.
A busca de fórmula não pode ser adiada: ela responde antes de a gravação sair, dentro da trava.

**Quando outra pessoa exclui algo no meio** (`--no-meio`: a mesma leitura, com cache vazio, e outra conta excluindo um registro antes
de cada ida à planilha, uma de cada vez). Na maioria dos pontos nada precisa ser relido. No pior, a leitura se repete uma vez:

| | sem ninguém mexendo | no pior ponto | pontos em que nada foi relido |
|---|---|---|---|
| uma foto | 18 | 21 | 8 de 9 |
| as fotos da lista | 30 | 41 | 14 de 15 |
| listar personagens | 45 | 53 | 22 de 24 |
| abrir uma ficha | 26 | 29 | 13 de 14 |
| os cartões da mesa, 8 fichas | 26 | 37 | 11 de 15 |
| as imagens de uma ficha | 18 | 23 | 8 de 9 |
| listar campanhas | 17 | 21 | 6 de 8 |
| abrir uma campanha | 39 | 42 | 17 de 18 |
| notas do mestre | 19 | 25 | 9 de 10 |
| documento com imagem | 23 | 26 | 11 de 12 |
| abrir a biblioteca; miniaturas | 37; 19 | 37; 19 | todos |

Com o serviço avançado, de 6 a 28 chamadas sem ninguém mexendo, e até 6 a mais no pior ponto. O volume do pior ponto é, no máximo, o dobro:
40 fotos relidas são 1,4 → 2,7 MB. São no máximo três tentativas, e só depois `ocupado`.

**Não medido**: tempo. O simulador conta idas e volume; a rede, o envio dos formatos e a disputa de várias pessoas no Google, não.

---

## Campanhas: decidir na gravação, excluir até o fim (entrega em desenvolvimento)

Medido no simulador, com os mesmos dados, antes → agora: 40 campanhas, 4.600 rolagens e 560 documentos na planilha. Na última coluna, cada par é leituras / gravações com a trava: a parte que as outras gravações esperam. “Formatação” são as chamadas que marcam células como texto antes de gravar (9A).
Com o serviço avançado, as gravações são as mesmas, e as leituras, iguais ou menos.

| | leituras | gravações | formatação | com a trava |
|---|---|---|---|---|
| listar campanhas | 11 → 11 | 0 → 0 | 0 → 0 | 0 |
| abrir uma campanha | 37 → 37 | 0 → 0 | 0 → 0 | 0 |
| abrir as 30 fichas de uma mesa | 12 → 12 | 0 → 0 | 0 → 0 | 0 |
| sincronizar, sem alterações | 0 → 0 | 0 → 0 | 0 → 0 | 0 |
| consultar o histórico | 10 → 10 | 0 → 0 | 0 → 0 | 0 |
| registrar uma rolagem | 12 → 12 | 1 → 1 | 1 → 1 | 2/1 → 4/1 |
| a mesma rolagem de novo, com o cache vencido | 5 → 5 | 0 → 0 | 0 → 0 | 2/0 → 3/0 |
| salvar configurações | 7 → 2 | 1 → 1 | 1 → 1 | 3/1 → 2/1 |
| atualizar participantes | 16 → 9 | 3 → 3 | 1 → 2 | 12/3 → 9/3 |
| ligar uma mecânica | 13 → 7 | 1 → 2 | 0 → 1 | 9/1 → 7/2 |
| trocar a capa | 9 → 4 | 1 → 2 | 0 → 1 | 5/1 → 4/2 |
| tirar uma ficha da mesa | 10 → 10 | 3 → 3 | 0 → 0 | 6/3 → 6/3 |
| excluir uma campanha pequena | 23 → 56 | 6 → 8 | 0 → 2 | 19/6 → 10/8 |
| excluir uma que passou por todos os sistemas | 25 → 73 | 11 → 23 | 0 → 2 | 21/11 → 26/23 |
| excluir uma grande (30 fichas, 200 documentos, 1.500 rolagens) | 25 → 60 | **1.764 → 16** | 0 → 2 | 21/**1.764** → 13/16 |
| continuar uma exclusão interrompida, grande | – → 30 | – → 13 | – → 0 | 8/13 |
| listar, com essa exclusão por terminar | – → 34 | – → 13 | – → 0 | 8/13 |
| `/manutencao campanhas` | – → 66 | 0 | 0 | 0 |
| `/manutencao limpar-campanhas`: conferir | – → 48 | 0 | 0 | 0 |
| `/manutencao limpar-campanhas`: um lote | – → 26 | – → 3 | – → 2 | 24/3 |

- **O que a exclusão precisa, só a exclusão paga.** Abrir, listar, sincronizar e ler o histórico têm as mesmas chamadas. A rolagem ganhou duas leituras
  pequenas com a trava: as linhas da campanha, da pessoa e da ficha em que a permissão se baseou. O volume lido ali é o mesmo, 66 KB.
- **Excluir** lê mais vezes e metade do volume (771 → 404 KB na pequena). A procura é feita sem a trava, e a trava é solta a cada 4 s. Antes, cada linha apagada era uma ida, e
  uma mesa grande segurava todo mundo por 1.764 delas.
- **Gravar uma decisão** ficou com menos leituras, e ligar uma mecânica ou trocar a capa grava também a linha da campanha.
- **Ações das mesas.** As de Goblins, Tormenta20, Vampiro e Oblívio que mexem em várias fichas não gravam nada a mais: a marca de que falta uma parte vai na gravação que já existia, e cada lista guarda as 12 últimas (menos de 3 KB por ficha numa mesa de dez). As de Ordem II que mexem em
  fichas gravam uma célula antes da primeira. Uma ação da Hexatombe com lançamentos nas fichas grava a mesa antes e depois deles: a ficha só recebe o que a mesa aceitou.
- **Como cresce.** Com 10 campanhas ou 40 na planilha, o número de chamadas é o mesmo; o volume acompanha o tamanho das abas, como já era. A rolagem depende da coluna de ids do histórico inteiro, como antes.
- **O que fica guardado.** A linha da campanha passa de 465 para 560 caracteres na primeira decisão, e para 791 com sessenta rodadas de decisões sobre todos os assuntos: só fica a última de cada um.
  As fichas da mesa acrescentam cerca de 13 cada, e os excluídos, 13 cada, até 40. Cada campanha excluída deixa 13 caracteres na linha da conta em `ORGANIZACAO_CONTAS`. Nenhuma aba, coluna ou propriedade nova.

**Não medido**: tempo. Quantas execuções uma exclusão muito grande leva depende do Google; o que os testes provam é que ela para no prazo e continua de onde parou.

---

## Histórico — medições das versões anteriores

As seções abaixo são das versões em que foram feitas e ficam como registro. Os números
delas não foram refeitos.

## Criaturas — v2.28

- O catálogo de criaturas (~210 KB) não vem com nenhuma página: carrega na primeira
  abertura da biblioteca e fica congelado na memória. Nunca vai numa gravação.
- A lista do Homebrew na biblioteca pede `resumo`: nome, VD, elementos, PV — a
  ficha inteira só ao escolher. A lista desenha 60 linhas por vez ("Mostrar mais").
- Os retratos da lista carregam com `loading="lazy"`; as imagens provisórias têm
  1–2 KB cada.
- Combates grandes vão para blocos em vez de serem recusados; a leitura de vários
  combates junta todos os blocos numa leitura só.

Como o R.A.M.A. gasta tempo, o que foi feito a respeito, e como medir de
verdade.

---

## O que custa caro aqui

Três coisas, em ordem de peso:

**1. A viagem até o Apps Script.** Cada requisição do navegador ao
`/exec` paga o custo de o Google preparar uma execução. Ele é
razoavelmente fixo e não depende do que foi pedido. Quatro requisições
para desenhar uma tela pagam esse custo quatro vezes — e se o script
estiver dormindo, a primeira paga muito mais.

**2. A chamada ao serviço do Sheets.** Cada `getValues()` e cada
`setValues()` é uma chamada de rede de dentro do Apps Script para a
planilha. Vinte chamadas pequenas costumam sair mais caro do que uma
grande, e é por isso que a recomendação da documentação do Apps Script é
sempre agrupar.

**3. O volume que atravessa.** Uma ficha tem milhares de caracteres —
dezenas de milhares numa ficha grande. Ler quinhentas dessas para achar
uma é caro mesmo sendo uma chamada só.

Otimizar aqui é reduzir os três — e às vezes um deles briga com o outro,
como está explicado em `lerCelulas()` no `backend/Dados.gs`.

---

## A ficha em blocos (v2.15)

Desde a v2.15 a ficha mora em blocos (ver [DATABASE.md](DATABASE.md)), e isso
custa chamadas: a gravação escreve os blocos, lê de volta para conferir, publica
o manifesto e limpa a geração velha; a leitura varre as colunas curtas da aba de
blocos e lê só as linhas daquela ficha.

Contado pelo `testes/medir.js`, na mesma mesa de 20 contas e fichas pequenas
(chamadas ao Sheets e dados que atravessam — **não é tempo**):

| operação | v2.14 | v2.15 | v2.16 |
|---|---|---|---|
| `ler_personagem` | 5 | 9 | 7 |
| `salvar_personagem` | 13 | 20 | 17 |
| `ajustar_personagem` | 9 | 17 | 14 |
| `listar_personagens` | 14 | 14 | 14 |
| lote de abrir campanha | 27 | 33 | 25 |

A listagem de personagens não mudou: ela lê as colunas curtas e nunca toca na aba
de blocos (há teste para isso). O preço está na gravação e na abertura de UMA ficha
— e é o preço de conferir cada gravação antes de publicar e cada leitura antes de
entregar. Quatro coisas o mantêm baixo:

- os blocos de uma geração nascem lado a lado, então ler ou conferir uma ficha
  inteira é uma chamada, seja de 1 bloco ou de 20;
- desde a v2.16 o manifesto diz ONDE a geração está: ler é ir direto lá, sem
  varrer a aba, e gravar é conferir uma faixa em vez de varrê-la;
- a gravação escreve sobre a faixa que já não servia para nada, então a aba não
  cresce e ninguém é deslocado;
- a grade da aba só é consultada quando a gravação não cabe nela, e aí cresce com
  folga de 200 linhas.

Numa ficha grande o que cresce é o VOLUME, não o número de chamadas: uma ficha de
300 mil caracteres são 7 blocos, escritos numa chamada e conferidos noutra. Cada
salvamento automático envia e regrava a ficha inteira — por isso o limite
operacional `LIMITE_TOTAL_FICHA` (1 milhão de caracteres), explicado em
[DATABASE.md](DATABASE.md#limites).

## A v2.16: medir primeiro, depois cortar

A v2.16 começou com uma instrumentação e terminou com quatro cortes. A ordem
importa: cada corte abaixo saiu de um número, não de um palpite.

### Onde estava o peso

Medido com `testes/medir.js` sobre a v2.15, numa mesa de 20 contas, 61 fichas com
foto, três campanhas e 1 500 rolagens:

| operação | dados da planilha | resposta |
|---|---|---|
| painel da mesa (8 fichas) | 525 KB | 124 KB |
| "Meus personagens" | 778 KB | 60 KB |
| uma página do histórico | 254 KB | 7,7 KB |
| abrir a campanha (lote) | 558 KB | 155 KB |
| editor de participantes | 64 KB | 61 KB |

Três causas, nessa ordem de tamanho: **ficha remontada para desenhar cartão**,
**imagem viajando dentro de listagem** e **varredura da aba inteira para mostrar
uma página**.

### Os quatro cortes

**1. O cartão parou de abrir a ficha.** A projeção (coluna `resumo`, ver
[DATABASE.md](DATABASE.md)) guarda o recorte que o painel desenha, gravado na
mesma escrita de uma linha que publica o manifesto. Com ela em dia, listar a mesa
não remonta ficha nenhuma nem lê um bloco sequer — e há teste que confere
exatamente isso, pelo contador do próprio backend.

**2. A imagem virou uma versão.** Listagens mandam `fotoVersao` / `avatarVersao` —
a data da última gravação —, e o navegador pede as imagens em lote (`ler_fotos`,
`ler_avatares`), só as que ainda não tem, priorizando os cartões à vista. O que
chega fica guardado no aparelho por versão: trocar de tela, voltar no dia seguinte
ou recarregar a página não baixa de novo. Imagem trocada muda a versão, muda a
chave, e é buscada — sem invalidação manual em lugar nenhum.

**3. O bloco passou a ser achado direto.** O manifesto guarda onde a geração foi
escrita, e a leitura vai lá — conferindo tudo o que já conferia. Para a pista não
envelhecer, a gravação deixou de apagar linhas (ver "O localizador" em
[DATABASE.md](DATABASE.md)).

**4. O histórico virou cursor.** Um índice de uma coluna acha as linhas da
campanha; a página lê só o que vai mostrar; a próxima é pedida por cursor, não por
posição.

E duas economias menores que apareceram na mesma medição: o diretório de contas
(id → nome), que quatro telas montavam varrendo a aba `USUARIOS`, passou a ser uma
entrada de cache de cinco minutos; e abrir uma campanha parou de carregar a mesa
antecipadamente — a primeira aba é a Visão geral, que mostra participantes, não
fichas. Quem abre a aba Personagens (ou Combate, ou Notas) é quem paga por ela.

### Antes e depois

Mesmo cenário, v2.15 → v2.16. Chamadas ao Sheets, dados que atravessam entre o
Sheets e o script, e tamanho da resposta:

| operação | chamadas | da planilha | resposta |
|---|---|---|---|
| painel da mesa — 8 fichas | 20 → 13 | 525 KB → 27 KB | 124 KB → 6,6 KB |
| painel da mesa — 2 fichas | 20 → 13 | 116 KB → 16 KB | 31 KB → 1,7 KB |
| "Meus personagens" | 14 → 14 | 778 KB → 16 KB | 60 KB → 1,1 KB |
| abrir a campanha (lote) | 33 → 25 | 558 KB → 35 KB | 155 KB → 14,5 KB |
| editor de participantes | 9 → 6 | 64 KB → 1,2 KB | 61 KB → 2,5 KB |
| ler a campanha (mestre) | 17 → 14 | 30 KB → 2,7 KB | 25 KB → 1,8 KB |
| histórico — 1ª página de 1 500 | 13 → 13 | 254 KB → 65 KB | 7,7 KB |
| histórico — 10ª página | 12 → 9 | 254 KB → 82 KB | 7,7 KB |
| abrir uma ficha pequena | 9 → 7 | 24,6 KB → 18,4 KB | 7,9 KB |
| abrir uma ficha de 300 KB | 9 → 7 | 303 KB → 297 KB | 286 KB |
| salvar uma ficha pequena | 20 → 17 | 35,5 KB → 30,1 KB | — |
| salvar uma ficha de 300 KB | 13 → 10 | 591 KB → 586 KB | — |
| ajuste rápido do mestre | 17 → 14 | 42,6 KB → 36,5 KB | — |
| pergunta da sincronização | 4 → 4 | 402 B | 205 B |

As imagens passaram a ter um custo próprio, que antes estava escondido dentro das
listagens: `ler_fotos` de 8 cartões são 12 chamadas e 118 KB de resposta — uma vez,
não a cada abertura de tela nem a cada atualização automática.

O salvamento **não** ficou mais lento: ele perdeu a varredura da aba de blocos e
ganhou uma conferência de faixa, que é menor. E a leitura de uma ficha grande
continua custando o tamanho dela — isso é o conteúdo, não o caminho.

## A trava, que é o limite estrutural

O `LockService` do Apps Script oferece trava do **script inteiro**. Não
existe trava por linha, por aba ou por registro — a plataforma não tem
isso, e fingir que tem seria pior do que não ter.

Consequência direta: **toda gravação do sistema é uma fila única.** Com
vinte pessoas jogando, as gravações não acontecem em paralelo; elas se
enfileiram.

O que dá para fazer, e foi feito, é encurtar o tempo de cada uma dentro
da fila:

- o que dá para preparar antes de entrar é preparado antes: serializar
  JSON, medir tamanho, validar formato;
- as leituras de dentro da região crítica passaram a levar só as colunas
  necessárias;
- a limpeza de sessões vencidas saiu do caminho do login.

O que **não** dá para fazer sem trocar de banco: gravações realmente
simultâneas. Se a mesa crescer a ponto de a fila incomodar, o limite não
é do código — é do Sheets como banco.

---

## Coluna leve e coluna pesada

Toda aba tem colunas curtas — id, dono, nome, datas — e normalmente uma
que carrega o peso: o conteúdo da ficha (em blocos desde a v2.15), a
imagem em base64, o `dadosJson`.

O `backend/Dados.gs` separa as duas:

| função | o que lê | para quê |
|---|---|---|
| `lerLeves()` | só as colunas curtas, todas as linhas | listar, filtrar, contar, achar |
| `lerLinha()` | uma linha inteira | quando já se sabe qual |
| `lerCelulas()` | uma coluna pesada, das linhas escolhidas | buscar o conteúdo do que passou no filtro |
| `lerColuna()` | uma coluna, todas as linhas | conferir se um valor já existe |
| `lerTudo()` | tudo | quando realmente se precisa de tudo |

Registros de `lerLeves()` vêm marcados e **não podem ser gravados de
volta** — escrever um registro sem as colunas pesadas apagaria o
conteúdo. A camada recusa, e há teste para isso.

---

## O que o cache guarda, e o que ele nunca decide

| o quê | onde | validade | como se invalida |
|---|---|---|---|
| leituras da requisição | memória da execução | a requisição | morre com ela; a trava a esvazia ao ser obtida |
| sessão | `CacheService`, chave derivada do token | 120 s | sair da conta apaga; trocar senha e desativar avançam a época |
| cabeçalhos das abas | `CacheService`, uma entrada para todas | 6 h | `setupRama()` avança a época |
| rolagem já registrada | `CacheService`, chave = id da rolagem | 30 min | atalho apenas; a planilha continua conferindo |
| marcas da mesa | `CacheService`, uma chave por parte de cada campanha | 6 h, sem renovação | toda gravação da parte troca a marca; marca perdida ou vencida é criada, com valor inédito, na pergunta seguinte; se o cache não a guarda, uma reserva que muda a cada minuto |
| papel para as marcas | `CacheService`, chave = época + campanha + conta + marcas de `membros` e `campanha` | 5 min | mudar membros, visibilidade ou nome troca a chave; `setupRama()` avança a época |
| diretório de contas (v2.16) | `CacheService`, chave = época; guarda id → usuário, nome e ativo — nada além | 5 min | a época (senha, conta desativada, participantes); trocar o próprio nome apaga a entrada na hora |
| imagens já baixadas (v2.16) | `localStorage` do navegador, chave = tipo + id + **versão** | enquanto couber, com descarte do mais velho | a versão muda quando a imagem muda; espaço cheio ou modo privado só fazem pedir de novo |
| linhas e colunas lidas (v2.46) | memória da execução | a requisição | a trava as esvazia ao ser obtida; gravar na aba as esquece |
| linha do índice existe (v2.46) | `CacheService`, chave = id do personagem | 6 h | excluir o personagem apaga; sem a marca, a varredura volta |
| quantos compartilhamentos (v2.46) | `CacheService`, chave = época + id do personagem | 6 h | salvar compartilhamentos e excluir gravam a contagem nova na mesma requisição; só erra para o lado de negar |
| ciclo de cálculo (v2.46) | memória do navegador, um desenho | o desenho | acaba com o desenho |
| respostas entre abas (v2.46) | memória de cada aba, por chave e conta | a validade que cada aba pede | trocar de sessão apaga; resposta de outra conta é ignorada |

Três limites que valem sem exceção:

1. **O cache nunca é a única fonte.** Se vier vazio, o caminho da
   planilha existe e funciona. O Google descarta entradas quando quer.
2. **Nada privado numa chave que outra pessoa consiga formar.** A chave
   da sessão é o hash do token: só quem tem a sessão consegue montá-la.
3. **Cache não substitui persistência, controle de concorrência nem
   idempotência.** Ele acelera; não decide.

As marcas e o papel para as marcas não carregam dado nenhum: dizem só *que*
uma parte da campanha mudou e *se* a pessoa pode ser avisada disso. O conteúdo
é sempre buscado pelo caminho normal, com a conferência completa.

### A época

Um número em Script Properties (`RAMA_EPOCA`), carimbado em toda entrada
que dependa de identidade ou de estrutura. O `CacheService` não deixa
listar nem apagar por prefixo, então não há como achar as entradas de
uma conta específica. Avançar a época invalida as de todo mundo de uma
vez.

É grosseiro e é raro. O preço de errar para este lado é uma leitura a
mais.

**O que a época derruba na hora:** sair da conta, trocar senha,
desativar usuário, rodar `setupRama()`.

**O que ela não cobre:** marcar `ativo = false` na linha da aba SESSOES
direto na planilha, com a mão. Isso leva até 120 segundos para valer.

---

## Os catálogos de itens e de rituais, que não passam pelo servidor

Os catálogos de Ordem Paranormal (`js/ordem/itens-dados.js`, 244 entradas, e
`js/ordem/rituais-dados.js`, 98 rituais) são arquivos estáticos, servidos pelo
GitHub Pages e guardados no cache do navegador. Eles **não** entram em nenhuma
página: cada um é carregado na primeira vez que alguém abre a janela "Da
biblioteca" correspondente, por um `<script>` injetado na hora. Uma falha de rede
não fica guardada — a próxima tentativa carrega de novo, e abrir a biblioteca de
itens não baixa a de rituais.

Três consequências que interessam ao custo:

1. **Abrir a ficha não paga por eles.** Quem nunca abre a biblioteca nunca a
   baixa.
2. **A planilha nunca os vê.** O item ou ritual adicionado guarda a própria cópia
   (nome, números, descrição resumida, versões e a referência do livro); a ficha
   gravada não leva catálogo nenhum, e `listar_homebrew` não é chamada na origem
   oficial.
3. **A lista é montada por partes.** Os detalhes de um resultado só são
   construídos quando alguém o abre — 244 itens ou 98 rituais com descrição,
   efeitos, versões e regras de cada um seriam DOM demais para montar de uma vez
   no celular.

---

## A atualização automática, e quanto ela custa

Desde a v2.12 a campanha aberta se atualiza sozinha (`js/sincronia.js`). O
Apps Script não mantém conexão aberta, então o navegador **pergunta**: não é
tempo real, e a documentação não deve prometer que é.

**A pergunta é barata de propósito.** `sincronizar_campanha` lê as marcas da
campanha (uma leitura de cache, com uma chave por parte) e o papel de quem pergunta
(outra leitura de cache). Não lê planilha e não pega a trava, então não entra na
fila das gravações. Só quando uma marca mudou a página busca **aquela** parte,
pelo caminho normal.

| situação | intervalo |
|---|---|
| aba Personagens ou Combate aberta | ~8 s |
| outras abas da campanha | ~20 s |
| página escondida | nenhuma pergunta; ao voltar, uma na hora |
| falha | dobra a cada falha, até 60 s |

Todos com ±10% de variação, para as perguntas de uma mesa não coincidirem.

**Latência esperada** de uma mudança feita por outra pessoa: intervalo + resposta
das marcas + busca da parte — de 2 a 15 s nas abas de mesa, até ~25 s nas outras,
mais quando o script está dormindo. **Estes números são estimativa a partir dos
intervalos, não medição**: o simulador não tem latência de rede.

**Carga estimada.** Vinte pessoas nas abas de mesa fazem cerca de 2,5 perguntas por
segundo. O que pesa em cada uma não é o cache, é o item 1 do começo deste
documento: cada pergunta é uma execução do Apps Script, com o custo de preparação e
as cotas da conta que publicou o backend. As leituras de planilha acontecem só
depois de uma gravação, e só da parte gravada — numa mesa parada, nenhuma.

**A campanha que ficou parada** começa sem marcas, porque nenhuma dura mais de seis
horas. Até a v10.0, cada página relia tudo a cada minuto até alguém gravar cada parte,
e há partes que quase nunca se gravam. Agora a primeira pergunta cria as que faltam.
No simulador, cinco pessoas numa campanha de Ordem, começando sem marcas (pedidos /
leituras da planilha; o que se conta nos 10 minutos começa com as páginas abertas):

| cenário | antes | agora |
|---|---|---|
| 10 min, ninguém mexe | 525 / 1.123 | 375 / 68 |
| 10 min, 20 rolagens | 601 / 1.527 | 496 / 690 |
| 10 min, combate | 1.227 / 6.230 | 1.105 / 5.261 |
| sessão de 4 h | 6.994 / 24.438 | 5.700 / 14.268 |
| sessão de 4 h, movimentada | 16.361 / 62.585 | 14.260 / 45.622 |
| sessão de 4 h, com o serviço avançado | 6.994 / 15.369 | 5.700 / 10.625 |

Com as marcas já no cache, ou com o cache fora do ar, nada muda. O simulador não diz
com que frequência o Google descarta uma marca antes do prazo.

### Buscas juntas na campanha aberta (entrega em desenvolvimento)

Um PV que muda troca duas marcas, `personagens` e `combates`. Com o Combate aberto, cada página
fazia duas buscas separadas, e o servidor lia os mesmos resumos de ficha nas duas. Agora as buscas
da mesma resposta vão num `lote` (`RAMAApi.juntas`), e o lote lê uma vez a campanha, os
participantes, o índice das fichas e os resumos. As marcas que não mudaram continuam sem busca, os
intervalos são os mesmos e nada espera para se juntar.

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

Não mudou em nenhum cenário: o número de operações pedidas (na sessão de 4 h, 5.861), as gravações
(622), o que acontece com a trava presa (471 travas, 2.378 leituras, 622 gravações) e as chamadas ao
serviço avançado (920 no combate, 3.000 e 8.507 nas sessões). O pico por minuto caiu de 75 para 68
requisições na sessão comum e de 114 para 96 na intensa.

É a página de verdade contra o backend de verdade, no simulador, com
[`testes/desempenho`](../testes/desempenho/LEIA-ME.md). A tabela das marcas, acima, saiu de um modelo
da página que não contava, por exemplo, a imagem de quem está na vez: por isso o “antes” daqui é um
pouco maior. O simulador não mede tempo, fila nem cota do Google.

**Quando uma busca falha** (`cenarios.js --so J,K,L`): sem falha, um PV que muda custa a 5 pessoas
382 requisições e 118 leituras em 10 minutos. Com uma falha para cada uma, 387 e 162: uma busca a
mais por pessoa. Com 4 minutos de falha, 411 e 383: 6 a mais por pessoa, cada vez mais espaçadas,
e nenhuma depois da recuperação. A recuperação das mesas dos sistemas não muda nenhum cenário sem
falha.

**Quando só uma ficha muda, com a mesa de um sistema aberta** (`mesas.js`; 5 pessoas, 3 minutos,
requisições/leituras; L = pedidos da lista de personagens, M = leituras da mesa):

| mesa | aberta direto: antes | agora | vindo de Personagens (não mudou) |
|---|---|---|---|
| Goblins, Ordem II | 45/18, L0 M0, tela velha | 50/57, L0 M5 | 56/85, L5 M5 |
| BRUTAL | 44/16, L0 M0, tela velha | 49/55, L0 M5 | 55/90, L5 M5 |
| Tormenta20 | 46/16, L0 M0, tela velha | 51/55, L0 M5 | 56/87, L5 M5 |
| Hora de Aventura | 54/124, L5 M5 | igual | 55/130, L5 M5 |
| Vampiro | 51/45, L5 M0, tela velha | igual, com a tela em dia | 51/48, L5 M0 |

As leituras a mais são as que faltavam: uma por tela, e a lista geral continua sem ser pedida.
A ficha e a mesa mudando juntas dão uma leitura só (50/59 nos Goblins, como antes); a leitura que
falha uma vez custa outra (56/97). Abrir e ficar parada custam o mesmo de antes nas seis.

### A imagem de quem está com a vez (entrega em desenvolvimento)

Os 84 pedidos de `ler_imagem_do_turno` em 10 minutos de combate eram 24 primeiras buscas (12 delas de
quem não tem imagem) e 60 repetições, todas porque o guardado da página vencia em 2 minutos: 36 da
mesma foto e 24 da mesma ausência. Agora a foto de quem está na mesa vale pela versão, que a lista de
personagens já traz; a criatura do catálogo e a escrita na hora vêm resolvidas no próprio combate; e
só a imagem de uma criação da biblioteca, que nenhuma marca acompanha, é conferida depois de 2
minutos, sem vir de novo. Nenhum intervalo mudou.

“Imagens” soma `ler_imagem_do_turno` e `ler_fotos` (pedidos/leituras).

| cenário (5 pessoas) | imagens | requisições | leituras da planilha | lido da planilha | ao navegador |
|---|---|---|---|---|---|
| 10 min, ninguém mexe (A) | 0 | 376, igual | 68, igual | 0,1 MB, igual | 0,3 MB, igual |
| 10 min, 20 rolagens (C) | 0 | 496, igual | 691, igual | 1,6 MB, igual | 0,6 MB, igual |
| combate com PV e rolagens (F) | 84/564 → 12/60 | 908 → 836 (−8%) | 4.619 → 4.114 (−11%) | 41,4 → 40,1 MB | 6,3 → 5,7 MB |
| 40 turnos, as mesmas pessoas (M) | 84/601 → 24/153 | 700 → 640 (−9%) | 2.589 → 2.141 (−17%) | 27,0 → 25,7 MB | 1,8 → 1,2 MB |
| 40 turnos sem fotos (N) | 84/468 → 0 | 700 → 616 (−12%) | 2.456 → 1.988 (−19%) | 26,0 → 25,2 MB | 1,0 MB, igual |
| 40 turnos, 8 trocas e remoções (O) | 84/597 → 48/269 | 725 → 689 (−5%) | 2.835 → 2.507 (−12%) | 28,8 → 28,1 MB | 2,5 → 2,3 MB |
| sessão de 4 h | 125/831 → 5/25 | 5.302 → 5.182 (−2%) | 12.735 → 11.931 (−6%) | 102,9 → 100,6 MB | 22,1 → 21,2 MB |
| sessão de 4 h, intensa | 718/4.838 → 5/25 | 12.793 → 12.080 (−6%) | 40.691 → 35.878 (−12%) | 346,9 → 333,1 MB | 63,5 → 57,5 MB |
| F, com o serviço avançado | 84/564 → 12/24 | 908 → 836 | 3.353 → 2.812 (−16%) | 41,6 → 40,3 MB | 6,3 → 5,7 MB |
| M, com o serviço avançado | 84/601 → 24/109 | 700 → 640 | 2.364 → 1.872 (−21%) | 27,0 → 25,7 MB | 1,8 → 1,2 MB |
| O, com o serviço avançado | 84/597 → 48/157 | 725 → 689 | 2.420 → 1.979 (−18%) | 28,9 → 28,2 MB | 2,5 → 2,3 MB |
| 4 h intensa, com o serviço avançado | 718/4.823 → 5/10 | 12.793 → 12.080 | 28.929 → 24.116 (−17%) | 348,7 → 334,9 MB | 63,5 → 57,5 MB |

As gravações são as mesmas em todos (140 em F, 622 e 1.206 nas sessões), e as leituras com a trava
presa também (688 e 687 em F; 2.378 e 4.679 nas sessões). As chamadas ao serviço avançado sobem um pouco onde a foto
passou a vir por `ler_fotos`: 921 → 944 em F, 225 → 257 em M, 339 → 414 em O.

O que sobra: a primeira vez de cada foto em cada navegador, uma busca por foto trocada, e a
conferência da imagem de uma criação da biblioteca, que lê quase o mesmo que buscá-la (cerca de 8
leituras) e só poupa a transferência. O simulador conta chamadas e volume; não mede tempo nem cota.

### As rolagens, buscadas uma vez (entrega em desenvolvimento)

Com a aba Rolagens aberta, cada mudança pedia as rolagens duas vezes no mesmo lote: o começo do
histórico (25 a 200) e as 10 mais novas, para o aviso no canto. Agora a busca do histórico serve aos
dois (`rolagensDoTopo`, em `js/paginas/campanha.js`). Com outra aba aberta, continua a consulta de 10.

| cenário (5 pessoas) | operações | `listar_rolagens` | lotes com ela em dobro | leituras da planilha | lido da planilha | ao navegador |
|---|---|---|---|---|---|---|
| 10 min, parada (A) | 376, igual | 0 | 0 | 68, igual | 0,1 MB, igual | 0,3 MB, igual |
| 20 rolagens, outra aba (C) | 496, igual | 100, igual | 0 | 691, igual | 1,6 MB, igual | 0,6 MB, igual |
| **20 rolagens, aba Rolagens (D)** | 367 → 269 | 196 → 98 | 98 → 0 | 779 → 681 (−12,6%) | 2,3 → 1,9 MB | 1,2 → 0,9 MB |
| D com 100 abertas (P) | 370 → 270 | 200 → 100 | 100 → 0 | 791 → 691 (−12,6%) | 4,0 → 3,6 MB | 3,4 → 3,1 MB |
| combate com rolagens (F) | 1.124, igual | 200, igual | 0 | 4.114, igual | 40,1 MB, igual | 5,7 MB, igual |
| duas abas por pessoa (G) | 696 → 596 | 300 → 200 | 100 → 0 | 1.270 → 1.170 (−7,9%) | 3,7 → 3,2 MB | 1,7 → 1,3 MB |
| uma rolagem, sem falha (Q) | 162 → 157 | 10 → 5 | 5 → 0 | 105 → 100 | 0,3 → 0,2 MB | 0,2 → 0,1 MB |
| Q, uma falha por pessoa (R) | 172 → 162 | 20 → 10 | 10 → 0 | 134 → 124 | 0,4 → 0,3 MB | 0,2 MB, igual |
| Q, falha por 4 min (S) | 212 → 182 | 60 → 30 | 30 → 0 | 251 → 221 (−12%) | 0,8 → 0,6 MB | 0,4 → 0,3 MB |
| sessão de 4 h | 5.741 → 5.644 | 644 → 547 | 97 → 0 | 11.931 → 11.834 (−0,8%) | 100,6 → 100,2 MB | 21,2 → 20,8 MB |
| sessão de 4 h, intensa | 14.330 → 14.138 | 2.229 → 2.037 | 192 → 0 | 35.878 → 35.686 (−0,5%) | 333,1 → 332,2 MB | 57,5 → 56,9 MB |
| D, com o serviço avançado | 367 → 269 | 196 → 98 | 98 → 0 | 714 → 616 (−13,7%) | 2,3 → 1,9 MB | 1,2 → 0,9 MB |
| P, com o serviço avançado | 370 → 270 | 200 → 100 | 100 → 0 | 726 → 626 (−13,8%) | 4,0 → 3,6 MB | 3,4 → 3,1 MB |
| 4 h intensa, com o serviço avançado | 14.330 → 14.138 | 2.229 → 2.037 | 192 → 0 | 24.116 → 23.924 (−0,8%) | 334,9 → 334,1 MB | 57,5 → 56,9 MB |

Iguais antes e depois, em todos: as requisições (269 em D, 5.182 e 12.080 nas sessões; as duas já iam
no mesmo lote), as gravações, as leituras com a trava presa (80 em D, 2.378 e 4.679 nas sessões) e as
chamadas ao serviço avançado (66 em D, 8.507 na intensa). A projeção dizia 778 → 680: a medida deu o
mesmo, 98 leituras a menos. Cada operação a menos poupa uma leitura só, porque a segunda já
aproveitava o que a primeira leu; por isso numa sessão inteira, em que essa aba fica aberta uma parte
do tempo, o ganho é pequeno.

**A marca `limpeza`** (distinguir limpeza de rolagem nova) não mudou nenhum desses números: A, C, D, F
e G iguais em requisições, operações, leituras, gravações e trava; D e G também com o serviço avançado.
Registrar uma rolagem (7 leituras, 4 na trava, 1 gravação), limpar (3, 3 e 2) e perguntar pelas marcas
(0 leituras; 6 sem marca nenhuma) custam o mesmo. A diferença é uma chave a mais nas mesmas chamadas ao
cache e de 15 a 36 bytes por resposta da pergunta.

**Sem renovar as marcas.** A renovação a cada 4 horas podia repor uma marca antiga por cima de uma
mudança, e saiu. As marcas vencem em 6 horas e cada página relê a parte uma vez. Cinco pessoas, com a
campanha à vista o tempo todo:

| cenário | requisições | operações | leituras da planilha | gravações | leituras com a trava |
|---|---|---|---|---|---|
| 10 min: A, C, D, F, G | iguais | iguais | iguais | iguais | iguais |
| sessão de 4 h | 5.182, igual | 5.644, igual | 11.834, igual | 622, igual | 2.378, igual |
| 12 h, parada | 27.024 → 27.044 | 27.024 → 27.054 | 4.874 → 5.078 (+4,2%) | 60, igual | 62, igual |
| 12 h, 240 rolagens e mais nada | 28.484, igual | 28.484, igual | 12.619, igual | 300, igual | 1.021, igual |

Na campanha movimentada nada muda porque a renovação já não acontecia: toda gravação, de qualquer
parte, adiava a de todas, e as partes que ninguém mexia venciam em 6 horas do mesmo jeito. O custo da
parada é, por pessoa e a cada 6 horas, uma leitura da campanha e um lote (personagens e rolagens).

Uma pergunta sozinha, em idas ao cache (ler + gravar) e leituras da planilha; nenhuma pede a trava:

| pergunta | antes | agora |
|---|---|---|
| todas as marcas lá | 3 + 0, 0 leituras | igual |
| 4 horas depois | 4 + 3, 4 leituras | 4 + 2, 4 leituras |
| sem a chave da renovação | 3 + 1, 0 leituras | 3 + 0, 0 leituras (a chave não existe mais) |
| sem uma marca | 4 + 1, 0 leituras | igual |
| todas vencidas | 5 + 5, 6 leituras | igual |
| duas juntas, com todas vencidas (soma) | 10 + 9, 10 leituras | igual |

As leituras de “4 horas depois” e parte das de “vencidas” são da sessão e do papel, que vencem em
minutos. Quem só assiste a uma campanha pública, sem ninguém da mesa por perto, relia a campanha a cada
minuto; agora, uma vez a cada 6 horas.

Para trocar latência por menos execuções, aumente `INTERVALO_ATIVO` e
`INTERVALO_CALMO` em `js/sincronia.js`.

---

## O que foi medido, e o que isso vale

```bash
deno run --allow-read testes/medir.js
deno run --allow-read --allow-write testes/medir.js --json depois.json
deno run --allow-read testes/medir.js --comparar antes.json
deno run --allow-read testes/medir.js --backend caminho/da/versao/antiga
deno run --allow-read testes/medir.js --grande --no-meio
```

Monta uma mesa de vinte contas, 61 fichas com foto (uma delas de 300 KB, em
vários blocos), avatares, três campanhas de tamanhos diferentes e mil e quinhentas
rolagens, e conta o que cada operação custa. Os cenários incluem cache vazio e
aquecido, ficha pequena e grande, mesa de dois e de oito personagens.

`--backend` carrega os `.gs` de outra pasta: é assim que as duas versões são
medidas sobre exatamente o mesmo conjunto de dados. `--comparar` põe as duas
medições lado a lado, casadas pelo rótulo — um cenário que só existe de um lado
aparece como "(novo)", para renomear um cenário não parecer melhoria.

`--grande` mede contas com muito (60 fichas, 300 criações, 30 campanhas, 60 notas) e
mais imagens em cada pedido. `--no-meio` acrescenta, no fim, as leituras com outra
pessoa excluindo um registro em cada ponto: quanto custam em paz e no pior deles.

A comparação v2.15 → v2.16 está em "A v2.16: medir primeiro, depois cortar",
acima.

Comparação entre a v2.0.0 e a v2.1.0, no mesmo cenário:

| operação | chamadas ao Sheets | dados da planilha |
|---|---|---|
| conferir sessão | 12 → 5 | 8,0 KB → 782 B |
| tela inicial | 32 → 13 | 521 KB → 22 KB |
| lista de personagens | 32 → 14 | 1.368 KB → 59 KB |
| abrir ficha | 12 → 5 | 477 KB → 17 KB |
| ler foto | 16 → 9 | 1.363 KB → 36 KB |
| painel da mesa | 24 → 16 | 1.367 KB → 510 KB |
| histórico, uma página de 1.500 | 20 → 12 | 347 KB → 254 KB |
| salvar ficha | 23 → 13 | 487 KB → 27 KB |
| botão do painel do mestre | 19 → 9 | 485 KB → 25 KB |
| registrar rolagem | 27 → 16 | 815 KB → 40 KB |
| salvar foto | 19 → 9 | 1.377 KB → 36 KB |
| **soma do cenário** | **382 → 240** | **9.539 KB → 1.886 KB** |

E o que o lote faz com o número de **requisições ao Apps Script**,
verificado no navegador contra o backend rodando de verdade:

| tela | antes | depois |
|---|---|---|
| abrir uma ficha | 4 | 1 |
| abrir uma campanha | 3 | 1 |
| seis cliques rápidos no botão do mestre | 6 | 1 |

Contra um Apps Script que ainda não conhece a ação `lote`, essas telas voltam
sozinhas ao número antigo de requisições. O lote é otimização, não requisito, e
`testes/executar-frontend.js` tranca isso.

### O que estes números NÃO são

**Não são tempo.** A planilha do medidor é um array em memória e
responde em microssegundos. Latência de rede, fila do `LockService` e
cota de execução simultânea não existem lá.

**Não são capacidade validada.** Nada aqui prova que o sistema aguenta
vinte pessoas. Prova que ele pede menos e carrega menos do que pedia
antes, o que é uma propriedade do código e não do ambiente.

**Não são porcentagem de melhoria sentida.** Menos chamadas e menos
dados levam a menos tempo, mas a relação não é proporcional e depende do
dia do Google.

### O que continua sem validação

**O backend nunca rodou numa implantação real do Apps Script.** Ele roda
no simulador de `testes/apps-script-simulado.js`, que é fiel no que
importa — criptografia de verdade, entrada por `doPost`, limites do
`CacheService` — mas não é o Google.

---

## A instrumentação, e como ligá-la

O backend conta o que faz, sempre: chamadas ao Sheets, células, fichas remontadas,
blocos lidos, projeções aproveitadas, acertos de cache, tempo esperando a trava e
tempo com ela. Contar custa somas de inteiros numa memória que morre com a
resposta.

O que o interruptor liga é o REGISTRO disso:

```js
ligarDiagnostico()     // no editor do Apps Script
desligarDiagnostico()
```

Com ele ligado, cada requisição escreve uma linha no log do Apps Script
(Execuções → registros) e devolve o mesmo no campo `diag` da resposta:

```
R.A.M.A. perf {"acao":"listar_personagens_campanha","ms":812,"sessaoMs":34,
"travaMs":0,"presaMs":0,"sheets":13,"leituras":5,"escritas":0,"celulas":1840,
"cache":"3/4","fichas":0,"blocos":0,"resumos":"8/8","resposta":6612}
```

| campo | o que é |
|---|---|
| `ms` | o tempo do servidor: da entrada do `doPost` até a resposta ficar pronta |
| `sessaoMs` | quanto disso foi conferir quem está pedindo |
| `travaMs` / `presaMs` | esperando a trava / segurando a trava |
| `sheets` | viagens ao serviço do Sheets, com `leituras` e `escritas` |
| `celulas` | células que atravessaram numa direção ou na outra |
| `cache` | acertos / consultas ao `CacheService` |
| `fichas` | fichas remontadas — o número que o painel da mesa existe para manter em zero |
| `blocos` | blocos de ficha lidos |
| `resumos` | projeções aproveitadas / total |
| `lotes` | (v2.46) leituras em lote pelo serviço avançado — cada uma conta também como uma viagem em `sheets` |
| `preCarregadas` | (v2.46) abas trazidas inteiras pelos lotes |
| `loteFalhou` | (v2.46) 1 quando o lote falhou e a requisição voltou ao `getValues`; o motivo está no log |
| `resposta` | caracteres da resposta |

Três coisas que ela não faz, de propósito: **não grava nada na planilha** (uma
linha por requisição numa aba seria uma escrita por leitura), **não registra
token, senha, id de conta, nome nem conteúdo de ficha**, e **não muda decisão
nenhuma** — ligada ou desligada, a resposta é a mesma fora do campo `diag`.

### Do lado do navegador

`js/rede.js` mede a viagem inteira e, quando a resposta traz `diag.ms`, desconta:

```js
RAMARede.medicoes()
// { viagens: 12, totalMedioMs: 940, servidorMedioMs: 310, redeMediaMs: 630,
//   ultimas: [ { acao, totalMs, servidorMs, redeMs, sheets, celulas, fichas } ] }
```

Com `localStorage.setItem("rama.diag", "1")`, cada viagem também vira uma linha no
console. Tudo fica na memória da página, nas últimas cinquenta viagens; nada sai do
navegador.

É essa diferença que separa "o Apps Script está lento" de "a viagem até ele está
lenta" — e só quem está nas duas pontas consegue separar.

---

## Medir de verdade, numa implantação

Isto exige uma implantação **de teste**, separada da que a mesa usa.
Nunca meça carga na produção.

### 1. Uma cópia para medir

- duplique a planilha (Arquivo → Fazer uma cópia);
- crie um projeto novo no Apps Script com os três `.gs`;
- aponte `RAMA_PLANILHA_ID` para a cópia;
- rode `setupRama()` e `gerarPepper()`;
- crie contas de teste com `criarUsuario()`;
- publique como app da Web e anote a URL `/exec`.

### 2. Encher com dados

Rode isto no editor do Apps Script, ajustando os números. Ele usa as
funções do próprio backend. As fichas nascem no **formato antigo**
(inteiras em `fichaJson`), que continua sendo lido; para medir fichas em
blocos, salve cada uma uma vez pelo site depois de criá-las — ou crie-as
pelo próprio site.

```javascript
function encherParaMedir() {
  var conta = acharPor(ABAS.USUARIOS, 'usuario', 'teste');
  for (var i = 0; i < 40; i++) {
    inserir(ABAS.PERSONAGENS, {
      id: novoId(), ownerId: conta.id, nome: 'Ficha ' + i,
      campanhaId: '', classe: 'Combatente', origem: 'Militar',
      criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(),
      rev: 1, fichaJson: JSON.stringify({ nome: 'Ficha ' + i, pericias: [], status: [] }),
    });
  }
}
```

### 3. Cronometrar do lado do servidor

O jeito mais direto é medir dentro do próprio Apps Script, onde não há
latência de rede no meio:

```javascript
function cronometrar() {
  var alvos = [
    ['listar_personagens', {}],
    ['resumo', {}],
    ['ler_personagem', { personagemId: 'COLE_UM_ID' }],
  ];
  var token = 'COLE_UM_TOKEN_DE_TESTE';

  alvos.forEach(function (par) {
    reiniciarExecucao();
    var inicio = Date.now();
    doPost({ postData: { contents: JSON.stringify(
      Object.assign({ acao: par[0], token: token }, par[1])) } });
    console.log(par[0] + ': ' + (Date.now() - inicio) + ' ms');
  });
}
```

Rode **três vezes** e use a última. A primeira paga o arranque do
contêiner e não representa o uso normal.

### 4. Cronometrar do lado do navegador

Abra o console em qualquer tela do R.A.M.A. logado na implantação de
teste:

```javascript
async function medir(nome, fn, vezes = 5) {
  const t = [];
  for (let i = 0; i < vezes; i++) {
    const a = performance.now();
    await fn();
    t.push(Math.round(performance.now() - a));
  }
  console.log(nome, t, 'mediana', t.sort((x, y) => x - y)[Math.floor(vezes / 2)] + ' ms');
}

await medir('listar personagens', () => RAMAApi.listarPersonagens());
await medir('abrir ficha (lote)', () => RAMAApi.lote([
  { acao: 'ler_personagem', personagemId: 'COLE_UM_ID' },
  { acao: 'ler_foto', personagemId: 'COLE_UM_ID' },
  { acao: 'listar_campanhas' },
]));
```

Isto inclui a rede e o arranque, que é o que a pessoa sente. Descarte a
primeira medição de cada série.

### 5. Simular vinte pessoas

Duas coisas diferentes, e confundi-las é o erro clássico:

**Vinte pessoas usando** não são vinte requisições simultâneas. Uma mesa
de RPG tem rajadas — todo mundo abre a ficha no começo da sessão — e
longos intervalos em que quase nada acontece. O pico realista é uma
dezena de requisições no mesmo segundo, algumas vezes por sessão.

**Vinte execuções simultâneas** é outra coisa, e o Apps Script tem cota
para isso. Uma implantação "executar como eu" com "qualquer pessoa" tem
limite de execuções simultâneas por usuário do script — quando ele é
atingido, a resposta é um erro, não uma fila.

Para provocar a rajada, do console de uma aba logada:

```javascript
const inicio = performance.now();
const r = await Promise.all(
  Array.from({ length: 12 }, () => RAMAApi.listarPersonagens())
);
console.log(Math.round(performance.now() - inicio) + ' ms',
            r.filter(x => x.ok).length + '/12 ok');
```

Note que a deduplicação em voo do `js/api.js` juntaria pedidos idênticos.
Para medir concorrência real, varie o pedido — por exemplo, alterne
entre `listarPersonagens`, `resumo` e `listarCampanhas`.

**Nunca rode isto contra a implantação que a mesa usa.**

### 6. Medir a fila da trava

Grave em duas abas ao mesmo tempo e veja quanto a segunda espera:

```javascript
const inicio = performance.now();
const r = await Promise.all([
  RAMAApi.salvarFoto('ID_A', 'data:image/png;base64,AAAA'),
  RAMAApi.salvarFoto('ID_B', 'data:image/png;base64,AAAA'),
]);
console.log(Math.round(performance.now() - inicio) + ' ms', r.map(x => x.ok));
```

Se alguma responder `ocupado`, a trava não foi obtida em 25 segundos —
o sinal de que a fila está longa demais.

---

## Se ainda estiver lento

Em ordem de esforço:

1. **Limpar o histórico de rolagens.** A varredura da aba
   `CAMPANHA_ROLAGENS` cresce com o tamanho dela, não com o da página. O
   botão "Limpar" existe para isso.

2. **Reduzir `LADO_FOTO` em `js/config.js`.** Fotos menores são a maior
   economia disponível sem mexer em código.

3. **Ligar o serviço avançado do Sheets.** Desde a v2.46 o backend usa
   `Sheets.Spreadsheets.Values.batchGet` quando o serviço está habilitado —
   ver "Leituras em lote — como ligar", no topo. Sem ele, tudo funciona pelo
   caminho padrão.

4. **Aumentar `TEMPO_LIMITE_MS`.** Não deixa nada mais rápido; só evita
   que o navegador desista de uma resposta que ia chegar.

5. **Espaçar a atualização automática.** `INTERVALO_ATIVO` e
   `INTERVALO_CALMO` em `js/sincronia.js`: menos execuções do Apps Script,
   mudanças dos outros chegando mais devagar.
