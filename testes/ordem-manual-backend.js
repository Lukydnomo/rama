/* =====================================================================
   R.A.M.A. — testes do backend: a ordem manual de Personagens
   (`organizar_personagens`). Dados sintéticos. Chamado por
   executar-backend.js.
   ===================================================================== */

export function testarOrdemManualBackend({ t, preparar, novaConta, comoFn, ambiente }) {
  const M = globalThis.RAMAOrdemManual;
  let nOp = 0;
  const op = () => "op-ordem-" + String(++nOp).padStart(4, "0");

  /* O exemplo do pedido: [Íris] [Campanha A] [Otto] [Luna] [Campanha B] [Caio],
     A = [Bento, Aurora], B = [Dante, Sofia]. */
  function cenario(nome) {
    preparar();
    const ana = novaConta("ordem_" + nome), A = comoFn(ana), id = {};
    for (const n of ["Íris", "Otto", "Luna", "Caio", "Bento", "Aurora", "Dante", "Sofia"]) id[n] = A({ acao: "criar_personagem", dados: { nome: n, tipoFicha: "universal", atributos: [], status: [] } }).dados.id;
    for (const n of ["Campanha A", "Campanha B"]) id[n] = A({ acao: "criar_pasta", nome: n }).dados.id;
    const pasta = (n) => n && id[n] ? id[n] : null, ch = (n) => n ? (/^Campanha|^Investigadores/.test(n) ? "p:" : "c:") + id[n] : null;
    const pedir = (pedido, extra) => A(Object.assign({ acao: "organizar_personagens", pedido, operacaoId: op() }, extra || {}));
    const mover = (item, de, para, antes, depois, extra) => pedir({ tipo: "mover", item: ch(item), de: pasta(de), para: pasta(para), antes: ch(antes), depois: ch(depois) }, extra);
    const listar = () => A({ acao: "listar_personagens" });
    const ver = () => {
      const l = listar(), nomes = {};
      l.organizacao.pastas.forEach((p) => nomes["p:" + p.id] = p.nome); l.dados.forEach((p) => nomes["c:" + p.id] = p.nome);
      const s = M.sequencia({ pastas: l.organizacao.pastas, personagens: l.dados }), d = {};
      Object.keys(s.dentro).forEach((k) => d[nomes["p:" + k]] = s.dentro[k].map((x) => nomes[x]).join(" "));
      return { raiz: s.raiz.map((x) => nomes[x]).join(" | "), dentro: d, total: l.dados.length };
    };
    [["Bento", "Campanha A"], ["Aurora", "Campanha A"], ["Dante", "Campanha B"], ["Sofia", "Campanha B"]].forEach(([p, q]) => mover(p, null, q));
    ["Íris", "Campanha A", "Otto", "Luna", "Campanha B", "Caio"].forEach((n) => mover(n, null, null));
    return { ana, A, id, ch, pasta, pedir, mover, ver, listar };
  }
  const BASE = "Íris | Campanha A | Otto | Luna | Campanha B | Caio";

  t.grupo("Ordem manual · os exemplos do pedido, gravados e relidos");
  let c = cenario("exemplos");
  t.igual("a sequência inicial, misturando pastas e personagens", c.ver().raiz, BASE);
  t.iguais("e a de dentro das pastas", c.ver().dentro, { "Campanha A": "Bento Aurora", "Campanha B": "Dante Sofia" });
  c.mover("Campanha B", null, null, "Íris");
  t.igual("A: Campanha B antes de Íris", c.ver().raiz, "Campanha B | Íris | Campanha A | Otto | Luna | Caio");

  c = cenario("junta");
  const operacao = op(), pedido = { tipo: "juntar", alvo: c.ch("Otto"), item: c.ch("Luna"), de: null, nome: "Investigadores" };
  const j = c.A({ acao: "organizar_personagens", pedido, operacaoId: operacao });
  t.iguais("B: Luna sobre Otto cria a pasta no lugar de Otto", [j.ok, c.ver().raiz, c.ver().dentro.Investigadores], [true, "Íris | Campanha A | Investigadores | Campanha B | Caio", "Otto Luna"]);
  const j2 = c.A({ acao: "organizar_personagens", pedido, operacaoId: operacao });
  t.iguais("  o mesmo pedido de novo (resposta perdida): a mesma pasta, uma só", [j2.ok, j2.dados.repetida, j2.dados.pastaId === j.dados.pastaId, c.listar().organizacao.pastas.length], [true, true, true, 3]);
  t.recusa("  juntar quem já está em pasta", c.pedir({ tipo: "juntar", alvo: c.ch("Otto"), item: c.ch("Íris"), de: null, nome: "Outra" }), "organizacao_mudou");
  t.recusa("  nome repetido", c.pedir({ tipo: "juntar", alvo: c.ch("Íris"), item: c.ch("Caio"), de: null, nome: "campanha a" }), "pasta_repetida");
  t.igual("  recusado, nada mudou", c.ver().raiz, "Íris | Campanha A | Investigadores | Campanha B | Caio");

  c = cenario("retira");
  c.mover("Aurora", "Campanha A", null, "Campanha A", "Íris");
  t.iguais("C: Aurora entre Íris e Campanha A, que continua com Bento", [c.ver().raiz, c.ver().dentro["Campanha A"]], ["Íris | Aurora | Campanha A | Otto | Luna | Campanha B | Caio", "Bento"]);
  c = cenario("exclui");
  const ex = c.pedir({ tipo: "excluir_pasta", pastaId: c.id["Campanha A"] });
  t.iguais("D: excluir Campanha A devolve os dois ao lugar dela, em ordem", [ex.dados.liberados, c.ver().raiz, c.ver().total], [2, "Íris | Bento | Aurora | Otto | Luna | Campanha B | Caio", 8]);
  t.ok("  excluir de novo é um pedido cumprido", c.pedir({ tipo: "excluir_pasta", pastaId: c.id["Campanha A"] }).ok);
  c = cenario("exclui_abas");
  t.iguais("  excluir pelas Abas ou pelo computador respeita o mesmo lugar", [c.A({ acao: "excluir_pasta", pastaId: c.id["Campanha A"] }).dados.liberados, c.ver().raiz], [2, "Íris | Bento | Aurora | Otto | Luna | Campanha B | Caio"]);

  t.grupo("Ordem manual · dois aparelhos");
  c = cenario("independentes");
  c.mover("Otto", null, "Campanha A"); c.mover("Luna", null, "Campanha B");
  t.iguais("E: dois movimentos independentes ficam", [c.ver().raiz, c.ver().dentro["Campanha A"], c.ver().dentro["Campanha B"]], ["Íris | Campanha A | Campanha B | Caio", "Bento Aurora Otto", "Dante Sofia Luna"]);
  c = cenario("disputa");
  c.mover("Otto", null, "Campanha A");
  const f = c.mover("Otto", null, "Campanha B");
  t.iguais("F: o segundo destino recusa, diz onde ele está e traz a organização", [f.ok, f.erro, f.dados.pastaId === c.id["Campanha A"], f.dados.organizacao.itens[c.id.Otto].pastaId === c.id["Campanha A"]], [false, "organizacao_mudou", true, true]);
  t.ok("  confirmado com a origem certa, move", c.mover("Otto", "Campanha A", "Campanha B").ok);
  t.iguais("  e Otto existe uma vez só", [c.ver().dentro["Campanha A"], c.ver().dentro["Campanha B"], c.ver().total], ["Bento Aurora", "Dante Sofia Otto", 8]);
  c = cenario("atrasada");
  c.id.Nova = c.A({ acao: "criar_personagem", dados: { nome: "Nova", tipoFicha: "universal", atributos: [], status: [] } }).dados.id;
  c.mover("Caio", null, null, "Íris");
  t.igual("a organização de uma tela antiga não apaga quem entrou depois", c.ver().raiz, "Caio | Íris | Campanha A | Otto | Luna | Campanha B | Nova");
  c.pedir({ tipo: "excluir_pasta", pastaId: c.id["Campanha A"] });
  t.recusa("a pasta de destino sumiu no meio do gesto", c.mover("Otto", null, "Campanha A"), "pasta_nao_encontrada");
  t.igual("  o personagem fica onde estava", c.ver().raiz, "Caio | Íris | Bento | Aurora | Otto | Luna | Campanha B | Nova");
  c.mover("Luna", null, null, "Campanha A", "Íris");
  t.igual("vizinho que não existe mais: vale o outro", c.ver().raiz, "Caio | Íris | Luna | Bento | Aurora | Otto | Campanha B | Nova");
  c = cenario("exclusao_concorrente");
  c.mover("Otto", null, "Campanha A");
  t.iguais("excluir enquanto a pasta recebia alguém: ele volta junto", [c.pedir({ tipo: "excluir_pasta", pastaId: c.id["Campanha A"] }).dados.liberados, c.ver().raiz], [3, "Íris | Bento | Aurora | Otto | Luna | Campanha B | Caio"]);
  const antiga = op(), p1 = { tipo: "mover", item: c.ch("Caio"), de: null, para: null, antes: c.ch("Íris"), depois: null };
  c.A({ acao: "organizar_personagens", pedido: p1, operacaoId: antiga });
  c.mover("Caio", null, null, null, "Campanha B");
  c.A({ acao: "organizar_personagens", pedido: p1, operacaoId: antiga });
  t.igual("a repetição de um gesto antigo não desfaz o mais novo", c.ver().raiz, "Íris | Bento | Aurora | Otto | Luna | Campanha B | Caio");

  t.grupo("Ordem manual · falha no meio");
  c = cenario("falha_junta");
  const opFalha = op();
  const ruim = c.A({ acao: "organizar_personagens", pedido, operacaoId: opFalha, });
  const pedidoF = { tipo: "juntar", alvo: c.ch("Otto"), item: c.ch("Luna"), de: null, nome: "Investigadores" };
  for (let i = 0; i < 40; i++) ambiente.falharUmaVez({ aba: "PASTAS", metodo: "setValues" });
  const caiu = c.A({ acao: "organizar_personagens", pedido: pedidoF, operacaoId: opFalha });
  ambiente.removerGanchos();
  t.igual("ids de outra conta não existem aqui", ruim.erro, "nao_encontrado");
  t.iguais("a criação que caiu no meio não é dada por feita, e a listagem seguinte a termina", [caiu.erro, c.ver().raiz, c.ver().total], ["servidor_falhou", "Íris | Campanha A | Investigadores | Campanha B | Caio", 8]);
  t.iguais("  tentar de novo: uma pasta só", [c.A({ acao: "organizar_personagens", pedido: pedidoF, operacaoId: opFalha }).ok, c.ver().raiz, c.ver().dentro.Investigadores], [true, "Íris | Campanha A | Investigadores | Campanha B | Caio", "Otto Luna"]);
  c = cenario("falha_exclui");
  for (let i = 0; i < 40; i++) ambiente.falharUmaVez({ aba: "PASTAS", metodo: "deleteRow" });
  const caiu2 = c.pedir({ tipo: "excluir_pasta", pastaId: c.id["Campanha A"] });
  ambiente.removerGanchos();
  t.iguais("a exclusão que caiu no meio termina na listagem seguinte, com todos à vista", [caiu2.ok, c.ver().total, ["Bento", "Aurora"].every((n) => c.ver().raiz.includes(n))], [false, 8, true]);
  c.pedir({ tipo: "excluir_pasta", pastaId: c.id["Campanha A"] });
  t.igual("  e pedir de novo não muda mais nada", c.ver().raiz, "Íris | Bento | Aurora | Otto | Luna | Campanha B | Caio");

  t.grupo("Ordem manual · conta antiga, permissão e planilha sem a coluna");
  preparar();
  const ana = novaConta("ordem_antiga"), beto = novaConta("ordem_beto"), A = comoFn(ana), B = comoFn(beto);
  const ids = ["Um", "Dois", "Três"].map((nome) => A({ acao: "criar_personagem", dados: { nome, tipoFicha: "universal", atributos: [], status: [] } }).dados.id);
  const pz = A({ acao: "criar_pasta", nome: "Zeta" }).dados.id, pa = A({ acao: "criar_pasta", nome: "Alfa" }).dados.id;
  let l = A({ acao: "listar_personagens" });
  t.ok("sem posições, a listagem diz que não há nenhuma e que há como guardar", l.organizacao.ordem.disponivel && l.dados.every((p) => p.posicao === null) && l.organizacao.pastas.every((p) => p.posicao === null));
  const vista = ["p:" + pa, "p:" + pz, "c:" + ids[1], "c:" + ids[0], "c:" + ids[2]];
  ambiente.contador.zerar();
  t.ok("fixar guarda a ordem que a pessoa via", A({ acao: "organizar_personagens", pedido: { tipo: "fixar" }, operacaoId: op(), vista }).ok);
  t.ok("  em uma gravação por aba, mais a anotação e a conclusão dela", ambiente.contador.setValues === 4);
  l = A({ acao: "listar_personagens" });
  const seq = () => { const x = A({ acao: "listar_personagens" }); return M.sequencia({ pastas: x.organizacao.pastas, personagens: x.dados }).raiz; };
  t.iguais("  igual à vista", seq(), vista);
  A({ acao: "organizar_personagens", pedido: { tipo: "fixar" }, operacaoId: op(), vista: vista.slice().reverse() });
  t.iguais("  o segundo aparelho não embaralha de novo", seq(), vista);
  const f1 = A({ acao: "ler_personagem", personagemId: ids[0] });
  A({ acao: "salvar_personagem", personagemId: ids[0], rev: f1.rev, dados: Object.assign({}, f1.dados, { nome: "Um renomeado" }) });
  A({ acao: "renomear_pasta", pastaId: pa, nome: "Ômega" });
  t.iguais("mudar o nome não tira ninguém do lugar", seq(), vista);
  const novo = A({ acao: "criar_personagem", dados: { nome: "Quatro", tipoFicha: "universal", atributos: [], status: [] } }).dados.id;
  t.iguais("quem é novo entra no fim", seq(), vista.concat(["c:" + novo]));
  A({ acao: "mover_personagem", personagemId: ids[1], pastaId: pz });
  A({ acao: "mover_personagem", personagemId: ids[1], pastaId: null });
  t.iguais("mover pelas Abas põe no fim do destino", seq(), ["p:" + pa, "p:" + pz, "c:" + ids[0], "c:" + ids[2], "c:" + novo, "c:" + ids[1]]);

  t.recusa("outra conta não move o que não é dela", B({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "c:" + ids[0], de: null, para: null }, operacaoId: op() }), "nao_encontrado");
  t.recusa("  nem para a pasta de outra", B({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "p:" + pa, de: null, para: null }, operacaoId: op() }), "pasta_nao_encontrada");
  t.iguais("  nem exclui (e nada sai)", [B({ acao: "organizar_personagens", pedido: { tipo: "excluir_pasta", pastaId: pa }, operacaoId: op() }).dados.liberados, A({ acao: "listar_personagens" }).organizacao.pastas.length], [0, 2]);
  const hb = A({ acao: "criar_pasta_homebrew", nome: "Da biblioteca" }).dados.id;
  t.recusa("pasta do Homebrew não recebe personagem", A({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "c:" + ids[0], de: null, para: hb }, operacaoId: op() }), "pasta_nao_encontrada");
  t.recusa("pasta dentro de pasta não existe", A({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "p:" + pa, de: null, para: pz }, operacaoId: op() }), "dados_invalidos");
  t.recusa("pedido malformado", A({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "c:x y", de: null, para: null } }), "dados_invalidos");
  t.recusa("tipo desconhecido", A({ acao: "organizar_personagens", pedido: { tipo: "constructor" } }), "dados_invalidos");
  const ficha = A({ acao: "ler_personagem", personagemId: ids[2] });
  A({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "c:" + ids[2], de: null, para: pz }, operacaoId: op() });
  const depois = A({ acao: "ler_personagem", personagemId: ids[2] });
  t.ok("organizar não toca na ficha nem na revisão", ficha.rev === depois.rev && JSON.stringify(ficha.dados) === JSON.stringify(depois.dados) && !JSON.stringify(depois).includes("posicao"));

  /* Planilha de antes: as abas existem, as colunas da ordem não. */
  for (const nome of ["PASTAS", "PERSONAGENS_ORGANIZACAO"]) {
    const folha = ambiente.planilha.getSheetByName(nome), de = folha.linhas[0].indexOf("posicao") + 1, n = folha.getLastColumn() - de + 1;
    folha.getRange(1, de, folha.getLastRow(), n).setValues(Array.from({ length: folha.getLastRow() }, () => Array(n).fill("")));
  }
  ambiente.cache && ambiente.cache.clear && ambiente.cache.clear();
  globalThis.reiniciarExecucao();
  l = A({ acao: "listar_personagens" });
  t.iguais("sem a coluna: a lista e as pastas abrem, a ordem se diz indisponível", [l.ok, l.organizacao.disponivel, l.organizacao.ordem.disponivel, l.dados.length], [true, true, false, 4]);
  t.recusa("  reposicionar explica", A({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "c:" + ids[0], de: null, para: null }, operacaoId: op() }), "ordem_indisponivel");
  t.ok("  trocar de pasta e criar pasta com dois continuam", A({ acao: "organizar_personagens", pedido: { tipo: "mover", item: "c:" + ids[0], de: null, para: pa }, operacaoId: op() }).ok &&
    A({ acao: "organizar_personagens", pedido: { tipo: "juntar", alvo: "c:" + ids[1], item: "c:" + novo, de: null, nome: "Dupla" }, operacaoId: op() }).ok);
  globalThis.setupRama();
  l = A({ acao: "listar_personagens" });
  t.ok("setupRama acrescenta a coluna sem perder vínculo", l.organizacao.ordem.disponivel && l.dados.find((p) => p.id === ids[0]).pastaId === pa && l.organizacao.pastas.length === 3);
}
