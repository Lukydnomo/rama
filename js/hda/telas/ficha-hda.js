/* =====================================================================
   R.A.M.A. — Hora de Aventura · a ficha do herói
   ---------------------------------------------------------------------
   Uma ficha digital desenhada para o jogo, com a Terra de Ooo de noite
   e de dia (css/hda-ficha.css) e a organização de uma aplicação: o topo
   reúne quem é a personagem e os recursos que se consultam na sessão; as
   abas levam direto ao conteúdo de cada parte. A folha impressa, com as páginas
   físicas, é só da exportação (js/exportar/modelo-hda.js).

     RAMASecaoHda             o topo (retrato, identidade, saúde, pontos
                              de Herói, experiência, estados, a mesa e as
                              decisões que esperam) + a aba "Aventura"
                              (atributos e o painel de ação)
     RAMASecaoHdaProezas      a coleção de proezas, por atributo e uso
     RAMASecaoHdaEquipamento  o que se carrega e a magia
     RAMASecaoHdaPersonagem   identidade narrativa, defeito e diário
     RAMASecaoHdaEvolucao     experiência: saldo, melhorias, histórico

   Toda ação de jogo vira UMA operação da mesa (RAMAHdAJogo.operar): na
   campanha, o servidor rola e aplica; sem campanha, a mesa local da
   ficha, com o mesmo motor. A definição (proezas, equipamento, magia,
   compras de XP, textos) é editada aqui e salva com a ficha. Nada
   calculado é gravado: atributos efetivos, saúde, reserva e saldo vêm
   do motor. Janelas que confirmam uma mudança leem a ficha NA HORA de
   confirmar (nunca a cópia da abertura): a ficha pode ter mudado no
   meio pela mesa ou por outra escolha.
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
  function HH() { return global.RAMAHdAHomebrew; }
  function J() { return global.RAMAHdAJogo; }
  function RL() { return global.RAMAHdARolagem; }
  function PN() { return global.RAMAHdAPainel; }
  function UI() { return global.RAMAUI; }
  /* A biblioteca Homebrew da conta: consultada quando um seletor abre;
     `aoChegar` redesenha o seletor quando ela chega. */
  function comBiblioteca(aoChegar) {
    var H = HH();
    if (!H) return;
    if (H.pronta()) return;
    H.carregarBiblioteca().then(function () { aoChegar(); });
  }
  function rotuloHomebrew(d) { return d && d.homebrew ? el("span.r-etiqueta", { texto: "Homebrew" }) : null; }

  /* O que é só da tela, por personagem: a gaveta aberta no topo, o
     filtro das proezas, o texto que a pessoa está escrevendo. */
  var telas = {};
  function telaDe(ctx) {
    var id = String(ctx.personagemId || "ficha");
    if (!telas[id]) telas[id] = { gaveta: "", niveis: 1, comXP: false, filtro: "todas", escrevendo: {} };
    return telas[id];
  }
  var ui = { busca: "" };

  /* O contexto da mesa para os painéis de teste. */
  function mesaDe(ctx) {
    return {
      estado: function () { return J().estado(ctx); },
      bloco: function (pid) { return J().blocoDe(ctx, pid); },
      /* O que a mesa mostra de quem não é desta pessoa (saúde, estados). */
      resumo: function (pid) {
        var p = MS().participante(J().estado(ctx), pid);
        if (!p || p.resumo) return p ? p.resumo : null;
        var z = ((J().dados() || {}).personagens || []).filter(function (k) { return String(k.id) === String(p.fichaId); })[0];
        return z && z.resumo ? z.resumo : null;
      },
      pode: function (pid) { var p = J().papel(ctx); return p.mestre || p.controla.indexOf(pid) >= 0; },
      mestre: J().ehMestre(ctx),
      /* Para o mestre da campanha: esta personagem é de quem joga. */
      deJogador: function (pid) { if (J().modo(ctx) !== "campanha" || !J().ehMestre(ctx)) return false; var p = MS().participante(J().estado(ctx), pid); return !!(p && p.jogador); },
      operar: function (op, o) { return J().operar(ctx, op, o); },
      redesenhar: function () { ctx.atualizar(["bloco", "conteudo"]); },
      /* As fichas que a mesa conhece (para a prévia e o orçamento): a
         desta página é a cópia viva. */
      contexto: function () {
        var agora = new Date().toISOString();
        if (J().modo(ctx) !== "campanha") return { fichas: { eu: ctx.ficha.hda }, agora: agora };
        var f = Object.assign({}, (J().dados() || {}).fichas || {});
        f[String(ctx.personagemId)] = ctx.ficha.hda;
        return { fichas: f, agora: agora };
      },
    };
  }
  /* O que o painel de ação precisa da ficha. */
  function api(ctx) {
    return {
      x: mesaDe(ctx),
      quem: function () { return J().quem(ctx); },
      podeJogar: function () { return podeJogar(ctx); },
      proeza: function (p) { consultarProeza(ctx, p); },
      redesenhar: function () { ctx.atualizar(["bloco", "conteudo"]); },
    };
  }
  function podeJogar(ctx) {
    var m = J().modo(ctx);
    if (m === "campanha") { var p = J().papel(ctx); return p.mestre || p.controla.indexOf(J().quem(ctx)) >= 0; }
    return m !== "carregando" && m !== "falhou" && ctx.podeEditar();
  }
  /* Mexer direto em estados, saúde e tempo: o mestre (na campanha) ou
     a própria pessoa na mesa local. */
  function podeMexerDireto(ctx) {
    var m = J().modo(ctx);
    if (m === "campanha") return J().ehMestre(ctx);
    return m !== "carregando" && m !== "falhou" && ctx.podeEditar();
  }
  function op(ctx, o, opcoes) { return J().operar(ctx, o, opcoes); }
  /* A raiz de cada parte da ficha, com a apresentação (temática ou R.A.M.A.). */
  function secao(classe, filhos, attrs) {
    return el("div.hda-secao." + classe, Object.assign({ class: T().classeTema() }, attrs || {}), filhos);
  }
  function tituloDeSecao(texto, extra) {
    return el("header.hda-titulo-secao", {}, [el("h3.hda-titulo-secao__texto", { texto: texto })].concat(extra || []));
  }

  /* ===============================================================
     O TOPO DA FICHA
     =============================================================== */
  function blocoSuperior(ctx) {
    var b = ctx.ficha.hda;
    if (!b || !M()) return el("p", { texto: "O motor de Hora de Aventura não está carregado nesta página." });
    var modo = J().modo(ctx);
    if (modo === "carregando") return el("div.hda-topo-ficha", { class: T().classeTema() }, [UI().carregando("Abrindo a Mesa de Ooo da campanha", { forma: "painel", secoes: 2 })]);
    var d = R().derivados(b);
    return el("div.hda-topo-ficha", { class: T().classeTema(), dataset: { modo: modo, apresentacao: T().apresentacao() } }, [
      heroi(ctx, b, d, modo),
      !b.criacao.concluida ? avisoDeCriacao(ctx, b) : null,
      avisosDaMesa(ctx, modo),
      b.criacao.concluida ? PN().fitaDeDecisoes(ctx, api(ctx)) : null,
    ]);
  }

  /* Quem é, à esquerda (o retrato na nuvem da folha, o nome, o que ela é);
     como está, à direita (os recursos e os estados, que são também os
     controles deles); e, embaixo, onde a mesa está e o caminho para agir. */
  function heroi(ctx, b, d, modo) {
    var tipo = M().TIPOS[b.tipo];
    var tl = telaDe(ctx);
    var concluida = b.criacao.concluida;
    var nome = ctx.ficha.nome || "Sem nome";
    setTimeout(vigiarNome, 0);
    return el("section.hda-heroi", { dataset: { tipo: b.tipo }, "aria-label": "Personagem" }, [
      retrato(ctx),
      el("div.hda-heroi__id", {}, [
        /* O título da página (o h1) está na barra do alto; aqui ele é
           desenhado, uma vez só para quem ouve. */
        el("p.hda-heroi__nome", { "aria-hidden": "true", dataset: nome.length > 22 ? { comprido: "" } : {}, texto: nome }),
        el("p.hda-heroi__tipo", { texto: linhaDoTipo(b, d, tipo) }),
        conceito(ctx, b, tl),
        b.defeito && tipo.defeito ? el("button.hda-heroi__defeito", { type: "button", title: "Gatilho, consequência e como enfrentar", dataset: { foco: "marca:defeito" }, onclick: function () { consultarDefeito(ctx); } }, [
          el("span.hda-heroi__defeito-rotulo", { texto: "Defeito" }), " ", el("span.hda-heroi__defeito-texto", { texto: defeitoCurto(b.defeito) }),
        ]) : null,
      ]),
      concluida ? el("div.hda-heroi__estado", {}, [
        el("div.hda-recursos", { role: "group", "aria-label": "Recursos" }, recursos(ctx, b, d, tipo, tl)),
        estadosDoTopo(ctx, b, d, tl),
      ]) : null,
      concluida && tl.gaveta ? gaveta(ctx, b, d, tipo, tl) : null,
      linhaDaMesa(ctx, modo, concluida),
    ]);
  }

  /* Os estados ativos, cada um com a cena da carta dele (p. 128): tocar
     abre o que fazem. O botão da frente diz quantos cabem. */
  function estadosDoTopo(ctx, b, d, tl) {
    var lista = b.estado.estados;
    function abre() { tl.gaveta = tl.gaveta === "estados" ? "" : "estados"; ctx.atualizar(["bloco"]); }
    return el("div.hda-estados-topo" + (lista.length ? "" : ".hda-estados-topo--nenhum"), {}, [
      el("button.hda-estados-topo__conta", { type: "button", "aria-expanded": String(tl.gaveta === "estados"), "aria-controls": "hda-gaveta", dataset: { foco: "rec:estados" },
        "aria-label": "Estados: " + (lista.length ? lista.map(function (e) { return T().nomeEstado(e.chave); }).join(", ") : "nenhum") + " (" + lista.length + " de " + d.capacidadeDeEstados + ")", onclick: abre }, [
        el("span", { "aria-hidden": "true", texto: "Estados" }), el("span.hda-estados-topo__numero", { "aria-hidden": "true", texto: lista.length + "/" + d.capacidadeDeEstados }),
      ]),
      lista.length ? null : el("span.hda-estados-topo__vazio", { "aria-hidden": "true", texto: "nenhum agora" }),
    ].concat(lista.map(function (z) {
      return el("button.hda-carta" + (z.suspenso ? ".hda-carta--suspensa" : ""), { type: "button", dataset: { estado: z.chave, foco: "marca:estado:" + z.id }, title: (M().defEstado(z.chave) || {}).resumo || "",
        "aria-label": "Estado: " + T().nomeEstado(z.chave) + (z.suspenso ? " (ignorado neste turno)" : "") + ". Ver detalhes", onclick: function () { tl.gaveta = "estados"; ctx.atualizar(["bloco"]); } }, [
        T().cena(z.chave), el("span.hda-carta__nome", { texto: T().nomeEstado(z.chave) }),
      ]);
    })));
  }

  /* "Herói · Médio · Mago do Ar · Forma de Lobo": o que a personagem é. */
  function linhaDoTipo(b, d, tipo) {
    var escola = d.magia.mago ? ((K().ESCOLA_POR_CHAVE || {})[b.magia.escola] || {}).nome : "";
    return [tipo.rotulo, M().TAMANHOS[d.tamanho].rotulo + (d.tamanho !== d.tamanhoOriginal ? " (agora)" : "")]
      .concat(d.magia.mago ? ["Mago" + (escola ? ", escola " + escola : ", sem escola") + (d.magia.focoDisponivel ? "" : " (sem foco)")] : [], d.formas.map(function (f) { return f.nome; })).join(" · ");
  }

  /* O conceito: comprido, mostra o começo no celular e abre ao toque (o
     texto inteiro também está em Personagem e diário). */
  function conceito(ctx, b, tl) {
    if (!b.conceito) return null;
    if (b.conceito.length <= 60) return el("p.hda-heroi__conceito", { texto: b.conceito });
    return el("button.hda-heroi__conceito.hda-heroi__conceito--longo", { type: "button", "aria-expanded": String(!!tl.conceito), dataset: { foco: "conceito" }, title: b.conceito,
      onclick: function () { tl.conceito = !tl.conceito; ctx.atualizar(["bloco"]); } }, [
      el("span.hda-heroi__conceito-texto", { texto: b.conceito }),
      el("span.hda-heroi__conceito-mais", { "aria-hidden": "true", texto: tl.conceito ? "menos" : "mais" }),
    ]);
  }

  /* O retrato: o mecanismo de sempre (js/retratos.js) — o retrato em uso,
     com o recorte do editor de imagem e a posição Normal/Machucado pelo
     estado da ficha. Tocar mostra a imagem grande. Sem retrato, as
     iniciais; em edição, o botão que abre os retratos. */
  function retrato(ctx, o) {
    var RT = global.RAMARetratos, IF = global.RAMAImagensFicha;
    var nome = ctx.ficha.nome || "personagem";
    var temFoto = !!(ctx.foto || (RT && RT.emUso && RT.emUso(ctx.ficha).ref));
    var moldura = temFoto && IF && IF.ampliar && !(o && o.parado) ? el("button.hda-retrato", { type: "button", "aria-label": "Ver o retrato de " + nome + " grande", dataset: { foco: "retrato" }, onclick: function () {
      var img = moldura.querySelector("img");
      if (img) IF.ampliar([{ src: img.src, legenda: nome }], 0);
    } }) : el("div.hda-retrato");
    var foto = el("span.hda-retrato__foto", { dataset: { retratoFicha: "1" } });
    var vazio = function () { var t = T().iniciais(ctx.ficha.nome); return el("span.hda-retrato__iniciais", { "aria-hidden": "true", dataset: { letras: String(t.length) }, texto: t }); };
    if (RT && IF) RT.preencher(ctx, foto, { vazio: vazio, alt: "Retrato de " + nome });
    else foto.appendChild(ctx.foto ? el("img", { src: ctx.foto, alt: "Retrato de " + nome }) : vazio());
    moldura.appendChild(foto);
    /* A nuvem da folha: a foto é recortada pelo miolo dela (css) e o
       contorno do livro vem por cima. */
    var contorno = T().figura("ficha/nuvem.svg", "hda-retrato__nuvem");
    if (contorno) moldura.appendChild(contorno);
    if (o && o.so) return moldura;
    var edicao = ctx.emEdicao && ctx.emEdicao() && ctx.podeEditar();
    return el("div.hda-heroi__retrato", {}, [
      moldura,
      T().figura("ficha/jake.svg", "hda-heroi__jake"),
      edicao && RT ? el("button.r-botao.r-botao--mini.hda-heroi__retratos", { type: "button", texto: temFoto ? "Retratos" : "Pôr retrato", dataset: { foco: "retratos" }, onclick: function () { RT.abrir(ctx); } }) : null,
    ]);
  }

  /* O objeto muda de grupo e leva o foco junto: quem está no teclado
     precisa ver onde ele foi parar (o mouse e o toque não rolam). */
  function seguirTeclado() {
    setTimeout(function () {
      var a = document.activeElement, r = a && a !== document.body && a.getBoundingClientRect ? a.getBoundingClientRect() : null, tecla = false;
      try { tecla = !!r && a.matches(":focus-visible"); } catch (e) { /* navegador antigo */ }
      if (tecla && (r.bottom > (global.innerHeight || 800) || r.top < 120)) a.scrollIntoView({ block: "center" });
    }, 0);
  }

  /* O nome grande saiu da tela? A barra do alto passa a dizê-lo
     (data-rolou, lido por css/hda-ficha.css). Um ouvinte só, da página. */
  var vigiando = false;
  function vigiarNome() {
    var raiz = document.querySelector ? document.querySelector('.ficha[data-sistema="hda"]') : null;
    var barra = raiz && raiz.querySelector(".ficha-topo");
    if (raiz && barra && raiz.toggleAttribute && raiz.style.setProperty) {
      var nome = raiz.querySelector(".hda-heroi__nome"), abas = raiz.querySelector(".ficha-abas"), ferramentas = raiz.querySelector(".ficha-topo__ferramentas");
      var presa = getComputedStyle(barra).position === "sticky", abasPresas = !!abas && getComputedStyle(abas).position === "sticky" && parseFloat(getComputedStyle(abas).top) > -200;
      /* Celular: a primeira linha da barra (voltar, o que é a ficha) sai
         com a rolagem; a segunda (salvamento, modo, menu) fica. Só há
         segunda linha quando as ferramentas começam abaixo do nome —
         uma barra alta (escala 150%) também as desce, centradas. */
      var identidade = raiz.querySelector(".ficha-topo__identidade");
      var duasLinhas = !!ferramentas && !!identidade && ferramentas.offsetTop > identidade.offsetTop + identidade.offsetHeight / 2 + ferramentas.offsetHeight / 4;
      var recolhe = presa && duasLinhas ? ferramentas.offsetTop - 6 : 0;
      var alta = presa ? Math.max(0, barra.offsetHeight - recolhe - 1) : 0;
      raiz.style.setProperty("--hf-recolhe", recolhe + "px");
      raiz.style.setProperty("--hf-barra", alta + "px");
      raiz.toggleAttribute("data-rolou", !!nome && nome.getBoundingClientRect().bottom < alta);
      /* As abas só empurram o aviso quando já estão coladas na barra. */
      var coladas = abasPresas && abas.getBoundingClientRect().top <= alta + 2 ? abas.offsetHeight : 0;
      raiz.style.setProperty("--hf-abas", coladas + "px");
      var chamado = chamadoDaFita(raiz, barra, alta + coladas);
      /* Quem rola até o painel faz o chamado aparecer: no celular ele ocupa
         uma linha, e o painel já para abaixo dela. */
      var fila = chamado ? (getComputedStyle(chamado).position !== "static" ? chamado.offsetHeight : 0) : raiz.querySelector(".hda-fita") && global.matchMedia && global.matchMedia("(max-width: 640px)").matches ? 44 : 0;
      raiz.style.setProperty("--hf-topo", (alta + (abasPresas ? abas.offsetHeight : 0) + fila) + "px");
    }
    if (vigiando || !global.addEventListener || !global.requestAnimationFrame) return;
    vigiando = true;
    var pedido = 0;
    function depois() { if (!pedido) pedido = global.requestAnimationFrame(function () { pedido = 0; vigiarNome(); }); }
    global.addEventListener("scroll", depois, { passive: true });
    global.addEventListener("resize", depois, { passive: true });
  }

  /* As decisões ficam no topo da ficha. Quem já rolou para baixo (toda
     aba nova começa na própria seção) tem o chamado NA BARRA, nunca por
     cima do que está lendo ou do botão de rolar: um toque abre a decisão
     única, ou leva à lista. */
  function chamadoDaFita(raiz, barra, base) {
    var fita = raiz.querySelector(".hda-fita"), faixa = barra.querySelector(".ficha-topo__faixa"), chamado = barra.querySelector(".hda-chamado");
    var longe = !!fita && fita.getBoundingClientRect().bottom < base + 8;
    if (!longe || !faixa) { if (chamado) chamado.remove(); return null; }
    if (!chamado) {
      chamado = el("button.hda-chamado", { type: "button", onclick: function () {
        var f = document.querySelector(".hda-fita");
        if (!f) return;
        var bts = f.querySelectorAll("button[aria-expanded]");
        /* O foco passa ao botão da faixa: este aqui some assim que ela aparece. */
        if (bts[0]) bts[0].focus({ preventScroll: true });
        if (bts.length === 1 && bts[0].getAttribute("aria-expanded") === "false") bts[0].click();
        else f.scrollIntoView({ block: "center" });
      } }, [el("span")]);
      faixa.insertBefore(chamado, faixa.querySelector(".ficha-topo__ferramentas"));
    }
    var texto = (fita.querySelector(".hda-fita__titulo span") || {}).textContent || "", rotulo = chamado.querySelector("span");
    if (rotulo.textContent !== texto) rotulo.textContent = texto;
    return chamado;
  }

  /* Os recursos são os próprios controles: os corações abrem dano e
     recuperação; o escudo, os usos do ponto de Herói; a medalha leva à
     Experiência. São os desenhos da folha, com o número AO LADO, na
     letra da interface: 10.000 cabe do mesmo jeito que 5. */
  function recursos(ctx, b, d, tipo, tl) {
    function abre(chave) { return function () { tl.gaveta = tl.gaveta === chave ? "" : chave; ctx.atualizar(["bloco"]); }; }
    function corpo(desenho, valor, longo, curto) {
      return [
        desenho,
        el("span.hda-recurso-jogo__valor", { "aria-hidden": "true" }, [].concat(valor)),
        el("span.hda-recurso-jogo__rotulo", { "aria-hidden": "true" }, longo === curto ? [longo] : [el("span.hda-recurso-jogo__longo", { texto: longo }), el("span.hda-recurso-jogo__curto", { texto: curto })]),
      ];
    }
    var cap = d.saude.capacidade, cor = [], sai = d.foraDeCombate;
    for (var i = 0; i < (cap <= 8 ? cap : 1); i++) cor.push(T().coracao(cap <= 8 ? i < d.saude.livres : d.saude.livres > 0));
    var out = [
      el("button.hda-recurso-jogo.hda-recurso-jogo--saude" + (sai || (cap > 1 && d.saude.livres <= 1) ? ".hda-recurso-jogo--critico" : ""), { type: "button", "aria-expanded": String(tl.gaveta === "saude"), "aria-controls": "hda-gaveta", dataset: { foco: "rec:saude" },
        "aria-label": "Saúde: " + d.saude.livres + " de " + cap + (sai ? ", fora de combate" : "") + ". Dano e recuperação", onclick: abre("saude") },
        corpo(el("span.hda-coracoes__fila", { "aria-hidden": "true" }, cor), [String(d.saude.livres), el("small", { texto: "/" + cap })], sai ? "Fora de combate" : "Saúde", sai ? "Fora" : "Saúde")),
    ];
    if (tipo.ph) out.push(el("button.hda-recurso-jogo.hda-recurso-jogo--ph", { type: "button", "aria-expanded": String(tl.gaveta === "ph"), "aria-controls": "hda-gaveta", dataset: { foco: "rec:ph" },
      "aria-label": b.estado.ph + (b.estado.ph === 1 ? " ponto" : " pontos") + " de Herói. Usos", onclick: abre("ph") }, corpo(T().figura("ficha/escudo.svg", "hda-recurso-jogo__arte"), T().numero(b.estado.ph), "Pontos de Herói", "Herói")));
    if (tipo.jogador || d.xp.recebido || d.xp.gasto) out.push(el("button.hda-recurso-jogo.hda-recurso-jogo--xp", { type: "button", dataset: { foco: "rec:xp" },
      "aria-label": d.xp.saldo + " pontos de experiência disponíveis. Abrir Experiência", title: "Recebido " + d.xp.recebido + " · gasto " + d.xp.gasto, onclick: function () { ctx.irParaAba("evolucao"); } }, corpo(T().figura("ficha/medalha.svg", "hda-recurso-jogo__arte"), T().numero(d.xp.saldo), "Experiência", "XP")));
    return out;
  }

  function gaveta(ctx, b, d, tipo, tl) {
    var g = tl.gaveta;
    var corpo = g === "saude" ? gavetaSaude(ctx, b, d, tipo, tl) : g === "ph" && tipo.ph ? gavetaPH(ctx, b, d, tl) : g === "estados" ? gavetaEstados(ctx, b, d) : null;
    if (!corpo) return null;
    return el("div.hda-gaveta.hda-gaveta--" + g, { id: "hda-gaveta", role: "region", "aria-label": { saude: "Saúde", ph: "Pontos de Herói", estados: "Estados" }[g] }, [
      el("button.hda-gaveta__fechar", { type: "button", "aria-label": "Fechar", texto: "×", onclick: function () { tl.gaveta = ""; ctx.atualizar(["bloco"]); } }),
      corpo,
    ]);
  }
  function gavetaSaude(ctx, b, d, tipo, tl) {
    var mexe = podeMexerDireto(ctx);
    var quem = J().quem(ctx);
    return el("div.hda-gaveta__corpo", {}, [
      el("p.hda-gaveta__titulo", { texto: "Saúde: " + d.saude.livres + " de " + d.saude.capacidade + " níveis livres" + (d.saude.excedente ? " (+" + d.saude.excedente + " além)" : "") + (d.foraDeCombate ? " · fora de combate" : "") }),
      (d.saude.partes || []).length ? el("p.hda-dica", { texto: "De onde vem: " + d.saude.partes.map(function (p) { return p.texto + " " + T().sinal(p.valor); }).join(" · ") }) : null,
      mexe ? el("div.hda-gaveta__acoes", {}, [
        RL().passo("Níveis", tl.niveis, 1, 9, function (v) { tl.niveis = v; ctx.atualizar(["bloco"]); }, { foco: "gav:niveis" }),
        T().botao("Aplicar dano", function () { op(ctx, { tipo: "aplicarDano", participante: quem, niveis: tl.niveis }); }, { dataset: { foco: "gav:dano" } }),
        T().botao("Recuperar", function () { op(ctx, { tipo: "curar", participante: quem, niveis: tl.niveis }); }, { dataset: { foco: "gav:curar" } }),
      ]) : el("p.hda-dica", { texto: J().modo(ctx) === "campanha" ? "Na campanha, dano e cura chegam pela Mesa de Ooo (o mestre aplica)." : "Só leitura." }),
      tipo.ph && podeJogar(ctx) ? T().botao("Recuperar até 2 níveis com 1 ponto de Herói", function () { gastarPH(ctx, "curar", {}); }, { motivo: b.estado.ph < 1 && !tl.comXP ? "Sem pontos de Herói." : "" }) : null,
      el("p.hda-dica", { texto: "No fim da cena a saúde volta (p. 75)." }),
    ]);
  }
  function gavetaPH(ctx, b, d, tl) {
    var pode = podeJogar(ctx);
    var saldo = R().saldoXP(b).saldo;
    var semPonto = b.estado.ph < 1;
    if (semPonto && saldo >= 2) tl.comXP = true;
    var faltam = semPonto && !tl.comXP ? "Sem pontos de Herói." : "";
    var ativaveis = R().proezasAtivas(b).filter(function (p) { var dp = R().defProeza(b, p.chave); return dp && (dp.efeitos || []).some(function (e) { return e.tipo === "ativacao" || e.tipo === "forma"; }); });
    var usos = pode ? [
      T().botao("Recuperar até 2 níveis de saúde", function () { gastarPH(ctx, "curar", {}); }, { motivo: faltam, dataset: { foco: "gav:ph:curar" } }),
    ].concat(b.estado.estados.map(function (e) {
      return T().botao("Ignorar " + T().nomeEstado(e.chave) + " por 1 turno", function () { gastarPH(ctx, "ignorarEstado", { estadoId: e.id }); }, { motivo: faltam, dataset: { foco: "gav:ph:ignorar:" + e.id } });
    }), ativaveis.map(function (p) {
      var dp = R().defProeza(b, p.chave);
      return T().botao("Ativar " + dp.nome, function () { gastarPH(ctx, "proeza", { proeza: p.chave }); }, { motivo: faltam, dica: dp.resumo, dataset: { foco: "gav:ph:proeza:" + p.chave } });
    })) : [];
    return el("div.hda-gaveta__corpo", {}, [
      el("p.hda-gaveta__titulo", { texto: b.estado.ph + (b.estado.ph === 1 ? " ponto de Herói" : " pontos de Herói") + " · cada uso, uma vez por turno (p. 80–81)" }),
      usos.length ? el("div.hda-gaveta__acoes", {}, usos) : null,
      pode ? el("p.hda-dica", { texto: "+2 dados e repetir dados se escolhem no próprio teste, antes ou depois de rolar." }) : el("p.hda-dica", { texto: "Só leitura." }),
      pode && saldo >= 2 ? RL().chip("", tl.comXP, function () { if (semPonto) return; tl.comXP = !tl.comXP; ctx.atualizar(["bloco"]); }, { foco: "gav:ph:xp", classe: "hda-chip--largo",
        filhos: [el("span.hda-chip__marca", { "aria-hidden": "true", texto: tl.comXP ? "✓" : "+" }), el("span", { texto: "Pagar com 2 XP: um ponto na hora, que não fica guardado (p. 93) · saldo " + saldo + " XP" })] }) : null,
      podeMexerDireto(ctx) ? T().botao("+1 ponto de Herói (o mestre dá, p. 81)", function () { op(ctx, { tipo: "ganharPH", participante: J().quem(ctx), motivo: "mestre" }); }, { classe: "r-botao--fantasma" }) : null,
    ]);
  }
  function gavetaEstados(ctx, b, d) {
    var mexe = podeMexerDireto(ctx);
    var lista = b.estado.estados;
    return el("div.hda-gaveta__corpo", {}, [
      el("p.hda-gaveta__titulo", { texto: d.capacidadeDeEstados ? "Estados: " + lista.length + " de " + d.capacidadeDeEstados : M().TIPOS[b.tipo].rotulo + " não guarda estados: qualquer estado tira de combate." }),
      lista.length ? el("ul.hda-estados-detalhe", {}, lista.map(function (e) {
        var def = M().defEstado(e.chave);
        return el("li.hda-estado-detalhe" + (e.suspenso ? ".hda-estado-detalhe--suspenso" : ""), { dataset: { estado: e.chave } }, [
          T().cena(e.chave),
          el("p.hda-estado-detalhe__nome", {}, [el("strong", { texto: (def.nome || e.chave) + (e.parametro ? " (" + e.parametro + ")" : "") }), el("span", { texto: " · " + M().rotuloDaDuracao(e.duracao) + (e.suspenso ? " · ignorado neste turno" : "") + (e.intensidade ? " · +" + e.intensidade : "") }), def.pagina ? T().fonte(def.pagina) : null]),
          def.resumo ? el("p.hda-dica", { texto: def.resumo }) : null,
          mexe ? T().botao("Tirar", function () { op(ctx, { tipo: "removerEstado", participante: J().quem(ctx), estadoId: e.id }); }, { classe: "r-botao--fantasma", rotulo: "Tirar " + (def.nome || e.chave) }) : null,
        ]);
      })) : el("p.hda-dica", { texto: "Nenhum estado agora." }),
      b.estado.marcadores.length ? el("p.hda-dica", { texto: b.estado.marcadores.map(function (m) { return m.chave === "esquiva" ? "Esquivando: atacar tem dificuldade " + m.dificuldade : m.chave; }).join(" · ") }) : null,
      mexe ? T().botao("+ Aplicar um estado", function () { aplicarEstado(ctx, J().quem(ctx)); }) : null,
    ]);
  }
  function gastarPH(ctx, finalidade, o) {
    var b = ctx.ficha.hda;
    var tl = telaDe(ctx);
    var d = o.proeza ? R().defProeza(b, o.proeza) : null;
    var forma = d && (d.efeitos || []).some(function (e) { return e.tipo === "forma"; }) ? o.proeza : "";
    return op(ctx, { tipo: "gastarPH", participante: J().quem(ctx), finalidade: finalidade, detalhe: o.proeza || "", estadoId: o.estadoId || "", niveis: 2, forma: forma, comprarComXP: !!tl.comXP || b.estado.ph < 1 });
  }

  /* A linha da mesa: campanha, cena, turno — e o fim do turno, quando
     é a vez desta personagem. */
  function linhaDaMesa(ctx, modo, concluida) {
    var e = J().estado(ctx);
    /* O nome da campanha já está no topo da página. */
    var onde = modo === "campanha" ? "Mesa de Ooo"
      : modo === "falhou" ? (foraDaCampanha() ? "Ficha para consulta (campanha de que você não participa)" : "Mesa de Ooo: não abriu")
        : modo === "outra" ? "Mesa local (a campanha desta ficha não é de Hora de Aventura)" : "Mesa local";
    var vezMinha = false, combate = !!(e && e.tempo.emCombate), texto = [];
    if (combate) {
      var vez = MS().participante(e, e.tempo.vez);
      vezMinha = e.tempo.vez === J().quem(ctx);
      texto = [el("strong", { texto: vezMinha ? "É a sua vez!" : "Vez de " + (vez ? vez.nome : "?") }), el("span", { texto: "Rodada " + e.tempo.rodada })];
    } else {
      /* Aventura e sessão ficam para as telas largas; a cena, sempre. */
      texto = [el("span", { texto: onde })].concat(e ? [el("span.hda-heroi__mesa-longe", { texto: "Aventura " + e.tempo.aventura + ", sessão " + e.tempo.sessao }), el("span", { texto: "Cena " + e.tempo.cena })] : []);
    }
    var orc = e && e.tempo.emCombate && MS().economiaAtiva(e) && (vezMinha || J().ehMestre(ctx)) ? RL().orcamentoTexto(mesaDe(ctx), e.tempo.vez) : "";
    var joga = concluida && podeJogar(ctx);
    return el("div.hda-heroi__mesa" + (combate ? ".hda-heroi__mesa--combate" : "") + (vezMinha ? ".hda-heroi__mesa--minha-vez" : ""), {}, [
      el("p.hda-heroi__mesa-texto", { role: "status" }, texto),
      orc ? el("p.hda-heroi__mesa-orcamento", { texto: orc }) : null,
      el("div.hda-heroi__agir", {}, [
        vezMinha && joga ? T().botao("Fim do meu turno", function () { op(ctx, { tipo: "fimDoMeuTurno", vez: J().quem(ctx) }); }, { dataset: { foco: "mesa:fim-do-turno" } }) : null,
        /* O caminho para agir, de qualquer aba e para quem ainda não sabe
           que os atributos são botões. Some onde o painel já está à vista
           (a aba Aventura em tela larga: css). */
        joga ? T().botao("Fazer um teste", function () { irAoPainel(ctx); }, { classe: "r-botao--principal hda-heroi__teste", dataset: { foco: "topo:teste" } }) : null,
      ]),
    ]);
  }
  function irAoPainel(ctx) {
    if (ctx.aba && ctx.aba() !== "geral") ctx.irParaAba("geral");
    PN().mostrarPainel("aventura", true);
  }

  /* A Mesa de Ooo não abriu, ou uma ação ficou sem resposta. */
  function avisosDaMesa(ctx, modo) {
    var avisos = [];
    if (modo === "falhou" && !foraDaCampanha()) avisos.push(el("div.hda-aviso.hda-aviso--rede", { role: "alert" }, [
      el("p", { texto: "A Mesa de Ooo desta campanha não abriu" + (J().erro() === "sem_conexao" ? " (sem conexão)" : "") + ". As ações de jogo ficam paradas até ela abrir; a ficha continua editável." }),
      T().botao("Tentar de novo", function () { J().tentarDeNovo(ctx); }, { classe: "r-botao--principal" }),
    ]));
    avisos = avisos.concat(J().faixas(ctx));
    return avisos.length ? el("div.pilha.hda-faixas", {}, avisos) : null;
  }
  /* A leitura da mesa foi recusada porque a conta não está na campanha
     (ficha compartilhada para consulta): não é falha de rede. */
  function foraDaCampanha() { return ["nao_encontrado", "sem_permissao"].indexOf(J().erro()) >= 0; }

  /* A criação incompleta continua na JANELA de criação (a mesma das
     Personagens), nunca num formulário dentro da ficha. */
  function avisoDeCriacao(ctx, b) {
    var C = global.RAMAHdACriar;
    var etapa = Math.max(0, Math.min(5, U.inteiro(b.criacao.etapa, 0)));
    var nome = C && C.ETAPAS[etapa] ? " — " + C.ETAPAS[etapa].titulo : "";
    if (!ctx.podeEditar() || !C) return el("div.hda-aviso-criacao", { role: "status" }, [el("p", { texto: "Esta personagem ainda está sendo criada. A ficha completa aparece quando a criação terminar." })]);
    return el("div.hda-aviso-criacao", { role: "status" }, [
      el("p", { texto: "Criação em andamento (etapa " + (etapa + 1) + " de 6" + nome + "). Ela continua na janela de criação, do ponto em que parou." }),
      T().botao("Continuar a criação", function () { C.abrir({ ctx: ctx }); }, { classe: "r-botao--principal", mini: false }),
    ]);
  }

  /* ---------------------------------------------------------------
     CONSULTAS: proeza e defeito
     --------------------------------------------------------------- */
  function consultarProeza(ctx, p) {
    var b = ctx.ficha.hda;
    var d = R().defProeza(b, p.chave) || { nome: p.chave, resumo: "", efeitos: [] };
    var m = UI().modal({ titulo: d.nome + (p.especificacao ? " (" + p.especificacao + ")" : ""), classe: "hda-consulta " + T().classeTema(), fundoFecha: true, conteudo: [
      el("div.hda-consulta__corpo", {}, [cartaoProeza(ctx, b, p, false, { consulta: true, fechar: function () { if (m) m.fechar(); } })]),
      T().botao("Ver todas as proezas", function () { m.fechar(); ctx.irParaAba("proezas"); }, { classe: "r-botao--fantasma" }),
    ] });
  }
  function defeitoTexto(def) {
    var k = (K().DEFEITO_POR_CHAVE || {})[def.tipo];
    var acao = def.acao ? " (" + T().nomeAcao(def.acao) + ")" : "";
    return (k ? k.nome + acao + (def.descricao ? ": " + def.descricao : "") : def.descricao || def.tipo);
  }
  function defeitoCurto(def) {
    var k = (K().DEFEITO_POR_CHAVE || {})[def.tipo];
    var t = def.descricao || (k ? k.nome : def.nome || def.tipo);
    return t.length > 42 ? t.slice(0, 40) + "…" : t;
  }
  function consultarDefeito(ctx) {
    var def = ctx.ficha.hda.defeito;
    if (!def) return;
    var m = null;
    m = UI().modal({ titulo: "Defeito: " + defeitoTitulo(def), classe: "hda-consulta " + T().classeTema(), fundoFecha: true, conteudo: [cartaoDefeito(ctx, function () { return m; })] });
  }
  function defeitoTitulo(def) { var k = (K().DEFEITO_POR_CHAVE || {})[def.tipo] || {}; return def.nome || k.nome || def.tipo; }
  function cartaoDefeito(ctx, janela) {
    var def = ctx.ficha.hda.defeito;
    if (!def) return el("p.hda-vazio", { texto: M().TIPOS[ctx.ficha.hda.tipo].defeito ? "Sem defeito escolhido." : M().TIPOS[ctx.ficha.hda.tipo].rotulo + " não tem defeito." });
    var k = (K().DEFEITO_POR_CHAVE || {})[def.tipo] || {};
    return el("div.hda-defeito-cartao", {}, [
      el("p.hda-defeito-cartao__texto", { texto: defeitoTexto(def) }),
      el("dl.hda-dl", {}, [
        el("dt", { texto: "Gatilho" }), el("dd", { texto: def.gatilho || k.gatilho || "—" }),
        el("dt", { texto: "Consequência" }), el("dd", { texto: def.consequencia || k.consequencia || "—" }),
        el("dt", { texto: "Enfrentar" }), el("dd", { texto: (def.enfrentamento || k.enfrentamento || "—") + " → +1 ponto de Herói (o mestre dá)" }),
      ]),
      k.pagina ? T().fonte(k.pagina) : null,
      trocaDoDefeito(ctx, janela),
    ]);
  }
  /* Trocar o defeito (do livro ou Homebrew) é coisa do modo Edição: pela
     janela de criação, na etapa Defeito, com as mesmas salvaguardas. */
  function trocaDoDefeito(ctx, janela) {
    var C = global.RAMAHdACriar;
    if (!ctx.podeEditar() || !C || !ctx.ficha.hda.criacao.concluida) return null;
    if (!ctx.emEdicao()) return el("p.hda-dica", { texto: "Para trocar o defeito (inclusive por um Homebrew), ative o modo Edição." });
    return T().botao("Trocar o defeito", function () { var j = janela && janela(); if (j) j.fechar(); C.abrir({ ctx: ctx, etapa: "defeito" }); });
  }

  /* ---------------------------------------------------------------
     ESTADOS (a janela de aplicar)
     --------------------------------------------------------------- */
  function aplicarEstado(ctx, pid) {
    var info = { chave: "assustado", duracao: "turnos:1", parametro: "" };
    var corpo = el("div.pilha");
    function desenhar() {
      var def = M().defEstado(info.chave);
      var bloco = J().blocoDe(ctx, pid);
      var previa = bloco ? M().previaDeEstado(bloco.estado.estados, { chave: info.chave, parametro: info.parametro, duracao: dur() }, { capacidade: R().capacidadeDeEstados(bloco) }) : null;
      U.trocar(corpo, [
        UI().campo({ rotulo: "Estado", tipo: "selecao", valor: info.chave, opcoes: K().ESTADOS.map(function (z) { return { valor: z.chave, rotulo: z.nome + " (p. " + z.pagina + ")" }; })
          .concat((HH() ? HH().daBiblioteca("estado") : []).map(function (z) { return { valor: z.chave, rotulo: z.nome + " (Homebrew)" }; })), aoMudar: function (v) { info.chave = v; desenhar(); } }),
        el("p.t-mini", { texto: (def.homebrew ? "Homebrew · " : "") + (def.resumo || "") }),
        def.parametro ? UI().campo({ rotulo: "Parâmetro (" + def.parametro + ")", valor: info.parametro, limite: 80, aoDigitar: true, aoMudar: function (v) { info.parametro = v; } }) : null,
        UI().campo({ rotulo: "Duração", tipo: "selecao", valor: info.duracao, opcoes: [{ valor: "turnos:1", rotulo: "1 turno" }, { valor: "turnos:3", rotulo: "3 turnos" }, { valor: "cena", rotulo: "Cena" }, { valor: "historia", rotulo: "História" }, { valor: "indefinido", rotulo: "Indefinido" }], aoMudar: function (v) { info.duracao = v; desenhar(); } }),
        previa ? el("p.t-mini", { texto: previa.resultado === "ignorado" ? "Não vai pegar: " + T().nomeEstado(previa.ignoradoPor.chave) + " ignora este estado." :
          [previa.cancelados.length ? "Cancela " + previa.cancelados.map(function (z) { return T().nomeEstado(z.chave); }).join(", ") + "." : "",
            previa.descartados.length ? "Sai " + previa.descartados.map(function (z) { return T().nomeEstado(z.chave); }).join(", ") + " (limite de estados)." : "",
            previa.descarteEmpatado ? "Empate na duração: sai o mais antigo (o mestre pode escolher outro)." : "",
            previa.foraDeCombate ? "Figurante: sai de combate." : "",
            previa.resultado === "renovado" ? "Já tem: fica a duração maior." : ""].filter(Boolean).join(" ") || "Entra sem tirar nada." }) : null,
      ]);
    }
    function dur() { var p = info.duracao.split(":"); return p[0] === "turnos" ? { tipo: "turnos", restante: U.inteiro(p[1], 1) } : { tipo: p[0] }; }
    UI().modal({ titulo: "Aplicar estado", classe: T().classeTema(), conteudo: [corpo], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Aplicar", classe: "r-botao--principal", aoClicar: function (f) {
      var hbE = (K().ESTADOS_HOMEBREW || {})[info.chave] || (HH() ? HH().daBiblioteca("estado") : []).filter(function (z) { return z.chave === info.chave; })[0];
      return op(ctx, { tipo: "aplicarEstado", participante: pid, estado: { chave: info.chave, parametro: info.parametro, duracao: dur(), origem: "Aplicado à mão", homebrew: hbE || undefined } }).then(function (r) { if (r && r.ok) f(); });
    } }] });
    desenhar();
    comBiblioteca(desenhar);
  }
  function pedirNumero(titulo, fn) {
    UI().pedirTexto({ titulo: titulo, rotulo: "Quantidade", valor: "1", limite: 2 }).then(function (t) { if (t == null) return; var n = U.inteiro(t, 0); if (n > 0) fn(n); });
  }

  /* ===============================================================
     ABA AVENTURA
     =============================================================== */
  function abaAventura(ctx) {
    var b = ctx.ficha.hda;
    if (!b) return el("p", { texto: "Sem o bloco de Hora de Aventura." });
    if (!b.criacao.concluida) return secao("hda-jogo", [el("p.hda-vazio", { texto: "A aventura começa quando a criação terminar." })]);
    /* As ações Homebrew da biblioteca chegam depois: o painel se refaz. */
    if (HH() && !HH().pronta()) comBiblioteca(function () { if (HH().daBiblioteca("acao").length) ctx.atualizar(["conteudo"]); });
    var d = R().derivados(b);
    var a = api(ctx);
    return secao("hda-jogo", [
      el("div.hda-jogo__atributos", {}, [atributos(ctx, b, d)]),
      el("div.hda-jogo__painel", {}, [PN().desenhar(ctx, a, "aventura")]),
      el("div.hda-jogo__mesa", {}, mesaDaAventura(ctx)),
    ]);
  }

  /* Os nove atributos: os em destaque, com o número dentro do emblema do
     livro e as proezas embaixo do nome; os outros, numa lista curta.
     Tocar abre as ações no painel. */
  function atributos(ctx, b, d) {
    var st = PN().estadoDe(ctx);
    var destaque = M().ATRIBUTOS.filter(function (a) { return d.atributosDefinicao[a] > M().BASE_ATRIBUTO; });
    var outros = M().ATRIBUTOS.filter(function (a) { return destaque.indexOf(a) < 0; });
    var proezas = R().proezasAtivas(b);
    function doAtributo(a) { return proezas.filter(function (p) { var dp = R().defProeza(b, p.chave); return dp && (p.atributo || dp.atributo) === a; }); }
    function atributo(a, grande) {
      var info = (K().ATRIBUTO_POR_CHAVE || {})[a] || {};
      var v = d.atributos[a], def = d.atributosDefinicao[a];
      var suas = doAtributo(a), n = suas.length;
      var ativo = st.atributo === a && st.etapa !== "inicio";
      return el("button.hda-atributo-jogo" + (grande ? ".hda-atributo-jogo--destaque" : ""), {
        type: "button", "aria-pressed": String(ativo), title: info.resumo || "", dataset: { atributo: a, foco: "atr:" + a },
        "aria-label": (info.nome || a) + " " + v + (grande ? ", em destaque" : "") + (n ? ", " + n + (n === 1 ? " proeza" : " proezas") : "") + ". Ver ações",
        onclick: function () { PN().escolherAtributo(ctx, api(ctx), ativo && st.etapa === "atributo" ? "" : a); },
      }, [
        grande ? T().emblema(a, v) : T().glifo(a),
        el("span.hda-atributo-jogo__nome", { texto: info.nome || a }),
        grande ? null : el("span.hda-atributo-jogo__valor", { texto: String(v) }),
        v !== def ? el("span.hda-atributo-jogo__forma", { texto: T().sinal(v - def) + " agora" }) : null,
        grande ? el("span.hda-atributo-jogo__proezas", { "aria-hidden": "true" }, n ? suas.map(function (p) { return el("span", { texto: R().defProeza(b, p.chave).nome }); }) : [el("span", { texto: "sem proezas" })]) : null,
        /* Apertado, os nomes viram a conta (css). */
        grande ? el("span.hda-atributo-jogo__quantas", { "aria-hidden": "true", texto: n ? n + (n === 1 ? " proeza" : " proezas") : "sem proezas" }) : null,
      ]);
    }
    return UI().painel("Atributos", [
      destaque.length ? el("div.hda-destaques", { dataset: { quantos: String(destaque.length) } }, destaque.map(function (a) { return atributo(a, true); })) : null,
      el("div.hda-outros", { dataset: { quantos: String(outros.length) } }, outros.map(function (a) { return atributo(a, false); })),
    ], { classe: "hda-atributos-jogo" });
  }

  /* A mesa na aba Aventura: competições, quem está na cena (ou a mesa
     local, sem campanha) e os últimos testes. */
  function mesaDaAventura(ctx) {
    var x = mesaDe(ctx);
    var e = J().estado(ctx);
    var quem = J().quem(ctx);
    var modoJ = J().modo(ctx);
    var partes = [];
    var comps = e ? RL().competicoes(x, function (c) { return modoJ !== "campanha" || c.participantes.some(function (v) { return v.pid === quem; }); }, {
      testar: function (pid, cid) {
        var outro = modoJ !== "campanha" && pid !== quem ? MS().participante(e, pid) : null;
        if (outro && outro.bloco) agirPor(ctx, outro, { competicao: cid });
        else PN().iniciar(ctx, api(ctx), { ator: pid, competicao: cid });
      },
    }) : [];
    var abreComp = e && modoJ !== "campanha" && podeJogar(ctx) && e.participantes.filter(function (p) { return p.ativo; }).length >= 2;
    if (comps.length || abreComp) partes.push(T().painel("Competições", comps.length ? comps : el("p.hda-vazio", { texto: "Cada um faz o próprio teste e vence quem se sair melhor (p. 65)." }), { classe: "hda-painel-mesa", acoes: abreComp ? [T().botao("+ Competição", function () { RL().novaCompeticao(x); })] : null }));
    if (modoJ === "campanha") partes.push(painelDaCampanha(ctx));
    else if (modoJ !== "falhou" && modoJ !== "carregando") partes.push(painelDaMesaLocal(ctx));
    var recentes = e ? e.resolucoes.filter(function (r) { return ["aplicada", "abandonada"].indexOf(r.estado) >= 0 && (modoJ !== "campanha" || r.ator === quem); }).slice(-3).reverse() : [];
    if (recentes.length) partes.push(UI().recolhivel({ titulo: "Últimos testes", classe: "hda-recolhivel", conteudo: el("div.pilha", {}, recentes.map(function (r) { return RL().painel(r, x, { compacto: true }); })) }));
    /* A rolagem livre do R.A.M.A. (qualquer expressão, sem as regras do
       jogo): à mão, mas fora do caminho entre a personagem e as ações. */
    if (global.RAMARolagens && global.RAMARolagens.campoLivre) partes.push(UI().recolhivel({ titulo: "Rolagem livre (1d6, 2d8+3…)", classe: "hda-recolhivel", conteudo: global.RAMARolagens.campoLivre({}) }));
    return partes;
  }

  function painelDaCampanha(ctx) {
    var e = J().estado(ctx);
    if (!e) return null;
    var vis = e.participantes.filter(function (p) { return p.ativo; });
    return T().painel("Na cena", [
      el("ul.hda-elenco-jogo", {}, vis.map(function (p) {
        var bloco = J().blocoDe(ctx, p.id);
        var info = p.resumo || (bloco ? { saude: { capacidade: R().capacidade(bloco).total, dano: bloco.estado.dano }, estados: bloco.estado.estados } : null);
        var vez = e.tempo.emCombate && e.tempo.vez === p.id;
        return el("li.hda-elenco-jogo__item" + (vez ? ".hda-elenco-jogo__item--vez" : ""), {}, [
          el("strong.hda-elenco-jogo__nome", { texto: p.nome }),
          vez ? el("span.hda-vez", { texto: "na vez" }) : null,
          info && info.saude ? T().coracoes(info.saude.capacidade, info.saude.dano, { maximo: 6 }) : null,
          info && info.estados && info.estados.length ? el("span.hda-dica", { texto: info.estados.map(function (z) { return T().nomeEstado(z.chave); }).join(", ") }) : null,
        ]);
      })),
      e.registro.length ? UI().recolhivel({ titulo: "Registro da mesa", classe: "hda-recolhivel", conteudo: el("ol.hda-registro", {}, e.registro.slice(-12).reverse().map(function (r) { return el("li", { texto: r.texto }); })) }) : null,
    ], { classe: "hda-painel-mesa" });
  }

  /* A mesa local: tempo, oponentes e registro, sem campanha. */
  function painelDaMesaLocal(ctx) {
    var e = J().estado(ctx);
    if (!e) return null;
    var pode = ctx.podeEditar();
    var t = e.tempo;
    var oponentes = e.participantes.filter(function (p) { return p.id !== "eu"; });
    var x = mesaDe(ctx);
    return T().painel("Mesa local", [
      el("p.hda-dica", { texto: "Sem campanha, o tempo, os oponentes e o registro ficam só nesta ficha." }),
      pode ? el("div.hda-mesa-local__tempo", {}, [
        t.emCombate ? T().botao("Passar a vez", function () { op(ctx, { tipo: "passarVez", vez: t.vez }); }, { classe: "r-botao--principal" }) : T().botao("Iniciar combate", function () { op(ctx, { tipo: "iniciarCombate" }); }),
        t.emCombate ? T().botao("Encerrar combate", function () { op(ctx, { tipo: "encerrarCombate" }); }) : null,
        T().botao("Fim da cena", function () { encerrarCena(ctx); }, { dica: "Saúde volta, estados de turno e de cena acabam (p. 75)" }),
        UI().menu([
          { rotulo: "Nova sessão", aoClicar: function () { op(ctx, { tipo: "iniciarSessao" }); } },
          { rotulo: "Fim da história", aoClicar: function () { op(ctx, { tipo: "encerrarHistoria" }); } },
          { rotulo: "Nova aventura", aoClicar: function () { UI().confirmar({ titulo: "Nova aventura?", texto: "Os pontos de Herói voltam a 5 (p. 80) e os estados de história acabam." }).then(function (ok) { if (ok) op(ctx, { tipo: "iniciarAventura" }); }); } },
          "separador",
          { rotulo: "Recomeçar a mesa local", aoClicar: function () { UI().confirmar({ titulo: "Recomeçar a mesa local?", texto: "Saem oponentes, registro e testes em andamento. A ficha (saúde, PH, estados) fica como está." }).then(function (ok) { if (ok) J().zerarMesaLocal(ctx); }); } },
        ], { rotulo: "Mais da mesa", icone: "tresPontos" }),
      ]) : null,
      oponentes.length ? el("div.hda-oponentes", {}, oponentes.map(function (p) { return cartaoLocal(ctx, p, x); })) : null,
      pode ? el("div.hda-mesa-local__tempo", {}, [T().botao("+ Oponente ou aliado", function () { adicionarLocal(ctx); }), oponentes.length ? null : el("span.hda-dica", { texto: "Do livro ou em branco." })]) : null,
      pode ? UI().recolhivel({ titulo: "Regras da mesa", classe: "hda-recolhivel", conteudo: el("div.pilha", {}, [
        UI().campo({ rotulo: "Áreas", tipo: "selecao", valor: e.config && e.config.areas === "controlado" ? "controlado" : "abstrato", opcoes: [
          { valor: "abstrato", rotulo: "Livres: você diz a dificuldade" },
          { valor: "controlado", rotulo: "Controladas: alcance e dificuldade pelas áreas (p. 70)" },
        ], aoMudar: function (v) { op(ctx, { tipo: "configurarMesa", config: { areas: v } }); } }),
        UI().campo({ rotulo: "Economia de ações no combate (p. 72)", tipo: "selecao", valor: e.config && e.config.economia ? "sim" : "", opcoes: [
          { valor: "", rotulo: "Desligada" },
          { valor: "sim", rotulo: "Ligada: uma ação e um movimento (ou dois movimentos) por turno" },
        ], aoMudar: function (v) { op(ctx, { tipo: "configurarMesa", config: { economia: v === "sim" } }); } }),
      ]) }) : null,
      e.registro.length ? UI().recolhivel({ titulo: "Registro (" + e.registro.length + ")", classe: "hda-recolhivel", conteudo: el("ol.hda-registro", {}, e.registro.slice(-30).reverse().map(function (r) { return el("li", { texto: r.texto }); })) }) : null,
    ], { classe: "hda-painel-mesa hda-mesa-local" });
  }

  /* Agir por um oponente: o mesmo painel da personagem, dentro do cartão
     dele (como na Mesa de Ooo). Nada de janela por cima da cena. */
  function ctxDoLocal(ctx, p) { return { personagemId: "local:" + (ctx.personagemId || "") + ":" + p.id, ficha: { hda: p.bloco } }; }
  function apiDoLocal(ctx, p) {
    return Object.assign({}, api(ctx), { base: "local:" + p.id, comAtributos: true, quem: function () { return p.id; },
      proeza: function (pz) { var d = R().defProeza(p.bloco, pz.chave); if (d) T().consulta(d.nome, d.resumo, d.pagina); } });
  }
  function agirPor(ctx, p, preparo) {
    var tl = telaDe(ctx), c = ctxDoLocal(ctx, p), st = PN().estadoDe(c);
    var abrir = preparo || tl.agindo !== p.id;
    tl.agindo = abrir ? p.id : "";
    if (preparo) { PN().iniciar(c, apiDoLocal(ctx, p), preparo); return; }
    if (abrir && st.etapa !== "resolucao" && st.etapa !== "preparo") { st.etapa = "inicio"; st.atributo = ""; }
    ctx.atualizar(["conteudo"]);
    if (abrir) PN().mostrarPainel("local:" + p.id);
  }
  function cartaoLocal(ctx, p, x) {
    var b = p.bloco;
    var cap = R().capacidade(b);
    var agindo = telaDe(ctx).agindo === p.id && podeJogar(ctx);
    var vez = !!(x.estado().tempo.emCombate && x.estado().tempo.vez === p.id);
    return el("article.hda-participante" + (vez ? ".hda-participante--vez" : "") + (agindo ? ".hda-participante--agindo" : ""), { dataset: { participante: p.id } }, [
      el("header.hda-participante__cabeca", {}, [
        el("div.hda-participante__titulos", {}, [el("strong.hda-participante__nome", { texto: p.nome }), vez ? el("span.hda-vez", { texto: "na vez" }) : null, el("p.hda-dica", { texto: M().TIPOS[p.classe].rotulo + " · " + M().TAMANHOS[R().tamanhoAtual(b)].rotulo })]),
      ]),
      el("div.hda-participante__saude", {}, [T().coracoes(cap.total, b.estado.dano, { derrotado: R().derivados(b).foraDeCombate })]),
      el("div.hda-participante__detalhe", {}, [
        el("p.hda-participante__atributos", { texto: M().ATRIBUTOS.filter(function (a) { return b.atributos[a] > 2; }).map(function (a) { return T().nomeAtributo(a) + " " + b.atributos[a]; }).join(" · ") || "Todos os atributos em 2" }),
        b.estado.estados.length ? el("div.hda-estados__lista", {}, b.estado.estados.map(function (e) { return T().chipEstado(e, { aoRemover: function (z) { op(ctx, { tipo: "removerEstado", participante: p.id, estadoId: z.id }); } }); })) : null,
      ]),
      el("div.hda-participante__acoes", {}, [
        T().botao(agindo ? "Fechar o painel" : "Agir", function () { agirPor(ctx, p); }, { classe: agindo ? "" : "r-botao--principal", rotulo: (agindo ? "Fechar o painel de " : "Agir por ") + p.nome, dataset: { foco: "local:" + p.id + ":agir" } }),
        T().botao("Dano", function () { pedirNumero("Níveis de dano em " + p.nome, function (n) { op(ctx, { tipo: "aplicarDano", participante: p.id, niveis: n }); }); }),
        T().botao("Curar", function () { pedirNumero("Níveis a recuperar", function (n) { op(ctx, { tipo: "curar", participante: p.id, niveis: n }); }); }),
        T().botao("+ Estado", function () { aplicarEstado(ctx, p.id); }),
        T().botao("Tirar", function () { op(ctx, { tipo: "removerParticipante", participante: p.id }); }, { classe: "r-botao--fantasma" }),
      ]),
      agindo ? el("div.hda-participante__painel", {}, [PN().desenhar(ctxDoLocal(ctx, p), apiDoLocal(ctx, p), "local:" + p.id)]) : null,
    ]);
  }

  function adicionarLocal(ctx) {
    var info = { modelo: "", nome: "", classe: "figurante" };
    var modelos = K().PERSONAGENS.concat(K().CRIATURAS);
    var corpo = el("div.pilha");
    function desenhar() {
      U.trocar(corpo, [
        UI().campo({ rotulo: "Do livro", tipo: "selecao", valor: info.modelo, opcoes: [{ valor: "", rotulo: "— em branco —" }].concat(modelos.map(function (m) { return { valor: m.chave, rotulo: m.nome + " (p. " + m.pagina + ")" }; })), aoMudar: function (v) {
          info.modelo = v; var m = modelos.filter(function (z) { return z.chave === v; })[0]; if (m) { info.nome = m.nome; info.classe = m.tipo; } desenhar();
        } }),
        UI().campo({ rotulo: "Nome", valor: info.nome, limite: 120, aoDigitar: true, aoMudar: function (v) { info.nome = v; } }),
        UI().campo({ rotulo: "Classificação", tipo: "selecao", valor: info.classe, opcoes: Object.keys(M().TIPOS).filter(function (k) { return k !== "heroi"; }).map(function (k) { return { valor: k, rotulo: M().TIPOS[k].rotulo }; }), aoMudar: function (v) { info.classe = v; } }),
      ]);
    }
    desenhar();
    UI().modal({ titulo: "Oponente ou aliado", classe: T().classeTema(), conteudo: [corpo], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Acrescentar", classe: "r-botao--principal", aoClicar: function (f) {
      return op(ctx, { tipo: "adicionarParticipante", modelo: info.modelo, participante: { tipo: "local", nome: info.nome || "Oponente", classe: info.classe, jogador: false } }).then(function (r) { if (r && r.ok) f(); });
    } }] });
  }

  /* O que o fim da cena faria AGORA, perguntado ao próprio motor (numa
     cópia, sem gravar): a saúde que volta e os estados que acabam. */
  function oQueMudaNaCena(ctx) {
    var MS = global.RAMAHdAMesa, b = ctx.ficha.hda, saem = [];
    var agora = U.agoraISO(), r = MS.aplicar(R().copiar(J().estado(ctx)), { fichas: { eu: R().copiar(b) }, agora: agora }, { tipo: "encerrarCena" }, J().papel(ctx), T().rolador);
    if (!r.ok) return saem;
    var d = MS.distribuirEfeitos(r.estado, r.efeitos, { opId: "previa", agora: agora });
    var depois = d.porFicha.eu ? MS.aplicarEfeitos(R().copiar(b), d.porFicha.eu, { opId: "previa", agora: agora, historico: "", autor: "eu" }).bloco : b;
    var antes = R().derivados(b), fim = R().derivados(depois);
    if (fim.saude.livres !== antes.saude.livres) saem.push({ texto: "A saúde vai de " + antes.saude.livres + " para " + fim.saude.livres + " (de " + fim.saude.capacidade + ")." });
    var ficam = depois.estado.estados.map(function (z) { return z.id; });
    var acabam = b.estado.estados.filter(function (z) { return ficam.indexOf(z.id) < 0; }).map(function (z) { return T().nomeEstado(z.chave); });
    if (acabam.length) saem.push({ texto: (acabam.length === 1 ? "Acaba o estado " : "Acabam os estados ") + acabam.join(", ") + "." });
    return saem;
  }

  function encerrarCena(ctx) {
    var b = ctx.ficha.hda;
    var info = { sequela: "" };
    var muda = oQueMudaNaCena(ctx);
    if (!b.estado.derrotado && !muda.length) { op(ctx, { tipo: "encerrarCena" }); return; }
    UI().modal({ titulo: "Fim da cena", classe: T().classeTema(), conteudo: [
      muda.length ? el("ul.hda-muda", {}, muda.map(function (x) { return el("li", { texto: x.texto }); })) : null,
      b.estado.derrotado ? el("p", { texto: "A personagem saiu de combate nesta cena: pode ficar com uma sequela até o fim da aventura (p. 76)." }) : null,
      !b.estado.derrotado ? null : UI().campo({ rotulo: "Sequela", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "Nenhuma" }].concat((K().SEQUELAS || []).map(function (k) { return { valor: k, rotulo: T().nomeEstado(k) }; })), aoMudar: function (v) { info.sequela = v; } }),
    ], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Encerrar a cena", classe: "r-botao--principal", aoClicar: function (f) { var s = {}; s.eu = info.sequela; return op(ctx, { tipo: "encerrarCena", sequelas: s }).then(function () { f(); }); } }] });
  }

  /* ===============================================================
     ABA PROEZAS
     =============================================================== */
  function simbolos(d) {
    var s = [];
    if (d.poderosa) s.push(el("span.hda-simbolo.hda-simbolo--poderosa", { title: "Poderosa: ocupa dois espaços", texto: "poderosa" }));
    if (d.magica) s.push(el("span.hda-simbolo.hda-simbolo--magica", { title: "Mágica", texto: "mágica" }));
    if (d.especificar) s.push(el("span.hda-simbolo", { title: "Precisa especificar", texto: "pede um detalhe" }));
    return s;
  }
  function etiquetasDeEfeito(d) {
    var tipos = {};
    (d.efeitos || []).forEach(function (e) { tipos[T().aplicacaoDe(e)] = true; });
    return Object.keys(tipos).map(function (k) { return el("span.hda-aplicacao.hda-aplicacao--" + k, { texto: T().ROTULO_APLICACAO[k] }); });
  }
  /* Como a proeza se usa: ativável (ponto de Herói ou forma), decidida
     com a mesa (assistida), condicional (você confirma no teste) ou
     passiva (o R.A.M.A. aplica sozinho). */
  var USOS = {
    ativavel: { rotulo: "Ativável", dica: "Você ativa, com um ponto de Herói ou mudando de forma" },
    condicional: { rotulo: "Condicional", dica: "Vale quando a condição acontece: você confirma no teste" },
    mesa: { rotulo: "Com a mesa", dica: "O efeito é combinado com o mestre" },
    passiva: { rotulo: "Sempre vale", dica: "O R.A.M.A. aplica sozinho" },
  };
  function usoDe(d) {
    var efs = d.efeitos || [];
    if (efs.some(function (e) { return e.tipo === "ativacao" || e.tipo === "forma"; })) return "ativavel";
    var ap = efs.map(function (e) { return T().aplicacaoDe(e); });
    if (ap.indexOf("condicional") >= 0) return "condicional";
    if (ap.length && ap.every(function (k) { return k === "assistido"; })) return "mesa";
    if (ap.indexOf("assistido") >= 0 && ap.indexOf("automatico") < 0) return "mesa";
    return "passiva";
  }

  function abaProezas(ctx) {
    var b = ctx.ficha.hda;
    var edicao = ctx.emEdicao() && ctx.podeEditar();
    var tl = telaDe(ctx);
    var esp = R().espacos(b);
    var defs = R().atributosDaDefinicao(b);
    var todas = b.proezas.map(function (p) { var d = R().defProeza(b, p.chave); return { p: p, d: d, uso: d ? usoDe(d) : "passiva", atributo: d ? (p.atributo || d.atributo) : "" }; });
    var contagem = { todas: todas.length, ativavel: 0, condicional: 0, mesa: 0, passiva: 0, inativas: 0 };
    todas.forEach(function (z) { if (z.p.inativa || z.p.anulada) contagem.inativas++; else contagem[z.uso]++; });
    var filtro = tl.filtro;
    var ORDEM = { ativavel: 0, condicional: 1, mesa: 2, passiva: 3 };
    if (filtro !== "todas" && !contagem[filtro]) filtro = tl.filtro = "todas";
    var visiveis = todas.filter(function (z) { return filtro === "todas" || (filtro === "inativas" ? (z.p.inativa || z.p.anulada) : (z.uso === filtro && !z.p.inativa && !z.p.anulada)); });
    var grupos = M().ATRIBUTOS.map(function (a) {
      var minhas = visiveis.filter(function (z) { return z.atributo === a; }).sort(function (y, z) { return (ORDEM[y.uso] - ORDEM[z.uso]) || (visiveis.indexOf(y) - visiveis.indexOf(z)); });
      var destaque = defs[a] > M().BASE_ATRIBUTO;
      if (!minhas.length && !(destaque && filtro === "todas")) return null;
      return el("section.hda-grupo-proezas", { dataset: { atributo: a } }, [
        el("header.hda-grupo-proezas__cabeca", {}, [
          T().emblema(a, defs[a]),
          el("h3.hda-grupo-proezas__nome", {}, [T().nomeAtributo(a), el("span.so-leitor", { texto: " " + defs[a] })]),
          el("p.hda-dica", { texto: destaque ? esp[a].usados + " de " + esp[a].total + " espaços da criação" : "sem destaque" }),
          edicao ? T().botao("+ Proeza", function () { escolherProeza(ctx, a); }, { rotulo: "Acrescentar uma proeza de " + T().nomeAtributo(a), dataset: { foco: "proezas:mais:" + a } }) : null,
        ]),
        minhas.length ? el("div.hda-proezas-lista", {}, minhas.map(function (z) { return cartaoProeza(ctx, b, z.p, edicao); })) : el("p.hda-vazio", { texto: "Nenhuma proeza ainda." }),
      ]);
    }).filter(Boolean);
    var semAtributo = visiveis.filter(function (z) { return !z.d || M().ATRIBUTOS.indexOf(z.atributo) < 0; });
    var filtros = [["todas", "Todas"], ["ativavel", "Ativáveis"], ["condicional", "Condicionais"], ["mesa", "Com a mesa"], ["passiva", "Sempre valem"], ["inativas", "Guardadas"]];
    return secao("hda-proezas", [
      el("div.hda-filtros", { role: "group", "aria-label": "Mostrar" }, filtros.filter(function (f) { return f[0] === "todas" || contagem[f[0]]; }).map(function (f) {
        return RL().chip(f[1] + " " + contagem[f[0]], filtro === f[0], function () { tl.filtro = f[0]; ctx.atualizar(["conteudo"]); }, { foco: "proezas:filtro:" + f[0], dica: USOS[f[0]] ? USOS[f[0]].dica : "" });
      })),
      grupos.length ? el("div.hda-grupos-proezas", {}, grupos) : T().nada("Nenhum atributo em destaque ainda. As proezas nascem dos atributos com 3 ou mais."),
      semAtributo.length ? el("section.hda-grupo-proezas", {}, [el("header.hda-grupo-proezas__cabeca.hda-grupo-proezas__cabeca--sem", {}, [el("h3.hda-grupo-proezas__nome", { texto: "Outras" })]), el("div.hda-proezas-lista", {}, semAtributo.map(function (z) { return cartaoProeza(ctx, b, z.p, edicao); }))]) : null,
      el("p.hda-dica", { texto: "Cada atributo em destaque tem (valor − 2) espaços na criação; uma proeza poderosa ocupa dois." }),
    ]);
  }

  /* Quanto vale uma proeza que não é da personagem (estudada, imitada,
     dada por magia). */
  function prazoDaProeza(p) {
    var e = p.expira || {}, n = U.inteiro(e.usos, 0);
    if (e.tipo === "historia") return "até o fim da história";
    if (e.tipo === "cenas") return n > 1 ? "nesta cena e em mais " + (n - 1) : "até o fim da cena";
    return e.usos != null ? n + (n === 1 ? " uso" : " usos") + " nesta cena" : "até o fim da cena";
  }

  /* Uma proeza: nome, atributo, efeito, condição, como se usa, custo,
     se vale agora e de onde veio — e o que dá para fazer com ela. */
  function cartaoProeza(ctx, b, p, edicao, o) {
    o = o || {};
    var d = R().defProeza(b, p.chave) || { nome: p.chave, resumo: "Proeza que esta versão não conhece: fica guardada como veio.", efeitos: [] };
    var origem = { criacao: "da criação", xp: "comprada com XP", manual: "acrescentada", homebrew: "Homebrew", temporaria: prazoDaProeza(p) }[p.origem] || p.origem;
    var efs = d.efeitos || [];
    var forma = efs.filter(function (e) { return e.tipo === "forma"; })[0];
    var ativacao = efs.filter(function (e) { return e.tipo === "ativacao"; })[0];
    var ativa = forma && b.estado.formas.some(function (f) { return f.proeza === p.chave; });
    var uso = usoDe(d);
    var condicoes = efs.map(function (e) { return e.condicao; }).filter(Boolean).filter(function (c, i, arr) { return arr.indexOf(c) === i; });
    var pode = podeJogar(ctx) && !p.inativa && !p.anulada;
    var temPH = M().TIPOS[b.tipo].ph;
    var magnificos = d.magnificos ? [].concat(d.magnificos.acao).map(T().nomeAcao).join(", ") : "";
    var acoes = [
      forma && pode ? T().botao(ativa ? "Voltar ao normal" : "Assumir a forma", function () { if (o.fechar) o.fechar(); op(ctx, { tipo: "alternarForma", participante: J().quem(ctx), proeza: p.chave, ativar: !ativa }); }, { classe: ativa ? "" : "r-botao--principal" }) : null,
      ativacao && pode && temPH ? T().botao("Ativar · 1 ponto de Herói", function () { if (o.fechar) o.fechar(); gastarPH(ctx, "proeza", { proeza: p.chave }); }, { classe: "r-botao--principal", motivo: b.estado.ph < 1 && R().saldoXP(b).saldo < 2 ? "Sem pontos de Herói (nem 2 XP)." : "" }) : null,
      p.origem === "temporaria" && p.expira && p.expira.tipo === "cena" && p.expira.usos != null && ctx.podeEditar() ? T().botao("Usei uma vez", function () {
        if (!T().podeGravar(ctx)) return;
        var minha = ctx.ficha.hda.proezas.filter(function (z) { return z.id === p.id; })[0];
        if (!minha) return;
        minha.expira.usos = Math.max(0, U.inteiro(minha.expira.usos, 0) - 1);
        if (!minha.expira.usos) ctx.ficha.hda.proezas = ctx.ficha.hda.proezas.filter(function (z) { return z !== minha; });
        if (o.fechar) o.fechar();
        ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]);
        UI().aviso(minha.expira.usos ? d.nome + ": " + (minha.expira.usos === 1 ? "falta 1 uso nesta cena." : "faltam " + minha.expira.usos + " usos nesta cena.") : d.nome + " acabou: era a última vez.");
      }, { dataset: { foco: "proeza:" + p.id + ":usar" } }) : null,
      p.chave === "mudanca-de-tamanho" && pode ? UI().campo({ rotulo: "Tamanho agora", tipo: "selecao", valor: R().tamanhoAtual(b), opcoes: Object.keys(M().TAMANHOS).map(function (k) { return { valor: k, rotulo: M().TAMANHOS[k].rotulo }; }), aoMudar: function (v) { op(ctx, { tipo: "mudarTamanho", participante: J().quem(ctx), tamanho: v }); } }) : null,
    ].filter(Boolean);
    var longo = (d.resumo || "").length > 150;
    return el("article.hda-proeza-cartao.hda-proeza-cartao--" + uso + (p.inativa || p.anulada ? ".hda-proeza-cartao--inativa" : "") + (ativa ? ".hda-proeza-cartao--ativa" : ""), { dataset: { proeza: p.chave, uso: uso } }, [
      el("header.hda-proeza-cartao__topo", {}, [
        el("h4.hda-proeza-cartao__nome", { texto: d.nome + (p.especificacao ? " (" + p.especificacao + ")" : "") }),
        el("span.hda-uso.hda-uso--" + uso, { title: USOS[uso].dica, texto: USOS[uso].rotulo }),
      ]),
      el("p.hda-proeza-cartao__meta", {}, [el("span", { texto: (o.consulta ? T().nomeAtributo(p.atributo || d.atributo) + " · " : "") + origem }), " "].concat(simbolos(d), [d.homebrew ? el("span.hda-simbolo", { texto: "Homebrew" }) : null, T().fonte(d.pagina)])),
      longo && !o.consulta ? el("details.hda-proeza-cartao__mais", {}, [el("summary", {}, [el("span.hda-proeza-cartao__resumo", { texto: d.resumo.slice(0, 140).replace(/\s+\S*$/, "") + "…" })]), el("p", { texto: d.resumo })])
        : el("p.hda-proeza-cartao__resumo", { texto: d.resumo }),
      condicoes.length ? el("p.hda-proeza-cartao__condicao", { texto: "Quando: " + condicoes.join("; ") }) : null,
      ativacao || forma ? el("p.hda-proeza-cartao__custo", { texto: forma ? (ativa ? "Na forma agora." : "Muda de forma" + (ativacao ? " com 1 ponto de Herói" : "")) : "Custo: 1 ponto de Herói" + (ativacao.texto ? " — " + ativacao.texto : "") }) : null,
      magnificos ? el("p.hda-proeza-cartao__condicao", { texto: "Dá opções de magnífico em: " + magnificos }) : null,
      /* Na lista, o selo de uso já diz; na consulta, efeito por efeito. */
      o.consulta ? el("p.hda-proeza-cartao__aplicacoes", {}, etiquetasDeEfeito(d)) : null,
      p.inativa ? el("p.hda-proeza-cartao__aviso", { texto: "Guardada: trocada por uma compra de XP. Desfazer a compra (Experiência) a traz de volta." }) : null,
      p.anulada ? el("p.hda-proeza-cartao__aviso", { texto: "Não vale agora" + (p.anulada.motivo ? ": " + p.anulada.motivo : "") + "." }) : null,
      acoes.length ? el("div.hda-proeza-cartao__acoes", {}, acoes) : null,
      edicao && d.especificar ? UI().campo({ rotulo: "Especificação", valor: p.especificacao, limite: 200, aoMudar: function (v) { p.especificacao = v; ctx.alterou(); } }) : null,
      edicao && !p.compra ? T().botao("Tirar", function () { tirarProeza(ctx, p); }, { classe: "r-botao--fantasma" }) : null,
      edicao && p.compra ? el("p.hda-dica", { texto: "Veio de uma compra: desfaça a compra na aba Experiência." }) : null,
    ]);
  }

  function tirarProeza(ctx, p) {
    var d = R().defProeza(ctx.ficha.hda, p.chave) || { nome: p.chave };
    UI().confirmar({ titulo: "Tirar " + d.nome + "?", texto: "Os efeitos dela saem da ficha. Os mesmos efeitos vindos de outras fontes continuam." }).then(function (ok) {
      if (!ok || !T().podeGravar(ctx)) return;
      ctx.ficha.hda.proezas = ctx.ficha.hda.proezas.filter(function (x) { return x.id !== p.id; });
      ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]);
    });
  }

  /* O seletor de proezas em cartões: quem escolhe lê o que cada uma faz.
     Digitar refaz só a LISTA (o campo fica, com o cursor), e a lista pode
     se refazer sozinha quando a biblioteca chega.
       candidatas()   as que cabem agora
       valor()        a escolhida
       impedimento(d) por que não dá ("" = dá)
       grupos         junta por atributo: os em destaque primeiro; os
                      outros, recolhidos, com o aviso do mestre            */
  function seletorDeProezas(o) {
    var busca = "", soltos = false;
    var lista = el("div.hda-seletor__lista");
    var campo = UI().campo({ rotulo: "Buscar", valor: "", limite: 40, aoDigitar: true, dica: o.dicaDaBusca || "", aoMudar: function (v) { busca = v; pintar(); } });
    function opcao(d) {
      var sel = o.valor() === d.chave, nao = o.impedimento ? o.impedimento(d) : "";
      return el("button.hda-opcao-proeza" + (sel ? ".hda-opcao-proeza--sel" : ""), { type: "button", role: "radio", "aria-checked": String(sel), disabled: !!nao, dataset: { chave: d.chave, foco: "opcao:" + d.chave }, onclick: function () { o.aoEscolher(d); } }, [
        el("strong", { texto: d.nome }), el("span.hda-opcao-proeza__marcas", {}, simbolos(d).concat([rotuloHomebrew(d)])), el("span.hda-opcao-proeza__resumo", { texto: d.resumo }), nao ? el("span.hda-opcao-proeza__motivo", { texto: nao }) : null,
      ]);
    }
    function grade(rotulo, defs) { return el("div.hda-lista-proezas", { role: "radiogroup", "aria-label": rotulo }, defs.map(opcao)); }
    function pintar() {
      var q = M().chaveDe(busca);
      var defs = o.candidatas().filter(function (d) { return !q || M().chaveDe(d.nome + " " + d.resumo).indexOf(q) >= 0; });
      if (!defs.length) { U.trocar(lista, [el("p.hda-dica", { role: "status", texto: q ? "Nenhuma proeza com \"" + busca.trim() + "\"." : "Nenhuma proeza cabe aqui." })]); return; }
      if (!o.grupos) { U.trocar(lista, [grade(o.rotulo, defs)]); return; }
      var at = o.grupos();
      var porAtributo = function (a) {
        var seus = defs.filter(function (d) { return d.atributo === a; });
        return seus.length ? el("section.hda-seletor__grupo", { "aria-label": T().nomeAtributo(a) }, [
          el("h4.hda-seletor__atributo", {}, [T().glifo(a), el("span", { texto: T().nomeAtributo(a) + " " + at[a] })]), grade("Proezas de " + T().nomeAtributo(a), seus),
        ]) : null;
      };
      var emDestaque = M().ATRIBUTOS.filter(function (a) { return at[a] > 2; }).sort(function (a, b) { return at[b] - at[a]; }).map(porAtributo).filter(Boolean);
      var outros = M().ATRIBUTOS.filter(function (a) { return at[a] <= 2; }).map(porAtributo).filter(Boolean);
      U.trocar(lista, emDestaque.concat(outros.length ? [el("details.hda-seletor__outros", { open: !!q || soltos || !emDestaque.length, ontoggle: function (ev) { if (!M().chaveDe(busca)) soltos = ev.target.open; } }, [
        el("summary", { texto: "Fora dos destaques: precisa do mestre" }), el("div.hda-seletor__lista", {}, outros),
      ])] : []));
    }
    pintar();
    return { no: el("div.hda-seletor", {}, [campo, lista]), pintar: pintar };
  }

  function escolherProeza(ctx, atributo, opcoes) {
    var o = opcoes || {};
    var info = { chave: "", especificacao: "" };
    var corpo = el("div.pilha");
    var disponiveis = [];
    /* Sempre a ficha de agora (nunca a da abertura da janela). */
    function atual() { return ctx.ficha.hda; }
    function juntar() {
      var vistas = {}, b = atual();
      disponiveis = K().PROEZAS.concat(Object.keys(b.proezasHomebrew || {}).map(function (k) { return b.proezasHomebrew[k]; }), HH() ? HH().daBiblioteca("proeza") : [])
        .filter(function (d) { if (d.atributo !== atributo || vistas[d.chave]) return false; vistas[d.chave] = true; return true; });
    }
    juntar();
    /* Na criação, a que não cabe nos espaços livres diz isso antes. */
    function criando() { return !atual().criacao.concluida && (!o.origem || o.origem === "criacao"); }
    function livres() { return R().espacos(atual())[atributo].livres; }
    var detalhe = el("div.pilha");
    var seletor = seletorDeProezas({
      rotulo: "Proezas de " + T().nomeAtributo(atributo),
      candidatas: function () { return disponiveis; },
      valor: function () { return info.chave; },
      impedimento: function (d) {
        if (R().temProeza(atual(), d.chave) && !d.especificar) return "Já está na ficha";
        return criando() && M().custoDaProeza(d) > livres() ? "Precisa de 2 espaços livres" : "";
      },
      aoEscolher: function (d) { info.chave = d.chave; seletor.pintar(); detalhar(); },
    });
    function detalhar() {
      var escolhida = disponiveis.filter(function (d) { return d.chave === info.chave; })[0];
      U.trocar(detalhe, [
        escolhida && escolhida.especificar ? UI().campo({ rotulo: "Especificar: " + (escolhida.especificacao || "o quê"), valor: info.especificacao, limite: 200, aoDigitar: true, aoMudar: function (v) { info.especificacao = v; } }) : null,
        escolhida && escolhida.chave === "mago" ? el("p.t-mini", { texto: "Mago: escolha a escola e o foco na etapa de magia (ou na aba Equipamento e magia)." }) : null,
      ]);
      /* O campo nasce depois da lista: quem escolheu precisa vê-lo. */
      if (detalhe.firstChild && detalhe.scrollIntoView) detalhe.scrollIntoView({ block: "nearest" });
    }
    U.trocar(corpo, [
      criando() ? el("p.hda-dica", { role: "status", texto: livres() + (livres() === 1 ? " espaço livre" : " espaços livres") + " em " + T().nomeAtributo(atributo) + "." }) : null,
      seletor.no, detalhe,
    ]);
    UI().modal({ titulo: "Proeza de " + T().nomeAtributo(atributo), classe: T().classeTema(), largo: true, conteudo: [corpo], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Acrescentar", classe: "r-botao--principal", aoClicar: function (f) {
      var d = disponiveis.filter(function (z) { return z.chave === info.chave; })[0];
      if (!d) { UI().avisoAtencao("Escolha uma proeza."); return; }
      if (!T().podeGravar(ctx)) return;
      if (d.especificar && !info.especificacao.trim()) { UI().avisoAtencao("Falta especificar " + d.nome + "."); return; }
      /* Da biblioteca: a cópia (chave versionada) vai junto da escolha. */
      var copia = d.homebrew && !(ctx.ficha.hda.proezasHomebrew || {})[d.chave] && HH() ? HH().copiarProeza({}, d) : null;
      var origem = d.homebrew ? "homebrew" : (o.origem || (ctx.ficha.hda.criacao.concluida ? "manual" : "criacao"));
      var r = R().acrescentarProeza(ctx.ficha.hda, { id: "p" + U.uuid().slice(0, 8), chave: copia ? copia.chave : d.chave, copia: copia, especificacao: info.especificacao, origem: origem, atributo: atributo });
      if (!r.ok) { UI().avisoAtencao(r.motivo); return; }
      var b2 = r.bloco;
      if (d.chave === "mago" && info.especificacao && !b2.magia.escola) { var esc = K().ESCOLAS.filter(function (z) { return M().chaveDe(z.nome) === M().chaveDe(info.especificacao); })[0]; if (esc) b2.magia.escola = esc.chave; }
      ctx.ficha.hda = R().normalizar(b2);
      ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]); f();
    } }] });
    /* No toque, o foco na busca abriria o teclado por cima da lista. */
    if (global.matchMedia && global.matchMedia("(pointer: coarse)").matches) { var p1 = seletor.no.querySelector(".hda-opcao-proeza:not([disabled])"); if (p1) p1.focus({ preventScroll: true }); }
    comBiblioteca(function () { juntar(); seletor.pintar(); });
  }

  /* ===============================================================
     ABA EQUIPAMENTO E MAGIA
     =============================================================== */
  var ROTULO_ITEM = { arma: "Arma", armadura: "Armadura", capacete: "Capacete", ferramenta: "Objeto (+bônus)", narrativo: "Objeto narrativo", pocao: "Poção", especial: "Objeto especial", temporario: "Temporário", foco: "Foco" };

  function abaEquipamento(ctx) {
    var b = ctx.ficha.hda;
    var edicao = ctx.podeEditar() && ctx.emEdicao();
    var podeMudar = ctx.podeEditar();
    var itens = b.equipamento;
    var em = function (lugares) { return itens.filter(function (it) { return lugares.indexOf(R().lugarDoItem(it)) >= 0; }); };
    var emUso = em(["uso"]), mochila = em(["mochila"]), pocoes = em(["pocao"]), fora = em(["fora", "usada"]);
    function grupo(titulo, lista, dica) {
      if (!lista.length) return null;
      return el("section.hda-grupo-itens", {}, [tituloDeSecao(titulo, dica ? [el("span.hda-dica", { texto: dica })] : null), el("div.hda-itens", {}, lista.map(function (it) { return cartaoItem(ctx, it, edicao, podeMudar); }))]);
    }
    return secao("hda-equipamento", [
      T().painel("Equipamento", [
        itens.length ? null : T().nada("A mochila está vazia." + (podeMudar && !edicao ? " Para pôr uma arma, uma ferramenta ou um objeto, ative o modo Edição." : "")),
        grupo("Em uso", emUso, emUso.some(function (it) { return it.tipo !== "narrativo"; }) ? "Contam nos testes." : ""),
        grupo("Poções", pocoes),
        grupo("Na mochila", mochila),
        grupo("Fora de alcance", fora, "Usados, perdidos ou longe."),
        edicao ? el("div.hda-acrescentar", {}, [
          T().botao("+ Arma ou armadura do livro", function () { itemDoCatalogo(ctx); }),
          T().botao("+ Objeto", function () { editarItem(ctx, null); }),
          T().botao("+ Objeto especial do livro", function () { objetoEspecial(ctx); }),
          global.RAMAHomebrewFicha ? T().botao("+ Do Homebrew", function () { doHomebrew(ctx); }) : null,
        ]) : podeMudar && itens.length ? el("p.hda-dica", { texto: "Para acrescentar ou editar objetos, ative o modo Edição." }) : null,
      ], { classe: "hda-equipamento__coluna" }),
      painelMagia(ctx, edicao),
    ]);
  }

  /* Objetos do Homebrew (os seus e os públicos): o seletor comum mostra o
     que entra; a ficha recebe a cópia, com a origem. */
  function doHomebrew(ctx) {
    global.RAMAHomebrewFicha.abrir(ctx, { sistema: "hda", grupo: "item", aoAdicionarItem: function (objeto, h) {
      var b = ctx.ficha.hda;
      var it = Object.assign({}, objeto, { id: "i" + U.uuid().slice(0, 8), origem: "homebrew", homebrewId: h && h.id ? String(h.id) : "" });
      delete it.origemHomebrewId;
      b.equipamento.push(it);
      ctx.ficha.hda = R().normalizar(b);
      ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]);
      return true;
    } });
  }

  function bonusDoItem(it) {
    var out = [];
    R().efeitosDoItem(it).forEach(function (e) {
      if (e.tipo === "bonus") out.push({ t: T().sinal(e.valor) + (e.em === "reacoes" ? " em reações" : "") + (e.acoes ? " em " + e.acoes.map(T().nomeAcao).join(", ") : e.atributos ? " em " + e.atributos.map(T().nomeAtributo).join(", ") : e.escopo ? " em ações " + e.escopo + "s" : ""), cond: e.aplicacao === "condicional" ? (e.condicao || "uso apropriado") : "" });
      if (e.tipo === "automatico") out.push({ t: e.valor + " sucesso automático" + (e.acoes ? " em " + e.acoes.map(T().nomeAcao).join(", ") : ""), cond: "" });
      if (e.tipo === "protecao") out.push({ t: "−" + e.reduz + " de dano", cond: "" });
      if (e.tipo === "limiar") out.push({ t: "sucesso em " + (e.modo === "facilita" ? "3+" : "5+") + (e.acoes ? " em " + e.acoes.map(T().nomeAcao).join(", ") : ""), cond: e.condicao || "" });
    });
    (it.efeitos || []).forEach(function (e) { if (e.tipo === "saude" && e.valor) out.push({ t: T().sinal(e.valor) + " de saúde em uso", cond: "" }); });
    var arm = (K().ARMADURA_POR_CHAVE || {})[it.chave];
    if (arm && arm.protecao) out.push({ t: "protege " + T().emNiveis(arm.protecao) + " por ataque", cond: "" });
    return out;
  }

  /* Muda o objeto de lugar. Se a saúde máxima muda junto, a tela diz: o
     dano marcado fica como estava. */
  function moverItem(ctx, it, lugar) {
    var antes = R().capacidade(ctx.ficha.hda).total;
    R().porItem(it, lugar);
    var depois = R().capacidade(ctx.ficha.hda).total, dano = ctx.ficha.hda.estado.dano;
    ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]); seguirTeclado();
    if (antes !== depois) UI().aviso("Saúde máxima: " + antes + " → " + depois + (dano ? ". O dano marcado continua o mesmo." : "."));
  }

  function cartaoItem(ctx, it, edicao, podeMudar) {
    var lugar = R().lugarDoItem(it);
    var bonus = bonusDoItem(it);
    var dela = it.proeza ? R().defProeza(ctx.ficha.hda, it.proeza) : null;
    if (dela) bonus.push({ t: "Dá a proeza " + dela.nome, cond: R().proezaDoItem(ctx.ficha.hda, it) ? "usando " + it.nome + " de forma apropriada" : "você já a tem: não soma", solta: true });
    var origemChave = "pocao:" + it.id;
    var usar = it.pocao && !it.pocao.consumida && it.disponivel && podeJogar(ctx);
    /* Presa a um teste ainda aberto: diz qual e leva até ele. */
    var emTeste = it.pocao && !it.pocao.consumida && it.disponivel && J().estado(ctx) ? MS().pocaoDisponivel(J().estado(ctx), ctx.ficha.hda, it.id).emUso : null;
    var stPN = PN().estadoDe(ctx), aberto = emTeste && stPN.etapa === "resolucao" && stPN.resolucaoId === emTeste.id && stPN.origem === origemChave;
    var preparando = stPN.etapa === "preparo" && stPN.origem === origemChave;
    return el("article.hda-item-cartao" + (!it.disponivel || (it.pocao && it.pocao.consumida) ? ".hda-item-cartao--fora" : "") + (it.equipado && it.disponivel ? ".hda-item-cartao--em-uso" : ""), { dataset: { item: it.id, tipo: it.tipo } }, [
      el("div.hda-item-cartao__corpo", {}, [
      el("header.hda-item-cartao__topo", {}, [
        el("h4.hda-item-cartao__nome", { texto: it.nome }),
        el("span.hda-dica", { texto: (ROTULO_ITEM[it.tipo] || it.tipo) + (it.origem === "criacao" ? " · da criação" : it.origem === "homebrew" ? " · Homebrew" : "") + (it.expira ? { cena: " · até o fim da cena", historia: " · até o fim da história" }[it.expira.tipo] || "" : "") }),
      ]),
      it.pocao ? el("p.hda-item-cartao__linha", { texto: "Nível " + it.pocao.nivel + " · Teimosia " + it.pocao.teimosia + (it.pocao.preparador ? " · feita por " + it.pocao.preparador : "") + (it.pocao.consumida ? " · usada" : "") }) : null,
      it.pocao && it.pocao.efeito ? el("p.hda-item-cartao__linha", { texto: it.pocao.efeito }) : null,
      bonus.length ? el("ul.hda-item-cartao__bonus", {}, bonus.map(function (z) { return el("li", {}, [el("strong", { texto: z.t }), z.cond ? el("span", { title: "Só quando: " + z.cond, texto: /^usando .* de forma apropriada$/.test(z.cond) ? " no uso apropriado" : z.solta ? " (" + z.cond + ")" : " se " + z.cond }) : null]); })) : null,
      it.notas ? (it.notas.length > 160 ? el("details.hda-item-cartao__notas", {}, [el("summary", { texto: "Notas" }), el("p", { texto: it.notas })]) : el("p.hda-dica", { texto: it.notas })) : null,
      emTeste && !aberto ? el("p.hda-item-cartao__reserva", { role: "status", texto: "Reservada: há um teste aberto com esta poção. Ela volta à bolsa se o teste for cancelado." }) : null,
      ]),
      /* A ação diz o que ACONTECE; o estado é o grupo em que o objeto está. */
      el("div.hda-item-cartao__acoes", {}, [
        usar && emTeste && !aberto ? T().botao("Ir para o teste", function () { PN().acompanhar(ctx, api(ctx), emTeste.id, origemChave); }, { classe: "r-botao--principal", dataset: { foco: "item:" + it.id + ":teste" } }) : null,
        usar && !emTeste && !preparando ? T().botao("Usar a poção", function () { PN().iniciar(ctx, api(ctx), { pocao: it.id, origem: origemChave }); }, { rotulo: "Usar a poção " + it.nome, dataset: { foco: "item:" + it.id + ":usar" } }) : null,
        podeMudar && (lugar === "uso" || lugar === "mochila") ? T().botao(lugar === "uso" ? "Guardar" : "Pôr em uso", function () { moverItem(ctx, it, lugar === "uso" ? "mochila" : "uso"); }, { rotulo: (lugar === "uso" ? "Guardar na mochila: " : "Pôr em uso: ") + it.nome, classe: lugar === "uso" ? "r-botao--fantasma" : "", dataset: { foco: "item:" + it.id + ":uso" } }) : null,
        podeMudar && lugar === "fora" ? T().botao("Está de volta", function () { moverItem(ctx, it, it.pocao ? "pocao" : "mochila"); }, { rotulo: it.nome + (it.pocao ? " está de volta, entre as poções" : " está de volta, na mochila"), dataset: { foco: "item:" + it.id + ":uso" } }) : null,
      ]),
      /* Mudar o objeto em si é outra coisa: fica numa linha à parte. */
      edicao ? el("div.hda-item-cartao__edicao", {}, [
        T().botao("Editar", function () { editarItem(ctx, it); }, { rotulo: "Editar " + it.nome }),
        it.disponivel ? T().botao("Ficou para trás", function () { moverItem(ctx, it, "fora"); }, { rotulo: it.nome + " ficou para trás: não conta nos testes", motivo: emTeste ? "Há um teste aberto com esta poção." : "", dataset: { foco: "item:" + it.id + ":fora" } }) : null,
        T().botao("Tirar", function () { UI().confirmar({ titulo: "Tirar " + it.nome + "?", texto: "O objeto sai da ficha." }).then(function (ok) { if (!ok || !T().podeGravar(ctx)) return; ctx.ficha.hda.equipamento = ctx.ficha.hda.equipamento.filter(function (z) { return z.id !== it.id; }); ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]); }); }, { classe: "r-botao--fantasma", rotulo: "Tirar " + it.nome }),
      ]) : null,
      PN().desenhar(ctx, api(ctx), origemChave),
    ]);
  }

  /* A linha da tabela de armas (p. 77): bônus na ação e na reação, mãos e alcance. */
  function descArma(a) {
    return (a.acao ? "+" + a.acao + " em " + a.acoes.map(T().nomeAcao).join(", ") : "sem bônus no ataque") + (a.reacao ? " · +" + a.reacao + " na reação contra atacar" : "") + " · " + (a.maos === 2 ? "duas mãos" : "uma mão") + (a.alcance ? " · alcance " + a.alcance : "");
  }

  function itemDoCatalogo(ctx) {
    var lista = K().ARMAS.map(function (a) { return { tipo: "arma", d: a }; }).concat(K().ARMADURAS.map(function (a) { return { tipo: a.tipo, d: a }; }));
    var info = { chave: lista[0].d.chave };
    UI().modal({ titulo: "Arma ou armadura (p. 77–78)", classe: T().classeTema(), conteudo: [
      UI().campo({ rotulo: "Do livro", tipo: "selecao", valor: info.chave, opcoes: lista.map(function (x) { return { valor: x.d.chave, rotulo: x.d.nome + " — " + (x.d.resumo || descArma(x.d)) }; }), aoMudar: function (v) { info.chave = v; } }),
    ], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Acrescentar", classe: "r-botao--principal", aoClicar: function (f) {
      if (!T().podeGravar(ctx)) return;
      var x = lista.filter(function (z) { return z.d.chave === info.chave; })[0];
      ctx.ficha.hda.equipamento.push(R().normalizarItem({ id: "i" + U.uuid().slice(0, 8), nome: x.d.nome, chave: x.d.chave, tipo: x.tipo, origem: "catalogo" }, 0));
      ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]); f();
    } }] });
  }

  function objetoEspecial(ctx) {
    var info = { chave: K().OBJETOS[0].chave };
    UI().modal({ titulo: "Objeto especial (p. 194–199)", classe: T().classeTema(), conteudo: [
      UI().campo({ rotulo: "Objeto", tipo: "selecao", valor: info.chave, opcoes: K().OBJETOS.map(function (o) { return { valor: o.chave, rotulo: o.nome + " — " + o.resumo.slice(0, 70) }; }), aoMudar: function (v) { info.chave = v; } }),
      el("p.t-mini", { texto: "Os efeitos com número entram na ficha; as proezas do objeto aparecem nas notas (o mestre decide quando valem)." }),
    ], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Acrescentar", classe: "r-botao--principal", aoClicar: function (f) {
      if (!T().podeGravar(ctx)) return;
      var o = K().OBJETOS.filter(function (z) { return z.chave === info.chave; })[0];
      var efeitos = (o.efeitos || []).filter(function (e) { return e.tipo !== "atributo"; });
      ctx.ficha.hda.equipamento.push(R().normalizarItem({ id: "i" + U.uuid().slice(0, 8), nome: o.nome, chave: o.chave, tipo: "especial", origem: "catalogo", efeitos: efeitos,
        notas: o.resumo + (o.proezas.length ? " Proezas: " + o.proezas.map(function (p) { var d = R().defProeza(ctx.ficha.hda, p.proeza); return d ? d.nome : p.proeza; }).join(", ") + "." : "") + " (p. " + o.pagina + ")" }, 0));
      ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]); f();
    } }] });
  }

  /* O que a janela de cada registro edita: o resto (a poção usada, o que
     está em uso, a origem) é da ficha e nunca volta pela janela. */
  var CAMPOS_DO_ITEM = ["nome", "tipo", "atributo", "bonus", "automaticos", "acoes", "notas"];
  var CAMPOS_DO_ENCANTAMENTO = ["nome", "nivel", "efeito"];
  var ROTULO_CAMPO = { nome: "Nome", tipo: "Tipo", atributo: "Atributo", bonus: "Bônus em dados", automaticos: "Sucessos automáticos", acoes: "Ações", notas: "Notas", nivel: "Nível", efeito: "Efeito" };

  /* Uma janela de edição sobre um registro vivo da ficha.
     o: { titulo, novo, abertura, campos, lista(b) → a lista na ficha,
          normalizar(x, i), corpo(x, redesenhar) → os campos,
          valor(campo, v) → o texto de um valor, semNome, oQue, regioes } */
  function janelaDeEdicao(ctx, o) {
    var x = R().copiar(o.abertura), abertura = R().copiar(o.abertura);
    var recado = null;                 /* { tipo: "conflito" | "sumiu", … } */
    var guardando = false;
    var corpo = el("div.pilha");
    function regravar(registro) {
      var lst = o.lista(ctx.ficha.hda);
      if (registro.novo) lst.push(o.normalizar(registro.valor, lst.length));
      else lst.forEach(function (z, i) { if (z.id === registro.valor.id) lst[i] = o.normalizar(registro.valor, i); });
      ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]);
    }
    function comoNovo() { return { novo: true, valor: Object.assign({}, x, { id: o.idNovo(), origem: "manual" }) }; }
    function aviso() {
      if (!recado) return null;
      if (recado.tipo === "sumiu") return el("div.hda-conflito", { role: "alert" }, [
        el("p.hda-conflito__titulo", { texto: "“" + abertura.nome + "” saiu da ficha enquanto você editava" }),
        el("p", { texto: "Tiraram em outro lugar. Nada foi gravado, e o que você escreveu continua aqui." }),
        el("div.faixa", {}, [T().botao("Acrescentar como " + o.oQue + " novo", function () {
          if (!T().podeGravar(ctx)) return;
          regravar(comoNovo()); m.fechar();
        })]),
      ]);
      return el("div.hda-conflito", { role: "alert" }, [
        el("p.hda-conflito__titulo", { texto: "Mudou em outro lugar enquanto você editava" }),
        el("p", { texto: "O resto do que você mudou está pronto para guardar. Escolha o que fica:" }),
      ].concat(recado.conflitos.map(function (c) {
        var texto = c.campo === "notas" || c.campo === "efeito";
        function resolver(v) { x[c.campo] = v; abertura[c.campo] = c.de; recado.conflitos = recado.conflitos.filter(function (z) { return z !== c; }); if (!recado.conflitos.length) recado = null; desenhar(); }
        return el("div.hda-conflito__campo", { dataset: { campo: c.campo } }, [
          el("p", {}, [el("strong", { texto: ROTULO_CAMPO[c.campo] + ": " }), el("span", { texto: "na ficha agora “" + o.valor(c.campo, c.de) + "”; você escreveu “" + o.valor(c.campo, c.meu) + "”." })]),
          el("div.faixa", {}, [
            T().botao("Ficar com o meu", function () { resolver(c.meu); }),
            T().botao("Usar o da ficha", function () { resolver(c.de); }),
            texto && c.de && c.meu ? T().botao("Juntar os dois", function () { resolver(String(c.de) + "\n" + String(c.meu)); }) : null,
          ]),
        ]);
      })));
    }
    function desenhar() { U.trocar(corpo, [aviso()].concat(o.corpo(x, desenhar))); }
    async function guardar(fechar) {
      if (guardando) return;
      if (!String(x.nome || "").trim()) { UI().avisoAtencao(o.semNome); return; }
      if (recado && recado.conflitos) { UI().avisoAtencao("Escolha antes o que fica em cada campo que mudou."); return; }
      guardando = true;
      try {
        if (!o.novo) await T().fichaFresca();
        if (!T().podeGravar(ctx)) return;
        if (o.novo) { regravar(comoNovo()); fechar(); return; }
        var agora = o.lista(ctx.ficha.hda).filter(function (z) { return z.id === abertura.id; })[0];
        if (!agora) { recado = { tipo: "sumiu" }; desenhar(); return; }
        var r = T().conciliarEdicao(abertura, x, agora, o.campos);
        if (r.conflitos.length) { recado = { tipo: "conflito", conflitos: r.conflitos }; desenhar(); return; }
        if (r.mudou) regravar({ valor: r.registro });
        fechar();
      } finally { guardando = false; }
    }
    var m = UI().modal({ titulo: o.titulo, classe: T().classeTema(), largo: !!o.largo, conteudo: [corpo], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Guardar", classe: "r-botao--principal", aoClicar: guardar }] });
    desenhar();
    return m;
  }

  function editarItem(ctx, it) {
    var COM_BONUS = ["ferramenta", "especial", "temporario"];
    return janelaDeEdicao(ctx, {
      titulo: it ? "Editar " + it.nome : "Novo objeto", novo: !it, largo: true, oQue: "objeto", semNome: "Dê um nome ao objeto.",
      abertura: it || { nome: "", tipo: "ferramenta", atributo: "", bonus: 1, automaticos: 0, acoes: [], notas: "" },
      campos: CAMPOS_DO_ITEM, lista: function (b) { return b.equipamento; }, normalizar: R().normalizarItem, idNovo: function () { return "i" + U.uuid().slice(0, 8); },
      valor: function (k, v) { return k === "tipo" ? ROTULO_ITEM[v] || v : k === "atributo" ? (v ? T().nomeAtributo(v) : "nenhum") : k === "bonus" ? T().sinal(v) : String(v == null || v === "" ? "vazio" : v); },
      corpo: function (x, desenhar) {
        var comBonus = COM_BONUS.indexOf(x.tipo) >= 0;
        return [
          UI().campo({ rotulo: "Nome", valor: x.nome, limite: 120, aoDigitar: true, aoMudar: function (v) { x.nome = v; } }),
          UI().campo({ rotulo: "Tipo", tipo: "selecao", valor: x.tipo, opcoes: ["ferramenta", "narrativo", "especial", "foco"].map(function (k) { return { valor: k, rotulo: ROTULO_ITEM[k] }; }).concat(["arma", "armadura", "capacete", "pocao", "temporario"].indexOf(x.tipo) >= 0 ? [{ valor: x.tipo, rotulo: ROTULO_ITEM[x.tipo] }] : []), aoMudar: function (v) { x.tipo = v; desenhar(); } }),
          comBonus ? el("div.faixa", {}, [
            UI().campo({ rotulo: "Bônus em dados", tipo: "selecao", valor: String(x.bonus || 0), opcoes: [-2, -1, 0, 1, 2, 3].map(function (n) { return { valor: String(n), rotulo: T().sinal(n) }; }), aoMudar: function (v) { x.bonus = U.inteiro(v, 0); } }),
            UI().campo({ rotulo: "Sucessos automáticos", tipo: "selecao", valor: String(x.automaticos || 0), opcoes: [0, 1, 2, 3].map(function (n) { return { valor: String(n), rotulo: String(n) }; }), aoMudar: function (v) { x.automaticos = U.inteiro(v, 0); } }),
            UI().campo({ rotulo: "Atributo (se não escolher ações)", tipo: "selecao", valor: x.atributo || "", opcoes: [{ valor: "", rotulo: "—" }].concat(M().ATRIBUTOS.map(function (a) { return { valor: a, rotulo: T().nomeAtributo(a) }; })), aoMudar: function (v) { x.atributo = v; } }),
          ]) : null,
          comBonus ? el("fieldset.hda-acoes-item", {}, [el("legend", { texto: "Ações em que ajuda (uso apropriado)" })].concat(K().ACOES.map(function (a) {
            return el("label.hda-cond", {}, [el("input", { type: "checkbox", checked: x.acoes.indexOf(a.chave) >= 0, onchange: function (ev) { if (ev.target.checked) x.acoes = x.acoes.concat([a.chave]); else x.acoes = x.acoes.filter(function (k) { return k !== a.chave; }); } }), el("span", { texto: a.nome })]);
          }))) : null,
          UI().campo({ rotulo: "Notas", tipo: "area", linhas: 2, valor: x.notas, limite: 400, aoDigitar: true, aoMudar: function (v) { x.notas = v; } }),
        ];
      },
    });
  }

  /* A magia se adapta à personagem: sem Mago, só a explicação; com
     Mago, a escola, o foco, os encantamentos guardados (cada um conjura
     sem preencher nada de novo) e o improviso. */
  function painelMagia(ctx, edicao) {
    var b = ctx.ficha.hda;
    var d = R().derivados(b);
    var pode = podeJogar(ctx);
    if (!d.magia.mago && !b.magia.encantamentos.length) {
      return T().painel("Magia", el("p.hda-dica", { texto: "Conjurar encantamentos exige a proeza Mago (Teimosia, p. 54). Proezas mágicas sozinhas não liberam a conjuração geral." }), { classe: "hda-magia hda-magia--sem" });
    }
    var esc = (K().ESCOLA_POR_CHAVE || {})[b.magia.escola];
    var motivo = !d.magia.podeConjurar ? (!d.magia.mago ? "Exige Mago." : "Sem o foco.") : "";
    var focoAMao = !!b.magia.foco.disponivel;
    return T().painel("Magia", [
      el("div.hda-escola", {}, [
        el("h3.hda-escola__nome", { texto: esc ? "Escola " + esc.nome : "Escola não escolhida" }),
        esc ? el("p.hda-dica", { texto: esc.resumo }) : null,
        esc ? el("p.hda-dica", { texto: "Estados da escola: " + esc.estados.map(T().nomeEstado).join(", ") + " · oposta: " + (esc.oposta ? ((K().ESCOLA_POR_CHAVE || {})[esc.oposta] || {}).nome : "—") + " (dano em dobro entre opostas) · p.\u00a0" + esc.pagina }) : null,
        el("div.hda-escola__foco" + (d.magia.focoDisponivel ? "" : ".hda-escola__foco--sem"), {}, [
          el("p", {}, [el("span.hda-dica", { texto: "Foco " }), el("strong", { texto: b.magia.foco.nome || "sem nome" }), el("span", { texto: d.magia.focoDisponivel ? ", à mão" : ": fora de alcance. Sem ele, o mago não conjura." })]),
          ctx.podeEditar() ? T().botao(focoAMao ? "Ficou sem o foco" : "Está à mão de novo", function () { b.magia.foco.disponivel = !focoAMao; ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]); }, { classe: focoAMao ? "r-botao--fantasma" : "", dataset: { foco: "magia:foco" } }) : null,
        ]),
        edicao ? el("div.faixa", {}, [
          UI().campo({ rotulo: "Escola", tipo: "selecao", valor: b.magia.escola, opcoes: [{ valor: "", rotulo: "—" }].concat(K().ESCOLAS.map(function (z) { return { valor: z.chave, rotulo: z.nome }; })), aoMudar: function (v) { b.magia.escola = v; ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]); } }),
          UI().campo({ rotulo: "Foco", valor: b.magia.foco.nome, limite: 120, aoMudar: function (v) { b.magia.foco.nome = v; ctx.alterou(); } }),
        ]) : null,
      ]),
      el("div.hda-lista.hda-magia__acoes", {}, [
        pode ? PN().atalho("Improvisar um encantamento", function () { PN().iniciar(ctx, api(ctx), { acao: "conjurar", origem: "magia" }); }, { motivo: motivo, foco: "magia:improvisar" }) : null,
        pode && d.magia.mago ? PN().atalho("Preparar uma poção", function () { PN().iniciar(ctx, api(ctx), { preparaPocao: true, origem: "magia" }); }, { foco: "magia:preparar" }) : null,
      ]),
      PN().desenhar(ctx, api(ctx), "magia"),
      tituloDeSecao("Encantamentos guardados"),
      b.magia.encantamentos.length ? el("div.hda-encantamentos", {}, b.magia.encantamentos.map(function (m) {
        var origem = "enc:" + m.id;
        var stE = PN().estadoDe(ctx), aqui = stE.origem === origem && /^(preparo|resolucao)$/.test(stE.etapa);
        return el("article.hda-item-cartao.hda-encantamento", { dataset: { encantamento: m.id } }, [
          el("div.hda-item-cartao__corpo", {}, [
            el("header.hda-item-cartao__topo", {}, [
              el("h4.hda-item-cartao__nome", { texto: m.nome }),
              el("span.hda-dica", { texto: "nível " + m.nivel }),
            ]),
            el("p.hda-dica", { texto: "Dificuldade " + m.nivel + " · " + (m.nivel ? "custo " + T().emNiveis(m.nivel) + " de saúde" : "sem custo") }),
            m.efeito ? el("p", { texto: m.efeito }) : null,
          ]),
          el("div.hda-item-cartao__acoes", {}, [
            pode && !aqui ? T().botao("Conjurar", function () { PN().iniciar(ctx, api(ctx), { encantamento: m, origem: origem }); }, { rotulo: "Conjurar " + m.nome, motivo: motivo, dataset: { foco: "enc:" + m.id + ":conjurar" } }) : null,
            edicao ? T().botao("Editar", function () { editarEncantamento(ctx, m); }) : null,
            edicao ? T().botao("Tirar", function () { UI().confirmar({ titulo: "Tirar " + m.nome + "?", texto: "O encantamento sai dos guardados. Dá para improvisar um igual na hora." }).then(function (ok) { if (!ok || !T().podeGravar(ctx)) return; var mg = ctx.ficha.hda.magia; mg.encantamentos = mg.encantamentos.filter(function (z) { return z.id !== m.id; }); ctx.alterou(); ctx.atualizar(["conteudo"]); }); }, { classe: "r-botao--fantasma" }) : null,
          ]),
          PN().desenhar(ctx, api(ctx), origem),
        ]);
      })) : T().nada("Nenhum. Encantamentos são improvisados na hora; guarde aqui os que você usa sempre."),
      ctx.podeEditar() ? T().botao("+ Guardar um encantamento", function () { editarEncantamento(ctx, null); }) : null,
      UI().recolhivel({ titulo: "Níveis e modificadores (p. 82–86)", classe: "hda-recolhivel", conteudo: el("ul.hda-regra__lista", {}, (K().NIVEIS_DE_ENCANTAMENTO || []).map(function (n) { return el("li", { texto: "Nível " + n.nivel + ": " + n.resumo }); }).concat((K().MODIFICADORES_DE_ENCANTAMENTO || []).map(function (m) { return el("li", { texto: m.nome + ": " + m.resumo }); }))) }),
    ], { classe: "hda-magia" });
  }

  function editarEncantamento(ctx, m) {
    return janelaDeEdicao(ctx, {
      titulo: m ? "Editar encantamento" : "Guardar um encantamento", novo: !m, oQue: "encantamento", semNome: "Dê um nome.",
      abertura: m || { nome: "", nivel: 1, efeito: "", escola: ctx.ficha.hda.magia.escola },
      campos: CAMPOS_DO_ENCANTAMENTO, lista: function (b) { return b.magia.encantamentos; }, normalizar: R().normalizarEncantamento, idNovo: function () { return "m" + U.uuid().slice(0, 8); },
      valor: function (k, v) { return String(v == null || v === "" ? "vazio" : v); },
      corpo: function (x, desenhar) {
        return [
          UI().campo({ rotulo: "Nome", valor: x.nome, limite: 120, aoDigitar: true, aoMudar: function (v) { x.nome = v; } }),
          RL().seletorDeNivel(x.nivel, function (n) { x.nivel = n; desenhar(); }, { foco: "encantamento:nivel", rotulo: "Nível" }),
          UI().campo({ rotulo: "Efeito", tipo: "area", linhas: 3, valor: x.efeito, limite: 600, aoDigitar: true, aoMudar: function (v) { x.efeito = v; } }),
        ];
      },
    });
  }

  /* ===============================================================
     ABA PERSONAGEM E DIÁRIO
     =============================================================== */
  /* Biografia e diário são da pessoa; o registro mecânico fica na
     Experiência. Ler é o padrão; escrever: no modo Edição, ou o diário e
     as notas a qualquer hora (a sessão é quando se escreve neles). */
  function abaPersonagem(ctx) {
    var b = ctx.ficha.hda;
    var tl = telaDe(ctx);
    var edicao = ctx.emEdicao() && ctx.podeEditar();
    function campo(chave, rotulo, o) {
      o = o || {};
      var limite = (R().LIMITES_TEXTO || {})[chave] || 2000;
      var escrevendo = ctx.podeEditar() && (edicao || (o.aQualquerHora && tl.escrevendo[chave]));
      var texto = b[chave] || "";
      var botao = !edicao && o.aQualquerHora && ctx.podeEditar() ? el("button.r-botao.r-botao--mini" + (escrevendo ? ".r-botao--principal" : ""), { type: "button", dataset: { foco: "texto:" + chave + ":alternar" },
        texto: escrevendo ? "Pronto" : texto ? "Escrever mais" : "Escrever", onclick: function () {
          tl.escrevendo[chave] = !escrevendo; ctx.atualizar(["conteudo"]);
          /* Abrir leva o cursor ao fim do texto; Pronto devolve o foco ao botão. */
          if (!escrevendo) setTimeout(function () { var a = document.querySelector('textarea[data-foco="texto:' + chave + '"]'); if (a) { a.focus(); a.selectionStart = a.selectionEnd = a.value.length; } }, 0);
        } }) : null;
      return el("section.hda-texto-ficha" + (o.largo ? ".hda-texto-ficha--largo" : ""), { dataset: { campo: chave } }, [
        el("header.hda-texto-ficha__cabeca", {}, [el("h4.hda-texto-ficha__rotulo", { id: "hda-rot-" + chave, texto: rotulo }), botao]),
        escrevendo ? el("textarea.hda-texto-ficha__area", { "aria-labelledby": "hda-rot-" + chave, maxlength: String(limite), spellcheck: "true", dataset: { foco: "texto:" + chave },
          rows: String(Math.max(o.linhas || 2, Math.min(18, texto.split("\n").length + 1))), texto: texto, placeholder: o.dica || "",
          oninput: function (ev) { ctx.ficha.hda[chave] = String(ev.target.value || "").slice(0, limite); ctx.alterou(); var a = ev.target; if (a.scrollHeight > a.clientHeight) a.rows = Math.min(24, a.rows + 1); } })
          : texto ? el("p.hda-texto-ficha__texto", { texto: texto }) : el("p.hda-vazio", { texto: o.vazio || "Nada escrito ainda." }),
      ]);
    }
    return secao("hda-personagem", [
      el("section.r-painel.hda-personagem__diario.hda-caderno", { "aria-labelledby": "hda-diario-titulo" }, [el("div.hda-corpo", {}, [
        el("header.hda-caderno__topo", {}, [el("h3.hda-caderno__titulo", { id: "hda-diario-titulo", texto: "Diário de aventuras" }), T().figura("ficha/biscoito.svg", "hda-caderno__figura")]),
        T().figura("ficha/divisoria.webp", "hda-caderno__divisoria"),
        campo("diario", "Diário", { linhas: 6, largo: true, aQualquerHora: true, vazio: "O que aconteceu em cada sessão, nas palavras de quem joga.", dica: "Sessão 1 — …" }),
        campo("notas", "Lembretes da ficha", { linhas: 3, largo: true, aQualquerHora: true, vazio: "Recados curtos que vão junto com a folha: uma promessa, uma senha, uma dívida." }),
      ])]),
      T().painel("Quem é", [
        el("div.hda-personagem__grade", {}, [
          campo("conceito", "Conceito", { linhas: 2 }),
          campo("ocupacao", "Ocupação", { linhas: 1 }),
          campo("familia", "Família", { linhas: 2 }),
          campo("aparencia", "Aparência", { linhas: 3 }),
        ]),
        campo("historico", "Histórico", { linhas: 4, largo: true, vazio: "A biografia da personagem: de onde veio, o que quer." }),
        campo("conhecidos", "Personagens conhecidos", { linhas: 4, largo: true, aQualquerHora: true, vazio: "Quem ela conhece em Ooo." }),
        el("section.hda-texto-ficha.hda-texto-ficha--defeito", {}, [el("header.hda-texto-ficha__cabeca", {}, [el("h4.hda-texto-ficha__rotulo", { texto: "Defeito" })]), cartaoDefeito(ctx, null)]),
      ], { classe: "hda-personagem__identidade", acoes: ctx.podeEditar() && global.RAMARetratos ? [T().botao("Retratos", function () { global.RAMARetratos.abrir(ctx); }, { dataset: { foco: "personagem:retratos" } })] : null }),
      /* Quatro lugares guardam texto: aqui se diz qual é qual. */
      el("div.hda-personagem__onde", {}, [UI().recolhivel({ titulo: "Onde escrever cada coisa", classe: "hda-recolhivel", conteudo:
        el("dl.hda-onde", {}, [
          ["Biografia", "quem a personagem é e de onde veio. Muda pouco."],
          ["Diário de aventuras", "o que aconteceu em cada sessão, nas palavras de quem joga."],
          ["Lembretes da ficha", "recados curtos. Saem na página de diário da folha exportada (lá, “Notas”)."],
          ["Anotações", "pastas e textos soltos, a mesma ferramenta de todos os sistemas.", "anotacoes"],
          ["Experiência", "o registro mecânico: XP recebido, compras e o que a mesa fez. Ninguém escreve nele à mão.", "evolucao"],
        ].map(function (z) {
          return el("div.hda-onde__linha", {}, [el("dt", {}, [z[2] ? el("button.r-link", { type: "button", texto: z[0], onclick: function () { ctx.irParaAba(z[2]); } }) : el("span", { texto: z[0] })]), el("dd", { texto: z[1] })]);
        })) }),
      ]),
      el("p.hda-credito", {}, [el("img.hda-credito__logo", { src: T().arte("ficha/logo.webp"), alt: "Hora de Aventura — Roleplaying Game", width: "120", height: "57", decoding: "async" }), el("span", { texto: "Arte do livro Hora de Aventura: Roleplaying Game (Nosolorol / RetroPunk). TM & © Cartoon Network 2017" })]),
    ]);
  }

  /* ===============================================================
     ABA EXPERIÊNCIA
     =============================================================== */
  var ROTULO_COMPRA = { phInstantaneo: "Ponto de Herói na hora", trocarProeza: "Trocar uma proeza", proezaPoderosa: "Normal → poderosa", novaProeza: "Nova proeza", atributo: "+1 num atributo em destaque", novoAtributo: "Novo atributo em destaque" };
  var EXPLICA_COMPRA = {
    trocarProeza: "Uma proeza sai e outra do mesmo porte entra (a que sai fica guardada para desfazer).",
    proezaPoderosa: "Uma proeza normal vira uma poderosa.",
    novaProeza: "Uma proeza normal a mais; fora de um atributo em destaque, o mestre aprova.",
    atributo: "Um atributo em destaque sobe 1 (mais dados e um espaço de proeza).",
    novoAtributo: "Um atributo sem destaque passa a 3, com uma proeza; o mestre aprova.",
  };
  function abaEvolucao(ctx) {
    var b = ctx.ficha.hda;
    var s = R().saldoXP(b);
    var pode = ctx.podeEditar();
    var campanha = J().modo(ctx) === "campanha";
    var at = R().atributosDaDefinicao(b);
    var temDestaque = M().ATRIBUTOS.some(function (a) { return at[a] > 2; });
    var temSemDestaque = M().ATRIBUTOS.some(function (a) { return at[a] <= 2; });
    var normais = R().proezasAtivas(b).filter(function (p) { var d = R().defProeza(b, p.chave); return d && !d.poderosa; });
    function requisito(k) {
      if (k === "atributo" && !temDestaque) return "Nenhum atributo em destaque.";
      if (k === "novoAtributo" && !temSemDestaque) return "Todos os atributos já estão em destaque.";
      if ((k === "trocarProeza" || k === "proezaPoderosa") && !R().proezasAtivas(b).length) return "Nenhuma proeza para trocar.";
      if (k === "proezaPoderosa" && !normais.length) return "Nenhuma proeza normal.";
      return "";
    }
    return secao("hda-evolucao", [
      el("section.hda-xp-cabeca", { "aria-label": "Saldo de experiência" }, [
        T().figura("ficha/medalha.svg", "hda-xp-cabeca__arte"),
        el("div.hda-xp-cabeca__texto", {}, [
          el("p.hda-xp-cabeca__saldo", {}, [el("strong", { texto: T().numero(s.saldo) }), " XP para gastar"]),
          el("p.hda-dica", { texto: "Recebidos " + T().numero(s.recebido) + " · gastos " + T().numero(s.gasto) + (campanha ? " · numa campanha, o mestre concede o XP da sessão pela Mesa de Ooo" : "") }),
        ]),
        pode && !campanha ? T().botao("+ XP recebido", function () { lancarXP(ctx); }) : null,
      ]),
      T().painel("Melhorias", [
        el("div.hda-melhorias__grade", {}, Object.keys(M().CUSTOS_XP).filter(function (k) { return k !== "phInstantaneo"; }).map(function (k) {
          var custo = M().CUSTOS_XP[k];
          var falta = s.saldo < custo ? (custo - s.saldo === 1 ? "Falta " : "Faltam ") + (custo - s.saldo) + " XP." : "";
          var req = requisito(k);
          var motivo = falta || req;
          return el("article.hda-melhoria" + (motivo ? ".hda-melhoria--indisponivel" : ".hda-melhoria--pronta"), { dataset: { melhoria: k } }, [
            el("span.hda-melhoria__custo", { texto: custo + " XP" }),
            el("div.hda-melhoria__texto", {}, [el("h4.hda-melhoria__nome", { texto: ROTULO_COMPRA[k] }), el("p", { texto: EXPLICA_COMPRA[k] })]),
            motivo ? el("p.hda-melhoria__motivo", { texto: motivo }) : el("p.hda-melhoria__ok", { texto: s.saldo - custo === 0 ? "Gasta tudo" : (s.saldo - custo === 1 ? "Sobra " : "Sobram ") + T().numero(s.saldo - custo) + " XP" }),
            pode && !motivo ? T().botao("Escolher", function () { comprar(ctx, k); }, { rotulo: "Escolher: " + ROTULO_COMPRA[k] + ", " + custo + " XP", dataset: { foco: "melhoria:" + k } }) : null,
          ]);
        })),
        el("p.hda-dica", { texto: "Um ponto de Herói na hora custa 2 XP: escolha \"Pagar com 2 XP\" nos pontos de Herói, no topo da ficha. Regras nas p. 92–93." }),
      ], { classe: "hda-melhorias" }),
      T().painel("Compras", [
        b.xp.compras.length ? el("div.hda-compras", {}, b.xp.compras.slice().reverse().map(function (c) {
          return el("article.hda-compra" + (c.desfeita ? ".hda-compra--desfeita" : ""), {}, [
            el("p", {}, [el("strong", { texto: ROTULO_COMPRA[c.tipo] }), el("span.hda-dica", { texto: " · " + c.custo + " XP" + (c.em ? " · " + String(c.em).slice(0, 10) : "") + (c.desfeita ? " · desfeita" : "") })]),
            el("p.hda-dica", { texto: descreverCompra(b, c) }),
            pode && !c.desfeita && c.tipo !== "phInstantaneo" ? T().botao("Desfazer", function () { desfazer(ctx, c); }, { classe: "r-botao--fantasma" }) : null,
          ]);
        })) : T().nada("Nenhuma compra ainda. Cada uma fica aqui, com o que mudou, e pode ser desfeita."),
      ]),
      UI().recolhivel({ titulo: "XP recebido (" + b.xp.lancamentos.length + ")", classe: "hda-recolhivel", conteudo: b.xp.lancamentos.length ? el("ul.hda-registro", {}, b.xp.lancamentos.slice().reverse().map(function (l) { return el("li", { texto: T().sinal(l.valor) + " XP" + (l.motivo ? " — " + l.motivo : "") + (l.em ? " (" + String(l.em).slice(0, 10) + ")" : "") }); })) : el("p.hda-vazio", { texto: "Nenhum lançamento." }) }),
      UI().recolhivel({ titulo: "Como se ganha XP (p. 90–92)", classe: "hda-recolhivel", conteudo: el("div.pilha", {}, [el("ul", {}, (K().XP && K().XP.criterios || []).map(function (c) { return el("li", { texto: c.nome + " (p. " + c.pagina + ")" }); })), el("p.t-mini", { texto: K().XP.resumoCriterios })]) }),
      UI().recolhivel({ titulo: "Registro da ficha (" + b.registro.length + ")", classe: "hda-recolhivel", conteudo: b.registro.length ? el("ol.hda-registro", {}, b.registro.slice().reverse().slice(0, 60).map(function (h) { return el("li", { texto: (h.em ? String(h.em).slice(0, 10) + " · " : "") + h.texto }); })) : el("p.hda-vazio", { texto: "Vazio." }) }),
      pode && ctx.emEdicao() && b.criacao.concluida && global.RAMAHdACriar ? T().painel("Criação", [
        el("p.hda-dica", { texto: "Concluída" + (b.criacao.concluidaEm ? " em " + String(b.criacao.concluidaEm).slice(0, 10) : "") + ". Reabrir abre a janela de criação com uma cópia: cancelar não muda nada; gravar atualiza só o que a criação define, sem repetir os benefícios iniciais nem mexer em pontos de Herói, XP, compras ou estado da sessão." }),
        T().botao("Reabrir a criação guiada", function () { global.RAMAHdACriar.reabrir(ctx); }),
      ]) : null,
    ]);
  }

  function descreverCompra(b, c) {
    var nova = c.proezaNova && b.proezas.filter(function (p) { return p.id === c.proezaNova; })[0];
    var antiga = c.proezaAntiga && b.proezas.filter(function (p) { return p.id === c.proezaAntiga; })[0];
    var nome = function (p) { var d = p && R().defProeza(b, p.chave); return d ? d.nome + (p.especificacao ? " (" + p.especificacao + ")" : "") : "?"; };
    if (c.desfeita && c.proezaNova && !nova) return c.nota || "Desfeita: o que ela trouxe saiu da ficha e o XP voltou.";
    if (c.tipo === "atributo") return T().nomeAtributo(c.atributo) + " +1";
    if (c.tipo === "novoAtributo") return T().nomeAtributo(c.atributo) + " passa a 3, com " + nome(nova);
    if (c.tipo === "novaProeza") return nome(nova);
    if (c.tipo === "trocarProeza" || c.tipo === "proezaPoderosa") return nome(antiga) + " → " + nome(nova);
    return "Usado na hora.";
  }

  function lancarXP(ctx) {
    var x = { valor: "5", motivo: "" };
    UI().modal({ titulo: "XP recebido", classe: T().classeTema(), conteudo: [
      UI().campo({ rotulo: "Quanto", tipo: "numero", valor: x.valor, limite: 3, aoMudar: function (v) { x.valor = v; } }),
      UI().campo({ rotulo: "Motivo", valor: x.motivo, limite: 200, aoDigitar: true, aoMudar: function (v) { x.motivo = v; } }),
    ], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Lançar", classe: "r-botao--principal", aoClicar: function (f) {
      var n = U.inteiro(x.valor, 0);
      if (!n) { UI().avisoAtencao("Informe o valor."); return; }
      if (!T().podeGravar(ctx)) return;
      ctx.ficha.hda.xp.lancamentos.push({ id: "x" + U.uuid().slice(0, 8), valor: n, motivo: x.motivo, autor: "eu", em: U.agoraISO() });
      ctx.ficha.hda = R().normalizar(ctx.ficha.hda);
      ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]); f();
    } }] });
  }

  /* O que mudou na ficha entre a oferta que a pessoa viu (`a`, sobre o
     bloco `ba`) e a de agora (`b`, sobre `bb`), em frases. */
  function diferencasDaOferta(pedido, ba, a, bb, b) {
    var frases = [];
    if (a.saldoAntes !== b.saldoAntes) frases.push("O saldo passou de " + a.saldoAntes + " para " + b.saldoAntes + " XP.");
    if (pedido.atributo) {
      var va = R().atributosDaDefinicao(ba)[pedido.atributo], vb = R().atributosDaDefinicao(bb)[pedido.atributo];
      if (va !== vb) frases.push(T().nomeAtributo(pedido.atributo) + " passou de " + va + " para " + vb + ".");
    }
    function proeza(bl, id) { return R().proezasAtivas(bl).filter(function (p) { return p.id === id; })[0]; }
    function nome(bl, p) { var d = p && R().defProeza(bl, p.chave); return d ? d.nome + (p.especificacao ? " (" + p.especificacao + ")" : "") : "?"; }
    if (pedido.proezaAntiga) {
      var pa = proeza(ba, pedido.proezaAntiga), pb = proeza(bb, pedido.proezaAntiga);
      if (pa && !pb) frases.push(nome(ba, pa) + ", a proeza que sairia, não vale mais na ficha.");
      else if (pa && pb && nome(ba, pa) !== nome(bb, pb)) frases.push("A proeza que sai mudou: era " + nome(ba, pa) + ", agora é " + nome(bb, pb) + ".");
    }
    if (pedido.proezaNova) {
      var na = R().defProeza(ba, pedido.proezaNova), nb = R().defProeza(bb, pedido.proezaNova);
      if (na && !nb) frases.push(na.nome + " mudou na biblioteca Homebrew ou não está mais nela: escolha de novo.");
      else if (na && nb && !R().temProeza(ba, na.chave) && R().temProeza(bb, nb.chave)) frases.push("A personagem já ganhou " + nb.nome + " por outro caminho.");
      else if (na && nb && (na.resumo !== nb.resumo || T().estavel(na.efeitos) !== T().estavel(nb.efeitos))) frases.push(nb.nome + " mudou de texto ou de efeitos.");
      if (na && nb) {
        var da = R().atributosDaDefinicao(ba)[na.atributo] > 2, db = R().atributosDaDefinicao(bb)[nb.atributo] > 2;
        if (da !== db) frases.push(T().nomeAtributo(nb.atributo) + (db ? " agora está em destaque." : " não está mais em destaque: a proeza precisa do mestre."));
      }
    }
    if (!frases.length) frases.push(a.ok && !b.ok ? b.motivo : "A oferta mudou.");
    return frases;
  }

  /* Comprar é CONFIRMAR A OFERTA QUE SE VIU. A janela guarda a ficha de
     quando desenhou (`vista`); a cada escolha e ao confirmar, refaz a
     oferta do mesmo pedido sobre a ficha de agora. Deu diferente: quem
     mudou foi outra janela, a mesa ou a biblioteca — nada é comprado, a
     oferta nova aparece com o que mudou e espera outra confirmação. O que
     a própria pessoa escolhe ou escreve muda o pedido, não a ficha: não
     pede passo a mais. */
  function comprar(ctx, tipoInicial) {
    var pedido = { tipo: tipoInicial || "atributo", atributo: "", proezaAntiga: "", proezaNova: "", especificacao: "", mestreAprovou: false };
    var corpo = el("div.pilha");
    var caixa = el("div.hda-oferta", { role: "status" });
    var oferta = null, vista = null, mudancas = [], confirmando = false;
    /* As proezas do livro, as cópias que a ficha já tem e as da biblioteca
       Homebrew. Uma da biblioteca entra na oferta como CÓPIA (chave
       versionada) e só fica na ficha se a compra for confirmada. */
    function todas() {
      var vistas = {}, b0 = ctx.ficha.hda;
      return K().PROEZAS.concat(Object.keys(b0.proezasHomebrew || {}).map(function (k) { return b0.proezasHomebrew[k]; }), HH() ? HH().daBiblioteca("proeza") : [])
        .filter(function (d) { if (!d || vistas[d.chave]) return false; vistas[d.chave] = true; return true; });
    }
    function defDe(chave) { return todas().filter(function (d) { return d.chave === chave; })[0] || null; }
    /* A ficha de AGORA (nunca a da abertura), com a cópia da proeza
       escolhida na biblioteca, se for o caso. */
    function blocoDaOferta() {
      var b0 = ctx.ficha.hda;
      var d = pedido.proezaNova && defDe(pedido.proezaNova);
      if (!d || !d.homebrew || (b0.proezasHomebrew || {})[d.chave] || !HH()) return b0;
      var c = R().copiar(b0);
      HH().copiarProeza(c, d);
      return c;
    }
    /* O bloco visto, com a mesma cópia: a escolha da pessoa não conta
       como mudança de fora. */
    function blocoVisto() {
      var d = pedido.proezaNova && ((vista.proezasHomebrew || {})[pedido.proezaNova] ? null : defDe(pedido.proezaNova));
      if (!d || !d.homebrew || !HH()) return vista;
      var c = R().copiar(vista);
      HH().copiarProeza(c, d);
      return c;
    }
    /* Refaz a oferta com a ficha de agora. Devolve true se algo de FORA
       a mudou desde o que está na tela. */
    function conferir() {
      var b = blocoDaOferta();
      oferta = R().ofertaDeCompra(b, pedido);
      var mudou = false;
      if (vista) {
        var ba = blocoVisto(), antes = R().ofertaDeCompra(ba, pedido);
        mudou = antes.assinatura !== oferta.assinatura;
        if (mudou) mudancas = diferencasDaOferta(pedido, ba, antes, b, oferta);
      }
      vista = R().copiar(b);
      return mudou;
    }
    function pintarOferta() {
      U.trocar(caixa, [
        mudancas.length ? el("div.hda-conflito", {}, [
          el("p.hda-conflito__titulo", { texto: "A ficha mudou desde a oferta anterior" }),
          el("ul", {}, mudancas.map(function (t) { return el("li", { texto: t }); })),
          el("p", { texto: oferta.ok ? "Nada foi comprado. Confira a oferta de agora e confirme, se ainda quiser." : "Nada foi comprado." }),
        ]) : null,
      ].concat(oferta.ok ? [
        el("p", {}, [el("strong", { texto: oferta.custo + " XP" }), el("span", { texto: " · saldo " + oferta.saldoAntes + " → " + oferta.saldoDepois })]),
        el("p", { texto: oferta.beneficio }),
        oferta.saem.length ? el("p.t-mini", { texto: "Sai: " + oferta.saem.join(" ") }) : null,
        oferta.avisos.length ? el("p.hda-aviso", { texto: oferta.avisos.join(" ") }) : null,
      ] : [el("p.hda-aviso", { texto: oferta.motivo })]));
    }
    /* Quem pode entrar, conforme a melhoria escolhida. */
    function candidatas() {
      var b = blocoDaOferta(), antiga = R().proezasAtivas(b).filter(function (p) { return p.id === pedido.proezaAntiga; })[0];
      var defAntiga = antiga && R().defProeza(b, antiga.chave);
      return todas().filter(function (d) {
        if (pedido.tipo === "proezaPoderosa") return d.poderosa;
        if (pedido.tipo === "trocarProeza") return defAntiga ? !!d.poderosa === !!defAntiga.poderosa : !d.poderosa;
        if (pedido.tipo === "novoAtributo") return !d.poderosa && d.atributo === pedido.atributo;
        return !d.poderosa;
      });
    }
    var seletor = null;
    /* A lista dá lugar ao cartão escolhido (e volta): o foco vai junto. */
    function focar(q) { var x = corpo.querySelector(q); if (x) x.focus({ preventScroll: true }); }
    function quemEntra(antiga) {
      var d = pedido.proezaNova && defDe(pedido.proezaNova);
      seletor = null;
      var faltaAntes = (pedido.tipo === "trocarProeza" || pedido.tipo === "proezaPoderosa") && !antiga ? "Escolha primeiro a que sai." : pedido.tipo === "novoAtributo" && !pedido.atributo ? "Escolha primeiro o atributo." : "";
      var conteudo;
      if (faltaAntes) conteudo = [el("p.hda-dica", { texto: faltaAntes })];
      else if (d) conteudo = [el("div.hda-escolhida", { dataset: { chave: d.chave } }, [
        el("div.hda-escolhida__texto", {}, [el("strong", { texto: d.nome }), el("span.hda-opcao-proeza__marcas", {}, [el("span", { texto: T().nomeAtributo(d.atributo) })].concat(simbolos(d), [rotuloHomebrew(d)])), el("span.hda-opcao-proeza__resumo", { texto: d.resumo })]),
        T().botao("Trocar", function () { pedido.proezaNova = ""; pedido.especificacao = ""; escolheu(); focar(".hda-opcao-proeza:not([disabled])"); }, { rotulo: "Escolher outra proeza no lugar de " + d.nome, dataset: { foco: "compra:trocar" } }),
      ])];
      else {
        seletor = seletorDeProezas({
          rotulo: "Proeza que entra", candidatas: candidatas, valor: function () { return pedido.proezaNova; },
          grupos: function () { return R().atributosDaDefinicao(blocoDaOferta()); },
          impedimento: function (x) { return R().temProeza(ctx.ficha.hda, x.chave) && !x.especificar ? "Já está na ficha" : ""; },
          aoEscolher: function (x) { pedido.proezaNova = x.chave; pedido.especificacao = ""; escolheu(); focar('[data-foco="compra:trocar"]'); caixa.scrollIntoView({ block: "nearest" }); },
        });
        conteudo = [seletor.no];
      }
      return el("div.hda-entra", { role: "group", "aria-label": "Proeza que entra" }, [el("p.hda-entra__rotulo", { texto: "Entra" })].concat(conteudo));
    }
    /* A pessoa escolheu algo: o aviso de antes já foi lido. */
    function escolheu() { mudancas = []; desenhar(); }
    function desenhar() {
      conferir();
      var b = blocoDaOferta();
      var at = R().atributosDaDefinicao(b);
      var ativas = R().proezasAtivas(b);
      var precisaAntiga = pedido.tipo === "trocarProeza" || pedido.tipo === "proezaPoderosa";
      var precisaNova = ["trocarProeza", "proezaPoderosa", "novaProeza", "novoAtributo"].indexOf(pedido.tipo) >= 0;
      var antiga = ativas.filter(function (p) { return p.id === pedido.proezaAntiga; })[0];
      U.trocar(corpo, [
        UI().campo({ rotulo: "Melhoria", tipo: "selecao", valor: pedido.tipo, opcoes: Object.keys(M().CUSTOS_XP).filter(function (k) { return k !== "phInstantaneo"; }).map(function (k) { return { valor: k, rotulo: ROTULO_COMPRA[k] + " (" + M().CUSTOS_XP[k] + " XP)" }; }), aoMudar: function (v) { pedido.tipo = v; pedido.proezaAntiga = ""; pedido.proezaNova = ""; pedido.atributo = ""; pedido.especificacao = ""; escolheu(); } }),
        el("p.t-mini", { texto: EXPLICA_COMPRA[pedido.tipo] || "" }),
        pedido.tipo === "atributo" || pedido.tipo === "novoAtributo" ? UI().campo({ rotulo: "Atributo", tipo: "selecao", valor: pedido.atributo, opcoes: [{ valor: "", rotulo: "—" }].concat(M().ATRIBUTOS.filter(function (a) { return pedido.tipo === "atributo" ? at[a] > 2 : at[a] <= 2; }).map(function (a) { return { valor: a, rotulo: T().nomeAtributo(a) + " " + at[a] }; })), aoMudar: function (v) { pedido.atributo = v; pedido.proezaNova = ""; pedido.especificacao = ""; escolheu(); } }) : null,
        precisaAntiga ? UI().campo({ rotulo: "Sai", tipo: "selecao", valor: pedido.proezaAntiga, opcoes: [{ valor: "", rotulo: "—" }].concat(ativas.filter(function (p) { var d = R().defProeza(b, p.chave); return d && (pedido.tipo !== "proezaPoderosa" || !d.poderosa); }).map(function (p) { var d = R().defProeza(b, p.chave); return { valor: p.id, rotulo: d.nome + (p.especificacao ? " (" + p.especificacao + ")" : "") + (d.poderosa ? ", poderosa" : "") }; })), aoMudar: function (v) { pedido.proezaAntiga = v; pedido.proezaNova = ""; pedido.especificacao = ""; escolheu(); } }) : null,
        precisaNova ? quemEntra(antiga) : null,
        pedido.proezaNova && (defDe(pedido.proezaNova) || {}).especificar ? UI().campo({ rotulo: "Especificação", valor: pedido.especificacao, limite: 200, aoDigitar: true, aoMudar: function (v) { pedido.especificacao = v; conferir(); pintarOferta(); } }) : null,
        pedido.tipo === "novoAtributo" ? el("label.hda-cond", {}, [el("input", { type: "checkbox", checked: pedido.mestreAprovou, onchange: function (ev) { pedido.mestreAprovou = ev.target.checked; escolheu(); } }), el("span", { texto: "O mestre aprovou o novo atributo em destaque" })]) : null,
        caixa,
      ]);
      pintarOferta();
    }
    async function confirmar(fechar) {
      if (confirmando) return;
      confirmando = true;
      /* O que vale é a tela do CLIQUE: enquanto a ficha nova é buscada,
         a biblioteca pode chegar e redesenhar a janela, e a mudança
         passaria por vista. */
      var doClique = vista, pedidoDoClique = JSON.stringify(pedido);
      try {
        await T().fichaFresca();
        if (!T().podeGravar(ctx)) return;
        if (JSON.stringify(pedido) !== pedidoDoClique) { UI().avisoAtencao("Você mudou a escolha: confira a oferta e confirme de novo."); return; }
        vista = doClique; mudancas = [];
        if (conferir()) { desenhar(); caixa.scrollIntoView({ block: "nearest" }); return; }
        if (!oferta.ok) { pintarOferta(); caixa.scrollIntoView({ block: "nearest" }); return; }
        var r = R().comprar(blocoDaOferta(), Object.assign({}, pedido, { assinatura: oferta.assinatura }), "cp" + U.uuid().replace(/-/g, "").slice(0, 10), "eu", U.agoraISO());
        if (!r.ok) { UI().avisoAtencao(r.motivo); desenhar(); return; }
        ctx.ficha.hda = r.bloco;
        ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]); fechar();
        UI().avisoOk("Compra registrada: " + r.oferta.beneficio);
      } finally { confirmando = false; }
    }
    desenhar();
    UI().modal({ titulo: "Comprar uma melhoria", classe: T().classeTema(), largo: true, conteudo: [corpo], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Confirmar a compra", classe: "r-botao--principal", aoClicar: confirmar }] });
    /* A biblioteca chega depois: redesenha sem tirar o cursor de quem
       está escrevendo a especificação. */
    comBiblioteca(function () {
      if (seletor) { conferir(); seletor.pintar(); pintarOferta(); return; }
      var a = document.activeElement, pos = a && a.tagName === "INPUT" && corpo.contains(a) ? a.selectionStart : -1;
      desenhar();
      var campo = pos >= 0 ? corpo.querySelector("input[type=text]") : null;
      if (campo) { campo.focus(); try { campo.setSelectionRange(pos, pos); } catch (e) { /* o cursor vai para o fim */ } }
    });
  }

  function desfazer(ctx, c) {
    var dep = R().dependentes(ctx.ficha.hda, c.id);
    if (dep.length) { UI().avisoAtencao("Outra compra depende desta: desfaça-a primeiro."); return; }
    UI().confirmar({ titulo: "Desfazer a compra?", texto: "Sai só o que ela trouxe; os " + c.custo + " XP voltam ao saldo." }).then(function (ok) {
      if (!ok || !T().podeGravar(ctx)) return;
      var r = R().desfazerCompra(ctx.ficha.hda, c.id, "eu", U.agoraISO());
      if (!r.ok) { UI().avisoAtencao(r.motivo); return; }
      ctx.ficha.hda = r.bloco;
      ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]);
    });
  }

  function comVersoes(fn) { return function (ctx) { var V = global.RAMAHomebrewVersoes; return V && V.comPainel ? V.comPainel(fn, "hda", "RAMAHdAHomebrew", "RAMAHdA")(ctx) : fn(ctx); }; }

  global.RAMASecaoHda = { blocoSuperior: blocoSuperior, aba: abaAventura };
  global.RAMASecaoHdaProezas = { aba: comVersoes(abaProezas) };
  global.RAMASecaoHdaEquipamento = { aba: abaEquipamento };
  global.RAMASecaoHdaPersonagem = { aba: abaPersonagem };
  global.RAMASecaoHdaEvolucao = { aba: abaEvolucao };
  global.RAMAHdAFicha = { mesaDe: mesaDe, retrato: retrato, escolherProeza: escolherProeza, aplicarEstado: aplicarEstado, ui: ui, simbolos: simbolos, defeitoTexto: defeitoTexto, editarItem: editarItem, cartaoProeza: cartaoProeza, usoDe: usoDe };
})(window);
