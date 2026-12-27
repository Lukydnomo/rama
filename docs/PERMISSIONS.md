# Permissões

Quem alcança o quê, e onde isso é decidido.

## Hora de Aventura (Mesa de Ooo) — entrega em desenvolvimento

| ação | mestre | jogadora | espectador | de fora |
|---|---|---|---|---|
| `ler_hda` | o estado inteiro, as notas privadas e todas as fichas vinculadas | a vista: sem notas privadas, sem participantes ocultos, sem o bloco dos personagens do mestre (só a saúde e os estados que ele revelou); só as fichas que controla | `sem_permissao` | `nao_encontrado` |
| tempo, combate, iniciativa, participantes, áreas, dano, cura, estados, PH do mestre, XP, notas, regras da mesa, competições (abrir, ajustar, registrar à mão, encerrar, cancelar) | sim | `sem_permissao` | `sem_permissao` | `nao_encontrado` |
| teste (inclusive o da competição), reação (e repeti-la com PH), ajuda, ação gratuita (contra-ataque, investida), PH, forma, tamanho, fim do turno | por qualquer participante | só pelos que controla | `sem_permissao` | `nao_encontrado` |
| mover um participante | sim | o que controla | `sem_permissao` | `nao_encontrado` |

- Decidido no servidor (`acaoHdaOperar` e `RAMAHdAMesa.aplicar`), nunca na tela. Agir pela
  ficha de outra pessoa é recusado (`dados_invalidos`).
- O que a mesa muda numa ficha (dano, estados, PH, XP) passa pelo diário, com `opId`.
- A vista da jogadora também tira `dono` e `autor`, as decisões e a reserva detalhada dos
  personagens que ela não controla (a reserva chega só com dados e limiar), os alvos ocultos (e
  os dados da reação deles) e as rolagens ocultas do mestre no histórico.
- Se a leitura da mesa falha, a tela não vira mesa local: ninguém age como mestre e nenhuma
  operação sai até a leitura voltar.
- Homebrew: as cópias que entram pela mesa são normalizadas de novo no servidor; nenhum texto
  vira código.

## Console administrativo — entrega em desenvolvimento

| ação | conta autorizada, com elevação | conta autorizada, sem elevação | outra conta (inclusive mestre) |
|---|---|---|---|
| saber se administra, entrar, bloquear | sim | sim | `sem_permissao` |
| consultas, sugestões, preparar, executar, rotinas | sim | `admin_bloqueado` | `sem_permissao` |

- A conta vem de uma propriedade do script, pelo identificador. Ninguém vira administrador
  pelo site. Sem configuração, ninguém administra.
- A elevação é presa à sessão que a pediu: 15 min parada, 1 h no total. Sair, perder a sessão,
  ter a conta bloqueada ou trocar a senha administrativa a derruba. A sessão é lida da
  planilha, não do cache.
