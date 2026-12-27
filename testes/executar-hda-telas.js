/* =====================================================================
   R.A.M.A. — testes das TELAS de Hora de Aventura (os controles reais)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-hda-telas.js

   Abre as janelas de verdade (js/ui.js, js/hda/telas/*) num DOM mínimo,
   clica nos botões que a pessoa clica e, com a janela aberta, muda a
   ficha por fora: a compra com a oferta velha, a edição de objetos e
   encantamentos, a criação guiada. A mudança de fora aqui é SIMULADA (a
   ficha do contexto é trocada, como faz a sincronia); a gravação em duas
   abas passa pela mescla real (js/sync.js). Dados sintéticos.
   ===================================================================== */

import { clicar, escolher, escrever, instalar } from "./dom-minimo.js";

const doc = instalar(globalThis);
for (const c of ["js/config.js", "js/util.js", "js/ui.js", "js/sync.js", "js/hda/catalogo.js", "js/hda/acoes.js", "js/hda/proezas.js", "js/hda/bestiario.js", "js/hda/motor.js", "js/hda/regras.js", "js/hda/mesa.js",
  "js/hda/homebrew-hda.js", "js/hda/telas/hda-comum.js", "js/hda/telas/hda-rolagem.js", "js/hda/telas/hda-painel.js", "js/hda/telas/hda-criar.js", "js/hda/telas/ficha-hda.js"]) {
  try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { console.error(`Falhou ao carregar ${c}: ${e.message}\n${e.stack}`); Deno.exit(1); }
}
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  igual(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, x === y ? "" : `obtido ${x}, esperado ${y}`); },
};
const K = RAMAHdACatalogo, R = RAMAHdA, MS = RAMAHdAMesa, U = RAMAUtil;
const copia = (x) => JSON.parse(JSON.stringify(x));
const avisos = [];
["aviso", "avisoErro", "avisoAtencao", "avisoOk"].forEach((k) => { RAMAUI[k] = (x) => { avisos.push(k + ": " + x); }; });
const espera = () => new Promise((r) => setTimeout(r, 5));

/* ---------------- a ficha e os controles ---------------- */
function heroi(atributos, proezas, extra) {
  const b = R.fichaVazia();
  b.tipo = "heroi"; Object.assign(b.atributos, atributos || {});
  b.proezas = (proezas || []).map((p, i) => Object.assign({ id: "p" + (i + 1), origem: "criacao" }, typeof p === "string" ? { chave: p } : p));
  b.defeito = { tipo: "compulsao", descricao: "Comer doces" };
  b.criacao.concluida = true; b.criacao.beneficiosAplicados = true; b.estado.ph = 5;
  return R.normalizar(Object.assign(b, extra || {}));
}
function contexto(hda, o) {
  let edita = true;
  const c = { ficha: { nome: "Lia", hda, campanhaId: "" }, personagemId: "f" + U.uuid().slice(0, 6), gravacoes: 0, foto: "",
    podeEditar: () => edita, emEdicao: () => true, alterou() { c.gravacoes++; }, atualizar() {}, redesenhar() {}, irParaAba() {}, atualizarTitulo() {}, aba: () => "evolucao",
    perderAcesso() { edita = false; },
    /* Outra janela, a mesa ou outro aparelho: a ficha é outra, nova. */
    porFora(fn) { const b = copia(c.ficha.hda); fn(b); c.ficha = Object.assign({}, c.ficha, { hda: R.normalizar(b) }); } };
  return Object.assign(c, o || {});
}
const janela = () => doc.querySelectorAll(".r-modal").slice(-1)[0] || null;
const botao = (texto, onde) => (onde || janela()).querySelectorAll("button").find((b) => b.textContent.trim() === texto);
const campo = (rotulo, onde) => { const r = (onde || janela()).querySelectorAll(".r-campo").find((c) => c.querySelector("label").textContent.startsWith(rotulo)); return r ? r.entrada : null; };
/* A proeza que entra é um cartão (com o que ela faz); se já há uma
   escolhida, "Trocar" devolve a lista. */
function entra_(chave) {
  const outra = janela().querySelector('[data-foco="compra:trocar"]'); if (outra) clicar(outra);
  const c = janela().querySelectorAll(".hda-opcao-proeza").find((b) => b.dataset.chave === chave); if (!c) throw new Error("a proeza " + chave + " não está na lista"); clicar(c);
}
const oferta = () => janela().querySelector(".hda-oferta").textContent;
async function confirmar(rotulo) { clicar(botao(rotulo)); await espera(); }
function fecharTudo() { doc.querySelectorAll(".r-fundo").forEach((f) => f.remove()); avisos.length = 0; }
const xp = (n) => ({ xp: { lancamentos: [{ id: "x1", valor: n, motivo: "Aventuras" }], compras: [] } });
const acha = (fn) => K.PROEZAS.find(fn);
async function caso(nome, fn) { try { await fn(); } catch (e) { t.ok(nome + " terminou sem exceção", false, e.message + " " + String(e.stack || "").split("\n").slice(1, 4).join(" ")); } fecharTudo(); }
function abrirCompra(ctx, melhoria) { const aba = RAMASecaoHdaEvolucao.aba(ctx); doc.body.appendChild(aba); clicar(aba.querySelector('[data-foco="melhoria:' + melhoria + '"]')); aba.remove(); }
const compras = (ctx) => ctx.ficha.hda.xp.compras;
const saldo = (ctx) => R.saldoXP(ctx.ficha.hda).saldo;
const valor = (ctx, a) => R.atributosDaDefinicao(ctx.ficha.hda)[a];

