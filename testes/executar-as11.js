/* =====================================================================
   R.A.M.A. — testes do Arquivos Secretos 11: Gaudérios e as Estradas
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-as11.js

   O suplemento e a fonte (Gaudério Abutre, que saiu dos Extras para o
   AS11, e a motocicleta republicada, uma identidade só), os veículos de viagem, encontros e acidentes pelo
   módulo compartilhado (js/ordem/viagens.js), as regalias novas nos
   Veículos Operacionais (vagas em terços e reservas), os aliados Bruna,
   Nicole e Rômulo, o Limite de Dados (fichas e ameaças, com a Fonte do
   Medo) e o que sobra de viagens e fichas de quando o RAMA conduzia a
   missão pronta do livro. Sem DOM e sem rede; dados sintéticos. O servidor tem os
   próprios testes (testes/viagens-backend.js).
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };

for (const caminho of ["js/config.js", "js/util.js", "js/sistemas.js", "js/suplementos.js", "js/dados.js", "js/habilidades.js",
  "js/ordem/catalogo.js", "js/ordem/pericias-usos.js", "js/ordem/poderes.js", "js/ordem/opcionais.js", "js/ordem/efeitos.js", "js/ordem/condicoes.js",
  "js/ordem/consumo.js", "js/ordem/inventario.js", "js/ordem/personalizacao.js", "js/ordem/aprendizado.js",
  "js/ordem/progressao.js", "js/ordem/biblioteca.js", "js/ordem/mesa-regras.js", "js/ordem/regras.js",
  "js/ordem/arquivo3.js", "js/ordem/viagens.js",
  "js/criaturas.js", "js/testes-universais.js", "js/ficha.js",
  "js/ordem/criaturas-dados.js", "js/ordem/criaturas.js"]) {
  (0, eval)(await Deno.readTextFile(new URL("../" + caminho, import.meta.url)));
}

const G = globalThis;
const C = G.RAMAOrdemCatalogo, R = G.RAMAOrdemRegras, A3 = G.RAMAOrdemArquivo3, V = G.RAMAViagens, S = G.RAMASuplementos, OP = G.RAMAOrdemOpcionais;
const F = G.RAMAFicha;

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const falhas = [];
const t = {
  grupo(titulo) { console.log(`\n${FORTE}${titulo}${FIM}`); },
  ok(nome, condicao, detalhe) {
    if (condicao) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${nome}`); }
    else { falharam++; falhas.push(nome); console.log(`  ${VERMELHO}FALHOU${FIM} ${nome}${detalhe ? `  ${CINZA}${detalhe}${FIM}` : ""}`); }
  },
  igual(nome, obtido, esperado) {
    const a = JSON.stringify(obtido), b = JSON.stringify(esperado);
    t.ok(nome, a === b, a === b ? "" : `obtido ${a}, esperado ${b}`);
  },
};
const ATR = { agi: 2, for: 2, int: 2, pre: 1, vig: 2 };
function ficha(extra) {
  const o = R.fichaVazia();
  Object.keys(extra || {}).forEach((k) => { o[k] = extra[k]; });
  return R.normalizar(JSON.parse(JSON.stringify(o)));
}
function volta(o) { return R.normalizar(JSON.parse(JSON.stringify(o))); }

/* Um rolador determinístico para as operações. */
let fila = [];
const rolar = () => (fila.length ? fila.shift() : 1);
let nOp = 0;
const ctxDe = (papel, meus) => ({ papel, autor: "u1", autorNome: "Mestra", meus: meus || [], personagens: [{ id: "pA", nome: "Ana" }, { id: "pB", nome: "Beto" }, { id: "pC", nome: "Caio" }],
  vinculados: {}, rolar, agora: "2026-11-28T12:00:00.000Z", opId: "op" + (++nOp) + "-xxxxxxxx" });

