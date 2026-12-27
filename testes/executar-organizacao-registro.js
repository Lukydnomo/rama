/* =====================================================================
   R.A.M.A. — testes: onde a organização de Personagens guarda o que garante
   a integridade dela
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-organizacao-registro.js
       deno run --allow-read testes/executar-organizacao-registro.js --servico-avancado

   Complementa executar-organizacao-integridade.js. Aqui: o serviço que não
   responde × o registro corrompido; o pedido antigo reenviado depois de o
   item ter ido e voltado; os registros antigos (propriedades RAMA_ORG.*)
   trazidos para a planilha, também com a migração interrompida; o limite de
   500 KB das propriedades; e dois aparelhos criando pasta por sobreposição.
   O crescimento está em executar-organizacao-crescimento.js. Dados sintéticos.

   O que isto NÃO prova: o simulador imita os limites e as garantias
   documentados pelo Google, não os mede.
   ===================================================================== */

import { instalar } from "./dom-minimo.js";
import { instalarAmbiente, chamar } from "./apps-script-simulado.js";

const escrever = console.log.bind(console);
const doc = instalar(globalThis);
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const ambiente = instalarAmbiente(globalThis);
console.warn = console.error = () => {};
async function carregar(c) { try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { escrever(`Falhou ao carregar ${c}: ${e.message}`); Deno.exit(1); } }
const GS = ["Dados", "Codigo", "Campanhas", "Sistemas", "Ordem", "Universal", "Feedback", "Oblivio", "Vampiro", "Goblins", "Brutal", "HoraDeAventura", "Tormenta20Dados", "Tormenta20", "Ordem2", "HomebrewPacotes", "HomebrewBiblioteca", "Admin"];
for (const c of GS) await carregar("backend/" + c + ".gs");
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
let nOp = 0;
const op = () => "op-reg-" + String(++nOp).padStart(6, "0");
const espera = (ms) => new Promise((r) => setTimeout(r, ms || 5));

/* ---------- o cenário ---------- */

const folha = (n) => ambiente.planilha.getSheetByName(n), linhasDe = (n) => folha(n).linhas.slice(1);
function fotografar() { return { folhas: ambiente.planilha.folhas.map((f) => [f, f.linhas.map((l) => l.slice()), f.maxLinhas]), props: [...ambiente.propriedades] }; }
function outraExecucao() { ambiente.removerGanchos(); return ambiente.novaExecucao(); }
function restaurar(f) {
  outraExecucao();
  f.folhas.forEach(([x, linhas, max]) => { x.linhas = linhas.map((l) => l.slice()); x.maxLinhas = max; });
  ambiente.propriedades.clear(); f.props.forEach(([k, v]) => ambiente.propriedades.set(k, v));
  ambiente.cache.clear();
}
ambiente.limpar(); globalThis.setupRama(); globalThis.gerarPepper();
if (COM_SERVICO) ambiente.servicoAvancado.ligar();
for (const u of ["ana", "beto"]) globalThis.criarUsuario(u, u, "senha-de-teste");
const entrar = (u) => { const r = chamar(globalThis, { acao: "login", usuario: u, senha: "senha-de-teste" }); return (corpo) => { ambiente.novaExecucao(); return chamar(globalThis, Object.assign({ token: r.token }, corpo)); }; };
const A = entrar("ana"), B = entrar("beto"), id = {}, nomes = {};
const nova = (F, nome) => { id[nome] = F({ acao: "criar_personagem", dados: { nome, tipoFicha: "universal", atributos: [], status: [] } }).dados.id; nomes[id[nome]] = nome; };
["Íris", "Otto", "Luna", "Caio", "Bento", "Aurora", "Dante", "Sofia"].forEach((n) => nova(A, n));
["Campanha A", "Campanha B"].forEach((n) => { id[n] = A({ acao: "criar_pasta", nome: n }).dados.id; nomes[id[n]] = n; });
nova(B, "Alheio"); id["Pasta alheia"] = B({ acao: "criar_pasta", nome: "Pasta alheia" }).dados.id;
B({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "c:" + id.Alheio, de: null, para: id["Pasta alheia"] }, operacaoId: op() });
const pastaHb = A({ acao: "criar_pasta_homebrew", nome: "Da biblioteca" }).dados.id;
const hb = A({ acao: "salvar_homebrew", tipo: "item", dados: { nome: "Lanterna sintética" }, operacaoId: op() });
A({ acao: "mover_homebrew", homebrewId: hb.dados.id || hb.dados.homebrewId, pastaId: pastaHb });
const ana = linhasDe("PERSONAGENS").find((l) => l[0] === id["Íris"])[1], beto = linhasDe("PERSONAGENS").find((l) => l[0] === id.Alheio)[1];
const SEM_ORDEM = fotografar();

const ch = (n) => n ? (/^(Campanha|Inv)/.test(n) ? "p:" : "c:") + id[n] : null, pa = (n) => n ? id[n] : null;
const mover = (item, de, para, antes, depois, lugar) => { const p = { tipo: "mover", item: ch(item), de: pa(de), para: pa(para), antes: ch(antes), depois: ch(depois) }; if (lugar) p.lugar = lugar; return p; };
const pedir = (pedido, extra, F) => (F || A)(Object.assign({ acao: "organizar_personagens", pedido, operacaoId: op() }, extra || {}));
[["Bento", "Campanha A"], ["Aurora", "Campanha A"], ["Dante", "Campanha B"], ["Sofia", "Campanha B"]].forEach(([p, q]) => pedir(mover(p, null, q)));
["Íris", "Campanha A", "Otto", "Luna", "Campanha B", "Caio"].forEach((n) => pedir(mover(n, null, null)));
const PRONTO = fotografar();
/* A mesma conta com 152 na Campanha A, direto nas linhas. */
for (let i = 1; i <= 150; i++) nova(A, "Extra " + i);
linhasDe("PERSONAGENS_ORGANIZACAO").forEach((x) => { const n = nomes[x[0]] || ""; if (/^Extra/.test(n)) { x[3] = id["Campanha A"]; x[5] = 65536 * (10 + Number(n.slice(6))); } });
const CHEIA = fotografar();

function descrever(pastas, personagens) {
  pastas.forEach((p) => { nomes[p.id] = p.nome; });
  const s = M.sequencia({ pastas, personagens }), junta = (l) => { const n = l.map((k) => nomes[k.slice(2)]), x = n.filter((y) => /^Extra/.test(y)).length; return n.filter((y) => !/^Extra/.test(y)).concat(x ? [`+${x}`] : []); };
  return junta(s.raiz).join(" | ") + " :: " + Object.keys(s.dentro).map((k) => nomes[k] + "=" + junta(s.dentro[k]).join(",")).sort().join(" ");
}
const listar = (F) => (F || A)({ acao: "listar_personagens" });
const ver = (F) => { const l = listar(F); return l.ok ? descrever(l.organizacao.pastas, l.dados) : l.erro; };
const viu = () => ({ marca: listar().organizacao.ordem.marca, minhas: [] });
const COL = folha("ORGANIZACAO_CONTAS").linhas[0], ic = (c) => COL.indexOf(c);
const conta = (dono) => linhasDe("ORGANIZACAO_CONTAS").find((l) => l[0] === "personagens:" + (dono || ana));
const pendente = () => !!(conta() || [])[ic("operacao")];
const evidencias = () => linhasDe("ORGANIZACAO_CONTAS").filter((l) => l[ic("area")] === "evidencia");
const antigas = (dono) => [...ambiente.propriedades.keys()].filter((k) => k.startsWith("RAMA_ORG." + (dono || "")));
const outrasProps = () => JSON.stringify([...ambiente.propriedades].filter(([k]) => !k.startsWith("RAMA_ORG.")).sort());
const alheias = () => JSON.stringify([linhasDe("PASTAS").filter((l) => l[1] !== ana || String(l[0]).startsWith("hb-")), linhasDe("PERSONAGENS_ORGANIZACAO").filter((l) => l[1] !== ana || l[2] === "homebrew"), linhasDe("ORGANIZACAO_CONTAS").filter((l) => l[1] !== ana)]);
const fichas = () => JSON.stringify([linhasDe("PERSONAGENS"), linhasDe("PERSONAGENS_BLOCOS")]);
const cadaUmUmaVez = () => { const ids = linhasDe("PERSONAGENS_ORGANIZACAO").map((l) => l[0]), l = listar(); return new Set(ids).size === ids.length && l.dados.length === linhasDe("PERSONAGENS").filter((x) => x[1] === ana).length; };
const falhas = (o, n) => { for (let i = 0; i < (n || 30); i++) ambiente.falharUmaVez(o); };

