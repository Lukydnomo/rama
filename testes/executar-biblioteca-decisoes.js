/* =====================================================================
   R.A.M.A. — testes: o que se decidiu na biblioteca fica decidido
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-biblioteca-decisoes.js
       deno run --allow-read testes/executar-biblioteca-decisoes.js --servico-avancado

   Contra o backend de verdade no Apps Script simulado, sem a tela: o que
   foi excluído não volta por um pedido antigo; a confirmação de uma
   exclusão só vale para o que foi conferido; um nome, uma edição, uma
   imagem ou uma visibilidade de antes não passa por cima do que veio
   depois; e os filhos de uma pasta excluída ficam no lugar dela. Confere a
   resposta e as linhas gravadas nas abas. As letras A a H são os cenários
   da Rodada 7C. Dados sintéticos.

   As quedas no meio de cada gravação: executar-biblioteca-integridade.js.
   As janelas: executar-biblioteca-janelas.js.
   ===================================================================== */

import { ambiente, t, A, B, C, entrar, id, nomes, op, ch, PNG, COM_SERVICO, pedidoDe, criar, criarPasta, novaPasta, organizar, mover, previa, excluir, biblioteca, ver, cru, olhar, folha, linhasDe, restaurar, fotografar, PRONTO, FAROL } from "./biblioteca-cenario.js";

const copia = (x) => JSON.parse(JSON.stringify(x));
/* A planilha inteira, para dizer "nada mudou" (menos as sessões: usar a conta já as prolonga). */
const tudo = () => JSON.stringify(ambiente.planilha.folhas.filter((f) => f.getName() !== "SESSOES").map((f) => f.linhas));
function recusa(nome, fazer, erro) { const antes = tudo(), r = fazer(); t.ok(nome, !r.ok && r.erro === erro && tudo() === antes, `veio ${r.ok ? "ok" : r.erro}${tudo() === antes ? "" : ", e a planilha mudou"}`); return r; }
const linha = (x) => linhasDe("HOMEBREW").find((h) => h.id === x) || null;
const inteira = (F, x) => F({ acao: "ler_homebrew", homebrewId: x }).dados;
/* Uma edição como o site a manda: a criação inteira e a versão que estava na tela. */
const edicao = (F, x, muda) => { const r = inteira(F, x), d = Object.assign({}, r, muda); delete d.criadoEm; delete d.meu; return { acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, base: r.atualizadoEm, dados: d }; };
const visivel = (F, x, visibilidade) => F({ acao: "visibilidade_homebrew", homebrewId: x, visibilidade, visto: inteira(F, x).atualizadoEm });
const oQueVe = (F, x) => biblioteca(F).dados.favoritos.filter((f) => f.id === x).map((f) => [f.nome, f.autor]);
const publicasDe = (F) => biblioteca(F, { area: "publicas" }).dados.registros.map((r) => r.nome);
/* O relógio adiantado durante um pedido: o cache vence de verdade. */
function depoisDe(segundos, fazer) { const D = globalThis.Date, falta = segundos * 1000; globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + falta); } static now() { return D.now() + falta; } }; try { return fazer(); } finally { globalThis.Date = D; } }
const guardadas = (F) => linhasDe("ORGANIZACAO_CONTAS").filter((l) => l.id.startsWith("excluidas:" + (F || A).id + ":"));
const COLUNAS = ["operacao", "operacao2", "operacao3", "operacao4", "operacao5", "operacao6"];
/* Cada célula começa com uma barra, para a planilha não ler um número nela. */
const textoDe = (l) => COLUNAS.map((c) => String(l[c]).slice(1)).join("");

/* =====================================================================
   A · O QUE FOI EXCLUÍDO NÃO VOLTA
   ===================================================================== */

const RITUAL = { tipo: "ritual", nome: "Ritual da Maré", sistema: "ordem", descricao: "Sintético, de quando era público.", visibilidade: "publico", circulo: 1 };
/* Pública, com imagem e favoritada pelo beto; depois privada, e excluída. */
function ritualExcluido(excluirAssim, extra) {
  restaurar(PRONTO);
  const X = Object.assign({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: copia(RITUAL) }, extra), x = A(copia(X)).dados.id;
  id["Ritual da Maré"] = x;
  A({ acao: "salvar_imagem_criatura", criaturaId: x, imagem: PNG });
  organizar({ tipo: "favoritar", itens: ["f:" + x], para: "" }, null, B);
  const editada = edicao(A, x, { descricao: "Edição presa." });
  visivel(A, x, "privado");
  const r = excluirAssim(x);
  if (!r.ok) throw new Error("não excluiu: " + r.erro);
  return { X, x, editada };
}
const EXCLUIR = [
  ["pela biblioteca", (x) => organizar({ tipo: "excluir", itens: ["c:" + x], selo: A({ acao: "previa_excluir_homebrew", itens: ["c:" + x] }).dados.selo })],
  ["dentro de uma pasta", (x) => { organizar({ tipo: "mover", itens: ["c:" + x], para: id["Campanha do Farol/Rituais/"] }); return organizar(excluir("Campanha do Farol/")); }],
  ["pela ação de uma página de antes", (x) => A({ acao: "excluir_homebrew", homebrewId: x })],
];

