/* =====================================================================
   R.A.M.A. — testes: excluir uma conta pelo console
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-conta-exclusao.js
       deno run --allow-read testes/executar-conta-exclusao.js --servico-avancado

   O backend de verdade no Apps Script simulado. A ana sai; o beto e o caio
   têm alguma coisa em toda aba e em tudo o que a ana dividia com eles.
   Confere as linhas cruas: o que era dela sai, o que é dos outros fica igual.
   E a exclusão encerrada em CADA gravação, com e sem o buffer perdido, uma
   leitura falhando no meio e um pedido que já estava no caminho.

   DE_QUEM é a decisão sobre cada aba do esquema: uma aba nova sem lugar aqui
   derruba a suíte até alguém dizer o que a exclusão faz com ela.

   O que isto NÃO prova: o simulador imita as garantias documentadas do
   Google, não as mede. Dados sintéticos.
   ===================================================================== */

import { chamar } from "./apps-script-simulado.js";
import { pagina } from "./biblioteca-cliente.js";
import { escrever as escreverEm } from "./dom-minimo.js";
import { ambiente, t, A, B, C, entrar, id, op, PNG, criar, linhasDe, folha, fotografar, restaurar, organizar, ch, personagens, PRONTO, COM_SERVICO } from "./biblioteca-cenario.js";

const G = globalThis, SENHA = "palavra-passe-sintetica";
const bom = (r, o) => { if (!r.ok) throw new Error((o || "cenário") + ": " + JSON.stringify(r).slice(0, 300)); return r; };

/* ---------- o que cada aba é para uma conta ---------- */

const pela = (c) => (l, s) => s.contas.has(l[c]), daMesa = (l, s) => s.mesas.has(l.campanhaId), daFicha = (l, s) => s.fichas.has(l.personagemId);
const doPacote = (l, s) => s.pacotes.has(l.pacoteId), fica = () => false;
const DE_QUEM = {
  USUARIOS: pela("id"), SESSOES: pela("userId"), PERFIS: pela("userId"), DESBLOQUEIOS: pela("userId"), RESGATES: pela("userId"), CODIGOS_RESGATE: fica,
  PERSONAGENS: pela("ownerId"), PERSONAGENS_FOTOS: daFicha, PERSONAGENS_IMAGENS: daFicha, PERSONAGENS_BLOCOS: daFicha, PLANOS_EVOLUCAO: daFicha,
  PASTAS: pela("ownerId"), PERSONAGENS_ORGANIZACAO: pela("ownerId"), ORGANIZACAO_CONTAS: pela("ownerId"),
  /* A ficha dela que outra pessoa via, e a de outra pessoa que ela via. */
  PERSONAGENS_ACESSOS: (l, s) => s.contas.has(l.ownerId) || s.contas.has(l.userId),
  HOMEBREW: pela("ownerId"), HOMEBREW_FAVORITOS: pela("ownerId"), CRIATURAS_IMAGENS: pela("ownerId"),
  PACOTES_HOMEBREW: pela("ownerId"), PACOTES_HOMEBREW_ENTRADAS: doPacote, PACOTES_HOMEBREW_IMAGENS: doPacote, PACOTES_HOMEBREW_CAPAS: doPacote,
  PACOTES_HOMEBREW_IMPORTACOES: (l, s) => s.pacotes.has(l.pacoteId) || s.contas.has(l.userId),
  CAMPANHAS: pela("ownerId"), CAMPANHA_MEMBROS: (l, s) => s.mesas.has(l.campanhaId) || s.contas.has(l.userId),
  /* A rolagem dela numa campanha de outra pessoa é da campanha. */
  CAMPANHA_ROLAGENS: daMesa, CAMPANHA_DOCUMENTOS: daMesa, CAMPANHA_DOCUMENTOS_IMAGENS: daMesa, CAMPANHA_NOTAS: daMesa, CAMPANHA_CAPAS: daMesa,
  CAMPANHA_COMBATES: daMesa, CAMPANHA_COMBATES_BLOCOS: (l, s) => s.combates.has(l.combateId),
  CAMPANHA_HEXATOMBE: daMesa, CAMPANHA_HACKING: daMesa, CAMPANHA_PERIGOS: daMesa, CAMPANHA_VIAGENS: daMesa, CAMPANHA_OBLIVIO: daMesa, CAMPANHA_VAMPIRO: daMesa,
  CAMPANHA_GOBLINS: daMesa, CAMPANHA_BRUTAL: daMesa, CAMPANHA_TORMENTA20: daMesa, CAMPANHA_HDA: daMesa, CAMPANHA_ORDEM2: daMesa,
  TUTORIAIS_PROGRESSO: pela("userId"), ADMIN_OPERACOES: fica, ADMIN_AUDITORIA: fica,
};
const ABAS = Object.keys(G.ABAS);

/* ---------- a mesa toda ---------- */

restaurar(PRONTO);
G.criarUsuario("chefe", "Chefe", "senha-de-teste");
const Ch = entrar("chefe");
G.cadastrarCodigo("TESTE-2026", ["sigilo-violeta"], "sintético");
[A, B].forEach((F, i) => bom(F({ acao: "resgatar_codigo", codigo: "TESTE-2026", operacaoId: "op-resgate-000" + i })));
[A, B].forEach((F) => bom(F({ acao: "salvar_perfil", dados: { avatar: PNG } })));

const conta = (F) => ({ userId: F.id, papel: "jogador" });
const mesa = (F, nome, gente, extra) => {
  const m = bom(F({ acao: "criar_campanha", dados: Object.assign({ sistema: "universal", nome }, extra) })).dados.id;
  bom(F({ acao: "salvar_participantes", campanhaId: m, membros: gente.map(conta) }));
  return m;
};
const daAna = mesa(A, "Mesa da Ana", [B, C], { visibilidade: "publico" }), outraDaAna = mesa(A, "Só da Ana", []), doBeto = mesa(B, "Mesa do Beto", [A, C]);
const { iris, otto, dele } = personagens;
bom(A({ acao: "vincular_personagem", campanhaId: doBeto, personagemId: iris }));
bom(A({ acao: "vincular_personagem", campanhaId: daAna, personagemId: otto }));
bom(B({ acao: "vincular_personagem", campanhaId: daAna, personagemId: dele }));
const outraDoBeto = bom(B({ acao: "criar_personagem", dados: { nome: "Vigia", tipoFicha: "universal", atributos: [], status: [] } })).dados.id;
bom(B({ acao: "vincular_personagem", campanhaId: doBeto, personagemId: outraDoBeto }));
const compartilhar = (F, ficha, com, papel) => bom(F({ acao: "salvar_compartilhamentos", personagemId: ficha, versao: F({ acao: "listar_compartilhamentos", personagemId: ficha }).dados.versao, acessos: [{ userId: com.id, papel }] }));
compartilhar(A, iris, C, "leitor"); compartilhar(B, dele, A, "editor"); compartilhar(B, outraDoBeto, C, "leitor");
/* Quem edita a ficha de outra pessoa grava nela, e a imagem é da ficha. */
[[A, iris], [A, dele], [B, outraDoBeto]].forEach(([F, p], i) => {
  bom(F({ acao: "salvar_foto", personagemId: p, imagem: PNG }));
  bom(F({ acao: "salvar_imagem_personagem", personagemId: p, ref: "ret-aaaa-000" + i, tipo: "retrato", nome: "Civil", imagem: PNG }));
});
[[A, iris], [B, dele]].forEach(([F, p]) => bom(F({ acao: "salvar_planos_evolucao", personagemId: p, rev: 0, opId: op(), dados: { formato: 1, planos: [] } })));
[A, B].forEach((F) => bom(F({ acao: "salvar_progresso_tutorial", tutorial: "universal", capitulo: "essencial", rev: 0, operacaoId: op(), dados: { roteiro: 1, tentativa: "tentativa-um", etapa: "pericia", feitas: ["modos"], estado: { ficha: { nome: "Nina" }, memo: {} } } })));
/* Rolagens intercaladas: nenhuma faixa contínua para tirar. */
let nRol = 0;
const rolar = (F, m, p) => F({ acao: "registrar_rolagem", campanhaId: m, personagemId: p || "", rolagemId: "rolagem-" + String(++nRol).padStart(6, "0"), dados: { nome: "Teste", total: 7, expressao: "1d20" } });
for (let i = 0; i < 6; i++) { bom(rolar(A, daAna, otto)); bom(rolar(A, doBeto, iris)); bom(rolar(B, daAna, dele)); bom(rolar(B, doBeto)); }
const grande = "x".repeat(60000);
[[A, daAna, dele], [B, doBeto, iris]].forEach(([F, m, p]) => {
  const doc = bom(F({ acao: "salvar_documento", campanhaId: m, dados: { nome: "Mapa", visiveis: [A.id, B.id].filter((x) => x !== F.id) } })).dados.id;
  bom(F({ acao: "salvar_imagem_documento", campanhaId: m, documentoId: doc, imagem: PNG }));
  bom(F({ acao: "salvar_nota_mestre", campanhaId: m, dados: { titulo: "Nota", conteudo: "Sintética.", personagemId: p } }));
  bom(F({ acao: "salvar_combate", campanhaId: m, dados: { nome: "Ponte", estado: "preparando", visiveis: [], participantes: [{ id: "p1", tipo: "personagem", personagemId: p, ordem: 1 }, { id: "c1", tipo: "criatura", nome: "Sintética", ordem: 2, snapshot: { descricao: grande } }] } }));
  bom(F({ acao: "salvar_capa_campanha", campanhaId: m, imagem: "data:image/png;base64,AAAA", largura: 1200, altura: 400 }));
});
/* As abas de cada sistema, pelo esquema: basta a linha da campanha. */
ABAS.filter((a) => /^CAMPANHA_/.test(a) && !linhasDe(a).length).forEach((a) => [doBeto, daAna, outraDaAna].forEach((m) => G.inserir(G.ABAS[a], { campanhaId: m, atualizadoEm: "2026-12-24T00:00:00.000Z", rev: 1, dadosJson: "{}" })));