/* =================================================================== */
t.grupo("P · Comprar: confirmar é confirmar a oferta que se viu");
await caso("P1", async () => {
  const ctx = contexto(heroi({ esperteza: 3 }, [], xp(150)));
  abrirCompra(ctx, "atributo");
  escolher(campo("Atributo"), "esperteza");
  t.ok("P1 a janela oferece Esperteza 3 → 4 por 50, saldo 150 → 100", /50 XP/.test(oferta()) && /150 → 100/.test(oferta()) && /Esperteza 3 → 4/.test(oferta()), oferta());
  ctx.porFora((b) => { b.atributos.esperteza = 4; });
  await confirmar("Confirmar a compra");
  t.igual("P1 mudou por fora: confirmar não registra compra nenhuma", [compras(ctx).length, saldo(ctx), valor(ctx, "esperteza")], [0, 150, 4]);
  t.ok("P1 a janela continua aberta, diz o que mudou e mostra 4 → 5", !!janela() && /Esperteza passou de 3 para 4/.test(oferta()) && /Esperteza 4 → 5/.test(oferta()), oferta());
  t.igual("P1 nada foi mandado gravar", ctx.gravacoes, 0);
  await confirmar("Confirmar a compra");
  t.igual("P1 confirmar a oferta nova: Esperteza 5, saldo 100, uma compra", [valor(ctx, "esperteza"), saldo(ctx), compras(ctx).length, ctx.gravacoes], [5, 100, 1, 1]);
  t.ok("P1 a janela fecha", !janela());
});
await caso("P2", async () => {
  const ctx = contexto(heroi({ esperteza: 3 }, [], xp(150)));
  abrirCompra(ctx, "atributo"); escolher(campo("Atributo"), "esperteza");
  ctx.porFora((b) => { b.diario = "Sessão 2: o Rei Gelado"; b.estado.dano = 1; b.conceito = "Outro"; b.estado.ph = 2; });
  await confirmar("Confirmar a compra");
  t.igual("P2 diário, dano e PH não interferem: compra na primeira", [compras(ctx).length, saldo(ctx), ctx.ficha.hda.diario, ctx.ficha.hda.estado.dano], [1, 100, "Sessão 2: o Rei Gelado", 1]);
});
await caso("P3", async () => {
  const esp = acha((p) => p.especificar && !p.poderosa && p.atributo === "teimosia") || acha((p) => p.especificar && !p.poderosa);
  const ctx = contexto(heroi({ [esp.atributo]: 4 }, [], xp(150)));
  abrirCompra(ctx, "novaProeza"); entra_(esp.chave);
  t.ok("P3 sem especificar, a oferta pede", /Falta especificar/.test(oferta()));
  escrever(campo("Especificação"), "Fogo");
  t.ok("P3 escrever atualiza a oferta na hora, sem aviso de mudança", /Acrescenta/.test(oferta()) && !/mudou/.test(oferta()), oferta());
  await confirmar("Confirmar a compra");
  t.igual("P3 confirma no primeiro clique", [compras(ctx).length, ctx.ficha.hda.proezas.slice(-1)[0].especificacao], [1, "Fogo"]);
});
await caso("P4", async () => {
  const ctx = contexto(heroi({ esperteza: 3 }, [], xp(150)));
  abrirCompra(ctx, "atributo"); escolher(campo("Atributo"), "esperteza");
  ctx.porFora((b) => { b.xp.compras.push({ id: "cpFora", tipo: "atributo", custo: 50, atributo: "esperteza" }); });
  await confirmar("Confirmar a compra");
  t.ok("P4 outra compra por fora: saldo e atributo novos aparecem, nada é comprado", compras(ctx).length === 1 && /saldo passou de 150 para 100/.test(oferta()) && /4 → 5/.test(oferta()), oferta());
  ctx.porFora((b) => { b.xp.lancamentos[0].valor = 60; });
  await confirmar("Confirmar a compra");
  t.ok("P4 o saldo deixou de cobrir: recusa explicada, nada comprado", compras(ctx).length === 1 && /XP insuficiente/.test(oferta()), oferta());
});
await caso("P5", async () => {
  const [sai, entra, outra] = K.PROEZAS.filter((p) => p.atributo === "musculos" && !p.poderosa && !p.especificar);
  const nova = () => { const c = contexto(heroi({ musculos: 5 }, [sai.chave], xp(100))); abrirCompra(c, "trocarProeza"); escolher(campo("Sai"), "p1"); entra_(entra.chave); return c; };
  let ctx = nova();
  ctx.porFora((b) => { b.proezas = b.proezas.filter((p) => p.id !== "p1"); });
  await confirmar("Confirmar a compra");
  t.ok("P5 a proeza que sairia foi tirada: diz qual e não compra", !compras(ctx).length && oferta().includes(sai.nome + ", a proeza que sairia, não vale mais"), oferta());
  fecharTudo(); ctx = nova();
  ctx.porFora((b) => { b.proezas.push({ id: "p9", chave: entra.chave, origem: "manual" }); });
  await confirmar("Confirmar a compra");
  t.ok("P5 a que entraria já entrou por outro caminho: não duplica", !compras(ctx).length && oferta().includes("já ganhou " + entra.nome), oferta());
  fecharTudo(); ctx = nova();
  entra_(outra.chave);
  await confirmar("Confirmar a compra");
  t.ok("P5 trocar de escolha é da pessoa: compra direto, a antiga fica guardada", compras(ctx).length === 1 && ctx.ficha.hda.proezas.find((p) => p.id === "p1").inativa);
});
await caso("P6", async () => {
  const [n1] = K.PROEZAS.filter((p) => p.atributo === "cachola" && !p.poderosa && !p.especificar);
  const ctx = contexto(heroi({ musculos: 5 }, [], xp(200)));
  abrirCompra(ctx, "novoAtributo"); escolher(campo("Atributo"), "cachola"); entra_(n1.chave);
  const ap = janela().querySelector("input[type=checkbox]"); ap.checked = true; ap.dispatchEvent(new Event("change"));
  ctx.porFora((b) => { b.atributos.cachola = 3; });
  await confirmar("Confirmar a compra");
  t.ok("P6 novo atributo que já ganhou destaque: não compra", !compras(ctx).length && /Cachola passou de 2 para 3/.test(oferta()), oferta());
});
await caso("P7", async () => {
  const pod = acha((p) => p.atributo === "musculos" && p.poderosa && !p.especificar), nor = acha((p) => p.atributo === "musculos" && !p.poderosa && p.especificar) || acha((p) => p.especificar && !p.poderosa);
  const ctx = contexto(heroi({ musculos: 5 }, [{ chave: nor.chave, especificacao: "Gelo" }], xp(100)));
  abrirCompra(ctx, "proezaPoderosa"); escolher(campo("Sai"), "p1"); entra_(pod.chave);
  ctx.porFora((b) => { b.proezas[0].especificacao = "Fogo"; });
  await confirmar("Confirmar a compra");
  t.ok("P7 a especificação da proeza que sai mudou: confere de novo", !compras(ctx).length && /era .*Gelo.*agora é .*Fogo/.test(oferta()), oferta());
  await confirmar("Confirmar a compra");
  t.igual("P7 confirmada a oferta nova, uma compra", compras(ctx).length, 1);
});
await caso("P8", async () => {
  const ctx = contexto(heroi({ esperteza: 3 }, [], xp(150)));
  abrirCompra(ctx, "atributo"); escolher(campo("Atributo"), "esperteza");
  const bt = botao("Confirmar a compra"); bt.click(); bt.click(); await espera(); bt.click(); await espera();
  t.igual("P8 clique duplo: uma compra só", [compras(ctx).length, saldo(ctx)], [1, 100]);
});
await caso("P9", async () => {
  const ctx = contexto(heroi({ esperteza: 3 }, [], xp(150)));
  abrirCompra(ctx, "atributo"); escolher(campo("Atributo"), "esperteza");
  ctx.perderAcesso();
  await confirmar("Confirmar a compra");
  t.ok("P9 perdeu o acesso com a janela aberta: nada comprado, nem falso sucesso", !compras(ctx).length && !avisos.some((a) => /avisoOk/.test(a)) && avisos.some((a) => /leitura/.test(a)));
});
await caso("P10", async () => {
  /* A biblioteca Homebrew chega com a janela aberta, e muda depois. */
  const reg = (resumo) => ({ id: "hb1", nome: "Sorte de Pirata", tipo: "habilidade", descricao: resumo, modelo: { sistema: "hda", subtipo: "proeza", def: { atributo: "esperteza", resumo } } });
  let acervo = [reg("Primeira versão")];
  globalThis.RAMAApi = { listarHomebrew: () => Promise.resolve({ ok: true, dados: acervo }) };
  /* Módulo recarregado: a biblioteca ainda não veio, como numa página nova. */
  (0, eval)(await Deno.readTextFile(new URL("../js/hda/homebrew-hda.js", import.meta.url)));
  const ctx = contexto(heroi({ esperteza: 4 }, [], xp(150)));
  abrirCompra(ctx, "novaProeza");
  entra_(acha((p) => p.especificar && !p.poderosa).chave);
  escrever(campo("Especificação"), "Marés");
  await espera();
  t.igual("P10 a biblioteca chegar não apaga o que foi escrito nem acusa mudança", [campo("Especificação").value, /mudou/.test(oferta())], ["Marés", false]);
  const chave = RAMAHdAHomebrew.daBiblioteca("proeza")[0].chave;
  entra_(chave);
  t.ok("P10 a proeza da biblioteca entra na oferta como cópia", /Acrescenta Sorte de Pirata/.test(oferta()), oferta());
  acervo = [reg("Segunda versão, com outro efeito")];
  await RAMAHdAHomebrew.carregarBiblioteca(true);
  await confirmar("Confirmar a compra");
  t.ok("P10 a definição mudou na biblioteca: não compra a versão que ninguém viu", !compras(ctx).length && /mudou na biblioteca Homebrew/.test(oferta()), oferta());
  const nova = RAMAHdAHomebrew.daBiblioteca("proeza")[0].chave;
  entra_(nova);
  await confirmar("Confirmar a compra");
  t.ok("P10 escolhida de novo, entra com a cópia nova", compras(ctx).length === 1 && ctx.ficha.hda.proezasHomebrew[nova].resumo.startsWith("Segunda"));
  delete globalThis.RAMAApi;
});
await caso("P12", async () => {
  /* O redesenho da biblioteca entre o clique e a conferência não pode
     absorver a mudança de fora (defeito achado ao escrever o P1). */
  let soltar; globalThis.RAMAApi = { listarHomebrew: () => new Promise((r) => { soltar = r; }) };
  (0, eval)(await Deno.readTextFile(new URL("../js/hda/homebrew-hda.js", import.meta.url)));
  globalThis.RAMAFichaPainel = { recarregarSeLivre: async () => { soltar({ ok: true, dados: [] }); await espera(); } };
  const ctx = contexto(heroi({ esperteza: 3 }, [], xp(150)));
  abrirCompra(ctx, "atributo"); escolher(campo("Atributo"), "esperteza");
  ctx.porFora((b) => { b.atributos.esperteza = 4; });
  clicar(botao("Confirmar a compra")); await espera(); await espera(); await espera();
  t.ok("P12 a biblioteca chega no meio da confirmação: a oferta velha continua recusada", !compras(ctx).length && /Esperteza passou de 3 para 4/.test(oferta()), oferta());
  delete globalThis.RAMAFichaPainel; delete globalThis.RAMAApi;
});
await caso("P13", async () => {
  /* A pessoa troca a escolha enquanto a confirmação ainda busca a ficha. */
  const ctx = contexto(heroi({ esperteza: 3, musculos: 4 }, [], xp(150)));
  globalThis.RAMAFichaPainel = { recarregarSeLivre: async () => { escolher(campo("Atributo"), "musculos"); } };
  abrirCompra(ctx, "atributo"); escolher(campo("Atributo"), "esperteza");
  await confirmar("Confirmar a compra"); await espera();
  t.igual("P13 trocar a escolha durante a confirmação não compra a outra coisa", compras(ctx).length, 0);
  delete globalThis.RAMAFichaPainel;
});
await caso("P11", async () => {
  /* Antes de confirmar, a ficha nova do servidor chega. */
  const ctx = contexto(heroi({ esperteza: 3 }, [], xp(150)));
  globalThis.RAMAFichaPainel = { recarregarSeLivre: async () => { await espera(); if (valor(ctx, "esperteza") === 3) ctx.porFora((b) => { b.atributos.esperteza = 4; }); return { ok: true, mudou: true }; } };
  abrirCompra(ctx, "atributo"); escolher(campo("Atributo"), "esperteza");
  clicar(botao("Confirmar a compra")); await espera(); await espera(); await espera();
  t.ok("P11 a mudança que ainda não tinha chegado é buscada antes de comprar", !compras(ctx).length && /Esperteza 4 → 5/.test(oferta()), oferta());
  delete globalThis.RAMAFichaPainel;
});

