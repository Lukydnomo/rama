/* =====================================================================
   R.A.M.A. — testes: as buscas da sincronização, juntas
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-campanha-lote.js
       deno run --allow-read testes/executar-campanha-lote.js --servico-avancado

   Quando uma mudança manda buscar mais de uma parte da campanha, as buscas
   vão numa requisição só (RAMAApi.juntas), e o servidor lê uma vez o que
   elas têm em comum. O que se confere, na página de verdade contra o
   servidor simulado: só vai o que precisava ir; cada parte tem a própria
   resposta, a própria falha e a própria permissão; e nenhuma mudança se
   perde com o servidor lento, fora de ordem, falhando ou antigo. A busca que
   falha volta sozinha, na página e nas mesas dos onze sistemas (os casos
   rec-*, pelas letras dos critérios). E a mesa aberta direto acompanha as
   fichas, sem trocar quem recebe a ação (fic-*). E uma rolagem nova é buscada
   uma vez para o histórico e para o aviso (rol-*, também pelas letras). E uma
   resposta de antes da limpeza não traz de volta o que ela apagou (lim-*). E
   com rolagens sem parar, numa conexão lenta, a página continua andando (atv-*; com o
   cache perdido de várias formas, atv-R*). E uma gravação no meio da manutenção
   das marcas não se perde (man-*), nem uma que cai no meio da abertura da página
   (abr-*). --parte=lote, recuperacao, fichas, rolagens, limpeza, atividade, cache,
   manutencao ou abertura: só ela.
   Relógio simulado; dados sintéticos.
   ===================================================================== */

import { A, ambiente, B, C, COM_SERVICO, entrar, escrever, fotografar, linhasDe, restaurar, t } from "./biblioteca-cenario.js";
import { bom, conta, novaMesa, oid, rolar, semExecucao } from "./campanha-cenario.js";
import { abrirCampanha, MESAS, respira } from "./campanha-pagina.js";

const G = globalThis, real = Date.now.bind(Date); let adiante = 0; Date.now = () => real() + adiante;
const andar = (ms) => { adiante += ms; semExecucao(); };
const CACHE_BOM = G.CacheService;
const PARTE = (Deno.args.find((a) => a.startsWith("--parte=")) || "").slice(8);
const parteDe = (nome) => /^abr-/.test(nome) ? "abertura" : /^man-/.test(nome) ? "manutencao" : /^rec-/.test(nome) ? "recuperacao" : /^fic-/.test(nome) ? "fichas" : /^rol-/.test(nome) ? "rolagens" : /^lim-/.test(nome) ? "limpeza" : /^atv-R/.test(nome) ? "cache" : /^atv-/.test(nome) ? "atividade" : "lote";
const caso = async (nome, fn) => { if (PARTE && PARTE !== parteDe(nome)) return; restaurar(PRONTA); adiante = 0; semExecucao(); try { await fn(); } catch (e) { t.ok(nome + ": o roteiro foi até o fim", false, String(e && e.stack || e).slice(0, 400)); } ambiente.removerGanchos(); G.CacheService = CACHE_BOM; };

/* ---------- o cenário: ana é a mestre; beto e caio jogam; dora assiste ---------- */

G.criarUsuario("dora", "Dora", "senha-de-teste"); const D = entrar("dora");
const m = novaMesa(A, "Farol", { visibilidade: "publico" });
bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C)] }));
const ficha = (F, nome, pv) => { const id = bom(F({ acao: "criar_personagem", dados: { nome, tipoFicha: "universal", campanhaId: m, atributos: [], anotacoes: "SEGREDO-" + nome, status: [{ id: "vida", nome: "Vida", atual: pv, maximo: 90 }] } })).dados.id; return id; };
const bento = ficha(B, "Bento", 41), cora = ficha(C, "Cora", 52);
const luta = bom(A({ acao: "salvar_combate", campanhaId: m, dados: { nome: "Ponte", estado: "ativo", visiveis: [B.id, C.id], participantes: [
  { id: "p-bento-01", tipo: "personagem", personagemId: bento, nome: "Bento", ordem: 9 }, { id: "p-cora-001", tipo: "personagem", personagemId: cora, nome: "Cora", ordem: 8 },
  { id: "c-vulto-01", tipo: "criatura", nome: "Vulto", ordem: 5, snapshot: { descricao: "SEGREDO-DO-VULTO" } }] } })).dados.id;
bom(A({ acao: "salvar_combate", campanhaId: m, dados: { nome: "Emboscada secreta", estado: "preparando", visiveis: [], participantes: [] } }));
rolar(A, m); ambiente.cache.clear(); G.marcarMesa(m); const PRONTA = fotografar();
const donoDe = { [bento]: B, [cora]: C };
const pv = (id, valor, F) => bom((F || donoDe[id])({ acao: "ajustar_personagem", personagemId: id, campanhaId: m, alvo: "status", itemId: "vida", campo: "atual", valor, operacaoId: oid() }), "ajuste");
const documento = (nome) => bom(A({ acao: "salvar_documento", campanhaId: m, dados: { nome, texto: "Sintético.", visiveis: [B.id] } }));
const turno = () => { const c = bom(A({ acao: "listar_combates", campanhaId: m })).dados.find((x) => x.id === luta); bom(A({ acao: "atualizar_combate", campanhaId: m, combateId: luta, rev: c.rev, opId: oid("lote"), ops: [{ tipo: "turno", direcao: "proximo" }] })); };
const pedido = (acao, mais) => Object.assign({ acao, campanhaId: m }, mais);
const MESA = pedido("listar_personagens_campanha"), COMBATES = pedido("listar_combates"), DOCS = pedido("listar_documentos"), ROLAGENS = pedido("listar_rolagens", { limite: 10 });

/* A página aberta e já em dia; `saiu()` diz o que foi pedido desde a última vez. */
async function abrir(F, aba, opcoes) {
  G.marcarMesa(m); const p = await abrirCampanha(F, m, Object.assign({ aba }, opcoes)); await p.sincronizar(); let n = p.rede.corpos.length;
  p.saiu = () => { const novos = p.rede.corpos.slice(n); n = p.rede.corpos.length; return novos.filter((c) => c.acao !== "ler_imagem_documento").map((c) => c.acao === "lote" ? "[" + c.pedidos.map((x) => x.acao).join("+") + "]" : c.acao); };
  p.vida = (nome) => { const l = p.casca.querySelectorAll(".combate-linha, .combate-participante, li, .mesa-cartao").find((x) => x.textContent.includes(nome)); return l ? (/(\d+)\s*\/\s*90/.exec(l.textContent) || [])[1] || valorEm(l) : ""; };
  p.vezes = async (k, ms) => { for (let i = 0; i < k; i++) { andar(ms || 8000); await p.sincronizar(); } };
  p.saiu(); return p;
}
const valorEm = (l) => { const i = l.querySelectorAll("input").map((x) => x.value).find((v) => /^\d+$/.test(v || "")); return i || ""; };
const valorNaTela = (p) => (/Bento[^/]*?(\d+)\s*\/\s*90/.exec(p.texto()) || [])[1] || valorEm(p.casca.querySelectorAll(".mesa-cartao").find((x) => x.textContent.includes("Bento")) || p.casca);
const canalDeMentira = () => { const canais = new Set(); return class { constructor() { canais.add(this); } postMessage(x) { const y = JSON.stringify(x); canais.forEach((c) => { if (c !== this && c.onmessage) setTimeout(() => c.onmessage({ data: JSON.parse(y) }), 1); }); } close() { canais.delete(this); } }; };
const PERGUNTA = "sincronizar_campanha", AS_DUAS = "[listar_personagens_campanha+listar_combates]";
/* `fn` roda como outra pessoa, no meio da execução de agora. */
const outra = (fn) => { const e = G._EXEC, presa = ambiente.trava.presa; G._EXEC = null; try { return fn(); } finally { G._EXEC = e; ambiente.trava.presa = presa; } };
/* O servidor atende; `troca(corpo, resposta)` mexe no que volta. */
const comResposta = (F, troca) => { const f = (c) => { const r = F(c); return troca(c, r) || r; }; f.id = F.id; return f; };

t.grupo("Só vai o que precisava ir");
await caso("A", async () => {
  const p = await abrir(A, "Combate"); await p.vezes(5);
  t.igual("A · campanha parada: só a pergunta", p.saiu(), Array(5).fill(PERGUNTA));
});
await caso("B", async () => {
  let p = await abrir(A, "Combate"); documento("Mapa"); await p.sincronizar();
  t.igual("B · um documento muda, com o Combate aberto: nada é buscado", p.saiu(), [PERGUNTA]);
  p = await abrir(B, "Documentos"); documento("Carta"); await p.sincronizar();
  t.igual("  com Documentos aberta: só os documentos, sozinhos", p.saiu(), [PERGUNTA, "listar_documentos"]); t.ok("  e o novo aparece", /Carta/.test(p.texto()));
  p = await abrir(A, "Combate"); turno(); await p.sincronizar(); t.igual("  o turno passa: só os combates", p.saiu(), [PERGUNTA, "listar_combates"]);
  p = await abrir(A, "Personagens"); pv(bento, 40); await p.sincronizar(); t.igual("  um PV muda, com Personagens aberta: só a mesa", [p.saiu(), p.vida("Bento")], [[PERGUNTA, "listar_personagens_campanha"], "40"]);
});
await caso("C", async () => {
  for (const [quem, F] of [["mestre", A], ["jogador", C]]) {
    restaurar(PRONTA); semExecucao(); const p = await abrir(F, "Combate"); pv(bento, 33); await p.sincronizar();
    t.igual("C · um PV muda, com o Combate aberto (" + quem + "): uma requisição para as duas partes", p.saiu(), [PERGUNTA, AS_DUAS]);
    t.igual("  e o combate mostra o número novo", p.vida("Bento"), "33");
  }
  const leu = (c) => { A(pedido("sincronizar_campanha")); ambiente.contador.zerar(); ambiente.ligarRastro(); const r = bom(A(c)); const n = ambiente.contador.getValues + ambiente.contador.batchGet, resumos = ambiente.tirarRastro().filter((x) => x.metodo === "getValues" && x.aba === "PERSONAGENS" && x.nc === 1).length; return { n, resumos, r }; };
  leu(MESA); leu(COMBATES); const um = leu(MESA), dois = leu(COMBATES), junto = leu({ acao: "lote", pedidos: [MESA, COMBATES] });
  t.ok("  o servidor lê uma vez o que as duas têm em comum", junto.n < um.n + dois.n - 3 && junto.resumos <= 1, `${um.n} + ${dois.n} → ${junto.n}`);
  t.igual("  e responde o mesmo que as duas separadas", junto.r.dados.respostas.map((x) => x.dados), [um.r.dados, dois.r.dados]);
});
await caso("rolagens", async () => {
  const p = await abrir(A, "Combate"); p.G.RAMARolagens = { exibir() {} }; pv(cora, 12); rolar(B, m); await p.sincronizar();
  t.igual("a rolagem que chega junto vai na mesma requisição", p.saiu(), [PERGUNTA, AS_DUAS.replace("]", "+listar_rolagens]")]);
});

t.grupo("Nenhuma mudança se perde");
await caso("D", async () => {
  const p = await abrir(A, "Combate"); pv(bento, 30); pv(cora, 20); pv(bento, 29); await p.sincronizar();
  t.igual("D · várias fichas mudam perto uma da outra: tudo aparece, com uma busca", [p.saiu(), p.vida("Bento"), p.vida("Cora")], [[PERGUNTA, AS_DUAS], "29", "20"]);
});
await caso("E", async () => {
  let p = await abrir(A, "Combate"); pv(bento, 30); p.rede.depois.listar_combates = () => { pv(bento, 25); }; await p.sincronizar();
  t.igual("E · outra mudança com a resposta a caminho: chega na pergunta seguinte", p.vida("Bento"), "30"); await p.sincronizar(); t.igual("  sem uma terceira", p.vida("Bento"), "25");
  /* No servidor, entre a leitura da mesa e a do combate. */
  p = await abrir(A, "Combate"); pv(bento, 24); let vez = 0; ambiente.antesDe({ aba: "CAMPANHA_COMBATES", metodo: "getValues" }, () => { if (!vez++) outra(() => pv(bento, 23)); });
  await p.sincronizar(); await p.sincronizar(); if (!COM_SERVICO) t.ok("  no meio do lote: a outra gravação aconteceu", vez > 0); t.igual("  e o número final é o dela, se houve", p.vida("Bento"), vez ? "23" : "24");
  /* A lista pedida ao abrir a aba ainda no ar quando a mudança chega. */
  restaurar(PRONTA); semExecucao(); G.marcarMesa(m); p = await abrirCampanha(A, m, { aba: "Personagens" }); await p.sincronizar(); let soltar; p.rede.depois.listar_combates = () => new Promise((r) => { soltar = r; });
  await p.aba("Combate"); pv(bento, 11); const ida = p.sinc.perguntar(); await respira(20); soltar(); await ida; await respira(40);
  const vida = (/Bento[^/]*?(\d+)\s*\/\s*90/.exec(p.texto()) || [])[1]; t.igual("  a lista que já estava a caminho não vale pela mudança", vida, "11");
});
await caso("F", async () => {
  /* A segunda busca vem pela resposta que outra aba trouxe, com a primeira ainda no ar. */
  for (const aba of ["Personagens", "Combate"]) {
    restaurar(PRONTA); semExecucao(); const Canal = canalDeMentira(), acao = aba === "Combate" ? "lote" : "listar_personagens_campanha"; G.marcarMesa(m);
    const p = await abrirCampanha(A, m, { aba, canal: Canal }), dois = await abrirCampanha(A, m, { aba: "Configurações", canal: Canal }); await p.sincronizar();
    let soltar; andar(30000); pv(bento, 30); p.rede.depois[acao] = () => new Promise((r) => { soltar = r; }); const velha = p.sinc.perguntar(); await respira(30);
    pv(bento, 9); andar(30000); await dois.sincronizar(); await respira(40); const antes = valorNaTela(p) === "9"; soltar(); await velha; await respira(40);
    t.igual("F · " + aba + ": a resposta mais velha chega depois da mais nova, e fica a mais nova", [antes || aba === "Combate", valorNaTela(p)], [true, "9"]);
  }
});

t.grupo("Uma parte falha");
await caso("G", async () => {
  let falha = true; const F = comResposta(A, (c, r) => { const conserta = (x, y) => x.acao === "listar_combates" && falha ? { ok: false, erro: "servidor_falhou", acao: x.acao } : y; return c.acao === "lote" ? { ...r, dados: { respostas: c.pedidos.map((x, i) => conserta(x, r.dados.respostas[i])) } } : conserta(c, r); });
  falha = false; const p = await abrir(F, "Combate"); falha = true; pv(bento, 30); rolar(B, m); const chegaram = []; p.G.RAMARolagens = { exibir: (_r, o) => chegaram.push(o.nome) }; await p.sincronizar();
  t.igual("G · o combate falha: as rolagens e a mesa, que vieram, valem", [chegaram.length, p.G.document.body.textContent.includes("Bento"), p.vida("Bento")], [1, true, "41"]);
  p.saiu(); await p.vezes(30); const n = p.saiu().filter((x) => /combates/.test(x)).length; t.ok("  a que falhou volta sozinha, cada vez mais espaçada (4 minutos)", n >= 4 && n <= 8, n);
  falha = false; await p.vezes(8); t.igual("  e, quando dá certo, mostra o que mudou, sem outra mudança", p.vida("Bento"), "30"); p.saiu(); await p.vezes(10); t.igual("  e para de insistir", p.saiu(), Array(10).fill(PERGUNTA));
});
await caso("G no servidor", async () => {
  ambiente.contador.zerar(); const quebra = () => { let n = 0; ambiente.antesDe({ aba: "CAMPANHA_COMBATES", metodo: "getValues" }, () => { if (!n++) throw new Error("Service Spreadsheets failed"); }); };
  if (COM_SERVICO) ambiente.servicoAvancado.desligar(); quebra(); const r = bom(A({ acao: "lote", pedidos: [MESA, COMBATES] })).dados.respostas; if (COM_SERVICO) ambiente.servicoAvancado.ligar();
  t.igual("a planilha falha na leitura do combate: a mesa vem, e só ele diz que falhou", r.map((x) => x.ok), [true, false]);
});
await caso("H", async () => {
  const p = await abrir(A, "Combate"); pv(bento, 30); const gravou = JSON.stringify(linhasDe("PERSONAGENS").map((l) => l.rev)); p.rede.cortar.lote = 9; await p.sincronizar(); await respira(500);
  t.igual("H · a rede cai no meio: o número de antes fica", p.vida("Bento"), "41"); p.rede.cortar.lote = 0; await p.vezes(2); await respira(60);
  t.igual("  e volta: o novo aparece, sem nada gravado de novo", [p.vida("Bento"), JSON.stringify(linhasDe("PERSONAGENS").map((l) => l.rev)) === gravou], ["30", true]);
  p.rede.cortar.sincronizar_campanha = 9; pv(bento, 28); await p.sincronizar(); await respira(500); p.rede.cortar.sincronizar_campanha = 0; await p.vezes(1, 60000); t.igual("  a própria pergunta que cai também se recupera", p.vida("Bento"), "28");
});
await caso("ler_campanha", async () => {
  const p = await abrir(A, "Combate"); p.rede.cortar.ler_campanha = 1; bom(C({ acao: "sessao" })); bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { nome: "Farol Novo" } })); pv(bento, 30);
  await p.sincronizar(); await respira(500); t.ok("a campanha não vem: nada do que dependia dela é buscado", !/Farol Novo/.test(p.texto()) && p.vida("Bento") === "41");
  await p.vezes(1); await respira(40); t.igual("  e na pergunta seguinte vem tudo", [/Farol Novo/.test(p.texto()), p.vida("Bento")], [true, "30"]);
});

t.grupo("Uma resposta velha não encerra a busca de uma mudança nova");
const LISTA = "listar_personagens_campanha", PARADA = (k) => Array(k).fill(PERGUNTA);
/* Duas abas coordenadas: a primeira busca o 30, e a resposta fica presa; a
   segunda traz a marca do 9, e a busca dela falha. */
