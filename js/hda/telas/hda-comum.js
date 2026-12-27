/* =====================================================================
   R.A.M.A. — Hora de Aventura · o que as telas compartilham
   ---------------------------------------------------------------------
   Nenhuma regra mora aqui: o motor (js/hda/motor.js), a ficha
   (js/hda/regras.js) e a mesa (js/hda/mesa.js) validam e aplicam.

     RAMAHdATela  botões com motivo, o d6 com face, classe e texto (nunca
                  só cor), a reserva com a origem de cada parcela, os
                  estados com duração, a saúde em caixas, a fonte (página
                  do livro) e a consulta de uma regra
     RAMAHdAJogo  a mesa de uma FICHA: numa campanha de Hora de Aventura,
                  a Mesa de Ooo (lida do servidor, operada pelo servidor
                  com opId e acompanhada pela sincronia); sem campanha, a
                  MESA LOCAL guardada na própria ficha, operada aqui com
                  o mesmo motor (o próprio herói + oponentes digitados)
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;
  function K() { return global.RAMAHdACatalogo; }
  function M() { return global.RAMAHdAMotor; }
  function R() { return global.RAMAHdA; }
  function MS() { return global.RAMAHdAMesa; }
  function UI() { return global.RAMAUI; }

  function botao(texto, aoClicar, opcoes) {
    var o = opcoes || {};
    return el("button.r-botao" + (o.mini === false ? "" : ".r-botao--mini") + (o.classe ? "." + o.classe : ""), {
      type: "button", texto: texto, disabled: !!o.motivo, title: o.motivo || o.dica || "",
      "aria-label": o.rotulo || null, dataset: o.dataset || null,
      onclick: function (ev) { if (!o.motivo) aoClicar(ev); },
    });
  }
  /* O motivo ao lado do botão (no celular não há passar o mouse). */
  function motivo(t) { return t ? el("p.hda-motivo", { texto: t }) : null; }

  function rolador() {
    if (global.RAMADados && global.RAMADados.rolar) return global.RAMADados.rolar("1d6").rolagens[0];
    return 1 + Math.floor(Math.random() * 6);
  }
  function novaOperacao() { return global.RAMAApi && global.RAMAApi.novaOperacao ? global.RAMAApi.novaOperacao() : "op-" + U.uuid(); }

  /* ---------------------------------------------------------------
     DADOS
     --------------------------------------------------------------- */
  var CLASSES = { falha: "falha", normal: "sucesso", magnifico: "magnífico" };
  function classeDe(d, limiar) { return M().classeDoDado(d, limiar); }
  /* Um d6 da rolagem: face, classe (falha / sucesso / magnífico) em
     texto e marca, e as marcas de convertido, extra e repetido. */
  function dado(d, limiar, opcoes) {
    var o = opcoes || {};
    var c = classeDe(d, limiar);
    var extras = [];
    if (d.convertido) extras.push("6 convertido (conta como sucesso normal)");
    if (d.somouExtra) extras.push("somou um dado");
    if (d.origem === "extra") extras.push("dado extra de conversão");
    if (d.origem === "bonus") extras.push("dado somado por proeza");
    if (d.anteriores && d.anteriores.length) extras.push("repetido (antes: " + d.anteriores.join(", ") + ")");
    var rotulo = "dado " + d.face + ", " + CLASSES[c] + (extras.length ? ", " + extras.join(", ") : "");
    var marca = d.convertido ? "↻" : c === "magnifico" ? "★" : c === "normal" ? "✓" : "✗";
    var corpo = [
      el("span.hda-dado__face", { texto: String(d.face) }),
      el("span.hda-dado__marca", { "aria-hidden": "true", texto: marca }),
    ];
    var classes = "hda-dado.hda-dado--" + c + (d.convertido ? ".hda-dado--convertido" : "") + (d.origem !== "base" ? ".hda-dado--extra" : "") + (o.selecionado ? ".hda-dado--sel" : "");
    if (o.aoClicar) return el("button." + classes, { type: "button", "aria-pressed": String(!!o.selecionado), "aria-label": rotulo, title: rotulo, onclick: o.aoClicar }, corpo);
    return el("span." + classes, { role: "img", "aria-label": rotulo, title: rotulo }, corpo);
  }
  function linhaDeDados(rolagem, opcoes) {
    var o = opcoes || {};
    if (!rolagem) return null;
    var c = M().contar(rolagem);
    var falhas = rolagem.dados.filter(function (d) { return classeDe(d, rolagem.limiar) === "falha" && !d.convertido; }).length;
    function item(classe, marca, n, um, varios) { return el("span.hda-placar__item.hda-placar__item--" + classe, { texto: marca + " " + n + " " + (n === 1 ? um : varios) }); }
    /* O placar em marca, número e nome (nunca só cor). A frase completa é
       do leitor de tela; aparece quando diz algo que o placar não diz. */
    var aMais = c.automaticos || c.anuladosPorUns || rolagem.externa || (rolagem.limiar || 4) !== 4;
    return el("div.hda-rolagem" + (o.grande ? ".hda-rolagem--grande" : ""), {}, [
      !rolagem.dados.length ? el("p.hda-dica", { texto: "Nenhum dado sobrou nesta jogada: as penalidades levaram todos." }) : el("div.hda-rolagem__dados", {}, rolagem.dados.map(function (d) { return dado(d, rolagem.limiar, { selecionado: o.selecionados && o.selecionados.indexOf(d.id) >= 0, aoClicar: o.aoClicar ? function () { o.aoClicar(d); } : null }); })),
      rolagem.dados.length && !o.semPlacar ? el("p.hda-placar", { "aria-hidden": "true" }, [
        c.normais || !c.magnificos ? item("normal", "✓", c.normais, "sucesso", "sucessos") : null,
        c.magnificos ? item("magnifico", "★", c.magnificos, "magnífico", "magníficos") : null,
        falhas ? item("falha", "✗", falhas, "falha", "falhas") : null,
      ]) : null,
      el("p.hda-rolagem__conta.so-leitor", { texto: contagemTexto(c, rolagem) }),
      aMais ? el("p.hda-rolagem__conta", { "aria-hidden": "true", texto: maiuscula(extrasDaConta(c, rolagem).join(" · ")) }) : null,
    ]);
  }
  function contagemTexto(c, rolagem) {
    var partes = [c.normais + (c.normais === 1 ? " sucesso normal" : " sucessos normais"), c.magnificos + " magnífico" + (c.magnificos === 1 ? "" : "s")];
    return partes.concat(extrasDaConta(c, rolagem, true)).join(" · ");
  }
  /* O que o placar (sucessos, magníficos, falhas) não diz sozinho. */
  function extrasDaConta(c, rolagem, comLimiar) {
    var partes = [], limiar = rolagem && rolagem.limiar || 4;
    if (c.automaticos) partes.push(c.automaticos + " automático" + (c.automaticos === 1 ? "" : "s") + " (já somado aos normais)");
    if (c.anuladosPorUns) partes.push(c.anuladosPorUns + " anulado" + (c.anuladosPorUns === 1 ? "" : "s") + " por 1 (para baixo)");
    if (comLimiar || (limiar !== 4 && rolagem.dados && rolagem.dados.length)) partes.push("sucesso em " + limiar + "+");
    if (rolagem && rolagem.externa) partes.push("dados informados pela mesa");
    return partes;
  }
  function maiuscula(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  /* +2 / −1, com o sinal de menos tipográfico. */
  function sinal(n) { n = Number(n) || 0; return n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0"; }

  /* A reserva com a origem de cada parcela (p. 62–63). Na visão de quem
     não controla o personagem, a mesa manda só os dados e o limiar (as
     parcelas ficam com quem rola): sai só o total. */
  function reserva(r) {
    if (!r) return null;
    var linhas = (Array.isArray(r.partes) ? r.partes : []).map(function (p) {
      var v = p.automatico ? "+" + p.automatico + " automático" : p.dificuldade ? "+" + p.dificuldade + " dificuldade" : p.origem === "atributo" ? String(p.valor) : sinal(p.valor);
      return el("li", {}, [el("span", { texto: p.texto || p.origem }), el("strong", { texto: v })]);
    });
    (Array.isArray(r.limiares) ? r.limiares : []).forEach(function (l) { linhas.push(el("li", {}, [el("span", { texto: l.texto }), el("strong", { texto: l.modo === "facilita" ? "sucesso em 3+" : "sucesso em 5+" })])); });
    return el("div.hda-reserva" + (r.soPartes ? ".hda-reserva--partes" : ""), {}, [
      linhas.length ? el("ul.hda-reserva__partes", {}, linhas) : null,
      r.soPartes ? null : el("p.hda-reserva__total", {}, [
        el("strong", { texto: r.dados + " dado" + (r.dados === 1 ? "" : "s") }),
        el("span", { texto: " · sucesso em " + r.limiar + "+" + (r.automaticos ? " · " + r.automaticos + (r.automaticos === 1 ? " automático" : " automáticos") : "") + (r.dificuldadeExtra ? " · dificuldade +" + r.dificuldadeExtra : "") }),
      ]),
      r.falhaAutomatica ? el("p.hda-aviso", { texto: "Falha automática: " + r.falhaAutomatica + "." }) : null,
      r.bloqueio ? el("p.hda-aviso", { texto: "Bloqueado por " + r.bloqueio + "." }) : null,
      r.assistidos && r.assistidos.length ? el("p.t-mini", { texto: "A combinar com o mestre: " + r.assistidos.map(function (a) { return a.texto; }).join("; ") + "." }) : null,
    ]);
  }

  /* O painel do site, com o conteúdo em grupos espaçados. */
  function painel(titulo, conteudo, o) { return UI().painel(titulo, el("div.hda-corpo", {}, [].concat(conteudo)), o); }

  /* ---------------------------------------------------------------
     ESTADOS E SAÚDE
     --------------------------------------------------------------- */
  function nomeEstado(chave, bloco) {
    var d = M().defEstado(chave, bloco && bloco.estadosHomebrew);
    return d.nome || chave;
  }
  function chipEstado(e, opcoes) {
    var o = opcoes || {};
    var d = M().defEstado(e.chave);
    var txt = (d.nome || e.chave) + (e.parametro ? " (" + e.parametro + ")" : "") + " · " + M().rotuloDaDuracao(e.duracao) + (e.suspenso ? " · ignorado neste turno" : "") + (e.intensidade ? " · +" + e.intensidade : "");
    return el("span.hda-estado" + (e.suspenso ? ".hda-estado--suspenso" : ""), { title: d.resumo || "", dataset: { estado: e.chave } }, [
      el("span", { texto: txt }),
      o.aoRemover ? el("button.hda-estado__x", { type: "button", "aria-label": "Tirar " + (d.nome || e.chave), texto: "×", onclick: function () { o.aoRemover(e); } }) : null,
    ]);
  }
  function caixasDeSaude(total, dano, opcoes) {
    var o = opcoes || {};
    var caixas = [];
    for (var i = 0; i < Math.max(total, 0); i++) caixas.push(el("span.hda-caixa" + (i < dano ? ".hda-caixa--marcada" : ""), { "aria-hidden": "true" }));
    var rot = "Saúde: " + Math.max(0, total - dano) + " de " + total + " caixa" + (total === 1 ? "" : "s") + " livres" + (o.derrotado ? ", fora de combate" : "");
    return el("div.hda-saude", { role: "img", "aria-label": rot, title: o.partes ? o.partes.map(function (p) { return p.texto + " " + sinal(p.valor); }).join(" · ") : rot }, [
      caixas.length ? el("span.hda-saude__caixas", {}, caixas) : el("span.t-mini", { texto: "sem caixas" }),
      el("span.hda-saude__texto", { texto: Math.max(0, total - dano) + "/" + total }),
      o.derrotado ? el("span.r-etiqueta.r-etiqueta--aviso", { texto: "Fora de combate" }) : null,
    ]);
  }

  function fonte(pagina) {
    if (!pagina) return el("span.hda-fonte", { texto: "Homebrew" });
    return el("span.hda-fonte", { title: "Hora de Aventura RPG (RetroPunk, 2017), p. " + pagina, texto: "p. " + pagina });
  }
  function consulta(titulo, texto, pagina) {
    return UI().modal({ titulo: titulo, classe: "hda-consulta", fundoFecha: true, conteudo: [pagina ? el("p.t-mini", { texto: "Hora de Aventura RPG, p. " + pagina }) : null, el("p", { texto: texto })] });
  }
  /* As três formas de aplicação (automática, condicional, assistida). */
  function aplicacaoDe(ef) {
    return R() && R().aplicacaoDoEfeito ? R().aplicacaoDoEfeito(ef) : (ef.aplicacao || (ef.tipo === "narrativo" ? "assistido" : "automatico"));
  }
  var ROTULO_APLICACAO = { automatico: "automático", condicional: "condicional", assistido: "assistido" };

  function nomeAtributo(a) { return M().rotuloAtributo(a); }

  /* ---------------------------------------------------------------
     A APRESENTAÇÃO
     ---------------------------------------------------------------
     A interface é sempre a do R.A.M.A. (Legacy ou Modern20, clara ou
     escura): superfícies, letra, botões, campos e abas são os da casa.
     A apresentação decide se as PEÇAS da personagem trazem a arte do
     livro:

       "tematica"  (padrão) o retrato na nuvem da folha, os emblemas dos
                   atributos, os corações, o escudo e a medalha, as cenas
                   das cartas de estado e a letra da folha em nomes
       "rama"      as mesmas peças na linguagem da casa, sem arte nenhuma

     Só camada visual: dados, motor e contratos são os mesmos. Ainda sem
     seletor: a escolha entra pelo atributo data-hda-apresentacao da raiz. */
  function apresentacao() {
    var raiz = typeof document !== "undefined" && document.documentElement;
    return raiz && raiz.getAttribute("data-hda-apresentacao") === "rama" ? "rama" : "tematica";
  }
  function tematica() { return apresentacao() === "tematica"; }
  function classeTema() { return tematica() ? "hda-tema" : "hda-rama"; }
  /* Toda arte aqui é do livro (docs/HDA.md, "De onde vem a arte") e fica
     ao lado do texto que a diz: por isso, decorativa para quem ouve. Na
     apresentação "rama" não há arte: quem chama recebe null. */
  function arte(caminho) { return U.url("assets/hda/" + caminho); }
  function figura(caminho, classe) {
    if (!tematica()) return null;
    return el("img" + (classe ? "." + classe : ""), { src: arte(caminho), alt: "", "aria-hidden": "true", decoding: "async", draggable: "false" });
  }
  /* O emblema de um atributo com o valor dentro, como na folha dos
     Personagens ilustres (p. 134). Sem arte, o valor num quadro. */
  function emblema(a, valor, classe) {
    return el("span.hda-emblema" + (classe ? "." + classe : ""), { "aria-hidden": "true", dataset: { atributo: a } }, [
      figura("emblemas/" + a + ".svg", "hda-emblema__arte"),
      valor == null ? null : el("span.hda-emblema__valor", { texto: String(valor) }),
    ]);
  }
  /* O símbolo de um atributo (p. 20), na cor do texto ao redor. */
  function glifo(a) { return tematica() ? el("span.hda-glifo", { "aria-hidden": "true", dataset: { atributo: a } }) : null; }
  /* A cena da carta de um estado do livro (p. 128–131). */
  function cena(chave) { return (K().ESTADO_POR_CHAVE || {})[chave] && !((K().ESTADOS_HOMEBREW || {})[chave]) ? figura("estados/" + chave + ".webp", "hda-cena") : null; }
  /* Lista vazia: o que ela guarda e o caminho. */
  function nada(texto, acoes) { return el("div.hda-nada", {}, [el("p.hda-vazio", { texto: texto })].concat(acoes || [])); }
  /* Número de contagem: 10000 se lê 10.000. */
  function numero(v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  /* As iniciais para o retrato vazio (duas letras no máximo). */
  function iniciais(nome) {
    var p = String(nome || "").trim().split(/\s+/).filter(Boolean);
    if (!p.length) return "?";
    return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
  }
  /* Os corações da saúde: cheio = livre, vazio = dano; a contagem vai
     escrita. Muitos níveis viram 1 coração e o número. */
  function coracao(cheio) { return figura("ficha/coracao" + (cheio ? "-cheio" : "") + ".svg", "hda-coracao") || el("span.hda-caixa" + (cheio ? "" : ".hda-caixa--marcada"), { "aria-hidden": "true" }); }
  function coracoes(cap, dano, opcoes) {
    var o = opcoes || {};
    var livres = Math.max(0, cap - dano);
    var lista = [];
    if (cap <= (o.maximo || 12)) for (var i = 0; i < cap; i++) lista.push(coracao(i < livres));
    else lista.push(coracao(livres > 0));
    return el("span.hda-coracoes" + (o.derrotado ? ".hda-coracoes--derrotado" : ""), { role: "img", "aria-label": "Saúde " + livres + " de " + cap + (o.derrotado ? ", fora de combate" : "") }, [
      el("span.hda-coracoes__fila", { "aria-hidden": "true" }, lista),
      el("span.hda-coracoes__conta", { "aria-hidden": "true", texto: livres + "/" + cap }),
    ]);
  }
  function nomeAcao(k) {
    if (k === "conjurar") return "Conjurar";
    var a = (K().ACAO_POR_CHAVE || {})[k];
    return a ? a.nome : k;
  }
  /* =================================================================
     EDITAR COM A JANELA ABERTA
     -----------------------------------------------------------------
     Uma janela de edição abre com uma cópia do registro, e a ficha
     continua viva por baixo: a mesa consome uma poção, a outra aba muda
     o efeito de um encantamento, alguém tira o objeto. Guardar aplica só
     o que a PESSOA mudou, sobre o registro de agora:

       conciliarEdicao(abertura, minha, agora, campos)
         → { registro, mudou, conflitos: [{ campo, meu, de }] }
         abertura  o registro como estava quando a janela abriu
         minha     o que está escrito na janela
         agora     o registro que está na ficha
         campos    só estes campos são da janela; o resto é da ficha

     O campo que os dois lados mudaram para valores diferentes vira um
     conflito (nada é escolhido sozinho). Listas simples juntam o que
     cada lado pôs e tirou.
     ================================================================= */
  function igual(a, b) { return estavel(a == null ? "" : a) === estavel(b == null ? "" : b); }
  function juntarListas(abertura, minha, agora) {
    var saida = agora.filter(function (k) { return !(abertura.indexOf(k) >= 0 && minha.indexOf(k) < 0); });
    minha.forEach(function (k) { if (abertura.indexOf(k) < 0 && saida.indexOf(k) < 0) saida.push(k); });
    return saida;
  }
  function conciliarEdicao(abertura, minha, agora, campos) {
    var registro = Object.assign({}, agora), conflitos = [], mudou = false;
    campos.forEach(function (k) {
      if (igual(minha[k], abertura[k])) return;
      if (Array.isArray(minha[k])) { registro[k] = juntarListas(abertura[k] || [], minha[k], agora[k] || []); if (!igual(registro[k], agora[k])) mudou = true; return; }
      if (igual(minha[k], agora[k])) return;
      if (!igual(abertura[k], agora[k])) { conflitos.push({ campo: k, meu: minha[k], de: agora[k] }); return; }
      registro[k] = minha[k]; mudou = true;
    });
    return { registro: registro, mudou: mudou, conflitos: conflitos };
  }
  /* A ficha mais nova que der para ter antes de confirmar: se não houver
     nada desta aba esperando para subir, busca a do servidor (a janela
     aberta não redesenha sozinha). Sem rede ou demorando, segue com a
     que está aqui: a conciliação do salvamento confere de novo. */
  function fichaFresca() {
    var P = global.RAMAFichaPainel;
    if (!P || !P.recarregarSeLivre || (global.RAMAApi && global.RAMAApi.modoDemonstracao && global.RAMAApi.modoDemonstracao())) return Promise.resolve();
    return new Promise(function (pronto) {
      var prazo = setTimeout(pronto, 6000);
      var fim = function () { clearTimeout(prazo); pronto(); };
      try { Promise.resolve(P.recarregarSeLivre()).then(fim, fim); } catch (e) { fim(); }
    });
  }
  /* A pessoa ainda pode mudar esta ficha? O acesso pode ter mudado com a
     janela aberta: sem isto, a tela diria "guardado" e nada subiria. */
  function podeGravar(ctx) {
    if (ctx.podeEditar()) return true;
    UI().avisoAtencao("Seu acesso a esta ficha mudou para leitura: nada foi gravado. O que você escreveu continua na janela.");
    return false;
  }

  function narrar(texto, grave) { if (texto) UI().aviso(texto, { tipo: grave ? "atencao" : "info", duracao: grave ? 8000 : 5000 }); }

  /* =================================================================
     A MESA DE UMA FICHA
     ================================================================= */
  /* leituras: a resposta mais velha nunca cobre a mais nova (rev), e a
     de outra campanha (troca no meio) é descartada. */
  var lido = { campanhaId: "", dados: null, erro: "", tentado: false, carregando: null, sincronia: null, ocupado: false, leituras: U.ordemDeLeituras() };
  function campanhaDe(ctx) { return ctx && ctx.ficha && ctx.ficha.campanhaId ? String(ctx.ficha.campanhaId) : ""; }

  /* -----------------------------------------------------------------
     Ação de resposta incerta (rede caiu, gravação parcial): fica na
     sessão do navegador, com a conta que a fez, o opId e a revisão da
     mesa que a pessoa via. “Tentar de novo”, até depois de recarregar a
     página, manda os mesmos: o servidor não aplica duas vezes, nem por
     cima do que se decidiu depois. Sai quando ele responde de verdade.
     ----------------------------------------------------------------- */
  var CHAVE_PENDENTE = "rama:hda:pendente:", MAX_PENDENTES = 8;
  function estavel(v) {
    if (Array.isArray(v)) return "[" + v.map(estavel).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ":" + estavel(v[k]); }).join(",") + "}";
    return JSON.stringify(v === undefined ? null : v);
  }
  /* "" quando entraram com outra conta neste navegador: não lê nem guarda. */
  function chavePendentes(cid, quem) {
    var A = global.RAMAAuth, a = A && A.agente && A.agente();
    return a && a.id && cid && !(A.contaMudou && A.contaMudou()) ? CHAVE_PENDENTE + a.id + ":" + cid + ":" + (quem || "mesa") : "";
  }
  function lerPendentes(cid, quem) {
    var chave = chavePendentes(cid, quem);
    try { return (chave && JSON.parse(global.sessionStorage.getItem(chave)) || []).filter(function (p) { return p && p.opId && p.op; }); } catch (e) { return []; }
  }
  function guardarPendentes(cid, quem, l) {
    var chave = chavePendentes(cid, quem);
    try { if (chave && l.length) global.sessionStorage.setItem(chave, JSON.stringify(l.slice(-MAX_PENDENTES))); else if (chave) global.sessionStorage.removeItem(chave); } catch (e) { /* sem espaço: segue sem a garantia */ }
  }
  /* Uma decisão tomada agora, vendo a revisão `rev`. Se a mesma ação ficou
     sem resposta, é com o id dela que vai, ainda que ela tenha saído da faixa:
     a API faz a mesma conta (gesto, em js/api.js). */
  var largadas = {};
  function chaveDaAcao(cid, op) { return global.RAMAApi.comoPedido([cid, op]); }
  function novaTentativa(cid, quem, op, rev) {
    var chave = chaveDaAcao(cid, op), l = lerPendentes(cid, quem), antes = l.filter(function (p) { return chaveDaAcao(cid, p.op) === chave; })[0];
    var t = { opId: antes ? antes.opId : largadas[chave] || novaOperacao(), op: op, rev: rev };
    guardarPendentes(cid, quem, l.filter(function (p) { return p !== antes; }).concat([t]));
    return t;
  }
  /* Sai da lista. `op`: sem que o servidor tenha respondido. */
  function largar(cid, quem, opId, op) {
    if (op) largadas[chaveDaAcao(cid, op)] = opId;
    else Object.keys(largadas).forEach(function (k) { if (largadas[k] === opId) delete largadas[k]; });
    guardarPendentes(cid, quem, lerPendentes(cid, quem).filter(function (p) { return p.opId !== opId; }));
  }
  /* As faixas das que ficaram sem resposta. A que não vale mais sai, com o
     porquê: já tinha chegado, ou a mesa mudou depois dela. `noAr` é a que
     está indo agora; `tentar(p)` manda de novo. */
  function faixasPendentes(cid, quem, dados, noAr, tentar, redesenhar) {
    var e = dados && (dados.estado || dados.vista);
    return lerPendentes(cid, quem).filter(function (p) {
      if (p.opId === noAr) return false;
      var s = e && MS().superada(e, p.op, p.rev, dados.rev), chegou = s && s.por === p.opId;
      /* Chegou, mas falta gravar uma ficha: é a tentativa que termina. */
      if (!s || (chegou && dados.pendentes)) return true;
      /* Quem fizer de novo o que só troca um valor está escolhendo sobre o de
         agora: é outra ação. O que soma continua com o id, porque pode ter somado. */
      var outra = chegou || MS().assuntosDe(p.op).length > 0;
      largar(cid, quem, p.opId, outra ? null : p.op);
      if (outra) global.RAMAApi.encerrarGesto(p.opId);
      if (chegou) UI().avisoOk("A ação que ficou sem resposta (" + nomeDaOperacao(p.op) + ") tinha chegado, e já vale.");
      else UI().avisoAtencao("Uma ação ficou sem resposta (" + nomeDaOperacao(p.op) + ") e a mesa mudou depois: ela não será mais enviada. Confira como está e, se ainda quiser, faça de novo.", { duracao: 12000 });
      return false;
    }).map(function (p) {
      return el("div.hda-aviso.hda-aviso--rede", { role: "status" }, [
        el("p", { texto: "Uma ação da mesa ficou sem resposta (" + nomeDaOperacao(p.op) + "). Tente de novo: ela não é aplicada duas vezes." }),
        el("div.faixa", {}, [
          /* O botão de uma que já saiu não manda nada. */
          botao("Tentar de novo", function () { if (lerPendentes(cid, quem).some(function (z) { return z.opId === p.opId; })) tentar(p); }, { classe: "r-botao--principal" }),
          botao("Descartar", function () {
            UI().confirmar({ titulo: "Descartar a ação pendente?", texto: "Se ela chegou ao servidor, continua valendo; se não chegou, não acontece." }).then(function (ok) { if (ok) { largar(cid, quem, p.opId, p.op); redesenhar(); } });
          }, { classe: "r-botao--fantasma" }),
        ]),
      ]);
    });
  }
  /* O nome de uma operação, para a faixa da que ficou sem resposta. */
  var NOMES_DE_OPERACAO = { iniciarResolucao: "começar um teste", rolarResolucao: "rolar os dados", converter: "converter um 6", somarExtra: "somar um dado", repetir: "repetir dados",
    travar: "confirmar os dados", ajudar: "cooperar", reagir: "reagir", converterReacao: "converter um 6 da reação", travarReacao: "confirmar a reação", recusarReacao: "não reagir",
    alocar: "escolher os magníficos", aplicarResolucao: "aplicar o resultado", cancelarResolucao: "cancelar o teste", gastarPH: "gastar um ponto de Herói", ganharPH: "ganhar um ponto de Herói",
    alternarForma: "mudar de forma", mudarTamanho: "mudar de tamanho", moverParticipante: "mover", fimDoMeuTurno: "encerrar o turno", acaoGratuita: "ação de graça",
    aplicarDano: "aplicar dano", curar: "curar", aplicarEstado: "aplicar um estado", removerEstado: "tirar um estado", ajustarPH: "ajustar pontos de Herói", concederXP: "conceder XP",
    passarVez: "passar a vez", iniciarCombate: "iniciar o combate", encerrarCombate: "encerrar o combate", encerrarCena: "encerrar a cena", configurarMesa: "mudar as regras da mesa",
    definirVez: "dar a vez", recalcularIniciativa: "recalcular a iniciativa", iniciarSessao: "começar a sessão", iniciarAventura: "começar a aventura", encerrarHistoria: "encerrar a história",
    adicionarParticipante: "acrescentar um participante", editarParticipante: "mudar um participante", removerParticipante: "tirar um participante", definirDesempate: "definir o desempate",
    salvarArea: "guardar uma área", removerArea: "tirar uma área", notaPrivada: "guardar uma nota", registrarNota: "anotar no registro", phDoMestre: "usar os pontos de Herói do mestre",
    abrirCompeticao: "abrir uma competição", ajustarCompeticao: "ajustar a competição", registrarNaCompeticao: "registrar na competição", encerrarCompeticao: "encerrar a competição", cancelarCompeticao: "cancelar a competição" };
  function nomeDaOperacao(op) { var t = String((op && op.tipo) || ""); return NOMES_DE_OPERACAO[t] || t || "ação"; }

  /* Respostas que dizem com certeza o que aconteceu: a pendente sai. */
  function respostaDefinitiva(r) { return !!r && (r.ok || (r.erro && ["parcial", "sem_conexao", "prazo", "servidor_falhou", "sem_resposta", "ocupado", "erro_interno", "superada", "conta_mudou"].indexOf(r.erro) < 0)); }

  function carregar(ctx, forcar) {
    var cid = campanhaDe(ctx);
    if (!cid || !global.RAMAApi || !global.RAMAApi.lerHda) return Promise.resolve(null);
    if (lido.carregando && lido.campanhaId === cid) return lido.carregando;
    if (!forcar && lido.tentado && lido.campanhaId === cid) return Promise.resolve(lido.dados);
    if (lido.campanhaId !== cid) { pararSincronia(); lido.leituras.trocar(); lido.dados = null; lido.erro = ""; }
    lido.campanhaId = cid; lido.tentado = true;
    var fim = lido.sincronia ? lido.sincronia.buscando(LEITURA) : function () {};
    var vez = lido.leituras.pedir();
    lido.carregando = global.RAMAApi.lerHda(cid, { segundoPlano: true }).then(function (r) {
      lido.carregando = null;
      if (lido.campanhaId !== cid) return null;
      /* Falhou de novo, mas já havia a mesa: fica a que estava (a
         sincronia tenta outra vez); sem mesa, a ficha mostra o erro. */
      if (!r || !r.ok) return falhou((r && r.erro) || "sem_resposta");
      fim("veio");
      if (!lido.leituras.aceitar(vez, r.dados && r.dados.rev)) return lido.dados;
      var igual = !!lido.dados && !lido.erro && estavel(lido.dados) === estavel(r.dados);
      lido.dados = r.dados; lido.erro = "";
      iniciarSincronia(ctx, cid);
      if (igual) return lido.dados; /* releu e nada mudou: a tela fica como está */
      ctx.atualizar(["bloco", "conteudo"]);
      return lido.dados;
    }, function () { lido.carregando = null; return lido.campanhaId === cid ? falhou("sem_conexao") : null; });
    function falhou(erro) {
      if (global.RAMASincronia) fim(global.RAMASincronia.desfecho({ ok: false, erro: erro }));
      if (lido.dados && global.RAMASincronia && global.RAMASincronia.passageira(erro)) return lido.dados;
      lido.dados = null; lido.erro = erro;
      ctx.atualizar(["bloco", "conteudo"]);
      return null;
    }
    return lido.carregando;
  }
  /* O nome desta leitura na sincronia: a que falha volta numa pergunta
     seguinte, cada vez mais espaçada. */
  var LEITURA = "hda:ficha";

  /* A mesa mudou. Com uma leitura no ar, que pode ter saído antes, outra vai
     depois dela; com uma ação em andamento, fica para depois da ação. */
  function reler(ctx) {
    if (lido.ocupado) { lido.sincronia.buscando(LEITURA)("ocupada"); return null; }
    if (!lido.carregando) return carregar(ctx, true);
    if (!lido.outra) lido.outra = lido.carregando.then(function () { lido.outra = null; return lido.sincronia && lido.campanhaId === campanhaDe(ctx) ? reler(ctx) : null; });
    return lido.outra;
  }

  /* A ficha aberta, quando mudou em outro lugar. A que está sendo editada, ou
     salvando, fica para depois. */
  function relerFicha() {
    var P = global.RAMAFichaPainel;
    if (P && P.recarregarSeLivre) lido.sincronia.acompanhar("personagens:ficha", [P.recarregarSeLivre()]);
  }

  function iniciarSincronia(ctx, cid) {
    if (lido.sincronia || !global.RAMASincronia || !global.RAMAApi.sincronizarCampanha) return;
    lido.sincronia = global.RAMASincronia.criar({
      consultar: function () { return global.RAMAApi.sincronizarCampanha(cid); },
      chave: "sinc:" + cid,
      /* A leitura da mesa não traz as marcas. Partir de "nenhuma" faz a
         primeira pergunta reler: senão o que mudou entre abrir a ficha e
         ela (um ataque esperando a reação) só apareceria na mudança
         seguinte. */
      marcas: {},
      intervalo: function () { return global.RAMASincronia.INTERVALO_ATIVO; },
      visivel: function () { return typeof document === "undefined" || document.visibilityState !== "hidden"; },
      aoMudar: function (partes) {
        var tem = function (p) { return partes.indexOf(p) >= 0; };
        if (tem("personagens") || tem("personagens:ficha")) {
          if (lido.ocupado) lido.sincronia.buscando("personagens:ficha")("ocupada"); else relerFicha();
        }
        if (tem("hda") || tem("personagens") || tem(LEITURA)) return reler(ctx);
      },
      /* Saiu da campanha (ou ela saiu do ar): confere e tira a mesa da tela. */
      aoPerderAcesso: function () { pararSincronia(); return carregar(ctx, true); },
    });
    lido.sincronia.iniciar();
  }
  function pararSincronia() { if (lido.sincronia) { lido.sincronia.parar(); lido.sincronia = null; } }

  /* "campanha" (Mesa de Ooo), "carregando", "outra" (a campanha é de
     outro sistema: vale a mesa local), "falhou" (a leitura falhou: SEM
     mesa local e sem poderes — a ficha espera a Mesa de Ooo voltar) ou
     "avulsa". */
  function modo(ctx) {
    var cid = campanhaDe(ctx);
    if (!cid) return "avulsa";
    if (!lido.tentado || lido.campanhaId !== cid) { carregar(ctx); return "carregando"; }
    if (lido.carregando && !lido.dados) return "carregando";
    if (lido.dados && lido.campanhaId === cid) return "campanha";
    return lido.erro === "outro_sistema" ? "outra" : "falhou";
  }
  function erroDaCampanha() { return lido.erro; }
  function quem(ctx) { return modo(ctx) === "campanha" ? String(ctx.personagemId) : "eu"; }
  function ehMestre(ctx) { var m = modo(ctx); return m === "campanha" ? !!lido.dados.mestre : (m === "avulsa" || m === "outra"); }
  function papel(ctx) {
    var m = modo(ctx);
    if (m === "campanha") return { mestre: !!lido.dados.mestre, usuario: "", controla: lido.dados.controla || [] };
    if (m === "falhou" || m === "carregando") return { mestre: false, usuario: "", controla: [] };
    var e = mesaLocal(ctx);
    return { mestre: true, usuario: "eu", controla: e.participantes.map(function (p) { return p.id; }) };
  }
  function tentarDeNovo(ctx) { lido.erro = ""; return carregar(ctx, true); }

  function mesaLocal(ctx) {
    return MS().mesaLocal(ctx.ficha.hda, ctx.ficha.nome || "Herói");
  }
  /* O estado da mesa como esta ficha vê. */
  function estado(ctx) {
    var m = modo(ctx);
    if (m === "campanha") return lido.dados.estado || lido.dados.vista;
    if (m === "carregando" || m === "falhou") return null;
    return mesaLocal(ctx);
  }
  /* O bloco de jogo de um participante, como a tela o enxerga. */
  function blocoDe(ctx, pid) {
    var e = estado(ctx);
    if (!e) return null;
    var p = MS().participante(e, pid);
    if (!p) return null;
    if (p.tipo === "local") return p.bloco || null;
    if (modo(ctx) === "campanha") {
      if (String(p.fichaId) === String(ctx.personagemId)) return ctx.ficha.hda;
      return lido.dados.fichas && lido.dados.fichas[p.fichaId] ? R().normalizar(lido.dados.fichas[p.fichaId]) : null;
    }
    return ctx.ficha.hda;
  }

  /* Guarda a mesa local na ficha, enxuta. */
  function guardarLocal(ctx, e) {
    var x = MS().normalizar(e);
    x.participantes = x.participantes.filter(function (p) { return p.id !== "eu"; });
    x.registro = x.registro.slice(-60);
    x.resolucoes = x.resolucoes.filter(function (r, i, arr) { return ["aplicada", "cancelada", "abandonada"].indexOf(r.estado) < 0 || i >= arr.length - 4; });
    ctx.ficha.hda.local = { mesa: x };
  }

  /* A que ficou sem resposta tem o botão na faixa (faixasPendentes). */
  function avisarFalha(r) { UI().avisoDeFalha(r, "ação na Mesa de Ooo", { repetirPor: "“Tentar de novo”, na faixa da mesa, manda este mesmo, e ele não vale duas vezes." }); }

  /* A ÚNICA porta de uma ação de jogo da ficha. */
  function operar(ctx, op, opcoes) {
    var o = opcoes || {};
    var m = modo(ctx);
    if (m === "carregando") { UI().avisoAtencao("A Mesa de Ooo ainda está carregando."); return Promise.resolve({ ok: false }); }
    if (m === "falhou") { UI().avisoAtencao("A Mesa de Ooo desta campanha não abriu: nada foi feito. Tente de novo pela faixa da ficha."); return Promise.resolve({ ok: false }); }
    if (m === "campanha") return operarNaCampanha(ctx, op, o);
    if (!ctx.podeEditar()) { UI().avisoAtencao("Esta ficha está em modo de leitura."); return Promise.resolve({ ok: false }); }
    var e = mesaLocal(ctx);
    var opId = novaOperacao();
    var agora = U.agoraISO ? U.agoraISO() : new Date().toISOString();
    var contexto = { fichas: { eu: ctx.ficha.hda }, agora: agora };
    var r = MS().aplicar(e, contexto, op, papel(ctx), rolador);
    if (!r.ok) {
      if (r.precisaEscolha) return Promise.resolve(r);
      if (r.motivo && !o.silencioso) UI().avisoAtencao(r.motivo);
      return Promise.resolve(r);
    }
    var d = MS().distribuirEfeitos(r.estado, r.efeitos, { opId: opId, agora: agora });
    if (d.porFicha.eu) {
      var ap = MS().aplicarEfeitos(ctx.ficha.hda, d.porFicha.eu, { opId: opId, agora: agora, historico: r.historico || "", autor: "eu" });
      ctx.ficha.hda = ap.bloco;
      narrarResumo(ap.resumo);
    }
    guardarLocal(ctx, r.estado);
    ctx.alterou();
    ctx.atualizar(["bloco", "conteudo"]);
    avisarDemo(op);
    return Promise.resolve(r);
  }

  /* Na ficha de demonstração (Ajuda → Tutoriais por sistema), o percurso
     fica sabendo de cada ação da mesa local; rolar conta como rolagem. */
  function avisarDemo(op) {
    if (!(global.RAMAApi && global.RAMAApi.modoDemonstracao && global.RAMAApi.modoDemonstracao())) return;
    try { document.dispatchEvent(new CustomEvent("rama:demo", { detail: { tipo: op && op.tipo === "rolarResolucao" ? "rolagem" : "hda", op: String((op && op.tipo) || "") } })); }
    catch (e) { /* sem CustomEvent: o percurso só não avança sozinho */ }
  }

  function operarNaCampanha(ctx, op, o) {
    if (lido.ocupado) return Promise.resolve({ ok: false });
    lido.ocupado = true;
    var cid = lido.campanhaId, dono = String(ctx.personagemId || "");
    var t = o.tentativa || novaTentativa(cid, dono, op, lido.dados.rev);
    var antes = global.RAMAFichaPainel && global.RAMAFichaPainel.salvarAgora ? global.RAMAFichaPainel.salvarAgora() : Promise.resolve();
    return Promise.resolve(antes).then(function () {
      return global.RAMAApi.hdaOperar(cid, t.opId, op, t.rev);
    }).then(function (r) {
      lido.ocupado = false;
      if (respostaDefinitiva(r)) largar(cid, dono, t.opId);
      /* Trocou de campanha no meio: a resposta é da outra. */
      if (lido.campanhaId !== cid) return { ok: false, descartada: true };
      var aceitar = function (dados) { if (dados && lido.leituras.gravou(dados.rev)) lido.dados = dados; };
      if (!r.ok) {
        if (r.precisaEscolha) return r;
        if (r.erro === "parcial") UI().avisoAtencao("Parte da ação não foi gravada. Tente de novo: ela termina sem aplicar duas vezes.");
        else if (r.motivo) { if (!o.silencioso) UI().avisoAtencao(r.motivo); }
        else avisarFalha(r);
        if (r.dados) aceitar(r.dados);
        /* Sem resposta certa, a faixa da ação pendente precisa aparecer. */
        if (r.dados || !respostaDefinitiva(r)) ctx.atualizar(["bloco", "conteudo"]);
        return r;
      }
      aceitar(r.dados);
      if (r.repetida) UI().avisoDeRepetida(r);
      if (global.RAMAFichaPainel && global.RAMAFichaPainel.recarregarSeLivre) global.RAMAFichaPainel.recarregarSeLivre();
      ctx.atualizar(["bloco", "conteudo"]);
      return Object.assign({ ok: true, repetida: !!r.repetida }, r.resultado || {});
    }, function (erro) {
      lido.ocupado = false;
      UI().avisoErro("Falha de conexão: a ação ficou guardada. Tente de novo — ela não é aplicada duas vezes.");
      ctx.atualizar(["bloco", "conteudo"]);
      return { ok: false, erro: erro };
    });
  }
  function emNiveis(n) { return n + (Number(n) === 1 ? " nível" : " níveis"); }
  /* As faixas da ficha, com as ações dela que ficaram sem resposta. */
  function faixas(ctx) {
    if (modo(ctx) !== "campanha" || lido.ocupado) return [];
    return faixasPendentes(lido.campanhaId, String(ctx.personagemId || ""), lido.dados, "", function (p) { operarNaCampanha(ctx, p.op, { tentativa: p }); }, function () { ctx.atualizar(["bloco", "conteudo"]); });
  }

  function narrarResumo(resumo) {
    var frases = [];
    (resumo || []).forEach(function (x) {
      if (x.tipo === "dano" && x.niveis) frases.push(emNiveis(x.niveis) + " de dano" + (x.derrotado ? " — fora de combate!" : ""));
      if (x.tipo === "cura" && x.pedido) frases.push("Recuperou " + emNiveis(x.recuperado));
      if (x.tipo === "estado" && x.resultado === "ignorado") frases.push(nomeEstado(x.chave) + " não pegou" + (x.por ? " (" + x.por + ")" : ""));
      if (x.tipo === "estado" && x.resultado !== "ignorado") frases.push(nomeEstado(x.chave) + (x.cancelados && x.cancelados.length ? " (cancelou " + x.cancelados.map(nomeEstado).join(", ") + ")" : "") + (x.descartados && x.descartados.length ? " (saiu " + x.descartados.map(nomeEstado).join(", ") + ")" : ""));
      if (x.tipo === "fimDoTurno" && x.queimou) frases.push("Queimando: " + x.queimou + " nível de dano");
      if (x.tipo === "custo" && x.pago) frases.push("Custo do encantamento: " + emNiveis(x.pago) + (x.inconsciente ? " — inconsciente" : ""));
    });
    if (frases.length) narrar(frases.join(" · "), frases.some(function (f) { return /fora de combate|inconsciente/.test(f); }));
  }

  /* Recomeçar a mesa local (sem campanha): só a mesa; a ficha fica. */
  function zerarMesaLocal(ctx) {
    ctx.ficha.hda.local = null;
    ctx.alterou();
    ctx.atualizar(["bloco", "conteudo"]);
  }

  global.RAMAHdATela = {
    botao: botao, motivo: motivo, rolador: rolador, novaOperacao: novaOperacao, sinal: sinal,
    emNiveis: emNiveis, dado: dado, linhaDeDados: linhaDeDados, contagemTexto: contagemTexto, reserva: reserva,
    chipEstado: chipEstado, nomeEstado: nomeEstado, caixasDeSaude: caixasDeSaude, fonte: fonte, consulta: consulta,
    aplicacaoDe: aplicacaoDe, ROTULO_APLICACAO: ROTULO_APLICACAO, nomeAtributo: nomeAtributo, nomeAcao: nomeAcao, narrar: narrar,
    conciliarEdicao: conciliarEdicao, fichaFresca: fichaFresca, podeGravar: podeGravar,
    apresentacao: apresentacao, tematica: tematica, classeTema: classeTema, painel: painel, arte: arte, figura: figura, emblema: emblema, glifo: glifo, cena: cena, nada: nada, numero: numero, iniciais: iniciais, coracao: coracao, coracoes: coracoes,
    novaTentativa: novaTentativa, largar: largar, faixasPendentes: faixasPendentes, respostaDefinitiva: respostaDefinitiva, avisarFalha: avisarFalha, estavel: estavel, nomeDaOperacao: nomeDaOperacao,
  };
  global.RAMAHdAJogo = {
    carregar: carregar, modo: modo, estado: estado, ehMestre: ehMestre, quem: quem, papel: papel, blocoDe: blocoDe,
    operar: operar, zerarMesaLocal: zerarMesaLocal, erro: erroDaCampanha, parar: pararSincronia, dados: function () { return lido.dados; },
    tentarDeNovo: tentarDeNovo, faixas: faixas,
  };
})(window);
