/* =====================================================================
   R.A.M.A. — os sistemas de RPG (v4.0)
   =====================================================================
   O R.A.M.A. é a plataforma; cada sistema de RPG é um módulo dela. Este
   arquivo é o NÚCLEO que conhece os módulos: o registro central, as
   regras de compatibilidade dos registros antigos e as portas por onde
   o resto do backend pede um comportamento de sistema.

   O QUE É DO NÚCLEO (Codigo.gs, Campanhas.gs, Dados.gs, este arquivo):
   sessão, contas, permissões, compartilhamento, armazenamento em blocos,
   pastas, Homebrew, temas, e a estrutura da campanha — participantes,
   personagens vinculados, rolagens, documentos, notas, capa, marcas e o
   rastreador de combate (ordem, turno, rodada).

   O QUE É DE CADA SISTEMA (um arquivo por sistema):
     Ordem.gs      Ordem Paranormal: resumo de PV/PE/SAN/PD, ajuste de
                   recurso, condições e efeitos contados por turno,
                   Hexatombe, Hacking, perigos complexos e Sincronia.
     Oblivio.gs    Oblívio: a mesa da Testemunha e as operações entre
                   Personas.
     Vampiro.gs    Vampiro: A Máscara (V5): a crônica do Narrador e as
                   operações entre personagens (cópia do motor; v4.1).
     Goblins.gs    Malditos Goblins (3ª ed.): o Covil do mestre e as
                   operações entre goblins e a mesa (cópia do motor; v6.0).
     Brutal.gs     BRUTAL (Corte Rápido): a Mesa da Diretora — o
                   Thriller da campanha, com as rolagens feitas aqui
                   (cópia do motor; v7.0).
     HoraDeAventura.gs  Hora de Aventura: a Mesa de Ooo, com o motor
                   copiado; o estado dos heróis mora na ficha e as
                   operações que mudam várias fichas passam pelo diário.
     Ordem2.gs     Ordem Paranormal RPG II (Experimental): a mesa de
                   Ordem II, com o motor copiado e as fichas alteradas por
                   operação com opId (v9.0). À parte de Ordem.gs.
     Universal.gs  o modelo flexível do R.A.M.A.: atributos e status
                   livres no painel da mesa.

   Nenhum sistema é o padrão dos outros. Cada arquivo de sistema define
   uma função `sistema<Nome>()` que devolve os ganchos dele (ver
   MODULOS_DE_SISTEMA); o núcleo pergunta "qual é o sistema desta ficha
   / desta campanha" aqui e chama o gancho do sistema certo. Um arquivo
   de sistema ausente não derruba nada: as fichas dele continuam abrindo
   e sendo gravadas pelo núcleo, e as ferramentas dele respondem
   'acao_desconhecida' até o arquivo ser instalado.

   Um sistema novo entra assim: uma linha em SISTEMAS_DO_RAMA (e a mesma
   em js/sistemas.js — testes/sistemas-backend.js confere), um arquivo
   com `sistema<Nome>()` e uma linha em MODULOS_DE_SISTEMA.
   ===================================================================== */

/* O registro. É o que o núcleo sabe de cada sistema MESMO sem o arquivo
   dele instalado: o nome, o arquivo, as ferramentas de campanha que ele
   traz sempre e as mecânicas opcionais que o mestre liga e desliga.

     ferramentas   chaves das ferramentas da mesa que o sistema usa:
                   'combate' (o rastreador de combate do núcleo), e as
                   próprias, como 'oblivio' (a mesa da Testemunha).
     mecanicas     mecânicas opcionais de suplemento, cada uma com o
                   próprio "ligada" guardado na aba dela. */
var SISTEMAS_DO_RAMA = [
  { id: 'ordem', nome: 'Ordem Paranormal', arquivo: 'Ordem.gs',
    ferramentas: ['combate', 'condicoes', 'sincronia'], mecanicas: ['hexatombe', 'hacking', 'perigos', 'viagens'] },
  { id: 'ordem2', nome: 'Ordem Paranormal RPG II', arquivo: 'Ordem2.gs',
    ferramentas: ['mesaOrdem2'], mecanicas: [] },
  { id: 'oblivio', nome: 'Oblívio', arquivo: 'Oblivio.gs',
    ferramentas: ['oblivio'], mecanicas: [] },
  { id: 'vampiro', nome: 'Vampiro: A Máscara', arquivo: 'Vampiro.gs',
    ferramentas: ['cronica'], mecanicas: [] },
  { id: 'goblins', nome: 'Malditos Goblins', arquivo: 'Goblins.gs',
    ferramentas: ['covil'], mecanicas: [] },
  { id: 'brutal', nome: 'BRUTAL', arquivo: 'Brutal.gs',
    ferramentas: ['diretora'], mecanicas: [] },
  { id: 'tormenta20', nome: 'Tormenta20', arquivo: 'Tormenta20.gs',
    ferramentas: ['mesaT20'], mecanicas: [] },
  { id: 'hda', nome: 'Hora de Aventura', arquivo: 'HoraDeAventura.gs',
    ferramentas: ['mesaHda'], mecanicas: [] },
  { id: 'universal', nome: 'Universal', arquivo: 'Universal.gs',
    ferramentas: ['combate'], mecanicas: [] },
];

