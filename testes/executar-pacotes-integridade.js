/* =====================================================================
   R.A.M.A. — testes: um pacote de Homebrew, inteiro ou por terminar
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-pacotes-integridade.js
       deno run --allow-read testes/executar-pacotes-integridade.js --servico-avancado

   O backend de verdade no Apps Script simulado, com a execução encerrada em
   CADA gravação da exclusão, da criação, da alteração e da importação de um
   pacote, com e sem o buffer perdido; a recuperação por outra sessão, também
   ela encerrada; uma leitura falhando no meio; outra conta lendo enquanto
   isso acontece; e o que versões antigas deixaram, recolhido só com prova.
   As letras D são os critérios da Rodada 7D. Confere as linhas cruas das
   abas, não só o que o site mostra. Dados sintéticos.

   O que isto NÃO prova: o simulador imita as garantias documentadas do
   Google, não as mede.
   ===================================================================== */

import { ambiente, t, A, B, C, entrar, id, op, PNG, criar, linhasDe, folha, fotografar, restaurar, PRONTO } from "./biblioteca-cenario.js";

const copia = (x) => JSON.parse(JSON.stringify(x));
const PC = ["PACOTES_HOMEBREW", "PACOTES_HOMEBREW_ENTRADAS", "PACOTES_HOMEBREW_IMAGENS", "PACOTES_HOMEBREW_CAPAS", "PACOTES_HOMEBREW_IMPORTACOES"];
const pacoteDa = (aba, l) => aba === PC[0] ? l.id : l.pacoteId;
/* Quantas linhas de um pacote há em cada aba, e tudo o que não é dele. */
const dele = (pid) => PC.map((a) => linhasDe(a).filter((l) => pacoteDa(a, l) === pid).length).join("/");
const NADA = "0/0/0/0/0";
const alheio = (pid) => JSON.stringify(PC.map((a) => linhasDe(a).filter((l) => pacoteDa(a, l) !== pid))
  .concat(["HOMEBREW", "CRIATURAS_IMAGENS", "HOMEBREW_FAVORITOS", "PASTAS", "PERSONAGENS_ORGANIZACAO", "PERSONAGENS"].map((a) => linhasDe(a))));
/* Uma linha que saiu não guarda nada além da hora em que saiu. */
const restos = () => PC.concat("CRIATURAS_IMAGENS").reduce((n, a) => { const f = folha(a), hora = f.linhas[0].indexOf(a === PC[1] ? "copiadoEm" : "atualizadoEm"); return n + f.linhas.slice(1).filter((l) => l[0] === "" && l.some((c, i) => i !== hora && c !== "")).length; }, 0);
const semHomebrew = () => { const h = new Set(linhasDe("HOMEBREW").map((x) => x.id)); return linhasDe("CRIATURAS_IMAGENS").filter((i) => !h.has(String(i.criaturaId).split("#")[0])).length; };
/* Os pacotes como a pessoa os descreveria, sem ids nem datas. */
const retrato = () => JSON.stringify(linhasDe(PC[0]).map((p) => {
  const imagem = new Set(linhasDe(PC[2]).map((i) => i.entradaId));
  return [p.nome, p.ownerId, p.estado, Number(p.qtd), p.temCapa, linhasDe(PC[3]).filter((c) => c.pacoteId === p.id).length, linhasDe(PC[4]).filter((r) => r.pacoteId === p.id).length,
    linhasDe(PC[1]).filter((e) => e.pacoteId === p.id).sort((a, b) => a.ordem - b.ordem).map((e) => [e.nome, JSON.parse(e.dadosJson).descricao, imagem.has(e.id)]), linhasDe(PC[2]).filter((i) => i.pacoteId === p.id).length];
}).sort());

const pedidos = {};
function pacote(F, nome, ids, extra) {
  const X = pedidos[nome] = Object.assign({ acao: "salvar_pacote", opId: "op-pc-" + op(), dados: { nome, sistema: "ordem", descricao: "Sintético: " + nome + ".", visibilidade: "publico" }, conteudo: { adicionar: ids } }, extra), r = F(copia(X));
  if (!r.ok) throw new Error("não criou o pacote " + nome + ": " + JSON.stringify(r));
  return r.dados.id;
}
const entradas = (pid) => linhasDe(PC[1]).filter((e) => e.pacoteId === pid);
const pedidoDeImportar = (F, pid, quais) => { const l = F({ acao: "ler_pacote", pacoteId: pid }); return { acao: "importar_pacote", pacoteId: pid, rev: l.rev, opId: "op-imp-" + op(), entradas: l.dados.entradas.filter((e) => !quais || quais.includes(e.nome)).map((e) => e.id) }; };
function importar(F, pid, quais) { const r = F(pedidoDeImportar(F, pid, quais)); if (!r.ok || r.dados.falhas.length) throw new Error("não importou: " + JSON.stringify(r)); return r.dados.copiados.map((x) => x.homebrewId); }
const CAPA = { capa: { acao: "trocar", imagem: PNG + "CAPA" } };
const listar = (F, escopo) => F({ acao: "listar_pacotes", escopo: escopo || "meus" });
const aparece = (F, pid, escopo) => { const r = listar(F, escopo); return r.ok ? r.dados.some((p) => p.id === pid) : r.erro; };

/* ---------- partidas ---------- */