t.grupo("Suplemento e fonte");
{
  t.ok("ordem.as11 no cadastro, com a fonte AS11 e a ferramenta Viagens", !!S.de("ordem.as11") && S.de("ordem.as11").fontes[0] === "AS11" && S.daFerramenta("ordem", "viagens").id === "ordem.as11");
  t.ok("o livro AS11 (v1.0) entre as fontes do catálogo", C.LIVROS.some((l) => l.sigla === "AS11" && l.edicao === "v1.0"));
  t.ok("a ferramenta começa desligada mesmo com o suplemento (precisa do mestre)", S.ferramentaLiberada("ordem", "viagens", null) === true && G.RAMASistemas.mecanicas("ordem").some((m) => m.chave === "viagens"));
  const sis = await Deno.readTextFile(new URL("../backend/Sistemas.gs", import.meta.url));
  t.ok("o servidor conhece ordem.as11 e a mecânica viagens", /ordem\.as11/.test(sis) && /'viagens'/.test(sis));
}

t.grupo("Gaudério Abutre no AS11 e a motocicleta republicada");
{
  const g = C.origem("gauderioAbutre");
  t.ok("uma origem só, agora com a fonte AS11, p. 63 (saiu dos Extras)", C.ORIGENS.filter((o) => o.chave === "gauderioAbutre").length === 1 && g.fonte === "AS11" && g.pagina === 63 && !g.material);
  t.igual("a referência é o AS11", C.referencia(g), "Arquivos Secretos 11, p. 63");
  S.definirContexto({ sistema: "ordem", ficha: ["ordem.as11"], campanha: null });
  t.ok("com o AS11 ligado: escolhível", C.fonteLiberada(g));
  S.definirContexto({ sistema: "ordem", ficha: ["ordem.extra"], campanha: null });
  t.ok("só com os Extras: fora das novas escolhas", !C.fonteLiberada(g));
  S.definirContexto({ sistema: "ordem", ficha: null, campanha: null });
  const o = ficha({ classe: "combatente", origem: "gauderioAbutre", nex: 5, atributos: ATR });
  t.ok("ficha antiga com a origem abre igual (a mesma chave, as perícias da origem)", o.origem === "gauderioAbutre" && C.origem(o.origem).pericias.join(",") === "luta,pilotagem");
  const moto = A3.MODELOS_VEICULO.filter((m) => m.chave === "motoGauderios");
  t.ok("a motocicleta é um modelo só, com a republicação (AS11 p. 57)", moto.length === 1 && moto[0].republicacoes[0].pagina === 57);
}

t.grupo("Veículos de viagem (p. 37)");
{
  t.igual("17 modelos", V.VEICULOS.length, 17);
  const carro = V.POR_VEICULO.carroPopular;
  t.ok("carro popular: proporções 2, 4 passageiros, 600 km, categoria II", carro.proporcoes === 2 && carro.passageiros === 4 && carro.autonomia === 600 && carro.categoria === "II");
  t.ok("cavalo: 50 km/dia (30 com passageiro), sem categoria, Adestramento", V.POR_VEICULO.cavalo.porDia === 50 && V.POR_VEICULO.cavalo.porDiaComPassageiro === 30 && V.POR_VEICULO.cavalo.categoria === "" && V.POR_VEICULO.cavalo.pericia === "adestramento");
  t.ok("nenhum modelo de viagem tem PV, Defesa ou RD", V.VEICULOS.every((m) => m.pv === undefined && m.defesa === undefined && m.rd === undefined));
  t.igual("carro elétrico com Painéis Solares: 350 → 700 km", [V.autonomiaMaxima({ modelo: "carroEletrico", equipamentos: [] }), V.autonomiaMaxima({ modelo: "carroEletrico", equipamentos: ["paineisSolares"] })], [350, 700]);
  t.igual("vazamento: metade", V.autonomiaMaxima({ modelo: "carroPopular", equipamentos: [], vazamento: true }), 300);
  t.igual("modelos do AS3 da viagem batem com os de arquivo3.js", Object.keys(V.MODELOS_AS3).every((k) => { const m = A3.MODELOS_VEICULO.filter((x) => x.chave === k)[0]; return m && m.pv === V.MODELOS_AS3[k].pv && m.categoria === V.MODELOS_AS3[k].categoria; }), true);
  t.igual("as regalias do AS11 da viagem são as de arquivo3.js (menor e limite)", V.CHAVES_AS11.every((k) => { const d = A3.POR_REGALIA[k], x = V.REGALIAS_NA_VIAGEM[k]; return d && d.fonte === "AS11" && !!d.menor === !!x.menor && (d.maximo || 1) === (x.maximo || 1); }), true);
}

