/* =====================================================================
   R.A.M.A. — créditos
   ---------------------------------------------------------------------
   O conteúdo editorial da página Sobre (sobre/): quem faz o R.A.M.A., as
   ferramentas de IA e as referências dos sistemas. Só texto e caminhos;
   o desenho está em js/paginas/sobre.js. Nada aqui vem de conta,
   cadastro, ficha ou perfil: os créditos são escritos à mão.

   COMO MUDAR A EQUIPE: edite EQUIPE, abaixo. Cada pessoa:

     id         estável, minúsculas e hífen; nunca muda nem se repete
     ordem      o número do cartão ("Agente 001") e a posição na página
     nome       o nome de exibição, com a grafia da própria pessoa
     funcoes    lista de textos; todas aparecem como etiquetas
     descricao  um parágrafo
     nucleo     opcional: true dá o cartão maior (quem criou o projeto)
     imagem     opcional: { arquivo, alt, pixel }
                  arquivo  nome dentro de assets/equipe/ ("nome.webp");
                           formatos e tamanhos em assets/equipe/LEIA-ME.md
                  alt      opcional: o que a imagem mostra
                  pixel    opcional: true para pixel art (sem suavizar)
     mensagem   opcional: recado escrito PELA pessoa (quebras com \n)
     links      opcional: [{ rotulo, url }], só https

   O que faltar não aparece: sem imagem, o cartão usa as iniciais; sem
   mensagem ou links, a região não existe. Não escreva recado no nome de
   ninguém.

   Passo a passo com exemplo: docs/INTERFACE.md, "Página Sobre".
   ===================================================================== */

