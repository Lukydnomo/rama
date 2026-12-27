/* =====================================================================
   R.A.M.A. — Hora de Aventura · testes e resoluções na tela
   ---------------------------------------------------------------------
   O caminho de uma ação (p. 62–67), sempre pelo motor da mesa, numa
   interação contínua: escolher → conferir a reserva → rolar → decidir →
   aplicar. Nada aqui é regra: o motor (js/hda/motor.js), a ficha
   (js/hda/regras.js) e a mesa (js/hda/mesa.js) validam e aplicam.

     novoPreparo / montarTeste
                  o PREPARO progressivo, dentro da ficha (ou da Mesa):
                  a ação e o atributo já vêm resolvidos; à vista só o que
                  o teste pede (dificuldade, efeitos condicionais, alvos)
                  e a reserva explicada parcela por parcela; o resto
                  (circunstância, outro atributo, ponto de Herói, contra
                  quem…) em "Ajustes". O estado do preparo vive fora do
                  desenho: atualizações da mesa não apagam as escolhas,
                  e as que deixaram de valer são avisadas antes de rolar
     painel       a resolução guardada na mesa, com os dados no centro:
                  rolar (ou informar os dados de uma mesa presencial),
                  converter 6, somar dado, repetir com PH, travar, as
                  reações de cada alvo, os magníficos (com o saldo e a
                  prévia acompanhando cada escolha) e aplicar. Recarregar
                  a página mostra os mesmos dados: nada se rola de novo
     abrirTeste   o mesmo preparo numa janela compacta (quem não tem um
                  painel de ação por perto)

   `x` (o contexto da mesa, dado pela ficha ou pela Mesa de Ooo):
     estado() → a mesa (inteira ou a vista); bloco(pid) → o bloco de jogo;
     pode(pid) → quem vê controla o participante; mestre; operar(op, o);
     redesenhar(); contexto() → as fichas que a mesa conhece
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
  function UI() { return global.RAMAUI; }

  /* Seleções que sobrevivem aos redesenhos (dados escolhidos para
     repetir, magníficos marcados, decisões da aplicação). */
  var selecao = {};
  function sel(chave, padrao) { if (!selecao[chave]) selecao[chave] = padrao; return selecao[chave]; }

  /* No lugar do id, enquanto a pessoa não disse qual poção. */
  var ESCOLHER = "?";
  function idNovo(prefixo) { return prefixo + "-" + U.uuid().replace(/-/g, "").slice(0, 10); }

  function acoesOrdenadas() {
    return K().ACOES.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt-BR"); });
  }
  /* Ações Homebrew da biblioteca: a cópia vai junto do pedido. */
  function acoesHomebrew() { var H = global.RAMAHdAHomebrew; return H ? H.daBiblioteca("acao") : []; }
  function defDaAcao(chave) {
    if (!chave) return null;
    return chave === "conjurar" ? K().CONJURAR : (K().ACAO_POR_CHAVE || {})[chave] || acoesHomebrew().filter(function (z) { return z.chave === chave; })[0] || null;
  }
  var TIPO_DA_ACAO = { fisica: "física", mental: "mental", social: "social" };

  /* ---------------------------------------------------------------
     PEÇAS PEQUENAS
     --------------------------------------------------------------- */
  /* Um botão de escolha (liga/desliga ou uma entre várias). */
  function chip(texto, ativo, aoClicar, o) {
    o = o || {};
    return el("button.hda-chip" + (ativo ? ".hda-chip--ativo" : "") + (o.classe ? "." + o.classe : ""), {
      type: "button", "aria-pressed": String(!!ativo), disabled: !!o.motivo, title: o.motivo || o.dica || "",
      dataset: o.foco ? { foco: o.foco } : null, "aria-label": o.rotulo || null,
      onclick: function () { if (!o.motivo) aoClicar(); },
    }, o.filhos || [el("span", { texto: texto })]);
  }
  /* − valor + (circunstância, dificuldade livre, vezes de um magnífico). */
  function passo(rotulo, valor, min, max, aoMudar, o) {
    o = o || {};
    var mostrar = o.mostrar || function (v) { return String(v); };
    return el("div.hda-passo-mini", { role: "group", "aria-label": rotulo }, [
      o.semRotulo ? null : el("span.hda-passo-mini__rotulo", { texto: rotulo }),
      el("button.hda-passo-mini__bt", { type: "button", texto: "−", "aria-label": "Menos (" + rotulo + ")", disabled: valor <= min, dataset: o.foco ? { foco: o.foco + ":menos" } : null, onclick: function () { aoMudar(Math.max(min, valor - 1)); } }),
      el("output.hda-passo-mini__valor", { "aria-live": "polite", texto: mostrar(valor) }),
      el("button.hda-passo-mini__bt", { type: "button", texto: "+", "aria-label": "Mais (" + rotulo + ")", disabled: valor >= max, dataset: o.foco ? { foco: o.foco + ":mais" } : null, onclick: function () { aoMudar(Math.min(max, valor + 1)); } }),
    ]);
  }
  /* Redesenha um pedaço da tela devolvendo o foco ao mesmo controle. */
  function trocarMantendoFoco(alvo, filhos) {
    var ativo = document.activeElement;
    var chave = ativo && alvo.contains(ativo) && ativo.dataset ? ativo.dataset.foco : null;
    U.trocar(alvo, filhos);
    if (chave) {
      var novo = alvo.querySelector('[data-foco="' + String(chave).replace(/["\\]/g, "\\$&") + '"]');
      if (novo && !novo.disabled) { try { novo.focus({ preventScroll: true }); } catch (e) { novo.focus(); } }
    }
  }

  /* A reserva: quantos dados, contra que número, e as parcelas logo
     abaixo (de onde veio cada dado). */
  function quadroDaReserva(r) {
    if (!r) return null;
    var dados = Math.max(0, r.dados || 0);
    /* Só o atributo, sem nada somando nem mudando o limiar: uma linha. As
       parcelas aparecem quando há o que explicar. */
    if ((r.partes || []).length <= 1 && !(r.limiares || []).length && !r.automaticos && !r.dificuldadeExtra && !r.falhaAutomatica && !r.bloqueio && !(r.assistidos || []).length) {
      return el("p.hda-reserva-linha", { role: "status", "aria-live": "polite" }, [el("strong", { texto: dados + (dados === 1 ? " dado" : " dados") }), el("span", { texto: " · sucesso em " + r.limiar + "+" })]);
    }
    return el("div.hda-reserva-linha.hda-reserva-linha--partes", { role: "status", "aria-live": "polite" }, [
      el("p", {}, [
        el("strong", { texto: dados + (dados === 1 ? " dado" : " dados") }),
        el("span", { texto: " · sucesso em " + r.limiar + "+" + (r.automaticos ? " · " + r.automaticos + (r.automaticos === 1 ? " sucesso automático" : " sucessos automáticos") : "") + (r.dificuldadeExtra ? " · dificuldade +" + r.dificuldadeExtra : "") }),
      ]),
      /* A falha certa é dita uma vez, na frase junto do botão. */
      T().reserva(Object.assign({}, r, { soPartes: true, falhaAutomatica: null })),
    ]);
  }

  /* =================================================================
     O PREPARO
     ================================================================= */
  /* o: { ator, atributo, acao, encantamento, pocao, preparaPocao, competicao } */
  function novoPreparo(x, o) {
    o = o || {};
    var s = {
      ator: o.ator, acao: o.acao || "", atributo: "", origem: o.atributo || "", difEscolha: null, dificuldade: null,
      alvos: [], destino: "", ativos: {}, circunstancia: 0, outro: "", ph: false, nome: "", tipoDaAcao: "fisica",
      magia: { nome: "", nivel: 1, efeito: "" }, encantamento: "", pocao: "", prepara: false, pocaoNova: { nome: "", nivel: 1, efeito: "" },
      competicao: "", dificuldadeManual: null, resolucaoId: idNovo("res"), ajustes: false, avisos: [], enviando: false,
    };
    if (o.encantamento) { s.acao = "conjurar"; s.encantamento = o.encantamento.id || "?"; s.magia = { nome: o.encantamento.nome, nivel: o.encantamento.nivel, efeito: o.encantamento.efeito || "" }; }
    /* Mais de uma poção à mão: quem bebe escolhe qual (nenhuma vem
       marcada, para não gastar a errada). */
    if (o.pocao) { s.acao = "conjurar"; s.pocao = o.escolherPocao ? ESCOLHER : o.pocao; s.alvos = [s.ator]; }
    if (o.magia) s.magia = { nome: o.magia.nome || "", nivel: U.inteiro(o.magia.nivel, 1), efeito: o.magia.efeito || "" };
    if (o.preparaPocao) {
      s.acao = "cozinhar"; s.prepara = true; s.soPocao = true;
      if (o.preparaPocao !== true) s.pocaoNova = { nome: o.preparaPocao.nome || "", nivel: U.inteiro(o.preparaPocao.nivel, 1), efeito: o.preparaPocao.efeito || "" };
    }
    var e = x.estado();
    var comp = o.competicao && e ? MS().competicao(e, o.competicao) : null;
    if (comp) {
      s.competicao = comp.id;
      if (!s.acao && comp.acao) s.acao = comp.acao;
      var vaga = comp.participantes.filter(function (z) { return z.pid === s.ator; })[0];
      s.dificuldade = vaga ? vaga.dificuldade : 0;
    }
    escolherAtributoDeOrigem(s, x);
    lembrarDestino(s);
    return s;
  }
  /* Trocar a ação guarda o atributo de onde a pessoa veio, se ele vale. */
  function escolherAcao(s, x, chave) {
    s.acao = chave || ""; s.atributo = ""; s.ativos = {}; s.prepara = false; s.soPocao = false; s.daLista = false; s.encantamento = ""; s.pocao = ""; s.avisos = []; s.alvos = []; s.destino = "";
    if (!s.competicao) { s.difEscolha = null; s.dificuldade = null; }
    escolherAtributoDeOrigem(s, x);
    lembrarDestino(s);
  }
  /* Quem já deixou esta ação para a mesa (o alvo não tem ficha aqui) acha
     a escolha marcada da próxima vez: à vista, e a um toque de mudar. Só
     isso se lembra; uma pessoa, nunca. */
  var naMesaPor = {};
  function lembrarDestino(s) { if (!s.alvos.length && naMesaPor[s.ator + "|" + s.acao]) s.destino = "mesa"; }
  function escolherAtributoDeOrigem(s, x) {
    var bloco = x.bloco(s.ator);
    if (!bloco || !s.origem) return;
    if (possiveisDe(s, bloco).some(function (p) { return p.atributo === s.origem; })) s.atributo = s.origem;
  }

  function possiveisDe(s, bloco) {
    var a = defDaAcao(s.acao);
    if (a && a.homebrew) return [{ atributo: a.atributo, origem: "acao" }];
    if (s.prepara || s.pocao) return [{ atributo: "teimosia", origem: "acao" }];
    /* Conjurar é Teimosia (p. 87); uma proeza que troque o atributo da
       conjuração entra como alternativa. */
    if (s.acao === "conjurar") return [{ atributo: K().CONJURAR.atributo || "teimosia", origem: "acao" }].concat(R().atributosPossiveis(bloco, "conjurar", "acao").filter(function (p) { return p.origem === "proeza"; }));
    if (s.acao) return R().atributosPossiveis(bloco, s.acao, "acao");
    return M().ATRIBUTOS.map(function (k) { return { atributo: k, origem: "livre" }; });
  }
  function atributoPadrao(s) {
    var a = defDaAcao(s.acao);
    if (s.prepara) return "teimosia";
    if (s.pocao) return "teimosia";
    return a ? a.atributo : (s.origem || "teimosia");
  }
  function atributoDe(s) { return s.atributo || atributoPadrao(s); }

  /* A dificuldade é UMA escolha: uma das do livro (número e texto
     juntos) ou outra, no − +. Conjurar e preparar poção têm a dela. */
  function dificuldadesDe(s) {
    var a = defDaAcao(s.acao);
    return a && a.dificuldades && a.dificuldades.length && s.acao !== "conjurar" && !s.prepara ? a.dificuldades : null;
  }
  function dificuldadeAtual(s) {
    if (s.competicao) return s.dificuldade || 0;
    if (s.acao === "conjurar") return Math.max(0, U.inteiro(s.magia.nivel, 0));
    if (s.prepara) return Math.max(0, U.inteiro(s.pocaoNova.nivel, 0)) + 1;
    var lista = dificuldadesDe(s);
    if (s.difEscolha === "outra" || !lista) return Math.max(0, s.dificuldade == null ? (lista ? lista[0].valor : 0) : s.dificuldade);
    var i = s.difEscolha == null ? s.difSugerida || 0 : s.difEscolha;
    return (lista[i] || lista[0]).valor;
  }
  /* Ações cuja dificuldade o livro tira da ficha: a saúde de quem é
     curado (p. 103) ou de quem segura (p. 95), o tamanho de quem é
     empurrado (p. 104). Com a ficha à vista, já vem marcada, dizendo por
     quê, e a pessoa pode trocar; sem ela, a tela diz do que depende. */
  function resumoVisivel(x, pid) { return (x.resumo && x.resumo(pid)) || (MS().participante(x.estado(), pid) || {}).resumo || null; }
  function sugestaoDeDificuldade(s, x) {
    var a = defDaAcao(s.acao), regra = a && a.dificuldadeAuto, lista = dificuldadesDe(s), e = x.estado(), eu = x.bloco(s.ator);
    if (!regra || !lista || !e || !eu || s.competicao || regra === "tamanhoBuscar") return null;
    var quem = regra === "saudeRestanteSegurar" ? [s.ator] : s.alvos, ordem = Object.keys(M().TAMANHOS), pior = null, semVer = [];
    quem.forEach(function (pid) {
      var p = MS().participante(e, pid) || {}, b = x.bloco(pid), res = resumoVisivel(x, pid) || {}, nome = pid === s.ator ? "Você" : p.nome || "?", z = null;
      if (regra === "tamanhoEmpurrar") {
        var dele = b ? R().tamanhoAtual(b) : res.tamanho;
        if (dele) { var d = ordem.indexOf(dele) - ordem.indexOf(R().tamanhoAtual(eu)); z = { valor: d < 0 ? 0 : Math.min(3, d + 1), texto: nome + " é " + String(M().TAMANHOS[dele].rotulo).toLowerCase() }; }
      } else {
        var sa = b ? { capacidade: R().capacidade(b).total, dano: b.estado.dano } : res.saude;
        if (sa) { var livre = Math.max(0, sa.capacidade - sa.dano); z = { valor: Math.max(0, (regra === "saudeRestanteCurar" ? 3 : 4) - livre), texto: nome + " tem " + livre + (livre === 1 ? " nível" : " níveis") + " de saúde agora" }; }
      }
      if (!z) semVer.push(nome); else if (!pior || z.valor > pior.valor) pior = z;
    });
    if (semVer.length) return { indice: null, texto: (regra === "tamanhoEmpurrar" ? "Depende do tamanho de " : "Depende da saúde de ") + semVer.join(" e ") + " agora: " + (semVer.length > 1 ? "essas fichas não estão" : "essa ficha não está") + " à sua vista." };
    if (!pior) return null;
    for (var i = 0; i < lista.length; i++) if (lista[i].valor === pior.valor) return { indice: i, texto: pior.texto + "." };
    return null;
  }

  function calcular(s, x) {
    var bloco = x.bloco(s.ator);
    if (!bloco) return null;
    var a = defDaAcao(s.acao);
    var pedido = { acao: s.acao || null, papel: "acao", atributo: atributoDe(s), ativos: s.ativos, circunstancia: s.circunstancia, outro: s.outro,
      acaoHomebrew: a && a.homebrew ? a : undefined, tipoDaAcao: s.acao ? undefined : s.tipoDaAcao };
    var b = bloco;
    if (s.pocao) {
      var it = b.equipamento.filter(function (i) { return i.id === s.pocao; })[0];
      if (it && it.pocao) { b = R().copiar(b); b.atributos = Object.assign({}, b.atributos, { teimosia: it.pocao.teimosia }); b.xp = { lancamentos: [], compras: [] }; }
    }
    pedido.dadosDePH = s.ph ? (R().temProeza(bloco, "apaixonado") ? 3 : 2) : 0;
    return { r: R().prepararTeste(b, pedido), bloco: bloco, a: a };
  }
  function condicionaisDe(s, r) {
    var a = defDaAcao(s.acao);
    var ctxT = { acao: s.acao, papel: "acao", tipoDaAcao: a ? a.tipo : s.tipoDaAcao, atributo: atributoDe(s) };
    return (r.efeitosConsiderados || []).filter(function (it) {
      return it.efeito && T().aplicacaoDe(it.efeito) === "condicional" && M().efeitoValeAqui(it.efeito, ctxT) && !it.concentrado;
    });
  }
  function participantesAlvo(s, x) {
    var e = x.estado();
    return e ? e.participantes.filter(function (p) { return p.ativo && p.id !== s.ator; }) : [];
  }
  /* O teste como o motor o vê, antes de existir. */
  function testeDe(s) {
    var a = defDaAcao(s.acao);
    return { acao: s.acao || "improvisada", nome: s.nome || "", atributo: atributoDe(s), alvos: [], preparaPocao: s.prepara ? {} : null, magia: s.acao === "conjurar" ? { nivel: s.magia.nivel } : null, acaoHomebrew: a && a.homebrew ? a : undefined };
  }
  /* A quem o teste pode ir (quem decide o que cada ação alcança é o motor):
       nulo       nada a escolher (o efeito é de quem age, ou narrado);
       opcional   o efeito é de quem age, mas alguém pode reagir;
       emMim      o livro deixa a ação valer para quem age;
       unico      não há mais ninguém nesta mesa: fica para resolver nela. */
  function destinosDe(s, x) {
    var bloco = x.bloco(s.ator);
    if (!bloco || !x.estado() || s.competicao || s.prepara || s.pocao === ESCOLHER) return null;
    var r = testeDe(s);
    if (!MS().dirigida(r, bloco)) return null;
    var d = { gente: participantesAlvo(s, x), opcional: !s.acao || MS().efeitoBaseDe(r, bloco).alvo === "si" };
    d.emMim = !d.opcional && MS().podeEmSi(r, bloco).ok;
    d.unico = !d.opcional && !d.gente.length && !d.emMim;
    if (d.opcional && !d.gente.length) return null;
    return d;
  }
  var PERGUNTA = { atacar: "Quem você ataca?", curar: "Quem você cura?", cantar: "Quem ouve?", cozinhar: "Quem come?", animar: "Quem você anima?", conjurar: "Quem recebe o encantamento?" };
  function perguntaDoDestino(s, d) {
    var a = defDaAcao(s.acao);
    return d.opcional ? "Alguém daqui reage? (opcional)" : s.pocao ? "Em quem a poção age?" : PERGUNTA[s.acao] || (a && a.reacao ? "Contra quem?" : "Quem recebe?");
  }
  function faltaDestino(s, x) {
    var d = destinosDe(s, x);
    return !!d && !d.opcional && !d.unico && s.destino !== "mesa" && !s.alvos.length;
  }
  function parteDoDestino(s, x, d, mudar) {
    if (!d) return null;
    if (d.unico) return el("p.hda-dica", { texto: "Não há outra personagem nesta mesa: o que o teste fizer a alguém sai escrito, para vocês resolverem." });
    function pessoa(id, nome) {
      var marcado = s.alvos.indexOf(id) >= 0;
      return chip(nome, marcado, mudar(function () { s.destino = ""; s.alvos = marcado ? s.alvos.filter(function (z) { return z !== id; }) : s.alvos.concat([id]); }), { foco: "preparo:alvo:" + id,
        filhos: [el("span.hda-chip__marca", { "aria-hidden": "true", texto: marcado ? "✓" : "+" }), el("span", { texto: nome })] });
    }
    var naMesa = s.destino === "mesa", a = defDaAcao(s.acao);
    return el("fieldset.hda-grupo-escolha.hda-destino", {}, [
      el("legend", { texto: perguntaDoDestino(s, d) }),
      el("div.hda-escolhas", {}, (d.emMim ? [pessoa(s.ator, "Em mim")] : []).concat(d.gente.map(function (p) { return pessoa(p.id, p.nome); }), d.opcional ? [] : [
        chip("Resolver na mesa", naMesa, mudar(function () { s.destino = naMesa ? "" : "mesa"; s.alvos = []; }), { foco: "preparo:alvo:mesa", classe: "hda-chip--mesa", dica: "Quem recebe não está aqui: alguém que o mestre leva sem ficha, um objeto, um lugar" }),
      ])),
      naMesa ? el("p.hda-dica", { texto: "Nenhuma ficha entra na conta: o resultado sai escrito, para vocês aplicarem." })
        : s.alvos.length > 1 && a && a.reacao ? el("p.hda-dica", { texto: "Cada um reage por si, aos mesmos dados." }) : null,
    ]);
  }

  /* A mesa mudou enquanto a pessoa preparava: o que continua valendo
     fica; o que não vale sai, com o aviso, antes de rolar. */
  function revalidar(s, x) {
    var e = x.estado();
    var bloco = x.bloco(s.ator);
    var avisos = [];
    if (!e || !bloco) return ["A ficha de quem age não está mais na mesa."];
    var p = MS().participante(e, s.ator);
    if (p && !p.ativo) avisos.push(p.nome + " saiu da cena: só o mestre testa por quem está fora.");
    /* Quem saiu deixa de receber; ninguém entra no lugar. Sem mais ninguém
       marcado, o teste espera uma nova escolha. */
    var d = destinosDe(s, x), podem = d ? d.gente.map(function (z) { return z.id; }).concat(d.emMim ? [s.ator] : []) : [];
    var sairam = s.alvos.filter(function (id) { return podem.indexOf(id) < 0; });
    if (sairam.length) {
      s.alvos = s.alvos.filter(function (id) { return podem.indexOf(id) >= 0; });
      if (d) s.avisos = s.avisos.concat(sairam.map(function (id) { var z = MS().participante(e, id); return id === s.ator ? "Esta ação não vale mais para quem age." : (z ? z.nome : "Um alvo") + " saiu da cena."; }));
    }
    if (s.atributo && !possiveisDe(s, bloco).some(function (z) { return z.atributo === s.atributo; })) {
      s.avisos.push(T().nomeAtributo(s.atributo) + " não vale mais para esta ação: volta " + T().nomeAtributo(atributoPadrao(s)) + ".");
      s.atributo = "";
    }
    if (s.competicao) {
      var c = MS().competicao(e, s.competicao);
      if (!c || c.estado !== "aberta") avisos.push("A competição foi encerrada: este teste não vale mais para ela.");
    }
    if (s.pocao && s.pocao !== ESCOLHER) {
      var pd = MS().pocaoDisponivel(e, bloco, s.pocao, s.resolucaoId);
      if (!pd.ok) avisos.push(pd.motivo);
    }
    /* O encantamento guardado é o de agora: mudou o nível ou o efeito
       em outra janela, o preparo acompanha (e diz); saiu da ficha, vira
       improviso com o que estava escrito. */
    if (s.encantamento) {
      var enc = bloco.magia.encantamentos.filter(function (z) { return z.id === s.encantamento; })[0];
      if (!enc) { s.avisos.push(s.magia.nome + " não está mais entre os guardados: segue como improviso."); s.encantamento = ""; }
      else if (enc.nome !== s.magia.nome || enc.nivel !== s.magia.nivel || (enc.efeito || "") !== s.magia.efeito) {
        s.avisos.push(enc.nome + " mudou na ficha: vale o nível " + enc.nivel + " e o efeito de agora.");
        s.magia = { nome: enc.nome, nivel: enc.nivel, efeito: enc.efeito || "" };
      }
    }
    if (s.acao === "conjurar" && !s.pocao) {
      var dm = R().derivados(bloco).magia;
      if (!dm.mago) avisos.push("Sem a proeza Mago, não há conjuração.");
      else if (!dm.focoDisponivel && !x.mestre) avisos.push("Sem o foco à mão, o mago não conjura.");
    }
    if (s.ph && bloco.estado.ph < 1) { s.ph = false; s.avisos.push("Os pontos de Herói acabaram: o +2 dados saiu."); }
    return avisos;
  }

  function pedidoDe(s, x) {
    var bloco = x.bloco(s.ator);
    var op = { tipo: "iniciarResolucao", ator: s.ator, resolucaoId: s.resolucaoId, acao: s.acao || "improvisada", atributo: atributoDe(s),
      dificuldade: pelasAreas(s, x) ? 0 : dificuldadeAtual(s), alvos: s.destino === "mesa" ? [] : s.alvos.slice(), ativos: s.ativos, circunstancia: s.circunstancia, outro: s.outro };
    if (!s.acao) { op.nome = s.nome.trim() || "Teste improvisado"; op.tipoDaAcao = s.tipoDaAcao; }
    var aHb = defDaAcao(s.acao);
    if (aHb && aHb.homebrew) op.acaoHomebrew = aHb;
    if (s.acao === "conjurar") { if (s.pocao) op.pocao = s.pocao; else op.magia = { nome: s.magia.nome.trim() || "Encantamento improvisado", nivel: s.magia.nivel, efeito: s.magia.efeito, escola: bloco ? bloco.magia.escola : "" }; }
    if (s.prepara) op.preparaPocao = { nome: s.pocaoNova.nome.trim() || "Poção", nivel: s.pocaoNova.nivel, efeito: s.pocaoNova.efeito };
    if (s.competicao) { op.competicao = s.competicao; op.alvos = []; }
    if (x.mestre && s.dificuldadeManual != null && (s.acao === "atacar" || s.acao === "lancar")) op.dificuldadeManual = s.dificuldadeManual;
    return op;
  }
  function motivoParaNaoRolar(s, x, avisos) {
    if (avisos.length) return avisos[0];
    if (s.pocao === ESCOLHER) return "Escolha a poção.";
    if (faltaDestino(s, x)) { var a = defDaAcao(s.acao); return (a && a.reacao ? "Diga contra quem" : "Diga quem recebe") + ", ou deixe para resolver na mesa."; }
    return "";
  }

  /* Começa (e, salvo pedido, rola) o teste. O id da resolução é o do
     preparo: tentar de novo depois de uma falha de rede manda a MESMA
     operação, e o servidor não cria duas. */
  function rolar(x, s, o, soPreparar) {
    var avisos = revalidar(s, x);
    var motivo = motivoParaNaoRolar(s, x, avisos);
    if (motivo) { UI().avisoAtencao(motivo); return Promise.resolve(null); }
    if (s.enviando) return Promise.resolve(null);
    s.enviando = true;
    naMesaPor[s.ator + "|" + s.acao] = s.destino === "mesa";
    var op = pedidoDe(s, x);
    return Promise.resolve(x.operar(op)).then(function (r) {
      if (!r || !r.ok) { s.enviando = false; if (o.redesenhar) o.redesenhar(); return r; }
      if (o.aoPreparar) o.aoPreparar(op.resolucaoId);
      if (soPreparar) { s.enviando = false; return r; }
      return Promise.resolve(x.operar(andar(o, { tipo: "rolarResolucao", resolucao: op.resolucaoId, gastarPH: s.ph }))).then(function (z) { s.enviando = false; return z; });
    }, function (erro) { s.enviando = false; throw erro; });
  }

  /* A jogada anda sozinha pelas etapas em que não há nada a decidir (o
     motor confere). onde.fica: esta tela continua mostrando o teste depois
     do fim, então a falha que não deixa nada também se conclui na hora. */
  function andar(onde, op) { return Object.assign({ seguir: true, concluir: !!(onde && onde.fica) }, op); }

  /* O preparo desenhado. o: { aoTrocar, aoCancelar, aoPreparar(id),
     redesenhar, rotuloCancelar, fica: o teste continua à vista no fim } */
  function montarTeste(x, s, o) {
    o = o || {};
    var raiz = el("section.hda-preparo", { "aria-label": "Preparar o teste" });
    function mudar(fn) { return function (v) { fn(v); s.avisos = []; desenhar(); }; }
    function desenhar() { trocarMantendoFoco(raiz, conteudo()); }
    function conteudo() {
      var e = x.estado();
      if (!e) return [el("p.t-mini", { texto: "A mesa ainda está carregando." })];
      var calc = calcular(s, x);
      if (!calc) return [el("p.hda-aviso", { texto: "A ficha de quem age não está à vista." })];
      var sug = sugestaoDeDificuldade(s, x);
      s.difSugerida = sug && sug.indice != null ? sug.indice : null;
      var r = calc.r, bloco = calc.bloco, a = calc.a;
      var avisos = revalidar(s, x);
      var atr = atributoDe(s);
      var valorAtr = R().atributosEfetivos(bloco)[atr];
      var nomeAcao = s.prepara ? "Preparar uma poção" : s.pocao ? "Usar uma poção" : s.acao === "conjurar" ? "Conjurar" : a ? a.nome : (s.nome.trim() || "Teste improvisado");
      var sub = [T().nomeAtributo(atr) + " " + valorAtr, a && a.tipo ? TIPO_DA_ACAO[a.tipo] : !s.acao ? TIPO_DA_ACAO[s.tipoDaAcao] : "", s.acao === "conjurar" ? (s.pocao ? "" : "quem não quiser o efeito reage") : a && a.reacao ? "reage com " + T().nomeAtributo(a.reacao) : a ? "sem reação" : "", a && a.cooperativa ? "cooperativa" : ""].filter(Boolean).join(" · ");
      var possiveis = possiveisDe(s, bloco);
      var conds = condicionaisDe(s, r);
      var concentrado = (r.efeitosConsiderados || []).filter(function (it) { return it.concentrado; })[0];
      var temPH = M().TIPOS[bloco.tipo].ph;
      var dadosPH = R().temProeza(bloco, "apaixonado") ? 3 : 2;
      var motivo = motivoParaNaoRolar(s, x, avisos);
      /* Zero dados que um ponto de Herói resolve: a oferta sai dos ajustes
         e vem para junto do botão. Se nem ele resolve, o texto diz. */
      var zero = temPH && s.pocao !== ESCOLHER ? reservaVazia(x, r, bloco, s.ator, null, s.ph, dadosPH) : null;
      var dif = dificuldadeAtual(s);
      var mudancas = [];
      if (s.circunstancia) mudancas.push("circunstância " + T().sinal(s.circunstancia));
      if (s.atributo && s.atributo !== (a ? a.atributo : s.atributo)) mudancas.push(T().nomeAtributo(s.atributo));
      if (s.ph) mudancas.push("+" + dadosPH + " dados (1 PH)");
      if (s.outro) mudancas.push("contra " + s.outro);

      return [
        el("header.hda-preparo__cabeca", {}, [
          T().emblema(atr, valorAtr),
          el("div.hda-preparo__titulos", {}, [
            el("h3.hda-preparo__titulo", { tabindex: "-1", texto: nomeAcao }),
            el("p.hda-preparo__sub", {}, [el("span", { texto: sub }), a && a.pagina ? T().fonte(a.pagina) : a && a.homebrew ? T().fonte(0) : null]),
          ]),
          o.aoTrocar ? el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Trocar", dataset: { foco: "preparo:trocar" }, "aria-label": "Trocar a ação", onclick: o.aoTrocar }) : null,
        ]),
        a && (a.sucesso || (a.dificuldades || []).length || (a.magnificos || []).length) ? regraDaAcao(a) : null,

        /* Teste improvisado: o nome e o tipo (o atributo já veio). */
        !s.acao ? el("div.hda-preparo__linha", {}, [
          campoTexto("O que está tentando (opcional)", s.nome, 80, "preparo:nome", function (v) { s.nome = v; }, { dica: "Atravessar a ponte de sorvete" }),
          el("div.hda-escolhas", { role: "group", "aria-label": "Tipo de ação" }, ["fisica", "mental", "social"].map(function (k) {
            return chip(TIPO_DA_ACAO[k], s.tipoDaAcao === k, mudar(function () { s.tipoDaAcao = k; }), { foco: "preparo:tipo:" + k });
          })),
        ]) : null,

        s.acao === "conjurar" ? parteDaMagia(x, s, bloco, mudar, o) : null,
        s.acao === "cozinhar" && R().temProeza(bloco, "mago") ? parteDaPocao(s, mudar) : null,
        s.competicao ? el("p.hda-aviso.hda-aviso--info", { texto: "Competição: dificuldade " + dif + ", dada pelo mestre a esta personagem. Sem alvos: vence quem tiver sucesso com mais magníficos; empatando, mais sucessos normais (p. 65)." }) : null,

        s.pocao === ESCOLHER ? null : quadroDaReserva(r),

        /* Primeiro quem; a dificuldade pode depender disso (as áreas, a
           saúde de quem é curado, o tamanho de quem é empurrado). */
        avisos.concat(s.avisos).length ? el("div.hda-preparo__avisos", { role: "status" }, avisos.concat(s.avisos).map(function (t) { return el("p.hda-aviso", { texto: t }); })) : null,
        parteDoDestino(s, x, destinosDe(s, x), mudar),
        parteDaDificuldade(s, dif, mudar, x, sug),

        conds.length ? el("fieldset.hda-grupo-escolha", {}, [el("legend", { texto: "Vale aqui?" })].concat(conds.map(function (it) {
          var ativo = s.ativos[it.id] != null ? !!s.ativos[it.id] : !!it.efeito.padrao;
          return chip(it.texto, ativo, mudar(function () { s.ativos[it.id] = !ativo; }), { foco: "preparo:cond:" + it.id, classe: "hda-chip--largo",
            filhos: [el("span.hda-chip__marca", { "aria-hidden": "true", texto: ativo ? "✓" : "+" }), el("span", { texto: it.texto + (it.efeito.condicao ? " — se " + it.efeito.condicao : "") })] });
        }))) : null,
        concentrado ? chip("Este teste é a tarefa do estado concentrado (sem −2; repete as falhas uma vez)", !!s.ativos[concentrado.id], mudar(function () { s.ativos[concentrado.id] = !s.ativos[concentrado.id]; }), { foco: "preparo:concentrado", classe: "hda-chip--largo" }) : null,

        /* O que é ocasional, recolhido. */
        ajustes(x, s, bloco, possiveis, temPH && !(zero && zero.resolve), dadosPH, mudar, mudancas),
        zero && zero.resolve ? chip("", s.ph, mudar(function () { s.ph = !s.ph; }), { foco: "preparo:ph", classe: "hda-chip--largo", filhos: filhosDoPH(s.ph, dadosPH, bloco.estado.ph, "") }) : null,
        s.pocao === ESCOLHER ? null : avisoDaFalha(r, a, zero, dadosPH),

        orcamentoTexto(x, s.ator) ? el("p.t-mini.hda-orcamento", { texto: orcamentoTexto(x, s.ator) }) : null,

        el("footer.hda-preparo__acoes", {}, [
          motivo ? el("p.hda-motivo.hda-preparo__falta", { texto: motivo }) : custoTexto(s, bloco, temPH, dadosPH) ? el("p.hda-preparo__custo", { texto: custoTexto(s, bloco, temPH, dadosPH) }) : null,
          el("div.hda-preparo__botoes", {}, [
            el("button.r-botao.r-botao--principal.hda-botao-rolar", { type: "button", dataset: { foco: "preparo:rolar" }, disabled: !!motivo || s.enviando, title: motivo || "",
              onclick: function () { rolar(x, s, Object.assign({ redesenhar: desenhar }, o), false); } }, [el("span", { texto: s.enviando ? "Rolando…" : rotuloDeRolar(r, 0) })]),
            el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Só preparar", dataset: { foco: "preparo:preparar" }, disabled: !!motivo || s.enviando, title: "Deixa o teste pronto na mesa: rolar depois, ou informar os dados rolados à mão",
              onclick: function () { rolar(x, s, Object.assign({ redesenhar: desenhar }, o), true); } }),
            o.aoCancelar ? el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: o.rotuloCancelar || "Cancelar", dataset: { foco: "preparo:cancelar" }, onclick: o.aoCancelar }) : null,
          ]),
        ]),
      ];
    }
    desenhar();
    /* A biblioteca Homebrew (ações) chega depois: redesenha uma vez. */
    var H = global.RAMAHdAHomebrew;
    if (H && !H.pronta()) H.carregarBiblioteca().then(function () { if (raiz.isConnected) desenhar(); });
    return raiz;
  }

  function campoTexto(rotulo, valor, limite, foco, aoMudar, o) {
    o = o || {};
    var id = "hda-" + foco.replace(/[^a-z0-9]+/gi, "-");
    return el("label.hda-campo" + (o.area ? ".hda-campo--area" : ""), { for: id }, [
      el("span.hda-campo__rotulo", { texto: rotulo }),
      el(o.area ? "textarea.hda-campo__entrada" : "input.hda-campo__entrada", { id: id, type: o.area ? null : "text", value: o.area ? null : valor, texto: o.area ? valor : null, rows: o.area ? String(o.linhas || 2) : null,
        maxlength: String(limite), placeholder: o.dica || null, dataset: { foco: foco }, oninput: function (ev) { aoMudar(String(ev.target.value || "").slice(0, limite)); } }),
    ]);
  }

  function regraDaAcao(a) {
    return el("details.hda-regra", {}, [
      el("summary", {}, [el("span", { texto: "O que acontece" })]),
      a.sucesso ? el("p", { texto: a.sucesso }) : null,
      (a.dificuldades || []).length ? el("ul.hda-regra__lista", {}, a.dificuldades.map(function (d) { return el("li", { texto: "Dificuldade " + d.valor + ": " + d.texto }); })) : null,
      (a.magnificos || []).length ? el("ul.hda-regra__lista", {}, a.magnificos.map(function (m) { return el("li", {}, [el("span.hda-estrelas", { texto: estrelas(m.custo) }), el("span", { texto: " " + m.texto })]); })) : null,
    ]);
  }
  function estrelas(n) { n = Math.max(1, U.inteiro(n, 1)); return n <= 2 ? new Array(n + 1).join("★") : "★×" + n; }

  /* Áreas controladas: a mesa tira a dificuldade de atacar e lançar da
     distância até o alvo; quem pode dizer outra é o mestre. */
  function pelasAreas(s, x) {
    var e = x.estado();
    return !!(e && e.config && e.config.areas === "controlado" && (s.acao === "atacar" || s.acao === "lancar") && !s.competicao && s.destino !== "mesa" && participantesAlvo(s, x).length);
  }
  function dificuldadeDasAreas(x, s, mudar) {
    var e = x.estado(), eu = MS().participante(e, s.ator) || {}, manual = x.mestre && s.dificuldadeManual != null;
    return el("fieldset.hda-grupo-escolha.hda-dificuldade", {}, [
      el("legend", { texto: "Dificuldade" }),
      x.mestre ? el("div.hda-escolhas", { role: "radiogroup", "aria-label": "Dificuldade" }, [
        chip("Pelas áreas", !manual, mudar(function () { s.dificuldadeManual = null; }), { foco: "preparo:manual:areas" }),
        chip("Dita pelo mestre", manual, mudar(function () { if (s.dificuldadeManual == null) s.dificuldadeManual = 0; }), { foco: "preparo:manual:mestre" }),
      ]) : null,
      manual ? passo("Dificuldade dita pelo mestre", s.dificuldadeManual, 0, 9, mudar(function (v) { s.dificuldadeManual = v; }), { foco: "preparo:manual" })
        : s.alvos.length ? el("ul.hda-dificuldade__areas", {}, s.alvos.map(function (pid) {
          var p = MS().participante(e, pid) || {}, d = MS().distanciaEntreAreas(e, eu.area, p.area);
          var nome = (p.nome || "?") + ": ";
          return el("li", { texto: !d ? nome + "sem caminho de áreas até o alvo (o mestre pode dizer a dificuldade)."
            : nome + (d.areas ? "a " + d.areas + (d.areas === 1 ? " área" : " áreas") + (d.obstaculos ? " e " + d.obstaculos + (d.obstaculos === 1 ? " obstáculo" : " obstáculos") : "") : "na mesma área") + " — dificuldade " + (d.areas + d.obstaculos) });
        })) : el("p.hda-dica", { texto: "Escolha o alvo: ela sai da distância entre as áreas (p. 70)." }),
    ]);
  }

  function parteDaDificuldade(s, dif, mudar, x, sug) {
    if (s.competicao) return null;
    if (pelasAreas(s, x)) return dificuldadeDasAreas(x, s, mudar);
    /* Na magia e na poção ela vem do nível, dito logo ali em cima. */
    if (s.acao === "conjurar" || s.prepara) return null;
    var lista = dificuldadesDe(s);
    var escolha = s.difEscolha == null ? (lista ? s.difSugerida || 0 : "outra") : s.difEscolha;
    return el("fieldset.hda-grupo-escolha.hda-dificuldade", {}, [
      el("legend", { texto: "Dificuldade" }),
      lista ? el("div.hda-escolhas.hda-escolhas--grade", { role: "radiogroup", "aria-label": "Dificuldade" }, lista.map(function (d, i) {
        return chip("", escolha === i, mudar(function () { s.difEscolha = i; s.dificuldade = d.valor; }), { foco: "preparo:dif:" + i, classe: "hda-chip--dificuldade",
          filhos: [el("strong.hda-chip__numero", { texto: String(d.valor) }), el("span", { texto: d.texto })] });
      }).concat([chip("Outra", escolha === "outra", mudar(function () { s.difEscolha = "outra"; s.dificuldade = dif; }), { foco: "preparo:dif:outra" })])) : null,
      sug && sug.texto ? el("p.hda-dica", { role: "status", texto: sug.texto }) : null,
      escolha === "outra" ? passo(lista ? "Outra dificuldade" : "Dificuldade (o mestre diz)", dif, 0, 9, mudar(function (v) { s.difEscolha = "outra"; s.dificuldade = v; }), { foco: "preparo:dif:valor" }) : null,
    ]);
  }

  /* As poções à mão, com as que outro teste aberto já reservou ditas
     (e travadas) antes da escolha. */
  function chipsDePocao(x, s, bloco, pocoes, escolher, comTipo) {
    return pocoes.map(function (p) {
      var d = MS().pocaoDisponivel(x.estado(), bloco, p.id, s.resolucaoId);
      var nome = p.pocao.nome || p.nome;
      return chip("", s.pocao === p.id, function () { escolher(p.id); }, { foco: "preparo:pocao:" + p.id, motivo: d.ok ? "" : d.motivo, filhos: [
        el("span", {}, [el("span", { texto: nome }), comTipo ? el("span.hda-dica", { texto: " poção" }) : null, d.ok ? null : el("span.hda-chip__motivo", { texto: "reservada em " + ((d.emUso || {}).nome || "outro teste") })]),
      ] });
    });
  }

  function parteDaMagia(x, s, bloco, mudar, o) {
    var esc = (K().ESCOLA_POR_CHAVE || {})[bloco.magia.escola];
    var pocoes = bloco.equipamento.filter(function (i) { return i.pocao && !i.pocao.consumida && i.disponivel; });
    function escolherPocao(id) {
      if (s.pocao === id) return;
      s.avisos = [];
      mudar(function () { s.pocao = id; s.encantamento = ""; s.ativos = {}; })();
      /* Quem abriu o preparo no cartão de uma poção acompanha a troca. */
      if (o && o.aoTrocarPocao) o.aoTrocarPocao(id);
    }
    if (s.pocao) {
      var it = bloco.equipamento.filter(function (i) { return i.id === s.pocao; })[0];
      return el("div.hda-magia-livre", {}, [
        /* Mais de uma na bolsa: a escolha é aqui, sem voltar à outra aba. */
        pocoes.length > 1 || s.pocao === ESCOLHER ? el("fieldset.hda-grupo-escolha", {}, [el("legend", { texto: "Qual poção?" }), el("div.hda-escolhas.hda-escolhas--grade", {}, chipsDePocao(x, s, bloco, pocoes, escolherPocao))]) : null,
        it ? el("div.hda-cartao-magia", {}, [
          el("p.hda-cartao-magia__nome", { texto: it.pocao.nome || it.nome }),
          el("p.hda-cartao-magia__meta", { texto: "Nível " + it.pocao.nivel + " · rola a Teimosia registrada nela (" + it.pocao.teimosia + ") · dificuldade " + it.pocao.nivel + " · custo previsto " + (it.pocao.nivel ? T().emNiveis(it.pocao.nivel) + " de saúde" : "nenhum") + (it.pocao.preparador ? " · feita por " + it.pocao.preparador : "") }),
          it.pocao.efeito ? el("p.hda-cartao-magia__efeito", { texto: it.pocao.efeito }) : null,
        ]) : null,
      ]);
    }
    if (s.encantamento) {
      return el("div.hda-magia-livre", {}, [
        el("div.hda-cartao-magia", {}, [
          el("p.hda-cartao-magia__nome", { texto: s.magia.nome }),
          el("p.hda-cartao-magia__meta", { texto: "Nível " + s.magia.nivel + (esc ? " · " + esc.nome : "") + " · dificuldade " + s.magia.nivel + " · custo previsto " + (s.magia.nivel ? T().emNiveis(s.magia.nivel) + " de saúde" : "nenhum") }),
          s.magia.efeito ? el("p.hda-cartao-magia__efeito", { texto: s.magia.efeito }) : null,
        ]),
        s.daLista ? T().botao("Escolher outro encantamento", mudar(function () { s.encantamento = ""; s.daLista = false; s.magia = { nome: "", nivel: 1, efeito: "" }; }), { classe: "r-botao--fantasma", dataset: { foco: "preparo:enc:outro" } }) : null,
      ]);
    }
    /* Os guardados primeiro (já têm tudo); depois o improviso (p. 88–89). */
    var guardados = bloco.magia.encantamentos;
    return el("div.hda-magia-livre", {}, [
      guardados.length || pocoes.length ? el("fieldset.hda-grupo-escolha", {}, [el("legend", { texto: "Guardados" }), el("div.hda-escolhas.hda-escolhas--grade", {},
        guardados.map(function (m) { return chip("", false, mudar(function () { s.encantamento = m.id; s.daLista = true; s.magia = { nome: m.nome, nivel: m.nivel, efeito: m.efeito || "" }; }), { foco: "preparo:enc:" + m.id, dica: m.efeito || "Usar o encantamento guardado", rotulo: m.nome + ", nível " + m.nivel, filhos: [el("strong.hda-chip__numero", { texto: String(m.nivel) }), el("span", { texto: m.nome })] }); })
          .concat(chipsDePocao(x, s, bloco, pocoes, escolherPocao, true)))]) : null,
      seletorDeNivel(s.magia.nivel, mudar(function (n) { s.magia.nivel = n; }), { foco: "preparo:magia:nivel", rotulo: guardados.length || pocoes.length ? "Ou improvise: que nível?" : "Que nível?" }),
      campoTexto("Nome (opcional)", s.magia.nome, 120, "preparo:magia:nome", function (v) { s.magia.nome = v; }, { dica: "Redemoinho de cócegas" }),
      campoTexto("O que o encantamento faz (opcional)", s.magia.efeito, 600, "preparo:magia:efeito", function (v) { s.magia.efeito = v; }, { area: true }),
      esc ? el("p.hda-dica", { texto: esc.nome + ": " + esc.resumo }) : null,
    ]);
  }

  /* O nível da magia (0 a 3): a régua curta e, embaixo, só o nível
     escolhido — o que alcança, a dificuldade e o custo. A comparação com
     os textos inteiros do livro abre à parte. */
  var NOME_DO_NIVEL = ["Truque", "Comum", "Forte", "Máximo"];
  function seletorDeNivel(valor, aoMudar, o) {
    o = o || {};
    var n = Math.max(0, Math.min(3, U.inteiro(valor, 0)));
    var lista = K().NIVEIS_DE_ENCANTAMENTO || [];
    var atual = lista.filter(function (z) { return z.nivel === n; })[0] || { resumo: "" };
    return el("fieldset.hda-grupo-escolha.hda-nivel", {}, [
      el("legend", { texto: o.rotulo || "Que nível?" }),
      el("div.hda-nivel__regua", {}, lista.map(function (z) {
        return el("button.hda-nivel__opcao", { type: "button", "aria-pressed": String(z.nivel === n), "aria-label": "Nível " + z.nivel + ", " + NOME_DO_NIVEL[z.nivel].toLowerCase(), dataset: { foco: (o.foco || "nivel") + ":" + z.nivel }, onclick: function () { aoMudar(z.nivel); } }, [
          el("strong", { texto: String(z.nivel) }), el("span", { texto: NOME_DO_NIVEL[z.nivel] }),
        ]);
      })),
      el("div.hda-nivel__explica", { role: "status", "aria-live": "polite" }, [
        el("p", { texto: atual.resumo }),
        el("dl.hda-nivel__numeros", {}, [
          el("div", {}, [el("dt", { texto: "Dificuldade" }), el("dd", { texto: String(o.pocao ? n + 1 : n) })]),
          el("div", {}, [el("dt", { texto: o.pocao ? "Custo ao preparar" : "Custo previsto" }), el("dd", { texto: n ? T().emNiveis(n) + " de saúde" : "nenhum" })]),
        ]),
      ]),
      el("details.hda-regra", {}, [
        el("summary", {}, [el("span", { texto: "Comparar os quatro níveis" })]),
        el("dl.hda-niveis-tabela", {}, lista.map(function (z) { return el("div", {}, [el("dt", { texto: String(z.nivel) }), el("dd", { texto: z.resumo + " (p. " + z.pagina + ")" })]); })),
        el("p", {}, [el("strong", { texto: "Modificadores (níveis 2 e 3)" })]),
        el("ul.hda-regra__lista", {}, (K().MODIFICADORES_DE_ENCANTAMENTO || []).map(function (m) { return el("li", { texto: m.nome + ": " + m.resumo }); })),
      ]),
    ]);
  }

  function parteDaPocao(s, mudar) {
    return el("div.hda-magia-livre", {}, [
      s.soPocao ? null : chip("", s.prepara, mudar(function () { s.prepara = !s.prepara; s.atributo = ""; }), { foco: "preparo:prepara", classe: "hda-chip--largo", filhos: [el("span.hda-chip__marca", { "aria-hidden": "true", texto: s.prepara ? "✓" : "+" }), el("span", { texto: "Preparar uma poção da escola (rola Teimosia, p. 90)" })] }),
      s.prepara ? seletorDeNivel(s.pocaoNova.nivel, mudar(function (n) { s.pocaoNova.nivel = n; }), { foco: "preparo:pocao:nivel", pocao: true, rotulo: "Que nível de poção?" }) : null,
      s.prepara ? campoTexto("Nome da poção (opcional)", s.pocaoNova.nome, 120, "preparo:pocao:nome", function (v) { s.pocaoNova.nome = v; }, { dica: "Brisa engarrafada" }) : null,
      s.prepara ? campoTexto("O que ela faz (opcional)", s.pocaoNova.efeito, 400, "preparo:pocao:efeito", function (v) { s.pocaoNova.efeito = v; }, { area: true }) : null,
    ]);
  }

  function ajustes(x, s, bloco, possiveis, temPH, dadosPH, mudar, mudancas) {
    var vao = temPH && !s.ph ? motivoDoPH(x, bloco, s.ator, null, (calcular(s, x) || {}).r, dadosPH) : "";
    var temOutro = (bloco.estado.estados || []).some(function (z) { return (M().defEstado(z.chave).efeitos || []).some(function (f) { return f.relacao === "parametro"; }); });
    var d = el("details.hda-ajustes" + (mudancas.length ? ".hda-ajustes--ativos" : ""), { open: s.ajustes || null, ontoggle: function (ev) { s.ajustes = ev.target.open; } }, [
      el("summary", {}, [el("span", { texto: "Ajustes do teste" }), mudancas.length ? el("span.hda-ajustes__conta", { "aria-label": mudancas.length + (mudancas.length === 1 ? " em uso" : " em uso"), texto: String(mudancas.length) }) : null]),
      mudancas.length ? el("p.hda-ajustes__resumo", { texto: mudancas.join(" · ") }) : null,
      el("div.hda-ajustes__corpo", {}, [
        passo("Circunstância (dados)", s.circunstancia, -3, 3, mudar(function (v) { s.circunstancia = v; }), { foco: "preparo:circ", mostrar: T().sinal }),
        possiveis.length > 1 ? el("fieldset.hda-grupo-escolha", {}, [el("legend", { texto: "Atributo" })].concat([el("div.hda-escolhas", { role: "radiogroup", "aria-label": "Atributo" }, possiveis.map(function (p) {
          return chip(T().nomeAtributo(p.atributo) + (p.origem === "proeza" ? " — " + p.texto + (p.condicao ? " (se " + p.condicao + ")" : "") : ""), atributoDe(s) === p.atributo,
            mudar(function () { s.atributo = p.atributo; }), { foco: "preparo:atr:" + p.atributo + ":" + (p.proeza || "") });
        }))])) : null,
        temPH ? chip("", s.ph, mudar(function () { s.ph = !s.ph; }), { foco: "preparo:ph", classe: "hda-chip--largo", motivo: vao,
          filhos: filhosDoPH(s.ph, dadosPH, bloco.estado.ph, vao) }) : null,
        temOutro ? campoTexto("Contra quem (estados com personagem: crédulo, enamorado…)", s.outro, 80, "preparo:outro", function (v) { s.outro = v; }) : null,
      ]),
    ]);
    return d;
  }

  function custoTexto(s, bloco, temPH, dadosPH) {
    var partes = [];
    if (s.ph) partes.push("Custa 1 ponto de Herói ao rolar (+" + dadosPH + " dados).");
    if (s.acao === "conjurar" && !s.pocao) partes.push(U.inteiro(s.magia.nivel, 0) ? "Ao aplicar: " + T().emNiveis(s.magia.nivel) + " de saúde (cada magnífico reduz 1" + (temPH ? "; 1 ponto de Herói paga tudo" : "") + ")." : "Nível 0: sem custo.");
    if (s.prepara) partes.push("Ao aplicar: " + T().emNiveis(s.pocaoNova.nivel) + " de saúde pela preparação.");
    if (s.pocao) {
      /* Quem bebe também paga o encantamento (p. 90). */
      var it = bloco.equipamento.filter(function (i) { return i.id === s.pocao; })[0], np = it && it.pocao ? it.pocao.nivel : 0;
      partes.push("Ao aplicar, a poção é gasta" + (np ? " e, se der certo, custa " + T().emNiveis(np) + " de saúde a quem usa (cada magnífico reduz 1)" : "") + ". Até lá ela fica reservada para este teste.");
    }
    return partes.join(" ");
  }
  /* O botão de rolar não promete dados que não existem. */
  var SEM_DADOS = "Nenhum dado na reserva";
  function dadosNaReserva(r, extra) {
    if (!r) return extra || 0;
    var soma = (r.partes || []).length ? r.partes.reduce(function (t, p) { return t + U.inteiro(p.valor, 0); }, 0) : U.inteiro(r.dados, 0);
    return Math.max(0, soma + (extra || 0));
  }
  /* O ponto de Herói que não mudaria nada diz por quê antes de ser gasto. */
  function phEmVao(r, extra) {
    if (!r) return "";
    if (r.falhaAutomatica && r.falhaAutomatica !== SEM_DADOS) return "A falha já é certa: o ponto não mudaria nada.";
    return dadosNaReserva(r, extra) ? "" : "Nem com +" + extra + " sobra algum dado nesta reserva.";
  }
  /* Por que não dá para gastar o ponto nos dados: não há, já foi usado
     neste turno, ou não mudaria nada. "" quando dá. */
  function motivoDoPH(x, bloco, pid, r, reserva, extra) {
    var e = x.estado();
    return !bloco ? "" : bloco.estado.ph < 1 ? "Sem pontos de Herói." : (e && MS().motivoDoPonto(e, bloco, pid, r, "dados")) || phEmVao(reserva, extra);
  }
  /* A reserva zerada: nula se há dados sem o ponto; resolve: um ponto de
     Herói que a pessoa pode gastar traria algum. */
  function reservaVazia(x, reserva, bloco, pid, r, ligado, extra) {
    if (!reserva || (reserva.falhaAutomatica && reserva.falhaAutomatica !== SEM_DADOS) || reserva.automaticos || reserva.bloqueio) return null;
    if (dadosNaReserva(reserva, ligado ? -extra : 0)) return null;
    return { resolve: !!ligado || !motivoDoPH(x, bloco, pid, r, reserva, extra), dados: dadosNaReserva(reserva, ligado ? 0 : extra) };
  }
  function emDados(n) { return n + (n === 1 ? " dado" : " dados"); }
  /* A falha que já se sabe antes de rolar, dita antes do clique. */
  function avisoDaFalha(reserva, acao, zero, extra) {
    if (!reserva || dadosNaReserva(reserva) || !reserva.falhaAutomatica) return null;
    var t = reserva.falhaAutomatica === SEM_DADOS ? "Sem nenhum dado na reserva, a ação falha." : "Esta ação falha sem rolar (" + reserva.falhaAutomatica + ").";
    if (zero && zero.resolve) t += " Um ponto de Herói traz " + emDados(zero.dados) + ".";
    else if (zero) t += " Nem +" + extra + " dados de um ponto de Herói mudam isso.";
    return el("p.hda-aviso", { role: "status", texto: t + (acao && acao.falha ? " A consequência da falha você confere em seguida." : "") });
  }
  function filhosDoPH(ativo, dados, tem, motivo) {
    return [el("span.hda-chip__marca", { "aria-hidden": "true", texto: ativo ? "✓" : "+" }), el("span", {}, [el("span", { texto: "+" + dados + " dados por 1 ponto de Herói (tem " + tem + ")" }), motivo ? el("span.hda-chip__motivo", { texto: motivo }) : null])];
  }
  function rotuloDeRolar(r, extra) {
    var n = dadosNaReserva(r, extra);
    if (r && r.falhaAutomatica && r.falhaAutomatica !== SEM_DADOS) return "Seguir com a falha";
    return n ? "Rolar " + n + (n === 1 ? " dado" : " dados") : r && r.automaticos ? "Seguir com o automático" : "Seguir com a falha";
  }

  /* O mesmo preparo numa janela compacta. */
  function abrirTeste(x, opcoes) {
    var e = x.estado();
    if (!e) { UI().avisoAtencao("A mesa ainda está carregando."); return null; }
    if (!x.bloco(opcoes && opcoes.ator)) { UI().avisoAtencao("Sem a ficha desse participante."); return null; }
    var s = novoPreparo(x, opcoes);
    var m = null;
    var corpo = el("div.hda-janela-teste__corpo");
    function pintar() {
      U.trocar(corpo, [
        !s.acao && !s.competicao && !(opcoes || {}).improvisado ? escolhaDeAcao(x, s, function (chave) { escolherAcao(s, x, chave); pintar(); }) : null,
        montarTeste(x, s, { aoCancelar: function () { m.fechar(); }, aoPreparar: function () { m.fechar(); }, aoTrocar: s.acao ? function () { escolherAcao(s, x, ""); pintar(); } : null }),
      ]);
    }
    m = UI().modal({ titulo: "Testar — " + ((MS().participante(e, s.ator) || {}).nome || ""), classe: "hda-janela-teste " + T().classeTema(), conteudo: [corpo] });
    pintar();
    return m;
  }
  /* Busca de ação (para a janela; a ficha tem a dela, por atributo). */
  function escolhaDeAcao(x, s, aoEscolher) {
    var caixa = el("div.hda-busca");
    var termo = "";
    var lista = el("ul.hda-busca__lista");
    function filtrar() {
      var q = M().chaveDe(termo);
      var todas = [{ chave: "conjurar", nome: "Conjurar", atributo: "teimosia" }].concat(acoesOrdenadas(), acoesHomebrew());
      var achadas = todas.filter(function (a) { return !q || M().chaveDe(a.nome).indexOf(q) >= 0 || M().chaveDe(T().nomeAtributo(a.atributo)).indexOf(q) >= 0; }).slice(0, q ? 30 : 12);
      U.trocar(lista, achadas.map(function (a) {
        return el("li", {}, [el("button.hda-busca__item", { type: "button", onclick: function () { aoEscolher(a.chave); } }, [el("strong", { texto: a.nome }), el("span", { texto: T().nomeAtributo(a.atributo) + (a.homebrew ? " · Homebrew" : "") })])]);
      }));
    }
    U.trocar(caixa, [
      el("label.hda-campo", {}, [el("span.hda-campo__rotulo", { texto: "Ação" }), el("input.hda-campo__entrada", { type: "search", placeholder: "Buscar ação ou atributo", oninput: function (ev) { termo = ev.target.value; filtrar(); } })]),
      lista,
    ]);
    filtrar();
    return caixa;
  }

  /* =================================================================
     A RESOLUÇÃO
     ================================================================= */
  /* Economia de ações (p. 72): o que ainda cabe no turno de quem age. */
  function orcamentoTexto(x, pid) {
    var e = x.estado();
    if (!e || !MS().economiaAtiva(e)) return "";
    var nome = (MS().participante(e, pid) || {}).nome || "?";
    if (e.tempo.vez !== pid) return "Economia de ações ligada: não é a vez de " + nome + " — ações e movimentos acontecem no próprio turno (reações não).";
    var o;
    try { o = MS().orcamentoDoTurno(e, x.contexto ? x.contexto() : {}, pid); } catch (erro) { return ""; }
    return "Turno de " + nome + ": " + o.livres + " de " + o.espacos + (o.espacos === 1 ? " espaço livre · " : " espaços livres · ") + (o.acoesLivres ? o.acoesLivres + " ação ainda cabe" : "nenhuma ação cabe mais") + (o.movimentosPorArea > 1 ? " · cada área custa 2 movimentos" : "") + ".";
  }

  function duracaoDe(v) {
    var p = String(v || "cena").split(":");
    return p[0] === "turnos" ? { tipo: "turnos", restante: U.inteiro(p[1], 1) } : { tipo: p[0] };
  }
  /* Tudo o que a pessoa decidiu, numa operação só: os magníficos vão
     junto do aplicar, e a mesa aceita tudo ou não muda nada. */
  function opDeAplicar(r, d, grupos, extra) {
    return Object.assign({ tipo: "aplicarResolucao", resolucao: r.id, v: r.v, pagarComPH: d.pagarComPH, tarefa: d.tarefa, aplicarFalha: d.aplicarFalha, veneno: d.veneno, nomeDoItem: d.nomeDoItem,
      proezaDoItem: d.proezaDoItem || "", proezaTemporaria: d.proezaTemporaria, removerEstado: d.removerEstado, removerChave: d.removerChave || "", porAlvo: d.porAlvo || {}, opcionais: d.opcionais || {}, estadoDaFalha: d.estadoDaFalha || "",
      birrento: !!d.birrento, duracaoBirrento: duracaoDe(d.duracaoBirrento), insistente: !!d.insistente, precisoComPH: !!d.precisoComPH,
      magnificos: pedidosDe(grupos || []) }, extra || {});
  }
  /* A prévia é a própria aplicação, pelo mesmo motor, sem gravar nada: as
     frases daqui são as que ficam no resultado e no histórico. */
  function previaDe(r, x, d, grupos) {
    var e = x.estado();
    if (!e || !x.contexto) return null;
    var pv;
    try { pv = MS().previaDaAplicacao(e, x.contexto(), opDeAplicar(r, d, grupos)); } catch (erro) { return null; }
    if (!pv) return null;
    var rv = pv.revalidacao || {};
    if (!pv.ok) return { ok: false, motivo: pv.motivo || "", precisaEscolha: !!pv.precisaEscolha, faltaEscolher: pv.faltaEscolher || null, mudou: rv.situacao || [], notas: rv.notas || [], assinaturas: null };
    var alguem = pv.pessoas.some(function (p) { return p.semFicha || p.linhas.some(function (l) { return !l.nada; }); });
    return { ok: true, pessoas: pv.pessoas, manuais: pv.manuais, mudou: rv.situacao || [], notas: rv.notas || [], ocultos: !!pv.ocultos, falhouPorCusto: pv.falhouPorCusto, assinaturas: pv.assinaturas,
      nadaMuda: !alguem && !pv.ocultos && !Object.keys(pv.efeitos || {}).some(function (k) { return pv.efeitos[k].length; }) };
  }
  /* Quem recebe o quê: um bloco por pessoa e, à parte, o que a mesa
     resolve por conta própria. linhas: [{ texto, nada }]. */
  function etiqueta(t) { return t ? el("span.hda-recebe__etiqueta", { texto: t }) : null; }
  function quemRecebe(pessoas, mesa) {
    if (!pessoas.length && !mesa.length) return null;
    return el("ul.hda-recebe", {}, pessoas.map(function (p) {
      return el("li.hda-recebe__pessoa", {}, [el("strong.hda-recebe__quem", {}, [el("span", { texto: p.nome }), etiqueta(p.etiqueta)]), el("ul", {}, p.linhas.map(function (l) { return el("li" + (l.nada ? ".hda-recebe__nada" : ""), {}, [etiqueta(l.etiqueta), el("span", { texto: l.texto })]); }))]);
    }).concat(mesa.length ? [el("li.hda-recebe__pessoa.hda-recebe__pessoa--mesa", {}, [el("strong.hda-recebe__quem", { texto: "Para resolver na mesa" }), el("ul", {}, mesa.map(function (t) { return el("li", { texto: t }); }))])] : []));
  }
  /* O que quem age paga, separado do que o teste faz. */
  var CUSTOS = ["custo", "ph", "compraXP", "consumir"];
  /* A ficha de outra pessoa não está aqui, mas a mesa mostra a saúde dela:
     dá para dizer o antes e o depois. É estimativa, e assim é chamada. */
  function estimada(p, x) {
    var sa = (resumoVisivel(x, p.pid) || {}).saude;
    if (!sa) return Object.assign({}, p, { etiqueta: "estimativa" });
    var dano = sa.dano, livre = function () { return Math.max(0, sa.capacidade - dano); };
    return Object.assign({}, p, { etiqueta: "estimativa", linhas: p.linhas.map(function (l) {
      if (!l.niveis || (l.tipo !== "cura" && l.tipo !== "dano")) return l;
      var de = livre();
      if (l.tipo === "cura" && !dano) return { texto: "está com a saúde completa (" + de + " de " + sa.capacidade + "): não há nada a recuperar", nada: true };
      var n = l.tipo === "cura" ? Math.min(l.niveis, dano) : l.niveis;
      dano += l.tipo === "cura" ? -n : n;
      return { texto: (l.tipo === "cura" ? "recupera " + T().emNiveis(n) + " de saúde" : "sofre até " + T().emNiveis(n) + " de dano") + " (saúde " + de + " → " + livre() + " de " + sa.capacidade + ")" };
    }) });
  }
  function condicaoDaEstimativa(pessoas, x) {
    var tem = function (t) { return pessoas.some(function (p) { return p.linhas.some(function (l) { return l.tipo === t; }); }); };
    var cegas = pessoas.filter(function (p) { return !(resumoVisivel(x, p.pid) || {}).saude; }), muda = [];
    if (tem("dano")) muda.push("a proteção de quem recebe pode reduzir o dano");
    if (tem("estado")) muda.push("uma proeza ou outro estado de quem recebe pode impedir o estado");
    if ((tem("cura") || tem("dano")) && cegas.length) muda.push("a saúde de " + cegas.map(function (p) { return p.nome; }).join(" e ") + " não está à vista");
    return "Estimativa" + (muda.length ? ": " + muda.join("; ") : " com o que a mesa mostra agora") + ". A conta exata sai ao aplicar.";
  }
  function quadroDaPrevia(pv, r, x) {
    if (!pv) return null;
    if (!pv.ok) return pv.motivo && !pv.faltaEscolher ? el("p.hda-aviso", { role: "status", texto: pv.motivo }) : null;
    var lista = quemRecebe(pv.pessoas.map(function (p) { return p.semFicha ? estimada(p, x) : p.pid === r.ator ? Object.assign({}, p, { linhas: p.linhas.map(function (l) { return CUSTOS.indexOf(l.tipo) >= 0 && !l.nada ? Object.assign({}, l, { etiqueta: "custo" }) : l; }) }) : p; }), pv.manuais);
    var deFora = pv.pessoas.filter(function (p) { return p.semFicha; });
    return el("div.hda-previa", { role: "status", "aria-live": "polite" }, [
      el("h4.hda-previa__titulo", { texto: pv.nadaMuda ? "Ao concluir" : "Ao aplicar" }),
      lista || (pv.ocultos ? null : el("p", { texto: pv.falhouPorCusto ? "O encantamento falha sem custo: nada muda." : venceu(r) ? "Deu certo, e isso não mexe em ficha nenhuma: contem o que acontece." : "Não deu certo, e a falha não tira nada de ninguém." })),
      pv.ocultos ? el("p.hda-dica", { texto: "Parte deste teste não está à sua vista: o resto sai ao aplicar." })
        : deFora.length ? el("p.hda-dica", { texto: condicaoDaEstimativa(deFora, x) }) : null,
      pv.mudou.length ? el("p.hda-aviso", { texto: "Desde o teste: " + pv.mudou.join("; ") + ". Vale só o que está escrito aqui." }) : null,
      pv.notas.length ? el("p.hda-dica", { texto: "Para saber: " + pv.notas.join("; ") + "." }) : null,
    ]);
  }
  /* O que foi mesmo aplicado, guardado na mesa (igual para todos, com o
     que cada um pode ver). */
  function quadroDoAplicado(r, e) {
    var ap = r.aplicado;
    if (!ap) return null;
    var pessoas = (ap.pessoas || []).map(function (p) { return { nome: (MS().participante(e, p.pid) || {}).nome || "?", linhas: p.linhas.map(function (l) { return { texto: l.t }; }) }; }).filter(function (p) { return p.linhas.length; });
    return quemRecebe(pessoas, ap.mesa || []);
  }
  function venceu(r) { var g = MS().resultadoDoTeste(r); return !r.falhaAutomatica && !!(g && g.sucesso); }

  /* Contra-ataque (p. 35) e Investida (p. 36): testes de graça que nascem
     deste; cada um vale uma vez por teste de origem. */
  function gratuitasDe(r, x) {
    var e = x.estado();
    if (!e || ["resolvida", "aplicada"].indexOf(r.estado) < 0) return [];
    var autor = MS().participante(e, r.ator);
    var bA = x.bloco(r.ator);
    var saida = [];
    r.alvos.forEach(function (a) {
      var p = MS().participante(e, a.pid);
      if (!p || !p.ativo) return;
      if (a.contraAtaque && !a.contraAtaque.usado && x.pode(a.pid) && autor && autor.ativo) {
        saida.push({ rotulo: p.nome + " contra-ataca " + autor.nome + " (" + a.contraAtaque.dados + (a.contraAtaque.dados === 1 ? " dado)" : " dados)"), dica: "A defesa superou o ataque corpo a corpo com magníficos (p. 35)",
          op: { tipo: "acaoGratuita", fonte: "contra-ataque", resolucao: r.id, alvo: a.pid } });
        if (x.mestre) saida.push({ rotulo: "… com a Confusão inteira", dica: "Variante poderosa do contra-ataque: o mestre confirma",
          op: { tipo: "acaoGratuita", fonte: "contra-ataque", resolucao: r.id, alvo: a.pid, variantePoderosa: true } });
      }
      if (r.acao === "atacar" && a.resultado && a.resultado.sucesso && !(a.distancia && a.distancia.areas > 0) && !a.investida && x.pode(r.ator) && bA && R().temProeza(bA, "investida")) {
        /* Com pontos de Herói, paga 1; personagens do mestre não têm (p.
           212): para elas, só a variante que o mestre confirma. */
        if (M().TIPOS[bA.tipo] && M().TIPOS[bA.tipo].ph) saida.push({ rotulo: "Investida em " + p.nome + " (1 ponto de Herói)", dica: "Empurrar de graça depois do ataque corpo a corpo (p. 36)",
          motivo: bA.estado.ph < 1 ? "Sem pontos de Herói." : "", op: { tipo: "acaoGratuita", fonte: "investida", resolucao: r.id, alvo: a.pid } });
        if (x.mestre) saida.push({ rotulo: "Investida em " + p.nome + " sem ponto de Herói (o mestre confirma)", dica: "Variante que o mestre concede (p. 36)",
          op: { tipo: "acaoGratuita", fonte: "investida", resolucao: r.id, alvo: a.pid, variantePoderosa: true } });
      }
    });
    return saida;
  }
  function parteGratuitas(r, x) {
    var g = gratuitasDe(r, x);
    if (!g.length) return null;
    return el("div.hda-gratuitas", {}, [el("span.hda-gratuitas__rotulo", { texto: "De graça" })].concat(g.map(function (z) {
      return T().botao(z.rotulo, function () {
        var id = idNovo("res");
        Promise.resolve(x.operar(Object.assign({ resolucaoId: id }, z.op))).then(function (res) { if (res && res.ok && x.aoNascer) x.aoNascer(id); });
      }, { dica: z.dica, motivo: z.motivo || "", mini: false, classe: r.estado === "resolvida" && x.pode(r.ator) ? "" : "r-botao--principal" });
    })));
  }

  /* ---------------------------------------------------------------
     COMPETIÇÕES (p. 65)
     --------------------------------------------------------------- */
  /* "1 normal e 2 magníficos" */
  /* "2 normais e 1 magnífico"; o que é zero não aparece. */
  function contar(z) {
    var p = [];
    if (z.normais) p.push(z.normais + (z.normais === 1 ? " normal" : " normais"));
    if (z.magnificos) p.push(z.magnificos + (z.magnificos === 1 ? " magnífico" : " magníficos"));
    return p.join(" e ") || "nenhum sucesso";
  }
  function textoDaVaga(v) {
    var z = v.resultado;
    if (!z) return v.resolucao ? "testando…" : "ainda não testou";
    if (z.naoTestou) return "não testou (conta como falha)";
    if (!z.sucesso) return "falhou";
    return "sucesso: " + contar(z) + (z.externo ? " (rolado à mão)" : "");
  }
  /* o.testar(pid, competicaoId): quem tem um painel de ação monta o
     teste nele; sem isso, a janela compacta. */
  function competicoes(x, filtro, o) {
    var e = x.estado();
    if (!e) return [];
    var lst = (e.competicoes || []).filter(function (c) { return !filtro || filtro(c); });
    var abertas = lst.filter(function (c) { return c.estado === "aberta"; });
    var fim = lst.filter(function (c) { return c.estado !== "aberta"; }).slice(-2).reverse();
    return abertas.concat(fim).map(function (c) { return cartaoDaCompeticao(c, x, o || {}); });
  }
  function cartaoDaCompeticao(c, x, o) {
    var e = x.estado();
    var nome = function (pid) { return pid === "oculto" ? "alguém oculto" : (MS().participante(e, pid) || {}).nome || "?"; };
    var aberta = c.estado === "aberta";
    var acao = c.acao ? MS().acaoDe(c.acao) : null;
    var vagas = c.participantes.map(function (v) {
      var rv = v.resolucao ? MS().resolucao(e, v.resolucao) : null;
      var ativa = !!(rv && !MS().encerrada(rv));
      var botoes = [];
      if (aberta && !v.resultado && !ativa) {
        if (x.pode(v.pid) && x.bloco(v.pid)) botoes.push(T().botao("Testar", function () { if (o.testar) o.testar(v.pid, c.id); else abrirTeste(x, { ator: v.pid, competicao: c.id }); }, { classe: "r-botao--principal" }));
        if (x.mestre) {
          botoes.push(T().botao("Dificuldade", function () {
            UI().pedirTexto({ titulo: "Dificuldade de " + nome(v.pid), rotulo: "De 0 a 9", valor: String(v.dificuldade) }).then(function (t) {
              if (t == null) return;
              x.operar({ tipo: "ajustarCompeticao", competicao: c.id, participante: v.pid, dificuldade: Math.max(0, Math.min(9, U.inteiro(t, v.dificuldade))) });
            });
          }));
          botoes.push(T().botao("Rolado à mão", function () { registrarAMao(c, v, x, nome(v.pid)); }, { dica: "O mestre rolou por trás do escudo: informe os sucessos" }));
        }
      }
      var venceu = c.resultado && c.resultado.vencedor === v.pid;
      return el("li.hda-competicao__vaga" + (venceu ? ".hda-competicao__vaga--venceu" : ""), {}, [
        el("span.hda-competicao__quem", {}, [
          el("strong", { texto: nome(v.pid) }), venceu ? el("span.hda-competicao__venceu", { texto: " venceu" }) : null,
          el("span.t-mini", { texto: " · dificuldade " + v.dificuldade + " · " + textoDaVaga(v) }),
        ]),
        botoes.length ? el("span.faixa", {}, botoes) : null,
      ]);
    });
    var res = c.resultado ? (c.resultado.vencedor ? "Venceu: " + nome(c.resultado.vencedor) + "." : (c.resultado.empatados || []).length ? "Empate entre " + c.resultado.empatados.map(nome).join(" e ") + "." : "Ninguém conseguiu.") : "";
    return el("article.hda-competicao.hda-competicao--" + c.estado, { dataset: { competicao: c.id } }, [
      el("header.hda-resolucao__topo", {}, [
        el("strong.hda-resolucao__nome", { texto: c.nome || "Competição" }),
        el("span.hda-resolucao__meta", { texto: (acao ? acao.nome + " · " : "") + (c.oculta ? "oculta · " : "") + "vence quem tiver sucesso com mais magníficos; empate: mais normais" }),
        el("span.hda-selo-estado.hda-selo-estado--" + (aberta ? "reacoes" : "aplicada"), { texto: aberta ? "aberta" : c.estado === "cancelada" ? "cancelada" : "encerrada" }),
      ]),
      el("ul.hda-competicao__vagas", {}, vagas),
      res ? el("p.hda-resultado.hda-resultado--ok", { texto: res }) : null,
      aberta && x.mestre ? el("div.faixa", {}, [
        T().botao("Encerrar agora", function () { UI().confirmar({ titulo: "Encerrar a competição?", texto: "Quem ainda não testou conta como falha." }).then(function (ok) { if (ok) x.operar({ tipo: "encerrarCompeticao", competicao: c.id }); }); }),
        T().botao("Cancelar a competição", function () { x.operar({ tipo: "cancelarCompeticao", competicao: c.id }); }, { classe: "r-botao--fantasma" }),
      ]) : null,
    ]);
  }
  function registrarAMao(c, v, x, nome) {
    var s = { normais: 0, magnificos: 0 };
    UI().modal({ titulo: "Resultado de " + nome + " (rolado à mão)", classe: T().classeTema(), conteudo: [
      el("p.t-mini", { texto: "Os sucessos da rolagem, antes da dificuldade (" + v.dificuldade + "): a mesa desconta o que ela come." }),
      UI().campo({ rotulo: "Sucessos normais", tipo: "numero", valor: "0", limite: 2, aoMudar: function (t) { s.normais = Math.max(0, U.inteiro(t, 0)); } }),
      UI().campo({ rotulo: "Magníficos", tipo: "numero", valor: "0", limite: 2, aoMudar: function (t) { s.magnificos = Math.max(0, U.inteiro(t, 0)); } }),
    ], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Registrar", classe: "r-botao--principal", aoClicar: function (f) {
      return x.operar({ tipo: "registrarNaCompeticao", competicao: c.id, participante: v.pid, normais: s.normais, magnificos: s.magnificos }).then(function (z) { if (z && z.ok) f(); });
    } }] });
  }
  function novaCompeticao(x) {
    var e = x.estado();
    if (!e) return;
    var ativos = e.participantes.filter(function (p) { return p.ativo; });
    var s = { id: idNovo("comp"), nome: "", acao: "", dificuldade: 1, marcados: {}, oculta: false };
    UI().modal({ titulo: "Nova competição (p. 65)", classe: T().classeTema(), conteudo: [
      el("p.t-mini", { texto: "Cada personagem faz o próprio teste contra a dificuldade que você der a ela (ajustável na competição, antes de ela rolar)." }),
      UI().campo({ rotulo: "Nome (corrida, duelo de piadas…)", valor: "", limite: 120, aoDigitar: true, aoMudar: function (v) { s.nome = v; } }),
      UI().campo({ rotulo: "Ação que todos testam", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "Livre: cada um escolhe a sua" }].concat(acoesOrdenadas().map(function (z) { return { valor: z.chave, rotulo: z.nome + " — " + T().nomeAtributo(z.atributo) }; })), aoMudar: function (v) { s.acao = v; } }),
      UI().campo({ rotulo: "Dificuldade de cada um", tipo: "numero", valor: "1", limite: 1, aoMudar: function (v) { s.dificuldade = Math.max(0, Math.min(9, U.inteiro(v, 0))); } }),
      el("fieldset.hda-alvos", {}, [el("legend", { texto: "Quem compete (duas ou mais)" })].concat(ativos.map(function (p) {
        return el("label.hda-alvo", {}, [el("input", { type: "checkbox", onchange: function (ev) { s.marcados[p.id] = ev.target.checked; } }), el("span", { texto: p.nome })]);
      }))),
      x.mestre ? el("label.hda-cond", {}, [el("input", { type: "checkbox", onchange: function (ev) { s.oculta = ev.target.checked; } }), el("span", { texto: "Oculta: só o mestre vê" })]) : null,
    ], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Abrir a competição", classe: "r-botao--principal", aoClicar: function (f) {
      var quem = ativos.map(function (p) { return p.id; }).filter(function (k) { return s.marcados[k]; });
      if (quem.length < 2) { UI().avisoAtencao("Marque pelo menos duas personagens."); return; }
      return x.operar({ tipo: "abrirCompeticao", id: s.id, nome: s.nome.trim(), acao: s.acao, dificuldade: s.dificuldade, participantes: quem, oculta: s.oculta }).then(function (z) { if (z && z.ok) f(); });
    } }] });
  }

  /* ---------------------------------------------------------------
     O PAINEL DE UMA RESOLUÇÃO
     --------------------------------------------------------------- */
  var ROTULO_ESTADO = { preparada: "pronta para rolar", rolada: "dados na mesa", reacoes: "falta reagir", resolvida: "falta aplicar", aplicada: "concluída", cancelada: "cancelada", abandonada: "abandonada" };
  /* O fim muda alguma ficha? "aplicar" se muda; "concluir" se só sobra
     fechar o teste, ou se daqui não dá para saber (é a ficha de outra
     pessoa). O selo, a frase e o botão saem todos desta resposta. */
  function verboDoFim(r, x) {
    if (r.alvosOcultos) return x.pode(r.ator) ? "aplicar" : "concluir";
    if (!x.pode(r.ator) || !x.bloco(r.ator)) return "concluir";
    var pv = previaDe(r, x, decididoEm(r), gruposDeMagnificos(r, x));
    return pv && pv.ok && pv.nadaMuda ? "concluir" : "aplicar";
  }

  /* Quem precisa agir agora, e se é quem está vendo. */
  function quemAge(r, x) {
    var e = x.estado();
    var nome = function (pid) { return ((e && MS().participante(e, pid)) || {}).nome || "?"; };
    /* O mestre conduz tudo, mas a vez é de quem joga: a frase diz de quem. */
    var espera = r.estado === "reacoes" ? r.alvos.filter(function (a) { return !a.reacao || a.reacao.estado === "rolada"; }).map(function (a) { return a.pid; }) : [r.ator];
    if (x.deJogador && ["preparada", "rolada", "reacoes", "resolvida"].indexOf(r.estado) >= 0 && espera.length && espera.every(function (pid) { return x.deJogador(pid); }))
      return { minha: true, deJogador: true, pids: espera, reacao: r.estado === "reacoes", texto: "Com " + espera.map(nome).join(" e ") + ": " + (r.estado === "reacoes" ? "falta reagir a " + nome(r.ator) + " (" + r.nome + ")" : oQueFalta(r, x)) + ". Você também pode conduzir." };
    var semRolar = r.estado === "preparada" && r.reserva && r.reserva.falhaAutomatica ? (r.reserva.falhaAutomatica === SEM_DADOS ? "a reserva está sem dados." : "este teste falha sem rolar.") : "";
    if (r.estado === "preparada") return !x.pode(r.ator) ? { texto: "Esperando " + nome(r.ator) + (semRolar ? " seguir: " + semRolar : " rolar.") } : { minha: true, texto: "Sua vez: " + (semRolar || "role os dados.") };
    if (r.estado === "rolada") return x.pode(r.ator) ? { minha: true, texto: "Sua vez: " + fraseDosDados(escolhasDosDados(r, x)) } : { texto: "Esperando " + nome(r.ator) + " confirmar os dados." };
    if (r.estado === "reacoes") {
      var faltam = r.alvos.filter(function (a) { return !a.reacao || a.reacao.estado === "rolada"; });
      var meus = faltam.filter(function (a) { return x.pode(a.pid); });
      var semReagir = meus.filter(function (a) { return !a.reacao; });
      if (semReagir.length) return { minha: true, reacao: true, texto: nome(r.ator) + " · " + r.nome + ": como " + semReagir.map(function (a) { return nome(a.pid); }).join(" e ") + (semReagir.length > 1 ? " reagem?" : " reage?") };
      if (meus.length) return { minha: true, reacao: true, texto: "Sua vez: confirme os dados da reação de " + meus.map(function (a) { return nome(a.pid); }).join(" e ") + "." };
      return { texto: faltam.length ? "Esperando a reação de " + faltam.map(function (a) { return nome(a.pid); }).join(", ") + "." : "Esperando o mestre." };
    }
    /* Uma ação de graça que nasceu deste teste (contra-ataque, investida):
       opcional, mas quem pode fazê-la precisa ficar sabendo. */
    var livre = (r.estado === "resolvida" && !x.pode(r.ator)) || r.estado === "aplicada" ? gratuitasDe(r, x).filter(function (z) { return !z.op.variantePoderosa && !z.motivo; })[0] : null;
    if (livre) {
      var contra = livre.op.fonte === "contra-ataque";
      return { minha: true, livre: true, texto: contra ? nome(livre.op.alvo) + " defendeu com sobra e pode contra-atacar " + nome(r.ator) + "." : nome(r.ator) + " pode fazer uma investida em " + nome(livre.op.alvo) + "." };
    }
    if (r.estado === "resolvida") {
      if (!x.pode(r.ator)) return { texto: "Esperando " + nome(r.ator) + (temMagnificos(r) && !r.alvosOcultos ? " escolher os magníficos e" : "") + " concluir o teste." };
      var verbo = verboDoFim(r, x) === "concluir" ? "conclua." : "aplique.";
      return { minha: true, texto: "Sua vez: " + (!venceu(r) && !r.alvosOcultos ? "não deu certo; confira e " : !temMagnificos(r) || r.alvosOcultos ? "confira e " : soNarrativo(r, x) ? "combine com o mestre o que os magníficos fazem e " : "escolha os magníficos e ") + verbo };
    }
    return null;
  }
  /* O mesmo, contado a quem só acompanha (a Mesa do mestre): o que a
     pessoa que age tem pela frente, sem prometer escolha que não existe. */
  function oQueFalta(r, x) {
    var c = r.estado === "rolada" ? escolhasDosDados(r, x) : null;
    if (r.estado === "preparada") return r.reserva && r.reserva.falhaAutomatica ? (r.reserva.falhaAutomatica === SEM_DADOS ? "sem dados na reserva" : "falha sem rolar") + ", falta seguir" : "falta rolar os dados";
    if (c) return c.falhaAutomatica || !c.dados ? "sem dados na mesa, falta seguir" : c.repetir || c.concentrado || c.seis.length ? "falta decidir o que fazer com os dados" : "falta confirmar os dados";
    if (r.estado === "resolvida") return (!venceu(r) && !r.alvosOcultos ? "não deu certo, falta " : temMagnificos(r) && !r.alvosOcultos ? "falta escolher os magníficos e " : "falta ") + verboDoFim(r, x);
    return r.estado === "aplicada" ? "pode agir de graça" : "";
  }
  /* O que ainda dá para fazer com ESTES dados (e só isso é oferecido). */
  function escolhasDosDados(r, x) {
    var bloco = x.bloco(r.ator), dados = (r.rolagem && r.rolagem.dados) || [], falhou = !!r.falhaAutomatica;
    var livres = falhou ? [] : dados.filter(function (d) { return !M().motivoDeRepetir(r.rolagem, d.id); });
    var seis = falhou ? [] : dados.filter(function (d) { return d.face === 6 && !d.convertido && !d.somouExtra; });
    var temPH = !!(bloco && M().TIPOS[bloco.tipo].ph), e = x.estado(), acao = MS().acaoDaResolucao(r);
    /* Um por turno (p. 79): depois de repetir, a tela não oferece de novo. */
    var vao = temPH && livres.length && e ? MS().motivoDeRepetirComPH(e, bloco, r.rolagem, r.ator, r) : "Sem pontos de Herói.";
    return {
      motivoRepetir: vao, cooperar: !falhou && !!(acao && acao.cooperativa) && !!e && e.participantes.some(function (p) { return p.ativo && p.id !== r.ator && !(r.ajudantes || []).some(function (a) { return a.pid === p.id; }); }),
      falhaAutomatica: r.falhaAutomatica || "", dados: dados.length, automaticos: (r.rolagem && r.rolagem.automaticos) || 0, seis: seis,
      podeRepetir: temPH && livres.length > 0, repetir: temPH && livres.length > 0 && !vao,
      somar: seis.length > 0 && !!(r.reserva && r.reserva.somarExtra),
      concentrado: !falhou && !r.repetiuConcentrado && livres.some(function (d) { return M().classeDoDado(d, r.rolagem.limiar) === "falha"; }) && !!(r.reserva && (r.reserva.efeitosConsiderados || []).some(function (it) { return it.concentrado && it.naTarefa; })),
    };
  }
  function fraseDosDados(c) {
    if (c.falhaAutomatica) return (c.falhaAutomatica === SEM_DADOS ? "sem dados na reserva, o teste falha." : "falha automática (" + c.falhaAutomatica + ").") + " Siga para o resultado.";
    if (!c.dados) return (c.automaticos ? "sem dados, vale só o sucesso automático." : "nenhum dado sobrou.") + " Siga para o resultado.";
    var v = [];
    if (c.repetir || c.concentrado) v.push("repita");
    if (c.seis.length) v.push("converta");
    v.push(c.cooperar ? "confirme os dados. Quem for cooperar rola antes disso." : "confirme os dados.");
    return v.length === 1 ? v[0] : v.slice(0, -1).join(", ") + " ou " + v[v.length - 1];
  }
  function temMagnificos(r) {
    if (!venceu(r)) return false;
    if (!r.alvos.length) return !!(r.resultadoGeral && r.resultadoGeral.magnificos);
    return !!MS().resultadoDoTeste(r).magnificos || r.alvos.some(function (a) { return a.resultado && a.resultado.sucesso && a.resultado.magnificos; });
  }
  /* A ação não dá uso próprio aos magníficos: só o combinado com o mestre. */
  function soNarrativo(r, x) {
    var b = x.bloco(r.ator);
    return !!b && MS().opcoesDeMagnificos(r, b).every(function (o) { return o.chave === "narrativo"; });
  }

  /* O selo e o botão falam a mesma língua. */
  function rotuloDoEstado(r, x) {
    if (r.estado === "resolvida") return "falta " + verboDoFim(r, x);
    if (r.estado === "preparada" && r.reserva && r.reserva.falhaAutomatica) return r.reserva.falhaAutomatica === SEM_DADOS ? "sem dados" : "falha sem rolar";
    if (r.estado === "rolada" && !((r.rolagem && r.rolagem.dados) || []).length) return "sem dados";
    return ROTULO_ESTADO[r.estado] || r.estado;
  }
  /* o: { compacto, semEspera: a frase de quem age já está logo acima } */
  function painel(r, x, o) {
    o = o || {};
    var e = x.estado();
    var ator = MS().participante(e, r.ator) || { nome: "?" };
    var pode = x.pode(r.ator);
    var espera = quemAge(r, x), situacao = rotuloDoEstado(r, x);
    var dif = r.dificuldadeTotal != null ? r.dificuldadeTotal : r.dificuldade;
    var partes = [
      el("header.hda-resolucao__topo", {}, [
        el("span.hda-resolucao__quem", { texto: ator.nome }),
        el("strong.hda-resolucao__nome", { texto: r.nome }),
        el("span.hda-resolucao__meta", { texto: T().nomeAtributo(r.atributo) + " · dificuldade " + dif + (r.ajudantes && r.ajudantes.length ? " (+" + r.ajudantes.length + " por ajudante)" : "") + (r.magia ? " · nível " + r.magia.nivel : "") + (r.alvos.length ? ((defDaAcao(r.acao) || {}).reacao ? " · contra " : " · em ") + r.alvos.map(function (a) { return (MS().participante(e, a.pid) || {}).nome || "?"; }).join(", ") : "") }),
        el("span.hda-selo-estado.hda-selo-estado--" + r.estado, { texto: situacao }),
      ]),
      espera && !o.semEspera ? el("p.hda-resolucao__espera" + (espera.minha && !espera.deJogador ? ".hda-resolucao__espera--minha" : ""), { role: "status", texto: espera.texto }) : null,
    ];
    if (r.estado === "preparada") partes.push(parteVazia(r, x, pode), parteSemAlvo(r, x, pode));
    if (r.estado === "rolada") partes.push(parteRolada(r, x, pode), parteSemAlvo(r, x, pode));
    if (r.estado === "reacoes") { partes.push(T().linhaDeDados(r.rolagem, { grande: true })); partes.push(parteReacoes(r, x)); }
    /* O veredito primeiro; depois os dados que o fizeram. */
    if (r.estado === "resolvida") partes.push(parteResolvida(r, x, pode));
    if (["aplicada", "cancelada", "abandonada"].indexOf(r.estado) >= 0) {
      partes.push(el("p.hda-resultado" + (r.estado === "aplicada" && sucessoGeral(r) ? ".hda-resultado--ok" : r.estado === "aplicada" ? ".hda-resultado--falha" : ""), { texto: resumoFinal(r, e) }));
      if (r.estado === "aplicada") partes.push(quadroDoAplicado(r, e));
      if (r.rolagem && !(r.falhaAutomatica && !r.rolagem.dados.length)) partes.push(T().linhaDeDados(r.rolagem, { grande: !o.compacto }));
    }
    partes.push(parteGratuitas(r, x));
    return el("article.hda-resolucao.hda-resolucao--" + r.estado + (espera && espera.minha && !espera.deJogador ? ".hda-resolucao--minha" : ""), { dataset: { resolucao: r.id }, "aria-label": ator.nome + ": " + r.nome + ", " + situacao }, partes);
  }
  function sucessoGeral(r) { return venceu(r); }

  function resumoFinal(r, e) {
    if (r.estado === "cancelada") return "Cancelada antes de rolar.";
    if (r.estado === "abandonada") return "Abandonada: nada foi aplicado.";
    if (r.falhaAutomatica) return r.falhaAutomatica === SEM_DADOS ? "Falha: a reserva ficou sem dados." : "Falha automática (" + r.falhaAutomatica + ").";
    if (!r.alvos.length) return venceu(r) ? "Sucesso — concluído." : "Falha — concluída.";
    return r.alvos.map(function (a) { var p = MS().participante(e, a.pid), z = a.resultado; return (p ? p.nome : "?") + ": " + (z && z.sucesso ? "sucesso" : z && z.bloqueado ? "defendido" : "sem efeito"); }).join(" · ");
  }

  function parteVazia(r, x, pode) {
    var s = sel("ph:" + r.id, { ph: false });
    var bloco = x.bloco(r.ator);
    var dadosPH = bloco && R().temProeza(bloco, "apaixonado") ? 3 : 2;
    var temPH = !!bloco && M().TIPOS[bloco.tipo].ph;
    var vao = s.ph || !temPH ? "" : motivoDoPH(x, bloco, r.ator, r, r.reserva, dadosPH);
    return el("div.pilha", {}, [
      r.reserva ? quadroDaReserva(r.reserva) : null,
      pode && !s.ph ? avisoDaFalha(r.reserva, MS().acaoDaResolucao(r), temPH ? reservaVazia(x, r.reserva, bloco, r.ator, r, false, dadosPH) : null, dadosPH) : null,
      pode && temPH ? chip("", s.ph, function () { s.ph = !s.ph; x.redesenhar(); }, { foco: "res:" + r.id + ":ph", classe: "hda-chip--largo", motivo: vao,
        filhos: filhosDoPH(s.ph, dadosPH, bloco.estado.ph, vao) }) : null,
      pode ? el("div.hda-resolucao__acoes", {}, [
        T().botao(rotuloDeRolar(r.reserva, s.ph ? dadosPH : 0), function () { x.operar(andar(x, { tipo: "rolarResolucao", resolucao: r.id, gastarPH: s.ph })); }, { classe: "r-botao--principal hda-botao-rolar", mini: false, dataset: { foco: "res:" + r.id + ":rolar" } }),
        dadosNaReserva(r.reserva, s.ph ? dadosPH : 0) ? T().botao("Informar os dados rolados à mão", function () {
          var n = dadosNaReserva(r.reserva, s.ph ? dadosPH : 0);
          UI().pedirTexto({ titulo: "Dados rolados à mão", rotulo: n + (n === 1 ? " resultado" : " resultados") + ", separados por espaço ou vírgula", valor: "" }).then(function (t) {
            if (t == null) return;
            var faces = String(t).split(/[\s,;]+/).filter(Boolean).map(function (v) { return U.inteiro(v, 0); });
            x.operar(andar(x, { tipo: "rolarResolucao", resolucao: r.id, gastarPH: s.ph, faces: faces }));
          });
        }, { classe: "r-botao--fantasma" }) : null,
        T().botao("Cancelar o teste", function () { x.operar({ tipo: "cancelarResolucao", resolucao: r.id }); }, { classe: "r-botao--fantasma" }),
      ]) : null,
    ]);
  }

  function parteRolada(r, x, pode) {
    var c = escolhasDosDados(r, x);
    var s = sel("rep:" + r.id, { ids: [] });
    s.ids = s.ids.filter(function (id) { return r.rolagem.dados.some(function (d) { return d.id === id && !d.convertido && !d.somouExtra; }); });
    var e = x.estado();
    var acao = MS().acaoDe(r.acao);
    var posicao = function (d) { return r.rolagem.dados.indexOf(d) + 1; };
    var seis = c.seis;
    var bloco = x.bloco(r.ator);
    var ajudantesPossiveis = !r.falhaAutomatica && acao && acao.cooperativa ? e.participantes.filter(function (p) { return p.ativo && p.id !== r.ator && x.pode(p.id) && !r.ajudantes.some(function (a) { return a.pid === p.id; }); }) : [];
    var temPH = c.podeRepetir;
    return el("div.pilha", {}, [
      T().linhaDeDados(r.rolagem, pode && c.repetir ? { grande: true, selecionados: s.ids, aoClicar: function (d) {
        if (d.convertido || d.somouExtra) { UI().avisoAtencao(M().motivoDeRepetir(r.rolagem, d.id)); return; }
        var i = s.ids.indexOf(d.id); if (i >= 0) s.ids.splice(i, 1); else s.ids.push(d.id); x.redesenhar();
      } } : { grande: true }),
      pode && c.repetir ? el("p.hda-dica", { texto: s.ids.length ? s.ids.length + (s.ids.length === 1 ? " dado marcado" : " dados marcados") + " para repetir." : "Toque nos dados que quer repetir (1 ponto de Herói repete todos os marcados)." }) : null,
      r.ajudantes && r.ajudantes.length ? el("div.pilha", {}, r.ajudantes.map(function (a) {
        var p = MS().participante(e, a.pid);
        return el("div.hda-ajuda", {}, [el("p.t-mini", { texto: "Ajuda de " + (p ? p.nome : "?") + ":" }), T().linhaDeDados(a.rolagem)]);
      })) : null,
      pode && seis.length ? el("div.hda-resolucao__seis", {}, [el("span.hda-gratuitas__rotulo", { texto: "Cada 6" })].concat(seis.map(function (d) {
        return T().botao("Converter o 6 (dado " + posicao(d) + ")", function () { x.operar(andar(x, { tipo: "converter", resolucao: r.id, dado: d.id, v: r.v })); }, { dica: "Vira sucesso normal e rola mais um dado" });
      }), c.somar ? seis.map(function (d) {
        return T().botao("Somar um dado ao 6 (dado " + posicao(d) + ")", function () { x.operar(andar(x, { tipo: "somarExtra", resolucao: r.id, dado: d.id, v: r.v })); }, { dica: "A proeza mantém o magnífico e soma um dado" });
      }) : [])) : null,
      pode ? el("div.hda-resolucao__acoes", {}, [
        T().botao(c.dados && !c.falhaAutomatica ? "Confirmar os dados" : "Seguir para o resultado", function () { confirmarDados(r, x); }, { classe: "r-botao--principal", mini: false, dataset: { foco: "res:" + r.id + ":travar" } }),
        temPH ? T().botao((s.ids.length === 1 ? "Repetir o marcado" : "Repetir os marcados") + " · 1 PH", function () { x.operar(andar(x, { tipo: "repetir", resolucao: r.id, dados: s.ids.slice(), v: r.v })).then(function (z) { if (z && z.ok) s.ids = []; }); }, { motivo: !c.repetir ? c.motivoRepetir : !s.ids.length ? "Toque nos dados que quer repetir." : "", dataset: { foco: "res:" + r.id + ":repetir" } }) : null,
        c.concentrado ? T().botao("Repetir as falhas (concentrado)", function () { x.operar(andar(x, { tipo: "repetir", resolucao: r.id, fonte: "concentrado", v: r.v })); }) : null,
        ajudantesPossiveis.length ? T().botao("Cooperar com…", function () { escolherAjudante(r, x, ajudantesPossiveis); }, { dica: "Cada ajudante rola o próprio teste; a dificuldade sobe 1 por ajudante (p. 67)" }) : null,
        T().botao("Abandonar", function () { UI().confirmar({ titulo: "Abandonar o teste?", texto: "Nada será aplicado. Os pontos de Herói gastos continuam gastos (o resultado já foi visto)." }).then(function (ok) { if (ok) x.operar({ tipo: "cancelarResolucao", resolucao: r.id }); }); }, { classe: "r-botao--fantasma" }),
      ]) : null,
    ]);
  }

  /* Rebelde (p. 55) contra dados rolados à mão: os sucessos se repetem na
     mesa, e o servidor pergunta as faces novas, um alvo por vez. */
  function confirmarDados(r, x) { return comRebelde(x, andar(x, { tipo: "travar", resolucao: r.id })); }
  function comRebelde(x, op) {
    return x.operar(op, { silencioso: true }).then(function (z) {
      if (!z || z.ok) return z;
      if (!z.faltaRebelde) { if (z.motivo) UI().avisoAtencao(z.motivo); return z; }
      var q = z.faltaRebelde;
      return UI().pedirTexto({ titulo: "Rebelde: " + q.nome, rotulo: "Repita " + (q.quantos === 1 ? "o sucesso" : "os " + q.quantos + " sucessos") + " e informe " + (q.quantos === 1 ? "o resultado novo" : "os resultados novos, separados por espaço ou vírgula"), valor: "" }).then(function (t) {
        if (t == null) return z;
        var novas = Object.assign({}, op.facesRebelde);
        novas[q.pid] = String(t).split(/[\s,;]+/).filter(Boolean).map(function (v) { return U.inteiro(v, 0); });
        return comRebelde(x, Object.assign({}, op, { facesRebelde: novas }));
      });
    });
  }

  function escolherAjudante(r, x, lista) {
    var escolha = { pid: lista[0].id };
    UI().modal({ titulo: "Cooperar", classe: T().classeTema(), conteudo: [UI().campo({ rotulo: "Quem ajuda", tipo: "selecao", valor: escolha.pid, opcoes: lista.map(function (p) { return { valor: p.id, rotulo: p.nome }; }), aoMudar: function (v) { escolha.pid = v; } })],
      botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Rolar a ajuda", classe: "r-botao--principal", aoClicar: function (f) { return x.operar({ tipo: "ajudar", resolucao: r.id, ajudante: escolha.pid }).then(function (z) { if (z && z.ok) f(); }); } }] });
  }

  function parteReacoes(r, x) {
    var e = x.estado();
    return el("div.pilha.hda-reacoes", {}, r.alvos.map(function (a) {
      var p = MS().participante(e, a.pid) || { nome: "?" };
      var pode = x.pode(a.pid);
      var linha = [el("strong.hda-reacao__quem", { texto: p.nome })];
      if (!a.reacao && pode) {
        var s = sel("reac:" + r.id + ":" + a.pid, { atributo: "", ph: false, ativos: {} });
        var b = x.bloco(a.pid);
        var acao = MS().acaoDaResolucao(r);
        var dadosPH = b && R().temProeza(b, "apaixonado") ? 3 : 2;
        /* A mesma conta que o servidor faz: estados, objetos e condições. */
        var rr = b ? MS().reservaDaReacao(e, b, r, { atributo: s.atributo, ativos: s.ativos, dadosDePH: s.ph ? dadosPH : 0 }) : null;
        var padrao = rr ? rr.padrao : acao && acao.reacao ? acao.reacao : "teimosia";
        var opcoes = [{ atributo: padrao, texto: "Atributo da reação" }].concat(b ? R().atributosPossiveis(b, null, "reacao", r.acao).filter(function (z) { return z.atributo !== padrao; }) : []);
        if (r.acao === "conjurar" || r.acao === "improvisada") opcoes = M().ATRIBUTOS.map(function (k) { return { atributo: k }; });
        var escolhido = s.atributo || padrao;
        var proezaCusta = !!(rr && rr.sub && rr.sub.custoPH && M().TIPOS[b.tipo].ph), pontos = (proezaCusta ? 1 : 0) + (s.ph ? 1 : 0);
        var conds = rr ? (rr.reserva.efeitosConsiderados || []).filter(function (it) {
          return it.efeito && T().aplicacaoDe(it.efeito) === "condicional" && !it.concentrado && M().efeitoValeAqui(it.efeito, { papel: "reacao", contraAcao: r.acao, tipoDaContra: r.tipoDaAcao, atributo: rr.atributo });
        }) : [];
        var n = rr ? Math.max(0, rr.reserva.dados) : null;
        /* Sem dado nenhum, reagir e não reagir dão no mesmo: um botão só. */
        var semDados = !!rr && !rr.bloqueio && n === 0 && !rr.reserva.automaticos;
        var vaoR = !b || s.ph ? "" : proezaCusta && b.estado.ph === 1 ? "O ponto que resta é o que esta defesa custa." : motivoDoPH(x, b, a.pid, r, rr && rr.reserva, dadosPH);
        linha.push(el("p.hda-reacao__pergunta", { texto: "Reagir com:" }));
        linha.push(el("div.hda-escolhas", { role: "radiogroup", "aria-label": "Reagir com" }, opcoes.map(function (z) {
          var v = b ? R().atributosEfetivos(b)[z.atributo] : null;
          return chip(T().nomeAtributo(z.atributo) + (v != null ? " " + v : "") + (z.proeza ? " — " + z.texto + (z.condicao ? " (se " + z.condicao + ")" : "") : ""), escolhido === z.atributo,
            function () { s.atributo = z.atributo; x.redesenhar(); }, { foco: "reac:" + r.id + ":" + a.pid + ":" + z.atributo });
        })));
        conds.forEach(function (it) {
          var ativo = s.ativos[it.id] != null ? !!s.ativos[it.id] : !!it.efeito.padrao;
          linha.push(chip(it.texto, ativo, function () { s.ativos[it.id] = !ativo; x.redesenhar(); }, { foco: "reac:" + r.id + ":" + a.pid + ":cond:" + it.id, classe: "hda-chip--largo",
            filhos: [el("span.hda-chip__marca", { "aria-hidden": "true", texto: ativo ? "✓" : "+" }), el("span", { texto: it.texto + (it.efeito.condicao ? " — se " + it.efeito.condicao : "") })] }));
        });
        if (rr && !rr.bloqueio && ((rr.reserva.partes || []).length > 1 || rr.reserva.limiar !== 4 || rr.reserva.automaticos || rr.reserva.falhaAutomatica)) linha.push(quadroDaReserva(rr.reserva));
        if (b && !(rr && rr.bloqueio) && M().TIPOS[b.tipo].ph) linha.push(chip("", s.ph, function () { s.ph = !s.ph; x.redesenhar(); }, { foco: "reac:" + r.id + ":" + a.pid + ":ph", classe: "hda-chip--largo", motivo: vaoR, filhos: filhosDoPH(s.ph, dadosPH, b.estado.ph, vaoR) }));
        linha.push(el("div.hda-resolucao__acoes", {}, [
          rr && rr.bloqueio ? el("p.hda-motivo", { texto: rr.bloqueio + ": não dá para reagir assim." }) : null,
          semDados ? el("p.hda-motivo", { texto: rr.reserva.falhaAutomatica && rr.reserva.falhaAutomatica !== SEM_DADOS ? "Reagir falharia sem rolar (" + rr.reserva.falhaAutomatica + ")." : "Nenhum dado para reagir com " + T().nomeAtributo(escolhido) + (vaoR ? "" : ": um ponto de Herói traz " + emDados(dadosNaReserva(rr.reserva, dadosPH))) + "." }) : null,
          semDados ? T().botao("Seguir sem reagir", function () { x.operar({ tipo: "recusarReacao", resolucao: r.id, alvo: a.pid }); }, { classe: "r-botao--principal", mini: false, dataset: { foco: "reac:" + r.id + ":" + a.pid + ":reagir" } })
            : T().botao((rr && rr.bloqueio ? "Seguir sem reagir" : "Reagir" + (n ? " com " + n + (n === 1 ? " dado" : " dados") : "")) + (pontos ? " · " + pontos + " PH" : ""), function () { x.operar({ tipo: "reagir", resolucao: r.id, alvo: a.pid, atributo: escolhido, ativos: s.ativos, gastarPH: s.ph, seguir: true }); },
            { classe: "r-botao--principal", mini: false, motivo: proezaCusta && b.estado.ph < 1 ? "Sem pontos de Herói para defender-se assim." : "", dataset: { foco: "reac:" + r.id + ":" + a.pid + ":reagir" } }),
          semDados || (rr && rr.bloqueio) ? null : T().botao("Não reagir", function () { x.operar({ tipo: "recusarReacao", resolucao: r.id, alvo: a.pid }); }, { classe: "r-botao--fantasma" }),
        ]));
      } else if (a.reacao && a.reacao.estado === "rolada") {
        var rol = a.reacao.rolagem, bR = x.bloco(a.pid);
        var livres = rol.dados.filter(function (d) { return !M().motivoDeRepetir(rol, d.id); });
        var sR = sel("repR:" + r.id + ":" + a.pid, { ids: [] });
        sR.ids = sR.ids.filter(function (id) { return livres.some(function (d) { return d.id === id; }); });
        var comPH = pode && bR && M().TIPOS[bR.tipo].ph && livres.length > 0, vaoRep = comPH ? MS().motivoDeRepetirComPH(e, bR, rol, a.pid, r) : "", podePH = comPH && !vaoRep;
        linha.push(T().linhaDeDados(rol, podePH ? { grande: true, selecionados: sR.ids, aoClicar: function (d) {
          if (d.convertido || d.somouExtra) { UI().avisoAtencao(M().motivoDeRepetir(rol, d.id)); return; }
          var i = sR.ids.indexOf(d.id); if (i >= 0) sR.ids.splice(i, 1); else sR.ids.push(d.id); x.redesenhar();
        } } : { grande: true }));
        if (pode) {
          if (podePH) linha.push(el("p.hda-dica", { texto: sR.ids.length ? sR.ids.length + (sR.ids.length === 1 ? " dado marcado" : " dados marcados") + " para repetir." : "Toque nos dados que quer repetir (1 ponto de Herói repete todos os marcados)." }));
          linha.push(el("div.hda-resolucao__acoes", {}, rol.dados.filter(function (d) { return d.face === 6 && !d.convertido && !d.somouExtra; }).map(function (d) {
            return T().botao("Converter o 6 (dado " + (rol.dados.indexOf(d) + 1) + ")", function () { x.operar({ tipo: "converterReacao", resolucao: r.id, alvo: a.pid, dado: d.id, seguir: true }); });
          }).concat([
            T().botao(rol.dados.length ? "Confirmar a reação" : "Seguir sem dados", function () { x.operar({ tipo: "travarReacao", resolucao: r.id, alvo: a.pid }); }, { classe: "r-botao--principal", mini: false, dataset: { foco: "reac:" + r.id + ":" + a.pid + ":travar" } }),
            comPH ? T().botao((sR.ids.length === 1 ? "Repetir o marcado" : "Repetir os marcados") + " · 1 PH", function () { x.operar({ tipo: "repetirReacao", resolucao: r.id, alvo: a.pid, dados: sR.ids.slice(), seguir: true }).then(function (z) { if (z && z.ok) sR.ids = []; }); }, { motivo: !podePH ? vaoRep : !sR.ids.length ? "Toque nos dados que quer repetir." : "", dataset: { foco: "reac:" + r.id + ":" + a.pid + ":repetir" } }) : null,
          ])));
        } else linha.push(el("span.t-mini", { texto: "decidindo…" }));
      } else if (a.reacao) {
        linha.push(el("span.t-mini", { texto: a.reacao.estado === "travada" ? "reagiu: " + contar(a.reacao.contagem) : a.reacao.estado === "recusou" ? "não reagiu" : (a.reacao.motivo || "não pode reagir") }));
        if (a.reacao.rolagem) linha.push(T().linhaDeDados(a.reacao.rolagem));
      } else linha.push(el("span.t-mini", { texto: "esperando a reação" }));
      return el("div.hda-reacao" + (!a.reacao && pode ? ".hda-reacao--minha" : ""), {}, linha);
    }));
  }

  /* A frase inteira (registro, leitor de tela) e o veredito desenhado: a
     palavra que decide, grande, e a conta ao lado. */
  function veredito(texto, classe, quem) {
    var corte = /^([^:(]+?)(?::\s*|\s+(?=\())/.exec(texto || "");
    var palavra = corte ? corte[1] : texto, conta = corte ? texto.slice(corte[0].length) : "";
    return el("p.hda-resultado" + (classe || ""), {}, [
      quem ? el("span.hda-resultado__quem", { texto: quem + " " }) : null,
      el("strong.hda-resultado__palavra", { texto: palavra }),
      conta ? el("span.hda-resultado__conta", { texto: " " + conta }) : null,
    ]);
  }
  function resultadoTexto(res) {
    if (!res) return "";
    var pela = res.fonte === "reacao" ? "reação" : "dificuldade";
    if (!res.sucesso) {
      /* Empatar é falhar (p. 64): a frase diz a conta, não só o número. */
      var teve = res.anulados ? U.inteiro(res.anulados.normais, 0) + U.inteiro(res.anulados.magnificos, 0) : null;
      var nome = res.bloqueado ? "Defendido" : "Falha";
      if (teve === null) return nome + " (" + pela + " " + res.resistencia + ")";
      if (!teve) return nome + ": nenhum sucesso";
      return nome + ": " + teve + (teve === 1 ? " sucesso não passa " : " sucessos não passam ") + "da " + pela + " " + res.resistencia;
    }
    return "Sucesso: " + contar(res) + (res.resistencia ? ", já descontada a " + pela + " " + res.resistencia : "");
  }

  /* ---------------- quem recebe, depois de rolar ----------------
     Um teste deixado para a mesa pode ganhar destinatário até ser
     aplicado: os dados continuam os mesmos, e quem reage reage a eles. */
  function parteSemAlvo(r, x, pode) {
    var bloco = pode ? x.bloco(r.ator) : null, e = x.estado();
    if (!bloco || r.alvos.length || r.alvosOcultos || r.competicao || r.preparaPocao || r.acao === "improvisada" || r.falhaAutomatica) return null;
    if (r.estado === "resolvida" && !venceu(r)) return null;
    if (!MS().dirigida(r, bloco) || MS().efeitoBaseDe(r, bloco).alvo === "si") return null;
    var gente = e.participantes.filter(function (p) { return p.ativo && p.id !== r.ator; }), emMim = MS().podeEmSi(r, bloco).ok;
    if (!gente.length && !emMim) return null;
    var areas = e.config && e.config.areas === "controlado" && (r.acao === "atacar" || r.acao === "lancar") && !x.mestre;
    return el("div.hda-sem-alvo", {}, [
      el("p", { texto: "Ninguém desta mesa foi escolhido: o resultado sai escrito, para vocês resolverem." }),
      T().botao("Escolher quem recebe", function () { escolherQuemRecebe(r, x, gente, emMim); }, { motivo: areas ? "Com as áreas ligadas, a distância muda a dificuldade: refaça o teste com o alvo, ou peça ao mestre." : "", dataset: { foco: "res:" + r.id + ":quem" } }),
    ]);
  }
  function escolherQuemRecebe(r, x, gente, emMim) {
    var acao = MS().acaoDe(r.acao) || r.acaoHomebrew, marcados = [], caixa = el("div.hda-escolhas");
    function pintar() {
      trocarMantendoFoco(caixa, (emMim ? [{ id: r.ator, nome: "Em mim" }] : []).concat(gente).map(function (p) {
        var i = marcados.indexOf(p.id);
        return chip(p.nome, i >= 0, function () { if (i >= 0) marcados.splice(i, 1); else marcados.push(p.id); pintar(); }, { foco: "quem:" + p.id, filhos: [el("span.hda-chip__marca", { "aria-hidden": "true", texto: i >= 0 ? "✓" : "+" }), el("span", { texto: p.nome })] });
      }));
    }
    pintar();
    UI().modal({ titulo: PERGUNTA[r.acao] || "Quem recebe?", classe: T().classeTema(), conteudo: [
      caixa,
      acao && acao.reacao && r.estado === "resolvida" ? el("p.hda-dica", { texto: "Quem puder reagir reage agora, aos mesmos dados." }) : null,
    ], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Escolher", classe: "r-botao--principal", aoClicar: function (f) {
      if (!marcados.length) { UI().avisoAtencao("Marque quem recebe."); return; }
      var atual = MS().resolucao(x.estado(), r.id) || r;
      return comRebelde(x, { tipo: "definirAlvos", resolucao: r.id, alvos: marcados.slice(), v: atual.v, seguir: true }).then(function (z) { if (z && z.ok) { delete selecao["mag:" + r.id + ":geral"]; f(); } });
    } }] });
  }

  /* ---------------- os magníficos ----------------
     Sem alvos: um grupo só. Com alvos: "para o teste inteiro" (as opções
     de quem age, de gente escolhida à parte e do custo) e um grupo por
     alvo vencido. Quem recebe cada opção o motor diz (o.destino): as que
     alcançam outra pessoa perguntam quem. As marcas ficam na tela até
     Aplicar, que leva todas numa operação só. */
  function gruposDeMagnificos(r, x) {
    var bloco = x.bloco(r.ator);
    var opcoes = bloco ? MS().opcoesDeMagnificos(r, bloco) : [];
    var grupos = [], e = x.estado();
    function grupo(tipo, pid, ops, total, guardadas, titulo) {
      var s = sel("mag:" + r.id + ":" + (pid || tipo), { marcas: null });
      if (!s.marcas) { s.marcas = {}; (guardadas || []).forEach(function (z) { s.marcas[z.chave] = { vezes: z.vezes, escolha: z.escolha || "", quem: (z.quem || []).slice() }; }); }
      return { tipo: tipo, pid: pid, opcoes: ops, total: total, guardadas: guardadas || [], marcas: s.marcas, titulo: titulo };
    }
    if (!r.alvos.length) {
      var g = r.resultadoGeral;
      if (g && g.sucesso && g.magnificos) grupos.push(grupo("geral", null, opcoes, g.magnificos, r.alocacoes, ""));
    } else {
      var geral = MS().resultadoDoTeste(r) || {};
      var globais = opcoes.filter(function (o) { return o.global; }), dosAlvos = opcoes.filter(function (o) { return !o.global; });
      if (globais.length && geral.sucesso && geral.magnificos) grupos.push(grupo("global", null, globais, geral.magnificos, r.alocacoesGlobais, dosAlvos.length ? "Para o teste inteiro" : ""));
      if (dosAlvos.length) r.alvos.filter(function (a) { return a.resultado && a.resultado.sucesso && a.resultado.magnificos; }).forEach(function (a) {
        grupos.push(grupo("alvo", a.pid, dosAlvos, a.resultado.magnificos, a.alocacoes, "Em " + (a.pid === r.ator ? "você" : (MS().participante(e, a.pid) || {}).nome || "?")));
      });
    }
    var gG = grupos.filter(function (z) { return z.tipo === "global"; })[0];
    var usadoG = gG ? usadoDe(gG) : 0;
    grupos.forEach(function (z) { z.limite = z.tipo === "alvo" ? Math.max(0, z.total - usadoG) : z.total; z.usado = usadoDe(z); });
    return grupos;
  }
  function usadoDe(g) { return g.opcoes.reduce(function (s, o) { var m = g.marcas[o.chave]; return s + (m && m.vezes > 0 ? o.custo * m.vezes : 0); }, 0); }
  function alocacoesDe(g) {
    return g.opcoes.filter(function (o) { var m = g.marcas[o.chave]; return m && m.vezes > 0; }).map(function (o) {
      var m = g.marcas[o.chave], a = { chave: o.chave, vezes: m.vezes, escolha: m.escolha || "" };
      if (o.destino === "outro") a.quem = (m.quem || []).slice();
      return a;
    });
  }
  function pedidosDe(grupos) {
    return grupos.map(function (g) { var p = { alocacoes: alocacoesDe(g) }; if (g.tipo === "global") p.global = true; if (g.tipo === "alvo") p.alvo = g.pid; return p; }).filter(function (p) { return p.alocacoes.length; });
  }
  /* Os estados entre os quais uma opção manda escolher. */
  function estadosDaOpcao(o) {
    var est = o.efeito && o.efeito.estado;
    return est ? est.escolha || (est.escolher ? K().ESTADOS.map(function (z) { return z.chave; }) : null) : null;
  }
  function motivoDosMagnificos(grupos) {
    for (var i = 0; i < grupos.length; i++) {
      var g = grupos[i];
      if (g.usado > g.limite) return "Magníficos demais " + (g.titulo ? g.titulo.toLowerCase() : "") + ": " + g.usado + " de " + g.limite + ".";
      var semEscolha = g.opcoes.filter(function (o) { var m = g.marcas[o.chave]; return m && m.vezes > 0 && estadosDaOpcao(o) && !m.escolha; })[0];
      if (semEscolha) return "Escolha o estado de “" + semEscolha.texto + "”.";
    }
    return "";
  }

  function quadroDosMagnificos(r, x, g, pode) {
    var livres = g.limite - g.usado, e = x.estado();
    var chaveBase = "mag:" + r.id + ":" + (g.pid || g.tipo);
    function marcar(o, vezes, escolha) {
      var atual = g.marcas[o.chave] || { vezes: 0, escolha: "", quem: [] };
      /* Opções do mesmo grupo não se combinam: marcar uma solta a outra. */
      if (vezes > 0 && o.grupo) g.opcoes.forEach(function (z) { if (z !== o && z.grupo === o.grupo && g.marcas[z.chave]) g.marcas[z.chave] = { vezes: 0, escolha: "", quem: [] }; });
      var max = MS().limiteDePessoas(r, o, vezes);
      g.marcas[o.chave] = { vezes: vezes, escolha: escolha != null ? escolha : atual.escolha, quem: vezes > 0 ? (atual.quem || []).slice(0, max) : [] };
      x.redesenhar();
    }
    if (!pode) {
      var feitas = g.guardadas;
      return el("div.hda-magnificos", {}, [
        el("p.hda-magnificos__titulo", { texto: "Magníficos" + (g.titulo ? " · " + g.titulo : "") + ": " + g.total }),
        feitas.length ? el("ul.hda-magnificos__feitas", {}, feitas.map(function (z) { return el("li", { texto: estrelas(z.custo) + " " + z.texto + (z.vezes > 1 ? " ×" + z.vezes : "") + (z.escolha ? " (" + T().nomeEstado(z.escolha) + ")" : "") }); })) : el("p.t-mini", { texto: "Quem controla o autor escolhe." }),
      ]);
    }
    /* Em quem cai uma opção que alcança outra pessoa. Repetida, cada
       magnífico tem um nome (o mesmo duas vezes dura mais); sem nome, a
       mesa aponta. */
    function escolhaDeGente(o, m) {
      if (o.destino !== "outro" || !m.vezes || (o.efeito && o.efeito.quantos === "todos")) return null;
      var pode = MS().candidatosDaOpcao(e, r, o, { mestre: true }), max = MS().limiteDePessoas(r, o, m.vezes), quem = (m.quem || []).filter(function (id) { return pode.indexOf(id) >= 0; });
      m.quem = quem;
      if (!pode.length) return el("p.hda-dica.hda-mag__escolha", { texto: "Não há mais ninguém nesta mesa: vocês apontam quem é." });
      var falta = o.repetivel ? m.vezes - quem.length : quem.length ? 0 : 1;
      return el("div.hda-mag__escolha", {}, [
        el("div.hda-escolhas", { role: "group", "aria-label": "Quem recebe" }, pode.map(function (id) {
          var n = quem.filter(function (z) { return z === id; }).length, nome = id === r.ator ? "Eu" : (MS().participante(e, id) || {}).nome || "?";
          return chip(nome, n > 0, function () {
            if (n && (!o.repetivel || quem.length >= max)) quem = quem.filter(function (z) { return z !== id; });
            else if (quem.length < max) quem = quem.concat([id]);
            else if (max === 1) quem = [id];
            else { UI().avisoAtencao("No máximo " + max + " pessoas."); return; }
            m.quem = quem; g.marcas[o.chave] = m; x.redesenhar();
          }, { foco: chaveBase + ":" + o.chave + ":quem:" + id, rotulo: nome + (n > 1 ? ", " + n + " vezes" : ""), filhos: [el("span", { texto: nome + (n > 1 ? " ×" + n : "") })] });
        })),
        el("p.hda-dica", { texto: falta > 0 ? (o.repetivel && quem.length ? (falta === 1 ? "Falta apontar 1" : "Falta apontar " + falta) : "Quem recebe?") + " Sem nome, vocês resolvem na mesa." : "" }),
      ]);
    }
    return el("div.hda-magnificos", { role: "group", "aria-label": "Magníficos" + (g.titulo ? " " + g.titulo : "") }, [
      el("header.hda-magnificos__cabeca", {}, [
        el("p.hda-magnificos__titulo", { texto: "Magníficos" + (g.titulo ? " · " + g.titulo : "") }),
        el("span.hda-saldo" + (livres < 0 ? ".hda-saldo--estourado" : livres === 0 ? ".hda-saldo--zerado" : ""), { "aria-live": "polite", texto: livres + (livres === 1 ? " livre" : " livres") + " de " + g.limite }),
      ]),
      el("ul.hda-magnificos__opcoes", {}, g.opcoes.map(function (o) {
        var m = g.marcas[o.chave] || { vezes: 0, escolha: "", quem: [] };
        var cabe = o.custo <= livres;
        var escolhas = estadosDaOpcao(o);
        var controle = o.repetivel
          ? passo(o.texto, m.vezes, 0, Math.min(o.max || 9, m.vezes + Math.max(0, Math.floor(livres / Math.max(1, o.custo)))), function (v) { if (v > m.vezes && !cabe) { UI().avisoAtencao("Magníficos insuficientes."); return; } marcar(o, v); }, { semRotulo: true, foco: chaveBase + ":" + o.chave })
          : chip(m.vezes > 0 ? "Escolhido" : "Usar", m.vezes > 0, function () { marcar(o, m.vezes > 0 ? 0 : 1); }, { foco: chaveBase + ":" + o.chave, motivo: !m.vezes && !cabe ? "Magníficos insuficientes." : "", rotulo: (m.vezes > 0 ? "Desmarcar: " : "Usar: ") + o.texto });
        return el("li.hda-mag" + (m.vezes > 0 ? ".hda-mag--marcado" : "") + (!m.vezes && !cabe ? ".hda-mag--fora" : ""), {}, [
          el("span.hda-mag__custo", { title: o.custo + (o.custo === 1 ? " magnífico" : " magníficos"), texto: estrelas(o.custo) }),
          el("span.hda-mag__texto", { texto: o.texto + (o.proeza ? " (" + o.proeza + ")" : "") + (o.condicao ? " — se " + o.condicao : "") }),
          controle,
          escolhas && m.vezes > 0 ? el("div.hda-escolhas.hda-mag__escolha", { role: "radiogroup", "aria-label": "Estado" }, escolhas.map(function (k) {
            return chip(T().nomeEstado(k), m.escolha === k, function () { marcar(o, m.vezes, k); }, { foco: chaveBase + ":" + o.chave + ":" + k });
          })) : null,
          escolhaDeGente(o, m),
        ]);
      })),
    ]);
  }

  /* As decisões que faltam para aplicar, só as que este resultado pede. */
  function decisoesDe(r, x, bloco, d, grupos) {
    var acao = MS().acaoDe(r.acao) || r.acaoHomebrew, ok = venceu(r), saida = [], e = x.estado(), foco = "dec:" + r.id + ":";
    if (!bloco) return saida;
    var base = MS().efeitoBaseDe(r, bloco), temPH = M().TIPOS[bloco.tipo].ph;
    var marcadas = [];
    grupos.forEach(function (g) { g.opcoes.forEach(function (o) { var m = g.marcas[o.chave]; if (m && m.vezes > 0) marcadas.push(o); }); });
    var alternar = function (k, texto) { return chip("", !!d[k], function () { d[k] = !d[k]; x.redesenhar(); }, { foco: foco + k, classe: "hda-chip--largo", filhos: [el("span.hda-chip__marca", { "aria-hidden": "true", texto: d[k] ? "✓" : "+" }), el("span", { texto: texto })] }); };
    var umDe = function (rotulo, opcoes, atual, escolher, k) {
      return el("fieldset.hda-grupo-escolha", {}, [el("legend", { texto: rotulo }), el("div.hda-escolhas", { role: "radiogroup", "aria-label": rotulo }, opcoes.map(function (z) {
        return chip(z.rotulo, atual === z.valor, function () { escolher(z.valor); x.redesenhar(); }, { foco: foco + k + ":" + (z.valor || "nada") });
      }))]);
    };
    if (ok && base.opcional) {
      var k = base.opcional.chave, ligado = d.opcionais[k] == null ? !!base.opcional.padrao : !!d.opcionais[k];
      saida.push(chip("", ligado, function () { d.opcionais[k] = !ligado; x.redesenhar(); }, { foco: foco + "opcional", classe: "hda-chip--largo", filhos: [el("span.hda-chip__marca", { "aria-hidden": "true", texto: ligado ? "✓" : "+" }), el("span", { texto: base.opcional.texto })] }));
    }
    if (ok && temPH && ((r.acao === "conjurar" && r.magia && r.magia.nivel) || (r.preparaPocao && r.preparaPocao.nivel))) saida.push(alternar("pagarComPH", "Pagar o custo com 1 ponto de Herói (saúde intacta)"));
    var pedeTarefa = function (ef) { return !!(ef && ef.estado && ef.estado.parametro === "tarefa"); };
    if (ok && (pedeTarefa(base) || marcadas.some(function (o) { return pedeTarefa(o.efeito); }))) saida.push(campoTexto("Para qual tarefa?", d.tarefa, 80, foco + "tarefa", function (v) { d.tarefa = v; }));
    if (!ok && acao && acao.falha) {
      saida.push(alternar("aplicarFalha", "Aplicar a consequência da falha (" + (acao.falha.danoDaQueda ? "dano da queda: " + T().emNiveis(r.dificuldade + 1) : acao.falha.texto || "dano") + ")"));
      if (d.aplicarFalha && (acao.falha.estados || []).length) saida.push(umDe("O mestre deu algum estado?", [{ valor: "", rotulo: "Nenhum" }].concat(acao.falha.estados.map(function (z) { return { valor: z, rotulo: T().nomeEstado(z) }; })), d.estadoDaFalha || "", function (v) { d.estadoDaFalha = v; }, "falha"));
    }
    if (base.veneno) saida.push(alternar("veneno", "Era veneno"));
    if (ok && base.item) {
      saida.push(campoTexto("Nome do objeto", d.nomeDoItem, 120, foco + "item", function (v) { d.nomeDoItem = v; }));
      var pz = marcadas.map(function (o) { return o.efeito && o.efeito.item && o.efeito.item.proeza; }).filter(Boolean)[0];
      if (pz) saida.push(UI().campo({ rotulo: "Proeza que o objeto dá", tipo: "selecao", valor: d.proezaDoItem || "", opcoes: [{ valor: "", rotulo: "Escolha" }].concat(K().PROEZAS.filter(function (z) { return !MS().proezaServe(z, pz, !!base.item.invento); }).map(function (z) { return { valor: z.chave, rotulo: z.nome }; })), aoMudar: function (v) { d.proezaDoItem = v; x.redesenhar(); } }));
    }
    if (ok && base.proezaTemporaria) {
      /* A dificuldade é a do tipo da proeza (p. 104 e 107): o teste só
         alcança as que cabem nela. */
      var dif = function (z) { return (z.magica ? 2 : 0) + (z.poderosa ? 1 : 0); };
      saida.push(UI().campo({ rotulo: base.proezaTemporaria.usos ? "Proeza imitada (até o fim desta cena)" : "Proeza aprendida (vale na cena seguinte)", tipo: "selecao", valor: d.proezaTemporaria,
        opcoes: [{ valor: "", rotulo: "Escolha" }].concat(K().PROEZAS.filter(function (z) { return dif(z) <= r.dificuldade; }).map(function (z) { return { valor: z.chave, rotulo: z.nome + (z.magica || z.poderosa ? " (" + [z.magica ? "mágica" : "", z.poderosa ? "poderosa" : ""].filter(Boolean).join(", ") + ")" : "") }; })), aoMudar: function (v) { d.proezaTemporaria = v; x.redesenhar(); } }));
    }
    var estados = bloco.estado.estados;
    if (ok && base.remover === "escolher" && estados.length) saida.push(umDe("Estado que sai", estados.map(function (z) { return { valor: z.id, rotulo: T().nomeEstado(z.chave) }; }), d.removerEstado, function (v) { d.removerEstado = d.removerEstado === v ? "" : v; }, "rem"));
    if (ok && base.removerUm) {
      var tem = estados.map(function (z) { return z.chave; }).filter(function (z, i, l) { return base.remover.indexOf(z) >= 0 && l.indexOf(z) === i; });
      if (tem.length > 1) saida.push(umDe("De qual estado se livra?", tem.map(function (z) { return { valor: z, rotulo: T().nomeEstado(z) }; }), d.removerChave, function (v) { d.removerChave = v; }, "livra"));
    }
    /* Cantar: para cada ouvinte, o que sai e o que entra (p. 99). */
    if (ok && base.estado && base.estado.escolher) r.alvos.forEach(function (a) {
      var p = MS().participante(e, a.pid), b = x.bloco(a.pid);
      if (!p || !p.ativo || !b || !a.resultado || !a.resultado.sucesso) return;
      var v = d.porAlvo[a.pid] || {};
      var guardar = function (campo) { return function (t) { d.porAlvo[a.pid] = Object.assign({}, d.porAlvo[a.pid]); d.porAlvo[a.pid][campo] = t; x.redesenhar(); }; };
      saida.push(el("fieldset.hda-grupo-escolha.hda-ouvinte", {}, [el("legend", { texto: (a.pid === r.ator ? "Você" : p.nome) + ": o mestre diz" }), el("div.faixa", {}, [
        b.estado.estados.length ? UI().campo({ rotulo: "Sai", tipo: "selecao", valor: v.remover || "", opcoes: [{ valor: "", rotulo: "Nada" }].concat(b.estado.estados.map(function (z) { return { valor: z.id, rotulo: T().nomeEstado(z.chave) }; })), aoMudar: guardar("remover") }) : null,
        UI().campo({ rotulo: "Entra (cena seguinte)", tipo: "selecao", valor: v.estado || "", opcoes: [{ valor: "", rotulo: "Nada" }].concat(K().ESTADOS.map(function (z) { return { valor: z.chave, rotulo: z.nome }; })), aoMudar: guardar("estado") }),
      ])]));
    });
    /* Birrento (p. 51), Insistente (p. 53) e Preciso (p. 37): escolhas de
       quem aplica; o motor confere de novo no servidor. */
    if (!ok && !r.falhaAutomatica && R().temProeza(bloco, "birrento")) {
      var obrigatorio = !!(r.contagem && r.contagem.total === 0);
      saida.push(obrigatorio ? el("p.t-mini", { texto: "Birrento (p. 51): nenhum sucesso — fica furioso." }) : alternar("birrento", "Ficar furioso com a falha (Birrento, p. 51)"));
      if (obrigatorio || d.birrento) saida.push(UI().campo({ rotulo: "Duração do furioso (o livro não diz: a ficha usa a cena)", tipo: "selecao", valor: d.duracaoBirrento,
        opcoes: (M().ESCADA_DE_DURACAO || []).map(function (z) { return { valor: z.tipo + (z.restante ? ":" + z.restante : ""), rotulo: z.rotulo }; }), aoMudar: function (v) { d.duracaoBirrento = v; x.redesenhar(); } }));
    }
    if (!ok && R().temProeza(bloco, "insistente")) saida.push(alternar("insistente", "Ficar concentrado nesta tarefa até conseguir (Insistente, p. 53)"));
    var alvoDuro = r.alvos.some(function (a) { if (!a.resultado || !a.resultado.sucesso) return false; var bb = x.bloco(a.pid); return !bb || R().temProeza(bb, "duro") || R().temProeza(bb, "resistente"); });
    if (alvoDuro && R().temProeza(bloco, "preciso") && temPH && (base.dano || marcadas.some(function (o) { return o.efeito && o.efeito.dano; }))) saida.push(alternar("precisoComPH", "Ignorar Duro e Resistente do alvo: 1 ponto de Herói (Preciso, p. 37)"));
    return saida;
  }
  function decididoEm(r) { return sel("dec:" + r.id, { pagarComPH: false, tarefa: "", aplicarFalha: true, veneno: false, nomeDoItem: "", proezaDoItem: "", proezaTemporaria: "", birrento: false, duracaoBirrento: "cena", insistente: false, precisoComPH: false, opcionais: {}, porAlvo: {}, removerChave: "", estadoDaFalha: "" }); }

  function parteResolvida(r, x, pode) {
    var bloco = x.bloco(r.ator);
    var partes = [];
    if (!r.alvos.length && !r.alvosOcultos) {
      var g = r.resultadoGeral;
      partes.push(veredito(r.falhaAutomatica ? "Falha automática: " + r.falhaAutomatica : resultadoTexto(g), g && g.sucesso ? ".hda-resultado--ok" : ".hda-resultado--falha"));
    }
    var e = x.estado();
    r.alvos.forEach(function (a) {
      var p = MS().participante(e, a.pid) || { nome: "?" };
      /* A cor segue o lado de quem lê: defender-se é bom para quem foi
         atacado; o acerto do outro não se comemora na ficha da vítima. */
      var vitima = r.acao === "atacar" && x.pode(a.pid) && !x.pode(r.ator);
      var acertou = !!(a.resultado && a.resultado.sucesso);
      partes.push(veredito(resultadoTexto(a.resultado), vitima ? (acertou ? "" : ".hda-resultado--ok") : acertou ? ".hda-resultado--ok" : ".hda-resultado--falha", p.nome));
    });
    /* A conta já está no veredito: os dados vêm sem o placar. */
    if (!(r.falhaAutomatica === SEM_DADOS && !r.rolagem.dados.length)) partes.push(T().linhaDeDados(r.rolagem, { grande: true, semPlacar: true }));
    partes.push(parteSemAlvo(r, x, pode));
    var grupos = gruposDeMagnificos(r, x);
    grupos.forEach(function (z) { partes.push(quadroDosMagnificos(r, x, z, pode)); });
    if (!pode) return el("div.pilha", {}, partes);
    var d = decididoEm(r);
    var decisoes = decisoesDe(r, x, bloco, d, grupos);
    if (decisoes.length) partes.push(el("div.pilha.hda-decisoes", {}, decisoes));
    var pv = previaDe(r, x, d, grupos);
    var motivo = motivoDosMagnificos(grupos) || (pv && !pv.ok && !pv.precisaEscolha ? pv.motivo : "");
    if (!motivo) partes.push(quadroDaPrevia(pv, r, x));
    /* O que esta tela mostrou, e com quais decisões: é isto que o servidor
       confere, mesmo que a ficha de alguém mude antes do clique. */
    var vista = pv && pv.ok ? { decisoes: JSON.stringify(opDeAplicar(r, d, grupos)), assinaturas: pv.assinaturas } : null;
    partes.push(el("div.hda-resolucao__acoes", {}, [
      T().botao(verboDoFim(r, x) === "concluir" ? "Concluir o teste" : "Aplicar", function () { aplicar(r, x, d, vista); }, { classe: "r-botao--principal", mini: false, motivo: motivo, dataset: { foco: "res:" + r.id + ":aplicar" } }),
      T().botao("Abandonar", function () { x.operar({ tipo: "cancelarResolucao", resolucao: r.id }); }, { classe: "r-botao--fantasma" }),
    ]));
    if (motivo) partes.push(el("p.hda-motivo", { role: "status", texto: motivo }));
    return el("div.pilha", {}, partes);
  }

  function aplicar(r, x, d, vista, escolhaCusto, confirmar) {
    var atual = (x.estado() && MS().resolucao(x.estado(), r.id)) || r;
    var grupos = gruposDeMagnificos(atual, x), extra = {};
    if (escolhaCusto) extra.escolhaCusto = escolhaCusto;
    if (confirmar) extra.confirmarMudancas = true;
    /* A assinatura de cada pessoa da prévia que se viu: o servidor refaz a
       conta com as fichas de agora e recusa se alguém receberia outra
       coisa. Um campo escrito depois do desenho (a tarefa, o nome do
       objeto) é decisão da própria pessoa: a conta sai de novo aqui. */
    var pv = vista && vista.decisoes === JSON.stringify(opDeAplicar(atual, d, grupos)) ? vista : previaDe(atual, x, d, grupos);
    if (pv && pv.assinaturas && !escolhaCusto) extra.previas = pv.assinaturas;
    return x.operar(opDeAplicar(atual, d, grupos, extra), { silencioso: true }).then(function (z) {
      if (z && !z.ok && z.mudou && z.mudou.length && !z.estrutural && !confirmar) {
        var agora = (x.estado() && MS().resolucao(x.estado(), r.id)) || atual, nova = previaDe(agora, x, d, gruposDeMagnificos(agora, x));
        UI().modal({ titulo: "A situação mudou", classe: T().classeTema(), conteudo: [el("p", { texto: "Desde o teste: " + z.mudou.join("; ") + "." }), nova && nova.ok ? quadroDaPrevia(Object.assign({}, nova, { mudou: [] }), agora, x) : el("p", { texto: "Aplicar só ao que continua valendo?" })],
          botoes: [{ rotulo: "Agora não", classe: "r-botao--fantasma" }, { rotulo: "Aplicar ao que vale", classe: "r-botao--principal", aoClicar: function (f) {
            f();
            aplicar(agora, x, d, null, escolhaCusto, true);
          } }] });
        return z;
      }
      if (z && z.precisaEscolha) {
        UI().modal({ titulo: "Saúde insuficiente para o custo", classe: T().classeTema(), exigeDecisao: true, conteudo: [el("p", { texto: z.motivo || "O custo do encantamento é maior que a saúde que sobra (p. 84)." })],
          botoes: [
            { rotulo: "Falhar sem custo", aoClicar: function (f) { f(); aplicar(atual, x, d, null, "falhar", confirmar); } },
            { rotulo: "Executar e ficar inconsciente", classe: "r-botao--perigo", aoClicar: function (f) { f(); aplicar(atual, x, d, null, "executar", confirmar); } },
          ] });
        return z;
      }
      if (z && !z.ok && z.motivo) { UI().avisoAtencao(z.motivo); x.redesenhar(); }
      return z;
    });
  }

  /* As resoluções em aberto que interessam a quem vê: as do autor que
     ele controla e as reações que esperam por ele. Os testes já
     aplicados que ainda dão uma ação de graça (contra-ataque, investida)
     continuam à vista, entre os últimos da mesa. */
  function listaPendentes(x, filtro) {
    var e = x.estado();
    if (!e) return [];
    var ultimos = e.resolucoes.slice(-4), abertas = MS().pendentes(e);
    return e.resolucoes.filter(function (r) {
      if (abertas.indexOf(r) < 0 && !(r.estado === "aplicada" && ultimos.indexOf(r) >= 0 && gratuitasDe(r, x).length)) return false;
      if (filtro && !filtro(r)) return false;
      return true;
    });
  }
  function pendentes(x, filtro, o) { return listaPendentes(x, filtro).map(function (r) { return painel(r, x, o); }); }

  global.RAMAHdARolagem = {
    novoPreparo: novoPreparo, escolherAcao: escolherAcao, montarTeste: montarTeste, rolar: rolar, abrirTeste: abrirTeste, defDaAcao: defDaAcao, acoesHomebrew: acoesHomebrew, acoesOrdenadas: acoesOrdenadas,
    painel: painel, pendentes: pendentes, listaPendentes: listaPendentes, quemAge: quemAge, oQueFalta: oQueFalta, resultadoTexto: resultadoTexto,
    competicoes: competicoes, novaCompeticao: novaCompeticao, orcamentoTexto: orcamentoTexto, previaDe: previaDe, gratuitasDe: gratuitasDe,
    chip: chip, passo: passo, estrelas: estrelas, seletorDeNivel: seletorDeNivel, quadroDaReserva: quadroDaReserva, campoTexto: campoTexto, trocarMantendoFoco: trocarMantendoFoco,
    gruposDeMagnificos: gruposDeMagnificos,
  };
})(window);