async function presa(aba, o) {
  o = o || {}; restaurar(PRONTA); semExecucao(); G.marcarMesa(m); const Canal = canalDeMentira(), falha = { n: 0, qual: LISTA };
  const F = comResposta(A, (c, r) => { if (falha.fora) return { ok: false, erro: "nao_encontrado" }; const cai = (x) => x.acao === falha.qual && falha.n > 0 && falha.n--; if (c.acao === "lote") return { ...r, dados: { respostas: c.pedidos.map((x, i) => cai(x) ? { ok: false, erro: "servidor_falhou", acao: x.acao } : r.dados.respostas[i]) } }; return cai(c) ? { ok: false, erro: "servidor_falhou" } : r; });
  const p = await abrirCampanha(F, m, { aba, canal: Canal }), dois = await abrirCampanha(A, m, { aba: o.segunda || aba, canal: Canal }); await p.sincronizar(); await respira(20);
  let soltar; andar(30000); if (o.velha) falha.n = 1; if (o.muda) o.muda(1); else pv(bento, 30); const desde = p.rede.corpos.length;
  p.rede.depois[o.acao || (aba === "Combate" ? "lote" : "listar_personagens_campanha")] = () => new Promise((r) => { soltar = r; }); const velha = p.sinc.perguntar(); await respira(30);
  if (o.muda) o.muda(2); else pv(bento, 9);
  if (o.qual) falha.qual = o.qual; falha.n = o.falhas === undefined ? 1 : o.falhas; andar(o.entre || 30000); await dois.sincronizar(); await respira(40);
  p.listas = (qual) => p.rede.corpos.slice(desde).flatMap((c) => c.acao === "lote" ? c.pedidos : c).filter((c) => c.acao === (qual || "listar_personagens_campanha")).length;
  p.soltar = async () => { soltar(); await velha; await respira(40); };
  p.vezes = async (k) => { for (let i = 0; i < k; i++) { andar(8000); await p.sincronizar(); } };
  p.falha = falha; p.dois = dois; p.canal = Canal; return p;
}
await caso("rec-A", async () => {
  for (const entre of [30000, 8500]) {
    const p = await presa("Personagens", { entre }); await p.soltar(); await p.vezes(16);
    t.igual("a busca nova falha e a velha (30) chega depois: a página mostra o 9 sem outra mudança (" + entre / 1000 + " s entre as duas)", [valorNaTela(p), p.falha.n], ["9", 0]);
    t.igual("  com uma busca a mais, e só", p.listas(), 3);
  }
});
await caso("rec-B", async () => {
  const p = await presa("Combate", { qual: "listar_personagens_campanha" }); await p.soltar(); await p.vezes(16);
  t.igual("a velha era um lote: o combate mostra o 9", p.G.document.body.textContent.includes("Bento") && valorNaTela(p), "9");
  await p.aba("Personagens"); await respira(30); t.igual("  e Personagens também", valorNaTela(p), "9"); await p.vezes(6); t.igual("  e continua", valorNaTela(p), "9");
});

await caso("rec-C", async () => {
  let p = await presa("Personagens", { falhas: 0 }); await p.soltar(); await p.vezes(8);
  t.igual("C · a nova chega antes da velha: fica a nova, sem buscar mais", [valorNaTela(p), p.listas()], ["9", 2]);
  /* A velha é a que falha. */
  p = await presa("Personagens", { falhas: 0, velha: true }); await p.soltar(); await p.vezes(8);
  t.igual("D · a velha falha depois de a nova chegar: nada se reabre", [valorNaTela(p), p.listas()], ["9", 2]);
  p = await presa("Personagens"); pv(bento, 7); andar(30000); await p.dois.sincronizar(); await respira(40); await p.soltar(); await p.vezes(8);
  t.igual("E · três mudanças, a do meio falha e a primeira chega por último: o estado final", [valorNaTela(p), p.listas()], ["7", 3]);
});
await caso("rec-F", async () => {
  const p = await presa("Combate", { qual: LISTA }); await p.soltar(); const n = p.rede.corpos.length; await p.vezes(6);
  t.igual("F · do lote, só a lista falhou: só ela volta", p.rede.corpos.slice(n).map((c) => c.acao).filter((a) => a !== PERGUNTA), [LISTA]);
});
await caso("rec-documentos", async () => {
  let k = 0; const p = await presa("Documentos", { acao: "listar_documentos", qual: "listar_documentos", muda: () => documento("Carta " + ++k) }); await p.soltar(); await p.vezes(16);
  t.igual("documentos: a mesma regra", [/Carta 1/.test(p.texto()), /Carta 2/.test(p.texto())], [true, true]);
});
await caso("rec-rolagens", async () => {
  /* A lista da aba e o cartão das recebidas são dois consumidores da mesma busca;
     sem a aba, o cartão tem a dele, curta. */
  for (const [quem, aba, pede] of [["a da aba, que serve aos dois", "Rolagens", 25], ["a do cartão, com outra aba aberta", "Combate", 10]]) { const falha = () => true;
    restaurar(PRONTA); semExecucao(); let n = 0; const cai = (c, r) => c.acao === "listar_rolagens" && n > 0 && falha(c) && n-- ? { ok: false, erro: "servidor_falhou" } : r;
    const p = await abrir(comResposta(A, (c, r) => c.acao === "lote" ? { ...r, dados: { respostas: c.pedidos.map((x, i) => cai(x, r.dados.respostas[i])) } } : cai(c, r)), aba), cartoes = []; p.G.RAMARolagens = { exibir: (_r, o) => cartoes.push(o.nome) }; await p.vezes(1);
    n = 1; rolar(B, m); const antes = p.casca.querySelectorAll("li").length, desde = p.rede.corpos.length; await p.sincronizar(); await p.vezes(5, 20000);
    const so = p.rede.corpos.slice(desde).flatMap((c) => c.acao === "lote" ? c.pedidos : c).filter((c) => c.acao === "listar_rolagens").map((c) => c.limite);
    t.igual("rolagens, falha " + quem + ": volta sozinha, uma vez", [cartoes.length, p.casca.querySelectorAll("li").length - antes >= 0, so.sort((x, y) => x - y)], [1, true, [pede, pede]]);
  }
});
await caso("rec-G", async () => {
  const p = await abrir(A, "Personagens"); pv(bento, 30); p.rede.cortar[LISTA] = 999; await p.sincronizar(); p.saiu(); const vezes = []; let antes = p.rede.corpos.length;
  for (let i = 1; i <= 30; i++) { await p.vezes(1); if (p.rede.corpos.slice(antes).some((c) => c.acao === LISTA)) vezes.push(i * 8); antes = p.rede.corpos.length; }
  const entre = vezes.map((v, i) => v - (vezes[i - 1] || 0)); t.ok("G · a lista falha por 4 minutos: as tentativas se espaçam", vezes.length >= 5 && vezes.length <= 7 && entre[0] === 8 && Math.max(...entre) >= 56, vezes.join(", ") + " s"); escrever("     tentativas: " + vezes.join(", ") + " s");
  pv(bento, 22); p.saiu(); p.rede.cortar[LISTA] = 0; await p.vezes(1); t.igual("I · outra mudança, durante a espera: vista na pergunta seguinte", [valorNaTela(p), p.saiu().includes(LISTA)], ["22", true]);
  await p.vezes(10); t.igual("H · recuperada: só a pergunta de sempre", p.saiu(), PARADA(10));
  pv(bento, 21); p.rede.cortar[LISTA] = 9; await p.vezes(4); p.rede.cortar[LISTA] = 0; await p.vezes(6); t.igual("  e uma falha que passa sozinha se resolve sem outra mudança", valorNaTela(p), "21"); p.saiu(); await p.vezes(38); t.igual("T · cinco minutos depois: nada além da pergunta", p.saiu(), PARADA(38));
});
await caso("rec-primeira", async () => {
  G.marcarMesa(m); const p = await abrirCampanha(A, m); p.rede.cortar[LISTA] = 999; await p.aba("Personagens"); await respira(400); const n = p.enviados(LISTA).length;
  t.ok("a primeira carga da lista falha: a tela diz, e não insiste sem parar", n <= 6 && p.botao(/Tentar/), n); p.rede.cortar[LISTA] = 0; for (let i = 0; i < 3; i++) { andar(8000); await p.sincronizar(); } await respira(30);
  t.igual("  e volta sozinha", valorNaTela(p), "41"); const k = p.enviados(LISTA).length; for (let i = 0; i < 6; i++) { andar(8000); await p.sincronizar(); } t.igual("  uma vez", p.enviados(LISTA).length, k);
  p.rede.cortar[LISTA] = 0;
});
await caso("rec-abrindo", async () => {
  /* A lista ainda no ar da abertura quando a mudança chega. */
  G.marcarMesa(m); const p = await abrirCampanha(A, m); let soltar; p.rede.depois[LISTA] = () => new Promise((r) => { soltar = r; }); await p.aba("Personagens"); pv(bento, 30); andar(8000); await p.sincronizar(); await respira(20); soltar(); await respira(40);
  t.igual("a mudança chega com a primeira carga ainda no ar: vale a mudança", valorNaTela(p), "30");
});
await caso("rec-K", async () => {
  const p = await abrir(A, "Personagens"); pv(bento, 30); p.rede.cortar[LISTA] = 9; await p.sincronizar(); await respira(60); p.rede.cortar[LISTA] = 0; p.saiu();
  p.G.document.visibilityState = "hidden"; await p.vezes(12); t.igual("K · página escondida com uma busca por refazer: nenhum pedido", p.saiu(), []);
  p.G.document.visibilityState = "visible"; await p.vezes(1); t.igual("  ao voltar, ela é refeita", [valorNaTela(p), p.saiu()], ["30", [PERGUNTA, LISTA]]);
});
await caso("rec-L", async () => {
  const p = await abrir(A, "Combate"); pv(bento, 30); turno(); p.rede.cortar.lote = 9; await p.sincronizar(); await respira(60); p.rede.cortar.lote = 0; await p.aba("Configurações"); p.saiu(); await p.vezes(4, 20000);
  t.igual("L · sai do Combate com a busca por refazer: a do combate é abandonada; a lista, que a página guarda, vem uma vez", p.saiu().filter((x) => x !== PERGUNTA), [LISTA]);
  await p.aba("Combate"); await respira(30); t.igual("  e, ao voltar, tudo em dia", p.vida("Bento"), "30");
});
await caso("rec-M", async () => {
  const p = await presa("Personagens", { falhas: 99 }); bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { visibilidade: "privado" } })); p.falha.fora = true;
  await p.vezes(1); t.ok("M · perdeu o acesso com a resposta velha a caminho", /Sem acesso/.test(p.texto())); const n = p.rede.corpos.length; await p.soltar(); await p.vezes(6);
  t.igual("  ela chega e não traz nada de volta; ninguém insiste", [/Bento/.test(p.texto()), p.rede.corpos.length - n], [false, 0]);
  const q = await presa("Personagens", { falhas: 99 }); q.G.RAMAAuth.contaMudou = () => true; const k = q.rede.corpos.length; await q.soltar(); await q.vezes(6);
  t.igual("  outra conta entrou neste navegador: a resposta velha não entra, e nada é pedido em nome dela", [valorNaTela(q), q.rede.corpos.length - k], ["41", 0]);
});
await caso("rec-ficha", async () => {
  /* A ficha aberta no combate também espera a mudança. */
  const p = await abrir(A, "Combate"); let r = { ok: false, erro: "servidor_falhou" }, vezes = 0; const b = p.casca.querySelectorAll("button").find((x) => /Bento/.test(x.textContent + (x.getAttribute("aria-label") || ""))); await p.clicar(b); await respira(20);
  const f = p.G.document.body.querySelector("iframe"); f.contentWindow = { RAMAFichaPainel: { recarregarSeLivre: async () => { vezes++; return r; }, temPendencia: () => false } }; pv(bento, 30); await p.sincronizar(); const um = vezes; p.saiu(); r = { ok: false, motivo: "editando", ocupada: true }; await p.vezes(3); const dois = vezes; r = { ok: true }; await p.vezes(4);
  t.igual("a ficha aberta no combate: falhou, depois estava sendo editada, e por fim se atualizou, sem reler o resto", [um, dois, vezes, p.saiu().filter((x) => x !== PERGUNTA)], [1, 4, 5, []]);
});
await caso("rec-ordem", async () => {
  const p = await abrir(A, "Personagens"), L = p.G.RAMAUtil.ordemDeLeituras(), um = L.pedir(), dois = L.pedir();
  t.igual("leituras de mesa com a mesma revisão: vale a pedida por último", [L.aceitar(dois, 4), L.aceitar(um, 4), L.aceitar(L.pedir(), 4)], [true, false, true]);
});

t.grupo("As mesas dos sistemas");
/* O que o outro mestre faz em cada uma. As que se gravam inteiras: na mesa de agora. */
const grava = (nome, muda) => (mm, n) => { const F = C, l = bom(F({ acao: "ler_" + nome, campanhaId: mm })), e = l.dados.estado; muda(e, n); bom(F({ acao: "salvar_" + nome, campanhaId: mm, rev: l.rev || 0, opId: oid(), estado: e }), nome); };
const opera = (sis, operacao) => (mm, n) => { const F = C, d = sis === "viagens" ? {} : bom(F({ acao: "ler_" + sis, campanhaId: mm })).dados; bom(F({ acao: MESAS[sis].operar, campanhaId: mm, opId: oid(), rev: d.rev, operacao: operacao(n) }), sis); };
const MUDA = {
  hexatombe: grava("hexatombe", (e, n) => { e.ativo = true; e.dia = n + 1; }), hacking: grava("hacking", (e, n) => { e.ativo = true; G.RAMAHacking.criarCena(e, { nome: "Servidor " + n, dt: 20 }); }),
  perigos: grava("perigos", (e, n) => { e.ativo = true; G.RAMAPerigos.criar(e, "navio", "Navio " + n, { duracao: 9 }); }), viagens: opera("viagens", (n) => n ? { tipo: "nova_viagem", nome: "Rota " + n, origem: "Aqui", destino: "Lá", modulo: "curta", velocidade: "padrao" } : { tipo: "ligar", ativo: true }),
  oblivio: grava("oblivio", (e, n) => { e.missao = { id: "missao-000" + n, nome: "Alfa " + n, mortos: [] }; }), vampiro: grava("vampiro", (e, n) => { e.noite = n + 1; }), goblins: grava("goblins", (e, n) => { e.dia = n + 1; }), tormenta20: grava("tormenta20", (e, n) => { e.dia = n + 1; }),
  brutal: opera("brutal", () => ({ tipo: "novaSessao" })), ordem2: opera("ordem2", (n) => ({ tipo: "novaMissao", nome: "Farol " + n })), hda: opera("hda", () => ({ tipo: "iniciarSessao" })),
};
const prontas = {};
async function mesaDe(sis) {
  if (prontas[sis]) return prontas[sis];
  restaurar(PRONTA); semExecucao(); const s = MESAS[sis], mm = novaMesa(A, "Mesa", { sistema: s.sistema || sis }); bom(A({ acao: "salvar_participantes", campanhaId: mm, membros: [conta(B), conta(C, "mestre")] })); MUDA[sis](mm, 0); G.marcarMesa(mm); semExecucao();
  return prontas[sis] = { sis, s, mm, foto: fotografar() };
}
/* A mesa aberta e em dia, e quantas vezes ela foi lida desde então. */
async function abrirMesa(x, F, o) {
  if (!(o && o.segue)) { restaurar(x.foto); semExecucao(); } const p = await abrirCampanha(F || A, x.mm, Object.assign({ modulos: x.s.modulos, telas: x.s.telas }, o)); if (x.s.arruma) x.s.arruma(p); await p.aba(x.s.aba); await respira(30); await p.sincronizar(); await respira(20);
  let n = p.rede.corpos.length; p.lidas = () => p.rede.corpos.slice(n).filter((c) => c.acao === x.s.ler).length; p.zera = () => { n = p.rede.corpos.length; };
  p.vezes = async (k, ms) => { for (let i = 0; i < k; i++) { andar(ms || 20000); await p.sincronizar(); } }; return p;
}
const igualA = async (x, p, F) => { const q = await abrirMesa(x, F, { segue: true }); return p.texto() === q.texto(); };
for (const sis of Object.keys(MUDA)) await caso("rec-N " + sis, async () => {
  const x = await mesaDe(sis), p = await abrirMesa(x), antes = p.texto(); MUDA[sis](x.mm, 1); p.rede.cortar[x.s.ler] = 9; await p.sincronizar(); await respira(300);
  const ficou = p.texto() === antes; p.rede.cortar[x.s.ler] = 0; p.zera(); await p.vezes(4); await respira(30);
  t.igual("N · " + sis + ": a leitura da mudança cai, e ela aparece quando a rede volta, sem ninguém mexer de novo", [ficou, p.texto() !== antes && await igualA(x, p)], [true, true]);
  const n = p.lidas(); await p.vezes(6); t.igual("  com uma leitura, e depois só a pergunta de sempre", [n, p.lidas()], [1, 1]);
});
/* O que ocupa a mesa. As que se gravam inteiras respondem por RAMAFila.mesa. */
const OCUPA = { viagens: /^Concluir etapa$/, brutal: /^Nova sessão$/, ordem2: /^Pedir$/, hda: /^Iniciar combate$/ };
for (const sis of Object.keys(MUDA)) await caso("rec-JO " + sis, async () => {
  const x = await mesaDe(sis); let ocupada = false; if (sis === "viagens") { restaurar(x.foto); MUDA[sis](x.mm, 1); x.foto = fotografar(); }
  let p = await abrirMesa(x), soltar; MUDA[sis](x.mm, 2); p.zera(); p.rede.depois[x.s.ler] = () => new Promise((r) => { soltar = r; }); await p.sincronizar(); MUDA[sis](x.mm, 3); await p.vezes(1); await respira(20); soltar(); await respira(30);
  t.igual("J · " + sis + ": outra mudança com a leitura da primeira no ar: a tela fica com a última", [await igualA(x, p), p.lidas()], [true, 2]);
  restaurar(x.foto); semExecucao(); G.marcarMesa(x.mm); p = await abrirCampanha(A, x.mm, { modulos: x.s.modulos, telas: x.s.telas }); if (x.s.arruma) x.s.arruma(p);
  const mesa = p.G.RAMAFila.mesa; p.G.RAMAFila.mesa = (o) => { const y = mesa(o), oc = y.ocupada; y.ocupada = () => ocupada || oc(); return y; };
  await p.aba(x.s.aba); await respira(30); await p.sincronizar(); await respira(20); let n = p.rede.corpos.length; const lidas = () => p.rede.corpos.slice(n).filter((c) => c.acao === x.s.ler).length, passa = async (k) => { for (let i = 0; i < k; i++) { andar(20000); await p.sincronizar(); } await respira(20); };
  if (OCUPA[sis]) { p.rede.antes[x.s.operar] = () => new Promise((r) => { soltar = r; }); await p.clicar(OCUPA[sis]); } else ocupada = true;
  MUDA[sis](x.mm, 2); await passa(3); const durante = lidas(); if (OCUPA[sis]) soltar(); else ocupada = false; await respira(30); await passa(2); const depois = lidas(); await passa(4);
  t.igual("O · " + sis + ": a mudança chega com uma ação em andamento, espera, e aparece depois dela", [durante, depois >= 1 && depois <= 2, lidas() === depois, await (async () => { const q = await abrirCampanha(A, x.mm, { modulos: x.s.modulos, telas: x.s.telas }); if (x.s.arruma) x.s.arruma(q); await q.aba(x.s.aba); await respira(30); return p.texto() === q.texto(); })()], [0, true, true, true]);
});
await caso("rec-mesa G", async () => {
  const x = await mesaDe("goblins"), p = await abrirMesa(x); p.rede.cortar.ler_goblins = 999; MUDA.goblins(x.mm, 1); await p.sincronizar(); p.zera(); const quando = []; let n = 0;
  for (let i = 1; i <= 12; i++) { await p.vezes(1); await respira(30); if (p.lidas() > n) quando.push(i * 20); n = p.lidas(); } t.ok("G · a leitura da mesa falha por 4 minutos: as tentativas se espaçam", quando.length >= 4 && quando.length <= 6 && quando[quando.length - 1] - quando[quando.length - 2] >= 60, quando.join(", ") + " s"); escrever("     tentativas da mesa: " + quando.join(", ") + " s");
  MUDA.goblins(x.mm, 5); p.rede.cortar.ler_goblins = 0; p.zera(); await p.vezes(1); await respira(20); t.igual("I · e uma mudança nova é vista na hora", [p.lidas(), await igualA(x, p)], [1, true]); await p.vezes(15); t.igual("H · T · depois, nada", p.lidas(), 1);
});
await caso("rec-mesa L", async () => {
  const x = await mesaDe("vampiro"), p = await abrirMesa(x); p.rede.cortar.ler_vampiro = 9; MUDA.vampiro(x.mm, 1); await p.sincronizar(); await respira(60); p.rede.cortar.ler_vampiro = 0; await p.aba("Rolagens"); p.zera(); await p.vezes(8);
  t.igual("L · sai da mesa com a leitura por refazer: ela não é mais lida", p.lidas(), 0); await p.aba("Crônica"); await respira(30); t.igual("  e, ao voltar, uma leitura, e em dia", [p.lidas(), await igualA(x, p)], [1, true]);
});
await caso("rec-mesa P", async () => {
  for (const sis of ["goblins", "tormenta20", "brutal", "ordem2", "hda", "vampiro"]) {
    const x = await mesaDe(sis), p = await abrirMesa(x); await p.aba("Personagens"); await respira(20); await p.aba(x.s.aba); await respira(30); await p.vezes(1); p.zera(); MUDA[sis](x.mm, 1); G.marcarMesa(x.mm, ["personagens"]); await p.vezes(1); await respira(20);
    const n = p.lidas(); p.zera(); G.marcarMesa(x.mm, ["personagens"]); await p.vezes(1); await respira(20); const so = p.lidas();
    t.igual("P · " + sis + ": a mesa e as fichas mudam juntas: uma leitura; só as fichas: " + (sis === "vampiro" ? "nenhuma" : "uma"), [n, so, await igualA(x, p)], [1, sis === "vampiro" ? 0 : 1, true]);
  }
});
await caso("rec-mesa Q", async () => {
  let x = await mesaDe("hacking"), p = await abrirMesa(x); p.rede.cortar.ler_hacking = 9; MUDA.hacking(x.mm, 1); await p.sincronizar(); await respira(60); p.rede.cortar.ler_hacking = 0; const l = bom(C({ acao: "ler_hacking", campanhaId: x.mm })); bom(C({ acao: "salvar_hacking", campanhaId: x.mm, rev: l.rev, opId: oid(), estado: Object.assign(l.dados.estado, { ativo: false }) }));
  p.zera(); await p.vezes(8); t.igual("Q · a mecânica é desligada com a leitura por refazer: ela não é mais lida, e a aba some", [p.lidas(), p.casca.querySelectorAll(".r-aba").some((y) => y.textContent === "Hacking")], [0, false]);
  x = await mesaDe("goblins"); p = await abrirMesa(x); p.rede.cortar.ler_goblins = 9; MUDA.goblins(x.mm, 1); await p.sincronizar(); await respira(60); p.rede.cortar.ler_goblins = 0; bom(A({ acao: "salvar_campanha", campanhaId: x.mm, dados: { sistema: "universal" } })); p.zera(); await p.vezes(8);
  t.igual("  o mesmo quando a campanha troca de sistema", [p.lidas(), p.casca.querySelectorAll(".r-aba").some((y) => y.textContent === "Covil")], [0, false]);
});
await caso("rec-mesa M", async () => {
  let fora = false; const x = await mesaDe("goblins"), p = await abrirMesa(x, comResposta(A, () => fora ? { ok: false, erro: "nao_encontrado" } : null)), antes = p.texto(); let soltar; p.rede.depois.ler_goblins = () => new Promise((r) => { soltar = r; }); MUDA.goblins(x.mm, 1); await p.sincronizar(); fora = true; await p.vezes(1); const n = p.rede.corpos.length; soltar(); await respira(30); await p.vezes(4);
  t.igual("M · perdeu o acesso com a leitura da mesa a caminho: ela não volta", [/Sem acesso/.test(p.texto()), /Covil/.test(p.texto()), antes !== p.texto(), p.rede.corpos.length - n], [true, false, true, 0]);
});
await caso("rec-mesa R", async () => {
  /* O Desejo Obscuro que ficou pela metade: quem termina é a leitura da mesa. */
  const x = await mesaDe("brutal"); restaurar(x.foto); semExecucao(); const molde = await abrirCampanha(B, x.mm, { modulos: x.s.modulos }), f = bom(B({ acao: "criar_personagem", dados: molde.F.criarFicha({ nome: "Bento", tipoFicha: "brutal" }) })).dados.id; bom(B({ acao: "vincular_personagem", campanhaId: x.mm, personagemId: f })); G.marcarMesa(x.mm);
  let caiu = 9; const morre = (fn) => { ambiente.matarEm({ aba: "PERSONAGENS_BLOCOS", metodo: "setValues" }); let r = null; try { r = fn(); } catch { /* acabou ali */ } ambiente.removerGanchos(); if (ambiente.novaExecucao()) r = null; semExecucao(); return r; };
  const cai = Object.assign((c) => { if (c.acao !== "ler_brutal" || caiu >= 1) return A(c); caiu++; return morre(() => A(c)) || { ok: false, erro: "servidor_falhou" }; }, { id: A.id });
  const com = Object.assign({}, x, { foto: fotografar() }), p = await abrirMesa(com, cai), DESEJO = { acao: "brutal_operar", campanhaId: x.mm, operacao: { tipo: "apego", apego: "desejo", quem: f, descricao: "Sintético" } };
  morre(() => B({ ...DESEJO, opId: oid() })); const cru = () => { const s = JSON.parse(linhasDe("CAMPANHA_BRUTAL").find((l) => l.campanhaId === x.mm).dadosJson).sobreviventes[f]; return [s.desejoRevelado, s.pt]; }, marca = () => bom(B({ acao: "ler_personagem", personagemId: f })).dados.brutal.apegos.desejo.revelado === true;
  const eram = cru(), falta = !marca(); G.marcarMesa(x.mm, ["brutal"]); caiu = 0;
  await p.vezes(1); await respira(30); const meio = marca(); p.zera(); await p.vezes(4); await respira(30);
  t.igual("R · a leitura que completava o Desejo é encerrada no meio: outra completa, sem PT a mais", [eram[0], falta, caiu, meio, marca(), JSON.stringify(cru()) === JSON.stringify(eram)], [true, true, 1, false, true, true]); const n = p.lidas(); await p.vezes(4); t.ok("  e para por aí", n >= 1 && p.lidas() === n, n + " → " + p.lidas());
});

