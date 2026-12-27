/* =====================================================================
   R.A.M.A. — testes: BRUTAL, quem recebe a ação e quem saiu da campanha
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-brutal-saidas.js
       deno run --allow-read testes/executar-brutal-saidas.js --servico-avancado

   Ninguém marcado não é "todas", e quem saiu da campanha não recebe nem faz
   mais nada no Thriller, sem perder o que tinha e sem travar a mesa. Pelo
   servidor simulado (srv-*) e pela Mesa da Diretora de verdade contra ele
   (tela-*); as letras são as dos critérios. O que se confere é relido da linha
   gravada em CAMPANHA_BRUTAL. E as recargas de quem está fora (rec-*): o tempo
   do Thriller passa para ela, sem participar de nada. --parte=srv, rec ou tela. Com --site=<pasta>
   e --backend=<pasta>, vê-se como era antes.
   Relógio simulado; dados do servidor numa fila; dados sintéticos.
   ===================================================================== */

import { A, ambiente, B, C, COM_SERVICO, entrar, escrever, fotografar, linhasDe, restaurar, t } from "./biblioteca-cenario.js";
import { bom, conta, novaMesa, oid, noCaminho, semExecucao } from "./campanha-cenario.js";
import { abrirCampanha, MESAS, respira } from "./campanha-pagina.js";

const G = globalThis, real = Date.now.bind(Date); let adiante = 0; Date.now = () => real() + adiante;
const PARTE = (Deno.args.find((a) => a.startsWith("--parte=")) || "").slice(8);
const fila = []; G.roladorDeBrutal = () => { if (!fila.length) throw new Error("o servidor rolou sem esperar"); return fila.shift(); };

/* ---------- o cenário: ana é a Diretora; Alice é do beto, Bruno e Cora do caio ---------- */

const m = novaMesa(A, "Farol", { sistema: "brutal" });
bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C)] }));
const vincular = (F, id, sim, mm) => { const r = bom(F({ acao: "vincular_personagem", personagemId: id, campanhaId: mm || m, vincular: sim })); semExecucao(); return r; };
const nova = (F, nome, arquetipo) => { const id = bom(F({ acao: "criar_personagem", dados: { schemaVersion: 32, tipoFicha: "brutal", nome, campanhaId: null, brutal: G.RAMABrutal.normalizar({ arquetipo }), atributos: [], pericias: [], status: [] } })).dados.id; vincular(F, id, true); return id; };
const alice = nova(B, "Alice", "atleta"), bruno = nova(C, "Bruno", "inocente"), cora = nova(C, "Cora", "nerd");
const donoDe = { [alice]: B, [bruno]: C, [cora]: C };
const sai = (id) => vincular(donoDe[id] || C, id, false), volta = (id) => vincular(donoDe[id] || C, id, true);
const renomear = (F, id, nome) => { const l = bom(F({ acao: "ler_personagem", personagemId: id })); l.dados.nome = nome; bom(F({ acao: "salvar_personagem", personagemId: id, rev: l.rev, dados: l.dados })); semExecucao(); };

const linha = (mm) => linhasDe("CAMPANHA_BRUTAL").find((l) => l.campanhaId === (mm || m));
const gravado = (mm) => JSON.parse(linha(mm).dadosJson);
const operar = (F, operacao, o) => { const r = F(Object.assign({ acao: "brutal_operar", campanhaId: m, opId: oid("brt"), operacao }, o)); semExecucao(); return r; };
const D = (operacao, o) => operar(A, operacao, o), faz = (operacao, o) => bom(D(operacao, o), operacao.tipo);
const cai = (...faces) => { fila.length = 0; fila.push(...faces); };
const ela = (id, e) => { const s = Object.assign({}, (e || gravado()).sobreviventes[id]); delete s.foraDaCampanha; return JSON.stringify(s); };
const mesa = (e) => { const g = e || gravado(); return [g.diretora.pilha, g.diretora.ph, g.descarte]; };
const assassino = (a, b, unicas) => faz({ tipo: "configurarAssassino", modelo: "personalizado", nome: "Vulto", ameacas: [a, b], acoesUnicas: unicas, apavoro: "suaHoraChegou", dados: 12, ph: 30, sustos: 3, aplicarPilha: true }, { rev: linha() ? linha().rev : 0 });
const encontro = (quem) => faz({ tipo: "iniciarEncontro", participantes: quem || [alice, bruno, cora], meta: 5 });
const vezDe = (e) => e.encontro ? e.encontro.ordem[e.encontro.vez] : "";
const ateOAssassino = () => { for (let i = 0; i < 9 && vezDe(gravado()) !== "assassino"; i++) faz({ tipo: "passarVez", de: vezDe(gravado()) }); };
assassino("mestre", "estrategico", ["possuir", "restringir"]);
const PRONTA = fotografar();

const caso = async (nome, fn) => { if (PARTE && !nome.startsWith(PARTE)) return; restaurar(PRONTA); adiante = 0; fila.length = 0; semExecucao(); try { await fn(); } catch (e) { t.ok(nome + ": o roteiro foi até o fim", false, String(e && e.stack || e).slice(0, 500)); } ambiente.removerGanchos(); };
/* A recusa inteira: nada rolado, e a linha gravada igual, byte a byte. */
function recusa(nome, op, F) {
  const antes = JSON.stringify(linha()), rol = linhasDe("CAMPANHA_ROLAGENS").length; cai(6, 5, 4);
  const r = operar(F || A, op);
  t.igual(nome, [r.ok, r.erro, !!r.motivo, fila.length, JSON.stringify(linha()) === antes, linhasDe("CAMPANHA_ROLAGENS").length === rol], [false, "dados_invalidos", true, 3, true, true]);
  return r;
}

if (!PARTE || PARTE === "srv") t.grupo("O servidor: ninguém marcado não é “todas”");
await caso("srv-B", () => {
  recusa("B · ASSUSTAR com a lista vazia: recusado, sem teste nenhum", { tipo: "assustar", alvos: [] });
  recusa("  com null no lugar da lista também", { tipo: "assustar", alvos: null });
  recusa("  pedir teste para ninguém", { tipo: "pedirTeste", teste: "comum", alvos: [] });
  recusa("H · iniciar Encontro sem ninguém escolhido", { tipo: "iniciarEncontro", participantes: [], meta: 3, dificultar: true });
  faz({ tipo: "assustar", alvos: [alice, bruno, cora] }); t.igual("F · com as três marcadas, o teste é das três", gravado().pedidos.at(-1).alvos, [alice, bruno, cora]);
  sai(alice); faz({ tipo: "assustar", alvos: [alice, bruno] }); t.igual("D · Alice e Bruno marcados, e Alice já saiu: só Bruno", gravado().pedidos.at(-1).alvos, [bruno]);
  recusa("C · só Alice marcada, e ela saiu: ninguém recebe no lugar", { tipo: "assustar", alvos: [alice] });
});
await caso("srv-G", () => {
  encontro(); sai(bruno); ateOAssassino(); const a = gravado(); faz({ tipo: "assustar" }); const e = gravado();
  t.igual("G · ASSUSTAR no Encontro, sem lista: quem está nele e na campanha, pelo mesmo custo", [e.pedidos.at(-1).alvos, a.encontro.sustos - e.encontro.sustos, e.encontro.acaoFeita, mesa(a), mesa(e)], [[alice, cora], 1, true, mesa(a), mesa(a)]);
  faz({ tipo: "fimDoTurno" }); ateOAssassino(); recusa("  no Encontro, a lista vazia também não é “todas”", { tipo: "assustar", alvos: [] });
});

