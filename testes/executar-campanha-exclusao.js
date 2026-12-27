/* =====================================================================
   R.A.M.A. — testes: excluir uma campanha, e o que as antigas deixaram
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-campanha-exclusao.js
       deno run --allow-read testes/executar-campanha-exclusao.js --servico-avancado

   O backend de verdade no Apps Script simulado. A campanha passou por todos os
   sistemas e tem alguma coisa em cada aba; ao lado, outra igual, que não pode
   mudar. A exclusão é encerrada em cada gravação, a recuperação também, com e
   sem o buffer perdido; uma leitura falha; a conta do dono é excluída no meio.

   Toda aba que guarde ou cite dado de campanha diz no esquema (`campanha`, em
   Dados.gs) o que acontece com as linhas dela. A que não disser é apontada
   aqui.

   O que isto NÃO prova: o simulador imita as garantias documentadas do
   Google, não as mede. Dados sintéticos.
   ===================================================================== */

import { ambiente, t, A, B, C, entrar, folha, linhasDe, fotografar, restaurar, personagens, PRONTO, COM_SERVICO } from "./biblioteca-cenario.js";
import { ABAS, bom, campanhaCheia, combatesDe, combateGrande, comRelogioLento, conta, documento, mudarCabecalho, noCaminho, novaFicha, novaMesa, oid, restos, rolar, semExecucao } from "./campanha-cenario.js";

const G = globalThis;
restaurar(PRONTO);
const SENHA = "palavra-passe-sintetica";
G.criarUsuario("chefe", "Chefe", "senha-de-teste");
const Ch = entrar("chefe");
ambiente.propriedades.set("RAMA_ADMIN_LOGIN", "chefe"); ambiente.propriedades.set("RAMA_ADMIN_SENHA", SENHA); G.configurarAdministrador();
const chave = bom(Ch({ acao: "admin_entrar", senha: SENHA })).dados.chave;
const adm = (corpo) => Ch(Object.assign({ adminChave: chave }, corpo));

const alvo = campanhaCheia(A, "Mesa que sai", [[A, personagens.otto], [B, personagens.dele]]);
const outra = campanhaCheia(A, "Mesa que fica", [[A, personagens.iris]]);
novaMesa(B, "Mesa do Beto");
/* As rolagens das duas intercaladas, para a exclusão não achar uma faixa só. */
for (let i = 0; i < 8; i++) { bom(rolar(A, i % 2 ? alvo : outra)); }
const cs = combatesDe(alvo), registros = [alvo, ...["CAMPANHA_DOCUMENTOS", "CAMPANHA_COMBATES", "CAMPANHA_NOTAS", "CAMPANHA_ROLAGENS"].flatMap((a) => linhasDe(a).filter((l) => l.campanhaId === alvo).map((l) => l.id))];
semExecucao();
const CHEIO = fotografar(), INTEIRA = JSON.stringify(restos(alvo, cs));

const excluir = (F, m) => (F || A)({ acao: "excluir_campanha", campanhaId: m || alvo });
/* Tudo o que não é da campanha que sai, linha por linha. O vínculo das fichas
   dela é o que muda nelas. */
const semVinculo = (l) => l.campanhaId === alvo ? Object.assign(l, { campanhaId: "" }) : l;
const ANOTA = ["SESSOES", "ORGANIZACAO_CONTAS", "ADMIN_OPERACOES", "ADMIN_AUDITORIA"];
const doResto = () => JSON.stringify(ABAS.filter((a) => !ANOTA.includes(a)).map((a) => [a, linhasDe(a).filter((l) => !(a === "CAMPANHAS" ? l.id === alvo : a === "CAMPANHA_COMBATES_BLOCOS" ? cs.has(l.combateId) : a !== "PERSONAGENS" && l.campanhaId === alvo)).map(semVinculo)]));
const RESTO = doResto();
const acabou = () => !Object.keys(restos(alvo, cs)).length && doResto() === RESTO;
const oque = () => JSON.stringify(restos(alvo, cs)) + (doResto() === RESTO ? "" : " e o resto mudou");

/* ---------- o contrato ---------- */

t.grupo("Cada aba diz o que acontece com ela quando a campanha acaba");
{
  const CITA = /^(campanha|mesa|combate|documento|nota|rolagem)Id$/, d = (a) => G.ABAS[a];
  t.igual("nenhuma aba com dado de campanha sem decisão", ABAS.filter((a) => (/^CAMPANHA/.test(a) || d(a).colunas.some((c) => CITA.test(c))) && !d(a).campanha), []);
  t.igual("  nem uma decisão que não exista", ABAS.filter((a) => d(a).campanha && !["raiz", "sai", "solta", "fica"].includes(d(a).campanha)), []);
  t.igual("só uma raiz", ABAS.filter((a) => d(a).campanha === "raiz"), ["CAMPANHAS"]);
  t.igual("a que sai diz de que campanha é, na linha ou pelo registro que cita", ABAS.filter((a) => {
    const pai = d(a).pai && G.ABAS[d(a).pai.aba];
    return d(a).campanha === "sai" && !d(a).colunas.includes("campanhaId") && !(pai && pai.campanha === "sai" && pai.colunas.includes("campanhaId"));
  }), []);
  t.igual("  e a coluna que cita o registro existe", ABAS.filter((a) => d(a).pai && (!d(a).colunas.includes(d(a).pai.coluna) || !G.ABAS[d(a).pai.aba])), []);
  t.igual("a que só perde o vínculo tem o vínculo", ABAS.filter((a) => d(a).campanha === "solta" && !d(a).colunas.includes("campanhaId")), []);
  const tem = restos(alvo, cs);
  t.igual("a campanha do teste tem linha em toda aba que sai ou se solta", ABAS.filter((a) => ["raiz", "sai", "solta"].includes(d(a).campanha) && !tem[a]), []);
  /* A que esquecer de declarar aparece aqui, em qualquer nome de coluna. */
  const nova = Object.assign({}, G.ABAS, { CAMPANHA_MAPAS: { nome: "CAMPANHA_MAPAS", colunas: ["campanhaId", "dadosJson"], chave: "campanhaId" } });
  t.ok("uma aba nova sem decisão seria apontada", Object.keys(nova).some((a) => nova[a].colunas.includes("campanhaId") && !nova[a].campanha));
}

