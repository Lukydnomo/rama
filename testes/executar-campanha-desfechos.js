/* =====================================================================
   R.A.M.A. — testes: o que já teve desfecho numa campanha não volta atrás
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-campanha-desfechos.js
       deno run --allow-read testes/executar-campanha-desfechos.js --servico-avancado

   Três coisas que uma ação atrasada podia desfazer ou deixar pela metade:
   o histórico limpo (a rolagem sem resposta que se repete), o combate que
   outra tela já encerrou e recomeçou, e o Desejo Obscuro de BRUTAL, que vale
   na mesa e na ficha. As páginas de verdade contra o backend no Apps Script
   simulado, e sempre o que ficou gravado nas abas.

   Com --backend=<pasta> e --site=<pasta>, roda contra o código de outra pasta:
   é como se vê um defeito antes da correção. Com --custo, conta as chamadas à
   planilha. Dados sintéticos.
   ===================================================================== */

import { t, ambiente, A, B, C, linhasDe, fotografar, restaurar, PRONTO, escrever } from "./biblioteca-cenario.js";
import { bom, conta, estragarFicha, noCaminho, novaMesa, oid, semExecucao } from "./campanha-cenario.js";
import { abrirCampanha, respira } from "./campanha-pagina.js";
import { pagina } from "./biblioteca-cliente.js";

/* --parte=historico, encerrar ou desejo: só ela. */
const PARTE = (Deno.args.find((a) => a.startsWith("--parte=")) || "").slice(8), corre = (x) => !PARTE || PARTE === x;
const CUSTO = Deno.args.includes("--custo"), custos = [];
/* `parado`: o relógio do servidor e o da página presos num milissegundo. */
const relogio = Date.now; let salto = 0, parado = 0; Date.now = () => (parado || relogio()) + salto;
const MIN = 60000;
const caso = async (nome, fn) => { salto = parado = 0; try { await fn(); } catch (e) { t.ok(nome + ": o roteiro foi até o fim", false, String(e && e.stack || e).slice(0, 400)); } finally { salto = parado = 0; ambiente.removerGanchos(); } };
/* O que uma chamada custa à planilha. */
function medir(nome, fn) {
  const servico = globalThis.LockService, foto = () => { const k = ambiente.contador.instantaneo(); return [k.getValues + k.batchGet, k.setValues + k.appendRow + k.deleteRow]; }; let entrou = null; const presa = [0, 0];
  globalThis.LockService = { getScriptLock: () => { const real = servico.getScriptLock(); return { tryLock: (ms) => { const ok = real.tryLock(ms); if (ok) entrou = foto(); return ok; }, releaseLock: () => { if (entrou) { const s = foto(); presa[0] += s[0] - entrou[0]; presa[1] += s[1] - entrou[1]; entrou = null; } real.releaseLock(); } }; } };
  ambiente.novaExecucao(); ambiente.contador.zerar(); let r, c; try { r = fn(); c = ambiente.contador.instantaneo(); } finally { globalThis.LockService = servico; }
  custos.push([nome, c.chamadasSheets, c.getValues + c.batchGet, c.setValues + c.appendRow + c.deleteRow, c.celulasLidas, c.celulasEscritas, c.bytesEscritos, presa[0], presa[1]]);
  return r;
}

/* =====================================================================
   O HISTÓRICO LIMPO
   ===================================================================== */
