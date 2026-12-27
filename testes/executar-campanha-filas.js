/* =====================================================================
   R.A.M.A. — testes: as filas de uma campanha, quando a resposta se perde
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-campanha-filas.js
       deno run --allow-read testes/executar-campanha-filas.js --servico-avancado

   As rolagens que sobem para o histórico, os ajustes rápidos do painel da
   mesa, o combate e as condições aplicadas por ele: a tela de verdade contra o
   backend de verdade, no Apps Script simulado. Cada caso roda nas duas
   direções — o pedido não chegou, ou chegou e a resposta se perdeu —, com outra
   pessoa mexendo na mesma coisa no meio, e olha o que ficou gravado e o que
   saiu. Uma repetição não põe um valor antigo por cima de um mais novo, não
   muda de campanha nem de conta, e não refaz o que outra pessoa desfez.

   Com --backend=<pasta> e --site=<pasta>, roda contra o código de outra pasta:
   é como se vê um defeito antes da correção. Dados sintéticos.
   ===================================================================== */

import { t, A, B, C, linhasDe, fotografar, restaurar, PRONTO } from "./biblioteca-cenario.js";
import { bom, conta, novaMesa, oid, semExecucao } from "./campanha-cenario.js";
import { abrirCampanha, respira } from "./campanha-pagina.js";
import { pagina } from "./biblioteca-cliente.js";
import { clicar, Evento, No } from "./dom-minimo.js";

/* O CustomEvent do Deno tem `target` só de leitura; o DOM mínimo escreve nele. */
globalThis.CustomEvent = class extends Evento { constructor(x, o) { super(x, o); this.detail = o && o.detail; } };

restaurar(PRONTO);
const DOIS_LADOS = [["cortar", "não chegou"], ["perder", "chegou, e a resposta se perdeu"]];
const quem = { [A.id]: "ana", [B.id]: "beto", [C.id]: "caio" };
const tentar = async (nome, fn) => { try { await fn(); } catch (e) { t.ok(nome + ": o roteiro foi até o fim", false, String(e && e.stack || e).slice(0, 400)); } };
/* Tudo o que cada página avisou, com o que já saiu da tela. */
const ditos = [], inserir = No.prototype.insertBefore;
No.prototype.insertBefore = function (n, ref) {
  if (/\br-aviso\b/.test(n.className || "")) { let raiz = this; while (raiz.parentNode) raiz = raiz.parentNode; ditos.push([raiz, n.querySelector(".r-aviso__texto").textContent]); }
  return inserir.call(this, n, ref);
};
const avisos = (p, que) => ditos.filter((x) => p.G.document.body.parentNode.parentNode === x[0]).map((x) => x[1]).filter((x) => !que || que.test(x));
const janela = (p) => p.G.document.body.querySelectorAll(".r-modal").pop() || null;
const naJanela = async (p, que) => { const b = janela(p).querySelectorAll("button").find((x) => que.test(x.getAttribute("aria-label") || "") || que.test(x.textContent.trim())); if (!b) throw new Error("sem " + que + " na janela: " + janela(p).textContent.slice(0, 200)); if (b.onclick && !b.disabled) b.onclick(); else clicar(b); await respira(25); };
const noPainel = (p, tag, que) => p.G.document.body.querySelectorAll(tag).find((x) => que.test(x.getAttribute("aria-label") || ""));
const pronta = () => { semExecucao(); return fotografar(); };

/* ---------- o cenário ---------- */

const um = novaMesa(A, "Mesa Um"), dois = novaMesa(A, "Mesa Dois"), ponte = novaMesa(A, "Mesa da Ponte", { sistema: "ordem" });
for (const m of [um, dois, ponte]) bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C, "mestre")] }));
const daMesa = { [um]: "Mesa Um", [dois]: "Mesa Dois", [ponte]: "Mesa da Ponte" };
const bento = bom(B({ acao: "criar_personagem", dados: { nome: "Bento", tipoFicha: "universal", atributos: [], status: [{ id: "vida", nome: "Vida", atual: 20, maximo: 20 }, { id: "pe", nome: "Esforço", atual: 5, maximo: 5 }] } })).dados.id;
const lerFicha = (id) => bom(B({ acao: "ler_personagem", personagemId: id }));
const vincular = (F, m, id, vai) => bom(F({ acao: "vincular_personagem", campanhaId: m, personagemId: id, vincular: vai !== false }));
const ondeEsta = (id) => daMesa[linhasDe("PERSONAGENS").find((l) => l.id === id).campanhaId] || "";
vincular(B, um, bento);
const CENARIO = pronta();

/* =====================================================================
   ROLAGENS
   ===================================================================== */

const rolagens = () => linhasDe("CAMPANHA_ROLAGENS").map((l) => [l.nome, daMesa[l.campanhaId], quem[l.autorUserId], l.visibilidade].join(" · "));
/* O histórico de uma página, com o transporte de verdade. */
async function mesaDeRolagem(F, m, ficha, oculta) {
  restaurar(CENARIO);
  if (oculta) esconder(true);
  const p = await pagina(F, ["historico"], { telas: true }), H = p.historico = p.G.RAMAHistorico;
  H.configurar({ campanhaId: m, personagemId: ficha, oculta: oculta ? () => true : undefined });
  p.rolar = (nome) => H.registrar({ total: 19, rolagens: [12], expressao: "1d20+7" }, { nome, tipo: "pericia" });
  p.enviados = () => p.rede.corpos.filter((c) => c.acao === "registrar_rolagem");
  return p;
}
const esconder = (sim) => bom(C({ acao: "salvar_campanha", campanhaId: um, dados: { rolagensMestreOcultas: sim } }));
const DO_HISTORICO = /histórico da campanha/;

