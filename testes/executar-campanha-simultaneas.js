/* =====================================================================
   R.A.M.A. — testes: gravações simultâneas numa campanha
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-campanha-simultaneas.js
       deno run --allow-read testes/executar-campanha-simultaneas.js --servico-avancado

   O backend de verdade no Apps Script simulado. Cada gravação da campanha é
   atravessada, entre o que ela confere e o que ela grava, por outra pessoa que
   exclui a campanha, tira a permissão ou muda a decisão; e é repetida, com a
   resposta da primeira perdida. A ação nova que grava em campanha e não está
   aqui é apontada. As que alcançam várias fichas são também interrompidas em
   cada ponto de gravação, nos sistemas que não guardam um diário da mesa.

   O que isto NÃO prova: o simulador imita as garantias documentadas do Google
   (a trava, a ordem das execuções), não as mede. Dados sintéticos.
   ===================================================================== */

import { ambiente, t, A, B, C, folha, linhasDe, fotografar, restaurar, PNG, personagens, PRONTO } from "./biblioteca-cenario.js";
import { ABAS, bom, combatesDe, conta, documento, estragarFicha, noCaminho, novaFicha, novaMesa, oid, restos, rolar, semExecucao } from "./campanha-cenario.js";

const G = globalThis, OUTRA = "data:image/png;base64,AAAA";
restaurar(PRONTO);
const m = novaMesa(A, "Mesa", { sistema: "ordem", descricao: "Primeira." }), viz = novaMesa(A, "Vizinha", { sistema: "ordem" }), doBeto = novaMesa(B, "Mesa do Beto", { sistema: "ordem" });
[m, viz].forEach((x) => bom(A({ acao: "salvar_participantes", campanhaId: x, membros: [conta(B), conta(C, "mestre")] })));
bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: personagens.dele }));
bom(A({ acao: "vincular_personagem", campanhaId: m, personagemId: personagens.otto }));
const avulsa = novaFicha(C, "Avulsa");
/* O Hexatombe, Malditos Goblins e Tormenta20 só operam sobre alguém da mesa. */
const doSistema = (sistema, bloco) => {
  bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { sistema } }));
  const f = bom(A({ acao: "criar_personagem", dados: { schemaVersion: 28, tipoFicha: sistema, nome: "De " + sistema, atributos: [], status: [], [sistema]: bloco } })).dados.id;
  bom(A({ acao: "vincular_personagem", campanhaId: m, personagemId: f })); return f;
};
const deOrdem = doSistema("ordem", { opcionais: { participacaoHexatombe: true } });
doSistema("goblins", G.RAMAGoblins.fichaVazia()); const deT20 = doSistema("tormenta20", G.RAMATormenta20.fichaVazia());
bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { sistema: "ordem" } }));
const doc = documento(A, m, "Mapa", PNG), nota = bom(A({ acao: "salvar_nota_mestre", campanhaId: m, dados: { titulo: "Nota", conteudo: "Um." } })).dados.id;
const combate = bom(A({ acao: "salvar_combate", campanhaId: m, dados: { nome: "Ponte", estado: "preparando", visiveis: [], participantes: [] } })).dados.id;
documento(A, viz, "Da vizinha"); bom(rolar(A, viz));
semExecucao();
const PRONTA = fotografar();

const linha = (x) => linhasDe("CAMPANHAS").find((l) => l.id === (x || m)), dados = (x) => JSON.parse(linha(x).dadosJson || "{}");
const mestreEsconde = (sim) => bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { rolagensMestreOcultas: sim } }));
const excluir = (x) => bom(A({ acao: "excluir_campanha", campanhaId: x || m }));
const rolagens = (x) => linhasDe("CAMPANHA_ROLAGENS").filter((l) => l.campanhaId === (x || m));
/* Tudo o que está nas abas, sem as horas. */
const semHoras = (x) => x.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "hora");
const tudo = () => semHoras(JSON.stringify(ABAS.filter((a) => a !== "SESSOES").map((a) => [a, linhasDe(a)])));
const decisoes = (F) => bom((F || A)({ acao: "ler_campanha", campanhaId: m })).dados.decisoes;
const versao = (assunto) => { const d = decisoes(); return (d.de[assunto] || [d.inicio])[0]; };

/* =====================================================================
   TODA GRAVAÇÃO DA CAMPANHA
   ===================================================================== */

/* [ação, o pedido, o sistema em que a campanha precisa estar] — quem pede é a
   Ana, a não ser onde diz. */
const op = (operacao) => ({ opId: oid(), operacao }), estado = (e) => ({ rev: 0, opId: oid(), estado: e || {} });
const GRAVAM = [
  ["salvar_campanha", { dados: { nome: "Outro nome" } }],
  ["salvar_participantes", { membros: [conta(B)] }],
  ["vincular_personagem", { personagemId: avulsa }, "", C],
  ["registrar_rolagem", { rolagemId: oid("rol"), personagemId: personagens.dele, dados: { total: 9 } }, "", B],
  ["limpar_rolagens", {}],
  ["salvar_documento", { dados: { nome: "Novo", visiveis: [] } }],
  ["salvar_documento", { dados: { id: doc, nome: "Mapa 2", visiveis: [] }, rev: 1 }],
  ["salvar_imagem_documento", { documentoId: doc, imagem: OUTRA }],
  ["excluir_documento", { documentoId: doc }],
  ["salvar_nota_mestre", { dados: { titulo: "Nova", conteudo: "" } }],
  ["salvar_nota_mestre", { dados: { id: nota, titulo: "Nota", conteudo: "Dois." } }],
  ["excluir_nota_mestre", { notaId: nota }],
  ["salvar_combate", { dados: { nome: "Novo", estado: "preparando", visiveis: [], participantes: [] } }],
  ["atualizar_combate", { combateId: combate, rev: 1, opId: oid(), ops: [{ tipo: "renomear", nome: "Ponte 2" }] }],
  ["excluir_combate", { combateId: combate }],
  ["salvar_capa_campanha", { imagem: PNG, largura: 1200, altura: 400 }],
  ["salvar_hexatombe", estado({ ativo: true }), "ordem"],
  ["lancar_hexatombe", { personagemId: deOrdem, dia: 1, operacaoId: oid("lanca"), itens: [{ lancamento: { id: "hx.intencao.pa.prazer", tipo: "pvMax", valor: 10 } }] }, "ordem"],
  ["salvar_hacking", estado({ ativo: true }), "ordem"],
  ["salvar_perigos", estado({ ativo: true }), "ordem"],
  ["viagem_operar", op({ tipo: "ligar", ativo: true }), "ordem"],
  ["ordem2_operar", op({ tipo: "configurar", ambientacao: "vigilia" }), "ordem2"],
  ["salvar_oblivio", estado(), "oblivio"],
  ["oblivio_operar", op({ tipo: "momentos", momentos: [{ tipo: "fimDaCena", para: "todas" }] }), "oblivio"],
  ["salvar_vampiro", estado(), "vampiro"],
  ["vampiro_operar", op({ tipo: "momentos", momentos: [{ tipo: "novaNoite" }] }), "vampiro"],
  ["salvar_goblins", estado(), "goblins"],
  ["goblins_operar", op({ tipo: "momentos", momentos: [{ tipo: "novoDia" }] }), "goblins"],
  ["brutal_operar", op({ tipo: "configurarAssassino", modelo: "bruto", aplicarPilha: true }), "brutal"],
  ["salvar_tormenta20", estado(), "tormenta20"],
  ["tormenta20_operar", op({ tipo: "descanso", condicao: "normal", personagens: [deT20] }), "tormenta20"],
  ["hda_operar", op({ tipo: "notaPrivada", texto: "Sintética" }), "hda"],
];
/* Mexem numa ficha, e não em linha da campanha: a ficha fica com quem é dela. */
const SO_NA_FICHA = ["criar_personagem", "salvar_personagem", "excluir_personagem", "salvar_foto", "ajustar_personagem", "atualizar_resumo_personagem", "efeito_personagem", "sincronia_operar"];
const FORA = ["resumo", "lote", "excluir_campanha"]; /* as duas primeiras só leem */

