/* =====================================================================
   R.A.M.A. — testes do backend: Ordem Paranormal RPG II (Ordem2.gs, v9.0)
   ---------------------------------------------------------------------
   Uma sessão curta com um Mestre e duas jogadoras, pelo servidor
   simulado: fichas prontas copiadas, campanha de Ordem II, configuração
   com rev, ponto de interesse com nota privada, investigação (passiva e
   Examinar com o custo de PD), combate em fases com dano gravado na
   ficha, "recarregar" (ler de novo), repetir o MESMO opId sem duplicar
   custo nem dano, permissões dos dois papéis e trocar o sistema da
   campanha sem perder a mesa. Os dados do servidor vêm de uma FILA
   combinada. Dados sintéticos. Chamado por executar-backend.js.
   ===================================================================== */

import { ARQUIVOS_ORDEM2 } from "./gerar-ordem2-gs.js";

export async function testarOrdem2Backend({ t, preparar, novaConta, comoFn }) {
  const ler = (c) => Deno.readTextFile(new URL("../" + c, import.meta.url)).then((s) => s.replace(/\r\n/g, "\n"));
  const G = globalThis;
  const R = G.RAMAOrdem2;

  t.grupo("Ordem II · o motor do servidor é o mesmo do navegador");
  const gs = await ler("backend/Ordem2.gs");
  for (const caminho of ARQUIVOS_ORDEM2) {
    const ini = gs.indexOf("/* >>> " + caminho + " */\n") + ("/* >>> " + caminho + " */\n").length;
    const fim = gs.indexOf("/* <<< " + caminho + " */");
    t.ok("cópia de " + caminho + " idêntica (rode testes/gerar-ordem2-gs.js ao mudar)", gs.slice(ini, fim).replace(/\n$/, "") === (await ler(caminho)).replace(/\n$/, ""));
  }

  const original = G.roladorDeOrdem2;
  const fila = [];
  G.roladorDeOrdem2 = function () { if (!fila.length) throw new Error("fila de dados do servidor vazia"); return fila.shift(); };
  const rolar = (...f) => { fila.length = 0; fila.push(...f); };

  function ficha(preset, nome) {
    return { schemaVersion: 35, tipoFicha: "ordem2", nome: nome || preset, campanhaId: null, ordem2: R.dePreset(preset), atributos: [], status: [], pericias: [], inventario: { itens: [] }, anotacoes: { pastas: [], soltas: [] } };
  }
  let n = 0;
  const id = (p) => "o2-" + p + "-" + String(++n).padStart(4, "0");

  try {
    t.grupo("Ordem II · fichas e campanha");
    preparar();
    const mes = novaConta("o2_mestre"), ana = novaConta("o2_ana"), bia = novaConta("o2_bia"), fora = novaConta("o2_fora");
    const M = comoFn(mes), A = comoFn(ana), B = comoFn(bia), F = comoFn(fora);
    const fa = A({ acao: "criar_personagem", dados: ficha("rhiona", "Rhiona") });
    t.ok("cria a ficha copiada do preset", fa.ok);
    const lida = A({ acao: "ler_personagem", personagemId: fa.dados.id });
    t.ok("lê de volta o bloco ordem2, sem bloco `ordem`", lida.ok && lida.dados.tipoFicha === "ordem2" && lida.dados.ordem2.recursos.pv.max === 22 && !lida.dados.ordem);
    const fb = B({ acao: "criar_personagem", dados: ficha("cavan", "Cavan") }).dados.id;
    const camp = M({ acao: "criar_campanha", dados: { sistema: "ordem2", nome: "Ballynyr" } }).dados.id;
    M({ acao: "salvar_participantes", campanhaId: camp, membros: [{ userId: ana.id, papel: "jogador" }, { userId: bia.id, papel: "jogador" }] });
    A({ acao: "vincular_personagem", campanhaId: camp, personagemId: fa.dados.id });
    B({ acao: "vincular_personagem", campanhaId: camp, personagemId: fb });
    const lc = M({ acao: "ler_campanha", campanhaId: camp }).dados;
    t.ok("campanha de Ordem II: a mesa de Ordem II é a ferramenta (sem o combate de Ordem I)", lc.sistema === "ordem2" && lc.mesaOrdem2 === true && lc.combate === undefined);
    const l0 = M({ acao: "ler_ordem2", campanhaId: camp });
    t.ok("o Mestre lê a mesa com os dois personagens", l0.ok && l0.dados.mestre && l0.dados.personagens.length === 2);
    t.recusa("de fora não lê", F({ acao: "ler_ordem2", campanhaId: camp }), "nao_encontrado");
    const pa = fa.dados.id;
    const op = (C, operacao, opId, rev) => C(Object.assign({ acao: "ordem2_operar", campanhaId: camp, opId: opId || id("op"), operacao }, rev === undefined ? {} : { rev }));
    const fichaDe = (C, pid) => C({ acao: "ler_personagem", personagemId: pid }).dados.ordem2;

    t.grupo("Ordem II · configuração com rev e papéis");
    t.recusa("jogadora não configura", op(A, { tipo: "configurar", perfil: "alpha-contemporaneo" }), "sem_permissao");
    const cfg = op(M, { tipo: "configurar", perfil: "beta-vigilia", ambientacao: "vigilia" }, id("cfg"), 0);
    t.ok("o Mestre escolhe a ambientação (Contos da Vigília); o perfil antigo no pedido não muda regra", cfg.ok && cfg.dados.estado.ambientacao === "vigilia" && cfg.dados.estado.regras === G.RAMAOrdem2Catalogo.REGRAS.id && cfg.dados.estado.perfil === undefined);
    t.recusa("configuração sobre um estado velho: conflito", op(M, { tipo: "configurar", perfil: "alpha-contemporaneo" }, id("cfg"), 0), "conflito");
    t.recusa("jogadora não age pelo personagem da outra", op(A, { tipo: "teste", quem: fb, pedido: { pericia: "luta" } }), "dados_invalidos");

    t.grupo("Ordem II · investigação (vista sem soluções)");
    op(M, { tipo: "ponto", ponto: { id: "pt1", nome: "Potes de argila", descricao: "Dois potes tampados.", notaPrivada: "Bálsamo de confrei: 2d4 PV.", contextual: "Abertos, mostram a pasta verde.", pistas: [{ id: "q1", pericias: ["percepcao"], dt: 6, texto: "Parecem só potes." }, { id: "q2", pericias: ["medicina"], dt: 8, texto: "É um bálsamo." }] } }, id("pt"), cfg.rev);
    const vista = JSON.stringify(A({ acao: "ler_ordem2", campanhaId: camp }).dados);
    t.ok("a jogadora vê o ponto, mas não a nota privada, o contexto nem as pistas", vista.includes("Potes de argila") && !vista.includes("confrei") && !vista.includes("pasta verde") && !vista.includes("É um bálsamo"));
    const pas = op(A, { tipo: "investigar", quem: pa, ponto: "pt1", pericia: "percepcao", modo: "nada" });
    t.ok("revelação passiva pela face nominal (Percepção d6 → DT 6)", pas.ok && pas.resultado.resultado.novas.length === 1);
    const pdAntes = fichaDe(A, pa).recursos.pd.atual;
    rolar(2, 1);
    const opEx = id("ex");
    const ex = op(A, { tipo: "investigar", quem: pa, ponto: "pt1", pericia: "percepcao", modo: "examinar", confirmar: true }, opEx);
    t.ok("Examinar sem informação nova: −1 PD gravado na ficha", ex.ok && fichaDe(A, pa).recursos.pd.atual === pdAntes - 1, JSON.stringify(ex).slice(0, 300));
    const ex2 = op(A, { tipo: "investigar", quem: pa, ponto: "pt1", pericia: "percepcao", modo: "examinar", confirmar: true }, opEx);
    t.ok("repetir o MESMO opId não cobra de novo", ex2.ok && ex2.repetida && fichaDe(A, pa).recursos.pd.atual === pdAntes - 1);
    const rol = M({ acao: "listar_rolagens", campanhaId: camp });
    t.ok("a rolagem do servidor entra no histórico da campanha", rol.ok && JSON.stringify(rol.dados).includes("Examinar"));

    t.grupo("Ordem II · combate em fases, dano na ficha, recarga e repetição");
    const ic = op(M, { tipo: "iniciarCombate", personagens: [pa, fb], antecipar: false, npcs: [{ nome: "Afogado", pv: 6, pericias: { luta: 6, acrobacia: 4, percepcao: 4 }, ataques: [{ nome: "Garras", alcance: "corpo", dano: 2 }] }, { nome: "Afogado oculto", pv: 6, oculto: true }] });
    const npc = ic.dados.estado.combate.participantes.find((p) => p.tipo === "npc" && !p.oculto);
    const vj = A({ acao: "ler_ordem2", campanhaId: camp }).dados.vista;
    t.ok("a jogadora não vê o NPC oculto nem os números do NPC", vj.combate.participantes.length === 3 && !vj.combate.participantes.some((p) => p.bloco));
    const martelo = fichaDe(A, pa).itens.find((i) => i.nome === "Martelo de forja");
    t.ok("a jogadora declara o ataque da Rhiona", op(A, { tipo: "declarar", quem: pa, acao: "agredirCorpo", alvo: npc.id, arma: martelo.id }).ok);
    op(M, { tipo: "declarar", ator: npc.id, acao: "agredirCorpo", alvo: "pc-" + pa });
    op(M, { tipo: "aplicarFase" }); op(M, { tipo: "aplicarFase" }); op(M, { tipo: "aplicarFase" }); op(M, { tipo: "aplicarFase" });
    rolar(6, 5, 3, 3);
    op(M, { tipo: "aplicarFase" });
    const pvAntes = fichaDe(A, pa).recursos.pv.atual;
    const opAp = id("ap");
    const ap = op(M, { tipo: "aplicarFase" }, opAp);
    const pvDepois = fichaDe(A, pa).recursos.pv.atual;
    const npcDepois = M({ acao: "ler_ordem2", campanhaId: camp }).dados.estado.combate.participantes.find((p) => p.id === npc.id);
    t.iguais("ataque mútuo: Rhiona 11 × 6 — só ela acerta (RA 6 + Martelo 3 = 9)", [npcDepois.bloco.recursos.pv.atual, pvAntes - pvDepois], [0, 0]);
    const ap2 = op(M, { tipo: "aplicarFase" }, opAp);
    t.ok("repetir o opId da fase não aplica dano de novo", ap2.ok && ap2.repetida);
    const opDano = id("dano");
    op(M, { tipo: "dano", personagem: pa, valor: 5, danoTipo: "fisico" }, opDano);
    op(M, { tipo: "dano", personagem: pa, valor: 5, danoTipo: "fisico" }, opDano);
    t.igual("dano do Mestre com o mesmo opId duas vezes: aplicado uma vez", fichaDe(A, pa).recursos.pv.atual, pvDepois - 5);
    t.recusa("jogadora não aplica dano", op(A, { tipo: "dano", personagem: fb, valor: 5 }), "sem_permissao");
    const recarga = A({ acao: "ler_personagem", personagemId: pa });
    t.ok("recarregar a ficha traz o PV e o opId no bloco", recarga.ok && recarga.dados.ordem2.recursos.pv.atual === pvDepois - 5 && recarga.dados.ordem2.operacoes.indexOf(opDano) >= 0);
    const painel = M({ acao: "listar_personagens_campanha", campanhaId: camp });
    t.ok("o painel da mesa lê o resumo de Ordem II calculado no servidor", painel.ok && JSON.stringify(painel.dados).includes("\"ambientacao\":\"vigilia\""));

    /* v9.4: a gravação comum grava a migração; aba antiga não volta o esquema. */
    t.grupo("Ordem II · migração para as regras unificadas no fluxo normal de escrita");
    const leg = A({ acao: "ler_personagem", personagemId: pa });
    const velha = JSON.parse(JSON.stringify(leg.dados));
    delete velha.ordem2.regras; delete velha.ordem2.versaoRegras; velha.ordem2.perfilRegras = "alpha-contemporaneo";
    const pq = velha.ordem2.base.pericias.find((p) => p.chave === "pesquisar"); pq.chave = "inspecionar"; delete pq.origens;
    const svLeg = A({ acao: "salvar_personagem", personagemId: pa, rev: leg.rev, dados: velha });
    const gravada = A({ acao: "ler_personagem", personagemId: pa }).dados.ordem2;
    t.ok("uma aba antiga grava com perfilRegras/Inspecionar: o servidor grava o caminho único", svLeg.ok && gravada.regras === G.RAMAOrdem2Catalogo.REGRAS.id && gravada.perfilRegras === undefined && !gravada.base.pericias.some((p) => p.chave === "inspecionar") && gravada.base.pericias.some((p) => p.chave === "pesquisar"));
    t.ok("  o perfil antigo da aba não muda a ambientação já gravada (vigília)", gravada.ambientacao === "vigilia");

    t.grupo("Ordem II · trocar o sistema guarda a mesa");
    M({ acao: "salvar_campanha", campanhaId: camp, dados: { sistema: "universal" } });
    t.recusa("em outra campanha de sistema, a mesa de Ordem II fica suspensa", M({ acao: "ler_ordem2", campanhaId: camp }), "outro_sistema");
    M({ acao: "salvar_campanha", campanhaId: camp, dados: { sistema: "ordem2" } });
    const volta = M({ acao: "ler_ordem2", campanhaId: camp });
    t.ok("voltando a Ordem II, o estado está como estava", volta.ok && volta.dados.estado.investigacao.pontos.length === 1 && volta.dados.estado.combate.ativo === true);

    /* ---------------- a mesa do Mestre e os documentos ---------------- */
    t.grupo("Ordem II · pistas ligadas a documentos da campanha");
    {
      const fA = A({ acao: "criar_personagem", dados: ficha("alan", "Alan") }).dados.id;
      const fV = B({ acao: "criar_personagem", dados: ficha("val", "Val") }).dados.id;
      const nova = (nome) => M({ acao: "criar_campanha", dados: { sistema: "ordem2", nome } }).dados.id;
      const c2 = nova("Escritório"), outra = nova("Outra mesa");
      M({ acao: "salvar_participantes", campanhaId: c2, membros: [{ userId: ana.id, papel: "jogador" }, { userId: bia.id, papel: "jogador" }] });
      A({ acao: "vincular_personagem", campanhaId: c2, personagemId: fA });
      B({ acao: "vincular_personagem", campanhaId: c2, personagemId: fV });
      const op2 = (C, operacao, opId, rev) => C(Object.assign({ acao: "ordem2_operar", campanhaId: c2, opId: opId || id("op"), operacao }, rev === undefined ? {} : { rev }));
      const le = (C) => C({ acao: "ler_ordem2", campanhaId: c2 });
      const doc = (camp, nome) => M({ acao: "salvar_documento", campanhaId: camp, dados: { nome, descricao: "Texto de " + nome, visiveis: [] } }).dados.id;
      const linhaDoc = (d) => G.acharPor(G.ABAS.CAMPANHA_DOCUMENTOS, "id", d);
      const veem = (d) => JSON.parse(linhaDoc(d).visiveisJson).map(String);
      const carta = doc(c2, "CARTA-PRIVADA"), foto = doc(c2, "FOTO-PRIVADA"), alheio = doc(outra, "DE-OUTRA-MESA");
      const ponto = (pistas) => ({ id: "esc", nome: "Escritório abandonado", descricao: "Papéis.", revelado: true, pistas: pistas.map((p, i) => Object.assign({ id: "q" + i, pericias: ["percepcao"], dt: 9, texto: "Pista " + i }, p)) });
      const salvarPonto = (pistas) => op2(M, { tipo: "ponto", ponto: ponto(pistas) }, id("pt"), le(M).rev);

      t.recusa("V · ligar documento de outra campanha é recusado", salvarPonto([{ documentoId: alheio }]), "dados_invalidos");
      t.recusa("  e um id inventado também", salvarPonto([{ documentoId: "nao-existe" }]), "dados_invalidos");
      const ligou = salvarPonto([{ documentoId: carta }, { documentoId: foto }, {}]);
      t.ok("o Mestre liga, e recebe o nome e quem vê", ligou.ok && ligou.dados.documentos.map((d) => d.nome).sort().join() === "CARTA-PRIVADA,FOTO-PRIVADA" && ligou.dados.documentos.every((d) => !d.visiveis.length), ligou.motivo);
      t.ok("  e a campanha dona do personagem, para saber quem ganharia acesso", ligou.dados.personagens.find((p) => p.id === fA).dono === String(ana.id));
      const proibido = (r) => /PRIVADA|documento/i.test(JSON.stringify(r.dados)) || [carta, foto].some((d) => JSON.stringify(r.dados).includes(d));
      t.ok("Q · antes de revelar, quem joga não recebe sinal nenhum", !proibido(le(A)));
      op2(M, { tipo: "revelarPista", ponto: "esc", pista: "q0", para: [fA] });
      const semDoc = le(A);
      t.ok("  revelada sem compartilhar: o texto chega, o documento não", JSON.stringify(semDoc.dados).includes("Pista 0") && !proibido(semDoc) && veem(carta).length === 0);
      t.ok("  nem pela imagem ou pela lista", !A({ acao: "ler_imagem_documento", campanhaId: c2, documentoId: carta }).ok && !A({ acao: "listar_documentos", campanhaId: c2 }).dados.length);

      const semConta = op2(M, { tipo: "compartilharDocumento", ponto: "esc", pista: "q0", documentoId: carta, para: [fA], contas: [] });
      t.recusa("compartilhar com uma conta que a tela não mostrou: conflito", semConta, "conflito");
      const opC = id("doc"), comp = { tipo: "revelarPista", ponto: "esc", pista: "q1", para: [fA], compartilhar: true, documentoId: foto, contas: [String(ana.id)] };
      const comp1 = op2(M, comp, opC), revDoc = linhaDoc(foto).rev, comp2 = op2(M, comp, opC);
      t.ok("R · compartilhar ao revelar: só a conta escolhida, uma vez", comp1.ok && comp2.repetida && veem(foto).join() === String(ana.id) && linhaDoc(foto).rev === revDoc, JSON.stringify(comp1.motivo));
      const daAna = le(A).dados.vista.investigacao.descobertas[fA].find((d) => d.pista === "q1");
      t.iguais("P · a pista de quem pode ver traz o documento", daAna.documento, { id: foto, nome: "FOTO-PRIVADA" });
      t.ok("  a outra jogadora não vê nem a pista nem o documento", !proibido(le(B)) && !JSON.stringify(le(B).dados).includes("Pista 1"));
      const grupo = op2(M, { tipo: "revelarPista", ponto: "esc", pista: "q0", para: "grupo", compartilhar: true, documentoId: carta, contas: [String(ana.id), String(bia.id)] });
      t.ok("  para o grupo: as duas contas", grupo.ok && veem(carta).sort().join() === [String(ana.id), String(bia.id)].sort().join() && le(B).dados.vista.proc.grupo[0].documento.id === carta, grupo.motivo);

      const editar = (d, dados) => { const x = M({ acao: "listar_documentos", campanhaId: c2 }).dados.find((y) => y.id === d); return M({ acao: "salvar_documento", campanhaId: c2, rev: x.rev, dados: Object.assign({ id: d, nome: x.nome, descricao: x.descricao, visiveis: x.visiveis }, dados) }); };
      const nomeou = editar(foto, { nome: "FOTO-RENOMEADA" });
      t.ok("S · renomear mantém a ligação", nomeou.ok && le(A).dados.vista.investigacao.descobertas[fA].find((d) => d.pista === "q1").documento.nome === "FOTO-RENOMEADA", nomeou.erro);
      editar(foto, { visiveis: [] });
      const rev = le(A).dados.vista.investigacao.descobertas[fA].find((d) => d.pista === "q1");
      t.ok("T · tirado o acesso, a pista fica e a ligação some", rev.texto === "Pista 1" && !rev.documento && !JSON.stringify(rev).includes(foto) && !A({ acao: "ler_imagem_documento", campanhaId: c2, documentoId: foto }).ok);
      const x = M({ acao: "listar_documentos", campanhaId: c2 }).dados.find((y) => y.id === foto);
      const apagou = M({ acao: "excluir_documento", campanhaId: c2, documentoId: foto, visto: x.rev });
      const edita = salvarPonto([{ documentoId: carta }, { documentoId: foto, texto: "Pista 1, melhor" }, {}]);
      t.ok("U · documento excluído: a pista continua legível e editável", apagou.ok && edita.ok && le(A).dados.vista.investigacao.descobertas[fA].some((d) => d.pista === "q1" && d.texto === "Pista 1") && !edita.dados.documentos.some((d) => d.id === foto), edita.motivo);
      const morto = op2(M, { tipo: "compartilharDocumento", ponto: "esc", pista: "q1", documentoId: foto, para: [fA], contas: [String(ana.id)] });
      t.recusa("  compartilhar o que foi excluído: recusa com explicação", morto, "dados_invalidos");
      t.recusa("quem joga não compartilha", op2(A, { tipo: "compartilharDocumento", ponto: "esc", pista: "q0", documentoId: carta, para: [fA], contas: [] }), "sem_permissao");
      op2(M, { tipo: "encerrarRodada", rodada: 1 });
      t.igual("a ligação sobrevive às outras ações da mesa", le(M).dados.estado.investigacao.pontos[0].pistas[0].documentoId, carta);

      t.grupo("Ordem II · o servidor sem missões prontas");
      const pronta = op2(M, { tipo: "carregarCena", pacote: "qualquer", cena: "sala" }, id("car"), le(M).rev);
      t.recusa("uma página desatualizada pede uma cena pronta: recusa segura", pronta, "dados_invalidos");
      const antigas = JSON.parse(await ler("testes/fixtures/ordem2-mesas-antigas.json"));
      const linhaMesa = G.acharPor(G.ABAS.CAMPANHA_ORDEM2, "campanhaId", c2);
      const guardada = linhaMesa.dadosJson;
      Object.keys(antigas).forEach((k) => {
        const l = G.acharPor(G.ABAS.CAMPANHA_ORDEM2, "campanhaId", c2);
        l.dadosJson = JSON.stringify(antigas[k]); G.atualizarLinha(G.ABAS.CAMPANHA_ORDEM2, l._linha, l);
        const abre = le(M), joga = le(A);
        const seg = op2(M, { tipo: "ponto", ponto: Object.assign(ponto([{}]), { id: "novo-" + k }) }, id("pt"), abre.rev);
        t.ok("F, Y · a mesa antiga (" + k + ") abre para os dois, e o Mestre monta a cena dele", abre.ok && joga.ok && seg.ok && seg.dados.estado.investigacao.pontos.some((p) => p.id === "novo-" + k) && seg.dados.estado.investigacao.pontos.some((p) => p.nome === "Escritório abandonado"), seg.motivo);
      });
      const l = G.acharPor(G.ABAS.CAMPANHA_ORDEM2, "campanhaId", c2);
      l.dadosJson = guardada; G.atualizarLinha(G.ABAS.CAMPANHA_ORDEM2, l._linha, l);

      /* ---------------- v9.2: evolução e paranormal (experimentais) ---------------- */
      t.grupo("Ordem II · evolução por marcos e paranormal experimental no servidor");
      const l9 = M({ acao: "ler_ordem2", campanhaId: c2 });
      t.recusa("jogadora não liga a evolução por marcos", op2(A, { tipo: "evolucaoConfigurar", config: { modo: "marcos" } }), "sem_permissao");
      op2(M, { tipo: "evolucaoConfigurar", config: { modo: "marcos" } }, id("evo"), l9.rev);
      op2(M, { tipo: "subirNivel", personagem: fA });
      const nivelAntes = fichaDe(A, fA).nivel;
      const opEsc = id("esc");
      const e1 = op2(A, { tipo: "escolherMelhoria", quem: fA, escolha: { tipo: "pd" } }, opEsc);
      const e2 = op2(A, { tipo: "escolherMelhoria", quem: fA, escolha: { tipo: "pd" } }, opEsc);
      const fAlan = fichaDe(A, fA);
      t.ok("subir de nível com o mesmo opId duas vezes: um nível e +2 PD uma vez", e1.ok && e2.repetida && fAlan.nivel === nivelAntes + 1 && fAlan.evolucao.registros.length === 1 && R.pdMax(fAlan) === fAlan.recursos.pd.max + 2);
      t.recusa("a jogadora não desfaz (é do Mestre)", op2(A, { tipo: "desfazerEvolucao", personagem: fA, registro: fAlan.evolucao.registros[0].id }), "sem_permissao");

      /* v9.3: a gravação comum da ficha não contorna o marco. */
      const lidaA = A({ acao: "ler_personagem", personagemId: fA });
      const velha = JSON.parse(JSON.stringify(lidaA.dados));
      const revVelha = lidaA.rev;
      op2(M, { tipo: "subirNivel", personagem: fA, nivelAntes: fAlan.nivel });
      const pendId = fichaDe(A, fA).evolucao.pendente.id;
      t.recusa("aba antiga (rev velha) não sobrescreve o marco liberado pelo servidor", A({ acao: "salvar_personagem", personagemId: fA, rev: revVelha, dados: velha }), "conflito");
      const atual = A({ acao: "ler_personagem", personagemId: fA });
      const adulterada = JSON.parse(JSON.stringify(atual.dados));
      adulterada.ordem2.nivel = 10;
      adulterada.ordem2.evolucao = { nex: "", pendente: null, registros: [] };
      adulterada.ordem2.habilidades.push({ id: "h-falsa", nome: "Falsa", texto: "x", origemEvolucao: "reg-falso" });
      adulterada.ordem2.recursos.pv.atual = 1;
      const sv = A({ acao: "salvar_personagem", personagemId: fA, rev: atual.rev, dados: adulterada });
      const depoisSv = fichaDe(A, fA);
      t.ok("nível e evolução mandados pela gravação comum são ignorados (ficam os do servidor)", sv.ok && depoisSv.nivel === fAlan.nivel && depoisSv.evolucao.pendente && depoisSv.evolucao.pendente.id === pendId && depoisSv.evolucao.registros.length === 1);
      t.ok("…habilidade 'ganha' inventada não entra; o resto da gravação (PV atuais) vale", !depoisSv.habilidades.some((h) => h.id === "h-falsa") && depoisSv.recursos.pv.atual === 1);
      t.recusa("escolher com o id de um marco antigo é recusado", op2(A, { tipo: "escolherMelhoria", quem: fA, pendente: "marco-velho", escolha: { tipo: "pv" } }), "dados_invalidos");
      t.recusa("o Mestre não define nível por cima de um marco pendente", op2(M, { tipo: "definirNivel", personagem: fA, nivel: 9 }), "dados_invalidos");
      t.recusa("subir com 'local: true' vindo do navegador não dispensa a regra da campanha", op2(M, { tipo: "subirNivel", personagem: fA, local: true }), "dados_invalidos");
      op2(M, { tipo: "cancelarSubida", personagem: fA, pendente: pendId });
      t.ok("cancelar o marco volta ao estado anterior, sem ganho", !fichaDe(A, fA).evolucao.pendente && fichaDe(A, fA).nivel === fAlan.nivel && fichaDe(A, fA).evolucao.registros.length === 1);
      op2(M, { tipo: "paranormalConfigurar", config: { ativo: true } }, id("par"), M({ acao: "ler_ordem2", campanhaId: c2 }).rev);
      op2(M, { tipo: "ritualSalvar", ritual: { id: "sopro", nome: "Sopro frio", classe: "experimental", complexidade: "simples", alvo: "proprio", efeitos: { normal: [{ tipo: "cura", valor: "1", recurso: "pd", quem: "proprio" }] } } });
      op2(M, { tipo: "ritualEnsinar", ritual: "sopro", para: [fA] });
      const rit = fichaDe(A, fA).paranormal.rituais[0].id;
      t.recusa("a outra jogadora não conjura pelo Alan", op2(B, { tipo: "conjurar", quem: fA, ritual: rit, confirmar: true }), "dados_invalidos");
      const pdAntesR = fichaDe(A, fA).recursos.pd.atual;
      rolar(2, 1);
      const opRit = id("rit");
      const r1 = op2(A, { tipo: "conjurar", quem: fA, ritual: rit, confirmar: true }, opRit);
      const r2 = op2(A, { tipo: "conjurar", quem: fA, ritual: rit, confirmar: true }, opRit);
      t.ok("conjurar repetido com o mesmo opId não cobra dois custos (falha: 1 PD uma vez)", r1.ok && r2.repetida && fichaDe(A, fA).recursos.pd.atual === pdAntesR - 1);
      t.ok("a biblioteca do Mestre não vai para a jogadora", A({ acao: "ler_ordem2", campanhaId: c2 }).dados.vista.paranormal.biblioteca.length === 0);
      op2(M, { tipo: "paranormalConfigurar", config: { ativo: false } }, id("par"), M({ acao: "ler_ordem2", campanhaId: c2 }).rev);
      t.recusa("desligado: conjuração bloqueada", op2(A, { tipo: "conjurar", quem: fA, ritual: rit, confirmar: true }), "dados_invalidos");
      t.ok("…e o ritual e o histórico continuam na ficha", fichaDe(A, fA).paranormal.rituais.length === 1 && fichaDe(A, fA).paranormal.historico.length >= 2);
    }
  } finally {
    G.roladorDeOrdem2 = original;
  }
}