/* =================================================================== */
t.grupo("Q · Editar objetos e encantamentos com a ficha mudando por baixo");
const comItens = () => heroi({ teimosia: 4 }, [{ chave: "mago", especificacao: "Fogo" }], {
  equipamento: [
    { id: "i1", nome: "Elixir", tipo: "pocao", notas: "Guardar", pocao: { nome: "Elixir", nivel: 1, teimosia: 4, efeito: "Cura 1" } },
    { id: "i2", nome: "Corda", tipo: "ferramenta", bonus: 1, acoes: ["escalar"], notas: "" },
  ],
  magia: { escola: "fogo", foco: { nome: "Cajado", disponivel: true }, encantamentos: [{ id: "m1", nome: "Bola de fogo", nivel: 2, efeito: "Dano 2", modificadores: ["area"], notas: "x" }] },
});
const item = (ctx, id) => ctx.ficha.hda.equipamento.find((i) => i.id === id);
function abrirEdicao(ctx, sel) { const aba = RAMASecaoHdaEquipamento.aba(ctx); doc.body.appendChild(aba); clicar(botao("Editar", aba.querySelector(sel))); aba.remove(); }
await caso("Q1", async () => {
  const ctx = contexto(comItens());
  abrirEdicao(ctx, '[data-item="i1"]'); escrever(campo("Notas"), "Só para a luta final");
  ctx.porFora((b) => { b.equipamento[0].pocao.consumida = true; });
  await confirmar("Guardar");
  t.igual("Q1 a nota entra e a poção usada continua usada", [item(ctx, "i1").notas, item(ctx, "i1").pocao.consumida, !!janela()], ["Só para a luta final", true, false]);
  t.ok("Q1 …depois de recarregar também", R.normalizar(copia(ctx.ficha.hda)).equipamento[0].pocao.consumida);
});
await caso("Q2", async () => {
  const ctx = contexto(comItens());
  abrirEdicao(ctx, '[data-encantamento="m1"]'); escrever(campo("Nome"), "Bola de fogo gigante");
  ctx.porFora((b) => { const m = b.magia.encantamentos[0]; m.efeito = "Dano 3 em área"; m.nivel = 3; });
  await confirmar("Guardar");
  const m = ctx.ficha.hda.magia.encantamentos[0];
  t.igual("Q2 nome novo e efeito de fora convivem", [m.nome, m.efeito, m.nivel, m.modificadores, m.notas], ["Bola de fogo gigante", "Dano 3 em área", 3, ["area"], "x"]);
});
await caso("Q3", async () => {
  const ctx = contexto(comItens());
  abrirEdicao(ctx, '[data-item="i2"]'); escrever(campo("Notas"), "Vinte metros"); escrever(campo("Nome"), "Corda élfica");
  ctx.porFora((b) => { b.equipamento[1].notas = "Está gasta"; });
  await confirmar("Guardar");
  t.ok("Q3 o mesmo campo mudou nos dois lados: nada é gravado e os dois textos aparecem", ctx.gravacoes === 0 && /Está gasta/.test(janela().textContent) && /Vinte metros/.test(janela().textContent));
  t.igual("Q3 o que foi escrito continua no campo", campo("Notas").value, "Vinte metros");
  await confirmar("Guardar");
  t.igual("Q3 Guardar de novo sem escolher não passa por cima", ctx.gravacoes, 0);
  clicar(botao("Juntar os dois")); await confirmar("Guardar");
  t.igual("Q3 juntar fica com os dois, e o nome vai junto", [item(ctx, "i2").notas, item(ctx, "i2").nome], ["Está gasta\nVinte metros", "Corda élfica"]);
});
await caso("Q4", async () => {
  for (const [rotulo, esperado] of [["Ficar com o meu", "Minha"], ["Usar o da ficha", "Deles"]]) {
    const ctx = contexto(comItens());
    abrirEdicao(ctx, '[data-item="i2"]'); escrever(campo("Notas"), "Minha");
    ctx.porFora((b) => { b.equipamento[1].notas = "Deles"; });
    await confirmar("Guardar"); clicar(botao(rotulo)); await confirmar("Guardar");
    t.igual("Q4 " + rotulo, [item(ctx, "i2").notas, !!janela()], [esperado, false]);
    fecharTudo();
  }
});
await caso("Q5", async () => {
  const ctx = contexto(comItens());
  abrirEdicao(ctx, '[data-item="i2"]'); escrever(campo("Notas"), "Vinte metros");
  ctx.porFora((b) => { b.equipamento = b.equipamento.filter((i) => i.id !== "i2"); });
  await confirmar("Guardar");
  t.ok("Q5 tirado por fora: avisa, não recria, não fecha e não diz que guardou", ctx.gravacoes === 0 && !item(ctx, "i2") && /saiu da ficha/.test(janela().textContent) && campo("Notas").value === "Vinte metros");
  clicar(botao("Acrescentar como objeto novo"));
  t.ok("Q5 só com o pedido da pessoa ele entra, como outro objeto", ctx.ficha.hda.equipamento.length === 2 && !item(ctx, "i2") && ctx.ficha.hda.equipamento[1].notas === "Vinte metros");
});
await caso("Q6", async () => {
  const ctx = contexto(comItens());
  abrirEdicao(ctx, '[data-encantamento="m1"]'); escrever(campo("Efeito"), "Outro");
  ctx.porFora((b) => { b.magia.encantamentos = []; });
  await confirmar("Guardar");
  t.ok("Q6 encantamento tirado por fora: o mesmo cuidado", ctx.gravacoes === 0 && /saiu da ficha/.test(janela().textContent));
});
await caso("Q7", async () => {
  const ctx = contexto(comItens());
  abrirEdicao(ctx, '[data-item="i2"]');
  const caixa = (nome) => janela().querySelectorAll("label").find((l) => l.textContent === nome).querySelector("input");
  const [a1, a2] = K.ACOES.filter((a) => a.chave !== "escalar");
  const c = caixa(a1.nome); c.checked = true; c.dispatchEvent(new Event("change"));
  ctx.porFora((b) => { b.equipamento[1].acoes = ["escalar", a2.chave]; b.equipamento[1].equipado = false; });
  await confirmar("Guardar");
  t.igual("Q7 as ações dos dois lados se juntam; «em uso» é o da ficha", [item(ctx, "i2").acoes.slice().sort(), item(ctx, "i2").equipado], [["escalar", a1.chave, a2.chave].sort(), false]);
});
await caso("Q8", async () => {
  const ctx = contexto(comItens());
  abrirEdicao(ctx, '[data-item="i2"]'); escrever(campo("Notas"), "Vinte metros"); ctx.perderAcesso();
  await confirmar("Guardar");
  t.ok("Q8 acesso perdido: nada gravado e o texto fica na janela", ctx.gravacoes === 0 && campo("Notas").value === "Vinte metros" && avisos.some((a) => /leitura/.test(a)));
  fecharTudo();
  const c2 = contexto(comItens());
  abrirEdicao(c2, '[data-item="i2"]'); await confirmar("Guardar");
  t.igual("Q8 sem mudança, Guardar só fecha (nenhuma gravação)", [c2.gravacoes, !!janela()], [0, false]);
});

/* =================================================================== */
t.grupo("R · Duas abas pela mescla real (js/sync.js)");
const mesclar = (base, local, servidor) => RAMASync.mesclar({ nome: "Lia", hda: base }, { nome: "Lia", hda: local }, { nome: "Lia", hda: servidor }, RAMASync.ESQUEMA_FICHA);
await caso("R1", () => {
  const base = heroi({ esperteza: 3 }, [], xp(150));
  const compra = (b, id) => R.comprar(b, { tipo: "atributo", atributo: "esperteza" }, id, "eu", "2026-12-21").bloco;
  const m = mesclar(base, compra(base, "cpA"), compra(base, "cpB"));
  t.igual("R1 as duas abas confirmaram 3 → 4 ao mesmo tempo: fica uma compra, 4 e saldo 100", [R.atributosDaDefinicao(m.estado.hda).esperteza, R.saldoXP(m.estado.hda).saldo, m.estado.hda.xp.compras.map((c) => c.id)], [4, 100, ["cpB"]]);
  t.ok("R1 …e a pessoa fica sabendo", m.avisos.some((a) => /Esperteza 3 → 4/.test(a)), JSON.stringify(m.avisos));
  const m2 = mesclar(base, compra(compra(base, "cpA"), "cpA2"), base);
  t.igual("R1 duas compras seguidas nesta aba continuam valendo", [m2.estado.hda.xp.compras.length, m2.avisos.length], [2, 0]);
  const comDiario = copia(base); comDiario.diario = "Sessão 3";
  const m3 = mesclar(base, compra(base, "cpA"), comDiario);
  t.igual("R1 diário do outro lado não derruba a compra", [m3.estado.hda.xp.compras.length, m3.estado.hda.diario, m3.avisos.length], [1, "Sessão 3", 0]);
});
await caso("R2", () => {
  const base = comItens(), local = copia(base), servidor = copia(base);
  local.equipamento[1].notas = "Vinte metros"; servidor.equipamento = servidor.equipamento.filter((i) => i.id !== "i2");
  const m = mesclar(base, R.normalizar(local), R.normalizar(servidor));
  t.ok("R2 editado aqui e tirado lá antes de gravar: volta com aviso, nunca em silêncio", m.estado.hda.equipamento.some((i) => i.id === "i2") && m.avisos.some((a) => /Corda/.test(a) && /tirado em outro aparelho/.test(a)), JSON.stringify(m.avisos));
  const l2 = copia(base), s2 = copia(base); l2.equipamento[0].notas = "Nova"; s2.equipamento[0].pocao.consumida = true;
  const m2 = mesclar(base, R.normalizar(l2), R.normalizar(s2));
  t.igual("R2 nota daqui e poção usada lá: as duas, sem pergunta", [m2.conflitos.length, m2.estado.hda.equipamento[0].notas, m2.estado.hda.equipamento[0].pocao.consumida], [0, "Nova", true]);
});

/* =================================================================== */
t.grupo("S · Criação reaberta: o rascunho não desfaz o que mudou na ficha");
await caso("S1", () => {
  const [a, b2, c] = K.PROEZAS.filter((p) => p.atributo === "musculos" && !p.poderosa && !p.especificar);
  const abertura = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, [a.chave, b2.chave], Object.assign(xp(50), { magia: { foco: { nome: "Varinha", disponivel: true } } }));
  /* Fora: uma compra guarda a p1 e o foco sai da mão. */
  const naFicha = R.comprar(abertura, { tipo: "trocarProeza", proezaAntiga: "p1", proezaNova: c.chave }, "cpT", "eu", "x").bloco;
  naFicha.magia.foco.disponivel = false;
  const rascunho = copia(abertura); rascunho.conceito = "Ladina"; rascunho.magia.foco.nome = "Cajado";
  rascunho.proezas = rascunho.proezas.filter((p) => p.id !== "p2");
  const r = R.aplicarRascunhoDeCriacao(naFicha, rascunho, { inicial: abertura });
  const saida = r.bloco;
  t.ok("S1 a proeza trocada por XP continua guardada (não volta a valer)", !!saida && !!saida.proezas.find((p) => p.id === "p1").inativa && saida.proezas.some((p) => p.compra === "cpT"), r.motivo);
  t.ok("S1 a que o rascunho tirou saiu", saida && !saida.proezas.some((p) => p.id === "p2"));
  t.igual("S1 o foco ganha o nome novo e continua fora da mão", saida && saida.magia.foco, { nome: "Cajado", disponivel: false });
});
await caso("S2", async () => {
  const [a] = K.PROEZAS.filter((p) => p.atributo === "musculos" && !p.poderosa && !p.especificar);
  const ctx = contexto(heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, [a.chave]));
  RAMAHdACriar.reabrir(ctx);
  ctx.ficha.nome = "Lia, a Brava";
  const antes = ctx.ficha.nome;
  ctx.ficha.hda.conceito = "De outra janela";
  clicar(botao("Concluir a criação")); await espera(); await espera();
  t.igual("S2 gravar a criação sem tocar no nome não desfaz o nome novo", [ctx.ficha.nome, ctx.ficha.hda.conceito], [antes, "De outra janela"]);
});

/* =================================================================== */
t.grupo("T · O preparo acompanha a ficha e a poção reservada se explica");
await caso("T1", () => {
  const ctx = contexto(comItens());
  const x = RAMAHdAFicha.mesaDe(ctx), RL = RAMAHdARolagem;
  const s = RL.novoPreparo(x, { ator: "eu", encantamento: ctx.ficha.hda.magia.encantamentos[0] });
  ctx.porFora((b) => { b.magia.encantamentos[0].nivel = 1; b.magia.encantamentos[0].efeito = "Dano 1"; });
  const tela = RL.montarTeste(x, s, {});
  t.ok("T1 o encantamento mudou: o preparo usa o nível de agora e avisa", s.magia.nivel === 1 && s.magia.efeito === "Dano 1" && /mudou na ficha/.test(tela.textContent));
  ctx.porFora((b) => { b.magia.encantamentos = []; });
  RL.montarTeste(x, s, {});
  t.ok("T1 tirado dos guardados: segue como improviso, com o texto", s.encantamento === "" && s.magia.nome === "Bola de fogo");
});

