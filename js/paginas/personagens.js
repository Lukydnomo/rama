/* =====================================================================
   R.A.M.A. — Personagens
   ---------------------------------------------------------------------
   A lista de quem existe no arquivo desta conta, com pastas, busca,
   filtro e agrupamento por sistema, criação e as ações de cada registro.

   Duas decisões de desenho que vieram das referências mas mudaram:

   · O X permanente em cada linha virou um menu [ ... ]. Um botão de
     apagar do tamanho de um dedo, ao lado do nome, na tela em que se
     abre a ficha com pressa no meio de uma sessão, é um acidente
     esperando acontecer. Abrir, mover, duplicar e excluir moram no
     menu, e excluir ainda pede confirmação.

   · A lista carrega só o cabeçalho de cada personagem. A ficha inteira
     vem quando ela for aberta. Trinta fichas completas para desenhar
     trinta nomes seria megabytes por tela. O sistema e a pasta (v2.26)
     vêm junto, do índice leve do servidor.

   PASTAS E SISTEMAS (v2.26)
   ---------------------------------------------------------------------
   Duas organizações independentes. A pasta escolhe a SELEÇÃO (Todos,
   Sem pasta ou uma pasta); busca e sistema filtram dentro dela; agrupar
   só arruma o resultado. A conta disso mora em
   js/personagens-organizacao.js, e os nomes dos sistemas em
   js/sistemas.js — esta tela não testa "ordem" nem "universal".

   Mover é do servidor: o cartão fica "Movendo…" até a resposta, e só
   então muda de lugar. Uma operação por personagem e por pasta de cada
   vez. Arrastar sai da alça (⠿), que fica fora do link do cartão; tocar
   na alça, ou "Mover para pasta…" no menu, abre a escolha por lista —
   o caminho do teclado e do celular.

   EXIBIÇÃO: ABAS OU ÍCONES (v2.35)
   ---------------------------------------------------------------------
   Preferência da conta (preferencias.js, `exibicaoPastas`), não estado
   de navegação: pasta aberta, busca, sistema e agrupamento continuam no
   endereço, e trocar a exibição não mexe neles.

   · Abas: a faixa de pastas e a lista da seleção, como sempre.
   · Ícones, em Meus personagens: a tela inicial. Pastas e personagens
     soltos numa grade só, na ordem manual da conta; a pasta abre numa
     janela por cima. É outra tela, em js/personagens-icones.js (`S`),
     com o gesto em js/gesto-icones.js e a conta da ordem em
     js/ordem-manual.js. Aqui ficam os dados e as ações do registro.
     Compartilhados comigo continua em lista, sem ordem manual.

   NO CELULAR, nas duas (atalhos e ordem da página)
   ---------------------------------------------------------------------
   Nas Abas, de cima para baixo: a busca (vale para o que vem depois), a
   estante "Por sistema", as pastas — com a escolha Abas | Ícones no
   título delas — e o conteúdo. Com um sistema aberto ou com busca, as
   pastas viram uma fila de rolagem lateral, para a lista ficar perto;
   um arraste as abre todas enquanto dura.

   Os atalhos por sistema são os mesmos das Pastas laterais: filtros
   prontos, não pastas. Não recebem arraste e não dependem de "Agrupar
   por sistema", que só arruma a lista das Abas.

   As duas usam a MESMA conta (personagens-organizacao.js): a pasta
   aberta, os filtros, as contagens e os grupos saem de O.montar, e a
   lista dentro do painel é a mesma função `resultado` das abas. A
   página não desenha a lista atrás do painel — o personagem existe em
   um lugar interativo de cada vez.

   Arrastar de dentro do painel: o painel sai da frente enquanto o
   gesto dura (aoIniciar/aoTerminar de arrastar.js) e os ícones das
   pastas pessoais recebem o personagem. Grupos de sistema não são
   destino: o sistema de uma ficha não muda por arraste.

   VOLTAR AO LUGAR: ao sair da página, a pasta ou o sistema aberto, a
   busca e a posição ficam em sessionStorage (só desta aba e desta
   conta), e voltam quando a pessoa volta da ficha (lugarParaVoltar).

   PASTAS LATERAIS (v8.3, só no desktop)
   ---------------------------------------------------------------------
   No desktop a escolha é Abas | Pastas laterais, no cabeçalho, guardada
   SÓ neste navegador (localStorage `rama.personagens.exibicaoDesktop`)
   — `exibicaoPastas` continua sendo a do celular (Abas | Ícones). Até
   760px vale a do celular; cruzar o limite redesenha com a mesma pasta,
   busca, sistema e agrupamento (estão em `estado`).

   · Lateral: Todos, Sem pasta e as pastas da conta em linhas compactas,
     presa na tela (sticky) e com rolagem própria quando é longa. A
     ativa tem fundo, barra (o indicador, que desliza na troca) e "▸".
     Sem pasta e as pastas recebem arraste na linha inteira
     (data-arrastar-pasta-inteira); Todos é só consulta.
   · Conteúdo: o nome da pasta, a contagem, o menu da pasta (Renomear,
     Excluir pasta), os filtros e a MESMA lista `resultado` das abas.
     Trocar de pasta redesenha no lugar, sem janela por cima.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;
  var O = global.RAMAOrganizacaoPersonagens;

  /* O modo Ícones no celular (a tela inicial: js/personagens-icones.js). */
  var S = null;

  var registros = [];
  var pastas = [];
  /* suportada: o servidor manda a organização (v2.26).
     disponivel: as abas existem na planilha (setupRama rodou). */
  var organizacao = { suportada: false, disponivel: false };
  /* porSistema (v9.12.0): o atalho de sistema aberto — com ele, a
     seleção é Todos filtrada por esse sistema. Existe com Pastas laterais
     (computador) e no celular; numa tela sem atalhos fica em `guardado`
     (O.conferirAtalho). */
  var estado = { pasta: O.TODOS, busca: "", sistema: "", agrupar: false, porSistema: "", guardado: "" };
  /* v2.44: qual lista está aberta — "meus" ou "recebidos". */
  var contexto = "meus";
  var ocupados = {};
  var painel = null;
  /* As listas de resultado(): a linha diz a pasta quando a seleção é de
     todas elas. */
  var pastaNaLinha = false;
  /* Se a lista já chegou: redesenhar sem dados mostraria "nenhum
     personagem" por engano. */
  var carregado = false;

  /* A interface das pastas é a de js/pastas-tela.js; aqui ficam o que é um
     personagem e o que se diz dele. */
  var P = global.RAMAPastasTela.criar({
    O: O, estado: estado, ocupados: ocupados,
    painel: function () { return painel; },
    registros: function () { return registros; },
    pastas: function () { return pastas; },
    definirPastas: function (lista) { pastas = lista; },
    organizacao: function () { return organizacao; },
    pastaDe: function (p) { return p.pastaId; },
    porNaPasta: function (p, id) { p.pastaId = id; },
    chaveDesktop: "rama.personagens.exibicaoDesktop",
    preferencia: "exibicaoPastas",
    atributo: "personagem", seletorLista: "#lista-personagens",
    emUso: function () { return carregado && !!painel && contexto !== "recebidos"; },
    desenhar: desenhar, carregar: carregar, reconferir: reconferir,
    cabecalhos: function () { return [cabecalho(), abasDeContexto()]; },
    aviso: avisoDeOrganizacao,
    busca: function () { return el("div.filtros.filtros--personagens.busca-celular", { role: "search" }, [campoDeBusca()]); },
    /* No celular o sistema aberto toma o lugar dos filtros. */
    filtros: function (m) { return celular() && estado.porSistema ? null : filtros(m); },
    abertoNoCelular: function (m) { return estado.porSistema ? sistemaAberto(m) : null; },
    lista: function (filhos) {
      return el("div.lista-personagens", { id: "lista-personagens", role: "tabpanel", "aria-labelledby": "contexto-meus", "aria-live": "polite" }, filhos);
    },
    resultado: resultado, nenhum: nenhumRegistro, miniatura: miniatura,
    sistemas: function () { return O.atalhos(registros, estado.busca); },
    filtrandoSistemas: buscando,
    sistemaAberto: function () { return estado.porSistema; },
    escolherSistema: function (id) { if (id) abrirAtalhoDeSistema(id); else fecharAtalhoDeSistema(); },
    nomeDoSistemaAberto: nomeDoSistemaAberto, contagemDoAtalho: contagemDoAtalho,
    aoEscolherPasta: sairDoSistema,
    /* Trocar para Abas no computador é sair do atalho, com o filtro dele.
       (Estreitar ou girar a tela não é: aí ele fica guardado.) */
    aoTrocarDesktop: function (modo) { if (modo === "abas") sairDoSistema(); },
    trocarPastaLateral: function (id) {
      if (id !== O.TODOS || estado.porSistema || !P.atalhosLigados() || !estado.sistema) return false;
      /* Todos com os atalhos à vista também limpa o filtro de sistema. */
      estado.sistema = "";
      if (id !== estado.pasta) return false;
      desenhar();
      return true;
    },
    emFila: function () { return !!estado.porSistema || buscando(); },
    procurando: buscando,
    api: {
      /* Na fila da organização: a resposta de um gesto que saiu antes não
         apaga da tela o que veio depois. */
      criar: function (nome, operacaoId) { return S.emSerie(function () { return global.RAMAApi.criarPasta(nome, operacaoId); }); },
      renomear: function (id, nome) { return S.emSerie(function () { return global.RAMAApi.renomearPasta(id, nome); }); },
      excluir: function (id) { return S.emSerie(function () { return global.RAMAApi.excluirPasta(id); }); },
      mover: function (id, pastaId) { return S.emSerie(function () { return global.RAMAApi.moverPersonagem(id, pastaId, S.novaOperacao()); }); },
    },
    superficie: {
      ativa: function () { return S.ativa(); },
      sair: function () { S.sair(); },
      tela: function (m, partes) { return S.tela(m, partes); },
      depoisDeDesenhar: function () { S.depoisDeDesenhar(); },
      assumirMovimento: function (id, pastaId) { return S.assumirMovimento(id, pastaId); },
    },
    textos: {
      item: "personagem", Item: "Personagem", oItem: "O personagem", esteItem: "este personagem",
      movido: "movido", retirado: "retirado", secao: "Personagens",
      todos: "Todos os personagens", todosCurto: "Todos",
      quantos: function (n) { return n + " personagem(ns)"; },
      filtrados: function (n, total) { return n + " de " + total + " personagem(ns) passam pela busca e pelo filtro"; },
      limparParaVer: ". Limpe a busca e o sistema para ver todos.",
      comoMover: "Arraste o personagem pela alça (⠿) até a pasta, ou use “Mover para pasta…” no menu ⋯ dele.",
      dicaLateral: "Arraste pela alça (⠿) até uma pasta; “Sem pasta” retira. Ou use “Mover para pasta…” no menu.",
      encontrados: "Encontrados",
      achados: function (n, total) { return n + " de " + total + " personagem(ns), de todas as pastas"; },
      todosEmPastas: "Todos os personagens estão em pastas.",
      naoEncontrado: "Personagem não encontrado.", jaMovendo: "Este personagem já está sendo movido.",
      aindaSemPastas: "Você ainda não tem pastas. Crie uma e o personagem vai direto para ela.",
      novaPasta: "Uma pasta guarda personagens de qualquer sistema. Excluir a pasta não exclui os personagens.",
      excluirCom: function (n) { return "Os " + n + " personagem(ns) desta pasta vão para “Sem pasta”. Nenhum personagem é excluído."; },
      excluirVazia: "A pasta está vazia. Nenhum personagem é afetado.",
      excluirDetalhe: "Para excluir um personagem, use “Excluir” no menu dele.",
      liberados: function (n) { return n + " personagem(ns) agora em “Sem pasta”."; },
    },
  });
  var celular = P.celular, modoIcones = P.modoIcones, modoLateral = P.modoLateral;
  var abrirPasta = P.abrirPasta;

  S = global.RAMAPersonagensIcones.criar({
    P: P, O: O, estado: estado, ocupados: ocupados,
    painel: function () { return painel; },
    contexto: function () { return contexto; },
    registros: function () { return registros; },
    pastas: function () { return pastas; },
    definirPastas: function (lista) { pastas = lista; },
    organizacao: function () { return organizacao; },
    desenhar: desenhar, carregar: carregar, reler: reconferir,
    gravarEndereco: gravarEstadoNaUrl, limparFiltros: limparFiltros,
    cabecalhos: function () { return [cabecalho(), abasDeContexto()]; },
    busca: function () { return el("div.filtros.filtros--personagens.busca-celular", { role: "search" }, [campoDeBusca()]); },
    aviso: avisoDeOrganizacao, sistemaAberto: sistemaAberto,
    lista: function (filhos) { return el("div.lista-personagens", { id: "lista-personagens", role: "tabpanel", "aria-labelledby": "contexto-meus" }, filhos); },
    nenhum: nenhumRegistro, semResultado: function (m) { return resultado(m); },
    miniatura: miniatura,
    endereco: function (p) { return U.url("ficha/?id=" + encodeURIComponent(p.id)); },
    rotuloDeAbrir: rotuloDeAbrir, aoAbrir: aoAbrirFicha, acoes: acoesDoRegistro,
    novoPersonagem: abrirEscolhaDeTipo,
  });

  global.RAMAApp.iniciar("personagens", async function () {
    painel = U.$("#painel-personagens");
    lerEstadoDaUrl();
    var lugar = lerLugar();
    P.ouvirPreferencias();
    P.ouvirTela();
    if (contexto === "recebidos") await carregarRecebidos();
    else await carregar();
    voltarAoLugar(lugar);
    global.addEventListener("pagehide", guardarLugar);

    /* A Home manda para cá com ?novo=1 quando o arquivo está vazio. */
    if (U.parametro("novo")) abrirEscolhaDeTipo();
  });

  /* A pasta aberta, o filtro e o agrupamento ficam no endereço: recarregar
     volta ao mesmo lugar. */
  function lerEstadoDaUrl() {
    estado.pasta = U.parametro("pasta") || O.TODOS;
    estado.sistema = U.parametro("sistema") || "";
    estado.agrupar = U.parametro("agrupar") === "1";
    estado.porSistema = U.parametro("porSistema") || "";
    contexto = U.parametro("lista") === "recebidos" ? "recebidos" : "meus";
  }

  /* `pasta` (opcional): a que o endereço diz, quando não é a do estado (a
     tela inicial grava o degrau de baixo antes de abrir a janela). */
  function gravarEstadoNaUrl(pasta) {
    if (!global.history || !global.history.replaceState) return;
    try {
      var p = new URLSearchParams(location.search);
      var aberta = pasta || estado.pasta;
      if (aberta && aberta !== O.TODOS) p.set("pasta", aberta); else p.delete("pasta");
      if (estado.sistema) p.set("sistema", estado.sistema); else p.delete("sistema");
      if (estado.agrupar) p.set("agrupar", "1"); else p.delete("agrupar");
      if (estado.porSistema) p.set("porSistema", estado.porSistema); else p.delete("porSistema");
      if (contexto === "recebidos") p.set("lista", "recebidos"); else p.delete("lista");
      var q = p.toString();
      global.history.replaceState(global.history.state, "", location.pathname + (q ? "?" + q : "") + location.hash);
    } catch (e) { /* sem histórico: só não lembra */ }
  }

  /* ---------- voltar ao lugar ---------- */

  var CHAVE_LUGAR = "rama.personagens.lugar";

  function contaAtual() {
    var a = global.RAMAAuth && global.RAMAAuth.agente ? global.RAMAAuth.agente() : null;
    return a ? String(a.id || a.usuario || "") : "";
  }

  function guardarLugar() {
    if (contexto === "meus" && !carregado) return;
    try {
      global.sessionStorage.setItem(CHAVE_LUGAR, JSON.stringify(Object.assign({
        conta: contaAtual(), em: Date.now(), endereco: location.search, contexto: contexto,
        estado: { pasta: estado.pasta, busca: estado.busca, sistema: estado.sistema, agrupar: estado.agrupar, porSistema: estado.porSistema, guardado: estado.guardado },
        recebidos: { busca: recebidos.busca, sistema: recebidos.sistema, papel: recebidos.papel },
        janela: S.guardarLugar(),
      }, P.guardarLugar())));
    } catch (e) { /* sem armazenamento: a página abre do começo */ }
  }

  /* Lê (e gasta) o lugar guardado, já pondo a seleção no estado: o
     primeiro desenho sai certo. A posição vem depois, com a lista. */
  function lerLugar() {
    var g = null, daFicha = false, navegacao = "";
    try {
      g = JSON.parse(global.sessionStorage.getItem(CHAVE_LUGAR) || "null");
      global.sessionStorage.removeItem(CHAVE_LUGAR);
      navegacao = (global.performance.getEntriesByType("navigation")[0] || {}).type || "";
      var de = document.referrer ? new URL(document.referrer) : null;
      daFicha = !!de && de.origin === location.origin && /\/ficha\/(index\.html)?$/.test(de.pathname);
    } catch (e) { return null; }
    g = O.lugarParaVoltar(g, { conta: contaAtual(), em: Date.now(), navegacao: navegacao, daFicha: daFicha, endereco: location.search });
    if (!g) return null;
    ["pasta", "busca", "sistema", "porSistema", "guardado"].forEach(function (k) { if (typeof g.estado[k] === "string") estado[k] = g.estado[k]; });
    estado.agrupar = !!g.estado.agrupar;
    contexto = g.contexto === "recebidos" ? "recebidos" : "meus";
    ["busca", "sistema", "papel"].forEach(function (k) { if (g.recebidos && typeof g.recebidos[k] === "string") recebidos[k] = g.recebidos[k]; });
    P.prepararLugar(g);
    S.prepararLugar(g.janela);
    return g;
  }

  function voltarAoLugar(g) {
    if (!g || !painel.querySelector("#lista-personagens")) return;
    P.voltarAoLugar(g);
  }

  /* A ficha aberta daqui já sabe o sistema: o esqueleto dela (ficha.js)
     usa a dica só para a FORMA — recursos e atributos do sistema —, e só
     depois da sessão conferida. Nenhum dado da ficha vai junto. */
  function dicaDeSistema(p) {
    try { if (global.sessionStorage && p && p.id && p.sistema) global.sessionStorage.setItem("rama.ficha.sistema." + p.id, String(p.sistema)); }
    catch (e) { /* sem armazenamento: a ficha usa o esqueleto neutro */ }
  }

  async function carregar() {
    U.trocar(painel, [cabecalho(), abasDeContexto(), UI.carregando("Consultando arquivo", P.esqueletoDaLista())]);

    var marca = S.marca();
    var r = await global.RAMAApi.listarPersonagens();
    if (contexto !== "meus") return;
    if (!r.ok) {
      U.trocar(painel, [cabecalho(), abasDeContexto(), UI.erroDeTela(r, carregar)]);
      return;
    }

    receber(r);
    S.conciliar(marca);
    P.ligarArraste();
    desenhar();
    /* v9.17: a primeira apresentação da lista (só agora, depois da
       consulta): poucos cartões em escada curta; filtrar, buscar e trocar
       de pasta depois não repetem. */
    if (global.RAMAMovimento) global.RAMAMovimento.apresentar(painel.querySelector("#lista-personagens"));
  }

  function receber(r) {
    registros = r.dados || [];
    carregado = true;
    var org = r.organizacao;
    organizacao = { suportada: !!org, disponivel: !!(org && org.disponivel), ordem: (org && org.ordem) || null, pendente: !!(org && org.pendente), incerta: !!(org && org.incerta), aviso: (org && org.aviso) || null };
    pastas = (org && Array.isArray(org.pastas)) ? org.pastas.slice() : [];
    P.ordenarPastas();
  }

  /* Relê sem trocar a tela: depois de uma resposta perdida, é a lista que
     diz se o movimento chegou. */
  async function reconferir(opcoes) {
    var marca = S.marca();
    var r = await global.RAMAApi.listarPersonagens(opcoes);
    if (!r.ok || contexto !== "meus") return false;
    receber(r);
    S.conciliar(marca);
    return true;
  }

  function cabecalho() {
    return global.RAMAApp.titulo({
      titulo: "Personagens",
      trilha: [contexto === "recebidos"
        ? "Compartilhados // " + (recebidos.estado === "pronto" ? recebidos.lista.length + " ficha(s)" : "…")
        : "Arquivo // " + registros.length + " registro(s)"],
      acoes: [
        contexto === "meus" && organizacao.disponivel && !celular() ? P.controleDeExibicaoDesktop() : null,
        el("button.r-botao.r-botao--principal", {
          type: "button", texto: "+ Adicionar personagem", onclick: abrirEscolhaDeTipo,
        }),
      ],
    });
  }

  /* =================================================================
     DESENHO
     ================================================================= */

  function desenhar() {
    if (contexto === "recebidos") { desenharRecebidos(); return; }
    /* No meio de um arraste na tela inicial, espera o fim dele. */
    if (S.segurar()) return;
    if (S.ativa()) emUmFiltroSo();
    conferirAtalhoDeSistema();
    /* Nas Pastas laterais a navegação por sistema fica na lateral: a
       lista não se agrupa e a opção não aparece (o valor fica guardado
       para as Abas). */
    var m = O.montar(registros, organizacao.disponivel ? pastas : [], agrupando() ? estado : Object.assign({}, estado, { agrupar: false }));
    if (m.pasta !== estado.pasta) { estado.pasta = m.pasta; }
    gravarEstadoNaUrl();

    P.desenhar(m);
  }

  /* A tela inicial tem um filtro de sistema (a estante) e nenhuma aba: o
     que veio das Abas ou do computador vira o equivalente daqui. */
  function emUmFiltroSo() {
    if (estado.sistema && !estado.porSistema) {
      if (P.atalhosLigados()) { estado.porSistema = estado.sistema; estado.pasta = O.TODOS; }
      else estado.sistema = "";
    }
    if (estado.pasta === O.SEM_PASTA || (estado.pasta !== O.TODOS && (buscando() || estado.porSistema))) estado.pasta = O.TODOS;
  }

  function avisoDeOrganizacao() {
    if (!registros.length) return null;
    if (!organizacao.suportada) {
      return el("p.t-mini.aviso-organizacao", {
        texto: "Pastas e separação por sistema dependem da atualização do servidor (Apps Script) para a v2.26. A lista continua completa.",
      });
    }
    if (!organizacao.disponivel) {
      return el("p.t-mini.aviso-organizacao", {
        texto: "As pastas ainda não estão disponíveis: falta preparar a planilha (setupRama no Apps Script). A lista continua completa.",
      });
    }
    return null;
  }

  function campoDeBusca() {
    return el("div.r-busca", {}, [
      el("span.r-busca__marca", {}, [UI.simbolo("busca")]),
      el("input.r-entrada", {
        type: "search",
        value: estado.busca,
        placeholder: "Buscar por nome, campanha, classe ou origem",
        "aria-label": "Buscar personagem",
        dataset: { foco: "busca" },
        oninput: function (ev) { estado.busca = ev.target.value; desenhar(); },
      }),
    ]);
  }

  function filtros(m) {
    var temSistema = organizacao.suportada && registros.length;
    return el("div.filtros.filtros--personagens", {}, [
      /* No celular a busca já está no alto da página. */
      !registros.length || celular() ? null : campoDeBusca(),
      temSistema ? el("label.filtro-sistema", {}, [
        el("span.r-rotulo", { texto: "Sistema" }),
        el("select.r-selecao", {
          "aria-label": "Filtrar por sistema",
          dataset: { foco: "sistema" },
          onchange: function (ev) {
            estado.sistema = ev.target.value;
            /* No atalho de sistema, o filtro troca o atalho (ou sai dele). */
            if (estado.porSistema) estado.porSistema = estado.sistema;
            desenhar();
          },
        }, [el("option", { value: "", texto: "Todos", selected: !estado.sistema })].concat(
          opcoesDeSistema(m).map(function (o) {
            return el("option", { value: o.sistema.id, texto: o.sistema.nome + " (" + o.n + ")", selected: estado.sistema === o.sistema.id });
          })
        )),
      ]) : null,
      temSistema && podeAgrupar() ? el("label.r-marca", {}, [
        el("input", {
          type: "checkbox", checked: estado.agrupar, dataset: { foco: "agrupar" },
          onchange: function (ev) { estado.agrupar = ev.target.checked; desenhar(); },
        }),
        el("span", { texto: "Agrupar por sistema" }),
      ]) : null,
    ]);
  }

  /* As opções do filtro: os sistemas conhecidos sempre, e qualquer outro
     presente na seleção — inclusive o escolhido, se ele não estiver mais
     nela (para o filtro não sumir do controle). */
  function opcoesDeSistema(m) {
    var lista = m.sistemas.slice();
    if (estado.sistema && !lista.some(function (o) { return o.sistema.id === estado.sistema; })) {
      lista.push({ sistema: estado.sistema === "?" ? O.sistemaDe({ sistema: null }) : global.RAMASistemas.de(estado.sistema), n: 0 });
    }
    return lista;
  }

  function limparFiltros() {
    estado.busca = "";
    estado.sistema = "";
    desenhar();
  }

  /* `verTodos` (opcional): o que "Ver todos os personagens" faz — nas
     abas, abre a pasta Todos; no painel dos ícones, troca o painel. */
  function resultado(m, verTodos) {
    var irParaTodos = verTodos || function () { abrirPasta(O.TODOS); };
    pastaNaLinha = m.pasta === O.TODOS;
    if (m.vazio === "nenhum") return nenhumRegistro();
    if (m.vazio === "pasta") {
      return UI.vazio({
        titulo: "Pasta vazia",
        texto: "Nenhum personagem nesta pasta ainda. " + (modoIcones()
          ? "Arraste um personagem pela alça (⠿) até o ícone dela, ou use “Mover para pasta…” no menu dele."
          : modoLateral()
          ? "Arraste um personagem pela alça (⠿) até ela, na lateral, ou use “Mover para pasta…” no menu dele."
          : "Arraste um personagem até ela ou use “Mover para pasta…” no menu dele."),
        acao: { rotulo: "Ver todos os personagens", aoClicar: irParaTodos },
      });
    }
    if (m.vazio === "sem-pasta") {
      return UI.vazio({
        titulo: "Todos estão em pastas",
        texto: "Nenhum personagem fora de pasta.",
        acao: { rotulo: "Ver todos os personagens", aoClicar: irParaTodos },
      });
    }
    if (m.vazio === "filtros") {
      var partes = [];
      if (String(estado.busca).trim()) partes.push("à busca “" + estado.busca.trim() + "”");
      if (estado.sistema) partes.push("ao sistema escolhido");
      return UI.vazio({
        titulo: "Nada encontrado",
        texto: "Nenhum personagem " + (m.pasta === O.TODOS ? "" : "desta seleção ") + "corresponde " + partes.join(" e ") + ".",
        acao: { rotulo: "Limpar filtros", aoClicar: limparFiltros },
      });
    }

    if (m.grupos) {
      return el("div.grupos-sistema", {}, m.grupos.map(function (g) {
        return el("section.grupo-sistema", { "aria-label": g.sistema.nome }, [
          el("h3.grupo-sistema__titulo", {}, [
            el("span", { texto: g.sistema.nome }),
            el("span.t-mini", { texto: g.itens.length + " personagem(ns)" }),
          ]),
          el("div.registros.registros--personagens", { dataset: { arrastarLista: "grupo-" + g.sistema.id } }, g.itens.map(linha)),
        ]);
      }));
    }
    return el("div.registros.registros--personagens", { dataset: { arrastarLista: "personagens" } }, m.visiveis.map(linha));
  }

  function nenhumRegistro() {
    return UI.vazio({
      titulo: "Nenhum personagem arquivado",
      texto: "Crie seu primeiro registro para começar.",
      acao: { rotulo: "+ Adicionar personagem", aoClicar: abrirEscolhaDeTipo },
    });
  }

  function rotuloDeAbrir(p) {
    return criacaoHdaAberta(p) ? "Continuar a criação de " + (p.nome || "personagem") : "Abrir ficha de " + (p.nome || "personagem");
  }

  function aoAbrirFicha(p, ev) {
    dicaDeSistema(p);
    if (!criacaoHdaAberta(p) || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey || ev.button) return;
    ev.preventDefault();
    retomarCriacaoHda(p);
  }

  /* O que se faz com um personagem, fora mover: o cartão e o ícone. */
  function acoesDoRegistro(p) {
    var abrir = function () { dicaDeSistema(p); location.href = U.url("ficha/?id=" + encodeURIComponent(p.id)); };
    return {
      /* Hora de Aventura com a criação aberta: retoma a criação na janela,
         aqui mesmo (Ctrl/clique do meio ainda abrem a ficha). */
      abrir: criacaoHdaAberta(p)
        ? [{ rotulo: "Continuar a criação", aoClicar: function () { retomarCriacaoHda(p); } }, { rotulo: "Abrir a ficha", aoClicar: abrir }]
        : [{ rotulo: "Abrir", aoClicar: abrir }],
      outras: [{ rotulo: "Duplicar", aoClicar: function () { duplicar(p); } }],
      perigo: [{ rotulo: "Excluir", perigo: true, aoClicar: function () { excluir(p); } }],
    };
  }

  function linha(p) {
    var organizavel = organizacao.disponivel;
    var movendo = !!ocupados["p:" + p.id];
    var sistema = O.sistemaDe(p);
    var acoes = acoesDoRegistro(p);
    var itensDoMenu = acoes.abrir.concat(organizavel ? P.itensDeMenu(p) : [], acoes.outras, ["separador"], acoes.perigo);

    return el("div.r-cartao.registro", {
      class: [organizavel ? "registro--organizavel" : "", movendo ? "registro--movendo" : ""].join(" ").trim(),
      estilo: { position: "relative" },
      "aria-busy": movendo ? "true" : null,
      dataset: { arrastarItem: p.id, arrastarRotulo: p.nome || "Personagem", personagem: p.id },
    }, [
      /* O cartão inteiro é o alvo de abertura; a alça e o menu ficam por
         cima dele, com z-index maior, para não abrir a ficha. */
      el("a.registro__link", {
        href: U.url("ficha/?id=" + encodeURIComponent(p.id)),
        "aria-label": rotuloDeAbrir(p),
        onclick: function (ev) { aoAbrirFicha(p, ev); },
      }),

      organizavel ? P.alca(p) : null,

      avatar(p),

      el("div.registro__corpo", {}, [
        el("span.registro__nome", { texto: p.nome || "Sem nome" }),
        identidadeDoRegistro(p, sistema),
        contextoDoRegistro(p, organizavel, movendo),
      ]),

      el("span.registro__data", {}, [
        el("span", { texto: U.dataCurta(p.criadoEm) }),
        el("span.registro__codigo", { texto: "Registro // " + U.codigoCurto(p.id) }),
      ]),

      menuDoRegistro(p, itensDoMenu),
    ]);
  }

  /* O gatilho do menu ganha âncora de foco: depois de mover ou duplicar,
     o redesenho devolve o foco ao mesmo lugar (na página e no painel). */
  function menuDoRegistro(p, itens) {
    var menu = UI.menu(itens, { rotulo: "Opções de " + (p.nome || "personagem"), icone: "tresPontos" });
    var gatilho = menu.querySelector("button");
    if (gatilho) gatilho.dataset.foco = "menu-" + p.id;
    return menu;
  }

  /* A listagem traz a VERSÃO da foto, não a foto (v2.16). A imagem
     entra quando chegar — do que já está guardado no aparelho, quase
     sempre sem viagem nenhuma. */
  function avatar(p) {
    var caixa = el("span.r-avatar", { "aria-hidden": "true", texto: U.iniciais(p.nome) });
    if (p.fotoVersao && global.RAMAImagens) {
      global.RAMAImagens.aplicar(caixa, { tipo: "foto", id: p.id, versao: p.fotoVersao });
    }
    return caixa;
  }

  /* Quem é: o sistema (escrito, nunca só cor), a classe e a origem. */
  function identidadeDoRegistro(p, sistema) {
    var partes = [p.classe, p.origem].filter(function (x) { return !!x; });
    var etiqueta = organizacao.suportada ? el("span.etiqueta.etiqueta--sistema", {
      class: sistema.conhecido ? "" : "etiqueta--desconhecida",
      title: sistema.nome + (sistema.antigo ? " (ficha anterior à identificação de sistema)" : ""),
      texto: sistema.curto,
    }) : null;
    if (!etiqueta && !partes.length) return null;
    return el("span.registro__sub", {}, [etiqueta, partes.length ? el("span", { texto: partes.join(" · ") }) : null]);
  }

  /* Onde está: a campanha e a pasta (esta só em Todos), mais o estado de
     quem está sendo movido. Sem nenhum, a linha não existe. */
  function contextoDoRegistro(p, organizavel, movendo) {
    var itens = [];
    if (p.campanha) itens.push(el("span.registro__campanha", { texto: "Campanha: " + p.campanha }));
    if (organizavel && p.pastaId && pastaNaLinha) itens.push(el("span.registro__pasta", { texto: "Pasta: " + P.nomeDoLugar(p.pastaId) }));
    if (movendo) itens.push(el("span.registro__estado", { role: "status", texto: "Movendo…" }));
    return itens.length ? el("span.registro__marcas", {}, itens) : null;
  }

  /* =================================================================
     SISTEMAS E MINIATURA — o que é dos personagens na tela das pastas
     ================================================================= */

  function buscando() { return !!String(estado.busca || "").trim(); }

  /* Agrupar é das Abas: nos Ícones a estante já separa por sistema (como
     a lateral, no computador), e a opção não aparece. O valor fica
     guardado para as Abas. */
  function agrupando() { return estado.agrupar && podeAgrupar() && !estado.porSistema; }
  function podeAgrupar() { return !modoLateral() && !modoIcones(); }

  function nomeDoSistemaAberto() { return O.sistemaDe({ sistema: estado.porSistema === "?" ? null : estado.porSistema }).nome; }

  /* A miniatura: a foto que a listagem já indica (versão) ou as
     iniciais. Nada de ler a ficha para isso. */
  function miniatura(p) {
    var caixa = el("span.r-avatar.r-avatar--quadrado.pasta-icone__mini", { texto: U.iniciais(p.nome) });
    if (p.fotoVersao && global.RAMAImagens) {
      global.RAMAImagens.aplicar(caixa, { tipo: "foto", id: p.id, versao: p.fotoVersao });
    }
    return caixa;
  }

  /* O atalho aberto manda na seleção; sem atalhos nesta tela, fica
     guardado (a regra inteira está em O.conferirAtalho). */
  function conferirAtalhoDeSistema() {
    Object.assign(estado, O.conferirAtalho(estado, registros, P.atalhosLigados()));
  }

  /* Escolher uma pasta sai do sistema, e o filtro que ele pôs sai junto. */
  function sairDoSistema() {
    if (estado.porSistema) estado.sistema = "";
    estado.porSistema = "";
    estado.guardado = "";
  }

  /* O cabeçalho do sistema aberto no celular. Sair dele é tocar de novo
     na capa, ou escolher uma pasta. */
  function sistemaAberto(m) {
    return el("div.pasta-aberta.sistema-aberto", {}, [
      el("div.pasta-aberta__titulo", {}, [
        el("span.r-rotulo", { texto: "Sistema" }),
        el("h2.t-secao", { texto: nomeDoSistemaAberto() }),
        el("span.t-mini", { role: "status", texto: contagemDoAtalho(m) }),
      ]),
    ]);
  }

  function abrirAtalhoDeSistema(id) {
    if (estado.porSistema === id) return;
    estado.porSistema = id;
    estado.guardado = "";
    estado.pasta = O.TODOS;
    estado.sistema = id;
    desenhar();
  }

  /* No celular, tocar de novo na capa aberta volta à visão geral. */
  function fecharAtalhoDeSistema() {
    sairDoSistema();
    desenhar();
  }

  function contagemDoAtalho(m) {
    var total = O.filtrar(m.base, { sistema: estado.porSistema }).length;
    return (buscando() ? m.visiveis.length + " de " + total + " personagem(ns) passam pela busca" : total + " personagem(ns)") + " · de todas as pastas";
  }

  /* =================================================================
     CRIAÇÃO — A ESCOLHA DO MODELO
     -----------------------------------------------------------------
     Antes de qualquer campo, uma pergunta: que ficha é esta?

     A escolha vem primeiro porque ela muda tudo o que vem depois. Uma
     ficha de Ordem tem criação guiada, cálculo automático e catálogo;
     uma universal tem campos livres. Perguntar no fim, depois de a
     pessoa já ter preenchido nome e classe, seria perguntar tarde.

     O tipo é gravado num campo e não muda depois — ver o bloco de tipo
     em js/ficha.js. Por isso a tela diz isso aqui, antes, e não depois
     de já ser tarde. */
  function abrirEscolhaDeTipo() {
    var SUP = global.RAMASuplementos;

    function capaDe(s, tamanho) { return global.RAMACapaSistema ? global.RAMACapaSistema.elemento(s.id, { tamanho: tamanho }) : null; }
    function edicaoDe(s) { return s.edicao ? el("span.r-etiqueta", { class: s.edicao === "Experimental" ? "r-etiqueta--aviso" : "", texto: s.edicao }) : null; }
    function acao(rotulo, nome, aoClicar) { return el("button.tipo-ficha__acao", { type: "button", texto: rotulo, "aria-label": nome, onclick: aoClicar }); }

    /* O texto inteiro do sistema, só para consulta. */
    function detalhes(s) {
      UI.modal({
        titulo: s.nome,
        fundoFecha: true,
        conteudo: [
          el("div.tipo-ficha__cabeca", {}, [capaDe(s, "g"), el("div.tipo-ficha__titulos", {}, [edicaoDe(s), el("p", { texto: s.resumo })])]),
          el("h3.t-secao", { texto: "A ficha" }),
          el("ul.tipo-ficha__lista", {}, (s.ficha.pontos || []).map(function (x) { return el("li", { texto: x }); })),
          s.campanha.descricao ? el("h3.t-secao", { texto: "A campanha" }) : null,
          s.campanha.descricao ? el("p", { texto: s.campanha.descricao }) : null,
        ],
        botoes: [{ rotulo: "Fechar", classe: "r-botao--principal" }],
      });
    }

    /* A área do botão principal cobre o cartão inteiro (css); as ações
       secundárias ficam por cima dele, e não dentro: um botão não pode ter
       outro. Na criação nova todos os suplementos começam ativos, e o
       rascunho vale até a janela fechar. */
    function cartao(s) {
      var selecao = SUP && SUP.temSuplementos(s.id) ? SUP.ids(s.id) : null;
      var conta = selecao ? el("span", { role: "status", texto: SUP.contagem(s.id, selecao) }) : null;
      return el("div.tipo-ficha", { dataset: { sistema: s.id } }, [
        capaDe(s, "m"),
        el("div.tipo-ficha__titulos", {}, [
          el("button.tipo-ficha__abrir", { type: "button", onclick: function () {
            m.fechar();
            CRIACOES[s.id](selecao ? { suplementos: selecao.slice() } : undefined);
          } }, [
            el("span.tipo-ficha__nome", { texto: s.nome }), " ", edicaoDe(s),
            el("span.tipo-ficha__resumo", { texto: BREVE[s.id] || s.resumo }),
          ]),
          el("div.tipo-ficha__acoes", {}, [
            acao("Detalhes", "Detalhes de " + s.nome, function () { detalhes(s); }),
            selecao ? el("span.tipo-ficha__suplementos", {}, [conta, " · ", acao("Gerenciar", "Gerenciar suplementos de " + s.nome, function () {
              SUP.abrir({ sistema: s.id, selecao: selecao, titulo: "Suplementos de " + s.nome, aoSalvar: function (sel) { selecao = sel; conta.textContent = SUP.contagem(s.id, sel); } });
            })]) : null,
          ]),
        ]),
      ]);
    }

    var m = UI.modal({
      titulo: "Que tipo de ficha?",
      largo: true,
      conteudo: [
        /* A limitação vem antes da escolha, não depois dela. */
        el("p.t-mini.tipos-ficha__aviso", { texto: "O sistema fica gravado na ficha e não muda depois: não há conversão automática entre os modelos." }),
        /* Os sistemas do registro (js/sistemas.js), na ordem dele: cada
           um com a criação que tiver nesta página (CRIACOES). */
        el("div.tipos-ficha", {}, global.RAMASistemas.lista().filter(function (s) { return !!CRIACOES[s.id]; }).map(cartao)),
      ],
      botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }],
    });

    return m;
  }

  /* A frase curta do cartão, só desta janela. O texto inteiro do registro
     fica em Detalhes; sem frase aqui, o cartão usa o resumo de lá. */
  var BREVE = {
    ordem: "Investigação e horror paranormal.",
    ordem2: "Os playtests Alpha e Beta.",
    oblivio: "Personas, Buracos e a Escuridão.",
    vampiro: "Fome, Humanidade e Disciplinas.",
    goblins: "Goblins e dados que explodem.",
    brutal: "Slasher com pilhas de dados.",
    tormenta20: "Fantasia medieval em Arton.",
    hda: "Heróis de Ooo, proezas e magníficos.",
    universal: "Modelo flexível, para qualquer sistema.",
  };

  /* A criação de cada sistema, pelo id do registro. Um sistema novo
     entra com a dele aqui. */
  var CRIACOES = {
    ordem: function (opcoes) { return abrirCriacaoOrdem(opcoes); },
    oblivio: function () { return abrirCriacaoOblivio(); },
    vampiro: function () { return abrirCriacaoVampiro(); },
    goblins: function () { return abrirCriacaoGoblins(); },
    brutal: function () { return abrirCriacaoBrutal(); },
    tormenta20: function () { return abrirCriacaoTormenta20(); },
    ordem2: function () { return abrirCriacaoOrdem2(); },
    hda: function () { return abrirCriacaoHda(); },
    universal: function () { return abrirCriacao(); },
  };

  /* Abre a criação guiada de Ordem, se o módulo dela estiver carregado.
     Sem ele, a tela diz o que falta em vez de não fazer nada. */
  async function abrirCriacaoOrdem(opcoes) {
    if (!global.RAMAOrdemCriar) {
      UI.avisoErro("A criação de Ordem Paranormal não está disponível nesta página.");
      return;
    }
    var campanhas = [];
    var r = await global.RAMAApi.listarCampanhas();
    if (r.ok) campanhas = r.dados || [];
    global.RAMAOrdemCriar.abrir({ campanhas: campanhas, suplementos: opcoes && opcoes.suplementos });
  }

  /* A criação guiada de Oblívio (v3.0), do mesmo jeito. */
  async function abrirCriacaoOblivio() {
    if (!global.RAMAOblivioCriar || !global.RAMAOblivio) {
      UI.avisoErro("A criação de Oblívio não está disponível nesta página.");
      return;
    }
    var campanhas = [];
    var r = await global.RAMAApi.listarCampanhas();
    if (r.ok) campanhas = r.dados || [];
    global.RAMAOblivioCriar.abrir({ campanhas: campanhas });
  }

  /* A criação guiada de Vampiro (v5.0), em doze etapas. */
  async function abrirCriacaoVampiro() {
    if (!global.RAMAVampiroCriar || !global.RAMAVampiro) {
      UI.avisoErro("A criação de Vampiro não está disponível nesta página.");
      return;
    }
    var campanhas = [];
    var r = await global.RAMAApi.listarCampanhas();
    if (r.ok) campanhas = r.dados || [];
    global.RAMAVampiroCriar.abrir({ campanhas: campanhas });
  }

  /* A criação de Malditos Goblins (v6.0): guiada, manual ou aleatória. */
  async function abrirCriacaoGoblins() {
    if (!global.RAMAGoblinsCriar || !global.RAMAGoblins) {
      UI.avisoErro("A criação de Malditos Goblins não está disponível nesta página.");
      return;
    }
    var campanhas = [];
    var r = await global.RAMAApi.listarCampanhas();
    if (r.ok) campanhas = r.dados || [];
    global.RAMAGoblinsCriar.abrir({ campanhas: campanhas });
  }

  /* A criação de Ordem II (v9.0): ficha pronta, livre ou guiada. */
  async function abrirCriacaoOrdem2() {
    if (!global.RAMAOrdem2Criar || !global.RAMAOrdem2) {
      UI.avisoErro("A criação de Ordem II não está disponível nesta página.");
      return;
    }
    var campanhas = [];
    var r = await global.RAMAApi.listarCampanhas();
    if (r.ok) campanhas = r.dados || [];
    global.RAMAOrdem2Criar.abrir({ campanhas: campanhas });
  }

  /* A criação de Tormenta20 (v8.0): o passo a passo do livro. */
  function abrirCriacaoTormenta20() {
    if (!global.RAMATormenta20Criar || !global.RAMATormenta20) {
      UI.avisoErro("A criação de Tormenta20 não está disponível nesta página.");
      return;
    }
    global.RAMATormenta20Criar.abrir({});
  }

  /* A criação de BRUTAL (v7.0): os oito Arquétipos em cartas. */
  async function abrirCriacaoBrutal() {
    if (!global.RAMABrutalCriar || !global.RAMABrutal) {
      UI.avisoErro("A criação de BRUTAL não está disponível nesta página.");
      return;
    }
    var campanhas = [];
    var r = await global.RAMAApi.listarCampanhas();
    if (r.ok) campanhas = r.dados || [];
    global.RAMABrutalCriar.abrir({ campanhas: campanhas });
  }

  /* A criação de Hora de Aventura: esta página traz só o carregador, e
     o resto do sistema vem quando a pessoa pede (js/hda/carregar.js). */
  /* Hora de Aventura (v10.x): a criação guiada numa janela, aqui mesmo.
     Abrir não grava nada; "Salvar sem concluir" grava uma personagem
     incompleta, que o cartão retoma na mesma janela. */
  async function carregarHda() {
    if (!global.RAMAHdACarregar) {
      UI.avisoErro("A criação de Hora de Aventura não está disponível nesta página.");
      return false;
    }
    try { await global.RAMAHdACarregar.garantir(); }
    catch (e) { UI.avisoErro("Os arquivos de Hora de Aventura não carregaram. Recarregue a página e tente de novo."); return false; }
    return true;
  }
  async function abrirCriacaoHda() {
    if (!(await carregarHda())) return;
    var campanhas = [];
    var r = await global.RAMAApi.listarCampanhas();
    if (r.ok) campanhas = r.dados || [];
    global.RAMAHdACriar.abrir({ campanhas: campanhas, aoSalvar: function () { carregar(); } });
  }
  function criacaoHdaAberta(p) {
    return !!p && String(p.sistema || "") === "hda" && String(p.classe || "").indexOf("criação em andamento") >= 0;
  }
  async function retomarCriacaoHda(p) {
    if (!(await carregarHda())) return;
    global.RAMAHdACriar.abrir({ personagemId: p.id, aoSalvar: function () { carregar(); } });
  }

  /* =================================================================
     CRIAÇÃO UNIVERSAL
     -----------------------------------------------------------------
     Só o nome é obrigatório. Classe, origem, campanha e foto podem
     esperar — quem cria um personagem no meio de uma sessão não quer
     preencher formulário, quer a ficha aberta.
     ================================================================= */

  async function abrirCriacao() {
    var campanhas = [];
    var r = await global.RAMAApi.listarCampanhas();
    if (r.ok) campanhas = r.dados || [];

    var nome = UI.campo({ rotulo: "Nome", limite: 80, dica: "Como o personagem é chamado" });
    var classe = UI.campo({ rotulo: "Classe", limite: 60, dica: "opcional" });
    var origem = UI.campo({ rotulo: "Origem", limite: 60, dica: "opcional" });

    var campanha = UI.campo({
      rotulo: "Campanha",
      tipo: "selecao",
      opcoes: [{ valor: "", rotulo: "Sem campanha" }].concat(
        campanhas.map(function (c) { return { valor: c.id, rotulo: c.nome }; })
      ),
    });

    var fotoPreparada = "";
    var previa = el("span.r-avatar.r-avatar--g", { "aria-hidden": "true", texto: "?" });

    var botaoFoto = el("button.r-botao.r-botao--fantasma", {
      type: "button", texto: "Escolher foto",
      onclick: async function () {
        /* O recorte vira rascunho da criação: nada sobe antes de "Criar
           registro", e cancelar o editor não mexe no formulário. */
        botaoFoto.disabled = true;
        var img;
        try { img = await global.RAMAEditorImagem.escolher("retrato"); }
        finally { botaoFoto.disabled = false; }
        if (!img.ok) return;
        fotoPreparada = img.imagem;
        U.trocar(previa, [el("img", { src: img.imagem, alt: "" })]);
      },
    });

    var envio = UI.criacaoDeFicha({ janela: function () { return m; }, contexto: "criação de personagem" });

    var m = UI.modal({
      titulo: "Novo personagem",
      conteudo: [
        el("div.faixa", {}, [previa, botaoFoto]),
        nome,
        el("div.editar-grade", {}, [classe, origem]),
        campanha,
        el("p.t-mini", { texto: "A ficha padrão é criada automaticamente: cinco atributos, PV, PE, Sanidade e as 28 perícias. Tudo pode ser mudado no modo edição." }),
      ],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: "Criar registro",
          classe: "r-botao--principal",
          aoClicar: function () {
            var valor = nome.entrada.value.trim();
            if (!valor) {
              nome.marcarErro("Informe um nome para o personagem.");
              nome.entrada.focus();
              return;
            }

            function preenchido() {
              return { nome: nome.entrada.value.trim(), classe: classe.entrada.value.trim(), origem: origem.entrada.value.trim(), campanhaId: campanha.entrada.value || null };
            }
            return envio.enviar({
              botao: "Criar registro",
              rascunho: preenchido,
              montar: function () { return global.RAMAFicha.criarFicha(Object.assign({ tipoFicha: "universal" }, preenchido())); },
              foto: function () { return fotoPreparada; },
            });
          },
        },
      ],
    });

    nome.entrada.focus();
  }

  /* =================================================================
     DUPLICAR E EXCLUIR
     ================================================================= */

  /* A cópia fica na mesma pasta e no mesmo sistema da original — quem
     cuida disso é o servidor. Uma duplicação de cada vez por ficha. */

  /* =================================================================
     COMPARTILHADOS COMIGO (v2.44)
     -----------------------------------------------------------------
     A segunda lista da página: as fichas que OUTRAS contas compartilharam
     com esta, como Editor ou Leitor. É outro contexto, não outra pasta —
     fica no endereço como `lista=recebidos`, separado de `pasta`, e tem a
     própria busca e os próprios filtros: trocar de aba e voltar devolve
     cada lista como estava.

     Cada cartão abre a ficha ORIGINAL (o mesmo id) e oferece "Copiar para
     minha biblioteca". As pastas do dono não aparecem aqui: a organização
     dele é dele. Vem do resumo leve do servidor
     (listar_compartilhados_comigo), sem abrir ficha nenhuma.

     A lista se renova ao voltar para a aba e quando a página volta a ficar
     visível — uma concessão, uma troca de papel, uma revogação ou a
     exclusão da original aparecem sem recarregar.
     ================================================================= */

  var CONTEXTOS = [
    { chave: "meus", rotulo: "Meus personagens" },
    { chave: "recebidos", rotulo: "Compartilhados comigo" },
  ];
  var RENOVAR_MS = 15000;
  var recebidos = {
    estado: "nada",        // nada | carregando | pronto | erro
    lista: [],
    erro: null,
    disponivel: true,
    carregadoEm: 0,
    busca: "",
    sistema: "",
    papel: "",
    copiando: {},          // personagemId → true
    operacoes: {},         // personagemId → a gravação da cópia em curso (ver copiarPersonagem)
  };
  var meusDesatualizados = false;

  function abasDeContexto() {
    return el("div.r-abas.abas-contexto", { role: "tablist", "aria-label": "Listas de personagens" }, CONTEXTOS.map(function (c) {
      var ativa = contexto === c.chave;
      var n = c.chave === "recebidos" && recebidos.estado === "pronto" ? recebidos.lista.length : null;
      return el("button.r-aba", {
        type: "button",
        role: "tab",
        id: "contexto-" + c.chave,
        "aria-selected": String(ativa),
        "aria-controls": "lista-personagens",
        tabindex: ativa ? "0" : "-1",
        dataset: { foco: "contexto-" + c.chave },
        onclick: function () { trocarContexto(c.chave); },
        onkeydown: function (ev) {
          if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
          ev.preventDefault();
          trocarContexto(contexto === "meus" ? "recebidos" : "meus");
        },
      }, [el("span", { texto: c.rotulo }), n !== null ? el("span.abas-contexto__n", { texto: " (" + n + ")" }) : null]);
    }));
  }

  function trocarContexto(chave) {
    if (chave === contexto) return;
    contexto = chave;
    P.fecharExpansao(true);
    S.sair();
    gravarEstadoNaUrl();
    if (chave === "recebidos") {
      if (recebidos.estado === "nada" || recebidos.estado === "erro" || Date.now() - recebidos.carregadoEm > RENOVAR_MS) carregarRecebidos();
      else desenhar();
    } else if (!carregado || meusDesatualizados) {
      meusDesatualizados = false;
      carregar();
    } else {
      desenhar();
    }
    var aba = painel.querySelector('[data-foco="contexto-' + chave + '"]');
    if (aba) aba.focus();
  }

  async function carregarRecebidos(opcoes) {
    var o = opcoes || {};
    if (recebidos.estado === "carregando") return;
    /* Renovar em segundo plano mantém a lista na tela até a resposta. */
    var silencioso = o.silencioso && recebidos.estado === "pronto";
    if (!silencioso) { recebidos.estado = "carregando"; if (contexto === "recebidos") desenhar(); }
    var r = await global.RAMAApi.listarCompartilhadosComigo(silencioso ? { segundoPlano: true } : undefined);
    if (!r.ok) {
      if (silencioso) return;
      recebidos.estado = "erro";
      recebidos.erro = r;
      if (contexto === "recebidos") desenhar();
      return;
    }
    recebidos.lista = r.dados || [];
    recebidos.disponivel = r.disponivel !== false;
    recebidos.estado = "pronto";
    recebidos.carregadoEm = Date.now();
    if (contexto === "recebidos") desenhar();
  }

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible" || contexto !== "recebidos") return;
    if (recebidos.estado === "pronto" && Date.now() - recebidos.carregadoEm > RENOVAR_MS) carregarRecebidos({ silencioso: true });
  });

  function filtrarRecebidos() {
    var porSistema = O.filtrar(recebidos.lista, { busca: "", sistema: recebidos.sistema });
    var chave = U.chaveDeBusca(recebidos.busca || "");
    return porSistema.filter(function (p) {
      if (recebidos.papel && p.papel !== recebidos.papel) return false;
      if (!chave) return true;
      var dono = p.dono || {};
      return U.chaveDeBusca([p.nome, p.classe, p.origem, dono.nome, dono.usuario].join(" ")).indexOf(chave) >= 0;
    });
  }

  function desenharRecebidos() {
    var ativo = document.activeElement;
    var foco = ativo && painel.contains(ativo) && ativo.dataset ? ativo.dataset.foco : "";
    var cursor = null;
    try { cursor = foco && ativo.selectionStart !== undefined ? ativo.selectionStart : null; } catch (e) { cursor = null; }

    painel.classList.remove("painel-celular");
    U.trocar(painel, [
      cabecalho(),
      abasDeContexto(),
      el("div.lista-personagens", { id: "lista-personagens", role: "tabpanel", "aria-labelledby": "contexto-recebidos", "aria-live": "polite" }, [conteudoRecebidos()]),
    ]);

    if (foco) {
      var novo = painel.querySelector('[data-foco="' + foco + '"]');
      if (novo) {
        novo.focus();
        if (cursor !== null) { try { novo.setSelectionRange(cursor, cursor); } catch (e) { /* não é texto */ } }
      }
    }
  }

  function conteudoRecebidos() {
    if (recebidos.estado === "nada" || recebidos.estado === "carregando") return UI.carregando("Consultando fichas compartilhadas", { forma: "lista", etiquetas: 1, filtros: true, tamanho: "medio" });
    if (recebidos.estado === "erro") {
      if (recebidos.erro && recebidos.erro.erro === "acao_desconhecida") {
        return UI.vazio({
          titulo: "Compartilhamento indisponível",
          texto: "O servidor (Apps Script) ainda não foi atualizado para a v2.44. Suas fichas continuam em “Meus personagens”.",
        });
      }
      return UI.erroDeTela(recebidos.erro, function () { carregarRecebidos(); });
    }
    if (!recebidos.disponivel) {
      return UI.vazio({
        titulo: "Compartilhamento ainda não preparado",
        texto: "Falta preparar a planilha (setupRama no Apps Script) para o compartilhamento de fichas.",
      });
    }
    if (!recebidos.lista.length) {
      return UI.vazio({
        titulo: "Nada compartilhado com você",
        texto: "Quando alguém compartilhar uma ficha com a sua conta — como Editor ou Leitor —, ela aparece aqui.",
      });
    }

    var visiveis = filtrarRecebidos();
    return el("div.pilha--curta", { class: "pilha" }, [
      filtrosRecebidos(),
      visiveis.length
        ? el("div.registros.registros--personagens", {}, visiveis.map(linhaRecebida))
        : UI.vazio({
            titulo: "Nada encontrado",
            texto: "Nenhuma ficha compartilhada corresponde aos filtros.",
            acao: { rotulo: "Limpar filtros", aoClicar: function () { recebidos.busca = ""; recebidos.sistema = ""; recebidos.papel = ""; desenhar(); } },
          }),
    ]);
  }

  function filtrosRecebidos() {
    var sistemas = O.sistemasPresentes(recebidos.lista).filter(function (o) { return o.n > 0 || o.sistema.id === recebidos.sistema; });
    return el("div.filtros.filtros--personagens", {}, [
      el("div.r-busca", {}, [
        el("span.r-busca__marca", {}, [UI.simbolo("busca")]),
        el("input.r-entrada", {
          type: "search",
          value: recebidos.busca,
          placeholder: "Buscar por nome, dono, classe ou origem",
          "aria-label": "Buscar ficha compartilhada",
          dataset: { foco: "busca-recebidos" },
          oninput: function (ev) { recebidos.busca = ev.target.value; desenhar(); },
        }),
      ]),
      el("label.filtro-sistema", {}, [
        el("span.r-rotulo", { texto: "Sistema" }),
        el("select.r-selecao", {
          "aria-label": "Filtrar fichas compartilhadas por sistema",
          dataset: { foco: "sistema-recebidos" },
          onchange: function (ev) { recebidos.sistema = ev.target.value; desenhar(); },
        }, [el("option", { value: "", texto: "Todos", selected: !recebidos.sistema })].concat(sistemas.map(function (o) {
          return el("option", { value: o.sistema.id, texto: o.sistema.nome + " (" + o.n + ")", selected: recebidos.sistema === o.sistema.id });
        }))),
      ]),
      el("label.filtro-sistema", {}, [
        el("span.r-rotulo", { texto: "Acesso" }),
        el("select.r-selecao", {
          "aria-label": "Filtrar por acesso",
          dataset: { foco: "papel-recebidos" },
          onchange: function (ev) { recebidos.papel = ev.target.value; desenhar(); },
        }, [
          el("option", { value: "", texto: "Todos", selected: !recebidos.papel }),
          el("option", { value: "editor", texto: "Editor", selected: recebidos.papel === "editor" }),
          el("option", { value: "leitor", texto: "Leitor", selected: recebidos.papel === "leitor" }),
        ]),
      ]),
    ]);
  }

  function linhaRecebida(p) {
    var url = U.url("ficha/?id=" + encodeURIComponent(p.id));
    var dono = p.dono || {};
    var nomeDono = dono.nome || dono.usuario || "outra conta";
    var sistema = O.sistemaDe(p);
    var copiando = !!recebidos.copiando[p.id];
    var editor = p.papel === "editor";
    var partes = ["de " + nomeDono + (dono.usuario ? " (@" + dono.usuario + ")" : "")];
    if (p.classe) partes.push(p.classe);
    if (p.origem) partes.push(p.origem);

    return el("div.r-cartao.registro.registro--recebido", {
      estilo: { position: "relative" },
      "aria-busy": copiando ? "true" : null,
      dataset: { personagem: p.id },
    }, [
      el("a.registro__link", { href: url, "aria-label": "Abrir a ficha original de " + (p.nome || "personagem") + ", de " + nomeDono + " — acesso de " + (editor ? "Editor" : "Leitor") }),
      avatar(p),
      el("div.registro__corpo", {}, [
        el("span.registro__nome", { texto: p.nome || "Sem nome" }),
        el("span.registro__sub", { texto: partes.join(" · ") }),
        el("span.registro__marcas", {}, [
          el("span.etiqueta.etiqueta--sistema", {
            class: sistema.conhecido ? "" : "etiqueta--desconhecida",
            title: sistema.nome, texto: sistema.curto,
          }),
          el("span.etiqueta.etiqueta--papel", {
            class: editor ? "etiqueta--papel-editor" : "etiqueta--papel-leitor",
            title: editor ? "Você pode alterar a ficha original" : "Você pode consultar e copiar",
            texto: editor ? "Editor" : "Leitor",
          }),
        ]),
      ]),
      el("button.r-botao.r-botao--mini.registro__data.registro__acao", {
        type: "button",
        disabled: copiando,
        dataset: { foco: "copiar-" + p.id },
        "aria-label": "Copiar " + (p.nome || "a ficha") + " para minha biblioteca",
        texto: copiando ? "Copiando…" : "Copiar para minha biblioteca",
        onclick: function () { copiarRecebida(p); },
      }),
      menuDoRegistro(p, [
        { rotulo: "Abrir a original", aoClicar: function () { location.href = url; } },
        { rotulo: "Copiar para minha biblioteca", aoClicar: function () { copiarRecebida(p); } },
      ]),
    ]);
  }

  /* Uma cópia por intenção: a nova tentativa depois de uma falha de rede
     retoma a MESMA, e o servidor devolve a que já fez. Concluída ou recusada,
     o botão começa outra; o aviso de antes (`aviso`, o `retomar` da resposta)
     já não faz nada. */
  async function copiarRecebida(p, aviso) {
    if (recebidos.copiando[p.id]) return;
    recebidos.copiando[p.id] = true;
    var envio = recebidos.operacoes[p.id];
    if (!envio || envio.encerrada) envio = recebidos.operacoes[p.id] = {};
    desenhar();
    var r;
    try {
      r = await global.RAMAApi.copiarPersonagem(p.id, aviso || envio);
    } finally {
      delete recebidos.copiando[p.id];
    }
    if (!r.ok) {
      desenhar();
      if (r.erro === "nao_encontrado") {
        UI.avisoAtencao("Esta ficha não está mais compartilhada com você — ou foi excluída. Atualizando a lista.");
        carregarRecebidos({ silencioso: true });
        return;
      }
      UI.avisoDeFalha(r, "cópia da ficha", { nome: p.nome, origemRetoma: true, tentarDeNovo: function () { copiarRecebida(p, r.retomar); } });
      return;
    }
    meusDesatualizados = true;
    desenhar();
    (r.avisos || []).forEach(function (t) { UI.avisoAtencao(t); });
    UI.aviso("Cópia de " + (p.nome || "a ficha") + " criada em “Meus personagens”. Ela é independente da original.", {
      tipo: "ok", duracao: 12000,
      acao: { rotulo: "Abrir a cópia", aoClicar: function () { location.href = U.url("ficha/?id=" + encodeURIComponent(r.dados.id)); } },
    });
  }

  /* Como em copiarRecebida: sem resposta, duplicar de novo a mesma ficha
     retoma a cópia de antes. */
  var duplicacoes = {};
  async function duplicar(p, deAviso) {
    if (ocupados["dup:" + p.id]) return;
    ocupados["dup:" + p.id] = true;
    var envio = duplicacoes[p.id];
    if (!envio || envio.encerrada) envio = duplicacoes[p.id] = {};
    var aviso = UI.aviso("Duplicando " + (p.nome || "personagem") + "…", { duracao: 30000 });
    var r = await global.RAMAApi.duplicarPersonagem(p.id, deAviso || envio);
    aviso();
    delete ocupados["dup:" + p.id];

    if (!r.ok) {
      UI.avisoDeFalha(r, "duplicação", { nome: p.nome, origemRetoma: "Duplicar", tentarDeNovo: function () { duplicar(p, r.retomar); } });
      return;
    }

    UI.avisoOk((r.repetida ? "A cópia já tinha sido criada, e nenhuma outra entrou" : "Cópia criada") + (p.pastaId ? " na pasta “" + P.nomeDoLugar(p.pastaId) + "”." : "."));
    await carregar();
  }

  async function excluir(p) {
    var certeza = await UI.confirmar({
      titulo: "Excluir personagem?",
      texto: (p.nome || "Este personagem") + " será removido do seu arquivo.",
      detalhe: "Esta ação não pode ser desfeita. A ficha, a foto e as anotações somem junto.",
      rotuloConfirmar: "Excluir",
      perigo: true,
    });

    if (!certeza) return;

    var r = await global.RAMAApi.excluirPersonagem(p.id);
    if (!r.ok) { UI.avisoDeFalha(r, "exclusão"); return; }

    registros = registros.filter(function (x) { return x.id !== p.id; });
    desenhar();
    UI.avisoOk((p.nome || "O personagem") + " foi removido do arquivo.");
  }
})(window);