/* ---------- a exclusão inteira ---------- */

t.grupo("Excluir");
{
  t.igual("só quem criou", [B, C].map((F) => excluir(F).erro), ["nao_encontrado", "nao_encontrado"]);
  t.ok("  e a tentativa não muda nada", JSON.stringify(restos(alvo, cs)) === INTEIRA);
  const r = excluir();
  t.igual("termina no próprio pedido", r, { ok: true, dados: { estado: "concluida" } });
  t.ok("não sobra nada dela em aba nenhuma, dos onze sistemas ou não", !Object.keys(restos(alvo, cs)).length, oque());
  t.ok("a outra campanha, as fichas e as outras contas ficam iguais", doResto() === RESTO);
  /* Nem dentro de um JSON. O conteúdo da ficha guarda o id da última gravação;
     quem diz onde ela está é a coluna. */
  const onde = ABAS.filter((a) => !["PERSONAGENS_BLOCOS"].includes(a) && linhasDe(a).some((l) => registros.some((x) => Object.values(l).some((v) => String(v).includes(x)))));
  t.igual("nenhuma célula cita a campanha, os documentos, os combates, as notas ou as rolagens dela", onde, []);
  t.ok("  nem uma propriedade", ![...ambiente.propriedades].some(([k, v]) => (k + v).includes(alvo)));
  t.ok("as fichas abrem, sem campanha", [[A, personagens.otto], [B, personagens.dele]].every(([F, p]) => { const f = F({ acao: "ler_personagem", personagemId: p }); return f.ok && !f.dados.campanhaId; }));
  const antes = JSON.stringify(fotografar().folhas.map(([, l]) => l));
  t.igual("de novo: não há mais o que excluir", excluir().erro, "nao_encontrado");
  t.ok("  e nada se grava", JSON.stringify(fotografar().folhas.map(([, l]) => l)) === antes);
  t.igual("ninguém mais abre nem grava nela", [A({ acao: "ler_campanha", campanhaId: alvo }).erro, rolar(B, alvo).erro, A({ acao: "salvar_documento", campanhaId: alvo, dados: { nome: "Outro" } }).erro], ["nao_encontrado", "nao_encontrado", "nao_encontrado"]);
}

/* ---------- interrompida ---------- */

