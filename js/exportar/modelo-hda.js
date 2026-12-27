/* =====================================================================
   R.A.M.A. — exportação: Hora de Aventura (Roleplaying Game)
   ---------------------------------------------------------------------
   As duas páginas da folha original, na mesma identidade da ficha da
   tela (css/hda-ficha.css): pergaminho, moldura dourada, barras com
   pontas e a fonte manuscrita. A paginação física é só daqui: a tela
   é uma ficha digital, sem páginas.
     Página 1 · Aventureiro — nome, conceito, retrato na nuvem (com o
       Jake), logo, histórico e equipamento; um painel por atributo em
       destaque (medalhão e as proezas ATIVAS); os outros atributos em
       pílulas; defeito, pontos de Herói (BMO), experiência (biscoito),
       níveis de saúde (corações) e as vagas de estado.
     Página 2 · Diário — personagens conhecidos, feitiços, notas e o
       diário, com o logo pequeno.
   O que não cabe segue nas páginas de continuação — o texto nunca
   encolhe para caber: histórico, equipamento, proezas, defeito,
   conhecidos, feitiços, notas, diário, "quem é" (ocupação, família,
   aparência), compras com experiência (ativas e desfeitas), o registro
   da ficha (mecânico, separado do histórico narrativo), anotações e
   aliados.
   As artes (assets/hda/ficha/) entram por preparar(); sem elas (teste do
   terminal, rede caída) o modelo desenha o equivalente em vetor.
   Valores de RAMAHdA.derivados() — nada é recalculado aqui, e a ficha
   não muda. Arte da folha: TM & © Cartoon Network 2017.
   ===================================================================== */

