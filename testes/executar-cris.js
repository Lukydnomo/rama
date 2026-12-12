/* =====================================================================
   R.A.M.A. — testes da importação do CRIS (v2.34)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-cris.js

   O conversor (js/importar-cris.js) roda sem DOM, sem rede e sem gravar:
   recebe o retrato que o servidor devolveria e monta a ficha com as
   fábricas e o motor do R.A.M.A. Os casos reais são dois retratos
   públicos guardados em testes/fixtures/cris (Jeff e Gina); mudanças
   posteriores no CRIS não mexem neles. O resto é sintético.

   O retrato do Jeff passa pelo mesmo núcleo do servidor (backend/Cris.gs)
   a partir de um documento Firestore montado aqui — o caminho inteiro,
   menos a rede.
   ===================================================================== */

const ARQUIVOS = [
  "js/config.js", "js/util.js", "js/sistemas.js", "js/dados.js", "js/habilidades.js",
  "js/ordem/catalogo.js", "js/ordem/poderes.js", "js/ordem/opcionais.js", "js/ordem/efeitos.js",
  "js/ordem/condicoes.js", "js/ordem/consumo.js", "js/ordem/inventario.js", "js/ordem/personalizacao.js",
  "js/ordem/aprendizado.js", "js/ordem/progressao.js", "js/ordem/biblioteca.js", "js/ordem/mesa-regras.js", "js/ordem/regras.js",
  "js/ordem/itens-dados.js", "js/ordem/itens.js", "js/ordem/rituais-dados.js", "js/ordem/rituais.js",
  "js/ordem/maldicoes.js", "js/ordem/arquivo2.js", "js/ordem/arquivo3.js", "js/ordem/arquivo4.js", "js/ordem/arquivo5.js", "js/ordem/arquivo6.js", "js/ordem/arquivo7.js", "js/ordem/arquivo9.js", "js/criaturas.js",
  "js/testes-universais.js", "js/ficha.js", "js/validacao.js", "js/importar-cris.js",
];

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };

for (const caminho of ARQUIVOS) {
  const codigo = await Deno.readTextFile(new URL("../" + caminho, import.meta.url));
  try { (0, eval)(codigo); } catch (e) { console.error(`Falhou ao carregar ${caminho}: ${e.message}`); Deno.exit(1); }
}
/* Só o núcleo do servidor: a ação (UrlFetchApp, CacheService) fica de fora. */
(0, eval)((await Deno.readTextFile(new URL("../backend/Cris.gs", import.meta.url))).replace(/function crisDentroDoLimite[\s\S]*$/, "") + "\nglobalThis.RamaCrisCore = RamaCrisCore;");

const ler = async (c) => JSON.parse(await Deno.readTextFile(new URL("./fixtures/cris/" + c, import.meta.url)));

/* ---------- coletor ---------- */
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

const X = globalThis.RAMAImportarCris, F = globalThis.RAMAFicha, R = globalThis.RAMAOrdemRegras, E = globalThis.RAMAOrdemProgressao;
const V = globalThis.RAMAValidacao, H = globalThis.RAMAHabilidades, IT = globalThis.RAMAOrdemItens, RS = globalThis.RAMAOrdemRituais;
const deps = {
  F, R, E, H, ITM: IT, RS, C: globalThis.RAMAOrdemCatalogo, P: globalThis.RAMAOrdemPoderes, U: globalThis.RAMAUtil, V: globalThis.RAMAValidacao,
  catalogoItens: await IT.carregar(), catalogoRituais: await RS.carregar(),
};

function fsValue(v) {
  if (v === null) return { nullValue: null };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fsValue) } };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fsValue(x)])) } };
}
const LINK_JEFF = "https://crisordemparanormal.com/agente/OwH4ajq32U6pYGVlJBHa";
function retratoDe(doc, link) {
  const id = /agente\/([A-Za-z0-9_-]+)/.exec(link)[1];
  const fs = { name: "projects/cris-ordem-paranormal/databases/(default)/documents/characters/" + id, fields: fsValue(doc).mapValue.fields, updateTime: "2026-10-03T00:00:00Z" };
  return JSON.parse(JSON.stringify(globalThis.RamaCrisCore.pacote(fs, link, "2026-10-03T12:00:00Z")));
}
const jeffDoc = await ler("jeff-cris-publico.json");
const esperado = await ler("jeff-esperado.json");
const gina = await ler("gina-retrato.json");
const converter = (retrato, dec) => X.converter(JSON.parse(JSON.stringify(retrato)), dec || {}, deps);
const calcular = (f) => R.calcular(f.ordem, f.inventario);
const estado = (f) => E.estado(f.ordem, { inventario: f.inventario, rituais: f.rituais.itens });
const arma = (f, nome) => f.inventario.itens.find((i) => i.nome === nome);
const efetiva = (f, item) => R.armaEfetiva(f.ordem, f.inventario, item, f.pericias);
function categoria(f, item) {
  const u = R.usoPorCategoria(f.ordem, f.inventario);
  const todos = Object.values(u.categorias).flatMap((c) => c.itens).concat(u.acimaDeIV);
  const reg = todos.find((x) => x.id === item.id);
  return reg ? reg.efetiva : null;
}
const espacos = (f, item) => (R.ocupacaoDoInventario(f.ordem, f.inventario).itens.find((x) => x.id === item.id) || {}).total;
const revisao = (r, chave) => r.pendencias.find((p) => p.chave === chave);
const aviso = (r, codigo) => r.avisos.filter((a) => a.codigo === codigo);

console.log(`${FORTE}R.A.M.A. — importação do CRIS${FIM}`);

/* =====================================================================
   LINK, TEXTO, EXPRESSÕES
   ===================================================================== */
t.grupo("Link");
{
  const v = X.validarLink(LINK_JEFF + "/?aba=2#x");
  t.ok("link público com parâmetros e fragmento: aceito, sem eles", v.ok && v.url === LINK_JEFF);
  t.igual("  o id mantém as maiúsculas", v.documentId, "OwH4ajq32U6pYGVlJBHa");
  ["http://crisordemparanormal.com/agente/abc", "https://crisordemparanormal.com.evil.com/agente/abc", "https://evil.com/agente/abc",
    "https://crisordemparanormal.com/agente/", "https://crisordemparanormal.com/agente/a/b", "https://crisordemparanormal.com/agente/a%2Fb",
    "https://crisordemparanormal.com/campanha/abc", "javascript:alert(1)", "https://crisordemparanormal.com/agente/" + "a".repeat(129), "", null].forEach((l) => {
    t.ok("recusado: " + String(l).slice(0, 70), !X.validarLink(l).ok);
  });
  t.ok("servidor sem a ação: a mensagem diz o que atualizar", /Cris\.gs/.test(X.mensagemDeErro({ ok: false, erro: "acao_desconhecida" })));
  t.ok("ficha privada: mensagem própria", /pública/.test(X.mensagemDeErro({ ok: false, erro: "cris_nao_publica" })));
  t.ok("erro sem código conhecido: mensagem genérica, sem exceção", typeof X.mensagemDeErro(null) === "string");
}

t.grupo("Texto seguro (HTML vira texto, nada é executado)");
{
  const s = X.textoSeguro('<p>Um <b>dois</b></p><script>alert(1)</script><ul><li>a</li><li>b</li></ul><img src=x onerror=alert(1)>&lt;tag&gt; &amp; &#65;');
  t.ok("sem tag nenhuma", !/[<>]/.test(s.replace("<tag>", "")));
  t.ok("o conteúdo de script some", !/alert/.test(s));
  t.ok("parágrafos e listas viram linhas", /Um dois\n\n/.test(s) && /• a\n• b/.test(s));
  t.ok("entidades decodificadas", /<tag> & A/.test(s));
  t.igual("limite respeitado", X.textoSeguro("x".repeat(50), 10).length, 10);
}

t.grupo("Expressões de dano (analisador restrito, sem eval)");
{
  const e = X.analisarExpressao("2d4 + 1d8 + 2");
  t.ok("2d4+1d8+2: dois dados e uma constante", e.ok && e.termos.length === 3 && e.termos[2].valor === 2);
  ["1d6*2", "eval(1)", "1d6+(2)", "2d", "d20", "1d0", "1d6+abc", "1".repeat(300)].forEach((x) => t.ok("recusada: " + x.slice(0, 20), !X.analisarExpressao(x).ok));
  t.ok("dado subtraído é reconhecido como negativo", X.analisarExpressao("2d6-1d4").termos[1].negativo === true);
}

/* =====================================================================
   JEFF (caso obrigatório)
   ===================================================================== */
const retratoJeff = retratoDe(jeffDoc, LINK_JEFF);
const rJ = converter(retratoJeff);
const fJ = rJ.ficha, oJ = fJ.ordem, cJ = calcular(fJ);

t.grupo("Jeff · identidade, progressão e atributos");
t.ok("converte sem erro", rJ.ok && !rJ.bloqueado);
t.igual("classe Combatente", oJ.classe, "combatente");
t.igual("origem Vítima", oJ.origem, "vitima");
t.igual("NEX 40%", oJ.nex, esperado.nex);
t.iguais("FOR 3 AGI 2 INT 1 PRE 2 VIG 2", [oJ.atributos.for, oJ.atributos.agi, oJ.atributos.int, oJ.atributos.pre, oJ.atributos.vig], [3, 2, 1, 2, 2]);
t.ok("Jogando sem Sanidade ligada (isPdOn)", oJ.opcionais.semSanidade === true && !oJ.opcionais.nexExperiencia);
t.igual("trilha: Aniquilador sugerida, para confirmar", (revisao(rJ, "trilha") || {}).padrao, "aniquilador");
t.ok("  a sugestão cita as habilidades que a sustentam", /A Favorita/.test((revisao(rJ, "trilha") || {}).texto || ""));
t.ok("marco de importação registrado", oJ.importacao && oJ.importacao.marco.nex === 40 && oJ.importacao.marco.modo === "nex");

t.grupo("Jeff · recursos e defesas");
t.iguais("PV 1/64", [oJ.recursos.pv, cJ.pv.total], [1, 64]);
t.iguais("PD 1/43", [oJ.recursos.pd, cJ.pd.total], [1, 43]);
t.iguais("PE 32/32 preservado", [oJ.recursos.pe, cJ.pe.total], [32, 32]);
t.iguais("SAN 41/41 preservada", [oJ.recursos.san, cJ.san.total], [41, 41]);
t.iguais("Defesa 17, bloqueio 10, esquiva 27", [cJ.defesa.total, cJ.bloqueio.total, cJ.esquiva.total], [17, 10, 27]);
t.iguais("deslocamento 9, capacidade 15, limite de PE 8", [cJ.deslocamento.total, cJ.carga.limite, cJ.limitePe.total], [9, 15, 8]);
t.igual("nenhum ajuste de recurso foi preciso", oJ.ajustes.length, 0);

t.grupo("Jeff · perícias");
t.iguais("veteranas: Fortitude, Luta, Reflexos", ["fortitude", "luta", "reflexos"].map((k) => oJ.pericias[k]), ["veterano", "veterano", "veterano"]);
t.iguais("treinadas: Crime, Intimidação, Vontade", ["crime", "intimidacao", "vontade"].map((k) => oJ.pericias[k]), ["treinado", "treinado", "treinado"]);
t.iguais("Intuição e Religião com Presença", [R.atributoDaPericia(oJ, "intuicao"), R.atributoDaPericia(oJ, "religiao")], ["pre", "pre"]);
t.ok("o treino não é somado duas vezes (Luta = +10)", R.bonusDePericia(oJ, "luta", fJ.inventario).total === 10);

