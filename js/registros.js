/* =====================================================================
   R.A.M.A. — registros do sistema (o histórico protegido da ficha)
   ---------------------------------------------------------------------
   Uma lista na própria ficha (`ficha.registrosDoSistema`) com as exceções
   aceitas na criação e as revisões de escolhas mecânicas. Ela só cresce.

   PENDENTE E CONFIRMADO
   ---------------------------------------------------------------------
     pendente     nasceu nesta tela e ainda não foi gravado: sem `em` e
                  sem `autor`
     confirmado   o servidor gravou e carimbou: `em` (a data dele),
                  `autor` e `papel` (da sessão)

   O registro viaja na gravação normal da ficha — nenhuma requisição a
   mais. O servidor une pelo `ref` o que já tinha com o que chegou: o que
   já estava confirmado fica EXATAMENTE como estava, mesmo que o pedido o
   tenha mudado ou omitido, e o mesmo `ref` nunca entra duas vezes (é o
   que faz repetir uma gravação, ou juntar dois aparelhos, não duplicar).

   IMPORTADO E COPIADO
   ---------------------------------------------------------------------
   Um arquivo importado traz registros que ESTE R.A.M.A. não confirmou: a
   autoria e a data do arquivo ficam em `importado`, como informação, e o
   carimbo novo diz quem importou e quando. Uma cópia feita pelo servidor
   mantém o carimbo da ficha original e guarda o nome dela em `copiadoDe`.

   Este arquivo é copiado em backend/Codigo.gs (entre os marcadores
   ">>> js/registros.js" e "<<<"): as duas pontas leem e escrevem o
   registro do mesmo jeito. Só cálculo: nada aqui toca na tela.
   ===================================================================== */

