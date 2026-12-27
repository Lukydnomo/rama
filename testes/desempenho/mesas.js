/* =====================================================================
   R.A.M.A. — desempenho: a mesa de cada sistema acompanhando as fichas
   ---------------------------------------------------------------------
       deno run --allow-read testes/desempenho/mesas.js
       … --so goblins,hda      só essas        --servico   com o serviço avançado do Sheets
       … --site=<pasta> --backend=<pasta>      o código de antes (LEIA-ME.md)

   Um mestre e quatro jogadores com a mesa do sistema aberta (a da
   implementação, sem modelo). Cada situação dura 3 minutos; a "parada",
   10. Cada célula: requisições/leituras da planilha · quantas vezes a lista
   de personagens (L) e a mesa (M) foram pedidas · quantas das cinco telas
   terminaram com o nome de agora (só onde uma ficha muda).
   ===================================================================== */

import { ambiente, arg, ate, bom, escrever, G, M, MIN, novoLog, oid, pedir, RELOGIO, ROTULO, S, tem } from "./comum.js";
import { abrirCampanha, MESAS } from "../campanha-pagina.js";

const SISTEMAS = String(arg("so", "goblins,brutal,tormenta20,ordem2,hda,vampiro")).split(",");
const minutos = (n) => ate(S.AGORA + n * MIN);

function gente(n) {
  ambiente.limpar(); ambiente.cache.clear(); ambiente.servicoAvancado.desligar(); G.setupRama(); G.gerarPepper(); S.FALHA = null;
  return Array.from({ length: n }, (_, i) => { G.criarUsuario("p0" + i, "Pessoa " + i, "senha-de-teste"); ambiente.novaExecucao(); const r = M.rodar({ acao: "login", usuario: "p0" + i, senha: "senha-de-teste" }).r; return { i, token: r.token, id: r.agente.id, mestre: i === 0 }; });
}
const conta = (p) => {
  const falha = (acao, r) => S.FALHA && S.FALHA(acao, p) ? { ok: false, erro: "servidor_falhou" } : r;
  const f = (c) => { const r = pedir(p, c, "página"); return c.acao === "lote" && r.ok ? { ...r, dados: { ...r.dados, respostas: c.pedidos.map((x, i) => falha(x.acao, r.dados.respostas[i])) } } : falha(c.acao, r); };
  f.id = p.id; return f;
};

async function medir(sis) {
  const s = MESAS[sis], P = gente(5), D = P[0];
  const m = bom(pedir(D, { acao: "criar_campanha", dados: { sistema: sis, nome: "Mesa", descricao: "Sintética." } }), "campanha").dados.id;
  bom(pedir(D, { acao: "salvar_participantes", campanhaId: m, membros: P.slice(1).map((x) => ({ userId: x.id, papel: "jogador" })) }), "participantes");
  const molde = await abrirCampanha(conta(D), m, { modulos: s.modulos, relogio: RELOGIO }); if (s.arruma) s.arruma(molde);
  for (const p of P.slice(1)) {
    const f = molde.F.criarFicha({ nome: "Ficha " + p.i, tipoFicha: sis }); if (s.bloco) f[sis] = s.bloco(molde.G);
    p.ficha = bom(pedir(p, { acao: "criar_personagem", dados: f }), "ficha").dados.id; bom(pedir(p, { acao: "vincular_personagem", campanhaId: m, personagemId: p.ficha }), "vínculo");
  }
  molde.sinc.parar(); if (tem("servico")) ambiente.servicoAvancado.ligar();
  const renomear = (p, nome) => { const guarda = S.LOG; S.LOG = null; const l = bom(pedir(p, { acao: "ler_personagem", personagemId: p.ficha }), "ler"); l.dados.nome = nome; bom(pedir(p, { acao: "salvar_personagem", personagemId: p.ficha, rev: l.rev, dados: l.dados }), "salvar"); S.LOG = guarda; };
  const mexer = () => { const guarda = S.LOG; S.LOG = null; const ler = bom(pedir(D, { acao: s.ler, campanhaId: m }), "ler a mesa"); if (s.salvar) { const e = ler.dados.estado; if (sis === "vampiro") e.noite = (e.noite || 1) + 1; else e.dia = (e.dia || 1) + 1; bom(pedir(D, { acao: s.salvar, campanhaId: m, rev: ler.rev || 0, opId: oid(), estado: e }), "salvar a mesa"); } else bom(pedir(D, { acao: s.operar, campanhaId: m, opId: oid(), rev: ler.dados.rev, operacao: { brutal: { tipo: "novaSessao" }, ordem2: { tipo: "novaMissao", nome: "Farol" }, hda: { tipo: "iniciarSessao" } }[sis] }), "operar a mesa"); S.LOG = guarda; };
  mexer(); G.marcarMesa(m);

  const conta1 = async (fn) => { const l = S.LOG = novoLog(); await fn(); S.LOG = null; return l; };
  const vezes = (l, acao) => (l.por[acao] ? l.por[acao].n : 0) + Object.entries(l.lotes).reduce((n, [k, v]) => n + k.split("+").filter((x) => x === acao).length * v, 0);
  const celula = (l) => `${l.http || 0}/${l.leituras || 0} · L${vezes(l, "listar_personagens_campanha")} M${vezes(l, s.ler)}`;
  const abrir = async (antes) => { const g = []; for (const p of P) { const q = await abrirCampanha(conta(p), m, { comSessao: true, modulos: s.modulos, telas: s.telas, relogio: RELOGIO }); if (s.arruma) s.arruma(q); if (antes) await q.aba(antes); await q.aba(s.aba); g.push(q); } await minutos(0.7); return g; };
  const saida = {}; let nome = 0;
  for (const [como, antes] of [["direto", ""], ["depois de Personagens", "Personagens"]]) {
    let g; const c = saida[como] = {}; c["abrir"] = celula(await conta1(async () => { g = await abrir(antes); }));
    /* Quem chega à tela com o nome de agora. */
    const viu = (n) => g.filter((q) => q.texto().includes(n)).length + "/5";
    const situacao = async (titulo, fn, min) => { let n = ""; const l = await conta1(async () => { n = await fn(); await minutos(min || 3); }); c[titulo] = celula(l) + (n ? " · " + viu(n) : ""); S.FALHA = null; };
    await situacao("parada, 10 min", () => "", 10);
    await situacao("uma ficha", () => { renomear(P[1], "Nome" + (++nome)); return "Nome" + nome; });
    await situacao("quatro em 4 s", async () => { for (const p of P.slice(1)) { renomear(p, "Nome" + (++nome)); await ate(S.AGORA + 1000); } return "Nome" + nome; });
    await situacao("ficha e mesa juntas", () => { renomear(P[1], "Nome" + (++nome)); mexer(); return "Nome" + nome; });
    await situacao("uma ficha, e a leitura falha uma vez", () => { const ja = {}, qual = sis === "vampiro" ? "listar_personagens_campanha" : s.ler; S.FALHA = (acao, p) => acao === qual && !ja[p.id] && (ja[p.id] = true); renomear(P[1], "Nome" + (++nome)); return "Nome" + nome; });
    g.forEach((q) => q.sinc.parar());
  }
  escrever(`\n## ${sis}`); for (const t of Object.keys(saida.direto)) escrever(`   ${t.padEnd(38)} direto ${saida.direto[t].padEnd(30)} depois de Personagens ${saida["depois de Personagens"][t]}`);
}

escrever("R.A.M.A. — a mesa de cada sistema, 5 pessoas\n" + ROTULO);
for (const sis of SISTEMAS) await medir(sis);
Deno.exit(0);
