# Ordem Paranormal RPG II — Experimental no R.A.M.A. — v9.0 e v9.1

Sistema **à parte**, id `ordem2`. Não é DLC, suplemento nem migração de
`ordem` (Ordem Paranormal, 1ª edição): nenhuma ficha, campanha, suplemento ou
importação de Ordem I é lida, convertida ou alterada por ele.

## Playtest Gamma — as regras gerais de hoje

O *Ordem Paranormal RPG 2 — Playtest Gamma v1.0* (pp. 44–111) e as fichas e o Arsenal do ZIP de extras são a
referência das regras gerais, para as duas ambientações. **Precedência: Gamma, depois Beta, depois Alpha.** Uma
regra anterior continua valendo quando é compatível e não foi substituída. Há um conjunto só de regras, sem seletor
(`K().REGRAS`, versão 2). As seções seguintes contam como o sistema chegou aqui; onde contradisserem esta, vale esta.

A aventura do playtest **não** está no R.A.M.A.: nem cenas, nem pistas, nem segredos, nem mapas. O Krampus entrou só
como criatura (números da p. 33), sem as ações que dependem da aventura.

### Onde mora

| Arquivo | O quê |
|---|---|
| `js/ordem2/gamma.js` | O conteúdo: níveis, naturezas, vocações, ocupações, riqueza, equipamento, condições, as cinco fichas prontas |
| `js/ordem2/regras.js` | Criação rápida, benefícios por patamar, compras, carga, vestidos, condições, revisão assistida de ficha antiga |
| `js/ordem2/evolucao.js` | A tabela de níveis, treinamento e o que fica pendente |
| `js/ordem2/motor.js`, `mesa.js`, `procedimentos.js` | Testes, combate, furtividade, perseguição, acesso, investigação |
| `backend/Ordem2.gs` | O mesmo motor, **gerado** por `testes/gerar-ordem2-gs.js`. Não editar à mão |
| `assets/ordem2/` | Retratos oficiais das cinco fichas (ver o `LEIA-ME.md` de lá) |

### O que é do Gamma

| Parte | Como ficou |
|---|---|
| Ambientação na criação | A janela não pergunta. A ficha segue a mesa da campanha, ou nasce contemporânea; dá para trocar na ficha |
| Criação | **Criação rápida** (perfil, vocação e ocupação: dados, PV, PD e perícias impressos), **Ficha pronta** e **Ficha livre**. A criação guiada saiu da tela; fichas feitas por ela continuam iguais |
| Níveis | Iniciante 1–2, Veterano 3–5, Elite 6–8, Lenda 9–10. Limite de atributo d10, d10, d12, d12; de perícia d6, d8, d10, d12. 2/5/8 poder geral, 3/6/9 treinamento (6 passos + os da Mente), 4/7/10 especialização |
| Naturezas | Física +4 PV/+2 PD, Emocional +2/+4, Equilibrada +3/+3 por nível |
| Vocações | Dez. PV, PD, dados e pontos de relação que elas dão são calculados pelo patamar ao ler, nunca somados na ficha: trocar a vocação ou normalizar de novo não acumula |
| Habilidades | Ímpeto de 3 espaços (+d4 por 1, passo por 3); Análise com 2 marcadores por ação e limite 4; Prontidão também no teste de outra pessoa e no dado de um NPC, conferida no servidor |
| Testes | DT comum 10; ataque, lesão e trauma 7. Até dois aumentos e +2 numérico por teste, até dois dados de bônus. Estendido com meta 20/35/50 |
| Pontos temporários | Saem primeiro; acabam na missão nova. A reserva é a soma: o teste de lesão ou trauma vem quando ela chega a zero, ou com dano já em zero |
| Riqueza e compras | Sete categorias; seis faixas de preço. Um espaço paga um item do preço dele ou de um menor |
| Carga e vestidos | Livre até a face do Físico, lento até o dobro, impossível acima. Dois itens vestidos dão benefício; o terceiro fica na ficha sem dar |
| Armas | Simples, tática e histórica; propriedades; sem proficiência há penalidade |
| Combate | Geral → Distância → Corpo a corpo; sacar, rajada, agarrar, munição, condições |
| Cenas do Mestre | Furtividade, perseguição, escalada, arrombamento, hack técnico e social, sobrecarga, pontos de interesse e relatório de campo, montados numa campanha vazia |

### Exceções que ficaram, cada uma no seu escopo

- **Heitor (Gamma)**: Ímpeto de 5 espaços e +d10 por 2. Só na ficha dele. **Raven**: 3 espaços.
- **Perito no nível 1**: a perícia dele chega a d8, acima do limite d6 do patamar.
- **Encontros antigos de missão** (Afogados, gruta): quatro fases e as tabelas impressas neles. Cenas e pacotes já em
  andamento seguem a tabela com que começaram; o que o Mestre cria agora segue o Gamma.
- **Contos da Vigília**: ocupações, itens e as fichas do Beta continuam no catálogo, marcados como versão anterior.

### Interpretações e adaptações do R.A.M.A. (não são regra publicada)

| Assunto | Decisão |
|---|---|
| Natureza | A criação usa o PV/PD impresso da ocupação; a natureza dela só conta nos níveis seguintes |
| Poderes gerais e especializações | O Gamma (p. 110) diz que não estão prontos. O nível sobe e a escolha fica pendente ou recebe um texto próprio. Nada foi inventado |
| Prontidão | Em combate, uma vez por rodada; fora dele, uma vez por teste |
| Teste banal | Quem monta o teste marca que ele não é relevante: não enche Ímpeto nem dá PD |
| Carga impossível | A ficha avisa; não recusa nem apaga item |
| Itens antigos sem preço ou espaço | Continuam funcionando e não contam na carga |
| Comprar e Receber | Comprar gasta espaço de compra; Receber só acrescenta |
| Rodada antecipada | Opção do Mestre ao começar o combate |
| Curandeiro | O bônus é de quem usa o efeito, uma vez por efeito: cicatrizante, estimulante, Curar e Motivar. Fora: cura dada pelo Mestre, recuperação própria (Mentor, Estoico, descobertas), rituais (experimentais) e recursos de missão |
| Técnica Medicinal (Alpha, Ato II) | É dela o “+1 por dado”. O texto só fala de PV: soma no cicatrizante e em Curar, nunca em PD (estimulante, Motivar). Soma junto com o Curandeiro do Gamma |
| Curandeiro do Beta | Outra coisa: um teste de Medicina que recupera RA. Não muda item nenhum |
| Pagar com PV ou PD | Os temporários saem antes, em todo custo: habilidades, rituais, Arrombar, Elaborar. Quem decide é `RAMAOrdem2Motor.faltaPara`, na tela e no servidor. Pagar até zero não pede teste de lesão nem de trauma; dano até zero pede. Sem saldo para o custo inteiro, nada é gasto nem rolado |
| Ação de relação interrompida | Repetir termina a mesma ação, com os mesmos dados, ou o botão “Terminar” na relação. Ver abaixo |
| Ação extra | Vale só na rodada; não passa para outro combate |
| Ambientação da ficha nova | Sem campanha, contemporânea; com campanha, a da mesa; ficha pronta, a do modelo. A janela não pergunta |
| Golpe não letal nos últimos PV temporários | Conta como redução a zero por dano não letal: d6 no teste de lesão |
| Nova missão | Tira os pontos temporários de todas as fichas; se uma não puder ser lida, nada muda |
| Progressão por marcos e livre | Do R.A.M.A.; campanhas que já a usavam continuam nela. Campanha nova começa na tabela do Gamma, e o Mestre pode trocar |
| Paranormal, rituais e exposição | Experimentais, como antes. O Gamma não os torna oficiais |
| Nomes na furtividade e na perseguição | O jogador vê o nome de quem procura e de quem persegue (a tela avisa o Mestre), nunca os dados nem a meta secreta |

As demais estão em `K().DECISOES` e `K().DIVERGENCIAS`.

### Quando uma ação com relação para no meio

Vale para Ajudar, Motivar, o dado e a ação extra. A mesa anota o começo antes da primeira ficha (`comecou:`, em `opsJson`), com o pedido, os dados, a cena e o combate. Não depende do cache.