t.grupo("A · O que foi excluído não volta por um pedido antigo");
for (const [como, assim] of EXCLUIR) {
  const { X, x, editada } = ritualExcluido(assim);
  recusa(`excluída ${como}: o pedido que a criou, de novo`, () => A(copia(X)), "homebrew_excluido");
  ambiente.cache.clear(); const outro = entrar("ana");
  recusa("  com o cache limpo, noutro aparelho", () => outro(copia(X)), "homebrew_excluido");
  outro(copia(X)); recusa("  com o cache vencido", () => depoisDe(21601, () => A(copia(X))), "homebrew_excluido");
  recusa("  como correção de uma tentativa", () => A(Object.assign(copia(X), { tentativa: 3, dados: Object.assign(copia(RITUAL), { descricao: "Corrigida." }) })), "homebrew_excluido");
  recusa("  uma edição que ficou presa na rede", () => A(copia(editada)), "homebrew_excluido");
  recusa("  a mesma edição, de uma página que não manda operação nem versão", () => A({ acao: "salvar_homebrew", dados: copia(editada.dados) }), "homebrew_excluido");
  recusa("  a imagem", () => A({ acao: "salvar_imagem_criatura", criaturaId: x, imagem: PNG }), "nao_encontrado");
  recusa("  e o pedido de publicar", () => A({ acao: "visibilidade_homebrew", homebrewId: x, visibilidade: "publico" }), "nao_encontrado");
  t.igual("  na planilha: nem a criação, nem a imagem, nem vínculo", [linha(x), linhasDe("CRIATURAS_IMAGENS").some((i) => i.criaturaId === x), linhasDe("PERSONAGENS_ORGANIZACAO").some((l) => l.personagemId === x), cru().sobras], [null, false, false, 0]);
  t.igual("  o favorito do beto continua lá, sem nome nem autor; e em Públicas, nada", [linhasDe("HOMEBREW_FAVORITOS").filter((f) => f.ownerId === B.id && f.homebrewId === x).length, oQueVe(B, x), publicasDe(B).includes("Ritual da Maré"), B({ acao: "ler_homebrew", homebrewId: x }).erro], [1, [], false, "nao_encontrado"]);
}
{
  const { X, x } = ritualExcluido(EXCLUIR[0][1], { pastaId: id["Relíquias/"] });
  recusa("criada numa pasta: o pedido de novo não deixa vínculo sem criação", () => A(copia(X)), "homebrew_excluido");
  t.igual("  nada sobra", cru().sobras, 0);
  /* Outra, por vontade própria. */
  const nova = A(Object.assign(copia(X), { operacaoId: op() }));
  t.ok("criar outra com o mesmo nome e o mesmo conteúdo é outra criação", nova.ok && !nova.repetida && nova.dados.id !== x && linha(nova.dados.id).visibilidade === "publico");
  t.igual("  e o favorito antigo não passa para ela", [oQueVe(B, x), oQueVe(B, nova.dados.id), publicasDe(B).includes("Ritual da Maré")], [[], [], true]);
  recusa("  nem assim o pedido antigo volta a valer", () => A(copia(X)), "homebrew_excluido");
}
{
  restaurar(PRONTO); const antes = linhasDe("HOMEBREW").length;
  const r = B(copia(pedidoDe.Solta));
  t.ok("a operação é de cada conta: a mesma identificação em outra conta é outra criação", r.ok && r.dados.id !== id.Solta && linhasDe("HOMEBREW").length === antes + 1);
  A({ acao: "excluir_homebrew", homebrewId: id.Solta });
  t.ok("  e a exclusão da ana não impede a do beto", B(copia(pedidoDe.Solta)).repetida === true);
}

t.grupo("O que continua valendo");
{
  restaurar(PRONTO);
  const X = { acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: copia(RITUAL) }, r1 = A(copia(X)), x = r1.dados.id, n = linhasDe("HOMEBREW").length;
  t.ok("a primeira tentativa cria", r1.ok && !r1.repetida && linha(x).visibilidade === "publico");
  ambiente.cache.clear(); const r2 = A(copia(X));
  t.igual("a resposta se perdeu: a repetição devolve a mesma, uma só", [r2.ok, r2.repetida, r2.dados.id === x, linhasDe("HOMEBREW").length], [true, true, true, n]);
  const r3 = A(Object.assign(copia(X), { tentativa: 2, dados: Object.assign(copia(RITUAL), { descricao: "Corrigida." }) }));
  t.igual("corrigida antes de a resposta chegar: vale a correção, na mesma", [r3.ok, r3.dados.id === x, inteira(A, x).descricao, linhasDe("HOMEBREW").length], [true, true, "Corrigida.", n]);
  A(edicao(A, x, { nome: "Ritual da Maré Alta", visibilidade: "privado" }));
  const r4 = A(copia(X));
  t.igual("editada depois: a repetição não desfaz a edição, nem a deixa pública de novo", [r4.ok, r4.editada, linha(x).nome, linha(x).visibilidade], [true, true, "Ritual da Maré Alta", "privado"]);
  recusa("  e uma correção daquela tentativa é recusada, não descartada em silêncio", () => A(Object.assign(copia(X), { tentativa: 3, dados: Object.assign(copia(RITUAL), { descricao: "Outra." }) })), "homebrew_alterado");
}