const BASE = "Íris | Campanha A | Otto | Luna | Campanha B | Caio :: Campanha A=Bento,Aurora Campanha B=Dante,Sofia";
const A_FORA = "Íris | Bento | Aurora | Otto | Luna | Campanha B | Caio | +150 :: Campanha B=Dante,Sofia";
const EXCLUIR_A = { tipo: "excluir_pasta", pastaId: id["Campanha A"] };
const interromperExclusao = (f, vez) => { restaurar(f || CHEIA); ambiente.matarEm({ escritas: true, vez: vez || 4 }); pedir(EXCLUIR_A); outraExecucao(); ambiente.cache.clear(); };

t.grupo("O cenário");
t.igual("a organização do pedido", (restaurar(PRONTO), ver()), BASE);
interromperExclusao();
t.ok("uma exclusão com 152 personagens, interrompida, fica anotada inteira na planilha", pendente() && antigas().length === 0 && conta()[ic("operacao")].length > 8000);
const ANOTADA = fotografar(), foraDaAnotada = alheias(), propsDaAnotada = outrasProps(), fichasDaAnotada = fichas();

/* ---------- 1 a 4: não conseguir ler × estar corrompido ---------- */

t.grupo("1 a 3 · o serviço que não responde não é um registro corrompido");
const OTTO = mover("Otto", null, null, "Íris", null, "inicio");
for (const [nome, falha] of [["a linha da conta", { aba: "ORGANIZACAO_CONTAS", metodo: "getValues" }], ["cota esgotada", { aba: "ORGANIZACAO_CONTAS", metodo: "getValues", mensagem: "Service invoked too many times for one day: spreadsheets" }]]) {
  restaurar(ANOTADA); const antes = JSON.stringify(conta());
  falhas(falha); const r = pedir(OTTO); outraExecucao();
  t.igual(`${nome} não pôde ser lida: o gesto é recusado e nada muda`, [r.erro, JSON.stringify(conta()) === antes, evidencias().length], ["organizacao_indisponivel", true, 0]);
  falhas(falha); const l = listar(); outraExecucao();
  t.ok("  a listagem abre, com todos, e diz que não pôde conferir", l.ok && l.dados.length === 158 && l.organizacao.incerta === true && l.organizacao.ordem.marca === null, JSON.stringify(l.organizacao && l.organizacao.ordem));
  t.igual("  de volta, a exclusão termina, e Otto pode ir", [ver(), pedir(OTTO).ok, ver(), pendente(), evidencias().length], [A_FORA, true, A_FORA.replace(" | Otto", "").replace(/^/, "Otto | "), false, 0]);
  t.ok("  ninguém sumiu nem se repetiu, e nada fora da conta mudou", cadaUmUmaVez() && alheias() === foraDaAnotada && outrasProps() === propsDaAnotada && fichas() === fichasDaAnotada);
}
{
  const ruins = [];
  for (const aba of ["ORGANIZACAO_CONTAS", "PASTAS", "PERSONAGENS_ORGANIZACAO", "PLANILHA"]) for (const metodo of ["getValues", "setValues", "deleteRow", "flush"]) for (const n of [1, 2, 3, 40]) {
    restaurar(ANOTADA);
    for (let volta = 0; volta < 3; volta++) { falhas({ aba, metodo }, n); listar(); pedir({ tipo: "conferir" }); outraExecucao(); if (volta % 2) ambiente.cache.clear(); }
    if (ver() !== A_FORA || pendente() || evidencias().length || !cadaUmUmaVez() || conta()[ic("aviso")]) ruins.push(`${aba}.${metodo} ×${n}: ${ver()}`);
  }
  t.ok("falhas repetidas nas leituras e gravações da recuperação (64 combinações, 3 voltas): termina uma vez só", !ruins.length, ruins.slice(0, 3).join(" ; "));
}
restaurar(ANOTADA); falhas({ aba: "ORGANIZACAO_CONTAS", metodo: "getValues" });
t.igual("excluir uma ficha sem conseguir conferir a organização: espera inteira", [A({ acao: "excluir_personagem", personagemId: id.Otto }).erro, linhasDe("PERSONAGENS").some((l) => l[0] === id.Otto)], ["organizacao_indisponivel", true]);
outraExecucao();

t.grupo("4 · corrompido de verdade: nada é aplicado, e a prova fica");
const estragos = {
  "o texto não é mais JSON (e o resumo confere com ele)": (l) => { l[ic("operacao")] = "|" + l[ic("operacao")].slice(9); l[ic("resumo")] = globalThis.resumoDoTexto(l[ic("operacao")].slice(1)); },
  "um pedaço sumiu": (l) => { l[ic("operacao")] = ""; },
  "o resumo não confere": (l) => { l[ic("operacao")] = l[ic("operacao")].replace("excluir_pasta", "excluir_pastA"); },
  "a sequência virou texto": (l) => { l[ic("operacao")] = l[ic("resumo")] = ""; l[ic("sequencia")] = "abc"; },
};
for (const [nome, estragar] of Object.entries(estragos)) {
  /* Encerrada logo depois de anotar: as abas ainda dizem o "antes". */
  interromperExclusao(CHEIA, 3); estragar(conta()); const texto = conta()[ic("operacao")].slice(1, 400), antes = descrever(...(() => { const f = listar; const l = f(); return [l.organizacao.pastas, l.dados]; })());
  const l = listar();
  t.ok(`${nome}: a lista abre como a planilha está, e a conta é avisada`, antes.includes("Campanha A=Bento,Aurora,+150") && l.organizacao.aviso && l.organizacao.aviso.tipo === "ilegivel" && !l.organizacao.pendente, antes);
  const guardada = JSON.stringify(evidencias());
  pedir(OTTO); pedir(EXCLUIR_A); pedir({ tipo: "conferir" }); listar();
  t.ok("  o original fica guardado, uma vez, e nenhuma operação posterior o regrava", evidencias().length === 1 && JSON.stringify(evidencias()) === guardada && (!texto || JSON.parse(evidencias()[0].slice(ic("operacao")).map((x) => String(x).slice(1)).join("")).linha.operacao.startsWith(texto.slice(0, 200))));
  t.ok("  e a conta segue organizando", ver().startsWith("Otto | Íris | Bento | Aurora | Luna") && cadaUmUmaVez() && !listar().organizacao.aviso);
}
restaurar(ANOTADA); conta()[ic("sequencia")] = "";
t.igual("só o número da sequência se perdeu, e a operação confere: ela termina", [ver(), evidencias().length], [A_FORA, 0]);

