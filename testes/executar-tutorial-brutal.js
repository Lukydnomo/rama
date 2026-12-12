/* =====================================================================
   R.A.M.A. — testes do curso de BRUTAL (sem navegador)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-tutorial-brutal.js

   Os capítulos são os mesmos na Ajuda, na ficha e no servidor; toda ficha
   de exercício e todo Thriller fictício são válidos, nunca chegam com a
   tarefa feita e cabem na conta; as práticas reconhecem o estado que o
   motor produziu (uma rolagem que falha também conclui); o exercício não
   sai do tutorial e a perspectiva simulada não dá permissão nenhuma. O
   avanço em si (rede, abas, recomeço) é o compartilhado, em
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

globalThis.window = globalThis;
globalThis.Node = class {};
const no = () => Object.assign(new Node(), {
  dataset: {}, style: {}, filhos: [], className: "", textContent: "", classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
  appendChild(f) { this.filhos.push(f); return f; }, setAttribute() {}, addEventListener() {},
  querySelector: () => null, querySelectorAll: () => [],
});
const eventos = [];
globalThis.document = {
  createElement: no, createTextNode: no, querySelector: () => null, querySelectorAll: () => [],
  addEventListener() {}, removeEventListener() {}, dispatchEvent(ev) { eventos.push(ev.detail); }, hidden: false,
};
globalThis.RAMAUI = { aviso() {}, avisoAtencao() {}, avisoErro() {}, avisoDeFalha() {} };

await carregarMotores();
for (const c of ["js/brutal/mesa.js", "js/ajuda/artigos.js", "js/ajuda/curso.js", "js/brutal/telas/brutal-comum.js"]) (0, eval)(await ler(c));
const F = globalThis.RAMAFicha, M = globalThis.RAMABrutalMesa, K = globalThis.RAMABrutalCatalogo, TH = globalThis.RAMABrutalThriller;
console.log(`${FORTE}R.A.M.A. — curso de BRUTAL${FIM}`);

const fonte = await ler("js/ajuda/tutorial-brutal.js");
const codigo = await ler("backend/Codigo.gs");
let fichaAtual = null, abaAtual = "geral";
globalThis.RAMAFichaDemo = { ctx: () => ({ ficha: fichaAtual, alterou() {} }), modo: () => "normal", aba: () => abaAtual };

/* Cada carga começa sem as anotações nem o apoio da tentativa anterior. */
function curso() {
  (0, eval)(fonte);
  return globalThis.RAMATutorialBrutal;
}
function capitulo(id) {
  const C = curso();
  const l = C.capitulos();
  return id ? l.find((x) => x.id === id) : l;
}
function montar(c) {
  fichaAtual = F.normalizarFicha(Object.assign(c.preparar(), { tipoFicha: "brutal", campanhaId: null }));
  abaAtual = "geral";
  return fichaAtual;
}
const fila = (...v) => { const q = v.flat(); return () => (q.length ? q.shift() : 1); };
const treino = () => M.normalizar(fichaAtual.brutal.treino || M.treino(fichaAtual.brutal, "eu"));
function noTreino(op, faces, papel) {
  const e = treino();
  const r = M.aplicar(e, Object.assign({ quem: "eu" }, op), papel || { diretora: true, pode: ["eu"] }, fila(faces || []));
  if (r.ok) fichaAtual.brutal.treino = M.normalizar(e);
  (r.fichas || []).forEach((f) => { if (f.desejoRevelado) fichaAtual.brutal.apegos.desejo.revelado = true; });
  return r;
}
const apoio = () => globalThis.RAMATutorialBrutal.apoio();
const thriller = () => M.normalizar(apoio().thriller.estado);
function naMesa(op, papel, faces) {
  const e = thriller();
  const r = M.aplicar(e, op, papel || { diretora: true, pode: [] }, fila(faces || []));
  if (r.ok) globalThis.RAMATutorialBrutal.provedor.gravar(e);
  return r;
}

