/* =====================================================================
   R.A.M.A. — testes: a imagem de quem está com a vez, no combate
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-imagem-do-turno.js
       deno run --allow-read testes/executar-imagem-do-turno.js --servico-avancado

   O painel do jogador (js/paginas/campanha-combate.js), na página de verdade
   contra o servidor simulado, pelas letras dos critérios (A a Z): o que é
   pedido, o que aparece e o que nunca pode aparecer. Com --site= e --backend=,
   o código de outra pasta. Relógio simulado; dados sintéticos.
   ===================================================================== */

import { A, ambiente, B, C, COM_SERVICO, entrar, escrever, fotografar, restaurar, t } from "./biblioteca-cenario.js";
import { bom, conta, novaMesa, oid, semExecucao } from "./campanha-cenario.js";
import { abrirCampanha, respira } from "./campanha-pagina.js";

const G = globalThis, real = Date.now.bind(Date); let adiante = 0; Date.now = () => real() + adiante;
const andar = (ms) => { adiante += ms; semExecucao(); };
const caso = async (nome, fn) => { restaurar(PRONTA); andar(60000); try { await fn(); } catch (e) { t.ok(nome + ": o roteiro foi até o fim", false, String(e && e.stack || e).slice(0, 400)); } ambiente.removerGanchos(); };

/* ana é a mestre; beto e caio jogam; dora assiste; eva está fora. */
for (const [u, n] of [["dora", "Dora"], ["eva", "Eva"]]) G.criarUsuario(u, n, "senha-de-teste");
const D = entrar("dora"), E = entrar("eva"), F = (x) => "data:image/webp;base64," + x.repeat(60);
const m = novaMesa(A, "Farol", { visibilidade: "publico" }); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C)] }));
const ficha = (Q, nome, onde) => bom(Q({ acao: "criar_personagem", dados: { nome, tipoFicha: "universal", campanhaId: onde === undefined ? m : onde, atributos: [], anotacoes: "SEGREDO-" + nome, status: [{ id: "vida", nome: "Vida", atual: 40, maximo: 90 }] } })).dados.id;
const bento = ficha(B, "Bento Lima"), cora = ficha(C, "Cora Dias"), donos = { [bento]: B, [cora]: C };
const foto = (id, x) => bom(donos[id]({ acao: "salvar_foto", personagemId: id, imagem: x ? F(x) : "" }), "foto"); foto(bento, "A");
const criacao = (nome) => bom(A({ acao: "salvar_homebrew", dados: { tipo: "criatura", nome, visibilidade: "privado", dados: { descricao: "SEGREDO-DA-CRIACAO" } } })).dados.id;
const vulto = criacao("Vulto"), copia = criacao("Cópia"), imagemDe = (id, x) => bom(A({ acao: "salvar_imagem_criatura", criaturaId: id, imagem: x ? F(x) : "" }), "imagem da criação"); imagemDe(vulto, "X"); imagemDe(copia, "K");
const ZUMBI = "op.criatura.zumbi-de-sangue", bicho = (id, nome, ordem, mais) => Object.assign({ id, tipo: "criatura", nome, ordem, snapshot: { descricao: "SEGREDO-DO-RETRATO", status: [{ id: "vida", nome: "Vida", atual: 77, maximo: 99 }] } }, mais);
const TODOS = [{ id: "p-bento-01", tipo: "personagem", personagemId: bento, ordem: 90 }, { id: "p-cora-001", tipo: "personagem", personagemId: cora, ordem: 80 },
  bicho("c-vulto-01", "Vulto", 70, { origemId: vulto }), bicho("c-vulto-02", "Vulto", 60, { origemId: copia, snapshot: { descricao: "SEGREDO", origem: { copiadoDe: ZUMBI } } }), bicho("c-zumbi-01", "Zumbi", 50, { origemId: ZUMBI }), bicho("c-escrito-1", "Sombra", 40)];
const luta = bom(A({ acao: "salvar_combate", campanhaId: m, dados: { nome: "Ponte", estado: "ativo", visiveis: [B.id, C.id], participantes: TODOS } })).dados.id;
const PRONTA = fotografar();