/* ---------- 5 a 9: o pedido antigo ---------- */

t.grupo("5 e 6 · o pedido que reaparece depois de o item ter ido e voltado");
/* `item` vai pelo pedido velho, volta, e faz mais `n` idas e voltas. */
function idaEVolta(velho, volta, n, depois) {
  restaurar(PRONTO); const v = viu(), o = op(), inicio = ver();
  pedir(velho, { operacaoId: o, viu: v }); pedir(volta);
  for (let i = 0; i < n; i++) { pedir(velho); pedir(volta); }
  if (depois) depois();
  ambiente.cache.clear();
  const antes = ver(), r = pedir(velho, { operacaoId: o, viu: v });
  return { r, inicio, antes, depois: ver(), v };
}
const CAIO = mover("Caio", null, null, "Íris", null, "inicio"), CAIO_VOLTA = mover("Caio", null, null, null, "Campanha B", "fim");
const oitentaDeLuna = () => { for (let i = 0; i < 80; i++) pedir(i % 2 ? mover("Luna", null, null, "Campanha B", "Otto", "entre") : mover("Luna", null, null, "Íris", null, "inicio")); };
let x = idaEVolta(CAIO, CAIO_VOLTA, 0, oitentaDeLuna);
t.igual("Caio foi, voltou, e Luna se mexeu 80 vezes: repetição reconhecida, Caio continua no fim", [x.inicio, x.antes, x.r.ok, x.r.dados.repetida, x.depois], [BASE, BASE, true, true, BASE]);
x = idaEVolta(CAIO, CAIO_VOLTA, 5);
t.igual("Caio se moveu mais vezes do que a linha dele lembra: pede uma decisão nova, e nada muda", [x.r.erro, x.r.dados.antigo, x.depois], ["organizacao_mudou", true, BASE]);
t.ok("  confirmado sobre o que está lá agora, grava", pedir(CAIO, { viu: viu() }).ok && ver().startsWith("Caio | Íris"));
restaurar(PRONTO); { const v = viu(), o = op(); pedir(CAIO, { operacaoId: o, viu: v }); for (let i = 0; i < 6; i++) { pedir(CAIO_VOLTA); pedir(CAIO); } const agora = ver(), r = pedir(CAIO, { operacaoId: o, viu: v });
  t.igual("o lugar de agora já é o do pedido antigo: cumprido, sem pergunta e sem gravar", [r.ok, ver() === agora], [true, true]); }
restaurar(PRONTO); { const v = viu(); pedir(CAIO); const r = pedir(mover("Caio", null, null, "Luna", "Otto", "entre"), { viu: v });
  t.igual("um pedido que com certeza não tinha sido feito, sobre item que outra tela moveu: conflito comum", [r.erro, r.dados.antigo], ["organizacao_mudou", undefined]); }
restaurar(PRONTO); { for (let i = 0; i < 6; i++) pedir(i % 2 ? CAIO_VOLTA : CAIO); const v = viu(); pedir(CAIO); const r = pedir(mover("Caio", null, null, "Luna", "Otto", "entre"), { viu: v });
  t.igual("  também quando o item já tinha uma vida longa antes de a pessoa olhar", [r.erro, r.dados.antigo], ["organizacao_mudou", undefined]); }
restaurar(PRONTO); t.igual("uma marca que esta conta nunca teve não prova nada: pergunta", [pedir(CAIO, { viu: { marca: 99999, minhas: [] } }).erro, pedir(CAIO, { viu: { marca: null, minhas: [] } }).erro, ver()], ["organizacao_mudou", "organizacao_mudou", BASE]);
restaurar(CHEIA); { const v = viu(), o = op(), antes = ver(); pedir(CAIO, { operacaoId: o, viu: v }); pedir(CAIO_VOLTA);
  /* Operações grandes: criar e desfazer pastas, e excluir uma com 152. */
  for (let i = 0; i < 4; i++) { const j = pedir({ tipo: "juntar", alvo: ch("Otto"), item: ch("Luna"), de: null, nome: "Investigadores" }); pedir({ tipo: "excluir_pasta", pastaId: j.dados.pastaId }); }
  pedir(EXCLUIR_A); const agora = ver(), r = pedir(CAIO, { operacaoId: o, viu: v });
  t.igual("operações grandes no meio não fazem o servidor esquecer: não há histórico para estourar", [r.ok, r.dados.repetida, ver() === agora, agora !== antes], [true, true, true, true]); }

t.grupo("7 a 9 · pasta, transferência em círculo e pasta criada por sobreposição");
const PASTA_A = mover("Campanha A", null, null, "Íris", null, "inicio"), PASTA_A_VOLTA = mover("Campanha A", null, null, "Otto", "Íris", "entre");
for (const n of [0, 5]) { x = idaEVolta(PASTA_A, PASTA_A_VOLTA, n, n ? null : oitentaDeLuna); t.igual(`pasta que foi e voltou (${n ? "expirada" : "lembrada"}): não sai do lugar, e o conteúdo não muda`, [x.r.ok || x.r.erro, x.depois], [n ? "organizacao_mudou" : true, BASE]); }
const TRANSF = mover("Aurora", "Campanha A", "Campanha B", null, "Sofia", "fim"), TRANSF_VOLTA = mover("Aurora", "Campanha B", "Campanha A", null, "Bento", "fim");
for (const n of [0, 5]) { x = idaEVolta(TRANSF, TRANSF_VOLTA, n); t.igual(`A→B→A (${n ? "expirada" : "lembrada"}): o pedido antigo não leva Aurora de novo para B`, [x.r.ok || x.r.erro, x.depois], [n ? "organizacao_mudou" : true, BASE]); }
const DENTRO = mover("Aurora", "Campanha A", "Campanha A", "Bento", null, "inicio"), DENTRO_VOLTA = mover("Aurora", "Campanha A", "Campanha A", null, "Bento", "fim");
for (const n of [0, 5]) { x = idaEVolta(DENTRO, DENTRO_VOLTA, n); t.igual(`dentro da pasta (${n ? "expirada" : "lembrada"}): o mesmo`, [x.r.ok || x.r.erro, x.depois], [n ? "organizacao_mudou" : true, BASE]); }
restaurar(PRONTO); { const v = viu(), o = op(); A({ acao: "mover_personagem", personagemId: id.Otto, pastaId: id["Campanha A"], operacaoId: o }); pedir(mover("Otto", "Campanha A", null, "Luna", "Campanha A", "entre"));
  t.igual("trocar de pasta pelas Abas conta como movimento para quem olhava os Ícones", [pedir(mover("Otto", null, null, "Íris", null, "inicio"), { viu: v }).erro, A({ acao: "mover_personagem", personagemId: id.Otto, pastaId: id["Campanha A"], operacaoId: o }).repetida, ver()], ["organizacao_mudou", true, BASE]); }