- **Nenhuma ficha gravada:** no mesmo lugar, a ação vale com os dados de antes; se a cena ou o combate mudou, é recusada e a relação continua inteira.
- **Uma ficha gravada:** o que ela já recebeu fica, o que outra pessoa mudou nela também, e entra só o que faltava, no histórico e no registro inclusive.
- **Ajudar, e quem receberia saiu da mesa, ou a cena ou o combate já passou:** a ajuda não vai para o lugar novo, e a relação volta, uma vez.
- **O dado e a ação extra** ficam na própria ficha: se ela já os recebeu e a cena, a rodada ou o combate acabou, perdem a validade como sempre, e a relação não volta.
- Outra página, com outro `opId`, reconhece a ação pelo pedido (quem, relação, benefício, alvo). O jogador só vê as paradas dos personagens dele.

### Quando um item, uma cura ou um ritual para no meio

Vale para o que gasta de uma ficha e age em outra: consumíveis do inventário (também os personalizados e os de carga), Bálsamo e Tônico, a cura por teste (Curandeiro, Socorrista) e os rituais. A mesma anotação guarda também o item como estava, os dados, os bônus e o efeito; terminar não depende de ainda haver uma unidade.

- **Nenhuma ficha gravada:** na mesma cena, combate e rodada, vale com os dados de antes; se algo mudou, nada é gasto e a pendência acaba.
- **Uma ou as duas gravadas:** entra só o que falta (efeito, unidade ou carga, ação, registro, histórico), sobre a ficha de agora. A ação do combate só é gasta na mesma rodada.
- **A cura chega em qualquer cena.** Proteção, lesão e Tônico valem só na cena do uso: se já tinham chegado, não voltam; se não tinham, o item volta ao inventário, uma vez. Também volta se quem receberia morreu, saiu da campanha sem receber ou já usou outro igual na cena. Num ritual, o que era da cena se perde e o custo fica gasto.
- **Mesmo uso ou uso novo:** usar de novo na mesma cena, combate e rodada, com o mesmo item e o mesmo alvo, termina o que parou. Depois disso é outro uso, e o antigo termina pelo botão **Terminar**, no alto de Inventário, Habilidades ou Paranormal. Ele só termina: nunca começa um uso.

Teste: `testes/executar-ordem2-itens.js`.

### A conta da cura

Cicatrizante, estimulante, Curar e Motivar dizem, na mensagem e nos detalhes do histórico: os dados, cada bônus com a origem, o total, quem recebeu e quanto recuperou de fato. Sem ficha para receber, dizem o valor para aplicar à mão. Uma linha por ação; as antigas continuam como foram gravadas.

### Ferramentas de cena que o Mestre monta

Na Mesa de Ordem II, só para o Mestre. São ferramentas do R.A.M.A., não regra publicada: textos, DTs, danos e ameaças são de quem monta.

| Ferramenta | Onde | Como funciona |
|---|---|---|
| **Pergunta e resposta** | Desafios → Novo desafio | Resposta escrita (várias aceitas; maiúscula, acento e espaço a mais não contam) ou escolha entre 2 a 12 opções, com ou sem ordem. Limite de erros da pergunta (somando todos), trava por rodadas a cada tantos erros, dano e texto ao errar. Reabrir zera os erros |
| **Efeito em grupo** | Encontro → Efeitos em grupo | Teste de uma perícia contra a DT, ou direto. Quem falha sofre o dano e, se marcado, cai, perde a próxima ação ou recebe um dado de pavor; quem passa não sofre nada, sofre metade ou só o dano. Bônus para quem está abrigado. Só atinge quem foi marcado |
| **Encontro em etapas e ondas** | Encontro → Encontros preparados | Até 8 etapas; cada uma passa quando o Mestre manda, depois de tantas rodadas ou quando as ondas são derrotadas. Ondas com ameaça do catálogo ou do Homebrew (copiada para o encontro) |

- **O que cada um vê**: o jogador vê a pergunta, as opções, os erros e o nome da etapa. Resposta certa, dano combinado, lembretes, próximas etapas e as listas do Mestre não vão na resposta do servidor. O dano rolado num erro aparece no registro.
- **Limites**: 12 efeitos, 6 encontros e 10.000 caracteres somados. O que não cabe é recusado, nunca cortado. O combate para em 30 participantes; ameaças de ondas já caídas dão lugar às novas.
- Um encontro por vez, só com combate aberto. Acaba com o combate ou com a cena. As listas ficam na campanha entre cenas e missões.
- Editar ou remover o que está guardado não muda o encontro em andamento.

Formato: `proc.preparados` ([DATABASE](DATABASE.md)). Teste: `testes/executar-ordem2-ferramentas-mestre.js`.

### Pistas que levam a documentos da campanha

No editor de um ponto de interesse, cada pista pode apontar para um documento da aba Documentos. É opcional.

- **A ligação não dá acesso.** Quem descobre a pista vê o texto dela. "Abrir documento" só aparece para quem já pode ver o documento; para os outros não há sinal de que ele existe.
- **Compartilhar é um ato do Mestre.** Ao revelar a pista, ou depois, a tela diz o nome de cada conta que vai ganhar acesso e o Mestre confirma. O servidor só libera essas contas e recusa se a lista tiver mudado (`conflito`). Nunca tira o acesso de ninguém.
- **A ligação é pelo id.** Renomear o documento mantém a ligação. Trocar ou retirar no ponto vale também para quem já tinha a pista.
- **Documento excluído ou acesso retirado**: a pista fica, o botão some e o ponto continua editável. O Mestre lê "o documento ligado saiu da campanha".
- O servidor recusa documento de outra campanha, ao ligar e ao compartilhar. Abrir usa `ler_imagem_documento`, com a permissão do momento.
- Mudar um documento avisa a mesa pela atualização que já existia: nenhuma consulta nova.

Formato: `documentoId` na pista e na descoberta. Testes: `testes/executar-ordem2-procedimentos.js` e `testes/ordem2-backend.js`.

### Fichas e campanhas antigas

- Abrir não recalcula nada: PV, PD, dados, habilidades, itens e histórico ficam. A tabela do Gamma só vale para a ficha
  com `progressao: "gamma"`.
- Nada é deduzido: uma ocupação antiga com nome de vocação não vira vocação.
- A **revisão assistida** (aviso na ficha, Identidade e Evolução) deixa escolher vocação, natureza e a tabela do Gamma. Só
  acrescenta o que foi escolhido.
- Normalizar de novo não muda nada. O schema da ficha e o da planilha continuam os mesmos.

### Campos novos do bloco `ordem2`

`vocacao` (`id`, `nome`, `personalizada`, `escolhas`), `natureza`, `conceito`, `especializacao`, `progressao`,
`proficiencias`, `riqueza` (`categoria`, `perdidos`), `recursos.pvTemp`/`pdTemp`, `estado.condicoes`, e nos itens
`catalogo`, `preco`, `espacos` e as propriedades da arma. `modoCriacao` ganhou `rapida`. Num arquivo exportado, `vocacao`,
`ocupacao` e as condições levam a entrada do catálogo em `ref`, porque o arquivo não leva `id`; arquivos exportados antes
disso voltam só com o nome.

### Testes

`testes/executar-ordem2-gamma.js` cobre os critérios de regra; `executar-homebrew-ordem2.js`, a vocação Homebrew e a ida e
volta do arquivo; `executar-criacao.js`, a criação com a resposta perdida; `executar-campanha-mesas.js`, a mesa.

## Fontes

| Sigla | Material | Usado |
|---|---|---|
| Alpha | *Ordem Paranormal RPG 2 — Playtest Alpha* | pp. 14–26 (ficha, perícias, testes, investigação, desafios de acesso, conflito simplificado); ficha de Alan na p. 15 |
| Alpha Ato II | ZIP de extras do Alpha (ZIP 01) | fichas JPG de Amanda, Antônio, Heitor, Raven e Val (nível 6) e os históricos (idade) |
| Beta | *Ordem 2 — Playtest Beta, Missões 1 e 2* | p. 2 (apresentação), pp. 6–25 (ficha, perícias, testes, investigação, desafios, combate, dano, lesões, traumas, pavor, armadura, relações); ficha de Rhiona na p. 7 |
| Beta (fichas) | ZIPs de extras do Beta (Missão 1 = ZIP 03, Missão 2 elite = ZIP 04) | fichas e versos dos oito personagens (nível 3) |
| Gamma | *Ordem Paranormal RPG 2 — Playtest Gamma v1.0* e o ZIP de extras | pp. 44–111 (regras gerais) e p. 33 (só os números do Krampus); fichas de Amanda, Antônio, Heitor, Raven e Val; Arsenal da Van; tokens |

