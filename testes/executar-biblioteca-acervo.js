/* =====================================================================
   R.A.M.A. — testes: o acervo da biblioteca, do lado da tela
   ---------------------------------------------------------------------
     deno run --allow-read testes/executar-biblioteca-acervo.js

   js/homebrew-acervo.js contra o backend de verdade (simulado): de onde
   vêm os registros, o ciclo de um favorito (o autor muda, esconde, publica
   de novo e exclui), a diferença entre referência e cópia, o que acontece
   quando uma leitura falha e o servidor de antes. Dados sintéticos.
   ===================================================================== */

import { ambiente, t, A, B, id, nomes, ch, op, criar, organizar, mover, fotografar, restaurar, linhasDe } from "./biblioteca-cenario.js";

globalThis.window = globalThis;
globalThis.document = { currentScript: null };
for (const c of ["js/util.js", "js/ordem-manual.js", "js/homebrew-arvore.js", "js/homebrew-organizador.js", "js/homebrew-acervo.js"]) (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url)));

const PRONTO = fotografar();
/* Uma tela aberta. `falha[acao]`: a próxima resposta daquela ação;
   `segura[acao]`: a próxima fica presa, já respondida, até `solta()`. */
function abrir(F = A, o = {}) {
  const d = { recusas: [], mudou: 0, falha: {}, pedidos: [], segura: {}, esquecidas: [], perdidas: [] };
  const manda = (acao, corpo) => {
    d.pedidos.push(acao);
    const chave = acao + (corpo.area === "publicas" ? ":publicas" : ""), presa = d.segura[chave];
    if (presa) { delete d.segura[chave]; const r = JSON.parse(JSON.stringify(F(Object.assign({ acao }, corpo)))); return new Promise((ok) => { presa.solta = () => { ok(r); return respira(); }; }); }
    if (d.falha[acao]) { const f = d.falha[acao]; delete d.falha[acao]; return Promise.resolve(f); }
    if (o.antigo && /^(biblioteca_homebrew|organizar_homebrew|previa_excluir_homebrew|visibilidade_homebrew)$/.test(acao)) return Promise.resolve({ ok: false, erro: "acao_desconhecida" });
    return Promise.resolve(F(Object.assign({ acao }, corpo)));
  };
  d.ac = globalThis.RAMAAcervoHomebrew.criar({
    api: {
      novaOperacao: op,
      bibliotecaHomebrew: (area) => manda("biblioteca_homebrew", { area }),
      listarHomebrew: (x) => manda("listar_homebrew", x),
      lerHomebrew: (homebrewId) => manda("ler_homebrew", { homebrewId }),
      visibilidadeHomebrew: (homebrewId, visibilidade, visto) => manda("visibilidade_homebrew", { homebrewId, visibilidade, visto }),
      excluirHomebrew: (homebrewId, visto) => manda("excluir_homebrew", { homebrewId, visto }),
      organizarHomebrew: (pedido, operacaoId, viu) => manda("organizar_homebrew", { pedido, operacaoId, viu }),
      previaExcluirHomebrew: (itens) => manda("previa_excluir_homebrew", { itens }),
      criarPastaHomebrew: (nome) => manda("criar_pasta_homebrew", { nome, operacaoId: op() }),
      renomearPastaHomebrew: (pastaId, nome) => manda("renomear_pasta_homebrew", { pastaId, nome }),
      excluirPastaHomebrew: (pastaId) => manda("excluir_pasta_homebrew", { pastaId }),
      moverHomebrew: (homebrewId, pastaId) => manda("mover_homebrew", { homebrewId, pastaId }),
    },
    esquecerImagens: (ids) => d.esquecidas.push(...ids), perdeu: (ids) => d.perdidas.push(...ids),
    esperar: () => Promise.resolve(), mudou: () => { d.mudou++; }, recusado: (r) => d.recusas.push(r.erro), incerto() {}, avisar() {}, pendente() {}, sobraram() {},
  });
  d.fav = (nome) => d.ac.registro(ch("*" + nome));
  d.prende = (acao) => d.segura[acao] = {};
  return d;
}
const respira = () => new Promise((r) => setTimeout(r, 5));
const salvar = (F, dados) => F({ acao: "salvar_homebrew", operacaoId: op(), dados });
const ler = (F, hb) => F({ acao: "ler_homebrew", homebrewId: hb });

