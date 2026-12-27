# Campanhas, combate e histórico

O que a campanha guarda, onde cada coisa mora e por quê.

### Aliados e nome do personagem — v2.24

Aliados pertencem à ficha universal ou de Ordem. Cada um é uma cópia independente
de criatura com recursos próprios. Vincular não cria participante de combate nem
aplica bônus ou regras de companheiro automaticamente. A consulta do aliado e o
painel de criatura do combate compartilham `js/criatura-painel.js` e o motor de dados.

O aliado registra a ação na campanha do personagem com seu nome identificado.
O cartão do mostrador central aparece dentro da janela de consulta. Reenviar
resultado não rola novamente nem duplica o histórico, que mantém sua visibilidade.

Renomear mantém o ID do personagem. Cartões e respostas do combate consultam o
nome atual. A sincronização de personagens atualiza o combate mesmo sem mudar
a revisão dele; nomes históricos guardados nas ações permanecem intactos.

Permissões estão em [PERMISSIONS.md](PERMISSIONS.md); este documento trata da
estrutura.

---

## As abas da campanha

Montadas em `js/paginas/campanha.js`. As duas últimas só existem para o mestre —
não são renderizadas desabilitadas, simplesmente não entram na lista.

| Aba | Quem vê | O que faz |
|---|---|---|
| Visão geral | todos | capa da campanha com o nome, mesa, avisos (rolagens do mestre ocultas, status escondidos) |
| Personagens | membros | grade de cartões: recursos com barra; o mestre ajusta os de todos, o jogador os dos próprios personagens; chave **Esconder status dos jogadores** (mestre) |
| Rolagens | membros | histórico paginado; rolagem livre só para o mestre |
| Documentos | membros | só os documentos liberados para você |
| Combate | membros | só os combates liberados para você: ordem, rodada e turno; ficha do participante selecionado (só o mestre) |
| Hexatombe | membros, **só com a mecânica ligada** | o modo de campanha do Arquivos Secretos 2 — ver [Hexatombe](#hexatombe-v230) |
| Hacking | membros, **só com a mecânica ligada** | a regra opcional do Arquivos Secretos 4 — ver [Hacking](#hacking-v238) |
| Perigos | membros, **só com a mecânica ligada** | os perigos complexos do Arquivos Secretos 5 — ver [Perigos complexos](#perigos-complexos-v248) |
| Notas | **mestre** | anotações privadas, gerais ou por personagem |
| Configurações | **mestre** | sistema da campanha, nome, visibilidade, rolagens ocultas, mecânicas opcionais do sistema, regras da mesa (Ordem), participantes |

O espectador de campanha pública não tem abas: vê o nome, a capa e a descrição.

### Regras da mesa (Ordem I, entrega em desenvolvimento)

Em Configurações, o mestre soma, multiplica ou troca por fórmula os valores que
as regras de Ordem calculam, para todas as fichas de Ordem vinculadas — as de
agora e as que entrarem depois. A prévia usa os personagens da campanha (ou um
exemplo), o rascunho só vale ao salvar, e o histórico mostra quem mudou o quê.
Na Visão geral, todo membro vê as regras que valem. A página calcula os cartões
e o combate com elas; cada ficha também (ver
[ORDEM-REGRAS.md](ORDEM-REGRAS.md#regras-da-mesa-sobre-valores-calculados-entrega-em-desenvolvimento)).

### O sistema da campanha (v4.0)

Toda campanha tem um sistema de RPG — Ordem Paranormal, Oblívio, Vampiro: A Máscara ou Universal —,
escolhido na criação (com a capa de cada um) e mostrado na lista, no topo da
campanha e no seletor de campanha da ficha. O sistema decide as abas de
sistema e o que o servidor aceita; o resto (Visão geral, Personagens, Rolagens,
Documentos, Notas, Configurações) é da plataforma e existe em todas.

| | Ordem Paranormal | Oblívio | Vampiro (v5.0) | Universal |
|---|---|---|---|---|
| quem conduz | Mestre | Testemunha | Narrador | Mestre |
| Combate (rastreador do núcleo) | sim, com condições e efeitos contados por turno | não (a mesa conduz as cenas) | não (conflitos na crônica) | sim, sem automação nas fichas |
| ferramentas próprias | Sincronia Conectiva | mesa da Testemunha | Crônica | — |
| mecânicas opcionais | Hexatombe, Hacking, Perigos complexos | — | — | — |

**A Crônica (Vampiro, v5.0).** A aba do Narrador: época, história, sessão,
noite, cena (destaque, abstraída, interlúdio; modo de jogo) e turno — cada passo
gera os momentos certos nas fichas de Vampiro da campanha, aplicados pelo
servidor (a sessão não é uma noite; a noite traz a Checagem do despertar; o fim
da sessão, Ambição, XP e Remorso). Também: XP, Máculas, dano, Checagem pedida e
Diablerie nas fichas; Princípios da Crônica; coterie e Domínio com a parada;
PNs e antagonistas a partir dos modelos do livro (copiados), visíveis ou
ocultos; o Mapa de Relacionamentos; conflitos; testes estendidos; Memoriam;
favores; e o registro, com notas privadas. Os jogadores veem a vista deles,
calculada no servidor. Ver [VAMPIRO.md](VAMPIRO.md).

**A Mesa de Ooo (Hora de Aventura, entrega em desenvolvimento).** A aba do mestre
numa campanha de Hora de Aventura (o rastreador de combate do núcleo não é usado):
aventura, sessão, cena, combate, rodada e a vez; iniciativa com desempate; áreas;
personagens do mestre do livro, em branco ou do Homebrew (visíveis ou ocultos, com o que
revelar de saúde e estados); testes com reação, ajuda, competição e magníficos, rolados
no servidor, com a prévia do que a aplicação muda; regras opcionais da mesa (áreas controladas,
economia de ações); dano, cura, estados, PH (inclusive o do mestre, p. 212) e XP nas fichas
pelo diário de operações; registro e notas privadas. Uma ação que ficou sem resposta pode ser
tentada de novo sem aplicar duas vezes. Os jogadores veem a vista deles,
calculada no servidor. Ver [HDA.md](HDA.md).

- **Trocar o sistema** é do mestre, em **Configurações → Sistema da campanha**.
  Antes de confirmar, a tela lista o que fica suspenso, o que passa a valer, o
  que volta guardado de quando a campanha era daquele sistema e quantas fichas
  vinculadas são de outro sistema.
- A troca **não converte fichas, não desvincula ninguém e não apaga nada**. As
  ferramentas do sistema anterior ficam suspensas — o servidor as recusa com
  `outro_sistema` — e voltam como estavam se a campanha voltar a ele.
- Uma ficha de outro sistema numa campanha continua com o cartão do sistema
  dela, mas sem as ferramentas de mesa da campanha.
- **Campanha antiga** (anterior à v4.0, sem o campo): Ordem Paranormal, ou
  Oblívio se a mesa da v3.0 estava ligada nela. A tela de Configurações avisa, e
  salvar as configurações grava o sistema. Ver [SISTEMAS.md](SISTEMAS.md).

### Mecânicas opcionais (v2.47)

Desde a v4.0 elas são do sistema da campanha: as três abaixo são de Ordem e só
aparecem numa campanha de Ordem.

Hexatombe, Hacking e (v2.48) Perigos complexos são **opcionais por campanha**:
desligadas, as abas não existem para ninguém — nem para o mestre. Quem liga e
desliga é o mestre, em **Configurações → Mecânicas opcionais**. Campanha nova
começa com as três desligadas.

- O interruptor é o `ativo` que cada mecânica já guardava na própria aba do banco
  (`CAMPANHA_HEXATOMBE`, `CAMPANHA_HACKING`), gravado por `salvar_hexatombe` e
  `salvar_hacking` — que conferem que é o mestre. Não há coluna nem ação nova.
  Antes da v2.47 o mestre via as duas abas sempre e o `ativo` só decidia o que os
  jogadores viam; agora decide para todos.
- **Desligar não apaga nada.** Ligar de novo volta ao estado em que estava (dia,
  equipes, cenas, diário). Desligar o Hexatombe também fica no diário dele.
- A mudança chega às outras janelas pela atualização automática (a gravação marca
  a parte `campanha` da mesa). Quem estava na aba que sumiu vai para a Visão geral;
  quem estava em outra aba só vê a tira de abas mudar — um formulário pela metade
  fica como está.
- **As fichas não mudam.** Cada ficha continua escolhendo se liga a regra dela
  (Participação no Hexatombe e as outras de `js/ordem/opcionais.js`); ligar a
  mecânica na campanha não liga nada nas fichas, e desligá-la não desliga.

A campanha aberta **se atualiza sozinha** — ver
[Atualização automática](#atualização-automática). O antigo bloco "Panorama" (as
contagens da Visão geral) saiu na v2.12: a identificação e a mesa já diziam o que
ele dizia.

---

## O banco

Tabelas próprias, e a razão de nenhuma delas caber no `dadosJson` da
campanha: rolagens crescem sem fim, documentos e a capa carregam imagem, notas e
combates têm permissão própria e são editados de forma independente. Enfiados num só
JSON, abrir a campanha baixaria tudo e uma nota nova reescreveria o histórico
inteiro.

| Aba | Guarda |
|---|---|
| `CAMPANHA_MEMBROS` | `id, campanhaId, userId, papel, criadoEm` |
| `CAMPANHA_ROLAGENS` | `id, campanhaId, autorUserId, personagemId, tipo, nome, visibilidade, criadoEm, dadosJson` |
| `CAMPANHA_DOCUMENTOS` | `id, campanhaId, nome, descricao, visiveisJson, criadoEm, atualizadoEm, rev` |
| `CAMPANHA_DOCUMENTOS_IMAGENS` | `documentoId, campanhaId, imagem, atualizadoEm` |
| `CAMPANHA_NOTAS` | `id, campanhaId, personagemId, pasta, titulo, criadoEm, atualizadoEm, conteudo` |
| `CAMPANHA_COMBATES` | `id, campanhaId, nome, estado, visiveisJson, criadoEm, atualizadoEm, rev, dadosJson` |
| `CAMPANHA_CAPAS` (v2.12) | `campanhaId, atualizadoEm, largura, altura, imagem` |

`CAMPANHAS` ganhou a coluna `visibilidade`. `HOMEBREW` também. O `dadosJson` da
campanha guarda, além da descrição e de `rolagensMestreOcultas`, a chave
`ocultarStatusJogadores` (v2.12) — um booleano, nunca uma imagem.

**O vínculo personagem↔campanha continua morando no personagem** (`campanhaId`),
e só nele. Guardar dos dois lados exigiria manter dois lugares em sincronia, e a
primeira gravação que falhasse deixaria um personagem numa campanha que não sabe
dele. A coluna `campanhaId` é a que vale: é ela que decide permissão, e desde a
v2.15 a leitura da ficha a coloca dentro do que sai para o navegador.
`criar_personagem` e `salvar_personagem` gravam o valor aceito nos dois lugares;
`vincular_personagem`, `salvar_participantes` e `excluir_campanha` gravam só a
coluna — a ficha, que pode ter centenas de milhares de caracteres, não é lida nem
reescrita para mudar de mesa.

**Três caminhos põem um personagem numa campanha**, todos conferidos no servidor:

| onde | quem | ação |
|---|---|---|
| criação da ficha (universal ou Ordem) | o dono | `criar_personagem` |
| seletor **Campanha** no modo edição da ficha — universal (aba Geral, identidade) e Ordem (aba Geral, painel Identidade) | o dono | `salvar_personagem` |
| **+ Adicionar personagem** na aba Personagens da campanha | o dono, mestre ou jogador da campanha | `vincular_personagem` |

Em todos, a conta dona precisa ser mestre ou jogadora da campanha; espectador não
põe personagem. O seletor da ficha só oferece essas campanhas. **Só o dono troca a
campanha de uma ficha**: o mestre que abre a ficha de um jogador vê o campo travado,
e `salvar_personagem` feito por quem não é dono mantém a campanha que estava — sem
isso, um mestre levaria a ficha do jogador para outra mesa dele. Tirar da campanha
é do dono (ficha, ou menu do cartão) ou do mestre (menu do cartão).

**Membros usam ID de usuário, nunca nome ou username.** Renomear uma conta não
pode dar nem tirar acesso de ninguém.

**Excluir uma campanha** leva tudo o que é da mesa, de todos os sistemas por que ela passou e das mecânicas desligadas. As fichas ficam, só sem campanha. O que
cada aba faz, quando a exclusão vale e quem a termina: [DATABASE.md](DATABASE.md), “Excluir uma campanha”. Na tela:

| O que aconteceu | O que a pessoa vê |
|---|---|
| Terminou | A lista já sem ela. Quem excluiu pela lista lê “<nome> foi removida.” |
| Vale, e ainda há o que tirar | Volta para a lista, que termina o trabalho; se sobrar, uma faixa diz de qual campanha, com **Continuar agora** |
| Sem resposta | “O servidor não respondeu”, com **Tentar de novo**: pode ter valido, e repetir é seguro. Se já tinha saído, “<nome> já tinha sido removida.” |
| Recusada | O motivo; a campanha continua como estava |

---

## Capa da campanha

Ela aparece em dois lugares: na Visão geral, em tamanho grande, e no cartão da
**lista de campanhas**, no lugar das iniciais (v2.16). Nos dois casos a imagem vem
sob demanda: a listagem manda `capaVersao`, e o navegador pede em lote por
`ler_capas` só as que ainda não tem, guardando por versão no aparelho.

Uma imagem por campanha, numa faixa 3:1 no topo da Visão geral, com o nome da
campanha e o papel de quem olha escritos por cima — a imagem nunca é a única
identificação.

**Fora do `dadosJson`.** A imagem mora em `CAMPANHA_CAPAS`, uma linha por
campanha. Dentro do JSON da campanha, salvar a descrição ou ligar uma chave
reenviaria a imagem inteira. As quatro primeiras colunas são leves: `ler_campanha`
diz se há capa, de que tamanho e de quando sem ler a imagem, e a imagem vem à
parte, por `ler_capa_campanha`. A página a guarda na memória pela data: trocar de
aba não a baixa de novo.

**O fluxo do mestre:**

1. **+ Adicionar capa** (ou **Trocar capa**) escolhe o arquivo e abre o **editor de
   imagem compartilhado** (`js/imagem-editor.js`, destino `capa`, v2.27): faixa 3:1,
   a imagem inteira em volta com a área de fora apagada, e a miniatura do arquivo
   que vai ser salvo.
2. O recorte se ajusta arrastando a imagem (mouse ou dedo; pinça no celular), pelo
   **Zoom** (controle, botões − e +, roda do mouse) e pelas posições horizontal e
   vertical — ou com as setas e +/− no palco. **Redefinir enquadramento** volta ao
   início. Nada sobe antes de **Usar imagem**; **Cancelar** ou Esc não grava nada.
3. Ao confirmar, sobe só o recorte: até 1500 × 500 px, codificado (WebP, ou JPEG
   quando não há transparência; PNG quando há) até 40.000 caracteres, reduzindo aos
   poucos se preciso. Se nem assim couber, o envio é recusado com o motivo — nunca
   truncado — e o editor continua aberto. O servidor confere de novo: formato
   `data:image/(webp|jpeg|png)`, dimensões de 1 a 4096 px e o limite da célula
   (`dados_grandes`).
4. **GIF animado:** a janela oferece **Usar GIF original** (bytes intactos, até
   1 MB e 4096 px; a faixa mostra o centro), **Recortar mantendo a animação**
   (v9.20.0, `js/gif.js`: todos os quadros recortados e reduzidos para o tamanho
   do destino, com os mesmos tempos e até 255 cores — também para o GIF grande
   demais para ir inteiro) ou **Recortar como imagem estática** (o primeiro
   quadro, por escolha explícita, com a prévia do resultado).
5. **Remover** pede confirmação e apaga a linha.

A imagem chega na proporção da faixa, então a ocupa sem distorcer e sem cortar nada
que o mestre não tenha visto na prévia. O botão mostra "Enviando…" enquanto a
planilha trabalha, e o editor não fecha nesse meio-tempo; uma falha mantém o
editor aberto com o mesmo recorte, para tentar de novo.

**Quem faz o quê.** Só o mestre grava, troca ou remove (`exigirMestre`). Ler passa
por `contextoDaCampanha`: a capa de campanha privada não sai para quem está de
fora, nem pedindo `ler_capa_campanha` direto pelo id; a de campanha pública aparece
para o espectador, como o nome e a descrição. Campanha sem capa — todas as
anteriores à v2.12 — mostra ao mestre um convite para adicionar e, aos outros,
nada.

---

## Atualização automática

Quem está com a campanha aberta vê o que os outros mudaram — recursos,
iniciativas, rodada e turno, participantes, quem pode ver, a capa, documentos e
rolagens — **sem recarregar a página**. Não é tempo real: o Apps Script não mantém
conexão aberta, então o navegador pergunta de tempos em tempos
(`js/sincronia.js`).

### A pergunta é leve

`sincronizar_campanha` não traz dado nenhum: traz as **marcas** de cada parte da
campanha (`campanha`, `membros`, `personagens`, `combates`, `documentos`,
`rolagens`, `limpeza` e as mesas dos sistemas). Uma marca é um carimbo curto no `CacheService` (tempo + trecho
aleatório), trocado por toda gravação que muda aquela parte; o servidor as lê do
cache, sem tocar na planilha. Quando uma marca muda, a página busca **só aquela
parte**, pelo caminho normal e com todas as conferências de permissão. Saber que
"os combates mudaram" não revela o combate.

| gravação | marca que muda |
|---|---|
| nome, descrição, visibilidade, rolagens ocultas, capa | `campanha` (+ `membros` se a visibilidade mudou) |
| **Esconder status dos jogadores** | `campanha`, `personagens`, `combates` |
| participantes | todas |
| ficha salva, ajuste rápido, resumo de recursos, vincular/desvincular, excluir ficha | `personagens`, `combates` |
| criar ou duplicar ficha já numa campanha, foto | `personagens` |
| combate criado, gravado, operado ou excluído | `combates` |
| documento criado, editado, excluído, imagem trocada | `documentos` |
| rolagem registrada | `rolagens` (e repete a `limpeza` que vale) |
| histórico limpo | `rolagens`, `limpeza` |

`limpeza` é a hora da última limpeza do histórico (`L0`: nunca), a mesma da campanha. Igual à
de antes, a mudança em `rolagens` foi só rolagem. Diferente ou ausente, pode ter sido limpeza, e a
página descarta o que já estava a caminho. Por isso ela não tem marca de reserva: sem valor no
cache, não vai na resposta.

O papel de quem pergunta é conferido na planilha e guardado por até 5 minutos numa
chave que inclui as marcas de `membros` e `campanha`: entrar, sair ou mudar a
visibilidade troca a marca, e o papel é conferido de novo na pergunta seguinte.
Esse papel em cache só decide se a pessoa recebe marcas — nunca dado.

Se o cache perder uma marca (o Google descarta entradas quando quer, e nenhuma dura
mais de 6 horas), a primeira pergunta de quem alcança a campanha a cria (o espectador, só
as duas que recebe), com um valor que ninguém viu: cada página aberta busca essa parte uma vez, e daí em diante só quando
ela mudar. Se o cache não guarda nem isso, vale uma marca de reserva que muda a cada
minuto: o pior caso é buscar a parte uma vez por minuto, nunca perder uma mudança.
Ninguém regrava uma marca com o valor que leu antes: entre a leitura e a gravação, outra
pessoa pode ter mudado aquela parte, e a marca antiga de volta esconderia a mudança. Por
isso não há renovação: a marca vence, é criada de novo, e cada página relê a parte uma vez.
Se o cache recusa a marca de uma mudança, a antiga é apagada, para não a esconder.
Ao abrir, as marcas são lidas **antes** dos dados da campanha (`anotarMarcas`): o que alguém
mudar no meio da abertura aparece como diferença na primeira pergunta.

O que não troca marca nenhuma não chega sozinho a uma campanha aberta: o nome de
exibição e a foto de uma conta aparecem em Participantes ao recarregar a página ou na
próxima mudança da campanha.

### O ritmo, e a latência de verdade

| situação | intervalo entre perguntas |
|---|---|
| aba **Personagens** ou **Combate** aberta | ~8 s |
| outras abas | ~20 s |
| página escondida (outra aba do navegador, tela bloqueada) | não pergunta; ao voltar, pergunta na hora |
| falha | a espera dobra a cada falha, até 1 minuto; volta ao normal na primeira resposta boa |

Cada espera varia ±10%, para vinte navegadores da mesma mesa não perguntarem no
mesmo instante. Trocar de aba da campanha pergunta na hora. Quem é tirado da
campanha ou perde a sessão para de perguntar.

**Latência esperada** de uma mudança feita por outra pessoa: o intervalo (até ~8 s
nas abas de mesa, ~20 s nas outras) + a resposta das marcas (normalmente menos de
2 s) + a busca da parte que mudou (1 a 3 s). Na prática, **de 2 a 15 segundos nas
abas de mesa e até ~25 segundos nas outras** — mais quando o Apps Script está
"acordando". Quem fez a mudança vê na hora; quem só olha, nesse intervalo.

**Carga.** Com vinte pessoas nas abas de mesa, são cerca de 2,5 perguntas por
segundo, cada uma uma leitura de cache. As leituras de planilha só acontecem quando
algo mudou, e só da parte que mudou. As perguntas contam na cota de execuções do
Apps Script da conta que publicou o backend (ver [PERFORMANCE.md](PERFORMANCE.md)).

### O que cada aba faz com a mudança

Toda busca provocada pela sincronização é de **segundo plano**: acende só o selo
"Atualizando…", nunca uma tela de carregamento, e uma falha nela não troca o que
está na tela por um erro.

| aba | ao chegar mudança |
|---|---|
| Visão geral | redesenha capa, mesa e avisos |
| Personagens | atualiza cartão por cartão; recurso sendo digitado ou com gravação pendente não é tocado; cartões novos entram, os que saíram somem; a ocultação ligada ou desligada tira ou devolve os números dos cartões alheios |
| Rolagens | busca de novo do começo, do tamanho do que já estava aberto (até 200 linhas) |
| Documentos | busca a lista; documento que não mudou continua com o mesmo cartão (aberto como estava, sem baixar a imagem de novo); o que deixou de ser liberado some |
| Combate | cada combate passa pela fila dele (ver [Conflitos e falhas](#conflitos-e-falhas)): o que chegou é conciliado com o que está pendente antes do próximo envio; a linha não foge de baixo de uma iniciativa sendo digitada; a ficha aberta no painel lateral recarrega só se não houver nada pendente nela nem campo em edição |
| Configurações | avisa que a campanha mudou em outro lugar, sem apagar o formulário |

Quando a mesma resposta pede mais de uma busca (um PV muda a mesa e o combate), elas vão numa
requisição só, cada uma com a própria permissão e a própria resposta. Se uma falha, as outras
valem, e só ela volta a ser pedida, nas perguntas seguintes e cada vez mais espaçada (até 1
minuto). Uma resposta que chega depois de outra mais nova é descartada, e uma mudança que chega
com a lista ainda a caminho pede outra.

**A busca que falhou só se resolve com outra começada depois dela.** Uma resposta mais antiga que
chega por último não encerra a recuperação, e uma falha antiga não reabre o que já veio. Cada
consumidor responde por si: a lista da aba Rolagens e o cartão das recebidas, por exemplo. Uma
mudança nova é buscada na hora, sem esperar a vez da recuperação.

O mesmo vale para as mesas dos sistemas (Hexatombe, Hacking, Perigos, Viagens, Oblívio, Vampiro,
Goblins, BRUTAL, Tormenta20, Ordem II e Hora de Aventura) e para as fichas que acompanham a mesa.
Se a mesa está com uma ação em andamento, a leitura fica para a pergunta seguinte. Só a mesa
aberta é lida: sair da aba, desligar a mecânica ou trocar o sistema encerra as tentativas dela.

As mesas de Goblins, BRUTAL, Tormenta20, Ordem II e Hora de Aventura trazem os números das fichas na
própria leitura. Elas ouvem "fichas" e leem uma vez quando a mesa, uma ficha ou as duas mudam, tenha
ou não a lista geral de personagens sido aberta. A Crônica de Vampiro ouve "personagens": a lista da
campanha já diz quem entrou, quem saiu e o nome, e não há outra leitura. Só o jogador relê a crônica,
quando muda quais fichas são dele, porque o que ele pode ver depende disso.

**Perder o acesso** (ser tirado de uma campanha privada, campanha excluída) troca a
tela por um aviso e descarta da memória da página o que era da campanha, inclusive
as filas de combate: a sincronização não devolve dado que deixou de ser permitido.
Tirado de uma campanha pública, a pessoa vira espectadora ali mesmo. Trocar de
papel (jogador ↔ mestre) redesenha as abas. Os avisos com **Tentar de novo** que sobraram dali não gravam mais. O que a pessoa já viu na tela antes
disso não tem como ser "desvisto".

---

## Carregamento e gravação

**Abrir a campanha carrega a aba ativa, e só ela (v2.16).** A pré-carga traz a
campanha (com participantes e marcas) e a capa — o que a Visão geral desenha. A
MESA não vem: ela é buscada quando alguém abre Personagens, Combate ou Notas, que
são as abas que mostram fichas, e a aba mostra "Carregando a mesa" enquanto isso.
Quem entra na campanha para ler um documento não paga pelo painel.

A sincronização automática segue a mesma regra: quando a marca de `personagens`
muda e ninguém abriu a mesa nesta página, ela não busca nada — quando a aba for
aberta, a mesa vem já atualizada.

Toda ida à planilha passa por `RAMAApi.post` (`js/api.js`), que anuncia o início e o
fim de cada operação (`RAMAApi.aoOperar`, e o evento `rama:operacao` no
`document`). Nenhuma espera fica muda:

- **Barra de atividade** — uma faixa fina no topo acende no instante em que começa
  qualquer operação de primeiro plano e apaga quando a última termina.
- **Selo "Atualizando…"** — discreto, no canto, só para as de segundo plano
  (sincronização automática e as buscas que ela provoca).
- **O controle que disparou** mostra o próprio estado com
  `RAMAUI.ocupar(botao, fn, { rotulo, regiao })`: fica desabilitado e `aria-busy`, o
  texto vira "Salvando…", "Enviando imagem…", "Removendo…" — com o nome da ação
  preservado no rótulo acessível e a largura travada —, e um segundo clique não
  repete a ação. Termine bem, mal ou com exceção, o botão volta como estava. Os
  botões das janelas (`RAMAUI.modal`) fazem isso sozinhos quando a ação devolve uma
  promessa ("Salvar" → "Salvando…", "Excluir" → "Excluindo…").
- **Falha passageira** (sem conexão, prazo, servidor ocupado) ganha no aviso o botão
  **Tentar de novo**. Recusa de permissão ou de dados não ganha: repetir não muda a
  resposta.

### “Tentar de novo” repete uma decisão, e não a tela (entrega em desenvolvimento)

O botão guarda a escolha como foi feita: os valores, a versão que a pessoa tinha na frente e o id dela. Tocar nele reenvia aquilo mesmo.

- **Uma escolha depois a supera.** Salvar de novo, desfazer, mudar o formulário ou receber de outra tela uma mudança no mesmo assunto fecha o aviso, e o botão antigo não faz nada, nem
  chamado por fora. Assuntos diferentes não se atrapalham: mudar o nome não derruba a remoção da capa que ficou esperando.
- **A primeira valeu e só a resposta se perdeu?** O servidor reconhece o id e responde como está, sem gravar outra vez.
- **Outra tela decidiu no meio?** Nada é gravado. A página mostra o que vale agora e, no formulário, os campos que mudaram dos dois lados: **Usar o da campanha** ou **Salvar o que está
  aqui**. O que a pessoa escreveu não some.
- **Enquanto um envio não tem resposta**, o formulário pode continuar mudando: o que foi enviado é aquilo que estava lá quando se tocou em Salvar.
- **Trocar de conta, perder o acesso ou excluir a campanha** tira a validade de todos. **Fechar no ×** não grava nem mexe no formulário.

Onde isso mora: a configuração, o sistema, os suplementos, as regras, os participantes, a capa, as mecânicas e a exclusão são decisões (`RAMAApi.novaDecisao`, `decidir` em
`js/paginas/campanha.js`). As mesas dos sistemas gravam de outros dois jeitos, ditos no topo de `js/fila.js` (a mesa gravada inteira) e em `gesto`, de `js/api.js` (a operação que se soma ao que está lá).
Janelas que criam ou editam um registro usam `RAMAUI.janelaDeRegistro`. No servidor, os contratos estão em [API.md](API.md), “As decisões do mestre”.

**Uma ação que se soma** (dano, XP, um marcador, um teste) não ganha Tentar de novo no aviso. Sem resposta, a janela dela fica aberta e diz, ali dentro, para repetir pelo mesmo botão.
Se o pedido for igual, ele vai com o mesmo id e vale uma vez só (marcar as mesmas pessoas em outra ordem não o muda); se o número ou o alvo mudou, é outra ação. **A que parou no meio**, com a mesa ou algumas fichas já gravadas, continua de onde
parou ao ser repetida. Quando o resto dependia dos dados já rolados, a mensagem diz quem já recebeu, para o mestre acertar o que faltou.

**O que não é decisão e continua como era**: a fila dos ajustes rápidos e a do combate, que têm o próprio conflito (abaixo), e o rascunho de texto, que nunca vai sozinho.

Controles que aceitam alterações seguidas — ajuste rápido de recursos, iniciativa,
vida de criatura — **não** ficam ocupados: o próximo clique é outra intenção, não
repetição. Eles têm fila (`js/fila.js` nos cartões, `js/combate-fila.js` no
combate), com estado próprio: "Salvando…", "Alterações pendentes", "Tentando de
novo…".

---

## Histórico de rolagens

### Um funil só

O sistema já tinha um ponto por onde toda rolagem passava para ser MOSTRADA:
`RAMARolagens.mostrar()`. O histórico se pendurou nesse mesmo ponto.

```
ação rolável
      ↓
motor de dados (rola UMA vez)
      ↓
resultado ──┬── RAMARolagens.mostrar()   → aparece na tela
            └── RAMAHistorico.registrar() → sobe, se houver campanha
```

É por isso que `ficha-pericias.js`, `ficha-geral.js` e `ficha-inventario.js` não
têm uma linha de código de histórico. Espalhar isso por quatro arquivos
garantiria que o quinto esquecesse. A **Rolagem livre** da página da campanha
mostra o cartão no próprio painel e entra pelo mesmo `registrar()`.

### A rolagem acontece uma vez

O resultado já existe quando chega ao `js/historico.js`. Se a gravação falhar, o
que se repete é o **envio** — nunca o sorteio. O número que a mesa viu é o número
que vai para o histórico.

Cada rolagem carrega um `id` gerado no momento em que aconteceu. Esse id
acompanha todas as retentativas, e é ele que faz o servidor reconhecer a segunda
chegada como repetição em vez de criar uma segunda linha. **Gerar um id novo ao
repetir seria o mesmo que rolar de novo, com um disfarce.**

### Paginação

O histórico cresce sem teto, e desde a v2.16 a página não cresce com ele:
`listar_rolagens` devolve `proximo` — um cursor — e a tela manda de volta esse
cursor para carregar mais. Não é "pule 25": é "mais velhas que esta". Uma rolagem
nova no topo enquanto alguém lê o histórico deixou de empurrar a paginação, e o
custo de uma página deixou de depender do tamanho do histórico (ver
[DATABASE.md](DATABASE.md) e [PERFORMANCE.md](PERFORMANCE.md)).

O botão diz **Carregar mais**, sem contar quantas faltam: contar exigiria varrer o
histórico inteiro a cada página, que é justamente o que a paginação por cursor
existe para não fazer.

O mestre pode limpar o histórico da própria campanha, com confirmação. Limpar entre
uma página e outra faz a página seguinte voltar vazia, com "acabou" — que é o
correto: o histórico acabou.

Uma rolagem cuja resposta se perdeu, e que a limpeza pode ter apagado, não volta
quando o navegador tenta de novo. A que nunca tinha saído da fila (feita sem
conexão) entra depois da limpeza, como uma rolagem nova.

---

## Combate

Tela em `js/paginas/campanha-combate.js`; regras de ordem, turno e rodada em
`js/combate-turnos.js` (repetidas no servidor, em `backend/Campanhas.gs`); fila de
alterações em `js/combate-fila.js`.

### Fica salvo

Na planilha, não na memória da aba. Recarregar a página, fechar o navegador ou
abrir em outro computador encontra o combate onde ele estava — participantes,
iniciativas, vida das criaturas, estado, rodada e de quem é a vez.

### Criaturas entram como snapshot

Ao acrescentar uma criatura ao combate, o sistema copia a mini ficha dela para
dentro do combate. Editar o modelo na biblioteca depois **não** muda combate
nenhum já montado.

Cada ocorrência tem id próprio: "Existido #1" e "Existido #2" vêm do mesmo
modelo e têm estados independentes. `origemId` fica como rastro histórico — o
combate nunca o consulta para desenhar nada.

### Iniciativa

**É digitada, não sorteada.** O sistema só ordena, do maior para o menor, e a
ordenação é estável: quem empata mantém a posição relativa em vez de pular de
lugar a cada digitação.

```
[ 22 ] Michael
[ 18 ] Existido #1
[ 14 ] Gina
[  7 ] Cultista
```

Não existe rolagem automática de iniciativa, grid, distância, condição oficial,
ação por turno nem duração de efeito. Nada disso foi especificado, e o sistema não
inventa regra. O que existe é a **vez**: rodada e participante do turno.

### Estados

`preparando` → `ativo` → `encerrado`, só nessa direção. Não há subsistema de regras
por trás deles: iniciar liga o turno, encerrar desliga.

### Turnos e rodadas

O turno é **de um participante, guardado pelo ID** — nunca pela posição. Por isso
mudar uma iniciativa no meio da rodada muda a ordem, mas não passa a vez de
ninguém. Só o mestre passa ou volta o turno; o jogador com acesso ao combate vê a
rodada e de quem é a vez, destacada na lista e anunciada ao leitor de tela.

| situação | o que acontece |
|---|---|
| **Iniciar combate** | rodada 1, turno do primeiro da ordem (ou de ninguém, num combate sem participantes) |
| **Próximo turno** | o seguinte na ordem; depois do último, volta ao primeiro e a rodada sobe 1 |
| **Voltar turno** | o anterior; do primeiro, vai ao último da rodada anterior. Na rodada 1, com o primeiro da ordem, não há para onde voltar: o botão fica desabilitado e nada muda |
| um participante só | próximo e voltar só mudam a rodada |
| acrescentar participante | entra na ordem pela iniciativa; o turno continua com quem estava. Se ninguém tinha o turno (combate vazio), vai para o primeiro da ordem |
| remover quem tem o turno | o turno passa para quem vinha depois; se ele era o último, para o primeiro, e a rodada sobe |
| remover outro participante | nada muda na vez |
| reordenar (mudar iniciativa) | muda quem vem depois; o turno atual não muda |
| sem participantes | não há turno; próximo e voltar ficam desabilitados |
| **Encerrar** | a rodada fica registrada e ninguém tem o turno; encerrado não volta a andar nem a ficar em preparação |

As regras moram em dois lugares de propósito: `js/combate-turnos.js`, para a tela
mostrar a vez nova no clique, e `backend/Campanhas.gs` ("Turnos e rodadas"), que é
quem grava. `testes/executar-backend.js` roda 400 combates sorteados nas duas
implementações e exige o mesmo resultado; se uma mudar, a outra tem de mudar junto.

**Seleção não é turno.** Clicar no nome de um participante o **seleciona** para
consulta no painel lateral. Selecionar nunca passa a vez; só **Próximo turno** e
**Voltar turno** passam.

### Efeitos, vida das criaturas e a vez para os jogadores (v2.20)

- **Aplicar condição**, nos controles do mestre: alvo, condição do livro, efeito
  de ritual ou da mesa, revisão da descrição e dos modificadores, duração e
  confirmação — pelo mesmo modelo da ficha, gravado por `efeito_personagem`. O
  que o mestre escreve ali vai para a ficha, e o dono vê; anotações privadas ficam
  nas notas da campanha.
- **A duração dos efeitos** conta pelos turnos do combate como morrendo: início
  (`cb:`) ou fim (`cf:`) do turno de quem a aplicação conta, uma vez por id. O
  combate guarda `turnoDesde` para o fim do turno em que o efeito foi aplicado não
  contar. Voltar turno retira o início desfeito e o fim do turno que volta a valer.
- **Mostrar vida das criaturas aos jogadores**: desligada por padrão, também nos
  combates que já existiam. Mudar reenvia a lista a todos na próxima sincronia.
- **Quem tem a vez**: para os jogadores, um painel com a foto do personagem ou a
  imagem da criatura, com as iniciais quando não há imagem. Independe do que o
  mestre selecionou. A foto de quem está na mesa é buscada uma vez por versão e
  serve aos cartões e ao combate; trocar ou tirar aparece na atualização seguinte.
  O retrato do catálogo é do próprio site. A imagem de uma criação da biblioteca
  vem por `ler_imagem_do_turno`, e depois de 2 minutos só se confere se mudou. Uma
  busca que falha mostra as iniciais e volta sozinha, cada vez mais espaçada.

### Condições pelo turno do combate (v2.19)

Numa ficha de Ordem com morrendo, enlouquecendo ou um efeito com duração em turnos, o
**início do turno do personagem** conta sozinho — ver
[ORDEM-REGRAS.md](ORDEM-REGRAS.md#condições-contadas-por-turno-v219). Quem conta é
o servidor, no mesmo `atualizar_combate` que muda o turno, e só ele:

- o lote registra os turnos que começaram (e o que "voltar turno" desfez); depois
  de gravar o combate, cada ficha afetada é lida, recebe o evento
  `cb:<combate>:<rodada>:<participante>` e é gravada uma vez, com a revisão subindo
  como em qualquer gravação;
- a projeção do painel diz, sem abrir a ficha, se há o que fazer: ficha sem
  condição ativa não é lida nem regravada;
- o mesmo turno é o mesmo evento: um lote repetido (mesmo `opId`) não conta de novo, só
  completa as fichas que uma execução interrompida deixou sem o turno, e mestre e jogador não
  contam duas vezes por verem a mesma mesa;
- "voltar turno" retira só o evento do turno desfeito; encerrar o combate não mexe
  em nada;
- só ficha que continua na campanha do combate é tocada. A que não se monta fica
  como está, e a resposta leva `{ aviso: "condicao_nao_contada", personagemId }`
  para o mestre contar à mão.

A ficha aberta no aparelho do jogador recebe a revisão nova na próxima gravação,
como conflito, e a conciliação une os eventos pelos ids (`js/sync.js`): nada que o
jogador fez some, e o turno contado pelo combate não some.

### Operações em lote e a fila

Antes da v2.12, cada iniciativa digitada gravava o combate inteiro meio segundo
depois, com a revisão que a tela conhecia. Três iniciativas num ritmo normal
disparavam duas gravações com a mesma revisão: a segunda voltava como conflito, a
tela recarregava tudo e engolia a terceira, ainda sendo digitada. Iniciar e
encerrar agendavam um recarregamento "700 ms depois", que podia chegar antes da
gravação terminar.

Agora a tela manda **operações** (`atualizar_combate`) por uma **fila por combate**:

| tipo | exemplos | quando sobe |
|---|---|---|
| **campos** | iniciativa, vida de criatura | depois de ~5 s sem nova iniciativa (~1,2 s para vida); vale o último valor de cada campo |
| **pontuais** | turno, iniciar, encerrar, acrescentar, remover, renomear, quem pode ver | logo, em ordem, depois do que já estiver no ar |

- A tela mostra os números novos na hora: a vista é o estado confirmado pelo
  servidor com o que está no ar e o que está pendente aplicado por cima.
- A barra do combate diz **"Alterações pendentes (n) · salvando em 4 s"** com o
  botão **Salvar agora**; durante o envio, **"Salvando…"** e quantas alterações
  esperam o próximo lote.
- Os campos continuam editáveis enquanto há pendências e durante o envio.
- **Um lote no ar por vez.** O que for editado durante o envio forma o próximo lote,
  que só sai com a revisão que a resposta trouxe. Duas gravações da mesma fila
  nunca saem com a mesma revisão, e uma resposta velha nunca apaga um valor mais
  novo.
- Enquanto houver iniciativa ou vida digitada e ainda não enviada, **Próximo
  turno**, **Voltar turno**, **Iniciar**, **Encerrar** e remover ficam desabilitados,
  com o motivo — o lote pendente muda a ordem em que eles se baseiam. "Salvar
  agora" libera.
- **Sair sem perder:** trocar de aba da campanha e esconder a página (trocar de aba
  do navegador, bloquear a tela) mandam o pendente na hora; fechar ou recarregar a
  página com algo pendente pede confirmação do navegador.
- Nenhum recarregamento com tempo fixo: a tela espera a resposta do servidor.

### Conflitos e falhas

Três proteções no servidor, e nenhuma substitui a outra:

| proteção | o que faz |
|---|---|
| `rev` | o lote diz sobre qual revisão foi montado. Se o combate mudou em outro lugar, a resposta é `conflito` **com o estado atual** |
| `opId` | cada lote tem um identificador, guardado com o combate (os últimos 40). O mesmo lote chegando de novo — a resposta se perdeu e a tela repetiu — é reconhecido antes da revisão e **não** é aplicado duas vezes: um "próximo turno" repetido pela rede não pula dois turnos |
| trava | duas gravações nunca se intercalam na planilha |

O lote é **atômico**: uma operação inválida recusa o lote inteiro (`dados_invalidos`,
com o índice dela), e nada dele é aplicado.

**Falha de rede** (sem conexão, prazo, servidor ocupado): a fila repete o **mesmo**
lote, com o **mesmo** `opId` e a **mesma** revisão, esperando ~2, 5, 10, 20 e 30 s
(com uma pequena variação aleatória). Depois de 6 tentativas para de insistir
sozinha; nada se perde, e a barra oferece **Tentar agora**. As alterações ficam
guardadas **na memória da aba** — não há persistência local: fechar a aba com algo
pendente perde o pendente (por isso o navegador pede confirmação).

**Conflito real** (outro mestre, outra aba, outro aparelho): cada alteração é
comparada com o valor que ela tinha **antes** de ser feita.

| o servidor tem… | a alteração |
|---|---|
| o valor de antes | é independente: reaplicada sobre o estado novo, sem perguntar |
| o valor desejado | já está lá: descartada |
| **outro** valor | a outra pessoa mexeu no mesmo campo: uma janela mostra "Antes", "Manter o meu" e "Usar o da outra pessoa", e a pessoa decide. Sem escolha, fica o da outra pessoa |
| participante não existe mais | descartada, com aviso |

Turno, iniciar e encerrar só são reaplicados se o turno e o estado ainda forem os de
quando o clique aconteceu; senão caem com aviso — avançar um turno que outro mestre
já avançou pularia alguém. Renomear e quem pode ver seguem a mesma regra. Mais de 5
conflitos seguidos param a fila com as alterações guardadas e o botão **Salvar
agora**. Nada disso recarrega a página nem sobrescreve em silêncio.

A atualização que chega pela sincronização passa pela **mesma** comparação antes de
o próximo lote sair; sem isso, o lote seguinte levaria a revisão nova e
sobrescreveria em silêncio a mudança que acabou de chegar.

### Quem pode ver

Quatro decisões separadas, cada uma no seu lugar:

| decisão | onde | quem decide |
|---|---|---|
| ver o combate | **Quem pode ver**, nos controles abaixo da lista do combate | mestre, por combate |
| ver os recursos dos personagens na lista | chave **Esconder status dos jogadores**, aba Personagens | mestre, para a campanha inteira |
| abrir a ficha de um personagem | dono ou mestre, sempre (`ler_personagem`) | ninguém muda isso por aqui |
| administrar o combate (turno, iniciativa, participantes) | só o mestre (`exigirMestre` em toda operação) | — |

O jogador com acesso recebe nome, estado, rodada, turno e, de cada participante,
id, tipo, nome, iniciativa e o id do personagem — e os recursos atuais e máximos dos
personagens que ele pode ver (os próprios sempre; os dos outros, só com a ocultação
desligada). **Nunca** o snapshot das criaturas, o id do modelo na biblioteca nem a
lista de quem pode ver.

### Painel lateral do mestre

No desktop, o combate do mestre tem duas colunas: a lista e, ao lado, a ficha do
participante **selecionado**. Em telas de até 900 px, a ficha abre numa gaveta.

- **Personagem:** a própria ficha, em `ficha/?id=…&painel=1` dentro do painel —
  os mesmos arquivos, o mesmo salvamento com revisão e o mesmo histórico de
  rolagens, sem a casca do site. Não é uma segunda implementação. A permissão é a de
  sempre: `ler_personagem` só entrega a ficha ao dono ou ao mestre da campanha
  dela. Trocar de participante com algo por salvar na ficha tenta salvar antes e,
  se não der, pergunta. Quando a ficha salva, ela avisa a página de fora
  (`postMessage`, mesma origem), a sincronização pergunta na hora e a lista traz os
  números novos; quando a sincronização traz uma versão nova da ficha, ela recarrega
  só se não houver nada pendente nem campo em edição. **Página inteira** abre a
  ficha numa aba nova.
- **Criatura:** a instância **deste** combate (o snapshot): status, atributos,
  perícias, ataques, habilidades e descrição. Mudar a vida mexe só nesta
  ocorrência, pela fila do combate (`criatura_status`) — o modelo na biblioteca e
  as outras cópias não mudam. As rolagens usam o mesmo motor e o mesmo mostrador das
  fichas e sobem ao histórico pelo mesmo funil, como rolagem do mestre (seguindo a
  configuração de rolagens ocultas).

O jogador não tem painel: a tela nem monta o controle, e o servidor não manda a ele
ficha de criatura nem de personagem alheio.

### Combates antigos

Nenhuma migração é necessária, e nada é apagado.

- Combate **em preparação ou encerrado** sem turno guardado: sem turno (encerrado
  guarda rodada 0).
- Combate **em andamento** sem turno guardado: rodada 1, turno do primeiro da ordem.
  Não há histórico anterior a reconstruir, e nada é inventado. O estado é calculado
  na leitura e gravado na primeira operação.
- `salvar_combate` (a gravação completa, usada para criar e pelas versões anteriores
  do site) continua funcionando e **preserva** o turno e os `opId` guardados — quem
  não os conhece não os apaga.

---

## Criaturas

Modelo em `js/criaturas.js`, editor em `js/paginas/homebrew-criatura.js`, ficha na
tela em `js/criatura-painel.js` e a janela de escolha em
`js/paginas/criaturas-biblioteca.js`.

### Sistema, origem e o catálogo (v2.28)

Dois eixos, que não se misturam: **`sistema`** diz as regras da ficha (`"ordem"` ou,
sem o campo, a mini ficha universal de sempre) e **`origem`** diz de onde ela veio
(`{ tipo: "catalogo", catalogoId, livro, pagina }` ou `{ tipo: "homebrew",
copiadoDe? }`). Homebrew é origem, não sistema. Criatura sem `sistema` continua
exatamente como era — nenhuma é convertida.

O catálogo oficial (`js/ordem/criaturas-dados.js`, sob demanda) tem as 67 ameaças
do livro básico, as 5 facetas do Anfitrião (variantes, `ordem.variante.de`) e as 32
do Sobrevivendo ao Horror, com ids estáveis (`op.criatura.<nome>`,
`sah.criatura.<nome>`). Ele é congelado: copiar para o Homebrew cria um registro
novo e privado; editar mexe na cópia ou na ocorrência.

A ficha de Ordem usa o núcleo comum (`status` com a vida em id `"vida"` e o
esforço em `"pe"`, `atributos`, `pericias` com expressão própria, `habilidades`,
`acoes`) e um bloco `ordem` com VD/nível, elementos, tipo, tamanho, Presença
Perturbadora, Percepção, Iniciativa, sentidos, Defesa, Fortitude, Reflexos,
Vontade, machucado, resistências, imunidades, vulnerabilidades, deslocamentos,
estados de fase, notas e Enigma de Medo. Os números publicados já incluem os
modificadores; nada é recalculado. Valores: `0` é zero, `null` é "não informado",
`"—"` é "não se aplica", outro texto é mostrado e nunca rolado.

### Ocorrência, rolagem e aplicação

Cada ocorrência (combate ou aliado) guarda o próprio estado em `instancia`:
`estados` (fases), `usos`, `marcadores`, `enigma` e `nota`. No combate, ele muda pela
operação `criatura_instancia`, conferida no servidor com a mesma regra de
`RAMACriaturas.definirNaInstancia`. A vista do jogo (`vistaEfetiva`) aplica por
cima as fases ativas e o Enigma resolvido; os valores de referência ficam.

Consulta não muda nada. Rolar sorteia pelo motor (`teste`, `danoComposto`,
`total` em `js/dados.js`) e registra no histórico com o nome da ocorrência e a
visibilidade da mesa. Aplicar é sempre um controle que o mestre aciona na
ocorrência: o sistema não desconta dano, não aplica condição a outro ser, não
rola bloqueio nem esquiva e não zera usos por cena sozinho. No crítico de um dano
em partes, só os dados da primeira parte multiplicam.

### Mini ficha universal

Ela **reusa** os conceitos que já existem — atributo com valor e dado separados,
perícia como rolagem dependente, ataque com dano e crítico, habilidade igual à da
ficha — mas **não herda a ficha inteira**: uma criatura com três perícias tem três
perícias, e não as 28 padrão.

```jsonc
{
  "tipo": "criatura",
  "nome": "Existido",
  "visibilidade": "privado",
  "categoria": "",
  "descricao": "",
  "status":      [ { "id", "nome", "atual", "maximo" } ],
  "atributos":   [ { "id", "nome", "sigla", "valor", "dado" } ],
  "pericias":    [ { "id", "nome", "atributoId", "bonus", "bonusTemporario" } ],
  "ataques":     [ { "id", "nome", "periciaId", "dado", "dano", "danoExtra",
                     "critico", "multiplicador", "descricao" } ],
  "habilidades": [ /* mesmo schema de habilidade da ficha */ ]
}
```

A imagem mora fora, em `CRIATURAS_IMAGENS` — mesma razão da foto de personagem.

Vida e Esforço nascem como **sugestão**, não como regra: são dois status
comuns, removíveis e renomeáveis como qualquer outro. Nada é calculado.

---

## Painel da mesa (aba Personagens)

Uma grade de cartões compactos (`js/paginas/campanha-personagens.js`) que se
ajusta à largura — vários por linha no desktop, um por linha no celular, sem
rolagem horizontal. Cada cartão: foto (ou iniciais), nome (cortado com
reticências, completo no título e nos rótulos de acessibilidade), classe e trilha,
jogador, NEX ou nível; atributos só para consulta; barras de recurso; estatísticas;
**Abrir ficha** no rodapé — só onde a pessoa pode abrir; e **Tirar da campanha** num
menu separado dos recursos — em todos os cartões para o mestre, e no próprio
personagem para o dono. O que cada um recebe está em [Quem vê o quê](#quem-vê-o-quê).

**+ Adicionar personagem** fica na barra da aba (ao lado de **Atualizar**) e no
aviso de mesa vazia, para mestre e jogadores. Abre uma janela com os personagens
**da própria conta** que ainda não estão nesta campanha — a lista vem de
`listar_personagens`, que só devolve fichas de quem pede —, com busca a partir de
seis, e um botão **Adicionar** por linha. Um personagem que está em outra campanha
aparece com o aviso "sai de lá ao entrar aqui". Cada clique chama
`vincular_personagem`; o cartão entra na grade na hora (ou a grade nasce, se a
mesa estava vazia) e a janela continua aberta para adicionar outros. O mestre não
vê ali as fichas dos jogadores: cada conta adiciona as suas. Listar fichas de
outra conta que ainda não estão na mesa daria ao mestre um alcance que ele não
tem.

**De onde vêm os dados do cartão (v2.16).** O servidor não abre mais a ficha para
montar a lista: ele lê a PROJEÇÃO gravada junto com ela — o mesmo recorte que a
v2.15 mandava, só que guardado em vez de recalculado (ver "A projeção do painel"
em [DATABASE.md](DATABASE.md)). Para o painel nada muda: chegam os mesmos campos,
e o cálculo continua sendo feito no navegador pelo motor de Ordem. Quando a
projeção de alguma ficha não vale — ficha ainda no formato antigo, por exemplo —,
aquela ficha é remontada, e só ela.

**A foto chega depois.** A listagem manda `fotoVersao`, e o cartão nasce com as
iniciais; a imagem entra quando chega, pedida em lote e priorizando os cartões que
estão à vista (`js/imagens.js`). O que já foi baixado fica guardado no aparelho por
versão: trocar de aba, voltar depois ou recarregar a página não baixa de novo.

**O que cada cartão mostra** sai de `js/campanha-painel.js`, sem fórmula própria.
Para os números serem os da ficha, `campanha/index.html` carrega o motor de Ordem
inteiro, na mesma ordem da ficha: `catalogo`, **`poderes`**, `opcionais`,
`inventario`, `personalizacao`, `progressao`, `regras`. Sem `poderes.js` o cálculo
não quebra — ele ignora a progressão e mostra valores base (foi o defeito da
v2.11.1); `testes/executar-frontend.js` confere isso lendo o HTML.

| ficha | recursos | atributos | estatísticas |
|---|---|---|---|
| Ordem | PV, PE e Sanidade — ou PV e PD, com "Jogando sem Sanidade" —, atual e máximo calculados por `RAMAOrdemRegras.calcular`; e as condições ativas, com a contagem da cena | efetivos | Defesa, Bloqueio, Esquiva, PE (ou PD) por turno, deslocamento — com os bônus extras |
| Universal | os status configurados na ficha, com os nomes dela | os configurados | nenhuma — nada de Ordem é imposto |

Bloqueio e Esquiva vêm do mesmo cálculo da ficha. A barra limita só a
LARGURA ao espaço dela: o número mostrado é o de verdade (zerado, negativo ou acima
do máximo). A cor de cada recurso vem acompanhada do nome escrito.

### Quem vê o quê

Decidido no servidor, em `listar_personagens_campanha`; a tela só desenha o que
chegou.

| quem olha | o que recebe |
|---|---|
| mestre | todos os personagens por inteiro: dados de cálculo, recursos com ajuste rápido, atributos, estatísticas, **Abrir ficha** e **Tirar da campanha** |
| dono | o mesmo, dos próprios personagens — de todos eles, se tiver mais de um na mesa |
| outro jogador | identificação (nome, foto, classe e trilha, NEX ou nível, jogador), os atributos de uma ficha universal e os recursos **atuais e máximos, só leitura** — PV, PE e SAN (ou PV e PD) numa ficha de Ordem, com as condições ativas e a contagem da cena; os status configurados numa universal. Sem estatísticas, escolhas, inventário, eventos de turno, controles nem **Abrir ficha** |
| outro jogador, com a ocultação ligada | só a identificação (e os atributos da universal); o cartão diz "Status ocultos pelo mestre." |
| espectador | nada: a mesa não é dele |

**Ver o resumo não abre a ficha.** `podeAbrirFicha`, `podeEditarRecursos` e
`recursosVisiveis` são rótulos para a tela. `ler_personagem` e `ajustar_personagem`
continuam recusando quem não é dono nem mestre: trocar o id na URL da ficha ou
chamar a API direto não passa.

### Esconder status dos jogadores

Chave do mestre na barra da aba Personagens, guardada na campanha
(`ocultarStatusJogadores`, por `salvar_campanha`, que só o mestre passa — um jogador
que mande o campo recebe `sem_permissao`).

- **Desligada** (padrão, e o estado de toda campanha anterior à v2.12): cada jogador
  vê os recursos de todos os personagens da mesa e edita só os próprios.
- **Ligada:** cada jogador vê e edita os recursos só dos próprios personagens. O
  mestre continua vendo todos.

Ligada, o servidor **não manda** ao jogador os recursos dos personagens dos outros —
nem nos cartões, nem na lista do combate (`listar_combates`) —, nem as condições
(morrendo, enlouquecendo, os contadores da mesa), que seguem a mesma regra. Não há barra, número,
percentual, dica nem atributo HTML para esconder, porque eles não chegam. Mudar a
chave troca as marcas de `campanha`, `personagens` e `combates`: quem está com a
campanha aberta recebe as listas novas na próxima pergunta da sincronização, já sem
o que deixou de ser permitido (ou com o que voltou a ser). A Visão geral mostra um
aviso a todos enquanto ela estiver ligada. O que alguém já viu antes de a chave ser
ligada não tem como ser apagado.

### O resumo de recursos das fichas de Ordem

O máximo de PV, PE e Sanidade sai de classe, trilha, escolhas e poderes — o build
inteiro —, e o motor de regras mora no navegador. Para o outro jogador ver o máximo
sem receber a ficha, quem já pode ver a ficha inteira (dono ou mestre) calcula e
guarda esse máximo dentro dela, em `resumoRecursos` `{ versao, pv, pe, san, pd }`
(com "Jogando sem Sanidade", `pe` e `san` nulos e `pd` com o máximo de pontos de
determinação; sem a regra, `pd` nulo):

- toda gravação de ficha de Ordem (a ficha e a criação) manda o resumo junto;
- quando a aba Personagens desenha o cartão de quem pode ver a ficha, compara o
  resumo guardado com o cálculo e, se ficou para trás (ficha salva por uma versão
  antiga do site, por exemplo), regrava em segundo plano com
  `atualizar_resumo_personagem` — com a revisão da ficha, para um painel velho não
  gravar um máximo velho por cima do novo. A revisão não sobe: o resumo é derivado,
  e subir a revisão poria em conflito a ficha aberta em outro aparelho.

O **atual** não entra no resumo: o servidor o lê de `ordem.recursos` na hora (nunca
tocado vale o máximo), e é ali que o ajuste rápido grava — um −1 de vida aparece para
a mesa sem ninguém recalcular nada. Enquanto uma ficha de Ordem não tiver resumo (a
de uma ficha importada, ou de quem não salvou a ficha nem abriu esta aba desde a
v2.12), o cartão alheio diz que os recursos aparecem quando o dono ou o mestre abrir
esta aba ou salvar a ficha. Uma gravação vinda de uma versão antiga do site, sem
resumo, mantém o que estava.

Confiança: o dono conseguiria mostrar à mesa um máximo inventado — e conseguiria do
mesmo jeito editando a própria ficha. O servidor valida a forma (inteiros de −999 a
99.999).

### Ajuste rápido

`[−]`, `[+]` e o número, que abre um campo: Enter ou ✓ confirma,
Esc ou × cancela. Vazio, texto, decimal ou fora dos limites da ficha é recusado com
o motivo — nunca vira zero. Os limites são os da ficha completa (Ordem: −99 até o
máximo; universal: −9999 até o máximo, sem teto quando ele é 0). Só o valor atual
muda: máximos, atributos e valores-base não.

A mudança aparece na hora (a barra fica tracejada até o servidor confirmar) e entra
na fila de `js/fila.js`: cliques seguidos viram um envio com o valor final, e o
cartão mostra "Salvando…", "Salvo", "Tentando de novo…" ou o erro. Num conflito de
revisão, a fila busca a listagem de novo e **só reenvia se aquele recurso continua
com o valor de quando o ajuste começou**; se outra pessoa (o dono na ficha, o mestre
no painel) acabou de mexer nele, o ajuste não passa por cima e a tela avisa. Buscar
a listagem — pelo botão **Atualizar** ou pela sincronização automática — atualiza
os cartões no lugar, sem tocar num recurso sendo digitado ou com gravação pendente.

## Ajuste rápido de status

Os botões `[-]` e `[+]` do painel da mesa poderiam reusar `salvar_personagem`,
mas isso obrigaria a baixar a ficha inteira, mudar um número e devolver tudo — e
duas pessoas mexendo em personagens diferentes disputariam a mesma gravação
enorme.

`ajustar_personagem` faz a alteração cirúrgica: um campo, por id, **com a
revisão conferida do mesmo jeito**. Não é um caminho paralelo mais frouxo — é o
mesmo controle de concorrência sobre um payload menor.

O servidor valida o alvo (`status`, `atributo` ou `recurso`), o campo (lista
fechada) e o valor — que precisa ser um número de verdade: vazio, `null` ou texto é
recusado, e não vira 0. Um campo fora da lista, ou um alvo inventado, é recusado.

`recurso` é da ficha de Ordem: `itemId` é `pv`, `pe` ou `san`, o campo é só
`atual`, o piso é −99 (o da ficha) e o valor vai para `ordem.recursos`. O máximo é
calculado pelas regras e nunca é gravado. Numa ficha universal, `recurso` é
recusado.

Com `campanhaId` no pedido, o servidor confere também que o personagem continua
vinculado àquela campanha — um cartão aberto há uma hora não mexe numa ficha que
já saiu da mesa. A permissão continua a de sempre: dono, ou mestre da campanha em
que o personagem está.

Desde a v2.15 o pedido continua pequeno, mas o servidor lê a ficha inteira em
blocos, conferida, e a grava de novo como uma geração nova — o conteúdo é um só.
Uma ficha que não se monta não é ajustada, e o cartão dela aparece marcado ("a ficha
deste personagem não se montou por inteiro"), sem números nem botões. Cada ajuste
leva um id de operação: se a resposta se perde, a fila repete o MESMO ajuste antes
do clique seguinte, e o servidor o reconhece em vez de acusar conflito com ele.

---

## Documentos e imagens

O pipeline de imagem do sistema comprime no navegador antes de subir. Para
documentos ele é chamado com `{ lado: 1024, quadrado: false }`: uma planta baixa
recortada em quadrado de 256px não serviria para nada.

A imagem vai para uma tabela própria, separada dos metadados, porque ela é o
campo mais pesado e o que menos muda — e porque a permissão precisa ser
conferida de novo na hora de entregá-la.

O servidor recusa acima do limite de célula com `dados_grandes` em vez de
truncar. **Conteúdo truncado em silêncio é pior do que uma recusa.**

## Rolagens recebidas e temas de dados (v2.40)

Na página da campanha, a rolagem de outro jogador aparece no canto, com o dado,
as cores e o fundo do **personagem que rolou** — em qualquer aba interna. Vem pela
sincronização que já existe: quando a marca `rolagens` muda, uma busca curta
(as 10 mais novas) e só. Com a aba Rolagens aberta, a busca do histórico (do tamanho
do que ele mostra, de 25 a 200) serve aos dois, e o aviso olha as 10 primeiras dela.
Cada mudança é buscada uma vez; a que chega com uma busca no ar pede outra depois.
Quem perde o acesso com a busca no ar não recebe o aviso.
A resposta que chega depois de outra rolagem ainda é desenhada e avisada, e a busca que
esperava por ela sai em seguida: numa conexão mais lenta que as rolagens a página anda, um
passo atrás. A que saiu antes de uma **limpeza** não vale mais. A limpeza confirmada na
própria página esvazia a lista na hora; a de outra tela chega pela marca `limpeza`.

- Só o que foi criado depois que a página abriu (hora do servidor, `agora` de
  `ler_campanha`): a primeira carga e o "Carregar mais" não notificam nada.
- Uma vez por id; as próprias rolagens (da conta, nesta ou noutra aba) não voltam.
- Rolagem oculta do mestre não chega ao jogador — o servidor filtra antes.
- Mostrar uma rolagem recebida é `RAMARolagens.exibir`: nunca grava nem reenvia.
- O histórico mostra cada linha com a aparência guardada no momento da rolagem;
  trocar o tema depois não muda o passado. Ver o dado de outro jogador não
  concede o tema.

## Oblívio — a mesa da Testemunha (v3.0)

A ferramenta de toda campanha de Oblívio (v4.0: na v3.0 ela se ligava em
Configurações; agora é o sistema da campanha que decide). A aba **Mesa da
Testemunha** aparece para todos; o estado mora em `CAMPANHA_OBLIVIO` (uma linha
por campanha). Regras e páginas: [OBLIVIO.md](OBLIVIO.md).

- **Testemunha (mestre):** abre e conclui a Missão (a progressão chega às fichas
  vivas), começa uma nova Partida, registra morte na Missão; abre cenas
  (Combate, Descanso, Interação, Tensão com rodadas, meta e motivo) com a Ordem
  de Ação pela Velocidade de quem está na fileira e das Ameaças ativas; passa o
  turno (fim do turno, fim da rodada e início do turno seguem para as fichas),
  Adiar, trocar na Tensão, somar sucessos; arruma as fileiras (posição = alcance);
  define e cuida do Farol (acender, abastecer, derrubar, pegar, Escuridão); põe
  Ameaças no encontro, ataca as Personas com elas (o acerto fica pendente até a
  Persona escolher a região na ficha — ou a Testemunha aplica), aplica dano,
  derrota, impede retornos, usa os comportamentos especiais (União dos Golfos,
  Apropriação, invocações, Mutação, Quimera) e rola recompensas; constrói e
  explora Buracos (cartas por andar, eventos com "Preparar" e "Resolvido",
  saída) e ajusta as leituras da mesa.
- **Jogador:** vê a vista dos jogadores — Missão, cena, Ordem de Ação, fileiras,
  Farol, as Ameaças por nome, Grau e "% ferida", as cartas reveladas do Buraco e
  o registro público — e os acertos esperando a Persona dele, com o atalho para
  a ficha. Joga pela ficha: lá a faixa "Na mesa" mostra o tempo da campanha,
  o alvo do ataque vem do encontro e as habilidades com alvo em outra Persona
  vão pelo servidor.
- **Painel da mesa:** o cartão de uma Persona mostra o Papel, o Estresse por
  região, Coragem, Mazelas, Fora de Ação na Missão, Proteção, Velocidade, Dano e
  Fôlego — só leitura (Estresse muda pelas regras), com "Esconder status dos
  jogadores" valendo como para os recursos de Ordem.
- Cada ação é uma operação com `rev` e `opId`; um conflito relê a mesa e pede
  para refazer.

## Perigos complexos (v2.48)

Regra de cena do Arquivos Secretos 5 (p. 66–69), a terceira mecânica opcional:
desligada em toda campanha até o mestre ligar em **Configurações → Mecânicas
opcionais**. Ligar os perigos não liga Hexatombe nem Hacking (cada uma tem o
próprio `ativo`).

- **Mestre:** cria instâncias dos cinco modelos (Explosão, Fuga, Navio, Prédio,
  Chuva de Sangue), rola a duração/elemento/área uma vez, põe participantes
  (personagem da campanha opcional), abre a rodada (no Navio, rola a DT 20+1d6
  da rodada), registra a ação de cada um (uma por rodada; o total do teste é
  rolado na ficha), soluções alternativas, os efeitos do início do turno (dano ×
  perda, irredutível marcado) e encerra (zonas da Explosão, sucessos/falhas da
  Chuva). Cada passo é uma gravação com `rev` e `opId`.
- **Jogador:** vê só os perigos em que um personagem dele está, com o objetivo, o
  efeito, a rodada e os próprios sucessos. Não grava nada.
- As instâncias continuam de uma sessão para outra; recarregar não rola de novo.
- Nada é aplicado numa ficha: o registro diz o que rolar e de que natureza, e
  cada um aplica.

## Hacking (v2.38)

Regra opcional do Arquivos Secretos 4 (p. 72–73), desligada em toda campanha até o
mestre ligar em **Configurações → Mecânicas opcionais**. Desde a v2.47 a aba só
existe com a regra ligada, para todos (`ler_campanha` devolve `hacking`); desmarcar
"Usar a regra de Hacking" dentro da aba também desliga. Não tem ligação com o
Hexatombe.

- **Mestre:** cria cenas (sistema-alvo e DT de Hackear = PS; notas só dele; PS
  visíveis ou não), põe agentes (personagem da campanha opcional, treino em
  Tecnologia, Intelecto = dados virtuais), começa, abre e fecha turnos, registra
  as ações (até duas por turno, pelo treino), fecha a rodada confirmando os
  imprevistos, encerra o acesso quando a cena de jogo acaba, usa backdoors,
  avisa vírus (1d4), anota, edita e apaga. Cada passo é uma gravação com `rev` e
  `opId` (repetir não aplica duas vezes; outra janela antes dá conflito e a tela
  recarrega).
- **Jogador:** vê só as cenas em que um personagem dele participa, com
  histórico, dados virtuais e imprevistos — sem as notas do mestre e sem os PS se
  o mestre não os mostrar. Não grava nada.
- A cena continua de uma sessão para outra; o acesso vale uma cena e um novo
  processo começa do zero (backdoors e vírus ficam).
- Tudo é acontecimento do RPG: nada acessa dispositivo, rede ou arquivo real.

## Hexatombe (v2.30)

Aba **Hexatombe** — só com a mecânica ligada em **Configurações → Mecânicas
opcionais** (v2.47; antes o mestre via a aba sempre). O mestre conduz os seis dias — fase do dia,
equipes e participantes (com a ficha vinculada que recebe os lançamentos),
sacrifícios, estigmas e herdeiros, desertores, base e melhorias, estoques e
produção, consumo de água e comida, mapa (áreas e caminhos), teste de jornada,
procura de recursos, encontros, intenções e a Lua de Sangue. Nada se resolve
sozinho ao avançar o dia. Com o modo ativo, os jogadores veem só o que
é deles (ver PERMISSIONS.md). As regras estão em docs/ORDEM-REGRAS.md
("Arquivos Secretos 2").
