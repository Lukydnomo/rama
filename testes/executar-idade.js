/* =====================================================================
   R.A.M.A. — testes: Personagens de Idade Variada (Ordem Paranormal RPG, p. 172-174)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-idade.js

   As faixas e as fronteiras, o escopo (agente em Somente NEX e Nível +
   NEX; Mundano, Sobrevivente e Patentes só informativa), o bônus inicial
   de Maduro/Idoso aplicado UMA vez (reabrir, religar e trocar a forma de
   progressão não duplicam), Frágil e Melancólico por degrau, os efeitos
   no lugar certo (resistência não vira Bloqueio; "em testes" não muda
   Esquiva), benefícios de origem de Criança/Adolescente, Vivência,
   Decrepitude, envelhecer × corrigir, e a ficha antiga sem idade igual.
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };
const ARQ = ["js/config.js", "js/util.js", "js/sistemas.js", "js/dados.js", "js/habilidades.js",
  "js/ordem/catalogo.js", "js/ordem/elementos.js", "js/ordem/pericias-usos.js", "js/ordem/poderes.js", "js/ordem/opcionais.js", "js/ordem/idade.js", "js/ordem/efeitos.js", "js/ordem/condicoes.js",
  "js/ordem/consumo.js", "js/ordem/inventario.js", "js/testes-universais.js", "js/ficha.js", "js/ordem/personalizacao.js", "js/ordem/aprendizado.js", "js/ordem/progressao.js", "js/ordem/ramificacao.js",
  "js/ordem/habilidades-classe.js", "js/ordem/homebrew-ordem.js", "js/ordem/biblioteca.js", "js/ordem/mesa-regras.js", "js/ordem/regras.js", "js/ordem/rituais.js", "js/criaturas.js", "js/validacao.js", "js/homebrew-adaptadores.js",
  "js/exportar/motor.js", "js/exportar/modelo-ordem.js"];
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
const G = globalThis, C = G.RAMAOrdemCatalogo, R = G.RAMAOrdemRegras, E = G.RAMAOrdemProgressao, OP = G.RAMAOrdemOpcionais, ID = G.RAMAOrdemIdade, F = G.RAMAFicha, V = G.RAMAValidacao;
const copia = (x) => JSON.parse(JSON.stringify(x));
const ATR = { agi: 2, for: 1, int: 1, pre: 2, vig: 2 };
/* Uma ficha "criada" com a regra: o que a criação grava (informado → final). */
function criada(anos, extra) {
  const o = R.normalizar(Object.assign({ classe: "combatente", origem: "academico", nex: 5, atributos: copia(ATR), opcionais: { idadeVariada: true } }, extra || {}));
  o.idade = { anos: anos, faixaCriacao: ID.faixaDe(anos).chave, perfilCriacao: "agente" };
  ID.sincronizarBonus(o);
  return R.normalizar(copia(o));
}

t.grupo("Faixas e fronteiras");
t.iguais("12/13, 16/17, 24/25, 44/45, 64/65", [12, 13, 16, 17, 24, 25, 44, 45, 64, 65].map((a) => ID.faixaDe(a).chave),
  ["crianca", "adolescente", "adolescente", "jovem", "jovem", "adulto", "adulto", "maduro", "maduro", "idoso"]);
t.ok("menos de 9 anos: nenhuma faixa (nada inventado)", ID.faixaDe(8) === null && ID.faixaDe("") === null);
t.ok("a regra está registrada, desligada por padrão, na categoria Personagem", !!OP.regra("idadeVariada") && !OP.ligada(R.normalizar({}), "idadeVariada") && OP.categoriaDe("idadeVariada").chave === "personagem");

