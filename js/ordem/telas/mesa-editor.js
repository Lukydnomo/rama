/* =====================================================================
   R.A.M.A. — Ordem Paranormal I · tela das regras da mesa
   ---------------------------------------------------------------------
   O editor das operações sobre valores calculados (js/ordem/mesa-regras.js)
   nos dois lugares em que elas nascem:

     painelDaFicha     aba Regras da ficha: as regras que a ficha recebe
                       da campanha (só leitura) e as desta ficha (quem
                       edita a ficha muda), a modalidade de cada alvo e a
                       prévia original → operações → resultado.
     painelDaCampanha  aba Configurações da campanha (mestre): as regras
                       da mesa, a prévia contra os personagens da campanha
                       (ou um exemplo) e o histórico.
     resumoDaCampanha  o que todo membro vê na aba Mesa: as regras que
                       valem, sem controles.

   Nada aqui calcula por conta própria: a prévia pergunta ao motor
   (R.previaDoAlvo) com uma CÓPIA da ficha ou com as regras do rascunho
   no contexto, e devolve o contexto de antes. Nada aqui grava: a ficha
   grava pela gravação de sempre (a revisão vira registro), a campanha
   pelo salvar_campanha do mestre — conferido no servidor.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;
  function M() { return global.RAMAOrdemMesa; }
  function R() { return global.RAMAOrdemRegras; }
  function C() { return global.RAMAOrdemCatalogo; }

  var TIPOS_DE_RD = ["geral", "balistico", "corte", "impacto", "perfuracao", "mental", "paranormal"];

  function copia(x) { return JSON.parse(JSON.stringify(x)); }
  function chave(s) { return U.chaveDeBusca ? U.chaveDeBusca(s) : String(s || "").toLowerCase(); }
  function numero(v) { return typeof v === "number" && isFinite(v) ? M().numeroBr(v) : "—"; }
  function ajusteImportado(op) { return /^Importação CRIS/.test((op && op.motivo) || ""); }
  function itensDe(inventario) { return (inventario && Array.isArray(inventario.itens) ? inventario.itens : []).filter(function (x) { return x && x.id; }); }
  function posicaoDoGrupo(g) {
    var i = M().GRUPOS.map(function (x) { return x.chave; }).indexOf(g);
    return i < 0 ? 99 : i;
  }
  function nomesDosRituais(rituais) {
    var porId = {};
    (rituais || []).forEach(function (r) { if (r && r.id) porId[r.id] = r.nome || ""; });
    return function (tipo, id) { return tipo === "ritual" ? (porId[id] || "") : ""; };
  }

  /* =================================================================
     OS ALVOS QUE A TELA OFERECE
     -----------------------------------------------------------------
     Os fixos do módulo, cada perícia, cada resistência a dano e — só
     numa ficha — os itens do inventário e os rituais dela.
     ================================================================= */

  function alvosDisponiveis(escopo, o, inventario, rituais) {
    var rot = function (id) { return R().rotuloDoAlvo(id, o || {}, nomesDosRituais(rituais)); };
    var lista = M().ALVOS.map(function (a) { return { id: a.id, grupo: a.grupo, rotulo: a.rotulo, citavel: a.citavel !== false }; });
    (C() ? C().PERICIAS : []).forEach(function (p) {
      lista.push({ id: "pericia:" + p.chave, grupo: "pericias", rotulo: "Perícia: " + p.nome, citavel: true });
    });
    TIPOS_DE_RD.concat((C() ? C().ELEMENTOS : []).map(function (e) { return e.chave; })).forEach(function (k) {
      var id = "rd:" + k;
      if (M().alvo(id) && !lista.some(function (x) { return x.id === id; })) lista.push({ id: id, grupo: "resistencias", rotulo: rot(id), citavel: true });
    });
    if (escopo !== "campanha") {
      itensDe(inventario).forEach(function (it) {
        var campos = it.tipo === "arma" ? ["ataque", "dano", "margem", "multiplicador", "espacos"] : it.tipo === "armadura" ? ["defesa", "espacos"] : ["espacos"];
        campos.forEach(function (c) {
          var id = "item:" + it.id + ":" + c;
          if (M().alvo(id)) lista.push({ id: id, grupo: "itens", rotulo: (it.nome || "Item") + " — " + M().CAMPOS_DE_ITEM[c].rotulo, citavel: true });
        });
      });
      (rituais || []).forEach(function (r) {
        var id = "ritual:" + r.id + ":dt";
        if (r && r.id && M().alvo(id)) lista.push({ id: id, grupo: "itens", rotulo: (r.nome || "Ritual") + " — DT", citavel: false });
      });
    }
    return lista;
  }

  /* =================================================================
     A PRÉVIA
     -----------------------------------------------------------------
     original → cada operação (de onde veio, antes → depois) → resultado,
     com o limite do alvo e o exemplo usado quando o alvo vale para
     muitos. `destaque` é o id da operação em edição.
     ================================================================= */

  function linhasDaPrevia(p, rotuloDoAlvo, destaque) {
    if (!p) return [];
    if (!p.ok) return [el("p.t-mini.t-erro", { texto: "Não deu para calcular a prévia: " + p.erro })];
    if (p.semAmostra) return [el("p.t-mini", { texto: p.semAmostra })];
    var m = p.mesa;
    if (!m) return [el("p.t-mini", { texto: "Valor: " + numero(p.valor) + (p.amostra ? " (" + p.amostra + ")" : "") + ". Nenhuma operação vale para este alvo agora." })];
    var linhas = [
      el("li.mesa-previa__linha", {}, [
        el("span.mesa-previa__rotulo", { texto: "Cálculo das regras" + (p.amostra ? " (" + p.amostra + ")" : "") }),
        el("span.mesa-previa__valor", { texto: numero(m.original) }),
      ]),
    ];
    m.passos.forEach(function (passo) {
      var op = passo.op;
      linhas.push(el("li.mesa-previa__linha", {
        class: [passo.inativa ? "mesa-previa__linha--inativa" : "", passo.erro ? "mesa-previa__linha--erro" : "", destaque && op.id === destaque ? "mesa-previa__linha--destaque" : ""].join(" ").trim(),
      }, [
        el("span.mesa-previa__rotulo", {
          texto: (passo.origem === "campanha" ? "Da campanha" : "Desta ficha") + ": " + M().descrever(op) + (op.motivo ? " — " + op.motivo : "") +
                 (passo.inativa ? " (desativada)" : ""),
        }),
        el("span.mesa-previa__valor", { texto: passo.erro ? "não aplicada" : passo.inativa ? "—" : numero(passo.antes) + " → " + numero(passo.depois) }),
        passo.erro ? el("span.mesa-previa__erro", { texto: passo.erro }) : null,
      ]));
    });
    (m.guardadas || []).forEach(function (passo) {
      linhas.push(el("li.mesa-previa__linha.mesa-previa__linha--inativa", {}, [
        el("span.mesa-previa__rotulo", { texto: (passo.origem === "campanha" ? "Da campanha" : "Desta ficha") + ": " + M().descrever(passo.op) + " — fora da conta (" + M().MODOS[m.modo].toLowerCase() + ")" }),
        el("span.mesa-previa__valor", { texto: "—" }),
      ]));
    });
    if (m.limite) {
      linhas.push(el("li.mesa-previa__linha", {}, [
        el("span.mesa-previa__rotulo", { texto: "Limite do alvo: " + m.limite }),
        el("span.mesa-previa__valor", { texto: numero(m.resultado) }),
      ]));
    }
    linhas.push(el("li.mesa-previa__linha.mesa-previa__linha--total", {}, [
      el("span.mesa-previa__rotulo", { texto: "Resultado" }),
      el("span.mesa-previa__valor", { texto: numero(m.resultado) }),
    ]));
    return [el("ol.mesa-previa", { "aria-label": "Prévia de " + rotuloDoAlvo(m.alvo) }, linhas)];
  }

  function textoDoArredondamento(def) {
    var casas = def && def.casas ? def.casas : 0;
    var lim = [];
    if (def && typeof def.minimo === "number") lim.push("mínimo " + def.minimo);
    if (def && typeof def.maximo === "number") lim.push("máximo " + def.maximo);
    return (casas ? "O valor guarda " + casas + " casa" + (casas > 1 ? "s" : "") + " decimal" + (casas > 1 ? "is" : "") + " (meio metro vale)." : "O resultado fica inteiro.") +
      " Multiplicar ou usar fórmula arredonda no passo, pela escolha abaixo — para baixo é o padrão das regras." +
      (lim.length ? " Depois das operações vem o limite do alvo (" + lim.join(", ") + ")." : "");
  }

  /* =================================================================
     EDITOR DE UMA OPERAÇÃO
     -----------------------------------------------------------------
     opcoes:
       escopo      "ficha" | "campanha"
       op          a operação existente (ou nada, para uma nova)
       alvo        o alvo inicial; alvoFixo: true mostra sem trocar
       alvos       a lista de alvosDisponiveis
       rotulo(id)  o nome de um alvo
       previa(op)  → a prévia com a operação no lugar (R.previaDoAlvo)
       conjunto(op)→ todas as operações com esta no lugar (ciclos)
       aoSalvar(op)
     Salvar fica bloqueado com qualquer problema: fórmula que não se lê,
     referência inválida, ciclo, conta que não dá número.
     ================================================================= */

  function editarOperacao(opcoes) {
    var o = opcoes || {};
    var mm = M();
    var atual = o.op ? copia(o.op) : { alvo: o.alvo || (o.alvos[0] && o.alvos[0].id) || "pe", operacao: "multiplicar", fator: 2 };
    var tipo = atual.operacao && mm.OPERACOES[atual.operacao] ? atual.operacao : "somar";
    var estado = { op: null, problemas: [] };

    var busca = UI.campo({ rotulo: "Procurar o valor", dica: "PE, Defesa, Luta, a faca…", limite: 60, aoDigitar: true, aoMudar: function () { pintarAlvos(); } });
    var idAlvo = "mesa-alvo-" + U.uuid().slice(0, 8);
    var selecao = el("select.r-selecao", { id: idAlvo, onchange: function () { atual.alvo = selecao.value; pintarReferencias(); atualizar(); } });
    var campoAlvo = o.alvoFixo
      ? el("div.r-campo", {}, [el("span.r-rotulo", { texto: "Valor calculado" }), el("p.t-forte", { texto: o.rotulo(atual.alvo) })])
      : el("div.pilha--curta", { class: "pilha" }, [busca, el("div.r-campo", {}, [el("label", { for: idAlvo, texto: "Valor calculado" }), selecao])]);

    function pintarAlvos() {
      var q = chave(busca.entrada.value);
      U.limpar(selecao);
      mm.GRUPOS.forEach(function (g) {
        var doGrupo = o.alvos.filter(function (a) { return a.grupo === g.chave && (!q || chave(a.rotulo).indexOf(q) >= 0 || a.id === atual.alvo); });
        if (!doGrupo.length) return;
        var og = el("optgroup", { label: g.rotulo });
        doGrupo.forEach(function (a) { og.appendChild(el("option", { value: a.id, texto: a.rotulo, selected: a.id === atual.alvo })); });
        selecao.appendChild(og);
      });
      if (atual.alvo && !o.alvos.some(function (a) { return a.id === atual.alvo; })) {
        selecao.appendChild(el("option", { value: atual.alvo, texto: o.rotulo(atual.alvo), selected: true }));
      }
      if (selecao.value && selecao.value !== atual.alvo) { atual.alvo = selecao.value; pintarReferencias(); atualizar(); }
    }

    var grupoTipo = el("div.filtros__grupo", { role: "group", "aria-label": "Operação" }, Object.keys(mm.OPERACOES).map(function (k) {
      return el("button.filtro", {
        type: "button", "aria-pressed": String(tipo === k), texto: mm.OPERACOES[k], dataset: { tipo: k },
        onclick: function () { tipo = k; atualizar(); },
      });
    }));

    var campoValor = UI.campo({ rotulo: "Quanto somar (negativo subtrai)", tipo: "numero", valor: String(atual.valor === undefined ? 0 : atual.valor), limite: 6, aoDigitar: true, aoMudar: function () { atualizar(); } });
    var campoFator = UI.campo({
      rotulo: "Fator", valor: atual.fator !== undefined ? mm.numeroBr(atual.fator) : "2", limite: 10, dica: "2, 1,5 ou 0,5", aoDigitar: true, aoMudar: function () { atualizar(); },
      ajuda: "Multiplica o total que chega a este passo — com tudo o que veio antes, inclusive as operações anteriores.",
    });
    var campoFormula = UI.campo({
      rotulo: "Fórmula", valor: atual.formula || "", limite: mm.MAX_FORMULA, dica: "@{original} * 2", aoDigitar: true, aoMudar: function () { atualizar(); },
      ajuda: "Números com ponto (1.5), + − * / ( ), piso() teto() arred() abs() min() max() e valores entre @{…}. Substitui o que chegou até aqui. @{original} é o cálculo das regras; @{anterior}, o resultado do passo anterior.",
    });
    var referencias = el("select.r-selecao", {
      "aria-label": "Inserir um valor na fórmula",
      onchange: function () {
        if (!referencias.value) return;
        inserir("@{" + referencias.value + "}");
        referencias.value = "";
      },
    });
    function pintarReferencias() {
      U.limpar(referencias);
      referencias.appendChild(el("option", { value: "", texto: "Inserir um valor na fórmula…" }));
      var grupos = { conta: "Desta conta", atributos: "Atributos", progressao: "Progressão" };
      Object.keys(grupos).forEach(function (g) {
        var og = el("optgroup", { label: grupos[g] });
        mm.REFERENCIAS.filter(function (r) { return r.grupo === g; }).forEach(function (r) { og.appendChild(el("option", { value: r.id, texto: r.rotulo })); });
        referencias.appendChild(og);
      });
      mm.GRUPOS.forEach(function (g) {
        var doGrupo = o.alvos.filter(function (a) { return a.grupo === g.chave && a.citavel && a.id !== atual.alvo; });
        if (!doGrupo.length) return;
        var og = el("optgroup", { label: g.rotulo });
        doGrupo.forEach(function (a) { og.appendChild(el("option", { value: a.id, texto: a.rotulo + " (efetivo)" })); });
        referencias.appendChild(og);
      });
    }
    function inserir(texto) {
      var e = campoFormula.entrada;
      var ini = typeof e.selectionStart === "number" ? e.selectionStart : e.value.length;
      var fim = typeof e.selectionEnd === "number" ? e.selectionEnd : e.value.length;
      e.value = (e.value.slice(0, ini) + texto + e.value.slice(fim)).slice(0, mm.MAX_FORMULA);
      e.focus();
      try { e.setSelectionRange(ini + texto.length, ini + texto.length); } catch (erro) { /* campo sem seleção */ }
      atualizar();
    }

    var campoArred = UI.campo({
      rotulo: "Arredondamento", tipo: "selecao", valor: atual.arredondar || "baixo",
      opcoes: Object.keys(mm.ARREDONDAMENTOS).map(function (k) { return { valor: k, rotulo: "Arredondar " + mm.ARREDONDAMENTOS[k] + (k === "baixo" ? " (padrão)" : "") }; }),
      aoMudar: function () { atualizar(); },
    });
    var textoArred = el("p.t-mini");
    var campoMotivo = UI.campo({
      rotulo: "Motivo", valor: atual.motivo || "", limite: mm.MAX_MOTIVO, aoDigitar: true, aoMudar: function () { campoMotivo.marcarErro(""); },
      ajuda: "Por que a mesa decidiu isto. Aparece na composição do número e no histórico.",
    });
    var caixaFormula = el("div.pilha--curta", { class: "pilha" }, [campoFormula, referencias]);
    var caixaPrevia = el("div.mesa-editor__previa", { "aria-live": "polite" });
    var caixaProblemas = el("ul.mesa-editor__problemas", { role: "alert" });

    function rascunho() {
      var b = { id: atual.id, alvo: atual.alvo, motivo: campoMotivo.entrada.value };
      if (atual.ativo === false) b.ativo = false;
      if (tipo === "somar") b.valor = campoValor.entrada.value;
      else if (tipo === "multiplicar") { b.operacao = "multiplicar"; b.fator = campoFator.entrada.value; }
      else { b.operacao = "formula"; b.formula = campoFormula.entrada.value; }
      if (tipo !== "somar") b.arredondar = campoArred.entrada.value;
      return b;
    }

    function atualizar() {
      U.$$(".filtro", grupoTipo).forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.tipo === tipo)); });
      campoValor.hidden = tipo !== "somar";
      campoFator.hidden = tipo !== "multiplicar";
      caixaFormula.hidden = tipo !== "formula";
      campoArred.hidden = tipo === "somar";
      textoArred.textContent = textoDoArredondamento(mm.alvo(atual.alvo));
      textoArred.hidden = tipo === "somar";

      var lista = [];
      var b = rascunho();
      if (tipo === "somar") {
        if (!/^\s*[-−]?\d+\s*$/.test(campoValor.entrada.value)) lista.push("Quanto somar: um número inteiro (negativo subtrai).");
        else if (!mm.numero(campoValor.entrada.value)) lista.push("Somar zero não muda nada: informe outro valor.");
      }
      if (tipo === "multiplicar" && !isFinite(mm.numero(campoFator.entrada.value))) lista.push("O fator precisa ser um número: 2, 1,5 ou 0,5.");
      var op = mm.normalizarOperacao(b, o.escopo);
      if (!op) lista.push("Escolha o valor calculado.");
      else {
        if (!o.op) atual.id = op.id;
        mm.problemasDaOperacao(op, o.escopo).forEach(function (p) { lista.push(p); });
        if (o.conjunto) {
          var ciclos = mm.ciclosDasFormulas(o.conjunto(op));
          if (ciclos.length) lista.push("Ciclo entre fórmulas: " + ciclos[0].map(o.rotulo).join(" → ") + ". Uma fórmula não pode depender do próprio resultado.");
        }
      }
      var p = op && !lista.length && o.previa ? o.previa(op) : null;
      if (p && p.ok && p.mesa) {
        p.mesa.passos.forEach(function (passo) { if (passo.op.id === op.id && passo.erro) lista.push(passo.erro); });
      }
      U.trocar(caixaPrevia, p ? [el("p.t-rotulo", { texto: "Prévia nesta conta" })].concat(linhasDaPrevia(p, o.rotulo, op.id)) : []);
      U.trocar(caixaProblemas, lista.map(function (x) { return el("li", { texto: x }); }));
      caixaProblemas.hidden = !lista.length;
      estado.op = op;
      estado.problemas = lista;
    }

    if (!o.alvoFixo) pintarAlvos();
    pintarReferencias();

    var modal = UI.modal({
      titulo: o.op ? "Editar operação" : "Nova operação",
      largo: true,
      classe: "mesa-editor",
      conteudo: el("div.pilha", {}, [
        o.texto ? el("p.t-mini", { texto: o.texto }) : null,
        o.op && ajusteImportado(o.op) ? el("p.t-mini", { texto: "Este ajuste veio da importação do CRIS: é a diferença entre o número do CRIS e a conta do R.A.M.A. Ele continua somando como sempre; corrija o valor se ele não fizer mais sentido." }) : null,
        campoAlvo,
        el("div.r-campo", {}, [el("span.r-rotulo", { texto: "Operação" }), grupoTipo]),
        campoValor, campoFator, caixaFormula, campoArred, textoArred,
        campoMotivo,
        caixaProblemas,
        caixaPrevia,
      ]),
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: o.op ? "Salvar" : "Acrescentar", classe: "r-botao--principal",
          aoClicar: function (fechar) {
            atualizar();
            if (!campoMotivo.entrada.value.trim()) { campoMotivo.marcarErro("Escreva o motivo. Uma regra sem motivo vira mistério na próxima sessão."); campoMotivo.entrada.focus(); return; }
            if (estado.problemas.length || !estado.op) { caixaProblemas.scrollIntoView && caixaProblemas.scrollIntoView({ block: "nearest" }); return; }
            o.aoSalvar(estado.op);
            fechar();
          },
        },
      ],
    });
    atualizar();
    return modal;
  }

  /* =================================================================
     MODALIDADE DE UM ALVO NA FICHA
     -----------------------------------------------------------------
     Cada escolha mostra o resultado que daria, calculado na hora.
     ================================================================= */

  function escolherModalidade(opcoes) {
    var o = opcoes;
    var mm = M();
    var escolhas = [
      { chave: "herdar", modo: "herdar", rotulo: mm.MODOS.herdar, texto: "Só as regras da campanha. As desta ficha ficam guardadas, fora da conta." },
      { chave: "complementar", modo: "complementar", rotulo: mm.MODOS.complementar, texto: "As da campanha e depois as desta ficha, na ordem." },
      { chave: "complementar-antes", modo: "complementar", antes: true, rotulo: "Complementar, com as desta ficha antes", texto: "As desta ficha primeiro; as da campanha agem sobre o que elas deram." },
      { chave: "substituir", modo: "substituir", rotulo: mm.MODOS.substituir, texto: "Só as desta ficha. As da campanha não valem neste alvo." },
    ];
    var atualChave = o.atual.modo === "complementar" && o.atual.antes ? "complementar-antes" : o.atual.modo;
    var nome = "mesa-modo-" + U.uuid().slice(0, 8);
    var lista = el("div.mesa-modos", { role: "radiogroup", "aria-label": "Modalidade de " + o.rotulo }, escolhas.map(function (e) {
      var p = o.previaDoModo(e.modo, !!e.antes);
      var resultado = p && p.ok ? (p.mesa ? numero(p.mesa.resultado) : numero(p.valor)) : "—";
      var id = nome + "-" + e.chave;
      return el("label.mesa-modo", { for: id }, [
        el("input", { type: "radio", name: nome, id: id, value: e.chave, checked: e.chave === atualChave }),
        el("span.mesa-modo__texto", {}, [
          el("span.t-forte", { texto: e.rotulo }),
          el("span.t-mini", { texto: e.texto }),
        ]),
        el("span.mesa-modo__valor", { texto: "= " + resultado }),
      ]);
    }));
    UI.modal({
      titulo: "Modalidade: " + o.rotulo,
      conteudo: el("div.pilha", {}, [
        el("p.t-mini", { texto: "Como as regras da campanha e as desta ficha se combinam neste valor. Cada opção mostra o resultado que daria agora; nada é aplicado duas vezes." }),
        o.atual.escolhido ? null : el("p.t-mini", { texto: "Hoje vale o padrão: " + mm.MODOS[o.atual.modo].toLowerCase() + " (" + (o.atual.modo === "herdar" ? "a ficha não tem operação própria neste alvo" : "a ficha tem operação própria neste alvo") + ")." }),
        lista,
      ]),
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        o.atual.escolhido ? { rotulo: "Usar o padrão", classe: "r-botao--fantasma", aoClicar: function (fechar) { o.aoSalvar(null); fechar(); } } : null,
        {
          rotulo: "Aplicar", classe: "r-botao--principal",
          aoClicar: function (fechar) {
            var marcado = lista.querySelector("input:checked");
            var e = escolhas.filter(function (x) { return marcado && x.chave === marcado.value; })[0];
            if (!e) return;
            o.aoSalvar(e.antes ? { modo: e.modo, antes: true } : { modo: e.modo });
            fechar();
          },
        },
      ].filter(Boolean),
    });
  }

  /* =================================================================
     A LISTA DE PASSOS DE UM ALVO
     ================================================================= */

  function linhaDoPasso(passo, acoes) {
    var op = passo.op;
    return el("li.mesa-passo", {
      class: [passo.inativa || passo.guardada ? "mesa-passo--inativa" : "", passo.erro ? "mesa-passo--erro" : ""].join(" ").trim(),
    }, [
      el("div.mesa-passo__texto", {}, [
        el("span.r-etiqueta", { class: passo.origem === "campanha" ? "mesa-passo__origem--campanha" : "", texto: passo.origem === "campanha" ? "Da campanha" : "Desta ficha" }),
        el("span.mesa-passo__op", { texto: M().descrever(op) }),
        op.motivo ? el("span.mesa-passo__motivo", { texto: op.motivo }) : null,
        ajusteImportado(op) ? el("span.r-etiqueta", { texto: "do CRIS" }) : null,
        passo.inativa ? el("span.r-etiqueta", { texto: "desativada" }) : null,
        passo.guardada ? el("span.r-etiqueta", { texto: "fora da conta" }) : null,
        typeof passo.antes === "number" && !passo.inativa && !passo.erro ? el("span.mesa-passo__conta", { texto: numero(passo.antes) + " → " + numero(passo.depois) }) : null,
        passo.erro ? el("span.mesa-passo__erro", { texto: passo.erro }) : null,
      ]),
      acoes && acoes.length ? el("div.mesa-passo__acoes", {}, acoes) : null,
    ]);
  }

  function botaoMini(texto, rotulo, aoClicar, classe) {
    return el("button.r-botao.r-botao--mini", { type: "button", class: classe || "", texto: texto, "aria-label": rotulo || null, onclick: aoClicar });
  }

  /* =================================================================
     PAINEL DA FICHA
     -----------------------------------------------------------------
     opcoes:
       ordem       o bloco ordem da ficha (o vivo: a tela muda nele)
       inventario  o inventário da ficha
       rituais     os rituais da ficha (nomes para os alvos ritual:…)
       emEdicao    pode mudar?
       aoMudar()   depois de cada mudança (grava e redesenha)
     ================================================================= */

  function painelDaFicha(opcoes) {
    var o = opcoes.ordem;
    var inv = opcoes.inventario;
    var mm = M(), r = R();
    if (!mm || !r || !r.previaDoAlvo) return el("p.t-mini", { texto: "As regras da mesa não carregaram nesta página." });
    if (!Array.isArray(o.ajustes)) o.ajustes = [];
    var nomeExtra = nomesDosRituais(opcoes.rituais);
    var rot = function (id) { return r.rotuloDoAlvo(id, o, nomeExtra); };
    var contexto = r.contextoDaMesa();
    var daCampanha = r.operacoesDaCampanha();
    var emEdicao = !!opcoes.emEdicao;
    var usaDeterminacao = !!(r.calcular && r.calcular(o, inv || { itens: [] }).determinacao);
    var alvos = r.alvosComMesa(o).slice().sort(function (a, b) {
      var da = mm.alvo(a, function () { return ""; }), db = mm.alvo(b, function () { return ""; });
      return (posicaoDoGrupo(da ? da.grupo : "") - posicaoDoGrupo(db ? db.grupo : "")) || rot(a).localeCompare(rot(b), "pt-BR");
    });

    function mudou() { opcoes.aoMudar(); }
    function conjunto(op) {
      var locais = o.ajustes.filter(function (x) { return x.id !== op.id; }).concat([op]);
      return daCampanha.concat(locais);
    }
    function previaCom(op) {
      var c = copia(o);
      var i = c.ajustes.map(function (x) { return x.id; }).indexOf(op.id);
      if (i >= 0) c.ajustes[i] = op; else c.ajustes.push(op);
      return r.previaDoAlvo(c, op.alvo, inv);
    }
    function editar(op, alvo) {
      editarOperacao({
        escopo: "ficha", op: op, alvo: alvo, alvoFixo: !!op || !!alvo,
        alvos: alvosDisponiveis("ficha", o, inv, opcoes.rituais), rotulo: rot,
        previa: previaCom, conjunto: conjunto,
        texto: "Vale só para esta ficha. A operação entra no ponto em que o número é calculado, sobre o total que chega ali — e a conta refaz tudo a cada vez, então nada é aplicado duas vezes.",
        aoSalvar: function (nova) {
          var i = o.ajustes.map(function (x) { return x.id; }).indexOf(nova.id);
          if (i >= 0) o.ajustes[i] = nova; else o.ajustes.push(nova);
          mudou();
        },
      });
    }
    function mover(op, passo) {
      var mesmos = [];
      o.ajustes.forEach(function (x, i) { if (x.alvo === op.alvo) mesmos.push(i); });
      var k = mesmos.indexOf(o.ajustes.indexOf(op));
      var alvoK = k + passo;
      if (k < 0 || alvoK < 0 || alvoK >= mesmos.length) return;
      var a = mesmos[k], b = mesmos[alvoK];
      var t = o.ajustes[a]; o.ajustes[a] = o.ajustes[b]; o.ajustes[b] = t;
      mudou();
    }
    function definirHeranca(alvo, h) {
      var nova = Object.assign({}, o.heranca || {});
      if (h) nova[alvo] = h; else delete nova[alvo];
      if (Object.keys(nova).length) o.heranca = nova; else delete o.heranca;
      mudou();
    }

    function cartao(alvo) {
      var p = r.previaDoAlvo(o, alvo, inv);
      var m = p && p.ok ? p.mesa : null;
      var temLocalAtiva = o.ajustes.some(function (x) { return x.alvo === alvo && x.ativo !== false; });
      var modo = mm.modoDe(o.heranca, alvo, temLocalAtiva);
      var seq = mm.sequencia(alvo, daCampanha, o.ajustes, o.heranca);
      var campanhaTem = daCampanha.some(function (x) { return x.alvo === alvo; });
      var locais = o.ajustes.filter(function (x) { return x.alvo === alvo; });
      var porId = {};
      if (m) m.passos.forEach(function (x) { porId[x.origem + "|" + x.op.id] = x; });
      var passos = seq.passos.map(function (x) { return porId[x.origem + "|" + x.op.id] || Object.assign({ inativa: x.op.ativo === false }, x); })
        .concat(seq.guardadas.map(function (x) { return Object.assign({ guardada: true }, x); }));

      var linhas = passos.map(function (passo) {
        var acoes = [];
        if (emEdicao && passo.origem === "ficha") {
          var op = o.ajustes.filter(function (x) { return x.id === passo.op.id; })[0];
          if (op) {
            var pos = locais.indexOf(op);
            if (locais.length > 1) {
              acoes.push(botaoMini("↑", "Subir a operação " + mm.descrever(op), function () { mover(op, -1); }, pos === 0 ? "r-botao--fantasma" : ""));
              acoes.push(botaoMini("↓", "Descer a operação " + mm.descrever(op), function () { mover(op, 1); }, pos === locais.length - 1 ? "r-botao--fantasma" : ""));
            }
            acoes.push(botaoMini("Editar", "Editar a operação " + mm.descrever(op) + " de " + rot(alvo), function () { editar(op); }));
            acoes.push(botaoMini(op.ativo === false ? "Ativar" : "Desativar", null, function () {
              if (op.ativo === false) delete op.ativo; else op.ativo = false;
              mudou();
            }, "r-botao--fantasma"));
            acoes.push(botaoMini("Remover", "Remover a operação " + mm.descrever(op) + " de " + rot(alvo), function () {
              o.ajustes = o.ajustes.filter(function (x) { return x.id !== op.id; });
              mudou();
            }, "r-botao--fantasma"));
          }
        }
        return linhaDoPasso(passo, acoes);
      });

      var acoesDoAlvo = [];
      if (emEdicao) {
        acoesDoAlvo.push(botaoMini("+ Operação neste valor", null, function () { editar(null, alvo); }));
        if (campanhaTem || (o.heranca && o.heranca[alvo])) {
          acoesDoAlvo.push(botaoMini("Modalidade", "Mudar a modalidade de " + rot(alvo), function () {
            escolherModalidade({
              rotulo: rot(alvo), atual: modo,
              previaDoModo: function (modoNovo, antes) {
                var c = copia(o);
                c.heranca = Object.assign({}, c.heranca || {});
                c.heranca[alvo] = antes ? { modo: modoNovo, antes: true } : { modo: modoNovo };
                return r.previaDoAlvo(c, alvo, inv);
              },
              aoSalvar: function (h) { definirHeranca(alvo, h); },
            });
          }, "r-botao--fantasma"));
        }
        if (campanhaTem && modo.modo !== "herdar") {
          acoesDoAlvo.push(botaoMini("Voltar a herdar", "Voltar a herdar a campanha em " + rot(alvo), function () { definirHeranca(alvo, { modo: "herdar" }); }, "r-botao--fantasma"));
        }
        if (locais.length || (o.heranca && o.heranca[alvo])) {
          acoesDoAlvo.push(botaoMini("Restaurar cálculo padrão", "Restaurar o cálculo padrão de " + rot(alvo), function () {
            UI.confirmar({
              titulo: "Restaurar o cálculo padrão?",
              texto: "As operações desta ficha em " + rot(alvo) + " saem" + (locais.some(ajusteImportado) ? ", inclusive o ajuste que veio do CRIS" : "") + ", e a modalidade volta ao padrão." + (campanhaTem ? " As regras da campanha continuam valendo." : ""),
              rotuloConfirmar: "Restaurar",
            }).then(function (sim) {
              if (!sim) return;
              o.ajustes = o.ajustes.filter(function (x) { return x.alvo !== alvo; });
              if (o.heranca) { var nova = Object.assign({}, o.heranca); delete nova[alvo]; if (Object.keys(nova).length) o.heranca = nova; else delete o.heranca; }
              mudou();
            });
          }, "r-botao--fantasma"));
        }
      }

      var valor = m ? numero(m.original) + " → " + numero(m.resultado) : (p && p.ok && p.valor !== null ? numero(p.valor) : "");
      return el("section.mesa-alvo", { dataset: { alvo: alvo } }, [
        el("div.mesa-alvo__topo", {}, [
          el("h5.mesa-alvo__nome", { texto: rot(alvo) }),
          valor ? el("span.mesa-alvo__valor", { texto: valor }) : null,
        ]),
        p && p.amostra ? el("p.t-mini", { texto: "Prévia " + p.amostra + "." }) : null,
        p && p.semAmostra ? el("p.t-mini", { texto: p.semAmostra }) : null,
        p && !p.ok ? el("p.t-mini.t-erro", { texto: p.erro }) : null,
        alvo === "pe" && usaDeterminacao ? el("p.t-mini", { texto: "Esta ficha usa pontos de determinação: o que vale para PE vale também para os PD, antes das operações de PD (Sobrevivendo ao Horror, p. 104)." }) : null,
        campanhaTem || (o.heranca && o.heranca[alvo])
          ? el("p.t-mini.mesa-alvo__modo", { texto: "Modalidade: " + mm.MODOS[modo.modo] + (modo.antes ? ", com as desta ficha antes" : "") + (modo.escolhido ? "" : " (padrão)") + "." })
          : null,
        el("ol.mesa-passos", {}, linhas),
        m && m.limite ? el("p.t-mini", { texto: "Limite do alvo: " + m.limite + " (as operações davam " + numero(m.semLimite !== undefined ? m.semLimite : m.resultado) + ")." }) : null,
        acoesDoAlvo.length ? el("div.mesa-alvo__acoes", {}, acoesDoAlvo) : null,
      ]);
    }

    var nCampanha = daCampanha.filter(function (x) { return x.ativo !== false; }).length;
    return el("div.pilha.mesa-regras", {}, [
      el("p.t-mini", { texto: "Somar, multiplicar ou trocar por uma fórmula os números que as regras calculam — PE, Defesa, perícias, DTs, ataques. Nada fica guardado como resultado: a conta refaz tudo a cada vez, então recalcular nunca aplica uma operação de novo, e o que foi gasto continua gasto." }),
      contexto.campanhaId && nCampanha
        ? el("p.t-mini", { texto: "Campanha " + (contexto.nome || "") + ": " + nCampanha + " regra" + (nCampanha > 1 ? "s" : "") + " sobre valores calculados. Em cada valor, esta ficha herda, complementa ou substitui." })
        : null,
      alvos.length ? null : el("p.t-mini", { texto: "Nenhuma operação. Os números vêm todos das regras." }),
    ].concat(alvos.map(cartao), [
      emEdicao
        ? el("div.faixa", {}, [botaoMini("+ Operação", null, function () { editar(null); })])
        : el("p.t-mini", { texto: "Entre no modo edição para acrescentar ou mudar uma operação desta ficha." }),
    ]));
  }

  /* =================================================================
     PAINEL DA CAMPANHA (mestre)
     -----------------------------------------------------------------
     opcoes:
       campanha        os dados da campanha (regrasOrdem, nome, id)
       personagens()   os cartões da campanha (para a prévia)
       salvar(ops, botao)   manda gravar, avisa e volta por um destes:
     O rascunho fica nesta tela até "Salvar regras"; o servidor confere e
     escreve o histórico. Devolve
       caixa           o elemento
       gravou(ops)     estas já são as da campanha
       problemas(ls)   o que o servidor não aceitou
       acompanhar(regras, daqui)   como a campanha está agora: ver `juntar`
     ================================================================= */

  /* As regras mudaram em outra tela com um rascunho aberto nesta. Fica o que a
     pessoa mudou, sai o que ela tirou, e o resto é o de lá, também na ordem.
     Em `duas`, as que mudaram dos dois lados: vale a do rascunho, e a tela diz.
     A que alguém mudou lá não some porque foi tirada aqui. */
  function juntar(base, meu, agora) {
    var b = U.indexar(base), m = U.indexar(meu), a = U.indexar(agora), fica = {}, duas = [], sai = [];
    function ordem(lista) { return lista.map(function (op) { return op.id; }).filter(function (id) { return b[id] && m[id] && a[id]; }).join(); }
    Object.keys(Object.assign({}, b, m, a)).forEach(function (id) {
      if (U.iguais(m[id], b[id])) fica[id] = a[id];
      else if (U.iguais(a[id], b[id]) || U.iguais(a[id], m[id])) fica[id] = m[id];
      else { fica[id] = m[id] || a[id]; duas.push(fica[id]); }
    });
    (ordem(meu) !== ordem(base) ? meu.concat(agora) : agora.concat(meu)).forEach(function (op) {
      if (fica[op.id]) sai.push(copia(fica[op.id]));
      delete fica[op.id];
    });
    return { operacoes: sai, duas: duas };
  }

  function exemploDeFicha() {
    return R().normalizar({ classe: "combatente", origem: "academico", nex: 5, atributos: { agi: 1, for: 1, int: 1, pre: 1, vig: 1 } });
  }

  function comRegras(ops, info, fn) {
    var r = R();
    var antes = r.contextoDaMesa();
    r.definirRegrasDaCampanha({ operacoes: ops }, info);
    try { return fn(); } finally { r.definirRegrasDaCampanha(antes.regras, { id: antes.campanhaId, nome: antes.nome }); }
  }

  function painelDaCampanha(opcoes) {
    var mm = M(), r = R();
    var caixa = el("div.pilha.mesa-campanha");
    function nada() {}
    if (!mm || !r || !r.previaDoAlvo) return { caixa: el("p.t-mini", { texto: "As regras da mesa não carregaram nesta página." }), gravou: nada, problemas: nada, acompanhar: nada };
    var guardadas = mm.normalizarRegrasDaCampanha(opcoes.campanha.regrasOrdem);
    var rascunho = copia(guardadas.operacoes);
    var info = { id: opcoes.campanha.id, nome: opcoes.campanha.nome };
    var amostraEscolhida = "";
    var rot = function (id) { return r.rotuloDoAlvo(id, {}); };
    var alvos = alvosDisponiveis("campanha", null, null, null);
    var problemasDoServidor = [], mudaramLa = [];

    function amostras() {
      var lista = (opcoes.personagens ? opcoes.personagens() || [] : []).filter(function (p) {
        return p && p.tipoFicha === "ordem" && p.detalhado !== false && p.ordem && typeof p.ordem === "object";
      }).map(function (p) {
        return { id: p.id, nome: p.nome || "Sem nome", ordem: r.normalizar(p.ordem), inventario: { itens: (p.inventario && Array.isArray(p.inventario.itens) ? p.inventario.itens : []) } };
      });
      if (!lista.length) lista.push({ id: "", nome: "Exemplo: Combatente NEX 5%, atributos 1", ordem: exemploDeFicha(), inventario: { itens: [] } });
      return lista;
    }
    function mudou() { return JSON.stringify(rascunho) !== JSON.stringify(guardadas.operacoes); }
    function mexeu() { if (opcoes.aoMexer) opcoes.aoMexer(); pintar(); }
    function editar(op, alvo) {
      var lista = amostras();
      var amostra = lista.filter(function (a) { return a.id === amostraEscolhida; })[0] || lista[0];
      editarOperacao({
        escopo: "campanha", op: op, alvo: alvo, alvoFixo: !!op,
        alvos: alvos, rotulo: rot,
        texto: "Vale para todas as fichas de Ordem da campanha — as de agora e as que entrarem depois. Cada ficha pode herdar, complementar ou substituir, valor por valor. A prévia usa " + amostra.nome + ".",
        conjunto: function (nova) { return rascunho.filter(function (x) { return x.id !== nova.id; }).concat([nova]); },
        previa: function (nova) {
          var ops = rascunho.slice();
          var i = ops.map(function (x) { return x.id; }).indexOf(nova.id);
          if (i >= 0) ops[i] = nova; else ops.push(nova);
          return comRegras(ops, info, function () { return r.previaDoAlvo(copia(amostra.ordem), nova.alvo, amostra.inventario); });
        },
        aoSalvar: function (nova) {
          var i = rascunho.map(function (x) { return x.id; }).indexOf(nova.id);
          if (i >= 0) rascunho[i] = nova; else rascunho.push(nova);
          problemasDoServidor = [];
          mexeu();
        },
      });
    }
    function mover(op, passo) {
      var mesmos = [];
      rascunho.forEach(function (x, i) { if (x.alvo === op.alvo) mesmos.push(i); });
      var k = mesmos.indexOf(rascunho.indexOf(op));
      if (k < 0 || k + passo < 0 || k + passo >= mesmos.length) return;
      var a = mesmos[k], b = mesmos[k + passo];
      var t = rascunho[a]; rascunho[a] = rascunho[b]; rascunho[b] = t;
      mexeu();
    }

    function gravou(operacoes) {
      guardadas = { operacoes: copia(operacoes), historico: guardadas.historico };
      problemasDoServidor = [];
      mudaramLa = [];
      pintar();
    }
    function acompanhar(regras, daqui) {
      var novas = mm.normalizarRegrasDaCampanha(regras);
      if (!daqui && !U.iguais(novas.operacoes, guardadas.operacoes)) {
        var x = juntar(guardadas.operacoes, rascunho, novas.operacoes);
        rascunho = x.operacoes;
        mudaramLa = x.duas;
      } else if (!mudou()) rascunho = copia(novas.operacoes);
      guardadas = novas;
      pintar();
    }

    function pintar() {
      var lista = amostras();
      var amostra = lista.filter(function (a) { return a.id === amostraEscolhida; })[0] || lista[0];
      var porAlvo = {};
      var ordemDosAlvos = [];
      rascunho.forEach(function (op) {
        if (!porAlvo[op.alvo]) { porAlvo[op.alvo] = []; ordemDosAlvos.push(op.alvo); }
        porAlvo[op.alvo].push(op);
      });
      ordemDosAlvos.sort(function (a, b) {
        var da = mm.alvo(a), db = mm.alvo(b);
        return (posicaoDoGrupo(da ? da.grupo : "") - posicaoDoGrupo(db ? db.grupo : "")) || rot(a).localeCompare(rot(b), "pt-BR");
      });
      var ciclos = mm.ciclosDasFormulas(rascunho);

      var seletorAmostra = UI.campo({
        rotulo: "Prévia com", tipo: "selecao", valor: amostra.id,
        opcoes: lista.map(function (a) { return { valor: a.id, rotulo: a.nome }; }),
        aoMudar: function (v) { amostraEscolhida = v; pintar(); },
      });

      var cartoes = ordemDosAlvos.map(function (alvo) {
        var ops = porAlvo[alvo];
        var p = comRegras(rascunho, info, function () { return r.previaDoAlvo(copia(amostra.ordem), alvo, amostra.inventario); });
        var m = p && p.ok ? p.mesa : null;
        var porId = {};
        if (m) m.passos.forEach(function (x) { if (x.origem === "campanha") porId[x.op.id] = x; });
        return el("section.mesa-alvo", { dataset: { alvo: alvo } }, [
          el("div.mesa-alvo__topo", {}, [
            el("h5.mesa-alvo__nome", { texto: rot(alvo) }),
            m ? el("span.mesa-alvo__valor", { texto: amostra.nome.split(":")[0] + ": " + numero(m.original) + " → " + numero(m.resultado) }) : null,
          ]),
          p && p.amostra ? el("p.t-mini", { texto: "Prévia " + p.amostra + "." }) : null,
          p && p.semAmostra ? el("p.t-mini", { texto: p.semAmostra }) : null,
          el("ol.mesa-passos", {}, ops.map(function (op, i) {
            var passo = porId[op.id] || { op: op, origem: "campanha", inativa: op.ativo === false };
            var acoes = [];
            if (ops.length > 1) {
              acoes.push(botaoMini("↑", "Subir " + mm.descrever(op), function () { mover(op, -1); }, i === 0 ? "r-botao--fantasma" : ""));
              acoes.push(botaoMini("↓", "Descer " + mm.descrever(op), function () { mover(op, 1); }, i === ops.length - 1 ? "r-botao--fantasma" : ""));
            }
            acoes.push(botaoMini("Editar", "Editar " + mm.descrever(op) + " de " + rot(alvo), function () { editar(op); }));
            acoes.push(botaoMini(op.ativo === false ? "Ativar" : "Desativar", null, function () {
              if (op.ativo === false) delete op.ativo; else op.ativo = false;
              mexeu();
            }, "r-botao--fantasma"));
            acoes.push(botaoMini("Remover", "Remover " + mm.descrever(op) + " de " + rot(alvo), function () {
              rascunho = rascunho.filter(function (x) { return x.id !== op.id; });
              mexeu();
            }, "r-botao--fantasma"));
            return linhaDoPasso(passo, acoes);
          })),
          m && m.limite ? el("p.t-mini", { texto: "Limite do alvo: " + m.limite + "." }) : null,
          el("div.mesa-alvo__acoes", {}, [botaoMini("+ Operação neste valor", null, function () { editar(null, alvo); })]),
        ]);
      });

      var problemas = problemasDoServidor.slice();
      if (ciclos.length) problemas.push("Ciclo entre fórmulas: " + ciclos[0].map(rot).join(" → ") + ".");
      var historico = (guardadas.historico || []).slice().reverse();

      U.trocar(caixa, [
        el("p.t-mini", { texto: "Somar, multiplicar ou trocar por uma fórmula os números que as regras de Ordem calculam. Valem para todas as fichas de Ordem vinculadas — as de agora e as que entrarem depois — sem gravar nada nelas: cada ficha calcula com as regras quando abre, e pode herdar, complementar ou substituir valor por valor. O que já foi gasto continua gasto." }),
        lista.length > 1 || lista[0].id ? seletorAmostra : el("div.faixa", {}, [
          el("p.t-mini", { texto: "Prévia com um exemplo (Combatente NEX 5%, atributos 1)." }),
          opcoes.carregarPersonagens ? el("button.r-botao.r-botao--mini", {
            type: "button", texto: "Usar os personagens da campanha",
            onclick: function (ev) {
              UI.ocupar(ev.currentTarget, function () { return opcoes.carregarPersonagens(); }, { rotulo: "Carregando…" }).then(function () { pintar(); });
            },
          }) : null,
        ]),
        cartoes.length ? null : el("p.t-mini", { texto: "Nenhuma regra. As fichas calculam pelas regras do livro." }),
      ].concat(cartoes, [
        problemas.length ? el("ul.mesa-editor__problemas", { role: "alert" }, problemas.map(function (x) { return el("li", { texto: x }); })) : null,
        mudaramLa.length && mudou() ? el("p.t-mini.t-aviso", { role: "status", texto: "Mudaram aqui e em outra tela: " + mudaramLa.map(function (op) { return rot(op.alvo); }).join(", ") + ". Aqui está a sua versão; salvar a põe no lugar da de lá, e Descartar traz a de lá." }) : null,
        el("div.faixa", {}, [
          botaoMini("+ Regra", null, function () { editar(null); }),
          mudou() ? el("span.t-mini.t-aviso", { role: "status", texto: "Alterações não salvas." }) : null,
          mudou() ? el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Descartar", onclick: function () { rascunho = copia(guardadas.operacoes); problemasDoServidor = []; mexeu(); } }) : null,
          el("button.r-botao.r-botao--principal", {
            type: "button", texto: "Salvar regras", disabled: !mudou() || ciclos.length > 0 ? true : null,
            onclick: function (ev) { opcoes.salvar(copia(rascunho), ev.currentTarget); },
          }),
        ]),
        historico.length
          ? UI.recolhivel({
              titulo: "Histórico das regras (" + historico.length + ")",
              conteudo: el("ol.mesa-historico", {}, historico.map(function (h) {
                return el("li.mesa-historico__item", {}, [
                  el("p.t-mini.t-forte", { texto: dataHora(h.em) + " · " + (h.autor || "mestre") }),
                  el("ul", {}, h.mudancas.map(function (x) { return el("li.t-mini", { texto: x }); })),
                ]);
              })),
            })
          : null,
      ]));
    }

    pintar();
    return { caixa: caixa, gravou: gravou, acompanhar: acompanhar, problemas: function (lista) { problemasDoServidor = lista; pintar(); } };
  }

  function dataHora(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try { return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }); } catch (e) { return d.toISOString().slice(0, 16).replace("T", " "); }
  }

  /* =================================================================
     O QUE TODO MEMBRO VÊ (aba Mesa)
     ================================================================= */

  function resumoDaCampanha(regrasOrdem, mestre) {
    var mm = M(), r = R();
    if (!mm || !r) return null;
    var regras = mm.normalizarRegrasDaCampanha(regrasOrdem);
    var ativas = regras.operacoes.filter(function (op) { return op.ativo !== false; });
    if (!ativas.length) return null;
    return el("div.pilha--curta", { class: "pilha" }, [
      el("p.t-mini", { texto: "A mesa ajusta estes números nas fichas de Ordem da campanha. Cada ficha mostra, na aba Regras, de onde vem cada operação" + (mestre ? "; você muda as regras em Configurações." : " — e pode herdar, complementar ou substituir valor por valor.") }),
      el("ul.mesa-resumo", {}, ativas.map(function (op) {
        return el("li.t-mini", { texto: r.rotuloDoAlvo(op.alvo, {}) + ": " + mm.descrever(op) + (op.motivo ? " — " + op.motivo : "") });
      })),
    ]);
  }

  global.RAMAOrdemMesaEditor = {
    alvosDisponiveis: alvosDisponiveis,
    editarOperacao: editarOperacao,
    escolherModalidade: escolherModalidade,
    painelDaFicha: painelDaFicha,
    painelDaCampanha: painelDaCampanha,
    resumoDaCampanha: resumoDaCampanha,
    linhasDaPrevia: linhasDaPrevia,
  };
})(typeof window !== "undefined" ? window : globalThis);
