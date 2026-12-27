/* =====================================================================
   R.A.M.A. — testes: uma campanha com alguma coisa em cada aba
   ---------------------------------------------------------------------
   Sobre o cenário da biblioteca (contas ana, beto e caio). Usado por
   executar-campanha-exclusao.js, executar-campanha-simultaneas.js e
   executar-campanha-avisos.js. Dados sintéticos.
   ===================================================================== */

import { ambiente, A, B, C, folha, linhasDe, PNG } from "./biblioteca-cenario.js";

const G = globalThis;
export const bom = (r, o) => { if (!r.ok) throw new Error((o || "cenário") + ": " + JSON.stringify(r).slice(0, 300)); return r; };
let nO = 0;
export const oid = (p) => (p || "op") + "-" + String(++nO).padStart(10, "0");
export const conta = (F, papel) => ({ userId: F.id, papel: papel || "jogador" });
export const novaMesa = (F, nome, dados) => bom(F({ acao: "criar_campanha", dados: Object.assign({ sistema: "universal", nome }, dados) })).dados.id;
export const novaFicha = (F, nome, campanhaId) => bom(F({ acao: "criar_personagem", dados: { nome, tipoFicha: "universal", atributos: [], status: [], campanhaId: campanhaId || null } })).dados.id;

/* Pelas ações de verdade: Ordem com as quatro mecânicas, cada um dos outros
   sistemas, e termina em Universal, com tudo aquilo desligado ou suspenso.
   `fichas`: [[conta, ficha], …] que entram na mesa. */
export function campanhaCheia(F, nome, fichas) {
  const m = novaMesa(F, nome, { sistema: "ordem" });
  bom(F({ acao: "salvar_participantes", campanhaId: m, membros: [A, B, C].filter((x) => x.id !== F.id).map((x) => conta(x)) }));
  fichas.forEach(([D, p]) => bom(D({ acao: "vincular_personagem", campanhaId: m, personagemId: p })));
  const sistema = (s) => bom(F({ acao: "salvar_campanha", campanhaId: m, dados: { sistema: s } }), s);
  const salvar = (acao, estado) => bom(F({ acao, campanhaId: m, rev: 0, opId: oid(), estado: estado || {} }), acao);
  const operar = (acao, operacao) => bom(F({ acao, campanhaId: m, opId: oid(), operacao }), acao);
  ["salvar_hexatombe", "salvar_hacking", "salvar_perigos"].forEach((a) => salvar(a, { ativo: true }));
  operar("viagem_operar", { tipo: "ligar", ativo: true });
  bom(F({ acao: "salvar_hacking", campanhaId: m, rev: 1, opId: oid(), estado: { ativo: false } }));
  sistema("oblivio"); salvar("salvar_oblivio");
  sistema("vampiro"); salvar("salvar_vampiro");
  sistema("goblins"); salvar("salvar_goblins");
  sistema("tormenta20"); salvar("salvar_tormenta20");
  sistema("brutal"); operar("brutal_operar", { tipo: "configurarAssassino", modelo: "bruto", aplicarPilha: true });
  sistema("ordem2"); operar("ordem2_operar", { tipo: "configurar", ambientacao: "vigilia" });
  sistema("hda"); operar("hda_operar", { tipo: "notaPrivada", texto: "Sintética" });
  sistema("universal");
  for (let i = 0; i < 3; i++) rolar(F, m);
  documento(F, m, "Mapa", PNG);
  bom(F({ acao: "salvar_nota_mestre", campanhaId: m, dados: { titulo: "Nota", conteudo: "Sintética." } }));
  combateGrande(F, m, "Ponte");
  bom(F({ acao: "salvar_capa_campanha", campanhaId: m, imagem: PNG, largura: 1200, altura: 400 }));
  return m;
}
export const rolar = (F, m, extra) => F(Object.assign({ acao: "registrar_rolagem", campanhaId: m, rolagemId: oid("rol"), dados: { nome: "Teste", total: 7 } }, extra));
export function documento(F, m, nome, imagem) {
  const d = bom(F({ acao: "salvar_documento", campanhaId: m, dados: { nome, visiveis: [] } })).dados.id;
  if (imagem) bom(F({ acao: "salvar_imagem_documento", campanhaId: m, documentoId: d, imagem }));
  return d;
}
/* Grande o bastante para ir para CAMPANHA_COMBATES_BLOCOS. */
export const combateGrande = (F, m, nome) => bom(F({ acao: "salvar_combate", campanhaId: m, dados: { nome, estado: "preparando", visiveis: [], participantes: [{ id: "c1", tipo: "criatura", nome: "Sintética", ordem: 2, snapshot: { descricao: "x".repeat(60000) } }] } })).dados.id;