if (corre("historico")) {
  restaurar(PRONTO);
  const um = novaMesa(A, "Mesa Um"), dois = novaMesa(A, "Mesa Dois"), nomeDe = { [um]: "um", [dois]: "dois" };
  for (const m of [um, dois]) bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B)] }));
  semExecucao(); const CENARIO = fotografar();
  const historico = () => linhasDe("CAMPANHA_ROLAGENS").map((l) => l.nome + "@" + nomeDe[l.campanhaId]);
  const limpar = (m) => bom(A({ acao: "limpar_rolagens", campanhaId: m || um }));
  async function rolador() {
    restaurar(CENARIO);
    const p = await pagina(B, ["historico"], { telas: true }), H = p.G.RAMAHistorico;
    p.mesa = (m) => H.configurar({ campanhaId: m, personagemId: null });
    p.rolar = (nome) => H.registrar({ total: 17, rolagens: [17], expressao: "1d20" }, { nome: nome || "Teste", tipo: "pericia" });
    p.fila = () => H.pendentes(); p.saiu = () => p.rede.corpos.filter((c) => c.acao === "registrar_rolagem");
    p.avisou = () => p.naTela().map((a) => a.texto).join(" | ");
    /* A página acabou de falar com o servidor, como depois de abrir. */
    await p.api.sincronizarCampanha(um); p.mesa(um);
    return p;
  }

  t.grupo("Limpar o histórico: a rolagem que a limpeza apagou não volta");
  await caso("A", async () => {
    const p = await rolador(); p.rede.perder.registrar_rolagem = 1; p.rolar(); await respira(20);
    t.igual("a rolagem entrou, e a resposta se perdeu", historico(), ["Teste@um"]);
    limpar(); salto = 40 * MIN; await respira(250);
    t.igual("A · limpo, e a repetição chega 40 minutos depois: continua limpo", historico(), []);
    t.igual("  ela sai da fila, e a página diz por quê, uma vez", [p.fila(), (p.avisou().match(/foi limpo/g) || []).length], [0, 1]);
    p.rolar(); await respira(60);
    t.igual("D · o mesmo resultado, rolado de novo, entra uma vez", [historico(), p.fila()], [["Teste@um"], 0]);
  });
  await caso("B", async () => {
    const p = await rolador(); p.rede.perder.registrar_rolagem = 1; p.rolar(); await respira(20);
    limpar(); ambiente.cache.clear(); await respira(250);
    t.igual("B · com o cache vazio, sem esperar: continua limpo", [historico(), p.fila()], [[], 0]);
  });
  await caso("C", async () => {
    const p = await rolador(); p.rede.perder.registrar_rolagem = 1; p.rolar("Primeira"); await respira(20);
    limpar(); limpar(); salto = 40 * MIN; ambiente.cache.clear(); await respira(250);
    t.igual("C · duas limpezas seguidas, com a tentativa anterior às duas: continua limpo", [historico(), p.fila()], [[], 0]);
  });
  await caso("E", async () => {
    const p = await rolador(); p.rede.perder.registrar_rolagem = 1; p.rolar("Antiga"); await respira(20);
    limpar(); salto = 40 * MIN; p.rolar("Nova"); p.rolar("Outra"); await respira(300);
    t.igual("E · as que estavam atrás da superada na fila são enviadas", [historico(), p.fila()], [["Nova@um", "Outra@um"], 0]);
  });
  await caso("F", async () => {
    const p = await rolador(); p.mesa(dois); p.rede.perder.registrar_rolagem = 1; p.rolar("Da dois"); await respira(20);
    limpar(um); salto = 40 * MIN; ambiente.cache.clear(); await respira(250);
    t.igual("F · limpar a Mesa Um não mexe na pendente da Mesa Dois", [historico(), p.fila(), p.avisou()], [["Da dois@dois"], 0, ""]);
  });
  await caso("sem conexão", async () => {
    const p = await rolador(); p.G.navigator.onLine = false; p.rede.cortar.registrar_rolagem = 1; p.rolar("Fora do ar"); await respira(20);
    limpar(); p.G.navigator.onLine = true; await respira(250);
    t.igual("a que não chegou a sair, por falta de internet, entra depois da limpeza, como antes", [historico(), p.fila(), p.avisou()], [["Fora do ar@um"], 0, ""]);
  });
  await caso("a rede repete sozinha", async () => {
    const p = await rolador(); p.rede.tropecar.registrar_rolagem = 1;
    p.rede.antes.registrar_rolagem = () => { p.rede.antes.registrar_rolagem = () => { limpar(); ambiente.cache.clear(); }; };
    p.rolar(); await respira(250);
    t.igual("a repetição do próprio transporte, com a limpeza no meio, também não a traz de volta", [historico(), p.fila(), p.saiu().length], [[], 0, 2]);
  });
  await caso("página parada", async () => {
    const p = await rolador(); salto = 5 * MIN; limpar(); p.rolar("Depois"); await respira(80);
    t.igual("a primeira rolagem de uma página que não sabia da limpeza entra", [historico(), p.fila(), p.avisou()], [["Depois@um"], 0, ""]);
    const n = p.saiu().length; p.rolar("Seguinte"); await respira(60);
    t.ok("  com um envio a mais no máximo, e só nela", n <= 2 && p.saiu().length === n + 1, n + " " + p.saiu().length);
  });

  t.grupo("Limpar o histórico no mesmo milissegundo que a página conhecia");
  /* A página fala com o servidor, a rolagem entra e a resposta se perde, tudo com o relógio parado. */
  async function empate(nome) {
    const p = await rolador(); parado = relogio() + MIN; await p.api.sincronizarCampanha(um);
    p.rede.perder.registrar_rolagem = 1; p.rolar(nome); await respira(20); return p;
  }
  await caso("empate L", async () => {
    restaurar(CENARIO); parado = relogio(); const visto = B({ acao: "sincronizar_campanha", campanhaId: um }).hora, pedido = { acao: "registrar_rolagem", campanhaId: um, rolagemId: oid("rol"), nome: "Teste", dados: { total: 17 }, visto };
    bom(B(pedido)); limpar(); t.igual("o relógio está mesmo parado", [visto, new Date(JSON.parse(linhasDe("CAMPANHAS").find((l) => l.id === um).dadosJson).rolagensLimpasEm).getTime() - visto < 2], [parado, true]);
    ambiente.cache.clear(); salto = 40 * MIN; const r = B(pedido); t.igual("L · repetida 40 minutos depois, sem cache: a rolagem não reaparece", [r.erro, historico()], ["historico_limpo", []]);
  });
  await caso("empate M", async () => {
    let p = await empate("Teste"); limpar(); ambiente.cache.clear(); await respira(250);
    t.igual("  pela página: a antiga sai da fila, e não volta", [historico(), p.fila()], [[], 0]);
    let n = p.saiu().length; p.rolar("Outra"); await respira(80);
    t.igual("M · a rolagem nova, com o relógio ainda parado, entra uma vez", [historico(), p.fila()], [["Outra@um"], 0]); t.ok("  com um envio a mais no máximo", p.saiu().length - n <= 2, String(p.saiu().length - n));
    n = p.saiu().length; p.rolar("Teste"); await respira(80); t.igual("N · com o mesmo nome, expressão e resultado da apagada, também, e num envio só", [historico(), p.fila(), p.saiu().length - n], [["Outra@um", "Teste@um"], 0, 1]);
    p = await rolador(); parado = relogio() + MIN; await p.api.sincronizarCampanha(um); p.rolar("Teste"); await respira(20); limpar(); p.rolar("Teste"); await respira(80); limpar(); p.rolar("Teste"); await respira(80);
    t.igual("  rolar, limpar, rolar, limpar e rolar, tudo no mesmo milissegundo: fica só a última", [historico(), p.fila()], [["Teste@um"], 0]);
  });
  await caso("empate O", async () => {
    const p = await empate("Antiga"); limpar(); const visto = B({ acao: "sincronizar_campanha", campanhaId: um }).hora;
    const meio = { acao: "registrar_rolagem", campanhaId: um, rolagemId: oid("rol"), nome: "Entre as duas", dados: { total: 5 }, visto }; let r = B(meio); if (r.erro === "historico_limpo") { meio.visto = r.dados.limpoEm; r = B(meio); } bom(r);
    limpar(); ambiente.cache.clear(); await respira(250); const outra = B(meio);
    t.igual("O · duas limpezas no mesmo milissegundo: não voltam nem a de antes das duas nem a de entre elas", [historico(), p.fila(), outra.erro], [[], 0, "historico_limpo"]);
  });
  await caso("empate P", async () => {
    const p = await empate("Antiga"); limpar(); ambiente.cache.clear(); p.rolar("Nova"); await respira(300);
    t.igual("P · a antiga tem desfecho, e a nova, atrás dela, entra", [historico(), p.fila(), (p.avisou().match(/foi limpo/g) || []).length], [["Nova@um"], 0, 1]);
  });
  await caso("empate Q", async () => {
    const p = await rolador(); parado = relogio() + MIN; await p.api.sincronizarCampanha(um); p.G.navigator.onLine = false; p.rede.cortar.registrar_rolagem = 1; p.rolar("Fora do ar"); await respira(20);
    limpar(); p.G.navigator.onLine = true; await respira(250); t.igual("Q · a que não chegou a sair, por falta de internet, entra", [historico(), p.fila(), p.avisou()], [["Fora do ar@um"], 0, ""]);
  });
  await caso("R", async () => {
    const p = await rolador(); salto = 5 * MIN; for (let i = 0; i < 3; i++) limpar(); p.rolar("Atrasada"); await respira(120);
    t.ok("R · a página atrasada registra em dois envios", historico().length === 1 && p.saiu().length === 2, historico() + " " + p.saiu().length);
    let limpezas = 0; const outraLimpeza = () => { salto += 1000; limpar(); if (++limpezas < 12) p.rede.antes.registrar_rolagem = outraLimpeza; }; p.rede.antes.registrar_rolagem = outraLimpeza; const n = p.saiu().length; p.rolar("Sem sorte"); await respira(400);
    t.ok("  e, com uma limpeza antes de cada envio, desiste em poucos, dizendo", p.fila() === 0 && p.saiu().length - n <= 4 && /foi limpo/.test(p.avisou()), p.fila() + " " + (p.saiu().length - n) + " " + p.avisou());
    p.rede.antes.registrar_rolagem = null; p.rolar("Seguinte"); await respira(80); t.igual("  a seguinte entra", [historico(), p.fila()], [["Seguinte@um"], 0]);
  });
  t.grupo("Limpar o histórico: o resto");
  await caso("quem leva a hora", async () => {
    restaurar(CENARIO); const tem = (c) => typeof A(c).hora === "number", r = { acao: "registrar_rolagem", campanhaId: um, rolagemId: oid("rol"), dados: { total: 1 } };
    t.igual("a hora vem no que uma página que rola já recebe, e em mais nada", [{ acao: "lote", pedidos: [{ acao: "listar_campanhas" }] }, { acao: "sincronizar_campanha", campanhaId: um }, r, { acao: "limpar_rolagens", campanhaId: um }, { acao: "listar_campanhas" }, { acao: "ler_campanha", campanhaId: um }].map(tem), [true, true, true, true, false, false]);
  });
  await caso("G", async () => {
    const pedido = (visto) => ({ acao: "registrar_rolagem", campanhaId: um, rolagemId: oid("rol"), nome: "Junto", dados: { total: 17 }, visto });
    restaurar(CENARIO); const agora = bom(B({ acao: "sincronizar_campanha", campanhaId: um })).hora; salto = 1000;
    let r1 = noCaminho(() => B(pedido(agora)), () => limpar());
    t.ok("G · a limpeza confirmada antes: a rolagem de quem não a tinha visto não entra calada", !r1.ok && r1.erro === "historico_limpo" && !historico().length, JSON.stringify(r1));
    restaurar(CENARIO); let id = null;
    r1 = noCaminho(() => A({ acao: "limpar_rolagens", campanhaId: um }), () => { id = bom(B(pedido(agora))).dados.id; });
    t.igual("  a rolagem confirmada antes: a limpeza a apaga", [r1.ok, historico()], [true, []]);
    ambiente.cache.clear(); const r2 = B(Object.assign(pedido(agora), { rolagemId: id }));
    t.igual("  e a repetição dela não volta", [r2.erro, historico()], ["historico_limpo", []]);
  });
  await caso("limpeza interrompida", async () => {
    for (let n = 1; n < 6; n++) {
      restaurar(CENARIO); const pedidos = ["Uma", "Duas"].map((nome) => ({ acao: "registrar_rolagem", campanhaId: um, rolagemId: oid("rol"), nome, dados: { total: 17 }, visto: relogio() }));
      pedidos.forEach((x) => bom(B(x))); salto = 40 * MIN;
      ambiente.matarEm({ escritas: true, vez: n }); try { A({ acao: "limpar_rolagens", campanhaId: um }); } catch { /* morreu */ }
      ambiente.removerGanchos(); const morreu = ambiente.novaExecucao(); semExecucao(); ambiente.cache.clear();
      const ficou = historico(); pedidos.forEach((x) => B(x));
      t.igual("a limpeza encerrada na " + n + "ª escrita: nada do que ela apagou volta", historico(), ficou);
      salto = 0; if (!morreu) break;
    }
  });
  await caso("de antes", async () => {
    restaurar(CENARIO); limpar();
    t.ok("um site de antes, que não diz o que viu, registra como antes", B({ acao: "registrar_rolagem", campanhaId: um, rolagemId: oid("rol"), nome: "Antiga", dados: { total: 3 } }).ok && historico().length === 1);
    const linha = linhasDe("CAMPANHAS").find((l) => l.id === um);
    bom(A({ acao: "salvar_campanha", campanhaId: um, dados: { nome: "Mesa Um", descricao: "Outra" } }));
    const depois = linhasDe("CAMPANHAS").find((l) => l.id === um);
    t.igual("salvar a campanha guarda a marca, e limpar não muda a revisão dela", [JSON.parse(depois.dadosJson).rolagensLimpasEm, Number(linha.rev)], [JSON.parse(linha.dadosJson).rolagensLimpasEm, 1]);
    t.ok("quem não é mestre não limpa", B({ acao: "limpar_rolagens", campanhaId: um }).erro === "sem_permissao");
  });
  if (CUSTO) {
    restaurar(CENARIO); for (let i = 0; i < 30; i++) bom(B({ acao: "registrar_rolagem", campanhaId: um, rolagemId: oid("rol"), dados: { total: i } }));
    const visto = B({ acao: "sincronizar_campanha", campanhaId: um }).hora, pedido = { acao: "registrar_rolagem", campanhaId: um, rolagemId: oid("rol"), nome: "X", dados: { total: 3 }, visto };
    medir("registrar uma rolagem", () => bom(B(pedido))); ambiente.cache.clear(); medir("repetição, sem cache", () => bom(B(pedido)));
    salto = 1000; medir("limpar 31 rolagens", () => limpar()); ambiente.cache.clear(); medir("repetição depois da limpeza", () => B(pedido));
    medir("primeira rolagem depois da limpeza", () => bom(B(Object.assign({}, pedido, { rolagemId: oid("rol"), visto: Date.now() + 5 })))); salto = 0;
  }
}

