/*
 * Quadratini - configurazione.
 * Qui si cambiano sfondo, calibrazione, compagni, strumenti e regole delle gomme.
 */
window.QD_CONFIG = {

  // Versione: compare in basso nella schermata della classe
  version: '2026-12-10.1',
  // nome della versione per il pubblico (compare in basso nella classe)
  release: 'v0.1.0',

  // PROVVISORIO: compagni sfidabili subito anche se bloccati, per provarli. Svuotare a fine prove.
  // strumenti di sviluppo (pulsante 🐞 per il resoconto): la build di rilascio li spegne
  debug: false,
  // compagni ancora in lavorazione: una volta sbloccati mostrano "WIP" e non si possono sfidare
  wip: ['assunta', 'prof'],
  // true = i compagni in lavorazione non compaiono proprio (classe di 7, Ciro diventa l'ultimo)
  hideWip: true,
  testUnlock: [],

  // durata della ricreazione: tutto il giro della classe va fatto entro questo tempo
  recessMinutes: 15,

  // ---------------------------------------------------------------------------
  // SFONDO E CALIBRAZIONE
  // Coordinate in pixel dell'immagine originale (1408 x 768).
  // linesX / linesY = posizione di ogni linea stampata dei quadretti
  // dentro il riquadro disegnato a penna (misurate sull'immagine).
  // Per un nuovo sfondo usa tools/calibra.html e incolla qui il risultato.
  // ---------------------------------------------------------------------------
  sheet: {
    image: 'assets/sfondi/quaderno-01.webp',
    width: 1408,
    height: 768,
    linesX: [797, 821, 846, 870, 895, 920, 945, 972, 999, 1026, 1051, 1076, 1101, 1126, 1154],
    linesY: [427, 452, 475, 499, 523, 547, 570, 594, 618, 642, 666],
    // Ogni lato di gioco copre "step" quadretti del foglio (2 = quadratini più grandi).
    // Il numero di quadretti del riquadro deve essere divisibile per step,
    // altrimenti restano strisce di quadretti avanzati sul bordo.
    step: 2,
    // Zona libera del foglio dove scrivere il punteggio (a destra del riquadro)
    scoreArea: { x: 1168, y: 432, w: 135, h: 230 },
    // Strumento con cui è disegnata la cornice: il compagno gioca con questo
    frameTool: 'penna'
    // mask: per un campo a L o a C, una riga di testo per ogni fila di quadratini,
    // 'X' = quadratino del campo, '.' = fuori. Esempio per un campo 4 x 3 a L:
    //   mask: ['X...', 'X...', 'XXXX']
  },

  // ---------------------------------------------------------------------------
  // STRUMENTI DA DISEGNO
  // erasable: con matita e pastello si può usare una gomma per cancellare
  // l'ultima mossa. Penna e pennarello sono indelebili.
  // sprite: se metti un'immagine del tratto (orizzontale, sfondo trasparente)
  // in assets/tratti/, il gioco la usa al posto del tratto disegnato dal codice.
  // ---------------------------------------------------------------------------
  tools: {
    penna:      { label: 'Penna',      color: '#1f3fa8', width: 2.4, kind: 'pen', hand: { image: 'assets/strumenti/penna.webp', tipY: 19.1, h: 42, w: 480 },    erasable: false },
    pennarello: { label: 'Pennarello', color: '#d0202a', width: 5.0, kind: 'marker', hand: { image: 'assets/strumenti/pennarello.webp', tipY: 24.7, h: 50, w: 480 }, erasable: false },
    matita:     { label: 'Matita',     color: '#505050', width: 3.0, kind: 'pencil', hand: { image: 'assets/strumenti/matita.webp', tipY: 13.6, h: 29, w: 480 }, erasable: true },
    pastello:   { label: 'Pastello',   color: '#1c8a3c', width: 4.2, kind: 'crayon', hand: { image: 'assets/strumenti/pastello.webp', tipY: 18.9, h: 39, w: 480 }, erasable: true }
  },

  // ---------------------------------------------------------------------------
  // GOMME (le "vite")
  // Con penna o pennarello (indelebili) se vinci guadagni una gomma.
  // Con matita o pastello (cancellabili) puoi spendere le gomme accumulate
  // per cancellare la tua ultima mossa, ma vincendo non ne guadagni.
  // ---------------------------------------------------------------------------
  erasers: {
    start: 0,          // gomme all'inizio: si guadagnano vincendo con penna o pennarello
    max: 5,
    perWin: 1          // gomme guadagnate vincendo con uno strumento indelebile
  },

  // Velocità animazioni (ms)
  timing: {
    stroke: 420,        // durata del tratto (il suono si adatta)
    aiThinkMin: 700,    // attesa del compagno con velocità 3 (le altre si scalano)
    aiThinkMax: 1300
  },

  // ---------------------------------------------------------------------------
  // CARATTERISTICHE DEI COMPAGNI (i pallini da 1 a 5 della presentazione)
  // furbizia -> quanto gioca bene (vedi aiLevels)
  // velocita -> quanto pensa prima di muovere e quanto è rapido il tratto
  // fretta   -> quanto tempo ti lascia per ogni mossa (vedi turnTime): se scade perdi la partita
  // ---------------------------------------------------------------------------
  // LIVELLI DI DIFFICOLTA': solo 3 valori per furbizia, velocita e fretta: 1 = facile, 3 = medio, 5 = difficile.
  //   molto facile (1): Gennarino, Carmela        (sbaglia il 20%)
  //   facile       (2): Peppe                     (sbaglia il 15%)
  //   medio        (3): Totore, Rosaria           (sbaglia il 5%)
  //   medio-alto   (4): Tonino                    (sbaglia il 2%)
  //   difficile    (5): Ciruzzo, Assunta, il Prof (non sbaglia)
  aiLevels: {
    1: { mistake: 0.20, greed: 0.7,  safety: 0.55, smartSacrifice: false, handout: false, doubleDeal: false },
    2: { mistake: 0.15, greed: 0.85, safety: 0.7,  smartSacrifice: false, handout: false, doubleDeal: false },
    3: { mistake: 0.05, greed: 1,    safety: 0.96, smartSacrifice: true,  handout: false, doubleDeal: false },
    4: { mistake: 0.02, greed: 1,    safety: 1,    smartSacrifice: true,  handout: false, doubleDeal: false },
    5: { mistake: 0,    greed: 1,    safety: 1,    smartSacrifice: true,  handout: true,  doubleDeal: true }
  },
  //                        fretta:  1   2   3   4   5
  turnTime: [0, 30, 22, 16, 12, 9],   // secondi per ogni tua mossa

  // la riga gialla che mostra l'ultima mossa del compagno (false = non si vede)
  showRivalLastMove: false,

  //                 velocità:  1     2     3    4     5
  speedThink:  [0, 1.9, 1.4, 1, 0.7, 0.45],   // moltiplica il tempo di riflessione
  speedStroke: [0, 1.45, 1.2, 1, 0.85, 0.7],  // moltiplica la durata del tratto

  // ---------------------------------------------------------------------------
  // I COMPAGNI DI CLASSE (in ordine di sfida)
  // Il campo riempie sempre tutto il riquadro a penna e il suo bordo conta
  // come già tracciato. Con il foglio attuale (14 x 10 quadretti, step 2)
  // il campo è 7 x 5 quadratini.
  // Per dare a un compagno un campo più piccolo, generagli un foglio con un
  // riquadro più piccolo, calibralo con tools/calibra.html e aggiungi al suo
  // blocco:  sheet: { image: ..., width: ..., linesX: [...], ... }
  // Ritratto: assets/ritratti/<id>.png (se manca si vede un segnaposto)
  // Lo strumento del compagno è quello della cornice del suo foglio (frameTool).
  // ---------------------------------------------------------------------------
  classmates: [
    {
      id: 'gennarino',
      name: 'Gennarino',
      nickname: 'Mezzarecchia',
      tagline: "Sente sulo 'a metà e capisce ancora 'e meno.",
      description: "Primo banco, sguardo incazzato, merendina sempre pronta. Gioca a caso, ma quando gli capita un quadratino se lo prende e ti guarda come se avesse vinto lo scudetto.",
      // Foglio di Gennarino: quadernone di algebra sul banco verde (riquadro 16 x 10 -> campo 8 x 5)
      sheet: {
        image: 'assets/sfondi/quaderno-02.webp',
        width: 1376,
        height: 768,
        linesX: [432, 461, 489, 516, 544, 572, 600, 627, 655, 683, 711, 738, 766, 794, 822, 849, 878],
        linesY: [241, 271, 302, 333, 361, 389, 417, 445, 473, 501, 529],
        step: 2,
        scoreArea: { x: 438, y: 548, w: 440, h: 140 },
        frameTool: 'penna',
        deskColor: '#607959'
      },
      turnSeconds: 120,   // tempo per ogni tua mossa
      stats: { furbizia: 1, velocita: 1, fretta: 1 },
      style: {},   // particolarità oltre la furbizia
      // In inglese: i campi in 'dialect' restano in napoletano con la traduzione sotto
      dialect: ["nickname", "tagline", "win", "lose"],
      // Italiano senza napoletano (lingua 'itp')
      it: {
        nickname: "Mezzorecchio",
        tagline: "Sente solo a metà e capisce ancora meno.",
        win: "Ehi, ma tu sei forte davvero!",
        lose: "Hai visto? Mezzorecchio, ma non sono scemo!"
      },
      en: {
        tagline: "He only hears half, and understands even less.",
        description: "Front row, angry stare, snack always at hand. He plays at random, but when a box falls into his lap he grabs it and looks at you like he just won the league.",
        nickname: "Half-Ear",
        win: "Whoa, you're actually good!",
        lose: "See? Half an ear, but I ain't stupid!"
      },
      win: 'Ué, ma tu sì forte overo!',
      lose: "Hai visto? Mezzarecchia ma nun so' scemo!"
    },
    {
      id: 'carmela',
      face: { x: 0.535, y: 0.19, zoom: 3.0 },   // nel tondino ingrandisce sul viso
      name: 'Carmela',
      nickname: "'a Ntrunata",
      // Foglio di Carmela: geometria a matita, pagina stropicciata, campo a forma di 7
      sheet: {
        image: 'assets/sfondi/quaderno-04.webp',
        width: 1024,
        height: 1024,
        linesX: [338, 359, 379, 399, 420, 440, 461, 481, 502, 522, 543, 563, 583, 604, 624, 645, 665],
        linesY: [288, 308, 327, 347, 368, 388, 409, 429, 450, 470, 491, 511, 532, 552, 573, 593, 613, 634, 655, 675, 696, 716, 737, 757, 777],
        step: 2,
        mask: [
          'XXXXXXXX',
          'XXXXXXXX',
          'XXXXXXXX',
          'XXXXXXXX',
          'XXXXXXXX',
          '.....XXX',
          '.....XXX',
          '.....XXX',
          '.....XXX',
          '.....XXX',
          '.....XXX',
          '.....XXX'
        ],
        scoreArea: { x: 345, y: 190, w: 330, h: 88 },
        frameTool: 'matita',
        deskColor: '#5c7457'
      },
      tagline: "Tene 'a capa pe' spartere 'e recchie.",
      description: "Smalto fresco, telefono sotto il banco e la testa tra le nuvole. Gioca a quadratini pensando a tutt'altro e a volte si dimentica pure che tocca a lei.",
      turnSeconds: 60,   // tempo per ogni tua mossa
      stats: { furbizia: 1, velocita: 1, fretta: 1 },
      style: {},   // particolarità oltre la furbizia
      // In inglese: i campi in 'dialect' restano in napoletano con la traduzione sotto
      dialect: ["nickname", "tagline", "win", "lose"],
      // Italiano senza napoletano (lingua 'itp')
      it: {
        nickname: "la Stordita",
        tagline: "Ha la testa solo per tenere separate le orecchie.",
        win: "Vabbè, oggi mi hai fatto ridere tu!",
        lose: "Ahahah! Come sei bello quando perdi!"
      },
      en: {
        tagline: "Her head is only there to keep her ears apart.",
        description: "Fresh nail polish, phone under the desk and head in the clouds. She plays dots and boxes while thinking about something else, and sometimes forgets it's her turn.",
        nickname: "the Space Cadet",
        win: "Fine, today you made me laugh!",
        lose: "Hahaha! You're so cute when you lose!"
      },
      win: 'Vabbuò, oggi m\'hai fatto ridere tu!',
      lose: 'Ahahah! Comme si\' bello quanno perdi!'
    },
    {
      id: 'peppe',
      name: 'Peppe',
      nickname: "'o Scartellat",
      tagline: "Porta 'a fortuna 'ncuollo, dice isso.",
      description: "Zaino pesante, schiena curva e un sacco di superstizioni. Ha capito che il terzo lato non si traccia, ma ogni tanto se lo scorda.",
      // Foglio: appunti di storia su Carlo Magno, quaderno a righe, cornice a penna a gradini.
      // Caselle alte due righe del foglio, puntini invisibili. Punteggio in fondo, al posto dell'ultimo paragrafo.
      sheet: {
        image: 'assets/sfondi/quaderno-05.webp',
        width: 1086,
        height: 1448,
        linesX: [589.0, 646.8, 704.7, 762.5, 820.3, 878.2, 936.0],
        linesY: [790.0, 849.5, 907.0, 964.5, 1028.0, 1086.0, 1144.0, 1201.0, 1260.0],
        step: 1,
        mask: ['..XXXX', '.XXXXX', 'XXXXXX', 'XXXXXX', '.XXXXX', '..XXXX', '..XXXX', '....XX'],
        unit: 23,              // distanza tra le righe del foglio (per le scritte del punteggio)
        scoreArea: { x: 480, y: 1258, w: 450, h: 84 },
        frameTool: 'penna',
        inkColor: '#1c1d3a',   // la cornice è a penna nera: il compagno scrive in nero
        hideDots: true,
        deskColor: '#466e55'
      },

      turnSeconds: 60,   // tempo per ogni tua mossa
      stats: { furbizia: 2, velocita: 2, fretta: 2 },
      style: {},   // particolarità oltre la furbizia
      // In inglese: i campi in 'dialect' restano in napoletano con la traduzione sotto
      dialect: ["nickname", "tagline", "win", "lose"],
      // Italiano senza napoletano (lingua 'itp')
      it: {
        nickname: "il Gobbo",
        tagline: "Porta la fortuna addosso, dice lui.",
        win: "Ma come? Eppure mi sono toccato la gobba!",
        lose: "Tocca la gobba e vince sempre Peppe!"
      },
      en: {
        tagline: "He carries luck on his back, he says.",
        description: "Heavy backpack, hunched back and loads of superstitions. He gets that you never draw the third side, but now and then he forgets.",
        nickname: "the Hunchback",
        win: "How come? I even rubbed the hump for luck!",
        lose: "Rub the hump and Peppe always wins!"
      },
      win: 'Ma comme? Eppure m\'aggio toccato \'a gobba!',
      lose: 'Tocca \'a gobba e vince sempre Peppe!'
    },
    {
      id: 'totore',
      face: { x: 0.45, y: 0.31, zoom: 2.1 },   // nel tondino ingrandisce sul viso
      name: 'Totore',
      nickname: 'Bombolone',
      tagline: "Se move sulo pe' gghì a magnà.",
      description: "Grosso e goffo, fa tutto col fiatone: anche tracciare una riga gli costa fatica. Ma tra una merendina e l'altra i quadratini li chiude, eccome.",
      // Foglio di Peppe: appunti a pennarello rosso, riquadro verticale 10 x 16 -> campo 5 x 8
      sheet: {
        image: 'assets/sfondi/quaderno-03.webp',
        width: 1376,
        height: 768,
        linesX: [601, 627, 656, 686, 714, 744, 773, 802, 832, 862, 891],
        linesY: [77, 105, 135, 165, 194, 224, 254, 283, 313, 343, 372, 402, 432, 462, 491, 521, 551],
        step: 2,
        scoreArea: { x: 432, y: 228, w: 150, h: 380 },
        frameTool: 'penna',
        deskColor: '#6f9a6a'
      },
      turnSeconds: 120,   // tempo per ogni tua mossa
      stats: { furbizia: 3, velocita: 3, fretta: 3 },
      style: {},   // particolarità oltre la furbizia
      // In inglese: i campi in 'dialect' restano in napoletano con la traduzione sotto
      dialect: ["nickname", "tagline", "win", "lose"],
      // Italiano senza napoletano (lingua 'itp')
      it: {
        nickname: "Bombolone",
        tagline: "Si muove solo per andare a mangiare.",
        win: "Uff... mi sono stancato solo a guardare.",
        lose: "Hai visto? E non mi sono neanche alzato dalla sedia!"
      },
      en: {
        tagline: "He only moves to go and eat.",
        description: "Big and clumsy, he does everything out of breath: even drawing a line is hard work. But between one snack and the next, he does close his boxes.",
        nickname: "the Doughnut",
        win: "Ugh... I got tired just watching.",
        lose: "See? And I didn't even get off my chair!"
      },
      win: "Uff... m'aggio stancato sulo a guardà.",
      lose: "Hai visto? E manco m'aggio mosso d'a seggia!"
    },
    {
      id: 'rosaria',
      face: { x: 0.5, y: 0.2, zoom: 3.2 },   // nel tondino ingrandisce sul viso
      name: 'Rosaria',
      // Foglio di Rosaria: quadernone a spirale con baci, gattino e cuoricini, cornice a pennarello a forma di L
      sheet: {
        image: 'assets/sfondi/quaderno-06.webp',
        width: 1200,
        height: 1600,
        linesX: [298, 315, 332, 349, 366, 383, 399, 416, 433, 450, 467, 483, 500, 517, 533, 550, 567, 584, 600, 617, 634, 650, 667, 684, 701, 718, 734, 751, 768, 785, 802, 819, 836, 853, 870, 887, 904, 921, 938, 955, 972, 990, 1007, 1024, 1041],
        linesY: [634, 650, 667, 683, 699, 715, 732, 748, 764, 781, 797, 813, 829, 846, 862, 878, 895, 911, 927, 944, 961, 977, 994, 1010, 1027, 1044, 1061, 1078, 1095, 1113, 1130, 1147, 1164, 1181, 1199, 1216, 1233, 1250, 1267, 1284, 1302, 1319, 1336, 1353, 1371, 1388, 1405, 1422, 1439],
        step: 4,
        mask: [
          'XXXX.......',
          'XXXX.......',
          'XXXX.......',
          'XXXX.......',
          'XXXX.......',
          'XXXX.......',
          'XXXX.......',
          'XXXXXXXXXXX',
          '....XXXXXXX',
          '....XXXXXXX',
          '....XXXXXXX',
          '....XXXXXXX'
        ],
        scoreArea: { x: 300, y: 330, w: 320, h: 270 },
        frameTool: 'pennarello',
        inkColor: '#8a2c6e',
        unit: 34,
        deskColor: '#4c7150'
      },

      nickname: "'a VIP",
      tagline: "Se crede 'e essere chissà chi.",
      description: "Si atteggia a influencer della III B: trecce perfette, un selfie a ogni intervallo e l'aria di chi è superiore a tutti. Perdere contro di te? Non è previsto.",
      turnSeconds: 60,   // tempo per ogni tua mossa
      stats: { furbizia: 3, velocita: 3, fretta: 3 },
      style: {},   // particolarità oltre la furbizia
      // In inglese: i campi in 'dialect' restano in napoletano con la traduzione sotto
      dialect: ["nickname", "tagline", "win", "lose"],
      // Italiano senza napoletano (lingua 'itp')
      it: {
        nickname: "la VIP",
        tagline: "Si crede chissà chi.",
        win: "Ma che è successo? Mi hanno distratta le compagne!",
        lose: "Era ovvio, no? Io non perdo mai."
      },
      en: {
        tagline: "She thinks she's somebody special.",
        description: "She acts like the influencer of class III B: perfect braids, a selfie every break and the air of someone above everyone else. Losing to you? Not in the plan.",
        nickname: "the VIP",
        win: "What happened? My friends distracted me!",
        lose: "Obviously, right? I never lose."
      },
      win: "Ma che è stato? M'hanno distratto 'e ccumpagne!",
      lose: "Era ovvio, no? Io nun perdo maje."
    },
    {
      id: 'tonino',
      face: { x: 0.495, y: 0.2, zoom: 3.2 },   // ritratto a figura intera: nel tondino ingrandisce sul viso
      name: 'Tonino',
      nickname: "'o Pesante",
      tagline: "'O guappo 'e cartone.",
      description: "Fa il boss sui social ma non sa nemmeno scrivere \"rispetto\", ed è talmente strunz che gioca a quadratini sul foglio a righe. Attenzione però: Tonino ti mette pressa.",
      // Foglio: quadernone a righe macchiato sul banco rovinato, con le sue frasi da duro scritte a pennarello.
      // Niente quadretti: caselle alte due righe del foglio, puntini invisibili. Punteggio nella fascia in alto.
      sheet: {
        image: 'assets/sfondi/quaderno-08.webp',
        width: 1200,
        height: 1607,
        linesX: [236.0, 308.5, 380.9, 453.4, 525.8, 598.3, 670.8, 743.2, 815.7, 888.2, 960.6],
        linesY: [227.8, 300.3, 372.7, 445.2, 517.6, 590.1, 662.6, 735.0, 807.5, 880.0, 952.4, 1024.9, 1097.3],
        step: 1,
        mask: ['XXXXX.....', 'XXXXX.....', 'XXXXXXXXXX', '...XXXXXXX', '...XXXXXXX', '...XXXXXXX', '......XXXX', '......XXXX', '......XXXX', '.XXXXXXXXX', '.XXXXXXXXX', '.XXXXXXXXX'],
        unit: 36,              // distanza tra le righe del foglio (per le scritte del punteggio)
        scoreArea: { x: 124, y: 1330, w: 340, h: 138 },
        frameTool: 'pennarello',
        inkColor: '#1c181a',   // la cornice è a pennarello nero: il compagno scrive in nero
        hideDots: true,
        deskColor: '#4c7150'
      },

      turnSeconds: 30,   // tempo per ogni tua mossa
      stats: { furbizia: 4, velocita: 4, fretta: 4 },
      style: {},   // particolarità oltre la furbizia
      // In inglese: i campi in 'dialect' restano in napoletano con la traduzione sotto
      dialect: ["nickname", "tagline", "win", "lose"],
      // Italiano senza napoletano (lingua 'itp')
      it: {
        nickname: "il Pesante",
        tagline: "Il bullo di cartone.",
        description: "Fa il boss sui social ma non sa nemmeno scrivere \"rispetto\", ed è talmente fesso che gioca a quadratini sul foglio a righe. Attenzione però: Tonino ti mette fretta.",
        win: "Hai la testa più dura della mia.",
        lose: "Il Pesante non si sposta!"
      },
      en: {
        tagline: "The cardboard tough guy.",
        description: "He acts like a boss on social media but can't even spell \"respect\", and he's so dumb he plays dots and boxes on ruled paper. But watch out: Tonino puts you under pressure.",
        nickname: "the Heavy One",
        win: "Your head's even harder than mine.",
        lose: "The Heavy One never budges!"
      },
      win: 'Tieni \'a capa cchiù tosta d\'\'a mia.',
      lose: '\'O Pesante nun se sposta!'
    },
    {
      id: 'ciro',
      thumb: 'assets/ritratti/ciro-tondino.webp',   // per il tondino in classe: il ritratto quadrato originale
      face: { x: 0.56, y: 0.36, zoom: 1.7 },   // nel tondino ingrandisce sul viso
      name: 'Ciruzzo',
      // Foglio di Ciruzzo: disegni a matita di un ossessionato di calcio; campo irregolare a matita intorno al pallone,
      // punteggio sulla pagina di sinistra. Caselle di 2 quadretti del foglio.
      sheet: {
        image: 'assets/sfondi/quaderno-07.webp',
        width: 765,
        height: 1024,
        linesX: [277.4, 312.7, 348.0, 383.2, 418.5, 453.8, 489.1, 524.4, 559.6, 594.9, 630.2],
        linesY: [150.4, 184.8, 219.3, 253.7, 288.2, 322.6, 357.0, 391.5, 425.9, 460.4, 494.8, 529.2, 563.7, 598.1, 632.6, 667.0, 701.4],
        step: 1,
        mask: ['XXXXXX....', 'XXXXXX....', 'XXXXXX....', 'XXXXXX....', 'XXXXXX....', 'XXXXXX....', 'XXXXXXXXXX', 'XXXXXXXXXX', '....XXXXXX', '....XXXXXX', '....XXXXXX', '....XXXXXX', 'XXXXX.....', 'XXXXX.....', 'XXX.......', 'XXX.......'],
        scoreArea: { x: 45, y: 250, w: 150, h: 300 },
        frameTool: 'matita',
        inkColor: '#3c3c3c',
        unit: 35,
        deskColor: '#6a8a6a'
      },
      nickname: "'o Sfreggiato",
      tagline: "Sulo pallone e tarantelle.",
      description: "Si fa chiamare CR10, ma gli unici 10 che ha sono i punti che tiene in fronte. Ma non farti ingannare: in campo e sul foglio non sbaglia un colpo, legge ogni mossa in anticipo e non ti lascia nemmeno un quadratino.",
      turnSeconds: 60,   // tempo per ogni tua mossa
      stats: { furbizia: 5, velocita: 5, fretta: 5 },
      style: {},   // particolarità oltre la furbizia
      // In inglese: i campi in 'dialect' restano in napoletano con la traduzione sotto
      dialect: ["nickname", "tagline", "win", "lose"],
      // Italiano senza napoletano (lingua 'itp')
      it: {
        nickname: "lo Sfregiato",
        tagline: "Solo pallone e chiacchiere.",
        win: "Oggi non era la mia giornata. Voglio la rivincita!",
        lose: "Siuuuu! Questo è il gol del campione!"
      },
      en: {
        tagline: "Only football and mischief.",
        description: "He calls himself CR10, but the only ten he's got are the stitches on his forehead. Don't be fooled though: on the pitch and on paper he never misses, reads every move ahead and won't leave you a single box.",
        nickname: "Scarface",
        win: "Today wasn't my day. I want a rematch!",
        lose: "Siuuuu! That's a champion's goal!"
      },
      win: "Oggi nun era 'a jurnata mia. 'A rivincita 'a voglio!",
      lose: "Siuuuu! Chist'è 'o golle d'o campione!"
    },
    {
      id: 'assunta',
      finale: true,   // battuta lei, la classe è vinta (poi si sblocca il boss segreto)
      face: { x: 0.49, y: 0.30, zoom: 2.0 },   // nel tondino ingrandisce sul viso
      name: 'Assunta',
      nickname: "'a Vipera",
      tagline: "'A vipera d'a III B. Nisciuno l'ha maje vattuta.",
      description: 'Parla poco, guarda il foglio e sembra che legga il futuro. Nel finale calcola tutte le varianti prima di muovere. È lei la più temuta della classe.',
      turnSeconds: 60,   // tempo per ogni tua mossa
      stats: { furbizia: 5, velocita: 5, fretta: 5 },
      style: { rollouts: true, rolloutThreshold: 8, rolloutsPerMove: 4, timeBudgetMs: 450 },   // particolarità oltre la furbizia
      // In inglese: i campi in 'dialect' restano in napoletano con la traduzione sotto
      dialect: ["nickname", "tagline", "win", "lose"],
      // Italiano senza napoletano (lingua 'itp')
      it: {
        nickname: "la Vipera",
        tagline: "La vipera della III B. Nessuno l'ha mai battuta.",
        win: "Mmh. Hai il malocchio contro di me.",
        lose: "Ti avevo visto perdere già ieri."
      },
      en: {
        tagline: "The viper of class III B. Nobody has ever beaten her.",
        nickname: "the Viper",
        description: "Says little, stares at the sheet and seems to read the future. In the endgame she works out every variation before moving. She is the most feared in the class.",
        win: "Hmm. You've got the evil eye on me.",
        lose: "I saw you losing yesterday already."
      },
      win: 'Mmh. Tu tieni \'o mal\'uocchio contro.',
      lose: 'T\'avevo visto perdere già ajere.'
    },
    {
      id: 'prof',
      secret: true,   // compare solo dopo aver battuto Assunta; non conta per il tempo e per il completamento
      face: { x: 0.51, y: 0.215, zoom: 2.9 },   // nel tondino ingrandisce sul viso
      name: 'Il Prof',
      nickname: "'o Professore 'e matematica",
      tagline: "Nisciuno tene cchiù dimestichezza d''e quadratini d'o professore 'e matematica.",
      description: "Il boss segreto. Corregge i compiti con i quadratini.",
      turnSeconds: 10,   // tempo per ogni tua mossa
      stats: { furbizia: 5, velocita: 5, fretta: 5 },
      style: { rollouts: true, rolloutThreshold: 10, rolloutsPerMove: 6, timeBudgetMs: 700 },
      dialect: ["nickname", "tagline", "win", "lose"],
      // Italiano senza napoletano (lingua 'itp')
      it: {
        nickname: "il Professore di matematica",
        tagline: "Nessuno ha più dimestichezza con i quadratini del professore di matematica.",
        win: "Insufficiente. Tornate con i compiti fatti.",
        lose: "Non è possibile... devo rivedere il programma."
      },
      en: {
        tagline: "Nobody is more at home with dots and boxes than the maths teacher.",
        description: "The secret boss. He marks homework with boxes.",
        nickname: "the Maths Teacher",
        win: "Fail. Come back with your homework done.",
        lose: "Impossible... I'll have to revise the syllabus."
      },
      win: "Insufficiente. Tornate cu' 'e compiti fatti.",
      lose: "Nun è possibbile... aggi''a rivedé 'o programma."
    }
  ],

  // ---------------------------------------------------------------------------
  // LA CLASSE VISTA DALL'ALTO (schermata di scelta del compagno)
  // Tutte le misure sono frazioni dell'immagine (0 = sinistra/alto, 1 = destra/basso).
  // seats: dove compare l'anteprima di ogni compagno, nello stesso ordine della lista.
  // Se l'immagine non c'è, la classe viene disegnata in versione semplice.
  // ---------------------------------------------------------------------------
  classroom: {
    image: 'assets/classe/classe.webp',
    aspect: 1,
    board: { x: 0.318, y: 0.008, w: 0.36, h: 0.08 }, // lavagna: ci si scrive "Quadratini Battle"
    seatSize: 0.072,// diametro dell'anteprima
    seats: [                    // stesso ordine dei compagni (centro della faccia)
      { x: 0.293, y: 0.210 },   // Gennarino Mezzarecchia (fila 1, sinistra)
      { x: 0.283, y: 0.337 },   // Carmela (fila 2, seduta sul banco)
      { x: 0.627, y: 0.235 },   // Peppe (fila 1, destra)
      { x: 0.625, y: 0.352 },   // Totore Bombolone (fila 2, destra)
      { x: 0.278, y: 0.474 },   // Rosaria (fila 3, sinistra)
      { x: 0.618, y: 0.600 },   // Tonino 'o Pesante (fila 4, destra)
      { x: 0.242, y: 0.612 },   // Ciruzzo (fila 4, sinistra)
      { x: 0.617, y: 0.776 },   // Assunta (fila 5, destra)
      { x: 0.498, y: 0.117 }    // Il Prof (sedia della cattedra, segreto)
    ]
  },

  // Colore dello strumento del compagno quando usa lo stesso tuo strumento
  rivalAltColor: { penna: '#111111', pennarello: '#6a1bb0', matita: '#7a4a1c', pastello: '#e07a12' },

  className: 'III B'
};

// Compagni in lavorazione nascosti: la classe finisce con l'ultimo compagno pronto, che fa da finale
(function (c) {
  if (!c.hideWip || !c.wip || !c.wip.length) return;
  c.classmates = c.classmates.filter(m => !c.wip.includes(m.id));
  c.classmates.forEach(m => { delete m.finale; });
  const last = c.classmates.filter(m => !m.secret).pop();
  if (last) last.finale = true;
  c.testUnlock = (c.testUnlock || []).filter(id => !c.wip.includes(id));
})(window.QD_CONFIG);

// Profilo di gioco finale = livello di furbizia + particolarità del compagno
window.QD_CONFIG.classmates.forEach(c => {
  c.ai = Object.assign({}, window.QD_CONFIG.aiLevels[c.stats.furbizia], c.style || {});
  // barra "Fretta" proporzionale al tempo per mossa: 2 minuti = 1 tacca, 10 secondi = 5 tacche
  if (c.turnSeconds) c.stats.fretta = Math.max(1, Math.min(5, Math.round(1 + 4 * (120 - c.turnSeconds) / 110)));
});