t.grupo("Itinerários (p. 38–39)");
{
  const tipos = (m, v) => V.etapasDoModulo(m, v).map((e) => e.tipo).join(",");
  t.igual("curta: partida → encontro → chegada", tipos("curta", "imprudente"), "partida,encontro,chegada");
  t.igual("média padrão: dois encontros com uma parada", tipos("media", "padrao"), "partida,encontro,parada,encontro,chegada");
  t.igual("média imprudente: sem a parada", tipos("media", "imprudente"), "partida,encontro,encontro,chegada");
  t.igual("longa padrão: três encontros e duas paradas, de manhã à madrugada", V.etapasDoModulo("longa", "padrao").map((e) => e.tipo + (e.periodo ? ":" + e.periodo : "")).join(","),
    "partida:manhã,encontro,parada:tarde,encontro,parada:noite,encontro,chegada:madrugada");
  t.igual("longa imprudente: dois encontros, parada à tarde sem interlúdio, chegada à noite", V.etapasDoModulo("longa", "imprudente").map((e) => e.tipo + (e.periodo ? ":" + e.periodo : "")).join(","),
    "partida:manhã,encontro,parada:tarde,encontro,chegada:noite");
}

t.grupo("Encontros e acidentes (p. 44–55)");
{
  t.igual("tabela principal: 1 acidente, 2–60 nada, 98 ambiental + veículo", [V.linhaPrincipal(1)[2], V.linhaPrincipal(60)[2], V.linhaPrincipal(98)[2]], [["acidente"], [], ["ambiental", "veiculo"]]);
  const pneu = V.eventoDaTabela("veiculo", 2);
  t.ok("d100 98 com bicicleta: o problema no veículo é inaplicável", !V.aplicabilidade(pneu, { modelo: "bicicleta", equipamentos: [] }, {}).aplicavel);
  t.ok("  e o ambiental continua", V.aplicabilidade(V.eventoDaTabela("ambiental", 15), { modelo: "bicicleta", equipamentos: [] }, {}).aplicavel);
  t.ok("câmbio: carro elétrico é imune", !V.aplicabilidade(V.eventoDaTabela("veiculo", 11), { modelo: "carroEletrico", equipamentos: [] }, {}).aplicavel);
  t.ok("falha eletrônica: carro velho é imune; Painéis Solares evitam", !V.aplicabilidade(V.eventoDaTabela("veiculo", 17), { modelo: "carroVelho", equipamentos: [] }, {}).aplicavel &&
    !V.aplicabilidade(V.eventoDaTabela("veiculo", 16), { modelo: "carroPopular", equipamentos: ["paineisSolares"] }, {}).aplicavel);
  t.ok("temperatura extrema: ar-condicionado evita", !V.aplicabilidade(V.eventoDaTabela("ambiental", 3), { modelo: "carroPopular", equipamentos: ["arCondicionado"] }, {}).aplicavel);
  const comp = V.composicaoDoAcidente(27, { imprudente: true }, 2, V.outroPorChave("jipe"), []);
  t.igual("carro (2) contra jipe (3), Pilotagem 27, imprudente: 27 − 5 − 1 = 21", comp.total, 21);
  t.ok("  colisão lateral, 10d6 de impacto por ocupante", comp.resultado.chave === "lateral" && comp.resultado.dano === 10);
  t.igual("zero ou negativo é colisão frontal (extensão da tabela)", [V.resultadoDoAcidente(0).chave, V.resultadoDoAcidente(-4).chave, V.resultadoDoAcidente(41).chave], ["frontal", "frontal", "livre"]);
  t.igual("d100 do outro envolvido: 72 carro elétrico, 99 cavalo com ginete", [V.outroEnvolvido(72).nome, V.outroEnvolvido(99).proporcoes], ["Carro elétrico", 1]);
  t.ok("Sensores e câmeras entram na composição (+2)", V.composicaoDoAcidente(20, {}, 2, null, ["sensoresECameras"]).total === 22);
}

