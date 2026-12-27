/* =====================================================================
   R.A.M.A. — testes do backend: pastas e sistema na página Personagens
   (v2.26). Dados sintéticos. Chamado por executar-backend.js.
   ===================================================================== */

export function testarPastasBackend({ t, preparar, novaConta, comoFn, ambiente }) {
  t.grupo("Pastas · criar, renomear, excluir e mover");
  preparar();
  const ana = novaConta("pasta_ana"), beto = novaConta("pasta_beto");
  const A = comoFn(ana), B = comoFn(beto);

  const ficha = (nome, extra) => Object.assign({ nome, atributos: [], status: [] }, extra || {});
  const pOrdem = A({ acao: "criar_personagem", dados: ficha("Ordem", { tipoFicha: "ordem", ordem: { classe: "combatente" } }) }).dados.id;
  const pUni = A({ acao: "criar_personagem", dados: ficha("Uni", { tipoFicha: "universal" }) }).dados.id;
  const pAntiga = A({ acao: "criar_personagem", dados: ficha("Antiga") }).dados.id;
  const pFutura = A({ acao: "criar_personagem", dados: ficha("Futura", { tipoFicha: "Sistema-Futuro" }) }).dados.id;
  const pBeto = B({ acao: "criar_personagem", dados: ficha("Do Beto", { tipoFicha: "universal" }) }).dados.id;

  const listar = (como) => como({ acao: "listar_personagens" });
  const de = (r, id) => (r.dados || []).find((p) => p.id === id);

  let l = listar(A);
  t.ok("a listagem traz a organização disponível e sem pastas", l.ok && l.organizacao && l.organizacao.disponivel === true && l.organizacao.pastas.length === 0);
  t.igual("sistema da ficha de Ordem", de(l, pOrdem).sistema, "ordem");
  t.igual("sistema da universal", de(l, pUni).sistema, "universal");
  t.igual("ficha antiga, sem tipoFicha: vazio (o site trata como universal)", de(l, pAntiga).sistema, "");
  t.igual("identificador desconhecido fica como veio (aparado)", de(l, pFutura).sistema, "sistema-futuro");
  t.ok("todas começam sem pasta", l.dados.every((p) => p.pastaId === null));
  t.ok("a listagem não traz a ficha", l.dados.every((p) => p.fichaJson === undefined && p.ordem === undefined && p.atributos === undefined));
  t.ok("só as fichas da conta", l.dados.length === 4 && !de(l, pBeto));
  t.igual("a ficha desconhecida não é alterada", A({ acao: "ler_personagem", personagemId: pFutura }).dados.tipoFicha, "Sistema-Futuro");

  /* Criar */
  const op = "op-pasta-criacao-1";
  const c1 = A({ acao: "criar_pasta", nome: "  Campanha   de sábado ", operacaoId: op });
  t.ok("criar pasta responde com id e nome normalizado", c1.ok && !!c1.dados.id && c1.dados.nome === "Campanha de sábado");
  const c1b = A({ acao: "criar_pasta", nome: "Campanha de sábado", operacaoId: op });
  t.ok("a mesma criação repetida devolve a mesma pasta", c1b.ok && c1b.dados.id === c1.dados.id && c1b.repetida === true);
  t.igual("  e não cria outra", listar(A).organizacao.pastas.length, 1);
  t.recusa("nome repetido (sem diferenciar maiúsculas) é recusado", A({ acao: "criar_pasta", nome: "CAMPANHA DE SÁBADO", operacaoId: "op-pasta-criacao-2" }), "pasta_repetida");
  t.recusa("nome vazio é recusado", A({ acao: "criar_pasta", nome: "   " }), "dados_invalidos");
  t.recusa("nome longo demais é recusado", A({ acao: "criar_pasta", nome: "x".repeat(61) }), "dados_invalidos");
  t.recusa("nome que não é texto é recusado", A({ acao: "criar_pasta", nome: { a: 1 } }), "dados_invalidos");
  const pasta = c1.dados.id;
  const outra = A({ acao: "criar_pasta", nome: "Arquivo morto" }).dados.id;
  const doBeto = B({ acao: "criar_pasta", nome: "Pasta do Beto" }).dados.id;
  t.iguais("cada conta vê só as suas pastas", listar(B).organizacao.pastas.map((p) => p.nome), ["Pasta do Beto"]);

  /* Mover */
  const antes = A({ acao: "ler_personagem", personagemId: pOrdem });
  const m1 = A({ acao: "mover_personagem", personagemId: pOrdem, pastaId: pasta });
  t.ok("mover para a pasta", m1.ok && m1.dados.pastaId === pasta);
  A({ acao: "mover_personagem", personagemId: pUni, pastaId: pasta });
  l = listar(A);
  t.igual("a listagem mostra a pasta", de(l, pOrdem).pastaId, pasta);
  t.igual("  só os movidos mudaram", de(l, pAntiga).pastaId, null);
  const depois = A({ acao: "ler_personagem", personagemId: pOrdem });
  t.ok("mover não mexe na revisão nem no conteúdo", depois.rev === antes.rev && JSON.stringify(depois.dados) === JSON.stringify(antes.dados));
  t.ok("  nem nas datas e na campanha da listagem", de(l, pOrdem).criadoEm === de(listar(A), pOrdem).criadoEm && de(l, pOrdem).campanhaId === null);
  t.ok("mover de novo para o mesmo lugar é inofensivo", A({ acao: "mover_personagem", personagemId: pOrdem, pastaId: pasta }).ok);

  t.recusa("mover para a pasta de outra conta", A({ acao: "mover_personagem", personagemId: pAntiga, pastaId: doBeto }), "pasta_nao_encontrada");
  t.recusa("mover para uma pasta inexistente", A({ acao: "mover_personagem", personagemId: pAntiga, pastaId: "pasta-que-nao-existe" }), "pasta_nao_encontrada");
  t.recusa("mover o personagem de outra conta", A({ acao: "mover_personagem", personagemId: pBeto, pastaId: pasta }), "nao_encontrado");
  t.recusa("id malformado é recusado", A({ acao: "mover_personagem", personagemId: pAntiga, pastaId: "a b" }), "dados_invalidos");
  t.igual("a ficha do outro continua sem pasta", de(listar(B), pBeto).pastaId, null);

  /* Salvar depois de mover não traz a pasta antiga de volta */
  const salvo = A({ acao: "salvar_personagem", personagemId: pOrdem, rev: antes.rev, dados: Object.assign({}, antes.dados, { nome: "Ordem renomeada" }) });
  t.ok("a ficha lida antes de mover ainda grava", salvo.ok);
  t.igual("  e a pasta continua a de depois do movimento", de(listar(A), pOrdem).pastaId, pasta);

  /* Renomear */
  const r1 = A({ acao: "renomear_pasta", pastaId: pasta, nome: "Sábado à noite" });
  t.ok("renomear mantém o id", r1.ok && r1.dados.id === pasta && r1.dados.nome === "Sábado à noite");
  t.igual("  e os vínculos", de(listar(A), pUni).pastaId, pasta);
  t.recusa("renomear para um nome de outra pasta", A({ acao: "renomear_pasta", pastaId: pasta, nome: "arquivo morto" }), "pasta_repetida");
  t.ok("renomear para o próprio nome com outra caixa é aceito", A({ acao: "renomear_pasta", pastaId: pasta, nome: "SÁBADO À NOITE" }).ok);
  t.recusa("outra conta não renomeia", B({ acao: "renomear_pasta", pastaId: pasta, nome: "Invadida" }), "nao_encontrado");

  /* Retirar */
  A({ acao: "mover_personagem", personagemId: pUni, pastaId: null });
  t.igual("retirar da pasta volta para Sem pasta", de(listar(A), pUni).pastaId, null);

  /* Duplicar */
  const copia = A({ acao: "duplicar_personagem", personagemId: pOrdem, operacaoId: "op-dup-pasta-1" }).dados.id;
  l = listar(A);
  t.ok("a cópia tem id novo", copia && copia !== pOrdem);
  t.igual("  fica na mesma pasta", de(l, copia).pastaId, pasta);
  t.igual("  com o mesmo sistema", de(l, copia).sistema, "ordem");
  t.igual("  sem criar pasta", l.organizacao.pastas.length, 2);

  /* Mestre de mesa não reorganiza pastas do jogador */
  const mesa = A({ acao: "criar_campanha", dados: { sistema: "ordem", nome: "Mesa das pastas" } }).dados.id;
  A({ acao: "salvar_participantes", campanhaId: mesa, membros: [{ userId: beto.id, papel: "jogador" }] });
  B({ acao: "vincular_personagem", campanhaId: mesa, personagemId: pBeto });
  t.recusa("a mestra não move a ficha do jogador para a pasta dela", A({ acao: "mover_personagem", personagemId: pBeto, pastaId: pasta }), "nao_encontrado");
  t.recusa("  nem para Sem pasta", A({ acao: "mover_personagem", personagemId: pBeto, pastaId: null }), "nao_encontrado");
  t.recusa("  nem exclui a pasta dele", A({ acao: "excluir_pasta", pastaId: doBeto }), "nao_encontrado");

  /* Excluir a pasta */
  t.recusa("outra conta não exclui", B({ acao: "excluir_pasta", pastaId: pasta }), "nao_encontrado");
  const ex = A({ acao: "excluir_pasta", pastaId: pasta });
  t.ok("excluir a pasta conta quantos voltaram para Sem pasta", ex.ok && ex.dados.liberados === 2);
  l = listar(A);
  t.ok("  os personagens continuam, sem pasta", de(l, pOrdem) && de(l, copia) && de(l, pOrdem).pastaId === null && de(l, copia).pastaId === null);
  t.igual("  a pasta saiu", l.organizacao.pastas.map((p) => p.id).indexOf(pasta), -1);
  t.igual("  as outras ficam", l.organizacao.pastas.length, 1);
  t.recusa("excluir de novo responde que não existe", A({ acao: "excluir_pasta", pastaId: pasta }), "nao_encontrado");

  /* Excluir o personagem leva a linha do índice */
  A({ acao: "mover_personagem", personagemId: pAntiga, pastaId: outra });
  A({ acao: "excluir_personagem", personagemId: pAntiga });
  const linhas = indiceDaConta({ id: ana.id }).filter((x) => x.personagemId === pAntiga);
  t.igual("excluir o personagem tira a linha do índice", linhas.length, 0);
  t.ok("  e a pasta continua", listar(A).organizacao.pastas.some((p) => p.id === outra));

  t.grupo("Pastas · fichas anteriores ao índice e listagem leve");
  /* Simula fichas de antes da v2.26: sem linha no índice. */
  indiceDaConta({ id: ana.id }).sort((a, b) => b._linha - a._linha).forEach((x) => apagarLinha(ABAS.PERSONAGENS_ORGANIZACAO, x._linha));
  const original = globalThis.lerFichasDosPersonagens;
  let lidas = 0;
  globalThis.lerFichasDosPersonagens = (regs) => { lidas += regs.length; return original(regs); };
  l = listar(A);
  t.ok("ficha sem índice aparece, com o sistema lido dela", de(l, pOrdem).sistema === "ordem" && de(l, pFutura).sistema === "sistema-futuro");
  t.ok("  e sem pasta", l.dados.every((p) => p.pastaId === null));
  t.ok("  o sistema foi lido uma vez", lidas === l.dados.length);
  lidas = 0;
  listar(A); listar(A);
  t.igual("a partir daí a listagem não abre ficha nenhuma", lidas, 0);
  globalThis.lerFichasDosPersonagens = original;
  t.igual("o índice tem uma linha por ficha, sem duplicar", indiceDaConta({ id: ana.id }).length, l.dados.length);

  t.grupo("Pastas · planilha sem as abas novas (setupRama ainda não rodou)");
  const folha = ambiente.planilha.getSheetByName("PASTAS");
  ambiente.planilha.deleteSheet(folha);
  reiniciarExecucao();
  l = listar(A);
  t.ok("a listagem continua funcionando", l.ok && l.dados.length >= 3);
  t.igual("  e diz que a organização não está disponível", l.organizacao.disponivel, false);
  t.recusa("criar pasta avisa a instalação incompleta", A({ acao: "criar_pasta", nome: "Nova" }), "instalacao_incompleta");
  t.ok("criar personagem não falha por causa do índice", A({ acao: "criar_personagem", dados: ficha("Sem índice", { tipoFicha: "universal" }) }).ok);
  setupRama();
  t.ok("setupRama recria a aba, sem apagar o índice", listar(A).organizacao.disponivel === true && indiceDaConta({ id: ana.id }).length >= 3);
}

