/* =====================================================================
   R.A.M.A. — Ordem Paranormal · regras opcionais
   =====================================================================
   As regras do capítulo "Novas Regras Opcionais" do Sobrevivendo ao
   Horror (SAH p.98-123), uma chave por regra — e as do pacote Arquivos
   Secretos 1 (AS1 p. 56-59), que seguem as mesmas três decisões.

   ---------------------------------------------------------------------
   TRÊS DECISÕES QUE ESTE ARQUIVO TOMA, E POR QUÊ
   ---------------------------------------------------------------------

   1. UMA CHAVE POR REGRA, NUNCA UMA POR LIVRO.

      "Ligar o Sobrevivendo ao Horror" não é uma opção que exista: são
      dez regras independentes, que o próprio livro apresenta como
      independentes, e a mesa que quer Ferimentos Debilitantes não
      necessariamente quer Combate Narrativo.

   2. TODAS COMEÇAM DESLIGADAS.

      O livro é explícito: "as regras opcionais são exatamente isso —
      opcionais! Use-as apenas se quiser" (SAH p.99). E: "O Livro de
      Regras de Ordem Paranormal RPG continua sendo a versão padrão e
      oficial do jogo" (SAH p.98).

   3. REGRA OBRIGATÓRIA NÃO VIRA OPCIONAL POR SER DIFÍCIL.

      Nada que o livro básico apresenta como regra padrão aparece aqui.
      Se uma mecânica obrigatória ainda não está implementada, ela está
      registrada como pendência em docs/ORDEM-REGRAS.md — não disfarçada
      de escolha da mesa.

      Uma exceção, decidida pela mesa: a afinidade. O livro pede escolher
      o poder uma segunda vez (OPRPG p.114); aqui os poderes do elemento
      passam sozinhos para a versão com afinidade, e a regra do livro é
      que se liga (`afinidadeSegundaEscolha`).

   ---------------------------------------------------------------------
   O QUE `afetaFicha` SIGNIFICA
   ---------------------------------------------------------------------

   Algumas destas regras mudam a ficha; outras mudam só a mesa. Jogando
   sem Mapa e Combate Narrativo são regras de condução de cena: elas não
   acrescentam campo nenhum e não mudam conta nenhuma.

   Elas continuam listadas, porque uma mesa que as usa quer registrar
   isso em algum lugar — mas vêm marcadas, para ninguém ligar esperando
   que a ficha mude e achar que quebrou.
   ===================================================================== */