const pacote = (F, nome, ids) => bom(F({ acao: "salvar_pacote", opId: "op-pc-" + op(), dados: { nome, sistema: "ordem", descricao: "Sintético.", visibilidade: "publico" }, conteudo: { adicionar: ids }, capa: { acao: "trocar", imagem: PNG } })).dados.id;
const importar = (F, p) => { const l = bom(F({ acao: "ler_pacote", pacoteId: p })); return bom(F({ acao: "importar_pacote", pacoteId: p, rev: l.rev, opId: "op-imp-" + op(), entradas: l.dados.entradas.map((e) => e.id) })).dados.copiados.map((x) => x.homebrewId); };
B({ acao: "salvar_imagem_criatura", criaturaId: id["Ecos do Abismo"], imagem: PNG, visto: "" });
const pcAna = pacote(A, "Baú da Ana", [id["Revólver da Vigília"], id.Solta]), pcBeto = pacote(B, "Baú do Beto", [id["Ecos do Abismo"]]);
const copiasDoBeto = importar(B, pcAna); importar(A, pcBeto); importar(C, pcBeto);
/* Um pacote cuja exclusão tinha parado, e uma organização por terminar. */
const pcParado = pacote(A, "Parado", [id.Solta]);
{ const l = G.acharPor(G.ABAS.PACOTES_HOMEBREW, "id", pcParado); l.estado = "excluindo"; G.atualizarLinha(G.ABAS.PACOTES_HOMEBREW, l._linha, l); }
criar(A, "Que saiu"); bom(A({ acao: "excluir_homebrew", homebrewId: id["Que saiu"] })); criar(B, "Que saiu do beto"); bom(B({ acao: "excluir_homebrew", homebrewId: id["Que saiu do beto"] }));
ambiente.propriedades.set("RAMA_ORG." + A.id, "{}"); ambiente.propriedades.set("RAMA_ORG." + A.id + ".0", "x"); ambiente.propriedades.set("RAMA_ORG." + B.id, "{}");

ambiente.propriedades.set("RAMA_ADMIN_LOGIN", "chefe"); ambiente.propriedades.set("RAMA_ADMIN_SENHA", SENHA); G.configurarAdministrador();
const chave = bom(Ch({ acao: "admin_entrar", senha: SENHA })).dados.chave;
const adm = (corpo) => Ch(Object.assign({ adminChave: chave }, corpo));
const texto = (r) => ((r.dados && r.dados.linhas) || r.linhas || []).map((l) => l.t).join("\n");
const consultar = (comando, args) => adm({ acao: "admin_consultar", comando, args: args || {} });
const preparar = (comando, args, o) => adm({ acao: "admin_preparar", comando, args, operacaoId: o || "op-adm-" + op() });
const PEDIDO = (o, p, comando) => ({ acao: "admin_executar", comando: comando || "conta.excluir", args: p.dados.args, operacaoId: o, confirmacao: p.dados.confirmacao });
function mandar(comando, args) { const o = "op-adm-" + op(), p = preparar(comando, args, o); return p.ok ? adm(PEDIDO(o, p, comando)) : p; }

ambiente.novaExecucao(); G._EXEC = null;
const CHEIO = fotografar();

/* ---------- ver as linhas ---------- */

/* Tudo o que é da ana, pelas linhas, e só então pelos predicados. */
function dela() {
  const s = { contas: new Set([A.id]) };
  s.fichas = new Set(linhasDe("PERSONAGENS").filter((l) => l.ownerId === A.id).map((l) => l.id));
  s.mesas = new Set(linhasDe("CAMPANHAS").filter((l) => l.ownerId === A.id).map((l) => l.id));
  s.combates = new Set(linhasDe("CAMPANHA_COMBATES").filter((l) => s.mesas.has(l.campanhaId)).map((l) => l.id));
  s.pacotes = new Set(linhasDe("PACOTES_HOMEBREW").filter((l) => l.ownerId === A.id).map((l) => l.id));
  s.criacoes = new Set(linhasDe("HOMEBREW").filter((l) => l.ownerId === A.id).map((l) => l.id));
  s.pastas = new Set(linhasDe("PASTAS").filter((l) => l.ownerId === A.id).map((l) => l.id));
  return s;
}
const DELA = dela(), TUDO_DELA = [].concat(...Object.values(DELA).map((x) => [...x]));
const semAdmin = ABAS.filter((a) => !/^ADMIN_/.test(a));
const linhas = (a) => linhasDe(a).map((l) => a === "PERSONAGENS" && DELA.mesas.has(l.campanhaId) ? Object.assign(l, { campanhaId: "" }) : l);
/* O que tem de restar, e o que restou. A sessão do chefe anda com o relógio. */
const restante = (quais) => JSON.stringify(quais.map((a) => [a, linhas(a).filter((l) => !DE_QUEM[a](l, DELA)).map((l) => a === "SESSOES" ? l.userId : l)]));
const ESPERADO = restante(semAdmin);
const agora = () => JSON.stringify(semAdmin.map((a) => [a, linhasDe(a).map((l) => a === "SESSOES" ? l.userId : l)]));
const divergem = () => semAdmin.filter((a) => JSON.stringify(linhasDe(a).map((l) => a === "SESSOES" ? l.userId : l)) !== JSON.stringify(linhas(a).filter((l) => !DE_QUEM[a](l, DELA)).map((l) => a === "SESSOES" ? l.userId : l)))
  .concat(JSON.parse(ESPERADO).filter(([a, x]) => JSON.stringify(x) !== JSON.stringify(linhasDe(a).map((l) => a === "SESSOES" ? l.userId : l))).map(([a, x]) => a + ": " + linhasDe(a).length + " em vez de " + x.length)).join(", ");