const doCombate = (Q) => bom((Q || A)({ acao: "listar_combates", campanhaId: m })).dados.find((x) => x.id === luta);
const ops = (...o) => bom(A({ acao: "atualizar_combate", campanhaId: m, combateId: luta, rev: doCombate().rev, opId: oid("lote"), ops: o }), "combate");
const passar = () => ops({ tipo: "turno", direcao: "proximo" }), vezDe = (id) => { for (let i = 0; i < 9 && String(doCombate().turno.ativoId) !== id; i++) passar(); };
const [BENTO, CORA, VULTO, VULTO2, ZUMBIS, SOMBRA] = TODOS.map((x) => x.id);
const pv = (id, valor) => bom(donos[id]({ acao: "ajustar_personagem", personagemId: id, campanhaId: m, alvo: "status", itemId: "vida", campo: "atual", valor, operacaoId: oid() }));
const noTurno = (Q, mais) => Q(Object.assign({ acao: "ler_imagem_do_turno", campanhaId: m, combateId: luta }, mais));

const PEDEM = ["ler_imagem_do_turno", "ler_fotos"];
async function abrir(Q, o) {
  ambiente.cache.clear(); G.marcarMesa(m); const p = await abrirCampanha(Q, m, Object.assign({ aba: "Combate", modulos: ["ordem/criaturas", "imagens"] }, o)); await respira(30);
  let n = 0; const saiu = () => { const l = p.rede.corpos.slice(n).flatMap((c) => c.acao === "lote" ? c.pedidos : c).map((c) => c.acao).filter((a) => PEDEM.includes(a)).length; n = p.rede.corpos.length; return l; };
  p.imagens = saiu; p.guardado = p.G.localStorage;
  p.passa = async (vezes, ms) => { for (let i = 0; i < (vezes || 1); i++) { andar(ms || 8000); await p.sincronizar(); await respira(25); } };
  p.redesenha = async (n) => { const v = []; for (let i = 0; i < (n || 5); i++) { pv(cora, 10 + i); await p.passa(); v.push(p.painel()); } return [...new Set(v)]; };
  p.painel = () => { const x = p.casca.querySelector(".combate__painel--turno"), nome = x && x.querySelector(".combate-turno-imagem__nome"), img = x && x.querySelector("img"), ini = x && x.querySelector(".combate-turno-imagem__vazia"); if (!nome) return x ? x.textContent : "nenhum"; const s = img && img.getAttribute("src"); return nome.textContent + ": " + (s ? (/^data:/.test(s) ? s.slice(23, 24) : s.replace(/^.*assets/, "assets")) : ini.textContent); };
  return p;
}
const RETRATO = "Zumbi: assets/criaturas/op/zumbi-de-sangue/retrato.png";