t.grupo("Encerrada em cada gravação");
const morta = (vez, perderBuffer, fn) => { ambiente.matarEm({ escritas: true, vez, perderBuffer }); fn(); const m = ambiente.novaExecucao(); ambiente.removerGanchos(); return m; };
{
  const antes = [], ruins = []; let depois = 0, casos = 0;
  for (const perder of [false, true]) for (let vez = 1; vez < 120; vez++) {
    restaurar(CHEIO);
    if (!morta(vez, perder, excluir)) break;
    casos++;
    const aqui = vez + (perder ? "b" : ""), marcada = !linhasDe("CAMPANHAS").some((l) => l.id === alvo && l.visibilidade !== "excluindo");
    if (!marcada) {
      /* Não foi aceita: a campanha está inteira, e funciona. */
      antes.push(aqui);
      if (JSON.stringify(restos(alvo, cs)) !== INTEIRA || !A({ acao: "ler_campanha", campanhaId: alvo }).ok || !rolar(B, alvo).ok) ruins.push(aqui + " não ficou inteira");
      continue;
    }
    depois++;
    /* Foi aceita: não existe para ninguém, e outro aparelho termina. */
    const erros = [A({ acao: "ler_campanha", campanhaId: alvo }), B({ acao: "ler_campanha", campanhaId: alvo }), rolar(B, alvo), A({ acao: "salvar_campanha", campanhaId: alvo, dados: { nome: "Volta" } })].map((r) => r.erro);
    if (erros.some((e) => e !== "nao_encontrado")) ruins.push(aqui + " ainda se usa: " + erros);
    if (B({ acao: "listar_campanhas" }).dados.some((c) => c.id === alvo)) ruins.push(aqui + " aparece na lista do beto");
    const lista = entrar("ana")({ acao: "listar_campanhas" });
    if (!lista.ok || lista.excluindo || lista.dados.some((c) => c.id === alvo) || !lista.dados.some((c) => c.id === outra)) ruins.push(aqui + " a lista da ana: " + JSON.stringify(lista).slice(0, 120));
    if (!acabou()) ruins.push(aqui + " sobrou " + oque());
  }
  t.igual("antes de aceita, a campanha está inteira; depois, outro aparelho da mesma conta termina (" + casos + " pontos)", ruins, []);
  t.ok("  os dois lados aconteceram", antes.length >= 2 && depois > 40, antes.length + " antes, " + depois + " depois");
}
{
  const ruins = []; let casos = 0;
  for (const perder of [false, true]) for (let vez = 3; vez < 120; vez += 2) {
    restaurar(CHEIO);
    if (!morta(vez, perder, excluir)) break;
    for (let j = 1; j < 120; j += 3) {
      const meio = fotografar();
      const parou = morta(j, !perder, excluir);
      if (parou) { casos++; if (!excluir().ok && linhasDe("CAMPANHAS").some((l) => l.id === alvo)) ruins.push([vez, j]); }
      if (!acabou()) ruins.push([vez, j, oque()]);
      restaurar(meio);
      if (!parou) break;
    }
  }
  t.igual("a recuperação também é encerrada, em cada gravação dela, e a seguinte termina (" + casos + " casos)", ruins, []);
}
{
  const ruins = []; let casos = 0;
  for (const aba of ABAS.filter((a) => ["raiz", "sai", "solta"].includes(G.ABAS[a].campanha))) for (let vez = 1; vez < 9; vez++) {
    restaurar(CHEIO);
    ambiente.falharUmaVez({ aba, metodo: "getValues", vez });
    const r = excluir(); const sobrou = ambiente.removerGanchos();
    casos++;
    const inteira = JSON.stringify(restos(alvo, cs)) === INTEIRA;
    if (r.ok ? r.dados.estado === "concluida" && !acabou() : !inteira) { ruins.push([aba, vez, JSON.stringify(r), oque()]); continue; }
    if (r.ok && r.dados.estado === "limpando") { bom(A({ acao: "listar_campanhas" })); if (!acabou()) ruins.push([aba, vez, "não terminou", oque()]); }
  }
  t.igual("uma leitura que falha não vale por “não há nada”: ou não começou, ou fica o resto, ou acabou (" + casos + " casos)", ruins, []);
}
{
  /* As colunas que dizem de quem é cada linha, com o nome perdido. A posição
     continua sendo delas, e a exclusão acha as linhas do mesmo jeito. */
  const colunas = ABAS.filter((a) => ["sai", "solta"].includes(G.ABAS[a].campanha)).flatMap((a) => { const pai = G.ABAS[a].pai; return pai ? [[a, pai.coluna], [pai.aba, G.ABAS[pai.aba].chave]] : [[a, "campanhaId"]]; });
  const ruins = [], semSaida = [], depois = [];
  for (const [aba, coluna] of colunas) {
    restaurar(CHEIO); let conserta = mudarCabecalho(aba, coluna, ""); const r = excluir(); conserta();
    if (!r.ok || r.dados.estado !== "concluida" || !acabou()) ruins.push(aba + "." + coluna + ": " + JSON.stringify(r) + oque());
    /* Outra coluna ficou no lugar dela: não dá para saber de quem é a linha. */
    const vizinha = G.ABAS[aba].colunas.find((c) => c !== coluna && c !== G.ABAS[aba].chave && c !== "campanhaId");
    restaurar(CHEIO); conserta = mudarCabecalho(aba, coluna, vizinha); const n = excluir(), usa = A({ acao: "ler_campanha", campanhaId: alvo }).ok; conserta();
    if (n.erro !== "instalacao_incompleta" || n.detalhe !== aba + "." + coluna || !usa || JSON.stringify(restos(alvo, cs)) !== INTEIRA || !bom(excluir()).ok || !acabou()) semSaida.push(aba + "." + coluna + ": " + JSON.stringify([n, usa]) + oque());
    /* E o mesmo, já com a exclusão aceita. */
    restaurar(CHEIO); if (!morta(4, false, excluir)) { depois.push("não parou"); continue; }
    conserta = mudarCabecalho(aba, coluna, vizinha); const d = excluir(), parada = linhasDe("CAMPANHAS").some((l) => l.id === alvo && l.visibilidade === "excluindo"); conserta();
    if (!d.ok || d.dados.estado !== "limpando" || !parada || !bom(A({ acao: "listar_campanhas" })) || !acabou()) depois.push(aba + "." + coluna + ": " + JSON.stringify([d, parada]) + oque());
  }
  t.igual("com o nome de uma coluna de vínculo perdido no cabeçalho, nada fica para trás (" + colunas.length + " colunas)", ruins, []);
  t.igual("  com outra coluna no lugar dela, a exclusão nem começa, diz qual é, e a campanha continua em uso", semSaida, []);
  t.igual("  e, se isso acontece depois de aceita, espera o conserto e termina", depois, []);
}

/* ---------- repetida, e o tempo que não chega ---------- */