t.grupo("Jeff · itens e ataque");
const faca = arma(fJ, "Faca");
const efFaca = efetiva(fJ, faca);
t.igual("3 itens no inventário", fJ.inventario.itens.length, 3);
t.igual("a Faca não é duplicada pelo ataque", fJ.inventario.itens.filter((i) => i.tipo === "arma").length, 1);
t.igual("Faca vem do catálogo", faca.origemCatalogoId, "op.arma.faca");
t.iguais("5 modificações reconhecidas", (faca.ordem.modificacoes || []).map((m) => m.nome), esperado.faca.modificacoes);
t.iguais("margem 17, ×2", [efFaca.margem, efFaca.multiplicador], [17, 2]);
t.igual("atributo do dano: Força", faca.ordem.arma.atributoDano, "for");
const rolFaca = rJ.itens.find((i) => i.nome === "Faca").rolagens;
t.igual("dano normal 2d4+1d8+5", rolFaca.normal, esperado.faca.danoNormalRama);
t.igual("crítico no R.A.M.A. 4d4+2d8+5", rolFaca.criticoRama, esperado.faca.danoCriticoRama);
t.igual("  o do CRIS fica registrado: 4d4+2d8+7", rolFaca.criticoCris, esperado.faca.danoCriticoCris);
t.ok("  a diferença de crítico aparece na revisão", !!revisao(rJ, "critico:item:item-1") && oJ.importacao.criticos.length === 1);
t.ok("Lancinante: 1d8 de Sangue que multiplica no crítico", faca.danoExtra === "1d8" && faca.ordem.arma.extraMultiplica === true);
t.ok("Golpe Pesado: +1 dado como ajuste com motivo", faca.ordem.ajustesImportados.dadosDano === 1 && /Golpe Pesado/.test(faca.ordem.ajustesImportados.motivo));
t.igual("categoria IV (observada), 1 espaço", categoria(fJ, faca), 4);
t.igual("  espaços", espacos(fJ, faca), 1);
t.ok("  sem a Favorita confirmada, a redução é ajuste com motivo", faca.ordem.ajustesImportados.categoria === -2 && /favorita/.test(faca.ordem.ajustesImportados.motivo));
const moletom = arma(fJ, "Moletom - Proteção Leve");
t.ok("Moletom: Proteção Leve do catálogo, em uso", moletom.origemCatalogoId === "op.protecao.leve" && moletom.ordem.emUso === true);
t.iguais("  Defesa +5, categoria III, 2 espaços, Sádica", [R.defesaDaProtecao(moletom).total, categoria(fJ, moletom), espacos(fJ, moletom), moletom.ordem.modificacoes.map((m) => m.nome).join()], [5, 3, 2, "Sádica"]);
const dedo = arma(fJ, "Dedo Decepado (Sangue Fervente)");
t.iguais("Dedo: categoria II, 1 espaço, guardado", [categoria(fJ, dedo), espacos(fJ, dedo), dedo.ordem.equipadoNaOrigem], [2, 1, false]);
t.ok("  procedência de Sangue Fervente vai para a revisão", (revisao(rJ, "procedencia:poder-6") || {}).padrao === "ficha");

t.grupo("Jeff · progressão sem história inventada");
const estJ = estado(fJ);
t.igual("nenhuma pendência no NEX importado", estJ.pendencias.length, 0);
t.ok("as etapas até NEX 40% são histórico indisponível", estJ.historicoImportado.length >= 4 && estJ.historicoImportado.every((h) => h.degrau <= 8));
t.igual("nenhum registro de escolha inventado", (oJ.escolhas.registros || oJ.escolhas || []).length, 0);
t.ok("sem favorita inventada", !(oJ.escolhas.registros || oJ.escolhas || []).some((x) => x.etapa === "b.aFavorita"));
t.ok("Ataque Especial e Cicatrizes Psicológicas vêm das regras, sem duplicar", oJ.importacao.aquisicoes.filter((a) => a.representacao === "regras").length === 3);
t.igual("7 poderes observados", oJ.importacao.aquisicoes.length, esperado.poderesObservados);
t.ok("Transcender não é inferido", !estJ.adquiridos.some((a) => a.chave === "transcender"));
t.igual("o NEX não desce abaixo do marco", R.minimoDoMarco(oJ).nex, 40);

t.grupo("Jeff · decisões");
{
  const r = converter(retratoJeff, { favorita: "item:item-1" });
  const f = arma(r.ficha, "Faca");
  t.igual("Favorita confirmada: categoria IV pela regra", categoria(r.ficha, f), 4);
  t.ok("  sem ajuste de categoria", !("categoria" in (f.ordem.ajustesImportados || {})));
  t.ok("  A Favorita registrada com a Faca", (r.ficha.ordem.escolhas.registros || r.ficha.ordem.escolhas).some((x) => x.etapa === "b.aFavorita" && x.opcoes.itens[0] === f.id));
  const semTrilha = converter(retratoJeff, { trilha: "" });
  t.ok("sem trilha: a progressão pede a trilha", estado(semTrilha.ficha).pendencias.some((p) => p.id === "d2.trilha"));
  const lixo = converter(retratoJeff, { trilha: "naoexiste", favorita: "item:999" });
  t.ok("decisão inválida é ignorada (fica a sugestão)", lixo.ficha.ordem.trilha === "aniquilador" && categoria(lixo.ficha, arma(lixo.ficha, "Faca")) === 4);
}

t.grupo("Jeff · contas vivas (nada de valor final como base)");
{
  const f = JSON.parse(JSON.stringify(fJ));
  const fa = arma(f, "Faca");
  const antes = efetiva(f, fa);
  fa.ordem.modificacoes = fa.ordem.modificacoes.filter((m) => m.nome !== "Cruel");
  t.igual("tirar Cruel tira 2 do dano", efetiva(f, fa).extra.total, antes.extra.total - 2);
  fa.ordem.modificacoes = fa.ordem.modificacoes.filter((m) => m.nome !== "Predadora");
  t.igual("tirar Predadora devolve a margem da faca (19)", efetiva(f, fa).margem, 19);
  f.ordem.atributos.for = 4;
  t.igual("FOR 4: o dano acompanha", efetiva(f, fa).extra.total, antes.extra.total - 2 + 1);
  const dupla = F.normalizarFicha(JSON.parse(JSON.stringify(F.normalizarFicha(JSON.parse(JSON.stringify(fJ))))));
  const c2 = calcular(dupla);
  t.iguais("normalizar de novo não muda a conta", [c2.pv.total, c2.defesa.total, efetiva(dupla, arma(dupla, "Faca")).dano], [64, 17, efFaca.dano]);
  const de2 = converter(retratoJeff);
  t.iguais("converter de novo dá o mesmo resumo", de2.resumo, rJ.resumo);
}

t.grupo("Jeff · evolução acima do marco");
{
  const f = JSON.parse(JSON.stringify(fJ));
  f.ordem.nex = 45;
  const o = R.normalizar(f.ordem);
  const est = E.estado(o, { inventario: f.inventario, rituais: [] });
  t.ok("NEX 45%: só as etapas novas pedem escolha", est.pendencias.length > 0 && est.pendencias.every((p) => (p.vaga ? p.vaga.degrau : p.degrau || 9) >= 9));
  t.ok("  nenhuma etapa histórica volta a pedir", !est.pendencias.some((p) => /^d[2-8]\./.test(p.id)));
  t.ok("  PV sobe com o NEX", R.calcular(o, f.inventario).pv.total > 64);
}