t.grupo("Reaproveitar o que já se tem");
await caso("A", async () => {
  const p = await abrir(C); t.igual("A · abrir o combate: a foto de quem está com a vez, com uma busca", [p.painel(), p.imagens()], ["Bento Lima: A", 1]);
});
await caso("B", async () => {
  const p = await abrir(C), vistos = [], ordem = [BENTO, CORA, VULTO, VULTO2, ZUMBIS, SOMBRA]; p.imagens();
  for (const id of ordem) { vezDe(id); await p.passa(); vistos.push(p.painel()); }
  t.igual("B · a primeira volta: cada um com a sua (N, O, Q: o catálogo local, as enviadas na frente dele, e dois Vultos sem se misturar)", vistos, ["Bento Lima: A", "Cora Dias: CD", "Vulto: X", "Vulto: K", RETRATO, "Sombra: S"]);
  t.igual("G · só as duas enviadas foram pedidas: nada por Cora sem foto, pelo do catálogo nem pela escrita na hora", p.imagens(), 2);
  const depois = []; const f0 = p.enviados("ler_fotos").length; for (let volta = 0; volta < 4; volta++) for (const id of ordem) { vezDe(id); await p.passa(1, 40000); depois.push(p.painel()); }
  t.igual("B · mais quatro voltas, de 4 minutos cada: o mesmo na tela", depois.join(), Array(4).fill(vistos).flat().join());
  t.igual("C · e, passados mais de 2 minutos, nenhuma foto de personagem é pedida de novo", p.enviados("ler_fotos").length - f0, 0);
  const novas = p.rede.corpos.filter((c) => c.acao === "ler_imagem_do_turno").slice(2); t.ok("  a imagem de criação é só conferida, com a versão que já está aqui", novas.length === 8 && novas.every((c) => c.versao && c.participanteId), JSON.stringify(novas.length));
});
await caso("D", async () => {
  const p = await abrir(C); p.imagens(); for (let k = 0; k < 6; k++) { pv(bento, 30 - k); ops({ tipo: "iniciativa", participanteId: CORA, valor: 60 + k }, { tipo: "config", mostrarVidaCriaturas: k % 2 === 0 }); await p.passa(1, 45000); }
  t.igual("D · PV, iniciativa e configuração mudam por 4 minutos: nada de imagem, e o PV acompanha", [p.imagens(), p.painel(), /25/.test(p.texto())], [0, "Bento Lima: A", true]);
});
await caso("E", async () => {
  const p = await abrir(C); p.imagens(); await p.aba("Rolagens"); andar(300000); await p.aba("Combate"); await p.passa(); t.igual("E · outra aba por 5 minutos, e de volta: a mesma imagem, sem pedir", [p.painel(), p.imagens()], ["Bento Lima: A", 0]);
  const q = await abrir(C, { aba: "Personagens" }); await respira(120); const na = q.imagens(); await q.aba("Combate"); await respira(40); t.igual("  e a foto que o cartão de Personagens já trouxe serve ao combate", [na, q.painel(), q.imagens()], [1, "Bento Lima: A", 0]);
});
await caso("F", async () => {
  const p = await abrir(C); vezDe(VULTO); let soltar; p.rede.depois.ler_imagem_do_turno = () => new Promise((r) => { soltar = r; }); p.imagens(); await p.passa(); for (let k = 0; k < 4; k++) { pv(cora, 30 + k); await p.passa(); }
  const antes = p.imagens(); soltar(); await respira(30); t.igual("F · cinco atualizações com a busca no ar: uma só", [antes, p.painel(), p.imagens()], [1, "Vulto: X", 0]);
});

t.grupo("Acompanhar o que muda");
await caso("H", async () => {
  const p = await abrir(C); p.imagens(); foto(bento, "B"); await p.passa(); t.igual("H · trocar a foto de quem está com a vez: a nova aparece", [p.painel(), p.imagens()], ["Bento Lima: B", 1]);
  foto(bento, "A"); await p.passa(); t.igual("L · A, B e A de novo: vale a última", p.painel(), "Bento Lima: A");
  foto(bento, ""); await p.passa(); t.igual("J · tirada: ficam as iniciais", p.painel(), "Bento Lima: BL"); p.imagens(); await p.passa(8, 30000); pv(bento, 9); await p.passa(3); t.igual("  e a ausência não é perguntada de novo", [p.painel(), p.imagens()], ["Bento Lima: BL", 0]);
});
await caso("I", async () => {
  const p = await abrir(C); vezDe(CORA); await p.passa(); foto(bento, "B"); await p.passa(2); p.imagens(); vezDe(BENTO); await p.passa(); t.igual("I · trocada na vez de outra pessoa: a próxima vez dela já é com a nova", p.painel(), "Bento Lima: B");
  vezDe(CORA); await p.passa(3, 90000); t.igual("K · Cora, sem foto, com as iniciais", p.painel(), "Cora Dias: CD"); foto(cora, "C"); await p.passa(); t.igual("  a primeira foto dela entra no lugar", p.painel(), "Cora Dias: C");
});
await caso("M", async () => {
  const nome = (Q, id, novo) => { const r = bom(Q({ acao: "ler_personagem", personagemId: id })); r.dados.nome = novo; bom(Q({ acao: "salvar_personagem", personagemId: id, rev: r.rev, dados: r.dados, operacaoId: oid() }), "nome"); };
  const p = await abrir(C); p.imagens(); nome(B, bento, "Aurora Lima"); await p.passa(); t.igual("M · só o nome muda: o painel mostra o novo, com a mesma foto, sem pedir", [p.painel(), p.imagens()], ["Aurora Lima: A", 0]);
  vezDe(CORA); await p.passa(); nome(C, cora, "Zoé Reis"); await p.passa(); t.igual("  e as iniciais acompanham", p.painel(), "Zoé Reis: ZR");
});
await caso("P", async () => {
  const p = await abrir(C); vezDe(VULTO2); await p.passa(); t.igual("O · cópia do catálogo com imagem enviada: vale a enviada", p.painel(), "Vulto: K");
  imagemDe(copia, ""); await p.passa(3, 45000); pv(cora, 12); await p.passa(); t.igual("P · tirada: volta o retrato do catálogo, na conferência seguinte", p.painel(), RETRATO.replace("Zumbi", "Vulto"));
  imagemDe(copia, "N"); await p.passa(3, 45000); pv(cora, 13); await p.passa(); t.igual("  posta outra: ela volta a valer", p.painel(), "Vulto: N");
  vezDe(VULTO); await p.passa(); imagemDe(vulto, "W"); vezDe(CORA); await p.passa(1, 130000); vezDe(VULTO); await p.passa(); t.igual("  e a do outro Vulto, trocada, não passa para este", p.painel(), "Vulto: W");
});