t.grupo("Abrir a biblioteca");
{
  const d = abrir();
  t.ok("uma consulta traz as criações, os favoritos com o autor e a árvore", await d.ac.carregar("minha") && d.pedidos.length === 1 && d.ac.minhas().length === 7 && d.fav("Ecos do Abismo").autor === "Beto" && d.ac.G.completa());
  t.ok("  em versão leve", d.ac.minhas().every((r) => r.leve));
  t.ok("as públicas dos outros só são pedidas quando a área abre", d.ac.estado("publicas") === "" && await d.ac.carregar("publicas") && d.pedidos.length === 2 && d.ac.publicasDeOutros().length > 0 && d.ac.publicasDeOutros().every((r) => r.meu === false && r.autor));
  t.igual("uma criação própria não aparece entre as dos outros", d.ac.publicasDeOutros().filter((r) => r.id === id["Pública da Ana"]).length, 0);
  t.ok("o conteúdo inteiro vem na hora de abrir", (await d.ac.conteudo(d.ac.registro(ch("Solta")))).dados.leve === undefined);
}

t.grupo("Uma leitura que falha não é uma criação indisponível");
{
  const d = abrir();
  d.falha.biblioteca_homebrew = { ok: false, erro: "sem_conexao" };
  t.igual("sem nada na tela: é um erro de carregamento", [await d.ac.carregar("minha"), d.ac.estado("minha")], [false, "erro"]);
  await d.ac.carregar("minha");
  d.falha.biblioteca_homebrew = { ok: false, erro: "servidor_falhou" };
  t.igual("com a biblioteca aberta: ela continua inteira, favoritos também", [await d.ac.carregar("minha"), d.ac.estado("minha"), d.ac.minhas().length, d.fav("Ecos do Abismo").nome], [false, "pronto", 7, "Ecos do Abismo"]);
  d.falha.ler_homebrew = { ok: false, erro: "sem_conexao" };
  t.ok("abrir um favorito sem conexão: ele não vira indisponível", !(await d.ac.conteudo(d.fav("Ecos do Abismo"))).ok && !!d.fav("Ecos do Abismo"));
  /* Duas cargas ao mesmo tempo: vale a mais nova. */
  const antes = d.ac.carregar("minha"); criar(A, "Entre as duas"); const depois = d.ac.carregar("minha");
  t.ok("duas consultas ao mesmo tempo: a mais nova vale, e as duas respondem por ela", await antes && await depois && d.ac.minhas().length === 8);
}

t.grupo("O autor muda, esconde, publica de novo e exclui (exemplos F e G)");
{
  restaurar(PRONTO);
  const ecos = id["Ecos do Abismo"];
  const original = ler(B, ecos).dados;
  salvar(B, Object.assign({}, original, { dano: "3d6" }));
  const d = abrir(); await d.ac.carregar("minha");
  const cheio = (await d.ac.conteudo(d.fav("Ecos do Abismo"))).dados;
  const copia = Object.assign({}, cheio, { nome: "Ecos do Abismo (cópia)", visibilidade: "privado" }); delete copia.id;
  const c = salvar(A, copia).dados; nomes[c.id] = copia.nome;
  t.igual("a favorita e a cópia têm o que o autor tinha", [cheio.dano, ler(A, c.id).dados.dano], ["3d6", "3d6"]);
  salvar(B, Object.assign({}, ler(B, ecos).dados, { nome: "Ecos do Abismo Fundo", dano: "4d6" }));
  await d.ac.carregar("minha");
  const agora = d.ac.registro("f:" + ecos);
  t.igual("o autor mudou: a favorita acompanha, a cópia não", [agora.nome, (await d.ac.conteudo(agora)).dados.dano, ler(A, c.id).dados.dano], ["Ecos do Abismo Fundo", "4d6", "3d6"]);
  t.ok("a favorita e a cópia convivem", d.ac.registro("c:" + c.id) && d.ac.registro("f:" + ecos));

  const lugar = d.ac.G.lugarDe("f:" + ecos);
  B({ acao: "visibilidade_homebrew", homebrewId: ecos, visibilidade: "privado" });
  t.igual("tornada privada: abrir a que ainda estava na tela é recusado, sem conteúdo", [(await d.ac.conteudo(agora)).erro, d.ac.registro("f:" + ecos)], ["nao_encontrado", null]);
  await d.ac.carregar("minha");
  t.ok("  a referência continua no mesmo lugar, sem nome", d.ac.G.lugarDe("f:" + ecos) === lugar && lugar === id["Campanha do Farol/Rituais/"] && d.ac.registro("f:" + ecos) === null && d.ac.G.favoritos().includes(ecos));
  t.ok("  a cópia continua inteira", ler(A, c.id).dados.dano === "3d6");
  await d.ac.carregar("publicas");
  t.ok("  nem as Públicas a mostram", d.ac.registro("f:" + ecos) === null);
  B({ acao: "visibilidade_homebrew", homebrewId: ecos, visibilidade: "publico" });
  await d.ac.carregar("minha");
  t.ok("pública de novo: volta a funcionar no mesmo lugar", d.ac.registro("f:" + ecos).nome === "Ecos do Abismo Fundo" && d.ac.G.lugarDe("f:" + ecos) === lugar);

  B({ acao: "excluir_homebrew", homebrewId: ecos });
  const outra = criar(B, "Ecos do Abismo Fundo", { visibilidade: "publico" });
  await d.ac.carregar("minha"); await d.ac.carregar("publicas");
  t.ok("excluída, e outra criada com o mesmo nome: a referência não passa a ser a nova", d.ac.registro("f:" + ecos) === null && d.ac.registro("f:" + outra) && !d.ac.G.favorito(outra) && d.ac.G.favorito(ecos));
  t.ok("  e ainda dá para movê-la e removê-la", await d.ac.G.mover(["f:" + ecos], id["Relíquias/"]).confirmado && await d.ac.G.desfavoritar([ecos]).confirmado && !d.ac.G.favorito(ecos));
}

