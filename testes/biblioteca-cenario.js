/* =====================================================================
   R.A.M.A. — testes: o cenário da biblioteca de Homebrew
   ---------------------------------------------------------------------
   O backend de verdade no Apps Script simulado, com a biblioteca do pedido
   ("Campanha do Farol", "Campanha do Eclipse", "Relíquias") na conta da ana
   e um favorito cujo original é do beto. Usado pelas suítes
   executar-biblioteca-*.js (menos a da árvore, que não tem servidor) e
   pelas da planilha (executar-textos-planilha.js e
   executar-leituras-simultaneas.js). Com --backend=<pasta> roda contra os
   .gs de outra pasta: é como se vê um defeito antes da correção.
   Dados sintéticos.
   ===================================================================== */

import { instalarAmbiente, chamar } from "./apps-script-simulado.js";

export const escrever = console.log.bind(console);
export const COM_SERVICO = Deno.args.includes("--servico-avancado");
const OUTRO = (Deno.args.find((a) => a.startsWith("--backend=")) || "").slice(10).replace(/\\/g, "/").replace(/\/*$/, "/");
export const BACKEND = OUTRO.length > 1 ? new URL("file:///" + OUTRO) : new URL("../backend/", import.meta.url);
globalThis.window = globalThis;
export const ambiente = instalarAmbiente(globalThis);
for (const c of ["Dados", "Codigo", "Campanhas", "Sistemas", "Ordem", "Universal", "Feedback", "Oblivio", "Vampiro", "Goblins", "Brutal", "HoraDeAventura", "Tormenta20Dados", "Tormenta20", "Ordem2", "HomebrewPacotes", "HomebrewBiblioteca", "Admin"]) {
  try { (0, eval)(await Deno.readTextFile(new URL(c + ".gs", BACKEND))); }
  catch (e) { escrever(`Falhou ao carregar ${c}.gs: ${e.message}`); Deno.exit(1); }
}
ambiente.propriedades.set("RAMA_ITERACOES", "50");

/* ---------- coletor ---------- */

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
export const t = {
  grupo(x) { escrever(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; escrever(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; escrever(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  igual(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
  fim() {
    escrever(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);
    if (falharam) Deno.exit(1);
  },
};

/* ---------- a planilha ---------- */

export const folha = (aba) => ambiente.planilha.getSheetByName(aba);
/* As linhas cruas de uma aba, como objetos, sem as vagas. */
export function linhasDe(aba) {
  const f = folha(aba), c = f.linhas[0];
  return f.linhas.slice(1).map((l) => Object.fromEntries(c.map((n, i) => [n, l[i] === undefined ? "" : l[i]]))).filter((l) => l[c[0]] !== "");
}
export function fotografar() { return { folhas: ambiente.planilha.folhas.map((f) => [f, f.linhas.map((l) => l.slice()), f.maxLinhas]), props: [...ambiente.propriedades] }; }
export function restaurar(f) {
  ambiente.removerGanchos(); ambiente.novaExecucao(); ambiente.trava.negar = false;
  /* As abas também: um teste pode ter excluído uma, e o setupRama() criado outra. */
  ambiente.planilha.folhas.splice(0, Infinity, ...f.folhas.map(([x]) => x));
  f.folhas.forEach(([x, linhas, max]) => { x.linhas = linhas.map((l) => l.slice()); x.maxLinhas = max; });
  ambiente.propriedades.clear(); f.props.forEach(([k, v]) => ambiente.propriedades.set(k, v));
  ambiente.cache.clear();
}

/* ---------- contas ---------- */

ambiente.limpar();
globalThis.setupRama(); globalThis.gerarPepper();
if (COM_SERVICO) ambiente.servicoAvancado.ligar();
for (const u of ["ana", "beto", "caio"]) globalThis.criarUsuario(u, u[0].toUpperCase() + u.slice(1), "senha-de-teste");
/* Cada chamada é uma execução: a que morreu não atravessa para a próxima. */
export const entrar = (u) => {
  const r = chamar(globalThis, { acao: "login", usuario: u, senha: "senha-de-teste" });
  const f = (corpo) => { ambiente.novaExecucao(); return chamar(globalThis, Object.assign({ token: r.token }, corpo)); };
  f.id = r.agente.id;
  return f;
};
export const A = entrar("ana"), B = entrar("beto"), C = entrar("caio");

let nOp = 0;
export const op = () => "op-bib-" + String(++nOp).padStart(6, "0");
export const id = {}, nomes = {};
export const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";

/* O pedido que criou cada uma, para mandar de novo. */
export const pedidoDe = {};
export function criar(F, nome, extra) {
  const pedido = pedidoDe[nome] = { acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: Object.assign({ tipo: "item", nome, sistema: "ordem", descricao: "Sintética: " + nome + ".", modelo: { versao: 1, sistema: "ordem", grupo: "item", subtipo: "arma", def: { dano: "1d6" } } }, extra) };
  const r = F(JSON.parse(JSON.stringify(pedido)));
  if (!r.ok) throw new Error("não criou " + nome + ": " + r.erro);
  id[nome] = r.dados.id; nomes[r.dados.id] = nome;
  return r.dados.id;
}
let nPasta = 0;
export const novaPasta = () => "hb-" + String(++nPasta).padStart(8, "0") + "-0000-4000-8000-000000000000";
export const organizar = (pedido, extra, F) => (F || A)(Object.assign({ acao: "organizar_homebrew", pedido, operacaoId: op() }, extra || {}));
/* Uma pasta pelo caminho: "Campanha do Farol/Armas". */
export function criarPasta(caminho, F) {
  const partes = caminho.split("/"), nome = partes.pop(), pid = novaPasta();
  const r = organizar({ tipo: "criar_pasta", pasta: { id: pid, nome }, para: partes.length ? id[partes.join("/") + "/"] : "" }, null, F);
  if (!r.ok) throw new Error("não criou a pasta " + caminho + ": " + r.erro);
  id[caminho + "/"] = pid; nomes[pid] = nome;
  return pid;
}
/* A chave de um item pelo nome: "Pasta/", "Criação", "*Favorito". */
export const ch = (n) => n.endsWith("/") ? "p:" + id[n] : n[0] === "*" ? "f:" + id[n.slice(1)] : "c:" + id[n];
export const mover = (itens, para, extra) => Object.assign({ tipo: "mover", itens: [].concat(itens).map(ch), para: para ? id[para] : "" }, extra);

/* ---------- a biblioteca do Farol ---------- */

["Campanha do Farol", "Campanha do Farol/Armas", "Campanha do Farol/Rituais", "Campanha do Eclipse", "Campanha do Eclipse/Armas", "Relíquias"].forEach((p) => criarPasta(p));
["Revólver da Vigília", "Espingarda Antiga", "Luz do Farol", "Lâmina do Eclipse", "Medalhão de Vidro", "Solta"].forEach((n) => criar(A, n));
criar(B, "Ecos do Abismo", { tipo: "ritual", visibilidade: "publico", circulo: 2, descricao: "Dano 3d6.", modelo: undefined });
criar(B, "Segredo do Beto");
organizar(mover(["Revólver da Vigília", "Espingarda Antiga"], "Campanha do Farol/Armas/"));
organizar(mover("Lâmina do Eclipse", "Campanha do Eclipse/Armas/"));
organizar(mover("Medalhão de Vidro", "Relíquias/"));
organizar(mover("Luz do Farol", "Campanha do Farol/Rituais/"));
organizar({ tipo: "favoritar", itens: [ch("*Ecos do Abismo")], para: id["Campanha do Farol/Rituais/"] });
A({ acao: "salvar_imagem_criatura", criaturaId: id["Revólver da Vigília"], imagem: PNG });
A({ acao: "salvar_imagem_criatura", criaturaId: id["Solta"], imagem: PNG });

/* Vizinhos das mesmas abas: Personagens da própria ana (com pasta e ordem)
   e a biblioteca, os favoritos e as fichas de outras contas. */
const ficha = (F, nome) => F({ acao: "criar_personagem", dados: { nome, tipoFicha: "universal", atributos: [], status: [] } }).dados.id;
export const personagens = { iris: ficha(A, "Íris"), otto: ficha(A, "Otto"), dele: ficha(B, "Do Beto") };
personagens.pasta = A({ acao: "criar_pasta", nome: "Relíquias" }).dados.id;
A({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "c:" + personagens.iris, de: null, para: personagens.pasta }, operacaoId: op() });
A({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "c:" + personagens.otto, de: null, para: null }, operacaoId: op() });
criar(A, "Pública da Ana", { visibilidade: "publico" });
["Baú do Beto", "Baú do Beto/Fundo"].forEach((p) => criarPasta(p, B));
organizar(mover("Segredo do Beto", "Baú do Beto/Fundo/"), null, B);
organizar({ tipo: "favoritar", itens: [ch("*Pública da Ana")], para: id["Baú do Beto/"] }, null, B);

export const FAROL = "Campanha do Eclipse(Armas(Lâmina do Eclipse)) Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol)) Relíquias(Medalhão de Vidro) Pública da Ana Solta";
export const PRONTO = fotografar();

/* ---------- ver ---------- */

const T = globalThis.RAMAArvoreHomebrew;
function descrever(estado) {
  const m = T.montar(estado), rotulo = {};
  estado.pastas.forEach((p) => { rotulo["p:" + p.id] = p.nome; });
  estado.itens.forEach((x) => { rotulo[x.chave] = (T.ehFavorito(x.chave) ? "*" : "") + (x.nome || "?"); });
  return (function descer(pasta) { return m.ordem[pasta].map((k) => T.ehPasta(k) ? rotulo[k] + "(" + descer(T.idDa(k)) + ")" : rotulo[k]).join(" "); })("");
}
export const biblioteca = (F, extra) => (F || A)(Object.assign({ acao: "biblioteca_homebrew" }, extra));
/* A árvore como o site a monta com a resposta da biblioteca. */
export function comoOSite(dados) {
  const o = dados.organizacao, nomeDe = {};
  dados.favoritos.forEach((r) => { nomeDe[r.id] = r.nome; });
  return descrever({
    pastas: o.pastas,
    itens: dados.registros.map((r) => { const v = o.vinculos[r.id] || []; return { chave: "c:" + r.id, nome: r.nome, pastaId: v[0] || "", posicao: v[1] === undefined ? null : v[1] }; })
      .concat(o.favoritos.map((f) => ({ chave: "f:" + f.id, nome: nomeDe[f.id] || "", pastaId: f.pastaId, posicao: f.posicao }))),
  });
}
export const ver = (F) => { const r = biblioteca(F); return r.ok ? comoOSite(r.dados) : "erro: " + r.erro; };
/* O mesmo, direto das linhas, sem o backend: é o que está mesmo gravado. */
export function cru(F) {
  const dono = (F || A).id, todas = linhasDe("HOMEBREW"), minhas = todas.filter((h) => h.ownerId === dono), nomeDe = {};
  todas.forEach((h) => { if (h.visibilidade === "publico") nomeDe[h.id] = h.nome; });
  const pastas = linhasDe("PASTAS").filter((p) => p.ownerId === dono && String(p.id).startsWith("hb-"));
  const vinculos = linhasDe("PERSONAGENS_ORGANIZACAO").filter((l) => l.ownerId === dono && l.sistema === "homebrew");
  const favoritos = linhasDe("HOMEBREW_FAVORITOS").filter((f) => f.ownerId === dono);
  const existe = new Set(pastas.map((p) => p.id)), criacoes = new Set(minhas.map((h) => h.id)), v = {};
  vinculos.forEach((l) => { v[l.personagemId] = l; });
  const n = (x) => x === "" ? null : x, repetidos = (l) => l.length - new Set(l).size;
  const imagens = linhasDe("CRIATURAS_IMAGENS").map((i) => String(i.criaturaId).split("#")[0]); // com a da retirada
  return {
    arvore: descrever({
      pastas: pastas.map((p) => ({ id: p.id, nome: p.nome, paiId: p.paiId, posicao: n(p.posicao) })),
      itens: minhas.map((h) => ({ chave: "c:" + h.id, nome: h.nome, pastaId: (v[h.id] || {}).pastaId || "", posicao: n((v[h.id] || { posicao: "" }).posicao) }))
        .concat(favoritos.map((f) => ({ chave: "f:" + f.homebrewId, nome: nomeDe[f.homebrewId] || "", pastaId: f.pastaId, posicao: n(f.posicao) }))),
    }),
    /* Nada pode sobrar: vínculo sem pasta ou sem criação, pasta sem pai,
       imagem sem criação, linha repetida. */
    sobras: vinculos.filter((l) => !criacoes.has(l.personagemId) || (l.pastaId && !existe.has(l.pastaId))).length
      + favoritos.filter((f) => f.pastaId && !existe.has(f.pastaId)).length + pastas.filter((p) => p.paiId && !existe.has(p.paiId)).length
      + imagens.filter((i) => !todas.some((h) => h.id === i)).length + repetidos(imagens)
      + repetidos(vinculos.map((l) => l.personagemId)) + repetidos(favoritos.map((f) => f.homebrewId)) + repetidos(pastas.map((p) => p.id)) + repetidos(minhas.map((h) => h.id)),
  };
}
/* Tudo o que não é da biblioteca da ana: outras contas e Personagens. */
export function alheias() {
  const dela = (l) => l.ownerId === A.id;
  return JSON.stringify([
    linhasDe("HOMEBREW").filter((l) => !dela(l)), linhasDe("CRIATURAS_IMAGENS").filter((l) => !dela(l)), linhasDe("HOMEBREW_FAVORITOS").filter((l) => !dela(l)),
    linhasDe("PASTAS").filter((l) => !dela(l) || !String(l.id).startsWith("hb-")), linhasDe("PERSONAGENS_ORGANIZACAO").filter((l) => !dela(l) || l.sistema !== "homebrew"),
    linhasDe("PERSONAGENS"), linhasDe("PERSONAGENS_BLOCOS"), linhasDe("ORGANIZACAO_CONTAS").filter((l) => l.id !== "homebrew:" + A.id && !l.id.startsWith("excluidas:" + A.id + ":")),
  ]);
}
/* O conteúdo das criações da ana, sem data de leitura nem lugar. */
export const conteudos = () => JSON.stringify(linhasDe("HOMEBREW").filter((l) => l.ownerId === A.id));
export const conta = (F) => linhasDe("ORGANIZACAO_CONTAS").find((l) => l.id === "homebrew:" + (F || A).id) || null;
export const pendente = (F) => !!(conta(F) || {}).operacao;
/* O que um aparelho tinha na tela ao começar um gesto. */
export const olhar = (F, minhas) => ({ marca: biblioteca(F).dados.organizacao.marca, minhas: minhas || [] });
/* A prévia de uma exclusão e o pedido que a confirma. */
export const previa = (itens, F) => (F || A)({ acao: "previa_excluir_homebrew", itens: [].concat(itens).map(ch) });
export const excluir = (itens, F) => ({ tipo: "excluir", itens: [].concat(itens).map(ch), selo: previa(itens, F).dados.selo });
