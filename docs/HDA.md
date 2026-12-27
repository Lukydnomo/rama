# Hora de Aventura no R.A.M.A.

Fonte: *Hora de Aventura: Roleplaying Game*, RetroPunk, 1ª edição (agosto de 2017),
ISBN 978-85-64156-59-3. As páginas citadas são as **impressas** no livro (a página do
PDF é a impressa + 2). Os textos do R.A.M.A. descrevem a regra com palavras próprias;
nomes de ações, proezas, estados e personagens seguem o livro.

Identificador do sistema: `hda` (o nome "aventura" já é valor de outros sistemas e é termo
do próprio jogo). Ficha: `tipoFicha: "hda"`, bloco `ficha.hda` (schema 42). Formato do bloco:
[CHARACTER_SCHEMA.md](CHARACTER_SCHEMA.md#hora-de-aventura--schema-42-entrega-em-desenvolvimento).

## Onde mora cada coisa

| Arquivo | O quê |
|---|---|
| `js/hda/catalogo.js` | Atributos (19–20), tipos de ação, tamanhos (125–126), estados (118–124), fora de combate, defeitos (26–28), armas, armaduras e ferramentas (76–78), equipamento inicial (29), escolas (86–87), níveis e modificadores de encantamento (88–89), foco (83), poções e XP (90), ganhos de ponto de Herói |
| `js/hda/acoes.js` | As 48 ações (94–117) e Conjurar (87), com dificuldades e magníficos |
| `js/hda/proezas.js` | As 182 proezas (33–56), com os efeitos declarados |
| `js/hda/bestiario.js` | Personagens (134–165), criaturas (166–179) e objetos especiais (194–199) |
| `js/hda/motor.js` | Regras puras (`RAMAHdAMotor`): dados, conversão de magníficos, limiar, dificuldade, reação, competição, cooperação, estados, tamanhos, saúde, dano e proteção, iniciativa, pontos de Herói, magia, poções e XP |
| `js/hda/regras.js` | A ficha (`RAMAHdA`): normalização, criação, valores derivados com origem, compras de XP, mescla e as cópias Homebrew |
| `js/hda/mesa.js` | A mesa (`RAMAHdAMesa`): estado da campanha, as 52 operações (30 do mestre, 22 do participante), competições, áreas e economia de ações, prévia e revalidação da aplicação, diário de operações entre fichas, vista do jogador |
| `js/hda/homebrew-hda.js` | `RAMAHdAHomebrew`: do registro da biblioteca para a cópia da ficha ou da mesa, prévia, texto dos efeitos, versões novas |
| `js/hda/telas/` | Criação em janela (`hda-criar.js`), ficha (`ficha-hda.js`), painel de ação da ficha e da mesa (`hda-painel.js`), teste e resolução (`hda-rolagem.js`), Mesa de Ooo (`campanha-hda.js`) e o que é comum (`hda-comum.js`) |
| `css/hda.css`, `css/modern20/hda.css`, `css/hda-ficha.css` | A aparência nos dois estilos; a identidade temática (`--hf-*`, `.hda-tema`) |
| `assets/hda/emblemas/`, `glifos/`, `estados/` | A arte do livro que a tela usa, extraída por `testes/preparar-arte-hda.py` (ver [De onde vem a arte](#de-onde-vem-a-arte)) |
| `assets/hda/ficha/` | As peças da folha original. São da exportação: a tela lê algumas, mas não as altera |
| `assets/fonts/WalterTurncoat-Regular.ttf` | A letra feita à mão, só onde a INTERFACE.md diz (`--hf-letra`), com a licença ao lado |
| `js/exportar/modelo-hda.js` | PDF/PNG da ficha, no desenho da folha impressa (a única reprodução das páginas) |
| `backend/HoraDeAventura.gs` | `sistemaHda()`, `ler_hda`, `hda_operar`; motor copiado entre marcadores por `testes/gerar-hda-gs.js` |

Depois de mudar `catalogo`, `acoes`, `proezas`, `bestiario`, `motor`, `regras` ou `mesa`:
`deno run --allow-read --allow-write testes/gerar-hda-gs.js` (o teste do backend confere a cópia).

## As quatro categorias de informação

| Categoria | Fonte de verdade |
|---|---|
| Definição (atributos, proezas, defeito, equipamento, foco, escola, progressão) | `ficha.hda` |
| Estado atual do personagem (dano, PH, estados, transformações, itens indisponíveis) | `ficha.hda.estado` — a mesma cópia para a ficha e para a campanha |
| Estado compartilhado (aventura, sessão, cena, rodada, iniciativa, áreas, participantes locais, resoluções, rolagens, informação do mestre) | linha da campanha em `CAMPANHA_HDA`; sem campanha, a mesa local da ficha (`hda.local`) |
| Derivados (bônus, penalidades, capacidade de saúde, reserva de dados, limiares, condicionais) | calculados por `RAMAHdAMotor` a cada leitura; nunca gravados |

Recalcular nunca repete acontecimentos: XP, cura, consumo, PH e dano entram por **lançamentos com
identidade** (`id`), aplicados uma vez.

## Criação guiada

Uma janela só, aberta em Personagens, com as seis etapas: Quem é, Atributos (5, 4 e 3 ou a
distribuição alternativa), Proezas e magia, Defeito, Equipamento e Revisão. Dá para ir direto a
qualquer etapa; cada uma diz o que falta; no celular a navegação vira uma lista de seleção.

- Abrir não grava nada; cancelar não cria nada (com mudanças, pergunta antes de descartar).
- "Salvar sem concluir" cria uma ficha só, em andamento, guardando a etapa. Clique duplo ou falha
  de rede não duplicam: a nova tentativa reaproveita o mesmo id de criação.
- "Concluir a criação" valida, grava uma vez e aplica os benefícios uma vez (objetos iniciais e
  5 pontos de Herói); concluir de novo não devolve PH nem duplica nada.
- A ficha em andamento retoma a janela na etapa salva, pelo cartão de Personagens ou pelo
  endereço da ficha ("Continuar a criação").
- Reabrir uma ficha concluída (Edição → Experiência → "Reabrir a criação guiada", ou "Trocar o
  defeito" na consulta do defeito, que abre na etapa Defeito) edita um rascunho separado: cancelar
  não muda nada; concluir muda só o que a criação define e preserva o jogo (dano, PH, estados, XP,
  compras, proezas compradas, objetos achados). Uma compra que perderia o requisito recusa a
  conclusão inteira, com o motivo.
- Personagens principais, secundárias e figurantes têm o caminho rápido a partir de um modelo do
  livro, sem pontos de Herói.

## A ficha temática

A ficha é **uma ficha do R.A.M.A.** com peças do livro: a interface é a da plataforma, no estilo e
no tema da pessoa, e a série aparece nos objetos que dizem alguma coisa. As regras visuais estão em
[INTERFACE.md](INTERFACE.md#hora-de-aventura-identidade-organização-e-folha-impressa). A folha
impressa de duas páginas é só da exportação PDF/PNG.

O **ouro** marca o escolhido, o magnífico e a decisão à espera. O caminho principal é o botão
principal do site. Verde e vermelho só no veredito, sempre com a palavra e o sinal.

### De onde vem a arte

Tudo sai do PDF do livro da pessoa (Nosolorol / RetroPunk, 2017; TM & © Cartoon Network), sem
redesenho. `python testes/preparar-arte-hda.py "<livro.pdf>"` refaz as três primeiras pastas.

| Peça | Origem | Onde aparece |
|---|---|---|
| `emblemas/` (9 SVG) | fichas dos Personagens ilustres, p. 134–142 | atributos em destaque, painel de ação, Proezas, criação |
| `glifos/` (9 SVG de uma cor) | p. 20 | os outros atributos, na cor do texto |
| `glifos/nuvem.svg` | o miolo da nuvem da folha | recorta a foto do retrato |
| `estados/` (30 WebP) | cartas de estado, p. 128–131 | estados no cabeçalho e na gaveta |
| `ficha/nuvem`, `coracao`, `escudo`, `medalha` | folha de personagem | retrato e recursos |
| `ficha/jake`, `bmo`, `biscoito`, `divisoria`, `logo` | folha de personagem | retrato; painel de ações e criação; diário; barra da ficha e crédito |

- **Limite conhecido**: a p. 69 autoriza a quem tem o livro digital imprimir as cartas de estado para
  jogar; não fala em publicá-las. A tela usa miniaturas com crédito, para o uso privado do grupo.
  Os arquivos ficam no endereço do site: se ele deixar de ser privado, reveja `estados/`.
- Estado criado pela mesa ou por Homebrew não tem cena: aparece só com o nome.
- O crédito fica no fim de Personagem e diário, também na apresentação comum.

Abas e o que cada uma faz:

- **Cabeçalho** (fixo em todas as abas):
  - retrato (ou iniciais), nome, conceito, tipo, tamanho, formas, escola e o defeito;
  - corações de saúde, escudo de PH, medalha de XP e estados. Cada um abre uma gaveta com o que
    se faz com ele; a medalha leva à Experiência;
  - a linha da mesa, com “Fim do meu turno”;
  - a faixa “Uma decisão espera você”, em qualquer aba. O que o painel já mostra não se repete
    nela; com a página rolada, um aviso na própria barra do alto leva até a decisão, sem cobrir o que
    se lê.
- **Aventura**:
  - atributos: os em destaque com emblema, nome e proezas; os outros numa lista compacta;
  - o painel de ação (`hda-painel.js`): início, atributo, preparo, resolução;
  - a mesa local ou a da campanha;
  - os últimos testes.
- **Proezas**: coleção agrupada por atributo, com o tipo de uso (ativável, condicional, de mesa,
  sempre vale) e as ações de cada uma.
- **Equipamento e magia**:
  - em uso, poções, mochila, fora de alcance;
  - escola, foco e encantamentos com Conjurar;
  - improvisar e preparar poção.
- **Personagem e diário**: quem é, defeito, biografia, conhecidos, diário e lembretes da ficha
  (na folha exportada: Histórico, Personagens conhecidos, Diário e Notas). Os textos gravam a
  qualquer hora.
- **Experiência**:
  - melhorias com custo, saldo que sobra ou o que falta; a proeza nova é escolhida em cartões;
  - compras com Desfazer;
  - XP recebido, critérios e registro.
- **Anotações**: as do R.A.M.A.

O teste segue sempre o mesmo caminho:
1. escolher;
2. reserva;
3. dificuldade;
4. condicionais e alvos;
5. ajustes;
6. custo;
7. rolar;
8. dados na mesa;
9. reações;
10. magníficos com saldo e prévia;
11. “Ao aplicar” (ou “Ao concluir”, quando nada muda em ficha nenhuma);
12. Aplicar (ou Concluir o teste).

**Etapa sem decisão não aparece.** A tela manda `seguir` (e `concluir`, onde o resultado continua à
vista), e o motor (`haEscolhaNosDados`, `motivoDeRepetirComPH`, `fimVazio`) só para quando há o que
decidir:
- dados: um 6 para converter, uma repetição que ainda cabe no turno, alguém que pode cooperar;
- reação: a pergunta não é feita quando o ataque já falhou, menos para quem tem Contra-ataque;
- fim: a falha com consequência própria, um custo ou uma reação de proeza (Birrento) ainda param.

Reserva vazia que um ponto de Herói resolve mostra a oferta ao lado do botão. A que ele não resolve
diz por quê, e “Seguir com a falha” encerra o teste.

**O que a prévia diz**: “custo” é o que quem age paga; “estimativa” é o efeito em ficha que a pessoa
não vê inteira, com a condição que pode mudar a conta; “Para resolver na mesa” não mexe em ficha.

Onde o painel aparece:
- **Na ficha**: ao lado no computador, abaixo do que foi tocado no celular.
- **Na Mesa de Ooo**: dentro do cartão do participante (`base` `mesa:<id>`).

O modo Edição tem a mesma organização, com as ações de edição; quem diz que ele está
ligado é o aviso de edição do site, igual ao das outras fichas.

- **Escolher proeza** (criação, Edição e compra) é um seletor só, `seletorDeProezas`: cartões com o
  que cada uma faz, busca, e as que não dão desligadas com o motivo.
- **Fim da cena**, sem campanha: quando há dano ou estados, a janela diz antes o que muda. A conta
  vem do próprio motor, numa cópia.
- **Foco do teclado**: confirmar, aplicar, reagir e cancelar trocam o painel, e o foco segue para o
  título do que apareceu (`segurarFoco`, em `hda-painel.js`).
- **Medidas pela letra**: as quebras do cabeçalho, das abas e dos atributos são em `em` do próprio
  bloco. Letra a 150% numa tela larga se arruma como uma tela estreita.

- **Uma camada de dados só**: as abas leem o bloco `hda` e chamam as operações de
  `RAMAHdAMesa`, `RAMAHdAMotor` e `RAMAHdA`. Não há segunda cópia dos dados nem do motor.
- **Confirmar é confirmar o que se viu**: a oferta de compra tem uma `assinatura`; se a ficha
  mudou no que ela depende, nada é gasto e a janela mostra a diferença antes de perguntar de novo.
- **Editar com a janela aberta** (`RAMAHdATela.conciliarEdicao`): só o que a pessoa mudou é
  aplicado, sobre o registro de agora. O mesmo campo mudado nos dois lados vira escolha; um item
  tirado nunca volta sem pedido.
- **Ações de graça** (contra-ataque, investida): `quemAge` as anuncia a quem pode fazê-las
  (`livre: true`), sem prender o teste; “Agora não” dispensa nesta tela.
- **Áreas controladas**: a dificuldade de atacar e lançar sai da distância até cada alvo; o mestre
  pode ditar a dele.
- **Janelas que confirmam depois** leem a ficha na hora de confirmar, nunca uma cópia da
  abertura. As que escolhem proeza ou compram melhoria usam `RAMAHdA.acrescentarProeza`.
- **Apresentações**:
  - `.hda-tema` liga a identidade;
  - `:root[data-hda-apresentacao="rama"]` tira a arte, o ouro e a letra, com a mesma organização;
  - o seletor global entre as duas ainda não existe.
- **Estilos e telas**:
  - Legacy e Modern20, claro e escuro, densidade compacta, escala do site, foco visível,
    movimento reduzido e cores forçadas;
  - em 320 px nada rola na horizontal.

## Cobertura do livro

| Conteúdo | Páginas | Quantos | Onde aparece |
|---|---|---|---|
| Atributos | 19–20 | 9 | criação, ficha, teste, catálogo |
| Classificações (herói, principal, secundária, figurante) | 16–17 | 4 | criação, mesa (saúde, estados, PH) |
| Tamanhos | 125–126 | 5 | ficha, mesa, saúde, bônus de força e furtividade |
| Ações | 94–117, 87 | 48 + Conjurar (21 físicas, 18 mentais, 9 sociais) | teste da ficha e da mesa, catálogo |
| Proezas | 33–56 | 182 (34 poderosas, 40 mágicas, 23 com especificação) | criação, compras de XP, ficha, catálogo |
| Estados | 118–124 | 30 (+ 5 regras de fora de combate) | ficha, mesa, teste, catálogo |
| Defeitos | 26–28 | 9 + personalizado | criação, ficha, catálogo |
| Armas, armaduras, ferramentas | 76–78 | 16 / 5 / 3 | equipamento, catálogo |
| Equipamento inicial | 29 | 2 modos | criação |
| Magia: escolas, níveis, modificadores, foco, poções | 82–90 | 8 escolas, níveis 0–3, 6 modificadores | ficha (Equipamento e magia), Conjurar, catálogo |
| Pontos de Herói (ganhos, usos, regra do mestre) | 80–81, 212 | 8 ganhos | ficha, teste, mesa |
| Experiência (critérios e compras) | 90–93 | 4 critérios, 6 compras | ficha (Experiência), mesa (XP e pontos) |
| Personagens do livro | 134–165 | 47 | catálogo, mesa (personagem do mestre) |
| Criaturas | 166–179 | 27 | catálogo, mesa |
| Objetos especiais | 194–199 | 19 (10 com efeito na conta) | equipamento, catálogo |

Classificação dos personagens e criaturas do livro: 47 principais, 4 secundárias, 23
figurantes. Saúde vem de `RAMAHdAMotor.TIPOS` (herói, principal e secundária 4; figurante 1),
somada ao tamanho e às proezas.

## Efeitos: automático, condicional, assistido

Cada efeito declarado tem uma `aplicacao`:

| Aplicação | O que acontece | No livro (efeitos / proezas) |
|---|---|---|
| **automático** | a ficha aplica: entra na reserva, no limiar, na saúde ou na proteção sem pergunta | 110 efeitos; 92 proezas só com efeitos automáticos |
| **condicional** | aparece no teste como "Efeitos condicionais: valem aqui?" e só conta se quem rola marcar | 70 efeitos; 59 proezas com pelo menos um (e nenhum assistido) |
| **assistido** | o texto é mostrado e a pessoa ou o mestre decide | 35 efeitos; 31 proezas com algum efeito assistido |

A contagem sai de `RAMAHdA.auditoriaDeProezas()`, a mesma classificação que a tela usa
(`aplicacaoDoEfeito`); o teste L12 confere que todo tipo de efeito tem classe e que a soma cobre
as 182 proezas. Na revisão de dezembro de 2026, 23 efeitos contados antes como automáticos
passaram a assistidos: dependem de uma escolha (mudar de tamanho, assumir uma forma, ativar a
proeza, ficar concentrado, trocar por furioso, efeito elemental, movimento comum). Os que a ficha
passou a aplicar de fato estão nas interpretações 16 a 24.

Objetos usam o mesmo mecanismo: o bônus de um objeto e o de uma arma são condicionais (valem
quando a pessoa o usa de forma apropriada); a reação e a proteção da armadura são automáticas.

## Quem recebe cada efeito

**Uma lista de alvos vazia nunca quer dizer "em mim".** Quem age escolhe entre "Em mim" (quando o
livro deixa), outra pessoa da mesa e "Resolver na mesa". Com "Resolver na mesa", o que cairia em
alguém sai escrito, em "Para resolver na mesa", e nenhuma ficha muda. Se quem estava marcado sai
da cena, a tela avisa e espera outra escolha.

Cada efeito do catálogo (`js/hda/acoes.js`) declara o destinatário: `autor` (quem age), `alvo` (cada
alvo que não se defendeu), `outro` (quem a pessoa apontar; o motor diz quem pode ser apontado) ou
narrado, que só vira texto.

| Ação (p. 87, 94–117) | O sucesso cai em | Os magníficos caem em |
|---|---|---|
| Atacar, Lançar, Assustar, Impressionar, Flertar, Animar, Espreitar, Distrair | cada alvo que não se defendeu | os mesmos alvos |
| Curar | o alvo, que pode ser quem age | o alvo |
| Prender | o alvo | narrados |
| Convencer, Enganar, Empurrar, Rastrear, Cavalgar | narrado | o alvo |
| Cozinhar | cada alvo, inclusive quem cozinha se estiver marcado (p. 100) | os comensais apontados |
| Cantar | cada alvo, inclusive quem canta (p. 99), com o estado de cada um | narrados |
| Dançar, Concentrar-se, Esquivar, Estudar, Imitar, Equipar-se, Inventar | quem age | quem age |
| Esconder | quem age, se venceu todos os que reagiram | narrados |
| Soltar-se | quem age | quem prendia |
| Cair | quem cai: o dano da queda | menos dano na queda; quem amorteceu |
| Engolir | quem engoliu: menos dano do veneno | outros apontados, ou quem engoliu |
| Correr, Nadar, Saltar, Escalar, Decifrar | narrado | os companheiros apontados |
| Ciência, Jogar | narrado | quem for apontado (numa competição, só os oponentes) |
| Buscar, Segurar, Contatar, Fichar, Investigar, Levantar, Bloquear, Perceber, Lembrar, Reparar, Roubar, Quebrar, Saber | narrado | narrados |
| Conjurar | os alvos do encantamento; "em mim" só quando a pessoa diz | os alvos; o custo em saúde é sempre do mago |

As 48 ações do livro são conferidas em `testes/executar-hda-acoes.js`: a tabela `LIVRO` foi escrita
a partir das páginas, não do catálogo, e o teste compara o **estado final das fichas** de quem age,
do alvo e de uma terceira pessoa que nunca pode ser atingida.

- **A prévia é a aplicação.** `RAMAHdAMesa.previaDaAplicacao` faz a conta de verdade em cópias das
  fichas e da resolução. O que ela diz é o que as fichas recebem, o que fica guardado em
  `resolucao.aplicado` e o que vai para o histórico. Olhar a prévia não muda nada.
- **De quem não se vê a ficha**, a prévia diz o que chega ("pode recuperar até 2 níveis"), a saúde
  que a mesa já mostra e que a conta exata sai ao aplicar.
- **Magníficos vão junto com o aplicar**, numa operação só: ou vale tudo, ou nada.

## Decisões do motor

- **Dados**: 1–3 falha, 4–5 normal, 6 magnífico. Converter um 6 o transforma em 5 (normal) e
  lança um dado extra; a conversão é por dado, opcional, encadeável. Um dado convertido não pode
  ser repetido (o extra que ele gerou continua valendo); um dado extra pode.
- **Limiar**: facilidade (3+) e dificuldade (5+) se anulam; iguais não somam; limites 3 e 5.
  "Para baixo": cada 1 anula um normal.
- **Dificuldade** anula normais primeiro, depois magníficos; precisa de **mais** sucessos que ela.
- **Reação**: a resistência é a maior entre dificuldade e sucessos da reação. Em igualdade, vale a
  dificuldade (forma de cancelamento da dificuldade). Normais do defensor anulam normais primeiro;
  magníficos do defensor anulam magníficos primeiro. Uma rolagem original para vários alvos; cada
  alvo reage em separado.
- **Competição**: entre os bem-sucedidos vence quem tem mais magníficos restantes, depois normais.
- **Cooperação**: +1 de dificuldade por participante extra; os resultados se somam antes de
  descontar a dificuldade.
- **Zero dados** e nenhum sucesso automático: falha.
- **Incompetência / Suscetível**: 1 dado com limiar 5+ (a regra geral de anulação do limiar vale).
- **Sucessos automáticos** contam como normais.
- **Ordem da resolução**: rolagem → conversões e repetições do autor → reações → comparação →
  alocação dos magníficos → custos → aplicação.
- **Dados confirmados** nunca são rolados de novo: a rolagem fica gravada na resolução, e
  recarregar mostra a mesma. A reação também: rolada, só muda pelo que a regra permite (converter,
  travar, repetir pagando um ponto de Herói); recusar depois de ver os dados não vale.
- **Custo único, magníficos únicos**: o magnífico destinado a reduzir o custo de uma magia vale
  para o teste inteiro, uma vez, por mais alvos que haja; efeitos por alvo continuam por alvo, e a
  tela mostra quantos magníficos ainda podem ir para o custo.
- **Magia**: níveis 0 a 3 em toda parte (tela, motor, normalização, servidor); a escola tem de ser
  a da personagem ou a da poção; sem foco, o jogador não força o teste.
- **Poção**: em uso numa resolução, fica reservada — não abre outro teste. Usada, some; trocada
  por outra com o mesmo nome no meio, o teste não aplica nem cobra saúde.
- **Resoluções**: uma que espera decisão nunca é descartada; o limite (30) vale para as
  encerradas. Com 30 pendentes, a nova é recusada antes de qualquer gasto.
- **Compras com XP**: desfazer é recusado enquanto outra compra ativa depende daquela (a mensagem
  diz qual desfazer antes). Duas abas que compram ao mesmo tempo: vale a gravada antes; a outra é
  desfeita inteira, com o motivo e o XP de volta.
- **Contas permanentes**: lançamentos e compras de XP, proezas e objetos nunca são cortados. Há
  um limite declarado (`RAMAHdA.LIMITES`); nele, a inclusão nova é recusada antes de gravar. A XP
  dada pela mesa junta os lançamentos antigos num só, com o mesmo total.
- **Competição** (p. 65): o mestre abre, com a dificuldade de cada participante; cada um faz o
  próprio teste; quando todos testaram, vence quem tem mais magníficos, depois mais normais;
  empate completo empata; abandonar depois de ver os dados conta como falha.
- **Áreas** (opcional, p. 70, 77, 94): com as áreas controladas, o caminho conta áreas e
  obstáculos, a arma precisa alcançar (espada só na mesma área; arco curto, uma área) e a
  dificuldade à distância é áreas + obstáculos — o mestre pode dizer outra. Com as áreas livres,
  nada é calculado.
- **Economia de ações** (opcional, p. 72): no turno, uma ação e um movimento ou dois movimentos;
  nunca duas ações (Rápido: 1 ponto de Herói dá uma ação extra, p. 45); ação de cena não cabe num
  turno de combate; reagir não gasta nada. A tela mostra o que ainda cabe no turno.

## Interpretações

1. Espaços de proeza na criação = pontuação − 2 (3→1, 4→2, 5→3, **6→4** na variante autorizada).
2. "Submeter" da tabela de tamanhos (p. 125–126) não é ação do livro: lido como **prender**.
3. Disco rígido (p. 33) diz "Jeitinho no lugar de Cachola em lembrar", mas lembrar usa Esperteza
   (p. 110). Vale o texto da proeza: substitui o atributo de **lembrar**, qualquer que seja.
4. Reação empatada com a dificuldade: aplica-se a dificuldade.
5. Proeza nova por XP para atributo sem destaque: permitida com aviso de aprovação do mestre.
6. Capacidade de estados empatada na menor duração: a pessoa escolhe; o padrão é o mais antigo.
7. Um estado com o mesmo nome e o mesmo parâmetro fica uma vez só, com a duração maior.
8. Fim do turno reduz só os estados que não foram aplicados nesse mesmo turno do personagem; o
   fim da cena encerra os de cena; Prender dura até soltar (indefinido); Queimando tira saúde
   no fim do turno.
9. PH: cada finalidade uma vez por turno (por resolução quando não há turno controlado); ativar
   proezas diferentes conta como finalidades diferentes.
10. O ponto instantâneo de 2 XP só é oferecido dentro de um gasto de PH (compra + uso numa
    operação) e fica registrado como compra `phInstantaneo`.
11. Capacidade de saúde menor que o dano já sofrido (encolher): fica fora de combate; mudar de
    tamanho nunca cura.
12. Rebelde obriga a repetir; Valente conta como um magnífico; Esquiva põe a dificuldade do
    ataque em 2; as formas (Metamorfo, Forma monstruosa, Translúcido…) são camadas sobre a ficha,
    nunca mudam a definição.
13. Ponto de Herói do mestre (p. 212): só quando afeta uma personagem de jogador — favorecida,
    ela paga 1; prejudicada, ela ganha 1. Personagens do mestre não têm PH próprio.
14. Encantamentos têm nível 0 a 3 (p. 88–89); nível = dificuldade = custo em saúde, e cada
    magnífico gasto no custo o reduz.
15. Força e furtividade do tamanho valem nas ações listadas no livro (lançar, levantar,
    bloquear, quebrar, saltar, prender / espreitar, esconder, esquivar, roubar); outras "que o
    mestre decidir" entram como circunstância.
16. Repetir a reação é a finalidade "repetir" do ponto de Herói: uma vez por turno, com dados
    novos e exatamente um ponto gasto (p. 79).
17. Contra-ataque (p. 35): tantos dados quanto os magníficos que sobraram da defesa, de graça,
    contra quem atacou, uma vez; a variante com a Confusão inteira só com a confirmação do mestre.
18. Investida (p. 36): depois do ataque corpo a corpo bem-sucedido, empurrar de graça pagando 1
    ponto de Herói, uma vez por ataque; personagem do mestre (sem PH) só pela variante que o
    mestre confirma.
19. Birrento (p. 51): sem nenhum sucesso fica furioso obrigatoriamente; com algum sucesso, só se
    escolher. Furioso cancela concentrado. Insistente (p. 53) escolhe ficar concentrado na ação
    até conseguir.
20. Rebelde (p. 55): quem tenta influenciá-lo repete todos os sucessos, uma vez; vale o segundo
    resultado. Atacar não é influenciar.
21. Astuto (p. 44): +1 XP quando o mestre dá a XP da sessão, uma vez por sessão.
22. Proezas ativadas por ponto de Herói agem na hora: Invisibilidade deixa escondido, Atento
    ignora o surpreso, Metamorfo ativa a forma, Preciso ignora o Duro (e o Duro não reduz o dano).
    Ativar proeza que não é da ficha é recusado.
23. Mudança de tamanho: uma categoria sem custo; duas ou mais de uma vez pedem 1 ponto de Herói.
24. Ajuda (p. 80): o ponto de Herói passado sai de quem foi ajudado, e é preciso dizer quem foi;
    ninguém passa ponto para si; personagens do mestre não dão nem recebem. Numa reação fora do
    próprio turno, os dados de PH valem uma vez naquele turno (um por finalidade, p. 79); comprar
    o ponto com 2 XP não abre uma segunda vez.
25. Magia improvisada (p. 88–89): o encantamento diz o que faz (dano, cura, estado, imitar uma
    ação do livro — com a reação dela —, uma proeza por uma cena, ou só narrativo) e a reação.
    Nível 0 é só truque narrativo; o nível aceita um modificador a menos que ele (nível 1,
    nenhum); só efeito maior e mais alvos se repetem; duração maior sobe um degrau da escada;
    efeito maior multiplica o dano ou a cura.
26. Quem age pode ser o alvo de Curar (p. 50, 103), Cozinhar (p. 100) e Cantar (p. 99). Animar a si
    mesmo pede Egocêntrico (p. 46). Atacar e as outras ações contra alguém não se fazem em si; o
    mestre pode abrir a exceção.
27. Curar quem foi derrotado devolve a saúde, mas a pessoa continua fora até o fim da cena (p. 75).
28. Líder (p. 49): o alvo fica com os magníficos do inspirado, e o líder recebe o estado-base, de 1
    turno, para a mesma tarefa, quando a ação de Animar dá certo. O livro só diz que ele também o recebe;
    não fala em sucesso, duração nem magníficos. Estratégia (p. 35): +1 no inspirado quando se anima com Confusão.
29. Cavalgar (p. 98): o bônus da montaria é o número de magníficos. O livro admite outra leitura: +1 do
    inspirado e mais +1 por magnífico. Com 1 magnífico, a diferença é de +1 para +2.
30. "Metade dos comensais" (Cozinhar, p. 100) arredonda para cima. O livro não diz; com 3 comensais,
    são 2 em vez de 1.
31. Estados "na cena seguinte" (Cantar, Dançar, Jogar, p. 97–99, 109) entram já e sobrevivem a um fim
    de cena.
32. Estudar (p. 104) dá a proeza na cena seguinte, mais uma cena por magnífico. Imitar (p. 107) dá um
    uso, mais um por magnífico. A dificuldade segue o tipo da proeza.
33. Hipnose (p. 41): quem é convencido com Cachola fica concentrado por 1 turno.
34. Soltar-se e Esconder precisam superar todos os que reagiram. Soltar-se tira um estado só; com
    mais de um possível, a pessoa escolhe qual (p. 110).
35. Cair (p. 99): o dano sai da altura e do resultado de quem cai. Quem está embaixo reage por conta
    própria.
36. Poção (p. 90): quem a faz paga ao preparar, e quem a usa paga de novo. Preparar segue Cozinhar
    com Teimosia, dificuldade igual ao nível + 1.
37. Dados confirmados continuam valendo quando a ficha muda depois (a espada ficou para trás, a cena
    acabou): a tela diz o que mudou e pede confirmação.
38. Raios oculares na defesa custam 1 ponto de Herói (p. 45). Mente científica troca Teimosia por
    Cachola só na reação a um encantamento (p. 42); num ataque, não.
39. A dificuldade de Curar (p. 103) e de Segurar (p. 95) sai da saúde de agora, e a de Empurrar (p.
    104), do tamanho. A tela marca a sugerida e diz por quê; a pessoa pode mudar.
40. Objeto deixado para trás e recuperado volta à **mochila**; "Pôr em uso" é outro passo. Tirar e
    pôr o que muda a saúde máxima nunca cura nem apaga dano.

## Homebrew

Tipos na biblioteca (`homebrew/`): **proeza** (grupo habilidade), **objeto**, **arma**,
**armadura** e **objeto narrativo** (grupo item), **personagem ou criatura** (criatura nativa
`sistema: "hda"`) e os estruturais **defeito**, **estado** e **ação**.

- Só campos declarativos. `RAMAHdA.normalizar*Homebrew` mantém os tipos de efeito permitidos
  (proeza: bônus, automáticos, limiar, outro atributo, estado ignorado, saúde, proteção,
  narrativo; objeto: bônus, automáticos, limiar, proteção, saúde, atributo, narrativo; estado:
  −dados, 5+, narrativo) e os limites (bônus −3..3, automáticos 1..3, saúde 1..3, proteção 1..3,
  atributos de criatura 0..8, dificuldades e magníficos até 6). O resto some; nenhum texto vira
  código.
- A ficha e a mesa guardam a **cópia**, com chave versionada `<prefixo><id>-<hash>`
  (`hbp-` proeza, `hbe-` estado, `hba-` ação, `hbd-` defeito, `hbc-` criatura). Editar na
  biblioteca cria outra versão; a ficha mostra que há versão nova e só muda se a pessoa
  atualizar.
- Onde entra: proezas na criação, na ficha (Edição) e nas compras com XP (a cópia só fica se a
  compra for confirmada); defeitos na criação;
  objetos pelo "+ Do Homebrew" do Equipamento; estados no "+ Estado" da ficha e da Mesa de Ooo;
  ações no teste (ficha e mesa); criaturas no "Personagem do mestre". O servidor normaliza de
  novo o que chega pela mesa.
- Criaturas de Hora de Aventura ficam fora dos seletores de combate de Ordem e da Universal
  (`SISTEMAS_NATIVOS` em `js/criaturas.js`).
- Pacotes de Homebrew levam os tipos novos (`defeito`, `estado`, `acao`) e a criatura `hda`.
- Pontos de Herói ficam fora dos recursos das ações Universais de propósito: o gasto segue as
  regras da mesa. A Saúde entra como recurso (idempotente por operação).

## Exportação e Ajuda

- PDF/PNG em retrato, no desenho da folha: página 1 (Nome, Conceito, retrato na nuvem, Histórico,
  Equipamento, um painel por atributo em destaque com as proezas ativas, os outros atributos,
  Defeito, Pontos de Herói, Pontos de experiência, Níveis de saúde e Estados) e página 2
  (Personagens conhecidos, Feitiços, Notas, Diário de aventuras). O que não cabe segue em páginas
  de continuação no mesmo estilo, sem encolher o texto; depois vêm Quem é, Compras com
  experiência, Registro da ficha, Anotações e Aliados.
- Proezas trocadas ou inativas ficam fora dos painéis; compras desfeitas saem marcadas ("desfeita
  em …, não vale mais"); a biografia (Histórico) e o registro mecânico saem separados; estados
  Homebrew saem pelo nome; a poção consumida sai como "poção usada"; personagem do mestre mostra
  que não tem pontos de Herói (p. 212).
- As artes e a fonte carregam antes do desenho (`preparar` do modelo, chamado pelo motor de
  exportação); sem elas (offline), moldura, medalhões, corações e nuvem são desenhados em vetor e o
  logotipo vira texto.
- Ajuda: artigo `tutorial-hda` (fontes nas p. 19–30 e 62–67), percurso guiado de 5 etapas e a
  demonstração `ficha/?demo=hda` (Lina Pé-de-Vento), em que a etapa de teste conclui quando a
  pessoa rola.

## Integridade

- **Idempotência**: toda operação tem `opId` (`/^[A-Za-z0-9_-]{8,80}$/`); repetir devolve
  `repetida: true` com o estado atual.
- **Configurações** (`editarParticipante`, `salvarArea`, `removerArea`, `removerParticipante`,
  `notaPrivada`, `definirDesempate`) levam `rev`; uma `rev` velha devolve `conflito`.
- **Diário**: uma operação que toca a mesa e fichas grava primeiro a linha da mesa com o novo estado
  e uma entrada pendente `{opId, alvos:[{fichaId, efeitos}]}`; depois aplica cada ficha (que guarda o
  `opId` em `hda.operacoes`) e marca a entrada como concluída. Repetir o `opId` retoma o que faltou;
  achar o `opId` numa ficha não basta para dar a operação por concluída.
- **Rolagens** são feitas no servidor, ficam gravadas na resolução e vão para
  `CAMPANHA_ROLAGENS`; recarregar nunca rola de novo.
- **Permissões**: operações do mestre exigem o mestre; as do participante exigem controlar o
  ator (ou ser o mestre). A jogadora recebe a **vista** (`RAMAHdAMesa.vista`): sem notas
  privadas, sem participantes ocultos, sem o bloco dos personagens do mestre (só o que o mestre
  revelou de saúde e estados) e só as fichas que ela controla.
- **Nova tentativa**: a operação que ficou sem resposta é guardada na aba (`sessionStorage`) com
  o mesmo `opId`. A faixa "Uma ação da mesa ficou sem resposta" oferece "Tentar de novo" (o
  servidor não aplica duas vezes) ou "Descartar", também depois de recarregar a página.
- **Sincronia da ficha**: começa sem marcas, para a primeira pergunta reler a mesa; reler sem
  mudança não redesenha a tela. Se a releitura falha, a mesa aberta fica e a pergunta seguinte
  tenta de novo; perder o acesso à campanha tira a mesa da tela.
- **Respostas fora de ordem**: uma leitura mais velha que a última aceita, ou de outra campanha,
  é ignorada.
- **Falha de leitura** não vira mesa local: a ficha diz que a Mesa de Ooo não abriu e oferece
  "Tentar de novo"; enquanto isso ninguém tem papel de mestre e nenhuma operação sai. Quem não
  participa da campanha vê só um aviso neutro.
- **Confirmação desatualizada**: a tela manda a assinatura da prévia ("Ao aplicar…") que a pessoa
  viu; o servidor recalcula e recusa se não bater. Se só a situação mudou (um alvo saiu da cena,
  a classificação mudou), a tela mostra "A situação mudou" e pede nova confirmação
  (`confirmarMudancas`). Não há atalho quando falta o que o teste usa: o autor saiu da mesa, a
  poção sumiu, o mago perdeu o foco, a escola ou a proeza Mago. Aí se cancela o teste. Se só o
  destino de um magnífico deixou de existir, a tela pede outro, com os mesmos dados.
- **Escolher quem recebe depois de rolar** (`definirAlvos`): vale para um teste sem ninguém marcado.
  Os dados são os mesmos, e quem foi escolhido ainda pode reagir. Quem já tem alvo não troca.
- **Escritas parciais**: o diário grava primeiro as fichas que pagam (ponto de Herói, compra de
  XP) e confere o pagamento antes; se ele já não cabe, nada é aplicado — nenhum benefício sem
  débito — e uma linha privada do registro avisa o mestre.
- **Privacidade da vista**: sem `dono` nem `autor`, sem as decisões de quem a jogadora não
  controla, sem alvos e participantes ocultos (nem os dados da reação deles); a reserva de um
  personagem alheio chega só com dados e limiar; rolagens ocultas do mestre não entram no
  histórico da jogadora.
- **Trocar o sistema** da campanha não apaga a linha de `CAMPANHA_HDA`; voltar traz a mesa.
- Nenhuma migração destrutiva: fichas de outros sistemas não mudam.

## Limitações conhecidas

- Efeitos assistidos e regras "que o mestre decidir" não são automatizados: aparecem como texto
  para a mesa decidir (35 efeitos, em 31 proezas).
- Não há ainda o seletor global entre a apresentação do R.A.M.A. e a temática (o atributo
  `data-hda-apresentacao="rama"` já desliga a identidade).
- A mesa local (ficha sem campanha) é de uma pessoa só; a Mesa de Ooo é a das campanhas.
