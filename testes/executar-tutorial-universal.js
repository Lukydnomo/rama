/* =====================================================================
   R.A.M.A. — testes do curso da ficha Universal (sem navegador)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-tutorial-universal.js

   Duas partes. O ROTEIRO: os capítulos são os mesmos na Ajuda, na ficha e
   no servidor; a ficha preparada nunca chega com a tarefa feita, nem
   quando "Trazer de volta" remonta o que foi apagado. O AVANÇO
   (js/ajuda/progresso.js): cópia no aparelho, queda da rede, resposta
   perdida, duas abas, recomeço e contas diferentes, contra um servidor de
   mentira com a mesma regra de revisão do backend.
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
  dataset: {}, style: {}, filhos: [], className: "", textContent: "",
  appendChild(f) { this.filhos.push(f); return f; }, setAttribute() {}, addEventListener() {},
  querySelector: () => null, querySelectorAll: () => [],
});
globalThis.document = {
  createElement: no, createTextNode: no, querySelector: () => null, querySelectorAll: () => [],
  addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, hidden: false,
};
const guardado = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (k) => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k),
  key: (i) => [...guardado.keys()][i] ?? null, get length() { return guardado.size; },
} });

await carregarMotores();
(0, eval)(await ler("js/ajuda/artigos.js"));
(0, eval)(await ler("js/ajuda/curso.js"));
const U = globalThis.RAMAUtil, F = globalThis.RAMAFicha, T = globalThis.RAMATestes;
console.log(`${FORTE}R.A.M.A. — curso da ficha Universal${FIM}`);

/* =====================================================================
   O ROTEIRO
   ===================================================================== */

const fonte = await ler("js/ajuda/tutorial-universal.js");
const codigo = await ler("backend/Codigo.gs");
let fichaAtual = null, modoAtual = "normal", abaAtual = "geral";
globalThis.RAMAFichaDemo = { ctx: () => ({ ficha: fichaAtual }), modo: () => modoAtual, aba: () => abaAtual };
/* Cada carga começa sem as anotações da tentativa anterior. */
const capitulo = (id) => { (0, eval)(fonte); const l = globalThis.RAMATutorialUniversal.capitulos(); return id ? l.find((c) => c.id === id) : l; };
const montar = (c) => { fichaAtual = F.normalizarFicha(Object.assign(c.preparar(), { tipoFicha: "universal" })); modoAtual = "normal"; abaAtual = "geral"; };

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

