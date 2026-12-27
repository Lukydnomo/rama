/* =====================================================================
   R.A.M.A. — Ordem: a afinidade de cada aquisição (sem navegador)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-afinidade-aquisicoes.js

   Um poder paranormal Homebrew que se repete: cada escolha é uma
   aquisição independente, com a afinidade dela. Primeiro o motor (a conta
   da Defesa), depois a janela da Progressão e os cartões, pelos controles
   reais sobre um DOM mínimo. Dados sintéticos; layout, no navegador.
   ===================================================================== */

import { clicar, escolher, instalar } from "./dom-minimo.js";

const doc = instalar(globalThis);
globalThis.location = globalThis.location || { search: "" };
for (const c of ["js/config.js", "js/util.js", "js/sistemas.js", "js/sync.js", "js/ui.js", "js/dados.js", "js/habilidades.js",
  "js/ordem/catalogo.js", "js/ordem/elementos.js", "js/ordem/pericias-usos.js", "js/ordem/poderes.js", "js/ordem/opcionais.js", "js/ordem/efeitos.js", "js/ordem/condicoes.js",
  "js/ordem/consumo.js", "js/ordem/inventario.js", "js/testes-universais.js", "js/ficha.js", "js/ordem/personalizacao.js", "js/ordem/aprendizado.js", "js/ordem/progressao.js", "js/ordem/ramificacao.js",
  "js/ordem/habilidades-classe.js", "js/ordem/homebrew-ordem.js", "js/ordem/biblioteca.js", "js/ordem/mesa-regras.js", "js/ordem/regras.js", "js/ordem/rituais.js", "js/criaturas.js", "js/validacao.js", "js/ordem/telas/ordem-escolhas.js"]) {
  try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { console.error(`Falhou ao carregar ${c}: ${e.message}\n${e.stack}`); Deno.exit(1); }
}
const R = RAMAOrdemRegras, E = RAMAOrdemProgressao, H = RAMAOrdemHomebrew, OP = RAMAOrdemOpcionais, PZ = RAMAOrdemPersonalizacao, P = RAMAOrdemPoderes, S = RAMASync, V = RAMAValidacao, F = RAMAFicha;
const ES = globalThis.RAMAOrdemEscolhas || globalThis.RAMAEscolhasDeOrdem;
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const grupo = (x) => console.log(`\n${FORTE}${x}${FIM}`);
const ok = (n, c, d) => { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}  ${CINZA}${d === undefined ? "" : typeof d === "string" ? d : JSON.stringify(d)}${FIM}`); } };
const igual = (n, a, b) => ok(n, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) + " ≠ " + JSON.stringify(b));
const copia = (x) => JSON.parse(JSON.stringify(x));
const REGRA = "afinidadeSegundaEscolha";

const bruto = { nome: "Couraça de Ossos", homebrewId: "pp000021-sintetico", elemento: "morte", requisitoElemento: 0, resumo: "Ossos cobrem a pele.", afinidade: "", repetivel: true, efeitos: [{ tipo: "defesa", valor: 2 }], efeitosAfinidade: [{ tipo: "defesa", valor: 1 }] };
const poder = (mais) => { const d = H.normalizarPoder(Object.assign(copia(bruto), mais)); P.registrarParanormalHomebrew(d); return d; };
const K = poder({}).chave;
const agente = (mais) => R.normalizar(Object.assign({ classe: "combatente", origem: "academico", nex: 99, atributos: { agi: 1, for: 2, int: 1, pre: 2, vig: 2 }, afinidade: { elemento: "morte", nomeOutro: "", adiada: false } }, mais));
const vaga = (o, id) => E.vagas(o).find((v) => v.id === id);
/* As vagas de poder de classe: NEX 15, 30, 45, 60, 75 e 90%. */
const D = ["d3", "d6", "d9", "d12", "d15", "d18"].map((x) => x + ".poderClasse");
const poe = (o, i, chave, mais) => E.registrar(o, vaga(o, D[i]), { valor: "transcender", opcoes: { poder: Object.assign({ valor: chave, opcoes: {} }, mais) } });
const id = (i, k) => D[i] + "|" + (k || K);
const zero = R.calcular(agente()).defesa.total;
const def = (o) => R.calcular(o).defesa.total - zero;
const desligar = (o, i, k) => PZ.salvar(o, id(i, k), k || K, { nome: "Couraça", texto: "", efeitos: "desativados" });
const cand = (o, i, k) => E.candidatosParanormais(o, D[i], null).find((c) => c.entrada.chave === (k || K));
const aval = (o, i) => E.estado(o).avaliacoes[o.escolhas.find((r) => r.etapa === D[i]).id];

grupo("Afinidade automática (o padrão): cada aquisição tem a dela");
for (const [n, sem, com] of [[1, 2, 3], [2, 4, 6], [3, 6, 9]]) {
  const o = agente();
  for (let i = 0; i < n; i++) poe(o, i, K);
  const antes = def(o);
  poe(o, 4, "encararAMorte");
  igual(`${n} aquisição(ões): +${sem} sem a afinidade, +${com} com ela`, [antes, def(o)], [sem, com]);
}
{
  const o = agente(); poe(o, 0, K); poe(o, 1, K); poe(o, 3, "encararAMorte");
  const com = (f) => { const c = copia(o); f(c); return def(c); };
  igual("duas: as duas ativas, a 1ª desligada, a 2ª desligada, as duas desligadas", [def(o), com((c) => desligar(c, 0)), com((c) => desligar(c, 1)), com((c) => { desligar(c, 0); desligar(c, 1); })], [6, 3, 3, 0]);
  const c = copia(o); desligar(c, 0); desligar(c, 1); PZ.restaurar(c, id(0)); PZ.restaurar(c, id(1));
  igual("  restauradas: +6", def(c), 6);
  igual("  a 1ª excluída da ficha: +3", com((x) => PZ.excluir(x, id(0), K, "Couraça")), 3);
  igual("  a 2ª tirada da Progressão: +3", com((x) => E.remover(x, x.escolhas[1].id)), 3);
  igual("  personalizada só no nome: continua +6", com((x) => PZ.salvar(x, id(1), K, { nome: "Casca", texto: "", efeitos: "herdados" })), 6);
  poe(o, 4, K);
  igual("uma ocorrência nova depois da afinidade já vem com ela: +9", def(o), 9);
  const tres = [0, 1, 4].map((i) => { const x = copia(o); desligar(x, i); return def(x); });
  igual("  com três, desligar a primeira, a do meio ou a última dá o mesmo: +6", tres, [6, 6, 6]);
}
{
  const o = agente({ afinidade: { elemento: "sangue", nomeOutro: "", adiada: false } }); poe(o, 0, K); poe(o, 1, K); poe(o, 3, "encararAMorte");
  igual("afinidade com outro elemento: só o básico, +4", def(o), 4);
  const semEl = agente({ afinidade: { elemento: "", nomeOutro: "", adiada: false } }); poe(semEl, 0, K); poe(semEl, 1, K); poe(semEl, 3, "encararAMorte");
  igual("sem elemento escolhido: +4", def(semEl), 4);
  const req = poder({ homebrewId: "pp000022-sintetico", requisitoElemento: 2 }).chave;
  const r = agente(); poe(r, 0, req); poe(r, 3, "encararAMorte"); poe(r, 4, req);
  igual("requisito não cumprido na 1ª (Morte 2): nem básico nem afinidade dela", def(r), 0);
}

grupo("Regra opcional ligada: adquirir de novo ou desenvolver uma aquisição");
{
  const base = () => { const o = agente(); OP.definir(o, REGRA, true); poe(o, 3, "encararAMorte"); poe(o, 0, K); return o; };
  const a = base();
  igual("só A: +2", def(a), 2);
  const ab = base(); poe(ab, 1, K, { nova: true });
  igual("A e B: +4", def(ab), 4);
  const au = base(); poe(au, 4, K, { aprimora: id(0) });
  igual("A e o aprimoramento de A: +3", def(au), 3);
  const abu = copia(ab); poe(abu, 4, K, { aprimora: id(0) });
  igual("A, B e o aprimoramento de A: +5", def(abu), 5);
  const todos = copia(abu); poe(todos, 5, K, { aprimora: id(1) });
  igual("A, B e os dois aprimoramentos: +6, com quatro escolhas válidas", [def(todos), todos.escolhas.filter((r) => r.opcoes.poder.valor === K && E.estado(todos).avaliacoes[r.id].valido).length], [6, 4]);

  igual("independência: A desligada deixa +2; restaurada, B desligada deixa +3", [(() => { const c = copia(abu); desligar(c, 0); return def(c); })(), (() => { const c = copia(abu); desligar(c, 0); PZ.restaurar(c, id(0)); desligar(c, 1); return def(c); })()], [2, 3]);
  const c1 = copia(abu); desligar(c1, 4);
  igual("  desligar a escolha que desenvolve tira só o benefício dela: +4", def(c1), 4);
  OP.definir(c1, REGRA, false);
  igual("  e no automático o benefício daquela aquisição continua desligado: +5", def(c1), 5);

  const tres = agente(); OP.definir(tres, REGRA, true); poe(tres, 0, K); poe(tres, 1, K, { nova: true }); poe(tres, 2, K, { nova: true }); poe(tres, 3, "encararAMorte"); poe(tres, 4, K, { aprimora: id(1) });
  igual("três aquisições, desenvolvida só a segunda: +7", def(tres), 7);
  igual("  a marca está só nela", E.estado(tres).adquiridos.filter((x) => x.chave === K && !x.aprimora).map((x) => !!x.desenvolvida), [false, true, false]);
  igual("  desligar a primeira: +5; a segunda: +4; a terceira: +5", [0, 1, 2].map((i) => { const x = copia(tres); desligar(x, i); return def(x); }), [5, 4, 5]);

  const dup = copia(abu); poe(dup, 5, K, { aprimora: id(0) });
  ok("a mesma aquisição não é desenvolvida duas vezes: recusada, com o motivo", !aval(dup, 5).valido && /já foi desenvolvida/.test(aval(dup, 5).motivos.join(" ")) && def(dup) === 5, aval(dup, 5));
  dup.escolhas.find((r) => r.etapa === D[5]).ignorarRequisitos = true;
  igual("  nem com «manter mesmo assim»: continua pendente e +5", [def(dup), E.estado(dup).pendencias.some((p) => p.id === D[5])], [5, true]);

  const rep = cand(abu, 5).repeticoes;
  igual("a Progressão oferece só B para desenvolver, e diz por que A não", [rep.elegiveis.map((x) => x.id), rep.aquisicoes[0].motivo], [[id(1)], "já foi desenvolvida em NEX 75%"]);
  const cheio = copia(ab); poe(cheio, 3, K, { aprimora: id(0) }); poe(cheio, 4, K, { aprimora: id(1) });
  const fim = cand(cheio, 5);
  ok("com todas desenvolvidas, desenvolver não é oferecido e adquirir de novo continua", fim.disponivel && !fim.repeticoes.elegiveis.length && /já foram desenvolvidas/.test(fim.repeticoes.motivo));
  poe(cheio, 5, K, { nova: true });
  igual("  adquirir de novo: +8", def(cheio), 8);
  const cedo = agente(); OP.definir(cedo, REGRA, true); poe(cedo, 0, K);
  ok("antes de NEX 50% não há o que desenvolver, com o motivo", !cand(cedo, 1).repeticoes.elegiveis.length && /ainda não se desenvolveu/.test(cand(cedo, 1).repeticoes.motivo));
  poe(cedo, 1, K, { aprimora: id(0) });
  igual("  e forçada nos dados não vale", [aval(cedo, 1).valido, def(cedo)], [false, 2]);
  cedo.afinidade.elemento = "sangue";
  ok("  com outro elemento, o motivo é o elemento", /Sangue/.test(cand(cedo, 5).repeticoes.motivo));
}

grupo("Ligar e desligar a regra, reabrir, exportar e importar");
{
  const o = agente(); OP.definir(o, REGRA, true); poe(o, 0, K); poe(o, 1, K, { nova: true }); poe(o, 3, "encararAMorte"); poe(o, 4, K, { aprimora: id(0) });
  const escolhas = JSON.stringify(o.escolhas);
  const l = [def(o)];
  [false, true, false, true].forEach((v) => { OP.definir(o, REGRA, v); l.push(def(o)); });
  igual("só A desenvolvida: ligada +5, desligada +6, e de volta", l, [5, 6, 5, 6, 5]);
  igual("  nenhuma escolha mudou", JSON.stringify(o.escolhas) === escolhas, true);
  const ficha = F.normalizarFicha({ tipoFicha: "ordem", nome: "Osso de Teste", ordem: o });
  const volta = V.importado(copia(V.exportar("personagem", ficha)));
  igual("reabrir, exportar e importar mantêm vínculo e conta", [def(R.normalizar(copia(o))), volta.ok && def(volta.dados.ordem), volta.dados.ordem.escolhas.find((r) => r.etapa === D[4]).opcoes.poder.aprimora], [5, 5, id(0)]);
  OP.definir(o, REGRA, false);
  ok("no automático, a escolha guardada avisa que não soma, sem virar problema", aval(o, 4).valido && /já recebe a afinidade sozinha/.test(aval(o, 4).avisos.join(" ")), aval(o, 4).avisos);
  poe(o, 5, K, { nova: true });
  igual("uma aquisição nova vale nos dois modos: +9 no automático, +7 com a regra", [def(o), (OP.definir(o, REGRA, true), def(o))], [9, 7]);
  o.escolhas.reverse();
  igual("a ordem em que as escolhas estão guardadas não muda nada", def(o), 7);
}

grupo("A aquisição sai: a escolha que a desenvolvia espera uma decisão");
{
  const o = agente(); OP.definir(o, REGRA, true); poe(o, 0, K); poe(o, 1, K, { nova: true }); poe(o, 3, "encararAMorte"); poe(o, 4, K, { aprimora: id(0) });
  const trocou = copia(o);
  const imp = E.impacto(trocou, vaga(trocou, D[0]), { valor: "transcender", opcoes: { poder: { valor: "encararAMorte", opcoes: {} } } }, null);
  ok("trocar a aquisição avisa antes que o aprimoramento fica sem ela", imp.invalidados.length === 1 && /Escolha outra aquisição para desenvolver/.test(imp.invalidados[0].motivos.join(" ")), imp.invalidados);
  E.remover(o, o.escolhas[0].id);
  igual("removida A: B continua básica (+2); nada migrou nem virou aquisição", def(o), 2);
  const p = E.estado(o).pendencias.find((x) => x.id === D[4]);
  ok("  a Progressão pede para resolver, dizendo o que era", p && p.situacao === "invalida" && /Couraça de Ossos, NEX 15%/.test(p.motivos.join(" ")) && p.faltam.includes("Aquisição a desenvolver"), p);
  o.escolhas.find((r) => r.etapa === D[4]).ignorarRequisitos = true;
  igual("  «manter mesmo assim» não a faz valer", [def(o), !!E.estado(o).pendencias.find((x) => x.id === D[4])], [2, true]);
  OP.definir(o, REGRA, false);
  igual("  e no automático continua pedindo; B tem a dela (+3)", [def(o), !!E.estado(o).pendencias.find((x) => x.id === D[4])], [3, true]);
  OP.definir(o, REGRA, true);
  poe(o, 4, K, { aprimora: id(1) });
  igual("  apontada para B, por decisão: +3", def(o), 3);
  const volta = agente(); OP.definir(volta, REGRA, true); poe(volta, 3, "encararAMorte"); poe(volta, 4, K, { aprimora: id(0) }); const sem = def(volta); poe(volta, 0, K);
  igual("  a mesma aquisição de volta na mesma etapa religa o vínculo", [sem, def(volta)], [0, 3]);
}

grupo("Fichas antigas e versões do poder");
{
  const o = agente(); OP.definir(o, REGRA, true); poe(o, 0, K); poe(o, 3, "encararAMorte"); poe(o, 4, K);
  igual("duas escolhas antigas de um poder já repetível continuam duas aquisições: +4", def(o), 4);
  ok("  e a Progressão avisa que dá para dizer outra coisa, sem travar", aval(o, 4).valido && /Se a ideia era desenvolver a afinidade/.test(aval(o, 4).avisos.join(" ")), aval(o, 4));
  poe(o, 4, K, { nova: true });
  igual("  dito que é nova, o aviso sai", aval(o, 4).avisos, []);
  /* O poder não se repetia, foi escolhido duas vezes (a 2ª é afinidade) e a versão nova dele se repete. */
  for (const automatica of [true, false]) {
    const antiga = poder({ homebrewId: "pp000023-sintetico", repetivel: false });
    const nova = H.normalizarPoder(Object.assign(copia(bruto), { homebrewId: "pp000023-sintetico", repetivel: true }));
    const f = agente(); OP.definir(f, REGRA, !automatica); poe(f, 0, antiga.chave); poe(f, 3, "encararAMorte"); poe(f, 4, antiga.chave);
    const antes = def(f);
    H.atualizarVersao(f, { tipo: "poder", chave: antiga.chave, def: nova });
    igual(`a versão nova passa a se repetir (${automatica ? "automática" : "regra ligada"}): a 2ª escolha continua sendo a afinidade da 1ª`, [antes, def(f), f.escolhas.find((r) => r.etapa === D[4]).opcoes.poder.aprimora], [3, 3, id(0, nova.chave)]);
  }
  /* A Couraça importada que ganha a etapa dela numa reconstrução. */
  const imp = agente({ importacao: { sistema: "cris", marco: { modo: "nex", nex: 50, degrau: 10 }, aquisicoes: [{ ref: "p1", chave: K, tipo: "paranormal", nome: "Couraça de Ossos", representacao: "importada", opcoes: {} }] } });
  OP.definir(imp, REGRA, true); poe(imp, 4, K, { aprimora: "importacao.p1" });
  igual("desenvolver uma aquisição importada: +3", def(imp), 3);
  const rec = E.reconstruirVaga(imp, D[0], { valor: "transcender", opcoes: { poder: { valor: K, opcoes: {} } } }, { aquisicoes: ["p1"], procedencia: "reconstrucao" }, {});
  igual("  reconstruída a etapa dela, o vínculo acompanha a mesma aquisição", [rec.ok, def(imp), aval(imp, 4).valido], [true, 3, true]);
}

grupo("Extras, opções e os outros tipos de repetição");
{
  const o = agente(); OP.definir(o, REGRA, true); poe(o, 0, K); poe(o, 3, "encararAMorte");
  const x = E.gravarExtra(o, { ref: "xt1", tipo: "poder", chave: K, opcoes: {}, nova: true });
  igual("uma aquisição extra é independente: +4", [def(o), x.nova], [4, true]);
  poe(o, 4, K, { aprimora: "extra:xt1|" + K });
  igual("  sem etapa conhecida ela conta no fim, e a escolha de NEX 75% não a alcança", [def(o), aval(o, 4).valido], [4, false]);
  E.gravarExtra(o, { ref: "xt1", tipo: "poder", chave: K, opcoes: {}, nova: true, quando: { degrau: 8 } });
  igual("  com a etapa dita, pode ser desenvolvida: +5", [def(o), aval(o, 4).valido], [5, true]);
  const comPericia = poder({ homebrewId: "pp000024-sintetico", escolhaHb: { modo: "bonus", valor: 2 } }).chave;
  const q = agente(); OP.definir(q, REGRA, true); poe(q, 0, comPericia, { opcoes: { pericia: "atletismo" } }); poe(q, 1, comPericia, { opcoes: { pericia: "furtividade" }, nova: true }); poe(q, 3, "encararAMorte");
  igual("com escolha de perícia, cada ocorrência se identifica pela dela", cand(q, 4, comPericia).repeticoes.aquisicoes.map((a) => a.detalhe), ["Atletismo", "Furtividade"]);
  poe(q, 4, comPericia, { aprimora: id(1, comPericia) });
  ok("  e desenvolver não pede a perícia de novo", aval(q, 4).valido && aval(q, 4).completo && def(q) === 5, aval(q, 4));
  const semRep = poder({ homebrewId: "pp000025-sintetico", repetivel: false }).chave;
  const n = agente(); poe(n, 0, semRep); poe(n, 3, "encararAMorte"); poe(n, 4, semRep);
  const dois = [def(n), (OP.definir(n, REGRA, true), def(n))];
  igual("poder que não se repete, escolhido duas vezes numa ficha antiga: +3 nos dois modos, sem dobrar o básico", dois, [3, 3]);
  ok("  e ele não entra na pergunta nova", cand(n, 5, semRep).repeticoes === null);
}

/* ---------- a definição do poder muda, a natureza da escolha não ---------- */
const HB = "pp000031-sintetico";
const versao = (mais) => H.normalizarPoder(Object.assign(copia(bruto), { homebrewId: HB }, mais));
const REP = versao({}), NAO = versao({ repetivel: false });
const chaveAtual = (o) => Object.keys(o.homebrew.poderes)[0];
const mudar = (o, d) => { H.atualizarVersao(o, { tipo: "poder", chave: chaveAtual(o), def: d }); const n = R.normalizar(copia(o)); Object.keys(o).forEach((k) => delete o[k]); Object.assign(o, n); };
const com = (d, regra) => { P.registrarParanormalHomebrew(d); const o = agente({ homebrew: { poderes: { [d.chave]: d } } }); OP.definir(o, REGRA, regra); return o; };
const escolha = (o, i) => o.escolhas.find((r) => r.etapa === D[i]).opcoes.poder;
const natureza = (o, i) => { const v = escolha(o, i); return [v.nova ? "nova" : "", v.aprimora ? "aprimora " + v.aprimora.split(".")[0] : "", v.duvida ? "duvida" : ""].filter(Boolean).join("+") || "—"; };
const pendente = (o, i) => !!E.estado(o).pendencias.find((x) => x.id === D[i]);
const regra = (o, v) => { OP.definir(o, REGRA, v); return def(o); };

grupo("Exemplo B: repetível → não repetível → repetível preserva as aquisições independentes");
for (const declarada of [true, false]) {
  const o = com(REP, true); poe(o, 0, REP.chave); poe(o, 3, "encararAMorte"); poe(o, 4, REP.chave, declarada ? { nova: true } : {});
  igual(`A e B (${declarada ? "B declarada nova" : "de antes de existir a pergunta"}): +4`, def(o), 4);
  mudar(o, NAO);
  const av = aval(o, 4);
  ok("  não repetível: B continua guardada como aquisição e a Progressão mostra a incompatibilidade", natureza(o, 4) === "nova" && pendente(o, 4) && !av.valido && /mais uma aquisição/.test(av.motivos.join(" ")) && /volta a valer se o poder voltar a se repetir/.test(av.motivos.join(" ")), [natureza(o, 4), av]);
  igual("  sem conversão: só A está valendo (+2), e uma está à espera", [def(o), E.independentesParadas(o, NAO.chave)], [2, 1]);
  mudar(o, REP);
  igual("  de volta: +4, sem pendência", [def(o), pendente(o, 4), natureza(o, 4)], [4, false, "nova"]);
  const ficha = F.normalizarFicha({ tipoFicha: "ordem", nome: "Osso de Teste", ordem: copia(o) });
  const volta = V.importado(copia(V.exportar("personagem", ficha)));
  igual("  salvar, reabrir, exportar e importar: +4", [def(R.normalizar(copia(o))), def(ficha.ordem), def(volta.dados.ordem)], [4, 4, 4]);
  igual("  regra desligada +6, ligada +4, sem nada mudar nas escolhas", (() => { const t = JSON.stringify(o.escolhas); return [regra(o, false), regra(o, true), JSON.stringify(o.escolhas) === t]; })(), [6, 4, true]);
}
{
  const o = com(REP, true); poe(o, 0, REP.chave); poe(o, 3, "encararAMorte"); poe(o, 4, REP.chave, { nova: true }); poe(o, 5, REP.chave, { nova: true });
  const t = JSON.stringify(o.escolhas); let l = [];
  for (let i = 0; i < 5; i++) { mudar(o, NAO); l.push(def(o)); mudar(o, REP); l.push(def(o)); }
  igual("cinco idas e voltas: sempre o mesmo resultado", l, [2, 6, 2, 6, 2, 6, 2, 6, 2, 6]);
  igual("  e, depois da primeira (que escreve a natureza de A), nenhuma conversão", JSON.stringify(o.escolhas), t.replace('{"valor":"' + REP.chave + '","opcoes":{}}', '{"valor":"' + REP.chave + '","opcoes":{},"nova":true}'));
  const a = com(REP, false); [0, 1, 4].forEach((i) => poe(a, i, REP.chave, i ? { nova: true } : {})); poe(a, 3, "encararAMorte");
  const s = [def(a)]; mudar(a, NAO); s.push(def(a)); mudar(a, REP); s.push(def(a));
  igual("no automático, três independentes: +9, +3 enquanto não se repete, +9", s, [9, 3, 9]);
}

grupo("Exemplo C: a segunda escolha legítima continua sendo o aprimoramento");
{
  const o = com(NAO, true); poe(o, 0, NAO.chave); poe(o, 3, "encararAMorte"); poe(o, 4, NAO.chave);
  igual("não repetível, B desenvolveu A: +3", def(o), 3);
  mudar(o, REP);
  igual("  passa a se repetir: +3, B presa a A", [def(o), natureza(o, 4)], [3, "aprimora d3"]);
  poe(o, 5, REP.chave, { nova: true });
  igual("  nova C independente: +5 com a regra, +6 no automático, +5 de volta", [def(o), regra(o, false), regra(o, true)], [5, 6, 5]);
  mudar(o, NAO); igual("  deixa de se repetir: A e o aprimoramento valem, C espera", [def(o), pendente(o, 4), pendente(o, 5)], [3, false, true]);
  mudar(o, REP); igual("  e volta: +5, cada uma com a natureza dela", [def(o), natureza(o, 4), natureza(o, 5)], [5, "aprimora d3", "nova"]);

  const p = com(NAO, true); poe(p, 0, NAO.chave); poe(p, 3, "encararAMorte"); poe(p, 4, NAO.chave);
  p.afinidade.elemento = "sangue"; mudar(p, REP);
  igual("segunda escolha que não estava valendo (a afinidade mudou de elemento) não vira aquisição", [natureza(p, 4), def(p), pendente(p, 4)], ["aprimora d3", 2, true]);
  p.afinidade.elemento = "morte"; igual("  e volta a valer com o elemento", def(p), 3);
}

grupo("Exemplo D: identidade, efeitos desativados e atualização só de descrição");
{
  const monta = () => { const o = com(REP, true); poe(o, 0, REP.chave); poe(o, 1, REP.chave, { nova: true }); poe(o, 2, REP.chave, { nova: true }); poe(o, 3, "encararAMorte"); poe(o, 4, REP.chave, { aprimora: id(1, REP.chave) }); desligar(o, 0, REP.chave); PZ.salvar(o, id(2, REP.chave), REP.chave, { nome: "Casca da Costela", texto: "", efeitos: "herdados" }); return o; };
  const o = monta();
  igual("A desligada, B desenvolvida, C básica: +5; automático +6; de volta +5", [def(o), regra(o, false), regra(o, true)], [5, 6, 5]);
  const texto = versao({ resumo: "Ossos cobrem a pele inteira." }), k = texto.chave;
  mudar(o, texto);
  const donos = () => o.personalizacoes.map((x) => [x.aquisicao, x.efeitos, x.nome]);
  igual("  só a descrição mudou: chave nova, mesmos resultados, vínculos e personalizações", [k !== REP.chave, def(o), escolha(o, 4).aprimora, donos()], [true, 5, id(1, k), [[id(0, k), "desativados", "Couraça"], [id(2, k), "herdados", "Casca da Costela"]]]);
  igual("  reaberta: igual", [def(R.normalizar(copia(o))), regra(o, false), regra(o, true)], [5, 6, 5]);
  mudar(o, NAO); mudar(o, REP);
  igual("  passando por não repetível e voltando: igual", [def(o), donos().map((x) => x[0]), escolha(o, 4).aprimora, [0, 1, 2, 4].map((i) => pendente(o, i))], [5, [id(0, REP.chave), id(2, REP.chave)], id(1, REP.chave), [false, false, false, false]]);
  mudar(o, versao({ efeitos: [{ tipo: "defesa", valor: 3 }], efeitosAfinidade: [{ tipo: "defesa", valor: 2 }] }));
  igual("valores novos valem só nas ocorrências ativas: B 3+2, C 3", [def(o), regra(o, false), regra(o, true)], [8, 10, 8]);
  mudar(o, REP); mudar(o, NAO); igual("a desligada não contamina: não repetível com A desligada dá 0, e B, C e o aprimoramento esperam", [def(o), [1, 2, 4].map((i) => pendente(o, i)), /guardada sem valer/.test(aval(o, 4).motivos.join(" "))], [0, [true, true, true], true]);
  PZ.restaurar(o, id(0, NAO.chave)); desligar(o, 1, NAO.chave);
  igual("  desligar a parada não tira a afinidade de A no automático", regra(o, false), 3);
  const r = monta(); E.remover(r, r.escolhas.find((x) => x.etapa === D[1]).id);
  igual("removida a aquisição desenvolvida: o vínculo espera, sem migrar para C", [def(r), pendente(r, 4), escolha(r, 4).aprimora], [2, true, id(1, REP.chave)]);
  mudar(r, NAO); mudar(r, REP); igual("  nem depois do ciclo de versões", [def(r), pendente(r, 4), escolha(r, 4).aprimora], [2, true, id(1, REP.chave)]);
}

grupo("Decisões tomadas no meio do caminho");
{
  const o = com(REP, true); poe(o, 0, REP.chave); poe(o, 3, "encararAMorte"); poe(o, 4, REP.chave, { nova: true }); mudar(o, NAO);
  const mantida = copia(o); mantida.escolhas.find((r) => r.etapa === D[4]).ignorarRequisitos = true;
  igual("«manter mesmo assim»: vale como aquisição (+4), nos dois modos com a afinidade de cada uma", [def(mantida), pendente(mantida, 4), regra(mantida, false), regra(mantida, true)], [4, false, 6, 4]);
  mudar(mantida, REP); igual("  de volta: +4", def(mantida), 4);
  poe(o, 4, NAO.chave, { aprimora: id(0, NAO.chave) });
  igual("convertida em desenvolvimento, por decisão: +3", [def(o), natureza(o, 4)], [3, "aprimora d3"]);
  mudar(o, REP); igual("  de volta a repetível, a decisão fica", [def(o), natureza(o, 4)], [3, "aprimora d3"]);
  const x = com(REP, true); poe(x, 0, REP.chave); poe(x, 3, "encararAMorte"); E.gravarExtra(x, { ref: "xt9", tipo: "poder", chave: REP.chave, opcoes: {}, nova: true, quando: { degrau: 8 } });
  const l = [def(x)]; mudar(x, NAO); l.push(def(x)); mudar(x, REP); l.push(def(x));
  igual("aquisição extra: o mesmo ciclo", [l, x.extras[0].nova, x.extras[0].aprimora], [[4, 2, 4], true, undefined]);
}

grupo("Fichas já gravadas com as duas naturezas");
{
  const o = com(REP, true); poe(o, 0, REP.chave); poe(o, 3, "encararAMorte"); poe(o, 4, REP.chave, { nova: true });
  escolha(o, 4).aprimora = id(0, REP.chave);
  const a = R.normalizar(copia(o));
  igual("a conversão indevida se desfaz: é a aquisição que a pessoa escolheu", [natureza(a, 4), def(a), regra(a, false), regra(a, true)], ["nova", 4, 6, 4]);
  igual("  abrir de novo não muda mais nada", JSON.stringify(R.normalizar(copia(a)).escolhas), JSON.stringify(a.escolhas));
  const d = copia(o); d.escolhas.find((r) => r.etapa === D[4]).nome += " (desenvolver a afinidade)";
  const b = R.normalizar(d);
  ok("quando o nome guardado diz o contrário, vira pergunta, sem somar nem perder o alvo", natureza(b, 4) === "duvida" && def(b) === 2 && pendente(b, 4) && /diga qual das duas/.test(aval(b, 4).motivos.join(" ")) && escolha(b, 4).duvida === id(0, REP.chave), [natureza(b, 4), def(b), aval(b, 4)]);
  b.escolhas.find((r) => r.etapa === D[4]).ignorarRequisitos = true;
  ok("  «manter mesmo assim» não responde por ela", pendente(b, 4) && def(b) === 2);
  mudar(b, NAO); mudar(b, REP); igual("  e o ciclo de versões não decide por ela", [natureza(b, 4), escolha(b, 4).duvida], ["duvida", id(0, REP.chave)]);
  b.escolhas.find((r) => r.etapa === D[4]).ignorarRequisitos = false;
  const x = R.normalizar(Object.assign(copia(com(REP, true)), { extras: [{ ref: "xt1", tipo: "poder", chave: REP.chave, opcoes: {}, nome: "Couraça de Ossos", nova: true, aprimora: id(0, REP.chave) }] }));
  igual("  num extra, a mesma recuperação", [x.extras[0].nova, x.extras[0].aprimora], [true, undefined]);
  globalThis.fichaEmDuvida = b;
}

grupo("A janela da Progressão, pelos controles reais");
{
  const janela = () => doc.querySelectorAll(".r-fundo").filter((x) => !x.classList.contains("r-fundo--saindo")).map((x) => x.querySelector(".r-modal")).pop();
  const foco = (f) => janela().querySelectorAll("[data-foco]").find((x) => x.dataset.foco === f);
  const marcar = (f) => { const x = foco(f); x.checked = true; x.dispatchEvent({ type: "change", target: x }); };
  const botao = (t) => janela().querySelectorAll("button").find((b) => b.textContent.trim() === t);
  const cartao = (nome) => janela().querySelectorAll(".escolha-cartao").find((b) => b.querySelector(".criacao-opcao__nome").textContent === nome);
  /* Transcender, o filtro no Homebrew e a Couraça. */
  const pegar = () => { clicar(cartao("Transcender")); escolher(janela().querySelectorAll('[data-foco="filtro-livro"]').pop(), RAMAOrdemCatalogo.LIVRO_HOMEBREW); clicar(cartao("Couraça de Ossos")); };
  const abrir = (o, i) => ES.abrir({ ordem: o, contexto: {}, rituais: [], vagaId: D[i], aoRegistrar() {} });
  const o = agente({ homebrew: { poderes: { [K]: poder({}) } } }); OP.definir(o, REGRA, true); poe(o, 0, K); poe(o, 1, K, { nova: true }); poe(o, 2, K, { nova: true }); poe(o, 3, "encararAMorte");
  PZ.salvar(o, id(2), K, { nome: "Casca da Costela", texto: "", efeitos: "herdados" });
  abrir(o, 4);
  pegar();
  ok("com três aquisições, a janela pergunta o que a escolha faz, e começa em adquirir", foco("repetir-nova").checked && !foco("repetir-desenvolver").checked && !foco("repetir-desenvolver").disabled);
  marcar("repetir-desenvolver");
  const texto = janela().textContent;
  ok("  desenvolver lista as três, com etapa e nome próprio", /Couraça de Ossos \(NEX 15%\)/.test(texto) && /Couraça de Ossos \(NEX 30%\)/.test(texto) && /Casca da Costela \(NEX 45%\)/.test(texto), texto.slice(-900));
  marcar("repetir-" + id(1));
  clicar(botao("Confirmar"));
  const g = o.escolhas.find((r) => r.etapa === D[4]).opcoes.poder;
  igual("  confirmado: a segunda, e só ela", [g.aprimora, g.nova === undefined, def(o)], [id(1), true, 7]);
  abrir(o, 5);
  pegar(); marcar("repetir-desenvolver");
  ok("na escolha seguinte, a já desenvolvida aparece impedida, com o motivo", foco("repetir-" + id(1)).disabled && /já foi desenvolvida em NEX 75%/.test(janela().textContent));
  marcar("repetir-nova"); clicar(botao("Confirmar"));
  igual("  adquirir de novo: mais uma aquisição, +9", [o.escolhas.find((r) => r.etapa === D[5]).opcoes.poder.nova, def(o)], [true, 9]);
  E.remover(o, o.escolhas.find((r) => r.etapa === D[1]).id);
  abrir(o, 4);
  ok("removida a aquisição, a janela abre em desenvolver, sem nenhuma marcada, e não deixa confirmar", foco("repetir-desenvolver").checked && !foco("repetir-" + id(0)).checked && botao("Trocar escolha").disabled && /não está mais na ficha/.test(janela().textContent));
  marcar("repetir-" + id(0)); clicar(botao("Trocar escolha"));
  igual("  escolhida outra, vale para ela", [o.escolhas.find((r) => r.etapa === D[4]).opcoes.poder.aprimora, aval(o, 4).valido], [id(0), true]);
  const auto = agente(); poe(auto, 0, K); poe(auto, 3, "encararAMorte");
  abrir(auto, 4); pegar();
  ok("com a afinidade automática não há pergunta, só a explicação", !foco("repetir-nova") && /mais uma aquisição/.test(janela().textContent));
  const b = globalThis.fichaEmDuvida, B4 = () => b.escolhas.find((r) => r.etapa === D[4]).opcoes.poder;
  abrir(b, 4);
  ok("escolha em dúvida: a janela pergunta, sem nada marcado, e não confirma", !foco("repetir-nova").checked && !foco("repetir-desenvolver").checked && /das duas formas/.test(janela().textContent) && botao("Trocar escolha").disabled, janela().textContent.slice(-700));
  marcar("repetir-nova"); clicar(botao("Trocar escolha"));
  igual("  respondida: aquisição, +4, sem sobra", [B4(), def(b)], [{ valor: REP.chave, opcoes: {}, nova: true }, 4]);
  const inc = com(REP, true); poe(inc, 0, REP.chave); poe(inc, 3, "encararAMorte"); poe(inc, 4, REP.chave, { nova: true }); mudar(inc, NAO);
  abrir(inc, 4);
  ok("incompatível: a janela oferece continuar separada ou desenvolver a que a ficha já tem", foco("repetir-nova").checked && /Continuar como aquisição separada/.test(janela().textContent) && !foco("repetir-desenvolver").disabled, janela().textContent.slice(-900));
  marcar("repetir-desenvolver"); clicar(botao("Trocar escolha"));
  igual("  converter é uma decisão, e fica", [natureza(inc, 4), def(inc), (mudar(inc, REP), def(inc))], ["aprimora d3", 3, 3]);
}

console.log(`\n${passaram} passaram, ${falharam} falharam`);
if (falharam) Deno.exit(1);