t.grupo("O que fica guardado de uma exclusão");
{
  const { x } = ritualExcluido(EXCLUIR[0][1]);
  const l = guardadas();
  t.igual("uma linha da conta, com uma impressão de 12 caracteres", [l.length, l[0].id, l[0].area, /^\.[0-9a-z]{1,11}$/.test(textoDe(l[0]))], [1, "excluidas:" + A.id + ":1", "excluidas", true]);
  t.ok("  sem nome, conteúdo nem o identificador da criação", !/Ritual|Maré|Sintético/.test(JSON.stringify(l)) && !JSON.stringify(l).includes(x.slice(0, 8)));
  organizar(excluir(["Solta", "Pública da Ana", "Medalhão de Vidro"]));
  t.igual("  três de uma vez: mais três impressões, na mesma linha", [guardadas().length, textoDe(guardadas()[0]).split(".").length - 1], [1, 4]);
  B({ acao: "excluir_homebrew", homebrewId: id["Segredo do Beto"] });
  t.igual("  cada conta tem a sua", [guardadas(B).length, textoDe(guardadas(B)[0]).split(".").length - 1, textoDe(guardadas()[0]).split(".").length - 1], [1, 1, 4]);
  t.igual("  nada nas propriedades do projeto", [...ambiente.propriedades.keys()].filter((k) => /HOMEBREW|EXCLU|BIBLIOTECA/i.test(k)), []);
}
{
  /* Só cresce com exclusões, e pouco: nem criar nem consultar ficam mais caros. */
  restaurar(PRONTO);
  const nova = (nome) => ({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { tipo: "item", nome, sistema: "ordem" } });
  const custo = (f) => { ambiente.contador.zerar(); const r = f(), x = ambiente.contador.instantaneo(); return r.ok ? [x.chamadasSheets, x.setValues + x.appendRow + x.deleteRow] : r.erro; };
  /* Abrir logo depois de gravar refaz o cache: vale a segunda vez. */
  const medidas = (nome) => { biblioteca(); const abrindo = custo(() => biblioteca()); return [custo(() => A(nova(nome))), abrindo]; };
  const antes = medidas("Primeira");
  for (let i = 0; i < 300; i++) A({ acao: "excluir_homebrew", homebrewId: A(nova("Passageira")).dados.id });
  const l = guardadas(), depois = medidas("Última");
  t.ok(`trezentas criações feitas e excluídas: ${textoDe(l[0]).length} caracteres, numa linha`, l.length === 1 && textoDe(l[0]).length <= 300 * 12, JSON.stringify(l.map((x) => textoDe(x).length)));
  t.igual("  nada no cache nem nas propriedades", [[...ambiente.cache.keys()].filter((k) => k.includes("excluida")).length, [...ambiente.propriedades.keys()].filter((k) => /EXCLU/i.test(k)).length], [0, 0]);
  t.ok(`  criar passa de ${antes[0][0]} para ${depois[0][0]} consultas à planilha, com uma gravação; abrir a biblioteca, as mesmas ${antes[1][0]}`, depois[0][0] <= antes[0][0] + 1 && depois[0][1] === antes[0][1] && depois[1].join() === antes[1].join(), JSON.stringify([antes, depois]));
}
{
  /* Cheias as células e as linhas (com um limite pequeno, para caber no teste). */
  restaurar(PRONTO);
  const todas = []; for (let i = 0; i < 60; i++) { const n = "Passageira " + i; criar(A, n); todas.push(n); }
  const COM_SESSENTA = fotografar(); for (let i = 0; i < 60; i += 7) organizar(excluir(todas.slice(i, i + 7)));
  const numaSo = guardadas().map(textoDe).join("");
  restaurar(COM_SESSENTA);
  /* O limite só diminui na hora de guardar e de ler a impressão: a anotação da operação e as criações usam o de verdade. */
  const guardar = globalThis.lembrarExcluidas, ler = globalThis.excluidasEntre;
  const apertado = (f) => function () { const antes = globalThis.MAX_CELULA; globalThis.MAX_CELULA = 41; try { return f.apply(null, arguments); } finally { globalThis.MAX_CELULA = antes; } };
  globalThis.lembrarExcluidas = apertado(guardar); globalThis.excluidasEntre = apertado(ler);
  for (let i = 0; i < 60; i += 7) organizar(excluir(todas.slice(i, i + 7)));
  const l = guardadas();
  t.ok(`sem espaço numa linha, a conta ganha outra (${l.length} linhas para 60 exclusões)`, l.length > 2 && l.map((x) => x.id.split(":").pop()).join() === l.map((_, i) => i + 1).join() && l.every((x) => COLUNAS.every((c) => String(x[c]).length <= 41)), JSON.stringify(l.map((x) => COLUNAS.map((c) => String(x[c]).length))));
  t.ok("  nenhuma impressão partida entre duas linhas", l.every((x) => /^(\.[0-9a-z]+)+$/.test(textoDe(x))) && l.map(textoDe).join("").split(".").filter(Boolean).sort().join() === numaSo.split(".").filter(Boolean).sort().join());
  ambiente.cache.clear();
  t.igual("  as sessenta continuam reconhecidas", todas.filter((n) => A(copia(pedidoDe[n])).erro !== "homebrew_excluido"), []);
  globalThis.lembrarExcluidas = guardar; globalThis.excluidasEntre = ler;
}
{
  const { X } = ritualExcluido(EXCLUIR[0][1]);
  if (!COM_SERVICO) {
    const antes = tudo(); for (let i = 0; i < 6; i++) ambiente.falharUmaVez({ aba: "ORGANIZACAO_CONTAS", metodo: "getValues" });
    const r = A(copia(X)); ambiente.removerGanchos();
    t.ok("sem conseguir ler o registro, o servidor não supõe que ela nunca foi excluída", !r.ok && r.erro !== "homebrew_excluido" && tudo() === antes, r.erro);
  }
  /* A organização ainda incompleta (falta uma aba do setupRama), mas com onde guardar. */
  restaurar(PRONTO); const Y = copia(pedidoDe.Solta);
  ambiente.planilha.deleteSheet(folha("HOMEBREW_FAVORITOS")); globalThis.esquecerCabecalhos(); ambiente.novaExecucao(); ambiente.cache.clear(); const INCOMPLETA = fotografar();
  t.ok("com a instalação pela metade: excluir funciona", A({ acao: "excluir_homebrew", homebrewId: id.Solta }).ok && !linha(id.Solta)); ambiente.cache.clear();
  recusa("  e não volta", () => A(copia(Y)), "homebrew_excluido");
  /* Sem o motor da biblioteca não há anotação: a ordem das gravações é que protege. */
  const ruins = []; let n = 0;
  for (const perderBuffer of [false, true]) for (let k = 1; k < 20; k++) {
    restaurar(INCOMPLETA); globalThis.esquecerCabecalhos();
    ambiente.matarEm({ escritas: true, vez: k, perderBuffer }); A({ acao: "excluir_homebrew", homebrewId: id.Solta });
    const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); ambiente.cache.clear(); if (!morreu) break; n++;
    const saiu = !linha(id.Solta), r = A(copia(Y));
    if (saiu ? r.erro !== "homebrew_excluido" : !(r.ok && r.repetida)) ruins.push([k, perderBuffer, saiu, r.erro || "ok"]);
    A({ acao: "excluir_homebrew", homebrewId: id.Solta });
    if (linha(id.Solta) || linhasDe("CRIATURAS_IMAGENS").some((i) => i.criaturaId === id.Solta) || A(copia(Y)).erro !== "homebrew_excluido") ruins.push([k, perderBuffer, "de novo"]);
  }
  t.ok(`  nem encerrada em cada gravação (${n} casos)`, n > 3 && !ruins.length, JSON.stringify(ruins.slice(0, 4)));
  /* Sem a aba: a marca de antes, no cache, enquanto ela dura. */
  restaurar(PRONTO); ambiente.planilha.deleteSheet(folha("ORGANIZACAO_CONTAS")); globalThis.esquecerCabecalhos(); ambiente.novaExecucao(); ambiente.cache.clear();
  t.ok("sem a aba (setupRama por rodar): excluir funciona, e a repetição ainda é reconhecida por algumas horas", A({ acao: "excluir_homebrew", homebrewId: id.Solta }).ok && A(copia(Y)).erro === "homebrew_excluido");
  restaurar(PRONTO); globalThis.esquecerCabecalhos();
}

/* =====================================================================
   B A E · A CONFIRMAÇÃO VALE PARA O QUE FOI CONFERIDO
   ===================================================================== */