if (!PARTE || PARTE === "srv") t.grupo("O servidor: cada operação sobre quem saiu");
/* Cada uma vale com Alice na campanha (senão a recusa não provaria nada) e é
   recusada inteira depois que ela sai, com a mesa igual em tudo o mais. */
const marcar = (nome, valor) => { faz({ tipo: "marcador", alvo: alice, nome, valor }); return gravado().sobreviventes[alice].marcadores.at(-1).id; };
const possuidaEm6 = (id) => { encontro(); ateOAssassino(); faz({ tipo: "possuir", alvo: id }); const p = gravado().sobreviventes[id].marcadores.find((x) => x.tipo === "possessao").id; faz({ tipo: "marcador", alvo: id, acao: "ajustar", marcador: p, valor: 6 }); };
const feridaPor = (a, b, u) => { assassino(a, b, u); encontro(); ateOAssassino(); cai(2); faz({ tipo: "ferir", alvo: alice }); };
const testeEsperando = () => { faz({ tipo: "ajustar", alvo: alice, campo: "ferida", delta: 3 }); cai(2, 5); faz({ tipo: "teste", quem: alice, dados: 2, estilo: "potente" }); };
const noTurno = () => { encontro(); ateOAssassino(); }, vezDeBruno = () => { encontro(); faz({ tipo: "passarVez", de: alice }); };
const SOBRE_ELA = {
  "FERIR": () => (noTurno(), { tipo: "ferir", alvo: alice }),
  "MATAR": () => (noTurno(), { tipo: "matar", alvo: alice }),
  "POSSUIR": () => (noTurno(), { tipo: "possuir", alvo: alice }),
  "RESTRINGIR": () => (noTurno(), { tipo: "restringir", alvo: alice }),
  "INCAPACITAR": () => (feridaPor("mestre", "estrategico", ["segurar", "incapacitar"]), { tipo: "incapacitar", alvo: alice, estilo: "potente" }),
  "SEGURAR": () => (feridaPor("mestre", "estrategico", ["segurar", "incapacitar"]), { tipo: "segurar", alvo: alice }),
  "ACIDENTAR": () => { assassino("estrategico", "mestre", ["acidentar", "possuir"]); faz({ tipo: "assustar", alvos: [alice] }); const p = gravado().pedidos.at(-1).id; cai(1); faz({ tipo: "teste", quem: alice, pedido: p }); return { tipo: "acidentar", alvo: alice, pedido: p }; },
  "matar pela possuída, Alice a vítima": () => { possuidaEm6(bruno); faz({ tipo: "fimDoTurno" }); while (vezDe(gravado()) !== bruno) faz({ tipo: "passarVez" }); return { tipo: "matarPorPossessao", possuida: bruno, alvo: alice }; },
  "matar pela possuída, Alice a possuída": () => { possuidaEm6(alice); faz({ tipo: "fimDoTurno" }); return { tipo: "matarPorPossessao", possuida: alice, alvo: bruno }; },
  "SUA HORA CHEGOU!": () => ({ tipo: "iniciarEncontro", participantes: [bruno, cora], meta: 3, suaHora: { alvo: alice, marcador: marcar("Infecção", 2) } }),
  "começar o Encontro só com ela": () => ({ tipo: "iniciarEncontro", participantes: [alice], meta: 3 }),
  "pedir teste": () => ({ tipo: "pedirTeste", teste: "comum", alvos: [alice] }),
  "ASSUSTAR": () => ({ tipo: "assustar", alvos: [alice] }),
  "Armadilha": () => ({ tipo: "intento", chave: "armadilha", alvo: alice }),
  "dar PT": () => ({ tipo: "darPt", alvo: alice, valor: 2 }),
  "ajustar a Ferida": () => ({ tipo: "ajustar", alvo: alice, campo: "ferida", delta: 1 }),
  "dar um marcador": () => ({ tipo: "marcador", alvo: alice, nome: "Infecção", valor: 2 }),
  "tirar um marcador": () => ({ tipo: "marcador", alvo: alice, acao: "remover", marcador: marcar("Infecção", 2) }),
  "incapacitar um Estilo à mão": () => ({ tipo: "estilo", alvo: alice, estilo: "potente", incapacitado: true }),
  "tirar da cena": () => ({ tipo: "presenca", alvo: alice, presente: false }),
  "matar por decisão da mesa": () => ({ tipo: "situacao", alvo: alice, situacao: "morta" }),
  "teste dela, pela Diretora": () => ({ tipo: "teste", quem: alice, dados: 2, estilo: "potente" }),
  "confirmar o teste que ela deixou": () => (testeEsperando(), { tipo: "confirmarTeste", quem: alice }),
  "sacrificar um dado dela": () => ({ tipo: "dadoManual", quem: alice, acao: "sacrificar" }),
  "Apego dela": () => ({ tipo: "apego", quem: alice, apego: "item" }),
  "Desejo Obscuro dela": () => ({ tipo: "apego", quem: alice, apego: "desejo" }),
  "Recurso para ela": () => ({ tipo: "recurso", quem: alice, nome: "Lanterna" }),
  "Vantagem dela": () => (faz({ tipo: "darPt", alvo: alice, valor: 9 }), { tipo: "vantagem", quem: alice, chave: "planejarFuga" }),
  "Ajudar Alguém, Alice a ajudada": () => (vezDeBruno(), faz({ tipo: "ajustar", alvo: alice, campo: "pilha", delta: -3 }), { tipo: "acaoEncontro", quem: bruno, acao: "ajudarAlguem", dados: 2, estilo: "sagaz", alvo: alice }),
  "Arriscar Tudo por ela": () => (vezDeBruno(), { tipo: "acaoEncontro", quem: bruno, acao: "arriscarTudo", alvo: alice }),
  "livrar Alice, SEGURADA": () => { feridaPor("mestre", "estrategico", ["segurar", "incapacitar"]); faz({ tipo: "segurar", alvo: alice }); faz({ tipo: "fimDoTurno" }); faz({ tipo: "passarVez" }); return { tipo: "acaoEncontro", quem: bruno, acao: "livrarAliada", dados: 2, estilo: "sagaz", alvo: alice }; },
  "Compartilhar Forças com ela": () => (faz({ tipo: "darPt", alvo: bruno, valor: 5 }), { tipo: "vantagem", quem: bruno, chave: "compartilharForcas", alvo: alice, valor: 3 }),
  "Tomar Jeito para ela": () => (faz({ tipo: "darPt", alvo: bruno, valor: 5 }), faz({ tipo: "estilo", alvo: alice, estilo: "potente", incapacitado: true }), { tipo: "vantagem", quem: bruno, chave: "tomarJeito", alvo: alice, estilo: "potente" }),
};
for (const nome of Object.keys(SOBRE_ELA)) await caso("srv-L", () => {
  const op = SOBRE_ELA[nome](), pronta = fotografar(); cai(5, 5, 5); const boa = D(op);
  t.ok("L · " + nome + ": vale com Alice na campanha", boa.ok, JSON.stringify(boa).slice(0, 200));
  restaurar(pronta); semExecucao(); sai(alice); recusa("  e é recusada inteira depois que ela sai", op);
});