/* Onde ainda se cita alguma coisa dela, em qualquer célula. */
function citam() {
  const onde = {};
  semAdmin.forEach((a) => linhasDe(a).forEach((l) => Object.keys(l).forEach((c) => { if (TUDO_DELA.some((x) => String(l[c]).indexOf(x) >= 0)) onde[a + "." + c] = (onde[a + "." + c] || 0) + 1; })));
  return onde;
}
/* Uma linha que saiu não guarda nada além da hora em que saiu. */
const restos = () => semAdmin.filter((a) => { const f = folha(a), hora = G.colunaDaHora(G.ABAS[a]); return f.linhas.slice(1).some((l) => l[0] === "" && l.some((c, i) => f.linhas[0][i] !== hora && c !== "" && c !== undefined)); });

/* ---------- andar a rotina, com o relógio do teste ---------- */

const relogio = Date.now; let salto = 0;
Date.now = () => relogio() + salto;
const voltar = (f) => { restaurar(f); salto = 0; };
/* Como o console: um lote de cada vez, esperando o que o servidor pedir. A
   execução que morreu segura o lote por dois minutos. */
function andar(d, aoFalhar) {
  let voltas = 0, r = { ok: true };
  /* A consulta também pode ser a execução que morre. */
  const como = () => { for (let i = 0; i < 5; i++) { const q = adm({ acao: "admin_operacao", operacaoId: d.operacaoId }); if (q.ok) return q.dados; ambiente.novaExecucao(); } throw new Error("sem resposta"); };
  while (d.estado === "em_andamento" && ++voltas < 60) {
    r = adm({ acao: "admin_lote", operacaoId: d.operacaoId, passo: d.rotina.passo });
    if (r.ok) { d = r.dados; salto += r.espere || 0; continue; }
    if (ambiente.novaExecucao() || r.erro === "rotina_ocupada") { salto += 125000; d = como(); }
    else if (r.erro === "servidor_falhou") { if (aoFalhar) aoFalhar(r); d = como(); }
    else if (r.erro === "rotina_falhou") { if (aoFalhar) aoFalhar(r); d = bom(adm({ acao: "admin_rotina", fazer: "retomar", operacaoId: d.operacaoId })).dados; }
    else return Object.assign({ voltas }, r);
  }
  return { ok: d.estado === "concluida", dados: d, voltas };
}

/* ---------- as decisões ---------- */

t.grupo("Cada aba tem uma decisão, e o cenário tem linha dos dois lados");
t.igual("nenhuma aba do esquema sem decisão", ABAS.filter((a) => !DE_QUEM[a]), []);
t.igual("nenhuma decisão sobre aba que não existe", Object.keys(DE_QUEM).filter((a) => !G.ABAS[a]), []);
t.igual("há linha dela em toda aba que ela pode ter", ABAS.filter((a) => DE_QUEM[a] !== fica && !linhasDe(a).some((l) => DE_QUEM[a](l, DELA))), []);
t.igual("  e linha de outra pessoa também", ABAS.filter((a) => !linhasDe(a).some((l) => !DE_QUEM[a](l, DELA)) && !/^ADMIN_/.test(a)), []);

t.grupo("Quem pode, e o que a confirmação diz");
t.ok("pelos três nomes, o mesmo comando", ["conta excluir ana", "conta deletar ana", "conta apagar ana"].every((x) => { const l = G.RAMAAdminComandos.interpretar("/" + x); return l.comando && l.comando.id === "conta.excluir"; }));
t.igual("sem o console aberto, nem a conta que administra", Ch({ acao: "admin_preparar", comando: "conta.excluir", args: { conta: "ana" }, operacaoId: op() }).erro, "admin_bloqueado");
t.igual("outra conta não chega nem a preparar", [B, A].map((F) => F({ acao: "admin_preparar", comando: "conta.excluir", args: { conta: "ana" }, operacaoId: op(), adminChave: chave }).erro), ["sem_permissao", "sem_permissao"]);
t.igual("a própria conta administrativa não", preparar("conta.excluir", { conta: "chefe" }).erro, "alvo");
t.igual("nem uma que não existe", preparar("conta.excluir", { conta: "ninguem" }).ok, false);
{
  const p = preparar("conta.excluir", { conta: "ana" }), i = p.ok ? p.dados.impacto.join("\n") : "";
  t.ok("pede o login digitado, sem botão", p.ok && p.dados.palavra === "ana" && p.dados.digitar === true);
  t.ok("diz o que sai", /2 fichas/.test(i) && /2 campanhas/.test(i) && new RegExp(DELA.criacoes.size + " criações de Homebrew").test(i) && /2 pacotes/.test(i), i);
  t.ok("  as campanhas que acabam para outras pessoas, e só elas", /“Mesa da Ana” \(2 participantes\)/.test(i) && !/Só da Ana/.test(i));
  t.ok("  o que fica, que não tem volta e a alternativa", /Não dá para desfazer/.test(i) && /\/conta bloquear ana/.test(i) && /cópias que outras pessoas fizeram/.test(i));
  t.ok("preparar não muda nada", restante(semAdmin) === ESPERADO && linhasDe("USUARIOS").length === 4 && A({ acao: "sessao" }).ok);
  t.igual("sem confirmar, não começa", adm({ acao: "admin_executar", comando: "conta.excluir", args: { conta: A.id }, operacaoId: "op-adm-sem-conf" }).erro, "confirmacao");
  /* O que ela tem mudou desde a pergunta. */
  const o = "op-adm-mudou-0001", q = preparar("conta.excluir", { conta: "ana" }, o); criar(A, "Mais uma");
  t.igual("a conta ganhou uma criação depois da pergunta: pede outra", adm(PEDIDO(o, q)).erro, "confirmacao");
}

t.grupo("A exclusão inteira");
voltar(CHEIO);
const o0 = "op-adm-excluir-0001", p0 = bom(preparar("conta.excluir", { conta: "ana" }, o0)), inicio = bom(adm(PEDIDO(o0, p0)));
t.ok("confirmar bloqueia na hora: a sessão cai e a conta não entra", inicio.dados.estado === "em_andamento" && A({ acao: "sessao" }).ok === false && chamar(G, { acao: "login", usuario: "ana", senha: "senha-de-teste" }).ok === false);
t.ok("  o andamento diz de quem é", /conta excluir · ana/.test(inicio.dados.rotina.nome) && inicio.dados.rotina.total === 2 + 2 + 2 + DELA.criacoes.size + 1);
ambiente.novaExecucao(); G._EXEC = null;
const COMECOU = fotografar();
t.ok("  /conta ver mostra o que ficou por terminar, e como", /EXCLUSÃO POR TERMINAR/.test(texto(consultar("conta.ver", { conta: "ana" }))) && consultar("conta.ver", { conta: "ana" }).linhas.some((l) => l.comando === "/rotina retomar " + o0.slice(0, 11)));
t.ok("  /rotina listar também diz de quem", /conta excluir · ana/.test(texto(consultar("rotina.listar"))));
t.igual("  começar outra vez oferece continuar a mesma", preparar("conta.excluir", { conta: "ana" }).erro, "rotina");
t.igual("  desbloquear não traz a conta de volta pela metade", preparar("conta.desbloquear", { conta: "ana" }).erro, "rotina");
t.ok("  repetir a confirmação devolve a mesma operação", (() => { const r = adm(PEDIDO(o0, p0)); return r.ok && r.repetida && r.dados.operacaoId === o0 && linhasDe("ADMIN_OPERACOES").length === 1; })());

