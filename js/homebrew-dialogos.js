/* =====================================================================
   R.A.M.A. — as janelas da biblioteca de Homebrew
   ---------------------------------------------------------------------
     escolherDestino  a árvore inteira, com a raiz, os lugares que não
                      servem dizendo por quê e uma pasta nova ali mesmo
     nomear           criar ou renomear uma pasta
     resolverNomes    uma pasta que chegaria com o nome de outra: a pessoa
                      escolhe o nome novo; nada é mesclado nem trocado
     excluirPasta     só a pasta (o conteúdo sobe) ou tudo o que há nela
     excluirTudo      o que vai ser excluído, dito pelo servidor, antes de
                      confirmar. Se algo mudar enquanto a pessoa confere, a
                      janela diz o que foi e pede outra confirmação
     filtros          os filtros do celular

   Nada aqui grava sozinho: quem grava é js/homebrew-organizador.js.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;
  function A() { return global.RAMAArvoreHomebrew; }
  function Org() { return global.RAMAOrganizadorHomebrew; }
  function juntar(l, max) { return Org().juntar(l, max); }
  function aspas(t) { return Org().aspas(t); }

  var MUITAS = 10;         // daqui em diante, confirmar pede para digitar
  var MUDANCAS = 6;        // o que mudou: até quantas frases de uma vez
  var POUCAS_PASTAS = 12;  // até aqui a árvore já abre inteira

  function plural(n, um, varios) { return n + " " + (n === 1 ? um : varios); }
  function pastas(n) { return plural(n, "pasta", "pastas"); }
  function criacoes(n) { return plural(n, "criação", "criações"); }
  function favoritos(n) { return plural(n, "favorito", "favoritos"); }
  /* "2 pastas, 3 criações e 1 favorito" */
  function contar(t) {
    return juntar([t.pastas ? pastas(t.pastas) : "", t.criacoes ? criacoes(t.criacoes) : "", t.favoritos ? favoritos(t.favoritos) : ""].filter(Boolean));
  }

  /* Por que uma pasta não serve de destino. */
  function motivo(codigo) {
    return { dentro: "vai junto", aqui: "já está aqui", fundo: "passaria de " + A().NIVEIS + " níveis" }[codigo] || "";
  }
  function motivoDoArraste(codigo, nome) {
    return codigo === "dentro" ? "Uma pasta não entra nela mesma" : codigo === "aqui" ? "Já está em " + nome : "Passaria de " + A().NIVEIS + " níveis de pastas";
  }

  /* A recusa do servidor, com as palavras da biblioteca. */
  function frase(r) {
    var f = global.RAMAApi.frase(r), e = r && r.erro;
    if (e === "organizacao_mudou") return "outra tela mudou a organização";
    if (e === "organizacao_sem_espaco") return "a planilha não tem onde anotar esta mudança com segurança";
    if (e === "nao_encontrado") return "não está mais na sua biblioteca";
    if (e === "instalacao_incompleta") return "falta atualizar o servidor (Apps Script) e rodar setupRama";
    return f.titulo.charAt(0) + f.titulo.slice(1).toLowerCase().replace("r.a.m.a.", "R.A.M.A.");
  }

  /* =================================================================
     PARA ONDE
     -----------------------------------------------------------------
     o: { G, titulo, detalhe, raiz, chaves (o que vai; null: escolher uma
          pasta qualquer), inicial, confirmar(nome) → o rótulo do botão,
          criarPasta(nome, para) → { ok, id } | { ok: false, texto } }
     → Promise<id | "" | null>
     ================================================================= */

  var emCena = null;   // o seletor aberto: a árvore pode mudar por baixo dele

  function escolherDestino(o) {
    return new Promise(function (resolver) {
      var G = o.G, abertas = {}, filtro = "", saida = null, impede = null;
      var escolhida = G.montagem().existe(o.inicial || "") ? o.inicial || "" : "";
      var total = Object.keys(G.montagem().info).length - 1;

      var arvore = global.RAMAArvoreTela.criar({
        rotulo: "Escolher a pasta", raiz: o.raiz, montagem: G.montagem,
        aberta: function (id) { return abertas[id] === undefined ? total <= POUCAS_PASTAS : abertas[id]; },
        abrir: function (id, sim) { abertas[id] = sim; },
        atual: function () { return escolhida; }, aoIr: escolher, filtro: function () { return filtro; },
        impede: function (id) { return motivo(impede(id)); },
      });
      var busca = total > POUCAS_PASTAS ? el("input.r-entrada.r-busca", {
        type: "search", placeholder: "Procurar pasta…", "aria-label": "Procurar pasta", maxlength: 60, autocomplete: "off",
        oninput: function (ev) { filtro = U.chaveDeBusca(ev.target.value); arvore.atualizar(); },
      }) : null;
      var rolagem = el("div.hbb-destino__arvore", {}, [arvore.el]);
      var nova = el("div.hbb-destino__nova");

      var m = UI.modal({
        titulo: o.titulo, classe: "hbb-destino", fundoFecha: true,
        conteudo: [o.detalhe ? el("p.hbb-destino__que", { texto: o.detalhe }) : null, busca, rolagem, nova],
        botoes: [
          { rotulo: "Cancelar", classe: "r-botao--fantasma" },
          { rotulo: "Mover", classe: "r-botao--principal", aoClicar: function (fechar) { if (recusa()) return; saida = escolhida; fechar(); } },
        ],
        aoFechar: function () { emCena = null; resolver(saida); },
      });
      var botao = m.janela.querySelector(".r-modal__rodape .r-botao--principal");

      function nome(id) { return id ? (G.montagem().info[id] || {}).nome || "" : o.raiz; }
      function recusa() { return impede(escolhida); }
      function escolher(id) {
        /* O que vai junto não pode receber nada, nem uma pasta nova. */
        if (impede(id) === "dentro") { global.RAMAArrastar.anunciar(nome(id) + " vai junto com o que você está movendo."); return; }
        escolhida = id;
        fecharNova();
        atualizar();
      }
      function atualizar() {
        impede = o.chaves ? G.destinosPara(o.chaves) : function () { return ""; };
        if (!G.montagem().existe(escolhida)) escolhida = "";
        arvore.atualizar();
        var r = recusa();
        botao.disabled = !!r;
        botao.textContent = r ? (r === "aqui" ? "Escolha outra pasta" : motivoDoArraste(r, nome(escolhida))) : o.confirmar(nome(escolhida));
        var b = nova.querySelector("[data-abrir]");
        if (b) b.lastChild.textContent = "Nova pasta em " + aspas(nome(escolhida));
      }

      /* Uma pasta nova sem sair da escolha: ela já fica escolhida. */
      function fecharNova() {
        U.trocar(nova, G.completa() || !escolhida ? [el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", dataset: { abrir: "1" }, onclick: abrirNova }, [UI.simbolo("pastaMais", 14), el("span", { texto: "Nova pasta em " + aspas(nome(escolhida)) })])] : []);
      }
      function abrirNova() {
        var campo = UI.campo({ rotulo: "Nova pasta em " + aspas(nome(escolhida)), limite: 60, dica: "Nome da pasta" });
        async function criar() {
          var texto = campo.entrada.value.replace(/\s+/g, " ").trim();
          if (!texto) { campo.marcarErro("Dê um nome à pasta."); campo.entrada.focus(); return; }
          var r = await o.criarPasta(texto, escolhida);
          if (!r.ok) { campo.marcarErro(r.texto); campo.entrada.focus(); return; }
          abertas[escolhida] = true;
          escolhida = r.id;
          filtro = "";
          if (busca) busca.value = "";
          fecharNova();
          atualizar();
          arvore.mostrar(r.id);
          arvore.focar(r.id);
        }
        campo.entrada.addEventListener("keydown", function (ev) {
          if (ev.key === "Enter") { ev.preventDefault(); criar(); }
          if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); fecharNova(); nova.querySelector("button").focus(); }
        });
        U.trocar(nova, [campo, el("div.hbb-destino__acoes", {}, [
          el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Cancelar", onclick: fecharNova }),
          el("button.r-botao.r-botao--mini", { type: "button", texto: "Criar pasta", onclick: criar }),
        ])]);
        campo.entrada.focus();
      }

      impede = function () { return ""; };
      var i = G.montagem().info[escolhida];
      if (escolhida && i) i.caminho.forEach(function (x) { abertas[x] = true; });
      fecharNova();
      atualizar();
      emCena = { atualizar: atualizar };
      arvore.mostrar(escolhida);
      if (!global.matchMedia("(pointer: coarse)").matches && busca) busca.focus({ preventScroll: true });
      else arvore.focar(escolhida, false);
    });
  }

  /* =================================================================
     NOMES IGUAIS
     -----------------------------------------------------------------
     Um campo por pasta que chegaria com o nome de outra. `tentar(nomes)`
     é a mesma conta do servidor, sem gravar: diz se ainda há conflito.
     ================================================================= */

  function camposDeNomes(conflitos) {
    var campos = conflitos.map(function (x) {
      var c = UI.campo({ rotulo: conflitos.length === 1 ? "Novo nome" : "Novo nome para " + aspas(x.nome), valor: x.sugestao, limite: 60 });
      c.pastaId = x.id;
      return c;
    });
    return {
      campos: campos,
      ler: function () { return campos.reduce(function (n, c) { n[c.pastaId] = c.entrada.value.replace(/\s+/g, " ").trim(); return n; }, {}); },
      /* → true se todos servem; marca os que não. */
      conferir: function (tentar) {
        var nomes = this.ler(), ruins = {}, bom = true;
        campos.forEach(function (c) { c.marcarErro(""); if (!nomes[c.pastaId]) { bom = false; c.marcarErro("Dê um nome à pasta."); } });
        if (!bom) return false;
        var r = tentar(nomes);
        if (r.erro !== "nomes_em_conflito") return true;
        r.conflitos.forEach(function (x) { ruins[x.id] = true; });
        campos.forEach(function (c) { if (ruins[c.pastaId]) c.marcarErro("Já há uma pasta com este nome lá."); });
        return !campos.some(function (c) { return ruins[c.pastaId]; });
      },
    };
  }

  /* Criar ou renomear: a recusa aparece no campo, e o que foi digitado
     fica. o: { titulo, valor, confirmar, ajuda, tentar(nome) → "" | o erro }
     → Promise<nome | null> */
  function nomear(o) {
    return new Promise(function (resolver) {
      var saida = null, campo = UI.campo({ rotulo: "Nome da pasta", valor: o.valor || "", limite: 60, ajuda: o.ajuda });
      function concluir() {
        var nome = campo.entrada.value.replace(/\s+/g, " ").trim(), erro = nome ? o.tentar(nome) : "Dê um nome à pasta.";
        campo.marcarErro(erro);
        if (erro) { campo.entrada.focus(); return; }
        saida = nome;
        m.fechar();
      }
      campo.entrada.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); concluir(); } });
      var m = UI.modal({
        titulo: o.titulo, classe: "hbb-nomear", fundoFecha: true, conteudo: campo,
        botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: o.confirmar, classe: "r-botao--principal", aoClicar: concluir }],
        aoFechar: function () { resolver(saida); },
      });
      campo.entrada.select();
    });
  }

  /* o: { conflitos, tentar(nomes), onde } → Promise<{ id: nome } | null> */
  function resolverNomes(o) {
    return new Promise(function (resolver) {
      var um = o.conflitos.length === 1, saida = null, grupo = camposDeNomes(o.conflitos);
      UI.modal({
        titulo: um ? "Já existe uma pasta " + aspas(o.conflitos[0].nome) : "Pastas com o mesmo nome", classe: "hbb-nomear", fundoFecha: true,
        conteudo: [
          el("p", { texto: (um ? "Em " + aspas(o.onde) + " já há uma pasta com este nome." : "Em " + aspas(o.onde) + " já há pastas com estes nomes.") + " As que chegam ficam separadas: escolha como elas vão se chamar." }),
          el("div.hbb-nomes", {}, grupo.campos),
        ],
        botoes: [
          { rotulo: "Cancelar", classe: "r-botao--fantasma" },
          { rotulo: um ? "Mover com este nome" : "Mover com estes nomes", classe: "r-botao--principal", aoClicar: function (fechar) { if (!grupo.conferir(o.tentar)) return; saida = grupo.ler(); fechar(); } },
        ],
        aoFechar: function () { resolver(saida); },
      });
      grupo.campos[0].entrada.select();
    });
  }

  /* =================================================================
     EXCLUIR UMA PASTA
     -----------------------------------------------------------------
     o: { G, id, nome, raiz, mudou } → Promise<{ modo: "manter", nomes } |
                                               { modo: "tudo" } | null>
     `mudou`: por que a janela voltou, se uma tentativa foi recusada.
     ================================================================= */

  function excluirPasta(o) {
    var G = o.G, info = G.montagem().info[o.id], acima = info.pai ? G.montagem().info[info.pai].nome : o.raiz;
    if (!info.pastas && !info.itens) {
      return UI.confirmar({ titulo: "Excluir a pasta " + aspas(o.nome) + "?", texto: o.mudou || "Ela está vazia.", detalhe: o.mudou ? "Ela está vazia." : "", rotuloConfirmar: "Excluir pasta", perigo: true })
        .then(function (sim) { return sim ? { modo: "manter" } : null; });
    }
    var dentro = G.alvos([A().daPasta(o.id)]), subpastas = dentro.pastas.length - 1;
    var sobem = contar({ pastas: info.pastas, criacoes: diretos(G, o.id, false), favoritos: diretos(G, o.id, true) });
    var tudo = contar({ pastas: subpastas, criacoes: dentro.criacoes.length });

    return new Promise(function (resolver) {
      var saida = null, modo = "manter", grupo = null, lugarDosNomes = el("div.hbb-nomes");
      function pedido(nomes) { return Object.assign({ tipo: "excluir_pasta", pastaId: o.id }, nomes ? { nomes: nomes } : {}); }
      function opcao(valor, titulo, texto, perigo) {
        return el("label.hbb-escolha", { class: perigo ? "hbb-escolha--perigo" : "" }, [
          el("input", { type: "radio", name: "hbb-modo", value: valor, checked: valor === modo, onchange: function () { modo = valor; pintar(); } }),
          el("span.hbb-escolha__corpo", {}, [el("strong", { texto: titulo }), el("span.hbb-escolha__texto", { texto: texto })]),
        ]);
      }
      var m = UI.modal({
        titulo: "Excluir a pasta " + aspas(o.nome), classe: "hbb-excluir", fundoFecha: true,
        conteudo: [
          o.mudou ? el("p.hbb-impacto__mudou", { role: "alert", texto: o.mudou }) : null,
          el("fieldset.hbb-escolhas", {}, [
            el("legend.so-leitor", { texto: "O que fazer com o conteúdo" }),
            opcao("manter", "Excluir só a pasta", sobem.charAt(0).toUpperCase() + sobem.slice(1) + (info.pastas + info.itens === 1 ? " vai" : " vão") + " para " + aspas(acima) + ", na mesma ordem."),
            opcao("tudo", "Excluir a pasta e tudo o que há nela", (tudo ? "Exclui também " + tudo + "." : "") + (dentro.favoritos.length ? (tudo ? " " : "") + (dentro.favoritos.length === 1 ? "1 favorito sai" : dentro.favoritos.length + " favoritos saem") + " da sua biblioteca." : ""), true),
          ]),
          lugarDosNomes,
        ],
        botoes: [
          { rotulo: "Cancelar", classe: "r-botao--fantasma" },
          {
            rotulo: "Excluir só a pasta", classe: "r-botao--perigo hbb-confirmar",
            aoClicar: function (fechar) {
              if (modo === "manter" && grupo && !grupo.conferir(function (nomes) { return G.experimentar(pedido(nomes)); })) return;
              saida = { modo: modo, nomes: modo === "manter" && grupo ? grupo.ler() : null };
              fechar();
            },
          },
        ],
        aoFechar: function () { resolver(saida); },
      });
      var botao = m.janela.querySelector(".hbb-confirmar");
      function pintar() {
        botao.textContent = modo === "manter" ? "Excluir só a pasta" : "Conferir o que sai…";
        botao.classList.toggle("r-botao--perigo", modo === "manter");
        var r = modo === "manter" ? G.experimentar(pedido()) : null;
        if (!r || r.erro !== "nomes_em_conflito") { grupo = null; U.trocar(lugarDosNomes, []); return; }
        grupo = camposDeNomes(r.conflitos);
        U.trocar(lugarDosNomes, [el("p", { texto: "Em " + aspas(acima) + " já há " + (r.conflitos.length === 1 ? "uma pasta " + aspas(r.conflitos[0].nome) : "pastas com estes nomes") + ". Dê outro nome " + (r.conflitos.length === 1 ? "à que sobe" : "às que sobem") + ":" })].concat(grupo.campos));
      }
      pintar();
    });
  }
  function diretos(G, id, favoritas) { return (G.montagem().ordem[id] || []).filter(function (k) { return !A().ehPasta(k) && A().ehFavorito(k) === favoritas; }).length; }

  /* =================================================================
     EXCLUIR DE VERDADE
     -----------------------------------------------------------------
     o: { G, chaves, raiz, reler() }
     → Promise<{ ok, previa } | { vazia: true } | null>

     Tudo o que a janela diz (nomes, lugares, quantas, quem usa, que pacotes
     têm cópia) vem da prévia do servidor. Nada do que esta tela tem guardado
     entra: ela pode estar atrasada, e aí a janela diz em quê. A prévia traz
     um selo do que foi mostrado, e confirmar o manda de volta. Se qualquer
     coisa ali mudou, nada é excluído, a janela diz o que foi, e a
     confirmação começa do zero, quantas vezes for preciso.
     ================================================================= */

  function excluirTudo(o) {
    return new Promise(function (resolver) {
      var previa = null, aviso = null, saida = null, ocupada = false, operacao = null;
      var corpo = el("div.hbb-impacto", { "aria-live": "polite" });
      var m = UI.modal({
        titulo: "Excluir da biblioteca", classe: "hbb-excluir", conteudo: corpo, fundoFecha: true,
        botoes: [
          { rotulo: "Cancelar", classe: "r-botao--fantasma" },
          { rotulo: "Excluir", classe: "r-botao--perigo hbb-confirmar", rotuloOcupado: "Excluindo…", aoClicar: function () { return confirmar().then(function () { setTimeout(rotular, 0); }); } },
        ],
        podeFechar: function () { return !ocupada; },
        aoFechar: function () { resolver(saida); },
      });
      var titulo = m.janela.querySelector(".r-modal__topo .t-secao");
      var botao = m.janela.querySelector(".hbb-confirmar");
      var cancelar = m.janela.querySelector(".r-modal__rodape .r-botao--fantasma");
      cancelar.focus();

      function pronta() { return !!previa && !previa.limite && (!corpo.querySelector("[data-prova]") || corpo._prova()); }
      function liberar() { botao.disabled = !pronta(); }
      /* "Excluir 1" para uma só já foi dito no título. Depois de um clique a
         janela devolve ao botão o rótulo de antes: ele é refeito em seguida,
         porque a lista pode ter mudado. */
      function rotular() {
        var p = previa, n = p ? p.criacoes.length : 0;
        if (p) botao.textContent = n > 1 ? "Excluir " + criacoes(n) : n ? "Excluir" : "Excluir " + (p.pastas.length > 1 ? "pastas" : p.pastas.length ? "pasta" : "favoritos");
        liberar();
      }

      async function pedir() {
        var aqui = o.G.alvos(o.chaves);
        botao.disabled = true;
        U.trocar(corpo, [UI.carregando("Conferindo o que vai sair", { forma: "lista", linhas: 3 })]);
        var r = await o.G.previa(o.chaves);
        if (!r.ok) { falhou(r, pedir); return; }
        var frases = Org().oQueMudou(aqui, r.dados, o.raiz);
        receber(r.dados, frases.length ? { texto: "Esta tela estava desatualizada. Em outra tela:", frases: frases } : null);
      }
      function falhou(r, deNovo) {
        U.trocar(corpo, [
          el("p", { texto: "Nada foi excluído. Não deu para conferir o conteúdo agora: " + frase(r) + "." }),
          el("button.r-botao.r-botao--mini", { type: "button", texto: "Tentar de novo", onclick: deNovo }),
        ]);
        liberar();
      }
      function receber(nova, nota) {
        if (nota) o.reler();
        if (!nova.escolhidos.length) { saida = { vazia: true }; m.fechar(); return; }
        previa = nova;
        aviso = nota;
        mostrar();
      }

      /* ---------- o que ela diz ---------- */

      function chaveUnica() { return previa.escolhidos.length === 1 && o.chaves.length - previa.ausentes === 1 ? previa.escolhidos[0].chave : null; }
      function pastaUnica() { var k = chaveUnica(); return k && A().ehPasta(k) ? previa.itens[k].nome : ""; }
      function dizerTitulo() {
        var k = chaveUnica(), p = previa;
        if (!k) return "Excluir " + plural(o.chaves.length - p.ausentes, "item selecionado", "itens selecionados");
        var nome = Org().nomeNaPrevia(p, k);
        return !A().ehPasta(k) ? "Excluir " + nome + "?" : p.pastas.length + p.criacoes.length + p.favoritos.length > 1 ? "Excluir " + nome + " e tudo dentro" : "Excluir a pasta " + nome + "?";
      }
      function linha(n, texto, detalhe, classe) {
        return n ? el("li.hbb-impacto__linha", { class: classe || "" }, [el("strong.hbb-impacto__n", { texto: String(n) }), el("span.hbb-impacto__texto", {}, [el("span", { texto: texto }), detalhe])]) : null;
      }
      /* Todos, atrás de um clique quando são muitos. */
      function dobrar(l, resumo) { return el("details", {}, [el("summary", { texto: resumo }), el("ul.hbb-impacto__nomes", {}, l.map(function (n) { return el("li", { texto: n }); }))]); }
      function nomes(chaves) {
        var l = chaves.map(function (k) { return previa.itens[k].nome; }).filter(Boolean), sem = chaves.length - l.length;
        if (sem) l.push(plural(sem, "indisponível", "indisponíveis"));
        return l.length <= 4 ? el("small", { texto: juntar(l) }) : dobrar(l, juntar(l, 3));
      }
      function onde() {
        var l = previa.escolhidos, lugares = l.map(function (x) { return Org().caminhoNaPrevia(x, o.raiz); });
        var varios = lugares.some(function (x) { return x !== lugares[0]; });
        if (!varios) return el("p.hbb-impacto__onde", { texto: (l.length === 1 ? "Está em " : "Estão em ") + aspas(lugares[0]) + "." });
        var cada = l.map(function (x, i) { return Org().nomeNaPrevia(previa, x.chave) + " está em " + aspas(lugares[i]); });
        return l.length <= 3 ? el("p.hbb-impacto__onde", { texto: cada.join("; ") + "." }) : el("div.hbb-impacto__onde", {}, [dobrar(cada, "De lugares diferentes: ver onde está cada um")]);
      }
      function caixaDoAviso(a) {
        var l = a.frases.slice(0, MUDANCAS), resto = a.frases.length - l.length;
        if (resto) l.push("E mais " + plural(resto, "mudança", "mudanças") + ".");
        return el("div.hbb-impacto__mudou", { role: "alert" }, [el("p", { texto: a.texto }), l.length ? el("ul", {}, l.map(function (t) { return el("li", { texto: t }); })) : null]);
      }

      function mostrar() {
        var p = previa, n = p.criacoes.length, publicas = p.publicas.length, usam = p.usadas.length;
        var usada = p.usadas.map(function (x) { return x.usa.length === 1 ? x.usa[0] : ""; }).filter(function (x, i, l) { return l.indexOf(x) === i; });
        var linhas = [
          linha(p.pastas.length, p.pastas.length === 1 ? "pasta" : "pastas", nomes(p.pastas.map(A().daPasta))),
          linha(n, n === 1 ? "criação sua" : "criações suas", nomes(p.criacoes.map(A().daCriacao))),
          linha(publicas, publicas === 1 ? "delas está pública" : "delas estão públicas", el("small", { texto: "Quem " + (publicas === 1 ? "a" : "as") + " favoritou perde o acesso." }), "hbb-impacto__linha--aviso"),
          linha(p.favoritos.length, p.favoritos.length === 1 ? "favorito sai da sua biblioteca" : "favoritos saem da sua biblioteca", nomes(p.favoritos.map(A().doFavorito))),
        ];
        var copias = p.pacotes.length ? " Têm cópia: " + juntar(p.pacotes.map(function (x) { return aspas(x.nome) + " (" + x.criacoes + ")"; })) + "." : "";
        titulo.textContent = dizerTitulo();
        U.trocar(corpo, [
          aviso ? caixaDoAviso(aviso) : null,
          p.limite ? el("p.hbb-impacto__mudou", { texto: "São " + criacoes(n) + ", e cabem até " + p.limite + " de cada vez. Exclua em partes." }) : null,
          onde(),
          p.ausentes ? el("p.hbb-impacto__nota", { texto: (p.ausentes === 1 ? "Um dos itens marcados já não está" : p.ausentes + " dos itens marcados já não estão") + " na sua biblioteca." }) : null,
          el("ul.hbb-impacto__lista", {}, linhas),
          usam ? el("p.hbb-impacto__nota", { texto: juntar(p.usadas.map(function (x) { return aspas(x.nome); }), 5) + (usam === 1 ? " usa " : " usam ") + (usada.length === 1 && usada[0] ? Org().nomeNaPrevia(p, A().daCriacao(usada[0])) : "o que vai sair") + (usam === 1 ? " e perde essa ligação." : " e perdem essa ligação.") }) : null,
          n ? el("p.hbb-impacto__nota", { texto: "Fichas e pacotes guardam a própria cópia e não mudam." + copias }) : null,
          p.favoritos.length ? el("p.hbb-impacto__nota", { texto: "Os favoritos continuam com quem os criou." }) : null,
          prova(p),
        ]);
        rotular();
      }
      /* Uma criação só: o botão basta. Mais que isso, um passo a mais; muitas,
         digitar o nome da pasta (ou quantas são). Refeito a cada prévia: o que
         a pessoa marcou ou digitou era para a anterior. */
      function prova(p) {
        var n = p.criacoes.length;
        corpo._prova = null;
        if (p.limite || (n < 2 && !(n && p.pastas.length))) return null;
        if (n >= MUITAS) {
          var palavra = pastaUnica() || String(n);
          var c = UI.campo({ rotulo: "Digite " + aspas(palavra) + " para confirmar", limite: 80, autocomplete: "off", aoMudar: liberar, aoDigitar: true });
          c.setAttribute("data-prova", "1");
          corpo._prova = function () { return A().nomeNormal(c.entrada.value) === A().nomeNormal(palavra); };
          return c;
        }
        var caixa = el("input", { type: "checkbox", onchange: liberar });
        corpo._prova = function () { return caixa.checked; };
        return el("label.r-marca", { "data-prova": "1" }, [caixa, el("span", { texto: "Entendi: não dá para desfazer." })]);
      }

      /* ---------- confirmar ---------- */

      async function confirmar() {
        if (!pronta()) return;
        ocupada = true;
        cancelar.disabled = true;
        var r = await o.G.excluir(o.chaves, previa, operacao);
        ocupada = false;
        cancelar.disabled = false;
        if (r.ok) { saida = { ok: true, previa: previa }; m.fechar(); return; }
        if (r.erro === "previa_mudou" && r.dados && r.dados.previa) {
          operacao = null;
          var frases = Org().oQueMudou(previa, r.dados.previa, o.raiz);
          receber(r.dados.previa, { texto: frases.length ? "Nada foi excluído. Enquanto você conferia, em outra tela:" : "Nada foi excluído: o que sairia mudou em outra tela enquanto você conferia.", frases: frases });
          m.corpo.scrollTop = 0;
          cancelar.focus();
          return;
        }
        operacao = r.incerta ? r.operacao : null;
        var nota = el("p.hbb-impacto__mudou", { role: "alert", texto: r.incerta ? "Não deu para confirmar se a exclusão aconteceu: " + frase(r) + ". “Excluir” confere e, se faltar, termina a mesma exclusão, sem repetir nada." : "Nada foi excluído: " + frase(r) + "." });
        U.$$(".hbb-impacto__mudou", corpo).forEach(function (x) { x.remove(); });
        corpo.insertBefore(nota, corpo.firstChild);
        m.corpo.scrollTop = 0;
      }
      pedir();
    });
  }

  /* =================================================================
     OS FILTROS, NO CELULAR
     -----------------------------------------------------------------
     o: { campos: [{ rotulo, valor, opcoes, aoMudar }], limpar() }
     Cada escolha já vale: o que está atrás da janela é o resultado.
     ================================================================= */

  function filtros(o) {
    var m = UI.modal({
      titulo: "Filtros", classe: "hbb-filtragem", fundoFecha: true,
      conteudo: o.campos.map(function (x) { return UI.campo({ rotulo: x.rotulo, tipo: "selecao", valor: x.valor, opcoes: x.opcoes, aoMudar: x.aoMudar }); }),
      botoes: [
        { rotulo: "Limpar filtros", classe: "r-botao--fantasma", aoClicar: function (fechar) { o.limpar(); fechar(); } },
        { rotulo: "Pronto", classe: "r-botao--principal" },
      ],
    });
    return m;
  }

  global.RAMADialogosHomebrew = {
    escolherDestino: escolherDestino, nomear: nomear, resolverNomes: resolverNomes, excluirPasta: excluirPasta, excluirTudo: excluirTudo, filtros: filtros,
    /* A organização mudou com uma janela aberta. */
    atualizar: function () { if (emCena) emCena.atualizar(); },
    motivoDoArraste: motivoDoArraste, frase: frase, contar: contar, juntar: juntar, aspas: aspas, criacoes: criacoes,
  };
})(window);