As páginas citadas são as impressas no rodapé (iguais às do PDF nos
playtests). Nenhum texto do livro é copiado: o catálogo guarda números, nomes e
resumos próprios, com a página.

A capa do seletor, da campanha e do Catálogo é a arte PNG fornecida
(`assets/sistemas/ordem2-capa.png`, cópia byte a byte), com variantes WebP **sem
perda** (`ordem2-capa.webp`, mesmas dimensões, e `ordem2-capa-pequena.webp`,
160 px). A arte é 9:16; o volume de capa do R.A.M.A. é 2:3, então Ordem II usa
encaixe `contain` (`capaEncaixe: "conter"` no registro): a imagem aparece
inteira, sem corte nem deformação, com o fundo da própria arte completando o
espaço.

## Onde mora cada coisa

| Arquivo | O quê |
|---|---|
| `js/ordem2/catalogo.js` | Perfis de regras, ambientações, atributos, as duas listas de perícias, perfis, ocupações/vocações, habilidades (com o `motor` de cada uma), graus de relação, tabelas (falha crítica, lesões, traumas), fases e ações de combate, minijogos, o bloco paranormal (só consulta), as 14 fichas prontas e o inventário de **divergências** e **decisões** |
| `js/ordem2/regras.js` | A ficha (`RAMAOrdem2`): schema do bloco, normalização, dados efetivos (base + efeitos + itens), PV/PD máximos efetivos, armadura, cópia de preset, criação guiada, resumo da mesa |
| `js/ordem2/motor.js` | O motor puro (`RAMAOrdem2Motor`): montar/rolar/resolver o teste, pavor, crítico, RA/RB, oposto, ataque mútuo, modificadores de ataque, dano, armadura, a máquina de lesão/trauma, fim de rodada/cena, minijogos |
| `js/ordem2/mesa.js` | A mesa (`RAMAOrdem2Mesa`): estado da campanha e `aplicar(estado, fichas, op, papel, rolar)` — a porta única de toda ação; a vista do jogador |
| `js/ordem2/telas/` | `o2-comum.js` (dados, resultado, diálogo de teste e de pós-rolagem, o jogo da ficha), `o2-criar.js` (ficha pronta, livre, guiada), `ficha-o2.js` (a ficha), `campanha-o2.js` (a mesa) |
| `backend/Ordem2.gs` | `sistemaOrdem2()`, `ler_ordem2`, `ordem2_operar`; o motor copiado entre marcadores por `testes/gerar-ordem2-gs.js` |
| `css/ordem2.css`, `css/modern20/ordem2.css` | Ficha, mesa, criação e diálogos, nos tokens do tema |

## Fato, inferência e proposta

**Fatos expressos** (estão nas fontes, como estão): atributos e perícias de d4 a
d12 (d20 só com efeito paranormal); teste = atributo + perícia contra DT 7
(no Gamma, 10 nos testes comuns); máximo de 4 dados rolados e 3 somados; crítico com dois iguais ≥ 6; falha
crítica com todos 1 e a tabela d8; RA/RB pelo resultado; ajuda (d6/d8 +1 passo,
d10/d12 +2, d4 não ajuda); as duas listas de perícias e os atributos-base; as
ações de investigação de cada playtest; os desafios de acesso; o conflito
simplificado do Alpha; as três fases do Beta, ações, manobras, alcance,
cobertura, ocultação, caído, disparo em corpo a corpo, vantagem tática; dano RA
+ arma e as duas maiores no crítico do Beta; dano físico/emocional, não letal,
lesões, traumas, moribundo, morte lenta; pavor; pontos de armadura; relações e
graus. As fichas prontas (atributos, perícias, PV, PD, habilidades,
equipamento, relações, idade) são copiadas como impressas.

**Inferências** (o R.A.M.A. decide porque a fonte não fecha, e registra):
ver a tabela de divergências — Executor do Alpha com o Ímpeto de 3 espaços;
Laceração reduz o máximo de PV; Chaga reduz o máximo de PD enquanto não curada;
o escudo de Sorcha reduz pela RB dela; uma dose de cada preparado de Muirenn;
modificadores "−1 em Percepção" são numéricos; habilidade de ocupação/vocação
documentada só onde a ficha só tem as duas de criação (Alan/Cientista,
Muirenn/Herborista, Malik/Explorador).

**Propostas de mesa** (não são regra publicada): a **criação guiada** inteira
(d6 nos três atributos com 2 passos livres até d10; perícias d4 com 8 passos,
teto d8 por entrada; 16 PV e 12 PD editáveis como referência inicial de mesa
para teste) e as **decisões de implementação** (`RAMAOrdem2Catalogo.DECISOES`,
abaixo). A tela marca a guiada como "experimental".

## Divergências — fonte, comportamento e teste

| Divergência | Fontes | O R.A.M.A. adota | Teste que fixa |
|---|---|---|---|
| Compartilhar: o texto pede Pesquisar (DT 10); a tabela-resumo diz Intuição; o Beta não tem Pesquisar | Alpha p. 23; Beta p. 15 | Vale o texto: Pesquisar no Alpha, Inspecionar (a mesma descrição, p. 9) no Beta; o Mestre pode trocar a perícia ao aprovar | `executar-ordem2`: "Compartilhar usa a perícia de pesquisa do perfil"; "Compartilhar: o aliado testa Pesquisar no Alpha"; "Compartilhar no Beta usa Inspecionar" |
| Bruxaria (lista) × Ocultismo (fichas impressas) | Beta p. 9; fichas Beta | Uma chave (`ocultismo`), rótulo pela ambientação; o preset guarda o rótulo impresso | "ocultismo é UMA chave"; "rótulo Bruxaria na Vigília" |
| Metalurgia (lista) × Ofício / Ofício (Metalurgia) (fichas) | Beta p. 9; fichas Beta | Metalurgia, com Ofício como alias; a especialização escrita fica | "Ofício é alias de Metalurgia"; "Ofício (Metalurgia) d8 preservado" |
| Coluna de atributo-base impressa desalinhada (Sira e Sorcha: Intuição/Físico, Luta/Mente, Percepção/Emoção; Cavan: sete linhas) | Fichas Beta | O motor usa o atributo-base da lista (p. 9). O preset guarda o impresso; a prévia e a ficha mostram a diferença. O Mestre troca o atributo de um teste quando quiser | "atributo impresso divergente não muda o atributo-base" |
| Relações das fichas com rótulos livres (Confiança, Amizade, Neutro…) × graus Afinidade/Vínculo/Devoção | Beta pp. 24–25; fichas Beta | O grau não é deduzido do rótulo; só o Vínculo e a Afinidade de Cormac viram grau. Sem grau, invocar pede a escolha | "rótulo livre não vira grau"; "relação sem grau não é invocada" |
| Três Ímpetos: 3 espaços (Alan, Raven), 5 com +d10 e ação extra (Heitor), 5 que esvaziam no fim da cena (Beta) | Alpha p. 15; Ato II; fichas Beta | Cada ficha usa a sua; Executor novo do Alpha recebe a de 3 espaços (inferência) | "as três versões de Ímpeto" (grupo Fichas prontas e Habilidades) |
| Prontidão: Alpha (Val) = rodada antecipada por 3 PD; Beta = rolar de novo por 2 PD (Antecipação Tática = rodada por 2 PD) | Ato II; fichas Beta | Cada ficha usa a sua | "Val 18/32 com a Prontidão Alpha"; "Val: Prontidão Alpha no início do conflito" |
| Foco Mental de Alan (2 PD/+d4) × de Amanda (4 PD/+d8) | Alpha p. 15; Ato II | Parâmetros por ficha | "Foco Mental de Alan 2 PD/+d4 e de Amanda 4 PD/+d8" |
| "Teste de morte" (moribundo) × "teste de lesão" | Beta pp. 21–22 | O mesmo teste na máquina de estados de lesão | "testa no fim da rodada seguinte, DT 10 (o rótulo teste de morte é o de lesão)" |
| Não letal: "+1d6 no teste de morte" e "2d20 no ferimento grave" | Beta p. 23 | +d6 no teste de lesão e 2d20 (o maior) na tabela de lesões | "não letal anotado à parte; zero pela soma → +d6 e 2d20" |
| +1 por patamar no d20 de lesão/trauma; patamares não definidos | Beta pp. 22–23 | Bônus só com patamar informado (padrão +0) | "patamar não informado: +0"; "patamar informado (elite): +2" |
| Laceração Profunda "perde 2 PV" (permanente, acumula); Chaga da Alma "perde 2 PD" (até curar) | Beta pp. 22–23 | Inferência: máximos efetivos −2 | "falha: d20 na tabela → 10 Laceração Profunda (máx. PV −2)"; "duplicata de Laceração acumula" |
| "−1 em Percepção", "−2 em Vigor" num sistema de passos | Beta pp. 22–23 | Modificador numérico no total | "modificador numérico: −1 em Percepção (Sem Olho)" |
| Contador de zero de PV/PD: "+3 por teste já realizado" (Alpha) × "na cena" (Beta) | Alpha p. 26; Beta pp. 21, 23 | Beta zera no fim da cena; Alpha mantém até o Mestre zerar | "no Alpha o contador NÃO zera no fim da cena"; "fim da cena … contadores de cena zeram" |
| A p. 12 diz que a ordem de combate virá depois; a p. 18 define; citam "fase tática" (p. 18) e "fase de suporte" (p. 24) | Beta pp. 12, 18, 24 | Três fases; tática e suporte = Fase Geral; ordem configurável | "três fases por padrão"; "a ordem das fases é configurável" |
| Caído: p. 21 (corpo a corpo +1 passo, distância DT +3) × p. 24 ("ataques" +1 passo) | Beta pp. 21, 24 | Vale a p. 21 | "alvo caído: +1 passo corpo a corpo, DT +3 à distância" |
| Ajuda remete à "página 20" (do Alpha) | Beta p. 11 | Passos pela p. 12 do Beta | — |
| Escudo de Sorcha: "reduz a sua rolagem baixa do dano recebido" | Ficha de Sorcha | Inferência: o dano cai pela RB de Sorcha naquele teste | lógica em `golpe` (mesa.js) |
| Arsenal de Herborista sem quantidade | Ficha de Muirenn | Inferência: uma dose de cada, editável | — |
| Rodapé de Herança fala em "Diarmaid" | Ficha de Cormac | Só registrado | — |
| Alan: Cientista na ficha × arqueólogo na missão | Alpha pp. 15, 62 | Vale a ficha | "presets conferidos: Alan é Cientista" |