voltar(COMECOU);
const fim = andar(inicio.dados);
t.ok("a rotina termina e diz o que saiu", fim.ok && /Conta ana excluída\./.test(texto(fim)) && /fichas excluídas: 2/.test(texto(fim)) && /campanhas excluídas: 2/.test(texto(fim)) && /pacotes excluídos: 2/.test(texto(fim)), texto(fim));
t.ok("  com um intervalo antes da última linha, para quem já estava no caminho", salto >= G.ESPERA_TRAVA_MS);
t.ok("tudo o que era dela saiu, e o que é dos outros ficou igual, célula por célula", agora() === ESPERADO, divergem());
t.igual("  uma linha que saiu não guarda conteúdo", restos(), []);
t.ok("  e nenhuma propriedade com o id dela", ![...ambiente.propriedades].some(([k, v]) => (k + v).indexOf(A.id) >= 0) && ambiente.propriedades.has("RAMA_ORG." + B.id));
/* Por ids que já não levam a nada. A cópia de um pacote guarda de qual veio. */
t.igual("só citam alguma coisa dela o que é de outra pessoa", Object.keys(citam()).sort(), ["CAMPANHA_COMBATES_BLOCOS.conteudo", "CAMPANHA_DOCUMENTOS.visiveisJson", "CAMPANHA_NOTAS.personagemId", "CAMPANHA_ROLAGENS.autorUserId", "CAMPANHA_ROLAGENS.personagemId", "HOMEBREW.dadosJson", "HOMEBREW.resumo", "HOMEBREW_FAVORITOS.homebrewId"]);
t.ok("a auditoria conta as duas pontas, com o alvo", (() => { const l = linhasDe("ADMIN_AUDITORIA").filter((x) => x.acao === "conta.excluir"); return l.length === 2 && l[0].resultado === "iniciada" && l[1].resultado === "concluída" && l.every((x) => /ana/.test(x.alvo)); })());

t.grupo("O que as outras pessoas veem depois");
{
  const c = B({ acao: "listar_campanhas" }).dados.map((x) => x.nome);
  t.igual("beto: só a campanha dele", c, ["Mesa do Beto"]);
  t.igual("  a que acabou não abre", B({ acao: "ler_campanha", campanhaId: daAna }).erro, "nao_encontrado");
  const f = B({ acao: "ler_personagem", personagemId: dele });
  t.ok("  a ficha dele continua inteira, sem campanha", f.ok && !f.dados.campanhaId && B({ acao: "ler_foto", personagemId: dele }).dados && B({ acao: "listar_imagens_personagem", personagemId: dele, tipo: "retrato" }).dados.imagens.length === 1);
  t.igual("  sem ninguém no compartilhamento", B({ acao: "listar_compartilhamentos", personagemId: dele }).dados.acessos.length, 0);
  t.igual("caio: a ficha que ela dividia sumiu da lista", bom(C({ acao: "listar_compartilhados_comigo" })).dados.map((x) => x.nome), ["Vigia"]);
  const r = bom(B({ acao: "listar_rolagens", campanhaId: doBeto })).dados.rolagens;
  t.ok("  as rolagens dela na mesa dele ficam, sem nome", r.length === 12 && r.filter((x) => !x.autor).length === 6 && !JSON.stringify(r).includes("Ana"));
  const m = bom(B({ acao: "ler_campanha", campanhaId: doBeto })).dados;
  t.ok("  e ela não está mais entre os participantes", JSON.stringify(m).indexOf(A.id) < 0, JSON.stringify(m).slice(0, 200));
  const b = bom(B({ acao: "biblioteca_homebrew" })).dados;
  t.ok("  as cópias do pacote dela continuam, com a imagem", copiasDoBeto.every((x) => b.registros.some((h) => h.id === x)) && B({ acao: "ler_imagem_criatura", criaturaId: copiasDoBeto[0] }).dados.imagem === PNG);
  t.ok("  o favorito dela aparece como indisponível", b.organizacao.favoritos.length === 1 && !b.favoritos.some((x) => x.id === id["Pública da Ana"]));
  t.ok("  os pacotes públicos são só os dele", bom(C({ acao: "listar_pacotes", escopo: "publicos" })).dados.map((p) => p.nome).join() === "Baú do Beto");
  t.ok("ninguém mais a encontra numa lista de contas", !JSON.stringify(B({ acao: "listar_usuarios" })).includes(A.id) && !/\bana\b/.test(texto(consultar("conta.listar"))) && !adm({ acao: "admin_sugerir", tipo: "conta", texto: "" }).dados.itens.some((i) => i.valor === "ana"));
}

t.grupo("O login volta a estar livre");
bom(mandarCom("conta.criar", { login: "ana", nome: "Outra Ana" }, { senha: "senha-de-teste" }), "criar de novo");
{
  const N = entrar("ana");
  t.ok("uma conta nova com o mesmo login começa vazia", N.id !== A.id && !N({ acao: "listar_personagens" }).dados.length && !N({ acao: "listar_campanhas" }).dados.length && !N({ acao: "biblioteca_homebrew" }).dados.registros.length && !N({ acao: "listar_desbloqueios" }).dados.temasDados.length);
  t.igual("  as rolagens antigas não passam a ser dela", bom(B({ acao: "listar_rolagens", campanhaId: doBeto })).dados.rolagens.filter((x) => x.autor === "Outra Ana").length, 0);
  t.ok("  repetir a operação antiga devolve o resultado, sem tocar nela", (() => { const r = adm(PEDIDO(o0, p0)); return r.ok && r.repetida && /excluída/.test(texto(r)) && N({ acao: "sessao" }).ok; })());
}
function mandarCom(comando, args, segredos) { const o = "op-adm-" + op(), p = adm({ acao: "admin_preparar", comando, args, segredos, operacaoId: o }); return p.ok ? adm(Object.assign(PEDIDO(o, p, comando), { segredos })) : p; }

/* ---------- interrompida em cada gravação ---------- */

t.grupo("Encerrada em cada gravação, e retomada");
{
  /* Quantas gravações há na rotina inteira. */
  let casos = 0; const ruins = [];
  for (const perderBuffer of [false, true]) {
    for (let k = 1; ; k++) {
      voltar(COMECOU);
      ambiente.matarEm({ escritas: true, vez: k, perderBuffer });
      const r = andar(inicio.dados), sobrou = ambiente.ganchosPendentes();
      ambiente.removerGanchos();
      if (sobrou) break;
      casos++;
      if (!r.ok || agora() !== ESPERADO || restos().length || !linhasDe("ADMIN_AUDITORIA").some((x) => x.resultado === "concluída")) ruins.push(k + (perderBuffer ? "b" : "") + ": " + (r.erro || r.dados.estado) + " " + divergem());
    }
  }
  t.igual("qualquer ponto de parada chega ao mesmo fim (" + casos + " casos)", ruins, []);
  t.ok("  com pontos bastantes para cobrir todas as abas", casos > 120, String(casos));

  /* Parar duas vezes: a recuperação também morre. */
  let duplas = 0; const maus = [];
  for (let k = 2; k < 90; k += 9) for (let j = 1; j < 40; j += 13) {
    voltar(COMECOU);
    ambiente.matarEm({ escritas: true, vez: k, perderBuffer: true }); ambiente.matarEm({ escritas: true, vez: k + j });
    const r = andar(inicio.dados);
    ambiente.removerGanchos(); duplas++;
    if (!r.ok || agora() !== ESPERADO || restos().length) maus.push(k + "+" + j + ": " + divergem());
  }
  t.igual("a recuperação também encerrada (" + duplas + " casos)", maus, []);
}
{
  /* A confirmação, que é outra execução: antes de a rotina existir, a mesma
     operação ou uma nova começam de novo, e nada saiu ainda. */
  const ruins = []; let casos = 0;
  const intactas = () => JSON.stringify(semAdmin.filter((a) => a !== "USUARIOS" && a !== "SESSOES").map((a) => linhasDe(a)));
  voltar(CHEIO); const INTACTAS = intactas();
  for (const perderBuffer of [false, true]) {
    for (let k = 1; ; k++) {
      voltar(CHEIO);
      const p = bom(preparar("conta.excluir", { conta: "ana" }, o0));
      ambiente.matarEm({ escritas: true, vez: k, perderBuffer });
      const r = adm(PEDIDO(o0, p)); if (!ambiente.novaExecucao()) { ambiente.removerGanchos(); break; }
      ambiente.removerGanchos(); casos++;
      if (r.ok || intactas() !== INTACTAS) ruins.push(k + ": já tinha tirado alguma coisa");
      const de = adm(PEDIDO(o0, p)), f = de.ok ? andar(de.dados) : de;
      if (!f.ok || agora() !== ESPERADO) ruins.push(k + (perderBuffer ? "b" : "") + ": " + JSON.stringify(f).slice(0, 120) + divergem());
    }
  }
  t.igual("a confirmação encerrada no meio, repetida (" + casos + " casos)", ruins, []);
}