const JUNTAR = { tipo: "juntar", alvo: ch("Otto"), item: ch("Luna"), de: null, nome: "Investigadores" };
for (const n of [0, 5]) {
  restaurar(PRONTO); const v = viu(), o = op(), j = pedir(JUNTAR, { operacaoId: o, viu: v });
  pedir({ tipo: "excluir_pasta", pastaId: j.dados.pastaId });
  for (let i = 0; i < n; i++) for (const p of ["Otto", "Luna"]) { pedir(mover(p, null, "Campanha A")); pedir(mover(p, "Campanha A", null, "Campanha B", p === "Otto" ? "Campanha A" : "Otto", "entre")); }
  ambiente.cache.clear(); const antes = ver(), r = pedir(JUNTAR, { operacaoId: o, viu: v });
  t.igual(`criação antiga de uma pasta já excluída (${n ? "expirada" : "lembrada"}): ela não renasce`, [r.ok ? r.dados.pastaId || null : r.erro, r.ok ? undefined : r.dados.antigo, ver() === antes, linhasDe("PASTAS").some((l) => l[2] === "Investigadores")], [n ? "organizacao_mudou" : null, n ? true : undefined, true, false]);
}
restaurar(PRONTO); { const o = op(), r1 = pedir(EXCLUIR_A, { operacaoId: o }), nova2 = A({ acao: "criar_pasta", nome: "Campanha A" }).dados.id, antes = ver(), r2 = pedir(EXCLUIR_A, { operacaoId: o });
  t.ok("excluir de novo, com outra pasta de mesmo nome já criada: a nova fica", r1.ok && r2.ok && ver() === antes && linhasDe("PASTAS").some((l) => l[0] === nova2)); }

t.grupo("10 · quem mexe em coisas diferentes não é interrompido");
restaurar(PRONTO); { const v = viu(); oitentaDeLuna(); pedir(mover("Dante", "Campanha B", "Campanha A"));
  t.ok("depois de 81 movimentos de outros itens, a tela parada move os dela sem pergunta", pedir(CAIO, { viu: v }).ok && pedir(mover("Aurora", "Campanha A", null, "Otto", "Campanha A", "entre"), { viu: v }).ok && pedir(mover("Campanha B", null, null, "Otto", "Campanha A", "entre"), { viu: v }).ok && /Campanha A \| (Aurora \| Campanha B|Campanha B \| Aurora) \| Otto/.test(ver()), ver()); }
restaurar(PRONTO); { const v = viu(); pedir(EXCLUIR_A); A({ acao: "excluir_personagem", personagemId: id.Bento }); t.ok("  nem depois de excluírem uma pasta e uma ficha", pedir(CAIO, { viu: v }).ok); }
restaurar(PRONTO); { pedir(mover("Otto", null, null, "Íris", null, "inicio")); const v = viu(); A({ acao: "excluir_personagem", personagemId: id.Otto }); const agora = viu().marca; pedir(CAIO);
  t.ok("excluir a ficha que levava o maior número não o devolve: nenhum movimento novo parece velho", agora >= v.marca && pedir(CAIO_VOLTA, { viu: v }).erro === "organizacao_mudou"); }

/* ---------- 11 a 13: interrupções e limites ---------- */

t.grupo("11 e 12 · nada fica pela metade, e nada sobra");
{
  const ruins = [], inicio = (restaurar(CHEIA), ver()); let antes = 0, depois = 0;
  for (let k = 1; k <= 7; k++) for (const perderBuffer of [false, true]) {
    restaurar(CHEIA); ambiente.matarEm({ escritas: true, vez: k, perderBuffer }); pedir(EXCLUIR_A); outraExecucao(); ambiente.cache.clear();
    const v = ver(); if (v !== inicio && v !== A_FORA) ruins.push(k + ": " + v); v === inicio ? antes++ : depois++;
    if (pendente() || linhasDe("ORGANIZACAO_CONTAS").filter((l) => l[1] === ana).length > 1 || antigas().length) ruins.push(k + ": sobrou");
  }
  t.ok(`uma operação grande encerrada em cada gravação: ${antes} vezes o antes, ${depois} o depois, e nenhum resíduo`, !ruins.length && antes && depois, ruins.join(" ; "));
  restaurar(CHEIA); const antesDeTudo = linhasDe("ORGANIZACAO_CONTAS").length;
  for (let i = 0; i < 25; i++) { ambiente.matarEm({ escritas: true, vez: 1 + (i % 3) }); const j = pedir(JUNTAR); outraExecucao(); listar(); const p = linhasDe("PASTAS").find((l) => l[2] === "Investigadores"); if (p) pedir({ tipo: "excluir_pasta", pastaId: p[0] }); void j; }
  t.ok("25 operações interrompidas em sequência: a conta continua com uma linha só, vazia", linhasDe("ORGANIZACAO_CONTAS").length <= Math.max(1, antesDeTudo) && !pendente() && conta().slice(ic("operacao")).join("") === "");
}

t.grupo("13 · sem espaço");
restaurar(PRONTO); for (let i = 0; i < 61; i++) ambiente.propriedades.set("OUTRO_RECURSO." + i, "x".repeat(8100));
{ const p = outrasProps(); t.ok("propriedades quase cheias por outros recursos: organizar não depende delas nem as toca", pedir(CAIO).ok && pedir(EXCLUIR_A).ok && outrasProps() === p); }
{ const guardado = globalThis.MAX_CELULA; restaurar(CHEIA); const antes = ver(), linhas = JSON.stringify([linhasDe("PASTAS"), linhasDe("PERSONAGENS_ORGANIZACAO")]); globalThis.MAX_CELULA = 900; const r = pedir(EXCLUIR_A); globalThis.MAX_CELULA = guardado;
  t.igual("uma operação maior do que cabe anotar: recusada inteira, antes de gravar", [r.erro, ver() === antes, JSON.stringify([linhasDe("PASTAS"), linhasDe("PERSONAGENS_ORGANIZACAO")]) === linhas, pendente()], ["organizacao_sem_espaco", true, true, false]); }
restaurar(ANOTADA); pedir(mover("Alheio", "Pasta alheia", null), {}, B); interromperExclusao(CHEIA, 4); { const pendAna = JSON.stringify(conta());
  falhas({ aba: "ORGANIZACAO_CONTAS", metodo: "setValues", mensagem: "This action would increase the number of cells in the workbook above the limit of 10000000 cells." });
  const r = B({ acao: "organizar_personagens", pedido: { tipo: "excluir_pasta", pastaId: id["Pasta alheia"] }, operacaoId: op() }); outraExecucao();
  t.igual("a planilha no limite de células: a conta que pede é recusada, e a pendência de outra fica intacta", [r.erro, JSON.stringify(conta()) === pendAna, ver(), linhasDe("PASTAS").some((l) => l[0] === id["Pasta alheia"])], ["organizacao_sem_espaco", true, A_FORA, true]); }

/* ---------- 14 a 16: instalações existentes ---------- */

/* Um registro como a versão anterior gravava: o cabeçalho (com a operação
   dentro, ou o número de partes e o resumo delas) e as partes de 8000. */