/* Uma mesa de verdade (o motor real), vista por quem controla `quem`. */
const fila = (...f) => () => { if (!f.length) throw new Error("fila de dados vazia"); return f.shift(); };
function mesaCom(partes) {
  const e = MS.estadoVazio(), fichas = {};
  partes.forEach((p) => { fichas[p.id] = p.bloco; e.participantes.push(MS.normalizarParticipante({ id: p.id, tipo: "ficha", fichaId: p.id, nome: p.nome, jogador: true })); });
  const m = { e: MS.normalizar(e), fichas };
  m.op = (o, quem, rolar) => {
    const r = MS.aplicar(m.e, { fichas, agora: "2026-12-22T12:00:00Z" }, o, quem ? { mestre: false, usuario: "jog", controla: [quem] } : { mestre: true, usuario: "mestre" }, rolar || fila());
    if (!r.ok) throw new Error(o.tipo + ": " + r.motivo);
    m.e = r.estado; return r;
  };
  m.visao = (quem) => ({ estado: () => m.e, bloco: (pid) => fichas[pid], pode: (pid) => !quem || pid === quem, mestre: !quem, operar: async () => ({ ok: true }), redesenhar() {}, contexto: () => ({ fichas, agora: "x" }) });
  return m;
}
await caso("T2", () => {
  const m = mesaCom([{ id: "a", nome: "Flora", bloco: heroi({ confusao: 2 }) }, { id: "d", nome: "Tibo", bloco: heroi({ confusao: 4 }, ["contra-ataque"]) }]), RL = RAMAHdARolagem;
  m.op({ tipo: "iniciarResolucao", resolucaoId: "ca", ator: "a", acao: "atacar", alvos: ["d"] }, "a");
  m.op({ tipo: "rolarResolucao", resolucao: "ca" }, "a", fila(4, 1));
  m.op({ tipo: "travar", resolucao: "ca" }, "a");
  const reagir = RL.quemAge(MS.resolucao(m.e, "ca"), m.visao("d"));
  t.ok("T2 quem é atacado fica sabendo que precisa reagir", reagir.minha && reagir.reacao, JSON.stringify(reagir));
  m.op({ tipo: "reagir", resolucao: "ca", alvo: "d" }, "d", fila(6, 6, 4, 1));
  m.op({ tipo: "travarReacao", resolucao: "ca", alvo: "d" }, "d");
  const q = RL.quemAge(MS.resolucao(m.e, "ca"), m.visao("d"));
  t.ok("T2 defendeu com sobra: o contra-ataque é anunciado a quem defendeu, como opcional", q.minha && q.livre && /Tibo .*contra-atacar Flora/.test(q.texto), JSON.stringify(q));
  t.ok("T2 …e quem atacou segue na vez dele de aplicar, sem a oferta", !RL.quemAge(MS.resolucao(m.e, "ca"), m.visao("a")).livre);
  m.op({ tipo: "acaoGratuita", fonte: "contra-ataque", resolucao: "ca", alvo: "d", resolucaoId: "cb" }, "d");
  const usado = RL.quemAge(MS.resolucao(m.e, "ca"), m.visao("d"));
  t.ok("T2 usado, não é anunciado outra vez", !usado || !usado.livre, JSON.stringify(usado));
});
await caso("T3", async () => {
  /* A sincronia parte de "nenhuma marca": a primeira resposta relê. */
  let opcoes = null, leituras = 0;
  const guardados = [globalThis.RAMAApi, globalThis.RAMASincronia];
  globalThis.RAMAApi = { lerHda: async () => { leituras++; return { ok: true, dados: { rev: leituras, estado: MS.estadoVazio(), fichas: {}, mestre: false, controla: ["f1"] } }; }, sincronizarCampanha: async () => ({ ok: true, dados: { marcas: {} } }) };
  globalThis.RAMASincronia = { INTERVALO_ATIVO: 8000, criar(o) { opcoes = o; return { iniciar() {}, parar() {}, buscando: () => () => {}, acompanhar() {} }; } };
  try {
    const ctx = contexto(heroi({}), {}); ctx.ficha.campanhaId = "camp-t3";
    await RAMAHdAJogo.carregar(ctx, true);
    t.igual("T3 a sincronia começa sem marcas: o que mudou entre abrir e a primeira pergunta é relido", [!!opcoes, opcoes && opcoes.marcas], [true, {}]);
    await opcoes.aoMudar(["hda"]);
    t.igual("T3 …e a mudança da mesa pede a leitura", leituras, 2);
    RAMAHdAJogo.parar();
  } finally { [globalThis.RAMAApi, globalThis.RAMASincronia] = guardados; }
});
await caso("T4", () => {
  const PN = RAMAHdAPainel, RL = RAMAHdARolagem, ctx = contexto(comItens()), x = RAMAHdAFicha.mesaDe(ctx);
  const poc = { acao: "cozinhar", atributo: "teimosia", preparaPocao: { nome: "Brasa", nivel: 2, efeito: "Esquenta" } };
  const s = RL.novoPreparo(x, Object.assign({ ator: "eu" }, PN.repetirTeste(poc, "aventura")));
  t.igual("T4 «Testar de novo» no preparo de poção abre a mesma poção", [s.prepara, s.pocaoNova], [true, { nome: "Brasa", nivel: 2, efeito: "Esquenta" }]);
  const s2 = RL.novoPreparo(x, Object.assign({ ator: "eu" }, PN.repetirTeste({ acao: "conjurar", atributo: "teimosia", magia: { nome: "Luz", nivel: 0, efeito: "Ilumina" } }, "aventura")));
  t.igual("T4 …e no encantamento improvisado, o mesmo encantamento", [s2.acao, s2.magia, s2.encantamento], ["conjurar", { nome: "Luz", nivel: 0, efeito: "Ilumina" }, ""]);
  const s3 = RL.novoPreparo(x, Object.assign({ ator: "eu" }, PN.repetirTeste({ acao: "conjurar", atributo: "teimosia", magia: { nome: "Elixir", nivel: 1 }, pocao: { item: "i1" } }, "aventura")));
  t.igual("T4 a poção bebida já foi gasta: não volta escolhida", [s3.pocao, s3.magia.nome], ["", ""]);
});
await caso("T5", () => {
  const txt = RAMAHdARolagem.resultadoTexto;
  const f = (n, m, dif, reacao) => txt(RAMAHdAMotor.resolver({ normais: n, magnificos: m }, dif, reacao));
  t.igual("T5 empatar é falhar, e a frase diz a conta", f(1, 1, 2), "Falha: 2 sucessos não passam da dificuldade 2");
  t.igual("T5 um só, no singular", f(1, 0, 2), "Falha: 1 sucesso não passa da dificuldade 2");
  t.igual("T5 nenhum", f(0, 0, 0), "Falha: nenhum sucesso");
  t.igual("T5 defendido", f(1, 0, 0, { normais: 1, magnificos: 1 }), "Defendido: 1 sucesso não passa da reação 2");
  t.igual("T5 sucesso sem dificuldade: só o que saiu", f(2, 0, 0), "Sucesso: 2 normais");
  t.igual("T5 sucesso com dificuldade: a sobra", f(2, 1, 1), "Sucesso: 1 normal e 1 magnífico, já descontada a dificuldade 1");
});
await caso("T6", () => {
  const RL = RAMAHdARolagem, m = mesaCom([{ id: "a", nome: "Flora", bloco: heroi({ musculos: 4 }) }, { id: "d", nome: "Tibo", bloco: heroi({}) }]);
  m.op({ tipo: "configurarMesa", config: { areas: "controlado" } });
  const preparo = (quem, acao) => { const x = m.visao(quem), s = RL.novoPreparo(x, { ator: "a", acao }); return [x, s, RL.montarTeste(x, s, {})]; };
  let [x, s, tela] = preparo("a", "lancar");
  t.ok("T6 áreas controladas: a dificuldade espera o alvo (sai das áreas)", /Escolha o alvo/.test(tela.textContent), tela.textContent.slice(0, 200));
  t.ok("T6 jogador não vê o controle do mestre", !/Dita pelo mestre/.test(tela.textContent));
  [x, s, tela] = preparo("", "lancar");
  t.ok("T6 o mestre escolhe: pelas áreas ou dita por ele", /Pelas áreas/.test(tela.textContent) && /Dita pelo mestre/.test(tela.textContent));
});
await caso("T7", () => {
  const ctx = contexto(comItens());
  const x = RAMAHdAFicha.mesaDe(ctx);
  t.ok("T7 poção livre antes do teste", !MS.pocaoDisponivel(x.estado(), ctx.ficha.hda, "i1").emUso);
  const r = MS.aplicar(x.estado(), { fichas: { eu: ctx.ficha.hda }, agora: "x" }, { tipo: "iniciarResolucao", resolucaoId: "rp", ator: "eu", acao: "conjurar", pocao: "i1" }, { mestre: true, usuario: "eu" }, fila());
  t.ok("T7 o teste com a poção começa", r.ok, r.motivo);
  if (r.ok) t.ok("T7 …e a poção passa a constar como reservada por ele", !!MS.pocaoDisponivel(r.estado, ctx.ficha.hda, "i1").emUso);
});