/* ---------------------------------------------------------------------
   As pastas da biblioteca de Homebrew: mesmas abas, área própria.
   O cenário é o do pedido: 30 criações (18 de Ordem, 7 de Tormenta20,
   5 de Hora de Aventura), 12 na Campanha principal, 8 em Experimentos.
   --------------------------------------------------------------------- */
export function testarPastasDoHomebrew({ t, preparar, novaConta, comoFn, ambiente }) {
  t.grupo("Pastas do Homebrew · criar, mover e contar");
  preparar();
  const ana = novaConta("hbpasta_ana"), beto = novaConta("hbpasta_beto");
  const A = comoFn(ana), B = comoFn(beto);
  const listar = (como, extra) => como(Object.assign({ acao: "listar_homebrew", escopo: "meus", comOrganizacao: true }, extra || {}));
  const nova = (como, nome, sistema, extra) => como({ acao: "salvar_homebrew", dados: Object.assign({ tipo: "item", nome, sistema, modelo: { sistema, grupo: "item", subtipo: "outro", def: {} } }, extra || {}) }).dados.id;
  const contar = (l, pasta, sistema) => l.dados.filter((d) => (l.organizacao.vinculos[d.id] || "") === pasta && (!sistema || d.sistema === sistema)).length;

  const pp = A({ acao: "criar_pasta", nome: "Campanha principal" }).dados.id;
  const c1 = A({ acao: "criar_pasta_homebrew", nome: "  Campanha   principal ", operacaoId: "op-hb-pasta-1" });
  t.ok("cria mesmo havendo uma pasta de Personagens com o mesmo nome", c1.ok && c1.dados.nome === "Campanha principal" && /^hb-/.test(c1.dados.id));
  const pasta = c1.dados.id;
  const c2 = A({ acao: "criar_pasta_homebrew", nome: "Campanha principal", operacaoId: "op-hb-pasta-1" });
  t.ok("a mesma criação de novo (resposta perdida) devolve a mesma pasta", c2.ok && c2.repetida && c2.dados.id === pasta);
  t.recusa("nome repetido na mesma área", A({ acao: "criar_pasta_homebrew", nome: "CAMPANHA PRINCIPAL" }), "pasta_repetida");
  t.recusa("nome vazio", A({ acao: "criar_pasta_homebrew", nome: "   " }), "dados_invalidos");
  const exper = A({ acao: "criar_pasta_homebrew", nome: "Experimentos" }).dados.id;

  const ids = [];
  const plano = [].concat(Array(7).fill(["ordem", pasta]), Array(3).fill(["tormenta20", pasta]), Array(2).fill(["hda", pasta]),
    Array(5).fill(["ordem", exper]), Array(2).fill(["tormenta20", exper]), Array(1).fill(["hda", exper]),
    Array(6).fill(["ordem", null]), Array(2).fill(["tormenta20", null]), Array(2).fill(["hda", null]));
  plano.forEach(([s, p], i) => { const id = nova(A, "Criação " + i, s, i === 0 ? { visibilidade: "publico" } : null); ids.push(id); if (p) A({ acao: "mover_homebrew", homebrewId: id, pastaId: p }); });
  let l = listar(A);
  t.igual("30 criações, 12 na Campanha, 8 em Experimentos, 10 em Sem pasta", [l.dados.length, contar(l, pasta), contar(l, exper), contar(l, "")].join(), "30,12,8,10");
  t.igual("  Ordem: 18 no total, 7 na Campanha", [l.dados.filter((d) => d.sistema === "ordem").length, contar(l, pasta, "ordem")].join(), "18,7");
  t.igual("as pastas vêm em ordem, só as do Homebrew", l.organizacao.pastas.map((p) => p.nome).join(), "Campanha principal,Experimentos");
  const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
  A({ acao: "salvar_imagem_criatura", criaturaId: ids[2], imagem: PNG });
  const deOutra = nova(B, "Com imagem", "ordem"); B({ acao: "salvar_imagem_criatura", criaturaId: deOutra, imagem: PNG });
  const comImagem = listar(A).organizacao.comImagem;
  t.igual("diz quais das minhas têm imagem, sem a imagem e sem as de outra conta", Object.keys(comImagem).join(), ids[2]);
  t.igual("  e a versão de cada uma", comImagem[ids[2]], A({ acao: "ler_imagem_criatura", criaturaId: ids[2] }).dados.versao);
  t.ok("  nada de imagem na organização", !JSON.stringify(listar(A).organizacao).includes("base64"));
  const leves = globalThis.lerLeves;
  globalThis.lerLeves = (aba) => { if (aba === ABAS.CRIATURAS_IMAGENS) throw new Error("falha de leitura (teste)"); return leves(aba); };
  const semImg = listar(A).organizacao;
  globalThis.lerLeves = leves;
  t.ok("  falha ao ler as imagens não tira as pastas", semImg.disponivel && semImg.pastas.length === 2 && !("comImagem" in semImg));
  t.igual("a página Personagens continua com as dela", A({ acao: "listar_personagens" }).organizacao.pastas.map((p) => p.id).join(), pp);

  t.grupo("Pastas do Homebrew · nada muda na criação");
  const antes = JSON.stringify(A({ acao: "ler_homebrew", homebrewId: ids[1] }));
  A({ acao: "mover_homebrew", homebrewId: ids[1], pastaId: exper });
  A({ acao: "mover_homebrew", homebrewId: ids[1], pastaId: exper });
  t.igual("mover (e repetir) não muda conteúdo, revisão, visibilidade nem data", JSON.stringify(A({ acao: "ler_homebrew", homebrewId: ids[1] })), antes);
  l = listar(A);
  t.igual("  Campanha com 6 de Ordem em 11; Ordem continua 18", [contar(l, pasta, "ordem"), contar(l, pasta), l.dados.filter((d) => d.sistema === "ordem").length].join(), "6,11,18");
  t.ok("o registro não traz pasta nenhuma", l.dados.every((d) => !Object.keys(d).some((k) => /pasta|organiz/i.test(k))));
  t.igual("um vínculo por criação, mesmo repetindo", indiceDaConta({ id: ana.id }, "homebrew").filter((x) => x.personagemId === ids[1]).length, 1);
  const cheio = A({ acao: "ler_homebrew", homebrewId: ids[1] });
  t.ok("editar o conteúdo depois de mover em outra sessão mantém as duas mudanças", A({ acao: "salvar_homebrew", dados: Object.assign({}, cheio.dados, { nome: "Editada" }) }).ok
    && listar(A).organizacao.vinculos[ids[1]] === exper && A({ acao: "ler_homebrew", homebrewId: ids[1] }).dados.nome === "Editada");
  A({ acao: "salvar_homebrew", dados: Object.assign({}, cheio.dados, { visibilidade: "publico" }) });
  t.igual("mudar a visibilidade não tira da pasta", listar(A).organizacao.vinculos[ids[1]], exper);
  const linhaHb = () => (reiniciarExecucao(), JSON.stringify(lerTudo(ABAS.HOMEBREW)));
  const cru = linhaHb();
  A({ acao: "mover_homebrew", homebrewId: ids[2], pastaId: null }); A({ acao: "mover_homebrew", homebrewId: ids[2], pastaId: pasta });
  const renomeada = A({ acao: "renomear_pasta_homebrew", pastaId: exper, nome: "Testes" });
  t.ok("a aba HOMEBREW fica byte a byte igual ao mover e renomear", linhaHb() === cru);
  t.igual("renomear mantém os vínculos", listar(A).organizacao.vinculos[ids[1]], exper);
  t.recusa("renomear para o nome de outra", A({ acao: "renomear_pasta_homebrew", pastaId: exper, nome: "campanha principal", visto: renomeada.dados.atualizadoEm }), "pasta_repetida");
  t.ok("o mesmo pedido outra vez é o mesmo resultado", A({ acao: "renomear_pasta_homebrew", pastaId: exper, nome: "Testes" }).ok);
  const mudou = A({ acao: "renomear_pasta_homebrew", pastaId: exper, nome: "Outro" });
  t.ok("de novo, sem dizer o nome que via: recusa, com o de agora", mudou.erro === "nome_mudou" && mudou.dados.nome === "Testes" && mudou.dados.atualizadoEm === renomeada.dados.atualizadoEm, JSON.stringify(mudou));

  t.grupo("Pastas do Homebrew · privacidade e áreas separadas");
  const idB = nova(B, "Do Beto", "ordem"), pastaB = B({ acao: "criar_pasta_homebrew", nome: "Do Beto" }).dados.id;
  t.recusa("mover a criação de outra conta", A({ acao: "mover_homebrew", homebrewId: idB, pastaId: pasta }), "nao_encontrado");
  t.recusa("  nem a pública de outra conta", B({ acao: "mover_homebrew", homebrewId: ids[0], pastaId: pastaB }), "nao_encontrado");
  t.recusa("mover para a pasta de outra conta", A({ acao: "mover_homebrew", homebrewId: ids[3], pastaId: pastaB }), "pasta_nao_encontrada");
  t.recusa("renomear a pasta de outra conta", B({ acao: "renomear_pasta_homebrew", pastaId: pasta, nome: "X" }), "nao_encontrado");
  t.recusa("excluir a pasta de outra conta", B({ acao: "excluir_pasta_homebrew", pastaId: pasta }), "nao_encontrado");
  const per = A({ acao: "criar_personagem", dados: { nome: "P", tipoFicha: "universal", atributos: [], status: [] } }).dados.id;
  t.recusa("personagem não entra em pasta do Homebrew", A({ acao: "mover_personagem", personagemId: per, pastaId: pasta }), "pasta_nao_encontrada");
  t.recusa("criação não entra em pasta de Personagens", A({ acao: "mover_homebrew", homebrewId: ids[3], pastaId: pp }), "pasta_nao_encontrada");
  t.recusa("a ação de uma área não renomeia a pasta da outra", A({ acao: "renomear_pasta", pastaId: pasta, nome: "X" }), "nao_encontrado");
  t.recusa("  nem exclui", A({ acao: "excluir_pasta_homebrew", pastaId: pp }), "nao_encontrado");
  t.recusa("id malformado", A({ acao: "mover_homebrew", homebrewId: "x", pastaId: pasta }), "dados_invalidos");
  const pub = B({ acao: "listar_homebrew", escopo: "publicos", comOrganizacao: true });
  t.ok("Públicas não leva organização, nem pedindo", pub.dados.some((d) => d.id === ids[0]) && !("organizacao" in pub) && !JSON.stringify(pub).includes(pasta));
  t.ok("quem não pede não recebe (seletores, combate, ficha)", !("organizacao" in A({ acao: "listar_homebrew" })) && !("organizacao" in A({ acao: "listar_homebrew", escopo: "todos", comOrganizacao: true })));
  const daB = B({ acao: "salvar_homebrew", dados: Object.assign({}, pub.dados.find((d) => d.id === ids[0]), { id: undefined }) }).dados.id;
  t.ok("a cópia de uma pública começa em Sem pasta", daB && !listar(B).organizacao.vinculos[daB]);

  t.grupo("Pastas do Homebrew · excluir");
  const linhas = () => indiceDaConta({ id: ana.id }, "homebrew").length;
  const n0 = linhas();
  A({ acao: "excluir_homebrew", homebrewId: ids[13] });
  t.igual("excluir a criação leva o vínculo", linhas(), n0 - 1);
  const dentro = contar(listar(A), pasta);
  const ex = A({ acao: "excluir_pasta_homebrew", pastaId: pasta });
  l = listar(A);
  t.igual("excluir a pasta devolve as dela a Sem pasta", [ex.dados.liberados, contar(l, pasta), l.dados.length].join(), dentro + ",0,29");
  t.ok("  a de Personagens com o mesmo nome fica", A({ acao: "listar_personagens" }).organizacao.pastas.some((p) => p.id === pp));
  t.ok("  e a pública continua pública e legível para o outro", B({ acao: "ler_homebrew", homebrewId: ids[0] }).ok);
  t.recusa("excluir de novo", A({ acao: "excluir_pasta_homebrew", pastaId: pasta }), "nao_encontrado");
  t.recusa("mover para a pasta excluída em outra sessão", A({ acao: "mover_homebrew", homebrewId: ids[4], pastaId: pasta }), "pasta_nao_encontrada");
  const limite = LIMITE_PASTAS_DA_BIBLIOTECA;
  t.igual("na biblioteca cabem 300", limite, 300);
  LIMITE_PASTAS_DA_BIBLIOTECA = listar(A).organizacao.pastas.length + 2;
  for (let i = 0; i < 2; i++) A({ acao: "criar_pasta_homebrew", nome: "P" + i });
  t.recusa("  e a seguinte é recusada", A({ acao: "criar_pasta_homebrew", nome: "Mais uma" }), "limite_pastas");
  LIMITE_PASTAS_DA_BIBLIOTECA = limite;
  t.ok("  e não conta contra Personagens", A({ acao: "criar_pasta", nome: "Mais uma" }).ok);

  t.grupo("Pastas do Homebrew · organização indisponível");
  const original = globalThis.pastasDaConta;
  globalThis.pastasDaConta = () => { throw new Error("falha de leitura (teste)"); };
  l = listar(A);
  globalThis.pastasDaConta = original;
  t.ok("falha ao ler as pastas não derruba a biblioteca", l.ok && l.dados.length === 29 && l.organizacao.disponivel === false);
  ambiente.planilha.deleteSheet(ambiente.planilha.getSheetByName("PASTAS"));
  reiniciarExecucao();
  l = listar(A);
  t.ok("planilha sem a aba PASTAS: lista tudo, sem pastas", l.ok && l.dados.length === 29 && l.organizacao.disponivel === false);
  t.recusa("  criar avisa a instalação incompleta", A({ acao: "criar_pasta_homebrew", nome: "Nova" }), "instalacao_incompleta");
  t.ok("  e excluir uma criação continua funcionando", A({ acao: "excluir_homebrew", homebrewId: ids[20] }).ok);
  setupRama();

  t.grupo("Homebrew · a mesma criação chegando de novo");
  {
    const cria = (como, op, dados) => como({ acao: "salvar_homebrew", operacaoId: op, dados });
    const quantas = (nome) => listar(A).dados.filter((x) => x.nome === nome).length;
    const a1 = cria(A, "op-repete-0001", { tipo: "item", nome: "Uma só" }), a2 = cria(A, "op-repete-0001", { tipo: "item", nome: "Uma só" });
    t.igual("o mesmo pedido devolve o mesmo registro", [a2.ok, a2.dados.id === a1.dados.id, a2.repetida, a2.rev, quantas("Uma só")].join(), "true,true,true,1,1");
    const a3 = A({ acao: "salvar_homebrew", operacaoId: "op-repete-0001", tentativa: 2, dados: { tipo: "item", nome: "Uma só, corrigida" } });
    t.igual("o rascunho mudou entre as tentativas: vale o último, sem outro registro", [a3.dados.id === a1.dados.id, a3.rev, quantas("Uma só"), quantas("Uma só, corrigida")].join(), "true,2,0,1");
    A({ acao: "salvar_homebrew", dados: { id: a1.dados.id, tipo: "item", nome: "Editada noutra aba" } });
    t.recusa("depois de editada, uma correção atrasada não passa por cima", A({ acao: "salvar_homebrew", operacaoId: "op-repete-0001", tentativa: 3, dados: { tipo: "item", nome: "Uma só" } }), "homebrew_alterado");
    t.igual("  e a edição fica", [quantas("Editada noutra aba"), quantas("Uma só")].join(), "1,0");
    t.igual("editar com id de operação não cria nada", [A({ acao: "salvar_homebrew", operacaoId: "op-repete-0002", dados: { id: a1.dados.id, tipo: "item", nome: "De novo" } }).dados.id === a1.dados.id, quantas("De novo")].join(), "true,1");
    t.ok("outra operação com o mesmo conteúdo é outra criação", cria(A, "op-repete-0003", { tipo: "item", nome: "De novo" }).dados.id !== a1.dados.id);
    const b1 = cria(B, "op-repete-0001", { tipo: "item", nome: "Do Beto" });
    t.ok("a operação de uma conta não alcança a de outra", b1.ok && !b1.repetida && b1.dados.id !== a1.dados.id && quantas("De novo") === 2);
    const s1 = A({ acao: "salvar_homebrew", dados: { tipo: "item", nome: "Sem op" } }), s2 = cria(A, "x", { tipo: "item", nome: "Sem op" });
    t.ok("sem operação, ou com uma malformada, como antes", s1.ok && s2.ok && s1.dados.id !== s2.dados.id);
    const guardada = JSON.stringify(A({ acao: "ler_homebrew", homebrewId: s2.dados.id })) + JSON.stringify(listar(A).dados);
    t.ok("a operação não entra no conteúdo", !/operacao|op-repete/.test(guardada));
  }

  t.grupo("Homebrew · tentativas processadas fora de ordem");
  {
    let n = 0;
    const nova = () => "op-ordem-" + String(++n).padStart(4, "0");
    const tenta = (op, tentativa, nome, extra) => A(Object.assign({ acao: "salvar_homebrew", operacaoId: op, tentativa, dados: { tipo: "item", nome } }, extra));
    const de = (id) => listar(A).dados.find((x) => x.id === id);
    const nomes = (marca) => listar(A).dados.filter((x) => x.nome.startsWith(marca)).map((x) => x.nome).join("|");
    const NOMES = { 1: "A", 2: "B", 3: "C" };
    for (const ordem of [[3, 1, 2], [2, 1, 3], [1, 3, 2], [3, 2, 1], [2, 3, 1], [1, 2, 3]]) {
      const op = nova(), m = "Ordem" + n + " ";
      const rs = ordem.map((k) => tenta(op, k, m + NOMES[k]));
      t.igual("processadas " + ordem.map((k) => NOMES[k]).join(", ") + ": fica C, um registro", [nomes(m), new Set(rs.map((r) => r.dados && r.dados.id)).size].join(), m + "C,1");
    }
    const vai = nova(); tenta(vai, 1, "Volta A"); tenta(vai, 3, "Volta A"); tenta(vai, 2, "Volta B");
    t.igual("voltar ao texto da primeira também conta como mais nova", nomes("Volta "), "Volta A");
    const ig = nova(), i1 = tenta(ig, 1, "Igual"), antesIg = de(i1.dados.id), i2 = tenta(ig, 1, "Igual"), depoisIg = de(i1.dados.id);
    t.igual("repetição idêntica: mesmo id, revisão e datas", [i2.dados.id === i1.dados.id, i2.rev, antesIg.atualizadoEm === depoisIg.atualizadoEm && antesIg.criadoEm === depoisIg.criadoEm].join(), "true,1,true");
    const ed = nova(), e1 = tenta(ed, 1, "Editável"); A({ acao: "salvar_homebrew", dados: { id: e1.dados.id, tipo: "item", nome: "Editável noutra aba" } });
    const e2 = tenta(ed, 1, "Editável");
    t.igual("editada noutra sessão: repetir reconhece, avisa e preserva a edição", [e2.ok, e2.dados && e2.dados.id === e1.dados.id, e2.editada, nomes("Editável")].join(), "true,true,true,Editável noutra aba");
    t.recusa("  e uma correção não entra por cima", tenta(ed, 2, "Editável corrigida"), "homebrew_alterado");
    t.igual("  nada mudou", nomes("Editável"), "Editável noutra aba");
    const del = nova(), d1 = tenta(del, 1, "Apagada"); A({ acao: "excluir_homebrew", homebrewId: d1.dados.id });
    t.recusa("excluída noutra sessão: a repetição não a traz de volta", tenta(del, 1, "Apagada"), "homebrew_excluido");
    t.igual("  e ela continua excluída", nomes("Apagada"), "");
    t.recusa("tentativa malformada", tenta(nova(), "muitas", "X"), "dados_invalidos");

    t.grupo("Homebrew · a pasta vai com a criação, e só com ela");
    const [pasta1, pasta2] = ["Um", "Dois"].map((nome) => A({ acao: "criar_pasta_homebrew", nome }).dados.id), pp = A({ acao: "criar_pasta", nome: "Um" }).dados.id;
    const lugar = (id) => listar(A).organizacao.vinculos[id] || null;
    const linhasDe = (id) => indiceDaConta({ id: ana.id }, "homebrew").filter((x) => x.personagemId === id).length;
    const cr = (op, k, nome, pastaId) => tenta(op, k, nome, { pastaId });
    const p1 = nova(), c1 = cr(p1, 1, "Com pasta", pasta1);
    t.igual("um pedido só cria e guarda", [c1.pasta && c1.pasta.pastaId === pasta1, lugar(c1.dados.id) === pasta1].join(), "true,true");
    A({ acao: "mover_homebrew", homebrewId: c1.dados.id, pastaId: pasta2 });
    cr(p1, 1, "Com pasta", pasta1);
    t.igual("movida noutra sessão: a repetição não a traz de volta", lugar(c1.dados.id), pasta2);
    cr(p1, 2, "Com pasta, corrigida", pasta1);
    t.igual("  nem uma correção do conteúdo, que entra", [lugar(c1.dados.id), nomes("Com pasta")].join(), pasta2 + ",Com pasta, corrigida");
    A({ acao: "mover_homebrew", homebrewId: c1.dados.id, pastaId: null });
    cr(p1, 2, "Com pasta, corrigida", pasta1);
    t.igual("retirada da pasta noutra sessão: continua em Sem pasta", lugar(c1.dados.id), null);
    const c2 = cr(nova(), 1, "Pasta sumida", "hb-nao-existe-1");
    t.igual("pasta que não existe mais: cria em Sem pasta e diz", [c2.ok, c2.pasta && c2.pasta.erro, lugar(c2.dados.id)].join(), "true,pasta_nao_encontrada,");
    const c3 = cr(nova(), 1, "Pasta de Personagens", pp);
    t.igual("nem a de outra área", [c3.ok, c3.pasta && c3.pasta.erro].join(), "true,pasta_nao_encontrada");
    const alheia = B({ acao: "salvar_homebrew", operacaoId: nova(), tentativa: 1, pastaId: pasta1, dados: { tipo: "item", nome: "Intrusa" } });
    t.igual("nem a de outra conta", [alheia.ok, alheia.pasta && alheia.pasta.erro].join(), "true,pasta_nao_encontrada");
    const corte = nova(), ocuparDeVerdade = globalThis.ocuparLinhas;
    globalThis.ocuparLinhas = (def, linhas) => { if (def === ABAS.HOMEBREW) throw new Error("queda (teste)"); return ocuparDeVerdade(def, linhas); };
    let caiu; try { caiu = cr(corte, 1, "Interrompida", pasta1); } catch (e) { caiu = { ok: false, erro: String(e) }; }
    globalThis.ocuparLinhas = ocuparDeVerdade; reiniciarExecucao();
    const c4 = cr(corte, 1, "Interrompida", pasta1);
    t.igual("queda no meio da gravação: repetir completa, na pasta, sem linha a mais", [caiu.ok, c4.ok, c4.dados && lugar(c4.dados.id) === pasta1, c4.dados && linhasDe(c4.dados.id), nomes("Interrompida")].join(), "false,true,true,1,Interrompida");
    const guardado = JSON.stringify(A({ acao: "ler_homebrew", homebrewId: c1.dados.id }).dados);
    t.ok("nem a pasta nem o número da tentativa entram no conteúdo", !/pastaId|tentativa|operacao/.test(guardado), guardado);

    t.grupo("Homebrew · a imagem da criação não passa por cima de outra");
    const png = (x) => "data:image/png;base64," + x, img = (id) => (A({ acao: "ler_imagem_criatura", criaturaId: id }).dados || {}).imagem;
    const g = tenta(nova(), 1, "Com imagem").dados.id;
    const sobe = (x, so) => A({ acao: "salvar_imagem_criatura", criaturaId: g, imagem: png(x), soSeNaoHouver: so });
    t.igual("sem imagem: entra", [!!sobe("AAAA", true).dados.mantida, img(g)].join("|"), "false|" + png("AAAA"));
    t.igual("a mesma de novo não é conflito", !!sobe("AAAA", true).dados.mantida, false);
    sobe("BBBB");
    t.igual("trocada noutra sessão: a da criação, atrasada, não volta", [sobe("AAAA", true).dados.mantida, img(g)].join("|"), "true|" + png("BBBB"));
  }

  t.grupo("Pastas do Homebrew · preferência de exibição");
  const p0 = A({ acao: "sessao" }).agente.preferencias;
  t.igual("o padrão é Abas", p0.exibicaoPastasHomebrew, "abas");
  A({ acao: "salvar_perfil", dados: { preferencias: { exibicaoPastasHomebrew: "icones" } } });
  const p1 = A({ acao: "sessao" }).agente.preferencias;
  t.igual("independente da de Personagens", [p1.exibicaoPastasHomebrew, p1.exibicaoPastas].join(), "icones,abas");
}