/* A classe Vigia e a caixa que tem cópia da Solta, prontas para mudar. */
restaurar(PRONTO);
const estrutural = (tipo, def) => ({ tipo, modelo: { versao: 1, sistema: "ordem", grupo: "estrutural", subtipo: tipo, def: def || {} } });
criar(A, "Vigia", estrutural("classe")); criar(A, "Trilha solta", estrutural("trilha"));
const chaveDaVigia = "hbc-" + id.Vigia.replace(/-/g, "").slice(0, 12) + "-vigia";
criar(A, "Trilha da Vigília", estrutural("trilha", { classeHomebrew: chaveDaVigia }));
const pacote = (F, nome, itens) => { const r = F({ acao: "salvar_pacote", opId: "op-pc-" + op(), dados: { nome, sistema: "ordem", descricao: "", visibilidade: "privado" }, conteudo: { adicionar: itens.map((n) => id[n]) } }); if (!r.ok) throw new Error("pacote " + nome + ": " + r.erro); return id["#" + nome] = r.dados.id; };
const mudarPacote = (nome, conteudo, dados) => { const l = A({ acao: "ler_pacote", pacoteId: id["#" + nome] }), r = A({ acao: "salvar_pacote", opId: "op-pc-" + op(), pacoteId: id["#" + nome], rev: l.rev, dados: Object.assign({ nome: l.dados.nome, sistema: "ordem", descricao: "", visibilidade: "privado" }, dados), conteudo: conteudo ? conteudo(l.dados) : undefined }); if (!r.ok) throw new Error("mudar " + nome + ": " + r.erro); return r; };
pacote(A, "Caixa do Farol", ["Solta", "Vigia"]); pacote(A, "Caixa vazia", ["Medalhão de Vidro"]);
["Outra 1", "Outra 2"].forEach((n) => criar(A, n));
const CONFERIR = fotografar();