/* ---------- ver as linhas ---------- */

export const ABAS = Object.keys(G.ABAS);
export const combatesDe = (m) => new Set(linhasDe("CAMPANHA_COMBATES").filter((l) => l.campanhaId === m).map((l) => l.id));
/* O que ainda há destas campanhas, aba por aba, sem passar pelo esquema:
   { ABA: linhas }. `combates` são os ids dos combates delas, vistos antes. */
export function restos(m, combates) {
  const s = {}, dela = (x) => [].concat(m).includes(x);
  ABAS.filter((a) => /^CAMPANHA/.test(a) || a === "PERSONAGENS").forEach((a) => {
    const n = linhasDe(a).filter((l) => a === "CAMPANHAS" ? dela(l.id) : a === "CAMPANHA_COMBATES_BLOCOS" ? combates.has(l.combateId) : dela(l.campanhaId)).length;
    if (n) s[a] = n;
  });
  return s;
}

/* ---------- pôr alguma coisa no meio ---------- */

/* Roda `fn`, como outra execução, quando `pedir` vai pegar a trava: depois do
   que ele conferiu fora dela, antes do que confere dentro. */
export function noCaminho(pedir, fn) {
  const servico = G.LockService; let foi = false;
  G.LockService = { getScriptLock: () => { const real = servico.getScriptLock(); return { releaseLock: real.releaseLock, tryLock: (ms) => {
    if (!foi) { foi = true; G.LockService = servico; const e = G._EXEC; G._EXEC = null; try { fn(); } finally { G._EXEC = e; } }
    return real.tryLock(ms);
  } }; } };
  try { return pedir(); } finally { G.LockService = servico; }
}
/* Com o relógio andando `passo` ms a cada consulta: como se cada etapa
   demorasse, para ver o trabalho repartido. */
export function comRelogioLento(passo, fn) {
  const real = Date.now; let anda = 0;
  Date.now = () => real() + (anda += passo);
  try { return fn(); } finally { Date.now = real; }
}
export function semExecucao() { ambiente.novaExecucao(); G._EXEC = null; }

/* ---------- a planilha com defeito ---------- */

/* A ficha deixa de se montar. → a função que conserta. */
export function estragarFicha(f) {
  const s = folha("PERSONAGENS_BLOCOS"), c = s.linhas[0].indexOf("conteudo"), p = s.linhas[0].indexOf("personagemId"), antes = s.linhas.map((l) => l[c]), limpo = () => { semExecucao(); ambiente.cache.clear(); };
  s.linhas.forEach((l) => { if (l[p] === f) l[c] = "quebrado"; }); limpo();
  return () => { s.linhas.forEach((l, i) => { if (l[p] === f && l[c] === "quebrado") l[c] = antes[i]; }); limpo(); };
}
/* O texto do cabeçalho de uma coluna muda: "" (o nome se perdeu) ou o nome de
   outra, que passa a valer ali. → a função que conserta. */
export function mudarCabecalho(aba, coluna, para) {
  const s = folha(aba), antes = s.linhas[0].slice(), limpo = () => { semExecucao(); ambiente.cache.clear(); };
  s.linhas[0] = antes.map((x) => x === coluna ? para : x === para ? "" : x); limpo();
  return () => { s.linhas[0] = antes; limpo(); };
}