restaurar(PRONTO);
const daBeto = ["Farol 1", "Farol 2"].map((n) => criar(B, n, { visibilidade: "publico" }));
daBeto.forEach((x, i) => B({ acao: "salvar_imagem_criatura", criaturaId: x, imagem: PNG + "BETO" + i, visto: "" }));
/* Outros pacotes antes e depois, nas mesmas abas: uma linha que se
   deslocasse apareceria neles. */
const doBeto = pacote(B, "Do Beto", daBeto, CAPA); importar(C, doBeto); importar(A, doBeto, ["Farol 1"]);
const outroDaAna = pacote(A, "Outro da Ana", [id["Revólver da Vigília"], id["Luz do Farol"]], CAPA); importar(B, outroDaAna);
const SEM_ALVO = fotografar();
const simples = pacote(A, "Baú do Farol", [id.Solta, id["Medalhão de Vidro"]]), pedidoSimples = pedidos["Baú do Farol"];
const doBeto2 = pacote(B, "Do Beto 2", daBeto.slice(1), CAPA);
const SIMPLES = fotografar();
restaurar(SEM_ALVO);
const cheio = pacote(A, "Baú do Farol", [id.Solta, id["Medalhão de Vidro"], id["Revólver da Vigília"]], CAPA), pedidoCheio = pedidos["Baú do Farol"];
const CODIGO = A({ acao: "codigo_pacote", pacoteId: cheio, tipo: "gerar" }).dados.codigo;
const copiasB = importar(B, cheio), copiasC = importar(C, cheio, ["Medalhão de Vidro"]);
const doBeto3 = pacote(B, "Do Beto 2", daBeto.slice(1), CAPA);
const CHEIO = fotografar();
const PARTIDAS = [
  { nome: "duas entradas e uma imagem", foto: SIMPLES, pid: simples, X: pedidoSimples, tem: "1/2/1/0/0", outro: doBeto2 },
  { nome: "capa, imagens e recibos de duas contas", foto: CHEIO, pid: cheio, X: pedidoCheio, tem: "1/3/2/1/4", outro: doBeto3 },
];
const EXCLUIR = (p) => ({ acao: "excluir_pacote", pacoteId: p.pid });

t.grupo("O cenário");
for (const p of PARTIDAS) { restaurar(p.foto); t.igual(p.nome + ": as linhas do pacote", dele(p.pid), p.tem); }

/* Encerra na k-ésima gravação. → não morreu: já não há k-ésima. */
function encerrar(k, F, corpo, perderBuffer) {
  ambiente.matarEm({ escritas: true, vez: k, perderBuffer }); F(copia(corpo));
  const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); ambiente.cache.clear();
  return morreu;
}
const JEITOS = [false, true]; // com as gravações já feitas na planilha, ou perdidas até o último flush
/* Uma função do backend chamada direto: outra execução, sem nada em memória. */
const direto = (fn) => { ambiente.novaExecucao(); globalThis._EXEC = null; try { return fn(); } finally { globalThis._EXEC = null; } };
const sobras = () => direto(globalThis.sobrasDoHomebrew);

/* =====================================================================
   D1, D2, D4, D5 e D6 · A EXCLUSÃO ENCERRADA EM CADA GRAVAÇÃO
   ===================================================================== */

