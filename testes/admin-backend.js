/* =====================================================================
   R.A.M.A. — testes do backend: console administrativo (Admin.gs)
   ---------------------------------------------------------------------
   De ponta a ponta, pelo doPost, com dados sintéticos: quem entra e quem
   não entra, a elevação e o fim dela, confirmação presa à operação e ao
   estado, operação repetida, execução interrompida no meio, contas, códigos,
   skins, restauração, rotinas em lotes e o que nunca sai do servidor.
   Chamado por executar-backend.js.
   ===================================================================== */

import { chamar } from "./apps-script-simulado.js";

export async function testarAdminBackend({ t, preparar, novaConta, comoFn, ambiente }) {
  const SENHA_ADMIN = "palavra-passe-sintetica";
  const G = globalThis;
  const ler = (aba) => G.lerTudo(G.ABAS[aba]);
  let n = 0;
  const op = () => "op-teste-" + String(++n).padStart(4, "0") + "-abcdef";

  t.grupo("Console administrativo · a cópia dos comandos é a mesma do site");
  const js = (await Deno.readTextFile(new URL("../js/admin/comandos.js", import.meta.url))).replace(/\r\n/g, "\n");
  const gs = (await Deno.readTextFile(new URL("../backend/Admin.gs", import.meta.url))).replace(/\r\n/g, "\n");
  const abre = "/* >>> js/admin/comandos.js */\n";
  t.ok("idêntica, byte a byte", gs.slice(gs.indexOf(abre) + abre.length, gs.indexOf("/* <<< js/admin/comandos.js */")) === js);
  const C = G.RAMAAdminComandos;
  const ids = (x) => Object.keys(x).sort().join();
  t.igual("toda consulta da lista existe no servidor, e nenhuma a mais", ids(G.consultasAdministrativas()), C.COMANDOS.filter((c) => c.tipo === "consulta").map((c) => c.id).sort().join());
  t.igual("toda alteração da lista existe no servidor, e nenhuma a mais", ids(G.alteracoesAdministrativas()), C.COMANDOS.filter((c) => c.tipo === "altera").map((c) => c.id).sort().join());

  /* ---------- acesso ---------- */

  t.grupo("Console administrativo · acesso");
  preparar();
  const chefe = novaConta("adm_chefe"), ana = novaConta("adm_ana"), mestre = novaConta("adm_mestre");
  const Ch = comoFn(chefe), A = comoFn(ana), M = comoFn(mestre);
  M({ acao: "criar_campanha", dados: { sistema: "universal", nome: "Mesa" } });

  t.recusa("sem configuração, ninguém administra", Ch({ acao: "admin_entrar", senha: SENHA_ADMIN }), "sem_permissao");
  t.ok("configurar sem as propriedades explica o que falta", (() => { try { G.configurarAdministrador(); return false; } catch (e) { return /RAMA_ADMIN_LOGIN/.test(e.message); } })());
  const configurar = (login, senha) => {
    ambiente.propriedades.set("RAMA_ADMIN_LOGIN", login);
    ambiente.propriedades.set("RAMA_ADMIN_SENHA", senha);
    return G.configurarAdministrador();
  };
  t.ok("a senha da conta não serve de senha administrativa", (() => { try { configurar("adm_chefe", "senha-de-teste"); return false; } catch (e) { return /diferente/.test(e.message); } })());
  t.ok("configurada pelo editor", /configurado/.test(configurar("adm_chefe", SENHA_ADMIN)));
  const props = () => JSON.stringify([...ambiente.propriedades]);
  t.ok("a senha some das propriedades: fica só a derivação, com salt próprio", props().indexOf(SENHA_ADMIN) < 0 && !ambiente.propriedades.has("RAMA_ADMIN_SENHA") && JSON.parse(ambiente.propriedades.get("RAMA_ADMIN_CREDENCIAL")).salt.length === 32);

  t.ok("só a conta autorizada recebe a entrada no menu", Ch({ acao: "sessao" }).agente.administracao === true && !("administracao" in A({ acao: "sessao" }).agente));
  for (const [quem, como] of [["conta comum", A], ["mestre de campanha", M]]) {
    for (const acao of ["admin_estado", "admin_entrar", "admin_consultar", "admin_sugerir", "admin_preparar", "admin_executar", "admin_operacao", "admin_lote", "admin_rotina", "admin_sair"]) {
      const r = como({ acao, comando: "conta.ver", args: { conta: "adm_chefe" }, tipo: "conta", senha: SENHA_ADMIN, operacaoId: op() });
      if (!(r.ok === false && r.erro === "sem_permissao" && JSON.stringify(r).indexOf(chefe.id) < 0)) t.ok(quem + ": " + acao + " recusada sem dados do alvo", false, JSON.stringify(r));
    }
    t.ok(quem + ": todas as ações administrativas recusadas, sem dados do alvo", true);
  }
  t.recusa("a conta autorizada, sem a senha administrativa, não opera", Ch({ acao: "admin_consultar", comando: "conta.listar", args: {} }), "admin_bloqueado");
  t.recusa("senha errada não abre", Ch({ acao: "admin_entrar", senha: "outra-coisa-qualquer" }), "admin_senha");

  const abrir = (conta, senha) => {
    const r = comoFn(conta)({ acao: "admin_entrar", senha: senha || SENHA_ADMIN });
    if (!r.ok) throw new Error("não abriu: " + JSON.stringify(r));
    return r.dados.chave;
  };
  const comAdm = (conta, chave) => (corpo) => chamar(G, Object.assign({ token: conta.token, adminChave: chave }, corpo));
  let adm = comAdm(chefe, abrir(chefe));
  const ver = (comando, args, extra) => adm(Object.assign({ acao: "admin_consultar", comando, args: args || {} }, extra || {}));
  const texto = (r) => ((r.dados && r.dados.linhas) || r.linhas || []).map((l) => l.t).join("\n");
  t.ok("com as duas coisas, a consulta responde", /adm_ana/.test(texto(ver("conta.listar"))));

  const outraSessao = chamar(G, { acao: "login", usuario: "adm_chefe", senha: "senha-de-teste" });
  t.recusa("a chave não vale em outra sessão da mesma conta", chamar(G, { acao: "admin_consultar", comando: "conta.listar", args: {}, token: outraSessao.token, adminChave: abrir(chefe) }), "admin_bloqueado");

  adm({ acao: "admin_sair" });
  t.recusa("bloquear o console encerra a elevação, sem sair da conta", ver("conta.listar"), "admin_bloqueado");
  t.ok("  e a conta continua conectada", Ch({ acao: "sessao" }).ok);

  const passar = (campos) => ambiente.propriedades.set("RAMA_ADMIN_ELEVACOES", JSON.stringify(JSON.parse(ambiente.propriedades.get("RAMA_ADMIN_ELEVACOES")).map((e) => Object.assign(e, campos(e)))));
  adm = comAdm(chefe, abrir(chefe));
  passar((e) => ({ a: e.a - 16 * 60000 }));
  t.recusa("15 minutos parada: bloqueia", ver("conta.listar"), "admin_bloqueado");
  adm = comAdm(chefe, abrir(chefe));
  passar((e) => ({ c: e.c - 61 * 60000 }));
  t.recusa("1 hora no total: bloqueia mesmo em uso", ver("conta.listar"), "admin_bloqueado");

  const temp = chamar(G, { acao: "login", usuario: "adm_chefe", senha: "senha-de-teste" });
  adm = comAdm(temp, abrir(temp));
  t.ok("  (aberto noutra sessão)", ver("conta.listar").ok);
  chamar(G, { acao: "logout", token: temp.token });
  t.ok("sair da conta impede os comandos", ver("conta.listar").ok === false);
  const manual = chamar(G, { acao: "login", usuario: "adm_chefe", senha: "senha-de-teste" });
  adm = comAdm(manual, abrir(manual));
  ver("conta.listar");
  const linhaS = G.acharPor(G.ABAS.SESSOES, "tokenHash", G.sha256Hex(manual.token));
  linhaS.ativo = "false";
  G.atualizarLinha(G.ABAS.SESSOES, linhaS._linha, linhaS);
  t.recusa("sessão encerrada à mão na planilha: o cache não segura o acesso administrativo", ver("conta.listar"), "sessao");

  for (let i = 0; i < 5; i++) Ch({ acao: "admin_entrar", senha: "errada-" + i });
  t.recusa("cinco erros: nem a senha certa entra até a espera passar", Ch({ acao: "admin_entrar", senha: SENHA_ADMIN }), "admin_tentativas");
  configurar("adm_chefe", SENHA_ADMIN);
  t.ok("a recuperação pelo editor libera e derruba as elevações", Ch({ acao: "admin_entrar", senha: SENHA_ADMIN }).ok);

  /* ---------- confirmação e operação repetida ---------- */

  t.grupo("Console administrativo · confirmação e operação");
  adm = comAdm(chefe, abrir(chefe));
  const prep = (comando, args, segredos, id) => adm({ acao: "admin_preparar", comando, args: args || {}, segredos, operacaoId: id || op() });
  const fazer = (comando, args, segredos, id) => {
    const o = id || op();
    const p = prep(comando, args, segredos, o);
    if (!p.ok || p.jaExiste) return Object.assign({ operacaoId: o }, p);
    const pedido = { acao: "admin_executar", comando, args: p.dados.args, segredos, operacaoId: o, confirmacao: p.dados.confirmacao };
    return Object.assign({ operacaoId: o, pedido, preparado: p.dados }, adm(pedido));
  };
  t.recusa("sem confirmação não executa", adm({ acao: "admin_executar", comando: "conta.bloquear", args: { conta: ana.id }, operacaoId: op() }), "confirmacao");
  const p1 = prep("conta.bloquear", { conta: "adm_ana" }, undefined, "op-teste-conf-0001");
  t.ok("preparar mostra o alvo e o impacto, sem mudar nada", p1.ok && /adm_ana/.test(p1.dados.alvo) && p1.dados.impacto.length > 0 && A({ acao: "sessao" }).ok);
  t.recusa("a confirmação não serve para outro alvo", adm({ acao: "admin_executar", comando: "conta.bloquear", args: { conta: mestre.id }, operacaoId: "op-teste-conf-0001", confirmacao: p1.dados.confirmacao }), "confirmacao");
  t.recusa("  nem para outra operação", adm({ acao: "admin_executar", comando: "conta.bloquear", args: p1.dados.args, operacaoId: "op-teste-conf-0002", confirmacao: p1.dados.confirmacao }), "confirmacao");
  t.recusa("  nem para outro comando", adm({ acao: "admin_executar", comando: "conta.desconectar", args: p1.dados.args, operacaoId: "op-teste-conf-0001", confirmacao: p1.dados.confirmacao }), "confirmacao");
  const outraChave = comAdm(chefe, abrir(chefe));
  t.recusa("  nem noutra abertura do console", outraChave({ acao: "admin_executar", comando: "conta.bloquear", args: p1.dados.args, operacaoId: "op-teste-conf-0001", confirmacao: p1.dados.confirmacao }), "confirmacao");
  const agoraReal = Date.now;
  Date.now = () => agoraReal() + 6 * 60000;
  t.recusa("a confirmação vence", adm({ acao: "admin_executar", comando: "conta.bloquear", args: p1.dados.args, operacaoId: "op-teste-conf-0001", confirmacao: p1.dados.confirmacao }), "confirmacao");
  Date.now = agoraReal;

  /* ---------- contas ---------- */

  t.grupo("Console administrativo · contas");
  const criada = fazer("conta.criar", { login: "adm_nova", nome: "Conta Nova" }, { senha: "senha-inicial-1" });
  t.ok("cria a conta, que já entra", criada.ok && chamar(G, { acao: "login", usuario: "adm_nova", senha: "senha-inicial-1" }).ok);
  const repete = adm(criada.pedido);
  t.ok("repetir a mesma operação devolve o resultado, sem criar outra", repete.ok && repete.repetida && ler("USUARIOS").filter((u) => u.usuario === "adm_nova").length === 1);
  t.recusa("o mesmo identificador com outros argumentos é recusado", adm(Object.assign({}, criada.pedido, { args: { login: "adm_outra", nome: "Outra" } })), "operacao");
  t.recusa("  ou com outra senha", adm(Object.assign({}, criada.pedido, { segredos: { senha: "senha-trocada-2" } })), "operacao");
  t.recusa("login repetido não cria nem altera", prep("conta.criar", { login: "adm_ana", nome: "X" }, { senha: "senha-inicial-1" }), "alvo");
  t.ok("nome que viraria fórmula é recusado", prep("conta.criar", { login: "adm_formula", nome: "=1+1" }, { senha: "senha-inicial-1" }).erro === "argumentos");

  t.recusa("a própria conta administrativa não pode ser bloqueada", prep("conta.bloquear", { conta: "adm_chefe" }), "alvo");
  A({ acao: "sessao" });
  const bloqueada = fazer("conta.bloquear", { conta: "adm_ana" });
  t.ok("bloquear derruba a sessão aberta na hora, inclusive a do cache", bloqueada.ok && A({ acao: "sessao" }).ok === false);
  t.ok("  e a conta não entra mais", chamar(G, { acao: "login", usuario: "adm_ana", senha: "senha-de-teste" }).ok === false);
  t.ok("  aparece como bloqueada", /BLOQUEADA/.test(texto(ver("conta.ver", { conta: "adm_ana" }))));
  fazer("conta.desbloquear", { conta: "ADM_ANA" });
  t.ok("desbloquear não ressuscita a sessão encerrada", A({ acao: "sessao" }).ok === false);
  const anaDeNovo = chamar(G, { acao: "login", usuario: "adm_ana", senha: "senha-de-teste" });
  t.ok("  exige novo login", anaDeNovo.ok);

  for (let i = 0; i < 8; i++) chamar(G, { acao: "login", usuario: "adm_ana", senha: "errada" });
  t.recusa("espera por senhas erradas (não é bloqueio da administração)", chamar(G, { acao: "login", usuario: "adm_ana", senha: "senha-de-teste" }), "bloqueado");
  t.ok("  o console distingue as duas coisas", /situação: ativa/.test(texto(ver("conta.ver", { conta: "adm_ana" }))) && /em espera/.test(texto(ver("conta.ver", { conta: "adm_ana" }))));
  fazer("conta.liberar", { conta: "adm_ana" });
  t.ok("  e libera", chamar(G, { acao: "login", usuario: "adm_ana", senha: "senha-de-teste" }).ok);

  const sessaoNova = chamar(G, { acao: "login", usuario: "adm_nova", senha: "senha-inicial-1" });
  fazer("conta.senha", { conta: "adm_nova" }, { senha: "senha-posterior-2" });
  t.ok("trocar a senha derruba as sessões e a senha antiga", chamar(G, { acao: "sessao", token: sessaoNova.token }).ok === false &&
    chamar(G, { acao: "login", usuario: "adm_nova", senha: "senha-inicial-1" }).ok === false && chamar(G, { acao: "login", usuario: "adm_nova", senha: "senha-posterior-2" }).ok);
  const anaB = chamar(G, { acao: "login", usuario: "adm_ana", senha: "senha-de-teste" });
  t.ok("desconectar encerra só as sessões", fazer("conta.desconectar", { conta: "adm_ana" }).ok && chamar(G, { acao: "sessao", token: anaB.token }).ok === false && chamar(G, { acao: "login", usuario: "adm_ana", senha: "senha-de-teste" }).ok);

  /* ---------- nome, login e foto (a exclusão: executar-conta-exclusao.js) ---------- */

  const nomeVisto = () => (M({ acao: "listar_usuarios" }).dados.find((u) => u.id === ana.id) || {}).nome;
  const linhaAna = () => ler("USUARIOS").find((u) => u.id === ana.id), sessaoAna = chamar(G, { acao: "login", usuario: "adm_ana", senha: "senha-de-teste" });
  const mudaNome = fazer("conta.nome", { conta: "adm_ana", nome: "Ana Souza" });
  t.ok("trocar o nome de exibição vale na hora, para ela e para os outros", mudaNome.ok && nomeVisto() === "Ana Souza" && chamar(G, { acao: "sessao", token: sessaoAna.token }).agente.nome === "Ana Souza", JSON.stringify([mudaNome.erro, nomeVisto()]));
  t.ok("  sem mexer em login, senha ou sessão", linhaAna().usuario === "adm_ana" && chamar(G, { acao: "login", usuario: "adm_ana", senha: "senha-de-teste" }).ok);
  t.ok("  a confirmação mostra o antes e o depois", /Ana Souza/.test(mudaNome.preparado.impacto.join(" ")) && mudaNome.preparado.impacto.length === 2);
  t.recusa("o mesmo nome: nada a fazer", prep("conta.nome", { conta: "adm_ana", nome: "Ana Souza" }), "alvo");
  t.ok("nome que viraria fórmula, vazio ou comprido demais: recusado", ["=1+1", "+55", "  ", "x".repeat(81)].every((nome) => prep("conta.nome", { conta: "adm_ana", nome }).erro === "argumentos"));
  t.ok("nome que a planilha leria como número: guardado como foi escrito", (() => { const r = fazer("conta.nome", { conta: "adm_ana", nome: "0042" }); return r.ok && linhaAna().nome === "0042" && nomeVisto() === "0042"; })());
  t.ok("  e o outro volta por cima", fazer("conta.nome", { conta: "adm_ana", nome: "Ana Souza" }).ok && linhaAna().nome === "Ana Souza" && nomeVisto() === "Ana Souza");
  t.ok("  repetir a troca que deu certo não grava de novo", adm(mudaNome.pedido).repetida === true);

  t.recusa("login de outra conta: recusado", prep("conta.login", { conta: "adm_ana", login: "adm_mestre" }), "alvo");
  t.recusa("  o mesmo login também", prep("conta.login", { conta: "adm_ana", login: "adm_ana" }), "alvo");
  t.ok("  e um que não serve de login", ["Ana Souza", "12345", "ab", "1e5"].every((login) => prep("conta.login", { conta: "adm_ana", login }).erro === "argumentos"));
  const mudaLogin = fazer("conta.login", { conta: "adm_ana", login: "adm_ana.souza" });
  t.ok("trocar o login: o novo entra com a mesma senha, o antigo não", mudaLogin.ok && chamar(G, { acao: "login", usuario: "adm_ana.souza", senha: "senha-de-teste" }).ok && chamar(G, { acao: "login", usuario: "adm_ana", senha: "senha-de-teste" }).ok === false);
  t.ok("  a sessão aberta continua, com o login novo", chamar(G, { acao: "sessao", token: sessaoAna.token }).agente.usuario === "adm_ana.souza" && linhaAna().nome === "Ana Souza");
  const olg = op(), plg = prep("conta.login", { conta: "adm_ana.souza", login: "adm_vago" }, undefined, olg);
  fazer("conta.criar", { login: "adm_vago", nome: "Chegou Antes" }, { senha: "senha-inicial-4" });
  t.ok("alguém ficou com o login entre a pergunta e o sim: recusado", adm({ acao: "admin_executar", comando: "conta.login", args: plg.dados.args, operacaoId: olg, confirmacao: plg.dados.confirmacao }).ok === false && linhaAna().usuario === "adm_ana.souza");
  t.ok("  e de volta", fazer("conta.login", { conta: ana.id, login: "adm_ana" }).ok && chamar(G, { acao: "login", usuario: "adm_ana", senha: "senha-de-teste" }).ok);

  t.recusa("sem foto, nada a tirar", prep("conta.limpar-foto", { conta: "adm_ana" }), "alvo");
  const AF = comoFn(sessaoAna);
  AF({ acao: "salvar_perfil", dados: { avatar: "data:image/png;base64,AAAA" } });
  const temFoto = () => !!AF({ acao: "ler_perfil" }).dados.avatar;
  t.ok("a foto de perfil sai, e só ela", temFoto() && fazer("conta.limpar-foto", { conta: "adm_ana" }).ok && !temFoto() && linhaAna().nome === "Ana Souza");
  t.ok("  a pessoa põe outra quando quiser", AF({ acao: "salvar_perfil", dados: { avatar: "data:image/png;base64,BBBB" } }).ok && temFoto());
  t.ok("ver uma conta diz o que ela tem", (() => { const x = texto(ver("conta.ver", { conta: "adm_mestre" })); return /fichas: 0 · campanhas criadas: 1 · participa de: 0/.test(x) && /Homebrew: 0 criações e 0 pacotes/.test(x); })());
  t.ok("comum ou mestre, ninguém mais usa estes comandos", [A, M].every((F) => ["conta.nome", "conta.login", "conta.limpar-foto", "conta.excluir"].every((comando) => F({ acao: "admin_preparar", comando, args: { conta: "adm_nova", nome: "X", login: "outro" }, operacaoId: op() }).ok === false)) && ler("USUARIOS").some((u) => u.usuario === "adm_nova"));

  /* Uma execução que morre entre gravar a intenção e terminar. */
  const oq = op();
  const pq = prep("conta.criar", { login: "adm_meio", nome: "No Meio" }, { senha: "senha-inicial-3" }, oq);
  const pedidoQ = { acao: "admin_executar", comando: "conta.criar", args: pq.dados.args, segredos: { senha: "senha-inicial-3" }, operacaoId: oq, confirmacao: pq.dados.confirmacao };
  ambiente.falharUmaVez({ aba: "PERFIS", metodo: "setValues" });
  t.recusa("a execução cai no meio (a conta entrou, o perfil não)", adm(pedidoQ), "servidor_falhou");
  t.igual("  o servidor sabe que ela começou e não terminou", adm({ acao: "admin_operacao", operacaoId: oq }).dados.estado, "iniciada");
  t.ok("  repetir a mesma operação termina, sem criar outra conta", adm(pedidoQ).ok && ler("USUARIOS").filter((u) => u.usuario === "adm_meio").length === 1 &&
    ler("PERFIS").filter((x) => x.userId === ler("USUARIOS").find((u) => u.usuario === "adm_meio").id).length === 1);

  /* ---------- códigos ---------- */

  t.grupo("Console administrativo · códigos");
  G.cadastrarCodigo("VELHO-2020", ["sigilo-violeta"], "antigo");
  G.desativarCodigo("VELHO-2020");
  const retrato = () => JSON.stringify(ler("CODIGOS_RESGATE").map((c) => G.ABAS.CODIGOS_RESGATE.colunas.map((k) => c[k])));
  const antesVelho = retrato();
  const jaTem = prep("codigo.criar", { origem: "escolhido", skins: "modelo-tecnico" }, { codigo: "velho 2020" });
  t.ok("código já cadastrado: avisa, oferece a edição e não muda nada", jaTem.erro === "codigo_existe" && jaTem.linhas.some((l) => /recompensas/.test(l.comando)) && jaTem.linhas.some((l) => /reativar/.test(l.comando)) && retrato() === antesVelho);

  const novoCod = fazer("codigo.criar", { origem: "gerado", skins: "sigilo-violeta", nota: "Live" }, { codigo: "QWER-TYUI-2345" });
  t.ok("cria um código", novoCod.ok && /criado/.test(texto(novoCod)));
  t.ok("perdeu a resposta: consultar recupera o resultado", adm({ acao: "admin_operacao", operacaoId: novoCod.operacaoId }).dados.estado === "concluida");
  t.ok("  e repetir não cria outro", adm(novoCod.pedido).repetida === true && ler("CODIGOS_RESGATE").length === 2);
  const idCod = ler("CODIGOS_RESGATE").find((c) => c.nota === "Live").id.slice(0, 8);
  const anaC = chamar(G, { acao: "login", usuario: "adm_ana", senha: "senha-de-teste" });
  const AC = comoFn(anaC);
  t.ok("o código vale para resgate", AC({ acao: "resgatar_codigo", codigo: "qwertyui2345", operacaoId: "op-resgate-0001" }).ok);
  t.ok("trocar recompensas não mexe em quem já resgatou", fazer("codigo.recompensas", { codigo: idCod, skins: "modelo-tecnico" }).ok &&
    AC({ acao: "listar_desbloqueios" }).dados.temasDados.map((d) => d.id).join() === "sigilo-violeta");
  t.ok("os próximos resgates recebem as novas", comoFn(mestre)({ acao: "resgatar_codigo", codigo: "QWERTYUI2345", operacaoId: "op-resgate-0002" }).dados.recompensas[0].id === "modelo-tecnico");
  fazer("codigo.desativar", { codigo: idCod });
  const nv = chamar(G, { acao: "login", usuario: "adm_nova", senha: "senha-posterior-2" });
  t.recusa("desativado, não aceita resgate novo", comoFn(nv)({ acao: "resgatar_codigo", codigo: "QWERTYUI2345", operacaoId: "op-resgate-0003" }), "codigo_desativado");
  t.ok("  e quem resgatou continua com a skin", AC({ acao: "listar_desbloqueios" }).dados.temasDados.length === 1);
  t.ok("consulta os resgates", /adm_ana/.test(texto(ver("codigo.resgates", { codigo: idCod }))) && /adm_mestre/.test(texto(ver("codigo.resgates", { codigo: idCod }))));
  t.ok("procura por recompensa e por situação", /#/.test(texto(ver("codigo.procurar", { texto: "desativado" }))));
  const pMuda = prep("codigo.reativar", { codigo: idCod }, undefined, "op-teste-muda-0001");
  G.lerTudo(G.ABAS.CODIGOS_RESGATE).filter((c) => c.id.startsWith(idCod)).forEach((c) => { c.nota = "mudou"; G.atualizarLinha(G.ABAS.CODIGOS_RESGATE, c._linha, c); });
  t.recusa("o alvo mudou depois da confirmação: pede outra", adm({ acao: "admin_executar", comando: "codigo.reativar", args: pMuda.dados.args, operacaoId: "op-teste-muda-0001", confirmacao: pMuda.dados.confirmacao }), "confirmacao");

  /* ---------- skins ---------- */

  t.grupo("Console administrativo · acesso às skins");
  const N = comoFn(nv);
  const ficha = (nome) => ({ nome, tipoFicha: "universal", schemaVersion: 39, atributos: [], status: [], aparencia: { v: 1, modo: "conta", dados: { id: "sigilo-violeta" } } });
  const cria = (como, nome) => como({ acao: "criar_personagem", dados: ficha(nome) });
  t.ok("privada: quem não resgatou não usa", (cria(N, "Sem").avisos || []).indexOf("tema_dados_indisponivel") >= 0);
  t.ok("publicar vale na hora, sem desbloqueio artificial", fazer("skin.acesso", { skin: "sigilo-violeta", acesso: "publico" }).ok &&
    N({ acao: "listar_desbloqueios" }).dados.publicos.indexOf("sigilo-violeta") >= 0 && ler("DESBLOQUEIOS").filter((d) => d.userId === nv.agente.id).length === 0);
  const usa = cria(N, "Com");
  t.ok("  qualquer conta escolhe e usa", usa.ok && !usa.avisos && N({ acao: "ler_personagem", personagemId: usa.dados.id }).skinIndisponivel === undefined);
  const mesa = N({ acao: "criar_campanha", dados: { sistema: "universal", nome: "Mesa das skins" } }).dados.id;
  const rolar = (id) => N({ acao: "registrar_rolagem", campanhaId: mesa, rolagemId: id, dados: { total: 1, aparencia: { v: 1, tema: G.RAMATemasDados.atual("sigilo-violeta"), padrao: {} } } });
  rolar("rolagem-publica-0001");
  t.ok("privar de novo", fazer("skin.acesso", { skin: "sigilo-violeta", acesso: "privado" }).ok);
  rolar("rolagem-privada-0002");
  const rol = N({ acao: "listar_rolagens", campanhaId: mesa }).dados;
  const daRolagem = (id) => JSON.stringify(rol.rolagens.find((x) => x.id === id).resultado);
  t.ok("a conta sem resgate perde a autorização em novas rolagens", daRolagem("rolagem-privada-0002").indexOf("sigilo-violeta") < 0);
  t.ok("  a rolagem antiga mantém a aparência", daRolagem("rolagem-publica-0001").indexOf("sigilo-violeta") >= 0);
  t.ok("  ao abrir a ficha, a tela fica sabendo, e a escolha continua guardada", (() => { const r = N({ acao: "ler_personagem", personagemId: usa.dados.id }); return r.skinIndisponivel === "sigilo-violeta" && r.dados.aparencia.dados.id === "sigilo-violeta"; })());
  t.ok("a conta que resgatou continua com a skin", !cria(AC, "Dela").avisos);
  t.ok("“padrao” volta ao catálogo", fazer("skin.acesso", { skin: "sigilo-violeta", acesso: "padrao" }).ok && ambiente.propriedades.get("RAMA_ACESSO_SKINS") === "{}");

  /* ---------- fichas ---------- */

  t.grupo("Console administrativo · restaurar ficha");
  const idF = AC({ acao: "criar_personagem", dados: { nome: "Lia Prado", tipoFicha: "universal", atributos: [], status: [], notas: "primeira" } }).dados.id;
  const rev1 = AC({ acao: "ler_personagem", personagemId: idF });
  AC({ acao: "salvar_personagem", personagemId: idF, rev: rev1.rev, dados: Object.assign({}, rev1.dados, { nome: "Lia Mudada", notas: "segunda", registrosDoSistema: [{ ref: "reg-historico-01", tipo: "revisao", titulo: "Revisão" }] }) });
  const criadoAntes = G.acharPor(G.ABAS.PERSONAGENS, "id", idF).criadoEm;
  t.ok("localiza pelo nome, sem o conteúdo", /Lia Mudada/.test(texto(ver("ficha.procurar", { texto: "lia muda" }))) && texto(ver("ficha.procurar", { texto: "lia muda" })).indexOf("segunda") < 0);
  t.ok("diagnostica as gerações, sem o conteúdo", /geração ativa: .*CONFERE/.test(texto(ver("ficha.diagnosticar", { ficha: "Lia Mudada" }))) && texto(ver("ficha.diagnosticar", { ficha: idF })).indexOf("segunda") < 0);
  t.recusa("ficha íntegra: restaurar exige a escolha explícita", prep("ficha.restaurar", { ficha: "Lia Mudada" }), "ativa_confere");
  const rest = fazer("ficha.restaurar", { ficha: "Lia Mudada", modo: "desfazer" });
  t.ok("  com “desfazer”, a confirmação pede essa palavra e diz as revisões", rest.ok && rest.preparado.palavra === "desfazer" && /rev/.test(rest.preparado.impacto.join(" ")));
  const depois = AC({ acao: "ler_personagem", personagemId: idF });
  t.ok("  volta o conteúdo anterior, com a revisão à frente", depois.dados.notas === "primeira" && depois.rev === rev1.rev + 2);
  t.ok("  o nome da coluna acompanha, e criadoEm não muda", G.acharPor(G.ABAS.PERSONAGENS, "id", idF).nome === "Lia Prado" && G.acharPor(G.ABAS.PERSONAGENS, "id", idF).criadoEm === criadoAntes);
  t.ok("  o histórico protegido não perde o registro da gravação desfeita", (depois.dados.registrosDoSistema || []).some((r) => r.ref === "reg-historico-01"));
  t.ok("  repetir não alterna as gerações", adm(rest.pedido).repetida === true && AC({ acao: "ler_personagem", personagemId: idF }).dados.notas === "primeira");
  const op2 = op(), pr2 = prep("ficha.restaurar", { ficha: idF, modo: "desfazer" }, undefined, op2);
  const at = AC({ acao: "ler_personagem", personagemId: idF });
  AC({ acao: "salvar_personagem", personagemId: idF, rev: at.rev, dados: Object.assign({}, at.dados, { notas: "terceira" }) });
  t.recusa("gravação concorrente depois da confirmação: pede outra", adm({ acao: "admin_executar", comando: "ficha.restaurar", args: pr2.dados.args, operacaoId: op2, confirmacao: pr2.dados.confirmacao }), "confirmacao");
  /* A ativa quebrada: recuperação, sem “desfazer”. */
  const mf = G.manifestoDe(G.acharPor(G.ABAS.PERSONAGENS, "id", idF).armazenamento);
  G.lerTudo(G.ABAS.PERSONAGENS_BLOCOS).filter((b) => b.geracao === mf.geracao).reverse().forEach((b) => G.apagarLinha(G.ABAS.PERSONAGENS_BLOCOS, b._linha));
  t.recusa("a ficha não se monta", AC({ acao: "ler_personagem", personagemId: idF }), "ficha_ilegivel");
  const rec = fazer("ficha.restaurar", { ficha: idF });
  t.ok("recuperar uma geração inválida não pede “desfazer”", rec.ok && rec.preparado.palavra === "sim" && /RECUPERAR/.test(rec.preparado.impacto.join(" ")) && AC({ acao: "ler_personagem", personagemId: idF }).ok);

  /* ---------- rotinas ---------- */

  t.grupo("Console administrativo · rotinas em lotes");
  const abaOrg = ambiente.planilha.getSheetByName("PERSONAGENS_ORGANIZACAO");
  for (let i = 0; i < 30; i++) AC({ acao: "criar_personagem", dados: { nome: "Lote " + i, tipoFicha: "universal", atributos: [], status: [] } });
  abaOrg.linhas = abaOrg.linhas.slice(0, 1);
  G.reiniciarExecucao();
  const total = ler("PERSONAGENS").length;
  const ini = fazer("manutencao.indexar");
  t.ok("a rotina nasce com o total e nada feito", ini.ok && ini.dados.rotina.total === total && ini.dados.rotina.feitos === 0);
  const lote = (id, passo) => adm({ acao: "admin_lote", operacaoId: id, passo });
  const l1 = lote(ini.operacaoId, 0);
  t.ok("um lote curto por vez", l1.dados.rotina.passo === 1 && l1.dados.rotina.feitos === 12);
  const rep = lote(ini.operacaoId, 0);
  t.ok("o mesmo passo de novo (resposta perdida) não reaplica", rep.ok && rep.dados.rotina.passo === 1 && ler("PERSONAGENS_ORGANIZACAO").length === 12);
  const regR = G.acharPor(G.ABAS.ADMIN_OPERACOES, "id", ini.operacaoId);
  regR.progressoJson = JSON.stringify(Object.assign(JSON.parse(regR.progressoJson), { ate: Date.now() + 60000, dono: "outra-aba" }));
  G.atualizarLinha(G.ABAS.ADMIN_OPERACOES, regR._linha, regR);
  t.recusa("outra aba no mesmo lote: recusado", lote(ini.operacaoId, 1), "rotina_ocupada");
  const regR2 = G.acharPor(G.ABAS.ADMIN_OPERACOES, "id", ini.operacaoId);
  regR2.progressoJson = JSON.stringify(Object.assign(JSON.parse(regR2.progressoJson), { ate: Date.now() - 1 }));
  G.atualizarLinha(G.ABAS.ADMIN_OPERACOES, regR2._linha, regR2);
  t.ok("parar impede o próximo lote", adm({ acao: "admin_rotina", fazer: "parar" }).dados.estado === "interrompida" && lote(ini.operacaoId, 1).dados.rotina.passo === 1);
  t.recusa("começar outra igual oferece continuar a mesma", prep("manutencao.indexar"), "rotina");
  adm({ acao: "admin_sair" });
  t.recusa("console bloqueado: nenhum lote novo", lote(ini.operacaoId, 1), "admin_bloqueado");
  adm = comAdm(chefe, abrir(chefe));
  t.ok("reaberto, o progresso está lá", /12 de /.test(texto(ver("rotina.listar"))));
  let r = adm({ acao: "admin_rotina", fazer: "retomar" });
  while (r.ok && r.dados.estado === "em_andamento") r = lote(r.dados.operacaoId, r.dados.rotina.passo);
  const org = ler("PERSONAGENS_ORGANIZACAO").map((x) => x.personagemId);
  t.ok("retomada até o fim, cada ficha uma vez só", r.dados.estado === "concluida" && org.length === total && new Set(org).size === total);
  const roda = (comando) => { let x = fazer(comando); while (x.ok && x.dados.estado === "em_andamento") x = lote(x.dados.operacaoId, x.dados.rotina.passo); return x; };
  ambiente.planilha.folhas = ambiente.planilha.folhas.filter((f) => f.nome !== "CAMPANHA_VIAGENS");
  t.ok("estrutura: recria só a aba que faltava", /criada: CAMPANHA_VIAGENS/.test(texto(roda("manutencao.estrutura"))) && ler("PERSONAGENS").length === total);
  t.ok("blocos sem dono: recolhe e preserva as gerações das fichas", (() => {
    G.inserir(G.ABAS.PERSONAGENS_BLOCOS, Object.assign({}, G.lerTudo(G.ABAS.PERSONAGENS_BLOCOS)[0], { personagemId: "ficha-que-nao-existe", criadoEm: "2020-01-01T00:00:00.000Z" }));
    return roda("manutencao.limpar-blocos").dados.estado === "concluida" && G.contarBlocosSemDono() === 0 && AC({ acao: "ler_personagem", personagemId: idF }).ok;
  })());
  t.ok("Homebrew: conta o que exclusões antigas deixaram, recolhe só o que prova, e a segunda vez não acha nada", (() => {
    const criada = AC({ acao: "salvar_homebrew", dados: { tipo: "item", nome: "Boia Sintética" } }).dados.id;
    AC({ acao: "salvar_imagem_criatura", criaturaId: criada, imagem: "data:image/png;base64,AAAA" });
    const pid = AC({ acao: "salvar_pacote", opId: "op-adm-pacote-1", dados: { nome: "Pacote Sintético", sistema: "universal", descricao: "", visibilidade: "privado" }, conteudo: { adicionar: [criada] } }).dados.id;
    const vazio = texto(ver("manutencao.homebrew"));
    G.inserir(G.ABAS.PACOTES_HOMEBREW_ENTRADAS, { id: "e-1", pacoteId: "pacote-que-saiu", ownerId: ana.id, nome: "Sobra", dadosJson: "{}" });
    G.inserir(G.ABAS.PACOTES_HOMEBREW_IMPORTACOES, { id: "r-1", pacoteId: "pacote-que-saiu", entradaId: "e-1", userId: ana.id });
    G.inserir(G.ABAS.PACOTES_HOMEBREW_CAPAS, { pacoteId: "", ownerId: ana.id, imagem: "data:image/png;base64,AAAA" });
    G.inserir(G.ABAS.CRIATURAS_IMAGENS, { criaturaId: "criacao-que-saiu", ownerId: ana.id, imagem: "data:image/png;base64,AAAA" });
    const conta = texto(ver("manutencao.homebrew")), capas = ler("PACOTES_HOMEBREW_CAPAS").length;
    const r = roda("manutencao.limpar-homebrew"), depois = texto(ver("manutencao.homebrew"));
    const ok = /Nada sobrou/.test(vazio) && /deixaram · 3/.test(conta) && /1 entrada de pacote/.test(conta) && /1 recibo de importação/.test(conta) && /1 imagem de criação/.test(conta) && /1 linha fica/.test(conta)
      && r.dados.estado === "concluida" && /Nada sobrou/.test(depois) && /1 linha fica/.test(depois) && ler("PACOTES_HOMEBREW_CAPAS").length === capas
      && AC({ acao: "ler_pacote", pacoteId: pid }).dados.entradas.length === 1 && AC({ acao: "ler_imagem_criatura", criaturaId: criada }).dados.imagem === "data:image/png;base64,AAAA";
    AC({ acao: "excluir_pacote", pacoteId: pid }); AC({ acao: "excluir_homebrew", homebrewId: criada });
    return ok || JSON.stringify([vazio, conta, r.dados && r.dados.estado, depois]);
  })() === true);
  G.inserir(G.ABAS.SESSOES, { tokenHash: "velha", userId: ana.id, criadoEm: 1, ultimaAtividade: 1, expiraEm: 1, ativo: "true", agente: "" });
  t.ok("sessões: recolhe só as vencidas", roda("manutencao.limpar-sessoes").ok && !ler("SESSOES").some((s) => s.tokenHash === "velha") && AC({ acao: "sessao" }).ok);

  /* ---------- suporte, segredos e auditoria ---------- */

  t.grupo("Console administrativo · suporte, segredos e auditoria");
  /* Dois nomes como a v10.0 os gravava: um virou fórmula; o outro, número. */
  const cruas = G.aba(G.ABAS.PASTAS), primeira = cruas.getLastRow() + 1;
  cruas.getRange(primeira, 1, 2, 3).setValues([["pasta-crua-1", ana.id, "=Segredo da Ana"], ["pasta-crua-2", ana.id, "0042"]]);
  let d = ver("diagnostico.instalacao"), partes = 1, tudo = texto(d);
  while (d.proximaParte) { d = ver("diagnostico.instalacao", {}, { parte: d.proximaParte }); tudo += "\n" + texto(d); partes++; }
  t.ok("a conferência da instalação vem em partes e termina", partes > 3 && /Nenhuma pendência|pendência/.test(tudo));
  t.ok("  conta os textos que a planilha converteu, por coluna, sem mostrar nenhum", /como fórmula: PASTAS\.nome \(1\)/.test(tudo) && /tinha convertido[^\n]*PASTAS\.nome \(1\)/.test(tudo) && !/Segredo|0042|\b42\b/.test(tudo), tudo.slice(0, 600));
  cruas.deleteRows(primeira, 2);
  t.ok("diagnóstico de login sem segredo nenhum", (() => { const s = texto(ver("diagnostico.login", { conta: "adm_ana" })); const u = G.acharPor(G.ABAS.USUARIOS, "usuario", "adm_ana"); return /encontrada/.test(s) && s.indexOf(u.hashSenha) < 0 && s.indexOf(u.salt) < 0; })());
  t.ok("liga e desliga o diagnóstico de desempenho", fazer("desempenho.ligar").ok && /LIGADO/.test(texto(ver("desempenho.ver"))) && fazer("desempenho.desligar").ok);
  t.ok("um comando fora da lista não existe", ver("__proto__").erro === "argumentos" && ver("gerarPepper").erro === "argumentos" && prep("constructor").erro === "argumentos");
  t.ok("sugestões de contas numa consulta só", (() => { const s = adm({ acao: "admin_sugerir", tipo: "conta", texto: "" }); return s.dados.completo && s.dados.itens.some((i) => i.valor === "adm_ana"); })());
  t.igual("fichas só com duas letras ou mais", adm({ acao: "admin_sugerir", tipo: "ficha", texto: "l" }).dados.itens.length, 0);
  t.ok("as ações administrativas não entram no lote de leituras", AC({ acao: "lote", pedidos: [{ acao: "admin_estado" }] }).dados.respostas[0].erro === "acao_desconhecida");

  const registro = JSON.stringify([ler("ADMIN_AUDITORIA"), ler("ADMIN_OPERACOES")]);
  const segredos = [SENHA_ADMIN, "senha-inicial-1", "senha-posterior-2", "senha-inicial-3", "QWERTYUI2345", "QWER-TYUI-2345", "velho 2020", chefe.token, ambiente.propriedades.get("RAMA_PEPPER")]
    .concat(ler("USUARIOS").map((u) => u.hashSenha), ler("CODIGOS_RESGATE").map((c) => c.codigoHash));
  t.ok("nada secreto na auditoria nem nas operações", segredos.every((s) => registro.indexOf(s) < 0));
  t.ok("a auditoria tem autor, ação, alvo, operação e antes/depois", (() => { const l = ler("ADMIN_AUDITORIA").find((x) => x.acao === "conta.bloquear"); const dd = JSON.parse(l.detalhesJson); return l.autorId === chefe.id && /adm_ana/.test(l.alvo) && /^op-/.test(l.operacaoId) && dd.antes === "ativa" && dd.depois === "bloqueada"; })());
  t.ok("  e as consultas sensíveis também ficam", ler("ADMIN_AUDITORIA").some((x) => x.acao === "ficha.diagnosticar") && ler("ADMIN_AUDITORIA").some((x) => x.acao === "conta.ver"));
  t.ok("o console mostra a auditoria", /conta\.bloquear/.test(texto(ver("auditoria", { texto: "bloquear" }))));

  const troca = fazer("painel.senha", {}, { atual: SENHA_ADMIN, nova: "outra-passe-sintetica" });
  t.ok("trocar a senha administrativa bloqueia o console", troca.ok && troca.bloqueou && ver("conta.listar").erro === "admin_bloqueado");
  t.ok("  a antiga não abre, a nova abre", Ch({ acao: "admin_entrar", senha: SENHA_ADMIN }).erro === "admin_senha");
  adm = comAdm(chefe, abrir(chefe, "outra-passe-sintetica"));
  t.recusa("trocar pede a atual certa", fazer("painel.senha", {}, { atual: "errada-errada", nova: "mais-uma-passe-nova" }), "admin_senha");
  const propria = fazer("conta.desconectar", { conta: "adm_chefe" });
  t.ok("encerrar a própria sessão avisa antes e encerra a elevação junto", propria.ok && propria.encerrouSessao && /sua sessão/.test(propria.preparado.impacto.join(" ")) && Ch({ acao: "sessao" }).ok === false && !ambiente.propriedades.has("RAMA_ADMIN_ELEVACOES"));
  G.removerAdministrador();
  const volta = chamar(G, { acao: "login", usuario: "adm_chefe", senha: "senha-de-teste" });
  t.recusa("removerAdministrador fecha para todos", comoFn(volta)({ acao: "admin_entrar", senha: "outra-passe-sintetica" }), "sem_permissao");
}