t.grupo("A mesa aberta direto acompanha as fichas");
/* Um valor de jogo da ficha que a mesa mostra. */
const VALOR = {
  goblins: (f) => { f.goblins.ocupacao = "mercenario"; }, brutal: (f, n, G) => { f.brutal.arquetipo = Object.keys(G.RAMABrutalCatalogo.ARQUETIPOS)[n]; },
  tormenta20: (f, n) => { f.tormenta20.condicoes = [{ id: "abalado", n }]; f.tormenta20.recursos.pm = 0; f.tormenta20.recursos.pv = 1 - n; }, ordem2: (f, n) => { f.ordem2.recursos.pv.atual = n; }, hda: (f, n) => { f.hda.estado.ph = n; }, vampiro: () => {},
};
const DIRETAS = ["goblins", "brutal", "tormenta20", "ordem2", "hda"], lerFicha = (F, id) => bom(F({ acao: "ler_personagem", personagemId: id }));
const mudarFicha = (F, id, muda) => { const l = lerFicha(F, id), f = l.dados; muda(f); bom(F({ acao: "salvar_personagem", personagemId: id, rev: l.rev, dados: f }), "salvar a ficha"); };
const comFichas = {};
async function novaFicha(F, x, nome) {
  const y = comFichas[x.sis], s = x.s, f = y.molde.F.criarFicha({ nome, tipoFicha: x.sis }); if (s.bloco) f[x.sis] = s.bloco(y.molde.G);
  const id = bom(F({ acao: "criar_personagem", dados: f }), "criar").dados.id; bom(F({ acao: "vincular_personagem", campanhaId: x.mm, personagemId: id }), "vincular"); return id;
}
async function mesaComFicha(sis) {
  const x = await mesaDe(sis); restaurar(x.foto); semExecucao(); if (comFichas[sis]) { restaurar(comFichas[sis].foto); return comFichas[sis]; }
  const y = comFichas[sis] = Object.assign({}, x, { molde: await abrirCampanha(B, x.mm, { modulos: x.s.modulos }) }); if (x.s.arruma) x.s.arruma(y.molde);
  y.f = await novaFicha(B, x, "Alice"); G.marcarMesa(x.mm); semExecucao(); y.foto = fotografar(); return y;
}
for (const sis of DIRETAS) await caso("fic-A " + sis, async () => {
  const x = await mesaComFicha(sis);
  for (const antes of ["", "Personagens"]) {
    restaurar(x.foto); semExecucao(); let p = await abrirCampanha(A, x.mm, { modulos: x.s.modulos, telas: x.s.telas }); if (x.s.arruma) x.s.arruma(p);
    if (antes) { await p.aba(antes); await respira(20); } await p.aba(x.s.aba); await respira(30); await p.sincronizar(); await respira(20);
    let n = p.rede.corpos.length; const pedidos = () => { const l = p.rede.corpos.slice(n).map((c) => c.acao).filter((a) => a !== PERGUNTA); n = p.rede.corpos.length; return l; }, passa = async (k) => { for (let i = 0; i < k; i++) { andar(20000); await p.sincronizar(); } await respira(30); };
    const nome = "Aurora"; mudarFicha(B, x.f, (f) => { f.nome = nome; }); await passa(5); const lidas = pedidos(), viu = p.texto().includes(nome) && !p.texto().includes("Alice");
    t.igual("A–G · " + sis + (antes ? ", passando por Personagens" : ", aberta direto") + ": o nome novo aparece, com uma leitura da mesa", [viu, await igualA(x, p), lidas.filter((a) => a === x.s.ler).length], [true, true, 1]);
    if (!antes && sis !== "hda") t.ok("  sem buscar a lista geral", !lidas.includes("listar_personagens_campanha"), lidas);
    mudarFicha(B, x.f, (f) => VALOR[sis](f, 3, x.molde.G)); if (sis === "ordem2") await p.clicar(p.casca.querySelectorAll(".r-aba").find((b) => b.dataset.mesaAba === "personagens")); const texto = p.texto(); await passa(5);
    t.igual("H · um valor de jogo da ficha", [p.texto() !== texto, pedidos().filter((a) => a === x.s.ler).length], [true, 1]);
    if (sis === "ordem2") await p.clicar(p.casca.querySelectorAll(".r-aba").find((b) => b.dataset.mesaAba === "cena"));
    mudarFicha(B, x.f, (f) => { f.nome = "Clara"; }); MUDA[sis](x.mm, 2); await passa(5);
    t.igual("I · a ficha e a mesa juntas: uma leitura", [p.texto().includes("Clara"), await igualA(x, p), pedidos().filter((a) => a === x.s.ler).length], [true, true, 1]);
    p.rede.cortar[x.s.ler] = 9; mudarFicha(B, x.f, (f) => { f.nome = "Dalva"; }); await passa(1); await respira(200); p.rede.cortar[x.s.ler] = 0; pedidos(); const semEla = !p.texto().includes("Dalva"); await passa(5);
    t.igual("J · a leitura cai: volta sozinha, e para", [semEla, p.texto().includes("Dalva"), pedidos().filter((a) => a === x.s.ler).length], [true, true, 1]);
  }
});
await caso("fic-F", async () => {
  let falha = true; const cai = (c, r) => falha && c.acao === "listar_personagens_campanha" ? { ok: false, erro: "servidor_falhou", acao: c.acao } : r;
  const F = comResposta(A, (c, r) => c.acao === "lote" ? { ...r, dados: { respostas: c.pedidos.map((y, i) => cai(y, r.dados.respostas[i])) } } : cai(c, r));
  const x = await mesaComFicha("hda"), p = await abrirCampanha(F, x.mm, { modulos: x.s.modulos, telas: x.s.telas });
  await p.aba(x.s.aba); await respira(60); await p.sincronizar(); await respira(20); mudarFicha(B, x.f, (f) => { f.nome = "Aurora"; }); const passa = async (k) => { for (let i = 0; i < k; i++) { andar(20000); await p.sincronizar(); } await respira(30); };
  await passa(1); t.ok("F · Mesa de Ooo, com a lista dos rostos falhando: os dados da mesa se atualizam", p.texto().includes("Aurora"));
  falha = false; const n = p.enviados("listar_personagens_campanha").length, l = p.enviados("ler_hda").length; await passa(5); const veio = p.enviados("listar_personagens_campanha").length - n; await passa(5);
  t.igual("  e a lista dos rostos volta sozinha, uma vez, sem reler a mesa", [veio, p.enviados("listar_personagens_campanha").length - n, p.enviados("ler_hda").length - l], [1, 1, 0]);
});
await caso("fic-vampiro", async () => {
  const x = await mesaComFicha("vampiro"), s = x.s;
  const nomes = (p, rotulo) => { const c = p.campo(rotulo); return c ? c.querySelectorAll("option").map((o) => o.textContent) : []; }, passa = async (p, k) => { for (let i = 0; i < (k || 5); i++) { andar(20000); await p.sincronizar(); } await respira(30); };
  const abre = async () => { const p = await abrirCampanha(A, x.mm, { modulos: s.modulos, telas: s.telas }); await p.aba(s.aba); await respira(30); await p.sincronizar(); await respira(20); return p; };
  const solta = (id, F) => bom((F || B)({ acao: "vincular_personagem", personagemId: id, campanhaId: x.mm, vincular: false }));
  let p = await abre(); const bruno = await novaFicha(C, x, "Bruno"); await passa(p); t.igual("O · Vampiro: outro personagem entra", nomes(p, "Diabolista"), ["Alice", "Bruno"]);
  mudarFicha(B, x.f, (f) => { f.nome = "Aurora"; }); await passa(p); t.igual("Q · um personagem muda de nome", nomes(p, "Diabolista"), ["Aurora", "Bruno"]);
  solta(bruno, C); await passa(p); t.igual("P · um sai", nomes(p, "Diabolista"), ["Aurora"]);
  const dora = await novaFicha(C, x, "Dora"); solta(x.f); await passa(p); t.igual("R · um troca de lugar com outro", nomes(p, "Diabolista").filter((z) => !/Escolha/.test(z)), ["Dora"]);
  solta(dora, C); await passa(p); t.ok("S · todos saem", /Nenhuma ficha de Vampiro/.test(p.texto()) && !/Dora|Aurora/.test(p.texto()));
  await novaFicha(C, x, "Elis"); await passa(p); t.igual("N · o primeiro entra numa mesa vazia", nomes(p, "Diabolista").filter((z) => !/Escolha/.test(z)), ["Elis"]);
});

