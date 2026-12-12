/* =====================================================================
   R.A.M.A. — Ordem Paranormal I · regras da mesa sobre valores calculados
   ---------------------------------------------------------------------
   O que a mesa decide sobre um número que as regras CALCULAM (PE máximo,
   Defesa, uma perícia, a DT dos rituais, o ataque de uma arma…): somar,
   multiplicar ou trocar a conta por uma fórmula própria. Vale para a
   campanha inteira (o mestre decide) e para uma ficha (quem edita a
   ficha decide), e as duas se combinam pela modalidade da ficha.

   O QUE FICA GUARDADO
   ---------------------------------------------------------------------
   Só a configuração — nunca um resultado. O número continua nascendo do
   zero a cada conta (js/ordem/regras.js), e a operação entra no ponto
   dela, sobre o total que chega ali. Recalcular nunca reaplica nada: não
   existe valor ajustado guardado para ser ajustado de novo.

     operação     { id, alvo, operacao, valor | fator | formula,
                    arredondar, motivo, ativo }
                  somar        valor inteiro, com sinal
                  multiplicar  fator (aceita 1,5 e 0,5)
                  formula      texto; substitui o que chegou até ali
     ficha        ordem.ajustes   (os ajustes antigos são "somar": sem o
                                   campo `operacao`, como sempre foram)
                  ordem.heranca   { alvo: { modo, antes } }
     campanha     dadosJson.regrasOrdem { operacoes, historico }

   MODALIDADE (por alvo, na ficha)
   ---------------------------------------------------------------------
     herdar        só as da campanha (as da ficha ficam guardadas)
     complementar  as da campanha e depois as da ficha (ou antes, com
                   `antes: true`)
     substituir    só as da ficha
   Sem escolha gravada: complementar se a ficha tem operação ativa para
   o alvo; herdar se não tem.

   FÓRMULAS
   ---------------------------------------------------------------------
   Dados interpretados aqui, nunca JavaScript: números, + − * / e
   parênteses, piso() teto() arred() abs() min() max() — o vocabulário das
   fórmulas de js/dados.js, sem dados (uma fórmula de valor não rola) — e
   referências entre chaves:

     @{original}    o cálculo das regras para este alvo, antes de qualquer
                    operação da mesa
     @{anterior}    o resultado da operação anterior (o original, na
                    primeira)
     @{agi} …       atributos (agi, for, int, pre, vig), já efetivos
     @{nex} …       progressão: nex, nivel, estagio, passos, prestigio
     @{defesa} …    o valor EFETIVO de outro alvo (com as regras dele)

   Citar o próprio alvo pelo nome é recusado: o resultado dele ainda não
   existe. Use @{original} ou @{anterior}. Ciclos entre alvos aparecem
   como erro na conta e a operação não é aplicada.

   Este arquivo é copiado em backend/Ordem.gs (entre os marcadores
   ">>> js/ordem/mesa-regras.js" e "<<<"): o servidor normaliza e valida
   as regras da campanha com a MESMA regra. Só cálculo: nada de tela.
   ===================================================================== */