/* =================================================================== */
t.grupo("V · A experiência da ficha: um lugar para cada decisão, escolhas que se explicam");
/* A tela inteira da ficha, na aba que `ctx.aba` disser. */
const noCorpo = (no) => { doc.body.appendChild(no); return no; };
await caso("V1", () => {
  t.igual("V1 o XP se lê inteiro", [0, 2, 50, 150, 999, 1250, 10000].map(RAMAHdATela.numero), ["0", "2", "50", "150", "999", "1.250", "10.000"]);
});
await caso("V2", async () => {
  const ctx = contexto(comItens(), { aba: () => "geral" });
  await RAMAHdAJogo.operar(ctx, { tipo: "iniciarResolucao", resolucaoId: "rp", ator: "eu", acao: "conjurar", pocao: "i1" });
  const x = RAMAHdAFicha.mesaDe(ctx), RL = RAMAHdARolagem;
  const tela = RL.montarTeste(x, RL.novoPreparo(x, { ator: "eu", acao: "conjurar", atributo: "teimosia" }), {});
  const chip = tela.querySelectorAll("button").find((b) => /^Elixir/.test(b.textContent.trim()));
  t.ok("V2 a poção em uso aparece antes da escolha, desligada e com o motivo", !!chip && chip.disabled && /reservada em Conjurar/.test(chip.textContent), chip && chip.textContent);
  const fita = (aba) => { ctx.aba = () => aba; const b = RAMASecaoHda.blocoSuperior(ctx), f = b.querySelector(".hda-fita"); return f ? f.textContent : ""; };
  const st = RAMAHdAPainel.estadoDe(ctx); st.etapa = "resolucao"; st.resolucaoId = "rp"; st.origem = "aventura";
  t.igual("V2 o painel da Aventura já mostra o teste: a faixa não o repete", fita("geral"), "");
  t.ok("V2 em outra aba, a faixa do topo o traz", /Conjurar/.test(fita("proezas")), fita("proezas"));
  st.etapa = "inicio"; st.resolucaoId = "";
  t.ok("V2 recolhido na própria Aventura, ele também volta pela faixa", /Conjurar/.test(fita("geral")), fita("geral"));
});
await caso("V3", () => {
  const ctx = contexto(heroi({ esperteza: 4, cachola: 3 }, ["pontaria"], xp(150)));
  abrirCompra(ctx, "novaProeza");
  const busca = campo("Buscar"), cartoes = () => janela().querySelectorAll(".hda-opcao-proeza"), antes = cartoes().length;
  t.ok("V3 cada proeza diz o que faz", cartoes().every((c) => c.querySelector(".hda-opcao-proeza__resumo").textContent.length > 8));
  t.igual("V3 os atributos em destaque vêm primeiro, do maior ao menor", janela().querySelectorAll(".hda-seletor__grupo").slice(0, 2).map((g) => g.getAttribute("aria-label")), ["Esperteza", "Cachola"]);
  t.ok("V3 os outros ficam recolhidos e avisam do mestre", /precisa do mestre/.test(janela().querySelector(".hda-seletor__outros summary").textContent));
  const minha = cartoes().find((c) => c.dataset.chave === "pontaria");
  t.ok("V3 a que já está na ficha aparece desligada", minha.disabled && /Já está na ficha/.test(minha.textContent));
  escrever(busca, "engenh");
  t.ok("V3 digitar filtra a lista sem trocar o campo (o cursor fica)", campo("Buscar") === busca && busca.value === "engenh" && cartoes().length > 0 && cartoes().length < antes, [antes, cartoes().length].join(" → "));
  escrever(busca, "zzzz"); t.ok("V3 busca sem resultado se explica", /Nenhuma proeza com "zzzz"/.test(janela().textContent)); escrever(busca, "");
  entra_("engenhoso");
  t.ok("V3 a escolhida resume a lista e a oferta", !cartoes().length && /Engenhoso/.test(janela().querySelector(".hda-escolhida").textContent) && /150 → 120/.test(oferta()), oferta());
  t.igual("V3 o foco segue para a escolhida", doc.activeElement.dataset.foco, "compra:trocar");
});
await caso("V4", async () => {
  const ctx = contexto(heroi({}, []), { aba: () => "geral" });
  ctx.ficha.hda.estado.dano = 1; ctx.ficha.hda.estado.estados = [{ id: "e1", chave: "assustado", duracao: { tipo: "cena" } }]; ctx.ficha.hda = R.normalizar(ctx.ficha.hda);
  const aba = noCorpo(RAMASecaoHda.aba(ctx));
  clicar(botao("Fim da cena", aba)); await espera();
  t.ok("V4 encerrar a cena diz antes o que muda", !!janela() && /A saúde vai de 3 para 4/.test(janela().textContent) && /Acaba o estado Assustado/.test(janela().textContent), janela() && janela().textContent);
  t.igual("V4 …e ver não muda nada", [ctx.ficha.hda.estado.dano, ctx.ficha.hda.estado.estados.length, ctx.gravacoes], [1, 1, 0]);
  await confirmar("Encerrar a cena");
  t.igual("V4 confirmado, vale o que foi dito", [ctx.ficha.hda.estado.dano, ctx.ficha.hda.estado.estados.length, !!janela()], [0, 0, false]);
  aba.remove(); const outra = noCorpo(RAMASecaoHda.aba(ctx)); clicar(botao("Fim da cena", outra)); await espera();
  t.ok("V4 sem nada a perder, um toque basta", !janela()); outra.remove();
});
await caso("V5", () => {
  const RL = RAMAHdARolagem, m = mesaCom([{ id: "a", nome: "Flora", bloco: heroi({ confusao: 2 }) }, { id: "d", nome: "Tibo", bloco: heroi({ confusao: 4 }) }]);
  m.op({ tipo: "iniciarResolucao", resolucaoId: "at", ator: "a", acao: "atacar", alvos: ["d"] }, "a");
  m.op({ tipo: "rolarResolucao", resolucao: "at" }, "a", fila(4, 1)); m.op({ tipo: "travar", resolucao: "at" }, "a");
  const antes = RL.painel(MS.resolucao(m.e, "at"), m.visao("d"), {}).textContent;
  t.ok("V5 quem é atacado lê uma pergunta, com quem e o quê", /Flora · Atacar: como Tibo reage\?/.test(antes), antes.slice(0, 160));
  m.op({ tipo: "reagir", resolucao: "at", alvo: "d" }, "d", fila(6, 6, 4, 1)); m.op({ tipo: "travarReacao", resolucao: "at", alvo: "d" }, "d");
  const tom = (quem) => { const q = RL.painel(MS.resolucao(m.e, "at"), m.visao(quem), {}).querySelector(".hda-resultado"); return [/Defendido/.test(q.textContent), q.classList.contains("hda-resultado--ok"), q.classList.contains("hda-resultado--falha")]; };
  t.igual("V5 defender-se é boa notícia para quem se defendeu", tom("d"), [true, true, false]);
  t.igual("V5 …e falha para quem atacou", tom("a"), [true, false, true]);
});
await caso("V6", async () => {
  RAMAHdACriar.abrir({ campanhas: [] }); await espera();
  const etapa = () => janela().querySelector("#hda-etapa-titulo").textContent, ficha = (n) => janela().querySelectorAll("button").find((b) => (b.getAttribute("aria-label") || "").startsWith(n));
  escrever(campo("Nome"), "Pipa"); clicar(botao("Continuar"));
  t.igual("V6 continuar leva aos atributos", etapa(), "Atributos");
  ["Teimosia", "Cachola", "Jeitinho"].forEach((n) => clicar(ficha(n)));
  t.igual("V6 três toques distribuem 5, 4 e 3, nesta ordem", ["Teimosia", "Cachola", "Jeitinho"].map((n) => ficha(n).getAttribute("aria-label").slice(0, n.length + 6)), ["Teimosia, em 5", "Cachola, em 4", "Jeitinho, em 3"]);
  t.ok("V6 a trilha diz o que está pronto", /Quem é \(pronta\)/.test(janela().textContent + janela().querySelectorAll(".hda-trilha__ir").map((b) => b.getAttribute("aria-label")).join(" ")));
  clicar(botao("Continuar")); clicar(ficha("+ Proeza de Jeitinho") || botao("+ Proeza de Jeitinho"));
  const cartoes = janela().querySelectorAll(".hda-opcao-proeza"), poderosa = cartoes.find((c) => /poderosa/.test(c.textContent));
  t.ok("V6 a poderosa que não cabe nos espaços avisa antes", poderosa.disabled && /Precisa de 2 espaços livres/.test(poderosa.textContent), poderosa.textContent);
});
await caso("V7", async () => {
  (0, eval)(await Deno.readTextFile(new URL("../js/sistemas.js", import.meta.url)));
  const f = RAMASistemas.de("hda").ficha, abas = f.abas;
  t.igual("V7 a identidade é declarada pelo sistema, num lugar só", [f.apresentacao, f.rolagemLivre, f.topoSegueAba, typeof globalThis[f.apresentacao].classeTema], ["RAMAHdATela", "propria", true, "function"]);
  t.igual("V7 as seis abas são texto, como nos outros sistemas, e as compridas têm nome curto", [abas.length, abas.filter((a) => a.icone).length, abas.filter((a) => a.rotulo.length > 9 && !a.curto).length], [6, 0, 0]);
  /* A arte vem do livro (testes/preparar-arte-hda.py): cada atributo tem
     emblema e marca, e cada estado do livro tem a cena da carta. */
  const existe = (p) => { try { return Deno.statSync(new URL("../assets/hda/" + p, import.meta.url)).isFile; } catch { return false; } };
  t.igual("V7 a arte de cada atributo e de cada estado do livro existe", [
    RAMAHdAMotor.ATRIBUTOS.filter((a) => !existe("emblemas/" + a + ".svg") || !existe("glifos/" + a + ".svg")),
    RAMAHdACatalogo.ESTADOS.filter((e) => !existe("estados/" + e.chave + ".webp")).map((e) => e.chave),
    ["ficha/nuvem.svg", "ficha/jake.svg", "ficha/bmo.svg", "ficha/biscoito.svg", "ficha/divisoria.webp", "ficha/escudo.svg", "ficha/logo.webp"].filter((p) => !existe(p)),
  ], [[], [], []]);
});

await caso("V8", async () => {
  /* As duas apresentações: a mesma ficha; na comum, nenhuma arte da série
     além do crédito. */
  const b = heroi({ teimosia: 4 }, ["mago"], { equipamento: [{ id: "m1", nome: "Mapa", tipo: "narrativo", disponivel: true, equipado: true }] });
  b.estado.estados = [{ id: "e1", chave: "assustado", duracao: { tipo: "turnos", restante: 2 } }];
  const raiz = doc.documentElement, ctx = contexto(R.normalizar(b), { emEdicao: () => false, aba: () => "geral" });
  const partes = () => ["RAMASecaoHda", "RAMASecaoHdaProezas", "RAMASecaoHdaEquipamento", "RAMASecaoHdaPersonagem", "RAMASecaoHdaEvolucao"].map((s) => globalThis[s].aba(ctx)).concat([RAMASecaoHda.blocoSuperior(ctx)]);
  const imagens = () => partes().flatMap((p) => p.querySelectorAll("img")).map((i) => String(i.src || i.getAttribute("src")).split("assets/hda/")[1]).filter(Boolean);
  const textos = () => partes().map((p) => p.textContent);
  const tema = imagens(), antes = textos();
  t.ok("V8 com a identidade: emblema do atributo, cena do estado e retrato em nuvem", ["emblemas/teimosia.svg", "estados/assustado.webp", "ficha/nuvem.svg"].every((x) => tema.includes(x)), tema.join(" "));
  t.ok("V8 a arte é decorativa: quem ouve recebe o texto ao lado", partes().flatMap((p) => p.querySelectorAll("img")).filter((i) => !/logo/.test(i.src || i.getAttribute("src"))).every((i) => i.getAttribute("aria-hidden") === "true"));
  t.ok("V8 um objeto só narrativo em uso não diz que conta nos testes", !/Contam nos testes/.test(RAMASecaoHdaEquipamento.aba(ctx).textContent));
  raiz.setAttribute("data-hda-apresentacao", "rama");
  try {
    t.igual("V8 na apresentação comum só fica o logotipo do crédito", [...new Set(imagens())], ["ficha/logo.webp"]);
    t.igual("V8 …com os mesmos textos e a classe do site", [JSON.stringify(textos()) === JSON.stringify(antes), RAMAHdATela.classeTema()], [true, "hda-rama"]);
  } finally { raiz.removeAttribute("data-hda-apresentacao"); }
  t.igual("V8 estado que não é do livro não tem cena", [RAMAHdATela.cena("inventado-pela-mesa"), !!RAMAHdATela.cena("assustado")], [null, true]);
});

/* =================================================================== */
t.grupo("W · Quem recebe: a tela pergunta antes, mostra depois e nunca escolhe sozinha");
/* A visão de uma conta que opera de verdade (o motor real, os dados da
   fila): clicar na tela muda a mesa e as fichas, como no servidor. */
