/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II · telas dos procedimentos (v9.1)
   ---------------------------------------------------------------------
   As peças de tela do quadro de investigação, dos desafios, das
   ferramentas, das tabelas por rodada e dos encontros — as do Mestre
   (na mesa da campanha) e as de quem joga (na ficha e na mesa). Cada
   botão chama `operar(op)`: a MESMA porta de sempre (ordem2_operar no
   servidor, com opId). Nada aqui decide regra: o motor decide.

     RAMAOrdem2ProcTela.mestre.cena(m)       a rodada e quem está na cena
     RAMAOrdem2ProcTela.mestre.quadro(m)     pontos, pistas e documentos ligados
     RAMAOrdem2ProcTela.mestre.desafios(m)   cada desafio com o segredo à vista
     RAMAOrdem2ProcTela.mestre.encontro(m)   tabelas, ferramentas, ondas,
                                             perseguição, esconderijo, efeitos
     RAMAOrdem2ProcTela.jogador(m)           pontos com desafios, ferramentas,
                                             laboratório, compêndio, pistas do
                                             grupo, perseguição, esconderijo
     RAMAOrdem2ProcTela.botaoDoDocumento(m, d)  abre o documento da pista

   m = { estado, mestre, pcs: [{id, nome, meu}], meus: [pid], operar,
         campanhaId; só o Mestre: atual() (um `m` novo), documentos
         (ligados a pistas, com quem vê) e membros }
   ===================================================================== */
