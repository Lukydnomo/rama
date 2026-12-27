/* =====================================================================
   R.A.M.A. — a versão leve de uma criação do Homebrew
   ---------------------------------------------------------------------
   A lista da biblioteca mostra nome, tipo, sistema e uma linha de resumo;
   não precisa da ficha inteira de cada criação. RAMAHomebrewLeve.de(dados)
   devolve uma cópia ENXUTA com a MESMA forma do registro, de onde saem os
   mesmos sistema, grupo, subtipo, rótulo, resumo e texto de busca
   (js/homebrew-adaptadores.js e js/paginas/homebrew.js não distinguem as
   duas). O servidor a guarda na coluna `resumo` de HOMEBREW (a cópia deste
   arquivo entre os marcadores, em backend/HomebrewBiblioteca.gs).

   A descrição vai inteira (até DESCRICAO caracteres): é nela que se
   pesquisa. O resto tem um orçamento: uma criação pequena passa quase como
   é; numa grande (uma classe, uma criatura) as listas de objetos ficam só
   com o tamanho, que é o que o resumo conta.

   É para LER. Abrir, editar, duplicar e exportar pedem o registro inteiro,
   e o servidor não grava o que traz a marca `leve`.

   `cita`: pedaços dos ids das criações que o conteúdo usa (as chaves
   hbXX-<id curto>-…, ver HomebrewPacotes.gs), para avisar de uma
   dependência antes de excluir.
   ===================================================================== */

(function (global) {
  "use strict";

  var DESCRICAO = 4000;
  var ORCAMENTO = 2400;
  /* Moram nas colunas da planilha ou não servem a uma lista. */
  var FORA = { id: 1, nome: 1, visibilidade: 1, criadoEm: 1, atualizadoEm: 1, meu: 1, rev: 1, leve: 1, cita: 1, descricao: 1, texto: 1, imagem: 1, retrato: 1 };
  var TEXTOS = { texto: 1, descricao: 1, resumo: 1, nome: 1, notas: 1, nota: 1 };

  function ehObjeto(v) { return !!v && typeof v === "object" && !Array.isArray(v); }

  /* aperto: 0 quase tudo · 1 sem os textos de dentro das listas · 2 listas
     de objetos só com o tamanho. */
  function enxugar(v, fundo, aperto, chave, emLista) {
    if (typeof v === "string") {
      if (v.slice(0, 5) === "data:") return undefined;
      return v.slice(0, fundo <= 3 && !emLista ? 200 : aperto ? 40 : 160);
    }
    if (v === null || typeof v === "number" || typeof v === "boolean") return v;
    if (typeof v !== "object") return undefined;
    if (fundo > 6) return Array.isArray(v) ? [] : {};
    if (Array.isArray(v)) {
      return v.slice(0, 60).map(function (x) {
        if (ehObjeto(x) && aperto >= 2 && chave !== "status") return typeof x.id === "string" && x.id.length <= 12 ? { id: x.id } : {};
        var y = enxugar(x, fundo + 1, aperto, "", true);
        return y === undefined ? null : y;
      });
    }
    var s = {};
    Object.keys(v).forEach(function (k) {
      if (emLista && aperto && TEXTOS[k] && chave !== "status") return;
      var y = enxugar(v[k], fundo + 1, aperto, k, emLista);
      if (y !== undefined) s[k] = y;
    });
    return s;
  }

  /* Só os valores simples de um objeto, para o que nem apertado coube. */
  function soOsSimples(v) {
    var s = {};
    Object.keys(v).forEach(function (k) {
      if (ehObjeto(v[k]) || Array.isArray(v[k])) return;
      var y = enxugar(v[k], 1, 2, k, false);
      if (y !== undefined) s[k] = y;
    });
    return s;
  }

  function citacoes(json) {
    var vistos = {}, m, re = /hb[a-z0-9]{1,4}-((?:[a-z0-9]+-)*[a-z0-9]+)/g;
    while ((m = re.exec(json))) {
      m[1].split("-").forEach(function (p) { if (p.length === 8 || p.length === 12) vistos[p] = true; });
    }
    return Object.keys(vistos).slice(0, 60);
  }

  function de(dados) {
    var d = ehObjeto(dados) ? dados : {}, s, aperto;
    for (aperto = 0; aperto <= 2; aperto++) {
      s = {};
      Object.keys(d).forEach(function (k) {
        if (FORA[k]) return;
        var v = enxugar(d[k], 1, aperto, k, false);
        if (v !== undefined) s[k] = v;
      });
      if (JSON.stringify(s).length <= ORCAMENTO) break;
    }
    if (JSON.stringify(s).length > ORCAMENTO * 4) {
      Object.keys(s).forEach(function (k) {
        if (Array.isArray(s[k])) delete s[k];
        else if (ehObjeto(s[k]) && k !== "modelo") s[k] = soOsSimples(s[k]);
      });
      if (ehObjeto(s.modelo) && ehObjeto(s.modelo.def)) s.modelo = Object.assign(soOsSimples(s.modelo), { def: soOsSimples(s.modelo.def) });
    }
    if (d.descricao !== undefined && d.descricao !== null) s.descricao = String(d.descricao).slice(0, DESCRICAO);
    var cita = citacoes(JSON.stringify(d));
    if (cita.length) s.cita = cita;
    return s;
  }

  /* `ids` das criações que este registro (leve ou inteiro) usa, entre os
     de `alvos`. */
  function usa(leve, alvos) {
    var cita = ehObjeto(leve) && Array.isArray(leve.cita) ? leve.cita : [];
    if (!cita.length) return [];
    return alvos.filter(function (id) {
      var a = String(id || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      return a.length >= 8 && (cita.indexOf(a.slice(0, 8)) >= 0 || cita.indexOf(a.slice(0, 12)) >= 0);
    });
  }

  global.RAMAHomebrewLeve = { de: de, usa: usa, DESCRICAO: DESCRICAO };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