for (const p of PARTIDAS) {
  t.grupo("D1 a D6 · Excluir um pacote com " + p.nome);
  restaurar(p.foto); const fora = alheio(p.pid), r0 = A(EXCLUIR(p));
  t.igual("sem interrupção: nada dele fica, e nada do que não é dele muda", [r0.ok, dele(p.pid), restos(), alheio(p.pid) === fora], [true, NADA, 0, true]);
  const ruins = [], vistos = { inteiro: 0, saindo: 0 }; let N = 0;
  for (const perderBuffer of JEITOS) for (let k = 1; k < 60; k++) {
    restaurar(p.foto); if (!encerrar(k, A, EXCLUIR(p), perderBuffer)) break; N++;
    const onde = `gravação ${k}${perderBuffer ? ", buffer perdido" : ""}`, linha = linhasDe(PC[0]).find((l) => l.id === p.pid), saindo = !linha || linha.estado !== "pronto";
    vistos[saindo ? "saindo" : "inteiro"]++;
    if (!linha && dele(p.pid) !== NADA) ruins.push(`${onde}: sem a linha do pacote e com ${dele(p.pid)}`);
    if (linha && !saindo && dele(p.pid) !== p.tem) ruins.push(`${onde}: ainda à vista e com ${dele(p.pid)}`);
    /* Outra conta: ou o pacote inteiro, ou nada dele. */
    const lido = B({ acao: "ler_pacote", pacoteId: p.pid }), n = Number(p.tem.split("/")[1]);
    if (saindo ? lido.ok || aparece(B, p.pid, "publicos") || Object.keys(B({ acao: "ler_capas_pacotes", pacoteIds: [p.pid] }).dados).length || B({ acao: "abrir_pacote_codigo", codigo: CODIGO }).ok
      : !lido.ok || lido.dados.entradas.length !== n || !lido.dados.entradas.every((e) => e.dados.descricao)) ruins.push(`${onde}: outra conta vê ${JSON.stringify(lido).slice(0, 120)}`);
    /* Outra sessão da dona abre a lista: a exclusão que começou termina. */
    const F = entrar("ana"), naLista = aparece(F, p.pid);
    if (naLista !== !saindo || dele(p.pid) !== (saindo ? NADA : p.tem)) ruins.push(`${onde}, ao abrir a lista: ${naLista} ${dele(p.pid)}`);
    /* A resposta se perdeu: ela exclui de novo, e o pedido que criou chega atrasado. */
    const r = F(EXCLUIR(p)); if (!r.ok && r.erro !== "nao_encontrado") ruins.push(`${onde}, repetição: ${r.erro}`);
    ambiente.cache.clear(); const volta = F(copia(p.X));
    if (volta.ok || volta.detalhe !== "pacote_excluido") ruins.push(`${onde}, o pedido que criou: ${JSON.stringify(volta).slice(0, 120)}`);
    F(EXCLUIR(p)); listar(F);
    if (dele(p.pid) !== NADA || restos() || alheio(p.pid) !== fora || linhasDe(PC[0]).some((l) => l.nome === "Baú do Farol")) ruins.push(`${onde}, no fim: ${dele(p.pid)} restos ${restos()} alheio ${alheio(p.pid) === fora}`);
  }
  t.ok(`encerrada em cada uma, com e sem o buffer (${N} casos): ${vistos.inteiro} com o pacote inteiro, ${vistos.saindo} já fora do ar e recolhidas depois`, !ruins.length && vistos.inteiro > 0 && vistos.saindo > 8, ruins.slice(0, 3).join(" ; "));

  /* D3: a recuperação também morre, em cada gravação dela; e depois outra. */
  const duplas = []; let casos = 0;
  for (let k = 2; k < 60; k++) {
    restaurar(p.foto); if (!encerrar(k, A, EXCLUIR(p))) break;
    if (!linhasDe(PC[0]).some((l) => l.id === p.pid && l.estado === "excluindo")) continue;
    const parada = fotografar();
    for (let j = 1; j < 60; j++) {
      restaurar(parada); const morreu = encerrar(j, A, { acao: "listar_pacotes", escopo: "meus" }, j % 2 === 0);
      const onde = `${k}/${j}`, sem = !linhasDe(PC[0]).some((l) => l.id === p.pid);
      if (sem && dele(p.pid) !== NADA) duplas.push(`${onde}: ficou sem a linha e com ${dele(p.pid)}`);
      if (aparece(B, p.pid, "publicos") || B({ acao: "ler_pacote", pacoteId: p.pid }).ok) duplas.push(`${onde}: voltou para outra conta`);
      /* A segunda recuperação morre num ponto que varia; a terceira termina. */
      encerrar(1 + (j * 7 + k) % 9, A, { acao: "listar_pacotes", escopo: "meus" }, j % 3 === 0);
      if (aparece(A, p.pid) !== false || dele(p.pid) !== NADA || restos() || alheio(p.pid) !== fora) duplas.push(`${onde}: ${dele(p.pid)} restos ${restos()} alheio ${alheio(p.pid) === fora}`);
      const antes = JSON.stringify(PC.map((a) => folha(a).linhas)); listar(A); A(EXCLUIR(p));
      if (JSON.stringify(PC.map((a) => folha(a).linhas)) !== antes) duplas.push(`${onde}: concluída, ainda mexeu na planilha`);
      if (A(copia(p.X)).ok) duplas.push(`${onde}: o pedido que criou trouxe o pacote de volta`);
      casos++; if (!morreu) break;
    }
  }
  t.ok(`D3 · a recuperação encerrada em cada gravação, e a seguinte também (${casos} casos): termina, sem dano`, !duplas.length && casos > 40, duplas.slice(0, 3).join(" ; "));

  /* D8: uma leitura que falha não prova nada. */
  const falhas = []; let lidas = 0;
  for (const quem of ["a exclusão", "a recuperação"]) for (let j = 1; j < 80; j++) {
    restaurar(p.foto); if (quem === "a recuperação") encerrar(5, A, EXCLUIR(p));
    ambiente.novaExecucao(); ambiente.falharUmaVez({ metodo: "getValues", vez: j });
    const r = quem === "a exclusão" ? A(EXCLUIR(p)) : listar(A), usou = !ambiente.ganchosPendentes(); ambiente.removerGanchos(); ambiente.cache.clear();
    const linha = linhasDe(PC[0]).find((l) => l.id === p.pid);
    if (alheio(p.pid) !== fora || (!linha && dele(p.pid) !== NADA) || (r.ok && quem === "a recuperação" && r.dados.some((x) => x.id === p.pid))) falhas.push(`${quem}, leitura ${j}: ${r.erro || "ok"} ${dele(p.pid)}`);
    if (quem === "a exclusão" && !r.ok && linha && linha.estado === "pronto" && dele(p.pid) !== p.tem) falhas.push(`${quem}, leitura ${j}: recusada, e com ${dele(p.pid)}`);
    if (!usou) break;
    lidas++;
    A(EXCLUIR(p)); listar(A);
    if (dele(p.pid) !== NADA || alheio(p.pid) !== fora) falhas.push(`${quem}, leitura ${j}, depois: ${dele(p.pid)}`);
  }
  t.ok(`D8 · uma leitura que falha, em cada ponto (${lidas}): nada se perde fora dele, e a vez seguinte termina`, !falhas.length && lidas > 10, falhas.slice(0, 3).join(" ; "));
  const semGravar = [];
  restaurar(p.foto); encerrar(4, A, EXCLUIR(p)); const parada = fotografar();
  for (let j = 1; j < 40; j++) { restaurar(parada); ambiente.falharUmaVez({ escritas: true, vez: j }); const r = listar(A), usou = !ambiente.ganchosPendentes(); ambiente.removerGanchos(); if (!r.ok || r.dados.some((x) => x.id === p.pid)) semGravar.push(`${j}: ${r.erro || "mostrou"}`); listar(A); if (dele(p.pid) !== NADA || alheio(p.pid) !== fora) semGravar.push(`${j}, depois: ${dele(p.pid)}`); if (!usou) break; }
  t.ok("  nem uma gravação que falha: a lista abre, e o resto fica para a vez seguinte", !semGravar.length, semGravar.slice(0, 3).join(" ; "));
  restaurar(parada); ambiente.novaExecucao(); ambiente.trava.negar = true; const ocupada = listar(A); ambiente.trava.negar = false;
  t.igual("  com a trava ocupada, a lista abre sem o pacote e sem esperar por ele", [ocupada.ok, ocupada.dados.some((x) => x.id === p.pid), aparece(A, p.pid), dele(p.pid)], [true, false, false, NADA]);
}