/* Os suplementos de cada sistema (v6.1) — o mesmo cadastro de
   js/suplementos.js (testes/sistemas-backend.js confere): id estável e as
   fontes de conteúdo. `ferramentas`: as da mesa que pertencem a ele.
   Disponibilidade de conteúdo, não posse de livro: desligar na campanha
   impede INICIAR e operar as ferramentas do suplemento; ler o que já foi
   registrado continua permitido. */
var SUPLEMENTOS_DO_RAMA = {
  ordem: [
    { id: 'ordem.sah', fontes: ['SAH'], ferramentas: [] },
    { id: 'ordem.as1', fontes: ['AS1'], ferramentas: [] },
    { id: 'ordem.as2', fontes: ['AS2'], ferramentas: ['hexatombe'] },
    { id: 'ordem.as3', fontes: ['AS3'], ferramentas: [] },
    { id: 'ordem.as4', fontes: ['AS4'], ferramentas: ['hacking'] },
    { id: 'ordem.as5', fontes: ['AS5'], ferramentas: ['perigos', 'sincronia'] },
    { id: 'ordem.as6', fontes: ['AS6'], ferramentas: [] },
    { id: 'ordem.as7', fontes: ['AS7'], ferramentas: [] },
    { id: 'ordem.as9', fontes: ['AS9'], ferramentas: [] },
    { id: 'ordem.as11', fontes: ['AS11'], ferramentas: ['viagens'] },
    { id: 'ordem.extra', fontes: ['EXTRA'], ferramentas: [] },
  ],
};

/* null (ausente: todos ligados, como antes da v6.1) ou a lista dos ids
   conhecidos. Lista vazia continua vazia: só o livro básico. */
function normalizarSelecaoDeSuplementos(sistemaId, valor) {
  if (!Array.isArray(valor)) return null;
  var validos = (SUPLEMENTOS_DO_RAMA[sistemaId] || []).map(function (s) { return s.id; });
  return valor.filter(function (v, i, t) { return typeof v === 'string' && validos.indexOf(v) >= 0 && t.indexOf(v) === i; });
}

/* O mapa da campanha, por sistema: só sistemas com suplementos e só o
   que veio como lista. Trocar o sistema não apaga o do outro. */
function normalizarMapaDeSuplementos(mapa) {
  var saida = {};
  if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) return saida;
  Object.keys(SUPLEMENTOS_DO_RAMA).forEach(function (s) {
    if (Object.prototype.hasOwnProperty.call(mapa, s)) {
      var n = normalizarSelecaoDeSuplementos(s, mapa[s]);
      if (n) saida[s] = n;
    }
  });
  return saida;
}

function suplementoDaFerramenta(sistemaId, chave) {
  return (SUPLEMENTOS_DO_RAMA[sistemaId] || []).filter(function (s) { return s.ferramentas.indexOf(chave) >= 0; })[0] || null;
}

/* A porta das ferramentas de suplemento: a campanha desligou o
   suplemento? Então nada de iniciar nem operar (`estado.ativo === false`,
   desligar a mecânica, continua permitido). Devolve null ou o erro. */
function exigirSuplemento(ctx, chave, corpo) {
  var dados = lerJson(ctx.campanha.dadosJson, {});
  var sistema = sistemaDaCampanha(ctx.campanha, dados).id;
  var sup = suplementoDaFerramenta(sistema, chave);
  if (!sup) return null;
  var mapa = normalizarMapaDeSuplementos(dados.suplementos);
  var sel = Object.prototype.hasOwnProperty.call(mapa, sistema) ? mapa[sistema] : null;
  if (!sel || sel.indexOf(sup.id) >= 0) return null;
  if (corpo && corpo.estado && typeof corpo.estado === 'object' && corpo.estado.ativo === false) return null;
  return { ok: false, erro: 'suplemento_desligado', suplemento: sup.id, ferramenta: chave };
}