const editar = (n, muda) => { const r = A(edicao(A, id[n], muda)); if (!r.ok) throw new Error("editar " + n + ": " + r.erro); };
const pastaNova = (p, nome) => organizar({ tipo: "renomear_pasta", pastaId: id[p], nome }, { viu: olhar() });
const MUDA = [
  /* a decisão mudou */
  ["Solta", "B · foi para outra pasta", () => organizar(mover("Solta", "Relíquias/"))],
  ["Campanha do Farol/", "C · a pasta inteira foi para outra", () => organizar(mover("Campanha do Farol/", "Relíquias/"))],
  ["Medalhão de Vidro", "a pasta em que ela está mudou de lugar", () => organizar(mover("Relíquias/", "Campanha do Eclipse/"))],
  ["Medalhão de Vidro", "a pasta em que ela está mudou de nome", () => pastaNova("Relíquias/", "Achados")],
  ["Solta", "D · mudou de nome", () => editar("Solta", { nome: "Espada do Protagonista" })],
  ["Campanha do Farol/", "a pasta mudou de nome", () => pastaNova("Campanha do Farol/", "Farol Velho")],
  ["Campanha do Farol/", "uma subpasta mudou de nome", () => pastaNova("Campanha do Farol/Armas/", "Arsenal")],
  ["Campanha do Farol/", "uma subpasta mudou de lugar lá dentro", () => organizar(mover("Campanha do Farol/Armas/", "Campanha do Farol/Rituais/"))],
  ["Campanha do Farol/", "uma criação de dentro mudou de subpasta", () => organizar(mover("Luz do Farol", "Campanha do Farol/Armas/"))],
  ["Campanha do Farol/", "uma criação de dentro foi editada", () => editar("Luz do Farol", { descricao: "Outra." })],
  ["Campanha do Farol/", "uma criação de dentro ficou pública", () => visivel(A, id["Luz do Farol"], "publico")],
  ["Pública da Ana", "a pública ficou privada", () => visivel(A, id["Pública da Ana"], "privado")],
  ["Solta", "a imagem foi trocada", () => A({ acao: "salvar_imagem_criatura", criaturaId: id.Solta, imagem: PNG + "AAAA" })],
  ["Solta", "a imagem foi tirada", () => A({ acao: "salvar_imagem_criatura", criaturaId: id.Solta, imagem: "" })],
  ["Campanha do Farol/", "entrou uma criação", () => organizar(mover("Outra 1", "Campanha do Farol/Armas/"))],
  ["Campanha do Farol/", "entrou uma pasta vazia", () => criarPasta("Campanha do Farol/Nova")],
  ["Campanha do Farol/", "saiu uma criação", () => organizar(mover("Luz do Farol", ""))],
  ["Campanha do Farol/", "uma criação de dentro foi excluída", () => A({ acao: "excluir_homebrew", homebrewId: id["Luz do Farol"] })],
  ["Campanha do Farol/", "o favorito de dentro saiu", () => organizar({ tipo: "desfavoritar", itens: [ch("*Ecos do Abismo")] })],
  ["Campanha do Farol/", "o favorito de dentro saiu e foi posto de novo", () => { organizar({ tipo: "desfavoritar", itens: [ch("*Ecos do Abismo")] }); depoisDe(5, () => organizar({ tipo: "favoritar", itens: [ch("*Ecos do Abismo")], para: id["Campanha do Farol/Rituais/"] })); }],
  ["Vigia", "E · uma trilha passou a usar a classe", () => editar("Trilha solta", { modelo: estrutural("trilha", { classeHomebrew: chaveDaVigia }).modelo })],
  ["Vigia", "a trilha deixou de usar a classe", () => editar("Trilha da Vigília", { modelo: estrutural("trilha").modelo })],
  ["Vigia", "a trilha que usa a classe foi excluída", () => A({ acao: "excluir_homebrew", homebrewId: id["Trilha da Vigília"] })],
  ["Medalhão de Vidro", "outro pacote passou a ter cópia dela", () => mudarPacote("Caixa do Farol", (d) => ({ manter: d.entradas.map((e) => e.id), adicionar: [id["Medalhão de Vidro"]] }))],
  ["Solta", "o pacote deixou de ter cópia dela", () => mudarPacote("Caixa do Farol", (d) => ({ manter: d.entradas.filter((e) => e.nome !== "Solta").map((e) => e.id), adicionar: [] }))],
  ["Solta", "o pacote foi excluído", () => A({ acao: "excluir_pacote", pacoteId: id["#Caixa do Farol"] })],
  [["Solta", "Outra 1"], "uma das escolhidas saiu noutra tela", () => A({ acao: "excluir_homebrew", homebrewId: id["Outra 1"] })],
];
const NAO_MUDA = [
  ["Campanha do Farol/", "editar uma criação alheia à decisão", () => editar("Solta", { nome: "Solta II", descricao: "Outra." })],
  ["Campanha do Farol/", "publicar uma alheia, trocar a imagem dela e excluí-la", () => { visivel(A, id.Solta, "publico"); A({ acao: "salvar_imagem_criatura", criaturaId: id.Solta, imagem: PNG + "AAAA" }); A({ acao: "excluir_homebrew", homebrewId: id.Solta }); }],
  ["Campanha do Farol/", "criar, mover e renomear pastas alheias", () => { criarPasta("Bestiário"); organizar(mover("Relíquias/", "Campanha do Eclipse/")); pastaNova("Campanha do Eclipse/", "Zênite"); }],
  ["Campanha do Farol/", "pôr outra coisa antes dela na lista", () => ["Solta", "Pública da Ana", "Relíquias/"].forEach((n) => organizar(mover(n, "", { antes: ch("Campanha do Farol/"), lugar: "antes" })))],
  ["Campanha do Farol/", "mudar a própria pasta de posição entre as irmãs", () => organizar(mover("Campanha do Farol/", "", { lugar: "fim" }))],
  ["Campanha do Farol/", "mudar a ordem do que está dentro", () => organizar(mover("Revólver da Vigília", "Campanha do Farol/Armas/", { antes: ch("Espingarda Antiga"), lugar: "antes" }))],
  ["Campanha do Farol/", "o autor do favorito trocar o nome dele", () => { const r = B(edicao(B, id["Ecos do Abismo"], { nome: "Ecos do Abismo II" })); if (!r.ok) throw new Error(r.erro); }],
  ["Campanha do Farol/", "o autor do favorito o deixar privado", () => visivel(B, id["Ecos do Abismo"], "privado")],
  ["Campanha do Farol/", "favoritar outra coisa", () => { criar(B, "Runa de Sal", { visibilidade: "publico" }); organizar({ tipo: "favoritar", itens: [ch("*Runa de Sal")], para: "" }); }],
  ["Solta", "um pacote sem cópia dela mudar", () => mudarPacote("Caixa vazia", null, { nome: "Caixa cheia" })],
  ["Solta", "outra conta fazer um pacote", () => pacote(B, "Do Beto", ["Segredo do Beto"])],
  ["Vigia", "a trilha que a usa mudar de pasta", () => organizar(mover("Trilha da Vigília", "Relíquias/"))],
  ["Solta", "publicar o que já era privado de novo como privado", () => visivel(A, id.Solta, "privado")],
];
t.grupo("B a E · Mudou o que a pessoa conferiu: nada sai, e ela confere de novo");
for (const [alvo, nome, muda] of MUDA) {
  restaurar(CONFERIR);
  const itens = [].concat(alvo).map(ch), p = previa(alvo).dados; muda();
  const antes = tudo(), r = organizar({ tipo: "excluir", itens, selo: p.selo }), agora = A({ acao: "previa_excluir_homebrew", itens }).dados;
  const ok = r.erro === "previa_mudou" && tudo() === antes && JSON.stringify(r.dados.previa) === JSON.stringify(agora) && JSON.stringify(agora) !== JSON.stringify(p);
  const depois = ok && organizar({ tipo: "excluir", itens, selo: r.dados.previa.selo });
  t.ok(nome, ok && depois.ok && !cru().sobras, `${r.erro || "excluiu"} ${JSON.stringify(depois.erro)} ${String(JSON.stringify(r.dados && r.dados.previa)).slice(0, 300)}`);
}
t.grupo("O que não muda a decisão não pergunta de novo");
for (const [alvo, nome, muda] of NAO_MUDA) {
  restaurar(CONFERIR);
  const p = previa(alvo).dados; muda();
  const r = organizar({ tipo: "excluir", itens: [].concat(alvo).map(ch), selo: p.selo });
  t.ok(nome, r.ok && !cru().sobras, `${r.erro} ${String(JSON.stringify(r.dados && r.dados.previa)).slice(0, 300)}`);
}
t.grupo("A prévia, inteira do servidor");
{
  restaurar(CONFERIR); editar("Luz do Farol", { nome: "Farol Aceso", visibilidade: "publico" }); organizar(mover("Campanha do Farol/", "Relíquias/"));
  const p = previa("Campanha do Farol/").dados;
  t.igual("onde está o escolhido, com o caminho de agora", p.escolhidos, [{ chave: ch("Campanha do Farol/"), caminho: [{ id: id["Relíquias/"], nome: "Relíquias" }] }]);
  t.igual("D · o nome de tudo o que sai, como está gravado", Object.keys(p.itens).map((k) => p.itens[k].nome).sort(), ["Armas", "Campanha do Farol", "Ecos do Abismo", "Espingarda Antiga", "Farol Aceso", "Revólver da Vigília", "Rituais"]);
  t.igual("  em que pasta está, e quem é público", [p.itens[ch("Luz do Farol")].pasta, p.publicas], [id["Campanha do Farol/Rituais/"], [id["Luz do Farol"]]]);
  visivel(B, id["Ecos do Abismo"], "privado");
  t.igual("  o favorito que saiu do ar vem sem nome", previa("Campanha do Farol/").dados.itens[ch("*Ecos do Abismo")].nome, "");
  t.ok("  e nada do conteúdo viaja nela", !/Sintética|"dano"|"1d6"/.test(JSON.stringify(p))); // com aspas: um id sorteado pode conter 1d6
  const v = previa(["Vigia", "Solta"]).dados;
  t.igual("a dependente e o pacote vêm com nome", [v.usadas.map((u) => u.nome), v.pacotes.map((q) => [q.nome, q.criacoes])], [["Trilha da Vigília"], [["Caixa do Farol", 2]]]);
  A({ acao: "excluir_homebrew", homebrewId: id.Solta });
  t.igual("o que já não existe é contado, sem nome inventado", [previa(["Solta", "Vigia"]).dados.ausentes, previa(["Solta", "Vigia"]).dados.criacoes], [1, [id.Vigia]]);
}
{
  /* Uma terceira tela muda de novo enquanto a segunda conferência está aberta. */
  restaurar(CONFERIR); const pedir = (selo) => organizar({ tipo: "excluir", itens: [ch("Campanha do Farol/")], selo });
  let selo = previa("Campanha do Farol/").dados.selo, vezes = 0;
  for (const muda of [() => editar("Luz do Farol", { descricao: "Um." }), () => organizar(mover("Solta", "Campanha do Farol/")), () => pastaNova("Campanha do Farol/", "Farol Velho")]) {
    muda(); const r = pedir(selo); if (r.erro === "previa_mudou" && linha(id.Solta)) vezes++; selo = r.dados.previa.selo;
  }
  const corpo = { acao: "organizar_homebrew", pedido: { tipo: "excluir", itens: [ch("Campanha do Farol/")], selo }, operacaoId: op() };
  t.igual("mudou de novo com a segunda conferência aberta: outra vez, e outra; parada, sai", [vezes, A(corpo).ok, linha(id.Solta)], [3, true, null]);
  ambiente.cache.clear(); const antes = tudo();
  t.ok("a confirmação repetida depois de concluída é sucesso, sem efeito", A(corpo).ok && tudo() === antes);
}

/* =====================================================================
   G · UM NOME DE ANTES NÃO VOLTA
   ===================================================================== */