(function (global) {
  "use strict";

  var TIPOS = {
    criacao: "Criação",
    revisao: "Revisão",
    evolucao: "Evolução",
    ajuste: "Ajuste da mesa",
    restauracao: "Cálculo restaurado",
  };
  var PAPEIS = { dono: "Dono da ficha", mestre: "Mestre", editor: "Editor" };
  var REF = /^[A-Za-z0-9_-]{8,80}$/;
  var MAX_MUDANCAS = 80;
  var MAX_DIVERGENCIAS = 60;

  function texto(v, n) {
    return String(v === undefined || v === null ? "" : v).replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  }
  function data(v) {
    if (typeof v !== "string" || !v || v.length > 40) return "";
    var d = new Date(v);
    return isNaN(d.getTime()) ? "" : d.toISOString();
  }
  function lista(v) { return Array.isArray(v) ? v : []; }

  /* As chaves saem sempre na mesma ordem e só quando há o que guardar:
     a marca do servidor compara o texto. */
  function normalizar(b) {
    if (!b || typeof b !== "object" || Array.isArray(b) || !REF.test(String(b.ref || ""))) return null;
    var r = { ref: String(b.ref), tipo: TIPOS[b.tipo] ? b.tipo : "revisao", titulo: texto(b.titulo, 160) || "Revisão da ficha" };
    var etapa = texto(b.etapa, 60);
    if (etapa) r.etapa = etapa;
    var motivo = texto(b.motivo, 300);
    if (motivo) r.motivo = motivo;
    var mudancas = lista(b.mudancas).slice(0, MAX_MUDANCAS).map(function (m) {
      if (!m || typeof m !== "object") return null;
      var x = { alvo: texto(m.alvo, 100), rotulo: texto(m.rotulo, 120), de: texto(m.de, 300), para: texto(m.para, 300) };
      return x.rotulo ? x : null;
    }).filter(Boolean);
    if (mudancas.length) r.mudancas = mudancas;
    var divergencias = lista(b.divergencias).slice(0, MAX_DIVERGENCIAS).map(function (d) {
      if (!d || typeof d !== "object") return null;
      var x = { regra: texto(d.regra, 300), esperado: texto(d.esperado, 200), escolhido: texto(d.escolhido, 300), fonte: texto(d.fonte, 120) };
      var codigo = texto(d.codigo, 100);
      if (codigo) x.codigo = codigo;
      return x.regra ? x : null;
    }).filter(Boolean);
    if (divergencias.length) r.divergencias = divergencias;
    var relacionados = lista(b.relacionados).map(String).filter(function (x, i, l) { return REF.test(x) && x !== r.ref && l.indexOf(x) === i; }).slice(0, 20);
    if (relacionados.length) r.relacionados = relacionados;
    var quando = data(b.quando);
    if (quando) r.quando = quando;
    var em = data(b.em);
    if (em) {
      r.em = em;
      r.autor = texto(b.autor, 80);
      if (PAPEIS[b.papel]) r.papel = b.papel;
    }
    if (b.importado && typeof b.importado === "object") r.importado = { em: data(b.importado.em), autor: texto(b.importado.autor, 80) };
    var copia = texto(b.copiadoDe, 120);
    if (copia) r.copiadoDe = copia;
    return r;
  }

  /* Um registro por `ref`. Se a lista trouxer o mesmo duas vezes (uma
     conciliação antiga), o confirmado vale. */
  function normalizarLista(bruto) {
    var saida = [], onde = Object.create(null);
    lista(bruto).forEach(function (b) {
      var r = normalizar(b);
      if (!r) return;
      if (onde[r.ref] === undefined) { onde[r.ref] = saida.length; saida.push(r); return; }
      if (r.em && !saida[onde[r.ref]].em) saida[onde[r.ref]] = r;
    });
    return saida;
  }

  function confirmado(r) { return !!(r && r.em); }
  function confirmados(l) { return normalizarLista(l).filter(confirmado); }

  /* O texto do que está confirmado — é dele que o servidor tira a marca
     que guarda no manifesto, para só reler a ficha anterior quando o que
     chegou não bate. */
  function textoDosConfirmados(l) { return JSON.stringify(confirmados(l)); }

  /* A ÚNICA regra de gravação.
       armazenados   os confirmados que o servidor tem
       recebidos     a lista que veio no pedido
     Devolve a lista que fica e, em `devolver`, os registros que o pedido
     mandou como pendentes, já com o carimbo: é o que o navegador precisa
     para deixar de mostrá-los como pendentes. */
  function consolidar(armazenados, recebidos, autoria, agora) {
    var a = autoria || {};
    var saida = normalizarLista(armazenados).filter(confirmado);
    var tem = Object.create(null);
    saida.forEach(function (r) { tem[r.ref] = r; });
    var devolver = [];
    normalizarLista(recebidos).forEach(function (r) {
      if (tem[r.ref]) { if (!r.em) devolver.push(tem[r.ref]); return; }
      /* Diz-se confirmado, mas não está aqui: veio de fora. */
      if (r.em && !r.importado) r.importado = { em: r.em, autor: r.autor || "" };
      r.em = agora;
      r.autor = texto(a.nome, 80);
      if (PAPEIS[a.papel]) r.papel = a.papel; else delete r.papel;
      var novo = normalizar(r);
      tem[novo.ref] = novo;
      saida.push(novo);
      devolver.push(novo);
    });
    return { lista: saida, devolver: devolver };
  }

  /* A importação de um arquivo: o que ele diz vira informação. */
  function paraImportacao(l) {
    return normalizarLista(l).map(function (r) {
      if (!r.importado) r.importado = { em: r.em || r.quando || "", autor: r.autor || "" };
      delete r.em; delete r.autor; delete r.papel; delete r.quando;
      return r;
    });
  }

  /* A cópia feita pelo servidor: o carimbo é verdadeiro, mas é da ficha
     original. O que ainda estava pendente não existe na original. */
  function paraCopia(l, nomeDaOriginal) {
    return confirmados(l).map(function (r) {
      if (!r.copiadoDe) r.copiadoDe = texto(nomeDaOriginal, 120) || "outra ficha";
      return normalizar(r);
    });
  }

  /* O que o servidor devolveu entra na lista da tela (e na base do
     salvador), no lugar dos pendentes. Devolve true se algo mudou. */
  function aplicarConfirmacao(l, vindos) {
    if (!Array.isArray(l)) return false;
    var mudou = false;
    normalizarLista(vindos).forEach(function (v) {
      for (var i = 0; i < l.length; i++) {
        if (l[i] && l[i].ref === v.ref && !l[i].em) { l[i] = v; mudou = true; return; }
      }
    });
    return mudou;
  }

  function novoRef() {
    var U = global.RAMAUtil;
    var id = U && U.uuid ? U.uuid() : String(Date.now()) + String(Math.random()).slice(2);
    return ("reg-" + id).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60);
  }

  /* Acrescenta um registro pendente à ficha. Os anteriores que tratam do
     mesmo alvo ficam ligados a ele: corrigir e restaurar contam de onde
     vieram. */
  function acrescentar(ficha, dados) {
    if (!ficha || typeof ficha !== "object") return null;
    var atuais = normalizarLista(ficha.registrosDoSistema);
    var b = Object.assign({}, dados || {}, { ref: novoRef(), quando: new Date().toISOString() });
    delete b.em; delete b.autor; delete b.papel;
    var ligados = lista(b.relacionados).slice();
    lista(b.mudancas).map(function (m) { return m && m.alvo; }).concat(lista(b.divergencias).map(function (d) { return d && d.codigo; })).filter(Boolean).forEach(function (alvo) {
      var ultimo = ultimoDoAlvo(atuais, alvo.replace(/^resolvida:/, ""));
      if (ultimo && ligados.indexOf(ultimo.ref) < 0) ligados.push(ultimo.ref);
    });
    b.relacionados = ligados;
    var r = normalizar(b);
    if (!r) return null;
    if (!Array.isArray(ficha.registrosDoSistema)) ficha.registrosDoSistema = [];
    ficha.registrosDoSistema.push(r);
    return r;
  }

  function ultimoDoAlvo(l, alvo) {
    var achado = null;
    lista(l).forEach(function (r) {
      if (r && (lista(r.mudancas).some(function (m) { return m.alvo === alvo || m.alvo === "resolvida:" + alvo; }) ||
        lista(r.divergencias).some(function (d) { return d.codigo === alvo; }))) achado = r;
    });
    return achado;
  }

  global.RAMARegistros = {
    TIPOS: TIPOS, PAPEIS: PAPEIS,
    normalizar: normalizar, normalizarLista: normalizarLista,
    confirmado: confirmado, confirmados: confirmados, textoDosConfirmados: textoDosConfirmados,
    consolidar: consolidar, paraImportacao: paraImportacao, paraCopia: paraCopia,
    aplicarConfirmacao: aplicarConfirmacao, acrescentar: acrescentar, ultimoDoAlvo: ultimoDoAlvo,
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