t.grupo("Ficha antiga e idade informativa");
const antiga = R.normalizar({ classe: "combatente", origem: "academico", nex: 20, atributos: copia(ATR) });
t.ok("ficha sem idade: o campo nem existe", !("idade" in antiga));
const setenta = R.normalizar({ classe: "combatente", origem: "academico", nex: 20, atributos: copia(ATR), idade: { anos: 70 } });
const ca = R.calcular(antiga), c70 = R.calcular(setenta);
t.iguais("70 anos com a regra desligada: nada muda (PV, PE, Defesa, deslocamento)", [c70.pv.total, c70.pe.total, c70.defesa.total, c70.deslocamento.total], [ca.pv.total, ca.pe.total, ca.defesa.total, ca.deslocamento.total]);
t.ok("  e nenhuma vaga de idade", !E.vagas(setenta).some((v) => /^i\./.test(v.id)));
const mundano = R.normalizar({ classe: "mundano", origem: "academico", atributos: copia(ATR), opcionais: { idadeVariada: true }, idade: { anos: 70, faixaCriacao: "idoso", perfilCriacao: "mundano" } });
t.ok("Mundano: escopo informativo, com o motivo", !ID.escopo(mundano).mecanico && /informativa/.test(ID.escopo(mundano).motivo) && !ID.ativa(mundano));
const pat = R.normalizar({ classe: "combatente", origem: "academico", atributos: copia(ATR), opcionais: { idadeVariada: true, evolucaoPatentes: true }, idade: { anos: 70, faixaCriacao: "idoso", perfilCriacao: "agente" } });
t.ok("Evolução por Patentes: informativa, sem bônus", !ID.ativa(pat) && ID.bonusDesejado(pat) === null);

t.grupo("Maduro e Idoso · Somente NEX");
const mad = criada(50);
t.iguais("Maduro: NEX informado 5% → final 10%", [mad.nex, mad.idade.bonusInicial.informado, mad.idade.bonusInicial.delta], [10, 5, 5]);
t.ok("reabrir (normalizar e sincronizar de novo) mantém 10%", (() => { const x = R.normalizar(copia(mad)); ID.sincronizarBonus(x); ID.sincronizarBonus(x); return x.nex === 10; })());
t.ok("Maduro: duas desvantagens a escolher", ID.quantasDesvantagens(mad) === 2 && E.vagas(mad).some((v) => v.id === "i.desvantagens"));
t.ok("  e a progressão completa de NEX 10% (trilha na vaga d2)", E.vagas(mad).some((v) => v.id === "d2.trilha"));
const ido = criada(70);
t.iguais("Idoso: NEX 5% → 15% (não soma o bônus de Maduro)", ido.nex, 15);
t.ok("Idoso não recebe Vivência", !E.vagas(ido).some((v) => v.id === "i.vivencia"));
t.ok("Idoso: três desvantagens", ID.quantasDesvantagens(ido) === 3);

t.grupo("Ligar, desligar e religar · sem duplicar");
const tog = copia(mad);
let r1 = ID.alternarRegra(tog, "idadeVariada", false, () => OP.definir(tog, "idadeVariada", false));
t.ok("desligar: NEX volta a 5%, a idade e a faixa ficam guardadas", r1.ok && tog.nex === 5 && tog.idade.anos === 50 && tog.idade.faixaCriacao === "maduro" && !tog.idade.bonusInicial, JSON.stringify(tog.idade) + " nex " + tog.nex);
let r2 = ID.alternarRegra(tog, "idadeVariada", true, () => OP.definir(tog, "idadeVariada", true));
t.ok("religar: NEX 10% de novo (uma vez)", r2.ok && tog.nex === 10);
ID.alternarRegra(tog, "idadeVariada", true, () => OP.definir(tog, "idadeVariada", true));
t.ok("religar duas vezes não soma outra vez", tog.nex === 10);
const ligNaFicha = R.normalizar({ classe: "combatente", origem: "academico", nex: 20, atributos: copia(ATR), idade: { anos: 50 } });
const rL = ID.alternarRegra(ligNaFicha, "idadeVariada", true, () => OP.definir(ligNaFicha, "idadeVariada", true));
t.ok("ligar numa ficha pronta registra a faixa e aplica o bônus uma vez (NEX 20% → 25%)", rL.ok && ligNaFicha.idade.faixaCriacao === "maduro" && ligNaFicha.nex === 25 && /20% → 25%/.test(rL.aviso || ""), rL.aviso);
t.ok("a simulação diz o que vai mudar antes de ligar", OP.consequenciasDe(R.normalizar({ classe: "combatente", origem: "academico", nex: 20, atributos: copia(ATR), idade: { anos: 70 } }), "idadeVariada", true).some((x) => /20% → 30%/.test(x)));

