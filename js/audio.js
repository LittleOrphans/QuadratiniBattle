/*
 * Quadratini - audio.
 * Se in assets/audio/ c'è un file con il nome del suono (es. tratto-penna.mp3)
 * viene usato quello. Varianti: tratto-penna_a.mp3, _b, _c... (fino a _e): ogni volta ne suona una a caso. Altrimenti il suono viene sintetizzato al volo
 * (segnaposto finché non generi i tuoi con ComfyUI).
 */
(function (root) {
  'use strict';

  const NAMES = [
    'tratto-penna', 'tratto-pennarello', 'tratto-matita', 'tratto-pastello',
    'chiudi', 'gomma', 'vittoria', 'sconfitta', 'click', 'intro', 'ambiente-classe', 'campanella', 'gesso', 'timbro', 'carta', 'tic', 'tac'
  ];
  const EXT = ['mp3', 'ogg', 'wav', 'flac'];

  let ctx = null;
  let muted = false;
  let ambient = null;

  let forced = false;     // audio spento da CrazyGames (impostazione del sito o pubblicità)
  const store = () => (root.QDPlatform ? root.QDPlatform.storage : localStorage);
  try { muted = localStorage.getItem('qd-muted') === '1'; } catch (e) { /* storage non disponibile */ }

  // Elenco dei file audio presenti (aggiornalo se aggiungi suoni): così il gioco non cerca file che non esistono.
  // Se l'elenco manca, prova tutte le combinazioni di nomi e formati.
  const MANIFEST = {"campanella": ["campanella.mp3"], "carta": ["carta.mp3"], "gesso": ["gesso.mp3"], "gomma": ["gomma.mp3"], "intro": ["intro.mp3"], "sconfitta": ["sconfitta.mp3"], "timbro": ["timbro.mp3"], "tratto-matita": ["tratto-matita_a.mp3", "tratto-matita_b.mp3", "tratto-matita_c.mp3", "tratto-matita_d.mp3", "tratto-matita_e.mp3"], "tratto-pastello": ["tratto-pastello_a.mp3", "tratto-pastello_b.mp3", "tratto-pastello_c.mp3", "tratto-pastello_d.mp3", "tratto-pastello_e.mp3"], "tratto-penna": ["tratto-penna_a.mp3", "tratto-penna_b.mp3", "tratto-penna_c.mp3", "tratto-penna_d.mp3", "tratto-penna_e.mp3"], "tratto-pennarello": ["tratto-pennarello_a.mp3", "tratto-pennarello_b.mp3", "tratto-pennarello_c.mp3", "tratto-pennarello_d.mp3", "tratto-pennarello_e.mp3"], "vittoria": ["vittoria.mp3"]};
  // I file vengono decodificati una volta con Web Audio e poi suonati da memoria.
  // Prima ogni suono creava un nuovo elemento <audio> (cloneNode): su Android ogni elemento è un
  // lettore multimediale a sé e, mossa dopo mossa, se ne accumulavano decine.
  const raw = {};        // nome -> elenco di ArrayBuffer non ancora decodificati
  const buffers = {};    // nome -> elenco di AudioBuffer pronti
  function decodeAll() {
    const c = ctx; if (!c) return;
    Object.keys(raw).forEach(name => {
      const list = raw[name]; raw[name] = [];
      list.forEach(ab => {
        const ok = b => { (buffers[name] = buffers[name] || []).push(b); };
        try {
          const pr = c.decodeAudioData(ab, ok, () => {});
          if (pr && pr.catch) pr.catch(() => {});
        } catch (e) { /* formato non supportato */ }
      });
    });
  }
  function loadFile(name, file) {
    if (typeof fetch !== 'function') return;
    fetch('assets/audio/' + file).then(r => r.ok ? r.arrayBuffer() : null).then(ab => {
      if (!ab) return;
      (raw[name] = raw[name] || []).push(ab);
      if (ctx) decodeAll(); else ac();   // il contesto parte sospeso: si attiva al primo tocco
    }).catch(() => {});
  }
  function tryLoad(name, file, i) {
    if (i >= EXT.length || typeof fetch !== 'function') return;
    fetch('assets/audio/' + file + '.' + EXT[i]).then(r => {
      if (!r.ok) { tryLoad(name, file, i + 1); return null; }
      return r.arrayBuffer();
    }).then(ab => { if (ab) { (raw[name] = raw[name] || []).push(ab); if (ctx) decodeAll(); } }).catch(() => {});
  }
  // I suoni si scaricano dopo le immagini del titolo (o al primo tocco, o dopo 4 s):
  // su rete lenta il titolo compariva tardi perché passavano prima ~400 KB di suoni
  // La campanella invece si scarica subito (è piccola): suona al primo tocco, e se mancava
  // partiva il suono di riserva sintetizzato, che sembrava una campanella velocizzata.
  const FIRST = ['campanella'];
  let filesAsked = false;
  function loadFiles() {
    if (filesAsked) return; filesAsked = true;
    if (MANIFEST) Object.keys(MANIFEST).forEach(n => { if (!FIRST.includes(n)) MANIFEST[n].forEach(f => loadFile(n, f)); });
    else NAMES.forEach(n => { if (!FIRST.includes(n)) ['', '_a', '_b', '_c', '_d', '_e'].forEach(v => tryLoad(n, n + v, 0)); });
  }
  FIRST.forEach(n => {
    if (MANIFEST) (MANIFEST[n] || []).forEach(f => loadFile(n, f));
    else ['', '_a', '_b', '_c', '_d', '_e'].forEach(v => tryLoad(n, n + v, 0));
  });
  setTimeout(loadFiles, 4000);
  const pickFile = name => { const l = buffers[name]; return l && l.length ? l[Math.floor(Math.random() * l.length)] : null; };
  const hasFile = name => !!((buffers[name] && buffers[name].length) || (raw[name] && raw[name].length));

  function ac() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      decodeAll();
    }
    if (ctx.state === 'suspended') { try { const pr = ctx.resume(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* ignora */ } }
    return ctx;
  }

  function noiseBuffer(c, seconds) {
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Fruscio filtrato: base per tratti e gomma
  function scratch(opts) {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, opts.dur + 0.05);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(opts.freq, t);
    bp.frequency.linearRampToValueAtTime(opts.freq * (opts.sweep || 1), t + opts.dur);
    bp.Q.value = opts.q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.vol, t + 0.02);
    // piccole irregolarità come la punta sulla carta
    for (let k = 1; k < 6; k++) {
      g.gain.linearRampToValueAtTime(opts.vol * (0.6 + Math.random() * 0.5), t + opts.dur * k / 6);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t);
    src.stop(t + opts.dur + 0.05);
  }

  function tone(freqs, step, type, vol) {
    const c = ac(); if (!c) return;
    const t0 = c.currentTime;
    freqs.forEach((f, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'triangle';
      o.frequency.value = f;
      const t = t0 + i * step;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + step * 1.8);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + step * 2);
    });
  }

  const SYNTH = {
    'tratto-penna':      ms => scratch({ dur: (ms || 420) / 1000 * 0.95, freq: 3200, q: 1.2, vol: 0.18, sweep: 1.1 }),
    'tratto-pennarello': ms => scratch({ dur: (ms || 420) / 1000 * 1.05, freq: 1400, q: 0.8, vol: 0.22, sweep: 0.9 }),
    'tratto-matita':     ms => scratch({ dur: (ms || 420) / 1000 * 0.95, freq: 5200, q: 2.0, vol: 0.16, sweep: 1.0 }),
    'tratto-pastello':   ms => scratch({ dur: (ms || 420) / 1000 * 1.1, freq: 900,  q: 0.7, vol: 0.24, sweep: 1.2 }),
    'gomma':             () => scratch({ dur: 0.6,  freq: 700,  q: 0.6, vol: 0.25, sweep: 1.4 }),
    'chiudi':            () => tone([880, 1320], 0.07, 'sine', 0.09),
    'click':             () => tone([1200], 0.03, 'square', 0.03),
    // orologio che sta per scadere: tic e tac alternati, legnosi
    'tic':               () => tone([2100], 0.025, 'triangle', 0.16),
    'tac':               () => tone([1500], 0.03, 'triangle', 0.16),
    'vittoria':          () => tone([523, 659, 784, 1047], 0.12, 'triangle', 0.14),
    'sconfitta':         () => tone([392, 330, 262, 196], 0.16, 'triangle', 0.12),
    'intro':             () => tone([196, 196, 233, 262], 0.11, 'sawtooth', 0.05),
    // gessetto sulla lavagna: una raffica di sfregamenti
    'gesso': ms => {
      const total = (ms || 1800), n = Math.max(6, Math.round(total / 105));
      for (let i = 0; i < n; i++) setTimeout(() => scratch({ dur: 0.1, freq: 2200 + Math.random() * 3200, q: 0.8, vol: 0.14 + Math.random() * 0.06, sweep: 0.8 + Math.random() * 0.5 }), i * total / n);
    },
    // timbro schiaffato con violenza: colpo sordo + botta
    'timbro': () => {
      const c = ac(); if (!c) return;
      const t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.28);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.36);
      const n = c.createBufferSource(); n.buffer = noiseBuffer(c, 0.2);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      const g2 = c.createGain(); g2.gain.setValueAtTime(0.5, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      n.connect(lp).connect(g2).connect(c.destination); n.start(t); n.stop(t + 0.2);
    },
    // foglio che si accartoccia / si apre: fruscii secchi e irregolari
    'carta': () => {
      for (let i = 0; i < 7; i++) setTimeout(() => scratch({ dur: 0.07 + Math.random() * 0.05, freq: 3000 + Math.random() * 3500, q: 0.7, vol: 0.12 + Math.random() * 0.08, sweep: 0.7 + Math.random() * 0.7 }), i * 55 + Math.random() * 30);
    },
    // campanella elettrica della scuola (2 secondi circa)
    'campanella':        () => tone(Array.from({ length: 64 }, (_, i) => (i % 2 ? 2350 : 1980)), 0.03, 'square', 0.035)
  };

  // ms (facoltativo): durata desiderata, per far seguire al suono la velocità del tratto
  function play(name, ms) {
    if (muted || forced) return;
    const f = pickFile(name);
    if (f) {
      try {
        const c = ac(); if (!c) return;
        const src = c.createBufferSource(); src.buffer = f;   // velocità naturale (accelerare dava un suono distorto)
        const g = c.createGain(); g.gain.value = 0.8;
        src.connect(g); g.connect(c.destination);
        src.start();
      } catch (e) { /* ignora */ }
      return;
    }
    // campanella non ancora pronta (scaricata ma non decodificata, o non arrivata): si aspetta un attimo
    // (fino a 1,2 s) e niente suono di riserva
    if (FIRST.includes(name)) { ac(); waitAndPlay(name, ms, performance.now()); return; }
    if (hasFile(name)) return;   // file non ancora pronto: meglio il silenzio che il suono di riserva
    if (SYNTH[name]) SYNTH[name](ms);
  }
  function waitAndPlay(name, ms, t0) {
    if (pickFile(name)) { if (!muted && !forced) play(name, ms); return; }
    if (performance.now() - t0 > 1200) return;
    setTimeout(() => waitAndPlay(name, ms, t0), 50);
  }

  function startAmbient() {
    if (muted || forced || ambient) return;
    const f = pickFile('ambiente-classe'), c = f && ac();
    if (!c) return;
    try {
      const src = c.createBufferSource(); src.buffer = f; src.loop = true;
      const g = c.createGain(); g.gain.value = 0.35;
      src.connect(g); g.connect(c.destination); src.start();
      ambient = src;
    } catch (e) { ambient = null; }
  }
  function stopAmbient() {
    if (ambient) { try { ambient.stop(); } catch (e) { /* ignora */ } ambient = null; }
  }

  function setMuted(m) {
    muted = m;
    try { store().setItem('qd-muted', m ? '1' : '0'); } catch (e) { /* ignora */ }
    if (m) stopAmbient();
  }
  // ricarica la preferenza dal salvataggio (dopo l'avvio di CrazyGames)
  function init() { try { muted = store().getItem('qd-muted') === '1'; } catch (e) { /* ignora */ } }
  function setForced(f) {
    forced = !!f;
    if (forced) stopAmbient();
    if (ctx) { try { const pr = forced ? ctx.suspend() : ctx.resume(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* ignora */ } }
  }

  root.QDAudio = { play, unlock: () => { loadFiles(); return ac(); }, loadFiles, startAmbient, stopAmbient, setMuted, init, setForced,
    isMuted: () => muted || forced, isForced: () => forced };
})(window);