t.grupo("Toda ação que grava em campanha está nesta suíte");
{
  const R = Object.assign({}, G.rotasDoNucleo(), G.rotasDeCampanha(), G.rotasDosSistemas()), daqui = new Set([...GRAVAM.map((g) => g[0]), ...SO_NA_FICHA, ...FORA]);
  t.igual("nenhuma ação nova sem decisão", Object.keys(R).filter((a) => !/^(ler|listar|abrir|sincronizar|acesso)_/.test(a) && /campanhaId|perar/.test(String(R[a].fn)) && !daqui.has(a)), []);
}

t.grupo("A exclusão entra entre a conferência e a gravação");
{
  const chega = [], recusou = [], sobrou = [], mudou = [], depois = [];
  for (const [acao, pedido, sistema, F] of GRAVAM) {
    const preparar = () => { restaurar(PRONTA); if (sistema) bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { sistema } })); semExecucao(); return combatesDe(m); };
    const corpo = Object.assign({ acao, campanhaId: m }, pedido), quem = F || A, nome = acao + (pedido.dados && pedido.dados.id ? " (edição)" : "");
    /* A gravação vale sozinha: sem isto, a recusa não diria nada. */
    let cs = preparar(); const so = quem(corpo);
    if (!so.ok) chega.push(nome + ": " + JSON.stringify(so));
    /* Primeiro ela, e depois a exclusão. */
    combatesDe(m).forEach((c) => cs.add(c)); excluir(); if (Object.keys(restos(m, cs)).length) sobrou.push(nome + ": " + JSON.stringify(restos(m, cs)));
    /* A exclusão no meio: nada do que ela faria fica, nem na vizinha. */
    cs = preparar(); excluir(); const certo = tudo();
    cs = preparar(); const r = noCaminho(() => quem(corpo), () => excluir());
    if (r.ok) recusou.push(nome);
    if (Object.keys(restos(m, cs)).length) sobrou.push(nome + " (no meio): " + JSON.stringify(restos(m, cs)));
    if (tudo() !== certo) mudou.push(nome);
    /* E o mesmo pedido, que a rede ainda traz depois. */
    if (quem(corpo).ok || tudo() !== certo) depois.push(nome);
  }
  t.igual("as " + GRAVAM.length + " gravações valem numa campanha que existe", chega, []);
  t.igual("com a exclusão no meio, todas são recusadas", recusou, []);
  t.igual("  nas duas ordens, nenhum registro da campanha sobra", sobrou, []);
  t.igual("  e nada mais muda: fichas, vizinha, outras contas", mudou, []);
  t.igual("o mesmo pedido, chegando de novo depois, não recria nada", depois, []);
}
{
  /* Aceita, com a limpeza por terminar: já não recebe nada. */
  const passou = [];
  for (const [acao, pedido, , F] of GRAVAM.concat([["criar_personagem", { dados: { nome: "Nova", tipoFicha: "universal", atributos: [], status: [] } }]])) {
    restaurar(PRONTA); ambiente.matarEm({ escritas: true, vez: 3 }); A({ acao: "excluir_campanha", campanhaId: m }); ambiente.novaExecucao(); ambiente.removerGanchos();
    if (!linha() || linha().visibilidade !== "excluindo") throw new Error("cenário: a campanha devia estar saindo");
    const cs = combatesDe(m), antes = JSON.stringify(restos(m, cs)), corpo = Object.assign({ acao, campanhaId: m }, pedido);
    if (acao === "criar_personagem") corpo.dados.campanhaId = m;
    const r = (F || A)(corpo);
    if ((r.ok && acao !== "criar_personagem") || JSON.stringify(restos(m, cs)) !== antes) passou.push(acao + " " + JSON.stringify(r).slice(0, 80));
  }
  t.igual("a exclusão aceita e parada no meio também não recebe gravação nenhuma", passou, []);
}

t.grupo("A permissão que vale é a de quando se grava");
{
  /* O Caio é mestre quando pede, e jogador quando a vez dele chega. */
  const passou = [], mudou = [], tira = () => bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C)] }));
  for (const [acao, pedido, sistema, F] of GRAVAM) {
    if (F) continue;
    const preparar = () => { restaurar(PRONTA); if (sistema) bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { sistema } })); semExecucao(); };
    preparar(); tira(); const certo = tudo();
    preparar(); const r = noCaminho(() => C(Object.assign({ acao, campanhaId: m }, pedido)), tira);
    if (r.ok) passou.push(acao); if (tudo() !== certo) mudou.push(acao);
  }
  t.igual("quem deixou de ser mestre no meio não grava como mestre", passou, []);
  t.igual("  nem deixa nada pelo caminho", mudou, []);
}

/* =====================================================================
   ROLAGENS
   ===================================================================== */

t.grupo("Rolagens");
{
  const pedido = (extra) => Object.assign({ acao: "registrar_rolagem", campanhaId: m, personagemId: personagens.dele, rolagemId: "rol-sintetica-0001", dados: { nome: "Teste", total: 9 } }, extra);
  restaurar(PRONTA); bom(B(pedido()));
  t.ok("com a resposta perdida, repetir não grava outra", bom(B(pedido())).dados.repetida === true && rolagens().length === 1, rolagens().length);
  semExecucao(); ambiente.cache.clear();
  t.ok("  nem com o cache já vencido", bom(B(pedido())).dados.repetida === true && rolagens().length === 1, rolagens().length);
  excluir();
  const r = B(pedido()); ambiente.cache.clear(); const s = B(pedido());
  t.ok("depois da exclusão, a repetição não recria nada, com e sem o cache", !r.ok && !s.ok && !rolagens().length, JSON.stringify([r, s]));

  for (const [que, fn] of [
    ["quem rolou sai da campanha", () => bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(C)] }))],
    ["a ficha sai da campanha", () => bom(A({ acao: "vincular_personagem", campanhaId: m, personagemId: personagens.dele, vincular: false }))],
    ["a ficha vai para outra mesa", () => bom(B({ acao: "vincular_personagem", campanhaId: doBeto, personagemId: personagens.dele }))],
  ]) {
    restaurar(PRONTA); const x = noCaminho(() => B(pedido()), fn);
    t.ok(que + " no meio: a rolagem não entra", !x.ok && !rolagens().length && !rolagens(doBeto).length, JSON.stringify(x));
  }
  restaurar(PRONTA); mestreEsconde(false);
  const f = noCaminho(() => A(pedido({ personagemId: "", rolagemId: "rol-mestre-0001" })), () => mestreEsconde(true));
  bom(A(pedido({ personagemId: "", rolagemId: "rol-mestre-0002" }))); mestreEsconde(false); bom(A(pedido({ personagemId: "", rolagemId: "rol-mestre-0003" }))); mestreEsconde(true);
  const vistas = bom(B({ acao: "listar_rolagens", campanhaId: m })).dados.rolagens.map((x) => x.id);
  t.ok("o mestre passa a ocultar no meio: a rolagem já entra oculta", f.ok && rolagens().find((l) => l.id.includes("rol-mestre-0001")).visibilidade === "oculta", JSON.stringify(rolagens().map((l) => l.visibilidade)));
  t.ok("  cada uma fica como a mesa estava quando ela foi aceita", rolagens().map((l) => l.visibilidade).join(" ") === "oculta oculta publica" && vistas.length === 1 && vistas[0].includes("rol-mestre-0003"), JSON.stringify(vistas));
  t.ok("  repetir a primeira, já com outra escolha, não a mostra", bom(A(pedido({ personagemId: "", rolagemId: "rol-mestre-0001" }))).dados.repetida === true && rolagens()[0].visibilidade === "oculta");

  restaurar(PRONTA); const antes = rolagens(viz).length;
  const um = noCaminho(() => B(pedido()), () => { bom(rolar(C, viz)); bom(A({ acao: "salvar_campanha", campanhaId: viz, dados: { nome: "Vizinha 2" } })); });
  t.ok("duas campanhas ao mesmo tempo: as duas gravam, cada uma o seu", um.ok && rolagens().length === 1 && rolagens(viz).length === antes + 1 && linha(viz).nome === "Vizinha 2" && linha().nome === "Mesa");
}

/* =====================================================================
   DECISÕES DO MESTRE
   ===================================================================== */