t.grupo("Nível + NEX");
const idoNivel = R.normalizar({ classe: "combatente", origem: "academico", nex: 0, nivel: 1, nivelDefinido: true, atributos: copia(ATR), opcionais: { idadeVariada: true, nexExperiencia: true } });
idoNivel.idade = { anos: 70, faixaCriacao: "idoso", perfilCriacao: "agente" };
ID.sincronizarBonus(idoNivel);
t.iguais("Idoso: nível 1 e exposição 0% → nível 3 e exposição 0%", [idoNivel.nivel, idoNivel.nex, R.exposicao(idoNivel)], [3, 0, 0]);
t.ok("  a idade não concede exposição nem afinidade por esse caminho", !E.vagas(idoNivel).some((v) => v.tipo === "afinidade" || v.tipo === "transcenderExposicao"));
const trocaForma = copia(mad);
ID.alternarRegra(trocaForma, "nexExperiencia", true, () => OP.definir(trocaForma, "nexExperiencia", true));
t.iguais("trocar para Nível + NEX numa ficha Maduro de NEX 10%: nível 2 (1 + 1) e exposição 5% (sem o bônus)", [trocaForma.nivel, trocaForma.nex, trocaForma.idade.bonusInicial.modo], [2, 5, "nivel"]);
ID.alternarRegra(trocaForma, "nexExperiencia", false, () => OP.definir(trocaForma, "nexExperiencia", false));
t.iguais("e voltar a Somente NEX: NEX 10% (o bônus volta ao NEX)", [trocaForma.nex, trocaForma.idade.bonusInicial.modo], [10, "nex"]);

t.grupo("Frágil e Melancólico, por degrau");
function comDesv(base, lista) { const x = copia(base); x.idade.desvantagens = lista; return R.normalizar(x); }
const n10 = R.normalizar({ classe: "combatente", origem: "academico", nex: 15, nivel: 10, nivelDefinido: true, atributos: copia(ATR), opcionais: { idadeVariada: true, nexExperiencia: true }, idade: { anos: 70, faixaCriacao: "jovem", perfilCriacao: "agente" } });
const n10f = comDesv(n10, ["fragil", "melancolico", "catarata"]);
const c10 = R.calcular(n10), c10f = R.calcular(n10f);
t.iguais("nível 10 (exposição 15%): Frágil –20 PV, Melancólico –10 PE", [c10f.pv.total - c10.pv.total, c10f.pe.total - c10.pe.total], [-20, -10]);
const pd = comDesv(n10, ["melancolico", "fragil", "gota"]); pd.opcionais.semSanidade = true;
const pd0 = copia(n10); pd0.opcionais.semSanidade = true;
t.iguais("com Jogando sem Sanidade, Melancólico vale para os PD (–10)", R.calcular(R.normalizar(pd)).pd.total - R.calcular(R.normalizar(pd0)).pd.total, -10);
const j5 = R.normalizar(Object.assign(copia(criada(20)), { idade: { anos: 70, faixaCriacao: "jovem", perfilCriacao: "agente" } }));
const nex5 = comDesv(j5, ["fragil", "melancolico", "catarata"]);
t.iguais("NEX 5% (1º degrau incluído): –2 PV e –1 PE", [R.calcular(nex5).pv.total - R.calcular(j5).pv.total, R.calcular(nex5).pe.total - R.calcular(j5).pe.total], [-2, -1]);