function conta(m, quem) {
  let n = 0;
  const x = m.visao(quem);
  return Object.assign(x, { dados: [], operadas: [], operar: async (o) => {
    x.operadas.push(o);
    const r = MS.aplicar(m.e, { fichas: m.fichas, agora: "2026-12-22T12:00:00Z" }, o, quem ? { mestre: false, usuario: "jog", controla: [quem] } : { mestre: true, usuario: "mestre" }, () => { if (!x.dados.length) throw new Error("fila de dados vazia"); return x.dados.shift(); });
    if (!r.ok) return r;
    m.e = r.estado;
    const opId = "w" + (quem || "m") + (++n), d = MS.distribuirEfeitos(m.e, r.efeitos, { opId, agora: "x" });
    Object.keys(d.porFicha).forEach((f) => { m.fichas[f] = MS.aplicarEfeitos(m.fichas[f], d.porFicha[f], { opId, agora: "x" }).bloco; });
    return r;
  } });
}
const RLg = () => RAMAHdARolagem, porTexto = (tela, re) => tela.querySelectorAll("button").find((b) => re.test(b.textContent.trim()));
const dupla = (a, d) => mesaCom([{ id: "a", nome: "Flora", bloco: a }, { id: "d", nome: "Tibo", bloco: d || heroi({}) }]);
await caso("W1", async () => {
  const m = dupla(heroi({ confusao: 2 })), x = conta(m, "a"), s = RLg().novoPreparo(x, { ator: "a", acao: "atacar" });
  let tela = RLg().montarTeste(x, s, {});
  const rolar = () => tela.querySelector('[data-foco="preparo:rolar"]');
  t.ok("W1 atacar pergunta quem, e só rola depois da resposta", rolar().disabled && !!tela.querySelector('[data-foco="preparo:alvo:d"]') && !!tela.querySelector('[data-foco="preparo:alvo:mesa"]') && !tela.querySelector('[data-foco="preparo:alvo:a"]'), tela.textContent.slice(0, 300));
  t.ok("W1 …e diz o que falta", /para resolver na mesa|resolver na mesa/i.test(tela.querySelector(".hda-preparo__falta").textContent), tela.querySelector(".hda-preparo__falta").textContent);
  clicar(tela.querySelector('[data-foco="preparo:alvo:mesa"]'));
  tela = RLg().montarTeste(x, s, {});
  t.ok("W1 «Resolver na mesa» libera a rolagem e avisa que nenhuma ficha entra na conta", !rolar().disabled && /Nenhuma ficha entra na conta/.test(tela.textContent));
  x.dados = [6, 5]; clicar(rolar()); await espera(); await espera();
  const r = () => m.e.resolucoes[0]; await x.operar({ tipo: "travar", resolucao: r().id });
  tela = RLg().painel(r(), x, {});
  t.ok("W1 rolado sem ninguém: a tela explica e oferece escolher quem recebe", /Ninguém desta mesa foi escolhido/.test(tela.textContent) && !!porTexto(tela, /^Escolher quem recebe$/));
  const est = () => m.fichas.a.estado.estados.map((e) => e.chave).join();
  clicar(tela.querySelectorAll(".hda-mag").find((l) => /aturdido.*1 turno|1 turno.*aturdido/i.test(l.textContent) || /por 1 turno/i.test(l.textContent)).querySelector("button"));
  tela = RLg().painel(r(), x, {});
  const escolhe = tela.querySelectorAll(".hda-mag__escolha button").find((c) => /^Aturdido$/.test(c.textContent.trim()));
  if (escolhe) { clicar(escolhe); tela = RLg().painel(r(), x, {}); }
  t.ok("W1 a prévia diz que é para resolver na mesa, e não cita quem atacou", /Para resolver na mesa/.test(tela.querySelector(".hda-previa").textContent) && !/Flora/.test(tela.querySelector(".hda-previa").textContent), tela.querySelector(".hda-previa").textContent);
  const ap = porTexto(tela, /^(Aplicar|Concluir)/); clicar(ap); await espera();
  t.igual("W1 aplicado pelo botão: Flora continua inteira", [r().estado, m.fichas.a.estado.dano, est()], ["aplicada", 0, ""]);
  t.ok("W1 …numa operação só, com o magnífico junto", x.operadas.filter((o) => o.tipo === "alocar").length === 0 && x.operadas.slice(-1)[0].magnificos.length === 1, JSON.stringify(x.operadas.slice(-1)[0]));
  t.ok("W1 …e o resultado guarda o que ficou para a mesa", /Para resolver na mesa/.test(RLg().painel(r(), x, {}).textContent));
});
await caso("W2", async () => {
  const m = dupla(heroi({ cachola: 4 }), heroi({})); m.fichas.d.estado.dano = 2; m.fichas.d = R.normalizar(m.fichas.d);
  const x = Object.assign(conta(m, "a"), { bloco: (pid) => pid === "a" ? m.fichas.a : null }), s = RLg().novoPreparo(x, { ator: "a", acao: "curar" });
  let tela = RLg().montarTeste(x, s, {});
  t.ok("W2 curar deixa escolher entre você, outra pessoa e a mesa", ["a", "d", "mesa"].every((k) => tela.querySelector('[data-foco="preparo:alvo:' + k + '"]')) && /Em mim/.test(tela.textContent), tela.textContent.slice(0, 400));
  clicar(tela.querySelector('[data-foco="preparo:alvo:d"]'));
  t.igual("W2 marcar Tibo não marca mais ninguém", [s.alvos, s.destino], [["d"], ""]);
  tela = RLg().montarTeste(x, s, {});
  t.ok("W2 a ficha dele não está à vista: a tela diz do que a dificuldade depende, sem inventar", /Depende da saúde de Tibo agora/.test(tela.textContent) && s.difSugerida === null, tela.textContent.slice(0, 700));
  const doMestre = m.visao(""), sm = RLg().novoPreparo(doMestre, { ator: "a", acao: "curar" }); sm.alvos = ["d"];
  const marcada = () => { const tt = RLg().montarTeste(doMestre, sm, {}); return [sm.difSugerida, tt.querySelectorAll('[data-foco^="preparo:dif:"]').length > 0, /Tibo tem 2 níveis de saúde agora/.test(tt.textContent)]; };
  t.igual("W2 com a ficha à vista, a dificuldade já vem marcada pela saúde dele (2 níveis: dificuldade 1, p. 103)", [marcada()[0], marcada()[2]], [1, true]);
  /* O que a mesa mostra dos outros também conta: a saúde, sem a ficha. */
  const mostra = (dano) => Object.assign({}, x, { resumo: (pid) => pid === "d" ? { tamanho: "medio", saude: { capacidade: 4, dano } } : null });
  const sv = RLg().novoPreparo(mostra(3), { ator: "a", acao: "curar" }); sv.alvos = ["d"];
  t.ok("W2 a saúde que a mesa mostra marca a dificuldade, mesmo sem a ficha (1 nível: dificuldade 2)", /Tibo tem 1 nível de saúde agora/.test(RLg().montarTeste(mostra(3), sv, {}).textContent) && sv.difSugerida === 2);
  await x.operar({ tipo: "iniciarResolucao", resolucaoId: "cv", ator: "a", acao: "curar", alvos: ["d"] }); await x.operar({ tipo: "rolarResolucao", resolucao: "cv", faces: [5, 5, 5, 5] }); await x.operar({ tipo: "travar", resolucao: "cv" });
  const previa = (dano) => { const y = mostra(dano); y.contexto = () => ({ fichas: { a: m.fichas.a }, agora: "x" }); return RLg().painel(MS.resolucao(m.e, "cv"), y, {}).querySelector(".hda-previa").textContent; };
  t.ok("W2 …e a prévia de quem cura outra pessoa diz a saúde de agora, ou que não há o que recuperar", /recupera 1 nível de saúde \(saúde 2 → 3 de 4\)/.test(previa(2)) && /Estimativa/.test(previa(2)) && /saúde completa \(4 de 4\): não há nada a recuperar/.test(previa(0)) && !/recupera 1/.test(previa(0)), previa(2) + " | " + previa(0));
  /* Tibo sai da cena antes de rolar. */
  m.op({ tipo: "editarParticipante", participante: "d", dados: { ativo: false } });
  tela = RLg().montarTeste(x, s, {});
  t.ok("W2 quem estava marcado saiu: a tela diz, não troca por você e espera outra escolha", !s.alvos.length && /Tibo saiu da cena/.test(tela.textContent) && /Diga quem recebe, ou deixe para resolver na mesa/.test(tela.textContent) && !s.alvos.includes("a"), tela.textContent.slice(0, 500));
});
await caso("W3", async () => {
  const m = dupla(heroi({})), x = conta(m, "a");
  await x.operar({ tipo: "iniciarResolucao", resolucaoId: "z", ator: "a", acao: "saltar", circunstancia: -5 });
  const r = () => MS.resolucao(m.e, "z"), diz = () => RLg().quemAge(r(), x).texto;
  const antes = diz(), botoes = () => RLg().painel(r(), x, {}).querySelectorAll("button").map((b) => b.textContent.trim());
  t.ok("W3 zero dados: antes de rolar, a tela diz e não pede para rolar dados", /sem dados/.test(antes) && !/role os dados/.test(antes) && botoes().some((b) => /^Seguir/.test(b)), antes + " | " + botoes().join(" / "));
  const ponto = (id) => RLg().painel(MS.resolucao(m.e, id), x, {}).querySelector('[data-foco="res:' + id + ':ph"]');
  await x.operar({ tipo: "iniciarResolucao", resolucaoId: "z2", ator: "a", acao: "saltar", circunstancia: -3 });
  t.ok("W3 o +2 por ponto de Herói só se oferece quando traria algum dado; senão, diz por quê", ponto("z").disabled && /Nem com \+2 sobra/.test(ponto("z").textContent) && !ponto("z2").disabled && !/Nem com/.test(ponto("z2").textContent), ponto("z").textContent + " | " + ponto("z2").textContent);
  await x.operar({ tipo: "rolarResolucao", resolucao: "z" });
  t.ok("W3 depois, nada de repetir nem converter", !/repita|converta|confirme/.test(diz()) && !botoes().some((b) => /Repetir|Converter|Confirmar os dados/.test(b)) && botoes().includes("Seguir para o resultado"), diz() + " | " + botoes().join(" / "));
  await x.operar({ tipo: "travar", resolucao: "z" });
  t.ok("W3 o motivo da falha é dito uma vez só", !/Nenhum dado sobrou nesta jogada/.test(RLg().painel(r(), x, {}).textContent));
  t.igual("W3 …e o mestre, que só acompanha, lê o mesmo", RLg().oQueFalta(r(), m.visao("")), "não deu certo, falta concluir");
  t.ok("W3 no resultado: não pede para escolher magníficos nem para aplicar", /conclua/.test(diz()) && botoes().includes("Concluir o teste"), diz() + " | " + botoes().join(" / "));
});
await caso("W4", async () => {
  const frase = async (ph, faces, extra) => { const b = heroi({ musculos: 3 }, [], extra); b.estado.ph = ph; const m = dupla(b), x = conta(m, "a"); await x.operar({ tipo: "iniciarResolucao", resolucaoId: "z", ator: "a", acao: "saltar" }); x.dados = faces; await x.operar({ tipo: "rolarResolucao", resolucao: "z" }); const r = MS.resolucao(m.e, "z"), p = RLg().painel(r, x, {}); return [RLg().quemAge(r, x).texto, p.querySelectorAll("button").map((b2) => b2.textContent.trim()).filter((z) => /Converter/.test(z)).length, r]; };
  t.igual("W4 com pontos de Herói e um 6: repetir, converter ou confirmar", (await frase(3, [6, 4, 1])).slice(0, 2), ["Sua vez: repita, converta ou confirme os dados.", 1]);
  t.igual("W4 sem 6: não fala em converter", (await frase(3, [5, 4, 1])).slice(0, 2), ["Sua vez: repita ou confirme os dados.", 0]);
  t.igual("W4 sem pontos de Herói: não fala em repetir", (await frase(0, [6, 4, 1])).slice(0, 2), ["Sua vez: converta ou confirme os dados.", 1]);
  t.igual("W4 sem 6 e sem pontos: só confirmar", (await frase(0, [5, 4, 1])).slice(0, 2), ["Sua vez: confirme os dados.", 0]);
});
await caso("W5", async () => {
  const m = dupla(heroi({ cachola: 4 }), heroi({})), x = conta(m, "a");
  await x.operar({ tipo: "iniciarResolucao", resolucaoId: "z", ator: "a", acao: "curar", alvos: ["d"] }); x.dados = [6, 5, 1, 1]; await x.operar({ tipo: "rolarResolucao", resolucao: "z" }); await x.operar({ tipo: "travar", resolucao: "z" });
  let p = RLg().painel(MS.resolucao(m.e, "z"), x, {});
  t.ok("W5 curar quem está inteiro: a prévia explica", /Tibo.*já está com a saúde completa/.test(p.querySelector(".hda-previa").textContent), p.querySelector(".hda-previa").textContent);
  m.fichas.d.estado.dano = 3; m.fichas.d = R.normalizar(m.fichas.d);
  p = RLg().painel(MS.resolucao(m.e, "z"), x, {});
  t.ok("W5 a saúde mudou: a prévia aberta já mostra a conta nova", /recupera 1 nível de saúde \(saúde 1 → 2 de 4\)/.test(p.querySelector(".hda-previa").textContent), p.querySelector(".hda-previa").textContent);
  /* E se mudar entre o que a tela mostrou e o clique, o servidor recusa. */
  const clique = porTexto(p, /^Aplicar/); m.fichas.d.estado.dano = 0; m.fichas.d = R.normalizar(m.fichas.d);
  clicar(clique); await espera();
  t.igual("W5 …e o que mudou entre a prévia e o clique não passa batido", [MS.resolucao(m.e, "z").estado, avisos.some((a) => /mudou/.test(a))], ["resolvida", true]);
});
await caso("W6", async () => {
  const m = dupla(heroi({ confusao: 4 }), heroi({ esperteza: 4 }, ["olfato-agucado"])), x = conta(m, "a"), y = conta(m, "d");
  await x.operar({ tipo: "iniciarResolucao", resolucaoId: "z", ator: "a", acao: "espreitar", alvos: ["d"] }); x.dados = [6, 5, 1]; const n = MS.resolucao(m.e, "z").reserva.dados; while (x.dados.length < n) x.dados.push(1); x.dados.length = n;
  await x.operar({ tipo: "rolarResolucao", resolucao: "z" }); await x.operar({ tipo: "travar", resolucao: "z" });
  let p = RLg().painel(MS.resolucao(m.e, "z"), y, {});
  const cond = p.querySelectorAll("button").find((b) => /olfato ajuda/.test(b.textContent));
  t.ok("W6 a reação mostra a condição da proeza e quantos dados vai rolar", !!cond && !!porTexto(p, /^Reagir com 4 dados$/), p.textContent);
  clicar(cond); p = RLg().painel(MS.resolucao(m.e, "z"), y, {});
  y.dados = [6, 2, 1, 1, 1]; clicar(porTexto(p, /^Reagir com 5 dados$/)); await espera();
  p = RLg().painel(MS.resolucao(m.e, "z"), y, {});
  t.ok("W6 marcada, vai junto; depois dá para repetir um dado da reação com 1 PH", MS.resolucao(m.e, "z").alvos[0].reacao.rolagem.dados.length === 5 && !!porTexto(p, /^Repetir os marcados · 1 PH$/));
  t.ok("W6 quem espreita vê que falta a decisão do outro, e não uma ordem para ele", /Esperando/.test(RLg().quemAge(MS.resolucao(m.e, "z"), x).texto));
});
await caso("W10", async () => {
  /* As etapas vazias: sem nada a decidir, a jogada anda sozinha. */
  const joga = async (acao, o) => {
    o = o || {}; const a = o.a || heroi({}); if (o.ph != null) a.estado.ph = o.ph;
    const m = dupla(a, o.d), x = conta(m, o.quem === undefined ? "a" : o.quem), s = RLg().novoPreparo(x, { ator: "a", acao });
    s.circunstancia = o.circ || 0; if (o.alvo) { s.alvos = ["d"]; s.destino = ""; } else if (o.mesa) s.destino = "mesa";
    x.dados = (o.dados || []).slice();
    if (o.antes) o.antes(s);
    const tela = RLg().montarTeste(x, s, { fica: o.fica !== false });
    clicar(tela.querySelector('[data-foco="preparo:rolar"]')); await espera(); await espera(); await espera();
    return { m, x, tela, r: m.e.resolucoes[0] };
  };
  const z = await joga("atacar", { circ: -5, alvo: true });
  t.igual("W10 zero dados que nem o ponto salva: um clique e está concluído, sem pedir reação", [z.r.estado, z.r.alvos[0].reacao.motivo, z.m.fichas.d.estado.dano, z.m.fichas.a.estado.ph], ["aplicada", "o teste já tinha falhado", 0, 5]);
  t.ok("W10 …e antes do clique a tela explicou a falha", /Sem nenhum dado na reserva, a ação falha\. Nem \+2 dados/.test(z.tela.textContent) && /^Seguir com a falha$/.test(z.tela.querySelector('[data-foco="preparo:rolar"]').textContent.trim()), z.tela.textContent);
  t.ok("W10 …e o resultado diz por quê", /reserva ficou sem dados/.test(RLg().painel(z.r, z.x, {}).textContent));
  const salva = async (liga) => joga("lancar", { circ: -3, mesa: true, dados: [4], antes: (s) => { s.circunstancia = -3; s.ph = liga; } });
  const semPonto = await salva(false), comPonto = await salva(true);
  t.ok("W10 zero dados que o ponto salva: a oferta fica ao lado do botão, fora dos ajustes", !semPonto.tela.querySelector(".hda-ajustes [data-foco='preparo:ph']") && !!semPonto.tela.querySelector('[data-foco="preparo:ph"]') && /Um ponto de Herói traz 1 dado/.test(semPonto.tela.textContent), semPonto.tela.textContent);
  t.igual("W10 …gasto, o dado rola e o ponto sai uma vez só", [comPonto.r.rolagem.dados.length, comPonto.m.fichas.a.estado.ph], [1, 4]);
  const comFalha = K.ACOES.find((a) => a.falha && a.falha.dano).chave, queda = await joga(comFalha, { circ: -9, mesa: true });
  t.ok("W10 a falha com consequência própria para para confirmar, e a tela fala em aplicar", queda.r.estado === "resolvida" && RLg().quemAge(queda.r, queda.x).texto === "Sua vez: não deu certo; confira e aplique." && /falta aplicar/.test(RLg().painel(queda.r, queda.x, {}).textContent) && !!porTexto(RLg().painel(queda.r, queda.x, {}), /^Aplicar$/) && /A consequência da falha você confere/.test(queda.tela.textContent), RLg().painel(queda.r, queda.x, {}).textContent);
  const tranquilo = await joga("atacar", { ph: 0, alvo: true, dados: [4, 1] });
  t.igual("W10 sem 6 e sem pontos, os dados não pedem confirmação: já falta a reação", [tranquilo.r.estado, RLg().quemAge(tranquilo.r, tranquilo.x).texto], ["reacoes", "Esperando a reação de Tibo."]);
  t.igual("W10 com pontos, a chance de repetir continua", (await joga("atacar", { alvo: true, dados: [4, 1] })).r.estado, "rolada");
  t.igual("W10 com um 6, a chance de converter continua", (await joga("atacar", { ph: 0, alvo: true, dados: [6, 1] })).r.estado, "rolada");
  t.igual("W10 falhou contra quem tem Contra-ataque: a reação ainda se pergunta (p. 35)", (await joga("atacar", { ph: 0, alvo: true, dados: [1, 1], d: heroi({ confusao: 3 }, ["contra-ataque"]) })).r.estado, "reacoes");
  t.igual("W10 numa tela que não fica (a janela de teste), a falha espera ser vista", (await joga("atacar", { circ: -5, alvo: true, fica: false })).r.estado, "resolvida");
  const furia = await joga("atacar", { ph: 0, alvo: true, dados: [1, 1], a: heroi({}, ["birrento"]) });
  t.igual("W10 Birrento tem o que decidir na falha: não se conclui sozinho", furia.r.estado, "resolvida");
  /* Repetir com ponto de Herói vale uma vez por turno (p. 79). */
  const rep = await joga("atacar", { alvo: true, dados: [4, 1, 6, 4, 1] });
  await rep.x.operar({ tipo: "repetir", resolucao: rep.r.id, dados: [rep.r.rolagem.dados[1].id], v: rep.r.v, seguir: true });
  const r2 = rep.m.e.resolucoes[0];
  t.ok("W10 repetiu e saiu um 6: falta decidir, mas não se oferece outra repetição", r2.estado === "rolada" && RLg().quemAge(r2, rep.x).texto === "Sua vez: converta ou confirme os dados.", r2.estado + " " + RLg().quemAge(r2, rep.x).texto);
  t.ok("W10 …e o botão diz por quê", /Já houve uma repetição/.test(porTexto(RLg().painel(r2, rep.x, {}), /^Repetir/).title || porTexto(RLg().painel(r2, rep.x, {}), /^Repetir/).getAttribute("title") || RLg().painel(r2, rep.x, {}).innerHTML || ""), "");
});
await caso("W11", async () => {
  /* Reagir sem dados. */
  const d = heroi({}); d.estado.ph = 0; d.estado.estados = [{ id: "e1", chave: "assustado", duracao: { tipo: "cena" }, intensidade: 5 }];
  const m = dupla(heroi({ confusao: 3 }), R.normalizar(d)), x = conta(m, "a"), y = conta(m, "d");
  await x.operar({ tipo: "iniciarResolucao", resolucaoId: "z", ator: "a", acao: "atacar", alvos: ["d"] }); x.dados = [5, 4, 4]; await x.operar({ tipo: "rolarResolucao", resolucao: "z" }); await x.operar({ tipo: "travar", resolucao: "z", seguir: true });
  const r = () => MS.resolucao(m.e, "z"); m.fichas.d.atributos = Object.assign({}, m.fichas.d.atributos);
  const reserva = MS.reservaDaReacao(m.e, m.fichas.d, r(), {}).reserva.dados;
  y.dados = [1, 1, 1, 1].slice(0, Math.max(0, reserva)); y.dados = y.dados.map((_, i) => i ? 1 : 4);
  await y.operar({ tipo: "reagir", resolucao: "z", alvo: "d", seguir: true });
  t.igual("W11 reagir sem 6 e sem pontos: a reação se confirma sozinha e o teste se resolve", [r().alvos[0].reacao.estado, r().estado], ["travada", "resolvida"]);
});
await caso("W12", async () => {
  /* Dados de verdade contra um Rebelde (p. 55). */
  const m = dupla(heroi({ lingua: 3 }), heroi({}, ["rebelde"])), x = conta(m, "a"), pedidos = [];
  const acao = ["convencer", "ordenar", "mentir", "intimidar", "seduzir"].find((k) => MS.acaoDe(k));
  await x.operar({ tipo: "iniciarResolucao", resolucaoId: "z", ator: "a", acao, alvos: ["d"] });
  const n = MS.resolucao(m.e, "z").reserva.dados;
  await x.operar({ tipo: "rolarResolucao", resolucao: "z", faces: Array(n).fill(4), seguir: true });
  const antigo = RAMAUI.pedirTexto; RAMAUI.pedirTexto = async (o) => { pedidos.push(o.titulo + " " + o.rotulo); return Array(n).fill(5).join(" "); };
  try { clicar(porTexto(RLg().painel(MS.resolucao(m.e, "z"), x, {}), /^Confirmar os dados$/)); for (let i = 0; i < 6; i++) await espera(); } finally { RAMAUI.pedirTexto = antigo; }
  t.ok("W12 Rebelde com dados à mão: a tela pergunta as faces repetidas em vez de travar", pedidos.length === 1 && /Tibo/.test(pedidos[0]) && MS.resolucao(m.e, "z").estado === "reacoes" && (MS.resolucao(m.e, "z").alvos[0].rebelde || { faces: [] }).faces.length === n, JSON.stringify([acao, pedidos, MS.resolucao(m.e, "z").estado]));
});
await caso("W13", async () => {
  /* A mesma língua do começo ao fim, para quem joga e para quem mestra. */
  const m = dupla(heroi({ confusao: 3 }), heroi({})), x = conta(m, "a"), gm = Object.assign(conta(m, ""), { mestre: true, deJogador: () => true });
  await x.operar({ tipo: "iniciarResolucao", resolucaoId: "z", ator: "a", acao: "atacar", alvos: [] });
  const r = () => MS.resolucao(m.e, "z"), selo = (y) => RLg().painel(r(), y, {}).querySelector(".hda-selo-estado").textContent;
  t.igual("W13 o mestre lê de quem é a vez, não uma ordem para ele", RLg().quemAge(r(), gm).texto, "Com Flora: falta rolar os dados. Você também pode conduzir.");
  x.dados = [4, 4, 4]; await x.operar({ tipo: "rolarResolucao", resolucao: "z" }); await x.operar({ tipo: "travar", resolucao: "z", seguir: true });
  const p = RLg().painel(r(), x, {});
  t.igual("W13 sucesso só narrativo: selo, frase, título da prévia e botão dizem concluir", [selo(x), RLg().quemAge(r(), x).texto, p.querySelector(".hda-previa__titulo").textContent, !!porTexto(p, /^Concluir o teste$/)], ["falta concluir", "Sua vez: confira e conclua.", "Ao concluir", true]);
  t.igual("W13 …e o mestre lê o mesmo verbo", RLg().quemAge(r(), gm).texto, "Com Flora: falta concluir. Você também pode conduzir.");
  t.igual("W13 quem só assiste sabe quem falta", RLg().quemAge(r(), m.visao("d")).texto, "Esperando Flora concluir o teste.");
  /* O que quem age paga vem marcado como custo. */
  const mago = heroi({ teimosia: 4 }, ["mago"]); mago.magia.escola = K.ESCOLAS[0].chave; mago.equipamento = [{ id: "f", nome: "Varinha", tipo: "foco", foco: true, disponivel: true, equipado: true }];
  const mm = dupla(R.normalizar(mago)), xm = conta(mm, "a");
  const ini = await xm.operar({ tipo: "iniciarResolucao", resolucaoId: "g", ator: "a", acao: "conjurar", alvos: [], magia: { nome: "Bolha", nivel: 2, efeito: "" } });
  if (!ini.ok) { t.ok("W13 a magia começou", false, ini.motivo); return; }
  xm.dados = [4, 4, 4, 4]; await xm.operar({ tipo: "rolarResolucao", resolucao: "g" }); await xm.operar({ tipo: "travar", resolucao: "g" });
  const pv = RLg().painel(MS.resolucao(mm.e, "g"), xm, {}).querySelector(".hda-previa");
  t.ok("W13 o custo de quem conjura vem marcado, com antes e depois", pv.querySelectorAll(".hda-recebe__etiqueta").some((z) => z.textContent === "custo") && /saúde 4 → 2 de 4/.test(pv.textContent), pv.textContent);
});
await caso("W7", () => {
  const cour = { id: "i7", nome: "Couraça", tipo: "armadura", disponivel: true, equipado: true, efeitos: [{ tipo: "saude", valor: 1 }] };
  const ctx = contexto(heroi({}, [], { equipamento: [cour, { id: "i8", nome: "Mapa", tipo: "narrativo", disponivel: true, equipado: true }], estado: Object.assign(R.fichaVazia().estado, { ph: 3, dano: 2 }) }));
  const it = (id) => ctx.ficha.hda.equipamento.find((i) => i.id === (id || "i7")), cap = () => R.capacidade(ctx.ficha.hda).total;
  const clica = (re, id) => { const aba = noCorpo(RAMASecaoHdaEquipamento.aba(ctx)); const b = aba.querySelector('[data-item="' + (id || "i7") + '"]').querySelectorAll("button").find((z) => re.test(z.textContent)); if (!b) throw new Error("sem botão " + re); clicar(b); aba.remove(); };
  const onde = (id) => { const aba = RAMASecaoHdaEquipamento.aba(ctx), g = aba.querySelector('[data-item="' + (id || "i7") + '"]'); let no = g; while (no && !(no.querySelector && no.querySelector("h3"))) no = no.parentNode; return no ? no.querySelector("h3").textContent : ""; };
  const passos = [[cap(), onde()]];
  clica(/^Ficou para trás$/); passos.push([cap(), onde()]);
  clica(/^Está de volta$/); passos.push([cap(), onde()]);
  clica(/^Pôr em uso$/); passos.push([cap(), onde()]);
  t.igual("W7 ficou para trás → está de volta → pôr em uso: a saúde só volta no último passo", passos.map((p) => p[0]), [5, 4, 4, 5]);
  t.ok("W7 …e o objeto aparece onde a tela diz", /uso/i.test(passos[0][1]) && /mochila/i.test(passos[2][1]) && /uso/i.test(passos[3][1]) && passos[1][1] !== passos[2][1], JSON.stringify(passos));
  t.ok("W7 o aviso diz que a saúde máxima mudou e que o dano é o mesmo", ctx.ficha.hda.estado.dano === 2 && avisos.some((a) => /Saúde máxima: 5 → 4\. O dano marcado continua o mesmo/.test(a)), JSON.stringify(avisos));
  clica(/^Guardar$/, "i8"); t.igual("W7 um objeto narrativo também se guarda", [it("i8").equipado, it("i8").disponivel], [false, true]);
});
await caso("W8", () => {
  const b = heroi({ musculos: 4 }, [], { equipamento: [{ id: "i9", nome: "Corda", tipo: "temporario", disponivel: true, equipado: true, proeza: "valente", expira: { tipo: "cena" } }] });
  const ctx = contexto(R.normalizar(b)), aba = RAMASecaoHdaEquipamento.aba(ctx), txt = aba.querySelector('[data-item="i9"]').textContent;
  t.ok("W8 o objeto diz a proeza que dá e quando vale", /Dá a proeza Valente/.test(txt) && /até o fim da cena/.test(txt), txt);
  const p = heroi({ musculos: 4 }, [{ chave: "valente", origem: "temporaria", expira: { tipo: "cena", usos: 1 } }]), c2 = contexto(R.normalizar(p)), ab2 = noCorpo(RAMASecaoHdaProezas.aba(c2));
  t.ok("W8 a proeza imitada diz quantos usos tem", /1 uso nesta cena/.test(ab2.textContent), ab2.textContent.slice(0, 300));
  clicar(botao("Usei uma vez", ab2)); ab2.remove();
  t.igual("W8 …e usada, ela sai da ficha", c2.ficha.hda.proezas.length, 0);
});

