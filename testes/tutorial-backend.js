/* =====================================================================
   R.A.M.A. — conclusão do tutorial inicial no servidor
   (concluir_tutorial, sessão e convivência com salvar_perfil)
   ---------------------------------------------------------------------
   Exercitado pelo mesmo simulador e doPost dos demais testes do backend
   (testes/executar-backend.js).
   ===================================================================== */

export function testarTutorialBackend({ t, preparar, novaConta, comoFn, chamar }) {
  t.grupo("Tutorial inicial · conclusão por conta");
  preparar();
  const ana = novaConta("tut_ana"), bia = novaConta("tut_bia");
  const A = comoFn(ana), B = comoFn(bia);

  const s0 = A({ acao: "sessao" });
  t.ok("a sessão traz o campo do tutorial (o servidor sabe gravar)", s0.ok && s0.agente.tutorial && typeof s0.agente.tutorial === "object");
  t.iguais("conta nova: tutorial pendente", s0.agente.tutorial.inicial, "");

  /* Conta antiga: perfil sem a chave (ou sem linha de perfil). */
  const perfil = acharPor(ABAS.PERFIS, "userId", bia.id);
  if (perfil) { perfil.preferenciasJson = JSON.stringify({ tema: "escuro" }); atualizarLinha(ABAS.PERFIS, perfil._linha, perfil); }
  t.iguais("conta antiga sem o campo: pendente", B({ acao: "sessao" }).agente.tutorial.inicial, "");

  const c1 = A({ acao: "concluir_tutorial" });
  t.ok("concluir grava", c1.ok && /^\d{4}-\d{2}-\d{2}T/.test(c1.tutorial.inicial));
  t.iguais("a sessão seguinte (outro aparelho) vê a conclusão", A({ acao: "sessao" }).agente.tutorial.inicial, c1.tutorial.inicial);
  const login = chamar(globalThis, { acao: "login", usuario: "tut_ana", senha: "senha-de-teste" });
  t.iguais("o login também traz a conclusão", login.agente.tutorial.inicial, c1.tutorial.inicial);

  const c2 = A({ acao: "concluir_tutorial" });
  t.ok("repetir é idempotente: mesma data, sem regravar", c2.ok && c2.repetida && c2.tutorial.inicial === c1.tutorial.inicial);

  t.recusa("salvar_perfil não aceita a chave reservada", A({ acao: "salvar_perfil", dados: { preferencias: { tutorial: null } } }), "dados_invalidos");
  t.recusa("nem forjar uma data", A({ acao: "salvar_perfil", dados: { preferencias: { tutorial: { inicial: "2020-01-01T00:00:00Z" } } } }), "dados_invalidos");

  /* Uma aba antiga salva o tema depois da conclusão. */
  const p = A({ acao: "salvar_perfil", dados: { preferencias: { tema: "claro", estiloInterface: "modern20" } } });
  t.ok("salvar preferências depois da conclusão funciona", p.ok);
  const depois = A({ acao: "sessao" }).agente;
  t.iguais("e não desfaz a conclusão", depois.tutorial.inicial, c1.tutorial.inicial);
  t.iguais("as outras preferências ficam como gravadas", [depois.preferencias.tema, depois.preferencias.estiloInterface], ["claro", "modern20"]);

  /* Duas abas concluem em sequência; a segunda depois de uma
     preferência. */
  const b1 = B({ acao: "concluir_tutorial" });
  B({ acao: "salvar_perfil", dados: { preferencias: { exibicaoPastas: "icones" } } });
  const b2 = B({ acao: "concluir_tutorial" });
  const sb = B({ acao: "sessao" }).agente;
  t.ok("duas abas: uma conclusão durável, a mesma data", b1.ok && b2.ok && b2.tutorial.inicial === b1.tutorial.inicial && sb.tutorial.inicial === b1.tutorial.inicial);
  t.iguais("preferências anteriores preservadas (tema da conta antiga e a nova)", [sb.preferencias.tema, sb.preferencias.exibicaoPastas], ["escuro", "icones"]);
  const lido = B({ acao: "ler_perfil" });
  t.ok("ler_perfil mostra a chave guardada (só leitura)", lido.ok && lido.dados.preferencias.tutorial && lido.dados.preferencias.tutorial.inicial === b1.tutorial.inicial);

  t.iguais("concluir é da conta da sessão: a outra não muda", A({ acao: "sessao" }).agente.tutorial.inicial, c1.tutorial.inicial);
  t.recusa("sem sessão, recusado", chamar(globalThis, { acao: "concluir_tutorial" }));

  /* ---------------- progresso dos tutoriais voluntários ---------------- */

  t.grupo("Progresso do tutorial Universal");
  const LER = "ler_progresso_tutorial", SALVAR = "salvar_progresso_tutorial";
  let n = 0;
  const op = () => "op-progresso-" + (++n);
  const exercicio = (nome) => ({ ficha: { tipoFicha: "ordem", campanhaId: "c1", nome: "Nina", pericias: [{ id: "ex-remo", nome }], ordem: { nex: 99 } }, memo: { copia: "id-da-copia" } });
  const dados = (extra) => Object.assign({ roteiro: 1, tentativa: "tentativa-um", etapa: "pericia", feitas: ["modos", "atributo"], estado: exercicio("Remo") }, extra);
  const salvar = (quem, rev, extra, o) => quem(Object.assign({ acao: SALVAR, tutorial: "universal", capitulo: "essencial", rev, operacaoId: op(), dados: dados(extra) }, o || {}));
  const ler = (quem, capitulo) => quem(Object.assign({ acao: LER, tutorial: "universal" }, capitulo ? { capitulo } : {}));

  t.ok("nunca começou: nada a retomar", (() => { const a = ler(A), b = ler(A, "essencial"); return a.ok && !a.dados.length && b.ok && b.rev === 0 && b.dados === null; })());
  const s1 = salvar(A, 0);
  t.ok("a primeira gravação cria a revisão 1", s1.ok && s1.rev === 1 && s1.dados.situacao === "andamento" && !s1.dados.concluidoEm);
  const l1 = ler(A, "essencial").dados;
  t.ok("outro aparelho da conta recebe etapa, ids e vínculos", l1.etapa === "pericia" && l1.feitas.join() === "modos,atributo" && l1.estado.ficha.pericias[0].id === "ex-remo" && l1.estado.memo.copia === "id-da-copia");
  t.ok("o exercício nunca carrega sistema, campanha ou blocos de outro jogo", l1.estado.ficha.tipoFicha === "universal" && l1.estado.ficha.campanhaId === undefined && l1.estado.ficha.ordem === undefined);
  t.ok("o resumo não traz a ficha de exercício", (() => { const r = ler(A).dados; return r.length === 1 && r[0].estado === undefined && r[0].capitulo === "essencial"; })());
  t.ok("outra conta não vê nada", !ler(B).dados.length && ler(B, "essencial").dados === null);
  t.ok("e a lista de personagens continua sem ele", !A({ acao: "listar_personagens" }).dados.length);

  const mesma = op();
  const r1 = salvar(A, 1, { etapa: "rolar" }, { operacaoId: mesma }), r2 = salvar(A, 1, { etapa: "rolar" }, { operacaoId: mesma });
  t.ok("reenviar a mesma gravação não aplica de novo", r1.rev === 2 && r2.ok && r2.repetida && r2.rev === 2);
  const c = salvar(A, 1, { etapa: "abertura" });
  t.ok("aba antiga: conflito, com o que está guardado", c.erro === "conflito" && c.rev === 2 && c.dados.etapa === "rolar" && !!c.dados.estado);
  t.iguais("  e o avanço mais novo fica", ler(A, "essencial").dados.etapa, "rolar");

  const fim = salvar(A, 2, { etapa: "fim", concluida: true });
  const novo = salvar(A, 3, { tentativa: "tentativa-dois", etapa: "abertura", feitas: [], estado: exercicio("Outra") });
  t.ok("recomeçar troca a tentativa e mantém a conclusão", novo.ok && novo.dados.tentativa === "tentativa-dois" && novo.dados.situacao === "andamento" && novo.dados.concluidoEm === fim.dados.concluidoEm && !!fim.dados.concluidoEm);
  t.recusa("gravação atrasada da tentativa anterior não passa", salvar(A, 3, { etapa: "rolar" }), "conflito");
  t.iguais("  a tentativa nova fica intacta", ler(A, "essencial").dados.estado.ficha.pericias[0].nome, "Outra");
  salvar(A, 0, { etapa: "formula" }, { capitulo: "formulas" });
  t.iguais("cada capítulo tem o próprio estado", ler(A).dados.map((x) => x.capitulo + ":" + x.rev).sort(), ["essencial:4", "formulas:1"]);

  A({ acao: "salvar_perfil", dados: { preferencias: { tema: "escuro" } } });
  A({ acao: "concluir_tutorial" });
  const sa = A({ acao: "sessao" }).agente;
  t.ok("preferências, tutorial inicial e progresso convivem", sa.preferencias.tema === "escuro" && !!sa.tutorial.inicial && ler(A, "essencial").dados.rev === 4);
  const semPerfil = novaConta("tut_caio"), C = comoFn(semPerfil);
  salvar(C, 0);
  t.ok("começar o Universal não conclui o inicial; concluí-lo depois não apaga o progresso", C({ acao: "sessao" }).agente.tutorial.inicial === "" && C({ acao: "concluir_tutorial" }).ok && ler(C, "essencial").dados.rev === 1);

  const inv = "dados_invalidos";
  t.recusa("tutorial desconhecido", salvar(A, 0, {}, { tutorial: "vampiro" }), inv);
  t.recusa("capítulo desconhecido", salvar(A, 0, {}, { capitulo: "segredo" }), inv);
  t.recusa("sem capítulo", salvar(A, 0, {}, { capitulo: "" }), inv);
  t.recusa("etapa fora do formato", salvar(A, 4, { etapa: "<b>" }), inv);
  t.recusa("revisão que não é número", salvar(A, null), inv);
  t.recusa("sem ficha de exercício", salvar(A, 4, { estado: { ficha: [] } }), inv);
  t.recusa("imagem em base64", salvar(A, 4, { estado: { ficha: { nome: "data:image/png;base64,AAAA" } } }), inv);
  t.recusa("grande demais", salvar(A, 4, { estado: { ficha: { nome: "x".repeat(60000) } } }), "dados_grandes");
  t.recusa("sem sessão", chamar(globalThis, { acao: SALVAR, tutorial: "universal", capitulo: "essencial", rev: 0, operacaoId: op(), dados: dados() }));
  t.iguais("nenhuma recusa mexeu no que estava guardado", ler(A, "essencial").dados.rev, 4);

  t.grupo("Progresso do tutorial de Ordem Paranormal");
  const O = { tutorial: "ordem", capitulo: "criacao" };
  const lerO = (quem, capitulo) => quem(Object.assign({ acao: LER, tutorial: "ordem" }, capitulo ? { capitulo } : {}));
  const fichaO = (nome) => ({ tipoFicha: "universal", campanhaId: "c1", id: "real", nome, ordem: { nex: 10 }, atributos: [{ id: "a" }], aliados: [{ id: "ex-boris" }], suplementos: [] });
  const estadoO = {
    ficha: fichaO("Davi"), memo: { cenario: "grau", criada: true },
    fichas: { inicio: fichaO("Íris"), "../x": fichaO("Fora"), __proto__x: 1 },
    apoio: { criacao: { etapa: 3, d: { nome: "Ana" } }, planos: { rev: 2, dados: { planos: [{ id: "p1" }] } }, personagens: { x: 1 } },
  };
  const g1 = salvar(A, 0, { etapa: "classe", estado: estadoO }, O);
  const e1 = lerO(A, "criacao").dados.estado;
  t.ok("guarda a ficha de Ordem, o cenário de antes, o rascunho da criação e os planos",
    g1.ok && e1.ficha.ordem.nex === 10 && e1.ficha.aliados[0].id === "ex-boris" && e1.fichas.inicio.nome === "Íris" && e1.apoio.criacao.etapa === 3 && e1.apoio.planos.dados.planos[0].id === "p1");
  t.ok("  e mais nada: sem campanha, id real, cenário estranho ou outro apoio",
    e1.ficha.tipoFicha === "ordem" && [e1.ficha, e1.fichas.inicio].every((f) => f.campanhaId === undefined && f.id === undefined && f.atributos === undefined) &&
    Object.keys(e1.fichas).join() === "inicio" && Object.keys(e1.apoio).sort().join() === "criacao,planos");
  t.ok("planos e personagem do exercício não chegam às bibliotecas da conta", !A({ acao: "listar_personagens" }).dados.length);
  t.iguais("a Universal fica como estava", ler(A).dados.map((x) => x.capitulo + ":" + x.rev).sort(), ["essencial:4", "formulas:1"]);
  t.ok("  e o tutorial inicial também", A({ acao: "sessao" }).agente.tutorial.inicial === c1.tutorial.inicial);
  const u = salvar(A, 1, { estado: Object.assign(exercicio("Remo"), { apoio: { criacao: { etapa: 1 } } }) }, { tutorial: "universal", capitulo: "formulas" });
  t.ok("  que continua sem apoio nenhum", u.ok && (() => { const a = ler(A, "formulas").dados.estado.apoio; return !a || !Object.keys(a).length; })());
  const mesmaO = op();
  salvar(A, 1, { etapa: "pericias", estado: estadoO }, Object.assign({ operacaoId: mesmaO }, O));
  t.ok("resposta perdida: o reenvio não grava de novo", salvar(A, 1, { etapa: "pericias", estado: estadoO }, Object.assign({ operacaoId: mesmaO }, O)).repetida && lerO(A, "criacao").dados.rev === 2);
  salvar(A, 2, { tentativa: "tentativa-dois", etapa: "abrir", feitas: [], estado: { ficha: fichaO("Novo"), memo: {} } }, O);
  t.recusa("gravação atrasada depois do recomeço", salvar(A, 2, { etapa: "classe", estado: estadoO }, O), "conflito");
  t.ok("  e o recomeço não traz cenários nem rascunho antigos", (() => { const e = lerO(A, "criacao").dados.estado; return e.ficha.nome === "Novo" && !Object.keys(e.fichas || {}).length && !Object.keys(e.apoio || {}).length; })());
  t.recusa("capítulo da Universal não existe em Ordem", salvar(A, 0, {}, { tutorial: "ordem", capitulo: "essencial" }), inv);
  t.recusa("imagem dentro de um cenário", salvar(A, 3, { tentativa: "tentativa-dois", estado: { ficha: fichaO("x"), fichas: { inicio: { nome: "data:image/png;base64,AAAA" } } } }, O), inv);
  t.recusa("cenários demais para o limite", salvar(A, 3, { tentativa: "tentativa-dois", estado: { ficha: fichaO("x"), fichas: { inicio: { nome: "x".repeat(60000) } } } }, O), "dados_grandes");

  t.grupo("Progresso do curso de BRUTAL");
  const lerB = (quem, capitulo) => quem(Object.assign({ acao: LER, tutorial: "brutal" }, capitulo ? { capitulo } : {}));
  const treino = { versao: 1, cena: "livre", sobreviventes: { eu: { id: "eu", pilha: 4, pt: 2, teste: { id: "t1", faces: [5, 1], dificuldade: 3, susto: true } } } };
  const fichaB = (nome) => ({ tipoFicha: "ordem", campanhaId: "c9", id: "real", nome, brutal: { arquetipo: "cetica", apegos: { desejo: { texto: "x", revelado: false } }, treino }, ordem: { nex: 5 }, anotacoes: [] });
  const thriller = { versao: 1, quem: "ex-lia", perspectiva: "sobrevivente", estado: { cena: "encontro", sobreviventes: { "ex-lia": { pilha: 3 }, "ex-teo": { pilha: 2 } }, encontro: { vez: 1, meta: 3 } } };
  const estadoB = { ficha: fichaB("Lia"), memo: { criada: true }, apoio: { criacao: { arquetipo: "heroina", nome: "Lia" }, thriller, planos: { rev: 1 }, campanha: { id: "c9" } } };
  const B1 = { tutorial: "brutal", capitulo: "encontro" };
  const gb = salvar(A, 0, { etapa: "vez", estado: estadoB }, B1);
  const eb = lerB(A, "encontro").dados.estado;
  t.ok("guarda a ficha de BRUTAL com o treino (o teste esperando, com as mesmas faces), o rascunho e o Thriller fictício",
    gb.ok && eb.ficha.brutal.treino.sobreviventes.eu.teste.faces.join() === "5,1" && eb.apoio.criacao.arquetipo === "heroina" &&
    eb.apoio.thriller.estado.encontro.meta === 3 && eb.apoio.thriller.quem === "ex-lia");
  t.ok("  e mais nada: sem campanha, id real, bloco de outro sistema ou outro apoio",
    eb.ficha.tipoFicha === "brutal" && eb.ficha.campanhaId === undefined && eb.ficha.id === undefined && eb.ficha.ordem === undefined &&
    Object.keys(eb.apoio).sort().join() === "criacao,thriller");
  t.ok("o Thriller do exercício não vira campanha nem personagem", !A({ acao: "listar_personagens" }).dados.length && !(A({ acao: "listar_campanhas" }).dados || []).length);
  t.ok("outra conta não vê o curso", !lerB(B).dados.length && lerB(B, "encontro").dados === null);
  t.iguais("Universal e Ordem ficam como estavam", [ler(A).dados.length, lerO(A).dados.length], [2, 1]);
  t.ok("  e o tutorial inicial também", A({ acao: "sessao" }).agente.tutorial.inicial === c1.tutorial.inicial);
  salvar(A, 1, { tentativa: "tentativa-b2", etapa: "inicio", feitas: [], estado: { ficha: fichaB("Nova"), memo: {} } }, B1);
  t.recusa("gravação atrasada depois do recomeço", salvar(A, 1, { etapa: "fuga", estado: estadoB }, B1), "conflito");
  t.ok("  e o recomeço não traz o Thriller antigo", (() => { const e = lerB(A, "encontro").dados.estado; return e.ficha.nome === "Nova" && !Object.keys(e.apoio || {}).length; })());
  t.recusa("capítulo de Ordem não existe em BRUTAL", salvar(A, 0, {}, { tutorial: "brutal", capitulo: "sessao" }), inv);
  t.recusa("Thriller grande demais para o limite", salvar(A, 2, { tentativa: "tentativa-b2", estado: { ficha: fichaB("x"), apoio: { thriller: { registro: "x".repeat(60000) } } } }, B1), "dados_grandes");
  t.ok("os seis capítulos têm lugar", ["sobrevivente", "criacao", "testes", "apegos", "diretora"].every((c) => salvar(A, 0, { etapa: "inicio", estado: { ficha: fichaB("Iva"), memo: {} } }, { tutorial: "brutal", capitulo: c }).ok) && lerB(A).dados.length === 6);
}