/* A Crônica com o formulário começado enquanto as fichas entram e saem. */
const cronica = async (F, dentro, o) => {
  const x = await mesaComFicha("vampiro"), ids = { Alice: x.f }; for (const n of dentro || []) ids[n] = await novaFicha(C, x, n); G.marcarMesa(x.mm); semExecucao();
  const p = await abrirCampanha(F || A, x.mm, Object.assign({ modulos: x.s.modulos, telas: x.s.telas }, o)); await p.aba(x.s.aba); await respira(30); await p.sincronizar(); await respira(20);
  const no = (form, rotulo) => p.casca.querySelector('[data-formulario="' + form + '"]').querySelectorAll(".r-campo").find((c) => c.querySelector("label").textContent.trim() === rotulo).querySelector("input, select");
  const passa = async (k) => { for (let i = 0; i < (k || 1); i++) { andar(20000); await p.sincronizar(); } await respira(30); }, poe = (c, v) => { c.focus(); c.dispatchEvent(new p.G.Event("focusin", { bubbles: true })); c.value = v; ["input", "change"].forEach((e) => c.dispatchEvent(new p.G.Event(e, { bubbles: true }))); if (c.blur) c.blur(); };
  const sai = (id, G2) => bom((G2 || (id === x.f ? B : C))({ acao: "vincular_personagem", personagemId: id, campanhaId: x.mm, vincular: false })), ops = () => p.rede.corpos.filter((c) => c.acao === "vampiro_operar").map((c) => c.operacao);
  const xp = () => p.casca.querySelector('[data-formulario="conceder-xp"]').querySelectorAll("label").filter((l) => l.querySelector("input") && l.querySelector("input").type === "checkbox"), marcados = () => xp().filter((l) => l.querySelector("input").checked).map((l) => l.textContent);
  const aperta = async (form) => { await p.clicar(p.casca.querySelector('[data-formulario="' + form + '"]').querySelectorAll("button").at(-1)); await respira(30); }, mostra = (c) => (c.querySelectorAll("option").find((z) => z.value === c.value) || { textContent: "" }).textContent;
  return { x, ids, p, no, passa, poe, sai, ops, xp, marcados, aperta, mostra };
};
const marcarCaixa = (z, l) => { const c = l.querySelector("input"); c.checked = true; ["input", "change"].forEach((e) => c.dispatchEvent(new z.p.G.Event(e, { bubbles: true }))); };
await caso("fic-selecao", async () => {
  let z = await cronica(); marcarCaixa(z, z.xp()[0]); z.poe(z.no("conceder-xp", "XP"), "5"); await novaFicha(C, z.x, "Bruno"); await z.passa();
  t.igual("T · preparando XP para Alice, Bruno entra: a marca e o valor ficam, e ele chega desmarcado", [z.xp().map((l) => l.textContent), z.marcados(), z.no("conceder-xp", "XP").value], [["Alice", "Bruno"], ["Alice"], "5"]);
  mudarFicha(B, z.x.f, (f) => { f.nome = "Aurora"; }); await z.passa(); t.igual("V · Alice vira Aurora no meio do formulário", [z.marcados(), z.no("conceder-xp", "XP").value], [["Aurora"], "5"]);
  await z.aperta("conceder-xp"); t.igual("  e só ela recebe", [z.ops().length, z.ops()[0].personagens, z.ops()[0].valor], [1, [z.x.f], 5]);

  z = await cronica(A, ["Bruno"]); z.poe(z.no("dano", "Quanto"), "4"); z.sai(z.ids.Alice); await z.passa(); const d = z.no("dano", "Personagem");
  t.igual("U · Alice estava no dano e saiu: ninguém entra no lugar, e a tela diz quem saiu", [d.value, z.mostra(d), z.no("dano", "Quanto").value], ["", "Escolha (Alice saiu)", "4"]);
  await z.passa(2); await z.aperta("dano"); t.igual("  aplicar assim não manda nada, e pede a escolha", [z.ops().length, /Escolha de novo quem recebe/.test(z.p.naTela().map((a) => a.texto).join())], [0, true]);
  z.poe(z.no("dano", "Personagem"), z.ids.Bruno); await z.passa(); await z.aperta("dano"); t.igual("  escolhido Bruno, vai para ele com o valor digitado", z.ops().map((o) => [o.persona, o.valor]), [[z.ids.Bruno, 4]]);

  z = await cronica(A, ["Bruno"]); marcarCaixa(z, z.xp()[0]); z.sai(z.ids.Alice); await novaFicha(C, z.x, "Alice"); await z.passa();
  t.igual("V · outra ficha com o mesmo nome no lugar: não herda a marca nem a escolha", [z.marcados(), z.no("dano", "Personagem").value, z.no("checagem", "Pedir Checagem de").value, z.xp().map((l) => l.textContent)], [[], "", "", ["Bruno", "Alice"]]);
  z = await cronica(A, ["Alice"]); const segunda = z.ids.Alice; marcarCaixa(z, z.xp()[1]); z.poe(z.no("maculas", "Personagem"), segunda); await novaFicha(C, z.x, "Dora"); await z.passa(); await z.aperta("conceder-xp"); await z.passa(); await z.aperta("maculas");
  t.igual("  duas com o mesmo nome: cada ação vai ao id certo", z.ops().map((o) => o.persona || o.personagens[0]), [segunda, segunda]);

  z = await cronica(A, ["Bruno"]); await z.aperta("diablerie"); z.sai(z.ids.Bruno); await z.passa(); await z.p.clicar(z.p.G.document.body.querySelectorAll(".r-modal__rodape button").at(-1)); await respira(30);
  t.igual("U · a vítima sai com a pergunta da Diablerie aberta: confirmar não faz nada", [z.ops().length, /saiu da campanha/.test(z.p.naTela().map((a) => a.texto).join())], [0, true]);
  z = await cronica(A, ["Bruno"]); const rel = z.p.campo("Quem deve"); t.ok("  Favores e Memoriam usam a mesma lista", !!rel && rel.hasAttribute("data-alvo") && rel.querySelectorAll("option").some((o) => /Bruno/.test(o.textContent)));
});
await caso("fic-servidor", async () => {
  /* A ficha sai com o pedido a caminho: a tela ainda não sabia. */
  const vit = (id) => JSON.stringify(lerFicha(id === comFichas.vampiro.f ? B : C, id).dados.vampiro); let z = await cronica(A, ["Bruno"]); z.poe(z.no("dano", "Quanto"), "2"); z.sai(z.ids.Alice); let a = [vit(z.ids.Alice), vit(z.ids.Bruno)]; await z.aperta("dano");
  t.igual("U · o servidor recusa o dano numa ficha que acabou de sair, e a outra não recebe", [z.ops().length, vit(z.ids.Alice) === a[0], vit(z.ids.Bruno) === a[1], z.p.naTela().length > 0], [1, true, true, true]);
  z = await cronica(A, ["Bruno"]); z.xp().forEach((l) => marcarCaixa(z, l)); z.sai(z.ids.Alice); a = [vit(z.ids.Alice), vit(z.ids.Bruno)]; await z.aperta("conceder-xp");
  t.igual("  o XP vai só para quem está, e a tela diz que faltou uma", [vit(z.ids.Alice) === a[0], vit(z.ids.Bruno) !== a[1], /1 das 2 fichas não receberam/.test(z.p.naTela().map((q) => q.texto).join())], [true, true, true]);
});
await caso("fic-ordem", async () => {
  /* K: a leitura antiga da crônica chega depois da lista nova. */
  const z = await cronica(A, ["Bruno"]); let soltar; z.p.rede.depois.ler_vampiro = () => new Promise((r) => { soltar = r; }); MUDA.vampiro(z.x.mm, 5); await z.passa(); z.sai(z.ids.Alice); await z.passa(); const antes = z.xp().map((l) => l.textContent); soltar(); await respira(30);
  t.igual("K · a leitura pedida antes chega depois da lista: quem saiu não volta, e a noite nova entra", [antes, z.xp().map((l) => l.textContent), /Noite 6|noite 6/.test(z.p.texto()) || z.p.casca.querySelectorAll("input").some((c) => c.value === "6")], [["Bruno"], ["Bruno"], true]);
  /* L: sai da aba com a leitura por vir. */
  const x = await mesaComFicha("goblins"), p = await abrirMesa(x, A, { segue: true }); p.rede.cortar.ler_goblins = 9; mudarFicha(B, x.f, (f) => { f.nome = "Aurora"; }); await p.vezes(1); await respira(60); p.rede.cortar.ler_goblins = 0; await p.aba("Rolagens"); p.zera(); await p.vezes(6); const fora = p.lidas(); await p.aba(x.s.aba); await respira(30);
  t.igual("L · sai da mesa com a busca pendente: ela não é lida até voltar", [fora, p.lidas(), p.texto().includes("Aurora")], [0, 1, true]);
  /* W: perde o acesso com a leitura no ar. */
  let sem = false; const y = await mesaComFicha("goblins"), q = await abrirMesa(y, comResposta(A, () => sem ? { ok: false, erro: "nao_encontrado" } : null), { segue: true }); q.rede.depois.ler_goblins = () => new Promise((r) => { soltar = r; }); mudarFicha(B, y.f, (f) => { f.nome = "Aurora"; }); await q.vezes(1); sem = true; await q.vezes(1); soltar(); await respira(30); q.zera(); await q.vezes(4);
  t.igual("W · perde o acesso com a leitura no ar: nada volta à tela nem é pedido", [q.texto().includes("Aurora"), q.texto().includes("Alice"), q.lidas()], [false, false, 0]);
});
await caso("fic-X", async () => {
  for (const sis of DIRETAS) { const x = await mesaComFicha(sis); restaurar(x.foto); bom(A({ acao: "salvar_participantes", campanhaId: x.mm, membros: [conta(B), conta(C)] })); const f = await novaFicha(C, x, "Cora"); G.marcarMesa(x.mm); semExecucao(); const p = await abrirMesa(x, B, { segue: true }), q = await abrirMesa(x, A, { segue: true }); mudarFicha(C, f, (z) => { z.nome = "Aurora"; }); await p.vezes(1); await q.vezes(1); await respira(20); t.igual("X · " + sis + ": a mestre e um jogador, cada um com o que a conta dele vê", [await igualA(x, p, B), await igualA(x, q), q.texto().includes("Aurora")], [true, true, true]); }
  /* O jogador de Vampiro: a crônica que ele vê depende das fichas dele. */
  const z = await cronica(B); let n = z.p.enviados("ler_vampiro").length; const lidas = () => { const k = z.p.enviados("ler_vampiro").length - n; n += k; return k; };
  mudarFicha(B, z.x.f, (f) => { f.nome = "Aurora"; }); await z.passa(3); const nome = lidas(); await novaFicha(C, z.x, "Bruno"); await z.passa(3); const alheia = lidas(); await novaFicha(B, z.x, "Dora"); await z.passa(3); t.igual("X · vampiro, jogador: uma leitura da crônica só quando muda quais fichas são dele", [nome, alheia, lidas()], [0, 0, 1]);
});
await caso("fic-outras", async () => {
  /* As mesmas regras nas outras mesas: quem recebe não muda sozinho. */
  const troca = async (sis, rotulo, clique) => {
    const x = await mesaComFicha(sis); await novaFicha(C, x, "Bruno"); G.marcarMesa(x.mm); const p = await abrirMesa(x, A, { segue: true }); if (clique) await clique(p, x);
    if (!p.campo(rotulo)) throw new Error("sem o campo " + rotulo); bom(B({ acao: "vincular_personagem", personagemId: x.f, campanhaId: x.mm, vincular: false })); await p.vezes(1); await respira(20); const c = p.campo(rotulo);
    t.igual("U · " + sis + ", " + rotulo + ": quem estava saiu, e ninguém entra no lugar", [c.value, c.querySelectorAll("option").map((o) => /Bruno/.test(o.textContent)).filter(Boolean).length, /Escolha \(Alice.* saiu\)/.test(c.textContent)], ["", 1, true]); return p;
  };
  const p = await troca("goblins", "Negociador"), n = p.rede.corpos.length; await p.clicar(/^Negociar$/); await respira(20); t.igual("  e negociar assim não grava nada", p.rede.corpos.slice(n).filter((c) => /salvar|operar/.test(c.acao)).length, 0);
  await troca("ordem2", "Para quem", async (q) => { await q.clicar(q.casca.querySelectorAll(".r-aba").find((b) => b.dataset.mesaAba === "investigacao")); });
  for (const sis of ["brutal", "ordem2"]) {
    const x = await mesaComFicha(sis); await novaFicha(C, x, "Bruno"); G.marcarMesa(x.mm); const q = await abrirMesa(x, A, { segue: true }), form = sis === "brutal" ? "pedir-teste" : "iniciar-combate"; if (sis === "ordem2") await q.clicar(q.casca.querySelectorAll(".r-aba").find((b) => b.dataset.mesaAba === "combate"));
    const caixas = () => q.casca.querySelector('[data-formulario="' + form + '"]').querySelectorAll("label").filter((l) => /^(Alice|Bruno|Cora|Dora|Aurora)$/.test(l.textContent.trim())).map((l) => l.textContent + (l.querySelector("input").checked ? " sim" : " não"));
    await novaFicha(C, x, "Cora"); await q.vezes(1); await respira(20); const um = caixas();
    const b = q.casca.querySelector('[data-formulario="' + form + '"]').querySelectorAll("label").find((z) => z.textContent.trim() === "Bruno").querySelector("input"); b.checked = false; ["input", "change"].forEach((e) => b.dispatchEvent(new q.G.Event(e, { bubbles: true }))); mudarFicha(B, x.f, (f) => { f.nome = "Aurora"; }); await novaFicha(C, x, "Dora"); await q.vezes(1); await respira(20);
    t.igual("T · " + sis + ", " + form + ": sem escolha feita, todos; com a escolha feita, quem chega entra desmarcado", [um, caixas()], [["Alice sim", "Bruno sim", "Cora sim"], ["Aurora sim", "Bruno não", "Cora sim", "Dora não"]]);
  }
});

t.grupo("Quem pode ver o quê");
await caso("I", async () => {
  let p = await abrir(B, "Combate"); bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { visibilidade: "privado" } })); await p.sincronizar(); p.saiu(); pv(cora, 5);
  p.rede.antes.lote = () => { bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(C)] })); }; await p.sincronizar(); await respira(30);
  t.ok("I · tirado da mesa entre a pergunta e o lote: nada chega, e a página fecha", /Sem acesso/.test(p.texto()) && !/Bento|Cora/.test(p.texto()), p.texto().slice(0, 80));
  restaurar(PRONTA); semExecucao(); const membro = () => bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(C)] }));
  bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { visibilidade: "privado" } })); membro(); const r = B({ acao: "lote", pedidos: [MESA, COMBATES, DOCS, ROLAGENS] });
  t.igual("  o lote de quem saiu: cada parte recusa por si", r.dados.respostas.map((x) => [x.erro, x.dados]), Array(4).fill(["nao_encontrado", null]).map((x) => [x[0], undefined]));
  restaurar(PRONTA); semExecucao(); p = await abrir(C, "Combate"); pv(bento, 3); p.rede.antes.lote = () => { bom(A({ acao: "excluir_campanha", campanhaId: m, confirmacao: "Farol", operacaoId: oid() })); }; await p.sincronizar(); await respira(30);
  t.ok("  a campanha excluída entre a pergunta e o lote: a página diz", /Sem acesso|sendo excluída/.test(p.texto()), p.texto().slice(0, 80));
  restaurar(PRONTA); semExecucao(); p = await abrir(B, "Combate"); t.ok("  (o combate está à vista)", /Ponte/.test(p.texto()));
  const c = bom(A(COMBATES)).dados.find((x) => x.id === luta); bom(A({ acao: "atualizar_combate", campanhaId: m, combateId: luta, rev: c.rev, opId: oid("lote"), ops: [{ tipo: "visiveis", lista: [C.id] }] })); pv(cora, 6); await p.sincronizar(); await respira(20);
  t.ok("  tirado só do combate: ele some, e a mesa continua", !/Ponte/.test(p.texto()) && p.saiu().includes(AS_DUAS), p.texto().slice(0, 200));
});
await caso("J", async () => {
  for (const ocultar of [false, true]) {
    restaurar(PRONTA); semExecucao(); if (ocultar) bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { ocultarStatusJogadores: true } }));
    for (const [quem, F] of [["mestre", A], ["jogador", B], ["espectador", D]]) {
      const pedidos = [MESA, COMBATES, DOCS, ROLAGENS], so = pedidos.map((x) => F(x)), junto = F({ acao: "lote", pedidos }).dados.respostas.map(({ acao: _a, ...r }) => r);
      t.igual("J · " + quem + (ocultar ? ", com o status escondido" : "") + ": no lote, exatamente o que recebe em separado", junto, so);
      const cru = JSON.stringify(junto);
      if (quem === "jogador") t.ok("  sem o que é do mestre nem de outra ficha", !/SEGREDO-DO-VULTO|SEGREDO-Cora|Emboscada secreta/.test(cru) && /"Cora"/.test(cru) && /"atual":52/.test(cru) === !ocultar);
      if (quem === "espectador") t.ok("  nem fichas, nem combates", !/Bento|Cora|Vulto|Ponte/.test(cru));
    }
  }
});
await caso("K", async () => {
  /* Duas abas da mesma conta, com a coordenação de verdade. */
  const Canal = canalDeMentira();
  G.marcarMesa(m); const um = await abrirCampanha(A, m, { aba: "Combate", canal: Canal }), dois = await abrirCampanha(A, m, { aba: "Personagens", canal: Canal }); const desde = [um, dois].map((p) => p.rede.corpos.length);
  pv(bento, 17); andar(8000); await um.sincronizar(); await respira(60); const saiu = [um, dois].map((p, i) => p.rede.corpos.slice(desde[i]).map((c) => c.acao));
  t.igual("K · duas abas: uma pergunta só, e cada uma busca o que mostra", saiu, [[PERGUNTA, "lote"], ["listar_personagens_campanha"]]); t.ok("  as duas mostram o número novo", [um, dois].every((p) => /17/.test(p.texto())));
});