t.grupo("Efeitos no lugar certo");
const cri = criada(10);
const jov = criada(20);
const cc = R.calcular(cri), cj = R.calcular(jov);
t.iguais("Criança: Defesa +2, deslocamento 6 m (no lugar dos 9)", [cc.defesa.total - cj.defesa.total, cc.deslocamento.total], [2, 6]);
t.ok("  +5 em testes de resistência, numa conta separada", cc.resistencias.testes.total === 5 && cc.resistencias.testes.parcelas.some((p) => p.rotulo === "Sorte de Principiante"));
t.iguais("  o +5 de resistência NÃO entra no Bloqueio nem na Esquiva", [cc.bloqueio.total - cj.bloqueio.total, cc.esquiva.total - cj.esquiva.total], [0, 2]);
t.ok("  +5 em Furtividade (Pequeno)", R.bonusDePericia(cri, "furtividade", { itens: [] }).total - R.bonusDePericia(jov, "furtividade", { itens: [] }).total === 5);
const adol = criada(15);
t.iguais("Adolescente: +5 PE (Ímpeto Juvenil)", R.calcular(adol).pe.total - cj.pe.total, 5);
const adolPd = copia(adol); adolPd.opcionais.semSanidade = true; const jovPd = copia(jov); jovPd.opcionais.semSanidade = true;
t.iguais("  e +5 PD com Jogando sem Sanidade", R.calcular(R.normalizar(adolPd)).pd.total - R.calcular(R.normalizar(jovPd)).pd.total, 5);
const adu = comDesv(criada(30), ["juntasDuras"]);
const aduSem = criada(30);
t.iguais("Juntas Duras: –5 em testes de Reflexos e Acrobacia…", [R.bonusDePericia(adu, "reflexos", { itens: [] }).total - R.bonusDePericia(aduSem, "reflexos", { itens: [] }).total, R.bonusDePericia(adu, "acrobacia", { itens: [] }).total - R.bonusDePericia(aduSem, "acrobacia", { itens: [] }).total], [-5, -5]);
t.iguais("  …mas a Esquiva (valor de Reflexos) não muda", R.calcular(adu).esquiva.total, R.calcular(aduSem).esquiva.total);
const def = comDesv(criada(30), ["definhamento"]);
t.iguais("Definhamento: –5 em testes de Fortitude, Bloqueio igual", [R.bonusDePericia(def, "fortitude", { itens: [] }).total - R.bonusDePericia(aduSem, "fortitude", { itens: [] }).total, R.calcular(def).bloqueio.total - R.calcular(aduSem).bloqueio.total], [-5, 0]);
t.ok("  manobras: –5 só como penalidade de manobra (não em todo ataque)", ID.penalidadesDeManobra(def).length === 1 && R.bonusDePericia(def, "luta", { itens: [] }).total === R.bonusDePericia(aduSem, "luta", { itens: [] }).total);
const rab = comDesv(criada(30), ["rabugento"]);
t.iguais("Rabugento: –5 em Diplomacia e Vontade (Presença), Intimidação livre", ["diplomacia", "vontade", "intimidacao"].map((k) => R.bonusDePericia(rab, k, { itens: [] }).total - R.bonusDePericia(aduSem, k, { itens: [] }).total), [-5, -5, 0]);
const rabTroca = copia(rab); rabTroca.periciasAjustes = { diplomacia: { atributo: "int" }, luta: { atributo: "pre" } };
const rabT = R.normalizar(rabTroca);
t.iguais("  pelo atributo usado: Diplomacia com Intelecto livre; Luta com Presença –5", [R.bonusDePericia(rabT, "diplomacia", { itens: [] }).total - R.bonusDePericia(R.normalizar(Object.assign(copia(aduSem), { periciasAjustes: { diplomacia: { atributo: "int" } } })), "diplomacia", { itens: [] }).total,
  R.bonusDePericia(rabT, "luta", { itens: [] }).total - R.bonusDePericia(R.normalizar(Object.assign(copia(aduSem), { periciasAjustes: { luta: { atributo: "pre" } } })), "luta", { itens: [] }).total], [0, -5]);
t.ok("  e num teste de Presença puro", ID.modificadorDoAtributoPuro(rab, "pre").valor === -5 && !ID.modificadorDoAtributoPuro(rab, "int"));
const gota = comDesv(j5, ["gota", "pulmaoRuim"]);
t.ok("Gota e Pulmão Ruim: dano assistido pelo atributo do teste (Agi, For), nada em Presença", ID.danosNoTeste(gota, "agi")[0].chave === "gota" && ID.danosNoTeste(gota, "for")[0].chave === "pulmaoRuim" && !ID.danosNoTeste(gota, "pre").length);
t.iguais("  consultar a Esquiva não causa dano (a conta é igual)", R.calcular(gota).esquiva.total, R.calcular(j5).esquiva.total);
const dev = comDesv(criada(30), ["devagarJovem"]);
t.iguais("“Devagar, Jovem!”: deslocamento –3 m", R.calcular(dev).deslocamento.total - R.calcular(aduSem).deslocamento.total, -3);
const recur = comDesv(criada(30), ["recurvado"]);
t.ok("Recurvado: Pequeno para armas e manobras, sem Furtividade e sem os 6 m", ID.tamanhoPequeno(recur).fonte === "Recurvado" && R.bonusDePericia(recur, "furtividade", { itens: [] }).total === R.bonusDePericia(aduSem, "furtividade", { itens: [] }).total && R.calcular(recur).deslocamento.total === 9);
t.ok("Pequeno com arma de duas mãos: não pode usar, e o item fica", ID.restricaoDeArma(cri, "duasMaos").ok === false && ID.restricaoDeArma(cri, "umaMao").maos === 2);
t.ok("as parcelas citam a faixa e a desvantagem como origem", cc.defesa.parcelas.some((p) => p.rotulo === "Sorte de Principiante") && R.bonusDePericia(rab, "diplomacia", { itens: [] }).parcelas.some((p) => p.rotulo === "Rabugento"));
t.ok("desvantagens escolhidas além da faixa ficam guardadas, sem efeito", (() => { const x = comDesv(criada(30), ["catarata", "juntasDuras"]); return ID.desvantagensValendo(x).length === 1 && x.idade.desvantagens.length === 2; })());

