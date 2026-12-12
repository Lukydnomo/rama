/* =====================================================================
   R.A.M.A. — testes do backend: as regras da mesa sobre valores
   calculados (Ordem I). Dados sintéticos. Chamado por executar-backend.js.

   O foco: só o mestre grava, conferido no servidor (o jogador é recusado
   mesmo mandando o pedido direto); a gravação é validada pelo módulo do
   site e vira histórico com autor e hora do servidor; todo membro e quem
   abre uma ficha da campanha recebe as regras — inclusive a ficha
   vinculada depois —, e sair da campanha leva a regra embora sem mexer
   nos ajustes da própria ficha.
   ===================================================================== */

export function testarMesaRegrasBackend({ t, preparar, novaConta, comoFn }) {
  preparar();
  const mestra = novaConta("mr_mestra"), lia = novaConta("mr_lia"), beto = novaConta("mr_beto"), outra = novaConta("mr_outra");
  const M = comoFn(mestra), L = comoFn(lia), B = comoFn(beto), O = comoFn(outra);
  const mesa = M({ acao: "criar_campanha", dados: { sistema: "ordem", nome: "Mesa adaptada" } }).dados.id;
  M({ acao: "salvar_participantes", campanhaId: mesa, membros: [{ userId: lia.id, papel: "jogador" }, { userId: beto.id, papel: "jogador" }] });
  const ordem = (pre, ajustes) => ({ classe: "combatente", origem: "academico", nex: 5, atributos: { agi: 1, for: 1, int: 1, pre, vig: 1 }, ajustes: ajustes || [] });
  const criar = (como, nome, o) => como({ acao: "criar_personagem", dados: { nome, tipoFicha: "ordem", schemaVersion: 12, ordem: o } }).dados.id;
  const pLia = criar(L, "Lia", ordem(2, [{ id: "aj-lia", alvo: "pv", valor: 2, motivo: "bônus antigo da mesa" }]));
  const pBeto = criar(B, "Beto", ordem(3));
  L({ acao: "vincular_personagem", campanhaId: mesa, personagemId: pLia });
  B({ acao: "vincular_personagem", campanhaId: mesa, personagemId: pBeto });
  const PE2 = { id: "r-pe", alvo: "pe", operacao: "multiplicar", fator: 2, motivo: "PE em dobro" };

  t.grupo("Regras da mesa · só o mestre grava");
  t.recusa("o jogador NÃO grava regra da campanha pela API", L({ acao: "salvar_campanha", campanhaId: mesa, dados: { regrasOrdem: { operacoes: [PE2] } } }), "sem_permissao");
  t.ok("  e nada ficou guardado", (M({ acao: "ler_campanha", campanhaId: mesa }).dados.regrasOrdem.operacoes || []).length === 0);
  const g = M({ acao: "salvar_campanha", campanhaId: mesa, dados: { regrasOrdem: { operacoes: [PE2] } } });
  const lidaM = M({ acao: "ler_campanha", campanhaId: mesa }).dados.regrasOrdem;
  t.ok("a mestra grava PE × 2", g.ok && g.dados.regrasOrdem.operacoes.length === 1 && g.dados.regrasOrdem.operacoes[0].fator === 2, JSON.stringify(g).slice(0, 300));
  t.ok("  e o histórico diz quem, quando e o quê (pelo servidor)", lidaM.historico.length === 1 && lidaM.historico[0].autor === "MR_MESTRA" &&
    lidaM.historico[0].papel === "mestre" && lidaM.historico[0].em > "2026" && /PE/.test(JSON.stringify(lidaM.historico[0].mudancas)), JSON.stringify(lidaM.historico));
  M({ acao: "salvar_campanha", campanhaId: mesa, dados: { regrasOrdem: { operacoes: [PE2] } } });
  t.igual("gravar a mesma lista de novo não cria linha no histórico", M({ acao: "ler_campanha", campanhaId: mesa }).dados.regrasOrdem.historico.length, 1);
  const forjado = M({ acao: "salvar_campanha", campanhaId: mesa, dados: { regrasOrdem: { operacoes: [PE2], historico: [{ em: "2001-01-01T00:00:00.000Z", autor: "Outra pessoa", mudancas: ["inventado"] }] } } });
  t.ok("o histórico mandado pelo navegador é ignorado", forjado.ok && M({ acao: "ler_campanha", campanhaId: mesa }).dados.regrasOrdem.historico.every((h) => h.autor !== "Outra pessoa"));

  t.grupo("Regras da mesa · o servidor confere a regra");
  const recusada = (nome, ops) => {
    const r = M({ acao: "salvar_campanha", campanhaId: mesa, dados: { regrasOrdem: { operacoes: ops } } });
    t.ok(nome, r.ok === false && r.erro === "dados_invalidos" && r.campo === "regrasOrdem", JSON.stringify(r).slice(0, 300));
    return r;
  };
  const ciclo = recusada("ciclo entre fórmulas: recusado", [{ id: "c1", alvo: "pv", operacao: "formula", formula: "@{pe} + 1" }, { id: "c2", alvo: "pe", operacao: "formula", formula: "@{pv}" }]);
  t.ok("  com o caminho do ciclo na explicação", /Ciclo/.test((ciclo.problemas || []).join(" ")));
  recusada("fórmula que não se lê (JavaScript): recusada", [{ id: "j1", alvo: "pe", operacao: "formula", formula: "alert(1)" }]);
  recusada("referência desconhecida: recusada", [{ id: "x1", alvo: "pe", operacao: "formula", formula: "@{segredo} * 2" }]);
  recusada("item de uma ficha só: a campanha não alcança", [{ id: "i1", alvo: "item:abc:ataque", valor: 2 }]);
  recusada("lista que não é lista: recusada", { operacoes: "tudo" });
  const depois = M({ acao: "ler_campanha", campanhaId: mesa }).dados.regrasOrdem;
  t.ok("  e nenhuma recusa mexeu no que estava guardado", depois.operacoes.length === 1 && depois.operacoes[0].id === "r-pe" && depois.historico.length === 1);
  const rascunho = M({ acao: "salvar_campanha", campanhaId: mesa, dados: { regrasOrdem: { operacoes: [PE2, { id: "d1", alvo: "pe", operacao: "formula", formula: "@{original} + ", ativo: false }] } } });
  t.ok("uma operação desativada pode ficar guardada como rascunho", rascunho.ok && rascunho.dados.regrasOrdem.operacoes.length === 2);
  M({ acao: "salvar_campanha", campanhaId: mesa, dados: { regrasOrdem: { operacoes: [PE2] } } });

  t.grupo("Regras da mesa · quem recebe");
  const daLista = L({ acao: "listar_campanhas" }).dados.find((c) => c.id === mesa);
  t.ok("o jogador recebe as operações na lista de campanhas (sem o histórico)", daLista && daLista.regrasOrdem.operacoes.length === 1 && !daLista.regrasOrdem.historico);
  t.ok("e na leitura da campanha, com o histórico", L({ acao: "ler_campanha", campanhaId: mesa }).dados.regrasOrdem.historico.length >= 1);
  const lidaLia = L({ acao: "ler_personagem", personagemId: pLia });
  t.ok("a ficha da campanha chega com as regras dela", lidaLia.mesa && lidaLia.mesa.campanhaId === mesa && lidaLia.mesa.nome === "Mesa adaptada" && lidaLia.mesa.operacoes[0].fator === 2, JSON.stringify(lidaLia.mesa));
  t.ok("  e as duas fichas, com bases diferentes, recebem a mesma regra", B({ acao: "ler_personagem", personagemId: pBeto }).mesa.operacoes[0].id === "r-pe");
  const pTardia = criar(L, "Lia 2", ordem(1));
  t.igual("uma ficha fora da campanha não recebe regra nenhuma", L({ acao: "ler_personagem", personagemId: pTardia }).mesa, undefined);
  L({ acao: "vincular_personagem", campanhaId: mesa, personagemId: pTardia });
  t.ok("vinculada depois, passa a receber, sem a mestra editar a regra", (L({ acao: "ler_personagem", personagemId: pTardia }).mesa || {}).operacoes.length === 1);
  t.ok("a mestra abre a ficha do jogador e vê a mesma regra", M({ acao: "ler_personagem", personagemId: pLia }).mesa.operacoes[0].id === "r-pe");
  L({ acao: "vincular_personagem", campanhaId: mesa, personagemId: pLia, vincular: false });
  const solta = L({ acao: "ler_personagem", personagemId: pLia });
  t.ok("fora da campanha, a regra vai embora e o ajuste da ficha fica", solta.mesa === undefined && solta.dados.ordem.ajustes.length === 1 && solta.dados.ordem.ajustes[0].id === "aj-lia");

  t.grupo("Regras da mesa · a ficha não ganha nada da campanha");
  const lida = L({ acao: "ler_personagem", personagemId: pTardia });
  const copia = JSON.parse(JSON.stringify(lida.dados));
  copia.ordem.ajustes = [{ id: "camp:r-pe", alvo: "pe", operacao: "multiplicar", fator: 2, motivo: "PE em dobro (regra da campanha Mesa adaptada)", manual: true }];
  copia.ordem.heranca = { pe: { modo: "substituir" } };
  const gr = L({ acao: "salvar_personagem", personagemId: pTardia, rev: lida.rev, dados: copia });
  const relida = L({ acao: "ler_personagem", personagemId: pTardia });
  t.ok("a ficha guarda as operações e a modalidade dela", gr.ok && relida.dados.ordem.ajustes.length === 1 && relida.dados.ordem.heranca.pe.modo === "substituir", JSON.stringify(gr).slice(0, 200));
  t.ok("  e as regras da campanha continuam as da mestra", M({ acao: "ler_campanha", campanhaId: mesa }).dados.regrasOrdem.operacoes.length === 1);
  const importada = O({ acao: "criar_personagem", dados: Object.assign(JSON.parse(JSON.stringify(relida.dados)), { nome: "Importada", campanhaId: mesa }) });
  const aberta = O({ acao: "ler_personagem", personagemId: importada.dados.id });
  t.ok("quem não é da mesa importa a ficha com o id da campanha: nem vínculo, nem regra", importada.ok && aberta.mesa === undefined && !aberta.dados.campanhaId);
  t.ok("  as operações da ficha vieram junto (reproduzem a conta fora da mesa)", aberta.dados.ordem.ajustes.length === 1 && aberta.dados.ordem.ajustes[0].fator === 2);
  t.recusa("  e ela não grava as regras da campanha", O({ acao: "salvar_campanha", campanhaId: mesa, dados: { regrasOrdem: { operacoes: [] } } }));

  t.grupo("Regras da mesa · cópia e duplicação");
  const versao = B({ acao: "listar_compartilhamentos", personagemId: pBeto }).dados.versao;
  const comp = B({ acao: "salvar_compartilhamentos", personagemId: pBeto, versao, acessos: [{ userId: outra.id, papel: "leitor" }] });
  t.ok("o dono compartilha a ficha da campanha com alguém de fora", comp.ok, JSON.stringify(comp).slice(0, 300));
  const aberta2 = O({ acao: "ler_personagem", personagemId: pBeto });
  t.ok("quem recebe a ficha compartilhada (fora da mesa) abre com as regras da campanha dela", aberta2.ok && aberta2.mesa && aberta2.mesa.operacoes[0].id === "r-pe");
  t.recusa("  sem ganhar acesso à campanha", O({ acao: "ler_campanha", campanhaId: mesa }));
  const cp = O({ acao: "copiar_personagem", personagemId: pBeto, operacaoId: "op-mr-copia-1" });
  const lidaCopia = cp.ok ? O({ acao: "ler_personagem", personagemId: cp.dados.id }) : null;
  t.ok("a cópia de uma ficha recebida não leva campanha nem regra da campanha", lidaCopia && lidaCopia.ok && !lidaCopia.dados.campanhaId && lidaCopia.mesa === undefined, JSON.stringify(cp).slice(0, 200));
  t.ok("  e leva a regra como operação da própria ficha (os mesmos números)", lidaCopia && lidaCopia.dados.ordem.ajustes.some((a) => a.operacao === "multiplicar" && a.fator === 2 && /regra da campanha Mesa adaptada/.test(a.motivo)) &&
    lidaCopia.dados.ordem.heranca.pe.modo === "substituir", lidaCopia && JSON.stringify(lidaCopia.dados.ordem.ajustes));
  const dup = B({ acao: "duplicar_personagem", personagemId: pBeto, operacaoId: "op-mr-dup-1" });
  const lidaDup = dup.ok ? B({ acao: "ler_personagem", personagemId: dup.dados.id }) : null;
  t.ok("duplicar a própria ficha mantém a campanha e herda a regra (sem copiá-la para a ficha)", lidaDup && lidaDup.dados.campanhaId === mesa && lidaDup.mesa && lidaDup.mesa.operacoes.length === 1 && !(lidaDup.dados.ordem.ajustes || []).length);
}