t.grupo("Rolagens: cada uma é da campanha, da conta e da visibilidade de quando aconteceu");
for (const [modo, comoFoi] of DOIS_LADOS) await tentar("ficha que troca de mesa", async () => {
  const p = await mesaDeRolagem(B, um, bento);
  p.rede[modo].registrar_rolagem = 1; p.rolar("Força"); await respira(20);
  vincular(B, dois, bento); p.historico.configurar({ campanhaId: dois, personagemId: bento });
  await respira(250);
  t.igual("a ficha troca de mesa com a rolagem pendente (" + comoFoi + "): nada na outra", rolagens(), modo === "cortar" ? [] : ["Força · Mesa Um · beto · publica"]);
  t.ok("  todo envio foi para a mesa em que se rolou", p.enviados().length === 2 && p.enviados().every((c) => c.campanhaId === um));
  t.igual("  a que não tem mais como entrar sai da fila, com um aviso só", [p.historico.pendentes(), avisos(p, DO_HISTORICO).length], [0, 1]);
  p.rolar("Luta"); await respira(40);
  t.ok("  e a próxima entra na mesa nova", rolagens().includes("Luta · Mesa Dois · beto · publica"), rolagens().join(" | "));
});
await tentar("ficha fora da campanha", async () => {
  const p = await mesaDeRolagem(B, um, bento);
  p.rede.cortar.registrar_rolagem = 1; p.rolar("Força"); p.rolar("Luta"); await respira(20);
  vincular(B, um, bento, false); p.historico.configurar({ campanhaId: null, personagemId: bento }); await respira(300);
  t.igual("a ficha sai da campanha com duas pendentes: nenhuma entra", [rolagens(), p.historico.pendentes()], [[], 0]);
  t.ok("  um aviso para as duas, dizendo por quê", avisos(p, /^.*2 rolagens podem não ter entrado no histórico.*não pode registrar nela/).length === 1 && avisos(p).length === 1, avisos(p).join(" | "));
});
await tentar("campanha excluída", async () => {
  const p = await mesaDeRolagem(B, um, bento);
  p.rede.cortar.registrar_rolagem = 1; p.rolar("Força"); await respira(20);
  bom(A({ acao: "excluir_campanha", campanhaId: um })); await respira(250);
  t.igual("a campanha é excluída com a rolagem pendente: nada volta", [linhasDe("CAMPANHA_ROLAGENS").length, p.historico.pendentes(), avisos(p, DO_HISTORICO).length], [0, 0, 1]);
});
await tentar("exclusão à espera", async () => {
  restaurar(CENARIO); const p = await abrirCampanha(A, um, { aba: "Configurações" }), excluir = async () => { await p.clicar(/^Excluir campanha$/); await p.naJanela(/^Excluir$/); await respira(60); }, espera = () => p.botoes().some((b) => /Tentar/.test(b));
  p.rede.cortar.registrar_rolagem = 2; p.G.RAMAHistorico.registrar({ total: 19, rolagens: [12] }, { nome: "Luta", tipo: "ataque" }); await respira(20);
  p.rede.cortar.excluir_campanha = 1; await excluir(); const havia = espera(); await respira(500);
  t.ok("uma rolagem presa que a fila reenvia não tira o aviso de repetir a exclusão da campanha", havia && espera() && rolagens().length === 1, havia + " " + espera() + " " + rolagens().length);
  p.G.RAMAHistorico.registrar({ total: 7, rolagens: [2] }, { nome: "Fuga", tipo: "pericia" }); await respira(40);
  t.ok("  quem rola de novo continua na campanha: aí ele sai", !espera() && linhasDe("CAMPANHAS").some((l) => l.id === um));
});
await tentar("tirado da campanha", async () => {
  const p = await mesaDeRolagem(B, um, null);
  p.rede.cortar.registrar_rolagem = 1; p.rolar("Força"); await respira(20);
  bom(A({ acao: "salvar_participantes", campanhaId: um, membros: [conta(C, "mestre")] })); await respira(250);
  t.igual("quem rolou é tirado da campanha antes de a rolagem chegar: ela não entra", [rolagens(), p.historico.pendentes(), avisos(p, DO_HISTORICO).length], [[], 0, 1]);
});
for (const F of [A, C]) await tentar("outra conta", async () => {
  const p = await mesaDeRolagem(B, um, bento);
  p.rede.cortar.registrar_rolagem = 1; p.rolar("Força"); await respira(20);
  p.rede.conta = F; await respira(250);
  t.igual("a conta de " + quem[F.id] + " entra no navegador com uma rolagem de beto pendente: ela não entra em nome de ninguém", rolagens(), []);
  t.igual("  e o aviso diz isso, uma vez", avisos(p, /outra conta entrou neste navegador/).length, 1);
});
await tentar("escondida", async () => {
  const p = await mesaDeRolagem(A, um, null, true);
  p.rede.cortar.registrar_rolagem = 1; p.rolar("Furtividade do vulto"); await respira(20);
  esconder(false); await respira(250);
  t.igual("a rolagem que o mestre fez escondida continua escondida, se a campanha deixou de esconder antes de ela chegar", rolagens(), ["Furtividade do vulto · Mesa Um · ana · oculta"]);
  t.igual("  e o jogador não a recebe", bom(B({ acao: "listar_rolagens", campanhaId: um })).dados.rolagens.length, 0);
  t.ok("  o registro não guarda o pedido de esconder", !("oculta" in JSON.parse(linhasDe("CAMPANHA_ROLAGENS")[0].dadosJson)));
  p.historico.configurar({ campanhaId: um, personagemId: null, oculta: () => false }); p.rolar("Luta do vulto"); await respira(40);
  t.ok("  a seguinte já sai à vista", rolagens().includes("Luta do vulto · Mesa Um · ana · publica"));
  p.rede.cortar.registrar_rolagem = 1; p.rolar("Percepção do vulto"); await respira(20); esconder(true); await respira(250);
  t.ok("  e a que chega com a campanha já escondendo entra escondida", rolagens().includes("Percepção do vulto · Mesa Um · ana · oculta"));
});
await tentar("escondida, sem ser mais mestre", async () => {
  const p = await mesaDeRolagem(C, um, null, true);
  p.rede.cortar.registrar_rolagem = 1; p.rolar("Furtividade do vulto"); await respira(20);
  bom(A({ acao: "salvar_participantes", campanhaId: um, membros: [conta(B), conta(C)] })); await respira(250);
  t.igual("a escondida de quem deixou de ser mestre não vira pública: não entra", [rolagens(), avisos(p, DO_HISTORICO).length], [[], 1]);
  t.igual("um jogador não esconde a própria rolagem", B({ acao: "registrar_rolagem", campanhaId: um, rolagemId: oid("rol"), dados: { total: 1, oculta: true } }).erro, "sem_permissao");
});
await tentar("escondida na página", async () => {
  restaurar(CENARIO); esconder(true);
  const p = await abrirCampanha(A, um, { aba: "Combate" });
  p.G.RAMAHistorico.registrar({ total: 19, rolagens: [12] }, { nome: "Vulto: Luta", tipo: "ataque" }); await respira(30);
  t.ok("na página da campanha, a rolagem do mestre leva se estava escondida", p.enviados("registrar_rolagem").length === 1 && p.enviados("registrar_rolagem")[0].dados.oculta === true);
});
await tentar("rolagem livre", async () => {
  const livre = async (oculta) => { restaurar(CENARIO); if (oculta) esconder(true); return abrirCampanha(A, um, { aba: "Rolagens", modulos: ["paginas/ficha-rolagens"] }); };
  let p = await livre(true); esconder(false);
  t.ok("a “Rolagem livre” diz que está em modo oculto", /não chegará aos jogadores/.test(p.texto())); await p.clicar(/^Rolar$/); await respira(40);
  t.igual("  e com outro mestre mudando isso no meio, ela não chega a eles", rolagens(), ["Rolagem livre · Mesa Um · ana · oculta"]);
  for (const [modo, comoFoi] of DOIS_LADOS) {
    p = await livre(); p.rede[modo].registrar_rolagem = 4; await p.clicar(/^Rolar$/); await respira(60);
    t.igual("a “Rolagem livre” sem resposta (" + comoFoi + "): nada diz que ela ficou de fora", avisos(p, /não entrou no histórico/).length, 0);
    p.rede[modo].registrar_rolagem = 0; await respira(400);
    t.igual("  e ela entra, uma vez só, com o id de sempre", [rolagens(), new Set(p.enviados("registrar_rolagem").map((c) => c.rolagemId)).size], [["Rolagem livre · Mesa Um · ana · publica"], 1]);
    t.ok("  e aparece na lista desta página", /1d20/.test(p.casca.querySelectorAll(".rolagem-linha").map((x) => x.textContent).join(" ")));
  }
});
await tentar("controle", async () => {
  const p = await mesaDeRolagem(B, um, bento);
  p.rede.cortar.registrar_rolagem = 2; p.rede.perder.registrar_rolagem = 1; p.rolar("Força"); await respira(1300);
  t.igual("dois cortes e uma resposta perdida: uma linha, com um id só, e nenhum aviso", [rolagens(), new Set(p.enviados().map((c) => c.rolagemId)).size, p.enviados().length, avisos(p).length], [["Força · Mesa Um · beto · publica"], 1, 4, 0]);
});
await tentar("recebidas", async () => {
  restaurar(CENARIO);
  for (let i = 0; i < 3; i++) bom(B({ acao: "registrar_rolagem", campanhaId: um, rolagemId: oid("rol"), personagemId: bento, nome: "Força", dados: { total: 7 + i } }));
  const p = await abrirCampanha(A, um, { aba: "Rolagens", modulos: ["paginas/ficha-rolagens"] });
  bom(B({ acao: "registrar_rolagem", campanhaId: um, rolagemId: oid("rol"), personagemId: bento, nome: "Força", dados: { total: 11 } })); await p.sincronizar(); await respira(40);
  t.igual("as rolagens recebidas não são registradas de novo", [p.enviados("registrar_rolagem").length, rolagens().length], [0, 4]);
});