t.grupo("Criança e Adolescente · benefícios da origem");
const crSem = copia(cri);
t.ok("Criança sem a escolha: o poder da origem fica suspenso e há pendência", !ID.recebePoderDeOrigem(crSem) && E.estado(crSem, null).pendencias.some((p) => p.id === "i.beneficiosOrigem"));
const crPer = copia(cri);
ID.definirBeneficiosOrigem(crPer, { pericias: ["ciencias"], poder: false });
const org = C.origem("academico");
t.ok("escolher só a perícia não concede o poder", !ID.recebePoderDeOrigem(crPer) && crPer.idade.periciasNaoRecebidas.indexOf(org.pericias.filter((k) => k !== "ciencias")[0]) >= 0, JSON.stringify(crPer.idade));
const outra = org.pericias.filter((k) => k !== "ciencias")[0];
crPer.pericias[outra] = "treinado"; crPer.pericias.ciencias = "treinado"; crPer.periciasDaOrigem = org.pericias.slice();
const crN = R.normalizar(copia(crPer));
t.ok("  a outra perícia da origem conta como destreinada enquanto a regra vale", R.grauDaPericia(crN, outra) === "destreinado" && R.grauDaPericia(crN, "ciencias") === "treinado");
const crOff = copia(crN); crOff.opcionais.idadeVariada = false;
t.ok("  desligar devolve (nada foi apagado)", R.grauDaPericia(R.normalizar(crOff), outra) === "treinado" && ID.recebePoderDeOrigem(R.normalizar(crOff)));
t.ok("conferir: Criança recebe exatamente 1; Adolescente 2", !ID.conferirBeneficios(1, org.pericias, { pericias: org.pericias, poder: false }).ok && ID.conferirBeneficios(2, org.pericias, { pericias: [org.pericias[0]], poder: true }).ok && ID.conferirBeneficios(2, org.pericias, { pericias: org.pericias, poder: false }).ok);

t.grupo("Vivência e Decrepitude");
const aduV = criada(30);
const vv = E.vagas(aduV).filter((v) => v.id === "i.vivencia")[0];
t.ok("Adulto: Vivência é uma vaga de poder de classe própria (i.vivencia)", !!vv && vv.tipo === "poderClasse");
const candV = E.candidatosPoderClasse(aduV, "i.vivencia", {});
t.ok("  com os candidatos e requisitos da classe", candV.length > 5 && candV.some((c) => !c.disponivel));
const okV = candV.filter((c) => c.disponivel)[0];
E.registrar(aduV, vv, { valor: okV.entrada.chave, opcoes: {} });
t.ok("  registrar não ocupa outra vaga e entra nos adquiridos", E.estado(aduV, null).adquiridos.some((a) => a.etapaId === "i.vivencia") && !E.estado(aduV, null).pendencias.some((p) => p.id === "i.vivencia"));
const idoso20 = criada(70);
const vAtr = E.vagas(idoso20).filter((v) => /^d\d+\.atributo$/.test(v.id))[0];
t.ok("Idoso (NEX 15%): ainda sem vaga de aumento", !vAtr);
const ido4 = copia(idoso20); ido4.nex = 20; const ido20 = R.normalizar(ido4);
const va = E.vagas(ido20).filter((v) => v.id === "d4.atributo")[0];
const ca2 = E.candidatosAtributo(ido20, "d4.atributo", {});
t.ok("Decrepitude: Agi, For e Vig recusados com o motivo; Int e Pre livres", ca2.filter((c) => ["agi", "for", "vig"].indexOf(c.atributo.chave) >= 0).every((c) => !c.disponivel && /Decrepitude/.test(c.motivos.join(" "))) && ca2.filter((c) => c.atributo.chave === "int")[0].disponivel);
E.registrar(ido20, va, { valor: "vig", opcoes: {} });
t.ok("  registrar Vigor mesmo assim: problema com o motivo", E.estado(ido20, null).problemas.some((p) => /Decrepitude/.test(p.motivos.join(" "))));

