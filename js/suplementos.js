/* =====================================================================
   R.A.M.A. — suplementos (v6.1)
   =====================================================================
   Os conteúdos adicionais de um sistema (os "DLCs"), num lugar só. Três
   coisas separadas, de propósito:

     o CADASTRO     SUPLEMENTOS, abaixo: o que o R.A.M.A. conhece — id
                    estável, sistema, nome, descrição, capa e as FONTES de
                    conteúdo que o suplemento traz (as siglas que os
                    catálogos já usam: SAH, AS1…). O mesmo cadastro está
                    em backend/Sistemas.gs (testes/sistemas-backend.js
                    confere).
     a FICHA        `ficha.suplementos`: lista de ids ligados. AUSENTE
                    (ficha anterior à v6.1) = todos ligados, como era;
                    lista VAZIA = só o livro básico. Nunca confundir.
     a CAMPANHA     `dados.suplementos[sistema]`: o que a mesa permite,
                    guardado por sistema (trocar o sistema da campanha não
                    apaga a escolha do outro). Ausente = todos.

   O que vale numa tela é a interseção: ficha ∩ campanha. Fonte que
   nenhum suplemento traz (o livro básico, Homebrew, conteúdo sem fonte)
   está sempre liberada. Os Extras (EXTRA) são um suplemento desde a v6.2 — nada é atribuído a um suplemento por
   aproximação.

   Disponibilidade, não posse: um suplemento desligado só sai das NOVAS
   escolhas. O que a ficha já tem continua lá, funcionando, com a fonte e
   o aviso. E ligar um suplemento não liga regra opcional nenhuma.

     RAMASuplementos.definirContexto({ sistema, ficha, campanha })
     RAMASuplementos.fonteLiberada(sistema, fonte, contexto?)
     RAMASuplementos.painel({ sistema, selecao, aoMudar, … })   o componente
     RAMASuplementos.abrir({ sistema, selecao, aoSalvar, … })   a janela
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  function el() { return U.el.apply(U, arguments); }

  /* Os grupos da biblioteca, na ordem em que aparecem. Um grupo sem nada
     cadastrado não aparece. Cada suplemento diz o `grupo` e a `ordem` dele
     ali dentro (nos Arquivos Secretos, o número do volume). */
  var GRUPOS = [
    { id: "livros", nome: "Livros e expansões" },
    { id: "arquivos", nome: "Arquivos Secretos" },
    { id: "extras", nome: "Conteúdos extras" },
    { id: "fanmade", nome: "Fanmade" },
  ];

  /* Com menos itens que isto, a categoria só tem os controles individuais. */
  var MINIMO_PARA_CHAVE = 3;

  var SUPLEMENTOS = [
    { id: "ordem.sah", sistema: "ordem", grupo: "livros", ordem: 1, fontes: ["SAH"], nome: "Sobrevivendo ao Horror", curto: "SAH",
      descricao: "Novas opções de personagens, equipamentos e regras para sobrevivência, investigação e horror.",
      capa: "assets/sistemas/ordem-sah-capa.webp", capaAlt: "Capa de Sobrevivendo ao Horror: três personagens num corredor escuro, com o título em branco embaixo" },
    { id: "ordem.as1", sistema: "ordem", grupo: "arquivos", ordem: 1, fontes: ["AS1"], nome: "Arquivos Secretos 1: Agatha", curto: "AS1",
      descricao: "Opções ligadas a Agatha, aos Transtornados e aos mistérios do Sangue.",
      capa: "assets/sistemas/ordem-as1-capa.webp", capaAlt: "Capa de Arquivos Secretos 1: uma jovem sorridente de jaqueta segurando um livro, sobre fundo vermelho" },
    { id: "ordem.as2", sistema: "ordem", grupo: "arquivos", ordem: 2, fontes: ["AS2"], nome: "Arquivos Secretos 2: Hexatombe", curto: "AS2",
      descricao: "Conteúdos e regras do Hexatombe, incluindo Intenção, personagens, poderes e equipamentos.",
      capa: "assets/sistemas/ordem-as2-capa.webp", capaAlt: "Capa de Arquivos Secretos 2: uma figura encapuzada sobre fundo vermelho" },
    { id: "ordem.as3", sistema: "ordem", grupo: "arquivos", ordem: 3, fontes: ["AS3"], nome: "Arquivos Secretos 3: Hexatombe — Parte II", curto: "AS3",
      descricao: "Expansão do Hexatombe com equipes, estigmas, poderes de Sacrifício e novas opções de jogo.",
      capa: "assets/sistemas/ordem-as3-capa.webp", capaAlt: "Capa de Arquivos Secretos 3: uma guerreira de armadura sentada, sobre fundo vermelho" },
    { id: "ordem.as4", sistema: "ordem", grupo: "arquivos", ordem: 4, fontes: ["AS4"], nome: "Arquivos Secretos 4: Os Jogos do Anfitrião", curto: "AS4",
      descricao: "Conteúdos do Anfitrião e sua Produção, com opções de Energia e regras de Hacking.",
      capa: "assets/sistemas/ordem-as4-capa.webp", capaAlt: "Capa de Arquivos Secretos 4: uma figura de máscara sentada sobre um monte de corpos, em tons de roxo e azul" },
    { id: "ordem.as5", sistema: "ordem", grupo: "arquivos", ordem: 5, fontes: ["AS5"], nome: "Arquivos Secretos 5: Alheios", curto: "AS5",
      descricao: "Conteúdos dos Alheios, Transmissão, equipamentos e perigos complexos.",
      capa: "assets/sistemas/ordem-as5-capa.webp", capaAlt: "Capa de Arquivos Secretos 5: uma criatura de olhos brilhantes estendendo as garras, em tons de verde" },
    { id: "ordem.as6", sistema: "ordem", grupo: "arquivos", ordem: 6, fontes: ["AS6"], nome: "Arquivos Secretos 6: Panacea", curto: "AS6",
      descricao: "Conteúdos das Indústrias Panacea, com novas opções, medicamentos, doenças e venenos.",
      capa: "assets/sistemas/ordem-as6-capa.webp", capaAlt: "Capa de Arquivos Secretos 6: três pessoas diante de um tanque de líquido verde num laboratório" },
    /* v6.5 */
    { id: "ordem.as7", sistema: "ordem", grupo: "arquivos", ordem: 7, fontes: ["AS7"], nome: "Arquivos Secretos 7: Vampiros", curto: "AS7",
      descricao: "Vampiros e terrores da fé: o ritual Vampirismo, novos itens e origens, ameaças de Sangue e a Apóstata, e duas novas variantes de Monstruoso.",
      capa: "assets/sistemas/ordem-as7-capa.webp", capaAlt: "Capa de Arquivos Secretos 7: cinco figuras vampirescas de presas à mostra, sob o título, num fundo vermelho" },
    /* v6.9 */
    { id: "ordem.as9", sistema: "ordem", grupo: "arquivos", ordem: 9, fontes: ["AS9"], nome: "Arquivos Secretos 9: Hell Hunters", curto: "AS9",
      descricao: "O esquadrão Hell Hunters: mercenários com ficha e perfil de aliado, origens, poderes de combatente, as trilhas Incursor e Piloto de Drone, regalias de veículo, itens táticos e drones.",
      capa: "assets/sistemas/ordem-as9-capa.webp", capaAlt: "Capa de Arquivos Secretos 9: o esquadrão Hell Hunters armado diante de prédios ao entardecer, com um helicóptero no céu" },
    /* Arquivos Secretos 11: Gaudérios e as Estradas. */
    { id: "ordem.as11", sistema: "ordem", grupo: "arquivos", ordem: 11, fontes: ["AS11"], nome: "Arquivos Secretos 11: Gaudérios e as Estradas", curto: "AS11",
      descricao: "Viagens nas estradas (itinerários, veículos, encontros e acidentes), regalias novas para veículos, os aliados Bruna, Nicole e Rômulo, a origem Gaudério Abutre e a regra da comunidade Limite de Dados.",
      capa: "assets/sistemas/ordem-as11-capa.webp", capaAlt: "Capa de Arquivos Secretos 11: dois motociclistas cantam ao redor de uma fogueira, um tocando violão, com motos e araucárias sob a lua cheia ao fundo" },
    /* v6.2: o conteúdo oficial avulso (fonte EXTRA: marca-páginas e
       materiais promocionais) também é complemento — habilitável como os
       outros, não sempre ligado como o livro básico. */
    { id: "ordem.extra", sistema: "ordem", grupo: "extras", ordem: 1, fontes: ["EXTRA"], nome: "Extras", curto: "Extras",
      descricao: "Conteúdo oficial avulso, publicado fora dos livros: marca-páginas e materiais promocionais.",
      capa: "assets/sistemas/ordem-extra-capa.webp", capaAlt: "Capa de Ordem Paranormal: Extras — uma pasta vermelha manchada de sangue com documentos e fotografias, com o título em letras claras" },
  ];

  /* As ferramentas e mecânicas de campanha que pertencem a um
     suplemento: ligar o suplemento NÃO as liga (cada uma continua com o
     próprio interruptor); desligar impede iniciá-las e novas operações. */
  var FERRAMENTAS = {
    ordem: { hexatombe: "ordem.as2", hacking: "ordem.as4", perigos: "ordem.as5", sincronia: "ordem.as5", viagens: "ordem.as11" },
  };

  /* ---------------------------------------------------------------
     CADASTRO
     --------------------------------------------------------------- */

  function doSistema(sistema) { return SUPLEMENTOS.filter(function (s) { return s.sistema === sistema; }); }
  function temSuplementos(sistema) { return doSistema(sistema).length > 0; }
  function de(id) { return SUPLEMENTOS.filter(function (s) { return s.id === id; })[0] || null; }
  function daFonte(sistema, fonte) {
    var f = String(fonte || "").toUpperCase();
    if (!f) return null;
    return doSistema(sistema).filter(function (s) { return s.fontes.indexOf(f) >= 0; })[0] || null;
  }
  function daFerramenta(sistema, chave) { var m = FERRAMENTAS[sistema] || {}; return m[chave] ? de(m[chave]) : null; }
  function ids(sistema) { return doSistema(sistema).map(function (s) { return s.id; }); }

  /* null (ausente: todos ligados) ou a lista de ids conhecidos, sem
     repetição. Uma lista vazia continua vazia: só o livro básico. */
  function normalizarSelecao(sistema, valor) {
    if (!Array.isArray(valor)) return null;
    var validos = ids(sistema);
    return valor.filter(function (v, i, t) { return typeof v === "string" && validos.indexOf(v) >= 0 && t.indexOf(v) === i; });
  }

  function ativos(sistema, selecao) { return selecao === null || selecao === undefined ? ids(sistema) : normalizarSelecao(sistema, selecao); }
  function ligado(selecao, id) { return selecao === null || selecao === undefined || selecao.indexOf(id) >= 0; }

  /* A seleção da campanha para um sistema, do mapa por sistema. */
  function daCampanha(mapa, sistema) {
    if (!mapa || typeof mapa !== "object" || Array.isArray(mapa)) return null;
    return Object.prototype.hasOwnProperty.call(mapa, sistema) ? normalizarSelecao(sistema, mapa[sistema]) : null;
  }

  /* ---------------------------------------------------------------
     CONTEXTO: o que vale nesta tela agora
     --------------------------------------------------------------- */

  var contexto = { sistema: "", ficha: null, campanha: null };
  var ouvintes = [];

  function definirContexto(c) {
    var x = c || {};
    contexto = {
      sistema: x.sistema || "",
      ficha: x.ficha === undefined ? null : normalizarSelecao(x.sistema, x.ficha),
      campanha: x.campanha === undefined ? null : normalizarSelecao(x.sistema, x.campanha),
    };
    ouvintes.forEach(function (f) { try { f(contexto); } catch (e) { /* uma tela não derruba a outra */ } });
    return contexto;
  }
  function contextoAtual() { return { sistema: contexto.sistema, ficha: contexto.ficha, campanha: contexto.campanha }; }
  function aoMudarContexto(fn) { ouvintes.push(fn); }

  /* A fonte vale para NOVAS escolhas neste contexto? */
  function fonteLiberada(sistema, fonte, ctx) {
    var c = ctx || contexto;
    var s = daFonte(sistema, fonte);
    if (!s) return true;
    if (c.sistema && c.sistema !== sistema) return true;
    return ligado(c.ficha, s.id) && ligado(c.campanha, s.id);
  }

  /* Por que não: "desligado nesta ficha" / "a campanha não permite". */
  function motivo(sistema, fonte, ctx) {
    var c = ctx || contexto;
    var s = daFonte(sistema, fonte);
    if (!s || fonteLiberada(sistema, fonte, c)) return "";
    if (!ligado(c.campanha, s.id)) return s.nome + " não está permitido nesta campanha.";
    return s.nome + " está desligado nesta ficha.";
  }

  function ferramentaLiberada(sistema, chave, selecaoDaCampanha) {
    var s = daFerramenta(sistema, chave);
    return !s || ligado(selecaoDaCampanha, s.id);
  }

  /* ---------------------------------------------------------------
     O COMPONENTE: a biblioteca de suplementos
     ---------------------------------------------------------------
     Montada uma vez. Ativar, buscar, filtrar e expandir só mudam
     atributos do que já está na tela: nada é redesenhado, então o foco e
     a rolagem ficam onde estavam.
     --------------------------------------------------------------- */

  function plural(n, um, varios) { return n + " " + (n === 1 ? um : varios); }

  /* "10 suplementos ativos" e "Livro básico + 10 suplementos ativos" */
  function contagem(sistema, selecao) {
    var n = ativos(sistema, selecao).length;
    return n ? plural(n, "suplemento ativo", "suplementos ativos") : "Nenhum suplemento ativo";
  }
  function resumo(sistema, selecao) {
    return ativos(sistema, selecao).length ? "Livro básico + " + contagem(sistema, selecao) : "Só o livro básico";
  }

  function mesmaSelecao(sistema, a, b) {
    return ativos(sistema, a).slice().sort().join("|") === ativos(sistema, b).slice().sort().join("|");
  }

  /* Os grupos que têm algo, cada um com os suplementos em ordem. Sem grupo
     conhecido, vai para o primeiro: nada cadastrado fica sem aparecer. */
  function grupos(sistema) {
    var conhecidos = GRUPOS.map(function (g) { return g.id; });
    return GRUPOS.map(function (g, i) {
      return { id: g.id, nome: g.nome, itens: doSistema(sistema).filter(function (s) {
        return s.grupo === g.id || (i === 0 && conhecidos.indexOf(s.grupo) < 0);
      }).sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0) || a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }); }) };
    }).filter(function (g) { return g.itens.length; });
  }

  function corresponde(s, busca, estado, ativo) {
    if (estado === "ativados" && !ativo) return false;
    if (estado === "desativados" && ativo) return false;
    var texto = U.chaveDeBusca([s.nome, s.curto, s.descricao].join(" "));
    return U.chaveDeBusca(busca).split(/\s+/).every(function (p) { return texto.indexOf(p) >= 0; });
  }

  function capa(s) {
    /* Sem capa conhecida: a lombada com o nome (js/capa-sistema.js),
       nunca uma capa inventada. */
    if (!s.capa) {
      var CS = global.RAMACapaSistema;
      var lombada = CS ? CS.elemento({ id: s.id, nome: s.nome, curto: s.curto }, { tamanho: "p" })
        : el("span.capa-sistema.capa-sistema--p.capa-sistema--sem-capa", { "aria-hidden": "true" });
      lombada.classList.add("suplemento__capa");
      return lombada;
    }
    return el("span.capa-sistema.capa-sistema--p.suplemento__capa", { "aria-hidden": "true" }, [
      el("img.capa-sistema__imagem", { src: U.url(s.capa.replace(/\.webp$/, "-pequena.webp")), alt: "", loading: "lazy", decoding: "async", width: 160, height: 215 }),
    ]);
  }

  /* painel({ sistema, selecao (null | ids), aoMudar(ids), somenteLeitura,
     campanha (ids | null: o que a mesa permite), emUso ({ id: texto }) })
     Devolve o elemento, com .selecao(). */
  function painel(opcoes) {
    var o = opcoes || {};
    var lista = doSistema(o.sistema);
    var todos = lista.map(function (s) { return s.id; });
    var sel = ativos(o.sistema, o.selecao).slice();
    var base = "sup-" + U.uuid().slice(0, 8) + "-";
    var busca = "", estado = "todos";
    var linhas = {}, secoes = [];
    /* Os grupos que a pessoa deixou abertos. Com busca ou filtro vale outro
       mapa, para os resultados aparecerem e a organização voltar depois. */
    var abertos = {}, abertosNaBusca = null;

    function ativo(id) { return sel.indexOf(id) >= 0; }
    function proibido(id) { return !!o.campanha && o.campanha.indexOf(id) < 0; }
    function emUso(id) { return (o.emUso && o.emUso[id]) || ""; }
    function filtrando() { return estado !== "todos" || !!U.chaveDeBusca(busca); }

    /* ---------- o que muda na tela ---------- */

    function pintar() {
      var achados = 0;
      secoes.forEach(function (g) {
        var ids = g.itens.map(function (s) { return s.id; });
        var aVista = ids.filter(function (id) { return linhas[id].visivel; });
        var aberto = !!(abertosNaBusca || abertos)[g.id];
        achados += aVista.length;
        g.no.hidden = !aVista.length;
        g.lista.hidden = !aberto;
        g.botao.setAttribute("aria-expanded", String(aberto));
        var n = ids.filter(ativo).length;
        g.conta.textContent = n + " de " + plural(ids.length, "ativado", "ativados");
        if (g.chave) {
          g.chave.setAttribute("aria-checked", n === ids.length ? "true" : n ? "mixed" : "false");
          g.estado.textContent = n === ids.length ? "Todos" : n ? "Parcial" : "Nenhum";
        }
        var fora = ids.filter(function (id) { return ativo(id) && proibido(id); }).length;
        var usados = ids.filter(function (id) { return !ativo(id) && emUso(id); }).length;
        g.notas.textContent = [
          fora ? fora + " fora da campanha" : "",
          usados ? plural(usados, "desativado em uso", "desativados em uso") : "",
        ].filter(Boolean).join(" · ");
        g.notas.hidden = !g.notas.textContent;
      });
      todos.forEach(function (id) {
        var l = linhas[id], on = ativo(id);
        l.no.hidden = !l.visivel;
        l.no.classList.toggle("suplemento--ativo", on);
        l.chave.setAttribute("aria-checked", String(on));
        l.estado.textContent = on ? "Ativado" : "Desativado";
      });
      var foraDaMesa = sel.filter(proibido).length;
      situacao.textContent = resumo(o.sistema, sel) + (foraDaMesa ? " · " + foraDaMesa + " fora da campanha" : "");
      achadosNo.hidden = !filtrando();
      achadosNo.textContent = achados ? "Mostrando " + achados + " de " + todos.length + "." : "Nenhum suplemento encontrado.";
    }

    /* Busca ou filtro mudou: escolhe de novo o que aparece. */
    function filtrar() {
      lista.forEach(function (s) { linhas[s.id].visivel = corresponde(s, busca, estado, ativo(s.id)); });
      abertosNaBusca = null;
      if (filtrando()) { abertosNaBusca = {}; secoes.forEach(function (g) { abertosNaBusca[g.id] = true; }); }
      botoesDeEstado.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.estado === estado)); });
      pintar();
    }

    function definir(nova) {
      if (o.somenteLeitura) return;
      /* Na ordem do cadastro, para a lista gravada ser estável. */
      sel = todos.filter(function (id) { return nova.indexOf(id) >= 0; });
      /* Quem deixou de corresponder ao filtro continua no lugar até a busca
         ou o filtro mudar: a lista não foge do dedo, e dá para desfazer. */
      lista.forEach(function (s) { if (corresponde(s, busca, estado, ativo(s.id))) linhas[s.id].visivel = true; });
      pintar();
      if (o.aoMudar) o.aoMudar(sel.slice());
    }

    /* ---------- as peças ---------- */

    function linha(s) {
      var idNome = base + s.id.replace(/\W/g, "-"), idDetalhe = idNome + "-detalhe";
      var uso = emUso(s.id);
      var l = linhas[s.id] = { visivel: true };
      l.estado = el("span.suplemento__estado", { "aria-hidden": "true" });
      l.chave = el("button.suplemento__switch", {
        type: "button", role: "switch", "aria-labelledby": idNome, disabled: !!o.somenteLeitura,
        onclick: function () { definir(ativo(s.id) ? sel.filter(function (x) { return x !== s.id; }) : sel.concat([s.id])); },
      }, [l.estado, el("span.suplemento__trilho", { "aria-hidden": "true" }, [el("span.suplemento__botao")])]);
      var detalhe = el("div.suplemento__detalhe", { id: idDetalhe, hidden: true }, [
        el("p", { texto: s.descricao }),
        proibido(s.id) ? el("p.t-aviso", { texto: "A campanha não permite este suplemento: ele não vale nas escolhas feitas nela." }) : null,
        uso ? el("p.t-aviso", { texto: uso }) : null,
      ]);
      var abrirDetalhe = el("button.suplemento__abrir", {
        type: "button", "aria-expanded": "false", "aria-controls": idDetalhe,
        onclick: function () {
          detalhe.hidden = !detalhe.hidden;
          abrirDetalhe.setAttribute("aria-expanded", String(!detalhe.hidden));
        },
      }, [
        capa(s),
        el("span.suplemento__textos", {}, [
          el("span.suplemento__nome", { id: idNome, texto: s.nome }),
          proibido(s.id) || uso ? el("span.suplemento__marcas", {}, [
            proibido(s.id) ? el("span.r-etiqueta.r-etiqueta--aviso", { texto: "Fora da campanha" }) : null,
            uso ? el("span.r-etiqueta", { texto: "Em uso" }) : null,
          ]) : null,
        ]),
        el("span.suplementos__seta", { "aria-hidden": "true" }),
      ]);
      return (l.no = el("li.suplemento", { dataset: { id: s.id } }, [abrirDetalhe, l.chave, detalhe]));
    }

    /* Ativa ou desativa a categoria inteira, com o que estiver oculto. Uma
       caixa de seleção, e não um switch: só ela tem o estado parcial. */
    function chaveDaCategoria(g) {
      var ids = g.itens.map(function (s) { return s.id; });
      var alcance = "todos os " + ids.length + " suplementos de " + g.nome + ", inclusive os ocultos pela busca ou pelo filtro";
      g.estado = el("span.suplementos__estado", { "aria-hidden": "true" });
      g.chave = el("button.suplemento__switch", {
        type: "button", role: "checkbox", disabled: !!o.somenteLeitura,
        "aria-label": "Ativar " + alcance, title: "Ativa ou desativa " + alcance,
        onclick: function () {
          var resto = sel.filter(function (id) { return ids.indexOf(id) < 0; });
          definir(ids.every(ativo) ? resto : resto.concat(ids));
        },
      }, [g.estado, el("span.suplemento__trilho", { "aria-hidden": "true" }, [el("span.suplemento__botao")])]);
      return g.chave;
    }

    function secao(g) {
      var idLista = base + "grupo-" + g.id;
      abertos[g.id] = true;
      g.conta = el("span.suplementos__conta");
      g.notas = el("span.suplementos__notas");
      g.lista = el("ul.suplementos__itens", { id: idLista, "aria-label": g.nome }, g.itens.map(linha));
      g.botao = el("button.suplementos__grupo-topo", {
        type: "button", "aria-controls": idLista,
        onclick: function () { var m = abertosNaBusca || abertos; m[g.id] = !m[g.id]; pintar(); },
      }, [el("span.suplementos__seta", { "aria-hidden": "true" }), el("span.suplementos__grupo-nome", { texto: g.nome }), g.conta, g.notas]);
      g.no = el("section.suplementos__grupo", { dataset: { grupo: g.id } }, [
        el("div.suplementos__grupo-cabeca", {}, [
          el("h3.suplementos__grupo-titulo", {}, [g.botao]),
          g.itens.length >= MINIMO_PARA_CHAVE ? chaveDaCategoria(g) : null,
        ]),
        g.lista,
      ]);
      secoes.push(g);
      return g.no;
    }

    var situacao = el("p.suplementos__resumo", { role: "status" });
    var achadosNo = el("p.suplementos__achados.t-mini", { role: "status", hidden: true });
    var campo = el("input.r-entrada", {
      type: "search", placeholder: "Buscar suplemento", "aria-label": "Buscar suplemento", autocomplete: "off",
      oninput: function () { busca = campo.value; filtrar(); },
    });
    var botoesDeEstado = [["todos", "Todos"], ["ativados", "Ativados"], ["desativados", "Desativados"]].map(function (x) {
      return el("button.filtro", { type: "button", dataset: { estado: x[0] }, texto: x[1], onclick: function () { estado = x[0]; filtrar(); } });
    });
    var idAlcance = base + "alcance";
    var CS = global.RAMACapaSistema;
    var capaDoLivro = CS ? CS.elemento(o.sistema, { tamanho: "p" }) : null;
    if (capaDoLivro) capaDoLivro.classList.add("suplemento__capa");

    var raiz = el("div.suplementos", { dataset: { sistema: o.sistema } }, [
      situacao,
      el("div.filtros.suplementos__filtros", {}, [
        el("div.r-busca", {}, [global.RAMAUI ? el("span.r-busca__marca", {}, [global.RAMAUI.simbolo("busca")]) : null, campo]),
        el("div.filtros__grupo", { role: "group", "aria-label": "Mostrar" }, botoesDeEstado),
      ]),
      achadosNo,
      o.somenteLeitura ? null : el("div.faixa.suplementos__atalhos", { role: "group", "aria-label": "Atalhos" }, [
        el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Ativar todos", "aria-describedby": idAlcance, onclick: function () { definir(todos); } }),
        el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Só o livro básico", "aria-describedby": idAlcance, onclick: function () { definir([]); } }),
        el("span.t-mini", { id: idAlcance, texto: "Valem para os " + todos.length + " suplementos, inclusive os que a busca ou o filtro esconde." }),
      ]),
      el("div.suplementos__basico", {}, [capaDoLivro, el("span", { texto: "Livro básico · sempre ativo" })]),
      el("div.suplementos__grupos", {}, grupos(o.sistema).map(secao)),
    ]);
    filtrar();
    raiz.selecao = function () { return sel.slice(); };
    return raiz;
  }

  /* Onde basta informar: o resumo e o botão que abre a biblioteca. */
  function linhaDeResumo(sistema, selecao, aoGerenciar) {
    return el("div.faixa.suplementos-resumo", {}, [
      el("span", { texto: resumo(sistema, selecao) }),
      el("button.r-botao.r-botao--mini", { type: "button", texto: "Gerenciar suplementos", onclick: aoGerenciar }),
    ]);
  }

  /* A janela da biblioteca (criação, ficha, campanha). aoSalvar(ids) pode
     devolver uma promessa; a janela fecha quando ela termina bem. Salvar sem
     ter mudado nada não chama aoSalvar: a seleção ausente (todos) continua
     ausente, e o próximo suplemento cadastrado já entra nela. */
  function abrir(opcoes) {
    var o = opcoes || {};
    var atual = ativos(o.sistema, o.selecao);
    var m = global.RAMAUI.modal({
      titulo: o.titulo || "Suplementos",
      classe: "suplementos-janela",
      largo: true,
      conteudo: [
        o.texto ? el("p", { texto: o.texto }) : null,
        painel(Object.assign({}, o, { selecao: atual, aoMudar: function (s) { atual = s; if (o.aoMudar) o.aoMudar(s); } })),
        el("p.t-mini", { texto: "Desativar tira o suplemento das novas escolhas. O que já está em uso continua valendo. Ativar não liga nenhuma regra opcional." }),
      ],
      botoes: o.somenteLeitura ? [{ rotulo: "Fechar", classe: "r-botao--principal" }] : [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: "Salvar", classe: "r-botao--principal", aoClicar: function (fechar) {
          if (mesmaSelecao(o.sistema, o.selecao, atual)) { fechar(); return null; }
          var r = o.aoSalvar ? o.aoSalvar(atual.slice()) : null;
          if (r && typeof r.then === "function") return r.then(function (x) { if (x !== false) fechar(); });
          if (r !== false) fechar();
          return null;
        } },
      ],
    });
    /* A janela começa com o foco na busca. No toque, isso abriria o teclado. */
    if (global.matchMedia && global.matchMedia("(pointer: coarse)").matches) { m.janela.tabIndex = -1; m.janela.focus({ preventScroll: true }); }
    return m;
  }

  /* Etiqueta curta para conteúdo em uso cuja fonte está desligada. */
  function etiquetaDesligada(sistema, fonte, ctx) {
    var t = motivo(sistema, fonte, ctx);
    if (!t) return null;
    return el("span.r-etiqueta.r-etiqueta--aviso.suplemento-desligado", { texto: "Suplemento desligado", title: t + " Já em uso: continua valendo." });
  }

  global.RAMASuplementos = {
    SUPLEMENTOS: SUPLEMENTOS, GRUPOS: GRUPOS, FERRAMENTAS: FERRAMENTAS,
    doSistema: doSistema, temSuplementos: temSuplementos, de: de, daFonte: daFonte, daFerramenta: daFerramenta, ids: ids,
    normalizarSelecao: normalizarSelecao, ativos: ativos, ligado: ligado, daCampanha: daCampanha,
    definirContexto: definirContexto, contexto: contextoAtual, aoMudarContexto: aoMudarContexto,
    fonteLiberada: fonteLiberada, motivo: motivo, ferramentaLiberada: ferramentaLiberada,
    grupos: grupos, contagem: contagem, resumo: resumo, corresponde: corresponde, mesmaSelecao: mesmaSelecao,
    painel: painel, linhaDeResumo: linhaDeResumo, abrir: abrir, etiquetaDesligada: etiquetaDesligada,
  };
})(typeof window !== "undefined" ? window : globalThis);
