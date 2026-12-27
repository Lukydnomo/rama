/* =====================================================================
   R.A.M.A. — console administrativo
   =====================================================================
   Arquivo opcional do Apps Script: sem ele, o resto do sistema funciona
   igual e nenhuma conta administra nada pelo site.

   QUEM PODE
   ---------------------------------------------------------------------
   Uma conta só, escolhida pelo identificador dela numa propriedade do
   script. Para agir são precisas AS DUAS coisas, conferidas no servidor em
   toda requisição daqui, inclusive consultas e sugestões:

     1. a sessão normal da conta autorizada, lida da planilha (o cache de
        sessão não vale aqui);
     2. a elevação: a chave temporária que a senha administrativa devolve,
        presa à sessão que a pediu. Dura 15 minutos parada e 1 hora no
        total, e some se a sessão cair, se o console for bloqueado ou se a
        senha administrativa mudar.

   Sem configuração válida, tudo aqui responde `sem_permissao`.

   CONFIGURAR (e recuperar o acesso), no editor do Apps Script
   ---------------------------------------------------------------------
     1. Configurações do projeto → Propriedades do script → criar
          RAMA_ADMIN_LOGIN   o login da conta que vai administrar
          RAMA_ADMIN_SENHA   a senha administrativa
     2. Rodar configurarAdministrador(). Ele guarda o identificador da conta
        e a senha derivada, apaga a senha das propriedades e derruba as
        elevações abertas.
   Esqueceu a senha? Repita os dois passos. Para fechar o console de vez:
   removerAdministrador().

   COMO UMA ALTERAÇÃO ACONTECE
   ---------------------------------------------------------------------
     admin_preparar   resolve o alvo, descreve o impacto e devolve uma
                      confirmação ASSINADA: vale para esta operação, estes
                      argumentos, esta elevação e o estado do alvo agora
     admin_executar   dentro da trava: reconhece a operação repetida,
                      confere a confirmação e o estado, registra, aplica e
                      audita
   A operação é gravada ANTES do efeito, com o que ela vai usar (ids novos,
   por exemplo). Se a execução morrer no meio, repetir a mesma operação
   termina o que faltava, sem aplicar duas vezes.

   As rotinas demoradas (admin_lote) andam em lotes curtos. O passo e quem
   está executando ficam gravados: duas abas não fazem o mesmo lote.

   O QUE NUNCA SAI DAQUI
   ---------------------------------------------------------------------
   Senha, hash, salt, token, pepper, código de resgate, endereço secreto ou
   conteúdo de ficha — nem na resposta, nem na auditoria, nem no log.
   ===================================================================== */

var ADMIN_FALHAS = 5;
var ADMIN_MINUTOS_FREIO = 15;
var ADMIN_PARADO_MS = 15 * 60 * 1000;
var ADMIN_TOTAL_MS = 60 * 60 * 1000;
var ADMIN_CONFIRMACAO_MS = 5 * 60 * 1000;
var ADMIN_LOTE_PRESO_MS = 2 * 60 * 1000;
var ADMIN_POR_PAGINA = 20;

var PROP_ADMIN_CONTA = 'RAMA_ADMIN_CONTA';
var PROP_ADMIN_CREDENCIAL = 'RAMA_ADMIN_CREDENCIAL';
var PROP_ADMIN_ELEVACOES = 'RAMA_ADMIN_ELEVACOES';
var PROP_ADMIN_FREIO = 'RAMA_ADMIN_FREIO';

function rotasDaAdministracao() {
  return {
    admin_estado:    { publica: false, fn: acaoAdminEstado },
    admin_entrar:    { publica: false, fn: acaoAdminEntrar },
    admin_sair:      { publica: false, fn: acaoAdminSair },
    admin_consultar: { publica: false, fn: soAdmin(acaoAdminConsultar) },
    admin_sugerir:   { publica: false, fn: soAdmin(acaoAdminSugerir) },
    admin_preparar:  { publica: false, fn: soAdmin(acaoAdminPreparar) },
    admin_executar:  { publica: false, fn: soAdmin(acaoAdminExecutar) },
    admin_operacao:  { publica: false, fn: soAdmin(acaoAdminOperacao) },
    admin_lote:      { publica: false, fn: soAdmin(acaoAdminLote) },
    admin_rotina:    { publica: false, fn: soAdmin(acaoAdminRotina) },
  };
}

/* =====================================================================
   CONFIGURAÇÃO PRIVADA — só no editor do Apps Script
   ===================================================================== */

function configurarAdministrador() {
  reiniciarExecucao();
  var login = String(propriedade('RAMA_ADMIN_LOGIN', '')).trim().toLowerCase();
  var senha = String(propriedade('RAMA_ADMIN_SENHA', ''));
  if (!login || !senha) {
    throw new Error('Em Configurações do projeto → Propriedades do script, crie RAMA_ADMIN_LOGIN (o login da sua conta) e RAMA_ADMIN_SENHA (a senha administrativa). Depois rode de novo.');
  }
  var conta = acharPor(ABAS.USUARIOS, 'usuario', login);
  if (!conta || String(conta.ativo) !== 'true') throw new Error('Não há conta ativa com o login de RAMA_ADMIN_LOGIN.');
  var problema = problemaDaSenhaAdministrativa(senha, conta);
  if (problema) throw new Error(problema);

  var arquivo = planilha();
  var mudou = [ABAS.ADMIN_OPERACOES, ABAS.ADMIN_AUDITORIA].filter(function (d) { return estruturarAba(d, arquivo).mudou; });

  var credencial = credencialAdministrativa(senha);
  definirPropriedade(PROP_ADMIN_CONTA, String(conta.id));
  definirPropriedade(PROP_ADMIN_CREDENCIAL, JSON.stringify(credencial));
  apagarPropriedade(PROP_ADMIN_ELEVACOES);
  apagarPropriedade(PROP_ADMIN_FREIO);
  apagarPropriedade('RAMA_ADMIN_SENHA');
  apagarPropriedade('RAMA_ADMIN_LOGIN');
  if (mudou.length) esquecerCabecalhos();

  var ok = 'Console administrativo configurado para a conta "' + login + '". A senha foi apagada das propriedades; ficou só a derivação dela.';
  console.log(ok);
  return ok;
}

function removerAdministrador() {
  reiniciarExecucao();
  [PROP_ADMIN_CONTA, PROP_ADMIN_CREDENCIAL, PROP_ADMIN_ELEVACOES, PROP_ADMIN_FREIO].forEach(apagarPropriedade);
  var ok = 'Console administrativo fechado: nenhuma conta administra pelo site.';
  console.log(ok);
  return ok;
}

/* O prefixo separa as duas senhas: a mesma palavra numa e na outra não dá
   derivações comparáveis. */
function derivarSenhaAdministrativa(senha, salt, iteracoes) {
  return derivarSenha('administracao|' + String(senha), salt, iteracoes);
}

function credencialAdministrativa(senha) {
  var iteracoes = Number(propriedade('RAMA_ITERACOES', '10000'));
  var salt = novoSegredo().slice(0, 32);
  return { salt: salt, iteracoes: iteracoes, hash: derivarSenhaAdministrativa(senha, salt, iteracoes), versao: novoSegredo().slice(0, 16) };
}

function problemaDaSenhaAdministrativa(senha, conta) {
  var s = String(senha || '');
  if (s.length < 10) return 'A senha administrativa precisa de pelo menos 10 caracteres.';
  if (s.length > 200) return 'A senha administrativa vai até 200 caracteres.';
  if (mesmaSenhaDaConta(s, conta)) return 'A senha administrativa tem de ser diferente da senha da conta.';
  return '';
}

function mesmaSenhaDaConta(senha, conta) {
  var iteracoes = Number(conta.iteracoes) || Number(propriedade('RAMA_ITERACOES', '10000'));
  return iguaisEmTempoConstante(derivarSenha(senha, conta.salt, iteracoes), conta.hashSenha);
}

/* { userId, credencial } ou null. Qualquer peça faltando ou fora do formato
   fecha o acesso para todo mundo. */
function configuracaoAdministrativa() {
  var userId = String(propriedade(PROP_ADMIN_CONTA, ''));
  var c = lerJson(propriedade(PROP_ADMIN_CREDENCIAL, ''), null);
  if (!userId || !c || !propriedade('RAMA_PEPPER', '')) return null;
  if (!/^[0-9a-f]{64}$/.test(String(c.hash)) || !/^[0-9a-f]{32}$/.test(String(c.salt))) return null;
  if (!(Number(c.iteracoes) > 0) || !c.versao) return null;
  return { userId: userId, credencial: c };
}

function ehContaAdministrativa(userId) {
  var c = configuracaoAdministrativa();
  return !!c && String(userId) === c.userId;
}

/* =====================================================================
   O ACESSO
   ===================================================================== */

function falhaAdmin(erro, mensagem, extra) {
  return Object.assign({ ok: false, erro: erro, mensagem: mensagem || '' }, extra || {});
}

/* A sessão como está na planilha AGORA. Uma sessão encerrada à mão ainda
   passaria pelo cache por até dois minutos; aqui, não. */
function sessaoNaPlanilha(token, userId) {
  var hash = sha256Hex(String(token || ''));
  var s = acharPor(ABAS.SESSOES, 'tokenHash', hash);
  var viva = s && String(s.ativo) === 'true' && String(s.userId) === String(userId) &&
    (!Number(s.expiraEm) || Date.now() < Number(s.expiraEm));
  var conta = viva ? acharPor(ABAS.USUARIOS, 'id', userId) : null;
  if (!conta || String(conta.ativo) !== 'true') {
    esquecerSessaoNoCache(hash);
    return { ok: false, erro: 'sessao' };
  }
  return { ok: true, hash: hash, conta: conta };
}

function elevacoesAbertas() {
  var lista = lerJson(propriedade(PROP_ADMIN_ELEVACOES, ''), []);
  return Array.isArray(lista) ? lista : [];
}
function venceElevacao(e) { return Math.min(Number(e.a) + ADMIN_PARADO_MS, Number(e.c) + ADMIN_TOTAL_MS); }
function guardarElevacoes(lista) {
  definirPropriedade(PROP_ADMIN_ELEVACOES, JSON.stringify(lista.filter(function (e) { return venceElevacao(e) > Date.now(); }).slice(-6)));
}
function acharElevacao(chaveHash, sessaoHash, config) {
  return elevacoesAbertas().filter(function (e) {
    return iguaisEmTempoConstante(e.h, chaveHash) && e.s === sessaoHash && e.u === config.userId &&
      e.v === config.credencial.versao && venceElevacao(e) > Date.now();
  })[0] || null;
}

/* O portão de tudo o que é administrativo. Devolve o contexto da
   requisição, ou a recusa — antes de qualquer dado do alvo ser lido. */
function adminAutorizado(corpo, usuario) {
  var config = configuracaoAdministrativa();
  if (!config || String(usuario.id) !== config.userId) return { ok: false, erro: 'sem_permissao' };
  var sessao = sessaoNaPlanilha(corpo.token, config.userId);
  if (!sessao.ok) return sessao;

  var chaveHash = sha256Hex(String(corpo.adminChave || ''));
  var e = corpo.adminChave ? acharElevacao(chaveHash, sessao.hash, config) : null;
  if (!e) return falhaAdmin('admin_bloqueado', 'O console está bloqueado. Digite a senha administrativa.');

  /* Um carimbo por minuto, e dentro da trava: gravar a lista lida antes
     ressuscitaria uma elevação que outra requisição acabou de encerrar. */
  if (Date.now() - Number(e.a) > 60000) {
    comTrava(function () {
      relerPropriedades();
      var lista = elevacoesAbertas();
      var agora = Date.now();
      lista.forEach(function (x) { if (x.h === e.h) { x.a = agora; e.a = agora; } });
      guardarElevacoes(lista);
      return { ok: true };
    });
  }
  return { ok: true, config: config, userId: config.userId, conta: sessao.conta, sessaoHash: sessao.hash, chaveHash: chaveHash, elevacao: e };
}

/* A elevação ainda vale? Perguntado de novo DENTRO da trava de quem grava:
   o console pode ter sido bloqueado enquanto o pedido esperava a vez. */
function elevacaoContinua(ctx) {
  relerPropriedades();
  var config = configuracaoAdministrativa();
  return !!config && config.userId === ctx.userId && !!acharElevacao(ctx.chaveHash, ctx.sessaoHash, config);
}

function soAdmin(fn) {
  return function (corpo, usuario) {
    var ctx = adminAutorizado(corpo, usuario);
    if (!ctx.ok) return ctx;
    var r = fn(corpo, ctx);
    if (!r.bloqueou && !r.encerrouSessao && r.erro !== 'admin_bloqueado') r.painel = { restaMs: Math.max(0, venceElevacao(ctx.elevacao) - Date.now()) };
    return r;
  };
}

/* O freio das tentativas. Conta ANTES de conferir a senha e dentro da trava:
   pedidos em paralelo não ganham tentativas a mais. Mora numa propriedade,
   e não no cache, que pode ser descartado. */
function reservarTentativaAdmin() {
  return comTrava(function () {
    relerPropriedades();
    var agora = Date.now();
    var f = lerJson(propriedade(PROP_ADMIN_FREIO, ''), { n: 0, u: 0, ate: 0 });
    if (Number(f.ate) > agora) {
      var minutos = Math.ceil((Number(f.ate) - agora) / 60000);
      return falhaAdmin('admin_tentativas', 'Senhas erradas demais. Tente de novo em ' + minutos + ' min.', { minutos: minutos });
    }
    var n = agora - (Number(f.u) || 0) > ADMIN_MINUTOS_FREIO * 60000 || Number(f.ate) ? 1 : (Number(f.n) || 0) + 1;
    definirPropriedade(PROP_ADMIN_FREIO, JSON.stringify({ n: n, u: agora, ate: n >= ADMIN_FALHAS ? agora + ADMIN_MINUTOS_FREIO * 60000 : 0 }));
    return { ok: true, restam: ADMIN_FALHAS - n };
  });
}

function conferirSenhaAdministrativa(config, senha) {
  var c = config.credencial;
  return iguaisEmTempoConstante(derivarSenhaAdministrativa(senha, c.salt, Number(c.iteracoes)), c.hash);
}

/* A conta é a autorizada? O console está aberto? Sem nada de ninguém. */
function acaoAdminEstado(corpo, usuario) {
  var config = configuracaoAdministrativa();
  if (!config || String(usuario.id) !== config.userId) return { ok: false, erro: 'sem_permissao' };
  var ctx = corpo.adminChave ? adminAutorizado(corpo, usuario) : null;
  return { ok: true, dados: { aberto: !!(ctx && ctx.ok), restaMs: ctx && ctx.ok ? Math.max(0, venceElevacao(ctx.elevacao) - Date.now()) : 0 } };
}

function acaoAdminEntrar(corpo, usuario) {
  var config = configuracaoAdministrativa();
  if (!config || String(usuario.id) !== config.userId) return { ok: false, erro: 'sem_permissao' };
  var sessao = sessaoNaPlanilha(corpo.token, config.userId);
  if (!sessao.ok) return sessao;
  if (![ABAS.ADMIN_OPERACOES, ABAS.ADMIN_AUDITORIA].every(abaExiste)) {
    return falhaAdmin('instalacao_incompleta', 'Faltam as abas do console. Rode setupRama() no editor do Apps Script.');
  }

  var vez = reservarTentativaAdmin();
  if (!vez.ok) return vez;
  var quem = { userId: config.userId, conta: sessao.conta };
  if (!conferirSenhaAdministrativa(config, corpo.senha)) {
    auditarAdmin(quem, 'painel.entrar', 'console', '', 'senha recusada');
    return falhaAdmin('admin_senha', vez.restam > 0
      ? 'Senha administrativa incorreta. ' + (vez.restam === 1 ? 'Resta 1 tentativa.' : 'Restam ' + vez.restam + ' tentativas.')
      : 'Senha administrativa incorreta. Espere ' + ADMIN_MINUTOS_FREIO + ' min para tentar de novo.');
  }

  var chave = novoSegredo();
  var agora = Date.now();
  var nova = { h: sha256Hex(chave), s: sessao.hash, u: config.userId, v: config.credencial.versao, c: agora, a: agora };
  var r = comTrava(function () {
    relerPropriedades();
    var atual = configuracaoAdministrativa();
    if (!atual || atual.credencial.versao !== config.credencial.versao) return falhaAdmin('admin_senha', 'A senha administrativa mudou. Tente de novo.');
    apagarPropriedade(PROP_ADMIN_FREIO);
    guardarElevacoes(elevacoesAbertas().concat([nova]));
    auditarAdmin(quem, 'painel.entrar', 'console', '', 'aberto');
    return { ok: true };
  });
  if (!r.ok) return r;
  return { ok: true, dados: { chave: chave, restaMs: venceElevacao(nova) - Date.now() } };
}

/* Bloquear não pede elevação válida: encerrar é sempre permitido, e só tira
   a chave de quem a mandou. */
function acaoAdminSair(corpo, usuario) {
  var config = configuracaoAdministrativa();
  if (!config || String(usuario.id) !== config.userId) return { ok: false, erro: 'sem_permissao' };
  var hash = sha256Hex(String(corpo.adminChave || ''));
  return comTrava(function () {
    relerPropriedades();
    var lista = elevacoesAbertas();
    var ficam = lista.filter(function (e) { return e.h !== hash; });
    if (ficam.length !== lista.length) {
      guardarElevacoes(ficam);
      auditarAdmin({ userId: config.userId, conta: usuario }, 'painel.bloquear', 'console', '', 'bloqueado');
    }
    return { ok: true };
  });
}

/* =====================================================================
   AUDITORIA — só recebe linhas novas
   ===================================================================== */

/* Grava também sem a trava. Cada texto começa por uma palavra daqui
   ("conta", "ficha", "código"…), e nunca pelo nome que alguém escolheu. */
function auditarAdmin(ctx, acao, alvo, operacaoId, resultado, detalhes) {
  inserir(ABAS.ADMIN_AUDITORIA, {
    id: novoId(),
    quando: new Date().toISOString(),
    autorId: ctx.userId,
    autor: 'conta ' + String(ctx.conta.usuario || ''),
    acao: acao,
    alvo: String(alvo || '').slice(0, 200),
    operacaoId: String(operacaoId || ''),
    resultado: String(resultado || '').slice(0, 300),
    detalhesJson: JSON.stringify(detalhes || {}).length > 4000 ? '{}' : JSON.stringify(detalhes || {}),
  });
}

/* =====================================================================
   LINHAS E ALVOS
   ===================================================================== */

/* Uma linha da resposta: texto puro, um tom e, às vezes, o comando que o
   toque nela PREENCHE (nunca executa). As datas vão em ISO; o console as
   mostra no horário de quem lê. */
function linhaAdmin(t, tom, comando) {
  var l = { t: String(t) };
  if (tom) l.tom = tom;
  if (comando) l.comando = comando;
  return l;
}
function comAspasAdmin(v) { return RAMAAdminComandos.comAspas(v); }
function semAcentoAdmin(v) { return RAMAAdminComandos.semAcento(v); }
function ativoAdmin(v) { return v === true || String(v) === 'true'; }
function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

function paginaDe(lista, pagina) {
  var paginas = Math.max(1, Math.ceil(lista.length / ADMIN_POR_PAGINA));
  var p = Math.max(1, Math.min(paginas, Math.round(Number(pagina)) || 1));
  return { itens: lista.slice((p - 1) * ADMIN_POR_PAGINA, p * ADMIN_POR_PAGINA), pagina: p, paginas: paginas, total: lista.length };
}
function respostaPaginada(titulo, pg, linhas, vazio) {
  return { ok: true, pagina: pg.pagina, paginas: pg.paginas,
    linhas: pg.total ? [linhaAdmin(titulo + ' · ' + pg.total, 'titulo')].concat(linhas) : [linhaAdmin(vazio)] };
}

function rotuloDaConta(u) {
  return String(u.usuario) + (u.nome && String(u.nome) !== String(u.usuario) ? ' (' + u.nome + ')' : '');
}
function nomeDeUsuarioPorId() {
  var mapa = {};
  lerTudo(ABAS.USUARIOS).forEach(function (u) { mapa[String(u.id)] = String(u.usuario); });
  return mapa;
}