t.grupo("Decisões: a versão de cada assunto");
{
  const salvar = (F, dados, extra) => F(Object.assign({ acao: "salvar_campanha", campanhaId: m, dados }, extra)), da = (assunto, v, id) => ({ visto: { [assunto]: v }, operacaoId: id || oid() });
  restaurar(PRONTA); const v = versao("config"), antiga = da("config", v);
  bom(salvar(C, { visibilidade: "privado", rolagensMestreOcultas: true }, da("config", v)));
  let r = salvar(A, { visibilidade: "publico", rolagensMestreOcultas: false }, antiga);
  t.ok("a decisão tomada sobre o que já mudou é recusada, com o que vale agora", r.erro === "conflito" && r.dados.rolagensMestreOcultas === true && r.dados.visibilidade === "privado" && dados().rolagensMestreOcultas === true, JSON.stringify(r).slice(0, 200));
  t.ok("  e não mexe na revisão", Number(linha().rev) === r.rev);
  restaurar(PRONTA); const outra = da("config", versao("config")); bom(salvar(C, { sistema: "vampiro" }, da("sistema", versao("sistema")))); bom(C({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C, "mestre")] }));
  t.ok("a que não tem a ver com o que mudou continua valendo", salvar(A, { nome: "Mesa nova" }, outra).ok && linha().nome === "Mesa nova" && dados().sistema === "vampiro");
  const rev = Number(linha().rev); r = salvar(A, { nome: "Mesa nova" }, outra);
  t.ok("a mesma, outra vez, é reconhecida e não conta de novo", r.ok && r.repetida && Number(linha().rev) === rev);
  bom(salvar(C, { nome: "Do Caio" }, da("config", versao("config")))); r = salvar(A, { nome: "Mesa nova" }, outra);
  t.ok("  e, depois de outra decisão, não volta", r.erro === "conflito" && linha().nome === "Do Caio");
  t.ok("a que mudou e voltou ao que era tem outra versão", (() => { restaurar(PRONTA); const x = da("status", versao("status")); [true, false].forEach((s) => bom(salvar(C, { ocultarStatusJogadores: s }, da("status", versao("status"))))); return salvar(A, { ocultarStatusJogadores: true }, x).erro === "conflito" && !dados().ocultarStatusJogadores; })());
  t.ok("só o mestre recebe as versões", (() => { const x = B({ acao: "ler_campanha", campanhaId: m }).dados; return x.decisoes === undefined && !/sairam|entradas/.test(JSON.stringify(x)); })());
}
{
  /* O site de antes manda a revisão, e o servidor de antes não conhece as decisões. */
  restaurar(PRONTA); const rev = Number(linha().rev), v = versao("config");
  t.ok("o site de antes, sem versões, continua valendo pela revisão", A({ acao: "salvar_campanha", campanhaId: m, rev, dados: { nome: "Um" } }).ok && A({ acao: "salvar_campanha", campanhaId: m, rev, dados: { nome: "Dois" } }).erro === "conflito" && linha().nome === "Um");
  t.ok("  e o que ele grava também muda a versão", A({ acao: "salvar_campanha", campanhaId: m, visto: { config: v }, operacaoId: oid(), dados: { nome: "Três" } }).erro === "conflito");
  const f = ambiente.planilha.getSheetByName("CAMPANHAS").linhas, i = f.findIndex((l) => l[0] === m), rc = f[0].indexOf("rev"), nc = f[0].indexOf("nome"), agora = versao("config");
  f[i][rc] = Number(f[i][rc]) + 1; f[i][nc] = "Por fora"; semExecucao(); ambiente.cache.clear();
  t.ok("a linha gravada por um servidor de antes, que só soma a revisão, também", versao("config") > agora && A({ acao: "salvar_campanha", campanhaId: m, visto: { config: agora }, operacaoId: oid(), dados: { nome: "Quatro" } }).erro === "conflito" && linha().nome === "Por fora");
}
{
  const membros = (l, visto, id) => A({ acao: "salvar_participantes", campanhaId: m, membros: l, visto: visto === undefined ? undefined : { membros: visto }, operacaoId: id || oid() }), gente = () => linhasDe("CAMPANHA_MEMBROS").filter((l) => l.campanhaId === m).map((l) => l.userId).sort().join();
  restaurar(PRONTA); const v = versao("membros"), id = oid();
  bom(membros([conta(C)], v, id)); const so = gente();
  t.ok("participantes: a repetição é reconhecida", membros([conta(C)], v, id).repetida === true && gente() === so);
  t.ok("  e a mesma quantidade com outra pessoa é outra composição", membros([conta(B)], v).erro === "conflito" && gente() === so);
  const contas = []; for (let vez = 1; vez < 20; vez++) { restaurar(PRONTA); ambiente.matarEm({ escritas: true, vez }); membros([conta(C), conta(B)], v); const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); if (!morreu) break; contas.push(linhasDe("CAMPANHA_MEMBROS").filter((l) => l.campanhaId === m).length); }
  t.ok("  encerrada em cada gravação, a mesa nunca fica sem ninguém", contas.length > 0 && contas.every((n) => n >= 2), contas.join(" "));
}
{
  const capa = (imagem, visto) => A({ acao: "salvar_capa_campanha", campanhaId: m, imagem, largura: 1200, altura: 400, visto: { capa: visto }, operacaoId: oid() }), tem = () => { const l = linhasDe("CAMPANHA_CAPAS").find((x) => x.campanhaId === m); return l ? l.imagem : ""; };
  restaurar(PRONTA); const v = versao("capa"); bom(capa(PNG, v)); bom(capa(OUTRA, versao("capa")));
  t.ok("capa: remover a que já foi trocada é recusado", capa("", v).erro === "conflito" && tem() === OUTRA);
  t.ok("  e o nome novo não muda a versão da capa", (() => { const x = versao("capa"); bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { nome: "Outra" } })); return versao("capa") === x && capa("", x).ok && !tem() && linha().nome === "Outra"; })());
}
for (const [chave, aba] of [["hexatombe", "CAMPANHA_HEXATOMBE"], ["hacking", "CAMPANHA_HACKING"], ["perigos", "CAMPANHA_PERIGOS"]]) {
  const ligar = (F, ativo, visto) => { const l = bom(F({ acao: "ler_" + chave, campanhaId: m })); return F({ acao: "salvar_" + chave, campanhaId: m, rev: Number(l.rev) || 0, opId: oid(), estado: Object.assign({}, l.dados.estado, { ativo }), visto: { [chave]: visto } }); }, ativo = () => { const l = linhasDe(aba).find((x) => x.campanhaId === m); return !!l && (l.ativo === true || l.ativo === "true"); };
  restaurar(PRONTA); const v = versao(chave); bom(ligar(C, true, v)); bom(ligar(C, false, versao(chave)));
  t.ok(chave + ": ligada e desligada por outra tela, a decisão antiga não liga, mesmo com a revisão de agora", ligar(A, true, v).erro === "conflito" && !ativo());
  t.ok("  e a de agora liga", ligar(A, true, versao(chave)).ok && ativo());
}
{
  /* A mesa gravou e a execução acabou antes de anotar a decisão. */
  const ruins = []; let meio = 0;
  for (const chave of ["hexatombe", "hacking", "perigos", "viagens"]) for (let vez = 1; vez < 9; vez++) {
    restaurar(PRONTA); const v = versao(chave), pedido = (ativo, opId) => chave === "viagens" ? { acao: "viagem_operar", campanhaId: m, opId, operacao: { tipo: "ligar", ativo }, visto: { viagens: v } } : { acao: "salvar_" + chave, campanhaId: m, rev: Number(bom(A({ acao: "ler_" + chave, campanhaId: m })).rev) || 0, opId, estado: { ativo }, visto: { [chave]: v } };
    const liga = pedido(true, oid()), ligada = () => linhasDe("CAMPANHA_" + chave.toUpperCase()).some((x) => x.campanhaId === m && String(x.ativo) === "true"); semExecucao();
    ambiente.matarEm({ escritas: true, vez }); A(liga); const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (!morreu) break;
    if (ligada() && versao(chave) === v) meio++;
    const r = A(liga), depois = versao(chave), velha = A(pedido(false, oid()));
    if (!r.ok || depois !== v + 1 || versao(chave) !== depois || velha.erro !== "conflito" || !ligada()) ruins.push(chave + " " + vez + ": " + JSON.stringify([r.ok, r.repetida, v, depois, velha.erro || "entrou", ligada()]));
  }
  t.ok("ligar uma mecânica, interrompido em cada gravação: repetido, a decisão fica anotada uma vez, e a antiga não desliga", !ruins.length && meio === 4, ruins.join(" | ") || meio + " paradas entre a mesa e a anotação");
}
{
  /* Uma campanha com o conteúdo quase do tamanho da célula. */
  const f = folha("CAMPANHAS"), cj = f.linhas[0].indexOf("dadosJson"), i = () => f.linhas.findIndex((l) => l[0] === m), encher = (n) => { const d = JSON.parse(f.linhas[i()][cj]); d.enchimento = ""; d.enchimento = "x".repeat(n - JSON.stringify(d).length); f.linhas[i()][cj] = JSON.stringify(d); semExecucao(); ambiente.cache.clear(); };
  const faz = { "excluir_documento": () => A({ acao: "excluir_documento", campanhaId: m, documentoId: doc }), "excluir_nota_mestre": () => A({ acao: "excluir_nota_mestre", campanhaId: m, notaId: nota }), "excluir_combate": () => A({ acao: "excluir_combate", campanhaId: m, combateId: combate }), "salvar_participantes": () => A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B)] }), "vincular_personagem": () => C({ acao: "vincular_personagem", campanhaId: m, personagemId: avulsa }), "ligar o Hexatombe": () => A(Object.assign({ acao: "salvar_hexatombe", campanhaId: m }, estado({ ativo: true }))) };
  const ruins = []; for (const n of [44900, 46000, 49990]) for (const [nome, fn] of Object.entries(faz)) { restaurar(PRONTA); encher(n); const r = fn(); if (!r.ok || !dados().enchimento || dados().descricao !== "Primeira." || f.linhas[i()][cj].length > 50000) ruins.push(nome + " (" + n + "): " + JSON.stringify([r.erro || r.ok, f.linhas[i()][cj].length])); }
  t.igual("com o conteúdo da campanha quase enchendo a célula, tudo segue funcionando, e o conteúdo fica", ruins, []);
  restaurar(PRONTA); bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { nome: "Um" } })); encher(46000); const antes = versao("status"), r = A({ acao: "salvar_campanha", campanhaId: m, visto: { config: versao("config") }, operacaoId: oid(), dados: { nome: "Dois" } });
  t.ok("  sem lugar para as versões, uma decisão nova conta como mudança em todas: nenhuma antiga passa", r.ok && linha().nome === "Dois" && A({ acao: "salvar_campanha", campanhaId: m, visto: { status: antes }, operacaoId: oid(), dados: { ocultarStatusJogadores: true } }).erro === "conflito", JSON.stringify([r.ok, antes, versao("status")]));
  t.ok("  e a tela que recebeu a resposta continua decidindo", A({ acao: "salvar_campanha", campanhaId: m, visto: { config: r.dados.decisoes.inicio }, operacaoId: oid(), dados: { nome: "Três" } }).ok && linha().nome === "Três", JSON.stringify(r.dados.decisoes));
}