(function (global) {
  "use strict";
  var U = global.RAMAUtil, UI = global.RAMAUI, el = U.el;
  function K() { return global.RAMAOrdem2Catalogo; }
  function R() { return global.RAMAOrdem2; }
  function A() { return global.RAMAOrdem2Ameacas; }
  function T() { return global.RAMAOrdem2Tela; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function botao(t, fn, o) { return T().botao(t, fn, o); }
  function linha(t) { return el("p.t-mini", { texto: t }); }
  function etiqueta(t, tipo) { return el("span.r-etiqueta" + (tipo ? ".r-etiqueta--" + tipo : ""), { texto: t }); }
  function nomePc(m, pid) { var p = m.pcs.filter(function (x) { return x.id === pid; })[0]; return p ? p.nome : (pid ? "?" : "—"); }
  function opcoesPcs(m, vazio) { return (vazio ? [{ valor: "", rotulo: vazio }] : []).concat(m.pcs.map(function (p) { return { valor: p.id, rotulo: p.nome }; })); }
  function nomePericia(e, k) { if (k === "mestre") return "Revelação do Mestre"; var c = String(k).split(":"); return K().nomeDaPericia(e.perfil, c[0], e.ambientacao) + (c[1] ? " (" + c[1] + ")" : ""); }
  function proc(e) { return e.proc || {}; }
  function rodada(e) { return e.combate && e.combate.ativo ? e.combate.rodada : proc(e).rodada || 1; }
  function nomeFerramenta(f) { return (K().FERRAMENTAS[f] || { nome: f }).nome; }
  function desafiosDoPonto(e, p) { return lista(proc(e).desafios).filter(function (d) { return d.ponto === p.id || lista(p.desafios).indexOf(d.id) >= 0; }); }
  function pontoNome(e, pid) { var p = lista(e.investigacao.pontos).filter(function (x) { return x.id === pid; })[0]; return p ? p.nome : pid; }

  /* ===================================================================
     DOCUMENTOS LIGADOS A PISTAS
     =================================================================== */
  function documentoLigado(m, idD) { return lista(m.documentos).filter(function (x) { return x.id === idD; })[0] || null; }
  /* O documento de uma pista descoberta. Quem joga recebe a ligação pronta, e
     só a que pode ver; o Mestre tem a mesa inteira. */
  function documentoDe(m, d) { return d.documento || documentoLigado(m, global.RAMAOrdem2Mesa.documentoDaPista(m.estado, d)); }
  function botaoDoDocumento(m, d) {
    var doc = documentoDe(m, d);
    return doc ? botao("Abrir documento", function () { abrirDocumento(m.campanhaId, doc); }, { rotulo: "Abrir documento: " + doc.nome }) : null;
  }
  /* Lido na hora, com a permissão de agora: o servidor é quem decide. */
  function abrirDocumento(campanhaId, doc) {
    var corpo = el("div.pilha");
    function imagem(d) {
      var caixaImg = el("div.documento__imagem");
      (function buscar() {
        global.RAMAApi.lerImagemDocumento(campanhaId, d.id).then(function (r) {
          if (!r.ok && r.erro !== "nao_encontrado") { U.trocar(caixaImg, UI.erroDeTela(r, buscar)); return; }
          U.trocar(caixaImg, r.ok && r.dados.imagem ? el("img", { src: r.dados.imagem, alt: "Imagem de " + d.nome, estilo: { maxWidth: "100%" } }) : []);
        });
      })();
      return caixaImg;
    }
    function ler() {
      U.trocar(corpo, UI.carregando("Abrindo o documento", { forma: "texto" }));
      global.RAMAApi.listarDocumentos(campanhaId).then(function (r) {
        if (!r.ok) { U.trocar(corpo, UI.erroDeTela(r, ler)); return; }
        var d = lista(r.dados).filter(function (x) { return x.id === doc.id; })[0];
        U.trocar(corpo, d ? [d.nome !== doc.nome ? el("h3", { texto: d.nome }) : null, d.descricao ? el("p", { texto: d.descricao, estilo: { whiteSpace: "pre-wrap" } }) : null, imagem(d)].filter(Boolean)
          : linha("Este documento não está mais disponível para você. O texto da pista continua com o personagem."));
      });
    }
    UI.modal({ titulo: doc.nome, classe: "o2-janela", conteudo: [corpo], botoes: [{ rotulo: "Fechar", classe: "r-botao--principal" }] });
    ler();
  }
  /* As contas que passariam a ver o documento se estes personagens o
     recebessem: as que jogam e ainda não têm acesso. */
  function contasNovas(m, doc, pids) {
    var ids = m.pcs.filter(function (p) { return pids.indexOf(p.id) >= 0; }).map(function (p) { return p.dono; });
    return lista(m.membros).filter(function (x) { return ids.indexOf(x.id) >= 0 && x.papel !== "mestre" && x.papel !== "espectador" && doc.visiveis.indexOf(x.id) < 0; });
  }
  /* A escolha de compartilhar, com o nome de quem ganha acesso. `achar(e)` diz
     qual é a pista; `para()`, quem recebe. */
  function partilha(m, achar, para) {
    var area = el("div.pilha.pilha--curta"), texto = linha(""), marcado = false, contas = [], ligado = "", escolha = null;
    function escrever() {
      var doc = documentoLigado(m, ligado), pids = para();
      var novas = doc ? contasNovas(m, doc, pids) : [], nomes = novas.map(function (x) { return x.nome; }).join(", ");
      contas = novas.map(function (x) { return x.id; });
      if (escolha) escolha.hidden = !!pids.length && !novas.length; /* quem recebe já vê: nada a escolher */
      texto.textContent = !doc ? "O documento ligado a esta pista saiu da campanha. O texto dela continua valendo."
        : !pids.length ? "Escolha quem recebe para ver quem ganharia acesso."
        : !novas.length ? "Quem recebe já pode ver este documento."
        : marcado ? "Ganha acesso ao documento: " + nomes + "."
        : "Sem marcar, " + nomes + (novas.length > 1 ? " recebem" : " recebe") + " só o texto, sem saber que há um documento.";
    }
    function desenhar() {
      m = m.atual ? m.atual() : m;
      var q = achar(m.estado);
      ligado = q && q.documentoId ? q.documentoId : "";
      var doc = documentoLigado(m, ligado);
      if (!doc) marcado = false;
      escolha = doc ? caixa("Compartilhar também o documento “" + doc.nome + "”", marcado, function (v) { marcado = v; escrever(); }) : null;
      escrever();
      U.trocar(area, !ligado ? [] : [escolha, texto].filter(Boolean));
    }
    desenhar();
    return { area: area, desenhar: desenhar, escrever: escrever, extra: function () { return marcado && contas.length ? { compartilhar: true, documentoId: ligado, contas: contas } : {}; } };
  }
  function pistaDe(pontoId, pistaId) { return function (e) { var p = e.investigacao.pontos.filter(function (x) { return x.id === pontoId; })[0]; return p ? p.pistas.filter(function (q) { return q.id === pistaId; })[0] : null; }; }

  /* ===================================================================
     MESTRE · a rodada e quem está na cena
     =================================================================== */
  function cenaDoMestre(m) {
    var e = m.estado, st = { presentes: lista(proc(e).presentes).slice() }, r = rodada(e);
    return UI.painel("Rodada da cena", el("div.pilha", {}, [
      el("div.faixa", {}, [etiqueta("Rodada " + r), botao("Encerrar a rodada " + r, function () { m.operar({ tipo: "encerrarRodada", rodada: r }); }, { classe: "r-botao--principal", rotulo: "Encerrar a rodada " + r + ": aplica sobrecarga, sustentar, perseguição e esconderijo uma vez" })]),
      el("fieldset.o2-editor__lista", {}, [el("legend", { texto: "Quem está na cena" }), el("div.faixa", {}, m.pcs.map(function (pc) {
        return caixa(pc.nome, !st.presentes.length || st.presentes.indexOf(pc.id) >= 0, function (v) { st.presentes = (st.presentes.length ? st.presentes : m.pcs.map(function (x) { return x.id; })).filter(function (x) { return x !== pc.id; }); if (v) st.presentes.push(pc.id); });
      }).concat([botao("Salvar", function () { m.operar(daqui(m, { tipo: "configurarCena", presentes: st.presentes })); }, { rotulo: "Salvar quem está na cena" })]))]),
      linha("Vale para a sobrecarga, a perseguição, a furtividade e os efeitos em grupo."),
    ]));
  }

  /* ===================================================================
     MESTRE · o quadro
     =================================================================== */
  function quadroDoMestre(m, editar) {
    var e = m.estado, grupo = lista(proc(e).grupo);
    return el("div.pilha", {}, [
      solicitacoesComPista(m),
      e.investigacao.pontos.length ? el("div.pilha.o2-quadro", {}, e.investigacao.pontos.map(function (pt) { return pontoDoQuadro(m, pt, e.investigacao.descobertas || {}, editar); })) : null,
      grupo.length ? UI.recolhivel({ titulo: "Pistas do grupo (" + grupo.length + ")", conteudo: el("ul.pilha.pilha--curta", {}, grupo.map(function (d) { return el("li.t-mini", { texto: d.texto + " — " + d.como }); })) }) : null,
    ]);
  }
  function pontoDoQuadro(m, pt, desc, editar) {
    var e = m.estado, grupo = lista(proc(e).grupo);
    return el("article.o2-ponto" + (pt.revelado ? "" : ".o2-ponto--oculto"), { "aria-label": pt.nome }, [
      el("header.o2-ponto__cab", {}, [
        el("h4.o2-ponto__nome", { texto: pt.nome }),
        etiqueta(pt.revelado ? "anunciado" : "oculto", pt.revelado ? "ok" : "aviso"),
        botao(pt.revelado ? "Ocultar" : "Anunciar", function () { m.operar({ tipo: "revelarPonto", id: pt.id, revelado: !pt.revelado }); }, { classe: pt.revelado ? "" : "r-botao--principal" }),
        editar ? botao("Editar", function () { editar(pt); }) : null,
        botao("Remover", function () { UI.confirmar({ titulo: "Remover " + pt.nome + "?", texto: "As descobertas já dadas continuam com os personagens.", rotuloConfirmar: "Remover", perigo: true }).then(function (s) { if (s) m.operar({ tipo: "removerPonto", id: pt.id }); }); }, { classe: "r-botao--fantasma", rotulo: "Remover " + pt.nome }),
      ]),
      el("p", { texto: pt.descricao }),
      pt.pistas.length ? el("div.o2-tabela-rolagem", {}, [el("table.o2-pistas", {}, [el("thead", {}, [el("tr", {}, ["Perícia", "DT", "Informação", "Quem tem", ""].map(function (h) { return el("th", { texto: h }); }))]), el("tbody", {}, pt.pistas.map(function (q) {
        var tem = Object.keys(desc).filter(function (pid) { return desc[pid].some(function (d) { return d.pista === q.id; }); });
        var doGrupo = grupo.some(function (d) { return d.pista === q.id; });
        var doc = q.documentoId ? documentoLigado(m, q.documentoId) : null;
        var sabem = doGrupo ? m.pcs.map(function (p) { return p.id; }) : tem;
        return el("tr", {}, [
          el("td", { texto: q.pericias.map(function (k) { return nomePericia(e, k); }).join(" ou ") }),
          el("td", { texto: q.pericias[0] === "mestre" ? "—" : String(q.dt) }),
          el("td", {}, [el("span", { texto: q.texto }), q.documentoId ? el("span.t-mini.o2-pista__marcas", { texto: doc ? " Documento: " + doc.nome : " (o documento ligado saiu da campanha)" }) : null]),
          el("td", { texto: doGrupo ? "grupo" : (tem.map(function (pid) { return nomePc(m, pid); }).join(", ") || "—") }),
          el("td", {}, [botao("Revelar…", function () { revelarPista(m, pt, q); }, { rotulo: "Revelar esta pista" }),
            doc && sabem.length && contasNovas(m, doc, sabem).length ? botao("Compartilhar documento…", function () { compartilharDocumento(m, pt, q, sabem); }, { rotulo: "Compartilhar o documento “" + doc.nome + "” com quem tem a pista" }) : null,
            doc ? botao("Abrir documento", function () { abrirDocumento(m.campanhaId, doc); }, { classe: "r-botao--fantasma", rotulo: "Abrir documento: " + doc.nome }) : null]),
        ]);
      }))])]) : linha("Sem quadro de informações."),
      ferramentasDoPonto(pt),
      desafiosDoPonto(e, pt).length ? el("p.t-mini", { texto: "Desafios: " + desafiosDoPonto(e, pt).map(function (d) { return d.nome + " (" + d.estado + ")"; }).join(" · ") }) : null,
      pt.contextual ? el("p.o2-privado", { texto: "Contexto (só o Mestre): " + pt.contextual }) : null,
      pt.notaPrivada ? el("p.o2-privado", { texto: "Nota privada: " + pt.notaPrivada }) : null,
    ]);
  }
  function ferramentasDoPonto(pt) {
    var f = pt.ferramentas || {}, ks = Object.keys(f);
    if (!ks.length) return null;
    return UI.recolhivel({ titulo: "O que as ferramentas mostram", conteudo: el("ul.pilha.pilha--curta", {}, ks.map(function (k) {
      var x = f[k], partes = [x.texto, x.sequencia ? "análise de " + x.sequencia + " dados" : "", lista(x.conjuntos).length ? "frases: " + x.conjuntos.join(", ") : "", lista(x.falsos).length ? "falsas: " + x.falsos.join(", ") : ""].filter(Boolean);
      return el("li.t-mini", {}, [el("strong", { texto: nomeFerramenta(k) + ": " }), el("span", { texto: partes.join(" · ") })]);
    })) });
  }
  function revelarPista(m, pt, q) {
    var st = { para: [], grupo: false };
    var doc = partilha(m, pistaDe(pt.id, q.id), function () { return st.grupo ? m.pcs.map(function (p) { return p.id; }) : st.para; });
    UI.modal({ titulo: "Revelar: " + pt.nome, classe: "o2-janela", conteudo: [el("div.pilha", {}, [
      el("p", { texto: q.texto }),
      el("div.faixa", {}, m.pcs.map(function (p) { return caixa(p.nome, false, function (v) { st.para = st.para.filter(function (x) { return x !== p.id; }); if (v) st.para.push(p.id); doc.escrever(); }); }).concat([caixa("Para o grupo todo", false, function (v) { st.grupo = v; doc.escrever(); })])),
      doc.area,
    ])], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Revelar", classe: "r-botao--principal", aoClicar: function (f) { return m.operar(Object.assign({ tipo: "revelarPista", ponto: pt.id, pista: q.id, para: st.grupo ? "grupo" : st.para, como: "Mestre" }, doc.extra())).then(seValeuOuRefaz(f, doc)); } }] });
  }
  /* Outra tela mudou a ligação ou quem conduz: a janela fica, com os nomes de
     agora, e nada foi compartilhado. */
  function seValeuOuRefaz(fechar, doc) { return function (r) { if (r && r.ok) fechar(); else doc.desenhar(); return r; }; }
  function compartilharDocumento(m, pt, q, sabem) {
    var doc = documentoLigado(m, q.documentoId), st = { para: [] };
    var contas = linha("");
    function escrever() { var novas = contasNovas(m, doc, st.para); st.contas = novas.map(function (x) { return x.id; }); contas.textContent = novas.length ? "Ganha acesso ao documento: " + novas.map(function (x) { return x.nome; }).join(", ") + "." : "Escolha quem passa a ver o documento."; }
    escrever();
    UI.modal({ titulo: "Compartilhar “" + doc.nome + "”", classe: "o2-janela", conteudo: [el("div.pilha", {}, [
      el("p", { texto: q.texto }),
      linha("Só aparecem personagens que já têm esta pista."),
      el("div.faixa", {}, sabem.filter(function (pid) { return contasNovas(m, doc, [pid]).length; }).map(function (pid) { return caixa(nomePc(m, pid), false, function (v) { st.para = st.para.filter(function (x) { return x !== pid; }); if (v) st.para.push(pid); escrever(); }); })),
      contas,
    ])], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Compartilhar", classe: "r-botao--principal", aoClicar: function (f) {
      if (!st.contas.length) { UI.avisoAtencao("Escolha quem passa a ver o documento."); return; }
      return m.operar({ tipo: "compartilharDocumento", ponto: pt.id, pista: q.id, documentoId: doc.id, para: st.para, contas: st.contas }).then(function (r) { if (r && (r.ok || r.erro === "conflito")) f(); return r; });
    } }] });
  }
  /* Recapitular, Compartilhar, Interagir: o Mestre escolhe a pista NOVA. */
  function solicitacoesComPista(m) {
    var e = m.estado;
    var prontas = e.investigacao.solicitacoes.filter(function (s) { return !s.concedida && (s.estado === "sucesso" || ((s.tipo === "interagir" || s.tipo === "critico") && ["pendente", "resolvida"].indexOf(s.estado) >= 0)); });
    if (!prontas.length) return null;
    return UI.painel("Escolher a pista nova", el("ul.o2-solicitacoes", {}, prontas.map(function (s) {
      var quem = s.tipo === "compartilhar" ? s.aliado : s.quem;
      var st = { chave: "", texto: "" };
      var doc = partilha(m, function (agora) { var c = st.chave.split("|"); return c[1] ? pistaDe(c[0], c[1])(agora) : null; }, function () { return [quem]; });
      var opcoes = [{ valor: "", rotulo: "— pista livre (escreva abaixo) —" }];
      e.investigacao.pontos.forEach(function (pt) { pt.pistas.forEach(function (q) { var ja = lista((e.investigacao.descobertas || {})[quem]).some(function (d) { return d.pista === q.id; }) || lista(proc(e).grupo).some(function (d) { return d.pista === q.id; }); if (!ja) opcoes.push({ valor: pt.id + "|" + q.id, rotulo: pt.nome + " — " + q.texto.slice(0, 70) }); }); });
      return el("li.o2-solicitacao", { dataset: { registro: "conceder:" + s.id } }, [
        el("strong", { texto: { recapitular: "Recapitular", compartilhar: "Compartilhar", interagir: "Interagir", critico: "Crítico examinando (informação adicional)" }[s.tipo] + " — " + nomePc(m, quem) + (s.descricao ? ": " + s.descricao.slice(0, 160) : "") }),
        UI.campo({ rotulo: "Pista do quadro (só as que " + nomePc(m, quem) + " ainda não tem)", tipo: "selecao", valor: "", opcoes: opcoes, aoMudar: function (v) { st.chave = v; doc.desenhar(); } }),
        UI.campo({ rotulo: "Ou uma pista livre", tipo: "area", linhas: 2, limite: 1200, aoMudar: function (v) { st.texto = v; } }),
        doc.area,
        botao("Dar a pista (confirma a coerência)", function () { var c = st.chave.split("|"); m.operar(Object.assign({ tipo: "concederPista", solicitacao: s.id, ponto: c[0] || "", pista: c[1] || "", texto: st.texto }, doc.extra())); }, { classe: "r-botao--principal" }),
      ]);
    })));
  }

  /* ===================================================================
     MESTRE · desafios (com o segredo à vista)
     =================================================================== */
  function segredoTexto(d) {
    var s = d.segredo || {};
    if (s.aceitas) return "respostas certas: " + s.aceitas.join(" ou ");
    if (s.certas) return "combinação certa: " + s.certas.join((d.config || {}).ordenado ? " → " : ", ");
    if (s.senha) return "senha " + s.senha.join("-");
    if (s.respostas) return "respostas: " + s.respostas.map(function (r) { return [].concat(r)[0]; }).join(" · ");
    return "";
  }
  function nomeDoTipo(t) { var x = NOVOS.filter(function (n) { return n[0] === t; })[0]; return K().MINIJOGOS[t] ? K().MINIJOGOS[t].nome : x ? x[1] : t; }
  function desafiosDoMestre(m) {
    var e = m.estado, ds = lista(proc(e).desafios);
    return el("div.pilha", {}, [novoDesafio(m), ds.length ? null : linha("Nenhum desafio nesta cena.")].concat(ds.map(function (d) {
      var st = { max: "", dt: "", pa: "", personagem: (m.pcs[0] || {}).id || "" };
      var porPc = Object.keys(d.por || {}).map(function (pid) { var x = d.por[pid]; return nomePc(m, pid) + ": " + JSON.stringify(x).replace(/["{}]/g, "").slice(0, 160); });
      var deQuem = d.tipo === "hackSocial" ? U.campoDeAlvo(UI.campo({ rotulo: "Aceitar uma resposta de", tipo: "selecao", valor: st.personagem, opcoes: opcoesPcs(m), aoMudar: function (v) { st.personagem = v; } })) : null;
      return el("article.o2-desafio", { "aria-label": d.nome }, [
        el("header.o2-ponto__cab", {}, [el("h4", { texto: d.nome }), etiqueta(nomeDoTipo(d.tipo)), etiqueta(d.estado, d.estado === "vencido" ? "ok" : d.estado === "danificado" || d.estado === "bloqueado" ? "erro" : ""), etiqueta(d.publico ? "visível" : "oculto", d.publico ? "" : "aviso")]),
        d.ponto ? linha("Ponto: " + pontoNome(e, d.ponto)) : null,
        d.tipo === "resposta" ? el("p.o2-desafio__pergunta", { texto: d.config.pergunta }) : null,
        segredoTexto(d) ? el("p.o2-privado", { texto: "Segredo (só o Mestre): " + segredoTexto(d) }) : null,
        linha(resumoConfig(d)),
        porPc.length ? el("ul.pilha.pilha--curta", {}, porPc.map(function (t) { return el("li.t-mini", { texto: t }); })) : null,
        d.historico.length ? UI.recolhivel({ titulo: "Histórico (" + d.historico.length + ")", conteudo: el("ol.o2-historico", {}, d.historico.slice().reverse().map(function (h) { return el("li.t-mini", { texto: h }); })) }) : null,
        el("div.faixa", {}, [
          botao(d.publico ? "Ocultar" : "Anunciar", function () { m.operar({ tipo: "desafioMestre", id: d.id, acao: "anunciar", valor: !d.publico }); }),
          d.estado !== "vencido" ? botao("Resolver", function () { m.operar({ tipo: "desafioMestre", id: d.id, acao: "resolver" }); }) : null,
          d.estado === "vencido" || d.estado === "bloqueado" ? botao("Reabrir", function () { m.operar({ tipo: "desafioMestre", id: d.id, acao: "reabrir" }); }) : null,
          d.tipo === "resposta" ? botao("Remover", function () { m.operar({ tipo: "desafioMestre", id: d.id, acao: "remover" }); }, { classe: "r-botao--fantasma" }) : null,
          d.estado !== "danificado" && d.tipo === "destrancar" ? botao("Danificar", function () { m.operar({ tipo: "desafioMestre", id: d.id, acao: "danificar" }); }, { classe: "r-botao--fantasma" }) : null,
        ]),
        d.tipo === "resposta" ? null : UI.recolhivel({ titulo: "Ajustar", conteudo: el("div.o2-criar__campos", {}, [
          UI.campo({ rotulo: "Máx. de tentativas", tipo: "numero", aoMudar: function (v) { st.max = v; } }),
          UI.campo({ rotulo: "DT", tipo: "numero", aoMudar: function (v) { st.dt = v; } }),
          UI.campo({ rotulo: "PA / meta", tipo: "numero", aoMudar: function (v) { st.pa = v; } }),
          botao("Ajustar", function () { m.operar({ tipo: "desafioMestre", id: d.id, acao: "ajustar", config: { max: st.max, dt: st.dt, pa: d.tipo === "arrombar" ? st.pa : "", meta: d.tipo === "acumular" ? st.pa : "" } }); }),
          deQuem,
          deQuem ? botao("Aceitar resposta", function () { if (U.alvoDe(deQuem)) m.operar({ tipo: "desafioMestre", id: d.id, acao: "aceitarResposta", personagem: st.personagem }); }) : null,
          botao("Remover o desafio", function () { m.operar({ tipo: "desafioMestre", id: d.id, acao: "remover" }); }, { classe: "r-botao--fantasma" }),
        ]) }),
      ]);
    })));
  }
  /* Um desafio montado na mesa (Gamma pp. 76–79). */
  var TIPOS_DE_DANO = [{ valor: "fisico", rotulo: "Físico" }, { valor: "emocional", rotulo: "Emocional" }];
  function porLinha(t) { return String(t || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean); }
  var NOVOS = [["destrancar", "Destrancar"], ["arrombar", "Arrombar"], ["acumular", "Escalar"], ["alcancar", "Alcançar"], ["sustentar", "Sustentar"], ["equilibrio", "Equilíbrio"], ["hackDados", "Hack técnico"], ["hackSocial", "Hack social"], ["resposta", "Pergunta e resposta"]];
  function novoDesafio(m) {
    var st = { tipo: "destrancar", nome: "", dt: "10", dados: "3", faces: "6", max: "", pa: "20", meta: "15", sucessos: "1", seguranca: "baixa", perguntas: "", descendo: false, publico: true,
      pergunta: "", modo: "livre", aceitas: "", opcoes: "", certas: "", ordenado: false, trava: "", travaRodadas: "1", dano: "", danoTipo: "fisico", aoErrar: "", aoAcertar: "" };
    var area = el("div.pilha", { dataset: { formulario: "novo-desafio" } });
    function n(rot, k, ajuda) { return UI.campo({ rotulo: rot, tipo: "numero", valor: st[k], ajuda: ajuda, aoMudar: function (v) { st[k] = String(v); } }); }
    function txt(rot, k, o) { return UI.campo(Object.assign({ rotulo: rot, valor: st[k], aoMudar: function (v) { st[k] = String(v); } }, o || {})); }
    /* A pergunta do Mestre: escrita ou montada com opções; a mesa confere. */
    function camposDaResposta() {
      var livre = st.modo === "livre";
      return el("div.pilha", {}, [
        txt("Pergunta (os jogadores veem)", "pergunta", { tipo: "area", linhas: 2, limite: 600 }),
        UI.campo({ rotulo: "Como se responde", tipo: "selecao", valor: st.modo, opcoes: [{ valor: "livre", rotulo: "Escrevendo (senha, charada, conta)" }, { valor: "opcoes", rotulo: "Escolhendo entre opções" }], aoMudar: function (v) { st.modo = v; desenhar(); } }),
        livre ? txt("Respostas certas (só o Mestre vê)", "aceitas", { tipo: "area", linhas: 2, limite: 1500, ajuda: "Uma por linha; qualquer uma vale. Maiúsculas, acentos e espaços não contam." }) : null,
        livre ? null : txt("Opções (os jogadores veem)", "opcoes", { tipo: "area", linhas: 4, limite: 1200, ajuda: "Uma por linha, na ordem em que vão aparecer. De 2 a 12." }),
        livre ? null : txt("Combinação certa (só o Mestre vê)", "certas", { tipo: "area", linhas: 3, limite: 1200, ajuda: "As opções certas, uma por linha." }),
        livre ? null : caixa("A ordem importa", st.ordenado, function (v) { st.ordenado = v; }),
        el("div.o2-campos", {}, [
          n("Máximo de erros", "max", "Vazio: sem limite."),
          n("Travar a cada quantos erros", "trava", "Vazio: não trava."),
          n("Por quantas rodadas", "travaRodadas", "Rodadas da cena."),
        ]),
        el("div.o2-campos", {}, [
          txt("Dano por erro", "dano", { limite: 12, dica: "1d6" }),
          UI.campo({ rotulo: "Tipo do dano", tipo: "selecao", valor: st.danoTipo, opcoes: TIPOS_DE_DANO, aoMudar: function (v) { st.danoTipo = v; } }),
        ]),
        txt("O que acontece ao errar", "aoErrar", { limite: 200 }),
        txt("O que acontece ao acertar", "aoAcertar", { limite: 200, ajuda: "Aparece para todos." }),
      ]);
    }
    function desenhar() {
      var t = st.tipo;
      U.trocar(area, [
        el("div.o2-criar__campos", {}, [
          UI.campo({ rotulo: "Tipo", tipo: "selecao", valor: t, opcoes: NOVOS.map(function (x) { return { valor: x[0], rotulo: x[1] }; }), aoMudar: function (v) { st.tipo = v; desenhar(); } }),
          UI.campo({ rotulo: "Nome", limite: 120, valor: st.nome, dica: "Porta dos fundos", aoMudar: function (v) { st.nome = v; } }),
          t === "destrancar" ? n("Dados da senha", "dados") : null,
          t === "destrancar" ? UI.campo({ rotulo: "Faces", tipo: "selecao", valor: st.faces, opcoes: ["4", "6", "8", "10", "12"].map(function (f) { return { valor: f, rotulo: "d" + f }; }), aoMudar: function (v) { st.faces = v; } }) : null,
          t === "destrancar" ? n("Máximo de tentativas", "max", "Vazio: sem limite.") : null,
          ["arrombar", "acumular", "alcancar", "sustentar"].indexOf(t) >= 0 ? n("DT", "dt") : null,
          t === "arrombar" ? n("Pontos para ceder", "pa") : null,
          t === "acumular" ? n("Meta (altura)", "meta") : null,
          t === "equilibrio" ? n("Sucessos", "sucessos") : null,
          t === "hackDados" ? UI.campo({ rotulo: "Segurança", tipo: "selecao", valor: st.seguranca, opcoes: Object.keys(K().SEGURANCA).map(function (k) { var x = K().SEGURANCA[k]; return { valor: k, rotulo: x.nome + " — " + x.dados + " dados (" + x.exemplo + ")" }; }), aoMudar: function (v) { st.seguranca = v; } }) : null,
        ]),
        t === "acumular" ? caixa("Descendo (a queda termina embaixo)", st.descendo, function (v) { st.descendo = v; }) : null,
        t === "resposta" ? camposDaResposta() : null,
        t === "hackSocial" ? UI.campo({ rotulo: "Perguntas e respostas", tipo: "area", linhas: 3, limite: 2000, valor: st.perguntas, ajuda: "Uma por linha: pergunta = resposta. Separe respostas aceitas com /. Quem joga vê só as perguntas.", aoMudar: function (v) { st.perguntas = v; } }) : null,
        caixa("Já visível para quem joga", st.publico, function (v) { st.publico = v; }),
        botao("Criar o desafio", function () {
          var c = {}, sg = {}, dt = U.inteiro(st.dt, 10);
          if (t === "destrancar") c = { dados: U.inteiro(st.dados, 3), faces: Number(st.faces), max: String(st.max).trim() === "" ? null : U.inteiro(st.max, 3) };
          if (t === "arrombar") c = { dt: dt, pa: U.inteiro(st.pa, 20) };
          if (t === "acumular") c = { meta: U.inteiro(st.meta, 15), pericia: "atletismo", descendo: st.descendo, modos: [{ id: "cauteloso", nome: "Cauteloso (soma a RB)", dt: dt, soma: "rb" }, { id: "rapido", nome: "Rápido (soma a RA)", dt: dt + 3, soma: "ra" }] };
          if (t === "alcancar" || t === "sustentar") c = { dt: dt };
          if (t === "equilibrio") c = { sucessos: U.inteiro(st.sucessos, 1) };
          if (t === "hackDados") c = { seguranca: st.seguranca };
          if (t === "resposta") {
            c = { modo: st.modo, pergunta: st.pergunta, opcoes: porLinha(st.opcoes), ordenado: st.ordenado, max: String(st.max).trim() === "" ? null : U.inteiro(st.max, 3),
              bloqueio: U.inteiro(st.trava, 0) ? { erros: U.inteiro(st.trava, 3), rodadas: U.inteiro(st.travaRodadas, 1) } : null, falha: { dano: st.dano, tipo: st.danoTipo, texto: st.aoErrar }, aoResolver: st.aoAcertar };
            sg = { aceitas: porLinha(st.aceitas), certas: porLinha(st.certas) };
          }
          if (t === "hackSocial") {
            var linhas = st.perguntas.split("\n").map(function (l) { var i = l.indexOf("="); return i < 1 ? null : [l.slice(0, i).trim(), l.slice(i + 1).split("/").map(function (r) { return r.trim(); }).filter(Boolean)]; }).filter(function (l) { return l && l[1].length; });
            if (!linhas.length) { UI.avisoAtencao("Escreva ao menos uma linha: pergunta = resposta."); return; }
            c = { perguntas: linhas.map(function (l) { return l[0]; }) }; sg = { respostas: linhas.map(function (l) { return l[1]; }) };
          }
          m.operar({ tipo: "desafioMestre", acao: "criar", desafio: { tipo: t, nome: st.nome || NOVOS.filter(function (x) { return x[0] === t; })[0][1], publico: st.publico, config: c, segredo: sg } });
        }, { classe: "r-botao--principal" }),
      ]);
    }
    desenhar();
    return UI.recolhivel({ titulo: "Novo desafio", conteudo: area });
  }
  function caixa(rotulo, marcado, aoMudar) { return el("label.r-marca", {}, [el("input", { type: "checkbox", checked: !!marcado, onchange: function (ev) { aoMudar(ev.currentTarget.checked); } }), el("span", { texto: rotulo })]); }
  function resumoConfig(d) {
    var c = d.config || {}, x = d.dados || {};
    if (d.tipo === "destrancar") return c.dados + "d" + c.faces + " · " + (c.max === null || c.max === undefined ? "tentativas sem limite" : "máx. " + c.max) + " · usadas " + (x.total || 0);
    if (d.tipo === "arrombar") return "DT " + c.dt + " · PA " + (x.pa || 0) + "/" + c.pa + " · 1 PV por tentativa";
    if (d.tipo === "alcancar") return "seguro: " + nomePericia({}, c.pericia || "acrobacia") + " DT " + c.dt + " (duas ações) · arriscado: DT " + (Number(c.dt || 10) + 3);
    if (d.tipo === "sustentar") return "Atletismo DT " + c.dt + " · " + (x.sustentador ? "sustentando há " + (x.rodadas || 0) + " rodada(s)" : "ninguém sustentando") + (c.porRodada ? " · " + c.porRodada + " por rodada" : "");
    if (d.tipo === "equilibrio") return c.sucessos + " sucesso(s)" + (c.falha && c.falha.dano ? " · falha: " + c.falha.dano : "");
    if (d.tipo === "acumular") return "meta " + c.meta + " · " + lista(c.modos).map(function (mo) { return mo.nome + " DT " + mo.dt; }).join(" / ");
    if (d.tipo === "hackSocial") return "sem teste; tentativas pela Intuição" + " · " + (c.necessarias || lista(c.perguntas).length) + " certas de " + lista(c.perguntas).length + " perguntas";
    if (d.tipo === "hackDados") return (K().SEGURANCA[c.seguranca] ? "segurança " + K().SEGURANCA[c.seguranca].nome.toLowerCase() + " · " + K().SEGURANCA[c.seguranca].dados : c.dados || 4) + " dados em ordem crescente, um por vez, até a Mente";
    if (d.tipo === "resposta") return ["erros " + (x.erros || 0) + (c.max ? " de " + c.max : ""), c.bloqueio ? "trava a cada " + c.bloqueio.erros + " por " + c.bloqueio.rodadas + " rodada(s)" : "", c.falha && c.falha.dano ? "cada erro: " + c.falha.dano + (c.falha.tipo === "emocional" ? " emocional" : " físico") : ""].filter(Boolean).join(" · ");
    if (d.tipo === "laboratorio") return lista(c.faces).map(function (f) { return "d" + f; }).join(", ") + " · " + lista(x.valores).join(", ") + " · " + (x.rerrolagens || 0) + " nova(s)";
    return "";
  }

  /* ===================================================================
     MESTRE · encontro, tabelas, ferramentas, perseguição, esconderijo
     =================================================================== */
  function encontroDoMestre(m) {
    var e = m.estado, p = proc(e), en = p.encontro;
    var partes = [];
    /* Tabelas por rodada. */
    if (lista(p.tabelas).length) partes.push(UI.painel("Tabelas por rodada", el("ul.pilha", {}, p.tabelas.map(function (t) {
      return el("li.o2-tabela", {}, [
        el("strong", { texto: t.nome }), " ", etiqueta(t.ativa ? (t.suspensa ? "suspensa" : "ativa desde a rodada " + t.inicio) : "desligada", t.ativa && !t.suspensa ? "aviso" : ""),
        el("p.t-mini", { texto: t.linhas.map(function (l) { return (l.de === l.ate ? l.de : l.de + (l.ate >= 999 ? "+" : "–" + l.ate)) + ": " + (l.pd && l.pd !== "0" ? l.pd + " PD" : "0"); }).join(" · ") }),
        el("div.faixa", {}, [
          !t.ativa ? botao("Ativar a partir da próxima rodada", function () { m.operar({ tipo: "tabela", id: t.id, acao: "ativar", inicio: rodada(e) + 1 }); }, { classe: "r-botao--principal" }) : botao("Desligar", function () { m.operar({ tipo: "tabela", id: t.id, acao: "ativar", valor: false }); }),
          t.ativa ? botao(t.suspensa ? "Retomar" : "Suspender", function () { m.operar({ tipo: "tabela", id: t.id, acao: "suspender", valor: !t.suspensa }); }) : null,
        ]),
        t.ativa ? el("div.faixa", { "aria-label": "Isentar nesta rodada" }, m.pcs.map(function (pc) { var r = String(rodada(e)); var is = lista((t.isentos || {})[r]).indexOf(pc.id) >= 0; return el("label.r-marca", {}, [el("input", { type: "checkbox", checked: is, onchange: function (ev) { m.operar({ tipo: "tabela", id: t.id, acao: "isentar", rodada: rodada(e), personagem: pc.id, valor: ev.currentTarget.checked }); } }), el("span", { texto: "Isentar " + pc.nome + " (rodada " + r + ")" })]); })) : null,
      ]);
    }))));
    var amb = { valor: "normal" };
    partes.push(UI.recolhivel({ titulo: "Sobrecarga mental por ambiente", conteudo: el("div.pilha", {}, [
      linha("O dano mental de cada rodada pelo lugar. Escolher outro ambiente troca a tabela."),
      el("div.o2-criar__campos", {}, [
        UI.campo({ rotulo: "Ambiente", tipo: "selecao", valor: amb.valor, opcoes: Object.keys(K().SOBRECARGA_AMBIENTES).map(function (k) { var x = K().SOBRECARGA_AMBIENTES[k]; return { valor: k, rotulo: x.nome + " (" + x.exemplo + ")" }; }), aoMudar: function (v) { amb.valor = v; } }),
        botao("Ativar", function () { m.operar({ tipo: "tabela", acao: "sobrecarga", ambiente: amb.valor }); }, { classe: "r-botao--principal" }),
        lista(p.tabelas).some(function (t) { return t.id === "sobrecarga-gamma"; }) ? botao("Remover a tabela", function () { m.operar({ tipo: "tabela", id: "sobrecarga-gamma", acao: "remover" }); }, { classe: "r-botao--fantasma" }) : null,
      ]),
    ]) }));
    partes.push(meusEfeitos(m), meusEncontros(m));
    /* Ferramentas. */
    var disp = lista(p.ferramentas && p.ferramentas.disponiveis);
    partes.push(UI.recolhivel({ titulo: "Ferramentas da Ordem (" + disp.length + ")", conteudo: el("div.pilha", {}, [
      linha("Quem leva cada ferramenta (pode emprestar). UV tem 3 cargas, pó 5."),
      el("ul.pilha.pilha--curta", {}, K().ORDEM_FERRAMENTAS.map(function (f) {
        return el("li.o2-linha", {}, [el("span", { texto: nomeFerramenta(f) + (p.ferramentas && p.ferramentas.cargas[f] !== undefined ? " (" + p.ferramentas.cargas[f] + ")" : "") }), UI.campo({ rotulo: "Com", tipo: "selecao", valor: (p.ferramentas && p.ferramentas.posse[f]) || "", opcoes: opcoesPcs(m, "ninguém"), aoMudar: function (v) { m.operar({ tipo: "ferramentaPosse", ferramenta: f, personagem: v }); } })]);
      })),
    ]) }));
    /* Um encontro em andamento abre a aba. */
    if (en && en.ativo) {
      var cfg = en.config, st = { etapa: en.etapa };
      partes.unshift(UI.painel("Encontro: " + (cfg.nome || ""), el("div.pilha", {}, [
        condicaoDaEtapa(e, en, cfg),
        el("div.faixa", {}, [etiqueta("Etapa: " + ((lista(cfg.etapas).filter(function (x) { return x.id === en.etapa; })[0] || {}).nome || "—")), botao("Encerrar o encontro", function () { m.operar(daqui(m, { tipo: "encontro", acao: "encerrar" })); }, { classe: "r-botao--fantasma" })]),
        lista(cfg.etapas).length > 1 ? el("div.o2-criar__campos", {}, [UI.campo({ rotulo: "Etapa", tipo: "selecao", valor: st.etapa, opcoes: cfg.etapas.map(function (x) { return { valor: x.id, rotulo: x.nome }; }), aoMudar: function (v) { st.etapa = v; } }), botao("Ir para a etapa", function () { m.operar(daqui(m, { tipo: "encontro", acao: "etapa", etapa: st.etapa })); })]) : null,
        en.ondas ? el("div.faixa", {}, [etiqueta("Ondas: " + lista(en.ondas.geradas).length + (en.ondas.paradas ? " (paradas)" : "")), botao(en.ondas.paradas ? "Retomar ondas" : "Parar ondas", function () { m.operar({ tipo: "encontro", acao: "ondas", valor: !!en.ondas.paradas }); }), botao("Onda agora", function () { m.operar(daqui(m, { tipo: "encontro", acao: "ondaAgora" })); })]) : null,
      ])));
    }
    partes.push(perseguicaoDoMestre(m), esconderijoDoMestre(m), relatorio(m, ""), sinais(), ameacasNoCombate(m));
    return el("div.pilha", {}, partes.filter(Boolean));
  }
  function daqui(m, op) { return global.RAMAOrdem2Mesa.daqui(m.estado, op); }

  /* ---------------------------------------------------------------
     O QUE O MESTRE PREPARA: efeitos em grupo e encontros em etapas
     --------------------------------------------------------------- */
  function preparados(e) { return proc(e).preparados || { efeitos: [], encontros: [] }; }
  /* A janela de um preparado: guarda sobre a versão que ela abriu. Se outra
     tela mudou ou removeu nesse meio-tempo, avisa uma vez, sem fechar; guardar
     de novo vale sobre o que está lá agora. */
  function janelaDoPreparado(m, que, titulo, st, conteudo) {
    var visto = st.versao || 0;
    UI.modal({ titulo: titulo, classe: "o2-janela", largo: que === "encontro", conteudo: [conteudo], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Guardar", classe: "r-botao--principal", aoClicar: function (fechar) {
      return m.operar({ tipo: "preparadoSalvar", que: que, dado: st, de: String(visto) }).then(function (r) {
        if (r && r.ok) { fechar(); return; }
        if (!r || r.erro !== "conflito") return;
        var agora = lista(preparados(m.agora())[que === "encontro" ? "encontros" : "efeitos"]).filter(function (x) { return x.id === st.id; })[0];
        visto = agora ? agora.versao : 0;
      });
    } }] });
  }
  function removerPreparado(m, que, x) {
    UI.confirmar({ titulo: "Remover " + x.nome + "?", texto: que === "encontro" ? "Sai dos encontros guardados. Um encontro em andamento continua." : "Sai dos efeitos guardados. O que ele já causou fica.", rotuloConfirmar: "Remover", perigo: true })
      .then(function (sim) { if (sim) m.operar({ tipo: "preparadoRemover", que: que, id: x.id, de: String(x.versao) }); });
  }
  function resumoDoEfeito(e, ef) {
    var causa = [ef.dano ? ef.dano + (ef.danoTipo === "emocional" ? " emocional" : " físico") : "", ef.caido ? "cai" : "", ef.pavor ? "pavor" : "", ef.perdeAcao ? "perde a próxima ação" : ""].filter(Boolean).join(", ");
    return (ef.pericia ? nomePericia(e, ef.pericia) + " DT " + ef.dt + "; falhando: " : "Sem teste: ") + causa + "." + (ef.pericia && ef.dano && ef.sucesso !== "nada" ? " Passando: " + (ef.sucesso === "metade" ? "metade do dano." : "dano inteiro.") : "") + (ef.pericia && ef.abrigo ? " Abrigo: +d" + ef.abrigo + "." : "");
  }
  function meusEfeitos(m) {
    var l = lista(preparados(m.estado).efeitos);
    return UI.recolhivel({ titulo: "Efeitos em grupo (" + l.length + ")", conteudo: el("div.pilha", {}, [
      linha("Um desabamento, uma explosão, um grito: todos os atingidos testam de uma vez. Só o Mestre vê a lista."),
      l.length ? el("ul.pilha", {}, l.map(function (ef) {
        return el("li.o2-preparado", {}, [el("strong", { texto: ef.nome }), linha(resumoDoEfeito(m.estado, ef)), el("div.faixa", {}, [
          botao("Aplicar…", function () { aplicarMeuEfeito(m, ef); }, { classe: "r-botao--principal", rotulo: "Aplicar " + ef.nome }),
          botao("Editar", function () { editarEfeito(m, ef); }, { rotulo: "Editar " + ef.nome }),
          botao("Remover", function () { removerPreparado(m, "efeito", ef); }, { classe: "r-botao--fantasma", rotulo: "Remover " + ef.nome }),
        ])]);
      })) : null,
      el("div.faixa", {}, [botao("Novo efeito", function () { editarEfeito(m, null); })]),
    ]) });
  }
  function editarEfeito(m, ef) {
    var st = Object.assign({ nome: "", pericia: "acrobacia", dt: 10, dano: "", danoTipo: "fisico", sucesso: "nada", caido: false, perdeAcao: false, pavor: false, abrigo: 0 }, ef ? JSON.parse(JSON.stringify(ef)) : {});
    var area = el("div.pilha");
    function desenhar() {
      U.trocar(area, [
        UI.campo({ rotulo: "Nome (os jogadores veem ao aplicar)", valor: st.nome, limite: 80, dica: "Desabamento", aoMudar: function (v) { st.nome = v; } }),
        el("div.o2-campos", {}, [
          UI.campo({ rotulo: "Teste para resistir", tipo: "selecao", valor: st.pericia, opcoes: [{ valor: "", rotulo: "Sem teste: atinge direto" }].concat(K().listaDePericias().map(function (q) { return { valor: q.chave, rotulo: nomePericia(m.estado, q.chave) }; })), aoMudar: function (v) { st.pericia = v; desenhar(); } }),
          st.pericia ? UI.campo({ rotulo: "DT", tipo: "numero", valor: String(st.dt), aoMudar: function (v) { st.dt = U.inteiro(v, 10); } }) : null,
        ]),
        el("div.o2-campos", {}, [
          UI.campo({ rotulo: "Dano", valor: st.dano, limite: 12, dica: "2d6", ajuda: "Um número ou dados. Vazio: sem dano.", aoMudar: function (v) { st.dano = v; } }),
          UI.campo({ rotulo: "Tipo", tipo: "selecao", valor: st.danoTipo, opcoes: TIPOS_DE_DANO, aoMudar: function (v) { st.danoTipo = v; } }),
          st.pericia ? UI.campo({ rotulo: "Quem passa no teste", tipo: "selecao", valor: st.sucesso, opcoes: [{ valor: "nada", rotulo: "não sofre nada" }, { valor: "metade", rotulo: "sofre metade do dano" }, { valor: "inteiro", rotulo: "sofre o dano, sem o resto" }], aoMudar: function (v) { st.sucesso = v; } }) : null,
        ]),
        el("fieldset.o2-editor__lista", {}, [el("legend", { texto: st.pericia ? "Quem falha também" : "Quem é atingido também" }), el("div.faixa", {}, [
          caixa("Fica caído", st.caido, function (v) { st.caido = v; }), caixa("Perde a próxima ação", st.perdeAcao, function (v) { st.perdeAcao = v; }), caixa("Recebe um dado de pavor", st.pavor, function (v) { st.pavor = v; }),
        ])]),
        st.pericia ? UI.campo({ rotulo: "Bônus de quem está abrigado", tipo: "selecao", valor: String(st.abrigo), opcoes: [{ valor: "0", rotulo: "não há abrigo" }].concat([4, 6, 8, 10, 12].map(function (f) { return { valor: String(f), rotulo: "+d" + f }; })), aoMudar: function (v) { st.abrigo = Number(v); } }) : null,
      ]);
    }
    desenhar();
    janelaDoPreparado(m, "efeito", ef ? "Editar " + ef.nome : "Novo efeito em grupo", st, area);
  }
  /* Quem está na cena já vem marcado; ninguém marcado não vira "todos". */
  function aplicarMeuEfeito(m, ef) {
    var naCena = lista(proc(m.estado).presentes), st = { alvos: m.pcs.map(function (p) { return p.id; }).filter(function (x) { return !naCena.length || naCena.indexOf(x) >= 0; }), abrigo: [] };
    function marcas(k, so) { return el("div.faixa", {}, m.pcs.map(function (p) { return caixa(p.nome, !so && st[k].indexOf(p.id) >= 0, function (v) { st[k] = st[k].filter(function (x) { return x !== p.id; }); if (v) st[k].push(p.id); }); })); }
    UI.modal({ titulo: "Aplicar " + ef.nome, classe: "o2-janela", conteudo: [el("div.pilha", {}, [
      linha(resumoDoEfeito(m.estado, ef)),
      el("fieldset.o2-editor__lista", {}, [el("legend", { texto: "Quem é atingido" }), marcas("alvos")]),
      ef.pericia && ef.abrigo ? el("fieldset.o2-editor__lista", {}, [el("legend", { texto: "Quem está abrigado (+d" + ef.abrigo + ")" }), marcas("abrigo", true)]) : null,
    ])], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Aplicar", classe: "r-botao--principal", aoClicar: function (f) {
      if (!st.alvos.length) { UI.avisoAtencao("Escolha quem o efeito atinge."); return; }
      return m.operar({ tipo: "efeitoEmGrupo", efeito: ef.id, alvos: st.alvos, abrigo: st.abrigo.filter(function (x) { return st.alvos.indexOf(x) >= 0; }) }).then(T().seValeu(f));
    } }] });
  }

  /* Encontros em etapas, com ou sem ondas de ameaças. */
  function nomeDaAmeaca(enc, ref) { var f = (enc.fichas || {})[ref], a = f || A().porId(ref); return a ? a.nome : ref; }
  function resumoDasOndas(enc, o) {
    var quantas = o.contagem === "fixa" ? o.quantidade + " por onda" : o.contagem === "metade" ? "metade do grupo" : o.quantidade + " por personagem";
    return nomeDaAmeaca(enc, o.ameaca) + ": " + quantas + (o.crescente ? ", mais a cada onda" : "") + "; da " + o.primeira + "ª rodada, " + (o.maximo === 1 ? "uma vez" : "a cada " + o.intervalo + " rodada(s)" + (o.maximo ? ", até " + o.maximo + " ondas" : ""));
  }
  function resumoDoAvanco(et) { return et.avanco === "rodadas" ? "passa sozinha depois de " + et.rodadas + " rodada(s)" : et.avanco === "derrotados" ? "passa sozinha quando não houver inimigo de pé" : "o Mestre passa"; }
  function condicaoDaEtapa(e, en, cfg) {
    var et = lista(cfg.etapas).filter(function (x) { return x.id === en.etapa; })[0];
    if (!et) return null;
    return el("div.pilha.pilha--curta", {}, [
      linha("Rodada " + (e.combate.rodada - en.etapaInicio + 1) + " desta etapa · " + resumoDoAvanco(et) + "."),
      en.ondas ? linha("Ondas de " + resumoDasOndas(cfg, en.ondas) + ".") : null,
      et.texto ? el("p.o2-privado", { texto: et.texto }) : null,
    ]);
  }
  function meusEncontros(m) {
    var e = m.estado, l = lista(preparados(e).encontros), emAndamento = !!(proc(e).encontro && proc(e).encontro.ativo);
    return UI.recolhivel({ titulo: "Encontros preparados (" + l.length + ")", conteudo: el("div.pilha", {}, [
      linha("Um combate em etapas, com ondas de ameaças. Só o Mestre vê a lista; em jogo, todos veem o nome da etapa."),
      l.length ? el("ul.pilha", {}, l.map(function (x) {
        return el("li.o2-preparado", {}, [el("strong", { texto: x.nome }),
          el("ol.pilha.pilha--curta", {}, x.etapas.map(function (et) { return el("li.t-mini", { texto: et.nome + " — " + resumoDoAvanco(et) + (et.ondas ? ". Ondas de " + resumoDasOndas(x, et.ondas) : "") + "." }); })),
          !e.combate.ativo ? linha("Para iniciar, comece o combate na aba dele.") : emAndamento ? linha("Há um encontro em andamento.") : null,
          el("div.faixa", {}, [
            e.combate.ativo && !emAndamento ? botao("Iniciar", function () { m.operar(daqui(m, { tipo: "encontro", acao: "iniciar", preparado: x.id })); }, { classe: "r-botao--principal", rotulo: "Iniciar " + x.nome }) : null,
            botao("Editar", function () { editarEncontro(m, x); }, { rotulo: "Editar " + x.nome }),
            botao("Remover", function () { removerPreparado(m, "encontro", x); }, { classe: "r-botao--fantasma", rotulo: "Remover " + x.nome }),
          ])]);
      })) : null,
      el("div.faixa", {}, [botao("Novo encontro", function () { editarEncontro(m, null); })]),
    ]) });
  }
  function editarEncontro(m, x) {
    var vazia = function (nome) { return { id: U.uuid().slice(0, 8), nome: nome, texto: "", avanco: "mestre", rodadas: 3, ondas: null }; };
    var st = x ? JSON.parse(JSON.stringify(x)) : { nome: "", etapas: [vazia("")], fichas: {} };
    var area = el("div.pilha");
    var doCatalogo = A().LISTA.map(function (a) { return { valor: a.id, rotulo: a.nome + " — " + A().linha(a.ordem2) }; });
    function num(o, k, rot, ajuda) { return UI.campo({ rotulo: rot, tipo: "numero", valor: o[k] === 0 ? "" : String(o[k]), ajuda: ajuda, aoMudar: function (v) { o[k] = U.inteiro(v, 0); } }); }
    function ondasDa(et) {
      var o = et.ondas;
      if (!o) return botao("Pôr ondas de ameaças", function () { et.ondas = { ameaca: doCatalogo[0].valor, contagem: "porPersonagem", quantidade: 1, crescente: false, primeira: 1, intervalo: 2, chegada: 1, maximo: 0 }; desenhar(); }, { rotulo: "Pôr ondas de ameaças em " + (et.nome || "etapa sem nome") });
      return el("fieldset.o2-editor__lista", {}, [el("legend", { texto: "Ondas" }),
        el("div.o2-criar__campos", {}, [
          UI.campo({ rotulo: "Ameaça", tipo: "selecao", valor: o.ameaca, opcoes: doCatalogo.concat(Object.keys(st.fichas).map(function (k) { return { valor: k, rotulo: st.fichas[k].nome + " (Homebrew)" }; })), aoMudar: function (v) { o.ameaca = v; } }),
          botao("Do Homebrew…", function () { escolherDoHomebrew("Usar", function (h, idH, fechar) { st.fichas["hb:" + idH] = { nome: h.nome, ordem2: h.ordem2 }; o.ameaca = "hb:" + idH; fechar(); desenhar(); }); }),
        ]),
        el("div.o2-campos", {}, [
          UI.campo({ rotulo: "Quantas em cada onda", tipo: "selecao", valor: o.contagem, opcoes: [{ valor: "porPersonagem", rotulo: "por personagem" }, { valor: "metade", rotulo: "metade do grupo" }, { valor: "fixa", rotulo: "número fixo" }], aoMudar: function (v) { o.contagem = v; desenhar(); } }),
          o.contagem !== "metade" ? num(o, "quantidade", o.contagem === "fixa" ? "Número" : "Para cada personagem") : null,
          num(o, "primeira", "Primeira na rodada", "Contada do começo da etapa."), num(o, "intervalo", "Repete a cada", "Em rodadas."),
          num(o, "maximo", "Máximo de ondas", "Vazio: até a etapa acabar."), num(o, "chegada", "Demora para agir", "Em rodadas. Vazio: agem na hora."),
        ]),
        caixa("Cada onda é maior que a anterior (2ª em dobro, 3ª em triplo)", o.crescente, function (v) { o.crescente = v; }),
        botao("Tirar as ondas", function () { et.ondas = null; desenhar(); }, { classe: "r-botao--fantasma" }),
      ]);
    }
    function mover(i, para) { var y = st.etapas.splice(i, 1)[0]; st.etapas.splice(para, 0, y); desenhar(); }
    function desenhar() {
      var max = global.RAMAOrdem2Proc.MAX_ETAPAS;
      U.trocar(area, [UI.campo({ rotulo: "Nome do encontro", valor: st.nome, limite: 80, aoMudar: function (v) { st.nome = v; } })].concat(st.etapas.map(function (et, i) {
        return el("section.o2-preparado", { "aria-label": "Etapa " + (i + 1) }, [
          el("h5.t-secao", { texto: "Etapa " + (i + 1) }),
          el("div.o2-campos", {}, [
            UI.campo({ rotulo: "Nome (os jogadores veem)", valor: et.nome, limite: 80, aoMudar: function (v) { et.nome = v; } }),
            UI.campo({ rotulo: "Passa para a próxima", tipo: "selecao", valor: et.avanco, opcoes: [{ valor: "mestre", rotulo: "quando eu mandar" }, { valor: "rodadas", rotulo: "depois de algumas rodadas" }, { valor: "derrotados", rotulo: "quando não houver inimigo de pé" }], ajuda: et.avanco === "derrotados" ? "Conta todo NPC do combate, inclusive aliados. Com máximo de ondas, só depois da última." : "", aoMudar: function (v) { et.avanco = v; desenhar(); } }),
            et.avanco === "rodadas" ? num(et, "rodadas", "Rodadas") : null,
          ]),
          UI.campo({ rotulo: "Lembrete ao começar (só o Mestre vê)", tipo: "area", linhas: 2, limite: 400, valor: et.texto, aoMudar: function (v) { et.texto = v; } }),
          ondasDa(et),
          st.etapas.length > 1 ? el("div.faixa", {}, [
            i ? botao("Subir", function () { mover(i, i - 1); }, { classe: "r-botao--fantasma", rotulo: "Subir a etapa " + (i + 1) }) : null,
            i < st.etapas.length - 1 ? botao("Descer", function () { mover(i, i + 1); }, { classe: "r-botao--fantasma", rotulo: "Descer a etapa " + (i + 1) }) : null,
            botao("Remover a etapa", function () { st.etapas.splice(i, 1); desenhar(); }, { classe: "r-botao--fantasma", rotulo: "Remover a etapa " + (i + 1) }),
          ]) : null,
        ]);
      })).concat([st.etapas.length < max ? el("div.faixa", {}, [botao("Mais uma etapa", function () { st.etapas.push(vazia("")); desenhar(); })]) : linha("O encontro já tem o máximo de " + max + " etapas.")]));
    }
    desenhar();
    janelaDoPreparado(m, "encontro", x ? "Editar " + x.nome : "Novo encontro", st, area);
  }
  function perseguicaoDoMestre(m) {
    var p = proc(m.estado).perseguicao;
    return p ? perseguicaoAberta(m, p, p.config) : novaPerseguicao(m);
  }
  function placarDaPerseguicao(m, por) {
    return el("table.o2-pistas", {}, [el("thead", {}, [el("tr", {}, ["Personagem", "PA", "Fôlego", "Esforços", "Estado"].map(function (h) { return el("th", { texto: h }); }))]), el("tbody", {}, Object.keys(por).map(function (pid) { var x = por[pid]; return el("tr", {}, [el("td", { texto: nomePc(m, pid) }), el("td", { texto: String(x.pa) }), el("td", { texto: x.folego + "d6" }), el("td", { texto: String(x.esforcos) }), el("td", { texto: [x.avariado ? "avariado" : "", x.sabotado ? "sabotado(a)" : ""].filter(Boolean).join(", ") || "na corrida" })]); }))]);
  }
  function metasEmTexto(limiares, reducao) { return lista(limiares).map(function (l) { return l.rodada + "ª: " + Math.max(0, l.minimo - (reducao || 0)); }).join(" · "); }
  function perseguicaoAberta(m, p, cfg) {
    var r = proc(m.estado).rodada - p.inicio + 1;
    return el("div.pilha", {}, [p.ativa ? null : novaPerseguicao(m), UI.painel("Perseguição" + (cfg.nome ? ": " + cfg.nome : "") + (p.ativa ? " — rodada " + r + " de " + cfg.rodadas : " (encerrada)"), el("div.pilha", {}, [
      linha((cfg.papel === "cacadores" ? "Os personagens perseguem" : "Os personagens fogem") + " · do outro lado, " + (cfg.adversario ? cfg.adversario.nome : "alguém") + " · DT " + cfg.dt + " · metas acumuladas " + metasEmTexto(cfg.limiares, p.reducao) + (p.reducao ? " (já reduzidas em " + p.reducao + ")" : "") + (cfg.veiculo ? " · em veículo" : "")),
      placarDaPerseguicao(m, p.por),
      p.ativa ? el("div.faixa", {}, [botao("Encerrar a rodada", function () { m.operar({ tipo: "encerrarRodada", rodada: rodada(m.estado) }); }, { classe: "r-botao--principal" }), botao("Encerrar a perseguição", function () { m.operar({ tipo: "perseguicao", acao: "encerrar" }); }, { classe: "r-botao--fantasma" })]) : null,
    ]))]);
  }
  function novaPerseguicao(m) {
    var st = { nome: "", papel: "presas", rodadas: "4", meta: "5", dt: "10", pericia: "atletismo", veiculo: false, escala: "igual", cortar: true, advNome: "", advFis: "6", advPer: "6", dano: "", tipo: "fisico", texto: "" };
    function n(rot, k, ajuda) { return UI.campo({ rotulo: rot, tipo: "numero", valor: st[k], ajuda: ajuda, aoMudar: function (v) { st[k] = String(v); } }); }
    function d(rot, k) { return UI.campo({ rotulo: rot, tipo: "selecao", valor: st[k], opcoes: ["4", "6", "8", "10", "12"].map(function (f) { return { valor: f, rotulo: "d" + f }; }), aoMudar: function (v) { st[k] = v; } }); }
    return UI.recolhivel({ titulo: "Nova perseguição", conteudo: el("div.pilha", { dataset: { formulario: "nova-perseguicao" } }, [
      el("div.o2-criar__campos", {}, [
        UI.campo({ rotulo: "Nome", limite: 120, aoMudar: function (v) { st.nome = v; } }),
        UI.campo({ rotulo: "Os personagens", tipo: "selecao", valor: st.papel, opcoes: [{ valor: "presas", rotulo: "fogem" }, { valor: "cacadores", rotulo: "perseguem" }], aoMudar: function (v) { st.papel = v; } }),
        UI.campo({ rotulo: "Terreno", tipo: "selecao", valor: st.dt, opcoes: K().TERRENOS.map(function (t) { return { valor: String(t.dt), rotulo: t.nome + " — DT " + t.dt + " (" + t.exemplo + ")" }; }), aoMudar: function (v) { st.dt = v; } }),
        n("Rodadas", "rodadas"), n("Meta por rodada", "meta", "A meta acumula: na 3ª rodada vale três vezes."),
        UI.campo({ rotulo: "Perícia", tipo: "selecao", valor: st.pericia, opcoes: K().listaDePericias().map(function (q) { return { valor: q.chave, rotulo: nomePericia(m.estado, q.chave) }; }), aoMudar: function (v) { st.pericia = v; } }),
        UI.campo({ rotulo: "Velocidade em relação ao outro lado", tipo: "selecao", valor: st.escala, opcoes: [{ valor: "igual", rotulo: "parecida" }, { valor: "rapidos", rotulo: "os personagens são muito mais rápidos" }, { valor: "lentos", rotulo: "os personagens são muito mais lentos" }], aoMudar: function (v) { st.escala = v; } }),
      ]),
      el("div.o2-criar__campos", {}, [UI.campo({ rotulo: "O outro lado", limite: 80, ajuda: "Os jogadores veem este nome.", aoMudar: function (v) { st.advNome = v; } }), d("Físico dele", "advFis"), d("Perícia dele", "advPer")]),
      el("div.o2-criar__campos", {}, [
        UI.campo({ rotulo: "Dano ao ficar abaixo da meta", limite: 12, dica: "2d6", aoMudar: function (v) { st.dano = v; } }),
        UI.campo({ rotulo: "Tipo", tipo: "selecao", valor: st.tipo, opcoes: [{ valor: "fisico", rotulo: "Físico" }, { valor: "emocional", rotulo: "Emocional" }], aoMudar: function (v) { st.tipo = v; } }),
        UI.campo({ rotulo: "O que acontece", limite: 200, aoMudar: function (v) { st.texto = v; } }),
      ]),
      el("div.faixa", {}, [caixa("Em veículo ou montaria", false, function (v) { st.veiculo = v; }), caixa("Dá para cortar caminho", true, function (v) { st.cortar = v; })]),
      botao("Iniciar a perseguição", function () { m.operar({ tipo: "perseguicao", acao: "iniciar", nova: { nome: st.nome, papel: st.papel, rodadas: U.inteiro(st.rodadas, 4), metaPorRodada: U.inteiro(st.meta, 5), dt: U.inteiro(st.dt, 10), pericia: st.pericia, veiculo: st.veiculo, escala: st.escala, cortar: st.cortar, adversario: { nome: st.advNome, fisico: Number(st.advFis), pericia: Number(st.advPer) }, falha: { dano: st.dano, tipo: st.tipo, texto: st.texto } } }); }, { classe: "r-botao--principal" }),
    ]) });
  }
  function novoEsconderijo(m) {
    var st = { nome: "", percepcao: "8", mente: "6", intuicao: "6", presenca: "2d6", rodadas: "", semMeta: false, quem: m.pcs.map(function (p) { return p.id; }) };
    function d(rot, k) { return UI.campo({ rotulo: rot, tipo: "selecao", valor: st[k], opcoes: ["4", "6", "8", "10", "12"].map(function (f) { return { valor: f, rotulo: "d" + f }; }), aoMudar: function (v) { st[k] = v; } }); }
    return UI.recolhivel({ titulo: "Nova cena de furtividade", conteudo: el("div.pilha", { dataset: { formulario: "novo-esconderijo" } }, [
      linha("Cada personagem se esconde com os próprios dados; a cada rodada quem procura rola a Percepção dele."),
      el("div.o2-criar__campos", {}, [UI.campo({ rotulo: "Quem procura", limite: 80, dica: "o vigia", ajuda: "Os jogadores veem este nome; os dados, não.", aoMudar: function (v) { st.nome = v; } }), d("Percepção", "percepcao"), d("Mente", "mente"), d("Intuição", "intuicao"),
        UI.campo({ rotulo: "Dano mental da presença", valor: st.presenca, limite: 12, aoMudar: function (v) { st.presenca = v; } }),
        UI.campo({ rotulo: "Rodadas sem serem encontrados", tipo: "numero", valor: "", ajuda: "Vazio: 2d4, só o Mestre vê.", aoMudar: function (v) { st.rodadas = v; } })]),
      el("div.faixa", {}, [caixa("Sem número de rodadas (o Mestre decide quando acaba)", false, function (v) { st.semMeta = v; })].concat(m.pcs.map(function (p) { return caixa(p.nome, true, function (v) { st.quem = st.quem.filter(function (x) { return x !== p.id; }); if (v) st.quem.push(p.id); }); }))),
      botao("Iniciar a furtividade", function () { if (!st.quem.length) { UI.avisoAtencao("Escolha quem participa."); return; } m.operar({ tipo: "esconderijo", acao: "iniciar", algoz: { nome: st.nome, percepcao: Number(st.percepcao), mente: Number(st.mente), intuicao: Number(st.intuicao), presenca: st.presenca }, rodadas: U.inteiro(st.rodadas, 0), semMeta: st.semMeta, personagens: st.quem }); }, { classe: "r-botao--principal" }),
    ]) });
  }
  /* O relatório de campo: todos editam; cada campo tem a sua versão. */
  function relatorio(m, eu) {
    var rel = proc(m.estado).relatorio || {};
    return UI.recolhivel({ titulo: "Relatório de campo", conteudo: el("div.pilha", {}, [linha("Um registro só, de toda a mesa. O Mestre também vê e edita.")].concat(K().RELATORIO.map(function (c) {
      var a = rel[c.id] || { texto: "", v: 0, por: "" }, st = { texto: a.texto };
      return el("div.o2-relatorio__campo", { dataset: { registro: "relatorio:" + c.id } }, [
        UI.campo({ rotulo: c.nome, tipo: "area", linhas: 2, valor: a.texto, limite: 3000, ajuda: a.por ? "Última edição: " + a.por : "", aoMudar: function (v) { st.texto = v; } }),
        botao("Salvar", function () { m.operar({ tipo: "relatorio", quem: eu || undefined, campo: c.id, texto: st.texto, v: a.v }); }, { rotulo: "Salvar " + c.nome }),
      ]);
    }))) });
  }
  /* Os sinais de cada elemento: conhecimento de campo, igual para todos. */
  function sinais() {
    var C = K().COMPENDIO;
    return UI.recolhivel({ titulo: "Compêndio: sinais de cada elemento", conteudo: el("div.o2-compendio", {}, Object.keys(C).map(function (k) {
      return el("article.o2-compendio__item", {}, [el("h5", { texto: C[k].nome }), el("ul", {}, Object.keys(C[k].sinais).map(function (f) { return el("li.t-mini", {}, [el("strong", { texto: (f === "laboratorio" ? "Laboratório" : nomeFerramenta(f)) + ": " }), el("span", { texto: C[k].sinais[f] })]); }))]);
    })) });
  }
  function esconderijoDoMestre(m) {
    var h = proc(m.estado).esconderijo;
    var st = { n1: "", n2: "" };
    if (!h) return novoEsconderijo(m);
    return el("div.pilha", {}, [h.ativo ? null : novoEsconderijo(m), UI.painel("Esconderijo" + (h.ativo ? "" : " (encerrado)"), el("div.pilha", {}, [
      linha("Quem procura: " + h.algoz.nome + " · Percepção d" + h.algoz.percepcao + (h.meta ? " · " + h.meta + " rodada(s) sem ninguém ser encontrado" : "")),
      el("table.o2-pistas", {}, [el("thead", {}, [el("tr", {}, ["Personagem", "Dados de esconderijo", "Estado"].map(function (x) { return el("th", { texto: x }); }))]), el("tbody", {}, Object.keys(h.por).map(function (pid) { var x = h.por[pid]; return el("tr", {}, [el("td", { texto: nomePc(m, pid) }), el("td", { texto: x.dados.map(function (d) { return "d" + d.faces + "=" + d.valor; }).join(", ") || (x.inicial ? "nenhum" : "falta o teste") }), el("td", { texto: x.chegou ? "a salvo" : x.descoberto ? "ENCONTRADO" : x.parado ? "parado" : "escondido" }), el("td", {}, [botao(x.chegou ? "Ainda não chegou" : "Chegou", function () { m.operar({ tipo: "esconderijo", acao: "chegou", personagem: pid, valor: !x.chegou }); })])]); }))]),
      el("div.faixa", {}, [h.ativo ? botao("Fase de quem procura (d10)", function () { m.operar({ tipo: "esconderijo", acao: "criaturas" }); }, { classe: "r-botao--principal" }) : null, h.ativo ? botao("Encerrar a rodada", function () { m.operar({ tipo: "encerrarRodada", rodada: rodada(m.estado) }); }) : null]),
      lista(h.rolagens).length && lista(h.rolagens).slice(-1)[0].pendente === "numeros" ? el("div.o2-criar__campos", {}, [
        UI.campo({ rotulo: "Número 1", tipo: "numero", aoMudar: function (v) { st.n1 = v; } }), UI.campo({ rotulo: "Número 2", tipo: "numero", aoMudar: function (v) { st.n2 = v; } }),
        botao("Falar os dois números", function () { m.operar({ tipo: "esconderijo", acao: "criaturas", d10: 1, numeros: [st.n1, st.n2], repetir: true }); }),
      ]) : null,
      h.ativo ? botao("Encerrar a furtividade", function () { m.operar({ tipo: "esconderijo", acao: "encerrar" }); }, { classe: "r-botao--fantasma" }) : null,
    ]))]);
  }
  function ameacasNoCombate(m) {
    var e = m.estado;
    var st = { ameaca: A().LISTA[0].id, quantidade: 1, rd: "", oculto: false, obj: { nome: "", pv: 5, rd: 5, aoDestruir: "" } };
    var npcs = (e.combate.participantes || []).filter(function (p) { return p.tipo === "npc" && lista(p.especiais).length; });
    return el("div.pilha", {}, [
      e.combate.ativo ? UI.painel("Ameaças de Ordem II (catálogo e Homebrew)", el("div.pilha", {}, [
        el("div.o2-criar__campos", {}, [
          UI.campo({ rotulo: "Ameaça", tipo: "selecao", valor: st.ameaca, opcoes: A().LISTA.map(function (x) { return { valor: x.id, rotulo: x.nome + " — " + A().linha(x.ordem2) }; }), aoMudar: function (v) { st.ameaca = v; } }),
          UI.campo({ rotulo: "Quantas (cada uma com PV e ações próprios)", tipo: "numero", valor: "1", aoMudar: function (v) { st.quantidade = U.inteiro(v, 1); } }),
          UI.campo({ rotulo: "RD (vazio = a da ficha)", tipo: "numero", aoMudar: function (v) { st.rd = v; } }),
          botao("Adicionar", function () { m.operar({ tipo: "adicionarAmeaca", ameaca: st.ameaca, quantidade: st.quantidade, rd: st.rd === "" ? undefined : Number(st.rd) }); }, { classe: "r-botao--principal" }),
          botao("Do Homebrew…", function () { doHomebrew(m, st); }),
        ]),
        UI.recolhivel({ titulo: "+ Objeto atacável", conteudo: el("div.o2-criar__campos", {}, [
          UI.campo({ rotulo: "Nome", limite: 80, aoMudar: function (v) { st.obj.nome = v; } }),
          UI.campo({ rotulo: "PV", tipo: "numero", valor: "5", aoMudar: function (v) { st.obj.pv = U.inteiro(v, 5); } }),
          UI.campo({ rotulo: "RD", tipo: "numero", valor: "5", aoMudar: function (v) { st.obj.rd = U.inteiro(v, 0); } }),
          UI.campo({ rotulo: "Ao destruir (ex.: atordoar:aughisk, tirarRd:aughisk)", limite: 200, aoMudar: function (v) { st.obj.aoDestruir = v; } }),
          botao("Adicionar objeto", function () { m.operar({ tipo: "adicionarObjeto", nome: st.obj.nome, pv: st.obj.pv, rd: st.obj.rd, aoDestruir: st.obj.aoDestruir.split(",").map(function (s) { return s.trim(); }).filter(Boolean) }); }),
        ]) }),
      ])) : null,
      npcs.length ? UI.painel("Ações especiais das ameaças", el("ul.pilha", {}, npcs.map(function (pa) {
        var sx = { alvo: "", esquivou: false };
        return el("li.pilha.pilha--curta", {}, [el("strong", { texto: pa.nome + (pa.preparando ? " (preparando " + pa.preparando.especial + ")" : "") }),
          UI.campo({ rotulo: "Alvo", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "—" }].concat(e.combate.participantes.filter(function (p) { return p.tipo === "pc"; }).map(function (p) { return { valor: p.id, rotulo: p.nome }; })), aoMudar: function (v) { sx.alvo = v; } }),
          el("label.r-marca", {}, [el("input", { type: "checkbox", onchange: function (ev) { sx.esquivou = ev.currentTarget.checked; } }), el("span", { texto: "O alvo gastou a ação para esquivar" })]),
          el("div.faixa", {}, pa.especiais.filter(function (x) { return x.motor.tipo === "oposto" || x.motor.tipo === "area"; }).map(function (x) {
            var segunda = x.motor.acoes === 2 && pa.preparando && pa.preparando.especial === x.id;
            return botao(x.nome + (x.motor.acoes === 2 ? (segunda ? " (concluir)" : " (começar)") : ""), function () { m.operar({ tipo: "acaoEspecial", ator: pa.id, especial: x.id, alvo: sx.alvo, esquivou: sx.esquivou, concluir: segunda || (x.motor.acoes !== 2) }); });
          })),
        ]);
      }))) : null,
    ]);
  }

  function doHomebrew(m, st) {
    escolherDoHomebrew("Adicionar", function (h, idH, fechar) {
      return m.operar({ tipo: "adicionarAmeaca", ficha: h.ordem2, nome: h.nome, homebrewId: idH, quantidade: st.quantidade, rd: st.rd === "" ? undefined : Number(st.rd) }).then(T().seValeu(fechar));
    });
  }
  function escolherDoHomebrew(rotulo, aoEscolher) {
    global.RAMAApi.listarHomebrew({ tipo: "criatura" }).then(function (r) {
      if (!r.ok) { UI.avisoDeFalha(r, "leitura do Homebrew"); return; }
      var l = (r.dados || []).filter(function (h) { return ((h.resumo && h.resumo.sistema) || h.sistema) === "ordem2"; });
      if (!l.length) { UI.aviso("Nenhuma ameaça de Ordem II no seu Homebrew. No Catálogo, abra uma ameaça de Ordem II e use “Copiar para o Homebrew”."); return; }
      var sx = { id: l[0].id };
      UI.modal({ titulo: "Ameaça do Homebrew", classe: "o2-janela", conteudo: [UI.campo({ rotulo: "Ameaça", tipo: "selecao", valor: sx.id, opcoes: l.map(function (h) { return { valor: h.id, rotulo: h.nome }; }), aoMudar: function (v) { sx.id = v; } })], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: rotulo, classe: "r-botao--principal", aoClicar: function (f) {
        return global.RAMAApi.lerHomebrew(sx.id).then(function (h) {
          if (!h.ok || !h.dados || !h.dados.ordem2) { UI.avisoAtencao("A ficha não tem o bloco de Ordem II."); return; }
          return aoEscolher(h.dados, sx.id, f);
        });
      } }] });
    });
  }

  /* ===================================================================
     QUEM JOGA
     =================================================================== */
  function jogador(m) {
    var e = m.estado, p = proc(e);
    if (!e.proc) return null;
    var eu = m.meus[0];
    var partes = [];
    if (lista(p.desafios).length) partes.push(UI.painel("Desafios de acesso", el("div.pilha", {}, p.desafios.map(function (d) { return desafioDoJogador(m, d, eu); }))));
    partes.push(ferramentasDoJogador(m, eu));
    if (p.compendium && p.compendium.acesso) partes.push(compendioDoJogador(m));
    if (lista(p.grupo).length) partes.push(UI.painel("Pistas do grupo", el("ul.pilha.pilha--curta", {}, p.grupo.map(function (d) { return el("li", {}, [el("span", { texto: d.texto + " " }), botaoDoDocumento(m, d)]); }))));
    if (p.perseguicao) partes.push(perseguicaoDoJogador(m, eu));
    if (p.esconderijo) partes.push(esconderijoDoJogador(m, eu));
    partes.push(relatorio(m, eu), sinais());
    lista(p.tabelas).forEach(function (t) { partes.push(linha(t.nome + (t.suspensa ? " (suspensa)" : "") + " · rodada " + t.rodadaNaTabela + (t.linhaAtual ? " · nesta rodada: " + (t.linhaAtual.pd || "0") : ""))); });
    return el("div.pilha", {}, partes.filter(Boolean));
  }
  function campoDados(n, faces, valores) {
    return el("div.faixa", {}, Array.from({ length: n }).map(function (_, i) {
      return UI.campo({ rotulo: "Dado " + (i + 1), tipo: "selecao", valor: String(valores[i] || 1), opcoes: Array.from({ length: faces }).map(function (__, j) { return { valor: String(j + 1), rotulo: String(j + 1) }; }), aoMudar: function (v) { valores[i] = Number(v); } });
    }));
  }
  function desafioDoJogador(m, d, eu) {
    var c = d.config || {}, x = (d.por || {})[eu] || {};
    var op = function (acao, extra) { return m.operar(Object.assign({ tipo: "desafioAgir", id: d.id, acao: acao, quem: eu }, extra || {})); };
    var corpo = [];
    var st = { valores: [], texto: "", resposta: "", pergunta: 0, escolhas: [] };
    if (d.estado === "vencido") corpo.push(linha("Resolvido."));
    else if (d.tipo === "resposta") {
      corpo.push(el("p.o2-desafio__pergunta", { texto: c.pergunta }));
      if (d.estado === "bloqueado") corpo.push(linha("As tentativas acabaram."));
      else if (d.dados && d.dados.ate) corpo.push(linha("Travado até o fim da rodada " + d.dados.ate + "."));
      else {
        if (c.modo === "opcoes") {
          var ordem = linha(""), mostrarOrdem = function () { ordem.textContent = !c.ordenado ? "" : st.escolhas.length ? "Sua ordem: " + st.escolhas.join(" → ") : "A ordem em que você marca conta."; };
          mostrarOrdem();
          corpo.push(el("div.faixa", {}, lista(c.opcoes).map(function (o) { return caixa(o, false, function (v) { st.escolhas = st.escolhas.filter(function (z) { return z !== o; }); if (v) st.escolhas.push(o); mostrarOrdem(); }); })));
          if (c.ordenado) corpo.push(ordem);
        } else corpo.push(UI.campo({ rotulo: "Resposta", limite: 120, aoMudar: function (v) { st.texto = v; } }));
        if (c.max) corpo.push(linha("Erros: " + ((d.dados && d.dados.erros) || 0) + " de " + c.max + "."));
        corpo.push(botao("Responder", function () { op("responder", c.modo === "opcoes" ? { escolhas: st.escolhas } : { texto: st.texto }); }, { classe: "r-botao--principal", rotulo: "Responder: " + d.nome }));
      }
    }
    else if (d.estado === "danificado") corpo.push(linha("Danificado: só na força."));
    else if (d.tipo === "destrancar") {
      corpo.push(linha("Ponha " + (c.dados || "?") + " dados de d" + (c.faces || "?") + "; a resposta diz onde está a senha (baixo, exato, alto)." + (c.max ? " Tentativas da fechadura: " + ((d.dados && d.dados.total) || 0) + "/" + c.max + "." : "")));
      corpo.push(campoDados(c.dados || 3, c.faces || 6, st.valores));
      corpo.push(el("div.faixa", {}, [botao("Tentar", function () { op("tentar", { valores: st.valores.length ? st.valores : Array(c.dados || 3).fill(1) }); }, { classe: "r-botao--principal" })]));
      if (x.ultimas) corpo.push(el("ul.pilha.pilha--curta", {}, x.ultimas.slice().reverse().map(function (u) { return el("li.t-mini", { texto: u.t.join("-") + " → " + u.r.join(", ") }); })));
    } else if (d.tipo === "arrombar") {
      corpo.push(linha("1 PV por tentativa; " + (c.pericia || "Atletismo") + (c.dt ? " DT " + c.dt : "") + "; cada sucesso soma a RA" + (c.pa ? " até " + c.pa : "") + ". Agora: " + ((d.dados && d.dados.pa) || 0) + "."));
      corpo.push(botao("Arrombar (1 PV)", function () { op("tentar"); }, { classe: "r-botao--principal" }));
    } else if (d.tipo === "alcancar") {
      corpo.push(linha(x.alcancou ? "Você alcançou." : "Seguro: duas ações seguidas (falha: dano = RB, recomeça). Arriscado: uma ação, DT maior (falha: dano = RA)." + (x.etapa ? " Falta a 2ª ação." : "")));
      if (!x.alcancou) corpo.push(el("div.faixa", {}, [botao("Jeito seguro", function () { op("seguro"); }, { classe: "r-botao--principal" }), botao("Jeito arriscado", function () { op("arriscado"); })]));
    } else if (d.tipo === "sustentar") {
      var sus = d.dados || {};
      corpo.push(linha(sus.sustentador ? nomePc(m, sus.sustentador) + " está sustentando (há " + (sus.rodadas || 0) + " rodada(s))." : "Erguer custa 1 PV e um teste; no fim de cada rodada, novo teste com −1 passo por rodada."));
      corpo.push(el("div.faixa", {}, [!sus.sustentador ? botao("Erguer (1 PV)", function () { op("erguer"); }, { classe: "r-botao--principal" }) : null, sus.sustentador === eu ? botao("Soltar", function () { op("soltar"); }) : null, sus.sustentador && sus.sustentador !== eu ? botao("Passar por baixo / pela abertura", function () { op("passar"); }) : null]));
    } else if (d.tipo === "equilibrio") {
      corpo.push(linha("2d10 sem somar: iguais ou 1 de diferença, equilibra. Dados de equilíbrio: " + (x.reserva === undefined ? "metade da Acrobacia" : x.reserva + "d4") + "." + (x.d10 ? " Última: " + x.d10.join(" e ") + (x.caindo ? " — CAINDO" : "") : "") + (c.sucessos ? " Sucessos: " + (x.sucessos || 0) + "/" + c.sucessos : "")));
      corpo.push(el("div.faixa", {}, x.caindo ? [botao("Gastar d4 no 1º dado", function () { op("gastar", { dado: 0 }); }), botao("Gastar d4 no 2º dado", function () { op("gastar", { dado: 1 }); }), botao("Cair", function () { op("cair"); }, { classe: "r-botao--perigo" })] : [botao("Rolar 2d10", function () { op("rolar"); }, { classe: "r-botao--principal" })]));
    } else if (d.tipo === "acumular") {
      corpo.push(linha((x.chegou ? "Você chegou." : "Acumulado: " + (x.pontos || 0) + (c.meta ? "/" + c.meta : "")) + ". " + "Falhando por 3 ou mais, cai com dano igual ao acumulado."));
      if (!x.chegou) corpo.push(el("div.faixa", {}, lista(c.modos).map(function (mo) { return botao(mo.nome + (mo.dt ? " (DT " + mo.dt + ")" : ""), function () { op("acao", { modo: mo.id }); }); })));
    } else if (d.tipo === "hackDados") {
      var nd = K().SEGURANCA[c.seguranca] ? K().SEGURANCA[c.seguranca].dados : c.dados || 4, sq = lista(x.seq), ult = sq[sq.length - 1];
      corpo.push(linha(nd + " dados, um por vez a partir do d4. Cada resultado precisa ser igual ou maior que o anterior; o dado só sobe, até a sua Mente."));
      if (sq.length) corpo.push(el("p.o2-lab", { texto: sq.map(function (q) { return "d" + q.faces + "=" + q.valor; }).join(" → ") + (x.caiu ? " — menor que o anterior" : "") + " · novas rolagens: " + (x.rerrolar || 0) }));
      if (!sq.length) corpo.push(botao("Começar (d4)", function () { op("rolar", { faces: 4 }); }, { classe: "r-botao--principal" }));
      else corpo.push(el("div.faixa", {}, (x.caiu ? [] : [4, 6, 8, 10, 12].filter(function (f) { return f >= ult.faces && f <= (x.max || 12); }).map(function (f) { return botao("Rolar d" + f, function () { op("rolar", { faces: f }); }, { classe: f === ult.faces ? "r-botao--principal" : "" }); })).concat([x.rerrolar ? botao("Rolar de novo o último", function () { op("rerrolar"); }) : null, botao("Desistir da tentativa", function () { op("desistir"); }, { classe: "r-botao--fantasma" })])));
    } else if (d.tipo === "hackSocial") {
      if (x.bloqueado) corpo.push(linha("Suas tentativas acabaram: outra pessoa ainda pode tentar."));
      else {
        corpo.push(linha("Responda sobre quem criou a senha. Erros: " + (x.erros || 0) + (x.tentativas ? " de " + x.tentativas : "") + " · certas: " + (x.acertos || 0) + ". As tentativas vêm da sua Intuição."));
        corpo.push(UI.campo({ rotulo: "Pergunta", tipo: "selecao", valor: "0", opcoes: lista(c.perguntas).map(function (q, i) { return { valor: String(i), rotulo: q + (lista(x.respondidas).indexOf(i) >= 0 ? " (respondida)" : "") }; }), aoMudar: function (v) { st.pergunta = Number(v); } }));
        corpo.push(UI.campo({ rotulo: "Resposta", limite: 80, aoMudar: function (v) { st.resposta = v; } }));
        corpo.push(botao("Responder", function () { op("responder", { pergunta: st.pergunta, resposta: st.resposta }); }, { classe: "r-botao--principal" }));
      }
    } else if (d.tipo === "laboratorio") {
      var v = lista(d.dados && d.dados.valores), fs = lista(c.faces);
      corpo.push(el("p.o2-lab", { texto: fs.map(function (f, i) { return "d" + f + (v[i] !== undefined ? "=" + v[i] : ""); }).join(" · ") + " · novas rolagens: " + ((d.dados && d.dados.rerrolagens) || 0) }));
      if (d.dados && d.dados.quem === eu && d.estado === "aberto") corpo.push(el("div.faixa", {}, [v.length < fs.length ? botao("Rolar o próximo (d" + fs[v.length] + ")", function () { m.operar({ tipo: "laboratorio", id: d.id, acao: "rolar" }); }, { classe: "r-botao--principal" }) : botao("Concluir a análise", function () { m.operar({ tipo: "laboratorio", id: d.id, acao: "concluir" }); }, { classe: "r-botao--principal" })].concat(v.map(function (val, i) { return (d.dados.rerrolagens || 0) > 0 ? botao("Rolar de novo o " + (i + 1) + "º (" + val + ")", function () { m.operar({ tipo: "laboratorio", id: d.id, acao: "rerrolar", indice: i }); }) : null; }))));
    }
    return el("article.o2-desafio", { "aria-label": d.nome }, [el("header.o2-ponto__cab", {}, [el("h4", { texto: d.nome }), d.ponto ? el("span.t-mini", { texto: pontoNome(m.estado, d.ponto) }) : null])].concat(corpo).concat(d.historico && d.historico.length ? [UI.recolhivel({ titulo: "Últimas tentativas", conteudo: el("ol.o2-historico", {}, d.historico.slice().reverse().map(function (h) { return el("li.t-mini", { texto: h }); })) })] : []));
  }
  function ferramentasDoJogador(m, eu) {
    var e = m.estado, p = proc(e), f = p.ferramentas || {};
    var minhas = Object.keys(f.posse || {}).filter(function (k) { return m.meus.indexOf(f.posse[k]) >= 0 && k !== "compendium"; });
    var outras = lista(f.disponiveis).filter(function (k) { return minhas.indexOf(k) < 0; });
    if (!minhas.length && !outras.length) return null;
    var pontos = e.investigacao.pontos;
    var st = { ponto: (pontos[0] || {}).id || "" };
    return UI.painel("Ferramentas da Ordem", el("div.pilha", {}, [
      minhas.length ? el("div.o2-criar__campos", {}, [UI.campo({ rotulo: "Em qual ponto", tipo: "selecao", valor: st.ponto, opcoes: pontos.map(function (pt) { return { valor: pt.id, rotulo: pt.nome }; }), aoMudar: function (v) { st.ponto = v; } })]) : null,
      el("ul.pilha.pilha--curta", {}, minhas.map(function (k) {
        var def = K().FERRAMENTAS[k];
        return el("li.o2-linha", {}, [
          el("strong", { texto: def.nome + (f.cargas && f.cargas[k] !== undefined ? " (" + f.cargas[k] + " carga(s))" : "") }),
          botao("Usar", function () { m.operar({ tipo: "usarFerramenta", quem: f.posse[k], ferramenta: k, ponto: k === "laser" ? undefined : st.ponto }); }, { classe: "r-botao--principal", rotulo: "Usar " + def.nome }),
          UI.campo({ rotulo: "Emprestar para", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "—" }].concat(m.pcs.filter(function (x) { return x.id !== f.posse[k]; }).map(function (x) { return { valor: x.id, rotulo: x.nome }; })), aoMudar: function (v) { if (v) m.operar({ tipo: "passarFerramenta", ferramenta: k, para: v }); } }),
        ]);
      })),
      outras.length ? linha("Com outros: " + outras.map(function (k) { return nomeFerramenta(k) + (f.posse && f.posse[k] ? " (" + nomePc(m, f.posse[k]) + ")" : " (sem dono)"); }).join(" · ")) : null,
      evidencias(m),
    ]));
  }
  /* Evidências comparáveis: as leituras dos meus personagens, por ferramenta. */
  function evidencias(m) {
    var e = m.estado;
    var leituras = [];
    m.meus.forEach(function (pid) { lista((e.investigacao.descobertas || {})[pid]).forEach(function (d) { if (d.ferramenta) leituras.push(d); }); });
    if (!leituras.length) return null;
    var por = {};
    leituras.forEach(function (d) { (por[d.ferramenta] = por[d.ferramenta] || []).push(d); });
    return UI.recolhivel({ titulo: "Evidências das ferramentas (" + leituras.length + ")", conteudo: el("div.pilha", {}, Object.keys(por).map(function (k) { return el("section", {}, [el("h5.t-secao", { texto: nomeFerramenta(k) }), el("ul.pilha.pilha--curta", {}, por[k].map(function (d) { return el("li.t-mini", { texto: (d.ponto ? pontoNome(e, d.ponto) + ": " : "") + d.texto }); }))]); })) });
  }
  /* Quem carrega decide quem mais consulta; os sinais são os mesmos para todos. */
  function compendioDoJogador(m) {
    var c = proc(m.estado).compendium, ehPortador = m.meus.indexOf(c.portador) >= 0;
    return UI.painel("Compêndio da Ordem" + (ehPortador ? " (com você)" : " (consulta permitida)"), el("div.pilha", {}, [
      sinais(),
      ehPortador ? el("div.faixa", {}, m.pcs.filter(function (x) { return x.id !== c.portador; }).map(function (x) { var tem = c.permitidos.indexOf(x.id) >= 0; return botao((tem ? "Tirar a consulta de " : "Deixar consultar: ") + x.nome, function () { m.operar({ tipo: "compendium", acao: "permitir", personagem: x.id, valor: !tem }); }); })) : null,
    ]));
  }
  function perseguicaoDoJogador(m, eu) {
    var p = proc(m.estado).perseguicao, x = p.por[eu];
    var st = { folego: 0, esforco: false, alvo: "", pericia: "" };
    var outros = Object.keys(p.por).filter(function (q) { return q !== eu; });
    function agir(acao) { return function () {
      if ((acao === "carregar" || acao === "sabotar") && !st.alvo) { UI.avisoAtencao("Escolha quem."); return; }
      m.operar({ tipo: "perseguir", quem: eu, acao: acao, alvo: st.alvo || undefined, folego: st.folego, esforco: st.esforco, pericia: st.pericia || undefined });
    }; }
    var agiu = x && x.rodadaAgiu === p.rodada;
    return UI.painel("Perseguição" + (p.nome ? ": " + p.nome : "") + (p.ativa ? " — rodada " + p.rodada + " de " + p.rodadas : " (encerrada)"), el("div.pilha", {}, [
      linha((p.papel === "cacadores" ? "Vocês perseguem" : "Vocês fogem") + " · do outro lado, " + (p.adversario || "alguém") + " · DT " + p.dt + " · metas acumuladas " + metasEmTexto(p.limiares, p.reducao)),
      placarDaPerseguicao(m, p.por),
      x && p.ativa ? (agiu ? linha("Você já agiu nesta rodada.") : el("div.pilha", {}, [
        linha("Sucesso avança a RA; falha, a RB. Fôlego: " + x.folego + "d6 de dados bônus."),
        el("div.o2-criar__campos", {}, [
          UI.campo({ rotulo: "Fôlego a usar", tipo: "numero", valor: "0", aoDigitar: true, aoMudar: function (v) { st.folego = U.inteiro(v, 0); } }),
          UI.campo({ rotulo: "Perícia", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: nomePericia(m.estado, p.pericia || "atletismo") }].concat(K().listaDePericias().filter(function (q) { return q.chave !== (p.pericia || "atletismo"); }).map(function (q) { return { valor: q.chave, rotulo: nomePericia(m.estado, q.chave) }; })), ajuda: "Outra perícia, se o Mestre aceitar.", aoMudar: function (v) { st.pericia = v; } }),
          outros.length ? UI.campo({ rotulo: "Quem (carregar ou sabotar)", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "—" }].concat(outros.map(function (q) { return { valor: q, rotulo: nomePc(m, q) }; })), aoMudar: function (v) { st.alvo = v; } }) : null,
        ]),
        caixa(p.veiculo ? "Esforço extra (+1 passo; um 1 ou 2 avaria o veículo)" : "Esforço extra (+1 passo; perde " + (x.esforcos + 1) + "d4 PV)", false, function (v) { st.esforco = v; }),
        el("div.faixa", {}, [
          botao("Avançar", agir("avancar"), { classe: "r-botao--principal" }),
          p.cortar ? botao("Cortar caminho (−2 passos, duas maiores)", agir("cortar")) : null,
          p.atrapalhada ? null : botao("Atrapalhar o outro lado", agir("atrapalhar")),
          outros.length ? botao("Carregar (−1 passo)", agir("carregar")) : null,
          outros.length && p.papel === "presas" ? botao("Sabotar um colega (−1 passo)", agir("sabotar")) : null,
          botao("Recuperar o fôlego (+2)", agir("recuperar")),
          x.avariado ? botao("Consertar o veículo", agir("consertar")) : null,
          botao("Outra ação (não avança)", agir("outra"), { classe: "r-botao--fantasma" }),
        ]),
      ])) : null,
    ]));
  }
  function esconderijoDoJogador(m, eu) {
    var h = proc(m.estado).esconderijo, x = h.por[eu];
    if (!x) return null;
    var st = { pericia: "", para: "", dado: 0 }, dtEsc = K().DESAFIOS.esconderijo.esconderDt + 3 * (x.esconderUsos || 0);
    if (!h.ativo) return null;
    return UI.painel("Esconderijo", el("div.pilha", {}, [
      linha(x.dados ? (x.dados.length ? "Seus dados: " + x.dados.map(function (d) { return "d" + d.faces + "=" + d.valor; }).join(", ") : "Sem dados") + (x.descoberto ? " — ENCONTRADO(A)" : x.chegou ? " — a salvo" : "") : ""),
      h.ultima ? linha("Última procura (d10 " + h.ultima.d10 + "): " + (h.ultima.valores.join(", ") || "—")) : null,
      !x.inicial ? el("div.o2-criar__campos", {}, [UI.campo({ rotulo: "Perícia (pela descrição)", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "Furtividade" }, { valor: "acrobacia", rotulo: "Acrobacia (pelas árvores)" }, { valor: "vigor", rotulo: "Vigor (se arrastando)" }, { valor: "sobrevivencia", rotulo: "Sobrevivência (camuflado)" }], aoMudar: function (v) { st.pericia = v; } }), caixa("No mesmo lugar que outra pessoa (−1 passo)", false, function (v) { st.mesmo = v; }), botao("Teste de esconderijo", function () { m.operar({ tipo: "esconder", quem: eu, acao: "inicial", pericia: st.pericia || undefined, mesmoLugar: st.mesmo === true }); }, { classe: "r-botao--principal" })]) : el("div.pilha", {}, [
        el("div.faixa", {}, [
          botao("Esconder-se (DT " + dtEsc + ")", function () { m.operar({ tipo: "esconder", quem: eu, acao: "esconderSe" }); }),
          botao("Distrair (oposto à Intuição de " + h.algoz + ")", function () { m.operar({ tipo: "esconder", quem: eu, acao: "distrair", para: st.para || eu }); }),
          botao("Ação discreta (−1 passo na rodada)", function () { m.operar({ tipo: "esconder", quem: eu, acao: "discreta" }); }),
          botao("Ação chamativa (−1 dado)", function () { m.operar({ tipo: "esconder", quem: eu, acao: "chamativa" }); }, { classe: "r-botao--fantasma" }),
          botao(x.parado ? "Voltar a agir" : "Ficar parado em segurança", function () { m.operar({ tipo: "esconder", quem: eu, acao: "parar", valor: !x.parado }); }),
        ]),
        UI.campo({ rotulo: "Quem ganha o dado ao distrair (vazio: você)", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "—" }].concat(Object.keys(h.por).filter(function (q) { return q !== eu; }).map(function (q) { return { valor: q, rotulo: nomePc(m, q) }; })), aoMudar: function (v) { st.para = v; } }),
        x.sopro ? el("div.faixa", { role: "alert" }, [el("strong", { texto: h.algoz + " está muito perto!" }), botao("Ficar parado (dano mental)", function () { m.operar({ tipo: "esconder", quem: eu, acao: "sopro", escolha: "parado" }); }), botao("Sair de perto (fica só um dado)", function () { m.operar({ tipo: "esconder", quem: eu, acao: "sopro", escolha: "sair" }); })]) : null,
      ]),
    ]));
  }

  global.RAMAOrdem2ProcTela = {
    mestre: { cena: cenaDoMestre, quadro: quadroDoMestre, desafios: desafiosDoMestre, encontro: encontroDoMestre },
    jogador: jogador, resumoConfig: resumoConfig, botaoDoDocumento: botaoDoDocumento,
  };
})(window);
