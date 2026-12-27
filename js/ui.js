/* =====================================================================
   R.A.M.A. — interface
   ---------------------------------------------------------------------
   Avisos, janelas, confirmações, menus e o indicador de estado. Tudo o
   que uma tela precisa mostrar sem inventar desenho próprio.

   Nada aqui usa alert, confirm ou prompt. Não é preciosismo: as caixas
   do navegador travam a página inteira, não seguem a identidade do
   sistema, não dão para navegar direito pelo teclado e não permitem
   nomear o botão perigoso de forma diferente do botão seguro. Numa
   confirmação de exclusão isso é a diferença entre ler e clicar no
   automático.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el, $ = U.$;

  /* =================================================================
     AVISOS PASSAGEIROS
     ================================================================= */

  var caixaDeAvisos = null, botaoDosAvisos = null, folgaDosAvisos = null, vigiaDosAvisos = null;
  var abertos = [];            /* os avisos que valem, do mais antigo ao mais novo */
  var todosAVista = false;     /* a pessoa pediu para ver os que não cabiam */
  var janelaDosAvisos = {};    /* o que se fez pela janela aberta: { fundo, cede, reserva } */

  function areaDeAvisos() {
    if (caixaDeAvisos && document.body.contains(caixaDeAvisos)) return caixaDeAvisos;
    botaoDosAvisos = el("button.r-botao.r-botao--mini.r-avisos__mais", { type: "button", hidden: true, "aria-expanded": "false", onclick: mostrarAvisos });
    caixaDeAvisos = el("div.r-avisos", { role: "status", "aria-live": "polite", "aria-atomic": "false" }, [botaoDosAvisos]);
    document.body.appendChild(caixaDeAvisos);
    return caixaDeAvisos;
  }

  /* Os avisos dividem a tela com a página. Os que esperam uma decisão ficam
     junto da borda, parados; os passageiros entram do outro lado deles. À
     vista, fica o que cabe em metade da altura (um pouco mais onde a coluna
     deles é só uma parte da largura); o resto espera atrás de “Mais 2 avisos”. RECOLHER só tira da vista: o aviso continua
     valendo, com o botão dele e o que o faz deixar de valer. FECHAR (×) é que
     o dispensa.

     Nada fica embaixo de um aviso sem saída:
       um menu aberto      os avisos em cima dele somem até ele fechar;
       uma janela aberta   os que já estavam ali se recolhem, e a janela
                           encolhe para caber ao lado dos outros;
       o fim da página     ganha a altura dos que não somem sozinhos. */
  function mostrarAvisos() {
    var topo = janelaAberta(), primeiro = abertos.filter(function (a) { return a.no.hidden; })[0];
    abertos.forEach(function (a) { a.recolhido = false; a.janela = topo && topo.fundo; });
    todosAVista = true;
    arrumarAvisos();
    var foco = primeiro && primeiro.no.querySelector(".r-icone");
    if (foco) foco.focus();
  }
  function recolherAvisos() {
    abertos.forEach(function (a) { if (a.fixo) a.recolhido = true; });
    todosAVista = false;
    arrumarAvisos();
    botaoDosAvisos.focus();
  }

  /* Dos que podem aparecer, os que cabem. Sempre: o último que pede uma
     decisão e o último passageiro, que responde ao que se acabou de fazer. */
  function osQueCabem(lista) {
    var fixos = lista.filter(function (a) { return a.fixo; }).reverse(), outros = lista.filter(function (a) { return !a.fixo; }).reverse();
    var ordem = fixos.slice(0, 1).concat(outros.slice(0, 1), fixos.slice(1), outros.slice(1)), garantidos = Math.min(1, fixos.length) + Math.min(1, outros.length);
    var sobra = global.innerHeight * (global.innerWidth < 900 ? 0.5 : 0.6);
    /* Acima do painel do tutorial, no celular, há menos do que isso. */
    if (!avisosNoAlto()) sobra = Math.min(sobra, (parseFloat(global.getComputedStyle(caixaDeAvisos).maxHeight) || sobra));
    return ordem.filter(function (a, i) {
      sobra -= a.no.offsetHeight + 8;
      return i < garantidos || !(sobra < 0);
    });
  }
  /* A folha de estilo diz quando eles ficam em cima (Hora de Aventura, no celular). */
  function avisosNoAlto() { return !!String(global.getComputedStyle(caixaDeAvisos).getPropertyValue("--avisos-no-alto")).trim(); }
  function porAVista(cedem) {
    var lista = abertos.filter(function (a) { return !a.recolhido && !(cedem && a.fixo && a.janela !== janelaDosAvisos.fundo); });
    lista.forEach(function (a) { a.no.hidden = false; });
    var cabem = osQueCabem(lista);
    if (cabem.length === lista.length) todosAVista = false;
    if (todosAVista) cabem = lista;
    var fora = abertos.filter(function (a) { var sai = cabem.indexOf(a) < 0; a.no.hidden = sai; return sai; });
    botaoDosAvisos.hidden = !fora.length;
    if (!fora.length) return;
    var texto = (cabem.length ? "Mais " : "") + fora.length + (fora.length > 1 ? " avisos" : " aviso");
    if (botaoDosAvisos.textContent !== texto) botaoDosAvisos.textContent = texto;
    botaoDosAvisos.setAttribute("aria-label", texto + (fora.length > 1 ? " fora da vista. Mostrar todos" : " fora da vista. Mostrar"));
    botaoDosAvisos.classList.toggle("r-avisos__mais--erro", fora.some(function (a) { return a.tipo === "erro"; }));
  }
  function avisosEmCimaDe(no) {
    var r = no && no.getBoundingClientRect();
    return !!r && Array.prototype.some.call(caixaDeAvisos.children, function (f) {
      if (f.hidden) return false;
      var a = f.getBoundingClientRect();
      return Math.min(a.right, r.right) > Math.max(a.left, r.left) && Math.min(a.bottom, r.bottom) > Math.max(a.top, r.top);
    });
  }

  function arrumarAvisos() {
    if (!caixaDeAvisos) return;
    var raiz = document.documentElement, topo = janelaAberta(), fundo = topo ? topo.fundo : null, j = janelaDosAvisos;
    if (j.fundo !== fundo) {
      /* Uma janela em cima da outra herda o lugar já aberto. */
      var herda = !!(fundo && j.fundo && j.reserva);
      j = janelaDosAvisos = { fundo: fundo, cede: herda, reserva: herda };
      if (!herda) raiz.removeAttribute("data-avisos-janela");
    }
    porAVista(j.cede);
    if (fundo) {
      var janela = fundo.querySelector(".r-modal");
      if (!j.cede && !j.reserva && avisosEmCimaDe(janela)) { j.cede = true; porAVista(true); }
      if (!j.reserva && avisosEmCimaDe(janela)) j.reserva = true;
    }
    var caixa = caixaDeAvisos.getBoundingClientRect(), altura = caixa.height ? Math.ceil(caixa.height) + 8 : 0;
    var noAlto = altura > 0 && avisosNoAlto();
    caixaDeAvisos.classList.toggle("r-avisos--rola", altura > 0 && caixaDeAvisos.scrollHeight > caixaDeAvisos.clientHeight + 1 && caixaDeAvisos.clientHeight >= (parseFloat(global.getComputedStyle(caixaDeAvisos).maxHeight) || 0) - 2);
    raiz.style.setProperty("--avisos-altura", altura + "px");
    if (j.reserva && altura) raiz.setAttribute("data-avisos-janela", noAlto ? "alto" : "pe");
    else raiz.removeAttribute("data-avisos-janela");

    var sobMenu = !!altura && U.$$(".r-menu__lista").some(function (m) { return !m.hidden && avisosEmCimaDe(m); });
    caixaDeAvisos.classList.toggle("r-avisos--sob-menu", sobMenu);
    if (!sobMenu) abertos.forEach(function (a) { if (!a.no.hidden && !a.visto) { a.visto = true; a.aoVer(); } });

    darFolga(!noAlto && abertos.some(function (a) { return a.fixo; }) ? altura : 0);
    vigiarAvisos();
  }

  /* Um espaço no fim da página, para rolar até o que os avisos cobrem. Ele só
     sai quando ninguém está olhando para ele: tirá-lo antes desceria a página
     debaixo do dedo. */
  function darFolga(quer) {
    if (!folgaDosAvisos) {
      if (!quer) return;
      folgaDosAvisos = document.body.appendChild(el("div.r-avisos-folga", { "aria-hidden": "true" }));
    }
    var tem = folgaDosAvisos.offsetHeight || 0, y = global.scrollY || 0;
    var emUso = y > 0 ? y + global.innerHeight - (document.documentElement.scrollHeight - tem) : 0;
    folgaDosAvisos.style.height = Math.max(quer, Math.min(tem, Math.ceil(emUso)) || 0) + "px";
  }

  /* Menus, janelas e o tamanho da tela mudam sem passar por aqui. Só há quem
     olhe enquanto houver aviso, ou folga a recolher. */
  var arrumacaoMarcada = false;
  function marcarArrumacao() {
    if (arrumacaoMarcada) return;
    arrumacaoMarcada = true;
    requestAnimationFrame(function () { arrumacaoMarcada = false; arrumarAvisos(); });
  }
  function vigiarAvisos() {
    var precisa = caixaDeAvisos.children.length > 1 || !!(folgaDosAvisos && folgaDosAvisos.offsetHeight);
    if (!global.MutationObserver) return;
    if (precisa && !vigiaDosAvisos) {
      vigiaDosAvisos = new global.MutationObserver(marcarArrumacao);
      vigiaDosAvisos.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
      document.addEventListener("scroll", marcarArrumacao, { capture: true, passive: true });
      global.addEventListener("resize", marcarArrumacao);
    } else if (!precisa && vigiaDosAvisos) {
      vigiaDosAvisos.disconnect();
      vigiaDosAvisos = null;
      document.removeEventListener("scroll", marcarArrumacao, { capture: true });
      global.removeEventListener("resize", marcarArrumacao);
    }
    /* O que se acabou de mudar aqui não pede outra arrumação. */
    if (vigiaDosAvisos) vigiaDosAvisos.takeRecords();
  }

  /* aviso(texto, { tipo, duracao, fixo, aoDispensar, acao: { rotulo, aoClicar } })
     `aoDispensar`: a pessoa fechou no ×, sem usar o botão. Devolve a função
     que fecha. Um aviso fechado não faz mais nada, nem nos instantes em que
     ainda está saindo da tela. */
  function aviso(texto, opcoes) {
    var o = opcoes || {};
    var tipo = o.tipo || "info";

    var x = el("button.r-icone", {
      type: "button",
      "aria-label": "Fechar aviso",
      onclick: function () { if (fechado) return; fechar(); if (o.aoDispensar) o.aoDispensar(); },
    }, [simbolo("x")]);
    var recolher = o.fixo ? el("button.r-icone.r-aviso__recolher", {
      type: "button", "aria-label": "Recolher aviso", title: "Recolher (o aviso continua esperando)", onclick: recolherAvisos,
    }, [simbolo("abaixo")]) : null;
    var node = el("div.r-aviso", { class: (tipo !== "info" ? "r-aviso--" + tipo : "") + (o.acao ? " r-aviso--acao" : "") + (o.fixo ? " r-aviso--fixo" : "") }, [
      el("div.r-aviso__texto", { texto: texto }),
      o.acao ? el("div.r-aviso__acoes", {}, [
        el("button.r-botao.r-botao--mini", {
          type: "button",
          texto: o.acao.rotulo,
          onclick: function () { if (fechado) return; fechar(); if (o.acao.aoClicar) o.acao.aoClicar(); },
        }),
        recolher, x,
      ]) : recolher ? el("div.r-aviso__acoes", {}, [recolher, x]) : x,
    ]);

    /* Aviso com botão fica mais tempo: quem precisa decidir precisa
       conseguir ler antes de o aviso sumir. O que ainda não apareceu (não
       coube, ou havia um menu em cima) espera a vez: o tempo é de leitura. */
    var prazo = o.duracao || (o.acao ? 9000 : 4500), venceu = false;
    var timer = o.fixo ? 0 : setTimeout(function () { if (este.visto) fechar(); else venceu = true; }, prazo);

    var fechado = false, topo = janelaAberta();
    var este = { no: node, tipo: tipo, fixo: !!o.fixo, recolhido: false, janela: topo && topo.fundo, visto: false, aoVer: function () { if (venceu) timer = setTimeout(fechar, prazo); } };
    var area = areaDeAvisos(), depois = o.fixo ? null : abertos.filter(function (a) { return a.fixo; })[0];
    area.insertBefore(node, depois ? depois.no : botaoDosAvisos);
    abertos.push(este);
    arrumarAvisos();

    function fechar() {
      if (fechado) return;
      fechado = true;
      clearTimeout(timer);
      abertos = abertos.filter(function (a) { return a !== este; });
      /* v9.17: no Modern20 o aviso sai acelerando (já sem receber clique);
         a remoção não depende do fim da animação — o prazo garante. */
      if (movimentoAtivo() && !node.hidden) {
        node.classList.add("r-aviso--saindo");
        setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); arrumarAvisos(); }, duracaoDe("estado") + 40);
      } else if (node.parentNode) node.parentNode.removeChild(node);
      arrumarAvisos();
    }

    return fechar;
  }

  /* v9.17: o movimento do Modern20 (js/movimento.js). Sem o módulo, ou no
     Legacy, ou com movimento reduzido, tudo é imediato como antes. */
  function M() { return global.RAMAMovimento || null; }
  function movimentoAtivo() { return !!(M() && M().ativo()); }
  function duracaoDe(nome) { return M() ? M().ms(nome) : 0; }

  function avisoOk(texto, o) { return aviso(texto, Object.assign({ tipo: "ok" }, o || {})); }
  function avisoErro(texto, o) { return aviso(texto, Object.assign({ tipo: "erro", duracao: 7000 }, o || {})); }
  function avisoAtencao(texto, o) { return aviso(texto, Object.assign({ tipo: "atencao" }, o || {})); }

  /* Traduz uma resposta de erro da API num aviso legível. O detalhe
     técnico vai para o console, não para a cara da pessoa.

     opcoes.tentarDeNovo: função que refaz a operação. Com ela, o aviso
     ganha o botão "Tentar de novo" — para falha de rede e servidor
     ocupado, que costumam passar sozinhas. Recusa de permissão ou de
     dados não ganha o botão: repetir não muda a resposta.

     opcoes.nome: de que o aviso fala. Dois podem estar à vista ao mesmo
     tempo, e o botão de um não serve ao outro.

     opcoes.daFicha: quem guardou no Homebrew foi uma ficha, sem editor
     aberto. O que mudou lá pede uma decisão, e o botão do aviso é ela.

     opcoes.daCampanha: a gravação é de uma campanha; mudam os textos.

     opcoes.origemRetoma: o botão que começou a operação guarda a tentativa sem
     resposta, e usá-lo de novo continua a mesma (a cópia de uma ficha; ou o
     nome do botão, nas outras). Sem isto, ele começa outra (duplicar uma
     criação do Homebrew).

     opcoes.naJanela: sem resposta, o texto fica na janela aberta (ou na que
     vier aqui), acima dos botões, e `criando` diz como repetir por eles
     (criar ou importar uma ficha).

     A resposta que traz `retomar` (js/api.js) amarra o aviso ao envio de que
     ele fala: quem chamou devolve `resposta.retomar` à mesma função, e o
     aviso fecha sozinho quando esse envio termina ou vira outra pergunta. A
     que chega `superada` não mostra nada. */
  function avisoDeFalha(resposta, contexto, opcoes) {
    if (resposta && resposta.superada) return function () {};
    var retomar = resposta && resposta.retomar, Api = global.RAMAApi;
    var fechar = mostrarFalha(resposta, contexto, Object.assign({}, opcoes, { aoDispensar: retomar ? function () { Api.dispensar(retomar); } : (opcoes && opcoes.aoDispensar) || null }));
    if (retomar) Api.aoSuperar(retomar, fechar);
    else if (resposta && resposta.gesto) Api.aoRepetirGesto(resposta.gesto, fechar);
    return fechar;
  }
  function mostrarFalha(resposta, contexto, o) {
    var f = global.RAMAApi.frase(resposta, o), titulo = f.titulo + " — " + (o.nome ? "“" + o.nome + "”. " : "");
    /* Criação sem resposta e sem janela aberta (duplicar, copiar): este botão
       retoma a mesma; por isso o aviso espera ser fechado. */
    if (resposta && resposta.gravacaoIncerta && o.tentarDeNovo) {
      console.warn("[R.A.M.A.] " + (contexto || "operação") + " sem resposta:", resposta);
      return avisoErro(titulo + (o.daFicha || o.daCampanha ? f.texto
        : typeof o.origemRetoma === "string" ? "O pedido pode ter chegado ou não. “Tentar de novo” e o próprio botão “" + o.origemRetoma + "” retomam este mesmo, sem duplicar, enquanto você não sair desta página."
        : o.origemRetoma ? "A cópia pode ter chegado ou não. “Tentar de novo” e o próprio botão de copiar retomam esta mesma, sem duplicar, enquanto você não sair desta página."
        : "A criação pode ter chegado ou não. “Tentar de novo” retoma esta mesma, sem duplicar; repetir a ação pelo botão de origem faz outra."),
        { acao: { rotulo: "Tentar de novo", aoClicar: o.tentarDeNovo }, fixo: true, aoDispensar: o.aoDispensar });
    }
    console.warn("[R.A.M.A.] " + (contexto || "operação") + " falhou:", resposta);
    /* O que fazer é no botão da janela que mandou, e ela continua aberta. */
    if (o.naJanela && resposta && resposta.gravacaoIncerta) return recado(titulo + f.texto, o.naJanela);
    /* A janela aberta espera esta resposta: o caminho é o botão dela, ou é
       nela que se lê o que conferir. */
    if (resposta && (resposta.gesto || resposta.erro === "parou_no_meio") && !o.tentarDeNovo && janelaEspera()) return recado(titulo + f.texto);
    if (f.acao && o.tentarDeNovo) return avisoErro(titulo + f.texto, { acao: { rotulo: f.acao, aoClicar: o.tentarDeNovo }, fixo: true, aoDispensar: o.aoDispensar });
    var erro = resposta && resposta.erro;
    var passageira = !erro || erro === "sem_conexao" || erro === "prazo" ||
                     erro === "servidor_falhou" || erro === "ocupado" || erro === "sem_resposta";
    /* A gravação encontrou outra versão: o texto diz o que salvar de novo
       faz, e precisa dar tempo de ler. A ação que parou no meio, também. */
    var decidir = erro === "homebrew_editado" || erro === "homebrew_excluido" || erro === "homebrew_alterado" || erro === "parou_no_meio";
    return avisoErro(titulo + f.texto, o.tentarDeNovo && passageira
      ? { acao: { rotulo: "Tentar de novo", aoClicar: o.tentarDeNovo }, duracao: 12000 }
      : decidir ? { duracao: 16000 } : null);
  }

  /* O mesmo campo mudou neste formulário e em outra tela: mostra os dois, e a
     pessoa escolhe. campos: [{ rotulo, la, aqui }]. */
  function conferir(o) {
    return el("div.conferir", { role: "group", "aria-label": "Conferir antes de salvar" }, [
      el("p.t-forte", { texto: (o.campos.length > 1 ? "Estes campos mudaram" : "Este campo mudou") + " aqui e em outra tela. Nada foi salvo." }),
      el("dl.conferir__campos", {}, o.campos.map(function (c) {
        return el("div", {}, [
          el("dt", { texto: c.rotulo }),
          el("dd", {}, [el("span.t-mini", { texto: "Na campanha: " }), c.la || "(vazio)"]),
          el("dd", {}, [el("span.t-mini", { texto: "Neste formulário: " }), c.aqui || "(vazio)"]),
        ]);
      })),
      el("div.faixa", {}, [
        el("button.r-botao.r-botao--mini", { type: "button", texto: "Usar o da campanha", onclick: o.aoUsarDeLa }),
        el("button.r-botao.r-botao--mini", { type: "button", texto: "Salvar o que está aqui", onclick: o.aoSalvarDaqui }),
      ]),
    ]);
  }

  /* Uma janela de edição fica aberta, e outra tela pode gravar o mesmo
     registro. `campos`: as entradas do formulário dele, recém-montadas, com
     `chave` (o campo do registro) e `entrada`; ou, no que não é um campo só,
     { chave, rotulo, valor(), mostrar(v) }.
       .valores()                          → o que está no formulário
       .conferir(valores, agora, versao)   → o que gravar, ou null
       .semResposta(valores, foi, versao)    um envio desta janela se perdeu:
                                             `foi`, os campos que ele levou
     `valores` sai do formulário, `agora` é o registro como está (sem ele, foi
     removido) e `versao` é a dele, ou a da mesa em que ele mora. O campo em que
     ninguém mexeu na janela fica como está agora. O que mudou dos dois lados é
     dito, e nada é gravado: salvar de novo é a resposta de quem edita.

     O envio sem resposta pode ter chegado. Se o registro é o que ele levou,
     chegou, e o que mudou no formulário desde então foi a pessoa que mudou. Se
     não é, e algo foi gravado depois, outra tela decidiu: um valor igual ao de
     quando a janela abriu pode ser a volta atrás de alguém, e a pessoa precisa
     saber antes de pôr o seu por cima. */
  function edicao(registro, campos) {
    var lista = campos.filter(function (c) { return c && c.chave; }).map(function (c) {
      var e = c.entrada, ler = c.valor || function () { return e.type === "checkbox" ? e.checked : e.value; };
      return { chave: c.chave, entrada: e, ler: ler, abriu: ler(), visto: registro[c.chave], mostrar: c.mostrar, rotulo: c.rotulo || (c.querySelector("label") || c).textContent.trim() };
    }), perdidos = [];
    function igual(a, b) { return a && typeof a === "object" ? U.iguais(a, b) : U.texto(a) === U.texto(b); }
    function dito(x, v) {
      var op = x.entrada && U.$$("option", x.entrada).filter(function (o) { return o.value === U.texto(v); })[0];
      var t = x.mostrar ? x.mostrar(v) : v === true ? "sim" : v === false ? "não" : op ? op.textContent : U.texto(v);
      return x.rotulo + ": agora “" + (t.length > 80 ? t.slice(0, 80) + "…" : t || "vazio") + "”";
    }
    return {
      valores: function () { var v = {}; lista.forEach(function (x) { v[x.chave] = x.ler(); }); return v; },
      conferir: function (valores, agora, versao, nasceu) {
        recado("");
        if (!agora) { recado("Foi removido em outra tela enquanto você editava. Nada foi salvo, e o que você escreveu continua aqui."); return null; }
        var sai = Object.assign({}, valores), duas = [];
        /* `nasceu`: o registro é de um destes envios, com certeza. */
        var chegou = perdidos.filter(function (p) { return lista.every(function (x) { return igual(p.foi[x.chave], agora[x.chave]); }); })[0] || (nasceu && perdidos.length === 1 && perdidos[0]);
        if (chegou) {
          lista.forEach(function (x) { x.abriu = chegou.form[x.chave]; x.visto = chegou.foi[x.chave]; });
          perdidos = [];
        }
        var duvida = perdidos.filter(function (p) { return p.versao !== versao; });
        lista.forEach(function (x) {
          var la = agora[x.chave], v = valores[x.chave];
          var mexeu = !U.iguais(v, x.abriu) || duvida.some(function (p) { return !U.iguais(v, p.form[x.chave]); });
          if (!mexeu) sai[x.chave] = la;
          else if ((duvida.length || !U.iguais(la, x.visto)) && !igual(la, v)) { duas.push(dito(x, la)); x.abriu = la; }
          x.visto = la;
        });
        if (duvida.length) perdidos = [];
        if (!duas.length) return sai;
        recado((duvida.length ? "O envio anterior ficou sem resposta, e outra tela gravou. " : "Mudou em outra tela enquanto você editava. ") +
          duas.join("; ") + ". Nada foi salvo agora: salvar de novo põe a sua versão no lugar.");
        return null;
      },
      semResposta: function (valores, foi, versao) {
        var p = { form: {}, foi: {}, versao: versao };
        lista.forEach(function (x) {
          var levou = foi[x.chave] !== undefined;
          p.form[x.chave] = levou ? valores[x.chave] : x.abriu;
          p.foi[x.chave] = levou ? foi[x.chave] : x.visto;
        });
        perdidos.push(p);
      },
      /* O que se perdeu era de um registro que não existe mais. */
      recomecar: function () { perdidos = []; },
    };
  }

  /* Salvar de uma janela aberta: campanha, documento, nota. Enquanto ela está
     aberta, outra tela pode gravar ou excluir o mesmo registro, e a resposta de
     um envio pode se perder. O que se escreveu fica nela, e nada vai por cima do
     que outra tela gravou sem a pessoa saber (`edicao`). Uma janela cria um
     registro só: “Criar” outra vez acha o que o primeiro envio fez, e o que
     mudou no formulário desde então entra como edição dele.

       registro                    o que a tela mostra, ou null para criar
       campos                      ver `edicao`
       ler(r)                      o registro, da tela ou de lá, no formato deles
       criar(valores, operacaoId)  as duas chamadas da API; `visto` é o registro
       gravar(valores, visto)      que a pessoa tem na frente
       sumiu                       { titulo, texto }: foi excluído em outra tela
                                   (sem ele, a resposta diz)

     `salvar()` → a resposta. Sem `ok`, a janela fica; `avisado`: já foi dito.
     `falhou(r, contexto)` diz a que não foi, e sai quando se salva de novo. */
  function janelaDeRegistro(o) {
    var Api = global.RAMAApi, agora = o.registro || null, operacao = Api.novaOperacao(), calar = null;
    var form = edicao(agora ? o.ler(agora) : {}, o.campos);
    function versao() { return agora ? [agora.rev, agora.atualizadoEm].join() : ""; }

    async function salvar() {
      var valores = form.valores(), nasceu = false, vai, r;
      if (calar) { calar(); calar = null; }
      for (var volta = 0; volta < 5; volta++) {
        if (agora) {
          vai = form.conferir(valores, o.ler(agora), versao(), nasceu);
          if (!vai) return { ok: false, avisado: true };
          r = await o.gravar(vai, agora);
        } else {
          vai = valores;
          r = await o.criar(vai, operacao);
        }
        nasceu = !agora && r.ok && r.repetida && r.igual === false;
        if (nasceu || (r.erro === "conflito" && r.dados && agora)) {
          agora = Object.assign({}, agora, r.dados, r.rev === undefined ? null : { rev: r.rev });
          continue;
        }
        if (r.erro === "nao_encontrado" && r.excluido && o.sumiu) {
          if (!(await confirmar({ titulo: o.sumiu.titulo, texto: o.sumiu.texto, detalhe: "O que você escreveu continua nesta janela.", rotuloConfirmar: "Salvar como novo" }))) return { ok: false, avisado: true };
          agora = null;
          operacao = Api.novaOperacao();
          form.recomecar();
          continue;
        }
        break;
      }
      if (Api.semResposta(r)) {
        form.semResposta(valores, vai, versao());
        r = Object.assign({}, r, { gravacaoIncerta: true });
      }
      return r;
    }
    return { salvar: salvar, falhou: function (r, contexto) { if (!r.avisado) calar = avisoDeFalha(r, contexto); } };
  }

  /* O mesmo gesto, outra vez, depois de uma resposta perdida (js/api.js).
     → true: o de antes tinha valido, e este não fez nada de novo. */
  function avisoDeGesto(resposta) {
    if (!(resposta && resposta.reconhecida)) return false;
    avisoAtencao(resposta.outroConteudo ? "Um envio anterior desta janela tinha chegado: ele valeu, e o que mudou nela depois não entrou. Confira o resultado."
      : "O envio anterior tinha chegado: ele valeu, e este não somou outro. Para fazer mais uma vez, toque de novo.", { duracao: 10000 });
    return true;
  }
  /* Já estava feito, e a resposta não traz o que a operação deu. */
  function avisoDeRepetida(resposta) {
    if (!(resposta && resposta.repetida)) return false;
    if (!avisoDeGesto(resposta)) avisoOk("Feito. A primeira resposta tinha se perdido: confira o resultado.");
    return true;
  }

  /* O que uma ficha guardou no Homebrew. Retomar um envio que já tinha
     chegado não desfaz o que mudou lá desde então (`editada`), e quem
     guardou precisa saber que a de lá não é a da ficha. */
  function avisoDeGuardado(resposta, nome, texto) {
    if (!(resposta && resposta.editada)) return avisoOk(texto);
    return avisoAtencao("“" + nome + "” já estava na biblioteca e mudou lá depois deste envio. A mudança ficou, e a ficha guarda a própria cópia.", { duracao: 12000 });
  }

  /* =================================================================
     OPERAÇÃO PONTUAL
     -----------------------------------------------------------------
     ocupar(botao, fn, { rotulo, regiao })

     Um clique que espera a planilha — salvar, criar, excluir, enviar
     imagem. Enquanto `fn` não termina:

       · o botão fica desabilitado e marcado aria-busy: um segundo clique
         não dispara a mesma ação de novo;
       · o texto vira o `rotulo` ("Salvando…"), mas o nome da ação
         continua no rótulo acessível e a largura não muda — quem olha
         sabe O QUE está sendo salvo;
       · a `regiao` (opcional) é marcada aria-busy, para leitor de tela.

     Termine bem ou mal — inclusive com exceção —, tudo volta como
     estava. Botão só com ícone não perde o ícone: muda só o rótulo
     acessível.

     Não serve para controles que aceitam alterações seguidas, como
     iniciativa e recursos: eles têm FILA (js/fila.js,
     js/combate-fila.js), porque o próximo clique não é repetição, é
     outra intenção. Um botão ocupado ignoraria esse clique.
     ================================================================= */

  async function ocupar(botao, fn, opcoes) {
    var o = opcoes || {};

    if (botao && botao.getAttribute("aria-busy") === "true") {
      return { ok: false, erro: "ocupado_local", ignorado: true };
    }

    var antes = null;
    if (botao) {
      antes = {
        texto: botao.textContent,
        rotulo: botao.getAttribute("aria-label"),
        desabilitado: botao.disabled,
        largura: botao.style.minWidth,
        soTexto: !botao.children.length,
      };
      if (botao.offsetWidth) botao.style.minWidth = botao.offsetWidth + "px";
      botao.setAttribute("aria-busy", "true");
      botao.classList.add("r-botao--ocupado");
      botao.disabled = true;
      if (o.rotulo) {
        botao.setAttribute("aria-label", (antes.rotulo || antes.texto).trim() + " — " + o.rotulo);
        if (antes.soTexto) botao.textContent = o.rotulo;
      }
    }
    if (o.regiao) o.regiao.setAttribute("aria-busy", "true");

    var resultado;
    try {
      resultado = await fn();
      return resultado;
    } finally {
      if (botao) {
        botao.removeAttribute("aria-busy");
        botao.classList.remove("r-botao--ocupado");
        /* v9.17: o resultado aparece só DEPOIS da resposta, e só quando ela
           diz (ok: true / ok: false). Um aceno curto no Modern20; o texto e
           o aviso de cada tela continuam sendo a informação. */
        if (movimentoAtivo() && resultado && typeof resultado.ok === "boolean" && !resultado.ignorado && botao.isConnected) {
          var classeFim = resultado.ok ? "r-botao--concluido" : "r-botao--falhou";
          botao.classList.add(classeFim);
          setTimeout(function () { botao.classList.remove(classeFim); }, 900);
        }
        botao.disabled = antes.desabilitado;
        botao.style.minWidth = antes.largura;
        if (o.rotulo) {
          if (antes.soTexto) botao.textContent = antes.texto;
          if (antes.rotulo === null) botao.removeAttribute("aria-label");
          else botao.setAttribute("aria-label", antes.rotulo);
        }
      }
      if (o.regiao) o.regiao.removeAttribute("aria-busy");
    }
  }

  /* =================================================================
     ATIVIDADE GLOBAL
     -----------------------------------------------------------------
     A rede que pega o que nenhuma tela anunciou. Qualquer operação de
     primeiro plano acende uma barra fina no topo, no instante em que
     começa — sem atraso, para a pessoa saber que o clique foi ouvido.
     As de segundo plano (sincronização automática) acendem só um selo
     pequeno no canto: nada de cobrir a tela a cada consulta.

     A barra é enfeite para quem vê; para leitor de tela, o estado mora
     nos botões e regiões marcados por ocupar().
     ================================================================= */

  var barraDeAtividade = null;
  var seloDeSincronia = null;
  var timerDoSelo = null;

  function aoOperar(evento) {
    if (!document.body) return;
    var r = evento.resumo || {};

    if (!barraDeAtividade) {
      barraDeAtividade = el("div.r-atividade", { "aria-hidden": "true", hidden: true });
      document.body.appendChild(barraDeAtividade);
    }
    barraDeAtividade.hidden = !r.primeiroPlano;

    if (!seloDeSincronia) {
      seloDeSincronia = el("div.r-sincronia", { "aria-hidden": "true", hidden: true }, [
        el("span.r-sincronia__ponto"),
        el("span.r-sincronia__texto", { texto: "Atualizando…" }),
      ]);
    }
    /* No canto da tela, ou no lugar que a página reservou para ele. */
    var lugar = document.querySelector("[data-selo-de-atividade]") || document.body;
    if (seloDeSincronia.parentNode !== lugar) lugar.appendChild(seloDeSincronia);

    clearTimeout(timerDoSelo);
    if (r.segundoPlano) {
      seloDeSincronia.hidden = false;
    } else {
      /* Some com um pequeno atraso: uma consulta de 80 ms não pode virar
         um pisca-pisca no canto da tela. */
      timerDoSelo = setTimeout(function () { seloDeSincronia.hidden = true; }, 600);
    }
  }

  if (global.RAMAApi && global.RAMAApi.aoOperar) global.RAMAApi.aoOperar(aoOperar);

  /* =================================================================
     JANELAS
     -----------------------------------------------------------------
     O foco entra na janela, circula dentro dela e volta para onde
     estava quando ela fecha. Sem isso, quem navega por teclado sai da
     janela e continua clicando no que está atrás dela.
     ================================================================= */

  var pilhaDeModais = [];

  /* A de cima, ou null: { fundo, fechar }. */
  function janelaAberta() { return pilhaDeModais[pilhaDeModais.length - 1] || null; }
  /* Um botão dela espera uma resposta (ver ocupar, em modal). */
  function janelaEspera() { var j = janelaAberta(); return !!j && !!j.fundo.querySelector(".r-modal__rodape [aria-busy=\"true\"]"); }

  /* O que a pessoa precisa ler para decidir na janela em que está: dentro dela,
     acima dos botões, sem cobrir nenhum. O próximo toma o lugar deste, e ""
     só o tira. Sem janela aberta, é um aviso. Devolve a função que o tira. */
  function recado(texto, qual) {
    var topo = janelaAberta(), janela = qual && qual.isConnected ? qual : topo && topo.fundo.querySelector(".r-modal");
    if (!janela) return texto ? avisoAtencao(texto, { duracao: 14000 }) : function () {};
    var antes = janela.querySelector(".r-modal__recado"), no = texto ? el("p.r-modal__recado", { role: "alert", texto: texto }) : null;
    if (antes) antes.parentNode.removeChild(antes);
    if (no) janela.insertBefore(no, janela.querySelector(".r-modal__rodape"));
    return function () { if (no && no.parentNode) no.parentNode.removeChild(no); };
  }

  function modal(opcoes) {
    var o = opcoes || {};
    var controleAnterior = U.lembrarControle(document.activeElement);
    var fechada = false;
    var confirmacaoFora = null;

    var corpo = el("div.r-modal__corpo");
    U.anexar(corpo, o.conteudo);

    var rodape = el("div.r-modal__rodape");
    (o.botoes || []).forEach(function (b) {
      rodape.appendChild(el("button.r-botao", {
        type: "button",
        class: b.classe || "",
        texto: b.rotulo,
        onclick: function (ev) {
          var botao = ev.currentTarget;
          /* Um botão que já está esperando a planilha não dispara de novo. */
          if (botao.getAttribute("aria-busy") === "true") return;
          if (!b.aoClicar) { pedirFechamento(); return; }
          var resultado = b.aoClicar(fechar);
          /* Ação assíncrona (salvar, criar, excluir…): o próprio botão
             mostra que está trabalhando até ela terminar — em toda janela
             do sistema, sem cada tela repetir isso. */
          if (resultado && typeof resultado.then === "function") {
            ocupar(botao, function () { return resultado; }, { rotulo: b.rotuloOcupado || rotuloOcupadoDe(b.rotulo) });
          }
        },
      }));
    });

    var idTitulo = "modal-titulo-" + U.uuid().slice(0, 8);

    var janela = el("div.r-modal", {
      class: [o.largo ? "r-modal--largo" : "", o.classe || ""].join(" ").trim(),
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": idTitulo,
    }, [
      el("div.r-modal__topo", {}, [
        el("h2.t-secao", { id: idTitulo, texto: o.titulo || "" }),
        o.semFechar ? null : el("button.r-icone", {
          type: "button",
          "aria-label": "Fechar",
          onclick: function () { pedirFechamento(); },
        }, [simbolo("x")]),
      ]),
      corpo,
      (o.botoes || []).length ? rodape : null,
    ]);

    var fundo = el("div.r-fundo", {
      onclick: function (ev) {
        /* Um clique acidental no fundo não descarta o formulário. Só a
           janela do topo pode pedir fechamento; a confirmação não abre
           outra confirmação ao receber um clique fora. */
        if (ev.target !== fundo || o.exigeDecisao || fechada || confirmacaoFora) return;
        if (pilhaDeModais[pilhaDeModais.length - 1].fundo !== fundo) return;
        /* Janela só de ver (uma pasta aberta, v2.35): nada a perder, o
           fundo fecha direto. */
        if (o.fundoFecha) { pedirFechamento(); return; }
        confirmacaoFora = modal({
          titulo: "Fechar janela?",
          exigeDecisao: true,
          conteudo: el("p", { texto: "Deseja fechar esta janela? O que ainda não foi salvo será perdido." }),
          botoes: [
            { rotulo: "Voltar à janela", classe: "r-botao--principal" },
            {
              rotulo: "Fechar janela",
              classe: "r-botao--perigo",
              aoClicar: function (fecharConfirmacao) { fecharConfirmacao(); pedirFechamento(); },
            },
          ],
          aoFechar: function () { confirmacaoFora = null; },
        });
      },
    }, [janela]);

    document.body.appendChild(fundo);
    pilhaDeModais.push({ fundo: fundo, fechar: fechar });
    travarRolagem();

    /* O primeiro campo do formulário costuma ser o que a pessoa quer;
       quando não há campo, o foco vai para a janela em si. */
    var primeiro = janela.querySelector("input, select, textarea, button.r-botao--principal") ||
                   janela.querySelector("button");
    if (primeiro) primeiro.focus();
    else { janela.tabIndex = -1; janela.focus(); }

    janela.addEventListener("keydown", prender);
    document.addEventListener("keydown", escapar);

    function prender(ev) {
      if (ev.key !== "Tab") return;
      var focaveis = U.$$(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        janela
      ).filter(function (n) { return n.offsetParent !== null; });
      if (!focaveis.length) return;
      var primeiroN = focaveis[0], ultimo = focaveis[focaveis.length - 1];
      if (ev.shiftKey && document.activeElement === primeiroN) { ev.preventDefault(); ultimo.focus(); }
      else if (!ev.shiftKey && document.activeElement === ultimo) { ev.preventDefault(); primeiroN.focus(); }
    }

    function escapar(ev) {
      if (ev.key !== "Escape") return;
      /* só a janela do topo responde ao Esc */
      if (pilhaDeModais[pilhaDeModais.length - 1] && pilhaDeModais[pilhaDeModais.length - 1].fundo !== fundo) return;
      if (o.exigeDecisao) return;
      ev.stopPropagation();
      pedirFechamento();
    }

    /* Fechamento pedido pela pessoa (X, Esc, Cancelar, fundo). A janela
       pode recusar enquanto trabalha — `podeFechar` devolve false, por
       exemplo, durante um envio que não pode ficar sem dono. */
    function pedirFechamento() {
      if (o.podeFechar && o.podeFechar() === false) return;
      fechar();
    }

    function fechar(resultado) {
      if (fechada) return;
      fechada = true;
      /* Se a ação original terminar enquanto a pergunta está aberta,
         não deixar uma confirmação órfã nem executar aoFechar duas vezes. */
      if (confirmacaoFora) confirmacaoFora.fechar();
      document.removeEventListener("keydown", escapar);
      /* `saida` (ms): uma transição curta de fechamento. A janela já não
         recebe clique nem foco enquanto some; com movimento reduzido, sai
         na hora. */
      var reduzido = false;
      try { reduzido = !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { reduzido = false; }
      /* v9.17: no Modern20 toda janela sai com a família de movimento
         (fundo e janela juntos). A camada para de receber clique NA HORA
         (.r-fundo--saindo) e é removida por prazo, nunca por um evento que
         talvez não venha. Pilha, foco e aoFechar seguem já, uma vez. */
      var saida = movimentoAtivo() ? duracaoDe("estado") + 30 : (o.saida > 0 && !reduzido ? o.saida : 0);
      if (saida > 0) {
        fundo.classList.add("r-fundo--saindo");
        setTimeout(function () { if (fundo.parentNode) fundo.parentNode.removeChild(fundo); }, saida);
      } else if (fundo.parentNode) fundo.parentNode.removeChild(fundo);
      pilhaDeModais = pilhaDeModais.filter(function (m) { return m.fundo !== fundo; });
      if (!pilhaDeModais.length) soltarRolagem();
      /* De volta ao controle que abriu a janela, sem rolar a tela de baixo.
         Sem ele, o foco fica na janela anterior, e não na página. */
      if (!U.devolverFoco(controleAnterior()) && pilhaDeModais.length) {
        var deBaixo = pilhaDeModais[pilhaDeModais.length - 1].fundo.querySelector(".r-modal");
        if (deBaixo) { if (!deBaixo.hasAttribute("tabindex")) deBaixo.tabIndex = -1; U.devolverFoco(deBaixo); }
      }
      if (o.aoFechar) o.aoFechar(resultado);
      agendarSemModais();
    }

    return { fechar: fechar, janela: janela, corpo: corpo };
  }

  /* Quem não pode abrir por cima de outra janela (o aviso de versão nova)
     espera aqui. A folga deixa passar uma janela que abre logo depois de
     outra fechar, como a segunda etapa de uma confirmação, e a primeira
     pintura da página; se outra abriu nesse meio-tempo, espera por ela. */
  var FOLGA_SEM_MODAIS = 180;
  var esperandoSemModais = [];
  var timerSemModais = null;

  function agendarSemModais() {
    if (timerSemModais !== null || pilhaDeModais.length || !esperandoSemModais.length) return;
    timerSemModais = setTimeout(function () {
      timerSemModais = null;
      if (pilhaDeModais.length) return;
      var lista = esperandoSemModais;
      esperandoSemModais = [];
      lista.forEach(function (fn) { fn(); });
    }, FOLGA_SEM_MODAIS);
  }

  function quandoSemModais(fn) {
    esperandoSemModais.push(fn);
    agendarSemModais();
  }

  /* "Salvar" → "Salvando…". O verbo diz o que está acontecendo; o que
     não estiver na lista vira "Aguarde…". */
  var GERUNDIOS = {
    salvar: "Salvando…", criar: "Criando…", excluir: "Excluindo…", enviar: "Enviando…",
    importar: "Importando…", adicionar: "Adicionando…", aplicar: "Aplicando…",
    remover: "Removendo…", confirmar: "Confirmando…", limpar: "Limpando…", duplicar: "Duplicando…",
  };

  function rotuloOcupadoDe(rotulo) {
    var primeira = String(rotulo || "").trim().split(/\s+/)[0].toLowerCase();
    return GERUNDIOS[primeira] || "Aguarde…";
  }

  var rolagemGuardada = null;

  function travarRolagem() {
    if (pilhaDeModais.length > 1) return;
    var corpo = document.body;
    /* A barra de rolagem some com a trava: o espaço dela fica reservado,
       senão o texto da página se reajusta e ela volta em outro ponto. */
    var barra = global.innerWidth - document.documentElement.clientWidth;
    rolagemGuardada = { overflow: corpo.style.overflow, padding: corpo.style.paddingRight };
    if (barra > 0) corpo.style.paddingRight = (parseFloat(global.getComputedStyle(corpo).paddingRight) || 0) + barra + "px";
    corpo.style.overflow = "hidden";
  }

  function soltarRolagem() {
    if (!rolagemGuardada) return;
    var y = global.scrollY;
    document.body.style.overflow = rolagemGuardada.overflow;
    document.body.style.paddingRight = rolagemGuardada.padding;
    rolagemGuardada = null;
    /* Destravar pode aplicar um reajuste que o navegador tinha guardado. */
    if (global.scrollY !== y) global.scrollTo({ top: y, behavior: "auto" });
  }

  /* =================================================================
     CONFIRMAÇÃO
     -----------------------------------------------------------------
     O botão que apaga nunca se chama "OK": ele diz o que vai fazer.
     "EXCLUIR" e "CANCELAR" se distinguem lendo; "OK" e "Cancelar", não.
     ================================================================= */

  /* =================================================================
     CRIAR UMA FICHA
     -----------------------------------------------------------------
     O envio de uma janela de criação, um por janela aberta. O primeiro
     clique monta a ficha e a guarda INTEIRA (sorteios, equipamento, ids);
     sem resposta, repetir manda a mesma, com a mesma identificação, e nada
     é sorteado nem concedido de novo.

     Mudar o formulário depois de uma tentativa sem resposta não decide nada
     por conta própria: a pessoa retoma a primeira como estava, cria outra
     com o que está agora ou volta a editar. Uma recusa do servidor não
     criou nada: corrigir e mandar é uma criação nova, sem perguntas.

       criacaoDeFicha({ janela, contexto })
         janela()    a janela de UI.modal
       enviar({ botao, rascunho, montar, foto, aoCriar })
         botao       o rótulo de quem mandou, para dizer como repetir
         rascunho()  o que a pessoa preencheu, para saber se mudou
         montar()    a ficha (ou a promessa dela), ou null se não dá para montar
         foto()      a imagem que sobe depois de a ficha existir
         aoCriar(id) o que fazer no lugar de abrir a ficha criada

     Vale enquanto a janela está aberta. Se a pessoa a fechar no meio, a
     resposta só avisa: não abre ficha nenhuma por cima do que ela faz. */
  function criacaoDeFicha(o) {
    var g = {}, tentativa = null, ocupado = false;

    function aberta() { var m = o.janela(); return !!m && pilhaDeModais.some(function (x) { return x.fundo.contains(m.janela); }); }
    function abrirFicha(id) { global.location.href = U.url("ficha/?id=" + encodeURIComponent(id)); }

    function decidir(nome) {
      return new Promise(function (resolver) {
        function responde(que) { return function (fechar) { fechar(que); }; }
        modal({
          titulo: "A primeira tentativa ficou sem resposta",
          exigeDecisao: true,
          conteudo: [
            el("p", { texto: "O pedido para criar “" + nome + "” pode ter chegado, e o formulário mudou depois dele. Nada foi enviado agora." }),
            el("p", {}, [el("strong", { texto: "Retomar a primeira" }), el("span", { texto: " manda o mesmo pedido, como estava: se a ficha já existe, nenhuma outra entra. O que você mudou continua no formulário." })]),
            el("p", {}, [el("strong", { texto: "Criar outra" }), el("span", { texto: " manda o que está no formulário agora. Se a primeira já existe, ficam as duas." })]),
          ],
          botoes: [
            { rotulo: "Continuar editando", classe: "r-botao--fantasma", aoClicar: responde("") },
            { rotulo: "Criar outra", aoClicar: responde("outra") },
            { rotulo: "Retomar a primeira", classe: "r-botao--principal", aoClicar: responde("primeira") },
          ],
          aoFechar: function (que) { resolver(que || ""); },
        });
      });
    }

    /* A foto é uma gravação à parte: falhar nela não cria a ficha de novo.
       Se outra tela já decidiu qual é a foto, fica a de lá: quem confere é o
       servidor, na hora de gravar. `segue` é o que vem depois daqui. */
    async function subirFoto(id, foto, conta, segue) {
      for (;;) {
        var r = await global.RAMAApi.salvarFotoDaCriacao(id, foto, conta);
        if (r.ok) return;
        if (r.erro === "foto_mudou") {
          await new Promise(function (resolver) {
            modal({
              titulo: "A ficha foi criada, e a foto dela mudou em outra tela", exigeDecisao: true,
              conteudo: [el("p", { texto: global.RAMAApi.frase(r).texto }), el("p.t-mini", { texto: "Se ainda quiser a que escolheu aqui, troque a foto na própria ficha." })],
              botoes: [{ rotulo: segue, classe: "r-botao--principal", aoClicar: function (fechar) { fechar(); } }],
              aoFechar: function () { resolver(); },
            });
          });
          return;
        }
        if (!(await confirmar({
          titulo: "A ficha foi criada, mas a imagem não subiu", texto: global.RAMAApi.frase(r).texto,
          detalhe: "Tentar de novo manda só a imagem. Sem ela, dá para escolher outra na ficha.", rotuloConfirmar: "Tentar de novo", rotuloCancelar: "Seguir sem a imagem", exigeDecisao: true,
        }))) return;
      }
    }

    async function mandar(p) {
      function marcaDeAgora() { return JSON.stringify([p.rascunho(), p.foto ? p.foto() : ""]); }
      if (tentativa && marcaDeAgora() !== tentativa.marca) {
        var escolha = g.incerta ? await decidir(tentativa.nome) : "outra";
        if (!escolha) return false;
        if (escolha === "outra") tentativa = null;
      }
      if (!tentativa) {
        var ficha = await p.montar();
        if (!ficha) return false;
        g = {};
        tentativa = { marca: marcaDeAgora(), dados: JSON.stringify(ficha), nome: ficha.nome, foto: p.foto ? p.foto() : "", aoCriar: p.aoCriar };
      }
      var t = tentativa, r = await global.RAMAApi.criarPersonagem(JSON.parse(t.dados), g);
      if (r.superada) return false;
      if (!r.ok) {
        avisoDeFalha(r, o.contexto, aberta()
          ? { naJanela: o.janela().janela, criando: "Toque em “" + p.botao + "” de novo: vai o mesmo pedido, sem criar outra ficha. Se fechar a janela, confira em Personagens antes de criar outra vez." }
          : { nome: t.nome, criando: "Confira em Personagens antes de criar outra vez." });
        return false;
      }
      if (aberta()) recado("", o.janela().janela);
      if (t.foto) await subirFoto(r.dados.id, t.foto, g.conta, aberta() && !t.aoCriar ? "Abrir a ficha" : "Continuar");
      tentativa = null;
      if (!aberta()) {
        avisoOk("“" + t.nome + "” foi criada.", { duracao: 12000, acao: { rotulo: "Abrir ficha", aoClicar: function () { abrirFicha(r.dados.id); } } });
        return false;
      }
      if (marcaDeAgora() !== t.marca && !(await confirmar({
        titulo: "“" + t.nome + "” está em Personagens", exigeDecisao: true,
        texto: "O que você mudou depois do pedido não entrou nela e continua no formulário.",
        detalhe: "Abrir a ficha descarta essas mudanças. Continuando aqui, criar de novo faz outra ficha.",
        rotuloConfirmar: "Abrir a ficha", rotuloCancelar: "Continuar no formulário",
      }))) return false;
      o.janela().fechar();
      if (t.aoCriar) t.aoCriar(r.dados.id); else abrirFicha(r.dados.id);
      return true;
    }

    return {
      ocupado: function () { return ocupado; },
      /* true: a ficha existe, e a janela fechou. */
      enviar: async function (p) {
        if (ocupado) return false;
        ocupado = true;
        var saiu = false;
        try { saiu = await mandar(p); } finally { ocupado = saiu; }
        return saiu;
      },
    };
  }

  function confirmar(opcoes) {
    var o = opcoes || {};
    return new Promise(function (resolver) {
      var decidido = false;

      var m = modal({
        titulo: o.titulo || "Confirmar",
        exigeDecisao: !!o.exigeDecisao,
        conteudo: [
          el("p", { texto: o.texto || "" }),
          o.detalhe ? el("p.t-mini", { texto: o.detalhe }) : null,
        ],
        botoes: [
          {
            rotulo: o.rotuloCancelar || "Cancelar",
            classe: "r-botao--fantasma",
            aoClicar: function (fechar) { decidido = true; fechar(); resolver(false); },
          },
          {
            rotulo: o.rotuloConfirmar || "Confirmar",
            classe: o.perigo ? "r-botao--perigo" : "r-botao--principal",
            aoClicar: function (fechar) { decidido = true; fechar(); resolver(true); },
          },
        ],
        aoFechar: function () { if (!decidido) resolver(false); },
      });

      /* Numa exclusão o foco começa no botão seguro: quem apertar Enter
         sem ler cancela, não apaga. */
      if (o.perigo) {
        var cancelar = m.janela.querySelector(".r-modal__rodape .r-botao");
        if (cancelar) cancelar.focus();
      }
    });
  }

  /* Pergunta um texto curto sem usar prompt(). */
  function pedirTexto(opcoes) {
    var o = opcoes || {};
    return new Promise(function (resolver) {
      var decidido = false;
      var campo = el("input.r-entrada", {
        type: "text",
        value: o.valor || "",
        maxlength: o.limite || 120,
        id: "pedir-" + U.uuid().slice(0, 6),
      });

      var m = modal({
        titulo: o.titulo || "Informe",
        conteudo: el("div.r-campo", {}, [
          el("label", { for: campo.id, texto: o.rotulo || "Texto" }),
          campo,
          o.ajuda ? el("p.r-ajuda", { texto: o.ajuda }) : null,
        ]),
        botoes: [
          { rotulo: "Cancelar", classe: "r-botao--fantasma",
            aoClicar: function (f) { decidido = true; f(); resolver(null); } },
          { rotulo: o.rotuloConfirmar || "Confirmar", classe: "r-botao--principal",
            aoClicar: function (f) { decidido = true; f(); resolver(campo.value.trim()); } },
        ],
        aoFechar: function () { if (!decidido) resolver(null); },
      });

      campo.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") {
          ev.preventDefault();
          decidido = true;
          m.fechar();
          resolver(campo.value.trim());
        }
      });
      campo.focus();
      campo.select();
    });
  }

  /* =================================================================
     MENU DE CONTEXTO
     -----------------------------------------------------------------
     itens = [ { rotulo, aoClicar, perigo, icone }, "separador" ]
     ================================================================= */

  var menuAberto = null;

  function menu(itens, opcoes) {
    var o = opcoes || {};

    var lista = el("ul.r-menu__lista", { role: "menu", hidden: true, class: o.esquerda ? "r-menu__lista--esquerda" : "" });

    itens.forEach(function (item) {
      if (item === "separador") {
        lista.appendChild(el("li.r-menu__separador", { role: "separator" }));
        return;
      }
      lista.appendChild(el("li", { role: "none" }, [
        el("button.r-menu__item", {
          type: "button",
          role: "menuitem",
          class: item.perigo ? "r-menu__item--perigo" : "",
          texto: item.icone ? null : item.rotulo,
          onclick: function (ev) {
            ev.stopPropagation();
            ev.preventDefault();
            /* O foco volta ao botão do menu antes da ação: uma janela
               aberta daqui devolve o foco a ele ao fechar, e não a um
               item que já sumiu (teclado perdido no topo da página). */
            var focoNoMenu = lista.contains(document.activeElement);
            fechar();
            if (focoNoMenu) gatilho.focus();
            if (item.aoClicar) item.aoClicar();
          },
        }, item.icone ? [simbolo(item.icone), el("span", { texto: item.rotulo })] : null),
      ]));
    });

    var gatilho = el("button.r-icone", {
      type: "button",
      "aria-haspopup": "menu",
      "aria-expanded": "false",
      "aria-label": o.rotulo || "Mais opções",
      onclick: function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        lista.hidden ? abrir() : fechar();
      },
    }, [simbolo(o.icone || "mais")]);

    var raiz = el("div.r-menu", {}, [gatilho, lista]);

    function abrir() {
      if (menuAberto) menuAberto();
      lista.hidden = false;
      gatilho.setAttribute("aria-expanded", "true");
      menuAberto = fechar;
      setTimeout(function () {
        document.addEventListener("click", foraDaqui);
        document.addEventListener("keydown", teclado);
      }, 0);
      var primeiro = lista.querySelector(".r-menu__item");
      if (primeiro) primeiro.focus();
    }

    function fechar() {
      lista.hidden = true;
      /* Aberto durante uma troca de estilo, o menu ganhou .interface-entrou
         (sem animação de entrada); fechado, volta a animar ao abrir. */
      lista.classList.remove("interface-entrou");
      gatilho.setAttribute("aria-expanded", "false");
      document.removeEventListener("click", foraDaqui);
      document.removeEventListener("keydown", teclado);
      if (menuAberto === fechar) menuAberto = null;
    }

    function foraDaqui(ev) { if (!raiz.contains(ev.target)) fechar(); }

    function teclado(ev) {
      if (ev.key === "Escape") { fechar(); gatilho.focus(); return; }
      if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return;
      ev.preventDefault();
      var opcoesFoco = U.$$(".r-menu__item", lista);
      var i = opcoesFoco.indexOf(document.activeElement);
      var proximo = ev.key === "ArrowDown" ? i + 1 : i - 1;
      if (proximo < 0) proximo = opcoesFoco.length - 1;
      if (proximo >= opcoesFoco.length) proximo = 0;
      if (opcoesFoco[proximo]) opcoesFoco[proximo].focus();
    }

    return raiz;
  }

  /* =================================================================
     INDICADOR DE ESTADO
     -----------------------------------------------------------------
     O texto acompanha sempre — cor sozinha não é informação. E o
     anúncio para leitor de tela só sai quando o estado MUDA: sem isso
     ele leria "salvo há 9 s", "salvo há 10 s" sem parar.
     ================================================================= */

  var TEXTOS = {
    carregando: "Carregando",
    salvo: "Salvo",
    pendente: "Alterações pendentes",
    salvando: "Salvando…",
    offline: "Sem conexão",
    erro: "Erro ao salvar",
    conflito: "Conflito",
    expirado: "Sessão expirada",
  };

  var DETALHES = {
    carregando: "Buscando o registro no arquivo.",
    salvo: "Tudo o que está aqui já foi gravado.",
    pendente: "Ainda não subiram para o arquivo.",
    salvando: "Enviando as alterações.",
    offline: "As alterações ficam neste aparelho e sobem quando a conexão voltar.",
    erro: "O servidor recusou a gravação. O que você fez continua aqui.",
    conflito: "Este registro mudou em outro aparelho. Clique para resolver.",
    expirado: "Entre novamente para voltar a salvar.",
  };

  function indicador(alvo) {
    var elemento = alvo || null;
    var estado = "carregando";
    var salvoEm = 0;

    function texto() {
      if (estado === "salvo" && salvoEm) {
        var q = U.haQuanto(salvoEm);
        return q === "agora" ? "Salvo agora" : "Salvo " + q;
      }
      return TEXTOS[estado] || estado;
    }

    function pintar() {
      if (!elemento) return;
      elemento.textContent = texto();
      elemento.dataset.estado = estado;
      elemento.title = DETALHES[estado] || "";
    }

    function definir(novo) {
      var mudou = novo !== estado;
      estado = novo;
      if (elemento) {
        if (mudou) elemento.setAttribute("aria-live", "polite");
        else elemento.removeAttribute("aria-live");
      }
      pintar();
    }

    function salvoAgora() { salvoEm = Date.now(); definir("salvo"); }

    var timer = setInterval(function () {
      if (estado === "salvo" && salvoEm) {
        if (elemento) elemento.removeAttribute("aria-live");
        pintar();
      }
    }, 10000);

    pintar();

    return {
      definir: definir,
      salvoAgora: salvoAgora,
      estado: function () { return estado; },
      parar: function () { clearInterval(timer); },

      /* A tela que redesenha cria um elemento novo a cada volta. Quem
         guarda este objeto — o salvador — não pode ser recriado junto,
         ou perderia a fila e a revisão. Então o objeto continua o
         mesmo e só troca de alvo. */
      apontar: function (novo) {
        elemento = novo || null;
        pintar();
        return this;
      },
      elemento: function () { return elemento; },
    };
  }

  /* =================================================================
     ESTADOS DE TELA
     ================================================================= */

  /* =================================================================
     CARREGANDO — Legacy intacto, Skeleton Loading só no Modern20 (v9.19.0)
     -----------------------------------------------------------------
     carregando(mensagem, opcoes) — a MESMA chamada nos dois estilos:

     · Legacy (e interface ainda não identificada): exatamente o que
       sempre foi — marca animada, mensagem e barra. Nenhum atributo,
       classe ou filho a mais. Com `opcoes.legado`, o placeholder próprio
       da tela (o texto "Carregando capa…", por exemplo) continua sendo o
       dela; só ganha a classe-marcador .r-pendente, sem estilo nenhum.
     · Modern20: um esqueleto da tela que vai chegar, montado das
       primitivas abaixo, com uma mensagem curta só para leitor de tela
       (role=status, aria-busy) e os desenhos ocultos (aria-hidden, inert:
       nada recebe foco nem clique).

     A FORMA vem de quem chama, nunca do texto da mensagem:
       { forma: "lista" | "cartoes" | "icones" | "ficha" | "painel" |
                "mesa" | "retratos" | "relatorio" | "imagem" | "blocos",
         quantidade, tamanho: "curto" | "medio" | "grande",
         retrato: true | false | "quadrado", capa, proporcao, linhas,
         etiquetas, faixa, lateral, filtros, plana, secoes, abas,
         recursos, atributos, sistema, legado }
     Sem forma, o Modern20 mostra "blocos" (linhas neutras).

     Trocar de estilo com a tela carregando (interface.js chama
     readaptarCarregamentos): o MESMO elemento troca de apresentação — a
     consulta segue, quem guardou a referência continua com ela e nada
     é ouvido duas vezes. Um placeholder próprio (legado) é substituído
     no lugar.

     Quando o conteúdo chega por U.trocar no pai do esqueleto, o que
     entrou no lugar dele aparece com uma transição curta de opacidade
     (RAMAMovimento) — só se o esqueleto chegou a aparecer (a política
     de ~160 ms contra pisca-pisca), sem esperar nada para liberar os
     controles. Nenhum timer, ouvinte ou laço por bloco: o brilho é uma
     animação de CSS, e o esqueleto sai junto com o nó.
     ================================================================= */

  var ESQ_MAX = 12;
  var ESQ_APARECE_MS = 160;   /* o mesmo atraso do .r-carregando no Modern20 */
  var LARGURAS = [62, 46, 74, 54, 68, 40, 58, 50];

  function agoraMs() { return Date.now(); }
  function estiloAtual() {
    var raiz = global.document && global.document.documentElement;
    return raiz && raiz.getAttribute("data-interface") === "modern20" ? "modern20" : "legacy";
  }

  /* ---------- primitivas ---------- */
  function px(v) { return typeof v === "number" ? v + "px" : v; }
  function bloquinho(classe, estilo) {
    return el("span.r-esq__b" + classe, estilo ? { estilo: estilo } : {});
  }
  var esqueleto = {
    /* linha de texto: largura (% ou px), tipo "titulo" | "mini" | "" */
    linha: function (largura, tipo) {
      return bloquinho(".r-esq__linha" + (tipo ? ".r-esq__linha--" + tipo : ""), { width: typeof largura === "number" ? largura + "%" : (largura || "100%") });
    },
    /* bloco livre: altura fixa ou proporção (aspect-ratio) */
    bloco: function (altura, opcoes) {
      var o = opcoes || {};
      var estilo = {};
      if (altura) estilo.height = px(altura);
      if (o.largura) estilo.width = px(o.largura);
      if (o.proporcao) estilo.aspectRatio = o.proporcao;
      return bloquinho(".r-esq__bloco" + (o.classe ? "." + o.classe : ""), estilo);
    },
    /* retrato: redondo (padrão) ou "quadrado", em px */
    retrato: function (tamanho, forma) {
      var t = px(tamanho || 48);
      return bloquinho(".r-esq__retrato" + (forma === "quadrado" ? ".r-esq__retrato--quadrado" : ""), { width: t, height: t });
    },
    /* capa: a proporção reservada da imagem que vai chegar */
    capa: function (proporcao) {
      return bloquinho(".r-esq__capa", { aspectRatio: proporcao || "16 / 9" });
    },
    etiqueta: function (largura) {
      return bloquinho(".r-esq__etiqueta", { width: px(largura || 56) });
    },
    /* cartão: a moldura dos componentes (borda, raio, fundo) */
    cartao: function (filhos, classe) {
      return el("div.r-esq__cartao" + (classe ? "." + classe : ""), {}, filhos);
    },
  };

  function quantos(o, padroes) {
    var n = o.quantidade || padroes[o.tamanho || "medio"] || padroes.medio;
    return Math.max(1, Math.min(ESQ_MAX, n | 0));
  }
  function repetir(n, fn) { var r = []; for (var i = 0; i < n; i++) r.push(fn(i)); return r; }
  function largura(i, desvio) { return LARGURAS[(i + (desvio || 0)) % LARGURAS.length]; }

  /* As formas por tela: recursos e atributos por sistema da ficha. Sem
     sistema conhecido, a ficha é neutra (sem barras nem atributos). */
  var FICHAS = {
    ordem: { recursos: 3, atributos: 5 },
    ordem2: { recursos: 3, atributos: 5 },
    oblivio: { recursos: 2, atributos: 4 },
    vampiro: { recursos: 3, atributos: 9 },
    goblins: { recursos: 2, atributos: 4 },
    brutal: { recursos: 2, atributos: 4 },
    tormenta20: { recursos: 2, atributos: 6 },
    hda: { recursos: 3, atributos: 9 },
    universal: { recursos: 2, atributos: 0 },
  };

  function faixa(n) {
    return el("div.r-esq__faixa", {}, repetir(Math.min(n, 8), function (i) { return esqueleto.etiqueta(56 + (largura(i) % 5) * 12); }));
  }
  function fila(o, i) {
    var retrato = o.retrato === false ? null : esqueleto.retrato(o.tamanhoRetrato || (o.plana ? 32 : 48), o.retrato === "quadrado" ? "quadrado" : "");
    var corpo = [esqueleto.linha(largura(i) * 0.6, "titulo")];
    for (var k = 0; k < (o.linhas === undefined ? 1 : o.linhas); k++) corpo.push(esqueleto.linha(largura(i, k + 2) * 0.8, "mini"));
    if (o.etiquetas) corpo.push(el("div.r-esq__etiquetas", {}, repetir(Math.min(o.etiquetas, 4), function (j) { return esqueleto.etiqueta(48 + j * 10); })));
    return esqueleto.cartao([
      retrato,
      el("div.r-esq__corpo", {}, corpo),
      o.lado === false ? null : el("div.r-esq__lado", {}, [esqueleto.linha(64, "mini")]),
    ], "r-esq__fila" + (o.plana ? ".r-esq__fila--plana" : ""));
  }
  function lista(o) {
    var n = quantos(o, { curto: 3, medio: 5, grande: 8 });
    var linhas = el("div.r-esq__pilha", {}, repetir(n, function (i) { return fila(o, i); }));
    var principal = [
      o.filtros ? el("div.r-esq__filtros", {}, [esqueleto.bloco(null, { classe: "r-esq__controle" }), esqueleto.bloco(null, { classe: "r-esq__controle r-esq__controle--curto" })]) : null,
      linhas,
    ];
    if (o.lateral) {
      return [el("div.r-esq__lateral", {}, [
        el("div.r-esq__lado-esq", {}, repetir(Math.min(o.lateral, 10), function (i) { return esqueleto.linha(largura(i, 1), "mini"); })),
        el("div.r-esq__pilha", {}, principal),
      ])];
    }
    return [o.faixa ? faixa(o.faixa) : null].concat(principal);
  }
  function cartoes(o) {
    var n = quantos(o, { curto: 2, medio: 3, grande: 6 });
    return [el("div.r-esq__grade", { class: o.capa === "livro" ? "r-esq__grade--livros" : "" }, repetir(n, function (i) {
      return esqueleto.cartao([
        o.capa === false ? null : esqueleto.capa(o.proporcao || (o.capa === "livro" ? "3 / 4" : "16 / 9")),
        el("div.r-esq__corpo", {}, [
          esqueleto.linha(largura(i) * 0.9, "titulo"),
          esqueleto.linha(92, "mini"),
          esqueleto.linha(largura(i, 3), "mini"),
        ]),
      ], "r-esq__cartao--capa");
    }))];
  }
  function icones(o) {
    var n = quantos(o, { curto: 4, medio: 6, grande: 9 });
    return [el("div.r-esq__icones", {}, repetir(n, function (i) {
      return el("div.r-esq__icone", {}, [esqueleto.bloco(null, { proporcao: "1 / 1", classe: "r-esq__icone-caixa" }), esqueleto.linha(largura(i), "mini")]);
    }))];
  }
  function secoes(n, linhas) {
    return el("div.r-esq__secoes", {}, repetir(n, function (i) {
      return esqueleto.cartao([esqueleto.linha(largura(i) * 0.5, "titulo")].concat(repetir(linhas, function (k) { return esqueleto.linha(largura(i, k + 1) + 20, "mini"); })), "r-esq__secao");
    }));
  }
  function ficha(o) {
    var s = FICHAS[o.sistema] || null;
    var recursos = o.recursos !== undefined ? o.recursos : (s ? s.recursos : 0);
    var atributos = o.atributos !== undefined ? o.atributos : (s ? s.atributos : 0);
    return [
      el("div.r-esq__cabeca", {}, [
        esqueleto.retrato(96, "quadrado"),
        el("div.r-esq__corpo", {}, [esqueleto.linha(42, "grande"), esqueleto.linha(30, "mini"), el("div.r-esq__etiquetas", {}, [esqueleto.etiqueta(64), esqueleto.etiqueta(52)])]),
      ]),
      recursos ? el("div.r-esq__recursos", {}, repetir(Math.min(recursos, 4), function (i) {
        return el("div.r-esq__recurso", {}, [esqueleto.linha(28 + i * 6, "mini"), esqueleto.bloco(null, { classe: "r-esq__barra" })]);
      })) : null,
      atributos ? el("div.r-esq__atributos", {}, repetir(Math.min(atributos, 9), function () { return esqueleto.retrato(44); })) : null,
      faixa(o.abas || 5),
      secoes(o.secoes || 2, 3),
    ];
  }
  function painelEsq(o) {
    return [
      el("div.r-esq__titulo", {}, [esqueleto.linha(34, "grande"), esqueleto.linha(56, "mini")]),
      o.abas ? faixa(o.abas) : null,
      secoes(o.secoes || quantos(o, { curto: 1, medio: 2, grande: 3 }), o.linhas || 3),
    ];
  }
  function mesa(o) {
    var n = quantos(o, { curto: 2, medio: 4, grande: 6 });
    var barras = o.recursos === undefined ? 2 : o.recursos;
    return [o.abas ? faixa(o.abas) : null, el("div.r-esq__pilha", {}, repetir(n, function (i) {
      return esqueleto.cartao([
        esqueleto.retrato(48, o.retrato === "quadrado" ? "quadrado" : ""),
        el("div.r-esq__corpo", {}, [esqueleto.linha(largura(i) * 0.5, "titulo")].concat(barras ? [el("div.r-esq__recursos.r-esq__recursos--linha", {}, repetir(Math.min(barras, 4), function () { return esqueleto.bloco(null, { classe: "r-esq__barra" }); }))] : [])),
      ], "r-esq__fila");
    }))];
  }
  function retratos(o) {
    var n = quantos(o, { curto: 4, medio: 8, grande: 12 });
    return [el("div.r-esq__miniaturas", {}, repetir(n, function () { return esqueleto.capa(o.proporcao || "1 / 1"); }))];
  }
  function relatorio(o) {
    var grupos = quantos(o, { curto: 1, medio: 3, grande: 4 });
    var linhas = o.linhas || 3;
    return [o.cabeca ? el("div.r-esq__cabeca", {}, [
      esqueleto.retrato(64),
      el("div.r-esq__corpo", {}, [esqueleto.linha(36, "grande"), esqueleto.linha(24, "mini")]),
    ]) : null, el("div.r-esq__pilha", {}, repetir(grupos, function (g) {
      return esqueleto.cartao([esqueleto.linha(largura(g) * 0.4, "titulo")].concat(repetir(linhas, function (k) {
        return el("div.r-esq__opcao", {}, [esqueleto.linha(largura(g, k) * 0.6, "mini"), esqueleto.bloco(null, { classe: "r-esq__controle r-esq__controle--curto" })]);
      })), "r-esq__secao");
    }))];
  }
  function blocos(o) {
    var n = quantos(o, { curto: 2, medio: 3, grande: 5 });
    return [el("div.r-esq__pilha.r-esq__pilha--texto", {}, repetir(n, function (i) { return esqueleto.linha(largura(i) + 24, "mini"); }))];
  }
  var FORMAS = { lista: lista, cartoes: cartoes, icones: icones, ficha: ficha, painel: painelEsq, mesa: mesa, retratos: retratos, relatorio: relatorio, blocos: blocos,
    imagem: function () { return [esqueleto.bloco(null, { classe: "r-esq__imagem" })]; } };

  function compor(forma, opcoes) {
    var f = FORMAS[forma] ? forma : "blocos";
    return el("div.r-esq.r-esq--" + f, { "aria-hidden": "true", inert: "" }, FORMAS[f](opcoes || {}));
  }

  /* ---------- o componente ---------- */
  function pintarPadrao(raiz, info, estilo) {
    if (raiz._rEstilo === estilo) return;
    var m20 = estilo === "modern20";
    var trocando = raiz._rEstilo !== undefined;
    raiz._rEstilo = estilo;
    while (raiz.firstChild) raiz.removeChild(raiz.firstChild);
    if (m20) {
      raiz.classList.add("r-carregando--esqueleto");
      raiz.setAttribute("aria-busy", "true");
      raiz.setAttribute("data-forma", FORMAS[info.opcoes.forma] ? info.opcoes.forma : "blocos");
      raiz.appendChild(el("span.so-leitor", { texto: info.mensagem }));
      raiz.appendChild(compor(info.opcoes.forma, info.opcoes));
      return;
    }
    if (trocando) {
      raiz.classList.remove("r-carregando--esqueleto");
      raiz.removeAttribute("aria-busy");
      raiz.removeAttribute("data-forma");
    }
    raiz.appendChild(el("span.r-carregando__marca", { "aria-hidden": "true" }, [marca(32, { animada: true })]));
    raiz.appendChild(el("p.r-carregando__rotulo", { texto: info.mensagem }));
    raiz.appendChild(el("div.r-barra", { "aria-hidden": "true" }, [el("div.r-barra__preenche")]));
  }

  function construirCarregando(info, estilo) {
    var no;
    if (estilo !== "modern20" && typeof info.opcoes.legado === "function") {
      no = info.opcoes.legado();
      no.classList.add("r-pendente");
      no._rEstilo = estilo;
    } else {
      no = el("div.r-carregando", { role: "status" });
      pintarPadrao(no, info, estilo);
    }
    no._rCarregando = info;
    return no;
  }

  function carregando(mensagem, opcoes) {
    var info = { mensagem: mensagem || "Consultando arquivo", opcoes: opcoes || {}, desde: agoraMs() };
    return construirCarregando(info, estiloAtual());
  }

  /* A troca de estilo chega aqui (interface.js, depois de mudar o
     atributo): cada carregamento à vista adota o estilo novo. */
  function readaptarCarregamentos() {
    var doc = global.document;
    if (!doc || !doc.querySelectorAll) return 0;
    var estilo = estiloAtual();
    var n = 0;
    Array.prototype.forEach.call(doc.querySelectorAll(".r-carregando, .r-pendente, .abertura"), function (no) {
      var info = no._rCarregando;
      if (!info || no._rEstilo === estilo) return;
      n++;
      if (typeof info.pintar === "function") { info.pintar(estilo); no._rEstilo = estilo; return; }
      var proprio = typeof info.opcoes.legado === "function";
      if (proprio) {
        var novo = construirCarregando(info, estilo);
        novo.classList.add("interface-entrou");
        if (no.parentNode) no.parentNode.replaceChild(novo, no);
        return;
      }
      pintarPadrao(no, info, estilo);
    });
    return n;
  }

  /* Chamado por U.trocar ANTES de limpar o nó: se o esqueleto é filho
     direto e já estava à vista, o que entrar no lugar dele aparece com
     uma transição curta. Devolve a função que roda depois de anexar. */
  function antesDeTrocar(no) {
    if (!no || !no.children || estiloAtual() !== "modern20") return null;
    var M = global.RAMAMovimento;
    if (!M || !M.ativo || !M.ativo()) return null;
    var indice = -1, esq = null;
    for (var i = 0; i < no.children.length; i++) {
      var c = no.children[i];
      if (c.classList && c.classList.contains("r-carregando--esqueleto")) { indice = i; esq = c; break; }
    }
    if (!esq || !esq._rCarregando || agoraMs() - esq._rCarregando.desde < ESQ_APARECE_MS) return null;
    return function () {
      var filhos = Array.prototype.slice.call(no.children, indice, indice + 8);
      filhos.forEach(function (f) {
        if (f.classList && (f.classList.contains("r-carregando") || f.classList.contains("r-pendente"))) return;
        M.animar(f, "entrada", [{ opacity: 0 }, { opacity: 1 }], { duracao: M.ms("estado"), curva: M.curva("sair") });
      });
    };
  }

  /* vazio({ titulo, texto, acao, acaoSecundaria }) — cada ação é
     { rotulo, aoClicar }. A secundária existe para as telas que têm dois
     caminhos igualmente legítimos (criar à mão ou trazer da
     biblioteca). */
  function vazio(opcoes) {
    var o = opcoes || {};
    var acoes = [
      o.acao ? el("button.r-botao.r-botao--principal", {
        type: "button", texto: o.acao.rotulo, onclick: o.acao.aoClicar,
      }) : null,
      o.acaoSecundaria ? el("button.r-botao.r-botao--fantasma", {
        type: "button", texto: o.acaoSecundaria.rotulo, onclick: o.acaoSecundaria.aoClicar,
      }) : null,
    ].filter(Boolean);

    return el("div.r-vazio", {}, [
      el("div.r-vazio__marca", {}, [marca(40)]),
      el("p.r-vazio__titulo", { texto: o.titulo || "Nada arquivado" }),
      o.texto ? el("p.r-vazio__texto", { texto: o.texto }) : null,
      acoes.length ? el("div.faixa.faixa--centro", {}, acoes) : null,
    ]);
  }

  function erroDeTela(resposta, aoTentarNovamente) {
    var f = global.RAMAApi.frase(resposta);
    return el("div.r-vazio", {}, [
      el("p.r-vazio__titulo.t-erro", { texto: f.titulo }),
      el("p.r-vazio__texto", { texto: f.texto }),
      aoTentarNovamente ? el("button.r-botao", {
        type: "button", texto: "Tentar novamente", onclick: aoTentarNovamente,
      }) : null,
    ]);
  }

  /* =================================================================
     DESENHOS
     -----------------------------------------------------------------
     A marca do R.A.M.A. é uma ramificação: uma linha que sobe e se
     divide em nós. Nasce do nome do evento que originou as realidades
     das campanhas, e essa é toda a lore que a interface entrega — quem
     não sabe vê um diagrama de arquivo.
     ================================================================= */

  /* marca(tamanho, { animada }) — com `animada` (v6.3, carregamento),
     o tronco cresce, os ramos se abrem e os nós acendem em ordem, como
     um arquivo sendo aberto. Parada, é a mesma marca de sempre; com
     movimento reduzido, a animada também fica parada. */
  function marca(tamanho, opcoes) {
    var s = tamanho || 28;
    var svg = U.svg;
    var animada = !!(opcoes && opcoes.animada);
    return svg("svg", {
      viewBox: "0 0 32 32", width: s, height: s,
      fill: "none", stroke: "currentColor", "stroke-width": "2",
      "stroke-linecap": "square", "aria-hidden": "true", focusable: "false",
      class: animada ? "marca marca--animada" : "marca",
    }, [
      /* o tronco */
      svg("path", { d: "M16 30 L16 18", pathLength: "1", class: "marca__traco" }),
      /* a primeira bifurcação */
      svg("path", { d: "M16 18 L6 10", pathLength: "1", class: "marca__traco" }),
      svg("path", { d: "M16 18 L26 10", pathLength: "1", class: "marca__traco" }),
      /* a segunda, só de um lado — a ramificação não é simétrica */
      svg("path", { d: "M26 10 L26 4", pathLength: "1", class: "marca__traco" }),
      /* os nós */
      svg("rect", { x: "13", y: "27", width: "6", height: "3", fill: "currentColor", stroke: "none", class: "marca__no" }),
      svg("rect", { x: "3", y: "7", width: "6", height: "6", fill: "none", class: "marca__no" }),
      svg("rect", { x: "23", y: "7", width: "6", height: "6", fill: "currentColor", stroke: "none", class: "marca__no" }),
      svg("rect", { x: "24", y: "2", width: "4", height: "4", fill: "none", class: "marca__no" }),
    ]);
  }

  var CAMINHOS = {
    x: "M4 4 L12 12 M12 4 L4 12",
    mais: "M8 3 L8 13 M3 8 L13 8",
    tresPontos: "M4 8 h0.01 M8 8 h0.01 M12 8 h0.01",
    menu: "M2 4 h12 M2 8 h12 M2 12 h12",
    busca: "M7 2 a5 5 0 1 0 0.01 0 M11 11 L14 14",
    ajuda: "M8 1.5 a6.5 6.5 0 1 0 0.01 0 M6.2 6.2 a1.9 1.9 0 1 1 2.6 1.8 c-.6 .3 -.8 .7 -.8 1.4 M8 11.4 v0.6",
    voltar: "M10 3 L5 8 L10 13",
    abaixo: "M3 6 L8 11 L13 6",
    /* A tela inicial de Personagens: mover de lugar e a janela da pasta. */
    esquerda: "M10 3 L5 8 L10 13",
    direita: "M6 3 L11 8 L6 13",
    expandir: "M9.5 2 H14 V6.5 M14 2 L9 7 M6.5 14 H2 V9.5 M2 14 L7 9",
    recolher: "M9 2.5 V7 H13.5 M9 7 L14 2 M7 13.5 V9 H2.5 M7 9 L2 14",
    olho: "M1 8 s3-4 7-4 7 4 7 4 -3 4-7 4-7-4-7-4z M8 6 a2 2 0 1 0 0.01 0",
    olhoFechado: "M2 2 L14 14 M1 8 s3-4 7-4c1 0 2 .2 3 .5 M13 6.5 c1 .8 2 1.5 2 1.5 s-3 4-7 4c-1 0-2-.2-3-.5",
    /* Pontos com comprimento de verdade: com 0,01 eles sumiam em ícone
       pequeno, e o dado virava um quadrado vazio. */
    dado: "M2 2 h12 v12 h-12z M4.5 5 h1.5 M10 5 h1.5 M7.25 8 h1.5 M4.5 11 h1.5 M10 11 h1.5",
    lixeira: "M3 4 h10 M6 4 V2 h4 v2 M5 4 l0.5 10 h5 L11 4",
    baixar: "M8 2 V11 M4 8 L8 12 L12 8 M3 14 h10",
    salvar: "M3 3 h10 v10 h-10z M6 3 v4 h4 V3 M5 13 v-4 h6 v4",
    /* A alça de arrastar: seis pontos com comprimento de verdade, pelo
       mesmo motivo do dado. */
    alca: "M5.25 3.5 h1.5 M9.25 3.5 h1.5 M5.25 8 h1.5 M9.25 8 h1.5 M5.25 12.5 h1.5 M9.25 12.5 h1.5",
    /* Exibição das pastas (v2.35): abas, grade de ícones e a pasta. */
    abas: "M2 6 h12 v8 h-12z M2 6 V3 h4 v3 M7 6 V3 h4 v3",
    grade: "M2 2 h5 v5 h-5z M9 2 h5 v5 h-5z M2 9 h5 v5 h-5z M9 9 h5 v5 h-5z",
    pasta: "M2 4 h4 l1.5 1.5 H14 v8 H2z",
    semPasta: "M2 4 h4 l1.5 1.5 H14 v8 H2z M5 7.5 l6 3.5",
    lateral: "M2 3 h12 v10 h-12z M6 3 v10 M3.4 5.5 h1.2 M3.4 8 h1.2 M3.4 10.5 h1.2",
    /* O que uma criação do Homebrew é, para quem não tem imagem (as
       prévias das pastas): arma, proteção, mochila, item, habilidade,
       ritual, criatura e as peças de regra (classe, origem, clã…). */
    arma: "M6.5 9.5 L13.5 2.5 M13.5 2.5 H11 L4.8 8.7 M13.5 2.5 V5 L7.3 11.2 M4 8 L8 12 M5.5 10.5 L2.5 13.5",
    protecao: "M8 2 L13 4 V8 c0 3 -2.4 4.9 -5 6 c-2.6 -1.1 -5 -3 -5 -6 V4z",
    mochila: "M4 14 V7 a4 4 0 0 1 8 0 V14z M6.5 3 V1.8 h3 V3 M5.8 9.5 h4.4 v2.5 h-4.4z",
    /* As variações do inventário de Ordem (js/ordem/telas/ficha-item.js):
       `arma` é a lâmina e `protecao` é o escudo. */
    armaFogo: "M1.5 5.5 H14.5 V8 H9 L8 9.5 H5.5 L4.5 13 H1.8 L3 8 H1.5z M9.5 5.5 V3.5 H12",
    arco: "M4 1.8 c6.5 1.8 6.5 10.6 0 12.4 M4 1.8 V14.2 M1.5 8 H14 M11.5 5.8 L14 8 L11.5 10.2",
    arremesso: "M8 1.8 L9.8 6.2 L14.2 8 L9.8 9.8 L8 14.2 L6.2 9.8 L1.8 8 L6.2 6.2z M8 7.5 v1",
    alvo: "M8 2.5 a5.5 5.5 0 1 0 0.01 0 M8 1 V5 M8 11 V15 M1 8 H5 M11 8 H15",
    colete: "M5 2 L2.5 4 V7 L4 8 V14 H12 V8 L13.5 7 V4 L11 2 L8 5z M8 5 V14 M5.5 10 h1 M9.5 10 h1",
    municao: "M2.5 14 V6 c0-2 1-3.2 1.5-4 c.5 .8 1.5 2 1.5 4 V14z M6.5 14 V6 c0-2 1-3.2 1.5-4 c.5 .8 1.5 2 1.5 4 V14z M10.5 14 V6 c0-2 1-3.2 1.5-4 c.5 .8 1.5 2 1.5 4 V14z M2.5 11.5 h3 M6.5 11.5 h3 M10.5 11.5 h3",
    consumivel: "M6 2 H10 M6.5 2 V5.5 L3.5 11.5 c-.6 1.3 0 2.5 1.5 2.5 H11 c1.5 0 2.1-1.2 1.5-2.5 L9.5 5.5 V2 M4.6 10 H11.4",
    granada: "M7 6 a4 4 0 1 0 0.01 0 M5.4 6 V3 H8.6 V6 M8.6 3 H12 L13.4 8.5",
    item: "M2.5 5 L8 2.5 L13.5 5 V11 L8 13.5 L2.5 11z M2.5 5 L8 7.5 L13.5 5 M8 7.5 V13.5",
    habilidade: "M8 2 L9.6 6.4 L14 8 L9.6 9.6 L8 14 L6.4 9.6 L2 8 L6.4 6.4z",
    ritual: "M8 1.7 a6.3 6.3 0 1 0 0.01 0 M8 4 L11.6 10.2 H4.4z",
    criatura: "M3 6 L2.5 2 L5.8 4 M13 6 L13.5 2 L10.2 4 M5.8 4 H10.2 M3 6 c0 4.5 2 8 5 8 s5 -3.5 5 -8 M5.6 7.8 h1 M9.4 7.8 h1 M6.5 11 h3",
    estrutura: "M6.5 2 h3 v3 h-3z M8 5 V8 M3 11 V8 H13 V11 M1.5 11 h3 v3 h-3z M6.5 11 h3 v3 h-3z M11.5 11 h3 v3 h-3z M8 8 V11",
    /* Personalizar o tema (v2.36). */
    lapis: "M10.5 2.5 l3 3 L5.5 13.5 H2.5 v-3z M9 4 l3 3",
    /* Menu do agente e feedback. */
    perfil: "M8 2.5 a2.75 2.75 0 1 0 0.01 0 M3 14 c0-3 2.2-5 5-5 s5 2 5 5",
    /* Sobre o R.A.M.A.: a ficha de identificação. */
    cracha: "M2 4 h12 v10 h-12z M6.5 4 V2 h3 V4 M5.5 7.5 a1.4 1.4 0 1 0 0.01 0 M3.8 12 c0-1.6 .7-2.2 1.7-2.2 s1.7 .6 1.7 2.2 M9.5 8.5 h2.5 M9.5 11 h2.5",
    tela: "M2 3 h12 v10 h-12z M4 6 h8 M4 8.5 h8 M4 11 h8",
    sair: "M9 2 H3 v12 h6 M7 8 h7 M11 5 l3 3 -3 3",
    console: "M2 3 h12 v10 h-12z M4.5 6 L6.5 8 L4.5 10 M8 10 h3.5",
    balao: "M2 3 h12 v8 h-7 l-3 3 v-3 h-2z M5 6 h6 M5 8.5 h4",
    lampada: "M8 2 a4 4 0 0 0 -2.5 7.1 V11 h5 V9.1 A4 4 0 0 0 8 2z M6 13.5 h4",
    inseto: "M5 6.5 h6 v4.5 a3 3 0 0 1 -6 0z M6 6.5 a2 2 0 0 1 4 0 M8 6.5 v7 M2 9 h3 M11 9 h3 M2.5 13 l2.5 -1.5 M13.5 13 l-2.5 -1.5 M3 4.5 l2 1.5 M13 4.5 l-2 1.5",
    certo: "M2.5 8.5 L6 12 L13.5 4",
    /* A biblioteca de Homebrew: o estado de cada criação e as ferramentas
       do gerenciador. */
    estrela: "M8 1.8 L9.9 5.9 L14.3 6.4 L11 9.4 L11.9 13.8 L8 11.6 L4.1 13.8 L5 9.4 L1.7 6.4 L6.1 5.9z",
    cadeado: "M3.5 7 h9 v6.5 h-9z M5.5 7 V5 a2.5 2.5 0 0 1 5 0 V7 M8 9.5 v1.6",
    globo: "M8 1.8 a6.2 6.2 0 1 0 0.01 0 M1.8 8 H14.2 M8 1.8 c-3.4 3.8 -3.4 8.6 0 12.4 M8 1.8 c3.4 3.8 3.4 8.6 0 12.4",
    indisponivel: "M8 1.8 a6.2 6.2 0 1 0 0.01 0 M3.7 3.7 L12.3 12.3",
    lista: "M5.5 3.5 H14 M5.5 8 H14 M5.5 12.5 H14 M2 3.5 h1.2 M2 8 h1.2 M2 12.5 h1.2",
    ordenar: "M4.5 2.5 V13 M2 10.5 L4.5 13 L7 10.5 M9 3.5 h5 M9 7 h3.8 M9 10.5 h2.6",
    filtro: "M2 3 H14 L9.5 8.5 V13 L6.5 11.5 V8.5z",
    mover: "M2 4 h4 l1.5 1.5 H14 v8 H2z M5 9.5 h5.5 M8.5 7.5 l2 2 -2 2",
    pastaMais: "M2 4 h4 l1.5 1.5 H14 v8 H2z M8 7.3 v4.4 M5.8 9.5 h4.4",
    subir: "M8 13 V3.5 M4 7.5 L8 3.5 L12 7.5",
    descer: "M8 3 V12.5 M4 8.5 L8 12.5 L12 8.5",
    selecionar: "M2 2 h12 v12 h-12z M4.8 8.2 L7 10.5 L11.2 5.5",
    arquivo: "M2 3 h12 v10 h-12z M2 8 h12 M6.5 5.5 h3 M6.5 10.5 h3",
    copiar: "M5.5 5.5 h8 v8 h-8z M3 10.5 H2.5 v-8 h8 V3",
    exportar: "M8 11 V2.5 M4 6 L8 2 L12 6 M3 14 h10",
    atualizar: "M13.5 8 a5.5 5.5 0 1 1 -1.6 -3.9 M12.5 1.5 V4.6 H9.4",
  };

  function simbolo(nome, tamanho) {
    var d = CAMINHOS[nome] || CAMINHOS.mais;
    var s = tamanho || 16;
    return U.svg("svg", {
      viewBox: "0 0 16 16", width: s, height: s,
      fill: "none", stroke: "currentColor", "stroke-width": "1.5",
      "stroke-linecap": "square", "aria-hidden": "true", focusable: "false",
    }, [U.svg("path", { d: d })]);
  }

  /* =================================================================
     CONTROLE DE NÚMERO
     -----------------------------------------------------------------
     passo({ valor, minimo, maximo, aoMudar, rotulo })
     Botão para mais e para menos, e o campo aceita digitação direta —
     tirar 7 de PV de uma vez não deve custar sete cliques.
     aoMudar(valor, { digitado }): `digitado` é true quando o número veio
     do campo (um total que a pessoa estabeleceu) e mudou; os botões e as
     setas são ajuste relativo. A Progressão distingue os dois ao
     desfazer uma compra (RAMAProgressao.marcarTotal).
     ================================================================= */

  function passo(opcoes) {
    var o = opcoes || {};
    var minimo = o.minimo === undefined ? -9999 : o.minimo;
    var maximo = o.maximo === undefined ? 999999 : o.maximo;
    var valor = U.limitar(U.inteiro(o.valor, 0), minimo, maximo);

    var campo = el("input.r-passo__valor", {
      type: "text",
      inputmode: "numeric",
      value: String(valor),
      "aria-label": o.rotulo || "Valor",
    });

    function aplicar(novo, avisar, digitado) {
      /* v9.19.1: `vazioVale` — campo apagado vale esse número (os
         temporários: vazio é 0), em vez de voltar ao valor anterior. */
      if (o.vazioVale !== undefined && String(novo).trim() === "") novo = o.vazioVale;
      var v = U.limitar(U.inteiro(novo, valor), minimo, maximo);
      var antes = valor;
      valor = v;
      campo.value = String(v);
      atualizarBotoes();
      if (avisar !== false && o.aoMudar) o.aoMudar(v, { digitado: !!digitado && v !== antes });
    }

    var menos = el("button.r-passo__botao", {
      type: "button", texto: "−", "aria-label": "Diminuir " + (o.rotulo || ""),
      onclick: function () { aplicar(valor - 1); },
    });

    var mais = el("button.r-passo__botao", {
      type: "button", texto: "+", "aria-label": "Aumentar " + (o.rotulo || ""),
      onclick: function () { aplicar(valor + 1); },
    });

    function atualizarBotoes() {
      menos.disabled = valor <= minimo;
      mais.disabled = valor >= maximo;
    }

    /* Só confirma ao sair do campo ou no Enter: aplicar a cada tecla
       transformaria "12" em 1 e depois 12, disparando duas gravações. */
    campo.addEventListener("blur", function () { aplicar(campo.value, true, true); });
    campo.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); aplicar(campo.value, true, true); campo.blur(); }
      if (ev.key === "ArrowUp") { ev.preventDefault(); aplicar(valor + 1); }
      if (ev.key === "ArrowDown") { ev.preventDefault(); aplicar(valor - 1); }
    });

    atualizarBotoes();

    var raiz = el("div.r-passo", {}, [menos, campo, mais]);
    raiz.definir = function (v) { aplicar(v, false); };
    raiz.valor = function () { return valor; };
    return raiz;
  }

  /* =================================================================
     CAMPO ROTULADO
     ================================================================= */

  /* campo({ rotulo, valor, tipo, aoMudar, ajuda, ... }) → .r-campo */
  function campo(opcoes) {
    var o = opcoes || {};
    var idCampo = o.id || ("c-" + U.uuid().slice(0, 8));

    var entrada;
    if (o.tipo === "area") {
      entrada = el("textarea.r-area", { id: idCampo, rows: o.linhas || 4, maxlength: o.limite || 20000 });
      entrada.value = U.texto(o.valor);
    } else if (o.tipo === "selecao") {
      entrada = el("select.r-selecao", { id: idCampo });
      (o.opcoes || []).forEach(function (op) {
        entrada.appendChild(el("option", { value: op.valor, texto: op.rotulo, selected: String(op.valor) === String(o.valor) }));
      });
    } else {
      entrada = el("input.r-entrada", {
        id: idCampo,
        type: o.tipo === "numero" ? "text" : (o.tipo || "text"),
        inputmode: o.tipo === "numero" ? "numeric" : null,
        class: o.tipo === "numero" ? "r-entrada--numero" : "",
        maxlength: o.limite || 200,
        placeholder: o.dica || null,
        autocomplete: o.autocomplete || null,
      });
      entrada.value = U.texto(o.valor);
    }

    if (o.desabilitado) entrada.disabled = true;

    var ajuda = el("p.r-ajuda", { texto: o.ajuda || "", hidden: !o.ajuda });

    if (o.aoMudar) {
      var evento = o.aoDigitar ? "input" : "change";
      entrada.addEventListener(evento, function () { o.aoMudar(entrada.value, entrada); });
    }

    var raiz = el("div.r-campo", {}, [
      el("label", { for: idCampo, texto: o.rotulo || "" }),
      entrada,
      ajuda,
    ]);

    raiz.entrada = entrada;
    raiz.marcarErro = function (mensagem) {
      entrada.classList.toggle("r-entrada--erro", !!mensagem);
      entrada.classList.toggle("r-area--erro", !!mensagem && o.tipo === "area");
      entrada.setAttribute("aria-invalid", mensagem ? "true" : "false");
      ajuda.textContent = mensagem || o.ajuda || "";
      ajuda.classList.toggle("r-ajuda--erro", !!mensagem);
      ajuda.hidden = !mensagem && !o.ajuda;
    };
    return raiz;
  }

  /* =================================================================
     RECOLHÍVEL
     -----------------------------------------------------------------
     Por padrão só o nome aparece; o resto abre no clique. Um inventário
     de vinte itens mostrando tudo o tempo todo vira uma parede em que
     ninguém acha nada.

     É montado com <details>/<summary> de propósito. O navegador já dá
     de graça o que teríamos de reconstruir à mão e provavelmente errar:
     foco por teclado, Enter e Espaço para abrir, estado exposto para
     leitor de tela e busca do navegador encontrando texto fechado. O
     aria-expanded vai junto porque nem todo leitor de tela antigo lê o
     estado nativo do <details>.

     recolhivel({ titulo, extra, conteudo, aberto, acoes, topo })
     ================================================================= */

  function recolhivel(opcoes) {
    var o = opcoes || {};

    var seta = el("span.recolhivel__seta", { "aria-hidden": "true" });

    /* Com `subtitulo`, o título ganha uma segunda linha logo abaixo (os
       dados de um item, por exemplo). Sem ele, título e `extra` dividem
       uma linha só — e num cartão estreito o extra comia o título. */
    var resumo = el("summary.recolhivel__topo", { class: [o.subtitulo ? "recolhivel__topo--empilhado" : "", o.topo ? "recolhivel__topo--com-extra" : ""].filter(Boolean).join(" ") }, [
      seta,
      /* `antes` (v6.11): uma miniatura decorativa ao lado do nome (o
         símbolo do ritual). */
      o.antes ? el("span.recolhivel__antes", {}, [o.antes]) : null,
      o.subtitulo
        ? el("span.recolhivel__cabeca", {}, [
            el("span.recolhivel__titulo", { texto: o.titulo || "" }),
            el("span.recolhivel__subtitulo", {}, o.subtitulo),
          ])
        : el("span.recolhivel__titulo", { texto: o.titulo || "" }),
      o.extra ? el("span.recolhivel__extra", { texto: o.extra }) : null,
    ]);

    var caixa = el("details.recolhivel", { open: !!o.aberto, class: o.classe || "" }, [
      resumo,
      el("div.recolhivel__corpo", {}, o.conteudo),
    ]);

    /* `topo` (v5.2): controles que ficam no cabeçalho, à direita do nome,
       com o cartão aberto ou fechado — as rolagens de um ritual. O
       clique neles não abre nem fecha o cartão; em tela estreita, a área
       desce para uma linha própria dentro do cabeçalho. */
    if (o.topo) resumo.appendChild(el("span.recolhivel__topo-extra", {
      onclick: function (ev) { ev.preventDefault(); ev.stopPropagation(); },
    }, [o.topo]));

    /* As ações ficam FORA do <summary>: um botão dentro dele seria
       ativado junto com a abertura, e "Excluir" não pode disparar
       porque alguém quis só olhar o item. */
    if (o.acoes) resumo.appendChild(el("span.recolhivel__acoes", {
      onclick: function (ev) { ev.preventDefault(); ev.stopPropagation(); },
    }, o.acoes));

    /* A alça de arrastar (js/arrastar.js) vai na frente de tudo, pelo
       mesmo motivo das ações: segurá-la não pode abrir o cartão. */
    if (o.alca) resumo.insertBefore(el("span.recolhivel__alca", {
      onclick: function (ev) { ev.preventDefault(); ev.stopPropagation(); },
    }, [o.alca]), resumo.firstChild);

    resumo.setAttribute("aria-expanded", String(!!o.aberto));
    caixa.addEventListener("toggle", function () {
      resumo.setAttribute("aria-expanded", String(caixa.open));
      if (o.aoAlternar) o.aoAlternar(caixa.open);
    });

    if (!o.faixa) return caixa;

    /* A FAIXA QUE NÃO SE RECOLHE
       -----------------------------------------------------------------
       Alguma coisa precisa continuar à vista com o cartão fechado: os
       botões de Ataque e Dano de uma arma, as versões de dano de um
       ritual. São as ações mais repetidas de uma sessão, e abrir o
       cartão para alcançá-las é um clique a mais em toda rolagem.

       Ela fica FORA do <details>, e não pendurada dentro dele. É a
       parte que não é óbvia: um <details> fechado esconde TUDO o que
       não é o <summary>, inclusive o que for acrescentado depois. Uma
       faixa dentro dele existe, ocupa espaço no cálculo de quem
       pergunta, e não é pintada — que é o pior dos mundos, porque
       parece funcionar em código e some na tela.

       Então o recolhível vira o miolo de uma caixa, e a caixa é que
       carrega a borda. Visualmente é o mesmo cartão. */
    return el("div.recolhivel-faixa", { class: o.classe || "" }, [caixa, o.faixa]);
  }

  /* =================================================================
     SELETOR DE COR
     -----------------------------------------------------------------
     Uma paleta fechada, mais um campo hexadecimal validado. A cor
     escolhida NUNCA vira CSS por concatenação de texto: ela passa por
     RAMAHabilidades.corValida() e só depois é aplicada por
     style.setProperty, que trata o valor como valor e não como
     declaração.
     ================================================================= */

  function seletorDeCor(opcoes) {
    var o = opcoes || {};
    var H = global.RAMAHabilidades;
    var atual = H.corValida(o.valor);

    var amostras = el("div.cores");

    function pintar() {
      U.trocar(amostras, H.CORES.map(function (c) {
        var escolhida = H.corValida(c.valor) === atual;
        var botao = el("button.cor", {
          type: "button",
          "aria-label": c.nome,
          "aria-pressed": String(escolhida),
          title: c.nome,
          class: c.valor ? "" : "cor--nenhuma",
          onclick: function () { atual = H.corValida(c.valor); pintar(); if (o.aoMudar) o.aoMudar(atual); },
        });
        if (c.valor) botao.style.setProperty("--cor-escolhida", c.valor);
        return botao;
      }));
    }

    pintar();

    var manual = campo({
      rotulo: "Cor personalizada", valor: atual, limite: 7,
      ajuda: "Hexadecimal, como #A33B3B. Em branco, sem cor.",
      aoMudar: function (v, entrada) {
        var limpa = H.corValida(v);
        if (v && !limpa) {
          entrada.value = atual;
          avisoErro("Use um hexadecimal como #A33B3B.");
          return;
        }
        atual = limpa;
        entrada.value = limpa;
        pintar();
        if (o.aoMudar) o.aoMudar(atual);
      },
    });

    return el("div.r-campo", {}, [
      el("span.r-rotulo", { texto: o.rotulo || "Cor" }),
      amostras,
      manual,
    ]);
  }

  /* =================================================================
     SELETOR DE ORDEM
     -----------------------------------------------------------------
     Um <select> nativo e rotulado: funciona com teclado e leitor de tela
     sem nenhum código a mais, e no celular abre o seletor do sistema.
     ================================================================= */

  var ROTULOS_DE_ORDEM = {
    personalizada: "Personalizada",
    adicao: "Ordem de adição",
    az: "A–Z",
    za: "Z–A",
  };

  function seletorDeOrdem(opcoes) {
    var o = opcoes || {};
    var atual = U.modoDeOrdem(o.valor);
    var id = "ordem-" + U.uuid().slice(0, 8);
    var select = el("select.r-selecao.ordenacao__selecao", {
      id: id,
      onchange: function (ev) { if (o.aoMudar) o.aoMudar(U.modoDeOrdem(ev.target.value)); },
    }, U.MODOS_DE_ORDEM.map(function (m) {
      return el("option", { value: m, texto: ROTULOS_DE_ORDEM[m], selected: m === atual });
    }));
    return el("span.ordenacao", {}, [
      el("label.ordenacao__rotulo", { for: id, texto: o.rotulo || "Ordem" }),
      select,
    ]);
  }

  /* =================================================================
     ETIQUETA COLORIDA
     -----------------------------------------------------------------
     A etiqueta abaixo do nome ("ENERGIA" em roxo). É só apresentação:
     nenhuma regra lê o texto. O texto entra por textContent e a cor por
     style.setProperty, depois de validada — nada vira HTML ou CSS.
     ================================================================= */

  function etiquetaColorida(etiqueta) {
    var e = U.normalizarEtiqueta(etiqueta);
    if (!e) return null;
    var no = el("span.etiqueta-cor", { texto: e.texto });
    no.style.setProperty("background-color", e.cor);
    no.style.setProperty("color", U.corDoTextoSobre(e.cor));
    return no;
  }

  /* O campo do editor: texto, paleta, cor personalizada e prévia.
     `aoMudar` recebe a etiqueta normalizada, ou null quando o texto está
     vazio. */
  function campoEtiqueta(opcoes) {
    var o = opcoes || {};
    var inicial = U.normalizarEtiqueta(o.valor);
    var texto = inicial ? inicial.texto : "";
    var cor = inicial ? inicial.cor : U.ETIQUETA_COR_PADRAO;
    var idTexto = "etq-" + U.uuid().slice(0, 8);

    var previa = el("div.campo-etiqueta__previa", { "aria-live": "polite" });
    var amostras = el("div.cores", { role: "group", "aria-label": "Cor da etiqueta" });

    function atual() { return U.normalizarEtiqueta({ texto: texto, cor: cor }); }

    function avisar() { if (o.aoMudar) o.aoMudar(atual()); }

    function pintarPrevia() {
      var e = atual();
      U.trocar(previa, e
        ? [el("span.t-mini", { texto: "Prévia:" }), etiquetaColorida(e)]
        : [el("span.t-mini", { texto: "Sem etiqueta. Escreva um texto para ela aparecer abaixo do nome." })]);
    }

    function pintarAmostras() {
      U.trocar(amostras, U.CORES_ETIQUETA.map(function (c) {
        var escolhida = c.valor === cor;
        var botao = el("button.cor", {
          type: "button",
          "aria-label": "Etiqueta " + c.nome.toLowerCase(),
          "aria-pressed": String(escolhida),
          title: c.nome,
          onclick: function () {
            cor = c.valor;
            seletor.value = cor.toLowerCase();
            pintarAmostras(); pintarPrevia(); avisar();
          },
        });
        botao.style.setProperty("--cor-escolhida", c.valor);
        return botao;
      }));
    }

    var entrada = el("input.r-entrada", {
      id: idTexto, type: "text", maxlength: U.ETIQUETA_LIMITE, value: texto,
      placeholder: "Ex.: Energia",
      oninput: function (ev) { texto = ev.target.value; pintarPrevia(); avisar(); },
    });

    var seletor = el("input.campo-etiqueta__seletor", {
      type: "color", value: cor.toLowerCase(), "aria-label": "Cor personalizada da etiqueta",
      oninput: function (ev) {
        var limpa = U.corDeEtiqueta(ev.target.value);
        if (!limpa) return;
        cor = limpa;
        pintarAmostras(); pintarPrevia(); avisar();
      },
    });

    pintarAmostras();
    pintarPrevia();

    return el("div.r-campo.campo-etiqueta", {}, [
      el("label", { for: idTexto, texto: o.rotulo || "Etiqueta" }),
      entrada,
      el("div.campo-etiqueta__cores", {}, [
        amostras,
        el("label.campo-etiqueta__personalizada", {}, [seletor, el("span.t-mini", { texto: "Outra cor" })]),
      ]),
      previa,
      el("p.r-ajuda", {
        texto: o.ajuda || "Opcional, até " + U.ETIQUETA_LIMITE + " caracteres. Só identificação visual: não muda elemento, categoria nem nenhuma regra.",
      }),
    ]);
  }

  /* =================================================================
     PAINEL
     ================================================================= */

  function painel(titulo, conteudo, opcoes) {
    var o = opcoes || {};
    return el("section.r-painel", { class: o.classe || "" }, [
      titulo ? el("h2.r-painel__titulo", { texto: titulo }) : null,
      o.acoes ? el("div.r-painel__acoes", {}, o.acoes) : null,
      conteudo,
    ]);
  }

  global.RAMAUI = {
    aviso: aviso,
    avisoOk: avisoOk,
    avisoErro: avisoErro,
    avisoAtencao: avisoAtencao,
    avisoDeFalha: avisoDeFalha,
    avisoDeGesto: avisoDeGesto,
    avisoDeRepetida: avisoDeRepetida,
    conferir: conferir,
    janelaAberta: janelaAberta,
    recado: recado,
    edicao: edicao,
    janelaDeRegistro: janelaDeRegistro,
    avisoDeGuardado: avisoDeGuardado,
    modal: modal,
    quandoSemModais: quandoSemModais,
    confirmar: confirmar,
    criacaoDeFicha: criacaoDeFicha,
    pedirTexto: pedirTexto,
    menu: menu,
    ocupar: ocupar,
    indicador: indicador,
    carregando: carregando,
    esqueleto: {
      linha: esqueleto.linha, bloco: esqueleto.bloco, retrato: esqueleto.retrato,
      capa: esqueleto.capa, etiqueta: esqueleto.etiqueta, cartao: esqueleto.cartao,
      compor: compor, formas: Object.keys(FORMAS), ficha: FICHAS,
    },
    readaptarCarregamentos: readaptarCarregamentos,
    _antesDeTrocar: antesDeTrocar,
    vazio: vazio,
    erroDeTela: erroDeTela,
    marca: marca,
    simbolo: simbolo,
    passo: passo,
    campo: campo,
    painel: painel,
    recolhivel: recolhivel,
    seletorDeCor: seletorDeCor,
    etiquetaColorida: etiquetaColorida,
    seletorDeOrdem: seletorDeOrdem,
    ROTULOS_DE_ORDEM: ROTULOS_DE_ORDEM,
    campoEtiqueta: campoEtiqueta,
  };
})(window);