t.grupo("Cache e servidor antigo");
await caso("L", async () => {
  let p = await abrir(A, "Combate"); ambiente.cache.delete(G.chaveDaMarca(m, "documentos")); await p.sincronizar(); t.igual("L · uma marca descartada, de parte que a aba não mostra: nada a buscar", p.saiu(), [PERGUNTA]);
  ambiente.cache.delete(G.chaveDaMarca(m, "combates")); await p.sincronizar(); await p.vezes(3); t.igual("  a dos combates: eles, uma vez", p.saiu(), [PERGUNTA, "listar_combates"].concat(Array(3).fill(PERGUNTA)));
  const servico = G.CacheService; G.CacheService = { getScriptCache: () => ({ get: () => null, getAll: () => ({}), put() {}, putAll() {}, remove() {}, removeAll() {} }) };
  try { await p.sincronizar(); pv(bento, 14); await p.vezes(1, 61000); t.igual("  com o cache fora do ar: o número chega na virada do minuto", p.vida("Bento"), "14"); const x = p.saiu(); t.ok("  numa requisição por vez", x.filter((y) => /personagens/.test(y)).every((y) => /^\[/.test(y)), x.join(" ")); } finally { G.CacheService = servico; }
});
await caso("antigo", async () => {
  const velho = comResposta(A, (c) => c.acao === "lote" ? { ok: false, erro: "acao_desconhecida" } : null), p = await abrir(velho, "Combate"); p.saiu(); pv(bento, 30); await p.sincronizar(); pv(bento, 29); await p.sincronizar(); const x = p.saiu();
  t.igual("um servidor sem o lote: as buscas vão separadas, e o lote não é tentado de novo", [p.vida("Bento"), x.filter((y) => y === "listar_combates").length, x.filter((y) => /^\[/.test(y)).length <= 1], ["29", 2, true]);
});
await caso("só leitura", async () => {
  const p = await abrir(A, "Combate"), API = p.G.RAMAApi, n = p.rede.corpos.length; let s; API.juntas(() => { s = Promise.all([API.listarCombates(m), API.salvarDocumento(m, { nome: "Fora", texto: "", visiveis: [] }), API.listarPersonagensCampanha(m), API.lerBrutal ? API.lerBrutal(m) : null, API.listarCombates(m)]); }); const r = await s;
  const c = p.rede.corpos.slice(n); t.igual("gravação e leitura de mesa de sistema nunca vão no lote; a repetida vai uma vez", c.filter((x) => x.acao === "lote").map((x) => x.pedidos.map((y) => y.acao)), [["listar_combates", "listar_personagens_campanha"]]);
  t.ok("  e a senha da sessão vai uma vez, fora dos pedidos", c.every((x) => !(x.pedidos || []).some((y) => "token" in y))); t.igual("  cada uma com a sua resposta", [r[0].ok, r[2].ok, JSON.stringify(r[4]) === JSON.stringify(r[0])], [true, true, true]);
});
await caso("projeção", async () => {
  /* A segunda ação do lote usa o que a primeira leu, e não pode herdar mexida. */
  const l = linhasDe("PERSONAGENS").find((x) => x.id === bento), f = ambiente.planilha.getSheetByName("PERSONAGENS"), col = f.linhas[0].indexOf("resumo"); f.linhas.forEach((x) => { if (x[0] === l.id || x.includes(l.id)) x[col] = ""; }); semExecucao();
  const so = [A(MESA), A(COMBATES)].map((r) => r.dados), junto = A({ acao: "lote", pedidos: [MESA, COMBATES] }).dados.respostas.map((r) => r.dados), trocado = A({ acao: "lote", pedidos: [COMBATES, MESA] }).dados.respostas.map((r) => r.dados);
  t.igual("ficha sem o resumo guardado (remontada): o mesmo resultado, nas duas ordens", [junto, trocado], [so, so.slice().reverse()]);
});

/* ---------- as rolagens: o histórico e o aviso, com uma busca só ---------- */

t.grupo("Rolagens: o histórico e o aviso no canto");
const LISTAR = "listar_rolagens", TELAS_ROL = ["aparencia-rolagem", "paginas/ficha-rolagens"];
let nR = 0; const joga = (F, nome, onde) => { andar(5); nR++; return bom(rolar(F, onde || m, { nome, dados: { total: 7 } }), "rolar"); };
const muitas = (n) => { for (let i = 1; i <= n; i++) joga(i % 2 ? B : C, "Velha " + i); };
async function abrirRol(F, aba, opcoes) {
  const o = opcoes || {}, p = await abrir(F, aba, Object.assign({ modulos: TELAS_ROL }, o)), R = p.G.RAMARolagens, exibir = R.exibir; let k = p.rede.corpos.length;
  p.cartoes = []; R.exibir = (r, q, a) => { p.cartoes.push(q.nome); if (o.quebraAviso) throw new Error("sintético"); return exibir(r, q, a); };
  p.linhas = () => p.casca.querySelectorAll(".rolagem-linha").map((l) => l.querySelector(".t-forte").textContent);
  /* As buscas de rolagens desde a última vez: o limite, com "c" se por cursor. */
  p.buscou = () => { const l = p.rede.corpos.slice(k).flatMap((c) => c.acao === "lote" ? c.pedidos : c).filter((c) => c.acao === LISTAR).map((c) => c.limite + (c.cursor ? "c" : "")); k = p.rede.corpos.length; return l; };
  p.mais = async (n) => { for (let i = 0; i < n; i++) { await p.clicar(/Carregar mais/); await respira(20); } };
  p.prende = () => { let solta; p.rede.depois[LISTAR] = () => new Promise((r) => { solta = r; }); return async () => { solta(); await respira(40); }; };
  p.gira = async (n, ms) => { for (let i = 0; i < (n || 1); i++) { andar(ms || 20000); await p.sincronizar(); await respira(10); } };
  p.pergunta = async () => { andar(20000); const ida = p.sinc.perguntar(); await respira(30); return ida; };
  andar(1000); return p;
}
const semRepetir = (l) => new Set(l).size === l.length;
/* As respostas de listar_rolagens que falham enquanto `quando(pedido)` disser. */
/* A limpeza que o servidor recusa: nada é apagado. */
const semLimpar = (F, erro) => { const f = (c) => c.acao === "limpar_rolagens" ? { ok: false, erro } : F(c); f.id = F.id; return f; };
const comFalha = (F, quando) => { const cai = (c, r) => c.acao === LISTAR && quando(c) ? { ok: false, erro: "servidor_falhou" } : r; return comResposta(F, (c, r) => c.acao === "lote" ? { ...r, dados: { respostas: c.pedidos.map((x, i) => cai(x, r.dados.respostas[i])) } } : cai(c, r)); };

await caso("rol-A", async () => {
  muitas(30); const p = await abrirRol(A, "Rolagens"); t.igual("E · abrir a aba com rolagens de antes: aparecem, sem aviso", [p.linhas().length, p.linhas()[0], p.cartoes], [25, "Velha 30", []]);
  p.saiu(); joga(B, "Nova"); await p.gira(); t.igual("A · uma rolagem nova: uma operação, das 25", [p.saiu(), p.buscou()], [[PERGUNTA, LISTAR], ["25"]]);
  t.igual("I · no histórico, no lugar dela, e um aviso só", [p.linhas()[0], p.linhas().length, p.cartoes], ["Nova", 25, ["Nova"]]);
  joga(C, "Outra"); await p.gira(); await p.gira(3); t.igual("L · a mesma resposta traz a anterior de novo: ela não é avisada outra vez", [p.cartoes, p.buscou()], [["Nova", "Outra"], ["25"]]);
});
await caso("rol-B", async () => {
  muitas(260); for (const [vezes, tem, pede] of [[1, 50, "50"], [3, 100, "100"], [7, 200, "200"], [8, 225, "200"]]) {
    const p = await abrirRol(A, "Rolagens"); await p.mais(vezes); const antes = p.linhas().length; p.buscou(); joga(B, "Nova " + vezes); await p.gira(); const l = p.linhas(), pediu = p.buscou();
    t.igual((tem > 200 ? "C" : "B") + " · histórico com " + tem + ": uma busca, do tamanho de sempre", [antes, l.length, l[0], pediu, p.cartoes], [tem, Math.min(200, tem), "Nova " + vezes, [pede], ["Nova " + vezes]]);
    if (tem > 200) { await p.mais(1); const d = p.linhas(); t.ok("  e “Carregar mais” continua daí, sem repetir nem pular", d.length === 225 && semRepetir(d) && d[1] === "Nova 7" && p.buscou().join() === "25c", d.length); }
  }
});
await caso("rol-D", async () => {
  muitas(30); for (const aba of ["Personagens", "Combate", "Documentos", "Visão geral"]) { const p = await abrirRol(A, aba); p.buscou(); joga(B, "Nova"); await p.gira(); t.igual("D · com " + aba + " aberta: só a consulta curta", [p.buscou(), p.cartoes], [["10"], ["Nova"]]); }
});
await caso("rol-G", async () => {
  muitas(80); const p = await abrirRol(A, "Rolagens"); await p.mais(1); t.ok("F · a página seguinte: 50, na ordem, sem repetir", p.linhas().length === 50 && semRepetir(p.linhas()) && p.linhas()[49] === "Velha 31", p.linhas()[49]);
  p.buscou(); const solta = p.prende(); await p.clicar(/Carregar mais/); joga(B, "Nova"); await p.pergunta(); const durante = [p.cartoes.slice(), p.linhas().length]; await solta(); await respira(60); const l = p.linhas();
  t.igual("G · uma rolagem chega durante a paginação: o aviso não espera por ela", durante, [["Nova"], 50]);
  t.igual("  e o histórico fica com as duas coisas", [l.length, l[0], l[74], semRepetir(l), p.buscou()], [75, "Nova", "Velha 7", true, ["25c", "10", "75"]]);
});
await caso("rol-H", async () => {
  muitas(30); const p = await abrirRol(A, "Rolagens"); p.buscou(); const solta = p.prende(); joga(B, "Nova"); await p.pergunta(); await p.aba("Personagens"); await solta();
  t.igual("H · troca de aba com a busca no ar: o aviso sai, a aba de antes não volta, e nada é pedido de novo", [p.cartoes, p.linhas().length, p.buscou()], [["Nova"], 0, ["25"]]);
  const q = await abrirRol(A, "Rolagens"), s = q.prende(); joga(B, "Outra"); await q.pergunta(); await q.aba("Combate"); await q.aba("Rolagens"); await s(); await respira(40); t.igual("  e quem volta à aba tem o histórico em dia, com um aviso", [q.linhas()[0], q.linhas().length, q.cartoes], ["Outra", 25, ["Outra"]]);
});
await caso("rol-J", async () => {
  muitas(3); let p = await abrirRol(A, "Rolagens"); p.G.RAMAHistorico.configurar({ campanhaId: m }); p.G.RAMAHistorico.registrar({ total: 19, rolagens: [12], expressao: "1d20+7" }, { nome: "Minha", tipo: "pericia" }); await respira(40); p.buscou(); await p.gira();
  t.igual("J · a própria rolagem: no histórico, sem aviso, com uma busca", [p.linhas()[0], p.cartoes, p.buscou()], ["Minha", [], ["25"]]);
  joga(A, "Minha, de outro aparelho"); await p.gira(); t.igual("  a feita noutro aparelho da mesma conta também", [p.linhas()[0], p.cartoes], ["Minha, de outro aparelho", []]);
});
await caso("rol-K", async () => {
  muitas(120); const p = await abrirRol(A, "Rolagens"); await p.mais(3); for (let i = 1; i <= 6; i++) joga(i % 2 ? B : C, "N" + i); await p.gira(); t.igual("K · seis de uma vez: as quatro mais novas, da mais velha para a mais nova", p.cartoes, ["N3", "N4", "N5", "N6"]);
  p.cartoes.length = 0; for (let i = 1; i <= 15; i++) joga(B, "M" + i); await p.gira(); joga(C, "Fim"); await p.gira(); t.igual("M · quinze de uma vez, com 100 no histórico: as que passaram das 10 mais novas não viram aviso atrasado", [p.cartoes, p.linhas().length], [["M12", "M13", "M14", "M15", "Fim"], 100]);
});
await caso("rol-N", async () => {
  muitas(30); let n = 0; const p = await abrirRol(comFalha(A, () => n > 0 && n--), "Rolagens"); p.buscou(); n = 1; joga(B, "Nova"); await p.gira(); const caiu = [p.linhas()[0], p.cartoes.slice()]; await p.gira(4);
  t.igual("N · a busca dos dois falha uma vez: os dois voltam, com uma só", [caiu, p.linhas()[0], p.cartoes, p.buscou()], [["Velha 30", []], "Nova", ["Nova"], ["25", "25"]]);
});
await caso("rol-O", async () => {
  muitas(30); let falha = false; const p = await abrirRol(comFalha(A, () => falha), "Rolagens"); p.buscou(); falha = true; joga(B, "Nova"); const vezes = []; let demais = 0; for (let i = 1; i <= 30; i++) { await p.gira(1, 8000); const b = p.buscou(); if (b.length) vezes.push(i * 8); if (b.length > 1) demais++; }
  const passos = vezes.map((x, i) => x - (vezes[i - 1] || 0)); t.ok("O · quatro minutos de falha: uma busca por tentativa, cada vez mais espaçadas", demais === 0 && vezes.length <= 7 && passos.every((x, i) => !i || x >= passos[i - 1] - 8) && passos.at(-1) >= 56, vezes.join() + " / " + demais);
  falha = false; await p.gira(9, 8000); t.igual("  e uma só na volta", [p.linhas()[0], p.cartoes, p.buscou()], ["Nova", ["Nova"], ["25"]]);
});
await caso("rol-R", async () => {
  muitas(30); let falha = false; const F = comFalha(A, () => falha); let p = await abrirRol(F, "Rolagens"); p.buscou(); falha = true; joga(B, "Nova"); await p.gira(); await p.aba("Personagens"); falha = false; await p.gira(4);
  t.igual("a busca dos dois falha e a pessoa sai da aba: volta só a curta, para o aviso", [p.cartoes, p.buscou()], [["Nova"], ["25", "10"]]);
  p = await abrirRol(F, "Personagens"); p.buscou(); falha = true; joga(B, "Outra"); await p.gira(); falha = false; await p.aba("Rolagens"); await respira(30); const tela = p.linhas()[0]; await p.gira(4);
  t.igual("R · só o aviso tinha falhado: o histórico, que abriu em dia, não busca de novo", [tela, p.cartoes, p.buscou()], ["Outra", ["Outra"], ["10", "25", "10"]]);
});
await caso("rol-P", async () => {
  muitas(30); const p = await abrirRol(A, "Rolagens"); p.buscou(); const solta = p.prende(); joga(B, "Uma"); await p.pergunta(); joga(C, "Duas"); await p.pergunta(); joga(B, "Três"); await p.pergunta(); await solta(); await respira(60);
  t.igual("P · mais duas durante a busca: outra depois dela, uma só, e nada se perde", [p.linhas().slice(0, 3), p.cartoes, p.buscou().slice(0, 2)], [["Três", "Duas", "Uma"], ["Uma", "Duas", "Três"], ["25", "25"]]); await p.gira(3); t.igual("  sem busca sobrando", [p.buscou(), p.cartoes.length], [[], 3]);
});
await caso("rol-S", async () => {
  const limpar = async (p) => { await p.clicar(/^Limpar$/); await p.naJanela(/Limpar/); await respira(40); };
  muitas(80); let p = await abrirRol(A, "Rolagens"); let solta = p.prende(); joga(B, "Nova"); await p.pergunta(); await limpar(p); await solta(); await respira(60); const logo = p.linhas().length; await p.gira(4);
  t.igual("S · limpar com a busca no ar: o que foi apagado não volta", [logo, p.linhas().length, linhasDe("CAMPANHA_ROLAGENS").filter((l) => l.campanhaId === m).length], [0, 0, 0]);
  restaurar(PRONTA); semExecucao(); muitas(80); p = await abrirRol(A, "Rolagens"); solta = p.prende(); await p.clicar(/Carregar mais/); joga(B, "Nova"); await p.pergunta(); await limpar(p); p.buscou(); let voltou = false; const R = p.G.RAMARolagens, linha = R.linha; await solta(); await respira(10); R.linha = (x) => { voltou = true; return linha(x); }; await respira(60); await p.gira(3);
  t.igual("  e com uma página presa na frente: a resposta de antes da limpeza não é usada", [p.linhas().length, voltou], [0, false]);
  joga(C, "Depois"); await p.gira(); t.igual("  a seguinte aparece", [p.linhas(), p.cartoes.at(-1)], [["Depois"], "Depois"]);
});
await caso("rol-Q", async () => {
  /* O histórico recomeça enquanto a resposta da mudança espera a vez dela. */
  muitas(60); const p = await abrirRol(A, "Personagens"); const solta = p.prende(); await p.aba("Rolagens"); joga(B, "Uma"); await p.pergunta(); joga(C, "Duas"); await solta(); await respira(60); await p.gira(2);
  t.igual("Q · a mudança chega com a primeira carga no ar: no fim, tudo em dia e cada aviso uma vez", [p.linhas().slice(0, 3), p.linhas().length, p.cartoes], [["Duas", "Uma", "Velha 60"], 25, ["Uma", "Duas"]]);
});
await caso("rol-falha", async () => {
  muitas(30); let p = await abrirRol(A, "Rolagens", { quebraAviso: true }); joga(B, "Nova"); await p.gira(); t.igual("o aviso quebra ao mostrar: o histórico não sente", p.linhas()[0], "Nova");
  p = await abrirRol(A, "Rolagens"); const R = p.G.RAMARolagens, linha = R.linha; R.linha = () => { throw new Error("sintético"); }; joga(B, "Outra"); await p.gira(); R.linha = linha; t.igual("  o histórico quebra ao desenhar: o aviso sai", p.cartoes, ["Outra"]); joga(C, "Mais uma"); await p.gira(); t.igual("  e os dois seguem na próxima", [p.linhas()[0], p.cartoes], ["Mais uma", ["Outra", "Mais uma"]]);
});
await caso("rol-U", async () => {
  muitas(30); bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { rolagensMestreOcultas: true } })); const veio = []; const p = await abrirRol(comResposta(B, (c, r) => { veio.push(JSON.stringify(r)); }), "Rolagens"), mestre = await abrirRol(A, "Rolagens");
  bom(rolar(A, m, { oculta: true, nome: "SEGREDO", dados: { total: 1 } })); joga(C, "Vista"); await p.gira(); await mestre.gira();
  t.igual("U · a oculta do mestre: está no histórico dele, e não chega ao navegador do jogador", [mestre.linhas().includes("SEGREDO"), p.linhas()[0], p.cartoes, p.linhas().length, veio.some((x) => x.includes("SEGREDO"))], [true, "Vista", ["Vista"], 25, false]);
  t.igual("V · quem assiste e quem está de fora: como antes", [D(pedido(LISTAR)).dados.rolagens.length, D(pedido("ler_campanha")).papel || D(pedido("ler_campanha")).dados.papel], [0, "espectador"]); const q = await abrirCampanha(D, m, { modulos: TELAS_ROL }); t.igual("  e a página de quem assiste não pede rolagens", [q.enviados(LISTAR).length, q.casca.querySelectorAll(".r-aba").some((x) => x.textContent === "Rolagens")], [0, false]);
});
await caso("rol-W", async () => {
  for (const publica of [true, false]) {
    restaurar(PRONTA); semExecucao(); muitas(30); if (!publica) bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { visibilidade: "privado" } })); const p = await abrirRol(B, "Rolagens"), solta = p.prende(); joga(C, "Nova"); await p.pergunta();
    bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(C)] })); await p.pergunta(); await respira(40); const antes = p.linhas().length; await solta(); await respira(40); await p.gira(2);
    t.igual("W · perde o acesso (" + (publica ? "a campanha é pública: passa a assistir" : "campanha privada") + ") com a busca no ar: nem histórico, nem aviso", [antes, p.linhas().length, p.cartoes], [0, 0, []]);
  }
});
await caso("rol-X", async () => {
  const dois = novaMesa(A, "Outra"); bom(A({ acao: "salvar_participantes", campanhaId: dois, membros: [conta(B)] })); muitas(3); const p = await abrirRol(A, "Rolagens"), q = await abrirCampanha(A, dois, { aba: "Rolagens", modulos: TELAS_ROL }); await q.sincronizar(); andar(1000); joga(B, "Só da outra", dois); await p.gira(); await q.sincronizar(); await respira(20);
  t.igual("X · duas campanhas: cada página com as suas", [p.texto().includes("Só da outra"), p.cartoes, q.texto().includes("Só da outra"), q.texto().includes("Velha")], [false, [], true, false]);
});
await caso("rol-Z", async () => {
  muitas(30); const p = await abrirRol(A, "Personagens"); await p.aba("Rolagens"); p.saiu(); p.buscou(); pv(bento, 12); joga(B, "Nova"); await p.gira(); t.igual("Z · com as fichas mudando junto: a mesma requisição, sem repetir as rolagens", [p.saiu(), p.linhas()[0], p.cartoes], [[PERGUNTA, "[" + LISTA + "+" + LISTAR + "]"], "Nova", ["Nova"]]);
});

/* ---------- limpar o histórico com respostas de antes ainda a caminho ----------
   Cada resposta de rolagens fica retida e é solta na ordem que o caso pedir. O
   que se olha é o meio do caminho: tudo o que chegou a ser desenhado (`pintou`)
   e todo aviso pedido (`cartoes`), mesmo o que já saiu da tela. */

t.grupo("Rolagens: limpar com respostas antigas a caminho");
const naPlanilha = (onde) => linhasDe("CAMPANHA_ROLAGENS").filter((l) => l.campanhaId === (onde || m)).map((l) => l.nome);
const limparDeFora = () => bom(A({ acao: "limpar_rolagens", campanhaId: m }), "limpar");
async function abrirLim(F, aba, opcoes) {
  const p = await abrirRol(F, aba, opcoes), R = p.G.RAMARolagens, linha = R.linha; let desenhadas = 0; R.linha = (x) => { desenhadas++; return linha(x); };
  p.presas = []; let segura = false;
  const arma = () => { p.rede.depois[LISTAR] = () => { if (segura) arma(); if (!segura) return null; return new Promise((r) => p.presas.push(r)); }; };
  p.segura = () => { segura = true; arma(); }; p.livre = () => { segura = false; delete p.rede.depois[LISTAR]; };
  /* Solta a retida de número `i`, na ordem em que saíram. */
  p.solta = async (i) => { const s = p.presas[i]; p.presas[i] = null; if (s) s(); await respira(40); };
  p.soltaTudo = async () => { p.livre(); for (let i = 0; i < p.presas.length; i++) await p.solta(i); await respira(40); };
  p.pintou = () => { const n = desenhadas; desenhadas = 0; return n; };
  p.limpa = async () => { await p.clicar(/^Limpar$/); await p.naJanela(/Limpar/); await respira(40); };
  return p;
}
const NADA = [[], 0, []];
const olha = (p) => [p.linhas(), p.pintou(), p.cartoes.slice()];