/* Os ganchos de cada sistema, pedidos ao arquivo dele só quando usados:
   o Apps Script avalia os arquivos numa ordem que não controlamos, e
   uma tabela montada no carregamento poderia apontar para funções que
   ainda não existem. */
var MODULOS_DE_SISTEMA = {
  ordem: function () { return typeof sistemaOrdem === 'function' ? sistemaOrdem() : null; },
  oblivio: function () { return typeof sistemaOblivio === 'function' ? sistemaOblivio() : null; },
  vampiro: function () { return typeof sistemaVampiro === 'function' ? sistemaVampiro() : null; },
  goblins: function () { return typeof sistemaGoblins === 'function' ? sistemaGoblins() : null; },
  brutal: function () { return typeof sistemaBrutal === 'function' ? sistemaBrutal() : null; },
  tormenta20: function () { return typeof sistemaTormenta20 === 'function' ? sistemaTormenta20() : null; },
  hda: function () { return typeof sistemaHda === 'function' ? sistemaHda() : null; },
  ordem2: function () { return typeof sistemaOrdem2 === 'function' ? sistemaOrdem2() : null; },
  universal: function () { return typeof sistemaUniversal === 'function' ? sistemaUniversal() : null; },
};

/* ---------------------------------------------------------------------
   AS REGRAS DE COMPATIBILIDADE — os únicos lugares que decidem o
   sistema de um registro que não o diz. São exceções históricas,
   escritas aqui de propósito, e NUNCA o padrão de um registro novo:
   ficha nova nasce com `tipoFicha`, campanha nova com `sistema`.
   --------------------------------------------------------------------- */

/* Ficha sem tipoFicha: gravada antes do campo existir (v2.x), quando o
   modelo flexível era o único. É o mesmo que o site faz (js/ficha.js). */
var SISTEMA_DAS_FICHAS_ANTIGAS = 'universal';

/* Campanha sem `sistema`: criada antes da v4.0. Todas as ferramentas de
   mesa que existiam eram de Ordem Paranormal, menos a mesa de Oblívio
   (v3.0), que se ligava numa chave da própria aba. Com essa chave
   ligada, a campanha joga Oblívio; sem ela, Ordem. Ler não grava nada:
   o sistema só fica escrito quando o mestre salva as configurações. */
function sistemaDeCampanhaAntiga(campanhaId) {
  return mesaDeOblivioLigadaNaV3(campanhaId) ? 'oblivio' : 'ordem';
}

/* A chave da v3.0 (CAMPANHA_OBLIVIO.ativo), lida sem o Oblivio.gs. */
function mesaDeOblivioLigadaNaV3(campanhaId) {
  return !!ABAS.CAMPANHA_OBLIVIO && mesaLigada(ABAS.CAMPANHA_OBLIVIO, campanhaId);
}

/* --------------------------------------------------------------------- */

function idDeSistema(valor) {
  if (valor === undefined || valor === null) return '';
  return String(valor).trim().toLowerCase().slice(0, 40);
}

function sistemaDoRegistro(id) {
  var alvo = idDeSistema(id);
  for (var i = 0; i < SISTEMAS_DO_RAMA.length; i++) {
    if (SISTEMAS_DO_RAMA[i].id === alvo) return SISTEMAS_DO_RAMA[i];
  }
  return null;
}

function sistemaConhecido(id) {
  return !!sistemaDoRegistro(id);
}

/* Os ganchos do sistema, ou null (sistema desconhecido, ou arquivo dele
   não instalado). Calculado uma vez por execução. */
function moduloDoSistema(id) {
  var alvo = idDeSistema(id);
  if (!Object.prototype.hasOwnProperty.call(MODULOS_DE_SISTEMA, alvo)) return null;
  var e = exec();
  if (!e.modulosDeSistema) e.modulosDeSistema = {};
  if (!Object.prototype.hasOwnProperty.call(e.modulosDeSistema, alvo)) {
    e.modulosDeSistema[alvo] = MODULOS_DE_SISTEMA[alvo]() || null;
  }
  return e.modulosDeSistema[alvo];
}

/* O sistema de uma ficha, como ela diz — para o índice da página
   Personagens. Ficha antiga fica vazia (quem lê aplica a regra de
   compatibilidade); um id que nenhuma versão conhece fica como veio,
   aparado: não some da lista nem é trocado por outro. */
function sistemaDaFicha(ficha) {
  return idDeSistema(ficha && ficha.tipoFicha);
}

