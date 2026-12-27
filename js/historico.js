/* =====================================================================
   R.A.M.A. — histórico de rolagens
   ---------------------------------------------------------------------
   O ponto ÚNICO por onde uma rolagem vira linha no histórico da
   campanha.

   O sistema já tinha um funil para MOSTRAR rolagens: tudo o que rola
   passa por RAMARolagens.mostrar(). Este módulo se pendura nesse mesmo
   funil, e é por isso que ficha-pericias.js, ficha-geral.js e
   ficha-inventario.js não têm — e não devem ter — uma linha sequer de
   código de histórico. Espalhar isso por quatro arquivos garantiria que
   o quinto esquecesse.

       ação rolável
             ↓
       motor de dados (rola UMA vez)
             ↓
       resultado ──┬── RAMARolagens.mostrar()  → aparece na tela
                   └── RAMAHistorico.registrar() → sobe, se houver campanha

   ---------------------------------------------------------------------
   A ROLAGEM ACONTECE UMA VEZ SÓ
   ---------------------------------------------------------------------

   O resultado já existe quando chega aqui. Se a gravação falhar, o que
   se repete é o ENVIO — nunca o sorteio. O número que a mesa viu na
   tela é o número que vai para o histórico, aconteça o que acontecer
   com a rede.

   E cada rolagem carrega um id gerado no momento em que ela aconteceu.
   Esse id acompanha todas as retentativas, e é ele que faz o servidor
   reconhecer a segunda chegada como repetição em vez de criar uma
   segunda linha. Gerar um id novo ao repetir seria o mesmo que rolar de
   novo, com um disfarce.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;

  /* Onde estamos. Preenchido pela ficha quando ela sabe a que campanha
     o personagem pertence; vazio quando o personagem não está em mesa
     nenhuma — e aí nada é registrado. `oculta()` diz se, na hora, o que o
     mestre rola está escondido da mesa. */
  var contexto = { campanhaId: null, personagemId: null, oculta: null };

  /* Envios que ainda não confirmaram. Cada um guarda o resultado PRONTO
     e a procedência dele: a campanha, a conta e a visibilidade de quando
     aconteceu. A ficha que troca de mesa e a conta que troca neste
     navegador não mudam de quem é o que já foi rolado. Nenhum guarda
     "como rolar de novo". */
  var fila = [];
  /* As que não vão entrar mais, até alguém ser avisado. */
  var perdidas = [];

  /* As rolagens que nasceram NESTA página (v2.40). Quando a campanha
     traz a confirmação do servidor, quem rolou já viu o próprio cartão:
     não recebe uma segunda cópia. */
  var daqui = {};
  var enviando = false;
  var tentativas = 0;

  var ESPERAS = [1500, 4000, 10000, 20000];
  /* Quantas vezes uma rolagem nova vai de novo por causa de uma limpeza. Uma
     basta; mais, só com o histórico sendo limpo entre um envio e outro. */
  var MAX_LIMPEZAS = 3;
  /* campanha → a última limpeza de que o servidor falou a esta página. */
  var limpas = {};

  function configurar(dados) {
    contexto.campanhaId = (dados && dados.campanhaId) || null;
    contexto.personagemId = (dados && dados.personagemId) || null;
    contexto.oculta = (dados && dados.oculta) || null;
  }

  function contaAtual() {
    var a = global.RAMAAuth && global.RAMAAuth.agente && global.RAMAAuth.agente();
    return a ? String(a.id) : "";
  }

  function emCampanha() { return !!contexto.campanhaId; }

  /* registrar(resultado, { tipo, nome, personagemId, aoGravar })

     `resultado` é o que o motor devolveu, inteiro: expressão, dados
     sorteados, natural, parcelas e total. Guardar tudo permite
     reconstruir na tela do histórico exatamente o que a mesa viu, em
     vez de um total sem procedência. `aoGravar()` é chamada quando ela
     entra. */
  function registrar(resultado, opcoes) {
    if (!emCampanha() || !resultado) return null;

    var o = opcoes || {};

    var rolagem = {
      id: "rol-" + U.uuid(),
      campanhaId: contexto.campanhaId,
      conta: contaAtual(),
      personagemId: o.personagemId !== undefined ? o.personagemId : contexto.personagemId,
      tipo: o.tipo || resultado.tipo || "rolagem",
      nome: o.nome || resultado.nome || "Rolagem",
      dados: dadosDe(resultado, o),
    };
    if (contexto.oculta && contexto.oculta()) rolagem.dados.oculta = true;
    if (o.aoGravar) rolagem.aoGravar = o.aoGravar;

    /* Quem rola continua na mesa: um aviso para repetir a exclusão dela já
       não vale. */
    if (global.RAMAApi.superarDecisao) global.RAMAApi.superarDecisao(rolagem.campanhaId, "exclusao");

    daqui[rolagem.id] = true;
    fila.push(rolagem);
    escoar();

    return rolagem.id;
  }

  /* ---------------------------------------------------------------
     O QUE VAI COM A ROLAGEM, E O QUE VOLTA
     ---------------------------------------------------------------
     dadosDe() monta o registro e paraExibir() o lê de volta — o mesmo
     par para a ficha, a rolagem livre da campanha, a notificação
     recebida e o histórico. Um campo que falte numa das pontas é uma
     mesa vendo um resultado diferente do de quem rolou.

     Os campos além do total são opcionais: registro antigo não os tem,
     e quem apresenta mostra o que existe.

     As notas do cartão ("munição gasta", "restrição da condição") NÃO
     vão: são da tela de quem rolou, e enviá-las passaria a mostrar à
     mesa um texto que ela nunca viu. */
  var MAX_FACES_ENVIADAS = 200;
  var MAX_REPETICOES = 20;
  var MAX_TOTAL_TEXTO = 600;
  /* A célula da planilha aceita 45.000 caracteres (MAX_CELULA). */
  var MAX_REGISTRO = 40000;
  var MARCAS = { fome: 1, explosao: 1, descartado: 1, critico: 1 };

  function marcasLimpas(lista) {
    return lista.slice(0, MAX_FACES_ENVIADAS).map(function (m) { return Object.prototype.hasOwnProperty.call(MARCAS, String(m)) ? m : ""; });
  }

  /* Corta entre dois resultados, nunca no meio de um número. */
  function textoCurto(texto) {
    var s = String(texto);
    if (s.length <= MAX_TOTAL_TEXTO) return s;
    var ate = s.lastIndexOf(" · ", MAX_TOTAL_TEXTO - 2);
    return s.slice(0, ate > 0 ? ate : MAX_TOTAL_TEXTO - 2) + " …";
  }

  function dadosDe(resultado, opcoes) {
    var r = resultado || {}, o = opcoes || {};
    var d = {
      expressao: r.expressao || "",
      rolagens: (r.rolagens || []).slice(0, MAX_FACES_ENVIADAS),
      natural: r.natural !== undefined ? r.natural : null,
      total: r.total !== undefined ? r.total : null,
      selecao: r.selecao || null,
      parcelas: r.parcelas || [],
      critico: !!o.critico,
      totalTexto: r.totalTexto ? textoCurto(r.totalTexto) : undefined,
    };
    /* A aparência do momento (tema de dados ou cores do padrão) vai com o
       resultado: os outros veem o dado de quem rolou, e uma troca de tema
       depois não muda o passado. O servidor confere de novo. */
    if (o.aparencia) d.aparencia = o.aparencia;
    /* Marcas por face (v5.0: os dados de Fome de Vampiro; v6.0: os dados
       de explosão de Malditos Goblins; v9.21.0: descartado e crítico). */
    if (Array.isArray(r.marcas)) d.marcas = marcasLimpas(r.marcas);
    if (r.fate) d.fate = true;
    if (typeof r.sucesso === "boolean") d.sucesso = r.sucesso;
    if (Array.isArray(r.repeticoes)) d.repeticoes = r.repeticoes.slice(0, MAX_REPETICOES);
    if (Array.isArray(r.rodadas)) {
      d.rodadas = r.rodadas.slice(0, MAX_REPETICOES);
      d.vereditos = vereditosDe(d.rodadas);
    }
    return caber(d);
  }

  /* O resultado da comparação de cada execução, numa letra por posição:
     "s" sucesso, "f" falha, "-" sem comparação ("sffs"). É o que o motor
     decidiu, nunca refeito na leitura: sobrevive quando caber() tira as
     faces e corta as contas. Sem comparação nenhuma, o campo não existe. */
  function vereditosDe(rodadas) {
    var letras = rodadas.map(function (rd) { return !rd || typeof rd.sucesso !== "boolean" ? "-" : rd.sucesso ? "s" : "f"; }).join("");
    return /[sf]/.test(letras) ? letras : undefined;
  }

  /* Uma fórmula enorme (20 vezes 1.200 dados) não cabe na planilha. Os
     resultados e os vereditos sempre vão; o que sai, nesta ordem, são as faces por
     execução (a conta escrita de cada uma diz o mesmo) e o fim das
     contas compridas — e o registro diz que foi resumido. */
  function caber(d) {
    if (JSON.stringify(d).length <= MAX_REGISTRO) return d;
    if (d.rodadas) {
      d.rodadas = undefined;
      if (JSON.stringify(d).length <= MAX_REGISTRO) return d;
    }
    var cota = Math.floor((MAX_REGISTRO - 8000) / Math.max(1, d.parcelas.length));
    d.parcelas = d.parcelas.map(function (p) {
      var s = String(p.detalhe || "");
      return s.length > cota ? Object.assign({}, p, { detalhe: s.slice(0, Math.max(0, cota)) + " …" }) : p;
    });
    d.resumida = true;
    return d;
  }

  /* O registro (de qualquer versão) no formato que o cartão entende. */
  function paraExibir(registro, tipo) {
    var res = registro && typeof registro === "object" ? registro : {};
    function lista(v) { return Array.isArray(v) ? v : undefined; }
    return {
      tipo: tipo,
      expressao: res.expressao || "",
      rolagens: lista(res.rolagens) || [],
      marcas: lista(res.marcas),
      fate: res.fate === true || undefined,
      natural: res.natural !== null ? res.natural : undefined,
      total: res.total,
      totalTexto: res.totalTexto || undefined,
      sucesso: typeof res.sucesso === "boolean" ? res.sucesso : undefined,
      repeticoes: lista(res.repeticoes),
      rodadas: lista(res.rodadas),
      vereditos: typeof res.vereditos === "string" && /^[sf-]{1,20}$/.test(res.vereditos) ? res.vereditos : undefined,
      parcelas: lista(res.parcelas) || [],
      resumida: res.resumida === true || undefined,
    };
  }

  /* O HISTÓRICO QUE FOI LIMPO COM UMA ROLAGEM NA FILA
     ---------------------------------------------------------------
     Cada rolagem leva a hora do servidor que a página conhecia quando ela saiu
     (`visto`); as repetições dela, a mesma. O servidor recusa a que saiu antes
     da última limpeza e que ele não tem mais (`historico_limpo`).

     A que teve um envio sem resposta pode ser justamente uma que a limpeza
     apagou: sai da fila, e quem rolou é avisado. A que com certeza nunca
     chegou — rolada agora, por uma página que não sabia da limpeza, ou
     guardada enquanto não havia internet — é nova no histórico: vai de novo,
     com a hora de agora. */

  /* Por que uma rolagem não entra mais, dito a quem rolou. Vazio: a falha
     é passageira, e o envio se repete. */
  function motivoDefinitivo(erro) {
    if (erro === "conta_mudou") return "outra conta entrou neste navegador";
    if (erro === "nao_encontrado" || erro === "sem_permissao") return "a campanha foi excluída, ou a ficha ou a sua conta não pode registrar nela";
    if (erro === "historico_limpo") return "ele foi limpo enquanto ela era enviada";
    if (erro === "dados_invalidos" || erro === "dados_grandes") return "o servidor não aceitou o registro";
    return global.RAMAApi.ehErroDeSessao(erro) ? "a sua sessão terminou" : "";
  }

  /* Um aviso só, para tudo o que ficou de fora de uma vez. A que teve um
     envio sem resposta pode ter entrado naquele. */
  function avisarPerdidas() {
    var p = perdidas.splice(0, perdidas.length);
    if (!p.length || !global.RAMAUI) return;
    var motivos = p.map(function (x) { return x.motivo; }).filter(function (m, i, lista) { return lista.indexOf(m) === i; });
    var incerta = p.some(function (x) { return x.incerta; }), uma = p.length === 1;
    global.RAMAUI.avisoAtencao((uma ? "A rolagem “" + p[0].nome + "”" : p.length + " rolagens") +
      (incerta ? (uma ? " pode não ter entrado" : " podem não ter entrado") : (uma ? " não entrou" : " não entraram")) +
      " no histórico da campanha: " + motivos.join("; ") + ". O resultado que saiu continua valendo.", { duracao: 10000 });
  }

  /* A primeira da fila teve desfecho. */
  function proxima() {
    fila.shift();
    tentativas = 0;
    if (fila.length) escoar();
    else avisarPerdidas();
  }

  async function escoar() {
    if (enviando || !fila.length) return;
    enviando = true;

    var rolagem = fila[0];
    var conta = contaAtual();
    /* Sem internet, o pedido nem sai. */
    var semRede = !!global.navigator && global.navigator.onLine === false;
    if (!rolagem.incerta && global.RAMAApi.horaDoServidor) rolagem.visto = Math.max(rolagem.visto || 0, global.RAMAApi.horaDoServidor(), limpas[rolagem.campanhaId] || 0);

    var r;
    try {
      r = conta && conta !== rolagem.conta
        ? { ok: false, erro: "conta_mudou" }
        : await global.RAMAApi.registrarRolagem(rolagem.campanhaId, rolagem);
    } catch (e) {
      r = { ok: false, erro: "sem_conexao" };
    }

    enviando = false;

    if (r && r.ok) {
      proxima();
      if (rolagem.aoGravar) rolagem.aoGravar();
      return;
    }

    if (r && r.repetiuNaRede) rolagem.incerta = true;
    if (r && r.erro === "historico_limpo" && !rolagem.incerta && r.dados && (rolagem.limpezas = (rolagem.limpezas || 0) + 1) <= MAX_LIMPEZAS) {
      limpas[rolagem.campanhaId] = Number(r.dados.limpoEm) || 0;
      escoar();
      return;
    }

    /* Insistir não resolve, e a fila cresceria para sempre. O resultado
       continua na tela — ele só não entrou no histórico. */
    var motivo = r && motivoDefinitivo(r.erro);
    if (motivo) {
      console.warn("[R.A.M.A. · histórico] rolagem descartada:", r.erro, rolagem.id);
      perdidas.push({ nome: rolagem.nome, motivo: motivo, incerta: rolagem.incerta });
      proxima();
      return;
    }

    /* Falha passageira. Espera e tenta o MESMO envio, com o MESMO id. */
    if (!r || (r.erro !== "ocupado" && !(semRede && r.erro === "sem_conexao"))) rolagem.incerta = true;
    avisarPerdidas();
    tentativas++;
    var espera = ESPERAS[Math.min(tentativas - 1, ESPERAS.length - 1)];

    if (tentativas === 1) {
      console.info("[R.A.M.A. · histórico] envio adiado; o resultado continua na tela");
    }

    setTimeout(escoar, espera);
  }

  /* A rede voltou: escoa o que ficou para trás. */
  global.addEventListener("online", function () {
    tentativas = 0;
    escoar();
  });

  global.RAMAHistorico = {
    configurar: configurar,
    emCampanha: emCampanha,
    registrar: registrar,
    dadosDe: dadosDe,
    paraExibir: paraExibir,
    foiDaqui: function (id) { return !!daqui[id]; },
    pendentes: function () { return fila.length; },
    contexto: function () { return { campanhaId: contexto.campanhaId, personagemId: contexto.personagemId }; },
  };
})(window);