/* =====================================================================
   VÍNCULO DAS FICHAS
   ===================================================================== */

t.grupo("Vínculo das fichas");
{
  const onde = (p) => linhasDe("PERSONAGENS").find((l) => l.id === p).campanhaId, tirar = (F, x, visto) => F({ acao: "vincular_personagem", campanhaId: x, personagemId: personagens.dele, vincular: false, visto }), rev = () => Number(linhasDe("PERSONAGENS").find((l) => l.id === personagens.dele).rev);
  restaurar(PRONTA); bom(B({ acao: "vincular_personagem", campanhaId: doBeto, personagemId: personagens.dele }));
  let r = tirar(A, m);
  t.ok("tirar daqui a ficha que já foi para outra mesa não a tira de lá", r.ok && r.jaFora === true && onde(personagens.dele) === doBeto, JSON.stringify(r));
  restaurar(PRONTA); const v = rev(); bom(tirar(A, m, v)); bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: personagens.dele })); r = tirar(A, m, v);
  t.ok("a que saiu e voltou tem outro vínculo, e o pedido antigo não a tira", r.erro === "conflito" && onde(personagens.dele) === m, JSON.stringify(r));
  t.ok("  quem a vê de volta tira", bom(tirar(A, m, rev())) && onde(personagens.dele) === "");
  t.ok("  e a ficha continua inteira, com quem é dela", bom(B({ acao: "ler_personagem", personagemId: personagens.dele })).dados.nome === "Do Beto");
}

/* =====================================================================
   DOCUMENTOS, NOTAS E COMBATES
   ===================================================================== */

t.grupo("Criar uma vez, e não trazer de volta o que saiu");
{
  const CRIA = [
    ["documento", "CAMPANHA_DOCUMENTOS", (F, d, o) => F(Object.assign({ acao: "salvar_documento", campanhaId: m, dados: Object.assign({ nome: "Carta", visiveis: [] }, d) }, o)), (id) => ({ acao: "excluir_documento", documentoId: id })],
    ["nota", "CAMPANHA_NOTAS", (F, d, o) => F(Object.assign({ acao: "salvar_nota_mestre", campanhaId: m, dados: Object.assign({ titulo: "Carta", conteudo: "" }, d) }, o)), (id) => ({ acao: "excluir_nota_mestre", notaId: id })],
    ["combate", "CAMPANHA_COMBATES", (F, d, o) => F(Object.assign({ acao: "salvar_combate", campanhaId: m, dados: Object.assign({ nome: "Carta", estado: "preparando", visiveis: [], participantes: [] }, d) }, o)), (id) => ({ acao: "excluir_combate", combateId: id })],
  ];
  for (const [que, aba, fazer, tirar] of CRIA) {
    restaurar(PRONTA); const n = () => linhasDe(aba).filter((l) => l.campanhaId === m).length, antes = n(), operacaoId = oid("janela");
    const um = bom(fazer(A, {}, { operacaoId })), dois = bom(fazer(A, {}, { operacaoId }));
    t.ok(que + ": criar de novo com a mesma operação devolve o que já nasceu", dois.repetida === true && dois.dados.id === um.dados.id && n() === antes + 1);
    t.ok("  outra conta com o mesmo identificador cria o dela", bom(fazer(C, {}, { operacaoId })).dados.id !== um.dados.id && n() === antes + 2);
    bom(A(Object.assign({ campanhaId: m }, tirar(um.dados.id)))); const r = fazer(A, {}, { operacaoId });
    t.ok("  excluído, a repetição atrasada não o traz de volta", r.erro === "nao_encontrado" && n() === antes + 1, JSON.stringify(r));
    t.ok("  nem uma edição que ficou aberta", fazer(A, { id: um.dados.id }, { rev: 1 }).erro === "nao_encontrado" && n() === antes + 1);
  }
  restaurar(PRONTA); const operacaoId = oid("mesa"), criar = (F) => F({ acao: "criar_campanha", operacaoId, dados: { sistema: "universal", nome: "Nova" } }), um = bom(criar(A)), dois = bom(criar(A));
  t.ok("campanha: criar de novo devolve a mesma", dois.repetida === true && dois.dados.id === um.dados.id && linhasDe("CAMPANHAS").filter((l) => l.nome === "Nova").length === 1);
  excluir(um.dados.id); const r = criar(A);
  t.ok("  e, excluída, a repetição atrasada não a recria", !r.ok && r.excluido === true && !linhasDe("CAMPANHAS").some((l) => l.nome === "Nova"), JSON.stringify(r));
}
{
  const img = () => linhasDe("CAMPANHA_DOCUMENTOS_IMAGENS").find((l) => l.documentoId === doc).imagem, por = (F, imagem, visto) => F({ acao: "salvar_imagem_documento", campanhaId: m, documentoId: doc, imagem, visto });
  restaurar(PRONTA); const visto = linhasDe("CAMPANHA_DOCUMENTOS").find((l) => l.id === doc).atualizadoEm; const NOVA = "data:image/png;base64,BBBB";
  bom(por(A, NOVA, visto)); t.ok("imagem do documento: a mesma, repetida, é reconhecida", por(A, NOVA, visto).repetida === true && img() === NOVA);
  bom(por(C, OUTRA)); const r = por(A, NOVA, visto);
  t.ok("  e a repetição não passa por cima da que outra tela pôs", r.erro === "conflito" && img() === OUTRA);
}

