/* =====================================================================
   R.A.M.A. — ficha Universal · a base do modo Edição
   ---------------------------------------------------------------------
   No modo Edição a ficha continua com a cara dela: cada componente vira
   um resumo com o que se muda com frequência à mão (o valor, o bônus, o
   atual), que grava na hora, e um "Editar" que abre só ele.

   A janela de edição trabalha num RASCUNHO, uma cópia da ficha inteira.
   Copiar a ficha, e não só o componente, é o que deixa uma troca de sigla
   levar as fórmulas junto e um cancelar devolver tudo. Nada sai do
   rascunho antes de Aplicar:

     cancelar        o rascunho é descartado, a ficha nem percebe;
     abrir e fechar  sem mudança, nenhuma gravação;
     aplicar         a ficha recebe tudo de uma vez, numa gravação só.

   Se a ficha mudou enquanto a janela estava aberta (outra pessoa, outro
   aparelho), aplicar passa pela mesma mescla da sincronização: o que não
   se cruza é juntado, e o que se cruza é perguntado.

   Uma janela aberta de dentro de outra (uma subperícia, as regras em
   blocos) trabalha no rascunho da de fora: só vale quando a de fora
   aplicar.

   Só a ficha Universal usa este arquivo.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var F = global.RAMAFicha;
  var T = global.RAMATestes;
  var el = U.el;

  /* As janelas de edição abertas, de fora para dentro. */
  var abertas = [];

  function semData(ficha) {
    var c = Object.assign({}, ficha);
    delete c.atualizadoEm;
    return c;
  }
  function mesmaFicha(a, b) { return U.iguais(semData(a), semData(b)); }

  /* Só as partes que mudaram trocam de lugar: o resto da ficha continua
     sendo o mesmo objeto. */
  function passarPara(destino, nova) {
    var chaves = Object.create(null);
    Object.keys(destino).concat(Object.keys(nova)).forEach(function (k) { chaves[k] = true; });
    Object.keys(chaves).forEach(function (k) {
      if (k === "atualizadoEm" || U.iguais(destino[k], nova[k])) return;
      if (nova[k] === undefined) delete destino[k]; else destino[k] = nova[k];
    });
  }

  global.addEventListener("beforeunload", function (ev) {
    if (!abertas.some(function (e) { return e.sujo(); })) return;
    ev.preventDefault();
    ev.returnValue = "";
  });

  /* =================================================================
     A JANELA
     -----------------------------------------------------------------
     editar(ctx, {
       titulo      texto da janela
       achar       (ficha) → o componente, ou null se ele não existe mais
       criar       (ficha) → põe o componente novo no rascunho (só ao criar)
       montar      (ed) → os nós do corpo, refeitos a cada pintar()
       validar     (ed) → null | { foco, mensagem }
       antes       (ed) → últimos ajustes no rascunho, já validado
       conferir    (ficha) → null | { foco, mensagem }: a ficha já com o que
                   chegou enquanto a janela estava aberta
       rebaseado   (ed) → o rascunho recomeçou dessa ficha juntada
       aplicado    (ctx) → no lugar de ctx.alterou(), se devolver true
       remover     { rotulo, aoClicar(fechar) }
       foco        data-foco de quem recebe o foco depois de aplicar
     })
     ================================================================= */

  function editar(ctx, o) {
    var base = U.copiar(ctx.ficha);
    var rascunho = U.copiar(ctx.ficha);
    var criando = !!o.criar;
    if (criando) o.criar(rascunho);
    var partida = U.copiar(rascunho);
    var invalidos = {};
    var vivas = [];
    var campos = [];
    var totais = [];
    var aplicando = false, perguntando = false, fechada = false;
    var m = null;

    var corpo = el("div.pilha.eu-editor", {});
    var recado = el("p.eu-recado", { role: "alert", hidden: true });

    /* O contexto que as partes da ficha recebem aqui dentro: igual ao da
       página, só que com o rascunho no lugar da ficha. */
    var dentro = Object.create(ctx, { ficha: { get: function () { return rascunho; } } });
    dentro.ehRascunho = true;
    dentro.emEdicao = function () { return true; };
    dentro.alterou = function () { mexeu(); };
    dentro.redesenhar = dentro.atualizar = function () { pintar(); };
    dentro.atualizarTitulo = function () {};
    dentro.definirCampanha = function (id) { rascunho.campanhaId = id || null; mexeu(); };

    var ed = {
      ctx: dentro,
      ficha: rascunho,
      base: base,
      criando: criando,
      item: function () { return o.achar(rascunho); },
      sujo: sujo,
      pintar: pintar,
      mexeu: mexeu,
      entrada: entrada,
      viva: viva,
      aviso: dizer,
      /* Um número digitado que a Progressão também altera (ver
         totalDigitado em ficha-geral.js): marcado só se aplicar. */
      total: function (obj, chave, antes) { totais.push({ obj: obj, chave: chave, antes: antes }); },
    };

    function sujo() { return !fechada && (Object.keys(invalidos).length > 0 || !U.iguais(partida, rascunho)); }

    function mexeu() {
      dizer("");
      vivas.forEach(function (f) { f(); });
      if (ctx.aoRascunho) ctx.aoRascunho();
    }

    function dizer(texto) { recado.textContent = texto || ""; recado.hidden = !texto; }

    /* Um trecho que acompanha a digitação (a prévia da rolagem). */
    function viva(fazer) {
      var caixa = el("div.eu-viva", { "aria-live": "polite" });
      function atualizar() { U.trocar(caixa, [].concat(fazer()).filter(Boolean)); }
      vivas.push(atualizar);
      atualizar();
      return caixa;
    }

    /* Um campo do rascunho. O que não passa na validação continua escrito
       (e impede aplicar); o que passa vale na hora, sem esperar o foco
       sair, para o teclado do celular não precisar ser fechado antes. */
    function entrada(c) {
      var ruim = invalidos[c.foco];
      var campo = UI.campo({ rotulo: c.rotulo, tipo: c.tipo, valor: ruim ? ruim.texto : c.valor, limite: c.limite, linhas: c.linhas,
        dica: c.dica, ajuda: c.ajuda, opcoes: c.opcoes, desabilitado: c.desabilitado });
      campo.entrada.dataset.foco = c.foco;
      if (c.semCorretor) { campo.entrada.setAttribute("spellcheck", "false"); campo.entrada.setAttribute("autocapitalize", "off"); }
      if (ruim) campo.marcarErro(ruim.mensagem);
      var valido = c.valor;
      function ler(confirmado) {
        var v = campo.entrada.value;
        var r = c.validar ? c.validar(v) : { ok: true, valor: v };
        if (!r.ok) {
          invalidos[c.foco] = { texto: v, mensagem: r.mensagem };
          if (confirmado) campo.marcarErro(r.mensagem);
          return;
        }
        if (invalidos[c.foco]) { delete invalidos[c.foco]; campo.marcarErro(""); }
        if (r.valor !== valido) { valido = r.valor; c.gravar(r.valor); mexeu(); }
        if (confirmado && c.aoConfirmar) c.aoConfirmar(r.valor);
      }
      if (c.tipo !== "selecao") campo.entrada.addEventListener("input", function () { ler(false); });
      campo.entrada.addEventListener("change", function () { ler(true); });
      /* Ao criar, o campo em que ninguém tocou também é conferido. Ao
         editar não: um valor antigo que já não passa não prende o resto. */
      if (c.validar) campos.push(function () {
        var r = c.validar(campo.entrada.value);
        if (!r.ok) invalidos[c.foco] = { texto: campo.entrada.value, mensagem: r.mensagem };
      });
      campo.definir = function (v) { valido = v; campo.entrada.value = U.texto(v); };
      return campo;
    }

    /* Refaz o corpo sem perder o lugar, o foco nem o que estava aberto. */
    function pintar() {
      if (fechada) return;
      var ativo = document.activeElement && corpo.contains(document.activeElement) ? document.activeElement.dataset.foco : "";
      var antes = {};
      U.$$("details[data-secao]", corpo).forEach(function (d) { antes[d.dataset.secao] = d.open; });
      var rolador = corpo.parentNode, altura = rolador ? rolador.scrollTop : 0;
      vivas = [];
      campos = [];
      U.trocar(corpo, [].concat(o.montar(ed)).concat([zonaDeRemover()]).filter(Boolean));
      U.$$("details[data-secao]", corpo).forEach(function (d) { if (antes[d.dataset.secao] !== undefined) d.open = antes[d.dataset.secao]; });
      var focos = U.$$("[data-foco]", corpo);
      Object.keys(invalidos).forEach(function (k) { if (!focos.some(function (x) { return x.dataset.foco === k; })) delete invalidos[k]; });
      if (rolador) rolador.scrollTop = altura;
      if (ativo) focos.some(function (x) { if (x.dataset.foco !== ativo) return false; x.focus({ preventScroll: true }); return true; });
    }

    function zonaDeRemover() {
      if (!o.remover || criando) return null;
      return el("div.eu-remover", {}, [el("button.r-botao.r-botao--mini.r-botao--perigo", {
        type: "button", texto: o.remover.rotulo, dataset: { foco: "ed-remover" },
        onclick: function () { o.remover.aoClicar(function () { fecharDeVez(); }); },
      })]);
    }

    function irPara(foco) {
      var x = U.$$("[data-foco]", corpo).filter(function (n) { return n.dataset.foco === foco; })[0];
      if (!x) return;
      for (var d = x.closest("details"); d; d = d.parentNode && d.parentNode.closest && d.parentNode.closest("details")) d.open = true;
      x.focus();
      if (x.scrollIntoView) x.scrollIntoView({ block: "center" });
    }

    async function aplicar() {
      if (aplicando || fechada) return;
      if (criando) campos.forEach(function (f) { f(); });
      var ruins = Object.keys(invalidos);
      if (ruins.length) {
        var foco = ruins[0];
        pintar();
        dizer(ruins.length === 1 ? "Um campo precisa de correção antes de aplicar: " + invalidos[foco].mensagem : ruins.length + " campos precisam de correção antes de aplicar.");
        irPara(foco);
        return;
      }
      var problema = o.validar ? o.validar(ed) : null;
      if (problema) {
        dizer(problema.mensagem);
        if (problema.foco) irPara(problema.foco);
        return;
      }
      if (!criando && !sujo()) { fecharDeVez(); return; }
      aplicando = true;
      try { await levarParaFicha(); } finally { aplicando = false; }
    }

    async function levarParaFicha() {
      if (!podeGravar()) return;
      if (!criando && o.achar && !o.achar(ctx.ficha)) {
        var volta = await UI.confirmar({
          titulo: "Este item foi removido",
          texto: "Enquanto você editava, ele saiu desta ficha. Dá para trazê-lo de volta com as suas mudanças, ou voltar à janela e cancelar.",
          rotuloConfirmar: "Trazer de volta", rotuloCancelar: "Voltar à janela",
        });
        if (!volta || !podeGravar()) return;
      }
      var P = global.RAMAProgressao;
      totais.forEach(function (t) { if (P && P.marcarTotal && t.obj[t.chave] !== t.antes) P.marcarTotal(rascunho, t.obj, t.chave); });
      totais = [];
      if (o.antes) o.antes(ed);
      var junto = await juntar();
      if (!junto || !podeGravar()) return;
      var nova = junto.ficha;
      var problema = junto.mesclada && o.conferir ? o.conferir(nova) : null;
      if (!problema && junto.repetidos) problema = { mensagem: "Enquanto a janela estava aberta, " + junto.repetidos + " passaram a ter o mesmo nome ou sigla. Nada foi gravado: separe os dois antes." };
      if (problema) { dizer(problema.mensagem); if (problema.foco) irPara(problema.foco); return; }
      if (junto.perdidas.length) { recomecar(junto); return; }
      var grandes = T.grandesDemais(nova, base);
      if (grandes.length) { dizer(T.explicarLonga(grandes[0]) + " Nada foi gravado: diminua a fórmula, ou use um nome ou uma sigla mais curta."); return; }
      passarPara(ctx.ficha, nova);
      if (!(o.aplicado && o.aplicado(ctx, base))) ctx.alterou();
      fecharDeVez();
      ctx.redesenhar();
      focar(o.foco);
    }

    function podeGravar() {
      if (!ctx.podeEditar || ctx.podeEditar()) return true;
      dizer("Você não pode mais alterar esta ficha, e nada foi gravado. O que você escreveu continua aqui para copiar.");
      return false;
    }

    /* O rascunho, já com o que mudou na ficha desde que a janela abriu. */
    async function juntar() {
      var S = global.RAMASync;
      var referencia = base, minha = rascunho, perdidas = [];
      for (;;) {
        var atual = U.copiar(ctx.ficha);
        if (mesmaFicha(referencia, atual)) {
          var mesclada = minha !== rascunho;
          return { ficha: mesclada ? F.normalizarFicha(minha) : rascunho, mesclada: mesclada, atual: atual, perdidas: perdidas };
        }
        var mescla = S.mesclar(referencia, minha, atual, S.ESQUEMA_FICHA);
        if (mescla.conflitos.length) {
          var escolhas = await perguntar(mescla);
          if (!escolhas) return null;
          S.aplicarEscolhas(mescla.conflitos, escolhas);
        }
        var p = mescla.pendencias();
        /* O nome escolhido aqui foi tomado enquanto isso: a janela diz de
           quem é (conferir) e continua, com o rascunho inteiro. */
        if (p && p.colisoes) return { ficha: F.normalizarFicha(mescla.estado), mesclada: true, atual: atual, perdidas: [],
          repetidos: p.ids.map(function (id) { return T.componente(mescla.estado, id).nome; }).join(" e ") };
        /* A fórmula fica como foi escrita: quem corrige é a própria janela. */
        if (p && mescla.manterTextos) mescla.manterTextos(p);
        mescla.concluir();
        perdidas = perdidas.concat(p ? paraExplicar(p) : []);
        referencia = atual;
        minha = mescla.estado;
      }
    }
    /* Uma fórmula escrita aqui valia, e o atributo que ela cita saiu da
       ficha (ou o nome dele passou a outro) enquanto a janela estava
       aberta. Nada é gravado: a janela continua, com o texto, sobre a
       ficha de agora — e aplicar de novo, já sabendo, vale. */
    function paraExplicar(p) {
      return p.formulas.reduce(function (l, f) {
        return l.concat(f.perdidas.map(function (x) { return Object.assign({ em: f.em }, x); }), f.longa && !f.perdidas.length ? [Object.assign({ em: f.em }, f.longa)] : []);
      }, []).concat(p.vinculos.map(function (v) { return { em: v.em, vinculo: v.id, dono: v.dono }; }));
    }
    function recomecar(junto) {
      base = junto.atual;
      ed.base = base;
      passarPara(rascunho, junto.ficha);
      partida = U.copiar(base);
      if (o.rebaseado) o.rebaseado(ed);
      pintar();
      dizer("Esta ficha mudou enquanto a janela estava aberta. " + junto.perdidas.slice(0, 3).map(function (p) { return T.explicarPerdida(p); }).join(" ") +
        (junto.perdidas.every(function (p) { return p.tamanho; }) ? " Nada foi gravado e o texto continua aqui: diminua a fórmula, ou use um nome ou uma sigla mais curta."
          : " Nada foi gravado e o texto continua aqui: corrija a fórmula, ou aplique de novo para deixar assim."));
      var campo = U.$$("[data-foco]", corpo).filter(function (x) { return /-formula$/.test(x.dataset.foco); })[0];
      if (campo) irPara(campo.dataset.foco);
    }
    function perguntar(mescla) {
      return new Promise(function (resolver) {
        global.RAMASync.abrirConflito({
          conflitos: mescla.conflitos, automaticos: mescla.automaticos, rotuloCancelar: "Voltar à janela",
          aviso: "Esta ficha mudou enquanto a janela estava aberta. O que não se cruzou já foi juntado; escolha o que fica no resto: o que você fez aqui (“deste aparelho”) ou o que chegou (“do servidor”).",
          aoResolver: resolver, aoCancelar: function () { resolver(null); },
        });
      });
    }

    function fecharDeVez() { if (!fechada && m) m.fechar(); }

    function podeFechar() {
      if (aplicando || perguntando) return false;
      if (!sujo()) return true;
      perguntando = true;
      UI.confirmar({
        titulo: criando ? "Descartar o que está criando?" : "Descartar as mudanças?",
        texto: "O que você mudou nesta janela ainda não foi aplicado.",
        rotuloConfirmar: "Descartar", rotuloCancelar: "Continuar editando", perigo: true,
      }).then(function (sim) { perguntando = false; if (sim) fecharDeVez(); });
      return false;
    }

    var tela = global.visualViewport;
    /* O teclado do celular cobre a tela sem encolher a página: a janela
       sobe com ele, para Cancelar e Aplicar continuarem à vista. */
    function caber() {
      if (!m || !tela) return;
      var coberto = Math.max(0, Math.round(global.innerHeight - tela.height - tela.offsetTop));
      m.janela.parentNode.style.setProperty("--eu-teclado", (coberto > 60 ? coberto : 0) + "px");
    }

    pintar();
    m = UI.modal({
      titulo: o.titulo, largo: !!o.largo, classe: "eu-janela", fundoFecha: true, podeFechar: podeFechar,
      conteudo: [corpo],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma", aoClicar: function () { if (!aplicando) fecharDeVez(); } },
        { rotulo: criando ? "Criar" : "Aplicar", classe: "r-botao--principal", aoClicar: function () { return aplicar(); } },
      ],
      aoFechar: function () {
        fechada = true;
        abertas = abertas.filter(function (e) { return e !== ed; });
        if (tela) { tela.removeEventListener("resize", caber); tela.removeEventListener("scroll", caber); }
        if (ctx.aoRascunho) setTimeout(function () { ctx.aoRascunho(); }, 0);
      },
    });
    abertas.push(ed);
    m.janela.parentNode.classList.add("eu-fundo");
    m.janela.dataset.editor = o.foco || "";
    m.janela.insertBefore(recado, m.janela.lastChild);
    /* Enter num campo de uma linha aplica, como num formulário. */
    corpo.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" || ev.isComposing || ev.target.tagName !== "INPUT" || /^(checkbox|radio)$/.test(ev.target.type) || ev.target.dataset.enter === "proprio") return;
      ev.preventDefault();
      aplicar();
    });
    if (tela) { tela.addEventListener("resize", caber); tela.addEventListener("scroll", caber); caber(); }
    /* No toque, abrir para editar não puxa o teclado. */
    if (!criando && global.matchMedia && global.matchMedia("(pointer: coarse)").matches) { m.janela.tabIndex = -1; m.janela.focus({ preventScroll: true }); }

    ed.aplicar = aplicar;
    ed.fechar = fecharDeVez;
    return ed;
  }

  /* =================================================================
     PEÇAS DA TELA
     ================================================================= */

  function acharFoco(foco) {
    if (!foco) return null;
    var janelas = U.$$(".r-fundo:not(.r-fundo--saindo) .r-modal__corpo");
    return U.$$("[data-foco]", janelas[janelas.length - 1] || document).filter(function (n) { return n.dataset.foco === foco; })[0] || null;
  }
  /* Depois de aplicar: de volta ao componente, sem pular a página. */
  function focar(foco) {
    var x = acharFoco(foco);
    if (!x) return;
    x.focus({ preventScroll: true });
    if (x.scrollIntoView) x.scrollIntoView({ block: "nearest" });
  }

  function botaoEditar(tipo, id, nome, aoClicar) {
    return el("button.r-botao.r-botao--mini.eu-editar", {
      type: "button", "aria-label": "Editar " + nome, dataset: { foco: "editar-" + tipo + "-" + id }, onclick: aoClicar,
    }, [UI.simbolo("lapis", 12), el("span", { texto: "Editar" })]);
  }

  function menu(tipo, id, nome, itens) {
    var x = UI.menu(itens.filter(Boolean), { rotulo: "Mais ações de " + nome, icone: "tresPontos" });
    x.classList.add("eu-menu");
    x.querySelector("button").dataset.foco = "menu-" + tipo + "-" + id;
    return x;
  }

  /* Um grupo da janela: o que se usa sempre fica aberto; o avançado
     recolhe, e o resumo diz se há algo ligado ali. */
  function grupo(titulo, filhos, op) {
    var p = op || {};
    var nos = [].concat(filhos).filter(Boolean);
    if (!p.recolhe) return el("section.eu-grupo", { "aria-label": titulo }, [el("h3.eu-grupo__titulo", { texto: titulo })].concat(nos));
    return el("details.eu-grupo.eu-grupo--recolhe", { open: p.aberto ? true : null, dataset: { secao: titulo } }, [
      el("summary", {}, [el("span.eu-grupo__titulo", { texto: titulo }), p.resumo ? el("span.eu-grupo__resumo", { class: p.ligado ? "eu-grupo__resumo--ligado" : "", texto: p.resumo }) : null]),
      el("div.eu-grupo__corpo", {}, nos),
    ]);
  }

  /* As marcas do resumo: o que está ligado, por escrito. */
  function marcas(lista) {
    var l = lista.filter(Boolean);
    if (!l.length) return null;
    return el("span.eu-marcas", {}, l.map(function (x) {
      var erro = typeof x === "object";
      return el("span.eu-marca", { class: erro ? "eu-marca--erro" : "", texto: erro ? x.erro : x, title: erro && x.dica || null });
    }));
  }

  /* Um número do resumo: vale ao sair do campo ou no Enter, e o que não
     serve volta ao que estava. */
  function numeroRapido(o) {
    var x = el("input.r-entrada.r-entrada--numero.eu-numero", { type: "text", inputmode: "numeric", value: String(o.valor), maxlength: 7, "aria-label": o.rotulo, title: o.rotulo,
      dataset: { foco: o.foco } });
    x.addEventListener("change", function () {
      var r = o.validar(x.value);
      if (!r.ok) { x.value = String(o.valor); UI.avisoErro(r.mensagem); return; }
      x.value = String(r.valor);
      if (r.valor === o.valor) return;
      o.valor = r.valor;
      o.gravar(r.valor);
    });
    x.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); x.blur(); } });
    return x;
  }

  /* Troca de lugar com o vizinho e grava. Com a sigla repetida, a ordem
     dos atributos decide de quem é @FOR: as fórmulas ficam com quem já
     estavam, e quando nem o nome distingue um do outro a pessoa separa os
     dois antes (js/paginas/ficha-referencias.js). */
  function mover(ctx, lista, id, d, foco) {
    var i = U.indiceDe(lista, id), j = i + d;
    if (i < 0 || j < 0 || j >= lista.length) return null;
    function pronto(sim) {
      if (sim) { ctx.alterou(); ctx.redesenhar(); }
      focar(foco);
    }
    function trocar(l) { var k = U.indiceDe(l, id); if (k + d >= 0 && k + d < l.length) l.splice(k + d, 0, l.splice(k, 1)[0]); }
    if (lista !== ctx.ficha.atributos) { trocar(lista); pronto(true); return null; }
    var r = global.RAMAReferencias.mudarOrdem(ctx, function (f) { trocar(f.atributos); }, lista[i].nome);
    if (r === true) { pronto(true); return null; }
    return r.then(pronto);
  }

  global.RAMAEdicaoUniversal = {
    editar: editar,
    grupo: grupo,
    marcas: marcas,
    botaoEditar: botaoEditar,
    menu: menu,
    mover: mover,
    numeroRapido: numeroRapido,
    focar: focar,
    /* O rascunho da janela de cima (o tutorial confere por ele). */
    rascunhoAtual: function () { return abertas.length ? abertas[abertas.length - 1].ficha : null; },
    temRascunho: function () { return abertas.some(function (e) { return e.sujo(); }); },
  };
})(window);