if (!PARTE || PARTE === "srv") t.grupo("O servidor: a corrida, a volta e a outra campanha");
await caso("srv-M", () => {
  encontro(); ateOAssassino(); faz({ tipo: "ajustar", alvo: alice, campo: "ferida", delta: 1 }); const antes = [mesa(), ela(alice)]; cai(6);
  const r = noCaminho(() => operar(A, { tipo: "ferir", alvo: alice }), () => sai(alice));
  t.igual("M · ela sai com o FERIR a caminho: o servidor confere na hora, e nada muda", [r.ok, !!r.motivo, fila.length, [mesa(), ela(alice)], gravado().seis], [false, true, 1, antes, null]);
  cai(4); const f = D({ tipo: "ferir", alvo: bruno }), e = gravado();
  t.igual("N · e FERIR em Bruno, em seguida, funciona", [f.ok, e.sobreviventes[bruno].ferida, e.sobreviventes[bruno].sequelas, ela(alice), e.diretora.pilha], [true, 4, 1, antes[1], antes[0][0] - 1]);
  volta(alice); t.igual("P · de volta, ela está como estava, e segue no Encontro", [ela(alice), D({ tipo: "ferir", alvo: bruno }).ok, vezDe(gravado())], [antes[1], false, "assassino"]);
  faz({ tipo: "fimDoTurno" }); t.igual("  e a vez dela volta a existir", vezDe(gravado()), alice);
});
await caso("srv-O", () => {
  faz({ tipo: "ajustar", alvo: alice, campo: "ferida", delta: 2 }); encontro(); ateOAssassino(); sai(alice); const outra = nova(C, "Alice", "atleta");
  recusa("O · outra Alice entra: não está no Encontro, e não recebe o FERIR", { tipo: "ferir", alvo: outra });
  faz({ tipo: "assustar" }); const e = gravado(); t.igual("  nem o susto, nem o que a primeira tinha", [e.pedidos.at(-1).alvos, e.sobreviventes[outra].ferida, e.sobreviventes[alice].ferida], [[bruno, cora], 0, 2]);
});
await caso("srv-P", () => {
  faz({ tipo: "darPt", alvo: alice, valor: 9 }); faz({ tipo: "apego", quem: alice, apego: "item" }); faz({ tipo: "vantagem", quem: alice, chave: "planejarFuga" }); marcar("Infecção", 4); faz({ tipo: "recurso", quem: alice, nome: "Lanterna", usos: 2 });
  encontro(); faz({ tipo: "usarPlanejarFuga", quem: alice }); ateOAssassino(); cai(3); faz({ tipo: "ferir", alvo: alice }); faz({ tipo: "fimDoTurno" }); const antes = ela(alice); sai(alice);
  faz({ tipo: "passarVez", de: alice }); cai(5, 5); faz({ tipo: "acaoEncontro", quem: bruno, acao: "distrair", dados: 2 }); faz({ tipo: "passarVez", de: cora }); cai(2); faz({ tipo: "ferir", alvo: cora }); faz({ tipo: "fimDoTurno" }); volta(alice); faz({ tipo: "ajustarDiretora", campo: "ph", delta: 1 });
  t.igual("P · uma rodada sem ela: Ferida, Sequela, marcador, PT, Apego, uso, Recurso e Fuga como antes", ela(alice), antes);
  sai(alice); const s = JSON.parse(antes); faz({ tipo: "encerrarEncontro" }); volta(alice); faz({ tipo: "ajustarDiretora", campo: "ph", delta: 1 }); const d = gravado().sobreviventes[alice];
  t.igual("  o Encontro acaba sem ela: só o que era dele se desfaz (a Fuga volta à Pilha)", [d.fuga, d.pilha, d.situacao, d.ferida, d.sequelas, d.pt, d.marcadores, d.recursos, d.sessaoUsos], [0, s.pilha + s.fuga, "viva", s.ferida, s.sequelas, s.pt, s.marcadores, s.recursos, s.sessaoUsos]);
});
await caso("srv-U", () => {
  encontro(); ateOAssassino(); cai(3); faz({ tipo: "ferir", alvo: alice }); faz({ tipo: "fimDoTurno" }); const antes = ela(alice); sai(alice);
  const m2 = novaMesa(A, "Mansão", { sistema: "brutal" }); bom(A({ acao: "salvar_participantes", campanhaId: m2, membros: [conta(B)] })); vincular(B, alice, true, m2);
  bom(operar(A, { tipo: "darPt", alvo: alice, valor: 2 }, { campanhaId: m2 })); const la = JSON.stringify(linha(m2)), ficha = JSON.stringify(bom(B({ acao: "ler_personagem", personagemId: alice }))); semExecucao();
  recusa("U · com Alice em outra campanha, o Thriller antigo não a alcança", { tipo: "ferir", alvo: alice });
  recusa("  nem revela o Desejo Obscuro dela", { tipo: "apego", quem: alice, apego: "desejo" });
  faz({ tipo: "passarVez", de: alice }); faz({ tipo: "encerrarEncontro" });
  t.igual("  o novo Thriller e a ficha ficam iguais, e o antigo guarda a Ferida", [JSON.stringify(linha(m2)) === la, JSON.stringify(bom(B({ acao: "ler_personagem", personagemId: alice }))) === ficha, gravado(m2).sobreviventes[alice].ferida, gravado().sobreviventes[alice].ferida], [true, true, 0, JSON.parse(antes).ferida]);
});
await caso("srv-T", () => {
  encontro(); ateOAssassino(); cai(4); const o = { opId: "brt-repetida-0001" }; faz({ tipo: "ferir", alvo: alice }, o); const antes = JSON.stringify(linha()); sai(alice);
  const r = D({ tipo: "ferir", alvo: alice }, o); t.igual("T · o FERIR que valeu, repetido depois de ela sair: reconhecido, sem custo nem Ferida de novo", [r.ok, r.repetida, JSON.stringify(linha()) === antes], [true, true, true]);
});