- Administrar não abre fichas: o suporte vê nome, dono, revisão e integridade, nunca o conteúdo.
- A conta administrativa não pode ser bloqueada nem excluída pelo console. A auditoria não tem comando que a mude.
- `/conta excluir` não dá acesso a nada: antes de confirmar aparecem só quantidades e os nomes das campanhas que acabam para
  outras pessoas, nunca o conteúdo. Pede o login digitado, e pede outra vez se o que sai ou quem é afetado mudou no meio. O que é de outras contas não muda, menos o vínculo das fichas
  com uma campanha que acabou ([DATABASE](DATABASE.md#o-que-conta-excluir-tira-e-o-que-fica)).

Decidido em `soAdmin` (Admin.gs).

## Regras da mesa sobre valores calculados (Ordem I) — entrega em desenvolvimento

| ação | mestre | jogador | quem abre uma ficha compartilhada | outra conta |
|---|---|---|---|---|
| criar, mudar, reordenar, desativar ou remover regra da campanha | sim | `sem_permissao` | `sem_permissao` / `nao_encontrado` | idem |
| ver as regras e o histórico | sim | sim | não (só as operações, junto da ficha) | não |
| operações e modalidade da própria ficha | quem edita a ficha | quem edita a ficha | se for editor | não |

- Conferido no servidor (`acaoSalvarCampanha` → `exigirMestre`), mesmo com o
  pedido mandado direto. O jogador vê as regras na aba Mesa e, na ficha, de
  onde vem cada operação ("Da campanha", só leitura).
- Importar ou copiar uma ficha não dá vínculo nem permissão na campanha: as
  regras vão como operações da própria ficha; o vínculo segue a regra de
  sempre (só quem é da mesa).

## Avanço dos tutoriais — entrega em desenvolvimento

Cada conta lê e grava só o próprio avanço; a conta vem da sessão, nunca do
pedido. O exercício guardado não é um personagem: não tem dono, campanha nem
compartilhamento, e abre sempre como demonstração.

## Pacotes de Homebrew — v9.6

| ação | dono | com o código | conta autenticada (pacote público) | conta autenticada (pacote privado, sem código) |
|---|---|---|---|---|
| ver na galeria / contar | Meus pacotes | não | sim | não |
| ler metadados, lista e detalhes, capa | sim | sim | sim (pelo id) | `nao_encontrado` |
| importar | sim | sim | sim | `nao_encontrado` |
| editar, capa, visibilidade, código, excluir | sim | não | não | não |

O código é conferido no servidor a cada leitura e importação (hash +
pepper). Gerar outro invalida o anterior, e revogar ou tornar privado
também. Um pacote `montando` não abre para ninguém além do dono. Decidido em
`pacoteAlcancavel` (HomebrewPacotes.gs); a tela só esconde.

## Ramificação (planos de evolução de Ordem) — v9.5

| ação | dono | Mestre da campanha | Editor / Leitor | de fora |
|---|---|---|---|---|
| ler os planos (`ler_planos_evolucao`) | sim | não (`sem_permissao`) | não (`sem_permissao`) | `nao_encontrado` |
| salvar os planos (`salvar_planos_evolucao`) | sim | não | não | não |
| ver o painel e o planejador | sim | não aparece | não aparece | — |
| aplicação automática na ficha | só no navegador do dono | a mudança de NEX/PP dele fica; o plano age na próxima abertura do dono | — | — |

Decidido no servidor (`personagemAcessivel` com `exigeDono`). A tela só
esconde.

## Vampiro — v5.0

| ação | Narrador | jogador | espectador / de fora |
|---|---|---|---|
| ver a crônica inteira (`ler_vampiro`) | sim | não — recebe a vista dos jogadores | não |
| gravar a crônica (`salvar_vampiro`) | sim | não (`sem_permissao`) | não |
| momentos nas fichas, XP, Máculas, dano, Pilar, Diablerie (`vampiro_operar`) | sim | não (`sem_permissao`) | não |
| beber de outro vampiro, Direto da Fonte | sim | só se puder editar as duas fichas | não |

- A vista dos jogadores é calculada no servidor: o que o Narrador esconde não é
  enviado, não fica só "escondido na tela". Uma relação visível com um PN oculto
  também não vai (não revela que ele existe).
- Uma ação contra outro personagem (beber dele, Direto da Fonte, Diablerie) não
  dá acesso à ficha dele: o servidor aplica o efeito e devolve só os eventos.
- Convicções, Pilares, Laços e notas não entram no resumo do painel; trilhas,
  Fome e Humanidade seguem "Esconder status dos jogadores".
- A própria ficha continua de quem a edita (dono e Editor), como nos outros
  sistemas; a XP e as Máculas numa crônica são oferecidas na tela só ao
  Narrador (ver as limitações em [VAMPIRO.md](VAMPIRO.md)).

## O sistema da campanha — v4.0

| ação | mestre | jogador | espectador / de fora |
|---|---|---|---|
| escolher o sistema ao criar (`criar_campanha`) | quem cria | — | — |
| trocar o sistema (`salvar_campanha { sistema }`) | sim | não (`sem_permissao`) | não (`nao_encontrado`) |

- O sistema não é permissão: ele decide que ferramentas a campanha tem. Uma
  ferramenta de outro sistema responde `outro_sistema` a TODOS — mestre
  incluído —, depois das conferências de sempre (membro, mestre). O estado dela
  não é lido nem gravado.
- Trocar o sistema não muda o acesso de ninguém a ficha nenhuma: a ficha
  continua do dono, com o mesmo compartilhamento e o mesmo vínculo.

## Oblívio — v3.0

| ação | Testemunha (mestre) | jogador da campanha | espectador / de fora |
|---|---|---|---|
| ver a mesa inteira (`ler_oblivio`) | sim | não — recebe a vista dos jogadores | não |
| gravar a mesa: cenas, fileiras, Farol, encontro, Buraco (`salvar_oblivio`) | sim | não (`sem_permissao`) | não |
| avançar o tempo nas fichas (`momentos`) / aplicar Estresse (`estresse`) | sim | não | não |
| usar habilidade ou ação com alvo em outra Persona (`habilidade`, `acao`) | por qualquer Persona da campanha | só pela Persona que ele pode editar | não |
| atacar uma Ameaça da mesa (`ataqueAmeaca`) | idem | idem | não |
| escolher onde recebe um acerto registrado (`receberAtaque`) | idem | só da própria Persona; o valor é o da mesa | não |

- Uma habilidade num aliado **não** dá acesso de edição à ficha dele: o
  servidor carrega as duas fichas, aplica só o efeito da regra e grava. Quem
  usa precisa poder editar a Persona que age (`personagemAcessivel`, porta
  padrão); o alvo só precisa ser ficha de Oblívio da mesma campanha.
- O jogador nunca recebe a ficha das Ameaças, cartas não reveladas do Buraco,
  armadilhas armadas nem o registro privado da Testemunha.
- `ler_oblivio` dá a todo membro o id e o nome das Personas de Oblívio da
  campanha (o que o painel já mostra) e, para uma Persona na fileira, o bônus
  de Escudo Humano — fonte e valor, nunca a ficha de quem protege.

## Feedback — v2.50

| ação | quem está numa sessão | sem sessão |
|---|---|---|
| enviar feedback (`enviar_feedback`) | sim, dentro do freio da conta e do canal | não (`sem_token`) |
| ver ou trocar o webhook | ninguém pelo site — só a propriedade `RAMA_FEEDBACK_WEBHOOK`, no editor do Apps Script | — |
| pedir acesso (`solicitar_acesso`, v6.6) | sim | sim — só publica o pedido no canal; não cria conta nem sessão, dentro do freio por usuário pedido e do canal |

A identidade vem da sessão, nunca do pedido. O nome do agente só vai à mensagem
com `identificar: true`; id, login e token nunca vão. A ação não lê ficha,
campanha nem perfil, e não grava na planilha.

## Perigos complexos e Sincronia Conectiva — v2.48

| ação | mestre | jogador da campanha | espectador / de fora |
|---|---|---|---|
| ver o estado inteiro (`ler_perigos`) | sim | não — recebe a vista dele | não |
| ver um perigo | todos | só os que têm personagem dele, sem as linhas de registro de outros | não |
| ligar/desligar, criar, rolar, registrar ações e efeitos (`salvar_perigos`) | sim | não (`sem_permissao`) | não |
| gastar PE de outro / assumir dano dele (`sincronia_operar`) | pelas fichas dele | pela própria ficha, só com o consentimento gravado na ficha do outro | não |

- O perigo **nunca** aplica dano ou perda numa ficha: cada um aplica no próprio
  recurso, com confirmação.
- Sincronia: as duas fichas precisam ter marcado uma à outra na sincronia da
  cena e estar com a regra opcional Poderes de Transmissão ligada (v2.48.2);
  sair da sincronia ou desligar a regra revoga na hora. Ficha compartilhada (Editor) não dá
  essa porta. O servidor confere campanha, recurso e `opId`; SAN nunca.
- A confirmação do Sino de Transmissão e o veredito do Ufólogo são marcas da
  ficha feitas pelo mestre na tela (na campanha) — pesam só na progressão e no
  próprio PE da ficha, não abrem nenhuma outra ficha.

## Compartilhamento de fichas — v2.44

O dono dá a outra conta acesso à ficha **original**, como **Editor** ou **Leitor**.
É a terceira porta de `personagemAcessivel()` (`backend/Codigo.gs`), e a única
gravada fora da ficha: uma linha por ficha e conta em `PERSONAGENS_ACESSOS`, que só
`salvar_compartilhamentos` — do dono, conferido pela sessão — escreve.

| Ação | Dono | Editor | Leitor | Mestre da campanha |
|---|---|---|---|---|
| Consultar a original | ✓ | ✓ | ✓ | ✓ |
| Editar a original (conteúdo, foto, recursos) | ✓ | ✓ | · | ✓ |
| Copiar para a própria biblioteca | ✓ | ✓ | ✓ | · |
| Gerenciar o compartilhamento | ✓ | · | · | · |
| Excluir, duplicar, mover nas pastas, mudar a campanha | ✓ | · | · | · (campanha: só o dono) |
| Registrar rolagem, ajustar ou aplicar efeito pela mesa | ✓ | · | · | ✓ |
| Transferir propriedade | não existe fluxo | · | · | · |

- **O acesso efetivo é a soma das portas.** `acessoAoPersonagem()` devolve as
  capacidades (`ler`, `editar`, `copiar`, `gerenciar`, `dono`); tirar o
  compartilhamento de quem é mestre da campanha da ficha não tira o acesso de
  mestre — a janela do dono avisa isso.
- **O padrão é editar.** `personagemAcessivel()` sem opção exige `editar`; as leituras
  pedem `{ leitura: true }`, a cópia `{ copiar: true }`, o que é só do dono
  `{ exigeDono: true }` e o que fala em nome do personagem numa campanha
  `{ semCompartilhamento: true }` (dono ou mestre). O Leitor nunca passa por um
  caminho de gravação por esquecimento: ele recebe `sem_permissao`.
- **Revalidado em cada gravação**, dentro da trava. Uma permissão lida ao abrir a
  página não autoriza nada depois: o Editor rebaixado recebe `sem_permissao` na
  gravação seguinte, e quem perdeu o acesso, `nao_encontrado`.
- **Nada muda de dono.** `ownerId` fica; a foto continua da conta dona; a campanha da
  ficha só muda pela mão do dono (o Editor grava conteúdo, e a coluna fica).
- **A campanha não se abre.** Receber a ficha não põe ninguém na mesa, não libera
  documentos, notas, combates ou histórico, e não deixa registrar rolagem em nome
  do personagem (`registrar_rolagem`, `ajustar_personagem` e `efeito_personagem`
  pedem dono ou mestre).
- **Tema de dados:** a coleção que vale é a da conta **dona** (como para o mestre).
  Editar não concede recompensa; a cópia confere a coleção de quem copiou e volta
  ao dado padrão, com aviso, se a conta não tiver o tema.
- **A cópia** (`copiar_personagem`) lê a original no servidor — o pedido traz só o
  id —, é da conta que pediu, sem campanha, sem acessos e sem pasta (ou numa pasta
  da conta de destino). Duplicar a própria ficha continua igual: só o dono, na
  mesma campanha e pasta.
- **No navegador**, o Leitor abre a ficha sem salvador (nada grava), sem o modo
  Edição e com os campos só de leitura; qualquer controle que mude a ficha fora do
  modo Edição é desfeito com aviso. A página pergunta periodicamente
  (`acesso_personagem`) a revisão e o acesso: traz a versão nova, trava o salvador
  do Editor rebaixado (o rascunho fica na tela, sem ir para a original) e para tudo
  quando o acesso acaba.

## Criaturas — v2.28

- O catálogo oficial é público (arquivo do site) e somente leitura: ninguém o
  edita pela interface, e o servidor nunca o recebe como fonte de verdade.
- Homebrew: privada só para o dono; pública pode ser lida e copiada, nunca editada
  por outra conta. `listar_homebrew` com `resumo` aplica a mesma regra antes de ler
  o conteúdo, e `ler_homebrew` reconfere o acesso ao escolher.
- Combate: só o mestre altera (`atualizar_combate`, inclusive `criatura_instancia`).
  O jogador recebe nome, ordem e — só com "Mostrar vida das criaturas" — o par de
  vida; nunca `snapshot`, `instancia`, Enigma, ações ou PV escondido. O filtro é
  feito na resposta do servidor, não com CSS. `ler_imagem_do_turno` manda no máximo
  o id do retrato do catálogo, e o combate, o de quem está com a vez (`ativo.retrato`).
  O participante e a versão que o pedido informa não escolhem a imagem.
- Aliados continuam dentro da ficha do jogador, com as permissões da ficha.


### Aliados e módulos — v2.24

Aliados são conteúdo da ficha: dono e mestre autorizado podem abrir/salvar.
Outros jogadores e espectadores não ganham acesso aos aliados por verem o cartão
da campanha; listagens não incluem suas fichas/imagens. Ocultar módulos não altera acesso.

Importação usa criaturas próprias ou públicas, com autorização em `ler_homebrew`
e `ler_imagem_criatura`. A cópia independe de mudanças/exclusão do original.
Compartilhar a ficha com o mestre dá acesso à cópia, sem abrir o Homebrew privado original.

Rolagens usam o contexto do personagem e a autorização/visibilidade existentes
de `registrar_rolagem`. Modo edição reserva alterações estruturais na interface;
não substitui as verificações do servidor.

## A regra que vale para tudo

**A identidade vem da SESSÃO. As relações vêm do BANCO.**

Nada que o navegador afirme sobre si mesmo entra numa decisão de autorização.
Não existe `ehMestre` vindo do corpo da requisição, nem `role` que o cliente
escolhe, nem `ownerId` aceito de quem enviou. O servidor deriva o usuário do
token e consulta as relações na planilha.

Esconder um botão é conveniência visual. Recusar é no Apps Script.

---

## Os papéis

| Papel | Como se torna | O que alcança |
|---|---|---|
| **dono** | criou o personagem | tudo da própria ficha |
| **mestre** | criou a campanha, ou foi promovido a mestre nela | lê e edita as fichas **vinculadas àquela campanha**, vê todas as rolagens, administra documentos, notas e combates |
| **jogador** | foi convidado para a campanha | entra na campanha, vê o que foi liberado, edita a própria ficha e os recursos dos próprios personagens na mesa; vê os recursos dos outros, se o mestre não os esconder |
| **espectador** | a campanha é pública e ele não é membro | vê que a campanha existe, e o que for efetivamente público |
| **de fora** | nada disso | a campanha privada não existe para ele |

Ser mestre da Campanha A não dá nada na Campanha B. O papel é sempre por
campanha.

---

## O que ser mestre NÃO dá

Três coisas, e são deliberadas:

1. **Virar dono de ficha alguma.** O `ownerId` nunca muda, nem quando enviado
   de propósito numa gravação.
2. **Apagar o personagem de outra pessoa.** Excluir e duplicar exigem ser dono.
   Também mover entre pastas (v2.26): as pastas da página Personagens são da
   conta, e editar a ficha de um jogador não dá acesso à organização dele. A ordem
   manual segue a mesma regra: fichas compartilhadas não entram nela.
   O mesmo vale nas pastas do Homebrew: só o dono da criação E da pasta move. De uma
   pública de outra conta, o que entra na sua pasta é a referência (o favorito), e
   nenhuma lista de Públicas, pacote ou exportação leva a organização.
3. **Abrir o catálogo Homebrew privado do jogador.**

> **Catálogo e conteúdo já anexado à ficha são coisas diferentes.**
> O mestre lê a cópia da habilidade que está DENTRO da ficha — ela faz parte
> daquele personagem. A biblioteca privada de onde ela saiu continua fechada.

---

## Acesso a personagem

Três portas (a terceira desde a v2.44 — ver no topo):

```
1. é seu                                    → acesso total
2. é de um jogador, está vinculado a uma
   campanha, e quem pede é mestre DAQUELA
   campanha                                 → ler e editar a ficha
3. o dono compartilhou com você             → Editor: ler, editar, copiar
                                              Leitor: ler, copiar
```

A segunda porta confere o vínculo **no banco**. Não basta o pedido trazer um
`campanhaId`: a função lê o `campanhaId` do próprio personagem e confere o papel
de quem pediu naquela campanha.

Um personagem que não está em campanha nenhuma só é alcançado pelo dono.

**Um personagem só entra numa campanha se o dono dele for membro dela.** Sem
isso, um mestre que descobrisse um id qualquer poderia arrastar a ficha de
qualquer conta para dentro da mesa e ganhar permissão de edição sobre ela.

---

## Visibilidade

### Campanha

| | Quem encontra | O que isso abre |
|---|---|---|
| **privada** | mestre e convidados | nada para quem está de fora |
| **pública** | qualquer agente autenticado | a existência e a descrição. **Nada mais.** |

Ser pública **não** torna o conteúdo público. Personagens, rolagens,
documentos, notas e combates continuam restritos a quem o mestre escolher. O
espectador não recebe nem a lista de membros.

### Capa da campanha

Segue a campanha: quem a alcança vê a capa — membros sempre, espectador só em
campanha pública. `ler_capa_campanha` passa por `contextoDaCampanha` de novo, então
quem está de fora de uma campanha privada não baixa a imagem nem pedindo pelo id.
Gravar, trocar e remover são só do mestre (`exigirMestre`).

### Personagens da mesa

Os cartões da aba Personagens (`listar_personagens_campanha`):

| quem pede | recebe |
|---|---|
| mestre | todos os personagens da mesa, com os dados de cálculo |
| dono | os próprios personagens (todos eles) com os dados de cálculo |
| outro jogador | identificação, os recursos atuais e máximos e as condições ativas com a contagem da cena, **só leitura** — ou só a identificação, com **Esconder status dos jogadores** ligada |
| espectador | lista vazia |

**Ver o resumo não é abrir a ficha.** Nenhuma resposta ao outro jogador traz
escolhas, inventário, anotações ou o bloco de cálculo. `podeEditarRecursos` e
`podeAbrirFicha` são só rótulos: `ajustar_personagem` e `ler_personagem` continuam
com as duas portas de sempre, então trocar o id na URL da ficha ou chamar a API
direto responde `nao_encontrado`.

**Esconder status dos jogadores** é do mestre: `salvar_campanha` começa por
`exigirMestre`, e um jogador que mande `ocultarStatusJogadores` recebe
`sem_permissao`. Ligada, os recursos e as condições dos personagens dos outros
**não entram na resposta** — nem nos cartões, nem na lista do combate. Não há número, barra,
percentual, dica ou atributo HTML para esconder, porque eles não chegam. O mestre
continua vendo tudo; o jogador, os próprios. O que alguém já recebeu antes de a
chave ser ligada não tem como ser apagado.

O **resumo** que o outro jogador vê numa ficha de Ordem (o máximo de PV, PE e
Sanidade) é gravado por quem pode editar a ficha inteira — dono ou mestre — dentro
dela. O dono conseguiria mostrar um máximo inventado, e conseguiria do mesmo jeito
editando a própria ficha; o servidor valida a forma.

### Homebrew

| | Quem lista e usa | Quem edita e apaga |
|---|---|---|
| **privado** | só o dono | só o dono |
| **público** | qualquer agente, como modelo | **só o dono** |

Registro gravado antes da v2 tem a célula de visibilidade vazia, e vazio é lido
como **privado**. Nenhuma biblioteca que já existia virou pública sozinha.

Tentar editar um registro público de outra conta não atualiza o original: cria
um registro novo, privado, sob quem pediu.

**A visibilidade de uma criação nova é a que a pessoa escolheu**, em qualquer tipo, sistema e versão da página.
Nasce **privado**, qualquer que seja a visibilidade enviada, o que não é uma escolha: a cópia feita a partir do id de uma
criação de outra conta, e a que o site refaz quando a original foi excluída em outra tela (“Guardar como nova”).

**Um pedido antigo não expõe nada de novo** (entrega em desenvolvimento). Excluída, a criação
não volta por repetição do pedido que a criou, da edição, da imagem nem do “publicar”,
por mais tarde que cheguem. Tornada privada, uma edição de quando era pública é recusada
(`homebrew_editado`), e guardar um texto não mexe na visibilidade. A imagem retirada não volta por um envio atrasado.

O limite é uma página da v10.0 ou de antes, que não identifica o pedido: criar de novo o que foi excluído (outro clique em Criar, em qualquer tipo; ou o mesmo pedido, fora ritual e habilidade) faz
**outra** criação, com outra identidade e com a visibilidade daquele pedido. O favorito de quem guardou a antiga não passa para ela.

**Favorito** (entrega em desenvolvimento): uma referência que a conta guarda de uma criação pública de outra.

| | quem favoritou | quem criou | outras contas |
|---|---|---|---|
| ver que existe o favorito | sim | não | não |
| pôr numa pasta, tirar | sim | não | não |
| consultar, copiar, exportar, usar numa ficha | enquanto a criação for pública | sempre | enquanto for pública |
| editar, publicar, excluir a criação | **não** | sim | não |

Tornada privada ou excluída, a criação responde `nao_encontrado` a quem a favoritou, também num pedido direto de conteúdo, imagem ou exportação; a biblioteca
diz só “Criação indisponível”, sem nome, sem autor e sem dizer qual dos dois foi. Na tela, a notícia mais recente vale para todas as listas, a consulta aberta, o menu, as prévias e as
imagens: uma resposta pedida antes dela não traz nada de volta. Tudo o que muda uma criação (`salvar_homebrew`, `excluir_homebrew`, `visibilidade_homebrew`, e o
`excluir` de `organizar_homebrew`) confere no servidor que ela é da conta: excluir uma pasta com favoritos dentro só tira as referências.

As **bibliotecas da ficha** (`listar_homebrew` com `tipos`) não mudam nada disso:
a do inventário pede os tipos de item e a da aba Rituais pede `ritual`, e o
servidor devolve só o que esta conta alcança — os próprios, privados ou não, e os
públicos de outras contas. Conteúdo privado de outra conta **não é carregado** para
depois ser escondido na tela, e o que é de outro tipo não chega: habilidade e
criatura não viram item, e item não vira ritual.

### Documentos

Cada documento carrega a lista de quem pode vê-lo.

**Lista vazia significa NINGUÉM além do mestre** — nunca "todos". Um jogador sem
permissão não recebe título, descrição, imagem nem a existência do documento: a
linha não entra na resposta.

A imagem é pedida à parte e a permissão é conferida **de novo** ali, porque quem
descobrisse o id de um documento restrito tentaria baixá-la por fora da listagem.

Em Ordem II, uma pista pode apontar para um documento. A ligação não dá acesso: quem
não pode ver o documento recebe a pista sem nenhum sinal dele. Só o mestre compartilha,
para as contas que a tela mostrou, e o servidor confere cada uma.

### Rolagens

A visibilidade **não vem do cliente**. O servidor decide:

- rolagem de jogador é sempre pública dentro da mesa;
- rolagem do mestre segue a configuração atual da campanha.

Assim um navegador adulterado não consegue nem esconder o próprio resultado nem
revelar o que o mestre escondeu. Rolagem oculta **não chega ao navegador do
jogador** — não é `display: none`.

### Combates

Quatro decisões, e nenhuma decide pela outra:

| decisão | quem | onde é conferida |
|---|---|---|
| ver o combate | quem o mestre escolheu em **Quem pode ver** | `podeVerCombate` |
| ver os recursos e as condições dos personagens na lista | a regra dos cartões (e a chave de ocultação) | `recursosParaCombate` |
| abrir a ficha de um personagem | dono ou mestre da campanha, sempre | `personagemAcessivel` |
| administrar (turno, iniciativa, vida de criatura, participantes, quem vê) | só o mestre | `exigirMestre` em `atualizar_combate`, `salvar_combate` e `excluir_combate` |
| contar o início de turno na ficha (v2.19) | o servidor, dentro do lote do mestre | `aplicarTurnosAsFichas`: só ficha vinculada à campanha do combate, só o evento do turno, com a revisão subindo |
| aplicar, renovar e encerrar condições e efeitos (v2.20) | o dono no próprio personagem; o mestre nos personagens da campanha | `acaoEfeitoPersonagem` → `personagemAcessivel`, e a campanha do pedido tem de ser a do personagem; `aplicadoPor` e `aplicadoEm` vêm da sessão e do relógio do servidor |
| ver a vida das criaturas (v2.20) | o mestre sempre; jogadores só com **Mostrar vida das criaturas aos jogadores** (desligada por padrão) | `combateParaCliente`: desligada, o jogador não recebe PV, máximo nem ficha da criatura; ligada, só `vida { atual, maximo }`. Independente de "Esconder status dos jogadores" |
| a imagem de quem tem o turno (v2.20) | quem pode ver o combate | `acaoLerImagemDoTurno` → `podeVerCombate`; devolve só `participanteId`, `tipo`, `nome` e `imagem` |

Quem tem acesso recebe a lista, a ordem de iniciativa, a rodada e de quem é a vez —
e **não** a ficha interna das criaturas, o id do modelo na biblioteca nem a lista de
quem pode ver.

O painel lateral com a ficha do participante é do mestre. Personagem abre pela
ficha de sempre (`ler_personagem`, as mesmas duas portas); criatura mostra o
snapshot que só o mestre recebe. O jogador não tem essa interface, e o servidor não
lhe manda nada que a alimentasse.

### Notas do mestre

Privadas, sem exceção. Toda ação de nota começa exigindo mestre, e não existe
variação "para jogador" dessas funções — a forma mais segura de nunca vazar uma
nota é não haver caminho de código que a devolva a quem não é mestre.

---

## Onde isso está no código

Tudo em `backend/Codigo.gs` e `backend/Campanhas.gs`. O `backend/Dados.gs`
não decide permissão nenhuma — ele não sabe quem está pedindo:

| Função | Responde |
|---|---|
| `papelNaCampanha(campanha, usuario)` | qual o papel real, do banco |
| `contextoDaCampanha(id, usuario)` | o papel, ou `nao_encontrado` |
| `exigirMestre(id, usuario)` | primeira linha de toda ação administrativa |
| `personagemAcessivel(id, usuario, {exigeDono})` | as duas portas do personagem |
| `homebrewAlcancavel(registro, usuario)` | seu, ou público |
| `podeVerDocumento(doc, ctx, usuario)` | está na lista, ou é mestre |
| `podeVerCombate(combate, ctx, usuario)` | idem |
| `acaoListarPersonagensCampanha` | o que cada cartão leva, por papel e pela ocultação |
| `recursosParaCombate(ctx, usuario, ids)` | os recursos que a lista do combate pode mostrar |
| `papelParaMarcas(campanhaId, usuario, marcas)` | se a pessoa recebe as marcas da sincronização (nunca dado) |

**`nao_encontrado` também cobre "existe, mas não é seu".** Distinguir os dois
confirmaria que aquele id existe — o mesmo motivo pelo qual o login errado não
diz se foi o usuário ou a senha.

---

## O lote não é uma porta lateral

Desde a v2.1.0 existe a ação `lote`, que junta várias **leituras** numa
requisição só. Ela reduz viagens ao Apps Script; não reduz conferências.

- cada sub-ação chama a **mesma função** que chamaria se viesse sozinha, com
  o usuário derivado da sessão;
- a sessão é validada **uma vez, na entrada**, antes de o servidor olhar o que
  foi pedido. Token inválido recusa o lote inteiro e nenhuma sub-ação roda;
- a lista de ações aceitas é fechada e só tem leitura. Gravação dentro de um
  lote responde `acao_desconhecida`.

Pedir dentro de um lote a ficha de outra conta é recusado pela mesma linha de
código que recusaria o pedido avulso — e há teste para exatamente isso.

---

## O cache não autoriza

A sessão fica em cache por 120 segundos, numa chave derivada do **hash do
token**: formar essa chave exige ter o token, então não existe caminho para
ler a entrada de outra pessoa. O que vai para lá é id, usuário, nome e datas
— nunca `hashSenha`, `salt`, token ou o pepper.

O que continua sendo conferido a cada requisição, venha o dado de onde vier:

- a sessão estar ativa;
- o prazo não ter vencido, contra o relógio de **agora**;
- a conta não estar desativada.

**Revogação continua imediata.** Sair da conta apaga a entrada; trocar a senha
e desativar o usuário avançam a época, e toda entrada carimbada com a época
anterior deixa de valer na hora. O `CacheService` não permite listar nem apagar
por prefixo, então avançar a época é a operação que existe para isso.

**O que o cache não cobre:** marcar `ativo = false` na linha da aba SESSOES
direto na planilha, com a mão. Isso leva até 120 segundos para valer.

**Nenhum dado de campanha é autorizado pelo cache.** Tirar alguém da mesa tira o
acesso a qualquer conteúdo na requisição seguinte, sem janela nenhuma — e há teste
para isso.

A única coisa de campanha em cache é o que a atualização automática precisa
(`sincronizar_campanha`):

- as **marcas** de cada parte — carimbos de tempo com um trecho aleatório, sem
  conteúdo nenhum. Saber que "os combates mudaram" não revela o combate;
- o **papel** de quem pergunta, por até 5 minutos, numa chave que inclui a época e
  as marcas de `membros` e `campanha`. Entrar, sair ou mudar a visibilidade troca
  essas marcas, a chave muda e o papel é conferido de novo na planilha. Esse papel
  só decide se a pessoa recebe marcas; toda busca de conteúdo passa pela
  conferência completa. No pior caso — o cache falhar justo na gravação que tirou a
  pessoa da mesa —, ela ainda recebe marcas por até 5 minutos, e nada além delas.

---

## A permissão vale para o conteúdo que sai (entrega em desenvolvimento)

Decidir o acesso e ler o conteúdo são momentos diferentes, e a planilha pode mudar entre eles.
Nenhuma resposta leva conteúdo de um registro que não seja o que foi autorizado (o como está em
[DATABASE.md](DATABASE.md), “A linha certa”):

- o registro é reconhecido pelo id e pelas colunas de acesso lidos **com** o conteúdo, e nunca
  pelo número da linha;
- numa consulta por lista, cada id recebe o conteúdo dele ou fica de fora, nunca o do vizinho;
- se algo mudou no meio, a ação recomeça e o acesso é decidido de novo. Excluído:
  `nao_encontrado`. Acesso retirado: a recusa de sempre. Sem certeza em três tentativas:
  `ocupado`, sem conteúdo nenhum;
- uma ficha, foto ou imagem gravada **depois** de o acesso ter sido decidido só sai com a
  permissão de agora;
- uma falha de leitura não é tomada por “não participa”, “não há restrição” nem “não existe”.

**O que fica como está**: numa **leitura**, quem participa de uma campanha é decidido no começo do pedido. Quem é
tirado dela durante a leitura pode receber o que já estava sendo lido; o pedido seguinte é
recusado. Uma **gravação** é decidida quando grava (abaixo).

---

## Gravar numa campanha (entrega em desenvolvimento)

Vale o que está na planilha **no momento da gravação**, com a trava, e não o que valia quando o pedido chegou:

- **a campanha existe**: a que está em exclusão já não existe para ninguém. Nenhuma gravação entra nela, nem a que esperava a vez quando a exclusão foi aceita;
- **a pessoa ainda está na mesa**, com o papel de agora; e, na rolagem, **a ficha ainda está nela**;
- **a visibilidade é a de agora**: a rolagem do mestre obedece à ocultação do momento em que é gravada. A que ele fez com a ocultação ligada
  continua oculta se chegar depois de ele a desligar;
- **a decisão ainda é a última**: um pedido antigo do mestre não passa por cima de uma escolha posterior dele, nem com a revisão nova
  da campanha ([API.md](API.md), “As decisões do mestre”).

Tirar uma ficha da mesa é só desta mesa: se ela já foi para outra campanha, um pedido antigo não a tira de lá, e a resposta não diz onde ela está.

**Excluir** a campanha continua só do criador. O que sobrou de exclusões antigas só é contado e recolhido pelo administrador, no console, e a confirmação
diz quantas linhas são e de quais mesas, sem nomes nem conteúdo.

---

## O que os testes conferem

`deno run --allow-read testes/executar-leituras-simultaneas.js` (também com `--servico-avancado`) põe
outra conta mexendo em **cada** ponto em que uma leitura vai à planilha: uma linha de cima que sai, o
próprio registro que sai, um conteúdo trocado, um acesso retirado. A resposta tem de ser a de antes ou
a de depois, registro por registro.

`deno run --allow-read testes/executar-campanha-simultaneas.js` (também com `--servico-avancado`) põe
outra conta agindo entre a conferência e a gravação: a campanha excluída, a pessoa retirada, a ficha desvinculada, a
ocultação mudada. Uma ação nova que grave em campanha precisa entrar nela.

`deno run --allow-read testes/executar-backend.js` — 447 verificações, entrando
por `doPost` como uma requisição de verdade. Entre elas:

- A não lê nem grava no personagem de B trocando o id
- A não abre a criatura privada de B; abre a pública, mas não a edita nem apaga
- registro anterior à v2 continua privado
- campanha privada não aparece nem abre para quem está de fora
- espectador de campanha pública não administra, não vê a mesa, não registra rolagem
- jogador não salva configurações, não gerencia participantes, não limpa histórico
- mandar `papel: "mestre"` no corpo **não** promove ninguém
- o mestre abre e edita a ficha vinculada, respeitando a revisão
- o mestre **não** apaga, **não** duplica e **não** vira dono da ficha
- mestre de outra campanha não alcança o personagem
- o mestre não puxa para a mesa a ficha de quem não participa
- jogador não consegue marcar a própria rolagem como oculta
- rolagem oculta do mestre não chega ao jogador, nem o nome dela
- documento sem ninguém autorizado não vaza título nem descrição
- dar permissão a quem não é da campanha não funciona
- nota do mestre não vaza em NENHUMA resposta do jogador
- o jogador não recebe a ficha interna das criaturas do combate
- o diretório de usuários devolve só id, usuário, nome e avatar
- gravação dentro de um lote é recusada, e nada é criado
- pedido pela ficha alheia dentro de um lote é recusado
- lote com token inválido não roda nenhuma sub-ação
- sair da conta, trocar a senha e desativar o usuário derrubam a sessão em cache na hora
- sessão vencida é recusada mesmo estando em cache
- tirar alguém da campanha tira o acesso na requisição seguinte
- sem a trava, a gravação responde `ocupado` e nada é gravado pela metade
- o jogador vê os recursos do personagem alheio, sem escolhas, inventário nem
  permissão de editar ou abrir a ficha
- o jogador **não** ajusta recurso nem status alheio pela API, nem abre a ficha
  alheia pelo id
- o jogador **não** liga "Esconder status dos jogadores"
- com a ocultação ligada, os recursos alheios nem chegam — nos cartões e no combate
  —, e o jogador continua vendo os próprios
- outro jogador não grava o resumo de recursos de personagem alheio; resumo sobre
  revisão velha é recusado
- o jogador não grava nem remove a capa; quem está fora de campanha privada não a
  lê pelo id; imagem maior que a célula é recusada, nunca aparada
- quem não é da campanha privada não recebe marcas, o espectador recebe só as de
  fora, e a jogadora tirada da mesa deixa de recebê-las na pergunta seguinte
- a jogadora não opera o combate; lote com uma operação inválida não aplica nada;
  o mesmo `opId` repetido não é aplicado duas vezes
- (v2.19) o lote do combate só escreve o início de turno em ficha que continua na
  campanha dele; a jogadora não passa turno (e não conta nada por isso); as
  condições alheias seguem a ocultação de status, nos cartões e no combate, e
  nunca levam os eventos; o ajuste rápido de PD segue as portas de sempre
- (v2.16) `ler_fotos`, `ler_avatares` e `ler_capas` devolvem imagem só de quem a conta alcança: o dono do personagem e quem joga na mesma mesa que ele (espectador não); conta ativa, no caso do avatar; campanha que a conta alcança, no caso da capa. Quem não alcança não recebe aquela chave na resposta —
  e a resposta não distingue "não tem imagem" de "não pode ver"
- (v2.16) a projeção do painel (coluna `resumo`) não muda regra nenhuma: ela é
  recortada das MESMAS funções que montavam o cartão, e quem pode ver cada campo
  continua sendo decidido a cada listagem, pelo papel de quem pede
- (v2.15) outra conta não lê, ajusta, duplica, exclui nem sobrescreve uma ficha em
  blocos — nem pelo lote; não existe ação que leia blocos, gerações ou manifestos
  direto, e as ferramentas de diagnóstico, restauração e limpeza (`diagnosticarPersonagem`,
  `restaurarGeracaoAnterior`, `limparBlocosOrfaos`) não estão no roteamento — só
  rodam no editor do Apps Script. Conhecer o id de um personagem ou de uma geração
  não abre nada: tudo passa pela conferência de acesso do personagem

## Temas de dados — v2.40

| ação | a própria conta | outra conta |
|---|---|---|
| resgatar um código (`resgatar_codigo`) | sim, para si mesma | não (a conta é a da sessão) |
| ver a coleção (`listar_desbloqueios`) | sim | não |
| equipar um tema numa ficha | só a conta dona da ficha, e só com tema público ou desbloqueado | não — o mestre edita a ficha, mas a escolha fica |
| ver o dado de quem rolou | sim | sim (participantes da campanha), sem receber o tema |
| cadastrar ou desativar códigos, mudar o acesso de um tema | só a conta administrativa (ou o editor do Apps Script) | — |

`salvar_perfil`, salvar ficha e importar nunca concedem. Metadados de uma rolagem
não equipam tema bloqueado nem trazem imagem externa: o tema é conferido com o
catálogo do servidor e o desbloqueio da conta dona, e as imagens vêm só do catálogo do site.

## Hacking — v2.38

| ação | mestre | jogador da campanha | espectador / de fora |
|---|---|---|---|
| ver o estado inteiro (`ler_hacking`) | sim | não — recebe a vista dele | não |
| ver uma cena de hacking | todas | só as que têm personagem dele, sem notas do mestre e sem PS ocultos | não |
| ligar/desligar a regra, gravar (`salvar_hacking`) | sim | não (`sem_permissao`) | não (`nao_encontrado`) |
| mexer no procedimento de uma criatura (`criatura_instancia`, `procedimento:<id>`) | sim | não | não |

O filtro é do servidor. As ações de hacking são registros da história: nenhuma
acessa dispositivo, rede ou arquivo real, nem as credenciais de ninguém.

## Hexatombe — v2.30

| ação | mestre | jogador da campanha | espectador / de fora |
|---|---|---|---|
| ver o estado inteiro (`ler_hexatombe`) | sim | não — recebe a vista dele | não |
| ver a própria equipe (base, estoque, colegas) | sim | sim, se tem personagem nela | não |
| ver equipe rival | sim | só o nome | não |
| ver notas do mestre, pendências, lançamentos pendentes | sim | não | não |
| ver o próprio consumo, déficits, castigos e intenções | sim | sim (só do próprio participante) | não |
| ver o diário | inteiro | público e da própria equipe | não |
| gravar (`salvar_hexatombe`) | sim | não (`sem_permissao`) | não (`nao_encontrado`) |
| lançar na ficha (`lancar_hexatombe`) | sim, só em personagem da campanha | não | não |

O filtro é do servidor: o navegador do jogador nunca recebe o estado inteiro.
