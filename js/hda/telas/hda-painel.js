/* =====================================================================
   R.A.M.A. — Hora de Aventura · o painel de ação da ficha
   ---------------------------------------------------------------------
   Onde se joga: uma interação só, que cresce conforme a ação pede.

     início       as ações para descobrir: toque num atributo, busque
                  entre todas (do livro, Homebrew e Conjurar) ou comece
                  um teste improvisado, uma magia, uma poção
     atributo     as ações daquele atributo, as que ele faz por proeza,
                  as proezas dele e o teste improvisado com ele
     preparo      RAMAHdARolagem.montarTeste: a reserva pronta
     resolução    a resolução daquele teste, no mesmo lugar: os dados, as
                  decisões e a prévia de "Aplicar"

   O painel fica ao lado dos atributos (computador) ou logo abaixo deles
   (celular), na aba Aventura; o que começa em outra aba (conjurar um
   encantamento guardado, usar uma poção) abre o mesmo painel ali, junto
   do cartão que o começou. As decisões que esperam pela pessoa ficam
   numa faixa no topo da ficha, em qualquer aba (fitaDeDecisoes).

   O estado do painel é só da tela (por personagem): trocar de aba,
   recolher ou consultar não mexe na ficha nem rola nada; a resolução
   mora na mesa, e recolher não deixa rolar de novo. Uma decisão aparece
   num lugar só: na faixa do topo ou, aberta, no painel.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;
  function K() { return global.RAMAHdACatalogo; }
  function M() { return global.RAMAHdAMotor; }
  function R() { return global.RAMAHdA; }
  function MS() { return global.RAMAHdAMesa; }
  function T() { return global.RAMAHdATela; }
  function RL() { return global.RAMAHdARolagem; }
  function UI() { return global.RAMAUI; }
  function HH() { return global.RAMAHdAHomebrew; }

  var estados = {};
  /* O painel "da casa": a coluna da aba Aventura (ficha) ou o cartão de
     um participante (Mesa de Ooo: api.base = "mesa:<id>"). */
  function base(api) { return (api && api.base) || "aventura"; }
  function estadoDe(ctx) {
    var id = String((ctx && ctx.personagemId) || "ficha");
    if (!estados[id]) estados[id] = { etapa: "inicio", atributo: "", ator: "", preparo: null, resolucaoId: "", origem: "aventura", busca: "", fitaAberta: "" };
    return estados[id];
  }

  /* As ações que a ficha conhece: as do livro e as Homebrew da
     biblioteca (as suas e as públicas). */
  function todasAcoes() {
    var hb = HH() ? HH().daBiblioteca("acao") : [];
    var vistas = {};
    return K().ACOES.concat(hb).filter(function (a) { if (!a || !a.chave || vistas[a.chave]) return false; vistas[a.chave] = true; return true; });
  }

  /* api (da ficha): { x, quem(), podeJogar(), proeza(p), redesenhar(), rotuloAtor? } */
  function blocoDoAtor(ctx, api, st) {
    var ator = st.ator || api.quem();
    return (api.x.estado() && api.x.bloco(ator)) || (ator === api.quem() ? ctx.ficha.hda : null);
  }

  /* ---------------------------------------------------------------
     O QUE MUDA O PAINEL
     --------------------------------------------------------------- */
  function escolherAtributo(ctx, api, a) {
    var st = estadoDe(ctx);
    if (st.etapa === "preparo" && st.preparo && st.preparo.enviando) return;
    st.etapa = a ? "atributo" : "inicio"; st.atributo = a || ""; st.preparo = null; st.origem = base(api); st.ator = "";
    api.redesenhar();
    mostrarPainel(base(api));
  }
  /* o: as opções de RAMAHdARolagem.novoPreparo + origem ("aventura" ou a
     chave do cartão que começou: "enc:<id>", "pocao:<id>"…) */
  function iniciar(ctx, api, o) {
    var st = estadoDe(ctx);
    o = o || {};
    st.ator = o.ator && o.ator !== api.quem() ? o.ator : "";
    /* O atributo de origem só vem de quem pediu (a lista de ações de um
       atributo o diz); um cartão de outra aba não herda o da Aventura. */
    var opcoes = Object.assign({ ator: o.ator || api.quem() }, o, { atributo: o.atributo || "" });
    st.preparo = RL().novoPreparo(api.x, opcoes);
    st.etapa = "preparo"; st.origem = o.origem || base(api); st.resolucaoId = "";
    st.gatilho = usado && !usado.dentro ? usado.foco : "";
    if (o.atributo && st.origem === base(api)) st.atributo = o.atributo;
    api.redesenhar();
    mostrarPainel(st.origem, true);
  }
  function acompanhar(ctx, api, resolucaoId, origem) {
    var st = estadoDe(ctx);
    st.etapa = "resolucao"; st.resolucaoId = resolucaoId; st.preparo = null; st.origem = origem || st.origem || base(api);
    api.redesenhar();
    mostrarPainel(st.origem);
  }
  function fechar(ctx, api) {
    var st = estadoDe(ctx);
    st.etapa = st.atributo && st.origem === base(api) ? "atributo" : "inicio"; st.preparo = null; st.resolucaoId = ""; st.ator = "";
    if (st.origem !== base(api)) st.origem = base(api);
    api.redesenhar();
  }
  /* O foco acompanha a jogada. Confirmar, aplicar, reagir e cancelar
     trocam o painel por outro (ou o fecham), e o botão apertado some com
     ele: sem isto, quem usa o teclado voltaria ao começo da página. Vale
     só quando o último clique foi num controle daqui e o foco se perdeu. */
  var usado = null;
  if (global.document && global.document.addEventListener) global.document.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest("button, input, select, summary, label") : null;
    var onde = t ? t.closest(".hda-painel-acao, .hda-fita") : null;
    usado = t ? { em: Date.now(), dentro: !!onde, fita: !!(onde && onde.classList.contains("hda-fita")), origem: onde && onde.dataset ? onde.dataset.origem || "" : "", foco: t.dataset ? t.dataset.foco || "" : "" } : null;
  }, true);
  function segurarFoco(ctx) {
    var u = usado;
    if (!u || !u.dentro) return;
    setTimeout(function () {
      var a = document.activeElement;
      /* Dez segundos: numa campanha, o painel só muda quando a mesa responde. */
      if (u !== usado || Date.now() - u.em > 10000 || (a && a !== document.body) || document.querySelector(".r-modal")) return;
      var st = estadoDe(ctx), aspas = function (z) { return String(z).replace(/["\\]/g, ""); };
      var alvo = null;
      [u.fita ? ".hda-fita__item--aberta h3[tabindex]" : "", u.fita ? ".hda-fita button" : "", u.origem ? '.hda-painel-acao[data-origem="' + aspas(u.origem) + '"] h3[tabindex]' : "",
        st.gatilho ? '[data-foco="' + aspas(st.gatilho) + '"]' : "", ".hda-painel-acao h3[tabindex]", '.ficha-abas [aria-selected="true"]'].some(function (q) { alvo = q ? document.querySelector(q) : null; return !!alvo; });
      if (alvo) alvo.focus({ preventScroll: true });
    }, 40);
  }

  /* Leva o painel à vista (celular: ele fica abaixo dos atributos). */
  function mostrarPainel(origem, comecou) {
    aVista('.hda-painel-acao[data-origem="' + String(origem || "aventura").replace(/["\\]/g, "") + '"]', comecou);
  }
  function aVista(seletor, comecou) {
    setTimeout(function () {
      var alvo = document.querySelector(seletor);
      if (!alvo) return;
      var r = alvo.getBoundingClientRect();
      /* O botão que abriu o painel sumiu no redesenho: o foco segue para o
         título, e o teclado continua dali. */
      var foco = document.activeElement;
      if (!foco || foco === document.body || (comecou && foco.tagName === "BUTTON")) { var tit = alvo.querySelector("h3[tabindex]"); if (tit) tit.focus({ preventScroll: true }); }
      var alto = window.innerHeight || 800;
      var topo = parseFloat(getComputedStyle(alvo).scrollMarginTop) || 0;
      /* Cabe pouco dele na tela? Sobe até o começo do painel. */
      if (r.top < topo - 4 || r.top > alto * 0.62 || alto - r.top < Math.min(r.height, 420)) { try { alvo.scrollIntoView({ block: "start", behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } catch (e) { alvo.scrollIntoView(); } }
    }, 30);
  }

  /* ---------------------------------------------------------------
     O PAINEL
     --------------------------------------------------------------- */
  /* origem: "aventura" (a coluna da aba Aventura) ou a chave de um
     cartão; o painel de um cartão só aparece quando a interação começou
     nele. */
  function desenhar(ctx, api, origem) {
    var st = estadoDe(ctx);
    origem = origem || base(api);
    segurarFoco(ctx);
    if (origem !== base(api) && (st.origem !== origem || st.etapa === "inicio" || st.etapa === "atributo")) return null;
    if (origem === base(api) && st.origem !== base(api) && (st.etapa === "preparo" || st.etapa === "resolucao")) {
      /* A interação é de outro cartão: aqui fica o início. */
      return painelBase(ctx, api, origem, conteudoInicio(ctx, api, st, true));
    }
    return painelBase(ctx, api, origem, conteudo(ctx, api, st, origem));
  }
  /* Na aba Aventura ele é um painel da ficha, como os outros; dentro de
     um cartão ou da mesa, uma parte dele, sem outra caixa. */
  function painelBase(ctx, api, origem, filhos) {
    var corpo = el("div.hda-painel-acao__corpo", {}, filhos);
    if (origem !== "aventura") return el("section.hda-painel-acao", { dataset: { origem: origem }, "aria-label": "Painel de ação" }, corpo);
    var p = UI().painel("Ações", corpo, { classe: "hda-painel-acao" });
    p.dataset.origem = origem;
    p.setAttribute("aria-label", "Painel de ação");
    return p;
  }

  /* "Testar de novo" abre o mesmo preparo: a poção que se preparava ou o
     encantamento conjurado voltam escolhidos. A poção bebida já foi gasta. */
  function repetirTeste(r, origem) {
    if (r.preparaPocao) return { preparaPocao: r.preparaPocao, origem: origem };
    if (r.pocao) return null;
    var o = { acao: r.acao === "improvisada" ? "" : r.acao, atributo: r.atributo, origem: origem };
    if (r.acao === "conjurar" && r.magia && !r.pocao) {
      if (r.magia.encantamento) o.encantamento = { id: r.magia.encantamento, nome: r.magia.nome, nivel: r.magia.nivel, efeito: r.magia.efeito };
      else o.magia = r.magia;
    }
    return o;
  }

  function conteudo(ctx, api, st, origem) {
    var x = api.x;
    var e = x.estado();
    if (st.etapa === "resolucao") {
      var r = e ? MS().resolucao(e, st.resolucaoId) : null;
      if (r) {
        var fim = MS().encerrada(r);
        return [
          cabecaDoPainel(!fim ? "Teste em andamento" : r.estado === "aplicada" ? "Resultado" : "Teste encerrado", function () { fechar(ctx, api); }, fim ? "Fechar" : "Recolher"),
          RL().painel(r, Object.assign({}, x, { fica: true, aoNascer: function (id) { acompanhar(ctx, api, id, st.origem); } })),
          fim ? el("div.hda-painel-acao__depois", {}, [
            api.podeJogar() && repetirTeste(r, st.origem) ? T().botao("Testar de novo", function () { iniciar(ctx, api, repetirTeste(r, st.origem)); }, { classe: "r-botao--principal", mini: false }) : null,
            T().botao(st.atributo && st.origem === base(api) ? "Ações de " + T().nomeAtributo(st.atributo) : "Fechar", function () { fechar(ctx, api); }, { classe: "r-botao--fantasma" }),
          ]) : el("p.hda-dica", { texto: "Recolher não desfaz nada: o teste continua na mesa e volta " + (base(api) === "aventura" ? "pela faixa de decisões no topo da ficha." : "em Decisões em andamento.") }),
        ];
      }
      st.etapa = st.atributo ? "atributo" : "inicio";
    }
    if (st.etapa === "preparo" && st.preparo) {
      if (!e) return [cabecaDoPainel("Preparar", function () { fechar(ctx, api); }, "Fechar"), el("p.t-mini", { texto: "A mesa ainda não abriu: o teste espera por ela." })];
      var s = st.preparo;
      var nomeAtor = st.ator ? ((MS().participante(e, st.ator) || {}).nome || "") : "";
      return [
        nomeAtor ? el("p.hda-painel-acao__ator", { texto: "Por " + nomeAtor }) : null,
        RL().montarTeste(x, s, {
          aoTrocar: s.competicao ? null : function () {
            if (st.origem !== base(api) || !st.atributo) { fechar(ctx, api); return; }
            st.etapa = "atributo"; st.preparo = null; api.redesenhar();
          },
          aoCancelar: function () { fechar(ctx, api); },
          /* O preparo aberto no cartão de uma poção vai com ela para o
             cartão da outra: quem se bebe, quem fica reservada e onde o
             resultado aparece são sempre a mesma. */
          aoTrocarPocao: function (id) { if (/^pocao:/.test(st.origem)) { st.origem = "pocao:" + id; api.redesenhar(); mostrarPainel(st.origem); } },
          aoPreparar: function (id) { acompanhar(ctx, api, id, st.origem); },
          fica: true,
        }),
      ];
    }
    if (st.etapa === "atributo" && st.atributo && origem === base(api)) return conteudoAtributo(ctx, api, st);
    return conteudoInicio(ctx, api, st, false);
  }

  function cabecaDoPainel(titulo, aoFechar, rotulo) {
    return el("header.hda-painel-acao__cabeca", {}, [
      el("h3.hda-painel-acao__titulo.hda-painel-acao__titulo--etapa", { tabindex: "-1", texto: titulo }),
      aoFechar ? el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: rotulo || "Fechar", dataset: { foco: "painel:fechar" }, onclick: aoFechar }) : null,
    ]);
  }

  /* Fora do painel do teste, "Sua vez" precisa dizer de qual. */
  function fraseDaDecisao(r, q) { return q.reacao || q.livre ? q.texto : r.nome + " — " + q.texto.charAt(0).toLowerCase() + q.texto.slice(1); }
  /* As ações de graça que a pessoa deixou passar (só nesta tela). */
  var dispensadas = {};
  /* As decisões que esperam por quem vê (sem a que o painel acompanha). */
  function minhasDecisoes(api, excluir) {
    var x = api.x;
    if (!x.estado()) return [];
    return RL().listaPendentes(x, function (r) { if (r.id === excluir || dispensadas[r.id]) return false; var q = RL().quemAge(r, x); return !!(q && q.minha) && (!q.deJogador || q.pids.indexOf(api.quem()) >= 0); });
  }

  function conteudoInicio(ctx, api, st, outraOrigem) {
    var x = api.x;
    var b = blocoDoAtor(ctx, api, st);
    if (!b) return [el("p.t-mini", { texto: "A ficha ainda está abrindo." })];
    var d = R().derivados(b);
    var pode = api.podeJogar();
    var pocoes = b.equipamento.filter(function (i) { return i.pocao && !i.pocao.consumida && i.disponivel; });
    var livres = pocoes.filter(function (i) { return !x.estado() || MS().pocaoDisponivel(x.estado(), b, i.id).ok; });
    var emOutra = outraOrigem ? ondeEstaOTeste(st) : null;
    return [
      el("div.hda-painel-acao__cabeca", {}, [
        T().figura("ficha/bmo.svg", "hda-painel-acao__bmo"),
        el("div.hda-painel-acao__titulos", {}, [
          el("h3.hda-painel-acao__titulo", { tabindex: "-1", texto: pode ? "O que vamos fazer?" : "Ações da personagem" }),
          el("p.hda-dica", { texto: api.comAtributos ? "Escolha o atributo, ou busque a ação." : pode ? "Toque num atributo para ver as ações dele, busque uma ação ou comece daqui." : "Toque num atributo para consultar as ações dele." }),
        ]),
      ]),
      /* Sem os medalhões por perto (Mesa de Ooo): os atributos aqui. */
      api.comAtributos ? el("div.hda-escolhas.hda-painel-acao__atributos", { role: "group", "aria-label": "Atributos" }, M().ATRIBUTOS.map(function (k) {
        var v = d.atributos[k], destaque = d.atributosDefinicao[k] > M().BASE_ATRIBUTO;
        return RL().chip("", false, function () { escolherAtributo(ctx, api, k); }, { foco: "painel:atr:" + k, classe: destaque ? "hda-chip--destaque" : "",
          filhos: [el("strong.hda-chip__numero", { texto: String(v) }), el("span", { texto: T().nomeAtributo(k) })] });
      })) : null,
      /* O teste que ficou em outra aba: diz qual é e leva até ele. */
      emOutra && ctx.irParaAba ? el("div.hda-painel-acao__volta", {}, [
        el("span", { texto: emOutra.texto }),
        T().botao("Voltar ao teste", function () { ctx.irParaAba(emOutra.aba); mostrarPainel(st.origem); }, { classe: "r-botao--principal", dataset: { foco: "painel:voltar" } }),
      ]) : null,
      buscaDeAcoes(ctx, api, st),
      pode ? el("div.hda-lista.hda-atalhos", { role: "group", "aria-label": "Começar por aqui" }, [
        atalho("Teste improvisado", function () { iniciar(ctx, api, { acao: "", improvisado: true }); }, { foco: "painel:improvisado" }),
        d.magia.mago ? atalho("Conjurar", function () { iniciar(ctx, api, { acao: "conjurar" }); }, { motivo: !d.magia.focoDisponivel ? "Sem o foco, o mago não conjura." : "", foco: "painel:conjurar" }) : null,
        pocoes.length ? atalho("Usar uma poção", function () { iniciar(ctx, api, { pocao: livres[0].id, escolherPocao: livres.length > 1 }); }, { motivo: livres.length ? "" : pocoes.length > 1 ? "Todas já estão em testes abertos." : "Já está num teste aberto.", detalhe: livres.length === 1 ? livres[0].nome : livres.length > 1 ? livres.length + " prontas" : "", foco: "painel:pocao" }) : null,
        d.magia.mago ? atalho("Preparar uma poção", function () { iniciar(ctx, api, { preparaPocao: true }); }, { foco: "painel:preparar" }) : null,
      ]) : null,
    ];
  }

  /* Um começo pronto: o nome e, se houver, o detalhe ou o motivo de não
     dar agora — escrito, não só ao passar o mouse. */
  function atalho(texto, fn, o) {
    o = o || {};
    var extra = o.motivo || o.detalhe || "";
    return el("button.hda-lista-linha.hda-atalho", { type: "button", disabled: !!o.motivo, dataset: { foco: o.foco || "" }, onclick: function () { if (!o.motivo) fn(); } }, [
      el("span", {}, [el("span.hda-lista-linha__nome", { texto: texto }), extra ? " " : null, extra ? el("span.hda-lista-linha__info", { texto: extra }) : null]),
    ]);
  }

  /* A interação que mora no cartão de outra aba: o que é e onde. */
  function ondeEstaOTeste(st) {
    var o = String(st.origem || "");
    if (!/^(enc:|pocao:|magia$)/.test(o)) return null;
    var nome = st.preparo ? ((st.preparo.magia || {}).nome || (st.preparo.pocaoNova || {}).nome || "") : "";
    return { aba: "equipamento", texto: "Há um teste aberto em Equipamento e magia" + (nome ? ": " + nome : "") + "." };
  }

  /* Em que aba da ficha fica o painel de cada origem. */
  function abaDaOrigem(api, origem) { return !origem || origem === base(api) ? "geral" : "equipamento"; }

  /* A busca entre todas as ações (do livro, Homebrew e Conjurar). */
  function buscaDeAcoes(ctx, api, st) {
    var caixa = el("div.hda-busca");
    var lista = el("ul.hda-lista.hda-busca__lista", { "aria-live": "polite" });
    var pode = api.podeJogar();
    function filtrar() {
      var q = M().chaveDe(st.busca || "");
      if (!q) { U.trocar(lista, []); return; }
      var todas = [{ chave: "conjurar", nome: "Conjurar", atributo: "teimosia", pagina: 87 }].concat(todasAcoes());
      var achadas = todas.filter(function (a) { return M().chaveDe(a.nome).indexOf(q) >= 0 || M().chaveDe(T().nomeAtributo(a.atributo)).indexOf(q) >= 0; }).slice(0, 14);
      U.trocar(lista, achadas.length ? achadas.map(function (a) {
        return el("li", {}, [linhaDeAcao(ctx, api, a, pode, null)]);
      }) : [el("li.hda-busca__nada", { texto: "Nenhuma ação com esse nome. Tente o teste improvisado." })]);
    }
    U.trocar(caixa, [
      el("label.hda-campo", { for: "hda-busca-acoes" }, [
        el("span.hda-campo__rotulo", { texto: "Todas as ações (" + (todasAcoes().length + 1) + ")" }),
        el("input.hda-campo__entrada", { id: "hda-busca-acoes", type: "search", value: st.busca || "", placeholder: "Buscar: escalar, atacar, Esperteza…", dataset: { foco: "painel:busca" }, autocomplete: "off",
          oninput: function (ev) { st.busca = ev.target.value; filtrar(); } }),
      ]),
      lista,
    ]);
    filtrar();
    return caixa;
  }

  /* Uma ação na lista: o nome (consultar a regra) e o testar. */
  function linhaDeAcao(ctx, api, a, pode, atributo) {
    /* Na lista do próprio atributo, o nome dele já está no título. */
    var info = [atributo === a.atributo ? "" : T().nomeAtributo(a.atributo), a.reacao ? "reage " + T().nomeAtributo(a.reacao) : "", a.cooperativa ? "cooperativa" : "", a.cena ? "cena" : "", a.homebrew ? "Homebrew" : ""].filter(Boolean).join(" · ");
    return el("div.hda-acao-linha", { dataset: { acao: a.chave } }, [
      el("button.hda-lista-linha.hda-acao-linha__testar", { type: "button", disabled: !pode, dataset: { foco: "acao:" + a.chave }, title: pode ? "Preparar " + a.nome : "",
        "aria-label": (pode ? "Testar " : "") + a.nome + (info ? " (" + info + ")" : ""),
        onclick: function () { iniciar(ctx, api, { acao: a.chave, atributo: atributo || "" }); } }, [
        el("span.hda-lista-linha__nome", { texto: a.nome }),
        el("span.hda-lista-linha__info", { texto: info }),
      ]),
      el("button.hda-acao-linha__regra", { type: "button", "aria-label": "Regra de " + a.nome, title: "O que " + a.nome + " faz", texto: "?", onclick: function () { consultarAcao(a); } }),
    ]);
  }

  function consultarAcao(a) {
    if (a.chave === "conjurar") a = K().CONJURAR;
    UI().modal({ titulo: a.nome, classe: "hda-consulta " + T().classeTema(), fundoFecha: true, conteudo: [
      el("p.t-mini", { texto: (({ fisica: "Física", mental: "Mental", social: "Social" })[a.tipo] || "Ação") + " · " + T().nomeAtributo(a.atributo) + (a.reacao ? " · reação: " + T().nomeAtributo(a.reacao) : a.chave === "conjurar" ? " · o mestre decide a reação de quem não quiser o efeito" : " · sem reação") + (a.cooperativa ? " · cooperativa" : "") + (a.homebrew ? " · Homebrew" : " · Hora de Aventura RPG, p. " + a.pagina) }),
      el("p", { texto: a.sucesso || "" }),
      (a.dificuldades || []).length ? el("ul", {}, a.dificuldades.map(function (d) { return el("li", { texto: d.valor + ": " + d.texto }); })) : null,
      (a.magnificos || []).length ? el("div", {}, [el("h4.t-secao", { texto: "Magníficos" }), el("ul", {}, a.magnificos.map(function (m) { return el("li", { texto: RL().estrelas(m.custo) + " " + m.texto }); }))]) : null,
    ] });
  }

  function conteudoAtributo(ctx, api, st) {
    var b = blocoDoAtor(ctx, api, st);
    if (!b) return conteudoInicio(ctx, api, st, false);
    var a = st.atributo;
    var info = (K().ATRIBUTO_POR_CHAVE || {})[a] || {};
    var d = R().derivados(b);
    var v = d.atributos[a], def = d.atributosDefinicao[a];
    var pode = api.podeJogar();
    var todas = todasAcoes();
    var doAtributo = todas.filter(function (z) { return z.atributo === a; });
    var porProeza = todas.filter(function (z) {
      if (z.atributo === a || z.homebrew) return false;
      return R().atributosPossiveis(b, z.chave, "acao").some(function (p) { return p.atributo === a && p.origem === "proeza"; });
    });
    var proezas = R().proezasAtivas(b).filter(function (p) { var dp = R().defProeza(b, p.chave); return dp && (p.atributo || dp.atributo) === a; });
    return [
      el("header.hda-painel-acao__cabeca", {}, [
        T().emblema(a, v),
        el("div.hda-painel-acao__titulos", {}, [
          el("h3.hda-painel-acao__titulo", { tabindex: "-1", texto: info.nome || a }),
          el("p.hda-dica", { texto: v + " dado" + (v === 1 ? "" : "s") + (v !== def ? " (" + T().sinal(v - def) + " pela forma ou efeito)" : "") + (info.resumo ? ". " + info.resumo : "") }),
        ]),
        el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Fechar", dataset: { foco: "painel:fechar" }, onclick: function () { escolherAtributo(ctx, api, ""); } }),
      ]),
      /* As proezas daqui, como texto: cada nome abre o que ela faz. */
      proezas.length ? el("p.hda-painel-acao__proezas", {}, [proezas.length === 1 ? "Proeza: " : "Proezas: "].concat(proezas.reduce(function (l, p, i) {
        var dp = R().defProeza(b, p.chave);
        return l.concat([i ? ", " : null, el("button.r-link", { type: "button", title: dp.resumo || "", texto: dp.nome + (p.especificacao ? " (" + p.especificacao + ")" : ""), onclick: function () { api.proeza(p); } })]);
      }, []))) : null,
      el("div", {}, [
        el("p.hda-painel-acao__subtitulo", { texto: doAtributo.length ? "Ações de " + (info.nome || a) : "Nenhuma ação do livro usa " + (info.nome || a) + " como atributo padrão." }),
        doAtributo.length ? el("ul.hda-lista", {}, doAtributo.map(function (z) { return el("li", {}, [linhaDeAcao(ctx, api, z, pode, a)]); })) : null,
      ]),
      porProeza.length ? el("div", {}, [
        el("p.hda-painel-acao__subtitulo", { texto: "Também com " + (info.nome || a) + ", por proeza" }),
        el("ul.hda-lista", {}, porProeza.map(function (z) { return el("li", {}, [linhaDeAcao(ctx, api, z, pode, a)]); })),
      ]) : null,
      pode ? el("div.hda-lista.hda-atalhos", {}, [
        atalho("Teste improvisado", function () { iniciar(ctx, api, { acao: "", atributo: a, improvisado: true }); }, { detalhe: "com " + (info.nome || a), foco: "painel:improvisado" }),
        a === "teimosia" && d.magia.mago ? atalho("Conjurar", function () { iniciar(ctx, api, { acao: "conjurar", atributo: a }); }, { motivo: !d.magia.focoDisponivel ? "Sem o foco, o mago não conjura." : "", foco: "painel:conjurar" }) : null,
      ]) : null,
    ];
  }

  /* ---------------------------------------------------------------
     A FAIXA DE DECISÕES (no topo da ficha, em qualquer aba)
     --------------------------------------------------------------- */
  function fitaDeDecisoes(ctx, api) {
    var st = estadoDe(ctx);
    var x = api.x;
    if (!x.estado()) return null;
    segurarFoco(ctx);
    /* A que o painel desta aba já mostra não se repete aqui. */
    var naTela = st.etapa === "resolucao" && st.resolucaoId && (!ctx.aba || ctx.aba() === abaDaOrigem(api, st.origem)) ? st.resolucaoId : "";
    var lista = minhasDecisoes(api, naTela);
    if (!lista.length) { st.fitaAberta = ""; return null; }
    return el("section.hda-fita", { role: "region", "aria-label": "Decisões que esperam por você" }, [
      el("p.hda-fita__titulo", { role: "status" }, [
        el("span", { texto: lista.every(function (r) { return (RL().quemAge(r, x) || {}).livre; }) ? "Você pode agir de graça" : lista.every(function (r) { return (RL().quemAge(r, x) || {}).deJogador; }) ? (lista.length === 1 ? "Uma decisão aberta desta personagem" : lista.length + " decisões abertas desta personagem") : lista.length === 1 ? (naTela ? "Mais uma decisão espera você" : "Uma decisão espera você") : (naTela ? "Mais " : "") + lista.length + " decisões esperam você" }),
      ]),
      el("ul.hda-fita__lista", {}, lista.map(function (r) {
        var q = RL().quemAge(r, x);
        var aberta = st.fitaAberta === r.id;
        return el("li.hda-fita__item" + (aberta ? ".hda-fita__item--aberta" : ""), {}, [
          el("div.hda-fita__linha", {}, [
            el("span.hda-fita__texto", { texto: fraseDaDecisao(r, q) }),
            el("button.r-botao.r-botao--mini" + (aberta ? ".r-botao--fantasma" : ".r-botao--principal"), { type: "button", "aria-expanded": String(aberta), dataset: { foco: "fita:" + r.id },
              texto: aberta ? "Recolher" : q.reacao ? "Reagir" : q.livre ? "Ver" : "Abrir",
              onclick: function () {
                /* Já está no painel desta aba: vai até ele. */
                var noPainel = !aberta && document.querySelector('.hda-painel-acao [data-resolucao="' + r.id + '"]');
                if (noPainel) { try { noPainel.scrollIntoView({ block: "center" }); } catch (e) { noPainel.scrollIntoView(); } return; }
                /* Na Aventura há um painel livre logo abaixo: a decisão
                   abre nele. Nas outras abas (ou com um preparo em curso,
                   que não se perde) ela abre aqui mesmo. */
                if (!aberta && ctx.aba && ctx.aba() === "geral" && base(api) === "aventura" && st.etapa !== "preparo" && !(st.etapa === "resolucao" && st.resolucaoId)) { acompanhar(ctx, api, r.id, base(api)); return; }
                st.fitaAberta = aberta ? "" : r.id; api.redesenhar();
                /* As escolhas ficam abaixo da linha: traz a decisão ao topo. */
                if (!aberta) aVista(".hda-fita__item--aberta");
              } }),
            q.livre ? el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Agora não", onclick: function () { dispensadas[r.id] = true; if (aberta) st.fitaAberta = ""; api.redesenhar(); } }) : null,
          ]),
          aberta ? RL().painel(r, Object.assign({}, x, { aoNascer: function (id) { st.fitaAberta = id; api.redesenhar(); aVista(".hda-fita__item--aberta"); } }), { compacto: true, semEspera: true }) : null,
        ]);
      })),
    ]);
  }

  global.RAMAHdAPainel = {
    desenhar: desenhar, escolherAtributo: escolherAtributo, iniciar: iniciar, acompanhar: acompanhar, fechar: fechar,
    fitaDeDecisoes: fitaDeDecisoes, estadoDe: estadoDe, repetirTeste: repetirTeste, mostrarPainel: mostrarPainel, atalho: atalho, todasAcoes: todasAcoes, consultarAcao: consultarAcao,
  };
})(window);
