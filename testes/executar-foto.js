/* =====================================================================
   R.A.M.A. — testes: trocar e tirar a foto pela ficha
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-foto.js
       deno run --allow-read testes/executar-foto.js --servico-avancado

   Cada escolha da foto é uma decisão. Um envio sem resposta se repete sozinho
   (js/rede.js) ou por um toque, e não pode passar por cima do que outra tela
   decidiu depois. A API de verdade do site contra o backend no Apps Script
   simulado, e sempre a linha gravada em PERSONAGENS_FOTOS.

   A foto que nasce com uma ficha é de testes/executar-criacao.js. Com
   --site=<pasta> e --backend=<pasta>, vê-se como era antes; com --custo, as
   viagens à planilha. Dados sintéticos.
   ===================================================================== */

import { t, A, B, C, ambiente, escrever, linhasDe, fotografar, restaurar, personagens, PRONTO, PNG } from "./biblioteca-cenario.js";
import { bom, conta, novaFicha, novaMesa, semExecucao } from "./campanha-cenario.js";
import { pagina, daTela } from "./biblioteca-cliente.js";

const respira = (ms) => new Promise((r) => setTimeout(r, ms || 15));
const CUSTO = Deno.args.includes("--custo");
const caso = async (nome, f) => { try { await f(); } catch (e) { t.ok(nome + ": o roteiro foi até o fim", false, String(e && e.stack || e).slice(0, 400)); } finally { velha = null; ambiente.removerGanchos(); } };

/* Três imagens pequenas e uma de várias células. */
const feita = (x) => "data:image/png;base64," + x.repeat(40), X = PNG, FA = feita("AAAA"), FB = feita("BBBB"), FC = feita("CCCC");
const NOME = new Map([["", "nenhuma"], [X, "X"], [FA, "A"], [FB, "B"], [FC, "C"]]);

/* Íris é da Ana, está na mesa do Caio (mestre), e o Beto é Editor dela. */
restaurar(PRONTO);
const f = personagens.iris, mesa = novaMesa(C, "Mesa do Caio");
bom(C({ acao: "salvar_participantes", campanhaId: mesa, membros: [conta(A)] })); bom(A({ acao: "vincular_personagem", campanhaId: mesa, personagemId: f }));
{ const l = bom(A({ acao: "listar_compartilhamentos", personagemId: f })); bom(A({ acao: "salvar_compartilhamentos", personagemId: f, versao: l.dados.versao, acessos: [{ userId: B.id, papel: "editor" }] })); }
semExecucao(); const SEM = fotografar(); bom(A({ acao: "salvar_foto", personagemId: f, imagem: X })); semExecucao(); const COM = fotografar();

const linha = () => { const l = linhasDe("PERSONAGENS_FOTOS").filter((x) => x.personagemId === f); return l.length ? { n: l.length, imagem: l[0].imagem, quando: String(l[0].atualizadoEm), dono: l[0].ownerId } : { n: 0, imagem: "", quando: "", dono: "" }; };
const agora = () => { const l = linha(); return NOME.has(l.imagem) ? NOME.get(l.imagem) : "?"; };
/* Uma ficha aberta: a página leu a foto que está lá. */
const abrir = async (F, o) => { const p = await pagina(F || A, [], o); await p.api.lerFoto(f); p.por = (imagem) => p.api.salvarFoto(f, imagem); p.saiu = () => p.rede.corpos.filter((c) => c.acao === "salvar_foto"); return p; };
/* Outra tela decide: `velha`, a que já estava aberta desde o começo e não sabe do que houve; ou uma aberta agora. */
let velha = null;
const outra = async (imagem, F) => { await respira(40); const p = F || !velha ? await abrir(F) : velha, r = bom(await p.por(imagem), "outra tela"); await respira(4); return r; };
const prazo = () => { throw Object.assign(new Error("prazo"), { name: "AbortError" }); };
/* Como o envio falha. As três primeiras o site repete sozinho. */
const FALHAS = {
  "gravou, e voltou erro do Google": (p, meio) => { p.rede.tropecar.salvar_foto = 1; p.rede.depois.salvar_foto = meio; },
  "nem chegou, e o prazo acabou": (p, meio) => { p.rede.antes.salvar_foto = async () => { await meio(); prazo(); }; },
};

