/* =====================================================================
   R.A.M.A. — editor de um modelo de progressão personalizada
   ---------------------------------------------------------------------
   O mesmo editor serve à ficha Universal (aba Progressão, em edição) e
   ao Homebrew (o modelo reutilizável). Trabalha numa cópia: nada muda
   até "Salvar", e salvar não aplica nada a personagem nenhum — aplicar é
   decisão da aba Progressão, com prévia.

   O uso básico é por campos, seletores e botões ("Adicionar etapa",
   "Adicionar ganho", "Adicionar escolha"). Fórmulas e requisitos em
   blocos são opcionais. A validação aparece embaixo, ao vivo, com frase
   de gente; ela não concede, não gasta e não sorteia.

   Toda descrição vira texto (textContent) — nada do que a pessoa escreve
   é interpretado como HTML.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;
  function P() { return global.RAMAProgressao; }
  function T() { return global.RAMATestes; }
  function D() { return global.RAMADados; }

  /* ---------------- peças de formulário ---------------- */

  function botao(texto, aoClicar, op) {
    var o = op || {};
    return el("button.r-botao.r-botao--mini", { type: "button", texto: texto, class: o.classe || "", "aria-label": o.rotulo || null, title: o.dica || null,
      disabled: o.desligado || null, dataset: { foco: o.foco || texto }, onclick: aoClicar });
  }
  function rotulado(rotulo, controle, op) {
    return el("label.r-campo.prog-campo", { class: op && op.classe ? op.classe : "" }, [el("span.r-rotulo", { texto: rotulo }), controle, op && op.ajuda ? el("span.t-mini", { texto: op.ajuda }) : null]);
  }
  function texto(rotulo, valor, aoMudar, op) {
    var o = op || {};
    var x = el("input.r-entrada", { type: "text", value: valor === undefined || valor === null ? "" : String(valor), maxlength: o.limite || 80, placeholder: o.dica || null,
      inputmode: o.numero ? "decimal" : null, spellcheck: o.numero ? "false" : null, dataset: { foco: o.foco || rotulo } });
    x.addEventListener("input", function () { aoMudar(x.value, x, false); });
    x.addEventListener("change", function () { aoMudar(x.value, x, true); });
    return rotulado(rotulo, x, o);
  }
  function numero(rotulo, valor, aoMudar, op) {
    var o = Object.assign({ numero: true, limite: 10 }, op || {});
    return texto(rotulo, valor, function (v, x, fim) {
      var t = String(v).trim().replace(",", ".");
      if (t === "" && o.nulo) { aoMudar(null, fim); return; }
      var n = parseFloat(t);
      if (!Number.isFinite(n)) { if (fim) { x.value = valor === null || valor === undefined ? "" : String(valor); } return; }
      aoMudar(n, fim);
    }, o);
  }
  function area(rotulo, valor, aoMudar, op) {
    var o = op || {};
    var x = el("textarea.r-entrada.prog-area", { rows: o.linhas || 3, maxlength: o.limite || 8000, placeholder: o.dica || null, dataset: { foco: o.foco || rotulo } });
    x.value = valor || "";
    x.addEventListener("input", function () { aoMudar(x.value, false); });
    x.addEventListener("change", function () { aoMudar(x.value, true); });
    return rotulado(rotulo, x, o);
  }
  function selecao(rotulo, opcoes, valor, aoMudar, op) {
    var o = op || {};
    function opcao(x) { return el("option", { value: x.valor, texto: x.rotulo, selected: String(x.valor) === String(valor), dataset: x.ent ? { ent: x.ent } : null }); }
    var s = el("select.r-selecao", { "aria-label": rotulo, dataset: { foco: o.foco || rotulo }, onchange: function (ev) { aoMudar(ev.target.value); } }, opcoes.map(function (x) {
      return x.grupo ? el("optgroup", { label: x.grupo }, x.opcoes.map(opcao)) : opcao(x);
    }));
    return o.solta ? s : rotulado(rotulo, s, o);
  }
  function marca(rotuloTexto, ligada, aoMudar, foco) {
    return el("label.r-marca.prog-marca", {}, [el("input", { type: "checkbox", checked: !!ligada, dataset: { foco: foco || rotuloTexto }, onchange: function (ev) { aoMudar(ev.target.checked); } }), el("span", { texto: rotuloTexto })]);
  }
  /* Texto da pessoa, com os parágrafos, sem virar HTML. */
  function paragrafos(t, classe) {
    if (!t) return null;
    return el("div.prog-texto", { class: classe || "", texto: String(t) });
  }
  function etiqueta(natureza) {
    var r = { automatico: "Automático", escolha: "Escolha", manual: "Aplicação manual" }[natureza] || natureza;
    return el("span.etiqueta.prog-etiqueta", { class: "prog-etiqueta--" + natureza, texto: r });
  }

  function mover(l, i, d) { var x = l.splice(i, 1)[0]; l.splice(i + d, 0, x); }

  /* =================================================================
     O EDITOR
     opcoes = { modelo, ficha (para os alvos), titulo, rotuloSalvar,
                aoSalvar(modelo, rascunho) → Promise<bool> | bool,
                naFicha, ajuda, topo }
     `topo`: um nó fixo acima das seções (o Homebrew põe ali a imagem),
     fora da repintura.
     `naFicha`: o modelo é o de uma ficha, e as fórmulas DELA também o
     citam. Quem salva recebe em `rascunho` os nomes em que cada fórmula do
     modelo está escrita (deModelo) e a conferência dos problemas
     (conferir), e pergunta tudo de uma vez (RAMAReferencias.mudarModelo).
     ================================================================= */

  function abrir(opcoes) {
    var o = opcoes || {};
    var ficha = o.ficha;
    var original = P().normalizarModelo(JSON.parse(JSON.stringify(o.modelo || P().modeloVazio())));
    var m = JSON.parse(JSON.stringify(original));
    var corpo = el("div.pilha.prog-editor", {});
    var validacao = el("div.prog-validacao", { role: "status", "aria-live": "polite" });
    var sujo = false;
    var abrirSecao = "";

    function mudou(repintar) { sujo = true; if (repintar) { seguirNomes(); pintar(); } else { pintarValidacao(); refrescarNomes(); } }

    /* AS FÓRMULAS DO PRÓPRIO MODELO ("@NIV * 2") seguem o eixo ou contador
       que citam, não o texto da sigla: trocar a sigla, o nome ou a ordem as
       reescreve. `escritas` guarda, de cada uma, o texto e os nomes em que
       ele está — o que a pessoa digita vale com os nomes da hora. A que
       perdeu o componente (excluído, ou com a sigla dada a outro) fica como
       está, sabendo de quem era, para a pergunta de salvar. */
    var escritas = Object.create(null), ultimos = null;
    function vista(mod) { return Object.assign({}, ficha, { progressao: { modelo: mod, estado: P().estadoVazio(mod) } }); }
    function normal() { return P().normalizarModelo(JSON.parse(JSON.stringify(m))); }
    function nomesDaEscrita(lugar, texto) { var e = escritas[lugar]; return e && (texto === undefined || e.texto === texto) ? e.nomes : ultimos; }
    function cadaFormula(mod, agora, fn) {
      T().formulas(vista(mod)).filter(T().daProgressao).forEach(function (x) {
        var t = x.onde[x.chave], de = nomesDaEscrita(x.lugar, t), r = T().traduzir(t, de, agora, D().MAX_FORMULA), solta = r.perdidas.length || r.longa;
        fn(x, solta ? t : r.texto, solta ? de : agora);
      });
    }
    function seguirNomes() {
      var agora = T().nomesDe(vista(normal())), novas = Object.create(null), mudaram = false;
      ultimos = ultimos || agora;
      cadaFormula(m, agora, function (x, texto, nomes) {
        if (x.onde[x.chave] !== texto) { x.onde[x.chave] = texto; mudaram = true; }
        novas[x.lugar] = { texto: texto, nomes: nomes, id: x.onde.id };
      });
      escritas = novas; ultimos = agora;
      if (mudaram) U.$$("[data-foco]", corpo).forEach(function (n) {
        var k = /^(?:g|op)-v-(.+)$/.exec(n.dataset.foco);
        if (k) Object.keys(novas).forEach(function (l) { if (novas[l].id === k[1] && n.value !== novas[l].texto) n.value = novas[l].texto; });
      });
    }

    /* Renomear um contador, um eixo ou uma melhoria não repinta o editor
       (o foco e o clique seguinte ficam onde estão): os seletores que o
       citam trocam só o texto da opção. */
    function nomeDaEntidade(id) {
      var x = U.porId(m.contadores, id) || U.porId(m.eixos, id);
      if (x) return x.nome + " (@" + x.sigla + ")";
      x = U.porId(m.melhorias, id);
      return x ? x.nome : null;
    }
    /* O resumo do ganho cita a fórmula: acompanha a digitação e a sigla. */
    var resumos = [];
    function resumoVivo(etiqueta, texto) { var no = el(etiqueta, { texto: texto() }); resumos.push({ no: no, texto: texto }); return no; }
    function refrescarNomes() {
      resumos = resumos.filter(function (r) { return corpo.contains(r.no); });
      resumos.forEach(function (r) { var t = r.texto(); if (r.no.textContent !== t) r.no.textContent = t; });
      U.$$("option[data-ent]", corpo).forEach(function (op) {
        var n = nomeDaEntidade(op.dataset.ent);
        if (n !== null && op.textContent !== n) op.textContent = n;
      });
    }

    function pintar() {
      var ativo = document.activeElement && corpo.contains(document.activeElement) ? document.activeElement.dataset.foco : "";
      var abertas = {};
      U.$$("details[data-secao]", corpo).forEach(function (d) { abertas[d.dataset.secao] = d.open; });
      U.trocar(corpo, montar());
      U.$$("details[data-secao]", corpo).forEach(function (d) {
        if (abertas[d.dataset.secao] !== undefined) d.open = abertas[d.dataset.secao];
        /* O que acabou de ser adicionado abre, para editar em seguida. */
        if (abrirSecao && d.dataset.secao === abrirSecao) { d.open = true; if (d.scrollIntoView) d.scrollIntoView({ block: "nearest" }); }
      });
      abrirSecao = "";
      if (ativo) U.$$("[data-foco]", corpo).some(function (x) { if (x.dataset.foco !== ativo) return false; x.focus(); return true; });
      pintarValidacao();
    }

    function pintarValidacao() {
      /* Com as fórmulas como vão ficar: a sigla ainda no meio da digitação
         não acusa cada uma que a cita. */
      var pronto = normal();
      cadaFormula(pronto, T().nomesDe(vista(pronto)), function (x, texto) { x.onde[x.chave] = texto; });
      var probs = P().validarModelo(pronto, vista(pronto));
      var erros = probs.filter(function (p) { return p.nivel === "erro"; });
      U.trocar(validacao, probs.length ? [
        el("p.t-rotulo", { texto: erros.length ? erros.length + " problema(s) impedem evoluir onde aparecem" : "Avisos" }),
        el("ul.prog-problemas", {}, probs.slice(0, 40).map(function (p) { return el("li", { class: "prog-problema--" + p.nivel, texto: p.onde + ": " + p.mensagem }); })),
      ] : [el("p.t-mini", { texto: "Nenhum problema encontrado." })]);
    }

    function secao(chave, titulo, filhos, op) {
      return el("details.prog-secao", { open: op && op.aberta ? true : null, dataset: { secao: chave } }, [
        el("summary", {}, [el("span", { texto: titulo }), op && op.resumo ? el("span.t-mini", { texto: op.resumo }) : null]),
      ].concat(filhos));
    }

    function acoesDaLista(l, i, chave, nome, op) {
      return el("div.faixa.prog-acoes", {}, [
        botao("↑", function () { mover(l, i, -1); mudou(true); }, { rotulo: "Subir " + nome, desligado: i === 0, foco: "up-" + chave }),
        botao("↓", function () { mover(l, i, 1); mudou(true); }, { rotulo: "Descer " + nome, desligado: i === l.length - 1, foco: "dn-" + chave }),
        botao("Duplicar", function () { l.splice(i + 1, 0, op && op.duplicar ? op.duplicar(l[i]) : P().duplicarParte(l[i])); mudou(true); }, { rotulo: "Duplicar " + nome, foco: "du-" + chave }),
        botao("Remover", function () { l.splice(i, 1); mudou(true); }, { rotulo: "Remover " + nome, classe: "r-botao--fantasma", foco: "rm-" + chave }),
      ]);
    }

    /* ---------------- montar ---------------- */

    function montar() {
      return [
        o.ajuda ? el("p.t-mini", { texto: o.ajuda }) : null,
        secao("geral", "Modelo", [
          texto("Nome do modelo", m.nome, function (v) { m.nome = v; mudou(); }, { foco: "m-nome", limite: 80 }),
          area("Descrição", m.descricao, function (v) { m.descricao = v; mudou(); }, { foco: "m-desc", dica: "Como esta progressão funciona na sua mesa. Parágrafos ficam." }),
          marca("Só texto / aplicação manual — a progressão inteira registra o estado e o histórico, sem mudar números", m.manual, function (v) { m.manual = v || undefined; mudou(true); }, "m-manual"),
        ], { aberta: true }),
        secao("contadores", "Contadores (XP, pontos)", [
          el("p.t-mini", { texto: "O contador é separado do patamar: “Experiência” pode fazer o Nível andar. Acumulado só cresce (as etapas comparam com o total); saldo é gasto ao avançar ou comprar." }),
        ].concat(m.contadores.map(cartaoContador), [el("div.faixa", {}, [botao("Adicionar contador", function () {
          m.contadores.push({ id: U.uuid(), nome: "Contador " + (m.contadores.length + 1), sigla: "CT" + (m.contadores.length + 1), inicial: 0, modo: "acumulado" });
          mudou(true);
        }, { foco: "add-ct", desligado: m.contadores.length >= P().MAX.contadores })])]), { resumo: String(m.contadores.length) }),
        secao("eixos", "Eixos", [
          el("p.t-mini", { texto: "Cada eixo tem o próprio valor, etapas e formas de avanço. Avançar um não mexe nos outros." }),
        ].concat(m.eixos.map(cartaoEixo), [el("div.faixa", {}, [botao("Adicionar eixo", function () {
          var ne = U.uuid(); abrirSecao = "eixo-" + ne; m.eixos.push({ id: ne, nome: "Eixo " + (m.eixos.length + 1), sigla: "EX" + (m.eixos.length + 1), inicial: 1, passo: 1, maximo: null, avanco: { manual: true, contadorId: "", limiarInicial: 0, limiarPasso: 0 }, etapas: [], repeticoes: [] });
          mudou(true);
        }, { foco: "add-eixo", desligado: m.eixos.length >= P().MAX.eixos })])]), { aberta: true, resumo: String(m.eixos.length) }),
        secao("melhorias", "Melhorias (compra livre)", [
          el("p.t-mini", { texto: "Um catálogo comprado com o saldo de um contador. O custo só é descontado quando está no campo Custo — escrito na descrição, é só texto." }),
        ].concat(m.melhorias.map(cartaoMelhoria), [el("div.faixa", {}, [botao("Adicionar melhoria", function () {
          var nm = U.uuid(); abrirSecao = "mel-" + nm; m.melhorias.push({ id: nm, nome: "Melhoria " + (m.melhorias.length + 1), custo: 0, contadorId: (m.contadores.filter(function (c) { return c.modo === "saldo"; })[0] || {}).id || "", ganhos: [] });
          mudou(true);
        }, { foco: "add-mel", desligado: m.melhorias.length >= P().MAX.melhorias })])]), { resumo: String(m.melhorias.length) }),
        el("details.prog-secao", { open: true, dataset: { secao: "validacao" } }, [el("summary", {}, [el("span", { texto: "Conferência do modelo" })]), validacao]),
      ];
    }

    function opcoesDeContador(soSaldo) {
      return [{ valor: "", rotulo: "Nenhum" }].concat(m.contadores.filter(function (c) { return !soSaldo || c.modo === "saldo"; }).map(function (c) { return { valor: c.id, rotulo: c.nome + " (@" + c.sigla + ")", ent: c.id }; }));
    }

    function cartaoContador(c, i) {
      return el("div.prog-cartao", {}, [
        el("div.prog-grade", {}, [
          texto("Nome", c.nome, function (v, x, fim) { c.nome = v; if (fim) seguirNomes(); mudou(); }, { foco: "ct-n-" + c.id, limite: 60 }),
          texto("Sigla (@)", c.sigla, function (v, x, fim) { c.sigla = v.toUpperCase(); if (fim) { x.value = c.sigla; seguirNomes(); } mudou(); }, { foco: "ct-s-" + c.id, limite: 8 }),
          numero("Valor inicial", c.inicial, function (v) { c.inicial = v; mudou(); }, { foco: "ct-i-" + c.id }),
          selecao("Como conta", [{ valor: "acumulado", rotulo: "Acumulado (só cresce)" }, { valor: "saldo", rotulo: "Saldo (gasto ao avançar ou comprar)" }], c.modo, function (v) { c.modo = v; mudou(true); }, { foco: "ct-m-" + c.id }),
          texto("Unidade", c.unidade, function (v) { c.unidade = v; mudou(); }, { foco: "ct-u-" + c.id, limite: 12, dica: "XP, pts…" }),
        ]),
        area("Descrição", c.descricao, function (v) { c.descricao = v; mudou(); }, { foco: "ct-d-" + c.id, linhas: 2 }),
        acoesDaLista(m.contadores, i, "ct" + c.id, c.nome),
      ]);
    }

    function cartaoEixo(e, i) {
      var av = e.avanco;
      return el("details.prog-cartao.prog-eixo", { open: m.eixos.length <= 2 ? true : null, dataset: { secao: "eixo-" + e.id } }, [
        el("summary", {}, [el("strong", { texto: e.nome }), el("span.t-mini", { texto: " @" + e.sigla + " · " + e.etapas.length + " etapa(s)" })]),
        el("div.prog-grade", {}, [
          texto("Nome", e.nome, function (v, x, fim) { e.nome = v; if (fim) seguirNomes(); mudou(); }, { foco: "e-n-" + e.id, limite: 60 }),
          texto("Sigla (@)", e.sigla, function (v, x, fim) { e.sigla = v.toUpperCase(); if (fim) { x.value = e.sigla; seguirNomes(); } mudou(); }, { foco: "e-s-" + e.id, limite: 8 }),
          numero("Valor inicial", e.inicial, function (v) { e.inicial = v; mudou(); }, { foco: "e-i-" + e.id }),
          numero("Passo", e.passo, function (v) { e.passo = v > 0 ? v : e.passo; mudou(); }, { foco: "e-p-" + e.id, ajuda: "De quanto em quanto o eixo anda." }),
          numero("Máximo", e.maximo, function (v) { e.maximo = v; mudou(); }, { foco: "e-x-" + e.id, nulo: true, dica: "sem limite" }),
          texto("Unidade", e.unidade, function (v) { e.unidade = v; mudou(); }, { foco: "e-u-" + e.id, limite: 12, dica: "%, nível…" }),
        ]),
        area("Descrição", e.descricao, function (v) { e.descricao = v; mudou(); }, { foco: "e-d-" + e.id, linhas: 2 }),
        el("fieldset.prog-bloco", {}, [el("legend", { texto: "Como avança" }),
          marca("Avanço manual (quem edita libera a próxima etapa)", av.manual, function (v) { av.manual = v; mudou(); }, "e-am-" + e.id),
          el("div.prog-grade", {}, [
            selecao("Pelo contador", opcoesDeContador(false), av.contadorId, function (v) {
              av.contadorId = v;
              /* Um ponto de partida visível e editável; com os dois em 0 o
                 contador não faria o eixo andar. */
              if (v && !av.limiarInicial && !av.limiarPasso) { av.limiarInicial = 10; av.limiarPasso = 10; }
              mudou(true);
            }, { foco: "e-ac-" + e.id }),
            av.contadorId ? numero("Limiar da 1ª etapa", av.limiarInicial, function (v) { av.limiarInicial = Math.max(0, v); mudou(); }, { foco: "e-al-" + e.id }) : null,
            av.contadorId ? numero("A cada etapa, +", av.limiarPasso, function (v) { av.limiarPasso = Math.max(0, v); mudou(); }, { foco: "e-ap-" + e.id, ajuda: "Uma etapa pode ter limiar próprio." }) : null,
          ]),
          el("p.t-mini", { texto: "Uma etapa com requisitos e sem limiar avança quando eles são cumpridos. Os requisitos valem também para o contador e o avanço manual." }),
        ]),
        el("fieldset.prog-bloco", {}, [el("legend", { texto: "Rótulos (opcional)" }),
          el("p.t-mini", { texto: "Um nome para um valor do eixo (por exemplo, 3 → “Iniciado”)." })].concat((e.rotulos || []).map(function (r, k) {
          return el("div.faixa.prog-rotulo", {}, [
            numero("Valor", r.valor, function (v) { r.valor = v; mudou(); }, { foco: "r-v-" + r.id }),
            texto("Texto", r.texto, function (v) { r.texto = v; mudou(); }, { foco: "r-t-" + r.id, limite: 60 }),
            botao("×", function () { e.rotulos.splice(k, 1); mudou(true); }, { rotulo: "Remover o rótulo", classe: "r-botao--fantasma", foco: "r-x-" + r.id }),
          ]);
        }), [botao("Adicionar rótulo", function () { e.rotulos = (e.rotulos || []).concat([{ id: U.uuid(), valor: e.inicial, texto: "" }]); mudou(true); }, { foco: "r-add-" + e.id })])),
        el("fieldset.prog-bloco", {}, [el("legend", { texto: "Etapas" })].concat(e.etapas.map(function (et, k) { return cartaoEtapa(e, et, k); }), [
          botao("Adicionar etapa", function () {
            var usados = e.etapas.map(function (x) { return x.valor; });
            var v = e.inicial + e.passo;
            while (usados.some(function (u) { return Math.abs(u - v) < 0.005; })) v = Math.round((v + e.passo) * 100) / 100;
            var nova = { id: U.uuid(), valor: v, ganhos: [] };
            e.etapas.push(nova);
            abrirSecao = "et-" + nova.id;
            e.etapas.sort(function (a, b) { return a.valor - b.valor; });
            mudou(true);
          }, { foco: "et-add-" + e.id, desligado: e.etapas.length >= P().MAX.etapas }),
        ])),
        el("fieldset.prog-bloco", {}, [el("legend", { texto: "Ganhos repetidos em intervalos" })].concat(e.repeticoes.map(function (r, k) { return cartaoRepeticao(e, r, k); }), [
          botao("Adicionar repetição", function () { e.repeticoes.push({ id: U.uuid(), nome: "A cada etapa", inicio: e.inicial + e.passo, cada: e.passo, ganhos: [] }); mudou(true); }, { foco: "rp-add-" + e.id }),
        ])),
        acoesDaLista(m.eixos, i, "e" + e.id, e.nome, { duplicar: duplicarEixo }),
      ]);
    }
    function duplicarEixo(e) {
      var x = P().duplicarParte(e);
      x.nome = (e.nome + " (cópia)").slice(0, 60);
      x.sigla = (e.sigla + "2").slice(0, 8);
      x.etapas = (x.etapas || []).map(P().duplicarParte);
      x.repeticoes = (x.repeticoes || []).map(P().duplicarParte);
      x.rotulos = (x.rotulos || []).map(function (r) { return Object.assign({}, r, { id: U.uuid() }); });
      return x;
    }

    function cartaoEtapa(e, et, k) {
      return el("details.prog-cartao.prog-etapa", { dataset: { secao: "et-" + et.id } }, [
        el("summary", {}, [el("strong", { texto: P().rotuloDoValor(e, et.valor) + (et.nome ? " — " + et.nome : "") }), el("span.t-mini", { texto: " " + et.ganhos.length + " ganho(s)" + (et.manual ? " · só texto" : "") + (et.requisitos ? " · com requisito" : "") })]),
        el("div.prog-grade", {}, [
          numero("Patamar", et.valor, function (v, fim) { et.valor = v; if (fim) { e.etapas.sort(function (a, b) { return a.valor - b.valor; }); mudou(true); } else mudou(); }, { foco: "et-v-" + et.id }),
          texto("Nome", et.nome, function (v) { et.nome = v; mudou(); }, { foco: "et-n-" + et.id, limite: 120, dica: "opcional" }),
          e.avanco.contadorId ? numero("Limiar próprio", et.limiar, function (v) { et.limiar = v === null ? undefined : v; mudou(); }, { foco: "et-l-" + et.id, nulo: true, dica: "o do eixo" }) : null,
        ]),
        area("Descrição", et.descricao, function (v) { et.descricao = v; mudou(); }, { foco: "et-d-" + et.id, dica: "Aparece na conferência e na consulta. Ex.: “O mestre atualiza seus atributos conforme a história.”" }),
        marca("Só texto / aplicação manual — concluir registra a etapa sem mudar números", et.manual, function (v) { et.manual = v || undefined; mudou(true); }, "et-m-" + et.id),
        editorRequisito(et, "et" + et.id),
        editorGanhos(et.ganhos, "et" + et.id, 0),
        el("div.faixa.prog-acoes", {}, [
          botao("Duplicar etapa", function () {
            var x = P().duplicarParte(et);
            x.valor = Math.round((et.valor + e.passo) * 100) / 100;
            e.etapas.push(x); e.etapas.sort(function (a, b) { return a.valor - b.valor; }); mudou(true);
          }, { foco: "et-du-" + et.id }),
          botao("Remover etapa", function () { e.etapas.splice(k, 1); mudou(true); }, { classe: "r-botao--fantasma", foco: "et-rm-" + et.id }),
        ]),
      ]);
    }

    function cartaoRepeticao(e, r, k) {
      return el("div.prog-cartao", {}, [
        el("div.prog-grade", {}, [
          texto("Nome", r.nome, function (v) { r.nome = v; mudou(); }, { foco: "rp-n-" + r.id, limite: 120 }),
          numero("A partir de", r.inicio, function (v) { r.inicio = v; mudou(); }, { foco: "rp-i-" + r.id }),
          numero("A cada", r.cada, function (v) { r.cada = v > 0 ? v : r.cada; mudou(); }, { foco: "rp-c-" + r.id }),
          numero("Até", r.fim, function (v) { r.fim = v === null ? undefined : v; mudou(); }, { foco: "rp-f-" + r.id, nulo: true, dica: "sem fim" }),
        ]),
        area("Descrição", r.descricao, function (v) { r.descricao = v; mudou(); }, { foco: "rp-d-" + r.id, linhas: 2 }),
        marca("Só texto / aplicação manual", r.manual, function (v) { r.manual = v || undefined; mudou(true); }, "rp-m-" + r.id),
        editorGanhos(r.ganhos, "rp" + r.id, 0),
        acoesDaLista(e.repeticoes, k, "rp" + r.id, r.nome || "repetição"),
      ]);
    }

    function cartaoMelhoria(x, i) {
      return el("details.prog-cartao.prog-melhoria", { open: m.melhorias.length <= 2 ? true : null, dataset: { secao: "mel-" + x.id } }, [
        el("summary", {}, [el("strong", { texto: x.nome }), el("span.t-mini", { texto: x.custo ? " · custo " + x.custo : "" })]),
        el("div.prog-grade", {}, [
          texto("Nome", x.nome, function (v) { x.nome = v; mudou(); }, { foco: "mel-n-" + x.id, limite: 120 }),
          numero("Custo", x.custo, function (v) { x.custo = Math.max(0, v); mudou(); }, { foco: "mel-c-" + x.id }),
          selecao("Pago com", opcoesDeContador(true), x.contadorId, function (v) { x.contadorId = v; mudou(true); }, { foco: "mel-ct-" + x.id }),
          numero("Limite de compras", x.limite, function (v) { x.limite = v === null || v < 1 ? undefined : Math.floor(v); mudou(); }, { foco: "mel-l-" + x.id, nulo: true, dica: "sem limite" }),
        ]),
        area("Descrição", x.descricao, function (v) { x.descricao = v; mudou(); }, { foco: "mel-d-" + x.id }),
        marca("Só texto / aplicação manual", x.manual, function (v) { x.manual = v || undefined; mudou(true); }, "mel-m-" + x.id),
        editorRequisito(x, "mel" + x.id),
        editorGanhos(x.ganhos, "mel" + x.id, 0),
        acoesDaLista(m.melhorias, i, "mel" + x.id, x.nome),
      ]);
    }

    /* ---------------- ganhos ---------------- */

    var TIPOS = [
      { valor: "fixo", rotulo: "Automático (valor, fórmula ou concessão)" },
      { valor: "escolha", rotulo: "Escolha entre alternativas" },
      { valor: "distribuicao", rotulo: "Distribuição de pontos" },
      { valor: "texto", rotulo: "Só texto / aplicação manual" },
    ];

    function novoGanho(tipo) {
      if (tipo === "escolha") return { id: U.uuid(), tipo: "escolha", nome: "Escolha", quantidade: 1, alternativas: [{ id: U.uuid(), nome: "Alternativa 1", ganhos: [] }, { id: U.uuid(), nome: "Alternativa 2", ganhos: [] }] };
      if (tipo === "distribuicao") return { id: U.uuid(), tipo: "distribuicao", nome: "Pontos", pontos: 2, opcoes: [] };
      if (tipo === "texto") return { id: U.uuid(), tipo: "texto", nome: "Instrução" };
      return { id: U.uuid(), tipo: "fixo", alvo: { tipo: "", id: "", parte: "" }, operacao: "somar", valor: "1" };
    }

    function editorGanhos(lista, chave, nivel) {
      var tipos = nivel ? TIPOS.filter(function (t) { return t.valor === "fixo" || t.valor === "texto"; }) : TIPOS;
      return el("div.prog-ganhos", {}, [el("p.t-rotulo", { texto: nivel ? "Ganhos desta alternativa" : "Ganhos" })].concat(lista.map(function (g, i) {
        return cartaoGanho(lista, g, i, tipos, nivel);
      }), [el("div.faixa", {}, [
        botao("Adicionar ganho", function () { lista.push(novoGanho("fixo")); mudou(true); }, { foco: "g-add-" + chave, desligado: lista.length >= P().MAX.ganhos }),
        nivel ? null : botao("Adicionar escolha", function () { lista.push(novoGanho("escolha")); mudou(true); }, { foco: "g-esc-" + chave, desligado: lista.length >= P().MAX.ganhos }),
        nivel ? null : botao("Adicionar distribuição", function () { lista.push(novoGanho("distribuicao")); mudou(true); }, { foco: "g-dis-" + chave, classe: "r-botao--fantasma", desligado: lista.length >= P().MAX.ganhos }),
        botao("Adicionar texto", function () { lista.push(novoGanho("texto")); mudou(true); }, { foco: "g-txt-" + chave, classe: "r-botao--fantasma", desligado: lista.length >= P().MAX.ganhos }),
      ])]));
    }

    function naturezaVisivel(g) {
      if (m.manual || g.manual || g.tipo === "texto") return "manual";
      return g.tipo === "escolha" || g.tipo === "distribuicao" ? "escolha" : "automatico";
    }

    function cartaoGanho(lista, g, i, tipos, nivel) {
      var corpoG = [
        el("div.prog-ganho__topo", {}, [etiqueta(naturezaVisivel(g)),
          selecao("Tipo de ganho", tipos, g.tipo, function (v) { var n = novoGanho(v); n.id = g.id; if (g.nome) n.nome = g.nome; if (g.descricao) n.descricao = g.descricao; lista[i] = n; mudou(true); }, { solta: true, foco: "g-t-" + g.id }),
          resumoVivo("span.t-mini.prog-ganho__resumo", function () { return P().descreverGanho(ficha, P().normalizarGanho(JSON.parse(JSON.stringify(g)), nivel), m); })]),
        el("div.prog-grade", {}, [texto("Nome", g.nome, function (v) { g.nome = v; mudou(); }, { foco: "g-n-" + g.id, limite: 120, dica: "opcional" })]),
        area("Descrição", g.descricao, function (v) { g.descricao = v; mudou(); }, { foco: "g-d-" + g.id, linhas: 2, dica: g.tipo === "texto" ? "Ex.: “Converse com o mestre para escolher sua nova magia.”" : "opcional" }),
      ];
      if (g.tipo !== "texto") corpoG.push(marca("Aplicação manual (registrar, sem aplicar)", g.manual, function (v) { g.manual = v || undefined; mudou(true); }, "g-m-" + g.id));
      if (g.tipo === "fixo") corpoG.push(camposFixo(g));
      if (g.tipo === "escolha") corpoG.push(camposEscolha(g));
      if (g.tipo === "distribuicao") corpoG.push(camposDistribuicao(g));
      corpoG.push(acoesDaLista(lista, i, "g" + g.id, g.nome || "ganho"));
      return el("div.prog-ganho", { class: "prog-ganho--" + naturezaVisivel(g) }, corpoG);
    }

    function opcoesDeAlvo(soma) {
      var grupos = P().opcoesDeAlvo(ficha, m);
      if (soma) grupos = grupos.map(function (gr) { return { grupo: gr.grupo, opcoes: gr.opcoes.filter(function (x) { return P().ALVOS[x.alvo.tipo].partes[x.alvo.parte].ops.indexOf("somar") >= 0; }) }; }).filter(function (gr) { return gr.opcoes.length; });
      return grupos;
    }
    function valorDoAlvo(a) { return a && a.tipo ? JSON.stringify(P().normalizarAlvo(Object.assign({}, a, { chave: undefined }))) : ""; }
    function seletorDeAlvo(a, aoMudar, foco, soma) {
      var grupos = opcoesDeAlvo(soma);
      var atual = valorDoAlvo(a);
      var achado = false;
      grupos.forEach(function (gr) { gr.opcoes.forEach(function (x) { x.valor = JSON.stringify(P().normalizarAlvo(Object.assign({}, x.alvo, { chave: undefined }))); if (x.alvo.tipo === "contador") { x.ent = x.alvo.id; } if (x.valor === atual) achado = true; }); });
      var lista = [{ valor: "", rotulo: "Escolha o alvo…" }];
      if (atual && !achado) lista.push({ valor: atual, rotulo: (a.chave || "alvo") + " (não existe nesta ficha)" });
      return selecao("Alvo", lista.concat(grupos), atual, function (v) {
        if (!v) { aoMudar({ tipo: "", id: "", parte: "" }); return; }
        var escolhido = null;
        grupos.forEach(function (gr) { gr.opcoes.forEach(function (x) { if (x.valor === v) escolhido = x.alvo; }); });
        aoMudar(escolhido ? JSON.parse(JSON.stringify(escolhido)) : JSON.parse(v));
      }, { foco: foco });
    }

    function camposFixo(g) {
      var a = g.alvo || {};
      var ops = a.tipo ? P().operacoesDoAlvo(ficha, a) : [];
      if (a.tipo && ops.indexOf(g.operacao) < 0) g.operacao = ops[0] || "somar";
      var c = g.concessao = g.concessao || {};
      var partes = [seletorDeAlvo(a, function (novo) { g.alvo = novo; g.concessao = {}; mudou(true); }, "g-a-" + g.id)];
      if (ops.length > 1) partes.push(selecao("Operação", ops.map(function (x) { return { valor: x, rotulo: P().OPERACOES[x] }; }), g.operacao, function (v) { g.operacao = v; mudou(true); }, { foco: "g-o-" + g.id }));
      var l = a.tipo ? P().localDoAlvo(ficha, a) : null;
      if (a.tipo && g.operacao !== "conceder" && g.operacao !== "recuperar") {
        if (l && l.tipo === "marcador") partes.push(selecao("Valor", [{ valor: "true", rotulo: "Ligar" }, { valor: "false", rotulo: "Desligar" }], g.valor === "false" ? "false" : "true", function (v) { g.valor = v; mudou(); }, { foco: "g-v-" + g.id }));
        else if (l && l.tipo === "opcao") partes.push(selecao("Valor", [{ valor: "", rotulo: "Escolha…" }].concat((l.campo.opcoes || []).map(function (x) { return { valor: x.id, rotulo: x.nome }; })), g.valor, function (v) { g.valor = v; mudou(); }, { foco: "g-v-" + g.id }));
        else partes.push(texto(l && l.tipo === "texto" ? "Texto novo" : "Valor", g.valor, function (v) { g.valor = v; mudou(); }, { foco: "g-v-" + g.id, limite: l && l.tipo === "texto" ? 200 : 1000,
          dica: l && l.tipo === "texto" ? "" : "5, @NIV * 2 ou 1d6", ajuda: l && l.tipo === "texto" ? null : "Número, fórmula com @SIGLA ou dado — o dado é rolado uma vez, na confirmação." }));
      }
      if (g.operacao === "conceder") {
        if (a.tipo === "habilidade") partes.push(texto("Nome da habilidade", c.nome, function (v) { c.nome = v; mudou(); }, { foco: "g-cn-" + g.id, limite: 120 }), area("Texto da habilidade", c.texto, function (v) { c.texto = v; mudou(); }, { foco: "g-ct-" + g.id, linhas: 2 }));
        if (a.tipo === "novaPericia" || a.parte === "subpericia") {
          partes.push(texto(a.parte === "subpericia" ? "Nome da subperícia" : "Nome da perícia", c.nome, function (v) { c.nome = v; mudou(); }, { foco: "g-cn-" + g.id, limite: 60 }));
          if (a.tipo === "novaPericia") partes.push(selecao("Atributo", [{ valor: "", rotulo: "Nenhum (rola pela fórmula)" }].concat((ficha.atributos || []).map(function (x) { return { valor: x.id, rotulo: x.nome }; })), c.atributoId || "", function (v) {
            c.atributoId = v || undefined; var at = U.porId(ficha.atributos || [], v); c.atributoChave = at ? at.sigla : undefined; mudou();
          }, { foco: "g-ca-" + g.id }));
          partes.push(numero("Bônus inicial", c.bonus || 0, function (v) { c.bonus = v; mudou(); }, { foco: "g-cb-" + g.id }));
        }
        if (a.parte === "dado") partes.push(texto("Dado extra", c.dado, function (v) { c.dado = v; mudou(); }, { foco: "g-cd-" + g.id, limite: 12, dica: "1d6" }));
        if (a.parte === "componente") partes.push(texto("Nome do componente", c.nome, function (v) { c.nome = v; mudou(); }, { foco: "g-cn-" + g.id, limite: 60, dica: "Bônus" }),
          texto("Número ou dado", c.valor, function (v) { c.valor = v; mudou(); }, { foco: "g-cv-" + g.id, limite: 12, dica: "2 ou 1d4", ajuda: "Entra nos testes, sempre, enquanto a aquisição estiver ativa." }));
      }
      if (g.operacao === "recuperar") partes.push(el("p.t-mini", { texto: "Enche o valor atual até o máximo na confirmação." }));
      if (a.tipo === "status" && a.parte === "maximo") partes.push(el("p.t-mini", { texto: "Aumentar o máximo não recupera o atual. Para recuperar junto, adicione outro ganho: Recurso — atual → Recuperar." }));
      return el("div.prog-grade.prog-fixo", {}, partes);
    }

    function camposEscolha(g) {
      return el("div.prog-escolha", {}, [
        numero("Quantas escolher", g.quantidade, function (v) { g.quantidade = Math.max(1, Math.floor(v)); mudou(); }, { foco: "g-q-" + g.id }),
      ].concat(g.alternativas.map(function (alt, k) {
        return el("div.prog-alternativa", {}, [
          el("div.prog-grade", {}, [texto("Alternativa", alt.nome, function (v) { alt.nome = v; mudou(); }, { foco: "alt-n-" + alt.id, limite: 120 })]),
          area("Descrição", alt.descricao, function (v) { alt.descricao = v; mudou(); }, { foco: "alt-d-" + alt.id, linhas: 2 }),
          editorGanhos(alt.ganhos, "alt" + alt.id, 1),
          acoesDaLista(g.alternativas, k, "alt" + alt.id, alt.nome),
        ]);
      }), [botao("Adicionar alternativa", function () { g.alternativas.push({ id: U.uuid(), nome: "Alternativa " + (g.alternativas.length + 1), ganhos: [] }); mudou(true); }, { foco: "alt-add-" + g.id, desligado: g.alternativas.length >= P().MAX.alternativas })]));
    }

    function camposDistribuicao(g) {
      return el("div.prog-distribuicao", {}, [
        numero("Pontos a distribuir", g.pontos, function (v) { g.pontos = Math.max(1, Math.floor(v)); mudou(); }, { foco: "g-pt-" + g.id }),
      ].concat(g.opcoes.map(function (op, k) {
        return el("div.prog-cartao.prog-opcao", {}, [
          el("div.prog-grade", {}, [
            seletorDeAlvo(op.alvo, function (novo) { op.alvo = novo; mudou(true); }, "op-a-" + op.id, true),
            texto("Nome", op.nome, function (v) { op.nome = v; mudou(); }, { foco: "op-n-" + op.id, limite: 80, dica: "opcional" }),
            texto("Valor por ponto", op.valor, function (v) { op.valor = v; mudou(); }, { foco: "op-v-" + op.id, limite: 1000 }),
            numero("Custo por ponto", op.custo, function (v) { op.custo = Math.max(1, Math.floor(v)); mudou(); }, { foco: "op-c-" + op.id }),
            numero("Máximo de pontos", op.maximo, function (v) { op.maximo = v === null || v < 1 ? undefined : Math.floor(v); mudou(); }, { foco: "op-x-" + op.id, nulo: true, dica: "sem limite" }),
          ]),
          acoesDaLista(g.opcoes, k, "op" + op.id, op.nome || "alvo"),
        ]);
      }), [botao("Adicionar alvo", function () { g.opcoes.push({ id: U.uuid(), alvo: { tipo: "", id: "", parte: "" }, custo: 1, valor: "1" }); mudou(true); }, { foco: "op-add-" + g.id, desligado: g.opcoes.length >= P().MAX.opcoes })]));
    }

    /* ---------------- requisitos (E/OU, até três níveis) ---------------- */

    function opcoesDeFonte() {
      function itens(fonte, l, rot) { return (l || []).map(function (x) { return { valor: fonte + ":" + x.id, rotulo: rot ? rot(x) : x.nome, ent: rot || l === m.melhorias ? x.id : null }; }); }
      var etapas = [];
      m.eixos.forEach(function (e) { e.etapas.forEach(function (et) { etapas.push({ valor: "aquisicao:" + et.id, rotulo: e.nome + " › " + (et.nome || P().rotuloDoValor(e, et.valor)) }); }); });
      return [
        { grupo: "Eixos", opcoes: itens("eixo", m.eixos, function (e) { return e.nome + " (@" + e.sigla + ")"; }) },
        { grupo: "Contadores", opcoes: itens("contador", m.contadores, function (c) { return c.nome + " (@" + c.sigla + ")"; }) },
        { grupo: "Etapas e melhorias obtidas", opcoes: etapas.concat(itens("aquisicao", m.melhorias)) },
        { grupo: "Atributos", opcoes: itens("atributo", ficha.atributos) },
        { grupo: "Recursos (máximo)", opcoes: itens("status", ficha.status) },
        { grupo: "Perícias (bônus)", opcoes: itens("pericia", ficha.pericias) },
        { grupo: "Campos personalizados", opcoes: itens("custom", (ficha.camposCustomizados || []).filter(function (c) { return c.natureza !== "formula"; })) },
        { grupo: "Campos auxiliares dos testes", opcoes: itens("campo", ((ficha.testes && ficha.testes.campos) || []).filter(function (c) { return c.escopo === "ficha"; })) },
      ].filter(function (g) { return g.opcoes.length; });
    }
    function chaveDaFonte(fonte, id) {
      var l = { atributo: ficha.atributos, status: ficha.status, pericia: ficha.pericias, custom: ficha.camposCustomizados, campo: ficha.testes && ficha.testes.campos }[fonte];
      var x = l ? U.porId(l, id) : null;
      return x ? (fonte === "atributo" ? x.sigla : x.nome) : undefined;
    }
    function novaCondicao() {
      var e = m.eixos[0];
      var c = e ? { fonte: "eixo", alvo: e.id } : { fonte: "atributo", alvo: ((ficha.atributos || [])[0] || {}).id || "", chave: chaveDaFonte("atributo", ((ficha.atributos || [])[0] || {}).id) };
      c.cmp = P().comparacoesDe(ficha, c)[0][0];
      return c;
    }
    var modeloVivo = normal;

    function editorRequisito(dono, chave) {
      if (!dono.requisitos) return el("div.prog-requisito", {}, [el("span.t-rotulo", { texto: "Requisitos" }), el("span.t-mini", { texto: " nenhum " }),
        botao("Adicionar requisito", function () { dono.requisitos = { op: "e", itens: [novaCondicao()] }; mudou(true); }, { foco: "rq-add-" + chave })]);
      var desc = P().descreverRequisito(ficha, P().requisitoOuNulo(dono.requisitos), modeloVivo());
      return el("div.prog-requisito", {}, [el("p.t-rotulo", { texto: "Requisitos" }), grupo(dono, dono.requisitos, 0, chave), el("p.t-mini.prog-requisito__texto", { texto: "Lê-se: " + desc })]);
    }

    function grupo(dono, g, nivel, chave) {
      return el("div.prog-grupo", { class: nivel ? "prog-grupo--dentro" : "" }, [
        g.itens.length > 1 ? selecao("Como se juntam", [{ valor: "e", rotulo: "Todas valem (E)" }, { valor: "ou", rotulo: "Pelo menos uma vale (OU)" }], g.op, function (v) { g.op = v; mudou(true); }, { foco: "rq-op-" + chave, solta: true }) : null,
      ].concat(g.itens.map(function (c, i) {
        var tirar = botao("×", function () {
          g.itens.splice(i, 1);
          if (!nivel && !g.itens.length) dono.requisitos = undefined;
          mudou(true);
        }, { rotulo: "Remover a condição", classe: "r-botao--fantasma", foco: "rq-x-" + chave + i });
        return el("div.prog-condicao", {}, (Array.isArray(c.itens) ? [grupo(dono, c, nivel + 1, chave + "." + i)] : condicao(c, chave + "." + i)).concat([tirar]));
      }), [el("div.faixa", {}, [
        botao("+ Condição", function () { g.itens.push(novaCondicao()); mudou(true); }, { foco: "rq-c-" + chave, desligado: g.itens.length >= P().MAX.itensRequisito }),
        nivel < P().MAX.niveisRequisito - 1 ? botao("+ Grupo", function () { g.itens.push({ op: "ou", itens: [novaCondicao(), novaCondicao()] }); mudou(true); }, { foco: "rq-g-" + chave, classe: "r-botao--fantasma", dica: "Condições entre parênteses, com o próprio E ou OU" }) : null,
      ])]));
    }

    function condicao(c, chave) {
      var grupos = opcoesDeFonte();
      var atual = c.fonte + ":" + (c.alvo || "");
      var existe = grupos.some(function (g) { return g.opcoes.some(function (x) { return x.valor === atual; }); });
      var lista = existe ? grupos : [{ valor: atual, rotulo: (c.chave || "Escolha…") + (c.alvo ? " (não existe)" : "") }].concat(grupos);
      var cmps = P().comparacoesDe(ficha, c);
      var partes = [
        selecao("O que consultar", lista, atual, function (v) {
          var k = v.indexOf(":");
          c.fonte = v.slice(0, k); c.alvo = v.slice(k + 1);
          c.chave = chaveDaFonte(c.fonte, c.alvo);
          c.cmp = P().comparacoesDe(ficha, c)[0][0]; delete c.valor;
          mudou(true);
        }, { foco: "rq-f-" + chave, solta: true }),
        selecao("Comparação", cmps.map(function (x) { return { valor: x[0], rotulo: x[1] }; }), c.cmp, function (v) { c.cmp = v; mudou(true); }, { foco: "rq-cmp-" + chave, solta: true }),
      ];
      if (["ativo", "inativo", "vazio", "preenchido"].indexOf(c.cmp) >= 0) return partes;
      var tipo = P().tipoDoRequisito(ficha, c);
      if (tipo === "opcao") {
        var campo = U.porId((ficha.testes && ficha.testes.campos) || [], c.alvo);
        partes.push(selecao("Valor", [{ valor: "", rotulo: "Escolha…" }].concat(((campo && campo.opcoes) || []).map(function (x) { return { valor: x.id, rotulo: x.nome }; })), c.valor || "", function (v) { c.valor = v; mudou(true); }, { foco: "rq-v-" + chave, solta: true }));
        return partes;
      }
      var x = el("input.r-entrada.prog-req-valor", { type: "text", value: c.valor === undefined ? "" : String(c.valor), "aria-label": "Valor", maxlength: tipo === "numero" ? 10 : 200, inputmode: tipo === "numero" ? "decimal" : null, dataset: { foco: "rq-v-" + chave } });
      x.addEventListener("change", function () {
        var t = String(x.value).trim();
        if (tipo === "numero") { var n = parseFloat(t.replace(",", ".")); if (t === "") delete c.valor; else if (Number.isFinite(n)) c.valor = n; else { x.value = c.valor === undefined ? "" : String(c.valor); return; } }
        else c.valor = t;
        mudou(true);
      });
      partes.push(x);
      if (c.fonte === "eixo") { var e = U.porId(m.eixos, c.alvo); if (e && e.unidade) partes.push(el("span.t-mini", { texto: e.unidade })); }
      return partes;
    }

    /* ---------------- a janela ---------------- */

    var janela = UI.modal({
      titulo: o.titulo || "Modelo de progressão",
      largo: true,
      classe: "prog-janela",
      conteudo: o.topo ? el("div.pilha", {}, [o.topo, corpo]) : corpo,
      podeFechar: function () { return true; },
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: o.rotuloSalvar || "Salvar modelo", classe: "r-botao--principal", aoClicar: function (fechar) {
          seguirNomes();
          var pronto = normal();
          if (!U.iguais(P().normalizarModelo(JSON.parse(JSON.stringify(original))), pronto) || o.novo) pronto.rev = (original.rev || 1) + (o.novo ? 0 : 1);
          function gravar(rascunho) {
            var r = o.aoSalvar ? o.aoSalvar(pronto, rascunho) : true;
            if (r && typeof r.then === "function") return r.then(function (ok) { if (ok !== false) fechar(); });
            if (r !== false) fechar();
            return null;
          }
          function conferir(f) {
            var erros = P().erros(P().validarModelo(f.progressao.modelo, f));
            return erros.length ? UI.confirmar({ titulo: "Salvar com problemas?", texto: erros.length + " problema(s) no modelo — por exemplo: " + erros[0].onde + ": " + erros[0].mensagem,
              detalhe: "Dá para salvar e corrigir depois. Enquanto isso, a etapa ou a compra com problema fica impedida, sem efeito parcial.", rotuloConfirmar: "Salvar assim" }) : Promise.resolve(true);
          }
          function deModelo(lugar) { return nomesDaEscrita(lugar); }
          if (o.naFicha) return gravar({ deModelo: deModelo, conferir: conferir });
          return resolverSoltas(pronto, deModelo).then(function (sim) { return sim ? conferir(vista(pronto)) : false; }).then(function (sim) { return sim ? gravar() : null; });
        } },
      ],
    });
    /* Sem ficha (Homebrew): só as fórmulas do modelo podem ter ficado sem
       o eixo ou contador que citavam. */
    function resolverSoltas(pronto, deModelo) {
      var R = global.RAMAReferencias, f = vista(pronto), soltas = R ? T().pendenciasDoModelo(vista(original), f, deModelo).filter(T().daProgressao) : [];
      if (!soltas.length) return Promise.resolve(true);
      return R.perguntarFormulas({ formulas: soltas, ficha: f, rotuloCancelar: "Voltar ao modelo", rotuloConfirmar: "Salvar assim",
        titulo: "O que estas fórmulas passam a valer?", texto: "Elas citam um eixo ou contador que saiu do modelo ou perdeu esse nome. Escolha o que cada uma passa a valer.",
        saiu: function (dono) { return T().componente(f, dono.id) ? "Ele perdeu esse nome." : "Ele sai do modelo."; } }).then(function (r) {
        if (!r) return false;
        T().formulas(f).forEach(function (x) { if (r.textos[x.lugar] !== undefined) x.onde[x.chave] = r.textos[x.lugar]; });
        return true;
      });
    }

    seguirNomes();
    pintar();
    void sujo;
    return janela;
  }

  global.RAMAProgressaoEditor = { abrir: abrir, paragrafos: paragrafos, etiqueta: etiqueta };
})(typeof window !== "undefined" ? window : globalThis);
