/* =====================================================================
   R.A.M.A. — testes do curso de Ordem Paranormal (sem navegador)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-tutorial-ordem.js

   Os capítulos são os mesmos na Ajuda, na ficha e no servidor; toda ficha
   de exercício é válida e nunca chega com a tarefa feita; o que é guardado
   cabe na conta e volta igual; a criação e os planos não saem do
   exercício. O avanço em si (rede, abas, recomeço) é o compartilhado, em
   testes/executar-tutorial-universal.js.
   ===================================================================== */

import { carregarMotores } from "./gerar-demos-ajuda.js";

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0; const falhas = [];
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(nome, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${nome}`); } else { falharam++; falhas.push(nome); console.log(`  ${VERMELHO}FALHOU${FIM} ${nome}${d !== undefined ? `  ${CINZA}${typeof d === "string" ? d : JSON.stringify(d)}${FIM}` : ""}`); } },
  igual(nome, a, b) { t.ok(nome, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) + " ≠ " + JSON.stringify(b)); },
};
const RAIZ = new URL("../", import.meta.url);
const ler = (c) => Deno.readTextFile(new URL(c, RAIZ));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---- o mínimo de navegador ---- */

globalThis.Node = class {};
const no = () => Object.assign(new Node(), {
  dataset: {}, style: {}, filhos: [], className: "", textContent: "", classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
  appendChild(f) { this.filhos.push(f); return f; }, setAttribute() {}, addEventListener() {},
  querySelector: () => null, querySelectorAll: () => [],
});
globalThis.document = {
  createElement: no, createTextNode: no, querySelector: () => null, querySelectorAll: () => [],
  addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, hidden: false,
};

await carregarMotores();
for (const c of ["js/ordem/pericias-usos.js", "js/ordem/itens-dados.js", "js/ordem/rituais-dados.js", "js/ordem/idade.js", "js/ordem/habilidades-classe.js",
  "js/ordem/revisao.js", "js/registros.js", "js/suplementos.js", "js/ajuda/artigos.js", "js/ajuda/curso.js"]) (0, eval)(await ler(c));
const F = globalThis.RAMAFicha, R = globalThis.RAMAOrdemRegras, E = globalThis.RAMAOrdemProgressao;
console.log(`${FORTE}R.A.M.A. — curso de Ordem Paranormal${FIM}`);

const fonte = await ler("js/ajuda/tutorial-ordem.js");
const codigo = await ler("backend/Codigo.gs");
let fichaAtual = null, modoAtual = "normal", abaAtual = "geral";
globalThis.RAMAFichaDemo = { ctx: () => ({ ficha: fichaAtual, alterou() {} }), modo: () => modoAtual, aba: () => abaAtual };

/* Cada carga começa sem as anotações da tentativa anterior. */
async function capitulo(id) {
  (0, eval)(fonte);
  const l = globalThis.RAMATutorialOrdem.capitulos();
  const c = id ? l.find((x) => x.id === id) : l[0];
  if (c.id !== "criacao") await c.carregar();   /* a criação também carrega a tela do assistente */
  else await l[0].carregar();
  return id ? c : l;
}
function montar(c, cenario) {
  fichaAtual = F.normalizarFicha(Object.assign((cenario ? c.cenarios[cenario] : c).preparar(), { tipoFicha: "ordem", campanhaId: null }));
  modoAtual = "normal"; abaAtual = "geral";
  return fichaAtual;
}
const contexto = (f) => ({ rituais: f.rituais.itens, inventario: f.inventario });
const pendencias = (f) => E.estado(f.ordem, contexto(f)).pendencias.map((p) => p.id);

function ensaio(p) {
  const r = { feito: 0, corrigir: [], orientar: [] }, ouvintes = [];
  const api = {
    feito: () => r.feito++, corrigir: (x) => r.corrigir.push(x), orientar: (x) => r.orientar.push(x), semNota() {},
    destacar() {}, redesenhar() {}, jaFeito: () => r.feito > 0, ouvir: (tipo, fn) => ouvintes.push([tipo, fn]), aoSair() {},
  };
  if (p.aoEntrar) p.aoEntrar(api);
  if (p.esperar) p.esperar(api);
  r.emitir = async (tipo, d) => { ouvintes.filter((o) => !o[0] || o[0] === tipo).forEach((o) => o[1](Object.assign({ tipo }, d))); await esperar(1); };
  return r;
}

/* =====================================================================
   O ROTEIRO
   ===================================================================== */

t.grupo("Roteiro");
const caps = await capitulo();
const ids = caps.map((c) => c.id);
const lista = globalThis.RAMAAjuda.CAPITULOS.ordem;
const doServidor = (nome) => JSON.parse(codigo.match(new RegExp(nome + " = \\{[\\s\\S]*?ordem: (\\[[^\\]]*\\])"))[1].replace(/'/g, '"'));
t.igual("os capítulos da Ajuda são os da ficha", lista.map((c) => c.id), ids);
t.igual("  e os que o servidor aceita", doServidor("TUTORIAIS_COM_PROGRESSO"), ids);
t.igual("um essencial; os outros são opcionais", lista.filter((c) => !c.avancado).map((c) => c.id), ["sessao"]);
t.igual("a Ajuda diz quantas práticas cada um tem", lista.map((c) => c.id + ":" + c.praticas), caps.map((c) => c.id + ":" + c.passos.filter((p) => p.tarefa).length));
t.ok("  e o que fazer antes é um capítulo que existe", lista.every((c) => !c.antes || (ids.indexOf(c.antes) >= 0 && ids.indexOf(c.antes) < ids.indexOf(c.id))));
t.ok("a Universal também", globalThis.RAMAAjuda.CAPITULOS.universal.every((c) => c.praticas > 0));
for (const c of caps) {
  const praticas = c.passos.filter((p) => p.tarefa);
  t.ok(c.id + ": ids únicos, fim marcado, dica e destaque em toda prática",
    new Set(c.passos.map((p) => p.id)).size === c.passos.length && c.passos.at(-1).final && c.passos.at(-1).id === "fim" &&
    c.passos.every((p) => /^[a-z0-9-]{1,40}$/.test(p.id)) && praticas.length >= 3 && praticas.every((p) => p.dica && p.alvo && p.conferir));
  t.ok("  cenários existem e têm nome que o servidor guarda",
    c.passos.every((p) => !p.cenario || (c.cenarios && c.cenarios[p.cenario] && /^[a-z]{1,30}$/.test(p.cenario))));
}

/* =====================================================================
   AS FICHAS
   ===================================================================== */

t.grupo("Fichas de exercício");
const limite = Number(codigo.match(/MAX_PROGRESSO\w* = (\d+)/)?.[1] || 45000);
for (const id of ids) {
  const c = await capitulo(id);
  const nomes = [""].concat(Object.keys(c.cenarios || {}));
  let total = 0;
  const ruins = [];
  for (const n of nomes) {
    const f = montar(c, n);
    const calc = R.calcular(f.ordem, f.inventario);
    if (!(calc.pv.total > 0) || f.ordem.nex > 99 || (f.ordem.nivel || 0) > 20) ruins.push(n + ": números");
    const guardado = globalThis.RAMATutorialOrdem.recorte(f);
    const volta = F.normalizarFicha(Object.assign(JSON.parse(JSON.stringify(guardado)), { tipoFicha: "ordem", campanhaId: null }));
    const retrato = (x) => JSON.stringify([x.ordem, x.inventario.itens.map((i) => [i.id, i.nome]), x.rituais.itens.map((i) => [i.id, i.nome]), x.aliados.map((a) => a.id), x.suplementos]);
    if (retrato(volta) !== retrato(f)) ruins.push(n + ": muda ao reabrir");
    if (Object.keys(guardado).some((k) => k !== "tipoFicha" && !doServidor("PARTES_DO_EXERCICIO").includes(k))) ruins.push(n + ": parte que o servidor não guarda");
    total += JSON.stringify(guardado).length;
  }
  t.ok(id + ": " + nomes.length + (nomes.length > 1 ? " fichas válidas" : " ficha válida") + " e iguais ao reabrir", !ruins.length, ruins);
  t.ok("  todas juntas cabem na conta, com folga (" + Math.round(total / 1000) + " de " + Math.round(limite / 1000) + " mil)", total < limite * 0.8, total);
}

t.grupo("A preparação não faz a tarefa");
for (const id of ids.filter((x) => x !== "criacao")) {
  const prontas = [];
  for (const { id: passo } of (await capitulo(id)).passos.filter((p) => p.tarefa)) {
    const c = await capitulo(id), p = c.passos.find((x) => x.id === passo);
    montar(c, p.cenario);
    /* O que a etapa usa e as anteriores montariam, refeito como no botão. */
    if (p.disponivel() === false) { globalThis.RAMATutorialOrdem.repor(c, p, p.cenario ? c.cenarios[p.cenario] : c); await esperar(1); }
    if (p.disponivel() === false) { prontas.push(passo + " (sem o que precisa)"); continue; }
    const r = ensaio(p);
    if (r.feito || r.corrigir.length) prontas.push(passo);
  }
  t.ok(id + ": toda etapa começa pendente e possível", !prontas.length, prontas);
}

/* =====================================================================
   O QUE CADA PRÁTICA RECONHECE
   ===================================================================== */

t.grupo("O que cada prática reconhece");
{
  const passo = async (cap, id) => { const c = await capitulo(cap), p = c.passos.find((x) => x.id === id); montar(c, p.cenario); return p; };
  const achar = async (cap, er) => (await capitulo(cap)).passos.find((p) => p.tarefa && er.test(typeof p.tarefa === "function" ? p.tarefa() : p.tarefa)).id;

  let r = ensaio(await passo("sessao", await achar("sessao", /role uma perícia|role .* Luta|role .*perícia/i)));
  await r.emitir("aba", { aba: "pericias" });
  t.ok("perícia: abrir a aba e os usos não conclui", !r.feito);
  await r.emitir("rolagem", { aba: "pericias", nome: "Luta", resultado: { tipo: "pericia", rolagens: [1, 2, 3], natural: 3, total: 8, selecao: "maior", parcelas: [{ rotulo: "dado", valor: 3 }, { rotulo: "Treinado", valor: 5 }] } });
  t.ok("  rolar baixo conclui, sem correção", r.feito === 1 && !r.corrigir.length);

  r = ensaio(await passo("rituais", "aprender"));
  t.ok("rituais: a vaga de NEX 10% está aberta e só ela", JSON.stringify(pendencias(fichaAtual)) === JSON.stringify(["d2.ritualClasse"]), pendencias(fichaAtual));
  const extra = F.criarRitual({ nome: "Cicatrização" });
  fichaAtual.rituais.itens.push(extra);
  await r.emitir("alterou");
  t.ok("  registrar o ritual na ficha não é aprender", !r.feito && pendencias(fichaAtual).length === 1);

  r = ensaio(await passo("regras", "suplemento"));
  t.igual("suplemento: a ficha começa só com o livro básico", fichaAtual.suplementos, []);
  fichaAtual.suplementos = ["ordem.sah"]; await r.emitir("alterou");
  t.ok("  ligar conclui e não liga nenhuma regra opcional", r.feito === 1 && !Object.values(fichaAtual.ordem.opcionais || {}).some((v) => v === true), fichaAtual.ordem.opcionais);

  r = ensaio(await passo("regras", "idade"));
  const pv = R.calcular(fichaAtual.ordem, fichaAtual.inventario).pv.total;
  fichaAtual.ordem.idade = Object.assign(fichaAtual.ordem.idade || {}, { anos: 70 }); await r.emitir("alterou");
  t.ok("idade informativa: conclui e não muda número nenhum", r.feito === 1 && R.calcular(fichaAtual.ordem, fichaAtual.inventario).pv.total === pv);

  r = ensaio(await passo("grade", "mover"));
  const corda = fichaAtual.inventario.itens.find((i) => i.id === "ex-corda");
  corda.ordem.grade = { unidades: [{ local: "grade", recipiente: "principal", x: 3, y: 0, forma: [[0, 0]] }] };
  await r.emitir("alterou");
  t.ok("grade: a ficha acomodar os itens sozinha não conclui", !r.feito);
  corda.ordem.grade.unidades[0].y = 1; await r.emitir("alterou");
  t.ok("  mudar a Corda de lugar conclui", r.feito === 1);
}

/* =====================================================================
   O ISOLAMENTO
   ===================================================================== */

t.grupo("Nada sai do exercício");
{
  const proibidas = ["criarPersonagem", "salvarPersonagem", "salvarPlanosEvolucao(", "criarHomebrew", "publicarRolagem"];
  t.ok("o roteiro não chama nenhuma gravação da conta", proibidas.every((x) => !fonte.includes("RAMAApi." + x) && !fonte.includes("Api()." + x)));
  const criar = await ler("js/ordem/telas/ordem-criar.js");
  const ex = criar.indexOf("aoCriar("), cria = criar.indexOf("criarPersonagem(");
  t.ok("a criação em exercício entrega a ficha antes de chegar à gravação", ex > 0 && cria > 0 && /if \(EX\)[\s\S]{0,400}aoCriar\(/.test(criar));
  const api = await ler("js/api.js");
  t.ok("a demonstração continua recusando as outras gravações", /concluir_tutorial/.test(api) && /salvar_progresso_tutorial/.test(api) && !/salvar_planos_evolucao["'][^;]*demonstr/i.test(api));
  const artigo = globalThis.RAMAAjuda.artigo("tutorial-ordem");
  t.ok("o guia tutorial-ordem continua, agora com os capítulos", artigo && artigo.capitulos === "ordem" && artigo.acoes[0].href === "ficha/?demo=ordem");
}

console.log(`\n${passaram} passaram, ${falharam} falharam`);
if (falharam) { falhas.forEach((f) => console.log("  · " + f)); Deno.exit(1); }