## Decisões de implementação (não são regras publicadas)

- **Quatro dados:** a soma sugerida é a dos três maiores; a pessoa pode
  escolher outros três (Alpha p. 20 e Beta p. 12 não dizem quais).
- **Sobreviventes:** crítico, RA e RB leem os dados de teste que sobraram
  depois do pavor; a escolha dos três afeta só a soma. O dado de pavor nunca
  entra no crítico. Sem dado sobrando: falha crítica (Beta p. 24, expresso).
- **Pavor:** controlar não desce abaixo de d4 (o efeito termina só com o
  resultado 1 ou pelo Mestre); abraçar converte o dado em bônus **só naquele
  teste** — o pavor continua nos seguintes. O Mestre ajusta o dado à mão.
- **Ímpeto** (+d4/+d10) entra antes da rolagem.
- **Prontidão fora de rodadas:** "uma vez por rodada" vale uma vez por teste.
  A Prontidão de um **aliado** só segura um teste quando quem rolou marcou
  "esperar reações" ou em combate (a fase espera o Mestre aplicar).
- **Passo sem alvo prescrito** (ajuda, Instinto de Sobrevivência, situação): a
  tela pergunta (padrão: o dado de perícia) e registra a escolha.
- **Armadura:** escolha de quem joga, uma por ocorrência, marcada ao aplicar o
  dano (preferência por participante no combate; NPC usa sempre).
- **Examinar não tem DT:** compara com as linhas do quadro; sem "falha", o
  Ímpeto não enche.
- **Perder 1 PD por Examinar sem novidade** é custo, não dano emocional externo
  (não dispara trauma).
- **Plano Estratégico:** os dados vão para uma reserva comum do grupo, gasta em
  quaisquer testes até o fim da cena.

## A ficha (`ficha.ordem2`, schema do bloco 1; ficha schema 35)

`versao`, `perfilRegras` (`alpha-contemporaneo` | `beta-vigilia`, fixo na
ficha), `ambientacao`, `modoCriacao` (`pronta` | `livre` | `guiada`),
`procedencia` (preset, nome, fonte, página, **versão dos dados**, data da cópia,
atributos impressos), `escolhas` (o que a guiada distribuiu e se PV/PD foram
editados), `perfil`, `ocupacao`, `nivel` (1–10), `patamar`, narrativa (`idade`,
`resumo`, `historia`, `aparencia`), `base` (**dados-base**: atributos e
perícias com especialização, rótulo e atributo impressos), `recursos` (PV e PD
máximo/atual, não letal anotado à parte, armadura gasta), `habilidades` (ref do
catálogo, parâmetros da ficha e estado: espaços, marcadores, reserva,
indisponível), `itens`, `relacoes` (rótulo, grau, ficha ligada, missão em que
foi usada), `efeitos` (**separados da base**, com expiração: teste, rodada,
cena, missão, permanente), `estado` (condições, lesões, traumas, pavor,
contadores, pendentes, reservas, ação extra, perda de ação, usos, missão
local), `historico` (consequências graves, com correções do Mestre marcadas),
`local` (a mesa local de quem joga sem campanha) e `operacoes`.

Nada é recalculado por fórmula: PV e PD de uma ficha pronta são os impressos.
Quando os dados de um playtest mudarem (`VERSAO_DADOS`), a ficha copiada **não**
é atualizada — a tela só avisa.

## A mesa (`CAMPANHA_ORDEM2`)

Uma linha por campanha (`campanhaId`, `atualizadoEm`, `rev`, `opsJson`,
`dadosJson`). `dadosJson`: perfil e ambientação da campanha, missão e cena,
combate (participantes, NPCs com bloco próprio, ordem das fases, fase, etapa,
declarações, ações por rodada, antecipados, miras, fintas, quem lutou com
quem), investigação (pontos com descrição pública, pistas por perícia/limiar,
contexto e nota privada; descobertas por personagem; travas; solicitações),
pedidos de teste, ajudas, testes (com as escolhas pós-rolagem), reserva do
grupo, rolagens e registros (público e privado).

PV, PD e o estado de cada personagem moram na **ficha**: o que a mesa muda numa
ficha leva o `opId` para dentro do bloco (`operacoes`). Repetir a operação
(clique duplo, reconexão, outra aba) não cobra custo nem aplica dano de novo.
Configurações (`configurar`, pontos de interesse, ordem das fases) levam `rev`.

O perfil de regras é fixo na campanha e em cada ficha; uma ficha de outro
perfil recebe um aviso, nunca é convertida. Trocar o sistema da campanha não
apaga a linha: voltar a Ordem II devolve tudo como estava.

## Cobertura

