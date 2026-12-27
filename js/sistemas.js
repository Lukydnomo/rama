/* =====================================================================
   R.A.M.A. — sistemas.js
   O registro central dos sistemas de RPG (v2.26; capacidades na v4.0).

   O R.A.M.A. é a plataforma; cada sistema é um módulo dela, do mesmo
   nível dos outros. Nenhum é o padrão: Ordem Paranormal, Oblívio e
   Universal entram aqui do mesmo jeito, e um sistema novo entra
   acrescentando uma entrada em SISTEMAS (e a mesma em
   backend/Sistemas.gs — testes/sistemas-backend.js confere).

   A interface pergunta AQUI que comportamento um sistema tem — que abas
   a ficha mostra, que bloco de regras ela carrega, que ferramentas e
   mecânicas uma campanha dele oferece —, em vez de testar "ordem" ou
   "universal" por conta própria.

   O que cada entrada declara:
     ficha.bloco         a chave do bloco de regras dentro da ficha
                         (`ficha.ordem`, `ficha.oblivio`); sem bloco, a
                         ficha usa só o núcleo do modelo (Universal).
     ficha.motor         o módulo global que normaliza o bloco e cria o
                         vazio (`normalizar`, `fichaVazia`). Sem ele na
                         página, o bloco é PRESERVADO como veio.
     ficha.abas          as abas da ficha, cada uma com a seção global
                         que a desenha.
     ficha.blocoSuperior a seção do bloco fixo acima das abas.
                         Cada aba pode ter `grupo` (v6.4): a tira separa
                         visualmente uma aba da anterior quando o grupo muda.
     ficha.resumo        o resumo que a mesa lê sem abrir a ficha: o campo
                         e a função do motor que o calcula antes de gravar.
     ficha.modoSoNaFaixa  trocar de modo não abre o aviso flutuante: a
                         faixa e o seletor dizem, e o leitor de tela ouve.
     ficha.modulosConfiguraveis  o modelo deixa ligar e desligar abas.
     ficha.periciasPadrao  nasce com a lista de perícias do modelo.
     ficha.pontos        o que a escolha do tipo de ficha diz do sistema.
     campanha.mestre     como o sistema chama quem conduz a mesa.
     campanha.ferramentas  ferramentas de mesa que o sistema usa sempre:
                         'combate' (o rastreador do núcleo) e as dele.
     campanha.mecanicas  mecânicas opcionais que o mestre liga e desliga.

   Três casos, separados de propósito:
   - CONHECIDO: um id da lista.
   - ANTIGO: registro sem o identificador — anterior ao campo. Cada tipo
     de registro tem a SUA regra de compatibilidade, explícita aqui e
     igual à do servidor, e ela vale só para os antigos (registro novo
     sempre diz o sistema):
       ficha sem tipoFicha     → SISTEMA_DAS_FICHAS_ANTIGAS (Universal,
                                 o único modelo antes do campo);
       campanha sem `sistema`  → sistemaDeCampanhaAntiga (Ordem, ou
                                 Oblívio se a mesa da v3.0 estava ligada).
   - DESCONHECIDO: um id que esta versão não conhece (uma versão futura,
     um arquivo de fora). Não some, não vira outro sistema e nada é
     gravado por causa dele: aparece como "Sistema não reconhecido", com
     o identificador ao lado.

   Classificar não converte ficha nem campanha nenhuma.
   ===================================================================== */

