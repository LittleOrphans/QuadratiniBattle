/*
 * Quadratini - lingue: 'it' = italiano con le battute in napoletano (predefinita per chi ha il
 * browser in italiano), 'itp' = italiano senza napoletano, 'en' = inglese.
 * Il codice 'it' resta quello di prima, così i salvataggi vecchi non cambiano lingua.
 * I testi dell'interfaccia stanno qui. I testi dei compagni in inglese stanno
 * in js/config.js, nel campo "en" di ogni compagno.
 * Le battute in napoletano restano originali: in inglese compare sotto la traduzione.
 */
(function (root) {
  'use strict';

  const STR = {
    it: {
      optControls: 'Comandi',
      ctlTitle: 'Come tracci le righe?',
      ctlTouch: 'Con il dito', ctlMouse: 'Con il mouse',
      ctlSwipe: 'Trascina', ctlSwipeD: 'Trascina il dito lungo il lato e alzalo per tracciare. Funziona anche toccare due volte.',
      ctlPreview: 'Tocca e conferma', ctlPreviewD: 'Il primo tocco mostra la riga, il secondo la traccia.',
      ctlTap: 'Tocco diretto', ctlTapD: 'Un tocco traccia subito la riga più vicina.',
      ctlHoverOn: 'Con anteprima', ctlHoverOnD: 'Passando con il mouse vedi la riga prima di cliccare.',
      ctlHoverOff: 'Senza anteprima', ctlHoverOffD: 'Nessuna riga evidenziata: clicchi e tracci.',
      docTitle: 'Battaglia di Quadratini',
      tagline: '{mw} minuti di fuoco',
      optInstr: 'Istruzioni',
      wipTitle: 'Work in progress',
      wipText: 'Mi scuso, ma questo sfidante lo sto ancora sviluppando. Arriverà presto!',
      optRank: 'Classifica',
      rankTitle: 'I tuoi record',
      rankEmpty: 'Ancora nessun compagno battuto. Sfida la classe!',
      colName: 'Nome', colBeaten: 'Battuti', colInt: 'Intervalli', colDate: 'Data e ora',
      contRun: 'battuti: {n} in {i}',
      oneInterval: '1 intervallo', nIntervals: '{n} intervalli',
      mainMenu: 'Menu',
      optStart: 'Inizia',
      back: 'Indietro',
      gotIt: 'Ho capito',
      newWarn: 'Attenzione: la partita salvata verrà cancellata.',
      welcomeBack: 'Bentornato, {name}!',
      optContinue: 'Continua',
      optNew: 'Nuova partita',
      optLang: 'Seleziona lingua',
      contLeft: 'ti restano {t}',
      contBeaten: '(hai battuto {n})',
      noSave: 'nessuna partita salvata',
      newSure: 'Cancello tutto? Tocca ancora',
      titleSub: 'la sfida della {cls}',
      askName: 'Come ti chiami?',
      namePh: 'Il tuo nome',
      enter: 'Entra in classe',
      you: 'Tu',
      whoToday: 'Chi chiude più quadratini vince!',
      boardShort: 'Chi chiude di più vince!',
      reset: 'Ricomincia',
      tapStart: "Clicca per far suonare l'intervallo",
      recessStart: 'La prof è uscita. Hai {m} minuti.',
      recessGoOn: 'La ricreazione continua: ti restano {t}.',
      noteHead: 'Ti sfido a Quadratini Battle!',
      langLabel: 'Lingua:',
      rulesTitle: 'Come si gioca',
      zoomIn: 'Avvicina la griglia',
      zoomOut: 'Mostra tutto il foglio',
      freeLook: 'Guarda il foglio: zoom e trascina',
      freeHint: 'Trascina e allarga con due dita. Tocca la mano per giocare.',
      freeHintPc: 'Trascina e usa la rotellina. Clicca la mano per giocare.',
      rules: '• Il giocatore traccia una riga tra due puntini.<br>• Chi chiude un quadratino fa punto e deve tracciare una nuova riga.<br>• Vince chi chiude più quadratini.<br>• Batti tutta la classe prima che finisca la ricreazione: <b>{m} minuti</b>.<br>• Se non ci riesci, riprova da dove sei arrivato all\'intervallo successivo.<br><b>Di quanti intervalli hai bisogno per battere tutta la III B?</b>',
      deal: 'Ci stai?',
      yes: 'Sì', no: 'No',
      noAnswer: 'Fifone! 🐔 Dai, ci ripensi?',
      recessOverTitle: 'DRIIIN! Ricreazione finita',
      recessOverText: 'La prof è rientrata in classe. Hai battuto {n} compagni su {t}, e restano battuti. Alla prossima ricreazione!',
      recessWon: 'Hai battuto tutta la classe prima della fine della ricreazione!',
      ok: 'Va bene',
      bugBtn: 'Qualcosa non va? Salva un rapporto',
      bugSaved: 'Rapporto salvato nei Download: {name}',
      rewardBtn: 'Video = +1 gomma',
      nameLater: 'Come ti chiami?',
      resetSure: 'Sicuro? Tocca ancora',
      audio: 'Audio',
      lockedHint: 'batti prima gli altri',
      nextChallenge: 'Prossima sfida',
      tapContinue: 'Tocca per continuare',
      tapSkip: 'Tocca per saltare',
      stats: { furbizia: 'Furbizia', velocita: 'Velocità', fretta: 'Fretta' },
      timeUp: 'Tempo scaduto!',
      timeUpInfo: '(hai perso per tempo: {name} non ti ha aspettato)',
      field: 'Campo',
      fieldGrid: '{c} × {r} quadratini',
      fieldShape: '{n} quadratini a forma irregolare',
      uses: 'usa',
      whatTool: 'Con cosa giochi?',
      toolHint: '<b>Penna</b> e <b>pennarello</b> non si cancellano, ma se vinci guadagni una gomma.<br>Con <b>matita</b> e <b>pastello</b> puoi spendere le gomme per cancellare la tua ultima mossa.',
      toolErasable: 'puoi usare le gomme',
      toolIndelible: 'indelebile · se vinci +1 gomma',
      back: 'Indietro',
      backToClass: 'Cerca altri sfidanti',
      erase: 'Cancella',
      rematch: 'Rivincita',
      yourTurn: 'Tocca a te',
      rivalThinks: '{name} ci pensa…',
      thinking: 'sta pensando',
      closesOne: '{name} chiude un quadratino',
      closesMany: '{name} chiude {n} quadratini',
      overWin: 'Finita! Hai vinto',
      overDraw: 'Finita! Pareggio',
      over: 'Finita!',
      erasedLeft: 'Cancellato! Rimangono {n} {g}',
      eraserOne: 'gomma', eraserMany: 'gomme',
      youStart: 'Cominci tu!',
      tutGoal: 'Chiudi più quadratini di {name}!',
      tutThree: 'Attento! Se lasci 3 lati, {name} chiude il quadratino',
      tutSwipe: 'Striscia il dito su una riga tra due puntini',
      tutTap: 'Tocca una riga tra due puntini, poi toccala ancora',
      tutClick: 'Clicca su una riga tra due puntini',
      tutTapAgain: 'Tocca ancora la riga per tracciarla',
      tutTapAgainSwipe: 'Tocca ancora la riga, oppure strisciaci sopra',
      tutBoxYou: 'Quadratino tuo! Chi chiude un quadratino gioca ancora',
      tutBoxRival: '{name} ha chiuso un quadratino: chi chiude gioca ancora',
      noSave: 'Navigazione privata: i progressi non verranno salvati',
      rivalStarts: 'Comincia {name}',
      score: 'PUNTI',
      won: 'Hai vinto!', draw: 'Pareggio', lost: 'Hai perso…',
      drawQuote: 'Pari e patta, ce vedimmo dimane.',
      drawQuoteEn: 'All square, see you tomorrow.',
      plusEraser: "+1 gomma per aver vinto con l'indelebile. ",
      maxErasers: 'Hai già il massimo di gomme. ',
      unlocked: 'Hai sbloccato {name} "{nick}"!',
      beatAll: 'Hai battuto tutta la {cls}!',
      secretUnlocked: 'Ma c\'è ancora qualcuno alla cattedra...',
      secretBeaten: 'Hai battuto il boss segreto! Sei il re dei quadratini.',
      tools: { penna: 'Penna', pennarello: 'Pennarello', matita: 'Matita', pastello: 'Pastello' }
    },
    en: {
      optControls: 'Controls',
      ctlTitle: 'How do you draw lines?',
      ctlTouch: 'With your finger', ctlMouse: 'With the mouse',
      ctlSwipe: 'Swipe', ctlSwipeD: 'Slide your finger along the side and lift it to draw. Tapping twice works too.',
      ctlPreview: 'Tap and confirm', ctlPreviewD: 'The first tap shows the line, the second one draws it.',
      ctlTap: 'Direct tap', ctlTapD: 'One tap draws the nearest line right away.',
      ctlHoverOn: 'With preview', ctlHoverOnD: 'Hover with the mouse to see the line before you click.',
      ctlHoverOff: 'No preview', ctlHoverOffD: 'No highlighted line: just click to draw.',
      docTitle: 'Quadratini Battle',
      tagline: '{mw} minutes of fire',
      optInstr: 'Instructions',
      wipTitle: 'Work in progress',
      wipText: "Sorry, I'm still developing this challenger. Coming soon!",
      optRank: 'Leaderboard',
      rankTitle: 'Your records',
      rankEmpty: 'No classmates beaten yet. Challenge the class!',
      colName: 'Name', colBeaten: 'Beaten', colInt: 'Breaks', colDate: 'Date and time',
      contRun: 'beaten: {n} in {i}',
      oneInterval: '1 break', nIntervals: '{n} breaks',
      mainMenu: 'Menu',
      optStart: 'Start',
      back: 'Back',
      gotIt: 'Got it',
      newWarn: 'Careful: your saved game will be erased.',
      welcomeBack: 'Welcome back, {name}!',
      optContinue: 'Continue',
      optNew: 'New game',
      optLang: 'Select language',
      contLeft: '{t} left',
      contBeaten: '(you beat {n})',
      noSave: 'no saved game',
      newSure: 'Erase everything? Tap again',
      titleSub: 'dots & boxes · the {cls} challenge',
      askName: "What's your name?",
      namePh: 'Your name',
      enter: 'Enter the classroom',
      you: 'You',
      whoToday: 'Close the most boxes to win!',
      boardShort: 'Most boxes wins!',
      reset: 'Start over',
      tapStart: 'Click to ring the bell for break',
      recessStart: 'The teacher just left. You\'ve got {m} minutes.',
      recessGoOn: 'Break goes on: {t} left.',
      noteHead: 'I challenge you to Quadratini Battle!',
      langLabel: 'Language:',
      rulesTitle: 'How to play',
      zoomIn: 'Zoom in on the grid',
      zoomOut: 'Show the whole sheet',
      freeLook: 'Look around: zoom and drag',
      freeHint: 'Drag and pinch to look around. Tap the hand to play.',
      freeHintPc: 'Drag and scroll to look around. Click the hand to play.',
      rules: '• Draw a line between two dots.<br>• Close a box to score a point, then you must draw another line.<br>• Whoever closes the most boxes wins.<br>• Beat the whole class before break is over: <b>{m} minutes</b>.<br>• If you don\'t make it, pick up where you left off at the next break.<br><b>How many breaks will it take you to beat all of class III B?</b>',
      deal: 'Are you in?',
      yes: 'Yes', no: 'No',
      noAnswer: 'Chicken! 🐔 Come on, think again?',
      recessOverTitle: 'DRIIIN! Break\'s over',
      recessOverText: 'The teacher is back in class. You beat {n} of {t} classmates, and they stay beaten. See you next break!',
      recessWon: 'You beat the whole class before the end of break!',
      ok: 'OK',
      bugBtn: 'Something wrong? Save a report',
      bugSaved: 'Report saved to Downloads: {name}',
      rewardBtn: 'Watch a video: +1 eraser',
      nameLater: "What's your name?",
      resetSure: 'Sure? Tap again',
      audio: 'Sound',
      lockedHint: 'beat the others first',
      nextChallenge: 'Next challenger',
      tapContinue: 'Tap to continue',
      tapSkip: 'Tap to skip',
      stats: { furbizia: 'Cunning', velocita: 'Speed', fretta: 'Hurry' },
      timeUp: 'Time is up!',
      timeUpInfo: "(you lost on time: {name} didn't wait for you)",
      field: 'Board',
      fieldGrid: '{c} × {r} boxes',
      fieldShape: '{n} boxes, odd shape',
      uses: 'plays with',
      whatTool: 'What will you draw with?',
      toolHint: "<b>Pen</b> and <b>marker</b> can't be erased, but if you win you earn an eraser.<br>With <b>pencil</b> and <b>crayon</b> you can spend erasers to undo your last move.",
      toolErasable: 'you can use erasers',
      toolIndelible: 'permanent · win for +1 eraser',
      back: 'Back',
      backToClass: 'Find other challengers',
      erase: 'Erase',
      rematch: 'Rematch',
      yourTurn: 'Your turn',
      rivalThinks: '{name} is thinking…',
      thinking: 'is thinking',
      closesOne: '{name} closes a box',
      closesMany: '{name} closes {n} boxes',
      overWin: 'Game over! You won',
      overDraw: "Game over! It's a draw",
      over: 'Game over!',
      erasedLeft: 'Erased! {n} {g} left',
      eraserOne: 'eraser', eraserMany: 'erasers',
      youStart: 'You go first!',
      tutGoal: 'Close more boxes than {name}!',
      tutThree: 'Careful! Leave 3 sides and {name} closes the box',
      tutSwipe: 'Swipe your finger along a line between two dots',
      tutTap: 'Tap a line between two dots, then tap it again',
      tutClick: 'Click a line between two dots',
      tutTapAgain: 'Tap the line again to draw it',
      tutTapAgainSwipe: 'Tap the line again, or swipe along it',
      tutBoxYou: 'Your box! Whoever closes a box plays again',
      tutBoxRival: '{name} closed a box: whoever closes one plays again',
      noSave: 'Private browsing: your progress will not be saved',
      rivalStarts: '{name} goes first',
      score: 'SCORE',
      won: 'You won!', draw: 'Draw', lost: 'You lost…',
      drawQuote: 'All square, see you tomorrow.',
      drawQuoteEn: 'All square, see you tomorrow.',
      plusEraser: '+1 eraser for winning with a permanent tool. ',
      maxErasers: 'You already have the most erasers you can hold. ',
      unlocked: 'You unlocked {name} "{nick}"!',
      beatAll: 'You beat the whole {cls}!',
      secretUnlocked: 'But someone is still at the teacher\'s desk...',
      secretBeaten: 'You beat the secret boss! You are the king of dots and boxes.',
      tools: { penna: 'Pen', pennarello: 'Marker', matita: 'Pencil', pastello: 'Crayon' }
    }
  };

  // Italiano senza napoletano: uguale all'italiano tranne le frasi in dialetto
  STR.itp = Object.assign({}, STR.it, {
    drawQuote: 'Pari e patta, ci vediamo domani.'
  });

  const store = () => (root.QDPlatform ? root.QDPlatform.storage : localStorage);
  let lang = 'it';
  // lingua salvata, altrimenti quella del browser (o quella indicata da CrazyGames)
  function init(locale) {
    let saved = null;
    try { saved = store().getItem('qd-lang'); } catch (e) { /* storage non disponibile */ }
    const auto = (locale || navigator.language || 'it').toLowerCase().startsWith('it') ? 'it' : 'en';
    lang = STR[saved] ? saved : auto;
  }
  init();

  function t(key, params) {
    let s = STR[lang][key];
    if (s === undefined) s = STR.it[key];
    if (typeof s === 'string' && params) {
      s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m));
    }
    return s;
  }

  /**
   * Testo di un compagno nella lingua scelta.
   * Restituisce { text, gloss }: gloss è la traduzione inglese da mostrare sotto
   * una battuta lasciata in napoletano.
   */
  function rival(c, field) {
    const orig = c[field] || '';
    if (lang === 'itp') return { text: c.it && c.it[field] !== undefined ? c.it[field] : orig, gloss: '' };
    if (lang === 'it' || !c.en) return { text: orig, gloss: '' };
    const en = c.en[field];
    if (en === undefined) return { text: orig, gloss: '' };
    // in inglese si mostra direttamente la frase inglese, senza il napoletano e la traduzione tra parentesi
    return { text: en, gloss: '' };
  }

  root.QDI18n = {
    get lang() { return lang; },
    /** Vero per tutte e due le versioni italiane. */
    get italian() { return lang === 'it' || lang === 'itp'; },
    langs: Object.keys(STR),
    t,
    rival,
    init,
    setLang(l) {
      if (!STR[l]) return;
      lang = l;
      try { store().setItem('qd-lang', l); } catch (e) { /* ignora */ }
    }
  };
})(window);