function resolverConta(texto) {
  var t = String(texto || '').trim();
  var todas = lerTudo(ABAS.USUARIOS);
  var exata = todas.filter(function (u) { return String(u.id) === t || String(u.usuario) === t.toLowerCase(); })[0];
  if (exata) return { ok: true, conta: exata };
  var iguais = todas.filter(function (u) { return semAcentoAdmin(u.nome) === semAcentoAdmin(t); });
  if (iguais.length === 1) return { ok: true, conta: iguais[0] };
  if (!iguais.length) return falhaAdmin('alvo', 'Nenhuma conta com esse login, nome ou identificador.');
  return falhaAdmin('alvo', 'Mais de uma conta tem esse nome. Use o login:', {
    linhas: iguais.slice(0, 10).map(function (u) { return linhaAdmin(rotuloDaConta(u), 'fraco', '/conta ver ' + u.usuario); }),
  });
}

function idCurto(id) { return String(id).slice(0, 8); }

function resolverCodigo(texto) {
  var t = String(texto || '').toLowerCase();
  var achados = lerTudo(ABAS.CODIGOS_RESGATE).filter(function (c) { return String(c.id).toLowerCase().indexOf(t) === 0; });
  if (achados.length === 1) return { ok: true, codigo: achados[0] };
  return falhaAdmin('alvo', achados.length ? 'Mais de um código começa assim: digite mais letras do identificador.' : 'Nenhum código com esse identificador. Veja /codigo listar.');
}

function resolverFicha(texto) {
  var t = String(texto || '').trim();
  var todas = lerLeves(ABAS.PERSONAGENS);
  var exata = todas.filter(function (p) { return String(p.id) === t; })[0];
  if (exata) return { ok: true, ficha: exata };
  var iguais = t.length >= 8 && /^[0-9a-f-]+$/i.test(t) ? todas.filter(function (p) { return String(p.id).indexOf(t.toLowerCase()) === 0; }) : [];
  if (!iguais.length) iguais = todas.filter(function (p) { return semAcentoAdmin(p.nome) === semAcentoAdmin(t); });
  if (iguais.length === 1) return { ok: true, ficha: iguais[0] };
  if (!iguais.length) return falhaAdmin('alvo', 'Nenhuma ficha com esse nome ou identificador. Use /ficha procurar.');
  var donos = nomeDeUsuarioPorId();
  return falhaAdmin('alvo', 'Mais de uma ficha tem esse nome. Use o identificador:', {
    linhas: iguais.slice(0, 10).map(function (p) { return linhaDaFicha(p, donos); }),
  });
}
function rotuloDaFicha(p, donos) { return String(p.nome) + ' · de ' + (donos[String(p.ownerId)] || 'conta que não existe'); }
function linhaDaFicha(p, donos) {
  return linhaAdmin(rotuloDaFicha(p, donos) + ' · rev ' + (Number(p.rev) || 0) + ' · ' + p.atualizadoEm + ' · ' + p.id, '', '/ficha diagnosticar ' + p.id);
}

function nomesDasSkins(ids) {
  return ids.map(function (id) { var t = RAMATemasDados.tema(id); return t ? t.nome : id; }).join(', ') || 'nenhuma';
}
function skinsDoCodigo(c) { return lerJson(c.recompensasJson, []).map(String); }
function contarResgates() {
  var n = {};
  lerTudo(ABAS.RESGATES).forEach(function (r) { n[String(r.codigoId)] = (n[String(r.codigoId)] || 0) + 1; });
  return n;
}
function rotuloDoCodigoAdmin(c) { return '#' + idCurto(c.id) + ' · ' + c.rotulo; }
function linhaDoCodigo(c, resgates) {
  return linhaAdmin(rotuloDoCodigoAdmin(c) + ' · ' + (ativoAdmin(c.ativo) ? 'ativo' : 'desativado') + ' · ' + nomesDasSkins(skinsDoCodigo(c)) +
    ' · ' + plural(resgates[String(c.id)] || 0, 'resgate', 'resgates') + (c.nota ? ' · ' + c.nota : ''), ativoAdmin(c.ativo) ? '' : 'fraco', '/codigo ver ' + idCurto(c.id));
}

function linhaDaSkin(t, acessos) {
  var efetivo = RAMATemasDados.acessoDe(t.id, acessos);
  return linhaAdmin(t.id + ' · ' + t.nome + ' · ' + (efetivo === 'publico' ? 'pública' : 'privada') +
    (acessos[t.id] ? ' (configurada aqui)' : ''), '', '/skin ver ' + t.id);
}

/* =====================================================================
   CONSULTAS
   ===================================================================== */

function acaoAdminConsultar(corpo, ctx) {
  var v = RAMAAdminComandos.validar(corpo.comando, corpo.args);
  if (!v.ok) return falhaAdmin('argumentos', v.mensagem);
  var fn = v.comando.tipo === 'consulta' ? consultasAdministrativas()[v.comando.id] : null;
  if (!fn) return falhaAdmin('argumentos', 'Este comando não é uma consulta.');
  var r = fn(ctx, v.args, { pagina: corpo.pagina, parte: String(corpo.parte || '') });
  if (r.ok && v.comando.sensivel && !(Number(corpo.pagina) > 1)) auditarAdmin(ctx, v.comando.id, r.alvo || '', '', 'consultado');
  delete r.alvo;
  return r;
}

function consultasAdministrativas() {
  return {
    'auditoria': function (ctx, a, o) {
      var alvo = semAcentoAdmin(a.texto);
      var todas = lerLeves(ABAS.ADMIN_AUDITORIA).filter(function (l) {
        return !alvo || semAcentoAdmin(l.acao + ' ' + l.alvo + ' ' + l.resultado).indexOf(alvo) >= 0;
      }).reverse();
      var pg = paginaDe(todas, o.pagina);
      var detalhes = lerCelulas(ABAS.ADMIN_AUDITORIA, pg.itens, 'detalhesJson');
      return respostaPaginada('Auditoria', pg, pg.itens.map(function (l) {
        var d = lerJson(detalhes[l._linha], {});
        var mudou = d.antes !== undefined || d.depois !== undefined ? ' · ' + (d.antes || 'nada') + ' → ' + (d.depois || 'nada') : '';
        return linhaAdmin(l.quando + ' · ' + l.acao + ' · ' + l.alvo + ' · ' + l.resultado + mudou);
      }), 'Nada registrado' + (alvo ? ' com esse filtro.' : ' ainda.'));
    },

    'operacao.ver': function (ctx, a) {
      var leves = lerLeves(ABAS.ADMIN_OPERACOES);
      if (!a.operacao) {
        var ultimas = leves.slice(-10).reverse();
        return { ok: true, linhas: ultimas.length ? [linhaAdmin('Últimas operações', 'titulo')].concat(ultimas.map(linhaDaOperacao)) : [linhaAdmin('Nenhuma operação ainda.')] };
      }
      var achadas = leves.filter(function (l) { return String(l.id).indexOf(a.operacao) === 0; });
      if (achadas.length !== 1) return falhaAdmin('alvo', achadas.length ? 'Mais de uma operação começa assim.' : 'Nenhuma operação com esse identificador.');
      var reg = acharPor(ABAS.ADMIN_OPERACOES, 'id', achadas[0].id);
      if (!reg) return falhaAdmin('alvo', 'Nenhuma operação com esse identificador.');
      return { ok: true, linhas: [linhaDaOperacao(reg)].concat(estadoDaOperacao(reg).linhas) };
    },

    'conta.listar': function (ctx, a, o) {
      return listaDeContas(lerTudo(ABAS.USUARIOS).filter(function (u) {
        return !a.situacao || a.situacao === 'todas' || (a.situacao === 'ativas') === ativoAdmin(u.ativo);
      }), o);
    },
    'conta.procurar': function (ctx, a, o) {
      var alvo = semAcentoAdmin(a.texto);
      return listaDeContas(lerTudo(ABAS.USUARIOS).filter(function (u) { return semAcentoAdmin(u.usuario + ' ' + u.nome).indexOf(alvo) >= 0 || String(u.id) === a.texto; }), o);
    },
    'conta.ver': function (ctx, a) {
      var r = resolverConta(a.conta);
      if (!r.ok) return r;
      var u = r.conta;
      var agora = Date.now();
      var abertas = lerTudo(ABAS.SESSOES).filter(function (s) { return String(s.userId) === String(u.id) && ativoAdmin(s.ativo) && Number(s.expiraEm) > agora; });
      var ultima = abertas.reduce(function (m, s) { return Math.max(m, Number(s.ultimaAtividade) || 0); }, 0);
      var freio = conferirBloqueio(String(u.usuario));
      var tem = possesDaConta(u.id), saindo = exclusaoAberta(u.id);
      return { ok: true, alvo: 'conta ' + rotuloDaConta(u), linhas: [
        linhaAdmin(rotuloDaConta(u), 'titulo'),
        linhaAdmin('identificador: ' + u.id),
        saindo ? linhaAdmin('situação: EXCLUSÃO POR TERMINAR', 'aviso', comandoDeRetomar(saindo))
          : linhaAdmin('situação: ' + (ativoAdmin(u.ativo) ? 'ativa' : 'BLOQUEADA pela administração'), ativoAdmin(u.ativo) ? '' : 'aviso'),
        linhaAdmin('tentativas de login: ' + (freio.bloqueado ? 'em espera por senhas erradas (até ' + freio.minutos + ' min)' : 'livre · ' + (MAX_TENTATIVAS - freio.restam) + ' erro(s) recente(s)'), freio.bloqueado ? 'aviso' : '',
          freio.bloqueado ? '/conta liberar ' + u.usuario : ''),
        linhaAdmin('sessões abertas: ' + abertas.length + (ultima ? ' · última atividade ' + new Date(ultima).toISOString() : '')),
        linhaAdmin('fichas: ' + tem.fichas.length + ' · campanhas criadas: ' + tem.campanhas.length + ' · participa de: ' + tem.participa),
        linhaAdmin('Homebrew: ' + plural(tem.criacoes.length, 'criação', 'criações') + ' e ' + plural(tem.pacotes.length, 'pacote', 'pacotes')),
        linhaAdmin('skins desbloqueadas: ' + desbloqueiosLidos(u.id).length, '', '/skin desbloqueios ' + u.usuario),
        linhaAdmin('criada em ' + u.criadoEm + ' · alterada em ' + u.atualizadoEm),
      ].concat(String(u.id) === ctx.userId ? [linhaAdmin('É a conta que administra este console.', 'fraco')] : []) };
    },

    'codigo.listar': function (ctx, a, o) {
      return listaDeCodigos(lerTudo(ABAS.CODIGOS_RESGATE).filter(function (c) {
        return !a.situacao || a.situacao === 'todos' || (a.situacao === 'ativos') === ativoAdmin(c.ativo);
      }), o);
    },
    'codigo.procurar': function (ctx, a, o) {
      var alvo = semAcentoAdmin(a.texto).replace(/^#/, '');
      return listaDeCodigos(lerTudo(ABAS.CODIGOS_RESGATE).filter(function (c) {
        return semAcentoAdmin([c.id, c.rotulo, ativoAdmin(c.ativo) ? 'ativo' : 'desativado', c.nota, skinsDoCodigo(c).join(' '), nomesDasSkins(skinsDoCodigo(c))].join(' ')).indexOf(alvo) >= 0;
      }), o);
    },
    'codigo.ver': function (ctx, a) {
      var r = resolverCodigo(a.codigo);
      if (!r.ok) return r;
      var c = r.codigo, id = idCurto(c.id), n = contarResgates()[String(c.id)] || 0;
      return { ok: true, linhas: [
        linhaAdmin(rotuloDoCodigoAdmin(c), 'titulo'),
        linhaAdmin('situação: ' + (ativoAdmin(c.ativo) ? 'ativo' : 'desativado'), '', '/codigo ' + (ativoAdmin(c.ativo) ? 'desativar ' : 'reativar ') + id),
        linhaAdmin('recompensas: ' + nomesDasSkins(skinsDoCodigo(c)), '', '/codigo recompensas ' + id + ' ' + skinsDoCodigo(c).join(',')),
        linhaAdmin('observação: ' + (c.nota || 'nenhuma'), '', '/codigo observacao ' + id + ' '),
        linhaAdmin('resgates: ' + n, '', n ? '/codigo resgates ' + id : ''),
        linhaAdmin('criado em ' + c.criadoEm + ' · alterado em ' + c.atualizadoEm),
      ] };
    },
    'codigo.resgates': function (ctx, a, o) {
      var r = resolverCodigo(a.codigo);
      if (!r.ok) return r;
      var donos = nomeDeUsuarioPorId();
      var pg = paginaDe(lerTudo(ABAS.RESGATES).filter(function (x) { return String(x.codigoId) === String(r.codigo.id); }).reverse(), o.pagina);
      var saida = respostaPaginada('Resgates de ' + rotuloDoCodigoAdmin(r.codigo), pg, pg.itens.map(function (x) {
        var dadas = lerJson(x.recompensasJson, []);
        return linhaAdmin(x.criadoEm + ' · ' + (donos[String(x.userId)] || 'conta que não existe') + ' · ' +
          (Array.isArray(dadas) ? dadas.map(function (d) { return d.nome || d.id; }).join(', ') : ''));
      }), 'Ninguém resgatou este código ainda.');
      saida.alvo = 'código ' + rotuloDoCodigoAdmin(r.codigo);
      return saida;
    },

    'skin.listar': function (ctx, a, o) {
      var acessos = acessosDasSkins();
      return listaDeSkins(RAMATemasDados.lista().filter(function (t) {
        return !a.acesso || a.acesso === 'todas' || (a.acesso === 'publicas') === RAMATemasDados.publico(t.id, acessos);
      }), o);
    },
    'skin.procurar': function (ctx, a, o) {
      var alvo = semAcentoAdmin(a.texto);
      return listaDeSkins(RAMATemasDados.lista().filter(function (t) { return semAcentoAdmin(t.id + ' ' + t.nome + ' ' + t.descricao).indexOf(alvo) >= 0; }), o);
    },
    'skin.ver': function (ctx, a) {
      var t = RAMATemasDados.tema(a.skin), acessos = acessosDasSkins();
      var efetivo = RAMATemasDados.acessoDe(t.id, acessos);
      var contas = {};
      lerTudo(ABAS.DESBLOQUEIOS).forEach(function (d) { if (String(d.recompensaId) === t.id) contas[String(d.userId)] = true; });
      return { ok: true, linhas: [
        linhaAdmin(t.nome + ' · ' + t.id, 'titulo'),
        linhaAdmin('acesso: ' + (efetivo === 'publico' ? 'pública' : 'privada') + (acessos[t.id] ? ' (configurada aqui; o catálogo diz ' + t.acesso + ')' : ' (padrão do catálogo)'), '',
          '/skin acesso ' + t.id + ' ' + (efetivo === 'publico' ? 'privado' : 'publico')),
        linhaAdmin('desbloqueada por ' + plural(Object.keys(contas).length, 'conta', 'contas')),
        linhaAdmin(t.descricao || 'Sem descrição.', 'fraco'),
      ] };
    },
    'skin.desbloqueios': function (ctx, a) {
      var r = resolverConta(a.conta);
      if (!r.ok) return r;
      var lista = lerTudo(ABAS.DESBLOQUEIOS).filter(function (d) { return String(d.userId) === String(r.conta.id); });
      return { ok: true, alvo: 'conta ' + rotuloDaConta(r.conta), linhas: [linhaAdmin('Skins desbloqueadas por ' + rotuloDaConta(r.conta) + ' · ' + lista.length, 'titulo')].concat(
        lista.map(function (d) { return linhaAdmin(nomesDasSkins([String(d.recompensaId)]) + ' · ' + d.concedidoEm + (d.origemCodigoId ? ' · código #' + idCurto(d.origemCodigoId) : '')); }),
        linhaAdmin('Públicas, para todas as contas: ' + nomesDasSkins(RAMATemasDados.publicos(acessosDasSkins())), 'fraco')) };
    },

    /* Em partes: cada requisição confere um pedaço, e o console pede a
       seguinte sozinho. A parte diz onde está e quantas pendências achou. */
    'diagnostico.instalacao': function (ctx, a, o) {
      var p = o.parte.split('|');
      var onde = p[0] || 'servidor', de = Number(p[1]) || 0, soma = Number(p[2]) || 0;
      var achados = { problemas: [], avisos: [] };
      var chaves = Object.keys(ABAS);
      var proxima = '';
      if (onde === 'servidor') { conferirServidor(achados); proxima = 'abas|0'; }
      else if (onde === 'abas') { conferirAbas(chaves.slice(de, de + 10), achados); proxima = de + 10 < chaves.length ? 'abas|' + (de + 10) : 'textos|0'; }
      else if (onde === 'textos') { conferirTextos(chaves.slice(de, de + 10), achados); proxima = de + 10 < chaves.length ? 'textos|' + (de + 10) : 'contas|0'; }
      else if (onde === 'contas') { conferirContas(achados); proxima = 'fichas|0'; }
      else conferirArmazenamento(achados);
      soma += achados.problemas.length;
      var linhas = achados.problemas.map(function (x) { return linhaAdmin(x, 'erro'); }).concat(achados.avisos.map(function (x) { return linhaAdmin(x, 'aviso'); }));
      if (!proxima) linhas.push(soma ? linhaAdmin(plural(soma, 'pendência', 'pendências') + '. Abas e colunas que faltam: /manutencao estrutura.', 'aviso', '/manutencao estrutura') : linhaAdmin('Nenhuma pendência na instalação.', 'sucesso'));
      return { ok: true, linhas: linhas, proximaParte: proxima ? proxima + '|' + soma : '', andamento: onde === 'abas' || onde === 'textos' ? 'Conferindo ' + (onde === 'abas' ? 'as abas' : 'os textos das abas') + ' (' + Math.min(de + 10, chaves.length) + ' de ' + chaves.length + ')' : 'Conferindo a instalação' };
    },
    'diagnostico.login': function (ctx, a) {
      var r = resolverConta(a.conta);
      if (!r.ok) return r;
      var freio = conferirBloqueio(String(r.conta.usuario));
      var linhas = linhasDoServidorNoLogin().concat(linhasDaContaNoLogin(r.conta)).map(function (t) { return linhaAdmin(t, /NÃO/.test(t) ? 'erro' : ''); });
      linhas.push(linhaAdmin('espera por senhas erradas: ' + (freio.bloqueado ? 'SIM, até ' + freio.minutos + ' min' : 'não'), freio.bloqueado ? 'aviso' : '', freio.bloqueado ? '/conta liberar ' + r.conta.usuario : ''));
      return { ok: true, alvo: 'conta ' + rotuloDaConta(r.conta), linhas: linhas };
    },
    'diagnostico.catalogo': function () {
      var p = RAMATemasDados.PROBLEMAS;
      return { ok: true, linhas: p.length ? [linhaAdmin('Problemas do catálogo de dados · ' + p.length, 'titulo')].concat(p.slice(0, 60).map(function (x) { return linhaAdmin(x, 'aviso'); }))
        : [linhaAdmin('O catálogo de dados do servidor não tem problemas (' + RAMATemasDados.lista().length + ' skins).', 'sucesso')] };
    },
    'desempenho.ver': function () {
      var ligado = diagnosticoLigado();
      return { ok: true, linhas: [linhaAdmin('Diagnóstico de desempenho: ' + (ligado ? 'LIGADO' : 'desligado'), '', '/desempenho ' + (ligado ? 'desligar' : 'ligar'))] };
    },

    'ficha.procurar': function (ctx, a, o) {
      var alvo = semAcentoAdmin(a.texto), donos = nomeDeUsuarioPorId(), nomes = nomesDasContas();
      var achadas = lerLeves(ABAS.PERSONAGENS).filter(function (p) {
        return semAcentoAdmin([p.nome, donos[String(p.ownerId)], nomes[String(p.ownerId)]].join(' ')).indexOf(alvo) >= 0 || String(p.id).indexOf(a.texto.toLowerCase()) === 0;
      }).sort(function (x, y) { return String(y.atualizadoEm).localeCompare(String(x.atualizadoEm)); });
      var pg = paginaDe(achadas, o.pagina);
      var r = respostaPaginada('Fichas', pg, pg.itens.map(function (p) { return linhaDaFicha(p, donos); }), 'Nenhuma ficha com esse nome, identificador ou dono.');
      r.alvo = 'busca por fichas · ' + pg.total + ' resultado(s)';
      return r;
    },
    'ficha.diagnosticar': function (ctx, a) {
      var r = resolverFicha(a.ficha);
      if (!r.ok) return r;
      var registro = acharPor(ABAS.PERSONAGENS, 'id', r.ficha.id);
      if (!registro) return falhaAdmin('alvo', 'A ficha saiu do lugar agora há pouco. Tente de novo.');
      var rotulo = rotuloDaFicha(registro, nomeDeUsuarioPorId());
      var linhas = linhasDoDiagnosticoDaFicha(registro).map(function (t) { return linhaAdmin(t, /NÃO CONFERE|FALHOU|DIFERENTE|não entende/.test(t) ? 'erro' : /CONFERE|: ok/.test(t) ? 'sucesso' : ''); });
      return { ok: true, alvo: 'ficha ' + rotulo + ' · ' + registro.id, linhas: [linhaAdmin(rotulo, 'titulo', '/ficha restaurar ' + registro.id)].concat(linhas) };
    },

    'manutencao.blocos': function () {
      var b = blocosSemDono();
      return { ok: true, linhas: [linhaAdmin(plural(b.orfas.length, 'linha de bloco sem dono', 'linhas de blocos sem dono') + ' · ' + plural(b.vazias.length, 'linha em branco', 'linhas em branco') + '.',
        '', b.orfas.length || b.vazias.length ? '/manutencao limpar-blocos' : '')] };
    },
    'manutencao.homebrew': function () {
      if (!pacotesProntos()) return falhaAdmin('instalacao_incompleta', 'Faltam as abas dos pacotes. Rode /manutencao estrutura antes.', { linhas: [linhaAdmin('/manutencao estrutura', 'fraco', '/manutencao estrutura')] });
      return comTrava(function () {
        var s = sobrasDoHomebrew(), linhas = [];
        if (s.paradas.length) linhas.push(linhaAdmin(plural(s.paradas.length, 'exclusão de pacote por terminar', 'exclusões de pacote por terminar')));
        s.grupos.forEach(function (g) { if (g.linhas.length) linhas.push(linhaAdmin(plural(g.linhas.length, g.um + ' sem dono', g.varios + ' sem dono'))); });
        linhas = s.total ? [linhaAdmin('O que exclusões interrompidas de Homebrew deixaram · ' + s.total, 'titulo', '/manutencao limpar-homebrew')].concat(linhas) : [linhaAdmin('Nada sobrou de exclusões de Homebrew.', 'sucesso')];
        if (s.semProva) linhas.push(linhaAdmin(plural(s.semProva, 'linha fica: não dá para comprovar que sobrou.', 'linhas ficam: não dá para comprovar que sobraram.') + ' Não dizem de quem são, ou a aba que confirmaria está vazia ou tem linha sem identificador.', 'aviso'));
        return { ok: true, linhas: linhas };
      });
    },
    'manutencao.campanhas': function () {
      var s = sobrasDasCampanhas(), nomes = Object.keys(s.abas), total = nomes.reduce(function (n, k) { return n + s.abas[k].length; }, 0);
      var vagas = Object.keys(s.vagas).reduce(function (n, k) { return n + s.vagas[k].length; }, 0);
      var linhas = total ? [linhaAdmin('O que campanhas que não existem mais deixaram · ' + plural(total, 'linha', 'linhas'), 'titulo', '/manutencao limpar-campanhas')] : [linhaAdmin('Nada sobrou de campanhas excluídas.', 'sucesso')];
      nomes.forEach(function (k) { linhas.push(linhaAdmin(k + ': ' + textoDaSobra(k, s.abas[k]))); });
      if (s.saindo.length) linhas.push(linhaAdmin(plural(s.saindo.length, 'exclusão de campanha por terminar', 'exclusões de campanha por terminar') + '. O que é delas não está na conta: ainda vai sair.', 'aviso', '/manutencao limpar-campanhas'));
      Object.keys(s.semProva).forEach(function (k) {
        linhas.push(linhaAdmin(k + ': ' + plural(s.semProva[k], 'linha fica', 'linhas ficam') + '. Não dá para comprovar que ' + (s.semProva[k] === 1 ? 'sobrou' : 'sobraram') + ': não diz de que campanha é, ou a aba que confirmaria está vazia ou tem linha sem identificador.', 'aviso'));
      });
      if (vagas) linhas.push(linhaAdmin(plural(vagas, 'linha vaga', 'linhas vagas') + ' de exclusões grandes: não guardam nada, só ocupam lugar.', 'fraco', '/manutencao limpar-campanhas'));
      return { ok: true, linhas: linhas };
    },
    'rotina.listar': function () {
      var abertas = rotinasAbertas();
      return { ok: true, linhas: abertas.length ? [linhaAdmin('Rotinas', 'titulo')].concat(abertas.map(function (r) {
        var d = estadoDaOperacao(r);
        return linhaAdmin(nomeDaRotina(r) + ' · ' + (r.estado === 'interrompida' ? 'interrompida' : 'em andamento') + ' · ' + d.rotina.feitos + ' de ' + d.rotina.total + ' · ' + String(r.id).slice(0, 11),
          r.estado === 'interrompida' ? 'aviso' : '', comandoDeRetomar(r));
      })) : [linhaAdmin('Nenhuma rotina pendente.')] };
    },
  };
}

/* Quantas linhas, de quem, e quanto texto elas guardam: medido em poucas, para
   não trazer as imagens e os combates todos. */
function textoDaSobra(aba, sobram) {
  var d = ABAS[aba], donos = {}, amostra = sobram.slice(0, 3).map(function (x) { return x.registro; }), letras = 0;
  if (d.campanha === 'solta') return plural(sobram.length, 'ficha ainda diz estar numa delas. A ficha fica; só', 'fichas ainda dizem estar numa delas. As fichas ficam; só') + ' o vínculo sai.';
  sobram.forEach(function (x) { donos[x.falta + x.id] = x; });
  var ids = Object.keys(donos), semPai = ids.filter(function (k) { return donos[k].falta !== 'CAMPANHAS'; }).length;
  var lidas = lerColunas(d, amostra, d.colunas);
  d.colunas.forEach(function (c) { amostra.forEach(function (l) { letras += String(lidas[c][l._linha] === undefined ? '' : lidas[c][l._linha]).length; }); });
  letras = Math.round(letras * sobram.length / amostra.length);
  return [plural(sobram.length, 'linha', 'linhas'), ids.length > semPai ? plural(ids.length - semPai, 'campanha', 'campanhas') : '',
    semPai ? plural(semPai, 'registro que não existe', 'registros que não existem') + ' em ' + d.pai.aba : '',
    (sobram.length > amostra.length ? 'cerca de ' : '') + (letras < 1000 ? letras : Math.round(letras / 1000) + ' mil') + ' caracteres'].filter(Boolean).join(' · ');
}

function listaDeContas(contas, o) {
  contas.sort(function (x, y) { return String(x.usuario).localeCompare(String(y.usuario)); });
  var pg = paginaDe(contas, o.pagina);
  return respostaPaginada('Contas', pg, pg.itens.map(function (u) {
    return linhaAdmin(rotuloDaConta(u) + ' · ' + (ativoAdmin(u.ativo) ? 'ativa' : 'bloqueada'), ativoAdmin(u.ativo) ? '' : 'fraco', '/conta ver ' + u.usuario);
  }), 'Nenhuma conta assim.');
}
function listaDeCodigos(codigos, o) {
  var pg = paginaDe(codigos.reverse(), o.pagina);
  var resgates = pg.total ? contarResgates() : {};
  return respostaPaginada('Códigos', pg, pg.itens.map(function (c) { return linhaDoCodigo(c, resgates); }), 'Nenhum código assim.');
}
function listaDeSkins(skins, o) {
  var acessos = acessosDasSkins();
  var pg = paginaDe(skins, o.pagina);
  return respostaPaginada('Skins de dados', pg, pg.itens.map(function (t) { return linhaDaSkin(t, acessos); }), 'Nenhuma skin assim.');
}

/* =====================================================================
   SUGESTÕES
   ---------------------------------------------------------------------
   { itens: [{ valor, detalhe }], completo } — `completo`: couberam todas, e
   o console filtra as próximas letras sem perguntar de novo.
   ===================================================================== */

var ADMIN_MAX_SUGESTOES = 40;

function acaoAdminSugerir(corpo, ctx) {
  var tipo = String(corpo.tipo || '');
  var alvo = semAcentoAdmin(String(corpo.texto || '').slice(0, 80));
  var itens = [];
  if (tipo === 'conta') {
    itens = lerTudo(ABAS.USUARIOS).map(function (u) { return { valor: String(u.usuario), detalhe: String(u.nome || '') + (ativoAdmin(u.ativo) ? '' : ' · bloqueada') }; });
  } else if (tipo === 'codigo') {
    itens = lerTudo(ABAS.CODIGOS_RESGATE).reverse().map(function (c) {
      return { valor: idCurto(c.id), detalhe: c.rotulo + ' · ' + (ativoAdmin(c.ativo) ? 'ativo' : 'desativado') + (c.nota ? ' · ' + c.nota : '') };
    });
  } else if (tipo === 'operacao') {
    itens = rotinasAbertas().map(function (r) { return { valor: String(r.id).slice(0, 11), detalhe: nomeDaRotina(r) + ' · ' + r.estado.replace('_', ' ') }; });
  } else if (tipo === 'ficha') {
    if (alvo.length < 2) return { ok: true, dados: { itens: [], completo: false } };
    var donos = nomeDeUsuarioPorId();
    var todas = lerLeves(ABAS.PERSONAGENS), quantas = {};
    todas.forEach(function (p) { var n = semAcentoAdmin(p.nome); quantas[n] = (quantas[n] || 0) + 1; });
    /* Nome repetido: o que entra no comando é o identificador. */
    itens = todas.map(function (p) {
      var unica = quantas[semAcentoAdmin(p.nome)] === 1;
      return { valor: unica ? String(p.nome) : String(p.id), detalhe: (unica ? '' : p.nome + ' · ') + 'de ' + (donos[String(p.ownerId)] || '?') };
    });
    /* Uma linha na auditoria por abertura do console, não por letra. */
    var marca = 'rama.admin.fichas.' + ctx.chaveHash;
    if (!cacheLer(marca)) {
      auditarAdmin(ctx, 'ficha.sugestoes', 'nomes de fichas', '', 'consultado');
      cacheGravar(marca, '1', 3600);
    }
  } else return falhaAdmin('argumentos', 'Não há sugestões desse tipo.');
  var achados = itens.filter(function (i) { return !alvo || semAcentoAdmin(i.valor + ' ' + i.detalhe).indexOf(alvo) >= 0; });
  return { ok: true, dados: { itens: achados.slice(0, ADMIN_MAX_SUGESTOES), completo: achados.length <= ADMIN_MAX_SUGESTOES } };
}

/* =====================================================================
   PREPARAR, CONFIRMAR E EXECUTAR
   ===================================================================== */

function lerPedidoAdmin(corpo) {
  var operacaoId = String(corpo.operacaoId || '');
  if (!/^op-[A-Za-z0-9_-]{8,76}$/.test(operacaoId)) return falhaAdmin('argumentos', 'A operação veio sem identificador.');
  var v = RAMAAdminComandos.validar(corpo.comando, corpo.args);
  if (!v.ok) return falhaAdmin('argumentos', v.mensagem);
  if (v.comando.tipo !== 'altera' || !alteracoesAdministrativas()[v.comando.id]) return falhaAdmin('argumentos', 'Este comando não altera nada no servidor.');
  var segredos = {};
  var pedidos = RAMAAdminComandos.segredosDe(v.comando, v.args);
  for (var i = 0; i < pedidos.length; i++) {
    var valor = (corpo.segredos || {})[pedidos[i].id];
    var problema = RAMAAdminComandos.conferirSegredo(pedidos[i], valor);
    if (problema) return falhaAdmin('argumentos', problema);
    segredos[pedidos[i].id] = String(valor);
  }
  return { ok: true, comando: v.comando, args: v.args, segredos: segredos, operacaoId: operacaoId };
}

function textoDosArgs(pedido) {
  return JSON.stringify(pedido.comando.args.map(function (a) { return [a.id, pedido.args[a.id] || '']; }));
}
/* O que fica gravado com a operação: nunca inclui os segredos. O "h:" evita
   que a planilha leia uma sequência de dígitos como número. */
function marcaDoPedido(pedido) {
  return 'h:' + sha256Hex(pedido.comando.id + '|' + textoDosArgs(pedido)).slice(0, 40);
}

function assinarAdmin(texto) {
  return bytesParaHex(Utilities.computeHmacSha256Signature(sha256Hex(texto), propriedade('RAMA_PEPPER', '') + '|confirmacao-administrativa'));
}

/* "vence.base.completa". A base prende a operação, o comando, os argumentos,
   os segredos e a elevação; a completa, também o estado do alvo. Nada fica
   guardado: quem confere refaz a conta.

   O estado que se confere em partes ([{ que, de }]) leva ainda a marca curta de
   cada uma: só serve para dizer QUAL mudou. Quem decide é a completa. */
function assinaturaBase(pedido, ctx, vence) {
  return assinarAdmin([pedido.operacaoId, pedido.comando.id, textoDosArgs(pedido), JSON.stringify(pedido.segredos), ctx.chaveHash, vence].join('\n'));
}
function emitirConfirmacao(pedido, ctx, p) {
  var vence = Date.now() + ADMIN_CONFIRMACAO_MS;
  var base = assinaturaBase(pedido, ctx, vence);
  return [vence, base].concat(marcasDoEstado(base, p)).join('.');
}
function marcasDoEstado(base, p) {
  if (!p.partes) return [assinarAdmin(base + JSON.stringify(p.estado))];
  var cada = p.partes.map(function (x) { return assinarAdmin(base + JSON.stringify([x.que, x.de])); });
  return [assinarAdmin(base + cada.join('')), cada.map(function (m) { return m.slice(0, 8); }).join('-')];
}
/* Sem `agora` (o que preparar() diz neste instante), confere só a base e aceita
   vencida: é a repetição de uma operação já confirmada e começada. */
function conferirConfirmacao(bruta, pedido, ctx, agora) {
  var p = String(bruta || '').split('.');
  if (p.length < 3 || p.length > 4 || !iguaisEmTempoConstante(p[1], assinaturaBase(pedido, ctx, Number(p[0])))) {
    return falhaAdmin('confirmacao', 'Esta confirmação é de outro comando. Revise e confirme de novo.');
  }
  if (!agora) return { ok: true };
  if (Date.now() > Number(p[0])) return falhaAdmin('confirmacao', 'A confirmação venceu. Revise e confirme de novo.');
  var marcas = marcasDoEstado(p[1], agora);
  if (iguaisEmTempoConstante(p[2], marcas[0])) return { ok: true };
  if (!agora.partes) return falhaAdmin('confirmacao', 'O alvo mudou depois da confirmação. Revise e confirme de novo.');
  var antes = String(p[3] || '').split('-'), depois = marcas[1].split('-'), mudou = {};
  agora.partes.forEach(function (x, i) { if (antes[i] !== depois[i]) mudou[x.que] = x; });
  /* Uma campanha que entrou ou saiu já explica os nomes e a gente dela. */
  var dizer = Object.keys(mudou).filter(function (k) { return !mudou[mudou[k].porque]; });
  return falhaAdmin('confirmacao', 'Mudou depois da pergunta: ' + (juntarComE(dizer) || agora.oque || 'o que a conta tem') + '. Nada foi excluído' + (agora.oque ? '' : ', e a conta continua como estava') + '.', { revisar: true });
}
function juntarComE(l) { return l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0] || ''; }