t.grupo("O que outra tela decidiu enquanto o envio se repetia sozinho");
for (const [antes, F0, aberta] of [["sem foto antes", SEM, 0], ["com foto antes", COM, 0], ["com foto antes, e a outra tela aberta desde o começo", COM, 1]]) for (const [como, falhar] of Object.entries(FALHAS)) {
  const casos = [["A · pôr A, e a outra põe B", FA, [FB], "B"], ["B · pôr A, e a outra tira", FA, [""], "nenhuma"], ["C · tirar, e a outra põe B", "", [FB], "B"], ["G · tirar, e a outra passa por A, B e A", "", [FA, FB, FA], "A"], ["  pôr A, e a outra passa por B e volta a A", FA, [FB, FA], "A"]];
  for (const [nome, quero, decide, fica] of casos) await caso(nome, async () => {
    restaurar(F0); const p = await abrir(); if (aberta) velha = await abrir(); let era; falhar(p, async () => { for (const i of decide) await outra(i); era = linha(); });
    const r = await p.por(quero);
    t.igual(nome + " (" + antes + "; " + como + ")", [agora(), JSON.stringify(linha()) === JSON.stringify(era), p.saiu().length, r.ok, r.erro], [fica, true, 2, false, "foto_mudou"]);
    t.igual("  a página fica sabendo qual é a de agora", r.dados && NOME.get(r.dados.imagem), fica);
    t.igual("  e uma escolha nova, já sabendo, vale", [(await p.por(quero || FC)).ok, agora()], [true, quero ? NOME.get(quero) : "C"]);
  });
}

t.grupo("Sem decisão no meio");
await caso("D", async () => {
  for (const [F0, quero, nome] of [[SEM, FA, "pôr"], [COM, FA, "trocar"], [COM, "", "tirar"]]) {
    restaurar(F0); const p = await abrir(); let era; p.rede.tropecar.salvar_foto = 1; p.rede.depois.salvar_foto = async () => { era = linha(); await respira(5); ambiente.contador.zerar(); };
    const r = await p.por(quero), c = ambiente.contador.instantaneo();
    t.igual("D · " + nome + ", e só a resposta se perdeu: reconhecida, sem gravar de novo", [r.ok, !!r.repetida, agora(), linha(), c.setValues + c.appendRow], [true, true, NOME.get(quero), era, 0]);
  }
});
await caso("E", async () => {
  for (const [F0, quero, nome] of [[SEM, FA, "pôr"], [COM, FA, "trocar"], [COM, "", "tirar"]]) {
    restaurar(F0); let p = await abrir(); p.rede.antes.salvar_foto = prazo; t.igual("E · " + nome + ", e o primeiro envio não chegou: o segundo grava", [(await p.por(quero)).ok, agora(), p.saiu().length], [true, NOME.get(quero), 2]);
    restaurar(F0); p = await abrir(); p.rede.cortar.salvar_foto = 1; const era = agora(), r = await p.por(quero), meio = agora();
    t.igual("  sem conexão, a página diz; e repetir com um toque grava", [r.ok, meio, (await p.por(quero)).ok, agora()], [false, era, true, NOME.get(quero)]);
  }
});

