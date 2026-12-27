/* =====================================================================
   R.A.M.A. — Hora de Aventura · as ações (p. 94–117)
   ---------------------------------------------------------------------
   As 48 ações da lista do livro, descritas com palavras próprias:
   tipo, atributo, reação, cooperação, duração de cena, dificuldades,
   efeito do sucesso, usos dos magníficos e o que o R.A.M.A. aplica
   sozinho.

   efeito / falha / magnificos[].efeito (aplicados na resolução):
     alvo: "alvo" (padrão)           quem sofre o teste: os alvos dele. Sem
                                     alvo registrado, o efeito fica para a
                                     mesa — nunca para o autor
           "si"                      o autor
           "outro"                   gente escolhida na hora de destinar
                                     (quem viu o salto, quem segurava...)
           "comensais" | "todos"     cada alvo do teste (come, ouve)
     dosAlvos: true                  o "outro" sai dos alvos do teste, se há
     incluiAutor: true               o "outro" pode ser o próprio autor
     varios: true                    o "outro" aceita mais de uma pessoa
     quantos: "metade" | "todos"     parte dos alvos do teste (comensais)
     dano: n                         níveis de dano (passa pela proteção)
     cura: n                         níveis recuperados
     estado: { chave | escolha: [chaves], duracao, parametro }
     duracao: {...}                  muda a duração do estado do sucesso
     intensidade: n                  soma ao modificador do estado (de:
                                     o estado que outra opção dá)
     cenaSeguinte: true              o estado alcança a cena seguinte
     turnos: n                       +n turnos no estado do sucesso
     remover: [chaves] | "escolher"  tira estados (magico: só os mágicos)
     marcador: { chave, dificuldade } marca do personagem (esquiva)
     item: { bonus, duracao }        objeto temporário (equipar-se)
     narrativo: true                 o resultado é narrado (assistido)
     opcional: { chave, texto, padrao, senao }
                                     o estado do sucesso só vale se a
                                     pessoa confirmar a condição do livro
   emMim: true | "chave de proeza"   o livro deixa escolher a si mesmo
   magnificos[]: { custo, texto, efeito, grupo (exclusivos entre si),
                   repetivel, condicao }
   ===================================================================== */