(function (global) {
  "use strict";

  var PASTA = "assets/equipe/";

  var EQUIPE = [
    {
      id: "lukydnomo", ordem: 1, nome: "Lukydnomo", nucleo: true,
      funcoes: ["Idealização", "Propriedade do projeto", "Desenvolvimento", "Direção", "Design"],
      descricao: "Idealizador e responsável pelo R.A.M.A. Cuida do planejamento, do desenvolvimento, das decisões do projeto e de boa parte da interface. Também é responsável pelos inevitáveis designs de programador espalhados por aí.",
    },
    {
      id: "boloesquizo", ordem: 2, nome: "boloesquizo", nucleo: true,
      funcoes: ["Cocriação", "Ilustração", "Design", "Beta tester"],
      descricao: "Participou da criação do R.A.M.A. desde a primeira versão. É responsável pela maior parte das ilustrações originais do projeto, contribui com o design e também ajuda a testar as novidades.",
    },
    {
      id: "idro", ordem: 3, nome: "Idro",
      funcoes: ["Beta tester no mobile"],
      descricao: "Participa dos testes do R.A.M.A. no celular, ajudando a identificar problemas e oportunidades de melhoria durante o uso da plataforma.",
    },
    {
      id: "miyuki", ordem: 4, nome: "Miyuki",
      funcoes: ["Beta tester"],
      descricao: "Contribui com os testes da plataforma e com a avaliação das novidades do R.A.M.A.",
    },
  ];

  /* As ferramentas de IA, sem número de versão de modelo. */
  var FERRAMENTAS = [
    {
      id: "claude", nome: "Claude", empresa: "Anthropic", funcao: "Desenvolvimento e colaboração técnica",
      descricao: "O Claude participa diretamente da implementação do R.A.M.A., auxiliando na escrita e manutenção do código, na criação de funcionalidades, na investigação de problemas, na documentação e na execução de testes.",
    },
    {
      id: "chatgpt", nome: "ChatGPT", empresa: "OpenAI", funcao: "Planejamento, análise e revisão",
      descricao: "O ChatGPT auxilia na organização das ideias, no planejamento das atualizações, na análise de requisitos, na revisão de implementações e na elaboração das instruções utilizadas durante o desenvolvimento.",
    },
  ];

  /* As referências dos sistemas de js/sistemas.js, por id. A LISTA vem de
     lá: um sistema novo aparece sozinho, com nome, edição e capa. Aqui só
     entra o que está confirmado nas fontes do projeto; o que não se sabe
     fica de fora — nunca deduzido.
       proprio     true: ferramenta do próprio R.A.M.A.
       criacao     quem criou o universo ou idealizou o jogo
       autores     quem escreveu ou desenvolveu a edição usada
       arte        ilustração, quando o material credita uma pessoa só
       publicacao  quem publica
       edicao      a edição usada como referência
       links       [{ rotulo, url }]: páginas oficiais, só https
     Os nomes seguem a página de créditos do próprio material (Oblívio, que
     não tem uma, segue o que a equipe informou). */
  var UNIVERSO_ORDEM = { rotulo: "Site oficial do universo", url: "https://ordemparanormal.com.br/" };
  var JAMBO_ORDEM = { rotulo: "Catálogo da Jambô", url: "https://jamboeditora.com.br/categoria/rpg/ordem-paranormal/" };
  var REFERENCIAS = {
    ordem: {
      criacao: ["Rafael “Cellbit” Lange"],
      autores: ["Cellbit", "Dan Ramos", "Felipe Della Corte", "Guilherme Dei Svaldi", "Pedro Coimbra", "Silvia Sala", "Rafael Dei Svaldi"],
      publicacao: "Jambô Editora", edicao: "Livro de Regras, v1.1, 2022",
      links: [UNIVERSO_ORDEM, JAMBO_ORDEM],
    },
    ordem2: {
      criacao: ["Rafael “Cellbit” Lange"],
      autores: ["Cellbit", "Guilherme Dei Svaldi", "Karen Soarele"],
      publicacao: "Jambô Editora", edicao: "Playtests Alpha, Beta e Gamma",
      links: [UNIVERSO_ORDEM, JAMBO_ORDEM],
    },
    oblivio: {
      autores: ["Arthur Roma (Mestre Roma)", "George Prestrêlo (GGTonho)"],
      publicacao: "New Order Editora",
      links: [{ rotulo: "Página no Catarse", url: "https://www.catarse.me/oblivio" }],
    },
    vampiro: {
      criacao: ["Mark Rein•Hagen"],
      autores: ["Kenneth Hite", "Martin Ericsson", "Matthew Dawkins", "Karim Muammar", "Juhana Pettersson"],
      publicacao: "Galápagos (Brasil)", edicao: "Livro básico da 5ª edição, em português, 2021",
      links: [{ rotulo: "Site oficial no Brasil", url: "https://vampiro.mundogalapagos.com.br/" }],
    },
    goblins: {
      autores: ["Tiago Junges"], arte: ["Bruno Henrique Junges"],
      publicacao: "Coisinha Verde", edicao: "3ª edição, digital",
      links: [{ rotulo: "Página do jogo", url: "https://coisinhaverde.com.br/jogos/portfolio/malditos-goblins/" }],
    },
    brutal: {
      criacao: ["Thales “Bif” Cunha"],
      autores: ["Ana Clara Alcoforado", "Bruce Barbosa", "Léo Naito", "Lis Welch", "Thales Cunha"],
      publicacao: "New Order Editora (prevista)", edicao: "Corte Rápido (fast play), demo do RPGpédia",
      links: [{ rotulo: "Links oficiais", url: "https://linktr.ee/rpgbrutal" }, { rotulo: "Página no Catarse", url: "https://www.catarse.me/brutalrpg" }],
    },
    tormenta20: {
      autores: ["Guilherme Dei Svaldi", "J.M. Trevisan", "Leonel Caldela", "Marcelo Cassaro", "Rafael Dei Svaldi"],
      publicacao: "Jambô Editora", edicao: "Jogo do Ano, 2ª edição, 2ª impressão, 2023",
      links: [{ rotulo: "Página do livro na Jambô", url: "https://jamboeditora.com.br/produto/tormenta20-edicao-jogo-do-ano/" }],
    },
    hda: {
      autores: ["Manuel J. Sueiro", "Iván Sánchez", "Pedro J. Ramos", "Sergio M. Vergara"],
      publicacao: "RetroPunk (original: Nosolorol)", edicao: "1ª edição, 2017",
      links: [{ rotulo: "Página do jogo na RetroPunk", url: "https://retropunk.com.br/editora/roleplaying/hora_de_aventura/" }],
    },
    universal: { proprio: true },
  };

  /* ------------------------------------------------------------------ */

  function texto(v) { return typeof v === "string" ? v.trim() : ""; }
  function textos(l) { return (l || []).map(texto).filter(Boolean); }
  function linkSeguro(l) {
    return l && texto(l.rotulo) && /^https:\/\/[^\s"'<>]+$/i.test(texto(l.url)) ? { rotulo: texto(l.rotulo), url: texto(l.url) } : null;
  }
  function imagemDe(i) {
    var arquivo = i && texto(i.arquivo);
    if (!arquivo || !/^[a-z0-9][a-z0-9._-]*\.(webp|png|jpe?g|gif)$/i.test(arquivo)) return null;
    return { caminho: PASTA + arquivo, alt: texto(i.alt), pixel: i.pixel === true };
  }

  /* Uma pessoa pronta para desenhar: só com o que existe. */
  function pessoa(p) {
    return {
      id: p.id, ordem: p.ordem, nome: texto(p.nome), nucleo: p.nucleo === true,
      funcoes: textos(p.funcoes),
      descricao: texto(p.descricao),
      imagem: imagemDe(p.imagem),
      mensagem: texto(p.mensagem),
      links: (p.links || []).map(linkSeguro).filter(Boolean),
    };
  }

  function equipe() {
    return EQUIPE.slice().sort(function (a, b) { return a.ordem - b.ordem; }).map(pessoa);
  }

  function referencia(sistemaId) {
    var r = Object.prototype.hasOwnProperty.call(REFERENCIAS, sistemaId) ? REFERENCIAS[sistemaId] : {};
    return {
      proprio: r.proprio === true,
      publicacao: texto(r.publicacao), edicao: texto(r.edicao),
      criacao: textos(r.criacao), autores: textos(r.autores), arte: textos(r.arte),
      links: (r.links || []).map(linkSeguro).filter(Boolean),
    };
  }

  global.RAMACreditos = {
    EQUIPE: EQUIPE, FERRAMENTAS: FERRAMENTAS, REFERENCIAS: REFERENCIAS,
    equipe: equipe, pessoa: pessoa, referencia: referencia,
  };
})(typeof window !== "undefined" ? window : globalThis);