t.grupo("Repetir com um toque, depois de outra tela decidir");
await caso("F", async () => {
  for (const [como, nome] of [["cortar", "não tinha chegado"], ["perder", "tinha chegado"]]) for (const [quero, decide, fica] of [[FA, FB, "B"], [FA, "", "nenhuma"], ["", FB, "B"]]) {
    restaurar(COM); const p = await abrir(); p.rede[como].salvar_foto = 1; await p.por(quero); await outra(decide); const era = linha(), r = await p.por(quero);
    t.igual("F · " + (quero ? "pôr A" : "tirar") + " (o envio " + nome + "), a outra " + (decide ? "põe B" : "tira") + ", e a pessoa repete", [agora(), linha(), r.erro], [fica, era, "foto_mudou"]);
  }
});
await caso("H", async () => {
  restaurar(COM); const p = await abrir(); p.rede.tropecar.salvar_foto = 99; p.rede.depois.salvar_foto = () => outra(FB); const um = await p.por(FA), n = p.saiu().length; const era = linha(), dois = await p.por(FA); p.rede.tropecar.salvar_foto = 0; const tres = await p.por(FA);
  t.igual("H · muitas respostas perdidas seguidas: nenhuma traz A de volta", [agora(), linha(), um.ok, dois.ok, tres.erro, n > 2], ["B", era, false, false, "foto_mudou", true]);
  t.igual("  tudo isso foi uma decisão só", new Set(p.saiu().map((c) => c.operacaoId)).size, 1);
});
await caso("I", async () => {
  restaurar(COM); let p = await abrir(); p.rede.tropecar.salvar_foto = 1; p.rede.depois.salvar_foto = async () => { await outra(FB); ambiente.cache.clear(); semExecucao(); }; await p.por(FA); t.igual("I · com o cache vazio e outra execução: a proteção continua", agora(), "B");
  restaurar(COM); p = await abrir(); let era; p.rede.tropecar.salvar_foto = 1; p.rede.depois.salvar_foto = async () => { era = linha(); ambiente.cache.clear(); semExecucao(); }; const r = await p.por(FA); t.igual("  e o próprio envio ainda é reconhecido", [r.ok, linha()], [true, era]);
});