t.grupo("Falhas e respostas atrasadas");
await caso("R", async () => {
  let p = await abrir(C); p.imagens(); p.rede.cortar.ler_fotos = 99; foto(bento, "B"); await p.passa(); await respira(400); t.igual("R · a busca falha: iniciais, e nunca “sem imagem”", [p.painel(), /sem imagem/.test(p.casca.querySelector(".combate__painel--turno").textContent)], ["Bento Lima: BL", false]);
  p.rede.cortar.ler_fotos = 0; await p.passa(4); await respira(40); t.igual("  e volta sozinha, sem mudar a vez nem recarregar", p.painel(), "Bento Lima: B");
  vezDe(VULTO); p.rede.tropecar.ler_imagem_do_turno = 99; await p.passa(); await respira(400); const caiu = p.painel(); p.rede.tropecar.ler_imagem_do_turno = 0; await p.passa(4); await respira(40); t.igual("  a de uma criação também", [caiu, p.painel()], ["Vulto: V", "Vulto: X"]);
});
await caso("S", async () => {
  /* O servidor responde que falhou: cada tentativa é um pedido só. */
  let falha = true; const Q = (c) => falha && c.acao === "ler_fotos" ? { ok: false, erro: "servidor_falhou" } : C(c); Q.id = C.id; const p = await abrir(Q); await respira(300); p.imagens();
  const vezes = []; for (let i = 1; i <= 40; i++) { if (i % 3 === 0) pv(cora, i); await p.passa(); await respira(8); if (p.imagens()) vezes.push(i * 8); } const passos = vezes.map((x, i) => x - (vezes[i - 1] || 0));
  t.ok("S · falha por 5 minutos, com outras coisas mudando: tentativas cada vez mais espaçadas, até 1 minuto", vezes.length >= 4 && vezes.length <= 9 && passos.slice(-2).every((x) => x >= 56 && x <= 72), JSON.stringify(vezes));
  falha = false; await p.passa(9); t.igual("  e aparece quando a rede volta", p.painel(), "Bento Lima: A"); p.imagens(); await p.passa(6); t.igual("  sem sobra de tentativas", p.imagens(), 0);
  falha = true; foto(bento, "B"); await p.passa(); await respira(300); vezDe(CORA); await p.passa(); p.imagens(); await p.passa(12); t.igual("  e a que ninguém mais mostra não é tentada", p.imagens(), 0);
});
await caso("T", async () => {
  const p = await abrir(C); vezDe(VULTO); let soltar; p.rede.depois.ler_imagem_do_turno = () => new Promise((r) => { soltar = r; }); await p.passa(); const velha = soltar; vezDe(VULTO2); await p.passa(); await respira(30); const antes = p.painel(); velha(); await respira(40); t.igual("T · a de quem já passou chega depois: fica quem está com a vez", [antes, p.painel()], ["Vulto: K", "Vulto: K"]);
  vezDe(CORA); await p.passa(); foto(bento, "B"); vezDe(BENTO); let s2; p.rede.depois.ler_fotos = () => new Promise((r) => { s2 = r; }); await p.passa(); foto(bento, "C"); await p.passa(); s2(); await respira(80); t.igual("U · a foto trocada com a busca no ar: a de antes não aparece", p.painel(), "Bento Lima: C"); await p.passa(3); t.igual("  nem depois", p.painel(), "Bento Lima: C");
});
await caso("vez", async () => {
  /* O turno anda no servidor antes de a página saber: a resposta é de outro. */
  const p = await abrir(C); vezDe(VULTO); p.rede.antes.ler_imagem_do_turno = () => { vezDe(VULTO2); }; await p.passa(); const antes = p.painel(); await p.passa(); t.igual("T · a resposta que veio de outro participante vai para ele, e a tela acompanha a vez", [antes, p.painel()], ["Vulto: V", "Vulto: K"]);
});
await caso("V", async () => {
  for (const [que, fim, tela] of [["encerrado", () => ops({ tipo: "estado", valor: "encerrado" }), "Combate encerrado."], ["excluído", () => bom(A({ acao: "excluir_combate", campanhaId: m, combateId: luta })), "nenhum"], ["escondido de novo", () => ops({ tipo: "visiveis", lista: [B.id] }), "nenhum"]]) {
    restaurar(PRONTA); semExecucao(); const p = await abrir(C); vezDe(VULTO); let soltar; p.rede.depois.ler_imagem_do_turno = () => new Promise((r) => { soltar = r; }); await p.passa(); fim(); await p.passa(); const antes = p.painel(); soltar(); await respira(40); await p.passa(2);
    t.igual("V · " + que + " com a busca no ar: o painel antigo não volta", [antes, p.painel()], [tela, tela]);
  }
});
await caso("W", async () => {
  const p = await abrir(C); p.imagens(); const put = G.CacheService.getScriptCache(), get = put.get, getAll = put.getAll; ambiente.cache.clear(); foto(bento, "B"); await p.passa(3, 61000); t.igual("W · o cache do servidor esvaziado: a foto nova aparece", p.painel(), "Bento Lima: B");
  put.get = () => null; put.getAll = () => ({}); try { p.imagens(); await p.passa(6, 61000); const n = p.imagens(); foto(bento, "C"); await p.passa(2, 61000); t.igual("  e sem ele responder nada: também, sem repetir a imagem a cada minuto", [n, p.painel()], [0, "Bento Lima: C"]); } finally { put.get = get; put.getAll = getAll; }
});
await caso("lista", async () => {
  const p = await abrir(C, { aba: "Visão geral" }); p.rede.cortar.listar_personagens_campanha = 99; await p.aba("Combate"); await respira(500); const antes = [p.painel(), p.imagens()]; p.rede.cortar.listar_personagens_campanha = 0; await p.passa(5); await respira(60);
  t.igual("R · a lista da mesa falhou ao abrir: a foto vem pelo outro caminho, e continua quando ela volta", [antes, p.painel()], [["Bento Lima: A", 1], "Bento Lima: A"]);
});