function acaoAdminPreparar(corpo, ctx) {
  var pedido = lerPedidoAdmin(corpo);
  if (!pedido.ok) return pedido;
  var ja = acharPor(ABAS.ADMIN_OPERACOES, 'id', pedido.operacaoId);
  var h = alteracoesAdministrativas()[pedido.comando.id];
  var p;
  if (ja) {
    if (ja.estado !== 'iniciada') return { ok: true, jaExiste: true, dados: estadoDaOperacao(ja) };
    if (String(ja.marca) !== marcaDoPedido(pedido)) return operacaoDeOutroPedido();
  }
  if (ja && chegouAValer(h, pedido, lerJson(ja.planoJson, {}))) {
    p = { alvo: lerJson(ja.planoJson, {}).alvo || '', impacto: ['Esta operação tinha começado e parou no meio. Confirmar termina o que faltava, sem repetir o que já foi feito.'], estado: ['retomada'] };
  } else {
    p = h.preparar(ctx, pedido);
    if (!p.ok) return p;
    Object.assign(pedido.args, p.args || {});
  }
  return { ok: true, dados: {
    confirmacao: emitirConfirmacao(pedido, ctx, p),
    valeMs: ADMIN_CONFIRMACAO_MS,
    args: pedido.args,
    titulo: pedido.comando.resumo,
    alvo: p.alvo,
    impacto: p.impacto || [],
    palavra: p.palavra || 'sim',
    /* Sem botão: a palavra tem de ser digitada. */
    digitar: p.digitar || undefined,
  } };
}

function operacaoDeOutroPedido() {
  return falhaAdmin('operacao', 'Este identificador de operação já foi usado com outro comando ou outros argumentos. Nada foi feito.');
}

/* A operação já conhecida: o resultado guardado, ou null quando ela começou
   e não terminou (aí quem chamou a termina). */
function respostaRepetida(reg, pedido, corpo, ctx) {
  if (String(reg.marca) !== marcaDoPedido(pedido) || String(reg.comando) !== pedido.comando.id) return operacaoDeOutroPedido();
  /* Os segredos não ficam guardados: é a confirmação que prova que são os
     mesmos. */
  var mesma = conferirConfirmacao(corpo.confirmacao, pedido, ctx);
  if (!mesma.ok) return operacaoDeOutroPedido();
  if (reg.estado === 'iniciada') return null;
  return { ok: reg.estado !== 'recusada', erro: reg.estado === 'recusada' ? 'recusada' : undefined, repetida: true, dados: estadoDaOperacao(reg),
    mensagem: reg.estado === 'recusada' ? lerJson(reg.resultadoJson, {}).mensagem || 'Operação recusada.' : undefined };
}

/* A operação anotada pode ter morrido antes do efeito. Onde isso importa, o
   comando sabe dizer (`comecou`): a que não chegou a valer é conferida outra
   vez, como se fosse a primeira. */
function chegouAValer(h, pedido, plano) { return !h.comecou || h.comecou(pedido, plano); }

function acaoAdminExecutar(corpo, ctx) {
  var pedido = lerPedidoAdmin(corpo);
  if (!pedido.ok) return pedido;
  var h = alteracoesAdministrativas()[pedido.comando.id];

  var base = conferirConfirmacao(corpo.confirmacao, pedido, ctx);
  var conhecida = acharPor(ABAS.ADMIN_OPERACOES, 'id', pedido.operacaoId);
  if (conhecida) {
    var r0 = respostaRepetida(conhecida, pedido, corpo, ctx);
    if (r0) return r0;
  } else if (!base.ok) return base;

  /* O que é demorado e não depende do estado (derivar senha) fica fora da
     trava, que é do sistema inteiro. */
  var extra = h.antes ? h.antes(ctx, pedido) : { ok: true };
  if (!extra.ok) return extra;

  var resposta = comTrava(function () {
    if (!elevacaoContinua(ctx)) return falhaAdmin('admin_bloqueado', 'O console foi bloqueado antes de a operação começar. Nada foi feito.');

    var reg = acharPor(ABAS.ADMIN_OPERACOES, 'id', pedido.operacaoId);
    var agora = new Date().toISOString();
    var plano;
    if (reg) {
      var r1 = respostaRepetida(reg, pedido, corpo, ctx);
      if (r1) return r1;
      plano = lerJson(reg.planoJson, {});
    }
    if (!reg || !chegouAValer(h, pedido, plano)) {
      var p = h.preparar(ctx, pedido);
      if (!p.ok) return p;
      var vale = conferirConfirmacao(corpo.confirmacao, pedido, ctx, p);
      if (!vale.ok) return vale;
      plano = Object.assign({ alvo: p.alvo, antes: p.antes, depois: p.depois, em: agora }, p.plano || {});
      if (reg) atualizarLinha(ABAS.ADMIN_OPERACOES, reg._linha, Object.assign(reg, { atualizadoEm: agora, planoJson: JSON.stringify(plano) }));
      else inserir(ABAS.ADMIN_OPERACOES, {
        id: pedido.operacaoId, userId: ctx.userId, comando: pedido.comando.id, estado: 'iniciada', marca: marcaDoPedido(pedido),
        criadoEm: agora, atualizadoEm: agora, planoJson: JSON.stringify(plano), progressoJson: '', resultadoJson: '',
      });
      /* A intenção chega à planilha antes do efeito: é o que permite
         reconhecer e terminar uma execução que morreu no meio. */
      SpreadsheetApp.flush();
    }

    var feito = h.aplicar(ctx, pedido, plano, extra);
    reg = acharPor(ABAS.ADMIN_OPERACOES, 'id', pedido.operacaoId);
    reg.atualizadoEm = new Date().toISOString();
    reg.estado = !feito.ok ? 'recusada' : feito.rotina ? 'em_andamento' : 'concluida';
    if (feito.rotina) reg.progressoJson = JSON.stringify(Object.assign({ passo: 0, feitos: 0, cursor: '', notas: {}, ate: 0, dono: '' }, feito.rotina));
    reg.resultadoJson = JSON.stringify({ linhas: feito.linhas || [], mensagem: feito.mensagem || '' });
    atualizarLinha(ABAS.ADMIN_OPERACOES, reg._linha, reg);
    auditarAdmin(ctx, pedido.comando.id, plano.alvo, pedido.operacaoId, !feito.ok ? 'recusada: ' + feito.mensagem : feito.rotina ? 'iniciada' : 'concluída',
      plano.antes !== undefined || plano.depois !== undefined ? { antes: plano.antes, depois: plano.depois } : {});

    if (!feito.ok) return falhaAdmin('recusada', feito.mensagem);
    return { ok: true, dados: estadoDaOperacao(reg), mudou: feito.mudou || '', bloqueou: feito.bloqueou || undefined, encerrouSessao: feito.encerrouSessao || undefined };
  });
  return resposta;
}