t.grupo("Outras contas, a ficha excluída e as páginas de antes");
await caso("J", async () => {
  for (const [nome, um, dois] of [["a dona espera, e o mestre troca", A, C], ["o mestre espera, e a dona troca", C, A], ["o Editor espera, e a dona troca", B, A]]) {
    restaurar(COM); const p = await abrir(um); p.rede.tropecar.salvar_foto = 1; p.rede.depois.salvar_foto = () => outra(FB, dois); const r = await p.por(FA);
    t.igual("J · " + nome + ": fica a posterior, e a foto continua da dona", [agora(), linha().dono, r.erro], ["B", A.id, "foto_mudou"]);
  }
});
await caso("K", async () => {
  restaurar(COM); let p = await abrir(); p.rede.cortar.salvar_foto = 1; await p.por(FA); const n = p.saiu().length; p.rede.conta = C; const r = await p.por(FA);
  t.igual("K · outra conta entrou no navegador: repetir não manda nada em nome dela", [r.erro, p.saiu().length - n, agora()], ["conta_mudou", 0, "X"]); p.rede.conta = A; t.igual("  de volta à de antes, vale", [(await p.por(FA)).ok, agora()], [true, "A"]);
  restaurar(COM); p = await abrir(); let quem = "da-ana"; p.G.RAMAAuth.token = () => quem; p.G.RAMAAuth.contaMudou = () => false; const chamar = p.rede.conta; p.rede.conta = Object.assign((c) => chamar(Object.assign({}, c, { token: undefined })), { id: A.id });
  p.rede.antes.salvar_foto = () => { quem = "do-caio"; prazo(); }; await p.por(FA); t.igual("  e a repetição automática vai com a sessão de quem escolheu", p.saiu().map((c) => c.token), ["da-ana", "da-ana"]);
});
await caso("L", async () => {
  restaurar(COM); const p = await abrir(); p.rede.antes.salvar_foto = () => { bom(A({ acao: "excluir_personagem", personagemId: f })); prazo(); }; const r = await p.por(FA); t.igual("L · a ficha foi excluída antes da repetição: nenhuma foto sobra", [r.erro, linha().n], ["nao_encontrado", 0]);
});
await caso("a mesma página", async () => {
  for (const como of ["cortar", "perder"]) { restaurar(COM); const p = await abrir(); p.rede[como].salvar_foto = 1; await p.por(FA); const r = await p.por(FC); t.igual("uma foto sem resposta (" + como + "), e a pessoa escolhe outra: vale a nova", [r.ok, agora()], [true, "C"]); }
  restaurar(COM); const p = await abrir(); p.rede.perder.salvar_foto = 1; await p.por(FA); await outra(FB); p.rede.tropecar.salvar_foto = 1; p.rede.depois.salvar_foto = () => outra(FA); t.igual("  e a nova é uma decisão como as outras: a que veio depois dela fica", [(await p.por(FC)).erro, agora()], ["foto_mudou", "A"]);
});
await caso("a página desatualizada", async () => {
  restaurar(COM); let p = await abrir(); await outra(FB); await respira(4); t.igual("escolher numa tela que ainda mostrava a foto antiga: foi a última decisão, e vale", [(await p.por(FA)).ok, agora()], [true, "A"]); await outra(FB); await respira(4); t.igual("  tirar também", [(await p.por("")).ok, agora()], [true, "nenhuma"]);
  restaurar(COM); p = await pagina(A); await p.api.lote([{ acao: "listar_campanhas" }]); await respira(4); t.igual("  e a que abriu sem conseguir ler a foto", [(await p.api.salvarFoto(f, FA)).ok, agora()], [true, "A"]);
  restaurar(COM); p = await pagina(A); const r = await p.api.salvarFoto(f, FA); t.igual("  sem saber nem a hora do servidor: não passa por cima, mostra a de agora, e a escolha seguinte vale", [r.erro, r.dados && NOME.get(r.dados.imagem), (await p.api.salvarFoto(f, FA)).ok, agora()], ["foto_mudou", "X", true, "A"]);
});
await caso("a resposta que demora", async () => {
  restaurar(COM); const p = await pagina(A); p.rede.depois.lote = () => respira(120); await p.api.lote([{ acao: "ler_foto", personagemId: f }, { acao: "listar_campanhas" }]); const um = Date.now() - p.api.agoraNoServidor(); await p.api.listarImagensPersonagem(f, "retrato"); const dois = Date.now() - p.api.agoraNoServidor();
  t.ok("a hora do servidor vem da resposta mais rápida, e nunca passa da de lá", um >= 100 && dois < 60 && dois >= 0, [um, dois].join()); p.rede.depois.ler_foto = () => respira(120); await p.api.lerFoto(f); const tres = Date.now() - p.api.agoraNoServidor(); t.ok("  uma demorada depois dela não a piora", tres < 60 && tres >= 0, String(tres));
});
await caso("os milésimos da gravação", async () => {
  /* Com a marca da escolha depois deles, um zero na frente já fez a data ser
     lida até um segundo no futuro. */
  const real = Date.now, base = Math.ceil(real() / 1000) * 1000 + 5000, maus = [];
  for (const ms of [0, 1, 7, 36, 99, 100, 250, 999]) {
    restaurar(COM); Date.now = () => base + ms; let certo;
    try {
      const p = await abrir(), q = await abrir(); bom(await p.por(FA)); const v = linha().quando, lida = instanteDe(v);
      Date.now = () => base + ms + 3; await q.api.listarImagensPersonagem(f, "retrato"); const r = await q.por(FB); /* 3 ms depois, numa tela que não sabia */
      certo = lida === base + ms && r.ok && agora() === "B" && instanteDe(linha().quando) === base + ms + 3;
    } finally { Date.now = real; }
    if (!certo) maus.push(ms);
  }
  t.igual("a data da foto é lida certa, com qualquer milésimo", maus, []);
});
await caso("o relógio do aparelho", async () => {
  for (const [nome, salto] of [["adiantado um dia", 86400000], ["atrasado um dia", -86400000]]) {
    restaurar(COM); const p = await abrir(), real = Date.now; const errar = (f1) => async (c) => { const h = Date.now; Date.now = real; try { return await f1(c); } finally { Date.now = h; } };
    p.rede.tropecar.salvar_foto = 1; p.rede.depois.salvar_foto = errar(() => outra(FB)); const chamar = p.rede.conta; p.rede.conta = Object.assign((c) => { const h = Date.now; Date.now = real; try { return chamar(c); } finally { Date.now = h; } }, { id: A.id }); p.G.RAMAAuth.contaMudou = () => false;
    Date.now = () => real() + salto; let r; try { r = await p.por(FA); } finally { Date.now = real; } t.igual("aparelho com o relógio " + nome + ": a posterior continua protegida", [agora(), r.erro], ["B", "foto_mudou"]);
  }
});
await caso("versões misturadas", async () => {
  restaurar(COM); t.igual("uma página de antes, com o servidor novo: troca e tira como sempre", [A({ acao: "salvar_foto", personagemId: f, imagem: FA }).ok, agora(), A({ acao: "salvar_foto", personagemId: f, imagem: "" }).ok, agora()], [true, "A", true, "nenhuma"]);
  const p = await abrir(); bom(A({ acao: "salvar_foto", personagemId: f, imagem: FB })); await respira(4); t.igual("  e uma escolha nova, depois dela, vale", [(await p.por(FA)).ok, agora()], [true, "A"]); p.rede.tropecar.salvar_foto = 1; p.rede.depois.salvar_foto = async () => { await respira(4); bom(A({ acao: "salvar_foto", personagemId: f, imagem: FB })); };
  t.igual("  a repetição de uma nova não passa por cima da dela", [(await p.por(FC)).erro, agora()], ["foto_mudou", "B"]);
  restaurar(COM); const q = await pagina(A), chamar = q.rede.conta; q.rede.conta = Object.assign((c) => { const { base: _b, operacaoId: _o, minhas: _m, escolhidaEm: _e, ...resto } = c, r = chamar(resto); delete r.hora; if (r.dados) delete r.dados.versao; delete r.versao; return r; }, { id: A.id }); q.G.RAMAAuth.contaMudou = () => false;
  await q.api.lerFoto(f); t.igual("  uma página nova, com o servidor de antes: também", [(await q.api.salvarFoto(f, FA)).ok, agora(), (await q.api.salvarFoto(f, "")).ok, agora()], [true, "A", true, "nenhuma"]);
  restaurar(COM); t.igual("pedido malformado: recusado, sem gravar", [A({ acao: "salvar_foto", personagemId: f, imagem: FA, base: 7, operacaoId: "op-malformada-1" }).ok, A({ acao: "salvar_foto", personagemId: f, imagem: FA, base: "", operacaoId: "op-malformada-2", minhas: "x" }).ok, A({ acao: "salvar_foto", personagemId: f, imagem: FA, base: "", operacaoId: "op-malformada-3", escolhidaEm: "ontem" }).ok, agora()], [false, false, false, "X"]);
});