await caso("lim-A", async () => {
  muitas(30); let p = await abrirLim(A, "Rolagens"); p.segura(); joga(B, "Apagada"); await p.pergunta(); p.pintou(); await p.limpa();
  t.igual("C · limpeza confirmada, com a antiga e a nova retidas: o apagado já saiu da tela", [naPlanilha(), p.linhas()], [[], []]);
  await p.solta(0); t.igual("A, B · chega a antiga: nada é desenhado, nem de passagem, e nenhum aviso", olha(p), NADA);
  await p.soltaTudo(); await p.gira(3); t.igual("  chega a nova, e a sincronização segue: vazio", olha(p), NADA); t.ok("  e a aba diz que não há rolagens", p.texto().includes("Nenhuma rolagem ainda"));
  joga(B, "Depois"); await p.gira(); t.igual("  a rolagem seguinte aparece, com um aviso", [p.linhas(), p.cartoes], [["Depois"], ["Depois"]]);
});
await caso("lim-D", async () => {
  muitas(30); let falha = false; const p = await abrirLim(comFalha(A, () => falha), "Rolagens"); p.segura(); joga(B, "Apagada"); await p.pergunta(); p.pintou(); falha = true; await p.limpa(); await p.soltaTudo();
  t.igual("D · a consulta de depois falha: o antigo continua fora", olha(p), NADA); await p.gira(2); t.igual("  falhando ainda: também", olha(p), NADA);
  falha = false; joga(C, "Depois"); await p.gira(6); t.igual("  e a página se recupera sozinha", [p.linhas(), p.cartoes], [["Depois"], ["Depois"]]);
});
await caso("lim-D2", async () => {
  /* A mudança da limpeza já foi vista, e a consulta dela é a que falha: nenhuma outra marca vai chamar de novo. */
  muitas(30); let falha = false; const p = await abrirLim(comFalha(A, () => falha), "Rolagens"); falha = true; await p.limpa(); await p.gira(); falha = false; p.buscou(); await p.gira(6);
  t.igual("  sem nenhuma rolagem nova: o vazio de verdade volta, com uma busca", [p.linhas(), p.texto().includes("Nenhuma rolagem ainda"), p.buscou().length], [[], true, 1]);
});
await caso("lim-E", async () => {
  muitas(80); const p = await abrirLim(A, "Rolagens"); await p.mais(1); p.segura(); await p.clicar(/Carregar mais/); await respira(20); p.pintou(); await p.limpa(); await p.solta(0);
  t.igual("E · a página seguinte estava a caminho: não acrescenta linhas, nem o botão dela", [olha(p), !!p.botao(/Carregar mais/)], [NADA, false]); await p.soltaTudo();
  for (let i = 1; i <= 30; i++) joga(B, "Nova " + i); await p.gira(); await p.mais(1); const l = p.linhas(); t.ok("  e a paginação recomeça certa", l.length === 30 && semRepetir(l) && l[0] === "Nova 30" && l[29] === "Nova 1", l.join());
});
await caso("lim-F", async () => {
  muitas(30); const p = await abrirLim(A, "Rolagens"); p.segura(); joga(B, "Apagada"); await p.pergunta(); joga(C, "Também"); await p.pergunta(); p.pintou(); await p.limpa(); p.buscou();
  for (let i = 0; i < 4; i++) { await p.solta(i); t.igual("F · com outra atualização na fila, solta a " + (i + 1) + "ª: nada antigo", olha(p), NADA); }
  await p.soltaTudo(); await p.gira(3); t.igual("  no fim, vazio", olha(p), NADA);
});
await caso("lim-G", async () => {
  muitas(30); const p = await abrirLim(A, "Rolagens"); p.segura(); joga(B, "Apagada"); await p.pergunta(); await p.limpa(); joga(C, "Legítima"); await p.pergunta(); p.livre(); await p.solta(0); const cedo = p.linhas().filter((x) => x !== "Legítima").length; await p.soltaTudo(); await p.gira(4);
  t.igual("G · rolagem feita depois da limpeza, antes da resposta antiga: uma vez no histórico, um aviso", [cedo, p.linhas(), p.cartoes], [0, ["Legítima"], ["Legítima"]]);
});
await caso("lim-G2", async () => {
  /* A rolagem nova chega à página numa busca que saiu antes de a limpeza ser confirmada aqui. */
  muitas(5); const p = await abrirLim(A, "Rolagens"); let solta; p.rede.depois.limpar_rolagens = () => new Promise((r) => { solta = r; }); await p.clicar(/^Limpar$/); await p.naJanela(/Limpar/); await respira(30); joga(C, "Legítima"); p.segura(); await p.pergunta(); solta(); await respira(40); await p.soltaTudo(); await p.gira(4);
  t.igual("  e a que veio numa busca de antes da confirmação também não se perde", [p.linhas(), p.cartoes], [["Legítima"], ["Legítima"]]);
});
await caso("lim-H", async () => {
  muitas(30); const p = await abrirLim(A, "Rolagens"); p.segura(); joga(B, "Apagada 1"); await p.pergunta(); await p.limpa(); joga(C, "Apagada 2"); await p.pergunta(); await p.limpa(); joga(B, "Fica"); p.pintou(); const n = p.presas.length, visto = [];
  for (let i = n - 1; i >= 0; i--) { await p.solta(i); visto.push(...p.linhas()); } t.ok("H · duas limpezas, respostas na ordem contrária: nada das duas aparece", n >= 2 && visto.every((x) => x === "Fica") && p.cartoes.every((x) => x === "Fica"), n + " / " + visto.join() + " / " + p.cartoes.join());
  await p.soltaTudo(); await p.gira(4); t.igual("  e fica o que veio depois da última", [p.linhas(), p.cartoes], [["Fica"], ["Fica"]]);
});
await caso("lim-I", async () => {
  muitas(30); const p = await abrirLim(semLimpar(A, "sem_permissao"), "Rolagens");
  p.segura(); joga(B, "Vale"); await p.pergunta(); await p.clicar(/^Limpar$/); await p.naJanela(/Cancelar/); await respira(30); await p.soltaTudo(); t.igual("I · limpeza cancelada com a busca a caminho: ela vale", [p.linhas()[0], p.linhas().length, p.cartoes], ["Vale", 25, ["Vale"]]);
  p.presas.length = 0; p.segura(); joga(C, "Também vale"); await p.pergunta(); await p.limpa(); const durante = p.linhas().length; await p.soltaTudo(); t.igual("  recusada: também, sem a lista piscar", [durante, p.linhas()[0], p.linhas().length, p.cartoes], [25, "Também vale", 25, ["Vale", "Também vale"]]);
});
for (const aba of ["Rolagens", "Personagens", "Combate"]) await caso("lim-J-" + aba, async () => {
  muitas(30); const p = await abrirLim(B, aba); p.segura(); joga(C, "Apagada"); await p.pergunta(); limparDeFora(); await p.pergunta(); p.pintou(); await p.solta(0);
  t.igual("J · limpo em outra tela, com " + aba + " aberta: a resposta antiga não desenha o que foi apagado, nem avisa", [p.linhas().includes("Apagada"), p.pintou(), p.cartoes], [false, 0, []]);
  await p.soltaTudo(); await p.gira(3); joga(C, "Depois"); await p.gira(); t.igual("  e a seguinte chega", [aba === "Rolagens" ? p.linhas() : ["Depois"], p.cartoes], [["Depois"], ["Depois"]]);
});
await caso("lim-J2", async () => {
  muitas(80); let p = await abrirLim(B, "Rolagens"); p.segura(); await p.clicar(/Carregar mais/); await respira(20); limparDeFora(); await p.pergunta(); p.pintou(); await p.solta(0); t.igual("  com “Carregar mais” a caminho: não acrescenta o que foi apagado", [p.linhas().length <= 25, p.pintou()], [true, 0]); await p.soltaTudo(); await p.gira(); t.igual("  e no fim fica vazio", olha(p), NADA);
  restaurar(PRONTA); semExecucao(); muitas(30); p = await abrirLim(B, "Personagens"); p.segura(); await p.aba("Rolagens"); joga(C, "Apagada"); await p.pergunta(); limparDeFora(); await p.pergunta(); p.pintou(); const n = p.presas.length; for (let i = 0; i < n; i++) { await p.solta(i); } t.igual("  com a primeira carga da aba a caminho: nada antigo, nem reaproveitando a busca que já estava no ar", olha(p), NADA);
  await p.soltaTudo(); await p.gira(3); t.igual("  e no fim, vazio", olha(p), NADA);
});
await caso("lim-aba", async () => {
  muitas(30); const p = await abrirLim(A, "Rolagens"); let solta; p.rede.depois.limpar_rolagens = () => new Promise((r) => { solta = r; }); p.rede.antes.limpar_rolagens = () => new Promise((r) => setTimeout(r, 60)); await p.clicar(/^Limpar$/); await p.naJanela(/Limpar/); await p.aba("Personagens"); p.segura(); await p.aba("Rolagens"); await respira(80); p.pintou(); solta(); await respira(40); await p.solta(0);
  t.igual("a pessoa sai da aba e volta antes da confirmação: vale para a aba de agora", olha(p), NADA); await p.soltaTudo(); await p.gira(2); t.igual("  e no fim, vazio", olha(p), NADA);
});
await caso("lim-K", async () => {
  for (const aba of ["Rolagens", "Personagens"]) {
    restaurar(PRONTA); semExecucao(); muitas(30); const p = await abrirLim(A, aba); p.segura(); for (let i = 1; i <= 3; i++) joga(B, "A" + i); await p.pergunta(); for (let i = 1; i <= 3; i++) joga(C, "B" + i); await p.pergunta(); await p.soltaTudo(); await p.gira(3);
    t.igual("K · sem limpeza, três rolagens e mais três durante a busca (" + aba + "): os seis avisos, na ordem, uma vez", [p.cartoes, aba === "Rolagens" ? p.linhas().slice(0, 6) : 6], [["A1", "A2", "A3", "B1", "B2", "B3"], aba === "Rolagens" ? ["B3", "B2", "B1", "A3", "A2", "A1"] : 6]);
  }
  restaurar(PRONTA); semExecucao(); muitas(80); const p = await abrirLim(A, "Rolagens"); p.segura(); await p.clicar(/Carregar mais/); joga(B, "Nova"); await p.pergunta(); await p.soltaTudo(); await p.gira(2); t.igual("  “Carregar mais” com uma rolagem no meio: as 50 vêm, com a nova", [p.linhas().length, p.linhas()[0], p.linhas()[49], p.cartoes], [50, "Nova", "Velha 32", ["Nova"]]);
});
await caso("lim-L", async () => {
  muitas(30); let n = 0; const p = await abrirLim(comFalha(A, () => n > 0 && n--), "Rolagens"); p.segura(); n = 1; joga(B, "Apagada"); await p.pergunta(); await p.limpa(); joga(C, "Depois"); await p.pergunta(); p.livre(); for (let i = p.presas.length - 1; i > 0; i--) await p.solta(i); await p.gira(); await p.solta(0); await respira(60); await p.gira(2); p.buscou(); const antes = p.linhas(); await p.gira(6);
  t.igual("L · a falha antiga chega depois de a página já estar em dia: nada muda, e nenhuma busca sobra", [antes, p.linhas(), p.cartoes, p.buscou()], [["Depois"], ["Depois"], ["Depois"], []]);
});
await caso("lim-M", async () => {
  muitas(30); const p = await abrirLim(B, "Rolagens"); p.segura(); joga(C, "Uma"); await p.pergunta(); joga(C, "Duas"); await p.pergunta(); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(C)] })); await p.pergunta(); await respira(40); p.pintou(); await p.soltaTudo(); await p.gira(2); t.igual("M · perde o acesso com duas respostas a caminho: nem histórico, nem aviso", olha(p), NADA);
});
await caso("lim-N", async () => {
  for (const [vezes, tem] of [[0, 25], [3, 100], [7, 200]]) {
    restaurar(PRONTA); semExecucao(); muitas(230); const p = await abrirLim(A, "Rolagens"); await p.mais(vezes); const antes = p.linhas().length; p.segura(); joga(B, "Apagada"); await p.pergunta(); p.pintou(); await p.limpa(); await p.solta(0); const meio = olha(p); await p.soltaTudo(); for (let i = 1; i <= 3; i++) joga(C, "Nova " + i); await p.gira(2);
    t.igual("N · com " + tem + " no histórico", [antes, meio, p.linhas(), p.cartoes], [tem, NADA, ["Nova 3", "Nova 2", "Nova 1"], ["Nova 1", "Nova 2", "Nova 3"]]);
  }
});
await caso("lim-custo", async () => {
  muitas(30); const p = await abrirLim(A, "Rolagens"); p.saiu(); p.buscou(); await p.limpa(); await p.gira(3); t.igual("limpar sem nada a caminho: as buscas de sempre, a da limpeza e a da mudança", [p.saiu(), p.buscou()], [["limpar_rolagens", LISTAR, PERGUNTA, LISTAR, PERGUNTA, PERGUNTA], ["25", "25"]]);
});

/* ---------- rolagens sem parar, com respostas mais lentas que o intervalo ----------
   A resposta de cada busca só chega depois de a página saber da rolagem
   seguinte. A página tem de andar DURANTE a sequência, e não quando ela para;
   e a limpeza continua sendo uma barreira (atv-*, pelas letras). */

t.grupo("Rolagens sem parar, numa conexão lenta");
const DE = { "Rolagens": 20000, "Personagens": 8000, "Combate": 8000 }, nomes = (n, de) => Array.from({ length: n }, (_x, i) => "Nova " + (i + (de || 1)));
/* `atraso`: quantas perguntas a resposta demora. `cada(i)`: depois de cada ciclo. */
async function cicloLento(p, aba, quantos, o) {
  const op = o || {}, atraso = op.atraso || 1, fila = [], passos = []; p.segura(); let vistas = p.presas.length, topo = 0, maior = 0; p.pintou();
  for (let i = 1; i <= quantos; i++) {
    if (op.antes) await op.antes(i); joga(op.quem ? op.quem(i) : i % 2 ? B : C, "Nova " + ((op.de || 0) + i)); andar(DE[aba]); p.sinc.perguntar(); await respira(20);
    if (op.sabendo) await op.sabendo(i);
    while (fila.length && fila[0].ate <= i) await p.solta(fila.shift().n);
    for (; vistas < p.presas.length; vistas++) fila.push({ n: vistas, ate: i + atraso });
    topo = Number((/(\d+)$/.exec(aba === "Rolagens" ? p.linhas()[0] || "" : p.cartoes.at(-1) || "") || [])[1]) || 0; if (aba === "Rolagens" && !/^Nova/.test(p.linhas()[0] || "")) topo = 0;
    maior = Math.max(maior, (op.de || 0) + i - topo); passos.push([topo, p.cartoes.length, p.pintou()]); if (op.cada) await op.cada(i);
  }
  return { passos, maior, noAr: fila.length };
}
const calmaria = async (p, aba) => { await p.soltaTudo(); for (let i = 0; i < 3; i++) { andar(DE[aba]); await p.sincronizar(); await respira(10); } };

for (const aba of ["Rolagens", "Personagens", "Combate"]) await caso("atv-A-" + aba, async () => {
  muitas(30); const p = await abrirLim(A, aba); p.buscou(); const r = await cicloLento(p, aba, 12), durante = p.cartoes.slice(), topo = r.passos.map((x) => x[0]); const pediu = p.buscou();
  escrever("    " + aba + ", 12 ciclos: o mais novo " + (aba === "Rolagens" ? "no histórico" : "avisado") + " " + topo.join(" ") + " · avisos " + r.passos.map((x) => x[1]).join(" ") + " · desenhadas " + r.passos.map((x) => x[2]).join(" ") + " · buscas " + pediu.length);
  t.ok((aba === "Rolagens" ? "A" : aba === "Personagens" ? "C" : "D") + " · " + aba + ": anda durante a sequência, sem voltar, no máximo um ciclo atrás", topo.every((x, i) => x >= i && (!i || x >= topo[i - 1])) && r.maior <= 1, topo.join()); t.igual("  onze avisos antes da pausa", durante, nomes(11));
  t.igual("  uma busca por atualização, do tamanho de sempre", [pediu.length <= 12, [...new Set(pediu)]], [true, [aba === "Rolagens" ? "25" : "10"]]);
  await calmaria(p, aba); t.igual("  depois da pausa, os doze avisos, uma vez cada", p.cartoes, nomes(12)); if (aba === "Rolagens") t.igual("B · e as doze no histórico, em ordem", p.linhas(), nomes(12).reverse().concat(Array.from({ length: 13 }, (_x, i) => "Velha " + (30 - i))));
});
const SERVICO_CACHE = G.CacheService, comCache = (troca) => { const c = SERVICO_CACHE.getScriptCache(); G.CacheService = { getScriptCache: () => Object.assign({}, c, troca(c)) }; }, cacheBom = () => { G.CacheService = SERVICO_CACHE; };
const perde = (...partes) => partes.forEach((x) => ambiente.cache.delete(G.chaveDaMarca(m, x)));
const numeros = (l) => l.map((x) => Number((/^Nova (\d+)$/.exec(x) || [])[1]) || 0);

