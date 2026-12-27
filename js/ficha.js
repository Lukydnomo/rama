/* =====================================================================
   R.A.M.A. — modelo da ficha
   ---------------------------------------------------------------------
   O formato dos dados de um personagem, a ficha padrão de quem acabou
   de ser criado e a normalização do que chega de fora (importação,
   planilha antiga, JSON escrito à mão).

   Duas ideias sustentam o arquivo inteiro:

   1. NADA é campo fixo além do que precisa ser. Força e PV são padrões
      iniciais, não estrutura da tabela. Quem quiser CORRUPÇÃO, SANGUE
      ou uma perícia nova acrescenta, e o modelo aceita — por isso tudo
      é lista de objetos com id, e não coluna.

   2. Todo registro carrega um id permanente. Nome muda, ordem muda,
      atributo vinculado muda; o id não. É o que permite renomear
      "Vigor" sem quebrar as perícias que apontam para ele.

   O sistema classifica cada campo em três naturezas, e isso é parte do
   DADO, não só da tela:

     informacao  — texto que se lê (nome, classe, origem)
     rolavel     — tem valor E tem dado, que são coisas diferentes:
                   Vigor 2 não quer dizer 2d20
     dependente  — rola através de outro (a perícia usa o dado do
                   atributo vinculado e só depois soma o que é seu)
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var D = global.RAMADados;
  /* Atributos, perícias e subperícias da universal: compor, prever e rolar. */
  var T = global.RAMATestes;

  /* 1 → 2: a ficha ganhou Habilidades, Rituais e categoria no
     inventário.
     2 → 3: cada ritual ganhou uma coleção de VERSÕES, cada uma com nome
     e dano próprios.
     3 → 4: a ficha ganhou `tipoFicha` e, quando é de Ordem, o bloco
     `ordem` com as escolhas do sistema. Ficha sem o campo é universal,
     que é o que toda ficha gravada antes desta versão é.
     4 → 5: o bloco `ordem` ganhou `escolhas` (as decisões de cada etapa
     de progressão), `afinidade`, `patente` e o ajuste temporário de
     capacidade; os itens de uma ficha de Ordem ganharam o bloco `ordem`
     com espaços, quantidade e categoria.
     5 → 6: habilidades e itens ganharam `etiqueta` colorida, e o bloco
     `ordem` ganhou `personalizacoes` e `excluidas`.
     6 → 7: item vindo do catálogo de itens guarda `origemCatalogoId`, e
     o bloco `ordem` do item ganhou `pericia`, `arma`, `protecao`,
     `elemento`, `amaldicoado`, `marcadores`, `referencia` e
     `modificacoes` (as modificações e maldições aplicadas).
     7 → 8: o ritual ganhou `elemento`, `execucao`, `area`,
     `resistencia` e `descricao` (o texto longo, que saiu de `efeito`;
     `efeito` agora é a linha "Efeito:" do livro), o rastro
     `origemCatalogoId`/`origemHomebrewId`, o bloco `ordem` (elemento,
     círculo, custo e referência) e versões com custo adicional,
     requisito, alterações e rolagens que não são dano. É a ÚNICA subida
     com migração: o texto de `efeito` passa para `descricao` na
     leitura, sem perder nada.
     8 → 9: o bloco `ordem` ganhou `registrosDeRitual` (o estudo em
     campo e a concessão da mesa), e a escolha de Aprender Ritual ganhou
     `substituicao`, mais funda do que a limpeza da v2.17 alcançava. Sem
     conversão: uma ficha 8 abre igual, com a lista vazia.
     9 → 10: o bloco `ordem` ganhou `condicoes` (morrendo, enlouquecendo
     e os contadores da mesa), `recursos.pd` (pontos de determinação) e,
     em `organizacao`, os critérios dos rituais, a ordem das perícias e o
     lugar das habilidades das regras nas pastas. Sem conversão: uma
     ficha 9 abre igual — nenhuma condição ativa, nenhuma ordem mudada.
     10 → 11: `condicoes` perdeu os contadores da mesa (exaustão e
     desmaio, um mal-entendido da v2.19) e ganhou `efeitos` (cada
     condição ou efeito aplicado, com duração e modificadores) e
     `imunidades`; o bloco `ordem` ganhou `componentes` e `consumos`, e
     o item de inventário, `ordem.contagem` (munição). Os contadores da
     mesa são descartados na leitura — nunca viram turnos de
     enlouquecendo. Uma ficha 10 abre sem efeitos e sem saldos.
     11 → 12: Mundano e Sobrevivente (v2.21). O bloco `ordem` aceita as
     classes `mundano` e `sobrevivente` e ganhou `estagio` (1 a 5),
     `trajetoria` (a transição para agente), `sessao` e `sacrificios`
     (Cicatrizado). Sem conversão: uma ficha 11 abre igual. Uma aba
     antiga apagaria a classe nova ao gravar — com o schema maior, ela
     recusa a ficha.
     12 → 13: as origens do Sobrevivendo ao Horror (v2.23). O bloco
     `ordem` ganhou `periciasDaOrigem`, `especialidades` (de Profissão) e
     `estadoDasOrigens` (números da sorte, invento, refeições…). Sem
     conversão: uma ficha 12 abre igual.

     13 → 14: módulos da universal e aliados nos dois modelos (v2.24).
     Módulos ausentes permanecem ativos; aliados ausentes viram [].
     Perícias existentes, inclusive listas vazias, são preservadas.

     14 → 15: importação do CRIS (v2.34). O bloco `ordem` ganhou
     `importacao` (fonte, marco, aquisições importadas, revisões e
     ajustes observados) e o item de inventário, `ordem.ajustesImportados`
     e `ordem.equipadoNaOrigem`. Sem conversão: uma ficha 14 abre igual,
     sem marco. Uma aba antiga descartaria o marco ao gravar e a
     progressão voltaria a pedir as etapas — com o schema maior ela recusa.

     15 → 16: temas personalizáveis (v2.36). A ficha ganhou `aparencia`,
     o tema desta ficha, igual nos dois modelos e fora do bloco `ordem`:
     { v: 1, modo: "conta" | "sistema" | "claro" | "escuro" |
     "personalizado", tema? }. Sem o campo, "conta" — a ficha usa o tema
     de quem a vê. Uma aba antiga apagaria o tema ao gravar: com o schema
     maior ela recusa, e o servidor mantém o bloco gravado quando o
     pedido não traz o campo.

     16 → 17: Arquivos Secretos 4 (v2.38). O bloco `ordem` ganhou
     `arquivo4` (registros do Influencer, ritual memorizado, exercícios,
     terrores, Foco Gravitacional, chamariz do Backup, explosões e
     granadas programadas) e o item de inventário, `ordem.autoral`,
     `ordem.foraDoLimite`, `ordem.modeloGranada`, `ordem.lancador` (as
     granadas carregadas, com modificações) e `ordem.quaseNovo`. Sem
     conversão: uma ficha 16 abre com o estado vazio. Uma aba antiga
     descartaria tudo isso ao gravar — com o schema maior ela recusa.

     17 → 18: temas de dados (v2.40). `aparencia` ganhou `dados: { id }`,
     o tema de dados que o personagem usa nas rolagens — independente das
     cores. Uma aba antiga normalizaria `aparencia` sem ele e o apagaria
     ao gravar: com o schema maior ela recusa, e o servidor mantém a
     escolha gravada quando um pedido de versão anterior chega sem ela.

     18 → 19: Barganha Insana (v2.41). O bloco `ordem` ganhou
     `barganhaInsana` (as conjurações e as perdas de Sanidade permanente
     pendentes e resolvidas). Uma aba antiga o descartaria ao gravar — e
     junto iria uma perda permanente: com o schema maior ela recusa.

     19 → 20: ordem das perícias da universal (v2.42). A ficha ganhou
     `organizacao.pericias` ({ modo, arrumada }). A ordem personalizada é
     a própria lista `pericias`; uma aba antiga descartaria o modo e a
     marca de lista já arrumada — e a próxima escolha da personalizada
     reordenaria a lista em cima do que foi arrastado. Com o schema maior
     ela recusa.

     20 → 21: fórmulas nas perícias da universal (v2.43). A perícia
     ganhou `formula` (os dados numa conta: "(@FOR/2+1)d6 + @INT") e
     `contagem` (maior, menor ou soma), e o `atributoId` pode ser null —
     perícia sem atributo, que rola só pela fórmula. Uma aba antiga
     descartaria a fórmula e religaria a perícia ao primeiro atributo.
     Sem conversão: uma ficha 20 abre igual, sem fórmula.

     21 → 22: campos da Defesa na universal (v2.45). `defesa` ganhou
     `campos` ([{ id, nome, valor }], os criados pela pessoa) e `ocultos`
     (as chaves dos quatro de sempre que foram removidos da tela — o
     valor fica guardado). Uma aba antiga descartaria os campos novos.

     22 → 23: Arquivos Secretos 5 (v2.48). O bloco `ordem` ganhou
     `arquivo5` (teorias do Ufólogo, Turno Invertido, Fôlego, Meditação,
     Ruído, Desafiar o Ego, rodada, Ácido Corrosivo, Dead Man Switch, o
     que foi recebido de aliados, Transmissão — Sino, portadores,
     sincronia e empréstimos —, selos fabricados e usados, óxido
     nitroso e Larva da Fúria); a aplicação de efeito, `invertido`
     (Ruído de Comunicação); o item, `ordem.selo` (ritual, versão e
     autoria), `ordem.pecas` (Joias da Mente) e `ordem.modoSkate`; e o
     veículo do AS3, as regalias do AS5 e `extra` (Apaixonado por
     Veículos). Sem conversão: uma ficha 22 abre com o estado vazio.

     23 → 24: Oblívio (v3.0). A ficha aceita `tipoFicha: "oblivio"` e o
     bloco `oblivio` (js/oblivio/regras.js): papel, atributos, regiões do
     corpo com Estresse, Coragem, mazelas, Fora de Ação e Fardos,
     inventário próprio, usos e o registro de operações. Sem conversão:
     nenhuma ficha antiga muda. Uma aba antiga trataria a ficha de
     Oblívio como universal e apagaria o bloco ao gravar — com o schema
     maior ela recusa.

     24 → 25: Vampiro: A Máscara, V5 (v4.1). A ficha aceita
     `tipoFicha: "vampiro"` e o bloco `vampiro` (js/vampiro/regras.js):
     escolhas da criação, compras de XP e ajustes em camadas, Fome,
     Humanidade e Máculas, trilhas com dano Superficial e Agravado,
     estados, efeitos, Laços e o registro de operações. Sem conversão. A
     v4.0 já preserva um sistema que não conhece (só leitura); o schema
     maior faz as abas ainda mais antigas recusarem em vez de gravar.

     25 → 26: Arquivos Secretos 6 (v5.3). O bloco `ordem` ganhou
     `arquivo6` (Forças para Enfrentar, Resgatar da Morte, Médico da
     Salvação, Escudo Espiral Temporal, Grilhões de Lodo, a marca e o
     retrato do Salto de Dados, fabricações do Farmacêutico, doenças e
     venenos, o recebido de Grão-Mestre, Hesitação Forçada, rebote do
     Aplicador de Adrenalina e a reclassificação da Evolução Modular); o
     registro de escolha, `associadoDe`; o item, `envelhecida` e
     `usosFarmaceutico`. Sem conversão: uma ficha 25 abre com o estado
     vazio. Uma aba antiga descartaria a marca e as afecções ao gravar.

     26 → 27: Malditos Goblins, 3ª edição (v6.0). A ficha aceita
     `tipoFicha: "goblins"` e o bloco `goblins` (js/goblins/regras.js):
     criação e sorteios, ocupação, descritor, características, nível e
     níveis épicos, ajustes permanentes, ferimentos, itens com munição e
     durabilidade, efeitos com duração por marco, usos por dia, estado
     (morto, explodiu, louco…), regras opcionais, adaptações, linhagem e
     o registro de operações. Sem conversão. Uma aba antiga trataria a
     ficha como de um sistema desconhecido (só leitura); o schema maior
     faz as ainda mais antigas recusarem em vez de gravar.

     27 → 28: Suplementos (v6.1). A ficha ganhou `suplementos`: a lista
     dos suplementos ligados (js/suplementos.js). AUSENTE = ficha anterior,
     com todos ligados como antes; lista VAZIA = só o livro básico. Sem
     conversão: a ficha antiga continua sem o campo. Uma aba antiga
     descartaria a escolha ao gravar — com o schema maior ela recusa.

     28 → 29: Arquivos Secretos 7 (v6.5). O bloco `ordem` ganhou
     `arquivo7` (o contato do Exorcizado, o procedimento diário das
     variantes de Monstruoso com sacrifícios e escolhas, o Vampirismo,
     debaixo d'água, a infecção da Apóstata, a exposição em dobro); as
     Condições, `limiteExtra` (morrendo); o item, `as7` (Carranca, Pé de
     Coelho, Sal Dourado, Terço). Sem conversão: uma ficha 28 abre com o
     estado vazio. Uma aba antiga descartaria o procedimento do dia e os
     vasos consumidos ao gravar — com o schema maior ela recusa.

     29 → 30: Arquivos Secretos 9 (v6.9). O bloco `ordem` ganhou
     `arquivo9` (os planos e dados da Tática de Abordagem, Analisar
     Perigo, os pacotes do Municiador Ambulante, o alvo-prioritário, os
     reféns da rodada, Ripostar, a escolha do Mestre dos Drones); o item,
     `as9` (tipo do drone, perícia do Utilitário, estado, drone da
     trilha). Sem conversão: uma ficha 29 abre com o estado vazio. Uma aba
     antiga descartaria os dados de tática e os drones ao gravar — com o
     schema maior ela recusa.

     30 → 31: Evolução por Patentes (v6.13). O bloco `ordem` ganhou
     `patenteConquistada` (o índice 0 a 4 da patente conquistada, à parte
     dos pontos de prestígio: perder PP não rebaixa, SAH p. 109). Sem
     conversão: uma ficha 30 abre com 0 e, com a regra ligada, sobe pelos
     PP que já tem. Uma aba antiga descartaria o campo ao gravar — e a
     patente cairia com os PP —, então com o schema maior ela recusa.

     31 → 32: BRUTAL — Corte Rápido (v7.0). A ficha aceita
     `tipoFicha: "brutal"` e o bloco `brutal` (js/brutal/regras.js):
     Arquétipo, pronomes, intérprete, Apegos (o Desejo Obscuro revelado
     é para sempre), detalhes, o Thriller de treino (sem campanha) e o
     registro de operações. O estado de jogo de uma campanha fica na
     Mesa da Diretora (CAMPANHA_BRUTAL), não na ficha. Sem conversão.
     Uma aba antiga trataria a ficha como de um sistema desconhecido; o
     schema maior faz as ainda mais antigas recusarem em vez de gravar.

     32 → 33: fórmulas nos atributos da universal (v7.1). O atributo
     ganhou `formula` e `contagem`, como as perícias: vazia, ele rola o
     dado de sempre. Sem conversão (a ficha 32 abre sem fórmula, com
     "maior"). Uma aba antiga descartaria a fórmula ao gravar — com o
     schema maior ela recusa.

     33 → 34: Tormenta20 — Jogo do Ano (v8.0). A ficha aceita
     `tipoFicha: "tormenta20"` e o bloco `tormenta20` (js/tormenta20/
     regras.js): método e valores de atributos, raça (e variante e
     escolhas), origem (ou origem própria), divindade, cada nível com a
     classe e as escolhas, perícias pela Inteligência, poderes avulsos,
     magias conhecidas por fonte, inventário (estado vestido/empunhado,
     melhorias, material, encantos), recursos atuais (PV, PM, temporários,
     não letal, sangramento), condições, efeitos ativos, usos, XP,
     parceiros, engenhocas, fórmulas, opções e o registro de operações.
     Nada calculado é gravado. Sem conversão. Uma aba antiga trataria a
     ficha como de um sistema desconhecido; o schema maior faz as ainda
     mais antigas recusarem em vez de gravar.

     34 → 35: Ordem Paranormal RPG II — Experimental (v9.0). A ficha
     aceita `tipoFicha: "ordem2"` e o bloco `ordem2` (js/ordem2/
     regras.js): perfil de regras (alpha-contemporaneo | beta-vigilia),
     ambientação, modo de criação, procedência do preset (versão dos
     dados), escolhas da guiada, dados-base separados dos efeitos,
     recursos, habilidades com estado, itens, relações, estado (lesões,
     traumas, pavor, pendentes, usos), histórico e o registro de
     operações. É um sistema À PARTE de `ordem`: nada converte uma ficha
     de Ordem I. Sem conversão. Uma aba antiga trataria a ficha como de
     um sistema desconhecido; o schema maior faz as ainda mais antigas
     recusarem em vez de gravar.

     35 → 36: imagens da ficha (v9.13). A nota ganhou `imagens`
     ([{ ref, legenda }], até 12) e a ficha, `retratos` (os conjuntos de
     retratos: { v, ativo, modo "auto"|"fixo", fixo, conjuntos: [{ id,
     nome, posicoes: { normal, machucado, enlouquecendo } }] }). As
     imagens moram em PERSONAGENS_IMAGENS; a ficha guarda só as refs.
     Sem conversão: sem `retratos`, a foto de sempre. Uma aba antiga
     descartaria refs e conjuntos ao gravar — com o schema maior ela
     recusa.

     Nenhuma das subidas exige migração: normalizarFicha() cria o que
     falta, vazio, e não toca no que existe. Um ritual gravado na 2 abre
     na 3 com a versão Normal em branco; uma ficha de Ordem gravada na 4
     abre na 5 sem escolhas registradas, com as pendências calculadas a
     partir da classe e do NEX. As subidas sem conversão existem para
     PROTEGER dado: uma aba ainda aberta na versão anterior não conhece
     os campos novos e os descartaria ao gravar — com o schema maior ela
     recusa abrir a ficha e pede para recarregar.
     Ver docs/CHARACTER_SCHEMA.md. */
  /* 37 (v9.16): ordem.extras e ordem.importacao.reconstrucao.
     38 (Arquivos Secretos 11): no veículo operacional, as regalias do AS11
     e as reservas de estepe e extintor. Sem conversão: a ficha 37 abre com
     as reservas cheias. Uma aba antiga descartaria as regalias novas ao
     gravar — com o schema maior ela recusa. O bloco ordem.arquivo11, de uma
     missão que saiu do RAMA, é retirado ao abrir (js/ordem/regras.js).
     39: os testes da universal — `testes` (campos auxiliares e padrões) na
     ficha; `regras` no atributo; `descricao`, `paiId`, `modos`, `padroes`,
     `semPadroes`, `semRegras`, `regras` e `campos` na perícia. A contagem do
     atributo passou a valer também para o dado: numa ficha até a 38, um
     atributo sem fórmula volta a "maior", que é como ele rolava. Protege
     também o que a v9.28 pôs na ficha de Ordem sem subir o número:
     `ordem.idade` e os efeitos de itens, habilidades e rituais. E, nos
     efeitos aplicados de Ordem, o modificador `rolagem` (com o resultado
     guardado) e o `vinculo` com a arma ou a munição. E as revisões da mesa
     em Ordem: `registrosDoSistema` na ficha (histórico protegido, ver
     js/registros.js), `ordem.criacao`, `ordem.grausRevisados`,
     `ordem.excecoes`, `ordem.idade.mesa` e `companheiro.aceitas`.
     40: os campos personalizados da universal ganharam os tipos de Ordem —
     `natureza` "formula" ({ formula }), "contador" ({ valor, minimo,
     maximo }), "recurso" ({ valor, maximo }) e "marcador" ({ marcado }),
     além de "informacao" e "rolavel". Sem conversão: os campos antigos
     abrem como estavam. Uma aba antiga transformaria os novos em texto ao
     gravar — com o schema maior ela recusa.
     41: a progressão personalizada da universal (js/progressao.js) — o
     bloco `progressao` ({ versao, modelo, estado }), o módulo opcional
     `modulos.progressao` (desligado até alguém ligar) e, nas regras dos
     testes, `sempre` e `concedida` (o componente que uma aquisição deu).
     Sem conversão: a ficha sem o bloco continua sem ele. Uma aba antiga
     apagaria o bloco ao gravar — com o schema maior ela recusa.
     42: Hora de Aventura. A ficha aceita `tipoFicha: "hda"` e o bloco
     `hda` (js/hda/regras.js): classificação narrativa, identificação,
     tamanho, atributos da criação, proezas com origem e identidade,
     defeito, equipamento (objetos iniciais com id derivado da criação),
     magia (escola, foco, encantamentos), XP (lançamentos e compras —
     o valor efetivo é derivado, nunca gravado), a criação (etapa e
     escolhas, para retomar), o estado de jogo (dano, PH, estados com
     duração e turno de aplicação, formas, marcadores, usos de PH), a
     mesa local da ficha avulsa, o histórico e o registro de operações.
     Sem conversão. Uma aba antiga trataria a ficha como de um sistema
     desconhecido; o schema maior faz as ainda mais antigas recusarem em
     vez de gravar. */
  var VERSAO_SCHEMA = 42;

  var MODULOS = {
    atributos: "Atributos", status: "Status/recursos", defesa: "Defesa",
    pericias: "Perícias", habilidades: "Habilidades", rituais: "Rituais",
    inventario: "Inventário", anotacoes: "Anotações", aliados: "Aliados",
    progressao: "Progressão personalizada",
  };
  /* Os módulos que nascem desligados: só aparecem quando alguém liga. */
  var MODULOS_OPCIONAIS = { progressao: true };

  function normalizarModulos(bruto) {
    var m = {};
    Object.keys(MODULOS).forEach(function (chave) {
      m[chave] = MODULOS_OPCIONAIS[chave] ? !!(bruto && bruto[chave] === true) : !bruto || bruto[chave] !== false;
    });
    return m;
  }

  /* A ordem das perícias da ficha universal (v2.42), como a de Ordem:
     alfabética, pelo bônus (maior ou menor primeiro) ou personalizada.
     A personalizada é a própria ordem da lista `pericias`; aqui fica só
     o modo. É apresentação: nenhuma regra muda. */
  var MODOS_DE_PERICIA = ["az", "maior", "menor", "personalizada"];

  function normalizarOrganizacao(bruto) {
    var b = bruto && typeof bruto === "object" ? bruto : {};
    var per = b.pericias && typeof b.pericias === "object" ? b.pericias : {};
    /* `arrumada`: a lista já foi posta em ordem personalizada uma vez —
       a partir daí, escolher a personalizada não a reordena mais. */
    var saida = { modo: MODOS_DE_PERICIA.indexOf(per.modo) >= 0 ? per.modo : "az" };
    if (per.arrumada === true) saida.arrumada = true;
    return { pericias: saida };
  }

  /* Ligar e desligar abas é do modelo que o declara (o Universal, em
     js/sistemas.js); nos outros, toda aba do sistema está sempre lá. */
  function moduloAtivo(ficha, chave) {
    if (!sistemaDe(ficha).ficha.modulosConfiguraveis) return true;
    if (MODULOS_OPCIONAIS[chave]) return !!(ficha.modulos && ficha.modulos[chave] === true);
    return !ficha.modulos || ficha.modulos[chave] !== false;
  }

  var NATUREZA = {
    INFORMACAO: "informacao", ROLAVEL: "rolavel", DEPENDENTE: "dependente",
    /* Só nos campos personalizados (schema 40), os mesmos tipos de Ordem. */
    FORMULA: "formula", CONTADOR: "contador", RECURSO: "recurso", MARCADOR: "marcador",
  };
  var NATUREZAS_DE_CAMPO = ["informacao", "rolavel", "formula", "contador", "recurso", "marcador"];

  var TIPOS_ITEM = ["item", "arma", "armadura", "mochila"];

  /* Dado inicial de todo atributo. Um d20 puro; quem joga com 2d20 ou
     -2d20 configura no modo edição, atributo por atributo. */
  var DADO_PADRAO = "1d20";

  /* =================================================================
     PADRÕES
     ================================================================= */

  var ATRIBUTOS_PADRAO = [
    { nome: "Força",     sigla: "FOR" },
    { nome: "Agilidade", sigla: "AGI" },
    { nome: "Presença",  sigla: "PRE" },
    { nome: "Intelecto", sigla: "INT" },
    { nome: "Vigor",     sigla: "VIG" },
  ];

  var STATUS_PADRAO = [
    { nome: "PV" },
    { nome: "PE" },
    { nome: "Sanidade" },
  ];

  /* As 28 perícias do projeto, com o atributo de cada uma.

     Os asteriscos fazem parte do nome e ficam onde estão — eles marcam
     a perícia que se especializa (Artes*, Ofício*, Ciências*), e apagar
     o símbolo apagaria a informação.

     Sobrevivência é a única com dois atributos possíveis: cada ficha
     escolhe o seu, e por isso ela carrega `atributosPermitidos`. */
  var PERICIAS_PADRAO = [
    { nome: "Acrobacia",      sigla: "AGI" },
    { nome: "Adestramento*",  sigla: "PRE" },
    { nome: "Artes*",         sigla: "PRE" },
    { nome: "Atletismo",      sigla: "FOR" },
    { nome: "Atualidades",    sigla: "INT" },
    { nome: "Ciências*",      sigla: "INT" },
    { nome: "Crime*",         sigla: "AGI" },
    { nome: "Diplomacia",     sigla: "PRE" },
    { nome: "Enganação",      sigla: "PRE" },
    { nome: "Fortitude",      sigla: "VIG" },
    { nome: "Furtividade",    sigla: "AGI" },
    { nome: "Iniciativa",     sigla: "AGI" },
    { nome: "Intimidação",    sigla: "PRE" },
    { nome: "Intuição",       sigla: "INT" },
    { nome: "Investigação",   sigla: "INT" },
    { nome: "Luta",           sigla: "FOR" },
    { nome: "Medicina",       sigla: "INT" },
    { nome: "Ocultismo*",     sigla: "INT" },
    { nome: "Percepção",      sigla: "PRE" },
    { nome: "Pilotagem*",     sigla: "AGI" },
    { nome: "Pontaria",       sigla: "AGI" },
    { nome: "Profissão*",     sigla: "INT" },
    { nome: "Reflexos",       sigla: "AGI" },
    { nome: "Religião*",      sigla: "INT" },
    { nome: "Sobrevivência",  sigla: "INT", permitidos: ["INT", "PRE"] },
    { nome: "Tática*",        sigla: "INT" },
    { nome: "Tecnologia*",    sigla: "INT" },
    { nome: "Vontade",        sigla: "PRE" },
  ];

  var DEFESA_PADRAO = { dt: 0, esquiva: 0, bloqueio: 0, resistencia: 0 };

  /* =================================================================
     RITUAIS
     -----------------------------------------------------------------
     O NOME da seção e os RÓTULOS dos campos são configuráveis; as
     CHAVES internas não. Quem troca "Círculo" por "Nível" está mudando
     o que a tela escreve, não o que o dado é — se a chave mudasse
     junto, cada renomeação exigiria migrar todos os rituais da ficha, e
     um erro no meio disso apagaria conteúdo.

     Os rótulos pertencem à SEÇÃO, não a cada ritual. Cinco nomes de
     campo por ritual dariam uma ficha onde dois rituais mostram coisas
     diferentes com o mesmo significado.
     ================================================================= */

  /* Os campos de um ritual, na ordem em que a tela os mostra. Alvo,
     Área e Efeito são TRÊS campos: o livro de Ordem Paranormal usa um
     ou outro conforme o ritual (um alvo, uma área, ou algo que o ritual
     cria), e forçar os três no mesmo campo perderia essa diferença.

     `descricao` é o campo longo — o texto do ritual. Até a v2.13 esse
     texto morava em `efeito`; a v2.14 o moveu para `descricao` e deixou
     `efeito` para a linha "Efeito:" do livro. A migração está em
     migrarCamposDoRitual(). */
  var CAMPOS_RITUAL = ["circulo", "elemento", "execucao", "alcance", "alvo", "area", "efeito", "duracao", "resistencia", "descricao"];

  var CAMPO_LONGO_RITUAL = "descricao";

  var ROTULOS_RITUAL_PADRAO = {
    circulo: "Círculo",
    elemento: "Elemento",
    execucao: "Execução",
    alcance: "Alcance",
    alvo: "Alvo",
    area: "Área",
    efeito: "Efeito",
    duracao: "Duração",
    resistencia: "Resistência",
    descricao: "Descrição",
  };

  var MAX_ROLAGENS_VERSAO = 6;
  var TIPOS_DE_ROLAGEM = ["dano", "cura", "outra"];

  var ROTULO_SECAO_RITUAIS = "Rituais";

  /* =================================================================
     TIPO DE FICHA
     -----------------------------------------------------------------
     O R.A.M.A. passa a ter dois modelos de ficha:

       universal  o modelo flexível que sempre existiu. Nada nele é
                  imposto: atributos, perícias, status e seções são de
                  quem joga.
       ordem      a ficha de Ordem Paranormal RPG, com as regras, os
                  cálculos e o catálogo dos livros.

     O TIPO É UM CAMPO, E SÓ UM CAMPO
     -----------------------------------------------------------------
     Ele é gravado explicitamente e nunca deduzido. Nada no sistema
     olha para o nome de um atributo, de uma seção ou de um personagem
     para decidir que ficha é aquela — uma ficha universal cujo dono
     resolveu chamar os atributos de AGI, FOR, INT, PRE e VIG continua
     sendo universal, e uma ficha de Ordem com a seção de rituais
     renomeada para "Magias" continua sendo de Ordem.

     Deduzir o sistema pelo conteúdo seria adivinhar a intenção de
     quem joga a partir de um nome que ele escolheu por outro motivo.

     FICHA ANTIGA É UNIVERSAL — E SÓ A ANTIGA
     -----------------------------------------------------------------
     Toda ficha gravada antes do campo não o tem, e a normalização a
     trata como universal. É a regra de compatibilidade das fichas
     (SISTEMA_DAS_FICHAS_ANTIGAS, em js/sistemas.js), não um padrão:
     universal era o único modelo que existia. Uma ficha antiga continua
     abrindo, com os mesmos dados e o mesmo funcionamento.

     Um sistema que esta versão não conhece (v4.0) NÃO vira universal:
     o identificador fica como veio, a ficha abre para leitura e a tela
     diz que o sistema não é reconhecido. Trocar o tipo de uma ficha por
     não saber o que ela é seria convertê-la em silêncio.

     NÃO EXISTE CONVERSÃO AUTOMÁTICA
     -----------------------------------------------------------------
     Nesta entrega não há caminho de universal para ordem nem o
     contrário. Uma conversão automática teria de adivinhar qual dos
     atributos livres vira Agilidade, qual perícia vira qual, e o que
     fazer com o que não tem equivalente — e cada adivinhação dessas é
     uma chance de apagar o trabalho de alguém em silêncio. Trocar o
     tipo é uma decisão com perda de dados, e enquanto não houver um
     caminho que a torne segura, ela não existe.

     A escolha inicial também não pode virar uma armadilha: o tipo
     escolhido na criação não apaga nada depois, porque ele nunca
     muda sozinho. */

  /* Os tipos vêm do registro central (js/sistemas.js), carregado antes
     deste arquivo em toda página. */
  function S() {
    if (!global.RAMASistemas) throw new Error("R.A.M.A.: js/sistemas.js precisa carregar antes de js/ficha.js.");
    return global.RAMASistemas;
  }
  var TIPOS_FICHA = S().idsDeFicha();
  var TIPO_FICHA_PADRAO = S().SISTEMA_DAS_FICHAS_ANTIGAS;
  var ID_DE_SISTEMA = /^[a-z0-9][a-z0-9-]{0,39}$/;

  /* Vazio: a regra das fichas antigas. Conhecido: ele. Um identificador
     de sistema que esta versão não conhece fica como veio — nunca vira
     outro sistema. Só o que nem identificador é (um arquivo adulterado)
     cai na regra das antigas: não há sistema nenhum ali para preservar. */
  function tipoDeFicha(valor) {
    var t = U.texto(valor).trim().toLowerCase();
    if (!t) return TIPO_FICHA_PADRAO;
    if (S().conhecido(t)) return t;
    return ID_DE_SISTEMA.test(t) ? t : TIPO_FICHA_PADRAO;
  }

  function sistemaDe(ficha) {
    return S().de(tipoDeFicha(ficha && ficha.tipoFicha));
  }

  function ehDoSistema(ficha, id) {
    return !!ficha && tipoDeFicha(ficha.tipoFicha) === id;
  }

  function ehDeOrdem(ficha) { return ehDoSistema(ficha, "ordem"); }

  /* Oblívio (v3.0): sistema próprio, com o bloco `oblivio`. Nunca é
     tratado como universal — nem quando o motor não está carregado. */
  function ehDeOblivio(ficha) { return ehDoSistema(ficha, "oblivio"); }

  function sistemaConhecido(ficha) {
    return S().conhecido(tipoDeFicha(ficha && ficha.tipoFicha));
  }

  /* O bloco de regras de um sistema (`ficha.ordem`, `ficha.oblivio`): o
     motor do sistema normaliza; sem ele (uma página que não o carrega),
     o bloco é guardado como veio — nunca descartado. */
  function copiaDoBloco(bruto) {
    return bruto && typeof bruto === "object" ? JSON.parse(JSON.stringify(bruto)) : {};
  }

  function normalizarBloco(sistema, bruto) {
    var motor = sistema.ficha.motor && global[sistema.ficha.motor];
    return motor && motor.normalizar ? motor.normalizar(bruto) : copiaDoBloco(bruto);
  }

  function blocoVazio(sistema) {
    var motor = sistema.ficha.motor && global[sistema.ficha.motor];
    return motor && motor.fichaVazia ? motor.fichaVazia() : {};
  }

  /* Os sistemas que têm bloco próprio na ficha. */
  function sistemasComBloco() {
    return S().lista().filter(function (s) { return !!s.ficha.bloco; });
  }

  /* =================================================================
     CONSTRUÇÃO
     ================================================================= */

  function criarAtributo(base) {
    return {
      id: U.uuid(),
      natureza: NATUREZA.ROLAVEL,
      nome: base.nome,
      sigla: base.sigla,
      valor: 0,
      /* valor e dado são independentes de propósito: um atributo 2 pode
         rolar 3d20, e um atributo 5 pode rolar 1d20 */
      dado: DADO_PADRAO,
      /* v7.1: a fórmula, como nas perícias; vazia, rola o dado. */
      formula: "",
      contagem: "maior",
    };
  }

  function criarStatus(base) {
    return {
      id: U.uuid(),
      nome: base.nome,
      atual: 0,
      maximo: 0,
    };
  }

  function criarPericia(base, porSigla) {
    var pericia = {
      id: U.uuid(),
      natureza: NATUREZA.DEPENDENTE,
      nome: base.nome,
      atributoId: porSigla[base.sigla],
      bonus: 0,
      bonusTemporario: 0,
      dadosExtras: [],
      formula: "",
      contagem: "soma",
    };
    if (base.permitidos) {
      pericia.atributosPermitidos = base.permitidos.map(function (s) { return porSigla[s]; });
    }
    return pericia;
  }

  function criarFicha(inicial) {
    var i = inicial || {};
    var agora = U.agoraISO();
    var tipo = tipoDeFicha(i.tipoFicha);
    var sistema = S().de(tipo);

    var atributos = ATRIBUTOS_PADRAO.map(criarAtributo);

    var porSigla = {};
    atributos.forEach(function (a) { porSigla[a.sigla] = a.id; });

    var ficha = {
      schemaVersion: VERSAO_SCHEMA,
      /* Explícito desde o nascimento da ficha. */
      tipoFicha: tipo,

      nome: U.aparar(i.nome, 80) || "Novo personagem",
      campanhaId: i.campanhaId || null,
      classe: U.aparar(i.classe, 60),
      origem: U.aparar(i.origem, 60),

      criadoEm: agora,
      atualizadoEm: agora,

      atributos: atributos,
      status: STATUS_PADRAO.map(criarStatus),
      defesa: Object.assign({}, DEFESA_PADRAO, { campos: [], ocultos: [] }),
      pericias: sistema.ficha.periciasPadrao
        ? PERICIAS_PADRAO.map(function (p) { return criarPericia(p, porSigla); }) : [],
      modulos: normalizarModulos(i.modulos),
      organizacao: normalizarOrganizacao(null),
      aliados: [],

      habilidades: global.RAMAHabilidades.arvoreVazia(),
      rituais: rituaisVazios(),

      inventario: { limite: 0, itens: [] },
      anotacoes: { pastas: [], soltas: [] },
      retratos: null,
      camposCustomizados: [],
      aparencia: normalizarAparencia(i.aparencia, tipo),
    };
    var sup = normalizarSuplementos(i.suplementos, tipo);
    if (sup) ficha.suplementos = sup;

    /* O bloco de regras só existe na ficha do sistema que o declara
       (js/sistemas.js): numa Universal não há bloco nenhum, e nada de
       outro sistema o procura. Um bloco que veio pronto (a criação guiada
       de Oblívio) é normalizado, não trocado pelo vazio. */
    if (sistema.ficha.bloco) {
      var b = sistema.ficha.bloco;
      ficha[b] = i[b] ? normalizarBloco(sistema, i[b]) : blocoVazio(sistema);
    }
    return ficha;
  }

  /* O tema desta ficha (schema 16). As regras moram em js/tema-modelo.js;
     sem ele (um teste que não o carrega), o bloco volta ao padrão. As
     cores de um sistema só ficam na ficha daquele sistema. */
  function normalizarAparencia(bruto, tipo) {
    var M = global.RAMATemaModelo;
    if (M) return M.normalizarAparencia(bruto, tipo);
    /* Sem o modelo de temas, as cores voltam ao padrão — mas o tema de
       dados (v2.40) é outra escolha e fica. */
    var saida = { v: 1, modo: "conta" };
    var d = bruto && bruto.dados;
    if (d && typeof d === "object" && /^[a-z0-9][a-z0-9-]{0,39}$/.test(String(d.id || ""))) saida.dados = { id: String(d.id) };
    return saida;
  }

  function rituaisVazios() {
    return {
      rotuloSecao: ROTULO_SECAO_RITUAIS,
      rotulos: Object.assign({}, ROTULOS_RITUAL_PADRAO),
      itens: [],
    };
  }

  /* =================================================================
     VERSÕES DO RITUAL
     -----------------------------------------------------------------
     Um ritual pode ser conjurado de mais de um jeito, e cada jeito tem
     o próprio dano. Em Ordem Paranormal o uso típico é Normal, Discente
     e Verdadeiro — mas isso é vocabulário DE UMA MESA, não estrutura do
     R.A.M.A.

     Por isso as versões são uma COLEÇÃO, e não três campos fixos
     chamados dano, danoDiscente e danoVerdadeiro. A diferença não é
     estética:

       · campos fixos obrigariam todo ritual a ter os três, e um
         sistema com quatro níveis não caberia sem mexer no código;
       · o nome exibido deixaria de ser texto e viraria chave. Renomear
         "Discente" para "Ampliado" mudaria onde o dado está gravado, e
         quem renomeasse perderia o valor.

     Aqui o NOME é conteúdo e o ID é identidade. Renomear uma versão não
     move nada; remover uma não desloca as outras; e duas versões podem
     até se chamar igual sem uma sobrescrever a outra.

     Nesta entrega a versão guarda só nome e dano. Alcance, duração e os
     outros campos continuam sendo do ritual inteiro, compartilhados —
     dar uma ficha completa a cada versão seria construir um sistema que
     ninguém pediu.
     ================================================================= */

  var NOME_VERSAO_PADRAO = "Normal";

  /* Teto de sanidade, como o do motor de dados: é contra o acidente de
     um arquivo importado trazer mil versões, não uma regra de jogo. */
  var MAX_VERSOES_RITUAL = 12;

  /* O dano é OPCIONAL: existe ritual que não causa dano nenhum, e
     campo vazio é uma resposta legítima — nunca zero.

     Expressão válida é gravada na forma canônica, para "6 D 8" e "6d8"
     não virarem dois valores diferentes na conciliação. Expressão
     inválida é gravada COMO VEIO: apagá-la em silêncio faria alguém
     perder o que digitou sem nunca saber por quê. Ela volta a aparecer
     na tela, o editor recusa salvar por cima dela e a rolagem explica
     o motivo. */
  function danoDeVersao(valor) {
    var bruto = U.aparar(valor, 40);
    if (!bruto) return "";
    return D.normalizar(bruto) || bruto;
  }

  function criarVersaoRitual(dados) {
    var d = dados || {};
    return normalizarVersaoRitual(d, { idsNovos: true });
  }

  /* Uma versão de ritual. Só `id`, `nome` e `dano` são de sempre; o
     resto nasceu com o catálogo de rituais (v2.14) e só existe quando
     tem valor — uma versão criada à mão continua com três campos.

       custo        os PE ADICIONAIS desta versão ("Discente (+3 PE)").
                    A forma básica não tem: o custo dela é o do círculo
       requisito    "3º círculo e afinidade", em texto
       alteracoes   o que muda em relação à forma básica
       danoExtra    a parte fixa de um dano como "3d4+3"
       rolagens     o que NÃO é dano: cura, PV temporários, um dado de
                    auxílio. Tipo e rótulo próprios, para a ficha não
                    chamar cura de dano */
  function normalizarVersaoRitual(v, opcoes) {
    var o = opcoes || {};
    var saida = {
      id: (!o.idsNovos && v && v.id) ? String(v.id) : U.uuid(),
      nome: U.aparar(v && v.nome, 40) || NOME_VERSAO_PADRAO,
      dano: danoDeVersao(v && v.dano),
    };
    if (!v || typeof v !== "object") return saida;

    var extra = U.aparar(v.danoExtra, 40);
    if (extra) saida.danoExtra = extra;
    var custo = U.inteiro(v.custo, 0);
    if (custo > 0) saida.custo = Math.min(99, custo);
    var requisito = U.aparar(v.requisito, 200);
    if (requisito) saida.requisito = requisito;
    var alteracoes = U.aparar(v.alteracoes, 2000);
    if (alteracoes) saida.alteracoes = alteracoes;

    var rolagens = (Array.isArray(v.rolagens) ? v.rolagens : [])
      .slice(0, MAX_ROLAGENS_VERSAO)
      .map(function (r) {
        if (!r || typeof r !== "object") return null;
        var expressao = danoDeVersao(r.expressao);
        var extraRol = U.aparar(r.extra, 40);
        if (!expressao && !extraRol) return null;
        return {
          id: (!o.idsNovos && r.id) ? String(r.id) : U.uuid(),
          tipo: TIPOS_DE_ROLAGEM.indexOf(r.tipo) >= 0 ? r.tipo : "outra",
          rotulo: U.aparar(r.rotulo, 40) || "Rolagem",
          expressao: expressao,
          extra: extraRol,
        };
      })
      .filter(Boolean);
    if (rolagens.length) saida.rolagens = rolagens;

    /* Efeito na ficha ao usar (Ordem): modificadores da lista fechada dos
       efeitos da aba Condições ({ alvo, tipo, valor }). Só existe quando há;
       aplicar o ritual pela aba Condições os leva para o efeito, com a
       duração do ritual. */
    var EFO = global.RAMAOrdemEfeitos;
    var mods = (Array.isArray(v.modificadores) ? v.modificadores : []).slice(0, 8)
      .map(function (m) { return EFO && EFO.normalizarModificador ? EFO.normalizarModificador(m) : (m && typeof m === "object" ? JSON.parse(JSON.stringify(m)) : null); })
      .filter(Boolean);
    if (mods.length) saida.modificadores = mods;

    return saida;
  }

  /* normalizarVersoesRitual(bruto, { idsNovos })

     idsNovos:false (padrão)  preserva os ids que vieram — é o caminho
                              de ler da planilha, de importar e de
                              salvar uma edição. Renomear não pode
                              trocar a identidade de uma versão.

     idsNovos:true            gera ids do zero — é o caminho de
                              DUPLICAR. Uma cópia que reaproveitasse os
                              ids do original ficaria colada nele na
                              hora de conciliar duas edições.

     Em qualquer caminho, o resultado tem PELO MENOS uma versão. É isso
     que faz um ritual antigo, gravado antes de as versões existirem,
     abrir com a Normal em branco em vez de abrir sem nada — e é isso
     que impede a normalização seguinte de acrescentar uma segunda
     Normal, porque quando já existe uma ela não acrescenta nada. */
  function normalizarVersoesRitual(bruto, opcoes) {
    var o = opcoes || {};
    var entrada = Array.isArray(bruto) ? bruto : [];

    var saida = [];
    var vistos = {};

    entrada.slice(0, MAX_VERSOES_RITUAL).forEach(function (v) {
      if (!v || typeof v !== "object") return;

      /* Id repetido dentro do mesmo ritual quebraria a remoção e a
         conciliação por id — e um arquivo importado pode trazer
         qualquer coisa. O segundo ganha um id novo em vez de derrubar
         o primeiro. */
      var versao = normalizarVersaoRitual(v, o);
      if (vistos[versao.id]) versao.id = U.uuid();
      vistos[versao.id] = true;
      saida.push(versao);
    });

    if (!saida.length) saida.push(criarVersaoRitual({}));

    return saida;
  }

  /* As versões que a ficha mostra: só as que têm algo para rolar. Uma
     lista de três nomes com o campo em branco do lado é ruído, não
     informação — o mesmo critério dos campos do ritual.

     `versoesComDano` continua sendo só o dano, porque é o que a faixa
     de dano do cartão sempre mostrou. `rolagensDaVersao` junta o dano e
     as rolagens de outro tipo, cada uma com o próprio rótulo. */
  function versoesComDano(ritual) {
    if (!ritual || !Array.isArray(ritual.versoes)) return [];
    return ritual.versoes.filter(function (v) { return !!U.aparar(v && v.dano); });
  }

  function rolagensDaVersao(versao) {
    if (!versao) return [];
    var saida = [];
    if (U.aparar(versao.dano)) {
      saida.push({ id: versao.id + "-dano", tipo: "dano", rotulo: "Dano", expressao: versao.dano, extra: versao.danoExtra || "" });
    }
    (Array.isArray(versao.rolagens) ? versao.rolagens : []).forEach(function (r) {
      if (!r) return;
      saida.push({ id: r.id, tipo: r.tipo || "outra", rotulo: r.rotulo || "Rolagem", expressao: r.expressao || "", extra: r.extra || "" });
    });
    return saida;
  }

  function versoesComRolagem(ritual) {
    if (!ritual || !Array.isArray(ritual.versoes)) return [];
    return ritual.versoes.filter(function (v) { return rolagensDaVersao(v).length > 0; });
  }

  /* Cria um ritual NOVO a partir de dados quaisquer — inclusive de
     outro ritual, que é o caso de duplicar. Por isso os ids das versões
     nascem do zero: a cópia é outro registro, e precisa ser outro
     registro também para a conciliação. */
  function criarRitual(dados) {
    var d = dados || {};
    var ritual = { id: U.uuid(), nome: U.aparar(d.nome, 120) || "Novo ritual" };
    CAMPOS_RITUAL.forEach(function (campo) {
      ritual[campo] = U.aparar(d[campo], campo === CAMPO_LONGO_RITUAL ? 8000 : 200);
    });
    ritual.versoes = normalizarVersoesRitual(d.versoes, { idsNovos: true });
    aplicarExtrasDoRitual(ritual, d);
    var adicionadoEm = U.carimbo(d.adicionadoEm);
    if (adicionadoEm) ritual.adicionadoEm = adicionadoEm;
    return ritual;
  }

  /* =================================================================
     ITENS DE INVENTÁRIO
     -----------------------------------------------------------------
     Cada tipo tem os seus campos, e só os seus. Guardar "dano" numa
     armadura e "defesa" numa arma tornaria a ficha impossível de
     validar depois.
     ================================================================= */

  function criarItem(tipo, dados) {
    var d = dados || {};
    var base = {
      id: U.uuid(),
      tipo: TIPOS_ITEM.indexOf(tipo) >= 0 ? tipo : "item",
      nome: U.aparar(d.nome, 80) || nomePadraoDoTipo(tipo),
      /* Categoria é diferente de tipo. O tipo diz o que o item É para o
         sistema (arma, mochila) e é fechado; a categoria diz como quem
         joga o organiza (Consumível, Corpo a corpo) e é texto livre —
         fechá-la num enum obrigaria a mexer no código toda vez que uma
         mesa inventasse uma gaveta nova. */
      categoria: U.aparar(d.categoria, 60),
      descricao: U.aparar(d.descricao, 2000),
      /* De onde este item veio, quando veio da biblioteca. É rastro,
         não vínculo: editar o modelo na Homebrew NÃO muda a ficha. */
      origemHomebrewId: d.origemHomebrewId || null,
    };

    /* O mesmo rastro para o catálogo oficial de Ordem (v2.13). Só existe
       no item que veio de lá: nenhum item antigo ganha campo novo. */
    var origemCatalogo = U.aparar(d.origemCatalogoId, 80);
    if (origemCatalogo) base.origemCatalogoId = origemCatalogo;

    /* Etiqueta colorida abaixo do nome: apresentação, nunca regra. Só
       existe no item que a tem — nenhum item antigo ganha campo novo. */
    var etiqueta = U.normalizarEtiqueta(d.etiqueta);
    if (etiqueta) base.etiqueta = etiqueta;

    /* Quando o item entrou na ficha, para a ordem "de adição". Quem
       carimba é a tela, ao inserir; aqui só é preservado. */
    var adicionadoEm = U.carimbo(d.adicionadoEm);
    if (adicionadoEm) base.adicionadoEm = adicionadoEm;

    /* v9.24.0: o ícone do item, por ref (PERSONAGENS_IMAGENS, tipo
       "item"). Só existe no item que o tem. */
    var imagemRef = refValida(d.imagemRef);
    if (imagemRef) base.imagemRef = imagemRef;

    /* Espaços, quantidade e categoria de Ordem Paranormal. O bloco só
       existe no item que já o tinha — um item da ficha universal nunca
       ganha campo novo por causa disto. */
    if (d.ordem && typeof d.ordem === "object") {
      base.ordem = global.RAMAOrdemInventario
        ? global.RAMAOrdemInventario.normalizarDados(d.ordem, base.tipo)
        : JSON.parse(JSON.stringify(d.ordem));
    }

    /* Modelo Universal do Homebrew (v9.7): campos, ações e os usos já
       gastos. Só existe no item que veio de lá; sem o módulo na página, o
       bloco é PRESERVADO como veio. */
    if (d.universal && typeof d.universal === "object") {
      base.universal = global.RAMAHomebrewAdaptadores
        ? global.RAMAHomebrewAdaptadores.normalizarUniversal(d.universal)
        : JSON.parse(JSON.stringify(d.universal));
    }

    if (base.tipo === "mochila") {
      base.reducaoPeso = U.peso(d.reducaoPeso);
      return base;
    }

    base.peso = U.peso(d.peso);

    if (base.tipo === "arma") {
      base.periciaId = d.periciaId || null;
      base.dano = D.normalizar(d.dano);
      base.danoExtra = U.aparar(d.danoExtra, 20);
      base.critico = Math.max(0, U.inteiro(d.critico, 0));
      base.multiplicador = Math.max(1, U.inteiro(d.multiplicador, 2));
    }

    if (base.tipo === "armadura") {
      base.defesa = U.inteiro(d.defesa, 0);
    }

    return base;
  }

  function nomePadraoDoTipo(tipo) {
    if (tipo === "arma") return "Nova arma";
    if (tipo === "armadura") return "Nova armadura";
    if (tipo === "mochila") return "Nova mochila";
    return "Novo item";
  }

  function rotuloDoTipo(tipo) {
    if (tipo === "arma") return "Arma";
    if (tipo === "armadura") return "Armadura";
    if (tipo === "mochila") return "Mochila";
    return "Item";
  }

  /* =================================================================
     PESO
     -----------------------------------------------------------------
     Soma do que se carrega, menos o que as mochilas aliviam, nunca
     abaixo de zero. É calculado, e por isso nunca editável na tela: um
     peso digitado à mão deixaria de bater com o inventário na primeira
     troca de item.
     ================================================================= */

  function pesoAtual(inventario) {
    var itens = (inventario && inventario.itens) || [];

    var carregado = 0;
    var reducao = 0;

    itens.forEach(function (item) {
      if (!item) return;
      /* A mochila não pesa por si — ela é o que tira peso. */
      if (item.tipo === "mochila") reducao += Math.max(0, U.numero(item.reducaoPeso, 0));
      else carregado += Math.max(0, U.numero(item.peso, 0));
    });

    return U.peso(Math.max(0, carregado - reducao));
  }

  /* =================================================================
     CATEGORIAS
     -----------------------------------------------------------------
     A categoria é texto livre, então "Consumível", " consumível " e
     "CONSUMÍVEL" chegam como três coisas e são a mesma gaveta. A chave
     canônica agrupa; o rótulo mostrado é a primeira grafia que
     apareceu, para a tela não impor maiúsculas a quem escreveu com
     capitalização própria.
     ================================================================= */

  function chaveDeCategoria(texto) {
    return U.chaveDeBusca(U.texto(texto).replace(/\s+/g, " ").trim());
  }

  var CATEGORIA_VAZIA = "__sem__";

  function categoriasDe(inventario) {
    var itens = (inventario && inventario.itens) || [];
    var mapa = {};

    itens.forEach(function (item) {
      if (!item) return;
      var bruto = U.aparar(item.categoria, 60);
      var chave = bruto ? chaveDeCategoria(bruto) : CATEGORIA_VAZIA;

      if (!mapa[chave]) {
        mapa[chave] = { chave: chave, rotulo: bruto || "Sem categoria", quantidade: 0 };
      }
      mapa[chave].quantidade++;
    });

    return Object.keys(mapa)
      .map(function (k) { return mapa[k]; })
      .sort(function (a, b) {
        /* "Sem categoria" fica sempre no fim: é a ausência de escolha,
           não uma gaveta concorrendo com as outras. */
        if (a.chave === CATEGORIA_VAZIA) return 1;
        if (b.chave === CATEGORIA_VAZIA) return -1;
        return a.rotulo.localeCompare(b.rotulo, "pt-BR");
      });
  }

  function itemNaCategoria(item, chave) {
    if (!chave) return true;
    var bruto = U.aparar(item && item.categoria, 60);
    var atual = bruto ? chaveDeCategoria(bruto) : CATEGORIA_VAZIA;
    return atual === chave;
  }

  function defesaDeArmaduras(inventario) {
    var itens = (inventario && inventario.itens) || [];
    return itens.reduce(function (t, i) {
      return t + (i && i.tipo === "armadura" ? U.inteiro(i.defesa, 0) : 0);
    }, 0);
  }

  /* =================================================================
     ANOTAÇÕES
     ================================================================= */

  function criarPasta(nome) {
    return { id: U.uuid(), nome: U.aparar(nome, 60) || "Nova pasta", notas: [] };
  }

  function criarNota(titulo) {
    var agora = U.agoraISO();
    return {
      id: U.uuid(),
      titulo: U.aparar(titulo, 80) || "Nova anotação",
      conteudo: "",
      imagens: [],
      criadoEm: agora,
      atualizadoEm: agora,
    };
  }

  /* Todas as notas da ficha, com a pasta de cada uma, para busca e para
     desenhar a árvore sem percorrer a estrutura duas vezes. */
  function todasAsNotas(anotacoes) {
    var saida = [];
    var a = anotacoes || {};
    (a.pastas || []).forEach(function (pasta) {
      (pasta.notas || []).forEach(function (nota) {
        saida.push({ nota: nota, pastaId: pasta.id, pastaNome: pasta.nome });
      });
    });
    (a.soltas || []).forEach(function (nota) {
      saida.push({ nota: nota, pastaId: null, pastaNome: "" });
    });
    return saida;
  }

  function acharNota(anotacoes, notaId) {
    return todasAsNotas(anotacoes).find(function (r) { return r.nota.id === notaId; }) || null;
  }

  /* =================================================================
     CAMPOS PERSONALIZADOS
     ================================================================= */

  /* Um campo novo do tipo pedido, com os valores de partida de cada um.
     `nome` e `id` podem vir de um campo que está trocando de tipo. */
  function criarCampo(natureza, base) {
    var b = base || {};
    var padrao = { formula: { formula: "1d20" }, recurso: { valor: 10, maximo: 10 } }[natureza] || {};
    return normalizarCampo(Object.assign({ id: b.id || U.uuid(), nome: b.nome || "Novo campo", natureza: natureza }, padrao));
  }

  /* =================================================================
     NORMALIZAÇÃO
     -----------------------------------------------------------------
     Toda ficha que entra no sistema passa por aqui: a que veio da
     planilha, a que veio de um arquivo importado e a que veio de uma
     versão anterior do schema.

     A regra é não descartar o que dá para consertar e não confiar no
     que não dá. Um dado "2x10" vira "" (a arma fica sem dano e a pessoa
     conserta na tela) em vez de derrubar a ficha inteira.
     ================================================================= */

  function normalizarFicha(bruto) {
    var b = (bruto && typeof bruto === "object") ? bruto : {};
    var agora = U.agoraISO();

    var ficha = {
      schemaVersion: VERSAO_SCHEMA,
      /* Sem o campo, universal — que é o que toda ficha gravada antes
         desta versão é, e o único modelo que não impõe regra nenhuma. */
      tipoFicha: tipoDeFicha(b.tipoFicha),
      nome: U.aparar(b.nome, 80) || "Sem nome",
      campanhaId: b.campanhaId || null,
      classe: U.aparar(b.classe, 60),
      origem: U.aparar(b.origem, 60),
      criadoEm: U.paraData(b.criadoEm) ? new Date(b.criadoEm).toISOString() : agora,
      atualizadoEm: U.paraData(b.atualizadoEm) ? new Date(b.atualizadoEm).toISOString() : agora,
    };

    /* ---- atributos ----
       Uma ficha sem atributo nenhum não é uma ficha: as perícias não
       teriam onde se apoiar. Nesse caso os cinco padrões voltam. */
    var schemaLido = U.inteiro(b.schemaVersion, 0);
    var contagemSoDaFormula = schemaLido > 0 && schemaLido < 39;
    var atributos = lista(b.atributos).map(function (a) { return normalizarAtributo(a, contagemSoDaFormula); }).filter(Boolean);
    if (!atributos.length) atributos = ATRIBUTOS_PADRAO.map(criarAtributo);
    ficha.atributos = atributos;

    var idsAtributo = atributos.map(function (a) { return a.id; });
    var primeiroAtributo = idsAtributo[0];

    /* ---- status ---- */
    ficha.status = lista(b.status).map(normalizarStatus).filter(Boolean);

    /* ---- defesa ---- */
    var defesa = (b.defesa && typeof b.defesa === "object") ? b.defesa : {};
    ficha.defesa = {
      dt: U.inteiro(defesa.dt, 0),
      esquiva: U.inteiro(defesa.esquiva, 0),
      bloqueio: U.inteiro(defesa.bloqueio, 0),
      resistencia: U.inteiro(defesa.resistencia, 0),
      /* v2.45: os campos criados na ficha e os de sempre que saíram da tela. */
      campos: lista(defesa.campos).map(normalizarCampoDeDefesa).filter(Boolean).slice(0, 30),
      ocultos: lista(defesa.ocultos).filter(function (k, i, todos) {
        return Object.prototype.hasOwnProperty.call(DEFESA_PADRAO, k) && todos.indexOf(k) === i;
      }),
    };

    /* ---- perícias ----
       Uma perícia apontando para um atributo que não existe mais rola
       no vazio. Religar ao primeiro atributo é melhor do que apagar a
       perícia: o vínculo se conserta em um clique, a perícia não. */
    ficha.pericias = lista(b.pericias).map(function (p) {
      return normalizarPericia(p, idsAtributo, primeiroAtributo);
    }).filter(Boolean);
    ficha.organizacao = normalizarOrganizacao(b.organizacao);

    /* ---- campos auxiliares e padrões dos testes (schema 39) ----
       Só existe quando a ficha usa. Os vínculos são conferidos depois de
       tudo lido: uma subperícia pode vir antes da principal. */
    var testes = T.normalizarTestes(b.testes);
    if (testes) ficha.testes = testes;
    T.ligar(ficha, primeiroAtributo);

    /* ---- inventário ---- */
    var inv = (b.inventario && typeof b.inventario === "object") ? b.inventario : {};
    ficha.inventario = {
      limite: Math.max(0, U.numero(inv.limite, 0)),
      itens: lista(inv.itens).map(normalizarItem).filter(Boolean),
    };

    /* ---- anotações ---- */
    var an = (b.anotacoes && typeof b.anotacoes === "object") ? b.anotacoes : {};
    ficha.anotacoes = {
      pastas: lista(an.pastas).map(normalizarPasta).filter(Boolean),
      soltas: lista(an.soltas).map(normalizarNota).filter(Boolean),
    };

    /* ---- retratos (schema 36) ----
       Sem o campo, null: a ficha mostra a foto de sempre. */
    ficha.retratos = normalizarRetratos(b.retratos);

    /* ---- os blocos dos sistemas (Ordem, Oblívio…) ----
       Cada bloco é montado quando a ficha É daquele sistema. Mas ele é
       PRESERVADO sempre que existir no que veio: uma ficha universal
       que um dia foi de Ordem não perde as escolhas por causa de uma
       leitura — perder dado em silêncio é o contrário do que esta
       função existe para fazer. E numa página sem o motor do sistema, o
       bloco fica como veio, em vez de sumir. */
    sistemasComBloco().forEach(function (sistema) {
      var chave = sistema.ficha.bloco;
      if (ficha.tipoFicha === sistema.id || b[chave]) ficha[chave] = normalizarBloco(sistema, b[chave]);
    });

    /* ---- campos personalizados ---- */
    ficha.camposCustomizados = lista(b.camposCustomizados).map(normalizarCampo).filter(Boolean);

    /* ---- progressão personalizada (schema 41) ----
       Só existe quando há o bloco. Numa página sem o motor, passa como
       veio — nunca some numa gravação. */
    if (b.progressao && typeof b.progressao === "object") {
      var progressao = global.RAMAProgressao ? global.RAMAProgressao.normalizarBloco(b.progressao) : U.copiar(b.progressao);
      if (progressao) ficha.progressao = progressao;
    }

    /* ---- habilidades (schema 2) ----
       Ficha gravada antes desta versão não tem o campo. Ela recebe uma
       árvore vazia e abre normalmente — nenhuma migração manual, nenhum
       aviso, nenhuma célula editada à mão. */
    ficha.habilidades = global.RAMAHabilidades.normalizarArvore(b.habilidades);
    atualizarEfeitosDeHabilidades(ficha);

    /* ---- rituais (schema 2) ----
       O schema gravado decide se os campos do ritual precisam migrar:
       ficha de 7 ou menos tem o texto longo em `efeito`. */
    ficha.rituais = normalizarRituais(b.rituais, {
      deSchemaAntigo: U.inteiro(b.schemaVersion, 0) > 0 && U.inteiro(b.schemaVersion, 0) < 8,
    });

    ficha.modulos = normalizarModulos(b.modulos);
    ficha.aliados = global.RAMACriaturas.normalizarAliados(b.aliados);
    ficha.aparencia = normalizarAparencia(b.aparencia, ficha.tipoFicha);
    /* O histórico protegido (js/registros.js): só existe quando há registro.
       Sem o módulo, passa como veio — nunca some numa gravação. */
    var registros = global.RAMARegistros ? global.RAMARegistros.normalizarLista(b.registrosDoSistema) : lista(b.registrosDoSistema);
    if (registros.length) ficha.registrosDoSistema = registros;
    /* Ausente fica ausente (todos ligados); vazio fica vazio. */
    var sup = normalizarSuplementos(b.suplementos, ficha.tipoFicha);
    if (sup) ficha.suplementos = sup;

    return ficha;
  }

  /* O índice das habilidades com efeitos de Ordem no bloco `ordem` (o
     motor de Ordem calcula só com o bloco). Refeito da árvore; sem
     nenhuma, o campo nem existe. */
  function atualizarEfeitosDeHabilidades(ficha) {
    var HO = global.RAMAOrdemHomebrew;
    if (!ficha || !ficha.ordem || typeof ficha.ordem !== "object" || !HO || !HO.efeitosDaArvore) return;
    var idx = HO.efeitosDaArvore(ficha.habilidades);
    if (idx.length) ficha.ordem.efeitosDeHabilidades = idx;
    else delete ficha.ordem.efeitosDeHabilidades;
  }

  /* A seleção de suplementos da ficha (v6.1): null quando ausente. Com o
     cadastro carregado, só ids conhecidos do sistema; sem ele, guarda os
     textos como vieram (nunca descarta em silêncio). */
  function normalizarSuplementos(bruto, tipo) {
    if (!Array.isArray(bruto)) return null;
    var SUP = global.RAMASuplementos;
    if (SUP) return SUP.normalizarSelecao(tipo, bruto);
    return bruto.filter(function (v, i, t) { return typeof v === "string" && v.length <= 60 && t.indexOf(v) === i; }).slice(0, 40);
  }

  function normalizarRituais(bruto, opcoes) {
    var o = opcoes || {};
    var b = (bruto && typeof bruto === "object") ? bruto : {};
    var rotulosBrutos = (b.rotulos && typeof b.rotulos === "object") ? b.rotulos : {};

    /* Junto com o texto, o RÓTULO personalizado de "Efeito" também
       migra para "Descrição": quem chamava o texto longo de "O que faz"
       continua vendo "O que faz" no mesmo lugar. */
    if (o.deSchemaAntigo && !U.aparar(rotulosBrutos.descricao) && U.aparar(rotulosBrutos.efeito)) {
      var copia = {};
      Object.keys(rotulosBrutos).forEach(function (k) { copia[k] = rotulosBrutos[k]; });
      copia.descricao = rotulosBrutos.efeito;
      copia.efeito = "";
      rotulosBrutos = copia;
    }

    var rotulos = {};
    CAMPOS_RITUAL.forEach(function (campo) {
      /* Rótulo em branco voltaria a seção para uma coluna sem nome;
         nesse caso o padrão volta a valer. */
      rotulos[campo] = U.aparar(rotulosBrutos[campo], 40) || ROTULOS_RITUAL_PADRAO[campo];
    });

    return {
      rotuloSecao: U.aparar(b.rotuloSecao, 40) || ROTULO_SECAO_RITUAIS,
      rotulos: rotulos,
      itens: lista(b.itens).map(function (r) { return normalizarRitual(r, o); }).filter(Boolean),
    };
  }

  function normalizarRitual(bruto, opcoes) {
    if (!bruto || typeof bruto !== "object") return null;
    var nome = U.aparar(bruto.nome, 120);
    if (!nome) return null;

    var b = migrarCamposDoRitual(bruto, opcoes);
    var ritual = { id: b.id || U.uuid(), nome: nome };
    CAMPOS_RITUAL.forEach(function (campo) {
      ritual[campo] = U.aparar(b[campo], campo === CAMPO_LONGO_RITUAL ? 8000 : 200);
    });
    /* Ler NUNCA troca id: é o mesmo registro voltando da planilha, de
       um arquivo importado ou de uma edição salva. Um ritual gravado
       antes de as versões existirem sai daqui com a Normal em branco, e
       a normalização seguinte não acrescenta uma segunda. */
    ritual.versoes = normalizarVersoesRitual(b.versoes);
    aplicarExtrasDoRitual(ritual, b);
    var adicionadoEm = U.carimbo(b.adicionadoEm);
    if (adicionadoEm) ritual.adicionadoEm = adicionadoEm;
    return ritual;
  }

  /* O rastro da origem e o bloco `ordem` do ritual — os dois só existem
     quando existem: um ritual escrito à mão não ganha campo novo. */
  function aplicarExtrasDoRitual(ritual, bruto) {
    var catalogo = U.aparar(bruto.origemCatalogoId, 80);
    if (catalogo) ritual.origemCatalogoId = catalogo;
    var homebrew = U.aparar(bruto.origemHomebrewId, 80);
    if (homebrew) ritual.origemHomebrewId = homebrew;
    /* v6.11: só o vínculo VISUAL com um ritual oficial (o símbolo), para
       as cópias que vêm da Homebrew — que não guardam origemCatalogoId,
       porque ele conta nas regras de aquisição. Nada além da imagem lê
       este campo. */
    var simbolo = U.aparar(bruto.simboloCatalogoId, 80);
    if (simbolo && /^[a-z0-9]+\.ritual\.[a-z0-9.-]+$/.test(simbolo)) ritual.simboloCatalogoId = simbolo;
    /* v2.32: regras gerais, notas e fonte, à parte da descrição. Só
       existe quando tem texto: ritual antigo não ganha campo novo. */
    var complemento = U.aparar(bruto.complemento, 8000);
    if (complemento) ritual.complemento = complemento;

    if (bruto.ordem && typeof bruto.ordem === "object") {
      var dados = global.RAMAOrdemRituais
        ? global.RAMAOrdemRituais.normalizarDados(bruto.ordem)
        : JSON.parse(JSON.stringify(bruto.ordem));
      if (dados) ritual.ordem = dados;
    }
    /* v5.1: a fonte corrigida de um ritual do catálogo (Barganha Insana:
       Extra, marca-página) — o mesmo ritual, só a fonte exibida. */
    if (global.RAMAOrdemRituais && global.RAMAOrdemRituais.corrigirFonteDoCatalogo) {
      global.RAMAOrdemRituais.corrigirFonteDoCatalogo(ritual);
    }
  }

  /* v2.13 → v2.14: o texto longo do ritual saiu de `efeito` para
     `descricao`, e `efeito` passou a guardar a linha "Efeito:" do livro
     (o que o ritual cria ou invoca). A troca acontece só quando a ficha
     vem de um schema anterior: assim um ritual novo, com a linha do
     livro preenchida e sem descrição, não tem o campo movido.

     Nada é apagado: o texto continua na ficha, com o rótulo
     "Descrição". Uma aba aberta na versão anterior recusa a ficha pelo
     schemaVersion e pede para recarregar, em vez de gravar por cima. */
  function migrarCamposDoRitual(bruto, opcoes) {
    var o = opcoes || {};
    if (!o.deSchemaAntigo) return bruto;
    if (U.aparar(bruto.descricao) || !U.aparar(bruto.efeito)) return bruto;
    var copia = {};
    Object.keys(bruto).forEach(function (k) { copia[k] = bruto[k]; });
    copia.descricao = bruto.efeito;
    copia.efeito = "";
    return copia;
  }

  function lista(v) { return Array.isArray(v) ? v : []; }

  function normalizarAtributo(a, contagemSoDaFormula) {
    if (!a || typeof a !== "object") return null;
    var nome = U.aparar(a.nome, 40);
    if (!nome) return null;
    var formula = D.guardarFormula(a.formula);
    var contagem = D.contagemValida(a.contagem === undefined || (contagemSoDaFormula && !formula) ? "maior" : a.contagem);
    var regras = T.normalizarRegras(a.regras);
    var atributo = {
      id: a.id || U.uuid(),
      natureza: NATUREZA.ROLAVEL,
      nome: nome,
      sigla: (U.aparar(a.sigla, 6) || nome.slice(0, 3)).toUpperCase(),
      valor: U.inteiro(a.valor, 0),
      dado: D.normalizar(a.dado) || DADO_PADRAO,
      /* v7.1 (schema 33): guardada como foi escrita, mesmo com erro — a
         rolagem é que recusa. Sem o campo, "maior": o dado do atributo
         (2d20) sempre valeu o maior. */
      formula: formula,
      contagem: contagem,
    };
    if (regras.length) atributo.regras = regras;
    return atributo;
  }

  function normalizarStatus(s) {
    if (!s || typeof s !== "object") return null;
    var nome = U.aparar(s.nome, 40);
    if (!nome) return null;
    var maximo = Math.max(0, U.inteiro(s.maximo, 0));
    var atual = U.inteiro(s.atual, 0);
    return {
      id: s.id || U.uuid(),
      nome: nome,
      /* O atual não passa do máximo nem cai abaixo de zero — a não ser
         que o máximo seja 0, que é o estado "ainda não configurado" e
         não deve zerar o que a pessoa já anotou. */
      atual: maximo > 0 ? U.limitar(atual, 0, maximo) : Math.max(0, atual),
      maximo: maximo,
    };
  }

  function normalizarPericia(p, idsAtributo, padrao) {
    if (!p || typeof p !== "object") return null;
    var nome = U.aparar(p.nome, 60);
    if (!nome) return null;

    var permitidos = lista(p.atributosPermitidos)
      .filter(function (id) { return idsAtributo.indexOf(id) >= 0; });

    /* v2.43: `null` explícito é "sem atributo" — a perícia rola pela
       fórmula. Só o id que sumiu (ou que nunca veio) é religado. */
    var semAtributo = p.atributoId === null;
    var atributoId = idsAtributo.indexOf(p.atributoId) >= 0 ? p.atributoId : null;
    if (!atributoId && !semAtributo) atributoId = permitidos[0] || padrao;

    return Object.assign({
      id: p.id || U.uuid(),
      natureza: NATUREZA.DEPENDENTE,
      nome: nome,
      atributoId: atributoId,
      atributosPermitidos: permitidos.length > 1 ? permitidos : undefined,
      bonus: U.inteiro(p.bonus, 0),
      bonusTemporario: U.inteiro(p.bonusTemporario, 0),
      dadosExtras: lista(p.dadosExtras).map(normalizarDadoExtra).filter(Boolean),
      /* Guardada como foi escrita (até o limite), mesmo com erro: quem
         digitou conserta, a ficha não apaga. A rolagem é que recusa. */
      formula: D.guardarFormula(p.formula),
      contagem: D.contagemValida ? D.contagemValida(p.contagem === undefined ? "soma" : p.contagem) : "soma",
    }, T.extrasDaPericia(p));
  }

  function normalizarCampoDeDefesa(c) {
    if (!c || typeof c !== "object") return null;
    var nome = U.aparar(c.nome, 40);
    if (!nome) return null;
    return { id: c.id || U.uuid(), nome: nome, valor: Math.max(-999, Math.min(999, U.inteiro(c.valor, 0))) };
  }

  function normalizarDadoExtra(m) {
    if (!m || typeof m !== "object") return null;
    var dado = D.normalizar(m.dado);
    if (!dado) return null;
    return {
      id: m.id || U.uuid(),
      operacao: m.operacao === "-" ? "-" : "+",
      dado: dado,
    };
  }

  function normalizarItem(i) {
    if (!i || typeof i !== "object") return null;
    var tipo = TIPOS_ITEM.indexOf(i.tipo) >= 0 ? i.tipo : "item";
    var item = criarItem(tipo, i);
    /* criarItem gera id novo; um item que já tinha id mantém o seu, ou
       referências dentro da ficha apontariam para o nada. */
    if (i.id) item.id = i.id;
    return item;
  }

  function normalizarPasta(p) {
    if (!p || typeof p !== "object") return null;
    return {
      id: p.id || U.uuid(),
      nome: U.aparar(p.nome, 60) || "Pasta",
      notas: lista(p.notas).map(normalizarNota).filter(Boolean),
    };
  }

  function normalizarNota(n) {
    if (!n || typeof n !== "object") return null;
    var agora = U.agoraISO();
    return {
      id: n.id || U.uuid(),
      titulo: U.aparar(n.titulo, 120) || "Anotação",
      conteudo: U.aparar(n.conteudo, 20000),
      /* Schema 36: as imagens da nota, por ref (PERSONAGENS_IMAGENS). */
      imagens: normalizarImagensDaNota(n.imagens),
      criadoEm: U.paraData(n.criadoEm) ? new Date(n.criadoEm).toISOString() : agora,
      atualizadoEm: U.paraData(n.atualizadoEm) ? new Date(n.atualizadoEm).toISOString() : agora,
    };
  }

  /* As refs de imagem são escolhidas pela tela (U.uuid) e conferidas no
     servidor pelo mesmo formato. */
  var REF_DE_IMAGEM = /^[A-Za-z0-9_-]{6,64}$/;
  var MAX_IMAGENS_POR_NOTA = 12;
  var POSICOES_DE_RETRATO = ["normal", "machucado", "enlouquecendo"];
  var MAX_CONJUNTOS = 12;

  function refValida(r) { return typeof r === "string" && REF_DE_IMAGEM.test(r) ? r : ""; }

  function normalizarImagensDaNota(v) {
    var vistas = {};
    return lista(v).map(function (i) {
      var ref = refValida(i && i.ref);
      if (!ref || vistas[ref]) return null;
      vistas[ref] = true;
      return { ref: ref, legenda: U.aparar(i.legenda, 140) };
    }).filter(Boolean).slice(0, MAX_IMAGENS_POR_NOTA);
  }

  function normalizarRetratos(r) {
    if (!r || typeof r !== "object") return null;
    var vistos = {};
    var conjuntos = lista(r.conjuntos).map(function (c) {
      if (!c || typeof c !== "object") return null;
      var id = refValida(c.id) || U.uuid();
      if (vistos[id]) return null;
      vistos[id] = true;
      var p = c.posicoes && typeof c.posicoes === "object" ? c.posicoes : {};
      var posicoes = {};
      POSICOES_DE_RETRATO.forEach(function (k) { posicoes[k] = refValida(p[k]); });
      return { id: id, nome: U.aparar(c.nome, 60) || "Conjunto", posicoes: posicoes };
    }).filter(Boolean).slice(0, MAX_CONJUNTOS);
    if (!conjuntos.length) return null;
    var ativo = conjuntos.some(function (c) { return c.id === r.ativo; }) ? r.ativo : conjuntos[0].id;
    return {
      v: 1,
      ativo: ativo,
      modo: r.modo === "fixo" ? "fixo" : "auto",
      fixo: POSICOES_DE_RETRATO.indexOf(r.fixo) >= 0 ? r.fixo : "normal",
      conjuntos: conjuntos,
    };
  }

  function normalizarCampo(c) {
    if (!c || typeof c !== "object") return null;
    var nome = U.aparar(c.nome, 60);
    if (!nome) return null;
    var natureza = NATUREZAS_DE_CAMPO.indexOf(c.natureza) >= 0 ? c.natureza : NATUREZA.INFORMACAO;
    var campo = { id: c.id || U.uuid(), natureza: natureza, nome: nome };
    function limitado(v, padrao) {
      if (v === null || v === undefined || v === "") return padrao;
      return Math.max(-99999, Math.min(99999, U.inteiro(v, padrao === null ? 0 : padrao)));
    }
    if (natureza === NATUREZA.ROLAVEL) {
      campo.valor = U.inteiro(c.valor, 0);
      campo.dado = D.normalizar(c.dado) || DADO_PADRAO;
    } else if (natureza === NATUREZA.FORMULA) {
      campo.formula = D.guardarFormula(c.formula);
    } else if (natureza === NATUREZA.CONTADOR) {
      /* Mínimo e máximo opcionais (null: sem limite), como em Ordem. */
      campo.minimo = limitado(c.minimo, null);
      campo.maximo = limitado(c.maximo, null);
      if (campo.minimo !== null && campo.maximo !== null && campo.maximo < campo.minimo) campo.maximo = campo.minimo;
      campo.valor = limitado(c.valor, campo.minimo !== null ? campo.minimo : 0);
      if (campo.minimo !== null) campo.valor = Math.max(campo.minimo, campo.valor);
      if (campo.maximo !== null) campo.valor = Math.min(campo.maximo, campo.valor);
    } else if (natureza === NATUREZA.RECURSO) {
      campo.maximo = Math.max(0, limitado(c.maximo, 0));
      campo.valor = Math.max(0, Math.min(campo.maximo, limitado(c.valor, campo.maximo)));
    } else if (natureza === NATUREZA.MARCADOR) {
      campo.marcado = c.marcado === true;
    } else {
      campo.valor = U.aparar(c.valor, 2000);
    }
    return campo;
  }

  /* =================================================================
     CONSULTAS DE APOIO
     ================================================================= */

  /* Rolar, prever e compor moram em js/testes-universais.js; aqui ficam os
     nomes que o resto do site já usa. */

  /* O atributo que a perícia usa (numa subperícia, o que ela herda). */
  function atributoDaPericia(ficha, pericia) {
    if (!ficha || !pericia) return null;
    return T.compor(ficha, pericia).atributo;
  }

  /* Bônus total mostrado ao lado da perícia: fixo + temporário, com o que
     ela herda e o que as regras definem. Os dados não entram — eles não
     são um número até rolarem. Sem a ficha, só o da própria perícia. */
  function bonusDaPericia(pericia, ficha) {
    if (ficha) return T.bonusTotal(T.compor(ficha, pericia));
    return U.inteiro(pericia.bonus, 0) + U.inteiro(pericia.bonusTemporario, 0);
  }

  /* O valor de "@FOR" numa fórmula: a sigla do atributo (sem diferença
     de maiúsculas) ou, se não houver, o nome dele. */
  function valorDeReferencia(ficha, nome) {
    var achado = T.acharAtributo(ficha, nome);
    if (achado) return U.inteiro(achado.valor, 0);
    /* Os eixos e contadores da progressão personalizada (schema 41). */
    var P = global.RAMAProgressao;
    return P && ficha && ficha.progressao ? P.valorDeReferencia(ficha, nome) : undefined;
  }

  function temFormula(pericia) { return !!(pericia && U.aparar(pericia.formula)); }

  /* Troca um nome por outro em todas as fórmulas, em qualquer forma: @FOR,
     rolar(@FOR), ultimo(@FOR). É troca de TEXTO: quem renomeia um atributo
     usa T.reescrever, que segue a identidade dele. Devolve quantas
     mudaram. */
  function renomearReferencia(ficha, antiga, nova) {
    var mudou = 0;
    T.formulas(ficha).forEach(function (x) {
      var f = D.trocarReferencia(x.onde[x.chave], antiga, nova);
      if (f !== x.onde[x.chave]) { x.onde[x.chave] = f; mudou++; }
    });
    return mudou;
  }

  /* As perícias, os padrões e os outros atributos cuja fórmula (ou regra)
     cita um atributo — a referência que VALE ele, pela sigla ou pelo nome:
     com a sigla repetida, a de outro não conta. */
  function formulasQueUsam(ficha, atributo) {
    var nomes = T.nomesDe(ficha);
    return T.formulas(ficha).filter(function (x) {
      if (x.dono.id === atributo.id) return false;
      var cita = false;
      D.mapearReferencias(x.onde[x.chave], function (n) { var d = T.donoDe(nomes, n); if (d && d.id === atributo.id) cita = true; return null; });
      return cita;
    }).map(function (x) { return x.dono; }).filter(function (d, i, l) { return l.indexOf(d) === i; });
  }

  function resumoDeStatus(status) {
    var maximo = U.inteiro(status.maximo, 0);
    var atual = U.inteiro(status.atual, 0);
    if (maximo <= 0) return { porcentagem: 0, nivel: "indefinido" };
    var p = U.limitar(Math.round((atual / maximo) * 100), 0, 100);
    var nivel = p <= 25 ? "critico" : (p <= 50 ? "baixo" : "normal");
    return { porcentagem: p, nivel: nivel };
  }

  global.RAMAFicha = {
    atualizarEfeitosDeHabilidades: atualizarEfeitosDeHabilidades,
    MODULOS: MODULOS,
    MODULOS_OPCIONAIS: MODULOS_OPCIONAIS,
    normalizarModulos: normalizarModulos,
    MODOS_DE_PERICIA: MODOS_DE_PERICIA,
    normalizarOrganizacao: normalizarOrganizacao,
    moduloAtivo: moduloAtivo,
    VERSAO_SCHEMA: VERSAO_SCHEMA,
    TIPOS_FICHA: TIPOS_FICHA,
    TIPO_FICHA_PADRAO: TIPO_FICHA_PADRAO,
    tipoDeFicha: tipoDeFicha,
    sistemaDe: sistemaDe,
    sistemaConhecido: sistemaConhecido,
    ehDoSistema: ehDoSistema,
    ehDeOrdem: ehDeOrdem,
    ehDeOblivio: ehDeOblivio,
    NATUREZA: NATUREZA,
    TIPOS_ITEM: TIPOS_ITEM,
    DADO_PADRAO: DADO_PADRAO,
    ATRIBUTOS_PADRAO: ATRIBUTOS_PADRAO,
    PERICIAS_PADRAO: PERICIAS_PADRAO,

    CAMPOS_RITUAL: CAMPOS_RITUAL,
    CAMPO_LONGO_RITUAL: CAMPO_LONGO_RITUAL,
    ROTULOS_RITUAL_PADRAO: ROTULOS_RITUAL_PADRAO,
    MAX_ROLAGENS_VERSAO: MAX_ROLAGENS_VERSAO,
    TIPOS_DE_ROLAGEM: TIPOS_DE_ROLAGEM,
    CATEGORIA_VAZIA: CATEGORIA_VAZIA,

    criarFicha: criarFicha,
    criarRitual: criarRitual,
    criarVersaoRitual: criarVersaoRitual,
    normalizarVersoesRitual: normalizarVersoesRitual,
    versoesComDano: versoesComDano,
    versoesComRolagem: versoesComRolagem,
    rolagensDaVersao: rolagensDaVersao,
    NOME_VERSAO_PADRAO: NOME_VERSAO_PADRAO,
    MAX_VERSOES_RITUAL: MAX_VERSOES_RITUAL,
    rituaisVazios: rituaisVazios,
    normalizarRituais: normalizarRituais,
    normalizarRitual: normalizarRitual,
    chaveDeCategoria: chaveDeCategoria,
    categoriasDe: categoriasDe,
    itemNaCategoria: itemNaCategoria,
    criarAtributo: criarAtributo,
    criarStatus: criarStatus,
    criarItem: criarItem,
    criarPasta: criarPasta,
    criarNota: criarNota,
    normalizarRetratos: normalizarRetratos,
    normalizarImagensDaNota: normalizarImagensDaNota,
    refDeImagemValida: refValida,
    POSICOES_DE_RETRATO: POSICOES_DE_RETRATO,
    MAX_IMAGENS_POR_NOTA: MAX_IMAGENS_POR_NOTA,
    MAX_CONJUNTOS_DE_RETRATO: MAX_CONJUNTOS,
    criarCampo: criarCampo,
    normalizarCampo: normalizarCampo,

    normalizarFicha: normalizarFicha,
    normalizarItem: normalizarItem,

    pesoAtual: pesoAtual,
    defesaDeArmaduras: defesaDeArmaduras,
    todasAsNotas: todasAsNotas,
    acharNota: acharNota,
    atributoDaPericia: atributoDaPericia,
    bonusDaPericia: bonusDaPericia,
    valorDeReferencia: valorDeReferencia,
    temFormula: temFormula,
    rolarPericia: T.rolarPericia,
    previaDaPericia: T.previaDaPericia,
    renomearReferencia: renomearReferencia,
    formulasQueUsam: formulasQueUsam,
    rolarAtributo: T.rolarAtributo,
    previaDoAtributo: T.previaDoAtributo,
    resumoDeStatus: resumoDeStatus,
    rotuloDoTipo: rotuloDoTipo,
  };
})(typeof window !== "undefined" ? window : globalThis);