/* O sistema que vale para a ficha: o que ela diz, ou o das fichas
   antigas. Desconhecido continua desconhecido — nunca vira Universal. */
function sistemaEfetivoDaFicha(ficha) {
  return sistemaDaFicha(ficha) || SISTEMA_DAS_FICHAS_ANTIGAS;
}

/* O módulo de uma ficha, só se ela tem o bloco do sistema dela. */
function moduloDaFicha(ficha) {
  var m = moduloDoSistema(sistemaEfetivoDaFicha(ficha));
  return m && (!m.fichaDoSistema || m.fichaDoSistema(ficha)) ? m : null;
}

/* O sistema de uma campanha: { id, herdado }. `herdado` diz que ele veio
   da regra de compatibilidade (a campanha ainda não o diz). Um id que
   esta versão não conhece fica como está — nunca cai na regra antiga. */
function sistemaDaCampanha(registro, dados) {
  var d = dados || lerJson(registro && registro.dadosJson, {});
  var dito = idDeSistema(d && d.sistema);
  if (dito) return { id: dito, herdado: false, conhecido: sistemaConhecido(dito) };
  return { id: sistemaDeCampanhaAntiga(registro.id), herdado: true, conhecido: true };
}

function sistemaTemFerramenta(sistemaId, chave) {
  var s = sistemaDoRegistro(sistemaId);
  return !!s && (s.ferramentas.indexOf(chave) >= 0 || s.mecanicas.indexOf(chave) >= 0);
}

/* De que sistema é uma ferramenta ou mecânica de campanha. */
function sistemaDaFerramenta(chave) {
  for (var i = 0; i < SISTEMAS_DO_RAMA.length; i++) {
    var s = SISTEMAS_DO_RAMA[i];
    if (s.ferramentas.indexOf(chave) >= 0 || s.mecanicas.indexOf(chave) >= 0) return s.id;
  }
  return '';
}

/* A porta das ferramentas de sistema numa campanha: a ferramenta só
   responde se é do sistema que a campanha usa agora. A de outro sistema
   fica SUSPENSA — nada é apagado, e voltar ao sistema dela a devolve
   como estava. Devolve null (pode seguir) ou o erro. */
function exigirFerramenta(ctx, chave) {
  var atual = sistemaDaCampanha(ctx.campanha).id;
  if (sistemaTemFerramenta(atual, chave)) return null;
  return { ok: false, erro: 'outro_sistema', sistema: atual, ferramenta: chave };
}

/* As mecânicas de uma campanha, para ler_campanha: as do sistema atual
   (ligada ou não) e as GUARDADAS — de outro sistema, com estado
   gravado, suspensas até a campanha voltar a ele. */
function mecanicasDaCampanha(campanhaId, sistemaId) {
  var saida = { ligadas: {}, guardadas: [] };
  SISTEMAS_DO_RAMA.forEach(function (s) {
    var m = moduloDoSistema(s.id);
    var estados = (m && m.estadoDasMecanicas) || {};
    s.mecanicas.concat(s.ferramentas).forEach(function (chave) {
      var temEstado = estados[chave];
      if (s.id === sistemaId) {
        if (s.mecanicas.indexOf(chave) >= 0) saida.ligadas[chave] = typeof temEstado === 'function' ? !!temEstado(campanhaId) : false;
        else saida.ligadas[chave] = true;
        return;
      }
      if (typeof temEstado === 'function' && temEstado(campanhaId)) saida.guardadas.push(chave);
    });
  });
  return saida;
}

/* As ações que os arquivos de sistema trazem. O Codigo.gs junta estas às
   do núcleo em rotaDe(). */
function rotasDosSistemas() {
  var saida = {};
  SISTEMAS_DO_RAMA.forEach(function (s) {
    var m = moduloDoSistema(s.id);
    if (!m || typeof m.rotas !== 'function') return;
    var rotas = m.rotas();
    Object.keys(rotas).forEach(function (chave) { saida[chave] = rotas[chave]; });
  });
  return saida;
}

/* Os campos de ajuste rápido que os sistemas acrescentam aos do núcleo
   (status e atributo): { alvo: [campos] }. */
function ajustesDosSistemas() {
  var saida = {};
  SISTEMAS_DO_RAMA.forEach(function (s) {
    var m = moduloDoSistema(s.id);
    var ajustes = (m && m.ajustes) || {};
    Object.keys(ajustes).forEach(function (alvo) { saida[alvo] = { sistema: s.id, def: ajustes[alvo] }; });
  });
  return saida;
}