(function (global) {
  "use strict";

  var X = global.RAMAExportar;
  var PAPEL = "#f5ebd3", PAPEL_CLARO = "#fbf4e2", TINTA = "#36250f", SUAVE = "#6b5530";
  var OURO = "#c98f2a", OURO_ESC = "#8a5a12", OURO_CLARO = "#f3d58c", CORACAO = "#d64541", AZUL_LOGO = "#1f6fb2";
  /* A mesma pilha da ficha temática (css/hda-ficha.css). */
  var FONTE = "'Walter Turncoat', 'Comic Neue', 'Segoe Print', 'Chalkboard SE', 'Comic Sans MS', cursive";
  var CREDITO = "TM & © Cartoon Network 2017";
  var ARTES = {
    logo: "logo.webp", pergaminho: "pergaminho.webp", moldura: "moldura.webp", caixa: "caixa.webp", divisoria: "divisoria.webp",
    nuvem: "nuvem.svg", jake: "jake.svg", bmo: "bmo.svg", biscoito: "biscoito.svg", medalhao: "medalhao.svg",
    escudo: "escudo.svg", medalha: "medalha.svg", coracao: "coracao.svg", coracaoCheio: "coracao-cheio.svg",
  };
  /* A moldura e a área útil dentro dela, em pontos. */
  var MARGEM = 12, MOLDURA = 40, DENTRO = 44;

  function tentar(fn, padrao) { try { var v = fn(); return v === undefined ? padrao : v; } catch (e) { return padrao; } }
  function K() { return global.RAMAHdACatalogo || {}; }
  function M() { return global.RAMAHdAMotor; }
  function R() { return global.RAMAHdA; }
  function nomeAtr(a) { var x = (K().ATRIBUTO_POR_CHAVE || {})[a]; return x ? x.nome : a; }
  function data(em) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(em || "")); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; }

  /* O estado pelo nome que a pessoa vê: o Homebrew guarda o nome na
     cópia; o do livro vem do catálogo. */
  function nomeEstado(e) {
    if (e && e.homebrew && e.homebrew.nome) return e.homebrew.nome;
    var d = tentar(function () { return M().defEstado(e.chave); }, null);
    return d && d.nome ? d.nome : String((e && e.chave) || "Estado");
  }

  /* ---------------------------------------------------------------
     ARTES
     --------------------------------------------------------------- */
  var carga = null;
  function urlDaArte(nome) {
    var U = global.RAMAUtil, c = "assets/hda/ficha/" + nome;
    return U && U.url ? U.url(c) : "../" + c;
  }
  function carregarImagem(src) {
    return new Promise(function (ok) {
      if (typeof global.Image === "undefined") { ok(null); return; }
      var im = new global.Image(), feito = false;
      function fim(v) { if (!feito) { feito = true; ok(v); } }
      im.onload = function () { fim(im); };
      im.onerror = function () { fim(null); };
      /* Rede lenta: depois de 8 s a exportação segue sem a arte. */
      global.setTimeout(function () { fim(null); }, 8000);
      im.src = src;
    });
  }
  /* Chamado pelo motor antes de desenhar (exportar()): as artes (mesma
     origem: o canvas não fica "sujo") e a fonte manuscrita. */
  function preparar(ctx) {
    if (!carga) {
      var nomes = Object.keys(ARTES);
      carga = Promise.all(nomes.map(function (k) { return carregarImagem(urlDaArte(ARTES[k])); })).then(function (lst) {
        var o = {}, faltou = false;
        nomes.forEach(function (k, i) { if (lst[i]) o[k] = lst[i]; else faltou = true; });
        if (faltou) carga = null; /* a próxima exportação tenta de novo */
        return o;
      });
    }
    var doc = global.document;
    var fonte = doc && doc.fonts && doc.fonts.load ? doc.fonts.load("16px 'Walter Turncoat'").catch(function () { return null; }) : Promise.resolve(null);
    /* Sem esperar mais que a arte: a fonte que não chegar usa a reserva. */
    return Promise.all([carga, fonte]).then(function (r) { ctx.imagens = r[0] || {}; });
  }
  function arte(ctx, nome) {
    var im = ctx && ctx.imagens && ctx.imagens[nome];
    return im && (im.naturalWidth || im.width) ? im : null;
  }
  function dims(im) { return { w: im.naturalWidth || im.width, h: im.naturalHeight || im.height }; }
  /* Nove fatias: cantos inteiros, lados esticados, centro vazio. */
  function noveFatias(P, im, x, y, w, h, fatia, borda) {
    var d = dims(im), c = P.ctx, s = fatia, b = borda;
    c.drawImage(im, 0, 0, s, s, x, y, b, b);
    c.drawImage(im, d.w - s, 0, s, s, x + w - b, y, b, b);
    c.drawImage(im, 0, d.h - s, s, s, x, y + h - b, b, b);
    c.drawImage(im, d.w - s, d.h - s, s, s, x + w - b, y + h - b, b, b);
    c.drawImage(im, s, 0, d.w - 2 * s, s, x + b, y, w - 2 * b, b);
    c.drawImage(im, s, d.h - s, d.w - 2 * s, s, x + b, y + h - b, w - 2 * b, b);
    c.drawImage(im, 0, s, s, d.h - 2 * s, x, y + b, b, h - 2 * b);
    c.drawImage(im, d.w - s, s, s, d.h - 2 * s, x + w - b, y + b, b, h - 2 * b);
  }
  function desenharArte(P, im, x, y, w, h) {
    var d = dims(im), k = Math.min(w / d.w, h / d.h);
    P.ctx.drawImage(im, x + (w - d.w * k) / 2, y + (h - d.h * k) / 2, d.w * k, d.h * k);
  }

  /* ---------------------------------------------------------------
     PEÇAS DA FOLHA
     --------------------------------------------------------------- */
  function fundoDaPagina(P, ctx, W, H) {
    P.retangulo(0, 0, W, H, { fundo: PAPEL, borda: false });
    var perg = arte(ctx, "pergaminho");
    if (perg) { P.ctx.save(); P.ctx.globalAlpha = 0.55; P.ctx.drawImage(perg, 0, 0, W, H); P.ctx.restore(); }
    var mold = arte(ctx, "moldura");
    if (mold) { noveFatias(P, mold, MARGEM, MARGEM, W - 2 * MARGEM, H - 2 * MARGEM, dims(mold).w / 4, MOLDURA); return; }
    /* A moldura em vetor: dupla, dourada, com os cantos marcados. */
    P.retangulo(MARGEM + 4, MARGEM + 4, W - 2 * MARGEM - 8, H - 2 * MARGEM - 8, { borda: OURO, linha: 5 });
    P.retangulo(MARGEM + 9, MARGEM + 9, W - 2 * MARGEM - 18, H - 2 * MARGEM - 18, { borda: OURO_ESC, linha: 0.8 });
    [[MARGEM + 6, MARGEM + 6], [W - MARGEM - 6, MARGEM + 6], [MARGEM + 6, H - MARGEM - 6], [W - MARGEM - 6, H - MARGEM - 6]].forEach(function (p) {
      P.circulo(p[0], p[1], 7, { fundo: OURO, borda: OURO_ESC, linha: 0.8 });
      P.circulo(p[0], p[1], 3, { fundo: OURO_CLARO, borda: false });
    });
  }
  /* A barra dourada com pontas (divisória da folha), centrada em y. */
  function barra(P, ctx, x, y, w) {
    var im = arte(ctx, "divisoria");
    if (im) {
      var d = dims(im), ponta = Math.round(d.w * 42 / 654), hh = 15, pw = ponta * hh / d.h, c = P.ctx, topo = y - hh / 2;
      c.drawImage(im, 0, 0, ponta, d.h, x, topo, pw, hh);
      c.drawImage(im, d.w - ponta, 0, ponta, d.h, x + w - pw, topo, pw, hh);
      c.drawImage(im, ponta, 0, d.w - 2 * ponta, d.h, x + pw, topo, w - 2 * pw, hh);
      return;
    }
    P.linha(x + 8, y, x + w - 8, y, { cor: OURO, linha: 2.6 });
    P.linha(x + 8, y - 0.9, x + w - 8, y - 0.9, { cor: OURO_CLARO, linha: 0.6 });
    P.poligono([[x, y], [x + 7, y - 4], [x + 14, y], [x + 7, y + 4]], { fundo: OURO, borda: OURO_ESC, linha: 0.6 });
    P.poligono([[x + w, y], [x + w - 7, y - 4], [x + w - 14, y], [x + w - 7, y + 4]], { fundo: OURO, borda: OURO_ESC, linha: 0.6 });
  }
  function titulo(P, texto, cx, y, tam) {
    P.texto("• " + texto.toUpperCase() + " •", cx, y, { fam: FONTE, tam: tam || 8, cor: SUAVE, alinhar: "center", espacamento: 0.6 });
  }
  /* Uma caixa da folha: a barra no alto, o título e a área do conteúdo
     (devolvida para quem preenche). */
  function caixa(P, ctx, x, y, w, h, nome) {
    barra(P, ctx, x - 2, y, w + 4);
    titulo(P, nome, x + w / 2, y + 16);
    return { x: x + 8, y: y + 24, w: w - 16, h: h - 28 };
  }
  function painel(P, ctx, x, y, w, h) {
    var im = arte(ctx, "caixa");
    P.retangulo(x + 3, y + 3, w - 6, h - 6, { fundo: PAPEL_CLARO, borda: false });
    if (im) { noveFatias(P, im, x, y, w, h, 48, 12); return; }
    P.retangulo(x, y, w, h, { borda: OURO, linha: 3 });
    P.retangulo(x + 4, y + 4, w - 8, h - 8, { borda: OURO_ESC, linha: 0.7 });
  }
  function medalhao(P, ctx, cx, cy, r, valor) {
    var im = arte(ctx, "medalhao");
    if (im) desenharArte(P, im, cx - r * 1.15, cy - r * 1.18, r * 2.3, r * 2.36);
    else { P.circulo(cx, cy, r, { fundo: PAPEL_CLARO, borda: OURO, linha: 2.6 }); P.circulo(cx, cy, r - 3.5, { borda: OURO_ESC, linha: 0.7 }); }
    P.texto(String(valor), cx + 1, cy + 0.5, { fam: FONTE, tam: r * 1.05, peso: "bold", cor: TINTA, alinhar: "center", base: "middle" });
  }
  function coracao(P, ctx, cx, cy, s, cheio) {
    var im = arte(ctx, cheio ? "coracaoCheio" : "coracao");
    if (im) { desenharArte(P, im, cx - s / 2, cy - s / 2, s, s); return; }
    var c = P.ctx;
    c.beginPath();
    c.moveTo(cx, cy + s * 0.38);
    c.bezierCurveTo(cx - s * 0.62, cy - s * 0.02, cx - s * 0.4, cy - s * 0.52, cx, cy - s * 0.2);
    c.bezierCurveTo(cx + s * 0.4, cy - s * 0.52, cx + s * 0.62, cy - s * 0.02, cx, cy + s * 0.38);
    c.closePath();
    c.fillStyle = cheio ? CORACAO : PAPEL_CLARO; c.fill();
    c.strokeStyle = OURO_ESC; c.lineWidth = 0.9; c.stroke();
  }
  function fotoRedonda(P, im, cx, cy, r) {
    var d = dims(im), c = P.ctx, k = Math.max(2 * r / d.w, 2 * r / d.h);
    c.save();
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.clip();
    c.drawImage(im, cx - d.w * k / 2, cy - d.h * k / 2, d.w * k, d.h * k);
    c.restore();
    P.circulo(cx, cy, r, { borda: OURO, linha: 1.6 });
  }
  function nuvem(P, ctx, x, y, w, h) {
    var im = arte(ctx, "nuvem");
    var cx = x + w / 2, cy = y + h / 2, c = P.ctx;
    /* Dentro da nuvem, o papel claro; o contorno vem por cima. */
    c.beginPath(); c.ellipse(cx, cy, w * 0.44, h * 0.4, 0, 0, Math.PI * 2); c.fillStyle = PAPEL_CLARO; c.fill();
    if (im) { desenharArte(P, im, x, y, w, h); return; }
    for (var i = 0; i < 12; i++) {
      var a = i / 12 * Math.PI * 2, bx = cx + Math.cos(a) * w * 0.4, by = cy + Math.sin(a) * h * 0.36;
      c.beginPath(); c.arc(bx, by, Math.min(w, h) * 0.13, 0, Math.PI * 2); c.strokeStyle = OURO; c.lineWidth = 2.2; c.stroke();
    }
    c.beginPath(); c.ellipse(cx, cy, w * 0.43, h * 0.39, 0, 0, Math.PI * 2); c.fillStyle = PAPEL_CLARO; c.fill();
  }
  function logo(P, ctx, x, y, w, h, pequeno) {
    var im = arte(ctx, "logo");
    if (im) { desenharArte(P, im, x, y, w, h); return; }
    P.texto("HORA DE AVENTURA", x + w / 2, y + h * 0.48, { fam: FONTE, tam: pequeno ? 9 : 20, peso: "bold", cor: "#c0392b", alinhar: "center" });
    if (!pequeno) P.texto("Roleplaying Game", x + w / 2, y + h * 0.48 + 18, { fam: FONTE, tam: 10, cor: AZUL_LOGO, alinhar: "center" });
  }
  function credito(P, W, H) {
    P.texto(CREDITO, DENTRO + 12, H - DENTRO + 18, { fam: "sans", tam: 6, cor: SUAVE });
  }

  /* ---------------------------------------------------------------
     DADOS
     --------------------------------------------------------------- */
  var ESTILO = { fam: FONTE, famTitulo: FONTE, tamTitulo: 8.2, tamTexto: 7.6, tamMeta: 6.6, cor: TINTA, corTitulo: TINTA, corMeta: SUAVE, corDireita: OURO_ESC, entrelinha: 1.32, entre: 4 };

  /* Os campos narrativos são texto; fichas antigas tinham a lista do
     registro no lugar do histórico — ela vai para "Registro da ficha". */
  function textoNarrativo(v) { return typeof v === "string" ? v.trim() : ""; }

  function dadosHda(ficha) {
    var b = tentar(function () { return R().normalizar(ficha.hda); }, ficha.hda || {});
    var d = tentar(function () { return R().derivados(b); }, null) || { atributos: {}, atributosDefinicao: {}, saude: { capacidade: 0 }, magia: {}, formas: [] };
    var tipo = tentar(function () { return M().TIPOS[b.tipo]; }, null) || { rotulo: "Herói", ph: true, estados: 3 };
    var xp = tentar(function () { return R().saldoXP(b); }, null) || { saldo: 0, recebido: 0, gasto: 0 };
    var vm = {
      nome: ficha.nome || "Herói",
      conceito: b.conceito || "",
      marcas: [tipo.rotulo, tentar(function () { return M().TAMANHOS[d.tamanho].rotulo; }, "")]
        .concat((d.formas || []).map(function (f) { return f.nome; }))
        .concat(d.magia && d.magia.mago ? ["Mago · " + tentar(function () { return K().ESCOLA_POR_CHAVE[b.magia.escola].nome; }, "escola?")] : [])
        .concat(b.criacao && !b.criacao.concluida ? ["criação em andamento"] : []).filter(Boolean),
      temPH: !!tipo.ph,
      ph: tentar(function () { return b.estado.ph; }, 0),
      xp: xp,
      capacidade: d.saude ? d.saude.capacidade : 0,
      livres: d.saude ? d.saude.livres : 0,
      excedente: d.saude ? d.saude.excedente : 0,
      foraDeCombate: !!d.foraDeCombate,
      vagasDeEstado: Math.max(d.capacidadeDeEstados == null ? tentar(function () { return tipo.estados; }, 3) : d.capacidadeDeEstados, tentar(function () { return b.estado.estados.length; }, 0)),
      historico: textoNarrativo(b.historico),
      conhecidos: textoNarrativo(b.conhecidos),
      notas: textoNarrativo(b.notas),
      diario: textoNarrativo(b.diario),
      quemE: [
        b.ocupacao ? { titulo: "Ocupação", texto: b.ocupacao } : null,
        b.familia ? { titulo: "Família", texto: b.familia } : null,
        b.aparencia ? { titulo: "Aparência", texto: b.aparencia } : null,
      ].filter(Boolean),
    };
    vm.atributos = M() ? M().ATRIBUTOS.map(function (a) {
      var v = tentar(function () { return d.atributos[a]; }, 2), base = tentar(function () { return d.atributosDefinicao[a]; }, v);
      return { chave: a, nome: nomeAtr(a), valor: v, destaque: base > 2, forma: v !== base ? (v > base ? "+" : "") + (v - base) + " forma" : "" };
    }) : [];
    /* Só as proezas que valem: a trocada por uma compra (inativa) e a
       anulada não entram. */
    var ativas = tentar(function () { return R().proezasAtivas(b); }, b.proezas || []);
    var itensDeProeza = ativas.map(function (p) {
      var dp = tentar(function () { return R().defProeza(b, p.chave); }, null) || { nome: p.chave };
      var marcas = [dp.poderosa ? "poderosa" : "", dp.magica ? "mágica" : "", dp.homebrew ? "Homebrew" : "", p.origem === "xp" ? "com XP" : ""].filter(Boolean).join(" · ");
      return { titulo: dp.nome + (p.especificacao ? " (" + p.especificacao + ")" : ""), meta: marcas, atributo: p.atributo || dp.atributo };
    });
    vm.destaques = vm.atributos.filter(function (a) { return a.destaque; }).map(function (a) {
      return { chave: a.chave, nome: a.nome, valor: a.valor, forma: a.forma, proezas: itensDeProeza.filter(function (p) { return p.atributo === a.chave; }) };
    });
    vm.outrasProezas = itensDeProeza.filter(function (p) { return !vm.destaques.some(function (a) { return a.chave === p.atributo; }); })
      .map(function (p) { return { titulo: p.titulo, meta: [nomeAtr(p.atributo), p.meta].filter(Boolean).join(" · ") }; });
    vm.outros = vm.atributos.filter(function (a) { return !a.destaque; });
    var def = b.defeito || null;
    var dDef = def ? (K().DEFEITO_POR_CHAVE || {})[def.tipo] : null;
    vm.defeito = def ? [
      { titulo: (def.nome || (dDef ? dDef.nome : def.tipo)) + (def.acao ? ": " + tentar(function () { return K().ACAO_POR_CHAVE[def.acao].nome; }, def.acao) : def.descricao ? ": " + def.descricao : "") },
      (def.gatilho || (dDef && dDef.gatilho)) ? { titulo: "Gatilho", texto: def.gatilho || dDef.gatilho } : null,
      (def.consequencia || (dDef && dDef.consequencia)) ? { titulo: "Consequência", texto: def.consequencia || dDef.consequencia } : null,
      (def.enfrentamento || (dDef && dDef.enfrentamento)) ? { titulo: "Enfrentar (+1 ponto de Herói)", texto: def.enfrentamento || dDef.enfrentamento } : null,
    ].filter(Boolean) : [{ texto: tipo.defeito === false ? "Sem defeito (" + tipo.rotulo.toLowerCase() + ")." : "Sem defeito." }];
    var itens = (b.equipamento || []).slice().sort(function (x, y) { return (y.equipado ? 1 : 0) - (x.equipado ? 1 : 0); });
    vm.equipamento = itens.map(function (it) {
      var bonus = [it.bonus ? "+" + it.bonus + (it.atributo ? " " + nomeAtr(it.atributo) : " dado(s)") : "", it.automaticos ? it.automaticos + " automático(s)" : ""].filter(Boolean).join(" · ");
      var meta = [
        it.pocao ? (it.pocao.consumida ? "poção usada" : "poção nível " + it.pocao.nivel) : "",
        it.pocao && it.pocao.consumida ? "" : it.disponivel === false ? "ficou para trás" : it.equipado === false && !it.pocao ? "na mochila" : "",
        it.origem === "homebrew" ? "Homebrew" : "",
      ].filter(Boolean).join(" · ");
      return { titulo: it.nome, direita: bonus, meta: meta, texto: it.notas || "" };
    });
    var mg = b.magia || {};
    vm.feiticos = [];
    if (d.magia && d.magia.mago) vm.feiticos.push({ titulo: "Mago — escola " + tentar(function () { return K().ESCOLA_POR_CHAVE[mg.escola].nome; }, mg.escola || "?"), meta: mg.foco && mg.foco.nome ? "foco: " + mg.foco.nome + (d.magia.focoDisponivel ? "" : " (sem o foco)") : "sem foco anotado" });
    (mg.encantamentos || []).forEach(function (e) { vm.feiticos.push({ titulo: e.nome, direita: "nível " + e.nivel, texto: e.efeito || "" }); });
    itens.filter(function (it) { return it.pocao; }).forEach(function (it) {
      vm.feiticos.push({ titulo: "Poção: " + (it.pocao.nome || it.nome), direita: "nível " + it.pocao.nivel, meta: "Teimosia " + it.pocao.teimosia + " · " + (it.pocao.consumida ? "usada" : "pronta"), texto: it.pocao.efeito || "" });
    });
    vm.estados = tentar(function () { return b.estado.estados; }, []).map(function (e) {
      var du = e.duracao ? (e.duracao.tipo === "turnos" ? e.duracao.restante + " turno(s)" : { cena: "cena", historia: "história", indefinido: "indefinido" }[e.duracao.tipo] || e.duracao.tipo) : "";
      return { nome: nomeEstado(e) + (e.parametro ? " (" + e.parametro + ")" : ""), duracao: du };
    });
    vm.compras = tentar(function () { return b.xp.compras; }, []).map(function (c) {
      return { titulo: tentar(function () { return R().descricaoDaCompra(b, c); }, c.tipo + " (" + c.custo + " XP)"),
        meta: c.desfeita ? "desfeita" + (data(c.desfeita.em) ? " em " + data(c.desfeita.em) : "") + " — não vale mais" : "ativa" + (data(c.em) ? " desde " + data(c.em) : "") };
    });
    vm.registro = (b.registro || []).slice(-80).map(function (h) { return { titulo: data(h.em) || h.tipo || "", meta: h.tipo || "", texto: h.texto || "" }; });
    vm.anotacoes = X.itensDasAnotacoes(ficha);
    vm.aliados = X.itensDosAliados(ficha);
    return vm;
  }

  /* ---------------------------------------------------------------
     DESENHO
     --------------------------------------------------------------- */
  function encaixarTexto(P, texto, rect, vazio) {
    return X.encaixar(P, [{ texto: texto || vazio || "" }], rect, ESTILO);
  }

  function pagina1(doc, vm, ctx, sobras) {
    var pg = doc.pagina("retrato"), P = pg.P, W = pg.largura, H = pg.altura;
    fundoDaPagina(P, ctx, W, H);
    var x0 = DENTRO, x1 = W - DENTRO, w = x1 - x0;
    var wL = Math.round(w * 0.54), gx = 8, xR = x0 + wL + gx, wR = x1 - xR;

    /* Nome e conceito (esquerda), logo (direita). */
    var r = caixa(P, ctx, x0, 44, wL, 46, "Nome");
    var linhasNome = P.quebrar(vm.nome, r.w, { fam: FONTE, tam: 14 });
    P.texto(linhasNome[0].t + (linhasNome.length > 1 ? "…" : ""), x0 + wL / 2, r.y + 14, { fam: FONTE, tam: 14, cor: TINTA, alinhar: "center" });
    if (linhasNome.length > 1) sobras.quem.unshift({ titulo: "Nome completo", texto: vm.nome });
    r = caixa(P, ctx, x0, 96, wL, 54, "Conceito");
    var rc = X.encaixar(P, [{ texto: vm.conceito || "—" }], { x: r.x, y: r.y, w: r.w, h: 22 }, Object.assign({}, ESTILO, { tamTexto: 8.4 }));
    if (rc.sobra.length) sobras.quem.unshift({ titulo: "Conceito (continuação)", texto: rc.sobra[0].texto });
    P.texto(vm.marcas.join("  ·  "), x0 + wL / 2, 96 + 52, { fam: "sans", tam: 6.6, cor: SUAVE, alinhar: "center", max: wL - 20 });
    logo(P, ctx, xR, 40, wR, 108);
    P.linha(xR - gx / 2, 150, xR - gx / 2, 384, { cor: OURO, linha: 2.4 });

    /* Retrato na nuvem, com o Jake tocando. */
    var ny = 158, nh = 226;
    nuvem(P, ctx, x0 + 26, ny, wL - 26, nh);
    var rr = Math.min(wL - 26, nh) * 0.34, ncx = x0 + 26 + (wL - 26) / 2, ncy = ny + nh / 2;
    if (ctx.foto) fotoRedonda(P, ctx.foto, ncx, ncy, rr);
    else P.texto("Sem retrato", ncx, ncy, { fam: FONTE, tam: 9, cor: SUAVE, alinhar: "center", base: "middle" });
    var jake = arte(ctx, "jake");
    if (jake) desenharArte(P, jake, x0 - 6, ny + nh - 82, 96, 82);

    /* Histórico e equipamento (direita). */
    r = caixa(P, ctx, xR, 158, wR, 120, "Histórico");
    var rh = encaixarTexto(P, vm.historico, r, "—");
    if (rh.sobra.length) sobras.historico = rh.sobra;
    r = caixa(P, ctx, xR, 286, wR, 100, "Equipamento");
    var re = X.encaixar(P, vm.equipamento.length ? vm.equipamento : [{ texto: "Nada ainda." }], r, ESTILO);
    if (re.sobra.length) sobras.equipamento = re.sobra;

    /* Os outros atributos em pílulas: mede antes, para saber quantas
       fileiras ocupam. */
    function pilulas(yTopo, desenhar) {
      var ox = x0, oy = yTopo, filas = vm.outros.length ? 1 : 0;
      vm.outros.forEach(function (a) {
        var rotulo = a.nome + (a.forma ? " (" + a.forma + ")" : "");
        P.fonte({ fam: FONTE, tam: 8 });
        var tw = P.medir(rotulo) + 34;
        if (ox + tw > x1) { ox = x0; oy += 24; filas++; }
        if (desenhar) {
          P.retangulo(ox, oy, tw, 19, { raio: 9.5, fundo: PAPEL_CLARO, borda: OURO, linha: 1.6 });
          P.circulo(ox + 10, oy + 9.5, 7, { fundo: PAPEL_CLARO, borda: OURO_ESC, linha: 1 });
          P.texto(String(a.valor), ox + 10, oy + 10, { fam: FONTE, tam: 7.5, cor: TINTA, alinhar: "center", base: "middle" });
          P.texto(rotulo, ox + 21, oy + 13, { fam: FONTE, tam: 8, cor: TINTA });
        }
        ox += tw + 6;
      });
      return filas;
    }
    var filasPilulas = pilulas(0, false);
    var vagas = vm.vagasDeEstado, porFilaE = Math.min(Math.max(vagas, 1), 3), filasE = vagas ? Math.ceil(vagas / porFilaE) : 1;
    var bh = 132, altPilulas = filasPilulas ? 14 + filasPilulas * 24 : 0, altEstados = vagas ? filasE * 48 - 8 : 18;

    /* Um painel por atributo em destaque (2, 4 ou mais), com a altura que
       sobra na página — como na folha, a maior área é a das proezas. */
    var n = Math.max(1, vm.destaques.length), porLinha = n <= 4 ? n : Math.ceil(n / 2);
    var linhas = Math.ceil(n / porLinha), gap = 12, entreLinhas = 30, y = 414;
    var limite = H - DENTRO - 6;
    var ph = Math.max(90, Math.min(220, Math.floor((limite - y - (12 + altPilulas + 8 + bh + 12 + altEstados) - (linhas - 1) * entreLinhas) / linhas)));
    var pw = (w - gap * (porLinha - 1)) / porLinha;
    vm.destaques.forEach(function (a, i) {
      var px = x0 + (i % porLinha) * (pw + gap), py = y + Math.floor(i / porLinha) * (ph + entreLinhas);
      painel(P, ctx, px, py, pw, ph);
      P.texto(a.nome.toUpperCase(), px + 12, py + 24, { fam: FONTE, tam: porLinha > 3 ? 9.5 : 11, cor: TINTA, max: pw - 58 });
      if (a.forma) P.texto(a.forma, px + 12, py + 34, { fam: "sans", tam: 6, cor: SUAVE });
      medalhao(P, ctx, px + pw - 16, py - 2, 19, a.valor);
      barra(P, ctx, px + 8, py + 42, pw - 16);
      titulo(P, "Proezas", px + pw / 2, py + 56, 7);
      var lista = a.proezas.length ? a.proezas.map(function (p) { return { titulo: p.titulo, meta: p.meta }; }) : [{ texto: "Sem proezas." }];
      var rp = X.encaixar(P, lista, { x: px + 10, y: py + 62, w: pw - 20, h: ph - 68 }, ESTILO);
      if (rp.sobra.length) sobras.proezas.push({ titulo: "Proezas de " + a.nome + " (continuação)", itens: rp.sobra });
    });
    y += linhas * ph + (linhas - 1) * entreLinhas + 12;

    /* Os outros atributos, compactos. */
    if (filasPilulas) {
      P.texto("OUTROS ATRIBUTOS", x0 + w / 2, y + 6, { fam: "sans", tam: 6.6, cor: SUAVE, alinhar: "center", espacamento: 0.8 });
      pilulas(y + 12, true);
    }
    y += altPilulas + 8;

    /* Defeito | pontos de Herói | experiência e saúde. */
    var wD = Math.round(w * 0.34), wP = Math.round(w * 0.25), xP = x0 + wD + 8, xX = xP + wP + 8, wX = x1 - xX;
    r = caixa(P, ctx, x0, y, wD, bh, "Defeito");
    var rd = X.encaixar(P, vm.defeito, r, ESTILO);
    if (rd.sobra.length) sobras.defeito = rd.sobra;
    caixa(P, ctx, xP, y, wP, bh, "Pontos de Herói");
    var bmo = arte(ctx, "bmo");
    if (bmo) desenharArte(P, bmo, xP + 4, y + 58, 40, 40);
    var esc = arte(ctx, "escudo"), ecx = xP + wP / 2 + (bmo ? 12 : 0), ecy = y + 76;
    if (esc) desenharArte(P, esc, ecx - 24, ecy - 25, 48, 50);
    else P.poligono([[ecx - 20, ecy - 22], [ecx + 20, ecy - 22], [ecx + 18, ecy + 6], [ecx, ecy + 24], [ecx - 18, ecy + 6]], { fundo: PAPEL_CLARO, borda: OURO, linha: 2.4 });
    P.texto(vm.temPH ? String(vm.ph) : "—", ecx, ecy + 1, { fam: FONTE, tam: 17, peso: "bold", cor: TINTA, alinhar: "center", base: "middle" });
    if (!vm.temPH) P.texto("Personagens do mestre não têm (p. 212)", xP + wP / 2, y + bh - 10, { fam: "sans", tam: 6, cor: SUAVE, alinhar: "center", max: wP - 10 });
    var hx = bh / 2 - 4;
    caixa(P, ctx, xX, y, wX, hx, "Pontos de experiência");
    var med = arte(ctx, "medalha"), mcx = xX + 30, mcy = y + 40;
    if (med) desenharArte(P, med, mcx - 14, mcy - 18, 28, 36);
    else P.circulo(mcx, mcy, 13, { fundo: PAPEL_CLARO, borda: OURO, linha: 2 });
    P.texto(String(vm.xp.saldo), mcx, mcy - (med ? 2 : 0), { fam: FONTE, tam: 11, peso: "bold", cor: TINTA, alinhar: "center", base: "middle" });
    P.texto("recebidos " + vm.xp.recebido + " · gastos " + vm.xp.gasto, mcx + 22, mcy + 3, { fam: FONTE, tam: 7.2, cor: TINTA, max: wX - 90 });
    var bis = arte(ctx, "biscoito");
    if (bis) desenharArte(P, bis, xX + wX - 40, y + 24, 34, 30);
    var sy = y + hx + 8;
    caixa(P, ctx, xX, sy, wX, bh - hx - 8, "Níveis de saúde");
    var livres = vm.livres, lado = vm.capacidade > 8 ? 12 : 16, passo = lado + 3;
    var porFila = Math.max(1, Math.floor((wX - 70) / passo));
    for (var i = 0; i < vm.capacidade; i++) coracao(P, ctx, xX + 14 + (i % porFila) * passo, sy + 36 + Math.floor(i / porFila) * (lado + 2), lado, i < livres);
    if (!vm.capacidade) P.texto("Sem níveis de saúde", xX + 12, sy + 38, { fam: FONTE, tam: 7.5, cor: SUAVE });
    P.texto(livres + "/" + vm.capacidade + (vm.excedente ? " (+" + vm.excedente + " além)" : "") + (vm.foraDeCombate ? " · fora de combate" : ""), xX + wX - 8, sy + 40, { fam: FONTE, tam: 8.5, cor: TINTA, alinhar: "right" });
    y += bh + 12;

    /* As vagas de estado (cartões dourados). */
    if (vagas) {
      var cw = (w - 10 * (porFilaE - 1)) / porFilaE, chE = 40;
      for (var k = 0; k < vagas; k++) {
        var ex = x0 + (k % porFilaE) * (cw + 10), ey = y + Math.floor(k / porFilaE) * (chE + 8), est = vm.estados[k];
        if (ey + chE > H - DENTRO) { sobras.estados = sobras.estados.concat(vm.estados.slice(k).map(function (z) { return { titulo: z.nome, meta: z.duracao }; })); break; }
        P.retangulo(ex, ey, cw, chE, { raio: 8, fundo: OURO_CLARO, borda: OURO, linha: 1.8 });
        P.texto("• ESTADO •", ex + cw / 2, ey + 12, { fam: FONTE, tam: 7, cor: SUAVE, alinhar: "center" });
        if (est) {
          var le = P.quebrar(est.nome, cw - 12, { fam: FONTE, tam: 9 });
          P.texto(le[0].t + (le.length > 1 ? "…" : ""), ex + cw / 2, ey + 25, { fam: FONTE, tam: 9, cor: TINTA, alinhar: "center" });
          if (le.length > 1) sobras.estados.push({ titulo: est.nome, meta: est.duracao });
          if (est.duracao) P.texto(est.duracao, ex + cw / 2, ey + 35, { fam: "sans", tam: 6.2, cor: SUAVE, alinhar: "center" });
        }
      }
    } else P.texto("Sem vagas de estado (" + vm.marcas[0].toLowerCase() + ").", x0 + w / 2, y + 14, { fam: FONTE, tam: 8, cor: SUAVE, alinhar: "center" });
    credito(P, W, H);
  }

  function pagina2(doc, vm, ctx, sobras) {
    var pg = doc.pagina("retrato"), P = pg.P, W = pg.largura, H = pg.altura;
    fundoDaPagina(P, ctx, W, H);
    var x0 = DENTRO, x1 = W - DENTRO, w = x1 - x0;
    var wL = Math.round(w * 0.5), xR = x0 + wL + 8, wR = x1 - xR;
    var r = caixa(P, ctx, x0, 44, wL, 436, "Personagens conhecidos");
    var rk = encaixarTexto(P, vm.conhecidos, r, "");
    if (rk.sobra.length) sobras.conhecidos = rk.sobra;
    P.linha(xR - 4, 50, xR - 4, 480, { cor: OURO, linha: 2.4 });
    r = caixa(P, ctx, xR, 44, wR, 214, "Feitiços");
    var rf = X.encaixar(P, vm.feiticos.length ? vm.feiticos : [{ texto: "Sem magia." }], r, ESTILO);
    if (rf.sobra.length) sobras.feiticos = rf.sobra;
    r = caixa(P, ctx, xR, 266, wR, 214, "Notas");
    var rn = encaixarTexto(P, vm.notas, r, "");
    if (rn.sobra.length) sobras.notas = rn.sobra;
    r = caixa(P, ctx, x0, 492, w, H - DENTRO - 492 - 34, "Diário de aventuras");
    var rdi = encaixarTexto(P, vm.diario, r, "");
    if (rdi.sobra.length) sobras.diario = rdi.sobra;
    logo(P, ctx, x1 - 96, H - DENTRO - 32, 96, 34, true);
    credito(P, W, H);
  }

  function desenharHda(doc, ficha, contexto) {
    var ctx = contexto || {};
    var vm = dadosHda(ficha);
    var sobras = { quem: [], proezas: [], estados: [] };
    pagina1(doc, vm, ctx, sobras);
    pagina2(doc, vm, ctx, sobras);
    var cont = function (t, itens) { return itens && itens.length ? { titulo: t, itens: itens } : null; };
    var secoes = [
      cont("Histórico (continuação)", sobras.historico),
      cont("Equipamento (continuação)", sobras.equipamento),
    ].concat(sobras.proezas).concat([
      cont("Outras proezas", vm.outrasProezas),
      cont("Defeito (continuação)", sobras.defeito),
      cont("Estados (continuação)", sobras.estados),
      cont("Personagens conhecidos (continuação)", sobras.conhecidos),
      cont("Feitiços (continuação)", sobras.feiticos),
      cont("Notas (continuação)", sobras.notas),
      cont("Diário de aventuras (continuação)", sobras.diario),
      cont("Quem é", sobras.quem.concat(vm.quemE)),
      cont("Compras com experiência", vm.compras),
      cont("Registro da ficha", vm.registro),
      cont("Anotações da ficha", vm.anotacoes),
      cont("Aliados", vm.aliados),
    ]).filter(Boolean);
    if (!secoes.length) return;
    X.fluir(doc, secoes, {
      caixas: [],
      novaPagina: function (dd) {
        var p = dd.pagina("retrato"), Q = p.P;
        fundoDaPagina(Q, ctx, p.largura, p.altura);
        Q.texto("Hora de Aventura — " + (vm.nome || "") + " (continuação)", p.largura / 2, DENTRO + 10, { fam: FONTE, tam: 12, cor: TINTA, alinhar: "center", max: p.largura - 2 * DENTRO - 20 });
        Q.texto("página " + p.n, p.largura - DENTRO - 12, p.altura - DENTRO + 18, { fam: "sans", tam: 6.5, cor: SUAVE, alinhar: "right" });
        credito(Q, p.largura, p.altura);
        return [{ x: DENTRO + 8, y: DENTRO + 24, w: p.largura - 2 * DENTRO - 16, h: p.altura - 2 * DENTRO - 36 }];
      },
      cabecalho: function (Q, s, rect, continua) {
        barra(Q, ctx, rect.x - 4, rect.y + 6, rect.w + 8);
        titulo(Q, s.titulo + (continua && !/\(continuação\)$/.test(s.titulo) ? " (cont.)" : ""), rect.x + rect.w / 2, rect.y + 22, 7.6);
        return 30;
      },
      estilo: ESTILO, alturaCabecalho: 30, entreSecoes: 10,
    });
  }

  X.registrar("hda", { orientacao: "retrato", desenhar: desenharHda, dados: dadosHda, preparar: preparar, CREDITO: CREDITO });
})(typeof window !== "undefined" ? window : globalThis);