t.grupo("Repetida, em pedaços e em outro aparelho");
{
  restaurar(CHEIO);
  excluir(); /* a resposta se perdeu */
  const f = fotografar();
  const r = excluir();
  t.ok("a resposta se perdeu e a pessoa pede de novo: nada acontece outra vez", r.erro === "nao_encontrado" && acabou() && JSON.stringify(fotografar().folhas.map(([, l]) => l)) === JSON.stringify(f.folhas.map(([, l]) => l)));
}
{
  restaurar(CHEIO);
  /* Cada consulta ao relógio leva 6 s: um pedaço por pedido. */
  const lento = (fn) => comRelogioLento(6000, fn);
  const estados = [], tamanhos = []; let voltas = 0;
  const r = lento(() => excluir());
  estados.push(r.dados && r.dados.estado); tamanhos.push(Object.keys(restos(alvo, cs)).length);
  t.igual("sem tempo para tudo, a resposta diz que foi aceita e que ainda falta", estados[0], "limpando");
  t.ok("  a campanha já não existe para ninguém", A({ acao: "ler_campanha", campanhaId: alvo }).excluindo === true && !B({ acao: "ler_campanha", campanhaId: alvo }).excluindo && rolar(A, alvo).erro === "nao_encontrado");
  const lista = lento(() => entrar("ana")({ acao: "listar_campanhas" }));
  t.ok("  a lista da ana, em outro aparelho, leva mais um pedaço e diz o que falta", lista.ok && JSON.stringify(lista.excluindo) === JSON.stringify([{ id: alvo, nome: "Mesa que sai" }]) && !lista.dados.some((c) => c.id === alvo) && Object.keys(restos(alvo, cs)).length < tamanhos[0]);
  const deOutro = B({ acao: "listar_campanhas" });
  t.ok("  a do beto não a mostra, nem diz nada", deOutro.ok && deOutro.excluindo === undefined && !deOutro.dados.some((c) => c.id === alvo));
  while (++voltas < 60) { const x = lento(() => excluir()); if (!x.ok || x.dados.estado === "concluida") break; }
  t.ok("  pedir de novo sempre anda, e uma hora termina", voltas < 60 && acabou(), voltas + " pedidos, " + oque());
}
{
  restaurar(CHEIO);
  ambiente.trava.negar = true;
  const r = excluir(); ambiente.trava.negar = false;
  t.ok("o servidor ocupado: não começou, e a campanha está inteira", r.erro === "ocupado" && JSON.stringify(restos(alvo, cs)) === INTEIRA && A({ acao: "ler_campanha", campanhaId: alvo }).ok);
}
{
  restaurar(CHEIO);
  let segunda = null;
  const r = noCaminho(() => excluir(), () => { segunda = excluir(); });
  t.ok("dois pedidos juntos: uma exclusão só", segunda.ok && !r.ok && r.erro === "nao_encontrado" && acabou(), JSON.stringify([segunda, r]));
}
{
  restaurar(CHEIO);
  morta(3, false, excluir);
  const x = novaMesa(A, "Mesa que sai"), feitas = [];
  bom(rolar(A, x)); feitas.push(documento(A, x, "Mapa"));
  semExecucao(); bom(A({ acao: "listar_campanhas" }));
  t.ok("uma campanha nova com o mesmo nome não é tocada pela limpeza", !Object.keys(restos(alvo, cs)).length && restos(x, new Set()).CAMPANHA_ROLAGENS === 1 && restos(x, new Set()).CAMPANHA_DOCUMENTOS === 1);
}

/* ---------- grande ---------- */

t.grupo("Uma campanha grande");
{
  restaurar(CHEIO);
  const grande = novaMesa(A, "Grande"), vizinha = novaMesa(A, "Vizinha"), fichas = [];
  bom(A({ acao: "salvar_participantes", campanhaId: grande, membros: [conta(B), conta(C)] }));
  for (let i = 0; i < 30; i++) fichas.push(novaFicha([A, B, C][i % 3], "Ficha " + i, grande));
  const inserir = (aba, linhas) => { semExecucao(); G.inserirLinhas(G.ABAS[aba], linhas); };
  const agora = "2026-12-24T00:00:00.000Z", doc = (m, i) => ({ id: m.slice(0, 8) + "-doc-" + i, campanhaId: m, nome: "Documento " + i, descricao: "Sintético.", visiveisJson: "[]", criadoEm: agora, atualizadoEm: agora, rev: 1 });
  inserir("CAMPANHA_DOCUMENTOS", Array.from({ length: 400 }, (_, i) => doc(i % 2 ? grande : vizinha, i)));
  inserir("CAMPANHA_DOCUMENTOS_IMAGENS", Array.from({ length: 60 }, (_, i) => ({ documentoId: (i % 2 ? grande : vizinha).slice(0, 8) + "-doc-" + i, campanhaId: i % 2 ? grande : vizinha, imagem: "data:image/png;base64,AAAA", atualizadoEm: agora })));
  inserir("CAMPANHA_ROLAGENS", Array.from({ length: 6000 }, (_, i) => ({ id: "grande-rol-" + i, campanhaId: i % 2 ? grande : vizinha, autorUserId: A.id, tipo: "outro", nome: "Teste", visibilidade: "publica", criadoEm: agora, dadosJson: "{}" })));
  for (let i = 0; i < 3; i++) combateGrande(A, grande, "Combate " + i);
  semExecucao();
  const combates = combatesDe(grande), tinha = restos(grande, combates), daVizinha = JSON.stringify(restos(vizinha, new Set()));
  t.ok("30 fichas, 200 documentos, 3.000 rolagens espalhadas e combates em blocos", tinha.PERSONAGENS === 30 && tinha.CAMPANHA_DOCUMENTOS === 200 && tinha.CAMPANHA_ROLAGENS === 3000 && tinha.CAMPANHA_COMBATES_BLOCOS >= 3, JSON.stringify(tinha));
  let voltas = 0, r = comRelogioLento(900, () => excluir(A, grande));
  while (r.ok && r.dados.estado === "limpando" && ++voltas < 40) r = comRelogioLento(900, () => excluir(A, grande));
  t.ok("sai em mais de um pedido, e termina", voltas >= 1 && r.ok && r.dados.estado === "concluida" && !Object.keys(restos(grande, combates)).length, voltas + " a mais");
  t.ok("  a vizinha continua com tudo", JSON.stringify(restos(vizinha, new Set())) === daVizinha);
  t.ok("  as trinta fichas continuam, sem campanha", linhasDe("PERSONAGENS").filter((l) => fichas.includes(l.id) && l.campanhaId === "").length === 30);
  t.igual("  as rolagens da vizinha continuam na ordem", linhasDe("CAMPANHA_ROLAGENS").filter((l) => l.campanhaId === vizinha).map((l) => l.id), Array.from({ length: 3000 }, (_, i) => "grande-rol-" + 2 * i));
}