t.grupo("G · Uma renomeação antiga não desfaz as de depois");
const nomeAgora = (p) => (linhasDe("PASTAS").find((x) => x.id === id[p]) || {}).nome;
const PEDIR_NOME = {
  "pela biblioteca": (nome, viu, visto) => ({ acao: "organizar_homebrew", pedido: { tipo: "renomear_pasta", pastaId: id["Relíquias/"], nome, visto: visto || "Relíquias" }, operacaoId: op(), viu }),
  "pela ação de uma página de antes": (nome) => ({ acao: "renomear_pasta_homebrew", pastaId: id["Relíquias/"], nome }),
};
for (const [por, pedir] of Object.entries(PEDIR_NOME)) for (const n of [4, 20, 150]) {
  restaurar(PRONTO); const X = pedir("Novo", olhar()); t.ok; A(copia(X));
  for (let i = 1; i < n; i++) organizar({ tipo: "renomear_pasta", pastaId: id["Relíquias/"], nome: "Nome " + i }, { viu: olhar() });
  organizar({ tipo: "renomear_pasta", pastaId: id["Relíquias/"], nome: "Relíquias" }, { viu: olhar() });
  const com = A(copia(X)), a = nomeAgora("Relíquias/"); ambiente.cache.clear(); const sem = A(copia(X));
  t.igual(`${por}: voltou ao mesmo nome depois de ${n} trocas, com e sem o cache`, [a, nomeAgora("Relíquias/"), com.ok || com.erro, sem.ok || sem.erro].slice(0, 2), ["Relíquias", "Relíquias"]);
}
{
  restaurar(PRONTO); const v = olhar(), X = PEDIR_NOME["pela biblioteca"]("Novo", v); A(copia(X));
  t.igual("a resposta se perdeu, sem nada no meio: a repetição é a mesma decisão", [A(copia(X)).ok, nomeAgora("Relíquias/")], [true, "Novo"]);
  /* Um pedido NOVO, de uma janela aberta antes do vaivém. */
  organizar({ tipo: "renomear_pasta", pastaId: id["Relíquias/"], nome: "Relíquias" }, { viu: olhar() });
  const r = recusa("outro pedido, de uma tela de antes do vaivém, com o mesmo texto de agora: pergunta", () => A(PEDIR_NOME["pela biblioteca"]("Tesouros", v)), "nome_mudou");
  t.igual("  dizendo o nome que ela tem", r.dados.nome, "Relíquias");
  t.igual("  decidido sobre o que há agora, vale", [A(PEDIR_NOME["pela biblioteca"]("Tesouros", olhar())).ok, nomeAgora("Relíquias/")], [true, "Tesouros"]);
}
{
  /* Excluída e outra criada com o mesmo nome. */
  restaurar(PRONTO); const v = olhar(), velha = PEDIR_NOME["pela biblioteca"]("Novo", v), apagar = { acao: "organizar_homebrew", pedido: { tipo: "excluir_pasta", pastaId: id["Relíquias/"], visto: "Relíquias" }, operacaoId: op(), viu: v };
  organizar({ tipo: "excluir_pasta", pastaId: id["Relíquias/"] }); const outra = criarPasta("Relíquias nova"); organizar({ tipo: "renomear_pasta", pastaId: outra, nome: "Relíquias" }, { viu: olhar() });
  const antes = ver();
  t.igual("excluída, e outra criada com o mesmo nome: nem renomear nem excluir a antiga alcança a nova", [A(velha).ok, A(apagar).ok, ver()], [false, true, antes]);
}

t.grupo("Mover num aparelho e renomear em outro: as duas coisas ficam");
for (const n of [1, 5, 40]) {
  const pai = () => linhasDe("PASTAS").find((p) => p.id === id["Relíquias/"]).paiId, para = id["Campanha do Farol/"];
  restaurar(PRONTO); let v = olhar();
  for (let i = 0; i < n; i++) organizar(mover("Relíquias/", (n - i) % 2 ? "Campanha do Farol/" : "Campanha do Eclipse/"), { viu: olhar() });
  const r1 = organizar({ tipo: "renomear_pasta", pastaId: id["Relíquias/"], nome: "Achados", visto: "Relíquias" }, { viu: v }), a = [r1.ok, nomeAgora("Relíquias/"), pai() === para];
  restaurar(PRONTO); v = olhar();
  for (let i = 0; i < n; i++) organizar({ tipo: "renomear_pasta", pastaId: id["Relíquias/"], nome: i === n - 1 ? "Achados" : "Nome " + i }, { viu: olhar() });
  const r2 = organizar(mover("Relíquias/", "Campanha do Farol/"), { viu: v });
  t.igual(`${n} de um lado, uma do outro, nas duas ordens`, [a, [r2.ok, nomeAgora("Relíquias/"), pai() === para]], [[true, "Achados", true], [true, "Achados", true]]);
}
{
  restaurar(PRONTO); const v = olhar(), alvo = id["Campanha do Eclipse/Armas/"];
  organizar({ tipo: "renomear_pasta", pastaId: alvo, nome: "Arsenal da Luiza" }, { viu: olhar() });
  const vai = { tipo: "mover", itens: ["p:" + alvo], para: id["Campanha do Farol/"], nomes: { [alvo]: "Armas (2)" } }, onde = () => { const p = linhasDe("PASTAS").find((x) => x.id === alvo); return [p.nome, p.paiId]; };
  t.igual("mover com um nome escolhido para o conflito, depois de renomeada em outro aparelho: vai, com o nome de lá", [organizar(vai, { viu: v }).ok, onde()], [true, ["Arsenal da Luiza", id["Campanha do Farol/"]]]);
  restaurar(PRONTO); const v2 = olhar();
  organizar({ tipo: "renomear_pasta", pastaId: alvo, nome: "Rituais" }, { viu: olhar() });
  const r = recusa("  se o nome de lá também se repete no destino, pergunta de novo", () => organizar(vai, { viu: v2 }), "nomes_em_conflito");
  t.igual("  sobre o nome de agora", r.dados.conflitos.map((c) => [c.nome, c.sugestao]), [["Rituais", "Rituais (2)"]]);
}
{
  restaurar(PRONTO);
  for (let i = 0; i < 100; i++) { organizar({ tipo: "renomear_pasta", pastaId: id["Relíquias/"], nome: "N" + i }, { viu: olhar() }); organizar(mover("Relíquias/", i % 2 ? "" : "Campanha do Farol/"), { viu: olhar() }); }
  const p = linhasDe("PASTAS").find((x) => x.id === id["Relíquias/"]);
  t.ok(`duzentas operações numa pasta: a linha dela guarda ${String(p.movidoPor).split(" ").length} (${String(p.movidoPor).length} caracteres)`, String(p.movidoPor).split(" ").length <= 6 && String(p.movidoPor).length < 140, p.movidoPor);
}

