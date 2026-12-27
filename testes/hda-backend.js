/* =====================================================================
   R.A.M.A. — testes do backend: Hora de Aventura (HoraDeAventura.gs)
   ---------------------------------------------------------------------
   Uma mesa com um mestre e duas jogadoras pelo servidor simulado:
   fichas, campanha, a leitura do mestre e a vista da jogadora, ações
   roladas no servidor (com reação e magníficos), dano do mestre que
   chega à ficha, transferência de ponto de Herói, operações repetidas,
   falhas no MEIO de uma operação em várias fichas (o diário termina o
   que faltou sem aplicar duas vezes), permissões e a troca de sistema.
   Os dados do servidor vêm de uma FILA combinada (o rolador do
   HoraDeAventura.gs é trocado durante o teste). Dados sintéticos.
   Chamado por executar-backend.js.
   ===================================================================== */
import { ARQUIVOS_HDA } from "./gerar-hda-gs.js";

export async function testarHdaBackend({ t, preparar, novaConta, comoFn }) {
  const ler = (c) => Deno.readTextFile(new URL("../" + c, import.meta.url)).then((s) => s.replace(/\r\n/g, "\n"));
  const G = globalThis;
  const R = G.RAMAHdA;

  t.grupo("Hora de Aventura · o motor do servidor é o mesmo do navegador");
  const gs = await ler("backend/HoraDeAventura.gs");
  for (const caminho of ARQUIVOS_HDA) {
    const ini = gs.indexOf("/* >>> " + caminho + " */\n") + ("/* >>> " + caminho + " */\n").length;
    const fim = gs.indexOf("/* <<< " + caminho + " */");
    t.ok("cópia de " + caminho + " idêntica (rode testes/gerar-hda-gs.js ao mudar)", gs.slice(ini, fim).replace(/\n$/, "") === (await ler(caminho)).replace(/\n$/, ""));
  }

  const original = G.roladorDeHda;
  const publicarOriginal = G.publicarFicha;
  const fila = [];
  G.roladorDeHda = function () { if (!fila.length) throw new Error("fila de dados do servidor vazia"); return fila.shift(); };
  const rolar = (...f) => { fila.length = 0; fila.push(...f); };

  function ficha(nome, atributos, extra) {
    const b = R.fichaVazia();
    Object.assign(b.atributos, atributos);
    b.defeito = { tipo: "compulsao", descricao: "Doces" };
    b.criacao.concluida = true; b.criacao.beneficiosAplicados = true;
    b.estado.ph = 5;
    Object.assign(b, extra || {});
    return { schemaVersion: 42, tipoFicha: "hda", nome, campanhaId: null, hda: R.normalizar(b), atributos: [], status: [], pericias: [], inventario: { itens: [] }, anotacoes: { pastas: [], soltas: [] } };
  }
  let n = 0;
  const id = (p) => "hda-" + p + "-" + String(++n).padStart(5, "0");
  const bloco = (C, pid) => R.normalizar(C({ acao: "ler_personagem", personagemId: pid }).dados.hda);

  try {
    t.grupo("Hora de Aventura · fichas e campanha");
    preparar();
    const mes = novaConta("hda_mestre"), ana = novaConta("hda_ana"), bia = novaConta("hda_bia"), cris = novaConta("hda_cris"), fora = novaConta("hda_fora");
    const M = comoFn(mes), A = comoFn(ana), B = comoFn(bia), C = comoFn(cris), F = comoFn(fora);
    const fa = A({ acao: "criar_personagem", dados: ficha("Fionna", { confusao: 5, musculos: 4, esperteza: 3 }) });
    t.ok("cria a ficha de um herói", fa.ok);
    const lida = A({ acao: "ler_personagem", personagemId: fa.dados.id });
    t.ok("lê de volta o bloco hda e o tipo", lida.ok && lida.dados.tipoFicha === "hda" && lida.dados.hda.atributos.confusao === 5);
    const pa = fa.dados.id;
    const pb = B({ acao: "criar_personagem", dados: ficha("Bolo", { teimosia: 5, cachola: 4, falastrice: 3 }) }).dados.id;
    const pc = C({ acao: "criar_personagem", dados: ficha("Marshall", { esperteza: 5, jeitinho: 4, maneirice: 3 }) }).dados.id;
    const camp = M({ acao: "criar_campanha", dados: { sistema: "hda", nome: "Terra de Ooo" } }).dados.id;
    M({ acao: "salvar_participantes", campanhaId: camp, membros: [{ userId: ana.id, papel: "jogador" }, { userId: bia.id, papel: "jogador" }, { userId: cris.id, papel: "jogador" }] });
    A({ acao: "vincular_personagem", campanhaId: camp, personagemId: pa });
    B({ acao: "vincular_personagem", campanhaId: camp, personagemId: pb });
    C({ acao: "vincular_personagem", campanhaId: camp, personagemId: pc });
    const lc = M({ acao: "ler_campanha", campanhaId: camp }).dados;
    t.ok("campanha de Hora de Aventura: a Mesa de Ooo é a ferramenta", lc.sistema === "hda" && lc.mesaHda === true && lc.combate === undefined);
    const l0 = M({ acao: "ler_hda", campanhaId: camp });
    t.ok("o mestre lê a mesa com as três fichas como participantes", l0.ok && l0.dados.mestre && l0.dados.estado.participantes.filter((p) => p.tipo === "ficha").length === 3);
    t.ok("…e recebe os blocos das fichas", Object.keys(l0.dados.fichas).length === 3);
    t.recusa("de fora não lê", F({ acao: "ler_hda", campanhaId: camp }), "nao_encontrado");
    const op = (Q, operacao, opId, rev) => Q(Object.assign({ acao: "hda_operar", campanhaId: camp, opId: opId || id("op"), operacao }, rev === undefined ? {} : { rev }));

    t.grupo("Hora de Aventura · participantes do mestre e a vista");
    t.recusa("jogadora não adiciona participante", op(A, { tipo: "adicionarParticipante", id: "lich", participante: { tipo: "local", nome: "Lich", classe: "principal" } }), "sem_permissao");
    const ad = op(M, { tipo: "adicionarParticipante", id: "lich", modelo: "o-lich", participante: { tipo: "local", nome: "O Lich", classe: "principal" } });
    t.ok("o mestre adiciona o Lich do livro", ad.ok && ad.dados.estado.participantes.some((p) => p.id === "lich" && p.bloco && p.bloco.atributos.teimosia > 2));
    op(M, { tipo: "notaPrivada", texto: "O Lich quer a coroa" });
    op(M, { tipo: "editarParticipante", participante: "lich", dados: { revelar: { saude: false, estados: true } } }, id("ed"), M({ acao: "ler_hda", campanhaId: camp }).rev);
    const va = A({ acao: "ler_hda", campanhaId: camp });
    const txt = JSON.stringify(va.dados);
    t.ok("a jogadora recebe a VISTA: sem notas do mestre e sem o bloco do Lich", va.ok && !va.dados.mestre && va.dados.vista && !va.dados.estado && !txt.includes("coroa") && va.dados.vista.participantes.find((p) => p.id === "lich").bloco === null);
    t.ok("…e só o bloco da ficha dela", Object.keys(va.dados.fichas).join() === pa && va.dados.controla.join() === pa);
    t.recusa("configuração sobre um estado velho (rev): conflito", op(M, { tipo: "editarParticipante", participante: "lich", dados: { nome: "Lich" } }, id("ed"), 0), "conflito");

    t.grupo("Hora de Aventura · ação rolada no servidor, com reação e magníficos");
    t.recusa("jogadora não age pela ficha de outra", op(A, { tipo: "iniciarResolucao", ator: pb, acao: "atacar", atributo: "confusao" }), "dados_invalidos");
    t.ok("Fionna ataca o Lich", op(A, { tipo: "iniciarResolucao", ator: pa, acao: "atacar", atributo: "confusao", alvos: ["lich"], resolucaoId: "ataque1" }).ok);
    rolar(6, 6, 4, 1, 1);
    const rl = op(A, { tipo: "rolarResolucao", resolucao: "ataque1" });
    t.ok("os dados caem no servidor", rl.ok && rl.resultado.rolagens[0].faces.join() === "6,6,4,1,1");
    const rec = M({ acao: "ler_hda", campanhaId: camp });
    const recarregado = rec.dados.estado.resolucoes.find((r) => r.id === "ataque1");
    t.ok("recarregar mostra a mesma rolagem (nada se rola de novo)", recarregado.rolagem.dados.map((d) => d.face).join() === "6,6,4,1,1");
    t.ok("trava", op(A, { tipo: "travar", resolucao: "ataque1" }).ok);
    t.recusa("jogadora não reage pelo Lich", op(A, { tipo: "reagir", resolucao: "ataque1", alvo: "lich" }), "dados_invalidos");
    rolar(1, 1, 1, 1, 1, 1);
    t.ok("o mestre reage pelo Lich", op(M, { tipo: "reagir", resolucao: "ataque1", alvo: "lich" }).ok);
    t.ok("e trava a reação", op(M, { tipo: "travarReacao", resolucao: "ataque1", alvo: "lich" }).ok);
    const v1 = M({ acao: "ler_hda", campanhaId: camp }).dados.estado.resolucoes.find((r) => r.id === "ataque1");
    t.ok("resolvida com dois magníficos", v1.estado === "resolvida" && v1.alvos[0].resultado.magnificos === 2);
    t.ok("aloca dano e aturdido", op(A, { tipo: "alocar", resolucao: "ataque1", alvo: "lich", v: v1.v, alocacoes: [{ chave: "acao:0" }, { chave: "acao:1", escolha: "aturdido" }] }).ok);
    /* A tela manda a assinatura da prévia que a pessoa viu: o servidor
       recalcula e recusa se não bater (outra aba mudou algo no meio). */
    const lidoM = M({ acao: "ler_hda", campanhaId: camp }).dados;
    const pv = G.RAMAHdAMesa.previaDaAplicacao(lidoM.estado, { fichas: lidoM.fichas }, { resolucao: "ataque1" });
    t.ok("a prévia do mestre, com a mesa inteira, diz o que vai acontecer", pv.ok && pv.efeitos.lich && pv.efeitos.lich.some((e) => e.tipo === "dano") && pv.efeitos.lich.some((e) => e.tipo === "estado" && e.estado.chave === "aturdido"));
    const recusada = op(A, { tipo: "aplicarResolucao", resolucao: "ataque1", previa: "outra-coisa-0" });
    t.ok("prévia que não bate: recusada, nada aplicado", !recusada.ok && recusada.erro === "conflito" && /confira de novo/.test(recusada.motivo || "") &&
      M({ acao: "ler_hda", campanhaId: camp }).dados.estado.participantes.find((p) => p.id === "lich").bloco.estado.dano === 0);
    const apl = op(A, { tipo: "aplicarResolucao", resolucao: "ataque1", previa: pv.assinatura });
    const lich = apl.ok && M({ acao: "ler_hda", campanhaId: camp }).dados.estado.participantes.find((p) => p.id === "lich");
    t.ok("o Lich sofre 2 níveis e fica aturdido", lich && lich.bloco.estado.dano === 2 && lich.bloco.estado.estados.some((e) => e.chave === "aturdido"));
    const hist = M({ acao: "listar_rolagens", campanhaId: camp });
    t.ok("as rolagens do servidor entram no histórico da campanha", hist.ok && JSON.stringify(hist.dados).includes("Atacar"));
    /* A situação mudou entre o teste e o aplicar (o alvo saiu da cena): a
       resposta diz o quê, para a tela pedir confirmação; confirmado,
       aplica só ao que continua valendo. */
    t.ok("Fionna ataca o Lich de novo", op(A, { tipo: "iniciarResolucao", ator: pa, acao: "atacar", atributo: "confusao", alvos: ["lich"], resolucaoId: "ataque2" }).ok);
    rolar(6, 5, 5, 1, 1);
    op(A, { tipo: "rolarResolucao", resolucao: "ataque2" });
    op(A, { tipo: "travar", resolucao: "ataque2" });
    rolar(1, 1, 1, 1, 1, 1);
    op(M, { tipo: "reagir", resolucao: "ataque2", alvo: "lich" });
    op(M, { tipo: "travarReacao", resolucao: "ataque2", alvo: "lich" });
    op(M, { tipo: "editarParticipante", participante: "lich", dados: { ativo: false } }, id("ed"), M({ acao: "ler_hda", campanhaId: camp }).rev);
    const danoAntes = M({ acao: "ler_hda", campanhaId: camp }).dados.estado.participantes.find((p) => p.id === "lich").bloco.estado.dano;
    const mud = op(A, { tipo: "aplicarResolucao", resolucao: "ataque2" });
    t.ok("a resposta traz o que mudou (não estrutural)", !mud.ok && mud.erro === "conflito" && Array.isArray(mud.mudou) && mud.mudou.some((x) => /saiu da cena/.test(x)) && mud.estrutural === false);
    const conf = op(A, { tipo: "aplicarResolucao", resolucao: "ataque2", confirmarMudancas: true });
    const lich2 = M({ acao: "ler_hda", campanhaId: camp }).dados.estado.participantes.find((p) => p.id === "lich");
    t.ok("confirmado: aplica, e quem saiu da cena não sofre nada", conf.ok && lich2.bloco.estado.dano === danoAntes);
    op(M, { tipo: "editarParticipante", participante: "lich", dados: { ativo: true } }, id("ed"), M({ acao: "ler_hda", campanhaId: camp }).rev);

    t.grupo("Hora de Aventura · quem recebe, duas contas e a resposta perdida");
    const danoDe = (p) => M({ acao: "ler_hda", campanhaId: camp }).dados.fichas[p].estado.dano;
    const estadosDe = (p) => M({ acao: "ler_hda", campanhaId: camp }).dados.fichas[p].estado.estados.map((e) => e.chave).join();
    /* Sem ninguém registrado: o Aturdido não volta para quem atacou. */
    op(A, { tipo: "iniciarResolucao", ator: pa, acao: "atacar", atributo: "confusao", alvos: [], resolucaoId: "solto" });
    rolar(6, 5, 1, 1, 1, 1);
    op(A, { tipo: "rolarResolucao", resolucao: "solto" }); op(A, { tipo: "travar", resolucao: "solto" });
    const antesA = [danoDe(pa), estadosDe(pa)];
    const solto = op(A, { tipo: "aplicarResolucao", resolucao: "solto", magnificos: [{ alocacoes: [{ chave: "acao:1", escolha: "aturdido" }] }] });
    t.ok("atacar sem alvo: a ficha de quem atacou fica igual no servidor", solto.ok && JSON.stringify([danoDe(pa), estadosDe(pa)]) === JSON.stringify(antesA));
    t.ok("…e o histórico diz o que ficou para a mesa", /na mesa: .*aturdido/.test((solto.resultado || {}).historico || ""), (solto.resultado || {}).historico);
    /* Curar: magníficos, prévia da jogadora (sem a ficha do outro) e
       aplicar numa operação só. A resposta se perde e ela repete. */
    op(M, { tipo: "aplicarDano", participante: pb, niveis: 2 });
    op(A, { tipo: "iniciarResolucao", ator: pa, acao: "curar", alvos: [pb], dificuldade: 0, resolucaoId: "cura4d" });
    rolar(6, 5, 1, 1, 1, 1);
    op(A, { tipo: "rolarResolucao", resolucao: "cura4d" }); op(A, { tipo: "travar", resolucao: "cura4d" });
    const vA = A({ acao: "ler_hda", campanhaId: camp }).dados;
    t.ok("a jogadora não recebe a ficha do outro", !vA.fichas[pb]);
    const mags = [{ alvo: pb, alocacoes: [{ chave: "acao:0" }] }];
    const pvA = G.RAMAHdAMesa.previaDaAplicacao(vA.vista, { fichas: vA.fichas }, { resolucao: "cura4d", magnificos: mags });
    t.ok("…e a prévia dela diz o que chega, sem inventar a conta", pvA.ok && pvA.pessoas.length === 1 && pvA.pessoas[0].semFicha && /até 2 níveis/.test(pvA.pessoas[0].linhas[0].texto), JSON.stringify(pvA.pessoas));
    const danoBolo = danoDe(pb), pedido = { tipo: "aplicarResolucao", resolucao: "cura4d", magnificos: mags, previas: pvA.assinaturas }, mesma = id("cu");
    const alheia = op(B, { tipo: "aplicarResolucao", resolucao: "cura4d" });
    t.recusa("a outra jogadora não aplica o teste da Ana", alheia, "dados_invalidos");
    const cu1 = op(A, pedido, mesma), cu2 = op(A, pedido, mesma), cu3 = op(M, { tipo: "aplicarResolucao", resolucao: "cura4d" });
    t.ok("aplicada, repetida e aplicada pelo mestre: a cura vale uma vez", cu1.ok && cu2.ok && cu2.repetida && cu3.ok && danoDe(pb) === danoBolo - 2, JSON.stringify([danoBolo, danoDe(pb)]));
    t.ok("o histórico diz quanto o Bolo recuperou de verdade", /recupera 2 níveis de saúde \(saúde \d → \d de \d\)/.test((cu1.resultado || {}).historico || ""), (cu1.resultado || {}).historico);

    t.grupo("Hora de Aventura · o mestre muda a ficha (I1) e o PH (F6/F7)");
    const d1 = op(M, { tipo: "aplicarDano", participante: pb, niveis: 2 });
    t.ok("dano do mestre aplicado", d1.ok);
    t.igual("I1 a ficha da Bia guarda o dano", bloco(B, pb).estado.dano, 2);
    t.igual("I1 a mesa mostra o mesmo dano", d1.dados.fichas[pb].estado.dano, 2);
    const tr = id("tr");
    t.ok("F6 o mestre aprova a ajuda: um PH da Ana para o Bolo", op(M, { tipo: "ganharPH", participante: pb, motivo: "ajuda", de: pa }, tr).ok);
    t.iguais("F6 Ana 4, Bolo 6", [bloco(A, pa).estado.ph, bloco(B, pb).estado.ph], [4, 6]);
    const rep = op(M, { tipo: "ganharPH", participante: pb, motivo: "ajuda", de: pa }, tr);
    t.ok("F7 repetir a mesma requisição", rep.ok && rep.repetida);
    t.iguais("F7 nenhuma transferência nova", [bloco(A, pa).estado.ph, bloco(B, pb).estado.ph], [4, 6]);
    t.recusa("jogadora não aplica dano", op(A, { tipo: "aplicarDano", participante: pb, niveis: 1 }), "sem_permissao");

    t.grupo("Hora de Aventura · interrupções e o diário (I6, I7, I8)");
    /* Falha ao gravar a SEGUNDA ficha da transferência. */
    let chamadas = 0, falharNa = 2;
    G.publicarFicha = function (reg, fic, o) { chamadas++; if (chamadas === falharNa) return { ok: false, erro: "falha_simulada" }; return publicarOriginal(reg, fic, o); };
    const tr2 = id("tr");
    const parcial = op(M, { tipo: "ganharPH", participante: pb, motivo: "ajuda", de: pa }, tr2);
    t.ok("I6 a falha no meio responde 'parcial'", !parcial.ok && parcial.erro === "parcial");
    G.publicarFicha = publicarOriginal;
    const somaAntes = bloco(A, pa).estado.ph + bloco(B, pb).estado.ph;
    t.ok("I6 só uma das fichas mudou até aqui", somaAntes === 9 || somaAntes === 11, "soma " + somaAntes);
    const retomada = op(M, { tipo: "ganharPH", participante: pb, motivo: "ajuda", de: pa }, tr2);
    t.ok("I6 repetir termina a operação", retomada.ok);
    t.iguais("I6 saldo conjunto correto depois da retomada", [bloco(A, pa).estado.ph, bloco(B, pb).estado.ph], [3, 7]);

    /* XP para as três; a gravação da TERCEIRA falha. */
    chamadas = 0; falharNa = 3;
    G.publicarFicha = function (reg, fic, o) { chamadas++; if (chamadas === falharNa) return { ok: false, erro: "falha_simulada" }; return publicarOriginal(reg, fic, o); };
    const xp = id("xp");
    const p3 = op(M, { tipo: "concederXP", concessoes: [pa, pb, pc].map((p) => ({ participante: p, valor: 5, motivo: "Sessão 1" })) }, xp);
    t.ok("I7 efeito coletivo interrompido depois de duas fichas", !p3.ok && p3.erro === "parcial");
    G.publicarFicha = publicarOriginal;
    const pendentes = M({ acao: "ler_hda", campanhaId: camp }).dados.pendentes;
    t.igual("I7 a mesa guarda a entrada no diário", pendentes, 1);
    /* Outra operação chega antes da repetição: o diário termina primeiro. */
    t.ok("I7 uma operação nova termina o diário antes", op(M, { tipo: "registrarNota", texto: "Pausa para o lanche" }).ok);
    t.iguais("I7 cada herói com 5 XP, uma vez só", [pa, pb, pc].map((p) => R.saldoXP(bloco(M, p)).saldo), [5, 5, 5]);
    t.ok("I7 repetir a operação original não dá XP de novo", op(M, { tipo: "concederXP", concessoes: [pa, pb, pc].map((p) => ({ participante: p, valor: 5 })) }, xp).repetida);
    t.iguais("I7 continua 5 cada", [pa, pb, pc].map((p) => R.saldoXP(bloco(M, p)).saldo), [5, 5, 5]);

    /* I8: o turno avança na mesa e a gravação da ficha falha. */
    op(M, { tipo: "aplicarEstado", participante: pc, estado: { chave: "aturdido", duracao: { tipo: "turnos", restante: 3 } } });
    op(M, { tipo: "iniciarCombate" });
    const ordem = M({ acao: "ler_hda", campanhaId: camp }).dados.estado.iniciativa.ordem;
    t.igual("Marshall (Esperteza 5) começa", ordem[0], pc);
    chamadas = 0; falharNa = 1;
    G.publicarFicha = function (reg, fic, o) { chamadas++; if (chamadas === falharNa) return { ok: false, erro: "falha_simulada" }; return publicarOriginal(reg, fic, o); };
    const passa = id("vez");
    t.ok("I8 passar a vez com a ficha falhando: parcial", op(M, { tipo: "passarVez", vez: pc }, passa).erro === "parcial");
    G.publicarFicha = publicarOriginal;
    t.ok("I8 repetir termina", op(M, { tipo: "passarVez", vez: pc }, passa).ok);
    const depois = M({ acao: "ler_hda", campanhaId: camp }).dados.estado;
    t.igual("I8 a vez avançou uma vez só", depois.iniciativa.ordem.indexOf(depois.tempo.vez), 1);
    t.igual("I8 o estado do Marshall perdeu um turno só", bloco(C, pc).estado.estados.find((e) => e.chave === "aturdido").duracao.restante, 2);
    t.recusa("I4 passar a vez de novo com a vez antiga é conflito", op(M, { tipo: "passarVez", vez: pc }), "conflito");

    t.grupo("Hora de Aventura · histórico real, privacidade e diário sem benefício sem débito");
    /* O histórico conta pelo limiar REAL (cansado: 5 ou 6). */
    op(M, { tipo: "aplicarEstado", participante: pb, estado: { chave: "cansado", duracao: { tipo: "cena" } } });
    op(B, { tipo: "iniciarResolucao", ator: pb, acao: "levantar", atributo: "musculos", resolucaoId: "cansada" });
    rolar(5, 4, 6, 1, 1, 1);
    const rc = op(B, { tipo: "rolarResolucao", resolucao: "cansada" });
    t.ok("a rolagem cansada traz o que valeu (limiar 5)", rc.ok && rc.resultado.rolagens[0].limiar === 5, JSON.stringify(rc.resultado && rc.resultado.rolagens));
    const histB = M({ acao: "listar_rolagens", campanhaId: camp }).dados.rolagens.find((x) => /Levantar/.test(x.nome));
    t.ok("o histórico mostra o resultado do motor (5 e 4 cansado = 1 sucesso; 'face ≥ 4' daria 2)", histB && histB.resultado.total === 1 && /sucesso com 5\+/.test(histB.resultado.totalTexto || ""), JSON.stringify(histB && histB.resultado));
    op(B, { tipo: "cancelarResolucao", resolucao: "cansada" });
    /* Rolagem oculta do mestre: só o mestre vê no histórico. */
    op(M, { tipo: "iniciarResolucao", ator: "lich", acao: "perceber", atributo: "esperteza", resolucaoId: "segredo", oculta: true });
    rolar(6, 6, 6, 6, 6, 6, 6, 6);
    op(M, { tipo: "rolarResolucao", resolucao: "segredo" });
    const doMestre = M({ acao: "listar_rolagens", campanhaId: camp }).dados.rolagens.some((x) => /Perceber/.test(x.nome));
    const daJogadora = A({ acao: "listar_rolagens", campanhaId: camp }).dados.rolagens.some((x) => /Perceber/.test(x.nome));
    t.ok("rolagem oculta: o mestre vê, a jogadora nem recebe", doMestre && !daJogadora);
    op(M, { tipo: "cancelarResolucao", resolucao: "segredo" });
    /* A ficha que o mestre esconde na mesa some da lista da jogadora. */
    const fg = M({ acao: "criar_personagem", dados: ficha("Gunter", { teimosia: 5 }) });
    M({ acao: "vincular_personagem", campanhaId: camp, personagemId: fg.dados.id });
    const revG = M({ acao: "ler_hda", campanhaId: camp }).rev;
    op(M, { tipo: "editarParticipante", participante: fg.dados.id, dados: { oculto: true } }, id("ed"), revG);
    const vistaA = A({ acao: "ler_hda", campanhaId: camp }).dados;
    t.ok("ficha oculta do mestre: a jogadora não recebe nome nem resumo", !vistaA.personagens.some((p) => p.id === fg.dados.id) && !JSON.stringify(vistaA).includes("Gunter"));
    t.ok("…o mestre continua vendo", M({ acao: "ler_hda", campanhaId: camp }).dados.personagens.some((p) => p.id === fg.dados.id));
    t.ok("a vista não leva a conta dona de outra ficha", !JSON.stringify(vistaA.vista.participants || vistaA.vista.participantes.filter((p) => p.id !== pa)).includes('"dono"'));
    /* Diário: a ficha que pagaria mudou antes da retomada. */
    const phAntes = [bloco(A, pa).estado.ph, bloco(B, pb).estado.ph];
    let chamadas2 = 0;
    G.publicarFicha = function (reg, fic, o) { chamadas2++; if (chamadas2 === 1) return { ok: false, erro: "falha_simulada" }; return publicarOriginal(reg, fic, o); };
    const tr3 = id("tr");
    const p1 = op(M, { tipo: "ganharPH", participante: pb, motivo: "ajuda", de: pa }, tr3);
    G.publicarFicha = publicarOriginal;
    t.ok("quem paga grava primeiro: falhou a primeira, nenhuma mudou", !p1.ok && p1.erro === "parcial" && bloco(A, pa).estado.ph === phAntes[0] && bloco(B, pb).estado.ph === phAntes[1]);
    const lidaA = A({ acao: "ler_personagem", personagemId: pa });
    const zerada = JSON.parse(JSON.stringify(lidaA.dados)); zerada.hda.estado.ph = 0;
    t.ok("(a dona zera o próprio PH antes da retomada)", A({ acao: "salvar_personagem", personagemId: pa, rev: lidaA.rev, dados: zerada }).ok);
    const ret = op(M, { tipo: "registrarNota", texto: "Volta do lanche" });
    t.ok("a retomada não dá o ponto sem tirar de quem pagaria", ret.ok && bloco(B, pb).estado.ph === phAntes[1] && bloco(A, pa).estado.ph === 0);
    const regMestre = M({ acao: "ler_hda", campanhaId: camp }).dados.estado.registro;
    t.ok("…e o mestre vê o motivo no registro (privado)", regMestre.some((x) => /não pôde terminar/.test(x.texto) && x.publico === false));
    t.ok("…que a jogadora não recebe", !A({ acao: "ler_hda", campanhaId: camp }).dados.vista.registro.some((x) => /não pôde terminar/.test(x.texto)));
    /* Pagamento conferido antes de gravar: sem PH, nada é gravado. */
    const revAntes = M({ acao: "ler_hda", campanhaId: camp }).rev;
    t.recusa("sem ponto de Herói, a ajuda é recusada antes de gravar", op(M, { tipo: "ganharPH", participante: pb, motivo: "ajuda", de: pa }), "dados_invalidos");
    t.igual("…a mesa não mudou de revisão", M({ acao: "ler_hda", campanhaId: camp }).rev, revAntes);

    t.grupo("Hora de Aventura · permissões (I11, I12)");
    t.ok("Ana começa uma ação", op(A, { tipo: "iniciarResolucao", ator: pa, acao: "atacar", atributo: "confusao", resolucaoId: "aberta" }).ok);
    M({ acao: "salvar_participantes", campanhaId: camp, membros: [{ userId: bia.id, papel: "jogador" }, { userId: cris.id, papel: "jogador" }] });
    rolar(6, 6, 6, 6, 6);
    t.ok("I11 sem permissão, a confirmação posterior é recusada", !op(A, { tipo: "rolarResolucao", resolucao: "aberta" }).ok);
    t.recusa("I12 quem é de fora não opera", op(F, { tipo: "registrarNota", texto: "oi" }), "nao_encontrado");

    t.grupo("Hora de Aventura · Homebrew no servidor (tipos, criatura e cópias na mesa)");
    const hbEst = M({ acao: "salvar_homebrew", dados: { tipo: "item", nome: "Grudento", descricao: "Coberto de chiclete.", modelo: { versao: 1, sistema: "hda", grupo: "estrutural", subtipo: "estado", def: { efeito: "bonus", valor: 1, alcance: "fisica" } } } });
    t.ok("estado Homebrew de Hora de Aventura é aceito como estrutural", hbEst.ok);
    t.recusa("subtipo que Hora de Aventura não tem é recusado", M({ acao: "salvar_homebrew", dados: { tipo: "item", nome: "X", modelo: { versao: 1, sistema: "hda", grupo: "estrutural", subtipo: "classe", def: {} } } }), "dados_invalidos");
    const hbCri = M({ acao: "salvar_homebrew", dados: { tipo: "criatura", sistema: "hda", nome: "Goma gigante", hda: { tipo: "secundaria", tamanho: "gigante", atributos: { musculos: 5 }, proezas: [] } } });
    const listaHb = M({ acao: "listar_homebrew", escopo: "meus", resumo: true });
    const regEst = (listaHb.dados || []).find((r) => r.id === hbEst.dados.id), regCri = (listaHb.dados || []).find((r) => r.id === hbCri.dados.id);
    t.ok("a coluna do estado é 'estado' e a criatura resume como 'hda'", regEst && regEst.tipo === "estado" && regCri && regCri.resumo && regCri.resumo.sistema === "hda" && regCri.resumo.tamanho === "gigante");
    const estadoHb = R.normalizarEstadoHomebrew({ nome: "Grudento", homebrewId: hbEst.dados.id, efeitos: [{ tipo: "bonus", valor: -1, escopo: "fisica" }, { tipo: "eval", codigo: "x" }] });
    const ae = op(M, { tipo: "aplicarEstado", participante: "lich", estado: { chave: estadoHb.chave, homebrew: estadoHb, duracao: { tipo: "cena" } } });
    const lichHb = ae.ok && M({ acao: "ler_hda", campanhaId: camp }).dados.estado.participantes.find((p) => p.id === "lich");
    const eHb = lichHb && lichHb.bloco.estado.estados.find((e) => e.chave === estadoHb.chave);
    t.ok("a mesa do servidor aplica o estado Homebrew com a cópia (só o efeito declarativo)", !!eHb && eHb.homebrew && eHb.homebrew.efeitos.length === 1 && !JSON.stringify(eHb).includes("eval"), ae.motivo || "");
    const criHb = R.normalizarCriaturaHomebrew({ nome: "Goma gigante", homebrewId: hbCri.dados.id, tipo: "secundaria", tamanho: "gigante", atributos: { musculos: 5 } });
    const adHb = op(M, { tipo: "adicionarParticipante", id: "goma", modeloHomebrew: criHb, participante: { tipo: "local", nome: "Goma", classe: "secundaria" } });
    t.ok("a criatura Homebrew entra na mesa pelo modelo", adHb.ok && adHb.dados.estado.participantes.some((p) => p.id === "goma" && p.bloco.atributos.musculos === 5 && p.bloco.tamanho === "gigante"));
    const acaoHb = R.normalizarAcaoHomebrew({ nome: "Cantar uma balada", tipo: "social", atributo: "maneirice", reacao: "teimosia", homebrewId: "A1" });
    /* Fionna já não está nesta mesa: o servidor recusa e diz, em vez de
       descartar o alvo calado e seguir com o teste sem ninguém. */
    const semFionna = op(M, { tipo: "iniciarResolucao", ator: "goma", acao: "atacar", atributo: "confusao", alvos: [pa], resolucaoId: "ausente" });
    t.ok("alvo que saiu: o servidor recusa e diz quem", !semFionna.ok && semFionna.alvoAusente === true && /Fionna/.test(semFionna.motivo || ""));
    t.ok("a ação Homebrew vira a ação da resolução no servidor", op(M, { tipo: "iniciarResolucao", ator: "goma", acao: acaoHb.chave, acaoHomebrew: acaoHb, atributo: "maneirice", alvos: ["lich"], resolucaoId: "balada" }).ok &&
      M({ acao: "ler_hda", campanhaId: camp }).dados.estado.resolucoes.some((r) => r.id === "balada" && r.nome === "Cantar uma balada" && r.tipoDaAcao === "social"));
    op(M, { tipo: "abandonar", resolucao: "balada" });

    t.grupo("Hora de Aventura · a jogada que anda sozinha (rodada 4E)");
    {
      const mesa = () => M({ acao: "ler_hda", campanhaId: camp }).dados.estado, res = (x) => mesa().resolucoes.find((r) => r.id === x);
      op(M, { tipo: "iniciarResolucao", ator: "goma", acao: "atacar", atributo: "confusao", alvos: ["lich"], circunstancia: -20, resolucaoId: "vazia" });
      const passo = id("op"), rolarVazia = { tipo: "rolarResolucao", resolucao: "vazia", seguir: true, concluir: true };
      rolar();
      const um = op(M, rolarVazia, passo), registros = mesa().registro.length, dois = op(M, rolarVazia, passo);
      t.igual("reserva vazia sem nada a decidir: um pedido conclui o teste", JSON.stringify([um.ok, res("vazia").estado]), JSON.stringify([true, "aplicada"]));
      t.igual("repetir o pedido perdido não conclui nem registra de novo", JSON.stringify([dois.ok, !!dois.repetida, mesa().registro.length]), JSON.stringify([true, true, registros]));
      op(M, { tipo: "iniciarResolucao", ator: "goma", acao: "atacar", atributo: "confusao", alvos: ["lich"], circunstancia: -20, resolucaoId: "antiga" });
      t.igual("uma tela antiga, que não pede para seguir, continua passo a passo", JSON.stringify([op(M, { tipo: "rolarResolucao", resolucao: "antiga" }).ok, res("antiga").estado]), JSON.stringify([true, "rolada"]));
      op(M, { tipo: "abandonar", resolucao: "antiga" });
      op(M, { tipo: "adicionarParticipante", id: "teimoso", participante: { tipo: "local", nome: "Teimoso", classe: "secundaria", bloco: ficha("Teimoso", {}, { proezas: [{ id: "p1", chave: "rebelde", ativa: true }] }).hda } });
      op(M, { tipo: "iniciarResolucao", ator: "goma", acao: "convencer", atributo: "maneirice", alvos: ["teimoso"], resolucaoId: "rebelde" });
      const nd = res("rebelde").reserva.dados;
      op(M, { tipo: "rolarResolucao", resolucao: "rebelde", faces: Array(nd).fill(4) });
      const sem = op(M, { tipo: "travar", resolucao: "rebelde" });
      t.ok("Rebelde com dados à mão: o servidor diz de quem faltam as faces e não muda nada", !sem.ok && sem.faltaRebelde && sem.faltaRebelde.pid === "teimoso" && res("rebelde").estado === "rolada", JSON.stringify(sem).slice(0, 300));
      op(M, { tipo: "abandonar", resolucao: "rebelde" });
    }

    t.grupo("Hora de Aventura · trocar o sistema guarda a mesa (I10)");
    const sc = M({ acao: "ler_campanha", campanhaId: camp });
    M({ acao: "salvar_campanha", campanhaId: camp, rev: sc.rev, dados: { sistema: "universal" } });
    t.recusa("numa campanha Universal a Mesa de Ooo não responde", M({ acao: "ler_hda", campanhaId: camp }), "outro_sistema");
    t.recusa("nem opera", op(M, { tipo: "registrarNota", texto: "x" }), "outro_sistema");
    const sc2 = M({ acao: "ler_campanha", campanhaId: camp });
    M({ acao: "salvar_campanha", campanhaId: camp, rev: sc2.rev, dados: { sistema: "hda" } });
    const volta = M({ acao: "ler_hda", campanhaId: camp });
    t.ok("voltando, a mesa volta como estava", volta.ok && volta.dados.estado.participantes.some((p) => p.id === "lich" && p.bloco.estado.dano === 2));
  } finally {
    G.roladorDeHda = original;
    G.publicarFicha = publicarOriginal;
  }
}