t.grupo("D5 · O que outras contas já tinham importado");
{
  restaurar(CHEIO);
  const ver = (F, l) => JSON.stringify(l.map((x) => { const r = F({ acao: "ler_homebrew", homebrewId: x }).dados, i = F({ acao: "ler_imagem_criatura", criaturaId: x }).dados; return [r.nome, r.descricao, r.meu, i.imagem]; })), antes = [ver(B, copiasB), ver(C, copiasC)];
  A(EXCLUIR(PARTIDAS[1]));
  t.ok("as cópias de cada uma continuam, com as imagens", ver(B, copiasB) === antes[0] && ver(C, copiasC) === antes[1] && antes[0].includes(PNG.slice(0, 40)));
  t.igual("  e são delas: editar e excluir seguem funcionando", [B({ acao: "visibilidade_homebrew", homebrewId: copiasB[0], visibilidade: "publico" }).ok, B({ acao: "excluir_homebrew", homebrewId: copiasB[1] }).ok, ver(C, copiasC) === antes[1]], [true, true, true]);
  t.igual("outra conta não exclui o que não é dela, nem o que já saiu", [(restaurar(CHEIO), B(EXCLUIR(PARTIDAS[1])).erro), dele(cheio), C(EXCLUIR(PARTIDAS[1])).erro], ["nao_encontrado", PARTIDAS[1].tem, "nao_encontrado"]);
}

/* =====================================================================
   D7 · ENQUANTO UMA EXCLUSÃO ESTÁ POR TERMINAR
   ===================================================================== */

t.grupo("D7 · Outros pacotes e outras contas, com uma exclusão por terminar");
{
  const p = PARTIDAS[1], ruins = []; let N = 0;
  const trabalhar = () => {
    const erros = [], fez = (quem, r) => { if (!r.ok || (r.dados && r.dados.falhas && r.dados.falhas.length)) erros.push(quem + ": " + (r.erro || "falhas")); return r; };
    const novo = fez("B cria", B({ acao: "salvar_pacote", opId: "op-pc-" + op(), dados: { nome: "Novo do Beto", sistema: "ordem", descricao: "", visibilidade: "publico" }, conteudo: { adicionar: daBeto }, capa: CAPA.capa }));
    fez("C importa de B", C(pedidoDeImportar(C, novo.dados.id)));
    const l = B({ acao: "ler_pacote", pacoteId: doBeto });
    fez("B altera", B({ acao: "salvar_pacote", pacoteId: doBeto, rev: l.rev, opId: "op-pc-" + op(), dados: { nome: "Do Beto", sistema: "ordem", descricao: "", visibilidade: "publico" }, conteudo: { manter: [l.dados.entradas[1].id], adicionar: [] }, capa: { acao: "remover" } }));
    fez("B exclui", B({ acao: "excluir_pacote", pacoteId: p.outro }));
    const a = A({ acao: "ler_pacote", pacoteId: outroDaAna });
    fez("A altera outro", A({ acao: "salvar_pacote", pacoteId: outroDaAna, rev: a.rev, opId: "op-pc-" + op(), dados: { nome: "Outro da Ana", sistema: "ordem", descricao: "", visibilidade: "publico" }, conteudo: { manter: a.dados.entradas.map((e) => e.id), atualizar: [a.dados.entradas[0].id], adicionar: [id["Espingarda Antiga"]] } }));
    return erros;
  };
  restaurar(p.foto); A(EXCLUIR(p)); const semQueda = trabalhar(), esperado = retrato();
  for (const perderBuffer of JEITOS) for (let k = 1; k < 60; k++) {
    restaurar(p.foto); if (!encerrar(k, A, EXCLUIR(p), perderBuffer)) break; N++;
    const comecou = linhasDe(PC[0]).some((l) => l.id === p.pid && l.estado === "excluindo") || dele(p.pid) === NADA, erros = trabalhar(), fim = retrato();
    if (!comecou) A(EXCLUIR(p));
    if (erros.length || (comecou ? fim : retrato()) !== esperado || dele(p.pid) !== NADA || restos() || semHomebrew()) ruins.push(`${k}${perderBuffer ? "p" : ""}: ${erros} ${retrato() === esperado} ${dele(p.pid)}`);
  }
  t.ok(`criar, importar, alterar e excluir outros logo depois da queda (${N} casos): cada um fica como ficaria sem ela`, !semQueda.length && !ruins.length && N > 20, semQueda.concat(ruins).slice(0, 3).join(" ; "));
}