/* =====================================================================
   AJUSTES RÁPIDOS DO PAINEL
   ===================================================================== */

const valores = () => { const r = lerFicha(bento); return r.dados.status.map((s) => s.atual); };
/* O jogador, em outro aparelho. */
const jogador = (valor, item) => bom(B({ acao: "ajustar_personagem", personagemId: bento, rev: lerFicha(bento).rev, alvo: "status", itemId: item || "vida", campo: "atual", valor, campanhaId: um, operacaoId: oid() }));
const MENOS = /^Diminuir Vida de Bento$/, MUDOU = /Vida de Bento mudou em outro aparelho \(agora 10\)/;
async function painel() {
  restaurar(CENARIO);
  const p = await abrirCampanha(A, um, { aba: "Personagens" });
  p.menos = (que) => clicar(p.botao(que || MENOS));
  p.vale = () => p.casca.querySelectorAll(".mesa-recurso__valor").map((x) => x.textContent.split(" ")[0]).map(Number);
  p.ajustes = () => p.enviados("ajustar_personagem").map((c) => c.valor + "@" + c.rev);
  p.editar = async (valor, antes) => {
    await p.clicar(/^Editar Vida de Bento/); const e = p.casca.querySelector(".mesa-recurso__entrada");
    if (antes) await antes();
    e.value = String(valor); await p.clicar(/^Confirmar Vida de Bento$/); await respira(100);
  };
  return p;
}
const REV = (restaurar(CENARIO), lerFicha(bento).rev);

t.grupo("Ajustes rápidos: a repetição não põe um número antigo por cima de um mais novo");
for (const [modo, comoFoi] of DOIS_LADOS) await tentar("repetição", async () => {
  const p = await painel();
  p.rede[modo].ajustar_personagem = 1; p.menos(); await respira(25);
  jogador(10); await p.sinc.perguntar(); await respira(150);
  t.igual("[−] " + comoFoi + ", o jogador põe 10 e a mesa sincroniza: fica 10, na ficha e na tela", [valores()[0], p.vale()[0]], [10, 10]);
  t.ok("  a repetição foi com a revisão de quando se clicou", p.ajustes().length === 2 && p.ajustes().every((x) => x === "19@" + REV), p.ajustes().join(", "));
  t.igual("  e o aviso diz o número que ficou, uma vez", avisos(p, MUDOU).length, 1);
  p.menos(); await respira(80);
  t.igual("  um [−] novo, vendo o 10, vale", [valores()[0], p.vale()[0]], [9, 9]);
});
for (const [modo, comoFoi] of DOIS_LADOS) await tentar("clique durante a repetição", async () => {
  const p = await painel();
  p.rede[modo].ajustar_personagem = 1; p.menos(); await respira(25); p.menos(); await respira(200);
  t.igual("um [−] que " + comoFoi + ", e outro antes da repetição: os dois valem", [valores()[0], p.vale()[0], avisos(p).length], [18, 18, 0]);
  jogador(12); await p.sinc.perguntar(); await respira(40);
  t.igual("  e a tela segue o que vier depois", p.vale()[0], 12);
});
await tentar("lista a caminho", async () => {
  const p = await painel(); jogador(10);
  p.rede.depois.listar_personagens_campanha = () => p.menos();
  await p.sinc.perguntar(); await respira(100);
  t.igual("[−] vendo 20, com a lista que traz 10 a caminho: fica 10", [valores()[0], p.vale()[0], avisos(p, MUDOU).length], [10, 10, 1]);
});
await tentar("clique durante o conflito", async () => {
  const p = await painel(); jogador(4, "pe");
  p.rede.antes.ajustar_personagem = () => p.menos();
  p.menos(); await respira(200);
  t.igual("dois [−], o segundo com o primeiro no ar, e outro recurso mudado pelo jogador: os dois valem", [valores(), p.vale()], [[18, 4], [18, 4]]);
  jogador(12); await p.sinc.perguntar(); await respira(60);
  t.igual("  e a tela segue o que vier depois", p.vale(), [12, 4]);
});
await tentar("dois cliques num conflito de verdade", async () => {
  const p = await painel(); jogador(10);
  p.rede.depois.ajustar_personagem = () => p.menos();
  p.menos(); await respira(250);
  t.igual("dois [−] vendo 20, e o jogador já tinha posto 10: fica 10, com um aviso só", [valores()[0], p.vale()[0], avisos(p, MUDOU).length], [10, 10, 1]);
});
await tentar("resposta atrasada", async () => {
  const p = await painel();
  p.rede.depois.ajustar_personagem = async () => { jogador(12); await p.sinc.perguntar(); };
  p.menos(); await respira(150);
  t.igual("a resposta do [−] chega depois da lista com o 12 do jogador: a tela não volta ao 19", [valores()[0], p.vale()[0]], [12, 12]);
});
await tentar("edição aberta", async () => {
  const p = await painel();
  await p.editar(15, async () => { jogador(10); await p.sinc.perguntar(); await respira(20); });
  t.igual("um número digitado vendo 20, com 10 posto no meio: fica 10, e o aviso diz", [valores()[0], p.vale()[0], avisos(p, MUDOU).length], [10, 10, 1]);
  const q = await painel();
  await q.editar(20, async () => { jogador(10); await q.sinc.perguntar(); await respira(20); });
  t.igual("confirmar sem trocar o número não manda nada, e a tela mostra o de agora", [q.ajustes().length, valores()[0], q.vale()[0]], [0, 10, 10]);
  const s = await painel(); await s.editar(15);
  t.igual("sem ninguém no meio, o número digitado vale", [valores()[0], s.vale()[0]], [15, 15]);
});
await tentar("recusa", async () => {
  const p = await painel();
  p.menos(); bom(A({ acao: "vincular_personagem", campanhaId: um, personagemId: bento, vincular: false })); await respira(150);
  t.igual("a ficha saiu da campanha com o [−] a caminho: nada é gravado nela", valores()[0], 20);
});
await tentar("outra conta", async () => {
  const p = await painel(); p.rede.cortar.ajustar_personagem = 1; p.menos(); await respira(20); p.rede.conta = C; await respira(250);
  t.igual("a conta de caio, também mestre, entra no navegador com o [−] de ana pendente: nada é gravado em nome da outra conta, e a tela volta", [valores()[0], p.ajustes().length, p.vale()[0]], [20, 1, 20]);
});
await tentar("controles", async () => {
  const p = await painel();
  p.rede.perder.ajustar_personagem = 1; for (let i = 0; i < 4; i++) p.menos(); await respira(200);
  t.igual("quatro cliques, com a resposta perdida: 16, com um id só", [valores()[0], p.vale()[0], new Set(p.enviados("ajustar_personagem").map((c) => c.operacaoId)).size], [16, 16, 1]);
  const q = await painel(); let listas = 0; q.rede.depois.listar_personagens_campanha = () => { listas++; };
  q.menos(); q.menos(/^Diminuir Esforço de Bento$/); await respira(150);
  t.igual("Vida e Esforço da mesma ficha, quase juntos: os dois valem", [valores(), q.vale()], [[19, 4], [19, 4]]);
});