t.grupo("Jeff · exportar e importar sem perder vínculos");
{
  const f = JSON.parse(JSON.stringify(converter(retratoJeff, { favorita: "item:item-1" }).ficha));
  const agi = f.atributos.find((a) => a.sigla === "AGI");
  const luta = f.pericias.find((p) => /^Luta/.test(p.nome));
  luta.atributoId = agi.id;
  arma(f, "Faca").periciaId = luta.id;
  const pacote = V.exportar("personagem", f);
  const texto = JSON.stringify(pacote);
  t.ok("o arquivo não leva ids nem dados de conta", !/"id":/.test(texto) && !/ownerId|hashSenha|token"/.test(texto));
  const imp = V.importado(JSON.parse(texto));
  t.ok("importa pelo caminho de sempre", imp.ok && imp.tipo === "personagem");
  const g = imp.dados;
  const luta2 = g.pericias.find((p) => /^Luta/.test(p.nome));
  t.igual("a perícia da ficha principal continua em AGI (não volta para FOR)", g.atributos.find((a) => a.id === luta2.atributoId).sigla, "AGI");
  t.ok("todas as perícias mantêm o atributo", g.pericias.every((p, i) => g.atributos.find((a) => a.id === p.atributoId).sigla === f.atributos.find((a) => a.id === f.pericias[i].atributoId).sigla));
  t.igual("o item continua ligado à perícia", arma(g, "Faca").periciaId, luta2.id);
  t.ok("a Favorita aponta para a Faca nova", (g.ordem.escolhas.registros || g.ordem.escolhas).some((x) => x.etapa === "b.aFavorita" && x.opcoes.itens[0] === arma(g, "Faca").id));
  t.igual("  e a categoria continua IV pela regra", categoria(g, arma(g, "Faca")), 4);
  t.ok("o marco e os ajustes atravessam", g.ordem.importacao && g.ordem.importacao.aquisicoes.length === 7 && arma(g, "Faca").ordem.ajustesImportados.dadosDano === 1);
  const cg = calcular(g);
  t.iguais("as contas batem depois da volta", [cg.pv.total, cg.defesa.total, cg.esquiva.total], [64, 17, 27]);
  t.igual("nenhum aviso num arquivo novo", (imp.avisos || []).length, 0);
  const velho = JSON.parse(texto.replace(/"#ref:[a-z]+:\d+"/g, '"00000000-0000-0000-0000-00000000dead"'));
  const impV = V.importado(velho);
  const lutaV = impV.dados.pericias.find((p) => /^Luta/.test(p.nome));
  t.ok("arquivo antigo: importa", impV.ok);
  t.igual("  a perícia volta ao atributo padrão dela, não ao primeiro", impV.dados.atributos.find((a) => a.id === lutaV.atributoId).sigla, "FOR");
  t.ok("  e a prévia avisa o que não deu para reconstruir", impV.avisos.some((a) => /versão anterior/.test(a)) && impV.avisos.some((a) => /Faca/.test(a)));
  t.ok("  vínculo sem destino não aponta para a primeira coisa da lista", arma(impV.dados, "Faca").periciaId === null || arma(impV.dados, "Faca").periciaId === undefined);
}

/* =====================================================================
   GINA (segundo caso real)
   ===================================================================== */
const rG = converter(gina);
const fG = rG.ficha, oG = fG.ordem, cG = calcular(fG), estG = estado(fG);

t.grupo("Gina · identidade, recursos e defesas");
t.ok("converte sem erro", rG.ok);
t.iguais("Ocultista, Cultista Arrependido, NEX 65%", [oG.classe, oG.origem, oG.nex], ["ocultista", "cultistaarrependido", 65]);
t.iguais("FOR 2 AGI 2 INT 4 PRE 3 VIG 1", [oG.atributos.for, oG.atributos.agi, oG.atributos.int, oG.atributos.pre, oG.atributos.vig], [2, 2, 4, 3, 1]);
t.iguais("PV 75/75, PE 104/104, SAN 80/80", [oG.recursos.pv, cG.pv.total, oG.recursos.pe, cG.pe.total, oG.recursos.san, cG.san.total], [75, 75, 104, 104, 80, 80]);
t.ok("PD desligada; o valor guardado (109) fica", !oG.opcionais.semSanidade && oG.recursos.pd === 109 && oG.importacao.observacoes.some((x) => /PD no CRIS: 109\/109/.test(x)));
t.ok("SAN: a metade de Traços do Outro Lado vai para a revisão, mantendo 80", (revisao(rG, "maximo:san") || {}).valor === "cris");
t.iguais("Defesa 17, bloqueio 10, esquiva 32", [cG.defesa.total, cG.bloqueio.total, cG.esquiva.total], [17, 10, 32]);
t.iguais("11 itens, 14 poderes, 19 rituais", [fG.inventario.itens.length, oG.importacao.aquisicoes.length, fG.rituais.itens.length], [11, 14, 19]);

t.grupo("Gina · trilha e poderes");
t.igual("trilha sugerida: Lâmina Paranormal", oG.trilha, "laminaparanormal");
t.ok("habilidades da Lâmina vêm das regras", ["laminaMaldita", "gladiadorParanormal", "conjuracaoMarcial"].every((k) => oG.importacao.aquisicoes.some((a) => a.chave === k && a.representacao === "regras")));
const saber = oG.importacao.aquisicoes.find((a) => a.chave === "saberAmpliado");
t.ok("Saber Ampliado entra sem inferir uma segunda trilha (provável Versatilidade)", saber && saber.representacao === "importada" && oG.trilha === "laminaparanormal" && /Versatilidade/.test(saber.procedencia));
t.ok("Expansão de Conhecimento não abre vaga nem duplica", !estG.pendencias.some((p) => /outraClasse|poderClasse/.test(p.id)) && estG.adquiridos.filter((a) => a.chave === "expansaoDeConhecimento").length === 1);
t.ok("Golpe Pesado: provável Expansão de Conhecimento", /Expansão de Conhecimento/.test(oG.importacao.aquisicoes.find((a) => a.chave === "golpePesado").procedencia));
t.ok("Sangue de Ferro: procedência vs. Dedo Decepado na revisão", revisao(rG, "procedencia:ce4d4548-c4bf-4f7b-9523-2ba79a670859") !== undefined);
t.igual("  sem benefício duplo: um Sangue de Ferro só", estG.adquiridos.filter((a) => a.chave === "sangueDeFerro").length, 1);
{
  const r = converter(gina, { "procedencia:ce4d4548-c4bf-4f7b-9523-2ba79a670859": "item" });
  const est = estado(r.ficha);
  t.ok("  vindo do item: sem efeito fora dele", !est.adquiridos.some((a) => a.chave === "sangueDeFerro") && r.ficha.ordem.importacao.aquisicoes.find((a) => a.chave === "sangueDeFerro").representacao === "item");
  t.igual("  e o PV observado (75) entra como ajuste revisado", calcular(r.ficha).pv.total, 75);
}
t.ok("Sensitivo: o R.A.M.A. soma e o CRIS não — revisão, seguindo o R.A.M.A.", (revisao(rG, "pericias:automaticas") || {}).valor === "rama" && R.bonusDePericia(oG, "diplomacia", fG.inventario).total === 10);

t.grupo("Gina · itens");
const soco = arma(fG, "Soco (Soqueira)");
t.ok("ataque ligado à soqueira configura a arma (Ocultismo, Intelecto)", soco.tipo === "arma" && soco.ordem.pericia === "ocultismo" && soco.ordem.arma.atributoDano === "int");
t.ok("  Lancinante: 1d8 que multiplica", soco.danoExtra === "1d8" && soco.ordem.arma.extraMultiplica === true);
t.ok("  dano adicional (4d8, 2d6) descrito, sem rolagem automática", /4d8 Sangue; 2d6 Sangue/.test(soco.descricao) && aviso(rG, "dano_adicional").length === 1);
t.igual("  dano normal 2d4+1d8+5", rG.itens.find((i) => i.nome === "Soco (Soqueira)").rolagens.normal, "2d4+1d8+5");
t.ok("  maldições opostas mantidas como no CRIS, com aviso", aviso(rG, "mod_fora_da_regra").length === 2);
const vest = arma(fG, "Vestimenta (+5 Ocultismo, +1 Força, +2 Vontade)");
t.ok("bônus no NOME do item não viram efeito", vest.origemCatalogoId === "op.geral.vestimenta" && !R.bonusDePericia(oG, "ocultismo", fG.inventario).parcelas.some((p) => /Vestimenta/.test(p.rotulo)));
t.igual("  Ocultismo fica no total do CRIS (+15) por ajuste com motivo", R.bonusDePericia(oG, "ocultismo", fG.inventario).total, 15);
t.igual("  Força continua 2", R.atributo(oG, "for"), 2);
t.ok("item personalizado entra com valores observados", arma(fG, "Componentes Ritualísticos de Sangue, Morte e Conhecimento").categoria === "Importado do CRIS");
t.ok("Defesa +5: bônus extra com o motivo (maldição Defesa do Sigilo, sem automação)", oG.bonusExtra.defesa === 5 && /Sigilos de Kian/.test(rG.comparacao.find((c) => c.campo === "Defesa").motivo));

t.grupo("Gina · rituais");
const amal = fG.rituais.itens.find((x) => x.nome === "Amaldiçoar Arma");
t.ok("Amaldiçoar Arma: elemento “Varia” vai para a revisão", amal.elemento === "Varia" && revisao(rG, "ritual-elemento:d09bc291-e493-4f51-bb93-b37e4ee90200") !== undefined);
{
  const r = converter(gina, { "ritual-elemento:d09bc291-e493-4f51-bb93-b37e4ee90200": "sangue" });
  t.igual("  com a escolha, o elemento é Sangue", r.ficha.rituais.itens.find((x) => x.nome === "Amaldiçoar Arma").ordem.elemento, "sangue");
}
const pert = fG.rituais.itens.find((x) => x.nome === "Perturbação");
t.ok("ritual do catálogo com versões, custo e descrição", pert.origemCatalogoId && pert.versoes.length >= 3 && pert.ordem.custo === 1 && pert.descricao.length > 20);
t.ok("círculos e elementos variados", new Set(fG.rituais.itens.map((x) => x.circulo)).size >= 3 && new Set(fG.rituais.itens.map((x) => x.elemento)).size >= 5);
const barganha = fG.rituais.itens.find((x) => x.nome === "Barganha Insana");
t.ok("Barganha Insana (no catálogo desde a v2.41) casa com a entrada do livro básico, sem HTML", barganha && barganha.origemCatalogoId === "op.ritual.barganha-insana" && barganha.ordem.circulo === 3 && !/[<>]/.test(barganha.descricao));
t.ok("rituais importados são conhecidos (histórico indisponível), sem regranjear concessões", Object.values(estG.rituais.porRitual).filter((x) => x.importado).length === 19 && estG.rituais.concessoes.length === 0 && estG.rituais.semAquisicao.length === 0);
{
  const f = JSON.parse(JSON.stringify(fG));
  f.ordem.nex = 70;
  const est = E.estado(R.normalizar(f.ordem), { inventario: f.inventario, rituais: f.rituais.itens });
  t.iguais("NEX 70%: só o que a etapa nova dá", est.pendencias.map((p) => p.id).sort(), ["afinidade", "d14.grauTreinamento", "d14.ritualClasse"]);
}
{
  const imp = V.importado(JSON.parse(JSON.stringify(V.exportar("personagem", fG))));
  const est = estado(imp.dados);
  t.ok("exportar e importar: os 19 rituais seguem conhecidos", imp.ok && Object.values(est.rituais.porRitual).filter((x) => x.importado).length === 19);
  t.iguais("  e os recursos batem", [calcular(imp.dados).pv.total, calcular(imp.dados).san.total], [75, 80]);
}

/* =====================================================================
   CASOS SINTÉTICOS
   ===================================================================== */
const LINK_S = "https://crisordemparanormal.com/agente/Sintetico_1";
function sintetico(mais) {
  const base = {
    name: "Agente Sintético", player: "", className: "Especialista", backgroundName: "Acadêmico", nex: "10%", nexString: "10%",
    isNexLevelOn: false, isPdOn: false, isSobrevivendoAoHorror: false, private: false,
    attributes: { str: 1, dex: 2, int: 3, pre: 1, con: 1 },
    currentPv: 0, maxPv: 0, currentPe: 0, maxPe: 0, currentSan: 0, maxSan: 0, currentPd: 0, maxPd: 0,
    skills: [], powers: [], inventory: [], attacks: [], rituals: [], description: {},
  };
  return retratoDe(Object.assign(base, mais || {}), LINK_S);
}

t.grupo("Sintéticos · bordas");
{
  const r = converter(sintetico());
  t.ok("listas vazias e zeros: converte", r.ok);
  t.iguais("  PV atual zero é zero (não descanso)", [r.ficha.ordem.recursos.pv, r.ficha.ordem.recursos.pe], [0, 0]);
  t.ok("  máximos zerados vão para a revisão, sem chute", !!revisao(r, "maximo:pv"));
  const semCampos = sintetico(); delete semCampos.ficha.skills; delete semCampos.ficha.powers; delete semCampos.ficha.inventory; delete semCampos.ficha.rituals; delete semCampos.ficha.attacks;
  t.ok("campos ausentes: converte com listas vazias", converter(semCampos).ok);
  const priv = sintetico(); priv.ficha.private = true;
  t.ok("retrato privado é bloqueado", !converter(priv).ok && converter(priv).avisos[0].codigo === "cris_nao_publica");
  const outro = sintetico(); outro.adaptador = "outro-v9";
  t.ok("adaptador desconhecido é bloqueado", !converter(outro).ok);
  const troca = sintetico(); troca.fonte.documentId = "Outro";
  t.ok("fonte que não bate com o link é bloqueada", !converter(troca).ok);
  t.ok("sem catálogos: erro claro, sem exceção", !X.converter(sintetico(), {}, { F }).ok);
}
{
  const r = converter(sintetico({ nex: "99%", nexString: "35%" }));
  t.igual("NEX 99%", r.ficha.ordem.nex, 99);
  t.ok("  nexString diferente não manda no NEX", r.ficha.ordem.importacao.observacoes.some((x) => /nexString/.test(x)));
  const n = converter(sintetico({ isNexLevelOn: true, nex: "7", nexString: "35%" }));
  t.iguais("NEX & Experiência: nível 7, exposição 35% (nível não é porcentagem)", [n.ficha.ordem.nivel, n.ficha.ordem.nex, n.ficha.ordem.opcionais.nexExperiencia], [7, 35, true]);
  t.igual("  o marco é por nível", n.ficha.ordem.importacao.marco.modo, "nivel");
  const n2 = converter(sintetico({ isNexLevelOn: true, nex: "4", nexString: "" }));
  t.ok("  sem a exposição: revisão pede o NEX", !!revisao(n2, "exposicao"));
  const sah = converter(sintetico({ isSobrevivendoAoHorror: true }));
  t.iguais("conteúdo do SaH não liga regra opcional", Object.keys(sah.ficha.ordem.opcionais).filter((k) => sah.ficha.ordem.opcionais[k]), []);
  const pd = converter(sintetico({ isPdOn: true, maxPd: 10, currentPd: 3 }));
  t.ok("PD ligada: Jogando sem Sanidade", pd.ficha.ordem.opcionais.semSanidade === true && pd.ficha.ordem.recursos.pd === 3);
}
{
  const s = converter(sintetico({ className: "Sobrevivente", nex: "0%" }));
  t.ok("Sobrevivente: estágio pedido na revisão, marco por estágio", !!revisao(s, "estagio") && s.ficha.ordem.importacao.marco.modo === "estagio");
  const m = converter(sintetico({ className: "Mundano", nex: "0%" }));
  t.ok("Mundano: converte em NEX 0%", m.ok && m.ficha.ordem.nex === 0);
  const c = converter(sintetico({ className: "Combatente", nex: "5%" }));
  t.ok("Combatente em NEX 5%: sem trilha a decidir", c.ok && !revisao(c, "trilha"));
  const desconhecida = converter(sintetico({ className: "Bardo" }));
  t.ok("classe fora do catálogo: revisão escolhe", !!revisao(desconhecida, "classe"));
  const origem = converter(sintetico({ backgroundName: "Origem Inventada" }));
  t.ok("origem fora do catálogo: revisão, nome guardado como texto", !!revisao(origem, "origem") && origem.preservadosComoTexto.some((p) => p.texto === "Origem Inventada"));
}
{
  const r = converter(sintetico({
    inventory: [{ id: "a1", name: "Machadinha Lendária", itemType: "weapon", damage: "1d6", criticalRange: 20, criticalMult: 3, type: "Corpo a Corpo", handling: "Leve", proficiencie: "Armas Simples", slots: "1", category: "I", equipped: true, mods: [] }],
    attacks: [
      { id: "x1", itemId: "a1", name: "Golpe", damage: "1d6+1d4+1d8+3", criticalRange: 20, criticalMult: 3, skillUsed: "Luta", damageAttribute: "Força", damageType: "Corte", aditionalDamage: [] },
      { id: "x2", itemId: "a1", name: "Arremesso", damage: "1d6", criticalRange: 20, criticalMult: 3, skillUsed: "Pontaria", damageAttribute: "Agilidade", damageType: "Corte", aditionalDamage: [] },
      { id: "x3", itemId: "fantasma", name: "Mordida", damage: "1d6*2", criticalRange: 20, criticalMult: 2, skillUsed: "Luta", damageAttribute: "", damageType: "Perfuração", aditionalDamage: [] },
    ],
    powers: [{ id: "p1", name: "Dom Inventado", description: "<p>Faz algo <script>alert(1)</script>bom.</p>" }],
    description: { history: "<p>Linha 1</p><p>Linha 2</p>" },
  }));
  const it = arma(r.ficha, "Machadinha Lendária");
  t.ok("arma personalizada: valores observados, x3", r.ok && it && it.multiplicador === 3 && it.ordem.pericia === "luta");
  t.ok("  dois ataques na mesma arma: o segundo fica descrito", /Arremesso/.test(it.descricao) && aviso(r, "varios_ataques").length === 1);
  t.ok("  dano com três parcelas: o excedente fica descrito", aviso(r, "dano_composto").length === 1);
  const orfao = r.ficha.inventario.itens.find((i) => /Ataque: Mordida/.test(i.nome));
  t.ok("ataque sem item: arma de 0 espaço identificada", orfao && orfao.ordem.espacos === 0 && aviso(r, "ataque_sem_item").length === 1);
  t.ok("  expressão fora do formato: preservada com limitação", aviso(r, "expressao_nao_suportada").length === 1 && /1d6\*2/.test(orfao.descricao));
  const habs = H.todasAsHabilidades(r.ficha.habilidades);
  t.ok("poder personalizado vira habilidade de texto na pasta Importado do CRIS", habs.some((h) => h.nome === "Dom Inventado" && !/script|alert|</.test(h.texto)));
  const notas = r.ficha.anotacoes.pastas.find((p) => p.nome === "Importado do CRIS");
  t.ok("descrição em anotações, como texto puro", notas && notas.notas.some((n) => n.titulo === "História" && n.conteudo === "Linha 1\n\nLinha 2"));
  t.ok("a nota de origem guarda o link e não sincroniza", notas.notas[0].conteudo.includes(LINK_S) && /não sincronizam/.test(notas.notas[0].conteudo));
  t.ok("nada do documento bruto do CRIS fica na ficha", !JSON.stringify(r.ficha).includes("\"skills\""));
}

/* =====================================================================
   MEKO — ficha do CRIS refeita à mão no R.A.M.A. (v2.34.3)
   Os valores-alvo saem da ficha manual: o que a importação monta tem de
   dar a mesma conta, pelos mesmos motivos.
   ===================================================================== */
const meko = await ler("meko-retrato.json");
const rM = converter(meko);
const fM = rM.ficha, oM = fM.ordem, cM = calcular(fM);
const aqM = (nome) => oM.importacao.aquisicoes.find((a) => a.nomeOriginal === nome);
t.grupo("Meko · contra a ficha refeita à mão");
t.iguais("Especialista T.I., Atirador de Elite, nível 10 · exposição 50%", [oM.classe, oM.origem, oM.trilha, oM.nivel, oM.nex], ["especialista", "ti", "atirador", 10, 50]);
t.iguais("PV 53, PE 54, SAN 52 (como na manual)", [cM.pv.total, cM.pe.total, cM.san.total], [53, 54, 52]);
t.ok("  o +4 de PE vem de Coincidências Inexplicáveis (AGI), não de ajuste", !oM.ajustes.some((a) => a.alvo === "pe") && cM.pe.parcelas.some((x) => /Coincid/i.test(x.rotulo) && x.valor === 4));
t.iguais("Defesa 24, bloqueio 15, esquiva 34, deslocamento 9, limite de PE 10", [cM.defesa.total, cM.bloqueio.total, cM.esquiva.total, cM.deslocamento.total, cM.limitePe.total], [24, 15, 34, 9, 10]);
t.ok("alterações de exposição reconhecidas (Arrepios na Espinha e Coincidências Inexplicáveis)", aqM("NEX 25% - Arrepios na Espinha").chave === "alteracao25" && aqM("NEX 35% - Coincidências Inexplicáveis").chave === "alteracao35");
t.iguais("  Coincidências: AGI e Atletismo, inferidos dos números do CRIS", aqM("NEX 35% - Coincidências Inexplicáveis").opcoes, { atributo: "agi", penalidade: "atletismo" });
t.ok("  Atletismo 0 pela penalidade, sem ajuste avulso", R.bonusDePericia(oM, "atletismo", fM.inventario).total === 0 && !oM.ajustes.some((a) => a.alvo === "pericia:atletismo"));
t.ok("  Arrepios: a perícia penalizada fica para a revisão (o CRIS não deixa inferir)", (rM.pendencias.find((p) => /Arrepios/.test(p.rotulo)) || {}).valor === "");
t.igual("  Ocultismo 14 = veterano 10 + Arrepios 2 + 2 do CRIS", R.bonusDePericia(oM, "ocultismo", fM.inventario).total, 14);
{
  const chave = rM.pendencias.find((p) => /Arrepios/.test(p.rotulo)).chave;
  const r2 = converter(meko, { [chave]: "intimidacao" });
  const conta = R.bonusDePericia(r2.ficha.ordem, "intimidacao", r2.ficha.inventario);
  t.ok("  escolhendo Intimidação: −5 + Sensitivo 5 + 2, como na manual", conta.total === 2 && conta.parcelas.some((x) => /Arrepios/i.test(x.rotulo) && x.valor === -5) && r2.ficha.ordem.ajustes.some((a) => a.alvo === "pericia:intimidacao" && a.valor === 2));
}
t.ok("Combater com Duas Armas e Ataque de Oportunidade: poderes de outra classe", aqM("Combater com Duas Armas").chave === "combaterComDuasArmas" && /Especialista Diletante/.test(aqM("Ataque de Oportunidade").procedencia));
t.ok("Paramédico: provável Versatilidade", /Versatilidade/.test(aqM("NEX 10% - Paramédico").procedencia));
t.ok("“Balas Curtas (Explosiva)”: a modificação do nome é aplicada", (arma(fM, "Balas Curtas (Explosiva)").ordem.modificacoes || []).some((m) => m.nome === "Explosiva") && aviso(rM, "mod_do_nome").length === 2);
t.iguais("Revólver 3d6 19/x3; Fuzil 3d8 19/x3", [efetiva(fM, arma(fM, "Revólver")).dano, efetiva(fM, arma(fM, "Revólver")).margem, efetiva(fM, arma(fM, "Fuzil de Caça")).dano, efetiva(fM, arma(fM, "Fuzil de Caça")).multiplicador], ["3d6", 19, "3d8", 3]);
t.ok("Capturar Momento do catálogo (Arquivos Secretos 2)", fM.rituais.itens[0].origemCatalogoId === "as2.ritual.capturar-momento");
t.igual("13 itens, um por linha do CRIS", fM.inventario.itens.length, 13);

t.grupo("Conferência da ficha criada");
for (const [nome, r] of [["Jeff", rJ], ["Gina", rG], ["Meko", rM]]) {
  t.ok(nome + ": todos os valores conferidos, na ficha e depois de exportar e importar, sem divergência",
    r.conferencia.divergente === 0 && r.conferencia.arquivo === true && r.conferencia.total >= 100,
    JSON.stringify(r.conferencia) + " " + r.comparacao.filter((l) => l.situacao === "divergente").map((l) => l.campo + ": " + l.problema).join("; "));
}
t.ok("cada linha tem grupo, situação e valor final", rG.comparacao.every((l) => l.grupo && l.situacao && "final" in l && !("ler" in l)));
t.ok("grupos cobertos: identidade, atributos, recursos, defesas, perícias, itens, ataques, rituais, poderes e contagens",
  ["Identidade", "Atributos", "Recursos", "Defesas", "Perícias", "Itens", "Ataques", "Rituais", "Poderes", "Contagens"].every((g) => rG.comparacao.some((l) => l.grupo === g)));
t.ok("perícia conferida por grau e atributo, além do total", rJ.comparacao.some((l) => l.campo === "Intuição · grau e atributo" && l.final === "Destreinado · PRE"));
t.ok("ataque conferido por dano, crítico, perícia e teste", ["· dano", "· margem e multiplicador", "· perícia e atributo do dano", "· bônus no teste"].every((suf) => rJ.comparacao.some((l) => l.campo === "Ataque Faca " + suf)));
{
  const exagero = converter(sintetico({ bonusDefense: 400 }));
  const linhaDef = exagero.comparacao.find((l) => l.campo === "Defesa");
  t.ok("a conferência pega o que não fecha (bônus de Defesa acima do limite do R.A.M.A.)", linhaDef.situacao === "divergente" && aviso(exagero, "conferencia_divergente").length === 1);
  const mil = converter(sintetico({ className: "Combatente", nex: "5%", attacks: [{ id: "z", name: "Piada", damage: "1d4", criticalRange: 1, criticalMult: 999, skillUsed: "Luta", damageAttribute: "Força", aditionalDamage: [] }] }));
  t.ok("crítico ×999: fica ×10, com aviso, sem divergência", mil.conferencia.divergente === 0 && aviso(mil, "critico_fora_do_limite").length === 1 &&
    efetiva(mil.ficha, mil.ficha.inventario.itens.find((i) => /Piada/.test(i.nome))).multiplicador === 10);
}

t.grupo("Sintéticos · formatos vistos em fichas reais do CRIS (v2.34.1)");
{
  const n = converter(sintetico({ className: "Ocultista", isNexLevelOn: true, nex: "55%", nexString: "55%" }));
  t.iguais("NEX & Experiência com o progresso em porcentagem: 55% é nível 11, exposição 55%", [n.ok, n.ficha.ordem.nivel, n.ficha.ordem.nex], [true, 11, 55]);
  const n99 = converter(sintetico({ className: "Ocultista", isNexLevelOn: true, nex: "99%", nexString: "100%" }));
  t.iguais("  99% é nível 20; exposição 100% vira 99%", [n99.ok, n99.ficha.ordem.nivel, n99.ficha.ordem.nex], [true, 20, 99]);

  const carga = sintetico({ attributes: { str: 1, dex: 2, int: 3, pre: 1, con: 1 }, currentLoad: 4, maxLoad: 5, block: 0, evade: 0,
    inventory: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ id: "c" + i, name: "Lanterna Tática", itemType: "misc", slots: "1", category: "0", equipped: false, mods: [] })) });
  const rc = converter(carga);
  t.ok("sobrecarga só no R.A.M.A.: decisão “carga”, padrão manter o CRIS", (revisao(rc, "carga") || {}).valor === "cris");
  t.ok("  com o ajuste, a ficha não fica sobrecarregada", !calcular(rc.ficha).carga.sobrecarregado && rc.ficha.ordem.ajustes.some((a) => a.alvo === "capacidade"));
  const rr = converter(carga, { carga: "rama" });
  const cr = calcular(rr.ficha);
  t.ok("  seguindo o R.A.M.A.: sobrecarregada, e a penalidade não é desfeita por ajuste", cr.carga.sobrecarregado && cr.defesa.total === 10 + 2 - 5 && !rr.ficha.ordem.ajustes.some((a) => /^pericia:/.test(a.alvo) || a.alvo === "deslocamento"));

  const temp = converter(sintetico({ className: "Combatente", nex: "5%", currentPv: 50, maxPv: 0 }), { "maximo:pv": "rama" });
  t.ok("máximo pela regra e PV atual acima dele: fica no máximo, com observação", temp.ficha.ordem.recursos.pv === calcular(temp.ficha).pv.total);
  const temp2 = converter(sintetico({ className: "Combatente", nex: "5%" }));
  const maxPv = calcular(temp2.ficha).pv.total;
  const temp3 = converter(sintetico({ className: "Combatente", nex: "5%", currentPv: maxPv + 7, maxPv: maxPv }));
  t.iguais("PV atual acima do máximo no CRIS: o excedente vira PV temporário", [temp3.ficha.ordem.recursos.pv, temp3.ficha.ordem.temporarios.pv], [maxPv, 7]);

  const res = converter(sintetico({ className: "Ocultista", nex: "20%", powers: [{ id: "r1", name: "Resistir a Sangue", description: "" }] }));
  const aqRes = res.ficha.ordem.importacao.aquisicoes.find((a) => a.nomeOriginal === "Resistir a Sangue");
  t.ok("“Resistir a Sangue” é Resistir a Elemento com Sangue escolhido", aqRes && aqRes.chave === "resistirAElemento" && aqRes.opcoes.elemento === "sangue");

  const rit = converter(sintetico({ className: "Ocultista", nex: "20%", rituals: [{ id: "x", name: "Perturbação - Grimório", circle: "1", element: "Conhecimento" }] }));
  t.ok("ritual com sufixo (“Perturbação - Grimório”) é o do catálogo", !!rit.ficha.rituais.itens[0].origemCatalogoId);

  const comp = converter(sintetico({ inventory: [
    { id: "k1", name: "Componentes Ritualísticos de Sangue", itemType: "misc", slots: "1", category: "0", equipped: false, mods: [] },
    { id: "k2", name: "Componentes Ritualísticos de Morte, Sangue", itemType: "misc", slots: "2", category: "0", equipped: false, mods: [] },
  ] }));
  t.ok("componentes de um elemento: item do catálogo; de vários: uma linha personalizada", comp.ficha.inventario.itens.length === 2 &&
    comp.ficha.inventario.itens[0].origemCatalogoId === "op.paranormal.componentes" && !comp.ficha.inventario.itens[1].origemCatalogoId);
}

