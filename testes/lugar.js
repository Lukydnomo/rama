/* Manter o lugar ao redesenhar (U.trocar e U.manterLugar, js/util.js).
   Abra lugar.html no navegador. Não depende do backend. */
(function () {
  "use strict";
  var U = window.RAMAUtil, UI = window.RAMAUI, el = U.el;
  var saida = document.getElementById("saida"), placar = document.getElementById("placar"), palco = document.getElementById("palco");
  var certas = 0, erradas = 0;

  function conferir(nome, certo, detalhe) {
    if (certo) certas++; else erradas++;
    saida.appendChild(el("li", { class: certo ? "" : "t-erro", texto: (certo ? "ok — " : "FALHOU — ") + nome + (certo || detalhe === undefined ? "" : " (" + detalhe + ")") }));
  }
  function espera(ms) { return new Promise(function (r) { setTimeout(r, ms || 0); }); }
  function topo(n) { return Math.round(n.getBoundingClientRect().top); }
  function botao(area, texto) { return U.$$("button", area).filter(function (b) { return b.textContent === texto; })[0]; }

  /* Uma área que redesenha tudo a cada escolha, como as telas do site. */
  function montar(o) {
    var caixa = el("div", { estilo: { height: "260px", overflowY: "auto", margin: "24px 0" } });
    var area = el("div");
    var est = Object.assign({ marcado: "", aviso: false, quantos: 60, prefixo: "Opção", primeiro: 1 }, o || {});
    caixa.appendChild(area);
    palco.textContent = "";
    palco.appendChild(caixa);
    function nomes() {
      var l = [];
      for (var i = est.primeiro; i <= est.quantos; i++) l.push(est.prefixo + " " + i);
      if (est.subir && est.marcado) l = [est.marcado].concat(l.filter(function (x) { return x !== est.marcado; }));
      return l;
    }
    function itens() {
      return nomes().map(function (nome) {
        return el("button.r-botao", {
          type: "button", texto: nome, "aria-pressed": est.subir ? null : String(est.marcado === nome), estilo: { display: "block" },
          onclick: function () { est.marcado = nome; if (est.aoEscolher) est.aoEscolher(); desenhar(); },
        });
      });
    }
    function desenhar() {
      var lista = el("div.lugar-lista", { estilo: { height: "180px", overflowY: "auto" } });
      U.trocar(area, [
        est.aviso && est.marcado ? el("p", { texto: "Aviso novo, com altura própria.", estilo: { height: "40px" } }) : null,
        el("input.r-entrada", { type: "search", "aria-label": "Buscar", value: est.busca || "", oninput: function (ev) { est.busca = ev.target.value; est.primeiro = 3; desenhar(); } }),
        est.recolhivel ? el("details", {}, [el("summary", { texto: "Mais filtros" }), el("p", { texto: "Conteúdo" })]) : null,
        lista,
        el("p", { texto: "Rodapé", estilo: { height: "200px" } }),
      ]);
      /* Em duas etapas, como várias telas fazem: a moldura e depois a lista. */
      U.trocar(lista, itens());
      if (est.depois) est.depois(lista);
    }
    desenhar();
    return { caixa: caixa, est: est, desenhar: desenhar, area: area, lista: function () { return area.querySelector(".lugar-lista"); } };
  }
  /* A primeira opção inteira à vista, a partir de `folga` px do alto. */
  function aVista(t, folga) {
    return U.$$("button", t.lista()).filter(function (b) { return topo(b) > topo(t.lista()) + (folga || 20); })[0];
  }
  async function escolher(t, b) {
    var nome = b.textContent, y = topo(b);
    b.focus({ preventScroll: true });
    b.click();
    await espera();
    var n = botao(t.area, nome);
    return { desvio: n ? topo(n) - y : null, foco: document.activeElement === n, marcado: !!n && n.getAttribute("aria-pressed") === "true" };
  }

  async function executar() {
    var t, r, y;
    U.trocar(saida, []);
    certas = erradas = 0;

    t = montar();
    t.lista().scrollTop = 900;
    r = await escolher(t, aVista(t));
    conferir("escolher no meio da lista não sai do lugar", r.desvio === 0 && t.lista().scrollTop > 800, r.desvio);
    conferir("a opção fica marcada e com o foco", r.marcado && r.foco);
    r = await escolher(t, aVista(t, 60));
    conferir("escolhas seguidas continuam no lugar", r.desvio === 0, r.desvio);

    t = montar({ aviso: true });
    t.lista().scrollTop = 600;
    t.caixa.scrollTop = 30;
    r = await escolher(t, aVista(t));
    conferir("um aviso que surge acima não empurra a opção", r.desvio === 0, r.desvio);

    t = montar({ subir: true });
    t.lista().scrollTop = 900;
    y = t.lista().scrollTop;
    await escolher(t, aVista(t, 60));
    conferir("item levado a outro ponto não arrasta a lista junto", Math.abs(t.lista().scrollTop - y) < 60, t.lista().scrollTop + " de " + y);

    t = montar({ aoEscolher: function () { t.est.prefixo = "Outra etapa"; } });
    t.lista().scrollTop = 900;
    await escolher(t, aVista(t));
    conferir("conteúdo diferente começa do início", t.lista().scrollTop === 0, t.lista().scrollTop);

    t = montar({ aoEscolher: function () { t.est.primeiro = 34; } });
    t.lista().scrollTop = U.$$("button", t.lista())[30].offsetTop - t.lista().offsetTop;
    await escolher(t, U.$$("button", t.lista())[30]);
    y = topo(botao(t.area, "Opção 34")) - topo(t.lista());
    conferir("o que se via saiu: fica no que restou por perto", y >= -1 && y < 180, y);

    t = montar({ depois: function (lista) { if (t && t.est.marcado) lista.scrollTop = 40; } });
    t.lista().scrollTop = 900;
    await escolher(t, aVista(t));
    conferir("a tela pode escolher outro ponto de propósito", t.lista().scrollTop === 40, t.lista().scrollTop);

    t = montar();
    t.lista().scrollTop = 900;
    t.lista().dispatchEvent(new Event("scroll"));
    var busca = t.area.querySelector("input");
    busca.focus({ preventScroll: true });
    busca.dispatchEvent(new KeyboardEvent("keydown", { key: "o", bubbles: true }));
    busca.value = "o";
    busca.dispatchEvent(new Event("input", { bubbles: true }));
    await espera();
    conferir("uma busca digitada mostra os resultados do início", t.lista().scrollTop === 0, t.lista().scrollTop);

    t = montar({ recolhivel: true });
    t.area.querySelector("summary").click();
    await espera(30);
    await escolher(t, aVista(t));
    conferir("o recolhível aberto continua aberto", t.area.querySelector("details").open);

    t = montar();
    t.lista().scrollTop = 900;
    t.lista().dispatchEvent(new Event("scroll"));
    if (document.activeElement) document.activeElement.blur();
    t.desenhar();
    await espera();
    conferir("uma atualização sem clique mantém a lista", t.lista().scrollTop === 900, t.lista().scrollTop);

    /* Janela por cima de janela, com a de baixo redesenhada enquanto isso. */
    var dentro = el("div");
    function desenharDentro() { U.trocar(dentro, [el("input", { "aria-label": "Nome" }), el("button.r-botao", { type: "button", texto: "Abrir outra" })]); }
    function segunda() { return UI.modal({ titulo: "Segunda", conteudo: el("p", { texto: "Por cima." }) }); }
    desenharDentro();
    var m1 = UI.modal({ titulo: "Primeira", conteudo: dentro });
    botao(dentro, "Abrir outra").focus();
    var m2 = segunda();
    desenharDentro();
    m2.fechar();
    conferir("fechar a janela de cima devolve o foco, mesmo redesenhado", document.activeElement === botao(dentro, "Abrir outra"));
    document.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true }));
    dentro.querySelector("input").focus();
    m2 = segunda();
    m2.fechar();
    conferir("no toque, o campo de texto não recebe o foco de volta", document.activeElement !== dentro.querySelector("input") && m1.janela.contains(document.activeElement));
    document.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "mouse", bubbles: true }));
    m1.fechar();

    /* Rascunhos num redesenho de fora (U.manterRascunhos): a mesa que a
       sincronização redesenha inteira, como as ferramentas das campanhas. */
    var servidor = { epoca: "Noites antigas" };
    var guardado = { nome: "" };
    var mesa = el("div");
    palco.textContent = "";
    palco.appendChild(mesa);
    function desenharMesa() {
      var local = { nome: "" };
      guardado = local;
      U.trocar(mesa, [
        UI.campo({ rotulo: "Época", valor: servidor.epoca }),
        UI.campo({ rotulo: "Novo Princípio", valor: "", aoMudar: function (v) { local.nome = v; } }),
        el("label", {}, ["Motivo", el("input", { type: "text", "aria-label": "Motivo" })]),
      ]);
    }
    function campoDe(rotulo) { return U.$$("input", mesa).filter(function (i) { return (i.getAttribute("aria-label") || (i.labels[0] && i.labels[0].textContent) || "").trim() === rotulo; })[0]; }
    /* Como a digitação de verdade: beforeinput (com o valor antigo), a
       mudança e o input. */
    function digitar(campo, texto) {
      campo.focus();
      campo.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, inputType: "insertText" }));
      campo.value = texto;
      campo.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText" }));
    }
    desenharMesa();
    digitar(campoDe("Motivo"), "Matou um mortal");
    campoDe("Motivo").dispatchEvent(new Event("change", { bubbles: true }));
    digitar(campoDe("Novo Princípio"), "Nunca caçar no Minhocão");
    campoDe("Novo Princípio").setSelectionRange(0, 5);
    var antigo = campoDe("Novo Princípio");
    U.manterRascunhos(mesa, desenharMesa);
    var novo = campoDe("Novo Princípio");
    conferir("redesenho de fora: o campo é outro", novo !== antigo && !antigo.isConnected);
    conferir("redesenho de fora: o texto digitado continua", novo.value === "Nunca caçar no Minhocão", novo.value);
    conferir("redesenho de fora: o foco e a seleção continuam", document.activeElement === novo && novo.selectionStart === 0 && novo.selectionEnd === 5);
    conferir("redesenho de fora: o campo que a pessoa já tinha deixado também continua", campoDe("Motivo").value === "Matou um mortal");
    /* Sem o foco da janela (aba em segundo plano), blur() não dispara o
       evento: ele vai à mão, como o navegador faria. */
    novo.blur();
    novo.dispatchEvent(new FocusEvent("blur"));
    conferir("ao sair do campo devolvido, o formulário fica com o valor (change)", guardado.nome === "Nunca caçar no Minhocão", guardado.nome);
    digitar(campoDe("Época"), "Noites novas (digitado)");
    servidor.epoca = "Era Vitoriana (de outra janela)";
    U.manterRascunhos(mesa, desenharMesa);
    conferir("valor trocado no servidor nesse meio-tempo vale sobre o rascunho", campoDe("Época").value === "Era Vitoriana (de outra janela)", campoDe("Época").value);
    digitar(campoDe("Novo Princípio"), "Enviado");
    desenharMesa();
    conferir("o redesenho da própria ação (U.trocar) limpa o formulário enviado", campoDe("Novo Princípio").value === "");
    if (document.activeElement) document.activeElement.blur();

    /* Registros com o mesmo rótulo e o mesmo valor inicial (as notas de
       dois PNs, vazias): o rascunho acompanha o PN, não a posição. */
    var pns = [{ id: "a", nome: "Bia" }, { id: "b", nome: "Caio" }];
    var gravacoes = 0;
    var porId = true;
    function desenharPNs() {
      U.trocar(mesa, [el("ul", {}, pns.map(function (p) {
        return el("li", porId ? { dataset: { registro: "pn:" + p.id } } : {}, [
          el("strong", { texto: p.nome }),
          UI.campo({ rotulo: "Notas", tipo: "area", valor: "", aoMudar: function () { if (!U.restaurandoRascunhos()) gravacoes++; } }),
        ]);
      }))]);
    }
    function notasDe(nome) {
      var li = U.$$("li", mesa).filter(function (l) { return l.querySelector("strong").textContent === nome; })[0];
      return li ? li.querySelector("textarea") : null;
    }
    desenharPNs();
    digitar(notasDe("Bia"), "Suspeita do Príncipe");
    pns.reverse();
    U.manterRascunhos(mesa, desenharPNs);
    conferir("reordenar: o rascunho acompanha o PN (data-registro)", notasDe("Bia").value === "Suspeita do Príncipe" && notasDe("Caio").value === "", notasDe("Caio").value);
    conferir("reordenar: foco no campo do mesmo PN", document.activeElement === notasDe("Bia"));
    /* O campo dentro de um recolhível repetido em cada PN ("Notas e
       visibilidade"): aberto pela pessoa, reordenado, continua aberto no
       PN certo — e o do outro PN, fechado. */
    function desenharPNsRecolhidos() {
      U.trocar(mesa, [el("ul", {}, pns.map(function (p) {
        return el("li", { dataset: { registro: "pn:" + p.id } }, [
          el("strong", { texto: p.nome }),
          el("details", {}, [el("summary", { texto: "Notas e visibilidade" }),
            UI.campo({ rotulo: "Notas", tipo: "area", valor: "", aoMudar: function () { if (!U.restaurandoRascunhos()) gravacoes++; } })]),
        ]);
      }))]);
    }
    function recolhivelDe(nome) { var c = notasDe(nome); return c ? c.closest("details") : null; }
    pns = [{ id: "a", nome: "Bia" }, { id: "b", nome: "Caio" }];
    desenharPNsRecolhidos();
    recolhivelDe("Bia").querySelector("summary").click();
    digitar(notasDe("Bia"), "Dentro do recolhível");
    pns.reverse();
    U.manterRascunhos(mesa, desenharPNsRecolhidos);
    conferir("reordenar: o recolhível aberto continua no mesmo PN, com o texto e o foco",
      recolhivelDe("Bia").open && !recolhivelDe("Caio").open && notasDe("Bia").value === "Dentro do recolhível" && document.activeElement === notasDe("Bia"),
      [recolhivelDe("Bia").open, recolhivelDe("Caio").open, notasDe("Bia").value].join(" "));
    notasDe("Bia").value = "";
    if (document.activeElement) document.activeElement.blur();
    gravacoes = 0;
    pns = [{ id: "a", nome: "Bia" }, { id: "b", nome: "Caio" }];
    desenharPNs();
    digitar(notasDe("Bia"), "Suspeita do Príncipe");
    pns = [{ id: "b", nome: "Caio" }, { id: "c", nome: "Dora" }];
    U.manterRascunhos(mesa, desenharPNs);
    conferir("tirar o PN e incluir outro (mesma quantidade): ninguém recebe o texto", notasDe("Caio").value === "" && notasDe("Dora").value === "");
    document.activeElement.blur();
    conferir("…nem ao sair do campo; e nada foi gravado", notasDe("Dora").value === "" && gravacoes === 0, gravacoes);
    /* Sem data-registro: o nome do item da lista identifica; a posição não. */
    porId = false;
    pns = [{ id: "a", nome: "Bia" }, { id: "b", nome: "Caio" }];
    desenharPNs();
    digitar(notasDe("Caio"), "Deve um favor");
    pns.reverse();
    U.manterRascunhos(mesa, desenharPNs);
    conferir("sem id: o nome do item identifica o registro ao reordenar", notasDe("Caio").value === "Deve um favor" && notasDe("Bia").value === "");
    pns = [{ id: "a", nome: "Bia" }, { id: "x", nome: "Bia" }];
    U.manterRascunhos(mesa, desenharPNs);
    conferir("sem id, nomes repetidos: não adivinha pela posição", notasDe("Bia").value === "" && U.$$("textarea", mesa).every(function (t) { return t.value === ""; }));
    if (document.activeElement) document.activeElement.blur();
    porId = true;

    /* Restaurar não grava: o "change" do campo devolvido vai dentro de
       restaurandoRascunhos(). */
    pns = [{ id: "a", nome: "Bia" }, { id: "b", nome: "Caio" }];
    gravacoes = 0;
    desenharPNs();
    digitar(notasDe("Bia"), "Texto que sai");
    notasDe("Bia").dispatchEvent(new Event("change", { bubbles: true }));
    var depoisDeSair = gravacoes;
    notasDe("Bia").blur();
    U.manterRascunhos(mesa, desenharPNs);
    conferir("campo deixado: volta, e a restauração não grava de novo", notasDe("Bia").value === "Texto que sai" && gravacoes === depoisDeSair, gravacoes + " gravação(ões)");

    /* Escopo: outra campanha, outra ferramenta ou outro papel. */
    mesa.setAttribute("data-rascunho-escopo", "c1:cronica:mestre");
    desenharPNs();
    digitar(notasDe("Bia"), "Só do mestre");
    U.manterRascunhos(mesa, function () { mesa.setAttribute("data-rascunho-escopo", "c1:cronica:jogador"); desenharPNs(); });
    conferir("troca de papel (escopo): o rascunho não passa", notasDe("Bia").value === "");
    mesa.removeAttribute("data-rascunho-escopo");
    if (document.activeElement) document.activeElement.blur();

    /* Dois formulários; envia um, edita durante a gravação, redesenho da
       própria ação: só o valor confirmado sai. */
    function desenharForms() {
      U.trocar(mesa, [
        el("div.pilha", {}, [UI.campo({ rotulo: "Novo Princípio", valor: "" }), UI.campo({ rotulo: "Motivo do Princípio", valor: "" }), el("button", { type: "button", texto: "Adicionar Princípio" })]),
        el("div.pilha", {}, [UI.campo({ rotulo: "Tipo da relação", valor: "" }), el("button", { type: "button", texto: "Ligar" })]),
      ]);
    }
    function campoForm(rotulo) { return U.$$("input", mesa).filter(function (i) { return i.labels[0] && i.labels[0].textContent === rotulo; })[0]; }
    function clicar(texto) { var b = botao(mesa, texto); b.focus(); b.click(); return b; }
    desenharForms();
    digitar(campoForm("Tipo da relação"), "Aliado");
    digitar(campoForm("Novo Princípio"), "Nunca caçar no Minhocão");
    digitar(campoForm("Motivo do Princípio"), "Do Príncipe");
    clicar("Adicionar Princípio");
    var envio = U.prepararEnvio(mesa);
    conferir("o envio é o formulário de onde a ação partiu", envio.itens.length === 2 && envio.itens.every(function (i) { return i.chave.indexOf("Tipo da relação") < 0; }), envio.itens.length);
    digitar(campoForm("Motivo do Princípio"), "Do Príncipe, corrigido durante a gravação");
    U.manterRascunhos(mesa, desenharForms, { envio: envio });
    conferir("ação confirmada: o valor enviado sai do formulário", campoForm("Novo Princípio").value === "");
    conferir("…a edição feita durante a gravação continua", campoForm("Motivo do Princípio").value === "Do Príncipe, corrigido durante a gravação", campoForm("Motivo do Princípio").value);
    conferir("…e o outro formulário também", campoForm("Tipo da relação").value === "Aliado");
    if (document.activeElement) document.activeElement.blur();

    /* Confirmado antes do redesenho da ação (efeitos nas fichas a
       caminho, uma releitura de fundo no meio): o envio vale pela
       identidade do campo, não pelo nó. */
    desenharForms();
    digitar(campoForm("Novo Princípio"), "Proteger o rebanho");
    digitar(campoForm("Tipo da relação"), "Senhor");
    clicar("Adicionar Princípio");
    envio = U.prepararEnvio(mesa);
    U.confirmarEnvio(envio);
    U.manterRascunhos(mesa, desenharForms);
    U.manterRascunhos(mesa, desenharForms, { envio: envio });
    conferir("redesenho de fundo entre a confirmação e o da ação: o enviado sai, o outro formulário fica",
      campoForm("Novo Princípio").value === "" && campoForm("Tipo da relação").value === "Senhor", campoForm("Novo Princípio").value + " / " + campoForm("Tipo da relação").value);
    if (document.activeElement) document.activeElement.blur();

    /* Ação sem formulário: "Tirar" um Princípio (item de lista sem
       campos) não manda o "Novo Princípio" vizinho. */
    var principios = [{ id: "p1", texto: "Nunca caçar em igrejas" }];
    function desenharPrincipios() {
      U.trocar(mesa, [
        el("div.pilha", {}, [
          el("ul", {}, principios.map(function (p) { return el("li.faixa", {}, [el("span", { texto: p.texto }), el("button", { type: "button", texto: "Tirar" })]); })),
          el("div.faixa", {}, [UI.campo({ rotulo: "Novo Princípio", valor: "" }), el("button", { type: "button", texto: "Adicionar" })]),
        ]),
        el("div.pilha", {}, [UI.campo({ rotulo: "Nome da cena", valor: "" }), el("button", { type: "button", texto: "Nova cena" })]),
      ]);
    }
    desenharPrincipios();
    digitar(campoForm("Novo Princípio"), "Proteger o rebanho");
    digitar(campoForm("Nome da cena"), "Elysium");
    clicar("Tirar");
    envio = U.prepararEnvio(mesa);
    conferir("Tirar (item de lista sem campos) não manda campo nenhum", envio.itens.length === 0, envio.itens.length);
    principios = [];
    U.manterRascunhos(mesa, desenharPrincipios, { envio: envio });
    conferir("…e os rascunhos dos dois formulários continuam", campoForm("Novo Princípio").value === "Proteger o rebanho" && campoForm("Nome da cena").value === "Elysium");
    clicar("Adicionar");
    envio = U.prepararEnvio(mesa);
    principios = [{ id: "p2", texto: "Proteger o rebanho" }];
    U.manterRascunhos(mesa, desenharPrincipios, { envio: envio });
    conferir("Adicionar: só o valor confirmado desse formulário sai", campoForm("Novo Princípio").value === "" && campoForm("Nome da cena").value === "Elysium", campoForm("Nome da cena").value);
    if (document.activeElement) document.activeElement.blur();

    /* "Nome" em três formulários, um modelo e uma caixa de marcar no
       "+ Novo PN": tudo fica no formulário certo num redesenho de fora. */
    var visivelDoPN = false;
    function desenharNovoPN() {
      visivelDoPN = false;
      U.trocar(mesa, [
        el("details", { open: true }, [el("summary", { texto: "Coterie" }), UI.campo({ rotulo: "Nome", valor: "Os do Minhocão", aoMudar: function () {} })]),
        el("details", { open: true, dataset: { formulario: "+ Novo PN" } }, [el("summary", { texto: "+ Novo PN" }),
          UI.campo({ rotulo: "Modelo do livro", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "Em branco" }, { valor: "carnical", rotulo: "Carniçal" }] }),
          UI.campo({ rotulo: "Nome", valor: "" }),
          el("label.r-marca", {}, [el("input", { type: "checkbox", onchange: function (ev) { visivelDoPN = ev.currentTarget.checked; } }), el("span", { texto: "Visível aos jogadores" })]),
          el("button", { type: "button", texto: "Adicionar PN" })]),
        el("details", { open: true }, [el("summary", { texto: "+ Novo conflito (2)" }), UI.campo({ rotulo: "Nome", valor: "" }),
          el("label.r-marca", {}, [el("input", { type: "checkbox" }), el("span", { texto: "Visível aos jogadores" })])]),
      ]);
    }
    function doGrupo(inicio, seletor) {
      var d = U.$$("details", mesa).filter(function (x) { return x.querySelector("summary").textContent.indexOf(inicio) === 0; })[0];
      return d ? d.querySelector(seletor) : null;
    }
    desenharNovoPN();
    var modelo = doGrupo("+ Novo PN", "select");
    modelo.focus();
    modelo.value = "carnical";
    modelo.dispatchEvent(new Event("change", { bubbles: true }));
    doGrupo("+ Novo PN", "input[type=checkbox]").click();
    digitar(doGrupo("+ Novo PN", "input[type=text]"), "Dona Cida");
    var diag = U.diagnosticoDeRascunhos(mesa);
    conferir("os três \"Nome\" têm chaves diferentes (formulário na identidade)", diag.campos.filter(function (c) { return /\|INPUTtext\|Nome$/.test(c.chave); }).length === 3 && !diag.campos.some(function (c) { return c.ambiguo; }), JSON.stringify(diag.campos.map(function (c) { return c.chave; })));
    U.manterRascunhos(mesa, function () { desenharNovoPN(); });
    conferir("Novo PN, redesenho de fora: nome, modelo e caixa continuam no formulário certo",
      doGrupo("+ Novo PN", "input[type=text]").value === "Dona Cida" && doGrupo("+ Novo PN", "select").value === "carnical" && doGrupo("+ Novo PN", "input[type=checkbox]").checked && visivelDoPN === true,
      [doGrupo("+ Novo PN", "input[type=text]").value, doGrupo("+ Novo PN", "select").value, doGrupo("+ Novo PN", "input[type=checkbox]").checked, visivelDoPN].join(" "));
    conferir("…nenhum outro \"Nome\" (nem a outra caixa) recebe nada, e o foco continua no nome",
      doGrupo("Coterie", "input").value === "Os do Minhocão" && doGrupo("+ Novo conflito", "input[type=text]").value === "" && !doGrupo("+ Novo conflito", "input[type=checkbox]").checked && document.activeElement === doGrupo("+ Novo PN", "input[type=text]"));
    clicar("Adicionar PN");
    envio = U.prepararEnvio(mesa);
    conferir("Adicionar PN manda nome, modelo e caixa", envio.itens.length === 3, envio.itens.length);
    U.manterRascunhos(mesa, desenharNovoPN, { envio: envio });
    conferir("…e, confirmado, os três saem", doGrupo("+ Novo PN", "input[type=text]").value === "" && doGrupo("+ Novo PN", "select").value === "" && !doGrupo("+ Novo PN", "input[type=checkbox]").checked);
    if (document.activeElement) document.activeElement.blur();

    /* O mesmo campo editado de novo durante a gravação (Época, que grava
       ao sair): a confirmação vira a base, sem conflito nem novo envio. */
    var envioDaEpoca = null, enviosDaEpoca = 0, ocupado = false;
    servidor.epoca = "Noites antigas";
    function desenharEpoca() {
      U.trocar(mesa, [UI.campo({ rotulo: "Época", valor: servidor.epoca, aoMudar: function () {
        U.tentarGravar(mesa);
        if (U.restaurandoRascunhos() || ocupado) return;
        enviosDaEpoca++;
        envioDaEpoca = U.prepararEnvio(mesa);
        ocupado = true;
      } })]);
    }
    desenharEpoca();
    digitar(campoDe("Época"), "Noites novas");
    campoDe("Época").dispatchEvent(new Event("change", { bubbles: true }));
    digitar(campoDe("Época"), "Noites novas de dezembro");
    servidor.epoca = "Noites novas";
    ocupado = false;
    U.manterRascunhos(mesa, desenharEpoca, { envio: envioDaEpoca });
    conferir("edição do mesmo campo durante a gravação: continua sobre o valor confirmado, sem conflito",
      campoDe("Época").value === "Noites novas de dezembro" && !botao(mesa, "Recuperar o que você digitou") && document.activeElement === campoDe("Época"), campoDe("Época").value);
    conferir("…a confirmação não manda de novo", enviosDaEpoca === 1, enviosDaEpoca);
    campoDe("Época").blur();
    campoDe("Época").dispatchEvent(new FocusEvent("blur"));
    conferir("…e sair do campo grava a edição, como antes", enviosDaEpoca === 2, enviosDaEpoca);
    /* A mesma coisa com a pessoa já fora do campo: o "change" dela caiu na
       gravação em curso (recusado); depois da confirmação, a edição fica
       pendente no campo e nada sai sozinho. */
    servidor.epoca = "Noites novas de dezembro";
    ocupado = false; enviosDaEpoca = 0;
    desenharEpoca();
    digitar(campoDe("Época"), "Inverno");
    campoDe("Época").dispatchEvent(new Event("change", { bubbles: true }));
    digitar(campoDe("Época"), "Inverno de 1888");
    campoDe("Época").dispatchEvent(new Event("change", { bubbles: true }));
    campoDe("Época").blur();
    servidor.epoca = "Inverno";
    ocupado = false;
    U.manterRascunhos(mesa, desenharEpoca, { envio: envioDaEpoca });
    conferir("fora do campo: a edição pendente continua, sem conflito e sem novo envio",
      campoDe("Época").value === "Inverno de 1888" && !botao(mesa, "Recuperar o que você digitou") && enviosDaEpoca === 1, campoDe("Época").value + " · " + enviosDaEpoca);

    /* Conflito de verdade: vale o servidor, e a recuperação sobrevive a
       outros redesenhos até ser usada. */
    var gravouEpoca = 0;
    function desenharConflito() {
      U.trocar(mesa, [UI.campo({ rotulo: "Época", valor: servidor.epoca, aoMudar: function () { if (!U.restaurandoRascunhos()) gravouEpoca++; } })]);
    }
    servidor.epoca = "Noites antigas";
    desenharConflito();
    digitar(campoDe("Época"), "Minha época");
    servidor.epoca = "Época de outra janela";
    U.manterRascunhos(mesa, desenharConflito);
    conferir("conflito no mesmo campo: o servidor vale e há como recuperar", campoDe("Época").value === "Época de outra janela" && !!botao(mesa, "Recuperar o que você digitou"));
    if (document.activeElement) document.activeElement.blur();
    U.manterRascunhos(mesa, desenharConflito);
    U.manterRascunhos(mesa, desenharConflito);
    conferir("…outros redesenhos antes de recuperar: o valor do servidor e a recuperação continuam",
      campoDe("Época").value === "Época de outra janela" && U.$$(".rascunho-recuperar", mesa).length === 1);
    gravouEpoca = 0;
    botao(mesa, "Recuperar o que você digitou").click();
    conferir("recuperar devolve o texto ao campo, sem gravar", campoDe("Época").value === "Minha época" && !botao(mesa, "Recuperar o que você digitou") && gravouEpoca === 0, gravouEpoca);
    U.manterRascunhos(mesa, desenharConflito);
    conferir("…e o texto recuperado continua num redesenho seguinte", campoDe("Época").value === "Minha época" && !botao(mesa, "Recuperar o que você digitou"));
    if (document.activeElement) document.activeElement.blur();

    /* Pedido 32. Dois botões no mesmo formulário: "ASSUSTAR" declara que
       leva só os alvos (data-envia); o resto do rascunho de "Pedir o
       teste" continua. */
    function desenharTestes() {
      U.trocar(mesa, [el("div.pilha", { dataset: { formulario: "pedir-teste" } }, [
        UI.campo({ rotulo: "Tipo do teste", tipo: "selecao", valor: "comum", opcoes: [{ valor: "comum", rotulo: "Comum" }, { valor: "susto", rotulo: "Susto" }] }),
        UI.campo({ rotulo: "O quê (opcional)", valor: "" }),
        el("fieldset.alvos", {}, ["Iva", "Rui"].map(function (n) { return el("label.r-marca", {}, [el("input", { type: "checkbox", checked: true }), el("span", { texto: n })]); })),
        el("div.faixa", {}, [el("button", { type: "button", texto: "Pedir o teste" }), el("button", { type: "button", texto: "ASSUSTAR", dataset: { envia: ".alvos" } })]),
      ])]);
    }
    function caixaDe(nome) { return U.$$("label.r-marca", mesa).filter(function (l) { return l.textContent === nome; })[0].querySelector("input"); }
    function seletorDe(rotulo) { return U.$$("select", mesa).filter(function (s) { return s.labels[0] && s.labels[0].textContent === rotulo; })[0]; }
    function escolherOpcao(s, v) { s.focus(); s.value = v; s.dispatchEvent(new Event("input", { bubbles: true })); s.dispatchEvent(new Event("change", { bubbles: true })); }
    desenharTestes();
    escolherOpcao(seletorDe("Tipo do teste"), "susto");
    digitar(campoForm("O quê (opcional)"), "Ouvir o porão");
    caixaDe("Rui").click();
    clicar("ASSUSTAR");
    envio = U.prepararEnvio(mesa);
    conferir("ASSUSTAR manda só os alvos (data-envia)", envio.itens.length === 2 && envio.itens.every(function (i) { return /checkbox/.test(i.chave); }), JSON.stringify(envio.itens.map(function (i) { return i.chave; })));
    U.manterRascunhos(mesa, desenharTestes, { envio: envio });
    conferir("…confirmado: \"O quê\" e o tipo continuam; os alvos enviados saem", campoForm("O quê (opcional)").value === "Ouvir o porão" && seletorDe("Tipo do teste").value === "susto" && caixaDe("Rui").checked,
      campoForm("O quê (opcional)").value + " · " + seletorDe("Tipo do teste").value + " · " + caixaDe("Rui").checked);
    clicar("Pedir o teste");
    envio = U.prepararEnvio(mesa);
    conferir("Pedir o teste manda o formulário inteiro (tipo, o quê, os dois alvos)", envio.itens.length === 4, envio.itens.length);
    U.manterRascunhos(mesa, desenharTestes, { envio: envio });
    conferir("…e, confirmado, tudo sai", campoForm("O quê (opcional)").value === "" && seletorDe("Tipo do teste").value === "comum");
    if (document.activeElement) document.activeElement.blur();

    /* Campo que grava ao sair, na primeira vez, com outra ação em curso:
       a tentativa recusada já ensina que ele grava sozinho; a confirmação
       da outra ação e um botão do mesmo grupo não o levam. */
    var raizNova = el("div");
    mesa.parentNode.appendChild(raizNova);
    var emCurso = false, gravouResumo = 0;
    function desenharResumo() {
      U.trocar(raizNova, [el("div.pilha", {}, [
        UI.campo({ rotulo: "Resumo da sessão", valor: servidor.resumo || "", aoMudar: function () {
          U.tentarGravar(raizNova);
          if (emCurso || U.restaurandoRascunhos()) return;
          gravouResumo++;
        } }),
        UI.campo({ rotulo: "Título", valor: "" }),
        el("button", { type: "button", texto: "Salvar título" }),
      ])]);
    }
    function campoNovo(rotulo) { return U.$$("input", raizNova).filter(function (i) { return i.labels[0].textContent === rotulo; })[0]; }
    servidor.resumo = "";
    desenharResumo();
    var outra = U.prepararEnvio(raizNova);
    emCurso = true;
    digitar(campoNovo("Resumo da sessão"), "Fugimos pelo esgoto");
    campoNovo("Resumo da sessão").dispatchEvent(new Event("change", { bubbles: true }));
    campoNovo("Resumo da sessão").blur();
    emCurso = false;
    U.manterRascunhos(raizNova, desenharResumo, { envio: outra });
    conferir("1ª edição de campo que grava ao sair, recusada por outra ação: a confirmação dela preserva o texto",
      campoNovo("Resumo da sessão").value === "Fugimos pelo esgoto" && gravouResumo === 0, campoNovo("Resumo da sessão").value);
    digitar(campoNovo("Título"), "Sessão 4");
    var b = botao(raizNova, "Salvar título"); b.focus(); b.click();
    var doTitulo = U.prepararEnvio(raizNova);
    conferir("…um botão do mesmo grupo não o leva (já se sabe que grava sozinho)", doTitulo.itens.length === 1 && /Título$/.test(doTitulo.itens[0].chave), JSON.stringify(doTitulo.itens.map(function (i) { return i.chave; })));
    U.manterRascunhos(raizNova, desenharResumo, { envio: doTitulo });
    conferir("…e, confirmado, o resumo continua", campoNovo("Resumo da sessão").value === "Fugimos pelo esgoto" && campoNovo("Título").value === "");
    campoNovo("Resumo da sessão").focus();
    campoNovo("Resumo da sessão").dispatchEvent(new FocusEvent("blur"));
    conferir("…e grava pelo fluxo de sempre ao sair do campo", gravouResumo === 1, gravouResumo);
    raizNova.remove();

    /* A salvo, B enviado, A escrito de novo no trânsito: voltar ao valor
       de antes também é edição. */
    servidor.epoca = "Noites antigas";
    ocupado = false; enviosDaEpoca = 0;
    desenharEpoca();
    digitar(campoDe("Época"), "Noites novas");
    campoDe("Época").dispatchEvent(new Event("change", { bubbles: true }));
    digitar(campoDe("Época"), "Noites antigas");
    servidor.epoca = "Noites novas";
    ocupado = false;
    U.manterRascunhos(mesa, desenharEpoca, { envio: envioDaEpoca });
    conferir("voltar ao valor de antes durante a gravação: B salvo, A pendente, sem conflito nem novo envio",
      campoDe("Época").value === "Noites antigas" && !U.$$(".rascunho-recuperar", mesa).length && enviosDaEpoca === 1, campoDe("Época").value + " · " + enviosDaEpoca);
    if (document.activeElement) document.activeElement.blur();

    /* B confirmado, C escrito depois do envio, e uma revisão mais nova
       (D, de outra janela) redesenha antes do redesenho final da ação. */
    servidor.epoca = "A";
    ocupado = false; enviosDaEpoca = 0;
    desenharEpoca();
    digitar(campoDe("Época"), "B");
    campoDe("Época").dispatchEvent(new Event("change", { bubbles: true }));
    digitar(campoDe("Época"), "C");
    U.confirmarEnvio(envioDaEpoca);
    servidor.epoca = "D";
    U.manterRascunhos(mesa, desenharEpoca);
    conferir("B confirmado, C digitado, revisão nova com D: vale D e há como recuperar C",
      campoDe("Época").value === "D" && U.$$(".rascunho-recuperar", mesa).length === 1, campoDe("Época").value);
    ocupado = false;
    U.manterRascunhos(mesa, desenharEpoca, { envio: envioDaEpoca });
    conferir("…o redesenho final da operação não apaga a recuperação", campoDe("Época").value === "D" && U.$$(".rascunho-recuperar", mesa).length === 1);
    U.$$(".rascunho-recuperar", mesa)[0].click();
    conferir("…recuperar devolve C, sem gravar", campoDe("Época").value === "C" && enviosDaEpoca === 1, campoDe("Época").value + " · " + enviosDaEpoca);
    if (document.activeElement) document.activeElement.blur();

    /* Recuperar um texto apagado, uma seleção e caixas de marcar. */
    servidor.epoca = "Texto antigo";
    desenharConflito();
    digitar(campoDe("Época"), "");
    servidor.epoca = "Outra janela";
    U.manterRascunhos(mesa, desenharConflito);
    gravouEpoca = 0;
    var rec = U.$$(".rascunho-recuperar", mesa)[0];
    conferir("texto apagado em conflito: há como recuperar o campo vazio", campoDe("Época").value === "Outra janela" && rec && rec.textContent === "Recuperar o campo vazio");
    rec.click();
    conferir("…recuperar devolve o campo vazio, sem enviar", campoDe("Época").value === "" && gravouEpoca === 0, gravouEpoca);
    if (document.activeElement) document.activeElement.blur();

    var srv = { clima: "sol", opcoes: ["sol", "chuva", "neve"], alerta: false, aberto: true }, gravouClima = 0;
    function desenharEscolhas() {
      U.trocar(mesa, [el("div.pilha", {}, [
        UI.campo({ rotulo: "Clima", tipo: "selecao", valor: srv.clima, opcoes: srv.opcoes.map(function (v) { return { valor: v, rotulo: v }; }), aoMudar: function () { if (!U.restaurandoRascunhos()) gravouClima++; } }),
        el("label.r-marca", {}, [el("input", { type: "checkbox", checked: srv.alerta }), el("span", { texto: "Alerta" })]),
        el("label.r-marca", {}, [el("input", { type: "checkbox", checked: srv.aberto }), el("span", { texto: "Aberto" })]),
      ])]);
    }
    desenharEscolhas();
    escolherOpcao(seletorDe("Clima"), "chuva");
    caixaDe("Alerta").click();
    caixaDe("Aberto").click();
    U.manterRascunhos(mesa, desenharEscolhas);
    conferir("redesenho: caixa marcada e caixa desmarcada continuam como a pessoa deixou", caixaDe("Alerta").checked && !caixaDe("Aberto").checked && seletorDe("Clima").value === "chuva");
    if (document.activeElement) document.activeElement.blur();
    srv.clima = "neve";
    gravouClima = 0;
    U.manterRascunhos(mesa, desenharEscolhas);
    rec = U.$$(".rascunho-recuperar", mesa)[0];
    conferir("seleção em conflito (a opção ainda existe): vale o servidor e há como recuperar", seletorDe("Clima").value === "neve" && rec && rec.textContent === "Recuperar a sua escolha");
    U.manterRascunhos(mesa, desenharEscolhas);
    rec = U.$$(".rascunho-recuperar", mesa)[0];
    rec.click();
    conferir("…recuperar devolve a escolha, sem gravar", seletorDe("Clima").value === "chuva" && gravouClima === 0, seletorDe("Clima").value + " · " + gravouClima);
    if (document.activeElement) document.activeElement.blur();
    srv.clima = "sol";
    desenharEscolhas();
    escolherOpcao(seletorDe("Clima"), "chuva");
    srv.clima = "neve"; srv.opcoes = ["sol", "neve"];
    U.manterRascunhos(mesa, desenharEscolhas);
    conferir("…a opção escolhida sumiu: sem recuperação", seletorDe("Clima").value === "neve" && !U.$$(".rascunho-recuperar", mesa).length);
    if (document.activeElement) document.activeElement.blur();
    srv.clima = "sol"; srv.opcoes = ["sol", "chuva", "neve"];
    desenharEscolhas();
    escolherOpcao(seletorDe("Clima"), "chuva");
    srv.clima = "chuva";
    U.manterRascunhos(mesa, desenharEscolhas);
    conferir("…a escolha local e a do servidor coincidem: sem aviso de conflito", seletorDe("Clima").value === "chuva" && !U.$$(".rascunho-recuperar", mesa).length);
    if (document.activeElement) document.activeElement.blur();
    srv.alerta = false;
    desenharEscolhas();
    caixaDe("Alerta").click();
    srv.alerta = true;
    U.manterRascunhos(mesa, desenharEscolhas);
    conferir("…caixa: local e servidor iguais, sem aviso", caixaDe("Alerta").checked && !U.$$(".rascunho-recuperar", mesa).length);
    if (document.activeElement) document.activeElement.blur();

    /* Pedido 33. Campo persistido (grava sozinho): A na 8, B enviado, C
       escrito no trânsito, B confirmado na 9 e, antes do primeiro
       redesenho, a 10 em que outra janela restaurou A → conflito. */
    servidor.epoca = "A";
    ocupado = false; enviosDaEpoca = 0;
    desenharEpoca();
    digitar(campoDe("Época"), "B");
    campoDe("Época").dispatchEvent(new Event("change", { bubbles: true }));
    digitar(campoDe("Época"), "C");
    U.confirmarEnvio(envioDaEpoca);
    servidor.epoca = "A";
    U.manterRascunhos(mesa, desenharEpoca);
    conferir("persistido: a 10 restaura A antes do redesenho → vale A e há como recuperar C",
      campoDe("Época").value === "A" && U.$$(".rascunho-recuperar", mesa).length === 1, campoDe("Época").value + " · " + U.$$(".rascunho-recuperar", mesa).length);
    ocupado = false;
    U.manterRascunhos(mesa, desenharEpoca, { envio: envioDaEpoca });
    conferir("…o redesenho final da operação mantém A e a recuperação", campoDe("Época").value === "A" && U.$$(".rascunho-recuperar", mesa).length === 1);
    campoDe("Época").focus();
    campoDe("Época").blur();
    campoDe("Época").dispatchEvent(new FocusEvent("blur"));
    conferir("…sair do campo sem recuperar preserva A, sem envio", campoDe("Época").value === "A" && enviosDaEpoca === 1, enviosDaEpoca);
    U.$$(".rascunho-recuperar", mesa)[0].click();
    conferir("…recuperar devolve C, sem enviar", campoDe("Época").value === "C" && enviosDaEpoca === 1, campoDe("Época").value + " · " + enviosDaEpoca);
    if (document.activeElement) document.activeElement.blur();

    /* O mesmo com o campo persistido enviado por botão (data-persistido:
       notas com "Salvar notas"). */
    servidor.notas = "A";
    function desenharNotas() {
      U.trocar(mesa, [el("div.pilha", { dataset: { persistido: "notas" } }, [UI.campo({ rotulo: "Só o mestre vê", valor: servidor.notas }), el("button", { type: "button", texto: "Salvar notas" })])]);
    }
    desenharNotas();
    digitar(campoForm("Só o mestre vê"), "B");
    clicar("Salvar notas");
    envio = U.prepararEnvio(mesa);
    digitar(campoForm("Só o mestre vê"), "C");
    U.confirmarEnvio(envio);
    servidor.notas = "A";
    U.manterRascunhos(mesa, desenharNotas);
    conferir("persistido com botão: outra janela volta a A → conflito, recuperar C",
      campoForm("Só o mestre vê").value === "A" && U.$$(".rascunho-recuperar", mesa).length === 1);
    if (document.activeElement) document.activeElement.blur();
    /* …e, sem outra janela, o desenho da 9 (B) mantém C, sem conflito. */
    servidor.notas = "A";
    desenharNotas();
    digitar(campoForm("Só o mestre vê"), "B");
    clicar("Salvar notas");
    envio = U.prepararEnvio(mesa);
    digitar(campoForm("Só o mestre vê"), "C");
    servidor.notas = "B";
    U.manterRascunhos(mesa, desenharNotas, { envio: envio });
    conferir("…confirmado e desenhado com B: C continua, sem conflito", campoForm("Só o mestre vê").value === "C" && !U.$$(".rascunho-recuperar", mesa).length);
    if (document.activeElement) document.activeElement.blur();

    /* Formulário de criação: o zerar depois de mandar não é conflito, nem
       num redesenho de fundo antes do da ação. */
    principios = [];
    desenharPrincipios();
    digitar(campoForm("Novo Princípio"), "Proteger o rebanho");
    clicar("Adicionar");
    envio = U.prepararEnvio(mesa);
    digitar(campoForm("Novo Princípio"), "Não matar no domínio");
    U.confirmarEnvio(envio);
    principios = [{ id: "p3", texto: "Proteger o rebanho" }];
    U.manterRascunhos(mesa, desenharPrincipios);
    U.manterRascunhos(mesa, desenharPrincipios, { envio: envio });
    conferir("criação: o formulário zera e o texto novo continua como rascunho, sem conflito",
      campoForm("Novo Princípio").value === "Não matar no domínio" && !U.$$(".rascunho-recuperar", mesa).length, campoForm("Novo Princípio").value);
    if (document.activeElement) document.activeElement.blur();

    /* Pedido 34. A leitura da 10 (D) chega com a confirmação da 9 (B) a
       caminho: a confirmação só encerra a recuperação do que ela confirmou. */
    function cicloAtrasado(depois) {
      servidor.epoca = "A";
      ocupado = false; enviosDaEpoca = 0;
      desenharEpoca();
      digitar(campoDe("Época"), "B");
      campoDe("Época").dispatchEvent(new Event("change", { bubbles: true }));
      if (depois !== null) digitar(campoDe("Época"), depois);
      servidor.epoca = "D";
      U.manterRascunhos(mesa, desenharEpoca);
      var antes = { valor: campoDe("Época").value, rec: U.$$(".rascunho-recuperar", mesa).map(function (b) { return b.textContent; }) };
      U.confirmarEnvio(envioDaEpoca);
      ocupado = false;
      U.manterRascunhos(mesa, desenharEpoca, { envio: envioDaEpoca });
      return { antes: antes, valor: campoDe("Época").value, rec: U.$$(".rascunho-recuperar", mesa).map(function (b) { return b.textContent; }) };
    }
    var ciclo = cicloAtrasado("C");
    conferir("leitura da 10 antes da confirmação da 9: D, com recuperar C", ciclo.antes.valor === "D" && ciclo.antes.rec.length === 1, JSON.stringify(ciclo.antes));
    conferir("…a confirmação da 9 chega: D e a recuperação de C continuam", ciclo.valor === "D" && ciclo.rec.length === 1, JSON.stringify(ciclo));
    U.$$(".rascunho-recuperar", mesa)[0].click();
    conferir("…recuperar devolve C, sem enviar", campoDe("Época").value === "C" && enviosDaEpoca === 1, campoDe("Época").value + " · " + enviosDaEpoca);
    if (document.activeElement) document.activeElement.blur();
    ciclo = cicloAtrasado(null);
    conferir("sem C: a leitura da 10 oferece recuperar B; confirmado B, a opção some e fica D",
      ciclo.antes.rec.length === 1 && ciclo.valor === "D" && ciclo.rec.length === 0, JSON.stringify(ciclo));
    if (document.activeElement) document.activeElement.blur();
    ciclo = cicloAtrasado("");
    conferir("edição posterior vazia: a recuperação do campo vazio sobrevive à confirmação de B",
      ciclo.valor === "D" && ciclo.rec.length === 1 && ciclo.rec[0] === "Recuperar o campo vazio", JSON.stringify(ciclo));
    if (document.activeElement) document.activeElement.blur();

    /* A recuperação acaba com o registro, com o acesso e com o contexto. */
    pns = [{ id: "a", nome: "Bia" }, { id: "b", nome: "Caio" }];
    desenharPNs();
    digitar(notasDe("Bia"), "Notas minhas");
    U.manterRascunhos(mesa, function () { desenharPNs(); notasDe("Bia").value = "Notas de outra janela"; });
    conferir("conflito nas notas de um PN: há como recuperar", !!botao(mesa, "Recuperar o que você digitou"));
    pns.reverse();
    U.manterRascunhos(mesa, function () { desenharPNs(); notasDe("Bia").value = "Notas de outra janela"; });
    conferir("…reordenado, a recuperação segue o PN", botao(mesa, "Recuperar o que você digitou") && botao(mesa, "Recuperar o que você digitou").previousElementSibling === notasDe("Bia"));
    pns = [{ id: "b", nome: "Caio" }, { id: "c", nome: "Dora" }];
    U.manterRascunhos(mesa, desenharPNs);
    conferir("…o PN saiu (outro entrou no lugar): a recuperação some e ninguém a recebe", !botao(mesa, "Recuperar o que você digitou") && U.diagnosticoDeRascunhos(mesa).recuperaveis.length === 0);
    if (document.activeElement) document.activeElement.blur();
    mesa.setAttribute("data-rascunho-escopo", "c1:cronica:mestre");
    pns = [{ id: "a", nome: "Bia" }];
    desenharPNs();
    digitar(notasDe("Bia"), "Do mestre");
    U.manterRascunhos(mesa, function () { desenharPNs(); notasDe("Bia").value = "Mudou no servidor"; });
    U.manterRascunhos(mesa, function () { mesa.setAttribute("data-rascunho-escopo", "c1:cronica:jogador"); desenharPNs(); });
    conferir("…o papel mudou (escopo): a recuperação some", !botao(mesa, "Recuperar o que você digitou") && U.diagnosticoDeRascunhos(mesa).recuperaveis.length === 0);
    mesa.setAttribute("data-rascunho-escopo", "c1:cronica:mestre");
    digitar(notasDe("Bia"), "De novo");
    U.manterRascunhos(mesa, function () { desenharPNs(); notasDe("Bia").value = "Outra vez no servidor"; });
    U.manterRascunhos(mesa, function () { desenharPNs(); notasDe("Bia").disabled = true; });
    conferir("…o campo ficou só leitura (perdeu o acesso): a recuperação some", !botao(mesa, "Recuperar o que você digitou"));
    mesa.removeAttribute("data-rascunho-escopo");
    if (document.activeElement) document.activeElement.blur();

    /* Leituras em ordem. */
    var L = U.ordemDeLeituras();
    var velha = L.pedir();
    L.gravou(13);
    conferir("a leitura da 12, pedida antes da gravação da 13, não volta a tela", L.aceitar(velha, 12) === false && L.revisao() === 13);
    conferir("a atualização legítima da 14 entra", L.aceitar(L.pedir(), 14) === true && L.revisao() === 14);
    var S = U.ordemDeLeituras();
    var antiga = S.pedir();
    var nova = S.pedir();
    conferir("sem revisão: a mais nova aceita vale", S.aceitar(nova) === true && S.aceitar(antiga) === false);
    var depois = S.pedir();
    S.gravou();
    conferir("sem revisão: a pedida antes da gravação confirmada sai", S.aceitar(depois) === false && S.aceitar(S.pedir()) === true);
    /* Confirmação atrasada: a 10 já aceita fica; sem revisão, vale. */
    var C9 = U.ordemDeLeituras();
    C9.aceitar(C9.pedir(), 8);
    C9.aceitar(C9.pedir(), 10);
    conferir("confirmação da 9 depois da leitura da 10: confirma, mas o estado e a revisão continuam os da 10", C9.gravou(9) === false && C9.revisao() === 10);
    conferir("…a confirmação da 11 (mais nova) vale", C9.gravou(11) === true && C9.revisao() === 11);
    conferir("…sem revisão comparável, vale", U.ordemDeLeituras().gravou() === true && U.ordemDeLeituras().gravou(5) === true);
    var noCaminho = L.pedir();
    L.trocar();
    conferir("troca de contexto: a leitura a caminho não vale", L.aceitar(noCaminho, 99) === false && L.aceitar(L.pedir(), 3) === true);

    U.trocar(palco, []);
    placar.textContent = certas + " certa(s), " + erradas + " falha(s).";
  }

  document.getElementById("executar").addEventListener("click", executar);
  executar();
})();
