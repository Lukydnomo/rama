/* =====================================================================
   R.A.M.A. — cursos em capítulos (tutoriais com exercício guardado)
   ---------------------------------------------------------------------
   O que os cursos da Universal (js/ajuda/tutorial-universal.js) e de
   Ordem (js/ajuda/tutorial-ordem.js) têm em comum: achar o controle de uma
   etapa, reconhecer a ação pedida, e abrir, guardar e retomar um capítulo
   com a ficha de exercício dele. O painel é js/tutorial.js; a gravação,
   js/ajuda/progresso.js.

   UM CAPÍTULO
     id, roteiro, minimo    o roteiro só sobe quando a ficha de exercício
                            antiga deixa de servir (minimo)
     carregar()             opcional: catálogos e telas que ele usa
     preparar()             a ficha de exercício, com ids fixos ("ex-…")
     cenarios               opcional: { chave: { preparar } }, outras fichas
                            do mesmo capítulo; a etapa diz qual usa em
                            `cenario`. Trocar guarda a que sai, como estava.
     passos                 as etapas (js/tutorial.js), em geral pratica()

   A PREPARAÇÃO acontece uma vez por tentativa e nunca executa a tarefa.
   Retomar traz a ficha como a pessoa deixou, com os mesmos ids.

   UMA PRÁTICA (conferir) devolve
     true                   feito
     "texto"                caminho certo, falta algo
     { corrigir: "…" }      tentativa que não era isso
     nada                   ainda não mexeu
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;

  function demo() { return global.RAMAFichaDemo; }
  function ficha() { return demo().ctx().ficha; }
  function edicao() { return demo().modo() === "edicao"; }
  function por(lista, id) { return (lista || []).filter(function (x) { return x && x.id === id; })[0] || null; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* =================================================================
     ONDE ESTÁ O CONTROLE
     ================================================================= */

  function janela() { return $$(".r-fundo:not(.r-fundo--saindo) .r-modal").pop() || null; }
  function tituloDe(j) { var h = j && $("h2", j); return h ? h.textContent.trim() : ""; }

  /* Dentro de um recolhível fechado, quem aparece é o título dele. */
  function visivel(n) {
    for (var d = n && n.closest("details:not([open])"); d; d = d.parentNode && d.parentNode.closest ? d.parentNode.closest("details:not([open])") : null) {
      var s = d.querySelector("summary");
      if (s !== n && !(s && s.contains(n))) n = s;
    }
    return n;
  }
  function botaoCom(texto, raiz) {
    return visivel($$("button", raiz).filter(function (b) { return b.textContent.trim().indexOf(texto) === 0 && !b.closest(".tut"); })[0]);
  }
  function campo(rotulo, raiz) {
    return visivel($$(".r-campo", raiz).filter(function (c) { var l = $("label", c); return l && l.textContent.indexOf(rotulo) === 0; })[0]);
  }
  function foco(chave, raiz) { return visivel($$("[data-foco]", raiz).filter(function (n) { return n.dataset.foco.indexOf(chave) === 0; })[0]); }

  /* O caminho até o controle: primeiro o modo, depois a aba, depois ele.
     Com uma janela aberta, o que importa está nela. */
  function caminho(o) {
    return function () {
      var j = janela();
      if (j) return (o.janela && o.janela(j)) || botaoCom("Fechar", j) || botaoCom("Cancelar", j) || null;
      if (o.modo === "edicao" && !edicao()) return $(".modo__opcao--edicao");
      if (o.modo === "normal" && edicao()) return $(".modo__opcao:not(.modo__opcao--edicao)");
      if (o.aba && demo().aba() !== o.aba) return $("#aba-" + o.aba);
      return o.alvo ? o.alvo() : $('[data-regiao="conteudo"]');
    };
  }

  /* =================================================================
     RECONHECER A AÇÃO
     ================================================================= */

  function pratica(p) {
    return Object.assign({}, p, {
      disponivel: function () { return !p.tem || !!p.tem(); },
      esperar: function (api) {
        var viva = true;
        function conferir(d) {
          if (!viva || api.jaFeito()) return;
          var r = p.conferir ? p.conferir(d, api) : null;
          if (r === true) { api.feito(); api.redesenhar(); }
          else if (r && r.corrigir) api.corrigir(r.corrigir);
          else if (typeof r === "string" && r) api.orientar(r);
          else { api.semNota(); api.destacar(); }
        }
        /* Depois que a ficha terminar de se redesenhar. */
        api.ouvir("", function (d) { setTimeout(function () { conferir(d); }, 0); });
        /* Quem já tinha feito isto antes não faz de novo. */
        conferir({ tipo: "entrada" });
        var limpar = p.escutar ? p.escutar(api) : null;
        /* Janelas abertas pela pessoa chegam como um evento da ficha. */
        var soltar = p.janelas ? ouvirJanelas(function (titulo, j) { conferir({ tipo: "janela", titulo: titulo, janela: j }); }) : null;
        return function () { viva = false; if (limpar) limpar(); if (soltar) soltar(); };
      },
    });
  }

  /* Clique da pessoa que abriu um cartão da seção. */
  function ouvirAbertura(aba, serve, fn) {
    function aoClicar(ev) {
      var s = ev.target && ev.target.closest ? ev.target.closest('[data-regiao="conteudo"] details > summary') : null;
      var d = s && s.parentNode;
      if (!d || d.open || demo().aba() !== aba || !serve(d)) return;
      setTimeout(function () { if (d.open) fn(d); }, 0);
    }
    document.addEventListener("click", aoClicar, true);
    return function () { document.removeEventListener("click", aoClicar, true); };
  }

  function ouvirJanelas(fn) {
    if (!global.MutationObserver) return function () {};
    var v = new MutationObserver(function (lista) {
      lista.forEach(function (m) {
        Array.prototype.forEach.call(m.addedNodes, function (n) {
          var j = n.querySelector && n.matches && n.matches(".r-fundo") ? $(".r-modal", n) : null;
          if (j) setTimeout(function () { fn(tituloDe(j), j); }, 0);
        });
      });
    });
    v.observe(document.body, { childList: true });
    return function () { v.disconnect(); };
  }

  /* =================================================================
     PEDAÇOS DE TEXTO
     ================================================================= */

  function lista(pares) {
    return el("dl.tut-lista", {}, pares.map(function (x) { return el("div", {}, [el("dt", { texto: x[0] }), el("dd", { texto: x[1] })]); }));
  }

  function guias(ids) {
    var A = global.RAMAAjuda;
    return el("ul.tut-guias", {}, ids.map(function (id) { return A && A.artigo(id); }).filter(Boolean).map(function (a) {
      return el("li", {}, [el("a", { href: U.url("ajuda/?guia=" + a.id), target: "_blank", rel: "noopener", texto: a.titulo })]);
    }));
  }

  function fim(texto) {
    return { id: "fim", titulo: "Capítulo concluído", final: true, concluida: true, texto: texto,
      conteudo: function (api) {
        return el("div.tut-atalhos", {}, [
          el("button.r-botao.r-botao--mini.r-botao--principal", { type: "button", texto: "Ver os capítulos", onclick: function () { api.encerrar(); } }),
          el("button.r-botao.r-botao--mini", { type: "button", texto: "Rever as etapas", onclick: function () { api.ir(0); } }),
        ]);
      } };
  }

  /* =================================================================
     UM CURSO
     -----------------------------------------------------------------
     o = {
       id, nome, texto        identidade, título e a frase da lista
       partes                 as partes da ficha que o exercício guarda
       capitulos()            os capítulos, montados a cada abertura
       repor(cap, passo)      "Trazer de volta": só o que falta na ficha
       usarMemo(m)            as anotações curtas da tentativa (ids do que a
                              pessoa criou), guardadas junto
       apoio                  opcional: { ler(), abrir(dados) }, o que o
                              exercício guarda fora da ficha (rascunho da
                              criação, planos de evolução)
     }
     ================================================================= */

  function criar(o) {
    var P = function () { return global.RAMAProgressoTutorial; };

    function capitulo(id) { return por(o.capitulos(), id); }
    function recorte(f) {
      var s = { tipoFicha: o.id };
      o.partes.forEach(function (k) { if (f[k] !== undefined) s[k] = f[k]; });
      /* Imagem embutida (a de um aliado) não vai: a conta recusa arquivos. */
      return JSON.parse(JSON.stringify(s, function (k, v) { return typeof v === "string" && /^data:image/i.test(v) ? "" : v; }));
    }
    function endereco(extra) { try { history.replaceState(null, "", U.url("ficha/?demo=" + o.id + (extra || ""))); } catch (e) { /* fica o de antes */ } }
    function catalogo() { return global.RAMAAjuda.CAPITULOS[o.id]; }
    function nomeDe(id) { return (por(catalogo(), id) || {}).nome || id; }
    function sairParaAjuda() { location.href = U.url("ajuda/?guia=tutorial-" + o.id); }

    async function mapa() {
      endereco("");
      var estado = await P().listar(o.id);
      return global.RAMATutorial.rodar({
        nome: "Tutorial: " + o.nome, rotuloEncerrar: "Sair", aoEncerrar: sairParaAjuda,
        passos: [{ id: "mapa", titulo: "Escolha um capítulo", final: true, concluida: true,
          texto: [o.texto].concat(estado.online ? [] : ["Sem conexão com a conta agora. Aparece só o que está guardado neste aparelho."]),
          conteudo: function (api) {
            return P().cartoes(o.id, catalogo(), estado, function (id, x) {
              trocar(api, function () { return abrir(id, x); });
            });
          } }],
      });
    }

    /* Fecha o painel atual e abre outro no lugar, sem deixar a pessoa sem
       saída se algo falhar. */
    function trocar(api, fn) {
      if (api) api.fechar();
      return Promise.resolve().then(fn).catch(function (e) {
        console.error("[R.A.M.A. · curso " + o.id + "]", e);
        UI.avisoErro("O capítulo não abriu agora. Recarregue a página para tentar de novo; o exercício continua guardado.", { duracao: 60000 });
      });
    }

    function escolher(x) {
      return new Promise(function (ok) {
        var resposta = null;
        UI.modal({ titulo: x.titulo, conteudo: x.texto.map(function (t) { return el("p", { texto: t }); }),
          botoes: x.opcoes.map(function (op, i) { return { rotulo: op.rotulo, classe: i === x.opcoes.length - 1 ? "r-botao--principal" : "r-botao--fantasma", aoClicar: function (fechar) { resposta = op.valor; fechar(); } }; }),
          aoFechar: function () { ok(resposta); } });
      });
    }

    function conflito(cap, aqui, outro) {
      function onde(d) {
        var p = d && por(cap.passos, d.etapa);
        return (p ? "“" + p.titulo + "”" : "outra etapa") + (d && d.atualizadoEm ? ", " + U.haQuanto(d.atualizadoEm) : "");
      }
      return escolher({ titulo: "Este capítulo avançou em outro lugar",
        texto: ["Em outra aba ou aparelho, o exercício está em " + onde(outro) + ". Nesta tela, está em " + onde(aqui) + ".",
          "Nada foi apagado. Escolha qual dos dois continua; o outro deixa de valer."],
        opcoes: [{ rotulo: "Continuar o desta tela", valor: "este" }, { rotulo: "Abrir o outro", valor: "outro" }] });
    }

    async function abrir(id, opcoes) {
      var x = opcoes || {};
      var cap = capitulo(id);
      if (!cap) return mapa();
      endereco("&capitulo=" + id);
      if (cap.carregar) await cap.carregar();

      var tutorial = null, resolvendo = false;
      var situacao = el("span.tut__situacao");
      function pintar(s) {
        situacao.dataset.tipo = s.tipo;
        U.trocar(situacao, [el("span", { texto: s.texto }), s.tipo === "conflito" ? el("button.r-botao.r-botao--mini", { type: "button", texto: "Escolher", onclick: resolver }) : null]);
      }
      async function resolver() {
        if (resolvendo) return;
        resolvendo = true;
        var r = await conflito(cap, registro(), sessao.remotoEmConflito());
        resolvendo = false;
        if (r === "este") { estado.tentativa = P().novaTentativa(); sessao.ficarComEste(); pintar(sessao.situacao()); }
        if (r === "outro") { sessao.descartarEste(); sessao.fechar(); trocar(tutorial.api, function () { return abrir(id); }); }
      }

      var sessao = await P().abrir({ tutorial: o.id, capitulo: id, aoMudar: pintar, aoConflito: resolver });
      var guardado = sessao.dados;

      if (sessao.conflito) {
        var qual = null;
        while (!qual) qual = await conflito(cap, guardado, sessao.conflito.remoto);
        if (qual === "outro") { guardado = sessao.conflito.remoto; sessao.usar(guardado); }
        else guardado.tentativa = P().novaTentativa();
      }
      /* Sem dados legíveis, ou de um roteiro que esta ficha não serve mais. */
      if (guardado && (guardado.roteiro < cap.minimo || guardado.roteiro > cap.roteiro)) sessao.invalido = true;
      var feitas = guardado ? guardado.feitas.filter(function (f) { return por(cap.passos, f); }) : [];
      var reaproveitar = false;
      if (sessao.invalido && !x.recomecar) {
        var saida = await escolher({ titulo: "O exercício guardado não abriu",
          texto: ["O que estava guardado de “" + nomeDe(id) + "” não combina com esta versão do tutorial ou veio incompleto."].concat(feitas.length
            ? ["Dá para manter as etapas feitas, com uma ficha de exercício nova, ou recomeçar o capítulo."] : ["Dá para recomeçar o capítulo. A conclusão registrada, se houver, continua."]),
          opcoes: [{ rotulo: "Voltar aos capítulos", valor: "" }, { rotulo: "Recomeçar o capítulo", valor: "novo" }].concat(feitas.length ? [{ rotulo: "Manter as etapas feitas", valor: "manter" }] : []) });
        if (!saida) { sessao.fechar(); return mapa(); }
        reaproveitar = saida === "manter";
        guardado = null;
      }
      if (x.recomecar) {
        var emAndamento = guardado && !guardado.concluida && (guardado.feitas.length || guardado.etapa !== cap.passos[0].id);
        if (emAndamento && !(await UI.confirmar({ titulo: "Recomeçar “" + nomeDe(id) + "”?", texto: "O exercício em andamento é descartado e o capítulo volta à primeira etapa.", detalhe: "Outros capítulos e conclusões já registradas não mudam.", rotuloConfirmar: "Recomeçar", perigo: true }))) { sessao.fechar(); return mapa(); }
        guardado = null;
      }

      if (!guardado && !reaproveitar) feitas = [];
      var memo = guardado ? Object.assign({}, guardado.estado.memo) : {};
      o.usarMemo(memo);
      var pendente = cap.passos.filter(function (p) { return p.tarefa && feitas.indexOf(p.id) < 0; })[0];
      var estado = {
        tentativa: guardado ? guardado.tentativa : P().novaTentativa(),
        etapa: guardado && por(cap.passos, guardado.etapa) ? guardado.etapa : reaproveitar && pendente ? pendente.id : cap.passos[0].id,
        feitas: feitas, concluida: !!(guardado && guardado.concluida),
      };
      /* Uma etapa nova no roteiro, antes de onde a pessoa estava, vem primeiro. */
      if (pendente && cap.passos.indexOf(pendente) < cap.passos.indexOf(por(cap.passos, estado.etapa))) estado.etapa = pendente.id;

      /* As outras fichas do capítulo, como a pessoa as deixou. */
      var fichas = (guardado && guardado.estado.fichas) || {};
      var cenario = cap.cenarios && cap.cenarios[memo.cenario] ? memo.cenario : "";
      if (o.apoio) o.apoio.abrir((guardado && guardado.estado.apoio) || {}, function () { sessao.mudou(); });
      demo().trocarFicha(guardado ? guardado.estado.ficha : cap.preparar());

      function irAoCenario(chave) {
        var c = chave || "";
        if (c === cenario || (c && !(cap.cenarios && cap.cenarios[c]))) return;
        fichas[cenario || "inicio"] = recorte(ficha());
        demo().trocarFicha(fichas[c || "inicio"] || (c ? cap.cenarios[c] : cap).preparar());
        delete fichas[c || "inicio"];
        cenario = c;
        if (c) memo.cenario = c; else delete memo.cenario;
      }
      var passos = !cap.cenarios ? cap.passos : cap.passos.map(function (p) {
        return Object.assign({}, p, { aoEntrar: function (api) { if (p.cenario !== undefined) irAoCenario(p.cenario); if (p.aoEntrar) p.aoEntrar(api); } });
      });

      function registro() {
        var e = { ficha: recorte(ficha()), memo: memo };
        if (Object.keys(fichas).length) e.fichas = fichas;
        if (o.apoio) { var a = o.apoio.ler(); if (Object.keys(a).length) e.apoio = a; }
        return { roteiro: cap.roteiro, tentativa: estado.tentativa, etapa: estado.etapa, feitas: estado.feitas, concluida: estado.concluida, estado: e };
      }
      sessao.iniciar(registro);
      pintar(sessao.situacao());

      function aoMexer(ev) { if (ev.detail && ev.detail.tipo === "alterou") sessao.mudou(); }
      document.addEventListener("rama:demo", aoMexer);

      tutorial = global.RAMATutorial.rodar({
        nome: o.nome + ": " + nomeDe(id), rotuloEncerrar: "Pausar", situacao: situacao,
        passos: passos, inicio: estado.etapa, feitas: estado.feitas,
        restaurar: function (passo) {
          o.repor(cap, passo, cenario ? cap.cenarios[cenario] : cap);
          demo().ctx().alterou();
          demo().ctx().redesenhar();
          sessao.mudou();
        },
        aoAndar: function (a) {
          estado.etapa = a.etapa;
          estado.feitas = a.feitas;
          if (a.etapa === "fim") estado.concluida = true;
          sessao.agora();
        },
        aoFechar: function () { document.removeEventListener("rama:demo", aoMexer); },
        aoEncerrar: function () {
          sessao.agora();
          trocar(null, async function () { await sessao.fechar(); return mapa(); });
        },
      });
      return tutorial;
    }

    function iniciar() {
      var id = U.parametro("capitulo");
      return capitulo(id) ? abrir(id, { recomecar: U.parametro("recomecar") === "1" }) : mapa();
    }

    return { iniciar: iniciar, recorte: recorte };
  }

  global.RAMACurso = {
    criar: criar, pratica: pratica, caminho: caminho, lista: lista, guias: guias, fim: fim,
    ouvirAbertura: ouvirAbertura, ouvirJanelas: ouvirJanelas,
    demo: demo, ficha: ficha, edicao: edicao, por: por, $: $, $$: $$,
    janela: janela, tituloDe: tituloDe, visivel: visivel, botaoCom: botaoCom, campo: campo, foco: foco,
  };
})(typeof window !== "undefined" ? window : globalThis);