t.grupo("Efeitos das fichas e viagem: a decisão sobre o que já mudou");
{
  const ler = () => bom(A({ acao: "ler_personagem", personagemId: deOrdem })), morrendo = (F, visto) => F({ acao: "efeito_personagem", campanhaId: m, personagemId: deOrdem, op: "rastreador", chave: "morrendo", operacaoId: oid("efeito"), visto }), como = () => ler().dados.ordem.condicoes.morrendo;
  /* Quem estabiliza é a ficha, que guarda desde quando foi. */
  const estabilizar = () => { const l = ler(); l.dados.ordem.condicoes.morrendo.ativa = false; bom(A({ acao: "salvar_personagem", personagemId: deOrdem, rev: l.rev, dados: l.dados })); };
  restaurar(PRONTA); const visto = { valendo: false, desde: "" };
  t.ok("“Ativar Morrendo” vale para quem viu a ficha como ela está", morrendo(A, visto).ok && como().ativa === true);
  estabilizar(); const r = morrendo(A, visto);
  t.ok("  estabilizada depois, o pedido antigo não a põe morrendo outra vez", r.erro === "conflito" && como().ativa === false, JSON.stringify(r));
  t.ok("  quem a viu estabilizada, sim", morrendo(C, { valendo: false, desde: como().desde }).ok && como().ativa === true);
  estabilizar(); t.ok("  e o site de antes, que não diz o que viu, continua valendo", morrendo(A).ok && como().ativa === true);
}
{
  const V = G.RAMAViagens, operar = (F, operacao, extra) => F(Object.assign({ acao: "viagem_operar", campanhaId: m, opId: oid(), operacao }, extra)), vg = () => { const e = bom(A({ acao: "ler_viagens", campanhaId: m })).dados.estado; return e.viagens.find((x) => x.id === e.atual); }, por = (F, o, v) => operar(F, Object.assign({}, o, { antes: V.antesDe(v, o) }));
  restaurar(PRONTA); bom(operar(A, { tipo: "ligar", ativo: true })); bom(operar(A, { tipo: "nova_viagem", nome: "Serra" })); const vi = vg();
  bom(por(C, { tipo: "preparar", notas: "Do Caio." }, vi)); let r = por(A, { tipo: "preparar", notas: "Da Ana." }, vi);
  t.ok("viagem: a nota que outro mestre já mudou não é trocada", r.erro === "conflito" && vg().notas === "Do Caio.", JSON.stringify(r).slice(0, 200));
  t.ok("  o que ninguém mudou, sim", por(A, { tipo: "preparar", destino: "Vila" }, vi).ok && vg().destino === "Vila" && vg().notas === "Do Caio.");
  bom(operar(C, { tipo: "nova_viagem", nome: "Litoral" })); const outra = vg(); r = por(A, { tipo: "preparar", destino: "Porto" }, vi);
  t.ok("  e o que era da viagem que se via não cai na que outra tela abriu", outra.id !== vi.id && r.erro === "conflito" && vg().destino !== "Porto", JSON.stringify(vg()).slice(0, 160));

}