| Regra (página) | No R.A.M.A. |
|---|---|
| Ficha (Alpha pp. 14–16; Beta pp. 6–8) | Topo: retrato, nome, perfil · ocupação/vocação · nível e a variante; faixa de recursos (atributos, PV, PD, armadura, pavor, condições) e, no celular, a mini-faixa fixa no rodapé |
| Perícias (Alpha p. 17; Beta p. 9) | Uma linha por perícia: dado, atributo-base e o botão de teste; Aptidão com especializações; rótulos impressos e divergências com ⓘ |
| Testes (Alpha pp. 18–20; Beta pp. 10–12) | Simples, oposto, estendido (pontuação = RA ou duas maiores no crítico do Beta) e minijogos; faces, soma, RA/RB, anulados, fora da soma, passos e fontes escritos |
| Críticos e falha crítica | Sucesso automático; investigação: informação adicional (Alpha); falha crítica com a tabela d8 a cargo do Mestre |
| Ajuda e Mentoria | Ação do ajudante; passos pela perícia; Mentoria testa DT 7 e oferece a troca do dado; relação dá +dX na ajuda |
| Análise, Ímpeto, Prontidão, Avaliação, Foco Mental, Olhar Infalível, Sorrateiro, Linha de Tiro, Estoico, Para Bellum, Técnica Medicinal, Varredura Ampla, Esquiva, Espectro, Arsenal, Curandeiro, Guardiã, Instinto de Sobrevivência, Plano Estratégico, Leitura de Combate, Segredo do Aço, Ímpeto Fervilhante, Amor pela Descoberta, Incansável, Antecipação Tática | Automatizadas com janela (antes/depois/ação/reação/início), custo, limite e expiração; Herança é narrativa |
| Investigação (Alpha pp. 21–23; Beta pp. 13–15) | Pontos com descrição pública, pistas por perícia/limiar e nota privada; passiva pela face nominal; Examinar (−1 PD sem novidade); Observar (Beta); Interagir no ramo certo de cada perfil; Recapitular e Compartilhar com aprovação, DT 10 e trava |
| Desafios de acesso (Alpha pp. 24–25; Beta pp. 16–17) | Equilíbrio na ficha; tentativas de Destrancar pelo Crime; Arrombar, Alcançar, Sustentar e Hack como consulta e teste |
| Combate Beta (pp. 18–21) | Fases (configuráveis), uma ação por rodada, ações livres, preparar; simultaneidade por fase; ataque mútuo oposto; manobras; alcance, cobertura, ocultação, caído, disparo em corpo a corpo, vantagem tática, finta, mira; dano RA + arma |
| Conflito simplificado (Alpha p. 26) | Oposto de Luta, RA/RB, esquiva +d6, agressores extras DT 7; zero de PV/PD pelos testes da p. 26 |
| Dano, armadura, lesões, traumas (Beta pp. 21–24) | Físico/emocional, não letal anotado, armadura −10 por ocorrência sem recuperar, máquina de lesão (moribundo, morte lenta, duplicatas, Laceração), traumas (externo × gasto voluntário), fim de cena, histórico e correção do Mestre |
| Pavor (Beta p. 24) | d6 separado, anula menores, 1 encerra, reaplicar +1 passo, controlar e abraçar |
| Relações (Beta pp. 24–25) | Graus, uma invocação por relação por missão (nova missão renova), +dX no teste ou na ajuda, motivar 2d4/2d6 PD (ficha ligada), ação extra na Devoção |
| Paranormal | Só consulta (etapa 3): nenhum botão de conjurar |

## Validação feita

- `testes/executar-ordem2.js` — o motor e a mesa com dados combinados (166
  verificações): presets conferidos (Rhiona 22/12 e Martelo RA+3; Val 18/32 com
  a Prontidão Alpha; Executores Alan, Heitor e Muirenn), 6/6 crítico com DT 30,
  1/1 falha crítica, RA/RB 6/3, quatro dados com três somados, pavor [7,2] vs 4
  e [3,1] vs 5, empate de ataque, simultaneidade, zero de PV/PD nos dois
  perfis, armadura, resgate de uso por missão.
- `testes/ordem2-backend.js` (em `executar-backend.js`) — uma sessão curta pelo
  servidor simulado: campanha, rev, vista sem soluções, investigação com custo
  de PD, combate com dano gravado na ficha, recarga, repetição do mesmo `opId`
  sem duplicar, papéis e troca de sistema.
- `testes/casos.js` — a ficha no núcleo, exportar/importar, o cartão da mesa.

## Publicar

Site: `js/ordem2/`, `css/ordem2.css`, `css/modern20/ordem2.css`,
`assets/sistemas/ordem2-capa*.{png,webp}` e as páginas `personagens/`, `ficha/`,
`campanha/`, `catalogo/`, mais os arquivos de núcleo alterados (ver o
changelog). Servidor: crie o arquivo **Ordem2** com `backend/Ordem2.gs`, troque
`Sistemas.gs`, `Dados.gs` e `Campanhas.gs`, rode **`setupRama()`** (cria
`CAMPANHA_ORDEM2`) e crie uma versão nova da implantação.

## Etapa 2 — os procedimentos de cena (v9.1)

> Até 27/12/2026 esta etapa trazia também três missões prontas (uma do Alpha, duas do Beta), num arquivo à parte do Apps Script. Elas saíram: ficaram as regras e as ferramentas, que o Mestre usa com o conteúdo dele. O que aconteceu com as mesas antigas está em "Campanhas que usavam as missões prontas".

O Mestre decide narrativa e revelações; o site resolve contadores, testes e efeitos.

### Fontes das regras

| Lote | Páginas | O que virou |
|---|---|---|
| Alpha: investigação e acesso | pp. 21–25 | quadro (pontos, perícias, limiares, Examinar, Interagir, Recapitular, Compartilhar), destrancar, arrombar, hack técnico e social, alcançar, sustentar |
| Alpha: ferramentas da Ordo Realitas | pp. 65–70, 74–76 | `FERRAMENTAS` (cargas, modo de uso), laboratório, rádio, laser, EMF, compêndio |
| Alpha: sobrecarga | p. 77 | a tabela por rodada |
| Beta: investigação e acesso | pp. 13–17 | Investigar/Observar/Examinar, equilíbrio (2d10 + d4), alcançar e sustentar |
| Beta: criaturas | pp. 33, 43, 71 | Afogado, Aughisk, Cria da Floresta |
| Gamma | pp. 50–87 | o que substituiu os anteriores (ver "Playtest Gamma") |

### Onde mora

| Arquivo | O quê |
|---|---|
| `js/ordem2/ameacas.js` | `RAMAOrdem2Ameacas`: as quatro fichas nativas, `normalizar`, `linha`, `paraNpc` (uma ocorrência com PV e ações próprios). É também o bloco `ordem2` de uma criatura de Homebrew |
| `js/ordem2/procedimentos.js` | `RAMAOrdem2Proc`: operações e ganchos (quadro, desafios, ferramentas, tabelas por rodada, efeitos, encontros, perseguição, esconderijo) e a vista do jogador. Mesma porta: `RAMAOrdem2Mesa.aplicar` |
| `js/ordem2/telas/o2-procedimentos.js` | as telas do Mestre (Cena, Quadro, Desafios, Encontro) e de quem joga, na mesa e na ficha |
| `backend/Ordem2.gs` | a cópia do motor, as rotas e as conferências dos documentos |
| `testes/executar-ordem2-procedimentos.js` | os testes desta etapa |

### O que o motor faz

- **Quadro**: ponto oculto ou anunciado; descrição básica para todos; pistas por perícia e DT; Examinar sem novidade custa 1 PD (Alpha p. 22; Beta p. 14); Recapitular e Compartilhar com DT 10 e trava na cena (Alpha pp. 22–23; Beta p. 15). A mesma pista não rende duas vezes.
- **Destrancar**: senha secreta, resposta posição a posição (diz onde está a senha: 3-5-2 × 4-5-1 → baixo, exato, alto), tentativas por rodada pelo Crime, máximo da fechadura (Alpha p. 24; Beta p. 16). **Arrombar**: 1 PV por tentativa, soma a RA até a PA. **Senha de teclado**: três erros bloqueiam duas rodadas.
- **Hack técnico** e **hack social** (Alpha p. 25). **Alcançar**, **Sustentar** e **Equilíbrio** (Alpha p. 25; Beta p. 17).
- **Ferramentas**: UV 3 cargas, pó 5; termômetro ilimitado; laser; rádio (Tecnologia tira 0/2/3/todos os falsos); laboratório (Alpha pp. 74–76). O que cada uma mostra é escrito pelo Mestre no ponto. Compêndio: quem carrega e quem ele permite.
- **Sobrecarga**: 0, 0, 1, 1, 1d4, 1d4, 1d6, 1d6, 2d4 da 9ª rodada em diante; cada um rola o seu, no fim da rodada (Alpha p. 77). Também por ambiente (Gamma p. 74).
- **Perseguição e furtividade**: as regras gerais do Gamma, montadas pelo Mestre.
- **Criaturas**: afogar (Beta p. 33), presença aterradora e tributo mortal (p. 43), com PV e ações próprios em cada ocorrência.

### Decisões de implementação (não são regras)

As de `DECISOES` no catálogo: efeitos em grupo rolam direto no servidor; Sustentar testa sozinho ao encerrar a rodada; encerrar a rodada leva o número dela (nada aplica duas vezes); hack social sem DT impressa usa 7 e o Mestre pode aceitar a resposta à mão; novas rolagens do laboratório em qualquer dado já rolado.