t.grupo("Uma leitura que falha não é prova de que não havia nada");
{
  const ruins = []; let casos = 0, falhas = 0;
  for (let k = 1; ; k++) {
    voltar(COMECOU);
    if (COM_SERVICO) ambiente.servicoAvancado.ligar();
    ambiente.falharUmaVez({ metodo: "getValues", vez: k });
    const r = andar(inicio.dados, () => { falhas++; }), sobrou = ambiente.ganchosPendentes();
    ambiente.removerGanchos();
    if (sobrou) break;
    casos++;
    if (!r.ok || agora() !== ESPERADO) ruins.push(k + ": " + (r.erro || "") + " " + divergem());
  }
  t.igual("a rotina para, avisa e termina ao retomar (" + casos + " leituras)", ruins, []);
  t.ok("  parou de verdade", falhas > 0 && falhas <= casos, falhas + " de " + casos);
}

/* ---------- quem já estava no caminho ---------- */

t.grupo("Um pedido que já estava no caminho");
/* Roda `fn` entre a conferência da sessão e a trava do pedido. */
function noCaminho(pedir, fn) {
  const servico = G.LockService; let foi = false;
  G.LockService = { getScriptLock: () => { const real = servico.getScriptLock(); return { releaseLock: real.releaseLock, tryLock: (ms) => {
    if (!foi) { foi = true; G.LockService = servico; const e = G._EXEC; G._EXEC = null; try { fn(); } finally { G._EXEC = e; } }
    return real.tryLock(ms);
  } }; } };
  try { return pedir(); } finally { G.LockService = servico; }
}
/* Até a rotina pedir o intervalo: tudo já saiu, menos a conta. */
function ateOIntervalo(d) { for (let i = 0; i < 40; i++) { const r = bom(adm({ acao: "admin_lote", operacaoId: d.operacaoId, passo: d.rotina.passo })); d = r.dados; if (r.espere) return { d, espere: r.espere }; } throw new Error("sem intervalo"); }
{
  voltar(CHEIO); let parou = null;
  const p = bom(preparar("conta.excluir", { conta: "ana" }, o0));
  const nasceu = noCaminho(() => A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { tipo: "item", nome: "Atrasada", sistema: "ordem", visibilidade: "publico" } }), () => { parou = ateOIntervalo(bom(adm(PEDIDO(o0, p))).dados); });
  t.ok("uma criação dela entra depois de tudo ter saído", nasceu.ok && linhasDe("HOMEBREW").some((l) => l.id === nasceu.dados.id && l.ownerId === A.id));
  salto += parou.espere;
  const r = andar(parou.d);
  t.ok("  a última procura a acha, e espera de novo", r.ok && agora() === ESPERADO, divergem());
}
{
  voltar(CHEIO); let parou = null;
  const p = bom(preparar("conta.excluir", { conta: "ana" }, o0));
  const rolou = noCaminho(() => rolar(B, daAna, ""), () => { parou = ateOIntervalo(bom(adm(PEDIDO(o0, p))).dados); });
  t.ok("beto rolava na campanha dela quando ela saiu: a rolagem não entra", rolou.erro === "nao_encontrado" && !linhasDe("CAMPANHA_ROLAGENS").some((l) => l.campanhaId === daAna));
  salto += parou.espere;
  const r = andar(parou.d);
  t.ok("  e a exclusão termina, sem linha de campanha que não existe", r.ok && agora() === ESPERADO, divergem());
}
{
  voltar(COMECOU);
  const membros = B({ acao: "salvar_participantes", campanhaId: doBeto, membros: [A, C].map(conta) });
  t.ok("durante a exclusão, ninguém a convida nem divide ficha com ela", membros.ok && !linhasDe("CAMPANHA_MEMBROS").some((l) => l.campanhaId === doBeto && l.userId === A.id) &&
    B({ acao: "salvar_compartilhamentos", personagemId: outraDoBeto, versao: B({ acao: "listar_compartilhamentos", personagemId: outraDoBeto }).dados.versao, acessos: [{ userId: A.id, papel: "leitor" }] }).erro === "dados_invalidos");
}

/* ---------- quem lê enquanto a conta sai ---------- */

t.grupo("Quem lê enquanto a conta sai nunca recebe coisa de outra pessoa");
{
  /* Cada conta com imagens e textos que dizem de quem são. As linhas da ana
     vêm antes das do beto, e as do caio depois. */
  voltar(CHEIO);
  const marca = (x) => "data:image/png;base64," + x.repeat(12);
  const doCaio = bom(C({ acao: "criar_personagem", dados: { nome: "FICHA-CAIO", tipoFicha: "universal", atributos: [], status: [] } })).dados.id, mesaDoCaio = mesa(C, "MESA-CAIO", []);
  [[A, iris, "ANAA"], [B, dele, "BETO"], [C, doCaio, "CAIO"]].forEach(([F, p, x]) => { bom(F({ acao: "salvar_foto", personagemId: p, imagem: marca(x) })); bom(F({ acao: "salvar_imagem_personagem", personagemId: p, ref: "ret-aaaa-0009", tipo: "retrato", nome: "Marca", imagem: marca(x) })); });
  [[B, doBeto, "BETO"], [C, mesaDoCaio, "CAIO"]].forEach(([F, m, x]) => { bom(F({ acao: "salvar_nota_mestre", campanhaId: m, dados: { titulo: "Marca", conteudo: x.repeat(6) } })); bom(F({ acao: "salvar_documento", campanhaId: m, dados: { nome: "Marca", descricao: x.repeat(6), visiveis: [] } })); });
  ambiente.novaExecucao(); G._EXEC = null;
  const base = fotografar(), LEITURAS = {
    ler_personagem: { personagemId: dele }, ler_foto: { personagemId: dele }, ler_fotos: { personagemIds: [dele, outraDoBeto] }, ler_imagens_personagem: { personagemId: dele, refs: ["ret-aaaa-0009"] },
    listar_notas_mestre: { campanhaId: doBeto }, listar_documentos: { campanhaId: doBeto }, listar_rolagens: { campanhaId: doBeto }, listar_combates: { campanhaId: doBeto }, ler_campanha: { campanhaId: doBeto },
    listar_personagens: {}, biblioteca_homebrew: {}, listar_pacotes: { escopo: "publicos" }, resumo: {},
  };
  const alheio = (s) => /(CAIO){2}|(ANAA){2}|FICHA-CAIO|MESA-CAIO/.test(s), vazou = []; let vezes = 0, ok = 0, falsas = 0;
  /* Tudo sai de uma vez, sem os intervalos: o pior caso para quem lê. */
  const sair = () => { const p = bom(preparar("conta.excluir", { conta: "ana" }, o0)); andar(bom(adm(PEDIDO(o0, p))).dados); };
  Object.keys(LEITURAS).forEach((acao) => {
    for (let k = 1; k < 40; k++) {
      voltar(base); let foi = false;
      ambiente.antesDe({ metodo: "getValues", vez: k }, () => { foi = true; const e = G._EXEC; G._EXEC = null; sair(); G._EXEC = e; });
      G._EXEC = null; const r = B(Object.assign({ acao }, LEITURAS[acao]));
      ambiente.removerGanchos(); if (!foi) break;
      vezes++; if (r.ok) ok++; else if (r.erro === "nao_encontrado") falsas++;
      if (alheio(JSON.stringify(r)) || (!r.ok && r.erro !== "nao_encontrado")) vazou.push(acao + " " + k + ": " + (r.erro || "de outra conta"));
    }
  });
  t.igual("em qualquer ponto de cada leitura (" + vezes + " casos)", vazou, []);
  t.ok("  quase todas respondem na primeira; as outras, ao repetir", ok > vezes * 0.9 && ok + falsas === vezes, ok + " + " + falsas + " de " + vezes);
}

