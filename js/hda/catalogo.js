/* =====================================================================
   R.A.M.A. — Hora de Aventura · catálogo-base
   ---------------------------------------------------------------------
   Os dados de jogo do livro (RetroPunk, 1ª ed., 2017), descritos com
   palavras próprias e a página impressa de cada regra. Este arquivo
   abre o espaço RAMAHdACatalogo; ações (acoes.js), proezas
   (proezas.js) e personagens/criaturas/objetos (bestiario.js) somam o
   resto e chamam indexar() ao final.

   Efeitos (lidos por RAMAHdAMotor.reserva):
     tipo: "bonus" (dados) | "limiar" (modo facilita/dificulta) |
           "automatico" | "dificuldade" | "falha" | "bloqueia" |
           "atributo" (valor somado a um atributo) | "dano" | "protecao" |
           "saude"
     em: "acoes" | "reacoes" | "ambos"
     acoes: [chaves] ; escopo: "todas"|"fisica"|"mental"|"social"
     exceto: [chaves] ; contra: [chaves a que se reage]
     aplicacao: "automatico" | "condicional" (a pessoa confirma) |
                "assistido" (decisão narrativa/do mestre)
     relacao: "parametro" — vale quando o outro lado é o personagem do
              parâmetro do estado
   ===================================================================== */

