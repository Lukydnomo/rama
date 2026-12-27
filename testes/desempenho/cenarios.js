/* =====================================================================
   R.A.M.A. — desempenho: cenários de 10 minutos
   ---------------------------------------------------------------------
       deno run --allow-read testes/desempenho/cenarios.js
       … --so A,C,F           só esses           --servico      com o serviço avançado do Sheets
       … --marcas ausente     cheia (padrão), ausente ou fora   --gente 10
       … --historico 1500     rolagens guardadas  --min 10      duração
       … --rolagens 20        quantas, em C
       … --so brutal          fichas e mesa de BRUTAL (só no modelo da página)
       … --modelo · --ideias nome     ver LEIA-ME.md

     A  todos em Personagens, ninguém mexe     F  combate: 40 turnos, 30 ajustes, 40 rolagens
     C  A com 20 rolagens                      G  duas abas por pessoa, com 20 rolagens
     D  todos em Rolagens, com 20              H  C com duas pessoas em segundo plano por 6 min
     J  A com um PV que muda, e nenhuma falha (a referência dos dois seguintes)
     K  J com a busca da lista falhando uma vez por pessoa
     L  J com ela falhando por 4 minutos
     E  mestre no Combate, os outros na ficha  I  C com a rede fora por 2 min
     M  combate: só 40 turnos, com uma criação do mestre, uma criatura do
        catálogo e uma escrita na hora
     N  M sem foto nenhuma, e sem a criação do mestre
     O  M com oito trocas e remoções de fotos e da imagem da criação
     P  D com 100 rolagens abertas em cada página ("Carregar mais" três vezes)
     Q  todos em Rolagens, com uma só, e nenhuma falha (a referência dos dois seguintes)
     R  Q com a busca dela falhando uma vez por pessoa
     S  Q com ela falhando por 4 minutos
   A abertura das páginas e o primeiro minuto ficam fora da conta.
   ===================================================================== */

import { abrirFicha, ajustar, ambiente, arg, ate, bom, canalDeAbas, deixarMarcas, em, escrever, fichaQueAcompanha, folha, MIN, MODELO, montar, novoLog, oid, pagCampanha, pedir, porAcao, resumo, rolar, ROTULO, S, salvar, tem, trocarFoto, trocarImagemDaCriacao, turno } from "./comum.js";

const DUR = Number(arg("min", 10)), O = { gente: Number(arg("gente", 5)), historico: Number(arg("historico", 200)), servico: tem("servico"), marcas: arg("marcas", "cheia") };

const abrirTodas = async (lista) => { for (const s of lista) await s.abrir(); return lista; };
const todos = (aba) => (m) => abrirTodas(m.P.map((p) => pagCampanha(m, p, aba)));
const jogador = (m, k) => m.J[k % Math.max(1, m.J.length)] || m.D;
const rolagens = (n) => (m, _g, a) => { for (let k = 0; k < n; k++) a(DUR * (k + 0.5) / n, () => rolar(m, jogador(m, k))); };
const CENARIOS = {
  A: { nome: "parada", abrir: todos("personagens") },
  C: { nome: arg("rolagens", 20) + " rolagens", abrir: todos("personagens"), agir: rolagens(Number(arg("rolagens", 20))) },
  D: { nome: "aba Rolagens, 20 rolagens", abrir: todos("rolagens"), agir: rolagens(20) },
  E: { nome: "mestre no Combate, jogadores nas fichas", abrir: async (m) => { m.J.forEach((p) => abrirFicha(m, p)); return await abrirTodas([pagCampanha(m, m.D, "combate")]); }, agir: (m, g, a) => { rolagens(20)(m, g, a); if (m.J.length) for (let k = 0; k < 20; k++) a(0.25 + k * 0.5, () => salvar(m, jogador(m, k))); } },
  F: { nome: "combate ativo", abrir: todos("combate"), agir: (m, g, a) => { rolagens(40)(m, g, a); for (let k = 0; k < 40; k++) a(0.05 + k * 0.25, () => turno(m)); if (m.J.length) for (let k = 0; k < 30; k++) a(0.2 + k / 3, () => { const d = jogador(m, k); ajustar(m, k % 2 ? d : m.D, d, 1 + k % 9); }); } },
  G: { nome: "duas abas por pessoa, 20 rolagens", abrir: async (m) => { const l = []; for (const p of m.P) { const c = canalDeAbas(), x = await abrirTodas([pagCampanha(m, p, "personagens", c), pagCampanha(m, p, "rolagens", c)]); if (MODELO) { x[0].outra = x[1].receber; x[1].outra = x[0].receber; } l.push(...x); } return l; }, agir: rolagens(20) },
  H: { nome: "duas pessoas em segundo plano por 6 min", abrir: todos("personagens"), agir: (m, g, a) => { rolagens(20)(m, g, a); g.forEach((s, i) => { if (i % 2) { a(2, () => s.esconder(true)); a(8, () => s.esconder(false)); } }); } },
  I: { nome: "rede fora por 2 min", abrir: todos("personagens"), agir: (m, _g, a) => { let pendentes = 0; for (let k = 0; k < 20; k++) a(k * 0.5 + 0.25, () => { if (S.REDE) rolar(m, jogador(m, k)); else pendentes++; }); a(3, () => { S.REDE = false; }); a(5, () => { S.REDE = true; for (let k = 0; k < pendentes; k++) rolar(m, jogador(m, k)); }); } },
};