for (const [aba, atraso] of [["Rolagens", 1], ["Rolagens", 3], ["Combate", 1], ["Combate", 3]]) await caso("atv-F-" + aba, async () => {
  muitas(30); const p = await abrirLim(A, aba); p.buscou(); let noAr = 0; const r = await cicloLento(p, aba, 60, { atraso, cada: () => { noAr = Math.max(noAr, p.presas.filter(Boolean).length); } }), pediu = p.buscou().length, topo = r.passos.map((x) => x[0]);
  escrever("    " + aba + ", 60 ciclos, resposta " + atraso + " pergunta(s) atrasada: maior atraso " + r.maior + " rolagens · no máximo " + noAr + " busca no ar · " + pediu + " buscas · " + p.cartoes.length + " avisos antes da pausa");
  t.ok("F · " + aba + ", 60 ciclos, atraso de " + atraso + ": anda até o fim, sem voltar", topo.every((x, i) => (!i || x >= topo[i - 1]) && i + 1 - x <= 2 * atraso) && topo.at(-1) >= 60 - 2 * atraso, topo.join());
  p.livre(); const antes = p.rede.corpos.length; for (let i = 0; i < p.presas.length; i++) await p.solta(i); await respira(40); const sobra = p.buscou().length;
  t.ok("  uma busca no ar de cada vez, e só a última na espera: nada se acumulou", noAr <= 1 && pediu <= Math.ceil(60 / atraso) + 1 && sobra <= 1, [noAr, pediu, sobra, antes].join());
  await calmaria(p, aba); t.igual("  e os sessenta avisos, uma vez cada", p.cartoes, nomes(60)); if (aba === "Rolagens") t.igual("  com o histórico em dia", p.linhas(), nomes(60).reverse().slice(0, 25));
});
await caso("atv-F-vistas", async () => {
  const p = await abrirLim(A, "Personagens"); let erradas = 0; for (let i = 0; i < 90; i++) { p.cartoes.length = 0; for (let k = 0; k < 6; k++) joga(B, "V" + i + "." + k); andar(8000); await p.sincronizar(); await respira(4); if (p.cartoes.join() !== [2, 3, 4, 5].map((k) => "V" + i + "." + k).join()) erradas++; }
  t.igual("  540 rolagens numa página só: sempre as quatro mais novas, nenhuma repetida", erradas, 0);
});
await caso("atv-G", async () => {
  muitas(30); const p = await abrirLim(A, "Rolagens"); p.segura(); joga(B, "Nova 1"); await p.pergunta(); await p.aba("Personagens"); joga(C, "Nova 2"); await p.pergunta(); p.livre(); await p.aba("Rolagens"); await respira(40); const antes = p.linhas(); p.pintou(); await p.solta(0); await respira(40); const depois = p.linhas(); await calmaria(p, "Rolagens");
  t.igual("G · a resposta mais antiga chega depois da mais nova: nada volta", [antes.slice(0, 2), depois, p.linhas()], [["Nova 2", "Nova 1"], antes, antes]); t.igual("  e cada aviso sai uma vez", p.cartoes, nomes(2));
});
for (const aba of ["Rolagens", "Personagens"]) await caso("atv-I-" + aba, async () => {
  muitas(30); const p = await abrirLim(B, aba), tela = []; const r = await cicloLento(p, aba, 12, { quem: () => C, antes: (i) => { if (i === 6) limparDeFora(); }, cada: (i) => { if (i > 6 && p.linhas().length) tela.push(...numeros(p.linhas())); } });
  t.igual("I · limpeza em outra tela no 6º ciclo (" + aba + "): a resposta de antes não faz nada", [r.passos[5][2], p.cartoes.includes("Nova 5")], [0, false]); t.ok("  e a página volta a andar no ciclo seguinte, só com o de depois", (aba !== "Rolagens" || (tela.length > 0 && tela.every((x) => x >= 6))) && r.passos[6][0] === 6 && r.passos[11][0] === 11, r.passos.map((x) => x[0]).join() + " / " + tela.join());
  await calmaria(p, aba); t.igual("J · ficam as de depois, com um aviso cada", [aba === "Rolagens" ? p.linhas() : nomes(7, 6).reverse(), p.cartoes], [nomes(7, 6).reverse(), nomes(4).concat(nomes(7, 6))]);
});
await caso("atv-H", async () => {
  muitas(30); const p = await abrirLim(A, "Rolagens"); let meio = null, tela = []; await cicloLento(p, "Rolagens", 12, { sabendo: async (i) => { if (i === 6) { await p.limpa(); meio = p.linhas(); p.pintou(); } }, cada: (i) => { if (i >= 6) tela.push(...p.linhas()); } });
  t.igual("H · limpeza nesta tela, no meio da atividade: esvazia na hora", meio, []); t.ok("  e nada de antes volta, nem de passagem", tela.length > 0 && numeros(tela).every((x) => x >= 7), tela.join()); await calmaria(p, "Rolagens"); t.igual("  no fim, só o de depois", [p.linhas(), p.cartoes], [nomes(6, 7).reverse(), nomes(4).concat(nomes(6, 7))]);
});
await caso("atv-K", async () => {
  muitas(30); const p = await abrirLim(A, "Rolagens"), tela = []; await cicloLento(p, "Rolagens", 12, { antes: (i) => { if (i === 4) limparDeFora(); }, sabendo: async (i) => { if (i === 8) await p.limpa(); }, cada: (i) => { if (i > 8) tela.push(...numeros(p.linhas())); } }); await calmaria(p, "Rolagens");
  t.igual("K · uma limpeza em outra tela e outra nesta: vale o que veio depois da última", [tela.every((x) => x >= 9), p.linhas(), p.cartoes], [true, nomes(4, 9).reverse(), nomes(2).concat(nomes(4, 4).filter((x) => x !== "Nova 7"), nomes(4, 9))]);
});
await caso("atv-L", async () => {
  muitas(30); const p = await abrirLim(semLimpar(A, "ocupado"), "Rolagens"); const r = await cicloLento(p, "Rolagens", 8, { sabendo: async (i) => { if (i === 3) { await p.clicar(/^Limpar$/); await p.naJanela(/Cancelar/); } if (i === 5) await p.limpa(); } });
  t.igual("L · limpeza cancelada, e depois recusada, no meio da atividade: a página não perde o passo", r.passos.map((x) => x[0]), [0, 1, 2, 3, 4, 5, 6, 7]); await calmaria(p, "Rolagens"); t.igual("  nem os avisos", p.cartoes, nomes(8));
});
await caso("atv-M", async () => {
  muitas(80); let p = await abrirLim(A, "Rolagens"); await cicloLento(p, "Rolagens", 10, { sabendo: async (i) => { if (i === 3 || i === 6) await p.clicar(/Carregar mais/); } }); await calmaria(p, "Rolagens"); let l = p.linhas();
  t.ok("M · “Carregar mais” duas vezes no meio da atividade: 75 linhas, em ordem, sem repetir nem pular", l.length === 75 && semRepetir(l) && l.join() === nomes(10).reverse().concat(Array.from({ length: 65 }, (_x, i) => "Velha " + (80 - i))).join(), l.length + ": " + l.join()); t.igual("  com os dez avisos", p.cartoes, nomes(10));
  restaurar(PRONTA); semExecucao(); muitas(80); p = await abrirLim(B, "Rolagens"); const tela = []; await cicloLento(p, "Rolagens", 8, { quem: () => C, antes: (i) => { if (i === 5) limparDeFora(); }, sabendo: async (i) => { if (i === 4) await p.clicar(/Carregar mais/); }, cada: (i) => { if (i > 5) tela.push(...p.linhas()); } }); await calmaria(p, "Rolagens");
  t.igual("N · e com uma limpeza no meio: nenhuma página antiga entra", [p.linhas(), tela.some((x) => /^Velha/.test(x) || numeros([x])[0] < 5)], [nomes(4, 5).reverse(), false]);
});
await caso("atv-O", async () => {
  for (const [vezes, tem] of [[0, 25], [3, 100], [7, 200]]) { restaurar(PRONTA); semExecucao(); muitas(230); const p = await abrirLim(A, "Rolagens"); await p.mais(vezes); p.buscou(); let menor = 999; const r = await cicloLento(p, "Rolagens", 5, { cada: () => { menor = Math.min(menor, p.linhas().length); } });
    t.igual("O · histórico com " + tem + ": anda, do tamanho que estava", [menor, r.passos.map((x) => x[0]), [...new Set(p.buscou())]], [tem, [0, 1, 2, 3, 4], [String(tem)]]); }
});
await caso("atv-P", async () => {
  for (const aba of ["Rolagens", "Personagens"]) { restaurar(PRONTA); semExecucao(); muitas(30); let n = 0; const p = await abrirLim(comFalha(A, () => n > 0 && n--), aba); const r = await cicloLento(p, aba, 12, { antes: (i) => { if (i === 5) n = 1; } }); t.ok("P · uma busca falha no meio (" + aba + "): no ciclo seguinte a página já está em dia de novo", r.maior <= 3 && r.passos[11][0] === 11, r.passos.map((x) => x[0]).join()); await calmaria(p, aba); t.igual("  e nenhum aviso falta ou se repete", p.cartoes, nomes(12)); }
});
await caso("atv-Q", async () => {
  muitas(30); let falha = false; const p = await abrirLim(comFalha(A, () => falha), "Rolagens"); await cicloLento(p, "Rolagens", 3); falha = true; p.buscou(); const r = await cicloLento(p, "Rolagens", 12, { de: 3 }), pediu = p.buscou().length; falha = false; await p.soltaTudo(); joga(B, "Nova 16"); await p.gira(6); const volta = p.buscou().length; await p.gira(5);
  t.igual("Q · quatro minutos de falha com rolagens sem parar: no máximo uma busca por pergunta", [pediu <= 12, r.passos.length], [true, 12]); t.igual("  e na volta a página fica em dia, sem busca sobrando", [p.linhas()[0], p.linhas().length, volta <= 3, p.buscou()], ["Nova 16", 25, true, []]);
});
await caso("atv-R-limpezas", async () => {
  /* [nome, o que acontece com o cache, houve limpeza?] A resposta com "Nova 1" está a caminho em todos. */
  const guarda = () => comCache(() => ({ get: () => null, getAll: () => ({}), put() {}, putAll() {} })), minuto = () => { andar(60000 - (Date.now() % 60000)); };
  const casos = [
    ["tudo expirou, e houve limpeza", () => { limparDeFora(); ambiente.cache.clear(); }, true],
    ["só a marca da limpeza se perdeu, e houve limpeza", () => { limparDeFora(); perde("limpeza"); }, true],
    ["só a das rolagens se perdeu, e houve limpeza", () => { limparDeFora(); perde("rolagens"); }, true],
    ["as duas se perderam antes da limpeza", () => { perde("rolagens", "limpeza"); limparDeFora(); }, true],
    ["a limpeza não conseguiu gravar a marca, e uma rolagem veio depois", () => { comCache(() => ({ putAll: () => { throw new Error("cache cheio"); } })); limparDeFora(); cacheBom(); joga(C, "Nova 2"); }, true],
    ["o cache não guarda nada, e houve limpeza", () => { guarda(); limparDeFora(); minuto(); }, true],
    ["o cache não se deixa ler, e houve limpeza", () => { limparDeFora(); comCache(() => ({ getAll: () => { throw new Error("fora do ar"); } })); }, true],
    ["o cache entrega a marca das rolagens, e a da limpeza só na pergunta seguinte", async (p) => { const c = G.chaveDaMarca(m, "limpeza"), antes = ambiente.cache.get(c); limparDeFora(); const nova = ambiente.cache.get(c); ambiente.cache.set(c, antes); semExecucao(); await p.pergunta(); ambiente.cache.set(c, nova); }, true],
    ["só a marca da limpeza se perdeu, e ninguém fez nada", () => { perde("limpeza"); }, false],
    ["tudo expirou, sem limpeza", () => { ambiente.cache.clear(); }, false],
    ["só a marca da limpeza se perdeu, sem limpeza", () => { perde("limpeza"); joga(C, "Nova 2"); }, false],
    ["o cache não guarda nada, sem limpeza", () => { guarda(); minuto(); }, false],
  ];
  for (const aba of ["Rolagens", "Personagens"]) for (const [nome, faz, limpou] of casos) {
    restaurar(PRONTA); semExecucao(); cacheBom(); muitas(30); const p = await abrirLim(B, aba); p.segura(); joga(C, "Nova 1"); await p.pergunta(); if (p.presas.length !== 1) throw new Error("sem busca no ar: " + nome); await faz(p); semExecucao(); p.pintou(); await p.pergunta(); await p.solta(0); const meio = [p.pintou(), p.cartoes.slice()]; await p.soltaTudo(); cacheBom(); for (let i = 0; i < 5; i++) { andar(20000); await p.sincronizar(); await respira(8); }
    const segunda = naPlanilha().includes("Nova 2"), ficam = limpou ? (segunda ? ["Nova 2"] : []) : (segunda ? ["Nova 1", "Nova 2"] : ["Nova 1"]);
    if (limpou) t.igual("R · " + aba + ": " + nome + ": nada do apagado", [meio, aba === "Rolagens" ? p.linhas() : ficam, p.cartoes], [[0, []], ficam, ficam]);
    else t.igual("R · " + aba + ": " + nome + ": nada se perde", [aba === "Rolagens" ? p.linhas().slice(0, ficam.length).reverse() : ficam, p.cartoes], [ficam, ficam]);
  }
});
await caso("atv-R-atividade", async () => {
  muitas(30); let p = await abrirLim(A, "Combate"); let r = await cicloLento(p, "Combate", 12, { antes: (i) => { if (i === 6) ambiente.cache.clear(); } }); t.ok("  o cache expira no meio da atividade, sem limpeza: a página segue andando", r.maior <= 3 && r.passos[11][0] === 11, r.passos.map((x) => x[0]).join()); await calmaria(p, "Combate"); t.igual("  com os doze avisos", p.cartoes, nomes(12));
  restaurar(PRONTA); semExecucao(); muitas(30); p = await abrirLim(A, "Combate"); comCache(() => ({ get: () => null, getAll: () => ({}), put() {}, putAll() {} })); r = await cicloLento(p, "Combate", 40); t.ok("  sem cache nenhum: anda uma vez por minuto, como já era", r.passos[39][0] >= 24, r.passos.map((x) => x[0]).join()); cacheBom();
});
await caso("atv-S", async () => {
  for (const publica of [true, false]) { restaurar(PRONTA); semExecucao(); muitas(30); if (!publica) bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { visibilidade: "privado" } })); const p = await abrirLim(B, "Rolagens"); await cicloLento(p, "Rolagens", 4, { quem: () => C }); const antes = p.cartoes.length; bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(C)] })); await p.pergunta(); await respira(40); p.pintou(); joga(C, "Nova 5"); await calmaria(p, "Rolagens"); t.igual("S · " + (publica ? "vira espectador" : "é removido") + " com a resposta a caminho: nada mais aparece", [antes, p.linhas(), p.pintou(), p.cartoes.length], [3, [], 0, 3]); }
});
await caso("atv-T", async () => {
  muitas(10); bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { rolagensMestreOcultas: true } })); const veio = [], p = await abrirLim(comResposta(B, (_c, r) => { veio.push(JSON.stringify(r)); }), "Rolagens"); await cicloLento(p, "Rolagens", 6, { quem: () => C, antes: () => { bom(rolar(A, m, { oculta: true, nome: "SEGREDO", dados: { total: 1 } })); } }); await calmaria(p, "Rolagens");
  t.igual("T · rolagens ocultas do mestre no meio: não chegam ao navegador do jogador", [veio.some((x) => x.includes("SEGREDO")), p.linhas().slice(0, 6), p.cartoes], [false, nomes(6).reverse(), nomes(6)]);
});
await caso("atv-U", async () => {
  muitas(30); const p = await abrirLim(A, "Rolagens"); await cicloLento(p, "Rolagens", 9, { quem: (i) => i % 3 ? B : A }); await calmaria(p, "Rolagens"); t.igual("U · as próprias no meio: no histórico, sem aviso", [p.linhas().slice(0, 9), p.cartoes], [nomes(9).reverse(), nomes(9).filter((_x, i) => (i + 1) % 3)]);
});
await caso("atv-V", async () => {
  muitas(30); const p = await abrirLim(A, "Rolagens"); await cicloLento(p, "Rolagens", 9, { sabendo: async (i) => { if (i === 3) await p.aba("Personagens"); if (i === 5) await p.aba("Rolagens"); if (i === 6) await p.aba("Combate"); if (i === 8) await p.aba("Rolagens"); } }); await calmaria(p, "Rolagens"); t.igual("V · trocando de aba no meio: o histórico e os avisos, cada um com o seu", [p.linhas().slice(0, 9), p.linhas().length, p.cartoes], [nomes(9).reverse(), 25, nomes(9)]);
});
await caso("atv-W", async () => {
  const dois = novaMesa(A, "Outra"); bom(A({ acao: "salvar_participantes", campanhaId: dois, membros: [conta(B)] })); for (let i = 0; i < 5; i++) joga(B, "Dela " + i, dois); const q = await abrirCampanha(A, dois, { aba: "Rolagens", modulos: TELAS_ROL }); await q.sincronizar(); muitas(30); const p = await abrirLim(A, "Rolagens"); const r = await cicloLento(p, "Rolagens", 8, { antes: async (i) => { if (i === 5) bom(A({ acao: "limpar_rolagens", campanhaId: dois })); await q.sincronizar(); } }); await calmaria(p, "Rolagens"); await q.sincronizar(); await respira(20);
  t.igual("W · limpeza na outra campanha: esta não perde o passo, e a outra fica vazia", [r.passos.map((x) => x[0]), p.cartoes, q.texto().includes("Dela"), q.texto().includes("Nova")], [[0, 1, 2, 3, 4, 5, 6, 7], nomes(8), false, false]);
});
await caso("atv-X", async () => {
  t.igual("X · uma campanha que nunca foi limpa não tem a hora da limpeza, e a marca diz isso", [JSON.parse(linhasDe("CAMPANHAS").find((l) => l.id === m).dadosJson).rolagensLimpasEm, (joga(B, "Uma"), bom(A(pedido(PERGUNTA))).dados.marcas.limpeza)], [undefined, "L0"]);
  const uma = bom(A(pedido(PERGUNTA))).dados.marcas; joga(C, "Outra"); const duas = bom(A(pedido(PERGUNTA))).dados.marcas; limparDeFora(); const tres = bom(A(pedido(PERGUNTA))).dados.marcas; joga(B, "Depois"); const quatro = bom(A(pedido(PERGUNTA))).dados.marcas;
  t.igual("  uma rolagem muda só a marca das rolagens; a limpeza, as duas; e a rolagem de depois mantém a da limpeza", [uma.rolagens !== duas.rolagens, uma.limpeza === duas.limpeza, tres.limpeza !== duas.limpeza, tres.rolagens !== duas.rolagens, quatro.limpeza === tres.limpeza], [true, true, true, true, true]);
  t.igual("  quem só assiste não a recebe", Object.keys(bom(D(pedido(PERGUNTA))).dados.marcas).sort(), ["campanha", "membros"]);
});

/* =====================================================================
   A MANUTENÇÃO DAS MARCAS (man-*)
   ---------------------------------------------------------------------
   Uma pergunta encontra o cache precisando de alguma coisa, e outra pessoa
   grava no meio dela. O que se confere: a página que ainda não sabe da mudança
   fica sabendo na pergunta de sempre, sem ninguém mexer de novo.
   ===================================================================== */

t.grupo("Marcas: outra pessoa grava no meio da manutenção");
const HORA = 3600000, daMesa = (chaves) => chaves.some((k) => String(k).startsWith("rama.mesa.")), renovada = (mm) => "rama.mesa." + (mm || m) + ".renovada";
/* Por que a pergunta tem o que manter. A chave `renovada` é de versões anteriores. */
const MOTIVOS = { "quatro horas depois": () => andar(4 * HORA + 1000), "sem a chave da renovação": (mm) => { ambiente.cache.delete(renovada(mm)); }, "com tudo vencido": () => andar(6 * HORA + 60000) };
/* `faz` roda uma vez, como outra execução: antes da leitura das marcas, logo depois
   dela, ou quando a pergunta vai gravá-las (se não grava nada, depois dela). */
function intercala(momento, faz) {
  let vez = 0; const agora = () => { if (vez++) return; cacheBom(); outra(faz); };
  if (momento === "antes") comCache((c) => ({ getAll: (k) => { if (daMesa(k)) agora(); return c.getAll(k); } }));
  if (momento === "depois de ler") comCache((c) => ({ getAll: (k) => { const r = c.getAll(k); if (daMesa(k)) agora(); return r; } }));
  if (momento === "ao gravar") comCache((c) => ({ putAll: (x, s) => { if (daMesa(Object.keys(x))) agora(); return c.putAll(x, s); } }));
  return () => { cacheBom(); semExecucao(); agora(); semExecucao(); };
}
/* A página pergunta com a manutenção por fazer, e `faz` acontece no meio. */
async function noMeio(p, motivo, momento, faz, mm) { MOTIVOS[motivo](mm); semExecucao(); const fim = intercala(momento, faz); await p.sincronizar(); await respira(30); fim(); }
const MOMENTOS = ["antes", "depois de ler", "ao gravar", "depois"];