t.grupo("Regalias novas nos Veículos Operacionais (p. 56–57)");
{
  const v = A3.novoVeiculo("categoria2");
  t.igual("categoria II: uma vaga", A3.MODELOS_VEICULO[0].regalias, 1);
  ["airbag", "gps", "estepe"].forEach((k) => { const c = A3.cabeRegalia(v, k); if (c.ok) A3.trocarRegalias(v, v.regalias.concat([{ chave: k }])); });
  t.igual("três menores cabem na vaga e a ocupam", [v.regalias.length, A3.vagasUsadas(v.regalias).vagas], [3, 1]);
  t.ok("uma quarta menor já não cabe", !A3.cabeRegalia(v, "arCondicionado").ok);
  t.ok("nem uma inteira", !A3.cabeRegalia(v, "janelasBlindadas").ok);
  const v2 = A3.normalizarVeiculo(JSON.parse(JSON.stringify(v)));
  t.ok("reabrir o veículo mantém as escolhas e a reserva do estepe", v2.regalias.length === 3 && v2.reservas.estepe === 1);
  const v3 = A3.novoVeiculo("categoria4");
  v3.combustivel = 2; v3.pvAtual = 150;
  A3.trocarRegalias(v3, [{ chave: "estepe" }, { chave: "estepe" }, { chave: "extintor" }]);
  t.ok("instalar conserva combustível e PV; cada estepe traz a sua unidade", v3.combustivel === 2 && v3.pvAtual === 150 && v3.reservas.estepe === 2 && v3.reservas.extintor === 1);
  t.ok("usar um estepe é explícito", A3.mexerReserva(v3, "estepe", -1).ok && v3.reservas.estepe === 1);
  t.ok("repor até o limite das aquisições", A3.mexerReserva(v3, "estepe", 1).ok && !A3.mexerReserva(v3, "estepe", 1).ok);
  t.ok("estepe: no máximo 3 aquisições", A3.normalizarVeiculo({ id: "v-x", modelo: "categoria4", regalias: [1, 2, 3, 4].map(() => ({ chave: "estepe" })) }).regalias.length === 3);
  t.ok("Carrinho Lateral só na moto", !A3.cabeRegalia(A3.novoVeiculo("categoria3"), "carrinhoLateral").ok && A3.cabeRegalia({ modelo: "motoGauderios", regalias: [{ chave: "arsenalSecreto" }] }, "carrinhoLateral").ok);
  t.ok("Sensores e câmeras: +2 em Pilotagem nas contas do veículo", A3.contasDoVeiculo(A3.normalizarVeiculo({ id: "v-s", modelo: "categoria3", regalias: [{ chave: "sensoresECameras" }] })).pilotagem === 2);
}

t.grupo("Aliados: Bruna, Nicole e Rômulo");
{
  const sem = ficha({ classe: "combatente", origem: "academico", nex: 5, atributos: ATR });
  const base = R.bonusDePericia(sem, "pilotagem").total;
  const dBase = R.dadosDoTeste(sem, "pilotagem").quantos;
  t.ok("Bruna acompanhando agente sem Pilotagem: considerado treinado", A3.acompanhar(sem, "al-b", "as11.criatura.bruna-machado-aliado", "Bruna", true).ok &&
    R.bonusDePericia(volta(sem), "pilotagem").total - base === C.grau("treinado").bonus && R.dadosDoTeste(volta(sem), "pilotagem").quantos === dBase);
  const com = ficha({ classe: "combatente", origem: "academico", nex: 5, atributos: ATR, pericias: { pilotagem: "treinado" } });
  const b2 = R.bonusDePericia(com, "pilotagem").total, d2 = R.dadosDoTeste(com, "pilotagem").quantos;
  A3.acompanhar(com, "al-b", "as11.criatura.bruna-machado-aliado", "Bruna", true);
  t.ok("já treinado: +1d20 e o grau original", R.dadosDoTeste(volta(com), "pilotagem").quantos - d2 === 1 && R.bonusDePericia(volta(com), "pilotagem").total === b2);
  t.ok("Rômulo tem os mesmos efeitos, de propósito", JSON.stringify(A3.EFEITOS_DE_ALIADO["as11.criatura.romulo-machado-aliado"].efeitos) === JSON.stringify(A3.EFEITOS_DE_ALIADO["as11.criatura.bruna-machado-aliado"].efeitos));
  t.ok("Nicole: Artes (ou +1d20) e o Ajuda Como Dá marcado", A3.EFEITOS_DE_ALIADO["as11.criatura.nicole-oliva-aliado"].efeitos[0].pericias[0] === "artes" && A3.EFEITOS_DE_ALIADO["as11.criatura.nicole-oliva-aliado"].ajudaComoDa);
  const lista = G.RAMAOrdemCriaturasDados.criaturas.filter((c) => /^as11\.criatura\./.test(c.id));
  t.ok("os três perfis na biblioteca, com a fonte AS11 e a página", lista.length === 3 && lista.every((c) => c.livro === "AS11" && c.pagina >= 92 && c.aliada));
  t.ok("Troca Tiro e Dá Porrada custa 1 PE e rola 1d6 (botão no resultado do teste)", lista.filter((c) => /Bruna/.test(c.nome))[0].habilidades.some((h) => /Troca Tiro/.test(h.nome) && h.custo === "1 PE"));
}