/* Como a operação está: serve para repetir, consultar e retomar. */
function estadoDaOperacao(reg) {
  var r = lerJson(reg.resultadoJson, {});
  var p = lerJson(reg.progressoJson, null);
  return {
    operacaoId: String(reg.id),
    comando: String(reg.comando),
    estado: String(reg.estado),
    linhas: r.linhas && r.linhas.length ? r.linhas : r.mensagem ? [linhaAdmin(r.mensagem, 'erro')] : [],
    rotina: p ? { nome: nomeDaRotina(reg), passo: Number(p.passo) || 0, feitos: Math.min(Number(p.feitos) || 0, Number(p.total) || 0), total: Number(p.total) || 0, ocupada: Number(p.ate) > Date.now() } : null,
  };
}
var ADMIN_ESTADOS = { iniciada: 'começou e não terminou', em_andamento: 'em andamento', interrompida: 'interrompida', concluida: 'concluída', recusada: 'recusada' };
function linhaDaOperacao(reg) {
  var c = RAMAAdminComandos.porId(reg.comando);
  return linhaAdmin(reg.criadoEm + ' · ' + (c ? c.nome : reg.comando) + ' · ' + (ADMIN_ESTADOS[reg.estado] || reg.estado) + ' · ' + String(reg.id).slice(0, 11),
    reg.estado === 'iniciada' || reg.estado === 'interrompida' ? 'aviso' : '', '/operacao ver ' + String(reg.id).slice(0, 11));
}

/* Para quem perdeu a resposta: o que o servidor sabe da operação. `null`
   quer dizer que ela nunca começou. */
function acaoAdminOperacao(corpo, ctx) {
  var reg = acharPor(ABAS.ADMIN_OPERACOES, 'id', String(corpo.operacaoId || ''));
  return { ok: true, dados: reg ? estadoDaOperacao(reg) : null };
}

/* =====================================================================
   AS ALTERAÇÕES
   ---------------------------------------------------------------------
     preparar  resolve o alvo e descreve o impacto. `estado` é o que precisa
               continuar igual até a execução; `plano`, o que a execução vai
               usar e fica gravado antes do efeito. Não grava nada
     antes     opcional, fora da trava: o que demora
               (ou `partes`, quando a resposta tem de dizer o que mudou)
     comecou   opcional: esta operação, anotada antes, já fez efeito?
     aplicar   dentro da trava. Rodar de novo com o mesmo plano chega ao
               mesmo lugar, sem fazer duas vezes
   ===================================================================== */

function contaDoPedido(pedido) {
  var r = resolverConta(pedido.args.conta);
  if (r.ok) { r.args = { conta: String(r.conta.id) }; r.alvo = 'conta ' + rotuloDaConta(r.conta); }
  return r;
}
function sessoesAbertasDe(userId) {
  return lerTudo(ABAS.SESSOES).filter(function (s) { return String(s.userId) === String(userId) && ativoAdmin(s.ativo); }).length;
}
/* A conta confirmada, lida agora; `fn` grava nela. */
function naContaDoPedido(pedido, fn) {
  var u = acharPor(ABAS.USUARIOS, 'id', pedido.args.conta);
  return u ? fn(u) : falhaAdmin('alvo', 'A conta não está mais na planilha.');
}
function gravarConta(u) {
  u.atualizadoEm = new Date().toISOString();
  atualizarLinha(ABAS.USUARIOS, u._linha, u);
}
/* A planilha antes da época: ver encerrarSessoesDe(). Vale na hora para quem
   está com o site aberto, e não em alguns minutos. */
function valerJa() {
  SpreadsheetApp.flush();
  avancarEpoca();
  esquecerContas();
}
/* Troca um texto da conta e lê de volta: a planilha guarda "jan-2" como data e
   "1e5" como outro número. Se não volta igual, fica o que havia. */
function trocarNaConta(pedido, coluna, valor, dizer) {
  return naContaDoPedido(pedido, function (u) {
    var antes = u[coluna];
    u[coluna] = valor;
    gravarConta(u);
    var lida = acharPor(ABAS.USUARIOS, 'id', pedido.args.conta);
    if (!lida || String(lida[coluna]) !== valor) {
      u[coluna] = antes;
      gravarConta(u);
      return falhaAdmin('alvo', 'A planilha não guarda “' + valor + '” como texto. Escolha outro.');
    }
    valerJa();
    return { ok: true, mudou: 'conta', linhas: [dizer(lida)] };
  });
}
function loginOcupado(login, contaId) {
  var outra = acharPor(ABAS.USUARIOS, 'usuario', login);
  if (!outra || String(outra.id) === String(contaId)) return null;
  return falhaAdmin('alvo', 'Já existe outra conta com o login “' + login + '”.', { linhas: [linhaAdmin('/conta ver ' + login, 'fraco', '/conta ver ' + login)] });
}
function codigoDoPedido(pedido) {
  var r = resolverCodigo(pedido.args.codigo);
  if (r.ok) { r.args = { codigo: String(r.codigo.id) }; r.alvo = 'código ' + rotuloDoCodigoAdmin(r.codigo); r.estado = [r.codigo.id, String(r.codigo.ativo), r.codigo.recompensasJson, r.codigo.nota]; }
  return r;
}
function gravarCodigo(pedido, mudar) {
  var c = acharPor(ABAS.CODIGOS_RESGATE, 'id', pedido.args.codigo);
  if (!c) return falhaAdmin('alvo', 'O código não está mais na planilha.');
  mudar(c);
  c.atualizadoEm = new Date().toISOString();
  atualizarLinha(ABAS.CODIGOS_RESGATE, c._linha, c);
  return { ok: true, mudou: 'codigo' };
}
var AVISO_DA_PROPRIA_SESSAO = 'É a sua conta: a sua sessão termina agora, o console bloqueia e você precisa entrar de novo.';

/* A conta administrada é a de quem administra: cair fora dela também
   encerra as elevações. */
function fecharSePropria(ctx, conta) {
  if (String(conta.id) !== ctx.userId) return {};
  apagarPropriedade(PROP_ADMIN_ELEVACOES);
  return { encerrouSessao: true };
}

/* Quantos ids cabem no plano de uma limpeza: 39 letras cada, numa célula. */
var MAX_IDS_POR_LIMPEZA = 900;

/* A mesma rotina, ainda por terminar: a recusa que manda continuá-la, ou null. */
function jaAberta(id) {
  var aberta = rotinasAbertas().filter(function (r) { return String(r.comando) === id; })[0];
  return aberta ? continuarARotina(aberta, 'Esta rotina já está ' + (aberta.estado === 'interrompida' ? 'interrompida no meio' : 'em andamento') + '. Continue a mesma:') : null;
}
function alteracaoDeRotina(id) {
  return {
    preparar: function () {
      var aberta = jaAberta(id);
      if (aberta) return aberta;
      var c = rotinasAdministrativas()[id].contar();
      if (c.ok === false) return c;
      if (!c.total) return falhaAdmin('nada_a_fazer', 'Não há nada a fazer: está tudo em dia.');
      return { ok: true, alvo: RAMAAdminComandos.porId(id).nome, estado: [id], plano: { total: c.total },
        impacto: [plural(c.total, c.um, c.varios) + ', em lotes curtos.', RAMAAdminComandos.porId(id).impacto, 'Interromper não desfaz os lotes já concluídos.'] };
    },
    aplicar: function (ctx, pedido, plano) { return { ok: true, rotina: { total: plano.total } }; },
  };
}