### Campanhas que usavam as missões prontas

- Ao ler a mesa, o que era da missão sai: referência ao pacote, pontos, pistas, tabelas, encontro, perseguição e esconderijo dela.
- Ficam: personagens, combate em andamento, registro, descobertas já feitas (só o texto, na ficha de quem achou), pontos e desafios criados pelo Mestre, efeitos e encontros preparados, configuração.
- Um ponto da missão que o Mestre tinha editado fica como dele.
- Nada é gravado só por abrir. A primeira operação grava já limpo, e normalizar de novo não muda nada.
- Uma página antiga que peça uma operação retirada (`carregarCena`, `descarregarCena`, `flag`, `anexo`, `item`…) recebe recusa e nada muda.

## Etapa 3 — evolução e paranormal (v9.2)

Dois módulos **opcionais**, com o selo "Experimental — regra do R.A.M.A.".
Nenhuma das propostas abaixo é chamada de regra publicada; nada vem de Ordem I
(catálogo, círculos, afinidade, custos, NEX).

### Fontes desta etapa

- Alpha pp. 14–16 e Beta pp. 6–8: nível, patamar, aquisição de habilidades.
- Beta p. 2: o sistema paranormal é anunciado (rituais, poderes, objetos
  amaldiçoados) e **não** está nos playtests.
- Beta pp. 60–71: a gruta (runas, chama) — procedimento de aventura, não modo
  geral de conjurar.

### Onde mora (v9.2)

| Parte | Arquivo |
|---|---|
| Evolução (motor) | `js/ordem2/evolucao.js` → `RAMAOrdem2Evolucao` |
| Paranormal (motor) | `js/ordem2/paranormal.js` → `RAMAOrdem2Paranormal` |
| Telas (ficha e Mestre) | `js/ordem2/telas/o2-paranormal.js` → `RAMAOrdem2ParanormalTela`, `RAMASecaoOrdem2Paranormal` |
| Ficha no estilo do livro | `js/ordem2/telas/ficha-o2.js`, `css/ordem2.css`, `css/modern20/ordem2.css` |
| Servidor | os dois motores copiados em `backend/Ordem2.gs` (8 arquivos) |

### A ficha no estilo do livro

A organização das fichas de Val (Alpha) e Rhiona (Beta): nome grande; a
etiqueta do perfil · ocupação/vocação · a caixa de NÍVEL; PV e PD em
quadradinhos (o número escrito ao lado); a aba **Ficha** (antes "Perícias") com
ATRIBUTOS e PERÍCIAS ("NOME [d] + [d] ATRIBUTO", a linha inteira rola) à
esquerda, o retrato e "Nível e evolução" no centro, HABILIDADES (título em
etiqueta, números em destaque) à direita. Acento verde do tema
(`--cor-verde`); estado sempre escrito, nunca só cor. Celular: uma coluna
(retrato pequeno, atributos, perícias com o atributo abreviado, habilidades).
A aba **Paranormal** entra depois de Habilidades.

### Cobertura — confirmado, inferido, experimental

**Confirmado (o texto diz):**

| Regra | Fonte | Teste |
|---|---|---|
| Nível de 1 a 10 | Alpha p. 15; Beta p. 8 | etapa3 "Evolução · modo livre e por marcos" (subir do 10 recusado) |
| A ficha começa com as habilidades de perfil e ocupação/vocação; ganha outras ao subir ou treinar | Alpha p. 15; Beta p. 8 | etapa3 "O que o texto diz" (presets sem evolução inferida) |
| d20 só com influência paranormal | Alpha p. 16; Beta p. 8 | etapa3 (teto d12 na melhoria; d20 só de efeito que permite) |
| O sistema paranormal não está nos playtests | Beta p. 2 | etapa3 "Paranormal · desligado por padrão" |
| A gruta é um procedimento (runas → chama) | Beta pp. 60–71 | etapa3 "A gruta da etapa 2 continua jogável sem conjuração livre" |

**Inferido (lido nas entrelinhas, com o nome):** patamar é campo à parte do
nível (os textos não ligam um ao outro); NEX não aparece nos playtests, então
fica só como anotação; a classificação de um item no compêndio e o ritual de um
handout não provam custo nem modo geral de conjuração.

**Experimental (proposta do R.A.M.A., configurável):**

| Proposta | Padrão | Teste |
|---|---|---|
| Modo livre (o Mestre define o nível; registra sem ganhos) | ligado | etapa3 "Evolução · modo livre e por marcos" |
| Por marcos: o Mestre confirma um nível; quem joga escolhe UMA melhoria — +1 passo em atributo/perícia (até d12, sem d20), +2 PV máx., +2 PD máx. ou habilidade aprovada | desligado | idem; backend (opId repetido = um nível só) |
| Melhorias em registros separados dos valores impressos; máximo maior preserva os pontos atuais | — | etapa3 + navegador (PD 12/12 → 12/14) |
| Desfazer só a operação, dependências primeiro; nunca devolve dano antigo | — | etapa3 "desfazer só a operação, com dependências" |
| Atualizar do preset só com prévia e confirmação, registros preservados | — | etapa3 |
| Módulo paranormal desligado por padrão | desligado | etapa3; backend |
| Teste Mente + Ocultismo/Bruxaria; DT/custo simples 7/1, intermediário 10/3, complexo 13/5 PD (campanha e ritual mudam) | — | etapa3 "prévia, custo único…" |
| Imediato consome a ação; elaborado com etapas, componentes e ordem, teste na execução final | — | etapa3 "elaborado"; navegador |
| Custo cobrado UMA vez na confirmação, também na falha; repetir o opId não cobra de novo | — | etapa3; backend (`opRit`) |
| Efeitos separados para sucesso, crítico, falha e falha crítica; sem efeito configurado vai para o Mestre | — | etapa3 |
| Forçar: 2 PV por +1 passo, uma vez, recusado se não puder pagar; pavor ou componente como alternativa (nunca dois) | desligado | etapa3 "forçar" |
| Desligar bloqueia conjurações novas e preserva rituais, histórico e efeitos ativos | — | etapa3 "desligar sem perder dados" |
| Três classes: experimental (conjurável), procedimento de missão, consulta | — | etapa3 "procedimento ≠ conjuração" |

### Casos de validação

- `testes/executar-ordem2-etapa3.js` — 78 verificações: subir e desfazer;
  exportar/importar com evolução e ritual (ids novos); desligar sem perder
  dados; conjurar com sucesso, falha e crítico; interromper o elaborado por
  dano; forçar; a gruta sem conjuração livre; sessões Alpha (investigação +
  ferramenta) e Beta (pavor, relação, lesão, encontro em fases), cada uma com o
  módulo desligado e ligado; o resumo que a mesa do Mestre vê.
- `testes/ordem2-backend.js` (dentro de `executar-backend.js`) — marcos com o
  mesmo opId repetido (um nível, +2 PD uma vez); jogador não desfaz; outro
  jogador não conjura; conjurar com o mesmo opId cobra uma vez; a biblioteca não
  vai para o jogador; desligado bloqueia e preserva.
- No navegador (servidor local, contas sintéticas): ficha local com "por
  marcos", subir, escolher, desfazer; ritual criado, ensinado e conjurado; na
  campanha, o Mestre configurou os dois módulos, criou um ritual elaborado,
  ensinou, confirmou a subida; a jogadora escolheu +2 PD, fez as duas etapas e a
  execução final (3 PD uma vez) e o Mestre encerrou o efeito ativo. Legacy e
  Modern20; celular 375 px sem rolagem lateral; console limpo.

### Lacunas das fontes

Não há tabela de evolução, valores de patamar, custos de ritual, círculos,
lista de rituais nem regras de objetos amaldiçoados nos playtests. Tudo isso
fica no módulo experimental, configurável e com o selo — ou com o Mestre.

### Publicar a v9.2

Servidor: troque **Ordem2.gs** e crie uma versão nova da implantação.
**`setupRama()` não é necessário.** Site:
`js/ordem2/evolucao.js`, `js/ordem2/paranormal.js`, `js/ordem2/regras.js`,
`js/ordem2/telas/o2-paranormal.js` (novo), `js/ordem2/telas/ficha-o2.js`,
`js/ordem2/telas/campanha-o2.js`, `js/sistemas.js`, `css/ordem2.css`,
`css/modern20/ordem2.css`, `js/versao.js` e as páginas `ficha/`, `campanha/`,
`personagens/`, `catalogo/`.

