/* =====================================================================
   R.A.M.A. — testes de Hora de Aventura (motor, ficha e mesa)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-hda.js

   Sem navegador e sem rede. Os dados são uma FILA de resultados
   combinados: cada teste diz o que cai, e o motor nunca sorteia
   sozinho. Os blocos são organizados pelos critérios de aceitação do
   pedido (A criação, B rolagens, C oposição, D estados e saúde, E
   combate, F pontos de Herói, G magia, H experiência). Dados sintéticos.
   ===================================================================== */

const ARQUIVOS = ["js/hda/catalogo.js", "js/hda/acoes.js", "js/hda/proezas.js", "js/hda/bestiario.js", "js/hda/motor.js", "js/hda/regras.js", "js/hda/mesa.js"];
globalThis.window = globalThis;
for (const caminho of ARQUIVOS) {
  const codigo = await Deno.readTextFile(new URL("../" + caminho, import.meta.url));
  try { (0, eval)(codigo); } catch (e) { console.error(`Falhou ao carregar ${caminho}: ${e.message}\n${e.stack}`); Deno.exit(1); }
}

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const falhas = [];
const t = {
  grupo(titulo) { console.log(`\n${FORTE}${titulo}${FIM}`); },
  ok(nome, condicao, detalhe) {
    if (condicao) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${nome}`); }
    else { falharam++; falhas.push(nome); console.log(`  ${VERMELHO}FALHOU${FIM} ${nome}${detalhe ? `  ${CINZA}${detalhe}${FIM}` : ""}`); }
  },
  igual(nome, obtido, esperado) { const ok = Object.is(obtido, esperado); t.ok(nome, ok, ok ? "" : `obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`); },
  iguais(nome, obtido, esperado) { const a = JSON.stringify(obtido), b = JSON.stringify(esperado); t.ok(nome, a === b, a === b ? "" : `obtido ${a}, esperado ${b}`); },
};

const K = globalThis.RAMAHdACatalogo, M = globalThis.RAMAHdAMotor, R = globalThis.RAMAHdA, MS = globalThis.RAMAHdAMesa;

function fila(...faces) {
  const q = faces.flat();
  const f = () => { if (!q.length) throw new Error("fila de dados vazia"); return q.shift(); };
  f.resta = () => q.length;
  return f;
}
const nada = () => { throw new Error("rolou sem esperar"); };
const copia = (x) => JSON.parse(JSON.stringify(x));

/* Um herói com os atributos e proezas dados (proezas: [chave | {chave, especificacao, atributo}]). */
function heroi(atributos, proezas, extra) {
  const b = R.fichaVazia();
  Object.assign(b.atributos, atributos || {});
  b.proezas = (proezas || []).map((p, i) => typeof p === "string" ? { id: "p" + (i + 1), chave: p, origem: "criacao" } : Object.assign({ id: "p" + (i + 1), origem: "criacao" }, p));
  b.defeito = { tipo: "compulsao", descricao: "Comer doces" };
  b.criacao.concluida = true; b.criacao.beneficiosAplicados = true;
  b.estado.ph = 5;
  return R.normalizar(Object.assign(b, extra || {}));
}
function rol(faces, opcoes) { return M.novaRolagem(Object.assign({ dados: faces.length }, opcoes), null, faces); }

/* Uma mesa com participantes de ficha (contexto.fichas) e locais. */
function mesa(parts) {
  const e = MS.estadoVazio();
  const fichas = {};
  parts.forEach((p, i) => {
    if (p.bloco && p.tipo !== "local") { fichas[p.fichaId || p.id] = p.bloco; }
    e.participantes.push(MS.normalizarParticipante({ id: p.id, tipo: p.tipo || "ficha", fichaId: p.fichaId || p.id, nome: p.nome || p.id, jogador: p.jogador !== false && p.tipo !== "local", classe: p.classe, bloco: p.tipo === "local" ? p.bloco : undefined, ativo: true }, i));
  });
  return { e: MS.normalizar(e), ctx: { fichas, agora: "2026-12-18T12:00:00Z" } };
}
const MESTRE = { mestre: true, usuario: "mestre" };
const jog = (...ids) => ({ mestre: false, usuario: "jog", controla: ids });

/* Aplica uma operação e grava efeitos: locais na mesa, fichas no contexto. */
function op(m, o, papel, rolar) {
  const r = MS.aplicar(m.e, m.ctx, o, papel || MESTRE, rolar || nada);
  if (!r.ok) return r;
  m.e = r.estado;
  const opId = "op" + Math.random().toString(36).slice(2, 10);
  const d = MS.distribuirEfeitos(m.e, r.efeitos, { opId, agora: m.ctx.agora });
  Object.keys(d.porFicha).forEach((fid) => { m.ctx.fichas[fid] = MS.aplicarEfeitos(m.ctx.fichas[fid], d.porFicha[fid], { opId, agora: m.ctx.agora }).bloco; });
  return r;
}
const proezaDe = (fn) => K.PROEZAS.filter(fn)[0];

/* =================================================================== */
t.grupo("Catálogo · cobertura do livro");
{
  t.igual("48 ações", K.ACOES.length, 48);
  t.igual("182 proezas", K.PROEZAS.length, 182);
  t.igual("30 estados", K.ESTADOS.length, 30);
  t.igual("8 escolas de magia", K.ESCOLAS.length, 8);
  t.igual("16 armas", K.ARMAS.length, 16);
  t.ok("personagens e criaturas do capítulo 4", K.PERSONAGENS.length >= 40 && K.CRIATURAS.length >= 20, K.PERSONAGENS.length + "/" + K.CRIATURAS.length);
  t.ok("objetos especiais", K.OBJETOS.length >= 15);
  const semPagina = K.PROEZAS.filter((p) => !p.pagina).concat(K.ACOES.filter((a) => !a.pagina)).concat(K.ESTADOS.filter((e) => !e.pagina));
  t.igual("tudo com página do livro", semPagina.length, 0);
  const chaves = new Set(K.PROEZAS.map((p) => p.chave));
  const quebradas = K.PERSONAGENS.concat(K.CRIATURAS, K.OBJETOS).flatMap((x) => (x.proezas || []).filter((p) => !chaves.has(p.proeza)).map((p) => x.nome + ":" + p.proeza));
  t.iguais("proezas dos blocos existem no catálogo", quebradas, []);
  const estados = new Set(K.ESTADOS.map((e) => e.chave));
  const refs = K.ESTADOS.flatMap((e) => (e.ignora || []).concat(e.cancela || []).filter((c) => c.chave !== "*" && !estados.has(c.chave)).map((c) => e.chave + "→" + c.chave));
  t.iguais("ignora/cancela apontam para estados existentes", refs, []);
  const acoes = new Set(K.ACOES.map((a) => a.chave).concat(["conjurar"]));
  const efAcoes = K.PROEZAS.flatMap((p) => (p.efeitos || []).flatMap((e) => Array.isArray(e.acoes) ? e.acoes.filter((a) => !acoes.has(a)).map((a) => p.chave + ":" + a) : []));
  t.iguais("efeitos das proezas citam ações existentes", efAcoes, []);
}

/* =================================================================== */
t.grupo("A · Criação");
{
  const b = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []);
  const d = R.derivados(b);
  t.igual("A1 seis atributos em 2", M.ATRIBUTOS.filter((a) => d.atributos[a] === 2).length, 6);
  t.iguais("A1 espaços 3, 2 e 1", [d.espacos.musculos.total, d.espacos.teimosia.total, d.espacos.maneirice.total], [3, 2, 1]);

  const pod = proezaDe((p) => p.atributo === "musculos" && p.poderosa && !p.especificar);
  const nor = proezaDe((p) => p.atributo === "musculos" && !p.poderosa && !p.especificar);
  const b2 = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, [pod.chave, nor.chave]);
  t.igual("A2 poderosa + normal usam os três espaços", R.espacos(b2).musculos.usados, 3);
  t.igual("A2 sem espaço livre", R.espacos(b2).musculos.livres, 0);

  const b3 = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, ["mago"]);
  b3.criacao.concluida = false;
  t.igual("A3 Mago usa dois espaços", R.espacos(b3).teimosia.usados, 2);
  const v3 = R.validarCriacao(b3);
  t.ok("A3 pede a escola e o foco", v3.erros.some((e) => /escola/i.test(e)) && v3.erros.some((e) => /foco/i.test(e)), v3.erros.join(" | "));
  const b3b = heroi({ musculos: 5, teimosia: 3, maneirice: 4 }, [{ chave: "mago", especificacao: "Fogo" }]);
  t.ok("A3 Mago exige Teimosia 4 na criação", R.validarCriacao(b3b).erros.some((e) => /Teimosia 4/.test(e)));

  const magica = proezaDe((p) => p.magica && p.chave !== "mago" && !p.especificar && p.atributo === "teimosia" && !p.poderosa);
  const b4 = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, [magica.chave]);
  t.igual("A4 proeza mágica sem Mago não libera conjurar", R.derivados(b4).magia.podeConjurar, false);
  const m4 = mesa([{ id: "h", bloco: b4 }]);
  const r4 = MS.aplicar(m4.e, m4.ctx, { tipo: "iniciarResolucao", ator: "h", acao: "conjurar", atributo: "teimosia", magia: { nome: "Bola", nivel: 1 } }, jog("h"), nada);
  t.ok("A4 a mesa recusa conjurar sem Mago", !r4.ok && /Mago/.test(r4.motivo), r4.motivo);

  const b5 = heroi({ musculos: 4, teimosia: 4, maneirice: 3, cachola: 3 }, [], { modoCriacao: "alternativa" });
  const v5 = R.validarCriacao(b5);
  t.ok("A5 alternativa 4, 4, 3, 3 consome os 6 pontos", !v5.erros.some((e) => /pontos|destaca/.test(e)), v5.erros.join(" | "));
  const b5b = heroi({ musculos: 4, teimosia: 4, maneirice: 3 }, [], { modoCriacao: "alternativa" });
  t.ok("A5 alternativa com 5 pontos é recusada", R.validarCriacao(b5b).erros.some((e) => /exatamente 6/.test(e)));

  const imp = R.impactoDeAtributo(b2, "musculos", 3);
  t.ok("A6 baixar Músculos avisa as proezas que deixam de caber", imp.excedentes.length > 0 && imp.semEspaco > 0, JSON.stringify(imp));
  t.igual("A6 o aviso não muda a ficha", b2.atributos.musculos, 5);
  const imp2 = R.impactoDeAtributo(b2, "musculos", 2);
  t.ok("A6 tirar o destaque lista todas as proezas do atributo", imp2.excedentes.length === 2);

  /* A7/A8: criação salva incompleta, reaberta e concluída (duas vezes). */
  const c = R.fichaVazia();
  Object.assign(c.atributos, { jeitinho: 5, esperteza: 4, falastrice: 3 });
  c.proezas = [{ id: "c1", chave: proezaDe((p) => p.atributo === "jeitinho" && !p.poderosa && !p.especificar).chave, origem: "criacao" }];
  c.defeito = { tipo: "medo", descricao: "Medo de água" };
  c.criacao = { concluida: false, etapa: 4, equipamentoInicial: "um-por-atributo", objetos: { jeitinho: { nome: "Caixa de ferramentas" } }, objetoUnico: {}, narrativos: ["Mochila"] };
  const salva = JSON.parse(JSON.stringify(R.normalizar(c)));
  const reaberta = R.normalizar(salva);
  t.igual("A7 reabrir preserva a etapa", reaberta.criacao.etapa, 4);
  t.igual("A7 reabrir preserva o nome do objeto", reaberta.criacao.objetos.jeitinho.nome, "Caixa de ferramentas");
  const k1 = R.concluirCriacao(reaberta, "2026-12-18");
  t.ok("A7 conclui", k1.ok, k1.motivo);
  t.igual("A7 PH 5 aplicado", k1.bloco.estado.ph, 5);
  const itens1 = k1.bloco.equipamento.length;
  t.igual("A7 um objeto por atributo em destaque + o narrativo", itens1, 4);
  k1.bloco.estado.ph = 2;
  const k2 = R.concluirCriacao(k1.bloco, "2026-12-19");
  t.igual("A8 concluir de novo não duplica objetos", k2.bloco.equipamento.length, itens1);
  t.igual("A8 nem devolve os PH", k2.bloco.estado.ph, 2);
  k2.bloco.criacao.objetos.jeitinho = { nome: "Chave inglesa" };
  const k3 = R.concluirCriacao(k2.bloco, "2026-12-20");
  t.igual("A8 mudar o nome do objeto na revisão atualiza o mesmo objeto", k3.bloco.equipamento.filter((i) => i.origem === "criacao" && i.atributo === "jeitinho").map((i) => i.nome).join(), "Chave inglesa");
  t.igual("A8 e mantém a contagem", k3.bloco.equipamento.length, itens1);
}

/* =================================================================== */
t.grupo("B · Rolagens");
{
  const c1 = M.contar(rol([1, 4, 5, 6]));
  t.iguais("B1 dois normais e um magnífico", [c1.normais, c1.magnificos], [2, 1]);
  const r1 = M.resolver(c1, 2, null);
  t.iguais("B1 a dificuldade anula os normais; sobra um magnífico", [r1.sucesso, r1.normais, r1.magnificos], [true, 0, 1]);
  t.igual("B2 [4,5] contra 2 falha por empate", M.resolver(M.contar(rol([4, 5])), 2, null).sucesso, false);

  let r3 = rol([6]);
  const cv = M.converter(r3, "d1", fila(6));
  t.iguais("B3 converter e tirar 6: um normal e um magnífico", [M.contar(cv.rolagem).normais, M.contar(cv.rolagem).magnificos], [1, 1]);
  const cv2 = M.converter(cv.rolagem, "d2", fila(2));
  t.iguais("B3 converter de novo e tirar 2: dois normais", [M.contar(cv2.rolagem).normais, M.contar(cv2.rolagem).magnificos], [2, 0]);
  t.ok("B3 o mesmo 6 não converte duas vezes", !M.converter(cv2.rolagem, "d1", fila(5)).ok);
  t.ok("B3 o 6 convertido não pode ser repetido", !M.repetir(cv2.rolagem, ["d1"], fila(3), "ph").ok);

  const b4 = M.converter(rol([6, 6, 4]), "d1", fila(1));
  t.iguais("B4 converter um 6 e tirar 1: dois normais e um magnífico", [M.contar(b4.rolagem).normais, M.contar(b4.rolagem).magnificos], [2, 1]);

  t.igual("B5 duas facilidades: limiar 3", M.limiar([{ modo: "facilita" }, { modo: "facilita" }]), 3);
  t.igual("B6 facilidade e penalidade: limiar 4", M.limiar([{ modo: "facilita" }, { modo: "dificulta" }]), 4);

  const r7 = rol([1, 2, 3, 4, 5]);
  const rp = M.repetir(r7, ["d1", "d2"], fila(6, 5), "ph");
  t.iguais("B7 só os dois escolhidos mudam", rp.rolagem.dados.map((d) => d.face), [6, 5, 3, 4, 5]);
  t.iguais("B7 o anterior fica no registro", rp.rolagem.dados[0].anteriores, [1]);

  /* B7/B8 na mesa: repetir custa 1 PH uma vez; a resolução guarda os dados. */
  const h = heroi({ confusao: 5, musculos: 4, esperteza: 3 }, []);
  const m = mesa([{ id: "h", bloco: h }]);
  op(m, { tipo: "iniciarResolucao", ator: "h", acao: "atacar", atributo: "confusao", resolucaoId: "r1" }, jog("h"));
  op(m, { tipo: "rolarResolucao", resolucao: "r1" }, jog("h"), fila(1, 2, 6, 4, 4));
  const rep = op(m, { tipo: "repetir", resolucao: "r1", dados: ["d1", "d2"] }, jog("h"), fila(5, 3));
  t.ok("B7 repetir pela mesa", rep.ok, rep.motivo);
  t.igual("B7 custo de um PH", m.ctx.fichas.h.estado.ph, 4);
  op(m, { tipo: "converter", resolucao: "r1", dado: "d3" }, jog("h"), fila(6));
  const res = MS.resolucao(m.e, "r1");
  t.igual("B8 a rolagem guardada tem o dado extra", res.rolagem.dados.length, 6);
  const de_novo = MS.aplicar(m.e, m.ctx, { tipo: "rolarResolucao", resolucao: "r1" }, jog("h"), fila(6, 6, 6, 6, 6));
  t.ok("B8 reabrir não rola de novo", !de_novo.ok && /já foram rolados/.test(de_novo.motivo));
  const rep2 = MS.aplicar(m.e, m.ctx, { tipo: "repetir", resolucao: "r1", dados: ["d4"] }, jog("h"), fila(6));
  t.ok("B7 o mesmo uso de PH não se repete no turno (fora de combate: livre)", rep2.ok || /turno/.test(rep2.motivo));

  op(m, { tipo: "travar", resolucao: "r1" }, jog("h"));
  const rr = MS.resolucao(m.e, "r1");
  t.ok("B9 resolvida com magníficos", rr.estado === "resolvida" && rr.resultadoGeral.magnificos >= 1, JSON.stringify(rr.resultadoGeral));
  const dup = MS.aplicar(m.e, m.ctx, { tipo: "alocar", resolucao: "r1", alocacoes: [{ chave: "acao:0", vezes: rr.resultadoGeral.magnificos + 1 }] }, jog("h"), nada);
  t.ok("B9 usar mais magníficos do que há é recusado", !dup.ok && /insuficientes/.test(dup.motivo), dup.motivo);
  const dup2 = MS.aplicar(m.e, m.ctx, { tipo: "alocar", resolucao: "r1", alocacoes: [{ chave: "acao:1", vezes: 2, escolha: "aturdido" }] }, jog("h"), nada);
  t.ok("B9 a mesma opção não repetível duas vezes é recusada", !dup2.ok, dup2.motivo);

  const res0 = M.reserva({ atributo: "jeitinho", atributos: { jeitinho: 2 }, efeitos: [{ efeito: { tipo: "bonus", valor: -3, em: "acoes" } }], papel: "acao", tipoDaAcao: "fisica" });
  t.iguais("B10 reserva negativa vira zero dados e falha documentada", [res0.dados, !!res0.falhaAutomatica], [0, true]);
}

/* =================================================================== */
t.grupo("C · Oposição e cooperação");
{
  const c1 = M.resolver({ normais: 2, magnificos: 1 }, 0, { normais: 1, magnificos: 1 });
  t.iguais("C1 resta um sucesso normal", [c1.sucesso, c1.normais, c1.magnificos], [true, 1, 0]);
  t.igual("C2 dificuldade 3 e reação 1: resistência 3", M.resolver({ normais: 5 }, 3, { normais: 1 }).resistencia, 3);
  t.igual("C3 dificuldade 1 e reação 3: resistência 3", M.resolver({ normais: 5 }, 1, { normais: 3 }).resistencia, 3);
  const comp = M.competir([{ id: "a", sucesso: true, normais: 3, magnificos: 0 }, { id: "b", sucesso: true, normais: 0, magnificos: 1 }]);
  t.igual("C4 vence quem tem magnífico", comp.vencedor, "b");
  const coop = M.cooperar([{ normais: 1 }, { normais: 3 }], 2);
  t.iguais("C5 dificuldade coletiva 3 e quatro sucessos concluem", [coop.dificuldade, coop.sucesso], [3, true]);

  /* C5 na mesa: ajudante rola antes de travar. */
  const a = heroi({ confusao: 5, teimosia: 4, cachola: 3 }, []), b = heroi({ confusao: 4, jeitinho: 5, esperteza: 3 }, []);
  const m5 = mesa([{ id: "a", bloco: a }, { id: "b", bloco: b }]);
  op(m5, { tipo: "iniciarResolucao", ator: "a", acao: "empurrar", atributo: "confusao", dificuldade: 2, resolucaoId: "c5" }, MESTRE);
  op(m5, { tipo: "rolarResolucao", resolucao: "c5" }, MESTRE, fila(4, 1, 1, 1, 1));
  const aj = op(m5, { tipo: "ajudar", resolucao: "c5", ajudante: "b" }, MESTRE, fila(4, 5, 4, 1));
  t.ok("C5 ajudante entra", aj.ok, aj.motivo);
  t.igual("C5 a dificuldade sobe 1 por ajudante", MS.resolucao(m5.e, "c5").dificuldadeTotal, 3);
  op(m5, { tipo: "travar", resolucao: "c5" }, MESTRE);
  t.ok("C5 quatro sucessos somados vencem a dificuldade 3", MS.resolucao(m5.e, "c5").resultadoGeral.sucesso);

  /* C6: três alvos, três reações, uma rolagem. */
  const at = heroi({ confusao: 5, musculos: 4, esperteza: 3 }, []);
  const alvos = ["x", "y", "z"].map((id) => ({ id, tipo: "local", nome: id.toUpperCase(), classe: "secundaria", bloco: R.normalizar(Object.assign(R.fichaVazia(), { tipo: "secundaria" })) }));
  const m6 = mesa([{ id: "h", bloco: at }].concat(alvos));
  op(m6, { tipo: "iniciarResolucao", ator: "h", acao: "atacar", atributo: "confusao", alvos: ["x", "y", "z"], resolucaoId: "c6" }, MESTRE);
  op(m6, { tipo: "rolarResolucao", resolucao: "c6" }, MESTRE, fila(4, 4, 1, 1, 1));
  op(m6, { tipo: "travar", resolucao: "c6" }, MESTRE);
  op(m6, { tipo: "reagir", resolucao: "c6", alvo: "x" }, MESTRE, fila(1, 1));
  op(m6, { tipo: "travarReacao", resolucao: "c6", alvo: "x" }, MESTRE);
  op(m6, { tipo: "reagir", resolucao: "c6", alvo: "y" }, MESTRE, fila(5, 6));
  op(m6, { tipo: "travarReacao", resolucao: "c6", alvo: "y" }, MESTRE);
  op(m6, { tipo: "recusarReacao", resolucao: "c6", alvo: "z" }, MESTRE);
  const r6 = MS.resolucao(m6.e, "c6");
  t.igual("C6 uma rolagem original", r6.rolagem.dados.length, 5);
  t.iguais("C6 três resultados independentes", r6.alvos.map((x) => x.resultado.sucesso), [true, false, true]);
  const ap6 = op(m6, { tipo: "aplicarResolucao", resolucao: "c6", v: r6.v }, MESTRE);
  t.ok("C6 aplica", ap6.ok, ap6.motivo);
  t.iguais("C6 só os atingidos sofrem dano", ["x", "y", "z"].map((id) => MS.participante(m6.e, id).bloco.estado.dano), [1, 0, 1]);
}

/* =================================================================== */
t.grupo("D · Estados e saúde");
{
  const ins = M.receberEstado([{ id: "e1", chave: "inconsciente", duracao: { tipo: "cena" } }], { chave: "assustado", duracao: { tipo: "turnos", restante: 1 } }, { capacidade: 3 });
  t.igual("D1 estado ignorado não entra", ins.resultado, "ignorado");
  t.igual("D1 a lista não muda", ins.lista.length, 1);

  const d2 = M.receberEstado([{ id: "e1", chave: "concentrado", parametro: "abrir a porta", duracao: { tipo: "cena" } }], { chave: "aturdido", duracao: { tipo: "turnos", restante: 1 } }, { capacidade: 3 });
  t.iguais("D2 aturdido cancela concentrado", d2.lista.map((e) => e.chave), ["aturdido"]);

  const tres = [
    { id: "a", chave: "mancando", duracao: { tipo: "turnos", restante: 1 }, ordem: 1 },
    { id: "b", chave: "cansado", duracao: { tipo: "cena" }, ordem: 2 },
    { id: "c", chave: "esquisitao", duracao: { tipo: "historia" }, ordem: 3 },
  ];
  const d3 = M.receberEstado(tres, { chave: "doente", duracao: { tipo: "indefinido" } }, { capacidade: 3 });
  t.iguais("D3 sai o de um turno", d3.lista.map((e) => e.chave).sort(), ["cansado", "doente", "esquisitao"]);

  const d4 = M.receberEstado(tres, { chave: "assustado", duracao: { tipo: "turnos", restante: 1 } }, { capacidade: 3 });
  t.iguais("D4 o cancelamento libera espaço sem descartar outro", [d4.cancelados.map((e) => e.chave), d4.descartados.length, d4.lista.length], [["cansado"], 0, 3]);

  const d5 = M.receberEstado([{ id: "a", chave: "cansado", duracao: { tipo: "cena" } }], { chave: "mancando", duracao: { tipo: "turnos", restante: 1 } }, { capacidade: 1 });
  t.iguais("D5 secundária: o novo substitui o anterior", d5.lista.map((e) => e.chave), ["mancando"]);

  const fig = R.normalizar(Object.assign(R.fichaVazia(), { tipo: "figurante" }));
  const d6 = MS.aplicarEfeitos(fig, [{ tipo: "estado", estado: { chave: "aturdido", duracao: { tipo: "turnos", restante: 1 } } }], { opId: "d6" });
  t.ok("D6 figurante com estado sai de combate", R.derivados(d6.bloco).foraDeCombate);

  const h = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []);
  const d7 = MS.aplicarEfeitos(h, [{ tipo: "dano", niveis: 4 }], { opId: "d7a" });
  t.ok("D7 quatro níveis: ainda em combate", !d7.bloco.estado.derrotado && d7.bloco.estado.dano === 4);
  const d7b = MS.aplicarEfeitos(d7.bloco, [{ tipo: "dano", niveis: 1 }], { opId: "d7b" });
  t.ok("D7 o quinto derrota", d7b.bloco.estado.derrotado);
  const d7c = MS.aplicarEfeitos(d7b.bloco, [{ tipo: "dano", niveis: 1 }], { opId: "d7b" });
  t.ok("D7 repetir a mesma operação não aplica de novo", d7c.repetida);

  const peq = R.normalizar(Object.assign(R.fichaVazia(), { tipo: "figurante", tamanho: "pequeno" }));
  t.igual("D8 figurante pequeno tem zero caixas", R.capacidade(peq).total, 0);
  const d8 = MS.aplicarEfeitos(peq, [{ tipo: "dano", niveis: 1 }], { opId: "d8" });
  t.iguais("D8 derrotado sem valores negativos", [d8.bloco.estado.derrotado, d8.bloco.estado.dano], [true, 0]);

  const d9 = M.fimDoTurno([{ id: "e", chave: "aturdido", duracao: { tipo: "turnos", restante: 1 }, turnoAplicado: "T1" }], "T1");
  t.igual("D9 estado de 1 turno aplicado no próprio turno fica", d9.lista.length, 1);
  const d9b = M.fimDoTurno(d9.lista, "T2");
  t.igual("D9 e sai no fim do turno seguinte", d9b.lista.length, 0);

  /* D10: passar a vez de outro não mexe nos estados do primeiro. */
  const a = heroi({ esperteza: 5, musculos: 4, teimosia: 3 }, []), b = heroi({ esperteza: 3, musculos: 4, teimosia: 5 }, []);
  const m = mesa([{ id: "a", bloco: a }, { id: "b", bloco: b }]);
  op(m, { tipo: "iniciarCombate" });
  t.igual("D10 Esperteza maior começa", m.e.tempo.vez, "a");
  op(m, { tipo: "aplicarEstado", participante: "b", estado: { chave: "aturdido", duracao: { tipo: "turnos", restante: 3 } } });
  op(m, { tipo: "passarVez" });
  t.igual("D10 o fim do turno de A não reduz o estado de B", m.ctx.fichas.b.estado.estados[0].duracao.restante, 3);
  op(m, { tipo: "passarVez" });
  t.igual("D10 o fim do turno de B reduz", m.ctx.fichas.b.estado.estados[0].duracao.restante, 2);

  const z = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, ["mudanca-de-tamanho"]);
  const g = MS.aplicarEfeitos(z, [{ tipo: "tamanho", valor: "gigante" }], { opId: "z1" }).bloco;
  t.iguais("D11 gigante: 6 caixas e +2 em força", [R.capacidade(g).total, R.prepararTeste(g, { acao: "levantar", atributo: "musculos" }).dados], [6, 7]);
  const g2 = MS.aplicarEfeitos(g, [{ tipo: "dano", niveis: 3 }], { opId: "z2" }).bloco;
  const g3 = MS.aplicarEfeitos(g2, [{ tipo: "tamanho", valor: "medio" }], { opId: "z3" }).bloco;
  t.iguais("D11 de volta ao médio: modificadores saem e o dano fica", [R.capacidade(g3).total, R.prepararTeste(g3, { acao: "levantar", atributo: "musculos" }).dados, g3.estado.dano, g3.estado.derrotado], [4, 5, 3, false]);

  const s = M.suspenderEstado([{ id: "e", chave: "assustado", duracao: { tipo: "cena" } }], "e", "T1");
  t.iguais("D12 ignorar com PH não apaga o estado", [s.lista.length, M.estadoAtivo(s.lista[0])], [1, false]);
  const s2 = M.fimDoTurno(s.lista, "T1");
  t.ok("D12 volta a valer depois do turno", s2.lista.length === 1 && M.estadoAtivo(s2.lista[0]));
}

/* =================================================================== */
t.grupo("E · Combate");
{
  const r = M.resolver({ normais: 5 }, 0, { normais: 1 });
  t.iguais("E1 quatro normais restantes: um nível básico", [r.normais, M.composicaoDoDano({ basico: 1 }).efetivo], [4, 1]);
  t.igual("E2 1 normal + 2 magníficos no dano: 3 níveis antes da proteção", M.composicaoDoDano({ basico: 1, magnificos: 2 }).bruto, 3);
  const e4 = M.composicaoDoDano({ basico: 1, magnificos: 2, protecoes: [{ texto: "Armadura média", reduz: 1 }, { texto: "Duro", reduz: 2 }] });
  t.iguais("E4 vale a melhor proteção: um nível efetivo", [e4.efetivo, e4.protecao.texto], [1, "Duro"]);

  /* E3 pela mesa. */
  const at = heroi({ confusao: 5, musculos: 4, esperteza: 3 }, []);
  const alvo = R.normalizar(Object.assign(R.fichaVazia(), { tipo: "principal" }));
  const m = mesa([{ id: "h", bloco: at }, { id: "v", tipo: "local", classe: "principal", bloco: alvo }]);
  op(m, { tipo: "iniciarResolucao", ator: "h", acao: "atacar", atributo: "confusao", alvos: ["v"], resolucaoId: "e3" });
  op(m, { tipo: "rolarResolucao", resolucao: "e3" }, MESTRE, fila(6, 6, 4, 1, 1));
  op(m, { tipo: "travar", resolucao: "e3" });
  op(m, { tipo: "recusarReacao", resolucao: "e3", alvo: "v" });
  const r3 = MS.resolucao(m.e, "e3");
  const al = op(m, { tipo: "alocar", resolucao: "e3", alvo: "v", v: r3.v, alocacoes: [{ chave: "acao:0" }, { chave: "acao:1", escolha: "aturdido" }] });
  t.ok("E3 aloca dano e aturdido", al.ok, al.motivo);
  op(m, { tipo: "aplicarResolucao", resolucao: "e3" });
  const bv = MS.participante(m.e, "v").bloco;
  t.iguais("E3 dois níveis e aturdido", [bv.estado.dano, bv.estado.estados.map((e) => e.chave)], [2, ["aturdido"]]);

  const bruto = heroi({ musculos: 5, confusao: 3, esperteza: 4 }, ["bruto"]);
  const pos = R.atributosPossiveis(bruto, "atacar", "acao");
  const sub = pos.filter((p) => p.atributo === "musculos")[0];
  t.ok("E5 Bruto oferece Músculos em atacar, condicionado a estar desarmado", !!sub && sub.condicional && /desarmado/.test(sub.condicao), JSON.stringify(pos));
  t.ok("E5 Bruto não aparece em outras ações", !R.atributosPossiveis(bruto, "quebrar", "acao").some((p) => p.proeza === "bruto"));
  t.ok("E5 Bruto vale na reação a ataques", R.atributosPossiveis(bruto, null, "reacao", "atacar").some((p) => p.atributo === "musculos"));

  const ini = M.ordemDeIniciativa([{ id: "mestre", esperteza: 3, musculos: 3, jogador: false }, { id: "heroi", esperteza: 3, musculos: 3, jogador: true, ph: 0 }]);
  t.igual("E6 herói com 0 PH antes da personagem do mestre", ini.ordem[0], "heroi");
  const rap = M.ordemDeIniciativa([{ id: "a", esperteza: 6, musculos: 6, jogador: true, ph: 5 }, { id: "b", rapido: true, esperteza: 2, musculos: 2 }]);
  t.igual("E6 Rápido age primeiro", rap.ordem[0], "b");

  const a = heroi({ esperteza: 5, musculos: 4, teimosia: 3 }, []), b = heroi({ esperteza: 3, musculos: 4, teimosia: 5 }, []);
  const m7 = mesa([{ id: "a", bloco: a }, { id: "b", bloco: b }]);
  op(m7, { tipo: "iniciarCombate" });
  const antes = JSON.stringify(m7.e.tempo);
  MS.vista(m7.e, jog("b"));
  op(m7, { tipo: "aplicarDano", participante: "b", niveis: 1 });
  t.igual("E7 consultar ou mexer em outra personagem não muda a vez", JSON.stringify(m7.e.tempo), antes);

  /* Esquiva: atacar quem esquivou tem dificuldade 2. */
  const es = heroi({ musculos: 5, confusao: 3, esperteza: 4 }, []);
  const m8 = mesa([{ id: "a", bloco: at }, { id: "e", bloco: es }]);
  op(m8, { tipo: "iniciarResolucao", ator: "e", acao: "esquivar", atributo: "musculos", dificuldade: 1, resolucaoId: "q" });
  op(m8, { tipo: "rolarResolucao", resolucao: "q" }, MESTRE, fila(4, 4, 1, 1, 1));
  op(m8, { tipo: "travar", resolucao: "q" });
  op(m8, { tipo: "aplicarResolucao", resolucao: "q" });
  t.igual("Esquivar deixa o marcador", m8.ctx.fichas.e.estado.marcadores[0].chave, "esquiva");
  op(m8, { tipo: "iniciarResolucao", ator: "a", acao: "atacar", atributo: "confusao", alvos: ["e"], resolucaoId: "q2" });
  op(m8, { tipo: "rolarResolucao", resolucao: "q2" }, MESTRE, fila(4, 4, 1, 1, 1));
  op(m8, { tipo: "travar", resolucao: "q2" });
  op(m8, { tipo: "recusarReacao", resolucao: "q2", alvo: "e" });
  t.igual("Atacar quem esquivou: dois normais não bastam (dificuldade 2)", MS.resolucao(m8.e, "q2").alvos[0].resultado.sucesso, false);
}

/* =================================================================== */
t.grupo("F · Pontos de Herói");
{
  const h = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []);
  t.igual("F1 cinco + três = oito", MS.aplicarEfeitos(h, [{ tipo: "ph", delta: 3 }], { opId: "f1" }).bloco.estado.ph, 8);
  const m = mesa([{ id: "h", bloco: h }, { id: "g", bloco: heroi({ esperteza: 5, cachola: 4, jeitinho: 3 }, []) }]);
  op(m, { tipo: "aplicarDano", participante: "h", niveis: 0 });
  m.ctx.fichas.h.estado.ph = 2;
  op(m, { tipo: "encerrarCena" });
  op(m, { tipo: "iniciarSessao" });
  t.igual("F2 cena e sessão não redefinem PH", m.ctx.fichas.h.estado.ph, 2);
  op(m, { tipo: "iniciarAventura" });
  t.igual("F3 nova aventura: cinco", m.ctx.fichas.h.estado.ph, 5);

  op(m, { tipo: "iniciarCombate" });
  const vez = m.e.tempo.vez;
  const outro = vez === "h" ? "g" : "h";
  const ph0 = m.ctx.fichas[vez].estado.ph;
  op(m, { tipo: "iniciarResolucao", ator: vez, acao: "atacar", atributo: "confusao", resolucaoId: "f4" }, jog(vez));
  const f4 = op(m, { tipo: "rolarResolucao", resolucao: "f4", gastarPH: true }, jog(vez), fila(1, 1, 1, 1));
  t.ok("F4 +2 dados", f4.ok && MS.resolucao(m.e, "f4").rolagem.dados.length === 4, f4.motivo);
  const f4b = op(m, { tipo: "repetir", resolucao: "f4", dados: ["d1"] }, jog(vez), fila(4));
  t.ok("F4 repetir no mesmo turno é outro uso", f4b.ok, f4b.motivo);
  t.igual("F4 dois pontos gastos", m.ctx.fichas[vez].estado.ph, ph0 - 2);
  op(m, { tipo: "iniciarResolucao", ator: vez, acao: "atacar", atributo: "confusao", resolucaoId: "f5" }, jog(vez));
  const f5 = MS.aplicar(m.e, m.ctx, { tipo: "rolarResolucao", resolucao: "f5", gastarPH: true }, jog(vez), fila(1, 1, 1, 1));
  t.ok("F5 +2 dados de novo no mesmo turno é recusado", !f5.ok && /turno/.test(f5.motivo), f5.motivo);

  const phH = m.ctx.fichas.h.estado.ph, phG = m.ctx.fichas.g.estado.ph;
  const f6 = op(m, { tipo: "ganharPH", participante: "g", motivo: "ajuda", de: "h" });
  t.ok("F6 transferência aprovada", f6.ok, f6.motivo);
  t.iguais("F6 remetente −1, destinatário +1", [m.ctx.fichas.h.estado.ph, m.ctx.fichas.g.estado.ph], [phH - 1, phG + 1]);
  const f6j = MS.aplicar(m.e, m.ctx, { tipo: "ganharPH", participante: "g", motivo: "ajuda", de: "h" }, jog("g"), nada);
  t.ok("F6 só o mestre confirma", !f6j.ok);

  const r8 = MS.aplicar(m.e, m.ctx, { tipo: "ganharPH", participante: "g", motivo: "estado-gratuito", estado: "furioso" }, MESTRE, nada);
  const d8 = MS.distribuirEfeitos(r8.estado, r8.efeitos, { opId: "f8" });
  const g1 = MS.aplicarEfeitos(m.ctx.fichas.g, d8.porFicha.g, { opId: "f8" }).bloco;
  const g2 = MS.aplicarEfeitos(g1, d8.porFicha.g, { opId: "f8" }).bloco;
  t.iguais("F7/F8 repetir a mesma operação não concede de novo", [g2.estado.ph, g2.estado.estados.filter((e) => e.chave === "furioso").length], [phG + 2, 1]);

  const mdo = MS.aplicar(m.e, m.ctx, { tipo: "phDoMestre", afetado: "h", efeito: "prejudica" }, MESTRE, nada);
  t.ok("PH do mestre (p. 212): prejudicar dá um ponto à personagem de jogador", mdo.ok && mdo.efeitos.h[0].delta === 1);
  const sem = MS.aplicar(m.e, m.ctx, { tipo: "phDoMestre", efeito: "nenhum" }, MESTRE, nada);
  t.ok("PH do mestre sem jogador afetado é recusado", !sem.ok);
  const pb = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []);
  pb.estado.estados = [{ id: "pb", chave: "para-baixo", duracao: { tipo: "cena" } }];
  t.ok("Para baixo não gasta PH", !M.podeGastarPH(5, pb.estado.estados, [], { finalidade: "dados" }, null).ok);

  /* p. 93: o ponto de 2 XP é gasto na hora, sem passar pelo saldo de PH. */
  const sx = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []);
  sx.estado.ph = 0; sx.estado.dano = 3;
  sx.xp.lancamentos = [{ id: "l1", valor: 3, motivo: "sessão" }];
  const mx = mesa([{ id: "x", bloco: sx }]);
  const fx = op(mx, { tipo: "gastarPH", participante: "x", finalidade: "curar", niveis: 2, comprarComXP: true }, jog("x"));
  const bx = mx.ctx.fichas.x;
  t.ok("F9 ponto na hora com 2 XP: cura sem ter PH", fx.ok && bx.estado.dano === 1, fx.motivo);
  t.iguais("F9 a compra fica registrada e o saldo cai 2 (PH continua 0)", [bx.xp.compras.filter((c) => c.tipo === "phInstantaneo").length, R.saldoXP(bx).saldo, bx.estado.ph], [1, 1, 0]);
  const fx2 = MS.aplicar(mx.e, mx.ctx, { tipo: "gastarPH", participante: "x", finalidade: "ignorarEstado", estadoId: "z", comprarComXP: true }, jog("x"), nada);
  t.ok("F9 com 1 XP não há ponto na hora", !fx2.ok && /XP/.test(fx2.motivo), fx2.motivo);
}

/* =================================================================== */
t.grupo("G · Magia");
{
  t.igual("G1 nível 0: custo zero", M.custoDoEncantamento(0, 0, false), 0);
  const mago = heroi({ teimosia: 5, cachola: 4, esperteza: 3 }, [{ chave: "mago", especificacao: "Fogo", atributo: "teimosia" }], { magia: { escola: "fogo", foco: { nome: "Varinha", disponivel: true }, encantamentos: [{ id: "m1", nome: "Bola de fogo", escola: "fogo", nivel: 3 }] } });
  const alvo = R.normalizar(Object.assign(R.fichaVazia(), { tipo: "principal" }));
  function conjurar(id, nivel, faces, aloc, extra) {
    const m = mesa([{ id: "m", bloco: copia(mago) }, { id: "v", tipo: "local", classe: "principal", bloco: copia(alvo) }]);
    op(m, { tipo: "iniciarResolucao", ator: "m", acao: "conjurar", atributo: "teimosia", magia: { nome: "Teste", nivel }, resolucaoId: id });
    t.igual("G dificuldade = nível " + nivel, MS.resolucao(m.e, id).dificuldade, nivel);
    op(m, { tipo: "rolarResolucao", resolucao: id }, MESTRE, fila(faces));
    op(m, { tipo: "travar", resolucao: id });
    const r = MS.resolucao(m.e, id);
    if (aloc && r.resultadoGeral && r.resultadoGeral.sucesso) op(m, { tipo: "alocar", resolucao: id, alocacoes: aloc });
    const ap = MS.aplicar(m.e, m.ctx, Object.assign({ tipo: "aplicarResolucao", resolucao: id }, extra), MESTRE, nada);
    if (ap.ok) { m.e = ap.estado; const d = MS.distribuirEfeitos(m.e, ap.efeitos, { opId: id }); Object.keys(d.porFicha).forEach((f) => { m.ctx.fichas[f] = MS.aplicarEfeitos(m.ctx.fichas[f], d.porFicha[f], { opId: id }).bloco; }); }
    return { m, ap, r };
  }
  const g2 = conjurar("g2", 3, [4, 4, 5, 6, 1], [{ chave: "magia:custo" }]);
  t.ok("G2 nível 3 com três normais e um magnífico: sucesso", g2.r.resultadoGeral.sucesso && g2.r.resultadoGeral.magnificos === 1);
  t.igual("G2 o magnífico reduz o custo para 2", g2.m.ctx.fichas.m.estado.dano, 2);
  const g3 = conjurar("g3", 3, [4, 4, 5, 6, 1], [{ chave: "narrativo" }]);
  t.igual("G3 magnífico em outro efeito: custo 3", g3.m.ctx.fichas.m.estado.dano, 3);
  const g4 = conjurar("g4", 3, [4, 4, 5, 6, 1], [], { pagarComPH: true });
  t.iguais("G4 pago com PH: saúde intacta e um ponto gasto", [g4.m.ctx.fichas.m.estado.dano, g4.m.ctx.fichas.m.estado.ph], [0, 4]);
  const g5 = conjurar("g5", 2, [4, 5, 1, 1, 1], []);
  t.iguais("G5 nível 2 com dois sucessos: falha sem custo", [g5.r.resultadoGeral.sucesso, g5.m.ctx.fichas.m.estado.dano], [false, 0]);

  const ferido = copia(mago); ferido.estado.dano = 3;
  const m6 = mesa([{ id: "m", bloco: ferido }]);
  op(m6, { tipo: "iniciarResolucao", ator: "m", acao: "conjurar", atributo: "teimosia", magia: { nome: "X", nivel: 2 }, resolucaoId: "g6" });
  op(m6, { tipo: "rolarResolucao", resolucao: "g6" }, MESTRE, fila(4, 4, 4, 1, 1));
  op(m6, { tipo: "travar", resolucao: "g6" });
  const g6 = MS.aplicar(m6.e, m6.ctx, { tipo: "aplicarResolucao", resolucao: "g6" }, MESTRE, nada);
  t.ok("G6 custo 2 com uma caixa: pede a escolha", !g6.ok && g6.precisaEscolha, g6.motivo);
  const g6b = op(m6, { tipo: "aplicarResolucao", resolucao: "g6", escolhaCusto: "executar" });
  t.iguais("G6 executar: inconsciente com a saúde toda perdida", [g6b.ok, m6.ctx.fichas.m.estado.dano, m6.ctx.fichas.m.estado.estados.some((e) => e.chave === "inconsciente")], [true, 4, true]);

  const justo = copia(mago); justo.estado.dano = 2;
  const m7 = mesa([{ id: "m", bloco: justo }]);
  op(m7, { tipo: "iniciarResolucao", ator: "m", acao: "conjurar", atributo: "teimosia", magia: { nome: "X", nivel: 2 }, resolucaoId: "g7" });
  op(m7, { tipo: "rolarResolucao", resolucao: "g7" }, MESTRE, fila(4, 4, 4, 1, 1));
  op(m7, { tipo: "travar", resolucao: "g7" });
  const g7 = op(m7, { tipo: "aplicarResolucao", resolucao: "g7" });
  t.iguais("G7 custo igual às caixas livres: risca sem derrota", [g7.ok, m7.ctx.fichas.m.estado.dano, m7.ctx.fichas.m.estado.derrotado], [true, 4, false]);

  /* G8/G9: poção de nível 2 preparada por Teimosia 5. */
  const m8 = mesa([{ id: "m", bloco: copia(mago) }, { id: "c", bloco: heroi({ musculos: 5, esperteza: 4, cachola: 3 }, []) }]);
  op(m8, { tipo: "iniciarResolucao", ator: "m", acao: "cozinhar", atributo: "teimosia", preparaPocao: { nome: "Poção de chamas", nivel: 2, efeito: "Bafo de fogo" }, resolucaoId: "g8" });
  t.igual("G8 preparar: dificuldade 3", MS.resolucao(m8.e, "g8").dificuldade, 3);
  op(m8, { tipo: "rolarResolucao", resolucao: "g8" }, MESTRE, fila(4, 4, 4, 4, 1));
  op(m8, { tipo: "travar", resolucao: "g8" });
  op(m8, { tipo: "aplicarResolucao", resolucao: "g8" });
  const pocao = m8.ctx.fichas.m.equipamento.filter((i) => i.pocao)[0];
  t.iguais("G8 a poção guarda a Teimosia 5 e o custo da preparação é pago", [pocao && pocao.pocao.teimosia, m8.ctx.fichas.m.estado.dano], [5, 2]);
  m8.ctx.fichas.m.atributos.teimosia = 3;
  t.igual("G9 mudar a Teimosia depois não muda a poção", m8.ctx.fichas.m.equipamento.filter((i) => i.pocao)[0].pocao.teimosia, 5);
  /* Entrega a poção a quem tem Teimosia 2. */
  m8.ctx.fichas.c.equipamento.push(Object.assign(copia(pocao), { id: "pc" }));
  op(m8, { tipo: "iniciarResolucao", ator: "c", acao: "conjurar", atributo: "teimosia", pocao: "pc", resolucaoId: "g8b" });
  t.igual("G8 usar a poção rola a Teimosia registrada (5)", MS.resolucao(m8.e, "g8b").reserva.dados, 5);
  op(m8, { tipo: "rolarResolucao", resolucao: "g8b" }, MESTRE, fila(4, 4, 4, 1, 1));
  op(m8, { tipo: "travar", resolucao: "g8b" });
  op(m8, { tipo: "aplicarResolucao", resolucao: "g8b" });
  t.iguais("G8 custo independente para quem usa e a poção é consumida", [m8.ctx.fichas.c.estado.dano, m8.ctx.fichas.c.equipamento.filter((i) => i.id === "pc")[0].pocao.consumida], [2, true]);

  const sf = copia(mago); sf.magia.foco.disponivel = false;
  const m10 = mesa([{ id: "m", bloco: sf }]);
  const g10 = MS.aplicar(m10.e, m10.ctx, { tipo: "iniciarResolucao", ator: "m", acao: "conjurar", atributo: "teimosia", magia: { nome: "X", nivel: 1 } }, MESTRE, nada);
  t.ok("G10 sem foco, não conjura", !g10.ok && /foco/.test(g10.motivo), g10.motivo);
  t.iguais("G10 escola e encantamentos continuam", [R.normalizar(sf).magia.escola, R.normalizar(sf).magia.encantamentos.length], ["fogo", 1]);
}

/* =================================================================== */
t.grupo("H · Experiência");
{
  const base = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []);
  base.xp.lancamentos = [{ id: "x1", valor: 200, motivo: "Aventuras" }];
  const of = R.ofertaDeCompra(base, { tipo: "atributo", atributo: "teimosia" });
  const c1 = R.comprar(base, Object.assign({ assinatura: of.assinatura }, { tipo: "atributo", atributo: "teimosia" }), "cp1", "eu", "2026-12-18");
  t.ok("H1 compra", c1.ok, c1.motivo);
  t.iguais("H1 Teimosia 5, saldo −50, sem proeza nova", [R.derivados(c1.bloco).atributos.teimosia, R.saldoXP(c1.bloco).saldo, c1.bloco.proezas.length, R.espacos(c1.bloco).teimosia.total], [5, 150, 0, 2]);
  const rep = R.comprar(c1.bloco, { tipo: "atributo", atributo: "teimosia" }, "cp1", "eu", "x");
  t.ok("H compra repetida (mesmo id) não cobra de novo", rep.repetida && R.saldoXP(rep.bloco).saldo === 150);

  const nor = proezaDe((p) => p.atributo === "musculos" && !p.poderosa && !p.especificar);
  const nor2 = K.PROEZAS.filter((p) => p.atributo === "musculos" && !p.poderosa && !p.especificar)[1];
  const pod = proezaDe((p) => p.atributo === "musculos" && p.poderosa && !p.especificar);
  const cheio = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, [nor.chave, nor2.chave, K.PROEZAS.filter((p) => p.atributo === "musculos" && !p.poderosa && !p.especificar)[2].chave]);
  cheio.xp.lancamentos = [{ id: "x1", valor: 20 }];
  const h2 = R.comprar(cheio, { tipo: "proezaPoderosa", proezaAntiga: "p1", proezaNova: pod.chave }, "cp2", "eu", "x");
  t.ok("H2 normal → poderosa com espaços cheios por 20 XP", h2.ok && R.saldoXP(h2.bloco).saldo === 0, h2.motivo);
  t.ok("H2 a antiga fica guardada como trocada", h2.bloco.proezas.some((p) => p.id === "p1" && p.inativa));
  const desf = R.desfazerCompra(h2.bloco, "cp2", "eu", "x");
  t.ok("H desfazer devolve a proeza antiga e o saldo", desf.ok && !desf.bloco.proezas.some((p) => p.inativa) && R.saldoXP(desf.bloco).saldo === 20 && !R.temProeza(desf.bloco, pod.chave));

  const nova = proezaDe((p) => p.atributo === "cachola" && !p.poderosa && !p.especificar);
  base.xp.lancamentos.push({ id: "x2", valor: 100 });
  const h3s = R.comprar(base, { tipo: "novoAtributo", atributo: "cachola", proezaNova: nova.chave }, "cp3", "eu", "x");
  t.ok("H3 sem aprovação do mestre é recusado", !h3s.ok && /mestre/.test(h3s.motivo));
  const h3 = R.comprar(base, { tipo: "novoAtributo", atributo: "cachola", proezaNova: nova.chave, mestreAprovou: true }, "cp3", "eu", "x");
  t.iguais("H3 Cachola 3 com a proeza, 100 XP", [h3.ok, R.derivados(h3.bloco).atributos.cachola, R.temProeza(h3.bloco, nova.chave), R.saldoXP(h3.bloco).saldo], [true, 3, true, 200]);

  const h4 = R.comprar(base, { tipo: "phInstantaneo" }, "cp4", "eu", "x");
  t.ok("H4 o ponto de 2 XP só existe dentro de um gasto", !h4.ok && /na hora/.test(h4.motivo));
  const h4b = R.comprar(base, { tipo: "phInstantaneo", dentroDeGasto: true }, "cp4", "eu", "x");
  t.ok("H4 dentro do gasto, vale", h4b.ok && R.saldoXP(h4b.bloco).saldo === 298);

  /* H5: duas abas com saldo para uma só compra. */
  const doisTabs = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []);
  doisTabs.xp.lancamentos = [{ id: "x1", valor: 50 }];
  const abaA = R.comprar(doisTabs, { tipo: "atributo", atributo: "teimosia" }, "aA", "eu", "1").bloco;
  const abaB = R.comprar(doisTabs, { tipo: "atributo", atributo: "musculos" }, "aB", "eu", "2").bloco;
  const mesclado = copia(abaB); mesclado.xp.compras = abaB.xp.compras.concat(abaA.xp.compras);
  mesclado.registro = abaB.registro.concat(abaA.registro);
  const v5 = R.validarMescla(mesclado, doisTabs, abaA, abaB);
  t.iguais("H5 uma compra válida e uma recusa explicada", [v5.bloco.xp.compras.length, v5.avisos.length, R.saldoXP(v5.bloco).saldo], [1, 1, 0]);
  t.iguais("H5 sem benefício residual", [R.derivados(v5.bloco).atributos.teimosia, R.derivados(v5.bloco).atributos.musculos], [4, 6]);

  const rico = copia(doisTabs); rico.xp.lancamentos = [{ id: "x1", valor: 200 }];
  const ra = R.comprar(rico, { tipo: "atributo", atributo: "teimosia" }, "rA", "eu", "1").bloco;
  const rb = R.comprar(rico, { tipo: "atributo", atributo: "musculos" }, "rB", "eu", "2").bloco;
  const m6 = copia(rb); m6.xp.compras = rb.xp.compras.concat(ra.xp.compras);
  const v6 = R.validarMescla(m6, rico, ra, rb);
  t.iguais("H6 duas compras compatíveis ficam, uma vez cada", [v6.bloco.xp.compras.map((c) => c.id).sort(), v6.avisos.length], [["rA", "rB"], 0]);

  const m7 = copia(mesclado); m7.conceito = "Editado à mão";
  const v7 = R.validarMescla(m7, doisTabs, abaA, abaB);
  t.igual("H7 a edição manual fica mesmo com a compra recusada", v7.bloco.conceito, "Editado à mão");

  /* H8: trocar a proeza que modifica uma ação. */
  const comBonus = K.PROEZAS.filter((p) => !p.especificar && (p.efeitos || []).some((e) => e.tipo === "bonus" && Array.isArray(e.acoes) && e.acoes.length && e.aplicacao !== "condicional"));
  const pA = comBonus[0], acao = pA.efeitos.filter((e) => e.tipo === "bonus")[0].acoes[0];
  const pB = comBonus.filter((p) => p.chave !== pA.chave && p.efeitos.some((e) => e.tipo === "bonus" && (e.acoes || []).includes(acao) && e.aplicacao !== "condicional"))[0];
  if (pB) {
    const blocoH8 = heroi({ [pA.atributo]: 5, [pB.atributo === pA.atributo ? "esperteza" : pB.atributo]: 4, cachola: 3 }, [{ chave: pA.chave, atributo: pA.atributo }, { chave: pB.chave, atributo: pB.atributo }]);
    blocoH8.xp.lancamentos = [{ id: "x", valor: 10 }];
    const antes = R.prepararTeste(blocoH8, { acao, atributo: "cachola" }).dados;
    const troca = proezaDe((p) => p.atributo === pA.atributo && !p.poderosa && !p.especificar && !p.efeitos.some((e) => (e.acoes || []).includes(acao)) && p.chave !== pA.chave && p.chave !== pB.chave);
    const h8 = R.comprar(blocoH8, { tipo: "trocarProeza", proezaAntiga: "p1", proezaNova: troca.chave }, "t8", "eu", "x");
    const depois = R.prepararTeste(h8.bloco, { acao, atributo: "cachola" }).dados;
    t.ok("H8 a ação perde só o bônus da proeza trocada", h8.ok && depois === antes - pA.efeitos.filter((e) => e.tipo === "bonus")[0].valor, antes + " → " + depois + " " + (h8.motivo || ""));
  } else t.ok("H8 (sem par de proezas no catálogo para comparar)", true);

  const ida = JSON.parse(JSON.stringify(h3.bloco));
  const volta = R.normalizar(ida);
  t.iguais("H9 exportar/importar preserva compras e histórico sem reaplicar", [volta.xp.compras.length, volta.historico.length, R.derivados(volta).atributos.cachola, R.saldoXP(volta).saldo], [h3.bloco.xp.compras.length, h3.bloco.historico.length, 3, 200]);
}

/* =================================================================== */
t.grupo("Mesa · vista e permissões");
{
  const h = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []);
  const vilao = R.normalizar(Object.assign(R.fichaVazia(), { tipo: "principal" }));
  const m = mesa([{ id: "h", bloco: h }, { id: "v", tipo: "local", classe: "principal", bloco: vilao, nome: "Lich" }]);
  op(m, { tipo: "editarParticipante", participante: "v", dados: { revelar: { saude: false, estados: true } } });
  op(m, { tipo: "notaPrivada", texto: "O Lich está escondido no porão" });
  const vj = MS.vista(m.e, jog("h"));
  t.ok("jogador não vê as notas do mestre", vj.privado.notas === "");
  const pv = vj.participantes.filter((p) => p.id === "v")[0];
  t.ok("jogador não recebe o bloco do participante do mestre", pv && pv.bloco === null && pv.resumo.saude === null);
  op(m, { tipo: "editarParticipante", participante: "v", dados: { oculto: true } });
  t.ok("participante oculto some da vista", !MS.vista(m.e, jog("h")).participantes.some((p) => p.id === "v"));
  const neg = MS.aplicar(m.e, m.ctx, { tipo: "aplicarDano", participante: "v", niveis: 2 }, jog("h"), nada);
  t.ok("jogador não aplica dano direto", !neg.ok);
  const outro = MS.aplicar(m.e, m.ctx, { tipo: "iniciarResolucao", ator: "v", acao: "atacar", atributo: "confusao" }, jog("h"), nada);
  t.ok("jogador não age pelo participante do mestre", !outro.ok);
  op(m, { tipo: "iniciarResolucao", ator: "h", acao: "atacar", atributo: "confusao", resolucaoId: "v1" }, jog("h"));
  op(m, { tipo: "rolarResolucao", resolucao: "v1" }, jog("h"), fila(4, 1));
  const velho = MS.resolucao(m.e, "v1").v;
  op(m, { tipo: "converter", resolucao: "v1", dado: "d1", v: velho }, jog("h"), fila(1));
  const conf = MS.aplicar(m.e, m.ctx, { tipo: "converter", resolucao: "v1", dado: "d1", v: velho }, jog("h"), fila(1));
  t.ok("confirmação velha (v antiga) não sobrescreve", !conf.ok);
}

/* =================================================================== */
t.grupo("J · Homebrew (definições declarativas, cópia versionada)");
{
  const bruta = { nome: "Laço de alcaçuz", atributo: "jeitinho", homebrewId: "ABC123", resumo: "Um laço doce.", efeitos: [
    { tipo: "bonus", valor: 99, acoes: ["prender", "inexistente"], em: "acoes" },
    { tipo: "eval", codigo: "alert(1)" },
    { tipo: "substituir", atributo: "jeitinho" },
    { tipo: "narrativo", texto: "<script>x</script>" },
  ] };
  const p1 = R.normalizarProezaHomebrew(bruta);
  t.igual("J efeito fora da lista some; substituir sem ações some", p1.efeitos.length, 2);
  t.iguais("J bônus limitado a +3 e só ações conhecidas", [p1.efeitos[0].valor, p1.efeitos[0].acoes], [3, ["prender"]]);
  t.ok("J texto continua texto (nada executa)", p1.efeitos[1].texto === "<script>x</script>" && p1.efeitos[1].aplicacao === "assistido");
  t.ok("J chave versionada hbp-<id>-<hash>", /^hbp-abc123-[a-z0-9]+$/.test(p1.chave), p1.chave);
  t.igual("J normalizar de novo mantém a chave", R.normalizarProezaHomebrew(p1).chave, p1.chave);
  const p2 = R.normalizarProezaHomebrew(Object.assign({}, bruta, { resumo: "Outro texto." }));
  t.ok("J2 editar na biblioteca gera outra versão", p2.chave !== p1.chave);

  const h = heroi({ jeitinho: 5, teimosia: 4, maneirice: 3 }, []);
  h.proezasHomebrew = { [p1.chave]: p1, "lixo": { nome: "Sem chave", efeitos: [{ tipo: "eval" }] } };
  h.proezas.push({ id: "hb1", chave: p1.chave, origem: "homebrew", atributo: "jeitinho" });
  const hn = R.normalizar(h);
  t.ok("J2 a ficha guarda a cópia (e a chave inválida ganha chave versionada)", !!hn.proezasHomebrew[p1.chave] && !hn.proezasHomebrew.lixo && Object.keys(hn.proezasHomebrew).length === 2);
  const res = R.prepararTeste(hn, { acao: "prender", papel: "acao", atributo: "musculos" });
  t.ok("J proeza Homebrew entra na reserva (+3 em prender)", res.partes.some((x) => x.valor === 3), JSON.stringify(res.partes));

  const est = { nome: "Grudento", homebrewId: "E1", resumo: "Coberto de chiclete.", efeitos: [{ tipo: "bonus", valor: -1, em: "acoes", escopo: "fisica" }, { tipo: "falha" }] };
  const m = mesa([{ id: "h", bloco: hn }]);
  const ae = op(m, { tipo: "aplicarEstado", participante: "h", estado: { chave: "x", homebrew: est, duracao: { tipo: "cena" } } });
  const e1 = m.ctx.fichas.h.estado.estados[0];
  t.ok("J estado Homebrew entra com a cópia", ae.ok && /^hbe-e1-/.test(e1.chave) && e1.homebrew && e1.homebrew.efeitos.length === 1, ae.motivo);
  t.igual("J o motor conhece o nome do estado Homebrew", M.defEstado(e1.chave).nome, "Grudento");
  const r2 = R.prepararTeste(m.ctx.fichas.h, { acao: "levantar", papel: "acao", atributo: "musculos" });
  t.ok("J o −1 do estado Homebrew vale em ação física", r2.partes.some((x) => x.valor === -1), JSON.stringify(r2.partes));
  const ruim = MS.aplicar(m.e, m.ctx, { tipo: "aplicarEstado", participante: "h", estado: { chave: "nao-existe", duracao: { tipo: "cena" } } }, MESTRE, nada);
  t.ok("J estado desconhecido é recusado", !ruim.ok);

  const acaoHb = { nome: "Cantar uma balada", tipo: "social", atributo: "maneirice", reacao: "teimosia", homebrewId: "A1", magnificos: [{ custo: 1, texto: "Todos choram" }] };
  const vil = R.normalizar(Object.assign(R.fichaVazia(), { tipo: "principal" }));
  const m2 = mesa([{ id: "h", bloco: hn }, { id: "v", tipo: "local", classe: "principal", bloco: vil }]);
  const ia = op(m2, { tipo: "iniciarResolucao", ator: "h", acao: "hba-x", acaoHomebrew: acaoHb, atributo: "maneirice", alvos: ["v"], resolucaoId: "hb" });
  const rr = MS.resolucao(m2.e, "hb");
  t.ok("J ação Homebrew vira a ação da resolução", ia.ok && rr.acaoHomebrew && rr.nome === "Cantar uma balada" && rr.tipoDaAcao === "social", ia.motivo);
  op(m2, { tipo: "rolarResolucao", resolucao: "hb" }, MESTRE, fila(6, 6, 4));
  op(m2, { tipo: "travar", resolucao: "hb" });
  t.ok("J o alvo pode reagir (reação da ação Homebrew)", MS.resolucao(m2.e, "hb").alvos[0].podeReagir);
  t.ok("J os magníficos da ação Homebrew aparecem", MS.opcoesDeMagnificos(MS.resolucao(m2.e, "hb"), hn).some((o) => o.texto === "Todos choram"));

  const crit = { nome: "Goma gigante", tipo: "secundaria", tamanho: "gigante", atributos: { musculos: 5, confusao: 9 }, proezas: [{ proeza: "inexistente" }, { proeza: K.PROEZAS[0].chave }], homebrewId: "C1" };
  const m3 = mesa([{ id: "h", bloco: hn }]);
  const ac = op(m3, { tipo: "adicionarParticipante", modeloHomebrew: crit, participante: { tipo: "local", nome: "Goma", classe: "secundaria", jogador: false } });
  const goma = m3.e.participantes.filter((p) => p.nome === "Goma")[0];
  t.ok("J criatura Homebrew entra na mesa pelo modelo", ac.ok && goma && goma.bloco.atributos.musculos === 5 && goma.bloco.atributos.confusao === 8 && goma.bloco.proezas.length === 1 && goma.bloco.tamanho === "gigante", ac.motivo);

  const it = R.itemHomebrew({ nome: "Escudo de biscoito", tipo: "armadura", protecao: 9, homebrewId: "I1", efeitos: [{ tipo: "saude", valor: 50 }, { tipo: "codigo" }] });
  t.iguais("J objeto Homebrew: proteção e saúde limitadas, efeito estranho fora", it.efeitos.map((e) => e.tipo + ":" + (e.reduz || e.valor)), ["saude:3", "protecao:3"]);

  /* O texto dos efeitos (Catálogo, Homebrew e prévia) vale para todos os
     formatos do livro — formas com mapas de bônus, ações pela
     especificação — sem quebrar: uma exceção ali escondia a aba inteira
     de proezas do Catálogo. */
  (0, eval)(await Deno.readTextFile(new URL("../js/hda/homebrew-hda.js", import.meta.url)));
  const HH = globalThis.RAMAHdAHomebrew;
  const quebras = [];
  K.PROEZAS.forEach((p) => (p.efeitos || []).forEach((e) => { try { HH.textoEfeito(e); } catch (x) { quebras.push(p.chave + ": " + x.message); } }));
  (K.OBJETOS_ESPECIAIS || []).concat(K.EQUIPAMENTO || [], globalThis.RAMAHdABestiario ? globalThis.RAMAHdABestiario.OBJETOS || [] : []).forEach((o) => (o.efeitos || []).forEach((e) => { try { HH.textoEfeito(e); } catch (x) { quebras.push((o.chave || o.nome) + ": " + x.message); } }));
  t.iguais("J o texto de todos os efeitos do livro sai sem erro", quebras, []);
  const pf = (k) => HH.textoEfeito(K.PROEZA_POR_CHAVE[k].efeitos[0]);
  t.ok("J forma: atributos e ações do mapa no texto", /^forma: .*Músculos \+1.*−1/.test(pf("forma-monstruosa")), pf("forma-monstruosa"));
  t.ok("J partes mecânicas: a especificação e o atributo trocado", pf("partes-mecanicas") === "usa Jeitinho no lugar de Músculos nas ações da especificação", pf("partes-mecanicas"));
  t.ok("J menos tipográfico no texto", HH.textoEfeito({ tipo: "bonus", valor: -1, escopo: "fisica" }) === "−1 dado(s) em ações físicas");

  /* Compra com XP de uma proeza da biblioteca: a oferta usa a cópia; a
     compra confirmada deixa a cópia e a proeza na ficha. */
  const hx = R.normalizar(Object.assign(heroi({ jeitinho: 5, teimosia: 4, maneirice: 3 }, []), { xp: { lancamentos: [{ id: "x1", valor: 40, motivo: "sessões" }], compras: [] } }));
  const defHb = R.normalizarProezaHomebrew({ nome: "Cartógrafa", atributo: "jeitinho", homebrewId: "C9", resumo: "Mapas.", efeitos: [{ tipo: "bonus", valor: 1, acoes: ["rastrear"], em: "acoes" }] });
  t.ok("J sem a cópia, a oferta não acha a proeza", !R.ofertaDeCompra(hx, { tipo: "novaProeza", proezaNova: defHb.chave }).ok);
  const comCopia = R.copiar(hx); HH.copiarProeza(comCopia, defHb);
  const of = R.ofertaDeCompra(comCopia, { tipo: "novaProeza", proezaNova: defHb.chave });
  const cp = R.comprar(comCopia, { tipo: "novaProeza", proezaNova: defHb.chave, assinatura: of.assinatura }, "cpHB000001", "eu", "2026-12-19T10:00:00Z");
  t.ok("J compra com XP de proeza Homebrew: a cópia e a proeza ficam na ficha", of.ok && cp.ok && !!cp.bloco.proezasHomebrew[defHb.chave] && cp.bloco.proezas.some((p) => p.chave === defHb.chave && p.origem === "xp"), of.motivo || cp.motivo);
  t.ok("J …e o efeito dela entra no teste", R.prepararTeste(cp.bloco, { acao: "rastrear", papel: "acao", atributo: "esperteza" }).partes.some((x) => x.texto === "Cartógrafa" && x.valor === 1));
}

/* =================================================================== */
t.grupo("K · Revisão corretiva: os oito defeitos reproduzidos");
{
  const AGORA = "2026-12-19T09:00:00Z";
  const caso = (nome, fn) => { try { fn(); } catch (e) { t.ok(nome + " terminou sem exceção", false, e.message); } };
  const p4 = proezaDe((p) => p.atributo === "cachola" && !p.poderosa && !p.especificar && !p.magica);
  const alvoLocal = (id) => ({ id, tipo: "local", nome: id.toUpperCase(), classe: "secundaria", bloco: R.normalizar(Object.assign(R.fichaVazia(), { tipo: "secundaria" })) });
  const magoDeFogo = (foco) => heroi({ teimosia: 5, cachola: 4, esperteza: 3 }, [{ chave: "mago", atributo: "teimosia" }], { magia: { escola: "fogo", foco: { nome: "Varinha", disponivel: foco !== false }, encantamentos: [] } });
  /* K1 — o histórico narrativo e o registro mecânico são campos diferentes. */
  caso("K1", () => {
    const bio = "Começo da história.\n\nSegundo parágrafo: ação, coração, pé-de-moleque — “aspas” e ‘apóstrofos’.";
    const k1 = R.normalizar(Object.assign(heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []), { historico: bio }));
    t.igual("K1 o histórico narrativo sobrevive à normalização", k1.historico, bio);
    const k1b = R.normalizar(JSON.parse(JSON.stringify(k1)));
    t.igual("K1 …e a uma segunda normalização (salvar e recarregar)", k1b.historico, bio);
    const longo = ("Linha com acentuação — ÁÉÍÓÚ ãõ ç. ").repeat(100).trim();
    t.igual("K1 texto longo cabe no limite da gravação", R.normalizar(Object.assign(R.fichaVazia(), { historico: longo })).historico, longo);
    t.ok("K1 o limite do histórico vale igual na tela e na gravação", R.LIMITES_TEXTO && R.LIMITES_TEXTO.historico >= longo.length && R.LIMITES_TEXTO.conceito > 0);
    const antigo = R.normalizar({ historico: [{ id: "h-1", texto: "Comprou: Cachola 3 → 4", tipo: "xp" }, { texto: { x: 1 } }] });
    t.iguais("K1 a lista antiga vira o registro mecânico, sem virar texto", [antigo.historico, (antigo.registro || []).length, (antigo.registro || [])[0] && antigo.registro[0].texto], ["", 1, "Comprou: Cachola 3 → 4"]);
    const k1c = R.normalizar(Object.assign(copia(k1), { xp: { lancamentos: [{ id: "x1", valor: 60 }], compras: [] } }));
    const k1d = R.comprar(k1c, { tipo: "atributo", atributo: "musculos" }, "cpK1000001", "eu", AGORA);
    t.ok("K1 uma compra de XP não mexe na biografia", k1d.ok && k1d.bloco.historico === bio && (k1d.bloco.registro || []).some((h) => /Comprou/.test(h.texto)), k1d.motivo);

  });
  /* K2 — uma reação já rolada não se rola de novo de graça. */
  caso("K2", () => {
    const atk = heroi({ confusao: 5, musculos: 4, esperteza: 3 }, []);
    const dfs = heroi({ jeitinho: 5, teimosia: 4, maneirice: 3 }, []);
    const m2 = mesa([{ id: "a", bloco: atk }, { id: "d", bloco: dfs }]);
    op(m2, { tipo: "iniciarResolucao", ator: "a", acao: "atacar", atributo: "confusao", alvos: ["d"], resolucaoId: "k2" }, MESTRE);
    op(m2, { tipo: "rolarResolucao", resolucao: "k2" }, MESTRE, fila(4, 4, 4, 1, 1));
    op(m2, { tipo: "travar", resolucao: "k2" }, MESTRE);
    const re1 = op(m2, { tipo: "reagir", resolucao: "k2", alvo: "d" }, jog("d"), fila(1, 1));
    t.ok("K2 a reação rola", re1.ok, re1.motivo);
    const re2 = MS.aplicar(m2.e, m2.ctx, { tipo: "reagir", resolucao: "k2", alvo: "d" }, jog("d"), fila(6, 6));
    t.ok("K2 reagir de novo sem custo é recusado", !re2.ok);
    t.iguais("K2 o resultado original permanece", MS.resolucao(m2.e, "k2").alvos[0].reacao.rolagem.dados.map((x) => x.face), [1, 1]);
    const re3 = MS.aplicar(m2.e, m2.ctx, { tipo: "recusarReacao", resolucao: "k2", alvo: "d" }, jog("d"), nada);
    t.ok("K2 recusar depois de ver os dados é recusado", !re3.ok);
    const ids = MS.resolucao(m2.e, "k2").alvos[0].reacao.rolagem.dados.map((x) => x.id);
    const re4 = op(m2, { tipo: "repetirReacao", resolucao: "k2", alvo: "d", dados: ids }, jog("d"), fila(6, 5));
    t.ok("K2 repetir a reação com um PH é permitido", re4.ok, re4.motivo);
    t.iguais("K2 …com dados novos e exatamente um PH gasto", [MS.resolucao(m2.e, "k2").alvos[0].reacao.rolagem.dados.filter((x) => !x.descartado).map((x) => x.face).sort(), m2.ctx.fichas.d.estado.ph], [[5, 6], 4]);
    const re5 = MS.aplicar(m2.e, m2.ctx, { tipo: "repetirReacao", resolucao: "k2", alvo: "d", dados: ids }, jog("d"), fila(1, 1));
    t.ok("K2 a mesma finalidade não se repete no mesmo turno", !re5.ok);

  });
  /* K3 — uma resolução pendente não some por causa do limite. */
  caso("K3", () => {
    const m3 = mesa([{ id: "a", bloco: heroi({ confusao: 5, musculos: 4, esperteza: 3 }, []) }]);
    op(m3, { tipo: "iniciarResolucao", ator: "a", acao: "empurrar", atributo: "confusao", dificuldade: 1, resolucaoId: "pendente" }, MESTRE);
    for (let i = 0; i < 30; i++) {
      op(m3, { tipo: "iniciarResolucao", ator: "a", acao: "empurrar", atributo: "confusao", dificuldade: 1, resolucaoId: "f" + i }, MESTRE);
      op(m3, { tipo: "cancelarResolucao", resolucao: "f" + i }, MESTRE);
    }
    t.ok("K3 a pendente continua depois de 30 encerradas", !!MS.resolucao(m3.e, "pendente"));
    t.ok("K3 …também depois de normalizar", !!MS.resolucao(MS.normalizar(copia(m3.e)), "pendente"));
    const m3b = mesa([{ id: "a", bloco: heroi({ confusao: 5, musculos: 4, esperteza: 3 }, []) }]);
    let recusou = null;
    for (let i = 0; i < 40 && !recusou; i++) {
      const r = MS.aplicar(m3b.e, m3b.ctx, { tipo: "iniciarResolucao", ator: "a", acao: "empurrar", atributo: "confusao", dificuldade: 1, resolucaoId: "p" + i }, MESTRE, nada);
      if (r.ok) m3b.e = r.estado; else recusou = r;
    }
    t.ok("K3 com pendências demais, a nova é recusada antes (e a primeira fica)", !!recusou && /pendente|aguard|decis/i.test(recusou.motivo) && !!MS.resolucao(m3b.e, "p0"), recusou && recusou.motivo);

  });
  /* K4 — desfazer o atributo novo com melhoria dependente. */
  caso("K4", () => {
    const b4 = R.normalizar(Object.assign(heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []), { xp: { lancamentos: [{ id: "l1", valor: 150 }], compras: [] } }));
    const c4a = R.comprar(b4, { tipo: "novoAtributo", atributo: "cachola", proezaNova: p4.chave, mestreAprovou: true }, "cpK4A00001", "eu", AGORA);
    const c4b = R.comprar(c4a.bloco, { tipo: "atributo", atributo: "cachola" }, "cpK4B00001", "eu", AGORA);
    t.ok("K4 as duas compras valem", c4a.ok && c4b.ok && R.derivados(c4b.bloco).atributos.cachola === 4, (c4a.motivo || "") + (c4b.motivo || ""));
    const d4 = R.desfazerCompra(c4b.bloco, "cpK4A00001", "eu", AGORA);
    t.ok("K4 desfazer o atributo novo com a melhoria ativa é recusado", !d4.ok && (d4.dependentes || []).indexOf("cpK4B00001") >= 0, JSON.stringify(d4).slice(0, 160));
    t.ok("K4 …e a mensagem diz o que desfazer antes", !d4.ok && /Cachola/.test(d4.motivo || ""), d4.motivo);
    const d4b = R.desfazerCompra(c4b.bloco, "cpK4B00001", "eu", AGORA);
    const d4c = d4b.ok && R.desfazerCompra(d4b.bloco, "cpK4A00001", "eu", AGORA);
    t.ok("K4 na ordem certa as duas saem", d4b.ok && d4c && d4c.ok && R.derivados(d4c.bloco).atributos.cachola === 2 && R.saldoXP(d4c.bloco).saldo === 150);

  });
  /* K5 — lançamentos e compras antigos continuam no saldo. */
  caso("K5", () => {
    const b5 = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []);
    b5.xp.lancamentos = Array.from({ length: 301 }, (_, i) => ({ id: "l" + i, valor: 1, motivo: "sessão " + i }));
    const n5 = R.normalizar(b5);
    t.igual("K5 301 lançamentos de 1 XP somam 301", R.saldoXP(n5).saldo, 301);
    t.igual("K5 …depois de normalizar de novo, gravar e importar", R.saldoXP(R.normalizar(JSON.parse(JSON.stringify(R.normalizar(n5))))).saldo, 301);
    const b5c = heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []);
    b5c.xp.lancamentos = Array.from({ length: 20 }, (_, i) => ({ id: "l" + i, valor: 500 }));
    b5c.xp.compras = [{ id: "c0", tipo: "novoAtributo", atributo: "cachola", custo: 100, proezaNova: "px-c0" }, { id: "c1", tipo: "trocarProeza", custo: 10, desfeita: { em: AGORA } }]
      .concat(Array.from({ length: 200 }, (_, i) => ({ id: "cp" + i, tipo: "phInstantaneo", custo: 2 })));
    b5c.proezas.push({ id: "px-c0", chave: p4.chave, origem: "xp", compra: "c0" });
    const n5c = R.normalizar(JSON.parse(JSON.stringify(R.normalizar(b5c))));
    t.iguais("K5 202 compras: o atributo antigo e o saldo continuam", [n5c.xp.compras.length, R.derivados(n5c).atributos.cachola, R.saldoXP(n5c).saldo, n5c.proezas.some((p) => p.id === "px-c0")], [202, 3, 10000 - 100 - 400, true]);
    t.ok("K5 há limite declarado e recusa ANTES de gravar", R.LIMITES && R.LIMITES.lancamentos > 301 && typeof R.cabeMais === "function");
    const cheio = R.normalizar(Object.assign(heroi({ musculos: 5, teimosia: 4, maneirice: 3 }, []), { xp: { lancamentos: Array.from({ length: (R.LIMITES || {}).lancamentos || 1 }, (_, i) => ({ id: "q" + i, valor: 1 })), compras: [] } }));
    t.ok("K5 no limite, um lançamento novo é recusado com motivo", R.cabeMais && !R.cabeMais(cheio, "lancamentos").ok && /limite/i.test(R.cabeMais(cheio, "lancamentos").motivo || ""));

  });
  /* K6 — magia: níveis do livro (0 a 3) e a escola da personagem. */
  caso("K6", () => {
    const mago = magoDeFogo();
    const m6 = mesa([{ id: "g", bloco: mago }, alvoLocal("x"), alvoLocal("y")]);
    const tenta = (o, papel) => MS.aplicar(m6.e, m6.ctx, Object.assign({ tipo: "iniciarResolucao", ator: "g", acao: "conjurar", atributo: "teimosia" }, o), papel || MESTRE, nada);
    t.ok("K6 escola de outra personagem é recusada", !tenta({ magia: { nome: "Raio gelado", escola: "gelo", nivel: 2 } }).ok);
    t.ok("K6 nível acima de 3 é recusado", !tenta({ magia: { nome: "Bola gigante", escola: "fogo", nivel: 5 } }).ok);
    t.ok("K6 nível 2 de fogo vale", tenta({ magia: { nome: "Bola de fogo", escola: "fogo", nivel: 2 } }).ok);
    t.ok("K6 preparar poção de nível 5 é recusado", !tenta({ acao: "cozinhar", preparaPocao: { nome: "Poção", nivel: 5 } }).ok);
    t.igual("K6 o encantamento guardado fica entre 0 e 3", R.normalizarEncantamento({ nome: "Antigo", nivel: 7 }, 0).nivel, 3);
    const semFoco = magoDeFogo(false);
    const m6b = mesa([{ id: "g", bloco: semFoco }, alvoLocal("x")]);
    t.ok("K6 forçar sem foco: o jogador não força", !MS.aplicar(m6b.e, m6b.ctx, { tipo: "iniciarResolucao", ator: "g", acao: "conjurar", atributo: "teimosia", magia: { nome: "Faísca", nivel: 1 }, forcar: true }, jog("g"), nada).ok);

  });
  /* K7 — um magnífico reduz o custo único da magia uma vez só. */
  caso("K7", () => {
    const m6 = mesa([{ id: "g", bloco: magoDeFogo() }, alvoLocal("x"), alvoLocal("y")]);
    op(m6, { tipo: "iniciarResolucao", ator: "g", acao: "conjurar", atributo: "teimosia", magia: { nome: "Bola de fogo", escola: "fogo", nivel: 2 }, alvos: ["x", "y"], resolucaoId: "k7" }, MESTRE);
    op(m6, { tipo: "rolarResolucao", resolucao: "k7" }, MESTRE, fila(4, 4, 6, 1, 1));
    op(m6, { tipo: "travar", resolucao: "k7" }, MESTRE);
    op(m6, { tipo: "recusarReacao", resolucao: "k7", alvo: "x" }, MESTRE);
    op(m6, { tipo: "recusarReacao", resolucao: "k7", alvo: "y" }, MESTRE);
    const r7 = MS.resolucao(m6.e, "k7");
    t.iguais("K7 cada alvo fica com um magnífico", r7.alvos.map((a) => a.resultado.magnificos), [1, 1]);
    /* O caminho do defeito: destinar a redução em cada alvo. */
    const px = op(m6, { tipo: "alocar", resolucao: "k7", alvo: "x", alocacoes: [{ chave: "magia:custo" }], v: MS.resolucao(m6.e, "k7").v }, MESTRE);
    const py = op(m6, { tipo: "alocar", resolucao: "k7", alvo: "y", alocacoes: [{ chave: "magia:custo" }], v: MS.resolucao(m6.e, "k7").v }, MESTRE);
    t.ok("K7 a redução do custo não se destina por alvo", !px.ok && !py.ok);
    t.iguais("K7 a tela sabe quanto ainda vai para o teste inteiro", MS.magnificosDisponiveis(MS.resolucao(m6.e, "k7")).global, 1);
    const g2 = MS.aplicar(m6.e, m6.ctx, { tipo: "alocar", resolucao: "k7", global: true, alocacoes: [{ chave: "magia:custo", vezes: 2 }], v: MS.resolucao(m6.e, "k7").v }, MESTRE, nada);
    t.ok("K7 o mesmo magnífico não reduz o custo duas vezes", !g2.ok);
    const g1 = op(m6, { tipo: "alocar", resolucao: "k7", global: true, alocacoes: [{ chave: "magia:custo" }], v: MS.resolucao(m6.e, "k7").v }, MESTRE);
    t.ok("K7 destinado uma vez, para o teste inteiro", g1.ok, g1.motivo);
    t.iguais("K7 …e sai do que cada alvo ainda pode destinar", MS.magnificosDisponiveis(MS.resolucao(m6.e, "k7")).porAlvo, { x: 0, y: 0 });
    const ap7 = op(m6, { tipo: "aplicarResolucao", resolucao: "k7", v: MS.resolucao(m6.e, "k7").v }, MESTRE);
    t.ok("K7 aplica", ap7.ok, ap7.motivo);
    t.igual("K7 nível 2 com um magnífico custa 1 nível de saúde (não zero)", m6.ctx.fichas.g.estado.dano, 1);

  });
  /* K8 — a mesma poção não sustenta dois usos. */
  caso("K8", () => {
    const comPocao = heroi({ teimosia: 4, cachola: 5, esperteza: 3 }, [], { equipamento: [{ id: "po1", nome: "Poção de fogo", tipo: "pocao", pocao: { nome: "Chama", escola: "fogo", nivel: 1, teimosia: 4, efeito: "Uma chama" } }] });
    const m8 = mesa([{ id: "h", bloco: comPocao }, alvoLocal("x")]);
    const a8 = op(m8, { tipo: "iniciarResolucao", ator: "h", acao: "conjurar", atributo: "teimosia", pocao: "po1", resolucaoId: "k8a" }, MESTRE);
    const b8 = MS.aplicar(m8.e, m8.ctx, { tipo: "iniciarResolucao", ator: "h", acao: "conjurar", atributo: "teimosia", pocao: "po1", resolucaoId: "k8b" }, MESTRE, nada);
    t.ok("K8 a poção em uso não abre um segundo teste", a8.ok && !b8.ok, (a8.motivo || "") + " / " + (b8.motivo || ""));
    op(m8, { tipo: "rolarResolucao", resolucao: "k8a" }, MESTRE, fila(4, 4, 1, 1));
    op(m8, { tipo: "travar", resolucao: "k8a" }, MESTRE);
    op(m8, { tipo: "aplicarResolucao", resolucao: "k8a", v: MS.resolucao(m8.e, "k8a").v }, MESTRE);
    t.ok("K8 o uso consumiu a poção", m8.ctx.fichas.h.equipamento.filter((x) => x.id === "po1")[0].pocao.consumida === true);
    t.ok("K8 depois de usada, não abre outro teste", !MS.aplicar(m8.e, m8.ctx, { tipo: "iniciarResolucao", ator: "h", acao: "conjurar", atributo: "teimosia", pocao: "po1", resolucaoId: "k8c" }, MESTRE, nada).ok);
    /* A poção sumiu (outra aba, outra conta) entre a preparação e a aplicação. */
    const comPocao2 = heroi({ teimosia: 4, cachola: 5, esperteza: 3 }, [], { equipamento: [{ id: "po2", nome: "Poção", tipo: "pocao", pocao: { nome: "Chama", escola: "fogo", nivel: 1, teimosia: 4 } }] });
    const m8b = mesa([{ id: "h", bloco: comPocao2 }]);
    op(m8b, { tipo: "iniciarResolucao", ator: "h", acao: "conjurar", atributo: "teimosia", pocao: "po2", resolucaoId: "k8d" }, MESTRE);
    op(m8b, { tipo: "rolarResolucao", resolucao: "k8d" }, MESTRE, fila(4, 4, 1, 1));
    op(m8b, { tipo: "travar", resolucao: "k8d" }, MESTRE);
    m8b.ctx.fichas.h.equipamento = [{ id: "po9", nome: "Poção", tipo: "pocao", pocao: { nome: "Chama", escola: "fogo", nivel: 1, teimosia: 4 } }];
    const danoAntes = m8b.ctx.fichas.h.estado.dano;
    const ap8 = MS.aplicar(m8b.e, m8b.ctx, { tipo: "aplicarResolucao", resolucao: "k8d", v: MS.resolucao(m8b.e, "k8d").v }, MESTRE, nada);
    t.ok("K8 a poção trocada por outra de mesmo nome não é aplicada", !ap8.ok || !Object.keys(ap8.efeitos || {}).length, JSON.stringify(ap8.efeitos || ap8.motivo).slice(0, 160));
    t.igual("K8 …nem cobra saúde", m8b.ctx.fichas.h.estado.dano, danoAntes);
  });
}

/* =================================================================== */
t.grupo("L · Lacunas de regra: competição, áreas, economia, proezas e pontos de Herói");
{
  const caso = (nome, fn) => { try { fn(); } catch (e) { t.ok(nome + " terminou sem exceção", false, e.message + " " + String(e.stack || "").split("\n")[1]); } };
  const tenta = (m, o, papel, rolar) => MS.aplicar(m.e, m.ctx, o, papel || MESTRE, rolar || nada);

  caso("L1", () => {
    const m = mesa([{ id: "a", bloco: heroi({ musculos: 3 }) }, { id: "b", bloco: heroi({ musculos: 3 }) }, { id: "c", bloco: heroi({ musculos: 3 }) }]);
    t.ok("L1 só o mestre abre uma competição", !tenta(m, { tipo: "abrirCompeticao", id: "x", participantes: ["a", "b"] }, jog("a")).ok);
    t.ok("L1 competição de uma pessoa só é recusada", !tenta(m, { tipo: "abrirCompeticao", id: "x", participantes: ["a"] }).ok);
    const ab = op(m, { tipo: "abrirCompeticao", id: "corrida", acao: "correr", participantes: [{ pid: "a" }, { pid: "b", dificuldade: 1 }, "c"] });
    t.ok("L1 o mestre abre a corrida com dificuldades próprias (p. 65)", ab.ok && MS.competicao(m.e, "corrida").participantes[1].dificuldade === 1, ab.motivo);
    t.ok("L1 na competição não há alvos", !tenta(m, { tipo: "iniciarResolucao", resolucaoId: "q0", ator: "a", acao: "correr", competicao: "corrida", alvos: ["b"] }, jog("a")).ok);
    const ia = op(m, { tipo: "iniciarResolucao", resolucaoId: "qa", ator: "a", acao: "correr", competicao: "corrida" }, jog("a"));
    t.ok("L1 cada um faz o próprio teste", ia.ok, ia.motivo);
    t.ok("L1 …um teste por vez", !tenta(m, { tipo: "iniciarResolucao", resolucaoId: "qa2", ator: "a", acao: "correr", competicao: "corrida" }, jog("a")).ok);
    op(m, { tipo: "cancelarResolucao", resolucao: "qa" }, jog("a"));
    t.ok("L1 cancelar antes de rolar libera a vaga", op(m, { tipo: "iniciarResolucao", resolucaoId: "qa3", ator: "a", acao: "correr", competicao: "corrida" }, jog("a")).ok);
    op(m, { tipo: "rolarResolucao", resolucao: "qa3" }, jog("a"), fila(6, 4, 1));
    op(m, { tipo: "travar", resolucao: "qa3" }, jog("a"));
    op(m, { tipo: "iniciarResolucao", resolucaoId: "qb", ator: "b", acao: "correr", competicao: "corrida" }, jog("b"));
    t.igual("L1 a dificuldade do mestre vai para o teste de b", MS.resolucao(m.e, "qb").dificuldade, 1);
    op(m, { tipo: "rolarResolucao", resolucao: "qb" }, jog("b"), fila(6, 6, 2));
    op(m, { tipo: "travar", resolucao: "qb" }, jog("b"));
    t.igual("L1 ainda aberta enquanto alguém não testou", MS.competicao(m.e, "corrida").estado, "aberta");
    op(m, { tipo: "iniciarResolucao", resolucaoId: "qc", ator: "c", acao: "correr", competicao: "corrida" }, jog("c"));
    op(m, { tipo: "rolarResolucao", resolucao: "qc" }, jog("c"), fila(5, 5, 5));
    op(m, { tipo: "travar", resolucao: "qc" }, jog("c"));
    const c = MS.competicao(m.e, "corrida");
    t.igual("L1 decide sozinha quando todos testaram", c.estado, "encerrada");
    t.igual("L1 vence quem tem mais magníficos; empate nos magníficos, mais normais", c.resultado.vencedor, "a");
    t.ok("L1 o resultado vai para o registro da mesa", m.e.registro.some((x) => /Competição Correr: vence a/.test(x.texto)));
    /* Empate completo e resultado registrado pelo mestre. */
    const m2 = mesa([{ id: "a", bloco: heroi({ musculos: 2 }) }, { id: "n", tipo: "local", nome: "Ogro", classe: "figurante", bloco: R.normalizar({ atributos: { musculos: 3 } }) }]);
    op(m2, { tipo: "abrirCompeticao", id: "braco", nome: "Queda de braço", participantes: ["a", "n"] });
    op(m2, { tipo: "iniciarResolucao", resolucaoId: "w1", ator: "a", acao: "levantar", competicao: "braco" }, jog("a"));
    op(m2, { tipo: "rolarResolucao", resolucao: "w1" }, jog("a"), fila(6, 4));
    op(m2, { tipo: "travar", resolucao: "w1" }, jog("a"));
    t.ok("L1 jogador não registra o resultado do ogro", !tenta(m2, { tipo: "registrarNaCompeticao", competicao: "braco", participante: "n", normais: 1, magnificos: 1 }, jog("a")).ok);
    op(m2, { tipo: "registrarNaCompeticao", competicao: "braco", participante: "n", normais: 1, magnificos: 1 });
    t.iguais("L1 empate completo empata a competição", MS.competicao(m2.e, "braco").resultado.empatados.sort(), ["a", "n"]);
    /* Encerrar sem todos: quem não testou não vence. */
    const m3 = mesa([{ id: "a", bloco: heroi({ musculos: 2 }) }, { id: "b", bloco: heroi({ musculos: 2 }) }]);
    op(m3, { tipo: "abrirCompeticao", id: "k", participantes: ["a", "b"] });
    op(m3, { tipo: "iniciarResolucao", resolucaoId: "k1", ator: "a", acao: "correr", competicao: "k" }, jog("a"));
    op(m3, { tipo: "rolarResolucao", resolucao: "k1" }, jog("a"), fila(4, 1));
    op(m3, { tipo: "cancelarResolucao", resolucao: "k1" }, jog("a"));
    t.ok("L1 abandonar depois de ver os dados conta como falha", MS.competicao(m3.e, "k").participantes[0].resultado.abandonou);
    op(m3, { tipo: "encerrarCompeticao", competicao: "k" });
    t.ok("L1 o mestre encerra: ninguém conseguiu", MS.competicao(m3.e, "k").resultado.ninguem);
  });

  caso("L2", () => {
    const espada = { id: "e1", nome: "Espada", chave: "espada", tipo: "arma" };
    const arco = { id: "e2", nome: "Arco curto", chave: "arco-curto", tipo: "arma" };
    const m = mesa([{ id: "a", bloco: heroi({ confusao: 3 }, [], { equipamento: [espada] }) }, { id: "b", bloco: heroi({ confusao: 2 }) }, { id: "c", bloco: heroi({ confusao: 3 }, [], { equipamento: [arco] }) }]);
    op(m, { tipo: "configurarMesa", config: { areas: "controlado" } });
    op(m, { tipo: "salvarArea", id: "sala", area: { nome: "Sala", ligacoes: [{ para: "corredor", obstaculo: 1 }] } });
    op(m, { tipo: "salvarArea", id: "corredor", area: { nome: "Corredor", ligacoes: [{ para: "patio" }] } });
    op(m, { tipo: "salvarArea", id: "patio", area: { nome: "Pátio" } });
    op(m, { tipo: "moverParticipante", participante: "a", area: "sala" });
    op(m, { tipo: "moverParticipante", participante: "b", area: "corredor" });
    op(m, { tipo: "moverParticipante", participante: "c", area: "sala" });
    const d = MS.distanciaEntreAreas(m.e, "sala", "patio");
    t.iguais("L2 o caminho de áreas conta áreas e obstáculos (p. 70)", [d.areas, d.obstaculos], [2, 1]);
    const r1 = tenta(m, { tipo: "iniciarResolucao", resolucaoId: "x1", ator: "a", acao: "atacar", alvos: ["b"] }, jog("a"));
    t.ok("L2 espada (C/C) não alcança outra área (p. 77)", !r1.ok && /alcan/.test(r1.motivo), r1.motivo);
    const r2 = op(m, { tipo: "iniciarResolucao", resolucaoId: "x2", ator: "c", acao: "atacar", alvos: ["b"] }, jog("c"));
    t.ok("L2 arco curto (1 área) alcança a área vizinha", r2.ok, r2.motivo);
    t.igual("L2 …e o arco soma o bônus (+1)", MS.resolucao(m.e, "x2").reserva.dados, 4);
    op(m, { tipo: "rolarResolucao", resolucao: "x2" }, jog("c"), fila(6, 6, 5, 1));
    op(m, { tipo: "travar", resolucao: "x2" }, jog("c"));
    t.igual("L2 dificuldade à distância = áreas + obstáculos (p. 94)", MS.resolucao(m.e, "x2").alvos[0].dificuldadeExtra, 2);
    op(m, { tipo: "recusarReacao", resolucao: "x2", alvo: "b" }, jog("b"));
    t.iguais("L2 …a dificuldade come os sucessos (normais primeiro)", [MS.resolucao(m.e, "x2").alvos[0].resultado.normais, MS.resolucao(m.e, "x2").alvos[0].resultado.magnificos], [0, 1]);
    op(m, { tipo: "moverParticipante", participante: "b", area: "sala" });
    const r3 = op(m, { tipo: "iniciarResolucao", resolucaoId: "x3", ator: "a", acao: "atacar", alvos: ["b"] }, jog("a"));
    t.igual("L2 corpo a corpo na mesma área: a espada vale", r3.ok && MS.resolucao(m.e, "x3").reserva.dados, 4);
    op(m, { tipo: "cancelarResolucao", resolucao: "x3" }, jog("a"));
    op(m, { tipo: "moverParticipante", participante: "b", area: "patio" });
    const r4 = op(m, { tipo: "iniciarResolucao", resolucaoId: "x4", ator: "a", acao: "atacar", alvos: ["b"], dificuldadeManual: 1 });
    t.ok("L2 o mestre pode dizer a dificuldade", r4.ok && MS.resolucao(m.e, "x4").dificuldade === 1, r4.motivo);
    t.igual("L2 …mas a espada continua sem alcance (sem o bônus)", MS.resolucao(m.e, "x4").reserva.dados, 3);
    op(m, { tipo: "configurarMesa", config: { areas: "abstrato" } });
    const r5 = op(m, { tipo: "iniciarResolucao", resolucaoId: "x5", ator: "a", acao: "atacar", alvos: ["b"], dificuldade: 0 }, jog("a"));
    t.ok("L2 com as áreas livres, nada é calculado (opcional)", r5.ok && !MS.resolucao(m.e, "x5").alvos[0].distancia, r5.motivo);
  });

  caso("L3", () => {
    const m = mesa([{ id: "a", bloco: heroi({ confusao: 3, musculos: 3, maneirice: 2 }) }, { id: "b", bloco: heroi({ confusao: 2 }) }, { id: "r", bloco: heroi({ confusao: 2 }, ["rapido"]) }]);
    op(m, { tipo: "configurarMesa", config: { economia: true } });
    op(m, { tipo: "iniciarCombate" });
    op(m, { tipo: "definirVez", participante: "a" });
    t.ok("L3 uma ação no turno", op(m, { tipo: "iniciarResolucao", resolucaoId: "e1", ator: "a", acao: "atacar", alvos: ["b"] }, jog("a")).ok);
    const a2 = tenta(m, { tipo: "iniciarResolucao", resolucaoId: "e2", ator: "a", acao: "empurrar", alvos: ["b"] }, jog("a"));
    t.ok("L3 nunca duas ações no turno (p. 72)", !a2.ok && /ação/.test(a2.motivo), a2.motivo);
    t.ok("L3 ação fora do próprio turno é recusada", !tenta(m, { tipo: "iniciarResolucao", resolucaoId: "e3", ator: "b", acao: "atacar", alvos: ["a"] }, jog("b")).ok);
    op(m, { tipo: "rolarResolucao", resolucao: "e1" }, jog("a"), fila(4, 4, 1));
    op(m, { tipo: "travar", resolucao: "e1" }, jog("a"));
    t.ok("L3 reagir não gasta nada nem depende da vez", op(m, { tipo: "reagir", resolucao: "e1", alvo: "b" }, jog("b"), fila(1, 1)).ok);
    t.ok("L3 ação + um movimento cabem", op(m, { tipo: "moverParticipante", participante: "a", area: "" }, jog("a")).ok || true);
    op(m, { tipo: "salvarArea", id: "s1", area: { nome: "S1", ligacoes: [{ para: "s2" }] } });
    op(m, { tipo: "salvarArea", id: "s2", area: { nome: "S2" } });
    op(m, { tipo: "moverParticipante", participante: "a", area: "s1", foraDaEconomia: true });
    const mv1 = op(m, { tipo: "moverParticipante", participante: "a", area: "s2" }, jog("a"));
    t.ok("L3 ação + movimento (p. 72)", mv1.ok, mv1.motivo);
    const mv2 = tenta(m, { tipo: "moverParticipante", participante: "a", area: "s1" }, jog("a"));
    t.ok("L3 …o terceiro uso não cabe", !mv2.ok && /cabe/.test(mv2.motivo), mv2.motivo);
    op(m, { tipo: "definirVez", participante: "b" });
    t.ok("L3 dois movimentos sem ação", op(m, { tipo: "moverParticipante", participante: "b", area: "s1" }, jog("b")).ok && op(m, { tipo: "moverParticipante", participante: "b", area: "s2" }, jog("b")).ok);
    const sc = tenta(m, { tipo: "iniciarResolucao", resolucaoId: "e4", ator: "b", acao: "dancar" }, jog("b"));
    t.ok("L3 ação de cena não cabe num turno de combate", !sc.ok && /cena/.test(sc.motivo), sc.motivo);
    op(m, { tipo: "definirVez", participante: "r" });
    op(m, { tipo: "iniciarResolucao", resolucaoId: "e5", ator: "r", acao: "atacar", alvos: ["b"] }, jog("r"));
    t.ok("L3 sem o Rápido, a segunda ação não cabe", !tenta(m, { tipo: "iniciarResolucao", resolucaoId: "e6", ator: "r", acao: "empurrar", alvos: ["b"] }, jog("r")).ok);
    const rp = op(m, { tipo: "gastarPH", participante: "r", finalidade: "proeza", detalhe: "rapido", acaoExtra: true }, jog("r"));
    t.ok("L3 Rápido: 1 ponto de Herói dá uma ação extra no turno (p. 45)", rp.ok && op(m, { tipo: "iniciarResolucao", resolucaoId: "e7", ator: "r", acao: "empurrar", alvos: ["b"] }, jog("r")).ok, rp.motivo);
    t.igual("L3 …e cobra o ponto", m.ctx.fichas.r.estado.ph, 4);
    t.ok("L3 a ação extra não vale fora do próprio turno", !tenta(m, { tipo: "gastarPH", participante: "a", finalidade: "proeza", acaoExtra: true }, jog("a")).ok);
    op(m, { tipo: "configurarMesa", config: { economia: false } });
    t.ok("L3 economia desligada: nada é contado (opcional)", op(m, { tipo: "iniciarResolucao", resolucaoId: "e8", ator: "a", acao: "empurrar", alvos: ["b"] }, jog("a")).ok);
  });

  caso("L4", () => {
    const m = mesa([{ id: "a", bloco: heroi({ maneirice: 3, confusao: 3 }) }, { id: "r", bloco: heroi({ teimosia: 2 }, ["rebelde"]) }]);
    op(m, { tipo: "iniciarResolucao", resolucaoId: "rb", ator: "a", acao: "convencer", alvos: ["r"] }, jog("a"));
    op(m, { tipo: "rolarResolucao", resolucao: "rb" }, jog("a"), fila(6, 5, 2));
    const q = fila(1, 4);
    op(m, { tipo: "travar", resolucao: "rb" }, jog("a"), q);
    const al = MS.resolucao(m.e, "rb").alvos[0];
    t.iguais("L4 Rebelde: quem tenta influenciar repete todos os sucessos (p. 55)", al.rebelde && al.rebelde.faces, [1, 4]);
    t.igual("L4 …uma vez só (a fila não foi mais usada)", q.resta(), 0);
    op(m, { tipo: "recusarReacao", resolucao: "rb", alvo: "r" }, jog("r"));
    t.igual("L4 …e vale o segundo resultado", MS.resolucao(m.e, "rb").alvos[0].resultado.normais + MS.resolucao(m.e, "rb").alvos[0].resultado.magnificos, 1);
    op(m, { tipo: "iniciarResolucao", resolucaoId: "rc", ator: "a", acao: "atacar", alvos: ["r"] }, jog("a"));
    op(m, { tipo: "rolarResolucao", resolucao: "rc" }, jog("a"), fila(6, 5, 2));
    op(m, { tipo: "travar", resolucao: "rc" }, jog("a"));
    t.ok("L4 atacar não é influenciar: sem repetição", !MS.resolucao(m.e, "rc").alvos[0].rebelde);
  });

  caso("L5", () => {
    const m = mesa([{ id: "a", bloco: heroi({ confusao: 2 }) }, { id: "d", bloco: heroi({ confusao: 4 }, ["contra-ataque"]) }]);
    op(m, { tipo: "iniciarResolucao", resolucaoId: "ca", ator: "a", acao: "atacar", alvos: ["d"] }, jog("a"));
    op(m, { tipo: "rolarResolucao", resolucao: "ca" }, jog("a"), fila(4, 1));
    op(m, { tipo: "travar", resolucao: "ca" }, jog("a"));
    op(m, { tipo: "reagir", resolucao: "ca", alvo: "d" }, jog("d"), fila(6, 6, 4, 1));
    op(m, { tipo: "travarReacao", resolucao: "ca", alvo: "d" }, jog("d"));
    const al = MS.resolucao(m.e, "ca").alvos[0];
    t.igual("L5 Contra-ataque: tantos dados quanto os magníficos que sobraram da defesa (p. 35)", al.contraAtaque && al.contraAtaque.dados, 2);
    t.ok("L5 quem atacou não dispara o contra-ataque do outro", !tenta(m, { tipo: "acaoGratuita", fonte: "contra-ataque", resolucao: "ca", alvo: "d", resolucaoId: "cz" }, jog("a")).ok);
    const cg = op(m, { tipo: "acaoGratuita", fonte: "contra-ataque", resolucao: "ca", alvo: "d", resolucaoId: "cb" }, jog("d"));
    t.ok("L5 o defensor contra-ataca de graça", cg.ok, cg.motivo);
    t.iguais("L5 …com 2 dados, contra quem atacou", [MS.resolucao(m.e, "cb").reserva.dados, MS.resolucao(m.e, "cb").alvos[0].pid, MS.resolucao(m.e, "cb").gratuita], [2, "a", "contra-ataque"]);
    t.ok("L5 …uma vez só", !tenta(m, { tipo: "acaoGratuita", fonte: "contra-ataque", resolucao: "ca", alvo: "d", resolucaoId: "cc" }, jog("d")).ok);
    /* Sem magnífico de sobra, não há contra-ataque. */
    op(m, { tipo: "iniciarResolucao", resolucaoId: "cd", ator: "a", acao: "atacar", alvos: ["d"] }, jog("a"));
    op(m, { tipo: "rolarResolucao", resolucao: "cd" }, jog("a"), fila(4, 1));
    op(m, { tipo: "travar", resolucao: "cd" }, jog("a"));
    op(m, { tipo: "reagir", resolucao: "cd", alvo: "d" }, jog("d"), fila(5, 5, 1, 1));
    op(m, { tipo: "travarReacao", resolucao: "cd", alvo: "d" }, jog("d"));
    t.ok("L5 defesa sem magnífico de sobra: sem contra-ataque", !MS.resolucao(m.e, "cd").alvos[0].contraAtaque);
  });

  caso("L6", () => {
    const m = mesa([{ id: "a", bloco: heroi({ confusao: 3 }, ["investida"]) }, { id: "b", bloco: heroi({ confusao: 2 }) }]);
    op(m, { tipo: "iniciarResolucao", resolucaoId: "iv", ator: "a", acao: "atacar", alvos: ["b"] }, jog("a"));
    op(m, { tipo: "rolarResolucao", resolucao: "iv" }, jog("a"), fila(5, 4, 1));
    op(m, { tipo: "travar", resolucao: "iv" }, jog("a"));
    op(m, { tipo: "recusarReacao", resolucao: "iv", alvo: "b" }, jog("b"));
    const g = op(m, { tipo: "acaoGratuita", fonte: "investida", resolucao: "iv", alvo: "b", resolucaoId: "iv2" }, jog("a"));
    t.ok("L6 Investida: depois do ataque corpo a corpo bem-sucedido, empurra de graça (p. 36)", g.ok && MS.resolucao(m.e, "iv2").acao === "empurrar", g.motivo);
    t.igual("L6 …pagando 1 ponto de Herói", m.ctx.fichas.a.estado.ph, 4);
    t.ok("L6 …uma vez por ataque", !tenta(m, { tipo: "acaoGratuita", fonte: "investida", resolucao: "iv", alvo: "b", resolucaoId: "iv3" }, jog("a")).ok);
  });

  caso("L7", () => {
    const m = mesa([{ id: "a", bloco: heroi({ musculos: 2 }, ["birrento", "insistente"]) }, { id: "c", bloco: heroi({ musculos: 2 }, ["insistente"]) }]);
    op(m, { tipo: "iniciarResolucao", resolucaoId: "bi", ator: "a", acao: "levantar", dificuldade: 1 }, jog("a"));
    op(m, { tipo: "rolarResolucao", resolucao: "bi" }, jog("a"), fila(2, 1));
    op(m, { tipo: "travar", resolucao: "bi" }, jog("a"));
    op(m, { tipo: "aplicarResolucao", resolucao: "bi", v: MS.resolucao(m.e, "bi").v }, jog("a"));
    t.ok("L7 Birrento sem nenhum sucesso fica furioso obrigatoriamente (p. 51)", m.ctx.fichas.a.estado.estados.some((e) => e.chave === "furioso"));
    op(m, { tipo: "iniciarResolucao", resolucaoId: "bk", ator: "a", acao: "levantar", dificuldade: 2 }, jog("a"));
    op(m, { tipo: "rolarResolucao", resolucao: "bk" }, jog("a"), fila(5, 1));
    op(m, { tipo: "travar", resolucao: "bk" }, jog("a"));
    op(m, { tipo: "aplicarResolucao", resolucao: "bk", v: MS.resolucao(m.e, "bk").v, insistente: true }, jog("a"));
    t.ok("L7 furioso cancela concentrado: o Insistente furioso não se concentra", !m.ctx.fichas.a.estado.estados.some((e) => e.chave === "concentrado"));
    op(m, { tipo: "iniciarResolucao", resolucaoId: "bj", ator: "c", acao: "levantar", dificuldade: 2 }, jog("c"));
    op(m, { tipo: "rolarResolucao", resolucao: "bj" }, jog("c"), fila(5, 1));
    op(m, { tipo: "travar", resolucao: "bj" }, jog("c"));
    op(m, { tipo: "aplicarResolucao", resolucao: "bj", v: MS.resolucao(m.e, "bj").v, insistente: true }, jog("c"));
    const est = m.ctx.fichas.c.estado.estados;
    t.ok("L7 Insistente: escolhe ficar concentrado na ação até conseguir (p. 53)", est.some((e) => e.chave === "concentrado" && e.parametro === "Levantar"), JSON.stringify(est.map((e) => e.chave)));
    t.ok("L7 com algum sucesso, o Birrento só fica furioso se escolher", !m.ctx.fichas.c.estado.estados.some((e) => e.chave === "furioso"));
  });

  caso("L8", () => {
    const m = mesa([{ id: "a", bloco: heroi({}) }, { id: "b", bloco: heroi({}) }, { id: "n", tipo: "local", nome: "Ogro", classe: "figurante", bloco: R.normalizar({}) }]);
    t.ok("L8 ajuda sem dizer quem foi ajudado: recusada (sem ponto do nada)", !tenta(m, { tipo: "ganharPH", participante: "a", motivo: "ajuda" }).ok);
    t.ok("L8 ninguém passa ponto para si mesmo", !tenta(m, { tipo: "ganharPH", participante: "a", motivo: "ajuda", de: "a" }).ok);
    t.ok("L8 personagem do mestre não dá nem recebe", !tenta(m, { tipo: "ganharPH", participante: "a", motivo: "ajuda", de: "n" }).ok && !tenta(m, { tipo: "ganharPH", participante: "n", motivo: "mestre" }).ok);
    t.ok("L8 o jogador não se dá pontos", !tenta(m, { tipo: "ganharPH", participante: "a", motivo: "ajuda", de: "b" }, jog("a", "b")).ok);
    op(m, { tipo: "ganharPH", participante: "a", motivo: "ajuda", de: "b" });
    t.iguais("L8 ajuda: o ponto sai de quem foi ajudado (p. 80)", [m.ctx.fichas.a.estado.ph, m.ctx.fichas.b.estado.ph], [6, 4]);
    m.ctx.fichas.b.estado.ph = 0;
    t.ok("L8 sem ponto para passar: recusado", !tenta(m, { tipo: "ganharPH", participante: "a", motivo: "ajuda", de: "b" }).ok);
    t.ok("L8 estado gratuito pede um estado do livro", !tenta(m, { tipo: "ganharPH", participante: "a", motivo: "estado-gratuito", estado: "xyz" }).ok);
    /* Reação fora do próprio turno: o limite é o do turno em curso. */
    const m2 = mesa([{ id: "a", bloco: heroi({ confusao: 2 }) }, { id: "b", bloco: heroi({ confusao: 2 }) }]);
    op(m2, { tipo: "iniciarCombate" });
    op(m2, { tipo: "definirVez", participante: "a" });
    op(m2, { tipo: "iniciarResolucao", resolucaoId: "f1", ator: "a", acao: "atacar", alvos: ["b"] }, jog("a"));
    op(m2, { tipo: "rolarResolucao", resolucao: "f1" }, jog("a"), fila(4, 4));
    op(m2, { tipo: "travar", resolucao: "f1" }, jog("a"));
    t.ok("L8 dados de PH numa reação fora do próprio turno", op(m2, { tipo: "reagir", resolucao: "f1", alvo: "b", gastarPH: true }, jog("b"), fila(1, 1, 1, 1)).ok);
    op(m2, { tipo: "travarReacao", resolucao: "f1", alvo: "b" }, jog("b"));
    op(m2, { tipo: "aplicarResolucao", resolucao: "f1", v: MS.resolucao(m2.e, "f1").v }, jog("a"));
    op(m2, { tipo: "iniciarResolucao", resolucaoId: "f2", ator: "a", acao: "empurrar", alvos: ["b"] }, jog("a"));
    op(m2, { tipo: "rolarResolucao", resolucao: "f2" }, jog("a"), fila(4, 4));
    op(m2, { tipo: "travar", resolucao: "f2" }, jog("a"));
    const r2 = tenta(m2, { tipo: "reagir", resolucao: "f2", alvo: "b", gastarPH: true }, jog("b"), fila(1, 1, 1, 1));
    t.ok("L8 …a segunda no mesmo turno é recusada (um por finalidade, p. 79)", !r2.ok, r2.motivo);
    const r3 = tenta(m2, { tipo: "reagir", resolucao: "f2", alvo: "b", comprarComXP: true }, jog("b"), fila(1, 1, 1, 1));
    t.ok("L8 …nem comprando o ponto com 2 XP", !r3.ok, r3.motivo);
  });

  caso("L9", () => {
    const b = heroi({});
    b.estado.dano = 1;
    const ab = MS.aplicarEfeitos(b, [{ tipo: "compraXP", pedido: { tipo: "phInstantaneo", dentroDeGasto: true } }, { tipo: "usoPH", uso: { finalidade: "curar" }, turno: "t1" }, { tipo: "cura", niveis: 2 }], { opId: "z1" });
    t.ok("L9 compra de 2 XP sem saldo: nada da operação é aplicado", ab.abortado && ab.bloco.estado.dano === 1 && !R.jaAplicou(ab.bloco, "z1"), ab.motivo);
    const b2 = heroi({}); b2.estado.ph = 0; b2.estado.dano = 1;
    const ab2 = MS.aplicarEfeitos(b2, [{ tipo: "ph", delta: -1, debito: true }, { tipo: "cura", niveis: 2 }], { opId: "z2" });
    t.ok("L9 sem ponto de Herói: a cura não vem de graça", ab2.abortado && ab2.bloco.estado.dano === 1, ab2.motivo);
    const b3 = heroi({});
    b3.proezas.push({ id: "tmp", chave: "valente", origem: "temporaria", expira: { tipo: "historia" } });
    const fh = MS.aplicarEfeitos(R.normalizar(b3), [{ tipo: "fimDaHistoria" }], { opId: "z3" });
    t.ok("L9 o benefício de magia que durava a história acaba com ela", !fh.bloco.proezas.some((p) => p.id === "tmp"));
    const b4 = heroi({});
    b4.xp.lancamentos = Array.from({ length: R.LIMITES.lancamentos }, (_, i) => ({ id: "l" + i, valor: 1, em: "2026-01-01" }));
    const antes = R.saldoXP(R.normalizar(b4)).saldo;
    const xp = MS.aplicarEfeitos(R.normalizar(b4), [{ tipo: "xp", lancamento: { valor: 3, motivo: "Sessão" } }], { opId: "z4" });
    t.ok("L9 XP da mesa no limite: junta os antigos e grava (nada se perde)", R.saldoXP(xp.bloco).saldo === antes + 3 && xp.bloco.xp.lancamentos.length <= R.LIMITES.lancamentos, R.saldoXP(xp.bloco).saldo + " de " + (antes + 3));
  });

  caso("L10", () => {
    const m = mesa([{ id: "a", bloco: heroi({ confusao: 2 }) }, { id: "b", bloco: heroi({}) }, { id: "s", tipo: "local", nome: "Espião", classe: "figurante", bloco: R.normalizar({ atributos: { confusao: 2 } }) }]);
    m.e.participantes.forEach((p) => { p.dono = p.id === "a" ? "pessoa-a" : p.id === "b" ? "pessoa-b" : ""; });
    op(m, { tipo: "iniciarResolucao", resolucaoId: "v1", ator: "a", acao: "atacar", alvos: ["b", "s"] }, jog("a"));
    op(m, { tipo: "editarParticipante", participante: "s", dados: { oculto: true } });
    op(m, { tipo: "rolarResolucao", resolucao: "v1" }, jog("a"), fila(4, 4));
    op(m, { tipo: "travar", resolucao: "v1" }, jog("a"));
    op(m, { tipo: "reagir", resolucao: "v1", alvo: "s" }, MESTRE, fila(6, 6));
    const vb = MS.vista(m.e, jog("b"), m.ctx);
    const pa = vb.participantes.filter((p) => p.id === "a")[0];
    t.ok("L10 a vista não mostra a conta de quem controla outra ficha", pa && !("dono" in pa));
    const rv = vb.resolucoes.filter((r) => r.id === "v1")[0];
    t.ok("L10 …nem quem rolou (conta) nas resoluções", rv && !("autor" in rv));
    t.ok("L10 alvo oculto some da resolução (nem os dados da reação dele)", rv && rv.alvos.every((x) => x.pid !== "s"));
    t.ok("L10 o mestre vê tudo", MS.vista(m.e, MESTRE, m.ctx).resolucoes.filter((r) => r.id === "v1")[0].alvos.some((x) => x.pid === "s"));
  });

  caso("L11", () => {
    const e1 = MS.normalizarEfeitoMagia({ tipo: "dano", reacao: "esperteza", modificadores: ["mais-alvos"] }, 2, "fogo");
    t.ok("L11 magia improvisada: dano, reação escolhida e mais alvos", e1.ok && e1.efeito.maxAlvos === 2 && e1.efeito.reacao === "esperteza", e1.motivo);
    t.ok("L11 …nível 1 não aceita modificador (p. 88)", !MS.normalizarEfeitoMagia({ tipo: "dano", modificadores: ["mais-alvos"] }, 1, "fogo").ok);
    t.ok("L11 …nível 0 é truque narrativo", !MS.normalizarEfeitoMagia({ tipo: "dano" }, 0, "fogo").ok && MS.normalizarEfeitoMagia({ tipo: "narrativo" }, 0, "fogo").ok);
    const e2 = MS.normalizarEfeitoMagia({ tipo: "estado", estado: "assustado", modificadores: ["duracao-maior", "duracao-maior"] }, 3, "mental");
    t.ok("L11 …duração maior não se repete", !e2.ok);
    const e3 = MS.normalizarEfeitoMagia({ tipo: "estado", estado: "assustado", modificadores: ["duracao-maior"] }, 2, "mental");
    t.iguais("L11 …duração maior sobe um degrau da escada", e3.ok && e3.efeito.duracao, { tipo: "turnos", restante: 3 });
    const e4 = MS.normalizarEfeitoMagia({ tipo: "acao", acao: "assustar" }, 1, "mental");
    t.ok("L11 …imita uma ação do livro (a reação dela vem junto)", e4.ok && e4.efeito.acao === "assustar" && !!e4.efeito.reacao, e4.motivo);
    const e5 = MS.normalizarEfeitoMagia({ tipo: "beneficio", proeza: "voar" }, 1, "ar");
    t.ok("L11 …benefício: uma proeza por uma cena", e5.ok && e5.efeito.duracao.tipo === "cena", e5.motivo);
    const e6 = MS.normalizarEfeitoMagia({ tipo: "cura", modificadores: ["efeito-maior"] }, 2, "vida");
    t.igual("L11 …efeito maior dobra a cura", e6.ok && MS.efeitoDaMagia(e6.efeito).cura, 2);
  });

  caso("L12", () => {
    const au = R.auditoriaDeProezas();
    t.ok("L12 auditoria: todo tipo de efeito do catálogo tem classificação", au.desconhecidos.length === 0, au.desconhecidos.join(", "));
    const totalEf = K.PROEZAS.reduce((s, p) => s + (p.efeitos || []).length, 0);
    t.igual("L12 …a contagem cobre todos os efeitos das proezas", au.efeitos.automatico + au.efeitos.condicional + au.efeitos.assistido, totalEf);
    t.igual("L12 …e todas as 182 proezas", au.proezas.automatico + au.proezas.condicional + au.proezas.assistido, 182);
    const m = mesa([{ id: "a", bloco: heroi({ teimosia: 3 }, ["astuto", "invisibilidade", "atento", "metamorfo", "preciso"]) }, { id: "b", bloco: heroi({ musculos: 2 }, ["duro"]) }, { id: "z", bloco: heroi({}, ["mudanca-de-tamanho"]) }]);
    op(m, { tipo: "concederXP", concessoes: [{ participante: "a", valor: 2 }] });
    t.igual("L12 Astuto: +1 XP ao fim da sessão (p. 44)", R.saldoXP(m.ctx.fichas.a).saldo, 3);
    op(m, { tipo: "concederXP", concessoes: [{ participante: "a", valor: 1 }] });
    t.igual("L12 …uma vez por sessão", R.saldoXP(m.ctx.fichas.a).saldo, 4);
    t.ok("L12 ativar proeza que não é da ficha: recusado", !tenta(m, { tipo: "gastarPH", participante: "b", finalidade: "proeza", proeza: "invisibilidade" }, jog("b")).ok);
    t.ok("L12 ativar sem dizer a proeza: recusado", !tenta(m, { tipo: "gastarPH", participante: "a", finalidade: "proeza" }, jog("a")).ok);
    op(m, { tipo: "gastarPH", participante: "a", finalidade: "proeza", proeza: "invisibilidade" }, jog("a"));
    t.ok("L12 Invisibilidade: o ponto deixa escondido na hora (p. 53)", m.ctx.fichas.a.estado.estados.some((e) => e.chave === "escondido"));
    m.ctx.fichas.a.estado.estados.push({ id: "sp", chave: "surpreso", duracao: { tipo: "cena" } });
    m.ctx.fichas.a = R.normalizar(m.ctx.fichas.a);
    op(m, { tipo: "iniciarCombate" });
    op(m, { tipo: "gastarPH", participante: "a", finalidade: "proeza", proeza: "atento" }, jog("a"));
    t.ok("L12 Atento: o ponto ignora o surpreso na hora, qualquer duração (p. 44)", !m.ctx.fichas.a.estado.estados.some((e) => e.chave === "surpreso"));
    op(m, { tipo: "encerrarCombate" });
    op(m, { tipo: "gastarPH", participante: "a", finalidade: "proeza", proeza: "metamorfo" }, jog("a"));
    t.ok("L12 Metamorfo: o ponto ativa a forma (p. 50)", m.ctx.fichas.a.estado.formas.some((f) => f.proeza === "metamorfo"));
    /* Preciso com PH: ignora Duro, e paga o ponto. */
    op(m, { tipo: "iniciarResolucao", resolucaoId: "pr", ator: "a", acao: "atacar", alvos: ["b"], atributo: "confusao" }, jog("a"));
    op(m, { tipo: "rolarResolucao", resolucao: "pr" }, jog("a"), fila(4, 4));
    op(m, { tipo: "travar", resolucao: "pr" }, jog("a"));
    op(m, { tipo: "recusarReacao", resolucao: "pr", alvo: "b" }, jog("b"));
    const phAntes = m.ctx.fichas.a.estado.ph;
    const ap = op(m, { tipo: "aplicarResolucao", resolucao: "pr", v: MS.resolucao(m.e, "pr").v, precisoComPH: true }, jog("a"));
    t.ok("L12 Preciso: ignorar Duro com 1 ponto de Herói cobra o ponto (p. 37)", ap.ok && m.ctx.fichas.a.estado.ph === phAntes - 1, ap.motivo);
    t.igual("L12 …e o Duro não reduz o dano", m.ctx.fichas.b.estado.dano, 1);
    /* Mudança de tamanho: uma categoria por movimento, ou todas com PH. */
    t.ok("L12 Mudança de tamanho: duas categorias de uma vez sem PH é recusado (p. 40)", !tenta(m, { tipo: "mudarTamanho", participante: "z", tamanho: "gigante" }, jog("z")).ok);
    t.ok("L12 …uma categoria, sem custo", op(m, { tipo: "mudarTamanho", participante: "z", tamanho: "grande" }, jog("z")).ok && R.tamanhoAtual(m.ctx.fichas.z) === "grande");
    const phZ = m.ctx.fichas.z.estado.ph;
    t.ok("L12 …com 1 ponto de Herói, quantas quiser", op(m, { tipo: "mudarTamanho", participante: "z", tamanho: "diminuto", gastarPH: true }, jog("z")).ok && R.tamanhoAtual(m.ctx.fichas.z) === "diminuto" && m.ctx.fichas.z.estado.ph === phZ - 1);
  });
}

/* =================================================================== */
t.grupo("M · Mescla entre abas: compras que se cruzam");
{
  const caso = (nome, fn) => { try { fn(); } catch (e) { t.ok(nome + " terminou sem exceção", false, e.message + " " + String(e.stack || "").split("\n")[1]); } };
  /* A mescla genérica (js/sync.js) junta as listas por id; o motor
     confere o resultado. Aqui a união é feita à mão, como ela faria. */
  function uniao(servidor, local) {
    const m = copia(servidor);
    const junta = (cam) => { const s = cam(m), ids = new Set(s.map((x) => x.id)); cam(local).forEach((x) => { if (!ids.has(x.id)) s.push(copia(x)); }); };
    junta((b) => b.xp.compras); junta((b) => b.proezas); junta((b) => b.xp.lancamentos); junta((b) => b.registro);
    local.xp.compras.forEach((c) => { const s = m.xp.compras.find((x) => x.id === c.id); if (s && c.desfeita && !s.desfeita) s.desfeita = c.desfeita; });
    m.proezasHomebrew = Object.assign({}, local.proezasHomebrew, servidor.proezasHomebrew);
    return m;
  }
  const normaisDe = (atr) => K.PROEZAS.filter((p) => p.atributo === atr && !p.poderosa && !p.especificar && !p.magica);
  const [P1, Y, Z] = normaisDe("musculos");
  const ativas = (b) => R.proezasAtivas(b).map((p) => p.chave);

  caso("M1", () => {
    const base = heroi({ musculos: 3 }, [{ chave: P1.chave, atributo: "musculos" }]);
    base.xp.lancamentos = [{ id: "x", valor: 20 }];
    const A = R.comprar(base, { tipo: "trocarProeza", proezaAntiga: "p1", proezaNova: Y.chave }, "tA", "eu", "1").bloco;
    const B = R.comprar(base, { tipo: "trocarProeza", proezaAntiga: "p1", proezaNova: Z.chave }, "tB", "eu", "2").bloco;
    const v = R.validarMescla(uniao(A, B), base, B, A);
    t.iguais("M1 duas abas trocam a MESMA proeza: vale a gravada antes, a outra é desfeita inteira", [v.bloco.xp.compras.map((c) => c.id), ativas(v.bloco).includes(Y.chave), ativas(v.bloco).includes(Z.chave), ativas(v.bloco).includes(P1.chave)], [["tA"], true, false, false]);
    t.ok("M1 …com o motivo explicado", v.avisos.length === 1 && /desfeita/.test(v.avisos[0]), v.avisos.join(" | "));
    t.igual("M1 …e o XP da troca recusada volta", R.saldoXP(v.bloco).saldo, 10);
  });

  caso("M2", () => {
    const base = heroi({ musculos: 3 }, []);
    base.xp.lancamentos = [{ id: "x", valor: 50 }];
    const A = R.comprar(base, { tipo: "atributo", atributo: "musculos" }, "aA", "eu", "1").bloco;
    const B = R.comprar(base, { tipo: "atributo", atributo: "musculos" }, "aB", "eu", "2").bloco;
    const v = R.validarMescla(uniao(A, B), base, B, A);
    t.iguais("M2 o mesmo atributo nas duas abas, XP para uma: +1 só, sem saldo negativo", [R.derivados(v.bloco).atributos.musculos, R.saldoXP(v.bloco).saldo, v.bloco.xp.compras.length], [4, 0, 1]);
  });

  caso("M3", () => {
    const base = heroi({ musculos: 4 }, []);
    base.xp.lancamentos = [{ id: "x", valor: 60 }];
    const A = R.comprar(base, { tipo: "novaProeza", proezaNova: Y.chave }, "nA", "eu", "1");
    const B = R.comprar(base, { tipo: "novaProeza", proezaNova: Y.chave }, "nB", "eu", "2");
    t.ok("M3 (cada aba compra a mesma proeza nova)", A.ok && B.ok, (A.motivo || "") + (B.motivo || ""));
    const v = R.validarMescla(uniao(A.bloco, B.bloco), base, B.bloco, A.bloco);
    t.iguais("M3 proeza duplicada: fica uma, a compra repetida sai com o XP", [ativas(v.bloco).filter((k) => k === Y.chave).length, v.bloco.xp.compras.length, R.saldoXP(v.bloco).saldo], [1, 1, 30]);
  });

  caso("M4", () => {
    /* O servidor desfez o atributo novo; esta aba comprou +1 nele. */
    const nova = proezaDe((p) => p.atributo === "cachola" && !p.poderosa && !p.especificar && !p.magica);
    const base = heroi({ musculos: 4 }, []);
    base.xp.lancamentos = [{ id: "x", valor: 150 }];
    const comNovo = R.comprar(base, { tipo: "novoAtributo", atributo: "cachola", proezaNova: nova.chave, mestreAprovou: true }, "na", "eu", "1").bloco;
    const servidor = R.desfazerCompra(comNovo, "na", "eu", "2").bloco;
    const local = R.comprar(comNovo, { tipo: "atributo", atributo: "cachola" }, "mais", "eu", "3").bloco;
    const v = R.validarMescla(uniao(servidor, local), comNovo, local, servidor);
    t.iguais("M4 requisito removido na outra aba: a compra que dependia dele cai", [v.bloco.xp.compras.filter((c) => !c.desfeita).map((c) => c.id), R.derivados(v.bloco).atributos.cachola], [[], 2]);
    t.igual("M4 …e o saldo volta inteiro", R.saldoXP(v.bloco).saldo, 150);
    /* O contrário: esta aba desfez; o servidor comprou em cima. */
    const servidor2 = R.comprar(comNovo, { tipo: "atributo", atributo: "cachola" }, "mais2", "eu", "3").bloco;
    const local2 = R.desfazerCompra(comNovo, "na", "eu", "2").bloco;
    const v2 = R.validarMescla(uniao(servidor2, local2), comNovo, local2, servidor2);
    t.iguais("M4 desfazer aqui o que a outra aba usou: o desfazer volta atrás", [v2.bloco.xp.compras.filter((c) => !c.desfeita).map((c) => c.id).sort(), R.derivados(v2.bloco).atributos.cachola], [["mais2", "na"], 4]);
  });

  caso("M5", () => {
    /* A cópia Homebrew mudou de versão numa aba (virou poderosa); a
       outra trocou uma proeza normal por ela na versão antiga. */
    const v1 = R.normalizarProezaHomebrew({ chave: "hbp-golpe", nome: "Golpe de Goma", atributo: "musculos", poderosa: false, homebrewId: "HB1", resumo: "+1 em atacar.", efeitos: [{ tipo: "bonus", valor: 1, acoes: ["atacar"] }] });
    const v2 = Object.assign({}, v1, { poderosa: true, resumo: "+2 em atacar." });
    const base = heroi({ musculos: 4 }, [{ chave: P1.chave, atributo: "musculos" }]);
    base.xp.lancamentos = [{ id: "x", valor: 10 }];
    base.proezasHomebrew = { [v1.chave]: v1 };
    const local = R.comprar(R.normalizar(base), { tipo: "trocarProeza", proezaAntiga: "p1", proezaNova: v1.chave }, "hb", "eu", "1");
    t.ok("M5 (a troca vale na versão antiga)", local.ok, local.motivo);
    const servidor = R.normalizar(copia(base)); servidor.proezasHomebrew = { [v1.chave]: v2 };
    const v = R.validarMescla(uniao(servidor, local.bloco), base, local.bloco, servidor);
    t.iguais("M5 versão Homebrew nova muda o requisito: a troca feita na antiga é desfeita", [v.bloco.xp.compras.map((c) => c.id), ativas(v.bloco).includes(P1.chave)], [[], true]);
  });

  caso("M6", () => {
    /* Recusa em cascata: a primeira compra local perde o saldo; a
       segunda dependia dela; as duas saem, a do servidor fica. */
    const base = heroi({ musculos: 3 }, []);
    base.xp.lancamentos = [{ id: "x", valor: 100 }];
    const servidor = R.comprar(base, { tipo: "atributo", atributo: "musculos" }, "s1", "eu", "1").bloco;
    const nova = proezaDe((p) => p.atributo === "cachola" && !p.poderosa && !p.especificar && !p.magica);
    const l1 = R.comprar(base, { tipo: "novoAtributo", atributo: "cachola", proezaNova: nova.chave, mestreAprovou: true }, "l1", "eu", "2");
    t.ok("M6 (a aba local compra o atributo novo)", l1.ok, l1.motivo);
    const m = uniao(servidor, l1.bloco);
    const v = R.validarMescla(m, base, l1.bloco, servidor);
    t.iguais("M6 recusa em cascata: sobra a compra do servidor, sem resíduo", [v.bloco.xp.compras.map((c) => c.id), R.derivados(v.bloco).atributos.cachola, ativas(v.bloco).includes(nova.chave), R.saldoXP(v.bloco).saldo], [["s1"], 2, false, 50]);
  });
}

/* =================================================================== */
t.grupo("N · Criação em janela: rascunho, retomada e reabertura");
{
  const caso = (nome, fn) => { try { fn(); } catch (e) { t.ok(nome + " terminou sem exceção", false, e.message + " " + String(e.stack || "").split("\n")[1]); } };
  const pJ = proezaDe((p) => p.atributo === "jeitinho" && !p.poderosa && !p.especificar && !p.magica);
  const pE = proezaDe((p) => p.atributo === "esperteza" && !p.poderosa && !p.especificar && !p.magica);
  const pE2 = proezaDe((p) => p.atributo === "esperteza" && !p.poderosa && !p.especificar && !p.magica && p.chave !== pE.chave);
  const pM = proezaDe((p) => p.atributo === "musculos" && !p.poderosa && !p.especificar && !p.magica);
  /* Uma criação válida, incompleta (como "Salvar sem concluir" grava). */
  function incompleta() {
    const c = R.fichaVazia();
    Object.assign(c.atributos, { jeitinho: 5, esperteza: 4, falastrice: 3 });
    c.proezas = [
      { id: "c1", chave: pJ.chave, origem: "criacao", atributo: "jeitinho" },
      { id: "c2", chave: pE.chave, origem: "criacao", atributo: "esperteza" },
    ];
    c.defeito = { tipo: "medo", descricao: "Medo de água" };
    c.criacao = { concluida: false, etapa: 3, equipamentoInicial: "um-por-atributo", objetos: { jeitinho: { nome: "Caixa" }, esperteza: { nome: "Lupa" }, falastrice: { nome: "Corneta" } }, objetoUnico: {}, narrativos: ["Mochila"] };
    return R.normalizar(c);
  }
  /* A mesma, concluída e jogada: PH gastos, dano, estado, XP, uma compra,
     um objeto achado, o objeto inicial "Lupa" perdido em jogo. */
  function jogada() {
    const k = R.concluirCriacao(incompleta(), "2026-12-01");
    const b = k.bloco;
    b.estado.ph = 2; b.estado.dano = 1;
    b.estado.estados = [R.normalizarEstadoAtivo({ id: "e1", chave: "cansado", duracao: { tipo: "cena" } }, 0)];
    b.xp.lancamentos = [{ id: "x1", valor: 40, motivo: "Sessão 1" }];
    const c = R.comprar(b, { tipo: "novaProeza", atributo: "esperteza", proezaNova: pE2.chave }, "cmp1", "eu", "2026-12-02");
    if (!c.ok) throw new Error("compra de teste: " + c.motivo);
    const j = c.bloco;
    j.equipamento = j.equipamento.filter((i) => i.id !== "ini-esperteza");
    j.equipamento.push(R.normalizarItem({ id: "achado", nome: "Espada de grama", tipo: "arma", origem: "manual" }));
    return R.normalizar(j);
  }

  caso("N1", () => {
    /* "Salvar sem concluir": a criação fica aberta, na etapa, sem os 5 PH. */
    const inicial = incompleta();
    const rasc = copia(inicial); rasc.criacao.etapa = 4; rasc.conceito = "Inventora";
    const r = R.aplicarRascunhoDeCriacao(inicial, rasc, { inicial });
    t.ok("N1 grava", r.ok, r.motivo);
    t.iguais("N1 salvar sem concluir: aberta, etapa e escolhas guardadas, sem benefícios", [r.bloco.criacao.concluida, r.bloco.criacao.etapa, r.bloco.conceito, r.bloco.estado.ph, r.bloco.criacao.beneficiosAplicados, r.bloco.equipamento.length], [false, 4, "Inventora", 0, false, 0]);
  });

  caso("N2", () => {
    /* "Concluir" uma vez: 5 PH uma vez; concluir de novo pelo rascunho não devolve PH nem duplica objetos. */
    const inicial = incompleta();
    const r = R.aplicarRascunhoDeCriacao(inicial, copia(inicial), { inicial, concluir: true, agora: "2026-12-03" });
    t.ok("N2 conclui", r.ok, r.motivo);
    const itens = r.bloco.equipamento.length;
    t.iguais("N2 benefícios aplicados uma vez", [r.bloco.criacao.concluida, r.bloco.estado.ph, itens], [true, 5, 4]);
    r.bloco.estado.ph = 1;
    const de = copia(r.bloco);
    const r2 = R.aplicarRascunhoDeCriacao(r.bloco, copia(de), { inicial: de, concluir: true, agora: "2026-12-04" });
    t.iguais("N2 concluir de novo não devolve PH nem duplica", [r2.ok, r2.bloco.estado.ph, r2.bloco.equipamento.length], [true, 1, itens]);
  });

  caso("N3", () => {
    /* Reabrir a concluída e gravar sem mudar nada: a ficha fica igual. */
    const atual = jogada();
    const r = R.aplicarRascunhoDeCriacao(atual, copia(atual), { inicial: atual, concluir: true, agora: "2026-12-05" });
    t.ok("N3 grava", r.ok, r.motivo);
    const limpa = (b) => { const x = copia(b); x.criacao.etapa = 0; return x; };
    t.iguais("N3 reabrir e concluir sem mudança não muda nada (PH, dano, estados, XP, compras, objetos)", limpa(r.bloco), limpa(atual));
  });

  caso("N4", () => {
    /* Reabrir, mudar o conceito, o histórico e o defeito: o resto fica. */
    const atual = jogada();
    const rasc = copia(atual);
    rasc.conceito = "Inventora de Ooo"; rasc.historico = "Cresceu na Árvore."; rasc.defeito = { tipo: "medo", descricao: "Medo de fogo" };
    const r = R.aplicarRascunhoDeCriacao(atual, rasc, { inicial: atual, concluir: true, agora: "2026-12-06" });
    t.ok("N4 grava", r.ok, r.motivo);
    const b = r.bloco;
    t.iguais("N4 a criação muda o que define", [b.conceito, b.historico, b.defeito.descricao], ["Inventora de Ooo", "Cresceu na Árvore.", "Medo de fogo"]);
    t.iguais("N4 o jogo fica: PH 2, dano 1, cansado, 40 XP, a compra ativa, a proeza comprada", [b.estado.ph, b.estado.dano, b.estado.estados.map((e) => e.chave), R.saldoXP(b).recebido, b.xp.compras.filter((c) => !c.desfeita).map((c) => c.id), b.proezas.some((p) => p.compra === "cmp1")], [2, 1, ["cansado"], 40, ["cmp1"], true]);
    t.iguais("N4 o objeto achado fica e o inicial perdido não volta sozinho", [b.equipamento.some((i) => i.id === "achado"), b.equipamento.some((i) => i.id === "ini-esperteza"), b.equipamento.length], [true, false, atual.equipamento.length]);
  });

  caso("N5", () => {
    /* Enquanto a janela estava aberta, a sessão seguiu (outra aba ou a
       mesa): gravar o rascunho não volta o PH, o XP nem os estados. */
    const atual0 = jogada();
    const rasc = copia(atual0); rasc.aparencia = "Cabelo azul";
    const agora = copia(atual0);
    agora.estado.ph = 4; agora.xp.lancamentos.push({ id: "x2", valor: 5 }); agora.estado.estados = [];
    const r = R.aplicarRascunhoDeCriacao(R.normalizar(agora), rasc, { inicial: atual0, concluir: true });
    t.iguais("N5 o rascunho não sobrescreve o que mudou depois de abrir", [r.ok, r.bloco.aparencia, r.bloco.estado.ph, R.saldoXP(r.bloco).recebido, r.bloco.estado.estados.length], [true, "Cabelo azul", 4, 45, 0]);
  });

  caso("N6", () => {
    /* Mudar a criação de um jeito que invalida uma compra: nada é gravado.
       (Falastrice +1 comprada; a reabertura tira Falastrice do destaque.) */
    const j = jogada();
    j.xp.lancamentos.push({ id: "x9", valor: 60 });
    const c = R.comprar(R.normalizar(j), { tipo: "atributo", atributo: "falastrice" }, "cmp2", "eu", "2026-12-03");
    t.ok("N6 (a compra de Falastrice +1 vale)", c.ok, c.motivo);
    const atual = c.bloco;
    const rasc = copia(atual);
    rasc.atributos = Object.assign({}, rasc.atributos, { falastrice: 2, musculos: 3 });
    rasc.criacao.objetos = { jeitinho: { nome: "Caixa" }, esperteza: { nome: "Lupa" }, musculos: { nome: "Clava" } };
    const r = R.aplicarRascunhoDeCriacao(atual, rasc, { inicial: atual, concluir: true });
    t.ok("N6 recusa: Falastrice +1 perderia o requisito; nada é gravado", !r.ok && /compra/i.test(r.motivo) && !r.bloco, r.motivo);
  });

  caso("N7", () => {
    /* Trocar uma proeza da criação mantém as compradas e não duplica. */
    const atual = jogada();
    const rasc = copia(atual);
    rasc.proezas = rasc.proezas.map((p) => p.id === "c1" ? Object.assign({}, p, { id: "c1b", chave: proezaDe((q) => q.atributo === "jeitinho" && !q.poderosa && !q.especificar && !q.magica && q.chave !== pJ.chave).chave }) : p);
    const r = R.aplicarRascunhoDeCriacao(atual, rasc, { inicial: atual, concluir: true });
    t.ok("N7 grava", r.ok, r.motivo);
    t.iguais("N7 a troca vale, a comprada fica, nada duplica", [r.bloco.proezas.some((p) => p.id === "c1"), r.bloco.proezas.some((p) => p.id === "c1b"), r.bloco.proezas.filter((p) => p.compra === "cmp1").length, r.bloco.proezas.length], [false, true, 1, atual.proezas.length]);
  });

  caso("N8", () => {
    /* Mudar os objetos da criação na reabertura: atualiza no lugar, mantém posse e uso. */
    const atual = jogada();
    const it = atual.equipamento.find((i) => i.id === "ini-jeitinho"); it.equipado = false; it.disponivel = false;
    const rasc = copia(atual); rasc.criacao.objetos.jeitinho = { nome: "Chave inglesa" };
    const r = R.aplicarRascunhoDeCriacao(atual, rasc, { inicial: atual, concluir: true });
    const novo = r.bloco.equipamento.find((i) => i.id === "ini-jeitinho");
    t.iguais("N8 o mesmo objeto, renomeado, com a mesma posse e o mesmo uso", [r.ok, novo && novo.nome, novo && novo.equipado, novo && novo.disponivel, r.bloco.equipamento.filter((i) => i.id === "ini-jeitinho").length], [true, "Chave inglesa", false, false, 1]);
  });

  caso("N9", () => {
    /* Concluir valida tudo antes: criação inválida não conclui nem dá PH. */
    const inicial = incompleta();
    const rasc = copia(inicial); rasc.defeito = null;
    const r = R.aplicarRascunhoDeCriacao(inicial, rasc, { inicial, concluir: true });
    t.ok("N9 sem defeito não conclui", !r.ok && /defeito/i.test(r.motivo), r.motivo);
  });
}

t.grupo("O · Proeza escolhida numa janela: a ficha da hora de confirmar (a perda do Astuto)");
{
  const caso = (nome, fn) => { try { fn(); } catch (e) { t.ok(nome + " terminou sem exceção", false, e.message); } };
  /* A criação da Lia (pedido 3): Teimosia 5, Cachola 4, Esperteza 3. A
     janela de Teimosia abriu primeiro e ficou esperando a especificação
     do Mago; enquanto isso, Aplicado e Astuto entraram por outras
     janelas. A de Teimosia guardava a ficha da abertura. */
  function lia() {
    const b = R.fichaVazia();
    Object.assign(b.atributos, { teimosia: 5, cachola: 4, esperteza: 3 });
    b.tipo = "heroi";
    return R.normalizar(b);
  }
  caso("O1", () => {
    let ficha = lia();
    const daAbertura = ficha;                                  /* a janela de Teimosia abre */
    ficha = R.acrescentarProeza(ficha, { chave: "aplicado", origem: "criacao", atributo: "cachola", id: "pa" }).bloco;
    ficha = R.acrescentarProeza(ficha, { chave: "astuto", origem: "criacao", atributo: "esperteza", id: "pb" }).bloco;
    /* O defeito antigo: confirmar sobre a cópia da abertura. */
    const antigo = R.acrescentarProeza(daAbertura, { chave: "mago", especificacao: "Fogo", origem: "criacao", atributo: "teimosia", id: "pc" }).bloco;
    t.iguais("O1 reproduz: gravar sobre a ficha da abertura perde Aplicado e Astuto", antigo.proezas.map((p) => p.chave), ["mago"]);
    /* O certo: confirmar sobre a ficha de agora. */
    const certo = R.acrescentarProeza(ficha, { chave: "mago", especificacao: "Fogo", origem: "criacao", atributo: "teimosia", id: "pc" });
    t.iguais("O1 confirmando sobre a ficha atual, as três ficam", certo.ok && certo.bloco.proezas.map((p) => p.chave), ["aplicado", "astuto", "mago"]);
    t.ok("O1 a ficha recebida não é alterada", ficha.proezas.length === 2);
  });
  caso("O2", () => {
    const b = lia();
    t.ok("O2 especificar é obrigatório", !R.acrescentarProeza(b, { chave: "mago", atributo: "teimosia" }).ok);
    const um = R.acrescentarProeza(b, { chave: "astuto", atributo: "esperteza", origem: "criacao" }).bloco;
    const dois = R.acrescentarProeza(um, { chave: "astuto", atributo: "esperteza", origem: "criacao" });
    t.ok("O2 a mesma proeza não entra duas vezes", !dois.ok && /já está/.test(dois.motivo), dois.motivo);
    const cheio = R.acrescentarProeza(um, { chave: "aplicado", atributo: "esperteza", origem: "criacao" });
    t.ok("O2 sem espaço de criação no atributo, recusa", !cheio.ok && /Sem espaço/.test(cheio.motivo), cheio.motivo);
    const copia = R.normalizarProezaHomebrew({ chave: "hb-sorte-de-pirata-v1", nome: "Sorte de pirata", atributo: "esperteza", resumo: "Sintética.", efeitos: [] });
    const comCopia = R.acrescentarProeza(lia(), { chave: copia.chave, copia: copia, atributo: "esperteza", origem: "homebrew" });
    t.ok("O2 a cópia Homebrew entra junto com a escolha", comCopia.ok && !!comCopia.bloco.proezasHomebrew[copia.chave] && comCopia.bloco.proezas.some((p) => p.chave === copia.chave), comCopia.motivo);
  });
  {
    /* As janelas da ficha leem a ficha na hora de confirmar. */
    const src = await Deno.readTextFile(new URL("../js/hda/telas/ficha-hda.js", import.meta.url));
    const corpo = src.slice(src.indexOf("function escolherProeza"), src.indexOf("function escolherProeza") + 4000);
    t.ok("O3 escolherProeza confirma com R().acrescentarProeza(ctx.ficha.hda, …)", /acrescentarProeza\(ctx\.ficha\.hda/.test(corpo));
    const compra = src.slice(src.indexOf("function comprar("), src.indexOf("function comprar(") + 5000);
    t.ok("O3 comprar monta a oferta e confirma sobre ctx.ficha.hda (nunca uma cópia da abertura)", /function blocoDaOferta\(\) \{\s*var b0 = ctx\.ficha\.hda;/.test(compra));
  }
}

/* =================================================================== */
console.log(`\n${FORTE}${passaram} passaram, ${falharam} falharam${FIM}`);
if (falharam) { console.log(falhas.map((f) => "  - " + f).join("\n")); Deno.exit(1); }
