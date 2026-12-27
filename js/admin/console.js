/* =====================================================================
   R.A.M.A. — o console administrativo
   ---------------------------------------------------------------------
   A tela dos comandos. A gramática (ajuda, sugestões, validação) é de
   js/admin/comandos.js; quem autoriza e executa é backend/Admin.gs. Aqui
   não há decisão de permissão nenhuma.

   O QUE FICA SÓ NA MEMÓRIA DESTA PÁGINA
     a chave da elevação, as senhas enquanto são digitadas, o código gerado e
     o histórico de comandos. Nada disto vai ao armazenamento do navegador:
     recarregar a página pede a senha administrativa de novo.

   OS MODOS DA ENTRADA
     fechado     pede a senha administrativa
     livre       comandos, com sugestões
     segredo     senha ou código: campo protegido, fora do histórico
     confirmar   espera "sim" (ou a palavra que o servidor pediu)

   UMA RESPOSTA QUE NÃO CHEGOU não é um erro: o servidor pode ter feito. O
   console pergunta como a MESMA operação terminou e, se for o caso, repete a
   mesma — nunca cria outra.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;
  var C = global.RAMAAdminComandos;

  var MAX_LINHAS = 600;
  var MAX_HISTORICO = 100;
  var ESPERA_SUGESTAO_MS = 250;
  var SEM_RESPOSTA = { prazo: true, sem_conexao: true, servidor_falhou: true, sem_resposta: true };

  var chave = null;          /* a elevação */
  var vence = 0;
  var relogio = 0;
  var modo = "fechado";
  var ocupado = false;
  var responder = null;      /* quem espera o segredo ou a confirmação */
  var historico = [];
  var posicao = -1;          /* no histórico; -1 = o rascunho */
  var rascunho = "";
  var ultimaConsulta = null; /* para /mais */
  var pendente = null;       /* a operação sem resposta */
  var rotina = null;         /* { id, parar } */
  var consultaLonga = null;  /* { parar } */
  var remotos = {};          /* tipo → respostas já autorizadas */
  var nos = {};

  /* =================================================================
     A TELA
     ================================================================= */

  function montar(alvo) {
    nos.tempo = el("span.console-adm__tempo");
    nos.saida = el("div.console-adm__saida", { role: "log", "aria-live": "polite", "aria-label": "Respostas do console", tabindex: "0", onscroll: function () { if (noFim()) nos.novas.hidden = true; } });
    nos.novas = el("button.console-adm__novas", { type: "button", hidden: true, texto: "Mensagens novas ↓", onclick: function () { irParaOFim(); } });
    nos.cartao = el("div.console-adm__cartao", { hidden: true, role: "group", "aria-label": "Código gerado" });
    nos.opcoes = el("ul.console-adm__opcoes", { id: "console-opcoes", role: "listbox", "aria-label": "Sugestões" });
    nos.dica = el("div.console-adm__dica", { id: "console-dica", role: "status" });
    nos.caixa = el("div.console-adm__caixa", { hidden: true }, [nos.dica, nos.opcoes]);
    nos.fantasma = el("div.console-adm__fantasma", { "aria-hidden": "true" });
    nos.entrada = el("input.console-adm__entrada", {
      type: "text", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", enterkeyhint: "send",
      role: "combobox", "aria-label": "Comando", "aria-autocomplete": "list", "aria-expanded": "false", "aria-controls": "console-opcoes", "aria-describedby": "console-dica",
      oninput: aoDigitar, onkeydown: aoTeclar, onscroll: pintar, onclick: aoMoverCursor,
      onkeyup: function (ev) { if (/^(ArrowLeft|ArrowRight|Home|End)$/.test(ev.key)) aoMoverCursor(); },
    });
    /* "one-time-code": o navegador não se oferece para guardar. */
    nos.segredo = el("input.console-adm__entrada.console-adm__entrada--segredo", {
      type: "password", autocomplete: "one-time-code", autocapitalize: "off", spellcheck: "false", enterkeyhint: "go", hidden: true, maxlength: 200, onkeydown: aoTeclar,
    });
    nos.rotulo = el("span.console-adm__rotulo", { hidden: true, id: "console-rotulo" });
    nos.mostrar = el("button.console-adm__botao", { type: "button", hidden: true, "aria-pressed": "false", texto: "Mostrar", onclick: alternarMostrar });
    nos.completar = el("button.console-adm__botao.console-adm__botao--toque", { type: "button", texto: "Completar", onclick: function () { completar(1); } });
    nos.enviar = el("button.console-adm__botao.console-adm__botao--enviar", { type: "button", texto: "Enviar", onclick: function () { enviar(); } });
    nos.sim = el("button.console-adm__botao.console-adm__botao--perigo", { type: "button", hidden: true, onclick: function () { responderCom(true); } });
    nos.nao = el("button.console-adm__botao", { type: "button", hidden: true, texto: "Cancelar", onclick: function () { cancelarEntrada(); } });
    /* Tocar num botão não fecha o teclado do celular. */
    [nos.completar, nos.enviar, nos.mostrar].forEach(function (b) { b.addEventListener("pointerdown", function (ev) { ev.preventDefault(); }); });

    nos.ajuda = el("button.console-adm__botao", { type: "button", texto: "Ajuda", onclick: function () { if (modo === "livre") rodar("/help"); } });
    nos.bloquear = el("button.console-adm__botao", { type: "button", texto: "Bloquear", title: "Bloquear o console sem sair da conta", onclick: function () { bloquear(); } });
    nos.raiz = el("section.console-adm", { "aria-labelledby": "console-titulo" }, [
      el("header.console-adm__topo", {}, [
        el("div.console-adm__frente", {}, [
          el("h1.console-adm__titulo", { id: "console-titulo", texto: "Console administrativo" }),
          /* “Atualizando…” (js/ui.js): no canto da tela ele cobriria o comando. */
          el("span.console-adm__atividade", { dataset: { seloDeAtividade: "" } }),
        ]), nos.tempo,
        nos.ajuda, nos.bloquear,
      ]),
      nos.saida, nos.novas, nos.cartao,
      el("div.console-adm__base", {}, [
        nos.caixa,
        el("div.console-adm__linha", {}, [
          nos.rotulo, el("div.console-adm__campo", {}, [nos.fantasma, nos.entrada, nos.segredo]),
          nos.mostrar, nos.nao, nos.sim, nos.completar, nos.enviar,
        ]),
      ]),
    ]);
    U.trocar(alvo, nos.raiz);
    seguirTeclado();
    pedirSenhaAdministrativa();
  }

  /* O teclado virtual não encolhe a página: o console passa a ocupar só o
     que sobrou à vista, com a entrada logo acima das teclas. */
  function seguirTeclado() {
    var v = global.visualViewport;
    if (!v) return;
    function ajustar() {
      var aberto = global.innerHeight - v.height > 140;
      nos.raiz.classList.toggle("console-adm--teclado", aberto);
      nos.raiz.style.setProperty("--visto-topo", Math.round(v.offsetTop) + "px");
      nos.raiz.style.setProperty("--visto-altura", Math.round(v.height) + "px");
      if (aberto) irParaOFim();
    }
    v.addEventListener("resize", ajustar);
    v.addEventListener("scroll", ajustar);
  }

  /* ---------- saída ---------- */

  function noFim() { return nos.saida.scrollHeight - nos.saida.scrollTop - nos.saida.clientHeight < 28; }
  function irParaOFim() { nos.saida.scrollTop = nos.saida.scrollHeight; nos.novas.hidden = true; }

  /* As datas chegam em ISO e aparecem no horário de quem lê. */
  function comDatas(t) {
    return String(t).replace(/\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?Z/g, function (iso) {
      var d = new Date(iso);
      return isNaN(d.getTime()) ? iso : d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    });
  }

  /* Texto puro, sempre: nomes e observações vêm de outras pessoas. Quem
     estava lendo mais acima continua onde está. */
  function dizer(t, tom, opcoes) {
    var o = opcoes || {};
    var segue = noFim() || o.seguir;
    var linha = el("div.console-adm__msg", { class: tom ? "console-adm__msg--" + tom : null });
    var corpo = comDatas(t);
    if (o.comando || o.aoClicar) {
      linha.appendChild(el("button.console-adm__acao", {
        type: "button", texto: corpo, title: o.comando ? "Preencher " + o.comando : null,
        onclick: o.aoClicar || function () { preencher(o.comando); },
      }));
    } else linha.textContent = corpo;
    nos.saida.appendChild(linha);
    while (nos.saida.childNodes.length > MAX_LINHAS) nos.saida.removeChild(nos.saida.firstChild);
    if (segue) irParaOFim(); else nos.novas.hidden = false;
    return linha;
  }
  function dizerLinhas(linhas) { (linhas || []).forEach(function (l) { dizer(l.t, l.tom, { comando: l.comando }); }); }
  function falhou(r) {
    var texto = r && r.mensagem;
    if (!texto) { var f = global.RAMAApi.frase(r); texto = f.texto; }
    dizer(texto, r && r.erro === "nada_a_fazer" ? "" : "erro");
    dizerLinhas(r && r.linhas);
  }
  function preencher(comando) {
    if (modo !== "livre") return;
    nos.entrada.value = comando;
    nos.entrada.focus();
    nos.entrada.setSelectionRange(comando.length, comando.length);
    aoDigitar();
  }

  /* =================================================================
     O SERVIDOR
     ================================================================= */

  async function chamar(acao, dados, opcoes) {
    var r = await global.RAMAApi.post(Object.assign({ acao: acao, adminChave: chave || "" }, dados || {}), opcoes);
    if (r && r.painel) marcarTempo(r.painel.restaMs);
    if (r && r.erro === "admin_bloqueado" && modo !== "fechado") fecharLocal(r.mensagem);
    return r || { ok: false, erro: "sem_resposta" };
  }
  function semResposta(r) { return !r.ok && !r.mensagem && !!SEM_RESPOSTA[r.erro]; }

  function marcarTempo(ms) {
    vence = Date.now() + (Number(ms) || 0);
    clearTimeout(relogio);
    mostrarTempo();
  }
  /* Só o relógio desta página: nenhuma pergunta ao servidor. */
  function mostrarTempo() {
    if (!chave) { nos.tempo.textContent = ""; return; }
    var falta = vence - Date.now();
    if (falta <= 0) { fecharLocal("O console bloqueou depois de um tempo sem uso."); return; }
    nos.tempo.textContent = "bloqueia em " + Math.ceil(falta / 60000) + " min";
    relogio = setTimeout(mostrarTempo, Math.min(falta + 200, 30000));
  }

  /* =================================================================
     ABRIR E BLOQUEAR
     ================================================================= */

  async function pedirSenhaAdministrativa(aviso) {
    definirModo("fechado");
    dizer(aviso || "Console bloqueado. Digite a senha administrativa para continuar.", aviso ? "aviso" : "fraco");
    while (modo === "fechado") {
      var senha = await pedirSegredo("Senha administrativa", true);
      if (senha === null) continue;
      travar(true);
      var r = await global.RAMAApi.post({ acao: "admin_entrar", senha: senha });
      senha = null;
      travar(false);
      if (r && r.ok) {
        chave = r.dados.chave;
        marcarTempo(r.dados.restaMs);
        definirModo("livre");
        dizer("Console aberto. /help lista os comandos.", "sucesso", { comando: "/help" });
        nos.entrada.focus();
        rotinasPendentes();
        return;
      }
      falhou(r);
    }
  }

  /* O que ficou no meio aparece ao abrir, uma vez. */
  async function rotinasPendentes() {
    var r = await chamar("admin_consultar", { comando: "rotina.listar", args: {} }, { segundoPlano: true });
    if (r.ok && r.linhas.length > 1) dizerLinhas(r.linhas);
  }

  async function bloquear() {
    if (!chave) return;
    var antiga = chave;
    fecharLocal("Console bloqueado.");
    var r = await global.RAMAApi.post({ acao: "admin_sair", adminChave: antiga });
    if (!r || !r.ok) dizer("O servidor não confirmou o bloqueio. A chave saiu desta página e vence sozinha em até 15 minutos.", "aviso");
  }

  /* Some da tela tudo o que o servidor devolveu. A auditoria fica lá. */
  function fecharLocal(aviso) {
    chave = null;
    clearTimeout(relogio);
    nos.tempo.textContent = "";
    remotos = {};
    ultimaConsulta = null;
    pendente = null;
    if (rotina) rotina.parar = true;
    if (consultaLonga) consultaLonga.parar = true;
    esconderCodigo();
    nos.entrada.value = "";
    U.limpar(nos.saida);
    var espera = responder;
    responder = null;
    if (espera) espera(null);
    pedirSenhaAdministrativa(aviso);
  }

  /* =================================================================
     A ENTRADA
     ================================================================= */

  function por(no, filhos) {
    U.limpar(no);
    filhos.forEach(function (f) { if (f) no.appendChild(f); });
  }

  function definirModo(novo) {
    modo = novo;
    var protegido = novo === "fechado" || novo === "segredo";
    nos.entrada.hidden = protegido;
    nos.fantasma.hidden = protegido;
    nos.segredo.hidden = !protegido;
    nos.mostrar.hidden = !protegido;
    nos.sim.hidden = novo !== "confirmar";
    nos.nao.hidden = novo !== "confirmar" && novo !== "segredo";
    nos.completar.hidden = novo !== "livre";
    nos.bloquear.hidden = nos.ajuda.hidden = novo === "fechado";
    if (novo === "livre") { nos.rotulo.hidden = true; nos.entrada.placeholder = "Digite um comando, como /help"; }
    esconderCaixa();
    pintar();
  }
  function travar(sim) {
    ocupado = sim;
    nos.raiz.setAttribute("aria-busy", String(sim));
    nos.enviar.disabled = sim;
  }

  /* Uma senha ou um código: campo protegido, sem passar pelo comando. */
  function pedirSegredo(rotulo, fechado) {
    definirModo(fechado ? "fechado" : "segredo");
    nos.rotulo.textContent = rotulo + ":";
    nos.rotulo.hidden = false;
    nos.segredo.setAttribute("aria-label", rotulo);
    nos.segredo.type = "password";
    nos.mostrar.textContent = "Mostrar";
    nos.mostrar.setAttribute("aria-pressed", "false");
    nos.segredo.value = "";
    nos.segredo.focus();
    return esperarResposta();
  }
  function alternarMostrar() {
    var vendo = nos.segredo.type === "password";
    nos.segredo.type = vendo ? "text" : "password";
    nos.mostrar.textContent = vendo ? "Ocultar" : "Mostrar";
    nos.mostrar.setAttribute("aria-pressed", String(vendo));
  }

  /* Quem espera é o comando; a pessoa pode digitar e enviar. */
  function esperarResposta() {
    nos.enviar.disabled = false;
    return new Promise(function (ok) { responder = ok; });
  }
  function responderCom(valor) {
    var fn = responder;
    responder = null;
    nos.enviar.disabled = ocupado;
    nos.segredo.value = "";
    if (fn) fn(valor);
  }
  function cancelarEntrada() {
    if (modo === "segredo" || modo === "confirmar") responderCom(null);
  }

  function enviar() {
    if (modo === "fechado" || modo === "segredo") {
      if (!responder || !nos.segredo.value) return;
      responderCom(nos.segredo.value);
      return;
    }
    if (modo === "confirmar") {
      if (!responder) return;
      var dito = C.semAcento(nos.entrada.value).trim();
      if (!dito) { dica("Digite “" + nos.sim.dataset.palavra + "” para confirmar, ou “não” para cancelar."); return; }
      nos.entrada.value = "";
      pintar();
      if (dito === nos.sim.dataset.palavra || (dito === "s" && nos.sim.dataset.palavra === "sim")) { responderCom(true); return; }
      if (dito === "nao" || dito === "n") { responderCom(null); return; }
      dica("Para confirmar, digite “" + nos.sim.dataset.palavra + "”. Esc cancela.");
      return;
    }
    if (preenchimentoPendente()) { aceitar(sugestoes[escolhida], true); return; }
    if (!nos.entrada.value.trim()) return;
    rodar(nos.entrada.value);
  }

  /* =================================================================
     SUGESTÕES
     ================================================================= */

  var sugestoes = [];
  var escolhida = 0;
  var navegou = false;      /* a pessoa mexeu na lista */
  var trecho = null;        /* o que o preenchimento substitui */
  var ciclo = null;         /* Tab repetido percorre a mesma lista */
  var esperaRemota = 0;

  function aoDigitar() {
    ciclo = null;
    posicao = -1;
    if (modo === "livre") sugerir();
    pintar();
  }
  function aoMoverCursor() {
    if (modo !== "livre" || ciclo) return;
    sugerir();
    pintar();
  }

  function sugerir() {
    var texto = nos.entrada.value;
    var cursor = nos.entrada.selectionStart;
    clearTimeout(esperaRemota);
    if (!texto.trim()) { esconderCaixa(); return; }
    trecho = C.analisar(texto, cursor);
    var lista = C.filtrar(trecho.opcoes, trecho.parcial);
    var buscando = false;
    if (trecho.remoto) {
      var r = doServidor(trecho.remoto, trecho.parcial);
      if (r) lista = C.filtrar(r, trecho.parcial); else buscando = true;
    }
    /* Já está digitada inteira: nada a completar. */
    var atual = texto.slice(trecho.inicio, trecho.fim).replace(/^\//, "");
    if (lista.length === 1 && C.comAspas(lista[0].valor) === atual) lista = [];
    sugestoes = lista.slice(0, 60);
    escolhida = 0;
    navegou = false;
    desenharCaixa(texto, buscando);
  }

  /* As respostas já autorizadas servem às letras seguintes; uma busca nova
     espera a digitação parar. */
  function doServidor(tipo, parcial) {
    var t = C.semAcento(parcial);
    if (tipo === "ficha" && t.length < 2) return [];
    var guardadas = remotos[tipo] || (remotos[tipo] = []);
    var serve = guardadas.filter(function (g) { return g.texto === t || (g.completo && t.indexOf(g.texto) === 0); })[0];
    if (serve) return serve.itens;
    esperaRemota = setTimeout(async function () {
      /* Contas, códigos e rotinas: a lista inteira costuma caber. */
      var pede = tipo !== "ficha" && !guardadas.length ? "" : t;
      var r = await chamar("admin_sugerir", { tipo: tipo, texto: pede }, { segundoPlano: true });
      guardadas.push(r.ok ? { texto: pede, itens: r.dados.itens, completo: r.dados.completo } : { texto: t, itens: [], completo: false });
      if (modo === "livre" && trecho && trecho.remoto === tipo && !ciclo) { sugerir(); pintar(); }
    }, ESPERA_SUGESTAO_MS);
    return null;
  }

  function desenharCaixa(texto, buscando) {
    var lido = C.interpretar(texto);
    var cabeca = null, tom = "";
    if (trecho.arg) {
      cabeca = C.marca(trecho.arg) + " · " + (trecho.arg.obrigatorio ? "obrigatório" : "opcional") + (trecho.arg.ajuda ? " · " + trecho.arg.ajuda : "") +
        (trecho.remoto === "ficha" && C.semAcento(trecho.parcial).length < 2 ? " · digite 2 letras para procurar" : "");
    }
    if (buscando) cabeca = (cabeca || "") + " · procurando…";
    if (!sugestoes.length && !buscando && !lido.ok && lido.erro.tipo === "invalido") { cabeca = lido.erro.mensagem; tom = "erro"; }
    dica(cabeca, tom);
    por(nos.opcoes, sugestoes.map(function (s, i) {
      return el("li.console-adm__opcao", {
        id: "console-opcao-" + i, role: "option", "aria-selected": String(i === escolhida),
        onpointerdown: function (ev) { ev.preventDefault(); }, onclick: function () { aceitar(s, true); },
      }, [el("span.console-adm__valor", { texto: s.valor }), s.detalhe ? el("span.console-adm__detalhe", { texto: s.detalhe }) : null]);
    }));
    nos.opcoes.hidden = !sugestoes.length;
    nos.caixa.hidden = !sugestoes.length && !cabeca;
    nos.entrada.setAttribute("aria-expanded", String(!!sugestoes.length));
    marcarEscolhida();
    alinharCaixa(texto);
  }
  function dica(texto, tom) {
    nos.dica.textContent = texto || "";
    nos.dica.hidden = !texto;
    nos.dica.classList.toggle("console-adm__dica--erro", tom === "erro");
    if (texto) nos.caixa.hidden = false;
  }
  function esconderCaixa() {
    clearTimeout(esperaRemota);
    sugestoes = [];
    ciclo = null;
    nos.caixa.hidden = true;
    U.limpar(nos.opcoes);
    nos.entrada.setAttribute("aria-expanded", "false");
    nos.entrada.removeAttribute("aria-activedescendant");
  }
  function listaAberta() { return !nos.caixa.hidden && sugestoes.length > 0; }

  /* A caixa começa onde começa o trecho que ela completa. */
  function alinharCaixa(texto) {
    var regua = el("span.console-adm__regua", { "aria-hidden": "true", texto: texto.slice(0, trecho ? trecho.inicio : 0) });
    nos.fantasma.parentNode.appendChild(regua);
    var x = regua.getBoundingClientRect().width - nos.entrada.scrollLeft;
    regua.parentNode.removeChild(regua);
    var base = nos.caixa.parentNode.getBoundingClientRect();
    var campo = nos.entrada.getBoundingClientRect();
    var maximo = Math.max(0, base.width - nos.caixa.offsetWidth);
    nos.caixa.style.left = Math.round(Math.max(0, Math.min(maximo, campo.left - base.left + x))) + "px";
  }

  function marcarEscolhida() {
    Array.prototype.forEach.call(nos.opcoes.children, function (li, i) { li.setAttribute("aria-selected", String(i === escolhida)); });
    var li = nos.opcoes.children[escolhida];
    if (!li) { nos.entrada.removeAttribute("aria-activedescendant"); return; }
    nos.entrada.setAttribute("aria-activedescendant", li.id);
    if (li.offsetTop < nos.opcoes.scrollTop) nos.opcoes.scrollTop = li.offsetTop;
    else if (li.offsetTop + li.offsetHeight > nos.opcoes.scrollTop + nos.opcoes.clientHeight) nos.opcoes.scrollTop = li.offsetTop + li.offsetHeight - nos.opcoes.clientHeight;
    /* O aviso de que há mais, acima ou abaixo. */
    nos.opcoes.classList.toggle("console-adm__opcoes--mais", nos.opcoes.scrollHeight > nos.opcoes.clientHeight + 2);
  }

  function inserido(s) { return trecho.arg && (trecho.arg.tipo === "comando" || trecho.arg.tipo === "skins") ? s.valor : C.comAspas(s.valor); }

  /* Enter preenche quando há algo a preencher: um pedaço começado, um
     argumento que falta, ou uma escolha feita na lista. */
  function preenchimentoPendente() {
    if (!listaAberta() || ciclo) return false;
    var s = sugestoes[escolhida];
    var atual = nos.entrada.value.slice(trecho.inicio, trecho.fim).replace(/^\//, "");
    if (inserido(s) === atual) return false;
    if (navegou) return true;
    if (trecho.parcial) return !sugestoes.some(function (o) { return inserido(o) === atual; });
    return !trecho.arg || trecho.arg.obrigatorio;
  }

  function substituir(texto) {
    var v = nos.entrada.value;
    var barra = trecho.inicio === 0 && v.charAt(0) === "/" ? 1 : 0;
    var inicio = trecho.inicio + barra;
    nos.entrada.value = v.slice(0, inicio) + texto + v.slice(Math.max(inicio, trecho.fim));
    trecho.fim = inicio + texto.length;
    trecho.inicio = inicio;
    nos.entrada.setSelectionRange(trecho.fim, trecho.fim);
  }

  /* `seguir`: aceitou de vez (Enter ou toque), e o próximo pedaço já pode
     ser digitado. */
  function aceitar(s, seguir) {
    var v = nos.entrada.value;
    substituir(inserido(s));
    if (seguir) {
      ciclo = null;
      var lido = C.interpretar(nos.entrada.value);
      var falta = !lido.ok && lido.erro.tipo === "incompleto";
      var podeMais = lido.comando && lido.comando.args.length > (trecho.arg ? trecho.indice + 1 : 0);
      /* Depois de uma skin pode vir vírgula e outra: sem espaço. */
      if ((falta || podeMais) && trecho.fim === nos.entrada.value.length && !(trecho.arg && trecho.arg.tipo === "skins")) {
        nos.entrada.value += " ";
        nos.entrada.setSelectionRange(nos.entrada.value.length, nos.entrada.value.length);
      }
      nos.entrada.focus();
      sugerir();
    }
    if (v !== nos.entrada.value) posicao = -1;
    pintar();
  }

  /* Tab: a primeira vez aplica a escolhida; as seguintes trocam pela
     próxima (ou anterior), no mesmo lugar. Sem lista, Tab continua sendo a
     tecla de sair do campo. */
  function completar(passo) {
    if (!listaAberta()) {
      if (!nos.entrada.value.trim()) { nos.entrada.value = "/"; nos.entrada.focus(); }
      sugerir();
      pintar();
      return listaAberta();
    }
    if (ciclo) escolhida = (escolhida + passo + sugestoes.length) % sugestoes.length;
    else if (passo < 0) escolhida = (escolhida - 1 + sugestoes.length) % sugestoes.length;
    ciclo = true;
    substituir(inserido(sugestoes[escolhida]));
    marcarEscolhida();
    nos.entrada.focus();
    pintar();
    return true;
  }

  /* =================================================================
     A LINHA PINTADA
     -----------------------------------------------------------------
     O texto da entrada é desenhado por baixo dela, com as cores e o resto
     da sugestão em cinza. O cinza nunca faz parte do comando.
     ================================================================= */

  function pintar() {
    var v = nos.entrada.value;
    var partes = [];
    if (modo === "livre" && v) {
      var lido = C.interpretar(v);
      var corte = !lido.ok && lido.erro.tipo === "invalido" ? lido.erro : null;
      if (corte && !(listaAberta() && trecho && corte.inicio >= trecho.inicio && corte.fim <= trecho.fim)) {
        partes = [el("span", { texto: v.slice(0, corte.inicio) }), el("span.console-adm__ruim", { texto: v.slice(corte.inicio, corte.fim) }), el("span", { texto: v.slice(corte.fim) })];
      } else partes = [el("span", { texto: v })];
      if (listaAberta() && !ciclo && nos.entrada.selectionStart === v.length && trecho.fim === v.length) {
        var bruto = v.slice(trecho.inicio).replace(/^\//, "");
        var alvo = inserido(sugestoes[escolhida]);
        if (alvo.toLowerCase().indexOf(bruto.toLowerCase()) === 0) partes.push(el("span.console-adm__resto", { texto: alvo.slice(bruto.length) }));
      }
    } else if (v) partes = [el("span", { texto: v })];
    por(nos.fantasma, partes);
    nos.fantasma.style.transform = "translateX(" + -nos.entrada.scrollLeft + "px)";
  }

  /* =================================================================
     TECLADO
     ================================================================= */

  function aoTeclar(ev) {
    if (ev.isComposing) return;
    if (ev.key === "Enter") { ev.preventDefault(); enviar(); return; }
    if (ev.key === "Escape") {
      if (listaAberta() || !nos.caixa.hidden) { ev.preventDefault(); esconderCaixa(); pintar(); if (modo === "livre") return; }
      if (modo === "segredo" || modo === "confirmar") { ev.preventDefault(); cancelarEntrada(); return; }
      if (consultaLonga) consultaLonga.parar = true;
      return;
    }
    if (modo !== "livre") return;
    if (ev.key === "Tab") {
      if (!nos.entrada.value.trim() || (!listaAberta() && ev.shiftKey)) return;
      if (completar(ev.shiftKey ? -1 : 1)) ev.preventDefault();
      return;
    }
    if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
    var passo = ev.key === "ArrowUp" ? -1 : 1;
    if (listaAberta() && posicao < 0) {
      ev.preventDefault();
      escolhida = (escolhida + passo + sugestoes.length) % sugestoes.length;
      navegou = true;
      if (ciclo) substituir(inserido(sugestoes[escolhida]));
      marcarEscolhida();
      pintar();
      return;
    }
    if (!historico.length || (posicao < 0 && passo > 0)) return;
    ev.preventDefault();
    if (posicao < 0) { rascunho = nos.entrada.value; posicao = historico.length; }
    posicao += passo;
    if (posicao < 0) posicao = 0;
    var valor = posicao >= historico.length ? rascunho : historico[posicao];
    if (posicao >= historico.length) posicao = -1;
    nos.entrada.value = valor;
    nos.entrada.setSelectionRange(valor.length, valor.length);
    esconderCaixa();
    pintar();
  }

  /* =================================================================
     EXECUTAR
     ================================================================= */

  async function rodar(texto) {
    var lido = C.interpretar(texto);
    if (!lido.ok) {
      /* Fica na entrada para corrigir, e fora do histórico: um comando que
         não se entende pode ter um segredo no lugar errado. */
      if (lido.erro.tipo === "incompleto") {
        /* Falta um pedaço: já dá para digitar o próximo. */
        if (!/\s$/.test(texto)) nos.entrada.value = texto + " ";
        nos.entrada.setSelectionRange(nos.entrada.value.length, nos.entrada.value.length);
        sugerir();
      } else esconderCaixa();
      dica(lido.erro.mensagem, "erro");
      pintar();
      return;
    }
    if (ocupado) { dica("Espere a resposta do comando anterior."); return; }
    nos.entrada.value = "";
    esconderCaixa();
    pintar();
    if (historico[historico.length - 1] !== texto) historico.push(texto);
    if (historico.length > MAX_HISTORICO) historico.shift();
    posicao = -1;
    dizer(texto.charAt(0) === "/" ? texto : "/" + texto, "eco", { seguir: true });
    var c = lido.comando;
    if (c.tipo === "local") { LOCAIS[c.id](lido.args); return; }
    travar(true);
    try {
      if (c.tipo === "consulta") await consultar(c, lido.args, 1);
      else await alterar(c, lido.args);
    } finally {
      travar(false);
      if (modo === "segredo" || modo === "confirmar") definirModo("livre");
      if (modo === "livre") nos.entrada.focus();
    }
  }

  async function consultar(c, args, pagina) {
    var parte = "";
    var andamento = null;
    consultaLonga = { parar: false };
    var minha = consultaLonga;
    do {
      var r = await chamar("admin_consultar", { comando: c.id, args: args, pagina: pagina, parte: parte });
      if (!chave) return;
      if (!r.ok) { falhou(r); break; }
      dizerLinhas(r.linhas);
      parte = r.proximaParte || "";
      if (parte) { if (!andamento) andamento = dizer("", "fraco"); andamento.textContent = r.andamento + "… Esc interrompe."; nos.saida.appendChild(andamento); }
      ultimaConsulta = r.paginas > 1 ? { comando: c, args: args, pagina: r.pagina, paginas: r.paginas } : null;
    } while (parte && !minha.parar);
    if (andamento && andamento.parentNode) andamento.parentNode.removeChild(andamento);
    if (parte) dizer("Conferência interrompida.", "aviso");
    consultaLonga = null;
    if (ultimaConsulta) {
      var u = ultimaConsulta;
      dizer("Página " + u.pagina + " de " + u.paginas + (u.pagina < u.paginas ? " — ver a próxima (/mais)" : ""), "fraco", u.pagina < u.paginas ? { aoClicar: function () { if (!ocupado && modo === "livre") rodar("/mais"); } } : null);
    }
  }

  /* ---------- segredos ---------- */

  /* 60 bits, sem letras que se confundem. Fica em memória até o servidor
     confirmar: repetir o pedido manda o MESMO código. */
  function gerarCodigo() {
    var letras = "ABCDEFGHJKMNPQRSTVWXYZ23456789AB";
    var n = new Uint8Array(12);
    global.crypto.getRandomValues(n);
    return Array.prototype.map.call(n, function (x, i) { return (i && i % 4 === 0 ? "-" : "") + letras.charAt(x % 30); }).join("");
  }

  async function reunirSegredos(c, args) {
    var saida = {};
    var lista = C.segredosDe(c, args);
    for (var i = 0; i < lista.length; i++) {
      var s = lista[i];
      if (s.gerado) { saida[s.id] = gerarCodigo(); continue; }
      for (;;) {
        dizer(s.rotulo + (s.minimo ? " (ao menos " + s.minimo + " caracteres)" : "") + ". Enter continua, Esc cancela. Não fica no histórico.", "fraco", { seguir: true });
        var v = await pedirSegredo(s.rotulo);
        if (v === null) return null;
        var problema = C.conferirSegredo(s, v);
        if (problema) { dizer(problema, "erro"); continue; }
        if (s.repetir) {
          var de_novo = await pedirSegredo("Repita: " + s.rotulo.toLowerCase());
          if (de_novo === null) return null;
          if (de_novo !== v) { dizer("As duas não são iguais. Digite de novo.", "erro"); continue; }
        }
        saida[s.id] = v;
        break;
      }
    }
    return saida;
  }

  /* ---------- preparar, confirmar, executar ---------- */

  function confirmar(d) {
    dizer(d.titulo, "titulo", { seguir: true });
    dizer("Alvo: " + d.alvo, "aviso", { seguir: true });
    (d.impacto || []).forEach(function (t) { if (t) dizer("· " + t, "", { seguir: true }); });
    definirModo("confirmar");
    nos.rotulo.textContent = "Confirmar?";
    nos.rotulo.hidden = false;
    nos.sim.dataset.palavra = d.palavra;
    nos.sim.textContent = d.palavra === "sim" ? "Confirmar" : "Sim, " + d.palavra;
    /* O que não tem volta não sai com um toque. */
    nos.sim.hidden = !!d.digitar;
    nos.entrada.value = "";
    nos.entrada.placeholder = "Digite “" + d.palavra + "” ou “não”";
    pintar();
    nos.entrada.focus();
    irParaOFim();
    return esperarResposta();
  }

  async function alterar(c, args) {
    var segredos = c.segredos.length ? await reunirSegredos(c, args) : {};
    if (!chave) return;
    if (segredos === null) { dizer("Cancelado. Nada foi feito.", "fraco"); return; }
    await prepararEExecutar({ comando: c.id, args: args, segredos: segredos, operacaoId: global.RAMAApi.novaOperacao() });
  }

  async function prepararEExecutar(pedido) {
    definirModo("livre");
    var p = await chamar("admin_preparar", pedido);
    if (!chave) return;
    if (!p.ok) { falhou(p); return; }
    if (p.jaExiste) { mostrarResultado(pedido, p); return; }
    var sim = await confirmar(p.dados);
    if (!chave) return;
    definirModo("livre");
    if (!sim) { dizer("Cancelado. Nada foi feito.", "fraco"); return; }
    pedido.args = p.dados.args;
    pedido.confirmacao = p.dados.confirmacao;
    await executar(pedido);
  }

  async function executar(pedido) {
    var espera = dizer("Executando…", "fraco", { seguir: true });
    var r = await chamar("admin_executar", pedido);
    if (espera.parentNode) espera.parentNode.removeChild(espera);
    if (r.bloqueou || r.encerrouSessao) { encerrado(r); return; }
    if (!chave) return;
    if (semResposta(r) || r.erro === "ocupado") { await semNoticia(pedido, r); return; }
    pendente = null;
    if (!r.ok) {
      falhou(r);
      /* O que se confirmava mudou no meio: a pergunta volta na hora, com o
         impacto de agora, e a palavra é digitada outra vez. */
      if (r.revisar) { dizer("Veja como ficou:", "fraco", { seguir: true }); await prepararEExecutar(pedido); return; }
      if (r.erro === "confirmacao") dizer("Revisar e confirmar de novo", "aviso", { aoClicar: function () { retomarPedido(pedido); } });
      return;
    }
    mostrarResultado(pedido, r);
  }

  async function retomarPedido(pedido) {
    if (ocupado || modo !== "livre" || !chave) return;
    travar(true);
    try { await prepararEExecutar(pedido); } finally { travar(false); if (modo === "livre") nos.entrada.focus(); }
  }

  function mostrarResultado(pedido, r) {
    var d = r.dados;
    if (r.repetida) dizer("Esta operação já tinha sido feita. O resultado é o mesmo:", "fraco");
    if (r.mudou) delete remotos[r.mudou];
    dizerLinhas(d.linhas);
    if (d.estado === "concluida" && pedido && pedido.comando === "codigo.criar" && pedido.args.origem === "gerado") mostrarCodigo(pedido.segredos.codigo);
    if (d.estado === "iniciada") dizer("A operação começou e não terminou.", "aviso");
    if (d.estado === "em_andamento") { delete remotos.operacao; andarRotina(d); }
  }

  /* A resposta não chegou: o servidor pode estar terminando. Três perguntas
     espaçadas sobre a mesma operação, e depois quem decide é a pessoa. */
  async function semNoticia(pedido, r) {
    pendente = pedido;
    if (r.erro === "ocupado") dizer("O servidor está ocupado e a operação não começou.", "aviso");
    else {
      dizer("Sem resposta do servidor. O resultado ainda é desconhecido; consultando a mesma operação…", "aviso", { seguir: true });
      for (var i = 0; i < 3; i++) {
        await U.esperar(2500 * (i + 1));
        if (!chave || pendente !== pedido) return;
        var q = await chamar("admin_operacao", { operacaoId: pedido.operacaoId });
        if (!chave) return;
        if (q.ok && q.dados && q.dados.estado !== "iniciada") { pendente = null; mostrarResultado(pedido, q); return; }
        if (q.ok && !q.dados && i === 2) dizer("O servidor ainda não tem registro desta operação.", "aviso");
        if (q.ok && q.dados && i === 2) dizer("A operação começou e ainda não terminou.", "aviso");
        if (!q.ok && i === 2) dizer("Ainda sem resposta. Falha não confirmada.", "aviso");
      }
    }
    dizer("Consultar de novo", "aviso", { aoClicar: function () { if (!ocupado && pendente === pedido) comTrabalho(function () { return consultarPendente(pedido); }); } });
    dizer("Repetir a MESMA operação (não cria outra)", "aviso", { aoClicar: function () { if (!ocupado && pendente === pedido) comTrabalho(function () { return executar(pedido); }); } });
  }
  async function consultarPendente(pedido) {
    var q = await chamar("admin_operacao", { operacaoId: pedido.operacaoId });
    if (!q.ok) { falhou(q); return; }
    if (!q.dados) { dizer("O servidor ainda não tem registro desta operação.", "aviso"); return; }
    if (q.dados.estado !== "iniciada") pendente = null;
    mostrarResultado(pedido, q);
  }
  async function comTrabalho(fn) {
    travar(true);
    try { await fn(); } finally { travar(false); }
  }

  function encerrado(r) {
    var linhas = r.dados ? r.dados.linhas : [];
    fecharLocal(linhas.length ? linhas[0].t : "Console bloqueado.");
    if (!r.encerrouSessao) return;
    definirModo("fechado");
    dizer("A sua sessão terminou junto. Entre de novo na sua conta.", "aviso", { aoClicar: function () { location.href = U.url(""); } });
  }

  /* ---------- o código gerado ---------- */

  var apagarCodigo = 0;
  function mostrarCodigo(codigo) {
    var copiado = el("button.console-adm__botao", { type: "button", texto: "Copiar", onclick: async function () {
      try { await navigator.clipboard.writeText(codigo); copiado.textContent = "Copiado"; } catch (e) { copiado.textContent = "Selecione e copie"; }
    } });
    por(nos.cartao, [
      el("p.console-adm__cartao-texto", { texto: "Guarde agora: ele não volta a aparecer e não fica no histórico." }),
      el("code.console-adm__codigo", { texto: codigo }), copiado,
      el("button.console-adm__botao", { type: "button", texto: "Já guardei", onclick: esconderCodigo }),
    ]);
    nos.cartao.hidden = false;
    clearTimeout(apagarCodigo);
    apagarCodigo = setTimeout(esconderCodigo, 5 * 60000);
  }
  function esconderCodigo() {
    clearTimeout(apagarCodigo);
    nos.cartao.hidden = true;
    U.limpar(nos.cartao);
  }

  /* ---------- rotinas em lotes ---------- */

  async function andarRotina(d) {
    if (rotina) { dizer("Já há uma rotina andando nesta página.", "aviso"); return; }
    rotina = { id: d.operacaoId, parar: false };
    var minha = rotina;
    var nome = d.rotina.nome;
    var barra = el("progress.console-adm__barra", { "aria-label": nome });
    var texto = el("span");
    var linha = dizer("", "fraco", { seguir: true });
    por(linha, [barra, texto]);
    function mostrar(mais) {
      var segue = noFim();
      barra.max = d.rotina.total || 1;
      barra.value = d.rotina.feitos;
      texto.textContent = " " + nome + " · " + d.rotina.feitos + " de " + d.rotina.total + (mais || "");
      if (segue) irParaOFim();
    }
    mostrar();
    dizer("Interromper as próximas etapas", "fraco", { aoClicar: function () { LOCAIS["rotina.parar"]({}); } });
    var esperas = 0, motivo = "";
    while (d.estado === "em_andamento" && !minha.parar && chave) {
      var r = await chamar("admin_lote", { operacaoId: d.operacaoId, passo: d.rotina.passo }, { segundoPlano: true });
      if (!chave) break;
      if (r.ok) {
        d = r.dados; esperas = 0; mostrar();
        if (r.mudou) delete remotos[r.mudou];
        if (r.espere) {
          /* O servidor pediu um intervalo: esperar aqui não ocupa ninguém. */
          mostrar(" · falta a última conferência, em " + Math.ceil(r.espere / 1000) + " s");
          for (var ate = Date.now() + r.espere; Date.now() < ate && !minha.parar && chave;) await U.esperar(500);
        }
        continue;
      }
      if ((r.erro === "ocupado" || semResposta(r)) && esperas < 4) {
        /* Sem resposta: o lote pode ter terminado. O passo gravado diz. */
        await U.esperar(2000 * ++esperas);
        var q = await chamar("admin_operacao", { operacaoId: d.operacaoId }, { segundoPlano: true });
        if (q.ok && q.dados) { d = q.dados; mostrar(); }
        continue;
      }
      if (r.dados) d = r.dados;
      motivo = r.mensagem || "O servidor não respondeu.";
      break;
    }
    rotina = null;
    if (!chave) return;
    if (d.estado === "concluida") { mostrar(); dizerLinhas(d.linhas); }
    else dizer((motivo ? motivo + " " : "") + "Parou em " + d.rotina.feitos + " de " + d.rotina.total + ". Para continuar: /rotina retomar.", "aviso", { comando: "/rotina retomar" });
  }

  /* =================================================================
     COMANDOS LOCAIS
     ================================================================= */

  function ajudaDeUm(c) {
    dizer(C.sintaxe(c), "titulo", { comando: "/" + c.nome + (c.args.length ? " " : "") });
    dizer(c.resumo);
    if (c.impacto) dizer("Impacto: " + c.impacto, "aviso");
    c.args.forEach(function (a) {
      dizer("  " + C.marca(a) + " " + (a.obrigatorio ? "obrigatório" : "opcional") + (a.opcoes ? " · " + a.opcoes.join(", ") : "") + (a.ajuda ? " · " + a.ajuda : ""), "fraco");
    });
    c.segredos.forEach(function (s) { dizer("  depois: " + s.rotulo.toLowerCase() + ", em entrada protegida", "fraco"); });
    if (c.apelidos.length) dizer("  também: " + c.apelidos.map(function (x) { return "/" + x; }).join(", "), "fraco");
    c.exemplos.forEach(function (x) { dizer("  exemplo: " + x, "exemplo", { comando: x }); });
  }

  var LOCAIS = {
    "ajuda": function (a) {
      var um = a.comando ? C.porNome(a.comando) : null;
      var grupo = a.comando ? C.grupo(a.comando) : "";
      if (um) { ajudaDeUm(um); return; }
      C.CATEGORIAS.forEach(function (cat) {
        var lista = C.COMANDOS.filter(function (c) { return c.categoria === cat && (!grupo || c.nome.indexOf(grupo + " ") === 0); });
        if (!lista.length) return;
        dizer(cat, "titulo", { seguir: false });
        lista.forEach(function (c) { dizer(C.sintaxe(c) + " — " + c.resumo, "", { comando: "/help " + c.nome }); });
      });
      dizer("/help e o nome de um comando mostram argumentos, exemplos e impacto. Tab completa, ↑ e ↓ escolhem, Esc fecha.", "fraco");
    },
    "limpar": function () { U.limpar(nos.saida); nos.novas.hidden = true; },
    "historico": function () {
      var l = historico.slice(0, -1);
      if (!l.length) { dizer("Nenhum comando antes deste."); return; }
      l.slice(-30).forEach(function (x) { dizer(x, "exemplo", { comando: x }); });
    },
    "mais": async function () {
      var u = ultimaConsulta;
      if (!u || u.pagina >= u.paginas) { dizer("Não há mais páginas."); return; }
      travar(true);
      try { await consultar(u.comando, u.args, u.pagina + 1); } finally { travar(false); }
    },
    "painel.estado": function () { dizer("O console bloqueia em " + Math.ceil(Math.max(0, vence - Date.now()) / 60000) + " min, se ficar parado. O limite total é de uma hora."); },
    "painel.bloquear": function () { bloquear(); },
    "rotina.retomar": async function (a) {
      if (rotina) { dizer("Já há uma rotina andando nesta página.", "aviso"); return; }
      var r = await chamar("admin_rotina", { fazer: "retomar", operacaoId: a.operacao || "" });
      if (r.ok) andarRotina(r.dados); else if (chave) falhou(r);
    },
    "rotina.parar": async function (a) {
      if (rotina) rotina.parar = true;
      var r = await chamar("admin_rotina", { fazer: "parar", operacaoId: a.operacao || (rotina ? rotina.id : "") });
      if (r.ok) dizer("As próximas etapas não serão enviadas. O que já foi concluído continua feito.", "aviso"); else if (chave) falhou(r);
    },
  };

  global.RAMAConsoleAdmin = { montar: montar, LOCAIS: LOCAIS };
})(window);
