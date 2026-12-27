/* =====================================================================
   R.A.M.A. — os testes da ficha Universal
   =====================================================================
   O caminho ÚNICO entre a ficha e o dado: monta o teste de um atributo,
   de uma perícia ou de uma subperícia e só então manda o motor de dados
   (js/dados.js) rolar. A prévia, o cartão da perícia, o ataque e a
   rolagem usam a mesma composição — o que a tela mostra é o que rola.

   ---------------------------------------------------------------------
   COMPOR NÃO É ROLAR
   ---------------------------------------------------------------------

     compor(ficha, pericia)   de onde vem cada pedaço do teste. Função
                              pura: não sorteia, não grava, não muda o
                              último resultado de ninguém.
     rolarPericia / rolarAtributo
                              sorteiam, e guardam o resultado REAL do
                              atributo como o "último" dele.

   ---------------------------------------------------------------------
   A ORDEM (sempre a mesma)
   ---------------------------------------------------------------------

     1. padrões para todas as perícias   4. a própria (sub)perícia
     2. padrões vinculados               5. as regras, na mesma ordem
     3. a principal (numa subperícia)

   O que vem depois vale sobre o que veio antes. Cada componente diz se
   HERDA, SOMA ao que herdou ou SUBSTITUI — substituído não soma junto.

   ---------------------------------------------------------------------
   REGRAS EM BLOCOS
   ---------------------------------------------------------------------

   Uma regra é uma cadeia SE / SENÃO SE / SENÃO, só de dados: campos e
   comparações de listas fechadas, nunca código escrito pela pessoa. Numa
   cadeia roda UM ramo. Uma regra com condição incompleta não roda — nem
   o SENÃO dela — e a tela diz por quê. Nada aqui conhece "treinamento"
   ou "especialização": os nomes são de quem monta a ficha.

   O formato está em docs/CHARACTER_SCHEMA.md (schema 39).
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var D = global.RAMADados;

  var MAX = { regras: 30, ramos: 12, itens: 12, efeitos: 12, campos: 60, opcoes: 30, padroes: 40, descricao: 4000, grupos: 3, rolagens: 60 };

  function lista(v) { return Array.isArray(v) ? v : []; }
  function copia(v) { return JSON.parse(JSON.stringify(v)); }
  function semRepetir(v, i, l) { return l.indexOf(v) === i; }
  function idsDe(l) { return lista(l).map(function (x) { return x.id; }); }
  function porId(l, id) { return lista(l).filter(function (x) { return x && x.id === id; })[0] || null; }
  function textos(v, max) { return lista(v).filter(function (x) { return typeof x === "string" && x; }).filter(semRepetir).slice(0, max || 60); }

  /* =================================================================
     CAMPOS AUXILIARES — os nomes e os tipos são da pessoa
     ================================================================= */

  var TIPOS_DE_CAMPO = [
    { valor: "marcador", rotulo: "Marcador (ligado ou desligado)" },
    { valor: "numero", rotulo: "Número" },
    { valor: "texto", rotulo: "Texto" },
    { valor: "opcao", rotulo: "Opção de uma lista" },
  ];

  function valorDoTipo(campo, v) {
    if (campo.tipo === "marcador") return v === true;
    if (campo.tipo === "numero") return Math.max(-99999, Math.min(99999, U.inteiro(v, 0)));
    if (campo.tipo === "opcao") return porId(campo.opcoes, v) ? v : "";
    return U.aparar(v, 200);
  }

  function normalizarCampo(c) {
    if (!c || typeof c !== "object") return null;
    var nome = U.aparar(c.nome, 60);
    if (!nome) return null;
    var campo = {
      id: c.id || U.uuid(), nome: nome,
      tipo: TIPOS_DE_CAMPO.some(function (t) { return t.valor === c.tipo; }) ? c.tipo : "marcador",
      /* "pericia": um valor em cada perícia; "ficha": um valor só. */
      escopo: c.escopo === "ficha" ? "ficha" : "pericia",
    };
    if (campo.tipo === "opcao") {
      campo.opcoes = lista(c.opcoes).map(function (o) {
        var n = U.aparar(o && o.nome, 60);
        return n ? { id: o.id || U.uuid(), nome: n } : null;
      }).filter(Boolean).slice(0, MAX.opcoes);
    }
    campo.valor = valorDoTipo(campo, c.valor);
    return campo;
  }

  function camposDe(ficha) { return lista(ficha && ficha.testes && ficha.testes.campos); }
  function padroesDe(ficha) { return lista(ficha && ficha.testes && ficha.testes.padroes); }

  /* O valor de um campo no teste: o da subperícia, o da principal ou o
     inicial do campo — nesta ordem. */
  function valorDoCampo(ficha, campo, pericia) {
    if (campo.escopo === "ficha" || !pericia) return campo.valor;
    var dono = pericia;
    for (var i = 0; i < 2 && dono; i++) {
      if (dono.campos && dono.campos[campo.id] !== undefined) return valorDoTipo(campo, dono.campos[campo.id]);
      dono = principalDe(ficha, dono);
    }
    return campo.valor;
  }

  /* =================================================================
     CONDIÇÕES
     ================================================================= */

  var COMPARACOES = {
    numero: [["igual", "é igual a"], ["diferente", "é diferente de"], ["maior", "é maior que"], ["maiorIgual", "é pelo menos"], ["menor", "é menor que"], ["menorIgual", "é no máximo"]],
    texto: [["igual", "é"], ["diferente", "não é"], ["contem", "contém"], ["vazio", "está vazio"], ["preenchido", "está preenchido"]],
    marcador: [["ativo", "está ativo"], ["inativo", "não está ativo"]],
    opcao: [["igual", "é"], ["diferente", "não é"], ["vazio", "não foi escolhido"], ["preenchido", "foi escolhido"]],
    pericia: [["igual", "é"], ["diferente", "não é"], ["dentro", "é esta ou uma subperícia dela"]],
    atributo: [["igual", "é"], ["diferente", "não é"]],
  };
  var SEM_VALOR = ["vazio", "preenchido", "ativo", "inativo"];

  /* O que uma condição pode consultar. `alvo` é o id do item consultado
     (atributo, campo); as de contexto não precisam de alvo. */
  var FONTES = [
    { valor: "campo", rotulo: "Campo auxiliar" },
    { valor: "atributo", rotulo: "Valor de um atributo" },
    { valor: "custom", rotulo: "Campo personalizado da ficha" },
    /* A progressão personalizada (schema 41): o valor de um eixo ou de um
       contador, pelo id (renomear não rompe). */
    { valor: "progressao", rotulo: "Eixo ou contador da progressão" },
    { valor: "pericia", rotulo: "Perícia usada", contexto: true },
    { valor: "subpericia", rotulo: "É uma subperícia", contexto: true },
    { valor: "atributoUsado", rotulo: "Atributo usado", contexto: true },
  ];
  function fonte(chave) { return FONTES.filter(function (f) { return f.valor === chave; })[0] || null; }

  /* O tipo do valor consultado — é ele que diz as comparações. */
  function tipoDaCondicao(ficha, c) {
    if (c.fonte === "atributo" || c.fonte === "progressao") return "numero";
    if (c.fonte === "pericia") return "pericia";
    if (c.fonte === "subpericia") return "marcador";
    if (c.fonte === "atributoUsado") return "atributo";
    if (c.fonte === "custom") {
      var livre = porId(ficha && ficha.camposCustomizados, c.alvo);
      if (!livre) return "texto";
      if (livre.natureza === "marcador") return "marcador";
      return ["rolavel", "contador", "recurso"].indexOf(livre.natureza) >= 0 ? "numero" : "texto";
    }
    var campo = porId(camposDe(ficha), c.alvo);
    return campo ? campo.tipo : "marcador";
  }

  function normalizarCondicao(c, nivel) {
    if (!c || typeof c !== "object") return null;
    if (Array.isArray(c.itens)) {
      if (nivel >= MAX.grupos) return null;
      return { op: c.op === "ou" ? "ou" : "e", itens: c.itens.map(function (x) { return normalizarCondicao(x, nivel + 1); }).filter(Boolean).slice(0, MAX.itens) };
    }
    if (!fonte(c.fonte)) return null;
    var s = { fonte: c.fonte, cmp: U.aparar(c.cmp, 20) };
    if (!fonte(c.fonte).contexto) s.alvo = U.aparar(c.alvo, 80);
    if (typeof c.valor === "number" && Number.isFinite(c.valor)) s.valor = c.valor;
    else if (c.valor !== undefined && c.valor !== null && typeof c.valor !== "object") s.valor = U.aparar(c.valor, 200);
    return s;
  }

  /* true, false ou null (incompleta: aponta para algo que não existe ou
     falta escolher). */
  function avaliarCondicao(ficha, c, uso) {
    if (Array.isArray(c.itens)) {
      if (!c.itens.length) return null;
      var r = c.itens.map(function (x) { return avaliarCondicao(ficha, x, uso); });
      if (r.indexOf(null) >= 0) return null;
      return c.op === "ou" ? r.some(Boolean) : r.every(Boolean);
    }
    var tipo = tipoDaCondicao(ficha, c);
    if (!COMPARACOES[tipo].some(function (x) { return x[0] === c.cmp; })) return null;
    var precisa = SEM_VALOR.indexOf(c.cmp) < 0;
    var u = uso || {};
    var atual;
    if (c.fonte === "subpericia") atual = !!(u.pericia && u.pericia.paiId);
    else if (c.fonte === "pericia") {
      if (!porId(ficha.pericias, c.valor)) return null;
      var usada = u.pericia ? u.pericia.id : "";
      if (c.cmp === "dentro") return usada === c.valor || !!(u.pericia && u.pericia.paiId === c.valor);
      return c.cmp === "igual" ? usada === c.valor : usada !== c.valor;
    } else if (c.fonte === "atributoUsado") {
      if (!porId(ficha.atributos, c.valor)) return null;
      var at = u.atributo ? u.atributo.id : "";
      return c.cmp === "igual" ? at === c.valor : at !== c.valor;
    } else if (c.fonte === "atributo") {
      var a = porId(ficha.atributos, c.alvo);
      if (!a) return null;
      atual = U.inteiro(a.valor, 0);
    } else if (c.fonte === "progressao") {
      var P = global.RAMAProgressao;
      var pv = P ? P.valorPorId(ficha, c.alvo) : undefined;
      if (pv === undefined || pv === null) return null;
      atual = pv;
    } else if (c.fonte === "custom") {
      var livre = porId(ficha.camposCustomizados, c.alvo);
      if (!livre) return null;
      /* Marcador: ligado ou não; rolagem por fórmula: o texto da fórmula. */
      atual = livre.natureza === "marcador" ? livre.marcado === true : livre.natureza === "formula" ? livre.formula : livre.valor;
    } else {
      var campo = porId(camposDe(ficha), c.alvo);
      if (!campo) return null;
      atual = valorDoCampo(ficha, campo, u.pericia);
    }
    if (tipo === "marcador") return c.cmp === "ativo" ? atual === true : atual !== true;
    if (c.cmp === "vazio") return !U.aparar(atual);
    if (c.cmp === "preenchido") return !!U.aparar(atual);
    if (precisa && (c.valor === undefined || c.valor === "")) return null;
    if (tipo === "numero") {
      var n = c.fonte === "progressao" ? Number(atual) : U.inteiro(atual, 0), alvo = Number(c.valor);
      if (!Number.isFinite(alvo)) return null;
      return { igual: n === alvo, diferente: n !== alvo, maior: n > alvo, maiorIgual: n >= alvo, menor: n < alvo, menorIgual: n <= alvo }[c.cmp];
    }
    if (tipo === "opcao") return c.cmp === "igual" ? atual === c.valor : atual !== c.valor;
    var x = U.chaveDeBusca(atual), y = U.chaveDeBusca(c.valor);
    return c.cmp === "contem" ? x.indexOf(y) >= 0 : (c.cmp === "igual" ? x === y : x !== y);
  }

  /* =================================================================
     REGRAS
     ================================================================= */

  var EFEITOS = [
    { valor: "componente", rotulo: "Definir um componente (bônus ou dado com nome)" },
    { valor: "bonus", rotulo: "Trocar o bônus fixo", soPericia: true },
    { valor: "dados", rotulo: "Trocar os dados extras", soPericia: true },
    { valor: "rolagem", rotulo: "Trocar a rolagem-base (fórmula)" },
    { valor: "contagem", rotulo: "Trocar como os dados contam" },
  ];
  var ROTULOS_DE_CONTAGEM = { maior: "Valer o maior", menor: "Valer o menor", soma: "Somar todos" };

  /* "1d8" ou "2" — o que um componente soma. "" = ainda não preenchido. */
  function valorDeComponente(v) {
    var t = U.aparar(v, 12).replace(/^\+/, "");
    if (/^\d{1,4}$/.test(t)) return String(parseInt(t, 10));
    return /^-/.test(t) ? "" : (D.normalizar(t) || "");
  }

  function normalizarEfeito(e) {
    if (!e || typeof e !== "object" || !EFEITOS.some(function (x) { return x.valor === e.tipo; })) return null;
    var s = { id: e.id || U.uuid(), tipo: e.tipo };
    if (e.tipo === "componente") {
      s.nome = U.aparar(e.nome, 60);
      s.operacao = e.operacao === "-" ? "-" : "+";
      s.valor = valorDeComponente(e.valor);
      if (e.acumula === true) s.acumula = true;
    }
    if (e.tipo === "bonus") s.valor = Math.max(-999, Math.min(999, U.inteiro(e.valor, 0)));
    if (e.tipo === "dados") { s.operacao = e.operacao === "-" ? "-" : "+"; s.dado = D.normalizar(e.dado) || ""; }
    if (e.tipo === "rolagem") s.formula = D.guardarFormula(e.formula);
    if (e.tipo === "contagem") s.valor = D.contagemValida(e.valor);
    return s;
  }

  function normalizarRegra(r) {
    if (!r || typeof r !== "object") return null;
    var ramos = lista(r.ramos).filter(function (x) { return x && typeof x === "object"; }).slice(0, MAX.ramos);
    var senao = ramos.filter(function (x) { return x.tipo === "senao"; })[0];
    ramos = ramos.filter(function (x) { return x.tipo !== "senao"; });
    if (!ramos.length) ramos = [{}];
    if (senao) ramos.push(senao);
    var saida = {
      id: r.id || U.uuid(),
      nome: U.aparar(r.nome, 60) || "Regra",
      ativa: r.ativa === true,
      ramos: ramos.map(function (x, i) {
        var tipo = x === senao ? "senao" : (i === 0 ? "se" : "senaoSe");
        var ramo = { id: x.id || U.uuid(), tipo: tipo, efeitos: lista(x.efeitos).map(normalizarEfeito).filter(Boolean).slice(0, MAX.efeitos) };
        if (tipo !== "senao") ramo.condicao = normalizarCondicao(x.condicao && Array.isArray(x.condicao.itens) ? x.condicao : { op: "e", itens: [] }, 0);
        return ramo;
      }),
    };
    /* Concedida por uma aquisição da progressão (schema 41): vale sempre
       e diz de onde veio. Quem a tira é desfazer a aquisição. */
    if (r.sempre === true) { saida.sempre = true; saida.ramos = saida.ramos.slice(0, 1); }
    var concedida = U.aparar(r.concedida, 60);
    if (concedida) saida.concedida = concedida;
    return saida;
  }
  function normalizarRegras(l) { return lista(l).map(normalizarRegra).filter(Boolean).slice(0, MAX.regras); }

  /* O ramo que vale agora: { ramo, incompleta }. */
  function ramoQueVale(ficha, regra, uso) {
    /* Regra concedida (pela progressão): vale sempre, sem condição. */
    if (regra.sempre) return { ramo: regra.ramos[0] || null };
    for (var i = 0; i < regra.ramos.length; i++) {
      var ramo = regra.ramos[i];
      if (ramo.tipo === "senao") return { ramo: ramo };
      var r = avaliarCondicao(ficha, ramo.condicao, uso);
      if (r === null) return { ramo: null, incompleta: true };
      if (r) return { ramo: ramo };
    }
    return { ramo: null };
  }

  /* =================================================================
     TEXTO PARA GENTE — o que a regra faz, sem termo técnico
     ================================================================= */

  function nomeOu(x, falta) { return x ? "“" + x.nome + "”" : falta; }

  function descreverCondicao(ficha, c) {
    if (Array.isArray(c.itens)) {
      if (!c.itens.length) return "(escolha uma condição)";
      return c.itens.map(function (x) {
        var t = descreverCondicao(ficha, x);
        return Array.isArray(x.itens) && x.itens.length > 1 ? "(" + t + ")" : t;
      }).join(c.op === "ou" ? " OU " : " E ");
    }
    var tipo = tipoDaCondicao(ficha, c);
    var cmp = COMPARACOES[tipo].filter(function (x) { return x[0] === c.cmp; })[0];
    var como = cmp ? cmp[1] : "(escolha a comparação)";
    var quem, valor = c.valor === undefined || c.valor === "" ? "…" : String(c.valor);
    if (c.fonte === "subpericia") return c.cmp === "inativo" ? "não é uma subperícia" : "é uma subperícia";
    if (c.fonte === "pericia") { quem = "a perícia usada"; valor = nomeOu(porId(ficha.pericias, c.valor), "(escolha a perícia)"); }
    else if (c.fonte === "atributoUsado") { quem = "o atributo usado"; valor = nomeOu(porId(ficha.atributos, c.valor), "(escolha o atributo)"); }
    else if (c.fonte === "atributo") quem = nomeOu(porId(ficha.atributos, c.alvo), "(escolha o atributo)");
    else if (c.fonte === "custom") quem = nomeOu(porId(ficha.camposCustomizados, c.alvo), "(escolha o campo)");
    else if (c.fonte === "progressao") {
      var ref = global.RAMAProgressao ? global.RAMAProgressao.referencias(ficha).filter(function (r) { return r.id === c.alvo; })[0] : null;
      quem = ref ? "“" + ref.nome + "”" : "(escolha o eixo ou contador)";
    } else {
      var campo = porId(camposDe(ficha), c.alvo);
      quem = nomeOu(campo, "(escolha o campo)");
      if (campo && campo.tipo === "opcao") valor = nomeOu(porId(campo.opcoes, c.valor), "(escolha a opção)");
    }
    return quem + " " + como + (SEM_VALOR.indexOf(c.cmp) >= 0 ? "" : " " + valor);
  }

  function descreverEfeito(e) {
    var sinal = e.operacao === "-" ? "−" : "+";
    if (e.tipo === "componente") return "definir “" + (e.nome || "(sem nome)") + "” como " + (e.valor ? sinal + e.valor : "(falta o valor)") + (e.acumula ? ", somando com outro de mesmo nome" : "");
    if (e.tipo === "bonus") return "trocar o bônus fixo por " + U.comSinal(e.valor);
    if (e.tipo === "dados") return e.dado ? "trocar os dados extras por " + sinal + e.dado : "tirar os dados extras";
    if (e.tipo === "rolagem") return "rolar “" + (e.formula || "(falta a fórmula)") + "” no lugar da rolagem-base";
    return "contar os dados assim: " + ROTULOS_DE_CONTAGEM[e.valor].toLowerCase();
  }

  function explicarRegra(ficha, regra) {
    if (regra.sempre) return [(regra.concedida ? regra.concedida + " — " : "") + "SEMPRE: " + (regra.ramos[0] && regra.ramos[0].efeitos.length ? regra.ramos[0].efeitos.map(descreverEfeito).join("; ") : "não mudar nada") + "."];
    return regra.ramos.map(function (ramo) {
      var faz = ramo.efeitos.length ? ramo.efeitos.map(descreverEfeito).join("; ") : "não mudar nada";
      if (ramo.tipo === "senao") return "SENÃO: " + faz + ".";
      return (ramo.tipo === "se" ? "SE " : "SENÃO SE ") + descreverCondicao(ficha, ramo.condicao) + ": " + faz + ".";
    });
  }

  /* =================================================================
     NORMALIZAR — o que veio da planilha ou de um arquivo
     ================================================================= */

  function normalizarDadoExtra(m) {
    var dado = m && typeof m === "object" ? D.normalizar(m.dado) : "";
    return dado ? { id: m.id || U.uuid(), operacao: m.operacao === "-" ? "-" : "+", dado: dado } : null;
  }

  function normalizarPadrao(p) {
    if (!p || typeof p !== "object") return null;
    var nome = U.aparar(p.nome, 60);
    if (!nome) return null;
    return {
      id: p.id || U.uuid(), nome: nome,
      todas: p.todas === true,
      formula: D.guardarFormula(p.formula),
      contagem: D.contagemValida(p.contagem === undefined ? "soma" : p.contagem),
      bonus: Math.max(-999, Math.min(999, U.inteiro(p.bonus, 0))),
      dadosExtras: lista(p.dadosExtras).map(normalizarDadoExtra).filter(Boolean),
      regras: normalizarRegras(p.regras),
    };
  }

  /* Campos auxiliares e padrões; null quando a ficha não usa nenhum. */
  function normalizarTestes(b) {
    if (!b || typeof b !== "object") return null;
    var campos = lista(b.campos).map(normalizarCampo).filter(Boolean).slice(0, MAX.campos);
    var padroes = lista(b.padroes).map(normalizarPadrao).filter(Boolean).slice(0, MAX.padroes);
    return campos.length || padroes.length ? { campos: campos, padroes: padroes } : null;
  }

  var MODOS = {
    atributo: ["herdar", "proprio"], formula: ["herdar", "propria"],
    bonus: ["herdar", "somar", "substituir"], dados: ["herdar", "somar", "substituir"], regras: ["somar", "substituir"],
  };

  /* O que a perícia ganhou no schema 39. Cada campo só existe quando há:
     uma perícia simples continua exatamente como era. */
  function extrasDaPericia(p) {
    var s = {};
    var d = U.aparar(p.descricao, MAX.descricao);
    if (d) s.descricao = d;
    if (typeof p.paiId === "string" && p.paiId) s.paiId = p.paiId;
    var modos = {};
    Object.keys(MODOS).forEach(function (k) { if (p.modos && MODOS[k].indexOf(p.modos[k]) >= 0) modos[k] = p.modos[k]; });
    if (Object.keys(modos).length) s.modos = modos;
    ["padroes", "semPadroes", "semRegras"].forEach(function (k) { var l = textos(p[k]); if (l.length) s[k] = l; });
    var regras = normalizarRegras(p.regras);
    if (regras.length) s.regras = regras;
    if (p.campos && typeof p.campos === "object" && !Array.isArray(p.campos) && Object.keys(p.campos).length) s.campos = copia(p.campos);
    return s;
  }

  /* Desfaz o vínculo que aponta para o que não existe, ou que faria um
     círculo: só um nível, e a principal de uma subperícia é sempre uma
     perícia sem principal. Corre depois de a ficha inteira estar lida. */
  function ligar(ficha, atributoPadrao) {
    var regras = todasAsRegras(ficha).map(function (x) { return x.regra.id; });
    var padroes = idsDe(padroesDe(ficha));
    lista(ficha.pericias).forEach(function (p) {
      var pai = p.paiId ? porId(ficha.pericias, p.paiId) : null;
      if (p.paiId && (!pai || pai === p || pai.paiId)) {
        delete p.paiId;
        /* "Herdar" não quer dizer nada sem principal. */
        delete p.modos;
        if (!p.atributoId && !U.aparar(p.formula)) p.atributoId = atributoPadrao || null;
      }
      [["padroes", padroes], ["semPadroes", padroes], ["semRegras", regras]].forEach(function (par) {
        if (!p[par[0]]) return;
        p[par[0]] = p[par[0]].filter(function (id) { return par[1].indexOf(id) >= 0; });
        if (!p[par[0]].length) delete p[par[0]];
      });
      if (p.campos) {
        Object.keys(p.campos).forEach(function (k) {
          var campo = porId(camposDe(ficha), k);
          if (!campo) delete p.campos[k]; else p.campos[k] = valorDoTipo(campo, p.campos[k]);
        });
        if (!Object.keys(p.campos).length) delete p.campos;
      }
    });
    return ficha;
  }

  /* =================================================================
     PERÍCIAS, PRINCIPAIS E PADRÕES
     ================================================================= */

  function principalDe(ficha, p) { return p && p.paiId ? porId(ficha && ficha.pericias, p.paiId) : null; }
  function subsDe(ficha, p) { return lista(ficha && ficha.pericias).filter(function (x) { return x.paiId === p.id; }); }
  function rotulo(ficha, p) {
    var pai = principalDe(ficha, p);
    return (pai ? pai.nome + " › " : "") + p.nome;
  }

  /* A principal seguida das subperícias dela, na ordem dada. */
  function agrupar(ficha, ordenadas) {
    var saida = [];
    ordenadas.forEach(function (p) {
      if (principalDe(ficha, p)) return;
      saida.push(p);
      ordenadas.forEach(function (s) { if (s.paiId === p.id) saida.push(s); });
    });
    return saida;
  }

  /* Os padrões que valem: os de todas (menos as exceções) e os
     vinculados, nesta ordem. A subperícia acompanha os da principal. */
  function padroesQueValem(ficha, p) {
    var pai = principalDe(ficha, p);
    var usa = lista(p.padroes).concat(pai ? lista(pai.padroes) : []);
    var fora = lista(p.semPadroes).concat(pai ? lista(pai.semPadroes) : []).filter(function (id) { return lista(p.padroes).indexOf(id) < 0; });
    var todos = padroesDe(ficha).filter(function (x) { return (x.todas || usa.indexOf(x.id) >= 0) && fora.indexOf(x.id) < 0; });
    return todos.filter(function (x) { return x.todas; }).concat(todos.filter(function (x) { return !x.todas; }));
  }

  function modo(p, chave) {
    var m = p.modos && p.modos[chave];
    if (m) return m;
    if (chave === "atributo") return p.paiId ? "herdar" : "proprio";
    if (chave === "formula") return p.paiId || !U.aparar(p.formula) ? "herdar" : "propria";
    if (chave === "regras") return "somar";
    return p.paiId ? "herdar" : "somar";
  }

  /* Junta as parcelas de uma lista (bônus ou dados) respeitando o modo de
     cada perícia: herdar ignora a própria; substituir ignora o herdado. */
  function juntar(chave, daPropria, p, pai, dosPadroes) {
    var base = pai ? juntar(chave, daPropria, pai, null, dosPadroes) : dosPadroes;
    var m = modo(p, chave);
    if (m === "herdar") return base;
    return (m === "substituir" ? [] : base).concat(daPropria(p));
  }

  /* =================================================================
     COMPOR
     ================================================================= */

  function compor(ficha, pericia) {
    var pai = principalDe(ficha, pericia);
    var padroes = padroesQueValem(ficha, pericia);
    var donoDoAtributo = pai && modo(pericia, "atributo") === "herdar" ? pai : pericia;
    var atributo = porId(ficha && ficha.atributos, donoDoAtributo.atributoId);
    var c = {
      pericia: pericia, principal: pai, padroes: padroes, atributo: atributo, rotulo: rotulo(ficha, pericia),
      formula: "", contagem: "", origem: { atributo: donoDoAtributo === pericia ? "" : pai.nome, formula: "" },
      bonus: [], temporario: [], dados: [], componentes: [], regras: [], avisos: [],
    };

    /* A rolagem-base: a fórmula mais próxima; sem nenhuma, o atributo. */
    var donos = [pericia].concat(modo(pericia, "formula") === "herdar" && pai ? [pai] : []);
    var dono = donos.filter(function (x) { return modo(x, "formula") === "propria"; })[0];
    if (!dono && modo(pericia, "formula") === "herdar") dono = padroes.filter(function (x) { return x.formula; }).pop() || null;
    if (dono && U.aparar(dono.formula)) {
      c.formula = U.aparar(dono.formula);
      c.contagem = D.contagemValida(dono.contagem);
      c.origem.formula = dono === pericia ? "" : dono.nome;
    }

    function parcela(x, valor, p) { return { valor: valor, origem: p === pericia ? "" : p.nome, operacao: x && x.operacao, dado: x && x.dado, id: x && x.id }; }
    c.bonus = juntar("bonus", function (p) { var v = U.inteiro(p.bonus, 0); return v ? [parcela(null, v, p)] : []; }, pericia, pai,
      padroes.filter(function (x) { return x.bonus; }).map(function (x) { return parcela(null, x.bonus, x); }));
    c.temporario = juntar("bonus", function (p) { var v = U.inteiro(p.bonusTemporario, 0); return v ? [parcela(null, v, p)] : []; }, pericia, pai, []);
    c.dados = juntar("dados", function (p) { return lista(p.dadosExtras).map(function (m) { return parcela(m, 0, p); }); }, pericia, pai,
      padroes.reduce(function (l, x) { return l.concat(x.dadosExtras.map(function (m) { return parcela(m, 0, x); })); }, []));

    aplicarRegras(ficha, c, regrasDe(ficha, pericia).filter(function (x) { return !x.fora; }), { pericia: pericia, atributo: atributo });
    if (c.formula && !c.contagem) c.contagem = D.contagemValida(pericia.contagem || "soma");
    return c;
  }

  /* As regras de uma perícia, na ordem em que valem: [{ regra, origem,
     propria, fora }]. `fora`: exceção local — não vale aqui. */
  function regrasDe(ficha, pericia) {
    var pai = principalDe(ficha, pericia);
    var fora = lista(pericia.semRegras);
    var l = [];
    function por(dono, propria, excluida) {
      lista(dono.regras).forEach(function (r) { l.push({ regra: r, origem: propria ? "" : dono.nome, propria: propria, fora: !propria && (excluida || fora.indexOf(r.id) >= 0) }); });
    }
    var soAsMinhas = modo(pericia, "regras") === "substituir";
    /* A principal que dispensou as regras de um padrão dispensa também
       para as subperícias, menos o padrão que a subperícia pediu. */
    var soDaPrincipal = !!pai && modo(pai, "regras") === "substituir";
    if (pai) fora = fora.concat(lista(pai.semRegras));
    padroesQueValem(ficha, pericia).forEach(function (x) { por(x, false, soAsMinhas || (soDaPrincipal && lista(pericia.padroes).indexOf(x.id) < 0)); });
    if (pai) por(pai, false, soAsMinhas);
    por(pericia, true, false);
    return l;
  }

  /* Roda as regras sobre a composição. Uma regra nova sobre a mesma coisa
     vale no lugar da anterior, e o aviso diz qual substituiu qual. */
  function aplicarRegras(ficha, c, entradas, uso) {
    var quem = {};
    function trocar(chave, regra, texto) {
      if (quem[chave] && quem[chave].id !== regra.id) c.avisos.push("“" + regra.nome + "” vale no lugar de “" + quem[chave].nome + "”: " + texto + ".");
      quem[chave] = regra;
    }
    entradas.forEach(function (x) {
      var regra = x.regra;
      if (!regra.ativa) return;
      var r = ramoQueVale(ficha, regra, uso);
      if (r.incompleta) { c.avisos.push("“" + regra.nome + "” não roda: falta completar uma condição."); return; }
      c.regras.push({ nome: regra.nome, origem: x.origem, ramo: r.ramo ? r.ramo.tipo : "", efeitos: r.ramo ? r.ramo.efeitos.map(descreverEfeito) : [] });
      lista(r.ramo && r.ramo.efeitos).forEach(function (e) {
        if (e.tipo === "componente") {
          if (!e.valor) { c.avisos.push("“" + regra.nome + "”: o componente “" + (e.nome || "sem nome") + "” não tem valor."); return; }
          var chave = U.chaveDeBusca(e.nome || regra.nome);
          if (!e.acumula) {
            trocar("c:" + chave, regra, e.nome || regra.nome);
            c.componentes = c.componentes.filter(function (k) { return k.chave !== chave; });
          }
          var numero = /^\d+$/.test(e.valor);
          c.componentes.push({ chave: chave, rotulo: e.nome || regra.nome, regra: regra.nome, operacao: e.operacao,
            dado: numero ? "" : e.valor, valor: numero ? (e.operacao === "-" ? -1 : 1) * parseInt(e.valor, 10) : 0 });
        } else if (e.tipo === "bonus" && c.bonus) {
          trocar("bonus", regra, "bônus fixo");
          c.bonus = e.valor ? [{ valor: e.valor, origem: regra.nome }] : [];
        } else if (e.tipo === "dados" && c.dados) {
          trocar("dados", regra, "dados extras");
          c.dados = e.dado ? [{ operacao: e.operacao, dado: e.dado, origem: regra.nome }] : [];
        } else if (e.tipo === "rolagem") {
          if (!e.formula) { c.avisos.push("“" + regra.nome + "”: falta a fórmula da rolagem-base."); return; }
          trocar("rolagem", regra, "rolagem-base");
          c.formula = e.formula;
          c.origem.formula = regra.nome;
        } else if (e.tipo === "contagem") {
          trocar("contagem", regra, "como os dados contam");
          c.contagem = e.valor;
        }
      });
    });
    return c;
  }

  /* O número ao lado da perícia: tudo o que é fixo. Os dados não entram —
     não são um número até rolarem. */
  function bonusTotal(c) {
    return c.bonus.concat(c.temporario, c.componentes).reduce(function (s, x) { return s + (x.dado ? 0 : x.valor); }, 0);
  }
  function dadosDaComposicao(c) {
    return c.dados.concat(c.componentes.filter(function (x) { return x.dado; }));
  }

  function componentesDoMotor(c) {
    return c.componentes.map(function (x) { return x.dado ? { rotulo: x.rotulo, operacao: x.operacao, dado: x.dado } : { rotulo: x.rotulo, valor: x.valor }; });
  }

  /* O que o motor de dados soma, com a origem no nome da parcela. */
  function paraOMotor(c) {
    var p = { bonus: 0, bonusTemporario: 0, modificadores: [], componentes: [] };
    c.bonus.forEach(function (x) { if (x.origem) p.componentes.push({ rotulo: "Bônus de " + x.origem, valor: x.valor }); else p.bonus += x.valor; });
    c.temporario.forEach(function (x) { if (x.origem) p.componentes.push({ rotulo: "Temporário de " + x.origem, valor: x.valor }); else p.bonusTemporario += x.valor; });
    c.dados.forEach(function (x) { p.modificadores.push({ id: x.id, operacao: x.operacao, dado: x.dado, rotulo: x.origem || undefined }); });
    p.componentes = p.componentes.concat(componentesDoMotor(c));
    return p;
  }

  /* =================================================================
     ATRIBUTOS
     ================================================================= */

  /* Pela sigla ou, se não houver, pelo nome. `@ATRIBUTO`, numa fórmula de
     perícia, é o atributo vinculado a ela — é o que deixa um padrão ou uma
     perícia duplicada trocar de atributo sem reescrever a fórmula. */
  function acharAtributo(ficha, nome, vinculado) {
    var alvo = U.chaveDeBusca(nome);
    var l = lista(ficha && ficha.atributos);
    return l.filter(function (a) { return U.chaveDeBusca(a.sigla) === alvo; })[0] ||
      l.filter(function (a) { return U.chaveDeBusca(a.nome) === alvo; })[0] ||
      (alvo === "atributo" ? vinculado || null : null);
  }

  /* Como o DADO do atributo conta. "-2d20" é a escrita antiga de "vale o
     menor" e continua valendo assim. */
  function contagemDoDado(a) {
    var c = D.contagemValida(a.contagem);
    return c === "maior" && /^\s*-/.test(String(a.dado || "")) ? "menor" : c;
  }

  function comporAtributo(ficha, a, uso) {
    var c = { atributo: a, formula: U.aparar(a.formula), contagem: "", origem: { formula: "" }, componentes: [], regras: [], avisos: [] };
    aplicarRegras(ficha, c, lista(a.regras).map(function (r) { return { regra: r, origem: "" }; }), { pericia: uso && uso.pericia, atributo: a });
    if (!c.contagem) c.contagem = c.formula ? D.contagemValida(a.contagem) : contagemDoDado(a);
    return c;
  }

  /* Os atributos que a rolagem deste pode pedir (pela fórmula dele ou por
     uma regra ligada). */
  function rolagensPedidas(ficha, a) {
    var formulas = [a.formula];
    lista(a.regras).forEach(function (r) {
      if (r.ativa) r.ramos.forEach(function (x) { x.efeitos.forEach(function (e) { if (e.tipo === "rolagem") formulas.push(e.formula); }); });
    });
    var saida = [];
    formulas.filter(function (f) { return U.aparar(f); }).forEach(function (f) {
      var l = D.lerFormula(f);
      (l.ok ? l.rolagens : []).forEach(function (r) { var x = acharAtributo(ficha, r.nome); if (x && saida.indexOf(x) < 0) saida.push(x); });
    });
    return saida;
  }

  /* "" ou por que a rolagem não fecha: FOR rola AGI, que rola FOR. Vale
     também para ultimo(): em círculo, o primeiro resultado nunca viria.
     @FOR dentro da fórmula de Força é o valor — não é círculo. */
  function cicloDe(ficha, a) {
    var caminho = [];
    function andar(x) {
      var atual = x.id === a.id ? a : x;
      var i = caminho.map(function (y) { return y.id; }).indexOf(atual.id);
      if (i >= 0) return caminho.slice(i).concat([atual]);
      caminho.push(atual);
      var prox = rolagensPedidas(ficha, atual);
      for (var k = 0; k < prox.length; k++) { var r = andar(prox[k]); if (r) return r; }
      caminho.pop();
      return null;
    }
    var ciclo = andar(a);
    return ciclo ? "Estas rolagens se chamam em círculo: " + ciclo.map(function (x) { return x.sigla || x.nome; }).join(" → ") + ". Use @" + (a.sigla || a.nome) + " (o valor) em uma delas." : "";
  }

  /* O último resultado REAL de cada atributo, nesta sessão da ficha (a
     página aberta). Não é gravado, e mudar o atributo depois não o
     recalcula. */
  var ULTIMOS = Object.create(null);
  function ultimoDe(a) { return ULTIMOS[a.id] || null; }
  function esquecerUltimos() { ULTIMOS = Object.create(null); }

  function abrirSessao() { return { novos: {}, feitas: 0 }; }
  /* Só uma rolagem que terminou vira "último": uma fórmula que falhou no
     meio não deixa resultado para trás. */
  function fecharSessao(s) { Object.keys(s.novos).forEach(function (id) { ULTIMOS[id] = s.novos[id]; }); }

  function leitorDe(ficha, vinculado, uso) {
    var ler = function (nome) {
      var a = acharAtributo(ficha, nome, vinculado);
      return a ? U.inteiro(a.valor, 0) : referenciaDaProgressao(ficha, nome);
    };
    /* O que escrever na prévia, sem sortear. */
    ler.previa = function (tipo, nome) {
      var a = acharAtributo(ficha, nome, vinculado);
      if (!a && tipo !== "ultima" && referenciaDaProgressao(ficha, nome) !== undefined) return String(referenciaDaProgressao(ficha, nome));
      if (!a) throw new Error("@" + nome + " não é um atributo desta ficha.");
      if (tipo === "ultima") { var u = ultimoDe(a); return u ? String(u.total) : "ainda não rolado"; }
      var p = previaDoAtributo(ficha, a, uso);
      if (!p.ok) throw new Error(a.nome + ": " + p.mensagem);
      return p.texto;
    };
    return ler;
  }

  /* Um eixo ou contador da progressão (@NIV, @XP), quando nenhum atributo
     tem esse nome. Só lê: nada aqui concede nem gasta. */
  function referenciaDaProgressao(ficha, nome) {
    var P = global.RAMAProgressao;
    var v = P && ficha && ficha.progressao ? P.valorDeReferencia(ficha, nome) : undefined;
    return typeof v === "number" && Number.isFinite(v) ? v : undefined;
  }

  function rolagemPara(ficha, vinculado, sessao, uso) {
    return function (tipo, nome) {
      var a = acharAtributo(ficha, nome, vinculado);
      if (!a) throw new Error("@" + nome + " não é um atributo desta ficha.");
      if (tipo === "ultima") {
        var u = ultimoDe(a);
        if (!u) throw new Error(a.nome + " ainda não tem resultado nesta sessão. Role " + a.nome + " antes de usar ultimo(@" + nome + ").");
        return { nome: a.sigla || a.nome, valor: u.total };
      }
      var r = resultadoDoAtributo(ficha, a, sessao, uso);
      if (!r.ok) throw new Error(a.nome + ": " + r.mensagem);
      if (r.repeticoes) throw new Error("A fórmula de " + a.nome + " repete a rolagem (X#…) e não dá um resultado só.");
      return { nome: a.sigla || a.nome, valor: r.total, natural: r.natural, rolagens: r.rolagens, marcas: r.marcas, detalhe: detalheDe(r) };
    };
  }

  function detalheDe(r) {
    var p = (r.parcelas || [])[0];
    return p && p.detalhe ? p.detalhe : r.expressao + " (" + (r.rolagens || []).join(", ") + ")";
  }

  function resultadoDoAtributo(ficha, a, sessao, uso) {
    var falhou = function (mensagem) { return { ok: false, erro: "atributo", mensagem: mensagem }; };
    if (++sessao.feitas > MAX.rolagens) return falhou("Rolagens demais dentro de uma só. Simplifique as fórmulas.");
    var ciclo = cicloDe(ficha, a);
    if (ciclo) return falhou(ciclo);
    var c = comporAtributo(ficha, a, uso);
    var r;
    if (c.formula) {
      r = D.formula({ nome: a.nome, sigla: a.sigla, formula: c.formula, contagem: c.contagem, componentes: componentesDoMotor(c),
        valorDe: leitorDe(ficha, a, uso), rolagemDe: rolagemPara(ficha, a, sessao, uso) });
    } else {
      var limpo = String(a.dado || "").trim().replace(/^[+-]/, "");
      var x = c.contagem === "soma" ? D.somar(limpo) : D.rolar((c.contagem === "menor" ? "-" : "") + limpo);
      if (!x.ok) return falhou("O dado de " + a.nome + " (" + a.dado + ") não é uma expressão válida.");
      r = { ok: true, tipo: c.contagem === "soma" ? "soma" : "atributo", nome: a.nome, expressao: String(a.dado).trim(),
        rolagens: x.rolagens, total: c.contagem === "soma" ? x.total : x.principal, parcelas: [] };
      if (c.contagem !== "soma") { r.natural = x.principal; r.selecao = c.contagem; }
      if (c.componentes.length) {
        r.parcelas.push({ rotulo: "Dado", valor: r.total, detalhe: limpo + " (" + x.rolagens.join(", ") + ")" });
        D.somarComponentes(r, { componentes: componentesDoMotor(c) });
      }
    }
    /* "3#2d6" dá três resultados, não um: nenhum deles é "o último". */
    if (r.ok && !r.repeticoes) sessao.novos[a.id] = { total: r.total, natural: r.natural };
    return r;
  }

  function rolarAtributo(ficha, a) {
    var s = abrirSessao();
    var r = resultadoDoAtributo(ficha, a, s, null);
    if (r.ok) fecharSessao(s);
    return r;
  }

  /* O que o atributo rola, com os números de agora (sem sortear). */
  function previaDoAtributo(ficha, a, uso) {
    var erro = function (m) { return { ok: false, texto: "fórmula com erro", mensagem: m }; };
    var ciclo = cicloDe(ficha, a);
    if (ciclo) return erro(ciclo);
    var c = comporAtributo(ficha, a, uso);
    var texto;
    if (c.formula) {
      var p = D.previaDaFormula(c.formula, leitorDe(ficha, a, uso));
      if (!p.ok) return erro(p.mensagem);
      if (!p.dados) return erro("A fórmula precisa ter pelo menos um dado (por exemplo, 1d20).");
      texto = p.texto;
    } else {
      texto = a.dado + (c.contagem === "soma" && !/^\s*-?1d/i.test(a.dado) ? " (soma)" : c.contagem === "menor" && !/^\s*-/.test(a.dado) && !/^\s*1d/i.test(a.dado) ? " (menor)" : "");
    }
    return { ok: true, texto: texto + textoDosComponentes(c.componentes), avisos: c.avisos };
  }

  /* Uma fórmula solta da ficha (os campos personalizados de rolagem):
     @FOR é o valor, rolar(@FOR) uma rolagem nova do atributo e
     ultimo(@FOR) o último resultado dele — como nas fórmulas de atributo
     e perícia. Os dados escritos somam. */
  function rolarFormula(ficha, nome, formula) {
    var s = abrirSessao();
    var r = D.formula({ nome: nome, formula: formula, contagem: "soma", valorDe: leitorDe(ficha, null, null), rolagemDe: rolagemPara(ficha, null, s, null) });
    if (r.ok) fecharSessao(s);
    return r;
  }
  function previaDaFormula(ficha, formula) { return D.previaDaFormula(formula, leitorDe(ficha, null, null)); }

  function textoDosComponentes(l) {
    return l.map(function (x) { return x.dado ? " " + (x.operacao === "-" ? "−" : "+") + " " + x.dado : " " + (x.valor < 0 ? "− " : "+ ") + Math.abs(x.valor); }).join("");
  }

  /* =================================================================
     ROLAR E PRÉVIA DA PERÍCIA
     ================================================================= */

  function semBase(c) { return { ok: false, erro: "sem_atributo", mensagem: c.pericia.nome + " não tem atributo nem fórmula. Escolha um dos dois no modo edição." }; }

  function rolarPericia(ficha, pericia) {
    var c = compor(ficha, pericia);
    var uso = { pericia: pericia, atributo: c.atributo };
    var s = abrirSessao();
    var soma = paraOMotor(c);
    var sigla = c.atributo ? c.atributo.sigla : "";
    var r;
    if (c.formula) {
      r = D.formula(Object.assign(soma, {
        nome: c.rotulo, sigla: sigla, formula: c.formula, contagem: c.contagem,
        valorDe: leitorDe(ficha, c.atributo, uso), rolagemDe: rolagemPara(ficha, c.atributo, s, uso),
      }));
    } else {
      if (!c.atributo) return semBase(c);
      /* Uma regra pode trocar a contagem mesmo sem fórmula: ela conta os
         dados do atributo desta vez. */
      var a = c.contagem ? Object.assign({}, c.atributo, { contagem: c.contagem, dado: String(c.atributo.dado || "").replace(/^\s*-/, "") }) : c.atributo;
      var base = resultadoDoAtributo(ficha, a, s, uso);
      if (!base.ok) return { ok: false, erro: base.erro, mensagem: base.mensagem };
      if (base.repeticoes) return { ok: false, erro: "formula", mensagem: "A fórmula de " + c.atributo.nome + " repete a rolagem (X#…) e não dá um resultado só para " + pericia.nome + "." };
      /* O resultado do atributo é um valor fechado; bônus e dados da
         perícia entram depois, uma vez só. */
      r = {
        ok: true, erro: null, tipo: base.natural === undefined ? "soma" : "dependente", nome: c.rotulo, sigla: sigla,
        expressao: base.expressao, selecao: base.selecao || null, rolagens: base.rolagens,
        parcelas: [{ rotulo: base.tipo === "atributo" && !(base.parcelas || []).length ? "Dado (" + sigla + ")" : c.atributo.nome, valor: base.total, detalhe: base.tipo === "atributo" && !base.parcelas.length ? undefined : detalheDe(base) }],
        total: base.total,
      };
      if (base.natural !== undefined) r.natural = base.natural;
      if (base.marcas) r.marcas = base.marcas;
      if (base.fate) r.fate = true;
      D.somarComponentes(r, soma);
    }
    if (r.ok) {
      fecharSessao(s);
      r.notas = notasDe(c);
    }
    return r;
  }

  /* De onde veio o que não é da própria perícia, para o cartão. */
  function notasDe(c) {
    var n = [];
    if (c.origem.formula) n.push("Rolagem de “" + c.origem.formula + "”.");
    else if (c.origem.atributo && !c.formula) n.push("Atributo herdado de " + c.origem.atributo + ".");
    c.regras.forEach(function (r) {
      if (r.efeitos.length) n.push("Regra “" + r.nome + "”" + (r.origem ? " (" + r.origem + ")" : "") + ": " + r.efeitos.join("; ") + ".");
    });
    return n.concat(c.avisos);
  }

  function previaDaPericia(ficha, pericia, composta) {
    var c = composta || compor(ficha, pericia);
    if (c.formula) {
      var p = D.previaDaFormula(c.formula, leitorDe(ficha, c.atributo, { pericia: pericia, atributo: c.atributo }));
      if (p.ok && !p.dados) p = { ok: false, mensagem: "A fórmula precisa ter pelo menos um dado (por exemplo, 1d20)." };
      return p.ok ? { ok: true, texto: p.texto } : { ok: false, texto: "fórmula com erro", mensagem: p.mensagem };
    }
    if (!c.atributo) return { ok: false, texto: "sem dado", mensagem: "Sem atributo e sem fórmula." };
    return previaDoAtributo(ficha, c.contagem ? Object.assign({}, c.atributo, { contagem: c.contagem, dado: String(c.atributo.dado || "").replace(/^\s*-/, "") }) : c.atributo, { pericia: pericia });
  }

  /* A prévia de um texto ainda sendo digitado, no lugar certo:
     { atributo } para a fórmula de um atributo, { pericia } para a de uma
     perícia, ou nada para um padrão. */
  function previaDeTexto(ficha, texto, onde) {
    var o = onde || {};
    var vinculado = o.atributo || (o.pericia ? compor(ficha, o.pericia).atributo : lista(ficha.atributos)[0]);
    if (o.atributo) {
      var ciclo = cicloDe(ficha, Object.assign({}, o.atributo, { formula: texto }));
      if (ciclo) return { ok: false, mensagem: ciclo };
    }
    var p = D.previaDaFormula(texto, leitorDe(ficha, vinculado, { pericia: o.pericia }));
    if (p.ok && !p.dados) return { ok: false, mensagem: "A fórmula precisa ter pelo menos um dado (por exemplo, 1d20)." };
    return p;
  }

  /* =================================================================
     FÓRMULAS E REGRAS ESPALHADAS PELA FICHA
     ================================================================= */

  function donosDe(ficha) { return lista(ficha && ficha.atributos).concat(lista(ficha && ficha.pericias), padroesDe(ficha)); }

  function todasAsRegras(ficha) {
    return donosDe(ficha).reduce(function (l, d) { return l.concat(lista(d.regras).map(function (r) { return { dono: d, regra: r }; })); }, []);
  }

  /* Cada fórmula da ficha: a do dono, as que as regras dele usam e os
     valores dos ganhos da progressão. `lugar` é o endereço por id: a mesma
     fórmula em duas versões da ficha tem o mesmo. */
  function formulas(ficha) {
    var l = [];
    /* As rolagens dos campos personalizados (schema 40) também citam
       atributos: renomear a sigla leva junto. */
    lista(ficha && ficha.camposCustomizados).forEach(function (c) {
      if (c && c.natureza === "formula" && U.aparar(c.formula)) l.push({ dono: c, onde: c, chave: "formula", lugar: "campo|" + c.id });
    });
    donosDe(ficha).forEach(function (d) {
      if (U.aparar(d.formula)) l.push({ dono: d, onde: d, chave: "formula", lugar: "dono|" + d.id });
      lista(d.regras).forEach(function (r) {
        lista(r.ramos).forEach(function (x) { lista(x.efeitos).forEach(function (e) { if (e.tipo === "rolagem" && e.formula) l.push({ dono: d, onde: e, chave: "formula", lugar: ["regra", d.id, r.id, x.id, e.id].join("|") }); }); });
      });
    });
    return l.concat(formulasDaProgressao(ficha));
  }

  /* Um ganho que escreve TEXTO (num campo de anotação, na opção de um
     campo) não é fórmula: o @ dele é letra. */
  function formulasDaProgressao(ficha) {
    var P = global.RAMAProgressao;
    var m = ficha && ficha.progressao && ficha.progressao.modelo;
    var l = [];
    if (!m) return l;
    function ganhos(lst, dono, lugar) {
      lista(lst).forEach(function (g) {
        if (!g) return;
        var aqui = lugar + "|" + g.id;
        if (g.tipo === "escolha") lista(g.alternativas).forEach(function (a) { ganhos(a.ganhos, dono, aqui + "|" + a.id); });
        else (g.tipo === "distribuicao" ? lista(g.opcoes) : [g]).forEach(function (o) {
          if (!o || typeof o.valor !== "string" || o.valor.indexOf("@") < 0) return;
          var alvo = P && P.localDoAlvo ? P.localDoAlvo(ficha, o.alvo) : null;
          if (alvo && (alvo.tipo === "texto" || alvo.tipo === "opcao")) return;
          l.push({ dono: dono, onde: o, chave: "valor", lugar: aqui + (o === g ? "" : "|" + o.id) });
        });
      });
    }
    lista(m.eixos).forEach(function (e) {
      [].concat(lista(e.etapas), lista(e.repeticoes)).forEach(function (x) {
        ganhos(x.ganhos, { id: x.id, nome: "Progressão: " + (x.nome || e.nome) }, "prog|" + e.id + "|" + x.id);
      });
    });
    lista(m.melhorias).forEach(function (x) { ganhos(x.ganhos, { id: x.id, nome: "Progressão: " + x.nome }, "prog|" + x.id); });
    return l;
  }

  /* =================================================================
     DE QUEM É CADA REFERÊNCIA
     -----------------------------------------------------------------
     "@FOR" é um nome, e nomes mudam de dono: renomear, repetir, trocar a
     ordem ou excluir um atributo pode fazer o mesmo texto valer outro.
     Aqui a referência é lida como a IDENTIDADE (o id) que ela tem numa
     versão da ficha e reescrita com os nomes de outra. Quem lê e quem
     escreve usa a mesma ordem do interpretador (acharAtributo): sigla,
     nome, @ATRIBUTO e, por fim, os eixos e contadores da progressão.
     ================================================================= */

  function nomesDe(ficha) {
    function item(id, x) { return { id: id, sigla: U.aparar(x.sigla), nome: U.aparar(x.nome), ks: U.chaveDeBusca(x.sigla), kn: U.chaveDeBusca(x.nome) }; }
    var m = ficha && ficha.progressao && ficha.progressao.modelo;
    return {
      atributos: lista(ficha && ficha.atributos).filter(Boolean).map(function (a) { return item(a.id, a); }),
      progressao: m ? lista(m.eixos).map(function (e) { return item("eixo:" + e.id, e); }).concat(lista(m.contadores).map(function (c) { return item("contador:" + c.id, c); })) : [],
    };
  }
  function mesmosNomes(a, b) { return U.iguais(a, b); }

  var VINCULADO = { id: "@atributo", sigla: "ATRIBUTO", nome: "ATRIBUTO", ks: "atributo", kn: "atributo" };
  function donoDe(tab, nome) {
    var k = U.chaveDeBusca(nome);
    if (!k) return null;
    function em(l) { return l.filter(function (x) { return x.ks === k; })[0] || l.filter(function (x) { return x.kn === k; })[0]; }
    return em(tab.atributos) || (k === VINCULADO.ks ? VINCULADO : null) || em(tab.progressao) || null;
  }
  /* Como citar este id nesta versão: pela sigla ou pelo nome, na ordem
     pedida. Vazio se nenhum dos dois chega até ele (já são de outro). */
  function nomesPara(tab, id, peloNome) {
    var x = tab.atributos.concat(tab.progressao).filter(function (y) { return y.id === id; })[0];
    if (!x) return [];
    return (peloNome ? [x.nome, x.sigla] : [x.sigla, x.nome]).filter(function (n) { var d = n && !/[{}]/.test(n) ? donoDe(tab, n) : null; return d && d.id === id; });
  }
  function nomePara(tab, id, peloNome) { return nomesPara(tab, id, peloNome)[0] || null; }

  /* O texto escrito com os nomes `de`, reescrito com os nomes `para`. Só
     muda a referência que deixaria de valer quem vale. A que não tem mais
     a quem apontar fica como está, e vem em `perdidas`.

     Um nome maior pode passar do limite de caracteres do lugar: aí as
     referências trocadas usam a forma mais curta do MESMO atributo (a
     sigla), depois todas. Se nem assim couber, `longa` diz o tamanho — e
     o texto volta inteiro, nunca cortado.

     `final`: o texto já passou por outra troca (a mescla) e é o que vai
     ser gravado. O tamanho é conferido mesmo que esta não mude nada. */
  function traduzir(texto, de, para, limite, final) {
    var perdidas;
    function menor(l) { return l.slice().sort(function (a, b) { return D.escreverReferencia(a).length - D.escreverReferencia(b).length; })[0]; }
    function escrever(enxuta) {
      perdidas = [];
      return D.mapearReferencias(texto, function (nome, i) {
        var dono = donoDe(de, nome);
        if (!dono) return null;
        var agora = donoDe(para, nome), fica = !!agora && agora.id === dono.id;
        if (fica && enxuta < 2) return null;
        var nomes = nomesPara(para, dono.id, dono.ks !== U.chaveDeBusca(nome));
        if (nomes.length) return enxuta ? menor(nomes) : nomes[0];
        if (!fica && dono !== VINCULADO) perdidas.push({ nome: nome, i: i, dono: dono, agora: agora });
        return null;
      }, enxuta > 0);
    }
    var t = escrever(0), inteira = t;
    for (var n = 1; limite && n < 3 && t.length > limite && (final || inteira !== texto); n++) t = escrever(n);
    var longa = limite && (final || t !== texto) && t.length > limite ? { tamanho: inteira.length, limite: limite } : null;
    return { texto: t, perdidas: perdidas, longa: longa };
  }
  /* Uma fórmula que já não valia (grande demais, ou escrita pela metade)
     não vira um problema NOVO por causa de uma troca de nomes: as
     referências dela acompanham, e nada mais fica preso por ela. */
  function valia(texto) { return D.lerFormula(texto).ok; }

  /* O que reescrever todas as fórmulas da ficha faria, sem mexer nela:
     { mudancas: [{ x, texto }], perdidas, longas }. `quais` separa só
     uma parte delas (daProgressao e o contrário); `de` pode ser uma função
     do lugar, quando as fórmulas foram escritas em momentos diferentes (o
     rascunho de um modelo). */
  function daProgressao(x) { return x.lugar.indexOf("prog|") === 0; }
  function nomesNo(de, lugar) { return typeof de === "function" ? de(lugar) : de; }
  function planejar(ficha, de, para, quais) {
    var plano = { mudancas: [], perdidas: [], longas: [] };
    if (mesmosNomes(de, para)) return plano;
    formulas(ficha).filter(quais || Boolean).forEach(function (x) {
      var r = traduzir(x.onde[x.chave], nomesNo(de, x.lugar), para, D.MAX_FORMULA);
      if (r.texto !== x.onde[x.chave]) plano.mudancas.push({ x: x, texto: r.texto });
      if (r.longa && valia(x.onde[x.chave])) plano.longas.push(Object.assign({ em: x.dono.nome, lugar: x.lugar, texto: x.onde[x.chave] }, r.longa));
      r.perdidas.forEach(function (p) { plano.perdidas.push(Object.assign({ em: x.dono.nome, lugar: x.lugar, texto: r.texto }, p)); });
    });
    return plano;
  }
  /* Reescreve todas ou nenhuma: com uma que não cabe no próprio limite,
     a ficha fica como estava. Devolve o plano. */
  function reescrever(ficha, de, para, quais) {
    var plano = planejar(ficha, de, para, quais);
    if (!plano.longas.length) plano.mudancas.forEach(function (m) { m.x.onde[m.x.chave] = m.texto; });
    return plano;
  }
  /* O atributo, eixo ou contador que um id de nomesDe() quer dizer: o
     objeto vivo da ficha (com `nome` e `sigla`), ou null. */
  function componente(ficha, id) {
    var a = U.porId(lista(ficha && ficha.atributos), id);
    if (a) return a;
    var m = ficha && ficha.progressao && ficha.progressao.modelo, c = /^(eixo|contador):(.+)$/.exec(String(id || ""));
    return (m && c && U.porId(lista(c[1] === "eixo" ? m.eixos : m.contadores), c[2])) || null;
  }
  function explicarLonga(l) {
    return "“" + l.em + "” passaria a ter " + l.tamanho + " caracteres, e o limite ali é " + l.limite + ".";
  }

  /* As referências que um atributo disputa com outro (sigla ou nome
     repetido): cada uma com quem ela vale agora e quem mais atende por
     ela. É o que a tela mostra antes de qualquer mudança de vínculo. */
  function emDuvida(ficha, id) {
    var tab = nomesDe(ficha), saida = [];
    formulas(ficha).forEach(function (x) {
      D.mapearReferencias(x.onde[x.chave], function (nome, i) {
        var k = U.chaveDeBusca(nome);
        var atendem = tab.atributos.filter(function (a) { return a.ks === k || a.kn === k; });
        if (atendem.length > 1 && atendem.some(function (a) { return a.id === id; })) saida.push({ em: x.dono.nome, lugar: x.lugar, i: i, nome: nome, texto: x.onde[x.chave], dono: donoDe(tab, nome).id, atendem: atendem });
        return null;
      });
    });
    return saida;
  }
  /* A i-ésima referência de uma fórmula passa a ser deste atributo.
     false se nenhum nome chega até ele, ou se a fórmula não caberia. */
  function apontar(ficha, lugar, i, id) {
    var x = formulas(ficha).filter(function (y) { return y.lugar === lugar; })[0];
    var tab = nomesDe(ficha), novo = nomePara(tab, id);
    if (!x || !novo) return false;
    var t = D.mapearReferencias(x.onde[x.chave], function (nome, n) { return n === i ? novo : null; });
    if (t.length > D.MAX_FORMULA) t = encurtar(t, tab);
    if (t.length > D.MAX_FORMULA) return false;
    x.onde[x.chave] = t;
    return true;
  }
  /* "@FOR", ou "@{Força}" quando a sigla é de outro. */
  function referenciaPara(ficha, a) {
    return D.escreverReferencia(nomePara(nomesDe(ficha), a.id) || a.sigla || a.nome);
  }

  /* Quem já atende por este nome ou sigla, além do próprio: outro
     atributo, um eixo ou contador da progressão, ou o @ATRIBUTO. */
  function quemAtende(ficha, id, texto) {
    var k = U.chaveDeBusca(texto), tab = nomesDe(ficha);
    if (!k) return null;
    function acha(l, tipo) {
      var x = l.filter(function (y) { return y.id !== id && (y.ks === k || y.kn === k); })[0];
      return x ? { tipo: tipo, id: x.id, nome: x.nome || x.sigla, por: x.ks === k ? "sigla" : "nome" } : null;
    }
    return acha(tab.atributos, "atributo") || (k === VINCULADO.ks ? { tipo: "vinculado", id: VINCULADO.id, nome: "atributo vinculado", por: "nome" } : null) || acha(tab.progressao, "progressao");
  }

  /* Os atributos, eixos e contadores que atendem pelo mesmo nome que outro
     (ou que @ATRIBUTO): [{ marca, chave, ids, leve }]. Dois eixos podem ter
     o mesmo NOME (só a sigla é única no modelo): essa é `leve`, e só
     importa se uma fórmula ficar sem como dizer de qual fala. */
  function colisoes(tab) {
    var saida = [], todos = tab.atributos.concat(tab.progressao), na = tab.atributos.length;
    todos.forEach(function (a, i) {
      function bate(b) { return [a.ks, a.kn].filter(function (k, n, l) { return k && l.indexOf(k) === n && (k === b.ks || k === b.kn); }); }
      todos.slice(i + 1).concat(i < na ? [VINCULADO] : []).forEach(function (b) {
        bate(b).forEach(function (k) { saida.push({ marca: [k].concat([a.id, b.id].sort()).join("|"), chave: k, ids: [a.id, b.id], leve: i >= na && !(a.ks === k && b.ks === k) }); });
      });
    });
    return saida;
  }

  /* As referências sem dono que um atributo novo, ou renomeado, adotaria:
     o texto já estava lá, parado, e passaria a valer este. */
  function adotadas(antes, depois, id) {
    return adocoes(antes, depois).filter(function (a) { return a.dono.id === id; }).map(function (a) { return a.em; }).filter(function (x, i, l) { return l.indexOf(x) === i; });
  }
  /* O mesmo, de quem quer que seja: [{ em, nome, dono }]. */
  function adocoes(antes, depois, quais) {
    var de = nomesDe(antes), para = nomesDe(depois), saida = [];
    formulas(antes).filter(quais || Boolean).forEach(function (x) {
      D.mapearReferencias(x.onde[x.chave], function (nome) {
        var d = donoDe(de, nome) ? null : donoDe(para, nome);
        if (d && !saida.some(function (y) { return y.em === x.dono.nome && y.dono.id === d.id; })) saida.push({ em: x.dono.nome, nome: nome, dono: d });
        return null;
      });
    });
    return saida;
  }

  /* -------- uma troca que precisa da pessoa --------
     Cada fórmula que a troca de nomes não consegue levar sozinha, com o
     que a tela mostra: o texto e a conta de antes, quem saiu, quem tomou o
     nome. `escolhas[i]` responde a i-ésima referência perdida:
       { tipo: "atributo", id }   passa a valer este
       { tipo: "numero" }         o número que ela valia
       { tipo: "depois" }         um nome que não é de ninguém: não rola
     ou { texto } escreve a fórmula de novo, inteira. */
  function pendencia(x, texto, de, para, antes, donos, r) {
    var i = 0;
    return {
      em: x.dono.nome, lugar: x.lugar, limite: D.MAX_FORMULA, de: de, texto: texto, antes: antes, longa: r.longa,
      perdidas: r.perdidas.map(function (p) { return { n: i++, i: p.i, nome: p.nome, dono: Object.assign({}, p.dono, donos[p.dono.id] || {}), agora: p.agora }; }),
    };
  }
  function nomeLivre(tab, dono, escrito) {
    if (escrito && !/[{}]/.test(escrito) && !donoDe(tab, escrito)) return escrito;
    var base = (dono.nome || dono.sigla || "atributo").replace(/[{}]/g, "");
    for (var n = 0; ; n++) {
      var t = base + (n === 0 ? "" : n === 1 ? " (excluído)" : " (excluído " + n + ")");
      if (!donoDe(tab, t)) return t;
    }
  }
  /* A fórmula com as respostas, nos nomes `para`. A referência ainda sem
     resposta conta como "depois". */
  function textoCom(p, para, escolhas) {
    var porI = {}, perdidas = p.perdidas, l = escolhas || [];
    perdidas.forEach(function (x, n) { porI[x.i] = { p: x, e: l[n] || { tipo: "depois" } }; });
    function nome(texto, i) {
      var r = porI[i];
      if (r) {
        if (r.e.tipo === "numero") return { literal: r.p.dono.valor < 0 ? "(" + r.p.dono.valor + ")" : String(r.p.dono.valor) };
        return (r.e.tipo === "atributo" && nomePara(para, r.e.id)) || nomeLivre(para, r.p.dono, r.p.nome);
      }
      var dono = donoDe(p.de, texto), agora = dono && donoDe(para, texto);
      return !dono || (agora && agora.id === dono.id) ? null : nomePara(para, dono.id, dono.ks !== U.chaveDeBusca(texto));
    }
    var t = D.mapearReferencias(p.texto, nome);
    /* Só escrita: a mesma conta, com cada nome na forma mais curta. */
    return t.length > p.limite ? encurtar(t, para) : t;
  }
  function encurtar(texto, tab) {
    return D.mapearReferencias(texto, function (nome) {
      var d = donoDe(tab, nome), l = d ? nomesPara(tab, d.id) : [];
      return l.sort(function (a, b) { return D.escreverReferencia(a).length - D.escreverReferencia(b).length; })[0] || null;
    }, true);
  }
  function valoresDe(ficha) {
    var v = {}, P = global.RAMAProgressao, b = ficha && ficha.progressao;
    lista(ficha && ficha.atributos).forEach(function (a) { v[a.id] = { nome: a.nome, sigla: a.sigla, valor: U.inteiro(a.valor, 0) }; });
    if (P && b && b.modelo && b.estado) P.referencias(ficha).forEach(function (r) { v[r.tipo + ":" + r.id] = { nome: r.nome, sigla: r.sigla, valor: r.valor }; });
    return v;
  }
  /* Uma mudança desta ficha (remover, mover): `antes` e `depois` são duas
     versões dela, com as mesmas fórmulas. */
  function pendenciasDaTroca(antes, depois) { return pendentes(antes, antes, nomesDe(antes), nomesDe(depois)); }
  function pendentes(onde, antes, escritas, para, quais) {
    var donos = valoresDe(antes), era = nomesDe(antes);
    return formulas(onde).filter(quais || Boolean).map(function (x) {
      var de = nomesNo(escritas, x.lugar), t = x.onde[x.chave], r = traduzir(t, de, para, D.MAX_FORMULA);
      if (r.longa && !valia(t)) r.longa = null;
      return r.perdidas.length || r.longa ? pendencia(x, t, de, para, { ficha: antes, texto: traduzir(t, de, era).texto }, donos, r) : null;
    }).filter(Boolean);
  }
  /* Um modelo de progressão que muda. `depois` já tem o modelo novo, com
     as fórmulas DELE escritas nos nomes `deModelo` (os do rascunho do
     editor); as do resto da ficha ainda falam com os nomes de `antes`. */
  function pendenciasDoModelo(antes, depois, deModelo) {
    var para = nomesDe(depois);
    return pendentes(depois, antes, nomesDe(antes), para, function (x) { return !daProgressao(x); }).concat(pendentes(depois, antes, deModelo || para, para, daProgressao));
  }

  /* -------- na mescla (js/sync.js) --------
     As três versões passam a falar com os mesmos nomes, um por atributo
     que exista em QUALQUER uma delas, e só então as fórmulas são
     comparadas. Assim renomear de um lado e escrever uma fórmula do outro
     não brigam, um conflito de verdade mostra os dois textos com a mesma
     sigla, e a referência a quem saiu, ou perdeu o nome, continua sabendo
     de quem é.

     Depois das escolhas, `pendenciasDaMescla` diz o que só a pessoa pode
     decidir (null quando nada), e `finalizarMescla` escreve as fórmulas
     com os nomes que ficaram. Quem finaliza sem perguntar recebe o lado
     seguro: a fórmula não rola, em vez de valer outro atributo, e a
     renomeação que repetiria um nome não entra. */
  function prepararMescla(base, local, servidor, mesclarNomes) {
    var nomes = { base: nomesDe(base), local: nomesDe(local), servidor: nomesDe(servidor) };
    if (mesmosNomes(nomes.base, nomes.local) && mesmosNomes(nomes.base, nomes.servidor)) return null;
    var fichas = { base: base, local: local, servidor: servidor };
    var saida = { nomes: nomes, fichas: fichas, textos: {}, valiam: {}, prontas: Object.create(null), donos: Object.assign(valoresDe(base), valoresDe(servidor), valoresDe(local)) };
    saida.para = nomesUnicos(nomesDe(mesclarNomes()), [nomes.local, nomes.servidor, nomes.base]);
    ["base", "local", "servidor"].forEach(function (lado) {
      var f = saida[lado] = copia(fichas[lado] || {}), t = saida.textos[lado] = Object.create(null), v = saida.valiam[lado] = Object.create(null);
      formulas(f).forEach(function (x) { v[x.lugar] = valia(x.onde[x.chave]); t[x.lugar] = x.onde[x.chave] = traduzir(x.onde[x.chave], nomes[lado], saida.para).texto; });
    });
    return saida;
  }
  /* A tabela em que todo id tem um nome só dele. */
  function nomesUnicos(tab, outras) {
    ["atributos", "progressao"].forEach(function (k) {
      outras.forEach(function (o) {
        o[k].forEach(function (x) { if (!tab[k].some(function (y) { return y.id === x.id; })) tab[k].push(Object.assign({}, x)); });
      });
    });
    tab.atributos.concat(tab.progressao).forEach(function (x) {
      if (nomePara(tab, x.id)) return;
      var era = outras.map(function (o) { return o.atributos.concat(o.progressao).filter(function (y) { return y.id === x.id; })[0]; }).filter(function (y) { return y && y.sigla && y.ks !== x.ks; })[0];
      var base = (x.nome || x.sigla).replace(/[{}]/g, "") + (era ? " (era " + era.sigla.replace(/[{}]/g, "") + ")" : "");
      for (var n = 1; ; n++) {
        x.nome = base + (n > 1 ? " " + n : "");
        x.kn = U.chaveDeBusca(x.nome);
        if (nomePara(tab, x.id)) return;
      }
    });
    return tab;
  }
  /* Os nomes repetidos que a mescla criou, e os antigos que ela não
     consegue mais distinguir. */
  function colisoesDaMescla(ficha, preparo) {
    var fim = nomesDe(ficha), ja = Object.create(null);
    colisoes(preparo.nomes.base).concat(colisoes(preparo.nomes.servidor)).forEach(function (c) { ja[c.marca] = true; });
    var todas = colisoes(fim), presos = Object.create(null);
    perdidasDaMescla(ficha, preparo, fim).forEach(function (p) { p.r.perdidas.forEach(function (x) { if (componente(ficha, x.dono.id)) presos[x.dono.id] = true; }); });
    return todas.filter(function (c) { return (!ja[c.marca] && !c.leve) || presos[c.ids[0]] || presos[c.ids[1]]; });
  }
  function perdidasDaMescla(ficha, preparo, fim) {
    return formulas(ficha).map(function (x) {
      if (preparo.prontas[x.lugar] !== undefined) return null;
      var t = x.onde[x.chave], r = traduzir(t, preparo.para, fim, D.MAX_FORMULA, true);
      /* Só é problema desta mescla a que valia em algum aparelho. */
      if (r.longa && !["base", "local", "servidor"].some(function (lado) { return preparo.textos[lado][x.lugar] === t && preparo.valiam[lado][x.lugar]; })) r.longa = null;
      /* Quem excluiu o atributo já foi avisado de que ESTA fórmula
         pararia de rolar: se ela é a que esse lado tinha, e continua sem
         ninguém com aquele nome, não há o que perguntar. */
      r.perdidas = r.perdidas.filter(function (p) {
        return p.agora || !["local", "servidor"].some(function (lado) {
          var n = preparo.nomes[lado];
          return preparo.textos[lado][x.lugar] === t && !n.atributos.concat(n.progressao).some(function (y) { return y.id === p.dono.id; });
        });
      });
      return { x: x, texto: t, r: r };
    }).filter(Boolean);
  }
  function pendenciasDaMescla(ficha, preparo) {
    if (!preparo) return null;
    var c = colisoesDaMescla(ficha, preparo);
    if (c.length) {
      var ids = [];
      c.forEach(function (x) { x.ids.forEach(function (id) { if (ids.indexOf(id) < 0 && componente(ficha, id)) ids.push(id); }); });
      return { colisoes: c, ids: ids };
    }
    var fim = nomesDe(ficha);
    var l = perdidasDaMescla(ficha, preparo, fim).filter(function (p) { return p.r.perdidas.length || p.r.longa; }).map(function (p) {
      var lado = ["local", "servidor", "base"].filter(function (k) { return preparo.textos[k][p.x.lugar] === p.texto; })[0] || "local";
      var f = preparo.fichas[lado], cru = formulas(f).filter(function (y) { return y.lugar === p.x.lugar; })[0];
      var item = pendencia(p.x, p.texto, preparo.para, fim, { ficha: f, texto: cru ? cru.onde[cru.chave] : p.texto }, preparo.donos, p.r);
      /* O nome como quem escreveu a fórmula o escreveu. */
      if (cru) D.mapearReferencias(cru.onde[cru.chave], function (nome, i) { item.perdidas.forEach(function (x) { if (x.i === i) { x.nome = nome; x.agora = donoDe(fim, nome); } }); return null; });
      return item;
    });
    /* A perícia ligada aqui a um atributo que saiu do outro lado. */
    var ha = lista(ficha.atributos).map(function (a) { return a.id; });
    var v = lista(ficha.pericias).filter(function (p) { return p.atributoId && ha.indexOf(p.atributoId) < 0 && preparo.donos[p.atributoId]; })
      .map(function (p) { return { id: p.id, em: p.nome, dono: Object.assign({ id: p.atributoId }, preparo.donos[p.atributoId]) }; });
    return l.length || v.length ? { formulas: l, vinculos: v } : null;
  }
  function finalizarMescla(ficha, preparo) {
    /* Sem resposta para um nome repetido: vale o nome do servidor. */
    for (var n = 0; n < 50; n++) {
      var c = colisoesDaMescla(ficha, preparo)[0];
      if (!c) break;
      var doServidor = preparo.nomes.servidor.atributos.concat(preparo.nomes.servidor.progressao);
      function noServidor(id) { return doServidor.filter(function (y) { return y.id === id; })[0]; }
      var qual = c.ids.filter(function (id) { return componente(ficha, id); }).reverse().filter(function (id) {
        var s = noServidor(id), x = componente(ficha, id);
        return !s || s.sigla !== x.sigla || s.nome !== x.nome;
      })[0] || (componente(ficha, c.ids[1]) ? c.ids[1] : c.ids[0]);
      var a = componente(ficha, qual), la = noServidor(qual);
      if (n < 25 && la && (la.sigla !== a.sigla || la.nome !== a.nome)) { a.sigla = la.sigla; a.nome = la.nome; }
      else { a.sigla = (a.sigla.slice(0, 4) + (n + 2)).toUpperCase(); a.nome = a.nome.slice(0, 34) + " " + (n + 2); }
    }
    var resto = pendenciasDaMescla(ficha, preparo), fim = nomesDe(ficha), perdidas = [], porLugar = Object.create(null);
    lista(resto && resto.formulas).forEach(function (p) {
      porLugar[p.lugar] = p;
      p.perdidas.forEach(function (x) { perdidas.push(Object.assign({ em: p.em, lugar: p.lugar, texto: p.antes.texto }, x)); });
      if (p.longa && !p.perdidas.length) perdidas.push(Object.assign({ em: p.em, lugar: p.lugar, texto: p.texto }, p.longa));
    });
    lista(resto && resto.vinculos).forEach(function (v) { perdidas.push({ em: v.em, vinculo: v.id, dono: v.dono }); });
    formulas(ficha).forEach(function (x) {
      var p = porLugar[x.lugar];
      x.onde[x.chave] = preparo.prontas[x.lugar] !== undefined ? preparo.prontas[x.lugar] : p && p.perdidas.length ? textoCom(p, fim, []) : traduzir(x.onde[x.chave], preparo.para, fim, D.MAX_FORMULA, true).texto;
    });
    return perdidas;
  }
  /* As fórmulas de `ficha` que não cabem no limite e que em `antes` ainda
     valiam (ou não existiam): o que uma gravação não pode levar. */
  function grandesDemais(ficha, antes) {
    var era = Object.create(null);
    formulas(antes).forEach(function (x) { era[x.lugar] = x.onde[x.chave]; });
    return formulas(ficha).filter(function (x) { return x.onde[x.chave].length > D.MAX_FORMULA && (era[x.lugar] === undefined || valia(era[x.lugar])); })
      .map(function (x) { return { em: x.dono.nome, lugar: x.lugar, tamanho: x.onde[x.chave].length, limite: D.MAX_FORMULA }; });
  }
  function oQueE(id) { return /^eixo:/.test(id) ? "eixo" : /^contador:/.test(id) ? "contador" : "atributo"; }
  function explicarPerdida(p) {
    if (p.tamanho) return explicarLonga(p);
    var era = p.dono.nome || p.dono.sigla, tipo = oQueE(p.dono.id);
    if (p.vinculo) return "“" + p.em + "” usa " + era + ", e esse atributo não está mais na ficha.";
    return "“" + p.em + "” cita @" + p.nome + ", que era de " + era + ". " +
      (p.agora ? "Agora @" + p.nome + " é de " + (p.agora.nome || p.agora.sigla) + ", outro " + oQueE(p.agora.id) + "." : "Esse " + tipo + " não está mais na ficha, e a fórmula não rola assim.");
  }

  function cadaCondicao(c, fn) { if (!c) return; if (Array.isArray(c.itens)) c.itens.forEach(function (x) { cadaCondicao(x, fn); }); else fn(c); }

  /* As regras cujas condições consultam um item (atributo, campo,
     perícia): para avisar antes de excluí-lo. */
  function regrasQueConsultam(ficha, id) {
    return todasAsRegras(ficha).filter(function (x) {
      var achou = false;
      x.regra.ramos.forEach(function (r) { cadaCondicao(r.condicao, function (c) { if (c.alvo === id || c.valor === id) achou = true; }); });
      return achou;
    }).map(function (x) { return x.regra; });
  }

  /* =================================================================
     DUPLICAR
     -----------------------------------------------------------------
     Ids novos em tudo, e os vínculos ENTRE as partes copiadas passam a
     apontar para a cópia. O que aponta para fora continua igual.
     ================================================================= */

  function comIdsNovos(valor) {
    var novo = copia(valor);
    var mapa = Object.create(null);
    (function juntarIds(x) {
      if (!x || typeof x !== "object") return;
      if (!Array.isArray(x) && typeof x.id === "string" && x.id) mapa[x.id] = U.uuid();
      Object.keys(x).forEach(function (k) { juntarIds(x[k]); });
    })(novo);
    (function trocar(x) {
      if (!x || typeof x !== "object") return;
      Object.keys(x).forEach(function (k) {
        if (typeof x[k] === "string" && mapa[x[k]]) x[k] = mapa[x[k]];
        else trocar(x[k]);
      });
    })(novo);
    return novo;
  }

  function nomeDaCopia(usados, nome) {
    var base = nome.replace(/ \(cópia(?: \d+)?\)$/, "");
    for (var n = 1; ; n++) {
      var t = (base + (n === 1 ? " (cópia)" : " (cópia " + n + ")")).slice(0, 60);
      if (usados.indexOf(t) < 0) return t;
    }
  }

  function duplicarPericia(ficha, p, comSubs) {
    var partes = [p].concat(comSubs ? subsDe(ficha, p) : []);
    var novas = comIdsNovos(partes);
    /* O que uma aquisição da progressão concedeu fica só na original: a
       cópia não é dela, e desfazer a aquisição não a alcançaria. */
    novas.forEach(function (n) {
      if (Array.isArray(n.regras)) { n.regras = n.regras.filter(function (r) { return !r.sempre; }); if (!n.regras.length) delete n.regras; }
    });
    novas[0].nome = nomeDaCopia(lista(ficha.pericias).map(function (x) { return x.nome; }), p.nome);
    ficha.pericias.splice.apply(ficha.pericias, [ficha.pericias.indexOf(partes[partes.length - 1]) + 1, 0].concat(novas));
    return novas[0];
  }

  function duplicarRegra(regras, r) {
    var nova = comIdsNovos(r);
    nova.nome = nomeDaCopia(regras.map(function (x) { return x.nome; }), r.nome);
    regras.splice(regras.indexOf(r) + 1, 0, nova);
    return nova;
  }

  /* =================================================================
     SUBPERÍCIAS
     ================================================================= */

  function novaSubpericia(principal) {
    return { id: U.uuid(), natureza: "dependente", nome: "Nova subperícia", paiId: principal.id, atributoId: null, bonus: 0, bonusTemporario: 0, dadosExtras: [], formula: "", contagem: "soma" };
  }

  /* A subperícia vira uma perícia independente rolando o MESMO que antes:
     o que ela herdava da principal passa a ser dela. */
  function tornarIndependente(ficha, sub) {
    var pai = principalDe(ficha, sub);
    if (!pai) return sub;
    var m = { bonus: modo(sub, "bonus"), dados: modo(sub, "dados"), regras: modo(sub, "regras") };
    var modos = {};
    var fonteDaFormula = modo(sub, "formula") === "herdar" ? pai : sub;
    if (modo(fonteDaFormula, "formula") === "propria") modos.formula = "propria";
    if (modo(sub, "atributo") === "herdar") sub.atributoId = pai.atributoId;
    sub.formula = fonteDaFormula.formula;
    sub.contagem = fonteDaFormula.contagem;
    if (m.bonus !== "substituir") {
      var proprio = m.bonus === "somar";
      sub.bonus = U.inteiro(pai.bonus, 0) + (proprio ? U.inteiro(sub.bonus, 0) : 0);
      sub.bonusTemporario = U.inteiro(pai.bonusTemporario, 0) + (proprio ? U.inteiro(sub.bonusTemporario, 0) : 0);
    }
    if (m.bonus === "substituir" || modo(pai, "bonus") === "substituir") modos.bonus = "substituir";
    if (m.dados !== "substituir") sub.dadosExtras = comIdsNovos(lista(pai.dadosExtras)).concat(m.dados === "somar" ? lista(sub.dadosExtras) : []);
    if (m.dados === "substituir" || modo(pai, "dados") === "substituir") modos.dados = "substituir";
    if (m.regras !== "substituir") {
      var daqui = lista(pai.regras).filter(function (r) { return lista(sub.semRegras).indexOf(r.id) < 0; });
      sub.regras = comIdsNovos(daqui).concat(lista(sub.regras));
    }
    if (m.regras === "substituir" || modo(pai, "regras") === "substituir") modos.regras = "substituir";
    sub.campos = Object.assign({}, pai.campos || {}, sub.campos || {});
    ["padroes", "semPadroes", "semRegras"].forEach(function (k) {
      sub[k] = lista(sub[k]).concat(lista(pai[k])).filter(semRepetir);
      if (k === "semPadroes") sub[k] = sub[k].filter(function (id) { return lista(sub.padroes).indexOf(id) < 0; });
      if (!sub[k].length) delete sub[k];
    });
    if (!Object.keys(sub.campos).length) delete sub.campos;
    if (!lista(sub.regras).length) delete sub.regras;
    if (Object.keys(modos).length) sub.modos = modos; else delete sub.modos;
    delete sub.paiId;
    return sub;
  }

  /* =================================================================
     PADRÕES
     ================================================================= */

  /* Um padrão novo com o que a perícia tem de próprio (cópia). */
  function padraoDaPericia(p, nome) {
    return normalizarPadrao({ nome: nome || p.nome, formula: p.formula, contagem: p.contagem, bonus: p.bonus, dadosExtras: comIdsNovos(lista(p.dadosExtras)), regras: comIdsNovos(lista(p.regras)) });
  }

  /* Copia o conteúdo do padrão para a perícia e solta o vínculo: daí em
     diante, mudar um não muda o outro. */
  function copiarPadrao(ficha, p, padrao) {
    if (padrao.formula && !U.aparar(p.formula)) { p.formula = padrao.formula; p.contagem = padrao.contagem; }
    p.bonus = U.inteiro(p.bonus, 0) + padrao.bonus;
    p.dadosExtras = lista(p.dadosExtras).concat(comIdsNovos(padrao.dadosExtras));
    if (padrao.regras.length) p.regras = comIdsNovos(padrao.regras).concat(lista(p.regras));
    p.padroes = lista(p.padroes).filter(function (id) { return id !== padrao.id; });
    if (!p.padroes.length) delete p.padroes;
    if (padrao.todas) p.semPadroes = lista(p.semPadroes).concat([padrao.id]).filter(semRepetir);
    return p;
  }

  function garantirTestes(ficha) {
    if (!ficha.testes || typeof ficha.testes !== "object") ficha.testes = {};
    if (!Array.isArray(ficha.testes.campos)) ficha.testes.campos = [];
    if (!Array.isArray(ficha.testes.padroes)) ficha.testes.padroes = [];
    return ficha.testes;
  }

  global.RAMATestes = {
    MAX: MAX, TIPOS_DE_CAMPO: TIPOS_DE_CAMPO, COMPARACOES: COMPARACOES, SEM_VALOR: SEM_VALOR, FONTES: FONTES, EFEITOS: EFEITOS,
    ROTULOS_DE_CONTAGEM: ROTULOS_DE_CONTAGEM,
    normalizarTestes: normalizarTestes, normalizarRegras: normalizarRegras, normalizarRegra: normalizarRegra, normalizarCampo: normalizarCampo,
    normalizarPadrao: normalizarPadrao, extrasDaPericia: extrasDaPericia, ligar: ligar, valorDoTipo: valorDoTipo, valorDeComponente: valorDeComponente,
    garantirTestes: garantirTestes, camposDe: camposDe, padroesDe: padroesDe, valorDoCampo: valorDoCampo,
    tipoDaCondicao: tipoDaCondicao, avaliarCondicao: avaliarCondicao, ramoQueVale: ramoQueVale,
    descreverCondicao: descreverCondicao, descreverEfeito: descreverEfeito, explicarRegra: explicarRegra,
    principalDe: principalDe, subsDe: subsDe, rotulo: rotulo, agrupar: agrupar, modo: modo, padroesQueValem: padroesQueValem, regrasDe: regrasDe,
    compor: compor, comporAtributo: comporAtributo, bonusTotal: bonusTotal, dadosDaComposicao: dadosDaComposicao,
    acharAtributo: acharAtributo, contagemDoDado: contagemDoDado, cicloDe: cicloDe, ultimoDe: ultimoDe, esquecerUltimos: esquecerUltimos,
    rolarAtributo: rolarAtributo, previaDoAtributo: previaDoAtributo, rolarFormula: rolarFormula, previaDaFormula: previaDaFormula, rolarPericia: rolarPericia, previaDaPericia: previaDaPericia, previaDeTexto: previaDeTexto,
    nomesDe: nomesDe, reescrever: reescrever, traduzir: traduzir, emDuvida: emDuvida, apontar: apontar, referenciaPara: referenciaPara, quemAtende: quemAtende, donoDe: donoDe,
    planejar: planejar, colisoes: colisoes, pendenciasDaTroca: pendenciasDaTroca, textoCom: textoCom, adotadas: adotadas,
    prepararMescla: prepararMescla, pendenciasDaMescla: pendenciasDaMescla, finalizarMescla: finalizarMescla, explicarPerdida: explicarPerdida, explicarLonga: explicarLonga,
    formulas: formulas, daProgressao: daProgressao, componente: componente, oQueE: oQueE, grandesDemais: grandesDemais, valoresDe: valoresDe, adocoes: adocoes, pendenciasDoModelo: pendenciasDoModelo, todasAsRegras: todasAsRegras, regrasQueConsultam: regrasQueConsultam,
    comIdsNovos: comIdsNovos, duplicarPericia: duplicarPericia, duplicarRegra: duplicarRegra,
    novaSubpericia: novaSubpericia, tornarIndependente: tornarIndependente, padraoDaPericia: padraoDaPericia, copiarPadrao: copiarPadrao,
  };
})(typeof window !== "undefined" ? window : globalThis);
