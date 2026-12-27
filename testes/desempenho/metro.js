/* =====================================================================
   R.A.M.A. — desempenho: o que cada execução do servidor simulado custou
   ---------------------------------------------------------------------
   Envolve a trava e o cache do simulador e soma, por requisição: leituras
   e gravações na planilha, bytes, o que aconteceu com a trava presa, acertos
   e faltas do cache e o tamanho do que foi e voltou. `cache._fora = true`
   faz o cache nunca responder. Só para medir: nenhum arquivo do site ou do
   Apps Script carrega isto.
   ===================================================================== */
export function instalarMetro(global, ambiente) {
  const c = ambiente.contador; let naTrava = null, acc = null, hits = 0, faltas = 0, chavesPed = 0;
  const foto = () => ({ l: c.getValues + c.batchGet, g: c.setValues + c.appendRow + c.deleteRow + c.insertRows, cl: c.celulasLidas, bl: c.bytesLidos, be: c.bytesEscritos });
  const dif = (a, b) => Object.fromEntries(Object.keys(b).map((k) => [k, b[k] - a[k]]));
  const lock = global.LockService;
  global.LockService = { getScriptLock: () => { const r = lock.getScriptLock(); return { tryLock: (ms) => { const ok = r.tryLock(ms); if (ok) naTrava = foto(); return ok; }, releaseLock: () => { if (naTrava && acc) { const d = dif(naTrava, foto()); Object.keys(d).forEach((k) => acc[k] = (acc[k] || 0) + d[k]); } naTrava = null; r.releaseLock(); } }; } };
  const cs = global.CacheService.getScriptCache(), get = cs.get, getAll = cs.getAll;
  cs.get = (k) => { const v = cs._fora ? null : get(k); if (v === null) faltas++; else hits++; return v; };
  cs.getAll = (ks) => { const v = cs._fora ? {} : getAll(ks); const n = Object.keys(v).length; hits += n; faltas += ks.length - n; return v; };
  const put = cs.put, putAll = cs.putAll;
  const prazo = new Map(); global.__vivos = () => { let n = 0; for (const [k, v] of prazo) { if (v > Date.now()) n++; else prazo.delete(k); } return n; };
  cs.put = (...a) => { prazo.set(a[0], Date.now() + (a[2] || 600) * 1000); if (!cs._fora) return put(...a); c.cachePut++; }; cs.putAll = (...a) => { Object.keys(a[0]).forEach((k) => prazo.set(k, Date.now() + (a[1] || 600) * 1000)); if (!cs._fora) return putAll(...a); c.cachePut++; };
  const campos = ["getValues", "batchGet", "getFormulas", "getNumberFormats", "setValues", "appendRow", "deleteRow", "insertRows", "getLastRow", "getMaxRows", "getSheetByName", "abrirPlanilha", "setNumberFormat", "celulasFormatadas", "celulasLidas", "celulasEscritas", "bytesLidos", "bytesEscritos", "cacheGet", "cachePut", "propriedadesGet", "propriedadesSet", "travas"];
  return {
    cache: cs,
    rodar(corpo) {
      const a = {}; campos.forEach((k) => a[k] = c[k]); acc = {}; hits = 0; faltas = 0; const t = performance.now(), ped = JSON.stringify(corpo);
      const saida = global.doPost({ postData: { contents: ped } }).getContent();
      const m = { acao: corpo.acao === "lote" ? "lote" : corpo.acao, ops: corpo.acao === "lote" ? corpo.pedidos.map((p) => p.acao) : [corpo.acao], http: 1 };
      campos.forEach((k) => m[k] = c[k] - a[k]); m.leituras = m.getValues + m.batchGet; m.gravacoes = m.setValues + m.appendRow + m.deleteRow + m.insertRows;
      m.outras = m.getFormulas + m.getNumberFormats + m.getLastRow + m.getMaxRows + m.getSheetByName + m.abrirPlanilha; m.acertos = hits; m.faltas = faltas;
      m.tl = acc.l || 0; m.tg = acc.g || 0; m.tbl = acc.bl || 0; m.tbe = acc.be || 0; m.tcl = acc.cl || 0; m.sobe = ped.length; m.desce = new TextEncoder().encode(saida).length; m.ms = performance.now() - t; acc = null;
      const r = JSON.parse(saida); m.ok = !!r.ok; m.erro = r.erro || "";
      return { r, m };
    },
  };
}