## v9.3 — criação em etapas e progressão do 1 ao 10

> A criação guiada foi trocada pela Criação rápida, e a progressão pela tabela do Gamma. O que segue é o registro da v9.3.

### Criação: só o que se decide agora (`js/ordem2/telas/o2-criar.js`)

Primeira tela "Como você quer criar?", com três opções visíveis e nenhuma
escolhida (a guiada em destaque, com o selo Experimental). Etapas:

| Modo | Etapas |
|---|---|
| Criação guiada | Identidade → Atributos → Perícias → Habilidades e recursos → Revisão |
| Ficha pronta | Escolher ficha → Revisão |
| Ficha livre | Identidade → Dados e recursos → Revisão |

- "Passo X de Y", a sequência das etapas no desktop (▶ atual, ✓ feita, "(a
  seguir)") e só a contagem no celular; Voltar/Continuar no rodapé;
  Criar/Copiar só na revisão, que tem "Editar" por seção e "Voltar à revisão".
- Um rascunho por modo enquanto o assistente está aberto; trocar a versão diz o
  que depende dela (perícias de outra lista, ocupação, especialização) e só
  limpa com confirmação — nome, perfil, atributos e recursos ficam.
- Campanha: a versão das regras dela é lida da mesa (`ler_ordem2`); havendo
  divergência, aviso com "Usar a versão da campanha" ou "Criar sem campanha".
  Ficha pronta nunca é convertida.
- Guiada: atributos com −/+ (d6, 2 passos, teto d10); perícias agrupadas pelo
  atributo-base, busca, "Ver só as melhoradas", contador preso, próximo dado e
  o motivo de não poder subir; Aptidão com especialização; habilidade de perfil
  em destaque, a de ocupação quando documentada ou "Definir depois"; 16 PV / 12
  PD como referência experimental editável. Passos sobrando: a revisão pede
  confirmação (o motor permite). Validação final: `conferirGuiada`/`deGuiada`.
- Pronta: filtro Alpha/Beta; cartão com nome, perfil, nível, PV e PD; a prévia
  abre só do escolhido (resumo primeiro; perícias, habilidades, equipamento,
  relações e procedência em detalhes). Nome digitado à mão não é sobrescrito ao
  trocar de ficha. `dePreset()` dá ids próprios à cópia.
- Livre: nível inicial 1–10 sem melhorias retroativas; dados e recursos diretos.
- Sair com alterações pergunta (continuar ou descartar). O envio bloqueia o
  clique duplo, mantém o rascunho se falhar e repete com o MESMO `operacaoId`
  enquanto nada mudou (o servidor devolve a ficha da primeira tentativa).

### Progressão: um caminho só (`js/ordem2/telas/o2-evolucao.js`)

**Progressão experimental do RAMA** — os playtests não trazem tabela.

- Entrada: ao lado do NÍVEL, "Ver progressão" ou a ação pendente ("Escolher
  melhoria para o nível 4"); aba **Evolução** na navegação (nível atual e
  próximo, estado, uma ação principal, a escolha, a trilha 1–10 em lista, o
  histórico, o modo e o NEX em detalhes). A edição direta do nível saiu de
  Identidade; o patamar continua à parte.