/* =====================================================================
   CRIAR, ALTERAR E IMPORTAR, ENCERRADOS EM CADA GRAVAÇÃO
   ===================================================================== */

t.grupo("Criar, alterar e importar, encerrados em cada gravação e repetidos");
{
  const p = PARTIDAS[1];
  const alteracao = () => { const l = A({ acao: "ler_pacote", pacoteId: p.pid }); return { acao: "salvar_pacote", pacoteId: p.pid, rev: l.rev, opId: "op-pc-" + op(), dados: { nome: "Baú do Farol", sistema: "ordem", descricao: "Outra.", visibilidade: "publico" }, conteudo: { manter: l.dados.entradas.filter((e) => e.nome !== "Solta").map((e) => e.id), atualizar: l.dados.entradas.filter((e) => /Rev/.test(e.nome)).map((e) => e.id), adicionar: [id["Espingarda Antiga"], id["Luz do Farol"]] }, capa: { acao: "trocar", imagem: PNG + "OUTRA" } }; };
  for (const [nome, foto, F, montar, quantos] of [
    ["criar, com capa", SEM_ALVO, A, () => Object.assign(copia(pedidoCheio), { opId: "op-pc-" + op() }), 12],
    ["alterar: uma sai, uma se atualiza, duas entram, e a capa troca", CHEIO, A, alteracao, 18],
    ["importar três, com imagens", SEM_ALVO, B, null, 8],
  ]) {
    let base = foto;
    if (!montar) { restaurar(foto); pacote(A, "Baú do Farol", pedidoCheio.conteudo.adicionar, CAPA); base = fotografar(); }
    restaurar(base); const X = montar ? montar() : pedidoDeImportar(B, linhasDe(PC[0]).find((l) => l.nome === "Baú do Farol").id), partida = fotografar(), n = linhasDe("HOMEBREW").length;
    const r0 = F(copia(X)), esperado = retrato(), criadas = linhasDe("HOMEBREW").length - n, imagens = linhasDe("CRIATURAS_IMAGENS").length;
    const ruins = []; let N = 0;
    for (const perderBuffer of JEITOS) for (let k = 1; k < 60; k++) {
      restaurar(partida); if (!encerrar(k, F, X, perderBuffer)) break; N++;
      /* Por terminar, ele não está à vista de outra conta. */
      const meio = linhasDe(PC[0]).find((l) => l.nome === "Baú do Farol");
      if (montar && meio && meio.estado === "montando" && (C({ acao: "ler_pacote", pacoteId: meio.id }).ok || aparece(C, meio.id, "publicos"))) ruins.push(`${k}: outra conta viu por terminar`);
      const r = F(copia(X)), r2 = F(copia(X)), sobra = sobras();
      if (!r.ok || !r2.ok || retrato() !== esperado || linhasDe("HOMEBREW").length - n !== criadas || linhasDe("CRIATURAS_IMAGENS").length !== imagens || sobra.total || sobra.semProva || semHomebrew() || restos()) ruins.push(`${k}${perderBuffer ? "p" : ""}: ${r.erro || "ok"} ${retrato() === esperado} ${linhasDe("HOMEBREW").length - n} ${JSON.stringify([sobra.total, sobra.semProva])}`);
    }
    t.ok(`${nome} (${N} casos): repetir termina o mesmo, uma vez, sem sobra`, r0.ok && !ruins.length && N > quantos, ruins.slice(0, 3).join(" ; "));
  }
  /* Parada e abandonada: quem exclui o pacote leva também o que ela deixou. */
  const ruins = []; let N = 0;
  for (const perderBuffer of JEITOS) for (let k = 1; k < 60; k++) {
    restaurar(SEM_ALVO); const X = Object.assign(copia(pedidoCheio), { opId: "op-pc-" + op() }); if (!encerrar(k, A, X, perderBuffer)) break; N++;
    const meio = linhasDe(PC[0]).find((l) => l.nome === "Baú do Farol"); if (meio) { const r = A({ acao: "excluir_pacote", pacoteId: meio.id }); if (!r.ok || A(copia(X)).ok) ruins.push(`${k}: ${r.erro}`); }
    if (sobras().total || restos() || linhasDe(PC[0]).some((l) => l.nome === "Baú do Farol")) ruins.push(`criar ${k}: sobrou`);
  }
  restaurar(SEM_ALVO); const pid = pacote(A, "Baú do Farol", pedidoCheio.conteudo.adicionar, CAPA), base = fotografar();
  for (const perderBuffer of JEITOS) for (let k = 1; k < 60; k++) {
    restaurar(base); if (!encerrar(k, B, pedidoDeImportar(B, pid), perderBuffer)) break; N++;
    const chegaram = linhasDe("HOMEBREW").filter((h) => h.ownerId === B.id).map((h) => h.id), r = A({ acao: "excluir_pacote", pacoteId: pid });
    if (!r.ok || dele(pid) !== NADA || semHomebrew() || sobras().total || chegaram.some((x) => !linhasDe("HOMEBREW").some((h) => h.id === x))) ruins.push(`importar ${k}${perderBuffer ? "p" : ""}: ${dele(pid)} ${semHomebrew()}`);
  }
  t.ok(`parada e abandonada (${N} casos): excluir o pacote leva o que ela deixou, e as cópias que chegaram ficam`, !ruins.length && N > 24, ruins.slice(0, 3).join(" ; "));
}