function registroAntigo(dono, r, op_) {
  const ascii = (v) => JSON.stringify(v).replace(/[\u007f-\uffff]/g, (c) => "\\u" + ("0000" + c.charCodeAt(0).toString(16)).slice(-4)), chave = "RAMA_ORG." + dono;
  const g = { s: r.s, l: r.l || [] }; if (r.d) g.d = r.d;
  if (op_) { const junto = ascii(op_); g.p = op_; if (ascii(g).length > 8000) { const n = Math.ceil(junto.length / 8000); for (let i = 1; i <= n; i++) ambiente.propriedades.set(chave + "." + i, junto.slice((i - 1) * 8000, i * 8000)); g.p = { partes: n, resumo: globalThis.sha256Hex(junto) }; } }
  ambiente.propriedades.set(chave, ascii(g));
}
const DIARIO = Array.from({ length: 60 }, (_, i) => [i + 41, "op-antiga-" + String(i).padStart(4, "0"), ["c:" + id[["Otto", "Luna", "Íris"][i % 3]]]]);
/* A instalação de antes: sem a aba, sem as colunas novas, e com registros. */
function instalacaoAntiga(f, montar) {
  restaurar(f);
  for (const n of ["PASTAS", "PERSONAGENS_ORGANIZACAO"]) { const x = folha(n), corte = x.linhas[0].indexOf("movimento"); x.linhas = x.linhas.map((l) => l.slice(0, corte)); }
  ambiente.planilha.folhas.splice(ambiente.planilha.folhas.findIndex((y) => y.nome === "ORGANIZACAO_CONTAS"), 1);
  montar(); ambiente.cache.clear();
}
/* A operação de excluir a Campanha A, como a versão anterior a anotava: tirada
   da anotação de agora. */
const OPERACAO = (() => { restaurar(ANOTADA); const p = JSON.parse(conta().slice(ic("operacao")).map((y) => String(y).slice(1)).join("")); delete p.n; return p; })();
const FOLHAS_DE_ANTES = ambiente.planilha.folhas.slice();
const voltarFolhas = () => { ambiente.planilha.folhas.splice(0, ambiente.planilha.folhas.length, ...FOLHAS_DE_ANTES); };
const comInstalacaoAntiga = (f, montar, fazer) => { instalacaoAntiga(f, montar); try { return fazer(); } finally { voltarFolhas(); } };

t.grupo("14 · contas que já usavam a versão anterior");
comInstalacaoAntiga(PRONTO, () => registroAntigo(ana, { s: 100, l: DIARIO }), () => {
  const fichasAntes = fichas();
  t.igual("antes de setupRama: abre e organiza como sempre, sem tocar no registro antigo", [ver(), pedir(mover("Caio", null, null, "Íris", null, "inicio")).ok, pedir(CAIO_VOLTA).ok, ver(), antigas().length], [BASE, true, true, BASE, 1]);
  const texto = globalThis.setupRama(); ambiente.novaExecucao();
  t.ok("setupRama cria a aba e as colunas, e traz o registro", /1 de 1 registros antigos/.test(texto) && !antigas().length && folha("ORGANIZACAO_CONTAS").linhas.length === 2, texto.split("\n").pop());
  t.igual("  a organização, as fichas e a marca são as mesmas", [ver(), fichas() === fichasAntes, listar().organizacao.ordem.marca], [BASE, true, 100]);
  t.igual("  um pedido que o diário antigo conhecia continua reconhecido", pedir(mover("Otto", null, null, "Íris", null, "inicio"), { operacaoId: "op-antiga-0007", viu: { marca: 45, minhas: [] } }).dados.repetida, true);
  t.igual("  um anterior a ele, que ninguém pode garantir, pergunta", (({ erro, dados }) => [erro, dados.antigo])(pedir(OTTO, { viu: { marca: 45, minhas: [] } })), ["organizacao_mudou", true]);
  t.ok("  e a tela que estava em dia segue sem pergunta", pedir(OTTO, { viu: { marca: 100, minhas: [] } }).ok);
  t.ok("  rodar setupRama de novo não muda nada", (() => { const l = JSON.stringify(folha("ORGANIZACAO_CONTAS").linhas); return /nenhum registro antigo/.test(globalThis.setupRama()) && JSON.stringify(folha("ORGANIZACAO_CONTAS").linhas) === l; })());
});
const comPendencia = () => registroAntigo(ana, { s: 99, l: DIARIO.slice(0, -1) }, OPERACAO);
comInstalacaoAntiga(CHEIA, comPendencia, () => {
  t.ok("uma exclusão pendente, em várias partes", antigas().length >= 3);
  const l = listar(), r = pedir(OTTO);
  t.igual("  antes de setupRama: a listagem já mostra o fim dela, e um gesto explica o que falta", [descrever(l.organizacao.pastas, l.dados), l.organizacao.pendente, r.erro, antigas().length >= 3], [A_FORA, true, "instalacao_incompleta", true]);
  globalThis.setupRama(); ambiente.novaExecucao();
  t.igual("  depois: ela termina, uma vez", [ver(), pendente(), antigas().length, cadaUmUmaVez()], [A_FORA, false, 0, true]);
});
comInstalacaoAntiga(SEM_ORDEM, () => {}, () => { const antes = ver(); globalThis.setupRama(); ambiente.novaExecucao(); t.igual("uma conta que nunca organizou não ganha linha nem ordem", [ver() === antes, folha("ORGANIZACAO_CONTAS").linhas.length, linhasDe("PERSONAGENS_ORGANIZACAO").every((l) => l[1] !== ana || l[5] === "" || l[5] === undefined)], [true, 1, true]); });
t.ok("sem setupRama nesta versão, uma conta nova também organiza", comInstalacaoAntiga(PRONTO, () => {}, () => pedir(EXCLUIR_A).ok && pedir(JUNTAR).ok && ver().startsWith("Íris | Bento | Aurora | Investigadores")));

t.grupo("A · a falha relatada, no registro antigo");
/* Aba nova no lugar, registro ainda nas propriedades: a primeira operação da
   conta o traz. */
const comRegistroAntigo = (f, montar) => { restaurar(f); folha("ORGANIZACAO_CONTAS").linhas.length = 1; montar(); };
for (const [nome, chave] of [["uma parte", /\.1$/], ["o cabeçalho", /^RAMA_ORG\.[^.]+$/], ["qualquer parte", /\.\d+$/]]) {
  comRegistroAntigo(CHEIA, comPendencia); const guardadas = JSON.stringify(antigas().map((k) => ambiente.propriedades.get(k)));
  falhas({ aba: "PROPRIEDADES", metodo: "getProperty", filtro: (d) => chave.test(d.chave) }); const r = pedir(OTTO), l = listar(); outraExecucao();
  t.igual(`${nome} não pôde ser lida: recusa, e as propriedades ficam como estavam`, [r.erro, l.ok && l.dados.length, l.organizacao.incerta, JSON.stringify(antigas().map((k) => ambiente.propriedades.get(k))) === guardadas, linhasDe("ORGANIZACAO_CONTAS").length], ["organizacao_indisponivel", 158, true, true, 0]);
  t.igual("  de volta: Campanha A excluída, e Otto pode ir", [ver(), pedir(OTTO).ok, antigas().length], [A_FORA, true, 0]);
}
for (const [nome, estragar] of [["cabeçalho que não é JSON", (k) => ambiente.propriedades.set(k, '{"s":9,"l":[')], ["parte ausente", (k) => ambiente.propriedades.delete(k + ".2")], ["resumo que não confere", (k) => ambiente.propriedades.set(k + ".1", ambiente.propriedades.get(k + ".1").replace("excluir", "excluiR"))], ["operação incompleta", (k) => { antigas(ana + ".").forEach((y) => ambiente.propriedades.delete(y)); ambiente.propriedades.set(k, '{"s":9,"l":[],"p":{"t":"mover"}}'); }]]) {
  comRegistroAntigo(CHEIA, comPendencia); const k = "RAMA_ORG." + ana; estragar(k); const original = ambiente.propriedades.get(k + ".1") || ambiente.propriedades.get(k);
  const l = listar(), prova = evidencias().map((y) => y.slice(ic("operacao")).map((z) => String(z).slice(1)).join("")).join("");
  t.ok(`${nome}: diagnosticado, nada aplicado, e o original inteiro guardado na planilha antes de sair das propriedades`, l.organizacao.aviso.tipo === "ilegivel" && ver().includes("Campanha A=Bento,Aurora,+150") && !antigas().length && prova.includes(JSON.stringify(original).slice(1, 200)));
}
comRegistroAntigo(PRONTO, () => { ambiente.propriedades.set("RAMA_ORG." + ana + ".1", "resto"); ambiente.propriedades.set("RAMA_ORG." + ana + ".2", "resto"); ambiente.propriedades.set("RAMA_ORG." + ana + ".ilegivel", '{"s":3,'); });
t.igual("partes soltas de uma gravação que não chegou ao cabeçalho saem; o que já estava separado como ilegível vai para a planilha", [ver(), antigas().length, evidencias().length], [BASE, 0, 1]);