function alteracoesAdministrativas() {
  var mapa = {
    'painel.senha': {
      preparar: function (ctx) {
        return { ok: true, alvo: 'senha administrativa', estado: [ctx.config.credencial.versao],
          impacto: ['O console bloqueia em todos os aparelhos e passa a pedir a senha nova.', 'A senha da sua conta não muda.'] };
      },
      antes: function (ctx, pedido) {
        var vez = reservarTentativaAdmin();
        if (!vez.ok) return vez;
        if (!conferirSenhaAdministrativa(ctx.config, pedido.segredos.atual)) {
          auditarAdmin(ctx, 'painel.senha', 'senha administrativa', pedido.operacaoId, 'senha atual recusada');
          return falhaAdmin('admin_senha', 'A senha administrativa atual não confere. Nada mudou.');
        }
        apagarPropriedade(PROP_ADMIN_FREIO);
        var problema = problemaDaSenhaAdministrativa(pedido.segredos.nova, ctx.conta);
        return problema ? falhaAdmin('argumentos', problema) : { ok: true, nova: credencialAdministrativa(pedido.segredos.nova) };
      },
      aplicar: function (ctx, pedido, plano, extra) {
        definirPropriedade(PROP_ADMIN_CREDENCIAL, JSON.stringify(extra.nova));
        apagarPropriedade(PROP_ADMIN_ELEVACOES);
        return { ok: true, bloqueou: true, linhas: [linhaAdmin('Senha administrativa trocada. O console bloqueou: entre com a nova.', 'sucesso')] };
      },
    },

    'conta.criar': {
      preparar: function (ctx, pedido) {
        if (acharPor(ABAS.USUARIOS, 'usuario', pedido.args.login)) return falhaAdmin('alvo', 'Já existe uma conta com o login “' + pedido.args.login + '”.', { linhas: [linhaAdmin('/conta ver ' + pedido.args.login, 'fraco', '/conta ver ' + pedido.args.login)] });
        return { ok: true, alvo: 'conta ' + pedido.args.login + ' (' + pedido.args.nome + ')', estado: [pedido.args.login], plano: { id: novoId() },
          impacto: ['A conta já nasce ativa, com a senha inicial que você digitou.'] };
      },
      antes: function (ctx, pedido) { return { ok: true, credencial: credencialNova(pedido.segredos.senha) }; },
      aplicar: function (ctx, pedido, plano, extra) {
        var feita = acharPor(ABAS.USUARIOS, 'id', plano.id);
        if (!feita) {
          if (acharPor(ABAS.USUARIOS, 'usuario', pedido.args.login)) return falhaAdmin('alvo', 'Outra conta ficou com esse login.');
          inserirConta(plano.id, pedido.args.login, pedido.args.nome, extra.credencial);
          /* A planilha pode ler um login como data ou número ("jan-2"): se
             não volta igual, ninguém conseguiria entrar com ele. */
          if (!acharPor(ABAS.USUARIOS, 'usuario', pedido.args.login)) {
            [[ABAS.USUARIOS, 'id'], [ABAS.PERFIS, 'userId']].forEach(function (d) { var l = acharPor(d[0], d[1], plano.id); if (l) apagarLinha(d[0], l._linha); });
            return falhaAdmin('alvo', 'A planilha não guarda esse login como texto. Escolha outro.');
          }
        } else if (!acharPor(ABAS.PERFIS, 'userId', plano.id)) {
          inserir(ABAS.PERFIS, { userId: plano.id, avatar: '', preferenciasJson: '{}', atualizadoEm: new Date().toISOString() });
        }
        esquecerContas();
        return { ok: true, mudou: 'conta', linhas: [linhaAdmin('Conta ' + pedido.args.login + ' criada.', 'sucesso', '/conta ver ' + pedido.args.login)] };
      },
    },
    'conta.nome': {
      preparar: function (ctx, pedido) {
        var r = contaDoPedido(pedido);
        if (!r.ok) return r;
        var nome = String(r.conta.nome || '');
        if (nome === pedido.args.nome) return falhaAdmin('alvo', 'A conta ' + r.conta.usuario + ' já aparece como “' + nome + '”.');
        return { ok: true, args: r.args, alvo: r.alvo, estado: [r.conta.id, nome], antes: nome, depois: pedido.args.nome,
          impacto: ['As outras pessoas passam a ver “' + pedido.args.nome + '”' + (nome ? ' em vez de “' + nome + '”' : '') + '.', 'O login (' + r.conta.usuario + ') e a senha não mudam. A pessoa pode trocar o nome de novo no perfil dela.'] };
      },
      aplicar: function (ctx, pedido) {
        return trocarNaConta(pedido, 'nome', pedido.args.nome, function (u) { return linhaAdmin('A conta ' + u.usuario + ' agora aparece como “' + u.nome + '”.', 'sucesso', '/conta ver ' + u.usuario); });
      },
    },
    'conta.login': {
      preparar: function (ctx, pedido) {
        var r = contaDoPedido(pedido);
        if (!r.ok) return r;
        var ocupado = loginOcupado(pedido.args.login, r.conta.id);
        if (ocupado) return ocupado;
        if (String(r.conta.usuario) === pedido.args.login) return falhaAdmin('alvo', 'O login dessa conta já é “' + pedido.args.login + '”.');
        return { ok: true, args: r.args, alvo: r.alvo, estado: [r.conta.id, r.conta.usuario], antes: String(r.conta.usuario), depois: pedido.args.login,
          impacto: ['O login “' + r.conta.usuario + '” deixa de valer: a pessoa passa a entrar com “' + pedido.args.login + '”. Avise-a.', 'A senha, as sessões abertas e o nome de exibição' + (r.conta.nome ? ' (' + r.conta.nome + ')' : '') + ' continuam os mesmos.'] };
      },
      aplicar: function (ctx, pedido, plano) {
        var ocupado = loginOcupado(pedido.args.login, pedido.args.conta);
        if (ocupado) return ocupado;
        var r = trocarNaConta(pedido, 'usuario', pedido.args.login, function (u) { return linhaAdmin('O login agora é ' + u.usuario + '. A senha não mudou.', 'sucesso', '/conta ver ' + u.usuario); });
        if (r.ok) limparFalhas(String(plano.antes));
        return r;
      },
    },
    'conta.limpar-foto': {
      preparar: function (ctx, pedido) {
        var r = contaDoPedido(pedido);
        if (!r.ok) return r;
        var perfil = acharPor(ABAS.PERFIS, 'userId', r.conta.id);
        if (!perfil || !perfil.avatar) return falhaAdmin('alvo', 'A conta ' + r.conta.usuario + ' não tem foto de perfil.');
        return { ok: true, args: r.args, alvo: r.alvo, estado: [r.conta.id, String(perfil.atualizadoEm)], antes: 'com foto', depois: 'sem foto',
          impacto: ['A foto some do perfil e das campanhas, para todo mundo. A pessoa pode pôr outra quando quiser.'] };
      },
      aplicar: function (ctx, pedido) {
        return naContaDoPedido(pedido, function (u) {
          var perfil = acharPor(ABAS.PERFIS, 'userId', u.id);
          if (perfil && perfil.avatar) {
            aplicarImagem(ABAS.PERFIS, perfil, 'avatar', '');
            perfil.atualizadoEm = new Date().toISOString();
            atualizarLinha(ABAS.PERFIS, perfil._linha, perfil);
          }
          return { ok: true, linhas: [linhaAdmin('Foto de perfil de ' + u.usuario + ' retirada.', 'sucesso')] };
        });
      },
    },
    'conta.bloquear': {
      preparar: function (ctx, pedido) {
        var r = contaDoPedido(pedido);
        if (!r.ok) return r;
        if (String(r.conta.id) === ctx.userId) return falhaAdmin('alvo', 'A conta administrativa não pode ser bloqueada por aqui.');
        if (!ativoAdmin(r.conta.ativo)) return falhaAdmin('alvo', 'A conta ' + r.conta.usuario + ' já está bloqueada.');
        return { ok: true, args: r.args, alvo: r.alvo, estado: [r.conta.id, String(r.conta.ativo)], antes: 'ativa', depois: 'bloqueada',
          impacto: ['A pessoa sai agora de ' + plural(sessoesAbertasDe(r.conta.id), 'sessão aberta', 'sessões abertas') + ' e não entra mais até ser desbloqueada.', 'Fichas, campanhas e skins continuam guardadas.'] };
      },
      aplicar: function (ctx, pedido) {
        return naContaDoPedido(pedido, function (u) {
          u.ativo = 'false';
          gravarConta(u);
          encerrarSessoesDe(u.id);
          return { ok: true, mudou: 'conta', linhas: [linhaAdmin('Conta ' + u.usuario + ' bloqueada e desconectada.', 'sucesso', '/conta desbloquear ' + u.usuario)] };
        });
      },
    },
    'conta.desbloquear': {
      preparar: function (ctx, pedido) {
        var r = contaDoPedido(pedido);
        if (!r.ok) return r;
        var saindo = exclusaoAberta(r.conta.id);
        if (saindo) return continuarARotina(saindo, 'A exclusão desta conta começou e não terminou: ela não volta mais. Para terminar:');
        if (ativoAdmin(r.conta.ativo)) return falhaAdmin('alvo', 'A conta ' + r.conta.usuario + ' não está bloqueada. Se a pessoa não entra por errar a senha, use /conta liberar.', { linhas: [linhaAdmin('/conta liberar ' + r.conta.usuario, 'fraco', '/conta liberar ' + r.conta.usuario)] });
        return { ok: true, args: r.args, alvo: r.alvo, estado: [r.conta.id, String(r.conta.ativo)], antes: 'bloqueada', depois: 'ativa',
          impacto: ['A pessoa volta a poder entrar com a senha que já tinha.', 'As sessões antigas continuam encerradas.'] };
      },
      aplicar: function (ctx, pedido) {
        return naContaDoPedido(pedido, function (u) {
          /* Antes de ativar: uma conta bloqueada à mão na planilha ainda pode
             ter sessões em aberto, e elas não podem voltar junto. */
          encerrarSessoesDe(u.id);
          u.ativo = 'true';
          gravarConta(u);
          esquecerContas();
          return { ok: true, mudou: 'conta', linhas: [linhaAdmin('Conta ' + u.usuario + ' desbloqueada. A pessoa precisa fazer login.', 'sucesso')] };
        });
      },
    },
    'conta.senha': {
      preparar: function (ctx, pedido) {
        var r = contaDoPedido(pedido);
        if (!r.ok) return r;
        var propria = String(r.conta.id) === ctx.userId;
        return { ok: true, args: r.args, alvo: r.alvo, estado: [r.conta.id, r.conta.atualizadoEm],
          impacto: ['A senha atual deixa de valer e ' + plural(sessoesAbertasDe(r.conta.id), 'sessão aberta é encerrada', 'sessões abertas são encerradas') + '.'].concat(propria ? [AVISO_DA_PROPRIA_SESSAO] : []) };
      },
      antes: function (ctx, pedido) {
        if (pedido.args.conta === ctx.userId && conferirSenhaAdministrativa(ctx.config, pedido.segredos.senha)) return falhaAdmin('argumentos', 'A senha da conta tem de ser diferente da senha administrativa.');
        return { ok: true, credencial: credencialNova(pedido.segredos.senha) };
      },
      aplicar: function (ctx, pedido, plano, extra) {
        return naContaDoPedido(pedido, function (u) {
          Object.assign(u, extra.credencial);
          gravarConta(u);
          encerrarSessoesDe(u.id);
          return Object.assign({ ok: true, mudou: 'conta', linhas: [linhaAdmin('Senha de ' + u.usuario + ' trocada e sessões encerradas.', 'sucesso')] }, fecharSePropria(ctx, u));
        });
      },
    },
    'conta.desconectar': {
      preparar: function (ctx, pedido) {
        var r = contaDoPedido(pedido);
        if (!r.ok) return r;
        var n = sessoesAbertasDe(r.conta.id);
        if (!n) return falhaAdmin('alvo', 'A conta ' + r.conta.usuario + ' não tem sessões abertas.');
        return { ok: true, args: r.args, alvo: r.alvo, estado: [r.conta.id], antes: plural(n, 'sessão aberta', 'sessões abertas'), depois: 'nenhuma sessão aberta',
          impacto: [plural(n, 'sessão é encerrada', 'sessões são encerradas') + ' agora. A senha continua a mesma.'].concat(String(r.conta.id) === ctx.userId ? [AVISO_DA_PROPRIA_SESSAO] : []) };
      },
      aplicar: function (ctx, pedido) {
        return naContaDoPedido(pedido, function (u) {
          encerrarSessoesDe(u.id);
          return Object.assign({ ok: true, linhas: [linhaAdmin('Sessões de ' + u.usuario + ' encerradas.', 'sucesso')] }, fecharSePropria(ctx, u));
        });
      },
    },
    'conta.liberar': {
      preparar: function (ctx, pedido) {
        var r = contaDoPedido(pedido);
        if (!r.ok) return r;
        return { ok: true, args: r.args, alvo: r.alvo, estado: [r.conta.id],
          impacto: [conferirBloqueio(String(r.conta.usuario)).bloqueado ? 'A pessoa pode tentar entrar de novo agora.' : 'A conta não está em espera; a contagem de erros recentes volta a zero.'] };
      },
      aplicar: function (ctx, pedido) {
        return naContaDoPedido(pedido, function (u) {
          limparFalhas(String(u.usuario));
          return { ok: true, linhas: [linhaAdmin('Tentativas de login de ' + u.usuario + ' liberadas.', 'sucesso')].concat(ativoAdmin(u.ativo) ? [] : [linhaAdmin('A conta continua bloqueada pela administração.', 'aviso', '/conta desbloquear ' + u.usuario)]) };
        });
      },
    },
    /* Confirmar bloqueia a conta; o resto é a rotina (EXCLUIR UMA CONTA). */
    'conta.excluir': {
      preparar: function (ctx, pedido) {
        var r = contaDoPedido(pedido);
        if (!r.ok) return r;
        if (String(r.conta.id) === ctx.userId) return falhaAdmin('alvo', 'A conta administrativa não pode ser excluída por aqui.');
        var aberta = exclusaoAberta(r.conta.id);
        if (aberta) return continuarARotina(aberta, 'A exclusão desta conta já começou. Continue a mesma:');
        var tem = possesDaConta(r.conta.id);
        return { ok: true, args: r.args, alvo: r.alvo, palavra: semAcentoAdmin(r.conta.usuario) || 'excluir', digitar: true,
          partes: partesDaExclusao(r.conta, tem),
          antes: textoDasPosses(tem) || 'sem fichas, campanhas ou Homebrew', depois: 'excluída',
          plano: { saem: { 'fichas excluídas': tem.fichas.length, 'campanhas excluídas': tem.campanhas.length, 'criações de Homebrew excluídas': tem.criacoes.length, 'pacotes excluídos': tem.pacotes.length } },
          impacto: impactoDaExclusao(r.conta, tem) };
      },
      /* O bloqueio leva a hora do plano: é por ela que se sabe que foi esta
         operação que o fez. Daqui em diante, terminar não depende de a conta
         continuar igual. */
      comecou: function (pedido, plano) {
        var u = acharPor(ABAS.USUARIOS, 'id', pedido.args.conta);
        return !!u && !!plano.em && !ativoAdmin(u.ativo) && String(u.atualizadoEm) === plano.em;
      },
      aplicar: function (ctx, pedido, plano) {
        return naContaDoPedido(pedido, function (u) {
          u.ativo = 'false';
          u.atualizadoEm = plano.em;
          atualizarLinha(ABAS.USUARIOS, u._linha, u);
          encerrarSessoesDe(u.id);
          return { ok: true, mudou: 'conta', linhas: [linhaAdmin('Conta ' + u.usuario + ' bloqueada e desconectada. Excluindo o que é dela.')],
            rotina: { conta: String(u.id), alvo: String(u.usuario), cursor: Date.now(), saem: plano.saem, total: Object.keys(plano.saem).reduce(function (n, k) { return n + plano.saem[k]; }, 1) } };
        });
      },
    },

    'codigo.criar': {
      preparar: function (ctx, pedido) {
        var normal = RAMATemasDados.normalizarCodigo(pedido.segredos.codigo);
        var existente = acharPor(ABAS.CODIGOS_RESGATE, 'codigoHash', hashDoCodigo(normal));
        if (existente) {
          var id = idCurto(existente.id);
          return falhaAdmin('codigo_existe', 'Esse código já existe e continua como estava: ' + rotuloDoCodigoAdmin(existente) + ', ' + (ativoAdmin(existente.ativo) ? 'ativo' : 'desativado') + ', com ' + nomesDasSkins(skinsDoCodigo(existente)) + '.',
            { linhas: [linhaAdmin('/codigo recompensas ' + id + ' ' + pedido.args.skins, 'fraco', '/codigo recompensas ' + id + ' ' + pedido.args.skins)].concat(ativoAdmin(existente.ativo) ? [] : [linhaAdmin('/codigo reativar ' + id, 'fraco', '/codigo reativar ' + id)]) });
        }
        return { ok: true, alvo: 'código ' + rotuloDoCodigo(normal), estado: ['novo'], plano: { id: novoId() }, antes: '', depois: nomesDasSkins(pedido.args.skins.split(',')),
          impacto: ['Cada conta que resgatar recebe: ' + nomesDasSkins(pedido.args.skins.split(',')) + '.', 'Na planilha fica só o rótulo e uma marca: o código não pode ser lido depois.'] };
      },
      aplicar: function (ctx, pedido, plano) {
        var normal = RAMATemasDados.normalizarCodigo(pedido.segredos.codigo), hash = hashDoCodigo(normal), agora = new Date().toISOString();
        var existente = acharPor(ABAS.CODIGOS_RESGATE, 'codigoHash', hash);
        if (existente && String(existente.id) !== plano.id) return falhaAdmin('codigo_existe', 'Esse código acabou de ser criado por outra operação. Nada mudou nele.');
        if (!existente) {
          inserir(ABAS.CODIGOS_RESGATE, { id: plano.id, codigoHash: hash, rotulo: rotuloDoCodigo(normal), recompensasJson: JSON.stringify(pedido.args.skins.split(',')),
            ativo: true, criadoEm: agora, atualizadoEm: agora, nota: pedido.args.nota || '' });
        }
        return { ok: true, mudou: 'codigo', linhas: [linhaAdmin('Código ' + rotuloDoCodigo(normal) + ' criado, com o identificador #' + idCurto(plano.id) + '.', 'sucesso', '/codigo ver ' + idCurto(plano.id))] };
      },
    },
    'codigo.recompensas': {
      preparar: function (ctx, pedido) {
        var r = codigoDoPedido(pedido);
        if (!r.ok) return r;
        var antes = nomesDasSkins(skinsDoCodigo(r.codigo)), depois = nomesDasSkins(pedido.args.skins.split(','));
        if (skinsDoCodigo(r.codigo).join(',') === pedido.args.skins) return falhaAdmin('alvo', 'O código já dá exatamente essas skins.');
        return { ok: true, args: r.args, alvo: r.alvo, estado: r.estado, antes: antes, depois: depois,
          impacto: ['De: ' + antes + '. Para: ' + depois + '.', 'Vale para os próximos resgates: ' + plural(contarResgates()[String(r.codigo.id)] || 0, 'conta que já resgatou não muda', 'contas que já resgataram não mudam') + '.'] };
      },
      aplicar: function (ctx, pedido, plano) {
        var r = gravarCodigo(pedido, function (c) { c.recompensasJson = JSON.stringify(pedido.args.skins.split(',')); });
        if (r.ok) r.linhas = [linhaAdmin('Recompensas trocadas: ' + plano.depois + '.', 'sucesso')];
        return r;
      },
    },
    'codigo.observacao': {
      preparar: function (ctx, pedido) {
        var r = codigoDoPedido(pedido);
        return r.ok ? { ok: true, args: r.args, alvo: r.alvo, estado: r.estado, antes: String(r.codigo.nota || ''), depois: pedido.args.nota, impacto: ['De: ' + (r.codigo.nota || 'sem observação') + '. Para: ' + pedido.args.nota + '.'] } : r;
      },
      aplicar: function (ctx, pedido) {
        var r = gravarCodigo(pedido, function (c) { c.nota = pedido.args.nota; });
        if (r.ok) r.linhas = [linhaAdmin('Observação trocada.', 'sucesso')];
        return r;
      },
    },
    'codigo.desativar': alteracaoDeSituacao(false),
    'codigo.reativar': alteracaoDeSituacao(true),

    'skin.acesso': {
      preparar: function (ctx, pedido) {
        var t = RAMATemasDados.tema(pedido.args.skin), acessos = acessosDasSkins(), quer = pedido.args.acesso;
        var efetivo = RAMATemasDados.acessoDe(t.id, acessos), fica = quer === 'padrao' ? t.acesso : quer;
        if (quer === 'padrao' ? !acessos[t.id] : acessos[t.id] === quer || (!acessos[t.id] && efetivo === quer)) return falhaAdmin('alvo', t.nome + ' já está assim: ' + (efetivo === 'publico' ? 'pública' : 'privada') + '.');
        var contas = {};
        lerTudo(ABAS.DESBLOQUEIOS).forEach(function (d) { if (String(d.recompensaId) === t.id) contas[String(d.userId)] = true; });
        var n = Object.keys(contas).length;
        return { ok: true, alvo: 'skin ' + t.nome, estado: [t.id, acessos[t.id] || '', t.acesso], antes: efetivo, depois: fica,
          impacto: fica === efetivo ? ['O acesso continua ' + (efetivo === 'publico' ? 'público' : 'privado') + '; só deixa de ser uma configuração daqui.']
            : fica === 'publico' ? ['Toda conta passa a poder usar, sem código. Nenhum desbloqueio é criado.']
              : [plural(n, 'conta que desbloqueou continua', 'contas que desbloquearam continuam') + ' com a skin.', 'Quem usava só por ela ser pública deixa de poder escolhê-la e de usá-la em novas rolagens.', 'Rolagens antigas mantêm a aparência.'] };
      },
      aplicar: function (ctx, pedido, plano) {
        relerPropriedades();
        var acessos = acessosDasSkins(), id = pedido.args.skin;
        if (pedido.args.acesso === 'padrao') delete acessos[id]; else acessos[id] = pedido.args.acesso;
        definirPropriedade(PROPRIEDADE_ACESSO_DAS_SKINS, JSON.stringify(acessos));
        return { ok: true, linhas: [linhaAdmin('A ' + plano.alvo + ' agora é ' + (plano.depois === 'publico' ? 'pública' : 'privada') + '.', 'sucesso', '/skin ver ' + id)] };
      },
    },

    'ficha.restaurar': {
      preparar: function (ctx, pedido) {
        var r = resolverFicha(pedido.args.ficha);
        if (!r.ok) return r;
        var registro = acharPor(ABAS.PERSONAGENS, 'id', r.ficha.id);
        var g = geracoesParaRestaurar(registro);
        var desfazer = pedido.args.modo === 'desfazer';
        if (g.atual && g.atual.ok && !desfazer) {
          return falhaAdmin('ativa_confere', 'A geração atual desta ficha está íntegra: não há o que recuperar. Para voltar a última gravação mesmo assim, use “desfazer”.',
            { linhas: [linhaAdmin('/ficha restaurar ' + registro.id + ' desfazer', 'fraco', '/ficha restaurar ' + registro.id + ' desfazer')] });
        }
        if (!g.ok) return falhaAdmin('alvo', 'Não dá para restaurar: ' + g.texto + '.');
        var integra = g.atual.ok;
        return { ok: true, args: { ficha: String(registro.id) }, alvo: 'ficha ' + rotuloDaFicha(registro, nomeDeUsuarioPorId()) + ' · ' + registro.id,
          estado: [registro.id, Number(registro.rev) || 0, g.m.geracao, g.anterior.geracao, integra], palavra: integra ? 'desfazer' : 'sim', plano: { rev: Number(registro.rev) || 0 },
          antes: 'rev ' + (Number(registro.rev) || 0), depois: 'conteúdo da rev ' + (Number(g.anterior.rev) || 0),
          impacto: [
            integra ? 'DESFAZER a última gravação, que está íntegra (rev ' + (Number(g.m.rev) || 0) + ', de ' + (g.m.gravadoEm || '?') + ').' : 'RECUPERAR uma ficha que não se monta (rev ' + (Number(g.m.rev) || 0) + ', de ' + (g.m.gravadoEm || '?') + ').',
            'Volta o conteúdo da rev ' + (Number(g.anterior.rev) || 0) + ', de ' + (g.anterior.gravadoEm || '?') + '.',
            'A revisão sobe para ' + ((Number(registro.rev) || 0) + 1) + '. Quem estiver com a ficha aberta recebe o aviso de conflito ao salvar.',
            'A geração que sai de cena continua guardada como a anterior. O histórico protegido da ficha não perde registros.',
          ] };
      },
      aplicar: function (ctx, pedido, plano) {
        var registro = acharPor(ABAS.PERSONAGENS, 'id', pedido.args.ficha);
        if (!registro) return falhaAdmin('alvo', 'A ficha não existe mais.');
        /* Já restaurada por esta mesma operação (a execução morreu depois do
           efeito): trocar de novo voltaria a geração que saiu. */
        if (!operacaoJaAplicada(registro, pedido.operacaoId)) {
          if ((Number(registro.rev) || 0) !== plano.rev) return falhaAdmin('alvo', 'A ficha recebeu outra gravação depois da confirmação. Confira com /ficha diagnosticar antes de tentar de novo.');
          var r = restaurarGeracaoDoRegistro(registro, { forcar: pedido.args.modo === 'desfazer', operacao: pedido.operacaoId });
          if (!r.ok) return falhaAdmin('alvo', 'Não foi restaurada: ' + r.texto + '.');
        }
        return { ok: true, linhas: [linhaAdmin('Ficha ' + registro.nome + ' restaurada. Revisão ' + registro.rev + '.', 'sucesso', '/ficha diagnosticar ' + registro.id)] };
      },
    },

    /* A pessoa confirma os ids que não existem, e só o que os cita sai. */
    'manutencao.limpar-campanhas': {
      preparar: function () {
        var aberta = jaAberta('manutencao.limpar-campanhas');
        if (aberta) return aberta;
        var s = sobrasDasCampanhas(), faltam = {}, quantos = 0, total = 0, ficam = {}, conta = [], partes = [];
        abasDaCampanha().forEach(function (d) {
          var sobram = (s.abas[d.nome] || []).filter(function (x) {
            var ja = faltam[x.falta] = faltam[x.falta] || [];
            if (ja.indexOf(x.id) >= 0) return true;
            if (quantos >= MAX_IDS_POR_LIMPEZA) { ficam[x.falta + x.id] = true; return false; }
            quantos++;
            return ja.push(x.id);
          });
          total += sobram.length;
          partes.push({ que: d.nome, de: [sobram.length], porque: 'as campanhas e os registros que não existem mais' });
          if (sobram.length) conta.push(d.nome + ' ' + sobram.length);
        });
        var vagas = Object.keys(s.vagas).reduce(function (n, k) { return n + s.vagas[k].length; }, 0);
        if (!total && !s.saindo.length && !vagas) return falhaAdmin('nada_a_fazer', 'Não há nada a fazer: nada sobrou de campanhas excluídas.');
        partes.push({ que: 'as campanhas e os registros que não existem mais', de: Object.keys(faltam).sort().map(function (k) { return [k, faltam[k].slice().sort()]; }) });
        return { ok: true, alvo: 'sobras de campanhas excluídas', oque: 'o que sobrou', partes: partes, plano: { faltam: faltam, total: total + s.saindo.length + vagas },
          impacto: [
            total ? 'Sai de vez o que era de ' + plural(quantos, 'campanha ou registro que não existe mais', 'campanhas ou registros que não existem mais') + ': ' + conta.join(' · ') + '.' : '',
            s.abas[ABAS.PERSONAGENS.nome] ? 'As fichas continuam inteiras: só deixam de dizer que estão numa campanha que não existe.' : '',
            s.saindo.length ? 'Termina ' + plural(s.saindo.length, 'exclusão que tinha parado', 'exclusões que tinham parado') + ', pedida' + (s.saindo.length === 1 ? '' : 's') + ' por quem criou a campanha.' : '',
            vagas ? 'Tira ' + plural(vagas, 'linha vaga', 'linhas vagas') + ', que não ' + (vagas === 1 ? 'guarda' : 'guardam') + ' nada.' : '',
            Object.keys(ficam).length ? 'É muita coisa para uma vez: o que era de mais ' + Object.keys(ficam).length + ' fica para a próxima. Rode de novo quando terminar.' : '',
            RAMAAdminComandos.porId('manutencao.limpar-campanhas').impacto, 'Não dá para desfazer. Interromper não desfaz os lotes já concluídos.'] };
      },
      aplicar: function (ctx, pedido, plano) { return { ok: true, rotina: { total: plano.total, faltam: plano.faltam } }; },
    },

    'desempenho.ligar': alteracaoDoDesempenho(true),
    'desempenho.desligar': alteracaoDoDesempenho(false),
  };
  Object.keys(rotinasAdministrativas()).forEach(function (id) { mapa[id] = mapa[id] || alteracaoDeRotina(id); });
  return mapa;
}

function alteracaoDeSituacao(ativar) {
  return {
    preparar: function (ctx, pedido) {
      var r = codigoDoPedido(pedido);
      if (!r.ok) return r;
      if (ativoAdmin(r.codigo.ativo) === ativar) return falhaAdmin('alvo', 'O código já está ' + (ativar ? 'ativo' : 'desativado') + '.');
      return { ok: true, args: r.args, alvo: r.alvo, estado: r.estado, antes: ativar ? 'desativado' : 'ativo', depois: ativar ? 'ativo' : 'desativado',
        impacto: ativar ? ['Volta a aceitar resgates, com: ' + nomesDasSkins(skinsDoCodigo(r.codigo)) + '.'] : ['Novos resgates param agora. Quem já resgatou continua com as recompensas.'] };
    },
    aplicar: function (ctx, pedido) {
      var r = gravarCodigo(pedido, function (c) { c.ativo = ativar; });
      if (r.ok) r.linhas = [linhaAdmin('Código ' + (ativar ? 'reativado' : 'desativado') + '.', 'sucesso', '/codigo ver ' + idCurto(pedido.args.codigo))];
      return r;
    },
  };
}

function alteracaoDoDesempenho(ligar) {
  return {
    preparar: function () {
      if (diagnosticoLigado() === ligar) return falhaAdmin('alvo', 'O diagnóstico de desempenho já está ' + (ligar ? 'ligado' : 'desligado') + '.');
      return { ok: true, alvo: 'diagnóstico de desempenho', estado: [ligar], antes: ligar ? 'desligado' : 'ligado', depois: ligar ? 'ligado' : 'desligado',
        impacto: [ligar ? 'Cada requisição de qualquer conta passa a registrar uma linha de números no log do Apps Script.' : 'O log deixa de receber os números das requisições.'] };
    },
    aplicar: function () {
      definirPropriedade('RAMA_DIAGNOSTICO', ligar ? '1' : '0');
      return { ok: true, linhas: [linhaAdmin('Diagnóstico de desempenho ' + (ligar ? 'ligado' : 'desligado') + '.', 'sucesso')] };
    },
  };
}

/* =====================================================================
   ROTINAS EM LOTES
   ---------------------------------------------------------------------
     contar  quanto há para fazer: { total, um, varios }
     lote    um pedaço: { feitos, cursor, fim, notas }. Refazer o mesmo
             pedaço (a execução morreu antes de gravar o passo) chega ao
             mesmo resultado: cada lote olha o que AINDA falta. Opcionais:
             `espere` (ms até o próximo), `titulo` (a linha do fim) e
             `mudou` (a lista de sugestões que deixou de valer)
   ===================================================================== */

function rotinasAbertas() {
  return lerLeves(ABAS.ADMIN_OPERACOES).filter(function (r) { return r.estado === 'em_andamento' || r.estado === 'interrompida'; })
    .map(function (r) { return acharPor(ABAS.ADMIN_OPERACOES, 'id', r.id); }).filter(Boolean);
}
/* O nome e, na rotina que é sobre alguma coisa, sobre o quê. */
function nomeDaRotina(reg) {
  var c = RAMAAdminComandos.porId(reg.comando), alvo = lerJson(reg.progressoJson, {}).alvo;
  return (c ? c.nome : String(reg.comando)) + (alvo ? ' · ' + alvo : '');
}
function comandoDeRetomar(reg) { return '/rotina retomar ' + String(reg.id).slice(0, 11); }
function continuarARotina(reg, mensagem) {
  return falhaAdmin('rotina', mensagem, { linhas: [linhaAdmin(comandoDeRetomar(reg), 'fraco', comandoDeRetomar(reg))] });
}