/* =====================================================================
   ENCERRAR O COMBATE QUE SE VIA
   ===================================================================== */
const em = (pasta, nomes) => nomes.split(" ").map((n) => pasta + "/" + n);
const MESAS = {
  brutal: { nome: "BRUTAL", folha: "CAMPANHA_BRUTAL", aba: "Mesa da Diretora", operar: "brutal_operar", modulos: em("brutal", "catalogo regras mesa homebrew-brutal"), telas: em("brutal/telas", "brutal-comum campanha-brutal"),
    antes: [{ tipo: "configurarAssassino", modelo: "bruto", aplicarPilha: true }, { tipo: "ajustarDiretora", campo: "pilha", delta: 9 }],
    comeca: (f) => ({ tipo: "iniciarEncontro", participantes: [f], meta: 5 }), encerra: { tipo: "encerrarEncontro" }, botao: /^Encerrar o Encontro$/, confirma: /^Encerrar$/, aberto: (e) => !!e.encontro, fim: /O Encontro terminou/ },
  ordem2: { nome: "Ordem II", folha: "CAMPANHA_ORDEM2", aba: "Mesa", operar: "ordem2_operar", modulos: em("ordem2", "catalogo gamma regras motor mesa ameacas procedimentos evolucao paranormal"), telas: em("ordem2/telas", "o2-comum o2-procedimentos o2-paranormal o2-evolucao campanha-o2"), dentro: "Combate",
    bloco: (G) => G.RAMAOrdem2.dePreset(G.RAMAOrdem2Catalogo.PRESETS[0].id), antes: [],
    comeca: (f) => ({ tipo: "iniciarCombate", personagens: [f], npcs: [] }), encerra: { tipo: "encerrarCombate" }, botao: /^Encerrar combate$/, aberto: (e) => e.combate.ativo, fim: /Fim do combate/ },
  hda: { nome: "Hora de Aventura", folha: "CAMPANHA_HDA", aba: "Mesa de Ooo", operar: "hda_operar", modulos: em("hda", "catalogo acoes proezas bestiario motor regras mesa homebrew-hda"), telas: em("hda/telas", "hda-comum hda-rolagem hda-painel campanha-hda"),
    antes: [], comeca: () => ({ tipo: "iniciarCombate" }), encerra: { tipo: "encerrarCombate" }, botao: /^Encerrar combate$/, aberto: (e) => e.tempo.emCombate, fim: /Fim do combate/ },
  goblins: { nome: "Malditos Goblins", folha: "CAMPANHA_GOBLINS", aba: "Covil", salvar: "salvar_goblins", modulos: em("goblins", "catalogo dados regras mesa"), telas: em("goblins/telas", "goblins-comum campanha-goblins"),
    bloco: (G) => Object.assign(G.RAMAGoblins.fichaVazia(), { ocupacao: "gatuno" }), prepara: (M, e) => M.adicionarInimigos(e, Object.keys(globalThis.RAMAGoblinsCatalogo.INIMIGOS)[0], 2, {}),
    comeca: (M, e) => M.iniciarCombate(e, ""), encerra: (M, e) => M.encerrarCombate(e), M: "RAMAGoblinsMesa", botao: /^Encerrar combate$/, aberto: (e) => e.combate.ativo, fim: /Fim do combate/ },
  tormenta20: { nome: "Tormenta20", folha: "CAMPANHA_TORMENTA20", aba: "Mesa", salvar: "salvar_tormenta20", modulos: em("tormenta20", "dados expressao racas classes-a classes-b classes-c origens deuses poderes equipamento magias magias-1 magias-2 magias-3 magias-4 magias-5 ameacas ameacas-1 ameacas-2 ameacas-3 ameacas-4 ameacas-5 ameacas-6 ameacas-7 parceiros itens-magicos itens-magicos-2 mesa-dados regras mesa"), telas: em("tormenta20/telas", "t20-comum campanha-t20"),
    arruma: (p) => { Object.keys(globalThis).filter((k) => /^RAMATormenta20/.test(k)).forEach((k) => { p.G[k] = globalThis[k]; }); }, prepara: (M, e, f) => M.adicionarPC(e, { personagemId: f, nome: "Bento" }),
    comeca: (M, e) => M.iniciarCombate(e, []), encerra: (M, e) => M.encerrarCombate(e), M: "RAMATormenta20Mesa", botao: /^Encerrar combate$/, aberto: (e) => e.combate.ativo, fim: /Combate encerrado/ },
};
async function montar(sistema) {
  restaurar(PRONTO);
  const s = MESAS[sistema], m = novaMesa(A, "Mesa", { sistema }), molde = await pagina(B, s.modulos, { telas: true });
  if (s.arruma) s.arruma(molde);
  bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C, "mestre")] }));
  const ficha = molde.F.criarFicha({ nome: "Bento", tipoFicha: sistema }); if (s.bloco) ficha[sistema] = s.bloco(molde.G);
  const f = bom(B({ acao: "criar_personagem", dados: ficha })).dados.id; bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: f }));
  const x = { s, m, f,
    ler: () => { const r = bom(A({ acao: "ler_" + sistema, campanhaId: m })); return { rev: Number(r.rev || r.dados.rev || 0), estado: r.dados.estado }; },
    /* O outro mestre, na outra tela, vendo a mesa de agora. */
    outro: (que) => {
      const l = x.ler();
      if (!s.salvar) return bom(C({ acao: s.operar, campanhaId: m, opId: oid(), operacao: typeof que === "function" ? que(f) : que, rev: l.rev }), "outro");
      bom(que(globalThis[s.M], l.estado, f) || { ok: true }, "regra"); return bom(C({ acao: s.salvar, campanhaId: m, rev: l.rev, opId: oid(), estado: l.estado }), "outro");
    },
    /* A mesa como está gravada. */
    linha: () => { const l = linhasDe(s.folha).find((y) => y.campanhaId === m); return [Number(l.rev), l.dadosJson]; },
    vezes: () => (x.linha()[1].match(new RegExp(s.fim.source, "g")) || []).length,
    async abrir(segue) {
      if (!segue) restaurar(x.pronta);
      const p = await abrirCampanha(A, m, { modulos: s.modulos, telas: s.telas }); if (s.arruma) s.arruma(p);
      await p.aba(s.aba); await respira(30);
      if (s.dentro) { const a = p.casca.querySelectorAll(".r-aba").filter((y) => y.textContent.indexOf(s.dentro) === 0).pop(); if (a) await p.clicar({ test: undefined, ...{} } && (() => a)()); await respira(20); }
      p.avisou = () => p.naTela().map((a) => a.texto).join(" | ");
      p.encerrar = async () => { await p.clicar(s.botao); if (s.confirma) await p.naJanela(s.confirma); await respira(80); };
      return p;
    } };
  (s.antes || []).forEach((o) => x.outro(o)); if (s.prepara) x.outro(s.prepara);
  x.outro(s.comeca); semExecucao(); x.pronta = fotografar();
  return x;
}
const DISSE = /mudou|já acabou|já encerr|Confira|tinha chegado/;
for (const sistema of corre("encerrar") ? Object.keys(MESAS) : []) {
  const x = await montar(sistema), s = x.s, N = s.nome;
  const trocar = () => { x.outro(s.encerra); x.outro(s.comeca); return x.linha(); };
  t.grupo(N + " · encerrar é o combate que estava à vista");
  await caso(N + " L", async () => {
    const p = await x.abrir(), antes = x.linha()[0]; await p.encerrar();
    t.igual("L · o encerramento normal vale, uma vez só", [s.aberto(x.ler().estado), x.vezes(), x.linha()[0] - antes], [false, 1, 1]);
  });
  await caso(N + " H", async () => {
    const p = await x.abrir(), b = trocar(); await p.encerrar();
    t.igual("H, K · outra tela encerrou o A e começou o B, com os mesmos participantes: o B fica como estava", x.linha(), b);
    t.ok("  e a tela diz que mudou", DISSE.test(p.avisou()), p.avisou());
    await p.encerrar(); t.ok("  pedir de novo, vendo o B, encerra o B", !s.aberto(x.ler().estado));
  });
  await caso(N + " só encerrado", async () => {
    const p = await x.abrir(); x.outro(s.encerra); const b = x.linha(); await p.encerrar();
    t.igual("o A já encerrado noutra tela: nada muda, e a tela diz", [x.linha(), DISSE.test(p.avisou())], [b, true]);
  });
  await caso(N + " I", async () => {
    const p = await x.abrir(), acao = s.operar || s.salvar; p.rede.perder[acao] = 9; await p.encerrar(); await respira(150); p.rede.perder[acao] = 0;
    t.ok("I · o encerramento do A chegou, e a resposta se perdeu", !s.aberto(x.ler().estado));
    x.outro(s.comeca); const b = x.linha(); await p.encerrar(); await respira(150);
    t.igual("  repetido depois de o B começar: o B fica como estava", x.linha(), b);
    ambiente.cache.clear(); const ped = p.enviados(acao)[0]; A(ped); t.igual("  nem o mesmo pedido, outra vez", x.linha(), b);
  });
  if (s.confirma) await caso(N + " J", async () => {
    const p = await x.abrir(); await p.clicar(s.botao); const b = trocar(); await p.sincronizar(); await respira(40);
    await p.naJanela(s.confirma); await respira(80);
    t.igual("J · a tela se atualiza com a pergunta aberta: confirmar não passa para o B", x.linha(), b);
    t.ok("  e a tela diz", DISSE.test(p.avisou()), p.avisou());
  });
  else await caso(N + " J", async () => {
    const p = await x.abrir(), acao = s.operar || s.salvar, botao = p.botao(s.botao); const b = trocar(); await p.sincronizar(); await respira(40);
    t.ok("J · não há pergunta no meio: a tela que se atualiza troca o botão do A pelo do B, e nada sai sozinho", !botao.isConnected && !!p.botao(s.botao) && x.linha()[1] === b[1] && !p.enviados(acao).length);
  });
  if (sistema === "goblins") await caso(N + " fichas pendentes", async () => {
    const p = await x.abrir(); await p.encerrar(); p.rede.cortar.goblins_operar = 9; await p.clicar(/^Começar na ordem da lista$/); await respira(150); p.rede.cortar.goblins_operar = 0;
    t.ok("o A começou, com o que ia às fichas sem resposta", s.aberto(x.ler().estado) && !!p.botao(s.botao));
    const b = trocar(); await p.encerrar(); await respira(100);
    t.igual("  terminar o que faltava relê a mesa: o B que ela traz não é encerrado", x.linha(), b);
    t.ok("  e a tela diz", DISSE.test(p.avisou()), p.avisou());
  });
  if (sistema === "ordem2") await caso(N + " fim de cena", async () => {
    const p = await x.abrir(); await p.clicar(p.casca.querySelectorAll(".r-aba").filter((y) => /^Cena|^Mesa/.test(y.textContent)).pop());
    if (!p.botao(/^Encerrar a cena e abrir/)) for (const a of p.casca.querySelectorAll(".r-aba")) { await p.clicar(a); if (p.botao(/^Encerrar a cena e abrir/)) break; }
    await p.clicar(/^Encerrar a cena e abrir/); const b = trocar(); await p.naJanela(/^Encerrar e abrir/); await respira(80);
    t.igual("“Encerrar a cena”, que também acaba com o combate, não leva o B que começou com a pergunta aberta", x.linha(), b);
  });
  if (sistema === "brutal") await caso(N + " de outra ação", async () => {
    const p = await x.abrir(); x.outro({ tipo: "darPt", alvo: x.f, valor: 1, motivo: "Desafio" }); await p.encerrar();
    t.ok("o que muda sem relação com o Encontro não invalida o encerramento", !s.aberto(x.ler().estado), p.avisou());
    restaurar(x.pronta); while (x.ler().estado.encontro.ordem[x.ler().estado.encontro.vez] !== "assassino") x.outro({ tipo: "passarVez" });
    x.pronta = fotografar(); const q = await x.abrir(); trocar(); while (x.ler().estado.encontro.ordem[x.ler().estado.encontro.vez] !== "assassino") x.outro({ tipo: "passarVez" });
    const b = x.linha(); await q.clicar(/^ESCAPAR/); await respira(60); t.igual("ESCAPAR, que também encerra, não passa para o B", x.linha(), b);
    await q.clicar(/^ESCAPAR/); await respira(60); t.ok("  e, vendo o B, vale", !s.aberto(x.ler().estado));
    restaurar(x.pronta); x.outro({ tipo: "ajustarDiretora", campo: "pilha", delta: -99 }); t.ok("o fim que a regra decide continua automático", !s.aberto(x.ler().estado) && x.vezes() === 1);
  });
  await caso(N + " de antes", async () => {
    restaurar(x.pronta); const l = linhasDe(s.folha).find((y) => y.campanhaId === x.m), e = JSON.parse(l.dadosJson);
    /* Um combate gravado antes de ele ter identidade. */
    if (e.encontro) delete e.encontro.id; if (e.combate) delete e.combate.id;
    const F = ambiente.planilha.getSheetByName(s.folha), c = F.linhas[0].indexOf("dadosJson"), k = F.linhas[0].indexOf("campanhaId"); F.linhas.forEach((li) => { if (li[k] === x.m) li[c] = JSON.stringify(e); });
    semExecucao(); ambiente.cache.clear(); const foto = fotografar();
    let p = await x.abrir(true); await p.encerrar(); t.ok("um combate gravado antes encerra do mesmo jeito", !s.aberto(x.ler().estado), p.avisou());
    restaurar(foto); p = await x.abrir(true); const b = trocar(); await p.encerrar(); t.igual("  e a ação sobre ele não encerra o que veio depois", x.linha(), b);
    if (s.operar) { restaurar(x.pronta); bom(A({ acao: s.operar, campanhaId: x.m, opId: oid(), operacao: s.encerra })); t.ok("um site de antes, que não diz qual, encerra como antes", !s.aberto(x.ler().estado)); }
  });
  if (CUSTO && s.operar) { restaurar(x.pronta); medir(N + ": encerrar", () => x.outro(s.encerra)); }
}