(function (global) {
  "use strict";

  var OPERACOES = { somar: "Somar ou subtrair", multiplicar: "Multiplicar", formula: "Fórmula própria" };
  var ARREDONDAMENTOS = { baixo: "para baixo", cima: "para cima", proximo: "para o mais próximo" };
  var MODOS = {
    herdar: "Herdar da campanha",
    complementar: "Complementar a campanha",
    substituir: "Substituir pela desta ficha",
  };
  var MAX_OPERACOES = 300;
  var MAX_FORMULA = 200;
  var MAX_NOS = 120;
  var MAX_MOTIVO = 120;
  var MAX_HISTORICO = 60;
  var LIMITE_SOMA = 9999;
  var LIMITE_FATOR = 100;
  /* Ids de ajustes antigos e importados ficam como vieram (só texto). */
  function idValido(v) { return typeof v === "string" && v.length > 0 && v.length <= 80 && !/[\u0000-\u001F\u007F]/.test(v); }

  /* =================================================================
     OS ALVOS
     -----------------------------------------------------------------
     `escopo: "ficha"` — só existe numa ficha (o id de um item ou de um
     ritual dela); a campanha não o alcança. `casas`: as casas decimais
     do valor (deslocamento em metros). `minimo`/`maximo`: o limite que a
     regra do alvo impõe depois das operações.
     ================================================================= */

  var GRUPOS = [
    { chave: "recursos", rotulo: "Recursos máximos" },
    { chave: "defesas", rotulo: "Defesa, Bloqueio e Esquiva" },
    { chave: "movimento", rotulo: "Deslocamento e carga" },
    { chave: "limites", rotulo: "Limites de gasto e de itens" },
    { chave: "pericias", rotulo: "Perícias" },
    { chave: "ataques", rotulo: "Ataques" },
    { chave: "dts", rotulo: "DTs" },
    { chave: "resistencias", rotulo: "Resistências" },
    { chave: "itens", rotulo: "Itens e rituais desta ficha" },
  ];

  var ALVOS = [
    { id: "pv", grupo: "recursos", rotulo: "Pontos de vida (máximo)", minimo: 0 },
    { id: "pe", grupo: "recursos", rotulo: "Pontos de esforço (máximo)", minimo: 0 },
    { id: "san", grupo: "recursos", rotulo: "Sanidade (máximo)", minimo: 0 },
    { id: "pd", grupo: "recursos", rotulo: "Pontos de determinação (máximo)", minimo: 0 },
    { id: "defesa", grupo: "defesas", rotulo: "Defesa" },
    { id: "bloqueio", grupo: "defesas", rotulo: "Bloqueio (RD)", minimo: 0 },
    { id: "esquiva", grupo: "defesas", rotulo: "Esquiva" },
    { id: "deslocamento", grupo: "movimento", rotulo: "Deslocamento (metros)", minimo: 0, casas: 1 },
    { id: "capacidade", grupo: "movimento", rotulo: "Capacidade de carga (espaços)", minimo: 0 },
    { id: "cargaMaxima", grupo: "movimento", rotulo: "Carga máxima (espaços)", minimo: 0 },
    { id: "limitePe", grupo: "limites", rotulo: "Limite de PE (ou PD) por turno", minimo: 1 },
    { id: "categoria:I", grupo: "limites", rotulo: "Itens de categoria I permitidos", minimo: 0 },
    { id: "categoria:II", grupo: "limites", rotulo: "Itens de categoria II permitidos", minimo: 0 },
    { id: "categoria:III", grupo: "limites", rotulo: "Itens de categoria III permitidos", minimo: 0 },
    { id: "categoria:IV", grupo: "limites", rotulo: "Itens de categoria IV permitidos", minimo: 0 },
    { id: "pericias", grupo: "pericias", rotulo: "Todas as perícias (valor)", citavel: false },
    { id: "armas:ataque", grupo: "ataques", rotulo: "Ataque de todas as armas", citavel: false },
    { id: "armas:dano", grupo: "ataques", rotulo: "Dano fixo de todas as armas", citavel: false },
    { id: "armas:margem", grupo: "ataques", rotulo: "Margem de ameaça de todas as armas", minimo: 1, maximo: 20, citavel: false },
    { id: "armas:multiplicador", grupo: "ataques", rotulo: "Multiplicador de crítico de todas as armas", minimo: 1, maximo: 10, citavel: false },
    { id: "rituais:dt", grupo: "dts", rotulo: "DT de resistência dos rituais" },
    { id: "habilidades:dt", grupo: "dts", rotulo: "DT das habilidades (10 + nível + atributo)", citavel: false },
    { id: "resistencia:testes", grupo: "resistencias", rotulo: "Bônus em testes de resistência" },
    { id: "resistencia:paranormal", grupo: "resistencias", rotulo: "Bônus em testes contra o paranormal" },
  ];

  /* Os de padrão: perícia, resistência a um tipo de dano, item e ritual. */
  var CAMPOS_DE_ITEM = {
    ataque: { rotulo: "ataque", grupo: "itens" },
    dano: { rotulo: "dano fixo", grupo: "itens" },
    margem: { rotulo: "margem de ameaça", grupo: "itens", minimo: 1, maximo: 20 },
    multiplicador: { rotulo: "multiplicador de crítico", grupo: "itens", minimo: 1, maximo: 10 },
    defesa: { rotulo: "Defesa da proteção", grupo: "itens" },
    espacos: { rotulo: "espaços por unidade", grupo: "itens", minimo: 0, casas: 2 },
  };

  var PADRAO_PERICIA = /^pericia:([a-z]{2,40})$/;
  var PADRAO_RD = /^rd:([a-z]{2,40})$/;
  var PADRAO_ITEM = /^item:([A-Za-z0-9_.-]{1,80}):(ataque|dano|margem|multiplicador|defesa|espacos)$/;
  var PADRAO_RITUAL = /^ritual:([A-Za-z0-9_.-]{1,80}):dt$/;

  var POR_ID = {};
  ALVOS.forEach(function (a) { POR_ID[a.id] = a; });

  /* A definição de um alvo, com as dos padrões montadas na hora.
     `nomes(tipo, chave)` dá o nome bonito (a perícia, o item) quando quem
     chama sabe; sem ela, fica a chave. */
  function alvo(id, nomes) {
    var s = String(id || "");
    if (POR_ID[s]) return POR_ID[s];
    var n = typeof nomes === "function" ? nomes : function () { return ""; };
    var m = PADRAO_PERICIA.exec(s);
    if (m) return { id: s, grupo: "pericias", rotulo: "Perícia: " + (n("pericia", m[1]) || m[1]), pericia: m[1] };
    m = PADRAO_RD.exec(s);
    if (m) return { id: s, grupo: "resistencias", rotulo: "Resistência a " + (n("rd", m[1]) || m[1]), minimo: 0, rd: m[1] };
    m = PADRAO_ITEM.exec(s);
    if (m) {
      var c = CAMPOS_DE_ITEM[m[2]];
      return { id: s, grupo: c.grupo, rotulo: (n("item", m[1]) || "Item") + " — " + c.rotulo, minimo: c.minimo, maximo: c.maximo, casas: c.casas, escopo: "ficha", item: m[1], campo: m[2] };
    }
    m = PADRAO_RITUAL.exec(s);
    if (m) return { id: s, grupo: "itens", rotulo: (n("ritual", m[1]) || "Ritual") + " — DT", escopo: "ficha", ritual: m[1], citavel: false };
    return null;
  }

  function alvoValido(id, escopo) {
    var a = alvo(id);
    if (!a) return false;
    return escopo === "campanha" ? a.escopo !== "ficha" : true;
  }

  /* As referências fixas das fórmulas (além dos alvos). */
  var REFERENCIAS = [
    { id: "original", rotulo: "Cálculo original deste alvo", grupo: "conta" },
    { id: "anterior", rotulo: "Resultado da operação anterior", grupo: "conta" },
    { id: "agi", rotulo: "Agilidade", grupo: "atributos" },
    { id: "for", rotulo: "Força", grupo: "atributos" },
    { id: "int", rotulo: "Intelecto", grupo: "atributos" },
    { id: "pre", rotulo: "Presença", grupo: "atributos" },
    { id: "vig", rotulo: "Vigor", grupo: "atributos" },
    { id: "nex", rotulo: "NEX (%)", grupo: "progressao" },
    { id: "nivel", rotulo: "Nível de experiência", grupo: "progressao" },
    { id: "estagio", rotulo: "Estágio (Sobrevivente)", grupo: "progressao" },
    { id: "passos", rotulo: "Degrau de progressão (nível de exposição)", grupo: "progressao" },
    { id: "prestigio", rotulo: "Pontos de prestígio", grupo: "progressao" },
  ];
  var REF_FIXA = {};
  REFERENCIAS.forEach(function (r) { REF_FIXA[r.id] = r; });

  /* =================================================================
     FÓRMULAS — leitura e conta, sem eval
     ================================================================= */

  var FUNCOES = {
    piso: { fn: Math.floor, min: 1, max: 1 }, floor: { fn: Math.floor, min: 1, max: 1 },
    teto: { fn: Math.ceil, min: 1, max: 1 }, ceil: { fn: Math.ceil, min: 1, max: 1 },
    arred: { fn: function (v) { return Math.round(v); }, min: 1, max: 1 },
    arredondar: { fn: function (v) { return Math.round(v); }, min: 1, max: 1 },
    round: { fn: function (v) { return Math.round(v); }, min: 1, max: 1 },
    abs: { fn: Math.abs, min: 1, max: 1 },
    min: { fn: Math.min, min: 1, max: 12 },
    max: { fn: Math.max, min: 1, max: 12 },
  };

  function falha(mensagem) { return { ok: false, erro: mensagem }; }

  function tokens(s) {
    var lista = [], i = 0;
    while (i < s.length) {
      var c = s.charAt(i);
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        var m = /^(\d+(\.\d+)?|\.\d+)/.exec(s.slice(i));
        if (!m) return falha("Número mal escrito perto de “" + s.slice(i, i + 6) + "”.");
        lista.push({ t: "num", v: parseFloat(m[0]) });
        i += m[0].length;
        continue;
      }
      if (c === "@") {
        var nome;
        if (s.charAt(i + 1) === "{") {
          var fim = s.indexOf("}", i + 2);
          if (fim < 0) return falha("Falta fechar a chave de @{…}.");
          nome = s.slice(i + 2, fim).trim();
          i = fim + 1;
        } else {
          var j = i + 1;
          while (j < s.length && /[A-Za-z0-9_:.-]/.test(s.charAt(j))) j++;
          nome = s.slice(i + 1, j);
          i = j;
        }
        if (!nome) return falha("Depois de @ vem o nome do valor, entre chaves: @{defesa}.");
        lista.push({ t: "ref", v: nome });
        continue;
      }
      if (/[A-Za-zÀ-ÿ_]/.test(c)) {
        var k = i;
        while (k < s.length && /[A-Za-zÀ-ÿ_]/.test(s.charAt(k))) k++;
        var palavra = s.slice(i, k).toLowerCase();
        if (palavra === "d") return falha("Uma fórmula de valor não rola dados. Escreva números e referências (@{…}).");
        lista.push({ t: "id", v: palavra });
        i = k;
        continue;
      }
      var op = { "−": "-", "×": "*", "÷": "/", ";": "," }[c] || c;
      if ("+-*/(),".indexOf(op) >= 0) { lista.push({ t: op }); i++; continue; }
      return falha("“" + c + "” não faz parte de uma fórmula.");
    }
    return { ok: true, lista: lista };
  }

  /* { ok, arvore, referencias } ou { ok: false, erro }. */
  function lerFormula(texto) {
    var s = String(texto === undefined || texto === null ? "" : texto).trim();
    if (!s) return falha("A fórmula está vazia.");
    if (s.length > MAX_FORMULA) return falha("A fórmula passa de " + MAX_FORMULA + " caracteres.");
    var tk = tokens(s);
    if (!tk.ok) return tk;
    var t = tk.lista, p = 0, nos = 0, erro = "", refs = [];
    var dentroDeFuncao = 0;

    function no(x) { nos++; if (nos > MAX_NOS && !erro) erro = "A fórmula é grande demais."; return x; }
    function ve(tipo) { return t[p] && t[p].t === tipo; }
    function come(tipo) { if (ve(tipo)) { p++; return true; } return false; }

    function soma() {
      var a = produto();
      while (!erro && (ve("+") || ve("-"))) { var op = t[p++].t; a = no({ k: "op", op: op, a: a, b: produto() }); }
      return a;
    }
    function produto() {
      var a = unario();
      while (!erro && (ve("*") || ve("/"))) { var op = t[p++].t; a = no({ k: "op", op: op, a: a, b: unario() }); }
      return a;
    }
    function unario() {
      if (come("-")) return no({ k: "neg", a: unario() });
      if (come("+")) return unario();
      return primario();
    }
    function primario() {
      if (erro) return null;
      var x = t[p];
      if (!x) { erro = "A fórmula terminou no meio de uma conta."; return null; }
      if (x.t === "num") { p++; return no({ k: "num", v: x.v }); }
      if (x.t === "ref") { p++; if (refs.indexOf(x.v) < 0) refs.push(x.v); return no({ k: "ref", nome: x.v }); }
      if (x.t === "(") {
        p++;
        var dentro = soma();
        if (!erro && !come(")")) erro = "Falta fechar um parêntese.";
        return dentro;
      }
      if (x.t === "id") {
        p++;
        var fn = FUNCOES[x.v];
        if (!fn) { erro = "“" + x.v + "” não é uma função conhecida (piso, teto, arred, abs, min, max). Valores entram com @{…}."; return null; }
        if (!come("(")) { erro = x.v + " precisa de parênteses: " + x.v + "(…)."; return null; }
        dentroDeFuncao++;
        var args = [];
        if (!ve(")")) {
          args.push(soma());
          while (!erro && come(",")) args.push(soma());
        }
        dentroDeFuncao--;
        if (!erro && !come(")")) erro = "Falta fechar o parêntese de " + x.v + "(…).";
        if (!erro && (args.length < fn.min || args.length > fn.max)) {
          erro = x.v + "() recebe " + (fn.min === fn.max ? fn.min + " valor" : "de " + fn.min + " a " + fn.max + " valores") + ".";
        }
        return no({ k: "fn", nome: x.v, args: args });
      }
      if (x.t === ",") { erro = dentroDeFuncao ? "Vírgula fora do lugar." : "Vírgula fora de uma função: para decimais, use ponto (1.5)."; return null; }
      erro = "“" + (x.v !== undefined ? x.v : x.t) + "” está fora do lugar.";
      return null;
    }

    var arvore = soma();
    if (!erro && p < t.length) {
      var resto = t[p];
      erro = resto.t === "," ? "Vírgula fora de uma função: para decimais, use ponto (1.5)." : "“" + (resto.v !== undefined ? resto.v : resto.t) + "” está fora do lugar.";
    }
    if (erro) return falha(erro);
    return { ok: true, arvore: arvore, referencias: refs, texto: s };
  }

  function avaliar(x, valorDe) {
    switch (x.k) {
      case "num": return x.v;
      case "ref": {
        var v = valorDe(x.nome);
        if (typeof v !== "number" || !isFinite(v)) throw new Error("@{" + x.nome + "} não tem um valor nesta ficha.");
        return v;
      }
      case "neg": return -avaliar(x.a, valorDe);
      case "fn": return FUNCOES[x.nome].fn.apply(null, x.args.map(function (a) { return avaliar(a, valorDe); }));
      case "op": {
        var a = avaliar(x.a, valorDe), b = avaliar(x.b, valorDe);
        if (x.op === "+") return a + b;
        if (x.op === "-") return a - b;
        if (x.op === "*") return a * b;
        if (b === 0) throw new Error("Divisão por zero na fórmula.");
        return a / b;
      }
    }
    throw new Error("Fórmula inválida.");
  }

  /* Uma referência que a fórmula PODE citar, sem olhar ficha nenhuma:
     as fixas e os alvos (no escopo pedido), menos o próprio alvo. */
  function problemaDaReferencia(ref, alvoDaOperacao, escopo) {
    if (REF_FIXA[ref]) return "";
    if (ref === alvoDaOperacao) return "@{" + ref + "} é o próprio resultado deste alvo, que ainda não existe. Use @{original} (o cálculo das regras) ou @{anterior} (a etapa anterior).";
    if (!alvo(ref)) return "@{" + ref + "} não é um valor conhecido.";
    if (alvo(ref).citavel === false) return "@{" + ref + "} reúne vários valores e não tem um número só: cite um específico (uma perícia, uma arma).";
    if (escopo === "campanha" && alvo(ref).escopo === "ficha") return "@{" + ref + "} é de uma ficha só; a regra da campanha não o alcança.";
    return "";
  }

  /* =================================================================
     NORMALIZAÇÃO
     ================================================================= */

  function texto(v, n) {
    return String(v === undefined || v === null ? "" : v).replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  }
  function inteiro(v, padrao) {
    var n = typeof v === "number" ? v : parseInt(String(v === undefined || v === null ? "" : v).replace("−", "-"), 10);
    return isFinite(n) ? Math.trunc(n) : padrao;
  }
  /* "1,5", "1.5" e 1.5 valem 1,5. */
  function numero(v) {
    if (typeof v === "number") return isFinite(v) ? v : NaN;
    var s = String(v === undefined || v === null ? "" : v).trim().replace("−", "-").replace(",", ".");
    if (!/^-?(\d+(\.\d+)?|\.\d+)$/.test(s)) return NaN;
    return parseFloat(s);
  }
  function novoId() {
    var U = global.RAMAUtil;
    if (U && U.uuid) return U.uuid();
    if (typeof Utilities !== "undefined" && Utilities.getUuid) return Utilities.getUuid();
    return "op-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  /* Uma operação. Devolve null se não há o que guardar. `escopo`:
     "campanha" recusa alvo de uma ficha só; "ficha" (padrão) mantém o
     `manual: true` dos ajustes antigos. A forma de um ajuste antigo
     (somar, sem campos novos) sai exatamente como entrou. */
  function normalizarOperacao(b, escopo) {
    if (!b || typeof b !== "object" || Array.isArray(b)) return null;
    var idAlvo = String(b.alvo || "").slice(0, 120);
    if (!idAlvo) return null;
    /* Os ajustes antigos com alvo fora do catálogo (importados) continuam
       guardados na ficha: só a campanha exige alvo conhecido. */
    if (escopo === "campanha" && !alvoValido(idAlvo, "campanha")) return null;
    var operacao = OPERACOES[b.operacao] ? b.operacao : "somar";
    var s = { id: idValido(b.id) ? b.id : novoId(), alvo: idAlvo };
    if (operacao === "somar") {
      s.valor = Math.max(-LIMITE_SOMA, Math.min(LIMITE_SOMA, inteiro(b.valor, 0)));
    } else if (operacao === "multiplicar") {
      var f = numero(b.fator);
      if (!isFinite(f)) f = 1;
      s.operacao = "multiplicar";
      s.fator = Math.round(Math.max(-LIMITE_FATOR, Math.min(LIMITE_FATOR, f)) * 10000) / 10000;
    } else {
      s.operacao = "formula";
      s.formula = String(b.formula === undefined || b.formula === null ? "" : b.formula).replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, MAX_FORMULA);
    }
    if (operacao !== "somar" && ARREDONDAMENTOS[b.arredondar] && b.arredondar !== "baixo") s.arredondar = b.arredondar;
    s.motivo = texto(b.motivo, MAX_MOTIVO);
    if (b.ativo === false) s.ativo = false;
    if (escopo !== "campanha") s.manual = true;
    return s;
  }

  function normalizarOperacoes(lista, escopo) {
    var vistos = {};
    return (Array.isArray(lista) ? lista : []).map(function (b) { return normalizarOperacao(b, escopo); })
      .filter(function (x) {
        if (!x || vistos[x.id]) return false;
        vistos[x.id] = true;
        return true;
      }).slice(0, MAX_OPERACOES);
  }

  function normalizarHeranca(b) {
    var saida = {};
    if (!b || typeof b !== "object" || Array.isArray(b)) return saida;
    Object.keys(b).slice(0, MAX_OPERACOES).forEach(function (k) {
      var v = b[k];
      if (!alvo(k) || !v || typeof v !== "object" || !MODOS[v.modo]) return;
      saida[k] = { modo: v.modo };
      if (v.antes === true && v.modo === "complementar") saida[k].antes = true;
    });
    return saida;
  }

  function normalizarHistorico(lista) {
    return (Array.isArray(lista) ? lista : []).map(function (h) {
      if (!h || typeof h !== "object") return null;
      var d = new Date(h.em);
      if (!h.em || isNaN(d.getTime())) return null;
      return {
        em: d.toISOString(), autor: texto(h.autor, 80), papel: h.papel === "mestre" ? "mestre" : "",
        mudancas: (Array.isArray(h.mudancas) ? h.mudancas : []).map(function (m) { return texto(m, 240); }).filter(Boolean).slice(0, 40),
      };
    }).filter(Boolean).slice(-MAX_HISTORICO);
  }

  /* As regras de Ordem de uma campanha, como ficam no dadosJson. */
  function normalizarRegrasDaCampanha(b) {
    var o = b && typeof b === "object" && !Array.isArray(b) ? b : {};
    var s = { operacoes: normalizarOperacoes(o.operacoes, "campanha") };
    var h = normalizarHistorico(o.historico);
    if (h.length) s.historico = h;
    return s;
  }

  /* Os problemas de uma operação que dá para ver sem ficha nenhuma: a
     fórmula que não se lê, a referência que não existe, o fator zero. */
  function problemasDaOperacao(op, escopo) {
    var lista = [];
    if (!op) return ["Operação vazia."];
    if (!alvo(op.alvo)) lista.push("O alvo “" + op.alvo + "” não é conhecido.");
    else if (escopo === "campanha" && alvo(op.alvo).escopo === "ficha") lista.push("Este alvo é de uma ficha só; a campanha não o alcança.");
    if (op.operacao === "multiplicar" && !(isFinite(op.fator))) lista.push("O fator precisa ser um número (1,5 vale).");
    if (op.operacao === "formula") {
      var f = lerFormula(op.formula);
      if (!f.ok) lista.push(f.erro);
      else f.referencias.forEach(function (r) { var pr = problemaDaReferencia(r, op.alvo, escopo); if (pr) lista.push(pr); });
    }
    return lista;
  }

  /* Ciclos que as fórmulas formam entre si, só pelas referências escritas
     (os que passam pelas contas das regras aparecem na hora da conta). */
  function ciclosDasFormulas(operacoes) {
    var arestas = {};
    (operacoes || []).forEach(function (op) {
      if (!op || op.ativo === false || op.operacao !== "formula") return;
      var f = lerFormula(op.formula);
      if (!f.ok) return;
      f.referencias.forEach(function (r) {
        /* Citar o próprio alvo já é recusado por problemaDaReferencia. */
        if (REF_FIXA[r] || !alvo(r) || r === op.alvo) return;
        (arestas[op.alvo] = arestas[op.alvo] || []).push(r);
      });
    });
    var ciclos = [], estado = {};
    function visitar(n, caminho) {
      if (estado[n] === 1) {
        var i = caminho.indexOf(n);
        ciclos.push(caminho.slice(i).concat([n]));
        return;
      }
      if (estado[n] === 2) return;
      estado[n] = 1;
      (arestas[n] || []).forEach(function (m) { visitar(m, caminho.concat([n])); });
      estado[n] = 2;
    }
    Object.keys(arestas).forEach(function (n) { visitar(n, []); });
    return ciclos;
  }

  /* =================================================================
     A SEQUÊNCIA DE UM ALVO
     ================================================================= */

  function modoDe(heranca, idAlvo, temLocal) {
    var h = heranca && heranca[idAlvo];
    if (h && MODOS[h.modo]) return { modo: h.modo, antes: !!h.antes, escolhido: true };
    return { modo: temLocal ? "complementar" : "herdar", antes: false, escolhido: false };
  }

  /* As operações que valem para um alvo, na ordem: campanha e ficha
     combinadas pela modalidade. Cada passo diz de onde veio. As inativas
     vêm junto (para a tela mostrar), marcadas. */
  function sequencia(idAlvo, campanha, locais, heranca) {
    var daCampanha = (campanha || []).filter(function (op) { return op && op.alvo === idAlvo; })
      .map(function (op) { return { op: op, origem: "campanha" }; });
    var daFicha = (locais || []).filter(function (op) { return op && op.alvo === idAlvo; })
      .map(function (op) { return { op: op, origem: "ficha" }; });
    var temLocal = daFicha.some(function (p) { return p.op.ativo !== false; });
    var m = modoDe(heranca, idAlvo, temLocal);
    var valem;
    if (m.modo === "herdar") valem = daCampanha;
    else if (m.modo === "substituir") valem = daFicha;
    else valem = m.antes ? daFicha.concat(daCampanha) : daCampanha.concat(daFicha);
    var foraDaConta = m.modo === "herdar" ? daFicha : (m.modo === "substituir" ? daCampanha : []);
    return { modo: m.modo, antes: m.antes, escolhido: m.escolhido, passos: valem, guardadas: foraDaConta };
  }

  function arredondar(v, modo, casas) {
    var f = Math.pow(10, casas || 0);
    var x = v * f;
    if (modo === "cima") x = Math.ceil(x - 1e-9);
    else if (modo === "proximo") x = Math.round(x);
    else x = Math.floor(x + 1e-9);
    return x / f;
  }

  function mensagem(e) {
    if (!e) return "Erro na operação.";
    if (typeof e === "string") return e;
    return e.message || String(e);
  }

  /* Roda os passos sobre o original.
       def      a definição do alvo (casas, mínimo, máximo)
       valorDe  (ref) → número; lança erro quando não há o valor
     Uma operação com erro não entra: o passo fica com `erro` e o valor
     segue como estava. O limite do alvo vem no fim, e diz se agiu. */
  function executar(original, passos, def, valorDe) {
    var d = def || {};
    var atual = original;
    var saida = [];
    var erros = [];
    (passos || []).forEach(function (p) {
      var op = p.op, antes = atual, depois = antes, erro = "";
      if (op.ativo === false) { saida.push({ op: op, origem: p.origem, antes: antes, depois: antes, inativa: true }); return; }
      try {
        if (op.operacao === "multiplicar") {
          if (!isFinite(op.fator)) throw new Error("O fator precisa ser um número.");
          depois = arredondar(antes * op.fator, op.arredondar, d.casas);
        } else if (op.operacao === "formula") {
          var f = lerFormula(op.formula);
          if (!f.ok) throw new Error(f.erro);
          f.referencias.forEach(function (r) { if (r === op.alvo) throw new Error(problemaDaReferencia(r, op.alvo)); });
          var bruto = avaliar(f.arvore, function (ref) {
            if (ref === "original") return original;
            if (ref === "anterior") return antes;
            return valorDe ? valorDe(ref) : undefined;
          });
          if (!isFinite(bruto)) throw new Error("O resultado da fórmula não é um número finito.");
          depois = arredondar(bruto, op.arredondar, d.casas);
        } else {
          depois = antes + (Number(op.valor) || 0);
        }
        if (!isFinite(depois)) throw new Error("O resultado não é um número finito.");
      } catch (e) {
        erro = mensagem(e);
        depois = antes;
        erros.push({ id: op.id, origem: p.origem, erro: erro });
      }
      saida.push({ op: op, origem: p.origem, antes: antes, depois: depois, erro: erro || undefined });
      atual = depois;
    });
    var limite = "";
    var resultado = atual;
    if (typeof d.minimo === "number" && resultado < d.minimo) { resultado = d.minimo; limite = "mínimo " + d.minimo; }
    if (typeof d.maximo === "number" && resultado > d.maximo) { resultado = d.maximo; limite = "máximo " + d.maximo; }
    return { original: original, passos: saida, semLimite: atual, resultado: resultado, limite: limite, erros: erros };
  }

  /* =================================================================
     TEXTOS
     ================================================================= */

  function numeroBr(v) {
    var r = Math.round(v * 10000) / 10000;
    return String(r).replace(".", ",").replace("-", "−");
  }

  function descrever(op) {
    if (!op) return "";
    if (op.operacao === "multiplicar") return "× " + numeroBr(op.fator) + (op.arredondar && op.arredondar !== "baixo" ? " (arredonda " + ARREDONDAMENTOS[op.arredondar] + ")" : "");
    if (op.operacao === "formula") return "= " + (op.formula || "(sem fórmula)") + (op.arredondar && op.arredondar !== "baixo" ? " (arredonda " + ARREDONDAMENTOS[op.arredondar] + ")" : "");
    var v = Number(op.valor) || 0;
    return (v >= 0 ? "+ " : "− ") + numeroBr(Math.abs(v));
  }

  function rotuloDaOrigem(o) { return o === "campanha" ? "da campanha" : "desta ficha"; }

  /* Uma linha por mudança, para o histórico: o que entrou, saiu, mudou
     ou trocou de lugar. Comparado pelo id. */
  function diferencas(antes, depois, nomes) {
    var a = {}, d = {}, linhas = [];
    (antes || []).forEach(function (op, i) { a[op.id] = { op: op, i: i }; });
    (depois || []).forEach(function (op, i) { d[op.id] = { op: op, i: i }; });
    function nome(op) { var x = alvo(op.alvo, nomes); return x ? x.rotulo : op.alvo; }
    function resumo(op) { return nome(op) + " " + descrever(op) + (op.motivo ? " — " + op.motivo : ""); }
    (depois || []).forEach(function (op) {
      var v = a[op.id];
      if (!v) { linhas.push("Nova: " + resumo(op) + (op.ativo === false ? " (desativada)" : "")); return; }
      var x = v.op;
      if (x.ativo !== false && op.ativo === false) linhas.push("Desativada: " + resumo(op));
      else if (x.ativo === false && op.ativo !== false) linhas.push("Reativada: " + resumo(op));
      if (descrever(x) !== descrever(op) || x.alvo !== op.alvo || (x.motivo || "") !== (op.motivo || "")) linhas.push("Alterada: " + resumo(x) + " → " + resumo(op));
    });
    (antes || []).forEach(function (op) { if (!d[op.id]) linhas.push("Removida: " + resumo(op)); });
    var ordemAntes = (antes || []).filter(function (op) { return d[op.id]; }).map(function (op) { return op.id; }).join("|");
    var ordemDepois = (depois || []).filter(function (op) { return a[op.id]; }).map(function (op) { return op.id; }).join("|");
    if (ordemAntes !== ordemDepois) linhas.push("Ordem das operações alterada.");
    return linhas;
  }

  /* As operações de uma campanha transformadas em operações da ficha,
     para uma ficha que sai da campanha levando a conta (exportação). O
     resultado é a mesma sequência, sem depender da campanha. */
  function achatar(campanha, locais, heranca, nomeDaCampanha) {
    var alvos = {};
    (campanha || []).concat(locais || []).forEach(function (op) { if (op && op.alvo) alvos[op.alvo] = true; });
    var saida = [];
    Object.keys(alvos).forEach(function (k) {
      var s = sequencia(k, campanha, locais, heranca);
      s.passos.forEach(function (p) {
        var op = JSON.parse(JSON.stringify(p.op));
        if (p.origem === "campanha") {
          op.id = novoId();
          op.manual = true;
          op.motivo = texto((op.motivo ? op.motivo + " · " : "") + "regra da campanha" + (nomeDaCampanha ? " " + nomeDaCampanha : ""), MAX_MOTIVO);
        }
        saida.push(op);
      });
      s.guardadas.forEach(function (p) { if (p.origem === "ficha") { var op = JSON.parse(JSON.stringify(p.op)); op.ativo = false; saida.push(op); } });
    });
    /* Os ajustes de alvos que nenhuma sequência viu (alvo desconhecido)
       continuam como estavam. */
    (locais || []).forEach(function (op) { if (op && !alvo(op.alvo)) saida.push(op); });
    return saida;
  }

  /* A ficha que sai da campanha levando a conta (a cópia de uma ficha
     recebida, que não leva campanha; o arquivo JSON): as operações da
     campanha viram operações da ficha (achatar), e os alvos que a
     campanha tocava passam a "substituir" — se a ficha voltar a uma
     campanha, nada é aplicado duas vezes. Muda `ordem` e o devolve. */
  function levarCampanha(ordem, campanha, nomeDaCampanha) {
    if (!ordem || typeof ordem !== "object") return ordem;
    var ativas = (campanha || []).filter(function (op) { return op && op.ativo !== false && alvo(op.alvo); });
    if (!ativas.length) return ordem;
    var heranca = normalizarHeranca(ordem.heranca);
    ordem.ajustes = achatar(campanha, normalizarOperacoes(ordem.ajustes, "ficha"), heranca, nomeDaCampanha);
    ativas.forEach(function (op) { heranca[op.alvo] = { modo: "substituir" }; });
    ordem.heranca = heranca;
    return ordem;
  }

  var API = {
    OPERACOES: OPERACOES, ARREDONDAMENTOS: ARREDONDAMENTOS, MODOS: MODOS,
    GRUPOS: GRUPOS, ALVOS: ALVOS, REFERENCIAS: REFERENCIAS, CAMPOS_DE_ITEM: CAMPOS_DE_ITEM,
    MAX_OPERACOES: MAX_OPERACOES, MAX_FORMULA: MAX_FORMULA, MAX_MOTIVO: MAX_MOTIVO,
    alvo: alvo, alvoValido: alvoValido,
    lerFormula: lerFormula, avaliar: avaliar, problemaDaReferencia: problemaDaReferencia,
    normalizarOperacao: normalizarOperacao, normalizarOperacoes: normalizarOperacoes,
    normalizarHeranca: normalizarHeranca, normalizarRegrasDaCampanha: normalizarRegrasDaCampanha,
    normalizarHistorico: normalizarHistorico,
    problemasDaOperacao: problemasDaOperacao, ciclosDasFormulas: ciclosDasFormulas,
    modoDe: modoDe, sequencia: sequencia, executar: executar, arredondar: arredondar,
    descrever: descrever, numeroBr: numeroBr, rotuloDaOrigem: rotuloDaOrigem,
    diferencas: diferencas, achatar: achatar, levarCampanha: levarCampanha, numero: numero,
  };
  global.RAMAOrdemMesa = API;
})(typeof window !== "undefined" ? window : globalThis);
