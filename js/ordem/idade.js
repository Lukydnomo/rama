/* =====================================================================
   R.A.M.A. — Ordem Paranormal · Personagens de Idade Variada
   =====================================================================
   A regra opcional do livro básico (Ordem Paranormal RPG, p. 172-174),
   uma chave em RAMAOrdemOpcionais ("idadeVariada"), a mesma na criação
   e na ficha. Este arquivo é só regra: faixas, desvantagens, o que entra
   na conta e o que fica registrado. As telas estão em
   js/ordem/telas/ficha-idade.js e na criação guiada.

   ---------------------------------------------------------------------
   O QUE FICA GRAVADO (ordem.idade — só existe quando há algo)
   ---------------------------------------------------------------------

     anos              a idade, em anos (opcional enquanto informativa)
     faixaCriacao      a faixa em que o personagem foi CRIADO com a regra
                       (ou registrada na ficha ao ligá-la / corrigir a
                       criação). É a procedência dos benefícios iniciais:
                       atributos, benefícios de origem, Vivência, NEX/nível
     perfilCriacao     o perfil naquele momento ("agente", "mundano"…):
                       quem não era agente nunca recebe benefício inicial
     desvantagens      as escolhas de "O Peso da Idade" (chaves distintas)
     beneficiosOrigem  Criança/Adolescente: { pericias: [...], poder }
     periciasNaoRecebidas  as perícias da origem que a escolha deixou de
                       fora — gravadas treinadas na ficha (como sem a
                       regra) e tratadas como destreinadas enquanto a regra
                       vale: desligar devolve, religar tira de novo
     bonusInicial      o bônus de Maduro/Idoso APLICADO no NEX (Somente
                       NEX) ou no nível (Nível + NEX): { modo, valor,
                       delta, informado }. É o único efeito "assado" no
                       valor gravado — e por isso tem estado: sincronizar
                       tira o que foi aplicado e aplica o que vale agora,
                       nunca soma duas vezes
     historico         envelhecimentos durante o jogo ({ de, para, anos,
                       degrau, em }) — é por ele que a Decrepitude só
                       recusa aumentos recebidos DEPOIS de ficar idoso

   ---------------------------------------------------------------------
   QUANDO A REGRA VALE
   ---------------------------------------------------------------------

   Ligada, com uma idade de 9 anos ou mais, num agente com progressão
   "Somente NEX" ou "Nível + NEX" (classes Homebrew de agente incluídas).
   Mundano, Sobrevivente e Evolução por Patentes: a idade é só
   informativa nesta implementação. Desligada, nada vale e nada é
   apagado.
   ===================================================================== */

