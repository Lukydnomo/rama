/* =====================================================================
   R.A.M.A. — testes de Hora de Aventura: quem recebe cada efeito
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-hda-acoes.js

   A auditoria das ações da rodada 4D, pelo ESTADO FINAL das fichas (não
   basta a operação responder ok). A tabela LIVRO diz, ação por ação e
   magnífico por magnífico, quem o livro manda receber — escrita à mão a
   partir das páginas, para não repetir o que o catálogo declara. Três
   fichas na mesa: a (quem age), b (o alvo) e c (quem está perto e nunca
   pode ser atingido por engano). Dados combinados e sintéticos.

     Q  todas as ações, cada magnífico: sem alvo, em b, em si, em b e c
     R  os critérios da rodada, um a um
     S  proezas, objetos, magia e poções
     T  quem sai, quem volta, duas contas, resposta perdida, testes antigos
     U  a prévia, a aplicação e o histórico contam a mesma coisa
   ===================================================================== */

const ARQUIVOS = ["js/hda/catalogo.js", "js/hda/acoes.js", "js/hda/proezas.js", "js/hda/bestiario.js", "js/hda/motor.js", "js/hda/regras.js", "js/hda/mesa.js"];
globalThis.window = globalThis;
for (const caminho of ARQUIVOS) (0, eval)(await Deno.readTextFile(new URL("../" + caminho, import.meta.url)));

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const falhas = [];
const t = {
  grupo(titulo) { console.log(`\n${FORTE}${titulo}${FIM}`); },
  ok(nome, condicao, detalhe) {
    if (condicao) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${nome}`); }
    else { falharam++; falhas.push(nome); console.log(`  ${VERMELHO}FALHOU${FIM} ${nome}${detalhe ? `  ${CINZA}${detalhe}${FIM}` : ""}`); }
  },
  iguais(nome, obtido, esperado) { const a = JSON.stringify(obtido), b = JSON.stringify(esperado); t.ok(nome, a === b, a === b ? "" : `obtido ${a}, esperado ${b}`); },
};
function caso(nome, f) { try { f(); } catch (e) { t.ok(nome + " terminou sem exceção", false, e.message + " " + String(e.stack).split("\n")[1]); } }

const K = globalThis.RAMAHdACatalogo, M = globalThis.RAMAHdAMotor, R = globalThis.RAMAHdA, MS = globalThis.RAMAHdAMesa;
const copia = (x) => JSON.parse(JSON.stringify(x));
const MESTRE = { mestre: true, usuario: "mestre" };
const jog = (...ids) => ({ mestre: false, usuario: "j-" + ids[0], controla: ids });
const SEIS = Object.fromEntries(M.ATRIBUTOS.map((a) => [a, 6]));

function ficha(o) {
  o = o || {};
  const b = R.fichaVazia();
  Object.assign(b.atributos, o.atributos || {});
  b.proezas = (o.proezas || []).map((p, i) => Object.assign({ id: "p" + (i + 1), origem: "criacao" }, typeof p === "string" ? { chave: p } : p));
  b.defeito = { tipo: "compulsao", descricao: "Comer doces" };
  b.criacao.concluida = true; b.criacao.beneficiosAplicados = true;
  b.estado.ph = o.ph == null ? 5 : o.ph;
  b.estado.dano = o.dano || 0;
  b.estado.estados = (o.estados || []).map((e, i) => Object.assign({ id: "s" + i, duracao: { tipo: "cena" } }, typeof e === "string" ? { chave: e } : e));
  if (o.equipamento) b.equipamento = o.equipamento;
  if (o.magia) b.magia = o.magia;
  return R.normalizar(b);
}
/* Três fichas. Dano 2 e um estado que comida e fuga tiram, para uma cura
   ou uma remoção no lugar errado aparecer. */
function mesa(o) {
  o = o || {};
  const e = MS.estadoVazio(), fichas = {};
  const base = { a: { atributos: SEIS, dano: 2, estados: ["esfomeado", "queimando"] }, b: { dano: 2, estados: ["esfomeado", { chave: "cegado", magico: true, duracao: { tipo: "turnos", restante: 2 } }] }, c: { dano: 2, estados: ["esfomeado"] } };
  ["a", "b", "c"].forEach((id, i) => {
    fichas[id] = ficha(Object.assign({}, base[id], (o.fichas || {})[id]));
    e.participantes.push(MS.normalizarParticipante({ id, tipo: "ficha", fichaId: id, nome: { a: "Finn", b: "Jake", c: "Marceline" }[id], jogador: true, ativo: true, dono: "j-" + id }, i));
  });
  (o.locais || []).forEach((p, i) => e.participantes.push(MS.normalizarParticipante(Object.assign({ tipo: "local", ativo: true }, p), 3 + i)));
  return { e: MS.normalizar(e), ctx: { fichas, agora: "2026-12-22T12:00:00Z" }, n: 0 };
}
/* Uma operação como o servidor faz: tudo ou nada, e as fichas em seguida. */
function op(m, o, papel, dados) {
  const q = (dados || []).slice();
  const r = MS.aplicar(m.e, m.ctx, o, papel || MESTRE, () => { if (!q.length) throw new Error("fila de dados vazia"); return q.shift(); });
  if (!r.ok) return r;
  m.e = r.estado;
  const opId = "op" + String(++m.n).padStart(6, "0");
  const d = MS.distribuirEfeitos(m.e, r.efeitos, { opId, agora: m.ctx.agora });
  Object.keys(d.porFicha).forEach((f) => { m.ctx.fichas[f] = MS.aplicarEfeitos(m.ctx.fichas[f], d.porFicha[f], { opId, agora: m.ctx.agora }).bloco; });
  return r;
}
const res = (m, id) => MS.resolucao(m.e, id || "R");
/* Prepara, rola, trava e recusa as reações. o: { acao, alvos, dados, … } */
function ate(m, o, papel) {
  const ini = Object.assign({ tipo: "iniciarResolucao", resolucaoId: "R", ator: "a", dificuldade: 0, alvos: [] }, o); delete ini.dados; delete ini.reagem;
  let r = op(m, ini, papel); if (!r.ok) return r;
  const n = Math.max(0, res(m, ini.resolucaoId).reserva.dados);
  r = op(m, { tipo: "rolarResolucao", resolucao: ini.resolucaoId }, papel, o.dados ? o.dados.concat(Array(n).fill(1)).slice(0, n) : Array(n).fill(6)); if (!r.ok) return r;
  r = op(m, { tipo: "travar", resolucao: ini.resolucaoId }, papel); if (!r.ok) return r;
  for (const a of res(m, ini.resolucaoId).alvos) if (!a.reacao) {
    const faces = (o.reagem || {})[a.pid];
    r = faces ? op(m, { tipo: "reagir", resolucao: ini.resolucaoId, alvo: a.pid }, MESTRE, faces.concat(Array(9).fill(1))) : op(m, { tipo: "recusarReacao", resolucao: ini.resolucaoId, alvo: a.pid });
    if (r.ok && faces) r = op(m, { tipo: "travarReacao", resolucao: ini.resolucaoId, alvo: a.pid });
    if (!r.ok) return r;
  }
  return { ok: true };
}
const aplicar = (m, o, papel) => op(m, Object.assign({ tipo: "aplicarResolucao", resolucao: "R" }, o), papel);
/* O que mudou em cada ficha, em palavras comparáveis. */
function retrato(b) {
  return { dano: b.estado.dano, ph: b.estado.ph, fora: b.estado.derrotado,
    estados: b.estado.estados.map((e) => e.chave + "/" + M.rotuloDaDuracao(e.duracao) + (e.intensidade ? "+" + e.intensidade : "")),
    itens: b.equipamento.map((i) => i.nome + (i.bonus ? " +" + i.bonus : "") + (i.automaticos ? " auto" + i.automaticos : "") + (i.proeza ? " " + i.proeza : "") + (i.pocao && i.pocao.consumida ? " usada" : "")),
    proezas: b.proezas.filter((p) => p.origem === "temporaria").map((p) => p.chave + "/" + p.expira.tipo + (p.expira.usos == null ? "" : ":" + p.expira.usos)), marcas: b.estado.marcadores.map((x) => x.chave + x.dificuldade) };
}
const retratos = (m) => ({ a: retrato(m.ctx.fichas.a), b: retrato(m.ctx.fichas.b), c: retrato(m.ctx.fichas.c) });
function mudou(x, y) {
  const o = [];
  if (x.dano !== y.dano) o.push(y.dano > x.dano ? "dano " + (y.dano - x.dano) : "cura " + (x.dano - y.dano));
  if (x.ph !== y.ph) o.push("ph " + (y.ph - x.ph));
  if (x.fora !== y.fora) o.push("fora de combate");
  for (const k of ["estados", "itens", "proezas", "marcas"]) { y[k].filter((s) => !x[k].includes(s)).forEach((s) => o.push("+" + s)); x[k].filter((s) => !y[k].includes(s)).forEach((s) => o.push("-" + s)); }
  return o.join(", ");
}
const mudancas = (antes, m) => { const d = retratos(m); return { a: mudou(antes.a, d.a), b: mudou(antes.b, d.b), c: mudou(antes.c, d.c) }; };

/* ------------------------------------------------------------------
   O que o livro manda (páginas 94–117)
   ------------------------------------------------------------------
   sucesso: quem o efeito do sucesso atinge — "autor", "alvo" ou "mesa"
   (narrado; nenhuma ficha muda). mag: o mesmo para cada magnífico, na
   ordem do livro; "outro" é gente que a pessoa aponta (a plateia, o
   captor, quem ajudou). emSi: a ação pode valer para quem age. */
const LIVRO = {
  espreitar: ["alvo", "alvo"], segurar: ["mesa", "mesa"],
  animar: ["alvo", "alvo alvo alvo alvo"], prender: ["alvo", "mesa"],
  assustar: ["alvo", "alvo alvo alvo mesa mesa mesa"], atacar: ["alvo", "alvo alvo alvo alvo alvo alvo"],
  dancar: ["autor", "autor autor"], buscar: ["mesa", "mesa"], cavalgar: ["mesa", "alvo"],
  cair: ["autor", "autor alvo alvo alvo alvo"], cantar: ["alvo", "mesa", "emSi"], ciencia: ["mesa", "outro outro outro"],
  cozinhar: ["alvo", "outro outro outro outro", "emSi"], "concentrar-se": ["autor", "autor"], contatar: ["mesa", "mesa mesa"],
  convencer: ["mesa", "alvo alvo alvo alvo"], correr: ["mesa", "outro"], curar: ["alvo", "alvo alvo alvo alvo alvo", "emSi"],
  decifrar: ["mesa", "outro"], distrair: ["alvo", "alvo"], estudar: ["autor", "autor"], empurrar: ["mesa", "alvo alvo alvo alvo"],
  enganar: ["mesa", "alvo alvo alvo alvo"], "equipar-se": ["autor", "autor autor autor autor"], esconder: ["autor", "mesa"], esquivar: ["autor", "autor"],
  impressionar: ["alvo", "alvo alvo alvo alvo"], fichar: ["mesa", "mesa"], imitar: ["autor", "autor"], inventar: ["autor", "autor autor autor"],
  investigar: ["mesa", "mesa"], jogar: ["mesa", "outro outro outro"], lancar: ["alvo", "alvo alvo alvo alvo alvo alvo mesa mesa"], levantar: ["mesa", "mesa"],
  "soltar-se": ["autor", "outro outro"], flertar: ["alvo", "alvo alvo alvo"], nadar: ["mesa", "outro"], bloquear: ["mesa", "mesa"], perceber: ["mesa", "mesa"],
  rastrear: ["mesa", "alvo"], lembrar: ["mesa", "mesa"], reparar: ["mesa", "mesa mesa mesa"], roubar: ["mesa", "mesa"], quebrar: ["mesa", "mesa mesa mesa mesa"],
  saber: ["mesa", "mesa"], saltar: ["mesa", "outro"], escalar: ["mesa", "outro"], engolir: ["autor", "outro autor"],
};
/* O que a pessoa responde quando a ação pergunta. */
const RESPOSTAS = { dancar: { removerEstado: "s0", tarefa: "saltar" }, estudar: { proezaTemporaria: "valente" }, imitar: { proezaTemporaria: "valente" }, espreitar: { opcionais: { agiu: true } },
  cantar: { porAlvo: { a: { estado: "inspirado" }, b: { estado: "inspirado" }, c: { estado: "inspirado" } } }, "equipar-se": { nomeDoItem: "Corda" }, inventar: { nomeDoItem: "Robô" }, engolir: {} };
/* Reduzem um dano que só existe quando há dano (a queda, o veneno): têm
   os próprios testes adiante. */
const SO_COM_PERGUNTA = ["cair:0", "engolir:1"];
const PROEZA_DO_ITEM = { normal: "valente", poderosa: "acrobatico" };
const escolhaDe = (o) => { const e = (o.efeito || {}).estado; return !e ? undefined : e.escolha ? e.escolha[0] : e.escolher ? "assustado" : undefined; };
function opcoes(acao) {
  const m = mesa(); op(m, { tipo: "iniciarResolucao", resolucaoId: "R", ator: "a", acao, alvos: [] });
  return MS.opcoesDeMagnificos(res(m), m.ctx.fichas.a).filter((o) => /^acao:/.test(o.chave));
}
/* Uma volta completa. quem: em quem cai a opção de gente apontada. */
function volta(acao, alvos, o, quem, extra, dados) {
  const m = mesa(), antes = retratos(m);
  const pronto = ate(m, { acao, alvos, dados, circunstancia: 2 }); if (!pronto.ok) return { erro: pronto.motivo };
  const pedidos = [];
  if (o) {
    const al = [{ chave: o.chave, vezes: 1, escolha: escolhaDe(o), quem }];
    /* Aumentar um estado só vale com ele: junta a duração mais curta. */
    if (o.efeito && o.efeito.de) { const par = opcoes(acao).filter((z) => z.efeito.estado && z.efeito.estado.chave === o.efeito.de)[0]; if (par) al.push({ chave: par.chave }); }
    pedidos.push(Object.assign({ alocacoes: al }, !alvos.length ? {} : o.global ? { global: true } : { alvo: alvos[0] }));
  }
  const pz = o && o.efeito && o.efeito.item && o.efeito.item.proeza;
  const ped = Object.assign({ magnificos: pedidos }, RESPOSTAS[acao], pz ? { proezaDoItem: PROEZA_DO_ITEM[pz] } : {}, extra);
  const pv = MS.previaDaAplicacao(m.e, m.ctx, Object.assign({ resolucao: "R" }, ped));
  const r = aplicar(m, ped); if (!r.ok) return { erro: r.motivo };
  return { m, pv, r, d: mudancas(antes, m) };
}

/* ================================================================== */
t.grupo("Q · Todas as ações do livro, cada magnífico, pelo estado final das fichas");
t.iguais("Q0 a tabela do livro cobre as " + K.ACOES.length + " ações do catálogo", K.ACOES.map((a) => a.chave).sort(), Object.keys(LIVRO).sort());
for (const [acao, [sucesso, mags, emSi]] of Object.entries(LIVRO)) caso("Q " + acao, () => {
  const def = K.ACAO_POR_CHAVE[acao], ops = opcoes(acao), quem = mags.split(" "), erros = [];
  const dizer = (oque, v) => erros.push(oque + ": " + (v.erro || JSON.stringify(v.d)));
  if (ops.length !== quem.length) erros.push("o livro tem " + quem.length + " magníficos e o catálogo " + ops.length);

  /* Sem ninguém registrado: só o que é de quem age mexe na ficha dele. */
  const sem = volta(acao, [], null);
  if (sem.erro) dizer("sem alvo", sem);
  else {
    if (sem.d.b || sem.d.c) dizer("sem alvo atingiu outra ficha", sem);
    if (sucesso !== "autor" && sem.d.a) dizer("sem alvo o autor recebeu o efeito do sucesso", sem);
    if (sucesso === "alvo" && !sem.pv.manuais.length) dizer("sem alvo o efeito sumiu calado", sem);
  }
  /* Em b: o efeito do sucesso onde o livro manda, e nunca em c. */
  const em = volta(acao, ["b"], null);
  if (em.erro) dizer("em b", em);
  else {
    if (em.d.c) dizer("em b atingiu quem estava perto", em);
    if (sucesso === "alvo" && (!em.d.b || em.d.a)) dizer("em b o sucesso não chegou só a b", em);
    if (sucesso === "autor" && (em.d.b || (acao !== "cair" && !em.d.a))) dizer("em b o efeito não ficou com o autor", em);
    if (sucesso === "mesa" && (em.d.a || em.d.b)) dizer("em b um efeito narrado mexeu em ficha", em);
  }
  ops.forEach((o, i) => {
    const manda = quem[i], rot = "magnífico " + (i + 1);
    const s = volta(acao, [], o, []);
    if (s.erro) { dizer(rot + " sem alvo", s); }
    else {
      if (s.d.b || s.d.c) dizer(rot + " sem alvo atingiu outra ficha", s);
      if (manda !== "autor" && s.d.a !== sem.d.a) dizer(rot + " sem alvo caiu no autor", s);
      if (manda === "autor" && s.d.a === sem.d.a && SO_COM_PERGUNTA.indexOf(acao + ":" + i) < 0) dizer(rot + " é do autor e não fez nada", s);
      if (manda !== "autor" && JSON.stringify(s.pv.manuais) === JSON.stringify(sem.pv.manuais)) dizer(rot + " sem alvo sumiu calado", s);
    }
    const x = volta(acao, ["b"], o, manda === "outro" ? ["b"] : undefined);
    if (x.erro) { dizer(rot + " em b", x); return; }
    if (x.d.c) dizer(rot + " em b atingiu quem estava perto", x);
    if ((manda === "alvo" || manda === "outro") && (x.d.b === em.d.b || x.d.a !== em.d.a)) dizer(rot + " não chegou só a b", x);
    if (manda === "autor" && (x.d.b !== em.d.b || x.d.a === em.d.a) && SO_COM_PERGUNTA.indexOf(acao + ":" + i) < 0) dizer(rot + " não ficou com o autor", x);
    if (manda === "mesa" && JSON.stringify(x.d) !== JSON.stringify(em.d)) dizer(rot + " narrado mexeu em ficha", x);
    if (manda === "outro") { const y = volta(acao, [], o, ["c"]); if (y.erro || !y.d.c || y.d.b || y.d.a !== sem.d.a) dizer(rot + " não chegou só a quem foi apontado", y); }
  });
  /* Em si: só onde o livro prevê (o mestre sempre pode). */
  const m = mesa(), eu = MS.aplicar(m.e, m.ctx, { tipo: "iniciarResolucao", resolucaoId: "R", ator: "a", acao, alvos: ["a"] }, jog("a"), () => 6);
  if (!!eu.ok !== !!emSi) erros.push("em si mesmo: " + (eu.ok ? "deixou" : "recusou (" + eu.motivo + ")"));
  /* Falhar: nada em b nem em c; em a, só a consequência que o livro dá. */
  const f = volta(acao, ["b"], null, null, { aplicarFalha: true }, [1, 1, 1, 1, 1, 1]);
  if (f.erro) dizer("falha", f);
  else if (f.d.b || f.d.c || (f.d.a && !def.falha)) dizer("a falha mexeu em quem não devia", f);
  t.ok("Q " + def.nome + ": sucesso → " + sucesso + "; magníficos → " + mags, !erros.length, erros.join(" ‖ "));
});

caso("Q alcance", () => {
  /* b defendeu, c não: cada um com o seu, e o mesmo magnífico não paga
     duas coisas em duas pessoas ao mesmo tempo. */
  for (const acao of ["atacar", "assustar", "impressionar", "flertar", "distrair", "prender"]) {
    const m = mesa({ fichas: { b: { atributos: SEIS, dano: 2, estados: ["esfomeado"] } } }), antes = retratos(m);
    const p = ate(m, { acao, alvos: ["b", "c"], dados: [6, 5], reagem: { b: [6, 6, 5, 5, 5, 5] } });
    const r = aplicar(m), d = mudancas(antes, m);
    t.ok("Q " + acao + " em dois: quem defendeu não recebe nada, o outro recebe", p.ok && r.ok && !d.b && !!d.c && !d.a, JSON.stringify([p.motivo, r.motivo, d]));
  }
  const m = mesa(); ate(m, { acao: "atacar", alvos: ["b", "c"], dados: [6, 6, 5] });
  const caro = MS.aplicar(m.e, m.ctx, { tipo: "aplicarResolucao", resolucao: "R", magnificos: [{ alvo: "b", alocacoes: [{ chave: "acao:0", vezes: 3 }] }] }, MESTRE, () => 1);
  t.ok("Q o magnífico não paga mais do que existe", !caro.ok && caro.refazerMagnificos && res(m).estado === "resolvida", caro.motivo);
  const antes = retratos(m), r = aplicar(m, { magnificos: [{ alvo: "b", alocacoes: [{ chave: "acao:0", vezes: 2 }] }, { alvo: "c", alocacoes: [{ chave: "acao:1", escolha: "cegado" }] }] }), d = mudancas(antes, m);
  t.ok("Q dois alvos, cada um com os próprios magníficos (p. 66)", r.ok && d.b === "dano 2, fora de combate, +inconsciente/Cena" || /^dano \d/.test(d.b) && /dano 1/.test(d.c) && /cegado/.test(d.c) && !d.a, JSON.stringify([r.motivo, d]));
});

/* ================================================================== */
t.grupo("R · Os critérios da rodada");

caso("R01", () => {
  /* O roteiro do pedido: Confusão 2, dificuldade 0, sem alvo, 6 e 5. */
  const m = mesa({ fichas: { a: { atributos: { confusao: 2 }, dano: 0, estados: [] } } }), antes = retratos(m);
  ate(m, { acao: "atacar", dados: [6, 5] });
  const al = op(m, { tipo: "alocar", resolucao: "R", alocacoes: [{ chave: "acao:1", vezes: 1, escolha: "aturdido" }] });
  const pv = MS.previaDaAplicacao(m.e, m.ctx, { resolucao: "R" });
  const r = aplicar(m), d = mudancas(antes, m);
  t.ok("R01 atacar sem alvo, 6 e 5, Aturdido: o atacante continua inteiro", al.ok && r.ok && !d.a && !d.b && !d.c, JSON.stringify([al.motivo, r.motivo, d]));
  t.ok("R01 …e a mesa recebe o que resolver", pv.manuais.some((x) => /aturdido/.test(x)) && pv.manuais.some((x) => /1 nível de dano/.test(x)) && !pv.pessoas.length, JSON.stringify(pv.manuais));
});
caso("R02", () => {
  const m = mesa({ fichas: { b: { dano: 0, estados: [] } } }), antes = retratos(m);
  ate(m, { acao: "atacar", alvos: ["b"], dados: [6, 6, 5, 4], reagem: { b: [5, 1] } });
  const r = aplicar(m, { magnificos: [{ alvo: "b", alocacoes: [{ chave: "acao:1", escolha: "aturdido" }] }] }), d = mudancas(antes, m);
  t.iguais("R02 atacar b e passar da defesa: dano e estado só em b", [r.ok, d.a, d.b, d.c], [true, "", "dano 1, +aturdido/1 turno", ""]);
});
caso("R03", () => {
  const m = mesa({ fichas: { b: { dano: 2, estados: [] } } }), antes = retratos(m);
  ate(m, { acao: "curar", alvos: ["b"], dados: [6, 5] });
  aplicar(m, { magnificos: [{ alvo: "b", alocacoes: [{ chave: "acao:0" }] }] });
  t.iguais("R03 curar b (dano 2) com um magnífico: 2 níveis, só em b", mudancas(antes, m), { a: "", b: "cura 2", c: "" });
  const m2 = mesa({ fichas: { b: { dano: 1, estados: [] } } }), a2 = retratos(m2);
  ate(m2, { acao: "curar", alvos: ["b"], dados: [6, 6, 5] });
  const pv = MS.previaDaAplicacao(m2.e, m2.ctx, { resolucao: "R", magnificos: [{ alvo: "b", alocacoes: [{ chave: "acao:0", vezes: 2 }] }] });
  aplicar(m2, { magnificos: [{ alvo: "b", alocacoes: [{ chave: "acao:0", vezes: 2 }] }] });
  t.ok("R03 …limitado à capacidade, e a prévia diz o que sobrou", mudancas(a2, m2).b === "cura 1" && /os outros 2 não fazem falta/.test(pv.pessoas[0].linhas[0].texto), JSON.stringify(pv.pessoas));
});
caso("R04", () => {
  const m = mesa(), antes = retratos(m);
  const p = ate(m, { acao: "curar", alvos: ["a"], dados: [6, 5] }, jog("a"));
  const pv = MS.previaDaAplicacao(m.e, m.ctx, { resolucao: "R" });
  aplicar(m, {}, jog("a"));
  t.ok("R04 curar a si mesmo: escolhido, e a prévia diz quem é", p.ok && pv.pessoas.length === 1 && pv.pessoas[0].pid === "a" && mudancas(antes, m).a === "cura 1" && !mudancas(antes, m).b, JSON.stringify([p.motivo, mudancas(antes, m)]));
  t.ok("R04 ninguém reage a si mesmo", res(m).alvos[0].reacao.estado === "sem");
  const ego = mesa({ fichas: { a: { atributos: SEIS, proezas: ["egocentrico"] } } });
  t.ok("R04 animar a si mesmo: só com Egocêntrico (p. 46)", ate(ego, { acao: "animar", alvos: ["a"] }, jog("a")).ok && !ate(mesa(), { acao: "animar", alvos: ["a"] }, jog("a")).ok);
});
caso("R05", () => {
  const m = mesa(), antes = retratos(m);
  const p = ate(m, { acao: "empurrar", dificuldade: 1, dados: [6, 6, 5, 4] }), pv = MS.previaDaAplicacao(m.e, m.ctx, { resolucao: "R", magnificos: [{ alocacoes: [{ chave: "acao:0" }] }] });
  const r = aplicar(m, { magnificos: [{ alocacoes: [{ chave: "acao:0" }] }] });
  t.ok("R05 empurrar alguém de fora: resolve, diz o que acontece e não toca em ficha nenhuma", p.ok && r.ok && pv.manuais.some((x) => /aturdido por 1 turno/.test(x)) && !Object.values(mudancas(antes, m)).some(Boolean), JSON.stringify([pv.manuais, mudancas(antes, m)]));
});
caso("R07", () => {
  /* Na preparação. */
  const m0 = mesa(); op(m0, { tipo: "editarParticipante", participante: "b", dados: { ativo: false } });
  const ini = op(m0, { tipo: "iniciarResolucao", resolucaoId: "R", ator: "a", acao: "atacar", alvos: ["b"] });
  t.ok("R07 alvo que saiu antes de rolar: recusa e diz quem (nada vai para outra pessoa)", !ini.ok && ini.alvoAusente && /Jake/.test(ini.motivo) && !res(m0), ini.motivo);
  t.ok("R07 alvo que nunca existiu: recusa", !op(m0, { tipo: "iniciarResolucao", resolucaoId: "R", ator: "a", acao: "atacar", alvos: ["zz"] }).ok);
  /* Esperando a reação. */
  const m = mesa(), antes = retratos(m);
  op(m, { tipo: "iniciarResolucao", resolucaoId: "R", ator: "a", acao: "atacar", alvos: ["b", "c"] });
  op(m, { tipo: "rolarResolucao", resolucao: "R" }, MESTRE, [6, 5, 1, 1, 1, 1]); op(m, { tipo: "travar", resolucao: "R" });
  op(m, { tipo: "recusarReacao", resolucao: "R", alvo: "c" });
  op(m, { tipo: "editarParticipante", participante: "b", dados: { ativo: false } });
  t.iguais("R07 quem sai no meio não deixa o teste preso", res(m).estado, "resolvida");
  const nao = aplicar(m);
  t.ok("R07 aplicar avisa antes o que mudou", !nao.ok && /Jake saiu da cena/.test((nao.mudou || []).join()) && !nao.estrutural, JSON.stringify(nao.mudou));
  const sim = aplicar(m, { confirmarMudancas: true }), d = mudancas(antes, m);
  t.iguais("R07 …e vale só para quem ficou", [sim.ok, d.a, d.b, d.c], [true, "", "", "dano 1"]);
  /* O único alvo saiu: nada sobra para o autor. */
  const u = mesa(), au = retratos(u); ate(u, { acao: "atacar", alvos: ["b"], dados: [6, 5] });
  op(u, { tipo: "removerParticipante", participante: "b" });
  const fim = aplicar(u, { confirmarMudancas: true, magnificos: [{ alvo: "b", alocacoes: [{ chave: "acao:1", escolha: "aturdido" }] }] });
  t.ok("R07 o último alvo saiu: o efeito não volta para quem atacou", !mudancas(au, u).a, JSON.stringify([fim.motivo, mudancas(au, u)]));
});
caso("R07b", () => {
  /* Um teste deixado para a mesa ganha destinatário, com os mesmos dados. */
  const m = mesa({ fichas: { b: { dano: 0, estados: [] } } }), antes = retratos(m);
  ate(m, { acao: "atacar", dados: [6, 5, 4] }, jog("a"));
  const faces = res(m).rolagem.dados.map((d) => d.face).join();
  const r = op(m, { tipo: "definirAlvos", resolucao: "R", alvos: ["b"] }, jog("a"));
  t.ok("R07 escolher quem recebe depois: os dados são os mesmos e b ainda reage", r.ok && res(m).estado === "reacoes" && res(m).rolagem.dados.map((d) => d.face).join() === faces, r.motivo);
  op(m, { tipo: "recusarReacao", resolucao: "R", alvo: "b" }, jog("b"));
  aplicar(m, {}, jog("a"));
  t.iguais("R07 …e o dano chega a b", mudancas(antes, m), { a: "", b: "dano 1", c: "" });
  const n = mesa(); ate(n, { acao: "atacar", alvos: ["b"], dados: [6] });
  t.ok("R07 quem já tem alvo não troca de alvo depois de rolar", !op(n, { tipo: "definirAlvos", resolucao: "R", alvos: ["c"] }).ok);
  t.ok("R07 outra conta não escolhe por quem age", !op(n, { tipo: "definirAlvos", resolucao: "R", alvos: ["c"] }, jog("c")).ok);
});
caso("R08", () => {
  const m = mesa({ fichas: { b: { dano: 0, estados: [] } } });
  ate(m, { acao: "curar", alvos: ["b"], dados: [6, 5] });
  const pv = MS.previaDaAplicacao(m.e, m.ctx, { resolucao: "R" });
  t.ok("R08 curar quem está inteiro: a prévia explica", /já está com a saúde completa \(4 de 4\)/.test(pv.pessoas[0].linhas[0].texto) && pv.pessoas[0].linhas[0].nada, JSON.stringify(pv.pessoas));
  const f = mesa({ fichas: { b: { dano: 4, estados: [] } } }); f.ctx.fichas.b.estado.derrotado = true;
  ate(f, { acao: "curar", alvos: ["b"], dados: [6, 5] });
  const pf = MS.previaDaAplicacao(f.e, f.ctx, { resolucao: "R" });
  t.ok("R08 curar quem caiu: recupera saúde, mas segue fora até o fim da cena (p. 75)", pf.pessoas[0].linhas.some((l) => /continua fora de combate/.test(l.texto)), JSON.stringify(pf.pessoas));
});
caso("R09", () => {
  const m = mesa({ fichas: { a: { atributos: {}, estados: ["cansado"] } } });
  op(m, { tipo: "iniciarResolucao", resolucaoId: "R", ator: "a", acao: "saltar", circunstancia: -5 });
  t.ok("R09 reserva zerada: falha sozinha, e diz", res(m).reserva.dados === 0 && /Nenhum dado/.test(res(m).reserva.falhaAutomatica));
  op(m, { tipo: "rolarResolucao", resolucao: "R" }); op(m, { tipo: "travar", resolucao: "R" });
  const r = aplicar(m);
  t.ok("R09 …e o teste chega ao fim sem dado nenhum", r.ok && res(m).estado === "aplicada", r.motivo);
});
caso("R11", () => {
  const it = R.normalizarItem({ id: "ar", nome: "Armadura de caramelo", tipo: "armadura", efeitos: [{ tipo: "saude", valor: 1 }] }, 0);
  const b = ficha({ equipamento: [it], estados: [] }), eq = () => b.equipamento[0], cap = () => R.capacidade(b).total;
  const passos = [cap()];
  R.porItem(eq(), "fora"); passos.push(R.lugarDoItem(eq()), cap());
  R.porItem(eq(), "mochila"); passos.push(R.lugarDoItem(eq()), cap());
  R.porItem(eq(), "uso"); passos.push(R.lugarDoItem(eq()), cap());
  t.iguais("R11 em uso 5 → ficou para trás 4 → voltou à mochila 4 → em uso 5", passos, [5, "fora", 4, "mochila", 4, "uso", 5]);
  /* Uma ficha gravada antes: fora de alcance e ainda marcada como em uso. */
  const velho = R.normalizarItem({ id: "v", nome: "Escudo", tipo: "especial", equipado: true, disponivel: false }, 0);
  t.iguais("R11 objeto que uma versão antiga deixou para trás também volta à mochila", [R.lugarDoItem(velho), R.lugarDoItem(R.porItem(velho, "mochila"))], ["fora", "mochila"]);
});
caso("R12", () => {
  const it = R.normalizarItem({ id: "ar", nome: "Armadura de caramelo", tipo: "especial", efeitos: [{ tipo: "saude", valor: 1 }] }, 0);
  let b = ficha({ equipamento: [it], dano: 5, estados: [] });
  for (let i = 0; i < 6; i++) { R.porItem(b.equipamento[0], i % 3 === 0 ? "fora" : i % 3 === 1 ? "mochila" : "uso"); b = R.normalizar(copia(b)); }
  t.iguais("R12 tirar e pôr a armadura seis vezes: mesma saúde máxima, mesmo dano", [R.capacidade(b).total, b.estado.dano, b.equipamento.length], [5, 5, 1]);
  R.porItem(b.equipamento[0], "mochila");
  const c = MS.aplicarEfeitos(b, [{ tipo: "cura", niveis: 1 }], {}).bloco; R.porItem(c.equipamento[0], "uso");
  t.iguais("R12 curar 1 sem a armadura não vira 2 quando ela volta", [c.estado.dano, R.capacidade(c).total], [4, 5]);
});

/* ================================================================== */
t.grupo("S · Proezas, objetos, magia e poções");

caso("S1", () => {
  const m = mesa({ fichas: { a: { atributos: SEIS, proezas: ["lider"] } } });
  ate(m, { acao: "animar", alvos: ["b"], dados: [6, 5] });
  aplicar(m, { tarefa: "saltar", magnificos: [{ alvo: "b", alocacoes: [{ chave: "acao:0" }] }] });
  const de = (id) => m.ctx.fichas[id].estado.estados.filter((e) => e.chave === "inspirado").map((e) => [e.parametro, e.duracao.restante]);
  t.iguais("S1 Líder: b fica com os magníficos e o líder com o estado-base (p. 49)", [de("a"), de("b"), de("c")], [[["saltar", 1]], [["saltar", 3]], []]);
  const e = mesa({ fichas: { a: { atributos: SEIS, proezas: ["estrategia"] } } });
  ate(e, { acao: "animar", alvos: ["b"], atributo: "confusao", dados: [5] }); aplicar(e, { tarefa: "atacar" });
  t.iguais("S1 Estratégia: animar com Confusão dá +1 a mais (p. 35)", e.ctx.fichas.b.estado.estados.filter((z) => z.chave === "inspirado").map((z) => z.intensidade), [1]);
  const h = mesa({ fichas: { a: { atributos: SEIS, proezas: ["hipnose"] }, b: { estados: [] } } });
  ate(h, { acao: "convencer", alvos: ["b"], atributo: "cachola", dados: [6, 5] }); aplicar(h, { tarefa: "dormir" });
  t.ok("S1 Hipnose: quem é convencido com Cachola fica concentrado (p. 41)", h.ctx.fichas.b.estado.estados.some((z) => z.chave === "concentrado" && z.parametro === "dormir") && !h.ctx.fichas.a.estado.estados.some((z) => z.chave === "concentrado"));
});
caso("S2", () => {
  /* A proeza que sumiu no meio: o magnífico não some calado. */
  const m = mesa({ fichas: { a: { atributos: SEIS, proezas: ["hipnose"] } } }), antes = retratos(m);
  ate(m, { acao: "convencer", alvos: ["b"], atributo: "cachola", dados: [6, 5] });
  const ch = MS.opcoesDeMagnificos(res(m), m.ctx.fichas.a).filter((o) => /^proeza:/.test(o.chave))[0];
  op(m, { tipo: "alocar", resolucao: "R", alvo: "b", alocacoes: [{ chave: ch.chave }] });
  m.ctx.fichas.a.proezas = [];
  const r = aplicar(m);
  t.ok("S2 a proeza saiu da ficha: pede para destinar de novo e não aplica nada", !r.ok && r.refazerMagnificos && res(m).estado === "resolvida" && !mudancas(antes, m).b, r.motivo);
  t.ok("S2 …e redestinando, aplica com os mesmos dados", aplicar(m, { magnificos: [{ alvo: "b", alocacoes: [{ chave: "acao:0" }] }] }).ok && mudancas(antes, m).b === "+credulo/3 turnos", JSON.stringify(mudancas(antes, m)));
});
caso("S3", () => {
  const m = mesa(); ate(m, { acao: "equipar-se", dados: [6, 6, 6, 5] });
  const errada = MS.aplicar(m.e, m.ctx, { tipo: "aplicarResolucao", resolucao: "R", nomeDoItem: "Corda", proezaDoItem: "acrobatico", magnificos: [{ alocacoes: [{ chave: "acao:1" }] }] }, MESTRE, () => 1);
  t.ok("S3 a proeza do objeto tem de ser do tipo pago", !errada.ok && /não é uma proeza normal/.test(errada.motivo), errada.motivo);
  aplicar(m, { nomeDoItem: "Corda", proezaDoItem: "valente", magnificos: [{ alocacoes: [{ chave: "acao:1" }] }] });
  const b = m.ctx.fichas.a, it = b.equipamento.filter((i) => i.nome === "Corda")[0];
  t.ok("S3 equipar-se guarda a proeza no objeto, até o fim da cena", it && it.proeza === "valente" && it.expira.tipo === "cena");
  const dele = () => R.efeitosAtivos(b).filter((e) => e.proezaDoItem === "valente");
  t.ok("S3 …ela só vale com o objeto em uso, e quando a pessoa diz que usou", dele().length > 0 && dele().every((e) => e.efeito.aplicacao !== "automatico"));
  R.porItem(it, "mochila"); t.iguais("S3 …e some da conta com o objeto guardado", dele().length, 0);
  const i = mesa(); ate(i, { acao: "inventar", dados: [6, 6, 5] }); aplicar(i, { nomeDoItem: "Robô", magnificos: [{ alocacoes: [{ chave: "acao:0", vezes: 2 }] }] });
  t.iguais("S3 inventar com dois magníficos: três sucessos automáticos (p. 108)", i.ctx.fichas.a.equipamento.filter((x) => x.nome === "Robô").map((x) => x.automaticos), [3]);
});
caso("S4", () => {
  const m = mesa(); ate(m, { acao: "estudar", dados: [6, 5] }); aplicar(m, { proezaTemporaria: "valente", magnificos: [{ alocacoes: [{ chave: "acao:0" }] }] });
  const tem = () => R.temProeza(m.ctx.fichas.a, "valente"), passa = () => op(m, { tipo: "encerrarCena" });
  const v = [tem()]; passa(); v.push(tem()); passa(); v.push(tem()); passa(); v.push(tem());
  t.iguais("S4 estudar com um magnífico: a cena seguinte e mais uma (p. 104)", v, [true, true, true, false]);
  const d = mesa(); ate(d, { acao: "dancar", dados: [6, 5] }); aplicar(d, { tarefa: "saltar", magnificos: [{ alocacoes: [{ chave: "acao:0" }] }] });
  const insp = () => d.ctx.fichas.a.estado.estados.some((e) => e.chave === "inspirado"), w = [insp()]; op(d, { tipo: "encerrarCena" }); w.push(insp()); op(d, { tipo: "encerrarCena" }); w.push(insp());
  t.iguais("S4 dançar: o inspirado vale na cena seguinte e acaba com ela (p. 99)", w, [true, true, false]);
});
caso("S5", () => {
  const mago = { atributos: SEIS, dano: 0, estados: [], proezas: ["mago"], magia: { escola: "fogo", foco: { nome: "Varinha", disponivel: true }, encantamentos: [] } };
  const magia = { nome: "Faísca", nivel: 1 };
  const conj = (alvos, mags) => { const m = mesa({ fichas: { a: mago, b: { dano: 0, estados: [] } } }), antes = retratos(m); const p = ate(m, { acao: "conjurar", magia, alvos, dados: [6, 6, 5] }), r = p.ok ? aplicar(m, { magnificos: mags }) : p; return [r.ok, mudancas(antes, m)]; };
  t.iguais("S5 magia sem alvo: só o custo mexe na ficha do mago", conj([], [{ alocacoes: [{ chave: "magia:estado", escolha: "queimando" }] }]), [true, { a: "dano 1", b: "", c: "" }]);
  t.iguais("S5 magia em b: o estado da escola em b, o custo no mago", conj(["b"], [{ alvo: "b", alocacoes: [{ chave: "magia:estado", escolha: "queimando" }] }]), [true, { a: "dano 1", b: "+queimando/1 turno", c: "" }]);
  t.iguais("S5 magia em si: estado e custo no mago", conj(["a"], [{ alvo: "a", alocacoes: [{ chave: "magia:estado", escolha: "queimando" }] }]), [true, { a: "dano 1, +queimando/1 turno", b: "", c: "" }]);
  t.iguais("S5 em dois alvos o custo é um só, reduzido uma vez", conj(["b", "c"], [{ global: true, alocacoes: [{ chave: "magia:custo" }] }]), [true, { a: "", b: "", c: "" }]);
  /* Uma magia que imita uma ação leva o efeito de quem ela atinge. */
  const im = mesa({ fichas: { a: mago, b: { dano: 2, estados: [] } } }), a0 = retratos(im);
  const p = ate(im, { acao: "conjurar", magia: { nome: "Bálsamo", nivel: 1, efeitoMagia: { tipo: "acao", acao: "curar", modificadores: [] } }, alvos: ["b"], dados: [6, 5] });
  t.ok("S5 magia que imita Curar: b recupera, o mago só paga", p.ok ? aplicar(im).ok && mudancas(a0, im).b === "cura 1" && mudancas(a0, im).a === "dano 1" : /efeito|encantamento/i.test(p.motivo), JSON.stringify([p.motivo, mudancas(a0, im)]));
});
caso("S6", () => {
  const pocao = { id: "po", nome: "Brisa engarrafada", tipo: "pocao", pocao: { nome: "Brisa engarrafada", escola: "ar", nivel: 1, teimosia: 4, efeito: "Voa baixo" } };
  const m = mesa({ fichas: { a: { atributos: {}, dano: 0, estados: [], equipamento: [pocao] } } }), antes = retratos(m);
  const p = ate(m, { acao: "conjurar", pocao: "po", alvos: ["a"], dados: [5, 5] });
  t.ok("S6 a poção rola a Teimosia registrada nela, contra o nível dela", p.ok && res(m).reserva.dados === 4 && res(m).dificuldade === 1, p.motivo);
  const outra = op(m, { tipo: "iniciarResolucao", resolucaoId: "R2", ator: "a", acao: "conjurar", pocao: "po", alvos: [] });
  t.ok("S6 reservada: outro teste não usa a mesma poção", !outra.ok, outra.motivo);
  aplicar(m); t.iguais("S6 ao aplicar: a poção acaba e quem bebe paga o custo (p. 90)", mudancas(antes, m), { a: "dano 1, +Brisa engarrafada usada, -Brisa engarrafada", b: "", c: "" });
  const x = mesa({ fichas: { a: { atributos: {}, estados: [], equipamento: [pocao] } } }); ate(x, { acao: "conjurar", pocao: "po", alvos: ["b"], dados: [5, 5] });
  x.ctx.fichas.a.equipamento = []; const r = aplicar(x);
  t.ok("S6 a poção sumiu antes de aplicar: nada acontece", !r.ok && r.estrutural, r.motivo);
});
caso("S7", () => {
  const forte = mesa({ fichas: { b: { dano: 0, estados: [], proezas: ["valente"], equipamento: [R.normalizarItem({ id: "x", nome: "Couraça", tipo: "especial", efeitos: [{ tipo: "protecao", reduz: "tudo" }] }, 0)] } } });
  ate(forte, { acao: "atacar", alvos: ["b"], dados: [5] });
  const pv = MS.previaDaAplicacao(forte.e, forte.ctx, { resolucao: "R" });
  t.ok("S7 a proteção segurou tudo: a prévia diz quem segurou", pv.pessoas.some((p) => p.linhas.some((l) => l.nada && /Couraça/.test(l.texto))), JSON.stringify(pv.pessoas));
  const imune = mesa({ fichas: { b: { dano: 0, estados: ["furioso"] } } });
  ate(imune, { acao: "assustar", alvos: ["b"], dados: [6, 6, 5] });
  const antes = retratos(imune), pi = MS.previaDaAplicacao(imune.e, imune.ctx, { resolucao: "R" }); aplicar(imune);
  t.ok("S7 estados que se cancelam: a prévia conta o mesmo que a ficha recebe", pi.pessoas[0].linhas.length > 0 && (mudancas(antes, imune).b === "") === pi.pessoas[0].linhas.every((l) => l.nada), JSON.stringify([pi.pessoas, mudancas(antes, imune).b]));
});
caso("S8", () => {
  const m = mesa({ fichas: { a: { atributos: SEIS, dano: 0, estados: ["congelado", "queimando"] } } });
  ate(m, { acao: "soltar-se", dados: [5] });
  const qual = aplicar(m);
  t.ok("S8 preso e queimando: soltar-se tira um, e pergunta qual (p. 110)", !qual.ok && qual.faltaEscolher && qual.faltaEscolher.opcoes.length === 2, qual.motivo);
  aplicar(m, { removerChave: "queimando" });
  t.iguais("S8 …e só ele sai", m.ctx.fichas.a.estado.estados.map((e) => e.chave), ["congelado"]);
  /* Efeito de quem age, com gente reagindo: vence quem vence todos. */
  const s = mesa({ fichas: { a: { atributos: SEIS, estados: [] }, c: { atributos: SEIS } } }), antes = retratos(s);
  ate(s, { acao: "esconder", alvos: ["b", "c"], dados: [6, 5], reagem: { c: [6, 6, 5] } }); aplicar(s);
  t.ok("S8 esconder-se de dois: um deles percebeu, então não se escondeu", !/escondido/.test(mudancas(antes, s).a), JSON.stringify(mudancas(antes, s)));
  const e = mesa({ fichas: { a: { atributos: SEIS, estados: [] } } }); ate(e, { acao: "esconder", alvos: ["b"], dados: [6, 5] }); aplicar(e, { opcionais: { euMesmo: false } });
  t.ok("S8 esconder um objeto não esconde quem escondeu", !e.ctx.fichas.a.estado.estados.some((z) => z.chave === "escondido"));
});
caso("S9", () => {
  /* Competição: cada um contra a própria dificuldade, nada entra em ficha. */
  const m = mesa(), antes = retratos(m);
  op(m, { tipo: "abrirCompeticao", id: "K", nome: "Tortas", acao: "jogar", dificuldade: 0, participantes: ["a", "b"] });
  op(m, { tipo: "iniciarResolucao", resolucaoId: "R", ator: "a", acao: "jogar", competicao: "K" });
  op(m, { tipo: "rolarResolucao", resolucao: "R" }, MESTRE, [6, 5, 1, 1, 1, 1]); op(m, { tipo: "travar", resolucao: "R" });
  const c = MS.candidatosDaOpcao(m.e, res(m), MS.opcoesDeMagnificos(res(m), m.ctx.fichas.a).filter((o) => o.chave === "acao:0")[0], MESTRE);
  aplicar(m, { magnificos: [{ alocacoes: [{ chave: "acao:0", escolha: "para-baixo", quem: ["b"] }] }] });
  const d = mudancas(antes, m);
  t.ok("S9 jogar numa competição: o magnífico alcança só os oponentes", c.join() === "b" && /para-baixo/.test(d.b) && !d.a && !d.c, JSON.stringify([c, d]));
  const hb = { chave: "hba-x-1", nome: "Balada", tipo: "social", atributo: "maneirice", reacao: "teimosia", sucesso: "Todo mundo dança.", dificuldades: [], magnificos: [] };
  const h = mesa(), ah = retratos(h), p = ate(h, { acao: "hba-x-1", acaoHomebrew: hb, atributo: "maneirice", alvos: ["b"], dados: [6, 5] });
  const r = p.ok ? aplicar(h) : p; t.ok("S9 ação Homebrew sem efeito declarado: resolve e não toca em ficha", r.ok && !Object.values(mudancas(ah, h)).some(Boolean), r.motivo);
});

caso("S10", () => {
  /* O dano que o magnífico segura: queda (p. 99) e veneno (p. 117). */
  const cai = (mags) => { const m = mesa({ fichas: { a: { atributos: SEIS, dano: 0, estados: [] } } }), antes = retratos(m); ate(m, { acao: "cair", dificuldade: 3, dados: [6, 6, 6, 5, 5, 1] }); const r = aplicar(m, mags ? { magnificos: [{ alocacoes: [{ chave: "acao:0", vezes: mags }] }] } : {}); return r.ok ? mudancas(antes, m).a : r.motivo; };
  t.iguais("S10 cair de uma torre (4 níveis) com sucesso: um a menos, e menos um por magnífico", [cai(0), cai(1), cai(2)], ["dano 3", "dano 2", "dano 1"]);
  const bebe = (mags) => { const m = mesa({ fichas: { a: { atributos: SEIS, dano: 0, estados: [] } } }), antes = retratos(m); ate(m, { acao: "engolir", dificuldade: 3, dados: [6, 6, 6, 5, 5, 1] }); const r = aplicar(m, Object.assign({ veneno: true }, mags ? { magnificos: [{ alocacoes: [{ chave: "acao:1", vezes: mags }] }] } : {})); return r.ok ? mudancas(antes, m).a : r.motivo; };
  t.iguais("S10 veneno sério engolido com sucesso: um nível a menos, e menos um por magnífico", [bebe(0), bebe(1), bebe(2)], ["dano 2", "dano 1", ""]);
});

caso("S11", () => {
  /* A reação: condições, custo da proeza e estados, na conta do motor. */
  const ataca = (b, acao) => { const m = mesa({ fichas: { b } }); op(m, { tipo: "iniciarResolucao", resolucaoId: "R", ator: "a", acao: acao || "atacar", alvos: ["b"] }); op(m, { tipo: "rolarResolucao", resolucao: "R" }, MESTRE, [6, 5, 1, 1, 1, 1]); op(m, { tipo: "travar", resolucao: "R" }); return m; };
  const conta = (m, o) => { const x = MS.reservaDaReacao(m.e, m.ctx.fichas.b, res(m), o); return x.bloqueio ? "bloqueio: " + x.bloqueio : x.reserva.dados; };
  const ol = ataca({ atributos: { esperteza: 4 }, estados: [], proezas: ["olfato-agucado"] }, "espreitar"), id = R.prepararTeste(ol.ctx.fichas.b, { papel: "reacao", contraAcao: "espreitar" }).condicionais[0].id;
  t.iguais("S11 Olfato aguçado: +1 na reação só quando a pessoa diz que o olfato ajuda (p. 45)", [conta(ol), conta(ol, { ativos: { [id]: true } })], [4, 5]);
  const defesas = (acao) => { const z = ataca({ atributos: { cachola: 4 }, estados: [], proezas: ["mente-cientifica"] }, acao); return MS.reservaDaReacao(z.e, z.ctx.fichas.b, res(z), {}).possiveis.map((k) => k.atributo); };
  t.iguais("S11 Mente científica: Cachola não defende de um ataque, só de encantamento (p. 42)", defesas("atacar"), []);
  const mg = mesa({ fichas: { a: { proezas: ["mago"], atributos: { teimosia: 5 }, escola: "ar" }, b: { atributos: { cachola: 4 }, estados: [], proezas: ["mente-cientifica"] } } });
  t.iguais("S11 …e de encantamento, sim", R.atributosPossiveis(mg.ctx.fichas.b, null, "reacao", "conjurar").map((k) => k.atributo), ["cachola"]);
  op(ol, { tipo: "reagir", resolucao: "R", alvo: "b", ativos: { [id]: true } }, jog("b"), [1, 1, 1, 1, 1]);
  t.iguais("S11 …e a reação rola os dados que a conta prometeu", res(ol).alvos[0].reacao.rolagem.dados.length, 5);
  t.iguais("S11 confuso: a reação a uma ação social perde um dado, e a conta diz antes", conta(ataca({ atributos: { teimosia: 4 }, estados: ["confuso"] }, "impressionar")), 3);
  t.iguais("S11 congelado: não reage a uma ação física, e a conta diz por quê", conta(ataca({ estados: ["congelado"] })), "bloqueio: Congelado");
  const raios = (ph) => ataca({ atributos: { esperteza: 5 }, estados: [], proezas: ["raios-oculares"], ph });
  const m = raios(2); op(m, { tipo: "reagir", resolucao: "R", alvo: "b", atributo: "esperteza" }, jog("b"), [1, 1, 1, 1, 1]);
  t.iguais("S11 defender-se com Raios oculares custa um ponto de Herói (p. 45)", [m.ctx.fichas.b.estado.ph, res(m).alvos[0].reacao.rolagem.dados.length], [1, 5]);
  const z = raios(0), sem = op(z, { tipo: "reagir", resolucao: "R", alvo: "b", atributo: "esperteza" }, jog("b"), [1, 1, 1, 1, 1]);
  t.ok("S11 …sem ponto, não dá; com Confusão, dá", !sem.ok && op(z, { tipo: "reagir", resolucao: "R", alvo: "b" }, jog("b"), [1, 1]).ok, sem.motivo);
  const dois = raios(2), p2 = op(dois, { tipo: "reagir", resolucao: "R", alvo: "b", atributo: "esperteza", gastarPH: true }, jog("b"), [1, 1, 1, 1, 1, 1, 1]);
  t.iguais("S11 …e com +2 dados são dois pontos", [p2.ok, dois.ctx.fichas.b.estado.ph, res(dois).alvos[0].reacao.rolagem.dados.length], [true, 0, 7]);
  const um = raios(1), p1 = op(um, { tipo: "reagir", resolucao: "R", alvo: "b", atributo: "esperteza", gastarPH: true }, jog("b"), [1, 1, 1, 1, 1, 1, 1]);
  t.ok("S11 …que não saem de um só", !p1.ok && um.ctx.fichas.b.estado.ph === 1 && !res(um).alvos[0].reacao, p1.motivo);
});

/* ================================================================== */
t.grupo("T · Duas contas, respostas perdidas, mudanças no meio e testes antigos");

caso("T1", () => {
  const m = mesa({ fichas: { b: { dano: 0, estados: [] } } }), antes = retratos(m); ate(m, { acao: "atacar", alvos: ["b"], dados: [5] });
  const r1 = aplicar(m, {}, jog("a")), r2 = aplicar(m, {}, MESTRE), r3 = aplicar(m, {}, jog("a"));
  t.iguais("T1 jogador, mestre e jogador de novo aplicam: vale uma vez", [r1.ok, !!r2.repetida, !!r3.repetida, mudancas(antes, m).b], [true, true, true, "dano 1"]);
  t.ok("T1 rolar de novo depois de rolado: recusa", !op(m, { tipo: "rolarResolucao", resolucao: "R" }, jog("a"), [6, 6, 6, 6, 6, 6]).ok);
});
caso("T2", () => {
  /* A mesma gravação duas vezes na ficha (a resposta se perdeu). */
  const b = ficha({ dano: 0, estados: [] }), efs = [{ tipo: "dano", niveis: 1 }], ctx = { opId: "op-perdida-1", agora: "x" };
  const um = MS.aplicarEfeitos(b, efs, ctx).bloco, dois = MS.aplicarEfeitos(um, efs, ctx);
  t.iguais("T2 a mesma operação na mesma ficha não soma duas vezes", [um.estado.dano, dois.bloco.estado.dano, dois.repetida], [1, 1, true]);
});
caso("T3", () => {
  /* A saúde de b mudou entre a prévia e o aplicar. */
  const m = mesa({ fichas: { b: { dano: 2, estados: [] } } }); ate(m, { acao: "curar", alvos: ["b"], dados: [6, 5] });
  const ped = { magnificos: [{ alvo: "b", alocacoes: [{ chave: "acao:0" }] }] }, ver = () => MS.previaDaAplicacao(m.e, m.ctx, Object.assign({ resolucao: "R" }, ped)).assinaturas;
  const vista1 = ver();
  m.ctx.fichas.b.anotacoes = "Comprar bacon"; m.ctx.fichas.b.identidade = Object.assign({}, m.ctx.fichas.b.identidade, { conceito: "Cão mágico" });
  t.iguais("T3 uma anotação não muda a assinatura da prévia", ver(), vista1);
  m.ctx.fichas.b.estado.dano = 1;
  const r = aplicar(m, Object.assign({ previas: vista1 }, ped));
  t.ok("T3 a saúde mudou: recusa e diz em quem", !r.ok && r.conflito && /Jake/.test(r.motivo) && res(m).estado === "resolvida", r.motivo);
  t.ok("T3 …e com a prévia nova, aplica", aplicar(m, Object.assign({ previas: ver() }, ped)).ok && m.ctx.fichas.b.estado.dano === 0);
});
caso("T4", () => {
  /* A jogadora vê só a própria ficha: a prévia dela serve do mesmo jeito. */
  const m = mesa({ fichas: { b: { dano: 0, estados: [] } } }); ate(m, { acao: "atacar", alvos: ["b"], dados: [5] });
  const v = MS.vista(m.e, jog("a"), m.ctx), pv = MS.previaDaAplicacao(v, { fichas: { a: m.ctx.fichas.a } }, { resolucao: "R" });
  t.ok("T4 sem a ficha do alvo, diz o que chega sem inventar a conta", pv.ok && pv.pessoas[0].semFicha && /sofre 1 nível de dano/.test(pv.pessoas[0].linhas[0].texto) && !/→/.test(pv.pessoas[0].linhas[0].texto), JSON.stringify(pv.pessoas));
  t.ok("T4 …e o servidor aceita", aplicar(m, { previas: pv.assinaturas }, jog("a")).ok);
  const reg = m.e.registro[m.e.registro.length - 1].texto;
  t.ok("T4 o histórico diz o que foi aplicado, e em quem", /Finn — Atacar/.test(reg) && /Jake: sofre 1 nível de dano \(saúde 4 → 3 de 4\)/.test(reg), reg);
});
caso("T5", () => {
  const m = mesa({ fichas: { b: { dano: 0, estados: [] } } }), antes = retratos(m); ate(m, { acao: "atacar", alvos: ["b"], dados: [6, 5] });
  op(m, { tipo: "encerrarCena" });
  const r = aplicar(m);
  t.ok("T5 o mestre encerrou a cena com o teste aberto: avisa antes de aplicar", !r.ok && /cena .* já terminou/.test((r.mudou || []).join()), JSON.stringify(r.mudou));
  t.ok("T5 …sem impedir quem confirma", aplicar(m, { confirmarMudancas: true }).ok && mudancas(antes, m).b.includes("dano 1"));
  /* O objeto que contou nos dados ficou para trás depois de rolar. */
  const arma = R.normalizarItem({ id: "es", nome: "Espada", chave: "espada", tipo: "arma" }, 0);
  const n = mesa({ fichas: { a: { atributos: { confusao: 3 }, estados: [], equipamento: [arma] }, b: { dano: 0, estados: [] } } }); ate(n, { acao: "atacar", alvos: ["b"], dados: [5] });
  R.porItem(n.ctx.fichas.a.equipamento[0], "fora");
  const pv = MS.previaDaAplicacao(n.e, n.ctx, { resolucao: "R" }), ap = aplicar(n);
  t.ok("T5 a espada ficou para trás depois da rolagem: os dados valem, e a tela conta", ap.ok && pv.revalidacao.notas.length === 1 && n.ctx.fichas.b.estado.dano === 1, JSON.stringify([ap.motivo, pv.revalidacao]));
});
caso("T6", () => {
  /* Um teste aberto por uma versão anterior: sem cena, sem "quem", com o
     magnífico já guardado no formato antigo. */
  const m = mesa({ fichas: { b: { dano: 0, estados: [] } } }), antes = retratos(m); ate(m, { acao: "atacar", alvos: ["b"], dados: [6, 5] });
  op(m, { tipo: "alocar", resolucao: "R", alvo: "b", alocacoes: [{ chave: "acao:1", escolha: "aturdido" }] });
  const r = res(m); delete r.cena; delete r.composicao; r.alvos.forEach((a) => { delete a.classe; });
  t.ok("T6 teste antigo continua: aplica o que já estava decidido, só em b", aplicar(m).ok && mudancas(antes, m).b === "dano 1, +aturdido/1 turno" && !mudancas(antes, m).a, JSON.stringify(mudancas(antes, m)));
  const s = mesa(), as = retratos(s); ate(s, { acao: "saltar", dados: [6, 5] });
  op(s, { tipo: "alocar", resolucao: "R", alocacoes: [{ chave: "acao:0", vezes: 1, escolha: "impressionado" }] }); delete res(s).cena;
  t.ok("T6 …e o magnífico antigo sem destinatário vai para a mesa, não para quem saltou", aplicar(s).ok && !mudancas(as, s).a && (res(s).aplicado.mesa || []).some((x) => /impressionado/.test(x)), JSON.stringify([mudancas(as, s), res(s).aplicado]));
  const w = mesa(); ate(w, { acao: "atacar", alvos: ["b"], dados: [5] }); const pv = MS.previaDaAplicacao(w.e, w.ctx, { resolucao: "R" });
  t.ok("T6 a assinatura única da tela anterior ainda serve", aplicar(w, { previa: pv.assinatura }).ok);
});
caso("T7", () => {
  const m = mesa({ locais: [{ id: "s", nome: "Espião", classe: "figurante", oculto: true, bloco: ficha({}) }] });
  const r = op(m, { tipo: "iniciarResolucao", resolucaoId: "R", ator: "a", acao: "atacar", alvos: ["s"] }, jog("a"));
  t.ok("T7 jogador não mira quem está oculto, e a recusa não diz o nome", !r.ok && !/Espião/.test(r.motivo), r.motivo);
  ate(m, { acao: "saltar", dados: [6, 5] }, jog("a"));
  const o = MS.opcoesDeMagnificos(res(m), m.ctx.fichas.a).filter((z) => z.chave === "acao:0")[0];
  t.ok("T7 …nem o encontra entre os que podem se impressionar", !MS.candidatosDaOpcao(m.e, res(m), o, jog("a")).includes("s") && MS.candidatosDaOpcao(m.e, res(m), o, MESTRE).includes("s"));
  /* O mestre age sobre o oculto: o registro público não o cita. */
  const n = mesa({ locais: [{ id: "s", nome: "Espião", classe: "secundaria", oculto: true, bloco: ficha({}) }] });
  ate(n, { acao: "atacar", alvos: ["b", "s"], dados: [5] }); aplicar(n);
  t.ok("T7 oculto não aparece no registro que os jogadores leem", !JSON.stringify(MS.vista(n.e, jog("b"), n.ctx)).includes("Espião"));
});

caso("T8", () => {
  /* A personagem sai da CAMPANHA durante a decisão (a sincronia de quem
     está vinculado é a do servidor). */
  const quem = (...ids) => ids.map((id) => ({ id, nome: { a: "Finn", b: "Jake", c: "Marceline" }[id], ownerId: "j-" + id, resumo: { tipo: "heroi" } }));
  const m = mesa(), antes = retratos(m); op(m, { tipo: "iniciarResolucao", resolucaoId: "R", ator: "a", acao: "atacar", alvos: ["b", "c"] });
  op(m, { tipo: "rolarResolucao", resolucao: "R" }, MESTRE, [6, 5, 1, 1, 1, 1]); op(m, { tipo: "travar", resolucao: "R" }); op(m, { tipo: "recusarReacao", resolucao: "R", alvo: "c" });
  MS.sincronizarFichas(m.e, quem("a", "c"));
  t.iguais("T8 o alvo deixou a campanha antes de reagir: o teste anda sem ele", res(m).estado, "resolvida");
  aplicar(m, { confirmarMudancas: true }, jog("a"));
  t.iguais("T8 …e só quem ficou recebe", mudancas(antes, m), { a: "", b: "", c: "dano 1" });
  const n = mesa(), an = retratos(n); ate(n, { acao: "atacar", alvos: ["b"], dados: [6, 5] });
  MS.sincronizarFichas(n.e, quem("b", "c")); delete n.ctx.fichas.a;
  const r = aplicar(n); n.ctx.fichas.a = ficha({});
  t.ok("T8 quem age deixou a campanha: nada se aplica, e o mestre pode encerrar o teste", !r.ok && r.estrutural && !mudancas(an, n).b && op(n, { tipo: "cancelarResolucao", resolucao: "R" }).ok, r.motivo);
});

/* ================================================================== */
t.grupo("U · A prévia, a aplicação e o histórico contam a mesma coisa");
caso("U1", () => {
  let voltas = 0; const erros = [];
  for (const acao of Object.keys(LIVRO)) for (const alvos of [[], ["b"], ["b", "c"]]) for (const o of [null].concat(opcoes(acao))) {
    const v = volta(acao, alvos, o, o && o.destino === "outro" && alvos.length ? ["b"] : []);
    if (v.erro) { erros.push(acao + " " + (o ? o.chave : "—") + " [" + alvos + "]: " + v.erro); continue; }
    voltas++;
    const prev = v.pv.pessoas.map((p) => p.pid + ":" + p.linhas.map((l) => l.texto).join("|")).join("‖") + "#" + v.pv.manuais.join("|");
    const feito = res(v.m).aplicado, real = feito.pessoas.map((p) => p.pid + ":" + p.linhas.map((l) => l.t).join("|")).join("‖") + "#" + feito.mesa.join("|");
    if (prev !== real) erros.push(acao + " " + (o ? o.chave : "—") + ": prévia e aplicado diferem");
    /* Quem mudou tem linha que diz; quem só tem "nada muda" não mudou. */
    for (const id of ["a", "b", "c"]) {
      const p = v.pv.pessoas.filter((z) => z.pid === id)[0], diz = !!p && p.linhas.some((l) => !l.nada);
      if (!!v.d[id] !== diz && !(diz && /já estava/.test(p.linhas.map((l) => l.texto).join()))) erros.push(acao + " " + (o ? o.chave : "—") + " em " + id + ": a ficha «" + v.d[id] + "», a prévia " + (diz ? "diz que muda" : "não diz"));
    }
  }
  t.ok("U1 em " + voltas + " aplicações, a prévia é o que as fichas recebem e o que fica guardado", voltas > 400 && !erros.length, erros.slice(0, 6).join(" ‖ "));
});
caso("U3", () => {
  /* Ver a prévia não pode mexer na mesa de quem olha (a versão do teste
     subia, e o servidor recusava o Aplicar de quem tinha marcado algo). */
  const m = mesa(); ate(m, { acao: "curar", alvos: ["b"], dados: [6, 5] });
  const antes = JSON.stringify(m.e), ped = { resolucao: "R", v: res(m).v, magnificos: [{ alvo: "b", alocacoes: [{ chave: "acao:0" }] }] };
  for (let i = 0; i < 3; i++) MS.previaDaAplicacao(m.e, m.ctx, ped);
  t.ok("U3 olhar a prévia três vezes não muda a mesa, e aplicar com a versão que se viu vale", JSON.stringify(m.e) === antes && aplicar(m, ped).ok);
});
caso("U2", () => {
  const m = mesa(); ate(m, { acao: "saltar", dados: [1, 1] }); const pv = MS.previaDaAplicacao(m.e, m.ctx, { resolucao: "R" });
  t.ok("U2 falha sem consequência: nada para ninguém e nada para a mesa", pv.ok && !pv.pessoas.length && !pv.manuais.length);
  const c = mesa(); ate(c, { acao: "cair", dificuldade: 1, dados: [1, 1] }); const antes = retratos(c); aplicar(c, { aplicarFalha: true });
  t.iguais("U2 cair e falhar: o dano da queda é de quem caiu (p. 99)", mudancas(antes, c).a, "dano 2" + (c.ctx.fichas.a.estado.derrotado ? ", fora de combate" : ""));
});

console.log(`\n${FORTE}${passaram} passaram, ${falharam} falharam${FIM}`);
if (falharam) { console.log(falhas.map((f) => "  - " + f).join("\n")); Deno.exit(1); }