/* ---------- parar, retomar, instalação incompleta ---------- */

t.grupo("Parar, retomar e o que falta na planilha");
{
  voltar(COMECOU);
  let d = bom(adm({ acao: "admin_lote", operacaoId: o0, passo: 0 })).dados;
  bom(adm({ acao: "admin_rotina", fazer: "parar", operacaoId: o0 }));
  t.ok("parar deixa a conta bloqueada e a exclusão por terminar", A({ acao: "sessao" }).ok === false && adm({ acao: "admin_lote", operacaoId: o0, passo: d.rotina.passo }).dados.estado === "interrompida" && /EXCLUSÃO POR TERMINAR/.test(texto(consultar("conta.ver", { conta: "ana" }))));
  t.ok("  as fichas ainda estão lá, e as campanhas não", linhasDe("PERSONAGENS").some((l) => l.ownerId === A.id) && !linhasDe("CAMPANHAS").some((l) => l.ownerId === A.id));
  d = bom(adm({ acao: "admin_rotina", fazer: "retomar" })).dados;
  t.ok("  retomar termina", andar(d).ok && agora() === ESPERADO, divergem());
}
{
  /* Uma instalação que ainda não rodou o setupRama() não tem todas as abas. */
  voltar(CHEIO);
  ambiente.planilha.folhas.splice(0, Infinity, ...ambiente.planilha.folhas.filter((f) => !/HDA|PLANOS_EVOLUCAO|FAVORITOS|TUTORIAIS/.test(f.nome)));
  ambiente.cache.clear();
  const r = mandar("conta.excluir", { conta: "ana" }), f = r.ok ? andar(r.dados) : r;
  t.ok("uma aba que a planilha ainda não tem não impede", f.ok && !linhasDe("USUARIOS").some((l) => l.id === A.id) && !linhasDe("PERSONAGENS").some((l) => l.ownerId === A.id), JSON.stringify(f).slice(0, 200));
}
{
  voltar(CHEIO);
  const r = mandar("conta.excluir", { conta: "caio" }), f = r.ok ? andar(r.dados) : r;
  t.ok("uma conta sem fichas nem campanhas também sai inteira", f.ok && !semAdmin.some((a) => linhasDe(a).some((l) => ["id", "ownerId", "userId"].some((c) => l[c] === C.id))) && linhasDe("USUARIOS").length === 3, JSON.stringify(f).slice(0, 200));
}

/* ---------- a confirmação vale para o que ela mostrou ---------- */