/* =====================================================================
   CICLO DE CÁLCULO (v2.46): dentro do ciclo, os mesmos números e as
   mesmas explicações; uma mudança no meio do ciclo não é escondida.
   ===================================================================== */
t.grupo("Ciclo de cálculo · mesmo resultado, com e sem o ciclo");
{
  const tudo = (f) => {
    const o = f.ordem, inv = f.inventario;
    const C = globalThis.RAMAOrdemCatalogo;
    return JSON.stringify({
      c: R.calcular(o, inv),
      at: ["agi", "for", "int", "pre", "vig"].map((k) => [R.atributo(o, k), R.dadoDeAtributo(o, k), R.composicaoDoAtributo(o, k)]),
      pe: C.PERICIAS.map((p) => [R.bonusDePericia(o, p.chave, inv), R.dadoDePericia(o, p.chave), R.grauDaPericia(o, p.chave), R.atributoDaPericia(o, p.chave)]),
      ar: inv.itens.filter((i) => i.tipo === "arma").map((i) => R.armaEfetiva(o, inv, i, f.pericias)),
      es: E.estado(o, { inventario: inv, rituais: f.rituais.itens }),
      re: R.resumoDeRecursos(o), ocup: R.ocupacaoDoInventario(o, inv), uso: R.usoPorCategoria(o, inv),
    });
  };
  [["Jeff", fJ], ["Gina", rG.ficha]].forEach(([nome, f]) => {
    const fora = tudo(f);
    const dentro = R.ciclo(() => tudo(f));
    const dentroDuasVezes = R.ciclo(() => { tudo(f); return tudo(f); });
    t.ok(nome + ": dentro do ciclo, os mesmos valores e composições", fora === dentro && dentro === dentroDuasVezes);
  });

  const f = JSON.parse(JSON.stringify(fJ));
  const o = f.ordem, inv = f.inventario;
  const mudancas = R.ciclo(() => {
    const antes = R.calcular(o, inv);
    o.recursos = Object.assign({}, o.recursos, { pv: 3 });
    const depoisPv = R.calcular(o, inv);
    o.escolhas = o.escolhas.slice();
    const est2 = E.estado(o, { inventario: inv });
    inv.itens = inv.itens.slice(0, 1);
    const depoisItem = R.calcular(o, inv);
    return { depois: depoisPv.atual.pv, mesmoObjeto: antes === depoisPv, itens: depoisItem !== depoisPv, est2: !!est2 };
  });
  t.ok("recurso trocado no meio do ciclo: refeito, não reaproveitado", mudancas.depois === 3 && !mudancas.mesmoObjeto);
  t.ok("lista trocada no meio do ciclo: o estado e o cálculo são refeitos", mudancas.est2 && mudancas.itens);
  t.ok("fora do ciclo, nada fica guardado", !R.emCiclo() && !E.emCiclo());
  let lancou = false;
  try { R.ciclo(() => { throw new Error("x"); }); } catch (e) { lancou = true; }
  t.ok("um erro dentro do ciclo fecha o ciclo", lancou && !R.emCiclo() && !E.emCiclo());
  const aninhado = R.ciclo(() => R.ciclo(() => R.emCiclo()) && R.emCiclo());
  t.ok("ciclos aninhados se juntam ao de fora", aninhado === true && !R.emCiclo());
}

