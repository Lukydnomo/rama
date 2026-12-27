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