/* =====================================================================
   O DESEJO OBSCURO, NA MESA E NA FICHA
   ===================================================================== */
if (corre("desejo")) {
  const x = await montar("brutal"); restaurar(x.pronta); x.outro({ tipo: "encerrarEncontro" });
  const outra = novaMesa(A, "Outro Thriller", { sistema: "brutal" }); bom(A({ acao: "salvar_participantes", campanhaId: outra, membros: [conta(B)] }));
  bom(A({ acao: "salvar_participantes", campanhaId: x.m, membros: [conta(B), conta(C)] }));
  semExecucao(); const pronta = fotografar();
  const REVELAR = { tipo: "apego", apego: "desejo", quem: x.f, descricao: "Sintético" };
  const revelar = (F, opId, m, quem) => (F || B)({ acao: "brutal_operar", campanhaId: m || x.m, opId: opId || oid(), operacao: Object.assign({}, REVELAR, quem ? { quem } : null) });
  const ler = (F, m) => (F || B)({ acao: "ler_brutal", campanhaId: m || x.m });
  const cru = (m) => { const l = linhasDe("CAMPANHA_BRUTAL").find((y) => y.campanhaId === (m || x.m)); return l ? JSON.parse(l.dadosJson).sobreviventes[x.f] : null; };
  const naMesa = () => { const s = cru(); return s ? [s.desejoRevelado, s.pt] : [false, 0]; };
  const ficha = () => bom(B({ acao: "ler_personagem", personagemId: x.f })), marca = () => ficha().dados.brutal.apegos.desejo.revelado === true;
  const linhaDaFicha = () => JSON.stringify(linhasDe("PERSONAGENS").find((l) => l.id === x.f) || null);
  const morrer = (opcoes, fn) => { ambiente.matarEm(opcoes); try { fn(); } catch { /* acabou ali */ } ambiente.removerGanchos(); const m = ambiente.novaExecucao(); semExecucao(); ambiente.cache.clear(); return m; };
  /* A mesa gravada, e a execução encerrada antes da ficha. */
  const pelaMetade = (opId) => { restaurar(pronta); morrer({ aba: "PERSONAGENS_BLOCOS", metodo: "setValues" }, () => revelar(B, opId)); };
  restaurar(pronta); bom(revelar()); const PT = naMesa()[1];

  t.grupo("BRUTAL · o Desejo Obscuro: a ação encerrada no meio");
  await caso("inteira", async () => {
    t.igual("inteira, vale nas duas: a mesa e a ficha", [naMesa(), marca()], [[true, PT], true]);
    pelaMetade(); t.igual("N · encerrada entre as duas: a mesa tem o Desejo e os PT, e a ficha ainda não", [naMesa(), marca()], [[true, PT], false]);
  });
  for (const [quem, F, retomar] of [["repetir a mesma ação", B, (o) => revelar(B, o)], ["quem joga abre o Thriller", B, () => ler(B)], ["a Diretora abre a mesa", A, () => ler(A)], ["a próxima ação dela", B, () => B({ acao: "brutal_operar", campanhaId: x.m, opId: oid(), operacao: { tipo: "recurso", quem: x.f, nome: "Lanterna", usos: 1 } })], ["pedir de novo, com outra ação", B, () => revelar(B)]])
    await caso("N " + quem, async () => {
      const o = oid(); pelaMetade(o); const r = retomar(o); if (quem !== "pedir de novo, com outra ação") bom(r);
      ler(B);
      t.igual("N · " + quem + " completa a ficha, sem dar PT de novo", [naMesa(), marca()], [[true, PT], true]);
    });
  await caso("cada escrita", async () => {
    for (const perderBuffer of [false, true]) {
      let n = 0, ruins = [], metades = 0;
      for (n = 1; n < 40; n++) {
        restaurar(pronta); const o = oid(), morreu = morrer({ escritas: true, vez: n, perderBuffer }, () => revelar(B, o)); if (!morreu) break;
        const [rev, pt] = naMesa(), f = marca(); if (rev && !f) metades++;
        if (!rev && (pt || f)) ruins.push(n + ": a ficha antes da mesa");
        bom(revelar(B, o)); ler(B); const fim = JSON.stringify([naMesa(), marca()]); if (fim !== JSON.stringify([[true, PT], true])) ruins.push(n + ": " + fim);
      }
      t.igual("encerrada em cada uma das " + (n - 1) + " escritas" + (perderBuffer ? ", com o que não foi enviado perdido" : "") + ", e repetida: sempre inteira, com os PT de uma vez", ruins, []);
    }
  });
  await caso("O", async () => {
    let n = 0, ruins = [];
    for (n = 1; n < 40; n++) {
      pelaMetade(); const morreu = morrer({ escritas: true, vez: n }, () => ler(B)); if (!morreu) break;
      bom(ler(A)); const fim = JSON.stringify([naMesa(), marca()]); if (fim !== JSON.stringify([[true, PT], true])) ruins.push(n + ": " + fim);
    }
    t.ok("O · há o que interromper na recuperação", n > 1, String(n)); t.igual("  encerrada em cada uma das escritas dela, e retomada: consistente", ruins, []);
  });

  t.grupo("BRUTAL · o Desejo Obscuro: a ficha que não se deixa ler ou gravar");
  await caso("P", async () => {
    restaurar(pronta); const conserta = estragarFicha(x.f), r = revelar();
    t.ok("P · com a ficha ilegível, a ação não diz que terminou", r.ok && Array.isArray(r.dados.fichasPendentes) && r.dados.fichasPendentes.length === 1, JSON.stringify(r).slice(0, 160));
    t.igual("  a mesa vale", naMesa(), [true, PT]); const l = ler(B); t.ok("  quem lê a mesa sabe que ainda falta", l.ok && (l.dados.fichasPendentes || []).length === 1);
    conserta(); const l2 = bom(ler(B)); t.igual("  consertada, a leitura seguinte completa", [marca(), naMesa(), (l2.dados.fichasPendentes || []).length], [true, [true, PT], 0]);
    for (const [aba, metodo] of [["PERSONAGENS_BLOCOS", "setValues"], ["PERSONAGENS", "setValues"]]) {
      restaurar(pronta); ambiente.falharUmaVez({ aba, metodo }); const g = revelar(); ambiente.removerGanchos(); semExecucao();
      const tem = marca(); t.ok("  a gravação da ficha falha em " + aba + ": ou ela entrou, ou a resposta diz que falta", tem || (g.ok && (g.dados.fichasPendentes || []).length === 1), JSON.stringify([tem, g.ok, g.dados && g.dados.fichasPendentes]));
      bom(ler(B)); t.igual("    e depois se completa", [marca(), naMesa()], [true, [true, PT]]);
    }
  });
  await caso("P na tela", async () => {
    restaurar(pronta); const conserta = estragarFicha(x.f), p = await pagina(B, x.s.modulos, { telas: true });
    for (const c of em("brutal/telas", "brutal-comum ficha-brutal")) await p.carregar(c);
    conserta(); const ctx = { ficha: Object.assign({}, ficha().dados, { campanhaId: x.m }), personagemId: x.f, podeEditar: () => true, atualizar() {}, alterou() {} }, J = p.G.RAMABrutalThriller; estragarFicha(x.f);
    await J.carregar(ctx, true); await J.operar(ctx, { tipo: "apego", apego: "desejo" }); await respira(30);
    t.ok("  a tela de quem joga diz o que falta, sem dizer que falhou", /ficha/i.test(p.naTela().map((a) => a.texto).join(" ")) && /Desejo/.test(p.naTela().map((a) => a.texto).join(" ")), p.naTela().map((a) => a.texto).join(" | "));
  });
  await caso("trava ocupada", async () => {
    pelaMetade(); ambiente.trava.negar = true; const l = ler(B); ambiente.trava.negar = false;
    t.ok("com o servidor ocupado, a leitura responde assim mesmo, dizendo que falta", l.ok && (l.dados.fichasPendentes || []).length === 1 && !marca(), JSON.stringify(l).slice(0, 120)); bom(ler(B)); t.ok("  e a seguinte completa", marca());
  });

  t.grupo("BRUTAL · o Desejo Obscuro: o que não pode mudar");
  await caso("Q", async () => {
    pelaMetade(); const l = ficha(); l.dados.nome = "Bento Novo"; l.dados.brutal.detalhes.historia = "Escrita depois"; bom(B({ acao: "salvar_personagem", personagemId: x.f, rev: l.rev, dados: l.dados }));
    bom(ler(B)); const d = ficha().dados; t.igual("Q · o que mudou na ficha no meio continua", [d.nome, d.brutal.detalhes.historia, marca()], ["Bento Novo", "Escrita depois", true]);
  });
  await caso("R", async () => {
    const o = oid(); pelaMetade(o); bom(ler(B)); const f = linhaDaFicha(), m = JSON.stringify(cru()); ambiente.cache.clear();
    const r = revelar(B, o); t.igual("R · repetida depois de recuperada, sem cache: nada de novo", [r.repetida, JSON.stringify(cru()) === m, linhaDaFicha() === f], [true, true, true]);
    ambiente.cache.clear(); ler(B); ler(A); t.ok("  e ler de novo não grava a ficha outra vez", linhaDaFicha() === f);
  });
  await caso("S", async () => {
    pelaMetade(); bom(ler(B)); bom(B({ acao: "vincular_personagem", campanhaId: outra, personagemId: x.f }));
    const l = bom(ler(B, outra)); const r = revelar(B, null, outra); t.ok("S · noutro Thriller, o Desejo continua revelado", l.dados.vista.sobreviventes[x.f].desejoRevelado === true && !r.ok && /já foi revelado/.test(r.motivo || ""), JSON.stringify(r).slice(0, 160));
  });
  await caso("T", async () => {
    let o = oid(); pelaMetade(o); bom(B({ acao: "vincular_personagem", campanhaId: x.m, personagemId: x.f, vincular: false })); let f = linhaDaFicha();
    revelar(A, o); ler(A); ler(B); t.ok("T · tirada da campanha, já com a marca: a mesa de antes não a toca mais", linhaDaFicha() === f && marca());
    bom(B({ acao: "vincular_personagem", campanhaId: x.m, personagemId: x.f })); bom(ler(B)); t.igual("  de volta, continua, com os PT de antes", [marca(), naMesa()], [true, [true, PT]]);
    o = oid(); pelaMetade(o); bom(B({ acao: "excluir_personagem", personagemId: x.f })); const n = linhasDe("PERSONAGENS").length;
    revelar(A, o); ler(A); t.igual("  excluída: nada é recriado", [linhasDe("PERSONAGENS").length, linhasDe("PERSONAGENS").some((l) => l.id === x.f && !l.excluidoEm), linhasDe("PERSONAGENS_BLOCOS").some((l) => l.personagemId === x.f)], [n, false, false]);
    pelaMetade(); f = linhaDaFicha(); bom(ler(C)); t.ok("quem só joga com outra ficha lê a mesa e não mexe nesta", linhaDaFicha() === f);
    t.ok("  e nada na resposta dele diz o que falta na ficha alheia", !(ler(C).dados.fichasPendentes || []).length);
  });

  t.grupo("BRUTAL · o Desejo Obscuro: a ficha que sai da campanha antes de se completar");
  bom(A({ acao: "salvar_participantes", campanhaId: outra, membros: [conta(B)] }));
  const vincular = (F, m, extra) => F(Object.assign({ acao: "vincular_personagem", campanhaId: m, personagemId: x.f }, extra)), onde = () => (linhasDe("PERSONAGENS").find((l) => l.id === x.f) || {}).campanhaId || "";
  const naOutra = () => linhasDe("CAMPANHA_BRUTAL").some((l) => l.campanhaId === outra) ? (cru(outra) || { pt: 0 }).pt : 0;
  /* Como a ficha grava: o que mudou aqui, por cima do que o servidor devolver no conflito. */
  const salvarEm = (m, lida) => {
    const base = lida || ficha(), aqui = JSON.parse(JSON.stringify(base.dados)); aqui.campanhaId = m || null; aqui.nome = "Bento da Ficha";
    let r = B({ acao: "salvar_personagem", personagemId: x.f, rev: base.rev, dados: aqui, operacaoId: oid("sal") });
    if (r.erro === "conflito") { const mescla = sinc.mesclar(base.dados, aqui, r.dados); r = mescla.conflitos.length ? { ok: false, erro: "em disputa", mescla } : B({ acao: "salvar_personagem", personagemId: x.f, rev: r.rev, dados: mescla.estado, operacaoId: oid("sal") }); }
    return r;
  };
  const sinc = (await pagina(B, ["sync"], { telas: true })).G.RAMASync;
  const tirarDono = (m) => A({ acao: "salvar_participantes", campanhaId: m || x.m, membros: [conta(C)] }), excluir = () => A({ acao: "excluir_campanha", campanhaId: x.m });
  const console_ = () => globalThis.passoDaExclusao({ conta: A.id, alvo: "ana", cursor: 0, saem: {} });
  /* As portas por onde uma ficha deixa a campanha: [nome, sair, a ficha está em]. */
  const PORTAS = [["A · transferida direto", () => vincular(B, outra, { visto: Number(linhasDe("PERSONAGENS").find((l) => l.id === x.f).rev) }), outra], ["C · tirada por quem joga", () => vincular(B, x.m, { vincular: false }), ""], ["C · tirada pela Diretora", () => vincular(A, x.m, { vincular: false }), ""],
    ["C · o dono tirado dos participantes", () => tirarDono(), ""], ["D · pela própria ficha, para a outra", () => salvarEm(outra), outra], ["D · pela própria ficha, para nenhuma", () => salvarEm(""), ""], ["E · a campanha excluída", excluir, ""], ["E · a conta da Diretora excluída no console", console_, ""]];
  const usado = () => { /* o Desejo, noutro Thriller: [a ficha entra, a mesa sabe, recusa revelar, PT] */
    if (onde() !== outra) bom(vincular(B, outra)); const v = bom(ler(B, outra)).dados.vista.sobreviventes[x.f], r = revelar(B, null, outra);
    return [v.desejoRevelado, !r.ok && /já foi revelado/.test(r.motivo || ""), naOutra(), marca()];
  };
  const USADO = [true, true, 0, true];
  for (const [nome, sair, fica] of PORTAS) await caso(nome, async () => {
    const some = sair === console_;   /* a outra campanha também é da conta excluída */
    pelaMetade(); bom(sair()); t.igual(nome + ": a marca chega à ficha antes de ela sair", [onde(), marca()], [fica, true]); if (some) return;
    t.igual("  e noutro Thriller, com o cache vazio, o Desejo já foi usado", (ambiente.cache.clear(), semExecucao(), usado()), USADO);
  });
  await caso("F", async () => {
    for (const [nome, sair] of PORTAS) {
      pelaMetade(); const l = ficha(); l.dados.nome = "Bento Novo"; l.dados.brutal.detalhes.historia = "Escrita depois"; l.dados.anotacoes = l.dados.anotacoes || ""; bom(B({ acao: "salvar_personagem", personagemId: x.f, rev: l.rev, dados: l.dados }));
      const antes = ficha().dados; bom(sair()); const d = ficha().dados, limpa = (y) => { const z = JSON.parse(JSON.stringify(y)); ["campanhaId", "atualizadoEm", "resumoBrutal", "nome"].forEach((k) => delete z[k]); z.brutal.apegos.desejo.revelado = z.brutal.apegos.desejo.reveladoEm = 0; return JSON.stringify(z); };
      t.igual("F · " + nome.slice(4) + ": o que mudou na ficha continua", [d.nome, limpa(d) === limpa(antes), marca()], [/própria ficha/.test(nome) ? "Bento da Ficha" : "Bento Novo", true, true]);
    }
  });
  await caso("G", async () => {
    for (const [nome, sair, fica] of PORTAS.filter((q) => q[1] !== console_)) for (const perderBuffer of [false, true]) {
      let n = 0; const ruins = [];
      for (n = 1; n < 60; n++) {
        pelaMetade(); const visto = Number(linhasDe("PERSONAGENS").find((l) => l.id === x.f).rev), lida = ficha(), ir = /direto/.test(nome) ? () => vincular(B, outra, { visto }) : /própria ficha/.test(nome) ? () => salvarEm(fica, lida) : sair;
        if (!morrer({ escritas: true, vez: n, perderBuffer }, ir)) break;
        if (onde() !== x.m && !marca()) ruins.push(n + ": saiu sem a marca"); const r = ir(); if (!r.ok && !(sair === excluir && r.erro === "nao_encontrado") && !(r.erro === "conflito")) ruins.push(n + ": " + JSON.stringify(r).slice(0, 90));
        const fim = JSON.stringify([onde(), usado()]); if (fim !== JSON.stringify([fica, USADO])) ruins.push(n + ": " + fim);
      }
      t.igual("G · " + nome.slice(4) + ", encerrada em cada uma das " + (n - 1) + " escritas" + (perderBuffer ? ", com o não enviado perdido" : "") + ", e repetida: coerente", ruins, []);
    }
  });
  await caso("D na tela", async () => {
    /* O salvador de verdade: duas gravações seguidas, sem recarregar. */
    pelaMetade(); const p = await pagina(B, ["sync", "salvar"], { telas: true }), l = await p.api.lerPersonagem(x.f); let tela = JSON.parse(JSON.stringify(l.dados));
    const ind = new Proxy({}, { get: () => () => {} }); globalThis.CustomEvent = p.G.Event;
    const s = p.G.RAMASalvador.criar({ indicador: ind, instantaneo: () => JSON.parse(JSON.stringify(tela)), enviar: (d, rev, op) => p.api.salvarPersonagem(x.f, rev, d, op), aplicar: (e) => { tela = JSON.parse(JSON.stringify(e)); }, esquema: p.G.RAMASync.ESQUEMA_FICHA, ignorarNaComparacao: ["atualizadoEm"] }); s.definirBase(tela, l.rev);
    tela.campanhaId = outra; tela.nome = "Bento da Tela"; s.alterou(); await respira(400); const um_ = [onde(), marca(), ficha().dados.nome];
    tela.nome = "Bento Depois"; s.alterou(); await respira(400);
    t.igual("D · com a página aberta: a gravação concilia sozinha, e a seguinte não apaga a marca", [um_, onde(), marca(), ficha().dados.nome, usado()], [[outra, true, "Bento da Tela"], outra, true, "Bento Depois", USADO]);
  });
  await caso("na trava", async () => {
    /* Outra tela completa, ou a ficha entra noutra campanha, entre o pedido e a trava. */
    pelaMetade(); const r = noCaminho(() => vincular(B, outra), () => bom(ler(A))); t.igual("  a Diretora completa no meio da transferência: uma vez só", [r.ok, usado()], [true, USADO]);
    pelaMetade(); const e = noCaminho(excluir, () => bom(vincular(B, outra))); t.igual("  a transferência no meio da exclusão: a ficha fica onde foi parar", [e.ok, onde(), usado()], [true, outra, USADO]);
    pelaMetade(); const s = noCaminho(() => salvarEm(outra), () => bom(ler(A))); t.igual("  e no meio da gravação pela ficha: vale o que as duas fizeram", [s.ok, onde(), usado()], [true, outra, USADO]);
  });
  await caso("H", async () => {
    for (const [nome, sair, fica] of PORTAS) {
      pelaMetade(); const lida = ficha(), ir = /própria ficha/.test(nome) ? () => salvarEm(fica, lida) : sair, conserta = estragarFicha(x.f), r = ir();
      t.igual("H · " + nome.slice(4) + ", com a ficha ilegível: recusa, e ela continua onde estava", [r.ok, r.erro, onde()], [false, "marca_pendente", x.m]);
      if (sair === console_) t.ok("  e o console diz de que ficha é", /Bento/.test(r.mensagem || ""), r.mensagem);
      conserta(); bom(ir()); t.igual("  consertada, segue", [onde(), marca()], [fica, true]);
    }
    pelaMetade(); const s = linhasDe("CAMPANHA_BRUTAL").find((l) => l.campanhaId === x.m), aba = ambiente.planilha.getSheetByName("CAMPANHA_BRUTAL"), col = aba.linhas[0].indexOf("dadosJson"), l = aba.linhas.find((y) => y[0] === x.m), certo = l[col];
    l[col] = "quebrado"; semExecucao(); ambiente.cache.clear(); const r = vincular(B, outra); t.igual("  com a mesa ilegível: também", [r.ok, r.erro, onde()], [false, "marca_pendente", x.m]); l[col] = certo; semExecucao(); bom(vincular(B, outra)); t.igual("  e segue depois", usado(), USADO);
    pelaMetade(); const D = vincular(C, outra); t.ok("  sem permissão na outra campanha, nada acontece", !D.ok && onde() === x.m && !marca(), JSON.stringify(D));
  });
  await caso("I", async () => {
    restaurar(pronta); bom(vincular(B, outra)); const antes = marca(), r = revelar(B, null, outra); t.igual("I · quem nunca revelou: o Desejo continua disponível, uma vez", [antes, r.ok, naOutra(), marca(), revelar(B, null, outra).ok], [false, true, PT, true, false]);
    restaurar(pronta); bom(revelar()); const f = ficha().dados.brutal; bom(vincular(B, outra)); t.igual("K · com a marca já gravada: nada a completar, e nada a mais", [JSON.stringify(ficha().dados.brutal) === JSON.stringify(f), usado()], [true, USADO]);
    pelaMetade(); bom(A({ acao: "salvar_campanha", campanhaId: x.m, dados: { sistema: "universal" } })); bom(vincular(B, outra)); t.igual("  a campanha de antes trocou de sistema: a mesa dela ainda vale", usado(), USADO);
  });
  /* --------------------------------------------------------------- as cópias */
  t.grupo("BRUTAL · o Desejo Obscuro: a cópia feita enquanto a ficha ainda não sabe");
  /* Beto é o dono; Caio recebeu a ficha. Fora da mesa dela, ele a conhece só
     pelo compartilhamento. */
  const preparar = (papel, naMesaDela) => {
    restaurar(pronta); if (!naMesaDela) bom(A({ acao: "salvar_participantes", campanhaId: x.m, membros: [conta(B)] }));
    if (papel) { const l = bom(B({ acao: "listar_compartilhamentos", personagemId: x.f })); bom(B({ acao: "salvar_compartilhamentos", personagemId: x.f, versao: l.dados.versao, acessos: [{ userId: C.id, papel }] })); }
    semExecucao(); return fotografar();
  };
  const COPIAS = [["o dono duplica", null, true, B, "duplicar_personagem"], ["o Leitor copia", "leitor", true, C, "copiar_personagem"], ["o Editor copia", "editor", true, C, "copiar_personagem"],
    ["o Leitor de fora da campanha copia", "leitor", false, C, "copiar_personagem"], ["o Editor de fora da campanha copia", "editor", false, C, "copiar_personagem"]].map(([nome, papel, dentro, F, acao]) => {
    const cena = preparar(papel, dentro); return { nome, F, acao, cena, copiar: (o) => F({ acao, personagemId: x.f, operacaoId: o || oid() }) };
  });
  const cortada = (cena, opId) => { restaurar(cena); morrer({ aba: "PERSONAGENS_BLOCOS", metodo: "setValues" }, () => revelar(B, opId)); };
  const daCopia = (k, id) => bom(k.F({ acao: "ler_personagem", personagemId: id })).dados, copias = () => linhasDe("PERSONAGENS").filter((l) => /\(cópia\)/.test(l.nome));
  const marcada = (k, id) => daCopia(k, id).brutal.apegos.desejo.revelado === true;
  /* A cópia vai para um Thriller e tenta revelar. → [entrou, PT que ficou] */
  const usar = (k, id) => {
    const F = k.F, mesaNova = F === B ? outra : null; let m = mesaNova;
    if (!m) { m = novaMesa(A, "Terceiro Thriller", { sistema: "brutal" }); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(F)] })); }
    bom(F({ acao: "vincular_personagem", campanhaId: m, personagemId: id })); bom(ler(F, m)); const r = revelar(F, null, m, id); bom(ler(F, m));
    const l = linhasDe("CAMPANHA_BRUTAL").find((y) => y.campanhaId === m), s = (l && JSON.parse(l.dadosJson).sobreviventes[id]) || {}; return [r.ok, s.pt || 0, F({ acao: "brutal_operar", campanhaId: m, opId: oid(), operacao: Object.assign({}, REVELAR, { quem: id }) }).ok];
  };
  for (const k of COPIAS) await caso("cópia: " + k.nome, async () => {
    const letra = k.F === B ? "O" : /fora/.test(k.nome) ? "Q" : "P";
    cortada(k.cena); const era = linhaDaFicha(), r = bom(k.copiar()), id = r.dados.id;
    t.igual(letra + " · " + k.nome + " com a marca ainda por gravar: a cópia nasce com o Desejo revelado", [marcada(k, id), !!daCopia(k, id).resumoBrutal && daCopia(k, id).resumoBrutal.desejoRevelado], [true, true]);
    t.igual("X · nada além do id volta, e a original não muda", [Object.keys(r).filter((c) => !["hora", "ok"].includes(c)).join(), Object.keys(r.dados).join(), linhaDaFicha() === era], ["dados", "id", true]);
    t.igual("  a cópia é de quem pediu; só a do dono fica na campanha", [copias()[0].ownerId, copias()[0].campanhaId || ""], [k.F.id, k.F === B ? x.m : ""]);
    t.igual("  noutro Thriller, revelar é recusado, sem PT", usar(k, id), [false, 0, false]);
    bom(ler(B)); t.igual("Z · a original se recupera depois: as duas reveladas, e os PT de uma vez", [marca(), naMesa(), marcada(k, id)], [true, [true, PT], true]);
    restaurar(k.cena); bom(revelar()); const dep = bom(k.copiar()).dados.id; t.igual("R · copiada depois da recuperação: o mesmo", [marcada(k, dep), usar(k, dep)], [true, [false, 0, false]]);
    restaurar(k.cena); const livre = bom(k.copiar()).dados.id; t.igual("S · quem nunca revelou: a cópia usa o dela uma vez", [marcada(k, livre), usar(k, livre), marca()], [false, [true, PT, false], false]);
  });
  await caso("cópia: repetir", async () => {
    for (const k of [COPIAS[0], COPIAS[1]]) {
      const o = oid(); cortada(k.cena); const um = bom(k.copiar(o)); ambiente.cache.clear(); semExecucao(); const dois = bom(k.copiar(o));
      t.igual("U · " + k.nome + ", a resposta se perde, e o pedido se repete: uma cópia, com o Desejo certo", [copias().length, dois.dados.id === um.dados.id, marcada(k, um.dados.id)], [1, true, true]);
      let n = 0; const ruins = [];
      for (n = 1; n < 40; n++) { const q = oid(); cortada(k.cena); if (!morrer({ escritas: true, vez: n }, () => k.copiar(q))) break; bom(k.copiar(q)); if (copias().length !== 1 || !marcada(k, copias()[0].id) || naMesa()[1] !== PT) ruins.push(n + ": " + copias().length); }
      t.igual("V · encerrada em cada uma das " + (n - 1) + " escritas, e repetida: uma cópia só, revelada", [n > 1, ruins], [true, []]);
    }
  });
  await caso("cópia: ilegível", async () => {
    for (const k of [COPIAS[0], COPIAS[3]]) {
      cortada(k.cena); const aba = ambiente.planilha.getSheetByName("CAMPANHA_BRUTAL"), col = aba.linhas[0].indexOf("dadosJson"), l = aba.linhas.find((y) => y[0] === x.m), certo = l[col], era = linhaDaFicha();
      l[col] = "quebrado"; semExecucao(); ambiente.cache.clear(); const r = k.copiar(); t.igual("W · " + k.nome + " com a mesa ilegível: recusa, e nada nasce", [r.ok, r.erro, copias().length, linhaDaFicha() === era], [false, "copia_sem_conferir", 0, true]);
      t.ok("  a resposta não diz de campanha nenhuma", !/campanha|thriller|mesa|desejo/i.test(JSON.stringify(r)), JSON.stringify(r)); l[col] = certo; semExecucao(); t.igual("  consertada, copia certo", marcada(k, bom(k.copiar()).dados.id), true);
      cortada(k.cena); ambiente.falharUmaVez({ aba: "CAMPANHA_BRUTAL", metodo: "getValues" }); let g; try { g = k.copiar(); } catch (e) { g = { ok: false, erro: String(e.message) }; } ambiente.removerGanchos(); semExecucao();
      t.ok("  a leitura da mesa falha: nenhuma cópia errada", g.ok ? marcada(k, g.dados.id) : copias().length === 0, JSON.stringify(g));
    }
  });
  await caso("cópia: sem campanha e outros sistemas", async () => {
    restaurar(COPIAS[0].cena); bom(vincular(B, x.m, { vincular: false })); semExecucao(); const lidas = [], servico = globalThis.mesaDaCampanha; globalThis.mesaDaCampanha = (d, c) => { lidas.push(d.nome); return servico(d, c); };
    try {
      const id = bom(COPIAS[0].copiar()).dados.id; t.igual("T · BRUTAL sem campanha: nenhuma mesa é consultada, e o Desejo continua como estava", [lidas, marcada(COPIAS[0], id)], [[], false]);
      restaurar(COPIAS[0].cena); const U = bom(B({ acao: "criar_personagem", dados: { nome: "Universal", tipoFicha: "universal", atributos: [], status: [] } })).dados.id, m = novaMesa(A, "U1"); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B)] })); bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: U }));
      const r = bom(B({ acao: "duplicar_personagem", personagemId: U, operacaoId: oid() })); t.igual("Y · de outro sistema, na campanha: a mesma coisa, sem consultar mesa de BRUTAL", [lidas.includes("CAMPANHA_BRUTAL"), copias().length, copias()[0].campanhaId, bom(B({ acao: "ler_personagem", personagemId: r.dados.id })).dados.nome], [false, 1, m, "Universal (cópia)"]);
    } finally { globalThis.mesaDaCampanha = servico; }
  });
  if (CUSTO) {
    const [dono, leitor] = COPIAS, quente = (cena) => { restaurar(cena); ler(B); semExecucao(); };
    const comU = (cena, papel) => { restaurar(cena); const U = bom(B({ acao: "criar_personagem", dados: { nome: "Universal", tipoFicha: "universal", atributos: [], status: [] } })).dados.id, m = novaMesa(A, "U1"); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B)] })); bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: U })); if (papel) { const l = bom(B({ acao: "listar_compartilhamentos", personagemId: U })); bom(B({ acao: "salvar_compartilhamentos", personagemId: U, versao: l.dados.versao, acessos: [{ userId: C.id, papel }] })); } semExecucao(); return U; };
    let U = comU(pronta); medir("duplicar, outro sistema", () => bom(B({ acao: "duplicar_personagem", personagemId: U, operacaoId: oid() }))); U = comU(pronta, "leitor"); medir("copiar, outro sistema", () => bom(C({ acao: "copiar_personagem", personagemId: U, operacaoId: oid() })));
    quente(dono.cena); bom(vincular(B, x.m, { vincular: false })); semExecucao(); medir("duplicar, BRUTAL sem campanha", () => bom(dono.copiar()));
    quente(dono.cena); bom(revelar()); semExecucao(); medir("duplicar, BRUTAL já marcado", () => bom(dono.copiar())); quente(dono.cena); medir("duplicar, BRUTAL disponível", () => bom(dono.copiar())); quente(leitor.cena); medir("copiar, BRUTAL disponível", () => bom(leitor.copiar()));
    cortada(dono.cena); medir("duplicar, com pendência", () => bom(dono.copiar())); cortada(leitor.cena); medir("copiar, com pendência", () => bom(leitor.copiar()));
  }
  if (CUSTO) {
    restaurar(pronta); const U = bom(B({ acao: "criar_personagem", dados: { nome: "Universal", tipoFicha: "universal", atributos: [], status: [] } })).dados.id;
    const u1 = novaMesa(A, "U1"), u2 = novaMesa(A, "U2"); for (const m of [u1, u2]) bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B)] })); bom(B({ acao: "vincular_personagem", campanhaId: u1, personagemId: U })); semExecucao(); const comU = fotografar();
    const deU = (m, extra) => B(Object.assign({ acao: "vincular_personagem", campanhaId: m, personagemId: U }, extra)), quente = (F) => { restaurar(F); ler(B); ler(B, outra); semExecucao(); };
    const pend = () => { restaurar(comU); morrer({ aba: "PERSONAGENS_BLOCOS", metodo: "setValues" }, () => revelar(B)); };
    quente(comU); medir("transferir, outro sistema", () => bom(deU(u2))); quente(comU); medir("desvincular, outro sistema", () => bom(deU(u1, { vincular: false })));
    quente(comU); { const l = bom(B({ acao: "ler_personagem", personagemId: U })); medir("salvar, outro sistema", () => bom(B({ acao: "salvar_personagem", personagemId: U, rev: l.rev, dados: l.dados }))); }
    quente(comU); medir("transferir, BRUTAL nunca revelado", () => bom(vincular(B, outra))); quente(comU); medir("desvincular, BRUTAL nunca revelado", () => bom(vincular(B, x.m, { vincular: false })));
    quente(comU); bom(revelar()); semExecucao(); medir("transferir, BRUTAL já marcado", () => bom(vincular(B, outra)));
    pend(); medir("transferir, com pendência", () => bom(vincular(B, outra))); pend(); medir("desvincular, com pendência", () => bom(vincular(B, x.m, { vincular: false })));
    quente(comU); medir("tirar participante, outro sistema", () => bom(A({ acao: "salvar_participantes", campanhaId: u1, membros: [] }))); quente(comU); medir("tirar participante, BRUTAL", () => bom(tirarDono()));
    quente(comU); medir("excluir campanha, outro sistema", () => bom(A({ acao: "excluir_campanha", campanhaId: u1 }))); quente(comU); medir("excluir campanha, BRUTAL", () => bom(excluir())); pend(); medir("excluir, com pendência", () => bom(excluir()));
    pelaMetade(); estragarFicha(x.f); ler(B); semExecucao(); medir("ler com ficha ilegível, dona", () => bom(ler(B))); medir("ler com ficha ilegível, Diretora", () => bom(ler(A)));
  }
  if (CUSTO) {
    restaurar(pronta); medir("BRUTAL: ler a mesa", () => bom(ler(B))); medir("BRUTAL: uma ação comum", () => bom(B({ acao: "brutal_operar", campanhaId: x.m, opId: oid(), operacao: { tipo: "recurso", quem: x.f, nome: "Lanterna", usos: 1 } })));
    medir("BRUTAL: revelar o Desejo", () => bom(revelar())); medir("BRUTAL: ler, já revelado", () => bom(ler(B)));
    pelaMetade(); medir("BRUTAL: ler e completar a ficha", () => bom(ler(B)));
  }
}

if (CUSTO) { escrever("\nchamadas · leituras · escritas · células lidas · células escritas · bytes escritos · na trava: leituras · escritas"); custos.forEach((c) => escrever("  " + c[0].padEnd(36) + c.slice(1).map((n) => String(n).padStart(8)).join(""))); }
Date.now = relogio;
t.fim();