(function (global) {
  "use strict";

  var SAH = "SAH";
  var OPRPG = "OPRPG";
  var AS1 = "AS1";
  var AS2 = "AS2";
  var AS3 = "AS3";
  var AS5 = "AS5";
  var AS6 = "AS6";
  var AS7 = "AS7";

  /* Cada regra:

       chave           identificador estável, nunca o nome exibido
       nome            como aparece na tela
       resumo          uma frase sobre o que a regra faz
       fonte/pagina    de onde ela saiu
       efeito          o que muda NA FICHA, em português
       afetaFicha      false para regra que não muda campo nem conta
       progressao      true para regra que troca o TRILHO de progressão
                       (o que decide PV, PE, Sanidade e as etapas). A
                       criação guiada mostra estas na revisão, antes das
                       pendências: decidir depois de fazer a progressão
                       inteira seria refazê-la
       automacao       "calculo" | "parcial" | "informacao"
       parametros      campos que aparecem DEPOIS de ligar
       depende         chaves de outras regras exigidas
       incompativel    chaves de regras que não convivem com esta
       consequencias   o que avisar antes de ligar numa ficha preenchida
       fa              (AS6) conteúdo de fã publicado num pacote oficial:
                       { autor, aviso } — a tela diz que não é oficial
       alternativas    a chave é uma ESCOLHA entre duas regras com nome
                       ([{ valor, nome, texto }]), e não um ligar/desligar
       aoDesligar      o que dizer ao desligar, quando desligada não é o
                       livro básico
       naoOficial      (AS7) regra que o próprio pacote chama de não
                       oficial e não canônica, sem autor de fã:
                       { aviso, procedencia } — a tela diz isso
  */
  var REGRAS = [
    {
      chave: "nexExperiencia",
      nome: "NEX & Experiência",
      resumo: "Separa o nível de experiência do nível de exposição paranormal.",
      fonte: SAH, pagina: 98,
      afetaFicha: true,
      progressao: true,
      automacao: "calculo",
      efeito:
        "Nível e NEX passam a ser dois campos independentes. O NÍVEL manda na " +
        "progressão: PV, PE, Sanidade, habilidades de classe, grau de treinamento e " +
        "efeitos de origem baseados em NEX. O NEX passa a medir só exposição, e " +
        "continua valendo para afinidade elemental, poderes paranormais e imunidade " +
        "à Presença Perturbadora. 1 nível equivale a 5% de NEX.",
      parametros: [
        { chave: "nivel", rotulo: "Nível de experiência", tipo: "numero", minimo: 1, maximo: 20,
          ajuda: "Todo personagem começa em nível 1. Sobe 1 onde subiria 5% de NEX." },
        { chave: "nex", rotulo: "NEX por exposição (%)", tipo: "numero", minimo: 0, maximo: 99,
          ajuda: "Começa em 0%. Sobe por exposição: moderada +1%, profunda +2%, total +5%. " +
                 "Aprender um ritual soma o círculo dele." },
      ],
      depende: [],
      incompativel: ["evolucaoPatentes"],
      consequencias: [
        "O NEX deixa de controlar PV, PE, Sanidade e habilidades de classe. Quem passa " +
        "a controlar é o nível de experiência.",
        "O nível começa valendo o equivalente ao NEX atual, e o NEX é preservado como está. " +
        "Nada é convertido, removido nem reconfigurado.",
        "Pré-requisitos escritos em NEX passam a ser lidos em nível: NEX 30% vira nível 6.",
        "Poderes paranormais continuam olhando para o NEX, não para o nível.",
      ],
    },

    /* Personagens de Idade Variada (OPRPG p. 172-174): a idade em anos e
       a faixa decidem benefícios e restrições. As regras estão em
       js/ordem/idade.js; a idade fica em ordem.idade e é editada no
       cartão desta regra e na primeira etapa da criação. */
    {
      chave: "idadeVariada",
      nome: "Personagens de Idade Variada",
      resumo: "A idade do personagem (Criança a Idoso) muda a criação e a ficha.",
      fonte: OPRPG, pagina: 172,
      afetaFicha: true,
      automacao: "parcial",
      efeito:
        "Criança (9–12): Força e Vigor começam em 0 (até 1), deslocamento 6 m, tamanho Pequeno, um benefício da origem, " +
        "+2 Defesa e +5 em testes de resistência. Adolescente (13–16): Força começa em 0 (até 2), dois benefícios da origem, +5 PE. " +
        "Jovem (17–24): criação normal. Adulto (25–44): Vivência (um poder de classe a mais) e uma desvantagem. " +
        "Maduro (45–64): NEX inicial +5% e duas desvantagens. Idoso (65+): NEX inicial +10%, três desvantagens e Decrepitude. " +
        "Com Nível + NEX, os bônus iniciais viram +1 e +2 níveis, sem exposição. Mundano, Sobrevivente e Evolução por " +
        "Patentes: a idade é só informativa.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [
        "A idade passa a valer pela faixa: benefícios, restrições e desvantagens de idade entram nas contas da ficha.",
        "Os bônus iniciais (NEX ou nível, Vivência, benefícios de origem) valem uma vez, pela faixa da criação; envelhecer em jogo só traz desvantagens novas.",
        "Desligar não apaga a idade nem as escolhas: elas voltam a valer ao religar, sem conceder nada duas vezes.",
      ],
    },

    /* Até a v2.18 esta chave só escondia a Sanidade. O livro faz outra
       coisa: junta Sanidade e PE num recurso só, pontos de determinação
       (SAH p.104-105). A chave continua a mesma, e ligar ou desligar
       continua sem converter nada. */
    {
      chave: "semSanidade",
      nome: "Jogando sem Sanidade",
      resumo: "Sanidade e pontos de esforço viram um recurso só: pontos de determinação (PD).",
      fonte: SAH, pagina: 104,
      afetaFicha: true,
      automacao: "parcial",
      efeito: "A ficha passa a ter PV e PD. PD por classe: combatente 6 + Pre (+3 + Pre por NEX), especialista 8 + Pre " +
              "(+4 + Pre), ocultista 10 + Pre (+5 + Pre). Tudo o que soma ou gasta PE vale para PD; o que mexe em " +
              "Sanidade não vale. Dano mental maior que os PD atuais deixa enlouquecendo, e gastar PD para pagar custos " +
              "não causa condição nenhuma.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [
        "PE e Sanidade saem da ficha, mas os valores atuais continuam gravados e voltam intactos ao desligar. Nada é " +
        "convertido: os PD começam cheios na primeira vez e, depois, guardam o próprio valor.",
        "Custos em PE (rituais, habilidades) são pagos com PD, e o limite de PE por turno vale para PD.",
        "O que a ficha não faz sozinha: reduzir os dados do dano mental das criaturas, trocar Cicatrizes Psicológicas " +
        "e mudar o interlúdio (dormir recupera só PV; relaxar recupera PD). Isso fica com a mesa.",
      ],
    },

    {
      chave: "ferimentosDebilitantes",
      nome: "Ferimentos Debilitantes",
      resumo: "Dano grave deixa sequelas, em vez de sumir quando os PV voltam.",
      fonte: SAH, pagina: 105,
      afetaFicha: true,
      automacao: "parcial",
      efeito: "Acrescenta à ficha um registro de ferimentos, com o efeito de cada um anotado à mão.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [
        "Aparece uma lista de ferimentos na ficha. Ela começa vazia; nada é inventado a partir do histórico.",
        "Os efeitos de cada ferimento são anotados pela mesa — o R.A.M.A. não os aplica sozinho.",
      ],
    },

    {
      chave: "semMapa",
      nome: "Jogando sem Mapa",
      resumo: "Combate por zonas e descrição, sem grade nem contagem de quadrados.",
      fonte: SAH, pagina: 106,
      afetaFicha: false,
      automacao: "informacao",
      efeito: "Não muda nenhum campo nem nenhuma conta da ficha. É uma regra de como a mesa conduz a cena.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [],
    },

    {
      chave: "evolucaoPatentes",
      nome: "Evolução por Patentes",
      resumo: "A progressão passa a acompanhar a patente na Ordem, não o NEX.",
      fonte: SAH, pagina: 108,
      afetaFicha: true,
      progressao: true,
      automacao: "calculo",
      efeito: "A patente vira o trilho de progressão do agente: recruta (0 PP), operador (20), agente especial (50), " +
              "oficial de operações (100) e agente de elite (200). Cada patente dá o limite de PD por turno (1/3/6/10/15), " +
              "a recuperação ao dormir e relaxar (1 a 5) e o que a tabela da classe concede: PV e PD, poderes, aumento " +
              "de atributo (até 4), grau de treinamento, Ataque Especial e Perito, trilha e, ao ocultista, rituais. " +
              "A regra usa pontos de determinação. Para pré-requisitos e efeitos de origem e classe, o nível é o limite " +
              "de PD; o NEX passa a medir só a exposição.",
      parametros: [],
      depende: [],
      incompativel: ["nexExperiencia"],
      consequencias: [
        "Esta regra e NEX & Experiência propõem dois trilhos de progressão diferentes, e não podem valer juntas.",
        "Os pontos de prestígio sobem a patente sozinhos — várias de uma vez, se for o caso. A patente conquistada fica " +
        "guardada: perder PP não rebaixa (Sobrevivendo ao Horror, p. 109).",
        "PE e Sanidade saem da ficha do agente (pontos de determinação). Os valores continuam gravados e voltam ao desligar.",
        "As escolhas da progressão por NEX ficam guardadas, sem efeito, e voltam a valer ao desligar a regra; as das " +
        "patentes também ficam guardadas quando ela é desligada.",
        "Mundano e Sobrevivente não têm patente: seguem com NEX 0% e estágios.",
        "Ocultista: três rituais de 1º círculo e dois por promoção, fora do limite de conhecidos. Junto com Aprendizado " +
        "em Campo ou Aprendizado Lento o livro não diz como fica — a ficha mostra a leitura do R.A.M.A.",
      ],
    },

    /* "Os Limites da Compreensão Humana" (SAH p.113) apresenta DUAS
       alternativas para a raridade dos rituais, e o livro as numera: A,
       aprendizado lento, e B, aprendizado em campo. São duas chaves
       porque são duas regras, e uma exclui a outra.

       Até a v2.16 esta chave descrevia um teto de perícias, que não é o
       que está nessa página do livro. A correção está no changelog: uma
       ficha que já tinha a chave ligada passa a receber a regra certa
       — antes ela não recebia nenhuma. */
    {
      chave: "limitesCompreensao",
      nome: "Limite de rituais por aprendizado lento",
      resumo: "O ocultista aprende um ritual novo só a cada NEX ímpar, em vez de a cada avanço.",
      fonte: SAH, pagina: 113,
      afetaFicha: true,
      automacao: "calculo",
      efeito:
        "Os três rituais iniciais continuam. O ritual que Escolhido pelo Outro Lado dá a cada " +
        "avanço passa a vir só nos degraus ímpares (NEX 15%, 25%, 35%… ou nível 3, 5, 7…). " +
        "Saber Ampliado, o grimório e Aprender Ritual não mudam — a regra não fala deles.",
      parametros: [],
      depende: [],
      incompativel: ["aprendizadoEmCampo"],
      consequencias: [
        "As concessões de ritual dos degraus pares somem da progressão. Os rituais já escolhidos " +
        "nelas NÃO são apagados: ficam guardados, sem concessão, e voltam a valer se a regra for desligada.",
        "Até a v2.16 esta chave não fazia nada (ela descrevia um teto de perícias, que não é a regra " +
        "desta página do livro). Ligada numa ficha antiga, ela agora tem efeito.",
      ],
    },

    {
      chave: "aprendizadoEmCampo",
      nome: "Limite de rituais por aprendizado em campo",
      resumo: "O ocultista não ganha rituais ao avançar: eles são encontrados em missão e aprendidos por estudo.",
      fonte: SAH, pagina: 113,
      afetaFicha: true,
      automacao: "parcial",
      efeito:
        "Os três rituais iniciais continuam, e mais nenhum vem por avanço de NEX ou nível. " +
        "Novos rituais são encontrados em jogo e aprendidos com uma ação de interlúdio e um teste " +
        "de Ocultismo (DT 20, 25, 30 ou 35, conforme o círculo), sem limite de quantidade, só em " +
        "círculos a que o personagem tenha acesso.",
      parametros: [],
      depende: [],
      incompativel: ["limitesCompreensao"],
      consequencias: [
        "As concessões de ritual por avanço somem da progressão. Os rituais já escolhidos nelas NÃO " +
        "são apagados: ficam guardados e voltam a valer se a regra for desligada.",
        "Um ritual novo só conta como aprendido depois de REGISTRAR o estudo em campo, confirmando " +
        "que a fonte foi achada e o teste de Ocultismo passou. O R.A.M.A. mostra a DT por círculo, " +
        "mas não rola o teste nem gasta a ação de interlúdio.",
        "Ao desligar, os estudos registrados ficam guardados sem efeito e voltam a valer se a regra " +
        "for religada.",
        "Saber Ampliado, o grimório de Graduado e Aprender Ritual não mudam: a regra fala só do " +
        "ritual que o ocultista aprende ao avançar.",
      ],
    },

    {
      chave: "conjuracaoComplexa",
      nome: "Conjuração Complexa",
      resumo: "Conjurar deixa de ser uma ação e vira um procedimento com etapas.",
      fonte: SAH, pagina: 114,
      afetaFicha: true,
      automacao: "parcial",
      efeito: "Acrescenta campos de conjuração aos rituais da ficha. As etapas em si são conduzidas na mesa.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [
        "Os rituais ganham campos a mais. Nenhum ritual existente é alterado nem perde o que já tinha.",
      ],
    },

    {
      chave: "contagemMunicao",
      nome: "Contagem de munição",
      resumo: "Cada pacote vira munição para 20 ataques, e as armas de fogo guardam o que foi carregado.",
      fonte: OPRPG, pagina: 174,
      afetaFicha: true,
      automacao: "parcial",
      efeito: "A aba Geral ganha o controle de munição: a reserva de cada pacote do inventário (20 ataques por pacote; " +
        "foguete, 1), o que está carregado em cada arma de fogo (pistola 12, revólver 6, fuzil de caça 4, " +
        "submetralhadora 20, espingarda 6, fuzil de assalto 30, fuzil de precisão 1, metralhadora 50; e as do " +
        "Sobrevivendo ao Horror, p. 38), recarga, reposição e ajuste. O ataque pede a confirmação do gasto. Uma rajada " +
        "gasta 10 balas e, com esta regra, causa +2 dados de dano em vez de +1.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [
        "Desligar não apaga nada: o que está carregado e o que já saiu dos pacotes ficam guardados, e voltam se a regra for religada.",
        "A reserva é o próprio item de munição do inventário — não existe outro saldo.",
      ],
    },

    {
      chave: "controleComponentes",
      nome: "Controle de componentes ritualísticos",
      resumo: "Acompanha, por elemento, se há componentes para conjurar — e, se a mesa quiser, quanto cada uso gasta.",
      fonte: OPRPG, pagina: 119,
      afetaFicha: true,
      automacao: "parcial",
      efeito: "A aba Geral ganha o controle de componentes por elemento, e o \"Usar ritual\" de cada ritual passa a " +
        "conferir os componentes. Pelo livro, conjurar exige componentes do elemento (exceto Medo; a afinidade dispensa) e eles " +
        "não se gastam; o catalisador se gasta (SAH p. 44), e com Conjuração Complexa quem conjura pode entregar os " +
        "componentes por +1 dado (SAH p. 115). Contar usos é uma escolha da mesa, marcada como tal.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [
        "Desligar não apaga nada: os saldos ficam guardados e voltam se a regra for religada.",
        "Nenhum ritual é bloqueado: faltar componente aparece como aviso na hora de usar.",
      ],
    },

    {
      chave: "rituaisDesconhecidos",
      nome: "Conjurando Rituais Desconhecidos",
      resumo: "Permite tentar um ritual que o personagem não aprendeu, com risco.",
      fonte: SAH, pagina: 117,
      afetaFicha: false,
      automacao: "informacao",
      efeito: "Não muda campo nem conta da ficha. É uma regra de o que a mesa permite tentar.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [],
    },

    {
      chave: "desastresParanormais",
      nome: "Desastres Paranormais",
      resumo: "Consequências de escala maior quando o paranormal escapa do controle.",
      fonte: SAH, pagina: 117,
      afetaFicha: false,
      automacao: "informacao",
      efeito: "Não muda campo nem conta da ficha. É uma regra de cenário e consequência.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [],
    },

    {
      chave: "combateNarrativo",
      nome: "Combate Narrativo",
      resumo: "Combate resolvido por descrição e testes, sem turnos nem posições.",
      fonte: SAH, pagina: 119,
      afetaFicha: false,
      automacao: "informacao",
      efeito: "Não muda campo nem conta da ficha. É uma regra de como a mesa resolve a cena.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [],
    },

    /* --- Arquivos Secretos 1 --- */
    {
      chave: "reterRitual",
      nome: "Reter Ritual",
      resumo: "Um ritual de duração cena pode virar duração retida: os PE ficam presos, saindo do atual e do máximo, enquanto o efeito durar.",
      fonte: AS1, pagina: 58,
      afetaFicha: true,
      automacao: "parcial",
      efeito: "“Usar ritual” ganha a opção Reter (rituais de duração cena), que gasta o custo, prende os PE no máximo e tira 1 de Sanidade. " +
        "A aba Rituais lista os retidos, com “Deixar de reter” (volta o máximo, não o atual) e “Liberar com calma” (Ocultismo DT 20 + custo: " +
        "passando, volta o máximo e o atual), e avisa quando uma condição como atordoado, exausto ou pasmo pode tirar o foco — o mestre decide pela natureza do efeito (AS2 p. 104). Com Conjuração Complexa (SAH " +
        "p. 114), Preparando Rituais passa a usar a duração retida, e cada ritual preparado exige uma tatuagem dele. Libera o poder Reter " +
        "Ritual de Combate.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [
        "Desligar não apaga nenhum ritual retido: eles ficam guardados, sem tirar nada do máximo de PE, e voltam a valer se a regra voltar.",
        "Reter Ritual de Combate (poder de ocultista) só pode ser escolhido com esta regra ligada; desligada, ele fica marcado na Progressão.",
      ],
    },

    {
      chave: "transcenderComItens",
      nome: "Transcender com Itens",
      resumo: "Um item amaldiçoado pode render um poder paranormal do mesmo elemento, num ritual de Transcender: um por intervalo de NEX.",
      fonte: AS1, pagina: 56,
      afetaFicha: true,
      automacao: "parcial",
      efeito: "A Progressão ganha uma vaga opcional por intervalo de NEX de exposição alcançado (0–25%, 26–50%, 51–75%, 76–99%): o limite " +
        "acumulado é 1, 2, 3 e 4 poderes. Cada vaga pede o item amaldiçoado do inventário e um poder paranormal do elemento dele, com os " +
        "requisitos conferidos. O item passa a constar como mundano. A cena (símbolo, memórias e a pergunta da entidade) é da mesa.",
      parametros: [],
      depende: [],
      incompativel: [],
      consequencias: [
        "O livro não recomenda usar esta regra junto com o poder Transcender do livro básico; com NEX & Experiência e Os Limites da Compreensão Humana, pode.",
        "Desligar não apaga as escolhas feitas: os poderes recebidos assim ficam guardados na Progressão, sem efeito, e voltam se a regra voltar.",
      ],
    },
  ];

  /* --- Arquivos Secretos 2 ---
     Três chaves separadas (v2.31): Intenção e forma suprema valem sem
     Hexatombe, e a participação no Hexatombe não liga as outras duas. */
  REGRAS.push({
    chave: "poderesDeIntencao",
    nome: "Poderes de Intenção",
    resumo: "O contato com a Coroa de Espinhos e os cinco poderes de Intenção, concedidos pela mesa, com gatilho, uso e efeito.",
    fonte: AS2, pagina: 94,
    afetaFicha: true,
    automacao: "parcial",
    efeito: "A aba Habilidades ganha a seção Intenção: registrar o contato, receber poderes da mesa, contar ferimentos e confirmar " +
      "gatilhos, usar uma vez por gatilho (e por cena, quando o poder diz) e ligar o efeito. Filho da Dor soma a RD e O Sabor do " +
      "Silêncio, o dano e a margem, só com a regra ligada.",
    parametros: [], depende: [], incompativel: [],
    consequencias: [
      "Desligar encerra os efeitos de Intenção ativos e tira os modificadores deles; contato, poderes, gatilhos e usos ficam guardados e voltam ao religar — sem efeito ativo nem uso novo.",
    ],
  });

  REGRAS.push({
    chave: "formasSupremas",
    nome: "Formas Supremas (As Máscaras na Sua Mesa)",
    resumo: "A forma alternativa aprovada pela mesa: 6 SAN ao ativar e 2 por rodada, +20 PV, +10 PE e +10 na Defesa enquanto dura.",
    fonte: AS2, pagina: 97,
    afetaFicha: true,
    automacao: "parcial",
    efeito: "A aba Habilidades ganha a seção Forma suprema: configurar, aprovar, ativar (ação de movimento), manter por rodada e " +
      "desativar. Os benefícios entram nos PV, PE e Defesa só com a regra ligada e a forma ativa.",
    parametros: [], depende: [], incompativel: [],
    consequencias: [
      "Desligar com a forma ativa a encerra sem custo: os +20 PV e +10 PE saem, o que foi gasto continua gasto e religar não a reativa. A configuração e o histórico ficam guardados.",
    ],
  });

  REGRAS.push({
    chave: "participacaoHexatombe",
    nome: "Participação no Hexatombe",
    resumo: "O personagem participa do Hexatombe: dia, desertor, fome, sede, castigos e recompensas de intenção entram na ficha como lançamentos.",
    fonte: AS2, pagina: 4,
    afetaFicha: true,
    automacao: "parcial",
    efeito: "A aba Habilidades ganha a seção Hexatombe, e os lançamentos (do modo Hexatombe da campanha ou feitos aqui) passam a " +
      "valer: PV e PE máximos, PV pela metade do desertor, testes, dano e RD. Desligada, a ficha não recebe lançamentos novos da " +
      "campanha — eles ficam pendentes lá, com o motivo.",
    parametros: [], depende: [], incompativel: [],
    consequencias: [
      "Desligar suspende os lançamentos já recebidos (ficam guardados, sem efeito) e faz a campanha deixar os novos pendentes. Religar volta a aplicar os mesmos, sem duplicar nem cobrar de novo.",
      "Estar numa campanha com o modo Hexatombe ativo não liga esta regra: quem decide é a ficha.",
    ],
  });

  REGRAS.push({
    chave: "aliadosEmPerigo",
    nome: "Aliados em Perigo",
    resumo: "Usar a habilidade de um aliado numa situação de risco pede 1d6: ímpar, ele se fere; dois ferimentos na mesma cena, ele morre.",
    fonte: AS2, pagina: 24,
    afetaFicha: true,
    automacao: "parcial",
    efeito: "Cada aliado da aba Aliados ganha “Uso arriscado (1d6)”. A rolagem fica registrada no aliado, uma vez só por rolagem; os " +
      "ferimentos contam por cena (a cena da ficha) e o segundo deixa a morte PENDENTE até a mesa confirmar. Aliados continuam sem PV e PE; " +
      "decidir se a situação é arriscada é da mesa.",
    parametros: [],
    depende: [],
    incompativel: [],
    consequencias: [
      "Desligar não apaga os registros: ferimentos, mortes e rolagens ficam guardados no aliado e voltam a aparecer se a regra voltar.",
    ],
  });

  /* --- Arquivos Secretos 3 (v2.33) ---
     Uma chave por regra, todas desligadas. Trocas de Recursos e Tempo
     de Construção de Base são da CAMPANHA (modo Hexatombe), não da
     ficha: ficam na aba Hexatombe. */
  function regraAs3(chave, nome, pagina, resumo, efeito, consequencias, extra) {
    REGRAS.push(Object.assign({
      chave: chave, nome: nome, resumo: resumo, fonte: AS3, pagina: pagina, afetaFicha: true, automacao: "parcial",
      efeito: efeito, parametros: [], depende: [], incompativel: [], consequencias: consequencias,
    }, extra || {}));
  }

  regraAs3("poderesDeSacrificio", "Poderes de Sacrifício", 110,
    "Quem é Digno de Sacrifício e porta um estigma do Hexatombe recebe o poder de sacrifício do estigma, sem ocupar vaga.",
    "O painel do Arquivos Secretos 3 (aba Habilidades) ganha a seção Sacrifício: a mesa registra Digno de Sacrifício e o estigma, e o poder " +
      "correspondente aparece com custo, alcance, DT (Pre + 5), os ramos de cada resultado e o registro de uso. Fruto da Ambição escolhe o " +
      "poder ou ritual que vira gatilho da forma suprema.",
    ["Desligar tira o poder de sacrifício da ficha; Digno de Sacrifício, o estigma, o Fruto da Ambição e os usos ficam guardados e voltam ao religar.",
     "Independe das regras do Arquivos Secretos 2 (Intenção, formas supremas, Hexatombe): ligar esta não liga aquelas."]);

  regraAs3("trilhaGeral", "Trilha Geral", 119,
    "A trilha Combatente Performático serve às três classes (Especialista Performático, Ocultista Performático).",
    "Especialistas e ocultistas podem escolher a trilha Performático na progressão, com o nome da classe. Combatentes não mudam nada.",
    ["Desligar não apaga a trilha escolhida por um especialista ou ocultista: ela fica guardada, marcada na progressão, sem conceder nada até a regra voltar."]);

  regraAs3("batalhasDeIntencoes", "Batalhas de Intenções", 120,
    "Duelo de intenções entre duas pessoas: +1d10 de dano contra o alvo da batalha e metade de todo dano que não venha dele.",
    "O painel do Arquivos Secretos 3 registra contra quem é a batalha. Na rolagem de dano, o +1d10 é oferecido (só contra o alvo); " +
      "a calculadora de dano sofrido do painel divide por dois o que não vem do alvo.",
    ["Desligar guarda a batalha em curso, sem efeito."]);

  regraAs3("jogosDoCirco", "Jogos do Circo", 122,
    "Os minigames do Circo dos Irmãos Davo: Acerte os Dardos (três tentativas de Pontaria) e Máquina de Soco.",
    "O painel ganha os Jogos do Circo: os dardos rolam Pontaria três vezes e pontuam pela DT superada; na máquina, o golpe e o gasto são " +
      "escolhidos antes de rolar, a pontuação é o dano × 100 e 18 ou mais quebra a máquina. As partidas ficam registradas.",
    ["Desligar esconde os jogos; as partidas ficam registradas."]);

  regraAs3("boasRecordacoes", "Boas Recordações", 123,
    "A foto no circo recupera 1d4 PV, PE ou SAN; uma vez por missão, olhar a foto (ação padrão) dá +1d6 num teste até o fim do dia.",
    "O painel registra a foto (rola e aplica o 1d4 no recurso escolhido) e o uso por missão; o +1d6 aparece no resultado do próximo teste " +
      "de perícia até o fim do dia da campanha (a cronologia do painel).",
    ["Desligar guarda as fotos e o uso da missão."]);

  regraAs3("regrasDaPaixao", "Regras da Paixão", 124,
    "Laços de intimidade: 1d8 PV e PE adicionais, anotados à parte, perdidos se o parceiro morrer; a condição apaixonado.",
    "O painel registra cada laço: o primeiro com bônus (só um por vez) soma os PV e PE atuais e máximos; os outros são só a condição. " +
      "“Perdeu o parceiro” tira o bônus para sempre e a condição. Use só com o acordo de toda a mesa.",
    ["Desligar tira os PV e PE da Paixão das contas; os laços ficam guardados e voltam ao religar."]);

  regraAs3("veiculosOperacionais", "Veículos Operacionais", 125,
    "Veículos da Ordem (categorias II, III e IV, e a moto dos Gaudérios Abutres) com regalias, combustível, danos e reparos.",
    "O painel ganha Veículos: cada veículo é uma instância de um modelo do livro (PV, combustível em d6, regalias, defeitos e registro). " +
      "Defesa com a Agilidade de quem dirige, velocidade de manobra pela DT de Pilotagem, colisão, disparos em movimento, manobras " +
      "evasivas, dano massivo (1d8) e reparos por faixa de DT.",
    ["Desligar esconde os veículos; as instâncias ficam guardadas."]);

  regraAs3("animaisTreinados", "Animais Treinados", 132,
    "Animais como aliados (Serpente, Corvo, Gato) ou como ficha de ameaça da realidade com VD que acompanha o NEX do dono.",
    "O painel registra cada animal: modo aliado (o perfil vai para a aba Aliados) ou ficha (VD pelo NEX, aprovação do mestre, imune a " +
      "Presença Perturbadora, sem a redução de duas categorias das ameaças da realidade) e o treino feito numa folga (SaH p. 94).",
    ["Desligar esconde os animais; os registros e os aliados ficam."]);

  /* --- Arquivos Secretos 5 (v2.48.2) ---
     Duas chaves, desligadas por padrão. Os poderes do AS5 continuam no
     catálogo; o que fica opcional é o que mexe com o Sino e com o que
     vem de outra ficha. */
  REGRAS.push({
    chave: "poderesDeTransmissao",
    nome: "Poderes de Transmissão",
    resumo: "A conexão com o Sino de Transmissão e os cinco poderes paranormais de Transmissão (Conhecimento + Energia), que só funcionam em dupla.",
    fonte: AS5, pagina: 62,
    afetaFicha: true,
    automacao: "parcial",
    efeito: "O painel do Arquivos Secretos 5 (aba Habilidades) ganha a seção Sino de Transmissão: registrar a conexão e a confirmação do " +
      "mestre. Os poderes de Transmissão passam a poder ser escolhidos (Transcender) e a funcionar: portadores, Conexão Comunicativa, " +
      "Sincronia Conectiva e os empréstimos de perícia, poder e ritual.",
    parametros: [], depende: [], incompativel: [],
    consequencias: [
      "Desligar suspende os poderes de Transmissão: empréstimos, conexão e sincronia deixam de valer e o servidor recusa operações da Sincronia. O Sino, os portadores e o histórico ficam guardados e voltam ao religar.",
      "Independe das mecânicas da campanha (Hexatombe, Hacking, Perigos): ligar esta não liga aquelas.",
    ],
  });

  REGRAS.push({
    chave: "beneficiosDeAliados",
    nome: "Benefícios recebidos de aliados",
    resumo: "Registrar na ficha o que outro personagem dá a este: Aura de Confiança, Parede de Carne, Direção Defensiva, Gaiola de Proteção e Dead Man Switch.",
    fonte: AS5, pagina: 55,
    afetaFicha: true,
    automacao: "parcial",
    efeito: "O painel do Arquivos Secretos 5 ganha a seção Recebido de aliados. Cada benefício registrado (com o nome de quem deu e até " +
      "quando vale) entra na conta: +5 em Iniciativa, +5 ou +2 na Defesa, +2 em testes de resistência, o grau de treino do Dead Man Switch.",
    parametros: [], depende: [], incompativel: [],
    consequencias: [
      "Desligar tira esses bônus das contas; os registros ficam guardados e voltam ao religar, se ainda estiverem no prazo.",
      "Quem TEM o poder continua usando-o na própria ficha: esta regra é só sobre receber o benefício de outro.",
    ],
  });

  /* --- Arquivos Secretos 6 (v5.3) ---
     Evolução Modular (p. 80-81): conteúdo de FÃ que o pacote publica —
     "não oficial e não canônica". Desligada por padrão. As vagas e a
     associação das escolhas moram em js/ordem/progressao.js; a
     classificação dos poderes, em js/ordem/poderes.js (grupoModular). */
  REGRAS.push({
    chave: "evolucaoModular",
    nome: "Evolução Modular",
    resumo: "Um poder de classe por NEX a partir de 10%: de utilidade em 10% e nos NEX pares seguintes, de combate em 15% e nos ímpares seguintes.",
    fonte: AS6, pagina: 80,
    fa: { autor: "Jonas “DemonRider”", aviso: "Conteúdo de fã publicado no Arquivos Secretos 6: regra não oficial e não canônica." },
    afetaFicha: true,
    automacao: "calculo",
    efeito: "Substitui as habilidades “Poder” da classe (Poder de Combatente, de Especialista, de Ocultista): em NEX 10%, 20%, 30%… até 99% vem um poder de UTILIDADE; em NEX 15%, 25%, 35%… até 95%, um poder de COMBATE — 55% tem cinco de cada. Em qualquer dessas vagas, dá para escolher um poder geral (SaH p. 33). A Versatilidade muda: em NEX 50%, o primeiro poder de uma trilha da sua classe que não a sua (sem a opção do poder de classe). Classe, requisitos e repetição continuam valendo.",
    parametros: [], depende: [], incompativel: [],
    consequencias: [
      "As vagas “Poder de classe” somem e entram as de combate e de utilidade. As escolhas já feitas NÃO se perdem nem viram outra coisa sozinhas: ficam guardadas, e o painel da regra (aba Regras) oferece associá-las às vagas novas que couberem — uma a uma ou todas as sugeridas.",
      "Nenhum poder é escolhido ou concedido sozinho. Desligar suspende as escolhas das vagas modulares (ficam guardadas) e as escolhas normais voltam a valer.",
      "Com NEX & Experiência, as vagas seguem o NÍVEL (cada nível é um degrau de 5%). Sem a progressão comum (Mundano, Sobrevivente) a regra não abre vaga nenhuma.",
    ],
  });

  /* Arquivos Secretos 7 (v6.5): as regras debaixo d'água da Dragão
     Brasil #206, recuperadas no Inquérito Mensal (p. 92–93). O pacote
     diz com todas as letras: não oficiais e não canônicas. Não é Extra
     (conteúdo oficial avulso) nem conteúdo de fã com autor. Desligada
     por padrão; ligada, nada muda até a ficha marcar que está submersa
     (no painel de Condições) — e sair da água tira tudo. */
  REGRAS.push({
    chave: "regrasSubaquaticas",
    nome: "Regras debaixo d'água",
    resumo: "Respiração, natação, sentidos, combate e o perigo Pressão para personagens submersos.",
    fonte: AS7, pagina: 92,
    naoOficial: { aviso: "Regras recuperadas da Dragão Brasil #206 no Inquérito Mensal do Arquivos Secretos 7: não oficiais e não canônicas.", procedencia: "Dragão Brasil #206 (Inquérito Mensal, AS7 p. 92–93)" },
    afetaFicha: true,
    automacao: "parcial",
    efeito: "Submerso, quem não tem fonte de oxigênio prende a respiração (OPRPG p. 42); criaturas paranormais não precisam respirar, a critério do mestre. Nadar pede Atletismo pela água (OPRPG p. 42), com escolher 10 em águas calmas sem risco. Com proteção pesada dá para ignorar a natação e caminhar no fundo a 3 m — se puder respirar. Falar é impossível; Percepção para ver e ouvir sofre –10; pistas visuais em água turva ou escura, –5 a mais (sem lanterna subaquática, infravermelho ou sonar). Só conjura quem dispensa fala e gestos. Combate: –5 em ataques (quem tem deslocamento de natação não sofre), armas de fogo com alcance 3 m, outras armas à distância não funcionam (exceto as de arremesso de perfuração, balestras e redes), corte e impacto não naturais causam metade do dano; submerso, você tem camuflagem e cobertura leve contra quem está fora d'água. O mestre pode ignorar isto em efeitos paranormais. Pressão: 50–99 m, fatigado (Fortitude DT 20 evita); 100–299 m, perde 1d6 PV por turno e fica exausto (Fortitude DT 25 +1 por teste anterior reduz à metade e evita); 300 m ou mais, Fortitude DT 25 +5 por teste anterior a cada rodada — falhando, inconsciente e perde 1d6 PV por rodada.",
    parametros: [], depende: [], incompativel: [],
    consequencias: [
      "Ligar não muda nada na hora: as penalidades só valem com a ficha marcada como submersa (Condições), e saem ao marcar que saiu da água.",
      "A profundidade é da cena: ela pede os testes de Pressão, mas nunca deixa penalidade fora d'água.",
    ],
  });

  /* v9.23.0 — Extras: o inventário em grade. Uma apresentação nova do
     MESMO inventário: os itens ganham lugar (grade, mochila ou corpo) e
     a carga passa a ter mochilas como grades próprias. Desligar volta à
     lista e à conta de sempre; as posições ficam guardadas. */
  REGRAS.push({
    chave: "inventarioGrade",
    nome: "Inventário em grade",
    resumo: "Organize os itens por encaixe numa grade, guarde objetos em mochilas com grades próprias e vista ou segure equipamentos no corpo.",
    fonte: "EXTRA", pagina: null,
    afetaFicha: true,
    automacao: "calculo",
    efeito: "A grade principal tem 2 × B células, sendo B o limite normal sem as mochilas; cada mochila que dá +C vira uma grade de C células. Sem penalidade até B + mochilas; máximo absoluto 2 × B + mochilas. Cada item ocupa células conforme os espaços efetivos, na forma e orientação que você escolher (frações dividem uma célula; espaço 0 fica na faixa do recipiente). No corpo: cabeça, peitoral, mãos, pernas e pés, com slots extras para sobrepor peças. Só a unidade segurada nas mãos deixa de contar na carga; o que está vestido continua contando. Proteção vestida fica em uso; o que está na mão fica empunhado.",
    parametros: [], depende: [], incompativel: [],
    consequencias: [
      "Ligar organiza sozinho, uma vez, o que ainda não tem lugar: o que estava em uso vai para o corpo e o resto para a grade. O que não couber fica em “A organizar”, visível e contado na carga.",
      "O máximo absoluto muda: as mochilas deixam de dobrar (2 × B + mochilas, em vez de 2 × (B + mochilas)).",
      "Desligar volta à lista e à conta de sempre. As posições ficam guardadas e voltam se a regra for ligada de novo.",
    ],
  });

  /* Afinidade: desligada (o padrão do R.A.M.A.), desenvolver a afinidade
     leva sozinha os poderes do elemento para a versão com afinidade.
     Ligada, vale a letra do livro: a linha "Afinidade" vem de escolher o
     poder uma segunda vez. Quem aplica é js/ordem/progressao.js. */
  REGRAS.push({
    chave: "afinidadeSegundaEscolha",
    nome: "Afinidade pela segunda escolha",
    resumo: "A versão com afinidade de um poder paranormal só vem ao escolhê-lo uma segunda vez, como no livro.",
    fonte: OPRPG, pagina: 114,
    afetaFicha: true,
    automacao: "calculo",
    efeito: "Desligada (o padrão): quando a afinidade se desenvolve, todos os poderes paranormais do elemento dela, os que você já tem e os que vierem depois, passam sozinhos para a versão com afinidade. Ligada: cada poder do elemento precisa ser escolhido uma segunda vez, gastando outra escolha, para receber a linha “Afinidade”. Num poder que pode ser escolhido várias vezes, cada aquisição tem a afinidade dela: a escolha diz se é mais uma aquisição ou qual delas desenvolve.",
    parametros: [], depende: [], incompativel: [],
    aoDesligar: "Desligar volta à afinidade automática. Nenhuma escolha é removida: uma segunda escolha já feita não soma de novo e pode ser trocada por outro poder. O que cada uma desenvolvia fica guardado e volta a valer se a regra for religada.",
    consequencias: [
      "Os poderes escolhidos uma vez só perdem a versão com afinidade até serem escolhidos de novo.",
      "O elemento da afinidade, os rituais e os componentes não mudam.",
    ],
  });

  /* Arquivos Secretos 11: Limite de Dados (p. 103–104), conteúdo da
     comunidade do Mural dos Agentes, por Luna Moth — o pacote diz: não
     oficial e não canônica. Muda só quantos d20 um teste rola; o valor do
     atributo continua inteiro em PV, PE, Defesa e no resto. As ameaças
     seguem a chave da campanha (Configurações → Mecânicas opcionais). */
  REGRAS.push({
    chave: "limiteDeDados",
    nome: "Limite de Dados",
    resumo: "Um teste rola no máximo cinco dados: atributo e dados a mais somam até 5, e só depois entram as reduções; com dados negativos, no máximo cinco, ficando com o menor.",
    fonte: "AS11", pagina: 103,
    fa: { autor: "Luna Moth", aviso: "Conteúdo da comunidade publicado no Arquivos Secretos 11: regra não oficial e não canônica." },
    afetaFicha: true,
    automacao: "calculo",
    efeito: "Testes de atributo e de perícia (ataques incluídos): o atributo e os acréscimos positivos de dados somam no máximo 5; depois entram as reduções. Positivo: rola essa quantidade de d20 e fica com o maior. Zero: dois, com o menor; −1, três; −2, quatro; −3 ou menos, cinco — sempre com o menor. Bônus numéricos e dados de outros tamanhos entram depois do d20, como sempre. Atributo acima de 5 continua valendo para PV, PE, Defesa, perícias e as outras estatísticas.",
    parametros: [], depende: [], incompativel: [],
    consequencias: [
      "Nenhum atributo muda: só a quantidade de d20 dos testes. A composição de cada teste mostra o corte (“Limite de Dados: 7 → 5”).",
      "As ameaças da campanha seguem a chave da mesa (Configurações → Mecânicas opcionais); aliados criatura desta ficha seguem esta regra, com a Fonte do Medo para quem tem Enigma de Medo ainda não resolvido.",
    ],
  });

  /* Amaldiçoar Arma: elemento Fixo (a regra publicada, e o padrão) ou
     Dinâmico (adaptação da mesa). Uma regra de DUAS alternativas: a tela
     mostra as duas pelo nome, em vez de ligar e desligar. Quem lê é
     js/ordem/rituais.js (modoDoElemento); o elemento com que o ritual foi
     aprendido fica guardado nele, nos dois modos. */
  REGRAS.push({
    chave: "amaldicoarDinamico",
    nome: "Amaldiçoar Arma: elemento",
    resumo: "Escolhido ao aprender (Fixo) ou a cada conjuração (Dinâmico, adaptação da mesa).",
    fonte: OPRPG, pagina: 124,
    afetaFicha: true,
    automacao: "parcial",
    alternativas: [
      { valor: false, nome: "Fixo", texto: "A regra publicada: o elemento é escolhido ao aprender ou adicionar o ritual e vale para todas as conjurações." },
      { valor: true, nome: "Dinâmico", texto: "Adaptação da mesa: cada conjuração pede um elemento entre Conhecimento, Energia, Morte e Sangue. Aprender não exige escolha, e o elemento usado numa vez não fica para a próxima." },
    ],
    efeito: "Vale para o ritual Amaldiçoar Arma do catálogo. O elemento da conjuração decide os componentes, os catalisadores, a afinidade que a versão Verdadeiro pede e o tipo do dano adicional na arma.",
    parametros: [], depende: [], incompativel: [],
    consequencias: [
      "Trocar de modo não cria outro ritual, não ocupa aquisição e não cobra nada. O elemento com que o ritual foi aprendido fica guardado e volta com o modo Fixo; se não houver um, o “Usar ritual” pede a escolha antes de conjurar.",
      "Os efeitos já aplicados continuam com o elemento que tinham.",
    ],
  });

  var POR_CHAVE = {};
  REGRAS.forEach(function (r) { POR_CHAVE[r.chave] = r; });

  /* =================================================================
     CATEGORIAS DA ABA REGRAS (v2.48.3)
     -----------------------------------------------------------------
     O registro ÚNICO de onde cada regra aparece na aba Regras da ficha.
     É só apresentação: a categoria não muda requisito, não liga nada e
     não é gravada. "patente" é o cartão de patente (ordem.patente), que
     não é uma regra deste catálogo mas mora na mesma aba.

     Cada regra aparece numa categoria só. Uma regra nova sem categoria
     vai para "Outras regras" — nunca some da tela.

     A natureza continua à vista no cartão: configuração da ficha (como
     ela conta patente, nível e Sanidade), regra que muda as contas, ou
     regra de mesa (não muda campo nem conta).
     ================================================================= */

  var CATEGORIAS = [
    { chave: "personagem", nome: "Personagem e progressão",
      regras: ["patente", "nexExperiencia", "semSanidade", "evolucaoPatentes", "idadeVariada"] },
    { chave: "rituais", nome: "Rituais e paranormal",
      regras: ["limitesCompreensao", "aprendizadoEmCampo", "conjuracaoComplexa", "controleComponentes", "reterRitual",
        "transcenderComItens", "amaldicoarDinamico", "rituaisDesconhecidos", "desastresParanormais"] },
    { chave: "combate", nome: "Combate e sobrevivência",
      regras: ["ferimentosDebilitantes", "contagemMunicao", "combateNarrativo", "regrasSubaquaticas", "limiteDeDados"] },
    { chave: "poderes", nome: "Poderes e trilhas",
      regras: ["afinidadeSegundaEscolha", "evolucaoModular", "poderesDeIntencao", "formasSupremas", "poderesDeSacrificio", "trilhaGeral", "poderesDeTransmissao"] },
    { chave: "aliados", nome: "Aliados e vínculos",
      regras: ["aliadosEmPerigo", "beneficiosDeAliados", "boasRecordacoes", "regrasDaPaixao"] },
    { chave: "exploracao", nome: "Exploração e transporte",
      regras: ["semMapa", "veiculosOperacionais", "animaisTreinados"] },
    { chave: "equipamento", nome: "Equipamento e carga",
      regras: ["inventarioGrade"] },
    { chave: "hexatombe", nome: "Hexatombe e desafios",
      regras: ["participacaoHexatombe", "batalhasDeIntencoes", "jogosDoCirco"] },
  ];
  var OUTRAS = { chave: "outras", nome: "Outras regras", regras: [] };
  var CATEGORIA_PADRAO = "personagem";
  var DA_CONFIGURACAO = ["patente", "nexExperiencia", "semSanidade"];

  var CATEGORIA_DA_REGRA = {};
  CATEGORIAS.forEach(function (c) { c.regras.forEach(function (k) { if (!CATEGORIA_DA_REGRA[k]) CATEGORIA_DA_REGRA[k] = c; }); });

  function categoriaDe(chave) { return CATEGORIA_DA_REGRA[chave] || OUTRAS; }

  /* "configuracao", "calculo" (muda campo ou conta) ou "mesa". */
  function natureza(chave) {
    if (DA_CONFIGURACAO.indexOf(chave) >= 0) return "configuracao";
    var r = POR_CHAVE[chave];
    return r && !r.afetaFicha ? "mesa" : "calculo";
  }

  /* As chaves na ordem da tela: categoria por categoria, na ordem do
     registro; "Outras regras" por último e só se tiver alguma. */
  function categorizar(chaves) {
    var porCategoria = {};
    (chaves || []).forEach(function (k) {
      var c = categoriaDe(k);
      (porCategoria[c.chave] = porCategoria[c.chave] || []).push(k);
    });
    return CATEGORIAS.concat([OUTRAS]).map(function (c) {
      var lista = porCategoria[c.chave] || [];
      var ordem = c.regras;
      lista.sort(function (a, b) {
        var ia = ordem.indexOf(a), ib = ordem.indexOf(b);
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      });
      return { chave: c.chave, nome: c.nome, regras: lista };
    }).filter(function (g) { return g.regras.length; });
  }

  function regra(chave) { return POR_CHAVE[chave] || null; }

  function ligada(ficha, chave) {
    return !!(ficha && ficha.opcionais && ficha.opcionais[chave]);
  }

  function ligadas(ficha) {
    return REGRAS.filter(function (r) { return ligada(ficha, r.chave); });
  }

  /* As que trocam o trilho de progressão. */
  function deProgressao() {
    return REGRAS.filter(function (r) { return r.progressao === true; });
  }

  /* =================================================================
     LIGAR E DESLIGAR
     -----------------------------------------------------------------
     Nunca em silêncio. `consequenciasDe` devolve o que a tela precisa
     mostrar ANTES de mexer, e `conflitos` o que impede a mudança.

     Ligar não converte valor, não remove escolha e não reconfigura
     nada: ele vira uma chave. O que a chave muda é o CÁLCULO, e o
     cálculo é refeito do zero — então desligar volta exatamente ao que
     era antes, sem precisar desfazer nada.
     ================================================================= */

  function conflitos(ficha, chave, ligar) {
    var r = regra(chave);
    if (!r || !ligar) return [];

    var problemas = [];

    /* Suplementos (v6.1): ligar a regra de um suplemento desligado não dá.
       Ligar o suplemento não liga a regra — só a deixa disponível. */
    var Cat = global.RAMAOrdemCatalogo;
    if (r.fonte && Cat && Cat.fonteLiberada && !Cat.fonteLiberada(r.fonte)) {
      problemas.push({ tipo: "suplemento", chave: r.fonte, texto: Cat.motivoDaFonte(r.fonte) + " Ligue o suplemento para usar esta regra." });
    }

    r.incompativel.forEach(function (outra) {
      if (ligada(ficha, outra)) {
        var o = regra(outra);
        problemas.push({
          tipo: "incompativel",
          chave: outra,
          texto: "“" + r.nome + "” não pode valer junto com “" + (o ? o.nome : outra) + "”. " +
                 "Desligue uma das duas.",
        });
      }
    });

    r.depende.forEach(function (outra) {
      if (!ligada(ficha, outra)) {
        var o = regra(outra);
        problemas.push({
          tipo: "depende",
          chave: outra,
          texto: "“" + r.nome + "” exige “" + (o ? o.nome : outra) + "” ligada.",
        });
      }
    });

    return problemas;
  }

  /* O que avisar antes de mexer numa ficha que já tem conteúdo. Numa
     ficha vazia não há o que avisar, e a lista volta curta. */
  function consequenciasDe(ficha, chave, ligar) {
    var r = regra(chave);
    if (!r) return [];

    if (!r.afetaFicha) {
      return ["Esta regra não muda nenhum campo nem nenhuma conta da ficha. " +
              "Ligá-la serve para a mesa registrar que a usa."];
    }

    /* Personagens de Idade Variada: a simulação desta ficha (js/ordem/idade.js). */
    var ID = global.RAMAOrdemIdade;
    if (chave === "idadeVariada" && ID && ID.consequencias) return ID.consequencias(ficha, ligar);

    var texto = r.consequencias.slice();

    if (!ligar && r.aoDesligar) return [r.aoDesligar];

    if (!ligar) {
      texto = texto.map(function (t) { return t; });
      texto.unshift("Desligar volta ao funcionamento padrão do livro básico. " +
                    "Nenhum valor é convertido e nenhuma escolha é removida.");
    }

    return texto;
  }

  /* Aplica a chave. Devolve o que mudou, ou o motivo de não ter mudado.

     Uma coisa que esta função NÃO faz: converter valores. Ligar NEX &
     Experiência não mexe no NEX gravado nem calcula um nível a partir
     dele. Ela só propõe um nível equivalente, na primeira vez, para a
     ficha não abrir em nível 1 quando o personagem estava em NEX 50%. */
  function definir(ficha, chave, ligar) {
    var r = regra(chave);
    if (!r) return { ok: false, erro: "desconhecida" };

    var problemas = conflitos(ficha, chave, ligar);
    if (problemas.length) return { ok: false, erro: "conflito", problemas: problemas };

    if (!ficha.opcionais) ficha.opcionais = {};
    var antes = !!ficha.opcionais[chave];
    ficha.opcionais[chave] = !!ligar;

    var aviso = null;

    /* Arquivos Secretos 2 (v2.31): desligar com efeito ativo encerra só
       os modificadores daquela regra (js/ordem/arquivo2.js). */
    var A2 = global.RAMAOrdemArquivo2;
    if (antes && !ligar && A2 && A2.suspenderRegra) {
      var susp = A2.suspenderRegra(ficha, chave);
      if (susp && susp.aviso) aviso = susp.aviso;
    }
    var A3 = global.RAMAOrdemArquivo3;
    if (antes && !ligar && A3 && A3.suspenderRegra) {
      var susp3 = A3.suspenderRegra(ficha, chave);
      if (susp3 && susp3.aviso) aviso = susp3.aviso;
    }

    /* A primeira vez que NEX & Experiência é ligada numa ficha que já
       tem NEX, o nível começa no equivalente — 1 nível por 5%. É uma
       SUGESTÃO gravada uma vez só, e quem joga pode mudar: sem ela, um
       personagem de NEX 50% abriria em nível 1 e pareceria ter sido
       zerado. */
    /* Mundano e Sobrevivente ficam em nível 0 (SAH p. 30): não há nível a
       sugerir, e o NEX gravado passa a ser só exposição. */
    var CAT = global.RAMAOrdemCatalogo;
    var comum = CAT && CAT.perfilDaClasse && ficha.classe && CAT.perfilDaClasse(ficha.classe) !== "agente";
    if (chave === "nexExperiencia" && ligar && comum) {
      aviso = "Nível 0: " + (CAT.classe(ficha.classe) || {}).nome + " não tem nível. O NEX de exposição é " + (Number(ficha.nex) || 0) + "%.";
    } else if (chave === "nexExperiencia" && ligar && !ficha.nivelDefinido) {
      var nexGravado = Number(ficha.nex);
      var equivalente = Math.max(1, Math.round((Number.isFinite(nexGravado) && nexGravado > 0 ? nexGravado : 5) / 5));
      ficha.nivel = equivalente;
      ficha.nivelDefinido = true;
      aviso = "O nível começou em " + equivalente + ", equivalente ao NEX " +
              ficha.nex + "% que a ficha tinha. Ajuste se a sua mesa combinou outro valor.";
    }

    return { ok: true, aviso: aviso };
  }

  /* Normaliza o que veio da planilha: só chaves conhecidas, só booleanos,
     e nenhuma combinação impossível sobrevive à leitura. */
  function normalizar(bruto) {
    var b = (bruto && typeof bruto === "object") ? bruto : {};
    var saida = {};

    REGRAS.forEach(function (r) {
      if (b[r.chave] === true) saida[r.chave] = true;
    });

    /* Duas regras incompatíveis ligadas ao mesmo tempo só chegam aqui
       por arquivo adulterado ou por edição à mão da planilha. A segunda
       cai, e a ficha abre num estado que as regras permitem. */
    REGRAS.forEach(function (r) {
      if (!saida[r.chave]) return;
      r.incompativel.forEach(function (outra) {
        if (saida[outra]) delete saida[outra];
      });
    });

    return saida;
  }

  global.RAMAOrdemOpcionais = {
    REGRAS: REGRAS,
    regra: regra,
    ligada: ligada,
    CATEGORIAS: CATEGORIAS,
    OUTRAS: OUTRAS,
    CATEGORIA_PADRAO: CATEGORIA_PADRAO,
    categoriaDe: categoriaDe,
    natureza: natureza,
    categorizar: categorizar,
    ligadas: ligadas,
    deProgressao: deProgressao,
    conflitos: conflitos,
    consequenciasDe: consequenciasDe,
    definir: definir,
    normalizar: normalizar,
  };
})(typeof window !== "undefined" ? window : globalThis);
