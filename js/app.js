/* =====================================================================
   R.A.M.A. — casca da aplicação
   ---------------------------------------------------------------------
   Cabeçalho, navegação, menu do agente, rodapé e as preferências de
   exibição. Uma vez só, para as cinco telas.

   POR QUE A CASCA É MONTADA AQUI, E NÃO REPETIDA NOS HTML

   Ela é idêntica em toda página e depende de duas coisas que o HTML
   estático não tem: quem está na sessão (que só o servidor confirma) e
   qual item da navegação está ativo. Copiada em cinco arquivos, ela
   divergiria no primeiro ajuste — e a primeira divergência de uma
   barra de navegação é um link que só existe em três das cinco telas.

   O que é estrutura DA PÁGINA continua no .html de cada uma. E nada
   aqui é montado com string de HTML: tudo passa pelo construtor de
   elementos, que escapa texto por natureza.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;

  var SECOES = [
    { chave: "home",         rotulo: "Home",        caminho: "" },
    { chave: "personagens",  rotulo: "Personagens", caminho: "personagens/" },
    { chave: "campanhas",    rotulo: "Campanhas",   caminho: "campanhas/" },
    { chave: "catalogo",     rotulo: "Catálogo",    caminho: "catalogo/" },
    { chave: "homebrew",     rotulo: "Homebrew",    caminho: "homebrew/" },
    { chave: "perfil",       rotulo: "Perfil",      caminho: "perfil/" },
    { chave: "ajuda",        rotulo: "Ajuda",       caminho: "ajuda/" },
  ];

  /* "Ajuda desta tela": o guia que cada seção abre por padrão (os mesmos
     artigos da aba Ajuda, js/ajuda/artigos.js). Uma página pode trocar
     pelo dela com definirAjuda(id) — a ficha aponta para o guia da ficha. */
  var AJUDA_DA_SECAO = {
    home: "primeiros-passos", personagens: "criar-personagem", campanhas: "campanhas-comecar",
    catalogo: "catalogo-consultar", homebrew: "homebrew-criar", perfil: "personalizar-aparencia",
  };
  var ajudaDaTela = { secao: "", guia: "" };

  var CHAVE_EFEITOS = "rama.pref.efeitos";
  var CHAVE_ESCALA = "rama.pref.escala";
  /* A última versão cujo histórico este aparelho já mostrou (v2.49.2). */
  var CHAVE_VERSAO_VISTA = "rama.versao.vista";
  var CHAVE_VERSAO_SONDA = "rama.versao.sonda";

  /* =================================================================
     PREFERÊNCIAS DE EXIBIÇÃO
     -----------------------------------------------------------------
     Ficam só neste aparelho, de propósito: elas descrevem a tela em
     que a pessoa está, não a conta dela. O celular pode querer letra
     maior sem o desktop mudar junto.

     Aplicadas o mais cedo possível — antes da primeira pintura — para
     a página não abrir num tamanho e pular para outro.
     ================================================================= */

  function lerPref(chave, padrao) {
    try { return localStorage.getItem(chave) || padrao; } catch (e) { return padrao; }
  }

  function gravarPref(chave, valor) {
    try { localStorage.setItem(chave, valor); } catch (e) { /* segue sem guardar */ }
  }

  function aplicarPreferencias() {
    var efeitos = lerPref(CHAVE_EFEITOS, "on");
    document.documentElement.dataset.efeitos = efeitos === "off" ? "off" : "on";

    var escala = parseFloat(lerPref(CHAVE_ESCALA, "1")) || 1;
    escala = U.limitar(escala, 1, 2);
    document.documentElement.style.setProperty("--escala", String(escala));
  }

  function definirEfeitos(ligado) {
    gravarPref(CHAVE_EFEITOS, ligado ? "on" : "off");
    aplicarPreferencias();
  }

  /* A prévia do efeito de tela antiga (v2.49.1), no editor de temas: só
     a tela, sem gravar; null volta ao que este aparelho guarda. */
  function previaEfeitos(ligado) {
    if (ligado === null || ligado === undefined) { aplicarPreferencias(); return; }
    document.documentElement.dataset.efeitos = ligado ? "on" : "off";
  }

  function definirEscala(valor) {
    gravarPref(CHAVE_ESCALA, String(valor));
    aplicarPreferencias();
  }

  function preferencias() {
    return {
      efeitos: lerPref(CHAVE_EFEITOS, "on") !== "off",
      escala: parseFloat(lerPref(CHAVE_ESCALA, "1")) || 1,
    };
  }

  aplicarPreferencias();

  /* =================================================================
     A CASCA
     ================================================================= */

  /* montar({ secao, agente }) → coloca cabeçalho e rodapé em volta do
     <main id="conteudo"> que cada página já traz. */
  function montar(opcoes) {
    var o = opcoes || {};
    var agente = o.agente || global.RAMAAuth.agente() || { nome: "Agente" };

    var conteudo = U.$("#conteudo");
    if (!conteudo) {
      console.error("[R.A.M.A.] a página não tem <main id=\"conteudo\">");
      return;
    }

    var lista = el("ul.app-nav__lista", { id: "nav-lista" });

    SECOES.forEach(function (s) {
      var ativo = s.chave === o.secao;
      lista.appendChild(el("li", {}, [
        el("a.app-nav__link", {
          href: U.url(s.caminho),
          texto: s.rotulo,
          "aria-current": ativo ? "page" : null,
        }),
      ]));
    });

    /* No celular este botão é o primeiro item da barra de cima, e não
       uma linha própria embaixo dela: [ ☰ ] R.A.M.A. ... [ agente ].
       Uma linha inteira só para um botão é altura roubada da tela onde
       ela é mais escassa. */
    var alternar = el("button.r-icone.app-nav__alternar", {
      type: "button",
      "aria-label": "Abrir navegação",
      "aria-expanded": "false",
      "aria-controls": "nav-lista",
      onclick: function () { mostrarLista(lista.hidden); },
    }, [global.RAMAUI.simbolo("menu")]);

    function mostrarLista(aberta) {
      lista.hidden = !aberta;
      alternar.setAttribute("aria-expanded", String(aberta));
      alternar.setAttribute("aria-label", aberta ? "Fechar navegação" : "Abrir navegação");
    }

    /* No celular a lista começa fechada; no desktop ela é a barra. O
       corte é o mesmo do CSS — mantê-los juntos evita o menu abrir
       fechado numa largura em que deveria estar sempre visível. Girar o
       aparelho ou mudar a janela de tamanho cruza o corte com a página
       aberta: vale de novo a regra da largura nova. */
    var estreito = global.matchMedia && global.matchMedia("(max-width: 760px)");
    mostrarLista(!(estreito && estreito.matches));
    if (estreito && estreito.addEventListener) estreito.addEventListener("change", function () { mostrarLista(!estreito.matches); });

    /* Feedback mora aqui: o menu do agente existe em toda página, no
       desktop e no celular, e não cobre nada da tela até ser aberto. */
    /* "Ajuda desta tela" fica no menu do agente, ao lado do Feedback: o
       guia é lido na hora do clique (a página pode tê-lo trocado). */
    /* Com o tutorial obrigatório em curso, sair por aqui recomeçaria do
       zero: ele segura e explica. */
    function irPara(href) {
      if (global.RAMATutorial && global.RAMATutorial.segurarSaida()) return;
      location.href = href;
    }
    var menuAgente = global.RAMAUI.menu([
      o.secao !== "ajuda" ? { rotulo: "Ajuda desta tela", icone: "ajuda", aoClicar: function () {
        irPara(enderecoDaAjuda(ajudaDaTela.guia || AJUDA_DA_SECAO[o.secao] || ""));
      } } : null,
      { rotulo: "Perfil", icone: "perfil", aoClicar: function () { irPara(U.url("perfil/")); } },
      agente.administracao && o.secao !== "admin" ? { rotulo: "Console administrativo", icone: "console", aoClicar: function () { irPara(U.url("admin/")); } } : null,
      { rotulo: preferencias().efeitos ? "Desligar efeitos" : "Ligar efeitos", icone: "tela",
        aoClicar: function () {
          definirEfeitos(!preferencias().efeitos);
          if (!(global.RAMATutorial && global.RAMATutorial.emCurso())) location.reload();
        } },
      global.RAMAFeedback ? { rotulo: "Feedback", icone: "balao", aoClicar: function () { global.RAMAFeedback.abrir(); } } : null,
      o.secao !== "sobre" ? { rotulo: "Sobre o R.A.M.A.", icone: "cracha", aoClicar: function () { irPara(U.url("sobre/")); } } : null,
      "separador",
      { rotulo: "Sair", icone: "sair", perigo: true, aoClicar: confirmarSaida },
    ].filter(Boolean), { rotulo: "Opções do agente", icone: "tresPontos" });

    var cabecalho = el("header.app-topo", {}, [
      el("div.app-topo__faixa", {}, [
        alternar,
        el("a.marca", { href: U.url(""), "aria-label": "R.A.M.A. — início" }, [
          el("span.marca__simbolo", {}, [global.RAMAUI.marca(28)]),
          el("span.marca__texto", {}, [
            el("span.marca__nome", { texto: "R.A.M.A." }),
            el("span.marca__extenso", { texto: "Rede de Arquivamento Multiversal de Agentes" }),
          ]),
        ]),
        el("div.app-topo__espaco"),
        el("div.agente", {}, [
          avatarDoAgente(agente),
          el("span.agente__nome", { texto: agente.nome || "Agente" }),
        ]),
        menuAgente,
      ]),
      el("nav.app-nav", { "aria-label": "Seções do sistema" }, [lista]),
    ]);

    var rodape = el("footer.app-rodape", {}, [
      el("div.app-rodape__faixa", {}, [
        el("span.t-no", { texto: "Nó" }),
        el("span", { texto: "Os dados vivem na sua planilha" }),
        /* A versão vem do topo do CHANGELOG, nunca de uma constante
           escrita à mão aqui. Uma vez só, na casca compartilhada, para
           não existir uma cópia por página que possa divergir. */
        el("span.app-rodape__projeto", {}, [
          el("a.app-rodape__sobre", { href: U.url("sobre/"), texto: "Sobre", "aria-current": o.secao === "sobre" ? "page" : null }),
          versaoNoRodape(),
        ]),
      ]),
    ]);

    document.body.insertBefore(cabecalho, conteudo);
    document.body.insertBefore(el("a.pular-para", { href: "#conteudo", texto: "Pular para o conteúdo" }), cabecalho);
    document.body.appendChild(rodape);

    if (!U.$(".veu")) {
      document.body.insertBefore(el("div.veu", { "aria-hidden": "true" }), document.body.firstChild);
    }

    return { cabecalho: cabecalho, conteudo: conteudo };
  }

  function enderecoDaAjuda(guia) {
    return U.url("ajuda/" + (guia ? "?guia=" + encodeURIComponent(guia) : ""));
  }

  /* A página diz qual guia é o dela (antes ou depois de a casca existir). */
  function definirAjuda(guia) {
    ajudaDaTela.guia = String(guia || "");
  }

  /* O endereço desta página, a partir da raiz do site — para voltar a ele
     depois do tutorial inicial. */
  function destinoAtual() {
    var raiz = U.raiz ? U.raiz() : "";
    var aqui = location.href;
    return raiz && aqui.indexOf(raiz) === 0 ? aqui.slice(raiz.length) : "";
  }

  function avatarDoAgente(agente) {
    var caixa = el("span.r-avatar.r-avatar--p", { "aria-hidden": "true" });
    if (agente && agente.avatar) caixa.appendChild(el("img", { src: agente.avatar, alt: "" }));
    else caixa.textContent = U.iniciais(agente && agente.nome);
    return caixa;
  }

  async function confirmarSaida() {
    var certeza = await global.RAMAUI.confirmar({
      titulo: "Sair do R.A.M.A.?",
      texto: "A sessão deste aparelho será encerrada.",
      detalhe: "Seus personagens continuam guardados no arquivo.",
      rotuloConfirmar: "Sair",
    });
    if (certeza) global.RAMAAuth.sair();
  }

  /* =================================================================
     VERSÃO E HISTÓRICO
     -----------------------------------------------------------------
     A única leitura de versão da interface inteira. Se outra tela
     precisar mostrá-la, ela chama daqui — não recria a constante.
     ================================================================= */

  function versaoNoRodape() {
    var V = global.RAMAVersion;
    if (!V) return null;

    return el("button.versao", {
      type: "button",
      title: "Ver o histórico de versões",
      texto: "R.A.M.A. · " + V.rotulo,
      onclick: function () { abrirChangelog(); },
    });
  }

  /* Trecho entre crases vira `code`; o resto continua texto puro (nada de
     innerHTML: o changelog é texto, não marcação). */
  function textoDoChangelog(texto) {
    return String(texto).split("`").map(function (parte, i) {
      return i % 2 ? el("code.versao-codigo", { texto: parte }) : document.createTextNode(parte);
    });
  }

  /* A Nota do dev de uma versão (v. RAMAVersion.notaDev): texto puro, com
     as quebras de linha preservadas pelo CSS. null quando não há. */
  function notaDoDev(V, registro) {
    var texto = V.notaDev ? V.notaDev(registro) : null;
    if (!texto) return null;
    return el("section.versao-nota", { "aria-label": "Nota do dev" }, [
      el("p.versao-nota__rotulo", { texto: "Nota do dev" }),
      el("p.versao-nota__texto", { texto: texto }),
    ]);
  }

  function abrirChangelog(opcoes) {
    var V = global.RAMAVersion;
    if (!V) return;
    var novidade = !!(opcoes && opcoes.novidade);

    var registros = V.changelog.map(function (r, i) {
      var secoes = [];

      /* Categoria vazia não aparece: uma lista de títulos sem conteúdo
         faria o changelog parecer maior do que é. */
      V.categorias.forEach(function (categoria) {
        var itens = (r.mudancas && r.mudancas[categoria]) || [];
        if (!itens.length) return;

        secoes.push(el("div.versao-secao", { dataset: { categoria: categoria } }, [
          el("p.versao-secao__rotulo", { texto: categoria + " · " + itens.length }),
          el("ul.versao-lista", {}, itens.map(function (texto) {
            return el("li", {}, textoDoChangelog(texto));
          })),
        ]));
      });

      /* A nota vem logo depois do título, antes das categorias. No aviso
         de atualização ela já aparece no topo da janela: o cartão da versão
         atual não repete. */
      var nota = novidade && i === 0 ? null : notaDoDev(V, r);
      var conteudo = secoes.length ? secoes : [el("p.t-mini", { texto: "Sem mudanças registradas." })];
      if (nota) conteudo.unshift(nota);

      var cartao = global.RAMAUI.recolhivel({
        titulo: "v" + r.versao + " — " + r.codinome,
        /* Revisão se diz revisão; marco e destaque ganham um selo. */
        extra: (V.tipo && V.tipo(r) === "revisao" ? "revisão · " : "") + r.data,
        /* A mais recente abre; as anteriores ficam recolhidas. */
        aberto: i === 0,
        conteudo: conteudo,
      });
      var selo = V.destaque ? V.destaque(r) : null;
      var tituloDoCartao = selo && cartao.querySelector(".recolhivel__titulo");
      if (tituloDoCartao) {
        tituloDoCartao.parentNode.insertBefore(el("span.versao-selo.versao-selo--" + selo, {
          texto: selo === "marco" ? "Marco" : "Destaque",
        }), tituloDoCartao.nextSibling);
      }
      return cartao;
    });

    var janela = global.RAMAUI.modal({
      titulo: novidade ? "O R.A.M.A. foi atualizado" : "Histórico de versões",
      largo: true,
      classe: novidade ? "r-modal--novidade" : "",
      /* Só consulta: não há o que perder ao clicar fora. */
      fundoFecha: true,
      conteudo: [
        novidade
          ? el("div.versao-novidade", {}, [
              el("strong.versao-novidade__numero", { texto: "v" + V.numero }),
              el("span.versao-novidade__codinome", { texto: V.codinome }),
            ])
          : null,
        novidade ? notaDoDev(V, V.changelog[0]) : null,
        novidade
          ? el("p", { texto: "O que mudou está logo abaixo; as versões anteriores ficam recolhidas. O histórico continua no número da versão, no rodapé." })
          : null,
        el("p.t-mini", { texto: "A versão que aparece no rodapé é sempre a do topo desta lista. Marco: uma virada do R.A.M.A. (X.0). Destaque: uma expansão importante. Revisão: correções e refinos (a letra depois do número, como 10.2a; nas versões antigas, o terceiro número)." }),
        el("div.versao-historico", {}, [
          el("p.versao-historico__rotulo", { texto: "Versão atual" }),
          registros[0],
          registros.length > 1 ? el("p.versao-historico__rotulo", { texto: "Versões anteriores" }) : null,
        ].concat(seriesAnteriores(V.changelog, registros))),
      ],
      botoes: [{ rotulo: "Fechar", classe: "r-botao--principal" }],
    });
    /* Quem abriu o histórico à mão já viu a versão atual: o aviso que
       ainda esperava a página terminar de montar não repete. */
    if (!novidade) registrarVersaoVista(V);
    return janela;
  }

  /* As anteriores, por série (o primeiro número): a série da versão atual
     aberta, as mais antigas recolhidas — consultar a 9.x não exige rolar
     por cem cartões. A ordem continua a do changelog, da mais nova. */
  function seriesAnteriores(changelog, registros) {
    var series = [];
    var atual = parseInt(changelog[0] && changelog[0].versao, 10);
    for (var i = 1; i < registros.length; i++) {
      var n = parseInt(changelog[i].versao, 10);
      var s = series[series.length - 1];
      if (!s || s.n !== n) { s = { n: n, itens: [] }; series.push(s); }
      s.itens.push(registros[i]);
    }
    return series.map(function (s) {
      return el("details.versao-serie", { open: s.n === atual }, [
        el("summary.versao-serie__resumo", { texto: "Série " + s.n + " · " + s.itens.length + (s.itens.length === 1 ? " versão" : " versões") }),
        el("div.pilha--curta", { class: "pilha" }, s.itens),
      ]);
    });
  }

  /* A versão guardada já cobre esta? Igual ou mais nova: uma página
     antiga ainda aberta não avisa nem rebaixa o registro. Vale nos dois
     formatos (9.26.0 guardada antes, 9.26a ou 10.0 agora). Valor que não
     é versão conta como nenhum. Pode lançar (armazenamento bloqueado). */
  function versaoJaVista(V) {
    var vista = localStorage.getItem(CHAVE_VERSAO_VISTA);
    var formato = /^\d+\.\d+(?:\.\d+|[a-z]+)?$/;
    return formato.test(vista || "") && V.comparar(vista, V.numero) >= 0;
  }

  /* Sem poder gravar, não abre: o aviso se repetiria em toda página. A
     sonda usa outra chave, porque a versão só conta depois de mostrada. */
  function podeAvisarVersao(V) {
    try {
      if (versaoJaVista(V)) return false;
      localStorage.setItem(CHAVE_VERSAO_SONDA, "1");
      localStorage.removeItem(CHAVE_VERSAO_SONDA);
      return true;
    } catch (e) { return false; }
  }

  function registrarVersaoVista(V) {
    try {
      if (!versaoJaVista(V)) localStorage.setItem(CHAVE_VERSAO_VISTA, V.numero);
    } catch (e) { /* segue sem guardar */ }
  }

  /* A primeira página aberta depois de uma atualização mostra o histórico
     (v2.49.2): uma vez por versão e por navegador. Espera a aba estar à
     vista e nenhuma janela aberta, confere de novo na hora (outra aba
     pode ter mostrado) e só registra depois que a janela existe. */
  function novidadesDaVersao() {
    var V = global.RAMAVersion;
    if (!V || !podeAvisarVersao(V)) return;

    function aoVoltar() {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", aoVoltar);
      esperar();
    }

    function esperar() {
      if (document.hidden) { document.addEventListener("visibilitychange", aoVoltar); return; }
      global.RAMAUI.quandoSemModais(apresentar);
    }

    function apresentar() {
      if (document.hidden) { esperar(); return; }
      if (!podeAvisarVersao(V)) return;
      var janela = null;
      try { janela = abrirChangelog({ novidade: true }); }
      catch (e) { console.warn("[R.A.M.A.] o aviso de versão não abriu", e); return; }
      if (janela && janela.janela && janela.janela.isConnected) registrarVersaoVista(V);
    }

    esperar();
  }

  /* =================================================================
     CABEÇALHO DE PÁGINA
     -----------------------------------------------------------------
     titulo({ titulo, trilha: [...], acoes: [...] })
     A trilha é a linha fina de metadados: ARQUIVO // 04 REGISTROS.
     ================================================================= */

  function titulo(opcoes) {
    var o = opcoes || {};

    var trilha = el("div.trilha");
    (o.trilha || []).forEach(function (parte, i) {
      if (i) trilha.appendChild(el("span.trilha__sep", { texto: "·" }));
      trilha.appendChild(el("span", { texto: parte }));
    });

    return el("div.pagina-topo", {}, [
      el("div.pagina-topo__texto", {}, [
        el("h1.t-titulo", { texto: o.titulo || "" }),
        (o.trilha || []).length ? trilha : null,
      ]),
      (o.acoes || []).length ? el("div.pagina-topo__acoes", {}, o.acoes) : null,
    ]);
  }

  /* =================================================================
     INÍCIO DE UMA PÁGINA
     -----------------------------------------------------------------
     iniciar("personagens", async function (agente, casca) { ... })

     Confere a sessão, monta a casca e só então entrega a página. Uma
     tela nunca desenha antes de o servidor dizer quem está do outro
     lado — e essa ordem é o que impede conteúdo de uma conta piscar
     na tela de outra.

     O TERCEIRO ARGUMENTO
     -----------------------------------------------------------------
     Uma página pode declarar o que vai precisar ANTES de o servidor
     responder quem ela é:

       iniciar("ficha", aoPronto, {
         pedidos: function () { return [{ acao: "ler_personagem", ... }]; },
       })

     A conferência da sessão e essas leituras viajam juntas, e as
     respostas chegam no terceiro argumento de aoPronto, na mesma ordem
     em que foram pedidas.

     Isso troca duas ondas de rede por uma. Não troca nada da ordem de
     segurança: quem valida a sessão antes das leituras é o servidor, e
     ele faz isso na entrada, antes de olhar o que foi pedido.

     `pedidos` roda cedo, antes de existir sessão confirmada — então só
     pode olhar para o endereço da página, nunca para dados do agente. */

  function iniciar(secao, aoPronto, opcoes) {
    var o = opcoes || {};

    document.addEventListener("DOMContentLoaded", function () {
      var pedidos = [];
      if (o.pedidos) {
        try { pedidos = o.pedidos() || []; }
        catch (e) { pedidos = []; }
      }

      global.RAMAAuth.exigirSessao(async function (agente, respostas) {
        /* Tutorial inicial obrigatório (por conta): toda página manda para
           ele enquanto a conclusão não estiver gravada, guardando o
           endereço pedido para voltar no fim. A ficha embutida (semCasca)
           não abre outra instância — quem cuida disso é a página de fora. */
        if (!o.semCasca && !o.tutorial && global.RAMAAuth.tutorialPendente && global.RAMAAuth.tutorialPendente()) {
          var voltar = destinoAtual();
          location.replace(U.url("ficha/?tutorial=inicial" + (voltar ? "&voltar=" + encodeURIComponent(voltar) : "")));
          return;
        }
        /* semCasca: a página vai morar dentro de outra (a ficha no painel
           lateral do combate). Cabeçalho, navegação e rodapé ficam com a
           página de fora; a sessão é conferida do mesmo jeito. */
        var casca = o.semCasca
          ? { cabecalho: null, conteudo: U.$("#conteudo") }
          : montar({ secao: secao, agente: agente });
        try {
          await aoPronto(agente, casca, respostas || []);
          /* Com a página montada, para o aviso não disputar com ela. Na
             ficha embutida no combate (semCasca), não: quem avisa é a
             página de fora. */
          if (!o.semCasca && !o.tutorial) novidadesDaVersao();
        } catch (e) {
          console.error("[R.A.M.A.] a página falhou ao montar", e);
          var conteudo = U.$("#conteudo");
          if (conteudo) {
            U.trocar(conteudo, global.RAMAUI.erroDeTela(
              { erro: "servidor_falhou" },
              function () { location.reload(); }
            ));
          }
        }
      }, pedidos);
    });
  }

  global.RAMAApp = {
    SECOES: SECOES,
    montar: montar,
    titulo: titulo,
    iniciar: iniciar,
    definirAjuda: definirAjuda,
    enderecoDaAjuda: enderecoDaAjuda,
    novidadesDaVersao: novidadesDaVersao,
    preferencias: preferencias,
    abrirChangelog: abrirChangelog,
    definirEfeitos: definirEfeitos,
    previaEfeitos: previaEfeitos,
    definirEscala: definirEscala,
    aplicarPreferencias: aplicarPreferencias,
  };
})(window);