/* As linhas de um lote de limpeza: as de baixo primeiro, para as de cima não
   mudarem de lugar, e em poucas faixas — cada faixa é uma chamada. */
function fatiaParaApagar(linhas) {
  var ordem = linhas.map(Number).sort(function (a, b) { return b - a; });
  var saida = [], faixas = 0;
  for (var i = 0; i < ordem.length && saida.length < 400; i++) {
    if (!i || ordem[i] !== ordem[i - 1] - 1) { if (faixas >= 25) break; faixas++; }
    saida.push(ordem[i]);
  }
  return saida;
}
function loteDeLimpeza(definicao, acharLinhas, nota) {
  return comTrava(function () {
    var linhas = acharLinhas();
    var agora = fatiaParaApagar(linhas);
    apagarLinhas(definicao, agora);
    var notas = {};
    notas[nota] = agora.length;
    return { ok: true, feitos: agora.length, cursor: '', fim: agora.length === linhas.length, notas: notas };
  });
}
function blocosARecolher() { var b = blocosSemDono(); return b.orfas.concat(b.vazias); }

function rotinasAdministrativas() {
  return {
    'manutencao.estrutura': {
      contar: function () { return { total: Object.keys(ABAS).length, um: 'aba a conferir', varios: 'abas a conferir' }; },
      lote: function (p) {
        var chaves = Object.keys(ABAS), de = Number(p.cursor) || 0;
        return comTrava(function () {
          var arquivo = planilha(), notas = {};
          var fatia = chaves.slice(de, de + 6);
          fatia.forEach(function (k) { var r = estruturarAba(ABAS[k], arquivo); if (r.mudou) notas[r.texto] = 1; });
          if (!propriedade('RAMA_EPOCA', '')) definirPropriedade('RAMA_EPOCA', '1');
          /* Coluna nova: os cabeçalhos em cache param de valer já neste lote. */
          if (Object.keys(notas).length) avancarEpoca();
          return { ok: true, feitos: fatia.length, cursor: String(de + fatia.length), fim: de + fatia.length >= chaves.length, notas: notas };
        });
      },
    },
    'manutencao.indexar': {
      contar: function () {
        if (!organizacaoPronta()) return falhaAdmin('instalacao_incompleta', 'Faltam as abas do índice. Rode /manutencao estrutura antes.', { linhas: [linhaAdmin('/manutencao estrutura', 'fraco', '/manutencao estrutura')] });
        return { total: fichasForaDoIndice('').length, um: 'ficha fora do índice', varios: 'fichas fora do índice' };
      },
      lote: function (p) {
        var faltam = fichasForaDoIndice(p.cursor), lote = faltam.slice(0, 12);
        var r = lote.length ? indexarFichas(lote) : { ok: true, feitos: 0 };
        if (!r.ok) return r;
        return { ok: true, feitos: lote.length, cursor: lote.length ? String(lote[lote.length - 1].id) : p.cursor, fim: faltam.length <= lote.length,
          notas: { 'fichas indexadas': r.feitos, 'fichas que não se montam': lote.length - r.feitos } };
      },
    },
    'manutencao.resumos': {
      contar: function () { return { total: fichasSemResumo('').length, um: 'ficha sem resumo em dia', varios: 'fichas sem resumo em dia' }; },
      lote: function (p) {
        var faltam = fichasSemResumo(p.cursor), inicio = Date.now(), feitos = 0, notas = {}, cursor = p.cursor;
        for (; feitos < faltam.length && feitos < 12 && Date.now() - inicio < 8000; feitos++) {
          var r = refazerResumo(faltam[feitos].id);
          if (!r.ok) return feitos ? { ok: true, feitos: feitos, cursor: cursor, fim: false, notas: notas } : r;
          var nome = r.feito ? 'resumos refeitos' : r.antiga ? 'fichas no formato antigo (passam na próxima gravação)' : r.ilegivel ? 'fichas que não se montam' : 'fichas puladas';
          notas[nome] = (notas[nome] || 0) + 1;
          cursor = String(faltam[feitos].id);
        }
        return { ok: true, feitos: feitos, cursor: cursor, fim: feitos >= faltam.length, notas: notas };
      },
    },
    'manutencao.limpar-blocos': {
      contar: function () { return { total: blocosARecolher().length, um: 'linha a recolher', varios: 'linhas a recolher' }; },
      lote: function () { return loteDeLimpeza(ABAS.PERSONAGENS_BLOCOS, blocosARecolher, 'linhas de blocos recolhidas'); },
    },
    'manutencao.limpar-homebrew': {
      contar: function () { return { total: pacotesProntos() ? sobrasDoHomebrew().total : 0, um: 'sobra a recolher', varios: 'sobras a recolher' }; },
      lote: function () {
        return comTrava(function () { return Object.assign({ ok: true, cursor: '' }, recolherSobrasDoHomebrew(400)); });
      },
    },
    'manutencao.limpar-campanhas': { lote: function (p) { return Object.assign({ cursor: '' }, recolherSobrasDasCampanhas(p.faltam)); } },
    'manutencao.limpar-sessoes': {
      contar: function () { return { total: linhasDeSessoesVelhas().length, um: 'sessão vencida', varios: 'sessões vencidas' }; },
      lote: function () { return loteDeLimpeza(ABAS.SESSOES, linhasDeSessoesVelhas, 'sessões vencidas recolhidas'); },
    },
    'conta.excluir': { lote: passoDaExclusao },
  };
}

/* =====================================================================
   EXCLUIR UMA CONTA
   ---------------------------------------------------------------------
   Confirmar bloqueia a conta e encerra as sessões. O resto sai em passos, e
   cada um olha o que AINDA existe: parar em qualquer ponto e retomar termina
   o que falta, sem anotar à parte o que já saiu.

   As campanhas saem pelo mesmo caminho de quem exclui uma na tela (EXCLUIR
   UMA CAMPANHA, em Campanhas.gs). A que a pessoa já estava excluindo termina
   aqui, e a que ficar pela metade aqui termina por qualquer um dos dois.

   Das fichas, primeiro sai o que as mostra a outras pessoas (compartilhamentos,
   o vínculo com a mesa) e por último a linha delas: enquanto a linha existe, é
   por ela que se acha o que falta. A linha da conta é a última de todas.

   SAEM    as fichas, as criações e os pacotes; as campanhas que a conta
           criou, para todo mundo; e toda linha que diz ser desta conta:
           perfil, sessões, pastas, favoritos, resgates, tutoriais, o lugar
           dela em campanhas e fichas de outras pessoas
   FICAM   o que é de outras pessoas: as cópias que fizeram, as fichas delas
           (sem a campanha que acabou), os favoritos (que passam a
           "indisponível") e o que a conta deixou em campanhas alheias, como
           as rolagens, que ficam sem nome. E a auditoria deste console

   As abas saem do esquema, pela coluna: uma nova com `ownerId`, `userId`,
   `campanhaId` ou `personagemId` entra sozinha.
   ===================================================================== */

/* Um pedido da própria conta, que tinha passado pela sessão antes do bloqueio,
   ainda pode gravar. Ele espera a trava por ESPERA_TRAVA_MS, no máximo. A linha
   da conta só sai depois desse tempo sem nada para tirar, com uma última
   procura.

   Somado na hora, e não ao carregar: ESPERA_TRAVA_MS é do Dados.gs, e o Apps
   Script não garante a ordem dos arquivos. */
function descansoDaExclusao() { return ESPERA_TRAVA_MS + 15000; }

function possesDaConta(contaId) {
  var dela = conjuntoDeIds([contaId]), gente = {}, participa = {};
  function idsDe(definicao) { return linhasCom(definicao, 'ownerId', dela).map(function (l) { return String(l.id); }); }
  (abaNaPlanilha(ABAS.CAMPANHA_MEMBROS) ? lerLeves(ABAS.CAMPANHA_MEMBROS) : []).forEach(function (m) {
    if (String(m.userId) === String(contaId)) participa[String(m.campanhaId)] = true;
    else (gente[String(m.campanhaId)] = gente[String(m.campanhaId)] || []).push(String(m.userId));
  });
  return {
    /* A que já está em exclusão não é mais uma coisa que ela tem. */
    campanhas: linhasCom(ABAS.CAMPANHAS, 'ownerId', dela).filter(function (c) { return !emExclusao(c); }).map(function (c) { return { id: String(c.id), nome: String(c.nome), gente: gente[String(c.id)] || [] }; }),
    participa: Object.keys(participa).length,
    fichas: idsDe(ABAS.PERSONAGENS),
    criacoes: idsDe(ABAS.HOMEBREW),
    pacotes: idsDe(ABAS.PACOTES_HOMEBREW),
  };
}
/* O que a pessoa autoriza ao digitar o login: quem é a conta, e QUAIS são as
   coisas que saem ou deixam de existir para outra gente. Todas, também as que a
   lista resume. Só ids e os nomes mostrados; nada do conteúdo. O que não entra
   aqui não pede outra confirmação: rolar, arrumar pastas, editar uma ficha ou
   uma criação, renomear uma campanha em que só a conta está. */
function partesDaExclusao(conta, tem) {
  var mesas = tem.campanhas.filter(function (c) { return c.gente.length; });
  function emOrdem(l) { return l.slice().sort(); }
  function porCampanha(oque) { return emOrdem(mesas.map(function (c) { return JSON.stringify([c.id, oque(c)]); })); }
  return [
    { que: 'o login ou o nome da conta', de: [String(conta.id), String(conta.usuario), String(conta.nome)] },
    { que: 'as campanhas dela', de: emOrdem(tem.campanhas.map(function (c) { return c.id; })) },
    { que: 'o nome de uma campanha com outras pessoas', de: porCampanha(function (c) { return c.nome; }), porque: 'quem participa das campanhas dela' },
    { que: 'quem participa das campanhas dela', de: porCampanha(function (c) { return emOrdem(c.gente); }), porque: 'as campanhas dela' },
    { que: 'as fichas', de: emOrdem(tem.fichas) },
    { que: 'as criações de Homebrew', de: emOrdem(tem.criacoes) },
    { que: 'os pacotes', de: emOrdem(tem.pacotes) },
  ];
}
function textoDasPosses(tem) {
  return [[tem.fichas.length, 'ficha', 'fichas'], [tem.campanhas.length, 'campanha', 'campanhas'], [tem.criacoes.length, 'criação de Homebrew', 'criações de Homebrew'], [tem.pacotes.length, 'pacote', 'pacotes']]
    .filter(function (x) { return x[0]; }).map(function (x) { return plural(x[0], x[1], x[2]); }).join(', ');
}
function impactoDaExclusao(conta, tem) {
  var mesas = tem.campanhas.filter(function (c) { return c.gente.length; }), texto = textoDasPosses(tem);
  var nomes = mesas.slice(0, 5).map(function (c) { return '“' + c.nome + '” (' + plural(c.gente.length, 'participante', 'participantes') + ')'; }).join(', ') + (mesas.length > 5 ? ' e mais ' + (mesas.length - 5) : '');
  return [
    'Não dá para desfazer por aqui. Para só impedir a pessoa de entrar, cancele e use /conta bloquear ' + conta.usuario + '.',
    texto ? 'Sai com a conta: ' + texto + '.' : 'A conta não tem fichas, campanhas nem Homebrew.',
    mesas.length ? (mesas.length === 1 ? 'Esta campanha acaba para todo mundo: ' : 'Estas campanhas acabam para todo mundo: ') + nomes + '. As fichas das outras pessoas ficam, sem campanha.' : '',
    'Ficam as cópias que outras pessoas fizeram, as rolagens da conta em campanhas alheias, sem o nome, e a auditoria.',
  ];
}

/* A rotina que está excluindo esta conta, ou null. */
function exclusaoAberta(contaId) {
  return rotinasAbertas().filter(function (r) { return String(r.comando) === 'conta.excluir' && String(lerJson(r.progressoJson, {}).conta) === String(contaId); })[0] || null;
}

function abaNaPlanilha(definicao) { return !!cabecalhoConhecido(definicao) || abaExiste(definicao); }
function conjuntoDeIds(ids) {
  var s = {};
  ids.forEach(function (id) { if (String(id)) s[String(id)] = true; });
  return s;
}
function linhasCom(definicao, coluna, ids) {
  return abaNaPlanilha(definicao) ? lerLeves(definicao).filter(function (r) { return ids[String(r[coluna])] === true; }) : [];
}
function abasComAColuna(coluna) {
  return Object.keys(ABAS).map(function (k) { return ABAS[k]; }).filter(function (d) { return d.colunas.indexOf(coluna) >= 0; });
}
/* As linhas ficam vagas, sem deslocar as das outras contas. PERSONAGENS é a
   exceção: a manutenção conta as linhas dela, e uma ficha excluída na tela
   também sai assim. */
function tirarAsLinhas(definicao, registros) {
  var linhas = registros.map(function (r) { return r._linha; });
  return definicao === ABAS.PERSONAGENS ? apagarLinhas(definicao, linhas) : esvaziarLinhas(definicao, linhas);
}

/* Um passo, com uma trava só dele: os outros pedidos passam no intervalo. O
   cursor é a hora em que saiu a última coisa. */
function passoDaExclusao(p) {
  var conta = String(p.conta), dela = conjuntoDeIds([conta]);
  function feito(n) { return { ok: true, feitos: n, cursor: n ? Date.now() : p.cursor, fim: false }; }

  var mesas = linhasCom(ABAS.CAMPANHAS, 'ownerId', dela).slice(0, 10).map(function (c) { return String(c.id); });
  if (mesas.length) {
    var r = comTrava(function () {
      return aceitarExclusoes(linhasCom(ABAS.CAMPANHAS, 'id', conjuntoDeIds(mesas)).filter(function (c) { return !emExclusao(c); })
        .map(function (c) { return lerLinha(ABAS.CAMPANHAS, c._linha); }), conta);
    });
    if (r.motivo) r.mensagem = r.motivo;
    if (r.ok) r = limparCampanhas(mesas, Date.now() + LIMPEZA_MS);
    return r.ok ? { ok: true, feitos: r.fim ? mesas.length : 0, cursor: Date.now(), fim: false } : r;
  }

  return comTrava(function () {
    var grupo = linhasCom(ABAS.PERSONAGENS, 'ownerId', dela).slice(0, 20);
    if (grupo.length) { tirarFichas(grupo); return feito(grupo.length); }

    grupo = linhasCom(ABAS.PACOTES_HOMEBREW, 'ownerId', dela);
    if (grupo.length) {
      var vivos = grupo.filter(pacoteVivo).slice(0, 4);
      vivos.forEach(function (x) { x.estado = 'excluindo'; atualizarCampos(ABAS.PACOTES_HOMEBREW, x, ['estado']); });
      SpreadsheetApp.flush();
      terminarExclusoes({ id: conta });
      return feito(grupo.length - linhasCom(ABAS.PACOTES_HOMEBREW, 'ownerId', dela).length);
    }

    grupo = linhasCom(ABAS.HOMEBREW, 'ownerId', dela).slice(0, 300);
    if (grupo.length) { apagarCriacoes({ id: conta }, grupo.map(function (h) { return h.id; })); return feito(grupo.length); }

    tirarOResto(dela);
    var falta = Number(p.cursor) + descansoDaExclusao() - Date.now();
    if (falta > 0) return Object.assign(feito(0), { espere: falta });

    chavesAntigas({ id: conta }).forEach(apagarPropriedade);
    var u = acharPor(ABAS.USUARIOS, 'id', conta);
    if (u) {
      limparFalhas(String(u.usuario));
      apagarLinhas(ABAS.USUARIOS, [u._linha]);
    }
    valerJa();
    return { ok: true, feitos: 1, cursor: p.cursor, fim: true, notas: p.saem, mudou: 'conta', titulo: 'Conta ' + p.alvo + ' excluída.' };
  });
}

function tirarFichas(fichas) {
  var ids = conjuntoDeIds(fichas.map(function (f) { return f.id; })), mesas = [];
  fichas.forEach(function (f) {
    if (!f.campanhaId) return;
    mesas.push(String(f.campanhaId));
    f.campanhaId = '';
    atualizarCampos(ABAS.PERSONAGENS, f, ['campanhaId']);
  });
  tirarAsLinhas(ABAS.PERSONAGENS_ACESSOS, linhasCom(ABAS.PERSONAGENS_ACESSOS, 'personagemId', ids));
  SpreadsheetApp.flush();
  Object.keys(ids).forEach(function (id) { lembrarContagemDeAcessos(id, 0); cacheApagar(chaveDaMarcaDeIndice(id)); });
  avisarMesas(mesas, ['personagens', 'combates']);

  /* Uma rolagem ou nota que cita a ficha é da campanha, e fica com ela. */
  abasComAColuna('personagemId').forEach(function (d) { if (d.colunas.indexOf('campanhaId') < 0) tirarAsLinhas(d, linhasCom(d, 'personagemId', ids)); });
  SpreadsheetApp.flush();
  tirarAsLinhas(ABAS.PERSONAGENS, linhasCom(ABAS.PERSONAGENS, 'id', ids));
}

/* Toda linha que diz ser desta conta. ADMIN_OPERACOES fica: é o registro do
   console. */
function tirarOResto(dela) {
  var mesas = linhasCom(ABAS.CAMPANHA_MEMBROS, 'userId', dela).map(function (m) { return String(m.campanhaId); }), quantas = 0;
  ['ownerId', 'userId'].forEach(function (coluna) {
    abasComAColuna(coluna).forEach(function (d) { if (d !== ABAS.ADMIN_OPERACOES) quantas += tirarAsLinhas(d, linhasCom(d, coluna, dela)); });
  });
  if (!quantas) return;
  valerJa();
  avisarMesas(mesas);
}

function fichasForaDoIndice(desde) {
  var tem = {};
  lerLeves(ABAS.PERSONAGENS_ORGANIZACAO).forEach(function (l) { tem[String(l.personagemId)] = true; });
  return lerLeves(ABAS.PERSONAGENS).filter(function (p) { return !tem[String(p.id)] && (!desde || String(p.id) > desde); })
    .sort(function (a, b) { return String(a.id) < String(b.id) ? -1 : 1; });
}

/* Um lote. O navegador diz em que passo acha que está: se a rotina já andou
   (outra aba, ou a resposta que se perdeu), volta o estado, sem fazer nada. */