/* As imagens de quem está com a vez: o mesmo combate dá cinco voltas e meia. */
const turnos = (m, _g, a) => { for (let k = 0; k < 40; k++) a(0.05 + k * 0.25, () => turno(m)); }, outraFoto = (k) => "data:image/webp;base64," + "BCDE"[k % 4].repeat(15000);
CENARIOS.M = { nome: "combate, as mesmas pessoas e nenhuma imagem muda", abrir: todos("combate"), agir: turnos, mesa: { criaturas: "mistas" } };
CENARIOS.N = { nome: "combate sem fotos", abrir: todos("combate"), agir: turnos, mesa: { semFotos: true } };
CENARIOS.O = { nome: "combate, com trocas e remoções de imagens", abrir: todos("combate"), mesa: { criaturas: "mistas" }, agir: (m, g, a) => { turnos(m, g, a); [["J", 0, 0], ["J", 1, ""], ["C", 0, 1], ["J", 1, 2], ["J", 2, 3], ["C", 0, ""], ["J", 0, ""], ["J", 0, 1]].forEach(([de, i, k], n) => a(0.6 + n * 1.15, () => { const nova = k === "" ? "" : outraFoto(k); if (de === "C") trocarImagemDaCriacao(m, nova); else trocarFoto(m, jogador(m, i), nova); })); } };

/* A falha é da busca que a mudança manda fazer, no minuto 1. */
const comMudanca = (falhar) => ({ abrir: todos("personagens"), agir: (m, _g, a) => { a(1, () => { ajustar(m, m.D, m.J[0] || m.D, 7); if (falhar) falhar(a); }); } });
CENARIOS.J = Object.assign({ nome: "um PV muda" }, comMudanca());
CENARIOS.K = Object.assign({ nome: "um PV muda, e a busca falha uma vez por pessoa" }, comMudanca(() => { const ja = {}; S.FALHA = (acao, p) => { if (acao !== "listar_personagens_campanha" || ja[p.id]) return false; return ja[p.id] = true; }; }));
CENARIOS.L = Object.assign({ nome: "um PV muda, e a busca falha por 4 min" }, comMudanca((a) => { S.FALHA = (acao) => acao === "listar_personagens_campanha"; em(4 * MIN, () => { S.FALHA = null; }); }));

/* A falha é de uma resposta: duas buscas no mesmo lote são duas. */
CENARIOS.P = Object.assign({}, CENARIOS.D, { nome: "aba Rolagens com 100 abertas, 20 rolagens", abrir: async (m) => { const l = await todos("rolagens")(m); for (let k = 0; k < 3; k++) { await ate(S.AGORA + 2000); l.forEach((s) => s.clicar(/Carregar mais/)); } await ate(S.AGORA + 2000); return l; } });
const umaRolagem = (falhar) => ({ abrir: todos("rolagens"), agir: (m, _g, a) => { a(1, () => { if (falhar) falhar(); rolar(m, jogador(m, 0)); }); } });
CENARIOS.Q = Object.assign({ nome: "aba Rolagens, uma rolagem" }, umaRolagem());
CENARIOS.R = Object.assign({ nome: "aba Rolagens, uma rolagem, e a busca dela falha uma vez por pessoa" }, umaRolagem(() => { const quando = {}; S.FALHA = (acao, p) => { if (acao !== "listar_rolagens") return false; quando[p.id] = quando[p.id] || S.AGORA; return quando[p.id] === S.AGORA; }; }));
CENARIOS.S = Object.assign({ nome: "aba Rolagens, uma rolagem, e a busca dela falha por 4 min" }, umaRolagem(() => { S.FALHA = (acao) => acao === "listar_rolagens"; em(4 * MIN, () => { S.FALHA = null; }); }));