t.grupo("15 · a migração interrompida");
{
  const ruins = []; let casos = 0;
  for (const via of ["setup", "gesto", "lista"]) for (const perderBuffer of [false, true]) for (let k = 1; k <= 14; k++) {
    comRegistroAntigo(CHEIA, comPendencia); ambiente.matarEm({ escritas: true, vez: k, perderBuffer });
    try { via === "setup" ? globalThis.migrarOrganizacoesAntigas() : via === "gesto" ? pedir({ tipo: "conferir" }) : listar(); } catch (_e) { /* morta */ }
    const morreu = outraExecucao(); ambiente.cache.clear();
    /* O único registro válido nunca sumiu: ou as propriedades inteiras, ou a linha. */
    if (!(conta() ? conta()[0] : antigas().length >= 3)) ruins.push(`${via} ${k}: sem registro`);
    globalThis.migrarOrganizacoesAntigas(); ambiente.novaExecucao();
    if (ver() !== A_FORA || antigas().length || pendente() || !cadaUmUmaVez() || linhasDe("ORGANIZACAO_CONTAS").length !== 1 || evidencias().length) ruins.push(`${via} ${k}${perderBuffer ? "b" : ""}: ${ver()} ${antigas().length} ${linhasDe("ORGANIZACAO_CONTAS").length}`);
    casos++; if (!morreu) break;
  }
  t.ok(`encerrada em cada gravação, por três caminhos (${casos} casos): rodar de novo termina, sem repetir nem perder`, !ruins.length && casos > 20, ruins.slice(0, 3).join(" ; "));
  comRegistroAntigo(CHEIA, comPendencia); falhas({ aba: "PROPRIEDADES", metodo: "deleteProperty" }); pedir(OTTO); outraExecucao(); const sobra = antigas().length, v = ver();
  t.igual("12 · sem conseguir apagar as propriedades: o movimento vale, e elas saem na próxima", [sobra >= 3, v.startsWith("Otto | Íris | Bento"), pedir(CAIO).ok, antigas().length, evidencias().length], [true, true, true, 0, 0]);
  comRegistroAntigo(CHEIA, comPendencia); pedir({ tipo: "conferir" }); registroAntigo(ana, { s: 300, l: [[300, "op-da-antiga-1", []]] });
  t.ok("a instalação voltou à versão anterior por um tempo: o registro novo dela também vem, e a marca não anda para trás", pedir(OTTO).ok && !antigas().length && listar().organizacao.ordem.marca > 300 && pedir(OTTO, { operacaoId: "op-da-antiga-1" }).dados.repetida === true);
}

t.grupo("16 · isolamento");
comRegistroAntigo(CHEIA, () => { comPendencia(); registroAntigo(beto, { s: 7, l: [[7, "op-do-beto-01", []]] }); ambiente.propriedades.set("OUTRO_RECURSO", "intacto"); ambiente.propriedades.set("RAMA_ORGULHO", "não é nosso"); });
{ const fora = alheias(), props = outrasProps(), f = fichas(), viaBeto = ver(B);
  ver(); pedir(OTTO); pedir(JUNTAR);
  t.ok("a ana se organiza: beto, a biblioteca, as fichas e as outras propriedades não mudam", JSON.stringify(JSON.parse(alheias()).slice(0, 2)) === JSON.stringify(JSON.parse(fora).slice(0, 2)) && outrasProps() === props && fichas() === f && ver(B) === viaBeto && ambiente.propriedades.get("RAMA_ORGULHO") === "não é nosso");
  t.ok("  cada conta com a própria linha e a própria marca", conta(ana)[1] === ana && conta(beto)[1] === beto && listar(B).organizacao.ordem.marca >= 7 && !antigas().length); }

/* ---------- criar pasta por sobreposição, com outra tela mexendo ---------- */

t.grupo("Criar pasta por sobreposição · Luna sobre Otto, a partir de uma tela atrasada");
const LUNA_FIM = mover("Luna", null, null, null, "Caio", "fim"), OTTO_FIM = mover("Otto", null, null, null, "Caio", "fim"), OTTO_NA_A = mover("Otto", null, "Campanha A");
const investigadores = () => linhasDe("PASTAS").filter((l) => l[2] === "Investigadores").length;
function junto(outra, pedido) {
  restaurar(PRONTO); const v = viu(); outra(); const antes = ver(), r = pedir(pedido || JUNTAR, { viu: v });
  return { r, v, antes, igual: ver() === antes && investigadores() === 0, quem: ((r.dados || {}).itens || []).map((k) => nomes[k.slice(2)]), antigo: (r.dados || {}).antigo };
}
const recusou = (n, x, quem) => t.igual(n, [x.r.erro, x.quem, x.antigo, x.igual], ["organizacao_mudou", quem, undefined, true]);
recusou("1 · outra tela moveu Luna: pergunta, e nada é gravado", junto(() => pedir(LUNA_FIM)), ["Luna"]);
recusou("2 · outra tela moveu Otto, que receberia Luna: também", junto(() => pedir(OTTO_FIM)), ["Otto"]);
recusou("  o mesmo com os papéis trocados", junto(() => pedir(LUNA_FIM), Object.assign({}, JUNTAR, { alvo: ch("Luna"), item: ch("Otto") })), ["Luna"]);
recusou("3 · os dois: a recusa diz os dois", junto(() => { pedir(LUNA_FIM); pedir(OTTO_FIM); }), ["Otto", "Luna"]);
recusou("  Otto foi e voltou ao mesmo lugar: continua sendo um movimento", junto(() => { pedir(OTTO_FIM); pedir(mover("Otto", null, null, "Luna", "Campanha A", "entre")); if (ver() !== BASE) throw Error(ver()); }), ["Otto"]);
recusou("  Otto se moveu 6 vezes e Luna nenhuma: não é pedido antigo, porque Luna prova que ele nunca foi feito", junto(() => { for (let i = 0; i < 6; i++) pedir(i % 2 ? mover("Otto", null, null, "Luna", "Campanha A", "entre") : OTTO_FIM); }), ["Otto"]);
let y = junto(() => pedir(CAIO));
t.ok("4 · outra tela moveu só Caio: cria sem pergunta", y.r.ok && investigadores() === 1);
restaurar(PRONTO); { const v = viu(), col = folha("PERSONAGENS_ORGANIZACAO").linhas[0].indexOf("posicao"), pos = () => linhasDe("PERSONAGENS_ORGANIZACAO").find((l) => l[0] === id.Otto)[col], p = pos();
  for (let i = 0; i < 40; i++) pedir(i % 2 ? mover("Campanha B", null, null, "Caio", "Íris", "entre") : mover("Caio", null, null, i ? "Campanha B" : "Campanha A", "Íris", "entre"));
  const mudou = pos() !== p, r = pedir(JUNTAR, { viu: v });
  t.ok("  nem quando 40 movimentos de outros itens renumeraram a tela e mudaram a posição gravada de Otto", mudou && r.ok && investigadores() === 1, JSON.stringify([mudou, r.erro])); }