t.grupo("Roteiro");
const caps = capitulo();
const ids = caps.map((c) => c.id);
const lista = globalThis.RAMAAjuda.CAPITULOS.universal;
t.igual("os capítulos da Ajuda são os da ficha", lista.map((c) => c.id), ids);
t.igual("  e os que o servidor aceita", JSON.parse(codigo.match(/TUTORIAIS_COM_PROGRESSO = \{\s*universal: (\[[^\]]*\])/)[1].replace(/'/g, '"')), ids);
t.igual("um essencial; os outros são avançados", lista.filter((c) => !c.avancado).map((c) => c.id), ["essencial"]);
for (const c of caps) {
  const praticas = c.passos.filter((p) => p.tarefa);
  t.ok(c.id + ": ids únicos, fim marcado, dica e destaque em toda prática",
    new Set(c.passos.map((p) => p.id)).size === c.passos.length && c.passos.at(-1).final && c.passos.at(-1).id === "fim" &&
    c.passos.every((p) => /^[a-z0-9-]{1,40}$/.test(p.id)) && praticas.length >= 4 && praticas.every((p) => p.dica && p.alvo && p.conferir));
}
const texto = JSON.stringify(caps[0].passos.map((p) => [p.texto, p.tarefa, p.dica].map((x) => (typeof x === "function" ? x.toString() : x))));
t.ok("o essencial não pede fórmula, bloco nem Avançado…", !/@|rolar\(|ultimo\(|SENÃO|Avançado…/.test(texto));

t.grupo("A preparação não faz a tarefa");
for (const id of ids) {
  const prontas = [], refeitas = [];
  for (const { id: passo } of capitulo(id).passos.filter((p) => p.tarefa)) {
    const c = capitulo(id), p = c.passos.find((x) => x.id === passo);
    montar(c);
    /* O que a etapa usa e as anteriores montariam, refeito como no botão. */
    if (p.disponivel() === false) { c.refazer && c.refazer(fichaAtual, p); refeitas.push(passo); }
    if (p.disponivel() === false || ensaio(p).feito) prontas.push(passo);
  }
  t.ok(id + ": toda etapa começa pendente e possível" + (refeitas.length ? " (" + refeitas.length + " a partir do que foi reposto)" : ""), !prontas.length, prontas);
}
for (const c of caps) {
  montar(c);
  const r = globalThis.RAMATutorialUniversal.recorte(fichaAtual);
  const volta = F.normalizarFicha(JSON.parse(JSON.stringify(r)));
  t.ok(c.id + ": guardar e abrir de novo mantém ids e vínculos",
    JSON.stringify([volta.atributos, volta.pericias, volta.inventario.itens].map((l) => l.map((x) => [x.id, x.atributoId, x.paiId, x.periciaId]))) ===
    JSON.stringify([fichaAtual.atributos, fichaAtual.pericias, fichaAtual.inventario.itens].map((l) => l.map((x) => [x.id, x.atributoId, x.paiId, x.periciaId]))));
}
const aceitas = JSON.parse(codigo.match(/PARTES_DO_EXERCICIO = \{\s*universal: (\[[^\]]*\])/)[1].replace(/'/g, '"'));
t.ok("o que é guardado cabe no que o servidor aceita, sem imagem nem campanha", Object.keys(globalThis.RAMATutorialUniversal.recorte(Object.assign({ retratos: 1, campanhaId: "x", foto: "y" }, fichaAtual))).every((k) => k === "tipoFicha" || aceitas.includes(k)));

t.grupo("O que cada prática reconhece");
{
  const passo = (cap, id) => { const c = capitulo(cap); montar(c); return c.passos.find((p) => p.id === id); };
  let r = ensaio(passo("essencial", "contagem"));
  const corpo = fichaAtual.atributos.find((a) => a.id === "ex-corpo");
  corpo.contagem = "menor"; await r.emitir("alterou");
  t.ok("contagem: o menor dado orienta, sem punir", !r.feito && r.orientar.length === 1 && !r.corrigir.length);
  corpo.contagem = "soma"; await r.emitir("alterou");
  t.ok("  somar conclui, sem fórmula", r.feito === 1 && !corpo.formula);
  const mirar = fichaAtual.pericias.find((p) => p.id === "ex-mirar");
  mirar.atributoId = "ex-corpo";
  t.ok("  e a perícia vinculada usa a mesma contagem", /soma/.test(T.previaDaPericia(fichaAtual, mirar).texto), T.previaDaPericia(fichaAtual, mirar));

  r = ensaio(passo("essencial", "recurso"));
  const folego = fichaAtual.status.find((s) => s.id === "ex-folego");
  folego.atual = 15; await r.emitir("alterou");
  t.ok("recurso: atual acima do máximo é corrigido e continua na etapa", !r.feito && r.corrigir.length === 1);
  Object.assign(folego, { atual: 9, maximo: 12 }); await r.emitir("alterou");
  t.ok("  valores coerentes concluem", r.feito === 1);

  r = ensaio(passo("essencial", "pericia"));
  fichaAtual.pericias.push(F.normalizarFicha({ tipoFicha: "universal", atributos: fichaAtual.atributos, pericias: [{ id: "nova", nome: "Escalar", atributoId: "ex-corpo", bonus: 1, descricao: "Subir." }] }).pericias[0]);
  await r.emitir("alterou");
  t.ok("perícia: criar outra, por outro caminho, também vale", r.feito === 1);

  r = ensaio(passo("essencial", "rolar"));
  await r.emitir("aba", { aba: "pericias" });
  await r.emitir("alterou");
  t.ok("rolar: abrir a aba ou mexer na ficha não conclui nem é erro", !r.feito && !r.corrigir.length && !r.orientar.length);
}

/* =====================================================================
   O AVANÇO
   ===================================================================== */

(0, eval)(await ler("js/salvar.js"));
(0, eval)(await ler("js/ajuda/progresso.js"));
const P = globalThis.RAMAProgressoTutorial;

let conta = "conta-a", rede = "ok";
const linhas = new Map();
const pedidos = [];
const copia = (x) => JSON.parse(JSON.stringify(x));
globalThis.RAMAAuth = { agente: () => ({ id: conta }), contaMudou: () => false };
globalThis.RAMAApi = {
  ehErroDeSessao: () => false,
  async lerProgressoTutorial(tutorial, cap) {
    if (rede !== "ok") return { ok: false, erro: "sem_conexao" };
    if (!cap) return { ok: true, dados: [...linhas].filter(([k]) => k.startsWith(conta + ".")).map(([, x]) => copia(x.dados)) };
    const x = linhas.get(conta + "." + cap);
    return { ok: true, rev: x ? x.rev : 0, dados: x ? copia(x.dados) : null };
  },
  async salvarProgressoTutorial(tutorial, cap, rev, dados, operacaoId) {
    if (rede === "fora") return { ok: false, erro: "sem_conexao" };
    pedidos.push({ cap, rev, tentativa: dados.tentativa, operacaoId });
    const k = conta + "." + cap, x = linhas.get(k) || { rev: 0, ops: [] };
    if (x.ops.includes(operacaoId)) return { ok: true, rev: x.rev, repetida: true, dados: copia(x.dados) };
    if (rev !== x.rev) return { ok: false, erro: "conflito", rev: x.rev, dados: copia(x.dados) };
    linhas.set(k, { rev: rev + 1, ops: x.ops.concat(operacaoId), dados: Object.assign(copia(dados), {
      capitulo: cap, situacao: dados.concluida ? "concluida" : "andamento", operacaoId, atualizadoEm: new Date().toISOString(), concluidoEm: (x.dados && x.dados.concluidoEm) || (dados.concluida ? "2026-01-01" : ""),
    }) });
    if (rede === "resposta-perdida") return { ok: false, erro: "sem_conexao" };
    return { ok: true, rev: rev + 1, dados: copia(linhas.get(k).dados) };
  },
};

/* Uma tela com o capítulo aberto, como a ficha faz. */
async function abrir(cap, extra) {
  const tela = { conflitos: 0, estado: null };
  tela.sessao = await P.abrir(Object.assign({ tutorial: "universal", capitulo: cap, aoMudar() {}, aoConflito: () => tela.conflitos++ }, extra));
  tela.comecar = (dados) => { tela.estado = dados || tela.sessao.dados; tela.sessao.iniciar(() => tela.estado); return tela; };
  tela.guardar = async (nome) => { tela.estado = Object.assign(copia(tela.estado), { estado: { ficha: { tipoFicha: "universal", nome, pericias: [{ id: "ex-1", nome }] }, memo: {} } }); tela.sessao.agora(); await esperar(15); };
  tela.nome = () => (tela.sessao.dados ? tela.sessao.dados.estado.ficha.nome : null);
  return tela;
}
const novo = (nome) => ({ roteiro: 1, tentativa: P.novaTentativa(), etapa: "abertura", feitas: [], concluida: false, estado: { ficha: { tipoFicha: "universal", nome, pericias: [{ id: "ex-1", nome }] }, memo: {} } });
const naConta = (cap) => (linhas.get(conta + "." + cap) || { dados: null }).dados;
const situacao = (x) => x.sessao.situacao().tipo;

t.grupo("Guardar e retomar");
{
  const a = (await abrir("regras")).comecar(novo("Primeira"));
  t.ok("capítulo novo: nada guardado ainda", !a.sessao.dados && !a.sessao.conflito);
  await a.guardar("Com regra");
  t.ok("guardou na conta e diz isso", naConta("regras").estado.ficha.nome === "Com regra" && situacao(a) === "salvo");
  const n = pedidos.length;
  a.sessao.agora(); a.sessao.agora(); await esperar(15);
  t.ok("sem mudança, nenhum pedido a mais", pedidos.length === n);
  await a.sessao.fechar();
  const b = (await abrir("regras"));
  t.ok("reabrir traz a mesma tentativa, os ids e a ficha", b.nome() === "Com regra" && b.sessao.dados.tentativa === a.estado.tentativa && b.sessao.dados.estado.ficha.pericias[0].id === "ex-1");
  b.comecar(); await esperar(15);
  t.ok("  e abrir não grava de novo", pedidos.length === n);
  await b.sessao.fechar();
  guardado.clear();
  t.ok("em outro aparelho, vem da conta", (await abrir("regras")).nome() === "Com regra");
}

t.grupo("Rede");
{
  const a = (await abrir("regras")).comecar();
  rede = "fora";
  await a.guardar("Sem rede");
  t.ok("sem rede: fica no aparelho e não diz que salvou na conta", situacao(a) === "local" && naConta("regras").estado.ficha.nome === "Com regra");
  await a.sessao.fechar();
  const b = await abrir("regras");
  t.ok("recarregar sem rede mantém o exercício", b.nome() === "Sem rede");
  const l = await P.listar("universal");
  t.ok("  a lista mostra o capítulo como não sincronizado", !l.online && l.capitulos.regras.guardadoAqui === true);
  rede = "ok";
  const c = (await abrir("regras")).comecar();
  c.sessao.agora(); await esperar(15);
  t.ok("a rede volta: sobe uma vez, na mesma tentativa", naConta("regras").estado.ficha.nome === "Sem rede" && naConta("regras").tentativa === a.estado.tentativa && situacao(c) === "salvo" && !c.conflitos);
  rede = "resposta-perdida";
  await c.guardar("Chegou, sem resposta");
  await c.sessao.fechar();
  rede = "ok";
  const d = await abrir("regras");
  t.ok("gravou mas a resposta se perdeu: não vira conflito", !d.sessao.conflito && d.nome() === "Chegou, sem resposta");
  guardado.clear();
}

t.grupo("Duas abas e recomeço");
{
  const a = (await abrir("regras")).comecar();
  const b = (await abrir("regras")).comecar();
  await a.guardar("Aba A");
  t.ok("a outra aba só aberta não causa conflito", !a.conflitos && situacao(a) === "salvo");
  await b.guardar("Aba B");
  t.ok("a aba antiga não passa por cima: avisa e guarda os dois", b.conflitos === 1 && naConta("regras").estado.ficha.nome === "Aba A" && [...guardado.keys()].some((k) => k.endsWith("~")));
  await b.sessao.fechar();
  const c = await abrir("regras");
  t.ok("fechar sem escolher não perde nenhuma das versões", c.nome() === "Aba B" && c.sessao.conflito.remoto.estado.ficha.nome === "Aba A");
  c.sessao.usar(c.sessao.conflito.remoto);
  c.comecar();
  t.ok("  escolhida uma, a outra sai", c.estado.estado.ficha.nome === "Aba A" && ![...guardado.keys()].some((k) => k.endsWith("~")));
  await c.sessao.fechar();

  const nova = (await abrir("regras")).comecar(novo("Tentativa nova"));
  nova.sessao.agora(); await esperar(15);
  t.ok("recomeçar grava a tentativa nova", naConta("regras").tentativa === nova.estado.tentativa);
  await a.guardar("Gravação atrasada da antiga");
  t.ok("a gravação atrasada da antiga não a derruba", naConta("regras").tentativa === nova.estado.tentativa && naConta("regras").estado.ficha.nome === "Tentativa nova" && a.conflitos === 1);
  a.estado = Object.assign({}, a.estado, { tentativa: P.novaTentativa() });
  a.sessao.ficarComEste(); await esperar(15);
  t.ok("ficar com a desta tela é uma escolha que vale", naConta("regras").estado.ficha.nome === "Gravação atrasada da antiga" && situacao(a) === "salvo");
  await a.sessao.fechar(); await nova.sessao.fechar();
}

t.grupo("Contas e guardado ilegível");
{
  conta = "conta-b";
  const b = await abrir("regras");
  t.ok("outra conta no mesmo navegador não vê o exercício", !b.sessao.dados && !Object.keys((await P.listar("universal")).capitulos).length);
  conta = "conta-a";
  const a = (await abrir("regras")).comecar();
  conta = "conta-b";
  await a.guardar("Trocou de conta");
  t.ok("a conta mudou em outra aba: nada é gravado com ela", !naConta("regras") && situacao(a) === "outraConta");
  await a.sessao.fechar();
  conta = "conta-a";
  guardado.clear();
  guardado.set("rama.tutorial.progresso.1.conta-a.universal.padroes", "{quebrado");
  const q = await abrir("padroes");
  t.ok("cópia ilegível: avisa, sem apagar nem inventar", q.sessao.invalido && !q.sessao.dados && guardado.size === 1);
  t.ok("formato fora do contrato é recusado", !P.dadosValidos({ tentativa: "x", etapa: "a", feitas: [], estado: { ficha: {} } }) && !P.dadosValidos({ tentativa: "t-12345678", etapa: "<b>", feitas: [], estado: { ficha: {} } }));
}

console.log(`\n${FORTE}${passaram} ok${FIM}${falharam ? `, ${VERMELHO}${falharam} falharam${FIM}: ${falhas.join("; ")}` : ""}`);
Deno.exit(falharam ? 1 : 0);
