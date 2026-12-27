/* =====================================================================
   R.A.M.A. — desempenho: o que cada operação custa, sozinha
   ---------------------------------------------------------------------
       deno run --allow-read testes/desempenho/operacoes.js
       … --servico      com o serviço avançado do Sheets
       … --gente 10 · --historico 1500 · --inflar 30 (fichas com 30 anotações de 10 mil letras)

   Cada pedido uma vez, com tudo por ler (1ª), e outra logo depois (2ª):
   leituras, bytes, trava e cache de cada um. Só o servidor; nenhuma página.
   ===================================================================== */

import { ajustar, arg, deixarMarcas, escrever, montar, novoLog, pedir, rolar, S, salvar, tem, turno } from "./comum.js";

const mesa = montar({ gente: Number(arg("gente", 5)), servico: tem("servico"), historico: Number(arg("historico", 200)), inflar: Number(arg("inflar", 0)) }), { D, J, m } = mesa, j = J[0] || D;
escrever("R.A.M.A. — o custo de cada operação" + (tem("servico") ? ", com o serviço avançado" : "") + "\n");
deixarMarcas(mesa, "cheia");
const k = (n) => (n / 1024).toFixed(1) + "K";
const medir = (nome, fn) => {
  const l = S.LOG = novoLog(); fn(); S.LOG = null; S.AGORA += 1500;
  escrever([nome.padEnd(48), "leituras " + String(l.leituras).padStart(2), "gravações " + l.gravacoes, "células " + l.celulasLidas + "/" + l.celulasEscritas, "da planilha " + k(l.bytesLidos) + "/" + k(l.bytesEscritos), "ao navegador " + k(l.desce), "trava L" + l.tl + " G" + l.tg, "cache " + l.acertos + "/" + l.faltas, "chamadas ao cache " + l.cacheGet + "+" + l.cachePut, "travas " + l.travas].join(" | ") + (Object.keys(l.erros).length ? " ERRO " + JSON.stringify(l.erros) : ""));
};
const q = (p, acao, mais) => () => pedir(p, Object.assign({ acao, campanhaId: m }, mais));
const junto = (p, ...acoes) => () => pedir(p, { acao: "lote", pedidos: acoes.map((a) => Object.assign({ campanhaId: m }, typeof a === "string" ? { acao: a } : a)) });
const PERS = "listar_personagens_campanha", COMB = "listar_combates", DEZ = { acao: "listar_rolagens", pulo: 0, limite: 10 };
for (const [i, vez] of ["1ª", "2ª"].entries()) {
  medir("sincronizar_campanha " + vez, q(j, "sincronizar_campanha"));
  medir("abrir a campanha (lote) " + vez, junto(j, "sessao", "ler_campanha", "ler_capa_campanha"));
  for (const [quem, p] of [["mestre", D], ["jogador", j]]) {
    medir(PERS + ", " + quem + " " + vez, q(p, PERS)); medir(COMB + ", " + quem + " " + vez, q(p, COMB)); medir("lote: as duas, " + quem + " " + vez, junto(p, PERS, COMB)); medir("lote: as duas e as rolagens, " + quem + " " + vez, junto(p, PERS, COMB, DEZ));
  }
  medir("listar_documentos " + vez, q(j, "listar_documentos")); medir("listar_rolagens, 10 " + vez, q(j, "listar_rolagens", { pulo: 0, limite: 10 })); medir("listar_rolagens, 25 " + vez, q(j, "listar_rolagens", { pulo: 0, limite: 25 }));
  medir("listar_personagens " + vez, q(j, "listar_personagens")); medir("listar_campanhas " + vez, q(j, "listar_campanhas"));
  medir("rolar " + vez, () => rolar(mesa, j)); medir("passar o turno " + vez, () => turno(mesa));
  if (!j.ficha) continue;
  medir("abrir a ficha (lote) " + vez, () => pedir(j, { acao: "lote", pedidos: [{ acao: "sessao" }, { acao: "ler_personagem", personagemId: j.ficha }, { acao: "ler_foto", personagemId: j.ficha }, { acao: "listar_campanhas" }] }));
  medir("salvar a ficha " + vez, () => salvar(mesa, j)); medir("ajustar um PV pelo cartão " + vez, () => ajustar(mesa, D, j, 7 + i));
}
medir("limpar o histórico", q(D, "limpar_rolagens")); medir("sincronizar_campanha, depois da limpeza", q(j, "sincronizar_campanha")); medir("rolar, depois da limpeza", () => rolar(mesa, j)); medir("sincronizar_campanha, depois da rolagem", q(j, "sincronizar_campanha"));
deixarMarcas(mesa, "ausente"); pedir(j, { acao: "sessao" }); medir("sincronizar_campanha, sem marca nenhuma", q(j, "sincronizar_campanha")); medir("sincronizar_campanha, logo depois", q(j, "sincronizar_campanha"));
/* As marcas da mesa: quando a pergunta tem o que manter. `renovada`: a chave de versões anteriores. */
const G = globalThis, cs = G.CacheService.getScriptCache(), PERG = "sincronizar_campanha", aponto = () => { pedir(j, { acao: "sessao" }); pedir(j, { acao: PERG, campanhaId: m }); S.AGORA += 1500; };
aponto(); medir("pergunta, com todas as marcas", q(j, PERG));
S.AGORA += 4 * 3600e3 + 1000; pedir(j, { acao: "sessao" }); medir("pergunta, quatro horas depois", q(j, PERG)); medir("  e a seguinte", q(j, PERG));
aponto(); cs.remove("rama.mesa." + m + ".renovada"); medir("pergunta, sem a chave da renovação", q(j, PERG));
aponto(); cs.remove(G.chaveDaMarca(m, "documentos")); medir("pergunta, sem a marca dos documentos", q(j, PERG)); medir("  e a seguinte", q(j, PERG));
S.AGORA += 6 * 3600e3 + 1000; pedir(j, { acao: "sessao" }); medir("pergunta, com todas as marcas vencidas", q(j, PERG)); medir("  e a seguinte", q(j, PERG));
S.AGORA += 6 * 3600e3 + 1000; pedir(j, { acao: "sessao" }); pedir(D, { acao: "sessao" }); const ler = cs.getAll; let vez = 0;
cs.getAll = (k) => { const r = ler(k); if (k.some((x) => x.startsWith("rama.mesa.")) && !vez++) { const e = G._EXEC; G._EXEC = null; G.doPost({ postData: { contents: JSON.stringify({ acao: PERG, campanhaId: m, token: D.token }) } }); G._EXEC = e; } return r; };
medir("duas perguntas juntas, com tudo vencido (soma)", q(j, PERG)); cs.getAll = ler; medir("  e a seguinte", q(j, PERG));
Deno.exit(0);