restaurar(PRONTO); { const o = op(), v = viu(); pedir(OTTO_FIM, { operacaoId: o }); t.ok("  nem quando foi esta mesma tela que moveu Otto", pedir(JUNTAR, { viu: { marca: v.marca, minhas: [o] } }).ok); }
recusou("8 · Otto foi para Campanha A: a pasta não é criada, e ele continua lá", junto(() => pedir(OTTO_NA_A)), ["Otto"]);
restaurar(PRONTO); pedir(OTTO_NA_A); { const antes = ver(), r = pedir(JUNTAR); t.igual("  o mesmo para um site antigo, que não manda o que viu", [r.erro, r.dados.pastaId === id["Campanha A"], ver() === antes], ["organizacao_mudou", true, true]); }

/* ---------- a tela, diante de um pedido velho e de um servidor sem ler ---------- */

t.grupo("A tela");
globalThis.RAMAUtil.esperar = () => espera(1);
globalThis.RAMAArrastar = { anunciar() {} };
let rede = [], perguntas = [], avisos = [], resposta = true, pedidos = 0;
["aviso", "avisoErro", "avisoAtencao", "avisoOk", "avisoDeFalha"].forEach((k) => { globalThis.RAMAUI[k] = (a, o) => { avisos.push({ k, x: String(a && a.erro || a), o }); }; });
globalThis.RAMAUI.confirmar = async (o) => { perguntas.push(o); return resposta; };
const naoLe = () => falhas({ aba: "ORGANIZACAO_CONTAS", metodo: "getValues" });
globalThis.RAMAApi = {
  novaOperacao: op, frase: (r) => ({ titulo: "FRASE " + r.erro }),
  async organizarPersonagens(pedido, operacaoId, _vista, _opcoes, v) {
    pedidos++; const modo = rede.shift(); await espera(2);
    if (modo === "cai") return { ok: false, erro: "sem_conexao" };
    if (modo === "naoLe") naoLe();
    if (modo === "naoGrava") falhas({ escritas: true, aba: "PERSONAGENS_ORGANIZACAO" });
    const r = pedir(pedido, Object.assign({ operacaoId }, v ? { viu: v } : {})); outraExecucao();
    return modo === "perde" ? { ok: false, erro: "sem_conexao" } : r;
  },
};
function aparelho() {
  const e = { registros: [], pastas: [], org: null, semLista: false, P: null };
  const receber = () => { const l = listar(); e.registros = l.dados; e.pastas = l.organizacao.pastas; e.org = { disponivel: true, ordem: l.organizacao.ordem, pendente: l.organizacao.pendente, incerta: l.organizacao.incerta, aviso: l.organizacao.aviso }; };
  const P = { modoIcones: () => true, celular: () => true, disponivel: () => true, pastaPorId: (i) => e.pastas.find((p) => p.id === i) || null, registroPorId: (i) => e.registros.find((p) => p.id === i) || null,
    ordenarPastas() {}, nomeDoLugar: (i) => nomes[i], semResposta: (r) => !r.erro || ["prazo", "sem_conexao", "servidor_falhou", "sem_resposta"].includes(r.erro), ocupada: () => false };
  e.P = P; e.S = globalThis.RAMAPersonagensIcones.criar({ P, O: globalThis.RAMAOrganizacaoPersonagens, estado: { pasta: "todos", busca: "", porSistema: "" }, ocupados: {}, painel: () => doc.body, contexto: () => "meus", registros: () => e.registros, pastas: () => e.pastas, definirPastas: (l) => { e.pastas = l; },
    organizacao: () => e.org, desenhar() {}, carregar() {}, gravarEndereco() {}, reler: async () => { const m = e.S.marca(); await espera(2); if (e.semLista) return false; receber(); e.S.conciliar(m); return true; } });
  e.receber = () => { receber(); e.S.conciliar(e.S.marca()); }; e.receber();
  e.ver = () => descrever(e.pastas, e.registros);
  e.leva = (item, para, antes, depois, lugar) => e.S.moverPara(ch(item), pa(para), ch(antes), ch(depois), lugar);
  return e;
}
const zerar = (f) => { restaurar(f); rede = []; perguntas = []; avisos = []; resposta = true; pedidos = 0; };

zerar(PRONTO); let um = aparelho(); rede = ["perde", "cai"]; um.semLista = true; await um.leva("Caio", null, "Íris", null, "inicio"); um.semLista = false;
const conferir = avisos[0].o.acao.aoClicar; for (let i = 0; i < 6; i++) { pedir(CAIO_VOLTA); pedir(CAIO); } pedir(CAIO_VOLTA);
resposta = false; conferir(); await espera(150);
t.ok("B · o pedido antigo reenviado: a tela diz que ele é antigo e onde Caio está, sem culpar outra tela", perguntas.length === 1 && perguntas[0].titulo === "Este movimento é antigo" && /não dá para saber se ele já tinha sido feito.*Caio agora está no fim da tela inicial/.test(perguntas[0].texto) && !/outra tela/i.test(perguntas[0].texto), JSON.stringify(perguntas));
t.igual("  deixar onde está: nada muda, na tela e na planilha", [um.ver(), ver()], [BASE, BASE]);

zerar(PRONTO); um = aparelho(); rede = ["naoLe"]; await um.leva("Otto", null, "Íris", null, "inicio");
t.ok("A · o servidor não conseguiu conferir, e na segunda sim: sem aviso", ver().startsWith("Otto | Íris") && um.ver() === ver() && !avisos.length && pedidos === 2);
zerar(PRONTO); um = aparelho(); rede = ["naoLe", "naoLe"]; await um.leva("Otto", null, "Íris", null, "inicio");
t.ok("  nem na segunda: volta ao confirmado, diz que não mudou e oferece tentar", um.ver() === BASE && ver() === BASE && avisos.length === 1 && /não mudou de lugar/.test(avisos[0].x) && avisos[0].o.acao.rotulo === "Tentar de novo");
avisos[0].o.acao.aoClicar(); await espera(150); t.ok("  e tentar de novo funciona", um.ver() === ver() && ver().startsWith("Otto | Íris"));
zerar(PRONTO); um = aparelho(); rede = ["perde", "naoLe"]; um.semLista = true; await um.leva("Otto", null, "Íris", null, "inicio"); um.semLista = false;
t.ok("  a primeira resposta se perdeu e a segunda não conferiu: não afirma que nada mudou", avisos.length === 1 && /Não deu para confirmar/.test(avisos[0].x) && !/não mudou/.test(avisos[0].x));
rede = ["naoLe", "naoLe"]; um.semLista = true; avisos[0].o.acao.aoClicar(); await espera(200); um.semLista = false;
t.ok("  nem ao conferir, enquanto continuar sem saber", avisos.length === 2 && /Não deu para confirmar/.test(avisos[1].x));
avisos[1].o.acao.aoClicar(); await espera(150); t.ok("  e, sabendo, tudo bate", um.ver() === ver() && ver().startsWith("Otto | Íris"));

