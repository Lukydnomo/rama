/* =====================================================================
   R.A.M.A. — ficha Universal · a área avançada dos testes
   =====================================================================
   A parte OPCIONAL de atributos e perícias. Ninguém precisa abrir isto
   para criar e rolar uma perícia.

     abrir(ctx, dono, tipo)      a janela: regras em blocos, campos
                                 auxiliares e padrões. `tipo`: "pericia",
                                 "atributo" ou "padrao"
     sobre(ctx, pericia, rolar)  a consulta, no modo normal: descrição,
                                 como a perícia rola e o que as regras
                                 fazem. Não sorteia nada
     inserirReferencia(ctx, campo, opcoes)
                                 escolher um atributo e a modalidade em vez
                                 de decorar a sintaxe

   A janela mexe na própria ficha, como os outros campos do modo edição.
   Abrir e fechar não liga, não desliga e não apaga regra nenhuma: quem
   ativa é o interruptor de cada uma. A conta é de js/testes-universais.js.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var D = global.RAMADados;
  var T = global.RAMATestes;
  var el = U.el;

  function botao(texto, aoClicar, op) {
    var o = op || {};
    return el("button.r-botao.r-botao--mini", { type: "button", texto: texto, class: o.classe || "", "aria-label": o.rotulo || null, title: o.dica || null,
      disabled: o.desligado || null, dataset: { foco: o.foco || texto }, onclick: aoClicar });
  }
  function selecao(rotulo, opcoes, valor, aoMudar, foco) {
    return el("select.r-selecao", { "aria-label": rotulo, dataset: { foco: foco || rotulo }, onchange: function (ev) { aoMudar(ev.target.value); } }, opcoes.map(function (o) {
      if (o.grupo) return el("optgroup", { label: o.grupo }, o.opcoes.map(function (x) { return opcao(x, valor); }));
      return opcao(o, valor);
    }));
  }
  function opcao(o, valor) { return el("option", { value: o.valor, texto: o.rotulo, selected: String(o.valor) === String(valor) }); }
  function entrada(rotulo, valor, op, aoMudar) {
    var o = op || {};
    var x = el("input.r-entrada", { type: "text", "aria-label": rotulo, value: valor === undefined || valor === null ? "" : String(valor), maxlength: o.limite || 60, placeholder: o.dica || null,
      inputmode: o.numero ? "numeric" : null, spellcheck: "false", class: o.numero ? "r-entrada--numero" : "", dataset: { foco: o.foco || rotulo } });
    x.addEventListener("change", function () { aoMudar(x.value, x); });
    return x;
  }
  function interruptor(ligado, rotulo, aoClicar, foco) {
    return el("button.r-interruptor", { type: "button", role: "switch", "aria-checked": String(!!ligado), "aria-label": rotulo, class: ligado ? "r-interruptor--ligado" : "",
      dataset: { foco: foco || rotulo }, onclick: aoClicar }, [el("span.r-interruptor__bola", { "aria-hidden": "true" })]);
  }
  function marca(texto, ligada, aoMudar, foco) {
    return el("label.r-marca", {}, [el("input", { type: "checkbox", checked: !!ligada, dataset: { foco: foco || texto }, onchange: function (ev) { aoMudar(ev.target.checked); } }), el("span", { texto: texto })]);
  }
  function secao(titulo, filhos, op) {
    return el("details.teste-secao", { open: op && op.aberta ? true : null, dataset: { secao: titulo } }, [el("summary", {}, [el("span", { texto: titulo }), op && op.resumo ? el("span.t-mini", { texto: op.resumo }) : null])].concat(filhos));
  }

  /* =================================================================
     INSERIR UM ATRIBUTO NA FÓRMULA
     ================================================================= */

  var MODALIDADES = [
    { valor: "valor", rotulo: "valor do atributo", texto: function (r) { return r; } },
    { valor: "nova", rotulo: "nova rolagem dele", texto: function (r) { return "rolar(" + r + ")"; } },
    { valor: "ultima", rotulo: "último resultado dele", texto: function (r) { return "ultimo(" + r + ")"; } },
  ];

  function inserirReferencia(ctx, campo, opcoes) {
    var entradaDe = campo.entrada || campo;
    var quem = (opcoes && opcoes.vinculado ? [{ valor: "@ATRIBUTO", rotulo: "Atributo vinculado" }] : []).concat((ctx.ficha.atributos || []).map(function (a) {
      return { valor: a.id, rotulo: a.nome + " (" + a.sigla + ")" };
    }));
    /* A referência é escrita na hora de inserir: com a sigla de agora, ou
       pelo nome, se a sigla for de outro atributo. */
    function referencia() {
      var a = U.porId(ctx.ficha.atributos, sAtributo.value);
      return a ? T.referenciaPara(ctx.ficha, a) : sAtributo.value;
    }
    var sAtributo = selecao("Atributo a inserir", quem, quem[0] && quem[0].valor, function () {}, "ins-a");
    var sModo = selecao("O que inserir", MODALIDADES, "valor", function () {}, "ins-m");
    return el("details.teste-inserir", {}, [
      el("summary.t-mini", { texto: "Inserir um atributo na fórmula" }),
      el("div.faixa", {}, [sAtributo, sModo, botao("Inserir", function () {
        var texto = MODALIDADES.filter(function (m) { return m.valor === sModo.value; })[0].texto(referencia());
        var v = entradaDe.value, i = entradaDe.selectionStart === null ? v.length : entradaDe.selectionStart, f = entradaDe.selectionEnd === null ? v.length : entradaDe.selectionEnd;
        var antes = v.slice(0, i), depois = v.slice(f);
        /* Emendar dois valores sem conta no meio daria erro: entra um +. */
        if (/[A-Za-z0-9)}]\s*$/.test(antes)) texto = (/\s$/.test(antes) ? "" : " ") + "+ " + texto;
        entradaDe.value = antes + texto + depois;
        entradaDe.dispatchEvent(new Event("input", { bubbles: true }));
        entradaDe.dispatchEvent(new Event("change", { bubbles: true }));
      })]),
    ]);
  }

  /* =================================================================
     SOBRE A PERÍCIA (modo normal) — só leitura
     ================================================================= */

  function composicao(ctx, p) {
    var c = T.compor(ctx.ficha, p);
    var previa = T.previaDaPericia(ctx.ficha, p, c);
    var linhas = [];
    function linha(a, b) { linhas.push(el("dt", { texto: a }), el("dd", { texto: b })); }
    linha("Rola", (previa.ok ? previa.texto : previa.mensagem) + (c.origem.formula ? " — de “" + c.origem.formula + "”" : !c.formula && c.atributo ? " — " + c.atributo.nome + (c.origem.atributo ? ", herdado de " + c.origem.atributo : "") : ""));
    function soma(nome, l) {
      l.forEach(function (x) { linha(nome, (x.dado ? (x.operacao === "-" ? "−" : "+") + x.dado : U.comSinal(x.valor)) + (x.origem ? " — de " + x.origem : "")); });
    }
    soma("Bônus", c.bonus); soma("Temporário", c.temporario); soma("Dado extra", c.dados);
    c.componentes.forEach(function (x) { linha(x.rotulo, (x.dado ? (x.operacao === "-" ? "−" : "+") + x.dado : U.comSinal(x.valor)) + " — pela regra “" + x.regra + "”"); });
    return { c: c, el: el("div.pilha--curta", { class: "pilha" }, [el("dl.r-dados", {}, linhas)].concat(c.avisos.map(function (a) { return el("p.t-mini.t-aviso", { texto: a }); }))) };
  }

  function explicacao(ctx, regra, origem) {
    return el("div.teste-explica", {}, [el("strong", { texto: regra.nome + (origem ? " (de " + origem + ")" : "") })].concat(T.explicarRegra(ctx.ficha, regra).map(function (l) { return el("p.t-mini", { texto: l }); })));
  }

  function regrasAtivas(ctx, p) { return T.regrasDe(ctx.ficha, p).filter(function (x) { return x.regra.ativa && !x.fora; }); }

  function sobre(ctx, p, rolar) {
    var ativas = regrasAtivas(ctx, p);
    UI.modal({
      titulo: T.rotulo(ctx.ficha, p),
      conteudo: [
        p.descricao ? el("p.pericia-descricao", { texto: p.descricao }) : null,
        composicao(ctx, p).el,
        ativas.length ? el("h4.t-rotulo", { texto: "Automação ativa" }) : null,
      ].concat(ativas.map(function (x) { return explicacao(ctx, x.regra, x.origem); })).filter(Boolean),
      botoes: [{ rotulo: "Fechar", classe: "r-botao--fantasma" }, { rotulo: "Rolar", classe: "r-botao--principal", aoClicar: function (f) { f(); rolar(); } }],
    });
  }

  /* =================================================================
     A JANELA AVANÇADA
     ================================================================= */

  function abrir(ctx, dono, tipo) {
    var ficha = ctx.ficha;
    var corpo = el("div.pilha.teste-janela", {});
    var gerindo = false;

    function mudou() { ctx.alterou(); pintar(); }

    /* Redesenha mantendo o foco e o que estava aberto. */
    function pintar() {
      var ativo = document.activeElement && corpo.contains(document.activeElement) ? document.activeElement.dataset.foco : "";
      var abertas = {};
      U.$$("details[data-secao]", corpo).forEach(function (d) { abertas[d.dataset.secao] = d.open; });
      U.trocar(corpo, montar());
      U.$$("details[data-secao]", corpo).forEach(function (d) { if (abertas[d.dataset.secao] !== undefined) d.open = abertas[d.dataset.secao]; });
      if (ativo) U.$$("[data-foco]", corpo).some(function (x) { if (x.dataset.foco !== ativo) return false; x.focus(); return true; });
    }

    function montar() {
      var proprias = dono.regras || [];
      var ligadas = proprias.filter(function (r) { return r.ativa; }).length;
      var partes = [ctx.ehRascunho ? el("p.t-mini.t-aviso", { texto: "O que mudar aqui só vale depois de concluir e aplicar a janela de baixo." }) : null, el("p.t-mini", { texto: tipo === "padrao"
        ? "Um padrão é compartilhado: mudar aqui muda todas as perícias vinculadas a ele."
        : "Tudo aqui é opcional. Abrir ou fechar esta janela não liga nem desliga regra nenhuma." })];
      if (tipo === "padrao") partes.push(doPadrao());
      partes.push(secao("Regras em blocos", [].concat(
        tipo === "pericia" ? herdadas() : [],
        proprias.map(function (r, i) { return cartao(r, i, proprias); }),
        [el("div.faixa", {}, [botao("+ Nova regra", function () {
          if (!Array.isArray(dono.regras)) dono.regras = [];
          dono.regras.push(T.normalizarRegra({ nome: "Regra " + (dono.regras.length + 1), ramos: [{ condicao: { op: "e", itens: [novaCondicao()] }, efeitos: [{ tipo: "componente", nome: "Bônus" }] }] }));
          mudou();
        }, { desligado: proprias.length >= T.MAX.regras })]), ajuda()]),
      { aberta: true, resumo: proprias.length ? ligadas + " de " + proprias.length + " ativa(s)" : "nenhuma" }));
      if (tipo === "pericia") {
        partes.push(secao("Campos auxiliares", campos(), { aberta: T.camposDe(ficha).length > 0, resumo: String(T.camposDe(ficha).length) }));
        partes.push(secao("Padrões", padroes(), { resumo: T.padroesQueValem(ficha, dono).length + " valendo" }));
        partes.push(secao("Como a perícia fica", [composicao(ctx, dono).el], { aberta: true }));
      } else partes.push(secao("Campos auxiliares", campos(), { resumo: String(T.camposDe(ficha).length) }));
      return partes.filter(Boolean);
    }

    function ajuda() {
      return el("details.teste-inserir", {}, [el("summary.t-mini", { texto: "Como funciona, com um exemplo" }),
        el("p.t-mini", { texto: "Numa regra roda um bloco só: o primeiro cuja condição vale; se nenhum valer, o SENÃO. Regras diferentes somam o que fazem — a menos que definam o mesmo componente: aí vale a última da lista." }),
        el("p.t-mini", { texto: "Exemplo: crie os campos “Treinada” e “Especializada” (marcadores). SE “Especializada” está ativo: definir “Bônus de conhecimento” como 1d8. SENÃO SE “Treinada” está ativo: como 1d6. SENÃO: nada. Os nomes e os valores são seus." })]);
    }

    /* ---------- regras que vieram de fora ---------- */

    function herdadas() {
      return T.regrasDe(ficha, dono).filter(function (x) { return !x.propria; }).map(function (x) {
        return el("div.teste-herdada", {}, [explicacao(ctx, x.regra, x.origem),
          x.regra.ativa ? marca("Usar aqui", !x.fora, function (v) {
            var l = (dono.semRegras || []).filter(function (id) { return id !== x.regra.id; });
            if (!v) l.push(x.regra.id);
            if (l.length) dono.semRegras = l; else delete dono.semRegras;
            mudou();
          }, "usar-" + x.regra.id) : el("span.etiqueta", { texto: "desligada na origem" })]);
      });
    }

    /* ---------- uma regra ---------- */

    function cartao(r, i, todas) {
      function mover(d) { todas.splice(i, 1); todas.splice(i + d, 0, r); mudou(); }
      /* Concedida pela progressão: só consulta. Quem tira é desfazer a
         aquisição (aba Progressão), que sabe o que ela pôs. */
      if (r.sempre) return el("div.teste-regra.teste-regra--ativa.teste-regra--concedida", {}, [
        el("div.teste-regra__topo", {}, [el("strong", { texto: r.nome }), el("span.etiqueta", { texto: r.concedida || "Concedida" })]),
        el("div.teste-explica", {}, T.explicarRegra(ficha, r).map(function (l) { return el("p.t-mini", { texto: l }); })),
        el("p.t-mini", { texto: "Para tirar, desfaça a aquisição na aba Progressão." }),
      ]);
      return el("div.teste-regra", { class: r.ativa ? "teste-regra--ativa" : "" }, [
        el("div.teste-regra__topo", {}, [
          entrada("Nome da regra", r.nome, { foco: "n-" + r.id }, function (v, x) { r.nome = U.aparar(v, 60) || r.nome; x.value = r.nome; mudou(); }),
          el("span.faixa", {}, [interruptor(r.ativa, (r.ativa ? "Desativar " : "Ativar ") + r.nome, function () { r.ativa = !r.ativa; mudou(); }, "at-" + r.id),
            el("span.t-mini", { texto: r.ativa ? "Ativa" : "Desligada" })]),
        ]),
        el("div", {}, r.ramos.map(function (ramo, k) { return bloco(r, ramo, k); })),
        el("div.faixa", {}, [
          botao("+ SENÃO SE", function () {
            var fim = r.ramos.length - (r.ramos[r.ramos.length - 1].tipo === "senao" ? 1 : 0);
            r.ramos.splice(fim, 0, { id: U.uuid(), tipo: "senaoSe", condicao: { op: "e", itens: [novaCondicao()] }, efeitos: [] });
            mudou();
          }, { foco: "ss-" + r.id, desligado: r.ramos.length >= T.MAX.ramos }),
          r.ramos[r.ramos.length - 1].tipo === "senao" ? null : botao("+ SENÃO", function () { r.ramos.push({ id: U.uuid(), tipo: "senao", efeitos: [] }); mudou(); }, { foco: "sn-" + r.id }),
          botao("↑", function () { mover(-1); }, { rotulo: "Subir " + r.nome, desligado: i === 0, foco: "up-" + r.id }),
          botao("↓", function () { mover(1); }, { rotulo: "Descer " + r.nome, desligado: i === todas.length - 1, foco: "dn-" + r.id }),
          botao("Duplicar regra", function () { T.duplicarRegra(todas, r).ativa = false; mudou(); }, { foco: "du-" + r.id }),
          botao("Remover regra", function () {
            UI.confirmar({ titulo: "Remover “" + r.nome + "”?", texto: "Os blocos desta regra são apagados.", rotuloConfirmar: "Remover", perigo: true }).then(function (sim) {
              if (!sim) return;
              dono.regras = todas.filter(function (x) { return x !== r; });
              if (!dono.regras.length && tipo !== "padrao") delete dono.regras;
              mudou();
            });
          }, { classe: "r-botao--fantasma", foco: "rm-" + r.id }),
        ]),
        el("div.teste-explica", {}, T.explicarRegra(ficha, r).map(function (l) { return el("p.t-mini", { texto: l }); })),
      ]);
    }

    var NOMES = { se: "SE", senaoSe: "SENÃO SE", senao: "SENÃO" };

    function bloco(r, ramo, k) {
      return el("div.teste-bloco", {}, [
        el("div.teste-bloco__topo", {}, [el("strong", { texto: NOMES[ramo.tipo] }),
          el("span.faixa", {}, [
            ramo.tipo === "senao" ? null : botao("Duplicar", function () {
              var novo = T.comIdsNovos(ramo); novo.tipo = "senaoSe"; r.ramos.splice(k + 1, 0, novo); mudou();
            }, { rotulo: "Duplicar o bloco " + NOMES[ramo.tipo], foco: "bd-" + ramo.id, classe: "r-botao--fantasma", desligado: r.ramos.length >= T.MAX.ramos }),
            k === 0 ? null : botao("Remover", function () { r.ramos.splice(k, 1); mudou(); }, { rotulo: "Remover o bloco " + NOMES[ramo.tipo], foco: "br-" + ramo.id, classe: "r-botao--fantasma" }),
          ])]),
        ramo.condicao ? grupo(ramo.condicao, 0, ramo.id) : null,
        el("span.t-mini", { texto: ramo.tipo === "senao" ? "Quando nada acima vale:" : "Então:" }),
        el("div", {}, ramo.efeitos.map(function (e) { return efeito(ramo, e); })),
        botao("+ Resultado", function () { ramo.efeitos.push({ id: U.uuid(), tipo: "componente", nome: "Bônus", operacao: "+", valor: "" }); mudou(); }, { foco: "ef-" + ramo.id, desligado: ramo.efeitos.length >= T.MAX.efeitos }),
      ]);
    }

    /* ---------- condições ---------- */

    function novaCondicao() {
      var c = T.camposDe(ficha)[0];
      return c ? iniciar({ fonte: "campo", alvo: c.id }) : iniciar({ fonte: "atributo", alvo: ficha.atributos[0].id });
    }
    function iniciar(c) {
      c.cmp = T.COMPARACOES[T.tipoDaCondicao(ficha, c)][0][0];
      delete c.valor;
      return c;
    }

    function grupo(g, nivel, chave) {
      return el("div.teste-grupo", { class: nivel ? "teste-grupo--dentro" : "" }, [
        g.itens.length > 1 ? selecao("Como as condições se juntam", [{ valor: "e", rotulo: "Todas valem (E)" }, { valor: "ou", rotulo: "Pelo menos uma vale (OU)" }], g.op, function (v) { g.op = v; mudou(); }, "op-" + chave) : null,
      ].concat(g.itens.map(function (c, i) {
        var tirar = botao("×", function () { g.itens.splice(i, 1); mudou(); }, { rotulo: "Remover a condição", foco: "ct-" + chave + i, classe: "r-botao--fantasma" });
        return el("div.teste-linha", {}, (Array.isArray(c.itens) ? [grupo(c, nivel + 1, chave + "." + i)] : condicao(c, chave + "." + i)).concat([tirar]));
      }), [el("div.faixa", {}, [
        botao("+ Condição", function () { g.itens.push(novaCondicao()); mudou(); }, { foco: "c+" + chave, desligado: g.itens.length >= T.MAX.itens }),
        nivel < T.MAX.grupos - 1 ? botao("+ Grupo", function () { g.itens.push({ op: "ou", itens: [novaCondicao(), novaCondicao()] }); mudou(); }, { dica: "Condições entre parênteses, com o próprio E ou OU", foco: "g+" + chave, classe: "r-botao--fantasma" }) : null,
      ])]));
    }

    function condicao(c, chave) {
      function itens(fonte, l) { return (l || []).map(function (x) { return { valor: fonte + ":" + x.id, rotulo: x.nome }; }); }
      var grupos = [
        { grupo: "Campos auxiliares", opcoes: itens("campo", T.camposDe(ficha)) },
        { grupo: "Valor do atributo", opcoes: itens("atributo", ficha.atributos) },
        { grupo: "Campos da ficha", opcoes: itens("custom", ficha.camposCustomizados) },
        { grupo: "Progressão", opcoes: global.RAMAProgressao && ficha.progressao ? global.RAMAProgressao.referencias(ficha).map(function (r) { return { valor: "progressao:" + r.id, rotulo: r.nome + " (@" + r.sigla + ")" }; }) : [] },
        { grupo: "Nesta rolagem", opcoes: T.FONTES.filter(function (f) { return f.contexto; }).map(function (f) { return { valor: f.valor + ":", rotulo: f.rotulo }; }) },
      ].filter(function (g) { return g.opcoes.length; });
      var atual = c.fonte + ":" + (c.alvo || "");
      if (!grupos.some(function (g) { return g.opcoes.some(function (o) { return o.valor === atual; }); })) grupos.unshift({ valor: atual, rotulo: "Escolha…" });
      var tipoDoValor = T.tipoDaCondicao(ficha, c);
      var partes = [
        selecao("O que consultar", grupos, atual, function (v) {
          var i = v.indexOf(":");
          c.fonte = v.slice(0, i);
          if (v.slice(i + 1)) c.alvo = v.slice(i + 1); else delete c.alvo;
          iniciar(c); mudou();
        }, "cf-" + chave),
        selecao("Comparação", T.COMPARACOES[tipoDoValor].map(function (x) { return { valor: x[0], rotulo: x[1] }; }), c.cmp, function (v) { c.cmp = v; mudou(); }, "cc-" + chave),
      ];
      if (T.SEM_VALOR.indexOf(c.cmp) >= 0) return partes;
      var lista = { pericia: ficha.pericias && T.agrupar(ficha, ficha.pericias).map(function (p) { return { valor: p.id, rotulo: T.rotulo(ficha, p) }; }),
        atributo: itens("", ficha.atributos).map(function (o) { return { valor: o.valor.slice(1), rotulo: o.rotulo }; }),
        opcao: ((T.camposDe(ficha).filter(function (x) { return x.id === c.alvo; })[0] || {}).opcoes || []).map(function (o) { return { valor: o.id, rotulo: o.nome }; }) }[tipoDoValor];
      partes.push(lista
        ? selecao("Valor", [{ valor: "", rotulo: "Escolha…" }].concat(lista), c.valor || "", function (v) { c.valor = v; mudou(); }, "cv-" + chave)
        : entrada("Valor", c.valor, { numero: tipoDoValor === "numero", limite: tipoDoValor === "numero" ? 6 : 200, foco: "cv-" + chave }, function (v) {
            if (tipoDoValor === "numero") { if (U.aparar(v) === "") delete c.valor; else c.valor = U.inteiro(v, 0); } else c.valor = U.aparar(v, 200);
            mudou();
          }));
      return partes;
    }

    /* ---------- resultados ---------- */

    function efeito(ramo, e) {
      var tipos = T.EFEITOS.filter(function (x) { return !(x.soPericia && tipo === "atributo"); });
      var linha = [selecao("Resultado", tipos, e.tipo, function (v) {
        var id = e.id;
        Object.keys(e).forEach(function (k) { delete e[k]; });
        e.id = id; e.tipo = v;
        if (v === "componente") { e.nome = "Bônus"; e.operacao = "+"; e.valor = ""; }
        if (v === "bonus") e.valor = 0;
        if (v === "dados") { e.operacao = "+"; e.dado = ""; }
        if (v === "rolagem") e.formula = "";
        if (v === "contagem") e.valor = "soma";
        mudou();
      }, "et-" + e.id)];
      function sinal() { var s = selecao("Somar ou subtrair", [{ valor: "+", rotulo: "+" }, { valor: "-", rotulo: "−" }], e.operacao, function (v) { e.operacao = v; mudou(); }, "es-" + e.id); s.classList.add("r-selecao--sinal"); return s; }
      var depois = null;
      if (e.tipo === "componente") {
        linha.push(entrada("Nome do componente", e.nome, { foco: "en-" + e.id }, function (v) { e.nome = U.aparar(v, 60); mudou(); }), sinal(),
          entrada("Número ou dado", e.valor, { limite: 12, dica: "2 ou 1d6", foco: "ev-" + e.id }, function (v, x) {
            var novo = T.valorDeComponente(v);
            if (U.aparar(v) && !novo) { x.value = e.valor; UI.avisoErro("Use um número (2) ou um dado (1d6)."); return; }
            e.valor = novo; mudou();
          }));
        depois = marca("Somar com outro componente de mesmo nome", e.acumula, function (v) { if (v) e.acumula = true; else delete e.acumula; mudou(); }, "ea-" + e.id);
      }
      if (e.tipo === "bonus") linha.push(entrada("Novo bônus", e.valor, { numero: true, limite: 4, foco: "ev-" + e.id }, function (v) { e.valor = U.inteiro(v, 0); mudou(); }));
      if (e.tipo === "dados") linha.push(sinal(), entrada("Novo dado extra", e.dado, { limite: 12, dica: "vazio: nenhum", foco: "ev-" + e.id }, function (v, x) {
        var novo = D.normalizar(v) || "";
        if (U.aparar(v) && !novo) { x.value = e.dado; UI.avisoErro("Use um dado, como 1d6."); return; }
        e.dado = novo; mudou();
      }));
      if (e.tipo === "contagem") linha.push(selecao("Contagem", contagens(), e.valor, function (v) { e.valor = v; mudou(); }, "ev-" + e.id));
      if (e.tipo === "rolagem") {
        var campo = entrada("Fórmula", e.formula, { limite: 1000, dica: "1d20 + @ATRIBUTO", foco: "ev-" + e.id }, function (v) { e.formula = D.guardarFormula(v); mudou(); });
        linha.push(campo);
        var p = e.formula ? T.previaDeTexto(ficha, e.formula, onde()) : null;
        depois = el("div", {}, [p ? el("p.t-mini" + (p.ok ? "" : ".t-erro"), { texto: p.ok ? "Com os valores de agora: " + p.texto : p.mensagem }) : null, inserirReferencia(ctx, campo, { vinculado: tipo !== "atributo" })]);
      }
      linha.push(botao("×", function () { ramo.efeitos = ramo.efeitos.filter(function (x) { return x !== e; }); mudou(); }, { rotulo: "Remover o resultado", foco: "ex-" + e.id, classe: "r-botao--fantasma" }));
      return el("div.teste-efeito", {}, [el("div.teste-linha", {}, linha), depois]);
    }

    function onde() { return tipo === "pericia" ? { pericia: dono } : tipo === "atributo" ? { atributo: dono } : null; }
    function contagens() { return D.CONTAGENS.map(function (c) { return { valor: c, rotulo: T.ROTULOS_DE_CONTAGEM[c] }; }); }

    /* ---------- campos auxiliares ---------- */

    function campos() {
      var l = T.camposDe(ficha);
      var partes = [];
      if (tipo === "pericia" && l.length) partes.push(el("div.teste-campos", {}, l.map(valorDoCampo)));
      if (!l.length) partes.push(el("p.t-mini", { texto: "Campos com os nomes que você quiser (marcador, número, texto ou opção), para as regras consultarem." }));
      partes.push(botao(gerindo ? "Pronto" : "Criar ou editar campos…", function () { gerindo = !gerindo; mudou(); }, { foco: "gerir" }));
      if (gerindo) partes = partes.concat(l.map(editarCampo), [botao("+ Campo", function () {
        T.garantirTestes(ficha).campos.push(T.normalizarCampo({ nome: "Novo campo", tipo: "marcador" })); mudou();
      }, { desligado: l.length >= T.MAX.campos })]);
      return partes;
    }

    function valorDoCampo(c) {
      var deFicha = c.escopo === "ficha";
      var herda = dono.paiId && !deFicha;
      var tem = !deFicha && dono.campos && dono.campos[c.id] !== undefined;
      var valor = T.valorDoCampo(ficha, c, dono);
      function gravar(v) {
        if (deFicha) c.valor = T.valorDoTipo(c, v);
        else if (v === undefined) { delete dono.campos[c.id]; if (!Object.keys(dono.campos).length) delete dono.campos; }
        else { if (!dono.campos) dono.campos = {}; dono.campos[c.id] = T.valorDoTipo(c, v); }
        mudou();
      }
      var foco = "vc-" + c.id;
      var controle = c.tipo === "marcador" ? marca(c.nome, valor, gravar, foco)
        : c.tipo === "opcao" ? selecao(c.nome, [{ valor: "", rotulo: "Nenhuma" }].concat(c.opcoes.map(function (o) { return { valor: o.id, rotulo: o.nome }; })), valor, gravar, foco)
        : entrada(c.nome, valor, { numero: c.tipo === "numero", limite: 200, foco: foco }, gravar);
      return el("div.teste-campo", {}, [c.tipo === "marcador" ? null : el("span.r-rotulo", { texto: c.nome }), controle,
        deFicha ? el("span.t-mini", { texto: "um valor para a ficha toda" }) : null,
        herda && !tem ? el("span.t-mini", { texto: "herdado da principal" }) : null,
        herda && tem ? botao("Voltar a herdar", function () { gravar(undefined); }, { foco: "hc-" + c.id, classe: "r-botao--fantasma" }) : null]);
    }

    function editarCampo(c) {
      return el("div.teste-linha.teste-linha--caixa", {}, [
        entrada("Nome do campo", c.nome, { foco: "fn-" + c.id }, function (v, x) { c.nome = U.aparar(v, 60) || c.nome; x.value = c.nome; mudou(); }),
        selecao("Tipo do campo", T.TIPOS_DE_CAMPO, c.tipo, function (v) {
          Object.assign(c, T.normalizarCampo({ id: c.id, nome: c.nome, tipo: v, escopo: c.escopo, opcoes: c.opcoes }));
          if (v !== "opcao") delete c.opcoes;
          (ficha.pericias || []).forEach(function (p) { if (p.campos) delete p.campos[c.id]; });
          mudou();
        }, "ft-" + c.id),
        selecao("Onde vale", [{ valor: "pericia", rotulo: "Um valor em cada perícia" }, { valor: "ficha", rotulo: "Um valor para a ficha" }], c.escopo, function (v) { c.escopo = v; mudou(); }, "fe-" + c.id),
        c.tipo === "opcao" ? entrada("Opções, separadas por vírgula", c.opcoes.map(function (o) { return o.nome; }).join(", "), { limite: 600, dica: "Norte, Sul", foco: "fo-" + c.id }, function (v) {
          /* A opção com o mesmo nome — ou na mesma posição, se foi só
             renomeada — continua sendo ela: as regras não se perdem. */
          var nomes = v.split(",").map(function (x) { return U.aparar(x, 60); }).filter(function (x, i, t) { return x && t.indexOf(x) === i; });
          var antigas = c.opcoes;
          c.opcoes = nomes.map(function (n, i) {
            var mesma = antigas.filter(function (o) { return o.nome === n; })[0] || (nomes.length === antigas.length && nomes.indexOf(antigas[i].nome) < 0 ? antigas[i] : null);
            return { id: mesma ? mesma.id : U.uuid(), nome: n };
          }).slice(0, T.MAX.opcoes);
          mudou();
        }) : null,
        botao("Remover", function () {
          var usam = T.regrasQueConsultam(ficha, c.id);
          UI.confirmar({ titulo: "Remover o campo “" + c.nome + "”?", texto: usam.length ? usam.length + " regra(s) consultam este campo (" + usam.map(function (r) { return r.nome; }).join(", ") + ") e param de rodar até você trocar a condição." : "Nenhuma regra usa este campo.", rotuloConfirmar: "Remover", perigo: true }).then(function (sim) {
            if (!sim) return;
            ficha.testes.campos = l0().filter(function (x) { return x !== c; });
            (ficha.pericias || []).forEach(function (p) { if (p.campos) delete p.campos[c.id]; });
            mudou();
          });
        }, { rotulo: "Remover o campo " + c.nome, foco: "fr-" + c.id, classe: "r-botao--fantasma" }),
      ]);
    }
    function l0() { return T.camposDe(ficha); }

    /* ---------- padrões ---------- */

    function padroes() {
      var todos = T.padroesDe(ficha);
      var valendo = T.padroesQueValem(ficha, dono);
      var partes = [el("p.t-mini", { texto: "Um padrão guarda fórmula, bônus, dados e regras para várias perícias. Vinculada, a perícia acompanha as mudanças dele; copiada, ela fica independente." })];
      todos.forEach(function (x) {
        partes.push(el("div.teste-linha.teste-linha--caixa", {}, [
          marca(x.nome + (x.todas ? " (todas as perícias)" : ""), valendo.indexOf(x) >= 0, function (v) {
            function por(k, entra) {
              var l = (dono[k] || []).filter(function (id) { return id !== x.id; });
              if (entra) l.push(x.id);
              if (l.length) dono[k] = l; else delete dono[k];
            }
            /* Dispensar vale para os gerais e para o que vem da principal. */
            por("padroes", v && !x.todas);
            por("semPadroes", !v && (x.todas || !!dono.paiId));
            mudou();
          }, "pv-" + x.id),
          botao("Editar…", function () { abrir(ctx, x, "padrao").aoTerminar = pintar; }, { rotulo: "Editar o padrão " + x.nome, foco: "pe-" + x.id }),
          botao("Copiar para esta perícia", function () { T.copiarPadrao(ficha, dono, x); mudou(); UI.avisoOk("Copiado. Daqui em diante, mudar o padrão não muda esta perícia."); }, { foco: "pc-" + x.id, classe: "r-botao--fantasma" }),
        ]));
      });
      partes.push(el("div.faixa", {}, [
        botao("+ Novo padrão", function () {
          var novo = T.normalizarPadrao({ nome: "Padrão " + (todos.length + 1) });
          T.garantirTestes(ficha).padroes.push(novo);
          ctx.alterou();
          abrir(ctx, novo, "padrao").aoTerminar = pintar;
        }, { desligado: todos.length >= T.MAX.padroes }),
        botao("Guardar esta perícia como padrão", function () {
          var novo = T.padraoDaPericia(dono);
          T.garantirTestes(ficha).padroes.push(novo); mudou();
          UI.avisoOk("“" + novo.nome + "” virou um padrão, com uma cópia do que esta perícia tem. Vincule outras perícias a ele.");
        }, { desligado: todos.length >= T.MAX.padroes }),
      ]));
      if (valendo.length && !dono.paiId) partes.push(modoDe("bonus", "Bônus"), modoDe("dados", "Dados extras"));
      if (valendo.length || dono.paiId) partes.push(modoDe("regras", "Regras"));
      return partes;
    }

    function modoDe(chave, nome) {
      return UI.campo({ rotulo: nome + " que vêm de fora", tipo: "selecao", valor: T.modo(dono, chave),
        opcoes: [{ valor: "somar", rotulo: "Somar aos desta perícia" }, { valor: "substituir", rotulo: "Usar só os desta perícia" }],
        aoMudar: function (v) { definirModo(dono, chave, v === "somar" ? "" : v); mudou(); } });
    }

    function doPadrao() {
      var usam = (ficha.pericias || []).filter(function (p) { return T.padroesQueValem(ficha, p).indexOf(dono) >= 0; });
      var formula = entrada("Fórmula do padrão", dono.formula, { limite: 1000, dica: "opcional: 1d20 + @ATRIBUTO" }, function (v) { dono.formula = D.guardarFormula(v); mudou(); });
      var p = dono.formula ? T.previaDeTexto(ficha, dono.formula, null) : null;
      return el("div.pilha--curta", { class: "pilha" }, [
        el("div.teste-linha", {}, [entrada("Nome do padrão", dono.nome, {}, function (v, x) { dono.nome = U.aparar(v, 60) || dono.nome; x.value = dono.nome; mudou(); }),
          marca("Vale para todas as perícias", dono.todas, function (v) { dono.todas = v; mudou(); })]),
        el("p.t-mini", { texto: usam.length ? "Valendo em: " + usam.map(function (x) { return T.rotulo(ficha, x); }).join(", ") + "." : "Nenhuma perícia usa este padrão ainda." }),
        el("div.teste-linha", {}, [el("span.r-rotulo", { texto: "Rolagem" }), formula, dono.formula ? selecao("Como os dados contam", contagens(), dono.contagem, function (v) { dono.contagem = v; mudou(); }) : null]),
        p ? el("p.t-mini" + (p.ok ? "" : ".t-erro"), { texto: p.ok ? "Exemplo com " + ficha.atributos[0].nome + ": " + p.texto : p.mensagem }) : el("p.t-mini", { texto: "Vazia: cada perícia rola o próprio atributo." }),
        inserirReferencia(ctx, formula, { vinculado: true }),
        el("div.teste-linha", {}, [el("span.r-rotulo", { texto: "Bônus" }), entrada("Bônus do padrão", dono.bonus, { numero: true, limite: 4 }, function (v) { dono.bonus = U.inteiro(v, 0); mudou(); }),
          el("span.r-rotulo", { texto: "Dados extras" }), entrada("Dados extras do padrão", dono.dadosExtras.map(function (m) { return (m.operacao === "-" ? "-" : "+") + m.dado; }).join(" "), { limite: 80, dica: "+1d6 -1d4" }, function (v, x) {
            var partes = U.aparar(v).split(/\s+/).filter(Boolean).map(function (t) { return { id: U.uuid(), operacao: t[0] === "-" ? "-" : "+", dado: D.normalizar(t.replace(/^[+-]/, "")) }; });
            if (partes.some(function (d) { return !d.dado; })) { UI.avisoErro("Use dados como +1d6 ou -1d4, separados por espaço."); x.value = ""; mudou(); return; }
            dono.dadosExtras = partes; mudou();
          })]),
        el("div", {}, [botao("Remover este padrão", function () {
          UI.confirmar({ titulo: "Remover o padrão “" + dono.nome + "”?", texto: usam.length ? usam.length + " perícia(s) deixam de usar a fórmula, o bônus, os dados e as regras dele. Para mantê-los, copie o padrão para elas antes." : "Nenhuma perícia usa este padrão.", rotuloConfirmar: "Remover", perigo: true }).then(function (sim) {
            if (!sim) return;
            ficha.testes.padroes = T.padroesDe(ficha).filter(function (x) { return x !== dono; });
            T.ligar(ficha, ficha.atributos[0].id);
            ctx.alterou(); m.fechar();
          });
        }, { classe: "r-botao--perigo" })]),
      ]);
    }

    pintar();
    var m = UI.modal({
      titulo: (tipo === "padrao" ? "Padrão · " : "Avançado · ") + (tipo === "pericia" ? T.rotulo(ficha, dono) : dono.nome),
      largo: true, conteudo: [corpo], botoes: [{ rotulo: ctx.ehRascunho ? "Concluir" : "Fechar", classe: "r-botao--principal" }],
      aoFechar: function () { if (m.aoTerminar) m.aoTerminar(); else ctx.redesenhar(); },
    });
    return m;
  }

  /* Guarda um modo de herança; vazio volta ao de sempre. */
  function definirModo(p, chave, valor) {
    var modos = Object.assign({}, p.modos || {});
    if (valor) modos[chave] = valor; else delete modos[chave];
    if (Object.keys(modos).length) p.modos = modos; else delete p.modos;
  }

  global.RAMARegrasDeTeste = { abrir: abrir, sobre: sobre, composicao: composicao, inserirReferencia: inserirReferencia, regrasAtivas: regrasAtivas, definirModo: definirModo };
})(window);