t.grupo("Quem perguntou antes não desmente quem soube depois (cenário F)");
{
  const ecos = id["Ecos do Abismo"], f = "f:" + ecos, privada = () => B({ acao: "visibilidade_homebrew", homebrewId: ecos, visibilidade: "privado" }), publica = () => B({ acao: "visibilidade_homebrew", homebrewId: ecos, visibilidade: "publico" });
  const MINHA = "biblioteca_homebrew", PUBLICAS = "biblioteca_homebrew:publicas", qual = { [MINHA]: "minha", [PUBLICAS]: "publicas" };
  for (const presa of [PUBLICAS, MINHA]) for (const noticia of ["conteudo", "minha", "publicas", "previa"]) {
    if (qual[presa] === noticia) continue; // da mesma consulta, a mais velha nem é lida
    restaurar(PRONTO); const d = abrir(); await d.ac.carregar("minha"); await d.ac.carregar("publicas");
    const p = d.prende(presa), carga = d.ac.carregar(qual[presa]); await respira();
    privada();
    if (noticia === "conteudo") await d.ac.conteudo(d.ac.registro(f));
    else if (noticia === "previa") await d.ac.G.previa(["p:" + id["Campanha do Farol/"]]);
    else await d.ac.carregar(noticia);
    const soube = d.ac.registro(f) === null;
    await p.solta(); await carga; await respira();
    t.ok(`a perda veio por ${noticia}; ${qual[presa]}, pedida antes, chega depois: nada volta`, soube && d.ac.registro(f) === null && d.ac.G.favorito(ecos) && d.ac.publicasDeOutros().every((r) => r.id !== ecos) && d.esquecidas.includes(ecos) && d.perdidas.includes(ecos), JSON.stringify([soube, d.ac.registro(f)]));
    publica(); await d.ac.carregar("minha");
    t.ok("  publicada de novo, uma consulta de agora a traz, no mesmo lugar", (d.ac.registro(f) || {}).nome === "Ecos do Abismo" && d.ac.G.lugarDe(f) === id["Campanha do Farol/Rituais/"]);
  }
  {
    /* Escondida, mudada e publicada de novo: o que se pediu antes da perda
       tem o nome, o autor e o conteúdo de antes. */
    restaurar(PRONTO); const d = abrir(); await d.ac.carregar("minha"); await d.ac.carregar("publicas");
    const l = d.prende(PUBLICAS), carga = d.ac.carregar("publicas"), c = d.prende("ler_homebrew"), aberta = d.ac.conteudo(d.ac.registro(f)); await respira();
    privada(); await d.ac.carregar("minha");
    salvar(B, Object.assign({}, ler(B, ecos).dados, { nome: "Eco sem segredo", descricao: "Só o que é público." })); publica(); await d.ac.carregar("minha");
    t.igual("escondida, mudada e publicada de novo: aparece como está", d.ac.registro(f).nome, "Eco sem segredo");
    await l.solta(); await carga;
    t.igual("  a lista de antes chega: continua como está, também em Públicas", [d.ac.registro(f).nome, d.ac.publicasDeOutros().filter((r) => r.id === ecos).map((r) => r.nome)], ["Eco sem segredo", ["Eco sem segredo"]]);
    await c.solta(); const r = await aberta;
    t.igual("  o conteúdo de antes chega: é pedido outra vez", [r.ok, r.dados && r.dados.descricao], [true, "Só o que é público."]);
  }
  {
    /* Sem perda nenhuma: duas listas fora de ordem, e o autor mudou o nome no meio. */
    restaurar(PRONTO); const d = abrir(); await d.ac.carregar("minha"); await d.ac.carregar("publicas");
    const l = d.prende(PUBLICAS), carga = d.ac.carregar("publicas"); await respira();
    salvar(B, Object.assign({}, ler(B, ecos).dados, { nome: "Ecos II" })); await d.ac.carregar("minha");
    t.igual("o autor trocou o nome, e a biblioteca soube: Públicas diz o mesmo", d.ac.publicasDeOutros().find((r) => r.id === ecos).nome, "Ecos II");
    await l.solta(); await carga;
    t.igual("a lista mais velha não traz de volta o nome de antes", [d.ac.registro(f).nome, d.ac.publicasDeOutros().find((r) => r.id === ecos).nome], ["Ecos II", "Ecos II"]);
  }
  {
    restaurar(PRONTO); const d = abrir(); await d.ac.carregar("minha");
    const c = d.prende("ler_homebrew"), aberta = d.ac.conteudo(d.fav("Ecos do Abismo")); await respira();
    privada(); await d.ac.carregar("minha"); await c.solta(); const r = await aberta;
    t.igual("o conteúdo pedido antes da perda não abre depois dela", [r.ok, r.erro, JSON.stringify(r).includes("3d6")], [false, "nao_encontrado", false]);
  }
  {
    /* A perda chega por uma resposta pedida ANTES da que a mostrou: não dá
       para saber daqui qual das duas o servidor respondeu por último. */
    restaurar(PRONTO); privada(); const d = abrir(); await d.ac.carregar("minha"); await d.ac.carregar("publicas"); d.pedidos.length = 0;
    const l = d.prende(PUBLICAS), carga = d.ac.carregar("publicas"); await respira(); publica(); await d.ac.carregar("minha");
    t.ok("publicada enquanto a lista de Públicas vinha", !!d.ac.registro(f));
    await l.solta(); await carga; await respira();
    t.igual("  a dúvida é tirada com uma pergunta nova, e ela fica", [d.ac.registro(f).nome, d.pedidos.length <= 5], ["Ecos do Abismo", true]);
  }
  {
    restaurar(PRONTO); const d = abrir(); await d.ac.carregar("minha");
    const p = d.prende("previa_excluir_homebrew"), pedida = d.ac.G.previa(["p:" + id["Campanha do Farol/"]]); await respira();
    privada(); await d.ac.carregar("minha"); await p.solta(); const r = await pedida;
    t.igual("a prévia de antes da perda não traz o nome", r.dados.itens[f].nome, "");
  }
  {
    /* O que não é resposta não é perda. */
    restaurar(PRONTO); const d = abrir(); await d.ac.carregar("minha"); await d.ac.carregar("publicas"); privada();
    for (const erro of ["sem_conexao", "servidor_falhou", "ocupado", "tempo_esgotado"]) {
      d.falha.ler_homebrew = { ok: false, erro }; d.falha.biblioteca_homebrew = { ok: false, erro };
      const r = await d.ac.conteudo(d.ac.registro(f)), c = await d.ac.carregar("minha");
      t.ok(`${erro}: é uma falha, e ela continua como estava`, r.erro === erro && !c && !!d.ac.registro(f) && !d.perdidas.length);
    }
  }
  {
    /* Uma das próprias: a lista pedida antes de torná-la privada. */
    restaurar(PRONTO); const d = abrir(); await d.ac.carregar("minha"); const ana = ch("Pública da Ana");
    const l = d.prende(MINHA), carga = d.ac.carregar("minha"); await respira();
    await d.ac.visibilidade(id["Pública da Ana"], "privado", d.ac.registro(ana).atualizadoEm); await l.solta(); await carga;
    t.igual("tornada privada: a lista pedida antes não a mostra pública", d.ac.registro(ana).visibilidade, "privado");
    A({ acao: "visibilidade_homebrew", homebrewId: id["Pública da Ana"], visibilidade: "publico" }); await d.ac.carregar("minha");
    t.igual("  e o que outro aparelho decidiu depois aparece", d.ac.registro(ana).visibilidade, "publico");
    const r = await d.ac.visibilidade(id["Pública da Ana"], "privado", "2020-01-01T00:00:00.000Z");
    t.igual("  sobre uma versão que não é a de agora, o servidor recusa e diz a de agora", [r.erro, r.dados.visibilidade, d.ac.registro(ana).visibilidade], ["homebrew_editado", "publico", "publico"]);
  }
}