t.grupo("O que a ficha mostra");
const naFicha = async (F0) => {
  restaurar(F0); const p = await abrir(A, { telas: true }), estado = { personagemId: f, foto: linha().imagem }; p.estado = estado; p.desenhos = [];
  p.tela = await daTela("paginas/ficha", ["definirFoto", "salvarFoto"], { global: p.G, UI: p.G.RAMAUI, estado, desenhar: () => p.desenhos.push(NOME.get(estado.foto)) }); p.disse = () => p.naTela().map((a) => a.texto).join(" | "); return p;
};
await caso("M", async () => {
  let p = await naFicha(COM), solta; p.rede.depois.salvar_foto = () => new Promise((r) => { solta = r; }); const um = p.tela.salvarFoto(FA); await respira(); const dois = p.tela.salvarFoto(FB); await dois; solta(); await um; await respira();
  t.igual("M · a resposta de A chega depois da de B: a ficha fica com B, e nunca volta", [agora(), NOME.get(p.estado.foto), p.desenhos, p.naTela().length], ["B", "B", ["B"], 0]);
  p = await naFicha(COM); p.rede.depois.ler_foto = () => new Promise((r) => { solta = r; }); const lendo = p.api.lerFoto(f); await respira(); await p.tela.salvarFoto(FA); solta(); await lendo; t.igual("  uma leitura antiga que chega depois não atrapalha a próxima escolha", [(await p.tela.salvarFoto(FB)).ok, agora(), NOME.get(p.estado.foto)], [true, "B", "B"]);
  p = await naFicha(COM); p.rede.tropecar.salvar_foto = 1; p.rede.depois.salvar_foto = () => outra(FB); const r = await p.tela.salvarFoto(FA); await respira();
  t.igual("superada: a ficha mostra a de agora, e um aviso curto explica", [r.resolvida, NOME.get(p.estado.foto), p.naTela().length, /outra tela/.test(p.disse()) && /escolha/.test(p.disse())], [true, "B", 1, true]);
  p = await naFicha(COM); p.rede.tropecar.salvar_foto = 1; p.rede.depois.salvar_foto = async () => { await outra(FB); p.rede.cortar.ler_foto = 9; p.rede.tropecar.ler_foto = 9; }; await p.tela.salvarFoto(FA); await respira(); p.rede.cortar.ler_foto = p.rede.tropecar.ler_foto = 0;
  t.igual("  sem conseguir ler a de agora, a que estava fica na tela, e o aviso diz", [NOME.get(p.estado.foto), /outra tela/.test(p.disse())], ["X", true]);
});
await caso("miniaturas", async () => {
  restaurar(COM); const p = await abrir(), v = () => bom(A({ acao: "listar_personagens" })).dados.find((x) => x.id === f).fotoVersao, um = v(); await p.por(FA); const dois = v(); await p.por(""); const tres = v(); await p.por(FA);
  t.igual("cada decisão muda a versão que as listas usam para buscar a miniatura", new Set([um, dois, tres, v()]).size, 4);
  t.igual("  e ela continua sendo uma data", [dois, v()].map((x) => new Date(x).getTime() > 0), [true, true]);
  t.ok("  que a planilha guarda como está, sem proteção a mais", globalThis.DATA_INERTE.test(v()), v()); t.igual("  a mesma nas fotos em lote", bom(A({ acao: "ler_fotos", personagemIds: [f] })).dados[f].versao, v());
});