function ensaio(p) {
  const r = { feito: 0, corrigir: [], orientar: [] }, ouvintes = [];
  const api = {
    feito: () => r.feito++, corrigir: (x) => r.corrigir.push(x), orientar: (x) => r.orientar.push(x), semNota() {},
    destacar() {}, redesenhar() {}, jaFeito: () => r.feito > 0, ouvir: (tipo, fn) => ouvintes.push([tipo, fn]), aoSair() {},
  };
  if (p.aoEntrar) p.aoEntrar(api);
  if (p.esperar) p.esperar(api);
  r.emitir = async (tipo, d) => { ouvintes.filter((o) => !o[0] || o[0] === tipo).forEach((o) => o[1](Object.assign({ tipo }, d))); await esperar(1); };
  r.feitoTexto = () => (typeof p.feitoTexto === "function" ? p.feitoTexto() : p.feitoTexto);
  return r;
}
/* =====================================================================
   O ROTEIRO
   ===================================================================== */

t.grupo("Roteiro");
const caps = capitulo();
const ids = caps.map((c) => c.id);
const lista = globalThis.RAMAAjuda.CAPITULOS.brutal;
const doServidor = (nome) => JSON.parse(codigo.match(new RegExp(nome + " = \\{[\\s\\S]*?brutal: (\\[[^\\]]*\\])"))[1].replace(/'/g, '"'));
t.igual("os capítulos da Ajuda são os da ficha", lista.map((c) => c.id), ids);
t.igual("  e os que o servidor aceita", doServidor("TUTORIAIS_COM_PROGRESSO"), ids);
t.igual("  e o servidor guarda o rascunho e o Thriller fictício", doServidor("APOIOS_DO_EXERCICIO"), ["criacao", "thriller"]);
t.igual("um essencial; os outros são opcionais", lista.filter((c) => !c.avancado).map((c) => c.id), ["sobrevivente"]);
t.ok("o essencial não depende da Mesa da Diretora", !lista[0].antes && lista.find((c) => c.id === "diretora").antes === undefined);
t.igual("a Ajuda diz quantas práticas cada um tem", lista.map((c) => c.id + ":" + c.praticas), caps.map((c) => c.id + ":" + c.passos.filter((p) => p.tarefa).length));
t.ok("  e o que fazer antes é um capítulo que existe", lista.every((c) => !c.antes || (ids.indexOf(c.antes) >= 0 && ids.indexOf(c.antes) < ids.indexOf(c.id))));
for (const c of caps) {
  const praticas = c.passos.filter((p) => p.tarefa);
  t.ok(c.id + ": ids únicos, fim marcado, dica e destaque em toda prática",
    new Set(c.passos.map((p) => p.id)).size === c.passos.length && c.passos.at(-1).final && c.passos.at(-1).id === "fim" &&
    c.passos.every((p) => /^[a-z0-9-]{1,40}$/.test(p.id)) && praticas.length >= 5 && praticas.every((p) => p.dica && p.alvo && p.conferir));
}

/* =====================================================================
   AS FICHAS E OS THRILLERS
   ===================================================================== */

t.grupo("Fichas de exercício e Thrillers fictícios");
const limite = Number(codigo.match(/MAX_CELULA\w* = (\d+)/)?.[1] || 45000);
const partes = doServidor("PARTES_DO_EXERCICIO");
for (const id of ids) {
  const C = curso(), c = C.capitulos().find((x) => x.id === id);
  const f = montar(c);
  const ruins = [];
  if (f.tipoFicha !== "brutal" || !K.ARQUETIPOS[f.brutal.arquetipo] || !f.nome) ruins.push("ficha");
  const guardado = C.recorte(f);
  if (Object.keys(guardado).some((k) => k !== "tipoFicha" && !partes.includes(k))) ruins.push("parte que o servidor não guarda");
  const volta = F.normalizarFicha(Object.assign(JSON.parse(JSON.stringify(guardado)), { tipoFicha: "brutal", campanhaId: null }));
  if (JSON.stringify(volta.brutal) !== JSON.stringify(f.brutal)) ruins.push("muda ao reabrir");
  const a = C.apoio();
  if (a.thriller) {
    const e = M.normalizar(a.thriller.estado);
    if (!e.sobreviventes[a.thriller.quem]) ruins.push("a ficha não está no Thriller");
    if (M.sob(e, a.thriller.quem).nome !== f.nome || M.sob(e, a.thriller.quem).arquetipo !== f.brutal.arquetipo) ruins.push("ficha e Thriller não batem");
    if (JSON.stringify(M.normalizar(JSON.parse(JSON.stringify(a.thriller.estado)))) !== JSON.stringify(e)) ruins.push("Thriller muda ao reabrir");
  }
  const total = JSON.stringify({ ficha: guardado, apoio: a }).length;
  t.ok(id + ": válido e igual ao reabrir", !ruins.length, ruins);
  t.ok("  cabe na conta, com folga (" + Math.round(total / 1000) + " de " + Math.round(limite / 1000) + " mil)", total < limite * 0.5, total);
}
{
  const C = curso(); montar(C.capitulos().find((x) => x.id === "encontro"));
  const e = thriller();
  t.ok("Encontro: já começou, com a Iniciativa pelo Arquétipo e o Assassino por último",
    !!e.encontro && e.encontro.ordem.join() === "ex-lia,ex-teo,ex-rafa,assassino" && M.daVez(e) === "ex-lia" && e.assassino.modelo === "bruto" && e.diretora.pilha === 6);
  t.ok("  a perspectiva é a da Sobrevivente e não troca", C.provedor.perspectiva() === "sobrevivente" && !C.provedor.podeTrocar());
  montar(C.capitulos().find((x) => x.id === "diretora"));
  const d = thriller();
  t.ok("Diretora: sem Assassino e sem Encontro, com uma Sobrevivente que deixa começar com qualquer Assassino pronto",
    !d.assassino.modelo && !d.encontro && d.diretora.pilha === 0 && Math.min(...M.elenco(d).map((s) => s.pilha)) < Math.min(...Object.values(K.ASSASSINOS).map((x) => x.dados)));
  t.ok("  a perspectiva começa na Diretora e pode trocar", C.provedor.perspectiva() === "diretora" && C.provedor.podeTrocar());
  montar(C.capitulos().find((x) => x.id === "sobrevivente"));
  t.ok("os capítulos de uma Sobrevivente só não carregam Thriller fictício", !C.apoio().thriller && !C.provedor.tem());
}

t.grupo("A preparação não faz a tarefa");
for (const id of ids.filter((x) => x !== "criacao")) {
  const prontas = [];
  for (const { id: passo } of capitulo(id).passos.filter((p) => p.tarefa)) {
    const C = curso(), c = C.capitulos().find((x) => x.id === id), p = c.passos.find((x) => x.id === passo);
    montar(c);
    if (p.disponivel() === false) { C.repor(c, p); await esperar(1); }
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
  /* passo: um capítulo novo, montado; seguinte: a etapa seguinte da MESMA
     tentativa (o mesmo curso, com o memo e o Thriller dela). */
  let atual = null, capAtual = "";
  const passo = (cap, id) => { atual = curso(); capAtual = cap; const c = atual.capitulos().find((x) => x.id === cap); montar(c); return c.passos.find((x) => x.id === id); };
  const seguinte = (id) => atual.capitulos().find((x) => x.id === capAtual).passos.find((x) => x.id === id);

  /* Essencial: um teste que falha inteiro conclui, sem correção. */
  let p = passo("sobrevivente", "teste"), r = ensaio(p);
  noTreino({ tipo: "teste", dados: 3, estilo: "" }, [1, 1, 1]);
  await r.emitir("alterou");
  t.ok("teste sem um Estilo dela: orienta, sem concluir nem corrigir", !r.feito && r.orientar.length === 1 && !r.corrigir.length);
  const antes = treino();
  noTreino({ tipo: "teste", dados: 3, estilo: "firme" }, [1, 2, 5]);
  await r.emitir("alterou");
  const depois = treino(), s1 = depois.sobreviventes.eu;
  t.ok("  com Firme e duas falhas: conclui, sem correção", r.feito === 1 && !r.corrigir.length);
  t.ok("  só as falhas saem da pilha, para a Diretora", s1.pilha === antes.sobreviventes.eu.pilha - 2 && depois.diretora.pilha === antes.diretora.pilha + 2 && depois.descarte === antes.descarte);
  const txt = r.feitoTexto();
  t.ok("  o comentário fala das faces reais, das falhas sacrificadas e do dado que ficou", /1, 2, 5/.test(txt) && /SACRIFICADAS/.test(txt) && /continua com você/.test(txt) && !/todos os dados/i.test(txt), txt);

  /* Susto da Cética: espera a decisão, com as mesmas faces depois de reabrir. */
  p = passo("sobrevivente", "susto"); r = ensaio(p);
  noTreino({ tipo: "teste", susto: true, estilo: "firme" }, [2]);
  await r.emitir("alterou");
  t.ok("Susto da Cética fica esperando a decisão e já conclui a etapa", r.feito === 1 && !!treino().sobreviventes.eu.teste);
  const guardado = curso().recorte(fichaAtual);
  const reaberta = F.normalizarFicha(Object.assign(JSON.parse(JSON.stringify(guardado)), { tipoFicha: "brutal", campanhaId: null }));
  t.igual("  reabrir traz as mesmas faces, sem rolar de novo", M.normalizar(reaberta.brutal.treino).sobreviventes.eu.teste.faces, [2]);
  r = ensaio(seguinte("decidir"));
  t.ok("  decidir ainda não está feito com o teste esperando", !r.feito);
  const pilhaAntes = treino().sobreviventes.eu.pilha, descAntes = treino().descarte, dirAntes = treino().diretora.pilha;
  noTreino({ tipo: "confirmarTeste" });
  await r.emitir("alterou");
  t.ok("  confirmar conclui; a falha do Susto vai para o Descarte, não para a Diretora",
    r.feito === 1 && treino().sobreviventes.eu.pilha === pilhaAntes - 1 && treino().descarte === descAntes + 1 && treino().diretora.pilha === dirAntes && /DESCARTADA/.test(r.feitoTexto()));

  /* Apego: o limite e nada de PT em dobro. */
  p = passo("sobrevivente", "apego"); r = ensaio(p);
  noTreino({ tipo: "apego", apego: "item" });
  const segunda = noTreino({ tipo: "apego", apego: "item" });
  await r.emitir("alterou");
  t.ok("Apego de sessão: conclui, e o segundo uso é recusado com o motivo", r.feito === 1 && !segunda.ok && /uma vez por sessão/.test(segunda.motivo) && treino().sobreviventes.eu.pt === 2);

  /* Vantagem: o custo fica uma vez só, inclusive ao reabrir. */
  p = passo("sobrevivente", "vantagem"); r = ensaio(p);
  noTreino({ tipo: "apego", apego: "item" }); noTreino({ tipo: "apego", apego: "relacao" });
  const v = noTreino({ tipo: "vantagem", chave: "cacarRecursos", nome: "Isqueiro" });
  await r.emitir("brutal", { ok: true, op: { tipo: "vantagem", chave: "cacarRecursos" } });
  const sv = treino().sobreviventes.eu;
  t.ok("Vantagem: Caçar Recursos com PT dos dois Apegos, sem depender de rolagem", v.ok && r.feito === 1 && sv.pt === 1 && sv.recursos.some((x) => x.nome === "Isqueiro"));
  const volta2 = F.normalizarFicha(Object.assign(JSON.parse(JSON.stringify(curso().recorte(fichaAtual))), { tipoFicha: "brutal", campanhaId: null }));
  const sv2 = M.normalizar(volta2.brutal.treino).sobreviventes.eu;
  t.ok("  reabrir não cobra de novo nem repete o Recurso", sv2.pt === 1 && sv2.recursos.filter((x) => x.nome === "Isqueiro").length === 1);
  t.ok("Tratar Feridas fica indisponível, com o motivo da lacuna", /Lacunas/.test(M.motivoDaVantagem(treino(), treino().sobreviventes.eu, "tratarFeridas")));

  /* Testes: a Lanterna só é gasta ao finalizar. */
  p = passo("testes", "recurso"); r = ensaio(p);
  const lid = treino().sobreviventes.eu.recursos[0].id;
  noTreino({ tipo: "teste", dados: 2, estilo: "potente", recursos: [lid] }, [6, 1]);
  await r.emitir("alterou");
  const sp = treino().sobreviventes.eu;
  t.ok("Atleta com marcador: o teste com a Lanterna espera a Resiliência e conclui a etapa", r.feito === 1 && !!sp.teste && sp.teste.dificuldade === 2);
  t.ok("  a Lanterna ainda tem 2 usos enquanto o teste espera", sp.recursos[0].usos === 2);
  r = ensaio(seguinte("finalizar"));
  noTreino({ tipo: "confirmarTeste", substituir: { indice: 1, marcador: "ex-tornozelo" } });
  await r.emitir("alterou");
  const sf = treino().sobreviventes.eu;
  t.ok("  finalizar (trocando o 1 pelo marcador) gasta um uso e conclui", r.feito === 1 && sf.recursos[0].usos === 1 && sf.usos["h:resiliencia"] === true);

  /* Complexo: exatamente 2. */
  const conta = (faces) => M.contar({ faces, dificuldade: 4, complexo: true, garantidos: 0 }).superado;
  t.igual("Complexo: 1 falha, 2 supera, 3 falha", [conta([5, 2, 1]), conta([5, 4, 1]), conta([6, 5, 4])], [false, true, false]);
  p = passo("testes", "complexo"); r = ensaio(p);
  noTreino({ tipo: "teste", dados: 3, estilo: "potente", complexo: true }, [6, 5, 4]);
  if (treino().sobreviventes.eu.teste) noTreino({ tipo: "confirmarTeste" });
  await r.emitir("alterou");
  t.ok("  três sucessos num Complexo: conclui a prática e explica que é falha", r.feito === 1 && /passou de 2/.test(r.feitoTexto()) && !r.corrigir.length);
  const ex = seguinte("complexo");
  t.ok("  o exemplo guiado é identificado como ilustrativo", typeof ex.conteudo === "function" && /Exemplo ilustrativo/.test(fonte));

  /* Apegos: Desejo só na ficha de exercício, e a sessão nova não o traz. */
  p = passo("apegos", "desejo"); r = ensaio(p);
  noTreino({ tipo: "apego", apego: "desejo" });
  noTreino({ tipo: "novaSessao" });
  await r.emitir("alterou");
  t.ok("Desejo revelado: conclui, fica revelado depois de uma sessão nova e não rende de novo",
    r.feito === 1 && fichaAtual.brutal.apegos.desejo.revelado && !noTreino({ tipo: "apego", apego: "desejo" }).ok);

  /* Encontro: cooperação, a vez das fictícias e o fim. */
  p = passo("encontro", "ajudar"); r = ensaio(p);
  const T = globalThis.RAMATutorialBrutal;
  const lia = { diretora: false, pode: ["ex-lia"] };
  const aj = naMesa({ tipo: "acaoEncontro", quem: "ex-lia", acao: "ajudarAlguem", alvo: "ex-teo", estilo: "desenrolado", dados: 2 }, lia, [1, 1]);
  await r.emitir("alterou");
  t.ok("Ajudar Alguém sem nenhum sucesso também conclui; a vez passa", aj.ok && r.feito === 1 && M.daVez(thriller()) === "ex-teo");
  t.ok("  as falhas de quem ajuda ficam com ela", M.sob(thriller(), "ex-lia").pilha === 4);
  T.simular.vez();
  const ev = thriller();
  t.ok("a vez das fictícias passa por elas e pelo Assassino até Lia, sem rolar", M.daVez(ev) === "ex-lia" && ev.encontro.rodada === 2 && ev.rolagens.length === 1);
  r = ensaio(seguinte("folego"));
  const fol = naMesa({ tipo: "acaoEncontro", quem: "ex-lia", acao: "recuperarFolego" }, lia);
  await r.emitir("brutal", { ok: true, op: { tipo: "acaoEncontro", acao: "recuperarFolego" } });
  t.ok("Recuperar Fôlego conclui e vem do Descarte quando há", fol.ok && r.feito === 1 && M.sob(thriller(), "ex-lia").pilha === 5);
  t.ok("Lia não age pela Diretora: o motor recusa", !M.aplicar(thriller(), { tipo: "mudarCena", cena: "livre" }, lia, fila()).ok);
  r = ensaio(seguinte("encerrar"));
  const fugaAntes = thriller();
  M.sob(fugaAntes, "ex-rafa").fuga = 2;
  globalThis.RAMATutorialBrutal.provedor.gravar(fugaAntes);
  T.simular.encerrar();
  await r.emitir("alterou");
  const fimE = thriller();
  t.ok("a Diretora fictícia encerra: os dados da Fuga voltam à Pilha Comum até 6, a cena volta a Livre",
    r.feito === 1 && !fimE.encontro && fimE.cena === "livre" && M.sob(fimE, "ex-rafa").pilha === 6 && M.sob(fimE, "ex-rafa").fuga === 0);

  /* Diretora: pedir, trocar de perspectiva, responder. */
  p = passo("diretora", "assassino"); r = ensaio(p);
  naMesa({ tipo: "configurarAssassino", modelo: "rato" });
  await r.emitir("alterou");
  t.ok("Assassino salvo sem a Pilha: orienta a marcar “Pôr a Pilha”", !r.feito && /Pôr a Pilha/.test(r.orientar[0] || ""));
  naMesa({ tipo: "configurarAssassino", modelo: "rato", aplicarPilha: true });
  await r.emitir("alterou");
  t.ok("  com a Pilha posta, conclui", r.feito === 1 && thriller().diretora.pilha === 3);
  r = ensaio(seguinte("pedido"));
  naMesa({ tipo: "pedirTeste", teste: "comum", alvos: ["ex-bel"] });
  await r.emitir("alterou");
  t.ok("pedido sem Nina: orienta", !r.feito && r.orientar.length === 1);
  naMesa({ tipo: "pedirTeste", teste: "complexo", alvos: ["ex-nina", "ex-icaro"] });
  await r.emitir("alterou");
  t.ok("  com Nina, conclui", r.feito === 1);
  r = ensaio(seguinte("responder"));
  atual.provedor.trocarPerspectiva("sobrevivente");
  await r.emitir("alterou");
  t.ok("trocar para Nina orienta a responder", !r.feito && r.orientar.length === 1, r.orientar);
  const pid = thriller().pedidos.at(-1).id;
  const resp = naMesa({ tipo: "teste", quem: "ex-nina", pedido: pid, dados: 2, estilo: "firme" }, { diretora: false, pode: ["ex-nina"] }, [1, 1]);
  await r.emitir("alterou");
  t.ok("  responder (mesmo falhando) conclui; Nina só respondeu por ela", resp.ok && r.feito === 1 && !!thriller().pedidos.at(-1).respostas["ex-nina"] && !thriller().pedidos.at(-1).respostas["ex-icaro"]);
}

/* =====================================================================
   A FICHA NO EXERCÍCIO (js/brutal/telas/brutal-comum.js)
   ===================================================================== */

t.grupo("A ficha joga o Thriller fictício só no exercício");
{
  const C = curso();
  montar(C.capitulos().find((x) => x.id === "diretora"));
  let demonstracao = true;
  globalThis.RAMAApi = { modoDemonstracao: () => demonstracao };
  const ctx = { ficha: fichaAtual, personagemId: "demonstracao", podeEditar: () => true, alterou() {}, atualizar() {} };
  TH.usarExercicio(C.provedor);
  t.ok("na demonstração, sem campanha, a ficha joga o Thriller do exercício", TH.modo(ctx) === "exercicio" && TH.quem(ctx) === "ex-nina" && TH.ehDiretora(ctx));
  C.provedor.trocarPerspectiva("sobrevivente");
  const vista = TH.estado(ctx);
  t.ok("  como Sobrevivente, vê o que uma jogadora veria", vista.vista === true && vista.diretora.ph === undefined && !TH.ehDiretora(ctx));
  t.ok("  e a Mesa recusa operar fora da perspectiva da Diretora", (await TH.mesaDoExercicio(ctx).operar({ tipo: "intento", chave: "beijo" })).ok === false);
  const recusada = await TH.operar(ctx, { tipo: "darPt", alvo: "ex-icaro", valor: 3 });
  t.ok("  um pedido de Diretora feito pela ficha da Sobrevivente é recusado pelo motor", !recusada.ok && /Diretora/.test(recusada.motivo));
  TH.trocarPerspectiva(ctx, "diretora");
  const ph = thriller().diretora.ph;
  const m = await TH.mesaDoExercicio(ctx).operar({ tipo: "intento", chave: "beijo" });
  t.ok("  como Diretora, a Mesa opera o Thriller fictício pelo motor", m.ok && thriller().diretora.ph === ph + 1 && C.provedor.perspectiva() === "diretora");
  t.ok("  e o curso fica sabendo, sem dados da conta no aviso", eventos.some((d) => d && d.tipo === "brutal" && d.op.tipo === "intento" && d.ok) && eventos.every((d) => !d || !("ficha" in d)));
  demonstracao = false;
  t.ok("fora da demonstração, o exercício não vale: volta o treino", TH.modo(ctx) === "treino");
  demonstracao = true;
  ctx.ficha = Object.assign({}, fichaAtual, { campanhaId: "c1" });
  t.ok("numa ficha com campanha, também não", TH.modo(ctx) !== "exercicio");
  ctx.ficha = fichaAtual;
  /* O Desejo revelado no exercício vai só para a ficha fictícia dela. */
  C.provedor.trocarPerspectiva("sobrevivente");
  const real = JSON.stringify(fichaAtual.brutal.apegos.desejo);
  await TH.operar(ctx, { tipo: "apego", apego: "desejo" });
  t.ok("o Desejo revelado no exercício marca a ficha de exercício", fichaAtual.brutal.apegos.desejo.revelado === true && real.indexOf("true") < 0);
  TH.usarExercicio(null);
  t.ok("sem o curso, a ficha volta ao treino de sempre", TH.modo(ctx) === "treino");
}

/* =====================================================================
   O ISOLAMENTO
   ===================================================================== */

t.grupo("Nada sai do exercício");
{
  const proibidas = ["criarPersonagem", "salvarPersonagem", "brutalOperar", "lerBrutal", "criarCampanha", "criarHomebrew", "publicarRolagem"];
  t.ok("o roteiro não chama nenhuma leitura ou gravação da conta", !/RAMAApi/.test(fonte) && proibidas.every((x) => !fonte.includes(x + "(")));
  const criar = await ler("js/brutal/telas/brutal-criar.js");
  t.ok("a criação em exercício entrega a ficha antes de chegar à gravação", /if \(ex\) \{ fechar\(\); ex\.aoCriar\(ficha\); return; \}\s*\n\s*var res = await global\.RAMAApi\.criarPersonagem/.test(criar));
  t.ok("  sem campanha e sem a biblioteca da conta", /campanhaId: ex \? null/.test(criar) && /RAMABrutalHomebrew && !ex/.test(criar));
  const mesa = await ler("js/brutal/telas/campanha-brutal.js");
  t.ok("a Mesa com fonte local lê e opera só por ela", /local \? await local\.ler\(\) : await global\.RAMAApi\.lerBrutal/.test(mesa) && /local \? await local\.operar\(op\) : await global\.RAMAApi\.brutalOperar/.test(mesa) && /RAMABrutalHomebrew \|\| local\) return/.test(mesa));
  const comum = await ler("js/brutal/telas/brutal-comum.js");
  t.ok("o exercício da ficha exige demonstração e ficha sem campanha", /exercicio && demonstracao\(\) && !campanhaDe\(ctx\) && exercicio\.tem\(\)/.test(comum));
  const api = await ler("js/api.js");
  t.ok("a demonstração continua recusando gravações que não sejam do tutorial", /GRAVACOES_DA_DEMONSTRACAO = \{ logout: true, concluir_tutorial: true, salvar_progresso_tutorial: true \}/.test(api));
  const artigo = globalThis.RAMAAjuda.artigo("tutorial-brutal");
  t.ok("o guia tutorial-brutal agora tem capítulos e abre o curso", artigo && artigo.capitulos === "brutal" && artigo.acoes[0].href === "ficha/?demo=brutal");
  const textos = JSON.stringify(artigo.blocos);
  t.ok("  sem dizer que todo dado rolado se perde, com o Complexo exato e os Marcadores fora das pilhas",
    !/o que falha é sacrificado \(antes do Encontro\)/.test(textos) && /exatamente 2/.test(textos) && /não são pilhas/.test(textos) && /continuam com ela/.test(textos));
  t.ok("  e cita o Corte Rápido com página", artigo.blocos.filter((b) => b.fonte && b.fonte.livro === "BRUTAL — Corte Rápido").every((b) => /^p\. /.test(b.fonte.paginas)));
  const percursos = await ler("js/ajuda/tutoriais-sistemas.js");
  t.ok("o percurso antigo de BRUTAL saiu", !/brutal: \{ nome:/.test(percursos));
  const tut = await ler("js/tutorial.js");
  t.ok("o painel abre o curso de BRUTAL como os outros", /brutal: "RAMATutorialBrutal"/.test(tut));
}

console.log(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);
if (falharam) { console.log(falhas.map((f) => "  - " + f).join("\n")); Deno.exit(1); }