/* =====================================================================
   ADICIONAR PERSONAGEM
   ===================================================================== */

t.grupo("Adicionar personagem: a janela antiga não puxa de volta a ficha que saiu");
restaurar(CENARIO); vincular(B, um, bento, false);
const SEM_BENTO = pronta();
const abrirAdicionar = async () => { restaurar(SEM_BENTO); const p = await abrirCampanha(B, um, { aba: "Personagens" }); await p.clicar(/Adicionar personagem/); await respira(20); return p; };
const ADICIONAR = /^Adicionar Bento a esta campanha$/;
await tentar("não chegou", async () => {
  const p = await abrirAdicionar(); p.rede.cortar.vincular_personagem = 1;
  await naJanela(p, ADICIONAR); t.igual("não chegou: a ficha continua fora", ondeEsta(bento), "");
  await naJanela(p, ADICIONAR); t.igual("  e o mesmo botão a põe na mesa", ondeEsta(bento), "Mesa Um");
});
await tentar("chegou", async () => {
  const p = await abrirAdicionar(); p.rede.perder.vincular_personagem = 1;
  await naJanela(p, ADICIONAR); const rev = lerFicha(bento).rev;
  t.ok("a resposta se perdeu: o aviso diz que pode ter chegado", avisos(p, /pode ter chegado ou não/).length === 1, avisos(p).join(" | "));
  await naJanela(p, ADICIONAR); t.igual("  repetir com ela já na mesa não faz outra coisa", [ondeEsta(bento), lerFicha(bento).rev], ["Mesa Um", rev]);
});
await tentar("chegou e saiu", async () => {
  const p = await abrirAdicionar(); p.rede.perder.vincular_personagem = 1;
  await naJanela(p, ADICIONAR); vincular(A, um, bento, false);
  await naJanela(p, ADICIONAR);
  t.igual("chegou, e o mestre a tirou depois: o mesmo botão não a traz de volta", ondeEsta(bento), "");
  t.ok("  e a janela diz o que houve", avisos(p, /Bento mudou em outra tela depois que esta lista abriu/).length === 1, avisos(p).join(" | "));
  await naJanela(p, ADICIONAR); t.igual("  quem quer mesmo, vendo a lista de agora, adiciona", ondeEsta(bento), "Mesa Um");
});
await tentar("foi para outra", async () => {
  const p = await abrirAdicionar(); vincular(B, dois, bento); await naJanela(p, ADICIONAR);
  t.igual("a ficha foi para outra mesa com a janela aberta: fica lá", ondeEsta(bento), "Mesa Dois");
});

/* =====================================================================
   COMBATE
   ===================================================================== */