/* A busca de `de` sai, a vez passa para `para` antes de ela chegar ao servidor,
   e a resposta, que já é de `para`, fica presa. */
t.grupo("A resposta presa de uma busca antiga");
async function presa(de, para) {
  const p = await abrir(C); vezDe(CORA); await p.passa(); vezDe(de); p.rede.antes.ler_imagem_do_turno = () => { vezDe(para); };
  p.rede.depois.ler_imagem_do_turno = () => new Promise((r) => { p.solta = r; }); await p.passa(1, 100); if (!p.solta) throw new Error("a busca não ficou presa");
  p.soltar = async () => { p.solta(); await respira(500); };
  return p;
}
const CATALOGO = RETRATO.replace("Zumbi", "Vulto");
await caso("ordem A", async () => {
  const p = await presa(VULTO, VULTO2); imagemDe(copia, "N"); await p.passa(); const antes = p.painel(); await p.soltar(); const logo = p.painel();
  t.igual("ordem A · K, trocada por N, e o K preso chega: fica N, também nos desenhos seguintes", [antes, logo, await p.redesenha()], ["Vulto: N", "Vulto: N", ["Vulto: N"]]);
});
await caso("ordem B", async () => {
  const p = await presa(VULTO, VULTO2); imagemDe(copia, ""); await p.passa(); const antes = p.painel(); await p.soltar(); const logo = p.painel();
  t.igual("ordem B · K, tirada, e o K preso chega: fica o retrato do catálogo", [antes, logo, await p.redesenha()], [CATALOGO, CATALOGO, [CATALOGO]]);
});
await caso("ordem C", async () => {
  const p = await presa(VULTO2, VULTO); imagemDe(vulto, ""); await p.passa(); const antes = p.painel(); await p.soltar(); const logo = p.painel();
  t.igual("ordem C · o mesmo, sem retrato do catálogo: ficam as iniciais", [antes, logo, await p.redesenha()], ["Vulto: V", "Vulto: V", ["Vulto: V"]]);
});
await caso("ordem D", async () => {
  const p = await presa(VULTO, VULTO2); await p.soltar(); p.imagens(); await p.passa(); t.igual("ordem D · a resposta que já é de quem vem depois, ainda sem outra busca: serve, sem pedir de novo", [p.painel(), p.imagens()], ["Vulto: K", 0]);
  /* Os pedidos chegam ao servidor fora da ordem em que saíram: vale a versão. */
  restaurar(PRONTA); semExecucao(); const q = await abrir(C); vezDe(CORA); await q.passa(); vezDe(VULTO); let chega; q.rede.antes.ler_imagem_do_turno = () => new Promise((r) => { chega = r; }); await q.passa(1, 100); vezDe(VULTO2); await q.passa(); const k = q.painel(); imagemDe(copia, "N"); chega(); await respira(60);
  t.igual("  e a que saiu antes, mas foi atendida depois, com a imagem mais nova: vale ela", [k, q.painel(), await q.redesenha(2)], ["Vulto: K", "Vulto: N", ["Vulto: N"]]);
});
await caso("ordem E", async () => {
  const p = await presa(VULTO, VULTO2); imagemDe(copia, "N"); await p.passa(); vezDe(CORA); await p.passa(); await p.soltar(); const outra = p.painel(); vezDe(VULTO2); await p.passa(); t.igual("ordem E · o K preso chega na vez de Cora: a tela é a dela, e na volta aparece N", [outra, p.painel()], ["Cora Dias: CD", "Vulto: N"]);
});
await caso("ordem F", async () => {
  const p = await abrir(C); vezDe(VULTO2); await p.passa(); andar(130000); p.rede.depois.ler_imagem_do_turno = () => new Promise((r) => { p.solta = r; }); pv(cora, 5); await p.passa();
  imagemDe(copia, "N"); vezDe(VULTO); p.rede.antes.ler_imagem_do_turno = () => { vezDe(VULTO2); }; await p.passa(); await p.passa(); const antes = p.painel(); p.solta(); await respira(40); t.igual("ordem F · “é a mesma” (K) chega depois de N, que veio por outra busca: fica N", [antes, p.painel()], ["Vulto: N", "Vulto: N"]);
  andar(130000); let solta; p.rede.depois.ler_imagem_do_turno = () => new Promise((r) => { solta = r; }); pv(cora, 6); await p.passa(); imagemDe(copia, "M"); andar(130000); solta(); await respira(40); pv(cora, 7); await p.passa();
  t.igual("  a confirmação que demorou mais que o prazo não vale por outro prazo: a troca aparece", p.painel(), "Vulto: M");
});
await caso("ordem G", async () => {
  const p = await presa(VULTO, VULTO2); imagemDe(copia, "N"); await p.passa(); p.rede.perder.ler_imagem_do_turno = 99; await p.soltar(); p.rede.perder.ler_imagem_do_turno = 0; const logo = p.painel(); p.imagens(); const v = await p.redesenha(6);
  t.igual("ordem G · a antiga falha depois do sucesso da nova: N fica, sem tentativa a mais", [logo, v, p.imagens()], ["Vulto: N", ["Vulto: N"], 0]);
});
await caso("ordem H", async () => {
  const cai = async (p) => { p.rede.cortar.ler_imagem_do_turno = 99; await p.passa(); await respira(500); };
  let p = await presa(VULTO, VULTO); vezDe(VULTO2); await cai(p); const n = p.imagens(); await p.soltar(); const pediu = p.imagens(); p.rede.cortar.ler_imagem_do_turno = 0; const antes = p.painel(); await p.passa(4); await respira(40);
  t.igual("ordem H · a nova falha, a antiga (de outra criatura) chega: não apressa a nova tentativa, e ela acontece", [n > 0, antes, pediu, p.painel()], [true, "Vulto: V", 0, "Vulto: K"]); p.imagens(); await p.redesenha(6); t.igual("  sem sobra", p.imagens(), 0);
  restaurar(PRONTA); semExecucao(); p = await presa(VULTO, VULTO2); await cai(p); const vazio = p.painel(); await p.soltar(); p.rede.cortar.ler_imagem_do_turno = 0; const logo = p.painel(); p.imagens(); t.igual("  e a antiga que já traz a de quem está com a vez serve", [vazio, logo, await p.redesenha(6), p.imagens()], ["Vulto: V", "Vulto: K", ["Vulto: K"], 0]);
});
await caso("ordem I", async () => {
  const p = await abrir(C), sol = []; vezDe(CORA); await p.passa(); const prende = () => { p.rede.depois.ler_imagem_do_turno = () => new Promise((r) => { sol.push(r); }); };
  prende(); vezDe(VULTO); await p.passa(); prende(); vezDe(VULTO2); await p.passa(); vezDe(VULTO); await p.passa(); sol[1](); await respira(40); const so2 = p.painel(); sol[0](); await respira(40); const volta = p.painel(); vezDe(VULTO2); await p.passa(); const b = p.painel(); vezDe(VULTO); await p.passa();
  t.igual("ordem I · A, B, A, com as respostas ao contrário: cada um com a sua", [so2, volta, b, p.painel()], ["Vulto: V", "Vulto: X", "Vulto: K", "Vulto: X"]);
});
await caso("ordem I, sem ver", async () => {
  const p = await presa(VULTO, VULTO2); await p.soltar(); const antes = p.painel(); p.imagens(); vezDe(VULTO); await p.passa(2); t.igual("  a vez foi a B e voltou a A sem a página ver: a de A é pedida, uma vez", [antes, p.painel(), p.imagens()], ["Vulto: V", "Vulto: X", 1]);
});
await caso("ordem J", async () => {
  for (const [que, fim, tela] of [["encerrado", () => ops({ tipo: "estado", valor: "encerrado" }), "Combate encerrado."], ["escondido", () => ops({ tipo: "visiveis", lista: [B.id] }), "nenhum"], ["excluído", () => bom(A({ acao: "excluir_combate", campanhaId: m, combateId: luta })), "nenhum"]]) {
    restaurar(PRONTA); semExecucao(); const p = await presa(VULTO, VULTO2); fim(); await p.passa(); const antes = p.painel(); await p.soltar(); await p.passa(2); t.igual("ordem J · " + que + " com a resposta presa: o painel não volta", [antes, p.painel()], [tela, tela]);
  }
});