- Por marcos (2 a 10): uma melhoria à escolha em cada subida — +1 passo num
  atributo, +1 passo numa perícia, +PV/+PD máximos (padrão +2) ou uma
  habilidade aprovada. Teto do valor permanente (padrão d12), sem d20; máximo
  maior mantém os atuais; prévia específica ("Mente d8 → d10", "PV máx. 16 →
  18; PV atuais continuam 9"); indisponível com o motivo na opção.
- Patamar sugerido para a mesa (1–3 Iniciante, 4–6 Veterano, 7–9 Elite, 10
  Lenda) só em detalhes: nunca aplicado; vale o registrado na ficha.
- Campanha: o Mestre libera o marco na mesa; quem joga escolhe; habilidade
  proposta mostra "Aguardando aprovação"; recusa volta à escolha sem perder o
  marco; cancelar não concede nada. Ficha avulsa: o dono escolhe o modo ("por
  marcos" recomendado ali), sobe e escolhe, sem aprovação. Campanha carregando
  ou sem a mesa: sem controles locais. Leitor: o estado, sem controles.
- Histórico: data, origem, nível anterior/novo e antes/depois; desfazer só o
  último aplicável, com prévia; nunca devolve dano nem PD gastos.

**Servidor (regras conferidas, não confiadas ao navegador):**

- `subirNivel` exige o modo "por marcos" da mesa (o atalho `local` vindo do
  navegador acabou; a ficha avulsa liga o modo na mesa local) e aceita
  `nivelAntes` para recusar tela desatualizada.
- `escolherMelhoria`, `aprovarHabilidade` e `cancelarSubida` aceitam
  `pendente` (o id do marco) e recusam marco trocado; com proposta aguardando,
  quem joga não escolhe outra por cima; habilidade personalizada exige nome e
  efeito.
- `definirNivel` e `desfazerEvolucao` recusam com marco pendente; mudar a
  configuração não mexe num marco (ele guarda a sua).
- `salvar_personagem` numa campanha de Ordem II mantém `nivel`, `evolucao` e
  as habilidades com `origemEvolucao` gravados (`preservarEvolucaoDeOrdem2`,
  Ordem2.gs, chamado por Codigo.gs). Aba antiga: a rev recusa (`conflito`).

### Validação v9.3

Automática:

- `testes/executar-ordem2-etapa4.js` (novo) — presets com os números de origem
  (Rhiona 22/12, os 14), guiada (orçamentos, tetos, devolução, Aptidão,
  versões), progressão do 1 ao 10 (pendência por id, nível manual e desfazer
  bloqueados com marco, configuração congelada, ferida com máximo maior,
  habilidade proposta/recusada/aprovada, teto permanente, exportar/importar no
  meio do marco, desfazer com dependência, nível 10), modo livre e ficha antiga.
- `testes/ordem2-backend.js` — aba antiga recusada; nível, evolução e
  habilidade "ganha" adulterados ignorados na gravação comum; marco antigo,
  nível manual e `local: true` recusados; cancelar sem ganho.

Na interface (servidor local, contas sintéticas): os três modos de ponta a
ponta (desktop Legacy; celular 375 px; Modern20), troca Alpha/Beta com
confirmação, divergência de campanha, teclado nos −/+, busca com foco
preservado, "Editar" e "Voltar à revisão", falha simulada no envio + clique
duplo + reenvio = uma ficha; na campanha com outra conta como Mestre: marco
liberado, escolha com prévia, habilidade proposta → aguardando → recusada →
escolha de novo, PV máx. com atuais preservados; leitor sem controles; ficha
avulsa: "por marcos" recomendado, subir, escolher, desfazer com prévia.

### Publicar a v9.3

Servidor: troque **Ordem2.gs** e **Codigo.gs** e crie uma versão nova da
implantação (a proteção da gravação comum mora nos dois). `setupRama()` não é
necessário. Site: `js/ordem2/evolucao.js`,
`js/ordem2/telas/` (`o2-criar.js`, o novo `o2-evolucao.js`, `o2-paranormal.js`,
`ficha-o2.js`, `campanha-o2.js`), `js/sistemas.js`, `css/ordem2.css`,
`css/modern20/ordem2.css`, `js/versao.js` e as páginas `ficha/` e `campanha/`.

## v9.4 — regras unificadas

> A precedência de hoje põe o Gamma na frente: ver “Playtest Gamma”, no começo.

Ordem II continua um sistema à parte (id `ordem2`), agora com **um único
conjunto de regras** (`K().REGRAS`: `ordem2-unificada`, versão 1, gravado na
ficha e na mesa como `regras`/`versaoRegras`). Alpha e Beta passam a ser
**Fonte** (procedência de presets, missões e textos) e as duas
**ambientações** (Contemporâneo, Contos da Vigília) só mudam sugestões —
ocupações, especializações, NPCs e materiais. Não é edição oficial.

### Precedência

1. Revisão geral mais recente (Contos da Vigília / Beta).
2. Recurso antigo ainda compatível, quando não há sucessor (Alpha: Máquinas,
   Tecnologia, ferramentas da Ordo Realitas, sobrecarga, hacking, laboratório,
   EMF, rádio, Compêndio).
3. Exceção explícita da habilidade ou da cena, só no seu escopo (ex.: a
   plataforma da gruta usa Atletismo 7/10; Afogados e gruta usam quatro fases).

Lacunas: valem as decisões experimentais já documentadas; adaptações novas
são decisões do R.A.M.A. (`K().DECISOES`).

### Matriz

| Parte | Regra unificada |
|---|---|
| Testes, pavor, relações | Cálculos do Beta (RA/RB, passos, pavor, relações, críticos, limites). Pontuações e dano: RA; no crítico, as duas maiores (Beta p. 11), para todos. Nada depende do playtest de origem da ficha. |
| Combate | Geral → Distância → Corpo a corpo (Beta p. 18), simultaneidade, manobras; armadura, não letal, lesão, trauma e contadores por cena para todos; gasto voluntário de PD ≠ dano emocional. O conflito simplificado do Alpha e o teste de Vigor/Disciplina a 0 PV/PD não iniciam ações novas (pendências antigas resolvem pela regra congelada). |
| Combate de missão | Quatro fases (Suporte → Distância → Corpo a corpo → Final) onde o encontro manda; ondas, perseguições e roteiros seguem a cena. |
| Investigação | Investigar entrega a passiva; Observar (outra perícia listada, passiva) ou Examinar (teste; sem novidade, −1 PD); Interagir é alternativa narrativa, sem passiva. Crítico examinando: **aviso ao Mestre** (solicitação "crítico"), sem descoberta fabricada. Recapitular: Intuição DT 10. **Compartilhar: Pesquisar DT 10** (o texto do Alpha p. 23 e do Beta p. 15; a tabela-resumo que diz Intuição fica registrada como divergência), o Mestre pode trocar ao aprovar. |
| Ferramentas e desafios | Todas as do Alpha e do Beta continuam; dados expressos numa cena (senha, DT, perícia, custo, dano, gatilho) mandam ali. Tabelas por rodada (sobrecarga, maldição) contam rodadas da **cena**: a rodada de combate avança o mesmo contador, sem aplicar duas vezes ao alternar. Quem causou dano também é registrado na rodada da cena. |
| Ocupações | "Ocupação" na tela; um catálogo com `ambientacoes` (sugestões), as outras pesquisáveis, entrada personalizada; ids preservados (Professor existe nas duas). |
| Perícias | Uma lista de 22: a do Alpha + Animais e Ofício do Beta, com atributo-base e escopo do Beta e exemplos contemporâneos. Aliases: Bruxaria → Ocultismo, Inspecionar → Pesquisar, Ofício/Metalurgia → `metalurgia` (rótulo "Ofício"; a especialização impressa fica). Metalurgia ≠ Máquinas ≠ Tecnologia. Aptidão: a união das especializações, ordenadas pela ambientação. |
| Habilidades de perfil | Ímpeto: barra de 5, +d4 por 1, passo ou ação extra em conflito por 3, esvazia no fim da cena. **Avaliação** (nome contemporâneo) com o efeito da Análise: ação → 2 marcadores (máx. 4), ajustes pós-rolagem, somem no fim da cena. Prontidão: 2 PD, 1×/rodada, rolar de novo um dado que não deu 1, com a flexibilidade de fase. Uma entrada funcional cada; o original fica na procedência. Antecipação Tática, Foco Mental, Mentoria e Varredura Ampla continuam à parte. |
| Varredura Ampla (adaptação de integração) | Duas perícias na passiva e, depois, ainda pode Examinar; não soma a Observar (máx. duas perícias na mesma ação); a mesma pista não sai duas vezes. |
| Progressão e paranormal | A aba Evolução, as configurações de mesa e os registros da v9.3 ficam; o catálogo de habilidades não filtra por playtest. O módulo paranormal normaliza a perícia do teste e as chaves dos efeitos (Bruxaria → Ocultismo). |

### Migração (repetível, nos dois lados)

`RAMAOrdem2.normalizar` (ficha) e `RAMAOrdem2Mesa.normalizar` (mesa) são a
migração: o mesmo código roda no navegador e no `Ordem2.gs`.

- Ficha sem `versaoRegras`: `perfilRegras` vira `migracao.de`; a ambientação
  fica (ou vem do perfil antigo); procedência ganha `origem` (alpha/beta) e
  `habilidadesOriginais` (texto anterior). Um aviso aparece **uma vez** na
  ficha ("Entendi" grava `migracao.visto`).
- Perícias: aliases normalizados; uma ficha com Pesquisar **e** Inspecionar
  mostra uma perícia, com as duas `origens` (cada uma com o dado impresso e os
  próprios ganhos de evolução); vale o melhor caminho, **sem somar**; um ganho
  novo vai para o caminho maior e o estorno sai dele. As perícias que faltam
  entram em d4 com id fixo (`o2p-<chave>`), sem reabrir a criação.
- Itens e efeitos: chaves por alias; dois aliases do mesmo bônus contam uma vez.
- Habilidades de perfil antigas (`impeto_alpha3/alpha5/beta`, `analise_beta`,
  `avaliacao_alpha`, `prontidao_alpha/beta`) viram as unificadas com o mesmo id
  de instância; nome e texto personalizados ficam; `origemEvolucao` e usos
  ficam; dados guardados pela Avaliação antiga expiram (sem saldo nem PD de
  volta); barras compatíveis não passam do novo limite. Personalizada com o
  mesmo nome continua personalizada. Antecipação Tática não é concedida a quem
  tinha a Prontidão antiga.
- Mesa sem `versaoRegras`: `perfil` vira `migracao.de`, a ambientação fica;
  testes aguardando escolhas e declarações já feitas seguem a montagem
  congelada; o Mestre vê o aviso com as pendências ("Entendi" grava
  `migracao.visto` por `configurar`).
- Servidor: `salvar_personagem` passa toda ficha de Ordem II por
  `RAMAOrdem2.normalizar` (a migração é gravada no fluxo normal; uma aba antiga
  que mande `perfilRegras` não reintroduz o esquema). `configurar` com `perfil`
  não muda regra; `conflitoAlpha` é recusado mesmo chamado direto. Pacotes de
  missão: o campo `perfil` das cenas virou só fonte; pistas e desafios com
  "inspecionar"/"bruxaria" funcionam pelos aliases (nada a republicar).

### Validação v9.4

Automática: `testes/executar-ordem2-unificada.js` (novo, 49) — mesma rolagem
para Alan/Muirenn e Val/Rhiona em qualquer ambientação; Prontidão em Val e
Rowan; Avaliação em Amanda e Rhiona; Ímpeto num Executor antigo; Varredura,
Antecipação Tática e personalizadas; Rhiona 22/12 e Val 18/32; ficha antiga
com Inspecionar + Pesquisar, Ofício, item com alias, marco pendente e ritual,
migrada e normalizada duas vezes, desfazer o ganho migrado, exportar/importar;
Tecnologia, lesão e combate em três fases; investigação com privacidade;
sobrecarga exploração → combate → exploração sem dobrar; mesa antiga no meio
de uma fase (nada rolado, cobrado ou ferido). As suítes antigas tiveram os
resultados esperados das regras que mudaram atualizados
(`executar-ordem2.js`, etapa 4, backend); a
leitura de dados legados continua testada.

Na interface (servidor local, contas sintéticas): assistente sem "Versão das
regras", com ocupações agrupadas;
prévia de Val com a Prontidão atual e a original na procedência; ficha gravada
no formato da v9.3 aberta, com o aviso uma vez e a migração gravada ao
confirmar; mesa sem "Perfil de regras" nem conflito simplificado; Val (Alpha)
investigando numa campanha de Contos da Vigília pelo fluxo único.

### Publicar a v9.4

Servidor: troque **Ordem2.gs** e **Codigo.gs** e crie uma versão nova da
implantação. **`setupRama()` não é necessário.**
**Nenhum passo manual antes de abrir uma campanha existente**: a migração
acontece ao ler e é gravada na próxima escrita normal (o Mestre vê o aviso
uma vez). Site: `js/ordem2/` (catalogo, regras, motor, mesa, procedimentos,
evolucao, paranormal e `telas/`), `js/paginas/catalogo.js`,
`js/campanha-painel.js`, `js/importar.js`, `js/versao.js` e as páginas que já
carregam Ordem II.