function acaoAdminLote(corpo, ctx) {
  var id = String(corpo.operacaoId || ''), passo = Math.round(Number(corpo.passo));
  var dono = novoId();

  var vez = comTrava(function () {
    if (!elevacaoContinua(ctx)) return falhaAdmin('admin_bloqueado', 'O console foi bloqueado. A rotina ficou parada onde estava.');
    var reg = acharPor(ABAS.ADMIN_OPERACOES, 'id', id);
    var p = reg ? lerJson(reg.progressoJson, null) : null;
    if (!p) return falhaAdmin('alvo', 'Essa rotina não existe.');
    if (reg.estado !== 'em_andamento' || Number(p.passo) !== passo) return { ok: true, dados: estadoDaOperacao(reg) };
    if (Number(p.ate) > Date.now()) return falhaAdmin('rotina_ocupada', 'Outra aba está executando esta rotina agora.', { dados: estadoDaOperacao(reg) });
    p.ate = Date.now() + ADMIN_LOTE_PRESO_MS;
    p.dono = dono;
    reg.progressoJson = JSON.stringify(p);
    atualizarLinha(ABAS.ADMIN_OPERACOES, reg._linha, reg);
    return { ok: true, segue: true, comando: String(reg.comando), p: p };
  });
  if (!vez.ok || !vez.segue) return vez;

  var r;
  try { r = rotinasAdministrativas()[vez.comando].lote(vez.p); } catch (erro) {
    console.error('R.A.M.A. rotina ' + vez.comando + ': ' + (erro && erro.stack ? erro.stack : erro));
    r = { ok: false, erro: 'servidor_falhou' };
  }

  return comTrava(function () {
    var reg = acharPor(ABAS.ADMIN_OPERACOES, 'id', id);
    var p = lerJson(reg.progressoJson, {});
    /* O lote demorou tanto que outra execução assumiu: ela é que conta. */
    if (p.dono !== dono) return falhaAdmin('rotina_ocupada', 'Outra aba assumiu esta rotina.', { dados: estadoDaOperacao(reg) });
    p.ate = 0;
    p.dono = '';
    if (r.ok) {
      p.passo = Number(p.passo) + 1;
      p.feitos = (Number(p.feitos) || 0) + r.feitos;
      p.cursor = r.cursor;
      p.notas = p.notas || {};
      Object.keys(r.notas || {}).forEach(function (k) { if (r.notas[k]) p.notas[k] = (p.notas[k] || 0) + r.notas[k]; });
      if (r.fim) {
        reg.estado = 'concluida';
        p.feitos = p.total = Math.max(Number(p.total) || 0, p.feitos);
        var notas = Object.keys(p.notas).map(function (k) { return linhaAdmin(/^(criada|colunas)/.test(k) ? k : k + ': ' + p.notas[k]); });
        if (!notas.length && !r.titulo) notas = [linhaAdmin('Nada precisou mudar.')];
        reg.resultadoJson = JSON.stringify({ linhas: [linhaAdmin(r.titulo || 'Rotina concluída: ' + RAMAAdminComandos.porId(reg.comando).nome + '.', 'sucesso')].concat(notas.slice(0, 60)) });
        auditarAdmin(ctx, reg.comando, lerJson(reg.planoJson, {}).alvo, id, 'concluída', { depois: Object.keys(p.notas).map(function (k) { return k + ': ' + p.notas[k]; }).join(' · ').slice(0, 1500) || r.titulo || 'nada precisou mudar' });
      }
    } else if (r.erro !== 'ocupado') {
      reg.estado = 'interrompida';
      auditarAdmin(ctx, reg.comando, lerJson(reg.planoJson, {}).alvo, id, 'parou por falha no lote ' + (Number(p.passo) + 1));
    }
    reg.progressoJson = JSON.stringify(p);
    reg.atualizadoEm = new Date().toISOString();
    atualizarLinha(ABAS.ADMIN_OPERACOES, reg._linha, reg);
    if (!r.ok) return falhaAdmin(r.erro === 'ocupado' ? 'ocupado' : 'rotina_falhou', r.erro === 'ocupado' ? '' : 'Um lote falhou e a rotina parou ali. O que já foi feito continua feito.', { dados: estadoDaOperacao(reg) });
    return { ok: true, dados: estadoDaOperacao(reg), espere: r.espere || undefined, mudou: r.mudou || undefined };
  });
}

/* Parar impede os próximos lotes; retomar continua do passo gravado. */
function acaoAdminRotina(corpo, ctx) {
  var retomar = corpo.fazer === 'retomar';
  return comTrava(function () {
    if (!elevacaoContinua(ctx)) return falhaAdmin('admin_bloqueado', 'O console está bloqueado.');
    var alvo = String(corpo.operacaoId || '');
    var abertas = rotinasAbertas().filter(function (r) { return !alvo || String(r.id).indexOf(alvo) === 0; });
    if (abertas.length !== 1) return falhaAdmin('alvo', abertas.length ? 'Há mais de uma rotina aberta. Diga qual: /rotina listar.' : 'Nenhuma rotina pendente.');
    var reg = abertas[0];
    var estado = retomar ? 'em_andamento' : 'interrompida';
    if (reg.estado !== estado) {
      reg.estado = estado;
      reg.atualizadoEm = new Date().toISOString();
      atualizarLinha(ABAS.ADMIN_OPERACOES, reg._linha, reg);
      auditarAdmin(ctx, reg.comando, lerJson(reg.planoJson, {}).alvo, reg.id, retomar ? 'retomada' : 'interrompida');
    }
    return { ok: true, dados: estadoDaOperacao(reg) };
  });
}

/* >>> js/admin/comandos.js */
/* =====================================================================
   R.A.M.A. — os comandos do console administrativo
   ---------------------------------------------------------------------
   O conjunto FECHADO do que o console sabe fazer. Ajuda, sugestões, realce
   e validação saem todos daqui, e o servidor usa o mesmo arquivo (copiado
   em backend/Admin.gs): um comando que não está nesta lista não existe em
   lugar nenhum.

     tipo      "local"     só no navegador
               "consulta"  lê no servidor, sem confirmação
               "altera"    grava no servidor: prepara, confirma e executa
     args      na ordem em que são digitados. Tipos:
                 texto, login, opcao, comando, skin, skins (separadas por
                 vírgula), conta, codigo, ficha, operacao
               `livre`: o último argumento aceita espaços sem aspas
     segredos  pedidos DEPOIS, numa entrada protegida. Nunca fazem parte do
               texto digitado, do histórico nem da auditoria
     sensivel  a consulta fica registrada na auditoria

   Nada aqui executa coisa alguma: é só a gramática. Quem autoriza e quem
   executa é o servidor.
   ===================================================================== */