zerar(PRONTO); um = aparelho(); rede = ["naoGrava", "naoGrava"]; await um.leva("Otto", null, "Íris", null, "inicio");
t.ok("a planilha não grava, mas a listagem abre: o gesto volta ao lugar com aviso, nunca em silêncio", um.ver() === BASE && ver() === BASE && avisos.length === 1 && /Não deu para confirmar se Otto/.test(avisos[0].x), JSON.stringify([um.ver(), avisos.map((y) => y.x)]));
avisos[0].o.acao.aoClicar(); await espera(150); t.ok("  e Conferir o grava", um.ver() === ver() && ver().startsWith("Otto | Íris"));
zerar(PRONTO); um = aparelho(); rede = ["perde", "cai"]; await um.leva("Otto", null, "Íris", null, "inicio");
t.ok("  se tinha chegado, a listagem basta: sem aviso", um.ver() === ver() && ver().startsWith("Otto | Íris") && !avisos.length);

zerar(ANOTADA); naoLe(); um = aparelho(); outraExecucao();
t.ok("abrir sem o servidor conseguir conferir: todos na lista, e a pessoa é avisada", um.registros.length === 158 && um.org.incerta && avisos.length === 1 && /não conseguiu conferir a organização/.test(avisos[0].x));
await espera(1700); t.ok("  confere sozinha em seguida, e termina a operação que estava pendente", um.ver() === A_FORA && ver() === A_FORA && avisos.length === 1);
zerar(PRONTO); um = aparelho(); await um.leva("Otto", null, "Íris", null, "inicio"); naoLe(); um.receber(); outraExecucao();
t.ok("  com algo já conferido na tela, vale o conferido", um.ver().startsWith("Otto | Íris")); await espera(1700);

t.grupo("A tela · criar pasta por sobreposição");
let aoPerguntar = null, janelas = 0;
globalThis.RAMAUI.confirmar = async (o) => { perguntas.push(o); if (aoPerguntar) await aoPerguntar(perguntas.length); return resposta; };
/* A janela do nome, com a pessoa confirmando na hora. */
function comJanela(e) {
  e.P.dialogoDeNome = (o) => { janelas++; o.enviar(o.valor || "Investigadores").then((r) => { if (r.ok) o.depois(r.dados); else o.aoFalhar(r, () => {}); }); };
  e.P.destacar = () => {}; return e;
}
async function sobrepor(outra, sim, durante) {
  zerar(PRONTO); aoPerguntar = durante || null; janelas = 0; const e = comJanela(aparelho()); outra(); resposta = sim;
  e.S.juntar(id.Otto, id.Luna, { nome: "Investigadores" }); await espera(120); aoPerguntar = null;
  return { e, bate: e.ver() === ver(), pastas: investigadores() };
}
let z = await sobrepor(() => pedir(OTTO_FIM), false), agora = ver();
t.ok("2 e 5 · Otto mudou: a pergunta diz quem e onde está", perguntas.length === 1 && perguntas[0].titulo === "Otto já mudou de lugar" && /Em outra tela, Otto mudou de lugar e agora está no fim da tela inicial, depois de Caio\. A pasta “Investigadores” não foi criada\./.test(perguntas[0].texto), JSON.stringify(perguntas));
restaurar(PRONTO); pedir(OTTO_FIM); t.ok("  cancelar: fica a organização mais recente, sem pasta", agora === ver() && z.bate && z.pastas === 0 && janelas === 1);
z = await sobrepor(() => pedir(LUNA_FIM), false); t.ok("1 · Luna mudou: a pergunta diz Luna", perguntas.length === 1 && perguntas[0].titulo === "Luna já mudou de lugar" && z.pastas === 0);
z = await sobrepor(() => { pedir(OTTO_FIM); pedir(LUNA_FIM); }, false);
t.ok("3 · os dois: uma pergunta só, com os dois e onde cada um está", perguntas.length === 1 && perguntas[0].titulo === "Os dois já mudaram de lugar" && perguntas[0].rotuloCancelar === "Deixar onde estão" && /Otto e Luna mudaram de lugar\. Otto agora está .+; Luna agora está .+\. A pasta/.test(perguntas[0].texto), JSON.stringify(perguntas));
z = await sobrepor(() => pedir(CAIO), true); t.ok("4 · Caio mudou: cria sem pergunta", !perguntas.length && z.pastas === 1 && z.bate);
z = await sobrepor(() => pedir(OTTO_FIM), true);
{ const pasta = z.e.pastas.filter((p) => p.nome === "Investigadores"), dentro = z.e.registros.filter((r) => pasta[0] && r.pastaId === pasta[0].id).map((r) => r.nome).sort();
  const ultimo = z.e.registros.filter((r) => !r.pastaId).concat(z.e.pastas).sort((a, b) => b.posicao - a.posicao)[0];
  t.igual("6 · confirmar: uma pasta só, com os dois, onde Otto está agora", [perguntas.length, z.pastas, dentro, ultimo && ultimo.nome, z.bate], [1, 1, ["Luna", "Otto"], "Investigadores", true]); }
z = await sobrepor(() => pedir(OTTO_FIM), true, (n) => { if (n === 1) pedir(LUNA_FIM); });
t.ok("7 · Luna se move com a pergunta aberta: pergunta de novo, por Luna, antes de criar uma só", perguntas.length === 2 && perguntas[1].titulo === "Luna já mudou de lugar" && z.pastas === 1 && z.bate, JSON.stringify([perguntas.map((p) => p.titulo), z.pastas]));
let recarregavel; zerar(PRONTO); { recarregavel = comJanela(aparelho()); pedir(OTTO_FIM); resposta = true; aoPerguntar = (n) => { if (n === 1) { pedir(LUNA_FIM); recarregavel.receber(); } };
  recarregavel.S.juntar(id.Otto, id.Luna, { nome: "Investigadores" }); await espera(120); aoPerguntar = null;
  t.ok("  também se a lista se atualizou por baixo da pergunta", perguntas.length === 2 && investigadores() === 1, JSON.stringify(perguntas.map((p) => p.titulo))); }
z = await sobrepor(() => pedir(OTTO_NA_A), true); agora = ver();
t.ok("8 · Otto foi para Campanha A: só o aviso, sem oferecer criar", !perguntas.length && avisos.length === 1 && /A pasta não foi criada\. Em outra tela, Otto mudou de lugar e agora está .*Campanha A/.test(avisos[0].x) && z.pastas === 0 && z.bate, JSON.stringify([perguntas, avisos]));
z = await sobrepor(() => pedir(OTTO_FIM), true, (n) => { if (n === 1) pedir(mover("Otto", null, "Campanha A")); });
t.ok("  o mesmo com a pergunta já aberta: ele fica na pasta em que está", perguntas.length === 1 && avisos.length === 1 && z.pastas === 0 && z.bate && z.e.registros.find((r) => r.id === id.Otto).pastaId === id["Campanha A"], JSON.stringify([perguntas.length, avisos]));

escrever(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);
Deno.exit(falharam ? 1 : 0);