if (CUSTO) {
  escrever("\nleituras · gravações · células lidas · bytes escritos · na trava: leituras · gravações · pedidos");
  const servico = globalThis.LockService, foto = () => { const k = ambiente.contador.instantaneo(); return [k.getValues + k.batchGet, k.setValues + k.appendRow + k.deleteRow, k.celulasLidas, k.bytesEscritos, k.bytesLidos]; };
  const medir = async (nome, p, fn) => {
    const presa = [0, 0]; let entrou = null; p.rede.corpos.length = 0; semExecucao();
    globalThis.LockService = { getScriptLock: () => { const real = servico.getScriptLock(); return { tryLock: (ms) => { const ok = real.tryLock(ms); if (ok) entrou = foto(); return ok; }, releaseLock: () => { if (entrou) { const s = foto(); presa[0] += s[0] - entrou[0]; presa[1] += s[1] - entrou[1]; entrou = null; } real.releaseLock(); } }; } };
    ambiente.contador.zerar(); try { await fn(); } finally { globalThis.LockService = servico; } const c = foto();
    escrever("  " + nome.padEnd(44) + c.slice(0, 4).concat(presa).map((n) => String(n).padStart(8)).join("") + "  " + p.rede.corpos.map((x) => x.acao).join(", "));
  };
  for (const [tam, k] of [["", 40], [", 90 KB", 90000 / 4]]) {
    const um = "data:image/png;base64," + "AAAA".repeat(k), dois = "data:image/png;base64," + "BBBB".repeat(k);
    restaurar(SEM); let p = await abrir(); await medir("primeira foto" + tam, p, () => p.por(um)); await medir("trocar" + tam, p, () => p.por(dois)); await medir("tirar" + tam, p, () => p.por(""));
    restaurar(SEM); p = await abrir(); await p.por(um); p.rede.perder.salvar_foto = 1; await p.por(dois); await medir("repetir um envio concluído" + tam, p, () => p.por(dois));
    restaurar(SEM); p = await abrir(); await p.por(um); p.rede.perder.salvar_foto = 1; await p.por(dois); await outra(um); await medir("repetir um envio superado" + tam, p, () => p.por(dois));
  }
}
t.fim();