t.grupo("Quem pode ver");
await caso("X", async () => {
  let p = await abrir(C); ops({ tipo: "visiveis", lista: [B.id] }); await p.passa(); t.igual("X · deixou de ver o combate: o painel sai", [p.painel(), p.texto().includes("Bento")], ["nenhum", false]);
  restaurar(PRONTA); semExecucao(); p = await abrir(C); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B)] })); await p.passa(); t.igual("  saiu da campanha: também, e nada mais é pedido", p.painel(), "nenhum"); p.imagens(); await p.passa(3); t.igual("  ", p.imagens(), 0);
});
await caso("Y", async () => {
  const p = await abrir(C), chave = "rama.img." + p.G.RAMAImagens._chave("foto", bento, bom(C({ acao: "listar_personagens_campanha", campanhaId: m })).dados.find((x) => x.id === bento).fotoVersao), guardado = { [chave]: p.guardado.getItem(chave) }; t.ok("(a foto ficou guardada neste navegador)", JSON.stringify(guardado).includes(F("A")), Object.keys(guardado).join());
  for (const [quem, Q] of [["a de quem assiste", D], ["a de fora", E]]) { let q = null; try { q = await abrirCampanha(Q, m, { modulos: ["ordem/criaturas", "imagens"] }); } catch { /* sem abas */ } if (q) { Object.entries(guardado).forEach(([k, v]) => q.G.localStorage.setItem(k, v)); await q.sincronizar().catch(() => {}); } t.ok("Y · outra conta no mesmo navegador, " + quem + ": a foto guardada não aparece", !q || (!q.casca.querySelector(".combate__painel--turno") && !q.casca.querySelectorAll("img").some((i) => (i.getAttribute("src") || "").includes(F("A"))))); }
  p.rede.conta = B; const n = p.rede.corpos.length; foto(bento, "B"); await p.passa(3); t.ok("  e a página da conta anterior não pede mais nada em nome da nova", !p.rede.corpos.slice(n).some((c) => PEDEM.includes(c.acao)));
});
await caso("Z", async () => {
  t.igual("Z · quem pede a imagem: mestre e jogadores; quem assiste e quem está de fora, não", [A, B, C, D, E].map((Q) => noTurno(Q).ok), [true, true, true, false, false]);
  const r = noTurno(C).dados; t.igual("  a resposta: quem, a imagem e a versão dela, e mais nada", Object.keys(r).sort(), ["imagem", "participanteId", "tipo", "versao"]);
  const igual = noTurno(C, { participanteId: BENTO, versao: r.versao }).dados; t.igual("  com a versão que já se tem: sem a imagem", igual, { participanteId: BENTO, tipo: "personagem", versao: r.versao, mesma: true });
  vezDe(CORA); const outra = noTurno(C, { participanteId: BENTO, personagemId: bento, versao: r.versao }).dados; t.igual("  pedir por outra pessoa não a traz: vale quem está com a vez", [outra.participanteId, outra.imagem, outra.mesma], [CORA, "", undefined]);
  vezDe(VULTO); const v = noTurno(C, { participanteId: VULTO, versao: r.versao }).dados; t.igual("  a versão de outra imagem não vale", [v.imagem, v.mesma], [F("X"), undefined]);
  vezDe(ZUMBIS); const doJogador = doCombate(C); t.igual("  a do catálogo: o combate diz qual retrato, e só de quem está com a vez", [doJogador.ativo, noTurno(C).dados.retratoCatalogo], [{ participanteId: ZUMBIS, tipo: "criatura", nome: "Zumbi", retrato: ZUMBI }, ZUMBI]);
  vezDe(VULTO2); const texto = JSON.stringify(doCombate(C)) + JSON.stringify(noTurno(C)); t.ok("  sem snapshot, vida, anotação ou id da criação", !/SEGREDO|snapshot|origem|77|99/.test(texto.replace(/"(rev|criadoEm|atualizadoEm|versao)":("[^"]*"|\d+)/g, "").replaceAll(luta, "").replaceAll(bento, "").replaceAll(cora, "")) && !texto.includes(copia) && !texto.includes(vulto), texto.slice(0, 300));
  ops({ tipo: "visiveis", lista: [B.id] }); t.igual("  combate escondido: recusado, também para quem diz a versão", [noTurno(C).erro, noTurno(C, { participanteId: VULTO2, versao: "x" }).erro], ["nao_encontrado", "nao_encontrado"]);
});
await caso("saiu", async () => {
  const p = await abrir(C); p.imagens(); bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: bento, vincular: false })); await p.passa(2); t.igual("quem saiu da mesa e ficou no combate: a mesma foto, agora por ler_imagem_do_turno, uma vez", [p.painel(), p.imagens()], ["Bento Lima: A", 1]);
  await p.passa(2); t.igual("  ", p.imagens(), 0);
});
if (COM_SERVICO) escrever("\n(com o serviço avançado do Sheets)");
t.fim();