t.grupo("Públicas e a biblioteca, juntas");
{
  restaurar(PRONTO);
  const novo = criar(B, "Sino de Bronze", { visibilidade: "publico" });
  const d = abrir(); await d.ac.carregar("minha"); await d.ac.carregar("publicas");
  t.ok("favoritar em Públicas: já aparece com nome na pasta escolhida", d.ac.G.favoritar([novo], id["Relíquias/"]).ok && d.ac.registro("f:" + novo).nome === "Sino de Bronze" && d.ac.favoritos().length === 2);
  await d.ac.G.quieto();
  t.igual("  sem reler a biblioteca", d.pedidos.filter((x) => x === "biblioteca_homebrew").length, 2);
  B({ acao: "visibilidade_homebrew", homebrewId: novo, visibilidade: "privado" });
  await d.ac.carregar("publicas");
  t.ok("a lista de Públicas chegou sem ela: a favorita também para de mostrá-la", d.ac.registro("f:" + novo) === null && !!d.ac.G.favorito(novo));
}

t.grupo("O que outra aba fez");
{
  restaurar(PRONTO);
  const d = abrir(); await d.ac.carregar("minha");
  const novo = criar(B, "Boia Partida", { visibilidade: "publico" }), nova = criar(A, "Feita na outra aba");
  organizar({ tipo: "favoritar", itens: ["f:" + novo], para: "" }); organizar(mover("Feita na outra aba", "Relíquias/"));
  await d.ac.G.mover([ch("Solta")], id["Relíquias/"]).confirmado; await respira();
  t.ok("a confirmação de um gesto falou de criações desconhecidas: uma leitura as traz", d.ac.registro("c:" + nova) && d.ac.registro("f:" + novo) && d.pedidos.filter((x) => x === "biblioteca_homebrew").length === 2);
  B({ acao: "visibilidade_homebrew", homebrewId: novo, visibilidade: "privado" });
  await d.ac.carregar("minha");
  const n = d.pedidos.length;
  await d.ac.G.mover([ch("Solta")], "").confirmado; await respira();
  t.igual("uma referência sem acesso não faz reler a cada gesto", d.pedidos.length - n, 1);
}