if (!PARTE || PARTE === "srv") t.grupo("O servidor: a mesa segue sem ela");
await caso("srv-Q", () => {
  encontro(); const antes = ela(alice); sai(alice); const r = D({ tipo: "passarVez", de: alice }), e = gravado();
  t.igual("Q · é a vez dela, e ela sai: a Diretora passa a vez, e é a de Bruno", [r.ok, vezDe(e), ela(alice)], [true, bruno, antes]);
  t.ok("  o registro diz que ela saiu", /Alice saiu da campanha/.test(e.registro.at(-1).texto), e.registro.at(-1).texto);
  faz({ tipo: "passarVez" }); faz({ tipo: "passarVez" }); faz({ tipo: "fimDoTurno" }); t.igual("  na rodada seguinte, ninguém espera por ela", [gravado().encontro.rodada, vezDe(gravado())], [2, bruno]);
});
await caso("srv-Q2", () => {
  feridaPor("mestre", "estrategico", ["segurar", "incapacitar"]); faz({ tipo: "segurar", alvo: alice }); const antes = ela(alice); sai(alice); faz({ tipo: "fimDoTurno" });
  t.igual("Q · SEGURADA e fora: a Ferida não sobe na vez que não é mais dela", [vezDe(gravado()), ela(alice)], [bruno, antes]);
});
await caso("srv-R", () => {
  encontro([alice]); sai(alice); const l = bom(A({ acao: "ler_brutal", campanhaId: m })); t.igual("R · a última sai: a leitura não muda nada, e a mesa abre", [l.ok, !!l.dados.estado.encontro], [true, true]); semExecucao(); const foto = fotografar();
  const p = D({ tipo: "passarVez", de: alice }); t.igual("  passar a vez encerra o Encontro, sem ninguém nele", [p.ok, gravado().encontro, gravado().cena], [true, null, "livre"]);
  t.ok("  e o registro não diz que elas morreram", !/morreram/.test(gravado().registro.at(-1).texto), gravado().registro.at(-1).texto);
  restaurar(foto); semExecucao(); t.ok("  encerrar à mão também", D({ tipo: "encerrarEncontro" }).ok && gravado().encontro === null);
  restaurar(PRONTA); semExecucao(); encontro(); faz({ tipo: "situacao", alvo: bruno, situacao: "morta" }); faz({ tipo: "situacao", alvo: cora, situacao: "morta" }); ateOAssassino(); sai(alice);
  recusa("  na vez do Assassino, ASSUSTAR não tem quem", { tipo: "assustar" }); const ph = mesa()[1]; t.igual("  e o turno acaba, com o Encontro", [D({ tipo: "fimDoTurno" }).ok, gravado().encontro === null || vezDe(gravado()) === "assassino", mesa()[1] >= ph], [true, true, true]);
});
await caso("srv-S6", () => {
  encontro(); ateOAssassino(); cai(6); faz({ tipo: "ferir", alvo: alice }); const antes = [mesa(), ela(alice)]; sai(alice);
  recusa("S · um 6 contra Alice, que saiu: a decisão não vale para ela (morte)", { tipo: "resolverSeis", escolha: "matar" }); recusa("  nem MUTILAR, com os 4 PH", { tipo: "resolverSeis", escolha: "mutilar" });
  const f = D({ tipo: "fimDoTurno" }); t.igual("  e a mesa segue: o turno acaba, e Bruno age", [f.ok, vezDe(gravado()), operar(C, { tipo: "acaoEncontro", quem: bruno, acao: "recuperarFolego" }).motivo], [true, bruno, "A Pilha Comum já tem 6 dados."]);
  t.igual("  o que o FERIR já tinha feito fica; nada foi dado nem cobrado de novo", [mesa(), ela(alice)], antes);
  const foto = fotografar(); volta(alice); const r = D({ tipo: "resolverSeis", escolha: "mutilar" }); t.igual("  se ela volta, a decisão volta com ela", [r.ok, gravado().sobreviventes[alice].sequelas], [true, 4]);
  restaurar(foto); semExecucao(); ateOAssassino(); cai(6); faz({ tipo: "ferir", alvo: bruno }); faz({ tipo: "resolverSeis", escolha: "matar" }); t.igual("  um 6 novo, em Bruno, é de Bruno", [gravado().sobreviventes[bruno].situacao, ela(alice), gravado().seis], ["morta", antes[1], null]);
});
await caso("srv-S6b", () => {
  encontro(); ateOAssassino(); cai(6); faz({ tipo: "ferir", alvo: alice }); sai(alice); faz({ tipo: "fimDoTurno" }); faz({ tipo: "situacao", alvo: cora, situacao: "morta" }); ateOAssassino(); faz({ tipo: "ajustar", alvo: bruno, campo: "pilha", delta: -1 });
  faz({ tipo: "matar", alvo: bruno }); t.igual("S · com um 6 guardado, a última morte ainda encerra o Encontro", gravado().encontro, null);
  t.igual("  e o 6 vai embora com ele", gravado().seis, null);
});
await caso("srv-S-teste", () => {
  faz({ tipo: "pedirTeste", teste: "comum", alvos: [alice, bruno] }); const p = gravado().pedidos.at(-1).id; sai(alice); cai(5); bom(operar(C, { tipo: "teste", quem: bruno, pedido: p, dados: 1 }));
  t.igual("S · um teste pedido às duas, e Alice saiu: Bruno responde, e ele se encerra", [gravado().pedidos.at(-1).aberto, Object.keys(gravado().pedidos.at(-1).respostas)], [false, [bruno]]);
});
await caso("srv-S-vez", () => {
  faz({ tipo: "ajustar", alvo: alice, campo: "ferida", delta: 3 }); encontro(); cai(5, 5); const r = faz({ tipo: "acaoEncontro", quem: alice, acao: "vazarDali", dados: 2 }); t.ok("S · Alice rola na vez dela e o teste espera a decisão", r.resultado.pendente && !!gravado().sobreviventes[alice].teste);
  const antes = [mesa(), ela(alice)]; sai(alice); faz({ tipo: "passarVez", de: alice }); t.igual("  ela sai: a vez passa, sem mover dado nenhum", [vezDe(gravado()), mesa(), ela(alice)], [bruno, ...antes]);
  const foto = fotografar(); volta(alice); const c = operar(B, { tipo: "confirmarTeste", quem: alice }); t.igual("  de volta no mesmo Encontro, ela confirma o que rolou, e a vez de Bruno fica", [c.ok, gravado().sobreviventes[alice].fuga, vezDe(gravado())], [true, 2, bruno]);
  restaurar(foto); semExecucao(); faz({ tipo: "encerrarEncontro" }); volta(alice); const d = operar(B, { tipo: "confirmarTeste", quem: alice }), e = gravado();
  t.igual("  de volta com o Encontro acabado, confirma e segue: a ação não tem mais efeito", [d.ok, e.sobreviventes[alice].teste, e.sobreviventes[alice].fuga, e.sobreviventes[alice].pilha, operar(B, { tipo: "apego", quem: alice, apego: "item" }).ok], [true, null, 0, 6, true]);
});
await caso("srv-S-ajuda", () => {
  /* A aliada some entre a rolagem e a confirmação de quem ajuda. */
  faz({ tipo: "ajustar", alvo: alice, campo: "ferida", delta: 3 }); faz({ tipo: "ajustar", alvo: bruno, campo: "pilha", delta: -3 }); encontro(); cai(5, 5); faz({ tipo: "acaoEncontro", quem: alice, acao: "ajudarAlguem", dados: 2, estilo: "potente", alvo: bruno });
  const b = ela(bruno), pilha = gravado().sobreviventes[alice].pilha; sai(bruno); bom(operar(B, { tipo: "confirmarTeste", quem: alice })); t.igual("S · a ajudada saiu no meio: nenhum dado troca de mãos, e a vez segue", [ela(bruno), gravado().sobreviventes[alice].pilha, vezDe(gravado())], [b, pilha, cora]);
});
await caso("srv-S-possessao", () => {
  possuidaEm6(alice); faz({ tipo: "fimDoTurno" }); const antes = ela(alice); sai(alice); faz({ tipo: "passarVez", de: alice }); t.igual("S · a possuída em 6 saiu na vez dela: a mesa segue, e o marcador fica com ela", [vezDe(gravado()), ela(alice)], [bruno, antes]);
  volta(alice); faz({ tipo: "passarVez" }); faz({ tipo: "passarVez" }); faz({ tipo: "fimDoTurno" }); t.ok("  de volta, a possessão ainda vale na vez dela", D({ tipo: "matarPorPossessao", possuida: alice, alvo: bruno }).ok && gravado().sobreviventes[bruno].situacao === "morta");
});

