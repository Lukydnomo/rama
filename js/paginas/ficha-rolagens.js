/* =====================================================================
   R.A.M.A. — mostrador de rolagens
   ---------------------------------------------------------------------
   O canto onde o dado aparece. Flutua sobre a ficha, empilha as
   últimas e não rouba o foco: no meio de uma sessão a pessoa clica,
   lê e continua mexendo, sem precisar fechar nada.

   O que ele mostra, nesta ordem, é o que a mesa pergunta:
     o total, grande;
     os dados brutos, com o principal marcado;
     e só então de onde vieram os números.

   Ver os dados descartados importa. Em 2d20 dá para conferir na hora
   que o 15 ganhou do 6 — e em -2d20, que o 6 ganhou do 15.

   ---------------------------------------------------------------------
   MOSTRAR, EXIBIR E O CARTÃO (v2.40)
   ---------------------------------------------------------------------
     mostrar(resultado, opcoes)   uma rolagem que ACONTECEU AQUI: aparece
                                  e vira linha no histórico da campanha,
                                  com a aparência deste momento
     exibir(resultado, opcoes, ap) uma rolagem que já existe (a de outro
                                  jogador, recebida): só aparece. Nunca
                                  grava, nunca reenvia
     cartao(resultado, opcoes, ap) só o cartão, para uma prévia: não entra
                                  no canto, nem no histórico

   A aparência (tema de dados ou as cores do dado padrão) pinta só o
   próprio cartão — js/aparencia-rolagem.js.

   ---------------------------------------------------------------------
   TRÊS APRESENTAÇÕES, UM CARTÃO
   ---------------------------------------------------------------------
     simples    o total grande e as faces, como sempre: nada a abrir
     repetida   (6#4d6d1) uma casa numerada por resultado; tocar numa
                delas mostra a conta daquela execução
     extensa    (muitas faces, contas ou notas longas) o total e um
                resumo; o resto abre no próprio cartão

   Tudo sai do resultado que já existe: abrir, fechar, redimensionar ou
   dispensar nunca sorteia, registra ou reenvia. Os critérios estão em
   docs/INTERFACE.md, "Resultado de rolagem".
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;

  var MAX_NA_TELA = 4;
  var historico = [];

  /* Como notificação (v2.31.1): cada resultado fica 5 s no canto; a
     mais nova entra embaixo e as antigas sobem. */
  var DURACAO_MS = 5000;

  /* A partir daqui o cartão resume e oferece os detalhes. */
  var FACES_NO_RESUMO = 15;
  var PARCELAS_NO_RESUMO = 5;
  var NOTAS_NO_RESUMO = 2;
  var TEXTO_NO_RESUMO = 140;
  /* Acima disto, as faces de um dado são escritas em vez de desenhadas:
     centenas de caixas pesam e não se leem. Todos os números continuam. */
  var FACES_DESENHADAS = 120;
  /* Até onde uma consulta aberta encolhe antes de custar o lugar de
     outra rolagem. */
  var ALTURA_DA_CONSULTA = 320;

  var contadorCartao = 0;

  function area() { return U.$("#rolagens"); }
  function AR() { return global.RAMAAparenciaRolagem || null; }
  function lista(v) { return Array.isArray(v) ? v : []; }

  /* mostrar(resultado, { tipo, acao: { rotulo, aoClicar } }) */
  function mostrar(resultado, opcoes) {
    var o = opcoes || {};
    if (!area()) return;

    /* A aparência é a DESTE momento: trocar o tema do personagem depois
       não muda esta rolagem, nem aqui nem no histórico. */
    var aparencia = o.aparencia !== undefined ? o.aparencia : (AR() ? AR().capturar() : null);
    var cartao = exibir(resultado, o, aparencia);

    historico.unshift({ quando: Date.now(), resultado: resultado });
    if (historico.length > 30) historico.pop();

    /* O FUNIL. Toda rolagem do sistema passa por mostrar(), então é
       aqui — e só aqui — que ela também vira linha no histórico da
       campanha. Nenhuma tela precisa lembrar de registrar; quem
       esquecer de chamar mostrar() não teria mostrado o dado também. */
    if (global.RAMAHistorico) {
      global.RAMAHistorico.registrar(resultado, {
        tipo: resultado.tipo || o.tipo,
        nome: o.nome || resultado.nome,
        critico: !!o.critico,
        aparencia: aparencia,
      });
    }

    return cartao;
  }

  /* Só apresentação: a rolagem já existe (de outro jogador, do
     histórico). Mesmo empilhamento, duração e fechamento das locais. */
  function exibir(resultado, opcoes, aparencia) {
    var caixa = area();
    if (!caixa || !resultado) return null;

    var cartao = montar(resultado, opcoes || {}, aparencia || null);
    caixa.appendChild(cartao);
    temporizar(cartao, caixa);
    arrumar(caixa);
    return cartao;
  }

  /* =================================================================
     O TEMPO DO CARTÃO
     -----------------------------------------------------------------
     Cinco segundos sem ninguém olhando. A contagem para enquanto a
     pessoa consulta — mouse em cima, foco de teclado dentro, dedo na
     tela, detalhes abertos — e recomeça inteira quando ela termina.

     Foco só conta quando é de TECLADO (:focus-visible): no celular, um
     toque deixa o botão focado até o próximo toque, e o cartão ficaria
     preso para sempre.
     ================================================================= */
  function temporizar(cartao, caixa) {
    var c = cartao.rolagem;
    var relogio = null, saida = null;
    var motivos = {};

    function sair() {
      /* O cartão pode ter ido para outro lugar (o painel da criatura
         repete o resultado dentro dele): aí ele fica. */
      if (cartao.parentNode !== caixa) return;
      cartao.classList.add("rolagem--saindo");
      saida = setTimeout(function () { if (cartao.parentNode === caixa) tirar(cartao); }, 220);
    }
    function reiniciar() {
      clearTimeout(relogio);
      clearTimeout(saida);
      cartao.classList.remove("rolagem--saindo");
      if (!c.consultada()) relogio = setTimeout(sair, DURACAO_MS);
    }
    function motivo(nome, vale) {
      if (vale) motivos[nome] = true; else delete motivos[nome];
      reiniciar();
    }
    c.consultada = function () { return c.aberta() || Object.keys(motivos).length > 0; };
    c.parar = function () { clearTimeout(relogio); clearTimeout(saida); };
    c.aoMudar = function () {
      /* Uma consulta por vez: abrir outra devolve a anterior ao tempo
         normal — é o que impede a pilha de crescer sem fim. */
      if (c.aberta()) {
        Array.prototype.forEach.call(caixa.children, function (outro) {
          if (outro !== cartao && outro.rolagem && outro.rolagem.aberta()) outro.rolagem.recolher();
        });
      }
      reiniciar();
      if (cartao.parentNode === caixa) arrumar(caixa);
    };

    cartao.addEventListener("pointerenter", function (ev) { if (ev.pointerType === "mouse") motivo("mouse", true); });
    cartao.addEventListener("pointerleave", function (ev) { if (ev.pointerType === "mouse") motivo("mouse", false); });
    cartao.addEventListener("pointerdown", function (ev) { if (ev.pointerType !== "mouse") motivo("toque", true); }, { passive: true });
    ["pointerup", "pointercancel"].forEach(function (nome) {
      cartao.addEventListener(nome, function (ev) { if (ev.pointerType !== "mouse") motivo("toque", false); }, { passive: true });
    });
    cartao.addEventListener("focusin", function (ev) {
      var teclado = false;
      try { teclado = ev.target.matches(":focus-visible"); } catch (e) { teclado = false; }
      if (teclado && !motivos.foco) c.veioDe = ev.relatedTarget && !cartao.contains(ev.relatedTarget) ? ev.relatedTarget : null;
      motivo("foco", teclado);
    });
    cartao.addEventListener("focusout", function (ev) { if (!cartao.contains(ev.relatedTarget)) motivo("foco", false); });
    /* Rolar os detalhes com o dedo termina em pointercancel e a lista
       continua andando: cada passo recomeça a contagem. `scroll` não
       sobe, então escuta na descida. */
    cartao.addEventListener("scroll", reiniciar, { passive: true, capture: true });
    reiniciar();
  }

  function tirar(cartao) {
    var caixa = cartao.parentNode;
    if (!caixa) return;
    var c = cartao.rolagem;
    if (c) c.parar();
    /* Quem dispensou pelo teclado volta para onde estava. */
    var volta = c && c.veioDe && cartao.contains(document.activeElement) ? c.veioDe : null;
    caixa.removeChild(cartao);
    if (volta && document.contains(volta)) volta.focus({ preventScroll: true });
    if (caixa === area()) arrumar(caixa);
  }

  /* =================================================================
     A PILHA
     -----------------------------------------------------------------
     Cabe na área útil (o max-height de .rolagens) sem cortar ninguém.
     Quando falta altura, nesta ordem:
       1. as antigas que ninguém consulta viram uma linha (nome e
          resultado), da mais velha para a mais nova;
       2. a consulta aberta cede altura (rola por dentro) até um tamanho
          ainda confortável;
       3. as mais velhas saem;
       4. a consulta cede até o mínimo dela, e a mais nova também;
       5. se nem assim (tela baixa com texto grande), a mais nova vira
          uma linha.
     A que está sendo consultada nunca é removida nem compactada — nem
     pela quinta rolagem.
     ================================================================= */
  function arrumar(caixa) {
    var cartoes = Array.prototype.filter.call(caixa.children, function (x) { return !!x.rolagem; });
    if (!cartoes.length) return;
    var estilo = global.getComputedStyle(caixa);
    var limite = parseFloat(estilo.maxHeight) || Math.round(global.innerHeight * 0.8);
    var vao = parseFloat(estilo.rowGap) || 0;
    var rolados = cartoes.map(function (x) { return x.rolagem.lerRolagem(); });

    function livre(x) { return x !== cartoes[cartoes.length - 1] && !x.rolagem.consultada(); }
    function soma() { return cartoes.reduce(function (t, x) { return t + x.offsetHeight; }, vao * (cartoes.length - 1)); }
    function retirarVelha() {
      var velha = cartoes.filter(livre)[0];
      if (!velha) return false;
      velha.rolagem.parar();
      cartoes.splice(cartoes.indexOf(velha), 1);
      caixa.removeChild(velha);
      return true;
    }

    cartoes.forEach(function (x) { x.style.maxHeight = limite + "px"; });
    while (cartoes.length > MAX_NA_TELA && retirarVelha());

    /* Em tela pequena as antigas encolhem antes, para a ficha continuar
       à vista; tirar e rolar por dentro, só pelo limite de verdade. */
    var pequena = global.innerWidth <= 640 || global.innerHeight <= 700;
    var folga = pequena ? Math.min(limite, global.innerHeight * 0.45) : limite;
    for (var i = 0; i < cartoes.length && soma() > folga; i++) {
      if (livre(cartoes[i])) cartoes[i].rolagem.compactar(true);
    }
    function ceder(x, minimo) {
      var sobra = soma() - limite;
      if (sobra > 0) x.style.maxHeight = Math.max(minimo, x.offsetHeight - Math.ceil(sobra)) + "px";
    }
    cartoes.forEach(function (x) { if (x.rolagem.aberta()) ceder(x, Math.max(ALTURA_DA_CONSULTA, x.rolagem.minimo())); });
    while (soma() > limite && retirarVelha());

    cartoes.filter(function (x) { return x.rolagem.aberta(); })
      .concat(cartoes.filter(function (x) { return !x.rolagem.aberta(); }).reverse())
      .forEach(function (x) { ceder(x, x.rolagem.minimo()); });
    var nova = cartoes[cartoes.length - 1];
    if (soma() > limite + 1 && cartoes.length > 1 && !nova.rolagem.consultada()) nova.rolagem.compactar(true);
    cartoes.forEach(function (x, k) { if (x.rolagem) x.rolagem.porRolagem(rolados[k]); });
  }

  var agendado = false;
  function agendar() {
    if (agendado) return;
    agendado = true;
    global.requestAnimationFrame(function () {
      agendado = false;
      var caixa = area();
      if (caixa) arrumar(caixa);
    });
  }
  global.addEventListener("resize", agendar);

  /* O tamanho muda sem a janela mudar: escala do texto, densidade, fonte
     que chega. O mesmo observador vale para a pilha e para os cartões
     soltos (prévias, painel da criatura). */
  var observador = global.ResizeObserver ? new global.ResizeObserver(function (entradas) {
    entradas.forEach(function (e) {
      var x = e.target;
      if (!x.rolagem) return;
      if (x.parentNode && x.parentNode === area()) agendar();
      else if (x.style.maxHeight) x.style.maxHeight = "";
      x.rolagem.medir();
    });
  }) : null;

  /* =================================================================
     LER O RESULTADO
     ================================================================= */

  /* "12 · falha" → { texto: "12", sucesso: false }. A indicação vem do
     campo do motor; registro antigo só tem o texto. */
  function vereditoDe(r) {
    var m = /^(.*) · (sucesso|falha)$/.exec(String(r.totalTexto || ""));
    if (!m) return null;
    return { texto: m[1], sucesso: typeof r.sucesso === "boolean" ? r.sucesso : m[2] === "sucesso" };
  }

  /* Os resultados de uma rolagem repetida, na ordem: [{ n, valor,
     sucesso?, detalhe, dados? }], ou null. Os números vêm do motor
     (`repeticoes`, `rodadas`); num registro antigo, das parcelas "#1",
     "#2"… que ele sempre guardou — nunca do texto junto. O veredito vem
     de `vereditos` (que atravessa a conta resumida), da execução ou, no
     registro antigo, do fim da conta; na falta dos três, nenhum. */
  function repeticoesDe(r) {
    var rodadas = lista(r.rodadas).filter(function (x) { return x && typeof x === "object"; });
    var numeradas = lista(r.parcelas).filter(ehNumerada);
    var valores = lista(r.repeticoes);
    if (valores.length < 2) valores = rodadas.length > 1 ? rodadas.map(function (x) { return x.valor; }) : numeradas.map(function (p) { return p.valor; });
    if (valores.length < 2) return null;
    var vereditos = typeof r.vereditos === "string" && r.vereditos.length === valores.length ? r.vereditos : "";
    return valores.map(function (v, i) {
      var rd = rodadas.length === valores.length ? rodadas[i] : null;
      var p = numeradas.length === valores.length ? numeradas[i] : null;
      var conta = p ? String(p.detalhe || "") : "";
      var fim = / — (sucesso|falha)$/.exec(conta);
      return {
        n: i + 1, valor: v,
        sucesso: vereditos ? { s: true, f: false }[vereditos.charAt(i)] : rd && typeof rd.sucesso === "boolean" ? rd.sucesso : fim ? fim[1] === "sucesso" : undefined,
        detalhe: fim ? conta.slice(0, fim.index) : conta,
        dados: rd ? lista(rd.dados) : null,
      };
    });
  }
  function ehNumerada(p) { return !!p && /^#\d+$/.test(String(p.rotulo)); }

  function parcelasDe(r) { return lista(r.parcelas).filter(function (p) { return p && (p.valor !== 0 || p.detalhe); }); }
  function textoDaParcela(p) { return p.rotulo + (p.detalhe ? " (" + p.detalhe + ")" : ""); }
  function plural(n, um, varios) { return n + " " + (n === 1 ? um : varios); }

  /* =================================================================
     AS FACES
     ================================================================= */

  /* As faces sorteadas. No dano todas contam, então nenhuma é
     destacada; na rolagem dependente só uma vale, e ela fica invertida.
     `marcas` (v5.0): uma por face — "fome" é o dado de Fome de Vampiro,
     com forma e texto próprios (nunca só a cor). */
  function facesDe(valores, x) {
    var marcas = lista(x.marcas);
    var marcou = false;
    var principal = x.principal;
    var dados = el("div.rolagem__dados", { "aria-hidden": "true" }, valores.map(function (valor, i) {
      var eleita = principal !== undefined && !marcou && valor === principal;
      if (eleita) marcou = true;
      var marca = { fome: "face--fome", explosao: "face--explosao", descartado: "face--descartada", critico: "face--critico" }[marcas[i]] || "";
      var dica = { fome: "Dado de Fome", explosao: "Dado de explosão", descartado: "Descartado (não soma)", critico: "Crítico" }[marcas[i]]
        || (eleita && valores.length > 1 ? "O dado que valeu" : null);
      return el("span.face", { class: [eleita ? "face--principal" : "", marca].filter(Boolean).join(" "), texto: textoDaFace(valor, x.fate), title: dica });
    }));
    var leitura = textoDasFaces(valores, marcas, x.fate) + (marcou && valores.length > 1 ? "; valeu " + textoDaFace(principal, x.fate) : "");
    return el("div.rolagem__faces", {}, [dados, el("span.so-leitor", { texto: "Dados: " + leitura })]);
  }

  function textoDaFace(valor, fate) { return fate ? (valor > 0 ? "+" : valor < 0 ? "−" : "0") : String(valor); }

  function principalDe(r) { return r.tipo !== "dano" && r.natural !== undefined && r.natural !== null ? r.natural : undefined; }

  /* "7, 3; de Fome: 10, 1" — o mesmo texto no cartão e no histórico.
     Malditos Goblins (v6.0): "6, 4; de explosão: 5". */
  function textoDasFaces(faces, marcas, fate) {
    var comuns = [], fome = [], explosao = [], descartados = [];
    lista(faces).forEach(function (v, i) {
      var m = marcas && marcas[i];
      var t = textoDaFace(v, fate);
      (m === "fome" ? fome : m === "explosao" ? explosao : m === "descartado" ? descartados : comuns).push(m === "critico" ? t + " (crítico)" : t);
    });
    var partes = [comuns.join(", ")];
    if (fome.length) partes.push("de Fome: " + fome.join(", "));
    if (explosao.length) partes.push("de explosão: " + explosao.join(", "));
    if (descartados.length) partes.push("descartados: " + descartados.join(", "));
    return partes.filter(Boolean).join("; ");
  }

  /* "40 dados · 6 descartados": o que o resumo diz quando não desenha. */
  function resumoDasFaces(quantas, marcas) {
    function conta(m) { return lista(marcas).filter(function (x) { return x === m; }).length; }
    var d = conta("descartado"), e = conta("explosao"), f = conta("fome"), c = conta("critico");
    return [plural(quantas, "dado", "dados"), d ? plural(d, "descartado", "descartados") : "", e ? plural(e, "de explosão", "de explosão") : "",
      f ? f + " de Fome" : "", c ? plural(c, "crítico", "críticos") : ""].filter(Boolean).join(" · ");
  }

  function selo(sucesso) {
    if (sucesso === undefined) return null;
    return el("span.rolagem__selo", { class: sucesso ? "rolagem__selo--sucesso" : "rolagem__selo--falha", texto: sucesso ? "✓ Sucesso" : "✗ Falha" });
  }

  /* =================================================================
     O CARTÃO
     ================================================================= */

  function montar(r, o, aparencia) {
    var critico = !!o.critico;
    var id = "rolagem-" + (++contadorCartao);
    var nome = o.nome || r.nome || "Rolagem";
    var expressao = String(r.expressao || "");
    var faces = lista(r.rolagens);
    var reps = repeticoesDe(r);
    var veredito = reps ? null : vereditoDe(r);
    /* As repetições têm as casas delas, e o veredito tem o selo: nenhum
       dos dois se repete nas parcelas. */
    var parcelas = parcelasDe(r).filter(function (p) { return !(reps && ehNumerada(p)) && !(veredito && /^(Sucesso|Falha)$/.test(p.rotulo)); });
    var notas = lista(o.notas).filter(Boolean).map(String);
    var acoes = lista(o.acoes || (o.acao ? [o.acao] : [])).filter(Boolean);

    var cortadas = !reps && lista(r.rodadas).length === 1;
    var muitasFaces = !reps && (faces.length > FACES_NO_RESUMO || cortadas);
    var contaLonga = parcelas.some(function (p) { return textoDaParcela(p).length > 70; });
    var variosDados = !reps && parcelas.some(function (p) { return /\(.*\).*\(/.test(String(p.detalhe || "")); });
    var mostraParcelas = parcelas.length >= (reps ? 1 : 2);
    var notasCortadas = notas.length > NOTAS_NO_RESUMO || notas.some(function (n) { return n.length > TEXTO_NO_RESUMO; });
    var extensa = !!reps || muitasFaces || contaLonga || variosDados || parcelas.length > PARCELAS_NO_RESUMO || notasCortadas || !!r.resumida;
    var larga = (reps && reps.length > 6) || muitasFaces || contaLonga;

    /* ---- o resumo ---- */

    var icone = AR() ? AR().icone(aparencia, "cartao") : null;
    var totalEscrito = reps ? "" : veredito ? veredito.texto : r.totalTexto ? String(r.totalTexto) : String(r.total !== undefined && r.total !== null ? r.total : r.principal !== undefined ? r.principal : "—");
    /* O texto do veredito é de antes de um bônus somado depois. */
    if (veredito && typeof r.total === "number" && Math.floor(r.total) === r.total) totalEscrito = String(r.total);
    var casas = [];
    var quantosSucessos = reps ? reps.filter(function (x) { return x.sucesso === true; }).length : 0;
    var julgadas = !!reps && reps.some(function (x) { return x.sucesso !== undefined; });
    var resumoDasRepeticoes = reps ? plural(reps.length, "resultado", "resultados") + (julgadas ? " · " + plural(quantosSucessos, "sucesso", "sucessos") : "") : "";

    var poucas = faces.length && faces.length <= 5 && !muitasFaces;
    var desenho = !reps && faces.length && !muitasFaces ? facesDe(faces, { marcas: r.marcas, fate: r.fate, principal: principalDe(r) }) : null;

    var resultado = reps
      ? el("div.rolagem__resultado.rolagem__resultado--repetido", {}, [
          el("div.rolagem__repeticoes-topo", {}, [icone, el("p.rolagem__contagem", { texto: resumoDasRepeticoes })]),
          el("ol.rolagem__repeticoes", { dataset: poucasEm(reps.length) }, reps.map(function (x) {
            var casa = el("button.rolagem__repeticao", {
              type: "button", "aria-pressed": "false",
              class: x.sucesso === undefined ? "" : x.sucesso ? "rolagem__repeticao--sucesso" : "rolagem__repeticao--falha",
              "aria-label": "Resultado " + x.n + ": " + x.valor + (x.sucesso === undefined ? "" : x.sucesso ? ", sucesso" : ", falha") + ". Ver a conta",
              onclick: function () { controle.alternarRepeticao(x.n); },
            }, [
              el("span.rolagem__repeticao-n", { texto: "#" + x.n }),
              el("span.rolagem__repeticao-valor", { texto: String(x.valor) }),
              x.sucesso === undefined ? null : el("span.rolagem__repeticao-marca", { texto: x.sucesso ? "✓" : "✗" }),
            ]);
            casas.push(casa);
            return el("li", {}, [casa]);
          })),
        ])
      /* O dado ao lado do resultado (v2.40). A grade reserva o espaço
         dele dos dois lados, para o total continuar no centro. */
      : el("div.rolagem__resultado", {}, [
          icone,
          el("div.rolagem__numeros", {}, [
            el("p.rolagem__total", { class: totalEscrito.length > 12 ? "rolagem__total--texto" : totalEscrito.length > 5 ? "rolagem__total--longo" : "", texto: totalEscrito }),
            veredito ? selo(veredito.sucesso) : null,
            poucas ? desenho : null,
          ]),
        ]);

    var corpo = el("div.rolagem__corpo", {}, [
      resultado,
      desenho && !poucas ? desenho : null,
      muitasFaces ? el("p.rolagem__contagem.rolagem__so-resumo", { texto: resumoDasFaces(cortadas ? facesDaRodada(r.rodadas[0]) : faces.length, r.marcas) }) : null,
      critico ? el("p.rolagem__marca", { texto: "Crítico" }) : null,
      mostraParcelas ? caixaDeParcelas(parcelas.slice(0, PARCELAS_NO_RESUMO), "rolagem__so-resumo") : null,
      /* O que a conta não mostra em números: dados que uma condição
         tirou, uma restrição que vale neste teste, a munição gasta. */
      notas.length ? el("div.rolagem__notas.rolagem__so-resumo", {}, notas.slice(0, NOTAS_NO_RESUMO).map(function (n) {
        return el("p.rolagem__nota", { texto: n, class: n.length > TEXTO_NO_RESUMO ? "rolagem__nota--cortada" : "" });
      })) : null,
    ]);

    /* ---- os detalhes, montados só quando abrem ---- */

    var detalhes = el("div.rolagem__detalhes", { id: id + "-detalhes", role: "region", "aria-label": "Detalhes da rolagem", "aria-live": "off", tabindex: "0", hidden: true });
    var alternar = el("button.r-botao.r-botao--mini.r-botao--fantasma.rolagem__alternar", {
      type: "button", "aria-expanded": "false", "aria-controls": id + "-detalhes", hidden: !extensa,
      onclick: function () { if (aberta) controle.recolher(); else controle.abrir(); },
    });
    var titulo = el("span.rolagem__nome", { texto: nome });
    /* A rolagem livre já traz a expressão no nome: não se repete. */
    var escrita = expressao && nome.indexOf(expressao) < 0 ? el("span.rolagem__expressao", { texto: expressao }) : null;
    var autor = o.autor ? el("p.rolagem__autor", { texto: o.autor }) : null;
    var curto = reps ? (reps.length <= 6 ? reps.map(function (x) { return x.valor + (x.sucesso === undefined ? "" : x.sucesso ? " ✓" : " ✗"); }).join(" · ") : resumoDasRepeticoes)
      : totalEscrito + (veredito ? (veredito.sucesso ? " · sucesso" : " · falha") : "") + (critico ? " · crítico" : "");

    var rodape = el("div.rolagem__acoes", {}, acoes.map(function (ac) {
      var botao = el("button.r-botao.r-botao--mini.rolagem__acao", {
        type: "button",
        texto: ac.rotulo,
        title: ac.dica || "",
        onclick: function () { ac.aoClicar(cartao, botao); },
      });
      return botao;
    }).concat([alternar]));

    var cartao = el("article.rolagem", {
      class: [
        critico ? "rolagem--critico" : "",
        r.tipo === "dano" ? "rolagem--dano" : "",
        reps ? "rolagem--repetida" : "",
        larga ? "rolagem--larga" : "",
        o.embutido ? "rolagem--embutida" : "",
      ].filter(Boolean).join(" "),
      onkeydown: function (ev) {
        /* Esc fecha a consulta, e só ela: a janela atrás continua. */
        if (ev.key === "Escape" && aberta) { ev.preventDefault(); ev.stopPropagation(); controle.recolher(); if (!alternar.hidden) alternar.focus(); }
      },
    }, [
      /* O botão de dispensar mora no cabeçalho, ao lado da expressão:
         solto por cima do cartão, ele cobria o dado. O cabeçalho não
         rola: identificação e fechar estão sempre à mão. */
      el("header.rolagem__topo", {}, [
        el("div.rolagem__titulos", {}, [titulo, escrita]),
        o.embutido ? null : el("button.r-icone.rolagem__fechar", {
          type: "button",
          "aria-label": "Dispensar resultado",
          onclick: function () { tirar(cartao); },
        }, [UI.simbolo("x", 12)]),
      ]),
      /* De quem é a rolagem, quando ela veio de outra pessoa. */
      autor,
      /* A forma de uma linha, para as antigas quando falta altura. */
      el("button.rolagem__curta", { type: "button", hidden: true, "aria-live": "off", "aria-label": "Ver a rolagem " + nome + (o.autor ? " de " + o.autor : "") + ": " + curto, texto: curto, onclick: function () { controle.abrir(); } }),
      corpo,
      detalhes,
      /* Uma ou várias ações depois do dado (rolar dano, Empenho, um
         poder de origem): cada uma é um botão, e quem a define decide se
         ela se desliga depois de usada. */
      rodape,
    ]);

    var aberta = false, escolhida = 0;

    function pintar() {
      cartao.classList.toggle("rolagem--aberta", aberta);
      detalhes.hidden = !aberta;
      alternar.setAttribute("aria-expanded", aberta ? "true" : "false");
      alternar.textContent = aberta ? "Recolher" : reps ? "Ver todas as contas" : "Ver detalhes";
      casas.forEach(function (casa, i) { casa.setAttribute("aria-pressed", aberta && escolhida === i + 1 ? "true" : "false"); });
      if (aberta) alternar.hidden = false;
      acertarRodape();
      if (!aberta) return;
      U.trocar(detalhes, reps ? detalhesDasRepeticoes() : detalhesComuns());
      detalhes.scrollTop = 0;
    }

    function identificacao() {
      return el("dl.rolagem__ficha", {}, [["Nome", nome], ["Quem rolou", o.autor], ["Expressão", expressao]].filter(function (x) { return x[1]; }).map(function (x) {
        return el("div", {}, [el("dt", { texto: x[0] }), el("dd", { texto: x[1] })]);
      }));
    }
    function observacoes() {
      return [
        notas.length ? el("div.rolagem__notas", {}, notas.map(function (n) { return el("p.rolagem__nota", { texto: n }); })) : null,
        r.resumida ? el("p.rolagem__nota", { texto: "A conta completa não coube no registro da campanha; os resultados estão todos aqui." }) : null,
      ];
    }
    function detalhesComuns() {
      var grupos = cortadas ? lista(r.rodadas[0].dados) : null;
      return [
        grupos ? el("div.rolagem__grupos", {}, grupos.map(grupoDeDados))
          : faces.length > FACES_DESENHADAS ? el("p.rolagem__conta", { texto: textoDasFaces(faces, r.marcas, r.fate) })
          : faces.length && muitasFaces ? facesDe(faces, { marcas: r.marcas, fate: r.fate, principal: principalDe(r) }) : null,
        parcelas.length ? caixaDeParcelas(parcelas) : null,
      ].concat(observacoes(), [identificacao()]);
    }
    function detalhesDasRepeticoes() {
      var quais = escolhida ? reps.filter(function (x) { return x.n === escolhida; }) : reps;
      return [
        el("div.rolagem__execucoes", {}, quais.map(function (x) {
          return el("section.rolagem__execucao", { "aria-label": "Resultado " + x.n }, [
            el("p.rolagem__execucao-topo", {}, [el("span", { texto: "#" + x.n }), el("strong", { texto: String(x.valor) }), selo(x.sucesso)]),
            x.dados ? el("div.rolagem__grupos", {}, x.dados.map(grupoDeDados)) : null,
            /* Só o dado já diz tudo; com modificador, a conta inteira. */
            x.detalhe && !(x.dados && x.dados.length === 1 && soODado(x)) ? el("p.rolagem__conta", { texto: x.detalhe }) : null,
          ]);
        })),
        escolhida ? el("button.r-botao.r-botao--mini.rolagem__todas", { type: "button", texto: "Ver todas as contas", onclick: function () { controle.abrir(); detalhes.focus({ preventScroll: true }); } }) : null,
        !escolhida && parcelas.length ? caixaDeParcelas(parcelas) : null,
        !escolhida && typeof r.total === "number" ? caixaDeParcelas([{ rotulo: parcelas.length ? "Soma de tudo" : "Soma das repetições", valor: r.total, semSinal: true }]) : null,
      ].concat(escolhida ? [] : observacoes(), escolhida ? [] : [identificacao()]);
    }

    /* As casas têm a largura do resultado mais comprido: todas iguais. */
    if (reps) {
      var letras = Math.max.apply(null, reps.map(function (x) { return String(x.valor).length + (x.sucesso === undefined ? 0 : 1); }));
      cartao.style.setProperty("--rep-letras", String(letras));
    }

    /* Sem ação e sem detalhes, o rodapé não ocupa lugar. */
    function acertarRodape() { rodape.hidden = !acoes.length && alternar.hidden; }

    var controle = cartao.rolagem = {
      aberta: function () { return aberta; },
      consultada: function () { return aberta; },
      aoMudar: function () {},
      parar: function () {},
      abrir: function () { aberta = true; escolhida = 0; this.compactar(false); pintar(); this.aoMudar(); },
      recolher: function () {
        aberta = false; escolhida = 0; pintar();
        if (!extensa) { alternar.hidden = true; acertarRodape(); this.medir(); }
        this.aoMudar();
      },
      alternarRepeticao: function (n) {
        if (aberta && escolhida === n) { this.recolher(); return; }
        aberta = true; escolhida = n; pintar(); this.aoMudar();
      },
      compactar: function (sim) {
        cartao.classList.toggle("rolagem--compacta", !!sim);
        cartao.querySelector(".rolagem__curta").hidden = !sim;
      },
      /* Nome ou expressão que não coube também abre os detalhes: no
         celular não existe dica ao passar o mouse. */
      medir: function () {
        if (extensa || aberta || cartao.classList.contains("rolagem--compacta")) return;
        var cortou = titulo.scrollHeight > titulo.clientHeight + 2 || (!!escrita && escrita.scrollWidth > escrita.clientWidth + 1);
        if (cortou) { alternar.hidden = false; acertarRodape(); }
      },
      /* O menor tamanho em que cabeçalho e rodapé ainda aparecem inteiros
         com o miolo (e os detalhes) rolando por dentro. */
      minimo: function () {
        function piso(x) { return Math.min(x.scrollHeight, parseFloat(global.getComputedStyle(x).minHeight) || 0); }
        if (cartao.classList.contains("rolagem--compacta")) return cartao.offsetHeight;
        return Math.ceil(cartao.offsetHeight - corpo.offsetHeight - detalhes.offsetHeight + piso(corpo) + (aberta ? piso(detalhes) : 0));
      },
      lerRolagem: function () { return [corpo.scrollTop, detalhes.scrollTop]; },
      porRolagem: function (p) { if (!p) return; corpo.scrollTop = p[0]; detalhes.scrollTop = p[1]; },
    };

    pintar();
    if (aparencia && AR()) AR().aplicar(cartao, aparencia);
    if (observador) observador.observe(cartao);
    return cartao;
  }

  function poucasEm(n) { return n === 4 || n === 2 ? { poucas: "2" } : n <= 6 ? { poucas: "3" } : {}; }
  function facesDaRodada(rd) { return lista(rd && rd.dados).reduce(function (t, d) { return t + lista(d && d.rolagens).length; }, 0); }
  function soODado(x) {
    var d = x.dados[0];
    return !!d && x.detalhe.indexOf(d.texto + " (") === 0 && x.detalhe.indexOf(")") === x.detalhe.length - 1;
  }

  /* Um dado da fórmula e as faces dele: "4d6d1  [5] [5] [5] [1]". */
  function grupoDeDados(d) {
    if (!d || typeof d !== "object") return null;
    var valores = lista(d.rolagens);
    return el("div.rolagem__grupo", {}, [
      el("span.rolagem__grupo-nome", { texto: String(d.texto || "Dados") + (d.sucessos !== undefined ? " → " + plural(d.sucessos, "sucesso", "sucessos") : "") }),
      valores.length > FACES_DESENHADAS ? el("p.rolagem__conta", { texto: textoDasFaces(valores, d.marcas, d.fate) })
        : valores.length ? facesDe(valores, { marcas: d.marcas, fate: d.fate, principal: d.eleito }) : null,
    ]);
  }

  function caixaDeParcelas(parcelas, classe) {
    return el("div.rolagem__parcelas", { class: classe || "" }, parcelas.map(function (p) {
      return el("div.rolagem__parcela", {}, [
        el("span", { texto: textoDaParcela(p) }),
        el("span", { texto: p.semValor ? "" : p.semSinal ? String(p.valor) : U.comSinal(p.valor) }),
      ]);
    }));
  }

  /* =================================================================
     A LINHA DO HISTÓRICO
     -----------------------------------------------------------------
     O mesmo resultado, resumido: { total, selo, casas, extensa }.
     `extensa` diz se há o que abrir — e os detalhes são o cartão de
     sempre, com `embutido` (sem dispensar nem tempo).
     ================================================================= */
  function linha(r) {
    var reps = repeticoesDe(r);
    var v = reps ? null : vereditoDe(r);
    return {
      total: reps ? plural(reps.length, "resultado", "resultados") : v ? v.texto : r.totalTexto ? String(r.totalTexto) : String(r.total !== null && r.total !== undefined ? r.total : "—"),
      selo: v ? selo(v.sucesso) : null,
      casas: reps ? el("ol.rolagem__repeticoes.rolagem__repeticoes--linha", {}, reps.map(function (x) {
        return el("li.rolagem__repeticao", { class: x.sucesso === undefined ? "" : x.sucesso ? "rolagem__repeticao--sucesso" : "rolagem__repeticao--falha" }, [
          el("span.rolagem__repeticao-n", { texto: "#" + x.n }),
          el("span.rolagem__repeticao-valor", { texto: String(x.valor) }),
          x.sucesso === undefined ? null : el("span.rolagem__repeticao-marca", { texto: x.sucesso ? "✓" : "✗" }),
        ]);
      })) : null,
      extensa: !!reps || lista(r.rolagens).length > FACES_NO_RESUMO || parcelasDe(r).some(function (p) { return p.detalhe; }) || parcelasDe(r).length > 1,
    };
  }

  /* Rolagem livre (v9.11.0): um campo pequeno para qualquer expressão
     — "1d20+5", "2d6*2", "max(1d8, 1d8) + 3", "(@AGI)d20" — somando
     todos os dados, pelo mesmo leitor de fórmulas de RAMADados (nada de
     eval). Não mexe na ficha: só rola e passa pelo funil de mostrar().
       opcoes.valorDe(nome) → número   os @atributos da ficha, se houver */
  function campoLivre(opcoes) {
    var o = opcoes || {};
    var id = "rolagem-livre-" + (++contadorLivre);
    var entrada = el("input.r-entrada.rolagem-livre__entrada", {
      id: id, type: "text", autocomplete: "off", spellcheck: "false",
      maxlength: global.RAMADados ? global.RAMADados.MAX_FORMULA : 200,
      placeholder: global.RAMADados.EXEMPLOS_DA_SINTAXE,
      "aria-describedby": id + "-erro",
      title: global.RAMADados.AJUDA_DA_SINTAXE,
    });
    var erro = el("p.t-mini.t-erro.rolagem-livre__erro", { id: id + "-erro", role: "alert" });
    function rolarAgora(ev) {
      if (ev) ev.preventDefault();
      var texto = U.aparar(entrada.value);
      erro.textContent = "";
      entrada.classList.remove("r-entrada--erro");
      if (!texto) { entrada.focus(); return; }
      var r = global.RAMADados.formula({ nome: "Rolagem livre", formula: texto, contagem: "soma", valorDe: o.valorDe || null });
      if (!r.ok) {
        erro.textContent = r.mensagem || "Não deu para ler essa expressão.";
        entrada.classList.add("r-entrada--erro");
        return;
      }
      mostrar(r, { nome: "Rolagem livre · " + r.expressao });
    }
    return el("form.rolagem-livre", { onsubmit: rolarAgora, "aria-label": "Rolagem livre" }, [
      el("div.rolagem-livre__linha", {}, [
        el("label.t-mini.rolagem-livre__rotulo", { for: id, texto: "Rolagem livre" }),
        entrada,
        el("button.r-botao.r-botao--mini", { type: "submit", texto: "Rolar" }),
      ]),
      erro,
    ]);
  }
  var contadorLivre = 0;

  function limpar() {
    var caixa = area();
    if (caixa) U.limpar(caixa);
  }

  /* Dois exemplos fixos para as prévias de tema (Perfil e editor): o
     teste comum e a rolagem repetida. O MESMO cartão de uma sessão; nada
     é rolado nem registrado. */
  var EXEMPLOS = [
    { nome: "Acrobacia", r: { tipo: "pericia", expressao: "3d20+5", rolagens: [20, 13, 12], natural: 20, total: 25,
      parcelas: [{ rotulo: "Dado (AGI)", valor: 20 }, { rotulo: "Treinado", valor: 5 }] } },
    { nome: "Rolagem livre", r: { tipo: "soma", expressao: "6#4d6d1", total: 75, repeticoes: [7, 15, 11, 9, 18, 15],
      totalTexto: "7 · 15 · 11 · 9 · 18 · 15", rolagens: [], parcelas: [] } },
  ];

  function previas(aparencia) {
    return EXEMPLOS.map(function (x) { return montar(x.r, { nome: x.nome }, aparencia || null); });
  }

  global.RAMARolagens = {
    mostrar: mostrar,
    exibir: exibir,
    cartao: function (resultado, opcoes, aparencia) { return montar(resultado || {}, opcoes || {}, aparencia || null); },
    limpar: limpar,
    campoLivre: campoLivre,
    textoDasFaces: textoDasFaces,
    previas: previas,
    linha: linha,
    repeticoesDe: repeticoesDe,
    vereditoDe: vereditoDe,
    historico: function () { return historico.slice(); },
  };
})(window);
