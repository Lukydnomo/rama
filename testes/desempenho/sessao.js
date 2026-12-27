/* =====================================================================
   R.A.M.A. — desempenho: uma sessão de 4 horas
   ---------------------------------------------------------------------
       deno run --allow-read testes/desempenho/sessao.js              comum
       deno run --allow-read testes/desempenho/sessao.js --intensa
       … --servico            com o serviço avançado do Sheets
       … --historico 1500     rolagens guardadas antes de começar
       … --modelo · --ideias nome     ver LEIA-ME.md

   1 mestre e 4 jogadores; dois combates (60–110 e 190–230 min) e uma pausa
   (130–140). Na comum, o jogador fica na ficha e olha a campanha 10 de cada
   25 minutos; na intensa, a campanha fica à vista o tempo todo e tudo
   acontece com o dobro da frequência. Conta tudo, da abertura ao fim.
   ===================================================================== */

import { abrirFicha, ajustar, arg, ate, deixarMarcas, em, escrever, MIN, MODELO, montar, novoLog, pagCampanha, pedir, porAcao, resumo, rolar, ROTULO, S, salvar, tem, turno } from "./comum.js";

const INTENSA = tem("intensa"), T = Number(arg("min", 240)), F = INTENSA ? 2 : 1, mesa = montar({ gente: 5, servico: tem("servico"), historico: Number(arg("historico", 200)) }), { P, D, J, m } = mesa;
deixarMarcas(mesa, "ausente");
const l = S.LOG = novoLog(), t0 = S.AGORA, conta = { rolagens: 0, gravacoes: 0, turnos: 0, ajustes: 0 };
const a = (min, f) => { if (min < T) em(Math.round(t0 + min * MIN - S.AGORA), f); };
const COMBATES = [[60, 110], [190, 230]], PAUSA = [130, 140], emCombate = (x) => COMBATES.some(([i, f]) => x >= i && x < f), emPausa = (x) => x >= PAUSA[0] && x < PAUSA[1];

/* A abertura. */
const pags = [];
for (const p of P) {
  pedir({ token: "", mestre: p.mestre }, { acao: "login", usuario: "p" + String(p.i).padStart(2, "0"), senha: "senha-de-teste" }, "abrir página"); pedir(p, { acao: "sessao" }, "abrir página");
  const s = pagCampanha(mesa, p, "personagens"); await s.abrir(); pags.push(s);
  if (MODELO) { pedir(p, { acao: "ler_fotos", personagemIds: J.map((x) => x.ficha) }, "abrir página"); pedir(p, { acao: "ler_avatares", userIds: P.map((x) => x.id) }, "abrir página"); }
}
J.forEach((p, i) => { abrirFicha(mesa, p); if (!INTENSA) pags[i + 1].esconder(true); });

/* Onde cada um está. */
[[20, "rolagens"], [35, "personagens"], [60, "combate"], [110, "personagens"], [150, "rolagens"], [165, "personagens"], [190, "combate"], [230, "personagens"]].forEach(([x, aba]) => a(x, () => pags[0].trocar(aba)));
J.forEach((_p, i) => {
  const s = pags[i + 1];
  if (INTENSA) return COMBATES.forEach(([x, f]) => { a(x, () => s.trocar("combate")); a(f, () => s.trocar(i % 2 ? "rolagens" : "personagens")); });
  for (let x = 5 + i * 3; x < T; x += 25) { a(x, () => { if (emPausa(x)) return; s.esconder(false); s.trocar(emCombate(x) ? "combate" : (i + Math.floor(x / 25)) % 2 ? "rolagens" : "personagens"); }); a(x + 10, () => s.esconder(true)); }
});
a(PAUSA[0], () => pags.forEach((s) => s.esconder(true))); a(PAUSA[1], () => pags.forEach((s, i) => { if (INTENSA || !i) s.esconder(false); }));

/* O jogo. */
const aoLongo = (inicio, noCombate, fora, fn) => { for (let x = inicio, k = 0; x < T; k++) { const q = k; if (!emPausa(x)) a(x, () => fn(q)); x += (emCombate(x) ? noCombate : fora) / F; } };
aoLongo(1, 40 / 60, 2, (k) => { const p = k % 6 === 5 ? D : J[k % 4]; if (!p.semRede) { rolar(mesa, p); conta.rolagens++; } });
aoLongo(1.4, 1, 5, (k) => { const p = J[k % 4]; if (!p.semRede) { salvar(mesa, p); conta.gravacoes++; } });
COMBATES.forEach(([i, f]) => {
  for (let x = i + 0.5; x < f; x += 1 / F) a(x, () => { turno(mesa); conta.turnos++; });
  for (let x = i + 1.7, k = 0; x < f; x += 3 / F, k++) { const q = k; a(x, () => { ajustar(mesa, D, J[q % 4], 1 + q % 9); conta.ajustes++; }); }
});

/* Documentos, Homebrew, recarregar a ficha e um jogador que cai por 3 minutos. */
[12, 48, 150, 205].forEach((x, k) => a(x, () => { if (k % 2 === 0) pedir(D, { acao: "salvar_documento", campanhaId: m, dados: { nome: "Pista " + k, texto: "x".repeat(1500), visiveis: J.map((y) => y.id) } }, "documentos"); J.forEach((p) => pedir(p, { acao: "listar_documentos", campanhaId: m }, "documentos")); }));
[8, 55, 145].forEach((x, k) => a(x, () => { const p = k ? J[k] : D; pedir(p, { acao: "sessao" }, "homebrew"); pedir(p, { acao: "listar_homebrew", escopo: "todos" }, "homebrew"); pedir(p, { acao: "biblioteca_homebrew" }, "homebrew"); }));
J.forEach((p, i) => [65 + i * 4, 170 + i * 5].forEach((x) => a(x, () => { if (!p.semRede) abrirFicha(mesa, p); })));
a(75, () => { J[2].semRede = true; }); a(78, () => { J[2].semRede = false; salvar(mesa, J[2]); });

let pico = 0; for (let x = 1; x < T; x++) a(x, () => { pico = Math.max(pico, globalThis.__vivos()); });
const marcos = []; for (const x of [60, 110, 130, 140, 190, 230, 240]) a(x - 1e-3, () => marcos.push([x, l.http, l.leituras]));
await ate(t0 + T * MIN); S.LOG = null;

const porMinuto = Object.values(l.min), avancado = Object.values(l.minBG);
escrever(`R.A.M.A. — sessão ${INTENSA ? "intensa" : "comum"} de ${T / 60} h${tem("servico") ? ", com o serviço avançado" : ""} ${JSON.stringify(conta)}\n${ROTULO}\n   ${resumo(l)}\n   ${porAcao(l)}`);
escrever("   por motivo: " + Object.entries(l.motivo).sort((x, y) => y[1].leituras - x[1].leituras).map(([k, v]) => `${k} ${v.http}/${v.leituras}`).join("; "));
escrever("   até o minuto (requisições/leituras): " + marcos.map((x) => x.join("/")).join("  "));
escrever(`   requisições por minuto: média ${(l.http / T).toFixed(1)}, pico ${Math.max(...porMinuto)} | serviço avançado: pico ${Math.max(...avancado)} por minuto, ${avancado.filter((x) => x > 60).length} minutos acima de 60 | itens no cache: pico ${pico}`);
Deno.exit(0);
