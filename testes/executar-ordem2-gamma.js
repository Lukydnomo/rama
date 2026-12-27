/* =====================================================================
   R.A.M.A. — testes de Ordem II: Playtest Gamma
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-ordem2-gamma.js

   Criação rápida, progressão por patamar, compras e carga, o motor de
   testes e as mesas (combate, investigação, furtividade, perseguição e
   desafios) sem aventura nenhuma carregada, e as fichas antigas passando
   pela normalização duas vezes. Dados: FILA combinada (nada ao acaso).
   ===================================================================== */

const ARQUIVOS = ["catalogo", "gamma", "regras", "motor", "mesa", "ameacas", "procedimentos", "evolucao", "paranormal"].map((n) => "js/ordem2/" + n + ".js");
globalThis.window = globalThis;
for (const caminho of ARQUIVOS) {
  const codigo = await Deno.readTextFile(new URL("../" + caminho, import.meta.url));
  try { (0, eval)(codigo); } catch (e) { console.error(`Falhou ao carregar ${caminho}: ${e.message}\n${e.stack}`); Deno.exit(1); }
}
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const falhas = [];
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(nome, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${nome}`); } else { falharam++; falhas.push(nome); console.log(`  ${VERMELHO}FALHOU${FIM} ${nome}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  iguais(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const K = globalThis.RAMAOrdem2Catalogo, R = globalThis.RAMAOrdem2, MO = globalThis.RAMAOrdem2Motor, ME = globalThis.RAMAOrdem2Mesa, P = globalThis.RAMAOrdem2Proc, EV = globalThis.RAMAOrdem2Evolucao;
const copia = (x) => JSON.parse(JSON.stringify(x));
const MESTRE = { mestre: true, pode: [] };
const jog = (...ids) => ({ mestre: false, pode: ids });
const fila = (...v) => { const q = v.slice(); const f = (n) => { if (!q.length) throw new Error("fila de dados vazia (d" + n + ")"); const x = q.shift(); if (x > n) throw new Error(x + " não cabe num d" + n); return x; }; f.resto = q; return f; };
const nada = (n) => { throw new Error("rolou sem esperar (d" + n + ")"); };
const cria = (o) => { const r = R.deRapida(Object.assign({ perfil: "executor", vocacaoId: "robusto", ocupacaoId: "g_cientista" }, o)); if (!r.ok) throw new Error(r.erros.join("; ")); return r.bloco; };
const dado = (b, k) => R.dadoDaPericia(b, R.pericia(b, k));
function mesa(blocos) {
  const fichas = {};
  Object.keys(blocos).forEach((k) => { fichas[k] = { nome: k[0].toUpperCase() + k.slice(1), bloco: R.normalizar(copia(blocos[k])) }; });
  return { estado: ME.estadoVazio("contemporaneo"), fichas };
}
/* Uma operação como o servidor faz: normaliza, aplica e só grava se deu. */
function op(m, o, papel, rolar) {
  const e = ME.normalizar(copia(m.estado));
  const fs = copia(m.fichas); Object.keys(fs).forEach((k) => { fs[k].bloco = R.normalizar(fs[k].bloco); });
  const r = ME.aplicar(e, fs, o, papel || MESTRE, rolar || nada, {});
  if (r.ok) { m.estado = copia(ME.normalizar(e)); m.fichas = copia(fs); }
  return r;
}
const bl = (m, k) => m.fichas[k].bloco;
const textos = (r) => (r.eventos || []).map((x) => x.texto).join(" | ") + (r.motivo || "");

/* =================================================================== */
t.grupo("Criação rápida (pp. 88–99)");
{
  const b = cria({ vocacaoId: "curandeiro" });
  t.iguais("B · Executor + Curandeiro + Cientista: três escolhas à parte", [b.perfil, b.vocacao.id, b.ocupacao.id], ["executor", "curandeiro", "g_cientista"]);
  t.iguais("  d6/d10/d6, 8 PV, 10 PD, nível 1 e Humilde", [b.base.atributos, R.pvMax(b), R.pdMax(b), b.nivel, K.RIQUEZAS[b.riqueza.categoria].nome], [{ fisico: 6, mente: 10, emocao: 6 }, 8, 10, 1, "Humilde"]);
  t.iguais("D · os passos da Mente já vêm na lista impressa: nada a distribuir", [EV.passosPendentes(b), EV.pendencias(b).length], [0, 0]);
  t.iguais("  perícias da lista em d6, o resto em d4", [dado(b, "medicina"), dado(b, "inspecionar"), dado(b, "aptidao:exatas"), dado(b, "luta")], [6, 6, 6, 4]);
  const c = cria({ vocacaoId: "robusto" }), d = cria({ vocacaoId: "resoluto" });
  t.iguais("C · trocar só a vocação troca só o que é dela", [R.pvMax(c), R.pdMax(c), R.pvMax(d), R.pdMax(d)], [11, 10, 8, 13]);
  t.ok("  sem resto da anterior", !d.habilidades.some((h) => h.ref === "voc_robusto") && d.habilidades.filter((h) => h.origem === "vocacao").length === 1);
  const n = R.normalizar(copia(b)); R.definirVocacao(n, "robusto"); R.definirVocacao(n, "robusto");
  t.iguais("  na ficha pronta também: entra uma vez só", [n.habilidades.filter((h) => h.origem === "vocacao").map((h) => h.ref), R.pvMax(n)], [["voc_robusto"], 11]);
  t.iguais("H · Perito no nível 1 põe a perícia em d8, acima do limite d6", dado(cria({ vocacaoId: "perito", escolhas: { pericia: "medicina" } }), "medicina"), 8);
  t.ok("  Focado sem atributo e Marcial sem proficiência são recusados", !R.conferirRapida({ perfil: "executor", vocacaoId: "focado", ocupacaoId: "g_medico" }).ok && !R.conferirRapida({ perfil: "executor", vocacaoId: "marcial", ocupacaoId: "g_medico" }).ok);
  t.iguais("N · Emoção d6 dá 3 pontos de relação; Cativante soma 1", [R.pontosDeRelacao(b).total, R.pontosDeRelacao(cria({ vocacaoId: "cativante" })).total], [3, 4]);
  t.iguais("  12 ocupações e 10 vocações, na ordem do d12 e do d10", [K.OCUPACOES_GAMMA.length, K.VOCACOES.length, K.OCUPACOES_GAMMA[2].nome], [12, 10, "Cientista"]);
}

t.grupo("Progressão (pp. 106–110)");
{
  const m = mesa({ ana: cria({ vocacaoId: "robusto" }) });
  const sobe = (escolha) => { const a = op(m, { tipo: "subirNivel", personagem: "ana" }); if (!a.ok) return a; return op(m, { tipo: "escolherMelhoria", quem: "ana", pendente: bl(m, "ana").evolucao.pendente.id, escolha }, jog("ana")); };
  const r2 = sobe({ pendente: true });
  t.iguais("I · nível 2: poder geral fica pendente, marcado como lacuna", [r2.ok, bl(m, "ana").nivel, bl(m, "ana").evolucao.lacunas.length, R.pvMax(bl(m, "ana")), R.pdMax(bl(m, "ana"))], [true, 2, 1, 13, 14]);
  const demais = (() => { op(m, { tipo: "subirNivel", personagem: "ana" }); return op(m, { tipo: "escolherMelhoria", quem: "ana", pendente: bl(m, "ana").evolucao.pendente.id, escolha: { passos: { luta: 3 } } }, jog("ana")); })();
  t.ok("F · nível 3 (veterano): d10 em perícia ainda é recusado", !demais.ok && /limite/.test(demais.motivo), textos(demais));
  const r3 = op(m, { tipo: "escolherMelhoria", quem: "ana", pendente: bl(m, "ana").evolucao.pendente.id, escolha: { passos: { luta: 2, medicina: 1, vigor: 2, atletismo: 2, percepcao: 1 } } }, jog("ana"));
  t.iguais("G · 6 passos + 2 de Mente d10 = 8 no treinamento", [r3.ok, dado(bl(m, "ana"), "luta"), dado(bl(m, "ana"), "medicina"), EV.passosPorTreino(bl(m, "ana"))], [true, 8, 8, 8]);
  t.iguais("E · Robusto no veterano vale 6 (não 3 + 6)", [R.pvMax(bl(m, "ana")), R.patamarDe(bl(m, "ana"))], [8 + 2 + 2 + 6, "veterano"]);
  t.iguais("  normalizar de novo não acumula", R.pvMax(R.normalizar(copia(bl(m, "ana")))), 18);
  t.iguais("  bônus de lesão e trauma do patamar", ["iniciante", "veterano", "elite", "lenda"].map((p) => K.PATAMARES[p].bonus), [0, 1, 2, 3]);
  const id = bl(m, "ana").evolucao.registros.slice(-1)[0].id;
  const repete = op(m, { tipo: "escolherMelhoria", quem: "ana", pendente: "de-antes", escolha: { passos: { luta: 1 } } }, jog("ana"));
  t.ok("X · repetir a escolha já feita não dá outro nível", !repete.ok && bl(m, "ana").nivel === 3 && !!id);
}

t.grupo("Compras, carga e o que está vestido (pp. 82–87)");
{
  const b = cria({ ocupacaoId: "g_medico" });
  t.iguais("O · Humilde: 4 espaços de preço I e 2 de preço II", [R.espacosDeCompra(b)].map((e) => [e.linhas ? e.linhas[0].total : e[0] && e[0].total, e.linhas ? e.linhas[1].total : e[1] && e[1].total])[0], [4, 2]);
  const r3 = R.receberItem(b, K.itemDoCatalogo("pistola"), "compra");
  t.ok("  um item de luxo não cabe na riqueza Humilde", !r3.ok, r3.motivo);
  const pesa = (n) => { const x = cria({ ocupacaoId: "g_medico" }); for (let i = 0; i < n; i++) x.itens.push(R.normalizar({ itens: [{ nome: "Caixa", espacos: 1, quantidade: 1 }] }).itens[0]); return x; };
  t.iguais("P · Físico d6: 6 livre, 7 a 12 lento, 13 impossível", [6, 7, 12, 13].map((n) => R.carga(pesa(n)).estado), ["livre", "lento", "lento", "impossivel"]);
  t.ok("  lento de verdade: −2 passos em Luta, Acrobacia e Atletismo", MO.montar(pesa(7), { pericia: "atletismo" }).montagem.dados[1].faces === 4 && R.condicoesAtivas(pesa(7)).some((c) => (c.id || c) === "lento"));
  const v = cria({ ocupacaoId: "g_medico" });
  ["coturno", "amuleto", "traje_social"].forEach((i) => R.receberItem(v, K.itemDoCatalogo(i), "livre"));
  const feitos = v.itens.map((i) => R.vestir(v, i.id, true));
  t.iguais("Q · o terceiro item vestido fica, sem dar benefício", [v.itens.filter((i) => i.vestido).length, R.vestidosAtivos(v).length, feitos[2].semBeneficio === true], [3, 2, true]);
  const g = cria({ ocupacaoId: "g_medico", perfil: "analista" }), mil = cria({ ocupacaoId: "g_medico", vocacaoId: "marcial", escolhas: { proficiencia: "tatica" } });
  [g, mil].forEach((x) => { R.receberItem(x, K.itemDoCatalogo("faca_militar"), "livre"); R.empunhar(x, x.itens[0].id, true); });
  const f = (x) => MO.montar(x, { pericia: "luta", tipo: "ataque", arma: x.itens[0].id }).montagem;
  t.ok("R · arma tática sem proficiência: penalidade; Marcial tático não tem", /profici/i.test(JSON.stringify(f(g))) && !/profici/i.test(JSON.stringify(f(mil))));
}

t.grupo("Motor de testes (pp. 49–57)");
{
  const b = cria({ ocupacaoId: "g_medico" });
  t.iguais("DT comum 10; ataque 7", [MO.montar(b, { pericia: "medicina" }).montagem.dt, MO.montar(b, { pericia: "luta", tipo: "ataque" }).montagem.dt], [10, 7]);
  const muitos = MO.montar(b, { pericia: "medicina", passos: [{ alvo: "pericia", n: 1, fonte: "A" }, { alvo: "pericia", n: 1, fonte: "B" }, { alvo: "atributo", n: 1, fonte: "C" }] });
  const soma = muitos.ok ? muitos.montagem.dados[0].faces + muitos.montagem.dados[1].faces : 0;
  t.ok("no máximo dois aumentos por teste", !muitos.ok || soma === 10 + 10, String(soma));
  t.iguais("M · pontos temporários saem primeiro", (() => { const x = cria({}); x.recursos.pvTemp = 4; MO.aplicarDano(x, { valor: 6, tipo: "fisico" }); return [x.recursos.pvTemp, R.pvMax(x) - x.recursos.pv.atual]; })(), [0, 2]);
  const imp = (x) => { const h = R.habilidadesDoTipo(x, "impeto")[0], m = R.motorDe(h, x); return [m.espacos, m.opcoes.map((o) => o.custo + ":" + (o.faces || o.efeito)).join()]; };
  t.iguais("J · Ímpeto: comum 3, Raven 3, Heitor 5 com o +d10 só dele", [imp(cria({})), imp(R.dePreset("raven_gamma")), imp(R.dePreset("heitor_gamma"))], [[3, "1:4,3:passoAtributo"], [3, "1:4,3:passoAtributo"], [5, "1:4,2:10,3:passoAtributo"]]);
}

t.grupo("Mesa · Ímpeto, Análise e Prontidão");
{
  const m = mesa({ exe: cria({ ocupacaoId: "g_lutador" }), ana: cria({ perfil: "analista" }), vig: cria({ perfil: "vigilante" }) });
  const falha = op(m, { tipo: "teste", quem: "exe", pedido: { pericia: "crime" }, confirmar: true }, jog("exe"), fila(2, 3));
  const h = () => R.habilidadesDoTipo(bl(m, "exe"), "impeto")[0];
  t.iguais("falha num teste relevante enche 1 espaço", [falha.ok, h().estado.espacos], [true, 1]);
  op(m, { tipo: "teste", quem: "exe", pedido: { pericia: "crime", banal: true }, confirmar: true }, jog("exe"), fila(2, 3));
  t.iguais("  marcada como banal, não enche", h().estado.espacos, 1);
  const an = () => R.habilidadesDoTipo(bl(m, "ana"), "analise")[0];
  [0, 1, 2].forEach(() => op(m, { tipo: "usarHabilidade", quem: "ana", habilidade: an().id }, jog("ana")));
  t.iguais("K · Análise: 2 por ação, limite 4", an().estado.marcadores, 4);
  const ta = op(m, { tipo: "teste", quem: "ana", pedido: { pericia: "medicina" } }, jog("ana"), fila(5, 3));
  const aj = op(m, { tipo: "resolverTeste", testeId: ta.resultado.teste, ajustes: [{ indice: 0, delta: 1 }, { indice: 1, delta: 1 }], confirmar: true }, jog("ana"));
  t.iguais("  +1 em cada dado: 8 vira 10 e passa; sobram 2 marcadores", [aj.ok, aj.resultado.resultado.total, aj.resultado.resultado.sucesso, an().estado.marcadores], [true, 10, true, 2]);
  const dup = op(m, { tipo: "resolverTeste", testeId: ta.resultado.teste, ajustes: [{ indice: 0, delta: 1 }], confirmar: true }, jog("ana"));
  t.ok("  repetir depois de valer é recusado, sem gastar de novo", !dup.ok && an().estado.marcadores === 2);
  const te = op(m, { tipo: "teste", quem: "exe", pedido: { pericia: "luta" }, aguardar: true }, jog("exe"), fila(1, 4));
  const pd0 = bl(m, "vig").recursos.pd.atual;
  const longe = op(m, { tipo: "resolverTeste", testeId: te.resultado.teste, rerrolar: { indice: 1, por: "vig" } }, jog("vig"), fila(6));
  const um = op(m, { tipo: "resolverTeste", testeId: te.resultado.teste, rerrolar: { indice: 0, por: "vig", alcanceCurto: true } }, jog("vig"), fila(6));
  const ok = op(m, { tipo: "resolverTeste", testeId: te.resultado.teste, rerrolar: { indice: 1, por: "vig", alcanceCurto: true } }, jog("vig"), fila(6));
  t.iguais("L · Prontidão no teste de outra pessoa: alcance curto, nunca um 1, 2 PD", [longe.ok, um.ok, ok.ok, pd0 - bl(m, "vig").recursos.pd.atual], [false, false, true, 2]);
  const alheio = op(m, { tipo: "resolverTeste", testeId: te.resultado.teste, rerrolar: { indice: 1, por: "vig", alcanceCurto: true } }, jog("exe"), fila(6));
  t.ok("  quem não conduz o vigilante não gasta a Prontidão dele", !alheio.ok);
  const cena = op(m, { tipo: "novaCena", cenaTipo: "livre", nome: "Depois" });
  t.iguais("  no fim da cena somem os marcadores e o Ímpeto", [cena.ok, an().estado.marcadores, h().estado.espacos], [true, 0, 0]);
}

t.grupo("Mesa · combate sem aventura (pp. 65–69)");
{
  const luta = cria({ ocupacaoId: "g_militar", vocacaoId: "marcial", escolhas: { proficiencia: "tatica" } });
  R.receberItem(luta, K.itemDoCatalogo("submetralhadora"), "livre"); R.receberItem(luta, K.itemDoCatalogo("balas_curtas"), "livre");
  const m = mesa({ exe: luta, vig: cria({ perfil: "vigilante" }) });
  const arma = bl(m, "exe").itens[0].id;
  t.ok("começa do zero", op(m, { tipo: "iniciarCombate", personagens: ["exe", "vig"], npcs: [{ nome: "Cultista", pv: 12, atributos: { fisico: 8 }, pericias: { luta: 6, acrobacia: 4 }, ataques: [{ nome: "Faca", alcance: "corpo", dano: 2 }] }], antecipar: false }).ok);
  const npc = m.estado.combate.participantes.find((p) => p.tipo === "npc").id;
  const guardada = op(m, { tipo: "declarar", quem: "exe", acao: "agredirDistancia", alvo: npc, arma }, jog("exe"));
  t.ok("arma guardada: recusa na declaração, antes dos dados", !guardada.ok, textos(guardada));
  const saca = op(m, { tipo: "equipar", quem: "exe", item: arma, acao: "empunhar" }, jog("exe"));
  t.ok("sacar é ação livre com −1 passo na rodada", saca.ok && /−1 passo/.test(textos(saca)), textos(saca));
  const mun = bl(m, "exe").itens[0].municao.atual;
  if (!mun) t.ok("  recarrega", op(m, { tipo: "recarregar", quem: "exe", item: arma }, jog("exe")).ok);
  const antes = bl(m, "exe").itens[0].municao.atual;
  const de = op(m, { tipo: "declarar", quem: "exe", acao: "agredirDistancia", alvo: npc, arma, opcoes: { rajada: 2 } }, jog("exe"));
  op(m, { tipo: "declarar", ator: npc, acao: "agredirCorpo", alvo: "pc-vig" });
  op(m, { tipo: "aplicarFase" }); op(m, { tipo: "aplicarFase" });
  const rola = op(m, { tipo: "aplicarFase" }, MESTRE, fila(6, 4));
  const pv = () => m.estado.combate.participantes.find((p) => p.id === npc).bloco.recursos.pv.atual, pv0 = pv();
  const aplica = op(m, { tipo: "aplicarFase" }, MESTRE, fila(3, 2));
  t.iguais("rajada: gasta 10 balas e soma os dois d4 (RA 6 + 4 + 5 = 15)", [de.ok, rola.ok, antes - bl(m, "exe").itens[0].municao.atual, pv0 - pv()], [true, true, 10, 12], textos(aplica));
  const m2 = mesa({ vig: cria({ perfil: "vigilante", ocupacaoId: "g_lutador" }) });
  op(m2, { tipo: "iniciarCombate", personagens: ["vig"], npcs: [{ nome: "Capanga", pv: 20, atributos: { fisico: 8 }, pericias: { luta: 8, acrobacia: 4 }, ataques: [{ nome: "Porrete", alcance: "corpo", dano: 1 }] }], antecipar: false });
  const n2 = m2.estado.combate.participantes.find((p) => p.tipo === "npc").id;
  op(m2, { tipo: "declarar", ator: n2, acao: "agredirCorpo", alvo: "pc-vig" });
  op(m2, { tipo: "declarar", quem: "vig", acao: "agarrar", alvo: n2 }, jog("vig"));
  for (let i = 0; i < 4; i++) op(m2, { tipo: "aplicarFase" });
  const rl = op(m2, { tipo: "aplicarFase" }, MESTRE, fila(7, 6, 5, 4));
  const dn = m2.estado.combate.declaracoes.find((d) => d.ator === n2);
  const pn = op(m2, { tipo: "prontidaoNpc", quem: "vig", declaracao: dn.id, indice: 0, alcanceCurto: true }, jog("vig"), fila(2));
  const outra = op(m2, { tipo: "prontidaoNpc", quem: "vig", declaracao: dn.id, indice: 1, alcanceCurto: true }, jog("vig"), fila(2));
  t.ok("L · Prontidão no dado de um NPC: uma vez por rodada", rl.ok && pn.ok && !outra.ok, textos(rl) + textos(pn) + textos(outra));
  const v2 = ME.vista(copia(m2.estado), jog("vig"), m2.fichas);
  t.ok("  a rolagem guardada do NPC não vai para o jogador", !/"rolagem":\{"faces/.test(JSON.stringify(v2.combate.declaracoes)));
}
{
  const m = mesa({ exe: cria({ ocupacaoId: "g_lutador" }), vit: cria({ ocupacaoId: "g_medico" }) });
  op(m, { tipo: "iniciarCombate", personagens: ["exe", "vit"], npcs: [], antecipar: false });
  op(m, { tipo: "declarar", quem: "exe", acao: "agarrar", alvo: "pc-vit" }, jog("exe"));
  for (let i = 0; i < 4; i++) op(m, { tipo: "aplicarFase" });
  op(m, { tipo: "aplicarFase" }, MESTRE, fila(9, 6));
  const ag = op(m, { tipo: "aplicarFase" }, MESTRE, fila(2, 2));
  t.ok("agarrar deixa a condição e quem segura", ag.ok && bl(m, "vit").estado.condicoes.some((c) => c.id === "agarrado") && m.estado.combate.presos.length === 1, textos(ag));
  op(m, { tipo: "proximaRodada" });
  t.ok("  agarrado não se movimenta", !op(m, { tipo: "declarar", quem: "vit", acao: "mover" }, jog("vit")).ok);
  t.ok("  soltar tira a condição", op(m, { tipo: "soltar", ator: "pc-exe" }, jog("exe")).ok && !bl(m, "vit").estado.condicoes.length);
}
{
  const cur = cria({ vocacaoId: "curandeiro" });
  R.receberItem(cur, K.itemDoCatalogo("cicatrizante"), "livre");
  const m = mesa({ cur, vit: cria({}) });
  op(m, { tipo: "dano", personagem: "vit", valor: 7, danoTipo: "fisico" });
  bl(m, "vit").recursos.pv.atual = 2;
  const u = op(m, { tipo: "usarItem", quem: "cur", item: bl(m, "cur").itens[0].id, alvo: "vit" }, jog("cur"), fila(1, 2));
  t.ok("cicatrizante com Curandeiro: 2d4 + 2, e o item acaba", u.ok && bl(m, "vit").recursos.pv.atual === 7 && (!bl(m, "cur").itens.length || bl(m, "cur").itens[0].quantidade === 0), textos(u) + bl(m, "vit").recursos.pv.atual);
  t.ok("  acabado, não usa de novo", !op(m, { tipo: "usarItem", quem: "cur", item: "x", alvo: "vit" }, jog("cur")).ok);
  op(m, { tipo: "condicao", personagem: "vit", chave: "enfraquecido", atributo: "mente", valor: true });
  t.iguais("condição do Mestre muda o teste: Mente enfraquecida", MO.montar(bl(m, "vit"), { pericia: "medicina" }).montagem.dados[0].faces, 8);
}

t.grupo("Pontos temporários até o fim da reserva (pp. 58, 60 e 107)");
{
  const ferir = (rec, atual, temp, valor, extra) => {
    const x = cria({ ocupacaoId: "g_medico" }); x.recursos[rec].atual = atual; x.recursos[rec + "Temp"] = temp;
    MO.aplicarDano(x, Object.assign({ valor, tipo: rec === "pd" ? "emocional" : "fisico", externo: true }, extra));
    return x;
  };
  const viu = (x, rec) => [x.recursos[rec].atual, x.recursos[rec + "Temp"], x.estado.pendentes.map((p) => p.tipo + " " + p.dt + " " + p.motivo)];
  for (const [letra, rec, teste, sigla, ja] of [["", "pd", "trauma", "PD", "Dano emocional com 0 PD"], ["E · ", "pv", "lesao", "PV", "Perdeu PV com 0 PV"]]) {
    const zerou = teste + " 7 Reduzido a 0 " + sigla;
    t.iguais(letra + "A · 0 + 4 temporários, 2 de dano: restam 2, sem teste (" + sigla + ")", viu(ferir(rec, 0, 4, 2), rec), [0, 2, []]);
    t.iguais(letra + "B · 0 + 4 temporários, 4 de dano: zerou, um teste só (" + sigla + ")", viu(ferir(rec, 0, 4, 4), rec), [0, 0, [zerou]]);
    t.iguais(letra + "C · 0 + 4 temporários, 5 de dano: um teste só (" + sigla + ")", viu(ferir(rec, 0, 4, 5), rec), [0, 0, [zerou]]);
    t.iguais(letra + "D · 3 + 4 temporários, 5 de dano: restam 2, sem teste (" + sigla + ")", viu(ferir(rec, 3, 4, 5), rec), [2, 0, []]);
    t.iguais("G · já com zero, 1 de dano: a regra de sempre (" + sigla + ")", viu(ferir(rec, 0, 0, 1), rec), [0, 0, [teste + " 7 " + ja]]);
    t.iguais("  zero de dano não pede teste (" + sigla + ")", viu(ferir(rec, 0, 0, 0), rec), [0, 0, []]);
  }
  t.iguais("  o não letal que leva os últimos temporários dá o d6 do teste de lesão", ferir("pv", 0, 4, 4, { naoLetal: true }).estado.pendentes.map((p) => p.naoLetal), [true]);

  const m = mesa({ vig: cria({ perfil: "vigilante", vocacaoId: "focado", escolhas: { atributo: "mente" } }) }), r = () => bl(m, "vig").recursos;
  bl(m, "vig").recursos.pd.atual = 0; bl(m, "vig").recursos.pdTemp = 4;
  const pela = op(m, { tipo: "dano", personagem: "vig", valor: 2, danoTipo: "emocional" });
  t.iguais("A · pela mesa também", [pela.ok, r().pdTemp, bl(m, "vig").estado.pendentes.length, /trauma/.test(textos(pela))], [true, 2, 0, false]);
  const foco = R.habilidadesDoTipo(bl(m, "vig"), "dadoPorPd")[0];
  const usa = op(m, { tipo: "teste", quem: "vig", pedido: { pericia: "medicina", usar: { habilidades: [foco.id] } }, confirmar: true }, jog("vig"), fila(3, 3, 3));
  t.iguais("F · os últimos 2 PD, temporários, numa habilidade: gasto, sem trauma", [usa.ok, r().pd.atual, r().pdTemp, bl(m, "vig").estado.pendentes.length], [true, 0, 0, 0]);
  bl(m, "vig").recursos.pd.atual = 2;
  const solto = op(m, { tipo: "gastar", quem: "vig", recurso: "pd", valor: 2 }, jog("vig"));
  t.iguais("  o gasto avulso também não", [solto.ok, r().pd.atual, bl(m, "vig").estado.pendentes.length], [true, 0, 0]);

  const c = mesa({ exe: cria({ ocupacaoId: "g_lutador" }) }); bl(c, "exe").recursos.pv.atual = 0; bl(c, "exe").recursos.pvTemp = 3;
  t.iguais("com PV temporário a pessoa ainda age; sem nenhum, não", [ME.foraDeCombate(bl(c, "exe")), (op(c, { tipo: "dano", personagem: "exe", valor: 3 }), ME.foraDeCombate(bl(c, "exe")))], [false, true]);
}

t.grupo("Gastar com temporários (pp. 58, 60 e 107)");
{
  const por = (x, pv, pvT, pd, pdT) => { Object.assign(x.recursos, { pvTemp: pvT, pdTemp: pdT }); x.recursos.pv.atual = pv; x.recursos.pd.atual = pd; };
  const viu = (x) => [x.recursos.pv.atual, x.recursos.pvTemp, x.recursos.pd.atual, x.recursos.pdTemp, x.estado.pendentes.length];
  const pagar = (pd, temp, custo) => { const x = cria({}); por(x, 8, 0, pd, temp); return [MO.pagarCustos(x, { pd: custo }).ok, x.recursos.pd.atual, x.recursos.pdTemp, x.estado.pendentes.length]; };
  t.iguais("exemplos: 0+4 paga 3; 2+3 paga 4; 1+2 não paga 4 e fica como estava", [pagar(0, 4, 3), pagar(2, 3, 4), pagar(1, 2, 4)], [[true, 0, 1, 0], [true, 1, 0, 0], [false, 1, 2, 0]]);

  /* Arrombar */
  const porta = (...r) => { const m = mesa({ exe: cria({ ocupacaoId: "g_lutador" }) }); const d = op(m, { tipo: "desafioMestre", acao: "criar", desafio: { tipo: "arrombar", nome: "Porta", publico: true, config: { dt: 7, pa: 20 } } }); if (!d.ok) throw new Error("desafio: " + d.motivo); por(bl(m, "exe"), ...r); return m; };
  const forca = (m, ...d) => op(m, { tipo: "desafioAgir", quem: "exe", id: m.estado.proc.desafios[0].id, acao: "tentar", confirmar: true }, jog("exe"), d.length ? fila(...d) : nada);
  const a1 = porta(0, 2, 5, 0), a2 = porta(0, 0, 5, 0), s2 = JSON.stringify([a2.estado, a2.fichas]), r1 = forca(a1, 1, 1, 1, 1), r2 = forca(a2);
  t.iguais("G · Arrombar com 0 PV e 2 temporários: paga 1, sem lesão", [r1.ok, viu(bl(a1, "exe"))], [true, [0, 1, 5, 0, 0]]);
  t.iguais("J · sem PV nenhum: recusado antes dos dados, e nada muda", [r2.ok, r2.motivo, JSON.stringify([a2.estado, a2.fichas]) === s2], [false, "Arrombar custa 1 PV.", true]);

  /* Ritual: 3 PD e 1 PV */
  const PA = globalThis.RAMAOrdem2Paranormal;
  const mago = (...r) => { const m = mesa({ exe: cria({}) }); op(m, { tipo: "paranormalConfigurar", config: { ativo: true } }); bl(m, "exe").paranormal = PA.normalizarBloco({ rituais: [{ id: "rit", nome: "Runa", classe: "experimental", complexidade: "simples", modo: "imediato", custoPd: 3, custoPv: 1, dt: 7 }] }); por(bl(m, "exe"), ...r); return m; };
  const conjura = (m, sim, ...d) => op(m, { tipo: "conjurar", quem: "exe", ritual: "rit", confirmar: sim }, jog("exe"), d.length ? fila(...d) : nada);
  const c1 = mago(0, 2, 1, 2), previa = conjura(c1, false), rc1 = conjura(c1, true, 1, 1, 1, 1), c2 = mago(5, 0, 1, 1), s3 = JSON.stringify([c2.estado, c2.fichas]), rc2 = conjura(c2, true);
  t.iguais("H · ritual de 3 PD e 1 PV com 1+2 PD e 0+2 PV: a prévia deixa, e paga os temporários antes", [previa.ok, rc1.ok, viu(bl(c1, "exe"))], [true, true, [0, 1, 0, 0, 0]]);
  t.iguais("J · ritual de 3 PD com 1+1: recusado, e nada muda", [rc2.ok, /PD insuficiente \(2\/3\)/.test(rc2.motivo), JSON.stringify([c2.estado, c2.fichas]) === s3], [false, true, true]);

  /* Elaborar o plano */
  const ref = Object.keys(K.HABILIDADES).find((k) => (K.HABILIDADES[k].motor || {}).tipo === "reservaDeGrupo"), mp = K.HABILIDADES[ref].motor;
  const plano = (...r) => { const x = cria({}); x.habilidades.push(R.habilidadeDoCatalogo(ref)); if (!x.base.pericias.some((p) => p.chave === mp.pericia && (!mp.especializacao || p.especializacao === mp.especializacao))) x.base.pericias.push({ id: "p-plano", chave: mp.pericia, especializacao: mp.especializacao || "", dado: 6 }); const m = mesa({ exe: x }); por(bl(m, "exe"), ...r); return m; };
  const elabora = (m, ...d) => op(m, { tipo: "usarHabilidade", quem: "exe", habilidade: bl(m, "exe").habilidades.find((h) => h.ref === ref).id, confirmar: true }, jog("exe"), d.length ? fila(...d) : nada);
  const e1 = plano(8, 0, 0, mp.pd + 1), re1 = elabora(e1, 1, 1, 1, 1), e2 = plano(8, 0, mp.pd - 1, 0), s4 = JSON.stringify([e2.estado, e2.fichas]), re2 = elabora(e2);
  t.iguais("I · Elaborar o plano só com temporários: paga " + mp.pd + ", sem trauma", [re1.ok, viu(bl(e1, "exe"))], [true, [8, 0, 0, 1, 0]]);
  t.iguais("J · sem saldo: recusado antes dos dados, e nada muda", [re2.ok, re2.motivo, JSON.stringify([e2.estado, e2.fichas]) === s4], [false, "PD insuficiente.", true]);
  const e3 = plano(8, 0, mp.pd, 0); elabora(e3, 1, 1, 1, 1);
  t.iguais("K · gastar até o último PD não pede trauma", viu(bl(e3, "exe")), [8, 0, 0, 0, 0]);
  op(e3, { tipo: "dano", personagem: "exe", valor: 1, danoTipo: "emocional", externo: true });
  t.iguais("L · e um dano emocional depois disso pede", bl(e3, "exe").estado.pendentes.length, 1);
}

t.grupo("Curandeiro ao motivar (pp. 94 e 109)");
{
  /* Quem motiva (`motiva`) e quem recebe (`amigo`), com a relação pedida. */
  const dupla = (o) => {
    const q = cria({ vocacaoId: o.vocacao || "curandeiro", escolhas: o.escolhas }), a = cria({ vocacaoId: o.dele || "robusto" });
    if (o.nivel) q.nivel = o.nivel;
    q.relacoes = [R.normalizarRelacao({ id: "rel", nome: "Amigo", grau: o.grau || 2, alvoPersonagemId: o.solta ? "" : "amigo" })];
    a.recursos.pd.max = Math.max(o.max || 30, a.recursos.pd.max); a.recursos.pd.atual = o.pd === undefined ? 1 : o.pd;
    return mesa({ motiva: q, amigo: a });
  };
  const motivar = (m, ...d) => op(m, { tipo: "invocarRelacao", quem: "motiva", relacao: "rel", beneficio: "motivar" }, jog("motiva"), fila(...d));
  const pd = (m) => bl(m, "amigo").recursos.pd.atual;
  const caso = (o, d) => { const m = dupla(o), r = motivar(m, ...d); return { m, r, veio: pd(m) - (o.pd === undefined ? 1 : o.pd), rol: r.rolagens[0], txt: textos(r) }; };

  const h = caso({}, [1, 2]);
  t.iguais("H · iniciante, Vínculo, 1 e 2: recupera 5", [h.r.ok, h.veio, h.rol.total, h.rol.dados.map((x) => x.valor)], [true, 5, 5, [1, 2]]);
  t.ok("  a mensagem e o registro mostram dados, bônus e recuperação", /2d4 \[1, 2\] \+ 2 \(Curandeiro do Gamma\) → recupera 5 PD/.test(h.txt) && h.m.estado.registro.slice(-1)[0].texto === h.r.eventos.slice(-1)[0].texto, h.txt);
  const i = caso({ nivel: 6, grau: 3 }, [3, 5]);
  t.iguais("I · elite, Devoção, 3 e 5: recupera 12", [i.veio, i.rol.total], [12, 12]);
  t.iguais("  veterano +3 e lenda +5", [caso({ nivel: 3 }, [1, 2]).veio, caso({ nivel: 9 }, [1, 2]).veio], [6, 8]);
  const j = caso({ vocacao: "robusto" }, [1, 2]);
  t.iguais("J · sem Curandeiro: 3, e nada sobre bônus", [j.veio, j.rol.total, /\+/.test(j.txt)], [3, 3, false]);
  t.iguais("K · só quem recebe é Curandeiro: 3", caso({ vocacao: "robusto", dele: "curandeiro" }, [1, 2]).veio, 3);
  const cheio = (() => { const m = dupla({}); bl(m, "amigo").recursos.pd.atual = R.pdMax(bl(m, "amigo")) - 2; const antes = pd(m), r = motivar(m, 3, 4); return { veio: pd(m) - antes, txt: textos(r), total: r.rolagens[0].total }; })();
  t.ok("L · perto do máximo: recupera só os 2 que cabem, e a mensagem diz 2", cheio.veio === 2 && cheio.total === 9 && /recupera 2 PD/.test(cheio.txt), JSON.stringify(cheio));
  const solta = caso({ solta: true }, [1, 2]);
  t.ok("M · sem ficha ligada: o valor para aplicar à mão já inclui o bônus", solta.veio === 0 && solta.rol.total === 5 && /\[1, 2\] \+ 2 \(Curandeiro do Gamma\) = 5 PD para Amigo/.test(solta.txt), solta.txt);
  const outra = motivar(h.m);
  t.ok("a relação continua valendo uma vez por missão", !outra.ok && pd(h.m) === 6);
  t.iguais("os PD temporários de quem recebe ficam como estavam", (() => { const m = dupla({}); bl(m, "amigo").recursos.pdTemp = 3; motivar(m, 1, 2); return [pd(m), bl(m, "amigo").recursos.pdTemp]; })(), [6, 3]);

  /* A Técnica Medicinal (Alpha) diz "+1 PV por dado": é só de PV. */
  const antiga = (() => { const m = dupla({ vocacao: "robusto" }), b = bl(m, "motiva"); ["tecnica_medicinal", "curandeiro"].forEach((x) => b.habilidades.push(R.habilidadeDoCatalogo(x))); return [motivar(m, 1, 2).ok, pd(m)]; })();
  t.iguais("a habilidade antiga, que cura PV por dado, não entra em PD", antiga, [true, 4]);

  /* A conta de cada cura, com a origem de cada bônus (o mesmo que o histórico mostra). */
  const curar = (o, item, dados, alvo) => {
    const m = dupla(o), q = bl(m, "motiva"), a = bl(m, alvo || "amigo"), rec = item === "estimulante" ? "pd" : "pv"; (o.refs || []).forEach((x) => q.habilidades.push(R.habilidadeDoCatalogo(x)));
    R.receberItem(q, K.itemDoCatalogo(item), "livre"); a.recursos[rec].max = Math.max(30, a.recursos[rec].max); a.recursos[rec].atual = o.de === undefined ? 1 : o.de === "falta2" ? (rec === "pd" ? R.pdMax(a) : R.pvMax(a)) - 2 : o.de;
    const antes = a.recursos[rec].atual, r = op(m, { tipo: "usarItem", quem: "motiva", item: q.itens.find((z) => z.catalogo === item).id, alvo: alvo || "amigo" }, jog("motiva"), fila(...dados)), rol = r.rolagens[0];
    return { veio: bl(m, alvo || "amigo").recursos[rec].atual - antes, total: rol.total, partes: rol.cura.partes.map((p) => [p.fonte, p.valor]), cura: rol.cura, txt: textos(r), parcelas: ME.parcelasDaCura(rol), quantas: r.rolagens.length };
  };
  const semVoc = { vocacao: "robusto" }, tec = { vocacao: "robusto", refs: ["tecnica_medicinal"] }, ve = (x) => [x.veio, x.total, x.partes];
  t.iguais("38 · estimulante com o bônus por dado (Técnica Medicinal, Alpha): só os dados, nada em PD", ve(curar(tec, "estimulante", [1, 2])), [3, 3, []]);
  t.iguais("38 · cicatrizante com o bônus por dado: +1 por dado em PV", ve(curar(tec, "cicatrizante", [1, 2])), [5, 5, [["Técnica Medicinal do Alpha", 2]]]);
  t.iguais("  em si, também", [ve(curar(tec, "cicatrizante", [1, 2], "motiva")), ve(curar(tec, "estimulante", [1, 2], "motiva"))], [[5, 5, [["Técnica Medicinal do Alpha", 2]]], [3, 3, []]]);
  t.iguais("38 · Curandeiro do Gamma: +2/+3/+4/+5 por patamar, uma vez, em PV e em PD", [1, 3, 6, 9].map((nivel) => ["cicatrizante", "estimulante"].map((x) => curar({ nivel }, x, [1, 2]).total - 3)), [[2, 2], [3, 3], [4, 4], [5, 5]]);
  t.iguais("  sem nenhum dos dois: só os dados", ["cicatrizante", "estimulante"].map((x) => ve(curar(semVoc, x, [1, 2]))), [[3, 3, []], [3, 3, []]]);
  t.iguais("  o Curandeiro do Beta cura por teste (RA) e não soma nada nos itens", ["cicatrizante", "estimulante"].map((x) => ve(curar({ vocacao: "robusto", refs: ["curandeiro"] }, x, [1, 2]))), [[3, 3, []], [3, 3, []]]);
  t.iguais("  o que vale é a habilidade, não o nome dela: renomeada, conta igual", (() => { const m = dupla(tec), h = R.habilidadeDoCatalogo("tecnica_medicinal"); h.nome = "Curandeiro (vocação)"; bl(m, "motiva").habilidades = [h]; R.receberItem(bl(m, "motiva"), K.itemDoCatalogo("estimulante"), "livre"); const r = op(m, { tipo: "usarItem", quem: "motiva", item: bl(m, "motiva").itens.slice(-1)[0].id, alvo: "amigo" }, jog("motiva"), fila(1, 2)); return r.rolagens[0].total; })(), 3);
  const perto = curar({ nivel: 3, de: "falta2" }, "cicatrizante", [1, 3]);
  t.iguais("39 · 4 nos dados e +3, faltando 2 para o máximo: total 7, recuperou 2", [perto.total, perto.veio, perto.cura.recuperou, perto.quantas], [7, 2, 2, 1]);
  t.ok("  a mensagem diz os dois números", /2d4 \[1, 3\] \+ 3 \(Curandeiro do Gamma\) → recupera 2 PV \(de 7: chegou ao máximo\)/.test(perto.txt), perto.txt);
  t.iguais("  e o histórico: dados, bônus com a origem, e o que Amigo recuperou", perto.parcelas.map((p) => [p.rotulo, p.valor, p.detalhe || ""]), [["2d4", 4, "1 + 3"], ["Curandeiro do Gamma", 3, ""], ["Amigo recuperou (PV), chegou ao máximo", 2, ""]]);
  t.iguais("  o do Alpha diz que é por dado", curar(tec, "cicatrizante", [1, 2]).parcelas[1], { rotulo: "Técnica Medicinal do Alpha, +1 por dado", valor: 2 });
  t.iguais("39 · sem ficha ligada, o histórico diz que se aplica à mão", ME.parcelasDaCura(solta.rol).slice(-1)[0], { rotulo: "Amigo recebe à mão, até o máximo (PD)", valor: 5, semSinal: true });

  const itens = dupla({}); ["cicatrizante", "estimulante"].forEach((x) => R.receberItem(bl(itens, "motiva"), K.itemDoCatalogo(x), "livre"));
  bl(itens, "amigo").recursos.pv.atual = 1;
  const usar = (x) => op(itens, { tipo: "usarItem", quem: "motiva", item: bl(itens, "motiva").itens.find((z) => z.catalogo === x).id, alvo: "amigo" }, jog("motiva"), fila(1, 2));
  const u1 = usar("cicatrizante"), u2 = usar("estimulante");
  t.iguais("O · cicatrizante (PV) e estimulante (PD) seguem com +2, uma vez", [u1.ok, bl(itens, "amigo").recursos.pv.atual, u2.ok, pd(itens)], [true, 6, true, 6]);
  const adm = op(itens, { tipo: "curar", personagem: "motiva", recurso: "pd", valor: 0 }), a0 = pd(itens); op(itens, { tipo: "curar", personagem: "amigo", recurso: "pd", valor: 3 });
  t.iguais("a cura dada pelo Mestre não leva bônus", [adm.ok, pd(itens) - a0], [true, 3]);
}

t.grupo("Testes estendidos (p. 50)");
{
  const m = mesa({ a: cria({}), b: cria({ ocupacaoId: "g_medico" }), fora: cria({}) });
  const c = op(m, { tipo: "estendido", acao: "criar", nome: "Decifrar", aberto: true, meta: 20, dt: 10, quem: ["a", "b"] });
  const id = c.resultado.estendido;
  op(m, { tipo: "testeEstendido", quem: "a", id, pedido: { pericia: "medicina" }, confirmar: true }, jog("a"), fila(8, 4));
  const rep = op(m, { tipo: "testeEstendido", quem: "b", id, pedido: { pericia: "medicina" }, confirmar: true }, jog("b"), nada);
  t.ok("aberto: cada perícia uma vez", !rep.ok && m.estado.estendidos[0].pontos === 8, textos(rep));
  t.ok("  quem não participa não testa", !op(m, { tipo: "testeEstendido", quem: "fora", id, pedido: { pericia: "luta" } }, jog("fora")).ok);
  op(m, { tipo: "testeEstendido", quem: "b", id, pedido: { pericia: "intuicao" }, confirmar: true }, jog("b"), fila(4, 2));
  const fim = op(m, { tipo: "testeEstendido", quem: "b", id, pedido: { pericia: "tecnologia" }, confirmar: true }, jog("b"), fila(6, 6));
  t.iguais("  crítico soma as duas maiores e fecha a meta", [m.estado.estendidos[0].pontos, m.estado.estendidos[0].falhas, m.estado.estendidos[0].estado], [20, 1, "vencido"]);
  t.ok("  terminado, não aceita mais teste", fim.ok && !op(m, { tipo: "testeEstendido", quem: "a", id, pedido: { pericia: "luta" } }, jog("a")).ok);
}

t.grupo("Furtividade (pp. 70–72)");
{
  const m = mesa({ a: cria({ ocupacaoId: "g_criminoso" }), b: cria({}) });
  const i = op(m, { tipo: "esconderijo", acao: "iniciar", algoz: { nome: "o vigia", percepcao: 8, mente: 6, intuicao: 6 }, rodadas: 3 }, MESTRE, nada);
  t.iguais("S · o Mestre inicia sem aventura, com a meta de rodadas", [i.ok, m.estado.proc.esconderijo.meta, m.estado.cena.tipo], [true, 3, "furtividade"]);
  ["a", "b"].forEach((q) => op(m, { tipo: "esconder", acao: "inicial", quem: q, pedido: {}, confirmar: true }, jog(q), q === "a" ? fila(7, 3) : fila(4, 2)));
  const est = () => m.estado.proc.esconderijo.por;
  t.iguais("  os dados do teste ficam como dados de esconderijo", [est().a.dados.length, est().b.dados.length], [2, 2], JSON.stringify(est()));
  const v = ME.vista(ME.normalizar(copia(m.estado)), jog("a"), m.fichas);
  t.ok("  a tela do jogador sabe quem procura, não os dados dele", v.proc.esconderijo.algoz === "o vigia" && !/"percepcao":8/.test(JSON.stringify(v.proc.esconderijo)));
  const c = op(m, { tipo: "esconderijo", acao: "criaturas" }, MESTRE, (() => { let k = 0; return (f) => (k++ === 0 ? Math.min(f, 5) : 4); })());
  t.ok("  a fase do algoz rola a Percepção dele", c.ok && /vigia/i.test(textos(c)), textos(c));
}

t.grupo("Perseguição (pp. 80–81)");
{
  const m = mesa({ a: cria({ ocupacaoId: "g_atleta" }), b: cria({}) });
  const i = op(m, { tipo: "perseguicao", acao: "iniciar", nova: { nome: "Telhados", rodadas: 3, metaPorRodada: 5, dt: 7, papel: "presas", adversario: { nome: "a coisa", fisico: 8, pericia: 6 }, falha: { dano: "2", tipo: "fisico" } } });
  t.ok("S · montada pelo Mestre", i.ok && m.estado.proc.perseguicao.config.regra === "gamma", textos(i));
  const av = op(m, { tipo: "perseguir", acao: "cortar", quem: "a", confirmar: true }, jog("a"), fila(7, 4));
  t.iguais("  cortar caminho: as duas maiores somam", [av.ok, m.estado.proc.perseguicao.por.a.pa], [true, 11], textos(av));
  t.ok("  uma ação por rodada", !op(m, { tipo: "perseguir", acao: "avancar", quem: "a" }, jog("a")).ok);
  const at = op(m, { tipo: "perseguir", acao: "atrapalhar", quem: "b", pericia: "disciplina", confirmar: true }, jog("b"), fila(5, 5, 2, 2));
  t.ok("  atrapalhar reduz as metas pela rolagem baixa", at.ok && m.estado.proc.perseguicao.reducao === 5, textos(at));
  const pvb = bl(m, "b").recursos.pv.atual;
  const f = op(m, { tipo: "encerrarRodada" }, MESTRE, nada);
  t.ok("  quem fica abaixo da meta sofre a consequência; com a meta reduzida a 0, ninguém", f.ok && bl(m, "b").recursos.pv.atual === pvb, textos(f));
}

t.grupo("Desafios de acesso (pp. 77–80)");
{
  const m = mesa({ a: cria({}), b: cria({ ocupacaoId: "g_medico" }) });
  const novo = (d) => { const r = op(m, { tipo: "desafioMestre", acao: "criar", desafio: Object.assign({ publico: true }, d) }); return m.estado.proc.desafios.slice(-1)[0].id; };
  const h = novo({ tipo: "hackDados", nome: "Servidor", config: { seguranca: "baixa" } });
  const passo = (o, ...v) => op(m, Object.assign({ tipo: "desafioAgir", id: h, quem: "b" }, o), jog("b"), fila(...v));
  const r1 = passo({ acao: "rolar" }, 2), sobe = passo({ acao: "rolar", faces: 12 }, 3), r2 = passo({ acao: "rolar", faces: 6 }, 4), desce = passo({ acao: "rolar", faces: 4 }, 3);
  t.ok("hack técnico: começa em d4, sobe até a Mente e nunca desce", r1.ok && !sobe.ok && r2.ok && !desce.ok, [r1, sobe, r2, desce].map(textos).join(" / "));
  const r3 = passo({ acao: "rolar", faces: 10 }, 3), r3b = passo({ acao: "rerrolar" }, 8), r4 = passo({ acao: "rolar", faces: 10 }, 9);
  t.iguais("  caiu, usou a nova rolagem da Tecnologia e venceu com 4 dados", [r3.ok, r3b.ok, r4.ok, m.estado.proc.desafios.find((d) => d.id === h).estado], [true, true, true, "vencido"]);
  const e = novo({ tipo: "acumular", nome: "Muro", config: { meta: 10, pericia: "atletismo", modos: [{ id: "rapida", nome: "Rápida", dt: 10, soma: "ra" }] } });
  const s1 = op(m, { tipo: "desafioAgir", id: e, quem: "a", acao: "acao", modo: "rapida", confirmar: true }, jog("a"), fila(6, 4));
  const s2 = op(m, { tipo: "desafioAgir", id: e, quem: "a", acao: "acao", modo: "rapida", confirmar: true }, jog("a"), fila(5, 3));
  t.ok("escalar: falhar por menos de 3 não derruba", s1.ok && s2.ok && /não cai/.test(textos(s2)), textos(s1) + " / " + textos(s2));
}

t.grupo("Investigação e o que só o Mestre sabe (pp. 73–76)");
{
  const m = mesa({ a: cria({ perfil: "analista", vocacaoId: "observador" }), b: cria({}) });
  const p = op(m, { tipo: "ponto", ponto: { nome: "Escrivaninha", revelado: true, notaMestre: "SEGREDO-NOTA", pericias: ["pesquisar", "intuicao"], informacoes: [{ pericia: "pesquisar", dt: 4, texto: "Gaveta aberta." }, { pericia: "pesquisar", dt: 9, texto: "SEGREDO-FUNDO" }] } });
  t.ok("o Mestre cria o próprio ponto", p.ok, textos(p));
  const v = JSON.stringify(ME.vista(ME.normalizar(copia(m.estado)), jog("a"), m.fichas));
  t.ok("T · nota e informação não vão para a tela do jogador", !/SEGREDO/.test(v));
  const s = op(m, { tipo: "tabela", acao: "sobrecarga", ambiente: "perturbador" });
  t.ok("sobrecarga mental pronta por ambiente", s.ok && m.estado.proc.tabelas[0].linhas.length === 4, textos(s));
  const rel = op(m, { tipo: "relatorio", quem: "a", campo: K.RELATORIO[0].id, texto: "Marcas no chão", v: 0 }, jog("a"));
  const conf = op(m, { tipo: "relatorio", quem: "b", campo: K.RELATORIO[0].id, texto: "Outra coisa", v: 0 }, jog("b"));
  t.ok("relatório de campo: o segundo a salvar por cima recebe o conflito", rel.ok && !conf.ok && m.estado.proc.relatorio[K.RELATORIO[0].id].texto === "Marcas no chão", textos(conf));
}

t.grupo("Criatura do Gamma e retratos das fichas prontas");
{
  const A = globalThis.RAMAOrdem2Ameacas, k = A.porId("krampus"), n = A.paraNpc(k.ordem2, "Krampus");
  t.iguais("Krampus: dados, PV da primeira fase e RD", [n.pv, n.rd, n.atributos, n.ataques.map((a) => a.dano), n.pericias.pontaria], [60, 20, { fisico: 8, mente: 10, emocao: 8 }, [3, 6, 4], 10]);
  t.ok("  a presença aterradora roda na mesa", n.especiais.some((e) => e.id === "presenca" && e.motor.tipo === "area" && e.motor.dt === 13), JSON.stringify(n.especiais).slice(0, 300));
  t.ok("  sem conteúdo da missão no catálogo", !/pecado|sentenciar|caderno|pinheiro|máscara|bolsa/i.test(JSON.stringify(k)));
  const semArte = K.PRESETS.filter((p) => !K.presetHistorico(p)).filter((p) => { try { return Deno.statSync(new URL("../assets/ordem2/" + p.imagem + ".webp", import.meta.url)).size < 1000; } catch { return true; } });
  t.iguais("as cinco fichas prontas têm retrato", semArte.map((p) => p.id), []);
}

t.grupo("Fichas antigas (critérios U e V)");
{
  const dif = [];
  K.PRESETS.forEach((p) => { const a = R.dePreset(p.id), b = R.normalizar(copia(a)); if (JSON.stringify(a) !== JSON.stringify(b)) dif.push(p.id); });
  t.iguais("V · normalizar de novo não muda nada, nas 19 fichas prontas", dif, []);
  const velha = { versao: 1, perfil: "vigilante", ocupacao: { nome: "Curandeiro", personalizada: true }, nivel: 4, patamar: "", base: { atributos: { fisico: 8, mente: 6, emocao: 8 }, pericias: [{ chave: "pesquisar", dado: 8 }, { chave: "persuasao", dado: 6 }] }, recursos: { pv: { atual: 5, max: 19 }, pd: { atual: 3, max: 14 } }, habilidades: [{ nome: "Coisa minha", texto: "Só minha." }], itens: [{ nome: "Faca", texto: "velha" }] };
  const n = R.normalizar(copia(velha)), n2 = R.normalizar(copia(n));
  t.iguais("U · PV, PD, dados, habilidade e item próprios ficam", [n.recursos.pv, n.recursos.pd, n.base.atributos, dado(n, "inspecionar"), dado(n, "carisma"), n.habilidades[0].nome, n.itens[0].nome], [{ max: 19, atual: 5 }, { max: 14, atual: 3 }, { fisico: 8, mente: 6, emocao: 8 }, 8, 6, "Coisa minha", "Faca"]);
  t.iguais("  ocupação com nome de vocação não vira vocação", [n.vocacao.id, n.natureza, n.progressao], ["", "", ""]);
  t.ok("  segunda normalização igual", JSON.stringify(n) === JSON.stringify(n2));
  const rev = R.revisar(R.normalizar(copia(n)), { vocacaoId: "robusto", natureza: "fisica", seguirGamma: true });
  t.iguais("  a revisão assistida só acrescenta o que foi escolhido", [rev.vocacao.id, rev.natureza, rev.recursos.pv.atual, rev.recursos.pv.max, rev.base.atributos.fisico], ["robusto", "fisica", 5, 19, 8]);
}

console.log(`\n${FORTE}${passaram} ok${FIM}, ${falharam ? VERMELHO : VERDE}${falharam} falha(s)${FIM}.`);
if (falharam) { console.log("Falharam:\n  " + falhas.join("\n  ")); Deno.exit(1); }
