/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · Playtest Gamma
   ---------------------------------------------------------------------
   O que o Playtest Gamma acrescenta ao catálogo (catalogo.js): vocações,
   ocupações da criação rápida, naturezas, tabela de níveis, riqueza e
   compras, propriedades de armas, condições, o equipamento publicado e
   as cinco fichas prontas de nível 6.

   Fonte: "Ordem Paranormal RPG 2 — Playtest Gamma v1.0" (pp. 44–111) e as
   fichas e o Arsenal da Van do ZIP de extras. Como no resto do catálogo,
   são números, nomes e resumos próprios das regras, com a página. O que o
   playtest diz que ainda não está pronto (poderes gerais e habilidades de
   especialização, p. 110) fica marcado como LACUNA: nada é inventado.
   Nada da aventura do playtest entra aqui.

   Carregado logo depois de catalogo.js; copiado para backend/Ordem2.gs.
   ===================================================================== */

(function (global) {
  "use strict";

  var C = global.RAMAOrdem2Catalogo;
  function chaves(o) { return Object.keys(o); }

  /* ---------------------------------------------------------------
     NÍVEIS, PATAMARES E NATUREZAS (Gamma pp. 106, 107 e 110)
     --------------------------------------------------------------- */
  var ORDEM_PATAMARES = ["iniciante", "veterano", "elite", "lenda"];
  function patamarDoNivel(nivel) {
    var n = Math.max(1, Math.round(Number(nivel) || 1));
    return n >= 9 ? "lenda" : n >= 6 ? "elite" : n >= 3 ? "veterano" : "iniciante";
  }
  function indiceDoPatamar(p) { return ORDEM_PATAMARES.indexOf(p); }

  var NATUREZAS = {
    fisica: { nome: "Física", pv: 4, pd: 2, texto: "4 PV e 2 PD por nível." },
    emocional: { nome: "Emocional", pv: 2, pd: 4, texto: "2 PV e 4 PD por nível." },
    equilibrada: { nome: "Equilibrada", pv: 3, pd: 3, texto: "3 PV e 3 PD por nível." },
  };
  var ORDEM_NATUREZAS = ["fisica", "emocional", "equilibrada"];

  /* O que cada nível dá. "geral" e "especializacao" ainda não foram
     publicados: a ficha guarda a escolha como pendente ou personalizada. */
  var NIVEIS = {
    1: { ganho: "inicio", nome: "Habilidades de perfil e de vocação" },
    2: { ganho: "geral", nome: "Poder geral" },
    3: { ganho: "treino", nome: "Treinamento em perícia" },
    4: { ganho: "especializacao", nome: "Habilidade de especialização" },
    5: { ganho: "geral", nome: "Poder geral" },
    6: { ganho: "treino", nome: "Treinamento em perícia" },
    7: { ganho: "especializacao", nome: "Habilidade de especialização" },
    8: { ganho: "geral", nome: "Poder geral" },
    9: { ganho: "treino", nome: "Treinamento em perícia" },
    10: { ganho: "especializacao", nome: "Habilidade de especialização" },
  };
  var NIVEL_MAXIMO = 10;
  var PASSOS_TREINO = 6;
  /* Mente alta: passos a mais na criação e em cada treinamento (p. 101). */
  function passosDaMente(faces) { return faces >= 12 ? 3 : faces >= 10 ? 2 : faces >= 8 ? 1 : 0; }
  var LACUNA = "O Playtest Gamma (p. 110) diz que os poderes e as habilidades deste nível ainda não estão prontos. Escreva um próprio com o Mestre ou deixe pendente.";

  /* ---------------------------------------------------------------
     PERÍCIAS (Gamma pp. 101–105): 20. Animais e Ofício só existem na
     Vigília; continuam na ficha de quem já tinha.
     --------------------------------------------------------------- */
  var PERICIAS_GAMMA = ["acrobacia", "aptidao", "atletismo", "crime", "disciplina", "enganacao", "furtividade", "intimidar", "intuicao", "luta", "maquinas", "medicina", "ocultismo", "percepcao", "persuasao", "pesquisar", "pontaria", "sobrevivencia", "tecnologia", "vigor"];
  var PERICIAS_HISTORICAS = ["animais", "metalurgia"];

  /* Usos nomeados: os que pedem treino (d6+), os que pedem ferramenta e
     a DT impressa. A tela oferece; o Mestre decide o que vale na cena. */
  var USOS_DE_PERICIA = {
    crime: [
      { id: "destrancar", nome: "Destrancar", texto: "Vira o desafio de destrancar.", ferramenta: "gazua" },
      { id: "falsificar", nome: "Falsificar documento", texto: "Oposto a quem examina o documento." },
      { id: "furto", nome: "Furtar", texto: "Oposto à Percepção da vítima.", oposto: "percepcao" },
      { id: "ocultar", nome: "Ocultar um objeto", texto: "Oposto à Percepção de quem revista.", oposto: "percepcao" },
    ],
    enganacao: [
      { id: "disfarce", nome: "Disfarçar-se", texto: "Oposto à Percepção de quem observa.", ferramenta: "estojo_disfarces", oposto: "percepcao" },
      { id: "mentir", nome: "Mentir", texto: "Oposto à Intuição de quem ouve.", oposto: "intuicao" },
      { id: "fintar", nome: "Fintar", texto: "Em combate: oposto à Intuição do alvo.", oposto: "intuicao" },
    ],
    furtividade: [{ id: "esconder", nome: "Esconder-se", texto: "Oposto à Percepção de quem procura.", oposto: "percepcao" }],
    intimidar: [{ id: "coagir", nome: "Coagir", texto: "Oposto à Disciplina do alvo.", oposto: "disciplina" }],
    medicina: [
      { id: "primeirosSocorros", nome: "Primeiros socorros", texto: "DT 7, +3 por uso no mesmo alvo na cena: tira de moribundo e recupera 1 PV.", dt: 7, ferramenta: "maleta_medicamentos" },
      { id: "cuidados", nome: "Cuidados prolongados", texto: "No interlúdio: +1 PV por nível de quem é cuidado.", dt: 10, treinado: true, ferramenta: "maleta_medicamentos" },
    ],
    ocultismo: [
      { id: "identificarItem", nome: "Identificar item paranormal", dt: 13, treinado: true, texto: "Reconhece o que um item amaldiçoado faz." },
      { id: "identificarRitual", nome: "Identificar ritual", dt: 10, treinado: true, texto: "DT 10 +5 por círculo do ritual." },
    ],
    percepcao: [{ id: "labios", nome: "Ler lábios", dt: 13, treinado: true, texto: "Entende uma conversa que não ouve." }],
    sobrevivencia: [
      { id: "animal", nome: "Acalmar um animal", dt: 13, texto: "Manejo de animais fica em Sobrevivência no Gamma." },
      { id: "acampamento", nome: "Montar acampamento", dt: 10, texto: "DT 10, 13 ou 16 conforme o terreno.", ferramenta: "equipamento_viagem" },
      { id: "rastrear", nome: "Rastrear", dt: 10, texto: "DT 10 (solo macio), 13 (comum) ou 16 (duro)." },
    ],
    tecnologia: [
      { id: "desabilitar", nome: "Desabilitar dispositivo", dt: 13, treinado: true, texto: "Alarmes, câmeras e trancas eletrônicas.", ferramenta: "decodificador" },
      { id: "falsificarDigital", nome: "Falsificação digital", treinado: true, texto: "Oposto a quem examina o arquivo." },
    ],
    vigor: [{ id: "folego", nome: "Prender o fôlego", dt: 7, texto: "DT 7, +3 a cada novo teste seguido." }],
  };

  /* Dificuldades (p. 50). Ataque, lesão, trauma e mentoria têm a sua. */
  var DIFICULDADES = [
    { dt: 7, nome: "Fácil" }, { dt: 10, nome: "Médio" }, { dt: 13, nome: "Difícil" }, { dt: 16, nome: "Muito difícil" },
    { dt: 20, nome: "Extraordinária" }, { dt: 25, nome: "Lendária" }, { dt: 30, nome: "Sobrenatural" },
  ];
  var DT_COMUM = 10;
  var ESTENDIDO = { falhas: 3, metas: [{ mp: 20, nome: "Curta" }, { mp: 35, nome: "Média" }, { mp: 50, nome: "Longa" }] };
  var LIMITES = { aumentos: 2, bonusNumerico: 2, dadosBonus: 2, dadosNaSoma: 3 };

  /* ---------------------------------------------------------------
     VOCAÇÕES (Gamma pp. 94–95), na ordem do d10. O benefício é sempre
     CALCULADO pelo patamar; nada é somado na ficha.
     --------------------------------------------------------------- */
  var HAB_VOCACAO = {
    voc_cativante: { nome: "Cativante", texto: "+1 ponto de relação por patamar (1, 2, 3 e 4). Pode começar o jogo com um ponto de relação a mais já gasto.",
      motor: { tipo: "relacoesExtra", porPatamar: [{ valor: 1 }, { valor: 2 }, { valor: 3 }, { valor: 4 }] } },
    voc_curandeiro: { nome: "Curandeiro (vocação)", texto: "Todo efeito seu que cura PV ou PD cura 2 a mais (3 no veterano, 4 no elite e 5 na lenda).",
      motor: { tipo: "curaExtra", porEfeito: true, porPatamar: [{ valor: 2 }, { valor: 3 }, { valor: 4 }, { valor: 5 }] } },
    voc_focado: { nome: "Focado", texto: "Escolha um atributo. Em testes dele, gaste PD para um dado bônus: 2 PD e +d4, 3 e +d6, 4 e +d8, 5 e +d10, pelo patamar.",
      motor: { tipo: "dadoPorPd", atributo: "", escolha: "atributo", porPatamar: [{ pd: 2, faces: 4 }, { pd: 3, faces: 6 }, { pd: 4, faces: 8 }, { pd: 5, faces: 10 }] } },
    voc_marcial: { nome: "Marcial", texto: "Em testes de ataque, gaste PD para um dado bônus: 2 PD e +d6, 3 e +d8, 4 e +d10, 5 e +d12, pelo patamar. Também dá proficiência com armas históricas ou táticas.",
      motor: { tipo: "dadoEmAtaque", categoria: "", escolha: "proficiencia", porPatamar: [{ pd: 2, faces: 6 }, { pd: 3, faces: 8 }, { pd: 4, faces: 10 }, { pd: 5, faces: 12 }] } },
    voc_mentor: { nome: "Mentor", texto: "Ao ajudar, teste a perícia usada contra DT 7: passando, quem você ajuda pode trocar um dado rolado pela sua rolagem alta. Do veterano em diante, recupera 1, 2 ou 3 PD quando a pessoa ajudada passa num teste relevante.",
      motor: { tipo: "mentoria", dt: 7, porPatamar: [{ recupera: 0 }, { recupera: 1 }, { recupera: 2 }, { recupera: 3 }] } },
    voc_observador: { nome: "Observador", texto: "Ao investigar, escolhe duas perícias do ponto. Se examinar, recebe +d4 (d6, d8 ou d10 conforme o patamar).",
      motor: { tipo: "duasPericias", porPatamar: [{ examinar: 4 }, { examinar: 6 }, { examinar: 8 }, { examinar: 10 }] } },
    voc_perito: { nome: "Perito", texto: "Escolha uma perícia: ela vai a d8, mesmo acima do limite do patamar; a d10 no veterano e a d12 no elite. Na lenda, +1 nela, fora do limite de bônus numérico.",
      motor: { tipo: "perito", pericia: "", escolha: "pericia", porPatamar: [{ faces: 8, bonus: 0 }, { faces: 10, bonus: 0 }, { faces: 12, bonus: 0 }, { faces: 12, bonus: 1 }] } },
    voc_resoluto: { nome: "Resoluto", texto: "+3 PD por patamar (3, 6, 9 e 12).", motor: { tipo: "recursoPorPatamar", recurso: "pd", porPatamar: [{ valor: 3 }, { valor: 6 }, { valor: 9 }, { valor: 12 }] } },
    voc_robusto: { nome: "Robusto", texto: "+3 PV por patamar (3, 6, 9 e 12).", motor: { tipo: "recursoPorPatamar", recurso: "pv", porPatamar: [{ valor: 3 }, { valor: 6 }, { valor: 9 }, { valor: 12 }] } },
    voc_talentoso: { nome: "Talentoso", texto: "Um poder geral à escolha; no elite, um segundo. O playtest ainda não traz a lista de poderes gerais.", motor: { tipo: "poderGeral", escolha: "poder", porPatamar: [{ poderes: 1 }, { poderes: 1 }, { poderes: 2 }, { poderes: 2 }] } },
  };
  chaves(HAB_VOCACAO).forEach(function (k) {
    var h = HAB_VOCACAO[k];
    h.fonte = "gamma"; h.pagina = ["voc_cativante", "voc_curandeiro", "voc_focado", "voc_marcial"].indexOf(k) >= 0 ? 94 : 95; h.vocacao = true;
    C.HABILIDADES[k] = h;
  });
  function voc(id, nome, resumo, texto) { return { id: id, nome: nome, habilidade: "voc_" + id, resumo: resumo, texto: texto, fonte: "gamma", pagina: C.HABILIDADES["voc_" + id].pagina }; }
  var VOCACOES = [
    voc("cativante", "Cativante", "+1 ponto de relação por patamar.", "Faz amigos com facilidade."),
    voc("curandeiro", "Curandeiro", "Bônus em cura.", "O cuidado com os outros vem antes."),
    voc("focado", "Focado", "Dado bônus em testes de um atributo.", "Aprimorou o corpo, a mente ou a alma."),
    voc("marcial", "Marcial", "Dado bônus em ataques e proficiência.", "Sangue quente e espírito de luta."),
    voc("mentor", "Mentor", "Bônus ao ajudar.", "Conselho certo na hora certa."),
    voc("observador", "Observador", "Bônus ao investigar.", "Nenhum detalhe escapa."),
    voc("perito", "Perito", "Uma perícia acima do limite.", "O melhor em uma função."),
    voc("resoluto", "Resoluto", "+3 PD por patamar.", "O último a se dobrar."),
    voc("robusto", "Robusto", "+3 PV por patamar.", "Resiste ao que mataria outra pessoa."),
    voc("talentoso", "Talentoso", "Um poder geral a mais.", "Desenvoltura que os outros admiram."),
  ];
  function vocacao(id) { return VOCACOES.filter(function (v) { return v.id === id; })[0] || null; }

  /* ---------------------------------------------------------------
     OCUPAÇÕES DA CRIAÇÃO RÁPIDA (Gamma pp. 96–99), na ordem do d12.
     Toda perícia listada entra em d6. Os PV e PD impressos já somam a
     natureza do 1º nível e o maior valor do dado.
     --------------------------------------------------------------- */
  function oc(id, nome, pagina, atr, pv, pd, natureza, pericias, aptidoes, texto) {
    return { id: "g_" + id, nome: nome, ambientacoes: ["contemporaneo"], habilidade: "", vistas: [], gamma: true, fonte: "gamma", pagina: pagina,
      atributos: { fisico: atr[0], mente: atr[1], emocao: atr[2] }, pv: pv, pd: pd, natureza: natureza, pericias: pericias, aptidoes: aptidoes || [], texto: texto || "" };
  }
  var OCUPACOES_GAMMA = [
    oc("artista", "Artista", 96, [6, 6, 10], 9, 13, "equilibrada", ["persuasao", "enganacao", "intuicao", "ocultismo", "percepcao"], ["Artes"], "Vive de criar, atuar ou se apresentar."),
    oc("atleta", "Atleta", 96, [8, 6, 8], 12, 10, "fisica", ["acrobacia", "atletismo", "disciplina", "luta", "percepcao", "vigor"], [], "Corpo treinado para competir."),
    oc("cientista", "Cientista", 96, [6, 10, 6], 8, 10, "emocional", ["disciplina", "pesquisar", "intimidar", "intuicao", "medicina"], ["Exatas", "Humanas", "Burocracia"], "Pesquisa para entender o mundo."),
    oc("criminoso", "Criminoso", 97, [8, 8, 6], 11, 9, "equilibrada", ["atletismo", "crime", "enganacao", "furtividade", "intimidar", "maquinas", "tecnologia"], [], "Aprendeu a se virar fora da lei."),
    oc("desgarrado", "Desgarrado", 97, [8, 6, 8], 11, 11, "equilibrada", ["atletismo", "disciplina", "pesquisar", "percepcao", "sobrevivencia", "vigor"], [], "Vive à margem, sem endereço fixo."),
    oc("espiritualista", "Espiritualista", 97, [6, 6, 10], 8, 14, "emocional", ["persuasao", "disciplina", "enganacao", "intuicao", "medicina", "ocultismo"], [], "Guia-se pela fé ou pelo oculto."),
    oc("estudante", "Estudante", 98, [6, 8, 8], 9, 11, "equilibrada", ["acrobacia", "persuasao", "disciplina", "pesquisar", "intuicao", "vigor"], ["Atualidades"], "Ainda descobrindo o próprio caminho."),
    oc("lutador", "Lutador", 98, [10, 6, 6], 13, 9, "equilibrada", ["atletismo", "disciplina", "intimidar", "luta", "percepcao", "vigor"], [], "Ringue, tatame ou briga de rua."),
    oc("medico", "Médico", 98, [6, 10, 6], 9, 9, "equilibrada", ["persuasao", "disciplina", "pesquisar", "intuicao", "medicina", "tecnologia"], ["Burocracia", "Exatas"], "Estudou para salvar vidas."),
    oc("militar", "Militar", 99, [8, 8, 6], 12, 8, "fisica", ["atletismo", "intimidar", "maquinas", "percepcao", "pontaria", "vigor"], ["Tática"], "Treino, hierarquia e armas."),
    oc("operario", "Operário", 99, [10, 6, 6], 14, 8, "fisica", ["atletismo", "pesquisar", "intimidar", "luta", "maquinas", "vigor"], [], "Trabalho braçal e ferramentas."),
    oc("escritorio", "Profissional de escritório", 99, [6, 8, 8], 8, 12, "emocional", ["persuasao", "disciplina", "pesquisar", "maquinas", "tecnologia"], ["Atualidades", "Burocracia"], "Planilhas, prazos e reuniões."),
  ];
  OCUPACOES_GAMMA.forEach(function (o) { C.OCUPACOES.push(o); });
  function ocupacoesGamma() { return C.OCUPACOES.filter(function (o) { return !!o.atributos && (o.gamma || o.homebrew); }); }

  /* Quanto cada ocupação já traz: não há passo de Mente a distribuir de
     novo (a lista impressa já conta com ele). */
  var CONCEITOS = ["Quem viu algo que não devia", "Quem perdeu alguém para o paranormal", "Quem procura uma explicação", "Quem precisa provar um ponto", "Quem deve um favor à Ordem", "Quem só queria uma vida normal"];

  /* ---------------------------------------------------------------
     RIQUEZA E COMPRAS (Gamma pp. 82–83)
     --------------------------------------------------------------- */
  var INFINITO = 999;
  var PRECOS = [
    { v: 0, romano: "—", nome: "Nulo", texto: "Barato demais para contar." },
    { v: 1, romano: "I", nome: "Acessível", texto: "Itens baratos." },
    { v: 2, romano: "II", nome: "Elevado", texto: "Itens caros." },
    { v: 3, romano: "III", nome: "Luxo", texto: "Itens muito caros." },
    { v: 4, romano: "IV", nome: "Prestígio", texto: "Exige planejamento e preparação." },
    { v: 5, romano: "V", nome: "Ultraexclusivo", texto: "Só para clientes escolhidos." },
    { v: 6, romano: "VI", nome: "Inestimável", texto: "Valor histórico ou simbólico." },
  ];
  var RIQUEZAS = {
    1: { nome: "Pé-rapado", espacos: [2, 0, 0, 0, 0, 0] },
    2: { nome: "Humilde", espacos: [4, 2, 0, 0, 0, 0] },
    3: { nome: "Classe média", espacos: [6, 3, 1, 0, 0, 0] },
    4: { nome: "Confortável", espacos: [8, 3, 2, 1, 0, 0] },
    5: { nome: "Abastado", espacos: [10, 3, 3, 2, 1, 0] },
    6: { nome: "Rico", espacos: [INFINITO, 3, 3, 3, 2, 1] },
    7: { nome: "Magnata", espacos: [INFINITO, 3, 3, 3, 3, 2] },
  };
  var RIQUEZA_INICIAL = 2;

  /* ---------------------------------------------------------------
     EQUIPAMENTO (Gamma pp. 82–87) e o Arsenal da Van
     --------------------------------------------------------------- */
  var TREINOS = { simples: { nome: "Simples" }, historica: { nome: "Histórica" }, tatica: { nome: "Tática" }, pesada: { nome: "Pesada" } };
  var PROPRIEDADES = {
    adaptavel: { nome: "Adaptável", texto: "Com as duas mãos, +1 de dano." },
    agil: { nome: "Ágil", texto: "Sozinha não faz nada; ativa outros efeitos." },
    alongada: { nome: "Alongada", texto: "+1 passo no primeiro ataque contra quem ainda não atacou você em corpo a corpo na cena." },
    arremessavel: { nome: "Arremessável", texto: "Também ataca à distância." },
    certeira: { nome: "Certeira", texto: "Crítico com dois valores 5 ou mais." },
    cruel: { nome: "Cruel", texto: "No crítico, +d6 de dano." },
    desbalanceada: { nome: "Desbalanceada", texto: "−1 passo no ataque." },
    disparo: { nome: "Disparo", texto: "Cada ataque gasta uma munição; vazia, uma ação recarrega." },
    dupla: { nome: "Dupla", texto: "Sozinha não faz nada; ativa outros efeitos." },
    fogo: { nome: "Fogo", texto: "Arma de fogo: ativa outros efeitos." },
    funcional: { nome: "Funcional", texto: "+1 passo em manobras." },
    pequena: { nome: "Pequena", texto: "+d6 para ocultar; serve agarrando ou agarrado." },
    pungente: { nome: "Pungente", texto: "Ignora 5 da redução de dano." },
    rajada: { nome: "Rajada", texto: "Gaste 10 munições: acertando, role quantos d4 quiser; 2 ou mais soma, e um 1 faz o ataque errar." },
    recargaLivre: { nome: "Recarga livre", texto: "Recarregar é ação livre." },
  };
  var TIPOS_DANO = {
    absorcao: "Absorção", corte: "Corte", eletricidade: "Eletricidade", emocional: "Emocional", fogo: "Fogo", frio: "Frio", hemorragia: "Hemorragia",
    impacto: "Impacto", perfuracao: "Perfuração", quimico: "Químico", radiacao: "Radiação",
  };
  var MUNICOES = { balas_curtas: "Balas curtas", balas_longas: "Balas longas", cartuchos: "Cartuchos", flechas: "Flechas" };

  var ARSENAL = [];
  function it(id, grupo, nome, preco, espacos, extra) {
    var o = Object.assign({ id: id, grupo: grupo, nome: nome, preco: preco, espacos: espacos, fonte: "gammaExtras" }, extra || {});
    ARSENAL.push(o); return o;
  }
  function armaG(id, nome, preco, espacos, treino, alcance, maos, dano, tipoDano, props, extra) {
    it(id, "arma", nome, preco, espacos, Object.assign({ tipo: "arma", treino: treino, alcance: alcance, maos: maos, dano: dano, tipoDano: tipoDano, props: props }, extra || {}));
  }
  armaG("soco_ingles", "Soco-inglês", 1, 1, "simples", "corpo", 1, 1, "impacto", ["agil", "funcional", "pequena"]);
  armaG("soqueira_espinhos", "Soqueira com espinhos", 2, 1, "simples", "corpo", 1, 1, "perfuracao", ["agil", "funcional", "pequena"]);
  armaG("soqueira_laminas", "Soqueira com lâminas", 2, 1, "simples", "corpo", 1, 1, "corte", ["agil", "funcional", "pequena"]);
  armaG("martelo", "Martelo", 1, 1, "simples", "corpo", 1, 1, "impacto", ["cruel"]);
  armaG("pistola", "Pistola", 3, 1, "simples", "distancia", 1, 3, "perfuracao", ["disparo", "fogo"], { municao: { tipo: "balas_curtas", capacidade: 10 } });
  armaG("revolver", "Revólver", 2, 1, "simples", "distancia", 1, 3, "perfuracao", ["disparo", "fogo"], { municao: { tipo: "balas_curtas", capacidade: 6 } });
  armaG("arco", "Arco", 2, 1, "simples", "distancia", 2, 1, "perfuracao", ["disparo", "recargaLivre"], { municao: { tipo: "flechas", capacidade: 1 } });
  armaG("besta", "Besta", 2, 2, "simples", "distancia", 2, 2, "perfuracao", ["disparo"], { municao: { tipo: "flechas", capacidade: 1 } });
  armaG("faca_militar", "Faca militar", 2, 1, "tatica", "corpo", 1, 2, "corte", ["arremessavel", "pequena"]);
  armaG("machado_bombeiro", "Machado de bombeiro", 2, 2, "tatica", "corpo", 2, 4, "corte", ["pungente"]);
  armaG("marreta", "Marreta", 1, 2, "tatica", "corpo", 2, 4, "impacto", []);
  armaG("taser", "Taser", 2, 2, "tatica", "corpo", 2, null, "eletricidade", [], { cargas: 2, atordoa: { rodadas: 1, dt: 13 }, texto: "Não causa dano: o alvo atingido fica atordoado por 1 rodada (Físico + Vigor DT 13 evita). 2 usos." });
  armaG("submetralhadora", "Submetralhadora", 3, 1, "tatica", "distancia", 1, 4, "perfuracao", ["disparo", "fogo", "rajada"], { municao: { tipo: "balas_curtas", capacidade: 20 } });
  armaG("espingarda", "Espingarda", 3, 2, "tatica", "distancia", 2, 5, "perfuracao", ["disparo", "fogo"], { municao: { tipo: "cartuchos", capacidade: 6 }, passoCurto: 1, texto: "+1 passo contra alvos em alcance curto." });
  armaG("espada", "Espada", 2, 1, "historica", "corpo", 1, 4, "corte", []);
  armaG("lanca", "Lança", 2, 1, "historica", "corpo", 1, 2, "perfuracao", ["alongada"]);

  function mun(id, nome, preco, texto) { it(id, "municao", nome, preco, 0.5, { tipo: "municao", unidades: 10, texto: texto }); }
  mun("balas_curtas", "Balas curtas", 1, "10 tiros de pistola, revólver ou submetralhadora.");
  mun("balas_longas", "Balas longas", 2, "10 tiros de fuzil.");
  mun("cartuchos", "Cartuchos", 1, "10 tiros de espingarda.");
  mun("flechas", "Flechas", 1, "10 flechas ou virotes; no fim da cena, recupera metade das usadas.");

  function roupa(id, nome, preco, espacos, extra) { it(id, "vestuario", nome, preco, espacos, Object.assign({ tipo: "item", vestivel: true }, extra)); }
  roupa("amuleto", "Amuleto", 1, 0.5, { bonus: { disciplina: 1 }, texto: "+1 em Disciplina." });
  roupa("bandoleira", "Bandoleira", 2, 1, { efeitos: ["saqueLivre"], texto: "Uma vez por rodada, saca ou guarda um item sem a redução de passo." });
  roupa("coturno", "Coturno", 1, 1, { bonus: { atletismo: 1 }, texto: "+1 em Atletismo." });
  roupa("jaleco", "Jaleco", 1, 1, { bonus: { pesquisar: 1 }, texto: "+1 em Inspecionar." });
  roupa("jaqueta_couro", "Jaqueta de couro", 1, 1, { usosPorCena: 1, texto: "Uma vez por cena, ao passar num teste social, soma mais uma rolagem à pontuação." });
  roupa("mochila", "Mochila", 1, 0, { capacidade: 2, texto: "+2 espaços de carga; conta como item vestido." });
  roupa("oculos_escuros", "Óculos escuros", 1, 0.5, { usosPorCena: 1, efeitos: ["rerrolarSocial"], texto: "Uma vez por cena, rola de novo um dado de um teste social." });
  function protecao(id, nome, contra, texto, extra) { roupa(id, nome, 3, 1, Object.assign({ armadura: 2, contra: contra, texto: texto }, extra || {})); }
  protecao("protecao_antichama", "Proteção antichama", ["fogo"], "2 pontos de armadura contra fogo.");
  protecao("protecao_anticorte", "Proteção anticorte", ["corte"], "2 pontos de armadura contra corte.");
  protecao("protecao_antiperfuracao", "Proteção antiperfuração", ["perfuracao"], "2 pontos de armadura contra perfuração, exceto de armas de fogo.", { contraFogo: "nao" });
  protecao("protecao_balistica", "Proteção balística", ["perfuracao"], "2 pontos de armadura contra perfuração de armas de fogo.", { contraFogo: "so" });
  protecao("protecao_choque", "Proteção de choque", ["impacto"], "2 pontos de armadura contra impacto.");
  protecao("protecao_isolante", "Proteção isolante", ["eletricidade"], "2 pontos de armadura contra eletricidade.");
  protecao("protecao_quimica", "Proteção química", ["quimico"], "2 pontos de armadura contra dano químico.");
  protecao("protecao_radiologica", "Proteção radiológica", ["radiacao"], "2 pontos de armadura contra radiação.");
  protecao("protecao_termica", "Proteção térmica", ["frio"], "2 pontos de armadura contra frio.");
  roupa("roupa_ginastica", "Roupa de ginástica", 1, 1, { bonus: { acrobacia: 1 }, texto: "+1 em Acrobacia." });
  roupa("traje_social", "Traje social", 1, 1, { bonus: { persuasao: 1 }, texto: "+1 em Carisma." });

  function remedio(id, nome, preco, uso, texto) { it(id, "medicamento", nome, preco, 0.5, { tipo: "item", consumivel: id, uso: uso, texto: texto }); }
  remedio("anti_hemorragico", "Anti-hemorrágico", 2, { tipo: "armaduraContra", contra: ["hemorragia"], valor: 2 }, "2 pontos de armadura contra hemorragia até o fim da cena; só uma vez por cena.");
  remedio("betabloqueador", "Betabloqueador", 2, { tipo: "armaduraContra", contra: ["emocional"], valor: 2 }, "2 pontos de armadura contra dano emocional até o fim da cena; só uma vez por cena.");
  remedio("cicatrizante", "Cicatrizante", 2, { tipo: "cura", recurso: "pv", dados: [2, 4] }, "Recupera 2d4 PV.");
  remedio("coagulante", "Coagulante", 1, { tipo: "semAumentoLesao" }, "Evita o próximo aumento da DT do teste de lesão nesta cena.");
  remedio("estimulante", "Estimulante", 2, { tipo: "cura", recurso: "pd", dados: [2, 4] }, "Recupera 2d4 PD.");

  function geral(id, nome, preco, espacos, extra) { it(id, "geral", nome, preco, espacos, Object.assign({ tipo: "item" }, extra)); }
  geral("binoculos", "Binóculos", 1, 1, { dadoEm: { pericia: "percepcao", faces: 8, quando: "à distância" }, texto: "+d8 em Percepção para ver ao longe." });
  geral("celular", "Celular", 2, 1, { texto: "Ligação, internet e uma luz fraca: a escuridão vira penumbra, e a penumbra some." });
  geral("corda", "Corda", 1, 1, { dadoEm: { pericia: "atletismo", faces: 6, quando: "para descer" }, texto: "+d6 em Atletismo para descer. Rompe com DT 13 ou 2 de corte." });
  geral("decodificador", "Decodificador", 2, 1, { ferramenta: "decodificador", texto: "Para desabilitar dispositivos sem −2 passos." });
  geral("estojo_disfarces", "Estojo de disfarces", 2, 1, { ferramenta: "estojo_disfarces", texto: "Para se disfarçar sem −2 passos." });
  geral("gazua", "Gazua", 1, 1, { ferramenta: "gazua", texto: "Para destrancar sem −2 passos." });
  geral("kit_primeiros_socorros", "Kit de primeiros socorros", 1, 1, { dadoEm: { pericia: "medicina", faces: 6, quando: "em primeiros socorros", acabaNoUm: true }, texto: "+d6 em primeiros socorros; se esse dado der 1, o kit acaba." });
  geral("lanterna", "Lanterna", 1, 1, { texto: "Ignora a escuridão à frente enquanto empunhada." });
  geral("maleta_medicamentos", "Maleta de medicamentos", 2, 1, { ferramenta: "maleta_medicamentos", texto: "Para usar Medicina sem −2 passos." });
  geral("notebook", "Notebook", 2, 1, { bonus: { tecnologia: 1 }, texto: "+1 em Tecnologia." });

  function paranormal(id, nome, elemento, uso, texto) { it(id, "paranormal", nome, 3, 1, { tipo: "item", elemento: elemento, consumivel: id, uso: uso, texto: texto }); }
  paranormal("armadilha_presas", "Armadilha de presas rubras", "Sangue", { tipo: "narrativa" }, "Uma ação para armar e esconder. Quem dispara fica agarrado, com 1d6 de perfuração e 1d6 de hemorragia por rodada até o fim da cena. Notar: Percepção DT 12. Quebrar: DT 7, RD 5, 5 PV.");
  paranormal("bola_pem", "Bola de PEM", "Energia", { tipo: "narrativa" }, "Por 1d4 rodadas, 2d4 de eletricidade em alcance curto e eletrônicos desligados.");
  paranormal("fio_espiralado", "Fio espiralado", "Morte", { tipo: "narrativa" }, "Quem cruza o fio fica atordoado por 1 rodada. Notar: Percepção DT 12.");
  paranormal("mascara_espelhada", "Máscara espelhada", "Conhecimento", { tipo: "narrativa" }, "Vestida, −2 em Percepção. Como reação, interrompe um ataque ou efeito contra você e se quebra.");

  function ordo(ferramenta, nome, espacos, extra) { it("ordo_" + ferramenta, "ordo", nome, 2, espacos, Object.assign({ tipo: "item", ferramentaOrdo: ferramenta, texto: C.FERRAMENTAS[ferramenta] ? C.FERRAMENTAS[ferramenta].texto : "" }, extra || {})); }
  ordo("camera", "Câmera modificada", 1);
  ordo("compendium", "Compêndio da Ordem", 1);
  ordo("laboratorio", "Laboratório portátil", 2);
  ordo("uv", "Lanterna ultravioleta", 1, { cargas: 3 });
  ordo("laser", "Laser de varredura", 2);
  ordo("infravermelho", "Leitor infravermelho", 1);
  ordo("emf", "Medidor EMF", 1);
  ordo("po", "Pó revelador", 1, { cargas: 5 });
  ordo("radio", "Rádio modificado", 1);
  ordo("termometro", "Termômetro diferencial", 1);

  var GRUPOS_ARSENAL = { arma: "Armas", municao: "Munição", vestuario: "Vestuário", medicamento: "Medicamentos", geral: "Itens gerais", paranormal: "Itens paranormais", ordo: "Ferramentas da Ordo Realitas" };
  function equipamento(id) { return ARSENAL.filter(function (x) { return x.id === id; })[0] || null; }
  /* Uma linha com o que o item faz (compra, catálogo). */
  function resumoDoItem(x) {
    var l = [];
    if (x.tipo === "arma") l.push(TREINOS[x.treino].nome + (x.dano === null ? "" : ", dano RA" + (x.dano ? "+" + x.dano : "") + " de " + TIPOS_DANO[x.tipoDano].toLowerCase()) + ", " + x.maos + (x.maos > 1 ? " mãos" : " mão") + (x.props && x.props.length ? "; " + x.props.map(function (p) { return PROPRIEDADES[p].nome.toLowerCase(); }).join(", ") : ""));
    if (x.texto) l.push(x.texto);
    return l.join(". ");
  }
  /* O item da ficha a partir do catálogo: guarda os números de hoje, para
     a ficha continuar inteira se o catálogo mudar. */
  function itemDoCatalogo(id) {
    var e = equipamento(id);
    if (!e) return null;
    var o = { catalogo: e.id, nome: e.nome, tipo: e.tipo === "arma" ? "arma" : "item", preco: e.preco, espacos: e.espacos, quantidade: 1, descricao: e.texto || "" };
    ["alcance", "dano", "treino", "maos", "tipoDano", "consumivel", "armadura", "contra", "contraFogo", "capacidade", "elemento", "ferramenta", "ferramentaOrdo", "vestivel", "passoCurto"].forEach(function (k) { if (e[k] !== undefined && e[k] !== null) o[k] = e[k]; });
    if (e.props) o.props = e.props.slice();
    if (e.efeitos) o.efeitos = e.efeitos.slice();
    if (e.bonus) o.bonus = Object.assign({}, e.bonus);
    if (e.dadoEm) o.dadoEm = Object.assign({}, e.dadoEm);
    if (e.municao) o.municao = { tipo: e.municao.tipo, capacidade: e.municao.capacidade, atual: e.municao.capacidade };
    if (e.unidades) { o.cargas = { max: e.unidades, atual: e.unidades }; o.municaoDe = e.id; }
    else if (e.cargas) o.cargas = { max: e.cargas, atual: e.cargas };
    if (e.dano === null) o.semDano = true;
    if (e.atordoa) o.atordoa = Object.assign({}, e.atordoa);
    return o;
  }

  /* ---------------------------------------------------------------
     CONDIÇÕES (Gamma pp. 61–62). `ataque`: passos em testes de ataque;
     `pericias`: passos por perícia; `atributo`: passos num atributo
     escolhido; `contra`: o que ataca a pessoa ganha.
     --------------------------------------------------------------- */
  var CONDICOES = {
    agarrado: { nome: "Agarrado", tipo: "Movimento", ataque: -1, semMover: true, texto: "Não se movimenta; −1 passo em ataques; só ataca com armas pequenas." },
    alquebrado: { nome: "Alquebrado", texto: "Cada perda de PD custa 1 PD a mais." },
    atordoado: { nome: "Atordoado", semAcao: true, texto: "Não faz ações." },
    caido: { nome: "Caído", estado: true, texto: "−1 passo em ataques corpo a corpo; quem ataca você corpo a corpo ganha +1 passo." },
    cego: { nome: "Cego", ataque: -2, pericias: { acrobacia: -2, atletismo: -2, percepcao: -2 }, texto: "−2 passos em ataques, Acrobacia, Atletismo e Percepção." },
    confuso: { nome: "Confuso", tipo: "Mental", texto: "No início de cada rodada, um d6 decide a ação." },
    debilitado: { nome: "Debilitado", atributo: -2, texto: "Um atributo cai dois passos." },
    distraido: { nome: "Distraído", tipo: "Mental", semAcao: true, pericias: { percepcao: -2 }, texto: "Não age e tem −2 passos em Percepção até alguém agir contra você ou a distração sumir." },
    doente: { nome: "Doente", tipo: "Metabolismo", texto: "O efeito é o da doença." },
    dominado: { nome: "Dominado", texto: "Quem causou a condição dita as ações." },
    enfraquecido: { nome: "Enfraquecido", atributo: -1, texto: "Um atributo cai um passo; de novo no mesmo atributo, fica debilitado." },
    envenenado: { nome: "Envenenado", tipo: "Metabolismo", texto: "O efeito é o do veneno." },
    exausto: { nome: "Exausto", tipo: "Metabolismo", fixo: { atributo: "fisico", n: -2 }, folego: "zero", texto: "Físico debilitado e nenhum dado de fôlego; de novo, fica inconsciente." },
    fatigado: { nome: "Fatigado", tipo: "Metabolismo", fixo: { atributo: "fisico", n: -1 }, folego: -2, texto: "Físico enfraquecido e −2 dados de fôlego; de novo, fica exausto." },
    fustigado: { nome: "Fustigado", porRodada: { dados: [1, 6] }, texto: "1d6 de dano no fim de cada rodada (ou o que o efeito disser)." },
    inconsciente: { nome: "Inconsciente", estado: true, semAcao: true, texto: "Caído, indefeso e sem ações; a 0 PV, acorda ao recuperar 1 PV." },
    indefeso: { nome: "Indefeso", contra: { faces: 10 }, texto: "Ataques contra você ganham +d10." },
    influenciado: { nome: "Influenciado", texto: "Vê a fonte com bons olhos: disposição melhora duas categorias." },
    invisivel: { nome: "Invisível", contra: { passos: -2 }, texto: "Os outros têm −2 passos em ataques e em Percepção contra você." },
    lento: { nome: "Lento", tipo: "Movimento", pericias: { acrobacia: -2, atletismo: -2, luta: -2 }, texto: "−2 passos em Acrobacia, Atletismo e Luta." },
    moribundo: { nome: "Moribundo", estado: true, texto: "Teste de lesão no fim de cada rodada." },
    ofuscado: { nome: "Ofuscado", tipo: "Sentidos", ataque: -1, pericias: { percepcao: -1 }, texto: "−1 passo em ataques e Percepção." },
    paralisado: { nome: "Paralisado", tipo: "Movimento", semAcao: true, contra: { faces: 10 }, texto: "Indefeso; só ações puramente mentais." },
    surdo: { nome: "Surdo", tipo: "Sentidos", pericias: { percepcao: -2 }, texto: "−2 passos em Percepção." },
  };
  var CONFUSAO = {
    1: "Fica parado, murmurando sem sentido.", 2: "Gasta a ação ajudando um inimigo ou, sem inimigos, atrapalhando um aliado.",
    3: "Derruba um item empunhado, vestido ou carregado, nessa ordem.", 4: "Move-se numa direção aleatória.",
    5: "Ataca um ser próximo sorteado (sozinho, a si mesmo).", 6: "A condição termina; age normalmente.",
  };

  /* ---------------------------------------------------------------
     CENAS (Gamma pp. 63–81)
     --------------------------------------------------------------- */
  var TIPOS_CENA = {
    ambientacao: { nome: "Ambientação", texto: "Apresenta lugar, pessoa ou situação, sem desafio." },
    conflito: { nome: "Conflito", texto: "Um desafio físico, mental ou social." },
    interludio: { nome: "Interlúdio", texto: "Pausa curta: descansar, comprar, se preparar." },
    hiato: { nome: "Hiato", texto: "Pausa longa entre missões." },
  };
  /* Dano emocional por rodada (p. 74). Na 3ª do ambiente abominável o
     arquivo traz um "10" sem o desenho do dado: lido como 1d10. */
  function lin(valores) { return valores.map(function (v, i) { return { de: i + 1, ate: i === 4 ? 0 : i + 1, pd: v }; }).filter(function (x) { return x.pd; }); }
  var SOBRECARGA_AMBIENTES = {
    normal: { nome: "Normal", exemplo: "escritório, laboratório", linhas: lin(["", "", "", "1", "1d4"]) },
    desagradavel: { nome: "Desagradável", exemplo: "beco, açougue", linhas: lin(["", "", "1", "1d4", "1d6"]) },
    perturbador: { nome: "Perturbador", exemplo: "esgoto, necrotério", linhas: lin(["", "1", "1d4", "1d6", "2d4"]) },
    abominavel: { nome: "Abominável", exemplo: "massacre, Membrana frágil", linhas: lin(["1d4", "1d6", "1d10", "2d4", "2d8"]) },
  };
  /* Objetos (p. 69). `dt` null: em alcance curto, acerta sempre. */
  var OBJETOS = [
    { id: "minusculo", nome: "Minúsculo", exemplo: "celular, corda, livro", dt: 10, rd: 0, pv: 2 },
    { id: "minusculoR", nome: "Minúsculo resistente", exemplo: "estatueta, revólver", dt: 10, rd: 5, pv: 5 },
    { id: "pequeno", nome: "Pequeno", exemplo: "cadeira, caixote", dt: 10, rd: 0, pv: 10 },
    { id: "pequenoR", nome: "Pequeno resistente", exemplo: "cofre de hotel, espada", dt: 10, rd: 5, pv: 10 },
    { id: "medio", nome: "Médio", exemplo: "porta de madeira", dt: 7, rd: 5, pv: 20 },
    { id: "medioR", nome: "Médio resistente", exemplo: "porta de ferro, moto", dt: 7, rd: 10, pv: 20 },
    { id: "grande", nome: "Grande", exemplo: "portão de madeira", dt: 7, rd: 5, pv: 50 },
    { id: "grandeR", nome: "Grande resistente", exemplo: "portão de ferro, carro", dt: 7, rd: 10, pv: 50 },
    { id: "enorme", nome: "Enorme", exemplo: "casebre", dt: null, rd: 5, pv: 100 },
    { id: "enormeR", nome: "Enorme resistente", exemplo: "van", dt: null, rd: 10, pv: 100 },
    { id: "colossal", nome: "Colossal", exemplo: "celeiro", dt: null, rd: 5, pv: 200 },
    { id: "colossalR", nome: "Colossal resistente", exemplo: "ônibus", dt: null, rd: 10, pv: 200 },
  ];
  /* Situações de ataque (pp. 53, 68 e 69): passo ou DT. */
  var SITUACOES_ATAQUE = {
    vantagem: { nome: "Vantagem tática", passos: 1 },
    ocultacaoLeve: { nome: "Alvo em ocultação leve", passos: -1 },
    ocultacaoTotal: { nome: "Alvo em ocultação total", passos: -2 },
    coberturaLeve: { nome: "Alvo com cobertura leve", dt: 3 },
    coberturaTotal: { nome: "Alvo com cobertura total", impede: true },
  };
  /* Terrenos da perseguição (p. 80). */
  var TERRENOS = [
    { dt: 7, nome: "Propício", exemplo: "pista de atletismo" }, { dt: 10, nome: "Comum", exemplo: "rua, campo aberto" },
    { dt: 13, nome: "Adverso", exemplo: "rua esburacada, mata" }, { dt: 16, nome: "Muito adverso", exemplo: "ruínas, montanha" },
  ];
  /* Hack técnico (p. 79): quantos dados a segurança pede. */
  var SEGURANCA = { baixa: { nome: "Baixa", dados: 4, exemplo: "computador doméstico" }, media: { nome: "Média", dados: 5, exemplo: "rede pequena" }, alta: { nome: "Alta", dados: 6, exemplo: "rede corporativa grande" }, muitoAlta: { nome: "Muito alta", dados: 7, exemplo: "inteligência ou alto comando" } };
  /* Quem procura no esconderijo (p. 72), a partir da Percepção (P) do
     algoz: `passos` sobem o dado e `n` é quantos rola. */
  var ALGOZ = {
    1: { tipo: "numeros", texto: "O Mestre diz dois números; saem os dados de esconderijo com eles." },
    2: { tipo: "sopro", texto: "O algoz chega muito perto de um personagem: ficar parado custa 2d6 PD; sair do lugar deixa só um dado (com um só, é encontrado)." },
    3: { tipo: "todos", passos: 2, n: 1, texto: "Procura todos: Percepção +2 passos." },
    4: { tipo: "todos", passos: 1, n: 2, texto: "Procura todos: Percepção +1 passo e um dado a mais." },
    5: { tipo: "todos", passos: 0, n: 3, texto: "Procura todos: Percepção com dois dados a mais." },
    6: { tipo: "todos", passos: 1, n: 1, texto: "Procura todos: Percepção +1 passo." },
    7: { tipo: "todos", passos: 0, n: 2, texto: "Procura todos: Percepção com um dado a mais." },
    8: { tipo: "um", porMaior: { 12: { passos: 3, n: 1 }, 10: { passos: 2, n: 2 }, 0: { passos: 1, n: 3 } }, texto: "Procura um personagem a fundo, conforme o maior dado de esconderijo dele." },
    9: { tipo: "um", porMaior: { 12: { passos: 2, n: 1 }, 10: { passos: 1, n: 2 }, 0: { passos: 0, n: 3 } }, texto: "Procura um personagem, conforme o maior dado de esconderijo dele." },
    10: { tipo: "nada", texto: "Ninguém é procurado nesta rodada." },
  };

  /* ---------------------------------------------------------------
     COMPÊNDIO — sinais gerais de cada elemento nas ferramentas. É o que
     o livro de campo diz a quem consulta; o que cada ponto da cena
     mostra continua com o Mestre.
     --------------------------------------------------------------- */
  var COMPENDIO = {
    sangue: { nome: "Sangue", sinais: { termometro: "Mais quente que o ambiente.", po: "Ondas e contornos irregulares; fica úmido e avermelhado.", uv: "Sem reação.", infravermelho: "Fluxos quentes, vultos em movimento violento.", emf: "Sem reação.", radio: "Sem reação.", laboratorio: "Resíduo que devora a si mesmo, parece se mover; avermelhado.", camera: "Sem reação." } },
    morte: { nome: "Morte", sinais: { termometro: "Mais frio que o ambiente.", po: "Ondas e espirais escuras ou acinzentadas.", uv: "O resíduo se afasta da luz.", infravermelho: "Silhuetas frias repetindo o mesmo gesto.", emf: "Um dos padrões do elemento.", radio: "Vozes fora do tempo, com eco.", laboratorio: "Escuro, sem lógica, velho demais.", camera: "Vultos cinzentos, imagem sem cor, ruído." } },
    conhecimento: { nome: "Conhecimento", sinais: { termometro: "Igual ao ambiente.", po: "Linhas e formas geométricas; escrita escondida e sigilos.", uv: "Revela marcas invisíveis.", infravermelho: "Silhuetas imóveis.", emf: "Um dos padrões do elemento.", radio: "Ecos de palavras e segredos sussurrados.", laboratorio: "Sem reação.", camera: "Objetos que somem ou surgem, letras, números, sombras longas." } },
    energia: { nome: "Energia", sinais: { termometro: "Muito quente ou muito frio, variando.", po: "Sem reação.", uv: "A própria luz falha ou muda.", infravermelho: "Leituras caóticas e contraditórias.", emf: "Um dos padrões do elemento.", radio: "Ruído, liga e desliga, frequências insuportáveis.", laboratorio: "Só um laboratório completo identifica.", camera: "Imagem danificada, vultos coloridos, luz sem origem." } },
    medo: { nome: "Medo", sinais: { termometro: "Qualquer leitura.", po: "Qualquer reação.", uv: "Qualquer reação.", infravermelho: "Qualquer leitura.", emf: "Qualquer padrão.", radio: "Qualquer coisa.", laboratorio: "Qualquer resultado.", camera: "Qualquer imagem." } },
  };
  var RELATORIO = [
    { id: "comportamento", nome: "Comportamento" }, { id: "taticas", nome: "Táticas" }, { id: "vulnerabilidades", nome: "Vulnerabilidades" },
    { id: "elementos", nome: "Elementos identificados" }, { id: "pistas", nome: "Pistas" }, { id: "anotacoes", nome: "Anotações" },
  ];

  /* ---------------------------------------------------------------
     HABILIDADES DAS FICHAS PRONTAS (nível 6) que não vêm da vocação
     --------------------------------------------------------------- */
  function hab(id, d) { d.fonte = "gammaExtras"; C.HABILIDADES[id] = d; }
  hab("obcecado_detalhes", { nome: "Obcecado por Detalhes", ficha: "Antônio",
    texto: "+1 em testes para examinar; Inspecionar sobe um passo (já anotado na ficha).", motor: { tipo: "bonusExaminar", valor: 1 } });
  hab("sexto_sentido", { nome: "Sexto Sentido", ficha: "Val",
    texto: "Uma vez por cena, gaste 3 PD e teste Intuição (DT 10): passando, o Mestre dá uma dica do perigo ou você ganha um d10 para usar até o fim da cena.", motor: { tipo: "sextoSentido", pd: 3, dt: 10, faces: 10, limite: "cena" } });
  hab("socorrista", { nome: "Socorrista", ficha: "Val",
    texto: "Uma ação e 2 PD: teste de Medicina (DT 10) num aliado em alcance curto; passando, cura PV iguais à RA. Uma vez por cena em cada alvo, que fica sem agir na rodada.", motor: { tipo: "curaPorTeste", pd: 2, dt: 10, pericia: "medicina", limite: "porAlvoCena", perdeAcao: true } });

  /* ---------------------------------------------------------------
     AS CINCO FICHAS PRONTAS (nível 6)
     Homônimas das do Alpha: a origem aparece no nome da escolha. PV e
     PD são os impressos; a natureza é lida deles (nível 6 da tabela da
     p. 110 bate exatamente em todas).
     --------------------------------------------------------------- */
  var ORDEM_G = { fisico: ["acrobacia", "atletismo", "crime", "furtividade", "luta", "pontaria", "vigor"], mente: ["pesquisar", "maquinas", "medicina", "ocultismo", "percepcao", "sobrevivencia", "tecnologia"], emocao: ["persuasao", "disciplina", "enganacao", "intimidar", "intuicao"] };
  function per(f, m, e, aptidoes) {
    var l = [];
    function junta(g, v) { ORDEM_G[g].forEach(function (k, i) { l.push({ chave: k, especializacao: "", dado: v[i] }); }); }
    junta("fisico", f); junta("mente", m); junta("emocao", e);
    chaves(aptidoes || {}).forEach(function (a) { l.push({ chave: "aptidao", especializacao: a, dado: aptidoes[a] }); });
    return l;
  }
  var ROTULO_GRAU = ["Neutro", "Respeito", "Amizade", "Grande afeição"];
  function rels(o) { return chaves(o).map(function (n) { return { nome: n, rotulo: ROTULO_GRAU[o[n]], descricao: "", grau: o[n] }; }); }
  function pronta(d) {
    return Object.assign({ perfilRegras: "gamma-contemporaneo", fonte: "gammaExtras", pagina: null, ocupacao: "", nivel: 6, itens: [], riqueza: 0, proficiencias: ["historica", "tatica"], progressao: "gamma" }, d);
  }
  var PRESETS_GAMMA = [
    pronta({ id: "raven_gamma", nome: "Raven", perfil: "executor", vocacao: { id: "focado", escolhas: { atributo: "fisico" } }, natureza: "equilibrada",
      atributos: { fisico: 10, mente: 8, emocao: 6 }, pv: 28, pd: 24, pericias: per([4, 8, 4, 4, 6, 10, 10], [4, 10, 4, 4, 8, 8, 4], [4, 6, 4, 6, 4], { "Tática": 10 }),
      habilidades: [{ id: "impeto" }, { id: "voc_focado", param: { atributo: "fisico" } }, { id: "estoico" }, { id: "para_bellum" }],
      relacoes: rels({ Heitor: 3, "Antônio": 2, Val: 1, Amanda: 0 }), idade: 29, resumo: "Ex-militar e piloto; encara o perigo de frente.", imagem: "raven" }),
    pronta({ id: "heitor_gamma", nome: "Heitor", perfil: "executor", vocacao: { id: "marcial", escolhas: { proficiencia: "tatica" } }, natureza: "fisica",
      atributos: { fisico: 10, mente: 6, emocao: 8 }, pv: 34, pd: 20, pericias: per([4, 10, 4, 4, 10, 8, 8], [6, 4, 4, 4, 10, 4, 4], [4, 6, 4, 6, 4], { "Tática": 8 }),
      habilidades: [{ id: "impeto", param: C.HABILIDADES_LEGADAS.impeto_alpha5.param, texto: C.HABILIDADES_LEGADAS.impeto_alpha5.textoAtual }, { id: "voc_marcial", param: { proficiencia: "tatica" } }, { id: "incansavel" }, { id: "linha_de_tiro", param: { pd: 2, faces: 10 } }],
      relacoes: rels({ Raven: 3, Val: 2, Amanda: 1, "Antônio": 0 }), idade: 31, resumo: "Ex-policial; primeiro a entrar, último a sair.", imagem: "heitor" }),
    pronta({ id: "amanda_gamma", nome: "Amanda", perfil: "analista", vocacao: { id: "observador", escolhas: {} }, natureza: "equilibrada",
      atributos: { fisico: 8, mente: 8, emocao: 8 }, pv: 26, pd: 26, pericias: per([4, 4, 6, 4, 4, 4, 4], [10, 6, 6, 4, 10, 4, 10], [4, 6, 6, 4, 8], { Burocracia: 8, Exatas: 8 }),
      habilidades: [{ id: "avaliacao" }, { id: "voc_observador" }, { id: "foco_mental", param: { pd: 4, faces: 8 } }, { id: "olhar_infalivel" }],
      relacoes: rels({ Val: 3, "Antônio": 2, Heitor: 1, Raven: 0 }), idade: 25, resumo: "Perita criminal cética e minuciosa.", imagem: "amanda" }),
    pronta({ id: "antonio_gamma", nome: "Antônio", perfil: "analista", vocacao: { id: "mentor", escolhas: {} }, natureza: "equilibrada",
      atributos: { fisico: 6, mente: 12, emocao: 6 }, pv: 24, pd: 24, pericias: per([4, 4, 8, 6, 4, 6, 4], [8, 4, 4, 10, 8, 4, 6], [4, 10, 8, 4, 8], { Burocracia: 8, Humanas: 10 }),
      habilidades: [{ id: "avaliacao" }, { id: "voc_mentor" }, { id: "amor_descoberta" }, { id: "obcecado_detalhes" }],
      relacoes: rels({ Raven: 3, Amanda: 2, Val: 1, Heitor: 0 }), idade: 60, resumo: "Pesquisador veterano do paranormal.", imagem: "antonio" }),
    pronta({ id: "val_gamma", nome: "Val", perfil: "vigilante", vocacao: { id: "curandeiro", escolhas: {} }, natureza: "emocional",
      atributos: { fisico: 6, mente: 10, emocao: 8 }, pv: 18, pd: 32, pericias: per([4, 4, 4, 4, 4, 10, 4], [6, 4, 10, 8, 6, 4, 10], [8, 10, 6, 4, 8], { Exatas: 10 }),
      habilidades: [{ id: "prontidao" }, { id: "voc_curandeiro" }, { id: "sexto_sentido" }, { id: "socorrista" }],
      relacoes: rels({ Amanda: 3, Heitor: 2, "Antônio": 1, Raven: 0 }), idade: 28, resumo: "Estudante de medicina que cuida de todo mundo.", imagem: "val" }),
  ];
  PRESETS_GAMMA.slice().reverse().forEach(function (p) { C.PRESETS.unshift(p); });
  /* Os modelos de antes continuam disponíveis, como históricos. */
  function presetHistorico(p) { return !!p && p.perfilRegras !== "gamma-contemporaneo"; }

  /* ---------------------------------------------------------------
     VOCAÇÃO HOMEBREW (chave hbo2v-…) e ocupação com os números da
     criação rápida. O efeito é sempre um dos do catálogo.
     --------------------------------------------------------------- */
  var PADRAO_V = /^hbo2v-[a-z0-9-]{3,30}$/;
  function ehVocacaoHomebrew(k) { return PADRAO_V.test(String(k || "")); }
  function registrarVocacao(def) {
    if (!def || !ehVocacaoHomebrew(def.id)) return null;
    var i = VOCACOES.map(function (v) { return v.id; }).indexOf(def.id);
    if (i >= 0) VOCACOES[i] = def; else VOCACOES.push(def);
    return def;
  }

  Object.assign(C, {
    ORDEM_PATAMARES: ORDEM_PATAMARES, patamarDoNivel: patamarDoNivel, indiceDoPatamar: indiceDoPatamar,
    NATUREZAS: NATUREZAS, ORDEM_NATUREZAS: ORDEM_NATUREZAS, NIVEIS: NIVEIS, NIVEL_MAXIMO: NIVEL_MAXIMO, PASSOS_TREINO: PASSOS_TREINO, passosDaMente: passosDaMente, LACUNA: LACUNA,
    PERICIAS_GAMMA: PERICIAS_GAMMA, PERICIAS_HISTORICAS: PERICIAS_HISTORICAS, USOS_DE_PERICIA: USOS_DE_PERICIA,
    DIFICULDADES: DIFICULDADES, DT_COMUM: DT_COMUM, ESTENDIDO: ESTENDIDO, LIMITES: LIMITES,
    VOCACOES: VOCACOES, vocacao: vocacao, OCUPACOES_GAMMA: OCUPACOES_GAMMA, ocupacoesGamma: ocupacoesGamma, CONCEITOS: CONCEITOS,
    INFINITO: INFINITO, PRECOS: PRECOS, RIQUEZAS: RIQUEZAS, RIQUEZA_INICIAL: RIQUEZA_INICIAL,
    TREINOS: TREINOS, PROPRIEDADES: PROPRIEDADES, TIPOS_DANO: TIPOS_DANO, MUNICOES: MUNICOES,
    ARSENAL: ARSENAL, GRUPOS_ARSENAL: GRUPOS_ARSENAL, equipamento: equipamento, itemDoCatalogo: itemDoCatalogo,
    CONDICOES: CONDICOES, CONFUSAO: CONFUSAO, TIPOS_CENA: TIPOS_CENA, SOBRECARGA_AMBIENTES: SOBRECARGA_AMBIENTES, OBJETOS: OBJETOS, SITUACOES_ATAQUE: SITUACOES_ATAQUE,
    TERRENOS: TERRENOS, SEGURANCA: SEGURANCA, ALGOZ: ALGOZ, COMPENDIO: COMPENDIO, RELATORIO: RELATORIO,
    presetHistorico: presetHistorico, resumoDoItem: resumoDoItem, ehVocacaoHomebrew: ehVocacaoHomebrew, registrarVocacao: registrarVocacao,
  });
})(typeof window !== "undefined" ? window : globalThis);