(function (global) {
  "use strict";

  var K = global.RAMAHdACatalogo = global.RAMAHdACatalogo || {};

  K.VERSAO = 1;
  K.FONTE = {
    titulo: "Hora de Aventura: Roleplaying Game",
    editora: "RetroPunk",
    edicao: "1ª edição, agosto de 2017",
    isbn: "978-85-64156-59-3",
    paginas: "As páginas citadas são as impressas no livro.",
  };

  /* p. 19–20 */
  K.ATRIBUTOS = [
    { chave: "jeitinho", nome: "Jeitinho", pagina: 19, resumo: "Habilidade manual, engenhocas, consertos e invenções." },
    { chave: "confusao", nome: "Confusão", pagina: 19, resumo: "Brigar, lutar e se virar num combate." },
    { chave: "musculos", nome: "Músculos", pagina: 19, resumo: "Força, resistência e proezas físicas." },
    { chave: "cachola", nome: "Cachola", pagina: 19, resumo: "Conhecimento, estudo, ciência e raciocínio." },
    { chave: "contatos", nome: "Contatos", pagina: 20, resumo: "Conhecer gente, fama e influência." },
    { chave: "esperteza", nome: "Esperteza", pagina: 20, resumo: "Perceber, reagir rápido e ter jogo de cintura." },
    { chave: "falastrice", nome: "Falastrice", pagina: 20, resumo: "Lábia, trapaça, sigilo e esconder coisas." },
    { chave: "maneirice", nome: "Maneirice", pagina: 20, resumo: "Carisma, estilo, charme e arte." },
    { chave: "teimosia", nome: "Teimosia", pagina: 20, resumo: "Força de vontade, coragem e magia." },
  ];

  K.TIPOS_DE_ACAO = {
    fisica: { nome: "Física" },
    mental: { nome: "Mental" },
    social: { nome: "Social" },
  };

  /* p. 70, 125–126: tamanho não ocupa espaço de estado. Os números estão
     em RAMAHdAMotor.TAMANHOS. */
  K.TAMANHOS = [
    { chave: "diminuto", nome: "Diminuto", pagina: 125, resumo: "+2 em espreitar, esconder, esquivar e roubar; −2 em lançar, levantar, bloquear, quebrar, saltar e prender; −2 de saúde (figurante: 0); um turno inteiro para mover uma área." },
    { chave: "pequeno", nome: "Pequeno", pagina: 125, resumo: "+1 em espreitar, esconder, esquivar e roubar; −1 em lançar, levantar, bloquear, quebrar, saltar e prender; −1 de saúde (figurante: 0)." },
    { chave: "medio", nome: "Médio", pagina: 125, resumo: "O tamanho de referência: sem modificadores." },
    { chave: "grande", nome: "Grande", pagina: 126, resumo: "−1 em espreitar, esconder, esquivar e roubar; +1 em lançar, levantar, bloquear, quebrar, saltar e prender; +1 de saúde." },
    { chave: "gigante", nome: "Gigante", pagina: 126, resumo: "−2 em espreitar, esconder, esquivar e roubar; +2 em lançar, levantar, bloquear, quebrar, saltar e prender; +2 de saúde; uma área a mais ao se mover." },
  ];
  /* Ações afetadas pelo tamanho (p. 125–126). "Submeter" da tabela do
     livro não é uma ação da lista: lido como prender (interpretação). */
  K.ACOES_DE_FURTIVIDADE = ["espreitar", "esconder", "esquivar", "roubar"];
  K.ACOES_DE_FORCA = ["lancar", "levantar", "bloquear", "quebrar", "saltar", "prender"];

  /* p. 118–124. ignora/cancela: { chave, param: "mesmo"|"outro", exceto } */
  function E(chave, nome, pagina, extra) { return Object.assign({ chave: chave, nome: nome, pagina: pagina, parametro: null, efeitos: [], ignora: [], cancela: [] }, extra); }
  function c(chave, param) { return param ? { chave: chave, param: param } : { chave: chave }; }
  var VISAO = ["buscar", "fichar", "imitar", "perceber", "rastrear"];
  var PERNAS = ["correr", "saltar", "escalar"];
  var FORCA_FISICA = ["correr", "saltar", "escalar", "levantar", "empurrar", "quebrar", "prender", "soltar-se", "nadar", "lancar", "bloquear"];
  var MENTE_SOCIAL = ["assustado", "aturdido", "cansado", "concentrado", "credulo", "confuso", "para-baixo", "decepcionado", "deslumbrado", "enamorado", "furioso", "impressionado", "inspirado", "escondido", "surpreso"];

  K.ESTADOS = [
    E("queimando", "Queimando", 118, {
      resumo: "Envolto em chamas: −2 em todas as ações e 1 nível de saúde por turno. Sai com soltar-se dificuldade 1 (rolar no chão). Num ataque, um magnífico pode pôr o alvo queimando por 1 turno (cada magnífico a mais: +1 turno).",
      efeitos: [{ tipo: "bonus", valor: -2, em: "acoes" }],
      porTurno: { dano: 1, tipoDeDano: "fogo" }, soltar: 1,
      cancela: [c("congelado")],
    }),
    E("assustado", "Assustado", 118, {
      parametro: "fonte",
      resumo: "Com medo de algo presente: nas ações, só 5 e 6 são sucesso; reações normais. Some se a fonte do medo sai ou é vencida.",
      efeitos: [{ tipo: "limiar", modo: "dificulta", em: "acoes" }],
      cancela: [c("cansado"), c("furioso"), c("inspirado")],
    }),
    E("aturdido", "Aturdido", 118, {
      resumo: "Sentidos embotados: −1 em todas as ações.",
      efeitos: [{ tipo: "bonus", valor: -1, em: "acoes" }],
      ignora: [c("concentrado")], cancela: [c("concentrado"), c("inspirado")],
    }),
    E("cansado", "Cansado", 118, {
      resumo: "No limite: uma ação OU um movimento por turno; só 5 e 6 são sucesso em ações e reações. Uma cena de sono tranquilo tira o cansaço não mágico.",
      efeitos: [{ tipo: "limiar", modo: "dificulta", em: "ambos" }],
      turno: "acaoOuMovimento",
      cancela: [c("concentrado"), c("furioso"), c("inspirado"), c("surpreso")],
    }),
    E("cegado", "Cegado", 119, {
      resumo: "Falha automática em buscar, fichar, imitar, perceber ou rastrear pela visão; +1 de dificuldade quando a visão importa (atacar, investigar, correr...).",
      efeitos: [
        { tipo: "falha", acoes: VISAO, aplicacao: "condicional", padrao: true, condicao: "depende da visão" },
        { tipo: "dificuldade", valor: 1, exceto: VISAO, aplicacao: "condicional", condicao: "a visão importa nesta ação" },
      ],
      cancela: [c("concentrado")],
    }),
    E("mancando", "Mancando", 119, {
      resumo: "Precisa dos dois movimentos para mudar de área; +1 de dificuldade em correr, saltar, escalar e ações que usem as pernas.",
      efeitos: [
        { tipo: "dificuldade", valor: 1, acoes: PERNAS },
        { tipo: "dificuldade", valor: 1, exceto: PERNAS, aplicacao: "condicional", condicao: "a ação usa as pernas" },
      ],
      movimento: "doisPorArea",
    }),
    E("concentrado", "Concentrado", 119, {
      parametro: "tarefa",
      resumo: "Fixo num uso concreto de uma ação: repete uma vez todas as falhas nesse uso; −2 (mínimo 0) nas demais ações.",
      efeitos: [{ tipo: "concentrado" }],
      cancela: [c("aturdido"), c("cansado"), c("concentrado", "outro"), c("confuso"), c("furioso"), c("inspirado"), c("surpreso")],
    }),
    E("confuso", "Confuso", 119, {
      resumo: "−1 nas ações sociais e mentais e nas reações a ações sociais.",
      efeitos: [
        { tipo: "bonus", valor: -1, em: "acoes", escopo: "social" },
        { tipo: "bonus", valor: -1, em: "acoes", escopo: "mental" },
        { tipo: "bonus", valor: -1, em: "reacoes", escopo: "social" },
      ],
      cancela: [c("concentrado"), c("inspirado")],
    }),
    E("congelado", "Congelado", 120, {
      resumo: "Estátua de gelo: sem movimentos, ações físicas (exceto soltar-se) e sociais; sem reações a ações físicas. Soltar-se dificuldade 2. Receber queimando: ignora o fogo, mas descongela.",
      efeitos: [
        { tipo: "bloqueia", em: "acoes", escopo: "fisica", exceto: ["soltar-se"] },
        { tipo: "bloqueia", em: "acoes", escopo: "social" },
        { tipo: "bloqueia", em: "reacoes", escopo: "fisica" },
      ],
      movimento: "nenhum", soltar: 2,
      ignora: [{ chave: "queimando", descartaEste: true }], cancela: [c("queimando")],
    }),
    E("credulo", "Crédulo", 120, {
      parametro: "personagem",
      resumo: "Confia num personagem: −1 (mínimo 0) nas reações às ações sociais dele. Se for traído, vira decepcionado com ele.",
      efeitos: [{ tipo: "bonus", valor: -1, em: "reacoes", escopo: "social", relacao: "parametro", minimoZero: true, intensidade: true }],
      cancela: [c("assustado"), c("decepcionado", "mesmo")],
    }),
    E("para-baixo", "Para baixo", 120, {
      resumo: "Desanimado: não gasta pontos de Herói, e cada 1 nos dados anula um sucesso normal (magníficos não).",
      efeitos: [{ tipo: "paraBaixo" }], semPH: true,
      cancela: [c("concentrado"), c("furioso"), c("inspirado")],
    }),
    E("decepcionado", "Decepcionado", 121, {
      parametro: "personagem",
      resumo: "Desconfia de um personagem: +1 nas reações às ações sociais dele. Some se ficar crédulo com ele.",
      efeitos: [{ tipo: "bonus", valor: 1, em: "reacoes", escopo: "social", relacao: "parametro" }],
      cancela: [c("credulo", "mesmo"), c("deslumbrado", "mesmo"), c("enamorado", "mesmo")],
    }),
    E("deslumbrado", "Deslumbrado", 121, {
      parametro: "personagem",
      resumo: "Cativado por alguém: −1 nas reações às ações sociais dele e −1 em ações sem relação com ele.",
      efeitos: [
        { tipo: "bonus", valor: -1, em: "reacoes", escopo: "social", relacao: "parametro" },
        { tipo: "bonus", valor: -1, em: "acoes", aplicacao: "condicional", condicao: "a ação não tem relação com quem deslumbra" },
      ],
      cancela: [c("credulo", "mesmo"), c("decepcionado", "mesmo"), c("deslumbrado", "mesmo"), c("enamorado", "outro")],
    }),
    E("empanturrado", "Empanturrado", 121, {
      resumo: "Estufado: −2 em engolir e −1 nas demais ações e reações físicas.",
      efeitos: [
        { tipo: "bonus", valor: -2, em: "acoes", acoes: ["engolir"] },
        { tipo: "bonus", valor: -1, em: "acoes", escopo: "fisica", exceto: ["engolir"] },
        { tipo: "bonus", valor: -1, em: "reacoes", escopo: "fisica" },
      ],
      ignora: [c("esfomeado")], cancela: [c("esfomeado")],
    }),
    E("enamorado", "Enamorado", 121, {
      parametro: "personagem",
      resumo: "Faz tudo para agradar alguém: −2 nas reações às ações sociais dele; +1 nas ações para protegê-lo.",
      efeitos: [
        { tipo: "bonus", valor: -2, em: "reacoes", escopo: "social", relacao: "parametro" },
        { tipo: "bonus", valor: 1, em: "acoes", aplicacao: "condicional", condicao: "a ação protege quem você ama" },
      ],
      ignora: [c("deslumbrado", "mesmo")],
      cancela: [c("credulo", "mesmo"), c("decepcionado", "mesmo"), c("deslumbrado", "mesmo"), c("enamorado", "outro")],
    }),
    E("ensurdecido", "Ensurdecido", 122, {
      resumo: "Falha automática em buscar, fichar, imitar, perceber ou rastrear pela audição; +1 de dificuldade quando ouvir importa (cantar, convencer, impressionar...).",
      efeitos: [
        { tipo: "falha", acoes: VISAO, aplicacao: "condicional", condicao: "depende da audição" },
        { tipo: "dificuldade", valor: 1, aplicacao: "condicional", condicao: "a audição importa nesta ação" },
      ],
      cancela: [c("concentrado")],
    }),
    E("enfeiticado", "Enfeitiçado", 122, {
      parametro: "acao",
      resumo: "Repete a cada turno a mesma ação física escolhida por quem enfeitiçou.",
      efeitos: [{ tipo: "obrigacao", aplicacao: "assistido" }],
      cancela: [c("concentrado"), c("inspirado")],
    }),
    E("esfomeado", "Esfomeado", 122, {
      resumo: "+2 em engolir; −1 nas demais ações físicas.",
      efeitos: [
        { tipo: "bonus", valor: 2, em: "acoes", acoes: ["engolir"] },
        { tipo: "bonus", valor: -1, em: "acoes", escopo: "fisica", exceto: ["engolir"] },
      ],
    }),
    E("furioso", "Furioso", 122, {
      resumo: "+1 de dano em ataques corpo a corpo e +1 em Músculos nas ações de força física; −1 em todas as demais ações.",
      efeitos: [
        { tipo: "bonus", valor: 1, em: "acoes", acoes: FORCA_FISICA, atributos: ["musculos"] },
        { tipo: "bonus", valor: -1, em: "acoes", exceto: FORCA_FISICA.concat(["atacar"]) },
        { tipo: "dano", valor: 1, acoes: ["atacar"], aplicacao: "condicional", padrao: true, condicao: "ataque corpo a corpo" },
      ],
      ignora: [c("escondido")],
      cancela: [c("aturdido"), c("cansado"), c("concentrado"), c("para-baixo"), c("inspirado"), c("escondido")],
    }),
    E("impressionado", "Impressionado", 122, {
      parametro: "personagem",
      resumo: "Marcado por alguém: −1 nas reações às ações sociais dele e −1 nas ações que o tenham como alvo.",
      efeitos: [
        { tipo: "bonus", valor: -1, em: "reacoes", escopo: "social", relacao: "parametro", intensidade: true },
        { tipo: "bonus", valor: -1, em: "acoes", relacao: "parametro", intensidade: true },
      ],
      cancela: [c("credulo", "mesmo"), c("decepcionado", "mesmo")],
    }),
    E("inconsciente", "Inconsciente", 123, {
      resumo: "Fora de combate: não se move, não age, não reage; imune a ações sociais.",
      efeitos: [{ tipo: "bloqueia", em: "ambos" }],
      foraDeCombate: true, imune: ["social"], movimento: "nenhum",
      ignora: [{ chave: "*", exceto: ["morto"] }],
      cancela: [c("aturdido"), c("cansado"), c("concentrado"), c("confuso"), c("furioso"), c("inspirado"), c("surpreso")],
    }),
    E("imobilizado", "Imobilizado", 123, {
      parametro: "captor",
      resumo: "Preso: sem ações físicas (exceto soltar-se) e sem movimentos; −2 nas reações a ações físicas; amordaçado: −2 nas ações sociais.",
      efeitos: [
        { tipo: "bloqueia", em: "acoes", escopo: "fisica", exceto: ["soltar-se"] },
        { tipo: "bonus", valor: -2, em: "reacoes", escopo: "fisica" },
        { tipo: "bonus", valor: -2, em: "acoes", escopo: "social", aplicacao: "condicional", condicao: "amordaçado" },
      ],
      movimento: "nenhum",
    }),
    E("inspirado", "Inspirado", 123, {
      parametro: "tarefa",
      resumo: "+1 (ou mais, se especialmente inspirado) na ação da tarefa escolhida.",
      efeitos: [{ tipo: "bonus", valor: 1, em: "acoes", aplicacao: "condicional", padrao: false, condicao: "a ação cumpre a tarefa da inspiração", intensidade: true }],
      cancela: [c("assustado"), c("aturdido"), c("cansado"), c("concentrado"), c("para-baixo"), c("furioso"), c("inspirado", "outro"), c("surpreso")],
    }),
    E("miolo-mole", "Miolo mole", 123, {
      resumo: "Cérebro frito: sem ações mentais e sociais; imune a ações mentais e sociais.",
      efeitos: [{ tipo: "bloqueia", em: "acoes", escopo: "mental" }, { tipo: "bloqueia", em: "acoes", escopo: "social" }],
      imune: ["mental", "social"],
      ignora: MENTE_SOCIAL.map(function (k) { return c(k); }), cancela: MENTE_SOCIAL.map(function (k) { return c(k); }),
    }),
    E("morto", "Morto", 123, {
      resumo: "Foi para a Terra dos Mortos; só volta se alguém convencer a Morte.",
      efeitos: [{ tipo: "bloqueia", em: "ambos" }], foraDeCombate: true, movimento: "nenhum",
      ignora: [{ chave: "*" }], cancela: [{ chave: "*" }],
    }),
    E("escondido", "Escondido", 124, {
      resumo: "Só pode ser alvo de buscar. Falhar numa ação que permita reação revela o esconderijo.",
      efeitos: [], alvoSo: ["buscar"],
    }),
    E("paralisado", "Paralisado", 124, {
      resumo: "Imóvel como estátua: sem movimentos, ações físicas e sociais; sem reações a ações físicas.",
      efeitos: [
        { tipo: "bloqueia", em: "acoes", escopo: "fisica" },
        { tipo: "bloqueia", em: "acoes", escopo: "social" },
        { tipo: "bloqueia", em: "reacoes", escopo: "fisica" },
      ],
      movimento: "nenhum",
    }),
    E("doente", "Doente", 124, {
      resumo: "−2 em todas as ações e reações.",
      efeitos: [{ tipo: "bonus", valor: -2, em: "ambos" }],
      ignora: [c("concentrado"), c("empanturrado"), c("furioso")], cancela: [c("concentrado"), c("empanturrado"), c("furioso")],
    }),
    E("esquisitao", "Esquisitão", 124, {
      resumo: "Incômodo para os outros: −2 nas ações sociais; +1 nas reações a ações sociais.",
      efeitos: [{ tipo: "bonus", valor: -2, em: "acoes", escopo: "social" }, { tipo: "bonus", valor: 1, em: "reacoes", escopo: "social" }],
    }),
    E("surpreso", "Surpreso", 124, {
      resumo: "Sem ação neste turno (o movimento continua); −1 nas reações físicas.",
      efeitos: [{ tipo: "bloqueia", em: "acoes" }, { tipo: "bonus", valor: -1, em: "reacoes", escopo: "fisica" }],
      turno: "semAcao",
      cancela: [c("concentrado")],
    }),
  ];
  /* Estados de saída de combate e sequelas oferecidos ao fim da cena (p. 75). */
  K.FORA_DE_COMBATE = ["inconsciente", "congelado", "paralisado", "miolo-mole", "morto"];
  K.SEQUELAS = ["doente", "cegado", "aturdido", "mancando", "ensurdecido", "esquisitao", "para-baixo", "cansado"];

  /* p. 26–28. Só heróis e personagens principais têm defeito. */
  K.DEFEITOS = [
    { chave: "compulsao", nome: "Compulsão", pagina: 26, parametro: "O comportamento compulsivo",
      gatilho: "Surge a chance de ceder à compulsão.",
      consequencia: "Concentrado na compulsão durante a cena até realizá-la (uma vez por história); se for impedido, furioso por uma cena.",
      enfrentamento: "Ignorar a compulsão para ajudar alguém ou fazer algo heroico.",
      ph: 1, estados: [{ chave: "concentrado", duracao: { tipo: "cena" } }, { chave: "furioso", duracao: { tipo: "cena" }, quando: "impedido" }] },
    { chave: "dependencia", nome: "Dependência", pagina: 26, parametro: "Do que depende",
      gatilho: "Passar um dia (ou uma história) sem se expor ao que depende.",
      consequencia: "Perde um nível de saúde.",
      enfrentamento: "Renunciar à dependência por um bem maior.", ph: 1, dano: 1 },
    { chave: "ilusao", nome: "Ilusão", pagina: 26, parametro: "A crença falsa e importante",
      gatilho: "Algo contradiz a ilusão.",
      consequencia: "Confuso por uma cena; na cena seguinte já racionalizou tudo.",
      enfrentamento: "Enfrentar a ilusão para evitar que outros sofram.", ph: 1, estados: [{ chave: "confuso", duracao: { tipo: "cena" } }] },
    { chave: "incompetencia", nome: "Incompetência", pagina: 27, parametro: "A ação", parametroAcao: true,
      gatilho: "Fazer a ação escolhida.",
      consequencia: "Nessa ação lança só 1 dado e só tem sucesso com 5 ou 6.",
      enfrentamento: "Arriscar-se fazendo a ação para ajudar ou fazer o bem.", ph: 1, regra: "incompetencia" },
    { chave: "medo", nome: "Medo", pagina: 27, parametro: "Do que tem medo",
      gatilho: "O objeto do medo está presente.",
      consequencia: "Fica assustado; magníficos de ações contra ele podem deixá-lo paralisado por 1 turno.",
      enfrentamento: "Enfrentar o medo para salvar alguém ou fazer o que é justo.", ph: 1, estados: [{ chave: "assustado", duracao: { tipo: "indefinido" }, quando: "presente" }] },
    { chave: "obrigacao", nome: "Obrigação", pagina: 27, parametro: "O código, juramento ou compromisso",
      gatilho: "Deixar de cumprir a obrigação.",
      consequencia: "Para baixo, perde todos os pontos de Herói e não ganha mais nem sai do estado até compensar.",
      enfrentamento: "Cumprir a obrigação e se meter em sérios apuros, ou quebrá-la por um bem maior.", ph: 1, regra: "obrigacao" },
    { chave: "vulnerabilidade", nome: "Vulnerabilidade", pagina: 28, parametro: "A substância ou circunstância",
      gatilho: "Exposição à vulnerabilidade.",
      consequencia: "Segurar dificuldade 1; perde um nível de saúde se falhar.",
      enfrentamento: "Ferir-se pela vulnerabilidade num ato heroico.", ph: 1, regra: "vulnerabilidade" },
    { chave: "suscetivel", nome: "Suscetível", pagina: 28, parametro: "O tipo de ação", parametroAcao: true,
      gatilho: "Reagir à ação a que é suscetível.",
      consequencia: "Nessas reações lança só 1 dado e só tem sucesso com 5 ou 6.",
      enfrentamento: "A suscetibilidade complica algo nobre ou heroico.", ph: 1, regra: "suscetivel" },
    { chave: "personalizado", nome: "Personalizado", pagina: 26, parametro: "Descrição",
      gatilho: "Combinado com o mestre.", consequencia: "Combinada com o mestre.", enfrentamento: "Combinado com o mestre.", ph: 1 },
  ];

  /* p. 76–78 */
  function arma(chave, nome, grupo, acao, reacao, maos, alcance, extra) {
    return Object.assign({ chave: chave, nome: nome, tipo: "arma", grupo: grupo, pagina: 77, acao: acao, reacao: reacao, maos: maos, alcance: alcance,
      acoes: grupo === "arremesso" ? ["lancar"] : ["atacar"], reacaoContra: ["atacar"] }, extra);
  }
  K.ARMAS = [
    arma("espada", "Espada", "corpo", 1, 1, 1, "C/C"),
    arma("espada-pesada", "Espada pesada", "corpo", 2, 1, 2, "C/C"),
    arma("nunchaku", "Nunchaku", "corpo", 1, 0, 2, "C/C"),
    arma("machado", "Machado", "corpo", 2, 0, 1, "C/C"),
    arma("machado-grande", "Machado grande", "corpo", 3, 0, 2, "C/C"),
    arma("faca", "Faca", "corpo", 1, 0, 1, "C/C"),
    arma("escudo-pequeno", "Escudo pequeno", "escudo", 0, 1, 1, "C/C", { reacaoContra: ["atacar", "lancar"] }),
    arma("escudo-grande", "Escudo grande", "escudo", 0, 2, 1, "C/C", { reacaoContra: ["atacar", "lancar"] }),
    arma("faca-arremesso", "Faca (arremesso)", "arremesso", 1, 0, 1, "1 área"),
    arma("shuriken", "Shuriken", "arremesso", 1, 0, 1, "1 área"),
    arma("dardo", "Dardo", "arremesso", 2, 0, 1, "1 área"),
    arma("funda", "Funda", "distancia", 0, 0, 1, "1 área"),
    arma("arco-curto", "Arco curto", "distancia", 1, 0, 1, "1 área"),
    arma("arco-longo", "Arco longo", "distancia", 2, 0, 1, "1 área"),
    arma("pistola-laser", "Pistola laser", "distancia", 1, 0, 1, "2 áreas"),
    arma("rifle-laser", "Rifle laser", "distancia", 2, 0, 2, "2 áreas"),
  ];
  K.ARMADURAS = [
    { chave: "armadura-leve", nome: "Armadura leve", tipo: "armadura", pagina: 78, reacao: 1, reacaoContra: ["atacar", "lancar"], protecao: 0, penalidade: 0, resumo: "+1 nas reações contra atacar e lançar." },
    { chave: "armadura-media", nome: "Armadura média", tipo: "armadura", pagina: 78, reacao: 0, protecao: 1, protegeContra: ["atacar", "lancar"], penalidade: 1, resumo: "−1 no dano de atacar e lançar; −1 nas ações físicas." },
    { chave: "armadura-pesada", nome: "Armadura pesada", tipo: "armadura", pagina: 78, reacao: 0, protecao: 2, protegeContra: ["atacar", "lancar"], penalidade: 2, resumo: "−2 no dano de atacar e lançar; −2 nas ações físicas." },
    { chave: "capacete", nome: "Capacete", tipo: "capacete", pagina: 78, protecao: 1, protegeContra: ["atacar", "lancar"], penalidadeSentidos: 1, resumo: "Protege 1 nível; −1 em buscar e perceber e nas reações contra espreitar e esconder." },
    { chave: "elmo", nome: "Elmo", tipo: "capacete", pagina: 78, protecao: 2, protegeContra: ["atacar", "lancar"], penalidadeSentidos: 2, resumo: "Protege 2 níveis; −2 em buscar e perceber e nas reações contra espreitar e esconder." },
  ];
  K.FERRAMENTAS = [
    { chave: "ferramenta", nome: "Ferramenta", tipo: "ferramenta", pagina: 76, bonus: 1, resumo: "+1 num uso de uma ação (o mestre pode valer em reações)." },
    { chave: "ferramenta-boa", nome: "Ferramenta muito boa", tipo: "ferramenta", pagina: 76, bonus: 2, resumo: "+2, ou +1 em vários usos." },
    { chave: "artefato-mitico", nome: "Artefato mítico", tipo: "ferramenta", pagina: 76, bonus: 3, resumo: "Até +3." },
  ];
  /* p. 29: objetos iniciais */
  K.EQUIPAMENTO_INICIAL = {
    pagina: 29,
    padrao: "Um objeto para cada atributo em destaque, cada um com +1 nas ações apropriadas daquele atributo.",
    alternativa: "Trocar todos por um único objeto com +2 num dos atributos em destaque.",
    narrativos: "Objetos narrativos sem bônus, combinados com o mestre.",
  };

  /* p. 82–90 */
  K.ESCOLAS = [
    { chave: "ar", nome: "Ar", pagina: 86, estados: ["credulo", "deslumbrado"], oposta: "rocha", resumo: "Ventos, tempestades, velocidade, arco-íris e luzes; lançar raios, voar e mudar cores." },
    { chave: "dimensional", nome: "Dimensional", pagina: 86, estados: ["impressionado", "escondido"], oposta: "mental", resumo: "Mudar forma e tamanho, teletransporte, invisibilidade, intangibilidade, invocar ou visitar outras dimensões." },
    { chave: "fogo", nome: "Fogo", pagina: 86, estados: ["queimando"], oposta: "gelo", resumo: "Criar e manipular chamas, voar envolto em fogo, esquentar as coisas." },
    { chave: "gelo", nome: "Gelo", pagina: 86, estados: ["congelado"], oposta: "fogo", resumo: "Baixar a temperatura, nevascas, água e tudo que o frio faz com ela." },
    { chave: "mental", nome: "Mental", pagina: 86, estados: ["concentrado", "confuso", "enfeiticado"], oposta: "dimensional", resumo: "Ilusões, controlar os outros, telecinese, telepatia, ler mentes, ficar mais esperto." },
    { chave: "morte", nome: "Morte", pagina: 87, estados: ["assustado", "doente"], oposta: "vida", resumo: "Demônios, mortos-vivos, transformações horrendas, pragas, doenças e fantasmas." },
    { chave: "rocha", nome: "Rocha", pagina: 87, estados: ["paralisado"], oposta: "ar", resumo: "Cristais, pedra, areia, vidro e minerais; petrificar, ficar duro como rocha, poderes das gemas." },
    { chave: "vida", nome: "Vida", pagina: 87, estados: ["aturdido", "inspirado"], oposta: "morte", resumo: "Animais e plantas, alterar corpos, curar, ficar mais forte e a natureza em geral." },
  ];

  /* p. 88–89 */
  K.NIVEIS_DE_ENCANTAMENTO = [
    { nivel: 0, pagina: 88, resumo: "Truque cosmético, sem regra de jogo. Sem custo, mas ainda é uma ação de dificuldade 0." },
    { nivel: 1, pagina: 88, resumo: "Equivale a uma ação, ou a uma proeza normal por uma cena. Um magnífico pode pôr um estado da escola no alvo." },
    { nivel: 2, pagina: 88, resumo: "Uma ação com um modificador, ou uma proeza poderosa (ou normal em dobro) por uma cena. Um magnífico põe um estado da escola além de outro efeito." },
    { nivel: 3, pagina: 89, resumo: "Dois modificadores (o mesmo duas vezes transforma o dobro em triplo, não em quádruplo), ou proeza normal em triplo / poderosa em dobro por uma cena." },
  ];
  K.MODIFICADORES_DE_ENCANTAMENTO = [
    { chave: "efeito-maior", nome: "Efeito maior", resumo: "O efeito dobra, inclusive o dos magníficos (no nível 3, repetido: triplo)." },
    { chave: "instantaneo", nome: "Instantâneo", resumo: "Uma ação de cena passa a levar um turno." },
    { chave: "duracao-maior", nome: "Duração maior", resumo: "A duração sobe um passo na escada do tempo." },
    { chave: "mais-alvos", nome: "Mais alvos", resumo: "Dois alvos, e cada magnífico dobra os alvos (no nível 3, repetido: três alvos e triplica)." },
    { chave: "area", nome: "Área", resumo: "Afeta todos de uma área." },
    { chave: "mais-alcance", nome: "Mais alcance", resumo: "Alcance ou área em dobro." },
  ];
  K.REGRA_PH_ENCANTAMENTO = { pagina: 88, resumo: "Imitar uma proeza que custa ponto de Herói mantém o custo, a não ser que o nível suba um." };
  K.FOCO = { pagina: 83, resumo: "Objeto mágico obrigatório para conjurar; não se destrói por meios mundanos; se for tirado, o mago fica sem magia até recuperá-lo. Não dá bônus e não é ferramenta." };
  K.POCOES = { pagina: 90, resumo: "Preparar: cozinhar com Teimosia, dificuldade nível + 1, só encantamentos da escola de quem prepara; quem prepara paga o custo (magníficos reduzem). Usar: quem bebe faz a conjuração com a Teimosia anotada na poção e paga o custo dela." };

  /* p. 80–81 */
  K.GANHOS_DE_PH = [
    { chave: "defeito", nome: "Enfrentar o defeito", pagina: 81 },
    { chave: "sacrificio", nome: "Sacrifício", pagina: 81 },
    { chave: "ajuda", nome: "Ajuda de outro jogador", pagina: 81, resumo: "Outro jogador passa 1 ponto dele, com a aprovação do mestre." },
    { chave: "estado-gratuito", nome: "Estado gratuito", pagina: 81, resumo: "Jogador e mestre combinam um estado por uma cena; a personagem ganha 1 ponto." },
    { chave: "xp", nome: "Comprado com 2 XP", pagina: 92, resumo: "Para usar na hora." },
    { chave: "proeza", nome: "Proeza", pagina: 32 },
    { chave: "mestre", nome: "Personagem do mestre (p. 212)", pagina: 212 },
    { chave: "ajuste", nome: "Ajuste manual", pagina: 80 },
  ];

  /* p. 90–93 */
  K.XP = {
    pagina: 90,
    criterios: [
      { chave: "divertiu", nome: "Se divertiu", pagina: 91 },
      { chave: "interpretou", nome: "Interpretou", pagina: 91 },
      { chave: "divertiuOutros", nome: "Divertiu os outros", pagina: 91 },
      { chave: "heroico", nome: "Foi heroico", pagina: 91 },
    ],
    resumoCriterios: "Cada parágrafo vale 1 ponto só se as três perguntas dele tiverem resposta sim; o mestre dá mais 2 (mais divertido e maior contribuição), que podem ir para a mesma pessoa.",
    compras: [
      { chave: "phInstantaneo", nome: "Ponto de Herói instantâneo", custo: 2, resumo: "Para usar imediatamente." },
      { chave: "trocarProeza", nome: "Trocar uma proeza", custo: 10, resumo: "Por outra da mesma potência (normal por normal, poderosa por poderosa); ser mágica não importa." },
      { chave: "proezaPoderosa", nome: "Normal → poderosa", custo: 20, resumo: "Troca uma proeza normal por uma poderosa, sem precisar de espaço." },
      { chave: "novaProeza", nome: "Nova proeza normal", custo: 30, resumo: "Acrescenta uma proeza normal." },
      { chave: "atributo", nome: "+1 num atributo em destaque", custo: 50, resumo: "Não dá proeza nova." },
      { chave: "novoAtributo", nome: "Novo atributo em destaque", custo: 100, resumo: "O atributo passa a 3, com uma proeza normal ou mágica (não poderosa), se o mestre aprovar." },
    ],
  };

  K.ACOES = K.ACOES || [];
  K.PROEZAS = K.PROEZAS || [];
  K.PERSONAGENS = K.PERSONAGENS || [];
  K.CRIATURAS = K.CRIATURAS || [];
  K.OBJETOS = K.OBJETOS || [];

  function porChave(lista) { var m = {}; (lista || []).forEach(function (x) { m[x.chave] = x; }); return m; }
  K.indexar = function () {
    K.ATRIBUTO_POR_CHAVE = porChave(K.ATRIBUTOS);
    K.ESTADO_POR_CHAVE = porChave(K.ESTADOS);
    K.TAMANHO_POR_CHAVE = porChave(K.TAMANHOS);
    K.DEFEITO_POR_CHAVE = porChave(K.DEFEITOS);
    K.ARMA_POR_CHAVE = porChave(K.ARMAS);
    K.ARMADURA_POR_CHAVE = porChave(K.ARMADURAS);
    K.FERRAMENTA_POR_CHAVE = porChave(K.FERRAMENTAS);
    K.ESCOLA_POR_CHAVE = porChave(K.ESCOLAS);
    K.ACAO_POR_CHAVE = porChave(K.ACOES);
    K.PROEZA_POR_CHAVE = porChave(K.PROEZAS);
    K.PERSONAGEM_POR_CHAVE = porChave(K.PERSONAGENS);
    K.CRIATURA_POR_CHAVE = porChave(K.CRIATURAS);
    K.OBJETO_POR_CHAVE = porChave(K.OBJETOS);
    return K;
  };
  K.indexar();
})(typeof window !== "undefined" ? window : globalThis);