await caso("W14", async () => {
  /* Conjurar não é "sem reação": o mestre decide a de quem não quiser ser afetado (p. 87). */
  const fonte = await Deno.readTextFile(new URL("../js/hda/telas/hda-rolagem.js", import.meta.url)), painel = await Deno.readTextFile(new URL("../js/hda/telas/hda-painel.js", import.meta.url));
  t.ok("W14 Conjurar diz que quem não quiser o efeito reage", /s\.acao === "conjurar" \? \(s\.pocao \? "" : "quem não quiser o efeito reage"\)/.test(fonte) && /o mestre decide a reação de quem não quiser o efeito/.test(painel));
  /* O tutorial destaca o atributo que existe na tela de hoje. */
  const tut = await Deno.readTextFile(new URL("../js/ajuda/tutoriais-sistemas.js", import.meta.url)), ficha = await Deno.readTextFile(new URL("../js/hda/telas/ficha-hda.js", import.meta.url));
  t.ok("W14 o alvo do tutorial existe na ficha", /\$\("\.hda-atributo-jogo--destaque"\)/.test(tut) && /hda-atributo-jogo--destaque/.test(ficha));
  /* No celular, o aviso passageiro não pode ficar sobre "Rolar" e "Aplicar". */
  const css = await Deno.readTextFile(new URL("../css/hda-ficha.css", import.meta.url));
  t.ok("W14 no celular os avisos vão para o alto só em Hora de Aventura", /body:has\(\.ficha\[data-sistema="hda"\], \.hda-mesa\) \.r-avisos \{ bottom: auto; top:/.test(css));
});

console.log(`\n${FORTE}${passaram} passaram, ${falharam} falharam${FIM}`);
if (falharam) Deno.exit(1);