t.grupo("Publicar, excluir");
{
  restaurar(PRONTO);
  const d = abrir(); await d.ac.carregar("minha");
  t.ok("publicar e tornar privada mudam o registro que está na tela", (await d.ac.visibilidade(id.Solta, "publico")).ok && d.ac.registro(ch("Solta")).visibilidade === "publico" && (await d.ac.visibilidade(id.Solta, "privado")).ok && d.ac.registro(ch("Solta")).visibilidade === "privado");
  const velha = d.ac.carregar("minha");
  t.ok("excluir uma: não volta numa lista pedida antes", (await d.ac.excluirUma(id.Solta)).ok && await velha && !d.ac.registro(ch("Solta")) && !d.ac.minhas().some((r) => r.id === id.Solta));
  t.ok("de outra conta, o servidor recusa", !(await d.ac.excluirUma(id["Ecos do Abismo"])).ok && linhasDe("HOMEBREW").some((h) => h.id === id["Ecos do Abismo"]));
}

t.grupo("Com o servidor de antes");
{
  restaurar(PRONTO);
  const d = abrir(A, { antigo: true });
  t.ok("a biblioteca abre inteira pelas ações antigas", await d.ac.carregar("minha") && d.ac.minhas().length === 7 && !d.ac.G.completa() && d.ac.servidorAntigo());
  t.ok("  Públicas também", await d.ac.carregar("publicas") && d.ac.publicasDeOutros().length > 0);
  t.ok("  com as pastas, e mover uma criação", d.ac.G.disponivel() && await d.ac.G.mover([ch("Solta")], id["Relíquias/"]).confirmado && d.ac.G.lugarDe(ch("Solta")) === id["Relíquias/"]);
  const n = d.pedidos.length; await d.ac.carregar("minha");
  t.igual("  sem insistir na ação que ele não conhece", d.pedidos.slice(n), ["listar_homebrew"]);
}

t.fim();