t.grupo("O que mudou depois da pergunta pede outra (Rodada 7E)");
/* A mesa de que saem os casos: mais campanhas com gente do que a lista mostra. */
voltar(CHEIO); bom(A({ acao: "excluir_pacote", pacoteId: pcParado }));
const extras = []; for (let i = 1; i <= 6; i++) extras.push(mesa(A, "Mesa " + i, i % 2 ? [B] : [B, C]));
const solo = outraDaAna, omitida = extras[5];
ambiente.novaExecucao(); G._EXEC = null;
const MESAS = fotografar();
const tudoDe = () => JSON.stringify(ABAS.map((a) => [a, linhasDe(a)]));
const gente = (m, quem) => bom(A({ acao: "salvar_participantes", campanhaId: m, membros: quem.map(conta) }));
const renomear = (m, nome) => bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { nome } }));
const ficha = (nome) => bom(A({ acao: "criar_personagem", dados: { nome, tipoFicha: "universal", atributos: [], status: [] } })).dados.id;
const impacto = (p) => ((p.dados && p.dados.impacto) || []).join("\n");
let nO = 0; const novaO = () => "op-adm-mudou-" + String(++nO).padStart(4, "0");
{
  const p = bom(preparar("conta.excluir", { conta: "ana" }));
  t.ok("a lista mostra cinco campanhas e conta as outras", /e mais 2/.test(impacto(p)) && !impacto(p).includes("“Mesa 6”"), impacto(p));
  t.ok("  e a confirmação não leva nome, id nem conteúdo, nem cresce com a conta", p.dados.confirmacao.length < 230 && !/Mesa|ana/i.test(p.dados.confirmacao) && ![A.id, solo].some((x) => p.dados.confirmacao.includes(x)), p.dados.confirmacao);
}
/* [caso, o que acontece no meio, o que a resposta diz, o que a pergunta nova mostra] */
const PEDEM = [
  ["B1 · entram participantes numa campanha em que ela estava só", () => gente(solo, [B, C]), "quem participa das campanhas dela", /“Só da Ana” \(2 participantes\)/],
  ["B2 · sai um participante", () => gente(daAna, [B]), "quem participa das campanhas dela", /“Mesa da Ana” \(1 participante\)/],
  ["B2 · saem todos", () => gente(daAna, []), "quem participa das campanhas dela", /^(?![^]*“Mesa da Ana”)/],
  ["B3 · troca um participante por outro, na mesma quantidade", () => gente(extras[0], [C]), "quem participa das campanhas dela", /“Mesa 1” \(1 participante\)/],
  ["B4 · uma campanha sai e outra entra, na mesma quantidade", () => { bom(A({ acao: "excluir_campanha", campanhaId: solo })); mesa(A, "Recém-criada", [B]); }, "as campanhas dela", /e mais 3/],
  ["B4 · uma entra, sem ninguém", () => mesa(A, "Mais uma", []), "as campanhas dela", /9 campanhas/],
  ["B5 · uma campanha com outras pessoas muda de nome", () => renomear(daAna, "Mesa das Marés"), "o nome de uma campanha com outras pessoas", /“Mesa das Marés”/],
  ["B6 · uma ficha dá lugar a outra", () => { bom(A({ acao: "excluir_personagem", personagemId: otto })); ficha("Substituta"); }, "as fichas", /2 fichas/],
  ["B6 · uma criação dá lugar a outra", () => { bom(A({ acao: "excluir_homebrew", homebrewId: id.Solta })); criar(A, "Substituta"); }, "as criações de Homebrew", /criações/],
  ["B6 · um pacote dá lugar a outro", () => { bom(A({ acao: "excluir_pacote", pacoteId: pcAna })); pacote(A, "Outro baú", [id["Luz do Farol"]]); }, "os pacotes", /1 pacote\./],
  ["B13 · entra gente numa campanha que a lista não mostra", () => gente(omitida, [B]), "quem participa das campanhas dela", /e mais 2/],
  ["B13 · troca de participante numa que a lista não mostra", () => gente(extras[4], [C]), "quem participa das campanhas dela", /e mais 2/],
  ["B13 · uma que a lista não mostra muda de nome", () => renomear(omitida, "Outra Mesa 6"), "o nome de uma campanha com outras pessoas", /e mais 2/],
  ["a conta troca de login", () => bom(mandar("conta.login", { conta: "ana", login: "ana.nova" })), "o login ou o nome da conta", /./],
  ["duas coisas de uma vez", () => { ficha("Mais uma"); gente(solo, [B]); }, "quem participa das campanhas dela e as fichas", /3 fichas/],
];
for (const [caso, muda, oque, mostra] of PEDEM) {
  voltar(MESAS);
  const o = novaO(), p = bom(preparar("conta.excluir", { conta: "ana" }, o)); muda();
  const antes = tudoDe(), r = adm(PEDIDO(o, p)), q = preparar("conta.excluir", p.dados.args, o);
  t.ok(caso, !r.ok && r.erro === "confirmacao" && r.revisar === true && r.mensagem.startsWith("Mudou depois da pergunta: " + oque + "."), JSON.stringify(r));
  t.ok("  nada muda, ninguém é desconectado, e a pergunta nova mostra o de agora e pede o login", tudoDe() === antes && A({ acao: "sessao" }).ok && !linhasDe("ADMIN_OPERACOES").some((l) => l.id === o) && q.ok && mostra.test(impacto(q)) && q.dados.digitar === true && q.dados.palavra.startsWith("ana"), impacto(q));
}
{
  voltar(MESAS);
  const o = novaO(); let p = bom(preparar("conta.excluir", { conta: "ana" }, o)); const velha = p, ditos = [];
  for (const muda of [() => gente(solo, [B]), () => gente(solo, [C]), () => renomear(solo, "Terceira")]) { muda(); ditos.push(adm(PEDIDO(o, p)).erro); p = bom(preparar("conta.excluir", { conta: "ana" }, o)); }
  t.igual("B7 · outra mudança durante a nova pergunta, e mais outra: cada uma pede de novo", ditos, ["confirmacao", "confirmacao", "confirmacao"]);
  t.igual("  a primeira confirmação continua sem valer", adm(PEDIDO(o, velha)).erro, "confirmacao");
  const r = adm(PEDIDO(o, p));
  t.ok("B10 · a de agora, sem nada no meio, começa", r.ok && r.dados.estado === "em_andamento" && !A({ acao: "sessao" }).ok, JSON.stringify(r).slice(0, 200));
}
{
  /* Foi e voltou ao mesmo: o que ela leu continua sendo o que sai. */
  voltar(MESAS);
  const o = novaO(), p = bom(preparar("conta.excluir", { conta: "ana" }, o)); gente(daAna, [B]); gente(daAna, [C, B]);
  t.ok("a mesma gente de antes, em outra ordem, não pede de novo", adm(PEDIDO(o, p)).ok);
}
{
  /* Nomes que a planilha interpretaria (Rodada 9A). */
  voltar(MESAS);
  renomear(daAna, "0042"); renomear(extras[0], "=Luz do Farol"); renomear(extras[1], "'Relíquias"); renomear(extras[2], "01/02");
  bom(A({ acao: "salvar_perfil", dados: { nome: "+2 de Defesa" } })); bom(mandar("conta.login", { conta: "ana", login: "dez-24" }));
  ambiente.novaExecucao(); ambiente.cache.clear();
  const NOMES = fotografar(), alvo = { conta: "dez-24" }, o = novaO(), p = bom(preparar("conta.excluir", alvo, o)), i = impacto(p);
  t.ok("com nomes como “0042” e “=Luz do Farol”, a pergunta mostra cada um como é", ["0042", "=Luz do Farol", "'Relíquias", "01/02"].every((n) => i.includes("“" + n + "”")) && p.dados.palavra === "dez-24", i);
  renomear(daAna, "42"); const r = adm(PEDIDO(o, p));
  t.ok("  trocar “0042” por “42” é uma mudança", r.erro === "confirmacao" && /o nome de uma campanha com outras pessoas/.test(r.mensagem), JSON.stringify(r).slice(0, 200));
  voltar(NOMES);
  const o2 = novaO(), p2 = bom(preparar("conta.excluir", alvo, o2)), f = andar(bom(adm(PEDIDO(o2, p2))).dados);
  t.ok("  e, sem mudança, a exclusão começa na primeira e termina", f.ok && !linhasDe("USUARIOS").some((l) => l.id === A.id) && !linhasDe("CAMPANHAS").some((l) => l.ownerId === A.id), JSON.stringify(f).slice(0, 200));
}
const NAO_PEDEM = [
  ["uma rolagem", () => { bom(rolar(A, daAna, otto)); bom(rolar(B, daAna, "")); }],
  ["pastas e ordem da biblioteca", () => bom(organizar({ tipo: "mover", itens: [ch("Solta")], para: id["Relíquias/"] }))],
  ["pastas e ordem de Personagens", () => { bom(A({ acao: "criar_pasta", nome: "Outra" })); bom(A({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "c:" + otto, de: null, para: personagens.pasta }, operacaoId: op() })); }],
  ["favoritar", () => bom(organizar({ tipo: "favoritar", itens: ["f:" + id["Ecos do Abismo"]], para: "" }))],
  ["o avatar", () => bom(A({ acao: "salvar_perfil", dados: { avatar: "" } }))],
  ["renomear a campanha em que só ela está", () => renomear(solo, "Rascunho")],
  ["o texto de uma criação", () => { const d = bom(A({ acao: "ler_homebrew", homebrewId: id.Solta })).dados, base = d.atualizadoEm; ["criadoEm", "atualizadoEm", "meu"].forEach((k) => delete d[k]); bom(A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, base, dados: Object.assign(d, { descricao: "Outra." }) })); }],
  ["outra conta mexendo no que é dela", () => { criar(B, "Do beto agora"); mesa(B, "Outra do beto", [A]); }],
];
const pediram = [];
for (const [que, muda] of NAO_PEDEM) { voltar(MESAS); const o = novaO(), p = bom(preparar("conta.excluir", { conta: "ana" }, o)); muda(); if (!adm(PEDIDO(o, p)).ok) pediram.push(que); }
t.igual("B8 · o que não muda a decisão não pede de novo: " + NAO_PEDEM.map((x) => x[0]).join("; "), pediram, []);