/* =====================================================================
   O ASSISTENTE (v7.2): entradas por seção, conferência por assinatura,
   destinos explícitos e vínculos de ataque. Dados sintéticos: a Vesper
   (testes/fixtures/cris/vesper-retrato.json) é a Meko com uma arma de
   nome próprio, dois rituais e um poder inventados para o teste.
   ===================================================================== */
const vesper = await ler("vesper-retrato.json");
const HB = {
  itens: [],
  rituais: [
    { id: "hb-prece", tipo: "ritual", meu: true, nome: "Prece do Vigia", circulo: "1º círculo", elemento: "Conhecimento", execucao: "Padrão", alcance: "Curto", duracao: "Cena", descricao: "Ritual sintético da Homebrew." },
    { id: "hb-sussurro", tipo: "ritual", meu: true, nome: "Sussurro Sintético", circulo: "1º círculo", elemento: "Conhecimento", descricao: "Ritual sintético." },
  ],
  habilidades: [],
};
const depsHb = Object.assign({}, deps, { homebrew: HB });
const conv = (retrato, dec, d) => X.converter(JSON.parse(JSON.stringify(retrato)), dec || {}, d || depsHb);
const ent = (r, chave) => r.entradas.find((e) => e.chave === chave);
const confirmarTudo = (r, c) => X.SECOES.reduce((acc, s) => X.confirmarSecao(r.entradas, acc, s.chave), c || {});

t.grupo("Assistente · tudo reconhecido ainda passa pela revisão (Meko)");
{
  const r = conv(meko, {}, deps);
  const s0 = X.situacao(r.entradas, {});
  t.ok("uma entrada por coisa do CRIS, em oito seções", r.entradas.length > 60 && X.SECOES.every((s) => s0.porSecao[s.chave].total > 0));
  t.igual("nada precisa de destino", s0.semDestino, 0);
  t.ok("nada começa conferido: criar fica bloqueado", !s0.pronto && s0.conferidas === 0 && s0.sugeridas === r.entradas.length);
  const so1 = X.confirmarSecao(r.entradas, {}, "identidade");
  const s1 = X.situacao(r.entradas, so1);
  t.ok("confirmar uma seção não confirma as outras", s1.porSecao.identidade.conferidas === s1.porSecao.identidade.total && s1.porSecao.atributos.conferidas === 0 && !s1.pronto);
  t.ok("confirmando seção por seção, a ficha fica pronta", X.situacao(r.entradas, confirmarTudo(r)).pronto);
  t.ok("toda entrada mostra o antes e o depois", r.entradas.every((e) => typeof e.cris === "string" && e.cris && typeof e.rama === "string" && e.rama));
  t.ok("os poderes da classe e da trilha não duplicam: ficam “pelas regras”", [/^Eclético$/, /^Perito$/, /Mira de Elite/].every((n) => (r.entradas.find((e) => e.tipo === "poder" && n.test(e.rotulo)) || {}).destino?.tipo === "regras"));
}

t.grupo("Assistente · associação automática corrigida à mão");
{
  const r0 = conv(meko, {}, deps);
  const chaveProt = r0.entradas.find((e) => e.tipo === "item" && e.rotulo === "Proteção Leve").chave;
  const conf = confirmarTudo(r0);
  const r1 = conv(meko, { destinos: { [chaveProt]: { tipo: "catalogo", id: "op.protecao.pesada" } } }, deps);
  const e1 = ent(r1, chaveProt);
  t.ok("a entrada passa a ser a escolha explícita", e1.estado === "escolhido" && /Proteção pesada/.test(e1.rotuloDestino) && /^Proteção Leve \(base: Proteção pesada\)/.test(e1.rama));
  const it = r1.ficha.inventario.itens.find((i) => i.nome === "Proteção Leve");
  t.ok("vale o modelo escolhido, sem ajuste que force o número do CRIS", it.origemCatalogoId === "op.protecao.pesada" && !(it.ordem.ajustesImportados || {}).defesa && R.defesaDaProtecao(it).total === 10);
  const rec = X.reconciliarConfirmacoes(r0.entradas, r1.entradas, conf);
  const defesa = rec.voltaram.find((v) => v.chave === "def:defesa");
  t.ok("a Defesa conferida volta para a revisão, com o antes e o depois", !!defesa && defesa.antes !== defesa.depois);
  t.iguais("voltam exatamente o item e o que ele muda (Defesa, carga e as perícias com penalidade de carga)", rec.voltaram.map((v) => v.chave).filter((k) => k !== chaveProt).sort(),
    ["def:defesa", "pericia:acrobacia", "pericia:crime", "pericia:furtividade", "rec:carga"]);
  t.igual("o resto continua conferido", Object.keys(rec.confirmados).length, r0.entradas.length - rec.voltaram.length);
  const r2 = conv(meko, { destinos: { [chaveProt]: { tipo: "catalogo", id: "op.protecao.pesada" } }, defesa: "cris" }, deps);
  t.igual("e dá para manter a Defesa do CRIS, por decisão", calcular(r2.ficha).defesa.total, Number(ent(r0, "def:defesa").detalhes[0].cris));
}

t.grupo("Assistente · arma renomeada com ataque vinculado (Vesper)");
{
  const r0 = conv(vesper);
  const lam = ent(r0, "item:lamina-vespera"), golpe = ent(r0, "ataque:golpe-vespera");
  t.ok("sem correspondência confiável, a arma pede destino", lam.estado === "sem_destino" && !X.podeConfirmar(lam));
  t.ok("o ataque já mostra o vínculo do CRIS", golpe.alvoChave === "item:lamina-vespera" && /Lâmina da Véspera/.test(golpe.rama));
  t.ok("as sugestões trazem armas primeiro", X.sugerirDestinos(lam, "espada", { catalogoItens: deps.catalogoItens, ITM: IT, homebrew: HB })[0].id === "op.arma.espada");
  const s0 = X.situacao(r0.entradas, confirmarTudo(r0));
  t.ok("confirmar as seções não resolve o que está sem destino", !s0.pronto && s0.pendentes.includes("item:lamina-vespera"));
  const dec = { destinos: { "item:lamina-vespera": { tipo: "catalogo", id: "op.arma.espada", nome: "Lâmina da Véspera" } } };
  const r1 = conv(vesper, dec);
  const arma = r1.ficha.inventario.itens.find((i) => i.nome === "Lâmina da Véspera");
  t.ok("a Espada é a base, o nome personalizado fica", !!arma && arma.origemCatalogoId === "op.arma.espada" && arma.tipo === "arma");
  t.ok("o ataque vinculado acompanha a arma escolhida", /^Em “Lâmina da Véspera”/.test(ent(r1, "ataque:golpe-vespera").rama) && arma.ordem.pericia === "luta" && arma.ordem.arma.atributoDano === "for");
  t.ok("e nenhuma arma extra é criada para ele", !r1.ficha.inventario.itens.some((i) => /^Ataque:/.test(i.nome)));
  const rProprio = conv(vesper, Object.assign({}, dec, { vinculos: { "ataque:golpe-vespera": "proprio" } }));
  t.ok("corrigir o vínculo: arma própria de 0 espaço", rProprio.ficha.inventario.itens.some((i) => i.nome === "Ataque: Golpe da Véspera") && /^Arma própria/.test(ent(rProprio, "ataque:golpe-vespera").rama));
  const rAnot = conv(vesper, { destinos: { "item:lamina-vespera": { tipo: "anotacao" } } });
  t.ok("arma guardada em Anotações: o ataque perde o vínculo e pede decisão", ent(rAnot, "ataque:golpe-vespera").estado === "conflito");
}