/* =====================================================================
   QUEM LÊ ENQUANTO OUTRO PACOTE SAI
   ===================================================================== */

/* Outra execução, de outra pessoa, no meio desta. */
const outra = (fn) => { const e = globalThis._EXEC; globalThis._EXEC = null; const r = fn(); globalThis._EXEC = e; return r; };
t.grupo("Quem lê um pacote enquanto outro é excluído recebe só o que é dele");
{
  restaurar(PRONTO);
  const por = (F, x, y) => F({ acao: "salvar_imagem_criatura", criaturaId: x, imagem: PNG + y, miniatura: PNG + y + "mini", visto: "" });
  const secretas = ["Diário 1", "Diário 2", "Diário 3"].map((n) => { const x = criar(A, n, { descricao: "RESERVADO" }); por(A, x, "RESERVADO"); return x; }), dela = ["Farol 1", "Farol 2", "Farol 3"].map((n) => { const x = criar(B, n, { descricao: "do Beto" }); por(B, x, "BETO"); return x; });
  const sai = pacote(A, "Baú que sai", [id.Solta, id["Medalhão de Vidro"]], CAPA), Q = pacote(B, "Do Beto", dela, { capa: { acao: "trocar", imagem: PNG + "CAPABETO" } });
  pacote(A, "Reservado da Ana", secretas, { capa: { acao: "trocar", imagem: PNG + "RESERVADO" }, dados: { nome: "Reservado da Ana", sistema: "ordem", descricao: "RESERVADO", visibilidade: "privado" } });
  const LEITURA = fotografar(), e = entradas(Q).map((x) => x.id);
  for (const [que, X, certo] of [
    ["abrir", { acao: "ler_pacote", pacoteId: Q }, (r) => r.dados.entradas.length === 3 && r.dados.entradas.every((x) => x.dados.descricao === "do Beto" && x.temImagem)],
    ["as miniaturas", { acao: "ler_imagens_pacote", pacoteId: Q, entradas: e }, (r) => Object.values(r.dados).join() === Array(3).fill(PNG + "BETOmini").join()],
    ["as imagens inteiras", { acao: "ler_imagens_pacote", pacoteId: Q, entradas: e, completa: true }, (r) => Object.values(r.dados).join() === Array(3).fill(PNG + "BETO").join()],
    ["a capa", { acao: "ler_capas_pacotes", pacoteIds: [Q] }, (r) => r.dados[Q] === PNG + "CAPABETO"],
  ]) {
    const ruins = []; let N = 0;
    for (const depois of ["exclui", "exclui e cria outro"]) for (let k = 1; k < 40; k++) {
      restaurar(LEITURA); C({ acao: "sessao" }); let foi = false;
      ambiente.novaExecucao(); ambiente.antesDe({ metodo: "getValues", vez: k }, () => { foi = true; outra(() => { A({ acao: "excluir_pacote", pacoteId: sai }); if (depois !== "exclui") pacote(A, "Mais um reservado", secretas, { capa: { acao: "trocar", imagem: PNG + "RESERVADO" } }); }); });
      const r = C(X); ambiente.removerGanchos(); if (!foi) break; N++;
      if (JSON.stringify(r).includes("RESERVADO") || !r.ok || !certo(r)) ruins.push(`${depois}, leitura ${k}: ${r.erro || JSON.stringify(r).slice(0, 100)}`);
    }
    t.ok(`${que}: em cada leitura do pedido (${N} casos)`, !ruins.length && N >= 10, ruins.slice(0, 3).join(" ; "));
  }

  /* A linha que saiu descansa antes de receber outra coisa. */
  restaurar(LEITURA); const altura = () => PC.map((a) => folha(a).linhas.length), h0 = altura(); A({ acao: "excluir_pacote", pacoteId: sai }); const h1 = altura();
  const criarOutro = () => pacote(B, "Outro", dela.slice(0, 1), CAPA); criarOutro(); const h2 = altura();
  restaurar(LEITURA); A({ acao: "excluir_pacote", pacoteId: sai });
  PC.forEach((a) => { const f = folha(a); f.linhas.slice(1).forEach((l) => { if (l[0] === "") l.forEach((c, i) => { if (/^\d{4}-\d\d-\d\dT/.test(c)) l[i] = new Date(Date.parse(c) - 40 * 60000).toISOString(); }); }); }); globalThis.esquecerCabecalhos(); ambiente.novaExecucao(); ambiente.cache.clear();
  criarOutro(); const h3 = altura();
  t.igual("excluir não desloca linha nenhuma; criar logo depois não ocupa as que saíram; passados 35 minutos, ocupa", [h1.join() === h0.join(), h2.map((x, i) => x - h1[i]), h3.join() === h0.join()], [true, [1, 1, 1, 1, 0], true]);

  /* A vaga mais de cima é a mais reusada, e quase sempre acabou de vagar. Ela
     não pode esconder as outras, ou a aba cresce uma linha por exclusão. */
  const envelhecerMenosAPrimeira = (abas) => { abas.forEach((a) => { let n = 0; folha(a).linhas.slice(1).forEach((l) => { if (l[0] === "" && n++) l.forEach((c, i) => { if (/^\d{4}-\d\d-\d\dT/.test(c)) l[i] = new Date(Date.now() - 40 * 60000).toISOString(); }); }); }); globalThis.esquecerCabecalhos(); ambiente.novaExecucao(); ambiente.cache.clear(); };
  const vagas = (a) => folha(a).linhas.slice(1).filter((l) => l[0] === "").length, CI = "CRIATURAS_IMAGENS";
  restaurar(LEITURA); B({ acao: "excluir_pacote", pacoteId: Q }); envelhecerMenosAPrimeira(PC); const h4 = altura(), v4 = PC.map(vagas); criarOutro(); const h5 = altura();
  restaurar(LEITURA); dela.slice(1, 3).forEach((x, i) => { B({ acao: "salvar_imagem_criatura", criaturaId: x, imagem: PNG + "V" + i, visto: B({ acao: "ler_imagem_criatura", criaturaId: x }).dados.versao }); B({ acao: "excluir_homebrew", homebrewId: x }); });
  envelhecerMenosAPrimeira([CI]); const ci = [vagas(CI), folha(CI).linhas.length], nova = criar(B, "Depois das vagas"); B({ acao: "salvar_imagem_criatura", criaturaId: nova, imagem: PNG + "NOVA", visto: "" });
  t.igual("a primeira vaga ainda descansa: quem entra ocupa outra que já descansou, nas entradas, nas imagens de pacote e nas de criação", [v4.slice(1, 3).every((n) => n >= 2), h5.slice(1, 3).join() === h4.slice(1, 3).join(), ci[0] >= 2, folha(CI).linhas.length === ci[1], vagas(CI) === ci[0] - 1], [true, true, true, true, true]);
}