t.grupo("Envelhecer × corrigir");
const env = criada(40);
env.nex = 30;
ID.envelhecer(env, 46);
t.ok("envelhecer (Adulto → Maduro) em jogo: NEX igual, histórico gravado", env.nex === 30 && env.idade.faixaCriacao === "adulto" && env.idade.historico.length === 1 && env.idade.historico[0].degrau === 6);
t.ok("  agora são duas desvantagens (uma nova pendente)", ID.quantasDesvantagens(env) === 2);
t.ok("  e a Vivência continua (concessão preservada)", E.vagas(env).some((v) => v.id === "i.vivencia"));
ID.envelhecer(env, 70);
t.ok("envelhecer a Idoso: Decrepitude só depois do degrau em que envelheceu", ID.idosoDesde(env) === 6 && ID.restricaoDeAtributo(env, { id: "d4.atributo", degrau: 4 }) === null && !!ID.restricaoDeAtributo(env, { id: "d8.atributo", degrau: 8 }));
const cor = criada(30);
const sc = ID.corrigirCriacao(cor, 50);
t.ok("corrigir a criação (Adulto → Maduro): o bônus inicial entra uma vez", cor.idade.faixaCriacao === "maduro" && cor.nex === 10 && sc.mudou);
ID.corrigirCriacao(cor, 50);
t.ok("  corrigir de novo para a mesma idade não soma", cor.nex === 10);
ID.corrigirCriacao(cor, 70);
t.ok("  corrigir para Idoso: troca o bônus (+10), sem acumular os +5", cor.nex === 15);

t.grupo("Persistência e exportação");
const salvo = R.normalizar(JSON.parse(JSON.stringify(comDesv(criada(50), ["catarata", "tosse"]))));
t.ok("normalizar preserva idade, faixa, desvantagens e o bônus aplicado", salvo.idade.anos === 50 && salvo.idade.faixaCriacao === "maduro" && salvo.idade.desvantagens.length === 2 && salvo.idade.bonusInicial.delta === 5 && salvo.nex === 10);
const lixo = R.normalizar({ classe: "combatente", nex: 5, idade: { anos: "abc", desvantagens: ["inventada", "catarata", "catarata"], faixaCriacao: "anciao" } });
t.ok("lixo sai: desvantagem desconhecida, repetida, faixa inventada", JSON.stringify(lixo.idade) === '{"desvantagens":["catarata"]}', JSON.stringify(lixo.idade));
const fichaX = F.normalizarFicha({ tipoFicha: "ordem", nome: "Agente", ordem: copia(salvo) });
const volta = V.importado(JSON.parse(JSON.stringify(V.exportar("personagem", fichaX))));
t.ok("exportar/importar mantém a idade e a configuração", volta.ok && volta.dados.ordem.idade.anos === 50 && volta.dados.ordem.opcionais.idadeVariada === true && volta.dados.ordem.nex === 10);
t.ok("o resumo (exportação) traz idade, faixa e desvantagens", /50 anos · Maduro/.test(ID.resumo(salvo)) && /Catarata/.test(ID.resumo(salvo)));
const vmX = G.RAMAExportar.modeloDe("ordem").dados(fichaX);
t.ok("a exportação de Ordem (PDF/PNG) inclui a idade nos extras", vmX.extras.some((x) => x.titulo === "Idade" && /50 anos/.test(x.texto)), JSON.stringify(vmX.extras));
const vmAntiga = G.RAMAExportar.modeloDe("ordem").dados(F.normalizarFicha({ tipoFicha: "ordem", nome: "Antiga", ordem: copia(antiga) }));
t.ok("  ficha sem idade: nenhuma linha de idade", !vmAntiga.extras.some((x) => x.titulo === "Idade"));

console.log(`\n${FORTE}${passaram} ok${FIM}, ${falharam ? VERMELHO : ""}${falharam} falha(s)${FIM}.`);
if (falharam) Deno.exit(1);
