/* =====================================================================
   R.A.M.A. — testes: a organização de Personagens inteira, ou por terminar
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-organizacao-integridade.js
       deno run --allow-read testes/executar-organizacao-integridade.js --servico-avancado

   O backend de verdade no Apps Script simulado, com a execução encerrada em
   CADA gravação de cada operação (planilha e flush), com e
   sem o buffer perdido; a recuperação por outra sessão, também ela
   encerrada; e a tela de verdade (js/personagens-icones.js) em dois
   aparelhos contra esse mesmo backend. Confere a resposta das APIs e as
   linhas cruas das duas abas. Dados sintéticos.

   O que isto NÃO prova: o simulador imita as garantias documentadas do
   Google, não as mede.
   ===================================================================== */

import { instalar } from "./dom-minimo.js";
import { instalarAmbiente, chamar } from "./apps-script-simulado.js";

const escrever = console.log.bind(console);
const doc = instalar(globalThis);
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const ambiente = instalarAmbiente(globalThis);
async function carregar(c) { try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { escrever(`Falhou ao carregar ${c}: ${e.message}`); Deno.exit(1); } }
for (const c of ["Dados", "Codigo", "Campanhas", "Sistemas", "Ordem", "Universal", "Feedback", "Oblivio", "Vampiro", "Goblins", "Brutal", "HoraDeAventura", "Tormenta20Dados", "Tormenta20", "Ordem2", "HomebrewPacotes", "HomebrewBiblioteca", "Admin"]) await carregar("backend/" + c + ".gs");
for (const c of ["js/config.js", "js/util.js", "js/ui.js", "js/sistemas.js", "js/personagens-organizacao.js", "js/ordem-manual.js", "js/personagens-icones.js"]) await carregar(c);
ambiente.propriedades.set("RAMA_ITERACOES", "50");

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { escrever(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; escrever(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; escrever(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  igual(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const M = globalThis.RAMAOrdemManual, COM_SERVICO = Deno.args.includes("--servico-avancado");
const espera = (ms) => new Promise((r) => setTimeout(r, ms || 5));
let nOp = 0;
const op = () => "op-integ-" + String(++nOp).padStart(5, "0");

/* ---------- o cenário do pedido ---------- */

const PESSOAS = ["Íris", "Otto", "Luna", "Caio", "Bento", "Aurora", "Dante", "Sofia"];
const BASE = "Íris | Campanha A | Otto | Luna | Campanha B | Caio :: Campanha A=Bento,Aurora Campanha B=Dante,Sofia";
const linhasDe = (aba) => ambiente.planilha.getSheetByName(aba).linhas.slice(1);

/* A preparação é cara (contas, fichas, pastas): feita uma vez, e cada caso
   parte de uma cópia da planilha, das propriedades e de um cache vazio. */
function fotografar() { return { folhas: ambiente.planilha.folhas.map((f) => [f, f.linhas.map((l) => l.slice()), f.maxLinhas]), props: [...ambiente.propriedades] }; }
function restaurar(f) {
  ambiente.removerGanchos(); ambiente.novaExecucao();
  f.folhas.forEach(([folha, linhas, max]) => { folha.linhas = linhas.map((l) => l.slice()); folha.maxLinhas = max; });
  ambiente.propriedades.clear(); f.props.forEach(([k, v]) => ambiente.propriedades.set(k, v));
  ambiente.cache.clear();
}

ambiente.limpar();
globalThis.setupRama(); globalThis.gerarPepper();
if (COM_SERVICO) ambiente.servicoAvancado.ligar();
for (const u of ["ana", "beto"]) globalThis.criarUsuario(u, u, "senha-de-teste");
const entrar = (u) => { const r = chamar(globalThis, { acao: "login", usuario: u, senha: "senha-de-teste" }); return (corpo) => { ambiente.novaExecucao(); return chamar(globalThis, Object.assign({ token: r.token }, corpo)); }; };
const A = entrar("ana"), B = entrar("beto"), id = {}, nomes = {};
/* Cada execução é uma requisição: a que morreu não atravessa para a próxima. */
const nova = (F, nome) => { id[nome] = F({ acao: "criar_personagem", dados: { nome, tipoFicha: "universal", atributos: [], status: [] } }).dados.id; nomes[id[nome]] = nome; return id[nome]; };
PESSOAS.forEach((n) => nova(A, n));
["Campanha A", "Campanha B"].forEach((n) => { id[n] = A({ acao: "criar_pasta", nome: n }).dados.id; nomes[id[n]] = n; });
/* Vizinhos de aba: outra conta, com pasta e ordem, e a biblioteca da ana. */
["Alheio 1", "Alheio 2"].forEach((n) => nova(B, n));
id["Pasta alheia"] = B({ acao: "criar_pasta", nome: "Pasta alheia" }).dados.id;
B({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "c:" + id["Alheio 1"], de: null, para: id["Pasta alheia"] }, operacaoId: op() });
const pastaHb = A({ acao: "criar_pasta_homebrew", nome: "Da biblioteca" }).dados.id;
const hb = A({ acao: "salvar_homebrew", tipo: "item", dados: { nome: "Lanterna sintética" }, operacaoId: op() });
const hbId = hb.dados && (hb.dados.id || hb.dados.homebrewId);
A({ acao: "mover_homebrew", homebrewId: hbId, pastaId: pastaHb });

const SEM_ORDEM = fotografar();
const ch = (n) => n ? (id[n] && /^Campanha/.test(n) ? "p:" : "c:") + id[n] : null, pa = (n) => n ? id[n] : null;
const mover = (item, de, para, antes, depois, lugar) => { const p = { tipo: "mover", item: ch(item), de: pa(de), para: pa(para), antes: ch(antes), depois: ch(depois) }; if (lugar) p.lugar = lugar; return p; };
const pedir = (pedido, extra, F) => (F || A)(Object.assign({ acao: "organizar_personagens", pedido, operacaoId: op() }, extra || {}));
[["Bento", "Campanha A"], ["Aurora", "Campanha A"], ["Dante", "Campanha B"], ["Sofia", "Campanha B"]].forEach(([p, q]) => pedir(mover(p, null, q)));
["Íris", "Campanha A", "Otto", "Luna", "Campanha B", "Caio"].forEach((n) => pedir(mover(n, null, null)));
const PRONTO = fotografar();

function descrever(pastas, personagens) {
  pastas.forEach((p) => { nomes[p.id] = p.nome; });
  const s = M.sequencia({ pastas, personagens }), f = (k) => nomes[k.slice(2)];
  return s.raiz.map(f).join(" | ") + " :: " + Object.keys(s.dentro).map((k) => nomes[k] + "=" + s.dentro[k].map(f).join(",")).sort().join(" ");
}
const listar = (F) => (F || A)({ acao: "listar_personagens" });
const ver = (F) => { const l = listar(F); return descrever(l.organizacao.pastas, l.dados); };
/* O mesmo, direto das linhas, sem o backend: é o que está mesmo gravado. */
const idDaAna = linhasDe("PERSONAGENS").find((l) => l[0] === id["Íris"])[1];
function cru() {
  const pastas = linhasDe("PASTAS").filter((l) => l[1] === idDaAna && !String(l[0]).startsWith("hb-")).map((l) => ({ id: l[0], nome: l[2], criadoEm: l[4], posicao: l[6] }));
  const c = ambiente.planilha.getSheetByName("PERSONAGENS").linhas[0], datas = {}, vivos = [];
  linhasDe("PERSONAGENS").filter((l) => l[1] === idDaAna).forEach((l) => { vivos.push(l[0]); datas[l[0]] = { criadoEm: l[c.indexOf("criadoEm")], atualizadoEm: l[c.indexOf("atualizadoEm")] }; });
  const linhas = linhasDe("PERSONAGENS_ORGANIZACAO").filter((l) => vivos.includes(l[0]));
  return {
    ordem: descrever(pastas, linhas.map((l) => ({ id: l[0], pastaId: l[3], posicao: l[5], ...datas[l[0]] }))),
    orfaos: linhas.filter((l) => l[3] && !pastas.some((p) => p.id === l[3])).length,
    repetidos: linhas.length - new Set(linhas.map((l) => l[0])).size, linhas: linhas.length, comPosicao: linhas.filter((l) => l[5] !== "" && l[5] !== undefined).length,
  };
}
const alheias = () => JSON.stringify([linhasDe("PASTAS").filter((l) => l[1] !== idDaAna || String(l[0]).startsWith("hb-")), linhasDe("PERSONAGENS_ORGANIZACAO").filter((l) => l[1] !== idDaAna || l[2] === "homebrew")]);
const fichas = () => JSON.stringify([linhasDe("PERSONAGENS"), linhasDe("PERSONAGENS_BLOCOS")]);
/* A linha da conta (ORGANIZACAO_CONTAS) e a operação por terminar nela. */
const CAMPOS = ambiente.planilha.getSheetByName("ORGANIZACAO_CONTAS").linhas[0];
const conta = () => { const l = linhasDe("ORGANIZACAO_CONTAS").find((x) => x[0] === "personagens:" + idDaAna); return l ? Object.fromEntries(CAMPOS.map((c, i) => [c, l[i]])) : null; };
const pendente = () => !!(conta() || {}).operacao;

t.grupo("O cenário");
t.igual("a organização do pedido", ver(), BASE);
t.ok("há linhas de outra conta e da biblioteca nas mesmas abas", linhasDe("PERSONAGENS_ORGANIZACAO").some((l) => l[2] === "homebrew") && linhasDe("PERSONAGENS_ORGANIZACAO").some((l) => l[1] !== idDaAna && l[3]));

/* ---------- a execução encerrada em cada gravação ---------- */

/* Aperta os números para que só renumerar o lugar resolva. */
function semFolga() {
  const f = ambiente.planilha.getSheetByName("PERSONAGENS_ORGANIZACAO"), p = ambiente.planilha.getSheetByName("PASTAS");
  ["Íris", "Campanha A", "Otto", "Luna", "Campanha B", "Caio"].forEach((n, i) => { const l = f.linhas.find((x) => x[0] === id[n]); if (l) l[5] = i + 1; else p.linhas.find((x) => x[0] === id[n])[6] = i + 1; });
}
const VISTA = ["c:" + id["Íris"], "p:" + id["Campanha B"], "c:" + id.Otto, "p:" + id["Campanha A"]].concat(["Luna", "Caio", "Sofia", "Dante", "Aurora", "Bento"].map(ch));
const OPERACOES = [
  ["A · excluir pasta com personagens", PRONTO, { tipo: "excluir_pasta", pastaId: id["Campanha A"] }, "Íris | Bento | Aurora | Otto | Luna | Campanha B | Caio :: Campanha B=Dante,Sofia"],
  ["B · criar pasta por sobreposição", PRONTO, { tipo: "juntar", alvo: ch("Íris"), item: ch("Caio"), de: null, nome: "Investigadores" }, "Investigadores | Campanha A | Otto | Luna | Campanha B :: Campanha A=Bento,Aurora Campanha B=Dante,Sofia Investigadores=Íris,Caio"],
  ["transferir entre pastas", PRONTO, mover("Aurora", "Campanha A", "Campanha B", "Sofia", "Dante", "entre"), "Íris | Campanha A | Otto | Luna | Campanha B | Caio :: Campanha A=Bento Campanha B=Dante,Aurora,Sofia"],
  ["retirar para a tela inicial", PRONTO, mover("Aurora", "Campanha A", null, "Campanha A", "Íris", "entre"), "Íris | Aurora | Campanha A | Otto | Luna | Campanha B | Caio :: Campanha A=Bento Campanha B=Dante,Sofia"],
  ["reordenar", PRONTO, mover("Otto", null, null, "Íris", null, "inicio"), "Otto | Íris | Campanha A | Luna | Campanha B | Caio :: Campanha A=Bento,Aurora Campanha B=Dante,Sofia"],
  ["reordenar renumerando pastas e personagens", PRONTO, mover("Caio", null, null, "Campanha A", "Íris", "entre"), "Íris | Caio | Campanha A | Otto | Luna | Campanha B :: Campanha A=Bento,Aurora Campanha B=Dante,Sofia", semFolga],
  ["N · fixar a primeira ordem", SEM_ORDEM, { tipo: "fixar" }, null, null, VISTA],
  ["N · primeiro gesto numa conta sem ordem", SEM_ORDEM, mover("Caio", null, null, "Íris", null, "inicio"), null, null, VISTA],
  ["excluir pasta pelas Abas, sem ordem manual", SEM_ORDEM, null, null, () => { ["Bento", "Aurora"].forEach((n) => A({ acao: "mover_personagem", personagemId: id[n], pastaId: id["Campanha A"] })); }, null, { acao: "excluir_pasta", pastaId: id["Campanha A"] }],
];

for (const [nome, partida, pedido, esperado, antesDe, vista, corpoDireto] of OPERACOES) {
  t.grupo(`Encerrada no meio · ${nome}`);
  const corpo = corpoDireto || Object.assign({ acao: "organizar_personagens", pedido, operacaoId: op() }, vista ? { vista } : {});
  const montar = () => { restaurar(partida); if (antesDe) antesDe(); };
  montar();
  const inicio = ver(), foraAntes = alheias(), fichaAntes = fichas(), eraSemOrdem = cru().comPosicao === 0;
  /* Quantas gravações ela faz, e aonde chega. */
  montar();
  const contaEscritas = ambiente.contador; contaEscritas.zerar();
  const flushes = ambiente.flush.vezes, r0 = A(corpo);
  const N = contaEscritas.setValues + contaEscritas.appendRow + contaEscritas.deleteRow + contaEscritas.propriedadesSet + ambiente.flush.vezes - flushes;
  const fim = ver(), cruFim = cru();
  t.ok(`sem interrupção: ${N} gravações, e o resultado inteiro`, r0.ok && (!esperado || fim === esperado) && fim !== inicio && cruFim.ordem === fim && !cruFim.orfaos, `${JSON.stringify(r0.erro)} ${fim}`);

  const ruins = [], recuperou = { antes: 0, depois: 0 }, duplas = [];
  for (const perderBuffer of [false, true]) {
    for (let k = 1; k <= N; k++) {
      montar();
      ambiente.matarEm({ escritas: true, vez: k, perderBuffer });
      A(corpo);
      const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); ambiente.cache.clear();
      const onde = `gravação ${k}${perderBuffer ? ", buffer perdido" : ""}`;
      if (!morreu) ruins.push(`${onde}: não morreu`);
      /* Outra sessão, noutro aparelho: a listagem já mostra um dos dois
         estados inteiros, e as linhas dizem o mesmo. */
      const F = entrar("ana"), visto = ver(F), c = cru();
      if (visto !== inicio && visto !== fim) ruins.push(`${onde}: ${visto}`);
      if (c.ordem !== visto || c.orfaos || c.repetidos || c.linhas !== 8 || pendente()) ruins.push(`${onde}, cru: ${JSON.stringify(c)}`);
      if (nome.startsWith("N") && ![0, 8].includes(c.comPosicao)) ruins.push(`${onde}: ordem parcial (${c.comPosicao})`);
      recuperou[visto === fim ? "depois" : "antes"]++;
      /* E o mesmo pedido de novo chega ao fim uma vez só. */
      const r = F(corpo), c2 = cru();
      if ((!r.ok && !(corpoDireto && r.erro === "nao_encontrado")) || ver(F) !== fim || c2.ordem !== fim || c2.orfaos) ruins.push(`${onde}, repetição: ${r.erro} ${ver(F)}`);
      if (alheias() !== foraAntes) ruins.push(`${onde}: mexeu em linha alheia`);
      if (fichas() !== fichaAntes) ruins.push(`${onde}: mexeu na ficha`);
    }
  }
  t.ok(`encerrada em cada uma das ${N}, com e sem o buffer (${2 * N} casos): sempre inteira — ${recuperou.antes} voltaram ao antes, ${recuperou.depois} terminaram`, !ruins.length && recuperou.antes > 0 && recuperou.depois > 0, ruins.slice(0, 3).join(" ; "));

  /* M: a recuperação também morre, em cada gravação dela. */
  let casosM = 0, anotou = false;
  for (let k = 2; k <= N; k++) {
    for (let j = 1; j < 12; j++) {
      montar(); ambiente.matarEm({ escritas: true, vez: k }); A(corpo); ambiente.novaExecucao(); ambiente.removerGanchos();
      if (!pendente()) break;
      anotou = true;
      ambiente.matarEm({ escritas: true, vez: j, perderBuffer: j % 2 === 0 });
      /* A resposta de uma execução morta não chega a ninguém; só a de uma
         que falhou, sem morrer, é uma tela que alguém vê. */
      listar(); const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); ambiente.cache.clear();
      montar(); ambiente.matarEm({ escritas: true, vez: k }); A(corpo); ambiente.novaExecucao(); ambiente.removerGanchos();
      ambiente.falharUmaVez({ escritas: true, vez: j }); const meio = ver(); ambiente.removerGanchos();
      if (meio !== fim) duplas.push(`${k}/${j}: a listagem mostrou ${meio}`);
      const c0 = ver(entrar("ana")), c = cru();
      if (c0 !== fim || c.ordem !== fim || c.orfaos || c.repetidos || pendente()) duplas.push(`${k}/${j}: ${c0} ${JSON.stringify(c)}`);
      casosM++;
      if (!morreu) break;
    }
  }
  if (anotou) t.ok(`M · a recuperação também encerrada (${casosM} casos): mostra o fim, e a tentativa seguinte o grava`, !duplas.length && casosM > 0, duplas.slice(0, 3).join(" ; "));
  else t.ok("M · uma linha só, numa gravação só: nunca fica nada por terminar", N === 2 && r0.ok, "gravações: " + N);
  if (eraSemOrdem && corpoDireto) { montar(); A(corpo); t.igual("  a conta continua sem ordem manual", cru().comPosicao, 0); }
}

t.grupo("Os três casos relatados, com a falha no ponto exato");
restaurar(PRONTO);
ambiente.falharUmaVez({ aba: "PERSONAGENS_ORGANIZACAO", metodo: "setValues" }); ambiente.falharUmaVez({ aba: "PERSONAGENS_ORGANIZACAO", metodo: "setValues" });
let r = pedir(OPERACOES[0][2]);
t.igual("A · a planilha recusa as gravações de vínculo: o servidor não afirma nada", r.erro, "servidor_falhou");
t.igual("  e a listagem seguinte termina a exclusão inteira", [ver(), cru().ordem, cru().orfaos, pendente()], [OPERACOES[0][3], OPERACOES[0][3], 0, false]);
restaurar(PRONTO);
/* A linha nova entra logo abaixo da última. */
const linhaNova = (aba) => ({ aba, metodo: "setValues", filtro: (d) => d.linha > linhasDe(aba).length + 1 });
ambiente.falharUmaVez(linhaNova("PASTAS")); ambiente.falharUmaVez(linhaNova("PASTAS"));
r = pedir(OPERACOES[1][2]);
t.igual("B · a linha da pasta não entra: nenhuma afirmação", r.erro, "servidor_falhou");
t.igual("  uma pasta Investigadores, com os dois, no lugar de Íris", [ver(), cru().ordem, cru().orfaos], [OPERACOES[1][3], OPERACOES[1][3], 0]);
restaurar(PRONTO);
ambiente.falharUmaVez(linhaNova("PASTAS"));
t.igual("  uma falha só, passageira, se resolve no mesmo pedido", [pedir(OPERACOES[1][2]).ok, ver()], [true, OPERACOES[1][3]]);
restaurar(PRONTO);
for (let i = 0; i < 40; i++) ambiente.falharUmaVez({ aba: "PASTAS", metodo: "deleteRow" });
pedir(OPERACOES[0][2]);
let l = listar();
t.igual("enquanto a planilha não aceita gravar, a listagem mostra o fim da operação e diz que está pendente", [descrever(l.organizacao.pastas, l.dados), l.organizacao.pendente], [OPERACOES[0][3], true]);
t.igual("  nenhum outro gesto parte do meio", pedir(mover("Otto", null, null, "Íris", null, "inicio")).erro, "servidor_falhou");
ambiente.removerGanchos();
t.igual("  e, quando ela volta, os dois terminam", [pedir(mover("Otto", null, null, "Íris", null, "inicio")).ok, ver(), listar().organizacao.pendente], [true, "Otto | Íris | Bento | Aurora | Luna | Campanha B | Caio :: Campanha B=Dante,Sofia", undefined]);

restaurar(PRONTO); ambiente.trava.negar = true;
r = pedir(OPERACOES[4][2]); ambiente.trava.negar = false;
t.igual("servidor ocupado é recusa certa: nada foi anotado nem gravado", [r.erro, ver(), pendente()], ["ocupado", BASE, false]);

t.grupo("Dois aparelhos, a partir da mesma tela");
/* `viu`: a organização que o aparelho tinha ao começar o gesto. */
const olhar = (item, F) => { const o = listar(F); return { marca: o.organizacao.ordem.marca, minhas: [] }; };
function disputa(p1, p2, itens) { restaurar(PRONTO); const v1 = olhar(itens[0]), v2 = olhar(itens[1] || itens[0]); return [pedir(p1, { viu: v1 }), pedir(p2, { viu: v2 }), v2]; }

let [a, b] = disputa(mover("Otto", null, null, "Íris", null, "inicio"), mover("Otto", null, null, null, "Caio", "fim"), ["Otto"]);
const COM_OTTO_NO_INICIO = "Otto | Íris | Campanha A | Luna | Campanha B | Caio :: Campanha A=Bento,Aurora Campanha B=Dante,Sofia";
t.igual("C · posições opostas na tela inicial: o segundo é recusado, e a primeira fica", [a.ok, b.erro, b.dados.item, ver()], [true, "organizacao_mudou", ch("Otto"), COM_OTTO_NO_INICIO]);
t.igual("  a recusa traz a organização de agora", descrever(b.dados.organizacao.pastas, Object.entries(b.dados.organizacao.itens).map(([i, x]) => ({ id: i, ...x }))), COM_OTTO_NO_INICIO);
let v = olhar("Otto"); t.igual("  com a decisão tomada sobre o que está lá agora, grava", [pedir(mover("Otto", null, null, null, "Caio", "fim"), { viu: v }).ok, ver().split(" :: ")[0]], [true, "Íris | Campanha A | Luna | Campanha B | Caio | Otto"]);

restaurar(PRONTO); pedir(mover("Dante", "Campanha B", "Campanha A")); pedir(mover("Sofia", "Campanha B", "Campanha A"));
v = olhar("Aurora"); a = pedir(mover("Aurora", "Campanha A", "Campanha A", "Bento", null, "inicio"), { viu: v }); b = pedir(mover("Aurora", "Campanha A", "Campanha A", null, "Sofia", "fim"), { viu: v });
t.igual("D · dentro da pasta, o mesmo", [a.ok, b.erro, ver().includes("Campanha A=Aurora,Bento,Dante,Sofia")], [true, "organizacao_mudou", true]);
[a, b] = disputa(mover("Campanha A", null, null, "Íris", null, "inicio"), mover("Campanha A", null, null, null, "Caio", "fim"), ["Campanha A"]);
t.igual("E · com uma pasta, o mesmo, e o conteúdo dela não muda", [a.ok, b.erro, b.dados.item, ver()], [true, "organizacao_mudou", ch("Campanha A"), "Campanha A | Íris | Otto | Luna | Campanha B | Caio :: Campanha A=Bento,Aurora Campanha B=Dante,Sofia"]);
[a, b] = disputa(mover("Otto", null, "Campanha A"), mover("Luna", null, "Campanha B"), ["Otto", "Luna"]);
t.igual("F · movimentos independentes ficam os dois", [a.ok, b.ok, ver()], [true, true, "Íris | Campanha A | Campanha B | Caio :: Campanha A=Bento,Aurora,Otto Campanha B=Dante,Sofia,Luna"]);
[a, b] = disputa(mover("Otto", null, null, "Íris", null, "inicio"), mover("Otto", null, null, "Íris", null, "inicio"), ["Otto"]);
t.igual("G · o mesmo resultado nos dois não é conflito", [a.ok, b.ok, ver()], [true, true, COM_OTTO_NO_INICIO]);
restaurar(PRONTO); v = olhar("Otto"); nova(A, "Nova"); pedir({ tipo: "mover", item: "c:" + id.Nova, de: null, para: null, antes: ch("Íris"), depois: null, lugar: "inicio" });
b = pedir(mover("Otto", null, null, "Caio", "Luna", "entre"), { viu: v });
t.igual("H · alguém entrou no início, e Otto vai para entre dois que continuam lá", [b.ok, ver().split(" :: ")[0]], [true, "Nova | Íris | Campanha A | Luna | Campanha B | Otto | Caio"]);
[a, b, v] = disputa(mover("Otto", null, null, "Íris", null, "inicio"), mover("Otto", null, null, null, "Caio", "fim"), ["Otto"]);
v = olhar("Otto"); pedir(mover("Otto", null, "Campanha B"), { viu: v });
b = pedir(mover("Otto", null, null, null, "Caio", "fim"), { viu: v });
t.igual("I · uma terceira mudança durante a decisão: confirmar a anterior pergunta de novo", [b.erro, ver().includes("Campanha B=Dante,Sofia,Otto")], ["organizacao_mudou", true]);

t.grupo("O que não é mudança de lugar do item");
const indireta = (nome, fazer) => { restaurar(PRONTO); const viu = olhar("Otto"); fazer(); const x = pedir(mover("Otto", null, null, null, "Caio", "fim"), { viu }); t.ok(nome, x.ok, JSON.stringify(x.erro)); };
indireta("remoção de outro personagem", () => pedir(mover("Íris", null, "Campanha A")));
indireta("outra pasta mudou de lugar", () => pedir(mover("Campanha B", null, null, "Íris", null, "inicio")));
indireta("nome novo no personagem e na pasta", () => { const f = A({ acao: "ler_personagem", personagemId: id.Otto }); A({ acao: "salvar_personagem", personagemId: id.Otto, rev: f.rev, dados: Object.assign({}, f.dados, { nome: "Otto II" }) }); A({ acao: "renomear_pasta", pastaId: id["Campanha A"], nome: "Campanha Ômega" }); });
indireta("os números foram refeitos", () => { semFolga(); pedir(mover("Caio", null, null, "Campanha A", "Íris", "entre")); pedir(mover("Caio", null, null, null, "Campanha B", "fim")); });
restaurar(PRONTO); v = olhar("Otto"); const meu1 = op();
pedir(mover("Otto", null, null, "Íris", null, "inicio"), { viu: v, operacaoId: meu1 });
t.ok("dois gestos seguidos do mesmo aparelho não brigam entre si", pedir(mover("Otto", null, null, null, "Caio", "fim"), { viu: Object.assign({}, v, { minhas: [meu1] }) }).ok);

t.grupo("O lugar escolhido deixou de existir");
restaurar(PRONTO); v = olhar("Otto"); pedir(mover("Luna", null, "Campanha A")); pedir(mover("Campanha B", null, null, "Íris", null, "inicio"));
b = pedir(mover("Otto", null, null, "Campanha B", "Luna", "entre"), { viu: v });
t.igual("os dois vizinhos mudaram: não vai para o fim em silêncio", [b.erro, ver().split(" :: ")[0]], ["destino_mudou", "Campanha B | Íris | Campanha A | Otto | Caio"]);
restaurar(PRONTO); v = olhar("Otto"); pedir(mover("Luna", null, "Campanha A"));
t.igual("um só: vale o outro", [pedir(mover("Otto", null, null, "Campanha B", "Luna", "entre"), { viu: v }).ok, ver().split(" :: ")[0]], [true, "Íris | Campanha A | Otto | Campanha B | Caio"]);
restaurar(PRONTO); v = olhar("Otto"); pedir(mover("Caio", null, "Campanha A"));
t.igual("quem escolheu o fim vai para o fim que existe", [pedir(mover("Otto", null, null, null, "Caio", "fim"), { viu: v }).ok, ver().split(" :: ")[0]], [true, "Íris | Campanha A | Luna | Campanha B | Otto"]);
restaurar(PRONTO); v = olhar("Otto"); pedir({ tipo: "excluir_pasta", pastaId: id["Campanha A"] });
t.igual("a pasta de destino saiu: fica onde estava", [pedir(mover("Otto", null, "Campanha A"), { viu: v }).erro, ver().split(" :: ")[0]], ["pasta_nao_encontrada", "Íris | Bento | Aurora | Otto | Luna | Campanha B | Caio"]);

t.grupo("Operações antigas e repetidas");
restaurar(PRONTO); const opJ = op();
pedir(OPERACOES[1][2], { operacaoId: opJ }); /* a resposta se perde */
pedir(mover("Otto", null, null, "Campanha A", null, "inicio")); ambiente.cache.clear();
const antesDaRepeticao = ver(); r = pedir(OPERACOES[1][2], { operacaoId: opJ });
t.igual("J · a criação repetida: uma pasta só, e o movimento posterior fica", [r.ok, r.dados.repetida, ver() === antesDaRepeticao, linhasDe("PASTAS").filter((x) => x[2] === "Investigadores").length], [true, true, true, 1]);
pedir({ tipo: "excluir_pasta", pastaId: r.dados.pastaId }); const semPasta = ver();
pedir(OPERACOES[1][2], { operacaoId: opJ });
t.igual("  nem depois de a pasta ter sido excluída ela renasce", ver(), semPasta);
restaurar(PRONTO); const opM = op(), viuM = olhar("Otto");
pedir(mover("Otto", null, null, "Íris", null, "inicio"), { operacaoId: opM, viu: viuM });
pedir(mover("Otto", null, null, null, "Caio", "fim")); ambiente.cache.clear();
r = pedir(mover("Otto", null, null, "Íris", null, "inicio"), { operacaoId: opM, viu: viuM });
t.igual("um movimento antigo repetido não desfaz o mais novo, sem depender do cache", [r.dados.repetida, ver().split(" :: ")[0]], [true, "Íris | Campanha A | Luna | Campanha B | Caio | Otto"]);
for (let i = 0; i < 80; i++) pedir(mover("Luna", null, null, i % 2 ? "Íris" : null, i % 2 ? null : "Caio", i % 2 ? "inicio" : "fim"));
r = pedir(mover("Otto", null, null, "Íris", null, "inicio"), { operacaoId: opM, viu: viuM });
t.igual("  nem depois de 80 movimentos de outro item: continua reconhecido, sem prazo", [r.dados.repetida, ver().split(" :: ")[0].split(" | ").pop()], [true, "Otto"]);
t.igual("  e nada disto mora nas propriedades", [...ambiente.propriedades.keys()].filter((k) => /^RAMA_ORG/.test(k)), []);
restaurar(PRONTO); const opA = op(); A({ acao: "mover_personagem", personagemId: id.Otto, pastaId: id["Campanha A"], operacaoId: opA }); pedir(mover("Otto", "Campanha A", "Campanha B"));
A({ acao: "mover_personagem", personagemId: id.Otto, pastaId: id["Campanha A"], operacaoId: opA });
t.ok("o mesmo vale para mover pelas Abas", ver().includes("Campanha B=Dante,Sofia,Otto"));

t.grupo("Quando os dados não bastam");
restaurar(PRONTO); ambiente.matarEm({ escritas: true, vez: 2 }); pedir(OPERACOES[0][2]); ambiente.novaExecucao(); ambiente.removerGanchos();
{ const f = ambiente.planilha.getSheetByName("PERSONAGENS_ORGANIZACAO"), x = f.linhas.find((y) => y[0] === id.Bento); x[5] = 999; }
l = listar();
t.igual("alguém editou a planilha no meio: a linha editada fica, a pasta dela não sai e a conta é avisada", [descrever(l.organizacao.pastas, l.dados).split(" :: ")[1], l.organizacao.aviso && l.organizacao.aviso.itens, cru().orfaos], ["Campanha A=Bento Campanha B=Dante,Sofia", [id.Bento], 0]);
t.ok("  o aviso continua até alguém conferir", !!listar().organizacao.aviso);
pedir({ tipo: "conferir" }); t.ok("  e sai depois", !listar().organizacao.aviso);
restaurar(PRONTO); ambiente.matarEm({ escritas: true, vez: 2 }); pedir(OPERACOES[1][2]); ambiente.novaExecucao(); ambiente.removerGanchos(); ambiente.cache.clear();
/* Só a anotação ficou; e agora ela não confere. */
{ const l = linhasDe("ORGANIZACAO_CONTAS").find((x) => x[0] === "personagens:" + idDaAna); l[CAMPOS.indexOf("operacao")] = String(l[CAMPOS.indexOf("operacao")]).slice(0, -9) + "corrompido"; }
l = listar();
t.igual("registro ilegível: nada é aplicado, a lista abre e a conta é avisada", [descrever(l.organizacao.pastas, l.dados), l.organizacao.aviso.tipo], [BASE, "ilegivel"]);
t.ok("  um gesto continua possível, e o texto original fica guardado", pedir(mover("Otto", null, null, "Íris", null, "inicio")).ok && linhasDe("ORGANIZACAO_CONTAS").some((x) => x[CAMPOS.indexOf("area")] === "evidencia" && /corrompido/.test(x[CAMPOS.indexOf("operacao")])));
restaurar(PRONTO); ambiente.matarEm({ escritas: true, vez: 2 }); pedir(OPERACOES[0][2]); ambiente.novaExecucao(); ambiente.removerGanchos();
A({ acao: "excluir_personagem", personagemId: id.Bento });
t.igual("excluir uma ficha com uma operação por terminar: termina antes, sem linha órfã", [ver().split(" :: ")[0], linhasDe("PERSONAGENS_ORGANIZACAO").some((x) => x[0] === id.Bento)], ["Íris | Aurora | Otto | Luna | Campanha B | Caio", false]);
/* O que a versão anterior da gravação podia deixar: vínculo sem pasta. */
restaurar(PRONTO); { const f = ambiente.planilha.getSheetByName("PERSONAGENS_ORGANIZACAO"); ["Íris", "Caio"].forEach((n) => { f.linhas.find((y) => y[0] === id[n])[3] = "pasta-que-nunca-existiu"; }); }
const comOrfaos = ver(); pedir(mover("Otto", null, "Campanha A"));
t.igual("vínculo órfão antigo: a tela não muda, e o próximo gesto o acerta", [comOrfaos, cru().orfaos, ver().split(" :: ")[0]], [BASE, 0, "Íris | Campanha A | Luna | Campanha B | Caio"]);

t.grupo("Muitos personagens: a operação em partes, e o custo");
restaurar(PRONTO);
for (let i = 1; i <= 150; i++) nova(A, "Extra " + i);
/* Direto nas linhas: 150 pedidos só para montar o caso não provam nada. */
linhasDe("PERSONAGENS_ORGANIZACAO").forEach((x) => { if (/^Extra/.test(nomes[x[0]] || "")) { x[3] = id["Campanha A"]; x[5] = 65536 * (10 + Number(nomes[x[0]].slice(6))); } });
const CHEIA = fotografar(), antesCheia = ver(), foraCheia = alheias();
const c0 = ambiente.contador; c0.zerar(); r = pedir({ tipo: "excluir_pasta", pastaId: id["Campanha A"] });
const custo = c0.instantaneo(), depoisCheia = ver();
t.ok(`excluir uma pasta com 152: ${custo.setValues + custo.appendRow + custo.deleteRow} gravações na planilha`, r.ok && r.dados.liberados === 152 && custo.setValues + custo.deleteRow === 4, JSON.stringify(custo));
t.ok("  a anotação sai no fim, e nada passou pelas propriedades", !pendente() && !conta().resumo && custo.propriedadesSet === 0);
{
  const ruins = [];
  for (let k = 1; k <= 10; k++) {
    restaurar(CHEIA); ambiente.matarEm({ escritas: true, vez: k, perderBuffer: k % 2 === 0 }); pedir({ tipo: "excluir_pasta", pastaId: id["Campanha A"] });
    ambiente.novaExecucao(); ambiente.removerGanchos();
    const x = ver(), y = cru();
    if ((x !== antesCheia && x !== depoisCheia) || y.ordem !== x || y.orfaos || alheias() !== foraCheia) ruins.push(k + ": " + x.slice(0, 80));
  }
  t.ok("  encerrada em cada gravação: inteira", !ruins.length, ruins.join(" ; "));
}
restaurar(PRONTO); c0.zerar(); pedir(mover("Otto", null, null, "Íris", null, "inicio")); const simples = c0.instantaneo();
t.igual("um movimento simples: uma gravação na planilha, e nenhuma nas propriedades", [simples.setValues + simples.appendRow + simples.deleteRow, simples.propriedadesSet], [1, 0]);

/* ---------- a tela de verdade, em dois aparelhos ---------- */

t.grupo("A tela, contra o backend");
globalThis.RAMAUtil.esperar = () => espera(1);
globalThis.RAMAArrastar = { anunciar() {} };
let rede = [], perguntas = [], avisos = [], resposta = true, pedidos = 0;
["aviso", "avisoErro", "avisoAtencao", "avisoOk", "avisoDeFalha"].forEach((k) => { globalThis.RAMAUI[k] = (x, o) => { avisos.push({ k, x: String(x && x.erro || x), o }); }; });
globalThis.RAMAUI.confirmar = async (o) => { perguntas.push(o); return typeof resposta === "function" ? resposta(o) : resposta; };
/* rede: o que acontece com os próximos pedidos. "perde" chega e a resposta
   some; "cai" não chega; "morre" encerra a execução na 2ª gravação. */
globalThis.RAMAApi = {
  novaOperacao: op, frase: (x) => ({ titulo: "FRASE " + x.erro }),
  async organizarPersonagens(pedido, operacaoId, vista, opcoes, viu) {
    pedidos++;
    const modo = rede.shift(); await espera(modo === "lenta" ? 25 : 2);
    if (modo === "cai") return { ok: false, erro: "sem_conexao" };
    if (modo === "ocupado") return { ok: false, erro: "ocupado" };
    if (modo === "morre") ambiente.matarEm({ escritas: true, vez: 2 });
    const x = pedir(pedido, Object.assign({ operacaoId }, vista ? { vista } : {}, viu ? { viu } : {}));
    ambiente.novaExecucao(); ambiente.removerGanchos();
    return modo === "perde" || modo === "morre" ? { ok: false, erro: "prazo" === modo ? "prazo" : "sem_conexao" } : x;
  },
};
function aparelho() {
  const e = { registros: [], pastas: [], org: null, estado: { pasta: "todos", busca: "", porSistema: "" }, semLista: false };
  const receber = () => { const x = listar(); e.registros = x.dados; e.pastas = x.organizacao.pastas; e.org = { disponivel: true, ordem: x.organizacao.ordem, pendente: x.organizacao.pendente, incerta: x.organizacao.incerta, aviso: x.organizacao.aviso }; };
  const P = { modoIcones: () => true, celular: () => true, disponivel: () => true, pastaPorId: (i) => e.pastas.find((p) => p.id === i) || null, registroPorId: (i) => e.registros.find((p) => p.id === i) || null,
    ordenarPastas() {}, nomeDoLugar: (i) => nomes[i], semResposta: (x) => !x.erro || ["prazo", "sem_conexao", "servidor_falhou", "sem_resposta"].includes(x.erro), ocupada: () => false };
  e.S = globalThis.RAMAPersonagensIcones.criar({ P, O: globalThis.RAMAOrganizacaoPersonagens, estado: e.estado, ocupados: {}, painel: () => doc.body, contexto: () => "meus", registros: () => e.registros, pastas: () => e.pastas, definirPastas: (x) => { e.pastas = x; },
    organizacao: () => e.org, desenhar() {}, carregar() {}, gravarEndereco() {},
    reler: async () => { const m = e.S.marca(); await espera(2); if (e.semLista) return false; receber(); e.S.conciliar(m); return true; } });
  receber(); e.S.conciliar(e.S.marca());
  e.ver = () => descrever(e.pastas, e.registros);
  e.leva = (item, para, antes, depois, lugar) => e.S.moverPara(ch(item), pa(para), ch(antes), ch(depois), lugar);
  return e;
}
const montar2 = () => { restaurar(PRONTO); rede = []; perguntas = []; avisos = []; resposta = true; pedidos = 0; return [aparelho(), aparelho()]; };

let [um, dois] = montar2();
await um.leva("Otto", null, "Íris", null, "inicio"); resposta = false;
t.igual("um gesto, um pedido", pedidos, 1);
await dois.leva("Otto", null, null, "Caio", "fim"); await espera(10);
t.igual("C · a tela pergunta, com nomes e não números", [perguntas.length, perguntas[0].texto], [1, "Em outra tela, Otto mudou de lugar e agora está no início da tela inicial, antes de Íris. Você escolheu no fim da tela inicial, depois de Caio."]);
t.igual("  deixar onde está: as duas telas e a planilha iguais", [dois.ver(), ver()], [COM_OTTO_NO_INICIO, COM_OTTO_NO_INICIO]);
resposta = true; await dois.leva("Otto", null, null, "Caio", "fim");
t.ok("  tendo visto a posição nova, mover de novo não pergunta", perguntas.length === 1 && ver().startsWith("Íris | Campanha A | Luna | Campanha B | Caio | Otto"));
[um, dois] = montar2(); await um.leva("Otto", null, "Íris", null, "inicio"); await dois.leva("Otto", null, null, "Caio", "fim"); await espera(20);
t.ok("  usar a minha posição: grava a dela", ver().startsWith("Íris | Campanha A | Luna | Campanha B | Caio | Otto") && dois.ver() === ver());
[um, dois] = montar2(); await um.leva("Otto", null, "Íris", null, "inicio");
resposta = async () => { if (perguntas.length === 1) { await um.leva("Otto", "Campanha B"); return true; } return false; };
await dois.leva("Otto", null, null, "Caio", "fim"); await espera(40);
t.igual("I · mudou de novo com a pergunta aberta: pergunta outra vez, sem gravar a decisão velha", [perguntas.length, /no fim de “?Campanha B/.test(perguntas[1].texto), ver().includes("Campanha B=Dante,Sofia,Otto")], [2, true, true]);
[um, dois] = montar2(); await um.leva("Luna", "Campanha A"); await um.leva("Campanha B", null, "Íris", null, "inicio"); resposta = false;
await dois.leva("Otto", null, "Campanha B", "Luna", "entre"); await espera(10);
t.ok("o lugar escolhido sumiu: a tela diz, e pôr no fim é escolha da pessoa", perguntas.length === 1 && /não existe mais/.test(perguntas[0].texto) && perguntas[0].rotuloConfirmar === "Pôr no fim" && dois.ver() === ver());

[um] = montar2(); rede = ["perde"]; await um.leva("Otto", null, "Íris", null, "inicio");
t.igual("J · resposta perdida: o mesmo pedido de novo, sem erro na tela e sem repetir o gesto", [um.ver(), ver(), pedidos, avisos.length], [COM_OTTO_NO_INICIO, COM_OTTO_NO_INICIO, 2, 0]);
[um] = montar2(); rede = ["morre"]; await um.leva("Aurora", "Campanha B", "Sofia", "Dante", "entre");
t.igual("L · encerrada no meio: a repetição termina, e a tela mostra o fim", [um.ver(), ver(), cru().ordem, avisos.length], Array(3).fill(OPERACOES[2][3]).concat([0]));
[um] = montar2(); rede = ["cai", "cai"]; um.semLista = true; await um.leva("Otto", null, "Íris", null, "inicio");
t.ok("sem conexão: volta ao confirmado e não afirma que nada mudou", um.ver() === BASE && /Não deu para confirmar se Otto/.test(avisos[0].x) && !/nada mudou|não mudou/i.test(avisos[0].x));
um.semLista = false; avisos[0].o.acao.aoClicar(); await espera(20);
t.igual("  Conferir manda o mesmo pedido, e ele vale", [um.ver(), ver()], [COM_OTTO_NO_INICIO, COM_OTTO_NO_INICIO]);
[um] = montar2(); rede = ["perde", "cai"]; um.semLista = true; await um.leva("Otto", null, "Íris", null, "inicio"); um.semLista = false;
t.ok("  tinha chegado: um gesto novo no mesmo item, com o que se vê na tela, não vira conflito consigo mesmo", um.ver() === BASE && await um.leva("Otto", null, null, "Caio", "fim") && !perguntas.length && ver().startsWith("Íris | Campanha A | Luna | Campanha B | Caio | Otto"));
avisos[0].o.acao.aoClicar(); await espera(10);
t.ok("  e o Conferir velho não traz de volta o gesto antigo", avisos.some((x) => /já seguiu/.test(x.x)) && ver().startsWith("Íris | Campanha A | Luna | Campanha B | Caio | Otto"));

[um] = montar2(); rede = ["cai", "cai"]; um.semLista = true;
const p1 = um.leva("Otto", "Campanha A"), p2 = um.leva("Otto", "Campanha A", "Bento", null, "inicio"), p3 = um.leva("Luna", "Campanha B");
t.ok("K · os três gestos aparecem na hora", um.ver().includes("Campanha A=Otto,Bento,Aurora") && um.ver().includes("Campanha B=Dante,Sofia,Luna"));
await Promise.all([p1, p2, p3]);
t.ok("  o primeiro sem confirmação: os seguintes esperam, com um aviso só, e nada vai para o lugar errado", um.ver() === BASE && ver() === BASE && avisos.length === 1 && /os 2 movimentos seguintes também esperam/.test(avisos[0].x) && pedidos === 2, JSON.stringify([avisos.map((x) => x.x), pedidos]));
um.semLista = false; avisos[0].o.acao.aoClicar(); await espera(40);
t.ok("  conferido, os três chegam em ordem", um.ver() === ver() && ver().includes("Campanha A=Otto,Bento,Aurora") && ver().includes("Campanha B=Dante,Sofia,Luna"), ver());
[um] = montar2(); rede = ["ocupado"]; await Promise.all([um.leva("Otto", "Campanha A"), um.leva("Otto", "Campanha A", "Bento", null, "inicio")]);
t.ok("  o primeiro recusado com certeza: o segundo segue, partindo de onde Otto está", um.ver() === ver() && ver().includes("Campanha A=Otto,Bento,Aurora") && !avisos.length, ver());
[um, dois] = montar2(); await dois.S.assumirMovimento; pedir({ tipo: "excluir_pasta", pastaId: id["Campanha A"] });
await Promise.all([um.leva("Otto", "Campanha A"), um.leva("Otto", "Campanha A", "Bento", null, "inicio"), um.leva("Luna", "Campanha B")]);
t.ok("  a pasta sumiu: os dois de Otto caem com um aviso, e o de Luna segue", avisos.length === 1 && /A pasta não existe mais/.test(avisos[0].x) && um.ver() === ver() && ver() === "Íris | Bento | Aurora | Otto | Campanha B | Caio :: Campanha B=Dante,Sofia,Luna", ver());
[um, dois] = montar2(); await dois.leva("Otto", null, "Íris", null, "inicio"); resposta = false;
await Promise.all([um.leva("Otto", "Campanha A"), um.leva("Otto", "Campanha A", "Bento", null, "inicio")]); await espera(10);
t.ok("  num conflito, uma pergunta só, sobre o último gesto", perguntas.length === 1 && /no início de “?Campanha A/.test(perguntas[0].texto) && ver() === COM_OTTO_NO_INICIO && um.ver() === ver(), JSON.stringify(perguntas.map((x) => x.texto)));

[um] = montar2(); rede = ["lenta", "lenta"]; const q1 = um.leva("Otto", null, "Íris", null, "inicio"), q2 = um.leva("Luna", "Campanha B"); await espera(5);
t.ok("respostas atrasadas: a tela não anda para trás", um.ver().startsWith("Otto | Íris | Campanha A | Campanha B")); await q1;
t.ok("  nem quando a primeira chega", um.ver().startsWith("Otto | Íris | Campanha A | Campanha B")); await q2; t.igual("  e termina igual à planilha", um.ver(), ver());
[um] = montar2(); { const m = um.S.marca(), velha = [um.registros.map((x) => ({ ...x })), um.pastas.slice(), um.org]; await um.leva("Otto", "Campanha A"); [um.registros, um.pastas, um.org] = velha; um.S.conciliar(m); t.igual("uma listagem velha não desfaz o gesto confirmado", um.ver(), ver()); }
[um] = montar2(); { const m = um.S.marca(); await um.leva("Otto", "Campanha A"); pedir(mover("Luna", null, "Campanha B")); await um.S.emSerie(async () => {}); const x = listar(); um.registros = x.dados; um.pastas = x.organizacao.pastas; um.org = { ordem: x.organizacao.ordem }; um.S.conciliar(m); t.igual("  e uma mais nova que ele vale, mesmo pedida antes", um.ver(), ver()); }

restaurar(PRONTO); ambiente.matarEm({ escritas: true, vez: 2 }); pedir(OPERACOES[0][2]); ambiente.novaExecucao(); ambiente.removerGanchos();
for (let i = 0; i < 6; i++) ambiente.falharUmaVez({ aba: "PASTAS", metodo: "deleteRow" });
rede = []; avisos = []; um = aparelho(); ambiente.removerGanchos();
t.ok("abrir com uma operação pendente: a tela mostra o fim dela", um.org.pendente && um.ver() === OPERACOES[0][3]);
await espera(1600); t.ok("  e termina de gravar sozinha, em segundo plano", !pendente() && cru().ordem === OPERACOES[0][3] && !avisos.length);

escrever(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);
Deno.exit(falharam ? 1 : 0);