t.grupo("Uma ação que alcança várias fichas, ou a mesa e uma ficha, e para no meio");
{
  /* Três personagens de cada sistema, prontos como a criação os deixa. */
  const g = (ocupacao) => { const R = G.RAMAGoblins, o = R.fichaVazia(); o.ocupacao = ocupacao; o.descritor = "mediocre"; o.equipamentoInicial = 0; o.caracteristicas = [{ id: "c1", chave: "pintas" }]; if (ocupacao === "mercenario") o.escolhas.armaFavorita = "espada"; if (ocupacao === "bruxo") o.escolhas.magias = ["fogo", "cura", "gelo"]; R.concluirCriacao(o, () => 1); return o; };
  const t20 = (classe) => {
    const R = G.RAMATormenta20, b = R.fichaVazia(); b.atributosBase = { for: 3, des: 2, con: 2, int: 3, sab: 1, car: 0 }; b.raca = { id: "humano", variante: "", atributos: ["for", "con", "des"], escolhas: {} };
    b.origem = { id: "soldado", beneficios: [{ tipo: "pericia", id: "fortitude" }, { tipo: "pericia", id: "guerra" }], escolhas: {} }; b.niveis = [{ classe, escolhas: classe === "arcanista" ? { caminho: "bruxo" } : {} }];
    if (classe === "arcanista") b.magias = [{ id: "explosaoDeChamas", fonte: "classe:arcanista" }]; else b.inventario.itens = [R.normalizarItem({ ref: "espadaLonga", estado: "empunhado" })];
    return b;
  };
  const obl = (papel, atr) => { const R = G.RAMAOblivio, o = R.fichaVazia(); o.papel = papel; Object.assign(o.atributos, atr); G.RAMAOblivioCatalogo.papel[papel].lista.slice(0, 3).forEach((k) => o.especializacoes.push({ id: R.novoId("es"), conhecimento: k, origem: "papel" })); const lim = R.limiteTotal(o).total; o.corpo.regioes.forEach((r) => { r.limite = r.chave === "torso" ? lim - 4 : 1; }); R.concluirCriacao(o); return o; };
  const vamp = () => G.RAMAVampiro.fichaVazia();
  const SIS = {
    vampiro: { blocos: [vamp, vamp, vamp], dado: "roladorDeVampiro", valor: 5 },
    goblins: { ler: "ler_goblins", salvar: "salvar_goblins", mesa: G.RAMAGoblinsMesa, blocos: [() => g("lider"), () => g("bruxo"), () => g("mercenario")], semear: (e) => G.RAMAGoblinsMesa.adicionarInimigos(e, "guarda", 1), dado: "roladorDeGoblins", valor: 6 },
    tormenta20: { ler: "ler_tormenta20", salvar: "salvar_tormenta20", mesa: G.RAMATormenta20Mesa, blocos: [() => t20("guerreiro"), () => t20("arcanista"), () => t20("guerreiro")], semear: (e) => G.RAMATormenta20Mesa.adicionarAmeaca(e, "orcChefe", 1), dado: "roladorT20", valor: 15 },
    oblivio: { ler: "ler_oblivio", salvar: "salvar_oblivio", mesa: G.RAMAOblivioMesa, blocos: [() => obl("cuida", { carne: 2, forca: 0, fuga: 0, determinacao: 0, mente: 8 }), () => obl("age", { carne: 0, forca: 2, fuga: 6, determinacao: 2, mente: 0 }), () => obl("protege", { carne: 6, forca: 2, fuga: 0, determinacao: 2, mente: 0 })],
      semear: (e, f) => { e.fileiras.personas = f; G.RAMAOblivioMesa.adicionarAmeaca(e, "amalgamaGolfada", () => 1); e.encontro.ataquesPendentes.push({ id: "ap-1", ameaca: e.encontro.ameacas[0].id, nome: "Ameaça", persona: f[1], dano: 3, corpoACorpo: true }); }, dado: "roladorDoServidor", valor: 1 },
  };
  const NOMES = ["Bento", "Lia", "Davi"];
  /* [ação, o pedido, o que a repetição faz com o que faltou: "segue" ou "avisa"] */
  const CASOS = {
    vampiro: [
      ["XP para todos", (f) => ({ tipo: "xp", personagens: f, valor: 1 }), "segue"],
      ["alimentar-se de outro vampiro", (f) => ({ tipo: "alimentarDeVampiro", quem: f[0], doador: f[1], fome: 1 }), "segue"],
      ["Diablerie", (f) => ({ tipo: "diablerie", quem: f[0], vitima: f[1] }), "segue"],
    ],
    goblins: [
      ["efeito em todos", (f) => ({ tipo: "efeito", personagens: f, efeito: { nome: "Bênção", mods: { combate: 1 } } }), "segue"],
      ["novo dia", () => ({ tipo: "momentos", momentos: [{ tipo: "novoDia", descansou: false }] }), "segue"],
      ["regras da campanha", () => ({ tipo: "regras", regras: { vozGoblin: true } }), "segue"],
      ["Grito de Guerra", (f) => ({ tipo: "gritoDeGuerra", quem: f[0] }), "avisa"],
      ["Cura de um aliado", (f) => ({ tipo: "conjurar", quem: f[1], magia: "cura", aliados: [f[2]] }), "avisa"],
      ["ataque a um inimigo", (f, e) => ({ tipo: "atacarInimigo", quem: f[2], alvo: e.combate.participantes.find((p) => p.tipo !== "pc").id, pedido: {} }), "avisa"],
    ],
    tormenta20: [
      ["recompensa", (f) => ({ tipo: "recompensa", personagens: f, resumo: "Ponte", xp: Object.fromEntries(f.map((x) => [x, 100])) }), "segue"],
      ["condição em todos", (f) => ({ tipo: "condicao", personagens: f, condicao: "caido" }), "segue"],
      ["fim de cena", () => ({ tipo: "fimDeCena" }), "segue"],
      ["ataque a uma ameaça", (f, e, b) => ({ tipo: "atacarAmeaca", quem: f[0], ataque: G.RAMATormenta20.calcular(b).ataques[0].id, alvo: e.combate.participantes[0].id }), "avisa"],
      ["ataque de uma ameaça", (f, e) => ({ tipo: "ataqueAmeaca", participante: e.combate.participantes[0].id, ataque: "a0", personagem: f[0] }), "avisa"],
      ["magia numa ameaça", (f, e) => ({ tipo: "magiaAmeaca", quem: f[1], magia: "explosaoDeChamas", escolhas: { aprim: {} }, alvos: [e.combate.participantes[0].id] }), "avisa"],
    ],
    oblivio: [
      ["receber um ataque", (f) => ({ tipo: "receberAtaque", quem: f[1], pendente: "ap-1", regiao: "pernaD" }), "segue"],
      ["acerto numa Ameaça que corrói", (f, e) => ({ tipo: "ataqueAmeaca", quem: f[1], alvo: e.encontro.ameacas[0].id, sucessos: 9, dano: 2, corpoACorpo: true }), "segue"],
      ["Ajudar os Necessitados", (f) => ({ tipo: "habilidade", quem: f[0], chave: "ajudarOsNecessitados", alvos: [f[1]], param: { forcar: true } }), "avisa"],
    ],
  };
  const semMomento = (x) => JSON.stringify(x, (k, v) => ["quando", "em", "id", "operacoes", "atualizadoEm", "criadoEm"].indexOf(k) >= 0 ? undefined : v).replace(/\bdx-[a-z0-9]+-\d+/g, "dx");
  for (const sistema of Object.keys(CASOS)) {
    const s = SIS[sistema], original = s.dado && G[s.dado];
    restaurar(PRONTO); const c = novaMesa(A, "Mesa", { sistema }); bom(A({ acao: "salvar_participantes", campanhaId: c, membros: [conta(B)] }));
    const fs = s.blocos.map((bloco, i) => { const f = bom(B({ acao: "criar_personagem", dados: { tipoFicha: sistema, nome: NOMES[i], atributos: [], status: [], [sistema]: bloco() } })).dados.id; bom(B({ acao: "vincular_personagem", campanhaId: c, personagemId: f })); return f; });
    const daMesa = () => (s.ler ? bom(A({ acao: s.ler, campanhaId: c })).dados.estado : {}), ficha = (f) => bom(B({ acao: "ler_personagem", personagemId: f })).dados[sistema];
    if (sistema === "oblivio") bom(A({ acao: "oblivio_operar", campanhaId: c, opId: oid(), operacao: { tipo: "estresse", persona: fs[1], valor: 4, regiao: "torso" } }));
    if (s.semear) { const l = bom(A({ acao: s.ler, campanhaId: c })), e = l.dados.estado; s.semear(e, fs); bom(A({ acao: s.salvar, campanhaId: c, rev: l.rev || l.dados.rev || 0, opId: oid(), estado: e })); }
    const pronta = fotografar(), estadoDe = () => [semMomento(daMesa()), ...fs.map((f) => semMomento(ficha(f)))], partes = (antes) => estadoDe().map((x, i) => x !== antes[i]);
    if (s.dado) G[s.dado] = () => s.valor;
    for (const [nome, pedido, sobra] of CASOS[sistema]) {
      restaurar(pronta); semExecucao(); const antes = estadoDe(), operacao = pedido(fs, daMesa(), ficha(fs[0])), opId = oid(), pedir = () => A({ acao: sistema + "_operar", campanhaId: c, opId, operacao });
      const inteira = pedir(), certo = JSON.stringify(estadoDe()), quantas = partes(antes).filter(Boolean).length, erros = []; let pontos = 0, avisos = 0;
      if (!inteira.ok) { t.ok(sistema + ", " + nome, false, JSON.stringify(inteira).slice(0, 300)); continue; }
      if (pedir().repetida !== true || JSON.stringify(estadoDe()) !== certo) erros.push("a repetição da que terminou não é reconhecida");
      for (let k = 1; k < 40; k++) {
        restaurar(pronta); semExecucao(); ambiente.matarEm({ escritas: true, vez: k }); try { pedir(); } catch (e) { /* acabou ali */ }
        const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (!morreu) break; pontos++;
        const noMeio = JSON.stringify(estadoDe()), chegou = partes(antes).filter(Boolean).length, r = pedir(), fim = JSON.stringify(estadoDe());
        if (fim === certo) { if (!r.ok) erros.push(k + ": inteira, e responde " + r.erro); continue; }
        avisos++;
        if (sobra !== "avisa" || r.erro !== "parou_no_meio" || !/parou no meio: .+ a parte dela/.test(r.motivo) || fim !== noMeio || !chegou) erros.push(k + ": " + chegou + " de " + quantas + " partes, e " + (r.ok ? r.repetida ? "é dada como feita" : "ok, diferente da inteira" : r.erro + " " + (r.motivo || "")));
      }
      t.ok(sistema + ", " + nome + ": " + quantas + (quantas > 1 ? " partes" : " parte") + ", interrompida em " + pontos + " pontos, e o mesmo pedido de novo " + (sobra === "segue" ? "termina o que faltou, sem repetir" : "termina, ou diz quem já recebeu"), !erros.length && quantas > 0 && pontos > 1 && (sobra === "segue" || avisos > 0), erros.join(" | ") || JSON.stringify([quantas, pontos, avisos]));
    }
    if (s.dado) G[s.dado] = () => s.valor;
    /* Terminada, uma parte dela some de vista: a lista de operações da ficha
       ou da mesa dá a volta, ou a ficha sai da campanha. */
    const virou = [], saiu = []; let vistas = 0;
    const muitas = () => Array.from({ length: 320 }, () => oid("outra"));
    const darAVolta = (f) => { if (f) { const l = bom(B({ acao: "ler_personagem", personagemId: f })); l.dados[sistema].operacoes = muitas(); bom(B({ acao: "salvar_personagem", personagemId: f, rev: l.rev, dados: l.dados })); return; }
      const x = folha("CAMPANHA_" + sistema.toUpperCase()), oj = x.linhas[0].indexOf("opsJson"); x.linhas.slice(1).forEach((l) => { l[oj] = JSON.stringify(muitas().slice(0, 120)); }); semExecucao(); ambiente.cache.clear(); };
    for (const [nome, pedido] of CASOS[sistema]) {
      restaurar(pronta); semExecucao(); const operacao = pedido(fs, daMesa(), ficha(fs[0])), opId = oid(), pedir = () => A({ acao: sistema + "_operar", campanhaId: c, opId, operacao });
      bom(pedir()); semExecucao(); const feita = fotografar(), certo = JSON.stringify(estadoDe());
      for (const f of [...fs, ...(s.semear ? [""] : [])]) {
        restaurar(feita); darAVolta(f); let r = pedir(); vistas++;
        if (!r.repetida || JSON.stringify(estadoDe()) !== certo) virou.push(nome + ", " + (f ? NOMES[fs.indexOf(f)] : "a mesa") + ": " + JSON.stringify(r).slice(0, 160));
        if (!f) continue;
        restaurar(feita); bom(B({ acao: "vincular_personagem", campanhaId: c, personagemId: f, vincular: false })); r = pedir();
        if (r.erro === "parou_no_meio" || JSON.stringify(estadoDe()) !== certo) saiu.push(nome + ", sem " + NOMES[fs.indexOf(f)] + ": " + JSON.stringify(r).slice(0, 160));
      }
    }
    t.ok(sistema + ": terminada há muito tempo, e com a lista de uma parte já em outras operações, a mesma ação é repetição (" + vistas + " casos)", !virou.length && vistas > 8, virou.join(" | "));
    t.ok("  e, com uma ficha fora da campanha, também não se refaz nem se dá por parada", !saiu.length, saiu.join(" | "));

    /* As marcas não tomam o lugar dos ids: só as das últimas ações ficam. */
    {
      restaurar(pronta); semExecucao(); const operacao = CASOS[sistema][0][1](fs, daMesa(), ficha(fs[0])), ids = []; let primeira = "";
      if (sistema !== "oblivio") {
        for (let i = 0; i < 30; i++) { const id = oid(); ids.push(id); bom(A({ acao: sistema + "_operar", campanhaId: c, opId: id, operacao })); if (!i) primeira = JSON.stringify(ficha(fs[0]).operacoes); }
        const l = ficha(fs[0]).operacoes, marcas = l.filter((x) => /^parte:/.test(x)), antes = JSON.stringify(estadoDe()), de = A({ acao: sistema + "_operar", campanhaId: c, opId: ids[0], operacao });
        t.igual("  trinta ações depois, a ficha guarda os trinta ids e as marcas das doze últimas", [ids.every((x) => l.includes(x)), marcas.length, marcas.every((x) => ids.slice(-12).some((y) => x.includes(y))), /parte:/.test(primeira)], [true, 12, true, true]);
        t.ok("    e a primeira, repetida, continua sendo repetição", de.repetida === true && JSON.stringify(estadoDe()) === antes, JSON.stringify(de).slice(0, 160));
      }
    }

    /* O que faltou só se completa quando se prova: a ficha que deu a volta
       depois da parada fica como está, e a outra recebe. */
    if (sistema === "tormenta20") {
      restaurar(pronta); semExecucao(); const opId = oid(), pedir = () => A({ acao: "tormenta20_operar", campanhaId: c, opId, operacao: CASOS.tormenta20[0][1](fs) }), xps = () => fs.map((f) => ficha(f).xp), antes = xps();
      for (let k = 2; k < 40; k++) { restaurar(pronta); semExecucao(); ambiente.matarEm({ escritas: true, vez: k }); try { pedir(); } catch (e) { /* acabou ali */ } ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (xps()[0] === antes[0] + 100) break; }
      const meio = xps(); darAVolta(fs[2]); const r = pedir();
      t.igual("  parada na primeira ficha: a segunda recebe, e a que não prova que faltou não arrisca receber duas vezes", [meio, r.ok, r.dados && r.dados.gravadas, xps()], [[antes[0] + 100, antes[1], antes[2]], true, 1, [antes[0] + 100, antes[1] + 100, antes[2]]]);
      t.igual("  e de novo, nada", [pedir().repetida, xps()], [true, [antes[0] + 100, antes[1] + 100, antes[2]]]);
    }

    /* Interrompida antes de tudo, a ação rola outra vez; depois da primeira
       parte, não. O histórico mostra a que valeu. */
    const rola = { tormenta20: 3, goblins: 5 }[sistema];
    if (rola !== undefined) {
      restaurar(pronta); semExecucao(); const operacao = CASOS[sistema][rola][1](fs, daMesa(), ficha(fs[0])), errado = [], sem = []; let pontos = 0;
      for (let k = 1; k < 20; k++) {
        restaurar(pronta); semExecucao(); const opId = oid(), pedir = (d) => { G[s.dado] = () => d; return A({ acao: sistema + "_operar", campanhaId: c, opId, operacao }); };
        ambiente.matarEm({ escritas: true, vez: k }); try { pedir(5); } catch (e) { /* acabou ali */ } const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (!morreu) break; pontos++;
        const r = pedir(6), valeu = r.ok && !r.repetida ? 6 : 5, rol = linhasDe("CAMPANHA_ROLAGENS").filter((l) => String(l.id).includes(opId)).map((l) => JSON.parse(l.dadosJson).rolagens);
        if (!rol.length) sem.push(k); else if (rol.length > 1 || rol[0].some((x) => x !== valeu)) errado.push(k + ": " + JSON.stringify([rol, valeu]));
      }
      t.ok(sistema + ", a rolagem do histórico é a que valeu, em " + pontos + " pontos", !errado.length && pontos > 2, errado.join(" | "));
      t.ok("  e só falta quando a execução acaba na gravação dela", sem.length <= 1, "pontos sem rolagem: " + sem.join(", "));
    }

    /* O id mais comprido que um pedido pode ter. */
    if (sistema === "tormenta20" || sistema === "oblivio") {
      const ruins = [], [nome, pedido] = CASOS[sistema][0]; let meio = 0;
      for (const tamanho of [75, 80]) for (let k = 1; k < 20; k++) {
        restaurar(pronta); semExecucao(); const operacao = pedido(fs, daMesa(), ficha(fs[0])), opId = oid("o".repeat(tamanho - 11)), pedir = () => A({ acao: sistema + "_operar", campanhaId: c, opId, operacao });
        bom(pedir()); const certo = JSON.stringify(estadoDe()); restaurar(pronta); semExecucao(); const zero = JSON.stringify(estadoDe());
        ambiente.matarEm({ escritas: true, vez: k }); try { pedir(); } catch (e) { /* acabou ali */ } const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (!morreu) break;
        const parou = JSON.stringify(estadoDe()); if (parou !== zero && parou !== certo) meio++;
        const r = pedir(); if (!r.ok || JSON.stringify(estadoDe()) !== certo || !pedir().repetida) ruins.push(tamanho + ", " + k + ": " + JSON.stringify(r).slice(0, 160));
      }
      t.ok(sistema + ", " + nome + ": com o id do pedido no tamanho máximo, interrompida e repetida dá no mesmo", !ruins.length && meio > 1, ruins.join(" | ") || meio + " paradas no meio");
    }

    /* Uma das fichas está na campanha e não se monta. */
    {
      const [nome, pedido] = CASOS[sistema][0]; restaurar(pronta); semExecucao(); const operacao = pedido(fs, daMesa(), ficha(fs[0])), opId = oid(), pedir = () => A({ acao: sistema + "_operar", campanhaId: c, opId, operacao }), alvo = sistema === "oblivio" ? fs[1] : fs[2], sas = () => JSON.stringify(fs.filter((f) => f !== alvo).map((f) => semMomento(ficha(f)))), antes = sas();
      const conserta = estragarFicha(alvo), r = pedir(), depois = sas(); conserta();
      t.ok(sistema + ", " + nome + ": com uma das fichas ilegível, é recusada inteira, e diz qual", r.erro === "ficha_ilegivel" && r.motivo.includes(NOMES[fs.indexOf(alvo)]) && depois === antes, JSON.stringify(r).slice(0, 200));
      const de = pedir(), inteira = JSON.stringify(estadoDe()); t.ok("  consertada, o mesmo pedido vale para todas, uma vez", de.ok && !de.repetida && pedir().repetida && JSON.stringify(estadoDe()) === inteira, JSON.stringify(de).slice(0, 200));
    }
    if (s.dado) G[s.dado] = original;
  }
}
{
  /* O combate anda, e as fichas contam o turno depois dele. */
  const contados = () => (bom(A({ acao: "ler_personagem", personagemId: deOrdem })).dados.ordem.condicoes.morrendo.eventos || []).map((e) => e.id);
  restaurar(PRONTA); bom(A({ acao: "efeito_personagem", campanhaId: m, personagemId: deOrdem, op: "rastreador", chave: "morrendo", operacaoId: oid() }));
  const lote = (rev, opId, ops) => A({ acao: "atualizar_combate", campanhaId: m, combateId: combate, rev, opId, ops }), revDele = () => Number(linhasDe("CAMPANHA_COMBATES").find((l) => l.id === combate).rev);
  bom(lote(revDele(), oid(), [{ tipo: "adicionar", participantes: [{ id: "p-um", tipo: "personagem", personagemId: deOrdem, ordem: 20 }, { id: "c-dois", tipo: "criatura", nome: "Existido", ordem: 5, snapshot: { status: [] } }] }]));
  semExecucao(); const pronta = fotografar(), rev = revDele(), erros = []; let pontos = 0, faltou = 0;
  for (let k = 1; k < 30; k++) {
    restaurar(pronta); semExecucao(); const opId = oid(), pedir = () => lote(rev, opId, [{ tipo: "estado", valor: "ativo" }]);
    ambiente.matarEm({ escritas: true, vez: k }); try { pedir(); } catch (e) { /* acabou ali */ } const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (!morreu) break; pontos++;
    if (revDele() > rev && !contados().length) faltou++;
    const r = pedir(), depois = pedir(); if (!r.ok || !depois.repetida || contados().length !== 1) erros.push(k + ": " + JSON.stringify([r.ok, r.repetida, contados()]));
  }
  t.ok("Ordem, o turno que anda e a ficha que o conta: interrompidos em " + pontos + " pontos, o mesmo pedido de novo conta uma vez", !erros.length && faltou > 0, erros.join(" | ") || "nenhum ponto entre os dois");
  /* Terminado, o pedido atrasado não conta no que veio depois. */
  restaurar(pronta); semExecucao(); const opId = oid(); bom(lote(rev, opId, [{ tipo: "estado", valor: "ativo" }]));
  const l = bom(A({ acao: "ler_personagem", personagemId: deOrdem })); l.dados.ordem.condicoes.morrendo.eventos = []; bom(A({ acao: "salvar_personagem", personagemId: deOrdem, rev: l.rev, dados: l.dados }));
  t.ok("  e, com a ficha já mudada depois, não conta de novo", lote(rev, opId, [{ tipo: "estado", valor: "ativo" }]).repetida === true && contados().length === 0);
  bom(lote(revDele(), oid(), [{ tipo: "turno", direcao: "proximo" }])); const ops = JSON.parse(linhasDe("CAMPANHA_COMBATES").find((x) => x.id === combate).dadosJson).ops;
  {
    /* Um lote com muitos turnos: a ficha que os perdeu conta todos. */
    restaurar(pronta); semExecucao(); bom(lote(revDele(), oid(), [{ tipo: "estado", valor: "ativo" }]));
    const f = bom(A({ acao: "ler_personagem", personagemId: deOrdem })); f.dados.ordem.condicoes.efeitos = [{ id: "ef-longo", chave: "abalado", nome: "Abalado", duracao: { tipo: "turnos", turnos: 60, momento: "fim", contador: "afetado" }, eventos: [], descartados: [], aplicadoEm: "2020-01-01T00:00:00.000Z" }];
    bom(A({ acao: "salvar_personagem", personagemId: deOrdem, rev: f.rev, dados: f.dados })); semExecucao();
    const longa = fotografar(), rev = revDele(), muitos = Array.from({ length: 23 }, () => ({ tipo: "turno", direcao: "proximo" })), ruins = [], passou = () => bom(A({ acao: "ler_personagem", personagemId: deOrdem })).dados.ordem.condicoes.efeitos[0].eventos.length; let faltaram = 0;
    bom(lote(rev, oid(), muitos)); const certo = passou();
    for (let k = 1; k < 30; k++) {
      restaurar(longa); semExecucao(); const opId = oid(), pedir = () => lote(rev, opId, muitos);
      ambiente.matarEm({ escritas: true, vez: k }); try { pedir(); } catch (e) { /* acabou ali */ } const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (!morreu) break;
      if (revDele() > rev && !passou()) faltaram++;
      pedir(); if (passou() !== certo) ruins.push(k + ": " + passou());
    }
    t.ok("  um lote com 23 turnos, interrompido e repetido, conta os mesmos " + certo + " turnos na ficha", !ruins.length && certo > 10 && faltaram > 0, ruins.join(" | ") || [certo, faltaram].join());
  }
  {
    /* Excluir o combate com o lote desta tela ainda sem resposta. `minha`: o id dele. */
    const some = (visto, minha) => A({ acao: "excluir_combate", campanhaId: m, combateId: combate, visto, minha }), ha = () => linhasDe("CAMPANHA_COMBATES").some((l) => l.id === combate);
    restaurar(pronta); semExecucao(); const meu = oid(), anda = (F, id, v) => bom(F({ acao: "atualizar_combate", campanhaId: m, combateId: combate, rev: v, opId: id, ops: [{ tipo: "iniciativa", participanteId: "c-dois", valor: 1 + v }] }));
    anda(A, meu, rev); semExecucao(); const comMeu = fotografar();
    t.ok("excluir o combate: o que andou por esta mesma tela, e ela ainda não soube, não é de outra pessoa", some(rev, meu).ok && !ha());
    restaurar(comMeu); t.ok("  sem dizer qual era, é conflito", some(rev).erro === "conflito" && ha());
    restaurar(comMeu); anda(C, oid(), rev + 1); t.ok("  com outro mestre depois do meu, também", some(rev, meu).erro === "conflito" && ha());
    restaurar(pronta); semExecucao(); anda(C, oid(), rev); t.ok("  e com o de outro mestre no lugar do meu, que não chegou, também", some(rev, meu).erro === "conflito" && ha());
    restaurar(pronta); semExecucao(); t.ok("  o meu não chegou e nada mudou: exclui", some(rev, meu).ok && !ha());
    restaurar(pronta); semExecucao(); bom(lote(rev, opId, [{ tipo: "estado", valor: "ativo" }]));
  }
  t.ok("  os turnos ficam só com o último lote", ops.filter((o) => o.turnos).length === 1 && !!ops[ops.length - 1].turnos, JSON.stringify(ops).slice(0, 300));

  /* Quem sai do combate com o turno ainda tem o fim dele para contar. */
  restaurar(pronta); semExecucao();
  const f = bom(A({ acao: "ler_personagem", personagemId: deOrdem }));
  f.dados.ordem.condicoes.efeitos = [{ id: "ef-abalado", chave: "abalado", nome: "Abalado", duracao: { tipo: "turnos", turnos: 5, momento: "fim", contador: "afetado" }, eventos: [], descartados: [], aplicadoEm: "2020-01-01T00:00:00.000Z" }];
  bom(A({ acao: "salvar_personagem", personagemId: deOrdem, rev: f.rev, dados: f.dados })); bom(lote(revDele(), oid(), [{ tipo: "estado", valor: "ativo" }]));
  semExecucao(); const emCombate = fotografar(), rev2 = revDele(), fins = () => bom(A({ acao: "ler_personagem", personagemId: deOrdem })).dados.ordem.condicoes.efeitos[0].eventos.length, ruins = []; let partes = 0;
  for (let k = 1; k < 30; k++) {
    restaurar(emCombate); semExecucao(); const opId = oid(), pedir = () => lote(rev2, opId, [{ tipo: "remover", participanteId: "p-um" }]);
    ambiente.matarEm({ escritas: true, vez: k }); try { pedir(); } catch (e) { /* acabou ali */ } const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (!morreu) break; partes++;
    const r = pedir(); pedir(); if (!r.ok || fins() !== 1) ruins.push(k + ": " + JSON.stringify([r.ok, r.repetida, fins()]));
  }
  t.ok("  tirar do combate quem está com o turno: interrompido em " + partes + " pontos, o fim do turno conta uma vez", !ruins.length && partes > 2, ruins.join(" | "));
  bom(lote(revDele(), oid(), [{ tipo: "turno", direcao: "proximo" }]));
  t.ok("  e quem saiu não fica guardado depois", !JSON.parse(linhasDe("CAMPANHA_COMBATES").find((x) => x.id === combate).dadosJson).ops.some((o) => o.sairam));
}

t.grupo("Uma campanha sem os registros de controle desta etapa");
{
  restaurar(PRONTA);
  const f = ambiente.planilha.getSheetByName("CAMPANHAS").linhas, i = f.findIndex((l) => l[0] === m), cj = f[0].indexOf("dadosJson");
  const d = JSON.parse(f[i][cj]); delete d.decisoes; delete d.entradas; delete d.sairam; f[i][cj] = JSON.stringify(d); semExecucao(); ambiente.cache.clear(); const antes = JSON.stringify(f[i]);
  t.ok("abre, sincroniza e rola sem ninguém gravar nela", bom(A({ acao: "ler_campanha", campanhaId: m })) && bom(B({ acao: "sincronizar_campanha", campanhaId: m })) && bom(rolar(B, m, { personagemId: personagens.dele })) && JSON.stringify(f[i]) === antes);
  t.ok("  a primeira decisão vale, e as outras coisas dela ficam como estavam", bom(A({ acao: "salvar_campanha", campanhaId: m, visto: { config: versao("config") }, operacaoId: oid(), dados: { nome: "De antes" } })) && linha().nome === "De antes" && dados().descricao === "Primeira." && dados().sistema === "ordem");
}

t.fim();