t.grupo("A conferência e o começo são um gesto só (Rodada 7E)");
{
  /* O pedido dela chega antes da trava do console, ou depois do começo. */
  voltar(MESAS);
  const o = novaO(), p = bom(preparar("conta.excluir", { conta: "ana" }, o)), antes = noCaminho(() => adm(PEDIDO(o, p)), () => gente(solo, [B, C]));
  t.ok("B14 · a mudança entra entre o clique e a trava: não começa", antes.erro === "confirmacao" && A({ acao: "sessao" }).ok, JSON.stringify(antes).slice(0, 200));
  voltar(MESAS);
  const o2 = novaO(), p2 = bom(preparar("conta.excluir", { conta: "ana" }, o2)); let comecou = null;
  noCaminho(() => A({ acao: "salvar_participantes", campanhaId: solo, membros: [B, C].map(conta) }), () => { comecou = adm(PEDIDO(o2, p2)); });
  const f = andar(bom(comecou).dados);
  t.ok("  e entre a conferência e o começo nada entra: quem esperava só passa com a conta já saindo", f.ok && !linhasDe("CAMPANHAS").some((l) => l.ownerId === A.id) && !linhasDe("CAMPANHA_MEMBROS").some((l) => l.campanhaId === solo), JSON.stringify(f).slice(0, 200));
}
{
  /* A execução que morre em cada gravação do começo, e a conta que muda antes
     de repetir. Quem não chegou a bloquear não começou. */
  const visto = { comecou: 0, naoComecou: 0 }, erros = [];
  for (const perderBuffer of [false, true]) for (let vez = 1; vez < 60; vez++) {
    voltar(MESAS);
    const o = novaO(), p = bom(preparar("conta.excluir", { conta: "ana" }, o));
    ambiente.matarEm({ escritas: true, vez, perderBuffer });
    adm(PEDIDO(o, p));
    const morreu = ambiente.novaExecucao(); ambiente.removerGanchos();
    if (!morreu) break;
    if (!G.ativoAdmin(linhasDe("USUARIOS").find((l) => l.id === A.id).ativo)) {
      visto.comecou++;
      /* Outra pessoa mexe; a exclusão autorizada termina a mesma. */
      bom(B({ acao: "excluir_personagem", personagemId: dele }));
      const r = adm(PEDIDO(o, p)), f = r.ok ? andar(r.dados) : r;
      if (!f.ok || linhasDe("USUARIOS").some((l) => l.id === A.id)) erros.push([vez, "começou e não terminou", f.erro || ""]);
      continue;
    }
    visto.naoComecou++;
    gente(solo, [B, C]);
    const linhas = JSON.stringify(linhasDe("CAMPANHAS")), r = adm(PEDIDO(o, p));
    if (r.erro !== "confirmacao" || !A({ acao: "sessao" }).ok || JSON.stringify(linhasDe("CAMPANHAS")) !== linhas) { erros.push([vez, "aceitou a antiga", JSON.stringify(r).slice(0, 80)]); continue; }
    const q = bom(preparar("conta.excluir", p.dados.args, o));
    if (!q.dados.digitar || !/“Só da Ana” \(2/.test(impacto(q))) erros.push([vez, "não mostrou o impacto", impacto(q)]);
    const f = adm(PEDIDO(o, q)); if (!f.ok || !andar(f.dados).ok) erros.push([vez, "a nova não valeu", f.erro || ""]);
  }
  t.igual("B11 · encerrada em cada gravação do começo: antes do bloqueio, a conta mudada pede outra; depois dele, termina a mesma", erros, []);
  t.ok("  os dois lados foram exercitados", visto.comecou > 0 && visto.naoComecou > 0, JSON.stringify(visto));
}
{
  voltar(MESAS);
  const o = novaO(), p = bom(preparar("conta.excluir", { conta: "ana" }, o)); let d = bom(adm(PEDIDO(o, p))).dados;
  d = bom(adm({ acao: "admin_lote", operacaoId: o, passo: d.rotina.passo })).dados;
  const meio = adm(PEDIDO(o, p));
  t.ok("B11 · repetida entre um lote e outro: a mesma, sem perguntar pelo que ela própria já tirou", meio.ok && meio.repetida && meio.dados.estado === "em_andamento" && andar(meio.dados).ok && !linhasDe("CAMPANHAS").some((l) => l.ownerId === A.id), JSON.stringify(meio).slice(0, 200));
  const deles = () => JSON.stringify([linhasDe("PERSONAGENS"), linhasDe("CAMPANHAS"), linhasDe("HOMEBREW"), linhasDe("USUARIOS")]);
  G.criarUsuario("ana", "Outra Ana", "senha-de-teste"); const Nova = entrar("ana"); mesa(Nova, "Da nova Ana", [B]); const fica = deles(), r = adm(PEDIDO(o, p));
  t.ok("B12 · repetida depois de concluída, com outra conta no mesmo login: a nova fica intacta", r.ok && r.repetida && r.dados.estado === "concluida" && deles() === fica && Nova({ acao: "sessao" }).ok, JSON.stringify(r).slice(0, 200));
}

t.grupo("C3 · Os outros comandos de conta confirmam como antes (Rodada 7E)");
{
  const casos = [["conta.nome", { conta: "ana", nome: "Ana Nova" }], ["conta.login", { conta: "ana", login: "ana.nova" }], ["conta.limpar-foto", { conta: "ana" }], ["conta.bloquear", { conta: "ana" }], ["conta.desconectar", { conta: "ana" }], ["conta.liberar", { conta: "ana" }]], ruins = [];
  const existe = Object.keys(G.alteracoesAdministrativas());
  for (const [c, args] of casos.filter(([x]) => existe.includes(x))) {
    voltar(MESAS); const o = novaO(), p = preparar(c, args, o); if (!p.ok) { ruins.push([c, p.erro]); continue; }
    gente(solo, [B, C]); mesa(A, "No meio", [B]);
    const r = adm(PEDIDO(o, p, c)); if (!r.ok || p.dados.confirmacao.split(".").length !== 3) ruins.push([c, r.erro, p.dados.confirmacao]);
  }
  t.igual("uma campanha que mudou no meio não os interrompe, e a confirmação deles tem a mesma forma", [ruins, casos.filter(([x]) => existe.includes(x)).length], [[], 6]);
  voltar(MESAS); const o = novaO(), p = bom(preparar("conta.bloquear", { conta: "ana" }, o)); bom(adm(PEDIDO(o, p, "conta.bloquear")));
  const d = novaO(), q = bom(preparar("conta.desbloquear", { conta: "ana" }, d));
  t.ok("  desbloquear também", adm(PEDIDO(d, q, "conta.desbloquear")).ok);
}

/* ---------- pela tela do console ---------- */

t.grupo("No console: a pergunta que ficou para trás (Rodada 7E)");
{
  voltar(MESAS);
  const pg = await pagina(Ch, ["admin/comandos", "admin/console"], { telas: true }), doc = pg.G.document, espera = (ms) => new Promise((r) => setTimeout(r, ms || 20));
  const palco = doc.body.appendChild(doc.createElement("div")); pg.G.RAMAConsoleAdmin.montar(palco); await espera();
  const saida = () => palco.querySelector(".console-adm__saida").children.map((n) => n.textContent), campo = () => palco.querySelectorAll("input").find((i) => !i.hidden);
  const dizer = async (x) => { const c = campo(); escreverEm(c, x); c.selectionStart = x.length; c.dispatchEvent(new pg.G.Event("keydown", { key: "Enter" })); await espera(40); };
  await dizer(SENHA); await dizer("/conta excluir ana");
  const primeira = saida().join("\n"), sim = palco.querySelector(".console-adm__botao--perigo");
  t.ok("a pergunta mostra o impacto e pede o login, sem botão", /“Mesa da Ana” \(2 participantes\)/.test(primeira) && sim.hidden && /Digite “ana”/.test(campo().placeholder || campo().getAttribute("placeholder")), primeira);
  gente(solo, [B, C]); await dizer("ana");
  const depois = saida().join("\n").slice(primeira.length);
  t.ok("ela mudou no meio: diz o que mudou, que nada saiu, e mostra de novo, com o de agora", /Mudou depois da pergunta: quem participa das campanhas dela\. Nada foi excluído/.test(depois) && /“Só da Ana” \(2 participantes\)/.test(depois) && A({ acao: "sessao" }).ok, depois);
  t.ok("  esperando o login outra vez, com o campo vazio", campo().value === "" && sim.hidden);
  renomear(solo, "Marola"); await dizer("ana"); const terceira = saida().join("\n").slice(primeira.length + depois.length);
  t.ok("  uma terceira mudança pergunta de novo", /o nome de uma campanha com outras pessoas/.test(terceira) && /“Marola” \(2 participantes\)/.test(terceira) && A({ acao: "sessao" }).ok, terceira);
  await dizer("errado"); t.ok("  outra palavra não confirma", A({ acao: "sessao" }).ok);
  await dizer("não"); t.ok("  e “não” cancela, sem nada feito", /Cancelado\. Nada foi feito/.test(saida().pop()) && A({ acao: "sessao" }).ok);
  await dizer("/conta excluir ana"); await dizer("ana"); await espera(60);
  t.ok("sem mudança no meio, começa", !A({ acao: "sessao" }).ok && linhasDe("ADMIN_OPERACOES").some((l) => l.comando === "conta.excluir"));
  /* Bloqueado, o console larga a espera do fim e o relógio dele: sem isso, a suíte só terminaria com eles. */
  palco.querySelectorAll("button").find((b) => b.textContent === "Bloquear").click(); await espera(60);
}

Date.now = relogio;
t.fim();
