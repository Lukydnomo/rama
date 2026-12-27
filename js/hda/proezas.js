/* =====================================================================
   R.A.M.A. — Hora de Aventura · as proezas (p. 32–56)
   ---------------------------------------------------------------------
   As 182 proezas da lista do livro, com o atributo, os três símbolos
   (poderosa: ocupa dois espaços; mágica; exige especificação), a
   página e o que cada uma muda nas regras, com palavras próprias.

   efeitos (além dos de catalogo.js):
     { tipo: "substituir", atributo, troca: chave|"*", acoes, em,
       contra, condicao }       usar outro atributo naquela situação
     { tipo: "ignoraEstado", estados }      o estado não pega
     { tipo: "protecao", reduz: n|"metade"|"tudo", contra, magico }
     { tipo: "saude", valor }               caixas a mais
     { tipo: "ativacao", custo }            gasta ponto de Herói
     { tipo: "somarExtra", acoes }          o 6 soma um dado sem converter
     { tipo: "repetirSucessos" }            Rebelde
     { tipo: "iniciativa" }                 Rápido
     { tipo: "narrativo" }                  efeito assistido
   aplicacao: "automatico" (padrão) | "condicional" | "assistido"
   ===================================================================== */

(function (global) {
  "use strict";

  var K = global.RAMAHdACatalogo = global.RAMAHdACatalogo || {};

  function P(chave, nome, atributo, pagina, simbolos, resumo, efeitos, extra) {
    return Object.assign({
      chave: chave, nome: nome, atributo: atributo, pagina: pagina,
      poderosa: simbolos.indexOf("P") >= 0, magica: simbolos.indexOf("M") >= 0, especificar: simbolos.indexOf("E") >= 0,
      resumo: resumo, efeitos: efeitos || [],
    }, extra);
  }
  /* Atalhos de efeito. */
  function sub(atributo, troca, acoes, o) { return Object.assign({ tipo: "substituir", atributo: atributo, troca: troca, acoes: acoes, em: "acoes" }, o); }
  function bonus(valor, acoes, o) { return Object.assign({ tipo: "bonus", valor: valor, acoes: acoes, em: "acoes" }, o); }
  function facil(acoes, o) { return Object.assign({ tipo: "limiar", modo: "facilita", acoes: acoes, em: "acoes" }, o); }
  function auto(valor, acoes, o) { return Object.assign({ tipo: "automatico", valor: valor, acoes: acoes, em: "acoes" }, o); }
  function dano(valor, acoes, o) { return Object.assign({ tipo: "dano", valor: valor, acoes: acoes }, o); }
  function cond(texto, o) { return Object.assign({ aplicacao: "condicional", condicao: texto }, o); }
  var NARRA = { tipo: "narrativo", aplicacao: "assistido" };
  function ph(custo, texto) { return { tipo: "ativacao", custo: custo || 1, texto: texto || "" }; }

  K.PROEZAS = [
    /* ---------------- Jeitinho (p. 33–35) ---------------- */
    P("armas-improvisadas", "Armas improvisadas", "jeitinho", 33, "", "Luta com o que estiver à mão: Jeitinho no lugar de Confusão para atacar, quando usa objetos ao redor ou da mochila.",
      [sub("jeitinho", "confusao", ["atacar"], cond("lutando com objetos ao redor ou da mochila"))]),
    P("arma-incorporada", "Arma incorporada", "jeitinho", 33, "E", "Uma arma embutida no corpo ou na armadura: ataca com Jeitinho no lugar de Confusão, com os modificadores da arma.",
      [sub("jeitinho", "confusao", ["atacar"], cond("usando a arma incorporada"))], { especificacao: "A arma (ex.: rifle laser no ombro)" }),
    P("bem-equipado", "Bem equipado", "jeitinho", 33, "", "+1 em equipar-se.", [bonus(1, ["equipar-se"])]),
    P("blindado", "Blindado", "jeitinho", 33, "", "Reduz em 1 nível todo dano sofrido, exceto mágico.", [{ tipo: "protecao", reduz: 1, contraDano: "naoMagico" }]),
    P("boas-ideias", "Boas ideias", "jeitinho", 33, "", "+2 em inventar.", [bonus(2, ["inventar"])]),
    P("desmontar", "Desmontar", "jeitinho", 33, "P", "Jeitinho no lugar de Músculos em soltar-se, bloquear e quebrar.", [sub("jeitinho", "musculos", ["soltar-se", "bloquear", "quebrar"])]),
    P("disco-rigido", "Disco rígido", "jeitinho", 33, "", "Jeitinho em todas as ações de lembrar (o livro diz «no lugar de Cachola», mas lembrar usa Esperteza: vale para lembrar).", [sub("jeitinho", "*", ["lembrar"])]),
    P("dispositivo-de-camuflagem", "Dispositivo de camuflagem", "jeitinho", 33, "", "Jeitinho no lugar de Falastrice para esconder.", [sub("jeitinho", "falastrice", ["esconder"])]),
    P("equipamento-magico", "Equipamento mágico", "jeitinho", 33, "", "Em equipar-se, [M] dá ao objeto uma proeza mágica e [M][M] uma mágica poderosa (combinável com os usos normais).", [NARRA], { magnificos: { acao: "equipar-se", opcoes: [{ custo: 1, texto: "O objeto tem uma proeza mágica", grupo: "magica", efeito: { item: { proeza: "magica" } } }, { custo: 2, texto: "O objeto tem uma proeza mágica poderosa", grupo: "magica", efeito: { item: { proeza: "magica-poderosa" } } }] } }),
    P("gambiarra", "Gambiarra", "jeitinho", 34, "", "Em reparar, sucesso com 3 ou mais.", [facil(["reparar"])]),
    P("genio-inventor", "Gênio Inventor", "jeitinho", 34, "E", "Um sucesso automático ao inventar o tipo de treco escolhido.", [auto(1, ["inventar"], cond("inventando o tipo de treco escolhido", { padrao: true }))], { especificacao: "O tipo de treco (armas, foguetes...)" }),
    P("inventor-rapido", "Inventor rápido", "jeitinho", 34, "", "Gastando 1 ponto de Herói, inventa em um turno em vez de uma cena (poderosa: sem o gasto).", [ph(1, "Inventar em um turno"), NARRA], { variantePoderosa: "Sem gastar ponto de Herói." }),
    P("improvisar", "Improvisar", "jeitinho", 34, "P", "Jeitinho no lugar de Cachola em ciência, estudar e saber.", [sub("jeitinho", "cachola", ["ciencia", "estudar", "saber"])]),
    P("olhos-de-robo", "Olhos de robô", "jeitinho", 34, "P", "Jeitinho no lugar de Esperteza em buscar e perceber e nas reações a esconder (o livro diz «ocultar»).",
      [sub("jeitinho", "esperteza", ["buscar", "perceber"]), sub("jeitinho", "esperteza", null, { em: "reacoes", contra: ["esconder"] })]),
    P("partes-mecanicas", "Partes mecânicas", "jeitinho", 34, "PE", "Jeitinho no lugar de Músculos em três ações ligadas às partes mecânicas (pernas: cair, correr, saltar; braços: prender, empurrar, levantar...).",
      [sub("jeitinho", "musculos", "especificacao")], { especificacao: "Três ações das partes mecânicas", especificarAcoes: 3 }),
    P("provedor", "Provedor", "jeitinho", 34, "", "Sucesso automático em equipar-se para obter algo útil a outro personagem (e inútil para você).", [auto(1, ["equipar-se"], cond("o objeto é para outro personagem"))]),
    P("reatores", "Reatores", "jeitinho", 34, "", "Voa: dois movimentos de área por movimento e ignora obstáculos que exigiriam cair, saltar ou escalar.", [{ tipo: "movimento", areas: 2, voa: true }]),
    P("remendar", "Remendar", "jeitinho", 35, "", "Repara em um turno, mas o conserto dura 1 turno ([M] 3 turnos, [M][M] uma cena, [M][M][M] o resto da história).", [NARRA], { magnificos: { acao: "reparar", opcoes: [{ custo: 1, texto: "Funciona por 3 turnos" }, { custo: 2, texto: "Funciona por uma cena" }, { custo: 3, texto: "Funciona pelo resto da história" }] } }),

    /* ---------------- Confusão (p. 35–37) ---------------- */
    P("ameacador", "Ameaçador", "confusao", 35, "", "Confusão no lugar de Teimosia para assustar.", [sub("confusao", "teimosia", ["assustar"])]),
    P("armado", "Armado", "confusao", 35, "", "Confusão no lugar de Jeitinho em equipar-se para armas ou objetos de luta.", [sub("confusao", "jeitinho", ["equipar-se"], cond("armas ou objetos de luta"))]),
    P("contra-ataque", "Contra-ataque", "confusao", 35, "", "Ao superar um ataque corpo a corpo na reação com ao menos um magnífico, ataca de graça quem atacou, com tantos dados quanto os magníficos da defesa (poderosa: com toda a Confusão).", [{ tipo: "contraAtaque" }], { variantePoderosa: "Contra-ataca com a Confusão inteira." }),
    P("danca-de-guerra", "Dança de guerra", "confusao", 35, "", "Confusão no lugar de Maneirice em dançar para se preparar para uma luta.", [sub("confusao", "maneirice", ["dancar"], cond("dança de preparação para luta"))]),
    P("estrategia", "Estratégia", "confusao", 35, "", "Em combate, anima com Confusão no lugar de Maneirice; o inspirado ganha +1 adicional.", [sub("confusao", "maneirice", ["animar"], cond("em combate"))], { intensidade: { acao: "animar", valor: 1 } }),
    P("forcas-da-fraqueza", "Forças da fraqueza", "confusao", 35, "", "+1 em Confusão com só um nível de saúde livre; +2 com todos riscados.",
      [bonus(1, null, { atributos: ["confusao"], em: "ambos", condicaoSaude: "ultima" }), bonus(2, null, { atributos: ["confusao"], em: "ambos", condicaoSaude: "zerada" })]),
    P("gelitsu", "Gelítsu", "confusao", 35, "M", "Confusão no lugar de Jeitinho em equipar-se com armas ninja de gelo criadas do nada; [M] no ataque com elas deixa o alvo congelado.", [sub("confusao", "jeitinho", ["equipar-se"], cond("armas ninja de gelo"))], { magnificos: { acao: "atacar", opcoes: [{ custo: 1, texto: "Congelado (arma de gelítsu)", efeito: { estado: { chave: "congelado", duracao: { tipo: "turnos", restante: 1 } } } }] } }),
    P("grito-de-guerra", "Grito de guerra", "confusao", 36, "", "Confusão no lugar de Teimosia em assustar no meio de uma briga.", [sub("confusao", "teimosia", ["assustar"], cond("no meio de uma briga"))]),
    P("historias-de-guerra", "Histórias de Guerra", "confusao", 36, "", "Confusão no lugar de Contatos em impressionar contando causos de batalha.", [sub("confusao", "contatos", ["impressionar"], cond("contando causos de batalha"))]),
    P("inimigo-preferido", "Inimigo preferido", "confusao", 36, "E", "Contra o tipo de criatura escolhido, ataques têm sucesso com 3 ou mais.", [facil(["atacar"], cond("o alvo é do tipo escolhido"))], { especificacao: "O tipo de criatura" }),
    P("insensivel", "Insensível", "confusao", 36, "P", "Ignora o estado aturdido.", [{ tipo: "ignoraEstado", estados: ["aturdido"] }]),
    P("instintos-de-combate", "Instintos de combate", "confusao", 36, "", "Em combate, Confusão no lugar de Esperteza em perceber e nas reações a espreitar.",
      [sub("confusao", "esperteza", ["perceber"], cond("em combate")), sub("confusao", "esperteza", null, cond("em combate", { em: "reacoes", contra: ["espreitar"] }))]),
    P("investida", "Investida", "confusao", 36, "", "Depois de um ataque corpo a corpo bem-sucedido, gasta 1 ponto de Herói para empurrar de graça (poderosa: sem o gasto).", [ph(1, "Empurrar de graça após o ataque")], { variantePoderosa: "Sem gastar ponto de Herói." }),
    P("letal", "Letal", "confusao", 36, "PE", "Ataques bem-sucedidos com a arma escolhida causam +1 nível de dano.", [dano(1, ["atacar"], cond("com a arma escolhida", { padrao: true }))], { especificacao: "A arma" }),
    P("lutador", "Lutador", "confusao", 37, "P", "Confusão no lugar de Músculos nas ações e reações de prender e soltar-se.", [sub("confusao", "musculos", ["prender", "soltar-se"], { em: "ambos", contra: ["prender", "soltar-se"] })]),
    P("medir-forcas", "Medir forças", "confusao", 37, "", "Confusão no lugar de Contatos para fichar alguém que viu lutar.", [sub("confusao", "contatos", ["fichar"], cond("viu o alvo lutar"))]),
    P("ninja", "Ninja", "confusao", 37, "", "Em combate, Confusão no lugar de Falastrice para espreitar e esconder.", [sub("confusao", "falastrice", ["espreitar", "esconder"], cond("em combate"))]),
    P("preciso", "Preciso", "confusao", 37, "", "Ataques ignoram a redução de dano de armaduras (não a de proezas); com 1 ponto de Herói ignoram também Duro e Resistente.", [{ tipo: "ignoraArmadura" }, ph(1, "Ignorar Duro e Resistente")]),
    P("treinado", "Treinado", "confusao", 37, "E", "+1 dado em atacar com a arma escolhida.", [bonus(1, ["atacar"], cond("com a arma escolhida", { padrao: true }))], { especificacao: "A arma (ou mãos limpas)" }),
    P("veterano", "Veterano", "confusao", 37, "", "Confusão no lugar de Cachola em saber sobre armas, armaduras e guerra.", [sub("confusao", "cachola", ["saber"], cond("assunto de combate"))]),

    /* ---------------- Músculos (p. 37–42) ---------------- */
    P("acrobatico", "Acrobático", "musculos", 37, "P", "+1 em escalar, saltar e cair.", [bonus(1, ["escalar", "saltar", "cair"])]),
    P("agarrao-poderoso", "Agarrão poderoso", "musculos", 37, "", "+1 em prender e nas reações a soltar-se, quando segura com o corpo.", [bonus(1, ["prender"]), bonus(1, null, cond("segurando com o próprio corpo", { em: "reacoes", contra: ["soltar-se"], padrao: true }))]),
    P("alteracoes", "Alterações", "musculos", 38, "M", "Transforma partes do corpo em objetos simples: Músculos no lugar de Jeitinho em equipar-se para objetos simples.", [sub("musculos", "jeitinho", ["equipar-se"], cond("objeto simples feito do corpo"))]),
    P("armas-naturais", "Armas naturais", "musculos", 38, "P", "Ataque desarmado bem-sucedido causa +1 nível de dano.", [dano(1, ["atacar"], cond("ataque sem armas"))]),
    P("asas", "Asas", "musculos", 38, "", "Voa: ignora obstáculos que exigiriam cair, saltar ou escalar.", [{ tipo: "movimento", voa: true }]),
    P("barbatanas", "Barbatanas", "musculos", 38, "", "Move-se na água sem precisar de nadar.", [{ tipo: "movimento", agua: true }]),
    P("bruto", "Bruto", "musculos", 38, "", "Desarmado, Músculos no lugar de Confusão para atacar e para reagir a ataques.", [sub("musculos", "confusao", ["atacar"], cond("desarmado", { em: "ambos", contra: ["atacar"] }))]),
    P("duro", "Duro", "musculos", 38, "P", "Ignora 1 nível de dano de cada ataque.", [{ tipo: "protecao", reduz: 1, contraDano: "ataque", proeza: "duro" }]),
    P("elastico", "Elástico", "musculos", 39, "M", "Estica-se até uma área: ações e movimentos de alcance curto valem a uma área; passa obstáculos de saltar ou escalar com um movimento.", [{ tipo: "movimento", alcance: 1 }, NARRA]),
    P("encaixar", "Encaixar", "musculos", 39, "", "Reage a ataques não mágicos com Músculos no lugar de Confusão, ignorando efeitos de estados nessa reação (até paralisado ou imobilizado).", [sub("musculos", "confusao", null, cond("ataque não mágico", { em: "reacoes", contra: ["atacar"], padrao: true, ignoraEstados: true }))]),
    P("escorregadio", "Escorregadio", "musculos", 39, "", "+1 em soltar-se e nas reações a prender.", [bonus(1, ["soltar-se"]), bonus(1, null, { em: "reacoes", contra: ["prender"] })]),
    P("fugidio", "Fugidio", "musculos", 39, "", "+1 nas reações a atacar e 1 sucesso automático em esquivar.", [bonus(1, null, { em: "reacoes", contra: ["atacar"] }), auto(1, ["esquivar"])]),
    P("fundir", "Fundir", "musculos", 39, "M", "Gera objetos do próprio corpo: Músculos no lugar de Jeitinho em equipar-se (nada muito complexo); perde 1 nível de saúde até reabsorver o objeto.", [sub("musculos", "jeitinho", ["equipar-se"], cond("objeto não muito complexo, feito do corpo"))]),
    P("guelras", "Guelras", "musculos", 39, "", "Respira debaixo d'água: não precisa segurar a respiração.", [NARRA]),
    P("incansavel", "Incansável", "musculos", 39, "P", "Ignora o estado cansado e não precisa segurar contra fadiga ou sono.", [{ tipo: "ignoraEstado", estados: ["cansado"] }]),
    P("imune", "Imune", "musculos", 39, "PE", "Ignora todo o dano de um tipo bem específico.", [{ tipo: "protecao", reduz: "tudo", contraDano: "especificado" }], { especificacao: "O tipo de dano (ex.: veneno de cobra)" }),
    P("massivo", "Massivo", "musculos", 40, "", "Difícil de mover: Músculos no lugar de Confusão para empurrar e +1 nas reações a empurrar.", [sub("musculos", "confusao", ["empurrar"]), bonus(1, null, { em: "reacoes", contra: ["empurrar"] })]),
    P("mudanca-de-tamanho", "Mudança de tamanho", "musculos", 40, "M", "Muda uma categoria de tamanho por movimento (com 1 ponto de Herói, quantas quiser num movimento) e recebe os modificadores do novo tamanho; encolher pode deixar fora de combate.", [{ tipo: "tamanho" }, ph(1, "Mudar todas as categorias num movimento")]),
    P("musculos-temiveis", "Músculos temíveis", "musculos", 40, "", "Músculos no lugar de Teimosia para assustar.", [sub("musculos", "teimosia", ["assustar"])]),
    P("panico-explosivo", "Pânico explosivo", "musculos", 40, "M", "Ao ficar assustado, a próxima ação é explodir: um ataque com Músculos contra todos da área (quem gastar 1 ponto de Herói escapa); depois perde toda a saúde até a cena seguinte.", [NARRA], { gatilho: "assustado" }),
    P("poses", "Poses", "musculos", 40, "", "Músculos no lugar de Maneirice para flertar.", [sub("musculos", "maneirice", ["flertar"])]),
    P("pulador", "Pulador", "musculos", 40, "", "Um sucesso automático em saltar.", [auto(1, ["saltar"])]),
    P("regeneracao", "Regeneração", "musculos", 40, "PME", "Recupera 1 nível de saúde por turno, exceto o dano do tipo especificado (marque esse dano à parte).", [{ tipo: "regeneracao" }], { especificacao: "O tipo de dano que não regenera" }),
    P("resistente", "Resistente", "musculos", 40, "PE", "−2 níveis em todo dano do tipo especificado.", [{ tipo: "protecao", reduz: 2, contraDano: "especificado", proeza: "resistente" }], { especificacao: "O tipo de dano (cortes, fogo, venenos...)" }),
    P("toque-magico", "Toque mágico", "musculos", 40, "ME", "Ao tocar alguém num ataque ou ao prender, [M] põe um estado ligado ao toque (queimando, congelado, paralisado...).", [NARRA], { especificacao: "O toque (fogo, gelo, paralisante...)", magnificos: { acao: ["atacar", "prender"], opcoes: [{ custo: 1, texto: "Estado do toque mágico", efeito: { estado: { escolher: true, duracao: { tipo: "turnos", restante: 1 } } } }] } }),
    P("vigoroso", "Vigoroso", "musculos", 41, "", "+1 caixa de saúde (cinco no lugar de quatro).", [{ tipo: "saude", valor: 1 }]),

    /* ---------------- Cachola (p. 42–43) ---------------- */
    P("aplicado", "Aplicado", "cachola", 41, "", "Cachola no lugar de Jeitinho em inventar.", [sub("cachola", "jeitinho", ["inventar"])]),
    P("ataque-mental", "Ataque mental", "cachola", 41, "M", "Ataca com o poder da mente: Cachola no lugar de Confusão, até duas áreas de distância.", [sub("cachola", "confusao", ["atacar"], cond("ataque mental (até 2 áreas)"))]),
    P("dedutivo", "Dedutivo", "cachola", 41, "P", "Cachola no lugar de Esperteza em buscar e perceber e nas reações a espreitar e esconder.",
      [sub("cachola", "esperteza", ["buscar", "perceber"]), sub("cachola", "esperteza", null, { em: "reacoes", contra: ["espreitar", "esconder"] })]),
    P("efeito-domino", "Efeito dominó", "cachola", 41, "", "Cachola no lugar de Músculos para bloquear.", [sub("cachola", "musculos", ["bloquear"])]),
    P("erudito", "Erudito", "cachola", 41, "E", "Um sucesso automático em saber sobre o campo escolhido.", [auto(1, ["saber"], cond("o assunto é do campo escolhido", { padrao: true }))], { especificacao: "O campo do conhecimento" }),
    P("hipnose", "Hipnose", "cachola", 41, "M", "Convence com Cachola no lugar de Maneirice (o alvo olha um foco) e, além do efeito normal, deixa o alvo concentrado na ação mandada por 1 turno ([M] 3 turnos, [M][M] cena, [M][M][M] história).",
      [sub("cachola", "maneirice", ["convencer"], cond("hipnotizando (o alvo olha o foco)"))], { noSucesso: { acao: "convencer", estado: { chave: "concentrado", duracao: { tipo: "turnos", restante: 1 }, parametro: "tarefa" } },
        magnificos: { acao: "convencer", opcoes: [{ custo: 1, texto: "Concentrado por 3 turnos", grupo: "hipnose", efeito: { duracao: { tipo: "turnos", restante: 3 } } }, { custo: 2, texto: "Concentrado por uma cena", grupo: "hipnose", efeito: { duracao: { tipo: "cena" } } }, { custo: 3, texto: "Concentrado pelo resto da história", grupo: "hipnose", efeito: { duracao: { tipo: "historia" } } }] } }),
    P("jargao-cientifico", "Jargão científico", "cachola", 41, "", "Cachola no lugar de Falastrice em enganar; os magníficos podem dar confuso no lugar de crédulo.", [sub("cachola", "falastrice", ["enganar"])]),
    P("leitura-mental", "Leitura mental", "cachola", 42, "M", "Como fichar, mas com Cachola, dificuldade sempre 2 e o alvo reage com Teimosia; cada [M], uma pergunta a mais.", [sub("cachola", "contatos", ["fichar"], cond("leitura mental (dificuldade 2, reação Teimosia)"))]),
    P("mao-mental", "Mão mental", "cachola", 42, "PM", "Pega e larga objetos a uma área; empurrar, levantar e prender objetos a uma área com Cachola no lugar de Músculos, e lançar com Cachola no lugar de Confusão.",
      [sub("cachola", "musculos", ["empurrar", "levantar", "prender"], cond("com a mente, em objetos")), sub("cachola", "confusao", ["lancar"], cond("com a mente"))]),
    P("medico", "Médico", "cachola", 42, "", "+2 em curar.", [bonus(2, ["curar"])]),
    P("mente-cientifica", "Mente científica", "cachola", 42, "", "Reage a encantamentos com Cachola no lugar de Teimosia; pode curar estados mágicos com Cachola.", [sub("cachola", "teimosia", null, { em: "reacoes", contra: ["conjurar"] })]),
    P("meticuloso", "Meticuloso", "cachola", 42, "", "Cachola no lugar de Esperteza em buscar.", [sub("cachola", "esperteza", ["buscar"])]),
    P("razoavel", "Razoável", "cachola", 42, "", "Cachola no lugar de Maneirice para convencer.", [sub("cachola", "maneirice", ["convencer"])]),
    P("telepatia", "Telepatia", "cachola", 42, "PM", "Ações sociais sem falar, a até duas áreas, mesmo paralisado.", [NARRA], { liberaSocialParalisado: true }),

    /* ---------------- Contatos (p. 43–44) ---------------- */
    P("autoridade", "Autoridade", "contatos", 42, "E", "No contexto do campo escolhido, anima com Contatos no lugar de Maneirice e +1.", [sub("contatos", "maneirice", ["animar"], cond("contexto do campo escolhido")), bonus(1, ["animar"], cond("contexto do campo escolhido"))], { especificacao: "O campo (ciência, magia, festas...)" }),
    P("bom-partido", "Bom partido", "contatos", 42, "", "Contatos no lugar de Maneirice para flertar; −2 se o alvo está enamorado de outro.", [sub("contatos", "maneirice", ["flertar"]), bonus(-2, ["flertar"], cond("o alvo está enamorado de outro"))]),
    P("crivel", "Crível", "contatos", 42, "", "Contatos no lugar de Falastrice em enganar.", [sub("contatos", "falastrice", ["enganar"])]),
    P("discreto", "Discreto", "contatos", 43, "", "Contatos no lugar de Falastrice em esconder.", [sub("contatos", "falastrice", ["esconder"])]),
    P("familia-grande", "Família grande", "contatos", 43, "", "+2 em contatar alguém genérico de uma profissão (um parente).", [bonus(2, ["contatar"], cond("procurando alguém genérico de uma profissão"))]),
    P("festeiro", "Festeiro", "contatos", 43, "", "Sucesso automático em ações sociais numa festa.", [auto(1, null, cond("numa festa", { escopo: "social" }))]),
    P("infame", "Infame", "contatos", 43, "", "Contatos no lugar de Teimosia para assustar.", [sub("contatos", "teimosia", ["assustar"])]),
    P("influente", "Influente", "contatos", 43, "", "Sucesso automático em convencer para entrar onde não deveria.", [auto(1, ["convencer"], cond("entrar de penetra"))]),
    P("jeito-com-pessoas", "Jeito com pessoas", "contatos", 43, "", "Em fichar, sucesso com 3 ou mais.", [facil(["fichar"])]),
    P("legal", "Legal", "contatos", 43, "", "Sucesso automático em impressionar.", [auto(1, ["impressionar"])]),
    P("popular", "Popular", "contatos", 43, "E", "Ao convencer, afeta com um teste todos os presentes do grupo escolhido.", [NARRA], { especificacao: "O grupo (pessoas doces, aventureiros...)" }),
    P("reputacao", "Reputação", "contatos", 43, "", "Contatos no lugar de Maneirice para convencer.", [sub("contatos", "maneirice", ["convencer"])]),
    P("respeitavel", "Respeitável", "contatos", 43, "", "+2 nas reações a convencer e enganar.", [bonus(2, null, { em: "reacoes", contra: ["convencer", "enganar"] })]),
    P("viajante", "Viajante", "contatos", 44, "", "Contatos no lugar de Cachola em saber sobre história, geografia e lendas.", [sub("contatos", "cachola", ["saber"], cond("história, geografia ou lendas"))]),

    /* ---------------- Esperteza (p. 45–47) ---------------- */
    P("astuto", "Astuto", "esperteza", 44, "", "+1 ponto de experiência ao fim de cada sessão.", [{ tipo: "xpExtra", valor: 1 }]),
    P("atento", "Atento", "esperteza", 44, "P", "+1 em perceber e nas reações a espreitar; com 1 ponto de Herói ignora na hora o estado surpreso, qualquer que seja a duração.", [bonus(1, ["perceber"]), bonus(1, null, { em: "reacoes", contra: ["espreitar"] }), ph(1, "Ignorar surpreso")]),
    P("autodidata", "Autodidata", "esperteza", 44, "P", "Esperteza no lugar de Cachola em ciência, estudar e saber.", [sub("esperteza", "cachola", ["ciencia", "estudar", "saber"])]),
    P("chef", "Chef", "esperteza", 44, "", "Sucesso automático em cozinhar.", [auto(1, ["cozinhar"])]),
    P("copiador", "Copiador", "esperteza", 44, "", "Em imitar, cada magnífico soma um dado sem deixar de ser magnífico.", [{ tipo: "somarExtra", acoes: ["imitar"] }]),
    P("detectar-o-mal", "Detectar o mal", "esperteza", 44, "M", "Ficha com Esperteza no lugar de Contatos quantos quiser na área, para saber se há mal primordial (vampiros, demônios...); os alvos reagem com Teimosia.", [sub("esperteza", "contatos", ["fichar"], cond("detectando o mal"))]),
    P("engenhoso", "Engenhoso", "esperteza", 44, "", "Esperteza no lugar de Jeitinho em inventar.", [sub("esperteza", "jeitinho", ["inventar"])]),
    P("incredulo", "Incrédulo", "esperteza", 44, "", "Nas reações a distrair e enganar, sucesso com 3 ou mais.", [facil(null, { em: "reacoes", contra: ["distrair", "enganar"] })]),
    P("inquietante", "Inquietante", "esperteza", 45, "", "Esperteza no lugar de Teimosia para assustar; pode dar esquisitão no lugar de assustado.", [sub("esperteza", "teimosia", ["assustar"])], { trocaEstado: { acao: "assustar", de: "assustado", para: "esquisitao" } }),
    P("intuitivo", "Intuitivo", "esperteza", 45, "", "Em buscar e nas reações a esconder, sucesso com 3 ou mais.", [facil(["buscar"]), facil(null, { em: "reacoes", contra: ["esconder"] })]),
    P("joquei", "Jóquei", "esperteza", 45, "", "Sucesso automático em cavalgar.", [auto(1, ["cavalgar"])]),
    P("olfato-agucado", "Olfato aguçado", "esperteza", 45, "", "Cheira até duas áreas; +1 em buscar, rastrear e perceber por odores; +1 nas reações a espreitar e esconder quando o olfato ajuda.",
      [bonus(1, ["buscar", "rastrear", "perceber"], cond("usando o olfato")), bonus(1, null, cond("o olfato ajuda", { em: "reacoes", contra: ["espreitar", "esconder"] }))]),
    P("olho-critico", "Olho crítico", "esperteza", 45, "", "Esperteza no lugar de Contatos para fichar alguém diante de você.", [sub("esperteza", "contatos", ["fichar"], cond("o alvo está diante de você"))]),
    P("pontaria", "Pontaria", "esperteza", 45, "", "Ataques à distância com Esperteza no lugar de Confusão; obstáculos não aumentam a dificuldade.", [sub("esperteza", "confusao", ["atacar"], cond("ataque com arma de alcance"))], { ignoraObstaculos: true }),
    P("raios-oculares", "Raios oculares", "esperteza", 45, "M", "Ataca com Esperteza no lugar de Confusão usando os raios dos olhos, a uma área; com 1 ponto de Herói, também se defende de ataques com Esperteza.",
      [sub("esperteza", "confusao", ["atacar"], cond("raios oculares")), sub("esperteza", "confusao", null, cond("defesa com raios (1 ponto de Herói)", { em: "reacoes", contra: ["atacar"], custoPH: 1 }))]),
    P("rapido", "Rápido", "esperteza", 45, "", "Age sempre primeiro (entre vários rápidos, a iniciativa normal); com 1 ponto de Herói, uma ação ou movimento extra no turno.", [{ tipo: "iniciativa" }, ph(1, "Ação ou movimento extra")]),
    P("ver-fraqueza", "Ver fraqueza", "esperteza", 45, "P", "Esperteza no lugar de Músculos em soltar-se (de amarras), bloquear e quebrar.", [sub("esperteza", "musculos", ["bloquear", "quebrar"]), sub("esperteza", "musculos", ["soltar-se"], cond("contra amarras, não contra alguém"))]),

    /* ---------------- Falastrice (p. 47–50) ---------------- */
    P("autoengano", "Autoengano", "falastrice", 46, "", "Falastrice no lugar de Teimosia para concentrar-se.", [sub("falastrice", "teimosia", ["concentrar-se"])]),
    P("dissimulado", "Dissimulado", "falastrice", 46, "", "+1 em esconder.", [bonus(1, ["esconder"])]),
    P("egocentrico", "Egocêntrico", "falastrice", 46, "", "Anima ou canta para si mesmo com Falastrice no lugar de Maneirice.", [sub("falastrice", "maneirice", ["animar", "cantar"], cond("sobre si mesmo"))]),
    P("escapista", "Escapista", "falastrice", 46, "", "Soltar-se de cordas e correntes (não de alguém) com Falastrice no lugar de Músculos e +1.", [sub("falastrice", "musculos", ["soltar-se"], cond("amarras, não alguém")), bonus(1, ["soltar-se"], cond("amarras, não alguém"))]),
    P("fanfarrao", "Fanfarrão", "falastrice", 46, "", "Falastrice no lugar de Contatos para impressionar.", [sub("falastrice", "contatos", ["impressionar"])]),
    P("farsante", "Farsante", "falastrice", 46, "", "Em enganar, sucesso com 3 ou mais.", [facil(["enganar"])]),
    P("fintar", "Fintar", "falastrice", 46, "", "Falastrice no lugar de Músculos em esquivar e no lugar de Confusão nas reações a atacar e lançar.", [sub("falastrice", "musculos", ["esquivar"]), sub("falastrice", "confusao", null, { em: "reacoes", contra: ["atacar", "lancar"] })]),
    P("flutuar", "Flutuar", "falastrice", 46, "P", "Desliza sobre o chão: Falastrice no lugar de Músculos em cair, correr e esquivar.", [sub("falastrice", "musculos", ["cair", "correr", "esquivar"])]),
    P("furtivo", "Furtivo", "falastrice", 46, "", "Se o alvo está distraído ou concentrado, ou você está escondido: ataca com Falastrice no lugar de Confusão e +1.", [sub("falastrice", "confusao", ["atacar"], cond("alvo distraído/concentrado ou você escondido")), bonus(1, ["atacar"], cond("alvo distraído/concentrado ou você escondido"))]),
    P("gabar-se", "Gabar-se", "falastrice", 46, "", "Falastrice no lugar de Maneirice para flertar.", [sub("falastrice", "maneirice", ["flertar"])]),
    P("incorporeo", "Incorpóreo", "falastrice", 47, "PM", "Fica incorpóreo com um movimento: não pode ser alvo de ações físicas, mas as faz normalmente.", [{ tipo: "forma", forma: "incorporeo", imuneFisico: true }]),
    P("inflar-se", "Inflar-se", "falastrice", 47, "", "Falastrice no lugar de Teimosia para assustar.", [sub("falastrice", "teimosia", ["assustar"])]),
    P("ligeiro", "Ligeiro", "falastrice", 47, "", "Em roubar, sucesso com 3 ou mais.", [facil(["roubar"])]),
    P("massageador-de-ego", "Massageador de Ego", "falastrice", 47, "", "Falastrice no lugar de Maneirice para animar.", [sub("falastrice", "maneirice", ["animar"])]),
    P("rei-do-drama", "Rei do drama", "falastrice", 47, "", "Ganha 1 ponto de Herói a cada teste que termina sem nenhum sucesso.", [{ tipo: "reiDoDrama" }]),
    P("sigiloso", "Sigiloso", "falastrice", 47, "", "+1 em espreitar.", [bonus(1, ["espreitar"])]),
    P("substituidor", "Substituidor", "falastrice", 47, "", "Com uma cena de preparo, se faz passar por alguém conhecido do mesmo tamanho; quem conhece o original pede um enganar a cada encontro. (Poderosa ou mágica: o disfarce leva um movimento.)", [NARRA], { variantePoderosa: "O disfarce leva só um movimento." }),
    P("tagarela", "Tagarela", "falastrice", 47, "", "Falastrice no lugar de Maneirice para convencer; os magníficos podem dar confuso no lugar de crédulo.", [sub("falastrice", "maneirice", ["convencer"])]),
    P("teleporte", "Teleporte", "falastrice", 47, "ME", "Com um movimento e 1 ponto de Herói, vai de um lugar a outro a qualquer distância, cumprida a condição escolhida.", [ph(1, "Teleportar-se")], { especificacao: "A condição do teleporte" }),
    P("trapaceiro", "Trapaceiro", "falastrice", 48, "", "Falastrice no lugar de Esperteza em jogar e +2; falhar revela a trapaça.", [sub("falastrice", "esperteza", ["jogar"]), bonus(2, ["jogar"], cond("trapaceando", { padrao: true }))]),
    P("trambiqueiro", "Trambiqueiro", "falastrice", 48, "", "Em distrair, sucesso com 3 ou mais.", [facil(["distrair"])]),

    /* ---------------- Maneirice (p. 49–51) ---------------- */
    P("amigavel", "Amigável", "maneirice", 48, "", "Maneirice no lugar de Contatos para contatar um amigo que resolva.", [sub("maneirice", "contatos", ["contatar"], cond("procurando um amigo"))]),
    P("apaixonado", "Apaixonado", "maneirice", 48, "", "Ao gastar um ponto de Herói para somar dados, soma três em vez de dois.", [{ tipo: "phDados", valor: 3 }]),
    P("cancao-magica", "Canção mágica", "maneirice", 48, "M", "Em cantar, cada magnífico soma um dado sem deixar de ser magnífico, e a canção pode pôr o estado que quiser.", [{ tipo: "somarExtra", acoes: ["cantar"] }]),
    P("don-juan", "Don Juan", "maneirice", 49, "", "+3 na primeira vez que flerta com alguém; −1 nas vezes seguintes com a mesma pessoa.", [bonus(3, ["flertar"], cond("primeira vez com esse personagem")), bonus(-1, ["flertar"], cond("já flertou com esse personagem antes"))]),
    P("empatia-animal", "Empatia animal", "maneirice", 49, "", "Ações sociais funcionam com animais; Maneirice no lugar de Esperteza para cavalgar.", [sub("maneirice", "esperteza", ["cavalgar"])]),
    P("encantador", "Encantador", "maneirice", 49, "", "Maneirice no lugar de Falastrice em enganar.", [sub("maneirice", "falastrice", ["enganar"])]),
    P("enganador", "Enganador", "maneirice", 49, "", "Maneirice no lugar de Falastrice para roubar.", [sub("maneirice", "falastrice", ["roubar"])]),
    P("entusiasta", "Entusiasta", "maneirice", 49, "", "+2 em animar.", [bonus(2, ["animar"])]),
    P("esponjoso", "Esponjoso", "maneirice", 49, "P", "Dano contundente (quedas, socos, porretes, esmagamento) cai pela metade, arredondando para baixo.", [{ tipo: "protecao", reduz: "metade", contraDano: "contundente" }]),
    P("labia", "Lábia", "maneirice", 49, "", "+1 em convencer.", [bonus(1, ["convencer"])]),
    P("lider", "Líder", "maneirice", 49, "", "Quando anima alguém para uma ação, também fica inspirado para essa ação.", [NARRA], { aoAnimar: { estado: "inspirado", alvo: "si" } }),
    P("metamorfo", "Metamorfo", "maneirice", 50, "ME", "Com um movimento e 1 ponto de Herói, vira o tipo de coisa ou animal escolhido (tamanho e atributos a critério do mestre); voltar custa um movimento.", [{ tipo: "forma", forma: "metamorfo", livre: true }, ph(1, "Transformar-se")], { especificacao: "No que se transforma" }),
    P("muito-legal", "Muito legal", "maneirice", 50, "", "Maneirice no lugar de Confusão nas reações a atacar e lançar.", [sub("maneirice", "confusao", null, { em: "reacoes", contra: ["atacar", "lancar"] })]),
    P("negociador", "Negociador", "maneirice", 50, "", "Sucesso automático em convencer para negociar.", [auto(1, ["convencer"], cond("negociação, compra ou venda"))]),
    P("poeta", "Poeta", "maneirice", 50, "", "Em convencer ou enganar falando em verso, cada magnífico soma um dado sem deixar de ser magnífico.", [{ tipo: "somarExtra", acoes: ["convencer", "enganar"], aplicacao: "condicional", condicao: "falando em verso" }]),
    P("reconfortar", "Reconfortar", "maneirice", 50, "", "Maneirice no lugar de Cachola para curar outros (em si mesmo, continua Cachola).", [sub("maneirice", "cachola", ["curar"], cond("curando outro personagem"))]),
    P("sedutor", "Sedutor", "maneirice", 50, "", "+1 em flertar.", [bonus(1, ["flertar"])]),
    P("sorriso-torto", "Sorriso torto", "maneirice", 50, "", "Maneirice no lugar de Teimosia para assustar.", [sub("maneirice", "teimosia", ["assustar"])]),
    P("voz-melodiosa", "Voz melodiosa", "maneirice", 50, "", "+2 em cantar.", [bonus(2, ["cantar"])]),

    /* ---------------- Teimosia (p. 51–56) ---------------- */
    P("azedo", "Azedo", "teimosia", 51, "", "Sucesso automático nas reações a convencer e flertar.", [auto(1, null, { em: "reacoes", contra: ["convencer", "flertar"] })]),
    P("aterrorizar", "Aterrorizar", "teimosia", 51, "ME", "Assusta com sucesso em 3 ou mais e pode deixar o alvo paralisado em vez de assustado.", [facil(["assustar"])], { especificacao: "Como aterroriza", trocaEstado: { acao: "assustar", de: "assustado", para: "paralisado" } }),
    P("birrento", "Birrento", "teimosia", 51, "", "Ao falhar, pode ficar furioso; se a falha teve zero sucessos, fica furioso obrigatoriamente.", [{ tipo: "birrento" }]),
    P("cabecudo", "Cabeçudo", "teimosia", 51, "", "+2 nas reações a convencer e a magias que forçam a agir (enfeitiçar, hipnose, raio enfeitiçante).", [bonus(2, null, { em: "reacoes", contra: ["convencer"] }), bonus(2, null, cond("magia que força a agir", { em: "reacoes" }))]),
    P("chapeu-magico", "Chapéu mágico", "teimosia", 51, "M", "Teimosia no lugar de Jeitinho em equipar-se enquanto tiver o chapéu; perdê-lo dá 1 ponto de Herói.", [sub("teimosia", "jeitinho", ["equipar-se"], cond("com o chapéu", { padrao: true }))]),
    P("controle-mental", "Controle mental", "teimosia", 51, "PM", "Como prender, com Teimosia na ação e na reação: decide o que o controlado faz no turno dele (conta como um movimento seu); ele só escapa da ordem gastando 1 ponto de Herói (e fica parado) e só pode soltar-se com Teimosia.", [sub("teimosia", "musculos", ["prender"], cond("controle mental"))], { reacao: "teimosia" }),
    P("curador", "Curador", "teimosia", 52, "M", "Teimosia no lugar de Cachola para curar; cura também estados mágicos.", [sub("teimosia", "cachola", ["curar"])]),
    P("elemental", "Elemental", "teimosia", 52, "ME", "Um ser do elemento escolhido: ligado à escola correspondente; o toque dá o estado do elemento; −2 no dano do próprio elemento e dano dobrado do elemento oposto.", [{ tipo: "protecao", reduz: 2, contraDano: "elemento" }, { tipo: "elemental" }], { especificacao: "O elemento (fogo, água/gelo, terra, ar)" }),
    P("enfeiticar", "Enfeitiçar", "teimosia", 52, "PME", "Como convencer com Teimosia, dificuldade 0, contra todos da área que percebam o feitiço: ficam enfeitiçados na ação escolhida por 1 turno ([M] 3 turnos, [M][M] cena, [M][M][M] aventura).",
      [sub("teimosia", "maneirice", ["convencer"], cond("enfeitiçando"))], { especificacao: "Como enfeitiça e o que os enfeitiçados fazem", estadoNoSucesso: { chave: "enfeiticado", duracao: { tipo: "turnos", restante: 1 } } }),
    P("forma-monstruosa", "Forma monstruosa", "teimosia", 52, "M", "Muda de forma com um movimento: +1 em Músculos e Confusão, +1 em assustar, −1 em Maneirice e Falastrice.",
      [{ tipo: "forma", forma: "monstruosa", atributos: { musculos: 1, confusao: 1, maneirice: -1, falastrice: -1 }, acoes: { assustar: 1 } }]),
    P("forma-monstruosa-gigante", "Forma monstruosa gigante", "teimosia", 53, "PM", "Muda de forma com um movimento: +2 em Músculos, +1 em Confusão, +2 em assustar, −2 em Maneirice e Falastrice, e tamanho gigante.",
      [{ tipo: "forma", forma: "monstruosa-gigante", atributos: { musculos: 2, confusao: 1, maneirice: -2, falastrice: -2 }, acoes: { assustar: 2 }, tamanho: "gigante" }]),
    P("imbativel", "Imbatível", "teimosia", 53, "", "+1 nível de saúde.", [{ tipo: "saude", valor: 1 }]),
    P("incomodo", "Incômodo", "teimosia", 53, "", "Teimosia no lugar de Falastrice para distrair; pode dar confuso no lugar de concentrado.", [sub("teimosia", "falastrice", ["distrair"])], { trocaEstado: { acao: "distrair", de: "concentrado", para: "confuso" } }),
    P("insistente", "Insistente", "teimosia", 53, "", "Ao falhar, pode ficar concentrado nessa ação até conseguir.", [{ tipo: "insistente" }]),
    P("intimidador", "Intimidador", "teimosia", 53, "", "Teimosia no lugar de Maneirice para convencer; com magníficos, o alvo fica assustado em vez de convencido.", [sub("teimosia", "maneirice", ["convencer"])]),
    P("invisibilidade", "Invisibilidade", "teimosia", 53, "PM", "Com um movimento e 1 ponto de Herói, fica escondido na hora; buscar para encontrá-lo tem dificuldade 3.", [ph(1, "Ficar invisível")], { aoAtivar: { estado: "escondido", alvo: "si" } }),
    P("irascivel", "Irascível", "teimosia", 53, "", "Ao receber assustado, confuso, para baixo ou decepcionado, pode trocar por furioso.", [{ tipo: "trocaPorFurioso", estados: ["assustado", "confuso", "para-baixo", "decepcionado"] }]),
    P("lancar-raios", "Lançar raios", "teimosia", 53, "ME", "Lança raios com Teimosia no lugar de Confusão, a uma área, e pode causar estados ligados à natureza dos raios.", [sub("teimosia", "confusao", ["lancar"], cond("lançando raios"))], { especificacao: "A natureza dos raios (fogo, luz, gelo...)" }),
    P("mago", "Mago", "teimosia", 54, "PME", "Membro de uma das oito escolas: faz encantamentos dela (ver magia).", [{ tipo: "magia" }], { especificacao: "A escola", escolhaEscola: true }),
    P("maldicao", "Maldição", "teimosia", 54, "PME", "Transmite uma maldição (mudança indesejada e definitiva, que pode ser detida a tempo), combinada com o mestre.", [NARRA], { especificacao: "A maldição, como se transmite e como se reverte" }),
    P("mandao", "Mandão", "teimosia", 54, "", "Teimosia no lugar de Maneirice para animar.", [sub("teimosia", "maneirice", ["animar"])]),
    P("olhos-de-mago", "Olhos de mago", "teimosia", 54, "M", "Com magia envolvida, Teimosia no lugar de Esperteza em buscar e perceber e nas reações a esconder e espreitar.",
      [sub("teimosia", "esperteza", ["buscar", "perceber"], cond("há magia envolvida")), sub("teimosia", "esperteza", null, cond("há magia envolvida", { em: "reacoes", contra: ["esconder", "espreitar"] }))]),
    P("persistente", "Persistente", "teimosia", 54, "", "Teimosia no lugar de Esperteza em buscar.", [sub("teimosia", "esperteza", ["buscar"])]),
    P("portal", "Portal", "teimosia", 54, "PM", "Com um movimento e 1 ponto de Herói, abre um portal para outra dimensão (fica aberto 3 turnos depois que alguém atravessa, ou uma cena).", [ph(1, "Abrir um portal")]),
    P("possessao", "Possessão", "teimosia", 54, "PM", "Possui alguém com uma ação de prender feita com Teimosia (ação e reação); age com o corpo do alvo; o alvo tenta soltar-se com Teimosia uma vez por cena (mais com ponto de Herói).", [sub("teimosia", "musculos", ["prender"], cond("possessão"))], { reacao: "teimosia" }),
    P("raio-enfeiticante", "Raio enfeitiçante", "teimosia", 55, "PME", "Como lançar a duas áreas, com Teimosia na ação e na reação: em vez de dano, o alvo fica enfeitiçado na ação escolhida por 1 turno ([M] 3 turnos, [M][M] cena, [M][M][M] aventura).",
      [sub("teimosia", "confusao", ["lancar"], cond("raio enfeitiçante"))], { especificacao: "A ação imposta pelo raio", estadoNoSucesso: { chave: "enfeiticado", duracao: { tipo: "turnos", restante: 1 } } }),
    P("rebelde", "Rebelde", "teimosia", 55, "", "Quem age para influenciar o seu jeito de agir (convencer, animar...) repete todos os sucessos e fica com o segundo resultado.", [{ tipo: "rebelde", acoes: ["convencer", "animar", "enganar", "flertar", "assustar", "impressionar"] }]),
    P("sugar-energia", "Sugar energia", "teimosia", 55, "PM", "Com 1 ponto de Herói, por uma cena: prender com Teimosia (ação e reação) deixa o alvo inconsciente em vez de imobilizado, e cada alvo absorvido dá +1 nível de saúde.", [ph(1, "Ativar por uma cena"), sub("teimosia", "musculos", ["prender"], cond("sugando energia"))], { reacao: "teimosia" }),
    P("transformacao", "Transformação", "teimosia", 55, "ME", "Com 1 ponto de Herói e prender com Teimosia (ação e reação), transforma o alvo no tipo escolhido por 1 turno ([M] 3 turnos, [M][M] cena, [M][M][M] história); ele tenta soltar-se com Teimosia, dificuldade 3.", [ph(1, "Transformar alguém"), sub("teimosia", "musculos", ["prender"], cond("transformando"))], { especificacao: "No que transforma os outros", reacao: "teimosia" }),
    P("translucido", "Translúcido", "teimosia", 56, "PM", "Translúcido com um movimento: +1 em espreitar, esconder (a si) e assustar, e +1 nas reações a atacar.",
      [{ tipo: "forma", forma: "translucido", acoes: { espreitar: 1, esconder: 1, assustar: 1 }, reacoes: { atacar: 1 } }]),
    P("troca-cromatica", "Troca cromática", "teimosia", 56, "M", "Muda a cor das coisas (um movimento); contra alguém é como lançar com Teimosia (ação e reação) e, no lugar do dano, o alvo muda de cor (pode ganhar um estado apropriado).", [sub("teimosia", "confusao", ["lancar"], cond("raio de cores"))], { reacao: "teimosia" }),
    P("valente", "Valente", "teimosia", 56, "", "Sucesso automático nas reações a assustar, que pode anular um magnífico (não vale diante do objeto do próprio medo).", [auto(1, null, cond("não é o objeto do seu medo", { em: "reacoes", contra: ["assustar"], padrao: true, comoMagnifico: true }))]),
    P("voar", "Voar", "teimosia", 56, "M", "Move duas áreas por movimento e ignora obstáculos que exigiriam cair, saltar ou escalar.", [{ tipo: "movimento", areas: 2, voa: true }]),
  ];

  if (K.indexar) K.indexar();
})(typeof window !== "undefined" ? window : globalThis);
