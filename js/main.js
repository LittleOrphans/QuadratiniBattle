/*
 * Quadratini - schermate, progressi e collegamenti.
 */
// Parte quando CrazyGames è pronto (o subito, se il gioco non è su CrazyGames)
window.QDPlatform.ready.then(async function () {
  'use strict';
  const cfg = window.QD_CONFIG;
  const P = window.QDPlatform;
  QDI18n.init(P.locale());
  QDAudio.init();
  QDAudio.setForced(P.sdkMuted());
  P.onMuteChange(m => { QDAudio.setForced(m); if (!m && !$('#scr-game').classList.contains('active')) QDAudio.startAmbient(); });
  // su CrazyGames si usa il nome dell'account, se c'è
  const cgName = await P.username();
  const $ = s => document.querySelector(s);
  const STORE = 'qd-progress-v1';

  // Colori dei segnaposto dei ritratti (finché non ci sono le immagini)
  const PH_COLORS = [
    ['#d35400', '#7b2d00'], ['#2980b9', '#123e5c'], ['#8e44ad', '#3f1a52'],
    ['#27ae60', '#0f4d29'], ['#c0392b', '#5c1610'], ['#2c3e50', '#0b1015'],
    ['#b7950b', '#5a4705'], ['#16a085', '#0a4a3e']
  ];

  // ---------------------------------------------------------------- progressi
  function defaultProgress() {
    return { name: '', unlockedId: null, beaten: [], erasers: cfg.erasers.start, runId: Date.now(), intervals: 1, newInterval: false, idv: 2 };
  }
  let progress = defaultProgress();
  let firstVisit = true;   // nessun salvataggio: avvio rapido (un tocco sul titolo e si gioca contro il primo compagno)
  try {
    const raw = P.storage.getItem(STORE);
    if (raw) firstVisit = false;   // anche un salvataggio rovinato vuol dire che qui si è già giocato
    const saved = JSON.parse(raw || 'null');
    if (saved) {
      progress = Object.assign(defaultProgress(), saved);
      if (saved.idv !== 2) delete progress.idv;   // salvataggio vecchio: va convertito più sotto
    }
  } catch (e) { /* storage non disponibile: si gioca senza salvataggio */ }

  // Lo sblocco si salva per nome del compagno, così aggiungere o spostare
  // compagni non fa perdere i progressi. Converte i salvataggi vecchi (per numero).
  const OLD_ORDER = ['tonino', 'peppe', 'carmela', 'gennarino', 'ciro', 'assunta'];
  function ids() { return cfg.classmates.map(c => c.id); }
  if (!progress.unlockedId) {
    progress.unlockedId = typeof progress.unlocked === 'number'
      ? OLD_ORDER[Math.min(progress.unlocked, OLD_ORDER.length - 1)]
      : cfg.classmates[0].id;
  }
  delete progress.unlocked;
  // Salvatore è diventato Totore: aggiorna i salvataggi vecchi
  const RENAMED = { salvatore: 'totore', nunziatina: 'rosaria' };   // compagni rinominati
  if (RENAMED[progress.unlockedId]) progress.unlockedId = RENAMED[progress.unlockedId];
  progress.beaten = progress.beaten.map(id => RENAMED[id] || id);
  // Fino alla v0.02 gli id di Gennarino e Tonino erano scambiati ('tonino' era Gennarino):
  // i salvataggi senza idv 2 vengono convertiti una volta sola.
  if (progress.idv !== 2) {
    const SWAP = { tonino: 'gennarino', gennarino: 'tonino' };
    if (SWAP[progress.unlockedId]) progress.unlockedId = SWAP[progress.unlockedId];
    progress.beaten = progress.beaten.map(id => SWAP[id] || id);
    progress.idv = 2;
  }
  function unlockedIndex() {
    const i = ids().indexOf(progress.unlockedId);
    return i < 0 ? 0 : i;
  }
  function save() {
    P.storage.setItem(STORE, JSON.stringify(progress));
  }

  // ---------------------------------------------------------------- classifica personale
  // Ogni partita (da "Nuova partita") è una riga: quanti compagni battuti (il Prof è il nono) e in quanti intervalli.
  // In cima chi ne ha battuti di più; a parità, chi ha usato meno intervalli; poi il più vecchio.
  const RECORDS = 'qd-records-v1';
  function loadRecords() {
    try { const r = JSON.parse(P.storage.getItem(RECORDS) || '[]'); return Array.isArray(r) ? r : []; } catch (e) { return []; }
  }
  function sortRecords(r) {
    return r.sort((a, b) => b.beaten - a.beaten || a.intervals - b.intervals || a.date - b.date);
  }
  function recordRun() {
    const list = loadRecords();
    const row = { id: progress.runId, name: validName() || '', beaten: progress.beaten.length, intervals: progress.intervals, date: Date.now() };
    const i = list.findIndex(x => x.id === row.id);
    if (i >= 0) list[i] = row; else list.push(row);
    try { P.storage.setItem(RECORDS, JSON.stringify(sortRecords(list).slice(0, 20))); } catch (e) { /* niente */ }
  }
  const nInt = n => T(n === 1 ? 'oneInterval' : 'nIntervals', { n });

  // ---------------------------------------------------------------- schermate
  let introTok = 0;   // presentazione in attesa del ritratto: un altro clic o un cambio di schermata la annulla
  function show(id) {
    if (id !== 'scr-intro') introTok++;
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  }

  function erasersHtml(n) {
    let h = '';
    for (let i = 0; i < n; i++) h += '<i></i>';
    if (n === 0) h = '<i class="none"></i>';   // a zero si vede comunque la gomma, sbiadita, con ×0
    return h + '<span>×' + n + '</span>';
  }

  const miniPortrait = c => (c.thumb || 'assets/ritratti/' + c.id + '.webp').replace(/\.webp$/, '-mini.webp');
  function portraitInto(el, c, idx, big) {
    el.innerHTML = '';
    const ph = document.createElement('div');
    ph.className = 'portrait-ph';
    const col = PH_COLORS[idx % PH_COLORS.length];
    ph.style.setProperty('--c1', col[0]);
    ph.style.setProperty('--c2', col[1]);
    ph.textContent = c.name.charAt(0) + (c.nickname.replace(/['’]/g, '').trim().split(/\s+/).pop() || '').charAt(0).toUpperCase();
    const img = document.createElement('img');
    img.alt = c.name;
    let tried = 0;
    const exts = ['webp', 'png', 'jpg'];
    img.onload = () => { ph.remove(); };
    const pre = big ? 'assets/ritratti/' + c.id + '.webp' : miniPortrait(c);
    if (QDRender.cached(pre)) ph.style.visibility = 'hidden';   // immagine già pronta: il segnaposto non deve lampeggiare
    img.onerror = () => {
      tried++;
      if (tried < exts.length) img.src = 'assets/ritratti/' + c.id + '.' + exts[tried];
      else img.remove();
    };
    if (big) img.src = 'assets/ritratti/' + c.id + '.' + exts[0];
    // tondino: versione piccola (…-mini.webp, pochi KB); se manca, l'immagine grande
    if (!big) { const full = c.thumb || 'assets/ritratti/' + c.id + '.webp'; img.onerror = () => { img.onerror = null; img.src = full; }; img.src = miniPortrait(c); }
    // tondino: se il ritratto è a figura intera, ingrandisce sul viso (campo "face" del compagno)
    if (!big && c.face) {
      const f = c.face;
      img.style.objectPosition = (f.x * 100) + '% ' + (f.y * 100) + '%';
      img.style.transformOrigin = (f.x * 100) + '% ' + (f.y * 100) + '%';
      img.style.transform = 'translate(' + ((0.5 - f.x) * 100) + '%, ' + ((0.5 - f.y) * 100) + '%) scale(' + f.zoom + ')';
    }
    el.appendChild(ph);
    el.appendChild(img);
  }

  function numWord(n) {
    const it = { 5:'Cinque',10:'Dieci',12:'Dodici',15:'Quindici',20:'Venti',30:'Trenta' };
    const en = { 5:'Five',10:'Ten',12:'Twelve',15:'Fifteen',20:'Twenty',30:'Thirty' };
    return (QDI18n.lang === 'en' ? en : it)[n] || String(n);
  }

  // Lingua: testi fissi della pagina (attributi data-i18n)
  const T = QDI18n.t;
  const isDefaultName = n => !n || n === 'Tu' || n === 'You';
  const playerName = () => isDefaultName(progress.name) ? (cgName || T('you')) : progress.name;
  const mainClass = () => cfg.classmates.filter(c => !c.secret);   // il boss segreto non conta
  const completion = () => mainClass().filter(c => progress.beaten.includes(c.id)).length / mainClass().length * 100;
  function applyLang() {
    document.documentElement.lang = QDI18n.italian ? 'it' : 'en';
    document.title = T('docTitle', { cls: cfg.className });
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = T(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = T(el.dataset.i18nHtml, { m: cfg.recessMinutes, mw: numWord(cfg.recessMinutes) }); });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = T(el.dataset.i18nPh); });
    document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = T(el.dataset.i18nTitle); });
    document.querySelectorAll('.lang-btn').forEach(b => b.classList.toggle('on', b.dataset.lang === QDI18n.lang));
    // (il sottotitolo del vecchio titolo non c'è più)
    updateMuteLabel();
  }
  function setLang(l) {
    QDI18n.setLang(l);
    applyLang();
    buildTitle();
    if (titleStage === 'note' && paperEl) showPaper(paperPage === 'welcome' ? 'menu' : paperPage, { animate: false });
    if ($('#scr-class').classList.contains('active')) openClass();
  }
  function updateMuteLabel() { const b = $('#btn-mute'); b.textContent = QDAudio.isMuted() ? '🔇' : '🔊'; b.title = T('audio'); b.setAttribute('aria-label', T('audio')); }

  // ------------------------------------------------ titolo: lavagna, scritta a gesso, fogli accartocciati
  applyLang();
  (() => {   // lavagna vera, se c'è l'immagine
    const im = new Image();
    im.onload = () => { $('#title-board').style.backgroundImage = 'url("assets/sfondi/lavagna.webp")'; $('#title-board').classList.add('has-image'); };
    im.src = 'assets/sfondi/lavagna.webp';
  })();
  let titleStage = 'idle';   // idle -> write -> note -> go
  const FULL_RECESS = () => cfg.recessMinutes * 60000;
  const hasProgress = () => progress.beaten.length > 0 || unlockedIndex() > 0 ||
    (progress.recess > 0 && progress.recess < FULL_RECESS());
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // scritta del titolo: due immagini di gesso per lingua (titolo-it-1.png, titolo-it-2.png...) oppure, se mancano, testo
  let titleGen = 0;
  function buildTitle() {
    const lang = QDI18n.italian ? 'it' : 'en', box = $('#chalk-title'), gen = ++titleGen;   // le due versioni italiane hanno lo stesso titolo
    const words = lang === 'it' ? ['BATTAGLIA DI', 'QUADRATINI'] : ['QUADRATINI', 'BATTLE'];
    const urls = [1, 2].map(i => 'assets/sfondi/titolo-' + lang + '-' + i + '.webp');
    box.setAttribute('aria-label', lang === 'it' ? 'Battaglia di Quadratini' : 'Quadratini Battle');
    const done = () => box.classList.toggle('done', titleStage !== 'idle');   // niente animazione se ricostruita dopo
    const asText = () => {
      if (gen !== titleGen) return;
      box.className = 'chalk-title';
      box.innerHTML = words.map((w, i) => '<div class="cline l' + (i + 1) + '" style="--n:' + w.length + '">' +
        '<b class="ps p1">' + w + '</b><b class="ps p2">' + w + '</b><b class="ps p3">' + w + '</b></div>').join('');
      done();
    };
    let ok = 0;
    const imgs = [];
    urls.forEach(u => { const im = new Image(); imgs.push(im); im.onload = () => { if (++ok === 2 && gen === titleGen) {
      box.className = 'chalk-title photo';
      // larghezze in proporzione alle immagini: la riga più larga occupa tutto
      const w = imgs.map(i => i.naturalWidth), m = Math.max(w[0], w[1]);
      box.innerHTML = '<img class="cl l1" src="' + urls[0] + '" alt="" style="width:' + (w[0] / m * 100) + '%">' +
        '<img class="cl l2" src="' + urls[1] + '" alt="" style="width:' + (w[1] / m * 100) + '%">';
      done();
      QDAudio.loadFiles();   // titolo pronto: ora i suoni
    } }; im.onerror = () => { if (ok >= 0) { ok = -9; asText(); QDAudio.loadFiles(); } }; im.src = u; });
    asText();   // subito il testo; se le immagini ci sono lo sostituiscono
  }
  buildTitle();


  // ---- comandi: come si tracciano le righe (salvati a parte, valgono per tutte le partite)
  const CONTROLS = 'qd-controls';
  let controls = { touch: 'swipe', hover: true };   // telefono: trascina; PC: anteprima al passaggio
  try {
    const c = JSON.parse(P.storage.getItem(CONTROLS) || 'null');
    if (c && ['swipe', 'preview', 'tap'].includes(c.touch)) controls.touch = c.touch;
    if (c && typeof c.hover === 'boolean') controls.hover = c.hover;
  } catch (e) { /* valori predefiniti */ }
  function saveControls() { try { P.storage.setItem(CONTROLS, JSON.stringify(controls)); } catch (e) { /* niente */ } }
  // quali opzioni mostrare: touch, mouse o tutte e due (portatile con schermo touch)
  const mm = q => !!(window.matchMedia && window.matchMedia(q).matches);
  const hasTouch = () => mm('(any-pointer: coarse)') || (navigator.maxTouchPoints || 0) > 0;
  const hasMouse = () => mm('(any-pointer: fine)') || mm('(any-hover: hover)') || !hasTouch();

  // pulsanti lingua: Italiano + Napoletano (tricolore con lo stemma di Napoli), Italiano, English
  const FLAG_IT = '<rect width="10" height="20" fill="#009246"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce2b37"/>';
  const FLAG_NAP = FLAG_IT +
    '<g stroke="#2a2a2a" stroke-width=".45" stroke-linejoin="round">' +
    '<path d="M11.5 7.6H18.5V11.6Q18.5 15.1 15 16.4Q11.5 15.1 11.5 11.6Z" fill="#d42a2a"/>' +
    '<path d="M11.5 7.6H18.5V11.6H11.5Z" fill="#f2c230"/>' +
    '<path d="M11.9 6.9V3.9H13V4.9H13.7V3.9H14.8V4.9H15.4V3.9H16.5V4.9H17.1V3.9H18.1V6.9Z" fill="#9b9b9b"/>' +
    '</g>';
  const FLAG_EN = '<rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#c8102e" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="13"/><path d="M30 0V40M0 20H60" stroke="#c8102e" stroke-width="8"/>';
  const LANGS = [
    { code: 'it', label: 'Italiano + Napoletano', box: '0 0 30 20', flag: FLAG_NAP },
    { code: 'itp', label: 'Italiano', box: '0 0 30 20', flag: FLAG_IT },
    { code: 'en', label: 'English', box: '0 0 60 40', flag: FLAG_EN }
  ];
  const langButtons = () => LANGS.map(l => '<button class="lang-btn' + (QDI18n.lang === l.code ? ' on' : '') + '" data-lang="' + l.code + '">' +
    '<svg class="flag-ico" viewBox="' + l.box + '" aria-hidden="true">' + l.flag + '</svg><span>' + l.label + '</span></button>').join('');

  // ---- fogli: ogni scelta apre un foglio nuovo con il suo testo (tranne "Seleziona lingua")
  let paperEl = null, paperPage = 'menu', paperLock = null;
  function showPaper(page, opts) {
    opts = opts || {};
    paperPage = page;
    const slot = $('#paper-slot'), old = paperEl;
    const el = document.createElement('div');
    el.className = 'cpaper' + (opts.animate === false ? '' : ' in');
    el.innerHTML = '<div class="paper-body"></div>';
    slot.appendChild(el);
    paperEl = el;
    PAGES[page](el.querySelector('.paper-body'), opts);
    if (old) { old.classList.remove('in'); old.classList.add('out'); setTimeout(() => old.remove(), 500); }
    if (opts.animate !== false) QDAudio.play('carta');
  }
  const validName = () => !isDefaultName(progress.name) && progress.name;
  function startGame(kind, name) {
    titleStage = 'go';
    QDAudio.play('click');
    if (kind === 'new') {
      progress = defaultProgress();
      progress.unlockedId = cfg.classmates[0].id;
      progress.name = name || progress.name;
    }
    startRecess();
    save();
    openClass();
  }
  const PAGES = {
    menu(body) {
      const has = hasProgress(), nm = validName();
      const info = !has ? '' : '(' + T('contRun', { n: progress.beaten.length, i: nInt(progress.intervals) }) + ')';
      body.innerHTML =
        '<button class="opt' + (has ? '' : ' off') + '" data-a="continue"' + (has ? '' : ' disabled title="' + esc(T('noSave')) + '"') + '>' +
          T('optContinue') + (has && nm ? ' <small>(' + esc(nm) + ')</small>' : '') +
          (has ? '<span class="sub">' + esc(info) + '</span>' : '') + '</button>' +
        '<button class="opt" data-a="new">' + T('optNew') + '</button>' +
        '<button class="opt" data-a="rank">' + T('optRank') + '</button>' +
        '<button class="opt" data-a="instr">' + T('optInstr') + '</button>' +
        '<button class="opt" data-a="controls">' + T('optControls') + '</button>' +
        '<button class="opt" data-a="lang">' + T('optLang') + '</button>' +
        '<div class="flags' + (paperLock === 'lang' ? ' open' : '') + '">' +
          langButtons() +
        '</div>';
      body.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => {
        if (titleStage !== 'note') return;
        const a = b.dataset.a;
        if (a === 'continue') { if (!has) return; QDAudio.play('click'); showPaper('welcome'); }
        else if (a === 'new') { QDAudio.play('click'); showPaper('name'); }
        else if (a === 'instr') { QDAudio.play('click'); showPaper('instr'); }
        else if (a === 'rank') { QDAudio.play('click'); showPaper('rank'); }
        else if (a === 'controls') { QDAudio.play('click'); showPaper('controls'); }
        else if (a === 'lang') {
          QDAudio.play('click');
          paperLock = paperLock === 'lang' ? null : 'lang';
          body.querySelector('.flags').classList.toggle('open', paperLock === 'lang');
        }
      }));
      body.querySelectorAll('.lang-btn').forEach(b => b.addEventListener('click', () => { QDAudio.play('click'); setLang(b.dataset.lang); }));
    },
    welcome(body) {
      const info = T('contRun', { n: progress.beaten.length, i: nInt(progress.intervals) });
      body.innerHTML = '<div class="p-head">' + esc(T('welcomeBack', { name: validName() || T('you') })) + '</div><div class="p-text">' + esc(info) + '</div>';
      titleStage = 'go';
      setTimeout(() => startGame('continue'), 1700);
    },
    name(body) {
      const warn = hasProgress() ? '<div class="p-warn">' + esc(T('newWarn')) + '</div>' : '';
      body.innerHTML = '<div class="p-head">' + T('askName') + '</div>' +
        '<input id="in-name" maxlength="12" autocomplete="off" placeholder="' + esc(T('namePh')) + '" value="' + esc(validName() || '') + '">' + warn +
        '<button class="opt" data-a="start">' + T('optStart') + '</button>' +
        '<button class="opt small" data-a="back">' + T('back') + '</button>';
      const inp = body.querySelector('#in-name'), startBtn = body.querySelector('[data-a=start]');
      if (!inp.value && cgName) inp.value = cgName;
      // il nome è obbligatorio: senza nome "Inizia" resta spento
      const okName = () => { const v = inp.value.trim(); return !!v && !isDefaultName(v); };
      const refresh = () => { const ok = okName(); startBtn.disabled = !ok; startBtn.classList.toggle('off', !ok); };
      inp.addEventListener('input', refresh); refresh();
      const go = () => { if (titleStage === 'note' && okName()) startGame('new', inp.value.trim()); };
      startBtn.addEventListener('click', go);
      body.querySelector('[data-a=back]').addEventListener('click', () => { if (titleStage === 'note') { QDAudio.play('click'); showPaper('menu'); } });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      setTimeout(() => { try { inp.focus(); } catch (e) { /* niente */ } }, 600);
    },
    rank(body) {
      const list = sortRecords(loadRecords()).slice(0, 10);
      const fmt = d => { const t = new Date(d), z = v => String(v).padStart(2, '0');
        return z(t.getDate()) + '/' + z(t.getMonth() + 1) + '/' + String(t.getFullYear()).slice(2) + ' ' + z(t.getHours()) + ':' + z(t.getMinutes()); };
      const rows = list.map((r, i) => '<tr' + (r.id === progress.runId ? ' class="me"' : '') + '><td>' + (i + 1) + '</td><td>' + esc(r.name || '–') +
        '</td><td>' + r.beaten + '</td><td>' + r.intervals + '</td><td class="d">' + fmt(r.date) + '</td></tr>').join('');
      body.innerHTML = '<div class="p-head">' + T('rankTitle') + '</div>' +
        (list.length ? '<table class="p-rank"><tr><th>#</th><th>' + T('colName') + '</th><th>' + T('colBeaten') + '</th><th>' + T('colInt') +
          '</th><th>' + T('colDate') + '</th></tr>' + rows + '</table>' : '<div class="p-text">' + T('rankEmpty') + '</div>') +
        '<button class="opt small" data-a="back">' + T('back') + '</button>';
      body.querySelector('[data-a=back]').addEventListener('click', () => { if (titleStage === 'note') { QDAudio.play('click'); showPaper('menu'); } });
    },
    controls(body) {
      const opt = (group, val, on, label, desc) => '<button class="ctl' + (on ? ' on' : '') + '" data-g="' + group + '" data-v="' + val + '">' +
        '<span class="ctl-name">' + label + '</span><span class="ctl-desc">' + desc + '</span></button>';
      let html = '<div class="p-head">' + T('ctlTitle') + '</div>';
      if (hasTouch()) {
        html += '<div class="ctl-group">' + (hasMouse() ? '<div class="ctl-sub">' + T('ctlTouch') + '</div>' : '') +
          opt('touch', 'swipe', controls.touch === 'swipe', T('ctlSwipe'), T('ctlSwipeD')) +
          opt('touch', 'preview', controls.touch === 'preview', T('ctlPreview'), T('ctlPreviewD')) +
          opt('touch', 'tap', controls.touch === 'tap', T('ctlTap'), T('ctlTapD')) + '</div>';
      }
      if (hasMouse()) {
        html += '<div class="ctl-group">' + (hasTouch() ? '<div class="ctl-sub">' + T('ctlMouse') + '</div>' : '') +
          opt('hover', 'on', controls.hover, T('ctlHoverOn'), T('ctlHoverOnD')) +
          opt('hover', 'off', !controls.hover, T('ctlHoverOff'), T('ctlHoverOffD')) + '</div>';
      }
      body.innerHTML = html + '<button class="opt small" data-a="back">' + T('back') + '</button>';
      body.querySelectorAll('.ctl').forEach(b => b.addEventListener('click', () => {
        if (titleStage !== 'note') return;
        QDAudio.play('click');
        if (b.dataset.g === 'touch') controls.touch = b.dataset.v; else controls.hover = b.dataset.v === 'on';
        saveControls();
        body.querySelectorAll('.ctl[data-g="' + b.dataset.g + '"]').forEach(x => x.classList.toggle('on', x === b));
      }));
      body.querySelector('[data-a=back]').addEventListener('click', () => { if (titleStage === 'note') { QDAudio.play('click'); showPaper('menu'); } });
    },
    instr(body) {
      body.innerHTML = '<div class="p-head">' + T('rulesTitle') + '</div><div class="p-rules">' + T('rules', { m: cfg.recessMinutes }) + '</div>' +
        '<button class="opt" data-a="ok">' + T('gotIt') + '</button>';
      body.querySelector('[data-a=ok]').addEventListener('click', () => { if (titleStage === 'note') { QDAudio.play('click'); showPaper('menu'); } });
    }
  };
  function resetTitle() {
    titleStage = 'idle';
    paperLock = null;
    $('#title-board').classList.remove('writing', 'stamp', 'bang');
    $('#scr-title').classList.remove('noted');
    $('#paper-slot').innerHTML = '';
    paperEl = null;
    $('#title-hint').style.display = '';
    buildTitle();
  }
  function startTitle() {
    if (titleStage !== 'idle') return;
    titleStage = 'write';
    QDAudio.unlock();
    $('#title-hint').style.display = 'none';
    const B = $('#title-board');
    B.classList.add('writing');                       // la scritta si scrive col gesso, a mano calcata più volte
    QDAudio.play('gesso', 1900);
    setTimeout(() => B.classList.add('stamp'), 2050); // "N minuti di fuoco" schiaffato come un timbro
    setTimeout(() => { QDAudio.play('timbro'); B.classList.add('bang'); }, 2050 + 120);
    setTimeout(() => { $('#scr-title').classList.add('noted'); showPaper('menu'); }, 3150);
    setTimeout(() => { titleStage = 'note'; }, 3750);
  }
  // clic: suona la campanella dell'intervallo, poi il gesso scrive il titolo
  let ringing = false;
  function ringAndStart() {
    if (titleStage !== 'idle' || ringing) return;
    ringing = true;
    QDAudio.unlock();
    QDAudio.play('campanella');
    $('#title-hint').style.display = 'none';
    if (firstVisit) { quickStart(); return; }
    setTimeout(() => { ringing = false; startTitle(); }, 1300);
  }
  // Primo avvio: niente menu, nome, classe e presentazione: subito la partita contro il primo compagno, con la penna.
  // Il nome si chiede dopo, sul foglio del risultato (facoltativo).
  function quickStart() {
    titleStage = 'go';
    firstVisit = false;
    progress = defaultProgress();
    progress.unlockedId = cfg.classmates[0].id;
    progress.quick = true;   // partita d'avvio rapido: al risultato si chiede il nome
    startRecess();
    save();
    current = 0;
    setTimeout(() => { ringing = false; startMatch('penna'); }, 700);
  }
  $('#scr-title').addEventListener('pointerdown', e => { if (!e.target.closest('.cpaper')) ringAndStart(); });
  // da tastiera: la sezione non ha il focus, quindi l'ascolto sta sul documento
  document.addEventListener('keydown', e => {
    if (!$('#scr-title').classList.contains('active')) return;
    if (e.ctrlKey || e.metaKey || e.altKey || /^(F\d+|Shift|Control|Alt|Meta|Tab|CapsLock)$/.test(e.key)) return;
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    ringAndStart();
  });

  // ------------------------------------------------ ricreazione: tutto il giro in N minuti
  function fmtTime(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function startRecess() {
    if (!(progress.recess > 0)) progress.recess = cfg.recessMinutes * 60000;
    if (progress.newInterval) { progress.intervals = (progress.intervals || 1) + 1; progress.newInterval = false; }
  }
  let recessLast = performance.now(), recessSaved = 0;
  function recessTick() {
    const now = performance.now(), dt = now - recessLast;
    recessLast = now;
    const on = progress.recess > 0;
    // il tempo scorre solo in classe e durante la partita (non nel menu, nella presentazione o nella scelta dello strumento)
    const where = document.querySelector('.screen.active'), wid = where && where.id;
    const running = on && (wid === 'scr-class' || wid === 'scr-game') && !document.hidden &&
      !$('#overlay-recess').classList.contains('show') && !$('#overlay-video').classList.contains('show');
    if (running) {
      progress.recess -= dt;
      if (now - recessSaved > 5000) { recessSaved = now; save(); }
      if (progress.recess <= 0) return endRecess();
    }
    document.querySelectorAll('.recess-clock').forEach(el => {
      el.textContent = on ? '⏰ ' + fmtTime(progress.recess) : '';
      el.classList.toggle('show', on);
      el.classList.toggle('urgent', on && progress.recess < 60000);
    });
  }
  setInterval(recessTick, 250);
  document.addEventListener('visibilitychange', () => { recessLast = performance.now(); });
  function endRecess() {
    progress.recess = 0;
    progress.newInterval = true;   // la prossima ricreazione è un intervallo nuovo
    save();
    if (match) { match.destroy(); match = null; }
    P.gameplayStop();
    QDAudio.stopAmbient();
    QDAudio.play('campanella');
    $('#overlay-result').classList.remove('show');
    $('#recess-text').textContent = T('recessOverText', { n: mainClass().filter(c => progress.beaten.includes(c.id)).length, t: mainClass().length });
    $('#overlay-recess').classList.add('show');
  }
  $('#btn-wip-ok').addEventListener('click', () => { QDAudio.play('click'); $('#overlay-wip').classList.remove('show'); });
  $('#btn-recess-ok').addEventListener('click', () => {
    $('#overlay-recess').classList.remove('show');
    resetTitle();
    show('scr-title');
  });

  // Classe vista dall'alto: immagine di sfondo (se c'è) + anteprime dei compagni sui posti
  let roomMode = null;   // 'image' | 'drawn'
  function buildRoom() {
    const R = cfg.classroom;
    const room = $('#room');
    room.style.setProperty('--aspect', R.aspect);
    const bd = $('#room-board');
    Object.assign(bd.style, { left: R.board.x * 100 + '%', top: R.board.y * 100 + '%', width: R.board.w * 100 + '%', height: R.board.h * 100 + '%' });
    room.querySelectorAll('.seat, .fdesk, .tdesk').forEach(n => n.remove());
    if (roomMode === null && QDRender.cached(R.image)) {
      roomMode = 'image'; room.style.backgroundImage = 'url("' + R.image + '")'; room.classList.add('has-image');
    }
    if (roomMode === null) {
      roomMode = 'drawn';
      const probe = new Image();
      probe.onload = () => { roomMode = 'image'; room.style.backgroundImage = 'url("' + R.image + '")'; room.classList.add('has-image'); buildRoom(); };
      probe.src = R.image;
    }
    if (roomMode === 'drawn') drawRoomFurniture(room);
    cfg.classmates.forEach((c, i) => {
      const p = R.seats[i] || { x: 0.1 + 0.1 * i, y: 0.5 };
      // cfg.testUnlock: compagni sfidabili subito, per provarli (non cambia i progressi salvati)
      const locked = i > unlockedIndex() && !(cfg.testUnlock || []).includes(c.id);
      if (c.secret && locked) return;   // il boss segreto non si vede finché non sblocchi
      const beaten = progress.beaten.includes(c.id);
      const b = document.createElement('button');
      b.className = 'seat' + (locked ? ' locked' : '') + (beaten ? ' beaten' : '') + (i === unlockedIndex() && !beaten ? ' next' : '');
      b.style.left = p.x * 100 + '%';
      b.style.top = p.y * 100 + '%';
      b.style.setProperty('--size', R.seatSize * 100 + '%');
      b.classList.add(p.x < 0.5 ? 'side-l' : 'side-r'); // in verticale il cartellino va verso il corridoio
      const th = document.createElement('div');
      th.className = 'thumb';
      portraitInto(th, c, i);
      b.appendChild(th);
      const wip = !locked && (cfg.wip || []).includes(c.id);
      if (wip) { b.classList.add('wip'); const w = document.createElement('span'); w.className = 'wip-badge'; w.textContent = 'WIP'; b.appendChild(w); }
      if (locked) { const l = document.createElement('span'); l.className = 'badge'; l.textContent = '🔒'; b.appendChild(l); }
      else if (beaten) { const l = document.createElement('span'); l.className = 'badge ok'; l.textContent = '✓'; b.appendChild(l); }
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.innerHTML = '<b></b><small></small>';
      tag.querySelector('b').textContent = c.name;
      tag.querySelector('small').textContent = locked ? '' : QDI18n.rival(c, 'nickname').text;
      const ng = QDI18n.rival(c, 'nickname').gloss;
      if (ng && !locked) tag.title = ng;
      b.appendChild(tag);
      const nickGloss = QDI18n.rival(c, 'nickname').gloss;
      // il soprannome si scopre solo quando il compagno è sbloccato
      b.title = locked ? c.name + ' — ' + T('lockedHint') : c.name + ' "' + QDI18n.rival(c, 'nickname').text + '"';
      if (wip) b.addEventListener('click', () => { QDAudio.play('carta'); $('#overlay-wip').classList.add('show'); });
      else if (!locked) b.addEventListener('click', () => {
        QDAudio.play('click');
        const tok = ++introTok;
        QDRender.preload(['assets/ritratti/' + c.id + '.webp'], 2500).then(() => { if (tok === introTok) openIntro(i); });
      });
      room.appendChild(b);
    });
  }
  // Versione disegnata (finché non c'è l'immagine): 3 file da 4 banchi doppi + cattedra
  function drawRoomFurniture(room) {
    const t = document.createElement('div');
    t.className = 'tdesk';
    room.appendChild(t);
    const cols = [0.16, 0.385, 0.615, 0.84], rows = [0.355, 0.55, 0.745];
    rows.forEach(y => cols.forEach(x => {
      const d = document.createElement('div');
      d.className = 'fdesk';
      d.style.left = x * 100 + '%';
      d.style.top = y * 100 + '%';
      room.appendChild(d);
    }));
  }

  // Classe
  // classe e tondini dei compagni: si caricano già sul titolo, e la prima volta si aspetta che siano pronti
  const classImages = () => [cfg.classroom.image].concat(cfg.classmates.filter(c => !c.secret).map(miniPortrait));
  let classReady = false, classWait = false;
  let privateWarned = false;   // avviso "progressi non salvati" (navigazione privata) una volta sola
  const verLabel = () => (cfg.release ? cfg.release + ' · ' : 'v ') + cfg.version;
  function openClass() {
    if (!classReady) {
      if (!classWait) { classWait = true; QDRender.preload(classImages(), 3000).then(() => { classReady = true; classWait = false; openClass(); }); }
      return;
    }
    buildRoom();
    $('#lbl-player').textContent = playerName();
    // sulla lavagna, nel quadratino chiuso, l'iniziale del giocatore
    $('#board-initial').textContent = (playerName()[0] || 'T').toUpperCase();
    $('#lbl-version').textContent = verLabel();
    $('#lbl-erasers').innerHTML = erasersHtml(progress.erasers);
    // su CrazyGames: un video scelto dal giocatore vale una gomma
    $('#btn-reward').style.display = P.adsAvailable() && progress.erasers < cfg.erasers.max ? '' : 'none';
    $('#btn-reward').innerHTML = '<span class="reward-ico" aria-hidden="true">🎬</span> ' + esc(T('rewardBtn'));
    updateMuteLabel();
    show('scr-class');
    if (P.storage.persistent === false && !privateWarned) {
      privateWarned = true;
      const n = $('#note-private'); n.textContent = T('noSave'); n.classList.add('show');
      setTimeout(() => n.classList.remove('show'), 6000);
    }
    // sul telefono in verticale la classe scorre: porta in vista il prossimo da sfidare
    const nx = document.querySelector('#room .seat.next') || document.querySelector('#room .seat:not(.locked)');
    if (nx) nx.scrollIntoView({ block: 'nearest', inline: 'center' });
    const nxc = cfg.classmates[Math.min(unlockedIndex(), cfg.classmates.length - 1)];
    if (nxc) setTimeout(() => QDRender.preload(['assets/ritratti/' + nxc.id + '.webp'], 0), 300);
    QDAudio.startAmbient();
  }
  $('#btn-mute').addEventListener('click', () => {
    QDAudio.setMuted(!QDAudio.isMuted());
    updateMuteLabel();
    if (!QDAudio.isMuted()) QDAudio.startAmbient();
  });
  $('#btn-reward').addEventListener('click', async () => {
    const b = $('#btn-reward');
    if (b.disabled) return;
    b.disabled = true;
    QDAudio.stopAmbient();
    const ok = await P.rewarded();
    b.disabled = false;
    if (ok) {
      progress.erasers = Math.min(cfg.erasers.max, progress.erasers + 1);
      save();
    }
    openClass();
  });
  // torna al menu principale: lavagna già scritta e foglio con le scelte, senza rifare l'animazione
  $('#btn-menu').addEventListener('click', () => {
    QDAudio.play('click');
    QDAudio.stopAmbient();
    save();
    resetTitle();
    show('scr-title');
    titleStage = 'write';
    $('#chalk-title').classList.add('done');
    $('#title-hint').style.display = 'none';
    $('#title-board').classList.add('stamp');
    $('#scr-title').classList.add('noted');
    showPaper('menu');
    setTimeout(() => { titleStage = 'note'; }, 450);
  });
  $('#btn-reset').addEventListener('click', () => {
    if (!confirmReset()) return;
    const n = progress.name;
    progress = defaultProgress();
    progress.unlockedId = cfg.classmates[0].id;
    progress.name = n;
    startRecess();          // ricominciando parte anche una ricreazione nuova
    save();
    openClass();
  });
  let resetArmed = 0;
  function confirmReset() {
    // doppio tocco entro 3 secondi invece di una finestra di conferma
    const now = Date.now();
    if (now - resetArmed < 3000) { resetArmed = 0; return true; }
    resetArmed = now;
    $('#btn-reset').textContent = T('resetSure');
    setTimeout(() => { $('#btn-reset').textContent = T('reset'); }, 3000);
    return false;
  }

  // Intro stile GTA
  let current = 0;
  function openIntro(i) {
    current = i;
    const c = cfg.classmates[i];
    const col = PH_COLORS[i % PH_COLORS.length];
    const scr = $('#scr-intro');
    scr.style.setProperty('--c1', col[0]);
    scr.style.setProperty('--c2', col[1]);
    // riavvia le animazioni
    scr.querySelectorAll('.gta-portrait, .gta-text').forEach(el => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; });
    const box = scr.querySelector('.gta-portrait');
    portraitInto(box, c, i, true);
    $('#intro-name').textContent = c.name;
    $('#intro-nick').textContent = '"' + QDI18n.rival(c, 'nickname').text + '"';
    setGloss($('#intro-nick-gloss'), QDI18n.rival(c, 'nickname').gloss);
    // Una frase corta senza sottotitolo si mostra grande, come motto del personaggio
    const motto = !c.tagline && c.description.length <= 90;
    const tg = motto ? QDI18n.rival(c, 'description') : QDI18n.rival(c, 'tagline');
    const desc = QDI18n.rival(c, 'description');
    $('#intro-tag').textContent = tg.text;
    $('#intro-tag').style.display = tg.text ? '' : 'none';
    $('#intro-tag').classList.toggle('motto', motto);
    setGloss($('#intro-tag-gloss'), tg.gloss);
    $('#intro-desc').textContent = motto ? '' : desc.text;
    $('#intro-desc').style.display = motto ? 'none' : '';
    const labels = T('stats');
    let sh = '';
    Object.keys(labels).forEach(k => {
      sh += '<span>' + labels[k] + '</span><span class="bar">';
      for (let s = 1; s <= 5; s++) sh += '<i class="' + (s <= c.stats[k] ? 'on' : '') + '"></i>';
      sh += '</span>';
    });
    $('#intro-stats').innerHTML = sh;
    const f = QDRender.fieldFor(cfg, c);
    $('#intro-grid').textContent = T('field') + ': ' +
      (f.mask ? T('fieldShape', { n: f.boxes }) : T('fieldGrid', { c: f.cols, r: f.rows })) +
      '  ·  ' + T('uses') + ': ' + toolLabel(f.tool).toLowerCase();
    show('scr-intro');
    QDAudio.play('intro');
  }
  $('#scr-intro').addEventListener('click', () => { QDAudio.play('click'); openTools(); });

  function setGloss(el, g) { el.textContent = g ? '(' + g + ')' : ''; el.style.display = g ? '' : 'none'; }
  function toolLabel(k) { return (T('tools') || {})[k] || cfg.tools[k].label; }

  // Scelta strumento
  function openTools() {
    const list = $('#tool-list');
    list.innerHTML = '';
    Object.keys(cfg.tools).forEach(k => {
      const t = cfg.tools[k];
      const b = document.createElement('button');
      b.className = 'tool';
      const cv = document.createElement('canvas');
      cv.width = 280; cv.height = 80;
      b.appendChild(cv);
      const l = document.createElement('span'); l.className = 'tl'; l.textContent = toolLabel(k); l.style.color = t.color;
      const tt = document.createElement('span'); tt.className = 'tt' + (t.erasable ? ' ok' : '');
      tt.textContent = t.erasable ? T('toolErasable') : T('toolIndelible');
      b.appendChild(l); b.appendChild(tt);
      b.addEventListener('click', () => { QDAudio.play('tratto-' + k); startMatch(k); });
      list.appendChild(b);
      QDRender.drawToolSample(cv, cfg, k, t.color);
    });
    show('scr-tools');
  }
  $('#btn-tools-back').addEventListener('click', openClass);

  // Video della mano (se presente)
  function playHandVideo() {
    return new Promise(resolve => {
      if (!cfg.handVideo) return resolve();   // nessun video: niente richieste a file inesistenti
      const ov = $('#overlay-video');
      const v = $('#hand-video');
      const sources = ['assets/video/mano-intro.webm', 'assets/video/mano-intro.mp4'];
      let i = 0, done = false;
      function end() {
        if (done) return;
        done = true;
        v.pause();
        ov.classList.remove('show');
        v.removeAttribute('src');
        resolve();
      }
      v.onerror = () => { i++; if (i < sources.length) v.src = sources[i]; else end(); };
      v.onloadeddata = () => { ov.classList.add('show'); v.play().catch(end); };
      v.onended = end;
      ov.onclick = end;
      setTimeout(() => { if (!ov.classList.contains('show')) end(); }, 1500);
      setTimeout(end, 8000);
      v.src = sources[0];
    });
  }

  // ---------------------------------------------------------------- partita
  const canvas = $('#board');
  const renderer = QDRender.create(canvas, cfg);
  window.QD_RENDER = renderer; // per i test e il pannello diagnostico
  let match = null;
  let lastTool = 'penna';
  let toastTimer = 0;

  const hud = {
    /** Chi deve muovere: true = tu ("Tocca a te!" nella striscia di carta), false = compagno, null = partita finita. */
    turn(mine) {
      const el = $('#thinking');
      if (mine === true) {
        if (!el.classList.contains('mine') || !el.classList.contains('show')) {
          el.querySelector('.who').textContent = T('yourTurn') + '!';
          el.classList.add('mine', 'show');
        }
      } else if (el.classList.contains('mine')) el.classList.remove('mine', 'show');
    },
    setErasers(n, erasable, can) {
      $('#hud-erasers').innerHTML = erasersHtml(n);
      const b = $('#btn-erase');
      b.style.display = erasable ? '' : 'none';
      b.disabled = !can;
    },
    clock(frac, secs, alarm) {
      const el = $('#clock');
      if (frac === null || frac === undefined) { el.classList.remove('show', 'hurry', 'alarm'); return; }
      el.classList.add('show');
      el.classList.toggle('alarm', !!alarm);
      el.classList.toggle('hurry', secs <= 5);
      el.querySelector('i').style.width = (frac * 100).toFixed(1) + '%';
      el.querySelector('.clock-txt').textContent = secs >= 60 ? Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0') : secs + 's';
    },
    thinking(name) {
      const el = $('#thinking');
      if (name) { el.classList.remove('mine'); el.querySelector('.who').textContent = name; el.classList.add('show'); }
      else if (!el.classList.contains('mine')) el.classList.remove('show');
    },
    /** Guida della prima partita: mano che mostra il gesto su una riga (null = nascondi). */
    guide(g) {
      const el = $('#guide');
      if (!g) { el.classList.remove('show'); return; }
      const st = el.style;
      st.setProperty('--x1', g.x1 + 'px'); st.setProperty('--y1', g.y1 + 'px');
      st.setProperty('--x2', g.x2 + 'px'); st.setProperty('--y2', g.y2 + 'px');
      st.setProperty('--xm', (g.x1 + g.x2) / 2 + 'px'); st.setProperty('--ym', (g.y1 + g.y2) / 2 + 'px');
      el.classList.toggle('swipe', !!g.swipe);
      const t = el.querySelector('.guide-txt');
      if (t.textContent !== g.text) t.textContent = g.text;
      el.classList.add('show');
    },
    toast(msg, ms) {
      const t = $('#toast');
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.remove('show'), ms || 1800);
    }
  };

  async function startMatch(toolKey) {
    lastTool = toolKey;
    QDAudio.stopAmbient();
    const rival = cfg.classmates[current];
    // il foglio del compagno si carica mentre scorre il video della mano: la partita compare già col suo foglio
    const firstMatch = !progress.tutorialDone && !progress.beaten.length;
    // pausa pubblicitaria solo quando si rientra in partita (decide Poki se mostrarla); mai nella primissima partita
    if (!firstMatch) await P.midgame();
    await Promise.all([playHandVideo(), QDRender.preload([QDRender.fieldFor(cfg, rival).sheet.image], 5000)]);
    if (match) match.destroy();
    show('scr-game');
    match = QDGame.start({
      cfg, renderer, canvas, rival, hud,
      playerName: playerName(),
      playerTool: toolKey,
      controls: () => controls,
      // prima partita in assoluto: comincia il giocatore e una mano mostra come si traccia
      tutorial: firstMatch,
      firstTurn: firstMatch ? 0 : null,
      onTutorialMove() { progress.tutorialDone = true; save(); },
      erasers: progress.erasers,
      onErasers(n) { progress.erasers = n; save(); },
      onEnd: showResult
    });
    window.QD_MATCH = match; // per i test
    window.QD_RENDER = renderer;
    renderer.overview(2000);   // prima tutto il foglio, poi la griglia da vicino se serve
    P.gameplayStart();
  }

  function showResult(r) {
    P.gameplayStop();
    const c = cfg.classmates[current];
    const firstWin = r.win && !progress.beaten.includes(c.id);
    let extra = '';
    progress.erasers = r.erasers;
    if (r.win) {
      // la gomma si guadagna solo vincendo con penna o pennarello
      if (!cfg.tools[lastTool].erasable) {
        const before = progress.erasers;
        progress.erasers = Math.min(cfg.erasers.max, progress.erasers + cfg.erasers.perWin);
        if (progress.erasers > before) extra += T('plusEraser');
        else extra += T('maxErasers');
      }
      if (!progress.beaten.includes(c.id)) { progress.beaten.push(c.id); recordRun(); }
      if (current === unlockedIndex() && current < cfg.classmates.length - 1) {
        progress.unlockedId = cfg.classmates[current + 1].id;
        const nx = cfg.classmates[current + 1];
        if (!nx.secret) extra += T('unlocked', { name: nx.name, nick: QDI18n.rival(nx, 'nickname').text });
      }
      if (c.finale) {
        extra += (extra ? ' ' : '') + T('beatAll', { cls: cfg.className });
        if (progress.recess > 0) { extra += ' ' + T('recessWon'); progress.recess = 0; }
        if (firstWin && cfg.classmates.some(x => x.secret)) extra += ' ' + T('secretUnlocked');
      } else if (c.secret && firstWin) {
        extra += T('secretBeaten');
      }
    }
    save();
    if (r.win) P.progress(completion());
    // la festa di CrazyGames solo per l'impresa vera: battere il boss la prima volta
    if (firstWin && c.finale) P.happytime();
    // tempo scaduto: la spiegazione va piccola sotto il titolo, tra parentesi
    $('#res-sub').textContent = r.timeout ? T('timeUpInfo', { name: c.name }) : '';
    $('#res-sub').style.display = r.timeout ? '' : 'none';
    $('#res-title').textContent = r.timeout ? T('timeUp') : r.win ? T('won') : r.draw ? T('draw') : T('lost');
    $('#res-score').textContent = r.score[0] + ' – ' + r.score[1];
    const q = r.draw ? { text: T('drawQuote'), gloss: '' } : QDI18n.rival(c, r.win ? 'win' : 'lose');
    $('#res-quote').textContent = c.name + ': "' + q.text + '"';
    setGloss($('#res-gloss'), q.gloss);
    $('#res-extra').textContent = extra;
    const askName = progress.quick && isDefaultName(progress.name);
    $('#res-name').style.display = askName ? '' : 'none';
    if (askName) { $('#in-res-name').value = ''; $('#in-res-name').placeholder = T('namePh'); $('#lbl-res-name').textContent = T('nameLater'); }
    resultNameCheck();
    $('#overlay-result').classList.add('show');
  }

  // tra una partita e l'altra può partire una pubblicità (al massimo ogni 3 minuti)
  // nome scritto sul foglio del risultato (avvio rapido): si salva appena si esce dal risultato
  // il nome è obbligatorio: finché manca, "Rivincita" e "Cerca altri sfidanti" restano spenti
  function resultNameOk() {
    const box = $('#res-name');
    if (!box || box.style.display === 'none') return true;
    const v = $('#in-res-name').value.trim();
    return !!v && !isDefaultName(v);
  }
  function resultNameCheck() {
    const ok = resultNameOk();
    ['#btn-again', '#btn-back'].forEach(id => { $(id).disabled = !ok; });
  }
  $('#in-res-name').addEventListener('input', resultNameCheck);
  $('#in-res-name').addEventListener('keydown', e => { if (e.key === 'Enter' && resultNameOk()) $('#in-res-name').blur(); });
  function takeResultName() {
    const box = $('#res-name');
    if (!box || box.style.display === 'none') return;
    const v = $('#in-res-name').value.trim().slice(0, 12);
    if (v && !isDefaultName(v)) progress.name = v;
    progress.quick = false;
    box.style.display = 'none';
    save();
  }
  $('#btn-again').addEventListener('click', () => {
    if (!resultNameOk()) return;
    takeResultName();
    $('#overlay-result').classList.remove('show');
    startMatch(lastTool);   // la pausa pubblicitaria la chiede startMatch, prima di rientrare in partita
  });
  $('#btn-back').addEventListener('click', () => {
    if (!resultNameOk()) return;
    takeResultName();
    $('#overlay-result').classList.remove('show');
    if (match) { match.destroy(); match = null; }
    openClass();
  });
  $('#btn-exit').addEventListener('click', () => {
    if (match) { match.destroy(); match = null; }
    P.gameplayStop();
    openClass();
  });
  $('#btn-erase').addEventListener('click', () => { if (match) match.erase(); });
  $('#btn-bug').addEventListener('click', () => { saveReport('segnalato dal giocatore'); });
  if (!cfg.debug && !/[?&]debug\b/.test(location.search)) $('#btn-bug').style.display = 'none';

  // ------------------------------------------------------- rapporto sui problemi
  // Un file .json nella cartella Download con: foto del foglio, mosse, stato, ultimi eventi e clic.
  let lastAuto = 0;
  function autoReport(reason) {
    if (Date.now() - lastAuto < 20000) return;      // al massimo un rapporto automatico ogni 20 secondi
    lastAuto = Date.now();
    saveReport('automatico: ' + reason);
  }
  /** Riquadro con il rapporto: pulsante Copia + testo selezionabile a mano. */
  function showReport(text) {
    let box = document.querySelector('#bug-box');
    if (!box) {
      box = document.createElement('div'); box.id = 'bug-box';
      box.style.cssText = 'position:fixed;inset:6%;z-index:99999;background:#fffdf5;border:3px solid #24357a;border-radius:10px;display:flex;flex-direction:column;gap:8px;padding:10px;box-shadow:0 10px 40px rgba(0,0,0,.5);font:14px sans-serif';
      box.innerHTML = '<b>Rapporto della partita</b><span>Premi "Copia" e incollalo nella chat. Se non funziona: tieni premuto nel testo, "Seleziona tutto", poi "Copia".</span>' +
        '<textarea readonly style="flex:1;width:100%;font:11px monospace;resize:none"></textarea>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end"><button data-k="copy" style="font:16px sans-serif;padding:6px 16px">Copia</button><button data-k="close" style="font:16px sans-serif;padding:6px 16px">Chiudi</button></div>';
      document.body.appendChild(box);
      box.querySelector('[data-k=close]').onclick = () => { box.style.display = 'none'; };
      box.querySelector('[data-k=copy]').onclick = () => {
        const ta = box.querySelector('textarea'), btn = box.querySelector('[data-k=copy]');
        const ok = () => { btn.textContent = 'Copiato!'; setTimeout(() => { btn.textContent = 'Copia'; }, 2000); };
        ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length);
        let done = false; try { done = document.execCommand('copy'); } catch (e) { done = false; }
        if (done) ok();
        else if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(ok, () => { btn.textContent = 'Seleziona e copia a mano'; });
      };
    }
    box.querySelector('textarea').value = text;
    box.style.display = 'flex';
  }

  function saveReport(reason) {
    try {
      const st = match && match._state;
      const rep = {
        motivo: reason,
        versione: cfg.version,
        ora: new Date().toString(),
        lingua: QDI18n.lang,
        comandi: controls,
        piattaforma: P.env,
        compagno: cfg.classmates[current] ? cfg.classmates[current].id : null,
        strumento: lastTool,
        browser: navigator.userAgent,
        finestra: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio },
        foglio: renderer.debugInfo(),
        partita: st ? {
          id: match.id, turno: st.turn, occupato: st.busy, finita: st.over, fermata: st.aborted, gomme: st.erasers,
          mosse: st.history, cancellate: st.ghosts,
          linee: Array.from(st.board.drawn), quadratini: Array.from(st.board.owner), punteggio: st.board.score,
          colonne: st.board.cols, righe: st.board.rows
        } : null,
        disegnato: { tratti: renderer.model.strokes, evidenziate: renderer.model.highlight, stessaScacchiera: st ? renderer.model.board === st.board : null },
        eventi: window.QDLog ? window.QDLog.items.slice() : [],
        immagine: (() => { try { return canvas.toDataURL('image/jpeg', 0.75); } catch (e) { return null; } })()
      };
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const name = 'quadratini-bug-' + stamp + '.json';
      const blob = new Blob([JSON.stringify(rep, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      const plain = JSON.stringify(Object.assign({}, rep, { immagine: null }));
      try { localStorage.setItem('qd-last-bug', plain); } catch (e) { /* ignora */ }
      showReport(plain);   // il download può essere bloccato (es. anteprima su claude.ai): il testo resta sempre copiabile
      if (window.QDLog) window.QDLog.add('rapporto salvato: ' + name);
    } catch (e) {
      if (window.QDLog) window.QDLog.add('rapporto non salvato: ' + e.message);
    }
  }
  // Registro nascosto: tenendo premuto il numero di versione (in classe) per 1 secondo si copia il registro
  // dell'ultima partita, da mandare per capire un problema. Funziona anche nella versione pubblicata.
  (function () {
    const el = $('#lbl-version'); let t = 0;
    const text = () => ['Quadratini Battle ' + cfg.version, navigator.userAgent, innerWidth + 'x' + innerHeight + ' dpr ' + devicePixelRatio,
      (window.QDLog && window.QDLog.anomaly) ? 'ANOMALIA: ' + window.QDLog.anomaly : '', ...((window.QDLog && window.QDLog.items) || []),
      (() => { try { const b = localStorage.getItem('qd-last-bug'); return b ? 'ULTIMO RAPPORTO: ' + b : ''; } catch (e) { return ''; } })()].filter(Boolean).join('\n');
    const copy = () => {
      const txt = text();
      const done = ok => { el.textContent = ok ? (QDI18n.lang === 'en' ? 'log copied' : 'registro copiato') : verLabel(); setTimeout(() => { el.textContent = verLabel(); }, 2500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done(true), () => fallback(txt, done));
      else fallback(txt, done);
    };
    function fallback(txt, done) {
      const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
      document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      ta.remove(); done(ok);
    }
    el.style.webkitUserSelect = 'none'; el.style.userSelect = 'none'; el.style.touchAction = 'none';
    el.addEventListener('pointerdown', () => { clearTimeout(t); t = setTimeout(copy, 1000); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, () => clearTimeout(t)));
    el.addEventListener('contextmenu', e => e.preventDefault());
  })();
  $('#btn-view').addEventListener('click', () => renderer.toggleView());
  $('#btn-free').addEventListener('click', () => {
    renderer.toggleFree();
    if (renderer.freeMode) hud.toast(T(matchMedia('(pointer: coarse)').matches ? 'freeHint' : 'freeHintPc'), 3800);
  });
  // icone che seguono la vista: lente + se si vede tutto il foglio, lente − se si è vicini alla griglia
  renderer.onview = mode => {
    const v = $('#btn-view'), f = $('#btn-free');
    const near = mode === 'zoom';
    v.classList.toggle('zoom-near', near);
    v.title = T(near ? 'zoomOut' : 'zoomIn');
    f.classList.toggle('on', mode === 'free');
    canvas.classList.toggle('free', mode === 'free');
  };
  window.addEventListener('resize', () => { if ($('#scr-game').classList.contains('active')) renderer.resize(); });

  // Pannello diagnostico: tasto D durante la partita
  let debugOn = false;
  function updateDebug() {
    if (!debugOn) return;
    const st = match && match._state;
    const info = Object.assign({ versione: cfg.version, piattaforma: P.env, partita: match ? match.id : '-' }, renderer.debugInfo());
    if (st) {
      Object.assign(info, {
        storia: st.history.length, turno: st.turn === 0 ? 'tu' : 'compagno', occupato: st.busy,
        finita: st.over, stessaScacchiera: renderer.model.board === st.board
      });
    }
    const L = window.QDLog;
    let txt = Object.keys(info).map(k => k + ': ' + info[k]).join('\n');
    if (L) {
      if (L.anomaly) txt = '!! ANOMALIA: ' + L.anomaly + '\n\n' + txt;
      txt += '\n\n-- ultimi eventi --\n' + L.items.slice(-14).join('\n');
    }
    $('#debug').textContent = txt;
    requestAnimationFrame(updateDebug);
  }
  function showDebug(on) {
    debugOn = on;
    $('#debug').classList.toggle('show', on);
    updateDebug();
  }
  // Se succede qualcosa di strano il pannello si apre da solo, in rosso
  if (window.QDLog) {
    window.QDLog.onAnomaly = line => {
      $('#debug').classList.add('alarm');
      if (!debugOn) showDebug(true);
      autoReport(line);
    };
  }
  window.addEventListener('error', e => {
    if (window.QDLog) window.QDLog.add('ERRORE: ' + e.message + ' (' + String(e.filename || '').split('/').pop() + ':' + e.lineno + ')', true);
  });
  window.addEventListener('unhandledrejection', e => {
    if (window.QDLog) window.QDLog.add('ERRORE: ' + (e.reason && e.reason.message || e.reason), true);
  });
  window.addEventListener('keydown', e => {
    if (e.key === 'd' || e.key === 'D') {
      showDebug(!debugOn);
    }
  });

  // Si parte sempre dalla lavagna (la ricreazione comincia lì).
  // "?classe" nell'indirizzo salta il titolo: serve per le prove automatiche.
  if (/[?&]classe\b/.test(location.search)) { startRecess(); openClass(); }

  P.progress(completion());
  P.loaded();
  // dopo l'avvio (non rallenta il caricamento): la classe è pronta quando ci si arriva dal titolo
  setTimeout(() => QDRender.preload(classImages(), 0), 400);
});