/* ---------- a conta do dono sai ao mesmo tempo ---------- */

t.grupo("A conta de quem criou é excluída ao mesmo tempo");
const relogio = Date.now;
function excluirConta(quem, aoComecar) {
  let salto = 0; Date.now = () => relogio() + salto;
  try {
    const o = oid("op-adm"), p = adm({ acao: "admin_preparar", comando: "conta.excluir", args: { conta: quem }, operacaoId: o });
    if (!p.ok) return p;
    let r = adm({ acao: "admin_executar", comando: "conta.excluir", args: p.dados.args, operacaoId: o, confirmacao: p.dados.confirmacao });
    for (let i = 0; r.ok && r.dados.estado === "em_andamento" && i < 60; i++) {
      if (aoComecar) aoComecar(i, r.dados);
      const x = adm({ acao: "admin_lote", operacaoId: o, passo: r.dados.rotina.passo });
      if (!x.ok && ambiente.novaExecucao()) { salto += 125000; continue; }
      if (!x.ok) return x;
      r = x; salto += r.espere || 0;
    }
    return r;
  } finally { Date.now = relogio; }
}
const DELA = [alvo, outra], csDela = new Set([...cs, ...combatesDe(outra)]);
const deTerceiros = () => JSON.stringify(ABAS.filter((a) => !ANOTA.includes(a) && a !== "USUARIOS").map((a) => [a, linhasDe(a).filter((l) => l.ownerId === B.id || l.ownerId === C.id || l.userId === C.id && a === "PERFIS").map((l) => DELA.includes(l.campanhaId) ? Object.assign(l, { campanhaId: "" }) : l)]));
{
  restaurar(CHEIO);
  const terceiros = deTerceiros(), ruins = []; let casos = 0;
  for (let vez = 3; vez < 60; vez += 6) {
    restaurar(CHEIO);
    if (!morta(vez, vez % 4 === 1, excluir)) break;
    casos++;
    const r = excluirConta("ana");
    if (!r.ok || r.dados.estado !== "concluida" || Object.keys(restos(DELA, csDela)).length || deTerceiros() !== terceiros) ruins.push([vez, JSON.stringify(r).slice(0, 160), JSON.stringify(restos(DELA, csDela))]);
  }
  t.igual("a exclusão da campanha parou, e a da conta a termina, sem tocar no que é dos outros (" + casos + " pontos)", ruins, []);
}
{
  const ruins = []; let casos = 0;
  restaurar(CHEIO); const terceiros = deTerceiros();
  for (let k = 1; k < 80; k += 4) {
    restaurar(CHEIO); let armou = false;
    const r = excluirConta("ana", (i) => { if (!i && !armou) { armou = true; ambiente.matarEm({ escritas: true, vez: k, perderBuffer: k % 8 === 1 }); } });
    ambiente.removerGanchos(); casos++;
    if (!r.ok || r.dados.estado !== "concluida" || Object.keys(restos(DELA, csDela)).length || deTerceiros() !== terceiros) ruins.push([k, JSON.stringify(r).slice(0, 160), JSON.stringify(restos(DELA, csDela))]);
  }
  t.igual("a da conta é encerrada no meio das campanhas e a mesma rotina termina (" + casos + " pontos)", ruins, []);
}
{
  restaurar(CHEIO);
  let r2 = null;
  const r = excluirConta("ana", (i) => { if (i === 0) r2 = excluir(); });
  t.ok("a conta bloqueada não exclui mais nada por conta própria, e a rotina termina", r2 && !r2.ok && r.ok && r.dados.estado === "concluida" && !Object.keys(restos(DELA, csDela)).length);
}
{
  restaurar(CHEIO);
  const o = oid("op-adm"), p = bom(adm({ acao: "admin_preparar", comando: "conta.excluir", args: { conta: "ana" }, operacaoId: o }));
  bom(excluir());
  const r = adm({ acao: "admin_executar", comando: "conta.excluir", args: p.dados.args, operacaoId: o, confirmacao: p.dados.confirmacao });
  t.ok("a campanha sai entre a pergunta e a confirmação: pede outra confirmação, sem começar", !r.ok && /as campanhas dela/.test(r.mensagem || "") && A({ acao: "sessao" }).ok, JSON.stringify(r).slice(0, 200));
}

/* ---------- as sobras das exclusões antigas ---------- */

t.grupo("O que exclusões antigas deixaram");
/* Como o servidor da v10.0 excluía: a linha dela primeiro, e só as abas que
   ele conhecia. `ate`: em que ponto a execução acabou. */