(function (global) {
  "use strict";

  /* `capa`: o caminho (a partir da raiz do site) de uma miniatura da capa
     do livro do sistema, usada pelo componente de capa (js/capa-sistema.js).
     Sem capa, o componente desenha uma lombada com o nome — nunca uma
     capa inventada. */
  var SISTEMAS = [
    {
      id: "ordem", nome: "Ordem Paranormal", curto: "Ordem",
      resumo: "A ficha do sistema, com as regras dos livros.",
      capa: "assets/sistemas/ordem-capa.webp", capaAlt: "Capa de Ordem Paranormal: um livro de couro escuro com o símbolo dos cinco elementos em dourado",
      ficha: {
        bloco: "ordem", motor: "RAMAOrdemRegras", periciasPadrao: true,
        resumo: { campo: "resumoRecursos", calcular: "resumoDeRecursos" },
        pontos: [
          "Criação guiada passo a passo",
          "PV, PE, Sanidade, Defesa e carga calculados",
          "Catálogo de origens, classes e trilhas com página do livro",
          "Regras opcionais do Sobrevivendo ao Horror",
        ],
        blocoSuperior: "RAMASecaoOrdemGeral",
        abas: [
          /* v6.4: pela frequência de uso — jogo, consulta do personagem,
             preparação. `grupo` só separa a tira visualmente. */
          { chave: "geral",        rotulo: "Geral",       secao: "RAMASecaoOrdemGeral", grupo: "jogo" },
          { chave: "pericias",     rotulo: "Perícias",    secao: "RAMASecaoOrdemPericias", grupo: "jogo" },
          { chave: "habilidades",  rotulo: "Habilidades", secao: "RAMASecaoOrdemHabilidades", grupo: "personagem" },
          { chave: "rituais",      rotulo: "Rituais",     secao: "RAMASecaoRituais", rotuloDaSecao: true, grupo: "personagem" },
          { chave: "inventario",   rotulo: "Inventário",  secao: "RAMASecaoInventario", grupo: "personagem" },
          { chave: "anotacoes",    rotulo: "Anotações",   secao: "RAMASecaoAnotacoes", independente: true, grupo: "personagem" },
          { chave: "aliados",      rotulo: "Aliados",     secao: "RAMASecaoAliados", grupo: "personagem" },
          { chave: "progressao",   rotulo: "Progressão",  secao: "RAMASecaoOrdemProgressao", grupo: "preparo" },
          { chave: "regras",       rotulo: "Regras",      secao: "RAMASecaoOrdemRegras", grupo: "preparo" },
        ],
      },
      campanha: {
        mestre: "Mestre",
        descricao: "Combate com condições e efeitos contados por turno, recursos de PV, PE e Sanidade no painel da mesa e as mecânicas dos Arquivos Secretos.",
        ferramentas: ["combate", "condicoes", "sincronia"],
        mecanicas: [
          { chave: "hexatombe", nome: "Hexatombe", fonte: "Arquivos Secretos 2",
            texto: "O ritual de seis dias: equipes, sacrifícios, base, consumo, encontros e a Lua de Sangue. Ligada, a aba Hexatombe aparece para você e para os jogadores (cada um vê só o que é dele)." },
          { chave: "hacking", nome: "Hacking", fonte: "Arquivos Secretos 4",
            texto: "Cenas de hacking com turnos, pontos de segurança e dados virtuais. Ligada, a aba Hacking aparece para você e para os jogadores." },
          { chave: "perigos", nome: "Perigos complexos", fonte: "Arquivos Secretos 5",
            texto: "Cenas de ação que não são combate — explosão, fuga de horda, naufrágio, prédio tomado, chuva de Sangue — com rodadas, sucessos e falhas guardados entre sessões. Ligada, a aba Perigos aparece para você e para os jogadores (cada um vê os perigos em que está)." },
          { chave: "viagens", nome: "Viagens nas estradas", fonte: "Arquivos Secretos 11",
            texto: "Viagens com itinerário, veículos, navegação, encontros aleatórios e acidentes. Ligada, a aba Viagens aparece para você e para os jogadores (cada um vê só o que foi liberado)." },
        ],
      },
    },
    {
      /* v9.0: sistema À PARTE de "ordem" (1ª edição) — nada de lá é
         convertido, herdado ou migrado. A arte é vertical (9:16): a capa
         usa encaixe sem corte (`capaEncaixe: "conter"`). */
      id: "ordem2", nome: "Ordem Paranormal RPG II", curto: "Ordem II", edicao: "Experimental",
      capa: "assets/sistemas/ordem2-capa.webp", capaEncaixe: "conter",
      capaAlt: "Arte de Ordem Paranormal RPG II: o título em letras claras com brilho azulado e um II grande ao fundo, sobre um fundo escuro com partículas",
      resumo: "Experimental: os playtests Alpha e Beta — dados por degrau, investigação por pontos de interesse, combate em fases, relações e pavor.",
      ficha: {
        bloco: "ordem2", motor: "RAMAOrdem2",
        resumo: { campo: "resumoOrdem2", calcular: "resumoParaMesa", normalizarAntes: true },
        pontos: [
          "Fichas prontas dos playtests, criação livre e guiada (experimental)",
          "Atributo + perícia por degrau (d4–d12), RA/RB, críticos e pavor",
          "Análise, Ímpeto, Prontidão e as habilidades das fichas, automatizadas",
          "Investigação, combate em três fases, lesões, traumas e relações",
        ],
        blocoSuperior: "RAMASecaoOrdem2",
        abas: [
          { chave: "geral",        rotulo: "Ficha",        secao: "RAMASecaoOrdem2", grupo: "jogo" },
          { chave: "evolucao",     rotulo: "Evolução",     secao: "RAMASecaoOrdem2Evolucao", grupo: "jogo" },
          { chave: "habilidades",  rotulo: "Habilidades",  secao: "RAMASecaoOrdem2Habilidades", grupo: "jogo" },
          { chave: "paranormal",   rotulo: "Paranormal",   secao: "RAMASecaoOrdem2Paranormal", grupo: "jogo" },
          { chave: "investigacao", rotulo: "Investigação", secao: "RAMASecaoOrdem2Investigacao", grupo: "jogo" },
          { chave: "combate",      rotulo: "Combate",      secao: "RAMASecaoOrdem2Combate", grupo: "jogo" },
          { chave: "relacoes",     rotulo: "Relações",     secao: "RAMASecaoOrdem2Relacoes", grupo: "personagem" },
          { chave: "inventario",   rotulo: "Inventário",   secao: "RAMASecaoOrdem2Inventario", grupo: "personagem" },
          { chave: "anotacoes",    rotulo: "Anotações",    secao: "RAMASecaoAnotacoes", independente: true, grupo: "personagem" },
        ],
      },
      campanha: {
        mestre: "Mestre",
        descricao: "A mesa do Mestre de Ordem II: missão e cena, testes pedidos, investigação com pontos de interesse e pistas privadas, combate em fases (ou o conflito simplificado do Alpha), dano, lesões, traumas e pavor — tudo rolado no servidor.",
        ferramentas: ["mesaOrdem2"],
        mecanicas: [],
      },
    },
    {
      id: "oblivio", nome: "Oblívio", curto: "Oblívio",
      resumo: "Personas, Buracos e a Escuridão — o sistema completo do livro.",
      capa: "assets/sistemas/oblivio-capa.webp", capaAlt: "Capa de Oblívio RPG: a marca Oblívio, em branco, sobre fundo escuro",
      ficha: {
        bloco: "oblivio", motor: "RAMAOblivio",
        resumo: { campo: "resumoOblivio", calcular: "resumoParaMesa", normalizarAntes: true },
        pontos: [
          "Criação guiada em 8 passos: Papel, atributos, corpo, equipamento",
          "Corpo em cinco regiões com Estresse, Coragem e Mazelas",
          "Ataques com dados presos às regiões e Proteção do alvo",
          "Mesa da Testemunha: cenas, Farol, Ameaças e Buracos",
        ],
        blocoSuperior: "RAMASecaoOblivio",
        abas: [
          /* "geral" é a Persona, para a aba guardada cair nela. */
          { chave: "geral",        rotulo: "Persona",     secao: "RAMASecaoOblivio" },
          { chave: "testes",       rotulo: "Testes",      secao: "RAMASecaoOblivioTestes" },
          { chave: "habilidades",  rotulo: "Habilidades", secao: "RAMASecaoOblivioHabilidades" },
          { chave: "inventario",   rotulo: "Inventário",  secao: "RAMASecaoOblivioInventario" },
          { chave: "estado",       rotulo: "Estado",      secao: "RAMASecaoOblivioEstado" },
          { chave: "anotacoes",    rotulo: "Anotações",   secao: "RAMASecaoAnotacoes", independente: true },
        ],
      },
      campanha: {
        mestre: "Testemunha",
        descricao: "A mesa da Testemunha: Missão, cenas e Ordem de Ação, fileiras e alcance, Farol, encontros com as 18 Ameaças e a exploração de Buracos.",
        ferramentas: ["oblivio"],
        mecanicas: [],
      },
    },
    {
      id: "vampiro", nome: "Vampiro: A Máscara", curto: "Vampiro", edicao: "V5",
      resumo: "5ª edição (V5): Fome, Humanidade, Disciplinas e a crônica inteira.",
      capa: "assets/sistemas/vampiro-capa.webp", capaAlt: "Capa de Vampiro: A Máscara, 5ª edição: o título em branco sobre um rosto em tons de magenta e vermelho",
      ficha: {
        bloco: "vampiro", motor: "RAMAVampiro",
        resumo: { campo: "resumoVampiro", calcular: "resumoParaMesa", normalizarAntes: true },
        pontos: [
          "Criação guiada em 12 etapas, com clã, Predador e o Mar do Tempo",
          "Dados de Fome, críticos e falhas bestiais, Força de Vontade com escolha",
          "Fome, Humanidade, Máculas, Remorso, frenesi e Compulsões",
          "Disciplinas, Rituais e Alquimia Sangue-Ralo com custos e efeitos",
        ],
        blocoSuperior: "RAMASecaoVampiro",
        abas: [
          { chave: "geral",        rotulo: "Personagem",  secao: "RAMASecaoVampiro" },
          { chave: "disciplinas",  rotulo: "Disciplinas", secao: "RAMASecaoVampiroDisciplinas" },
          { chave: "sangue",       rotulo: "Sangue",      secao: "RAMASecaoVampiroSangue" },
          { chave: "humanidade",   rotulo: "Humanidade",  secao: "RAMASecaoVampiroHumanidade" },
          { chave: "vantagens",    rotulo: "Vantagens",   secao: "RAMASecaoVampiroVantagens" },
          { chave: "experiencia",  rotulo: "Experiência", secao: "RAMASecaoVampiroExperiencia" },
          { chave: "inventario",   rotulo: "Equipamento", secao: "RAMASecaoVampiroEquipamento" },
          { chave: "anotacoes",    rotulo: "Anotações",   secao: "RAMASecaoAnotacoes", independente: true },
        ],
      },
      campanha: {
        mestre: "Narrador",
        descricao: "A crônica do Narrador: sessões, noites e cenas, Princípios, coterie e Domínio, Mapa de Relacionamentos, conflitos, caçadas e PNs.",
        ferramentas: ["cronica"],
        mecanicas: [],
      },
    },
    {
      id: "goblins", nome: "Malditos Goblins", curto: "Goblins", edicao: "3ª ed.",
      resumo: "3ª edição: goblins que explodem, dados que explodem e o bando inteiro na mesa.",
      capa: "assets/sistemas/goblins-capa.webp", capaAlt: "Capa de Malditos Goblins: o título em amarelo sobre um bando de goblins verdes de dentes à mostra, com um mago, um guerreiro e uma arqueira ao fundo",
      ficha: {
        bloco: "goblins", motor: "RAMAGoblins",
        resumo: { campo: "resumoGoblins", calcular: "resumoParaMesa", normalizarAntes: true },
        pontos: [
          "Criação guiada, manual ou aleatória, com as tabelas do livro",
          "Dados que explodem no 6, explosão de goblin e Voz Goblin",
          "Ataque, esquiva, bloqueio, munição, recarga e durabilidade",
          "Técnicas, magias, itens mágicos e as cinco adaptações",
        ],
        blocoSuperior: "RAMASecaoGoblins",
        abas: [
          { chave: "geral",       rotulo: "Goblin",      secao: "RAMASecaoGoblins" },
          { chave: "combate",     rotulo: "Combate",     secao: "RAMASecaoGoblinsCombate" },
          { chave: "tecnicas",    rotulo: "Técnicas e magia", secao: "RAMASecaoGoblinsTecnicas" },
          { chave: "inventario",  rotulo: "Equipamento", secao: "RAMASecaoGoblinsEquipamento" },
          { chave: "adaptacoes",  rotulo: "Adaptações",  secao: "RAMASecaoGoblinsAdaptacoes" },
          { chave: "diario",      rotulo: "Diário",      secao: "RAMASecaoGoblinsDiario" },
          { chave: "anotacoes",   rotulo: "Anotações",   secao: "RAMASecaoAnotacoes", independente: true },
        ],
      },
      campanha: {
        mestre: "Mestre",
        descricao: "O Covil do mestre: combate com ordem manual, inimigos do livro, sorteios das tabelas, encontros, Bando Rival, negociação, gerador de masmorra e as ferramentas para jogar sem mestre.",
        ferramentas: ["covil"],
        mecanicas: [],
      },
    },
    {
      id: "brutal", nome: "BRUTAL", curto: "BRUTAL", edicao: "Corte Rápido",
      resumo: "Corte Rápido: slasher com pilhas de dados, Pontos de Tensão e um Assassino nas mãos da Diretora.",
      capa: "assets/sistemas/brutal-capa.webp", capaAlt: "Capa de BRUTAL, Fastplay: o título em vermelho sobre uma ilustração vermelha de uma vítima gritando, cercada de mãos e pregos",
      ficha: {
        bloco: "brutal", motor: "RAMABrutal",
        resumo: { campo: "resumoBrutal", calcular: "resumoParaMesa", normalizarAntes: true },
        pontos: [
          "Os oito Arquétipos do Corte Rápido, com Estilos e Habilidade",
          "Pilha Comum, Pilha de Fuga, Descarte e Marcadores sempre à mão",
          "Testes comuns e Complexos, Sustos e as seis Ações de Encontro",
          "Vantagens, Apegos e Pontos de Tensão com custo e recarga",
        ],
        blocoSuperior: "RAMASecaoBrutal",
        abas: [
          { chave: "geral",      rotulo: "Sobrevivente", secao: "RAMASecaoBrutal" },
          { chave: "thriller",   rotulo: "Thriller",     secao: "RAMASecaoBrutalThriller" },
          { chave: "anotacoes",  rotulo: "Anotações",    secao: "RAMASecaoAnotacoes", independente: true },
        ],
      },
      campanha: {
        mestre: "Diretora",
        descricao: "A Mesa da Diretora: cenas Livre, Suspense e Encontro, a Pilha da Diretora, Pontos de Horror, o Assassino (Bruto, Sangria, Rato, Profeta ou personalizado), testes pedidos, Iniciativa e as ações do Assassino.",
        ferramentas: ["diretora"],
        mecanicas: [],
      },
    },
    {
      id: "tormenta20", nome: "Tormenta20", curto: "T20", edicao: "Jogo do Ano",
      capa: "assets/sistemas/tormenta20-capa.webp", capaAlt: "Capa de Tormenta20, Jogo do Ano: o título em vermelho e dourado sobre um grupo de aventureiros em batalha, com um paladino de armadura erguendo a espada ao centro",
      resumo: "Jogo do Ano: as 17 raças, as 14 classes, magias com aprimoramentos, ameaças por ND e a campanha inteira.",
      ficha: {
        bloco: "tormenta20", motor: "RAMATormenta20",
        resumo: { campo: "resumoTormenta20", calcular: "resumoParaMesa", normalizarAntes: true },
        pontos: [
          "Raças, classes, origens e divindades do Livro Básico, com multiclasse",
          "Atributos por compra de 10 pontos ou 4d6, perícias por ½ nível",
          "Magias com aprimoramentos, sustentadas e limite de PM por fonte",
          "Defesa, carga em espaços, ataques e críticos calculados com as parcelas",
        ],
        blocoSuperior: "RAMASecaoTormenta20",
        abas: [
          { chave: "geral",       rotulo: "Combate",    secao: "RAMASecaoTormenta20", grupo: "jogo" },
          { chave: "pericias",    rotulo: "Perícias",   secao: "RAMASecaoTormenta20Pericias", grupo: "jogo" },
          { chave: "habilidades", rotulo: "Habilidades", secao: "RAMASecaoTormenta20Habilidades", grupo: "personagem" },
          { chave: "magias",      rotulo: "Magias",     secao: "RAMASecaoTormenta20Magias", grupo: "personagem" },
          { chave: "inventario",  rotulo: "Equipamento", secao: "RAMASecaoTormenta20Inventario", grupo: "personagem" },
          { chave: "parceiros",   rotulo: "Parceiros",  secao: "RAMASecaoTormenta20Parceiros", grupo: "personagem" },
          { chave: "progressao",  rotulo: "Progressão", secao: "RAMASecaoTormenta20Progressao", grupo: "preparo" },
          { chave: "anotacoes",   rotulo: "Anotações",  secao: "RAMASecaoAnotacoes", independente: true, grupo: "preparo" },
        ],
      },
      campanha: {
        mestre: "Mestre",
        descricao: "A mesa do Mestre: combate com iniciativa, surpresa e ameaças do livro por ND (cada uma com PV e condições próprias), encontros, desafios e XP, tesouro pelas tabelas com prévia, descanso, perigos complexos e tempo entre aventuras.",
        ferramentas: ["mesaT20"],
        mecanicas: [],
      },
    },
    {
      id: "hda", nome: "Hora de Aventura", curto: "Hora de Aventura", edicao: "Roleplaying Game",
      capa: "assets/sistemas/hda-capa.webp", capaAlt: "Capa de Hora de Aventura, Roleplaying Game: o título com uma espada sobre o céu de Ooo, com Finn erguendo a espada ao centro, Jake, a Princesa Jujuba, o Rei Gelado, Marceline e outros personagens ao redor",
      resumo: "Roleplaying Game: os nove atributos, 182 proezas, 48 ações, estados, magia das oito escolas e a Mesa de Ooo.",
      ficha: {
        bloco: "hda", motor: "RAMAHdA",
        resumo: { campo: "resumoHda", calcular: "resumoParaMesa", normalizarAntes: true },
        pontos: [
          "Criação guiada: atributos 5/4/3 ou alternativa, proezas por espaço e defeito",
          "Rolagens de d6 com magníficos, conversão de 6, reações e pontos de Herói",
          "Estados com duração, capacidade e cancelamento; saúde por tamanho",
          "Magia das oito escolas, poções, experiência e compras com histórico",
        ],
        blocoSuperior: "RAMASecaoHda",
        /* A identidade própria da ficha: o módulo que dá a classe da raiz
           (docs/INTERFACE.md, "Identidade própria"). */
        apresentacao: "RAMAHdATela",
        rolagemLivre: "propria",
        /* A faixa de decisões do topo depende da aba aberta. */
        topoSegueAba: true,
        /* O modo Edição já se diz no seletor (sempre à vista) e na faixa:
           sem um terceiro aviso flutuando por cima dos controles. */
        modoSoNaFaixa: true,
        abas: [
          { chave: "geral",       rotulo: "Aventura",     curto: "Aventura", secao: "RAMASecaoHda", grupo: "jogo" },
          { chave: "proezas",     rotulo: "Proezas",      curto: "Proezas", secao: "RAMASecaoHdaProezas", grupo: "personagem" },
          { chave: "equipamento", rotulo: "Equipamento e magia", curto: "Itens", secao: "RAMASecaoHdaEquipamento", grupo: "personagem" },
          { chave: "personagem",  rotulo: "Personagem e diário", curto: "Diário", secao: "RAMASecaoHdaPersonagem", grupo: "personagem" },
          { chave: "evolucao",    rotulo: "Experiência",  curto: "XP", secao: "RAMASecaoHdaEvolucao", grupo: "preparo" },
          { chave: "anotacoes",   rotulo: "Anotações",    curto: "Notas", secao: "RAMASecaoAnotacoes", independente: true, grupo: "preparo" },
        ],
      },
      campanha: {
        mestre: "Mestre",
        descricao: "A Mesa de Ooo: aventura, sessão e cena, combate com iniciativa, áreas, participantes da ficha e do mestre, ações com reações, magníficos e pontos de Herói, e as notas privadas do mestre.",
        ferramentas: ["mesaHda"],
        mecanicas: [],
      },
    },
    {
      id: "universal", nome: "Universal", curto: "Universal",
      resumo: "O modelo flexível do R.A.M.A., para qualquer sistema.",
      ficha: {
        bloco: "", motor: "", modulosConfiguraveis: true,
        /* O aviso flutuante cobria o Aplicar das janelas de edição. */
        modoSoNaFaixa: true,
        pontos: [
          "Atributos, perícias e status que você define",
          "Seções e rótulos com o nome da sua mesa",
          "Nenhuma regra imposta",
          "O modelo de toda ficha criada antes da escolha de sistema",
        ],
        blocoSuperior: "RAMASecaoGeral",
        abas: [
          { chave: "geral",        rotulo: "Geral",       secao: "RAMASecaoGeral" },
          { chave: "pericias",     rotulo: "Perícias",    secao: "RAMASecaoPericias" },
          { chave: "habilidades",  rotulo: "Habilidades", secao: "RAMASecaoHabilidades" },
          { chave: "rituais",      rotulo: "Rituais",     secao: "RAMASecaoRituais", rotuloDaSecao: true },
          { chave: "inventario",   rotulo: "Inventário",  secao: "RAMASecaoInventario" },
          { chave: "anotacoes",    rotulo: "Anotações",   secao: "RAMASecaoAnotacoes", independente: true },
          { chave: "aliados",      rotulo: "Aliados",     secao: "RAMASecaoAliados" },
          /* Módulo opcional (schema 41): só aparece quando ligado em
             Configurar módulos. */
          { chave: "progressao",   rotulo: "Progressão",  secao: "RAMASecaoProgressao" },
        ],
      },
      campanha: {
        mestre: "Mestre",
        descricao: "A mesa sem regra imposta: combate com ordem, turnos e rodadas, e os status que cada ficha configurou no painel.",
        ferramentas: ["combate"],
        mecanicas: [],
      },
    },
  ];

  /* ---- as regras de compatibilidade (as mesmas de backend/Sistemas.gs) ---- */

  /* Ficha sem tipoFicha: gravada antes do campo existir, quando o modelo
     flexível era o único. */
  var SISTEMA_DAS_FICHAS_ANTIGAS = "universal";

  /* Campanha sem `sistema`: criada antes da v4.0. Só é usada quando o
     servidor ainda não manda o sistema (um backend anterior à v4.0) — o
     servidor novo aplica a mesma regra e manda o resultado. */
  function sistemaDeCampanhaAntiga(campanha) {
    return campanha && campanha.oblivio === true ? "oblivio" : "ordem";
  }

  /* ------------------------------------------------------------------ */

  var porId = {};
  SISTEMAS.forEach(function (s, i) { porId[s.id] = Object.assign({ ordem: i }, s); });

  function idDe(valor) {
    if (valor === undefined || valor === null) return "";
    return String(valor).trim().toLowerCase();
  }

  /* O sistema de um id. Devolve { id, nome, curto, conhecido, antigo,
     ordem, ficha, campanha }. Vazio cai na regra das FICHAS antigas (é o
     uso de sempre desta função: tipoFicha e o `sistema` da listagem de
     personagens); uma desconhecida guarda o próprio id e não tem ficha
     nem campanha declaradas. */
  function de(valor) {
    var id = idDe(valor);
    if (!id) {
      return Object.assign({}, porId[SISTEMA_DAS_FICHAS_ANTIGAS], { conhecido: true, antigo: true });
    }
    if (porId[id]) return Object.assign({}, porId[id], { conhecido: true, antigo: false });
    return {
      id: id,
      nome: "Sistema não reconhecido (" + id + ")",
      curto: id,
      conhecido: false,
      antigo: false,
      ordem: SISTEMAS.length,
      ficha: { bloco: "", motor: "", abas: [] },
      campanha: { mestre: "Mestre", ferramentas: [], mecanicas: [] },
    };
  }

  function conhecido(valor) {
    return !!porId[idDe(valor)];
  }

  /* Os sistemas conhecidos, na ordem de exibição. */
  function lista() {
    return SISTEMAS.map(function (s) { return de(s.id); });
  }

  /* Ordem de exibição: os conhecidos na ordem da lista, depois os
     desconhecidos por id. */
  function comparar(a, b) {
    if (a.ordem !== b.ordem) return a.ordem - b.ordem;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  /* O sistema de uma ficha (pelo tipoFicha que ela diz). */
  function daFicha(ficha) {
    return de(ficha && ficha.tipoFicha);
  }

  /* O sistema de uma campanha, como ler_campanha/listar_campanhas o
     entregam: { id, herdado, sistema }. */
  function daCampanha(campanha) {
    var c = campanha || {};
    var dito = idDe(c.sistema);
    if (dito) return { id: dito, herdado: c.sistemaHerdado === true, sistema: de(dito) };
    var antigo = sistemaDeCampanhaAntiga(c);
    return { id: antigo, herdado: true, sistema: de(antigo) };
  }

  /* As ferramentas e as mecânicas opcionais de um sistema. */
  function temFerramenta(sistemaId, chave) {
    var s = porId[idDe(sistemaId)];
    return !!s && s.campanha.ferramentas.indexOf(chave) >= 0;
  }

  function mecanicas(sistemaId) {
    var s = porId[idDe(sistemaId)];
    return s ? s.campanha.mecanicas.slice() : [];
  }

  /* O sistema dono de uma ferramenta ou mecânica de campanha ('' se for
     do núcleo). */
  function donoDaFerramenta(chave) {
    for (var i = 0; i < SISTEMAS.length; i++) {
      var c = SISTEMAS[i].campanha;
      if (c.ferramentas.indexOf(chave) >= 0) return SISTEMAS[i].id;
      if (c.mecanicas.some(function (m) { return m.chave === chave; })) return SISTEMAS[i].id;
    }
    return "";
  }

  /* O nome de uma ferramenta ou mecânica, para explicar uma troca. */
  var NOMES_DE_FERRAMENTA = {
    combate: "Combate", condicoes: "condições e efeitos por turno", sincronia: "Sincronia Conectiva",
    oblivio: "mesa da Testemunha",
    cronica: "crônica do Narrador",
    covil: "Covil do mestre",
    diretora: "Mesa da Diretora",
    mesaOrdem2: "mesa de Ordem II",
  };
  function nomeDaFerramenta(chave) {
    if (NOMES_DE_FERRAMENTA[chave]) return NOMES_DE_FERRAMENTA[chave];
    for (var i = 0; i < SISTEMAS.length; i++) {
      var m = SISTEMAS[i].campanha.mecanicas.filter(function (x) { return x.chave === chave; })[0];
      if (m) return m.nome;
    }
    return chave;
  }

  /* Os ids de sistema que uma ficha pode ter (js/ficha.js). */
  function idsDeFicha() {
    return SISTEMAS.map(function (s) { return s.id; });
  }

  global.RAMASistemas = {
    SISTEMA_DAS_FICHAS_ANTIGAS: SISTEMA_DAS_FICHAS_ANTIGAS,
    de: de,
    conhecido: conhecido,
    lista: lista,
    comparar: comparar,
    daFicha: daFicha,
    daCampanha: daCampanha,
    sistemaDeCampanhaAntiga: sistemaDeCampanhaAntiga,
    temFerramenta: temFerramenta,
    mecanicas: mecanicas,
    donoDaFerramenta: donoDaFerramenta,
    nomeDaFerramenta: nomeDaFerramenta,
    idsDeFicha: idsDeFicha,
  };
})(typeof window !== "undefined" ? window : globalThis);