t.grupo("Assistente · Homebrew, personalizado, Anotações e Não importar");
{
  const r0 = conv(vesper);
  t.ok("ritual com o mesmo nome na Homebrew: sugerido, não imposto", ent(r0, "ritual:sussurro-sintetico").estado === "sugerido" && /Homebrew/.test(ent(r0, "ritual:sussurro-sintetico").rotuloDestino));
  t.ok("ritual sem correspondência pede destino", ent(r0, "ritual:prece-esquecida").estado === "sem_destino");
  t.ok("poder desconhecido pede destino", ent(r0, "poder:dom-vespera").estado === "sem_destino");
  const busca = X.sugerirDestinos(ent(r0, "ritual:prece-esquecida"), "vigia", { catalogoRituais: deps.catalogoRituais, homebrew: HB });
  t.ok("a busca alcança a Homebrew", busca.some((x) => x.tipo === "homebrew" && x.id === "hb-prece"));
  const dec = {
    destinos: {
      "item:lamina-vespera": { tipo: "catalogo", id: "op.arma.espada", nome: "Lâmina da Véspera" },
      "ritual:prece-esquecida": { tipo: "homebrew", registro: HB.rituais[0] },
      "poder:dom-vespera": { tipo: "personalizado", dados: { nome: "Dom da Véspera", descricao: "Relembra um detalhe esquecido (editado)." }, salvarHomebrew: false },
      "texto:historia": { tipo: "ignorar" },
    },
  };
  const r = conv(vesper, dec);
  const f = r.ficha;
  const prece = f.rituais.itens.find((x) => x.origemHomebrewId === "hb-prece");
  t.ok("ritual do Homebrew entra como cópia, com o rastro", !!prece && prece.nome === "Prece do Vigia");
  const dom = H.todasAsHabilidades(f.habilidades).find((h) => h.nome === "Dom da Véspera");
  t.ok("personalizado entra com o texto editado, só na ficha", !!dom && /editado/.test(dom.texto) && !dom.origemHabilidadeId);
  t.ok("“Não importar” tira o texto das Anotações", !f.anotacoes.pastas.some((p) => p.notas.some((n) => n.titulo === "História")));
  t.ok("“Guardar em Anotações” e escolhas explícitas contam como conferidas ao escolher", ["escolhido"].includes(ent(r, "texto:historia").estado));
  const c = confirmarTudo(r);
  t.ok("com tudo conferido ou com destino, pronto para criar", X.situacao(r.entradas, c).pronto);
  t.igual("a conferência não acha divergência", r.conferencia.divergente, 0);
  /* O arquivo exportado é a mesma ficha da prévia. */
  const volta = V.importado(JSON.parse(JSON.stringify(V.exportar("personagem", f))));
  const g = volta.dados;
  t.ok("JSON: a arma renomeada com a base do catálogo", volta.ok && g.inventario.itens.some((i) => i.nome === "Lâmina da Véspera" && i.origemCatalogoId === "op.arma.espada"));
  t.ok("JSON: o ritual da Homebrew e o personalizado", g.rituais.itens.some((x) => x.origemHomebrewId === "hb-prece") && H.todasAsHabilidades(g.habilidades).some((h) => h.nome === "Dom da Véspera"));
  t.iguais("JSON: mesmos itens, rituais e habilidades da prévia",
    [g.inventario.itens.map((i) => i.nome), g.rituais.itens.map((x) => x.nome), H.todasAsHabilidades(g.habilidades).map((h) => h.nome)],
    [f.inventario.itens.map((i) => i.nome), f.rituais.itens.map((x) => x.nome), H.todasAsHabilidades(f.habilidades).map((h) => h.nome)]);
  const rIgn = conv(vesper, { destinos: { "item:lamina-vespera": { tipo: "ignorar" } }, vinculos: { "ataque:golpe-vespera": "ignorar" } });
  t.ok("Não importar: a arma e o ataque ficam de fora, sem divergência na contagem", !rIgn.ficha.inventario.itens.some((i) => /Véspera/.test(i.nome)) && rIgn.conferencia.divergente === 0);
  const rItemPers = conv(vesper, { destinos: { "item:lamina-vespera": { tipo: "personalizado", dados: { nome: "Lâmina da Véspera", tipoItem: "arma", dano: "1d10", critico: "18", multiplicador: "3", categoria: "2" }, salvarHomebrew: true, homebrewId: "hb-novo" } } });
  const lp = rItemPers.ficha.inventario.itens.find((i) => i.nome === "Lâmina da Véspera");
  t.ok("personalizado editado: valem os campos escritos, com o rastro do Homebrew", lp.dano === "1d10" && lp.critico === 18 && lp.multiplicador === 3 && lp.ordem.categoria === 2 && lp.origemHomebrewId === "hb-novo");
}

t.grupo("Assistente · nome idêntico, tipo ou círculo incompatível");
{
  const base = JSON.parse(JSON.stringify(vesper));
  base.ficha.inventory.push({ id: "falsa", name: "Proteção Leve", itemType: "weapon", damage: "1d4", slots: 1, category: "0", mods: [] });
  base.ficha.rituals.push({ id: "pert", name: "Perturbação", circle: 3, element: "Conhecimento" });
  const r = conv(base);
  t.ok("arma com nome de proteção: conflito, com o homônimo entre os candidatos", ent(r, "item:falsa").estado === "conflito" && ent(r, "item:falsa").candidatos.includes("op.protecao.leve"));
  t.ok("ritual com o nome do catálogo e outro círculo: conflito", ent(r, "ritual:pert").estado === "conflito");
  const c = X.confirmarSecao(r.entradas, {}, "rituais");
  t.ok("confirmar a seção não resolve o conflito", c["ritual:pert"] === undefined && !X.podeConfirmar(ent(r, "ritual:pert")));
  const r2 = conv(base, { destinos: { "ritual:pert": { tipo: "catalogo", id: "op.ritual.perturbacao" } } });
  t.ok("escolher o do catálogo mesmo assim resolve", ent(r2, "ritual:pert").estado === "escolhido");
}

t.grupo("Assistente · item do catálogo que pede uma opção (Kit de perícia)");
{
  const base = JSON.parse(JSON.stringify(vesper));
  base.ficha.inventory.push({ id: "kit-crime", name: "Kit de Crime", itemType: "misc", slots: 1, category: "0", mods: [] });
  const opcoes = IT.opcoesDaEscolha(deps.catalogoItens.porId["op.geral.kit-de-pericia"].escolha);
  t.igual("a opção sai do nome: Kit de Crime → Crime", X.escolhaPeloNome(opcoes, "Kit de Crime"), "crime");
  t.igual("sem dizer a opção, o nome resolve sozinho", ent(conv(base, { destinos: { "item:kit-crime": { tipo: "catalogo", id: "op.geral.kit-de-pericia" } } }), "item:kit-crime").estado, "escolhido");
  base.ficha.inventory.push({ id: "kit-x", name: "Kit Misterioso", itemType: "misc", slots: 1, category: "0", mods: [] });
  const semOpcao = conv(base, { destinos: { "item:kit-x": { tipo: "catalogo", id: "op.geral.kit-de-pericia" } } });
  t.ok("sem a opção, continua pedindo e diz o que falta", ent(semOpcao, "item:kit-x").estado === "conflito" && /escolha a op/.test(ent(semOpcao, "item:kit-x").motivo));
  const comOpcao = conv(base, { destinos: { "item:kit-crime": { tipo: "catalogo", id: "op.geral.kit-de-pericia", escolha: "crime", nome: "Kit de Crime" } } });
  const e = ent(comOpcao, "item:kit-crime");
  t.ok("com a opção, a escolha fica resolvida e confirmável", e.estado === "escolhido" && X.podeConfirmar(e));
  t.ok("e o item entra do catálogo, com o nome do CRIS", comOpcao.ficha.inventario.itens.some((i) => i.nome === "Kit de Crime" && i.origemCatalogoId === "op.geral.kit-de-pericia"));
}

/* =====================================================================
   v9.16 — RECONSTRUÇÃO DA PROGRESSÃO E AQUISIÇÕES EXTRAS
   ===================================================================== */
const ctxDe = (f) => ({ inventario: f.inventario, rituais: f.rituais.itens });
const finais = (f) => { const v = E.valoresFinais(f.ordem, ctxDe(f)); return { atr: v.atributos, graus: v.graus }; };
const DEC_JEFF = {
  favorita: "item:item-1",
  reconstrucao: { ativa: true,
    procedencia: {
      "poder:poder-5": { tipo: "vaga", vaga: "d3.poderClasse" },
      "poder:poder-4": { tipo: "vaga", vaga: "d6.poderClasse" },
      "poder:poder-6": { tipo: "item", item: "item:item-3", emUso: false },
    },
    vagas: { "d4.atributo": { tipo: "atributo", valor: "for" }, "d7.grauTreinamento": { tipo: "pericias", pericias: ["fortitude", "luta", "reflexos"] } } },
};