if (!PARTE || PARTE === "rec") t.grupo("As recargas de quem está fora: o tempo do Thriller passa para ela também");
const apego = (qual, id, F) => operar(F || B, { tipo: "apego", quem: id || alice, apego: qual });
const novaSessao = (o) => faz(Object.assign({ tipo: "novaSessao" }, o || {}));
const NA_SESSAO = /uma vez por sessão|nesta sessão/, semUsos = (id) => { const s = JSON.parse(ela(id)); delete s.usos; delete s.sessaoUsos; return JSON.stringify(s); };
await caso("rec-A", () => {
  apego("item"); const pt = () => gravado().sobreviventes[alice].pt; sai(alice); volta(alice); let r = apego("item"); t.igual("A · Item Icônico, sair e voltar na mesma sessão: o segundo uso é recusado", [r.ok, NA_SESSAO.test(r.motivo), pt()], [false, true, 2]);
  sai(alice); faz({ tipo: "mudarCena", cena: "suspense" }); faz({ tipo: "mudarCena", cena: "livre" }); encontro([bruno, cora]); faz({ tipo: "encerrarEncontro" }); volta(alice); t.ok("  e as cenas e o Encontro que passaram não são uma sessão", !apego("item").ok && pt() === 2);
  sai(alice); const s1 = semUsos(alice); novaSessao(); t.igual("B · fora, começa uma sessão: só os usos dela voltam", semUsos(alice), s1); volta(alice); r = apego("item"); t.igual("  e, de volta, o Item Icônico vale de novo", [r.ok, pt()], [true, 4]);
  sai(alice); volta(alice); r = apego("item"); t.igual("D · gasto de novo, sair e voltar não o devolve", [r.ok, NA_SESSAO.test(r.motivo), pt()], [false, true, 4]);
  sai(alice); novaSessao(); novaSessao(); novaSessao(); volta(alice); r = [apego("item").ok, apego("item").ok, pt(), gravado().sessao]; t.igual("C · três sessões fora: uma utilização, não três", r, [true, false, 6, 5]);
});
/* Cada limite por sessão: `usa` diz se valeu, sozinha, em qualquer momento. */
const vezAte = (id) => { for (let i = 0; i < 9 && vezDe(gravado()) !== id; i++) faz({ tipo: vezDe(gravado()) === "assassino" ? "fimDoTurno" : "passarVez" }); };
const noEncontro = (id, fn) => { encontro(); vezAte(id); const r = fn(); if (gravado().encontro) faz({ tipo: "encerrarEncontro" }); return r; };
const POR_SESSAO = {
  "Item Icônico": [alice, () => apego("item").ok],
  "Relação Afetiva": [alice, () => apego("relacao").ok],
  "Arriscar Tudo": [alice, () => noEncontro(alice, () => { const p = gravado().sobreviventes[alice].pilha; if (!p) faz({ tipo: "ajustar", alvo: alice, campo: "pilha", delta: 2 }); return D({ tipo: "acaoEncontro", quem: alice, acao: "arriscarTudo", alvo: bruno }).ok; })],
  "Memória Fotográfica": [cora, () => noEncontro(cora, () => D({ tipo: "habilidade", quem: cora, chave: "memoriaFotografica" }).ok)],
  "Carência": [bruno, () => noEncontro(cora, () => { faz({ tipo: "ajustar", alvo: bruno, campo: "pilha", delta: -3 }); faz({ tipo: "ajustarDiretora", campo: "descarte", delta: 4 }); cai(5, 5); faz({ tipo: "acaoEncontro", quem: cora, acao: "ajudarAlguem", dados: 2, estilo: "sagaz", alvo: bruno }); return gravado().registro.slice(-4).some((r) => /CARÊNCIA/.test(r.texto)); })],
  "o Intento da primeira Sequela": [alice, () => { const ph = mesa()[1]; faz({ tipo: "ajustar", alvo: alice, campo: "sequelas", delta: 1 }); return mesa()[1] === ph + 1; }],
};
for (const nome of Object.keys(POR_SESSAO)) await caso("rec-E", () => {
  const [quem, usa] = POR_SESSAO[nome], primeira = usa(); sai(quem); volta(quem); const mesma = usa(); sai(quem); const ph = mesa()[1]; novaSessao(); const parada = mesa()[1] === ph; volta(quem);
  t.igual((/Intento/.test(nome) ? "F" : "E") + " · " + nome + ": uma vez; sair e voltar não renova; com uma sessão no meio, mais uma, e só uma", [primeira, mesma, parada, usa(), usa()], [true, false, true, true, false]);
});
/* As outras recargas, com uma Vantagem da mesa de cada: Alice fora, Cora dentro. */
const TIPOS = ["fimEncontro", "inicioEncontro", "inicioSessao", "encontroLivre", "livre"], ACONTECE = {
  "uma cena de Suspense": [() => faz({ tipo: "mudarCena", cena: "suspense" }), TIPOS],
  "uma cena Livre": [() => { faz({ tipo: "mudarCena", cena: "suspense" }); faz({ tipo: "mudarCena", cena: "livre" }); }, ["fimEncontro", "inicioEncontro", "inicioSessao"]],
  "um Encontro começa": [() => encontro([bruno, cora]), ["fimEncontro", "inicioSessao", "encontroLivre", "livre"]],
  "um Encontro começa e acaba": [() => { encontro([bruno, cora]); faz({ tipo: "encerrarEncontro" }); }, ["inicioSessao"]],
  "uma sessão nova": [() => novaSessao(), ["fimEncontro", "inicioEncontro", "encontroLivre", "livre"]],
};
for (const que of Object.keys(ACONTECE)) await caso("rec-H", () => {
  TIPOS.forEach((recarga) => faz({ tipo: "vantagemDaMesa", vantagem: { id: "vm-" + recarga, nome: recarga, custo: 0, recarga, efeito: "manual" } }, { rev: linha().rev }));
  [alice, cora].forEach((quem) => { faz({ tipo: "darPt", alvo: quem, valor: 9 }); TIPOS.forEach((r) => faz({ tipo: "vantagem", quem, chave: "vm-" + r })); faz({ tipo: "vantagem", quem, chave: "planejarFuga" }); faz({ tipo: "ajustar", alvo: quem, campo: "ferida", delta: 2 }); faz({ tipo: "marcador", alvo: quem, nome: "Infecção", valor: 3 }); });
  sai(alice); const antes = semUsos(alice), gastas = (id) => TIPOS.filter((r) => gravado().sobreviventes[id].usos["v:vm-" + r]); ACONTECE[que][0]();
  t.igual("G · " + que + ": para quem está, continuam gastas", gastas(cora), ACONTECE[que][1]);
  t.igual("H · para quem está fora, as mesmas, e mais nada dela muda (nem a fuga planejada)", [gastas(alice), semUsos(alice)], [ACONTECE[que][1], antes]);
});
await caso("rec-H2", () => {
  /* As do Arquétipo: Resiliência (fim de um Encontro), gasta antes de sair. */
  faz({ tipo: "ajustar", alvo: alice, campo: "ferida", delta: 5 }); cai(2); faz({ tipo: "teste", quem: alice, dados: 1, estilo: "potente" }); faz({ tipo: "confirmarTeste", quem: alice, substituir: { marcador: "ferida", indice: 0 } }); sai(alice);
  const gasta = () => !!gravado().sobreviventes[alice].usos["h:resiliencia"], s = [gasta()]; novaSessao(); s.push(gasta()); encontro([bruno, cora]); s.push(gasta()); faz({ tipo: "encerrarEncontro" }); s.push(gasta());
  t.igual("H · Resiliência volta no fim do Encontro que ela não viu, e não antes", s, [true, true, true, false]);
  t.igual("  sem entrar nele: não é participante, não ganhou PT nem dado, e a Ferida fica", [gravado().sobreviventes[alice].pt, gravado().sobreviventes[alice].fuga, gravado().sobreviventes[alice].ferida], [0, 0, 5]);
});
await caso("rec-I", () => {
  apego("item"); faz({ tipo: "darPt", alvo: alice, valor: 3 }); sai(alice); const ficaram = ela(alice), m2 = novaMesa(A, "Mansão", { sistema: "brutal" }); bom(A({ acao: "salvar_participantes", campanhaId: m2, membros: [conta(B)] })); vincular(B, alice, true, m2);
  const la = (op) => operar(A, op, { campanhaId: m2 }), r = [la({ tipo: "apego", quem: alice, apego: "item" }).ok, la({ tipo: "apego", quem: alice, apego: "item" }).ok]; la({ tipo: "novaSessao" }); r.push(la({ tipo: "apego", quem: alice, apego: "relacao" }).ok);
  t.igual("I · joga na campanha B: limites próprios, e as sessões de lá não renovam nada em A", [r, gravado(m2).sobreviventes[alice].pt, ela(alice)], [[true, false, true], 4, ficaram]);
  const deB = JSON.stringify(linha(m2)); vincular(B, alice, false, m2); novaSessao(); volta(alice); t.igual("  de volta a A, depois de uma sessão dela: vale de novo aqui, com os PT daqui, e B não muda", [apego("item").ok, gravado().sobreviventes[alice].pt, JSON.stringify(linha(m2)) === deB], [true, 7, true]);
});
await caso("rec-J", () => {
  apego("desejo"); sai(alice); novaSessao(); novaSessao(); volta(alice); const pt = gravado().sobreviventes[alice].pt, r = apego("desejo"); t.igual("J · o Desejo Obscuro revelado continua revelado, sem outros 3 PT", [r.ok, pt, gravado().sobreviventes[alice].pt, gravado().sobreviventes[alice].desejoRevelado], [false, 3, 3, true]);
});
await caso("rec-K", () => {
  apego("item"); sai(alice); const pede = [{ tipo: "novaSessao", de: 1 }, { opId: "brt-sessao-00001" }]; D(...pede); volta(alice); apego("item"); const antes = JSON.stringify(linha()), r = D(...pede);
  t.igual("K · Nova sessão repetida sem a resposta: reconhecida, e o uso feito depois continua gasto", [r.ok, r.repetida, JSON.stringify(linha()) === antes, gravado().sessao, apego("item").ok], [true, true, true, 2, false]);
  const x = D({ tipo: "novaSessao", de: 1 }); t.igual("  e outra tela que ainda via a sessão 1 não abre a terceira", [x.erro, gravado().sessao], ["conflito", 2]);
});
await caso("rec-L", () => {
  const PH = (fn) => { encontro(); fn(); const ph = mesa()[1]; faz({ tipo: "encerrarEncontro" }); return mesa()[1] - ph; }, foge = (id) => { cai(5); faz({ tipo: "acaoEncontro", quem: id, acao: "vazarDali", dados: 1 }); }, inicio = fotografar(), de = (fn) => { restaurar(inicio); semExecucao(); return PH(fn); };
  t.igual("L · os Intentos do fim do Encontro com quem saiu: Ferida +1; todas tentaram fugir +4, contando a tentativa dela; sem a dela, nada", [
    de(() => { faz({ tipo: "ajustar", alvo: alice, campo: "ferida", delta: 2 }); sai(alice); }),
    de(() => { foge(alice); sai(alice); foge(bruno); cai(5); D({ tipo: "acaoEncontro", quem: cora, acao: "vazarDali", dados: 1 }); }),
    de(() => { sai(alice); faz({ tipo: "passarVez" }); foge(bruno); foge(cora); })], [1, 0, 0]);
  restaurar(inicio); semExecucao(); encontro(); const ph = mesa()[1]; foge(alice); sai(alice); foge(bruno); foge(cora); t.igual("  (os +4 entram quando chega a vez do Assassino)", mesa()[1] - ph, 4);
});