/* =====================================================================
   H · OS FILHOS NO LUGAR DA PASTA
   ===================================================================== */

t.grupo("H · Excluir só a pasta: os filhos ficam no lugar dela");
{
  const doCaio = () => { restaurar(PRONTO); ["Campanha do Eclipse", "Campanha do Farol", "Relíquias", "Campanha do Farol/Armas", "Campanha do Farol/Rituais"].forEach((p) => criarPasta(p, C)); };
  const quer = "Campanha do Eclipse() Armas() Rituais() Relíquias()", daAna = Object.assign({}, id);
  doCaio(); organizar({ tipo: "excluir_pasta", pastaId: id["Campanha do Farol/"] }, null, C);
  t.igual("numa conta que nunca arrumou nada", [ver(C), ver(entrar("caio")), cru(C).arvore], [quer, quer, quer]);
  doCaio(); organizar(mover("Relíquias/", "", { lugar: "fim" }), null, C); organizar({ tipo: "excluir_pasta", pastaId: id["Campanha do Farol/"] }, null, C);
  t.igual("numa que já tinha posições", [ver(C), cru(C).arvore], [quer, quer]);
  Object.assign(id, daAna);
}
restaurar(CONFERIR);
{
  /* Pastas, criações e favoritos misturados, dentro e fora, com descendentes. */
  criar(B, "Runa de Sal", { visibilidade: "publico" }); const caixa = criarPasta("Caixa");
  ["Medalhão de Vidro", "Campanha do Farol/", "Outra 2"].forEach((n) => organizar(mover(n, "Caixa/", { lugar: "fim" })));
  organizar({ tipo: "favoritar", itens: [ch("*Runa de Sal")], para: caixa }); organizar(mover("*Runa de Sal", "Caixa/", { depois: ch("Medalhão de Vidro"), lugar: "entre", antes: ch("Campanha do Farol/") }));
  const dentro = "Medalhão de Vidro *Runa de Sal Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol)) Outra 2", MISTURA = fotografar();
  t.ok("a pasta, misturada", ver().includes("Caixa(" + dentro + ")"), ver());
  const inicio = ver();
  organizar({ tipo: "excluir_pasta", pastaId: caixa });
  t.igual("os filhos entram no lugar dela, na ordem que tinham, com o que há dentro de cada um", [ver(), ver(entrar("ana")), cru().sobras], [inicio.replace("Caixa(" + dentro + ")", dentro), inicio.replace("Caixa(" + dentro + ")", dentro), 0]);
  restaurar(MISTURA); organizar(mover("Caixa/", "Relíquias/"));
  organizar({ tipo: "excluir_pasta", pastaId: caixa });
  t.ok("dentro de outra pasta, idem", ver().includes("Relíquias(" + dentro + ")") && !cru().sobras, ver());
  restaurar(MISTURA); criarPasta("Caixa/Relíquias"); const antes = tudo();
  const r = organizar({ tipo: "excluir_pasta", pastaId: caixa });
  t.igual("uma de dentro tem o nome de uma de fora: pergunta antes, e cancelar não custa nada", [r.erro, r.dados.conflitos.map((c) => [c.nome, c.sugestao]), tudo() === antes], ["nomes_em_conflito", [["Relíquias", "Relíquias (2)"]], true]);
  const ok = organizar({ tipo: "excluir_pasta", pastaId: caixa, nomes: { [id["Caixa/Relíquias/"]]: "Relíquias (2)" } });
  t.ok("  com o nome decidido, sobe tudo", ok.ok && ver().includes("Relíquias (2)()") && ver().includes(" Relíquias(") && !cru().sobras, ver());
}

/* =====================================================================
   PEDIDOS PRESOS NA REDE
   ===================================================================== */

t.grupo("O que ficou preso na rede não passa por cima do que veio depois");
{
  restaurar(PRONTO); const x = id.Solta;
  let presa = edicao(A, x, { nome: "Solta (rascunho)", visibilidade: "publico" }); editar("Solta", { nome: "Solta Afiada" });
  const r = recusa("uma edição, depois de outra", () => A(copia(presa)), "homebrew_editado");
  t.igual("  a recusa diz como ela está agora", [r.dados.id, r.dados.nome, r.dados.visibilidade, r.dados.atualizadoEm], [x, "Solta Afiada", "privado", linha(x).atualizadoEm]);
  t.ok("  confirmada sobre a de agora, vale", A(Object.assign(copia(presa), { base: r.dados.atualizadoEm })).ok && linha(x).nome === "Solta (rascunho)");

  restaurar(PRONTO); visivel(A, x, "publico"); presa = edicao(A, x, { descricao: "Outra." }); visivel(A, x, "privado");
  recusa("uma edição de quando era pública, depois de tornada privada", () => A(copia(presa)), "homebrew_editado");
  t.igual("  continua fora de Públicas", publicasDe(B).includes("Solta"), false);
  restaurar(PRONTO); const publicar = { acao: "visibilidade_homebrew", homebrewId: x, visibilidade: "publico", visto: linha(x).atualizadoEm }; A(copia(publicar)); visivel(A, x, "privado");
  recusa("“publicar” repetido, depois de tornada privada", () => A(copia(publicar)), "homebrew_editado");
  restaurar(PRONTO); presa = edicao(A, x, { descricao: "A mesma." }); const primeira = A(copia(presa));
  t.igual("a mesma edição repetida (a resposta se perdeu) é a mesma", [A(copia(presa)).repetida, A(copia(presa)).dados.atualizadoEm, linha(x).rev], [true, primeira.dados.atualizadoEm, primeira.rev]);

  /* Uma correção sobre uma tentativa que entrou sem resposta. */
  const corrigida = Object.assign(copia(presa), { tentativa: 2, anteriores: [copia(presa.dados)], dados: Object.assign(copia(presa.dados), { descricao: "Corrigida." }) });
  t.igual("  e a correção dela também entra", [A(copia(corrigida)).ok, inteira(A, x).descricao], [true, "Corrigida."]);
  editar("Solta", { descricao: "De outro aparelho." });
  recusa("  mas não sobre a edição de outra pessoa ou aparelho", () => A(copia(corrigida)), "homebrew_editado");

  restaurar(PRONTO); const img = () => A({ acao: "ler_imagem_criatura", criaturaId: x }).dados.imagem, vista = linhasDe("CRIATURAS_IMAGENS").find((i) => i.criaturaId === x).atualizadoEm;
  A({ acao: "salvar_imagem_criatura", criaturaId: x, imagem: PNG + "AAAA", visto: vista });
  recusa("uma imagem, depois de outra", () => A({ acao: "salvar_imagem_criatura", criaturaId: x, imagem: PNG, visto: vista }), "imagem_mudou");
  recusa("tirar a imagem, depois de trocada", () => A({ acao: "salvar_imagem_criatura", criaturaId: x, imagem: "", visto: vista }), "imagem_mudou");
  t.igual("  a que ficou é a última", img(), PNG + "AAAA");
  recusa("excluir uma criação que mudou depois de conferida", () => A({ acao: "excluir_homebrew", homebrewId: x, visto: "2020-01-01T00:00:00.000Z" }), "homebrew_editado");
  t.ok("uma página de antes, que não diz o que viu, continua funcionando", A({ acao: "salvar_homebrew", dados: Object.assign(inteira(A, x), { nome: "Sem versão" }) }).ok && linha(x).nome === "Sem versão" && A({ acao: "salvar_imagem_criatura", criaturaId: x, imagem: PNG }).ok && A({ acao: "excluir_homebrew", homebrewId: x }).ok);
}