t.grupo("v9.16 · reconstrução completa (Jeff)");
const rRec = converter(retratoJeff, DEC_JEFF);
const fRec = rRec.ficha, oRec = fRec.ordem, cRec = calcular(fRec);
{
  t.ok("converte sem erro", rRec.ok);
  t.ok("todas as etapas do retrato com a escolha de verdade", rRec.progressao.etapas.every((x) => x.situacao === "reconstruida"));
  t.iguais("os registros nativos nas etapas certas", ["d3.poderClasse", "d4.atributo", "d6.poderClasse", "d7.grauTreinamento"].map((id) => (oRec.escolhas.find((r) => r.etapa === id) || {}).valor || (oRec.escolhas.find((r) => r.etapa === id) ? "ok" : "")), ["golpePesado", "for", "ataqueDeOportunidade", "ok"]);
  t.iguais("base de criação: FOR 2 (3 do CRIS menos o aumento de NEX 20%)", [oRec.atributos.for, R.atributo(oRec, "for")], [2, 3]);
  t.iguais("base das perícias: o grau de NEX 35% voltou para a etapa", ["fortitude", "luta", "reflexos"].map((k) => oRec.pericias[k]), ["treinado", "treinado", "treinado"]);
  t.iguais("  e o final continua veterano (sem contar duas vezes)", ["fortitude", "luta", "reflexos"].map((k) => R.grauDaPericia(oRec, k)), ["veterano", "veterano", "veterano"]);
  t.iguais("atributos finais iguais aos do CRIS", finais(fRec).atr, finais(fJ).atr);
  t.iguais("PV, PE, SAN, PD, Defesa, esquiva iguais aos de antes", [cRec.pv.total, cRec.pe.total, cRec.san.total, cRec.pd.total, cRec.defesa.total, cRec.esquiva.total], [cJ.pv.total, cJ.pe.total, cJ.san.total, cJ.pd.total, cJ.defesa.total, cJ.esquiva.total]);
  t.igual("Luta continua +10 (o treino não soma duas vezes)", R.bonusDePericia(oRec, "luta", fRec.inventario).total, 10);
  t.igual("recursos atuais preservados (PV 1, PD 1)", [oRec.recursos.pv, oRec.recursos.pd].join(), "1,1");
  const aq = (k) => oRec.importacao.aquisicoes.find((a) => a.chave === k);
  t.ok("Golpe Pesado e Ataque de Oportunidade: representados pela etapa, uma fonte só", aq("golpePesado").representacao === "progressao" && aq("golpePesado").vaga === "d3.poderClasse" && aq("ataqueDeOportunidade").vaga === "d6.poderClasse");
  const est = estado(fRec);
  t.igual("  Golpe Pesado adquirido uma vez, pela etapa", est.adquiridos.filter((a) => a.chave === "golpePesado" && a.valido).map((a) => a.etapaId).join(), "d3.poderClasse");
  t.ok("a aquisição guarda de que entrada do CRIS veio", aq("golpePesado").entrada === "poder:poder-5");
  t.ok("Sangue Fervente: aquisição extra que depende do Dedo Decepado", oRec.extras.length === 1 && oRec.extras[0].chave === "sangueFervente" && oRec.extras[0].depende.tipo === "item" && aq("sangueFervente").representacao === "extra");
  const dedo = arma(fRec, "Dedo Decepado (Sangue Fervente)");
  t.ok("  o item existe e o extra aponta para o id dele", oRec.extras[0].depende.item === dedo.id);
  t.ok("reconstrução completa: o marco não segura mais o NEX", E.reconstrucaoCompleta(oRec, ctxDe(fRec)) && R.minimoDoMarco(oRec) === null);
  t.ok("a importação continua registrada como procedência", oRec.importacao.fonte.documentId === "OwH4ajq32U6pYGVlJBHa" && oRec.importacao.marco.nex === 40);
  t.igual("nenhuma pendência no NEX importado", est.pendencias.length, 0);
  t.igual("nenhuma divergência na conferência", rRec.conferencia.divergente, 0);
  const pg = ent(rRec, "poder:poder-5");
  t.ok("a entrada diz: catálogo → NEX 15%: Poder de classe", pg.procedencia.texto === "NEX 15% → Poder de classe" && /Catálogo/.test(pg.rotuloDestino));
  t.ok("nada fica conferido sozinho", X.situacao(rRec.entradas, {}).conferidas === 0);
}

t.grupo("v9.16 · a ficha reconstruída evolui como a nativa");
{
  const f = JSON.parse(JSON.stringify(fRec));
  f.ordem.nex = 45;
  const o = R.normalizar(f.ordem);
  const est = E.estado(o, ctxDe(f));
  t.ok("NEX 45%: só as etapas novas pedem escolha", est.pendencias.length > 0 && est.pendencias.every((p) => (p.vaga ? p.vaga.degrau : 9) >= 9));
  const f2 = JSON.parse(JSON.stringify(fRec));
  f2.ordem.nex = 15;
  const o2 = R.normalizar(f2.ordem);
  const est2 = E.estado(o2, ctxDe(f2));
  t.ok("NEX 15% (abaixo do marco, permitido): as escolhas acima ficam guardadas, sem efeito", est2.fora.length >= 3 && R.atributo(o2, "for") === 2 && o2.escolhas.length === oRec.escolhas.length);
  t.ok("  Golpe Pesado (NEX 15%) continua valendo", est2.adquiridos.some((a) => a.chave === "golpePesado" && a.valido));
  const f3 = JSON.parse(JSON.stringify(fRec));
  const v = E.vagas(f3.ordem).find((x) => x.id === "d4.atributo");
  E.registrar(f3.ordem, v, { valor: "agi", opcoes: {} });
  t.iguais("trocar o aumento de NEX 20% de FOR para AGI muda só os dois atributos (como na ficha nativa)", [R.atributo(f3.ordem, "for"), R.atributo(f3.ordem, "agi"), R.atributo(f3.ordem, "vig")], [2, 3, 2]);
}

t.grupo("v9.16 · desfazer e trocar tiram só o que a escolha dava");
{
  const f = JSON.parse(JSON.stringify(fRec));
  const o = f.ordem;
  E.desfazerReconstrucao(o, "d4.atributo", ctxDe(f));
  t.iguais("desfazer NEX 20%: a base volta a 3, o final continua 3", [o.atributos.for, R.atributo(o, "for")], [3, 3]);
  t.ok("  a etapa volta a ser desconhecida", E.etapasDoHistorico(o, ctxDe(f)).find((x) => x.id === "d4.atributo").situacao === "desconhecida");
  E.desfazerReconstrucao(o, "d3.poderClasse", ctxDe(f));
  const gp = o.importacao.aquisicoes.find((a) => a.chave === "golpePesado");
  t.ok("desfazer NEX 15%: Golpe Pesado volta a ser importado (etapa desconhecida)", gp.representacao === "importada" && !gp.vaga);
  t.igual("  e continua uma aquisição só", E.estado(o, ctxDe(f)).adquiridos.filter((a) => a.chave === "golpePesado" && a.valido).length, 1);
  t.ok("  o marco volta a segurar o NEX (reconstrução parcial)", R.minimoDoMarco(o) && R.minimoDoMarco(o).nex === 40);
  E.removerExtra(o, o.extras[0].ref);
  t.ok("remover o extra: Sangue Fervente volta a ser importado", o.importacao.aquisicoes.find((a) => a.chave === "sangueFervente").representacao === "importada" && !(o.extras || []).length);
  t.iguais("  os valores não mudam no caminho", [calcular(f).pv.total, calcular(f).defesa.total, R.atributo(o, "for")], [cJ.pv.total, cJ.defesa.total, 3]);
}

t.grupo("v9.16 · reconstrução parcial e etapa desconhecida");
{
  const r = converter(retratoJeff, { reconstrucao: { ativa: true, procedencia: { "poder:poder-5": { tipo: "vaga", vaga: "d3.poderClasse" }, "poder:poder-4": { tipo: "desconhecida" } }, vagas: { "d6.poderClasse": { tipo: "vazia" } } } });
  const o = r.ficha.ordem, est = estado(r.ficha);
  t.ok("etapa conhecida reconstruída; as outras ficam desconhecidas", r.progressao.etapas.find((x) => x.id === "d3.poderClasse").situacao === "reconstruida" && r.progressao.etapas.find((x) => x.id === "d4.atributo").situacao === "desconhecida");
  t.ok("“não preenchida” vira pendência normal; “desconhecida” não", est.pendencias.some((p) => p.id === "d6.poderClasse") && !est.pendencias.some((p) => p.id === "d4.atributo"));
  t.ok("Ataque de Oportunidade: aquisição conhecida, etapa desconhecida, com o efeito aplicado", o.importacao.aquisicoes.find((a) => a.chave === "ataqueDeOportunidade").representacao === "importada" && est.adquiridos.some((a) => a.chave === "ataqueDeOportunidade" && a.valido));
  t.ok("  nenhuma etapa inventada para ela", ent(r, "poder:poder-4").procedencia.situacao === "desconhecida" && !o.escolhas.some((x) => x.valor === "ataqueDeOportunidade"));
  t.ok("parcial: o marco continua segurando", R.minimoDoMarco(o).nex === 40);
  t.iguais("os valores finais são os do CRIS", [R.atributo(o, "for"), calcular(r.ficha).pv.total], [3, cJ.pv.total]);
}

t.grupo("v9.16 · etapa ocupada, requisito na etapa e conflitos");
{
  const r = converter(retratoJeff, { reconstrucao: { ativa: true, procedencia: { "poder:poder-5": { tipo: "vaga", vaga: "d3.poderClasse" }, "poder:poder-4": { tipo: "vaga", vaga: "d3.poderClasse" } } } });
  t.ok("duas entradas na mesma etapa: a de depois na ficha do CRIS vira conflito, com o motivo", ent(r, "poder:poder-5").estado === "conflito" && /já está ocupada/.test(ent(r, "poder:poder-5").motivo) && ent(r, "poder:poder-4").procedencia.ok);
  t.ok("  e continua valendo como importada (nada some)", r.ficha.ordem.importacao.aquisicoes.find((a) => a.chave === "golpePesado").representacao === "importada");
  const r2 = converter(retratoJeff, { reconstrucao: { ativa: true, vagas: { "d4.atributo": { tipo: "atributo", valor: "int", pericia: "luta" } } } });
  const e4 = r2.progressao.etapas.find((x) => x.id === "d4.atributo");
  t.ok("ponto de Intelecto numa perícia que já era treinada na etapa: não vale, com o motivo", e4.situacao === "invalida" && /já é treinada/.test(e4.motivos.join(" ")));
  t.iguais("  a base não perde valor por uma escolha que não vale", [r2.ficha.ordem.atributos.int, R.atributo(r2.ficha.ordem, "int")], [1, 1]);
  const vaga = ent(rRec, "vaga:d3.poderClasse");
  const cand = (n) => vaga.vaga.candidatos.find((c) => c.rotulo === n);
  t.ok("o seletor da etapa mostra compatíveis e o motivo dos incompatíveis", cand("Golpe Pesado").ok && cand("Golpe Pesado").ocupada && cand("Sangue Fervente").via === "transcender");
  const rN = converter(retratoJeff, { reconstrucao: { ativa: true, procedencia: { "poder:poder-6": { tipo: "vaga", vaga: "d3.poderClasse" } } } });
  const sf = ent(rN, "vaga:d3.poderClasse");
  t.ok("poder paranormal numa vaga de poder de classe: por Transcender, conferido na etapa", rN.ficha.ordem.escolhas.some((x) => x.etapa === "d3.poderClasse" && x.valor === "transcender" && x.opcoes.poder.valor === "sangueFervente") && /Transcender/.test(sf.rama));
}

t.grupo("v9.16 · escolhas compostas e concessão de vários rituais (Gina)");
const entG = (r, nome) => r.entradas.find((e) => (e.tipo === "poder" || e.tipo === "ritual") && e.rotulo.indexOf(nome) >= 0).chave;
const rG0 = converter(gina);
const kG = { sens: entG(rG0, "Sensitivo"), exp: entG(rG0, "Expansão"), golpe: entG(rG0, "Golpe Pesado"), saber: entG(rG0, "Saber Ampliado"), camuf: entG(rG0, "Camuflar"), sangue: entG(rG0, "Sangue de Ferro"), mochila: entG(rG0, "Mochila") };
const ritG = rG0.entradas.filter((e) => e.tipo === "ritual").slice(0, 4).map((e) => e.chave);
{
  const dec = { reconstrucao: { ativa: true, procedencia: {
    [kG.camuf]: { tipo: "vaga", vaga: "d3.poderClasse" }, [kG.sens]: { tipo: "vaga", vaga: "d6.poderClasse" }, [kG.exp]: { tipo: "vaga", vaga: "d9.poderClasse" },
    [kG.golpe]: { tipo: "dentro", entrada: kG.exp }, [kG.saber]: { tipo: "vaga", vaga: "d10.versatilidade" },
    [ritG[0]]: { tipo: "vaga", vaga: "d1.rituaisIniciais" }, [ritG[1]]: { tipo: "vaga", vaga: "d1.rituaisIniciais" }, [ritG[2]]: { tipo: "vaga", vaga: "d1.rituaisIniciais" },
    [kG.mochila]: { tipo: "extra", procedencia: "recompensa da missão", quando: 6 },
  } } };
  const r = converter(gina, dec);
  const o = r.ficha.ordem, est = estado(r.ficha);
  const d9 = o.escolhas.find((x) => x.etapa === "d9.poderClasse");
  t.ok("Transcender → Expansão de Conhecimento → Golpe Pesado, no registro nativo", d9.valor === "transcender" && d9.opcoes.poder.valor === "expansaoDeConhecimento" && d9.opcoes.poder.opcoes.poder.valor === "golpePesado");
  t.ok("  a etapa vale e as duas aquisições importadas saem da conta", r.progressao.etapas.find((x) => x.id === "d9.poderClasse").situacao === "reconstruida" &&
    ["expansaoDeConhecimento", "golpePesado"].every((k) => o.importacao.aquisicoes.find((a) => a.chave === k).vaga === "d9.poderClasse"));
  t.igual("  Golpe Pesado: uma aquisição só, pela escolha interna", est.adquiridos.filter((a) => a.chave === "golpePesado" && a.valido).length, 1);
  t.ok("Versatilidade → primeiro poder de Graduado (Saber Ampliado)", o.escolhas.some((x) => x.etapa === "d10.versatilidade" && x.valor === "trilha" && x.opcoes.trilha.valor === "graduado"));
  t.ok("três rituais numa concessão só (rituais iniciais)", est.rituais.concessoes.find((c) => c.id === "d1.rituaisIniciais").escolhidos.length === 3);
  const r4 = converter(gina, { reconstrucao: { ativa: true, procedencia: Object.fromEntries(ritG.map((k) => [k, { tipo: "vaga", vaga: "d1.rituaisIniciais" }])) } });
  const e1 = r4.progressao.etapas.find((x) => x.id === "d1.rituaisIniciais");
  t.ok("quatro rituais na concessão de três: a etapa não vale, com o motivo", e1.situacao === "invalida" && /dá 3 rituais/.test(e1.motivos.join(" ")));
  const ext = o.extras.find((x) => x.chave === "mochilaDeUtilidades");
  t.ok("Mochila de Utilidades: extra em NEX 30%, sem ocupar vaga", ext && ext.quando.degrau === 6 && !o.escolhas.some((x) => x.valor === "mochilaDeUtilidades"));
  t.ok("  incompleto sem o item escolhido: fica registrado, sem efeito, e diz o que falta", est.extras.find((x) => x.ref === ext.ref).vale === false && /Item/.test(ent(r, kG.mochila).procedencia.motivos.join(" ")));
  t.ok("SAN: Transcender das etapas reconstruídas aparece no motivo do máximo", /Transcender/.test((revisao(r, "maximo:san") || {}).texto || ""));
}