t.grupo("Limite de Dados (p. 103–104, regra da comunidade)");
{
  const r = OP.regra("limiteDeDados");
  t.ok("regra opcional desligada por padrão, marcada como da comunidade (Luna Moth)", r && r.fa && /Luna Moth/.test(r.fa.autor) && !OP.ligada(R.fichaVazia(), "limiteDeDados"));
  const atr = { agi: 2, for: 5, int: 2, pre: 1, vig: 2 };
  const o = ficha({ classe: "combatente", origem: "academico", nex: 5, atributos: atr, opcionais: { limiteDeDados: true } });
  /* +2d20 em Atletismo e –2d20 nos testes, por efeitos de ficha. */
  o.condicoes.efeitos = [];
  const pericia = (oo) => R.dadosDoTeste(oo, "atletismo", { atributo: "for" }, 7);
  const semLimite = ficha({ classe: "combatente", origem: "academico", nex: 5, atributos: atr });
  t.igual("sem a regra, 7 dados", R.dadosDoTeste(semLimite, "atletismo", { atributo: "for" }, 7).expressao, "7d20");
  t.igual("com a regra, 7 positivos viram 5", pericia(o).expressao, "5d20");
  const d = R.dadosDoTeste(o, "atletismo", { atributo: "for", parcelasDeDados: [{ rotulo: "Penalidade", valor: -2 }] }, 7);
  t.igual("7 positivos e –2d20: 3d20, fica com o maior", d.expressao, "3d20");
  t.ok("  a composição mostra o corte", d.parcelas.some((p) => p.rotulo === "Limite de Dados"));
  t.igual("resultado –2: 4d20, fica com o menor", R.expressaoDosDados(o, -2), "-4d20");
  t.igual("–3 ou menos: 5d20, o menor", [R.expressaoDosDados(o, -3), R.expressaoDosDados(o, -6)], ["-5d20", "-5d20"]);
  t.igual("sem a regra, –6 continua –8d20", R.expressaoDosDados(semLimite, -6), "-8d20");
  t.igual("dado acrescentado depois (+1d20) respeita o limite", R.expressaoComDados(o, R.dadosDoTeste(o, "atletismo", { atributo: "for" }, 5), 1), "5d20");
  t.ok("o atributo continua 5 para o resto da ficha", R.atributo(o, "for") === 5);
}

t.grupo("Limite de Dados nas ameaças (painel de criatura)");
{
  (0, eval)(await Deno.readTextFile(new URL("../js/criatura-painel.js", import.meta.url)).catch(() => ""));
  const L = G.RAMACriaturaPainel && G.RAMACriaturaPainel.limitarExpressao;
  if (!L) t.ok("painel de criatura carregado", false);
  else {
    t.igual("atributo 7: 7d20+10 → 5d20+10", L("7d20+10", true, false).expressao, "5d20+10");
    t.ok("  com a nota da regra", /Limite de Dados/.test(L("7d20+10", true, false).nota));
    t.igual("Enigma de Medo pendente: Fonte do Medo, rola os 7", L("7d20+10", true, true).expressao, "7d20+10");
    t.ok("  com a nota da Fonte do Medo", /Fonte do Medo/.test(L("7d20+10", true, true).nota));
    t.igual("regra desligada: nada muda", L("7d20+10", false, false).expressao, "7d20+10");
    t.igual("negativos: −7d20 → −5d20", L("-7d20", true, false).expressao, "-5d20");
  }
}

