/* =====================================================================
   R.A.M.A. — motor dos tutoriais (tutorial inicial e percursos por sistema)
   ---------------------------------------------------------------------
   Um painel de etapas que acompanha a ficha de DEMONSTRAÇÃO
   (js/paginas/ficha.js, ?tutorial=inicial ou ?demo=<sistema>). Ele não
   tem controles próprios de ficha: aponta para os de verdade, destaca o
   alvo e observa a ação acontecer (eventos "rama:demo").

   O CONTEÚDO não mora aqui: js/ajuda/tutorial-inicial.js e
   js/ajuda/tutoriais-sistemas.js descrevem as etapas, carregados sob
   demanda. Cada etapa (tudo opcional, menos id e titulo):

     { id, titulo, texto: [parágrafos],
       tarefa: "o que fazer" | function () → texto,
       feitoTexto: o que dizer depois (texto ou função),
       dica: texto | function () → texto,
       alvo: function () → elemento a destacar,
       disponivel: function () → false quando a ficha de exemplo não tem
                   mais o que a etapa pede (apagado ou escondido),
       esperar: function (api) { ... } → limpeza opcional,
       conteudo: function (api) → elemento extra no painel,
       aoEntrar(api), aoSair(api), final: true }

   ESTADOS DE UMA TAREFA. Pendente → feita, só por api.feito(). No meio:
     api.corrigir(texto)  a pessoa tentou a tarefa e não era isso: motivo
                          e orientação, na mesma etapa, sem limite;
     api.orientar(texto)  fez algo válido que ainda não é a tarefa.
   Nenhum dos dois tira nada do que já foi feito. A pose do assistente
   (js/ajuda/assistente.js) sai desses estados, nunca do roteiro.

   ROLAGEM E FOCO. A página só rola ao entrar numa etapa ou quando a
   pessoa pede "Ir até o controle". Dica, resposta, troca de pose e
   redesenho não mexem no foco nem na rolagem dela.

   OBRIGATÓRIO × REVISÃO. O tutorial inicial de uma conta sem conclusão
   gravada é obrigatório: sem "Encerrar", e o que levaria a outra página
   é segurado até a conclusão (api.liberar). Sair da conta continua no
   menu do agente. Na revisão e nos percursos por sistema, "Encerrar"
   volta à Ajuda a qualquer momento e nada é gravado na conta.

   Nada AQUI guarda progresso: sem ajuda de fora, recarregar recomeça da
   primeira etapa, com a demonstração refeita. Quem guarda passa a rodar():

     inicio        id da etapa em que começar
     feitas        ids das etapas já feitas
     aoAndar(info) { etapa, feitas } a cada etapa aberta ou tarefa feita
     restaurar     refaz só o que falta na ficha, no lugar da de exemplo
     aoFechar      o painel saiu, por qualquer caminho
     rotuloEncerrar, situacao (um nó ao lado do nome)

   Hoje, os cursos em capítulos (js/ajuda/curso.js).
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;
  function UI() { return global.RAMAUI; }

  /* ---------------- scripts sob demanda ---------------- */

  var carregados = {};
  function carregarUm(caminho) {
    if (carregados[caminho]) return carregados[caminho];
    carregados[caminho] = new Promise(function (ok, falha) {
      var s = document.createElement("script");
      s.src = U.url(caminho) + (global.RAMAVersion ? "?v=" + encodeURIComponent(global.RAMAVersion.numero) : "");
      s.async = false;
      s.onload = function () { ok(); };
      s.onerror = function () { delete carregados[caminho]; falha(new Error("não carregou: " + caminho)); };
      document.head.appendChild(s);
    });
    return carregados[caminho];
  }
  function carregar(lista) {
    return (lista || []).reduce(function (p, c) { return p.then(function () { return carregarUm(c); }); }, Promise.resolve());
  }

  /* ---------------- o painel ---------------- */

  var emCurso = null;
  var FOCAVEIS = "button, a[href], input, select, textarea, summary, [tabindex]";

  function valor(v) { return typeof v === "function" ? v() : v; }

  function rodar(config) {
    var c = config || {};
    var passos = c.passos || [];
    var obrigatorio = !!c.obrigatorio;
    var indice = 0;
    var feitos = {};
    passos.forEach(function (p, i) { if ((c.feitas || []).indexOf(p.id) >= 0) feitos[i] = true; });
    var notas = {};        /* etapa → { tipo: "corrigir" | "orientar", texto } */
    var limpezas = [];
    var alvoAtual = null;
    var encerrado = false;
    var recolhido = false;
    var dicaAberta = false;
    var comJanela = false;
    var abertoNaJanela = false;
    var comTeclado = false;
    var assinaturaTarefa = "";

    var assistente = global.RAMAAssistente ? global.RAMAAssistente.criar() : null;

    function botao(classe, texto, aoClicar, extra) {
      return el("button.r-botao.r-botao--mini" + classe, Object.assign({ type: "button", texto: texto, onclick: aoClicar }, extra || {}));
    }

    var etapa = el("span.tut__etapa");
    var trilha = el("ol.tut__trilha", { "aria-hidden": "true" }, passos.map(function () { return el("li"); }));
    var titulo = el("h2.tut__titulo", { id: "tut-titulo", tabindex: "-1" });
    var texto = el("div.tut__texto");
    var conteudo = el("div.tut__conteudo");
    var tarefa = el("div.tut__tarefa", { role: "status", "aria-live": "polite" });
    var dica = el("div.tut__dica", { id: "tut-dica", hidden: true });
    var bVoltar = botao(".r-botao--fantasma", "Voltar", function () { ir(indice - 1); });
    var bDica = botao("", "Dica", function () { abrirDica(!dicaAberta); }, { "aria-expanded": "false", "aria-controls": "tut-dica" });
    var bAlvo = botao("", "Ir até o controle", irParaAlvo);
    var bProximo = botao(".r-botao--principal", "Próximo", function () { ir(indice + 1); });
    var bRecolher = botao(".r-botao--fantasma.tut__recolher", "Recolher", alternar, { "aria-expanded": "true" });
    var bEncerrar = obrigatorio ? null : botao(".r-botao--fantasma", "Encerrar", function () { encerrar(); }, { "aria-label": (c.rotuloEncerrar || "Encerrar") + " " + (c.nome || "o tutorial") });
    if (bEncerrar && c.rotuloEncerrar) bEncerrar.textContent = c.rotuloEncerrar;

    var rolavel = el("div.tut__rolavel", {}, [
      el("div.tut__cabeca", {}, [titulo]),
      texto, tarefa, conteudo, dica,
    ]);
    var cartao = el("section.tut" + (passos.length > 1 ? "" : ".tut--lista"), {
      role: "dialog", "aria-modal": "false", "aria-labelledby": "tut-titulo",
      dataset: { obrigatorio: obrigatorio ? "sim" : "nao" },
    }, [
      el("div.tut__topo", {}, [
        el("div.tut__id", {}, [el("span.tut__nome", { texto: c.nome || "Tutorial" }), etapa, c.situacao || null]),
        bRecolher, bEncerrar,
      ]),
      passos.length > 1 ? trilha : null,
      rolavel,
      passos.length > 1 ? el("div.tut__botoes", {}, [bVoltar, bDica, bAlvo, el("span.tut__espaco"), bProximo]) : null,
    ]);

    /* Teclado: um atalho no topo da página leva ao painel a qualquer hora. */
    var atalho = el("a.pular-para.tut__atalho", { href: "#tut-titulo", texto: "Ir para o tutorial",
      onclick: function (ev) { ev.preventDefault(); definirRecolhido(false); titulo.focus(); } });

    /* O assistente é um personagem AO LADO do painel, fora da caixa do
       texto. Não recebe clique e sai da frente do controle da etapa. */
    if (assistente) document.body.appendChild(assistente.no);
    document.body.appendChild(cartao);
    document.body.insertBefore(atalho, document.body.firstChild);
    document.body.classList.add("com-tutorial");

    /* ---- tamanho e lugar ---- */

    var estreito = global.matchMedia ? global.matchMedia("(max-width: 760px)") : { matches: false };
    function estilo(nome, v) { document.body.style.setProperty(nome, v); }

    /* Compacto: recolhido pela pessoa, com uma janela da ficha aberta ou
       com o teclado do celular na tela. Só o primeiro é escolha dela, e
       só ele devolve o espaço reservado na página. */
    function compacto() { return recolhido || (comJanela && !abertoNaJanela) || comTeclado; }

    function pintarForma() {
      var curto = compacto();
      cartao.classList.toggle("tut--recolhido", curto);
      document.body.classList.toggle("tut-compacto", curto);
      document.body.classList.toggle("tut-recolhido", recolhido);
      document.body.classList.toggle("tut-com-janela", comJanela);
      bRecolher.textContent = curto ? "Mostrar" : "Recolher";
      bRecolher.setAttribute("aria-expanded", String(!curto));
      medir();
    }
    function definirRecolhido(v) {
      var I = global.RAMAInterface;
      var muda = recolhido !== !!v && !estreito.matches;
      var lugar = muda && I && I.guardarLugar ? I.guardarLugar() : null;
      recolhido = !!v;
      abertoNaJanela = comJanela && !recolhido;
      pintarForma();
      if (lugar && I.voltarAoLugar) I.voltarAoLugar(lugar);
    }
    function alternar() {
      /* Encolher por causa de uma janela vale só enquanto ela estiver aberta. */
      if (comJanela && !compacto()) { abertoNaJanela = false; pintarForma(); return; }
      definirRecolhido(!compacto());
    }

    /* No celular, quem leu a etapa nova e voltou à janela quer a janela:
       o painel encolhe depois do toque, que chega ao controle certo. */
    function aoTocarNaJanela(ev) {
      if (!comJanela || !abertoNaJanela || !estreito.matches || !ev.target.closest || !ev.target.closest(".r-fundo")) return;
      setTimeout(function () { if (!encerrado && abertoNaJanela) { abertoNaJanela = false; pintarForma(); } }, 0);
    }
    document.addEventListener("click", aoTocarNaJanela, true);

    /* A altura do painel vira medida de CSS: é ela que afasta o dado, os
       avisos e as janelas. */
    function medir() {
      if (encerrado) return;
      estilo("--tut-altura", Math.ceil(cartao.getBoundingClientRect().height) + "px");
      ajustarLado(alvoAtual);
      darPassagem();
    }
    var vigiaTamanho = global.ResizeObserver ? new ResizeObserver(medir) : null;
    if (vigiaTamanho) vigiaTamanho.observe(cartao);

    /* O que o celular deixa livre de verdade (o teclado virtual cobre a
       parte de baixo sem mudar a altura da página). */
    var vista = global.visualViewport || null;
    function aoMudarTela() {
      if (encerrado) return;
      if (vista && estreito.matches && vista.scale < 1.05) {
        var coberto = Math.max(0, Math.round(global.innerHeight - vista.height - vista.offsetTop));
        estilo("--tut-base", coberto + "px");
        estilo("--tut-tela", Math.round(vista.height) + "px");
        comTeclado = vista.height < 480 && digitando() && !cartao.contains(document.activeElement);
      } else {
        comTeclado = false;
        document.body.style.removeProperty("--tut-base");
        document.body.style.removeProperty("--tut-tela");
      }
      pintarForma();
    }
    function digitando() {
      var a = document.activeElement;
      return !!(a && a.matches && a.matches("input, textarea, [contenteditable=true]"));
    }
    global.addEventListener("resize", aoMudarTela);
    if (vista) { vista.addEventListener("resize", aoMudarTela); vista.addEventListener("scroll", aoMudarTela); }

    /* Uma janela da ficha aberta: o painel encolhe e ela termina acima
       dele (css/ajuda.css), com todos os botões dos dois à mão. */
    var vigiaJanelas = new MutationObserver(function () {
      /* O controle da etapa pode estar dentro dela. */
      U.$$(".r-fundo").forEach(function (n) { vigiaAlvo.observe(n, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] }); });
      requestAnimationFrame(function () { if (!encerrado) destacar(); });
      var ha = !!document.querySelector(".r-fundo:not(.r-fundo--saindo)");
      if (ha === comJanela) return;
      comJanela = ha;
      abertoNaJanela = false;
      pintarForma();
    });
    vigiaJanelas.observe(document.body, { childList: true });

    /* O alvo pode ser redesenhado a qualquer momento (a ficha troca
       regiões inteiras): o destaque é reaplicado ao novo elemento. */
    var pendenteDestaque = false;
    var vigiaAlvo = new MutationObserver(function () {
      if (pendenteDestaque) return;
      pendenteDestaque = true;
      requestAnimationFrame(function () { pendenteDestaque = false; if (!encerrado) atualizar(); });
    });
    vigiaAlvo.observe(document.getElementById("ficha") || document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "hidden"] });

    /* ---- o controle da etapa ---- */

    function alvoDoPasso() {
      var p = passos[indice];
      if (!p || !p.alvo) return null;
      try { return p.alvo() || null; } catch (e) { return null; }
    }

    function destacar() {
      var novo = alvoDoPasso();
      if (alvoAtual && alvoAtual !== novo) alvoAtual.classList.remove("tut-alvo");
      alvoAtual = novo;
      if (novo) novo.classList.add("tut-alvo");
      ajustarLado(novo);
      pintarAjudas();
      pintarAssistente();
    }

    /* Onde a página não reserva uma coluna para o painel (telas médias),
       ele troca de canto se cobriria o controle da etapa. */
    function ajustarLado(n) {
      var corpo = document.body.classList;
      var reservado = global.matchMedia && global.matchMedia("(min-width: 1180px)").matches;
      if (!n || estreito.matches || reservado) { corpo.remove("tut-cartao-esquerda"); return; }
      var r = n.getBoundingClientRect();
      var esquerda = corpo.contains("tut-cartao-esquerda");
      var largura = cartao.offsetWidth + 32;
      if (r.bottom < global.innerHeight - cartao.offsetHeight - 32) return;
      var cobreDireita = r.right > global.innerWidth - largura;
      var cobreEsquerda = r.left < largura;
      if (!esquerda && cobreDireita && !cobreEsquerda) corpo.add("tut-cartao-esquerda");
      else if (esquerda && cobreEsquerda && !cobreDireita) corpo.remove("tut-cartao-esquerda");
    }

    function rolarAte(n) {
      if (n.closest(".r-fundo")) { n.scrollIntoView({ block: "nearest" }); return; }
      /* Uma aba escondida na ponta da tira aparece junto com o destaque. */
      var tira = n.closest(".r-abas");
      if (tira) {
        var q = n.getBoundingClientRect(), t = tira.getBoundingClientRect();
        if (q.left < t.left || q.right > t.right) tira.scrollLeft += q.left - t.left - 24;
      }
      var r = n.getBoundingClientRect();
      var fundoUtil = global.innerHeight - (estreito.matches ? cartao.offsetHeight : 0);
      var topoUtil = 70;
      var fixo = document.querySelector(".ficha-topo");
      if (fixo && !fixo.contains(n)) topoUtil = Math.max(topoUtil, Math.min(fixo.getBoundingClientRect().bottom, fundoUtil / 2) + 8);
      if (r.top >= topoUtil && r.bottom <= fundoUtil - 8) return;
      /* Centro da parte da tela que está livre. */
      var livre = fundoUtil - topoUtil;
      global.scrollBy({ top: r.top - topoUtil - Math.max(0, (livre - r.height) / 2), behavior: "auto" });
    }

    function irParaAlvo() {
      var n = alvoDoPasso();
      if (!n) return;
      if (estreito.matches) definirRecolhido(true);
      rolarAte(n);
      var focavel = n.matches(FOCAVEIS) ? n : n.querySelector(FOCAVEIS);
      if (focavel) { try { focavel.focus({ preventScroll: true }); } catch (e) { focavel.focus(); } }
    }

    /* ---- o que o roteiro pode fazer ---- */

    var api = {
      el: el, UI: UI(), U: U,
      obrigatorio: obrigatorio,
      ficha: function () { return global.RAMAFichaDemo; },
      cartao: cartao,
      feito: function () { marcarFeito(); },
      jaFeito: function () { return !!feitos[indice]; },
      corrigir: function (t) { anotar("corrigir", t); },
      orientar: function (t) { anotar("orientar", t); },
      /* O que foi dito não vale mais (a pessoa desfez a tentativa). */
      semNota: function () { if (notas[indice]) { delete notas[indice]; atualizar(); } },
      proximo: function () { ir(indice + 1); },
      ir: function (i) { ir(i); },
      encerrar: function () { encerrar(); },
      /* Sai sem voltar a lugar nenhum: outro painel entra no lugar. */
      fechar: function () { encerrar(true); },
      /* Refaz só o conteúdo próprio da etapa; o foco fica onde estava. */
      redesenhar: function () { pintarConteudo(); atualizar(); },
      destacar: function () { atualizar(); },
      recolher: function (v) { definirRecolhido(v); },
      /* A conclusão foi gravada: a conta está livre para sair daqui. */
      liberar: function () { obrigatorio = false; document.removeEventListener("click", segurarLinks, true); },
      /* Ouve "rama:demo" (tipo, detalhe) enquanto a etapa estiver aberta. */
      ouvir: function (tipo, fn) {
        function h(ev) { var d = ev.detail || {}; if (!tipo || d.tipo === tipo) fn(d); }
        document.addEventListener("rama:demo", h);
        limpezas.push(function () { document.removeEventListener("rama:demo", h); });
      },
      aoSair: function (fn) { limpezas.push(fn); },
    };

    function marcarFeito() {
      if (feitos[indice]) return;
      feitos[indice] = true;
      delete notas[indice];
      dicaAberta = false;
      atualizar();
      mostrarResposta();
      contar();
    }

    /* Para quem guarda o progresso. */
    function contar() {
      if (c.aoAndar) c.aoAndar({ etapa: passos[indice].id, feitas: passos.filter(function (p, i) { return feitos[i]; }).map(function (p) { return p.id; }) });
    }

    function anotar(tipo, t) {
      if (feitos[indice] || !t) return;
      notas[indice] = { tipo: tipo, texto: t };
      atualizar();
      mostrarResposta();
    }

    /* A resposta nunca fica escondida no fim do painel: rola só ele. */
    function mostrarResposta() {
      if (compacto()) return;
      var r = tarefa.getBoundingClientRect(), area = rolavel.getBoundingClientRect();
      /* As opções da pergunta vêm logo abaixo: cabendo, aparecem juntas. */
      var fim = Math.max(r.bottom, conteudo.getBoundingClientRect().bottom);
      if (fim > area.bottom) rolavel.scrollTop += Math.min(fim - area.bottom, r.top - area.top);
      else if (r.top < area.top) rolavel.scrollTop -= area.top - r.top;
    }

    /* ---- desenho ---- */

    function faltaNaFicha() {
      var p = passos[indice];
      if (!p || !p.tarefa || !p.disponivel || feitos[indice]) return false;
      try { return p.disponivel() === false; } catch (e) { return false; }
    }

    function estadoDaTarefa() {
      var p = passos[indice];
      if (!p || !p.tarefa) return { tipo: "explicacao" };
      if (feitos[indice]) return { tipo: "feita", texto: valor(p.feitoTexto) || "Pode seguir para a próxima etapa." };
      if (faltaNaFicha()) return { tipo: "falta" };
      var n = notas[indice];
      return { tipo: n ? n.tipo : "pendente", texto: valor(p.tarefa), nota: n ? n.texto : "" };
    }

    var ROTULOS = { feita: "Feito", pendente: "Sua vez", orientar: "Sua vez", corrigir: "Tente de novo", falta: "Ficha de exemplo" };

    function pintarTarefa() {
      var p = passos[indice];
      var e = estadoDaTarefa();
      var pronta = e.tipo === "explicacao" || e.tipo === "feita";
      tarefa.hidden = e.tipo === "explicacao";
      cartao.classList.toggle("tut--sem-tarefa", e.tipo === "explicacao");
      cartao.classList.toggle("tut--pronta", pronta && !(p && p.final));
      bProximo.disabled = !pronta;
      bProximo.hidden = !!(p && p.final);
      var rotulo = (p && p.rotuloProximo) || "Próximo";
      if (bProximo.textContent !== rotulo) bProximo.textContent = rotulo;
      /* Só reescreve o que mudou: um redesenho não faz o leitor de tela
         repetir a tarefa. */
      var assinatura = indice + "|" + JSON.stringify(e);
      if (assinatura === assinaturaTarefa) return;
      assinaturaTarefa = assinatura;
      tarefa.className = "tut__tarefa tut__tarefa--" + e.tipo;
      if (e.tipo === "explicacao") { U.trocar(tarefa, []); return; }
      U.trocar(tarefa, [
        el("strong.tut__tarefa-rotulo", { texto: (e.tipo === "feita" ? "✓ " : "") + ROTULOS[e.tipo] }),
        e.nota ? el("p.tut__nota", { texto: e.nota }) : null,
        e.tipo === "falta"
          ? el("div.tut__falta", {}, [
              el("p", { texto: c.restaurar
                ? "O que esta etapa usa foi apagado ou escondido. Dá para trazer só isso de volta; o resto do seu exercício fica como está."
                : "O que esta etapa usa não está mais na ficha de exemplo. Dá para trazer a ficha de volta como era; as etapas já feitas continuam feitas." }),
              botao("", c.restaurar ? "Trazer de volta" : "Restaurar a ficha de exemplo", restaurar),
            ])
          : el("p", { texto: e.texto.charAt(0).toUpperCase() + e.texto.slice(1) }),
      ]);
    }

    async function restaurar() {
      try { if (c.restaurar) c.restaurar(passos[indice]); else await global.RAMAFichaDemo.restaurar(); }
      catch (e) { UI().avisoErro("A ficha de exemplo não carregou agora. Tente de novo em instantes."); return; }
      var p = passos[indice];
      if (p && p.aoEntrar) p.aoEntrar(api);
      atualizar();
    }

    function pintarAjudas() {
      var p = passos[indice];
      var pendente = !!(p && p.tarefa && !feitos[indice]) && !faltaNaFicha();
      var temDica = pendente && !!p.dica;
      bDica.hidden = !temDica;
      bDica.setAttribute("aria-expanded", String(temDica && dicaAberta));
      bAlvo.hidden = !alvoAtual || (!!(p && p.dica) && !(temDica && dicaAberta));
      dica.hidden = !(temDica && dicaAberta);
      var t = dica.hidden ? "" : valor(p.dica);
      if (dica.textContent !== t) dica.textContent = t;
    }

    function abrirDica(v) {
      dicaAberta = !!v;
      destacar();
      if (!dicaAberta) return;
      /* Repete o sinal do destaque, para o olho achar o controle. */
      if (alvoAtual) { var n = alvoAtual; n.classList.remove("tut-alvo"); void n.offsetWidth; n.classList.add("tut-alvo"); }
      rolavel.scrollTop = rolavel.scrollHeight;
    }

    function pintarAssistente() {
      if (!assistente) return;
      var p = passos[indice];
      var e = estadoDaTarefa();
      var pendente = e.tipo === "pendente" || e.tipo === "orientar";
      var f = e.tipo === "corrigir" ? "corrigir"
        : pendente ? (alvoAtual ? "apontar" : "esperar")
        : p && p.final && !valor(p.concluida) ? "esperar" : "falar";
      var lado = "esquerda";
      if (alvoAtual) {
        var a = alvoAtual.getBoundingClientRect(), r = assistente.no.getBoundingClientRect();
        if (a.left + a.width / 2 > r.left + r.width / 2) lado = "direita";
      }
      assistente.definir(f, lado);
      darPassagem();
    }

    function darPassagem() {
      if (!assistente || encerrado) return;
      var a = alvoAtual ? alvoAtual.getBoundingClientRect() : null, r = assistente.no.getBoundingClientRect();
      assistente.no.classList.toggle("assistente--cede", !!a && a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top);
    }
    global.addEventListener("scroll", darPassagem, { passive: true });

    function atualizar() { pintarTarefa(); destacar(); medir(); }

    function pintarConteudo() {
      var p = passos[indice];
      var ativo = document.activeElement;
      var ordem = conteudo.contains(ativo) ? U.$$(FOCAVEIS, conteudo).indexOf(ativo) : -1;
      var altura = rolavel.scrollTop;
      var extra = null;
      if (p.conteudo) { try { extra = p.conteudo(api); } catch (e) { console.error("[R.A.M.A. · tutorial] conteúdo da etapa", e); } }
      U.trocar(conteudo, extra ? [extra] : []);
      if (ordem >= 0) {
        rolavel.scrollTop = altura;
        var lista = U.$$(FOCAVEIS, conteudo).filter(function (n) { return !n.disabled; });
        var volta = lista[Math.min(ordem, lista.length - 1)] || titulo;
        try { volta.focus({ preventScroll: true }); } catch (e) { volta.focus(); }
      }
    }

    function limpar() {
      limpezas.splice(0).forEach(function (fn) { try { fn(); } catch (e) { /* segue */ } });
      if (alvoAtual) { alvoAtual.classList.remove("tut-alvo"); alvoAtual = null; }
    }

    function sairDaEtapa() {
      var atual = passos[indice];
      if (atual && atual.aoSair) { try { atual.aoSair(api); } catch (e) { /* segue */ } }
      limpar();
    }

    function ir(i, inicio) {
      if (encerrado || i < 0 || i >= passos.length) return;
      var atual = passos[indice];
      if (i > indice && atual && atual.tarefa && !feitos[indice]) return;
      if (!inicio) {
        sairDaEtapa();
        /* O resultado já lido não fica por cima do próximo controle. */
        if (global.RAMARolagens) global.RAMARolagens.limpar();
      }
      indice = i;
      dicaAberta = false;
      var p = passos[indice];
      if (p.aoEntrar) { try { p.aoEntrar(api); } catch (e) { console.error("[R.A.M.A. · tutorial] ao entrar na etapa", e); } }
      if (p.esperar) {
        try {
          var l = p.esperar(api);
          if (typeof l === "function") limpezas.push(l);
        } catch (e) { console.error("[R.A.M.A. · tutorial] esperar", e); }
      }
      etapa.textContent = passos.length > 1 ? "Etapa " + (indice + 1) + " de " + passos.length : "";
      U.$$("li", trilha).forEach(function (li, n) {
        li.className = n < indice ? "tut__ponto--feito" : (n === indice ? "tut__ponto--atual" : "");
      });
      titulo.textContent = p.titulo;
      U.trocar(texto, (p.texto || []).map(function (t) { return typeof t === "string" ? el("p", { texto: t }) : t; }));
      U.trocar(conteudo, []);
      pintarConteudo();
      bVoltar.disabled = indice === 0;
      rolavel.scrollTop = 0;
      definirRecolhido(false);
      atualizar();
      if (alvoAtual) rolarAte(alvoAtual);
      try { titulo.focus({ preventScroll: true }); } catch (e) { titulo.focus(); }
      contar();
    }

    /* ---- saída ---- */

    function avisarObrigatorio() {
      UI().avisoAtencao("Termine o tutorial para ir a outra página. No fim aparecem atalhos para as suas tarefas. Para sair da conta, use o menu do agente (⋯).");
    }

    /* Obrigatório: links para outras páginas ficam para depois. */
    function segurarLinks(ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
      if (!a || cartao.contains(a) || a === atalho) return;
      var href = a.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#" || a.target === "_blank" || a.hasAttribute("download")) return;
      ev.preventDefault();
      ev.stopPropagation();
      avisarObrigatorio();
    }
    if (obrigatorio) document.addEventListener("click", segurarLinks, true);

    function encerrar(semVoltar) {
      if (encerrado) return;
      sairDaEtapa();
      encerrado = true;
      emCurso = null;
      vigiaAlvo.disconnect();
      vigiaJanelas.disconnect();
      if (vigiaTamanho) vigiaTamanho.disconnect();
      global.removeEventListener("resize", aoMudarTela);
      document.removeEventListener("click", aoTocarNaJanela, true);
      global.removeEventListener("scroll", darPassagem);
      if (vista) { vista.removeEventListener("resize", aoMudarTela); vista.removeEventListener("scroll", aoMudarTela); }
      document.removeEventListener("click", segurarLinks, true);
      document.body.classList.remove("com-tutorial", "tut-cartao-esquerda", "tut-recolhido", "tut-com-janela", "tut-compacto");
      ["--tut-altura", "--tut-base", "--tut-tela"].forEach(function (n) { document.body.style.removeProperty(n); });
      if (cartao.parentNode) cartao.parentNode.removeChild(cartao);
      if (assistente && assistente.no.parentNode) assistente.no.parentNode.removeChild(assistente.no);
      if (atalho.parentNode) atalho.parentNode.removeChild(atalho);
      if (c.aoFechar) c.aoFechar();
      if (c.aoEncerrar && !semVoltar) c.aoEncerrar();
    }

    emCurso = { segurar: function () { if (!obrigatorio) return false; avisarObrigatorio(); return true; } };
    aoMudarTela();
    ir(Math.max(0, passos.map(function (p) { return p.id; }).indexOf(c.inicio)), true);
    return { ir: ir, encerrar: encerrar, api: api, cartao: cartao };
  }

  /* ---------------- entrada pela ficha de demonstração ---------------- */

  /* Os sistemas com curso em capítulos (js/ajuda/curso.js). */
  var CURSOS = { universal: "RAMATutorialUniversal", ordem: "RAMATutorialOrdem", brutal: "RAMATutorialBrutal" };

  async function iniciarNaFicha(o) {
    var Auth = global.RAMAAuth;
    /* Sem o assistente o tutorial segue inteiro, só com o texto. */
    try { await carregar(["js/ajuda/assistente.js"]); } catch (e) { console.warn("[R.A.M.A. · tutorial] assistente", e); }
    if (o.tipo === "inicial") {
      await carregar(["js/ajuda/artigos.js", "js/ajuda/tutorial-inicial.js"]);
      /* Quem decide é a conta, não o endereço: &revisao=1 numa conta sem
         conclusão continua sendo o percurso obrigatório. */
      var revisao = !(Auth && Auth.tutorialPendente && Auth.tutorialPendente());
      var sessao = null;
      var T = global.RAMAAjudaTutorialInicial;
      /* Outra aba da mesma conta concluiu: esta não prende mais ninguém. */
      if (!revisao && Auth.aoConcluirTutorialEmOutraAba) {
        Auth.aoConcluirTutorialEmOutraAba(function () {
          var d = T.destino ? T.destino() : "";
          if (sessao) sessao.api.liberar();
          UI().aviso("O tutorial foi concluído em outra aba. Você já pode usar o R.A.M.A. normalmente.", {
            duracao: 600000,
            acao: { rotulo: "Continuar", aoClicar: function () { location.href = U.url(d || "personagens/"); } },
          });
        });
      }
      sessao = rodar({
        nome: revisao ? "Tutorial inicial (revisão)" : "Tutorial inicial",
        obrigatorio: !revisao,
        passos: T.passos({ revisao: revisao }),
        aoEncerrar: function () { location.href = U.url("ajuda/"); },
      });
      return sessao;
    }
    if (CURSOS[o.sistema]) {
      await carregar(["js/ajuda/artigos.js", "js/ajuda/progresso.js", "js/ajuda/curso.js", "js/ajuda/tutorial-" + o.sistema + ".js"]);
      return global[CURSOS[o.sistema]].iniciar();
    }
    await carregar(["js/ajuda/artigos.js", "js/ajuda/tutoriais-sistemas.js"]);
    var S = global.RAMAAjudaTutoriaisSistemas;
    var percurso = S.percurso(o.sistema);
    if (!percurso) throw new Error("sem percurso para " + o.sistema);
    return rodar({
      nome: percurso.nome,
      obrigatorio: false,
      passos: percurso.passos,
      aoEncerrar: function () { location.href = U.url("ajuda/?guia=" + encodeURIComponent("tutorial-" + o.sistema)); },
    });
  }

  /* A casca (js/app.js) pergunta antes de sair da página por um menu. */
  function segurarSaida() { return !!(emCurso && emCurso.segurar()); }

  global.RAMATutorial = {
    carregar: carregar, rodar: rodar, iniciarNaFicha: iniciarNaFicha,
    CURSOS: CURSOS, segurarSaida: segurarSaida, emCurso: function () { return !!emCurso; },
  };
})(window);