t.grupo("v9.16 · aquisição extra: requisito, exceção e dependência");
{
  const f = JSON.parse(JSON.stringify(fRec));
  const o = f.ordem;
  const x = E.gravarExtra(o, { tipo: "poder", chave: "golpePesado", procedencia: "treinamento especial" });
  const av = () => E.estado(o, ctxDe(f)).extras.find((y) => y.ref === x.ref);
  t.ok("um extra repetido não vale só por ser extra", av().vale === false && /já tem/.test(av().motivos.join(" ")));
  E.gravarExtra(o, Object.assign({}, x, { excecao: { motivo: "A mesa liberou uma segunda vez" } }));
  t.ok("com a exceção registrada (e o motivo), vale — e continua dizendo por quê", av().vale === true && av().mantidaPorExcecao);
  t.ok("exceção sem motivo não é exceção", E.normalizarExtras([{ ref: "xa", tipo: "poder", chave: "golpePesado", excecao: { motivo: "  " } }])[0].excecao === null);
  const dedo = arma(f, "Dedo Decepado (Sangue Fervente)");
  const sf = () => E.estado(o, ctxDe(f)).extras.find((y) => y.extra.chave === "sangueFervente");
  t.ok("poder de item: o requisito do poder continua conferido (Sangue 2)", sf().vale === false && /Sangue 2/.test(sf().motivos.join(" ")));
  const xsf = o.extras.find((y) => y.chave === "sangueFervente");
  E.gravarExtra(o, Object.assign({}, xsf, { excecao: { motivo: "o item concede sem o requisito (decisão da mesa)" }, depende: { tipo: "item", item: dedo.id, emUso: true } }));
  dedo.ordem.emUso = false;
  t.ok("  com a exceção e “só em uso”: guardado o item, fica suspenso", sf().suspenso === true && sf().vale === false);
  dedo.ordem.emUso = true;
  t.ok("  com o item em uso, vale", sf().vale === true);
  f.inventario.itens = f.inventario.itens.filter((i) => i !== dedo);
  t.ok("  sem o item no inventário, suspenso com o motivo", sf().suspenso === true && /não está mais no inventário/.test(sf().dependencia));
  const antesVig = R.atributo(o, "vig");
  const xv = E.gravarExtra(o, { tipo: "atributo", atributo: "vig", valor: 1, procedencia: "ritual permanente", quando: { degrau: 5 } });
  t.igual("extra de atributo: +1 em VIG", R.atributo(o, "vig"), antesVig + 1);
  t.igual("  na etapa informada", E.estado(o, ctxDe(f)).extras.find((y) => y.ref === xv.ref).rotuloEtapa, "NEX 25%");
  E.removerExtra(o, xv.ref);
  t.igual("  remover tira só o +1", R.atributo(o, "vig"), antesVig);
  const xt = E.gravarExtra(o, { tipo: "treino", pericia: "medicina", grau: "treinado", procedencia: "curso de primeiros socorros" });
  t.igual("extra de treino: Medicina treinada", R.grauDaPericia(o, "medicina"), "treinado");
  E.removerExtra(o, xt.ref);
}

t.grupo("v9.16 · dividir uma entrada em partes, sem duplicar");
{
  const dec = { componentes: { "poder:poder-5": [{ id: "a", nome: "Golpe Pesado" }, { id: "b", nome: "Dano extra do Golpe" }] },
    reconstrucao: { ativa: true, procedencia: { "poder:poder-5~a": { tipo: "vaga", vaga: "d3.poderClasse" }, "poder:poder-5~b": { tipo: "parte", entrada: "poder:poder-5~a" } } } };
  const r = converter(retratoJeff, dec);
  t.ok("a entrada dividida fica como referência; as partes viram entradas próprias", ent(r, "poder:poder-5").tipo === "dividida" && !!ent(r, "poder:poder-5~a") && !!ent(r, "poder:poder-5~b"));
  t.ok("  as partes dizem de que entrada vieram; a original fica como referência", /Parte de “Golpe Pesado”/.test(ent(r, "poder:poder-5~b").cris) && ent(r, "poder:poder-5").partes.length === 2 && ent(r, "poder:poder-5~b").parteDe === "poder:poder-5");
  const aqs = r.ficha.ordem.importacao.aquisicoes;
  t.ok("a parte “efeito” é parte da mesma aquisição: sem conta própria", aqs.find((a) => a.entrada === "poder:poder-5~b").representacao === "parte");
  t.igual("  Golpe Pesado uma vez só", estado(r.ficha).adquiridos.filter((a) => a.chave === "golpePesado" && a.valido).length, 1);
  const ren = converter(retratoJeff, Object.assign({}, dec, { componentes: { "poder:poder-5": [{ id: "a", nome: "Golpe Pesado (renomeado)" }, { id: "b", nome: "Efeito" }] } }));
  t.ok("renomear as partes não perde as decisões (chaves estáveis)", ent(ren, "poder:poder-5~a").procedencia.texto === "NEX 15% → Poder de classe" && ent(ren, "poder:poder-5~b").procedencia.situacao === "parte");
}

t.grupo("v9.16 · outros trilhos de progressão");
{
  const nivel = JSON.parse(JSON.stringify(retratoJeff));
  nivel.ficha.isNexLevelOn = true; nivel.ficha.nex = "40%"; nivel.ficha.nexString = "40%";
  const r = converter(nivel, { reconstrucao: { ativa: true, procedencia: { "poder:poder-5": { tipo: "vaga", vaga: "d3.poderClasse" } }, vagas: { "d4.atributo": { tipo: "atributo", valor: "for" } } } });
  const e3 = r.progressao.etapas.find((x) => x.id === "d3.poderClasse");
  t.ok("NEX & Experiência: as etapas têm o nome do nível", /^Nível 3/.test(e3.rotulo) && e3.situacao === "reconstruida");
  t.iguais("  e a base desconta o aumento do nível 4", [r.ficha.ordem.atributos.for, R.atributo(r.ficha.ordem, "for")], [2, 3]);
  const f = JSON.parse(JSON.stringify(fRec));
  f.ordem.opcionais = Object.assign({}, f.ordem.opcionais, { evolucaoModular: true });
  const om = R.normalizar(f.ordem);
  const estM = E.estado(om, ctxDe(f));
  t.ok("Evolução Modular ligada depois: a escolha de “Poder de classe” fica guardada, sem sumir", om.escolhas.some((x) => x.etapa === "d3.poderClasse") && estM.fora.some((x) => x.registro.etapa === "d3.poderClasse"));
  const surv = JSON.parse(JSON.stringify(retratoJeff));
  surv.ficha.className = "Sobrevivente";
  const rs = converter(surv, { estagio: "2", reconstrucao: { ativa: true } });
  t.ok("Sobrevivente: as etapas do retrato são as de estágio", rs.ok && rs.progressao.etapas.every((x) => !/NEX/.test(x.rotulo)));
}

t.grupo("v9.16 · persistência, arquivo e importações antigas");
{
  const dupla = F.normalizarFicha(JSON.parse(JSON.stringify(F.normalizarFicha(JSON.parse(JSON.stringify(fRec))))));
  t.ok("normalizar duas vezes mantém a reconstrução e os extras", JSON.stringify(dupla.ordem.importacao.reconstrucao) === JSON.stringify(fRec.ordem.importacao.reconstrucao) && dupla.ordem.extras.length === 1);
  t.iguais("  e as contas", [calcular(dupla).pv.total, R.atributo(dupla.ordem, "for"), R.grauDaPericia(dupla.ordem, "luta")], [cRec.pv.total, 3, "veterano"]);
  const pacote = V.exportar("personagem", fRec);
  const texto = JSON.stringify(pacote);
  t.ok("o arquivo não leva ids", !/"id":/.test(texto));
  const imp = V.importado(JSON.parse(texto));
  const g = imp.dados;
  t.ok("importa pelo caminho de sempre", imp.ok);
  t.ok("as escolhas reconstruídas, a base e a procedência atravessam", g.ordem.escolhas.some((x) => x.etapa === "d3.poderClasse" && x.valor === "golpePesado") && g.ordem.atributos.for === 2 && g.ordem.importacao.aquisicoes.find((a) => a.chave === "golpePesado").vaga === "d3.poderClasse");
  t.ok("o extra continua preso ao item novo", g.ordem.extras[0].depende.item === arma(g, "Dedo Decepado (Sangue Fervente)").id);
  t.iguais("as contas batem depois da volta", [calcular(g).pv.total, R.atributo(g.ordem, "for"), R.grauDaPericia(g.ordem, "luta")], [cRec.pv.total, 3, "veterano"]);
  t.ok("ainda reconstruída por inteiro", E.reconstrucaoCompleta(g.ordem, ctxDe(g)));
  const velha = JSON.parse(JSON.stringify(fJ));
  delete velha.ordem.importacao.reconstrucao;
  const nv = F.normalizarFicha(velha);
  t.ok("importação antiga (sem reconstrução): continua com o marco e o histórico indisponível", !nv.ordem.importacao.reconstrucao && R.minimoDoMarco(nv.ordem).nex === 40 && estado(nv).historicoImportado.length === estJ.historicoImportado.length);
  t.ok("  e pode ser reconstruída depois, na ficha", E.reconstruirVaga(nv.ordem, "d4.atributo", { valor: "for", opcoes: {} }, {}, ctxDe(nv)).ok && nv.ordem.atributos.for === 2 && R.atributo(nv.ordem, "for") === 3);
  const semRec = converter(retratoJeff, { reconstrucao: { ativa: false } });
  t.iguais("sem reconstruir, o resultado é o de antes", semRec.resumo, rJ.resumo);
}

console.log(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);
if (falhas.length) { console.log(`\n${VERMELHO}Falhou:${FIM}`); falhas.forEach((f) => console.log(`  · ${f}`)); }
Deno.exit(falharam ? 1 : 0);