async function rodar(letra, c, o) {
  const m = montar(Object.assign({}, o, c.mesa)); if (o.antes) o.antes(m); deixarMarcas(m, o.marcas);
  S.LOG = novoLog(); const g = await c.abrir(m); await ate(S.AGORA + MIN);
  const abertura = S.LOG, l = S.LOG = novoLog(), inicio = S.AGORA; if (c.agir) c.agir(m, g, (min, f) => em(min * MIN, f)); await ate(inicio + DUR * MIN); S.LOG = null;
  if (!MODELO) g.forEach((s) => s.fechar());
  escrever(`\n## ${letra} · ${c.nome} | ${m.P.length} pessoas, ${DUR} min, marcas ${o.marcas}${o.servico ? ", com o serviço avançado" : ""}\n   ${resumo(l)}\n   ${porAcao(l)}\n   (abertura: ${abertura.http} requisições, ${abertura.leituras} leituras)`);
}

/* BRUTAL: as fichas dos jogadores acompanham a mesa do mestre. */
const BRUTAL = {
  parada: { nome: "BRUTAL, ninguém mexe", abrir: (m) => abrirTodas(m.P.map((p) => p.mestre ? pagCampanha(m, p, "diretora") : fichaQueAcompanha(m, p, "brutal", "ler_brutal"))) },
  acoes: { nome: "BRUTAL, 20 ações do mestre", agir: (m, _g, a) => { for (let k = 0; k < 20; k++) a(0.25 + k / 2, () => bom(pedir(m.D, { acao: "brutal_operar", campanhaId: m.m, opId: oid(), operacao: { tipo: "recurso", quem: jogador(m, k).ficha, nome: "Lanterna " + k, usos: 1 } }, "ação do jogo"), "operação")); } },
};
BRUTAL.acoes.abrir = BRUTAL.parada.abrir;
/* Um Desejo Obscuro que não termina: a gravação morreu no meio e a ficha não abre mais. */
function desejoPreso(m) {
  const p = m.P[1]; ambiente.matarEm({ aba: "PERSONAGENS_BLOCOS", metodo: "setValues" });
  try { pedir(p, { acao: "brutal_operar", campanhaId: m.m, opId: oid(), operacao: { tipo: "apego", apego: "desejo", quem: p.ficha, descricao: "Sintético" } }); } catch { /* encerrada */ }
  ambiente.removerGanchos(); ambiente.novaExecucao(); globalThis._EXEC = null;
  const f = folha("PERSONAGENS_BLOCOS"), c = f.linhas[0].indexOf("conteudo"), q = f.linhas[0].indexOf("personagemId"); f.linhas.forEach((l) => { if (l[q] === p.ficha) l[c] = "quebrado"; }); ambiente.cache.clear();
}

escrever("R.A.M.A. — cenários de " + DUR + " min\n" + ROTULO);
const quais = String(arg("so", "A,C,F")).split(",");
if (quais.includes("brutal")) {
  if (!MODELO) { escrever("Os cenários de BRUTAL só existem no modelo da página: rode com --modelo."); Deno.exit(1); }
  for (const [k, c] of Object.entries(BRUTAL)) for (const antes of [null, desejoPreso]) await rodar("BRUTAL " + k + (antes ? ", com um Desejo preso" : ""), c, Object.assign({}, O, { sistema: "brutal", antes }));
} else for (const k of quais) { if (!CENARIOS[k]) { escrever("Cenário desconhecido: " + k); Deno.exit(1); } await rodar(k, CENARIOS[k], O); }
Deno.exit(0);
