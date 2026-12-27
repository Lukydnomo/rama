/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II · Homebrew na ficha
   ---------------------------------------------------------------------
   O lado da página de PERFIL, VOCAÇÃO e OCUPAÇÃO Homebrew (experimental, como a
   edição). Definição e registro: js/ordem2/catalogo.js; a cópia na
   ficha: regras.js (o servidor roda os dois). Aqui: carregarBiblioteca,
   deRegistro, prévias e versões.
   ===================================================================== */

(function (global) {
  "use strict";

  function K() { return global.RAMAOrdem2Catalogo; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function nomeHab(k) { return k && K().HABILIDADES[k] ? K().HABILIDADES[k].nome : "nenhuma"; }

  var TIPOS = ["perfil", "vocacao", "ocupacao"], CAMPO = { perfil: "perfis", vocacao: "vocacoes", ocupacao: "ocupacoes" };
  function vazia() { return { perfis: [], vocacoes: [], ocupacoes: [] }; }

  function previa(tipo, d) {
    if (tipo === "perfil") return [d.texto || "(sem texto)", "Habilidade de perfil: " + nomeHab(d.habilidade) + "."];
    if (tipo === "vocacao") return [d.texto || "(sem texto)", d.resumo ? "Em uma linha: " + d.resumo : "", d.habilidade ? "Benefício: o de " + nomeHab(d.habilidade) + ", pelo patamar da ficha." : "Benefício: o texto acima, aplicado pela mesa."].filter(Boolean);
    var num = d.atributos ? ["Criação rápida: Físico d" + d.atributos.fisico + ", Mente d" + d.atributos.mente + ", Emoção d" + d.atributos.emocao + "; " + d.pv + " PV e " + d.pd + " PD; natureza " + K().NATUREZAS[d.natureza].nome.toLowerCase() + ".",
      "Perícias em d6: " + (d.pericias.map(function (k) { return K().nomeDaPericia(null, k); }).concat(d.aptidoes.map(function (a) { return "Aptidão (" + a + ")"; })).join(", ") || "nenhuma") + "."] : ["Sem dados iniciais: aparece na ficha livre, não na criação rápida."];
    return [d.texto || "(sem texto)", "Sugerida em: " + d.ambientacoes.map(function (a) { return (K().AMBIENTACOES[a] || {}).nome || a; }).join(", ") + ".", "Habilidade de ocupação: " + nomeHab(d.habilidade) + "."].concat(num);
  }

  function deRegistro(reg) {
    var m = obj(obj(reg).modelo);
    if (m.sistema !== "ordem2" || m.grupo !== "estrutural" || TIPOS.indexOf(m.subtipo) < 0 || !K() || !K().normalizarHomebrew) return null;
    var base = Object.assign({}, obj(m.def), { chave: "", id: "", nome: reg.nome, homebrewId: reg.id });
    if (!base.texto) base.texto = reg.descricao || "";
    return { tipo: m.subtipo, def: K().normalizarHomebrew(m.subtipo, base) };
  }

  var biblioteca = null, carga = null;
  function carregarBiblioteca(forcar) {
    if (biblioteca && !forcar) return Promise.resolve(biblioteca);
    if (carga && !forcar) return carga;
    var API = global.RAMAApi, VAZIA = vazia();
    if (!API || !API.listarHomebrew || !K()) return Promise.resolve(VAZIA);
    carga = API.listarHomebrew({ escopo: "todos", tipos: TIPOS }).then(function (r) {
      carga = null;
      var saida = vazia();
      ((r && r.ok && r.dados) || []).forEach(function (reg) {
        var x = deRegistro(reg);
        if (!x || !x.def) return;
        K().registrarHomebrew(x.tipo, x.def);
        saida[CAMPO[x.tipo]].push(x.def);
      });
      biblioteca = saida;
      return saida;
    }, function () { carga = null; return VAZIA; });
    return carga;
  }

  function copiasDaFicha(o) {
    var hb = obj(obj(o).homebrew), out = [];
    Object.keys(obj(hb.perfis)).forEach(function (k) { out.push({ campo: "perfis", tipo: "perfil", chave: k, nome: hb.perfis[k].nome, homebrewId: hb.perfis[k].homebrewId || "" }); });
    Object.keys(obj(hb.vocacoes)).forEach(function (k) { out.push({ campo: "vocacoes", tipo: "vocacao", chave: k, nome: hb.vocacoes[k].nome, homebrewId: hb.vocacoes[k].homebrewId || "" }); });
    Object.keys(obj(hb.ocupacoes)).forEach(function (k) { out.push({ campo: "ocupacoes", tipo: "ocupacao", chave: k, nome: hb.ocupacoes[k].nome, homebrewId: hb.ocupacoes[k].homebrewId || "" }); });
    return out;
  }
  function versoesNovas(o, bib) {
    return copiasDaFicha(o).map(function (cp) {
      var nova = (obj(bib)[cp.campo] || []).filter(function (d) { return cp.homebrewId && d.homebrewId === cp.homebrewId && (d.chave || d.id) !== cp.chave; })[0];
      return nova ? Object.assign({}, cp, { def: nova }) : null;
    }).filter(Boolean);
  }
  function atualizarVersao(o, item) {
    var def = JSON.parse(JSON.stringify(item.def)), nova = def.chave || def.id;
    /* A vocação troca pela regra: o benefício antigo sai, o novo entra uma vez. */
    if (item.tipo === "vocacao") {
      K().registrarHomebrew("vocacao", def);
      global.RAMAOrdem2.definirVocacao(o, nova, obj(o.vocacao).escolhas);
      o.homebrew = o.homebrew || { versao: 1 };
      o.homebrew.vocacoes = {};
      o.homebrew.vocacoes[nova] = def;
      return true;
    }
    var novo = JSON.parse(JSON.stringify(o).split(item.chave).join(nova));
    Object.keys(o).forEach(function (k) { delete o[k]; });
    Object.keys(novo).forEach(function (k) { o[k] = novo[k]; });
    o.homebrew = o.homebrew || { versao: 1 };
    o.homebrew[item.campo] = o.homebrew[item.campo] || {};
    o.homebrew[item.campo][nova] = def;
    if (item.tipo === "ocupacao" && o.ocupacao) o.ocupacao.nome = def.nome;
    K().registrarHomebrew(item.tipo, def);
    return true;
  }

  global.RAMAOrdem2Homebrew = { previa: previa, deRegistro: deRegistro, carregarBiblioteca: carregarBiblioteca, copiasDaFicha: copiasDaFicha, versoesNovas: versoesNovas, atualizarVersao: atualizarVersao };
})(typeof window !== "undefined" ? window : globalThis);
