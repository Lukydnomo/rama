/* =====================================================================
   R.A.M.A. — Hora de Aventura · Homebrew na ficha e na mesa
   ---------------------------------------------------------------------
   O lado da página das criações próprias de Hora de Aventura. As
   definições são normalizadas pelo motor (js/hda/regras.js — efeitos
   só declarativos, chave versionada) e a ficha guarda a CÓPIA: editar
   na biblioteca não muda nada em jogo até a pessoa atualizar.

     carregarBiblioteca()  as criações da conta (e as compartilhadas):
                           proezas, estados, ações, defeitos, objetos e
                           criaturas de Hora de Aventura
     deRegistro(reg)       { tipo, def } a partir do registro da biblioteca
     previa(tipo, def)     as linhas curtas de prévia
     copiasDaFicha / versoesNovas / atualizarVersao
                           o painel de versões (js/homebrew-versoes.js)
   ===================================================================== */

(function (global) {
  "use strict";

  function K() { return global.RAMAHdACatalogo; }
  function M() { return global.RAMAHdAMotor; }
  function R() { return global.RAMAHdA; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function lista(v) { return Array.isArray(v) ? v : []; }

  var TIPOS = ["proeza", "estado", "acao", "defeito", "objeto", "criatura"];
  var ROTULOS = { proeza: "Proeza", estado: "Estado", acao: "Ação", defeito: "Defeito", objeto: "Objeto", criatura: "Criatura" };

  /* O efeito principal do editor de campos (js/homebrew-adaptadores.js)
     vira um efeito declarativo do motor. Nada além destas formas. */
  function efeitoDosCampos(d) {
    var tipo = d.efeito || "";
    if (!tipo || tipo === "nenhum") return null;
    var e = { tipo: tipo, aplicacao: d.aplicacao || "automatico", condicao: d.condicao || "", em: d.em || "acoes" };
    if (d.alcance === "acao" && d.acao) e.acoes = [d.acao];
    else if (d.alcance === "atributo" && d.atributoAlvo) e.atributos = [d.atributoAlvo];
    else if (["fisica", "mental", "social"].indexOf(d.alcance) >= 0) e.escopo = d.alcance;
    if (tipo === "bonus") e.valor = d.valor;
    if (tipo === "automatico") e.valor = d.valor;
    if (tipo === "limiar") e.modo = d.modo === "dificulta" ? "dificulta" : "facilita";
    if (tipo === "substituir") { e.atributo = d.atributoNovo; e.troca = "*"; if (d.acao) e.acoes = [d.acao]; }
    if (tipo === "ignoraEstado") e.estados = d.estadoAlvo ? [d.estadoAlvo] : [];
    if (tipo === "saude") e.valor = d.valor;
    if (tipo === "protecao") { e.reduz = d.valor; e.contraDano = "ataque"; }
    return e;
  }

  function deRegistro(reg) {
    var m = obj(obj(reg).modelo);
    if (!K() || !R()) return null;
    /* A criatura vem do editor de criaturas nativas (js/criaturas.js):
       { tipo: "criatura", sistema: "hda", hda: { … } }. */
    if (obj(reg).tipo === "criatura" && reg.sistema === "hda" && reg.hda && typeof reg.hda === "object") {
      return { tipo: "criatura", def: R().normalizarCriaturaHomebrew(Object.assign({}, reg.hda, { nome: reg.nome, homebrewId: String(reg.id || "local"), resumo: reg.hda.resumo || reg.descricao || "" })) };
    }
    if (m.sistema !== "hda") return null;
    var d = obj(m.def), base = { homebrewId: String(reg.id || "local"), nome: reg.nome };
    var st = m.subtipo;
    if (st === "proeza") {
      var efs = lista(d.efeitos).slice(); var e1 = efeitoDosCampos(d); if (e1) efs.push(e1);
      if (d.narrativo) efs.push({ tipo: "narrativo", texto: d.narrativo });
      return { tipo: "proeza", def: R().normalizarProezaHomebrew(Object.assign(base, { atributo: d.atributo, poderosa: d.poderosa, magica: d.magica, especificar: d.especificar, especificacao: d.especificacao, resumo: d.resumo || reg.descricao || "", efeitos: efs })) };
    }
    if (st === "estado") {
      var ee = lista(d.efeitos).slice();
      /* No estado, o efeito é sempre um prejuízo: −N dados ou sucesso só com 5+. */
      var e2 = d.efeito === "bonus" || d.efeito === "limiar" ? efeitoDosCampos(Object.assign({}, d, { valor: -Math.abs(Number(d.valor) || 1), modo: "dificulta" })) : null;
      if (e2) ee.push(e2);
      return { tipo: "estado", def: R().normalizarEstadoHomebrew(Object.assign(base, { resumo: d.resumo || reg.descricao || "", efeitos: ee, foraDeCombate: d.foraDeCombate, porTurno: d.danoPorTurno ? { dano: 1 } : null })) };
    }
    if (st === "acao") {
      return { tipo: "acao", def: R().normalizarAcaoHomebrew(Object.assign(base, { tipo: d.tipo, atributo: d.atributo, reacao: d.reacao, cooperativa: d.cooperativa, cena: d.cena, sucesso: d.sucesso || reg.descricao || "",
        dificuldades: lista(d.dificuldades).length ? d.dificuldades : [1, 2, 3].map(function (n) { return d["dif" + n] ? { valor: n, texto: d["dif" + n] } : null; }).filter(Boolean),
        magnificos: lista(d.magnificos).length ? d.magnificos : [1, 2, 3].map(function (n) { return d["mag" + n] ? { custo: d["magCusto" + n] || 1, texto: d["mag" + n] } : null; }).filter(Boolean) })) };
    }
    if (st === "defeito") return { tipo: "defeito", def: R().normalizarDefeitoHomebrew(Object.assign(base, { parametro: d.parametro, gatilho: d.gatilho, consequencia: d.consequencia, enfrentamento: d.enfrentamento })) };
    if (["objeto", "arma", "armadura", "narrativo"].indexOf(st) >= 0) {
      var efItem = lista(d.efeitos).slice();
      /* A arma: o bônus de defesa vale nas reações, quando defende com ela. */
      if (st === "arma" && Number(d.reacao) > 0) efItem.push({ tipo: "bonus", valor: Number(d.reacao), em: "reacoes", aplicacao: "condicional", padrao: true, condicao: "defendendo com " + (reg.nome || "a arma") });
      var it = R().itemHomebrew(Object.assign(base, { tipo: st === "objeto" ? (d.especial ? "especial" : "ferramenta") : st, atributo: st === "narrativo" ? "" : d.atributo,
        bonus: st === "narrativo" ? 0 : d.bonus, automaticos: st === "narrativo" ? 0 : d.automaticos, acoes: st === "narrativo" ? [] : d.acao ? [d.acao] : lista(d.acoes), protecao: d.protecao, notas: reg.descricao || d.notas || "", efeitos: efItem }));
      return { tipo: "objeto", def: it };
    }
    if (st === "personagem" || m.grupo === "criatura") {
      var at = {}; M().ATRIBUTOS.forEach(function (a) { if (d[a] !== undefined) at[a] = d[a]; });
      Object.assign(at, obj(d.atributos));
      return { tipo: "criatura", def: R().normalizarCriaturaHomebrew(Object.assign(base, { tipo: d.tipo || d.classificacao, tamanho: d.tamanho, atributos: at, proezas: lista(d.proezas).length ? d.proezas : proezasDoTexto(d.proezasTexto), ajusteSaude: d.ajusteSaude, defeito: d.defeito, resumo: reg.descricao || d.resumo || "" })) };
    }
    return null;
  }

  /* "Voar, Regeneração (exceto fogo)": nomes do Catálogo, especificação
     entre parênteses. Nome desconhecido fica de fora (a prévia avisa). */
  function proezasDoTexto(t) {
    return String(t || "").split(/[\n,;]+/).map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) {
      var m = /^(.*?)\s*\((.*)\)\s*$/.exec(x);
      var nome = m ? m[1] : x, esp = m ? m[2] : "";
      var k = M().chaveDe(nome);
      var d = K().PROEZAS.filter(function (p) { return M().chaveDe(p.nome) === k || p.chave === k; })[0];
      return d ? { proeza: d.chave, especificacao: esp } : null;
    }).filter(Boolean);
  }
  function proezasDesconhecidas(t) {
    return String(t || "").split(/[\n,;]+/).map(function (x) { return x.trim().replace(/\s*\(.*\)\s*$/, ""); }).filter(Boolean).filter(function (n) {
      var k = M().chaveDe(n);
      return !K().PROEZAS.some(function (p) { return M().chaveDe(p.nome) === k || p.chave === k; });
    });
  }

  function nomeAtr(a) { return M() ? M().rotuloAtributo(a) : a; }
  function nomeAcao(k) { var a = (K().ACAO_POR_CHAVE || {})[k]; return a ? a.nome : k; }
  /* +2 / −1 (o sinal de menos tipográfico, como no resto da ficha). */
  function sinal(n) { return n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : String(n); }
  function textoEfeito(e) {
    if (!e) return "";
    /* As formas do livro (Metamorfo, Translúcido…) trazem atributos e
       ações como mapas {chave: bônus}; Partes mecânicas aponta as ações
       para a especificação. Nada disso é lista. */
    if (e.tipo === "forma") {
      var partes = Object.keys(obj(e.atributos)).map(function (a) { return nomeAtr(a) + " " + sinal(e.atributos[a]); })
        .concat(Object.keys(obj(e.acoes)).map(function (a) { return sinal(e.acoes[a]) + " em " + nomeAcao(a); }))
        .concat(Object.keys(obj(e.reacoes)).map(function (a) { return sinal(e.reacoes[a]) + " nas reações a " + nomeAcao(a); }));
      return "forma" + (partes.length ? ": " + partes.join(", ") : "");
    }
    var onde = Array.isArray(e.acoes) ? " em " + e.acoes.map(nomeAcao).join(", ") : e.acoes === "especificacao" ? " nas ações da especificação"
      : Array.isArray(e.atributos) ? " em ações de " + e.atributos.map(nomeAtr).join(", ") : e.escopo ? " em ações " + ({ fisica: "físicas", mental: "mentais", social: "sociais" })[e.escopo] : "";
    var quando = e.aplicacao === "condicional" ? " (se " + (e.condicao || "a situação permitir") + ")" : e.aplicacao === "assistido" ? " (o mestre decide)" : "";
    var papel = e.em === "reacoes" ? " nas reações" : e.em === "ambos" ? " em ações e reações" : "";
    if (e.tipo === "bonus") return sinal(e.valor) + " dado(s)" + onde + papel + quando;
    if (e.tipo === "automatico") return e.valor + " sucesso(s) automático(s)" + onde + papel + quando;
    if (e.tipo === "limiar") return (e.modo === "dificulta" ? "sucesso só com 5+" : "sucesso com 3+") + onde + papel + quando;
    if (e.tipo === "substituir") return "usa " + nomeAtr(e.atributo) + (e.troca ? " no lugar de " + nomeAtr(e.troca) : "") + onde + papel + quando;
    if (e.tipo === "ignoraEstado") return "ignora " + lista(e.estados).map(function (k) { return (M().defEstado(k) || {}).nome || k; }).join(", ");
    if (e.tipo === "saude") return "+" + e.valor + " caixa(s) de saúde";
    if (e.tipo === "protecao") return "reduz " + e.reduz + " nível(is) de dano";
    if (e.tipo === "atributo") return sinal(e.valor) + " em " + nomeAtr(e.atributo);
    if (e.tipo === "narrativo") return "narrativo: " + (e.texto || "a combinar");
    return e.tipo;
  }

  function previa(tipo, d) {
    if (!d) return [];
    if (tipo === "proeza") return [nomeAtr(d.atributo) + (d.poderosa ? " · poderosa (2 espaços)" : " · normal") + (d.magica ? " · mágica" : "") + (d.especificar ? " · especificar: " + (d.especificacao || "o quê") : ""), d.resumo || "(sem texto)"]
      .concat(d.efeitos.map(function (e) { return "Efeito: " + textoEfeito(e); }), d.efeitos.length ? [] : ["Sem efeito automático: a mesa aplica pelo texto."]);
    if (tipo === "estado") return [d.resumo || "(sem texto)"].concat(d.efeitos.map(function (e) { return "Efeito: " + textoEfeito(e); }), d.porTurno ? ["Perde 1 nível de saúde por turno."] : [], d.foraDeCombate ? ["Tira de combate."] : []);
    if (tipo === "acao") return [({ fisica: "Física", mental: "Mental", social: "Social" })[d.tipo] + " · " + nomeAtr(d.atributo) + (d.reacao ? " · reação: " + nomeAtr(d.reacao) : " · sem reação") + (d.cooperativa ? " · cooperativa" : ""), d.sucesso || "(sem texto)"]
      .concat(d.dificuldades.map(function (x) { return "Dificuldade " + x.valor + ": " + x.texto; }), d.magnificos.map(function (x) { return x.custo + "★ " + x.texto; }));
    if (tipo === "defeito") return ["Gatilho: " + (d.gatilho || "—"), "Consequência: " + (d.consequencia || "—"), "Enfrentar: " + (d.enfrentamento || "—") + " → +1 ponto de Herói"];
    if (tipo === "objeto") return [(d.bonus ? "+" + d.bonus + " " : "") + (d.automaticos ? d.automaticos + " automático(s) " : "") + (d.acoes.length ? "em " + d.acoes.map(nomeAcao).join(", ") : d.atributo ? "em ações de " + nomeAtr(d.atributo) : "")]
      .concat(lista(d.efeitos).map(function (e) { return "Efeito: " + textoEfeito(e); }), d.notas ? [d.notas] : []);
    if (tipo === "criatura") return [M().TIPOS[d.tipo].rotulo + " · " + M().TAMANHOS[d.tamanho].rotulo, M().ATRIBUTOS.filter(function (a) { return d.atributos[a] != null; }).map(function (a) { return nomeAtr(a) + " " + d.atributos[a]; }).join(" · ") || "Todos os atributos em 2",
      d.proezas.length ? "Proezas: " + d.proezas.map(function (p) { var x = (K().PROEZA_POR_CHAVE || {})[p.proeza]; return (x ? x.nome : p.proeza) + (p.especificacao ? " (" + p.especificacao + ")" : ""); }).join(", ") : "Sem proezas", d.resumo || ""].filter(Boolean);
    return [];
  }

  /* ---------------- a biblioteca ---------------- */
  var biblioteca = null, carga = null;
  function vazia() { var v = {}; TIPOS.forEach(function (t) { v[t] = []; }); return v; }
  function carregarBiblioteca(forcar) {
    if (biblioteca && !forcar) return Promise.resolve(biblioteca);
    if (carga && !forcar) return carga;
    var API = global.RAMAApi;
    /* Sem servidor (ou sem o motor), a biblioteca fica vazia e não se
       consulta de novo sozinha — só com forcar. */
    if (!API || !API.listarHomebrew || !K() || !R()) { biblioteca = vazia(); return Promise.resolve(biblioteca); }
    carga = API.listarHomebrew({ escopo: "todos", tipos: ["habilidade", "item", "criatura", "defeito", "estado", "acao"] }).then(function (r) {
      carga = null;
      var saida = vazia();
      ((r && r.ok && r.dados) || []).forEach(function (reg) {
        var x = deRegistro(reg);
        if (!x || !x.def) return;
        x.def.registro = { id: reg.id, nome: reg.nome };
        if (x.tipo === "estado") R().registrarEstadoHomebrew(x.def);
        saida[x.tipo].push(x.def);
      });
      biblioteca = saida;
      return saida;
    }, function () { carga = null; biblioteca = vazia(); biblioteca.falhou = true; return biblioteca; });
    return carga;
  }
  function daBiblioteca(tipo) { return biblioteca && biblioteca[tipo] ? biblioteca[tipo] : []; }
  function pronta() { return !!biblioteca; }

  /* ---------------- versões (proezas copiadas na ficha) ---------------- */
  function copiasDaFicha(b) {
    return Object.keys(obj(obj(b).proezasHomebrew)).map(function (k) {
      var d = b.proezasHomebrew[k];
      return { campo: "proezasHomebrew", tipo: "proeza", chave: k, nome: d.nome || k, homebrewId: d.homebrewId || "" };
    });
  }
  function versoesNovas(b, bib) {
    return copiasDaFicha(b).map(function (cp) {
      var nova = lista(obj(bib).proeza).filter(function (d) { return cp.homebrewId && d.homebrewId === cp.homebrewId && d.chave !== cp.chave; })[0];
      return nova ? Object.assign({}, cp, { def: nova }) : null;
    }).filter(Boolean);
  }
  /* Atualizar: a cópia nova entra, as proezas que apontavam para a
     antiga passam à nova (o resto do bloco não muda). */
  function atualizarVersao(b, item) {
    var nova = R().normalizarProezaHomebrew(item.def);
    b.proezasHomebrew = obj(b.proezasHomebrew);
    b.proezasHomebrew[nova.chave] = nova;
    lista(b.proezas).forEach(function (p) { if (p.chave === item.chave) p.chave = nova.chave; });
    delete b.proezasHomebrew[item.chave];
    return true;
  }

  /* A cópia de uma proeza da biblioteca entra na ficha (sem o registro). */
  function copiarProeza(b, def) {
    var d = R().normalizarProezaHomebrew(def);
    b.proezasHomebrew = obj(b.proezasHomebrew);
    b.proezasHomebrew[d.chave] = d;
    return d;
  }

  global.RAMAHdAHomebrew = {
    TIPOS: TIPOS, ROTULOS: ROTULOS,
    deRegistro: deRegistro, previa: previa, textoEfeito: textoEfeito, efeitoDosCampos: efeitoDosCampos,
    proezasDoTexto: proezasDoTexto, proezasDesconhecidas: proezasDesconhecidas,
    carregarBiblioteca: carregarBiblioteca, daBiblioteca: daBiblioteca, pronta: pronta, copiarProeza: copiarProeza,
    copiasDaFicha: copiasDaFicha, versoesNovas: versoesNovas, atualizarVersao: atualizarVersao,
  };
})(typeof window !== "undefined" ? window : globalThis);
