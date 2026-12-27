/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II · criar uma ficha
   ---------------------------------------------------------------------
   Um assistente que mostra só o que se decide agora.

     "Como você quer criar?"   três opções visíveis (nenhuma escolhida
                               por padrão; a rápida em destaque)
     Criação rápida            Identidade → Perfil → Vocação → Ocupação →
       (Gamma pp. 88–105)      Escolhas → Equipamento → Revisão
     Ficha pronta              Escolher ficha → Revisão
     Ficha livre               Identidade → Dados e recursos → Revisão

   Cada modo tem o PRÓPRIO rascunho enquanto o assistente está aberto:
   trocar de modo não apaga nada. "Passo X de Y", Voltar e Continuar no
   rodapé; Criar/Copiar só na revisão, que tem "Editar" por seção (e
   volta para a revisão). Sair com alterações pergunta. O envio é o de
   todas as criações (RAMAUI.criacaoDeFicha): bloqueia o clique duplo,
   guarda o rascunho se falhar e retoma a mesma tentativa. As regras são as de js/ordem2/regras.js: dePreset(),
   conferirRapida(), deRapida() e normalizar().
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;
  function K() { return global.RAMAOrdem2Catalogo; }
  function R() { return global.RAMAOrdem2; }
  function UI() { return global.RAMAUI; }
  function T() { return global.RAMAOrdem2Tela; }

  var DADOS = [4, 6, 8, 10, 12];
  /* v9.4: uma regra só. A ambientação muda sugestões (ocupações,
     especializações); o playtest de origem é FONTE (filtro dos presets). */
  var AMB = { contemporaneo: "Contemporâneo", vigilia: "Contos da Vigília" };
  var FONTE = { "gamma-contemporaneo": "Playtest Gamma", "alpha-contemporaneo": "Playtest Alpha", "beta-vigilia": "Playtest Beta" };
  var ETAPAS = {
    rapida: [["identidade", "Identidade"], ["perfil", "Perfil"], ["vocacao", "Vocação"], ["ocupacao", "Ocupação"], ["escolhas", "Escolhas"], ["equipamento", "Equipamento"], ["revisao", "Revisão"]],
    pronta: [["escolher", "Escolher ficha"], ["revisao", "Revisão"]],
    livre: [["identidade", "Identidade"], ["dados", "Dados e recursos"], ["revisao", "Revisão"]],
  };
  var MODOS = {
    rapida: { titulo: "Criação rápida", texto: "Perfil, vocação e ocupação: três escolhas e a ficha sai pronta no nível 1, como no Playtest Gamma.", destaque: "Recomendada" },
    pronta: { titulo: "Ficha pronta", texto: "Escolha um personagem do playtest e comece com a ficha preenchida." },
    livre: { titulo: "Ficha livre", texto: "Preencha os valores à mão: personagem personalizado, de outro playtest ou de nível mais alto. O playtest ainda não traz uma criação avançada." },
  };

  function opcoesDeDado(lista) { return (lista || DADOS).map(function (f) { return { valor: String(f), rotulo: "d" + f }; }); }
  function linhaPar(rotulo, valor) { return el("div", {}, [el("dt", { texto: rotulo }), el("dd", { texto: valor })]); }
  /* Um botão que pode receber o foco de volta depois de redesenhar. */
  function bt(texto, fn, o, foco) { var b = T().botao(texto, fn, o); if (foco) b.dataset.foco = foco; return b; }

  /* A prévia de um preset: o resumo primeiro; o resto em detalhes. */
  function previaDoPreset(p) {
    var b = R().dePreset(p.id, "prévia");
    var impressos = p.atributosImpressos || {};
    return el("div.pilha.o2-previa", {}, [
      el("div.o2-previa__topo", {}, [
        p.imagem ? el("img.o2-previa__retrato", { src: U.url("assets/ordem2/" + p.imagem + ".webp"), alt: "Arte de " + p.nome, width: 96, height: 96, loading: "lazy" }) : null,
        el("h3.o2-previa__nome", { texto: p.nomeCompleto || p.nome }),
        el("p.t-mini", { texto: K().PERFIS[p.perfil].nome + (p.vocacao ? " · " + K().vocacao(p.vocacao.id).nome : "") + (p.ocupacao ? " · " + p.ocupacao : "") + " · nível " + p.nivel + " · " + AMB[b.ambientacao] + " · fonte: " + FONTE[p.perfilRegras] }),
      ]),
      el("dl.o2-pares.o2-pares--linha", {}, [
        linhaPar("Físico", "d" + p.atributos.fisico), linhaPar("Mente", "d" + p.atributos.mente), linhaPar("Emoção", "d" + p.atributos.emocao),
        linhaPar("PV", String(p.pv)), linhaPar("PD", String(p.pd)), p.idade ? linhaPar("Idade", String(p.idade)) : null,
      ]),
      p.resumo ? el("p", { texto: p.resumo }) : null,
      el("details.o2-previa__bloco", {}, [el("summary", { texto: "Perícias (" + b.base.pericias.length + ")" }),
        el("ul.o2-previa__pericias", {}, b.base.pericias.map(function (x) {
          var notas = [];
          if (x.rotuloImpresso) notas.push("na ficha: " + x.rotuloImpresso);
          if (impressos[x.chave]) notas.push("atributo impresso: " + impressos[x.chave] + " (o motor usa " + K().ATRIBUTOS[R().atributoBase(b, x.chave)].nome + ")");
          return el("li", {}, [el("span", { texto: R().nomeDaPericia(b, x) + " d" + x.dado }), notas.length ? el("span.o2-aviso-mini", { texto: " ⚠ " + notas.join("; ") }) : null]);
        }))]),
      el("details.o2-previa__bloco", {}, [el("summary", { texto: "Habilidades (" + b.habilidades.length + ")" }),
        el("ul.pilha.pilha--curta", {}, b.habilidades.map(function (h) { var m = R().motorDe(h, b); return el("li", {}, [el("strong", { texto: h.nome }), el("span.t-mini", { texto: (m && (m.pd || m.faces) ? " (" + [m.pd ? m.pd + " PD" : "", m.faces ? "d" + m.faces : ""].filter(Boolean).join(", ") + ")" : "") }), el("p.t-mini", { texto: h.texto })]); }))]),
      b.itens.length ? el("details.o2-previa__bloco", {}, [el("summary", { texto: "Equipamento (" + b.itens.length + ")" }), el("ul", {}, b.itens.map(function (i) { return el("li", { texto: i.nome + (i.tipo === "arma" ? " — " + (i.alcance === "distancia" ? "à distância" : "corpo a corpo") + ", dano RA" + (i.dano >= 0 ? "+" : "") + i.dano : "") + (i.armadura ? " — " + i.armadura + " ponto(s) de armadura" : "") + (i.especial ? " · " + i.especial : "") + (i.quantidade !== null ? " ×" + i.quantidade : "") }); }))]) : null,
      b.relacoes.length ? el("details.o2-previa__bloco", {}, [el("summary", { texto: "Relações (" + b.relacoes.length + ")" }), el("ul", {}, b.relacoes.map(function (r) { return el("li", { texto: r.nome + ": " + r.rotulo + (r.grau ? " (grau " + r.grau + " — " + K().GRAUS_RELACAO[r.grau].nome + ")" : " (sem grau: o rótulo da ficha não define grau)") + " — " + r.descricao }); }))]) : null,
      el("details.o2-previa__bloco", {}, [el("summary", { texto: "Procedência" }), el("div.pilha.pilha--curta", {}, [
        el("p.t-mini", {}, [el("span", { texto: "Copiada de " + (p.nomeCompleto || p.nome) + " · " }), T().fonte(p.fonte, p.pagina), el("span", { texto: " · os valores do playtest, com ids próprios na cópia. As habilidades mostram o efeito atual (regras unificadas)." })]),
        b.procedencia.habilidadesOriginais.length ? el("ul.pilha.pilha--curta", {}, b.procedencia.habilidadesOriginais.map(function (o) { return el("li.t-mini", { texto: "Original — " + o.nome + ": " + o.texto }); })) : null,
      ])]),
    ]);
  }

  function abrir(opcoes) {
    var o = opcoes || {};
    var campanhas = (o.campanhas || []).filter(function (c) { return !c.sistema || c.sistema === "ordem2"; });
    var st = {
      modo: null, alterado: false, ocupado: false, descartar: false, focarTitulo: false, revisar: false,
      sorteio: "", etapa: { rapida: 0, pronta: 0, livre: 0 }, alcancada: { rapida: 0, pronta: 0, livre: 0 },
      amb: {},
      r: {
        rapida: { nome: "", conceito: "", idade: "", campanhaId: "", ambientacao: "contemporaneo", perfil: "", vocacaoId: "", ocupacaoId: "", escolhas: { atributo: "", pericia: "", proficiencia: "" }, poder: { nome: "", texto: "" }, relacoes: [], itens: [], busca: "", grupoAberto: "arma" },
        pronta: { nome: "", nomeDoPreset: "", campanhaId: "", preset: "", filtro: "" },
        livre: { nome: "", campanhaId: "", ambientacao: "contemporaneo", perfil: "", vocacaoId: "", vocacaoPropria: "", natureza: "", gamma: true, ocupacao: "", nivel: 1, atributos: { fisico: 6, mente: 6, emocao: 6 }, pv: 16, pd: 12 },
      },
    };
    var raiz = el("div.o2-assist");
    var m;

    function D() { return st.r[st.modo]; }
    function etapas() { return ETAPAS[st.modo]; }
    function chaveEtapa() { return etapas()[st.etapa[st.modo]][0]; }
    function mudou() { st.alterado = true; }
    function ir(i) {
      st.sorteio = "";
      st.etapa[st.modo] = i;
      st.alcancada[st.modo] = Math.max(st.alcancada[st.modo], i);
      st.focarTitulo = true;
      desenhar(true);
    }

    /* A ficha nasce na ambientação da mesa da campanha (sem campanha,
       contemporânea). A janela não pergunta: as regras são as mesmas, e na
       ficha dá para trocar. `st.amb[campanha]`: { estado: "lendo" | "lida" |
       "falhou", valor }; cada resposta fica na campanha dela, e cada rascunho
       usa a da campanha que está escolhida nele. Não saber não é ser
       contemporânea: sem a resposta, a ficha não sai. */
    function consultarAmbientacao(cid) {
      var q = st.amb[cid];
      if (q && q.estado !== "falhou") return q.promessa;
      q = st.amb[cid] = { estado: "lendo", valor: "" };
      q.promessa = Promise.resolve().then(function () { return global.RAMAApi.lerOrdem2(cid, { segundoPlano: true }); }).then(function (r) {
        var e = r && r.ok && r.dados ? (r.dados.estado || r.dados.vista) : null;
        q.estado = e ? "lida" : "falhou";
        if (e) q.valor = K().ambientacaoValida(e.ambientacao || e.perfil);
      }).catch(function () { q.estado = "falhou"; }).then(usarAmbientacao);
      return q.promessa;
    }
    function usarAmbientacao() {
      ["rapida", "livre"].forEach(function (k) {
        var d = st.r[k], q = d.campanhaId ? st.amb[d.campanhaId] : null;
        d.ambientacao = q && q.valor || "contemporaneo";
      });
      var ocupacao = raiz.querySelector('[data-o2-ocupacao] .r-ajuda');
      if (ocupacao) ocupacao.textContent = ajudaDaOcupacao();
      avisarAmbientacao();
    }
    /* Só a falha é dita: a consulta corre sozinha. */
    var avisoAmb = el("div.pilha.pilha--curta.o2-assist__amb", { role: "status" });
    function avisarAmbientacao() {
      var d = st.modo && st.modo !== "pronta" ? D() : null, q = d && d.campanhaId ? st.amb[d.campanhaId] : null;
      U.trocar(avisoAmb, q && q.estado === "falhou" ? [
        el("p.o2-motivo", { texto: "Não deu para ver a ambientação desta campanha agora. O que você preencheu continua aqui." }),
        T().botao("Tentar de novo", function () { consultarAmbientacao(d.campanhaId); avisarAmbientacao(); }, { classe: "r-botao--fantasma" }),
      ] : []);
    }
    /* Antes de montar a ficha. false: ainda não se sabe, ou a escolha mudou
       enquanto se esperava. */
    async function ambientacaoPronta() {
      var modo = st.modo, d = D(), cid = d.campanhaId;
      if (modo === "pronta" || !cid) return true;
      await consultarAmbientacao(cid);
      if (st.modo !== modo || D().campanhaId !== cid) { UI().avisoAtencao("A escolha mudou enquanto a campanha era consultada. Confira e toque em Criar ficha de novo."); return false; }
      if (st.amb[cid].estado === "lida") return true;
      UI().avisoAtencao("Não deu para ver a ambientação da campanha, e a ficha não foi enviada. Toque em Criar ficha para tentar de novo.");
      return false;
    }
    function nomeCampanha(cid) { var c = campanhas.filter(function (x) { return x.id === cid; })[0]; return c ? c.nome : ""; }
    function campoCampanha(d) {
      var campo = UI().campo({ rotulo: "Campanha (opcional)", tipo: "selecao", valor: d.campanhaId, opcoes: [{ valor: "", rotulo: "Sem campanha (jogo local na ficha)" }].concat(campanhas.map(function (c) { return { valor: c.id, rotulo: c.nome }; })), aoMudar: function (v) {
        d.campanhaId = v;
        if (v && d !== st.r.pronta) consultarAmbientacao(v);
        usarAmbientacao(); mudou(); desenhar();
      } });
      return d === st.r.pronta ? campo : el("div.pilha.pilha--curta", {}, [campo, avisoAmb]);
    }
    function campoNome(d, aviso) {
      return UI().campo({ rotulo: "Nome do personagem", valor: d.nome, limite: 120, aoDigitar: true, ajuda: aviso || "", aoMudar: function (v) { d.nome = v; mudou(); atualizarResumo(); } });
    }

    function seletorDePerfil(d) {
      return el("fieldset.o2-assist__opcoes", {}, [el("legend", { texto: "Perfil do personagem" })].concat(K().ORDEM_PERFIS.map(function (k) {
        var h = K().HABILIDADE_DE_PERFIL[k];
        return el("label.o2-assist__radio.o2-assist__radio--cartao", {}, [el("input", { type: "radio", name: "o2-perfil-" + st.modo, checked: d.perfil === k, onchange: function () { d.perfil = k; mudou(); desenhar(); } }), el("span", {}, [el("strong", { texto: K().PERFIS[k].nome }), el("span.t-mini", { texto: " — " + K().PERFIS[k].texto }), h ? el("span.t-mini.o2-assist__concede", { texto: " Concede: " + K().HABILIDADES[h].nome + ". " + K().HABILIDADES[h].texto }) : null])]);
      })));
    }

    /* ---------------- A PRIMEIRA TELA ---------------- */
    function telaDeModo() {
      return el("div.pilha", {}, [
        el("h3.o2-assist__titulo", { tabindex: "-1", texto: "Como você quer criar?" }),
        el("div.o2-assist__modos", {}, ["rapida", "pronta", "livre"].map(function (k) {
          var x = MODOS[k];
          var tem = k === "rapida" ? st.alcancada.rapida > 0 || st.r.rapida.nome : k === "pronta" ? st.r.pronta.preset : st.r.livre.perfil || st.r.livre.nome;
          return el("button.o2-assist__modo" + (k === "rapida" ? ".o2-assist__modo--destaque" : ""), { type: "button", onclick: function () { st.modo = k; st.focarTitulo = true; desenhar(true); } }, [
            el("span.o2-assist__modo-titulo", { texto: x.titulo }),
            x.selo ? el("span.r-etiqueta", { texto: x.selo }) : null,
            x.destaque ? el("span.r-etiqueta.o2-assist__destaque", { texto: x.destaque }) : null,
            el("span.o2-assist__modo-texto", { texto: x.texto }),
            el("span.t-mini", { texto: ETAPAS[k].map(function (e) { return e[1]; }).join(" → ") }),
            tem ? el("span.t-mini.o2-assist__rascunho", { texto: "Rascunho guardado: continua de onde parou." }) : null,
          ]);
        })),
      ]);
    }

    /* ---------------- RÁPIDA (Gamma pp. 88–99) ----------------
       A tela guarda só as ESCOLHAS; a ficha é montada do zero por
       R().deRapida() a cada desenho. Voltar e trocar uma delas não soma
       nada nem deixa resto da anterior. */
    function montarRapida(extra) {
      var G = st.r.rapida;
      return Object.assign({ ambientacao: G.ambientacao, conceito: G.conceito, idade: G.idade, perfil: G.perfil, vocacaoId: G.vocacaoId, ocupacaoId: G.ocupacaoId, escolhas: G.escolhas, poder: G.poder, relacoes: G.relacoes.filter(function (r) { return String(r.nome || "").trim(); }), itens: G.itens }, extra || {});
    }
    /* A ficha com o que já foi escolhido; null enquanto faltar algo. */
    function blocoRapida(semItens) { var r = R().deRapida(montarRapida(semItens ? { itens: [] } : null)); return r.ok ? r.bloco : null; }
    function pedeAgora() { var G = st.r.rapida; return G.vocacaoId ? R().escolhaDaVocacao(G.vocacaoId) : ""; }
    function sortear(n, lista, aplicar) {
      return el("div.o2-assist__sorteio", {}, [
        T().botao("Sortear (d" + n + ")", function () { var v = T().rolador(n), x = lista[v - 1]; if (!x) return; aplicar(x.id); st.sorteio = "d" + n + " = " + v + ": " + x.nome + "."; mudou(); desenhar(); }),
        el("span.t-mini", { role: "status", "aria-live": "polite", texto: st.sorteio || "" }),
      ]);
    }
    function cartoes(nome, legenda, lista, atual, aplicar, corpo) {
      return el("fieldset.o2-assist__opcoes.o2-assist__opcoes--grade", {}, [el("legend", { texto: legenda })].concat(lista.map(function (x) {
        return el("label.o2-assist__radio.o2-assist__radio--cartao", {}, [
          el("input", { type: "radio", name: "o2-" + nome, value: x.id, checked: atual === x.id, onchange: function () { st.sorteio = ""; aplicar(x.id); mudou(); desenhar(); } }),
          el("span.o2-assist__cartao", {}, corpo(x)),
        ]);
      })));
    }
    function rIdentidade() {
      var G = st.r.rapida;
      return el("div.pilha", {}, [
        campoNome(G),
        UI().campo({ rotulo: "Conceito (uma frase)", valor: G.conceito, limite: 300, aoDigitar: true, ajuda: "Quem é e como o paranormal entrou na vida dessa pessoa.", aoMudar: function (v) { G.conceito = v; mudou(); } }),
        el("div.o2-assist__sugestoes", { role: "group", "aria-label": "Ideias de conceito" }, K().CONCEITOS.map(function (c) { return T().botao(c, function () { G.conceito = c; mudou(); desenhar(); }, { classe: "r-botao--fantasma" }); })),
        UI().campo({ rotulo: "Idade (opcional)", valor: G.idade, limite: 20, aoDigitar: true, aoMudar: function (v) { G.idade = v; mudou(); } }),
        campoCampanha(G),
      ]);
    }
    function rVocacao() {
      var G = st.r.rapida, oficiais = K().VOCACOES.filter(function (v) { return !v.homebrew; });
      return el("div.pilha", {}, [
        el("p", { texto: "A vocação é o que você faz de melhor. Ela não depende do perfil nem da ocupação." }),
        sortear(10, oficiais, function (id) { G.vocacaoId = id; }),
        cartoes("vocacao", "Vocação", K().VOCACOES, G.vocacaoId, function (id) { G.vocacaoId = id; }, function (v) {
          var h = K().HABILIDADES[v.habilidade];
          return [el("strong", { texto: v.nome }), v.homebrew ? el("span.r-etiqueta", { texto: "Homebrew" }) : null, el("span.t-mini", { texto: v.resumo || "" }), el("span.t-mini.o2-assist__concede", { texto: h ? h.texto : v.texto })];
        }),
      ]);
    }
    function nomeDaChave(k) { var p = String(k).split(":"); return K().nomeDaPericia(null, p[0]) + (p[1] ? " (" + p[1] + ")" : ""); }
    function rOcupacao() {
      var G = st.r.rapida;
      return el("div.pilha", {}, [
        el("p", { texto: "A ocupação define atributos, PV, PD, natureza e perícias. As perícias que a Mente alta daria já estão na lista." }),
        sortear(12, K().OCUPACOES_GAMMA, function (id) { G.ocupacaoId = id; }),
        cartoes("ocupacao", "Ocupação", K().ocupacoesGamma(), G.ocupacaoId, function (id) { G.ocupacaoId = id; }, function (x) {
          return [el("strong", { texto: x.nome }), x.homebrew ? el("span.r-etiqueta", { texto: "Homebrew" }) : null, el("span.t-mini", { texto: x.texto }),
            el("span.o2-assist__dados", {}, K().ORDEM_ATRIBUTOS.map(function (k) { return el("span.o2-assist__mini-dado", {}, [el("span.t-mini", { texto: K().ATRIBUTOS[k].curto }), T().dado(x.atributos[k], { rotulo: K().ATRIBUTOS[k].nome + " d" + x.atributos[k] })]); })),
            el("span.t-mini", { texto: x.pv + " PV · " + x.pd + " PD · natureza " + K().NATUREZAS[x.natureza].nome.toLowerCase() }),
            el("span.t-mini.o2-assist__concede", { texto: "Em d6: " + x.pericias.map(nomeDaChave).concat(x.aptidoes.map(function (a) { return "Aptidão (" + a + ")"; })).join(", ") + "." })];
        }),
      ]);
    }
    /* O que a vocação pede por dentro, e as relações do começo. */
    function rEscolhas() {
      var G = st.r.rapida, pede = pedeAgora(), v = K().vocacao(G.vocacaoId), oc = K().ocupacao(G.ocupacaoId), partes = [];
      if (!v || !oc || !oc.atributos) return el("p.o2-motivo", { texto: "Escolha a vocação e a ocupação primeiro." });
      if (pede === "atributo") partes.push(cartoes("focado", v.nome + ": atributo", K().ORDEM_ATRIBUTOS.map(function (k) { return { id: k }; }), G.escolhas.atributo, function (id) { G.escolhas.atributo = id; }, function (x) { return [el("strong", { texto: K().ATRIBUTOS[x.id].nome + " (d" + oc.atributos[x.id] + ")" })]; }));
      if (pede === "proficiencia") partes.push(cartoes("marcial", v.nome + ": proficiência", [{ id: "historica" }, { id: "tatica" }], G.escolhas.proficiencia, function (id) { G.escolhas.proficiencia = id; }, function (x) { return [el("strong", { texto: "Armas " + (x.id === "tatica" ? "táticas" : "históricas") })]; }));
      if (pede === "pericia") {
        var opc = K().listaDePericias().filter(function (p) { return p.chave !== "aptidao"; }).map(function (p) { return { valor: p.chave, rotulo: K().nomeDaPericia(null, p.chave) + (oc.pericias.indexOf(p.chave) >= 0 ? " (d6 → d8)" : " (d4 → d8)") }; });
        K().TODAS_ESPECIALIZACOES.forEach(function (e) { opc.push({ valor: "aptidao:" + e, rotulo: "Aptidão (" + e + ")" + (oc.aptidoes.indexOf(e) >= 0 ? " (d6 → d8)" : " (d4 → d8)") }); });
        partes.push(UI().campo({ rotulo: v.nome + ": perícia que vai a d8", tipo: "selecao", valor: G.escolhas.pericia || "", opcoes: [{ valor: "", rotulo: "Escolha…" }].concat(opc), aoMudar: function (x) { G.escolhas.pericia = x; mudou(); desenhar(); } }));
      }
      if (v.habilidade === "voc_talentoso") partes.push(el("div.o2-aviso", {}, [
        el("p", { texto: "O Playtest Gamma dá um poder geral ao Talentoso, mas ainda não publica a lista. Escreva um combinado com o Mestre ou deixe pendente." }),
        UI().campo({ rotulo: "Nome do poder (personalizado)", valor: G.poder.nome, limite: 80, aoDigitar: true, aoMudar: function (x) { G.poder.nome = x; mudou(); atualizarResumo(); } }),
        UI().campo({ rotulo: "O que ele faz", tipo: "area", valor: G.poder.texto, limite: 1200, aoDigitar: true, aoMudar: function (x) { G.poder.texto = x; mudou(); } }),
      ]));
      if (!partes.length) partes.push(el("p.t-mini", { texto: v.nome + " não pede outra escolha." }));
      var pt = pontosAgora();
      partes.push(el("h4.t-secao", { texto: "Relações" }));
      partes.push(el("p.t-mini", { texto: "Metade do dado de Emoção em pontos" + (pt.extra ? ", mais " + pt.extra + " da vocação" : "") + ". Uma Afinidade gasta 1, um Vínculo 2 e uma Devoção 3. Dá para guardar e criar durante o jogo." }));
      partes.push(el("p.o2-contador.o2-assist__contador" + (pt.gastos > pt.total ? ".o2-contador--erro" : ""), { role: "status", "aria-live": "polite", texto: pt.gastos + " de " + pt.total + " pontos usados" }));
      G.relacoes.forEach(function (r, i) {
        partes.push(el("div.o2-criar__campos.o2-assist__relacao", {}, [
          UI().campo({ rotulo: "Com quem ou com o quê", valor: r.nome, limite: 80, aoDigitar: true, ajuda: "Pessoa, organização, lugar ou ideia.", aoMudar: function (x) { r.nome = x; mudou(); } }),
          UI().campo({ rotulo: "Grau", tipo: "selecao", valor: String(r.grau), opcoes: [1, 2, 3].map(function (n) { return { valor: String(n), rotulo: K().GRAUS_RELACAO[n].nome + " (" + n + ")" }; }), aoMudar: function (x) { r.grau = Number(x); mudou(); desenhar(); } }),
          T().botao("Tirar", function () { G.relacoes.splice(i, 1); mudou(); desenhar(); }, { rotulo: "Tirar a relação " + (r.nome || i + 1) }),
        ]));
      });
      partes.push(T().botao("Adicionar relação", function () { G.relacoes.push({ nome: "", descricao: "", grau: 1 }); mudou(); desenhar(); }, { motivo: pt.gastos >= pt.total ? "Sem pontos livres." : "" }));
      return el("div.pilha", {}, partes);
    }
    function pontosAgora() {
      var G = st.r.rapida, oc = K().ocupacao(G.ocupacaoId), v = K().vocacao(G.vocacaoId);
      var base = oc && oc.atributos ? Math.floor(oc.atributos.emocao / 2) : 0, h = v && K().HABILIDADES[v.habilidade];
      var extra = h && h.motor && h.motor.tipo === "relacoesExtra" ? h.motor.porPatamar[0].valor : 0;
      return { total: base + extra, extra: extra, gastos: G.relacoes.reduce(function (n, r) { return n + r.grau; }, 0) };
    }
    function rEquipamento() {
      var G = st.r.rapida, b = blocoRapida(false), semItens = blocoRapida(true);
      if (!semItens) return el("p.o2-motivo", { texto: "Escolha perfil, vocação e ocupação primeiro: a carga depende do Físico." });
      var atual = b || semItens, esp = R().espacosDeCompra(atual), c = R().carga(atual), sabe = R().proficiencias(atual);
      var busca = String(G.busca || "").trim().toLowerCase();
      var contador = el("p.o2-contador.o2-assist__contador.o2-assist__contador--preso", { role: "status", "aria-live": "polite", texto: "Riqueza " + K().RIQUEZAS[atual.riqueza.categoria].nome + " · compras " + esp.filter(function (e) { return e.total; }).map(function (e) { return "preço " + e.romano + ": " + e.livres + " de " + e.total; }).join(", ") + " · carga " + T().numero(c.usados) + "/" + c.limite + (c.estado === "lento" ? " (lento)" : c.estado === "impossivel" ? " (acima do máximo)" : "") });
      return el("div.pilha", {}, [
        el("p", { texto: "Cada item ocupa um espaço de compra do preço dele (ou de um preço maior). Espaço de compra não é espaço de carga: a carga vem do Físico." }),
        contador,
        G.itens.length ? el("ul.o2-assist__comprados", {}, G.itens.map(function (id, i) { var x = K().equipamento(id); return el("li", {}, [el("span", { texto: x.nome + " (" + K().PRECOS[x.preco].romano + ", " + T().numero(x.espacos) + " esp.)" }), T().botao("Tirar", function () { G.itens.splice(i, 1); mudou(); desenhar(); }, { rotulo: "Tirar " + x.nome })]); })) : el("p.t-mini", { texto: "Nada comprado ainda. Dá para comprar depois, na ficha." }),
        UI().campo({ rotulo: "Buscar no arsenal", valor: G.busca, limite: 40, aoDigitar: true, aoMudar: function (v) { G.busca = v; pintar(); } }),
        lista = el("div.pilha.o2-assist__grupos"),
        (pintar(), null),
      ]);
      function pintar() {
        busca = String(G.busca || "").trim().toLowerCase();
        U.trocar(lista, Object.keys(K().GRUPOS_ARSENAL).map(function (g) {
          var itens = K().ARSENAL.filter(function (x) { return x.grupo === g && x.preco > 0 && (!busca || (x.nome + " " + (x.texto || "")).toLowerCase().indexOf(busca) >= 0); });
          if (!itens.length) return null;
          return el("details.o2-assist__grupo", { open: !!busca || G.grupoAberto === g, ontoggle: function (ev) { if (ev.currentTarget.open) G.grupoAberto = g; } }, [
            el("summary", { texto: K().GRUPOS_ARSENAL[g] + " (" + itens.length + ")" }),
            el("ul.o2-assist__loja", {}, itens.map(function (x) {
              var cabe = R().espacoPara(atual, x.preco), semTreino = x.tipo === "arma" && x.treino !== "simples" && sabe.indexOf(x.treino) < 0;
              return el("li.o2-assist__produto", {}, [
                el("span", {}, [el("strong", { texto: x.nome }), el("span.t-mini", { texto: " preço " + K().PRECOS[x.preco].romano + " · " + T().numero(x.espacos) + " esp. · " + K().resumoDoItem(x) }), semTreino ? el("span.t-mini.o2-aviso-mini", { texto: " Sem proficiência: −2 passos." }) : null]),
                bt("Comprar", function () { G.itens.push(x.id); mudou(); desenhar(false, "compra-" + x.id); }, { rotulo: "Comprar " + x.nome, motivo: cabe ? "" : "Sem espaço de compra " + K().PRECOS[x.preco].romano + "." }, "compra-" + x.id),
              ]);
            })),
          ]);
        }).filter(Boolean));
      }
      var lista;
    }
    function errosRapida() {
      var G = st.r.rapida, l = [];
      if (!String(G.nome).trim()) l.push(["identidade", "Dê um nome ao personagem."]);
      if (!G.perfil) l.push(["perfil", "Escolha o perfil."]);
      if (!G.vocacaoId) l.push(["vocacao", "Escolha a vocação."]);
      if (!G.ocupacaoId) l.push(["ocupacao", "Escolha a ocupação."]);
      if (l.length > (String(G.nome).trim() ? 0 : 1)) return l;
      R().conferirRapida(montarRapida()).erros.forEach(function (e) { l.push(["escolhas", e]); });
      var pt = pontosAgora();
      if (pt.gastos > pt.total) l.push(["escolhas", "As relações usam " + pt.gastos + " pontos, e a Emoção de agora dá " + pt.total + "."]);
      if (l.length > (String(G.nome).trim() ? 0 : 1)) return l;
      var r = R().deRapida(montarRapida());
      if (!r.ok) r.erros.forEach(function (e) { l.push(["equipamento", e]); });
      else if (R().carga(r.bloco).estado === "impossivel") l.push(["equipamento", "A carga passa do dobro do Físico: tire algum item."]);
      return l;
    }

    /* ---------------- PRONTA ---------------- */
    function pEscolher() {
      var P = st.r.pronta, p = K().preset(P.preset);
      var grupos = [["gamma-contemporaneo", FONTE["gamma-contemporaneo"] + " (contemporâneo)"], ["alpha-contemporaneo", FONTE["alpha-contemporaneo"] + " (contemporâneo, versão anterior)"], ["beta-vigilia", FONTE["beta-vigilia"] + " (Contos da Vigília)"]].filter(function (g) { return !P.filtro || P.filtro === g[0]; });
      return el("div.pilha", {}, [
        el("fieldset.o2-assist__opcoes.o2-assist__opcoes--linha", {}, [el("legend", { texto: "Fonte" })].concat([["", "Todas"], ["gamma-contemporaneo", "Gamma"], ["alpha-contemporaneo", "Alpha"], ["beta-vigilia", "Beta"]].map(function (f) {
          return el("label.o2-assist__radio", {}, [el("input", { type: "radio", name: "o2-filtro", checked: P.filtro === f[0], onchange: function () { P.filtro = f[0]; desenhar(); } }), el("span", { texto: f[1] })]);
        }))),
        el("div.o2-presets", {}, grupos.map(function (g) {
          return el("section.o2-presets__grupo", { "aria-label": g[1] }, [
            el("h4.o2-presets__titulo", { texto: g[1] }),
            el("div.o2-presets__lista", { role: "radiogroup", "aria-label": g[1] }, K().PRESETS.filter(function (x) { return x.perfilRegras === g[0]; }).map(function (x) {
              var sel = P.preset === x.id;
              return el("button.o2-preset" + (sel ? ".o2-preset--escolhido" : ""), { type: "button", role: "radio", "aria-checked": String(sel), onclick: function () { escolherPreset(x); } }, [
                x.imagem ? el("img.o2-preset__retrato", { src: U.url("assets/ordem2/" + x.imagem + ".webp"), alt: "", width: 56, height: 56, loading: "lazy" }) : null,
                el("span.o2-preset__nome", { texto: x.nome }),
                el("span.o2-preset__sub", { texto: K().PERFIS[x.perfil].nome + (x.vocacao ? " · " + K().vocacao(x.vocacao.id).nome : "") + " · nível " + x.nivel }),
                el("span.o2-preset__rec", { texto: "PV " + x.pv + " · PD " + x.pd }),
                sel ? el("span.o2-preset__marca", { texto: "✓ escolhida" }) : null,
              ]);
            })),
          ]);
        })),
        p ? el("div.pilha", {}, [
          previaDoPreset(p),
          campoNome(P, P.nome && P.nome !== P.nomeDoPreset ? "Nome editado: fica o seu, mesmo trocando de ficha." : "Pode usar o nome original ou editar antes de copiar."),
          P.nome && P.nome !== (p.nomeCompleto || p.nome) && P.nome !== P.nomeDoPreset ? T().botao("Usar o nome original (" + (p.nomeCompleto || p.nome) + ")", function () { P.nome = p.nomeCompleto || p.nome; P.nomeDoPreset = P.nome; mudou(); desenhar(); }) : null,
          campoCampanha(P),
          linha("Uma ficha pronta entra em qualquer campanha de Ordem II: as regras são as mesmas; nada é convertido."),
        ]) : el("p.t-mini", { texto: "Escolha um personagem para ver a prévia." }),
      ]);
    }
    function escolherPreset(x) {
      var P = st.r.pronta;
      var original = x.nomeCompleto || x.nome;
      /* Nome digitado à mão não é sobrescrito sem aviso. */
      if (!P.nome || P.nome === P.nomeDoPreset) { P.nome = original; P.nomeDoPreset = original; }
      P.preset = x.id; mudou(); desenhar();
    }

    /* ---------------- LIVRE ---------------- */
    function ajudaDaOcupacao() { return "Do catálogo (" + K().ocupacoes(st.r.livre.ambientacao).map(function (x) { return x.nome; }).join(", ") + ") ou outra."; }
    function lIdentidade() {
      var L = st.r.livre;
      return el("div.pilha", {}, [
        campoNome(L),
        campoCampanha(L),
        seletorDePerfil(L),
        UI().campo({ rotulo: "Vocação", tipo: "selecao", valor: L.vocacaoPropria !== "" ? "__propria" : L.vocacaoId, ajuda: "Opcional. As escolhas internas (atributo, perícia, proficiência) ficam na ficha.", opcoes: [{ valor: "", rotulo: "Definir depois" }].concat(K().VOCACOES.map(function (v) { return { valor: v.id, rotulo: v.nome }; })).concat([{ valor: "__propria", rotulo: "Personalizada…" }]), aoMudar: function (v) { L.vocacaoId = v === "__propria" ? "" : v; L.vocacaoPropria = v === "__propria" ? "Vocação própria" : ""; mudou(); desenhar(); } }),
        L.vocacaoPropria !== "" ? UI().campo({ rotulo: "Nome da vocação", valor: L.vocacaoPropria, limite: 80, aoDigitar: true, aoMudar: function (v) { L.vocacaoPropria = v || " "; mudou(); } }) : null,
        el("div", { "data-o2-ocupacao": "1" }, [UI().campo({ rotulo: "Ocupação", valor: L.ocupacao, limite: 80, ajuda: ajudaDaOcupacao(), aoDigitar: true, aoMudar: function (v) { L.ocupacao = v; mudou(); atualizarResumo(); } })]),
        UI().campo({ rotulo: "Natureza", tipo: "selecao", valor: L.natureza, ajuda: "Diz quantos PV e PD cada nível seguinte dá.", opcoes: [{ valor: "", rotulo: "Definir depois" }].concat(K().ORDEM_NATUREZAS.map(function (k) { return { valor: k, rotulo: K().NATUREZAS[k].nome + " — " + K().NATUREZAS[k].texto }; })), aoMudar: function (v) { L.natureza = v; mudou(); atualizarResumo(); } }),
        el("label.r-marca", {}, [el("input", { type: "checkbox", checked: L.gamma, onchange: function (ev) { L.gamma = ev.currentTarget.checked; mudou(); } }), el("span", { texto: "Usar a tabela de níveis do Gamma (patamar pelo nível)" })]),
        UI().campo({ rotulo: "Nível inicial (1–10)", tipo: "selecao", valor: String(L.nivel), ajuda: "Informar um nível maior não concede melhorias dos níveis anteriores: a ficha começa com os valores que você der.", opcoes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return { valor: String(n), rotulo: String(n) }; }), aoMudar: function (v) { L.nivel = Number(v); mudou(); atualizarResumo(); } }),
      ]);
    }
    function lDados() {
      var L = st.r.livre;
      return el("div.pilha", {}, [
        el("p.t-mini", { texto: "Começam com o padrão: d6 nos atributos e 16 PV / 12 PD. Perícias começam em d4; perícias, habilidades, armas, relações e a narrativa se preenchem depois, na ficha." }),
        el("div.o2-criar__campos", {}, K().ORDEM_ATRIBUTOS.map(function (k) {
          return UI().campo({ rotulo: K().ATRIBUTOS[k].nome, tipo: "selecao", valor: String(L.atributos[k]), opcoes: opcoesDeDado(DADOS.concat([20])), ajuda: L.atributos[k] === 20 ? "d20 só com efeito paranormal." : "", aoMudar: function (v) { L.atributos[k] = Number(v); mudou(); desenhar(); } });
        })),
        el("div.o2-criar__campos", {}, [
          UI().campo({ rotulo: "PV", tipo: "numero", valor: String(L.pv), aoDigitar: true, aoMudar: function (v) { L.pv = U.inteiro(v, 16); mudou(); atualizarResumo(); } }),
          UI().campo({ rotulo: "PD", tipo: "numero", valor: String(L.pd), aoDigitar: true, aoMudar: function (v) { L.pd = U.inteiro(v, 12); mudou(); atualizarResumo(); } }),
        ]),
      ]);
    }
    function errosLivre() {
      var L = st.r.livre, l = [];
      if (!String(L.nome).trim()) l.push(["identidade", "Dê um nome ao personagem."]);
      if (!L.perfil) l.push(["identidade", "Escolha o perfil."]);
      if (!(L.pv >= 1) || !(L.pd >= 1)) l.push(["dados", "PV e PD precisam ser pelo menos 1."]);
      return l;
    }
    function errosPronta() {
      var P = st.r.pronta, l = [];
      if (!P.preset) l.push(["escolher", "Escolha a ficha pronta."]);
      if (!String(P.nome).trim()) l.push(["escolher", "Dê um nome ao personagem."]);
      return l;
    }

    /* ---------------- REVISÃO ---------------- */
    function secao(titulo, etapa, linhas) {
      var i = etapas().map(function (e) { return e[0]; }).indexOf(etapa);
      return el("section.o2-assist__secao", {}, [
        el("div.o2-assist__secao-topo", {}, [el("h4", { texto: titulo }), T().botao("Editar", function () { st.revisar = true; ir(i); }, { rotulo: "Editar " + titulo })]),
        el("dl.o2-pares", {}, linhas.filter(Boolean).map(function (l) { return linhaPar(l[0], l[1]); })),
      ]);
    }
    function revisao() {
      var d = D(), partes = [], erros = [], pr;
      if (st.modo === "rapida") {
        var G = d, b = blocoRapida(false), v = K().vocacao(G.vocacaoId), oc = K().ocupacao(G.ocupacaoId);
        erros = errosRapida();
        partes.push(secao("Identidade", "identidade", [["Nome", G.nome || "—"], G.conceito ? ["Conceito", G.conceito] : null, ["Campanha", G.campanhaId ? nomeCampanha(G.campanhaId) : "Sem campanha"], ["Nível inicial", "1 (iniciante)"]]));
        partes.push(secao("Perfil", "perfil", [["Perfil", G.perfil ? K().PERFIS[G.perfil].nome : "—"]].concat(b ? habilidadesDe(b, "perfil") : [])));
        partes.push(secao("Vocação", "vocacao", [["Vocação", v ? v.nome : "—"]].concat(b ? habilidadesDe(b, "vocacao") : [])));
        partes.push(secao("Ocupação", "ocupacao", oc && oc.atributos ? [["Ocupação", oc.nome], ["Dados", K().ORDEM_ATRIBUTOS.map(function (k) { return K().ATRIBUTOS[k].nome + " d" + oc.atributos[k]; }).join(" · ")], ["PV / PD", b ? R().pvMax(b) + " / " + R().pdMax(b) + (R().pvMax(b) !== oc.pv || R().pdMax(b) !== oc.pd ? " (" + oc.pv + " / " + oc.pd + " da ocupação, mais a vocação)" : "") : oc.pv + " / " + oc.pd], ["Natureza", K().NATUREZAS[oc.natureza].nome + ": " + K().NATUREZAS[oc.natureza].texto], b ? ["Perícias", b.base.pericias.filter(function (p) { return R().dadoDaPericia(b, p) > 4; }).map(function (p) { return R().nomeDaPericia(b, p) + " d" + R().dadoDaPericia(b, p); }).join(", ")] : null] : [["Ocupação", "—"]]));
        if (b) {
          var pr2 = R().proficiencias(b), rel = R().pontosDeRelacao(b), cg = R().carga(b);
          partes.push(secao("Escolhas", "escolhas", [["Proficiências", ["simples"].concat(pr2.filter(function (x) { return x !== "simples"; })).map(function (x) { return K().TREINOS[x].nome; }).join(", ")], ["Relações", b.relacoes.length ? b.relacoes.map(function (r) { return r.nome + " (" + K().GRAUS_RELACAO[r.grau].nome + ")"; }).join(", ") : "nenhuma ainda"], ["Pontos de relação", rel.gastos + " usados, " + rel.livres + " livres"], v.habilidade === "voc_talentoso" ? ["Poder geral", G.poder.nome ? G.poder.nome + " (personalizado)" : "pendente: o playtest ainda não traz a lista"] : null]));
          partes.push(secao("Equipamento", "equipamento", [["Riqueza", K().RIQUEZAS[b.riqueza.categoria].nome], ["Itens", b.itens.map(function (x) { return x.nome + (x.empunhado ? " (na mão)" : x.vestido ? " (vestido)" : ""); }).join(", ") || "nenhum"], ["Carga", T().numero(cg.usados) + " de " + cg.limite + (cg.estado === "lento" ? " — lento até largar algo" : "")]]));
        }
      } else if (st.modo === "pronta") {
        var p = K().preset(d.preset); erros = errosPronta();
        partes.push(secao("Ficha", "escolher", [["Personagem", p ? (p.nomeCompleto || p.nome) : "—"], ["Nome da cópia", d.nome || "—"], ["Fonte", p ? FONTE[p.perfilRegras] : "—"], ["Campanha", d.campanhaId ? nomeCampanha(d.campanhaId) : "Sem campanha"], p ? ["Perfil", K().PERFIS[p.perfil].nome + (p.vocacao ? " · " + K().vocacao(p.vocacao.id).nome : "") + (p.ocupacao ? " · " + p.ocupacao : "") + " · nível " + p.nivel] : null, p ? ["Dados", "Físico d" + p.atributos.fisico + " · Mente d" + p.atributos.mente + " · Emoção d" + p.atributos.emocao] : null, p ? ["PV / PD", p.pv + " / " + p.pd + " (os do playtest)"] : null, p ? ["Habilidades (efeito atual)", p.habilidades.map(function (h) { return (K().HABILIDADES[K().refDeHabilidade(h.id)] || {}).nome || h.id; }).join(", ")] : null]));
      } else {
        erros = errosLivre();
        partes.push(secao("Identidade", "identidade", [["Nome", d.nome || "—"], ["Campanha", d.campanhaId ? nomeCampanha(d.campanhaId) : "Sem campanha"], ["Perfil", d.perfil ? K().PERFIS[d.perfil].nome : "—"], ["Vocação", d.vocacaoPropria.trim() || (d.vocacaoId ? K().vocacao(d.vocacaoId).nome : "a definir na ficha")], ["Natureza", d.natureza ? K().NATUREZAS[d.natureza].nome : "a definir na ficha"], ["Ocupação", d.ocupacao || "a preencher na ficha"], ["Nível inicial", String(d.nivel)]]));
        partes.push(secao("Dados e recursos", "dados", K().ORDEM_ATRIBUTOS.map(function (k) { return [K().ATRIBUTOS[k].nome, "d" + d.atributos[k]]; }).concat([["PV / PD", d.pv + " / " + d.pd], ["Perícias", "d4 em todas (ajuste na ficha)"]])));
      }
      return el("div.pilha", {}, [
        erros.length ? el("div.o2-erros-revisao", { role: "alert" }, [el("p", {}, [el("strong", { texto: "Falta resolver antes de criar:" })]), el("ul", {}, erros.map(function (e) { var i = etapas().map(function (x) { return x[0]; }).indexOf(e[0]); return el("li", {}, [el("span", { texto: e[1] + " " }), T().botao("Corrigir", function () { st.revisar = true; ir(i); })]); }))]) : null,
      ].concat(partes).concat([linha("Resumo, história e aparência são opcionais: dá para preencher depois, na ficha.")]));
    }
    function habilidadesDe(b, origem) { return b.habilidades.filter(function (h) { return h.origem === origem; }).map(function (h) { return [h.nome, h.texto]; }); }
    function linha(t) { return el("p.t-mini", { texto: t }); }

    /* ---------------- O RESUMO LATERAL ---------------- */
    var resumoAlvo = el("div.o2-assist__resumo-corpo");
    function atualizarResumo() {
      if (!st.modo) return;
      var d = D(), l = [];
      if (st.modo === "pronta") {
        var p = K().preset(d.preset);
        l = [["Nome", d.nome || "—"], ["Ficha", p ? p.nome : "—"], ["Fonte", p ? FONTE[p.perfilRegras] : "—"], p ? ["PV / PD", p.pv + " / " + p.pd] : null];
      } else {
        if (st.modo === "rapida") {
          var b = blocoRapida(false), oc = K().ocupacao(d.ocupacaoId), v = K().vocacao(d.vocacaoId), at = oc && oc.atributos;
          l = [["Nome", d.nome || "—"], ["Perfil", d.perfil ? K().PERFIS[d.perfil].nome : "—"], ["Vocação", v ? v.nome : "—"], ["Ocupação", oc ? oc.nome : "—"], at ? ["Dados", K().ORDEM_ATRIBUTOS.map(function (k) { return K().ATRIBUTOS[k].curto + " d" + at[k]; }).join(" · ")] : null, b ? ["PV / PD", R().pvMax(b) + " / " + R().pdMax(b)] : null, b && b.itens.length ? ["Itens", String(b.itens.length)] : null];
        } else l = [["Nome", d.nome || "—"], ["Perfil", d.perfil ? K().PERFIS[d.perfil].nome : "—"], ["Ocupação", d.ocupacao || "—"], ["Dados", K().ORDEM_ATRIBUTOS.map(function (k) { return K().ATRIBUTOS[k].curto + " d" + d.atributos[k]; }).join(" · ")], ["PV / PD", d.pv + " / " + d.pd]];
      }
      U.trocar(resumoAlvo, [el("dl.o2-pares", {}, l.filter(Boolean).map(function (x) { return linhaPar(x[0], x[1]); }))]);
    }

    /* ---------------- A MOLDURA ---------------- */
    function conteudoDaEtapa() {
      var k = chaveEtapa();
      if (k === "revisao") return revisao();
      if (st.modo === "rapida") return { identidade: rIdentidade, perfil: function () { return seletorDePerfil(st.r.rapida); }, vocacao: rVocacao, ocupacao: rOcupacao, escolhas: rEscolhas, equipamento: rEquipamento }[k]();
      if (st.modo === "pronta") return pEscolher();
      return { identidade: lIdentidade, dados: lDados }[k]();
    }
    function desenhar(navegou, foco) {
      var rolador = raiz.closest(".r-modal__corpo");
      var y = rolador ? rolador.scrollTop : 0;
      if (!st.modo) { U.trocar(raiz, [telaDeModo()]); focarTitulo(); return; }
      var l = etapas(), i = st.etapa[st.modo], ultimo = i === l.length - 1;
      var titulo = el("h3.o2-assist__titulo", { tabindex: "-1", texto: l[i][1] });
      U.trocar(raiz, [
        el("div.o2-assist__cabeca", {}, [
          T().botao("← Trocar o modo", function () { st.modo = null; st.focarTitulo = true; desenhar(true); }, { classe: "r-botao--fantasma" }),
          el("p.o2-assist__modo-atual", {}, [el("strong", { texto: MODOS[st.modo].titulo }), MODOS[st.modo].selo ? el("span.r-etiqueta", { texto: MODOS[st.modo].selo }) : null]),
        ]),
        el("ol.o2-assist__passos", { "aria-label": "Etapas" }, l.map(function (e, j) {
          var estado = j === i ? "atual" : j <= st.alcancada[st.modo] ? "visitada" : "futura";
          var rot = (j === i ? "▶ " : j < i || j <= st.alcancada[st.modo] ? "✓ " : "") + (j + 1) + ". " + e[1];
          return el("li.o2-assist__passo.o2-assist__passo--" + estado, { "aria-current": j === i ? "step" : null }, [
            estado === "visitada" ? el("button.o2-assist__passo-botao", { type: "button", onclick: function () { ir(j); } }, [el("span", { texto: rot })]) : el("span", { texto: rot + (estado === "futura" ? " (a seguir)" : "") }),
          ]);
        })),
        el("p.o2-assist__contagem", { texto: "Passo " + (i + 1) + " de " + l.length + " · " + l[i][1] }),
        titulo,
        el("div.o2-assist__grade", {}, [
          el("div.o2-assist__etapa", {}, [conteudoDaEtapa()]),
          el("aside.o2-assist__resumo", { "aria-label": "Resumo" }, [el("details", { open: !(global.matchMedia && global.matchMedia("(max-width: 760px)").matches) }, [el("summary", { texto: "Resumo" }), resumoAlvo])]),
        ]),
        rodape(i, ultimo),
      ]);
      atualizarResumo(); avisarAmbientacao();
      if (rolador) rolador.scrollTop = navegou ? 0 : y;
      if (foco) { var b = raiz.querySelector('[data-foco="' + foco + '"]'); if (b && !b.disabled) b.focus(); else if (b) { var irmao = b.parentNode.querySelector("button:not([disabled])"); if (irmao) irmao.focus(); } }
      focarTitulo();
    }
    function focarTitulo() { if (!st.focarTitulo) return; st.focarTitulo = false; var t = raiz.querySelector(".o2-assist__titulo"); if (t) t.focus(); }
    function rodape(i, ultimo) {
      var acao = st.modo === "pronta" ? "Copiar ficha" : "Criar ficha";
      return el("div.o2-assist__rodape", {}, [
        T().botao("Voltar", function () { if (i === 0) { st.modo = null; st.focarTitulo = true; desenhar(true); } else ir(i - 1); }, { grande: true, classe: "r-botao--fantasma" }),
        st.revisar && !ultimo ? T().botao("Voltar à revisão", function () { st.revisar = false; ir(etapas().length - 1); }, { grande: true }) : null,
        ultimo ? el("button.r-botao.r-botao--principal.o2-assist__criar", { type: "button", disabled: st.ocupado, "aria-busy": st.ocupado ? "true" : "false", onclick: function () { concluir(); } }, [el("span", { texto: st.ocupado ? "Enviando…" : acao })])
          : T().botao("Continuar", function () { ir(i + 1); }, { grande: true, classe: "r-botao--principal" }),
      ]);
    }
    /* ---------------- O ENVIO ---------------- */
    function montarFicha() {
      var d = D(), bloco;
      if (st.modo === "pronta") bloco = R().dePreset(d.preset);
      else if (st.modo === "livre") bloco = R().normalizar({ versaoRegras: K().REGRAS.versao, ambientacao: d.ambientacao, modoCriacao: "livre", progressao: d.gamma ? "gamma" : "", natureza: d.natureza, riqueza: { categoria: K().RIQUEZA_INICIAL }, perfil: d.perfil, ocupacao: { nome: d.ocupacao, personalizada: true }, nivel: d.nivel, base: { atributos: d.atributos }, recursos: { pv: { max: d.pv, atual: d.pv }, pd: { max: d.pd, atual: d.pd } } });
      if (st.modo === "livre") {
        /* Só as habilidades do catálogo de perfil e vocação entram sozinhas. */
        R().definirPerfil(bloco, d.perfil);
        if (d.vocacaoId || d.vocacaoPropria.trim()) R().definirVocacao(bloco, d.vocacaoId, { nome: d.vocacaoPropria.trim() });
        bloco.recursos.pv.atual = R().pvMax(bloco); bloco.recursos.pd.atual = R().pdMax(bloco);
      }
      if (st.modo === "rapida") { var g = R().deRapida(montarRapida()); if (!g.ok) return { ok: false, erro: g.erros[0] }; bloco = g.bloco; }
      return { ok: true, ficha: global.RAMAFicha.criarFicha({ nome: String(d.nome).trim(), tipoFicha: "ordem2", campanhaId: d.campanhaId || null, ordem2: bloco }) };
    }
    var envio = UI().criacaoDeFicha({ janela: function () { return m; }, contexto: "criação da ficha de Ordem II" });
    /* O que vai para a ficha; a busca e os filtros da tela, não. */
    function preenchido() {
      var d = Object.assign({}, D());
      ["busca", "grupoAberto", "filtro"].forEach(function (k) { delete d[k]; });
      return [st.modo, d];
    }
    function errosDoModo() { return st.modo === "rapida" ? errosRapida() : st.modo === "pronta" ? errosPronta() : errosLivre(); }
    async function concluir() {
      if (st.ocupado) return;
      var erros = errosDoModo();
      if (erros.length) { UI().avisoAtencao(erros[0][1]); return; }
      st.ocupado = true; desenhar();
      var saiu = await envio.enviar({
        botao: st.modo === "pronta" ? "Copiar ficha" : "Criar ficha",
        rascunho: preenchido,
        montar: async function () {
          if (!(await ambientacaoPronta())) return null;
          /* O formulário continua editável enquanto se espera: vale o de agora. */
          var falta = errosDoModo();
          if (falta.length) { UI().avisoAtencao(falta[0][1]); return null; }
          var f = montarFicha(); if (!f.ok) UI().avisoAtencao(f.erro); return f.ok ? f.ficha : null;
        },
      });
      if (saiu) return;
      st.ocupado = false; desenhar();
    }

    m = UI().modal({
      titulo: "Nova ficha — Ordem Paranormal RPG II (Experimental)", classe: "o2-janela o2-janela-criar", largo: true, conteudo: [raiz], fundoFecha: true,
      podeFechar: function () {
        if (st.ocupado) { UI().avisoAtencao("Enviando a ficha: espere terminar."); return false; }
        if (!st.alterado || st.descartar) return true;
        UI().modal({ titulo: "Sair da criação?", classe: "o2-janela", exigeDecisao: true, conteudo: [el("p", { texto: "As escolhas feitas aqui ainda não viraram uma ficha." })], botoes: [
          { rotulo: "Continuar no formulário", classe: "r-botao--principal" },
          { rotulo: "Descartar", classe: "r-botao--perigo", aoClicar: function (f) { f(); st.descartar = true; m.fechar(); } },
        ] });
        return false;
      },
    });
    st.focarTitulo = true;
    desenhar(true);
    /* v9.21: Perfis, Vocações e Ocupações Homebrew da conta (uma viagem). */
    if (global.RAMAOrdem2Homebrew) global.RAMAOrdem2Homebrew.carregarBiblioteca().then(function (r) { if (r && (r.perfis.length || r.ocupacoes.length || (r.vocacoes || []).length)) desenhar(); });
    return m;
  }

  global.RAMAOrdem2Criar = { abrir: abrir, previaDoPreset: previaDoPreset, AMB: AMB };
})(window);