(function (global) {
  "use strict";

  function C() { return global.RAMAOrdemCatalogo; }
  function OP() { return global.RAMAOrdemOpcionais; }
  function R() { return global.RAMAOrdemRegras; }

  var REGRA = "idadeVariada";
  var REF = "Ordem Paranormal RPG, p. 172-174";
  var IDADE_MINIMA = 9;
  var IDADE_MAXIMA = 150;

  /* As faixas (OPRPG p. 172-173). `atributos`: base e teto na criação;
     `beneficiosOrigem`: quantos benefícios da origem ela recebe;
     `desvantagens`: quantas de O Peso da Idade; `bonusInicial`: NEX
     (Somente NEX) e nível (Nível + NEX). Não são pacotes cumulativos. */
  var FAIXAS = [
    { chave: "crianca", nome: "Criança", de: 9, ate: 12, pagina: 172,
      atributos: { "for": { base: 0, maximo: 1 }, vig: { base: 0, maximo: 1 } },
      beneficiosOrigem: 1, desvantagens: 0, tamanho: "pequeno",
      tracos: [
        { chave: "tampinha", nome: "Tampinha", texto: "Deslocamento 6 m e tamanho Pequeno.", automacao: "calculo" },
        { chave: "pequeno", nome: "Pequeno", texto: "+5 em Furtividade e –5 em manobras de combate. Armas leves exigem uma mão, armas de uma mão exigem duas, e armas de duas mãos não podem ser usadas.", automacao: "parcial" },
        { chave: "paginaEmBranco", nome: "Página em Branco", texto: "Recebe só um benefício da origem: uma das perícias ou o poder.", automacao: "calculo" },
        { chave: "sorteDePrincipiante", nome: "Sorte de Principiante", texto: "+2 em Defesa e +5 em testes de resistência.", automacao: "calculo" },
        { chave: "atributosCrianca", nome: "Atributos", texto: "Força e Vigor começam em 0 e podem ser aumentados até 1 na criação.", automacao: "calculo" },
      ] },
    { chave: "adolescente", nome: "Adolescente", de: 13, ate: 16, pagina: 172,
      atributos: { "for": { base: 0, maximo: 2 } },
      beneficiosOrigem: 2, desvantagens: 0,
      tracos: [
        { chave: "anosDeFormacao", nome: "Anos de Formação", texto: "Recebe só dois benefícios da origem: as duas perícias, ou uma perícia e o poder.", automacao: "calculo" },
        { chave: "impetoJuvenil", nome: "Ímpeto Juvenil", texto: "+5 PE.", automacao: "calculo" },
        { chave: "atributosAdolescente", nome: "Atributos", texto: "Força começa em 0 e pode ser aumentada até 2 na criação.", automacao: "calculo" },
      ] },
    { chave: "jovem", nome: "Jovem", de: 17, ate: 24, pagina: 173, desvantagens: 0,
      tracos: [{ chave: "criacaoNormal", nome: "Criação normal", texto: "Sem modificadores de idade.", automacao: "informacao" }] },
    { chave: "adulto", nome: "Adulto", de: 25, ate: 44, pagina: 173, desvantagens: 1, vivencia: true,
      tracos: [
        { chave: "vivencia", nome: "Vivência", texto: "Um poder de classe adicional, respeitando os requisitos.", automacao: "calculo" },
        { chave: "pesoAdulto", nome: "O Peso da Idade", texto: "Uma desvantagem de idade.", automacao: "calculo" },
      ] },
    { chave: "maduro", nome: "Maduro", de: 45, ate: 64, pagina: 173, desvantagens: 2, bonusInicial: { nex: 5, nivel: 1 },
      tracos: [
        { chave: "experienteMaduro", nome: "Começa adiantado", texto: "NEX inicial +5% (com Nível + NEX: +1 nível de experiência, sem exposição).", automacao: "calculo" },
        { chave: "pesoMaduro", nome: "O Peso da Idade", texto: "Duas desvantagens de idade.", automacao: "calculo" },
      ] },
    { chave: "idoso", nome: "Idoso", de: 65, ate: IDADE_MAXIMA, pagina: 173, desvantagens: 3, bonusInicial: { nex: 10, nivel: 2 }, decrepitude: true,
      tracos: [
        { chave: "experienteIdoso", nome: "Começa adiantado", texto: "NEX inicial +10% (com Nível + NEX: +2 níveis de experiência, sem exposição).", automacao: "calculo" },
        { chave: "pesoIdoso", nome: "O Peso da Idade", texto: "Três desvantagens de idade.", automacao: "calculo" },
        { chave: "decrepitude", nome: "Decrepitude", texto: "Ao receber Aumento de Atributo, não pode escolher Agilidade, Força ou Vigor. Valores existentes e outras fontes não mudam.", automacao: "calculo" },
      ] },
  ];
  var POR_FAIXA = {};
  FAIXAS.forEach(function (f, i) { f.indice = i; POR_FAIXA[f.chave] = f; });

  /* O Peso da Idade (OPRPG p. 173-174). `automacao`: "calculo" entra na
     conta; "parcial" entra em parte e o resto é aviso/ação assistida;
     "assistido" é ação por clique; "aviso" é lembrete na hora certa. */
  var DESVANTAGENS = [
    { chave: "catarata", nome: "Catarata", texto: "–5 em testes de Percepção e Pontaria.", automacao: "calculo" },
    { chave: "definhamento", nome: "Definhamento", texto: "–5 em testes de Fortitude e em manobras de combate.", automacao: "parcial" },
    { chave: "devagarJovem", nome: "“Devagar, Jovem!”", texto: "Deslocamento –3 m e não pode fazer investidas.", automacao: "parcial" },
    { chave: "distraido", nome: "Distraído", texto: "Surpreendido na primeira rodada das cenas de ação; perde o primeiro turno nas cenas de investigação.", automacao: "aviso" },
    { chave: "fragil", nome: "Frágil", texto: "–2 PV por degrau de progressão (5% de NEX, ou nível).", automacao: "calculo" },
    { chave: "gota", nome: "Gota", texto: "Sofre 1d6 de dano ao fazer um teste de Agilidade ou baseado em Agilidade, ou ao usar a esquiva.", automacao: "assistido" },
    { chave: "juntasDuras", nome: "Juntas Duras", texto: "–5 em testes de Acrobacia e Reflexos.", automacao: "calculo" },
    { chave: "melancolico", nome: "Melancólico", texto: "–1 PE por degrau de progressão (5% de NEX, ou nível).", automacao: "calculo" },
    { chave: "noMeuTempo", nome: "“No Meu Tempo”", texto: "–5 em testes de Intuição e Vontade.", automacao: "calculo" },
    { chave: "pulmaoRuim", nome: "Pulmão Ruim", texto: "Sofre 1d6 de dano ao fazer um teste de Força ou baseado em Força; testa Fortitude desde a primeira rodada prendendo a respiração; uma investida o deixa fatigado até o fim da cena.", automacao: "assistido" },
    { chave: "rabugento", nome: "Rabugento", texto: "–5 em testes de Presença e de perícias baseadas em Presença, exceto Intimidação.", automacao: "calculo" },
    { chave: "recurvado", nome: "Recurvado", texto: "Tamanho Pequeno (manobras e armas), sem o bônus de Furtividade e sem o deslocamento de Criança.", automacao: "parcial" },
    { chave: "sonoRuim", nome: "Sono Ruim", texto: "O descanso conta como uma categoria pior; se já seria ruim, não recupera PV nem PE.", automacao: "aviso" },
    { chave: "teimoso", nome: "Teimoso", texto: "Não pode fornecer nem receber bônus por ajuda.", automacao: "aviso" },
    { chave: "tosse", nome: "Tosse", texto: "Em cenas de ação e investigação, rola 1d6 no início de cada rodada: 1 = perde o turno. Em interpretação, rola 1d6 ao testar perícia baseada em Presença: 1 = –5 naquele teste.", automacao: "assistido" },
  ];
  var POR_DESVANTAGEM = {};
  DESVANTAGENS.forEach(function (d) { POR_DESVANTAGEM[d.chave] = d; });

  var FISICOS = ["agi", "for", "vig"];

  /* ---------------------------------------------------------------- */

  function inteiro(v, padrao) {
    var n = parseInt(v, 10);
    return Number.isFinite(n) ? n : padrao;
  }
  function copia(x) { return JSON.parse(JSON.stringify(x)); }

  function faixa(chave) { return POR_FAIXA[chave] || null; }
  function desvantagem(chave) { return POR_DESVANTAGEM[chave] || null; }

  /* A faixa de uma idade, ou null (sem idade, ou abaixo de 9 anos: o livro
     não traz efeito para menores de 9 e nenhum é inventado aqui). */
  function faixaDe(anos) {
    var n = inteiro(anos, null);
    if (n === null || n < IDADE_MINIMA) return null;
    for (var i = 0; i < FAIXAS.length; i++) if (n >= FAIXAS[i].de && n <= FAIXAS[i].ate) return FAIXAS[i];
    return n > IDADE_MAXIMA ? null : null;
  }

  function anosValidos(v) {
    if (v === "" || v === null || v === undefined) return null;
    var n = inteiro(v, null);
    if (n === null) return null;
    return Math.max(0, Math.min(IDADE_MAXIMA, n));
  }

  /* =================================================================
     NORMALIZAR — o que veio da planilha. Ficha sem idade: null (o campo
     nem existe, e ela continua mecanicamente igual).
     ================================================================= */

  function normalizar(bruto) {
    if (!bruto || typeof bruto !== "object") return null;
    var b = bruto;
    var s = {};
    var anos = anosValidos(b.anos);
    if (anos !== null) s.anos = anos;
    if (POR_FAIXA[b.faixaCriacao]) s.faixaCriacao = b.faixaCriacao;
    if (typeof b.perfilCriacao === "string" && /^[a-z]{3,20}$/.test(b.perfilCriacao)) s.perfilCriacao = b.perfilCriacao;
    var dv = (Array.isArray(b.desvantagens) ? b.desvantagens : []).filter(function (k, i, l) { return !!POR_DESVANTAGEM[k] && l.indexOf(k) === i; }).slice(0, DESVANTAGENS.length);
    if (dv.length) s.desvantagens = dv;
    if (b.beneficiosOrigem && typeof b.beneficiosOrigem === "object") {
      var per = (Array.isArray(b.beneficiosOrigem.pericias) ? b.beneficiosOrigem.pericias : [])
        .filter(function (k, i, l) { return typeof k === "string" && (!C() || !!C().pericia(k)) && l.indexOf(k) === i; }).slice(0, 4);
      s.beneficiosOrigem = { pericias: per, poder: b.beneficiosOrigem.poder === true };
    }
    /* O que a mesa combinou além (ou aquém) do previsto pela faixa. */
    if (b.mesa && typeof b.mesa === "object") {
      var ms = {};
      if (b.mesa.beneficios === true) ms.beneficios = true;
      var md = b.mesa.desvantagens;
      if (md && typeof md === "object" && md.valor >= 0 && md.previsto >= 0) ms.desvantagens = { valor: Math.min(DESVANTAGENS.length, Math.floor(md.valor)), previsto: Math.floor(md.previsto) };
      if (Object.keys(ms).length) s.mesa = ms;
    }
    var nr = (Array.isArray(b.periciasNaoRecebidas) ? b.periciasNaoRecebidas : [])
      .filter(function (k, i, l) { return typeof k === "string" && (!C() || !!C().pericia(k)) && l.indexOf(k) === i; }).slice(0, 6);
    if (nr.length) s.periciasNaoRecebidas = nr;
    var bi = b.bonusInicial;
    if (bi && typeof bi === "object" && (bi.modo === "nex" || bi.modo === "nivel")) {
      s.bonusInicial = {
        modo: bi.modo,
        valor: Math.max(0, Math.min(20, inteiro(bi.valor, 0))),
        delta: Math.max(0, Math.min(20, inteiro(bi.delta, 0))),
        informado: Math.max(0, Math.min(99, inteiro(bi.informado, 0))),
      };
    }
    var hist = (Array.isArray(b.historico) ? b.historico : []).filter(function (h) { return h && typeof h === "object" && POR_FAIXA[h.para]; })
      .slice(-20).map(function (h) {
        return { de: POR_FAIXA[h.de] ? h.de : "", para: h.para, anos: anosValidos(h.anos), degrau: Math.max(0, Math.min(20, inteiro(h.degrau, 0))), em: String(h.em || "").slice(0, 40) };
      });
    if (hist.length) s.historico = hist;
    if (b.registradaNaFicha === true) s.registradaNaFicha = true;
    return Object.keys(s).length ? s : null;
  }

  /* =================================================================
     ESCOPO E ATIVAÇÃO
     ================================================================= */

  function ligada(ordem) { return !!(OP() && OP().ligada(ordem, REGRA)); }

  function perfilDe(ordem) {
    if (!ordem || !ordem.classe || !C() || !C().classe(ordem.classe)) return "agente";
    return C().perfilDaClasse ? C().perfilDaClasse(ordem.classe) : "agente";
  }

  /* { mecanico, modo: "nex" | "nivel", motivo } — por que a idade é só
     informativa, quando é. */
  function escopo(ordem) {
    var perfil = perfilDe(ordem);
    if (perfil !== "agente") {
      return { mecanico: false, modo: "", motivo: (perfil === "sobrevivente" ? "Sobrevivente" : "Mundano") + ": a idade é só informativa nesta implementação — nenhum modificador de idade é aplicado." };
    }
    if (R() && R().porPatente && R().porPatente(ordem)) {
      return { mecanico: false, modo: "", motivo: "Evolução por Patentes: a idade é só informativa nesta implementação — nenhum modificador de idade é aplicado." };
    }
    var nivel = !!(R() && R().separaNivelENex && R().separaNivelENex(ordem));
    return { mecanico: true, modo: nivel ? "nivel" : "nex", motivo: "" };
  }

  function dados(ordem) { return (ordem && ordem.idade && typeof ordem.idade === "object") ? ordem.idade : {}; }

  function faixaAtual(ordem) { return faixaDe(dados(ordem).anos); }

  /* A faixa da criação que vale para os benefícios iniciais: só a de um
     agente (o perfil registrado na criação). */
  function faixaDaCriacao(ordem) {
    var d = dados(ordem);
    var f = POR_FAIXA[d.faixaCriacao] || null;
    if (!f) return null;
    if (d.perfilCriacao && d.perfilCriacao !== "agente") return null;
    return f;
  }

  /* A regra está mexendo na conta agora? */
  function ativa(ordem) {
    return ligada(ordem) && escopo(ordem).mecanico && !!faixaAtual(ordem);
  }
  /* Os benefícios iniciais valem agora? (regra ligada, escopo, faixa da
     criação registrada). */
  function ativaNaCriacao(ordem) {
    return ligada(ordem) && escopo(ordem).mecanico && !!faixaDaCriacao(ordem);
  }

  /* =================================================================
     DESVANTAGENS — O PESO DA IDADE
     -----------------------------------------------------------------
     Quantas valem: as da faixa ATUAL (Adulto 1, Maduro 2, Idoso 3) —
     o que dá exatamente "uma nova por faixa alcançada" ao envelhecer.
     As escolhidas além disso (uma correção que rejuvenesceu a ficha)
     ficam guardadas, sem efeito, e a tela avisa.
     ================================================================= */

  function quantasDesvantagens(ordem) {
    var f = faixaAtual(ordem);
    return f ? (f.desvantagens || 0) : 0;
  }

  /* Quantas valem: as da faixa, ou o número que a mesa combinou para ELA
     (mudar de faixa volta ao previsto). */
  function desvantagensCombinadas(ordem) {
    var n = quantasDesvantagens(ordem);
    var m = (dados(ordem).mesa || {}).desvantagens;
    return m && m.previsto === n ? m.valor : n;
  }
  function desvantagensValendo(ordem) {
    if (!ativa(ordem)) return [];
    return (dados(ordem).desvantagens || []).slice(0, desvantagensCombinadas(ordem));
  }
  function temDesvantagem(ordem, chave) { return desvantagensValendo(ordem).indexOf(chave) >= 0; }

  /* =================================================================
     BENEFÍCIOS DE ORIGEM — Página em Branco e Anos de Formação
     ================================================================= */

  /* As perícias que a origem dá (as fixas e as escolhidas), na ficha. */
  function periciasDaOrigem(ordem, escolhidas) {
    var org = C() ? C().origem(ordem && ordem.origem) : null;
    if (!org) return [];
    var gravadas = Array.isArray(ordem.periciasDaOrigem) && ordem.periciasDaOrigem.length ? ordem.periciasDaOrigem : null;
    if (gravadas && !escolhidas) return gravadas.slice();
    return (org.pericias || []).concat(org.periciasAEscolher ? (escolhidas || []) : []).filter(function (k, i, l) { return !!k && l.indexOf(k) === i; });
  }

  /* Quantos benefícios a faixa da criação recebe (0 = todos, sem regra). */
  function limiteDeBeneficios(ordem) {
    if (!ativaNaCriacao(ordem)) return 0;
    return faixaDaCriacao(ordem).beneficiosOrigem || 0;
  }

  /* Confere uma escolha de benefícios contra a origem: { ok, motivo }. */
  function conferirBeneficios(limite, periciasDisponiveis, b) {
    if (!limite) return { ok: true, motivo: "" };
    var esc = b || { pericias: [], poder: false };
    var per = (esc.pericias || []).filter(function (k) { return periciasDisponiveis.indexOf(k) >= 0; });
    var itens = per.length + (esc.poder ? 1 : 0);
    var possiveis = periciasDisponiveis.length + 1;
    var alvo = Math.min(limite, possiveis);
    if (itens < alvo) return { ok: false, motivo: "Escolha " + alvo + " benefício" + (alvo > 1 ? "s" : "") + " da origem (" + (limite === 1 ? "uma das perícias ou o poder" : "as duas perícias, ou uma perícia e o poder") + ")." };
    if (itens > alvo) return { ok: false, motivo: "Só " + alvo + " benefício" + (alvo > 1 ? "s" : "") + " da origem: desmarque " + (itens - alvo) + "." };
    return { ok: true, motivo: "" };
  }

  /* O poder da origem vale? Sem a regra (ou fora de Criança e
     Adolescente), sempre; com ela, só se foi escolhido como benefício —
     e, sem escolha registrada, fica esperando a decisão. */
  function recebePoderDeOrigem(ordem) {
    if (!limiteDeBeneficios(ordem)) return true;
    var b = dados(ordem).beneficiosOrigem;
    return !!(b && b.poder === true);
  }

  /* O grau-base de uma perícia com a regra: as da origem que a escolha
     deixou de fora contam como destreinadas (enquanto a regra vale). */
  function grauBase(ordem, chave, grau) {
    if (grau !== "treinado" || !limiteDeBeneficios(ordem)) return grau;
    var nr = dados(ordem).periciasNaoRecebidas || [];
    return nr.indexOf(chave) >= 0 ? "destreinado" : grau;
  }
  function periciaNaoRecebida(ordem, chave) {
    return !!limiteDeBeneficios(ordem) && (dados(ordem).periciasNaoRecebidas || []).indexOf(chave) >= 0;
  }

  /* =================================================================
     ATRIBUTOS NA CRIAÇÃO
     ================================================================= */

  /* A base e o teto de cada atributo na distribuição inicial, pela faixa
     (null = sem mudança). Os zeros obrigatórios são a BASE: não contam
     como redução voluntária e não rendem ponto. */
  function geracaoDosAtributos(faixaChave, geracao) {
    var f = POR_FAIXA[faixaChave];
    var saida = {};
    (C() ? C().ATRIBUTOS : []).forEach(function (a) {
      var esp = f && f.atributos && f.atributos[a.chave];
      saida[a.chave] = {
        base: esp ? esp.base : geracao.inicial,
        maximo: esp ? esp.maximo : geracao.maximoInicial,
        daIdade: !!esp,
      };
    });
    return saida;
  }

  /* =================================================================
     BÔNUS INICIAL — Maduro (+5% / +1 nível) e Idoso (+10% / +2 níveis)
     ================================================================= */

  function bonusDesejado(ordem) {
    if (!ativaNaCriacao(ordem)) return null;
    var f = faixaDaCriacao(ordem);
    if (!f.bonusInicial) return null;
    var e = escopo(ordem);
    return e.modo === "nivel" ? { modo: "nivel", valor: f.bonusInicial.nivel } : { modo: "nex", valor: f.bonusInicial.nex };
  }

  function nexDoAgente(v) {
    var n = inteiro(v, 5);
    return Math.max(0, Math.min(99, n));
  }

  function aplicarDelta(ordem, modo, valor) {
    if (modo === "nivel") {
      var antes = Math.max(1, Math.min(20, inteiro(ordem.nivel, 1)));
      var depois = Math.min(20, antes + valor);
      ordem.nivel = depois;
      return { informado: antes, delta: depois - antes };
    }
    var a = nexDoAgente(ordem.nex);
    var d = Math.min(99, a + valor);
    ordem.nex = d;
    return { informado: a, delta: d - a };
  }
  function reverterDelta(ordem, aplicado) {
    if (!aplicado || !aplicado.delta) return;
    if (aplicado.modo === "nivel") ordem.nivel = Math.max(1, inteiro(ordem.nivel, 1) - aplicado.delta);
    else ordem.nex = Math.max(0, nexDoAgente(ordem.nex) - aplicado.delta);
  }

  /* Deixa o NEX/nível gravado com exatamente o bônus que vale agora.
     Idempotente: chamar de novo não muda nada. Devolve o que mudou. */
  function sincronizarBonus(ordem) {
    if (!ordem) return { mudou: false };
    var d = ordem.idade && typeof ordem.idade === "object" ? ordem.idade : null;
    var atual = d && d.bonusInicial ? d.bonusInicial : null;
    var quer = bonusDesejado(ordem);
    if (!atual && !quer) return { mudou: false };
    if (atual && quer && atual.modo === quer.modo && atual.valor === quer.valor) return { mudou: false };
    var antes = { nex: ordem.nex, nivel: ordem.nivel };
    if (atual) reverterDelta(ordem, atual);
    if (!ordem.idade || typeof ordem.idade !== "object") ordem.idade = {};
    if (quer) {
      var ap = aplicarDelta(ordem, quer.modo, quer.valor);
      ordem.idade.bonusInicial = { modo: quer.modo, valor: quer.valor, delta: ap.delta, informado: ap.informado };
    } else {
      delete ordem.idade.bonusInicial;
    }
    return { mudou: true, antes: antes, depois: { nex: ordem.nex, nivel: ordem.nivel }, texto: textoDaMudancaDeBonus(antes, ordem, atual, quer) };
  }

  function textoDaMudancaDeBonus(antes, ordem, atual, quer) {
    var partes = [];
    if (antes.nex !== ordem.nex) partes.push("NEX " + antes.nex + "% → " + ordem.nex + "%");
    if (antes.nivel !== ordem.nivel) partes.push("nível " + antes.nivel + " → " + ordem.nivel);
    if (!partes.length) return "";
    var f = faixaDaCriacao(ordem);
    return "Idade: " + partes.join(", ") + (quer ? " (bônus inicial de " + (f ? f.nome : "idade") + ")." : " (o bônus inicial de idade deixou de valer; volta ao religar a regra).");
  }

  /* Liga/desliga uma regra opcional sem deixar o bônus de idade somar
     duas vezes: tira o aplicado, deixa a regra fazer as conversões dela
     (NEX & Experiência converte NEX em nível) e aplica o que vale depois.
     `fazer` devolve o resultado de OP.definir. */
  function alternarRegra(ordem, chave, ligar, fazer) {
    var d = ordem.idade && typeof ordem.idade === "object" ? ordem.idade : null;
    var atual = d && d.bonusInicial ? copia(d.bonusInicial) : null;
    var nexAntes = ordem.nex, nivelAntes = ordem.nivel;
    if (atual) { reverterDelta(ordem, atual); delete d.bonusInicial; }
    var r = fazer();
    if (!r || !r.ok) {
      /* Nada mudou: devolve exatamente o que estava. */
      ordem.nex = nexAntes; ordem.nivel = nivelAntes;
      if (atual) d.bonusInicial = atual;
      return r;
    }
    var avisos = [];
    if (chave === REGRA && ligar) {
      var reg = registrarCriacaoNaFicha(ordem);
      if (reg) avisos.push(reg);
    }
    var nexBase = ordem.nex, nivelBase = ordem.nivel;
    var s = sincronizarBonus(ordem);
    var mudouNex = nexAntes !== ordem.nex, mudouNivel = nivelAntes !== ordem.nivel;
    if (s.mudou || atual) {
      var f = faixaDaCriacao(ordem);
      var partes = [];
      if (mudouNex) partes.push("NEX " + nexAntes + "% → " + ordem.nex + "%");
      if (mudouNivel) partes.push("nível " + nivelAntes + " → " + ordem.nivel);
      if (partes.length && (s.mudou || (atual && (nexBase !== ordem.nex || nivelBase !== ordem.nivel)))) {
        var vale = !!(ordem.idade && ordem.idade.bonusInicial);
        avisos.push("Idade: " + partes.join(", ") + (vale ? " — bônus inicial de " + (f ? f.nome : "idade") + " aplicado uma vez." : " — o bônus inicial de idade deixou de valer (volta ao religar)."));
      }
    }
    if (avisos.length) r.aviso = [r.aviso].concat(avisos).filter(Boolean).join(" ");
    return r;
  }

  /* Ligar numa ficha pronta, sem procedência: a idade atual vira a da
     criação (a ficha passa a ser tratada como criada com a regra) — a
     tela simula as consequências antes. */
  function registrarCriacaoNaFicha(ordem) {
    if (!ordem.idade || typeof ordem.idade !== "object") ordem.idade = {};
    var d = ordem.idade;
    if (d.faixaCriacao) return "";
    var f = faixaDe(d.anos);
    if (!f) return "Informe a idade (9 anos ou mais) para a regra valer: sem ela, nada muda.";
    d.faixaCriacao = f.chave;
    d.perfilCriacao = perfilDe(ordem);
    d.registradaNaFicha = true;
    return "Faixa da criação registrada: " + f.nome + " (" + d.anos + " anos).";
  }

  /* =================================================================
     ENVELHECER × CORRIGIR A CRIAÇÃO
     ================================================================= */

  /* Envelhecer em jogo: só a idade e o histórico mudam. Nenhum bônus
     inicial é refeito; a nova desvantagem aparece como pendência. */
  function envelhecer(ordem, anos) {
    var novo = anosValidos(anos);
    if (!ordem.idade || typeof ordem.idade !== "object") ordem.idade = {};
    var d = ordem.idade;
    var de = faixaDe(d.anos), para = faixaDe(novo);
    d.anos = novo;
    if (de && para && para.indice > de.indice) {
      var t = R() ? R().trilho(ordem) : { passos: 0 };
      if (!Array.isArray(d.historico)) d.historico = [];
      d.historico.push({ de: de.chave, para: para.chave, anos: novo, degrau: t.passos || 0, em: new Date().toISOString() });
      d.historico = d.historico.slice(-20);
    }
    if (novo === null) delete d.anos;
    return { de: de, para: para };
  }

  /* Corrigir a criação: a faixa da criação acompanha a idade nova e o
     bônus inicial é ressincronizado (uma vez). Atributos NÃO são
     redistribuídos: a tela avisa o que ficou fora dos limites. */
  function corrigirCriacao(ordem, anos) {
    var novo = anosValidos(anos);
    if (!ordem.idade || typeof ordem.idade !== "object") ordem.idade = {};
    var d = ordem.idade;
    d.anos = novo;
    var f = faixaDe(novo);
    if (f) { d.faixaCriacao = f.chave; if (!d.perfilCriacao) d.perfilCriacao = perfilDe(ordem); }
    else delete d.faixaCriacao;
    if (novo === null) delete d.anos;
    /* A escolha de benefícios de outra faixa não serve mais. */
    if (!f || !f.beneficiosOrigem) { delete d.beneficiosOrigem; delete d.periciasNaoRecebidas; }
    return sincronizarBonus(ordem);
  }

  /* =================================================================
     DECREPITUDE
     ================================================================= */

  /* O degrau a partir do qual o personagem é idoso (0 = desde a criação),
     ou Infinity. */
  function idosoDesde(ordem) {
    var fa = faixaAtual(ordem);
    if (!fa || !fa.decrepitude) return Infinity;
    var fc = faixaDaCriacao(ordem);
    if (fc && fc.decrepitude) return 0;
    var hist = (dados(ordem).historico || []).filter(function (h) { return POR_FAIXA[h.para] && POR_FAIXA[h.para].decrepitude; });
    if (hist.length) return hist[0].degrau;
    /* Idoso sem procedência (idade editada sem dizer se foi correção):
       vale para as próximas escolhas. */
    var t = R() ? R().trilho(ordem) : { passos: 0 };
    return t.passos || 0;
  }

  /* A restrição para uma vaga de Aumento de Atributo (só as da classe:
     d<degrau>.atributo), ou null. */
  function restricaoDeAtributo(ordem, vaga) {
    if (!ativa(ordem) || !vaga || !/^d\d+\.atributo$/.test(String(vaga.id || ""))) return null;
    var desde = idosoDesde(ordem);
    if (!(vaga.degrau > desde) && !(desde === 0)) return null;
    return { atributos: FISICOS.slice(), motivo: "Decrepitude (Idoso, Ordem Paranormal RPG, p. 173): ao receber Aumento de Atributo, não pode escolher Agilidade, Força ou Vigor." };
  }

  /* =================================================================
     VAGAS DE DECISÃO (para o motor de progressão)
     ================================================================= */

  /* Especificações { id, tipo, extra } que progressao.js transforma em
     vagas. "i.vivencia" é uma vaga de poder de classe como as outras
     (mesma escolha, requisitos e repetição), separada das vagas normais. */
  function vagas(ordem, t) {
    var lista = [];
    if (!ativaNaCriacao(ordem) && !ativa(ordem)) return lista;
    var fc = faixaDaCriacao(ordem);
    if (ativaNaCriacao(ordem) && fc && fc.vivencia && C() && C().classe(ordem.classe)) {
      lista.push({ id: "i.vivencia", tipo: "poderClasse", extra: {
        degrau: 1, ordem: 100 + 21, rotuloEtapa: "Idade · " + fc.nome,
        rotulo: "Vivência (idade adulta)",
        explicacao: "Vivência (Adulto, Ordem Paranormal RPG, p. 173): um poder de classe adicional, além das vagas normais, respeitando os requisitos.",
        idade: "vivencia",
      } });
    }
    if (ativaNaCriacao(ordem) && fc && fc.beneficiosOrigem && C() && C().origem(ordem.origem)) {
      lista.push({ id: "i.beneficiosOrigem", tipo: "idade", extra: {
        degrau: 1, ordem: 100 + 0.5, rotuloEtapa: "Idade · " + fc.nome,
        rotulo: fc.chave === "crianca" ? "Página em Branco (benefício da origem)" : "Anos de Formação (benefícios da origem)",
        explicacao: fc.chave === "crianca"
          ? "Criança recebe só um benefício da origem: uma das perícias ou o poder (Ordem Paranormal RPG, p. 172)."
          : "Adolescente recebe só dois benefícios da origem: as duas perícias, ou uma perícia e o poder (Ordem Paranormal RPG, p. 172).",
        verbo: "Escolher benefícios", idade: "beneficiosOrigem",
      } });
    }
    var n = ativa(ordem) ? quantasDesvantagens(ordem) : 0;
    if (n > 0) {
      var fa = faixaAtual(ordem);
      lista.push({ id: "i.desvantagens", tipo: "idade", extra: {
        degrau: 1, ordem: 100 + 0.6, rotuloEtapa: "Idade · " + fa.nome,
        rotulo: "O Peso da Idade (" + n + " desvantage" + (n > 1 ? "ns" : "m") + ")",
        explicacao: fa.nome + ": escolha " + n + " desvantage" + (n > 1 ? "ns" : "m") + " de idade, distintas (Ordem Paranormal RPG, p. 173-174).",
        verbo: "Escolher desvantagens", idade: "desvantagens",
      } });
    }
    return lista;
  }

  /* A situação de uma vaga de idade: { completa, faltam, motivos }. */
  function situacaoDaVaga(ordem, v) {
    var d = dados(ordem);
    if (v.idade === "desvantagens") {
      var n = desvantagensCombinadas(ordem);
      var tem = (d.desvantagens || []).length;
      if (tem < n) return { completa: false, faltam: ["Desvantagens de idade: " + tem + " de " + n], motivos: [] };
      if (tem > n) return { completa: true, faltam: [], motivos: [] };
      return { completa: true };
    }
    if (v.idade === "beneficiosOrigem") {
      if (!d.beneficiosOrigem) return { completa: false, faltam: ["Benefícios da origem"], motivos: [] };
      var c = conferirBeneficios(limiteDeBeneficios(ordem), periciasDaOrigem(ordem), d.beneficiosOrigem);
      return c.ok || (d.mesa && d.mesa.beneficios) ? { completa: true } : { completa: false, invalida: true, faltam: [], motivos: [c.motivo] };
    }
    return { completa: true };
  }

  /* O que está fora do previsto pela faixa, porque a mesa aceitou. */
  function excecoes(ordem) {
    var saida = [];
    var d = dados(ordem), m = d.mesa || {};
    var lim = limiteDeBeneficios(ordem);
    if (lim && m.beneficios && d.beneficiosOrigem) {
      var disp = periciasDaOrigem(ordem);
      if (!conferirBeneficios(lim, disp, d.beneficiosOrigem).ok) {
        var tem = d.beneficiosOrigem.pericias.filter(function (k) { return disp.indexOf(k) >= 0; }).length + (d.beneficiosOrigem.poder ? 1 : 0);
        saida.push({ codigo: "idade:beneficios", regra: faixaDaCriacao(ordem).nome + " recebe " + lim + (lim > 1 ? " benefícios" : " benefício") + " da origem.", esperado: String(lim), escolhido: String(tem), fonte: "Ordem Paranormal RPG, p. 172" });
      }
    }
    if (ativa(ordem) && desvantagensCombinadas(ordem) !== quantasDesvantagens(ordem)) {
      var n = quantasDesvantagens(ordem);
      saida.push({ codigo: "idade:desvantagens", regra: faixaAtual(ordem).nome + " tem " + n + (n === 1 ? " desvantagem" : " desvantagens") + " de idade.", esperado: String(n), escolhido: String(desvantagensCombinadas(ordem)), fonte: "Ordem Paranormal RPG, p. 173" });
    }
    return saida;
  }
  function combinarNaMesa(ordem, campo, valor) {
    var m = Object.assign({}, ordem.idade.mesa);
    if (valor) m[campo] = valor; else delete m[campo];
    if (Object.keys(m).length) ordem.idade.mesa = m; else delete ordem.idade.mesa;
  }

  /* Grava a decisão de uma vaga de idade (a janela chama). `aceita`: a mesa
     mantém a quantidade escolhida, mesmo diferente da prevista. */
  function definirDesvantagens(ordem, lista, aceita) {
    if (!ordem.idade || typeof ordem.idade !== "object") ordem.idade = {};
    var limpa = (lista || []).filter(function (k, i, l) { return !!POR_DESVANTAGEM[k] && l.indexOf(k) === i; });
    if (limpa.length) ordem.idade.desvantagens = limpa; else delete ordem.idade.desvantagens;
    var n = quantasDesvantagens(ordem);
    combinarNaMesa(ordem, "desvantagens", aceita && limpa.length !== n ? { valor: limpa.length, previsto: n } : null);
  }
  function definirBeneficiosOrigem(ordem, escolha, aceita) {
    if (!ordem.idade || typeof ordem.idade !== "object") ordem.idade = {};
    var disp = periciasDaOrigem(ordem);
    var per = (escolha.pericias || []).filter(function (k, i, l) { return disp.indexOf(k) >= 0 && l.indexOf(k) === i; });
    ordem.idade.beneficiosOrigem = { pericias: per, poder: escolha.poder === true };
    var nr = disp.filter(function (k) { return per.indexOf(k) < 0 && (escolha.alemDaOrigem || []).indexOf(k) < 0; });
    if (nr.length) ordem.idade.periciasNaoRecebidas = nr; else delete ordem.idade.periciasNaoRecebidas;
    combinarNaMesa(ordem, "beneficios", !!aceita && !conferirBeneficios(limiteDeBeneficios(ordem), disp, ordem.idade.beneficiosOrigem).ok);
  }

  /* =================================================================
     O QUE ENTRA NA CONTA (regras.js, montarModificadores)
     ================================================================= */

  function ef(fonte, detalhe, efeito) { return { fonte: fonte, detalhe: detalhe, efeito: efeito }; }

  function modificadores(ordem) {
    var lista = [];
    if (!ativa(ordem)) return lista;
    var f = faixaAtual(ordem);
    var det = "Idade: " + f.nome + " (Ordem Paranormal RPG, p. " + f.pagina + ")";
    if (f.chave === "crianca") {
      lista.push(ef("Pequeno", det, { tipo: "bonusPericia", pericias: ["furtividade"], valor: 5, idade: true }));
      lista.push(ef("Sorte de Principiante", det, { tipo: "defesa", valor: 2, idade: true }));
      lista.push(ef("Sorte de Principiante", det + " — testes de resistência", { tipo: "resistenciaTestes", valor: 5, idade: true }));
    }
    if (f.chave === "adolescente") {
      lista.push(ef("Ímpeto Juvenil", det, { tipo: "peFixo", valor: 5, idade: true }));
    }
    var detD = "O Peso da Idade (Ordem Paranormal RPG, p. 173-174)";
    desvantagensValendo(ordem).forEach(function (k) {
      var nome = POR_DESVANTAGEM[k].nome;
      if (k === "catarata") lista.push(ef(nome, detD, { tipo: "bonusPericia", pericias: ["percepcao", "pontaria"], valor: -5, soTeste: true, idade: true }));
      if (k === "definhamento") lista.push(ef(nome, detD, { tipo: "bonusPericia", pericias: ["fortitude"], valor: -5, soTeste: true, idade: true }));
      if (k === "devagarJovem") lista.push(ef(nome, detD, { tipo: "deslocamento", valor: -3, idade: true }));
      if (k === "fragil") lista.push(ef(nome, detD, { tipo: "pvPorDegrau", valor: -2, idade: true }));
      if (k === "juntasDuras") lista.push(ef(nome, detD, { tipo: "bonusPericia", pericias: ["acrobacia", "reflexos"], valor: -5, soTeste: true, idade: true }));
      if (k === "melancolico") lista.push(ef(nome, detD, { tipo: "pePorDegrau", valor: -1, idade: true }));
      if (k === "noMeuTempo") lista.push(ef(nome, detD, { tipo: "bonusPericia", pericias: ["intuicao", "vontade"], valor: -5, soTeste: true, idade: true }));
      if (k === "rabugento") lista.push(ef(nome, detD, { tipo: "modTestesDoAtributo", atributo: "pre", valor: -5, exceto: ["intimidacao"], idade: true }));
    });
    return lista;
  }

  /* Tampinha: o deslocamento-base da criança é 6 m (não 9). */
  function deslocamentoBase(ordem) {
    if (!ativa(ordem) || faixaAtual(ordem).chave !== "crianca") return null;
    return { valor: 6, fonte: "Tampinha (Criança)", detalhe: "Ordem Paranormal RPG, p. 172" };
  }

  /* Tamanho Pequeno: Criança (Pequeno) ou Recurvado. */
  function tamanhoPequeno(ordem) {
    if (!ativa(ordem)) return null;
    if (faixaAtual(ordem).chave === "crianca") return { fonte: "Pequeno (Criança)", furtividade: true };
    if (temDesvantagem(ordem, "recurvado")) return { fonte: "Recurvado", furtividade: false };
    return null;
  }

  /* As penalidades em manobras de combate (só manobras, nunca todo
     ataque): [{ fonte, valor }]. */
  function penalidadesDeManobra(ordem) {
    var l = [];
    var pq = tamanhoPequeno(ordem);
    if (pq) l.push({ fonte: pq.fonte, valor: -5 });
    if (temDesvantagem(ordem, "definhamento")) l.push({ fonte: "Definhamento", valor: -5 });
    return l;
  }

  /* Pequeno com uma arma: { ok, maos, texto } (o item nunca é apagado). */
  function restricaoDeArma(ordem, empunhadura) {
    var pq = tamanhoPequeno(ordem);
    if (!pq || !empunhadura) return null;
    if (empunhadura === "leve") return { ok: true, maos: 1, texto: pq.fonte + ": arma leve exige uma mão." };
    if (empunhadura === "umaMao") return { ok: true, maos: 2, texto: pq.fonte + ": arma de uma mão exige as duas mãos." };
    if (empunhadura === "duasMaos") return { ok: false, maos: 0, texto: pq.fonte + ": armas de duas mãos não podem ser usadas (o item continua no inventário)." };
    return null;
  }

  /* Gota (Agilidade) e Pulmão Ruim (Força): o dano assistido de um teste
     pelo atributo EFETIVAMENTE usado. [{ chave, nome, texto }] */
  function danosNoTeste(ordem, atributo) {
    var l = [];
    if (atributo === "agi" && temDesvantagem(ordem, "gota")) l.push({ chave: "gota", nome: "Gota", texto: "Gota: teste de Agilidade (ou baseado nela) — sofre 1d6 de dano." });
    if (atributo === "for" && temDesvantagem(ordem, "pulmaoRuim")) l.push({ chave: "pulmaoRuim", nome: "Pulmão Ruim", texto: "Pulmão Ruim: teste de Força (ou baseado nela) — sofre 1d6 de dano." });
    return l;
  }

  /* Rabugento num teste de atributo puro (o de perícia já está no bônus). */
  function modificadorDoAtributoPuro(ordem, atributo) {
    if (atributo === "pre" && temDesvantagem(ordem, "rabugento")) return { rotulo: "Rabugento", valor: -5 };
    return null;
  }

  /* =================================================================
     RESUMOS PARA AS TELAS
     ================================================================= */

  /* O NEX/nível inicial: informado + ajuste = final (só com bônus). */
  function resumoDoBonus(ordem) {
    var b = dados(ordem).bonusInicial;
    if (!b || !b.delta) return null;
    var f = faixaDaCriacao(ordem);
    if (b.modo === "nivel") return { modo: "nivel", texto: "Nível inicial " + b.informado + " + " + b.delta + " (" + (f ? f.nome : "idade") + ") = " + (b.informado + b.delta) + ". A exposição paranormal não muda.", informado: b.informado, delta: b.delta };
    return { modo: "nex", texto: "NEX inicial " + b.informado + "% + " + b.delta + "% (" + (f ? f.nome : "idade") + ") = " + (b.informado + b.delta) + "%.", informado: b.informado, delta: b.delta };
  }

  /* O que ligar ou desligar faria NESTA ficha (simulação). */
  function consequencias(ordem, ligar) {
    var linhas = [];
    var copiaO = copia(ordem || {});
    if (!copiaO.opcionais) copiaO.opcionais = {};
    var d = dados(ordem);
    var e = escopo(ordem);
    if (ligar) {
      var f = faixaDe(d.anos);
      if (!f) return ["Informe a idade (9 anos ou mais) no cartão desta regra: sem ela, ligar não muda nada."];
      if (!e.mecanico) return [e.motivo];
      copiaO.opcionais[REGRA] = true;
      var res = alternarRegra(copiaO, REGRA, true, function () { return { ok: true }; });
      var fc = faixaDaCriacao(copiaO);
      linhas.push("Faixa: " + f.nome + " (" + d.anos + " anos)" + (fc && fc.chave !== f.chave ? "; faixa da criação: " + fc.nome : "") + ".");
      if (res && res.aviso) linhas.push(res.aviso.replace(/^Faixa da criação registrada: [^.]*\.\s*/, ""));
      if (fc && fc.beneficiosOrigem && !d.beneficiosOrigem) linhas.push("O poder da origem fica suspenso até escolher os benefícios da origem (pendência).");
      if (fc && fc.vivencia) linhas.push("Vivência: uma vaga de poder de classe a mais (pendência).");
      var n = f.desvantagens || 0;
      if (n) linhas.push("O Peso da Idade: " + n + " desvantage" + (n > 1 ? "ns" : "m") + " a escolher (pendência).");
      if (f.chave === "crianca") linhas.push("Criança: deslocamento 6 m, +2 Defesa, +5 em testes de resistência, +5 em Furtividade.");
      if (f.chave === "adolescente") linhas.push("Adolescente: +5 PE.");
      linhas.push("Os atributos não são redistribuídos: a ficha só avisa o que ficou fora dos limites da criação.");
    } else {
      linhas.push("Desligar tira todos os efeitos de idade. A idade, a faixa da criação e as escolhas ficam guardadas e voltam ao religar, sem conceder nada duas vezes.");
      var b = d.bonusInicial;
      if (b && b.delta) linhas.push(b.modo === "nivel" ? "O nível volta " + b.delta + " (bônus inicial de idade)." : "O NEX volta " + b.delta + "% (bônus inicial de idade).");
    }
    return linhas;
  }

  /* Avisos de uma ficha pronta (nunca mudam nada sozinhos). */
  function avisos(ordem) {
    var l = [];
    var d = dados(ordem);
    if (!ligada(ordem)) return l;
    if (!faixaDe(d.anos)) { l.push(d.anos !== undefined && d.anos !== null ? "Idade abaixo das faixas publicadas (9 anos): nenhum efeito de idade é aplicado." : "Informe a idade para a regra valer."); return l; }
    var e = escopo(ordem);
    if (!e.mecanico) { l.push(e.motivo); return l; }
    var fc = faixaDaCriacao(ordem);
    if (fc && fc.atributos) {
      Object.keys(fc.atributos).forEach(function (k) {
        var v = ordem.atributos ? inteiro(ordem.atributos[k], 0) : 0;
        if (v > fc.atributos[k].maximo) l.push(nomeDoAtributo(k) + " " + v + " na base da ficha, acima do limite de " + fc.nome + " na criação (" + fc.atributos[k].maximo + "). A ficha não redistribui atributos: ajuste à mão se for correção da criação.");
      });
    }
    var extra = (d.desvantagens || []).length - desvantagensCombinadas(ordem);
    if (extra > 0) l.push(extra + " desvantage" + (extra > 1 ? "ns escolhidas a mais ficam" : "m escolhida a mais fica") + " guardada" + (extra > 1 ? "s" : "") + ", sem efeito (vale a quantidade da faixa atual).");
    return l;
  }

  function nomeDoAtributo(k) {
    var a = C() ? C().ATRIBUTOS.filter(function (x) { return x.chave === k; })[0] : null;
    return a ? a.nome : k;
  }

  /* Uma linha para a exportação e o resumo. */
  function resumo(ordem) {
    var d = dados(ordem);
    if (d.anos === undefined || d.anos === null) return "";
    var f = faixaDe(d.anos);
    var partes = [d.anos + " anos" + (f ? " · " + f.nome : "")];
    if (ligada(ordem)) {
      var e = escopo(ordem);
      partes.push(e.mecanico && f ? "regras de idade ligadas" : "regras de idade ligadas (só informativa)");
      var dv = desvantagensValendo(ordem).map(function (k) { return POR_DESVANTAGEM[k].nome; });
      if (dv.length) partes.push("desvantagens: " + dv.join(", "));
      var b = resumoDoBonus(ordem);
      if (b && ativaNaCriacao(ordem)) partes.push(b.texto.replace(/\.$/, ""));
      if (limiteDeBeneficios(ordem) && d.beneficiosOrigem) {
        var be = (d.beneficiosOrigem.pericias || []).map(function (k) { var p = C() && C().pericia(k); return p ? p.nome : k; });
        if (d.beneficiosOrigem.poder) be.push("poder da origem");
        partes.push("benefícios da origem: " + (be.join(", ") || "nenhum"));
      }
    } else {
      partes.push("informativa");
    }
    return partes.join(" · ");
  }

  global.RAMAOrdemIdade = {
    REGRA: REGRA, REF: REF, IDADE_MINIMA: IDADE_MINIMA, FAIXAS: FAIXAS, DESVANTAGENS: DESVANTAGENS, FISICOS: FISICOS,
    faixa: faixa, faixaDe: faixaDe, desvantagem: desvantagem, anosValidos: anosValidos, normalizar: normalizar,
    ligada: ligada, escopo: escopo, ativa: ativa, ativaNaCriacao: ativaNaCriacao, faixaAtual: faixaAtual, faixaDaCriacao: faixaDaCriacao,
    quantasDesvantagens: quantasDesvantagens, desvantagensCombinadas: desvantagensCombinadas, excecoes: excecoes, desvantagensValendo: desvantagensValendo, temDesvantagem: temDesvantagem,
    periciasDaOrigem: periciasDaOrigem, limiteDeBeneficios: limiteDeBeneficios, conferirBeneficios: conferirBeneficios,
    recebePoderDeOrigem: recebePoderDeOrigem, grauBase: grauBase, periciaNaoRecebida: periciaNaoRecebida,
    geracaoDosAtributos: geracaoDosAtributos,
    bonusDesejado: bonusDesejado, sincronizarBonus: sincronizarBonus, alternarRegra: alternarRegra, registrarCriacaoNaFicha: registrarCriacaoNaFicha,
    envelhecer: envelhecer, corrigirCriacao: corrigirCriacao,
    idosoDesde: idosoDesde, restricaoDeAtributo: restricaoDeAtributo,
    vagas: vagas, situacaoDaVaga: situacaoDaVaga, definirDesvantagens: definirDesvantagens, definirBeneficiosOrigem: definirBeneficiosOrigem,
    modificadores: modificadores, deslocamentoBase: deslocamentoBase, tamanhoPequeno: tamanhoPequeno,
    penalidadesDeManobra: penalidadesDeManobra, restricaoDeArma: restricaoDeArma, danosNoTeste: danosNoTeste,
    modificadorDoAtributoPuro: modificadorDoAtributoPuro,
    resumoDoBonus: resumoDoBonus, consequencias: consequencias, avisos: avisos, resumo: resumo,
  };
})(typeof window !== "undefined" ? window : globalThis);
