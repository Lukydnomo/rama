/* =====================================================================
   R.A.M.A. — a biblioteca de Homebrew, na tela
   ---------------------------------------------------------------------
   Um gerenciador de arquivos sobre as criações da conta. Quatro áreas:

     Minha biblioteca  a árvore pessoal: pastas dentro de pastas, criações
                       próprias e favoritos, na ordem que a pessoa quiser
     Favoritos         todas as referências, estejam em que pasta estiverem
     Públicas          o que esta conta e as outras publicaram
     Pacotes           js/paginas/homebrew-pacotes.js

   Dentro de Minha biblioteca, `dir` é um diretório ("" a raiz, ou o id de
   uma pasta: os filhos diretos) ou uma consulta que atravessa as pastas
   ("todas" as criações próprias, "soltas" fora de pasta). Buscar ou filtrar
   mostra resultados, com o lugar de cada um, e nunca mexe na ordem guardada.

   QUEM FAZ O QUÊ
     js/homebrew-acervo.js        os registros e as cargas
     js/homebrew-organizador.js   a organização: gestos, fila, consultas
     js/homebrew-itens.js         o que cada item é, permite e mostra
     js/homebrew-arvore-tela.js   a árvore de pastas
     js/homebrew-gestos.js        menu, arraste e passo a passo por teclado
     js/homebrew-dialogos.js      destino, nomes, exclusão, filtros
     js/paginas/homebrew.js       a página: editores, consulta, exportação
   Aqui: onde a pessoa está, o que está marcado, o desenho e o Voltar.

   O VOLTAR
     Cada pasta (e cada área) aberta é uma entrada do histórico, com os
     filtros, a busca e a rolagem dela; o endereço leva só o lugar e os
     filtros. Voltar fecha primeiro o que está por cima (menu, janela, e no
     celular a seleção) e só depois sai da pasta. Para isso valer também na
     primeira tela, a primeira janela aberta deixa uma entrada de guarda.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;
  function A() { return global.RAMAArvoreHomebrew; }
  function I() { return global.RAMAItensHomebrew; }
  function J() { return global.RAMADialogosHomebrew; }
  function M() { return global.RAMAGestosHomebrew; }
  function Org() { return global.RAMAOrganizadorHomebrew; }
  function anunciar(t) { global.RAMAArrastar.anunciar(t); }
  function aspas(t) { return "“" + t + "”"; }

  var RAIZ = "Minha biblioteca", TODAS = "todas", SOLTAS = "soltas";
  var ESTREITO = "(max-width: 760px)";
  var FRESCA = 20000;      // voltar à aba depois disto relê a biblioteca
  var FILTRAR_ARVORE = 12; // com mais pastas que isto a árvore ganha um filtro
  var AREAS = [
    { chave: "meus", rotulo: RAIZ, curto: "Biblioteca" }, { chave: "favoritos", rotulo: "Favoritos" },
    { chave: "publicos", rotulo: "Públicas" }, { chave: "pacotes", rotulo: "Pacotes" },
  ];
  var ORDENS = {
    manual: "Ordem personalizada", nome: "Nome", adicionados: "Adicionados por último", tipo: "Tipo", sistema: "Sistema", autor: "Autor", atualizacao: "Atualização",
  };
  var ORDENS_DA_AREA = {
    meus: ["manual", "nome", "tipo", "sistema", "atualizacao"], favoritos: ["nome", "adicionados", "tipo", "sistema", "autor", "atualizacao"], publicos: ["nome", "tipo", "sistema", "autor", "atualizacao"],
  };

  function semFiltro() { return { busca: "", alcance: "dentro", sistema: "", tipo: "", natureza: "" }; }
  function lerLocal(k) { try { return JSON.parse(global.localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function gravarLocal(k, v) { try { global.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* só não lembra */ } }

  /* c.painel(), c.conta()
     c.textos     o que só a página sabe dizer de um registro: casaBusca(r,
                  chave), casaTipo(r, tipo), tipos(registros), sistemaDe(r),
                  sistemas() (na ordem), nomeDoSistema(id), rotulo(r),
                  resumo(r), previas(registros, n), previa(r), miniatura(r)
     c.fazer      { criar(pastaId), importar(pastaId), consultar(r), editar(r),
                  duplicar(r), exportar(r) }
     c.perdeu(ids)  estas, de outra conta, acabaram de sair do ar
     c.catalogo   { href, rotulo }
     c.pacotes    { total(), acoes(), painel() } ou null */
  function criar(c) {
    var ac = global.RAMAAcervoHomebrew.criar({
      api: global.RAMAApi, esperar: U.esperar,
      mudou: aoMudar, recusado: recusado, incerto: incerto, avisar: avisar, pendente: pendente, sobraram: sobraram,
      esquecerImagens: function (ids) { if (global.RAMAHomebrewImagem) global.RAMAHomebrewImagem.esquecer(ids); },
      conferirImagens: function (agora) { if (global.RAMAHomebrewImagem) global.RAMAHomebrewImagem.conferir(agora); },
      perdeu: perdeu,
    });
    var G = ac.G;

    var area = "meus", dir = "", filtros = { meus: semFiltro(), favoritos: semFiltro(), publicos: semFiltro() };
    var ordens = Object.assign({ meus: "manual", favoritos: "nome", publicos: "nome" }, lerLocal("rama.homebrew.ordem"));
    var S = Org().selecao(), selecionando = false;
    var v = null, fonte = null;      // a última consulta e de onde ela leu
    var nos = null;                  // o esqueleto na tela
    var emFoco = "";                 // o item por onde o Tab entra na lista
    var ocupados = {};               // chave → o que está acontecendo com ela
    var caminhoVisto = [];           // até a pasta aberta, para quando ela some
    var arvore = null, filtroDaArvore = "", abertas = null, abertasDe = null;
    var gesto = null, passo = null, devido = false;
    var lidaEm = 0, avisado = "";
    var midia = global.matchMedia(ESTREITO);

    /* O aviso do que a pessoa acabou de fazer toma o lugar do anterior: um
       seguido do outro cobriria a lista em que ela está mexendo. */
    var fecharAviso = null;
    function largarAviso() { if (fecharAviso) fecharAviso(); fecharAviso = null; }
    function dito(texto, o) { largarAviso(); esquecerIncerto(); fecharAviso = UI.aviso(texto, o); }
    /* "Não deu para confirmar" fica até a dúvida acabar: a rede voltou, a
       pessoa mandou conferir ou seguiu com outra mudança. */
    var fecharIncerto = null;
    function esquecerIncerto() { if (fecharIncerto) fecharIncerto(); fecharIncerto = null; }
    /* Ele fica por cima de tudo: um menu aberto embaixo dele perderia as
       últimas opções, e uma janela no celular, os botões do rodapé. Ele sai
       também quando o servidor recusa o que ele acabou de anunciar. */
    function abrirOpcoes(no, o) { largarAviso(); menuDe = o.de || ""; return M().menu(no, o); }
    function feito(texto, o) { dito(texto, Object.assign({ tipo: "ok" }, o)); }

    /* =================================================================
       ONDE A PESSOA ESTÁ
       ================================================================= */

    function estreito() { return midia.matches; }
    function real() { return dir !== TODAS && dir !== SOLTAS; }
    /* O diretório aberto; null numa consulta que atravessa pastas. */
    function pastaAberta() { return area === "meus" && real() ? dir : null; }
    function dentroNoCelular() { return estreito() && !!pastaAberta(); }
    function info(id) { return G.montagem().info[id] || null; }
    function nomeDoLugar(id) { return id ? (info(id) || {}).nome || "pasta excluída" : RAIZ; }
    function caminhoDe(id) { return id && info(id) ? info(id).caminho : []; }
    function caminhoEmTexto(id) { return [RAIZ].concat(caminhoDe(id).map(nomeDoLugar)).join(" › "); }
    function quantasPastas() { return G.disponivel() ? Object.keys(G.montagem().info).length - 1 : 0; }
    function modo() { return global.RAMAPreferencias.valor(estreito() ? "bibliotecaNoCelular" : "bibliotecaNoComputador") || (estreito() ? "grade" : "lista"); }
    function querArvore() { var v = null; try { v = global.localStorage.getItem("rama.homebrew.exibicaoDesktop"); } catch (e) { v = null; } return v !== "abas"; }
    function comArvore() { return !estreito() && area === "meus" && quantasPastas() > 0 && querArvore(); }
    /* Em Públicas valem as duas listas: as desta conta e as dos outros. */
    function estado() {
      var m = ac.estado("minha"), p = area === "publicos" ? ac.estado("publicas") : "pronto";
      return m === "pronto" && p === "pronto" ? "pronto" : m === "erro" || p === "erro" ? "erro" : "carregando";
    }
    function filtro() { return filtros[area]; }
    function procurando() { return !!filtro().busca.trim(); }
    function filtrando() { var f = filtro(); return procurando() || !!(f.sistema || f.tipo || f.natureza); }

    /* =================================================================
       CARREGAR
       ================================================================= */

    /* → Promise<bool>: o que está na tela é de agora? `calado`: quem chamou
       é que avisa se falhar. */
    async function carregar(o) {
      if (area === "pacotes") { desenhar(); return true; }
      var tinha = estado() === "pronto", quais = area === "publicos" ? ["minha", "publicas"] : ["minha"];
      var cargas = quais.map(function (x) { return ac.carregar(x, o && o.segundoPlano ? { segundoPlano: true } : undefined); });
      if (!tinha) desenhar();
      var ok = (await Promise.all(cargas)).every(Boolean);
      if (ok) lidaEm = Date.now();
      desenhar();
      if (!ok && tinha && !(o && o.calado)) UI.avisoDeFalha(ac.falha("minha") || ac.falha("publicas"), "atualização da lista");
      return ok;
    }

    /* Depois de criar, copiar ou editar. */
    async function reler() {
      var ok = await ac.carregar("minha");
      if (ok) lidaEm = Date.now();
      desenhar();
      return ok;
    }

    function aoMudar(o) {
      if (o.novidades) lidaEm = Date.now();
      J().atualizar();
      desenhar();
    }
    /* O que estava aberto de uma favorita ou pública que saiu do ar fecha: o
       menu com o nome e as ações dela, e a consulta, que é da página. */
    var menuDe = "";
    function perdeu(ids) {
      if (M().menuAberto() && menuDe && ids.indexOf(menuDe) >= 0) M().fecharMenu(true);
      if (c.perdeu) c.perdeu(ids);
    }

    /* =================================================================
       O HISTÓRICO
       ================================================================= */

    var pos = 0, voltando = null, veioDe = null, gravarEm = 0;

    function endereco() {
      var p = new URLSearchParams(location.search), f = filtros[area] || {};
      function por(k, valor) { if (valor) p.set(k, valor); else p.delete(k); }
      por("area", area === "meus" ? "" : area);
      por("pasta", area === "meus" ? dir : "");
      ["sistema", "tipo", "natureza"].forEach(function (k) { por(k, f[k]); });
      p.delete("mostrar");
      if (area !== "pacotes") p.delete("pacote");
      var s = p.toString();
      return location.pathname + (s ? "?" + s : "") + location.hash;
    }
    function gravar(metodo, extra) {
      clearTimeout(gravarEm);
      try {
        global.history[metodo](Object.assign({
          hb: 1, conta: c.conta(), pos: pos, area: area, dir: dir, caminho: caminhoDe(dir), filtro: Object.assign({}, filtros[area]), y: Math.round(global.scrollY), de: veioDe,
        }, extra || {}), "", endereco());
      } catch (e) { /* sem histórico: só não lembra */ }
    }
    function gravarLogo() { clearTimeout(gravarEm); gravarEm = setTimeout(function () { gravar("replaceState"); }, 250); }

    /* A primeira tela não tem nada embaixo: sem a guarda, Voltar com uma
       janela aberta sairia da página. */
    function garantirAbaixo() {
      if (pos > 0) return;
      gravar("replaceState", { guarda: true });
      pos = 1;
      veioDe = null;
      gravar("pushState");
    }

    function aoVoltar(ev) {
      var s = ev.state;
      if (!s || !s.hb) return;
      if (voltando !== null && s.pos === voltando) { voltando = null; return; }
      if (s.pos < pos && fecharDeCima()) {
        voltando = pos;
        global.history.go(pos - s.pos);
        return;
      }
      var descendo = s.pos < pos, saiuDe = pastaAberta();
      pos = s.pos;
      if (s.guarda && descendo) { global.history.back(); return; }
      aplicarEstado(s);
      carregarSePreciso();
      desenhar();
      irAte(s.y || 0);
      /* De volta à pasta de cima, o foco cai na pasta de onde se saiu. */
      if (saiuDe && info(saiuDe) && pastaAberta() === info(saiuDe).pai) focarItem(A().daPasta(saiuDe), true);
    }

    function aplicarEstado(s) {
      if (AREAS.some(function (a) { return a.chave === s.area; })) area = s.area;
      dir = typeof s.dir === "string" ? s.dir : "";
      caminhoVisto = Array.isArray(s.caminho) ? s.caminho : [];
      if (filtros[area]) filtros[area] = Object.assign(semFiltro(), s.filtro);
      veioDe = s.de || null;
      largarSelecao();
    }

    /* O que está por cima, do mais novo para o mais velho. Devolve se havia
       algo: o Voltar era para ele. */
    function fecharDeCima() {
      if (gesto && gesto.ativo()) { gesto.cancelar(); return true; }
      if (passo) { passo.terminar(false); return true; }
      if (M().menuAberto()) { M().fecharMenu(true); return true; }
      function esc() { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); }
      var janelas = document.querySelectorAll(".r-fundo:not(.r-fundo--saindo)"), cima = janelas[janelas.length - 1];
      if (cima) {
        /* Num editor, Voltar pergunta antes de perder o que foi escrito. */
        if (cima.querySelector("textarea, .r-entrada:not([type=search]), .r-selecao") && !cima.querySelector('[class*="hbb-"]')) cima.click(); else esc();
        return true;
      }
      if (document.querySelector(".r-menu__lista:not([hidden])")) { esc(); return true; }
      if (estreito() && (selecionando || S.n())) { largarSelecao(); desenhar(); return true; }
      return false;
    }

    /* Abrir uma pasta (ou uma consulta). Os filtros são do lugar de onde se
       sai: a pasta aberta mostra o que há nela, e Voltar os traz de volta. */
    function ir(para, o) {
      var op = o || {}, d = para || "", teclado = op.teclado;
      if (area === "meus" && d === dir && !filtrando()) { if (op.item) destacar(op.item, true); return; }
      largarSelecao();
      gravar("replaceState");
      veioDe = { area: area, dir: dir };
      area = "meus";
      dir = d;
      filtros.meus = semFiltro();
      caminhoVisto = caminhoDe(dir);
      emFoco = "";
      if (!op.substituir) pos++;
      desenhar();
      aoTopo();
      gravar(op.substituir ? "replaceState" : "pushState");
      if (op.item) destacar(op.item, true);
      else if (op.naArvore && arvore) arvore.focar(dir, true);
      else if (teclado) focarItem(v && v.chaves[0], true);
      else if (nos) nos.conteudo.focus({ preventScroll: true });
      if (!op.calado) anunciar((dir === TODAS ? "Todas as criações" : dir === SOLTAS ? "Sem pasta" : nomeDoLugar(dir)) + ". " + dizerQuantos());
    }
    /* Um nível acima: a entrada de antes, se ela for a pasta de cima. */
    function subir() {
      var i = pastaAberta() && info(dir), pai = i ? i.pai : "";
      if (veioDe && veioDe.area === "meus" && veioDe.dir === pai && pos > 0) { global.history.back(); return; }
      ir(pai, { substituir: true });
    }
    /* Quem chegou por um link a uma pasta funda, no celular, também volta
       por ela: as de cima entram no histórico no primeiro toque. */
    function criarDegraus() {
      var l = caminhoDe(pastaAberta() || "");
      if (!estreito() || pos > 0 || !l.length) return;
      var agora = { dir: dir, y: global.scrollY };
      [""].concat(l).forEach(function (id, i, todos) {
        dir = id;
        pos = i;
        veioDe = i ? { area: "meus", dir: todos[i - 1] } : null;
        gravar(i ? "pushState" : "replaceState", { y: id === agora.dir ? agora.y : 0 });
      });
    }

    async function trocarArea(chave, o) {
      if (chave === area && !(o && o.forcar)) return true;
      largarSelecao();
      gravar("replaceState");
      veioDe = { area: area, dir: dir };
      area = chave;
      if (chave !== "meus" && filtros[chave]) filtros[chave] = semFiltro();
      emFoco = "";
      pos++;
      var carga = carregarSePreciso();
      desenhar();
      aoTopo();
      gravar("pushState");
      return carga;
    }
    function carregarSePreciso() {
      if (area === "pacotes") return Promise.resolve(true);
      if (area === "publicos" || ac.estado("minha") !== "pronto") return carregar();
      return Promise.resolve(true);
    }

    /* O cabeçalho do site fica fixo: o que gruda no alto começa abaixo dele. */
    function medirTopo() {
      var t = document.querySelector(".app-topo");
      if (!t) return;
      function medir() { document.documentElement.style.setProperty("--hbb-topo", Math.round(t.offsetHeight) + "px"); }
      medir();
      if (global.ResizeObserver) new global.ResizeObserver(medir).observe(t);
    }
    function altoDaTela() { var t = document.querySelector(".app-topo"); return t ? Math.max(0, t.getBoundingClientRect().bottom) : 0; }
    function aoTopo() {
      if (dentroNoCelular() || !nos) { global.scrollTo(0, 0); return; }
      var t = nos.corpo.getBoundingClientRect().top - altoDaTela() - 8;
      if (t < 0) global.scrollBy(0, t);
    }
    /* A rolagem de volta: a lista precisa ter altura para ela. */
    function irAte(y) {
      if (y > 0 && nos) nos.caixas.forEach(function (x) { I().completar(x.ul, x.chaves, montar); });
      pintarEstados();
      global.scrollTo(0, y);
    }

    /* =================================================================
       A CONSULTA
       ================================================================= */

    function pergunta() {
      var f = filtro();
      return { area: area, dir: dir, busca: U.chaveDeBusca(f.busca), alcance: f.alcance, sistema: f.sistema, tipo: f.tipo, natureza: f.natureza, ordem: ordens[area] };
    }
    function minhasPublicas() { return ac.minhas().filter(function (r) { return r.visibilidade === "publico"; }); }
    function consultar() {
      var t = c.textos, q = pergunta();
      fonte = ac.consulta({ casaBusca: t.casaBusca, casaTipo: t.casaTipo, sistemaDe: t.sistemaDe, nomeDoSistema: t.nomeDoSistema, rotulo: t.rotulo, chaveDeBusca: U.chaveDeBusca });
      if (area !== "publicos") return Org().consultar(q, fonte);
      var r = Org().consultarPublicas(q, fonte, minhasPublicas(), ac.publicasDeOutros());
      fonte = Object.assign({}, fonte, { registro: r.registro });
      return r;
    }

    /* As opções de cada filtro, com quantos cada uma mostraria. */
    function facetas() {
      var q = pergunta(), f = fonte, t = c.textos;
      var alcance = area === "publicos" ? minhasPublicas().map(function (r) { return A().daCriacao(r.id); }).concat(ac.publicasDeOutros().map(function (r) { return A().doFavorito(r.id); })) : Org().alcance(q, f);
      function sem(campo) { var y = Object.assign({}, q); y[campo] = ""; return alcance.filter(function (k) { return Org().passa(k, y, f); }); }
      function registros(l) { return l.map(f.registro).filter(Boolean); }
      var rt = registros(sem("tipo")), rs = registros(sem("sistema")), porSistema = {}, n = sem("natureza");
      rs.forEach(function (r) { var s = t.sistemaDe(r); porSistema[s] = (porSistema[s] || 0) + 1; });
      return {
        tipos: t.tipos(rt).filter(function (x) { return x.chave; }).map(function (x) { return { valor: x.chave, rotulo: x.rotulo, n: rt.filter(function (r) { return t.casaTipo(r, x.chave); }).length }; })
          .filter(function (x) { return x.n || x.valor === q.tipo; }),
        sistemas: t.sistemas().filter(function (s) { return porSistema[s.id] || s.id === q.sistema; }).map(function (s) { return { valor: s.id, rotulo: s.nome, n: porSistema[s.id] || 0 }; }),
        naturezas: area === "meus" && dir !== TODAS && G.favoritos().length ? [{ valor: "proprias", rotulo: "Criadas por mim" }, { valor: "favoritas", rotulo: "Favoritos" }].map(function (x) {
          x.n = n.filter(function (k) { return A().ehFavorito(k) === (x.valor === "favoritas"); }).length;
          return x;
        }) : [],
      };
    }

    function item(k) {
      var id = A().idDa(k), lugar = v && v.resultado && area !== "publicos" ? localDe(k) : null, m = G.montagem();
      if (A().ehPasta(k)) {
        var i = m.info[id], dentro = modo() === "grade" ? Org().conteudosDe(m, id).slice(0, 40).map(ac.registro).filter(Boolean) : [];
        return { chave: k, nome: i.nome, estado: "pasta", dentro: i, previas: dentro.length ? c.textos.previas(dentro, 4) : [], local: lugar };
      }
      var r = fonte ? fonte.registro(k) : ac.registro(k), fav = A().ehFavorito(k), f = fav ? G.favorito(id) : null;
      if (!r) return { chave: k, nome: "Criação indisponível", estado: "indisponivel", resumo: f && f.desde ? "Favorita desde " + U.dataCurta(f.desde) : "", local: lugar };
      var t = c.textos, sis = t.sistemaDe(r);
      return {
        chave: k, registro: r, nome: r.nome || "Sem nome", estado: fav ? (f ? "favorito" : "alheia") : r.visibilidade === "publico" ? "publica" : "privada",
        tipo: t.rotulo(r), sistema: sis !== "universal" || r.modelo ? t.nomeDoSistema(sis) : "", resumo: t.resumo(r), autor: fav ? r.autor || "" : "",
        quando: r.atualizadoEm ? U.dataCurta(r.atualizadoEm) : "", etiqueta: r.etiqueta || null, local: lugar, estrela: fav && area === "publicos" && G.completa() ? !!f : undefined,
      };
    }
    function localDe(k) {
      var id = G.lugarDe(k);
      return id === pastaAberta() ? null : { id: id, nome: nomeDoLugar(id), caminho: caminhoEmTexto(id) };
    }
    function nomeDe(k) {
      if (A().ehPasta(k)) return nomeDoLugar(A().idDa(k));
      var r = ac.registro(k);
      return r ? r.nome || "Sem nome" : A().ehFavorito(k) ? "uma criação indisponível" : "uma criação de outro aparelho";
    }

    /* =================================================================
       O DESENHO
       -----------------------------------------------------------------
       O esqueleto só é refeito quando a pessoa muda de área, de tamanho de
       tela ou de estado; o resto troca pedaços, e a lista só os itens que
       mudaram. O campo de busca nunca é refeito enquanto se digita.
       ================================================================= */

    function parado() { return !!passo || !!(gesto && gesto.ativo()); }

    function desenhar() {
      if (!c.painel()) return;
      if (parado()) { devido = true; return; }
      devido = false;
      if (area === "pacotes") {
        var antes = focoAgora();
        v = null;
        montarEsqueleto();
        pintarCabecalho();
        devolverFoco(antes);
        gravarLogo();
        return;
      }
      if (estado() === "pronto") { conferirLugar(); conferirFiltros(); v = consultar(); S.restringir(v.chaves); } else v = null;

      var foco = focoAgora();
      montarEsqueleto();
      pintarCabecalho();
      por(nos.aviso, avisoDaInstalacao());
      if (v) {
        if (nos.lateral) pintarLateral();
        pintarCaminho();
        pintarFerramentas();
        pintarFiltros();
        pintarConteudo();
        pintarFaixa();
        if (!S.n() && !estreito()) selecionando = false;
      }
      devolverFoco(foco);
      gravarLogo();
    }

    /* Um pedaço só troca quando o que ele diz mudou. */
    function por(vao, filhos, sinal) {
      if (sinal !== undefined && vao._sinal === sinal) return;
      vao._sinal = sinal;
      U.trocar(vao, filhos);
    }
    function vao(classe) { return el("div." + classe); }

    function montarEsqueleto() {
      var cel = estreito(), chave = area === "pacotes" ? area : [area, cel, dentroNoCelular(), comArvore(), estado() === "pronto" ? "pronto" : estado() + (ac.falha("minha") || ac.falha("publicas") ? "!" : "")].join("|");
      if (nos && nos.chave === chave && nos.corpo.isConnected) return;
      var n = { chave: chave, topo: vao("hbb-vao"), abas: vao("hbb-vao"), aviso: vao("hbb-vao"), caixas: [] };
      n.conteudo = el("div.hbb-conteudo", { tabindex: "-1" });
      n.corpo = el("div.hbb", { dataset: { area: area }, class: (cel ? "hbb--celular " : "") + (comArvore() ? "hbb--com-arvore" : "") });
      if (area === "pacotes") n.corpo = c.pacotes ? c.pacotes.painel() : el("p.t-mini", { texto: "Os pacotes não carregaram nesta página." });
      else if (estado() !== "pronto") {
        U.trocar(n.conteudo, estado() === "erro" ? UI.erroDeTela(ac.falha("minha") || ac.falha("publicas"), function () { carregar(); })
          : UI.carregando("Consultando biblioteca", modo() === "grade" ? { forma: "icones", itens: 12 } : { forma: "lista", retrato: "quadrado", etiquetas: 1, linhas: 1, tamanho: "medio" }));
        n.corpo.appendChild(n.conteudo);
      } else {
        n.caminho = vao("hbb-caminho");
        n.ferramentas = vao("hbb-ferramentas");
        n.segmento = vao("hbb-vao");
        n.busca = campoDeBusca();
        n.selecoes = vao("hbb-selecoes");
        n.faixa = vao("hbb-faixa");
        n.lateral = comArvore() ? montarLateral() : null;
        n.barra = el("div.hbb-barra", {}, [n.caminho, cel ? null : n.ferramentas]);
        n.filtros = el("div.hbb-filtros", { role: "search" }, [n.busca, n.selecoes]);
        /* Fora de Minha biblioteca não há caminho: uma linha só. */
        if (area !== "meus" && !cel) n.filtros.appendChild(n.ferramentas);
        U.trocar(n.corpo, [n.lateral, el("div.hbb-principal", {}, [area === "meus" ? n.barra : null, n.segmento, n.filtros, n.faixa, n.conteudo])]);
        n.conteudo.addEventListener("click", aoClicar);
        n.conteudo.addEventListener("keydown", aoTeclar);
        n.conteudo.addEventListener("focusin", aoFocar);
        if (global.ResizeObserver && !cel && area === "meus") { n.olheiro = new global.ResizeObserver(function () { ajustarCaminho(); }); n.olheiro.observe(n.barra); }
      }
      if (nos && nos.olheiro) nos.olheiro.disconnect();
      nos = n;
      c.painel().classList.toggle("hbb-dentro", dentroNoCelular());
      U.trocar(c.painel(), [n.topo, n.abas, el("section.hb-painel", { id: "hb-lista", role: "tabpanel", "aria-labelledby": "hb-aba-" + area }, [n.aviso, n.corpo])]);
    }

    /* ---------- cabeçalho e áreas ---------- */

    function contagem(chave) {
      if (chave === "pacotes") return c.pacotes ? c.pacotes.total() : null;
      if (ac.estado("minha") !== "pronto") return null;
      if (chave === "publicos") return ac.estado("publicas") === "pronto" ? minhasPublicas().length + ac.publicasDeOutros().length : null;
      return chave === "favoritos" ? G.favoritos().length : ac.minhas().length;
    }
    function plural(n, um, varios) { return n + " " + (n === 1 ? um : varios); }

    function cabecalho() {
      var n = contagem(area), nome = AREAS.filter(function (a) { return a.chave === area; })[0].rotulo;
      var textos = { meus: ["criação", "criações"], favoritos: ["favorito", "favoritos"], publicos: ["criação pública", "criações públicas"], pacotes: ["pacote", "pacotes"] }[area];
      var acoes = area === "pacotes" ? c.pacotes ? c.pacotes.acoes() : [] : estreito() ? [
        el("button.r-botao.r-botao--principal", { type: "button", texto: "+ Criar", dataset: { foco: "criar" }, onclick: criarAqui }),
        el("button.r-icone.hbb-mais", { type: "button", "aria-haspopup": "menu", "aria-label": "Mais opções da biblioteca", dataset: { foco: "mais" }, onclick: function (ev) { menuGeral(ev.currentTarget); } }, [UI.simbolo("tresPontos")]),
      ] : [
        el("a.r-botao.r-botao--fantasma.hb-catalogo", { href: c.catalogo.href, texto: c.catalogo.rotulo }),
        el("button.r-botao", { type: "button", texto: "Importar", dataset: { foco: "importar" }, onclick: importarAqui }),
        el("button.r-botao.r-botao--principal", { type: "button", texto: "+ Criar", dataset: { foco: "criar" }, onclick: criarAqui }),
      ];
      /* No celular a área já está escrita logo abaixo, e os botões ficam ao
         lado do título. */
      return global.RAMAApp.titulo({ titulo: "Homebrew", trilha: [(estreito() ? "" : nome + " // ") + (typeof n === "number" ? plural(n, textos[0], textos[1]) : "…")], acoes: acoes });
    }
    function criarAqui() { largarAviso(); c.fazer.criar(pastaAberta() || ""); }
    function importarAqui() { largarAviso(); c.fazer.importar(pastaAberta() || ""); }

    function pintarCabecalho() {
      var fundo = dentroNoCelular();
      por(nos.topo, fundo ? [] : [cabecalho()], [area, contagem(area), estreito(), fundo].join("|"));
      por(nos.abas, fundo ? [] : [abas()], [area, fundo].concat(AREAS.map(function (a) { return contagem(a.chave); })).join("|"));
    }

    function abas() {
      return el("div.r-abas.abas-contexto.hb-abas", { role: "tablist", "aria-label": "Áreas do Homebrew" }, AREAS.map(function (a) {
        var ativa = area === a.chave, n = contagem(a.chave);
        return el("button.r-aba", {
          type: "button", role: "tab", id: "hb-aba-" + a.chave, "aria-selected": String(ativa), "aria-controls": "hb-lista", tabindex: ativa ? "0" : "-1",
          dataset: { foco: "hb-aba-" + a.chave },
          onclick: function () { trocarArea(a.chave); },
          onkeydown: function (ev) {
            if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
            ev.preventDefault();
            var i = AREAS.indexOf(a), outra = AREAS[(i + (ev.key === "ArrowRight" ? 1 : AREAS.length - 1)) % AREAS.length].chave;
            trocarArea(outra);
            var no = c.painel().querySelector("#hb-aba-" + outra);
            if (no) no.focus();
          },
        }, [el("span", { texto: estreito() && a.curto ? a.curto : a.rotulo }), typeof n === "number" && !estreito() ? el("span.abas-contexto__n", { texto: " (" + n + ")" }) : null]);
      }));
    }

    function avisoDaInstalacao() {
      if (estado() !== "pronto" || G.completa() || (area === "favoritos" && G.disponivel())) return [];
      return [el("p.t-mini.aviso-organizacao", {
        texto: !G.disponivel() ? "As pastas não estão disponíveis agora: a leitura falhou ou falta preparar a planilha (setupRama no Apps Script). A biblioteca continua completa."
          : "Subpastas, favoritos, ordem personalizada e ações em conjunto dependem de atualizar o servidor (Apps Script) e rodar setupRama. O resto da biblioteca continua funcionando.",
      })];
    }

    /* ---------- a lateral ---------- */

    function expansao() {
      if (abertasDe !== c.conta()) { abertasDe = c.conta(); abertas = lerLocal("rama.homebrew.abertas." + abertasDe) || {}; }
      return abertas;
    }
    function montarLateral() {
      arvore = global.RAMAArvoreTela.criar({
        rotulo: "Pastas", raiz: RAIZ, montagem: G.montagem,
        aberta: function (id) { return !!expansao()[id]; },
        abrir: function (id, sim) {
          if (sim) expansao()[id] = 1; else delete expansao()[id];
          Object.keys(abertas).forEach(function (x) { if (!info(x)) delete abertas[x]; });
          gravarLocal("rama.homebrew.abertas." + abertasDe, abertas);
        },
        atual: pastaAberta, aoIr: function (id, teclado) { ir(id, { naArvore: teclado }); }, filtro: function () { return U.chaveDeBusca(filtroDaArvore); },
        numero: function (id) { return id ? info(id).todos : 0; },
        acoes: function (id, no) { menuDaArvore(id, no, null); },
        tecla: function (ev, id) {
          if (ev.key === "F2" && id) { renomear(id); return true; }
          if (ev.key === "Delete" && id) { excluir([A().daPasta(id)]); return true; }
          return false;
        },
      });
      var campo = el("input.r-entrada.hbb-lateral__filtro", {
        type: "search", placeholder: "Filtrar pastas", "aria-label": "Filtrar pastas", value: filtroDaArvore, dataset: { foco: "filtro-pastas" },
        oninput: function (ev) { filtroDaArvore = ev.target.value; arvore.atualizar(); },
      });
      var l = el("aside.hbb-lateral", { "aria-label": "Pastas da biblioteca" }, [
        vao("hbb-atalhos"),
        el("div.hbb-lateral__cab", {}, [
          el("h2.t-secao", { texto: "Pastas" }),
          el("button.r-icone", { type: "button", title: "Nova pasta", "aria-label": "Nova pasta em " + RAIZ, dataset: { foco: "nova-pasta-lateral" }, onclick: function () { novaPasta(pastaAberta() || ""); } }, [UI.simbolo("pastaMais", 16)]),
        ]),
        campo, el("div.hbb-lateral__rolagem", {}, [arvore.el]),
      ]);
      l._campo = campo;
      return l;
    }
    function atalhos() {
      var m = G.montagem(), soltos = (m.ordem[""] || []).filter(function (k) { return !A().ehPasta(k); }).length;
      return [{ dir: TODAS, rotulo: "Todas as criações", curto: "Todas", n: ac.minhas().length, icone: "grade" }, { dir: SOLTAS, rotulo: "Sem pasta", curto: "Sem pasta", n: soltos, icone: "semPasta" }];
    }
    function pintarLateral() {
      var l = nos.lateral, itens = atalhos();
      por(l.querySelector(".hbb-atalhos"), itens.map(function (a) {
        return el("button.hbb-atalho", { type: "button", "aria-current": dir === a.dir ? "true" : null, dataset: Object.assign({ foco: "atalho-" + a.dir }, a.dir === SOLTAS ? { destino: "" } : {}), onclick: function () { ir(a.dir); } },
          [UI.simbolo(a.icone, 16), el("span", { texto: a.rotulo }), el("span.hbb-atalho__n", { texto: String(a.n) })]);
      }), itens.map(function (a) { return a.n + (dir === a.dir ? "!" : ""); }).join("|"));
      l._campo.hidden = quantasPastas() <= FILTRAR_ARVORE && !filtroDaArvore;
      /* A pasta aberta fica à vista na árvore; as outras, como a pessoa as
         deixou. */
      if (l._dir !== dir) { l._dir = dir; if (pastaAberta()) arvore.mostrar(dir); else arvore.atualizar(); } else arvore.atualizar();
    }

    /* ---------- o caminho ---------- */

    function pintarCaminho() {
      if (area !== "meus") return;
      if (estreito()) {
        if (!dentroNoCelular()) { por(nos.caminho, [], "raiz"); nos.barra.hidden = true; return; }
        var i = info(dir);
        por(nos.caminho, [
          el("button.r-icone.hbb-voltar", { type: "button", "aria-label": "Voltar para " + nomeDoLugar(i.pai), dataset: { foco: "voltar" }, onclick: subir }, [UI.simbolo("esquerda", 18)]),
          el("button.hbb-onde", { type: "button", "aria-haspopup": "menu", "aria-label": i.nome + ". Caminho: " + caminhoEmTexto(dir), dataset: { foco: "onde" }, onclick: function (ev) { menuDoCaminho(ev.currentTarget, caminhoDe(dir).slice(0, -1)); } }, [
            el("span.hbb-onde__pai", { texto: [RAIZ].concat(caminhoDe(dir).slice(0, -1).map(nomeDoLugar)).join(" › ") }),
            el("strong.hbb-onde__nome", { texto: i.nome }),
          ]),
          el("button.r-icone", { type: "button", "aria-haspopup": "menu", "aria-label": "Criar em " + i.nome, dataset: { foco: "criar-aqui" }, onclick: function (ev) { menuDeCriar(ev.currentTarget); } }, [UI.simbolo("mais", 18)]),
          el("button.r-icone", { type: "button", "aria-haspopup": "menu", "aria-label": "Opções da pasta " + i.nome, dataset: { foco: "opcoes-pasta" }, onclick: function (ev) { menuDaArvore(dir, ev.currentTarget, null); } }, [UI.simbolo("tresPontos", 18)]),
        ], caminhoEmTexto(dir) + "|" + dir);
        return;
      }
      var l = caminhoDe(pastaAberta() || ""), migalhas = [migalha("", RAIZ, dir === "")];
      if (!real()) migalhas.push(migalha(null, dir === TODAS ? "Todas as criações" : "Sem pasta", true));
      l.forEach(function (id) { migalhas.push(migalha(id, nomeDoLugar(id), id === dir)); });
      por(nos.caminho, [
        el("nav.hbb-migalhas", { "aria-label": "Caminho" }, [el("ol", {}, migalhas)]),
        pastaAberta() ? el("button.r-icone.hbb-caminho__menu", { type: "button", "aria-haspopup": "menu", "aria-label": "Opções da pasta " + nomeDoLugar(dir), title: "Opções desta pasta", dataset: { foco: "opcoes-pasta" }, onclick: function (ev) { menuDaArvore(dir, ev.currentTarget, null); } }, [UI.simbolo("tresPontos", 16)]) : null,
      ], dir + "|" + caminhoEmTexto(pastaAberta() || ""));
      ajustarCaminho();
    }
    function migalha(id, nome, atual) {
      return el("li.hbb-migalha", { dataset: id === null ? {} : { pasta: id } }, [atual
        ? el("span.hbb-migalha__aqui", { "aria-current": "page", title: nome, texto: nome })
        : el("button.hbb-migalha__ir", { type: "button", title: nome, texto: nome, dataset: { destino: id, foco: "migalha-" + id }, onclick: function () { ir(id); } })]);
    }
    /* Não coube: os níveis do meio viram um “…”, que os mostra num menu; depois
       a raiz encolhe, e por fim entra nele também. O nome da pasta aberta é o
       último a ser cortado. */
    function ajustarCaminho() {
      var ol = nos && nos.caminho && nos.caminho.querySelector(".hbb-migalhas ol");
      if (!ol) return;
      var l = U.$$(".hbb-migalha", ol), resto = ol.querySelector(".hbb-migalha--resto"), aqui = ol.querySelector(".hbb-migalha__aqui");
      if (resto) { resto.remove(); l = l.filter(function (x) { return x !== resto; }); }
      l.forEach(function (x) { x.hidden = false; });
      l[0].classList.remove("hbb-migalha--curta");
      if (l.length < 2 || cabe()) return;
      var escondidas = [], meio = l.slice(1, -1), raiz = l[0];
      resto = el("li.hbb-migalha.hbb-migalha--resto", {}, [
        el("button.hbb-migalha__ir", { type: "button", "aria-haspopup": "menu", "aria-label": "Outras pastas do caminho", texto: "…", onclick: function (ev) { menuDoCaminho(ev.currentTarget, escondidas); } }),
      ]);
      if (meio.length) ol.insertBefore(resto, l[1]);
      while (meio.length && !cabe()) { var x = meio.shift(); x.hidden = true; escondidas.push(x.dataset.pasta); }
      if (cabe()) return;
      raiz.classList.add("hbb-migalha--curta");
      if (cabe()) return;
      raiz.hidden = true;
      escondidas.unshift("");
      ol.insertBefore(resto, l[1]);
      /* Um nome comprido demais para qualquer largura fica com metade dela. */
      function cabe() { return ol.scrollWidth <= ol.clientWidth + 1 && (!aqui || aqui.scrollWidth <= aqui.clientWidth + 1 || aqui.clientWidth > ol.clientWidth / 2); }
    }
    function menuDoCaminho(botao, pastas) {
      var cel = estreito(), l = (cel ? [""] : []).concat(pastas);
      abrirOpcoes(botao, {
        titulo: "Caminho", semTitulo: true, itens: l.map(function (id, i) { return { rotulo: new Array(i + 1).join("\u00a0\u00a0\u00a0") + nomeDoLugar(id), icone: id ? "pasta" : "arquivo", aoClicar: function () { ir(id); } }; }),
      });
    }

    /* ---------- as ferramentas ---------- */

    function ferramenta(rotulo, icone, fn, o) {
      var x = o || {};
      return el("button.r-icone.hbb-ferramenta", { type: "button", title: rotulo, "aria-label": rotulo, "aria-pressed": x.ligada === undefined ? null : String(x.ligada), "aria-haspopup": x.menu ? "menu" : null, dataset: { foco: "ferramenta-" + icone }, onclick: fn }, [UI.simbolo(icone, 16), x.texto ? el("span", { texto: x.texto }) : null]);
    }
    function ferramentas() {
      var m = modo(), l = [];
      if (area === "meus" && G.disponivel() && pastaAberta() !== null && !estreito()) l.push(ferramenta("Nova pasta", "pastaMais", function () { novaPasta(pastaAberta()); }, { texto: "Nova pasta" }));
      l.push(ferramenta("Ordenar: " + ORDENS[ordemAgora()], "ordenar", function (ev) { menuDeOrdem(ev.currentTarget); }, { menu: true, texto: estreito() ? "" : ORDENS[ordemAgora()] }));
      l.push(el("div.hbb-modos", { role: "group", "aria-label": "Como mostrar" }, [["lista", "Lista"], ["grade", "Grade"]].map(function (x) { return ferramenta(x[1], x[0], function () { mudarModo(x[0]); }, { ligada: m === x[0] }); })));
      if (!estreito() && area === "meus" && quantasPastas()) l.push(ferramenta("Pastas ao lado", "lateral", function () { gravarTexto("rama.homebrew.exibicaoDesktop", comArvore() ? "abas" : "lateral"); desenhar(); }, { ligada: comArvore() }));
      if (estreito() && podeSelecionar() && v.chaves.length) l.push(ferramenta("Selecionar", "selecionar", function () { selecionando = true; desenhar(); }, {}));
      return l;
    }
    function gravarTexto(k, t) { try { global.localStorage.setItem(k, t); } catch (e) { /* só não lembra */ } }
    /* Fora de um diretório não há ordem personalizada: vale o nome. */
    function ordemAgora() { return ordens[area] === "manual" && (!v || !v.reordena || !G.completa()) ? "nome" : ordens[area]; }
    function pintarFerramentas() {
      var sinal = [area, modo(), ordemAgora(), comArvore(), quantasPastas() > 0, pastaAberta() !== null, G.completa(), !!v.chaves.length].join("|");
      if (!estreito()) por(nos.ferramentas, ferramentas(), sinal);
      var comSegmento = area === "meus" && quantasPastas() > 0 && !comArvore() && !dentroNoCelular();
      por(nos.segmento, comSegmento ? [el("div.exibicao__opcoes.hbb-segmento", { role: "group", "aria-label": "O que mostrar" }, [{ dir: "", curto: "Pastas" }].concat(atalhos()).map(function (a) {
        var aqui = a.dir === "" ? pastaAberta() !== null : dir === a.dir;
        return el("button.exibicao__opcao", { type: "button", "aria-pressed": String(aqui), dataset: { foco: "segmento-" + a.dir }, onclick: function () { ir(a.dir); } }, [el("span", { texto: a.curto }), a.n === undefined ? null : el("span.hbb-segmento__n", { texto: String(a.n) })]);
      }))] : [], comSegmento ? dir + atalhos().map(function (a) { return a.n; }).join("|") : "");
    }
    function mudarModo(m) {
      if (m === modo()) return;
      global.RAMAPreferencias.salvar(estreito() ? "bibliotecaNoCelular" : "bibliotecaNoComputador", m);
      desenhar();
      anunciar(m === "grade" ? "Em grade." : "Em lista.");
    }
    function mudarOrdem(o) { ordens[area] = o; gravarLocal("rama.homebrew.ordem", ordens); desenhar(); anunciar("Ordem: " + ORDENS[ordemAgora()] + "."); }
    function menuDeOrdem(botao) {
      var agora = ordemAgora(), aqui = v && (v.reordena || (pastaAberta() !== null && !v.resultado));
      abrirOpcoes(botao, {
        titulo: "Ordenar por", itens: ORDENS_DA_AREA[area].filter(function (o) { return o !== "manual" || (aqui && G.completa()); }).map(function (o) {
          return { rotulo: ORDENS[o], marcado: o === agora, aoClicar: function () { mudarOrdem(o); } };
        }),
      });
    }

    /* ---------- busca e filtros ---------- */

    function campoDeBusca() {
      var digitando = 0;
      return el("div.r-busca.hbb-busca", { dataset: { fixo: "busca" } }, [
        el("span.r-busca__marca", {}, [UI.simbolo("busca")]),
        el("input.r-entrada", {
          type: "search", "aria-controls": "hb-lista", dataset: { foco: "busca" }, autocomplete: "off",
          oninput: function (ev) {
            filtro().busca = ev.target.value;
            clearTimeout(digitando);
            digitando = setTimeout(desenhar, ac.minhas().length > 300 ? 120 : 0);
          },
          onkeydown: function (ev) { if (ev.key === "ArrowDown" && v && v.chaves.length) { ev.preventDefault(); focarItem(v.chaves[0]); } },
        }),
      ]);
    }
    function pintarFiltros() {
      var campo = nos.busca.querySelector("input"), f = filtro();
      if (campo.value !== f.busca) campo.value = f.busca;
      var onde = area === "favoritos" ? "nos favoritos" : area === "publicos" ? "nas públicas" : pastaAberta() ? "em " + nomeDoLugar(dir) : dir === SOLTAS ? "em Sem pasta" : "na biblioteca";
      campo.placeholder = "Buscar " + onde;
      campo.setAttribute("aria-label", "Buscar " + onde);
      /* Uma pasta vazia, ou uma biblioteca que ainda não começou, não tem o
         que procurar. */
      nos.filtros.hidden = !filtrando() && !v.total && !(pastaAberta() !== null && ac.minhas().length + G.favoritos().length);
      if (nos.filtros.hidden) return;
      var x = facetas(), campos = [
        { chave: "tipo", todos: "Todos os tipos", rotulo: "Tipo", opcoes: x.tipos, minimo: 2 },
        { chave: "sistema", todos: "Todos os sistemas", rotulo: "Sistema", opcoes: x.sistemas, minimo: 2 },
        { chave: "natureza", todos: "Minhas e favoritos", rotulo: "Origem", opcoes: x.naturezas, minimo: 1 },
      ].filter(function (y) { return y.opcoes.length >= y.minimo || f[y.chave]; }).map(function (y) {
        return { chave: y.chave, rotulo: y.rotulo, valor: f[y.chave], opcoes: [{ valor: "", rotulo: y.todos }].concat(y.opcoes.map(function (o) { return { valor: o.valor, rotulo: o.rotulo + " (" + o.n + ")" }; })), aoMudar: function (valor) { filtro()[y.chave] = valor; desenhar(); } };
      });
      var sinal = estreito() + JSON.stringify(campos);
      if (estreito()) {
        var ligados = campos.filter(function (y) { return y.valor; });
        por(nos.selecoes, campos.length ? [el("button.r-botao.hbb-filtrar", { type: "button", "aria-haspopup": "dialog", class: ligados.length ? "hbb-filtrar--ligado" : "", dataset: { foco: "filtrar" }, "aria-label": ligados.length ? "Filtros, " + ligados.length + (ligados.length === 1 ? " ligado" : " ligados") : "Filtros", onclick: function () { largarAviso(); J().filtros({ campos: campos, limpar: limparFiltros }); } },
          [UI.simbolo("filtro", 16), ligados.length ? el("span.hbb-filtrar__n", { texto: String(ligados.length) }) : null])] : [], sinal);
        return;
      }
      por(nos.selecoes, campos.map(function (y) {
        return el("select.r-selecao", { "aria-label": "Filtrar por " + y.rotulo.toLowerCase(), class: y.valor ? "hbb-selecao-ligada" : "", dataset: { foco: "filtro-" + y.chave }, onchange: function (ev) { y.aoMudar(ev.target.value); } },
          y.opcoes.map(function (o) { return el("option", { value: o.valor, texto: o.rotulo, selected: o.valor === y.valor }); }));
      }), sinal);
    }
    function limparFiltros() { filtros[area] = semFiltro(); desenhar(); }

    /* Um filtro só vale enquanto dá para vê-lo e desfazê-lo. */
    function conferirFiltros() {
      var f = filtro(), t = c.textos;
      if (!f.sistema && !f.tipo && !f.natureza) return;
      var todos = area === "publicos" ? minhasPublicas().concat(ac.publicasDeOutros()) : area === "favoritos" ? ac.favoritos() : ac.minhas().concat(ac.favoritos());
      if (f.sistema && !todos.some(function (r) { return t.sistemaDe(r) === f.sistema; })) f.sistema = "";
      if (f.tipo && !todos.some(function (r) { return t.casaTipo(r, f.tipo); })) f.tipo = "";
      if (f.natureza && !G.favoritos().length) f.natureza = "";
    }
    /* A pasta aberta sumiu (excluída em outra tela): a de cima dela, ou a
       primeira que ainda existir. */
    function conferirLugar() {
      if (!pastaAberta()) return;
      if (info(dir)) { caminhoVisto = caminhoDe(dir); return; }
      var resta = caminhoVisto.filter(info), id = resta[resta.length - 1] || "";
      dir = id;
      largarSelecao();
      if (nos) UI.avisoAtencao("Esta pasta não existe mais. Você está em " + aspas(nomeDoLugar(id)) + ".");
    }

    /* ---------- a faixa: quantos são, ou a seleção ---------- */

    function dizerQuantos() {
      /* Lugar vazio: quem diz isso é a mensagem no meio da tela. */
      if (!v || (v.vazio && !filtrando())) return "";
      if (area === "favoritos") return v.resultado ? v.chaves.length + " de " + plural(v.total, "favorito", "favoritos") : plural(v.total, "favorito", "favoritos");
      if (area === "publicos") return v.resultado ? v.chaves.length + " de " + plural(v.total, "criação", "criações") : plural(v.total, "criação", "criações");
      if (filtrando()) return plural(v.chaves.length, "resultado", "resultados");
      if (dir === TODAS) return plural(v.total, "criação", "criações");
      return J().juntar([v.pastas ? plural(v.pastas, "pasta", "pastas") : "", v.conteudos ? plural(v.conteudos, "item", "itens") : ""].filter(Boolean));
    }
    function escolhaDeAlcance() {
      if (!filtrando() || pastaAberta() === null || !quantasPastas()) return null;
      var f = filtro(), l = !dir ? [["aqui", "Fora de pastas"], ["dentro", "Toda a biblioteca"]]
        : info(dir).todasAsPastas ? [["aqui", "Só nesta pasta"], ["dentro", "Com subpastas"], ["tudo", "Toda a biblioteca"]] : [["dentro", "Nesta pasta"], ["tudo", "Toda a biblioteca"]];
      if (!l.some(function (x) { return x[0] === f.alcance; })) f.alcance = "dentro";
      return el("div.hbb-alcance", { role: "group", "aria-label": "Onde procurar" }, l.map(function (x) {
        return el("button.filtro", { type: "button", "aria-pressed": String(f.alcance === x[0]), dataset: { foco: "alcance-" + x[0] }, texto: x[1], onclick: function () { f.alcance = x[0]; desenhar(); } });
      }));
    }
    function podeSelecionar() { return G.completa(); }
    function escolhiveis() { return !v ? [] : area === "publicos" ? v.outras : v.chaves; }

    function pintarFaixa() {
      var cel = estreito(), n = S.n(), ligada = n > 0 || (cel && selecionando);
      /* No celular a faixa desce para o pé da tela: o vão dela fica, para a
         lista não andar debaixo do dedo. */
      if (cel && ligada && !nos.vao) nos.vao = nos.conteudo.getBoundingClientRect().top - nos.faixa.getBoundingClientRect().top;
      if (!ligada) nos.vao = 0;
      nos.conteudo.style.marginTop = cel && nos.vao ? Math.round(nos.vao) + "px" : "";
      nos.faixa.classList.toggle("hbb-faixa--selecao", ligada);
      nos.corpo.classList.toggle("hbb--selecionando", ligada);
      document.documentElement.classList.toggle("hbb-com-selecao", ligada && cel);
      var tudo = escolhiveis(), alcance = escolhaDeAlcance();
      if (!ligada) {
        por(nos.faixa, [
          el("p.hbb-faixa__n", { role: "status", texto: dizerQuantos() }), alcance,
          filtrando() ? el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Limpar", "aria-label": "Limpar a busca e os filtros", dataset: { foco: "limpar" }, onclick: limparFiltros }) : null,
          cel ? el("div.hbb-ferramentas", {}, ferramentas()) : null,
        ], ["n", dizerQuantos(), filtro().alcance, !!alcance, filtrando(), cel, cel ? modo() + ordemAgora() + !!v.chaves.length : "", dir].join("|"));
        return;
      }
      var t = S.tipos(), falta = tudo.length - n;
      var botoes = I().acoesDoConjunto(t, { area: area, completa: G.completa(), emPasta: S.lista().some(function (k) { return !A().ehPasta(k) && !!G.lugarDe(k); }) });
      por(nos.faixa, [
        el("button.r-icone.hbb-faixa__fim", { type: "button", "aria-label": "Limpar a seleção", title: "Limpar a seleção (Esc)", dataset: { foco: "fim-selecao" }, onclick: function () { largarSelecao(); desenhar(); } }, [UI.simbolo("x", 16)]),
        el("p.hbb-faixa__n", { role: "status" }, n ? [el("strong", { texto: plural(n, "selecionado", "selecionados") }), el("span", { texto: (t.pastas ? 1 : 0) + (t.criacoes ? 1 : 0) + (t.favoritos ? 1 : 0) > 1 ? J().contar(t) : "" })] : [el("span", { texto: "Toque nos itens" })]),
        falta > 0 ? el("button.r-botao.r-botao--mini.r-botao--fantasma.hbb-faixa__todos", { type: "button", dataset: { foco: "todos" }, texto: "Selecionar " + (v.resultado || area !== "meus" ? "os " + tudo.length + " resultados" : tudo.length === 1 ? "o único item" : "os " + tudo.length + " daqui"), onclick: function () { S.todos(tudo); desenhar(); } }) : null,
        el("div.hbb-faixa__acoes", {}, botoes.map(function (id) {
          var r = DO_CONJUNTO[id];
          return el("button.r-botao.r-botao--mini", { type: "button", class: r.perigo ? "r-botao--perigo" : id === "mover" || id === "favoritar" ? "r-botao--principal" : "", dataset: { foco: "conjunto-" + id }, onclick: function () { fazerConjunto(id); } }, [UI.simbolo(r.icone, 14), el("span", { texto: r.rotulo })]);
        })),
      ], ["s", n, t.pastas, t.criacoes, falta, tudo.length, botoes.join(","), dir, area, cel].join("|"));
    }

    /* ---------- o conteúdo ---------- */

    var desenhos = { miniatura: c.textos.miniatura, previa: c.textos.previa };
    function montar(k) {
      var x = item(k), m = modo();
      return { sinal: I().sinal(x, m), fazer: function () { return m === "grade" ? I().quadro(x, desenhos) : I().linha(x, desenhos); } };
    }

    function pintarConteudo() {
      nos.corpo.dataset.modo = modo();
      nos.conteudo.setAttribute("aria-label", area === "meus" ? "Conteúdo de " + (dir === TODAS ? "Todas as criações" : dir === SOLTAS ? "Sem pasta" : nomeDoLugar(dir)) : AREAS.filter(function (a) { return a.chave === area; })[0].rotulo);
      if (v.vazio) { nos.caixas = []; nos.forma = ""; U.trocar(nos.conteudo, [vazio()]); return; }
      var secoes = area !== "publicos" ? [{ chaves: v.chaves }] : [
        { titulo: "De outras contas", chaves: v.outras, vazio: ac.publicasDeOutros().length ? "Nada de outras contas com esses filtros." : "Nenhuma outra conta publicou nada ainda." },
        { titulo: "Minhas públicas", chaves: v.minhas, vazio: minhasPublicas().length ? "Nada seu com esses filtros." : "Nenhuma criação sua está pública. Para publicar, use “Tornar pública” no menu ⋯ dela." },
      ];
      var forma = area + "|" + modo();
      if (nos.forma !== forma) {
        nos.forma = forma;
        nos.caixas = secoes.map(function () { return { ul: el("ul.hbb-itens", { role: "list" }), titulo: el("h2.t-secao.hbb-secao__titulo"), nada: el("p.t-mini.hbb-secao__nada") }; });
        nos.caixas.forEach(function (x) { x.ul._aoCompletar = pintarEstados; });
        U.trocar(nos.conteudo, [modo() === "lista" ? el("div.hbb-colunas") : null].concat(nos.caixas.map(function (x, i) {
          return secoes[i].titulo ? el("section.hbb-secao", {}, [x.titulo, x.nada, x.ul]) : x.ul;
        })));
      }
      if (modo() === "lista") pintarColunas();
      secoes.forEach(function (s, i) {
        var x = nos.caixas[i];
        x.chaves = s.chaves;
        x.ul.hidden = !s.chaves.length;
        if (s.titulo) { x.titulo.textContent = s.titulo + " (" + s.chaves.length + ")"; x.nada.textContent = s.vazio; x.nada.hidden = !!s.chaves.length; }
        I().conciliar(x.ul, s.chaves, montar);
      });
      pintarEstados();
    }
    function pintarColunas() {
      var agora = ordemAgora();
      por(nos.conteudo.querySelector(".hbb-colunas"), [["nome", "Nome"], ["tipo", "Tipo"], ["sistema", "Sistema"], ["atualizacao", "Atualização"]].map(function (x) {
        var ligada = agora === x[0];
        return el("button.hbb-coluna.hbb-col--" + (x[0] === "atualizacao" ? "quando" : x[0]), { type: "button", "aria-pressed": String(ligada), "aria-label": "Ordenar por " + x[1].toLowerCase(), dataset: { foco: "coluna-" + x[0] }, onclick: function () { mudarOrdem(ligada && area === "meus" ? "manual" : x[0]); } }, [x[1], ligada ? UI.simbolo("descer", 11) : null]);
      }), agora + area);
    }

    function cadaNo(fn) { if (nos) nos.caixas.forEach(function (x) { var l = x.ul._nos || {}; Object.keys(l).forEach(function (k) { fn(l[k], k); }); }); }
    function noDe(k) {
      var achou = null;
      cadaNo(function (no, x) { if (x === k) achou = no; });
      if (achou || !nos || !v || v.chaves.indexOf(k) < 0) return achou;
      nos.caixas.forEach(function (x) { if (x.chaves.indexOf(k) >= 0) I().completar(x.ul, x.chaves, montar); });
      pintarEstados();
      return noDe(k);
    }

    /* Marcado, ocupado e por onde o Tab entra: sem refazer o nó. */
    function pintarEstados() {
      if (!v || !nos) return;
      if (v.chaves.indexOf(emFoco) < 0) emFoco = v.chaves[0] || "";
      var livres = {}, seleciona = podeSelecionar();
      escolhiveis().forEach(function (k) { livres[k] = true; });
      cadaNo(function (no, k) {
        var marcado = S.tem(k), caixa = no.querySelector(".hbb-item__marca input");
        no.classList.toggle("hbb-item--marcado", marcado);
        no.classList.toggle("hbb-item--sem-marca", !seleciona || !livres[k]);
        if (caixa.checked !== marcado) caixa.checked = marcado;
        no.classList.toggle("hbb-item--ocupado", !!ocupados[k]);
        if (ocupados[k]) no.setAttribute("aria-busy", "true"); else no.removeAttribute("aria-busy");
        if (ocupados[k]) no.dataset.ocupado = ocupados[k]; else delete no.dataset.ocupado;
        var t = k === emFoco ? 0 : -1;
        if (no._tab !== t) { no._tab = t; U.$$("button, input", no).forEach(function (b) { b.tabIndex = t; }); }
      });
    }

    function vazio() {
      var f = filtro();
      if (v.vazio === "filtros") {
        var partes = [];
        if (procurando()) partes.push("à busca " + aspas(f.busca.trim()));
        if (f.sistema) partes.push("ao sistema " + c.textos.nomeDoSistema(f.sistema));
        if (f.tipo) partes.push("ao tipo escolhido");
        if (f.natureza) partes.push(f.natureza === "favoritas" ? "a “Favoritos”" : "a “Criadas por mim”");
        return UI.vazio({
          titulo: procurando() ? "Nada encontrado" : "Nada com esses filtros",
          texto: "Nenhum item " + (area === "favoritos" ? "dos favoritos" : area === "publicos" ? "público" : pastaAberta() ? "de " + aspas(nomeDoLugar(dir)) : "daqui") + " corresponde " + J().juntar(partes) + "." + (v.fora ? " No resto da biblioteca, " + plural(v.fora, "corresponde", "correspondem") + "." : ""),
          acao: v.fora ? { rotulo: "Procurar em toda a biblioteca", aoClicar: function () { if (real()) f.alcance = "tudo"; else { var g = Object.assign({}, f, { alcance: "tudo" }); ir(""); filtros.meus = g; } desenhar(); } } : { rotulo: "Limpar filtros", aoClicar: limparFiltros },
          acaoSecundaria: v.fora ? { rotulo: "Limpar filtros", aoClicar: limparFiltros } : null,
        });
      }
      if (v.vazio === "favoritos") {
        return UI.vazio(G.completa() ? { titulo: "Nenhum favorito ainda", texto: "Em Públicas, use a estrela para guardar uma criação de outra conta. O favorito acompanha a original e pode ir para as suas pastas.", acao: { rotulo: "Ver Públicas", aoClicar: function () { trocarArea("publicos"); } } }
          : { titulo: "Favoritos ainda indisponíveis", texto: "Eles dependem de atualizar o servidor (Apps Script) e rodar setupRama. Até lá, dá para copiar uma criação pública para a sua biblioteca." });
      }
      if (v.vazio === "publicos") return UI.vazio({ titulo: "Nada publicado ainda", texto: "Quando você ou outra conta tornar uma criação pública, ela aparece aqui.", acao: { rotulo: "Ir para " + RAIZ, aoClicar: function () { trocarArea("meus"); } } });
      if (v.vazio === "pasta") {
        return UI.vazio({
          titulo: "Pasta vazia", texto: "Crie algo aqui, ou traga itens de outra pasta com “Mover para…” ou arrastando.",
          acao: { rotulo: "+ Criar aqui", aoClicar: criarAqui }, acaoSecundaria: G.completa() ? { rotulo: "Nova subpasta", aoClicar: function () { novaPasta(dir); } } : null,
        });
      }
      if (v.vazio === SOLTAS) return UI.vazio({ titulo: "Tudo está em pastas", texto: "Nenhum item fora de pasta.", acao: { rotulo: "Ver as pastas", aoClicar: function () { ir(""); } } });
      if (v.vazio === TODAS) return UI.vazio({ titulo: "Nenhuma criação sua ainda", texto: "Por enquanto a biblioteca só tem favoritos.", acao: { rotulo: "+ Criar", aoClicar: criarAqui } });
      return UI.vazio({
        titulo: "Sua biblioteca está vazia", texto: "Crie um item, uma criatura ou um ritual aqui, ou marque “guardar na biblioteca” ao criar algo numa ficha. Em Públicas há o que outras contas compartilharam.",
        acao: { rotulo: "+ Criar", aoClicar: criarAqui }, acaoSecundaria: { rotulo: "Ver Públicas", aoClicar: function () { trocarArea("publicos"); } },
      });
    }

    /* ---------- o foco ---------- */

    function focoAgora() {
      var a = document.activeElement;
      if (!a || !c.painel().contains(a)) return null;
      var it = a.closest("[data-chave]");
      return { foco: a.dataset.foco || "", chave: it ? it.dataset.chave : "", i: it && v ? (nos && nos.caixas.length ? nos.caixas.reduce(function (l, x) { return l.concat(Array.prototype.map.call(x.ul.children, function (y) { return y.dataset.chave; })); }, []).indexOf(it.dataset.chave) : -1) : -1 };
    }
    /* O controle que tinha o foco foi refeito: o mesmo, ou o item que ficou
       no lugar do que saiu. */
    function devolverFoco(f) {
      if (!f || (document.activeElement && document.activeElement !== document.body)) return;
      var no = f.foco && c.painel().querySelector('[data-foco="' + f.foco + '"]');
      if (!no && f.i >= 0 && v && v.chaves.length) { var x = noDe(v.chaves[Math.min(f.i, v.chaves.length - 1)]); no = x && x.querySelector(".hbb-item__nome"); }
      if (no) no.focus({ preventScroll: true });
    }
    function focarItem(k, semRolar) {
      var no = k && noDe(k);
      if (!no) return false;
      emFoco = k;
      pintarEstados();
      no.querySelector(".hbb-item__nome").focus({ preventScroll: true });
      if (!semRolar) no.scrollIntoView({ block: "nearest" });
      return true;
    }
    /* Pisca, para o olho achar. */
    function destacar(k, comFoco) {
      var no = noDe(k);
      if (!no) return false;
      if (comFoco) focarItem(k);
      no.classList.remove("hbb-item--novo");
      void no.offsetWidth;
      no.classList.add("hbb-item--novo");
      setTimeout(function () { no.classList.remove("hbb-item--novo"); }, 1800);
      return true;
    }

    /* =================================================================
       CLIQUES E TECLAS NA LISTA
       ================================================================= */

    function itemDe(ev) { var no = ev.target.closest ? ev.target.closest("[data-chave]") : null; return no && nos.conteudo.contains(no) ? no : null; }

    function aoFocar(ev) {
      var no = itemDe(ev);
      if (!no || emFoco === no.dataset.chave) return;
      emFoco = no.dataset.chave;
      pintarEstados();
    }

    function aoClicar(ev) {
      var no = itemDe(ev);
      if (!no) return;
      var k = no.dataset.chave, pode = podeSelecionar() && escolhiveis().indexOf(k) >= 0;
      if (ev.target.closest(".hbb-item__estrela")) { if (G.favorito(A().idDa(k))) desfavoritar([k]); else favoritar([A().idDa(k)]); return; }
      if (ev.target.closest(".hbb-item__menu")) { abrirMenu(no, null, ev.target.closest(".hbb-item__menu")); return; }
      var ir_ = ev.target.closest("[data-ir]");
      if (ir_ && !S.n()) { ir(ir_.dataset.ir, { item: k }); return; }
      if (ev.target.closest(".hbb-item__marca")) {
        /* O clique no rótulo volta como clique na caixa: só um conta. */
        if (ev.target.tagName !== "INPUT") return;
        if (!pode) return;
        if (ev.shiftKey) S.ate(k, escolhiveis(), true); else S.alternar(k);
        desenhar();
        return;
      }
      if (pode && (ev.ctrlKey || ev.metaKey)) { S.alternar(k); desenhar(); return; }
      if (pode && ev.shiftKey) { S.ate(k, escolhiveis(), false); desenhar(); return; }
      if (selecionando || S.n()) { if (pode) { S.alternar(k); desenhar(); } return; }
      abrir(k, ev.detail === 0);
    }

    function abrir(k, teclado) {
      if (ocupados[k]) return;
      if (A().ehPasta(k)) { ir(A().idDa(k), { teclado: teclado }); return; }
      var r = fonte.registro(k);
      if (r) c.fazer.consultar(r); else explicarIndisponivel(k);
    }

    var digitado = "", digitadoEm = 0;
    function aoTeclar(ev) {
      var no = itemDe(ev);
      if (!no || ev.defaultPrevented) return;
      var k = no.dataset.chave, l = v.chaves, i = l.indexOf(k), pode = podeSelecionar(), grade = modo() === "grade";
      var ctrl = ev.ctrlKey || ev.metaKey;
      if (ctrl && ev.shiftKey && (ev.key === "ArrowUp" || ev.key === "ArrowDown")) { ev.preventDefault(); mudarPosicao(k, ev.key === "ArrowUp" ? -1 : 1); return; }
      if (ctrl && !ev.shiftKey && ev.key.toLowerCase() === "a" && pode) { ev.preventDefault(); S.todos(escolhiveis()); desenhar(); return; }
      if (ev.key === "Backspace" && pastaAberta()) { ev.preventDefault(); subir(); return; }
      if (ev.key === "F2" && A().ehPasta(k)) { ev.preventDefault(); renomear(A().idDa(k)); return; }
      if (ev.key === "Delete") {
        ev.preventDefault();
        var alvo = S.tem(k) ? S.lista(l) : [k];
        if (area === "publicos") return;
        excluir(alvo);
        return;
      }
      if (ev.key === " " && !ctrl && pode && ev.target.classList.contains("hbb-item__nome")) { ev.preventDefault(); if (escolhiveis().indexOf(k) >= 0) { S.alternar(k); desenhar(); } return; }
      var colunas = grade ? Math.max(1, colunasDe(no)) : 1;
      var para = { ArrowDown: i + colunas, ArrowUp: i - colunas, Home: 0, End: l.length - 1, ArrowRight: grade ? i + 1 : undefined, ArrowLeft: grade ? i - 1 : undefined }[ev.key];
      if (para !== undefined && !ctrl && !ev.altKey) {
        ev.preventDefault();
        if (ev.key === "ArrowDown" && para >= l.length && i < l.length - 1) para = l.length - 1;
        if (!l[para]) return;
        if (ev.shiftKey && pode) { if (!S.n()) S.so(k); S.ate(l[para], escolhiveis(), false); desenhar(); }
        focarItem(l[para]);
        return;
      }
      if (ev.key.length !== 1 || ctrl || ev.altKey || ev.key === " ") return;
      digitado = Date.now() - digitadoEm > 700 ? ev.key : digitado + ev.key;
      digitadoEm = Date.now();
      var alvoNome = U.chaveDeBusca(digitado), daqui = l.slice(i + (digitado.length === 1 ? 1 : 0)).concat(l);
      var achou = daqui.filter(function (x) { return U.chaveDeBusca(item(x).nome).indexOf(alvoNome) === 0; })[0];
      if (achou) { ev.preventDefault(); focarItem(achou); }
    }
    function colunasDe(no) {
      var topo = no.offsetTop;
      return Array.prototype.filter.call(no.parentNode.children, function (x) { return x.offsetTop === topo; }).length;
    }

    /* Esc, com o foco em qualquer lugar da página: menos o que tem janela
       ou menu por cima, que o trata primeiro. */
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Escape" || ev.defaultPrevented || !(S.n() || selecionando) || !emUso() || porCima()) return;
      largarSelecao();
      desenhar();
    });

    /* =================================================================
       MENUS
       ================================================================= */

    var ACOES = {
      abrir: ["Abrir", "olho"], conferir: ["Conferir disponibilidade", "atualizar"], subpasta: ["Nova subpasta", "pastaMais"], renomear: ["Renomear", "lapis"],
      editar: ["Editar", "lapis"], duplicar: ["Duplicar", "copiar"], copiar: ["Copiar para minha biblioteca", "copiar"],
      favoritar: ["Favoritar", "estrela"], favoritarEm: ["Favoritar em uma pasta…", "estrela"],
      localizar: ["Abrir a pasta onde está", "pasta"], mover: ["Mover para…", "mover"], retirar: ["Retirar da pasta", "semPasta"], posicao: ["Mudar a posição…", "ordenar"], selecionar: ["Selecionar", "selecionar"],
      publicar: ["Tornar pública", "globo"], privar: ["Tornar privada", "cadeado"], exportar: ["Exportar", "exportar"],
      desfavoritar: ["Remover dos favoritos", "estrela"], excluir: ["Excluir…", "lixeira"],
    };
    var GRUPOS = [["abrir", "conferir", "subpasta", "renomear", "editar", "duplicar", "copiar", "favoritar", "favoritarEm"], ["localizar", "mover", "retirar", "posicao", "selecionar"], ["publicar", "privar", "exportar"], ["desfavoritar", "excluir"]];
    var DO_CONJUNTO = {
      mover: { rotulo: "Mover…", icone: "mover" }, retirar: { rotulo: "Retirar da pasta", icone: "semPasta" }, favoritar: { rotulo: "Favoritar", icone: "estrela" },
      desfavoritar: { rotulo: "Remover dos favoritos", icone: "estrela", perigo: true }, excluir: { rotulo: "Excluir…", icone: "lixeira", perigo: true },
    };

    function contextoDe(k) {
      return {
        area: area, completa: G.completa(), disponivel: G.disponivel(), pasta: G.lugarDe(k), aqui: pastaAberta(), haPastas: quantasPastas() > 0,
        reordena: !!(v && v.reordena && G.completa()), sozinho: !v || v.chaves.length < 2,
      };
    }
    function rotuloDaAcao(id, x) {
      if (id === "abrir" && x.estado !== "pasta") return x.estado === "favorito" || x.estado === "alheia" ? "Ver original" : "Consultar";
      if (id === "localizar" && x.estado !== "pasta") return "Abrir " + aspas(nomeDoLugar(G.lugarDe(x.chave)));
      if (id === "desfavoritar" && x.estado === "indisponivel") return "Remover favorito";
      if (id === "mover" && area !== "meus") return "Organizar em pasta…";
      return ACOES[id][0];
    }
    function abrirMenu(no, ponto, botao) {
      var k = no.dataset.chave;
      if (S.n() > 1 && S.tem(k)) {
        var t = S.tipos(), l = I().acoesDoConjunto(t, { area: area, completa: G.completa(), emPasta: S.lista().some(function (y) { return !A().ehPasta(y) && !!G.lugarDe(y); }) });
        abrirOpcoes(no, { titulo: plural(S.n(), "selecionado", "selecionados"), detalhe: J().contar(t), ponto: ponto, ancora: botao, foco: focoDoItem(no), itens: l.map(function (id) { return { rotulo: DO_CONJUNTO[id].rotulo, icone: DO_CONJUNTO[id].icone, perigo: DO_CONJUNTO[id].perigo, aoClicar: function () { fazerConjunto(id); } }; }).concat([{ rotulo: "Limpar seleção", icone: "x", aoClicar: function () { largarSelecao(); desenhar(); } }]) });
        return;
      }
      var x = item(k);
      abrirOpcoes(no, {
        titulo: x.nome, detalhe: detalheDe(x), ponto: ponto && !estreito() ? ponto : null, ancora: botao, foco: botao || focoDoItem(no), escurecer: estreito(), de: A().ehFavorito(k) ? A().idDa(k) : "",
        itens: itensDoMenu(I().acoes(x, contextoDe(k)), x),
      });
    }
    function focoDoItem(no) { return no.querySelector(".hbb-item__nome"); }
    function detalheDe(x) {
      if (x.estado === "pasta") return I().quantosDentro(x.dentro);
      if (x.estado === "indisponivel") return "Favorito";
      return [x.tipo, x.sistema, x.autor ? "criação de " + x.autor : I().ROTULOS[x.estado]].filter(Boolean).join(" · ");
    }
    function itensDoMenu(ids, x) {
      return GRUPOS.reduce(function (l, grupo) {
        return l.concat(grupo.filter(function (id) { return ids.indexOf(id) >= 0; }).map(function (id) {
          return { rotulo: rotuloDaAcao(id, x), icone: id === "abrir" && x.estado === "pasta" ? "pasta" : ACOES[id][1], perigo: id === "excluir", aoClicar: function () { fazer(id, x.chave); } };
        }), ["separador"]);
      }, []);
    }
    function menuDaArvore(id, no, ponto) {
      var k = A().daPasta(id);
      if (!id) {
        abrirOpcoes(no, { titulo: RAIZ, ponto: ponto, itens: [{ rotulo: "Abrir", icone: "arquivo", aoClicar: function () { ir(""); } }, { rotulo: "Nova pasta", icone: "pastaMais", aoClicar: function () { novaPasta(""); } }] });
        return;
      }
      var i = info(id), x = { chave: k, nome: i.nome, estado: "pasta", dentro: i };
      var ids = I().acoes(x, contextoDe(k)).filter(function (a) { return a !== "posicao" && a !== "selecionar" && a !== "localizar" && !(a === "abrir" && id === pastaAberta()); });
      var botao = no.querySelector && no.querySelector(".hbb-no__menu");
      abrirOpcoes(no, { titulo: i.nome, detalhe: detalheDe(x), ponto: ponto, ancora: botao || no, foco: no, itens: itensDoMenu(ids, x) });
    }
    function menuGeral(botao) {
      abrirOpcoes(botao, {
        titulo: "Biblioteca", semTitulo: true, itens: [
          area === "meus" && G.disponivel() && estado() === "pronto" ? { rotulo: "Nova pasta", icone: "pastaMais", aoClicar: function () { novaPasta(pastaAberta() || ""); } } : null,
          { rotulo: "Importar", icone: "baixar", aoClicar: importarAqui },
          { rotulo: c.catalogo.rotulo, icone: "arquivo", aoClicar: function () { location.href = c.catalogo.href; } },
        ],
      });
    }
    function menuDeCriar(botao) {
      abrirOpcoes(botao, {
        titulo: "Criar", semTitulo: true, itens: [
          { rotulo: "Nova criação aqui", icone: "mais", aoClicar: criarAqui },
          G.completa() ? { rotulo: "Nova subpasta", icone: "pastaMais", aoClicar: function () { novaPasta(dir); } } : null,
          { rotulo: "Importar aqui", icone: "baixar", aoClicar: importarAqui },
        ],
      });
    }

    /* =================================================================
       AÇÕES
       ================================================================= */

    function fazer(id, k) {
      largarAviso();
      var r = A().ehPasta(k) ? null : (fonte && fonte.registro(k)) || ac.registro(k), pid = A().idDa(k);
      if (id === "abrir") { abrir(k); return; }
      if (id === "conferir") { conferirDisponibilidade(k); return; }
      if (id === "subpasta") { novaPasta(pid); return; }
      if (id === "renomear") { renomear(pid); return; }
      if (id === "editar" || id === "duplicar" || id === "exportar") { if (r) c.fazer[id](r); return; }
      if (id === "copiar") { if (r) c.fazer.duplicar(r); return; }
      if (id === "favoritar") { favoritar([pid]); return; }
      if (id === "favoritarEm") { favoritarEm(pid); return; }
      if (id === "localizar") { ir(G.lugarDe(k), { item: k }); return; }
      if (id === "mover") { escolherEMover([k]); return; }
      if (id === "retirar") { mover([k], ""); return; }
      if (id === "posicao") { mudarPosicao(k, 0); return; }
      if (id === "selecionar") { selecionando = true; if (!S.tem(k)) S.alternar(k); desenhar(); return; }
      if (id === "publicar" || id === "privar") { mudarVisibilidade(k, id === "publicar"); return; }
      if (id === "desfavoritar") { desfavoritar([k]); return; }
      if (id === "excluir") excluir([k]);
    }
    function fazerConjunto(id) {
      var l = S.lista(v.chaves);
      if (!l.length) return;
      if (id === "mover") escolherEMover(l);
      else if (id === "retirar") mover(l, "");
      else if (id === "favoritar") favoritar(l.map(A().idDa));
      else if (id === "desfavoritar") desfavoritar(l);
      else excluir(l);
    }
    function largarSelecao() { S.limpar(); selecionando = false; }

    /* ---------- pastas ---------- */

    function dizerRecusa(r, nome) {
      if (r.erro === "pasta_repetida") return "Já há uma pasta com este nome aqui.";
      if (r.erro === "profundidade") return "A biblioteca aceita até " + G.limites().niveis + " níveis de pastas.";
      if (r.erro === "pasta_nao_encontrada") return "A pasta não existe mais.";
      if (r.erro === "destino_dentro") return "Uma pasta não pode ir para dentro dela mesma.";
      if (r.erro === "nao_encontrado") return (nome || "O item") + " não está mais na sua biblioteca.";
      return J().frase(r) + ".";
    }
    function criarPasta(nome, para) {
      if (quantasPastas() >= G.limites().pastas) return { ok: false, texto: "Esta conta já tem " + G.limites().pastas + " pastas, o limite." };
      var r = G.criarPasta(nome, para);
      return r.ok ? { ok: true, id: r.id, confirmado: r.confirmado } : { ok: false, texto: dizerRecusa(r) };
    }
    async function novaPasta(para) {
      largarAviso();
      var id = null, nome = await J().nomear({
        titulo: para ? "Nova pasta em " + aspas(nomeDoLugar(para)) : "Nova pasta", confirmar: "Criar pasta",
        ajuda: "Só você vê as suas pastas.",
        tentar: function (n) { var r = criarPasta(n, G.completa() ? para : ""); id = r.id; return r.ok ? "" : r.texto; },
      });
      if (!nome) return;
      if (para) expansao()[para] = 1;
      if (id) { desenhar(); destacar(A().daPasta(id), true); }
      anunciar("Pasta " + nome + " criada.");
    }
    async function renomear(id) {
      largarAviso();
      var era = nomeDoLugar(id), marca = G.vista(), desde = (G.pasta(id) || {}).atualizadoEm;
      await J().nomear({
        titulo: "Renomear a pasta " + aspas(era), valor: era, confirmar: "Renomear",
        tentar: function (n) { var r = n === era ? { ok: true } : G.renomearPasta(id, n, { visto: era, marca: marca, desde: desde }); return r.ok ? "" : dizerRecusa(r); },
      });
    }

    /* ---------- mover ---------- */

    function dizerItens(chaves) { return chaves.length === 1 ? nomeDe(chaves[0]) : plural(chaves.length, "item", "itens"); }

    async function mover(chaves, para, lugar, o) {
      var r = G.mover(chaves, para, lugar, o);
      if (!r.ok && r.erro === "nomes_em_conflito") {
        var nomes = await J().resolverNomes({
          conflitos: r.conflitos, onde: nomeDoLugar(para),
          tentar: function (n) { return G.experimentar(Object.assign({ tipo: "mover", itens: chaves, para: para, nomes: n }, lugar || {})); },
        });
        return nomes ? mover(chaves, para, lugar, Object.assign({}, o, { nomes: nomes })) : false;
      }
      if (!r.ok) { UI.avisoAtencao(dizerRecusa(r, dizerItens(chaves))); return false; }
      if (!r.mudou) { if (!lugar) dito(dizerItens(chaves) + (chaves.length === 1 ? " já está em " : " já estão em ") + aspas(nomeDoLugar(para)) + "."); return true; }
      var foram = r.movidos || chaves;
      if (lugar && pastaAberta() === para && foram.every(function (k) { return v.chaves.indexOf(k) >= 0; })) { foram.forEach(function (k) { destacar(k); }); anunciar(dizerItens(foram) + " no novo lugar."); return true; }
      largarSelecao();
      desenhar();
      var aVista = pastaAberta() === para && !v.resultado;
      if (aVista) foram.forEach(function (k) { destacar(k); });
      feito(dizerItens(foram) + (foram.length === 1 ? " agora está em " : " agora estão em ") + aspas(nomeDoLugar(para)) + ".",
        aVista ? null : { acao: { rotulo: "Abrir", aoClicar: function () { if (info(para) || !para) ir(para, { item: foram[0] }); } } });
      return true;
    }
    async function escolherEMover(chaves) {
      largarAviso();
      if (!chaves.length) return;
      var de = G.lugarDe(chaves[0]), mesmo = chaves.every(function (k) { return G.lugarDe(k) === de; }), marca = G.vista();
      var para = await J().escolherDestino({
        G: G, titulo: chaves.length === 1 ? "Mover " + aspas(nomeDe(chaves[0])) : "Mover " + plural(chaves.length, "item", "itens"), raiz: RAIZ, chaves: chaves,
        detalhe: chaves.length > 1 ? J().contar(contarTipos(chaves)) + (mesmo ? ", de " + aspas(nomeDoLugar(de)) : ", de lugares diferentes") : "Agora em " + aspas(nomeDoLugar(de)),
        inicial: mesmo ? de : pastaAberta() || "", confirmar: function (nome) { return "Mover para " + aspas(nome); },
        criarPasta: function (nome, onde) { return criarPasta(nome, onde); },
      });
      if (para !== null) mover(chaves, para, null, { marca: marca });
    }
    function contarTipos(chaves) {
      var t = { pastas: 0, criacoes: 0, favoritos: 0 };
      chaves.forEach(function (k) { t[A().ehPasta(k) ? "pastas" : A().ehFavorito(k) ? "favoritos" : "criacoes"]++; });
      return t;
    }

    /* Pelas setas. `d`: o primeiro passo, quando já veio de uma tecla. */
    function mudarPosicao(k, d) {
      if (passo || !v.reordena || !G.completa() || v.chaves.length < 2) {
        if (!v.reordena && pastaAberta() !== null) dito("Para mudar a posição, escolha “Ordem personalizada” e limpe a busca e os filtros.");
        return;
      }
      largarSelecao();
      desenhar();
      var caixa = nos.caixas[0], marca = G.vista();
      I().completar(caixa.ul, caixa.chaves, montar);
      passo = M().posicionar({
        chave: k, nome: nomeDe(k), caixa: caixa.ul, visiveis: v.chaves.slice(), grade: modo() === "grade",
        terminou: function (lugar) {
          passo = null;
          /* Os nós saíram da ordem que `conciliar` conhecia: ela se acerta. */
          if (lugar) mover([k], dir, lugar, { marca: marca });
          else { desenhar(); anunciar("Posição mantida."); }
          focarItem(k);
        },
      });
      if (passo) { garantirAbaixo(); if (d) passo.andar(d); }
    }

    /* ---------- favoritos ---------- */

    function favoritar(ids, para) {
      var r = G.favoritar(ids, para || "");
      if (!r.ok) { UI.avisoAtencao(dizerRecusa(r)); return; }
      if (!r.mudou) { dito(ids.length === 1 ? "Já está nos seus favoritos." : "Todas já estão nos seus favoritos."); return; }
      largarSelecao();
      desenhar();
      var ks = ids.map(A().doFavorito);
      feito((ids.length === 1 ? aspas(nomeDe(ks[0])) + " está" : ids.length + " criações estão") + " nos seus favoritos" + (para ? ", em " + aspas(nomeDoLugar(para)) : "") + ".",
        para || !quantasPastas() ? null : { acao: { rotulo: "Organizar…", aoClicar: function () { escolherEMover(ks); } } });
    }
    async function favoritarEm(id) {
      largarAviso();
      var para = await J().escolherDestino({ G: G, titulo: "Favoritar " + aspas(nomeDe(A().doFavorito(id))), raiz: RAIZ, chaves: null, inicial: "", confirmar: function (nome) { return "Favoritar em " + aspas(nome); }, criarPasta: criarPasta });
      if (para !== null) favoritar([id], para);
    }
    async function desfavoritar(chaves) {
      var ids = chaves.map(A().idDa), sumidos = ids.filter(function (id) { return !ac.doOutro(id); }).length, um = ids.length === 1, desde = G.desdeDe(ids);
      if (!um || sumidos) {
        var sim = await UI.confirmar({
          titulo: um ? "Remover este favorito?" : "Remover " + ids.length + " favoritos?",
          texto: um ? "A criação está indisponível: se ela voltar a ser pública, só reaparece aqui se você a favoritar de novo." : "Eles saem dos favoritos e das suas pastas." + (sumidos ? " " + (sumidos === 1 ? "1 está indisponível e não dá para favoritar de novo agora." : sumidos + " estão indisponíveis e não dá para favoritar de novo agora.") : ""),
          detalhe: "As criações continuam com quem as criou. Suas cópias, fichas e pacotes não mudam.",
          rotuloConfirmar: um ? "Remover" : "Remover " + ids.length, perigo: true,
        });
        if (!sim) return;
      }
      var nome = nomeDe(chaves[0]), de = G.lugarDe(chaves[0]), r = G.desfavoritar(ids, { desde: desde });
      if (!r.ok) { UI.avisoAtencao(dizerRecusa(r)); return; }
      largarSelecao();
      desenhar();
      if (um && !sumidos) dito(aspas(nome) + " saiu dos favoritos.", { acao: { rotulo: "Desfazer", aoClicar: function () { favoritar(ids, info(de) ? de : ""); } } });
      else feito(um ? "Favorito removido." : ids.length + " favoritos removidos.");
    }
    function explicarIndisponivel(k) {
      largarAviso();
      var f = G.favorito(A().idDa(k));
      UI.modal({
        titulo: "Criação indisponível", fundoFecha: true, classe: "hbb-indisponivel",
        conteudo: [
          el("p", { texto: "Quem a criou a tornou privada ou a excluiu. O R.A.M.A. não diz qual dos dois, e nada do conteúdo dela fica guardado aqui." }),
          el("p", { texto: "O favorito continua no mesmo lugar. Se ela voltar a ser pública, ele funciona de novo." }),
          el("p.t-mini", { texto: "Em " + aspas(nomeDoLugar(G.lugarDe(k))) + (f && f.desde ? " · favorita desde " + U.dataCurta(f.desde) : "") }),
        ],
        botoes: [
          { rotulo: "Remover favorito", classe: "r-botao--fantasma", aoClicar: function (fechar) { fechar(); desfavoritar([k]); } },
          { rotulo: "Conferir de novo", classe: "r-botao--principal", aoClicar: function (fechar) { return conferirDisponibilidade(k).then(function () { fechar(); }); } },
        ],
      });
    }
    async function conferirDisponibilidade(k) {
      var leu = await carregar({ calado: true });
      if (!leu) { UI.avisoErro("Não deu para conferir agora: o servidor não respondeu. O favorito continua guardado."); return; }
      var r = ac.registro(k);
      if (r) feito(aspas(r.nome) + " está disponível de novo."); else dito("Continua indisponível.");
    }

    /* ---------- visibilidade ---------- */

    /* `agora`: a criação como o servidor a mostrou ao recusar, porque outra
       tela a mudou. A pergunta volta, com ela e com o que mudou. */
    async function mudarVisibilidade(k, publica, agora) {
      largarAviso();
      var r = agora || ac.registro(k), nota = agora ? agora.nota + " " : "";
      if (!r || ocupados[k]) return;
      var sim = await UI.confirmar(publica
        ? { titulo: "Tornar " + aspas(r.nome) + " pública?", texto: nota + "Todas as contas deste R.A.M.A. vão poder ver, favoritar e copiar esta criação.", detalhe: "A pasta em que ela está continua só sua.", rotuloConfirmar: "Tornar pública" }
        : { titulo: "Tornar " + aspas(r.nome) + " privada?", texto: nota + "Ela sai de Públicas, e quem a favoritou perde o acesso.", detalhe: "Cópias que outras contas já fizeram continuam com elas.", rotuloConfirmar: "Tornar privada" });
      if (!sim) return;
      ocupar(k, "Salvando…");
      var x = await ac.visibilidade(r.id, publica ? "publico" : "privado", r.atualizadoEm);
      ocupar(k, "");
      if (x.ok) { feito(aspas(r.nome) + (publica ? " agora está pública." : " agora está privada.")); return; }
      if (x.erro === "homebrew_editado") { ac.carregar("minha", { segundoPlano: true }).then(desenhar); mudarVisibilidade(k, publica, comNota(r, x.dados)); return; }
      UI.avisoDeFalha(x, "mudança de visibilidade", { tentarDeNovo: function () { mudarVisibilidade(k, publica); } });
    }
    /* O que outra tela fez com uma criação própria desde que esta a leu. */
    function comNota(era, agora) {
      return Object.assign({
        nota: era.nome !== agora.nome ? "Em outra tela, " + aspas(era.nome) + " passou a se chamar " + aspas(agora.nome) + "."
          : era.visibilidade !== agora.visibilidade ? "Em outra tela, ela ficou " + (agora.visibilidade === "publico" ? "pública" : "privada") + "." : "Ela foi editada em outra tela.",
      }, agora);
    }
    function ocupar(k, texto) { if (texto) ocupados[k] = texto; else delete ocupados[k]; desenhar(); }

    /* ---------- excluir ---------- */

    async function excluir(chaves) {
      largarAviso();
      chaves = chaves.filter(function (k) { return !A().ehPasta(k) || info(A().idDa(k)); });
      if (!chaves.length) return;
      if (chaves.every(A().ehFavorito)) { desfavoritar(chaves); return; }
      if (!G.completa()) { excluirSimples(chaves[0]); return; }
      if (chaves.length === 1 && A().ehPasta(chaves[0])) excluirUmaPasta(A().idDa(chaves[0]));
      else excluirTudo(chaves);
    }
    /* `mudou`: por que a janela voltou, se outra tela mexeu na pasta. */
    async function excluirUmaPasta(id, mudou) {
      var nome = nomeDoLugar(id), marca = G.vista(), d = await J().excluirPasta({ G: G, id: id, nome: nome, raiz: RAIZ, mudou: mudou });
      if (!d) return;
      if (d.modo === "manter") manterConteudo(id, nome, d.nomes, marca);
      else excluirTudo([A().daPasta(id)]);
    }
    /* Daqui em diante, nomes e contas são os da prévia do servidor. */
    async function excluirTudo(chaves) {
      var r = await J().excluirTudo({ G: G, chaves: chaves, raiz: RAIZ, reler: function () { ac.carregar("minha", { segundoPlano: true }).then(desenhar); } });
      if (r && r.ok) largarSelecao();
      desenhar();
      if (r && r.vazia) { UI.avisoAtencao(chaves.length === 1 ? "Este item já não está na sua biblioteca: saiu em outra tela." : "Estes itens já não estão na sua biblioteca: saíram em outra tela."); return; }
      if (!r) return;
      var p = r.previa, uma = p.pastas.length + p.favoritos.length ? null : p.criacoes.length === 1 ? p.itens[A().daCriacao(p.criacoes[0])] : null;
      feito(uma ? aspas(uma.nome) + " foi excluída." : "Excluído: " + J().contar({ pastas: p.pastas.length, criacoes: p.criacoes.length, favoritos: 0 }) + (p.favoritos.length ? (p.pastas.length + p.criacoes.length ? "; " : "") + plural(p.favoritos.length, "favorito saiu", "favoritos saíram") + " da biblioteca" : "") + ".");
    }
    function manterConteudo(id, nome, nomes, marca, desde) {
      var i = info(id);
      if (!i) { UI.avisoAtencao("A pasta não existe mais: foi excluída em outra tela."); return; }
      var acima = i.pai;
      /* Quem está dentro da pasta que sai fica na de cima. */
      if (area === "meus" && dir === id) ir(acima, { substituir: true, calado: true });
      var r = G.excluirPasta(id, nomes, { visto: nome, marca: marca, desde: desde });
      if (!r.ok) { UI.avisoAtencao(dizerRecusa(r, "A pasta")); return; }
      largarSelecao();
      desenhar();
      feito("A pasta " + aspas(nome) + " foi excluída." + (r.liberados ? " " + plural(r.liberados, "item agora está", "itens agora estão") + " em " + aspas(nomeDoLugar(acima)) + "." : ""));
    }
    async function excluirSimples(k, agora) {
      var id = A().idDa(k), nome = nomeDe(k);
      if (A().ehPasta(k)) {
        var n = info(id).itens, desde = (G.pasta(id) || {}).atualizadoEm;
        if (await UI.confirmar({ titulo: "Excluir a pasta " + aspas(nome) + "?", texto: n ? "O conteúdo dela vai para " + aspas(RAIZ) + ". Nenhuma criação é excluída." : "Ela está vazia.", rotuloConfirmar: "Excluir pasta", perigo: true })) manterConteudo(id, nome, null, undefined, desde);
        return;
      }
      var era = agora || ac.registro(k);
      if (!era) return;
      if (!await UI.confirmar({ titulo: "Excluir " + aspas(era.nome) + "?", texto: (agora ? agora.nota + " " : "") + "A criação sai da biblioteca.", detalhe: "As fichas que já usam uma cópia dela não mudam.", rotuloConfirmar: "Excluir", perigo: true })) return;
      ocupar(k, "Excluindo…");
      var r = await ac.excluirUma(id, era.atualizadoEm);
      ocupar(k, "");
      if (r.erro === "homebrew_editado") { ac.carregar("minha", { segundoPlano: true }).then(desenhar); excluirSimples(k, comNota(era, r.dados)); return; }
      if (r.ok) feito(aspas(era.nome) + " foi excluída."); else UI.avisoDeFalha(r, "exclusão");
    }

    /* =================================================================
       O QUE O SERVIDOR RESPONDEU
       ================================================================= */

    function osOutros(junto) {
      return junto && junto.length ? " " + (junto.length === 1 ? "Uma mudança que dependia desta também não valeu." : junto.length + " mudanças que dependiam desta também não valeram.") : "";
    }
    async function recusado(r, x, junto) {
      largarAviso();
      var p = x && x.pedido, mais = osOutros(junto), dados = r.dados || {};
      if (!p) { UI.avisoAtencao(r.erro ? "A mudança não foi feita: " + J().frase(r) + "." + mais : mais.trim()); return; }
      var itens = (p.itens || []).filter(function (k) { return A().ehPasta(k) ? info(A().idDa(k)) : A().ehFavorito(k) ? G.favorito(A().idDa(k)) : ac.registro(k); });

      if (p.tipo === "mover" && (r.erro === "organizacao_mudou" || r.erro === "destino_mudou") && itens.length) {
        /* A decisão vale para o que está na tela agora: se mudar enquanto a
           pergunta está aberta, o servidor recusa e ela volta. */
        var marca = G.vista(), lugar = { antes: p.antes, depois: p.depois, lugar: p.lugar };
        var perdido = r.erro === "destino_mudou" || G.experimentar(p).erro === "destino_mudou";
        if (r.erro === "organizacao_mudou" && !perdido) { var agora = G.experimentar(p); if (agora.ok && !agora.mudou) return; }
        var para = p.para || "", existe = !para || info(para);
        if (!existe) { UI.avisoAtencao("A pasta de destino não existe mais. " + dizerItens(itens) + (itens.length === 1 ? " continua" : " continuam") + " em lugar seguro na sua biblioteca." + mais); return; }
        var onde = itens.length === 1 ? "Agora está em " + aspas(caminhoEmTexto(G.lugarDe(itens[0]))) + "." : itens.slice(0, 4).map(function (k) { return aspas(nomeDe(k)) + " está em " + aspas(nomeDoLugar(G.lugarDe(k))); }).join("; ") + (itens.length > 4 ? "; e mais " + (itens.length - 4) : "") + ".";
        var vai = await UI.confirmar({
          titulo: r.erro === "destino_mudou" ? "O lugar escolhido mudou" : dados.antigo ? "Este movimento é antigo" : (itens.length === 1 ? aspas(nomeDe(itens[0])) + " mudou de lugar" : itens.length + " itens mudaram de lugar") + " em outra tela",
          texto: (dados.antigo ? "A organização mudou bastante desde este movimento, e não dá para saber se ele já tinha sido feito. " : "") + (r.erro === "destino_mudou" ? "Quem estava ao lado também mudou, e nada foi movido." : onde),
          detalhe: "Você tinha escolhido " + aspas(nomeDoLugar(para)) + "." + mais,
          rotuloConfirmar: perdido ? "Pôr no fim de " + aspas(nomeDoLugar(para)) : "Mover para " + aspas(nomeDoLugar(para)), rotuloCancelar: "Deixar como está",
        });
        if (vai) mover(itens, para, perdido ? { lugar: "fim" } : p.lugar ? lugar : null, { marca: marca, nomes: p.nomes });
        return;
      }
      if (r.erro === "nomes_em_conflito" && p.tipo === "mover") { mover(itens, p.para || "", p.lugar ? { antes: p.antes, depois: p.depois, lugar: p.lugar } : null); return; }
      if (r.erro === "nome_mudou" && p.tipo === "renomear_pasta") {
        /* O nome de agora pode ser o mesmo que a pessoa via: outra tela deu
           outros a ela e voltou a este, depois do pedido. */
        var vista = G.vista();
        if (await UI.confirmar({
          titulo: "A pasta mudou de nome em outra tela", texto: (dados.nome === p.visto ? "Ela teve outros nomes e voltou a se chamar " : "Agora ela se chama ") + aspas(dados.nome) + ". Você tinha escolhido " + aspas(p.nome) + ".",
          detalhe: mais.trim(), rotuloConfirmar: "Usar " + aspas(p.nome), rotuloCancelar: "Deixar " + aspas(dados.nome),
        })) {
          var n = G.renomearPasta(p.pastaId, p.nome, { visto: dados.nome, marca: vista });
          if (!n.ok) UI.avisoAtencao(dizerRecusa(n));
        }
        return;
      }
      if (p.tipo === "excluir_pasta" && info(p.pastaId) && (r.erro === "nome_mudou" || r.erro === "organizacao_mudou")) {
        excluirUmaPasta(p.pastaId, "Nada foi excluído. " + (r.erro === "nome_mudou" ? "Em outra tela, " + aspas(p.visto) + " passou a se chamar " + aspas(dados.nome)
          : dados.antigo ? "A organização mudou bastante desde este pedido; confira se ainda é esta" : "Em outra tela, esta pasta foi para " + aspas(caminhoEmTexto(G.lugarDe(A().daPasta(p.pastaId))))) + "." + mais);
        return;
      }
      if (r.erro === "organizacao_mudou" && p.tipo === "desfavoritar") { UI.avisoAtencao("Este favorito foi removido e adicionado de novo em outra tela. Ele continua na sua biblioteca." + mais); return; }
      if (r.erro === "ocupado" || r.erro === "organizacao_indisponivel" || (dados.antigo && r.erro === "organizacao_mudou")) {
        UI.avisoErro("A mudança não foi feita: " + J().frase(r) + "." + mais, { acao: { rotulo: "Tentar de novo", aoClicar: function () { var y = G.repetir(dados.antigo ? { pedido: p } : x); if (!y.ok) UI.avisoAtencao(dizerRecusa(y)); } }, duracao: 14000 });
        return;
      }
      if (r.erro === "pasta_nao_encontrada") {
        UI.avisoAtencao((p.tipo === "renomear_pasta" || p.tipo === "excluir_pasta" ? "A pasta não existe mais: foi excluída em outra tela." : "A pasta escolhida não existe mais." + (itens.length ? " " + dizerItens(itens) + (itens.length === 1 ? " continua" : " continuam") + " onde a tela mostra." : "")) + mais);
        return;
      }
      if (r.erro === "destino_dentro" && info(p.para)) {
        var nela = itens.filter(function (k) { return A().ehPasta(k) && G.montagem().dentroDe(A().idDa(k), p.para); })[0];
        if (nela) { UI.avisoAtencao("Nada foi movido: em outra tela, " + aspas(nomeDoLugar(p.para)) + " foi para dentro de " + aspas(nomeDe(nela)) + "." + mais, { duracao: 12000 }); return; }
      }
      if (r.erro === "nao_encontrado" && p.tipo === "favoritar") { ac.indisponiveis(p.itens.map(A().idDa)); UI.avisoAtencao("A criação não está mais pública e não foi favoritada." + mais); ac.carregar("publicas").then(desenhar); return; }
      UI.avisoAtencao("A mudança não foi feita. " + dizerRecusa(r).replace(/^./, function (l) { return l.toUpperCase(); }) + mais, { duracao: 12000 });
    }

    function incerto(r, x, n, retomar) {
      largarAviso();
      esquecerIncerto();
      fecharIncerto = UI.avisoErro("Não deu para confirmar a última mudança — " + J().frase(r) + ". A tela mostra o último estado confirmado" + (n > 1 ? "; as " + n + " mudanças seguintes esperam." : "."),
        { acao: { rotulo: "Conferir", aoClicar: function () { retomada(retomar(), "Confirmado: " + (n > 1 ? "as mudanças foram feitas." : "a mudança foi feita.")); } }, duracao: 20000 });
    }
    /* `vez`: a promessa de retomar os gestos parados, ou null se não havia. */
    function retomada(vez, texto) {
      if (!vez) return;
      esquecerIncerto();
      vez.then(function (todos) { if (todos) feito(texto); });
    }
    function sobraram(chaves, x) {
      largarAviso();
      var n = chaves.length;
      if (x.pedido.tipo === "favoritar") ac.indisponiveis(chaves.map(A().idDa));
      UI.avisoAtencao(x.pedido.tipo === "favoritar" ? (n === 1 ? "Uma delas não está mais pública e não foi favoritada." : n + " delas não estão mais públicas e não foram favoritadas.")
        : (n === 1 ? "Um dos itens já não estava" : n + " dos itens já não estavam") + " na sua biblioteca. O resto foi movido.");
    }
    function pendente(incerta, conferir) {
      if (incerta) UI.avisoErro("Ainda não deu para conferir a organização. Suas criações estão todas aqui; o lugar de algumas pode estar desatualizado.", { acao: { rotulo: "Conferir de novo", aoClicar: conferir }, duracao: 20000 });
      else UI.avisoAtencao("A última mudança está guardada, mas o servidor ainda não terminou de gravar. Nada se perdeu: ele termina na próxima vez que responder.");
    }
    /* Alguém mexeu na planilha no meio de uma gravação: o servidor não
       adivinhou, e a pessoa precisa saber quem ficou onde estava. */
    function avisar(a) {
      if (!a || avisado === JSON.stringify(a)) return;
      avisado = JSON.stringify(a);
      setTimeout(function () {
        var nomes = (a.itens || []).map(nomeDe);
        UI.confirmar({
          titulo: "Confira a organização",
          texto: nomes.length ? "Uma mudança foi interrompida, e a planilha foi alterada por fora antes de ela terminar. Ficaram onde a planilha diz: " + J().juntar(nomes, 8) + "."
            : "O registro de uma mudança interrompida não pôde ser lido. As criações estão onde a planilha diz.",
          detalhe: "Nenhuma criação foi excluída por isso. Se algo estiver no lugar errado, mova de novo.", rotuloConfirmar: "Já conferi", rotuloCancelar: "Lembrar depois",
        }).then(function (sim) { if (sim) G.conferido(); });
      }, 0);
    }

    /* =================================================================
       ARRASTAR
       ================================================================= */

    function porCima() { return !!document.querySelector(".r-fundo:not(.r-fundo--saindo)") || M().menuAberto(); }
    function emUso() { return area !== "pacotes" && estado() === "pronto" && !!nos; }
    function chaveDo(no) { return no.dataset.chave || A().daPasta(no.dataset.no); }

    function ligarGestos() {
      gesto = global.RAMAGestoIcones.ligar({
        seletor: ".hbb-item[data-chave], .hbb-lateral .hbb-no[data-no]",
        vale: function (no) { return emUso() && !passo && !document.querySelector(".r-fundo:not(.r-fundo--saindo)") && nos.corpo.contains(no); },
        podeArrastar: function (no) { var k = chaveDo(no); return area === "meus" && k !== A().daPasta("") && G.disponivel() && (G.completa() || !A().ehPasta(k)) && !ocupados[k]; },
        aoMenu: function (no, ponto) { if (no.dataset.chave) abrirMenu(no, ponto); else menuDaArvore(no.dataset.no, no, ponto); },
        fecharMenu: function () { M().fecharMenu(false); },
        aoIniciar: iniciarArraste,
      });
    }
    function iniciarArraste(no) {
      var k = chaveDo(no), chaves = S.tem(k) && G.completa() ? S.lista(v.chaves) : [k], vale = G.destinosPara(chaves), cima = null, marca = G.vista();
      largarAviso();
      var quadro = no.querySelector(".pasta-icone__caixa, .hbb-item__quadro, .hbb-no__icone"), aberta = pastaAberta();
      if (estreito() && aberta) {
        cima = el("div.hbb-destinos", {}, [""].concat(caminhoDe(aberta).slice(0, -1)).map(function (id) { return el("div.hbb-destinos__op", { dataset: { destino: id } }, [UI.simbolo(id ? "pasta" : "arquivo", 16), el("span", { texto: nomeDoLugar(id) })]); }));
        cima.style.top = Math.round(altoDaTela()) + "px";
        cima.style.minHeight = Math.max(0, Math.round(nos.barra.getBoundingClientRect().bottom - altoDaTela())) + "px";
      }
      return M().arrastar({
        no: no, chaves: chaves, caixa: nos.caixas.length ? nos.caixas[0].ul : nos.conteudo, visiveis: v.chaves, diretorio: aberta, reordena: v.reordena && G.completa(), grade: modo() === "grade",
        visual: el("div.hbb-fantasma__quadro", { class: A().ehPasta(k) ? "hbb-fantasma__quadro--pasta" : "" }, [quadro ? quadro.cloneNode(true) : UI.simbolo("pasta", 22)]),
        arvore: nos.lateral ? { rolagem: nos.lateral.querySelector(".hbb-lateral__rolagem"), fechada: function (id) { return !expansao()[id] && !!(info(id) || {}).pastas; }, abrir: function (id) { expansao()[id] = 1; arvore.atualizar(); } } : null,
        faixa: cima, topo: function () { return altoDaTela() + (cima ? cima.offsetHeight : 0); }, base: function () { return global.innerHeight; },
        impede: vale, motivo: function (codigo, id) { return J().motivoDoArraste(codigo, nomeDoLugar(id)); }, nomeDoLugar: nomeDoLugar,
        soltar: function (d) { mover(chaves, d.para, d.lugar ? { antes: d.antes, depois: d.depois, lugar: d.lugar } : null, { marca: marca }); },
        /* O gesto ainda conta como ativo: o que chegou no meio espera um
           instante para ser desenhado. */
        acabou: function () { setTimeout(function () { if (devido) desenhar(); }, 0); },
      });
    }

    /* =================================================================
       COMEÇAR
       ================================================================= */

    /* Aonde a página abre: a entrada do histórico (recarregar, voltar de
       outra página) ou o endereço. */
    function lerLugar() {
      var s = global.history.state;
      if (s && s.hb && s.conta === c.conta()) { pos = s.pos || 0; aplicarEstado(s); return s.y || 0; }
      var a = U.parametro("area"), p = U.parametro("pasta") || "";
      if (AREAS.some(function (x) { return x.chave === a; })) area = a;
      /* Links de antes: a página abria em "todos" sem dizer. */
      if (area === "meus") dir = p === "sem-pasta" ? SOLTAS : p === "todos" ? TODAS : p;
      if (filtros[area]) ["sistema", "tipo", "natureza"].forEach(function (k) { filtros[area][k] = U.parametro(k) || ""; });
      return 0;
    }

    async function iniciar(o) {
      var y = lerLugar();
      if (o && o.area) { area = o.area; dir = ""; }
      try { global.history.scrollRestoration = "manual"; } catch (e) { /* o navegador decide */ }
      ligarGestos();
      medirTopo();
      global.addEventListener("popstate", aoVoltar);
      global.addEventListener("scroll", function () { if (!voltando) gravarLogo(); }, { passive: true });
      global.addEventListener("pagehide", function () { gravar("replaceState"); });
      global.addEventListener("online", function () { retomada(G.redeVoltou(), "A conexão voltou, e o que faltava foi gravado."); });
      document.addEventListener("pointerdown", function primeiro() { document.removeEventListener("pointerdown", primeiro, true); criarDegraus(); }, true);
      new global.MutationObserver(function () { if (document.querySelector(".r-fundo, .hbb-camada")) garantirAbaixo(); }).observe(document.body, { childList: true });
      if (midia.addEventListener) midia.addEventListener("change", function () { if (passo) passo.terminar(false); M().fecharMenu(false); desenhar(); });
      if (global.RAMAPreferencias.aoMudar) global.RAMAPreferencias.aoMudar(function (x) { if (/^bibliotecaNo/.test(x.chave) && nos && nos.corpo.dataset.modo !== modo()) desenhar(); });
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState !== "visible" || !emUso() || porCima() || parado() || Date.now() - lidaEm < FRESCA) return;
        carregar({ segundoPlano: true, calado: true });
      });
      var ok = await carregar();
      if (ok && y) irAte(y);
      return ok;
    }

    /* Leva até uma criação, esteja onde estiver. */
    async function mostrar(ids) {
      if (area !== "meus" && !await trocarArea("meus")) return;
      function achar() { return ids.map(A().daCriacao).filter(function (k) { return ac.registro(k); }); }
      var ks = achar();
      if (ks.length < ids.length && await reler()) ks = achar();
      if (!ks.length) return;
      var onde = G.lugarDe(ks[0]);
      if (dir !== onde || filtrando()) ir(onde, { calado: true });
      ks.slice(1).forEach(function (k) { destacar(k); });
      destacar(ks[0], true);
      var no = noDe(ks[0]);
      if (no) no.scrollIntoView({ block: "center" });
    }
    /* À vista: pisca. Fora dela: diz onde está e leva até lá. */
    function apontar(ids, calado) {
      var k = ids.length ? A().daCriacao(ids[0]) : "";
      if (!k || !ac.registro(k)) return;
      if (area === "meus" && v && v.chaves.indexOf(k) >= 0) { ids.forEach(function (id) { destacar(A().daCriacao(id)); }); noDe(k).scrollIntoView({ block: "nearest" }); return; }
      if (calado) return;
      dito((ids.length === 1 ? aspas(nomeDe(k)) + " está" : ids.length + " criações novas estão") + " em " + aspas(nomeDoLugar(G.lugarDe(k))) + ", fora do que está na tela agora.",
        { acao: { rotulo: "Mostrar", aoClicar: function () { mostrar(ids); } }, duracao: 12000 });
    }

    return {
      iniciar: iniciar, reler: reler, trocarArea: trocarArea, mostrar: mostrar, apontar: apontar, ir: ir,
      atualizarCabecalho: function () { if (nos) pintarCabecalho(); }, redesenhar: function () { if (nos) desenhar(); },
      area: function () { return area; }, sistema: function () { return (filtros[area] || {}).sistema || ""; },
      acervo: ac, G: G, nomeDoLugar: nomeDoLugar, RAIZ: RAIZ, SOLTAS: SOLTAS,
      ocupar: ocupar, mover: mover, favoritar: favoritar, desfavoritar: desfavoritar, feito: feito,
    };
  }

  global.RAMABibliotecaHomebrew = { criar: criar };
})(window);