t.grupo("As ações de pasta de uma página de antes");
{
  restaurar(PRONTO); const X = { acao: "criar_pasta_homebrew", nome: "Bestiário", operacaoId: op() }, r1 = A(copia(X));
  t.igual("criar, repetido", [r1.ok, A(copia(X)).dados.id === r1.dados.id, linhasDe("PASTAS").filter((p) => p.nome === "Bestiário").length], [true, true, 1]);
  organizar({ tipo: "excluir_pasta", pastaId: r1.dados.id }); ambiente.cache.clear();
  t.ok("  depois de excluída: não volta", !A(copia(X)).ok && ver() === FAROL, ver());
  for (let i = 0; i < 130; i++) { const p = novaPasta(); organizar({ tipo: "criar_pasta", pasta: { id: p, nome: "P" }, para: "" }); organizar({ tipo: "excluir_pasta", pastaId: p }); }
  ambiente.cache.clear();
  t.ok("  nem 260 operações depois", !A(copia(X)).ok && ver() === FAROL, ver());
  restaurar(PRONTO); pastaNova("Relíquias/", "Tesouros da Luiza");
  recusa("excluir a pasta com o nome de antes na pergunta", () => A({ acao: "excluir_pasta_homebrew", pastaId: id["Relíquias/"], visto: "Relíquias" }), "nome_mudou");
  recusa("  pela biblioteca também", () => organizar({ tipo: "excluir_pasta", pastaId: id["Relíquias/"], visto: "Relíquias" }), "nome_mudou");
}

/* =====================================================================
   PACOTES
   ===================================================================== */

t.grupo("Pacotes: o que se excluiu também não volta");
{
  const baú = () => {
    restaurar(PRONTO);
    const p = A({ acao: "salvar_pacote", opId: "op-pc-" + op(), dados: { nome: "Baú do Farol", sistema: "ordem", descricao: "Sintético.", visibilidade: "publico" }, conteudo: { adicionar: [id.Solta, id["Medalhão de Vidro"]] } });
    const l = B({ acao: "ler_pacote", pacoteId: p.dados.id });
    return { acao: "importar_pacote", pacoteId: p.dados.id, rev: l.rev, opId: "op-imp-sintetica-01", entradas: l.dados.entradas.map((e) => e.id) };
  };
  const doBeto = () => linhasDe("HOMEBREW").filter((h) => h.ownerId === B.id && /Solta|Medalhão/.test(h.nome));
  const orfas = () => linhasDe("CRIATURAS_IMAGENS").filter((i) => !linha(i.criaturaId)).length;
  let X = baú(); const r1 = B(copia(X)), copias = r1.dados.copiados.map((x) => x.homebrewId);
  t.igual("importar traz as duas; repetir não traz de novo", [copias.length, B(copia(X)).ok, doBeto().length], [2, true, 2]);
  B({ acao: "excluir_homebrew", homebrewId: copias[0] }); ambiente.cache.clear(); const r2 = B(copia(X));
  t.igual("uma cópia excluída não volta com o mesmo envio; a outra continua", [r2.ok, doBeto().length, linha(copias[0]), orfas()], [true, 1, null, 0]);
  t.ok("  e a resposta diz qual ficou de fora", (r2.dados.falhas || []).length === 1, JSON.stringify(r2.dados));
  B({ acao: "excluir_homebrew", homebrewId: copias[1] }); ambiente.cache.clear(); B(copia(X));
  t.igual("  nem as duas", doBeto().length, 0);
  t.igual("importar de novo por vontade própria traz outras", [B(Object.assign(copia(X), { opId: "op-imp-sintetica-02" })).dados.copiados.length, doBeto().length, doBeto().some((h) => copias.includes(h.id))], [2, 2, false]);

  const ruins = []; let n = 0;
  for (const perderBuffer of [false, true]) for (let k = 1; k <= 40; k++) {
    X = baú(); ambiente.novaExecucao(); ambiente.matarEm({ escritas: true, vez: k, perderBuffer }); B(copia(X));
    const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); ambiente.cache.clear(); if (!morreu) break; n++;
    const r = B(copia(X));
    if (!r.ok || doBeto().length !== 2 || orfas()) ruins.push([k, perderBuffer, r.erro || "ok", doBeto().length, orfas()]);
  }
  t.ok(`encerrada em cada gravação e enviada de novo (${n} casos): duas cópias, sem repetir`, n > 4 && !ruins.length, JSON.stringify(ruins.slice(0, 5)));

  restaurar(PRONTO);
  const P = { acao: "salvar_pacote", opId: "op-pc-sintetica-77", dados: { nome: "Baú do Farol", sistema: "ordem", descricao: "Sintético.", visibilidade: "publico" }, conteudo: { adicionar: [id.Solta] } }, p1 = A(copia(P));
  t.igual("criar um pacote, repetido: o mesmo", [p1.ok, A(copia(P)).dados.id === p1.dados.id, linhasDe("PACOTES_HOMEBREW").length], [true, true, 1]);
  A({ acao: "excluir_pacote", pacoteId: p1.dados.id }); ambiente.cache.clear();
  t.igual("  excluído: o pedido de novo não o refaz, nem para os outros", [A(copia(P)).ok, linhasDe("PACOTES_HOMEBREW").length, B({ acao: "listar_pacotes", escopo: "publicos" }).dados.length], [false, 0, 0]);
  t.ok("  e outro igual, por vontade própria, é outro", A(Object.assign(copia(P), { opId: "op-pc-sintetica-78" })).ok && linhasDe("PACOTES_HOMEBREW").length === 1);
}

t.fim();