for (const motivo of Object.keys(MOTIVOS)) await caso("man-ABCE " + motivo, async () => {
  for (const momento of MOMENTOS) {
    const comeca = async (F, aba) => { restaurar(PRONTA); semExecucao(); muitas(30); return abrirLim(F, aba); }, voltas = /ler|gravar/.test(momento) ? 15 : 2;
    let p = await comeca(B, "Rolagens"), antes = p.linhas().length; await noMeio(p, motivo, momento, limparDeFora); await p.gira(voltas);
    t.igual("A · limpeza " + momento + ", " + motivo + ": o histórico esvazia sozinho", [antes, naPlanilha().length, p.linhas(), p.cartoes], [25, 0, [], []]);
    p = await comeca(B, "Rolagens"); await noMeio(p, motivo, momento, () => joga(C, "Nova 1")); await p.gira(voltas);
    t.igual("B · rolagem: aparece, com um aviso", [p.linhas()[0], p.linhas().length, p.cartoes], ["Nova 1", 25, ["Nova 1"]]);
    p = await comeca(C, "Personagens"); antes = valorNaTela(p); await noMeio(p, motivo, momento, () => pv(bento, 9)); await p.gira(voltas === 15 ? 40 : 2, 8000);
    t.igual("C · PV de 41 para 9: a página chega a 9", [antes, valorNaTela(p)], ["41", "9"]);
  }
});
await caso("man-F", async () => {
  for (const motivo of Object.keys(MOTIVOS)) {
    restaurar(PRONTA); semExecucao(); const p = await abrir(A, "Personagens"), dois = await abrir(C, "Personagens"); MOTIVOS[motivo](); semExecucao();
    /* A lê; C lê, a gravação entra, C mantém; A mantém. */
    let vez = 0; const fim = intercala("depois de ler", () => { const f = intercala("ao gravar", () => { vez++; pv(bento, 9); }); C(pedido(PERGUNTA)); f(); }); await p.sincronizar(); fim(); await p.vezes(5); await dois.vezes(5);
    t.igual("F · duas manutenções juntas, com uma gravação entre elas, " + motivo + ": as duas páginas chegam a 9", [vez, valorNaTela(p), valorNaTela(dois)], [1, "9", "9"]);
  }
});
await caso("man-G", async () => {
  for (const [nome, faz] of [["as duas no meio", (x) => [["ao gravar", () => { pv(bento, 20); pv(bento, 9); }]]], ["uma antes e outra no meio", () => [["antes", () => pv(bento, 20)], ["ao gravar", () => pv(bento, 9)]]]]) {
    restaurar(PRONTA); semExecucao(); const p = await abrir(A, "Personagens"), viu = []; MOTIVOS["quatro horas depois"](); semExecucao(); const passos = faz();
    if (passos.length > 1) outra(passos[0][1]); semExecucao(); ambiente.cache.delete(renovada()); const fim = intercala("ao gravar", passos.at(-1)[1]); await p.sincronizar(); fim(); viu.push(valorNaTela(p)); for (let i = 0; i < 5; i++) { await p.vezes(1); viu.push(valorNaTela(p)); }
    t.igual("G · " + nome + ": fica a última, sem voltar", [viu.at(-1), viu.lastIndexOf("20") < viu.indexOf("9"), viu.slice(viu.indexOf("9")).every((x) => x === "9")], ["9", true, true]);
  }
});
await caso("man-H", async () => {
  const p = await abrir(B, "Combate"); await noMeio(p, "sem a chave da renovação", "ao gravar", () => { pv(bento, 9); documento("Mapa novo"); }); await p.vezes(3); const saiu = p.saiu().filter((x) => x !== PERGUNTA);
  t.igual("H · duas partes mudam no meio: com o Combate aberto, só o que ele usa é buscado, uma vez", [p.vida("Bento"), saiu], ["9", [AS_DUAS]]); await p.aba("Documentos"); await respira(30); t.ok("  e o documento está lá quando a aba abre", /Mapa novo/.test(p.texto()));
});
await caso("man-IJ", async () => {
  muitas(30); let p = await abrirLim(B, "Rolagens"); await noMeio(p, "sem a chave da renovação", "ao gravar", () => { limparDeFora(); joga(C, "Nova 1"); }); await p.gira(5); t.igual("I · limpeza e, em seguida, uma rolagem: só a nova, com um aviso", [p.linhas(), p.cartoes], [["Nova 1"], ["Nova 1"]]);
  restaurar(PRONTA); semExecucao(); muitas(30); p = await abrirLim(B, "Rolagens"); p.segura(); joga(C, "Nova 1"); await p.pergunta(); const presas = p.presas.length; p.pintou();
  ambiente.cache.delete(renovada()); const fim = intercala("ao gravar", limparDeFora); await p.pergunta(); fim(); await p.pergunta(); await p.solta(0); const meio = [p.pintou(), p.cartoes.slice()]; await p.soltaTudo(); await p.gira(4);
  t.igual("J · a listagem de antes da limpeza chega depois: nada dela é desenhado nem avisado", [presas, meio, p.linhas(), p.cartoes], [1, [0, []], [], []]);
});
await caso("man-K", async () => {
  const lote = (op) => () => { const c = bom(A({ acao: "listar_combates", campanhaId: m })).dados.find((x) => x.id === luta); bom(A({ acao: "atualizar_combate", campanhaId: m, combateId: luta, rev: c.rev, opId: oid("lote"), ops: [op] })); };
  for (const [nome, faz] of [["turno", turno], ["iniciativa", lote({ tipo: "iniciativa", participanteId: "p-cora-001", valor: 30, ordem: 30 })], ["PV de combatente", () => pv(cora, 7)]]) {
    restaurar(PRONTA); semExecucao(); const p = await abrir(B, "Combate"), antes = p.texto(); await noMeio(p, "quatro horas depois", "ao gravar", faz); await p.vezes(4); const q = await abrir(B, "Combate"); const semAnuncio = (x) => x.texto().replace(/Rodada \d+: vez de [^.]*\./, ""); /* o que a página aberta diz ao leitor de tela */ t.ok("K · " + nome + " no meio: o combate aberto fica igual ao de uma página nova", p.texto() !== antes && semAnuncio(p) === semAnuncio(q));
  }
});
await caso("man-L", async () => {
  let p = await abrir(B, "Documentos"), outro = await abrir(C, "Documentos"), id; await noMeio(p, "quatro horas depois", "ao gravar", () => { id = documento("Carta selada").dados.id; }); await p.vezes(2); await outro.vezes(2); t.igual("L · documento criado no meio: quem pode vê, quem não pode não", [/Carta selada/.test(p.texto()), /Carta selada/.test(outro.texto())], [true, false]);
  await noMeio(p, "sem a chave da renovação", "ao gravar", () => { const d = bom(A(DOCS)).dados.find((x) => x.id === id); bom(A({ acao: "salvar_documento", campanhaId: m, rev: d.rev, dados: { id, nome: "Carta aberta", texto: "Sintético.", visiveis: [B.id] } })); }); await p.vezes(2); t.ok("  e editado também", /Carta aberta/.test(p.texto()) && !/Carta selada/.test(p.texto()));
});
await caso("man-MN", async () => {
  const tira = (F) => () => bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [B, C].filter((x) => x !== F).map((x) => conta(x)) }));
  for (const publica of [true, false]) for (const motivo of Object.keys(MOTIVOS)) {
    restaurar(PRONTA); semExecucao(); if (!publica) bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { visibilidade: "privado" } })); const p = await abrir(B, "Personagens"); await p.vezes(1); await noMeio(p, motivo, "ao gravar", tira(B)); semExecucao();
    const conteudo = [MESA, COMBATES, DOCS, ROLAGENS].map((c) => { const r = B(c); return r.ok && /Bento|Cora|Ponte|SEGREDO|"total"/.test(JSON.stringify(r.dados)) ? "ENTREGOU" : r.erro || "vazio"; }), r = B(pedido(PERGUNTA)); await p.vezes(1);
    t.igual("M · tirado de campanha " + (publica ? "pública" : "privada") + ", " + motivo + ": a pergunta seguinte já diz", [r.ok ? r.dados.papel : r.erro, /Bento/.test(p.texto())], [publica ? "espectador" : "nao_encontrado", false]); t.ok("  e nenhuma consulta entrega conteúdo da mesa", !conteudo.includes("ENTREGOU"), conteudo.join());
  }
  restaurar(PRONTA); semExecucao(); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C, "mestre")] })); let p = await abrir(C, "Combate"); await p.vezes(1); const via = /Emboscada secreta/.test(p.texto()); await noMeio(p, "quatro horas depois", "ao gravar", () => bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C)] }))); await p.vezes(2);
  t.igual("N · de mestre a jogador no meio: a página adota o papel, e o que era do mestre sai", [via, bom(C(pedido(PERGUNTA))).dados.papel, /Emboscada secreta/.test(p.texto()), JSON.stringify(C(COMBATES)).includes("Emboscada")], [true, "jogador", false, false]);
  restaurar(PRONTA); semExecucao(); D(pedido(PERGUNTA)); MOTIVOS["quatro horas depois"](); semExecucao(); const fim = intercala("ao gravar", () => bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { visibilidade: "privado" } }))); D(pedido(PERGUNTA)); fim(); t.igual("  a campanha fica privada no meio: quem assistia deixa de alcançá-la na pergunta seguinte", D(pedido(PERGUNTA)).erro, "nao_encontrado");
});
for (const sis of Object.keys(MUDA)) await caso("man-O " + sis, async () => {
  const x = await mesaDe(sis), p = await abrirMesa(x), antes = p.texto(); await noMeio(p, "sem a chave da renovação", "ao gravar", () => MUDA[sis](x.mm, 1), x.mm); await p.vezes(3); await respira(20); t.ok("O · " + sis + ": a mesa muda no meio, e a aberta acompanha", p.texto() !== antes && await igualA(x, p));
});
await caso("man-Q", async () => {
  const p = await abrir(B, "Personagens"); await p.aba("Documentos"); await p.vezes(1); perde("documentos"); const fim = intercala("ao gravar", () => pv(bento, 9)); p.saiu(); await p.sincronizar(); fim(); const um = p.saiu(); await p.vezes(4);
  t.igual("Q · uma parte perdida, e outra muda enquanto ela é criada: cada uma é buscada uma vez", [um.concat(p.saiu()).filter((x) => x !== PERGUNTA).flatMap((x) => x.replace(/[[\]]/g, "").split("+")).sort()], [["listar_documentos", "listar_personagens_campanha"]]); await p.aba("Personagens"); await respira(30); t.igual("  e o sinal da outra não se apaga", valorNaTela(p), "9");
});
await caso("man-R", async () => {
  for (const [nome, troca] of [["recusa a gravação", () => ({ putAll: () => { throw new Error("cache cheio"); } })], ["recusa todas as gravações, uma a uma também", () => ({ putAll: () => { throw new Error("cache cheio"); }, put: () => { throw new Error("cache cheio"); } })]]) {
    restaurar(PRONTA); semExecucao(); muitas(30); const p = await abrirLim(B, "Rolagens"), q = await abrir(A, "Personagens"); await p.gira(1); await q.vezes(1); comCache(troca); limparDeFora(); pv(bento, 9); cacheBom(); await p.gira(3); await q.vezes(3);
    t.igual("R · o cache " + nome + " da mudança, com a marca antiga lá: a mudança aparece assim mesmo", [p.linhas(), valorNaTela(q)], [[], "9"]);
  }
  restaurar(PRONTA); semExecucao(); const p = await abrir(A, "Personagens"); comCache(() => ({ getAll: () => { throw new Error("fora do ar"); }, get: () => { throw new Error("fora do ar"); }, putAll: () => { throw new Error("fora do ar"); }, put: () => { throw new Error("fora do ar"); } })); pv(bento, 9); await p.vezes(8); const durante = valorNaTela(p), pediu = p.saiu().filter((x) => x === LISTA).length; cacheBom(); await p.vezes(2); p.saiu(); await p.vezes(10);
  t.igual("  o cache não responde: uma busca por minuto, e a mudança chega; quando volta, só a pergunta", [durante, pediu <= 3, p.saiu()], ["9", true, PARADA(10)]);
});
await caso("man-S", async () => {
  /* A execução morre com a gravação das marcas pela metade, ou antes dela. */
  for (const [nome, metade] of [["antes de gravar", false], ["com metade gravada", true]]) for (const motivo of Object.keys(MOTIVOS)) {
    restaurar(PRONTA); semExecucao(); const p = await abrir(A, "Personagens"); pv(bento, 9); MOTIVOS[motivo](); semExecucao();
    comCache((c) => ({ putAll: (x, s) => { if (metade) c.putAll(Object.fromEntries(Object.entries(x).slice(0, 4)), s); throw new Error("Exceeded maximum execution time"); } })); try { C(pedido(PERGUNTA)); } catch (_e) { /* morreu */ } cacheBom(); semExecucao(); await p.vezes(3);
    t.igual("S · a manutenção morre " + nome + ", " + motivo + ": a planilha não muda, e a pergunta seguinte segue", [bom(B({ acao: "ler_personagem", personagemId: bento })).dados.status[0].atual, valorNaTela(p)], [9, "9"]);
  }
});
await caso("man-T", async () => {
  const p = await abrir(A, "Personagens"); pv(bento, 9);
  for (const motivo of Object.keys(MOTIVOS)) { MOTIVOS[motivo](); semExecucao(); A({ acao: "sessao" }); semExecucao(); ambiente.contador.zerar(); ambiente.trava.negar = true; const r = A(pedido(PERGUNTA)); ambiente.trava.negar = false; t.igual("T · " + motivo + ": a pergunta não pede a trava, e responde com ela ocupada", [r.ok, ambiente.contador.travas], [true, 0]); }
  await p.vezes(2); t.igual("  e a página segue", valorNaTela(p), "9");
});
await caso("man-UV", async () => {
  /* Doze horas à vista, uma pergunta por minuto: o que se busca além da pergunta. */
  for (const [nome, mexe] of [["U · parada", null], ["V · só rolagens, uma a cada 10 minutos", (i) => { if (i % 10 === 5) joga(B, "R" + i); }]]) {
    restaurar(PRONTA); semExecucao(); const p = await abrirLim(A, "Personagens"); p.saiu(); for (let i = 0; i < 720; i++) { andar(60000); if (mexe) mexe(i); await p.sinc.perguntar(); await respira(1); } await respira(30);
    const conta = {}; p.saiu().filter((x) => x !== PERGUNTA).flatMap((x) => x.replace(/[[\]]/g, "").split("+")).forEach((x) => { conta[x] = (conta[x] || 0) + 1; });
    escrever("    " + nome + ", 12 horas, uma página: " + JSON.stringify(conta)); const lista = conta[LISTA] || 0, campanha = conta.ler_campanha || 0; t.ok(nome + ": as partes que ninguém muda são buscadas no máximo uma vez a cada seis horas", lista <= 2 && campanha <= 2 && (conta[LISTAR] || 0) <= (mexe ? 72 : 2), JSON.stringify(conta));
  }
  /* Quem só assiste, sem ninguém da mesa. */
  restaurar(PRONTA); semExecucao(); let trocas = 0, antes = JSON.stringify(bom(D(pedido(PERGUNTA))).dados.marcas); for (let i = 0; i < 720; i++) { andar(60000); const x = JSON.stringify(bom(D(pedido(PERGUNTA))).dados.marcas); if (x !== antes) trocas++; antes = x; } t.ok("  quem só assiste, sem ninguém da mesa por 12 horas: a mesma economia", trocas <= 2, trocas);
});

t.grupo("Uma mudança no meio da abertura");
/* A abertura inteira, com a mudança caindo em cada leitura da planilha, uma por
   vez, e nos dois lados da leitura das marcas. O certo é o que uma página aberta
   depois mostra. No lote (como o site abre: a sessão, a campanha e a capa numa
   requisição) e com ler_campanha sozinha. */
const mexer = (corpo) => bom(A(Object.assign({ campanhaId: m }, corpo)));
const NA_ABERTURA = [
  ["o nome", B, () => mexer({ acao: "salvar_campanha", dados: { nome: "Farol Novo" } })],
  ["a visibilidade, com a mestre abrindo", A, () => mexer({ acao: "salvar_campanha", dados: { nome: "Farol", visibilidade: "privado" } }), "Configurações"],
  ["quem participa", B, () => mexer({ acao: "salvar_participantes", membros: [conta(B)] })],
  ["quem está abrindo sai da mesa", B, () => mexer({ acao: "salvar_participantes", membros: [conta(C)] })],
  ["uma mecânica liga", B, () => mexer({ acao: "salvar_hacking", rev: 0, opId: oid("abr"), estado: { ativo: true } }), "", () => mexer({ acao: "salvar_campanha", dados: { nome: "Farol", sistema: "ordem" } })],
];
const naTela = (x) => x.texto() + JSON.stringify(x.casca.querySelectorAll("select, input").map((y) => [y.value, !!y.checked])) + JSON.stringify(x.casca.querySelectorAll("button").filter((y) => y.getAttribute("aria-pressed") === "true").map((y) => y.textContent));
for (const [nome, F, muda, aba, prepara] of NA_ABERTURA) for (const lote of [true, false]) await caso("abr-" + nome + (lote ? ", no lote" : ", sozinha"), async () => {
  restaurar(PRONTA); semExecucao(); if (prepara) prepara(); G.marcarMesa(m); const PARTIDA = fotografar(), ver = async (p) => { if (aba) await p.aba(aba); return naTela(p); }, igual = await ver(await abrirCampanha(F, m, { comSessao: lote }));
  const ruins = []; let caiu = 0, extras = 0, muda_a_tela = true;
  for (const onde of ["planilha", "antes das marcas", "depois das marcas"]) for (let vez = 1; vez < 80; vez++) {
    restaurar(PARTIDA); adiante = 0; semExecucao(); G.marcarMesa(m); semExecucao(); let foi = false; const agora = () => { foi = true; outra(muda); };
    if (onde === "planilha") ambiente.antesDe({ metodo: "getValues", vez }, agora);
    else comCache((c) => ({ getAll: (k) => { const marcas = !foi && k.some((x) => x.startsWith("rama.mesa.")); if (marcas && onde[0] === "a") agora(); const r = c.getAll(k); if (marcas && !foi) agora(); return r; } }));
    const p = await abrirCampanha(F, m, { comSessao: lote }); ambiente.removerGanchos(); cacheBom(); if (!foi) break; caiu++;
    const antes = p.rede.corpos.length; if (p.sinc) for (let i = 0; i < 3; i++) { andar(20000); await p.sincronizar(); } extras = Math.max(extras, p.enviados("ler_campanha").length - 1);
    const q = await ver(await abrirCampanha(F, m, { comSessao: lote })), pp = await ver(p); if (q === igual) muda_a_tela = false;
    if (pp !== q) { ruins.push(onde[0] === "p" ? vez : onde); if (Deno.args.includes("--ver") && ruins.length < 2) escrever(pp + "\n---\n" + q); } if (onde[0] !== "p") break;
  }
  t.igual(nome + (lote ? "" : ", sem o lote") + ": a página chega ao que vale (" + caiu + " instantes)", [caiu > 10, muda_a_tela, ruins], [true, true, []]);
  t.ok("  com a campanha buscada no máximo mais uma vez", extras <= 1, extras);
});
await caso("abr-servidor", async () => {
  /* Outra busca do lote na frente, e a planilha mudando de lugar no meio (a leitura recomeça). */
  const LER = pedido("ler_campanha"), ruins = []; let caiu = 0, releu = 0;
  for (let vez = 1; vez < 80; vez++) {
    restaurar(PRONTA); G.marcarMesa(m); semExecucao(); let foi = false; const recomecar = G.recomecarExecucao; G.recomecarExecucao = () => { releu++; return recomecar(); };
    ambiente.antesDe({ metodo: "getValues", vez }, () => { foi = true; outra(() => { mexer({ acao: "salvar_participantes", membros: [conta(C)] }); mexer({ acao: "salvar_campanha", dados: { nome: "Farol Novo" } }); }); });
    const r = A({ acao: "lote", pedidos: [MESA, COMBATES, LER] }); G.recomecarExecucao = recomecar; ambiente.removerGanchos(); if (!foi) break; caiu++; semExecucao();
    const veio = r.dados.respostas[2], agora = bom(A(LER)).dados, essencial = (x) => JSON.stringify([x.nome, x.membros]);
    if (!veio.ok || (JSON.stringify(veio.dados.marcas) === JSON.stringify(agora.marcas) && essencial(veio.dados) !== essencial(agora))) ruins.push(vez);
  }
  t.igual("no servidor, com outras buscas na frente: marca de agora só vem com dado de agora (" + caiu + " instantes, " + releu + " releituras)", [caiu > 10, ruins], [true, []]);
});

if (COM_SERVICO) escrever("\n(com o serviço avançado do Sheets)");
t.fim();
