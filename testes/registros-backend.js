/* =====================================================================
   R.A.M.A. — testes do backend: os registros do sistema (o histórico
   protegido das fichas). Dados sintéticos. Chamado por executar-backend.js.

   O foco: nenhuma gravação — com JSON mexido, com a lista omitida, repetida
   ou atrasada — apaga, reescreve ou repete o que já foi confirmado, e a
   assinatura é sempre a da conta da sessão.
   ===================================================================== */

export function testarRegistrosBackend({ t, preparar, novaConta, comoFn }) {
  preparar();
  const dona = novaConta("reg_dona"), editora = novaConta("reg_editora"), leitora = novaConta("reg_leitora");
  const A = comoFn(dona), B = comoFn(editora), C = comoFn(leitora);
  const copia = (x) => JSON.parse(JSON.stringify(x));
  const reg = (ref, titulo, extra) => Object.assign({ ref, tipo: "revisao", titulo, mudancas: [{ alvo: "grau:luta", rotulo: "Luta", de: "Veterano", para: "Treinado" }] }, extra || {});
  const ficha = (registros) => ({ nome: "Ana", tipoFicha: "ordem", ordem: { classe: "combatente" }, registrosDoSistema: registros });

  t.grupo("Registros do sistema · criação");
  const cr = A({ acao: "criar_personagem", dados: ficha([reg("reg-0001", "Exceções aceitas na criação", { tipo: "criacao", em: "2001-01-01T00:00:00.000Z", autor: "Outra pessoa", papel: "mestre" })]) });
  const id = cr.dados.id;
  const ler = (como) => (como || A)({ acao: "ler_personagem", personagemId: id });
  let f = ler();
  const primeiro = f.dados.registrosDoSistema[0];
  t.ok("a criação confirma o registro com a conta e a data do servidor", primeiro.autor === "REG_DONA" && primeiro.papel === "dono" && primeiro.em > "2026");
  t.ok("  e o que o pedido dizia de autoria vira informação de importação", primeiro.importado && primeiro.importado.autor === "Outra pessoa");

  const salvar = (como, registros, op, rev) => {
    const atual = ler().dados, pedido = copia(atual);
    if (registros === undefined) delete pedido.registrosDoSistema; else pedido.registrosDoSistema = registros;
    return como({ acao: "salvar_personagem", personagemId: id, rev: rev === undefined ? ler().rev : rev, operacaoId: op || "op-" + Math.random().toString(36).slice(2, 12), dados: pedido });
  };
  const lista = () => ler().dados.registrosDoSistema || [];

  t.grupo("Registros do sistema · gravações honestas");
  A({ acao: "salvar_compartilhamentos", personagemId: id, versao: A({ acao: "listar_compartilhamentos", personagemId: id }).dados.versao,
    acessos: [{ userId: editora.id, papel: "editor" }, { userId: leitora.id, papel: "leitor" }] });
  const revAntes = ler().rev;
  const s2 = salvar(B, lista().concat([reg("reg-0002", "Luta revisada")]), "op-registro-2");
  t.ok("a editora acrescenta um registro, assinado por ela", s2.ok && lista().length === 2 && lista()[1].autor === "REG_EDITORA" && lista()[1].papel === "editor", JSON.stringify(s2).slice(0, 200));
  t.ok("  e a resposta devolve o carimbo", (s2.registros || []).length === 1 && s2.registros[0].em === lista()[1].em);
  const depois = copia(lista());
  const rep = salvar(B, depois.slice(0, 1).concat([reg("reg-0002", "Luta revisada")]), "op-registro-2", revAntes);
  t.ok("a mesma operação repetida não grava de novo, e devolve o carimbo", rep.ok && rep.repetida && rep.registros.length === 1 && rep.registros[0].em === depois[1].em);
  t.iguais("  nem duplica", lista(), depois);
  t.ok("gravar sem mudança no histórico o mantém", salvar(A, copia(depois)).ok && JSON.stringify(lista()) === JSON.stringify(depois));

  t.grupo("Registros do sistema · tentativas de mexer no histórico");
  t.ok("omitir o campo", salvar(A, undefined).ok);
  t.iguais("  não apaga nada", lista(), depois);
  t.ok("mandar a lista vazia", salvar(A, []).ok);
  t.iguais("  não apaga nada", lista(), depois);
  const mexida = copia(depois);
  mexida[0].titulo = "Nada aconteceu"; mexida[0].autor = "Outra"; mexida[1].em = "2001-01-01T00:00:00.000Z"; mexida[1].mudancas = [];
  t.ok("reescrever título, autoria, data e conteúdo", salvar(B, mexida).ok);
  t.iguais("  não muda nada", lista(), depois);
  const novo = ler().rev;
  t.ok("gravar por cima com revisão atrasada é conflito", salvar(A, [], "op-atrasada", novo - 1).erro === "conflito");
  t.iguais("  e o histórico continua", lista(), depois);
  t.ok("a leitora não grava", !salvar(C, []).ok);
  t.ok("lixo no lugar da lista", salvar(A, "apague").ok);
  t.iguais("  não muda nada", lista(), depois);
  const semOrdem = copia(ler().dados); delete semOrdem.ordem; delete semOrdem.registrosDoSistema; semOrdem.tipoFicha = "universal";
  A({ acao: "salvar_personagem", personagemId: id, rev: ler().rev, operacaoId: "op-tipo-trocado", dados: semOrdem });
  t.iguais("trocar o tipo da ficha não solta o histórico", lista(), depois);

  t.grupo("Registros do sistema · cópia");
  const d = B({ acao: "copiar_personagem", personagemId: id });
  if (d.ok && d.dados) {
    const c = B({ acao: "ler_personagem", personagemId: d.dados.id }).dados.registrosDoSistema || [];
    t.ok("a cópia leva o histórico, dizendo de que ficha veio", c.length === 2 && c.every((x) => x.copiadoDe) && c[0].em === depois[0].em, JSON.stringify(c).slice(0, 200));
  } else t.ok("a cópia foi criada", false, JSON.stringify(d).slice(0, 200));
}