/* =====================================================================
   A MESA DA DIRETORA
   ===================================================================== */
const s = MESAS.brutal;
async function diretora(o) {
  G.marcarMesa(m); semExecucao(); const p = await abrirCampanha((o && o.F) || A, m, { modulos: s.modulos, telas: s.telas });
  if (o && o.antes) await p.aba(o.antes); await p.aba(s.aba); await respira(30);
  p.passa = async (k) => { for (let i = 0; i < (k || 1); i++) { adiante += 20000; semExecucao(); await p.sincronizar(); } await respira(30); };
  await p.passa(); let n = p.rede.corpos.length;
  p.ops = () => { const l = p.rede.corpos.slice(n).filter((c) => c.acao === s.operar).map((c) => c.operacao); n = p.rede.corpos.length; return l; };
  p.caixas = () => p.casca.querySelector(".brt-pedir").querySelectorAll(".brt-recursos-teste label");
  p.marcadas = () => p.caixas().filter((l) => l.querySelector("input").checked).map((l) => l.textContent);
  p.poe = (nome, v, k) => mexe(p, p.caixas().filter((l) => l.textContent === nome)[k || 0].querySelector("input"), v);
  p.mostra = (c) => (c.querySelectorAll("option").find((z) => z.value === c.value) || { textContent: "" }).textContent;
  p.avisos = () => p.naTela().map((a) => a.texto).join(" | ");
  p.aperta = async (b) => { await p.clicar(b); await respira(30); semExecucao(); };
  return p;
}
function mexe(p, c, v) { if (c.type === "checkbox") { if (c.checked === v) return; c.checked = v; } else { c.focus(); c.dispatchEvent(new p.G.Event("focusin", { bubbles: true })); c.value = v; } ["input", "change"].forEach((e) => c.dispatchEvent(new p.G.Event(e, { bubbles: true }))); if (c.blur) c.blur(); }
const SUSTO = /^ASSUSTAR \(ação/, TRES = ["Alice", "Bruno", "Cora"], sustos = () => gravado().pedidos.filter((p) => p.tipo === "susto").length;

if (!PARTE || PARTE === "tela") t.grupo("A Mesa da Diretora: quem testa");
await caso("tela-A", async () => {
  let p = await diretora(); t.igual("a lista nasce com as três", p.marcadas(), TRES); TRES.forEach((n) => p.poe(n, false)); await p.aperta(SUSTO);
  t.igual("A · todas desmarcadas, ASSUSTAR: nenhum pedido, e a tela pede ao menos uma", [p.ops(), sustos(), /ao menos uma/.test(p.avisos())], [[], 0, true]);
  await p.aperta(/^Pedir o teste$/); t.igual("  o mesmo em Pedir o teste", [p.ops(), gravado().pedidos.length], [[], 0]);
  TRES.forEach((n) => p.poe(n, true)); await p.aperta(SUSTO); t.igual("F · com as três marcadas, as três testam", [p.ops().map((o) => o.alvos.slice().sort()), gravado().pedidos.at(-1).alvos.length], [[[alice, bruno, cora].sort()], 3]);
});
await caso("tela-C", async () => {
  let p = await diretora(); p.poe("Bruno", false); p.poe("Cora", false); mexe(p, p.campo("O quê (opcional)"), "Um barulho no porão"); sai(alice); await p.passa();
  t.igual("C · só Alice marcada, e ela sai: Bruno e Cora continuam desmarcados, e o resto do formulário fica", [p.marcadas(), p.caixas().length, p.campo("O quê (opcional)").value], [[], 2, "Um barulho no porão"]);
  await p.aperta(SUSTO); t.igual("  e ASSUSTAR não atinge ninguém", [p.ops(), sustos()], [[], 0]);
  const dora = nova(C, "Dora", "cetica"); await p.passa(); t.igual("E · Dora entra depois: chega desmarcada", [p.marcadas(), p.caixas().map((l) => l.textContent).includes("Dora")], [[], true]);
  p.poe("Dora", true); await p.aperta(SUSTO); t.igual("  marcada, é só ela", p.ops().map((o) => o.alvos), [[dora]]);
});
await caso("tela-D", async () => {
  let p = await diretora(); p.poe("Cora", false); sai(alice); await p.passa(); let marcadas = p.marcadas(); await p.aperta(SUSTO);
  t.igual("D · Alice e Bruno marcados, Alice sai: só Bruno", [marcadas, p.ops().map((o) => o.alvos)], [["Bruno"], [[bruno]]]);
  restaurar(PRONTA); semExecucao(); renomear(C, cora, "Bruno"); p = await diretora(); p.poe("Alice", false); p.poe("Bruno", false, 0); renomear(B, alice, "Aurora"); await p.passa(2); marcadas = p.marcadas(); await p.aperta(SUSTO);
  t.igual("W · dois Brunos e um nome que muda: cada marca fica na sua ficha", [marcadas, p.ops().map((o) => o.alvos)], [["Bruno"], [[cora]]]);
});
await caso("tela-H", async () => {
  const p = await diretora(), corpo = p.G.document.body; await p.aperta(/^Iniciar Encontro$/); const janela = () => corpo.querySelectorAll(".r-modal").at(-1);
  mexe(p, janela().querySelectorAll("select")[0], "3"); janela().querySelectorAll(".brt-recursos-teste input").forEach((c) => mexe(p, c, false));
  const vai = () => p.aperta(janela().querySelectorAll("button").find((b) => /Começar o Encontro/.test(b.textContent))); await vai();
  t.igual("H · todas desmarcadas na janela do Encontro: nada é pedido, e ninguém entra", [p.ops(), gravado().encontro, !!janela(), /Escolha/.test(p.avisos())], [[], null, true, true]);
  mexe(p, janela().querySelectorAll(".brt-recursos-teste input")[1], true); await vai(); t.igual("  marcada uma, o Encontro é só dela, com a Pilha de Fuga que estava escolhida", [gravado().encontro.participantes, gravado().encontro.meta], [[bruno], 3]);
});

if (!PARTE || PARTE === "tela") t.grupo("A Mesa da Diretora: o Encontro");
const comoAbrir = [["aberta direto", null], ["depois de passar por Personagens", "Personagens"]];
for (const [como, antes] of comoAbrir) await caso("tela-I", async () => {
  encontro(); ateOAssassino(); const p = await diretora({ antes }), alvo = () => p.campo("Alvo"); mexe(p, alvo(), alice); renomear(B, alice, "Aurora"); await p.passa();
  t.igual("I · X · (" + como + ") Alice, o Alvo, vira Aurora: a escolha fica, com o nome novo", [alvo().value, p.mostra(alvo())], [alice, "Aurora (6 dados)"]);
  const antesDe = [mesa(), ela(alice)]; sai(alice); await p.passa(); t.igual("J · ela sai: o Alvo pede outra escolha, sem pôr Bruno no lugar", [alvo().value, p.mostra(alvo()), alvo().querySelectorAll("option").map((o) => o.textContent).filter((x) => /Aurora|Alice/.test(x) && !/saiu/.test(x))], ["", "Escolha (Aurora (6 dados) saiu)", []]);
  await p.aperta(/^FERIR/); await p.aperta(/^MATAR$/); await p.aperta(/^POSSUIR$/); t.igual("K · FERIR, MATAR e POSSUIR sem escolher: nenhum pedido", [p.ops(), mesa(), /Escolha de novo/.test(p.avisos())], [[], antesDe[0], true]);
  mexe(p, alvo(), bruno); cai(3); await p.aperta(/^FERIR/); t.igual("N · escolhido Bruno, FERIR vale para ele, e ela fica como estava", [p.ops().map((o) => o.alvo), gravado().sobreviventes[bruno].ferida, ela(alice)], [[bruno], 3, antesDe[1]]);
});
await caso("tela-M", async () => {
  encontro(); ateOAssassino(); const p = await diretora(); mexe(p, p.campo("Alvo"), alice); sai(alice); const antes = JSON.stringify(linha()); cai(6); await p.aperta(/^FERIR/);
  t.igual("M · a tela ainda não sabia que ela saiu: o pedido vai, o servidor recusa, e a tela diz por quê", [p.ops().length, JSON.stringify(linha()) === antes, /Alice saiu da campanha/.test(p.avisos())], [1, true, true]);
  await p.passa(); mexe(p, p.campo("Alvo"), cora); cai(2); await p.aperta(/^FERIR/); t.igual("N · e outra escolha funciona em seguida", gravado().sobreviventes[cora].ferida, 2);
});
await caso("tela-O", async () => {
  encontro(); ateOAssassino(); const p = await diretora(); mexe(p, p.campo("Alvo"), alice); sai(alice); const outra = nova(C, "Alice", "atleta"); await p.passa(2);
  t.igual("O · outra Alice no lugar: não herda a escolha, nem entra no Encontro", [p.campo("Alvo").value, p.campo("Alvo").querySelectorAll("option").some((o) => o.value === outra)], ["", false]);
});
await caso("tela-V", async () => {
  possuidaEm6(bruno); faz({ tipo: "fimDoTurno" }); faz({ tipo: "passarVez" }); const p = await diretora(), vit = () => p.campo("Vítima"); mexe(p, vit(), alice); renomear(B, alice, "Aurora"); await p.passa(); const fica = [vit().value, p.mostra(vit())]; sai(alice); await p.passa();
  await p.aperta(/^Matar pela possuída$/); t.igual("V · a Vítima segue o id, e pede outra escolha quando ela sai", [fica, vit().value, p.mostra(vit()), p.ops(), gravado().sobreviventes[cora].situacao], [[alice, "Aurora (6 dados)"], "", "Escolha (Aurora (6 dados) saiu)", [], "viva"]);
});
await caso("tela-Q", async () => {
  encontro(); const p = await diretora(); sai(alice); await p.passa(); t.ok("Q · é a vez de quem saiu: a tela diz isso", /Alice saiu da campanha/.test(p.casca.querySelector(".brt-mesa").textContent || p.texto()));
  await p.aperta(/^Passar a vez/); t.igual("  e o botão leva a vez a Bruno", [p.ops().map((o) => [o.tipo, o.de]), vezDe(gravado())], [[["passarVez", alice]], bruno]);
});
await caso("tela-S", async () => {
  encontro(); ateOAssassino(); cai(6); faz({ tipo: "ferir", alvo: alice }); const p = await diretora(); t.ok("S · um 6 contra Alice: a decisão está na tela", !!p.botao(/^Morte instantânea$/)); sai(alice); await p.passa();
  t.igual("  ela sai: a decisão não se oferece mais, e a tela explica", [!!p.botao(/^Morte instantânea$/), !!p.botao(/^MUTILAR/), /Alice saiu da campanha/.test(p.texto())], [false, false, true]);
  await p.aperta(/^Fim do turno do Assassino$/); t.igual("  o turno do Assassino acaba", vezDe(gravado()), bruno);
});
await caso("tela-R", async () => {
  encontro([alice]); ateOAssassino(); const p = await diretora(); sai(alice); await p.passa(); await p.aperta(/^FERIR/); await p.aperta(/^MATAR$/);
  t.igual("R · a última saiu na vez do Assassino: não há quem atacar, e nada é pedido", [p.ops(), /Ninguém mais no Encontro/.test(p.texto())], [[], true]);
  await p.aperta(/^Encerrar o Encontro$/); await p.aperta(p.G.document.body.querySelectorAll(".r-modal button").find((b) => /^Encerrar$/.test(b.textContent))); t.igual("  e a Diretora encerra o Encontro", [gravado().encontro, p.casca.querySelectorAll("button").some((b) => /^Iniciar Encontro$/.test(b.textContent))], [null, true]);
});
await caso("tela-ferido", async () => {
  feridaPor("mestre", "estrategico", ["segurar", "incapacitar"]); const p = await diretora(); const tinha = !!p.botao(/^SEGURAR/); sai(alice); await p.passa();
  t.igual("L · SEGURAR e INCAPACITAR somem com quem foi ferida e saiu", [tinha, !!p.botao(/^SEGURAR/), !!p.botao(/^INCAPACITAR/)], [true, false, false]);
});
await caso("tela-jogador", async () => {
  encontro(); const p = await diretora({ F: C }); sai(alice); await p.passa(); t.ok("a jogadora também vê que a vez é de quem saiu", /Alice · saiu da campanha ◀ vez/.test(p.texto()), p.texto().slice(0, 300));
});

if (COM_SERVICO) escrever("\n(com o serviço avançado do Sheets)");
t.fim();