t.grupo("Uma viagem de antes, com a missão pronta em andamento");
{
  const bruto = JSON.parse(await Deno.readTextFile(new URL("fixtures/viagem-antiga.json", import.meta.url)));
  const e = V.normalizar(bruto), vg = V.viagemAtual(e), velha = bruto.viagens.find((x) => x.id === vg.id);
  t.ok("a viagem abre, com o veículo, o encontro rolado e os registros", vg.veiculos.length === 1 && vg.encontros.length === velha.encontros.length && vg.registros.length === velha.registros.length);
  t.ok("a outra viagem não muda", JSON.stringify(e.viagens[0].etapas) === JSON.stringify(V.normalizar({ viagens: [bruto.viagens[0]] }).viagens[0].etapas));
  t.igual("as notas do mestre ficam, as da viagem e as da missão", vg.notas, "Nota da viagem. · Nota da missão. · Fecharam o caso.");
  t.ok("do roteiro ficam só as etapas já percorridas; o que era da missão sai", !vg.carcacas && vg.etapas.every((x) => x.tipo !== "cena") && vg.etapas.filter((x) => !x.feita).length === 0 && vg.etapas.length === 5);
  t.igual("abrir de novo o que foi gravado não muda mais nada", V.normalizar(JSON.parse(JSON.stringify(e))), e);
  const ap = (op) => V.aplicar(e, op, ctxDe("mestre"));
  for (const tipo of ["carcacas_iniciar", "perseguicao", "cena", "decisao", "caca_gastar", "sonnenblume", "passageiro", "rodada_fim", "missao_encerrar"]) {
    const antes = JSON.stringify(e), r = ap({ tipo, delta: 1, cena: 2, personagemId: "pA", item: "cuca", rodada: 1 });
    if (r.ok || JSON.stringify(e) !== antes) t.ok("a operação antiga “" + tipo + "” é recusada sem mudar nada", false, JSON.stringify(r));
  }
  t.ok("as operações que saíram são recusadas, sem mudar nada", true);
  const antiga = e.historico.find((h) => h.tipo === "decisao"), linhas = e.historico.length;
  t.ok("a linha antiga fica no histórico e não pode ser desfeita", !!antiga && !ap({ tipo: "desfazer", alvo: antiga.id }).ok && !antiga.desfeitoEm && e.historico.length === linhas);
  t.ok("e a viagem segue: etapa nova, avançar, desfazer e concluir", ap({ tipo: "etapa", acao: "inserir", etapa: "parada", rotulo: "Posto" }).ok && ap({ tipo: "avancar" }).ok &&
    ap({ tipo: "desfazer", alvo: e.historico.filter((h) => h.tipo === "avancar" && !h.desfeitoEm).pop().id }).ok && ap({ tipo: "concluir" }).ok && !!V.viagemAtual(e).concluida);
  t.ok("a vista de quem joga não traz nada da missão", !/carcacas|caca|Nota d/.test(JSON.stringify(Object.assign({}, V.vistaDoJogador(e), { historico: [] }))));
}

t.grupo("Ficha: schema e normalização");
{
  t.igual("schema 42", F.VERSAO_SCHEMA, 42);
  const de = (temporarios, dados) => ficha({ classe: "combatente", origem: "academico", nex: 5, atributos: ATR, temporarios,
    arquivo11: { temporarios: dados.map((d, i) => Object.assign({ id: "t" + i, recurso: "pe", valor: 2, origem: "Missão antiga", missao: "cv" }, d)), efeitos: [{ id: "e1", chave: "apfelstrudel", missao: "cv" }], usos: [] } });
  const o = de({ pv: 4, pe: 5, san: 0, defesa: 1 }, [{}]);
  t.igual("os temporários que a missão deu saem; os outros ficam", [o.temporarios.pe, o.temporarios.pv, o.temporarios.defesa, o.arquivo11], [3, 4, 1, undefined]);
  t.igual("  salvar e abrir de novo não tira mais nada", volta(o).temporarios, o.temporarios);
  t.igual("  o já gasto não vira negativo", de({ pv: 0, pe: 1, san: 0, defesa: 0 }, [{}]).temporarios.pe, 0);
  t.igual("  o que já tinha expirado ou sido desfeito não sai outra vez", de({ pv: 0, pe: 5, san: 0, defesa: 0 }, [{ expirado: "2026-12-01T12:00:00.000Z" }, { desfeito: true }]).temporarios.pe, 5);
}

console.log(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);
if (falharam) { console.log(falhas.map((f) => "  · " + f).join("\n")); Deno.exit(1); }