const CONHECIDAS = ["CAMPANHA_COMBATES_BLOCOS", "CAMPANHA_MEMBROS", "CAMPANHA_ROLAGENS", "CAMPANHA_DOCUMENTOS", "CAMPANHA_DOCUMENTOS_IMAGENS", "CAMPANHA_NOTAS", "CAMPANHA_COMBATES", "CAMPANHA_CAPAS"];
function excluirComoAntes(m, ate) {
  semExecucao();
  const combates = combatesDe(m), tirar = (a, f) => G.apagarLinhas(G.ABAS[a], G.lerLeves(G.ABAS[a]).filter(f).map((l) => l._linha));
  tirar("CAMPANHAS", (l) => l.id === m);
  CONHECIDAS.slice(0, ate).forEach((a) => tirar(a, (l) => a === "CAMPANHA_COMBATES_BLOCOS" ? combates.has(l.combateId) : l.campanhaId === m));
  if (ate === undefined) G.lerLeves(G.ABAS.PERSONAGENS).filter((p) => p.campanhaId === m).forEach((p) => { p.campanhaId = ""; G.atualizarCampos(G.ABAS.PERSONAGENS, p, ["campanhaId"]); });
  semExecucao();
}
const consultar = () => adm({ acao: "admin_consultar", comando: "manutencao.campanhas", args: {} });
const texto = (r) => ((r.dados && r.dados.linhas) || r.linhas || []).map((l) => l.t).join("\n");
const preparar = (o) => adm({ acao: "admin_preparar", comando: "manutencao.limpar-campanhas", args: {}, operacaoId: o });
const executar = (o, p) => adm({ acao: "admin_executar", comando: "manutencao.limpar-campanhas", args: p.dados.args, operacaoId: o, confirmacao: p.dados.confirmacao });
function andar(r) {
  let voltas = 0; const o = r.dados.operacaoId;
  while (r.ok && r.dados.estado === "em_andamento" && ++voltas < 80) r = adm({ acao: "admin_lote", operacaoId: o, passo: r.dados.rotina.passo });
  return Object.assign({ voltas }, r);
}
const tudo = () => JSON.stringify(ABAS.filter((a) => !/^ADMIN_|^SESSOES/.test(a)).map((a) => folha(a).linhas));
{
  restaurar(CHEIO);
  t.ok("sem sobra nenhuma, diz isso", /Nada sobrou de campanhas excluídas/.test(texto(consultar())) && preparar(oid("op-adm")).erro === "nada_a_fazer");
  excluirComoAntes(alvo);
  const eram = restos(alvo, cs), nomes = Object.keys(eram).sort();
  t.igual("a exclusão antiga deixava os onze sistemas", nomes, ["CAMPANHA_BRUTAL", "CAMPANHA_GOBLINS", "CAMPANHA_HACKING", "CAMPANHA_HDA", "CAMPANHA_HEXATOMBE", "CAMPANHA_OBLIVIO", "CAMPANHA_ORDEM2", "CAMPANHA_PERIGOS", "CAMPANHA_TORMENTA20", "CAMPANHA_VAMPIRO", "CAMPANHA_VIAGENS"]);
  const f = tudo(), v = texto(consultar());
  t.ok("o diagnóstico conta por estrutura, com o volume", nomes.every((n) => new RegExp(n + ": 1 linha · 1 campanha · [\\d.]+( mil)? caracteres").test(v)) && /· 11 linhas/.test(v), v);
  t.ok("  sem gravar nada", tudo() === f);
  const o = oid("op-adm"), p = preparar(o);
  t.ok("preparar a limpeza diz o impacto, e também não grava", p.ok && /1 campanha ou registro que não existe mais/.test(p.dados.impacto.join(" ")) && tudo() === f, JSON.stringify(p).slice(0, 300));
  const r = andar(executar(o, p));
  t.ok("confirmada, recolhe todas", r.ok && r.dados.estado === "concluida" && !Object.keys(restos(alvo, cs)).length, JSON.stringify(r).slice(0, 300));
  t.ok("  e a campanha que existe fica igual, com as mesmas estruturas", doResto() === RESTO);
  const g = tudo(), de = executar(o, p);
  t.ok("repetir a mesma confirmação devolve o resultado, sem novo efeito", de.ok && de.repetida && tudo() === g);
  t.ok("e não há mais o que limpar", preparar(oid("op-adm")).erro === "nada_a_fazer");
}
{
  /* Contar não segura a trava. O que sai ou nasce enquanto se conta não é sobra. */
  const ruins = []; let casos = 0;
  for (const [que, mexer] of [["sai", () => excluir(A, outra)], ["nasce", () => bom(rolar(B, novaMesa(B, "Nasce agora")))]]) {
    for (let vez = 1; vez < 120; vez += 4) {
      restaurar(CHEIO); excluirComoAntes(alvo); let foi = false;
      ambiente.antesDe({ metodo: "getValues", vez }, () => { foi = true; const e = G._EXEC; G._EXEC = null; try { mexer(); } finally { G._EXEC = e; } });
      const v = texto(consultar()); ambiente.removerGanchos(); if (!foi) break; casos++;
      if (!/· 11 linhas/.test(v)) ruins.push(que + " " + vez + ": " + v.split("\n")[0]);
    }
  }
  t.igual("uma campanha que sai ou nasce enquanto o diagnóstico lê não passa por sobra (" + casos + " pontos)", ruins, []);
}
{
  /* Parada em cada ponto da exclusão antiga: fichas presas, blocos soltos. */
  const ruins = [];
  for (let ate = 0; ate <= CONHECIDAS.length; ate++) {
    restaurar(CHEIO); excluirComoAntes(alvo, ate);
    const o = oid("op-adm"), r = andar(executar(o, bom(preparar(o))));
    if (!r.ok || r.dados.estado !== "concluida" || !acabou()) ruins.push([ate, oque()]);
  }
  t.igual("a exclusão antiga parada em cada ponto: sai o que sobrou, e as fichas se soltam", ruins, []);
}
{
  restaurar(CHEIO); excluirComoAntes(alvo);
  morta(3, false, () => excluir(A, outra));
  const v = texto(consultar());
  t.ok("a campanha em exclusão não conta como sobra: está saindo", /1 exclusão de campanha por terminar/.test(v) && /· 11 linhas/.test(v), v);
  const o = oid("op-adm"), r = andar(executar(o, bom(preparar(o))));
  t.ok("  a rotina a termina, e recolhe o resto", r.ok && r.dados.estado === "concluida" && !Object.keys(restos([alvo, outra], csDela)).length, JSON.stringify(r).slice(0, 200));
}
{
  restaurar(CHEIO); excluirComoAntes(alvo); const f = tudo(), ruins = [];
  let casos = 0;
  for (let vez = 1; vez < 6; vez++) for (const pedir of [consultar, () => preparar(oid("op-adm"))]) {
    restaurar(CHEIO); excluirComoAntes(alvo);
    ambiente.falharUmaVez({ aba: "CAMPANHAS", metodo: "getValues", vez });
    const r = pedir(); ambiente.removerGanchos(); casos++;
    if (tudo() !== f || (r.ok && /27|28|29|30/.test(texto(r)) )) ruins.push([vez, JSON.stringify(r).slice(0, 200)]);
  }
  t.igual("sem conseguir ler as campanhas, nada é dado por sobra (" + casos + " casos)", ruins, []);
  /* No meio da rotina, com a confirmação já dada. O serviço avançado, quando
     há, falha junto: é por ele que essa leitura passa primeiro. */
  let parou = 0;
  for (let vez = 1; vez < 8; vez++) {
    restaurar(CHEIO); excluirComoAntes(alvo);
    const o = oid("op-adm"), r0 = bom(executar(o, bom(preparar(o))));
    ambiente.falharUmaVez({ aba: "CAMPANHAS", metodo: "getValues", vez }); if (COM_SERVICO) ambiente.servicoAvancado.falhar = 99;
    const r = adm({ acao: "admin_lote", operacaoId: o, passo: r0.dados.rotina.passo }); ambiente.removerGanchos(); if (COM_SERVICO) ambiente.servicoAvancado.falhar = 0;
    if (!r.ok) { parou++; if (doResto() !== RESTO) ruins.push([vez, "mexeu"]); bom(adm({ acao: "admin_rotina", fazer: "retomar", operacaoId: o })); }
    andar(bom(adm({ acao: "admin_operacao", operacaoId: o })));
    if (!acabou()) ruins.push([vez, oque()]);
  }
  t.ok("  no meio da limpeza, ela para, e retomar termina", parou > 0 && !ruins.length, parou + " paradas " + JSON.stringify(ruins));
}
{
  const vazia = (a) => { const f = folha(a); f.linhas = f.linhas.slice(0, 1); };
  restaurar(CHEIO); vazia("CAMPANHAS"); semExecucao();
  const v = texto(consultar());
  t.ok("a aba CAMPANHAS vazia não prova nada: tudo fica, e o diagnóstico diz", /Nada sobrou/.test(v) && /CAMPANHA_ROLAGENS: \d+ linhas ficam/.test(v) && preparar(oid("op-adm")).erro === "nada_a_fazer", v);
  restaurar(CHEIO); excluirComoAntes(alvo);
  const f = folha("CAMPANHAS"), sem = f.linhas[0].map((c) => c === "nome" ? "Sem identificador" : ""); f.linhas.push(sem); semExecucao();
  t.ok("  nem com uma linha escrita sem id", preparar(oid("op-adm")).erro === "nada_a_fazer" && /ficam?\. Não dá para comprovar/.test(texto(consultar())));
  restaurar(CHEIO);
  semExecucao(); G.inserir(G.ABAS.CAMPANHA_NOTAS, { id: "nota-sem-mesa", campanhaId: "", titulo: "De quem?", conteudo: "?" }); semExecucao();
  t.ok("uma linha que não diz de que campanha é fica, e aparece", /CAMPANHA_NOTAS: 1 linha fica/.test(texto(consultar())) && preparar(oid("op-adm")).erro === "nada_a_fazer");
}
{
  restaurar(CHEIO); excluirComoAntes(alvo);
  const o = oid("op-adm"), p = bom(preparar(o));
  excluirComoAntes(outra);
  const f = tudo(), r = executar(o, p);
  t.ok("outra campanha sumiu depois da pergunta: pede para conferir de novo, sem excluir nada", r.erro === "confirmacao" && /as campanhas e os registros que não existem mais/.test(r.mensagem) && /Nada foi excluído\.$/.test(r.mensagem) && tudo() === f, JSON.stringify(r).slice(0, 300));
}
{
  restaurar(CHEIO); excluirComoAntes(alvo);
  const o = oid("op-adm"), p = bom(preparar(o));
  semExecucao(); G.inserir(G.ABAS.CAMPANHA_NOTAS, { id: "nota-tardia", campanhaId: alvo, titulo: "Tardia", conteudo: "?" }); semExecucao();
  t.ok("  mais uma linha da mesma: também", executar(o, p).erro === "confirmacao");
}
{
  restaurar(CHEIO); excluirComoAntes(alvo);
  const o = oid("op-adm"), r0 = bom(executar(o, bom(preparar(o))));
  excluirComoAntes(outra);
  const eram = JSON.stringify(restos(outra, combatesDe(outra)));
  const r = andar(r0);
  t.ok("a que some depois de confirmada não estava na pergunta, e fica", r.ok && r.dados.estado === "concluida" && !Object.keys(restos(alvo, cs)).length && JSON.stringify(restos(outra, combatesDe(outra))) === eram);
}
{
  restaurar(CHEIO); excluirComoAntes(alvo);
  const linha = CHEIO.folhas.find(([f]) => f === folha("CAMPANHAS"))[1].find((l) => l[0] === alvo);
  const o = oid("op-adm"), r0 = bom(executar(o, bom(preparar(o))));
  folha("CAMPANHAS").linhas.push(linha.slice()); semExecucao();
  const eram = JSON.stringify(restos(alvo, cs)), r = andar(r0);
  t.ok("a que voltou a existir (recuperada na planilha) fica com o que era dela", r.ok && JSON.stringify(restos(alvo, cs)) === eram);
}
{
  const ruins = []; let casos = 0;
  for (const perder of [false, true]) for (let vez = 1; vez < 60; vez += 2) {
    restaurar(CHEIO); excluirComoAntes(alvo, 5);
    const o = oid("op-adm"), r0 = bom(executar(o, bom(preparar(o))));
    let salto = 0; Date.now = () => relogio() + salto;
    const parou = morta(vez, perder, () => adm({ acao: "admin_lote", operacaoId: o, passo: r0.dados.rotina.passo }));
    if (parou) { casos++; salto += 125000; }
    andar(bom(adm({ acao: "admin_operacao", operacaoId: o }))); Date.now = relogio;
    if (!acabou()) ruins.push([vez, perder, oque()]);
    if (!parou) break;
  }
  t.igual("a limpeza encerrada em cada gravação, e retomada, termina (" + casos + " pontos)", ruins, []);
}
{
  restaurar(CHEIO);
  const espalhada = novaMesa(A, "Espalhada"), agora = "2026-12-24T00:00:00.000Z";
  semExecucao();
  G.inserirLinhas(G.ABAS.CAMPANHA_ROLAGENS, Array.from({ length: 161 }, (_, i) => ({ id: "esp-rol-" + i, campanhaId: i % 2 ? espalhada : outra, autorUserId: A.id, tipo: "outro", nome: "Teste", visibilidade: "publica", criadoEm: agora, dadosJson: "{}" })));
  semExecucao();
  const linhas = () => folha("CAMPANHA_ROLAGENS").linhas.length, eram = linhas();
  bom(excluir(A, espalhada));
  t.ok("oitenta trechos: as linhas ficam vagas, e o diagnóstico diz", linhas() === eram && /80 linhas vagas/.test(texto(consultar())), texto(consultar()));
  const ordem = () => JSON.stringify(linhasDe("CAMPANHA_ROLAGENS").map((l) => l.id)), antes = ordem();
  /* Uma vaga nas colunas leves, mas com conteúdo: não é de exclusão. */
  const vaga = folha("CAMPANHA_ROLAGENS").linhas.findIndex((l, i) => i && !l[0]); folha("CAMPANHA_ROLAGENS").linhas[vaga][8] = "escrito à mão"; semExecucao();
  const o = oid("op-adm"), r = andar(executar(o, bom(preparar(o))));
  t.ok("  a manutenção as tira, em lotes, e as outras continuam na ordem", r.ok && r.dados.estado === "concluida" && linhas() === eram - 79 && ordem() === antes && r.voltas > 2, JSON.stringify([linhas(), eram, r.voltas]));
}
{
  restaurar(CHEIO); excluirComoAntes(alvo); const f = tudo();
  bom(A({ acao: "listar_campanhas" })); bom(A({ acao: "listar_personagens" })); entrar("beto"); G.setupRama(); semExecucao();
  const r = restos(alvo, cs);
  t.ok("abrir páginas, entrar e o setupRama não limpam sobra nenhuma", Object.keys(r).length === 11);
}
{
  /* As fichas que citam a campanha que sumiu, com o vínculo sem nome no cabeçalho. */
  restaurar(CHEIO); excluirComoAntes(alvo, 3); const conserta = mudarCabecalho("PERSONAGENS", "campanhaId", ""), o = oid("op-adm"), p = preparar(o), r = p.ok ? andar(executar(o, p)) : p; conserta();
  t.ok("a limpeza com o cabeçalho das fichas incompleto termina, e solta as fichas", r.ok && r.dados.estado === "concluida" && r.voltas < 10 && !Object.keys(restos(alvo, cs)).length && doResto() === RESTO, JSON.stringify([r.voltas, r.erro || r.dados]).slice(0, 300) + oque());
}

