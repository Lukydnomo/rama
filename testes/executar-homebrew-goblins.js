/* =====================================================================
   R.A.M.A. — testes: Ocupação e Descritor Homebrew de Malditos Goblins (v9.17)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-homebrew-goblins.js

   Pelo motor de Goblins (o mesmo do Apps Script): chave versionada,
   modificadores, equipamento só do catálogo, técnicas por nível com uso
   diário; o descritor com "+1 à escolha" (como o Supimpa) generalizado;
   a cópia na ficha; biblioteca, arquivo, pacote e versão; e a técnica
   concedida cuja definição não está na ficha nem no catálogo (com
   --servico-avancado, com --site=<pasta> e --backend=<pasta>).
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.location = globalThis.location || { search: "" };
globalThis.navigator = globalThis.navigator || { onLine: true };
const ARQ = ["js/config.js", "js/util.js", "js/sistemas.js", "js/dados.js", "js/habilidades.js",
  "js/goblins/catalogo.js", "js/goblins/dados.js", "js/goblins/regras.js", "js/goblins/mesa.js", "js/goblins/homebrew-goblins.js",
  "js/criaturas.js", "js/testes-universais.js", "js/ficha.js", "js/validacao.js", "js/homebrew-adaptadores.js", "js/pacotes-homebrew.js"];
for (const c of ARQ) {
  try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { console.error("Falhou ao carregar " + c + ": " + e.message); Deno.exit(1); }
}
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  iguais(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const G = globalThis, C = G.RAMAGoblinsCatalogo, R = G.RAMAGoblins, H = G.RAMAGoblinsHomebrew, A = G.RAMAHomebrewAdaptadores;
const copia = (x) => JSON.parse(JSON.stringify(x));

t.grupo("Ocupação e Descritor Homebrew · definição");
const ocB = { nome: "Vidreiro", homebrewId: "a1a1a1a1-sintetico", descricao: "Sopra vidro.", mod: { habilidade: 1, nocao: 5, inventado: 2 },
  equipamento: [{ rotulo: "", itens: ["adaga", "naoExiste"] }, { itens: ["fantasma"] }],
  tecnicas: [{ nivel: 1, nome: "Sopro", texto: "Faz bolhas." }, { nivel: 2, nome: "Lente", texto: "Vê longe." }, { nivel: 3, nome: "Vitral", texto: "Uma vez por dia, cega.", uso: "dia" }] };
const oc = C.normalizarOcupacaoHomebrew(ocB);
t.ok("chave hbgo-<id>-<hash>", /^hbgo-a1a1a1a1-[a-z0-9]+$/.test(oc.chave));
t.iguais("modificadores limitados (−1 a +2), só atributos que existem", oc.mod, { habilidade: 1, nocao: 2 });
t.iguais("equipamento só com itens do catálogo; opção vazia sai", oc.equipamento, [{ rotulo: "Adaga", itens: ["adaga"] }]);
t.ok("três técnicas com chave derivada e uso diário", oc.tecnicas.length === 3 && oc.tecnicas[2].chave === oc.chave + "-t3" && oc.tecnicas[2].uso === "dia" && !oc.tecnicas[0].uso);
const semC = copia(oc); delete semC.chave;
t.ok("normalizar de novo dá a mesma chave", C.normalizarOcupacaoHomebrew(Object.assign(semC, { chave: "" })).chave === oc.chave);
const de = C.normalizarDescritorHomebrew({ nome: "Esperto", homebrewId: "b2b2b2b2-sintetico", mod: { nocao: 1, combate: -1 } });
const deEsc = C.normalizarDescritorHomebrew({ nome: "Sortudo", homebrewId: "c3c3c3c3-sintetico", escolha: true });
t.ok("descritor: chave hbgd-, modificadores, escolha", /^hbgd-b2b2b2b2-/.test(de.chave) && de.mod.nocao === 1 && de.mod.combate === -1 && deEsc.escolha === true);

t.grupo("Ocupação e Descritor Homebrew · no motor");
const ficha = (extra) => R.normalizar(Object.assign({ ocupacao: oc.chave, descritor: de.chave, homebrew: { ocupacoes: { [oc.chave]: oc }, descritores: { [de.chave]: de } } }, extra || {}));
const f1 = ficha();
t.ok("ocupação e descritor Homebrew sobrevivem à normalização, com as cópias", f1.ocupacao === oc.chave && f1.descritor === de.chave && f1.homebrew.ocupacoes[oc.chave].nome === "Vidreiro" && f1.homebrew.descritores[de.chave].nome === "Esperto");
const c1 = R.calcular(f1);
t.iguais("atributos: base 2; Habilidade +1, Noção +2 +1, Combate −1", [c1.atributos.combate.valor, c1.atributos.habilidade.valor, c1.atributos.nocao.valor, c1.atributos.vitalidade.valor], [1, 3, 5, 2]);
t.ok("técnicas pelo nível (nível 1: só Sopro)", R.tecnicasDe(f1).map((x) => x.nome).join() === "Sopro" && R.tecnicasDe(ficha({ nivel: 3 })).length === 3);
const f3 = ficha({ nivel: 3 });
const u1 = R.usarTecnica(f3, oc.chave + "-t3", {}, () => 3);
const u2 = R.usarTecnica(f3, oc.chave + "-t3", {}, () => 3);
t.ok("técnica de 1 vez por dia: a ficha marca e recusa a segunda", u1.ok && !u2.ok && /já foi usada hoje/.test(u2.motivo || u2.erro || JSON.stringify(u2)), JSON.stringify([u1, u2]).slice(0, 300));
const fE = R.normalizar({ ocupacao: "mercenario", descritor: deEsc.chave, supimpa: "vitalidade", homebrew: { descritores: { [deEsc.chave]: deEsc } } });
t.iguais("descritor com escolha (como Supimpa): +1 no atributo escolhido", R.calcular(fE).atributos.vitalidade.valor, 3);
t.ok("pendência genérica: sem o atributo escolhido, a ficha pede", R.pendencias(R.normalizar({ ocupacao: "mercenario", descritor: deEsc.chave, homebrew: { descritores: { [deEsc.chave]: deEsc } } })).some((p) => /Sortudo: escolha o atributo/.test(p)));
t.ok("ocupação épica Homebrew também fica (cópia)", R.normalizar({ ocupacao: "mercenario", nivel: 3, epicas: [{ ocupacao: oc.chave, nivel: 1 }], homebrew: { ocupacoes: { [oc.chave]: oc } } }).epicas[0].ocupacao === oc.chave);
t.ok("sem cópia e sem catálogo: a ocupação não vale nada, mas a escolha fica guardada; o descritor também", (() => { const s = R.normalizar({ ocupacao: "hbgo-zzzzzzzz-abcdef" }); return s.ocupacao === "hbgo-zzzzzzzz-abcdef" && R.ocupacoesDe(s).length === 0 && R.nomeDaOcupacao(s) === ""; })() && (() => { const s = R.normalizar({ descritor: "hbgd-zzzzzzzz-abcdef" }); return s.descritor === "hbgd-zzzzzzzz-abcdef" && R.defDoDescritor(s.descritor) === null; })());
t.ok("escolhida de uma lista da biblioteca: a normalização embute a cópia", (() => { const o2 = C.normalizarOcupacaoHomebrew(Object.assign(copia(ocB), { homebrewId: "d4d4d4d4" })); C.registrarOcupacaoHomebrew(o2); const f = R.normalizar({ ocupacao: o2.chave }); return f.homebrew && f.homebrew.ocupacoes[o2.chave]; })());
t.ok("descritoresDisponiveis: os do livro e depois os Homebrew; os seis do livro intactos", C.descritoresDisponiveis().slice(0, 6).join() === C.DESCRITOR_D6.join() && C.DESCRITOR_D6.length === 6 && C.descritoresDisponiveis().indexOf(de.chave) >= 0);
t.ok("resumo da Mesa", (R.resumoParaMesa(f1).ocupacaoNome || "") === "Vidreiro");

t.grupo("Ocupação e Descritor · biblioteca, arquivo, pacote e versão");
const limpa = (d) => { const x = copia(d); ["chave", "homebrewId", "homebrew", "fonte", "pagina", "nome", "descricao", "escolhas"].forEach((k) => delete x[k]); (x.tecnicas || []).forEach((t) => delete t.chave); return x; };
const gO = A.guardar("goblins", "estrutural", "ocupacao", { nome: "Vidreiro", descricao: "Sopra vidro.", valores: {}, def: limpa(oc) });
const gD = A.guardar("goblins", "estrutural", "descritor", { nome: "Esperto", descricao: "", valores: {}, def: limpa(de) });
t.ok("guardados: colunas \"ocupacao\" e \"descritor\"", gO.ok && gO.registro.tipo === "ocupacao" && gD.ok && gD.registro.tipo === "descritor");
t.ok("da biblioteca voltam com a mesma chave", H.deRegistro(Object.assign({}, gO.registro, { id: "a1a1a1a1-sintetico" })).def.chave === oc.chave && H.deRegistro(Object.assign({}, gD.registro, { id: "b2b2b2b2-sintetico" })).def.chave === de.chave);
t.ok("destino e resumo", A.destinoNaFicha(gO.registro, "goblins").modo === "nativo" && A.destinoNaFicha(gO.registro, "ordem").modo === "incompativel" && /Habilidade \+1, Noção \+2/.test(A.resumo(gO.registro)));
const ida = (g) => G.RAMAValidacao.importado(JSON.parse(JSON.stringify(G.RAMAValidacao.exportar(G.RAMAValidacao.tipoDeExportacao(g.registro), g.registro))));
const aO = ida(gO);
t.ok("exportar e importar: técnicas e equipamento voltam", aO.ok && aO.dados.modelo.def.tecnicas.length === 3 && aO.dados.modelo.def.equipamento[0].itens[0] === "adaga", JSON.stringify(aO.ok ? aO.dados.modelo.def : aO));
t.ok("pacote só de Goblins", A.compativelComPacote(gO.registro, "goblins").ok && !A.compativelComPacote(gD.registro, "tormenta20").ok && G.RAMAPacotesHomebrew.TIPOS.some((x) => x.chave === "ocupacao"));
const ocNova = C.normalizarOcupacaoHomebrew(Object.assign(copia(ocB), { mod: { combate: 2 } }));
const novas = H.versoesNovas(f1, { ocupacoes: [ocNova], descritores: [de] });
t.ok("versão nova: só a ocupação mudou", novas.length === 1 && novas[0].def.chave === ocNova.chave);
const fU = copia(f1); H.atualizarVersao(fU, novas[0]);
const fU2 = R.normalizar(fU);
t.ok("atualizada: chave nova, cópia nova, atributos novos (Combate 2 + 2 − 1 = 3)", fU2.ocupacao === ocNova.chave && !fU2.homebrew.ocupacoes[oc.chave] && R.calcular(fU2).atributos.combate.valor === 3);

t.grupo("Painel \u201cHomebrew desta ficha\u201d (v9.22)");
{
  (0, eval)(await Deno.readTextFile(new URL("../js/homebrew-versoes.js", import.meta.url)));
  const U = G.RAMAUtil, elAntes = U.el, trocarAntes = U.trocar;
  const no = (tag) => ({ tag, filhos: [], appendChild(x) { this.filhos.push(x); return x; } });
  U.el = (tag, _a, filhos) => Object.assign(no(tag), { filhos: (filhos || []).filter(Boolean) });
  U.trocar = (caixa, filhos) => { caixa.filhos = filhos; };
  try {
    const V = G.RAMAHomebrewVersoes;
    const aba = () => no("div");
    const comCopia = V.comPainel(aba, "goblins", "RAMAGoblinsHomebrew", "RAMAGoblins")({ ficha: { goblins: f1 }, podeEditar: () => true });
    const semCopia = V.comPainel(aba, "goblins", "RAMAGoblinsHomebrew", "RAMAGoblins")({ ficha: { goblins: R.fichaVazia() }, podeEditar: () => true });
    t.ok("com cópias, a aba ganha a seção no fim", comCopia.filhos.length === 1 && /hb-versoes-secao/.test(comCopia.filhos[0].tag));
    t.ok("sem cópias, a aba fica como era", semCopia.filhos.length === 0);
    t.ok("os rótulos dos tipos dos outros sistemas", V.ROTULOS.ocupacao === "Ocupação" && V.ROTULOS.cla === "Clã" && V.ROTULOS.perfil === "Perfil");
  } finally { U.el = elAntes; U.trocar = trocarAntes; }
}

t.grupo("Magia e Técnica Homebrew no motor (v9.30)");
{
  const fila = (...faces) => { const q = faces.flat(); return () => q.shift(); };
  const mgB = { nome: "Estilhaço", homebrewId: "c1c1c1c1-sintetico", resultados: [{ texto: "O vidro corta você.", efeito: "proprio1" }, { texto: "Cacos no chão." }, { texto: "Um caco voa num inimigo.", efeito: "inimigo2" }, { texto: "Chuva de cacos.", efeito: "inventado" }] };
  const mg = C.normalizarMagiaHomebrew(mgB);
  t.ok("Magia: chave hbgm-, quatro resultados; efeito só os que o motor aplica", /^hbgm-c1c1c1c1-[a-z0-9]+$/.test(mg.chave) && mg.resultados.length === 4 && mg.resultados[3].efeito === "");
  t.ok("  sem nenhum texto de resultado, não vira magia (nada é inventado)", C.normalizarMagiaHomebrew({ nome: "Vazia" }) === null);
  C.registrarMagiaHomebrew(mg);
  t.ok("  entra na escolha do Bruxo, depois das do livro", C.magiasDoBruxo().slice(-1)[0] === mg.chave && C.magiasDoBruxo().indexOf("fogo") === 0);
  const ob = R.normalizar(Object.assign(R.fichaVazia(), { ocupacao: "bruxo", descritor: "mediocre", escolhas: Object.assign(R.fichaVazia().escolhas, { magias: ["fogo", "cura", mg.chave] }), homebrew: { magias: { [mg.chave]: mg } } }));
  t.ok("  a ficha guarda a escolha e a cópia", ob.escolhas.magias.indexOf(mg.chave) >= 0 && ob.homebrew.magias[mg.chave].nome === "Estilhaço");
  let r = R.conjurar(ob, { magia: mg.chave }, fila(1, 2, 3));
  t.ok("  conjurar com 0 hits: 1 ferimento em quem conjurou (o motor aplica)", r.ok && r.resultado === 0 && ob.ferimentos === 1, JSON.stringify(r).slice(0, 200));
  r = R.conjurar(ob, { magia: mg.chave }, fila(4, 5, 2));
  t.ok("  2 hits: pede um inimigo, 2 ferimentos", r.ok && r.resultado === 2 && r.efeito.alvos.quem === "umInimigo" && r.efeito.alvos.ferimentos === 2);
  const tcB = { nome: "Assobio de Vidro", homebrewId: "d2d2d2d2-sintetico", texto: "Quebra um copo à distância.", uso: "dia" };
  const tc = C.normalizarTecnicaHomebrew(tcB);
  C.registrarTecnicaHomebrew(tc);
  const ot = R.normalizar(Object.assign(R.fichaVazia(), { ocupacao: "gatuno", descritor: "mediocre", tecnicasHb: [tc.chave, "hbgt-zzzzzzzz-abcdef"], homebrew: { tecnicas: { [tc.chave]: tc } } }));
  t.ok("Técnica concedida: entra nas técnicas do goblin; sem cópia nem catálogo, a referência fica, sem valer", ot.tecnicasHb.length === 2 && R.tecnicasDe(ot).filter((x) => x.concedida).length === 1 && R.tecnicasDe(ot).some((x) => x.chave === tc.chave && x.concedida));
  const u1 = R.usarTecnica(ot, tc.chave, {}, null), u2 = R.usarTecnica(ot, tc.chave, {}, null);
  t.ok("  1 vez por dia: marca o uso e recusa a segunda", u1.ok && !u2.ok && R.usoDiario(ot, tc.chave));
  const oc2 = R.fichaVazia(); oc2.ocupacao = "gatuno"; oc2.descritor = "mediocre";
  const rOp = R.aplicarOperacao(oc2, "op-gob-1", (b) => { b.tecnicasHb.push(tc.chave); b.ocupacao = "bruxo"; b.escolhas.magias = [mg.chave]; return { ok: true, eventos: [] }; });
  t.ok("  depois de uma operação, as cópias (magia e técnica) vão para a ficha", rOp.ok && oc2.homebrew && oc2.homebrew.tecnicas[tc.chave] && oc2.homebrew.magias[mg.chave], JSON.stringify(oc2.homebrew));
  const gM = A.guardar("goblins", "habilidade", "magia", { nome: "Estilhaço", descricao: "", valores: { r0: "O vidro corta você.", e0: "proprio1", r1: "Cacos no chão.", r2: "Um caco voa num inimigo.", e2: "inimigo2", r3: "Chuva de cacos." } });
  const xM = gM.ok ? H.deRegistro(Object.assign({}, gM.registro, { id: "c1c1c1c1-sintetico" })) : null;
  t.ok("biblioteca: o registro de Habilidade vira a magia (mesma chave); destino nativo", xM && xM.tipo === "magia" && xM.def.chave === mg.chave && A.destinoNaFicha(gM.registro, "goblins").modo === "nativo", JSON.stringify(gM.ok ? gM.registro.modelo : gM));
  const gT = A.guardar("goblins", "habilidade", "tecnica", { nome: "Assobio de Vidro", descricao: "Quebra um copo à distância.", valores: { uso: "dia" } });
  t.ok("  e a técnica", gT.ok && H.deRegistro(Object.assign({}, gT.registro, { id: "d2d2d2d2-sintetico" })).def.chave === tc.chave);
  t.ok("prévias", /0 hits: O vidro corta você. \[a ficha aplica: 1 ferimento em quem conjurou\]/.test(H.previaMagia(mg)[0]) && /1 vez por dia/.test(H.previaTecnica(tc)[0]));
}

t.grupo("Opções das variantes: PokéPraga e Receita Homebrew (v9.33)");
{
  const fila = (...faces) => { const q = faces.flat(); return () => q.length ? q.shift() : 6; };
  const pp = C.normalizarPragaHomebrew({ nome: "Gato de Vidro", homebrewId: "a7a7a7a7-sintetico", raridade: "raro", combate: 3, habilidade: 4, nocao: 2, vitalidade: 3, elemento: "fantasma" });
  t.ok("PokéPraga: chave hbgp-, raridade e atributos; elemento fixo", /^hbgp-a7a7a7a7-/.test(pp.chave) && pp.raridade === "raro" && pp.elemento === "fantasma");
  C.registrarPragaHomebrew(pp);
  t.ok("  as tabelas d6 do livro não mudam", C.POKE.bichos.raro.length === 6 && C.POKE.bichos.raro.indexOf(pp.chave) < 0 && C.POKE.ficha[pp.chave][0] === "Gato de Vidro");
  const o = R.normalizar(Object.assign(R.fichaVazia(), { ocupacao: "gatuno", descritor: "mediocre", opcoes: Object.assign(R.fichaVazia().opcoes, { adaptacoes: { pokepragas: true } }) }));
  o.adaptacoes.pokepragas.pokepedras = 2;
  const av = R.pragaHomebrewAVista(o, pp.chave, null);
  t.ok("a mesa põe à vista (o elemento fixo, sem rolar)", av.ok && o.adaptacoes.pokepragas.encontrada.bicho === pp.chave && o.adaptacoes.pokepragas.encontrada.elementos[0] === "fantasma");
  const cap = R.capturarPraga(o, "Vidrinho", {}, fila(6, 6, 6, 6, 6, 6));
  t.ok("  a captura segue a regra (rara: 3 hits) e a PokéPraga entra", cap.ok && o.adaptacoes.pokepragas.pragas.some((x) => x.bicho === pp.chave && x.nome === "Vidrinho"), JSON.stringify(cap).slice(0, 200));
  const st = R.statsDaPraga(o.adaptacoes.pokepragas.pragas[0]);
  t.ok("  os atributos vêm da espécie, com o elemento (Fantasma: Habilidade +1)", st.combate === 3 && st.habilidade === 5 && st.vitalidade === 3, JSON.stringify(st));
  const rOp = R.aplicarOperacao(o, "op-gob-var", () => ({ ok: true, eventos: [] }));
  t.ok("  depois de uma operação, a cópia da espécie vai para a ficha", rOp.ok && o.homebrew && o.homebrew.pragas && o.homebrew.pragas[pp.chave]);
  const desligado = R.normalizar(Object.assign(R.fichaVazia(), { ocupacao: "gatuno", descritor: "mediocre" }));
  t.ok("  com a adaptação desligada: recusado", !R.pragaHomebrewAVista(desligado, pp.chave, null).ok);
  const rc = C.normalizarReceitaHomebrew({ nome: "Sopa de Vidro", homebrewId: "a8a8a8a8-sintetico", hits: 1, ingredientes: { Cenoura: 1, "Brócolis": 2, Inventado: 3 } });
  t.ok("Receita: chave hbgr-, só ingredientes da lista", /^hbgr-a8a8a8a8-/.test(rc.chave) && rc.ingredientes.Cenoura === 1 && rc.ingredientes["Brócolis"] === 2 && !rc.ingredientes.Inventado);
  t.ok("  sem ingrediente nem peixe, não vira receita", C.normalizarReceitaHomebrew({ nome: "Vazia" }) === null);
  C.registrarReceitaHomebrew(rc);
  const fv = R.normalizar(Object.assign(R.fichaVazia(), { ocupacao: "gatuno", descritor: "mediocre", opcoes: Object.assign(R.fichaVazia().opcoes, { adaptacoes: { vale: true } }) }));
  fv.adaptacoes.vale.alimentos.Cenoura = 1; fv.adaptacoes.vale.alimentos["Brócolis"] = 2;
  const ck = R.cozinhar(fv, rc.chave, {}, fila(6, 6, 6, 6, 6, 6));
  t.ok("  cozinhar: gasta os ingredientes e o prato entra", ck.ok && ck.cozinhou && fv.adaptacoes.vale.pratos[rc.chave] === 1 && !fv.adaptacoes.vale.alimentos.Cenoura, JSON.stringify(ck).slice(0, 200));
  R.aplicarOperacao(fv, "op-gob-var2", () => ({ ok: true, eventos: [] }));
  t.ok("  a cópia da receita vai para a ficha (o prato continua com nome)", fv.homebrew && fv.homebrew.receitas && fv.homebrew.receitas[rc.chave]);
  const gP = A.guardar("goblins", "estrutural", "pokepraga", { nome: "Gato de Vidro", descricao: "", valores: { raridade: "raro", combate: 3, habilidade: 4, nocao: 2, vitalidade: 3, elemento: "fantasma" } });
  const xP = gP.ok ? H.deRegistro(Object.assign({}, gP.registro, { id: "a7a7a7a7-sintetico" })) : null;
  t.ok("biblioteca: a PokéPraga volta com a mesma chave; destino nativo", xP && xP.def.chave === pp.chave && A.destinoNaFicha(gP.registro, "goblins").modo === "nativo", JSON.stringify(gP.ok ? gP.registro.modelo : gP));
  const gR = A.guardar("goblins", "estrutural", "receita", { nome: "Sopa de Vidro", descricao: "", valores: { hits: 1, i_cenoura: 1, i_brocolis: 2 } });
  t.ok("  e a Receita", gR.ok && H.deRegistro(Object.assign({}, gR.registro, { id: "a8a8a8a8-sintetico" })).def.chave === rc.chave);
  t.ok("prévias e pacote", /Raro \(captura 3 hits\)/.test(H.previaPraga(pp)[0]) && /1 Cenoura, 2 Brócolis/.test(H.previaReceita(rc)[0]) && G.RAMAPacotesHomebrew.TIPOS.some((x) => x.chave === "pokepraga"), JSON.stringify([H.previaPraga(pp), H.previaReceita(rc)]));
}

/* =====================================================================
   A TÉCNICA CONCEDIDA CUJA DEFINIÇÃO NÃO ESTÁ AQUI
   Salva pela página de verdade no servidor simulado (com
   --servico-avancado, com o serviço avançado também).
   ===================================================================== */
{
  const cen = await import("./biblioteca-cenario.js"), { bom, conta, novaMesa } = await import("./campanha-cenario.js"), { pagina, daTela } = await import("./biblioteca-cliente.js"), { clicar } = await import("./dom-minimo.js");
  console.log = cen.escrever; /* o cenário cala o console do servidor */
  const { A: ana, B: beto, linhasDe, restaurar, fotografar, PRONTO } = cen, respira = (ms) => new Promise((r) => setTimeout(r, ms || 20));
  const caso = async (n, f) => { try { await f(); } catch (e) { t.ok(n, false, e.stack ? String(e.stack).slice(0, 400) : e); } };
  const GOB = ["registros", "importar", "progressao", "capa-sistema"].concat(["catalogo", "dados", "regras", "mesa", "homebrew-goblins", "telas/goblins-comum", "telas/ficha-goblins"].map((x) => "goblins/" + x));
  const abrir = async (F) => { const p = await pagina(F || beto, GOB, { telas: true }); p.C = p.G.RAMAGoblinsCatalogo; p.R = p.G.RAMAGoblins; p.H = p.G.RAMAGoblinsHomebrew; return p; };
  restaurar(PRONTO);
  let p = await abrir();
  /* A que está na biblioteca de verdade (a chave vem do registro), e duas sem definição em lugar nenhum. */
  const g0 = A.guardar("goblins", "habilidade", "tecnica", { nome: "Assobio de Vidro", descricao: "Quebra um copo à distância.", valores: { uso: "dia" } });
  const idDe = cen.criar(beto, "Assobio de Vidro", g0.registro), reg = bom(beto({ acao: "listar_homebrew", escopo: "todos", tipos: ["habilidade"] })).dados.find((x) => x.id === idDe);
  const vidro = p.H.deRegistro(reg).def, VIDRO = vidro.chave, SUMIDA = "hbgt-e5e5e5e5-abc123", OUTRA = "hbgt-f6f6f6f6-def456";
  const viva = p.C.normalizarTecnicaHomebrew({ nome: "Grito de Lata", homebrewId: "d9d9d9d9-sintetico", texto: "Assusta gatos.", uso: "dia" }), VIVA = viva.chave;
  const criar = (extra) => { const o = p.R.fichaVazia(); Object.assign(o, { ocupacao: "gatuno", descritor: "mediocre", equipamentoInicial: 0, caracteristicas: [{ id: "c", chave: "pintas" }] }); p.R.concluirCriacao(o, () => 1); return bom(beto({ acao: "criar_personagem", dados: Object.assign(p.F.criarFicha({ nome: "Zug", tipoFicha: "goblins" }), { goblins: Object.assign(o, copia(extra)) }) })).dados.id; };
  const zug = criar({ tecnicasHb: [SUMIDA, VIVA, VIDRO, OUTRA], homebrew: { versao: 1, tecnicas: { [VIVA]: viva } }, marcas: { dia: { ["tecnica:" + VIDRO]: true }, batalha: {}, turno: {} } });
  const controle = criar({ tecnicasHb: [VIVA], homebrew: { versao: 1, tecnicas: { [VIVA]: viva } } }), CENA = fotografar();
  const gravado = (id) => bom(beto({ acao: "ler_personagem", personagemId: id || zug })).dados, bloco = (id) => gravado(id).goblins;
  const lerNa = async (q, id) => { const r = await q.api.lerPersonagem(id || zug); return { rev: r.rev, ficha: q.F.normalizarFicha(r.dados) }; };
  const gravar = async (q, l, id) => { const s = bom(await q.api.salvarPersonagem(id || zug, l.rev, l.ficha)); l.rev = s.rev; };
  const TODAS = [SUMIDA, VIVA, VIDRO, OUTRA];

  t.grupo("Técnica concedida sem definição · fica na ficha");
  await caso("I", async () => {
    for (let i = 0; i < 2; i++) { const q = await abrir(), l = await lerNa(q); l.ficha.nome = "Zug " + i; await gravar(q, l); }
    t.iguais("I · mudar só o nome e salvar, duas vezes: todas continuam, na ordem", [gravado().nome, bloco().tecnicasHb], ["Zug 1", TODAS]);
    t.iguais("  o uso do dia dela também, e nenhuma cópia é inventada", [bloco().marcas.dia["tecnica:" + VIDRO], Object.keys(bloco().homebrew.tecnicas)], [true, [VIVA]]);
    const q = await abrir(), l = await lerNa(q, controle); l.ficha.nome = "Zig"; await gravar(q, l, controle); const de = await abrir(), o = (await lerNa(de, controle)).ficha.goblins;
    t.ok("M · com a cópia na ficha, a biblioteca não faz falta: continua valendo", bloco(controle).tecnicasHb.join() === VIVA && de.R.usarTecnica(o, VIVA, {}, null).ok);
  });
  await caso("limite", async () => {
    const q = await abrir(), n = (l) => q.R.normalizar(Object.assign(q.R.fichaVazia(), { tecnicasHb: l })).tecnicasHb, doze = Array.from({ length: 14 }, (_, i) => "hbgt-aaaaaaaa-" + (100 + i));
    t.iguais("  o que não é referência de técnica continua saindo, a repetida também, e o limite é o de antes", [n([SUMIDA, SUMIDA, "gritoDeGuerra", "hbgt-", "<b>", null, OUTRA]), n(doze).length], [[SUMIDA, OUTRA], 12]);
  });
  await caso("J", async () => {
    const q = await abrir(), o = (await lerNa(q)).ficha.goblins, sem = copia(o); sem.tecnicasHb = [VIVA]; const v = (x) => JSON.stringify([q.R.calcular(x).atributos, q.R.tecnicasDe(x).map((y) => y.chave), q.R.resumoParaMesa(x).usos]);
    t.ok("J · nas contas e na mesa, é como se ela não estivesse", v(o) === v(sem) && q.R.tecnicasDe(o).filter((x) => x.concedida).map((x) => x.chave).join() === VIVA);
    const u = [SUMIDA, OUTRA, VIDRO].map((k) => q.R.usarTecnica(o, k, {}, null)); t.ok("  usar uma delas é recusado e não marca nada; a que tem definição funciona", u.every((x) => !x.ok && /não tem essa técnica/.test(x.motivo)) && !q.R.usoDiario(o, SUMIDA) && q.R.usarTecnica(o, VIVA, {}, null).ok);
  });
  await caso("K", async () => {
    const q = await abrir(), l = await lerNa(q), o = l.ficha.goblins; l.ficha.nome = "Antes da biblioteca"; await gravar(q, l); t.iguais("salvar antes de a biblioteca chegar não perde a referência", bloco().tecnicasHb, TODAS);
    q.C.registrarTecnicaHomebrew(q.C.normalizarTecnicaHomebrew({ nome: "Assobio de Vidro", homebrewId: "b7b7b7b7-sintetico", texto: "Outra, com o mesmo nome.", uso: "dia" })); t.ok("  outra técnica com o mesmo nome não toma o lugar", !q.R.temTecnica(o, VIDRO) && q.R.tecnicasDe(o).filter((x) => x.concedida).length === 1);
    await q.H.carregarBiblioteca(); t.ok("K · a definição volta com a biblioteca: vale de novo, sem conceder outra vez", q.R.temTecnica(o, VIDRO) && o.tecnicasHb.join() === TODAS.join());
    const u = q.R.usarTecnica(o, VIDRO, {}, null); t.ok("  mas o uso gasto hoje continua gasto", !u.ok && /já foi usada hoje/.test(u.motivo));
    q.R.novoDia ? q.R.novoDia(o, {}, () => 3) : (o.marcas.dia = {}); t.ok("  e no dia seguinte volta", q.R.usarTecnica(o, VIDRO, {}, null).ok);
    q.R.aplicarOperacao(o, "op-gob-vidro", () => ({ ok: true, eventos: [] })); l.ficha.goblins = o; await gravar(q, l); t.ok("  a cópia dela passa a ir com a ficha", !!bloco().homebrew.tecnicas[VIDRO]);
  });

  t.grupo("Técnica concedida sem definição · na tela");
  const montar = async (q, l, mais) => {
    const corpo = q.G.document.body, ctx = Object.assign({ ficha: l.ficha, personagemId: zug, podeEditar: () => true, emEdicao: () => true, ehDono: () => true, nomeDaCampanha: () => "", campanhaId: () => "", alterou() { ctx.mudou = 1; }, atualizar: () => ctx.redesenhar(), redesenhar() { while (corpo.firstChild) corpo.removeChild(corpo.firstChild); corpo.appendChild(q.G.RAMASecaoGoblinsTecnicas.aba(ctx)); } }, mais); ctx.redesenhar(); await respira();
    const painel = () => corpo.querySelectorAll(".r-painel").find((x) => /Técnicas concedidas pela mesa/.test(x.textContent)); ctx.itens = () => (painel() ? painel().querySelectorAll(".gob-tecnica") : []).map((n) => ({ n, diz: n.textContent, botoes: n.querySelectorAll("button") })); return ctx;
  };
  await caso("L", async () => {
    restaurar(CENA); const q = await abrir(), l = await lerNa(q); q.rede.cortar.listar_homebrew = 99; const ctx = await montar(q, l), it = ctx.itens();
    t.iguais("a seção mostra as quatro, na ordem; sem definição, só dá para tirar", it.map((x) => [/indisponível/.test(x.diz), x.botoes.map((b) => /^Tirar/.test(b.textContent) || (b.getAttribute("aria-label") || "").startsWith("Tirar") ? "tirar" : "usar").join()]), [[true, "tirar"], [false, "usar,tirar"], [true, "tirar"], [true, "tirar"]]);
    clicar(it[0].botoes.pop()); await respira(); await gravar(q, l); const b = bloco();
    t.iguais("L · tirar uma tira só ela", [b.tecnicasHb, Object.keys(b.homebrew.tecnicas), b.marcas.dia["tecnica:" + VIDRO]], [[VIVA, VIDRO, OUTRA], [VIVA], true]);
    const r = await montar(q, await lerNa(q), { podeEditar: () => false, emEdicao: () => false }); t.iguais("  quem só lê vê as indisponíveis, sem botão nenhum", r.itens().map((x) => x.botoes.length), [0, 0, 0]);
  });
  await caso("biblioteca depois", async () => {
    restaurar(CENA); const q = await abrir(), l = await lerNa(q); let solta; q.rede.depois.listar_homebrew = () => new Promise((r) => { solta = r; }); const ctx = await montar(q, l); await respira(40); const antes = ctx.itens()[2].diz; solta(); await respira(60); const depois = ctx.itens()[2];
    t.iguais("a biblioteca chegando com a seção aberta: a dela aparece com nome, texto e o uso gasto; as outras esperam", [/indisponível/.test(antes), /^Assobio de Vidro/.test(depois.diz), /usada hoje/.test(depois.diz), ctx.itens().map((x) => /indisponível/.test(x.diz))], [true, true, true, [true, false, false, true]]);
  });

  t.grupo("Técnica concedida sem definição · arquivo e mesa");
  await caso("N", async () => {
    restaurar(CENA); const q = await abrir(), tela = await daTela("paginas/perfil", ["importarFicha"], { global: q.G, UI: q.G.RAMAUI, U: q.G.RAMAUtil, location: q.G.location }), arq = copia(q.G.RAMAValidacao.exportar("personagem", q.F.normalizarFicha(gravado()))), antes = new Set(linhasDe("PERSONAGENS").map((x) => x.id));
    tela.importarFicha(); await respira(); const cx = q.G.document.body.querySelectorAll(".r-modal").pop().querySelector("textarea"); cx.value = JSON.stringify(arq); cx.dispatchEvent(new q.G.Event("input")); await respira(); await q.naJanela(/^Importar$/); await respira(40);
    const nova = linhasDe("PERSONAGENS").find((x) => !antes.has(x.id)), b = bloco(nova.id), r = await abrir(); t.iguais("N · exportar e importar: as referências vêm, e só a que tem cópia vale", [b.tecnicasHb, r.R.tecnicasDe((await lerNa(r, nova.id)).ficha.goblins).filter((x) => x.concedida).map((x) => x.chave)], [TODAS, [VIVA]]);
  });
  await caso("O", async () => {
    restaurar(CENA); const m = novaMesa(ana, "Covil", { sistema: "goblins" }); bom(ana({ acao: "salvar_participantes", campanhaId: m, membros: [conta(beto)] })); bom(beto({ acao: "vincular_personagem", campanhaId: m, personagemId: zug }));
    globalThis.roladorDeGoblins = () => 6; bom(ana({ acao: "goblins_operar", campanhaId: m, opId: "op-gob-0000001", operacao: { tipo: "progressao", personagem: zug, oponente: "" } })); delete globalThis.roladorDeGoblins;
    t.iguais("O · uma ação da mesa muda o nível e não tira nada", [bloco().nivel, bloco().tecnicasHb, bloco().marcas.dia["tecnica:" + VIDRO]], [2, TODAS, true]);
  });
  if (Deno.args.includes("--custo")) { restaurar(CENA); const q = await abrir(), l = await lerNa(q); l.ficha.nome = "Zug"; cen.ambiente.contador.zerar(); await gravar(q, l); const c = cen.ambiente.contador.instantaneo(); console.log("  salvar um goblin: " + (c.getValues + c.batchGet) + " leituras, " + (c.setValues + c.appendRow) + " gravações, " + c.chamadasSheets + " viagens"); }
}

console.log(`\n${FORTE}${passaram} ok${FIM}, ${falharam ? VERMELHO : ""}${falharam} falha(s)${FIM}.`);
if (falharam) Deno.exit(1);