(function (global) {
  "use strict";

  var K = global.RAMAHdACatalogo = global.RAMAHdACatalogo || {};

  var T1 = { tipo: "turnos", restante: 1 }, T3 = { tipo: "turnos", restante: 3 }, CENA = { tipo: "cena" }, HIST = { tipo: "historia" }, SEMPRE = { tipo: "indefinido" };

  /* [M] três turnos, [M][M] esta cena, [M][M][M] esta aventura. */
  var ESCADA = [
    { custo: 1, texto: "Duração de 3 turnos", grupo: "duracao", efeito: { duracao: T3 } },
    { custo: 2, texto: "Duração: esta cena", grupo: "duracao", efeito: { duracao: CENA } },
    { custo: 3, texto: "Duração: esta aventura", grupo: "duracao", efeito: { duracao: HIST } },
  ];
  function escadaComEstado(chave) {
    return [
      { custo: 1, texto: "3 turnos", grupo: "duracao", efeito: { estado: { chave: chave, duracao: T3, parametro: "ator" } } },
      { custo: 2, texto: "Esta cena", grupo: "duracao", efeito: { estado: { chave: chave, duracao: CENA, parametro: "ator" } } },
      { custo: 3, texto: "Esta aventura", grupo: "duracao", efeito: { estado: { chave: chave, duracao: HIST, parametro: "ator" } } },
    ];
  }
  var ATORDOAR = ["aturdido", "cegado", "mancando"], PRATO = ["empanturrado", "impressionado", "doente"];
  var GOLPES = [
    { custo: 1, texto: "+1 nível de dano", repetivel: true, efeito: { dano: 1 } },
    { custo: 1, texto: "Aturdido, cegado ou mancando por 1 turno", grupo: "golpe", efeito: { estado: { escolha: ATORDOAR, duracao: T1 } } },
    { custo: 2, texto: "Aturdido, cegado ou mancando por 3 turnos", grupo: "golpe", efeito: { estado: { escolha: ATORDOAR, duracao: T3 } } },
    { custo: 2, texto: "Imobilizado (arma apropriada, como um chicote)", grupo: "imobilizar", condicao: "arma apropriada", efeito: { estado: { chave: "imobilizado", duracao: SEMPRE } } },
    { custo: 3, texto: "Aturdido, cegado ou mancando pelo resto da cena", grupo: "golpe", efeito: { estado: { escolha: ATORDOAR, duracao: CENA } } },
    { custo: 4, texto: "Aturdido, cegado ou mancando pelo resto da história", grupo: "golpe", efeito: { estado: { escolha: ATORDOAR, duracao: HIST } } },
  ];
  var TOMBO = [
    { custo: 1, texto: "Aturdido por 1 turno", grupo: "tombo", efeito: { estado: { chave: "aturdido", duracao: T1 } } },
    { custo: 2, texto: "1 nível de dano", grupo: "tombo", efeito: { dano: 1 } },
    { custo: 3, texto: "Aturdido por 3 turnos", grupo: "tombo", efeito: { estado: { chave: "aturdido", duracao: T3 } } },
    { custo: 4, texto: "2 níveis de dano", grupo: "tombo", efeito: { dano: 2 } },
  ];
  /* Cada [M]: um personagem com um estado apropriado por 1 turno; cada
     [M] a mais afeta outro ou soma 1 turno. */
  function plateia(estados) {
    return [{ custo: 1, texto: "Um personagem fica " + estados.join(" ou ") + " por 1 turno (cada [M] a mais: outro personagem ou +1 turno)", repetivel: true, efeito: { estado: { escolha: estados, duracao: T1 }, alvo: "outro" } }];
  }
  function perguntas(texto) { return [{ custo: 1, texto: texto, repetivel: true, efeito: { narrativo: true } }]; }

  function A(chave, nome, pagina, tipo, atributo, reacao, flags, dificuldades, sucesso, efeito, magnificos, extra) {
    return Object.assign({
      chave: chave, nome: nome, pagina: pagina, tipo: tipo, atributo: atributo,
      reacao: reacao || null, cooperativa: flags.indexOf("c") >= 0, cena: flags.indexOf("s") >= 0,
      dificuldades: (dificuldades || []).map(function (d) { return { valor: d[0], texto: d[1], dano: d[2] || 0 }; }),
      sucesso: sucesso, efeito: efeito || { narrativo: true }, magnificos: magnificos || [],
    }, extra);
  }

  K.ACOES = [
    A("espreitar", "Espreitar", 94, "fisica", "falastrice", "esperteza", "",
      [[0, "Lugar escuro e barulhento"], [1, "Sombras e algum barulho"], [2, "Tranquilo e não muito escuro"], [3, "Silêncio absoluto e muita luz"]],
      "Quem você espreita não percebe você; se você agir sobre eles, ficam surpresos por 1 turno.",
      { alvo: "alvo", estado: { chave: "surpreso", duracao: T1 }, opcional: { chave: "agiu", padrao: false, texto: "Agi sobre quem espreitei: fica surpreso", senao: "não percebe você; se você agir sobre essa pessoa, ela fica surpresa" } },
      [{ custo: 1, texto: "+1 turno de surpreso", repetivel: true, efeito: { turnos: 1 } }], { estados: ["surpreso"] }),
    A("segurar", "Segurar", 95, "fisica", "musculos", null, "",
      [[0, "Quatro níveis de saúde"], [1, "Três níveis de saúde"], [2, "Dois níveis de saúde"], [3, "Um nível de saúde"], [4, "Nenhum nível de saúde"]],
      "Aguenta (respiração, sono, fome...) por uma unidade razoável de tempo; depois, novo teste.",
      { narrativo: true }, perguntas("Uma unidade de tempo a mais segurando"),
      { dificuldadeAuto: "saudeRestanteSegurar", falha: { alvo: "si", dano: 1, texto: "Normalmente perde um nível de saúde (ou sofre o efeito que segurava)." } }),
    A("animar", "Animar", 95, "social", "maneirice", null, "c",
      [[1, "Na dúvida: a mesma dificuldade da ação que o alvo vai fazer (padrão 1)"]],
      "O alvo fica inspirado para a ação que escolher no próximo turno dele.",
      { alvo: "alvo", estado: { chave: "inspirado", duracao: T1, parametro: "tarefa" } },
      ESCADA.concat([{ custo: 1, texto: "+1 no bônus de inspirado", repetivel: true, efeito: { intensidade: 1 } }]), { estados: ["inspirado"], emMim: "egocentrico" }),
    A("prender", "Prender", 96, "fisica", "musculos", "musculos", "c",
      [[0, "Depende só da reação de quem é preso"]],
      "O alvo fica imobilizado nos termos que você escolher até o seu turno seguinte; no turno dele, só pode tentar soltar-se.",
      { alvo: "alvo", estado: { chave: "imobilizado", duracao: SEMPRE, parametro: "ator" }, nota: "Dura até o seu turno seguinte: prenda de novo ou solte (o mestre retira)." },
      [{ custo: 1, texto: "Amarras: força igual aos magníficos usados; continua preso depois que você soltar", repetivel: true, efeito: { narrativo: true } }], { estados: ["imobilizado"] }),
    A("assustar", "Assustar", 96, "social", "teimosia", "teimosia", "c",
      [[2, "Base"], [1, "Você é maior que o alvo (−1)"], [3, "Você é menor que o alvo (+1)"], [1, "Aparece de surpresa (−1)"], [1, "Ambiente sinistro ou tenso (−1)"], [3, "Ambiente festivo ou relaxado (+1)"]],
      "O alvo fica assustado por 1 turno.",
      { alvo: "alvo", estado: { chave: "assustado", duracao: T1, parametro: "ator" } },
      ESCADA.concat([
        { custo: 1, texto: "Mãos soltas: deixa cair algo", grupo: "susto", efeito: { narrativo: true } },
        { custo: 2, texto: "Afasta-se: no turno seguinte se move uma área para longe de você", grupo: "susto", efeito: { narrativo: true } },
        { custo: 3, texto: "Foge: no turno seguinte se afasta o máximo possível", grupo: "susto", efeito: { narrativo: true } },
      ]), { estados: ["assustado"], modificadoresDeDificuldade: [["Menor que o alvo", 1], ["Maior que o alvo", -1], ["Aparece de surpresa", -1], ["Ambiente sinistro ou tenso", -1], ["Ambiente festivo ou relaxado", 1]], dificuldadeBase: 2 }),
    A("atacar", "Atacar", 97, "fisica", "confusao", "confusao", "",
      [[0, "Alvo que não se defende (normalmente depende da reação)"], [1, "A distância: 1 por área de distância"], [1, "+1 por obstáculo entre as áreas"]],
      "O alvo sofre um nível de dano.",
      { alvo: "alvo", dano: 1 }, GOLPES, { estados: ATORDOAR.concat(["imobilizado"]), distancia: true }),
    A("dancar", "Dançar", 97, "fisica", "maneirice", null, "s",
      [[1, "O estado dura menos que uma história"], [2, "O estado dura uma história ou mais"]],
      "Livra você de um estado negativo (assustado, confuso, para baixo, furioso ou outro que o mestre aceite). Precisa de música.",
      { alvo: "si", remover: "escolher", sugestao: ["assustado", "confuso", "para-baixo", "furioso"] },
      [{ custo: 1, texto: "Inspirado na cena seguinte para uma ação à escolha", grupo: "inspira", efeito: { alvo: "si", cenaSeguinte: true, estado: { chave: "inspirado", duracao: CENA, parametro: "tarefa" } } },
       { custo: 1, texto: "+1 no bônus desse inspirado (cada [M] adicional)", repetivel: true, condicao: "depois de ganhar o inspirado", efeito: { alvo: "si", intensidade: 1, de: "inspirado" } }]),
    A("buscar", "Buscar", 98, "mental", "esperteza", null, "c",
      [[0, "Gigante ou grande"], [1, "Médio"], [2, "Pequeno"], [3, "Diminuto"]],
      "Encontra o personagem ou objeto escondido.",
      { narrativo: true }, perguntas("Mais um objeto escondido na área (se o resultado também superar a dificuldade dele)"), { dificuldadeAuto: "tamanhoBuscar" }),
    A("cavalgar", "Cavalgar", 98, "fisica", "esperteza", "teimosia", "",
      [[0, "A mesma dificuldade da ação que a montaria vai fazer"]],
      "A montaria tenta, no turno dela, a ação que você mandou. Montaria selvagem reage com Teimosia; treinada, não.",
      { narrativo: true }, [{ custo: 1, texto: "Montaria inspirada no turno seguinte, +1 por [M]", repetivel: true, efeito: { alvo: "alvo", porVez: "intensidade", estado: { chave: "inspirado", duracao: T1, parametro: "tarefa" } } }]),
    A("cair", "Cair", 99, "fisica", "musculos", "musculos", "",
      [[0, "Do alto de um cavalo (falha: 1 nível)", 1], [1, "Do telhado de uma casa baixa (falha: 2 níveis)", 2], [2, "Da copa de uma árvore alta (falha: 3 níveis)", 3], [3, "Da torre de um castelo (falha: 4 níveis)", 4]],
      "Reduz o dano da queda em um nível.",
      { alvo: "si", danoDaQueda: true },
      [{ custo: 1, texto: "Ignora mais um nível de dano da queda", repetivel: true, grupo: "queda", efeito: { ignorarDano: 1 } }].concat(TOMBO.map(function (o) {
        return Object.assign({}, o, { texto: "Cai em cima de alguém: " + o.texto.toLowerCase(), efeito: Object.assign({ alvo: "alvo" }, o.efeito), condicao: "o alvo pode reagir com Músculos" });
      })), { falha: { alvo: "si", danoDaQueda: true } }),
    A("cantar", "Cantar", 99, "social", "maneirice", "teimosia", "cs",
      [[0, "Concerto ou karaokê"], [1, "Público reunido para outra coisa, mais ou menos disposto"], [2, "Público na própria onda"], [3, "Público que não quer saber de você"]],
      "Quem ouve troca um estado por outro ou ganha um estado novo (o mestre decide quais); vale na cena seguinte, inclusive para você.",
      { alvo: "todos", cenaSeguinte: true, estado: { escolher: true, duracao: CENA }, assistido: true },
      [{ custo: 1, texto: "Excluir um personagem do efeito", repetivel: true, efeito: { narrativo: true } }], { emMim: true }),
    A("ciencia", "Ciência", 100, "mental", "cachola", null, "cs",
      [[0, "No laboratório, sem distração e com tudo à mão"], [1, "No laboratório, com interrupções"], [2, "Fora do laboratório com calma, ou no laboratório sob muita tensão"], [3, "Fora do laboratório sendo perturbado, ou no laboratório em perigo constante"], [4, "Fora do laboratório em perigo"]],
      "Cria uma solução científica (soro, aparelho...) que ainda precisa ser aplicada.",
      { narrativo: true },
      [{ custo: 1, texto: "A solução também causa um estado apropriado por 3 turnos", grupo: "duracao", efeito: { estado: { escolher: true, duracao: T3 }, alvo: "outro", varios: true, incluiAutor: true } },
       { custo: 2, texto: "… por uma cena", grupo: "duracao", efeito: { estado: { escolher: true, duracao: CENA }, alvo: "outro", varios: true, incluiAutor: true } },
       { custo: 3, texto: "… pelo resto da história", grupo: "duracao", efeito: { estado: { escolher: true, duracao: HIST }, alvo: "outro", varios: true, incluiAutor: true } }]),
    A("cozinhar", "Cozinhar", 100, "mental", "esperteza", null, "cs",
      [[0, "Para si mesmo"], [1, "Para os colegas ou a família"], [2, "Para uma grande festa"], [3, "Banquete para o povoado"], [1, "+1 sem ingredientes suficientes"], [2, "+2 improvisando na floresta"]],
      "Quem come perde o estado esfomeado.",
      { alvo: "comensais", remover: ["esfomeado"] },
      [{ custo: 1, texto: "Metade dos comensais fica empanturrado, impressionado ou doente por uma cena", grupo: "prato", efeito: { estado: { escolha: PRATO, duracao: CENA }, alvo: "outro", dosAlvos: true, quantos: "metade" } },
       { custo: 2, texto: "Todos os comensais ficam assim por uma cena", grupo: "prato", efeito: { estado: { escolha: PRATO, duracao: CENA }, alvo: "outro", dosAlvos: true, quantos: "todos" } },
       { custo: 4, texto: "Todos, pela história inteira", grupo: "prato", efeito: { estado: { escolha: PRATO, duracao: HIST }, alvo: "outro", dosAlvos: true, quantos: "todos" } },
       { custo: 2, texto: "Metade dos comensais, pela história inteira", grupo: "prato", efeito: { estado: { escolha: PRATO, duracao: HIST }, alvo: "outro", dosAlvos: true, quantos: "metade" } }],
      { emMim: true, modificadoresDeDificuldade: [["Sem ingredientes suficientes", 1], ["Improvisando na floresta", 2]] }),
    A("concentrar-se", "Concentrar-se", 101, "mental", "teimosia", null, "",
      [[0, "Silêncio, sem distrações"], [1, "Conversas e poucos estímulos"], [2, "Gente berrando: um combate"], [3, "Estrondos e correria: uma batalha"]],
      "Você fica concentrado por 1 turno na ação que escolher. Não vale para ações de cena.",
      { alvo: "si", estado: { chave: "concentrado", duracao: T1, parametro: "tarefa" } },
      [{ custo: 1, texto: "+1 turno de concentrado", repetivel: true, efeito: { turnos: 1 } }],
      { falha: { alvo: "si", estados: ["surpreso", "paralisado"], duracao: T1, texto: "Normalmente perde a ação; o mestre pode deixá-lo surpreso ou até paralisado no turno seguinte." } }),
    A("contatar", "Contatar", 101, "social", "contatos", "falastrice", "cs",
      [[0, "Alguém em particular: aldeia pequena / Alguém genérico: uma região inteira"], [1, "Em particular: povoado / Genérico: cidade grande"], [2, "Em particular: cidade grande / Genérico: povoado"], [3, "Em particular: uma região ou dimensão / Genérico: aldeia pequena"]],
      "Localiza a pessoa procurada; um contratado genérico tem 3 no atributo da profissão. Quem não quer ser achado resiste com Falastrice.",
      { narrativo: true },
      [{ custo: 2, texto: "Genérico: +1 no atributo principal do contratado", repetivel: true, grupo: "contato", efeito: { narrativo: true } },
       { custo: 1, texto: "Em particular: um turno de vantagem antes de ser notado", repetivel: true, grupo: "contato", efeito: { narrativo: true } }]),
    A("convencer", "Convencer", 102, "social", "maneirice", "teimosia", "c",
      [[0, "Pedido razoável que convém ao alvo"], [1, "Pouco razoável ou indiferente"], [2, "Contra os interesses do alvo"], [3, "Muito perigoso ou contra os valores do alvo"], [4, "Absurdo, que o põe em grave perigo"]],
      "A próxima ação (ou movimento) do alvo é o que você pediu. É preciso interpretar o pedido.",
      { narrativo: true },
      escadaComEstado("credulo").concat([{ custo: 1, texto: "−1 a mais no crédulo", repetivel: true, condicao: "com o crédulo", efeito: { intensidade: 1, de: "credulo" } }]), { estados: ["credulo"], parametroDoEstado: "ator" }),
    A("correr", "Correr", 102, "fisica", "musculos", null, "",
      [[0, "Caminho livre e reto"], [1, "Alguns obstáculos ou curvas"], [2, "Muitos obstáculos, caminho sinuoso"], [3, "Repleto de obstáculos e voltas"]],
      "Move uma área a mais que um movimento normal. Corrida contra alguém: competição.",
      { narrativo: true, areaExtra: 1 }, plateia(["impressionado", "surpreso"])),
    A("curar", "Curar", 103, "mental", "cachola", null, "c",
      [[0, "Três níveis de saúde ou mais"], [1, "Dois níveis de saúde"], [2, "Um nível de saúde"], [3, "Nenhum nível de saúde"]],
      "O personagem tratado recupera um nível de saúde.",
      { alvo: "alvo", cura: 1 },
      [{ custo: 1, texto: "+1 nível de saúde", repetivel: true, efeito: { cura: 1 } },
       { custo: 1, texto: "Remove congelado, doente ou cegado mágico de menos de uma cena", grupo: "remocao", efeito: { remover: ["congelado", "doente", "cegado"], magico: true, ate: "turnos" } },
       { custo: 2, texto: "… de uma cena", grupo: "remocao", efeito: { remover: ["congelado", "doente", "cegado"], magico: true, ate: "cena" } },
       { custo: 3, texto: "… de uma aventura", grupo: "remocao", efeito: { remover: ["congelado", "doente", "cegado"], magico: true, ate: "historia" } },
       { custo: 4, texto: "… de qualquer duração", grupo: "remocao", efeito: { remover: ["congelado", "doente", "cegado"], magico: true, ate: "indefinido" } }],
      { dificuldadeAuto: "saudeRestanteCurar", emMim: true }),
    A("decifrar", "Decifrar", 103, "mental", "esperteza", null, "",
      [[0, "Simples, para crianças"], [1, "Pede um tempinho"], [2, "Racha-cuca"], [3, "Muito ferrado"], [4, "Mas o quê???"]],
      "Resolve o enigma.", { narrativo: true }, plateia(["surpreso", "impressionado"])),
    A("distrair", "Distrair", 104, "mental", "falastrice", "esperteza", "c",
      [[0, "Algo chamativo está mesmo acontecendo"], [1, "Distração crível"], [2, "Pouco crível"], [3, "Inverossímil"]],
      "O alvo fica concentrado por 1 turno numa ação irrelevante que você escolher.",
      { alvo: "alvo", estado: { chave: "concentrado", duracao: T1, parametro: "tarefa" } },
      [{ custo: 1, texto: "+1 turno de concentrado", repetivel: true, efeito: { turnos: 1 } }]),
    A("estudar", "Estudar", 104, "mental", "cachola", null, "s",
      [[0, "Proeza normal"], [1, "Proeza poderosa"], [2, "Proeza normal mágica"], [3, "Proeza poderosa mágica"]],
      "Pode usar a proeza estudada durante a cena seguinte.",
      { alvo: "si", proezaTemporaria: { duracao: CENA } },
      [{ custo: 1, texto: "+1 cena usando a proeza", repetivel: true, efeito: { cenas: 1 } }]),
    A("empurrar", "Empurrar", 104, "fisica", "confusao", "musculos", "c",
      [[0, "Você é maior que o alvo"], [1, "Mesmo tamanho"], [2, "Você é menor"], [3, "O alvo é muito maior"]],
      "Desloca o alvo para uma área adjacente (nunca para uma mais alta, salvo quem voa). Área mais baixa: o alvo faz cair no turno seguinte.",
      { narrativo: true }, TOMBO, { dificuldadeAuto: "tamanhoEmpurrar" }),
    A("enganar", "Enganar", 105, "social", "falastrice", "esperteza", "c",
      [[0, "Mentira bem construída"], [1, "Com algumas lacunas"], [2, "Pouco crível ou incoerente"], [3, "Inverossímil"]],
      "O alvo age como se a informação falsa fosse verdade até ver provas do contrário. É preciso interpretar a mentira.",
      { narrativo: true },
      escadaComEstado("credulo").concat([{ custo: 1, texto: "−1 a mais no crédulo", repetivel: true, condicao: "com o crédulo", efeito: { intensidade: 1, de: "credulo" } }]), { estados: ["credulo"], parametroDoEstado: "ator" }),
    A("equipar-se", "Equipar-se", 105, "mental", "jeitinho", null, "",
      [[0, "Comum (sanduíche, corda)"], [1, "Típico de aventureiro (tocha, adaga)"], [2, "Especialidade de aventureiro (gazuas, gancho)"], [3, "Raro"]],
      "Tira da mochila um objeto comum que dá +1 nas ações em que for usado; some no fim da cena.",
      { alvo: "si", item: { bonus: 1, duracao: CENA } },
      [{ custo: 1, texto: "O objeto dá +2", grupo: "objeto", efeito: { item: { bonus: 2 } } },
       { custo: 2, texto: "O objeto dá uma proeza normal apropriada", grupo: "objeto", efeito: { item: { proeza: "normal" } } },
       { custo: 3, texto: "O objeto dá +3", grupo: "objeto", efeito: { item: { bonus: 3 } } },
       { custo: 4, texto: "O objeto dá uma proeza poderosa apropriada", grupo: "objeto", efeito: { item: { proeza: "poderosa" } } }]),
    A("esconder", "Esconder", 106, "fisica", "falastrice", "esperteza", "",
      [[0, "Labirinto escuro cheio de cantos"], [1, "Pouca luz e muitos esconderijos"], [2, "Dois ou três esconderijos e bastante luz"], [3, "Muita luz e quase nenhum esconderijo"]],
      "Fica escondido enquanto permanecer quieto; só quem buscar com sucesso encontra. Objeto pequeno −1, diminuto −2, grande +1, gigante +2.",
      { alvo: "si", estado: { chave: "escondido", duracao: SEMPRE }, opcional: { chave: "euMesmo", padrao: true, texto: "Sou eu que me escondo (desmarque se você esconde um objeto)", senao: "o objeto fica escondido: quem procurar precisa de sucesso em buscar" } },
      [{ custo: 1, texto: "+1 na dificuldade de buscar para encontrar", repetivel: true, efeito: { narrativo: true } }],
      { estados: ["escondido"], modificadoresDeDificuldade: [["Objeto pequeno", -1], ["Objeto diminuto", -2], ["Objeto grande", 1], ["Objeto gigante", 2]] }),
    A("esquivar", "Esquivar", 106, "fisica", "musculos", null, "",
      [[1, "Sempre 1"]],
      "Até o seu turno seguinte, atacar você tem dificuldade 2 em vez de 0.",
      { alvo: "si", marcador: { chave: "esquiva", dificuldade: 2 } },
      [{ custo: 1, texto: "+1 na dificuldade de atacar você", repetivel: true, efeito: { marcador: { dificuldade: 1 } } }]),
    A("impressionar", "Impressionar", 106, "social", "contatos", "teimosia", "c",
      [[0, "Herói como o Billy"], [1, "Muitas aventuras, como Finn e Jake"], [2, "Aventureiro novato"], [3, "Nunca saiu do povoado"]],
      "O alvo fica impressionado com você.",
      { alvo: "alvo", estado: { chave: "impressionado", duracao: T1, parametro: "ator" } },
      ESCADA.concat([{ custo: 1, texto: "−1 a mais no impressionado (ações e reações)", repetivel: true, efeito: { intensidade: 1 } }]), { estados: ["impressionado"] }),
    A("fichar", "Fichar", 107, "mental", "contatos", "falastrice", "",
      [[0, "Herói como o Billy"], [1, "Muito aventureiro ou famoso"], [2, "Novato ou conhecido na área"], [3, "Nunca saiu do povoado"]],
      "Faz ao mestre uma pergunta sobre o personagem, respondida com sinceridade.",
      { narrativo: true }, perguntas("Uma pergunta a mais sobre o mesmo personagem")),
    A("imitar", "Imitar", 107, "social", "esperteza", null, "",
      [[0, "Proeza normal"], [1, "Proeza poderosa"], [2, "Proeza normal mágica"], [3, "Proeza poderosa mágica"]],
      "Copia uma proeza vista nesta cena: pode usá-la uma vez durante a cena.",
      { alvo: "si", proezaTemporaria: { usos: 1, duracao: CENA } },
      [{ custo: 1, texto: "+1 uso da proeza imitada nesta cena", repetivel: true, efeito: { usos: 1 } }]),
    A("inventar", "Inventar", 108, "mental", "jeitinho", null, "cs",
      [[1, "Serve para ações muito concretas"], [2, "Usos específicos de uma ação"], [3, "Usos gerais de uma ação"]],
      "O treco dá um sucesso automático nos usos para os quais foi inventado.",
      { alvo: "si", item: { automaticos: 1, duracao: SEMPRE, invento: true } },
      [{ custo: 1, texto: "+1 sucesso automático (máximo 3)", repetivel: true, max: 2, efeito: { item: { automaticos: 1 } } },
       { custo: 1, texto: "O treco dá uma proeza normal (não mágica)", grupo: "proeza", efeito: { item: { proeza: "normal" } } },
       { custo: 2, texto: "O treco dá uma proeza poderosa (não mágica)", grupo: "proeza", efeito: { item: { proeza: "poderosa" } } }]),
    A("investigar", "Investigar", 108, "mental", "cachola", null, "cs",
      [[0, "Muito certeiro, com testemunhas e provas"], [1, "A verdade está perto, misturada com mentiras"], [2, "Muito barulho, pouca informação útil"], [3, "Procurando às cegas"]],
      "Faz uma pergunta concreta ao mestre (ou recebe uma pista).",
      { narrativo: true }, perguntas("Mais uma pista ou pergunta")),
    A("jogar", "Jogar", 109, "mental", "esperteza", null, "s",
      [[0, "Regras simples"], [1, "Regras fáceis, difícil de dominar (xadrez)"], [2, "Muitas regras e variantes"], [3, "Endiabrado"]],
      "Uma competição: o sucesso só garante não passar vergonha; vence quem superar os outros.",
      { narrativo: true, competicao: true },
      [{ custo: 1, texto: "Estado apropriado nos oponentes por 3 turnos (na cena seguinte)", grupo: "duracao", efeito: { estado: { escolher: true, duracao: T3 }, alvo: "outro", dosAlvos: true, varios: true, cenaSeguinte: true } },
       { custo: 2, texto: "… por uma cena", grupo: "duracao", efeito: { estado: { escolher: true, duracao: CENA }, alvo: "outro", dosAlvos: true, varios: true, cenaSeguinte: true } },
       { custo: 3, texto: "… pelo resto da história", grupo: "duracao", efeito: { estado: { escolher: true, duracao: HIST }, alvo: "outro", dosAlvos: true, varios: true } }]),
    A("lancar", "Lançar", 109, "fisica", "confusao", "confusao", "",
      [[0, "Objeto pequeno (faca, pedra)"], [1, "Saco de maçãs"], [2, "Arca cheia de joias (+1 de dano)", 1], [3, "Tampa de sarcófago (+1 de dano)", 1], [4, "Sarcófago inteiro (+2 de dano)", 2]],
      "Lança o objeto na mesma área; se acertar, 1 nível de dano (objetos pesados: +1 ou +2). Objetos pesados exigem levantar no turno anterior.",
      { alvo: "alvo", dano: 1 },
      GOLPES.concat([{ custo: 1, texto: "Lançar a uma área de distância", grupo: "alcance", efeito: { narrativo: true } },
                     { custo: 2, texto: "Lançar a duas áreas (objeto pequeno, se o mestre permitir)", grupo: "alcance", efeito: { narrativo: true } }]),
      { estados: ATORDOAR }),
    A("levantar", "Levantar", 110, "fisica", "musculos", null, "c",
      [[0, "Saco de maçãs"], [1, "Arca cheia de joias"], [2, "Tampa de sarcófago"], [3, "Sarcófago inteiro"], [4, "Estátua de elefante em tamanho natural"]],
      "Segura o objeto no ar por um turno (cada turno a mais, novo teste).",
      { narrativo: true }, [{ custo: 1, texto: "Um turno a mais sem novo teste", repetivel: true, efeito: { narrativo: true } }]),
    A("soltar-se", "Soltar-se", 110, "fisica", "musculos", "musculos", "c",
      [[0, "Barbante fino"], [1, "Corda grossa (ou queimando: rolar no chão)"], [2, "Algemas ou corrente fina (ou congelado)"], [3, "Corrente grossa"]],
      "Fica livre e sai do estado imobilizado na hora (queimando e congelado também saem com soltar-se). Quem segura reage com Músculos.",
      { alvo: "si", remover: ["imobilizado", "queimando", "congelado"], removerUm: true },
      [{ custo: 1, texto: "Um captor fica surpreso por 1 turno (cada [M]: outro captor ou +1 turno)", repetivel: true, grupo: "fuga", efeito: { estado: { chave: "surpreso", duracao: T1 }, alvo: "outro", dosAlvos: true } },
       { custo: 1, texto: "O captor fica aturdido 1 turno por [M]", repetivel: true, grupo: "fuga2", efeito: { estado: { chave: "aturdido", duracao: T1 }, alvo: "outro", dosAlvos: true } }]),
    A("flertar", "Flertar", 111, "social", "maneirice", "teimosia", "",
      [[0, "Bons amigos"], [1, "Conhecidos que simpatizam"], [2, "Não se conhecem"], [3, "Não vão com a cara um do outro"], [4, "Inimigos mortais"]],
      "O alvo fica deslumbrado por você no turno seguinte dele. Flertar de novo com quem já está deslumbrado por você: vira enamorado com a mesma duração.",
      { alvo: "alvo", estado: { chave: "deslumbrado", duracao: T1, parametro: "ator" }, evolui: { de: "deslumbrado", para: "enamorado" } },
      ESCADA, { estados: ["deslumbrado", "enamorado"] }),
    A("nadar", "Nadar", 111, "fisica", "musculos", null, "",
      [[0, "Calma total (piscina)"], [1, "Poucas ondas"], [2, "Ondas moderadas, mar ou rio caudaloso"], [3, "Mar revolto"]],
      "Move-se uma área na água (sem Barbatanas, mover-se na água é sempre ação).",
      { narrativo: true }, plateia(["surpreso", "impressionado"])),
    A("bloquear", "Bloquear", 112, "fisica", "musculos", null, "c",
      [[0, "Lugar abarrotado de coisas"], [1, "Muitas coisas"], [2, "Poucas coisas"], [3, "Quase deserto"]],
      "Cria um obstáculo entre áreas (para passar: quebrar ou saltar com dificuldade 1).",
      { narrativo: true, obstaculo: 1 }, [{ custo: 1, texto: "+1 no grau do obstáculo", repetivel: true, efeito: { obstaculo: 1 } }]),
    A("perceber", "Perceber", 112, "mental", "esperteza", null, "",
      [[0, "Muito evidente"], [1, "Sutil, mas perceptível"], [2, "Muito tênue ou camuflado"], [3, "Quase imperceptível"]],
      "Percebe o que acontece ao redor.", { narrativo: true }, perguntas("Uma pergunta ao mestre sobre o que percebeu")),
    A("rastrear", "Rastrear", 113, "mental", "esperteza", "falastrice", "c",
      [[0, "Há poucos minutos"], [1, "Há poucas horas"], [2, "Há alguns dias"], [3, "Há uma semana"], [1, "+1 área muito movimentada"], [2, "+2 algo grande apagou o rastro"]],
      "Segue o rastro até quem o deixou. Quem quis esconder o rastro reage com Falastrice.",
      { narrativo: true }, [{ custo: 1, texto: "Um turno com o alvo surpreso antes de notar você", repetivel: true, efeito: { estado: { chave: "surpreso", duracao: T1 }, alvo: "alvo" } }],
      { modificadoresDeDificuldade: [["Área muito movimentada", 1], ["Algo grande apagou o rastro", 2]] }),
    A("lembrar", "Lembrar", 113, "mental", "esperteza", null, "",
      [[0, "Visto ou ouvido muitas vezes"], [1, "Algumas vezes ou marcante"], [2, "Uma vez só"], [3, "De passagem, parecia irrelevante"]],
      "O mestre dá a informação esquecida.", { narrativo: true }, perguntas("Mais um detalhe do que lembra")),
    A("reparar", "Reparar", 114, "mental", "jeitinho", null, "cs",
      [[0, "Simples (espada)"], [1, "Moderado (batedeira)"], [2, "Complicado (carro)"], [3, "Muito complicado (robô, computador)"]],
      "O objeto volta a funcionar.", { narrativo: true },
      [{ custo: 1, texto: "Melhora o objeto como em inventar (+1 sucesso automático, até 3)", repetivel: true, max: 3, efeito: { narrativo: true } },
       { custo: 1, texto: "O objeto ganha uma proeza normal (não mágica)", grupo: "proeza", efeito: { narrativo: true } },
       { custo: 2, texto: "O objeto ganha uma proeza poderosa (não mágica)", grupo: "proeza", efeito: { narrativo: true } }]),
    A("roubar", "Roubar", 114, "fisica", "falastrice", "esperteza", "",
      [[0, "Multidão agitada"], [1, "Rua movimentada"], [2, "Ambiente tranquilo, pouca gente"], [3, "A sós com o alvo"]],
      "Pega ou deixa um objeto sem ser notado. Falhar: é pego com a mão na massa.",
      { narrativo: true }, [{ custo: 1, texto: "Mais um objeto no roubo (ou uma troca)", repetivel: true, efeito: { narrativo: true } }]),
    A("quebrar", "Quebrar", 115, "fisica", "musculos", null, "c",
      [[0, "Frágil (porcelana)"], [1, "Não muito duro (bastão de madeira)"], [2, "Robusto (porta grossa)"], [3, "Duro (porta de metal, rocha)"]],
      "Quebra o objeto.", { narrativo: true },
      [{ custo: 1, texto: "Muito escangalhado: +1 na dificuldade para reparar", grupo: "reparo", efeito: { narrativo: true } },
       { custo: 2, texto: "Quebra silenciosa", efeito: { narrativo: true } },
       { custo: 2, texto: "Irreconhecível: +1 em investigar o objeto", efeito: { narrativo: true } },
       { custo: 3, texto: "Em pedacinhos: +2 na dificuldade para reparar", grupo: "reparo", efeito: { narrativo: true } }]),
    A("saber", "Saber", 115, "mental", "cachola", null, "",
      [[0, "Conhecimento geral"], [1, "Pouco conhecido, mas difundido"], [2, "Coisa de especialista"], [3, "Só os maiores especialistas"]],
      "Faz uma pergunta ao mestre sobre o que o personagem sabe (nada mágico).", { narrativo: true }, perguntas("Uma pergunta a mais sobre o assunto")),
    A("saltar", "Saltar", 116, "fisica", "musculos", null, "",
      [[0, "Obstáculo do tamanho de um diminuto"], [1, "Do tamanho de um pequeno"], [2, "Do tamanho de um médio"], [3, "Do tamanho de um grande"], [4, "Do tamanho de um gigante"]],
      "Passa entre áreas separadas pelo obstáculo. Falhar depende do obstáculo (cair, ficar imobilizado...).",
      { narrativo: true }, plateia(["surpreso", "impressionado"])),
    A("escalar", "Escalar", 116, "fisica", "musculos", null, "",
      [[0, "Corda com nós"], [1, "Árvore nodosa"], [2, "Parede de rocha"], [3, "Parede de tijolos"]],
      "Move-se entre áreas de alturas diferentes. Falhar: normalmente cai (ação de cair no turno seguinte).",
      { narrativo: true }, plateia(["surpreso", "impressionado"])),
    A("engolir", "Engolir", 117, "fisica", "musculos", null, "",
      [[0, "Comida normal / comida estragada"], [1, "Comida demais / veneno fraquinho"], [2, "Objeto pequeno não comestível / veneno sério"], [3, "Objeto grande não comestível / veneno mortífero"]],
      "Come o que queria e perde o estado esfomeado. Contra veneno: perde um nível a menos que a dificuldade e se livra do estado.",
      { alvo: "si", remover: ["esfomeado"], veneno: true },
      plateia(["deslumbrado", "confuso"]).concat([{ custo: 1, texto: "Veneno: ignora mais um nível de dano", repetivel: true, grupo: "veneno", efeito: { ignorarDano: 1 } }]),
      { falha: { alvo: "si", estados: ["empanturrado", "doente"], duracao: CENA, texto: "Comida: empanturrado ou doente. Veneno: perde níveis iguais à dificuldade e fica doente." } }),
  ];

  /* Conjurar (p. 87): ação especial, só para magos. Teimosia; dificuldade
     = nível do encantamento; o alvo reage com o atributo normal. */
  K.CONJURAR = { chave: "conjurar", nome: "Conjurar", pagina: 87, tipo: "mental", atributo: "teimosia", especial: true,
    sucesso: "O efeito do encantamento acontece; paga 1 nível de saúde por nível (cada magnífico reduz 1; 1 ponto de Herói paga tudo)." };

  if (K.indexar) K.indexar();
})(typeof window !== "undefined" ? window : globalThis);