/* =====================================================================
   D9 · O QUE VERSÕES ANTIGAS DEIXARAM
   ===================================================================== */

t.grupo("D9 · O que exclusões antigas deixaram para trás");
{
  /* Como a v10.0 parava: a linha do pacote saía primeiro, e depois cada aba. */
  const tirar = (aba, quais) => { const f = folha(aba); f.linhas = f.linhas.filter((l, i) => !i || !quais(Object.fromEntries(f.linhas[0].map((c, j) => [c, l[j]])))); };
  const deixar = (pid, passos) => { PC.slice(0, passos).forEach((a) => tirar(a, (l) => pacoteDa(a, l) === pid)); globalThis.esquecerCabecalhos(); ambiente.novaExecucao(); ambiente.cache.clear(); };
  const contar = () => { const s = sobras(); return [s.total, s.semProva]; };
  const umLote = (n) => direto(() => globalThis.comTrava(() => globalThis.recolherSobrasDoHomebrew(n || 400)));
  const recolher = (n) => { let vezes = 1; while (!umLote(n).fim && vezes < 50) vezes++; return vezes; };
  const linhas = () => JSON.stringify(PC.concat("HOMEBREW", "CRIATURAS_IMAGENS").map((a) => linhasDe(a)));
  restaurar(CHEIO); t.igual("numa biblioteca sã, nada sobra e nada é ambíguo", contar(), [0, 0]);

  const p = PARTIDAS[1], ruins = [];
  for (const [passos, fica] of [[1, "0/3/2/1/4"], [2, "0/0/2/1/4"], [3, "0/0/0/1/4"], [4, "0/0/0/0/4"]]) {
    const total = fica.split("/").reduce((a, b) => a + Number(b), 0), fora = (restaurar(p.foto), alheio(p.pid));
    deixar(p.pid, passos);
    if (dele(p.pid) !== fica) ruins.push(`${passos}: o cenário deu ${dele(p.pid)}`);
    const antes = linhas(), c = contar(); if (c.join() !== [total, 0].join() || linhas() !== antes) ruins.push(`${passos}: contou ${c}, ou mexeu`);
    recolher(3);
    if (dele(p.pid) !== NADA || contar().join() !== "0,0" || alheio(p.pid) !== fora || restos()) ruins.push(`${passos}: ${dele(p.pid)} ${contar()}`);
    /* A dona também resolve, excluindo de novo, enquanto as entradas ou a capa
       disserem que era dela; outra conta, não. */
    restaurar(p.foto); deixar(p.pid, passos); const deB = B(EXCLUIR(p)), ainda = dele(p.pid), daDona = A(EXCLUIR(p));
    if (deB.ok || ainda !== fica || (passos <= 3 ? !daDona.ok || dele(p.pid) !== NADA : daDona.ok) || alheio(p.pid) !== fora) ruins.push(`${passos}, excluindo de novo: ${deB.erro} ${ainda} ${JSON.stringify(daDona)} ${dele(p.pid)}`);
  }
  t.ok("um pacote que saiu pela metade, em cada ponto: contado, recolhido em lotes, sem tocar no resto; ou excluído de novo por quem era dono", !ruins.length, ruins.slice(0, 3).join(" ; "));

  /* Encerrar o próprio recolhimento. */
  restaurar(p.foto); const fora = alheio(p.pid); deixar(p.pid, 1); const base = fotografar(), quedas = []; let N = 0;
  for (const perderBuffer of JEITOS) for (let k = 1; k < 40; k++) {
    restaurar(base); let morreu = false; globalThis._EXEC = null; ambiente.matarEm({ escritas: true, vez: k, perderBuffer }); try { globalThis.comTrava(() => globalThis.recolherSobrasDoHomebrew(400)); } catch (e) { /* morreu */ }
    morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); if (!morreu) break; N++;
    if (alheio(p.pid) !== fora) quedas.push(`${k}: mexeu fora`); recolher(); if (dele(p.pid) !== NADA || alheio(p.pid) !== fora || contar().join() !== "0,0") quedas.push(`${k}: ${dele(p.pid)}`);
  }
  for (let j = 1; j < 40; j++) { restaurar(base); const antes = linhas(); ambiente.novaExecucao(); ambiente.falharUmaVez({ metodo: "getValues", vez: j }); let falhou = false; try { umLote(); } catch (e) { falhou = true; } const usou = !ambiente.ganchosPendentes(); ambiente.removerGanchos(); if (!usou) break; N++; if (falhou ? linhas() !== antes : alheio(p.pid) !== fora) quedas.push(`leitura ${j}: mexeu sem saber`); }
  t.ok(`recolher também pode parar ou falhar (${N} casos): nunca toca no que não provou, e a vez seguinte termina`, !quedas.length && N > 10, quedas.slice(0, 3).join(" ; "));

  /* Imagens: de criação que não existe, de entrada que não existe. */
  restaurar(CHEIO); const criacoes = folha("HOMEBREW"), vivas = linhas();
  const inserir = (aba, o) => direto(() => globalThis.inserir(globalThis.ABAS[aba], o));
  inserir("CRIATURAS_IMAGENS", { criaturaId: "criacao-que-nao-existe", ownerId: A.id, imagem: PNG, atualizadoEm: "2026-01-01T00:00:00.000Z" });
  inserir("CRIATURAS_IMAGENS", { criaturaId: "outra-que-nao-existe#retirada", ownerId: A.id, atualizadoEm: "2026-01-01T00:00:00.000Z" });
  inserir("PACOTES_HOMEBREW_IMAGENS", { entradaId: "entrada-que-nao-existe", pacoteId: cheio, imagem: PNG, atualizadoEm: "2026-01-01T00:00:00.000Z" });
  t.igual("imagem de criação e de entrada que não existem mais: contadas e recolhidas; as outras ficam", [contar(), recolher(), linhas() === vivas, contar()], [[3, 0], 1, true, [0, 0]]);

  /* Sem prova, fica. */
  const ambiguos = [
    ["linhas que não dizem de quem são", () => { inserir("PACOTES_HOMEBREW_CAPAS", { pacoteId: "", ownerId: A.id, imagem: PNG }); inserir("PACOTES_HOMEBREW_IMPORTACOES", { id: "recibo-solto", pacoteId: "", userId: A.id }); inserir("CRIATURAS_IMAGENS", { criaturaId: "", ownerId: A.id, imagem: PNG }); }, 0, 3],
    ["a aba dos pacotes com uma linha sem id", () => { deixar(cheio, 1); const f = folha(PC[0]); f.linhas[1][f.linhas[0].indexOf("id")] = ""; globalThis.esquecerCabecalhos(); }, 0, null],
    ["a aba dos pacotes vazia", () => { folha(PC[0]).linhas.length = 1; globalThis.esquecerCabecalhos(); }, 0, null],
    ["a aba dos pacotes sem a coluna id", () => { const f = folha(PC[0]); f.linhas[0][f.linhas[0].indexOf("id")] = "identificador"; globalThis.esquecerCabecalhos(); }, 0, null],
    ["a aba das criações vazia", () => { criacoes.linhas.length = 1; globalThis.esquecerCabecalhos(); }, 0, null],
  ];
  for (const [que, estragar, total, sem] of ambiguos) {
    restaurar(CHEIO); estragar(); ambiente.novaExecucao(); ambiente.cache.clear();
    const cruas = () => JSON.stringify(PC.concat("HOMEBREW", "CRIATURAS_IMAGENS").map((a) => folha(a).linhas)), antes = cruas(), c = contar(); recolher();
    t.ok(`${que}: nada é recolhido, e o que ficou é dito`, c[0] === total && (sem === null ? c[1] > 0 : c[1] === sem) && cruas() === antes, JSON.stringify(c));
  }
  {
    /* Um pacote por terminar pode ser retomado: o que é dele fica. */
    restaurar(SEM_ALVO); const X = Object.assign(copia(pedidoCheio), { opId: "op-pc-" + op() }); let k = 1;
    do { restaurar(SEM_ALVO); encerrar(k++, A, X); } while (!linhasDe(PC[2]).some((i) => !entradas(i.pacoteId).some((e) => e.id === i.entradaId)));
    const antes = linhas(), c = contar(); recolher(); const r = A(copia(X));
    t.igual("o que é de um pacote por terminar fica, e ele ainda pode ser retomado", [c[0], linhas() !== antes, r.ok, r.dados.qtd, contar()], [0, true, true, 3, [0, 0]]);
  }
  {
    restaurar(CHEIO); encerrar(4, A, EXCLUIR(p)); encerrar(3, B, { acao: "excluir_pacote", pacoteId: p.outro });
    const paradas = linhasDe(PC[0]).filter((l) => l.estado === "excluindo").length; recolher();
    t.igual("exclusões paradas de duas contas: o console as termina, e nenhuma volta", [paradas, dele(p.pid), dele(p.outro), contar(), A(copia(p.X)).detalhe], [2, NADA, NADA, [0, 0], "pacote_excluido"]);
  }
}

t.fim();
