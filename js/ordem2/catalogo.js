/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · catálogo
   ---------------------------------------------------------------------
   Os dados dos três playtests, com a fonte de cada um:

     Alpha  "Ordem Paranormal RPG 2 — Playtest Alpha" (pp. 14–26) e as
            fichas do Ato II (ZIP de extras do Alpha)
     Beta   "Ordem 2 — Playtest Beta, Missões 1 e 2" (pp. 2, 6–25) e as
            fichas dos ZIPs de extras do Beta (Missão 1 e Missão 2)
     Gamma  "Ordem Paranormal RPG 2 — Playtest Gamma v1.0" (pp. 44–111)
            e os extras dele: a fonte mais recente das regras gerais. O
            conteúdo novo (vocações, ocupações, níveis, equipamento…)
            fica em gamma.js, carregado logo depois deste arquivo.

   Precedência das regras gerais: Gamma → Beta → Alpha. O que veio antes
   continua valendo quando é compatível e não foi substituído.

   Nada aqui é texto do livro: são números, nomes e resumos próprios das
   regras, com a página. Onde as fontes divergem, DIVERGENCIAS diz qual
   comportamento o R.A.M.A. adota e qual teste o fixa (docs/ORDEM2.md).

   Ordem II é um sistema À PARTE do `ordem` (Ordem Paranormal, 1ª
   edição): nada de categoria, crédito, PE, SAN ou crítico de Ordem I.

   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  /* A versão destes DADOS (presets, catálogos). Uma ficha copiada de um
     preset guarda a versão de então; quando os dados mudarem, a ficha
     NÃO é atualizada sozinha — a tela só avisa. */
  var VERSAO_DADOS = 1;

  var FONTES = {
    alpha: { nome: "Playtest Alpha", curto: "Alpha" },
    alphaAto2: { nome: "Playtest Alpha — fichas do Ato II", curto: "Alpha Ato II" },
    beta: { nome: "Playtest Beta — Missões 1 e 2", curto: "Beta" },
    betaFichas: { nome: "Playtest Beta — fichas de personagens", curto: "Beta (fichas)" },
    gamma: { nome: "Playtest Gamma", curto: "Gamma" },
    gammaExtras: { nome: "Playtest Gamma — fichas e Arsenal da Van", curto: "Gamma (extras)" },
  };
  function referencia(fonte, pagina) {
    var f = FONTES[fonte] || { curto: fonte };
    return f.curto + (pagina ? " p. " + pagina : "");
  }

  /* ---------------------------------------------------------------
     PERFIS DE REGRAS E AMBIENTAÇÃO
     --------------------------------------------------------------- */
  /* v9.4: UM conjunto de regras. Os antigos "perfis de regras" ficam só
     como LEGADO: dizem de que playtest veio uma ficha, uma mesa ou um
     preset (Fonte) e qual ambientação ela usava — nunca escolhem regra. */
  var REGRAS = {
    id: "ordem2-unificada", versao: 2, nome: "Regras do Playtest Gamma",
    texto: "Playtest Gamma como referência das regras gerais; do Beta e do Alpha, o que continua compatível e não foi substituído. Não é edição oficial.",
  };
  var PERFIS_REGRAS = {
    "alpha-contemporaneo": { id: "alpha-contemporaneo", nome: "Playtest Alpha", curto: "Alpha", fonte: "alpha", ambientacao: "contemporaneo" },
    "beta-vigilia": { id: "beta-vigilia", nome: "Playtest Beta", curto: "Beta", fonte: "beta", ambientacao: "vigilia" },
  };
  PERFIS_REGRAS["gamma-contemporaneo"] = { id: "gamma-contemporaneo", nome: "Playtest Gamma", curto: "Gamma", fonte: "gamma", ambientacao: "contemporaneo" };
  var ORDEM_PERFIS_REGRAS = ["gamma-contemporaneo", "alpha-contemporaneo", "beta-vigilia"];
  var AMBIENTACOES = {
    contemporaneo: { nome: "Contemporâneo (Ordo Realitas)", curto: "Contemporâneo" },
    vigilia: { nome: "Contos da Vigília (Idade Média)", curto: "Contos da Vigília" },
  };
  var ORDEM_AMBIENTACOES = ["contemporaneo", "vigilia"];
  function ambientacaoValida(a) { if (AMBIENTACOES[a]) return a; if (PERFIS_REGRAS[a]) return PERFIS_REGRAS[a].ambientacao; return "contemporaneo"; }
  var TERMO_OCUPACAO = "Ocupação";

  /* ---------------------------------------------------------------
     ATRIBUTOS E DEGRAUS (Alpha p. 16; Beta p. 8)
     --------------------------------------------------------------- */
  var ATRIBUTOS = {
    fisico: { nome: "Físico", curto: "FÍS" },
    mente: { nome: "Mente", curto: "MEN" },
    emocao: { nome: "Emoção", curto: "EMO" },
  };
  var ORDEM_ATRIBUTOS = ["fisico", "mente", "emocao"];
  /* d20 só quando um efeito autoriza (Alpha p. 20; Beta p. 12). */
  var DEGRAUS = [4, 6, 8, 10, 12];
  var ESCALA_ATRIBUTO = { 4: "Abaixo da média", 6: "Média humana", 8: "Acima da média", 10: "Muito acima da média", 12: "Ápice humano", 20: "Sobre-humano (paranormal)" };
  var ESCALA_PERICIA = { 4: "Destreinado", 6: "Treinado", 8: "Especialista", 10: "Mestre", 12: "Grão-mestre", 20: "Sobre-humano (paranormal)" };

  /* ---------------------------------------------------------------
     PERÍCIAS — UMA lista (v9.4). Atributo-base e escopo do Beta (p. 9),
     com exemplos contemporâneos; Máquinas e Tecnologia (Alpha p. 17) e
     Animais (Beta p. 9) continuam. Nomes contemporâneos, com aliases de
     entrada: Bruxaria → Ocultismo, Ofício e Metalurgia → a chave
     `metalurgia` (rótulo "Ofício"). Metalurgia não vira Máquinas nem
     Tecnologia: são competências distintas.
     Gamma (pp. 101–105): Persuasão passou a se chamar Carisma e
     Pesquisar, Inspecionar. As CHAVES guardadas nas fichas continuam
     `persuasao` e `pesquisar`; os dois nomes são aceitos na entrada.
     Animais e Ofício não estão nas 20 do Gamma: ficam para a Vigília e
     para quem já tinha, sem virar Sobrevivência sozinhos.
     As listas de cada playtest ficam como FONTE (PERICIAS_ALPHA/BETA).
     --------------------------------------------------------------- */
  var PERICIAS = [
    ["acrobacia", "Acrobacia", "fisico", "Ginástica, equilíbrio e parkour (skate e patins, na ambientação contemporânea)."],
    ["animais", "Animais", "emocao", "Manejar e acalmar animais, montar e conduzir."],
    ["aptidao", "Aptidão", "mente", "Conhecimento em um campo específico (especialização)."],
    ["atletismo", "Atletismo", "fisico", "Correr, saltar, escalar, nadar, remar."],
    ["crime", "Crime", "fisico", "Furtar, abrir fechaduras, ocultar objetos, falsificar documentos."],
    ["disciplina", "Disciplina", "emocao", "Estudar, meditar, resistir a traumas e sustos."],
    ["enganacao", "Enganação", "emocao", "Mentir, disfarçar-se, seduzir."],
    ["furtividade", "Furtividade", "fisico", "Esconder-se, andar sem ser visto ou ouvido."],
    ["intimidar", "Intimidar", "emocao", "Assustar e coagir pessoas."],
    ["intuicao", "Intuição", "emocao", "\"Sexto sentido\" sobre pessoas e ambientes."],
    ["luta", "Luta", "fisico", "Atacar desarmado ou com armas corpo a corpo."],
    ["maquinas", "Máquinas", "mente", "Operar e consertar máquinas, dirigir veículos."],
    ["medicina", "Medicina", "mente", "Primeiros socorros, tratamentos, necropsias."],
    ["ocultismo", "Ocultismo", "mente", "Conhecimento sobre o paranormal (chamado Bruxaria na Vigília)."],
    ["metalurgia", "Ofício", "mente", "Fabricar e consertar objetos; a especialização diz o ofício (ex.: Metalurgia)."],
    ["percepcao", "Percepção", "mente", "Notar coisas pelos sentidos, revistar lugares."],
    ["persuasao", "Carisma", "emocao", "Convencer, causar boa impressão, negociar (Persuasão, no Alpha e no Beta)."],
    ["pesquisar", "Inspecionar", "mente", "Examinar documentos, objetos e cenas, analisar evidências (Pesquisar, no Alpha)."],
    ["pontaria", "Pontaria", "fisico", "Atacar com armas de arremesso ou de disparo."],
    ["sobrevivencia", "Sobrevivência", "mente", "Acampar, rastrear, orientar-se na natureza, lidar com animais."],
    ["tecnologia", "Tecnologia", "mente", "Operar dispositivos, hackear redes."],
    ["vigor", "Vigor", "fisico", "Fôlego, venenos, suportar ferimentos."],
  ];
  /* Fonte: as listas impressas de cada playtest (só consulta). */
  var PERICIAS_ALPHA = ["acrobacia", "aptidao", "atletismo", "crime", "disciplina", "enganacao", "furtividade", "intimidar", "intuicao", "luta", "maquinas", "medicina", "ocultismo", "percepcao", "persuasao", "pesquisar", "pontaria", "sobrevivencia", "tecnologia", "vigor"];
  var PERICIAS_BETA = ["acrobacia", "animais", "aptidao", "atletismo", "ocultismo", "crime", "disciplina", "enganacao", "furtividade", "intimidar", "intuicao", "pesquisar", "luta", "medicina", "metalurgia", "percepcao", "persuasao", "pontaria", "sobrevivencia", "vigor"];
  /* Aptidão: a UNIÃO das especializações; a ambientação só ordena as
     sugestões. */
  var ESPECIALIZACOES = {
    contemporaneo: ["Artes", "Atualidades", "Burocracia", "Exatas", "Humanas", "Tática"],
    vigilia: ["Artes", "Erudição", "Folclore", "Guerra", "Nobreza", "Religião"],
  };
  var TODAS_ESPECIALIZACOES = ["Artes", "Atualidades", "Burocracia", "Erudição", "Exatas", "Folclore", "Guerra", "Humanas", "Nobreza", "Religião", "Tática"];
  function especializacoes(ambientacao) {
    var sug = ESPECIALIZACOES[ambientacaoValida(ambientacao)] || [];
    return sug.concat(TODAS_ESPECIALIZACOES.filter(function (e) { return sug.indexOf(e) < 0; }));
  }
  var ALIASES = { oficio: "metalurgia", "ofício": "metalurgia", bruxaria: "ocultismo", inspecionar: "pesquisar", carisma: "persuasao" };
  function chaveDePericia(chave) { var c = String(chave || "").toLowerCase(); return ALIASES[c] || c; }

  /* O argumento (antigo perfil) é ignorado: a lista é uma só. */
  function listaDePericias() {
    return PERICIAS.map(function (p) { return { chave: p[0], nome: p[1], atributo: p[2], texto: p[3] }; }).sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt"); });
  }
  function pericia(_perfil, chave) {
    var c = chaveDePericia(chave);
    return listaDePericias().filter(function (p) { return p.chave === c; })[0] || null;
  }
  /* O nome da tela é o contemporâneo, em qualquer ambientação. */
  function nomeDaPericia(_perfil, chave) {
    var p = pericia(null, chave);
    return p ? p.nome : String(chave || "");
  }
  /* Compartilhar: Inspecionar, DT 10 (Gamma p. 76; a mesma perícia nos
     playtests anteriores). O Mestre pode trocar. */
  function periciaDePesquisa() { return "pesquisar"; }

  /* ---------------------------------------------------------------
     PERFIS (Alpha p. 14; Beta p. 6)
     --------------------------------------------------------------- */
  var PERFIS = {
    executor: { nome: "Executor", texto: "Age primeiro e insiste até conseguir." },
    analista: { nome: "Analista", texto: "Observa, entende e se prepara antes de agir." },
    vigilante: { nome: "Vigilante", texto: "Atento aos arredores; age primeiro e decide sob pressão." },
  };
  var ORDEM_PERFIS = ["executor", "analista", "vigilante"];

  /* A habilidade de perfil: o efeito mais recente (Gamma pp. 91–93). */
  var HABILIDADE_DE_PERFIL = { executor: "impeto", analista: "avaliacao", vigilante: "prontidao" };

  /* ---------------------------------------------------------------
     HABILIDADES
     `motor` diz ao motor (js/ordem2/motor.js) o que automatizar; o resto
     é confirmação narrativa. janela: acao | antes | depois | passiva |
     reacao | inicioCombate | inicioCena. limite: rodada | cena |
     cenaConflito | missao | porAlvoCena.
     --------------------------------------------------------------- */
  var HABILIDADES = {
    impeto: { nome: "Ímpeto", fonte: "gamma", pagina: 91, perfil: "executor",
      texto: "Barra com 3 espaços; cada falha num teste relevante preenche 1. Ação livre: 1 espaço dá +d4 num teste; 3 aumentam um atributo em um passo até o fim da cena. Esvazia no fim da cena.",
      motor: { tipo: "impeto", espacos: 3, zeraFimCena: true, opcoes: [{ custo: 1, efeito: "dado", faces: 4 }, { custo: 3, efeito: "passoAtributo" }] } },
    impeto_fervilhante: { nome: "Ímpeto Fervilhante", fonte: "betaFichas", ficha: "Malik",
      texto: "No início de cada cena, preenche 1 espaço da barra de ímpeto.", motor: { tipo: "impetoInicioCena", espacos: 1 } },
    avaliacao: { nome: "Análise", fonte: "gamma", pagina: 92, perfil: "analista",
      texto: "Uma ação dá 2 marcadores (máximo 4). Depois de rolar, cada marcador muda um dado em +1 ou −1, dentro das faces dele. Os não usados somem no fim da cena. (Avaliação, no Alpha.)",
      motor: { tipo: "analise", ganho: 2, maximo: 4, zeraFimCena: true } },
    leitura_combate: { nome: "Leitura de Combate", fonte: "beta", pagina: 7, ficha: "Rhiona",
      texto: "Em combate, gastar uma ação para se defender dá 1 marcador de Análise.", motor: { tipo: "marcadorAoDefender", ganho: 1 } },
    segredo_do_aco: { nome: "Segredo do Aço", fonte: "beta", pagina: 7, ficha: "Rhiona",
      texto: "Sabe usar equipamento marcial; um item vestido que dá pontos de armadura dá 1 ponto a mais.", motor: { tipo: "armaduraExtra", valor: 1 } },
    prontidao: { nome: "Prontidão", fonte: "gamma", pagina: 93, perfil: "vigilante",
      texto: "Uma vez por rodada, quando você ou outro ser em alcance curto faz um teste, gaste 2 PD para rolar de novo (ou fazer o outro rolar de novo) um dado que não deu 1.",
      motor: { tipo: "prontidao", pd: 2, limite: "rodada" } },
    antecipacao_tatica: { nome: "Antecipação Tática", fonte: "betaFichas", ficha: "Sira",
      texto: "No início de qualquer combate, gaste 2 PD para ganhar uma rodada em que age antes dos demais.", motor: { tipo: "rodadaAntecipada", pd: 2 } },
    foco_mental: { nome: "Foco Mental", fonte: "alpha", pagina: 15,
      texto: "Num teste mental (com o atributo Mente), gaste PD para receber um dado bônus. O custo e o dado dependem da ficha.",
      motor: { tipo: "dadoPorPd", atributo: "mente", pd: 2, faces: 4 } },
    olhar_infalivel: { nome: "Olhar Infalível", fonte: "alphaAto2", ficha: "Amanda",
      texto: "Num teste de examinar, gaste 2 PD para rolar de novo um dos dados.", motor: { tipo: "rerrolarExaminar", pd: 2 } },
    amor_descoberta: { nome: "Amor pela Descoberta", fonte: "alphaAto2", ficha: "Antônio",
      texto: "Quando examina um ponto de interesse e recebe informação nova, recupera 1 PD.", motor: { tipo: "pdAoDescobrir", pd: 1 } },
    mentoria: { nome: "Mentoria", fonte: "alphaAto2", ficha: "Antônio e Cavan",
      texto: "Ao ajudar, faça um teste da perícia usada contra DT 7. Se passar, quem foi ajudado pode trocar um dos dados dele pela sua rolagem alta.", motor: { tipo: "mentoria", dt: 7 } },
    incansavel: { nome: "Incansável", fonte: "alphaAto2", ficha: "Heitor",
      texto: "Uma vez por cena de conflito, gaste 5 PV para fazer uma ação extra.", motor: { tipo: "acaoExtraPorPv", pv: 5, limite: "cenaConflito" } },
    linha_de_tiro: { nome: "Linha de Tiro", fonte: "alphaAto2", ficha: "Heitor",
      texto: "Proficiência com armas de fogo; num ataque com elas, gaste 4 PD para +d10.", motor: { tipo: "dadoEmAtaque", categoria: "fogo", pd: 4, faces: 10 } },
    estoico: { nome: "Estoico", fonte: "alphaAto2", ficha: "Raven",
      texto: "+d6 em testes de trauma; na primeira vez em cada cena em que faz um teste de trauma, recupera 9 PD.", motor: { tipo: "estoico", faces: 6, pd: 9 } },
    para_bellum: { nome: "Para Bellum", fonte: "alphaAto2", ficha: "Raven",
      texto: "Proficiência com armas de fogo; dano com elas +2.", motor: { tipo: "danoPorCategoria", categoria: "fogo", valor: 2 } },
    tecnica_medicinal: { nome: "Técnica Medicinal", fonte: "alphaAto2", ficha: "Val",
      texto: "Efeitos de cura que você usa curam +1 PV (ou +1 PV por dado).", motor: { tipo: "curaExtra", valor: 1 } },
    varredura_ampla: { nome: "Varredura Ampla", fonte: "alphaAto2", ficha: "Val",
      texto: "Ao investigar um ponto de interesse, escolha duas perícias e receba as informações de ambas.", motor: { tipo: "duasPericias" } },
    esquiva: { nome: "Esquiva", fonte: "betaFichas", ficha: "Rowan",
      texto: "Uma vez por rodada, ao sofrer um ataque, faça um teste de Acrobacia oposto como ação livre; se vencer, evita o ataque.", motor: { tipo: "esquiva", limite: "rodada" } },
    espectro_lobo: { nome: "Espectro, o Lobo", fonte: "betaFichas", ficha: "Rowan",
      texto: "Um lobo parceiro dá +d6 em ataques corpo a corpo; se esse dado der 1, o lobo se machuca e não ajuda até o fim da cena.", motor: { tipo: "parceiro", faces: 6, ataque: "corpo" } },
    arsenal_herborista: { nome: "Arsenal de Herborista", fonte: "betaFichas", ficha: "Muirenn",
      texto: "Preparados de uso único (uma ação e um alvo): tônico de urtiga-feroz (Físico +1 passo por uma cena), bálsamo de confrei (2d4 PV; outro alvo fica parado na rodada) e pote de vespa (ataque à distância com Sobrevivência, dano RA+1; o alvo que sobreviver perde a próxima ação).",
      motor: { tipo: "consumiveis" } },
    curandeiro: { nome: "Curandeiro", fonte: "betaFichas", ficha: "Cavan",
      texto: "Uma ação e 2 PD: teste de Medicina (DT 7); se passar, cura PV do aliado iguais à RA. Uma vez por cena em cada alvo.", motor: { tipo: "curaPorTeste", pd: 2, dt: 7, pericia: "medicina", limite: "porAlvoCena" } },
    sorrateiro: { nome: "Sorrateiro", fonte: "betaFichas", ficha: "Sira",
      texto: "Num teste de Crime ou Furtividade, gaste 3 PD para +d8.", motor: { tipo: "dadoPorPd", pericias: ["crime", "furtividade"], pd: 3, faces: 8 } },
    guardia: { nome: "Guardiã", fonte: "betaFichas", ficha: "Sorcha",
      texto: "+1 PV por patamar (já anotado na ficha). Uma vez por rodada, quando um aliado em alcance curto sofre um ataque, gaste 2 PD para se tornar o alvo.", motor: { tipo: "redirecionarAtaque", pd: 2, limite: "rodada" } },
    instinto_sobrevivencia: { nome: "Instinto de Sobrevivência", fonte: "betaFichas", ficha: "Sorcha",
      texto: "Com metade ou menos dos PV máximos, recebe um aumento de passo em todos os testes.", motor: { tipo: "passoComPvBaixo" } },
    heranca: { nome: "Herança", fonte: "betaFichas", ficha: "Cormac",
      texto: "A categoria de riqueza aumenta em 1 (as regras de compra virão depois).", motor: { tipo: "narrativa" } },
    plano_estrategico: { nome: "Plano Estratégico", fonte: "betaFichas", ficha: "Cormac",
      texto: "Uma ação e 3 PD: teste de Aptidão (Guerra) contra DT 7. Se passar, o grupo recebe d6, mais d6 a cada 3 pontos acima da DT, para gastar em testes até o fim da cena.",
      motor: { tipo: "reservaDeGrupo", pd: 3, dt: 7, pericia: "aptidao", especializacao: "Guerra", faces: 6 } },
  };

  /* As habilidades de perfil ANTIGAS (v9.0–9.3): o id antigo leva à
     unificada; o texto original fica na procedência da ficha. */
  var HABILIDADES_LEGADAS = {
    impeto_alpha3: { nova: "impeto", nome: "Ímpeto", fonte: "alpha", pagina: 15, texto: "Barra com 3 espaços; cada teste falho preenche 1. Gaste 1 espaço para +d4 num teste ou 3 para aumentar um atributo em um passo até o fim da cena." },
    impeto_alpha5: { nova: "impeto", nome: "Ímpeto", fonte: "alphaAto2", pagina: null, texto: "Barra com 5 espaços; cada teste falho preenche 1. Gaste 1 para +d4, 2 para +d10, 3 para aumentar um atributo até o fim da cena ou 5 para uma ação extra na rodada.",
      /* A exceção de Heitor, mantida no Gamma: só da ficha dele. */
      param: { espacos: 5, opcoes: [{ custo: 1, efeito: "dado", faces: 4 }, { custo: 2, efeito: "dado", faces: 10 }, { custo: 3, efeito: "passoAtributo" }] },
      textoAtual: "Barra com 5 espaços; cada falha num teste relevante preenche 1. Ação livre: 1 espaço dá +d4 num teste, 2 dão +d10 e 3 aumentam um atributo em um passo até o fim da cena. Esvazia no fim da cena." },
    impeto_beta: { nova: "impeto", nome: "Ímpeto", fonte: "betaFichas", pagina: null, texto: "Barra com 5 espaços; cada teste falho preenche 1. Ação livre: 1 espaço dá +d4 num teste; 3 aumentam um atributo até o fim da cena; 3 dão uma ação extra em cena de conflito. Esvazia no fim da cena." },
    analise_beta: { nova: "avaliacao", nome: "Análise", fonte: "beta", pagina: 7, texto: "Uma ação dá 2 marcadores (máximo 4). Depois de rolar, cada marcador muda um dado em +1 ou −1, dentro das faces dele. Os não usados somem no fim da cena." },
    avaliacao_alpha: { nova: "avaliacao", nome: "Avaliação", fonte: "alphaAto2", pagina: null, texto: "Uma ação e 2 PD para observar um ser ou ambiente: recebe 2 dados bônus d4 para testes relativos a ele (+2d4 num teste ou +d4 em dois). No máximo 2 dados por esta habilidade." },
    prontidao_alpha: { nova: "prontidao", nome: "Prontidão", fonte: "alphaAto2", pagina: null, texto: "No início de qualquer conflito, gaste 3 PD para ganhar uma rodada em que age antes dos demais personagens e NPCs." },
    prontidao_beta: { nova: "prontidao", nome: "Prontidão", fonte: "betaFichas", pagina: null, texto: "Uma vez por rodada, quando você ou outro ser em alcance curto faz um teste, gaste 2 PD para rolar de novo um dado que não deu 1. Em combate, pode agir na fase da ação ou em fases posteriores, e depois das rolagens daquela fase." },
  };
  function refDeHabilidade(ref) { return HABILIDADES_LEGADAS[ref] ? HABILIDADES_LEGADAS[ref].nova : ref; }

  /* ---------------------------------------------------------------
     OCUPAÇÕES (Alpha) E VOCAÇÕES (Beta)
     `habilidade`: documentada para a ocupação (a ficha só tem as duas de
     criação). `vistas`: habilidades que aparecem em fichas dela, mas sem
     dizer qual é a da ocupação — a criação guiada só dá uma se a
     pessoa escolher explicitamente.
     --------------------------------------------------------------- */
  /* v9.4: UM catálogo ("Ocupação" na tela; "Vocação" fica nas citações
     do Beta). `ambientacoes`: onde ela é sugerida; dá para pesquisar
     nas outras e escrever uma própria. Ids preservados. */
  var OCUPACOES = [
    { id: "cientista", ambientacoes: ["contemporaneo"], nome: "Cientista", habilidade: "foco_mental", nota: "Alan (nível 2) tem só Ímpeto e Foco Mental: Foco Mental é a de ocupação.", vistas: ["foco_mental", "avaliacao", "olhar_infalivel"] },
    { id: "professor", ambientacoes: ["contemporaneo", "vigilia"], nome: "Professor", habilidade: "", vistas: ["amor_descoberta", "mentoria", "curandeiro"] },
    { id: "policial", ambientacoes: ["contemporaneo"], nome: "Policial", habilidade: "", vistas: ["incansavel", "linha_de_tiro"] },
    { id: "militar", ambientacoes: ["contemporaneo"], nome: "Militar", habilidade: "", vistas: ["estoico", "para_bellum"] },
    { id: "medico", ambientacoes: ["contemporaneo"], nome: "Médico", habilidade: "", vistas: ["tecnica_medicinal", "varredura_ampla"] },
    { id: "ferreira", ambientacoes: ["vigilia"], nome: "Ferreira", habilidade: "", vistas: ["leitura_combate", "segredo_do_aco"] },
    { id: "adestrador", ambientacoes: ["vigilia"], nome: "Adestrador", habilidade: "", vistas: ["esquiva", "espectro_lobo"] },
    { id: "herborista", ambientacoes: ["vigilia"], nome: "Herborista", habilidade: "arsenal_herborista", nota: "Muirenn tem só Ímpeto e Arsenal de Herborista.", vistas: ["arsenal_herborista"] },
    { id: "explorador", ambientacoes: ["vigilia"], nome: "Explorador", habilidade: "impeto_fervilhante", nota: "Malik tem só Ímpeto e Ímpeto Fervilhante.", vistas: ["impeto_fervilhante"] },
    { id: "viking", ambientacoes: ["vigilia"], nome: "Viking", habilidade: "", vistas: ["antecipacao_tatica", "sorrateiro"] },
    { id: "talentosa", ambientacoes: ["vigilia"], nome: "Talentosa", habilidade: "", vistas: ["guardia", "instinto_sobrevivencia"] },
    { id: "aristocrata", ambientacoes: ["vigilia"], nome: "Aristocrata", habilidade: "", vistas: ["heranca", "plano_estrategico"] },
  ];

  /* As ocupações sugeridas primeiro para a ambientação; as outras depois. */
  function ocupacoes(ambientacao) {
    var a = ambientacaoValida(ambientacao);
    return OCUPACOES.filter(function (o) { return o.ambientacoes.indexOf(a) >= 0; }).concat(OCUPACOES.filter(function (o) { return o.ambientacoes.indexOf(a) < 0; }));
  }
  function ocupacao(id) { return OCUPACOES.filter(function (o) { return o.id === id; })[0] || null; }

  /* ---------------------------------------------------------------
     RELAÇÕES (Gamma pp. 108–109)
     --------------------------------------------------------------- */
  var GRAUS_RELACAO = {
    1: { nome: "Afinidade", dado: 6, recuperar: null, acaoExtra: false },
    2: { nome: "Vínculo", dado: 8, recuperar: "2d4", acaoExtra: false },
    3: { nome: "Devoção", dado: 12, recuperar: "2d8", acaoExtra: true },
  };

  /* ---------------------------------------------------------------
     TABELAS (Gamma pp. 52, 59 e 60)
     --------------------------------------------------------------- */
  var FALHA_CRITICA = [
    { d: 1, nome: "Vexame", texto: "Descreva a falha de forma vergonhosa. Sem efeito em regras.", efeito: null },
    { d: 2, nome: "Machucado", texto: "Físico −1 passo até o fim da cena.", efeito: { tipo: "passoAtributo", alvo: "fisico", n: -1, expira: "cena" } },
    { d: 3, nome: "Desatenção", texto: "Mente −1 passo até o fim da cena.", efeito: { tipo: "passoAtributo", alvo: "mente", n: -1, expira: "cena" } },
    { d: 4, nome: "Irritação", texto: "Emoção −1 passo até o fim da cena.", efeito: { tipo: "passoAtributo", alvo: "emocao", n: -1, expira: "cena" } },
    { d: 5, nome: "Acidente", texto: "Perde 1d4 PV.", efeito: { tipo: "perda", recurso: "pv", dado: 4 } },
    { d: 6, nome: "Frustração", texto: "Perde 1d4 PD.", efeito: { tipo: "perda", recurso: "pd", dado: 4 } },
    { d: 7, nome: "Perda", texto: "Um item carregado (ou espaço de compra) se perde.", efeito: { tipo: "narrativa" } },
    { d: 8, nome: "Nenhum efeito adicional", texto: "Só a falha.", efeito: null },
  ];
  /* Lesões (Gamma p. 59). `cura`: dura até ser curada. As antigas do
     Beta usam os mesmos ids, então as lesões já anotadas continuam. */
  var LESOES = [
    { de: 1, ate: 4, id: "morteSubita", nome: "Morte Súbita", texto: "O personagem morre.", efeito: { tipo: "morte" } },
    { de: 5, ate: 10, id: "morteLenta", nome: "Morte Lenta", texto: "Recupera 1 PV e acorda; age na rodada seguinte e morre ao fim dela. Nada impede.", efeito: { tipo: "morteLenta" } },
    { de: 11, ate: 11, id: "laceracao", nome: "Laceração Profunda", cura: true, acumula: true, texto: "Máximo de PV −2 (acumula).", efeito: { tipo: "pvMax", valor: -2 } },
    { de: 12, ate: 12, id: "semOlho", nome: "Olho Perdido", cura: true, texto: "−1 em Percepção e Pontaria.", efeito: { tipo: "modPericia", pericias: { percepcao: -1, pontaria: -1 } } },
    { de: 13, ate: 13, id: "semMao", nome: "Mão Perdida", cura: true, texto: "Só empunha um item; tarefas de duas mãos: −1 passo ou falha, a critério do Mestre.", efeito: { tipo: "umaMao" } },
    { de: 14, ate: 14, id: "semPe", nome: "Perna Perdida", cura: true, texto: "−2 passos em movimentar-se e em perseguição a pé.", efeito: { tipo: "semPerna", valor: -2 } },
    { de: 15, ate: 15, id: "tendao", nome: "Tendão Comprometido", cura: true, texto: "−2 em Acrobacia.", efeito: { tipo: "modPericia", pericias: { acrobacia: -2 } } },
    { de: 16, ate: 16, id: "musculo", nome: "Músculo Comprometido", cura: true, texto: "−2 em Atletismo.", efeito: { tipo: "modPericia", pericias: { atletismo: -2 } } },
    { de: 17, ate: 17, id: "orgaoInterno", nome: "Órgão Interno Comprometido", cura: true, texto: "−2 em Vigor.", efeito: { tipo: "modPericia", pericias: { vigor: -2 } } },
    { de: 18, ate: 18, id: "orgaoSensorial", nome: "Órgão Sensorial Comprometido", cura: true, texto: "−2 em Percepção.", efeito: { tipo: "modPericia", pericias: { percepcao: -2 } } },
    { de: 19, ate: 19, id: "cicatriz", nome: "Cicatriz Assustadora", cura: true, texto: "−2 em Carisma e +1 em Intimidar.", efeito: { tipo: "modPericia", pericias: { persuasao: -2, intimidar: 1 } } },
    { de: 20, ate: 99, id: "surto", nome: "Surto de Adrenalina", texto: "Sem sequelas; recupera 1 PV.", efeito: { tipo: "recupera", recurso: "pv", valor: 1 } },
  ];
  /* Traumas (Gamma p. 60). `cura`: dura até ser curado (6–10). */
  var TRAUMAS = [
    { de: 1, ate: 5, id: "colapso", nome: "Colapso Total", texto: "A mente sucumbe: o personagem está perdido.", efeito: { tipo: "colapso" } },
    { de: 6, ate: 6, id: "tept", nome: "Estresse Pós-Traumático", cura: true, texto: "Dano emocional sofrido +1.", efeito: { tipo: "danoEmocionalExtra", valor: 1 } },
    { de: 7, ate: 7, id: "degradacao", nome: "Degradação Cognitiva", cura: true, texto: "−1 em Mente.", efeito: { tipo: "modAtributo", atributo: "mente", valor: -1 } },
    { de: 8, ate: 8, id: "macula", nome: "Mácula Psíquica", cura: true, texto: "−1 em Emoção.", efeito: { tipo: "modAtributo", atributo: "emocao", valor: -1 } },
    { de: 9, ate: 9, id: "chaga", nome: "Chaga da Alma", cura: true, texto: "Máximo de PD −2.", efeito: { tipo: "pdMax", valor: -2 } },
    { de: 10, ate: 10, id: "retracao", nome: "Retração Defensiva", cura: true, texto: "−2 em Carisma e Intuição.", efeito: { tipo: "modPericia", pericias: { persuasao: -2, intuicao: -2 } } },
    { de: 11, ate: 13, id: "panico", nome: "Pânico", texto: "Recebe um dado de pavor até o fim da cena.", efeito: { tipo: "pavor" } },
    { de: 14, ate: 15, id: "surtoPsicotico", nome: "Surto", texto: "Na próxima ação, ataca um ser ao acaso, amigo ou inimigo.", efeito: { tipo: "narrativa" } },
    { de: 16, ate: 17, id: "desorientacao", nome: "Desorientação", texto: "Fica confuso até o fim da cena.", efeito: { tipo: "condicao", condicao: "confuso" } },
    { de: 18, ate: 19, id: "estupor", nome: "Estupor Catatônico", texto: "Perde a próxima ação.", efeito: { tipo: "perdeAcao" } },
    { de: 20, ate: 99, id: "injecao", nome: "Injeção de Ânimo", texto: "Sem sequelas; recupera 1 PD.", efeito: { tipo: "recupera", recurso: "pd", valor: 1 } },
  ];
  function daTabela(tabela, n) {
    for (var i = 0; i < tabela.length; i++) if (n >= tabela[i].de && n <= tabela[i].ate) return tabela[i];
    return n < 1 ? tabela[0] : tabela[tabela.length - 1];
  }
  /* Patamares (Gamma pp. 106 e 110): os níveis, o maior dado em
     atributos e perícias e o bônus no d20 das tabelas de lesão e trauma.
     A entrada vazia é das fichas antigas, que ainda não dizem o seu. */
  var PATAMARES = {
    "": { nome: "Não informado", bonus: 0, maxAtributo: 12, maxPericia: 12 },
    iniciante: { nome: "Iniciante", bonus: 0, de: 1, ate: 2, maxAtributo: 10, maxPericia: 6 },
    veterano: { nome: "Veterano", bonus: 1, de: 3, ate: 5, maxAtributo: 10, maxPericia: 8 },
    elite: { nome: "Elite", bonus: 2, de: 6, ate: 8, maxAtributo: 12, maxPericia: 10 },
    lenda: { nome: "Lenda", bonus: 3, de: 9, ate: 10, maxAtributo: 12, maxPericia: 12 },
  };

  /* ---------------------------------------------------------------
     COMBATE (Gamma pp. 65–69; as quatro fases são do Beta)
     --------------------------------------------------------------- */
  /* Três fases (Beta pp. 18–21: Geral → Distância → Corpo a corpo) ou as
     quatro das missões (Beta pp. 32 e 69: Suporte → Distância → Corpo a
     corpo → Final). Uma ação "geral" vai para Suporte ou para Final
     conforme `fase4` — trocar a ordem no meio da cena remapeia as
     declarações, sem perder ação (faseDaAcao, mesa.configurarFases). */
  var FASES = {
    geral: { nome: "Fase Geral", texto: "Qualquer ação, exceto ataques." },
    suporte: { nome: "Fase de Suporte", texto: "Ações de combate que não são ataque nem movimento puro: preparar esquiva, habilidades e itens que ajudam (Beta p. 69)." },
    distancia: { nome: "Ataques à Distância", texto: "Ataques com armas de arremesso ou disparo." },
    corpo: { nome: "Corpo a Corpo", texto: "Ataques corpo a corpo e manobras." },
    final: { nome: "Fase Final", texto: "Movimento puro (inclusive fugir) e o que não é combate — investigar durante a luta, encaixar runas (Beta p. 69)." },
  };
  var ORDEM_FASES_PADRAO = ["geral", "distancia", "corpo"];
  var ORDEM_FASES_4 = ["suporte", "distancia", "corpo", "final"];
  var ACOES_COMBATE = {
    atrapalhar: { fase: "geral", fase4: "suporte", nome: "Atrapalhar", texto: "Perícia coerente contra a Percepção do alvo (curto); vencendo, o alvo sofre −1 passo em todos os testes até o fim da rodada." },
    erguer: { fase: "geral", fase4: "suporte", nome: "Erguer-se", texto: "Levanta-se sem a redução de passo da ação livre." },
    sacar: { fase: "geral", fase4: "suporte", nome: "Sacar, guardar ou trocar item", texto: "Sem a redução de passo da ação livre." },
    recarregar: { fase: "geral", fase4: "suporte", nome: "Recarregar", texto: "Enche a munição de uma arma de disparo com um pacote do tipo certo." },
    defender: { fase: "geral", fase4: "suporte", nome: "Defender-se", texto: "Acrobacia +d6 (ou Luta, contra corpo a corpo) oposta a um ataque escolhido antes da rolagem; vencendo, não sofre dano (nem causa)." },
    fintar: { fase: "geral", fase4: "suporte", nome: "Fintar", texto: "Enganação contra a Intuição do alvo (curto); vencendo, +2 passos no próximo ataque contra ele até o fim da próxima rodada." },
    mirar: { fase: "geral", fase4: "suporte", nome: "Mirar", texto: "Na próxima rodada, +d6 em ataques à distância contra o alvo." },
    preparar: { fase: "geral", fase4: "suporte", nome: "Preparar", texto: "Declara uma ação e o evento que a dispara; ela acontece antes do evento. Sem o evento, perde a ação." },
    habilidade: { fase: "geral", fase4: "suporte", nome: "Usar habilidade ou item", texto: "Conforme o texto da habilidade ou item." },
    outra: { fase: "geral", fase4: "final", nome: "Outra ação", texto: "Movimentar-se, ajudar, interagir…" },
    mover: { fase: "geral", fase4: "final", nome: "Movimentar-se", texto: "Vai a um lugar ou a uma zona vizinha (muda no fim da rodada). Atacado corpo a corpo, pode evitar com Acrobacia ou Atletismo oposto. Também serve para fugir." },
    investigar: { fase: "geral", fase4: "final", nome: "Investigar durante a luta", texto: "Uma ação de investigação, desafio ou encaixe de runa no meio do combate (Beta p. 69): a ação mesmo é feita no quadro." },
    abrigo: { fase: "geral", fase4: "suporte", nome: "Procurar abrigo", texto: "Contra um efeito em área anunciado (ex.: a Enxurrada de Morte na primeira ação do aughisk): +d6 no teste e, passando, sem dano (Beta p. 43)." },
    escapar: { fase: "corpo", nome: "Escapar (ou soltar um aliado)", texto: "Acrobacia ou Luta oposta à Luta de quem agarra; a vítima sofre −1 passo, quem ajuda não (Beta p. 33)." },
    agredirDistancia: { fase: "distancia", nome: "Agredir (à distância)", texto: "Pontaria contra DT 7 (+3 em alcance longo)." },
    agredirCorpo: { fase: "corpo", nome: "Agredir (corpo a corpo)", texto: "Luta contra DT 7 (alcance curto)." },
    agarrar: { fase: "corpo", manobra: true, nome: "Agarrar", texto: "O alvo fica imóvel, −1 passo em ataques e só ataca com armas pequenas." },
    derrubar: { fase: "corpo", manobra: true, nome: "Derrubar", texto: "O alvo fica caído; vencendo por 5+, dano de impacto igual à RB." },
    desarmar: { fase: "corpo", manobra: true, nome: "Desarmar", texto: "O alvo larga um item; por 5+, você pega ou arremessa." },
    empurrar: { fase: "corpo", manobra: true, nome: "Empurrar", texto: "Empurra alguns metros; por 5+, o alvo cai." },
    quebrar: { fase: "corpo", manobra: true, nome: "Quebrar", texto: "Causa o dano do ataque num item empunhado ou vestido." },
  };
  /* Ações livres (Beta p. 19): sacar/guardar e erguer-se custam −1 passo
     em todos os testes da rodada; jogar-se no chão não custa. */
  var ACOES_LIVRES = {
    sacar: { nome: "Sacar ou guardar item", passosNaRodada: -1 },
    erguer: { nome: "Erguer-se", passosNaRodada: -1, levanta: true },
    jogarSe: { nome: "Jogar-se no chão", passosNaRodada: 0, cai: true },
  };

  /* ---------------------------------------------------------------
     MINIJOGOS (Alpha p. 25; Beta pp. 16–17; Gamma pp. 70–81)
     --------------------------------------------------------------- */
  var MINIJOGOS = {
    destrancar: { nome: "Destrancar", fonte: "beta", pagina: 16, texto: "O Mestre rola a senha escondido; você posiciona os dados e ouve alto, baixo ou exato. Tentativas por rodada pelo Crime (d4 = 1 … d12 = 5); excedido o máximo da fechadura, ela só abre na força." },
    arrombar: { nome: "Arrombar", fonte: "beta", pagina: 16, texto: "1 PV por tentativa; teste de Atletismo contra a DT do objeto; cada sucesso soma a RA até a pontuação alvo." },
    equilibrio: { nome: "Teste de Equilíbrio", fonte: "beta", pagina: 17, texto: "2d10 sem somar: iguais ou com 1 de diferença, você se equilibra. Dados de equilíbrio (d4, metade da Acrobacia) somam a um dos d10." },
    alcancarSeguro: { nome: "Alcançar do jeito seguro", fonte: "beta", pagina: 17, texto: "Duas ações seguidas e um teste de Acrobacia no fim da segunda; falhando, dano igual à RB e recomeça." },
    alcancarArriscado: { nome: "Alcançar do jeito arriscado", fonte: "beta", pagina: 17, texto: "Uma ação, Acrobacia com DT +3; falhando, dano igual à RA." },
    sustentar: { nome: "Sustentar", fonte: "beta", pagina: 17, texto: "1 PV e Atletismo; a cada rodada, novo teste com −1 passo acumulado." },
    hackDados: { nome: "Hack técnico", fonte: "gamma", pagina: 79, texto: "De 4 a 7 dados rolados um por vez, a partir de d4 e subindo até a Mente; cada um precisa ser igual ou maior que o anterior. Tecnologia dá de 1 a 4 novas rolagens." },
    hackSocial: { nome: "Hack social", fonte: "gamma", pagina: 79, texto: "Perguntas sobre quem criou a senha; as tentativas vêm da Intuição (d4 = 1 … d12 = 5). Quem errou tudo não tenta de novo, mas outra pessoa pode." },
    escalar: { nome: "Escalar (acumular)", fonte: "gamma", pagina: 78, texto: "A cada ação, rápido (DT +3, soma a RA) ou cauteloso (soma a RB) até a meta; falhando por 3 ou mais, cai com dano igual ao acumulado." },
    laboratorio: { nome: "Laboratório portátil", fonte: "alpha", pagina: 74, texto: "De 4 a 6 dados rolados um por vez, começando em d4 e subindo um passo até a Aptidão (Exatas); cada um precisa ser igual ou maior que o anterior; metade da Mente em novas rolagens. Não usa o teto de quatro dados de um teste." },
    radio: { nome: "Rádio modificado", fonte: "alpha", pagina: 76, texto: "Conjuntos de palavras para ordenar; um teste de Tecnologia tira conjuntos falsos (7–9: 2; 10–12: 3; 13+: todos)." },
    perseguicao: { nome: "Perseguição", fonte: "gamma", pagina: 80, texto: "Rodadas contadas, cada uma com a meta acumulada dela: avance com Atletismo (sucesso soma a RA, falha a RB); fôlego (d6) como dados bônus. Também dá para atrapalhar o adversário, cortar caminho, sabotar, carregar alguém ou fazer esforço extra." },
    esconderijo: { nome: "Esconderijo", fonte: "gamma", pagina: 70, texto: "Os dados do teste viram dados de esconderijo; quem procura rola a própria Percepção e descarta os iguais; sem dados, você foi encontrado." },
  };

  /* ---------------------------------------------------------------
     FERRAMENTAS DA ORDO REALITAS (Alpha pp. 65–70; uso pp. 74–76)
     O Mestre escreve, em cada ponto de interesse, o que cada uma mostra
     ali; sem texto, a leitura é "sem reação" — e isso também é informação.
     --------------------------------------------------------------- */
  var FERRAMENTAS = {
    laboratorio: { nome: "Laboratório portátil", pagina: 66, uso: 74, modo: "minijogo", texto: "Coleta e analisa amostras: a sequência de dados do minijogo." },
    camera: { nome: "Câmera modificada", pagina: 67, uso: 74, modo: "anexo", texto: "Fotografa resíduos imagéticos: aparece o que o Mestre escreveu no ponto." },
    uv: { nome: "Lanterna de estouro ultravioleta", pagina: 67, uso: 74, cargas: 3, modo: "texto", texto: "Pulso UV revela vestígios; 3 cargas (iluminar não gasta)." },
    laser: { nome: "Laser de varredura", pagina: 68, uso: 76, modo: "ambiente", texto: "Ativado no ambiente: mostra quais pontos reagem às outras ferramentas." },
    infravermelho: { nome: "Leitor infravermelho", pagina: 68, uso: 76, modo: "texto", texto: "Gradientes térmicos paranormais; requer interpretação." },
    emf: { nome: "Medidor EMF", pagina: 69, uso: 76, modo: "anexo", texto: "Apita num padrão, que se compara com o compêndio." },
    radio: { nome: "Rádio modificado", pagina: 69, uso: 76, modo: "radio", pericia: "tecnologia", texto: "Conjuntos de palavras para ordenar; o teste de Tecnologia tira os falsos." },
    po: { nome: "Pó revelador", pagina: 69, uso: 76, cargas: 5, modo: "texto", texto: "Reage em tons e formas conforme o elemento; 5 usos." },
    termometro: { nome: "Termômetro diferencial", pagina: 70, uso: 76, modo: "texto", texto: "Quantas vezes quiser: mais quente, mais frio ou igual ao ambiente." },
    compendium: { nome: "Compêndio da Ordem", pagina: 70, uso: 74, modo: "consulta", texto: "Quem carrega (e quem ele permitir, no mesmo ambiente) consulta a qualquer momento." },
  };
  var ORDEM_FERRAMENTAS = ["laboratorio", "camera", "uv", "laser", "infravermelho", "emf", "radio", "po", "termometro", "compendium"];
  /* Rádio (p. 76): quantos conjuntos falsos saem pelo resultado. */
  var RADIO_FALSOS = [{ ate: 6, remove: 0 }, { ate: 9, remove: 2 }, { ate: 12, remove: 3 }, { ate: 999, remove: "todos" }];
  function falsosDoRadio(total) { for (var i = 0; i < RADIO_FALSOS.length; i++) if (total <= RADIO_FALSOS[i].ate) return RADIO_FALSOS[i].remove; return "todos"; }

  /* Sobrecarga mental (Alpha p. 77): a partir de certo ponto, dano
     emocional no fim de cada rodada da investigação; a tabela é de cada
     ambiente. Dado: cada um rola o seu. */
  var SOBRECARGA = { pagina: 77, texto: "No fim de cada rodada de investigação, cada personagem sofre o dano emocional da linha da rodada; quando é um dado, cada um rola o próprio. A tabela é do ambiente." };

  /* Desafios de acesso: os testes normais ficam com o teste (montar,
     pós-rolagem); estes números são as regras próprias de cada um. */
  var DESAFIOS = {
    destrancar: { pericia: "crime", tentativasPorDado: { 4: 1, 6: 2, 8: 3, 10: 4, 12: 5 }, pagina: { alpha: 24, beta: 16 } },
    arrombar: { pericia: "atletismo", custoPv: 1, pagina: { alpha: 24, beta: 16 } },
    alcancar: { pericia: "acrobacia", arriscadoDt: 3, pagina: { alpha: 25, beta: 17 } },
    sustentar: { pericia: "atletismo", custoPv: 1, pagina: { alpha: 25, beta: 17 } },
    equilibrio: { faces: 10, reservaFaces: 4, pagina: { beta: 17 } },
    hackSocial: { pericia: "intuicao", tentativasPorDado: { 4: 1, 6: 2, 8: 3, 10: 4, 12: 5 }, pagina: { alpha: 25, gamma: 79 } },
    hackDados: { pericia: "tecnologia", rerrolarPorDado: { 4: 0, 6: 1, 8: 2, 10: 3, 12: 4 }, pagina: { gamma: 79 } },
    esconderijo: { pericia: "furtividade", esconderDt: 10, passoDt: 3, pagina: { gamma: 70 } },
    perseguicao: { pericia: "atletismo", dt: 10, folegoFaces: 6, pagina: { gamma: 80 } },
  };
  function faseDaAcao(chave, ordem) {
    var a = ACOES_COMBATE[chave];
    if (!a) return "";
    var o = Array.isArray(ordem) && ordem.length ? ordem : ORDEM_FASES_PADRAO;
    if (o.indexOf(a.fase) >= 0) return a.fase;
    if (a.fase === "geral") {
      if (a.fase4 && o.indexOf(a.fase4) >= 0) return a.fase4;
      if (o.indexOf("suporte") >= 0) return "suporte";
      if (o.indexOf("final") >= 0) return "final";
    }
    if ((a.fase === "suporte" || a.fase === "final") && o.indexOf("geral") >= 0) return "geral";
    return a.fase;
  }

  /* ---------------------------------------------------------------
     O BLOCO PARANORMAL — consultável, ainda sem conjuração (etapa 3)
     --------------------------------------------------------------- */
  var PARANORMAL = {
    disponivel: false,
    texto: "Rituais, poderes e objetos amaldiçoados ainda não chegaram nos playtests usados aqui. O que já vale: atributos e perícias podem chegar a d20 só com efeito paranormal explícito (Alpha p. 16 e 20; Beta p. 8 e 12), e Ocultismo/Bruxaria é a perícia do conhecimento paranormal.",
  };

  /* ---------------------------------------------------------------
     FICHAS PRONTAS
     Dados de perícia na ordem da lista do perfil, com as Aptidões
     escritas à parte. PV e PD são os IMPRESSOS — nunca calculados.
     --------------------------------------------------------------- */
  var ORDEM_A = ["acrobacia", "aptidao", "atletismo", "crime", "disciplina", "enganacao", "furtividade", "intimidar", "intuicao", "luta", "maquinas", "medicina", "ocultismo", "percepcao", "persuasao", "pesquisar", "pontaria", "sobrevivencia", "tecnologia", "vigor"];
  var ORDEM_B = ["acrobacia", "animais", "aptidao", "atletismo", "crime", "disciplina", "enganacao", "furtividade", "inspecionar", "intimidar", "intuicao", "luta", "medicina", "ocultismo", "metalurgia", "percepcao", "persuasao", "pontaria", "sobrevivencia", "vigor"];

  /* Monta as perícias: `dados` na ordem da lista; `aptidoes` substitui a
     entrada "aptidao" por uma ou mais especializações. */
  function periciasDe(ordem, dados, aptidoes, extras) {
    var saida = [];
    ordem.forEach(function (k, i) {
      if (k === "aptidao") {
        (aptidoes || [{ esp: "", dado: dados[i] }]).forEach(function (a) { saida.push({ chave: "aptidao", especializacao: a.esp, dado: a.dado }); });
        return;
      }
      var e = { chave: k, especializacao: "", dado: dados[i] };
      if (extras && extras[k]) Object.keys(extras[k]).forEach(function (x) { e[x] = extras[k][x]; });
      saida.push(e);
    });
    return saida;
  }
  /* Os rótulos impressos nas fichas Beta (ver DIVERGENCIAS). */
  var IMPRESSO_BETA = { ocultismo: { rotuloImpresso: "Ocultismo" }, metalurgia: { rotuloImpresso: "Ofício" } };
  function impressoBeta(espMetalurgia) {
    return { ocultismo: { rotuloImpresso: "Ocultismo" }, metalurgia: espMetalurgia ? { rotuloImpresso: "Ofício (" + espMetalurgia + ")", especializacao: espMetalurgia } : { rotuloImpresso: "Ofício" } };
  }
  function rel(nome, rotulo, descricao, grau) { return { nome: nome, rotulo: rotulo, descricao: descricao, grau: grau || 0 }; }
  function arma(nome, tipo, dano, extra) { return Object.assign({ nome: nome, tipo: "arma", alcance: tipo, dano: dano }, extra || {}); }
  function item(nome, extra) { return Object.assign({ nome: nome, tipo: "item" }, extra || {}); }

  var PRESETS = [
    /* ---------------- ALPHA ---------------- */
    { id: "alan", nome: "Alan", perfilRegras: "alpha-contemporaneo", fonte: "alpha", pagina: 15, perfil: "executor", ocupacao: "Cientista", nivel: 2,
      atributos: { fisico: 6, mente: 8, emocao: 8 }, pv: 10, pd: 16,
      pericias: periciasDe(ORDEM_A, [4, 6, 4, 6, 6, 6, 4, 4, 4, 4, 4, 4, 4, 8, 4, 6, 4, 4, 4, 6], [{ esp: "Humanas", dado: 6 }]),
      habilidades: [{ id: "foco_mental", param: { pd: 2, faces: 4 } }, { id: "impeto_alpha3" }],
      itens: [], relacoes: [], idade: null, resumo: "Personagem pronto da explicação da ficha no Alpha." },
    { id: "amanda", nome: "Amanda", perfilRegras: "alpha-contemporaneo", fonte: "alphaAto2", perfil: "analista", ocupacao: "Cientista", nivel: 6,
      atributos: { fisico: 8, mente: 8, emocao: 8 }, pv: 26, pd: 26,
      pericias: periciasDe(ORDEM_A, [4, 0, 4, 6, 6, 6, 4, 4, 8, 4, 6, 6, 4, 10, 4, 10, 4, 4, 10, 4], [{ esp: "Burocracia", dado: 8 }, { esp: "Exatas", dado: 8 }]),
      habilidades: [{ id: "avaliacao_alpha" }, { id: "foco_mental", param: { pd: 4, faces: 8 } }, { id: "olhar_infalivel" }],
      itens: [], relacoes: [], idade: 25, resumo: "Perita criminal cética, recrutada pela Ordo Realitas." },
    { id: "antonio", nome: "Antônio", perfilRegras: "alpha-contemporaneo", fonte: "alphaAto2", perfil: "analista", ocupacao: "Professor", nivel: 6,
      atributos: { fisico: 6, mente: 12, emocao: 6 }, pv: 24, pd: 24,
      pericias: periciasDe(ORDEM_A, [4, 0, 4, 8, 10, 8, 6, 4, 8, 4, 4, 4, 10, 8, 4, 4, 6, 4, 6, 8], [{ esp: "Humanas", dado: 10 }, { esp: "Burocracia", dado: 8 }]),
      habilidades: [{ id: "amor_descoberta" }, { id: "avaliacao_alpha" }, { id: "mentoria" }],
      itens: [], relacoes: [], idade: 60, resumo: "Pesquisador universitário que estuda o paranormal para a Ordem." },
    { id: "heitor", nome: "Heitor", perfilRegras: "alpha-contemporaneo", fonte: "alphaAto2", perfil: "executor", ocupacao: "Policial", nivel: 6,
      atributos: { fisico: 10, mente: 6, emocao: 8 }, pv: 34, pd: 20,
      pericias: periciasDe(ORDEM_A, [4, 0, 10, 4, 6, 4, 4, 6, 4, 10, 4, 4, 4, 10, 4, 6, 8, 4, 4, 8], [{ esp: "Tática", dado: 8 }]),
      habilidades: [{ id: "impeto_alpha5" }, { id: "incansavel" }, { id: "linha_de_tiro" }],
      itens: [], relacoes: [], idade: 31, resumo: "Ex-policial, agente de linha de frente." },
    { id: "raven", nome: "Raven", perfilRegras: "alpha-contemporaneo", fonte: "alphaAto2", perfil: "executor", ocupacao: "Militar", nivel: 6,
      atributos: { fisico: 10, mente: 8, emocao: 6 }, pv: 28, pd: 24,
      pericias: periciasDe(ORDEM_A, [4, 0, 8, 4, 6, 4, 4, 6, 4, 6, 10, 4, 4, 8, 4, 4, 10, 8, 4, 10], [{ esp: "Tática", dado: 10 }]),
      habilidades: [{ id: "estoico" }, { id: "impeto_alpha3" }, { id: "para_bellum" }],
      itens: [], relacoes: [], idade: 29, resumo: "Ex-oficial e piloto, agora na aviação civil e na Ordem." },
    { id: "val", nome: "Val", perfilRegras: "alpha-contemporaneo", fonte: "alphaAto2", perfil: "vigilante", ocupacao: "Médico", nivel: 6,
      atributos: { fisico: 6, mente: 10, emocao: 8 }, pv: 18, pd: 32,
      pericias: periciasDe(ORDEM_A, [4, 0, 4, 4, 10, 6, 4, 4, 8, 4, 4, 10, 8, 6, 8, 6, 10, 4, 10, 4], [{ esp: "Exatas", dado: 10 }]),
      habilidades: [{ id: "prontidao_alpha" }, { id: "tecnica_medicinal" }, { id: "varredura_ampla" }],
      itens: [], relacoes: [], idade: 28, resumo: "Estudante de medicina que decidiu salvar vidas depois de um encontro paranormal." },

    /* ---------------- BETA (nível 3) ---------------- */
    { id: "rhiona", nome: "Rhiona Mac Tuirenn", perfilRegras: "beta-vigilia", fonte: "beta", pagina: 7, fonteExtra: "betaFichas", perfil: "analista", ocupacao: "Ferreira", nivel: 3,
      atributos: { fisico: 10, mente: 6, emocao: 6 }, pv: 22, pd: 12,
      pericias: periciasDe(ORDEM_B, [4, 4, 4, 8, 4, 6, 4, 4, 4, 4, 4, 10, 4, 4, 8, 6, 6, 4, 4, 8], null, impressoBeta("Metalurgia")),
      habilidades: [{ id: "analise_beta" }, { id: "leitura_combate" }, { id: "segredo_do_aco" }],
      itens: [arma("Martelo de forja", "corpo", 3), item("Tenaz de ferreiro")],
      relacoes: [rel("Rowan", "Confiança", "Traz o minério de ferro do pântano."), rel("Muirenn", "Neutro", "Ouviu falar dos enfermos tratados pela curandeira."), rel("Cavan", "Amizade", "Debatem contabilidade."), rel("Malik", "Admiração", "Gosta das histórias de terras distantes."), rel("Sira", "Neutro", "Quer perguntar sobre o naufrágio."), rel("Sorcha", "Respeito", "Reconhece a vigilância dela."), rel("Cormac", "Curiosidade", "De onde vem a espada dele?")],
      idade: 23, resumo: "Filha do ferreiro de Ballynyr, versada no ferro e no fogo." },
    { id: "rowan", nome: "Rowan Lobo Castanho", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "vigilante", ocupacao: "Adestrador", nivel: 3,
      atributos: { fisico: 8, mente: 8, emocao: 6 }, pv: 20, pd: 12,
      pericias: periciasDe(ORDEM_B, [6, 6, 4, 6, 4, 4, 4, 6, 4, 4, 4, 6, 6, 4, 4, 8, 4, 10, 8, 6], null, impressoBeta("")),
      habilidades: [{ id: "prontidao_beta" }, { id: "esquiva" }, { id: "espectro_lobo" }],
      itens: [arma("Arco curto de teixo", "distancia", 1), arma("Lança de javali", "corpo", 2, { efeitos: ["passoPrimeiroAtaqueCena"], especial: "+1 passo no primeiro ataque da cena." })],
      relacoes: [rel("Rhiona", "Dever", "A ferreira é importante e deve ser protegida."), rel("Muirenn", "Cumplicidade", "Vivem à parte da vila."), rel("Cavan", "Neutro", "Bons conselhos aos camponeses."), rel("Malik", "Neutro", "O jeito bisbilhoteiro não incomoda."), rel("Sira", "Neutro", "Viram-se uma vez."), rel("Sorcha", "Neutro", "Os rastros dela chamam atenção demais."), rel("Cormac", "Tranquilidade", "Não o considera ameaça.")],
      idade: 25, resumo: "Aprendiz do caçador da vila, com um lobo castanho leal." },
    { id: "muirenn", nome: "Muirenn da Lua Pálida", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "executor", ocupacao: "Herborista", nivel: 3,
      atributos: { fisico: 8, mente: 8, emocao: 8 }, pv: 15, pd: 17,
      pericias: periciasDe(ORDEM_B, [4, 4, 0, 6, 4, 6, 4, 4, 6, 6, 6, 4, 8, 8, 4, 4, 4, 6, 8, 6], [{ esp: "Folclore", dado: 8 }], impressoBeta("")),
      habilidades: [{ id: "impeto_beta" }, { id: "arsenal_herborista" }],
      itens: [arma("Faca ritualística", "corpo", 0), item("Maleta de medicamentos"),
        item("Tônico de urtiga-feroz", { consumivel: "tonico", quantidade: 1 }), item("Bálsamo de confrei", { consumivel: "balsamo", quantidade: 1 }), item("Pote de vespa", { consumivel: "vespa", quantidade: 1 })],
      relacoes: [rel("Rhiona", "Neutro", "Não gosta de armas de metal."), rel("Rowan", "Amizade", "Não tem medo do lobo."), rel("Cavan", "Neutro", "Desaprova a doutrina escrita."), rel("Malik", "Neutro", "Tolo, mas não perigoso."), rel("Sira", "Neutro", "Sabe que ela finge debilidade."), rel("Sorcha", "Neutro", "Duvida da proteção da guarda."), rel("Cormac", "Neutro", "Mais um forasteiro bem recebido.")],
      idade: 21, resumo: "Bruxa do bosque; dizem ser filha das fadas." },
    { id: "cavan", nome: "Irmão Cavan", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "analista", ocupacao: "Professor", nivel: 3,
      atributos: { fisico: 6, mente: 10, emocao: 6 }, pv: 15, pd: 15,
      pericias: periciasDe(ORDEM_B, [6, 4, 0, 10, 4, 8, 4, 4, 8, 4, 6, 8, 6, 6, 4, 6, 4, 4, 4, 6], [{ esp: "Erudição", dado: 6 }], impressoBeta("")),
      habilidades: [{ id: "analise_beta" }, { id: "curandeiro" }, { id: "mentoria" }],
      itens: [arma("Porrete", "corpo", 1)],
      relacoes: [rel("Rhiona", "Grande afeição", "Sentimento em conflito com os votos."), rel("Rowan", "Neutro", "Espera conversar melhor."), rel("Muirenn", "Neutro", "Desaprova a tradição, sem ódio."), rel("Malik", "Admiração", "O conhecimento de outras terras."), rel("Sira", "Neutro", "Quer perguntar sobre o naufrágio."), rel("Sorcha", "Neutro", "Acha que ela já sofreu muito."), rel("Cormac", "Discrição", "Reconhece o sotaque nobre e não conta.")],
      idade: 26, nomeCompleto: "Irmão Cavan do Mosteiro do Olmo Cinzento", resumo: "Monge educador, contabilista e guia espiritual." },
    { id: "malik", nome: "Malik ibn Qamar", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "executor", ocupacao: "Explorador", nivel: 3,
      atributos: { fisico: 6, mente: 6, emocao: 10 }, pv: 15, pd: 19,
      pericias: periciasDe(ORDEM_B, [4, 4, 0, 6, 4, 6, 4, 4, 6, 4, 4, 4, 4, 4, 4, 10, 6, 8, 6, 4], [{ esp: "Erudição", dado: 8 }], impressoBeta("")),
      habilidades: [{ id: "impeto_beta" }, { id: "impeto_fervilhante" }],
      itens: [arma("Arco composto de Al-Andalus", "distancia", 1), item("Diário de viagem")],
      relacoes: [rel("Rhiona", "Neutro", "Boa ouvinte das histórias."), rel("Rowan", "Neutro", "O lobo e as superstições."), rel("Muirenn", "Admiração", "O conhecimento ancestral."), rel("Cavan", "Admiração", "A caligrafia e a didática."), rel("Sira", "Curiosidade", "Enche-a de perguntas."), rel("Sorcha", "Neutro", "O olhar desconfiado dela pesa."), rel("Cormac", "Curiosidade", "Admira o vocabulário.")],
      idade: 24, resumo: "Andarilho árabe atrás das maravilhas e horrores do mundo." },
    { id: "sira", nome: "Sira Cissé", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "vigilante", ocupacao: "Viking", nivel: 3,
      atributos: { fisico: 8, mente: 6, emocao: 8 }, pv: 20, pd: 12,
      pericias: periciasDe(ORDEM_B, [6, 4, 0, 6, 8, 4, 4, 10, 4, 4, 4, 8, 4, 4, 4, 6, 4, 4, 4, 6], [{ esp: "Erudição", dado: 6 }], impressoBeta("")),
      habilidades: [{ id: "prontidao_beta" }, { id: "antecipacao_tatica" }, { id: "sorrateiro" }],
      itens: [arma("Machado de batalha nórdico", "corpo", 3)],
      atributosImpressos: { intuicao: "fisico", luta: "mente", percepcao: "emocao" },
      relacoes: [rel("Rhiona", "Anseio", "Quer o poder social dela para voltar ao mar."), rel("Rowan", "Neutro", "Viram-se uma vez."), rel("Muirenn", "Gratidão", "Tratou as feridas do naufrágio."), rel("Cavan", "Anseio", "Quer o poder religioso dele."), rel("Malik", "Neutro", "Perguntas demais."), rel("Sorcha", "Respeito", "Pode contar com ela numa luta."), rel("Cormac", "Empatia", "Ele também esconde algo.")],
      idade: 27, resumo: "Náufraga recém-chegada; veio de muito longe." },
    { id: "sorcha", nome: "Sorcha Roth", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "vigilante", ocupacao: "Talentosa", nivel: 3,
      atributos: { fisico: 8, mente: 6, emocao: 8 }, pv: 22, pd: 14,
      pericias: periciasDe(ORDEM_B, [4, 4, 0, 8, 4, 8, 4, 4, 4, 4, 6, 8, 6, 4, 4, 6, 4, 4, 4, 8], [{ esp: "Erudição", dado: 4 }], impressoBeta("")),
      habilidades: [{ id: "prontidao_beta" }, { id: "guardia" }, { id: "instinto_sobrevivencia" }],
      itens: [arma("Lança", "corpo", 2, { efeitos: ["passoContraQuemNaoAtacou"], especial: "+1 passo no primeiro ataque contra um inimigo que ainda não a atacou." }),
        item("Escudo", { efeitos: ["escudo"], especial: "Perdendo um teste oposto de ataque com total 7 ou mais, reduz o dano recebido pela sua rolagem baixa." }),
        item("Elmo aberto", { armadura: 1, passos: { percepcao: -1 }, vestido: true, especial: "1 ponto de armadura; Percepção −1 passo." })],
      atributosImpressos: { intuicao: "fisico", luta: "mente", percepcao: "emocao" },
      relacoes: [rel("Rhiona", "Respeito", "Depende das armas dela."), rel("Rowan", "Neutro", "Prefere distância do lobo."), rel("Muirenn", "Admiração", "Valoriza os remédios."), rel("Cavan", "Proteção", "Acha o monge ingênuo."), rel("Malik", "Neutro", "Mantém-no sob vigilância."), rel("Sira", "Suspeita", "Não acredita na fragilidade dela."), rel("Cormac", "Suspeita", "Postura nobre demais para um andarilho.")],
      idade: 28, resumo: "Guarda de Ballynyr, veterana contra saqueadores." },
    { id: "cormac", nome: "Cormac Coluim", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "executor", ocupacao: "Aristocrata", nivel: 3,
      atributos: { fisico: 8, mente: 8, emocao: 6 }, pv: 17, pd: 15,
      pericias: periciasDe(ORDEM_B, [4, 4, 0, 6, 4, 8, 4, 6, 6, 4, 4, 8, 4, 4, 4, 6, 6, 4, 8, 8], [{ esp: "Erudição", dado: 6 }, { esp: "Guerra", dado: 6 }, { esp: "Nobreza", dado: 6 }], impressoBeta("")),
      habilidades: [{ id: "impeto_beta" }, { id: "heranca" }, { id: "plano_estrategico" }],
      itens: [arma("Espada forjada em castelo", "corpo", 3, { efeitos: ["critico5"], especial: "Crítico com dois valores 5 ou mais." }),
        item("Cota de malha", { armadura: 2, passos: { furtividade: -1 }, vestido: true, especial: "2 pontos de armadura; Furtividade −1 passo." })],
      relacoes: [rel("Rhiona", "Admiração", "A líder que ele não quis ser."), rel("Rowan", "Neutro", "Admira a liberdade nos ermos."), rel("Muirenn", "Neutro", "Teme que ela revele quem ele é."), rel("Cavan", "Vínculo", "A única companhia intelectual da vila.", 2), rel("Malik", "Afinidade", "Gosta das histórias de longe.", 1), rel("Sira", "Neutro", "Ela também esconde algo."), rel("Sorcha", "Confiança", "Aprendeu a confiar em soldados.")],
      idade: 22, resumo: "Andarilho de postura e equipamento aristocráticos." },
  ];
  /* Cavan: a coluna de atributo impressa está trocada em várias linhas. */
  PRESETS.filter(function (p) { return p.id === "cavan"; })[0].atributosImpressos = { inspecionar: "emocao", intuicao: "fisico", luta: "mente", percepcao: "emocao", persuasao: "mente", pontaria: "fisico(d10)", sobrevivencia: "mente(d6)" };
  /* As entradas com dado 0 são as Aptidões substituídas (sem uso). */
  PRESETS.forEach(function (p) { p.pericias = p.pericias.filter(function (x) { return x.dado > 0; }); });

  function preset(id) { return PRESETS.filter(function (p) { return p.id === id; })[0] || null; }

  /* ---------------------------------------------------------------
     DIVERGENCIAS — fonte, escolha e o teste que fixa (docs/ORDEM2.md)
     --------------------------------------------------------------- */
  var DIVERGENCIAS = [
    { id: "precedencia", fontes: "Alpha pp. 14–26; Beta pp. 6–25", texto: "Os dois playtests trazem versões diferentes da mesma regra geral (Ímpeto, Prontidão, Avaliação/Análise, contadores de lesão, conflito).", escolha: "Regras unificadas do R.A.M.A.: Gamma → Beta → Alpha. O que é antigo vale enquanto for compatível e não tiver sido substituído; exceção explícita da cena ou habilidade, só no seu escopo. Não é edição oficial.", teste: "executar-ordem2-unificada" },
    { id: "compartilhar", fontes: "Alpha p. 23; Beta p. 15", texto: "O texto de Compartilhar pede Pesquisar (DT 10); a tabela-resumo diz Intuição.", escolha: "Vale o texto, confirmado pelo Gamma (p. 76): Inspecionar, DT 10. O Mestre pode trocar a perícia ao aprovar.", teste: "executar-ordem2-unificada: Compartilhar usa Inspecionar" },
    { id: "ocultismo", fontes: "Beta p. 9; fichas Beta", texto: "A lista do Beta chama a perícia de Bruxaria; as fichas impressas dizem Ocultismo.", escolha: "Uma chave e um nome: Ocultismo (Bruxaria é alias de entrada); o rótulo impresso fica no preset.", teste: "executar-ordem2: aliases" },
    { id: "oficio", fontes: "Beta p. 9; fichas Beta", texto: "A lista diz Metalurgia; as fichas dizem Ofício (Rhiona: Ofício (Metalurgia)).", escolha: "Metalurgia, com Ofício como alias; a especialização escrita fica.", teste: "executar-ordem2: Ofício é alias de Metalurgia" },
    { id: "atributoImpresso", fontes: "Fichas Beta de Sira, Sorcha e Cavan", texto: "A coluna de atributo-base impressa está desalinhada (ex.: Intuição/Físico, Luta/Mente, Percepção/Emoção).", escolha: "O motor usa o atributo-base da lista (p. 9); o preset guarda o impresso e a confirmação mostra a diferença. O Mestre pode trocar o atributo de um teste.", teste: "executar-ordem2: atributo impresso divergente não muda o atributo-base" },
    { id: "graus", fontes: "Beta pp. 24–25; fichas Beta", texto: "As relações das fichas têm rótulos livres (Confiança, Amizade, Neutro…); os graus são Afinidade, Vínculo e Devoção.", escolha: "O grau não é deduzido do rótulo; só Vínculo e Afinidade de Cormac viram grau. Sem grau, a relação não pode ser invocada até alguém escolher.", teste: "executar-ordem2: rótulo livre não vira grau" },
    { id: "impetoAlpha", fontes: "Alpha p. 15 (Alan); Ato II (Heitor, Raven); fichas Beta", texto: "Ímpeto tem 3 espaços (Alan, Raven), 5 com +d10 e ação extra (Heitor) e 5 que esvaziam no fim da cena (Beta).", escolha: "Uma versão só, a do Gamma (p. 91): 3 espaços, só falhas em testes relevantes, +d4 por 1 e passo de atributo por 3; a ação extra saiu. Heitor (Gamma) tem 5 espaços e +d10 por 2, e a exceção é só da ficha dele.", teste: "executar-ordem2-unificada: Ímpeto de Alan" },
    { id: "prontidaoAlpha", fontes: "Ato II (Val); fichas Beta", texto: "Prontidão no Alpha é a rodada antecipada por 3 PD; no Beta é a rolagem de novo por 2 PD (e Antecipação Tática é a rodada por 2 PD).", escolha: "v9.4: a do Beta para todos (Val incluída). Antecipação Tática continua à parte e não é dada a quem tinha a antiga.", teste: "executar-ordem2-unificada: Prontidão de Val" },
    { id: "testeDeMorte", fontes: "Beta pp. 21–23", texto: "Moribundo pede \"teste de morte\"; a p. 21 chama o mesmo teste de \"teste de lesão\".", escolha: "Um só teste (Físico + Vigor, DT 7 +3 por teste na cena) na máquina de estados de lesão.", teste: "executar-ordem2: moribundo faz o teste de lesão no fim da rodada" },
    { id: "naoLetal", fontes: "Beta p. 23", texto: "Dano não letal dá +1d6 no \"teste de morte\" e, num \"ferimento grave\", 2d20 escolhendo o melhor.", escolha: "+d6 no teste de lesão e 2d20 (o maior) na tabela de lesões, quando o zero veio da soma de letal e não letal.", teste: "executar-ordem2: não letal" },
    { id: "patamar", fontes: "Beta pp. 22–23", texto: "Lesão e trauma dão +1 por patamar acima de iniciante, mas o playtest não define patamares.", escolha: "O Gamma define: Iniciante 1–2, Veterano 3–5, Elite 6–8, Lenda 9–10. Fichas que seguem a tabela do Gamma usam o nível; as antigas continuam com o patamar que a pessoa informou, até ela mudar.", teste: "executar-ordem2: patamar só quando informado" },
    { id: "laceracao", fontes: "Beta p. 22", texto: "Laceração Profunda: \"perde 2 PV\" e é permanente.", escolha: "Inferência: o máximo de PV cai 2 (acumula). Chaga da Alma: o máximo de PD cai 2 enquanto não for curada.", teste: "executar-ordem2: duplicatas e Laceração" },
    { id: "modNumerico", fontes: "Beta pp. 22–23", texto: "Lesões e traumas dão \"−1 em Percepção\", \"−2 em Vigor\"… num sistema de passos.", escolha: "Modificador numérico somado ao resultado do teste; passos continuam passos.", teste: "executar-ordem2: modificador numérico de lesão" },
    { id: "contadorAlpha", fontes: "Alpha p. 26; Beta pp. 21, 23", texto: "Alpha: DT 7 +3 \"por teste já realizado\"; Beta: \"na cena\".", escolha: "v9.4: zera no fim da cena (Beta) para todos; o teste de Vigor/Disciplina do Alpha a 0 PV/PD virou lesão/trauma (pendências antigas ainda se resolvem).", teste: "executar-ordem2-unificada: zero de PV/PD" },
    { id: "fases", fontes: "Beta pp. 12, 18, 24", texto: "A p. 12 diz que a ordem de combate virá depois; a p. 18 a define; a p. 18 também cita uma \"fase tática\" e a p. 24 uma \"fase de suporte\".", escolha: "Três fases (Geral → Distância → Corpo a corpo); tática e suporte = Fase Geral. A ordem é configurável por cena.", teste: "executar-ordem2: fases e simultaneidade" },
    { id: "caido", fontes: "Beta pp. 21 e 24", texto: "A p. 21 dá +1 passo ao corpo a corpo e DT +3 à distância contra caído; a p. 24 diz \"ataques\" +1 passo.", escolha: "Vale a p. 21 (mais específica).", teste: "executar-ordem2: modificadores de ataque" },
    { id: "ajudaPagina", fontes: "Beta p. 11", texto: "Ajuda remete à \"página 20\" (a do Alpha).", escolha: "Passos pela p. 12 do Beta.", teste: "—" },
    { id: "escudo", fontes: "Ficha de Sorcha", texto: "\"reduz a sua rolagem baixa do dano recebido\".", escolha: "Inferência: o dano cai pela RB de Sorcha naquele teste.", teste: "executar-ordem2: escudo de Sorcha" },
    { id: "arsenal", fontes: "Ficha de Muirenn", texto: "Os preparados são de uso único, sem quantidade impressa.", escolha: "Inferência: uma dose de cada, editável.", teste: "—" },
    { id: "diarmaid", fontes: "Ficha de Cormac", texto: "A nota de rodapé de Herança fala em \"Diarmaid\" (nome anterior).", escolha: "Nada muda; só registrado.", teste: "—" },
    { id: "ocupacaoAlan", fontes: "Alpha pp. 15 e 62", texto: "A ficha de Alan diz Cientista; outro trecho o chama de arqueólogo.", escolha: "Vale a ficha.", teste: "executar-ordem2: presets conferidos" },
    /* Etapa 2 (v9.1): procedimentos de cena. */
    { id: "fechaduraSentido", fontes: "Alpha p. 24; Beta p. 16", texto: "\"Alto/baixo\" pode ler-se como o dado posto ou como a senha. O exemplo (senha 3-5-2, tentativa 4-5-1 → baixo, exato, alto) fixa: diz onde está a senha.", escolha: "A resposta descreve a senha em relação ao dado posto. A v9.0 respondia ao contrário e foi corrigida.", teste: "executar-ordem2: senha 3-5-2, tentativa 4-5-1 → baixo, exato, alto" },
    { id: "nexAughisk", fontes: "Beta p. 43", texto: "Presença Aterradora diz \"NEX 35%+ evita\" — NEX é da primeira edição e não existe nos playtests.", escolha: "Ignorado: vale o resto (2d6 emocional; Disciplina DT 10 reduz à metade). Não puxamos regra de Ordem I.", teste: "executar-ordem2: Presença Aterradora sem NEX" },
    { id: "rdAughisk", fontes: "Beta p. 43", texto: "O aughisk pode perder a \"redução de dano\", mas a ficha não imprime o valor.", escolha: "A RD do aughisk fica como lacuna (o Mestre informa ao pôr a criatura no combate); nada é inventado.", teste: "executar-ordem2: aughisk sem RD inventada" },
  ];

  DIVERGENCIAS.push(
    { id: "carisma", fontes: "Gamma pp. 59–60 × 103", texto: "As tabelas de lesão e trauma ainda dizem Persuasão; a lista de perícias diz Carisma.", escolha: "É a mesma perícia: Carisma na tela, com a chave antiga guardada.", teste: "executar-ordem2-gamma: aliases" },
    { id: "naturezaRapida", fontes: "Gamma pp. 96–99 × 107", texto: "A natureza é dita do modo avançado, mas cada ocupação da criação rápida imprime a sua.", escolha: "Usa a natureza e os números impressos na ocupação, e a natureza vale para os níveis seguintes.", teste: "executar-ordem2-gamma: progressão" },
    { id: "naturezaProntas", fontes: "Fichas do Gamma × p. 110", texto: "As cinco fichas prontas não dizem a natureza.", escolha: "Inferência: os PV e PD impressos batem exatamente com uma linha do 6º nível da tabela. Para fichas de outra origem, nada é deduzido.", teste: "executar-ordem2-gamma: fichas prontas" },
    { id: "abominavel", fontes: "Gamma p. 74", texto: "Na 3ª rodada do ambiente abominável aparece só o número 10, sem o desenho do dado.", escolha: "Lido como 1d10, que segue a escada da tabela. O Mestre pode trocar a linha.", teste: "executar-ordem2-gamma: sobrecarga" },
    { id: "arcoEspacos", fontes: "Gamma p. 83 × Arsenal da Van", texto: "Armas de duas mãos ocupam 2 espaços, mas o Arco vem com 1.", escolha: "Vale o número do item.", teste: "executar-ordem2-gamma: arsenal" },
    { id: "espadaLanca", fontes: "Arsenal da Van", texto: "Espada e Lança aparecem sob Armas Históricas numa tabela com o título de armas simples.", escolha: "Históricas, como na seção e na descrição das categorias (p. 84).", teste: "executar-ordem2-gamma: arsenal" },
    { id: "focadoCusto", fontes: "Gamma p. 94", texto: "O custo de Focado no elite aparece como \"4d PD\".", escolha: "4 PD, como na escala e nas fichas prontas.", teste: "executar-ordem2-gamma: vocações" },
    { id: "ferramentasPreco", fontes: "Arsenal da Van", texto: "O texto diz que as ferramentas da Ordo não têm preço; os cartões trazem II.", escolha: "Preço II, com o Mestre podendo entregar sem gastar espaço de compra.", teste: "—" },
    { id: "cuidadoDevocao", fontes: "Beta p. 25 × Gamma p. 109", texto: "Motivar por Devoção recuperava 2d6 PD; agora são 2d8.", escolha: "2d8.", teste: "executar-ordem2-gamma: relações" }
  );

  /* Decisões de implementação (não são regras publicadas). */
  var DECISOES = [
    { id: "avaliacaoAnalise", texto: "Análise é o nome da habilidade do Analista (Gamma p. 92); Avaliação foi o do Alpha. Dados de Avaliação guardados com a regra antiga expiram na migração (sem reembolso)." },
    { id: "varreduraAmpla", texto: "v9.4 (adaptação de integração): Varredura Ampla dá duas perícias na passiva e depois ainda permite Examinar; não soma a Observar (no máximo duas perícias na mesma ação) e não revela a mesma pista duas vezes." },
    { id: "criticoInvestigacao", texto: "v9.4: crítico examinando avisa o Mestre de que há direito a uma informação adicional (Alpha p. 19); a tela não fabrica descoberta nem entrega pista privada." },
    { id: "conflitoSimplificado", texto: "v9.4: o conflito simplificado do Alpha (p. 26) deixa de iniciar ações: vale o combate em três fases, e o Mestre pode configurar quatro na cena." },
    { id: "sobrecargaRodadas", texto: "v9.4: a sobrecarga conta rodadas da CENA; rodadas de combate avançam o mesmo contador, sem aplicar duas vezes ao alternar." },
    { id: "tresMaiores", texto: "Com quatro dados de teste, a soma sugerida é a dos três maiores; a pessoa pode escolher outros três (Alpha p. 20; Beta p. 12 não dizem quais)." },
    { id: "sobreviventes", texto: "Crítico, RA e RB leem os dados de teste que sobraram depois do pavor; a escolha dos três afeta só a soma. O dado de pavor nunca entra no crítico. Sem dado sobrando: falha crítica." },
    { id: "pavorPiso", texto: "Controlar o pavor não desce abaixo de d4; o efeito só termina com o resultado 1 (ou pelo Mestre)." },
    { id: "pavorAbraco", texto: "Abraçar o pavor converte o dado em bônus SÓ naquele teste; o pavor continua nos seguintes." },
    { id: "impetoAntes", texto: "Gastar Ímpeto (+d4, +d10) é antes da rolagem." },
    { id: "prontidaoForaDeCombate", texto: "Fora de rodadas, \"uma vez por rodada\" vale uma vez por teste." },
    { id: "passoSemAlvo", texto: "Quando o efeito não diz que dado recebe o passo, a tela pergunta (padrão: a perícia) e registra a escolha." },
    { id: "patamarTabela", texto: "O bônus do patamar entra no d20 das tabelas de lesão e trauma (não no teste de resistência), uma vez." },
    { id: "beneficiosCalculados", texto: "PV, PD, dados e pontos de relação da vocação são calculados pelo patamar na hora de ler; nunca são somados na ficha. Trocar a vocação ou o nível não acumula nada." },
    { id: "compraMaior", texto: "Um espaço de compra paga um item do preço dele ou de um menor. O R.A.M.A. usa primeiro o espaço mais barato que sirva." },
    { id: "cargaProibida", texto: "Passar do dobro do Físico não apaga nem recusa item: a ficha avisa que não dá para carregar tudo, e a pessoa decide o que deixar." },
    { id: "testeBanal", texto: "Quem monta o teste (ou o Mestre) pode marcar que ele não é relevante: a falha não enche o Ímpeto e o acerto não dá PD ao Mentor." },
    { id: "pvPdGuiada", texto: "Criação guiada (só fichas antigas): 16 PV e 12 PD de referência inicial de mesa para teste — valores novos, editáveis, não uma dedução do livro." },
    { id: "armadura", texto: "Gastar o ponto de armadura é marcado ao aplicar o dano (uma vez por ocorrência)." },
    { id: "efeitoEmGrupo", texto: "Efeitos que pedem um teste de todos ao mesmo tempo (Presença Aterradora, Enxurrada, os que o Mestre prepara) rolam direto no servidor, sem escolhas pós-rolagem; o resultado fica no registro." },
    { id: "sustentarRodada", texto: "O novo teste de Sustentar no fim da rodada é rolado na hora de encerrar a rodada, com −1 passo por rodada já sustentada, para quem não soltou." },
    { id: "umaVezPorRodada", texto: "Encerrar uma rodada leva o número dela: repetir o pedido (mesma operação ou outra janela) não aplica sobrecarga, afogamento, ondas ou dano de perseguição duas vezes." },
    { id: "criticoAvanco", texto: "Pontuação de arrombar, escalar e avançar: a RA; no crítico do Beta, as duas maiores (a regra da p. 11 para pontuações)." },
    { id: "criticoEsconderijo", texto: "Crítico no esconderijo: o dado extra é do maior tipo rolado no teste." },
    { id: "hackSocialDt", texto: "Hack social: as respostas são conferidas sem acento, maiúsculas nem pontuação, e o Mestre pode aceitar uma resposta à mão." },
    { id: "laboratorioRerrolar", texto: "Laboratório: os dados saem um por vez; as novas rolagens (metade da Mente) podem ser gastas em qualquer dado já rolado, antes de concluir." },
  ];

  global.RAMAOrdem2Catalogo = {
    VERSAO_DADOS: VERSAO_DADOS,
    FONTES: FONTES, referencia: referencia,
    REGRAS: REGRAS, PERFIS_REGRAS: PERFIS_REGRAS, ORDEM_PERFIS_REGRAS: ORDEM_PERFIS_REGRAS, AMBIENTACOES: AMBIENTACOES, ORDEM_AMBIENTACOES: ORDEM_AMBIENTACOES, ambientacaoValida: ambientacaoValida, TERMO_OCUPACAO: TERMO_OCUPACAO,
    ATRIBUTOS: ATRIBUTOS, ORDEM_ATRIBUTOS: ORDEM_ATRIBUTOS, DEGRAUS: DEGRAUS, ESCALA_ATRIBUTO: ESCALA_ATRIBUTO, ESCALA_PERICIA: ESCALA_PERICIA,
    PERICIAS: PERICIAS, PERICIAS_ALPHA: PERICIAS_ALPHA, PERICIAS_BETA: PERICIAS_BETA, ESPECIALIZACOES: ESPECIALIZACOES, TODAS_ESPECIALIZACOES: TODAS_ESPECIALIZACOES, especializacoes: especializacoes, ALIASES: ALIASES, chaveDePericia: chaveDePericia,
    listaDePericias: listaDePericias, pericia: pericia, nomeDaPericia: nomeDaPericia, periciaDePesquisa: periciaDePesquisa,
    PERFIS: PERFIS, ORDEM_PERFIS: ORDEM_PERFIS, HABILIDADE_DE_PERFIL: HABILIDADE_DE_PERFIL,
    HABILIDADES: HABILIDADES, HABILIDADES_LEGADAS: HABILIDADES_LEGADAS, refDeHabilidade: refDeHabilidade, OCUPACOES: OCUPACOES, ocupacoes: ocupacoes, ocupacao: ocupacao, GRAUS_RELACAO: GRAUS_RELACAO,
    FALHA_CRITICA: FALHA_CRITICA, LESOES: LESOES, TRAUMAS: TRAUMAS, daTabela: daTabela, PATAMARES: PATAMARES,
    FASES: FASES, ORDEM_FASES_PADRAO: ORDEM_FASES_PADRAO, ORDEM_FASES_4: ORDEM_FASES_4, ACOES_COMBATE: ACOES_COMBATE, ACOES_LIVRES: ACOES_LIVRES, faseDaAcao: faseDaAcao,
    MINIJOGOS: MINIJOGOS, PARANORMAL: PARANORMAL,
    FERRAMENTAS: FERRAMENTAS, ORDEM_FERRAMENTAS: ORDEM_FERRAMENTAS, RADIO_FALSOS: RADIO_FALSOS, falsosDoRadio: falsosDoRadio,
    SOBRECARGA: SOBRECARGA, DESAFIOS: DESAFIOS,
    PRESETS: PRESETS, preset: preset, IMPRESSO_BETA: IMPRESSO_BETA,
    DIVERGENCIAS: DIVERGENCIAS, DECISOES: DECISOES,
  };

  /* =================================================================
     v9.21 — PERFIL e OCUPAÇÃO HOMEBREW (chaves hbo2p-/hbo2o-<id>-<hash>,
     cópias em o.homebrew). Perfil: nome, texto e a habilidade de perfil
     (uma do catálogo). Ocupação: nome, as ambientações onde é sugerida, a
     habilidade de ocupação (do catálogo) e um texto. Registrados nos
     MESMOS mapas e listas (PERFIS, ORDEM_PERFIS, HABILIDADE_DE_PERFIL,
     OCUPACOES). Experimental como o resto de Ordem II. Puro.
     ================================================================= */
  var CAT2 = global.RAMAOrdem2Catalogo;
  var PADRAO_P = /^hbo2p-[a-z0-9-]{3,30}$/, PADRAO_O = /^hbo2o-[a-z0-9-]{3,30}$/;
  function hbObj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function hbTx(v, max) { return String(v === undefined || v === null ? "" : v).slice(0, max || 200); }
  function hbEstavel(v) {
    if (Array.isArray(v)) return "[" + v.map(hbEstavel).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ":" + hbEstavel(v[k]); }).join(",") + "}";
    return JSON.stringify(v === undefined ? null : v);
  }
  function hbHash(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36).slice(0, 6); }
  function hbChave(prefixo, d) { var sem = Object.assign({}, d); delete sem.chave; delete sem.id; return prefixo + (String(d.homebrewId || "local").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "local") + "-" + hbHash(hbEstavel(sem)); }
  function ehHomebrew(tipo, k) { return tipo === "vocacao" ? !!CAT2.ehVocacaoHomebrew && CAT2.ehVocacaoHomebrew(k) : (tipo === "perfil" ? PADRAO_P : PADRAO_O).test(String(k || "")); }
  /* Os números da criação rápida (Gamma pp. 96–99) numa ocupação própria.
     Só entram quando os três atributos vêm: sem eles, a ocupação continua
     sendo a do formato anterior, com a mesma chave. */
  function hbNumeros(b) {
    var a = hbObj(b.atributos), P = [4, 6, 8, 10, 12], at = {};
    if (!["fisico", "mente", "emocao"].every(function (k) { at[k] = Number(a[k]); return P.indexOf(at[k]) >= 0; })) return null;
    function n(v, pad) { v = Math.round(Number(v)); return isFinite(v) && v > 0 ? Math.min(99, v) : pad; }
    var vistos = {};
    return {
      atributos: at, natureza: CAT2.NATUREZAS && CAT2.NATUREZAS[b.natureza] ? b.natureza : "equilibrada", pv: n(b.pv, at.fisico + 3), pd: n(b.pd, at.emocao + 3),
      pericias: (Array.isArray(b.pericias) ? b.pericias : []).filter(function (p) { if (!CAT2.PERICIAS.some(function (x) { return x[0] === p; }) || p === "aptidao" || vistos[p]) return false; vistos[p] = true; return true; }).slice(0, 12),
      aptidoes: (Array.isArray(b.aptidoes) ? b.aptidoes : []).map(function (x) { return hbTx(x, 40).trim(); }).filter(Boolean).slice(0, 5),
    };
  }
  function normalizarHomebrew(tipo, bruto) {
    var b = hbObj(bruto), d;
    var hab = CAT2.HABILIDADES[b.habilidade] ? b.habilidade : "";
    if (tipo === "perfil") {
      d = { chave: ehHomebrew("perfil", b.chave) ? b.chave : "", nome: hbTx(b.nome, 40).trim() || "Perfil Homebrew", texto: hbTx(b.texto, 300).trim(), habilidade: hab, homebrew: true, homebrewId: hbTx(b.homebrewId, 80) };
      if (!d.chave) d.chave = hbChave("hbo2p-", d);
    } else if (tipo === "vocacao") {
      d = { id: ehHomebrew("vocacao", b.id) ? b.id : "", nome: hbTx(b.nome, 40).trim() || "Vocação Homebrew", resumo: hbTx(b.resumo, 120).trim(), texto: hbTx(b.texto, 600).trim(), habilidade: hab, homebrew: true, homebrewId: hbTx(b.homebrewId, 80) };
      if (!d.id) d.id = hbChave("hbo2v-", d);
    } else {
      var amb = (Array.isArray(b.ambientacoes) ? b.ambientacoes : []).filter(function (a, i, l) { return !!CAT2.AMBIENTACOES[a] && l.indexOf(a) === i; });
      d = { id: ehHomebrew("ocupacao", b.id) ? b.id : "", nome: hbTx(b.nome, 60).trim() || "Ocupação Homebrew", ambientacoes: amb.length ? amb : Object.keys(CAT2.AMBIENTACOES), habilidade: hab, texto: hbTx(b.texto, 300).trim(), vistas: hab ? [hab] : [], homebrew: true, homebrewId: hbTx(b.homebrewId, 80) };
      var num = hbNumeros(b); if (num) Object.keys(num).forEach(function (k) { d[k] = num[k]; });
      if (!d.id) d.id = hbChave("hbo2o-", d);
    }
    return d;
  }
  function registrarHomebrew(tipo, def) {
    if (!def) return null;
    if (tipo === "perfil") {
      if (!ehHomebrew("perfil", def.chave)) return null;
      CAT2.PERFIS[def.chave] = def;
      if (CAT2.ORDEM_PERFIS.indexOf(def.chave) < 0) CAT2.ORDEM_PERFIS.push(def.chave);
      if (def.habilidade) CAT2.HABILIDADE_DE_PERFIL[def.chave] = def.habilidade; else delete CAT2.HABILIDADE_DE_PERFIL[def.chave];
      return def;
    }
    if (tipo === "vocacao") return CAT2.registrarVocacao ? CAT2.registrarVocacao(def) : null;
    if (!ehHomebrew("ocupacao", def.id)) return null;
    var i = CAT2.OCUPACOES.map(function (o) { return o.id; }).indexOf(def.id);
    if (i >= 0) CAT2.OCUPACOES[i] = def; else CAT2.OCUPACOES.push(def);
    return def;
  }
  CAT2.ehHomebrew = ehHomebrew;
  CAT2.normalizarHomebrew = normalizarHomebrew;
  CAT2.registrarHomebrew = registrarHomebrew;
})(typeof window !== "undefined" ? window : globalThis);
