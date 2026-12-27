/* =====================================================================
   R.A.M.A. — ficha Universal · quando um nome deixa dúvida
   ---------------------------------------------------------------------
   "@FOR" é um nome, e às vezes só a pessoa sabe de quem ele deveria ser:
   o atributo foi excluído em outro aparelho, a sigla passou para outro,
   ou dois atributos acabaram com o mesmo nome. O mesmo vale para os eixos
   e contadores da progressão (@EXP). Aqui moram as duas perguntas, usadas
   ao gravar (js/sync.js, depois dos campos em disputa), ao mover e ao
   remover um atributo, e ao mudar o modelo de progressão:

     os nomes      dois ou mais deles lado a lado, cada um com nome,
                   sigla e as fórmulas que o citam, até nenhum se repetir;
     as fórmulas   uma a uma: o que ela citava e quanto dava, o que
                   mudou, e quanto dá com cada escolha.

   Nada é gravado por aqui, e nada muda enquanto não houver resposta. A
   identidade e a reescrita são de js/testes-universais.js.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil, UI = global.RAMAUI, D = global.RAMADados, T = global.RAMATestes;
  var el = U.el;

  function conta(ficha, texto) {
    var r = T.previaDaFormula(ficha, texto);
    return r.ok ? { ok: true, texto: r.texto } : { ok: false, texto: "não rola" };
  }
  function linhaDaConta(rotulo, texto, c) {
    return el("p.eu-conta", {}, [el("span.eu-conta__rotulo", { texto: rotulo }), el("span", {}, [
      el("code", { texto: texto }), el("span", { texto: c.ok ? " = " : ": " }), el("strong", { class: c.ok ? "" : "t-erro", texto: c.texto }),
    ])]);
  }
  /* Um atributo, ou um eixo ou contador da progressão ("eixo:<id>"), com o
     valor de agora: { id, nome, sigla, valor, x (o objeto da ficha) }. */
  function achar(ficha, id) {
    var x = T.componente(ficha, id);
    return x ? { id: id, x: x, nome: x.nome, sigla: x.sigla, valor: (T.valoresDe(ficha)[id] || {}).valor } : null;
  }
  function todos(ficha) {
    var v = T.valoresDe(ficha), tab = T.nomesDe(ficha);
    return tab.atributos.concat(tab.progressao).map(function (x) { return { id: x.id, nome: x.nome || x.sigla, sigla: x.sigla, valor: (v[x.id] || {}).valor }; });
  }
  var NOME = { atributo: 40, eixo: 60, contador: 60 }, SIGLA = { atributo: 6, eixo: 8, contador: 8 };

  function campo(rotulo, valor, foco, limite, aoMudar) {
    var c = UI.campo({ rotulo: rotulo, valor: valor, limite: limite });
    c.entrada.dataset.foco = foco;
    c.entrada.setAttribute("spellcheck", "false");
    c.entrada.addEventListener("input", function () { aoMudar(c.entrada.value); });
    return c;
  }

  /* Uma janela de decisão: devolve o que `ler()` der, ou null se a pessoa
     deixar para depois. */
  function janela(o) {
    return new Promise(function (resolver) {
      var resposta = null;
      var recado = el("p.eu-recado", { role: "alert", hidden: true });
      var m = UI.modal({
        titulo: o.titulo, classe: "eu-janela eu-janela--decisao", largo: true, exigeDecisao: true,
        conteudo: [el("div.pilha.eu-editor", {}, o.conteudo)],
        botoes: [
          { rotulo: o.rotuloCancelar || "Resolver depois", classe: "r-botao--fantasma" },
          { rotulo: o.rotuloConfirmar || "Confirmar", classe: "r-botao--principal", aoClicar: function (fechar) {
            var r = o.ler();
            if (r.problema) {
              recado.textContent = r.problema; recado.hidden = false;
              var x = r.foco ? U.$$("[data-foco]", m.janela).filter(function (n) { return n.dataset.foco === r.foco; })[0] : null;
              if (x) { x.focus(); if (x.scrollIntoView) x.scrollIntoView({ block: "center" }); }
              return;
            }
            resposta = r.valor;
            fechar();
          } },
        ],
        aoFechar: function () { resolver(resposta); },
      });
      m.janela.parentNode.classList.add("eu-fundo");
      m.janela.insertBefore(recado, m.janela.lastChild);
      m.janela.addEventListener("input", function () { recado.hidden = true; });
    });
  }

  /* =================================================================
     OS NOMES
     -----------------------------------------------------------------
     o = { ficha, ids, titulo, texto, historia(id), voltar(id),
           montar(nomes, donos) → { ficha, problemas: [texto] },
           duvidas: [{ em, lugar, i, nome, dono, atendem }] }
     ================================================================= */

  function perguntarNomes(o) {
    var nomes = {}, donos = {}, vivas = [];
    o.ids.forEach(function (id) { var a = achar(o.ficha, id); nomes[id] = { nome: a.nome, sigla: a.sigla }; });
    lista(o.duvidas).forEach(function (d, n) { donos[n] = d.dono; });

    function repetidos() {
      var l = o.ids.map(function (id) { return { id: id, ks: U.chaveDeBusca(nomes[id].sigla), kn: U.chaveDeBusca(nomes[id].nome) }; });
      return l;
    }
    /* O que há de errado com um campo, na hora. */
    function erroDe(id, k) {
      var t = U.aparar(nomes[id][k]);
      if (!t) return k === "sigla" ? "Informe uma sigla." : "Informe um nome.";
      if (/[{}]/.test(t)) return "Chaves { } não podem fazer parte do nome.";
      var c = U.chaveDeBusca(t);
      var outro = repetidos().filter(function (x) { return x.id !== id && (x.ks === c || x.kn === c); })[0];
      if (outro) return "“" + t + "” está nos dois. Mude em um deles.";
      var fora = U.copiar(o.ficha);
      fora.atributos = fora.atributos.filter(function (a) { return o.ids.indexOf(a.id) < 0; });
      var mod = fora.progressao && fora.progressao.modelo;
      if (mod) ["eixo", "contador"].forEach(function (tipo) { var k = tipo === "eixo" ? "eixos" : "contadores"; mod[k] = lista(mod[k]).filter(function (x) { return o.ids.indexOf(tipo + ":" + x.id) < 0; }); });
      var q = T.quemAtende(fora, "", t);
      return q ? (q.tipo === "vinculado" ? "“" + t + "” já quer dizer o atributo vinculado à perícia." : "“" + t + "” já é de " + q.nome + ".") : "";
    }
    function mudou() { vivas.forEach(function (f) { f(); }); }
    function viva(fazer) {
      var caixa = el("div.eu-viva", { "aria-live": "polite" });
      function at() { U.trocar(caixa, [].concat(fazer()).filter(Boolean)); }
      vivas.push(at); at();
      return caixa;
    }

    var cartoes = o.ids.map(function (id, n) {
      var a = achar(o.ficha, id), era = o.voltar ? o.voltar(id) : null, tipo = T.oQueE(id);
      var cNome = campo("Nome", nomes[id].nome, "rf-nome-" + n, NOME[tipo], function (v) { nomes[id].nome = v; mudou(); });
      var cSigla = campo("Sigla", nomes[id].sigla, "rf-sigla-" + n, SIGLA[tipo], function (v) { nomes[id].sigla = v.toUpperCase(); mudou(); });
      [["nome", cNome], ["sigla", cSigla]].forEach(function (x) { vivas.push(function () { x[1].marcarErro(erroDe(id, x[0])); }); });
      return el("section.eu-grupo", { "aria-label": a.nome + ", vale " + a.valor }, [
        el("h3.eu-grupo__titulo", { texto: (n + 1) + ". " + (era ? era.nome : a.nome) + (tipo === "atributo" ? "" : " (" + tipo + ")") + ", vale " + a.valor }),
        o.historia && o.historia(id) ? el("p.t-mini", { texto: o.historia(id) }) : null,
        el("div.eu-linha", {}, [cNome, cSigla]),
        era && (era.nome !== a.nome || era.sigla !== a.sigla) ? el("button.r-botao.r-botao--mini", { type: "button", dataset: { foco: "rf-voltar-" + n }, texto: "Voltar a " + era.nome + " (" + era.sigla + ")", onclick: function () {
          nomes[id] = { nome: era.nome, sigla: era.sigla };
          cNome.entrada.value = era.nome; cSigla.entrada.value = era.sigla;
          mudou();
        } }) : null,
      ]);
    });

    var perguntaDosDonos = lista(o.duvidas).length ? el("section.eu-grupo", { "aria-label": "De quem são estas fórmulas?" }, [
      el("h3.eu-grupo__titulo", { texto: "De quem são estas fórmulas?" }),
      el("p.t-mini", { texto: "Cada uma vale hoje o que está escolhido. Mude só se ela era do outro." }),
    ].concat(o.duvidas.map(function (d, n) {
      var c = UI.campo({ rotulo: d.em + (o.duvidas.filter(function (x) { return x.lugar === d.lugar; }).length > 1 ? " (" + (d.i + 1) + "ª referência)" : ""), tipo: "selecao", valor: donos[n], ajuda: "Fórmula: " + d.texto,
        opcoes: d.atendem.map(function (x) { return { valor: x.id, rotulo: (o.ids.indexOf(x.id) >= 0 ? (o.ids.indexOf(x.id) + 1) + ". " : "") + x.nome + " (vale " + achar(o.ficha, x.id).valor + ")" }; }) });
      c.entrada.dataset.foco = "rf-dono-" + n;
      c.entrada.addEventListener("change", function () { donos[n] = c.entrada.value; mudou(); });
      return c;
    }))) : null;

    function pronto() {
      for (var n = 0; n < o.ids.length; n++) for (var k of ["sigla", "nome"]) {
        var e = erroDe(o.ids[n], k);
        if (e) return { problema: e, foco: "rf-" + k + "-" + n };
      }
      var limpos = {};
      o.ids.forEach(function (id) { var tipo = T.oQueE(id); limpos[id] = { nome: U.aparar(nomes[id].nome, NOME[tipo]), sigla: U.aparar(nomes[id].sigla, SIGLA[tipo]).toUpperCase() }; });
      var r = o.montar(limpos, donos);
      return r.problemas.length ? { problema: r.problemas.join(" "), ficha: r.ficha } : { valor: { nomes: limpos, donos: donos }, ficha: r.ficha };
    }
    var resultado = el("section.eu-grupo", { "aria-label": "Como ficam as fórmulas" }, [
      el("h3.eu-grupo__titulo", { texto: "Como ficam as fórmulas" }),
      viva(function () {
        var r = pronto();
        if (!r.ficha) return el("p.t-mini", { texto: "Aparece quando cada um tiver um nome e uma sigla só dele." });
        var ids = o.ids, tab = T.nomesDe(r.ficha);
        var l = T.formulas(r.ficha).filter(function (x) {
          var cita = false;
          D.mapearReferencias(x.onde[x.chave], function (nome) { var d = T.donoDe(tab, nome); if (d && ids.indexOf(d.id) >= 0) cita = true; return null; });
          return cita;
        });
        return (r.problema ? [el("p.t-mini.t-aviso", { texto: r.problema })] : []).concat(l.length ? l.map(function (x) {
          var t = x.onde[x.chave];
          return linhaDaConta(x.dono.nome, t, conta(r.ficha, t));
        }) : [el("p.t-mini", { texto: "Nenhuma fórmula cita estes nomes." })]);
      }),
    ]);
    mudou();

    return janela({ titulo: o.titulo, rotuloCancelar: o.rotuloCancelar, rotuloConfirmar: o.rotuloConfirmar,
      conteudo: [el("p", { texto: o.texto })].concat(cartoes, [perguntaDosDonos, resultado]).filter(Boolean),
      ler: pronto });
  }

  /* =================================================================
     AS FÓRMULAS
     -----------------------------------------------------------------
     o = { formulas, vinculos (de T.pendenciasDa…), ficha (como ela vai
           ficar), titulo, texto, saiu(dono) → o que houve com ele,
           sugerir: já marca "passar a usar o novo" }
     Devolve { textos: { lugar: texto }, vinculos: { periciaId: id } }.
     ================================================================= */

  function perguntarFormulas(o) {
    var para = T.nomesDe(o.ficha), leitores = [], existentes = todos(o.ficha);
    function existente(id) { return existentes.filter(function (x) { return x.id === id; })[0] || null; }

    function bloco(p, n) {
      var escolhas = p.perdidas.map(function (x) { return o.sugerir && x.agora && existente(x.agora.id) ? { tipo: "atributo", id: x.agora.id } : null; });
      var escrita = null;     // a fórmula reescrita à mão, quando não cabe
      var vivas = [];
      function mudou() { vivas.forEach(function (f) { f(); }); }
      function texto() { return T.textoCom(p, para, escolhas); }

      var perguntas = p.perdidas.map(function (x, k) {
        var grupo = "rf-" + n + "-" + k, outros = existentes.filter(function (a) { return !x.agora || a.id !== x.agora.id; }), novo = x.agora && existente(x.agora.id);
        function com(e) { var l = escolhas.slice(); l[k] = e; return T.textoCom(p, para, l); }
        function opcao(valor, rotulo, e, extra) {
          var t = e ? com(e) : "", c = e ? conta(o.ficha, t) : null, id = grupo + "-" + valor;
          return el("label.r-marca.eu-opcao", { for: id }, [
            el("input", { type: "radio", name: grupo, id: id, value: valor, checked: valor === "novo" && !!escolhas[k], dataset: { foco: id }, onchange: function () { escolhas[k] = e || extra(); mudou(); } }),
            el("span", {}, [el("span.eu-opcao__nome", { texto: rotulo }), c ? el("span.eu-opcao__conta", {}, [el("code", { texto: t }), el("span", { texto: c.ok ? " = " + c.texto : ": não rola" })]) : null]),
          ]);
        }
        var numero = D.lerFormula(com({ tipo: "numero" })).ok || !D.lerFormula(p.antes.texto).ok;
        var selecao = null;
        if (outros.length) {
          selecao = el("select.r-selecao", { "aria-label": "Outro valor da ficha no lugar de @" + x.nome, dataset: { foco: grupo + "-qual" }, onchange: function () {
            U.$$("input", fs).forEach(function (r) { r.checked = r.value === "outro"; });
            escolhas[k] = { tipo: "atributo", id: selecao.value };
            mudou();
          } }, outros.map(function (a) { return el("option", { value: a.id, texto: a.nome + " (vale " + a.valor + ")" }); }));
        }
        var fs = el("fieldset.eu-opcoes", {}, [
          el("legend.t-mini", { texto: "O que vale no lugar de @" + x.nome + " (" + (x.dono.nome || x.dono.sigla) + ")?" }),
          novo ? opcao("novo", "Passar a usar " + novo.nome + ", que vale " + novo.valor, { tipo: "atributo", id: novo.id }) : null,
          numero && x.dono.valor !== undefined ? opcao("numero", "Manter o número que valia, " + x.dono.valor, { tipo: "numero" }) : null,
          selecao ? opcao("outro", existentes.some(function (y) { return T.oQueE(y.id) !== "atributo"; }) ? "Usar outro atributo, eixo ou contador:" : "Usar outro atributo:", null, function () { return { tipo: "atributo", id: selecao.value }; }) : null,
          selecao,
          opcao("depois", "Deixar sem rolar e corrigir depois", { tipo: "depois" }),
        ]);
        return fs;
      });

      function viva(fazer) { var c = el("div.eu-viva", { "aria-live": "polite" }); function at() { U.trocar(c, [].concat(fazer()).filter(Boolean)); } vivas.push(at); at(); return c; }
      var naMao = campo("Escreva a fórmula de novo (até " + p.limite + " caracteres)", "", "rf-texto-" + n, 1000, function (v) { escrita = v; resumo(); });
      naMao.hidden = true;
      function completo() { return escolhas.every(Boolean); }
      function final() { return escrita !== null ? U.aparar(escrita) : texto(); }
      function resumo() { vivas.forEach(function (f) { f(); }); }
      vivas.push(function () {
        var longo = completo() && texto().length > p.limite;
        naMao.hidden = !longo && escrita === null;
        if (longo && escrita === null) naMao.entrada.value = texto();
      });

      leitores.push(function () {
        var k = escolhas.indexOf(null);
        if (k >= 0) return { problema: "Falta decidir “" + p.em + "”.", foco: "rf-" + n + "-" + k + "-" + (p.perdidas[k].agora ? "novo" : "depois") };
        var t = final();
        if (!t) return { problema: "“" + p.em + "” ficou sem fórmula.", foco: "rf-texto-" + n };
        if (t.length > p.limite) return { problema: "“" + p.em + "” tem " + t.length + " caracteres, e o limite ali é " + p.limite + ". Diminua a fórmula.", foco: "rf-texto-" + n };
        return { texto: t };
      });

      var no = el("section.eu-grupo", { "aria-label": p.em }, [
        el("h3.eu-grupo__titulo", { texto: p.em }),
        linhaDaConta("Antes", p.antes.texto, conta(p.antes.ficha, p.antes.texto)),
      ].concat(p.perdidas.map(function (x) {
        return el("p.t-mini", { texto: "@" + x.nome + " era " + (x.dono.nome || x.dono.sigla) + (x.dono.valor !== undefined ? ", que valia " + x.dono.valor : "") + ". " + o.saiu(x.dono) +
          (x.agora ? " @" + x.nome + " agora é de " + (x.agora.nome || x.agora.sigla) + "." : "") });
      }), p.longa ? [el("p.t-mini", { texto: T.explicarLonga({ em: p.em, tamanho: p.longa.tamanho, limite: p.limite }) + " Nada foi cortado: ela precisa ser escrita mais curta." })] : [], perguntas, [
        naMao,
        viva(function () { if (!completo()) return null; var t = final(); return linhaDaConta("Fica", t, conta(o.ficha, t)); }),
      ]));
      mudou();
      return no;
    }

    var blocos = o.formulas.map(bloco);
    var vinculos = {};
    var ligados = lista(o.vinculos).map(function (v, n) {
      var s = UI.campo({ rotulo: v.em, tipo: "selecao", valor: "", ajuda: "Usava " + v.dono.nome + ", que valia " + v.dono.valor + ". " + o.saiu(v.dono),
        opcoes: [{ valor: "", rotulo: "Escolha o atributo…" }].concat(o.ficha.atributos.map(function (a) { return { valor: a.id, rotulo: a.nome + " (vale " + a.valor + ")" }; })) });
      s.entrada.dataset.foco = "rf-vinculo-" + n;
      s.entrada.addEventListener("change", function () { vinculos[v.id] = s.entrada.value; });
      return s;
    });

    return janela({ titulo: o.titulo, rotuloCancelar: o.rotuloCancelar, rotuloConfirmar: o.rotuloConfirmar,
      conteudo: [el("p", { texto: o.texto })].concat(blocos, ligados.length ? [el("section.eu-grupo", { "aria-label": "Perícias" }, [el("h3.eu-grupo__titulo", { texto: "Perícias" })].concat(ligados))] : []),
      ler: function () {
        var textos = {};
        for (var i = 0; i < leitores.length; i++) { var r = leitores[i](); if (r.problema) return r; textos[o.formulas[i].lugar] = r.texto; }
        for (var j = 0; j < lista(o.vinculos).length; j++) if (!vinculos[o.vinculos[j].id]) return { problema: "Falta o atributo de " + o.vinculos[j].em + ".", foco: "rf-vinculo-" + j };
        return { valor: { textos: textos, vinculos: vinculos } };
      } });
  }

  function lista(v) { return Array.isArray(v) ? v : []; }

  /* =================================================================
     AO GRAVAR (js/sync.js): a mescla pergunta uma janela por vez
     ================================================================= */

  async function resolver(mesclado, preparo, p, o) {
    var LADOS = [["local", "Aqui"], ["servidor", "No outro aparelho"]];
    function em(lado, id) { return preparo.nomes[lado].atributos.concat(preparo.nomes[lado].progressao).filter(function (x) { return x.id === id; })[0] || null; }
    if (p.colisoes) {
      var soAtributos = p.ids.every(function (id) { return T.oQueE(id) === "atributo"; });
      var r = await perguntarNomes({
        ficha: mesclado, ids: p.ids, rotuloCancelar: o && o.rotuloCancelar,
        titulo: soAtributos ? "Dois atributos com o mesmo nome" : "Nomes repetidos nas fórmulas",
        texto: "Este aparelho e outro mudaram nomes ao mesmo tempo, e juntos eles se repetem. Numa fórmula, não daria para saber de qual se fala. Dê a cada um um nome e uma sigla; o resto das mudanças já foi juntado.",
        voltar: function (id) { var b = em("base", id); return b ? { nome: b.nome, sigla: b.sigla } : null; },
        historia: function (id) {
          var b = em("base", id);
          return LADOS.map(function (l) {
            var x = em(l[0], id);
            if (!x) return b ? l[1] + ": foi excluído." : null;
            if (!b) return l[1] + ": foi criado como " + x.nome + " (" + x.sigla + ").";
            return x.nome === b.nome && x.sigla === b.sigla ? null : l[1] + ": virou " + x.nome + " (" + x.sigla + ").";
          }).filter(Boolean).join(" ");
        },
        montar: function (nomes) {
          var f = U.copiar(mesclado);
          aplicarNomes(f, nomes);
          var resto = T.pendenciasDaMescla(f, preparo);
          if (resto && resto.colisoes) return { ficha: null, problemas: ["Ainda há nomes repetidos."] };
          T.finalizarMescla(f, preparo);
          return { ficha: f, problemas: [] };
        },
      });
      if (!r) return false;
      aplicarNomes(mesclado, r.nomes);
      return true;
    }
    var prevista = U.copiar(mesclado);
    T.finalizarMescla(prevista, preparo);
    var soTamanho = !p.vinculos.length && p.formulas.every(function (f) { return !f.perdidas.length; });
    var q = await perguntarFormulas({
      ficha: prevista, formulas: p.formulas, vinculos: p.vinculos, rotuloCancelar: o && o.rotuloCancelar,
      titulo: soTamanho ? "Fórmulas que não cabem mais" : "Fórmulas que perderam o atributo",
      texto: soTamanho ? "Um nome mudou em outro aparelho, e com ele estas fórmulas passam do limite de caracteres. Nada foi gravado: escreva cada uma mais curta."
        : "Esta ficha mudou em outro aparelho, e o que estas fórmulas citam não é mais o mesmo. Nada foi gravado: escolha o que cada uma passa a valer.",
      saiu: function (dono) {
        var l = LADOS.filter(function (x) { return !em(x[0], dono.id); })[0];
        return l ? (l[0] === "local" ? "Ele foi excluído aqui." : "Ele foi excluído no outro aparelho.") : "Ele perdeu esse nome.";
      },
    });
    if (!q) return false;
    Object.keys(q.textos).forEach(function (k) { preparo.prontas[k] = q.textos[k]; });
    Object.keys(q.vinculos).forEach(function (id) { var x = U.porId(mesclado.pericias, id); if (x) x.atributoId = q.vinculos[id]; });
    return true;
  }
  function aplicarNomes(ficha, nomes) {
    Object.keys(nomes).forEach(function (id) { var a = T.componente(ficha, id); if (a) { a.nome = nomes[id].nome; a.sigla = nomes[id].sigla; } });
  }

  /* =================================================================
     AO MUDAR O MODELO DE PROGRESSÃO
     -----------------------------------------------------------------
     Um eixo ou contador é uma identidade (o id), como um atributo: ganhar
     outro nome, outra sigla ou outro lugar na lista não muda o que as
     fórmulas querem dizer. Excluir, ou dar a sigla dele a outro, muda — e
     isso só acontece com a resposta da pessoa.

     o = { aplicar(ficha) → { ok, mensagem }   põe o modelo novo nela
           base        a ficha de quando o editor abriu (padrão: a de agora)
           deModelo    os nomes em que as fórmulas do modelo estão escritas
           sugerir     trocar de modelo inteiro: já marca "usar o novo"
           conferir(ficha) → Promise<bool>   a última olhada (os problemas
                       do modelo), já com as fórmulas no lugar
           exclusivo   não se junta a uma mudança que chegue no meio
           rotuloCancelar }
     Devolve { ok: true, resultado, seguiram }, { ok: false, mensagem } ou
     null, se a pessoa desistiu. Nada muda na ficha antes do fim.
     ================================================================= */

  function daFicha(x) { return !T.daProgressao(x); }

  async function mudarModelo(ctx, o) {
    var S = global.RAMASync;
    var base = o.base || U.copiar(ctx.ficha), depois = U.copiar(base);
    var r = o.aplicar(depois);
    if (r && r.ok === false) return r;
    var de = T.nomesDe(base), para = T.nomesDe(depois), deModelo = o.deModelo || para;
    var pend = T.pendenciasDoModelo(base, depois, deModelo), textos = {};
    if (pend.length) {
      var soTamanho = pend.every(function (p) { return !p.perdidas.length; });
      var prevista = U.copiar(depois);
      T.reescrever(prevista, de, para, daFicha); T.reescrever(prevista, deModelo, para, T.daProgressao);
      var q = await perguntarFormulas({ formulas: pend, ficha: prevista, sugerir: o.sugerir, rotuloCancelar: o.rotuloCancelar || "Voltar ao modelo", rotuloConfirmar: "Salvar assim",
        titulo: soTamanho ? "Fórmulas que não cabem mais" : "O que estas fórmulas passam a valer?",
        texto: soTamanho ? "Com os nomes novos, estas fórmulas passam do limite de caracteres. Escreva cada uma mais curta, ou volte ao modelo e use uma sigla mais curta."
          : "O modelo mudou, e o que estas fórmulas citam não está mais nele com esse nome. Escolha o que cada uma passa a valer. Nada muda antes disso.",
        saiu: function (dono) { return T.componente(depois, dono.id) ? "Ele perdeu esse nome." : "Ele sai do modelo."; } });
      if (!q) return null;
      textos = q.textos;
    } else {
      var avisos = impactos(base, depois, de, para);
      if (avisos.length && !(await UI.confirmar({ titulo: "Conferir antes de salvar", texto: avisos.slice(0, 5).join(" ") + (avisos.length > 5 ? " E mais " + (avisos.length - 5) + "." : ""),
        detalhe: "Nada mudou ainda.", rotuloConfirmar: "Salvar assim", rotuloCancelar: o.rotuloCancelar || "Voltar ao modelo" }))) return null;
    }
    var era = {}, seguiram = 0;
    T.formulas(base).forEach(function (x) { era[x.lugar] = x.onde[x.chave]; });
    T.reescrever(depois, de, para, daFicha); T.reescrever(depois, deModelo, para, T.daProgressao);
    T.formulas(depois).forEach(function (x) {
      if (textos[x.lugar] !== undefined) x.onde[x.chave] = textos[x.lugar];
      if (daFicha(x) && era[x.lugar] !== x.onde[x.chave]) seguiram++;
    });

    if (o.conferir && !(await o.conferir(depois))) return null;

    /* A ficha pode ter mudado com o editor aberto (um atributo renomeado
       em outro aparelho, por exemplo): o modelo se junta ao que está lá,
       pela mesma conciliação da gravação. */
    for (var referencia = base; !U.iguais(semData(referencia), semData(ctx.ficha));) {
      if (o.exclusivo) return { ok: false, mudou: true, mensagem: "A ficha mudou enquanto a janela estava aberta. Nada foi aplicado; confira de novo." };
      var agora = U.copiar(ctx.ficha), m = S.mesclar(referencia, depois, agora, S.ESQUEMA_FICHA);
      if (!m.concluida && !(await S.decidir(m, { rotuloCancelar: o.rotuloCancelar || "Voltar ao modelo", aviso: "Esta ficha mudou enquanto o modelo estava aberto. O que não se cruzou já foi juntado; escolha o que fica no resto." }))) return null;
      depois = m.estado; referencia = agora;
    }
    if (ctx.podeEditar && !ctx.podeEditar()) return { ok: false, mensagem: "Você não pode mais alterar esta ficha. Nada foi mudado." };
    Object.keys(depois).forEach(function (k) { if (k !== "atualizadoEm") ctx.ficha[k] = depois[k]; });
    return { ok: true, resultado: r, seguiram: seguiram };
  }
  /* O que muda sem precisar de resposta, mas não em silêncio: um nome que
     passa a ser de dois, e um texto parado que passaria a valer. */
  function impactos(antes, depois, de, para) {
    var ja = {}, l = [];
    T.colisoes(de).forEach(function (c) { ja[c.marca] = true; });
    T.colisoes(para).forEach(function (c) {
      if (ja[c.marca] || c.leve || !c.ids.some(function (id) { return T.oQueE(id) !== "atributo"; })) return;
      var a = T.componente(depois, c.ids[0]), b = T.componente(depois, c.ids[1]);
      if (!a || !b) return;
      var dono = T.donoDe(para, c.chave), vale = dono.id === c.ids[0] ? a : b;
      l.push("“" + (vale.sigla && U.chaveDeBusca(vale.sigla) === c.chave ? vale.sigla : vale.nome) + "” passa a ser de " + a.nome + " e de " + b.nome + ": numa fórmula nova, vale " + vale.nome + ". As que já existem continuam com quem estavam.");
    });
    T.adocoes(antes, depois, daFicha).forEach(function (x) {
      if (T.oQueE(x.dono.id) !== "atributo") l.push("“" + x.em + "” cita @" + x.nome + ", que hoje não é de ninguém, e passaria a valer " + x.dono.nome + ".");
    });
    return l;
  }

  /* =================================================================
     AO MOVER: a ordem decide de quem é um nome repetido
     -----------------------------------------------------------------
     `mudar(ficha)` faz a mudança. Sem dúvida nenhuma, ela acontece na
     hora; com dúvida, só depois de cada atributo ter um nome dele.
     Devolve true na hora, ou uma promessa.
     ================================================================= */

  function mudarOrdem(ctx, mudar, nome) {
    var antes = U.copiar(ctx.ficha), depois = U.copiar(ctx.ficha);
    mudar(depois);
    var pend = T.pendenciasDaTroca(antes, depois);
    if (!pend.length) { trocar(ctx.ficha, mudar); return true; }
    return perguntarAntesDeMudar(ctx, antes, pend, mudar, nome);
  }
  function trocar(ficha, mudar) {
    var de = T.nomesDe(ficha);
    mudar(ficha);
    return T.reescrever(ficha, de, T.nomesDe(ficha));
  }
  async function perguntarAntesDeMudar(ctx, antes, pend, mudar, nome) {
    var ids = [], duvidas = [], vistas = {};
    function por(id) { if (ids.indexOf(id) < 0 && U.porId(antes.atributos, id)) ids.push(id); }
    pend.forEach(function (p) { p.perdidas.forEach(function (x) { por(x.dono.id); if (x.agora) por(x.agora.id); }); });
    /* Só faltou espaço: quem tem a sigla repetida é que precisa de uma. */
    T.colisoes(T.nomesDe(antes)).forEach(function (c) { if (!ids.length || c.ids.some(function (id) { return ids.indexOf(id) >= 0; })) c.ids.forEach(por); });
    ids.sort(function (a, b) { return U.indiceDe(antes.atributos, a) - U.indiceDe(antes.atributos, b); });
    ids.forEach(function (id) { T.emDuvida(antes, id).forEach(function (d) { var k = d.lugar + "|" + d.i; if (!vistas[k]) { vistas[k] = true; duvidas.push(d); } }); });

    function montar(nomes, donos) {
      var f = U.copiar(antes), problemas = [], de = T.nomesDe(f);
      aplicarNomes(f, nomes);
      var plano = T.reescrever(f, de, T.nomesDe(f));
      plano.longas.forEach(function (l) { problemas.push(T.explicarLonga(l) + " Use uma sigla mais curta."); });
      duvidas.forEach(function (d, n) { if (!T.apontar(f, d.lugar, d.i, donos[n] || d.dono)) problemas.push("“" + d.em + "” não cabe com esse nome."); });
      var g = U.copiar(f);
      mudar(g);
      if (!problemas.length && T.pendenciasDaTroca(f, g).length) problemas.push("Ainda há nomes repetidos.");
      return { ficha: f, problemas: problemas };
    }
    var r = await perguntarNomes({
      ficha: antes, ids: ids, duvidas: duvidas, montar: montar, rotuloCancelar: "Cancelar", rotuloConfirmar: "Separar e mover",
      titulo: "Antes de mover " + nome,
      texto: "Estes atributos têm o mesmo nome, e a ordem deles é que decide de qual uma fórmula fala. Movendo assim, as fórmulas trocariam de dono sem aviso. Dê a cada um um nome e uma sigla; o resto da ficha continua como está.",
    });
    if (!r) return false;
    if (ctx.podeEditar && !ctx.podeEditar()) { UI.avisoErro("Você não pode mais alterar esta ficha. Nada foi mudado."); return false; }
    if (!U.iguais(semData(antes), semData(ctx.ficha))) { UI.avisoAtencao("A ficha mudou enquanto a janela estava aberta. Nada foi movido: tente de novo."); return false; }
    var pronta = montar(r.nomes, r.donos).ficha;
    ["atributos", "pericias", "camposCustomizados", "testes", "progressao"].forEach(function (k) { if (pronta[k] !== undefined) ctx.ficha[k] = pronta[k]; });
    trocar(ctx.ficha, mudar);
    return true;
  }
  function semData(f) { var c = Object.assign({}, f); delete c.atualizadoEm; return c; }

  global.RAMAReferencias = { resolver: resolver, mudarOrdem: mudarOrdem, mudarModelo: mudarModelo, perguntarFormulas: perguntarFormulas };
})(window);