restaurar(CENARIO);
const VULTO = "vulto-0001", vulto = (id, nome) => ({ id, tipo: "criatura", nome, ordem: 9, snapshot: { tipo: "criatura", sistema: "ordem", nome: "Vulto", natureza: "paranormal", origem: { tipo: "homebrew" }, status: [{ id: "pv", nome: "Pontos de vida", atual: 30, maximo: 30 }], atributos: [], pericias: [], habilidades: [], acoes: [], ordem: { tipo: "Criatura", tamanho: "Médio", elementos: [], estados: [{ id: "fase", nome: "Fase", inicial: 0, maximo: 5 }] }, instancia: { estados: {}, usos: {}, marcadores: {}, enigma: false, nota: "" } } });
const novoCombate = (nome, participantes) => bom(A({ acao: "salvar_combate", campanhaId: ponte, dados: { nome, estado: "ativo", visiveis: [], participantes } })).dados.id;
const luta = novoCombate("Ponte", [vulto(VULTO, "Vulto #1"), vulto("vulto-0002", "Vulto #2")]);
const COMBATE = pronta();
const lerLuta = () => bom(C({ acao: "listar_combates", campanhaId: ponte })).dados.find((x) => x.id === luta);
const instancia = () => lerLuta().participantes.find((x) => x.id === VULTO).snapshot.instancia;
const veem = () => (lerLuta().visiveis || []).map((i) => quem[i]).sort().join(" ");
const combates = () => linhasDe("CAMPANHA_COMBATES").filter((l) => l.campanhaId === ponte).map((l) => l.nome).sort();
/* O outro mestre, em outra tela. */
const outro = (...ops) => bom(C({ acao: "atualizar_combate", campanhaId: ponte, combateId: luta, rev: lerLuta().rev, opId: oid("lote"), ops }));
const anota = (valor) => ({ tipo: "criatura_instancia", participanteId: VULTO, chave: "nota", valor });
async function abrirLuta(foto) {
  restaurar(foto || COMBATE);
  const p = await abrirCampanha(A, ponte, { aba: "Combate", modulos: ["criatura-painel", "ordem/companheiro", "ordem/criaturas"], telas: ["ordem/telas/efeitos-janela"] });
  p.lotes = () => p.enviados("atualizar_combate").length;
  p.nota = async () => { await p.clicar(/^Vulto #1/); await respira(20); return noPainel(p, "textarea", /Condições e anotações/); };
  return p;
}
const escrevendo = (campo, texto) => { campo.focus(); campo.dispatchEvent(new Evento("focusin")); campo.value = texto; campo.dispatchEvent(new Evento("input")); };
const saindo = (campo) => { campo.dispatchEvent(new Evento("change")); campo.blur(); campo.dispatchEvent(new Evento("focusout")); };
const pergunta = (p) => { const j = janela(p); return j && /Outra pessoa mudou o mesmo campo/.test(j.textContent) ? j.textContent : ""; };
const ficarComOMeu = (p) => { const r = janela(p).querySelectorAll("input").find((x) => x.getAttribute("value") === "minha"); r.checked = true; r.dispatchEvent(new Evento("change")); };

t.grupo("Combate: a anotação de uma criatura é de quem escreveu");
for (const escolha of ["deles", "minha"]) await tentar("anotação", async () => {
  const p = await abrirLuta(), campo = await p.nota();
  p.rede.cortar.atualizar_combate = 1; escrevendo(campo, "Queimando"); saindo(campo); await respira(30);
  outro(anota("Agarrado pelo Bento")); await respira(400);
  if (escolha === "deles") t.ok("não chegou, e o outro mestre escreve: a tela pergunta, com os dois textos", instancia().nota === "Agarrado pelo Bento" && /Manter o meu: Queimando/.test(pergunta(p)) && /da outra pessoa: Agarrado pelo Bento/.test(pergunta(p)), instancia().nota + " / " + pergunta(p));
  if (!pergunta(p)) return;
  if (escolha === "minha") ficarComOMeu(p);
  await p.naJanela(/Aplicar escolhas/); await respira(60);
  t.igual(escolha === "minha" ? "  e só por escolha a minha vai por cima" : "  sem escolher, fica a do outro", instancia().nota, escolha === "minha" ? "Queimando" : "Agarrado pelo Bento");
});
await tentar("anotação que chegou", async () => {
  const p = await abrirLuta(), campo = await p.nota();
  p.rede.perder.atualizar_combate = 1; escrevendo(campo, "Queimando"); saindo(campo); await respira(30);
  outro(anota("Agarrado pelo Bento")); await respira(400);
  t.igual("chegou, e o outro mestre escreve depois: a repetição não volta à minha", [instancia().nota, p.lotes()], ["Agarrado pelo Bento", 2]);
});
await tentar("anotação com o campo aberto", async () => {
  const p = await abrirLuta(), campo = await p.nota();
  escrevendo(campo, "Queimando"); outro(anota("Agarrado pelo Bento")); await p.sincronizar(); await respira(30); saindo(campo); await respira(60);
  t.igual("a do outro mestre chega enquanto escrevo: ao sair do campo, nada vai por cima", instancia().nota, "Agarrado pelo Bento");
  t.ok("  e a tela pergunta", /Manter o meu: Queimando/.test(pergunta(p)));
  if (!pergunta(p)) return;
  ficarComOMeu(p); outro(anota("Caído")); await p.sincronizar(); await p.naJanela(/Aplicar escolhas/); await respira(60);
  t.ok("  se ela muda de novo com a pergunta aberta, pergunta outra vez, com o texto de agora", instancia().nota === "Caído" && /da outra pessoa: Caído/.test(pergunta(p)), instancia().nota + " / " + pergunta(p));
  if (!pergunta(p)) return;
  ficarComOMeu(p); await p.naJanela(/Aplicar escolhas/); await respira(60);
  t.igual("  e aí a escolha vale", [instancia().nota, pergunta(p)], ["Queimando", ""]);
});
await tentar("minhas anotações", async () => {
  const p = await abrirLuta(), um = await p.nota();
  escrevendo(um, "Queimando"); saindo(um); const dois = noPainel(p, "textarea", /Condições e anotações/);
  escrevendo(dois, "Queimando e caído"); saindo(dois); await respira(80);
  t.igual("duas minhas seguidas: vale a última, sem pergunta", [instancia().nota, pergunta(p)], ["Queimando e caído", ""]);
  outro({ tipo: "criatura_instancia", participanteId: "vulto-0002", chave: "nota", valor: "Fugiu" });
  const tres = noPainel(p, "textarea", /Condições e anotações/); escrevendo(tres, "Morto"); saindo(tres); await respira(80);
  t.igual("a anotação do outro em outra criatura não atrapalha a minha", [instancia().nota, lerLuta().participantes[1].snapshot.instancia.nota, pergunta(p)], ["Morto", "Fugiu", ""]);
});

const PV = /Pontos de vida de Vulto #1$/, pvDe = () => lerLuta().participantes.find((x) => x.id === VULTO).snapshot.status[0].atual;
const pvNaTela = async (p) => { await p.nota(); return noPainel(p, "input", PV); };
const entrar = (campo) => { campo.focus(); campo.dispatchEvent(new Evento("focus")); campo.dispatchEvent(new Evento("focusin")); };
const sairCom = (campo, texto) => { campo.value = texto; campo.dispatchEvent(new Evento("change")); campo.blur(); campo.dispatchEvent(new Evento("blur")); campo.dispatchEvent(new Evento("focusout")); };
const dano = (valor) => outro({ tipo: "criatura_status", participanteId: VULTO, statusId: "pv", valor });
await tentar("vida com o campo aberto", async () => {
  const p = await abrirLuta(), campo = await pvNaTela(p); entrar(campo); dano(20); await p.sincronizar(); sairCom(campo, campo.value); await respira(150);
  t.igual("entrar no campo de PV e sair sem escrever não desfaz o dano que chegou no meio", [pvDe(), campo.value, p.lotes()], [20, "20", 0]);
  entrar(campo); dano(12); await p.sincronizar(); sairCom(campo, "15"); await respira(150);
  t.ok("  escrever 15 vendo 20, com 12 no servidor: a tela pergunta", pvDe() === 12 && /Manter o meu: 15/.test(pergunta(p)) && /da outra pessoa: 12/.test(pergunta(p)), pvDe() + " / " + pergunta(p));
  if (pergunta(p)) { ficarComOMeu(p); await p.naJanela(/Aplicar escolhas/); await respira(100); }
  t.igual("  e aí a escolha vale", pvDe(), 15);
  entrar(campo); sairCom(campo, "9"); await respira(150); clicar(noPainel(p, "button", /^Diminuir Pontos de vida/)); await respira(150);
  t.igual("  sem ninguém no meio, o que se escreve e o que se clica valem", [pvDe(), pergunta(p)], [8, ""]);
});
await tentar("iniciativa com o campo aberto", async () => {
  const p = await abrirLuta(), campo = noPainel(p, "input", /^Iniciativa de Vulto #1/), ordem = () => lerLuta().participantes.find((x) => x.id === VULTO).ordem;
  entrar(campo); outro({ tipo: "iniciativa", participanteId: VULTO, valor: 15 }); await p.sincronizar();
  campo.value = "1"; campo.dispatchEvent(new Evento("input")); campo.value = "10"; campo.dispatchEvent(new Evento("input")); await respira(400);
  t.ok("uma iniciativa escrita vendo 9, com 15 no servidor: a tela pergunta", ordem() === 15 && /Manter o meu: 10/.test(pergunta(p)), ordem() + " / " + pergunta(p));
});
for (const como of ["Enter", "saindo do campo"]) await tentar("fase com o campo aberto", async () => {
  const p = await abrirLuta(); await p.nota(); const campo = noPainel(p, "input", /^Fase$/), fase = () => instancia().estados.fase || 0;
  entrar(campo); outro({ tipo: "criatura_instancia", participanteId: VULTO, chave: "estado:fase", valor: 2 }); await p.sincronizar();
  campo.value = "1"; if (como === "Enter") campo.dispatchEvent(new Evento("keydown", { key: "Enter" })); if (campo.isConnected) sairCom(campo, campo.value); await respira(100);
  t.igual("uma fase escrita vendo 0, com 2 no servidor (" + como + "): fica 2, e a tela mostra", [fase(), noPainel(p, "input", /^Fase$/).value], [2, "2"]);
  t.igual("  e o aviso diz, uma vez", avisos(p, /Os controles de Vulto #1 mudaram em outro lugar/).length, 1);
  clicar(noPainel(p, "button", /^Aumentar Fase$/)); await respira(100); t.igual("  o [+] seguinte, já vendo, vale", fase(), 3);
});
/* As outras marcas da ocorrência, direto na fila, com o transporte da página. */
for (const [modo, comoFoi] of DOIS_LADOS) await tentar("marcas", async () => {
  const p = await abrirLuta(), falou = [];
  const fila = p.G.RAMAFilaCombate.criar({ combate: lerLuta(), enviar: (rev, opId, ops) => p.api.atualizarCombate(ponte, luta, rev, opId, ops), aoAviso: (x) => falou.push(x) });
  const uso = (n) => ({ tipo: "criatura_instancia", participanteId: VULTO, chave: "uso:sopro", valor: n });
  p.rede[modo].atualizar_combate = 1; fila.definirInstanciaCriatura(VULTO, "uso:sopro", 1); await respira(2300);
  t.igual("um uso marcado que " + comoFoi + ": fica marcado uma vez", instancia().usos.sopro, 1);
  outro(uso(3)); const r = await fila.definirInstanciaCriatura(VULTO, "uso:sopro", 2);
  t.igual("  o do outro mestre, mais novo, não é trocado pelo meu, e a tela diz", [instancia().usos.sopro, r.ok, falou.length], [3, false, 1]);
  outro({ tipo: "criatura_instancia", participanteId: VULTO, chave: "enigma", valor: true }); await fila.definirInstanciaCriatura(VULTO, "uso:sopro", 4);
  t.igual("  uma marca diferente, do outro, não derruba a minha", [instancia().usos.sopro, instancia().enigma], [4, true]);
});

t.grupo("Combate: escolher numa janela é escolher diante do que ela mostrava");
const marcarNaJanela = (p, nome, por) => { const e = janela(p).querySelectorAll("label").find((l) => l.textContent.trim() === nome).querySelector("input"); e.checked = por; e.dispatchEvent(new Evento("change")); };
await tentar("quem pode ver", async () => {
  const p = await abrirLuta(); await p.clicar(/^Quem pode ver$/); outro({ tipo: "visiveis", lista: [B.id] }); await p.sincronizar();
  marcarNaJanela(p, "Caio", true); await p.naJanela(/^Salvar$/); await respira(60);
  t.igual("“Quem pode ver”: o outro mestre libera beto, eu libero caio: as duas contas veem", veem(), "beto caio");
  const q = await abrirLuta(); outro({ tipo: "visiveis", lista: [B.id, C.id] }); await q.sincronizar(); await q.clicar(/^Quem pode ver$/);
  outro({ tipo: "visiveis", lista: [C.id] }); await q.sincronizar(); marcarNaJanela(q, "Caio", false); await q.naJanela(/^Salvar$/); await respira(60);
  t.igual("  o outro tira beto, eu tiro caio: ninguém volta", veem(), "");
});
for (const [modo, comoFoi] of DOIS_LADOS) await tentar("quem pode ver, sem resposta", async () => {
  const p = await abrirLuta(); await p.clicar(/^Quem pode ver$/); marcarNaJanela(p, "Caio", true); p.rede[modo].atualizar_combate = 1;
  p.naJanela(/^Salvar$/); await respira(30); outro({ tipo: "visiveis", lista: [B.id].concat(modo === "perder" ? [C.id] : []) }); await respira(400);
  t.igual("  o meu " + comoFoi + ", e o outro libera beto no meio: as duas contas veem", veem(), "beto caio");
});
await tentar("quem pode ver, desfeito", async () => {
  const p = await abrirLuta(); await p.clicar(/^Quem pode ver$/); marcarNaJanela(p, "Caio", true); p.rede.perder.atualizar_combate = 1;
  p.naJanela(/^Salvar$/); await respira(30); outro({ tipo: "visiveis", lista: [] }); await respira(400);
  t.igual("  o meu chegou, e o outro fechou tudo depois: a repetição não reabre", veem(), "");
});
const nomeNovo = async (p, nome) => { if (nome) janela(p).querySelector("input").value = nome; await p.naJanela(/^Confirmar$/); await respira(60); };
await tentar("renomear", async () => {
  const p = await abrirLuta(); await p.clicar(/^Renomear$/); outro({ tipo: "renomear", nome: "Torre" }); await p.sincronizar(); await nomeNovo(p, "Vila");
  t.igual("renomear com a janela aberta antes do nome que o outro mestre deu: fica o do outro", combates(), ["Torre"]);
  t.ok("  e o aviso diz os dois", avisos(p, /Torre.*Vila/).length === 1, avisos(p).join(" | "));
  const q = await abrirLuta(); await q.clicar(/^Renomear$/); outro({ tipo: "renomear", nome: "Torre" }); await q.sincronizar(); await nomeNovo(q);
  t.igual("  confirmar sem trocar o nome não manda nada", [combates(), q.lotes()], [["Torre"], 0]);
  const s = await abrirLuta(); s.rede.perder.atualizar_combate = 1; await s.clicar(/^Renomear$/); await nomeNovo(s, "Vila"); outro({ tipo: "renomear", nome: "Torre" }); await respira(400);
  t.igual("  o meu chegou sem resposta, e o outro renomeou depois: fica o do outro", combates(), ["Torre"]);
  const u = await abrirLuta(); await u.clicar(/^Renomear$/); await nomeNovo(u, "Vila"); t.igual("  sem ninguém no meio, vale", combates(), ["Vila"]);
});

t.grupo("Combate: excluir, e o que chega depois de excluído");
const excluirLuta = async (p) => { await p.clicar(/^Excluir combate$/); await p.naJanela(/^Excluir$/); await respira(60); };
await tentar("mudou com a pergunta aberta", async () => {
  const p = await abrirLuta(); await p.clicar(/^Excluir combate$/); outro({ tipo: "turno", direcao: "proximo" }); await p.sincronizar(); await p.naJanela(/^Excluir$/); await respira(60);
  t.igual("o combate muda com a pergunta aberta: não é excluído com o “sim” de antes", [combates(), p.enviados("excluir_combate").length], [["Ponte"], 0]);
  t.ok("  a pergunta se repete, dizendo isso", !!janela(p) && /mudou em outro lugar enquanto a pergunta estava aberta/.test(janela(p).textContent));
  if (janela(p)) { await p.naJanela(/^Excluir$/); await respira(60); }
  t.igual("  e o segundo “sim” vale", [combates(), /Vulto/.test(p.texto())], [[], false]);
  const q = await abrirLuta(); await q.clicar(/^Excluir combate$/); outro({ tipo: "turno", direcao: "proximo" }); await q.naJanela(/^Excluir$/); await respira(60);
  t.igual("mudou, e esta tela ainda não sabia: o servidor não exclui", combates(), ["Ponte"]);
  t.ok("  e o aviso diz", avisos(q, /Nada foi excluído/).length === 1, avisos(q).join(" | "));
  await excluirLuta(q); t.igual("  excluir de novo, já vendo, vale", combates(), []);
});
await tentar("ajuste preso, e outro mestre", async () => {
  /* A minha gravação está sem resposta, e a de outro mestre entrou sem eu ver. */
  const p = await abrirLuta(); p.rede.cortar.atualizar_combate = 9; await p.clicar(/^Próximo turno$/); await respira(30); outro({ tipo: "turno", direcao: "proximo" }); await p.clicar(/^Excluir combate$/); await p.naJanela(/^Excluir$/); await respira(60);
  t.igual("com um ajuste meu sem resposta, o que outro mestre fez e eu não vi ainda segura a exclusão", [combates(), avisos(p, /Nada foi excluído/).length], [["Ponte"], 1]);
  const q = await abrirLuta(); q.rede.perder.atualizar_combate = 9; await q.clicar(/^Próximo turno$/); await respira(30); await q.clicar(/^Excluir combate$/); await q.naJanela(/^Excluir$/); await respira(60);
  t.igual("  e só o meu, que tinha chegado, não segura", combates(), []);
});
await tentar("meus ajustes a caminho", async () => {
  const p = await abrirLuta(), ini = noPainel(p, "input", /^Iniciativa de/);
  ini.value = "15"; ini.dispatchEvent(new Evento("input")); await p.clicar(/^Excluir combate$/); await respira(350); await p.naJanela(/^Excluir$/); await respira(60);
  t.igual("a minha iniciativa subindo com a pergunta aberta não é mudança de outra pessoa", [combates(), p.lotes(), avisos(p, /Combate excluído/).length], [[], 1, 1]);
});
for (const [modo, comoFoi] of DOIS_LADOS) await tentar("excluir sem resposta", async () => {
  const p = await abrirLuta(); p.rede[modo].excluir_combate = 1; await excluirLuta(p);
  t.ok("excluir " + comoFoi + ": o aviso não afirma nem uma coisa nem outra", avisos(p, /pode ter chegado ou não/).length === 1, avisos(p).join(" | "));
  await excluirLuta(p);
  t.igual("  de novo pelo mesmo botão: excluído, e fora da tela", [combates(), /Vulto/.test(p.texto()), avisos(p, /NÃO ENCONTRADO/i).length], [[], false, 0]);
});
await tentar("rascunho", async () => {
  const p = await abrirLuta(), campo = await p.nota(); p.rede.cortar.atualizar_combate = 1; escrevendo(campo, "Queimando até o fim da cena"); saindo(campo); await respira(30);
  bom(C({ acao: "excluir_combate", campanhaId: ponte, combateId: luta })); await respira(400);
  t.igual("uma anotação a caminho de um combate já excluído: nada volta", [combates(), linhasDe("CAMPANHA_COMBATES_BLOCOS").length, /Vulto/.test(p.texto())], [[], 0, false]);
  const area = janela(p) && janela(p).querySelector("textarea");
  t.ok("  e o texto continua na frente de quem escreveu", !!area && /Vulto #1: Queimando até o fim da cena/.test(area.value), (area ? area.value : "sem janela") + " / " + avisos(p).join(" | "));
  const q = await abrirLuta(), aberto = await q.nota(); escrevendo(aberto, "Ainda escrevendo"); bom(C({ acao: "excluir_combate", campanhaId: ponte, combateId: luta })); await q.sincronizar(); await respira(40);
  t.ok("  também o que ainda estava no campo, quando a mesa conta que o combate saiu", !!janela(q) && /Ainda escrevendo/.test((janela(q).querySelector("textarea") || {}).value), avisos(q).join(" | "));
});
await tentar("outra conta", async () => {
  const p = await abrirLuta(); p.rede.cortar.atualizar_combate = 1; await p.clicar(/^Próximo turno$/); await respira(30); const antes = lerLuta().rev; p.rede.conta = C; await respira(400);
  t.igual("a conta de caio, também mestre, entra no navegador com o turno de ana a caminho: nada é gravado em nome da outra conta", [lerLuta().rev, p.lotes()], [antes, 1]);
});
await tentar("campanha excluída", async () => {
  const p = await abrirLuta(); p.rede.cortar.atualizar_combate = 1; await p.clicar(/^Próximo turno$/); await respira(30); bom(A({ acao: "excluir_campanha", campanhaId: ponte })); await respira(400);
  t.igual("a campanha é excluída com o turno a caminho: nada volta", [combates(), linhasDe("CAMPANHA_COMBATES_BLOCOS").length], [[], 0]);
});
await tentar("dois combates", async () => {
  restaurar(COMBATE); novoCombate("Torre", [vulto("torre-0001", "Guarda")]); const p = await abrirLuta(pronta());
  bom(C({ acao: "excluir_combate", campanhaId: ponte, combateId: luta })); await p.sincronizar(); await respira(40);
  t.igual("de dois combates, o excluído em outra tela sai desta, e o outro fica", [/Vulto/.test(p.texto()), /Guarda/.test(p.texto())], [false, true]);
});

t.grupo("Combate: criar uma vez só");
const criarCombate = async (p, nome) => { await p.clicar(/Novo combate/); const e = janela(p).querySelector("input"), havia = e.value; if (nome) e.value = nome; await p.naJanela(/^Confirmar$/); await respira(60); return havia; };
for (const [modo, comoFoi] of DOIS_LADOS) await tentar("criar", async () => {
  const p = await abrirLuta(); p.rede[modo].salvar_combate = 1; await criarCombate(p, "Emboscada");
  t.igual("criar " + comoFoi, combates(), modo === "cortar" ? ["Ponte"] : ["Emboscada", "Ponte"]);
  const havia = await criarCombate(p, "Emboscada");
  t.igual("  o mesmo nome, de novo, deixa um combate só", combates(), ["Emboscada", "Ponte"]);
  t.igual("  a janela já traz o nome que ficou sem resposta", havia, "Emboscada");
  await criarCombate(p, "Emboscada"); t.igual("  outro com o mesmo nome continua possível", combates(), ["Emboscada", "Emboscada", "Ponte"]);
});
await tentar("criado e excluído", async () => {
  const p = await abrirLuta(); p.rede.perder.salvar_combate = 1; await criarCombate(p, "Emboscada");
  const id = linhasDe("CAMPANHA_COMBATES").find((l) => l.nome === "Emboscada").id; bom(C({ acao: "excluir_combate", campanhaId: ponte, combateId: id }));
  await criarCombate(p, "Emboscada"); t.igual("criado sem resposta e excluído em outra tela: repetir não o traz de volta, e o aviso diz", [combates(), avisos(p, /Emboscada" tinha sido criado, e foi excluído/).length], [["Ponte"], 1]);
  await criarCombate(p, "Emboscada"); t.igual("  quem quer mesmo cria", combates(), ["Emboscada", "Ponte"]);
});
/* O outro mestre cria um combate, e a lista que isso faz pedir fica presa no
   caminho. */
const comListaPresa = async (fn) => {
  const p = await abrirLuta(); let soltar; bom(C({ acao: "salvar_combate", campanhaId: ponte, dados: { nome: "Torre", estado: "ativo", visiveis: [], participantes: [vulto("torre-0001", "Guarda")] } }));
  p.rede.depois.listar_combates = () => new Promise((r) => { soltar = r; });
  p.sinc.perguntar(); await respira(30); await fn(p); soltar(); await respira(60);
  return p.texto();
};
await tentar("lista atrasada", async () => {
  const nasceu = await comListaPresa((p) => criarCombate(p, "Emboscada"));
  t.igual("um combate criado aparece, mesmo com uma lista pedida antes dele a caminho", [/Emboscada/.test(nasceu), /Guarda/.test(nasceu)], [true, true]);
  const saiu = await comListaPresa(excluirLuta);
  t.igual("  e o excluído não volta com a lista pedida antes", [combates(), /Vulto/.test(saiu), /Guarda/.test(saiu)], [["Torre"], false, true]);
});

/* =====================================================================
   CONDIÇÕES E EFEITOS
   ===================================================================== */

restaurar(CENARIO);
const molde = (await pagina(B, [], { telas: true })).F.criarFicha({ nome: "Iara", tipoFicha: "ordem" });
const iara = bom(B({ acao: "criar_personagem", dados: molde })).dados.id;
vincular(B, ponte, iara); novoCombate("Ponte", [{ id: "iara-0001", tipo: "personagem", personagemId: iara, nome: "Iara", ordem: 5 }]);
const MESA = pronta();
const condicoes = () => lerFicha(iara).dados.ordem.condicoes, ligada = (k) => !!condicoes()[k].ativa, efeitos = () => (condicoes().efeitos || []).map((e) => e.nome + (e.encerrado ? " (encerrado)" : ""));
/* Quem joga com Iara, na ficha. */
const naFicha = (fn) => { const r = lerFicha(iara); fn(r.dados.ordem.condicoes, r.dados); bom(B({ acao: "salvar_personagem", personagemId: iara, rev: r.rev, dados: r.dados, operacaoId: oid() })); };
const aplicarEmIara = async (foto) => { const p = await abrirLuta(foto || MESA); await p.clicar(/^Aplicar condição$/); await respira(40); return p; };
const AINDA = /As condições de Iara mudaram depois que esta janela abriu/, APLICAR = /^Aplicar$/;

t.grupo("Condições: repetir não religa o que a mesa já encerrou");
for (const [chave, nome] of [["morrendo", "Morrendo"], ["enlouquecendo", "Enlouquecendo"]]) {
  const ATIVAR = new RegExp("^Ativar " + nome + "$"), desligar = () => naFicha((c) => { c[chave].ativa = false; c.inconsciente.ativa = false; });
  await tentar(nome, async () => {
    const p = await aplicarEmIara(); p.rede.cortar.efeito_personagem = 1; await naJanela(p, ATIVAR);
    t.igual(nome + " que não chegou: nada mudou, e a janela continua", [ligada(chave), !!janela(p)], [false, true]);
    await naJanela(p, ATIVAR); t.igual("  o mesmo botão ativa", [ligada(chave), janela(p)], [true, null]);
  });
  await tentar(nome + " que chegou", async () => {
    const p = await aplicarEmIara(); p.rede.perder.efeito_personagem = 1; await naJanela(p, ATIVAR); const rev = lerFicha(iara).rev;
    await naJanela(p, ATIVAR); t.igual(nome + " que chegou, repetido: já valia, com o mesmo id, e a tela diz", [ligada(chave), lerFicha(iara).rev, new Set(p.enviados("efeito_personagem").map((c) => c.operacaoId)).size, avisos(p, /O envio anterior tinha chegado/).length], [true, rev, 1, 1]);
  });
  await tentar(nome + " encerrado", async () => {
    const p = await aplicarEmIara(); p.rede.perder.efeito_personagem = 1; await naJanela(p, ATIVAR); desligar(); await naJanela(p, ATIVAR);
    t.igual(nome + " que chegou e foi encerrado na ficha: repetir não religa", ligada(chave), false);
    t.igual("  a janela diz por quê, uma vez, e continua", [avisos(p, AINDA).length, !!janela(p)], [1, true]);
    if (janela(p)) await naJanela(p, ATIVAR);
    t.igual("  quem quer mesmo, vendo o de agora, ativa", ligada(chave), true);
  });
  await tentar(nome + " com 502", async () => {
    const p = await aplicarEmIara(); p.rede.tropecar.efeito_personagem = 1; p.rede.depois.efeito_personagem = () => { desligar(); }; await naJanela(p, ATIVAR); await respira(300);
    t.igual("  nem a repetição sozinha do transporte", [ligada(chave), p.enviados("efeito_personagem").length], [false, 2]);
  });
}
await tentar("inconsciente", async () => {
  const p = await aplicarEmIara(); p.rede.perder.efeito_personagem = 1; await naJanela(p, /^Ativar Morrendo$/);
  naFicha((c) => { c.inconsciente.ativa = false; }); await naJanela(p, /^Ativar Morrendo$/);
  t.igual("Morrendo continua, e só a inconsciência foi encerrada: repetir não a religa", [ligada("morrendo"), ligada("inconsciente")], [true, false]);
});
await tentar("efeito", async () => {
  const p = await aplicarEmIara(); await naJanela(p, /^Escolher Abalado$/); p.rede.perder.efeito_personagem = 1; await naJanela(p, APLICAR);
  naFicha((c) => c.efeitos.forEach((e) => { e.encerrado = { em: new Date().toISOString(), motivo: "manual", por: "Beto" }; })); await naJanela(p, APLICAR);
  t.igual("um efeito que chegou e foi encerrado: repetir não o aplica de novo", efeitos(), ["Abalado (encerrado)"]);
});
/* Iara já está Abalada, e a mesa escolhe Abalado de novo. */
const comAbalado = await (async () => { const p = await aplicarEmIara(); await naJanela(p, /^Escolher Abalado$/); await naJanela(p, APLICAR); return pronta(); })();
const encerrarTudo = () => naFicha((c) => c.efeitos.forEach((e) => { e.encerrado = { em: new Date().toISOString(), motivo: "manual", por: "Beto" }; }));
for (const [modo, comoFoi] of DOIS_LADOS) await tentar("renovar", async () => {
  const p = await aplicarEmIara(comAbalado); await naJanela(p, /^Escolher Abalado$/); await naJanela(p, APLICAR); p.rede[modo].efeito_personagem = 1; await naJanela(p, /^Renovar a duração$/);
  encerrarTudo(); await naJanela(p, /^Renovar a duração$/);
  t.igual("renovar que " + comoFoi + ", e o efeito é encerrado na ficha: repetir não reabre", [efeitos(), avisos(p, AINDA).length], [["Abalado (encerrado)"], 1]);
});
await tentar("renovar, controle", async () => {
  const p = await aplicarEmIara(comAbalado), antes = condicoes().efeitos[0].aplicadoEm; await naJanela(p, /^Escolher Abalado$/); await naJanela(p, APLICAR); await naJanela(p, /^Renovar a duração$/);
  t.ok("  sem ninguém no meio, renova", efeitos().join() === "Abalado" && condicoes().efeitos[0].aplicadoEm !== antes && !janela(p));
});
await tentar("substituir", async () => {
  restaurar(comAbalado); const velho = condicoes().efeitos[0], novo = Object.assign(JSON.parse(JSON.stringify(velho)), { id: "efeito-novo-0001" });
  const pedido = (operacaoId) => A({ acao: "efeito_personagem", campanhaId: ponte, personagemId: iara, operacaoId, op: "aplicar", efeito: novo, encerrar: velho.id });
  bom(pedido(oid())); t.igual("aplicar no lugar de outro encerra o outro", condicoes().efeitos.map((e) => !!e.encerrado), [true, false]);
  naFicha((c) => { c.efeitos[0].encerrado = null; }); bom(pedido(oid()));
  t.igual("  repetido depois de o outro ser reaberto, não o encerra de novo", condicoes().efeitos.map((e) => !!e.encerrado), [false, false]);
});

t.fim();