/* ---------- instalações de antes ---------- */

t.grupo("Uma campanha de antes desta versão");
{
  restaurar(CHEIO);
  const f = folha("CAMPANHAS"), cj = f.linhas[0].indexOf("dadosJson"), i = f.linhas.findIndex((l) => l[0] === alvo);
  f.linhas[i][cj] = JSON.stringify({ sistema: "ordem", descricao: "De antes." }); semExecucao();
  const antes = JSON.stringify(f.linhas);
  t.ok("abre, lista e sincroniza sem ninguém gravar nela", A({ acao: "ler_campanha", campanhaId: alvo }).ok && A({ acao: "listar_campanhas" }).ok && B({ acao: "sincronizar_campanha", campanhaId: alvo, marcas: {} }).ok && JSON.stringify(f.linhas) === antes);
  t.ok("  e sai inteira", bom(excluir()).dados.estado === "concluida" && acabou(), oque());
}
{
  /* A aba de um sistema que esta instalação ainda não tem. */
  restaurar(CHEIO);
  ambiente.planilha.folhas.splice(ambiente.planilha.folhas.indexOf(folha("CAMPANHA_HDA")), 1); ambiente.cache.clear(); semExecucao();
  t.ok("sem a aba de um sistema, o resto sai do mesmo jeito", bom(excluir()).dados.estado === "concluida" && !linhasDe("CAMPANHAS").some((l) => l.id === alvo) && /Nada sobrou/.test(texto(consultar())));
}

t.fim();