(function (global) {
  "use strict";

  var CATEGORIAS = ["Console", "Contas", "Códigos", "Skins de dados", "Suporte", "Manutenção"];

  function arg(id, tipo, rotulo, o) {
    return Object.assign({ id: id, tipo: tipo, rotulo: rotulo, obrigatorio: true }, o || {});
  }
  var CONTA = function () { return arg("conta", "conta", "conta", { ajuda: "login, nome ou identificador" }); };
  var CODIGO = function () { return arg("codigo", "codigo", "código", { ajuda: "o identificador, nunca o código em si" }); };
  var FICHA = function (o) { return arg("ficha", "ficha", "ficha", Object.assign({ ajuda: "nome ou identificador" }, o || {})); };
  var SKINS = function () { return arg("skins", "skins", "skins", { ajuda: "uma ou mais, separadas por vírgula" }); };

  var COMANDOS = [
    /* ---------- Console ---------- */
    { id: "ajuda", nome: "help", apelidos: ["ajuda", "?"], categoria: "Console", tipo: "local",
      resumo: "Lista os comandos ou explica um deles.",
      args: [arg("comando", "comando", "comando", { obrigatorio: false, livre: true })],
      exemplos: ["/help", "/help conta bloquear"] },
    { id: "limpar", nome: "limpar", apelidos: ["clear"], categoria: "Console", tipo: "local",
      resumo: "Limpa o que está à vista no console.", impacto: "A auditoria do servidor continua inteira.", exemplos: ["/limpar"] },
    { id: "historico", nome: "historico", categoria: "Console", tipo: "local",
      resumo: "Mostra os comandos desta visita. Senhas e códigos nunca entram nele.", exemplos: ["/historico"] },
    { id: "mais", nome: "mais", categoria: "Console", tipo: "local",
      resumo: "Mostra a página seguinte do último resultado.", exemplos: ["/mais"] },
    { id: "painel.estado", nome: "painel estado", categoria: "Console", tipo: "local",
      resumo: "Diz quanto tempo falta para o console bloquear sozinho.", exemplos: ["/painel estado"] },
    { id: "painel.bloquear", nome: "painel bloquear", apelidos: ["bloquear"], categoria: "Console", tipo: "local",
      resumo: "Bloqueia o console sem sair da sua conta.", impacto: "Para voltar, a senha administrativa é pedida de novo.", exemplos: ["/painel bloquear"] },
    { id: "painel.senha", nome: "painel senha", categoria: "Console", tipo: "altera",
      resumo: "Troca a senha administrativa.", impacto: "Bloqueia o console em todos os aparelhos.",
      segredos: [
        { id: "atual", tipo: "senha", rotulo: "Senha administrativa atual" },
        { id: "nova", tipo: "senha", rotulo: "Nova senha administrativa", minimo: 10, repetir: true },
      ], exemplos: ["/painel senha"] },
    { id: "auditoria", nome: "auditoria", categoria: "Console", tipo: "consulta",
      resumo: "Mostra o registro do que foi feito pelo console. Nenhum comando o altera.",
      args: [arg("texto", "texto", "filtro", { obrigatorio: false, livre: true, ajuda: "ação, alvo ou resultado" })],
      exemplos: ["/auditoria", "/auditoria conta"] },
    { id: "operacao.ver", nome: "operacao ver", categoria: "Console", tipo: "consulta",
      resumo: "Diz como terminou uma operação, inclusive uma cuja resposta se perdeu.",
      args: [arg("operacao", "operacao", "operação", { obrigatorio: false })],
      exemplos: ["/operacao ver"] },

    /* ---------- Contas ---------- */
    { id: "conta.listar", nome: "conta listar", categoria: "Contas", tipo: "consulta", resumo: "Lista as contas.",
      args: [arg("situacao", "opcao", "situação", { obrigatorio: false, opcoes: ["todas", "ativas", "bloqueadas"] })],
      exemplos: ["/conta listar", "/conta listar bloqueadas"] },
    { id: "conta.procurar", nome: "conta procurar", categoria: "Contas", tipo: "consulta", resumo: "Procura contas pelo login ou pelo nome.",
      args: [arg("texto", "texto", "texto", { livre: true })], exemplos: ["/conta procurar ana"] },
    { id: "conta.ver", nome: "conta ver", categoria: "Contas", tipo: "consulta", sensivel: true,
      resumo: "Mostra situação, sessões, tentativas de login, fichas, campanhas, Homebrew e skins de uma conta.",
      args: [CONTA()], exemplos: ["/conta ver ana"] },
    { id: "conta.criar", nome: "conta criar", categoria: "Contas", tipo: "altera", resumo: "Cria uma conta.",
      impacto: "A senha inicial é pedida depois, numa entrada protegida.",
      args: [arg("login", "login", "login", { ajuda: "3 a 40 caracteres: a–z, 0–9, ponto, hífen e sublinhado" }),
        arg("nome", "texto", "nome de exibição", { livre: true, maximo: 80, guardado: true })],
      segredos: [{ id: "senha", tipo: "senha", rotulo: "Senha inicial", minimo: 8, repetir: true }],
      exemplos: ["/conta criar ana.souza \"Ana Souza\""] },
    { id: "conta.nome", nome: "conta nome", apelidos: ["conta renomear"], categoria: "Contas", tipo: "altera",
      resumo: "Troca o nome de exibição da conta.", impacto: "É o nome que as outras pessoas veem. O login e a senha não mudam.",
      args: [CONTA(), arg("nome", "texto", "novo nome", { livre: true, maximo: 80, guardado: true })],
      exemplos: ["/conta nome ana \"Ana Souza\""] },
    { id: "conta.login", nome: "conta login", categoria: "Contas", tipo: "altera", resumo: "Troca o login da conta.",
      impacto: "A pessoa passa a entrar com o login novo. A senha e as sessões abertas continuam.",
      args: [CONTA(), arg("login", "login", "novo login", { ajuda: "3 a 40 caracteres: a–z, 0–9, ponto, hífen e sublinhado" })],
      exemplos: ["/conta login ana ana.souza"] },
    { id: "conta.limpar-foto", nome: "conta limpar-foto", categoria: "Contas", tipo: "altera", resumo: "Tira a foto de perfil da conta.",
      impacto: "A pessoa pode pôr outra quando quiser.", args: [CONTA()], exemplos: ["/conta limpar-foto ana"] },
    { id: "conta.bloquear", nome: "conta bloquear", apelidos: ["conta desativar"], categoria: "Contas", tipo: "altera",
      resumo: "Impede a conta de entrar até ser desbloqueada.",
      impacto: "Encerra as sessões abertas. Fichas, campanhas e skins continuam guardadas.",
      args: [CONTA()], exemplos: ["/conta bloquear ana"] },
    { id: "conta.desbloquear", nome: "conta desbloquear", apelidos: ["conta reativar"], categoria: "Contas", tipo: "altera",
      resumo: "Deixa uma conta bloqueada entrar de novo.", impacto: "As sessões antigas continuam encerradas: é preciso fazer login.",
      args: [CONTA()], exemplos: ["/conta desbloquear ana"] },
    { id: "conta.senha", nome: "conta senha", categoria: "Contas", tipo: "altera", resumo: "Define uma senha nova para a conta.",
      impacto: "A senha antiga deixa de valer e as sessões abertas são encerradas.",
      args: [CONTA()], segredos: [{ id: "senha", tipo: "senha", rotulo: "Nova senha da conta", minimo: 8, repetir: true }],
      exemplos: ["/conta senha ana"] },
    { id: "conta.desconectar", nome: "conta desconectar", apelidos: ["conta sessoes"], categoria: "Contas", tipo: "altera",
      resumo: "Encerra todas as sessões abertas da conta.", impacto: "A senha continua a mesma: a pessoa pode entrar de novo.",
      args: [CONTA()], exemplos: ["/conta desconectar ana"] },
    { id: "conta.liberar", nome: "conta liberar", categoria: "Contas", tipo: "altera",
      resumo: "Tira a espera causada por senhas erradas seguidas.",
      impacto: "Não desbloqueia uma conta bloqueada pela administração.",
      args: [CONTA()], exemplos: ["/conta liberar ana"] },
    { id: "conta.excluir", nome: "conta excluir", apelidos: ["conta deletar", "conta apagar"], categoria: "Contas", tipo: "altera", rotina: true,
      resumo: "Exclui a conta de vez, com as fichas, as campanhas e o Homebrew dela.",
      impacto: "Não dá para desfazer por aqui. Para só impedir a pessoa de entrar, use /conta bloquear.",
      args: [CONTA()], exemplos: ["/conta excluir ana"] },

    /* ---------- Códigos ---------- */
    { id: "codigo.listar", nome: "codigo listar", categoria: "Códigos", tipo: "consulta", resumo: "Lista os códigos de resgate.",
      args: [arg("situacao", "opcao", "situação", { obrigatorio: false, opcoes: ["todos", "ativos", "desativados"] })],
      exemplos: ["/codigo listar ativos"] },
    { id: "codigo.procurar", nome: "codigo procurar", categoria: "Códigos", tipo: "consulta",
      resumo: "Procura por identificador, rótulo, situação, observação ou recompensa.",
      args: [arg("texto", "texto", "texto", { livre: true })], exemplos: ["/codigo procurar sangue"] },
    { id: "codigo.ver", nome: "codigo ver", categoria: "Códigos", tipo: "consulta", resumo: "Mostra um código: rótulo, situação, recompensas e resgates.",
      args: [CODIGO()], exemplos: ["/codigo ver 3fa8c2d1"] },
    { id: "codigo.resgates", nome: "codigo resgates", categoria: "Códigos", tipo: "consulta", sensivel: true,
      resumo: "Mostra quem resgatou um código e quando.", args: [CODIGO()], exemplos: ["/codigo resgates 3fa8c2d1"] },
    { id: "codigo.criar", nome: "codigo criar", categoria: "Códigos", tipo: "altera", resumo: "Cria um código de resgate.",
      impacto: "O código aparece uma vez, fora do histórico. Se ele já existir, nada muda.",
      args: [arg("origem", "opcao", "origem", { opcoes: ["gerado", "escolhido"], ajuda: "gerado pelo console ou escolhido por você" }),
        SKINS(), arg("nota", "texto", "observação", { obrigatorio: false, livre: true, maximo: 200, guardado: true })],
      segredos: [{ id: "codigo", tipo: "codigo", rotulo: "Código", minimo: 4, gerado: "origem" }],
      exemplos: ["/codigo criar gerado elemento-sangue \"Live de outubro\""] },
    { id: "codigo.recompensas", nome: "codigo recompensas", categoria: "Códigos", tipo: "altera", resumo: "Troca as skins que um código dá.",
      impacto: "Vale para os próximos resgates. Quem já resgatou não ganha nem perde nada.",
      args: [CODIGO(), SKINS()], exemplos: ["/codigo recompensas 3fa8c2d1 elemento-sangue,elemento-morte"] },
    { id: "codigo.observacao", nome: "codigo observacao", categoria: "Códigos", tipo: "altera", resumo: "Troca a observação interna de um código.",
      args: [CODIGO(), arg("nota", "texto", "observação", { livre: true, maximo: 200, guardado: true })],
      exemplos: ["/codigo observacao 3fa8c2d1 \"Sorteio do grupo\""] },
    { id: "codigo.desativar", nome: "codigo desativar", categoria: "Códigos", tipo: "altera", resumo: "Impede novos resgates de um código.",
      impacto: "Quem já resgatou continua com as recompensas.", args: [CODIGO()], exemplos: ["/codigo desativar 3fa8c2d1"] },
    { id: "codigo.reativar", nome: "codigo reativar", categoria: "Códigos", tipo: "altera", resumo: "Volta a aceitar resgates de um código.",
      args: [CODIGO()], exemplos: ["/codigo reativar 3fa8c2d1"] },

    /* ---------- Skins de dados ---------- */
    { id: "skin.listar", nome: "skin listar", categoria: "Skins de dados", tipo: "consulta", resumo: "Lista as skins de dados e o acesso de cada uma.",
      args: [arg("acesso", "opcao", "acesso", { obrigatorio: false, opcoes: ["todas", "publicas", "privadas"] })],
      exemplos: ["/skin listar", "/skin listar publicas"] },
    { id: "skin.procurar", nome: "skin procurar", categoria: "Skins de dados", tipo: "consulta", resumo: "Procura skins pelo nome, identificador ou descrição.",
      args: [arg("texto", "texto", "texto", { livre: true })], exemplos: ["/skin procurar sangue"] },
    { id: "skin.ver", nome: "skin ver", categoria: "Skins de dados", tipo: "consulta", resumo: "Mostra uma skin e de onde vem o acesso dela.",
      args: [arg("skin", "skin", "skin")], exemplos: ["/skin ver elemento-sangue"] },
    { id: "skin.acesso", nome: "skin acesso", categoria: "Skins de dados", tipo: "altera",
      resumo: "Muda o acesso de uma skin. “padrao” volta ao que o catálogo diz.",
      impacto: "Pública: toda conta usa, sem código. Privada: só quem desbloqueou. Rolagens antigas não mudam.",
      args: [arg("skin", "skin", "skin"), arg("acesso", "opcao", "acesso", { opcoes: ["publico", "privado", "padrao"] })],
      exemplos: ["/skin acesso elemento-sangue publico"] },
    { id: "skin.desbloqueios", nome: "skin desbloqueios", categoria: "Skins de dados", tipo: "consulta", sensivel: true,
      resumo: "Mostra as skins que uma conta desbloqueou.", args: [CONTA()], exemplos: ["/skin desbloqueios ana"] },

    /* ---------- Suporte ---------- */
    { id: "diagnostico.instalacao", nome: "diagnostico instalacao", categoria: "Suporte", tipo: "consulta",
      resumo: "Confere os arquivos, as abas, as colunas e o que falta no servidor.", exemplos: ["/diagnostico instalacao"] },
    { id: "diagnostico.login", nome: "diagnostico login", categoria: "Suporte", tipo: "consulta", sensivel: true,
      resumo: "Confere por que uma conta não consegue entrar.", args: [CONTA()], exemplos: ["/diagnostico login ana"] },
    { id: "diagnostico.catalogo", nome: "diagnostico catalogo", categoria: "Suporte", tipo: "consulta",
      resumo: "Mostra os problemas do catálogo de dados do servidor.", exemplos: ["/diagnostico catalogo"] },
    { id: "desempenho.ver", nome: "desempenho ver", categoria: "Suporte", tipo: "consulta", resumo: "Diz se o diagnóstico de desempenho está ligado.", exemplos: ["/desempenho ver"] },
    { id: "desempenho.ligar", nome: "desempenho ligar", categoria: "Suporte", tipo: "altera", resumo: "Liga o diagnóstico de desempenho.",
      impacto: "Cada requisição passa a registrar uma linha de números no log do Apps Script.", exemplos: ["/desempenho ligar"] },
    { id: "desempenho.desligar", nome: "desempenho desligar", categoria: "Suporte", tipo: "altera", resumo: "Desliga o diagnóstico de desempenho.", exemplos: ["/desempenho desligar"] },
    { id: "ficha.procurar", nome: "ficha procurar", categoria: "Suporte", tipo: "consulta", sensivel: true,
      resumo: "Localiza fichas pelo nome, identificador ou dono.", args: [arg("texto", "texto", "texto", { livre: true, minimo: 2 })],
      exemplos: ["/ficha procurar lia"] },
    { id: "ficha.diagnosticar", nome: "ficha diagnosticar", categoria: "Suporte", tipo: "consulta", sensivel: true,
      resumo: "Confere a integridade e as gerações de uma ficha, sem mostrar o conteúdo.",
      args: [FICHA({ livre: true })], exemplos: ["/ficha diagnosticar \"Lia Prado\""] },
    { id: "ficha.restaurar", nome: "ficha restaurar", categoria: "Suporte", tipo: "altera",
      resumo: "Volta uma ficha para a geração anterior.",
      impacto: "Se a geração atual estiver íntegra, só com “desfazer”: é voltar a última gravação de propósito.",
      args: [FICHA(), arg("modo", "opcao", "modo", { obrigatorio: false, opcoes: ["desfazer"] })],
      exemplos: ["/ficha restaurar \"Lia Prado\"", "/ficha restaurar \"Lia Prado\" desfazer"] },

    /* ---------- Manutenção ---------- */
    { id: "manutencao.estrutura", nome: "manutencao estrutura", apelidos: ["manutencao setup"], categoria: "Manutenção", tipo: "altera", rotina: true,
      resumo: "Cria abas e colunas que faltam na planilha.", impacto: "Só acrescenta. Nenhum dado é apagado ou sobrescrito.", exemplos: ["/manutencao estrutura"] },
    { id: "manutencao.indexar", nome: "manutencao indexar", categoria: "Manutenção", tipo: "altera", rotina: true,
      resumo: "Põe no índice de pastas e sistemas as fichas que ainda não estão nele.", impacto: "Não toca nas fichas.", exemplos: ["/manutencao indexar"] },
    { id: "manutencao.resumos", nome: "manutencao resumos", categoria: "Manutenção", tipo: "altera", rotina: true,
      resumo: "Refaz os resumos que faltam para o painel das mesas.", impacto: "Grava só o resumo: nem conteúdo, nem revisão.", exemplos: ["/manutencao resumos"] },
    { id: "manutencao.blocos", nome: "manutencao blocos", categoria: "Manutenção", tipo: "consulta",
      resumo: "Conta os blocos de ficha que nada aponta.", exemplos: ["/manutencao blocos"] },
    { id: "manutencao.limpar-blocos", nome: "manutencao limpar-blocos", categoria: "Manutenção", tipo: "altera", rotina: true,
      resumo: "Recolhe os blocos sem dono e as linhas em branco.",
      impacto: "Gerações ativas, anteriores, recentes e de formato desconhecido ficam.", exemplos: ["/manutencao limpar-blocos"] },
    { id: "manutencao.homebrew", nome: "manutencao homebrew", categoria: "Manutenção", tipo: "consulta",
      resumo: "Conta o que exclusões interrompidas de pacotes e criações deixaram para trás.", exemplos: ["/manutencao homebrew"] },
    { id: "manutencao.limpar-homebrew", nome: "manutencao limpar-homebrew", categoria: "Manutenção", tipo: "altera", rotina: true,
      resumo: "Recolhe as linhas de pacotes e as imagens de criações que não existem mais.",
      impacto: "Nenhuma criação, cópia importada ou pacote existente muda. O que não dá para comprovar que sobrou fica.", exemplos: ["/manutencao limpar-homebrew"] },
    { id: "manutencao.campanhas", nome: "manutencao campanhas", categoria: "Manutenção", tipo: "consulta",
      resumo: "Conta o que campanhas que não existem mais deixaram para trás.", exemplos: ["/manutencao campanhas"] },
    { id: "manutencao.limpar-campanhas", nome: "manutencao limpar-campanhas", categoria: "Manutenção", tipo: "altera", rotina: true,
      resumo: "Recolhe o que campanhas que não existem mais deixaram, termina as exclusões paradas e tira as linhas vagas.",
      impacto: "Nenhuma campanha existente muda. O que não dá para comprovar que sobrou fica.", exemplos: ["/manutencao limpar-campanhas"] },
    { id: "manutencao.limpar-sessoes", nome: "manutencao limpar-sessoes", categoria: "Manutenção", tipo: "altera", rotina: true,
      resumo: "Recolhe as sessões vencidas há mais de 30 dias.", impacto: "Ninguém que esteja conectado é desconectado.", exemplos: ["/manutencao limpar-sessoes"] },
    { id: "rotina.listar", nome: "rotina listar", categoria: "Manutenção", tipo: "consulta", resumo: "Mostra as rotinas em andamento ou interrompidas.", exemplos: ["/rotina listar"] },
    { id: "rotina.retomar", nome: "rotina retomar", categoria: "Manutenção", tipo: "local", resumo: "Continua uma rotina de onde ela parou.",
      impacto: "Os lotes já concluídos não se repetem.", args: [arg("operacao", "operacao", "rotina", { obrigatorio: false })], exemplos: ["/rotina retomar"] },
    { id: "rotina.parar", nome: "rotina parar", categoria: "Manutenção", tipo: "local", resumo: "Interrompe as próximas etapas de uma rotina.",
      impacto: "Não desfaz os lotes concluídos nem o que já foi enviado.", args: [arg("operacao", "operacao", "rotina", { obrigatorio: false })], exemplos: ["/rotina parar"] },
  ];

  COMANDOS.forEach(function (c) { c.args = c.args || []; c.segredos = c.segredos || []; c.exemplos = c.exemplos || []; c.apelidos = c.apelidos || []; });
  var POR_ID = Object.create(null);
  COMANDOS.forEach(function (c) { POR_ID[c.id] = c; });

  /* ---------- texto ---------- */

  function semAcento(v) {
    return String(v === undefined || v === null ? "" : v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  function comAspas(v) {
    var t = String(v);
    return t === "" || /[\s"]/.test(t) ? "\"" + t.replace(/(["\\])/g, "\\$1") + "\"" : t;
  }

  /* Os pedaços do que foi digitado, com a posição de cada um. Dentro de
     aspas valem os espaços; \" e \\ são a aspa e a barra. */
  function separar(texto) {
    var t = String(texto || "");
    var i = 0;
    while (/\s/.test(t.charAt(i))) i++;
    if (t.charAt(i) === "/") i++;
    var pedacos = [];
    while (i < t.length) {
      if (/\s/.test(t.charAt(i))) { i++; continue; }
      var inicio = i, valor = "", aspas = t.charAt(i) === "\"", aberta = aspas;
      if (aspas) {
        i++;
        while (i < t.length) {
          var c = t.charAt(i);
          if (c === "\\" && /["\\]/.test(t.charAt(i + 1))) { valor += t.charAt(i + 1); i += 2; continue; }
          i++;
          if (c === "\"") { aberta = false; break; }
          valor += c;
        }
      } else {
        while (i < t.length && !/\s/.test(t.charAt(i))) { valor += t.charAt(i); i++; }
      }
      pedacos.push({ texto: valor, inicio: inicio, fim: i, aspas: aspas, aberta: aberta });
    }
    return pedacos;
  }

  function nomesDe(c) { return [c.nome].concat(c.apelidos); }

  /* O comando que começa a linha: o nome mais comprido que bate inteiro.
     Devolve { comando, palavras } ou null. */
  function acharComando(palavras) {
    var lidas = palavras.map(semAcento);
    var melhor = null;
    COMANDOS.forEach(function (c) {
      nomesDe(c).forEach(function (nome) {
        var p = nome.split(" ");
        if (p.length > lidas.length || (melhor && melhor.palavras >= p.length)) return;
        if (p.every(function (x, i) { return x === lidas[i]; })) melhor = { comando: c, palavras: p.length };
      });
    });
    return melhor;
  }

  function comandoPorNome(nome) {
    var alvo = semAcento(nome).replace(/^\//, "").replace(/\s+/g, " ").trim();
    return COMANDOS.filter(function (c) { return c.id === alvo || nomesDe(c).indexOf(alvo) >= 0; })[0] || null;
  }

  function sintaxe(c) {
    return "/" + c.nome + c.args.map(function (a) { return " " + marca(a); }).join("");
  }
  function marca(a) {
    var r = a.tipo === "opcao" && a.opcoes.length <= 3 ? a.opcoes.join("|") : a.rotulo;
    return a.obrigatorio ? "<" + r + ">" : "[" + r + "]";
  }

  /* ---------- valores ---------- */

  function catalogo() { return global.RAMATemasDados || null; }

  /* A skin pelo identificador ou, se for único, pelo nome. */
  function acharSkin(valor) {
    var T = catalogo();
    if (!T) return null;
    var direta = T.tema(String(valor));
    if (direta) return direta;
    var alvo = semAcento(valor);
    var iguais = T.lista().filter(function (t) { return semAcento(t.nome) === alvo || t.id === alvo; });
    return iguais.length === 1 ? T.tema(iguais[0].id) : null;
  }

  /* Confere e devolve { ok, valor } ou { ok: false, mensagem }. */
  function conferirValor(a, bruto) {
    var v = String(bruto === undefined || bruto === null ? "" : bruto).trim();
    function nao(m) { return { ok: false, mensagem: m }; }
    if (!v) return a.obrigatorio ? nao("Falta " + a.rotulo + ".") : { ok: true, valor: "" };
    if (v.length > (a.maximo || 200)) return nao("Texto comprido demais em " + a.rotulo + ": até " + (a.maximo || 200) + " caracteres.");
    if (/[\u0000-\u001F\u007F]/.test(v)) return nao("Há um caractere que não pode ser usado em " + a.rotulo + ".");
    if (a.minimo && v.length < a.minimo) return nao("Digite ao menos " + a.minimo + " caracteres em " + a.rotulo + ".");
    /* A planilha leria estes começos como fórmula. */
    if (a.guardado && /^[=+\-@']/.test(v)) return nao("O texto de " + a.rotulo + " não pode começar com “" + v.charAt(0) + "”.");
    if (a.tipo === "login") {
      var l = v.toLowerCase();
      if (!/^[a-z0-9._-]{3,40}$/.test(l)) return nao("Login inválido: de 3 a 40 caracteres, entre letras sem acento, números, ponto, hífen e sublinhado.");
      if (/^[._-]?[\d.e_-]+$/.test(l) || l === "true" || l === "false") return nao("O login precisa de letras: a planilha leria este como número.");
      return { ok: true, valor: l };
    }
    if (a.tipo === "opcao") {
      var o = semAcento(v);
      return a.opcoes.indexOf(o) >= 0 ? { ok: true, valor: o } : nao("“" + a.rotulo + "” aceita: " + a.opcoes.join(", ") + ".");
    }
    if (a.tipo === "codigo") {
      var c = v.replace(/^#/, "").toLowerCase();
      return /^[0-9a-f][0-9a-f-]{5,35}$/.test(c) ? { ok: true, valor: c } : nao("Use o identificador do código (veja em /codigo listar), não o código em si.");
    }
    if (a.tipo === "skin") {
      var s = acharSkin(v);
      return s ? { ok: true, valor: s.id } : nao("Nenhuma skin do catálogo se chama assim. Veja /skin listar.");
    }
    if (a.tipo === "skins") {
      var ids = [], ruim = "";
      v.split(",").map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) {
        var t = acharSkin(x);
        if (!t) ruim = ruim || x; else if (ids.indexOf(t.id) < 0) ids.push(t.id);
      });
      if (ruim) return nao("A skin “" + ruim + "” não está no catálogo. Veja /skin listar.");
      return ids.length ? { ok: true, valor: ids.join(",") } : nao("Informe ao menos uma skin.");
    }
    if (a.tipo === "comando") return comandoPorNome(v) || grupo(v) ? { ok: true, valor: v } : nao("Esse comando não existe. Veja /help.");
    return { ok: true, valor: v };
  }

  function grupo(v) {
    var g = semAcento(v).replace(/^\//, "").trim();
    return COMANDOS.some(function (c) { return c.nome.indexOf(g + " ") === 0; }) ? g : "";
  }

  /* ---------- ler a linha inteira ----------
     { ok, comando, args } ou { ok: false, erro: { tipo, inicio, fim,
     mensagem }, comando }. tipo "incompleto": falta digitar; "invalido":
     o que foi digitado não serve. */
  function interpretar(texto) {
    var t = String(texto || "");
    var p = separar(t);
    function erro(tipo, inicio, fim, mensagem, c) {
      return { ok: false, comando: c || null, erro: { tipo: tipo, inicio: inicio, fim: fim, mensagem: mensagem } };
    }
    if (!p.length) return erro("incompleto", t.length, t.length, "Digite um comando. /help lista todos.");
    var achado = acharComando(p.map(function (x) { return x.texto; }));
    if (!achado) {
      var g = grupo(p[0].texto);
      if (g && p.length === 1) return erro("incompleto", p[0].fim, t.length, "Falta dizer o que fazer com “" + g + "”.");
      var ruim = g ? p[1] : p[0];
      return erro("invalido", ruim.inicio, ruim.fim, (g ? "“" + g + " " + ruim.texto + "”" : "“" + ruim.texto + "”") + " não é um comando. Veja /help.");
    }
    var c = achado.comando;
    var resto = p.slice(achado.palavras);
    var args = {};
    for (var i = 0; i < c.args.length; i++) {
      var a = c.args[i];
      var pedaco = resto[i];
      if (!pedaco) {
        if (a.obrigatorio) return erro("incompleto", t.length, t.length, "Falta " + a.rotulo + (a.ajuda ? " (" + a.ajuda + ")" : "") + ".", c);
        continue;
      }
      if (pedaco.aberta) return erro("incompleto", pedaco.inicio, t.length, "Falta fechar as aspas.", c);
      var fim = pedaco.fim, valor = pedaco.texto;
      if (a.livre && resto.length > i + 1 && !pedaco.aspas) {
        fim = resto[resto.length - 1].fim;
        valor = t.slice(pedaco.inicio, fim);
        resto = resto.slice(0, i + 1);
      }
      var r = conferirValor(a, valor);
      if (!r.ok) return erro("invalido", pedaco.inicio, fim, r.mensagem, c);
      if (r.valor) args[a.id] = r.valor;
    }
    if (resto.length > c.args.length) {
      var sobra = resto[c.args.length];
      return erro("invalido", sobra.inicio, resto[resto.length - 1].fim,
        c.args.length ? "Argumento a mais. Para usar espaços, ponha o texto entre aspas." : "Este comando não leva argumentos.", c);
    }
    return { ok: true, comando: c, args: args };
  }

  /* O servidor confere o pedido já separado em partes. Só entram os
     argumentos que o comando declara. */
  function validar(id, args) {
    var c = POR_ID[String(id || "")];
    if (!c) return { ok: false, mensagem: "Comando desconhecido." };
    var saida = {};
    for (var i = 0; i < c.args.length; i++) {
      var r = conferirValor(c.args[i], (args || {})[c.args[i].id]);
      if (!r.ok) return r;
      if (r.valor) saida[c.args[i].id] = r.valor;
    }
    return { ok: true, comando: c, args: saida };
  }

  /* Os segredos que este comando pede, com estes argumentos. */
  function segredosDe(c, args) {
    return c.segredos.map(function (s) {
      return Object.assign({}, s, { gerado: !!(s.gerado && (args || {})[s.gerado] === "gerado") });
    });
  }
  function conferirSegredo(s, valor) {
    var v = String(valor === undefined || valor === null ? "" : valor);
    if (!v) return "Falta: " + s.rotulo + ".";
    if (s.minimo && v.length < s.minimo) return s.rotulo + ": ao menos " + s.minimo + " caracteres.";
    if (v.length > 200) return s.rotulo + ": até 200 caracteres.";
    if (s.tipo === "codigo" && catalogo() && !catalogo().normalizarCodigo(v)) return "O código usa de 4 a 40 letras e números (espaços, hífens e pontos são ignorados).";
    return "";
  }

  /* ---------- o que sugerir no cursor ----------
     { inicio, fim, parcial, comando, arg, indice, opcoes, remoto }
       inicio/fim  o trecho que o preenchimento substitui
       parcial     o que já está digitado nele, até o cursor
       opcoes      [{ valor, detalhe }] quando dá para saber aqui
       remoto      o tipo a buscar no servidor, quando não dá */
  function analisar(texto, cursor) {
    var t = String(texto || "");
    var pos = cursor === undefined || cursor === null ? t.length : cursor;
    var p = separar(t);
    var k = -1;
    for (var i = 0; i < p.length; i++) if (pos >= p[i].inicio && pos <= p[i].fim) k = i;
    var antes = p.filter(function (x) { return x.fim < pos; });
    var atual = k >= 0 ? p[k] : { texto: "", inicio: pos, fim: pos, aspas: false, aberta: false };
    if (k >= 0) antes = p.slice(0, k);
    var saida = { inicio: atual.inicio, fim: atual.fim, comando: null, arg: null, indice: -1, opcoes: [], remoto: "",
      parcial: parcialDe(t, atual, pos) };

    var achado = antes.length ? acharComando(antes.map(function (x) { return x.texto; })) : null;
    /* Uma palavra só pode ser comando e também grupo ("painel" não é, mas
       "ajuda" é): enquanto couber outra palavra, as duas coisas valem. */
    if (!achado || (achado.palavras === antes.length && achado.comando.args.length === 0)) {
      var opcoes = palavrasSeguintes(antes.map(function (x) { return semAcento(x.texto); }));
      if (opcoes.length || !achado) { saida.opcoes = opcoes; return saida; }
    }
    var c = achado.comando;
    saida.comando = c;
    var n = antes.length - achado.palavras;
    var ultimo = c.args.length - 1;
    if (ultimo >= 0 && c.args[ultimo].livre && n >= ultimo) {
      /* O último argumento vai até o fim da linha. */
      var primeiro = p[achado.palavras + ultimo];
      if (primeiro && !primeiro.aspas && primeiro !== atual) {
        saida.inicio = primeiro.inicio;
        saida.fim = p[p.length - 1].fim;
        saida.parcial = t.slice(primeiro.inicio, pos);
      }
      n = ultimo;
    }
    if (n > ultimo) return saida;
    var a = c.args[n];
    saida.arg = a;
    saida.indice = n;
    if (a.tipo === "opcao") saida.opcoes = a.opcoes.map(function (o) { return { valor: o, detalhe: "" }; });
    else if (a.tipo === "comando") saida.opcoes = COMANDOS.map(function (x) { return { valor: x.nome, detalhe: x.resumo }; });
    else if (a.tipo === "skin" || a.tipo === "skins") {
      if (a.tipo === "skins") {
        var virgula = saida.parcial.lastIndexOf(",");
        if (virgula >= 0) {
          saida.inicio += virgula + 1;
          saida.parcial = saida.parcial.slice(virgula + 1);
          var fimDoItem = t.slice(saida.inicio, saida.fim).indexOf(",");
          if (fimDoItem >= 0) saida.fim = saida.inicio + fimDoItem;
        }
      }
      saida.opcoes = (catalogo() ? catalogo().lista() : []).map(function (s) { return { valor: s.id, detalhe: s.nome }; });
    } else if (a.tipo === "conta" || a.tipo === "codigo" || a.tipo === "ficha" || a.tipo === "operacao") saida.remoto = a.tipo;
    return saida;
  }

  /* O texto do pedaço até o cursor, sem as aspas. */
  function parcialDe(t, atual, pos) {
    if (pos <= atual.inicio) return "";
    var p = separar(t.slice(atual.inicio, pos).replace(/^\//, ""));
    return p.length ? p[0].texto : "";
  }

  function palavrasSeguintes(antes) {
    var vistas = Object.create(null), saida = [];
    COMANDOS.forEach(function (c) {
      [c.nome].forEach(function (nome) {
        var p = nome.split(" ");
        if (p.length <= antes.length || !antes.every(function (x, i) { return p[i] === x; })) return;
        var w = p[antes.length];
        if (vistas[w]) { vistas[w].detalhe = c.categoria; return; }
        vistas[w] = { valor: w, detalhe: p.length === antes.length + 1 ? c.resumo : c.categoria };
        saida.push(vistas[w]);
      });
    });
    return saida;
  }

  /* As opções que combinam com o que já foi digitado: primeiro as que
     começam assim, depois as que contêm. */
  function filtrar(opcoes, parcial) {
    var alvo = semAcento(parcial);
    if (!alvo) return opcoes.slice();
    var comecam = [], contem = [];
    opcoes.forEach(function (o) {
      var v = semAcento(o.valor);
      if (v.indexOf(alvo) === 0) comecam.push(o);
      else if (v.indexOf(alvo) > 0 || semAcento((o.rotulo || "") + " " + (o.detalhe || "")).indexOf(alvo) >= 0) contem.push(o);
    });
    return comecam.concat(contem);
  }

  global.RAMAAdminComandos = {
    CATEGORIAS: CATEGORIAS, COMANDOS: COMANDOS,
    porId: function (id) { return POR_ID[id] || null; },
    porNome: comandoPorNome, grupo: grupo,
    sintaxe: sintaxe, marca: marca, comAspas: comAspas, semAcento: semAcento,
    separar: separar, interpretar: interpretar, validar: validar,
    segredosDe: segredosDe, conferirSegredo: conferirSegredo,
    analisar: analisar, filtrar: filtrar,
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
/* <<< js/admin/comandos.js */
