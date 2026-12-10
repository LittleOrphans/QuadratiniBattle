/*
 * Quadratini - disegno sul foglio.
 * Tutto è in coordinate dell'immagine di sfondo (pixel originali).
 * I tratti sono generati dal codice finché non metti gli sprite in assets/tratti/.
 */
(function (root) {
  'use strict';

  const HAND_FONT = '"Ink Free","Segoe Print","Bradley Hand","Noteworthy","QD Hand","Comic Sans MS",cursive';

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Immagini caricate e già decodificate prima di cambiare schermata: così la schermata compare intera,
  // senza il campo vuoto (o il segnaposto) per un attimo prima dello sfondo
  const imgCache = {};
  function preload(urls, timeoutMs) {
    const ps = (urls || []).filter(Boolean).map(u => {
      if (imgCache[u]) return imgCache[u].p;
      const e = imgCache[u] = { img: new Image(), ok: false };
      e.p = new Promise(res => {
        e.img.onload = () => {
          const d = e.img.decode ? e.img.decode().catch(() => {}) : Promise.resolve();
          d.then(() => { e.ok = true; e.img.onload = e.img.onerror = null; res(true); });
        };
        e.img.onerror = () => { delete imgCache[u]; e.img.onload = e.img.onerror = null; res(false); };
      });
      e.img.src = u;
      return e.p;
    });
    return Promise.race([Promise.all(ps), new Promise(r => setTimeout(r, timeoutMs == null ? 4000 : timeoutMs))]);
  }
  function cached(u) { const e = imgCache[u]; return e && e.ok ? e.img : null; }

  function create(canvas, cfg) {
    const mainCtx = canvas.getContext('2d');
    let ctx = mainCtx;                 // contesto su cui disegnano le funzioni qui sotto
    // strato fisso: foglio, puntini, quadratini, tratti già finiti e punteggio. Si ridisegna solo
    // quando cambia qualcosa; durante l'animazione di un tratto si copia e si aggiunge solo il tratto
    // in movimento (sui telefoni lenti ridisegnare tutto a ogni fotogramma bloccava la pagina per secondi)
    const layer = document.createElement('canvas');
    const layerCtx = layer.getContext('2d');
    let maxDpr = 2;                    // si abbassa da solo se il disegno completo è lento
    let sheet = cfg.sheet;
    const bg = new Image();
    let bgReady = false;
    const sprites = {};
    const R = {};

    // foglio del compagno: se il caricamento fallisce (rete, memoria del telefono) si riprova, altrimenti restava vuoto
    let bgWant = sheet.image, bgT0 = performance.now(), bgTries = 0;
    let bgImg = bg;
    function loadBg(url) {
      bgWant = url; bgTries = 0; bgT0 = performance.now();
      const c = cached(url);
      if (c) { bgImg = c; bgReady = true; return; }   // già pronta: niente attesa
      bgReady = false; bg.src = url;
    }
    bg.onload = () => {
      if (bgReady && bgImg !== bg) return;
      bgImg = bg; bgReady = true;
      if (root.QDLog) root.QDLog.add('foglio caricato in ' + Math.round(performance.now() - bgT0) + ' ms' + (bgTries ? ' (tentativo ' + (bgTries + 1) + ')' : ''));
      R.draw();
    };
    bg.onerror = () => {
      if (root.QDLog) root.QDLog.add('FOGLIO NON CARICATO: ' + bgWant + ' (tentativo ' + (bgTries + 1) + ')', true);
      if (++bgTries <= 3) { const want = bgWant; setTimeout(() => { if (bgWant === want && !bgReady) bg.src = want + (want.indexOf('?') < 0 ? '?' : '&') + 'r=' + bgTries; }, 600 * bgTries); }
    };
    loadBg(sheet.image);

    // Sprite opzionali dei tratti
    Object.keys(cfg.tools).forEach(k => {
      const t = cfg.tools[k];
      if (!t.sprite) return;
      const img = new Image();
      img.onload = () => { sprites[k] = img; };
      img.src = t.sprite;
    });

    let grid = null;       // { cols, rows, ox, oy }
    let players = [];      // [{ name, initial, tool, color }]
    let seed = 1;
    let viewMode = 'auto';
    let view = { x: 0, y: 0, w: sheet.width, h: sheet.height };
    let tf = { s: 1, dx: 0, dy: 0 };
    let dpr = 1;
    let anim = null;
    let visible = [];   // tratti effettivamente disegnati nell'ultimo fotogramma (per i controlli)       // { line, player, p }
    const pathCache = {};

    R.model = { board: null, strokes: [], ghosts: [], hover: null, highlight: [] };

    // ---------------------------------------------------------------- griglia
    // Il campo riempie sempre tutto il riquadro: il bordo del campo è il riquadro a penna
    R.setGame = function (field, pl, s) {
      if (field.sheet !== sheet) {
        sheet = field.sheet;
        if (bgWant !== sheet.image) loadBg(sheet.image);
      }
      grid = { cols: field.cols, rows: field.rows, ox: 0, oy: 0 };
      players = pl;
      anim = null;            // un'animazione della partita precedente non deve restare appesa
      visible = [];
      seed = s;
      for (const k in pathCache) delete pathCache[k];
      R.resize();
    };

    function px(gx) { return sheet.linesX[grid.ox + gx * sheet.step]; }
    function py(gy) { return sheet.linesY[grid.oy + gy * sheet.step]; }

    let warned = false;
    function validLine(board, id) {
      const ok = id >= 0 && id < board.g.L && board.g.lineBoxes[id].length > 0;
      if (!ok && !warned) { warned = true; console.warn('Quadratini: linea fuori dal campo ignorata', id); }
      return ok;
    }

    function lineEndsPx(board, id) {
      const e = board.g.lineEnds[id];
      return { x1: px(e.x1), y1: py(e.y1), x2: px(e.x2), y2: py(e.y2), h: e.horizontal };
    }

    function cellSizePx() {
      const xs = sheet.linesX, ys = sheet.linesY;
      const cw = (xs[xs.length - 1] - xs[0]) / (xs.length - 1);
      const ch = (ys[ys.length - 1] - ys[0]) / (ys.length - 1);
      return ((cw + ch) / 2) * sheet.step;
    }
    R.cellSizePx = cellSizePx;

    // ------------------------------------------------------------ inquadratura
    function zoomRect() {
      // riquadro di gioco + zona del punteggio, ovunque si trovi
      const xs = sheet.linesX, ys = sheet.linesY, sa = sheet.scoreArea;
      const x0 = Math.min(xs[0], sa.x) - 60, x1 = Math.max(xs[xs.length - 1], sa.x + sa.w) + 30;
      const y0 = Math.min(ys[0], sa.y) - 50, y1 = Math.max(ys[ys.length - 1], sa.y + sa.h) + 45;
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }

    function fitView(rect, cw, ch) {
      // Allarga il rettangolo alle proporzioni dello schermo restando nell'immagine
      const aspect = cw / ch;
      let { x, y, w, h } = rect;
      if (w / h < aspect) { const nw = h * aspect; x -= (nw - w) / 2; w = nw; }
      else { const nh = w / aspect; y -= (nh - h) / 2; h = nh; }
      if (w > sheet.width) { x = (sheet.width - w) / 2; } else { x = Math.min(Math.max(0, x), sheet.width - w); }
      if (h > sheet.height) { y = (sheet.height - h) / 2; } else { y = Math.min(Math.max(0, y), sheet.height - h); }
      return { x, y, w, h };
    }

    let laid = { w: 0, h: 0, dpr: 0 }; // misure usate per l'ultimo calcolo

    R.resize = function () {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return; // schermata nascosta
      const cw = rect.width, ch = rect.height;
      dpr = Math.min(root.devicePixelRatio || 1, maxDpr);
      laid = { w: cw, h: ch, dpr: root.devicePixelRatio || 1 };
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);

      const page = fitView({ x: 0, y: 0, w: sheet.width, h: sheet.height }, cw, ch);
      const pageScale = Math.min(cw / page.w, ch / page.h);
      let mode = viewMode;
      if (mode === 'auto') mode = cellSizePx() * pageScale < 40 ? 'zoom' : 'page';
      R.activeView = mode;
      view = mode === 'zoom' ? fitView(zoomRect(), cw, ch) : page;
      if (R.freeMode && freeTf) {
        // esplorazione libera: si tiene lo zoom scelto dall'utente, solo riportato nei limiti
        tf = clampFree(freeTf.s, freeTf.dx, freeTf.dy, cw, ch);
        freeTf = tf;
      } else {
        const s = Math.min(cw / view.w, ch / view.h);
        tf = { s, dx: (cw - view.w * s) / 2 - view.x * s, dy: (ch - view.h * s) / 2 - view.y * s };
      }
      R.draw();
      if (R.onview) R.onview(R.freeMode ? 'free' : mode);
    };

    // ------------------------------------------------------------ esplorazione libera (zoom e trascinamento)
    R.freeMode = false;
    let freeTf = null;
    function freeLimits(cw, ch) {
      const sMin = Math.min(cw / sheet.width, ch / sheet.height);           // foglio intero
      const zr = fitView(zoomRect(), cw, ch);
      const sMax = Math.max(sMin * 2, Math.min(cw / zr.w, ch / zr.h) * 3);  // fino a 3 volte la vista della griglia
      return { sMin, sMax };
    }
    function clampFree(s, dx, dy, cw, ch) {
      const L = freeLimits(cw, ch);
      s = Math.min(L.sMax, Math.max(L.sMin, s));
      const iw = sheet.width * s, ih = sheet.height * s;
      dx = iw <= cw ? (cw - iw) / 2 : Math.min(0, Math.max(cw - iw, dx));
      dy = ih <= ch ? (ch - ih) / 2 : Math.min(0, Math.max(ch - ih, dy));
      return { s, dx, dy };
    }
    /** Zoom attorno a un punto dello schermo (coordinate relative al canvas). */
    function zoomAt(f, px, py) {
      const ix = (px - tf.dx) / tf.s, iy = (py - tf.dy) / tf.s;
      const s = tf.s * f;
      freeTf = clampFree(s, px - ix * s, py - iy * s, laid.w, laid.h);
      tf = freeTf; R.draw();
    }
    R.setFree = function (on) {
      clearTimeout(overviewTimer); userView = true;
      R.freeMode = !!on;
      freeTf = on ? { s: tf.s, dx: tf.dx, dy: tf.dy } : null;
      gesture.pts.clear();
      R.resize();
    };
    R.toggleFree = function () { R.setFree(!R.freeMode); };
    R.zoomBy = function (f) { if (R.freeMode) zoomAt(f, laid.w / 2, laid.h / 2); };

    const gesture = { pts: new Map(), last: null };
    function relPt(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function gestState() {
      const p = [...gesture.pts.values()];
      if (p.length === 1) return { cx: p[0].x, cy: p[0].y, d: 0 };
      return { cx: (p[0].x + p[1].x) / 2, cy: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) };
    }
    canvas.addEventListener('pointerdown', e => {
      if (!R.freeMode) return;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* niente */ }
      gesture.pts.set(e.pointerId, relPt(e)); gesture.last = gestState();
      canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointermove', e => {
      if (!R.freeMode || !gesture.pts.has(e.pointerId)) return;
      gesture.pts.set(e.pointerId, relPt(e));
      const g = gestState(), l = gesture.last;
      if (!l) { gesture.last = g; return; }
      let s = tf.s, dx = tf.dx + (g.cx - l.cx), dy = tf.dy + (g.cy - l.cy);
      if (g.d && l.d) {   // pizzico: zoom attorno al centro delle due dita
        const f = g.d / l.d, ix = (g.cx - dx) / s, iy = (g.cy - dy) / s;
        s *= f; dx = g.cx - ix * s; dy = g.cy - iy * s;
      }
      freeTf = clampFree(s, dx, dy, laid.w, laid.h); tf = freeTf; gesture.last = g; R.draw();
    });
    const endPt = e => {
      if (!gesture.pts.has(e.pointerId)) return;
      gesture.pts.delete(e.pointerId); gesture.last = gesture.pts.size ? gestState() : null;
      if (!gesture.pts.size) canvas.style.cursor = R.freeMode ? 'grab' : 'default';
    };
    canvas.addEventListener('pointerup', endPt);
    canvas.addEventListener('pointercancel', endPt);
    canvas.addEventListener('wheel', e => {
      if (!R.freeMode) return;
      e.preventDefault();
      const p = relPt(e); zoomAt(Math.exp(-e.deltaY * 0.0015), p.x, p.y);
    }, { passive: false });

    R.setView = function (m) { viewMode = m; R.resize(); };
    R.toggleView = function () { R.setView(R.activeView === 'zoom' ? 'page' : 'zoom'); };
    /** Inizio partita: si vede tutto il foglio, poi (se le caselle sarebbero troppo piccole) si avvicina alla griglia. */
    let overviewTimer = 0;
    R.overview = function (ms) {
      clearTimeout(overviewTimer); userView = false;
      R.freeMode = false; freeTf = null; gesture.pts.clear();
      viewMode = 'page'; R.resize();
      overviewTimer = setTimeout(() => { if (viewMode === 'page' && !userView) { viewMode = 'auto'; R.resize(); } }, ms || 1800);
    };
    let userView = false;
    const _toggle = R.toggleView;
    R.toggleView = function () {
      userView = true; clearTimeout(overviewTimer);
      if (R.freeMode) { R.freeMode = false; freeTf = null; gesture.pts.clear(); R.resize(); return; } // dall'esplorazione torna alla vista fissa
      _toggle();
    };

    /** Se il browser ha cambiato le misure dell'area di gioco, ricalcola tutto. */
    function ensureLayout() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return rect;
      if (Math.abs(rect.width - laid.w) > 0.5 || Math.abs(rect.height - laid.h) > 0.5 ||
          (root.devicePixelRatio || 1) !== laid.dpr) {
        R.resize();
      }
      return rect;
    }
    R.ensureLayout = ensureLayout;

    /** Informazioni per il pannello diagnostico. */
    R.debugInfo = function () {
      const r = canvas.getBoundingClientRect();
      const b = R.model.board;
      return {
        foglio: sheet.image, vista: R.activeView,
        campo: grid ? grid.cols + 'x' + grid.rows : '-',
        scacchiera: b ? b.cols + 'x' + b.rows + ' (' + b.g.nPresent + ' quadratini)' : '-',
        tratti: R.model.strokes.length, evidenziate: R.model.highlight.length,
        canvas: Math.round(r.width) + 'x' + Math.round(r.height) + ' @ ' + Math.round(r.left) + ',' + Math.round(r.top),
        calcolato: Math.round(laid.w) + 'x' + Math.round(laid.h) + ' dpr ' + laid.dpr,
        bitmap: canvas.width + 'x' + canvas.height,
        proprietario: R.owner ? R.owner.id : '-',
        trasformazione: 's ' + tf.s.toFixed(4) + ' dx ' + tf.dx.toFixed(1) + ' dy ' + tf.dy.toFixed(1),
        inquadratura: view ? Math.round(view.x) + ',' + Math.round(view.y) + ' ' + Math.round(view.w) + 'x' + Math.round(view.h) : '-',
        animazione: anim ? anim.line + ' (' + Math.round(performance.now() - anim.t0) + ' ms)' : '-'
      };
    };

    // Ricalcolo automatico anche quando cambia la dimensione senza evento "resize"
    if (root.ResizeObserver) {
      const ro = new ResizeObserver(() => ensureLayout());
      ro.observe(canvas);
    }

    R.toImage = function (clientX, clientY) {
      const rect = ensureLayout();
      return { x: (clientX - rect.left - tf.dx) / tf.s, y: (clientY - rect.top - tf.dy) / tf.s };
    };

    R.toClient = function (ix, iy) {
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + tf.dx + ix * tf.s, y: rect.top + tf.dy + iy * tf.s };
    };

    /** Estremi di una linea in coordinate dello schermo (per la guida della prima partita). */
    R.lineClient = function (id) {
      const b = R.model.board;
      if (!b || !grid || id < 0 || id >= b.g.L) return null;
      const e = lineEndsPx(b, id), a = R.toClient(e.x1, e.y1), c = R.toClient(e.x2, e.y2);
      return { x1: a.x, y1: a.y, x2: c.x, y2: c.y };
    };

    /** Centro di una linea in coordinate dello schermo (usato dai test). */
    R.lineCenterClient = function (id) {
      const e = lineEndsPx(R.model.board, id);
      return R.toClient((e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2);
    };

    R.lineAt = function (ix, iy) {
      const board = R.model.board;
      if (!board || !grid) return -1;
      const maxD = cellSizePx() * 0.42;
      let best = -1, bestD = maxD;
      for (let id = 0; id < board.g.L; id++) {
        if (!board.isFree(id)) continue;
        const e = lineEndsPx(board, id);
        const d = distToSeg(ix, iy, e.x1, e.y1, e.x2, e.y2);
        if (d < bestD) { bestD = d; best = id; }
      }
      return best;
    };

    /** Le due linee libere più vicine al punto, con le distanze (per capire se un tocco è ambiguo). */
    R.lineNear = function (ix, iy) {
      const board = R.model.board, out = { best: -1, d1: Infinity, second: -1, d2: Infinity, cell: cellSizePx() };
      if (!board || !grid) return out;
      for (let id = 0; id < board.g.L; id++) {
        if (!board.isFree(id)) continue;
        const e = lineEndsPx(board, id);
        const d = distToSeg(ix, iy, e.x1, e.y1, e.x2, e.y2);
        if (d < out.d1) { out.second = out.best; out.d2 = out.d1; out.best = id; out.d1 = d; }
        else if (d < out.d2) { out.second = id; out.d2 = d; }
      }
      if (out.d1 > out.cell * 0.42) out.best = -1;
      return out;
    };

    /**
     * Linea tracciata strisciando il dito da (x1,y1) a (x2,y2) (coordinate del foglio): la linea libera
     * parallela alla strisciata (entro ~35°) più vicina al suo centro. -1 se la strisciata è troppo corta.
     */
    R.lineFromDrag = function (x1, y1, x2, y2) {
      const board = R.model.board;
      if (!board || !grid) return -1;
      const cell = cellSizePx(), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      if (len < cell * 0.4) return -1;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      let best = -1, bestD = cell * 0.42;   // a metà tra due linee: niente, meglio che indovinare
      for (let id = 0; id < board.g.L; id++) {
        if (!board.isFree(id)) continue;
        const e = lineEndsPx(board, id);
        const lx = e.x2 - e.x1, ly = e.y2 - e.y1, ll = Math.hypot(lx, ly) || 1;
        const cos = Math.abs(dx * lx + dy * ly) / (len * ll);
        if (cos < 0.82) continue;   // non parallela
        const d = distToSeg(mx, my, e.x1, e.y1, e.x2, e.y2);
        if (d < bestD) { bestD = d; best = id; }
      }
      return best;
    };

    function distToSeg(x, y, x1, y1, x2, y2) {
      const dx = x2 - x1, dy = y2 - y1;
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
      const qx = x1 + t * dx, qy = y1 + t * dy;
      return Math.hypot(x - qx, y - qy);
    }

    // ---------------------------------------------------------------- tratti
    function strokePath(key, x1, y1, x2, y2, kind) {
      // la posizione fa parte della chiave: lo stesso numero di linea su un altro foglio è un'altra riga
      // (prima una riga poteva essere disegnata dove stava nella partita precedente, e restare invisibile al suo posto)
      key += '@' + Math.round(x1) + ',' + Math.round(y1) + ',' + Math.round(x2) + ',' + Math.round(y2);
      if (pathCache[key]) return pathCache[key];
      const rnd = mulberry32(hash(key) ^ seed);
      const len = Math.hypot(x2 - x1, y2 - y1);
      const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      const nx = -uy, ny = ux;
      const s0 = -(rnd() * 3.5), s1 = len + rnd() * 3.5;     // sbavature agli estremi
      const bow = (rnd() - 0.5) * 2.4;                        // leggera curvatura della mano
      const jit = kind === 'pencil' ? 0.55 : kind === 'crayon' ? 0.7 : 0.35;
      const start = (rnd() - 0.5) * 1.2, end = (rnd() - 0.5) * 1.2;
      const n = 10;
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const along = s0 + (s1 - s0) * t;
        const off = start + (end - start) * t + Math.sin(Math.PI * t) * bow + (i > 0 && i < n ? (rnd() - 0.5) * jit : 0);
        pts.push({ x: x1 + ux * along + nx * off, y: y1 + uy * along + ny * off });
      }
      const p = { pts, rnd: rnd(), widthVar: 0.85 + rnd() * 0.3 };
      pathCache[key] = p;
      return p;
    }

    function hash(str) {
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
      return h >>> 0;
    }

    function partial(pts, p) {
      if (p >= 1) return pts;
      if (!(p > 0)) p = 0;
      const total = pts.length - 1;
      const f = p * total;
      const i = Math.floor(f);
      const out = pts.slice(0, i + 1);
      if (i < total) {
        const a = pts[i], b = pts[i + 1], r = f - i;
        out.push({ x: a.x + (b.x - a.x) * r, y: a.y + (b.y - a.y) * r });
      }
      return out;
    }

    function tracePath(pts, ox, oy) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x + (ox || 0), pts[0].y + (oy || 0));
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x + (ox || 0), pts[i].y + (oy || 0));
    }

    function drawInk(path, toolKey, color, progress, alpha) {
      const tool = cfg.tools[toolKey];
      const pts = partial(path.pts, progress);
      if (pts.length < 2) return;
      const w = tool.width * path.widthVar;
      const rnd = mulberry32(Math.floor(path.rnd * 1e9));
      ctx.save();
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;

      if (sprites[toolKey] && alpha == null) {
        drawSprite(sprites[toolKey], path.pts, progress, w);
        ctx.restore();
        return;
      }

      switch (tool.kind) {
        case 'pen':
          ctx.globalCompositeOperation = 'multiply';
          ctx.globalAlpha *= 0.9;
          ctx.lineWidth = w;
          tracePath(pts); ctx.stroke();
          ctx.globalAlpha *= 0.35;
          ctx.lineWidth = w * 0.45;
          tracePath(pts, 0.4, 0.3); ctx.stroke();
          break;
        case 'marker':
          ctx.globalCompositeOperation = 'multiply';
          {
            // bordo morbido con un tratto appena più largo e leggero: shadowBlur sul pennarello
            // rendeva ogni fotogramma 5-10 volte più lento sui fogli con molte mosse
            const a0 = ctx.globalAlpha;
            ctx.globalAlpha = a0 * 0.25;
            ctx.lineWidth = w + 1.8;
            tracePath(pts); ctx.stroke();
            ctx.globalAlpha = a0 * 0.82;
            ctx.lineWidth = w;
            tracePath(pts); ctx.stroke();
            ctx.globalAlpha = a0 * 0.82;
          }
          ctx.globalAlpha *= 0.35;
          ctx.fillStyle = color;
          [pts[0], pts[pts.length - 1]].forEach(q => { ctx.beginPath(); ctx.arc(q.x, q.y, w * 0.55, 0, Math.PI * 2); ctx.fill(); });
          break;
        case 'pencil':
          ctx.globalCompositeOperation = 'multiply';
          for (let k = 0; k < 3; k++) {
            ctx.globalAlpha = (alpha == null ? 1 : alpha) * (0.55 + rnd() * 0.2);
            ctx.lineWidth = w * (0.55 + rnd() * 0.3);
            ctx.setLineDash([2 + rnd() * 5, 0.4 + rnd() * 1.4]);
            tracePath(pts, (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9); ctx.stroke();
          }
          break;
        case 'crayon':
          ctx.globalCompositeOperation = 'multiply';
          for (let k = 0; k < 4; k++) {
            ctx.globalAlpha = (alpha == null ? 1 : alpha) * (0.45 + rnd() * 0.3);
            ctx.lineWidth = w * (0.55 + rnd() * 0.45);
            ctx.setLineDash([1 + rnd() * 3, 0.5 + rnd() * 2]);
            tracePath(pts, (rnd() - 0.5) * 1.4, (rnd() - 0.5) * 1.4); ctx.stroke();
          }
          break;
        default:
          ctx.lineWidth = w;
          tracePath(pts); ctx.stroke();
      }
      ctx.restore();
    }

    function drawSprite(img, pts, progress, w) {
      const a = pts[0], b = pts[pts.length - 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const h = Math.max(4, w * 3);
      ctx.translate(a.x, a.y);
      ctx.rotate(ang);
      ctx.globalCompositeOperation = 'multiply';
      const pw = len * Math.min(1, progress);
      ctx.drawImage(img, 0, 0, img.width * Math.min(1, progress), img.height, 0, -h / 2, pw, h);
    }

    function playerColor(i) { return players[i] ? players[i].color : '#000'; }
    function playerTool(i) { return players[i] ? players[i].tool : 'penna'; }

    function drawLineStroke(board, id, player, progress, alpha, rev) {
      const e = lineEndsPx(board, id);
      const tool = playerTool(player);
      const path = strokePath('L' + id + ':' + player + ':' + tool, e.x1, e.y1, e.x2, e.y2, cfg.tools[tool].kind);
      if (rev && progress < 1) {
        // tratto fatto al contrario (da destra a sinistra, dal basso in alto): stessa riga, ma si scopre dalla fine
        // verso l'inizio. Lo stesso disegno, ritagliato, così a fine animazione combacia con quello fisso.
        const a = path.pts[0], b = path.pts[path.pts.length - 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const dx = (b.x - a.x) / len, dy = (b.y - a.y) / len, nx = -dy, ny = dx;
        const p = Math.max(0, progress);
        const qx = b.x + (a.x - b.x) * p, qy = b.y + (a.y - b.y) * p, R2 = 4000;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(qx + nx * R2, qy + ny * R2);
        ctx.lineTo(qx - nx * R2, qy - ny * R2);
        ctx.lineTo(qx - nx * R2 + dx * R2, qy - ny * R2 + dy * R2);
        ctx.lineTo(qx + nx * R2 + dx * R2, qy + ny * R2 + dy * R2);
        ctx.closePath();
        ctx.clip();
        drawInk(path, tool, playerColor(player), 1, alpha);
        ctx.restore();
        return path;
      }
      drawInk(path, tool, playerColor(player), progress, alpha);
      return path;
    }

    /** true se la strisciata (coordinate del foglio) va contro il verso di disegno della linea (destra→sinistra, basso→alto). */
    R.dragIsReverse = function (line, x1, y1, x2, y2) {
      const board = R.model.board;
      if (!board || !grid || line < 0 || line >= board.g.L) return false;
      const e = lineEndsPx(board, line);
      return (x2 - x1) * (e.x2 - e.x1) + (y2 - y1) * (e.y2 - e.y1) < 0;
    };

    // ---------------------------------------------------------- elementi foglio
    function drawDots(board) {
      if (sheet.hideDots) return;   // foglio a righe: i puntini ci sono ma non si vedono
      ctx.save();
      ctx.fillStyle = 'rgba(60,60,72,0.6)';
      ctx.globalCompositeOperation = 'multiply';
      const rnd = mulberry32(seed * 7 + 3);
      const has = (r, c) => r >= 0 && c >= 0 && r < grid.rows && c < grid.cols && board.isPresent(r * grid.cols + c);
      for (let r = 0; r <= grid.rows; r++) {
        for (let c = 0; c <= grid.cols; c++) {
          const jx = (rnd() - 0.5) * 0.6, jy = (rnd() - 0.5) * 0.6, rr = 1.7 + rnd() * 0.5;
          // solo i punti che toccano un quadratino del campo
          if (!(has(r - 1, c - 1) || has(r - 1, c) || has(r, c - 1) || has(r, c))) continue;
          ctx.beginPath();
          ctx.arc(px(c) + jx, py(r) + jy, rr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawBoxes(board, only) {
      for (let b = 0; b < board.g.nBoxes; b++) {
        if (only && !only.has(b)) continue;
        const o = board.owner[b];
        if (o < 0) continue;
        const r = Math.floor(b / grid.cols), c = b % grid.cols;
        const x1 = px(c), y1 = py(r), x2 = px(c + 1), y2 = py(r + 1);
        const rnd = mulberry32(seed * 31 + b * 977 + o);
        const color = playerColor(o);
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        // tratteggio leggero, come nella foto
        ctx.beginPath();
        ctx.rect(x1 + 3, y1 + 3, x2 - x1 - 6, y2 - y1 - 6);
        ctx.clip();
        ctx.strokeStyle = color;
        ctx.globalAlpha = cfg.tools[playerTool(o)].kind === 'pencil' ? 0.16 : 0.2;
        ctx.lineWidth = 1;
        const span = (x2 - x1) + (y2 - y1);
        const dir = o === 0 ? 1 : -1;
        for (let k = -span; k < span; k += 5.5 + rnd() * 1.5) {
          ctx.beginPath();
          if (dir > 0) { ctx.moveTo(x1 + k, y2); ctx.lineTo(x1 + k + (y2 - y1), y1); }
          else { ctx.moveTo(x1 + k, y1); ctx.lineTo(x1 + k + (y2 - y1), y2); }
          ctx.stroke();
        }
        ctx.restore();
        // iniziale del proprietario
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.88;
        ctx.translate((x1 + x2) / 2 + (rnd() - 0.5) * 3, (y1 + y2) / 2 + (rnd() - 0.5) * 3);
        ctx.rotate((rnd() - 0.5) * 0.35);
        ctx.font = 'bold ' + Math.round((y2 - y1) * 0.55) + 'px ' + HAND_FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(players[o].initial, 0, 1);
        ctx.restore();
      }
    }

    // Punteggio scritto sul foglio. Se la zona è larga e bassa (es. sotto il
    // riquadro) i due giocatori stanno affiancati, altrimenti uno sotto l'altro.
    function drawScore(board) {
      const a = sheet.scoreArea;
      // scala con la misura dei quadretti (o delle righe, sui fogli a righe: sheet.unit)
      const k = (sheet.unit || cellSizePx() / sheet.step) / 24.5;
      const wide = a.w > a.h * 1.5;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#1f3fa8';
      ctx.font = 'bold ' + Math.round(19 * k) + 'px ' + HAND_FONT;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(root.QDI18n ? root.QDI18n.t('score') : 'PUNTI', a.x + 4, a.y + 20 * k);
      ctx.restore();
      const ul = strokePath('score-ul', a.x + 2, a.y + 25 * k, a.x + 74 * k, a.y + 26 * k, 'pen');
      drawInk(ul, 'penna', '#1f3fa8', 1);

      const colW = wide ? a.w / 2 : a.w;
      for (let i = 0; i < 2; i++) {
        const x0 = a.x + 4 + (wide ? i * colW : 0);
        const y0 = wide ? a.y + 52 * k : a.y + 52 * k + i * ((a.h - 52 * k) / 2);
        const color = playerColor(i);
        const tool = playerTool(i);
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = color;
        ctx.font = 'bold ' + Math.round(16 * k) + 'px ' + HAND_FONT;
        let label = players[i].name;
        if (label.length > 11) label = label.slice(0, 10) + '.';
        ctx.fillText(label + ':  ' + board.score[i], x0, y0);
        ctx.restore();
        // stanghette a gruppi di 5
        const n = board.score[i];
        // almeno 2 gruppi per riga: nelle colonne strette le stanghette si stringono
        let perRow = Math.max(2, Math.floor((colW - 10) / (40 * k)));
        // se le righe di stanghette non ci stanno in altezza, ne metto di più per riga
        const avail = (wide ? a.y + a.h : y0 + ((a.h - 52 * k) / 2) - 18 * k) - (y0 + 10 * k);
        const groups = Math.ceil(n / 5);
        const maxRows = Math.max(1, Math.floor((avail - 17 * k) / (24 * k)) + 1);
        if (Math.ceil(groups / perRow) > maxRows) perRow = Math.ceil(groups / maxRows);
        const gw = Math.min(40 * k, (colW - 6) / perRow);
        const t = gw / 40;                                  // scala delle stanghette
        for (let q = 0; q < n; q++) {
          const grp = Math.floor(q / 5), pos = q % 5;
          const row = Math.floor(grp / perRow), col = grp % perRow;
          const gx = x0 + 2 + col * gw, gy = y0 + 10 * k + row * 24 * t;
          let path;
          if (pos < 4) {
            path = strokePath('tally' + i + ':' + q, gx + pos * 7 * t, gy, gx + pos * 7 * t + 1, gy + 17 * t, cfg.tools[tool].kind);
          } else {
            path = strokePath('tally' + i + ':' + q, gx - 3 * t, gy + 14 * t, gx + 25 * t, gy + 3 * t, cfg.tools[tool].kind);
          }
          drawInk(path, tool, color, 1);
        }
      }
    }

    // Penna/matita disegnata dal codice che segue la punta del tratto
    // (segnaposto finché non c'è la mano vera)
    // Strumenti fotografati (assets/strumenti): punta a sinistra, corpo orizzontale. L'ombra si prepara una volta.
    const hands = {};
    Object.keys(cfg.tools).forEach(k => {
      const h = cfg.tools[k].hand; if (!h || !h.image || typeof Image === 'undefined') return;
      const img = new Image();
      img.onload = () => {
        const pad = 14, sh = document.createElement('canvas');
        sh.width = img.width + pad * 2; sh.height = img.height + pad * 2;
        const c = sh.getContext('2d');
        // ombra morbida con shadowBlur (funziona anche su Safari): l'immagine sta fuori, resta solo l'ombra
        c.shadowColor = 'rgba(0,0,0,0.30)'; c.shadowBlur = 7; c.shadowOffsetX = sh.width;
        c.drawImage(img, pad - sh.width, pad);
        hands[k] = { img, shadow: sh, pad, tipY: h.tipY };
      };
      img.src = h.image;
    });
    // lunghezza sul foglio (pixel dell'immagine del quaderno)
    const HAND_LEN = { pen: 150, marker: 135, pencil: 160, crayon: 120 };

    function drawToolSprite(x, y, toolKey, color) {
      const kind = cfg.tools[toolKey].kind;
      const ang = -1.05; // inclinata verso l'alto a destra (mano destra)
      const hd = hands[toolKey];
      if (hd) {
        const sc = (HAND_LEN[kind] || 150) / hd.img.width;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        // ombra spostata in basso a destra, come se la luce venisse da in alto a sinistra
        ctx.save(); ctx.translate(x + 9, y + 8); ctx.rotate(ang); ctx.scale(sc, sc);
        ctx.drawImage(hd.shadow, -hd.pad, -hd.tipY - hd.pad); ctx.restore();
        ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
        ctx.drawImage(hd.img, 0, -hd.tipY);
        ctx.restore();
        return;
      }
      const specs = {
        pen:    { len: 150, w: 9,  body: '#f4f4f0', tip: '#888', cap: color },
        marker: { len: 135, w: 15, body: '#fafafa', tip: color,  cap: color },
        pencil: { len: 160, w: 9,  body: '#f2c230', tip: '#d8b07a', cap: '#e88fa0' },
        crayon: { len: 75,  w: 11, body: color,     tip: color,  cap: '#f3e8cf' }
      };
      const s = specs[kind] || specs.pen;
      function silhouette(dx, dy) {
        ctx.save();
        ctx.translate(x + dx, y + dy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(18, -s.w / 2);
        ctx.lineTo(s.len, -s.w / 2);
        ctx.lineTo(s.len, s.w / 2);
        ctx.lineTo(18, s.w / 2);
        ctx.closePath();
        ctx.restore();
      }
      // ombra sul foglio
      ctx.save();
      ctx.filter = 'blur(4px)';
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      silhouette(14, 12); ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      // punta
      ctx.fillStyle = s.tip;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18, -s.w / 2); ctx.lineTo(18, s.w / 2); ctx.closePath(); ctx.fill();
      if (kind === 'pencil') {
        ctx.fillStyle = '#333';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6, -1.6); ctx.lineTo(6, 1.6); ctx.closePath(); ctx.fill();
      }
      // corpo
      const grd = ctx.createLinearGradient(0, -s.w / 2, 0, s.w / 2);
      grd.addColorStop(0, s.body);
      grd.addColorStop(0.45, '#ffffff');
      grd.addColorStop(1, shade(s.body));
      ctx.fillStyle = grd;
      ctx.fillRect(18, -s.w / 2, s.len - 18, s.w);
      // tappo / gommino / etichetta
      ctx.fillStyle = s.cap;
      const capLen = kind === 'crayon' ? 30 : kind === 'pencil' ? 14 : 26;
      ctx.fillRect(s.len - capLen, -s.w / 2, capLen, s.w);
      if (kind === 'pen') {
        ctx.fillStyle = color;
        ctx.fillRect(18, -1, s.len - 50, 2);
      }
      ctx.restore();
    }

    function shade(hex) {
      if (hex[0] !== '#' || hex.length !== 7) return hex;
      const n = parseInt(hex.slice(1), 16);
      const r = Math.floor(((n >> 16) & 255) * 0.72), g = Math.floor(((n >> 8) & 255) * 0.72), b = Math.floor((n & 255) * 0.72);
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    }

    // ------------------------------------------------------------------ draw
    function buildLayer() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = sheet.deskColor || '#c9ad84';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(tf.s * dpr, 0, 0, tf.s * dpr, tf.dx * dpr, tf.dy * dpr);
      const m = R.model;
      // finché il foglio non è pronto si vede solo il banco: niente puntini e tratti nel vuoto
      if (!bgReady || !grid || !m.board) { layerSeen = []; return; }
      ctx.drawImage(bgImg, 0, 0, sheet.width, sheet.height);

      drawDots(m.board);

      // tratti cancellati con la gomma: resta un'ombra
      for (const gh of m.ghosts) {
        const e = lineEndsPx(m.board, gh.line);
        ctx.save();
        ctx.strokeStyle = 'rgba(150,150,160,0.10)';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(e.x1, e.y1); ctx.lineTo(e.x2, e.y2); ctx.stroke();
        ctx.restore();
        drawLineStroke(m.board, gh.line, gh.player, 1, 0.14);
      }

      drawBoxes(m.board);

      layerSeen = [];
      for (const st of m.strokes) {
        if (anim && anim.line === st.line) continue;
        if (!validLine(m.board, st.line)) continue;
        drawLineStroke(m.board, st.line, st.player, 1);
        layerSeen.push(st.line + ':' + st.player);
      }
      drawScore(m.board);
      layerOwners = m.board.owner.slice();
      layerScore = m.board.score.join(',');
    }
    let layerSeen = [];
    let layerSig = '';
    let layerOwners = null, layerScore = '';

    /** Punteggio cambiato: si ridisegna solo il suo riquadro (sfondo, e quello che del foglio ci passa sopra, poi i punti). */
    function redrawScoreArea(board) {
      const a = sheet.scoreArea, pad = 8, m = R.model;
      const x1 = a.x - pad, y1 = a.y - pad, x2 = a.x + a.w + pad, y2 = a.y + a.h + pad;
      const hit = (ax, ay, bx, by, M) => Math.max(ax, bx) + M >= x1 && Math.min(ax, bx) - M <= x2 && Math.max(ay, by) + M >= y1 && Math.min(ay, by) - M <= y2;
      ctx.save();
      ctx.beginPath(); ctx.rect(x1, y1, x2 - x1, y2 - y1); ctx.clip();
      ctx.drawImage(bgImg, 0, 0, sheet.width, sheet.height);
      const g = grid && board ? board : null;
      if (g) {
        const gx1 = px(0), gx2 = px(grid.cols), gy1 = py(0), gy2 = py(grid.rows);
        if (hit(gx1, gy1, gx2, gy2, 16)) {
          drawDots(board);
          for (const gh of m.ghosts) { const e = lineEndsPx(board, gh.line); if (hit(e.x1, e.y1, e.x2, e.y2, 16)) drawLineStroke(board, gh.line, gh.player, 1, 0.14); }
          const near = new Set();
          for (let b = 0; b < board.g.nBoxes; b++) {
            if (board.owner[b] < 0 || !layerOwners || layerOwners[b] < 0) continue;   // i quadratini nuovi li disegna dopo chi chiama
            const r = Math.floor(b / grid.cols), c = b % grid.cols;
            if (hit(px(c), py(r), px(c + 1), py(r + 1), 0)) near.add(b);
          }
          if (near.size) drawBoxes(board, near);
          for (const st of m.strokes) {
            if (anim && anim.line === st.line) continue;
            if (!validLine(board, st.line) || layerSeen.indexOf(st.line + ':' + st.player) < 0) continue;
            const e = lineEndsPx(board, st.line);
            if (hit(e.x1, e.y1, e.x2, e.y2, 16)) drawLineStroke(board, st.line, st.player, 1);
          }
        }
      }
      drawScore(board);
      ctx.restore();
    }

    /** Evidenziatore giallo sulle ultime mosse del compagno: sopra lo strato fisso, così cambiarlo non lo fa ridisegnare. */
    function drawHighlight(m) {
      if (!m.highlight || !m.highlight.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.strokeStyle = 'rgba(255, 226, 40, 0.55)';
      ctx.lineCap = 'round';
      ctx.lineWidth = cellSizePx() * 0.22;
      for (const id of m.highlight) {
        if (anim && anim.line === id && anim.p < 1) continue;
        if (!validLine(m.board, id)) continue;
        const e = lineEndsPx(m.board, id);
        ctx.beginPath(); ctx.moveTo(e.x1, e.y1); ctx.lineTo(e.x2, e.y2); ctx.stroke();
      }
      ctx.restore();
    }

    /** Copia lo strato fisso e ci aggiunge anteprima e tratto in movimento. */
    function compose() {
      ctx = mainCtx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.drawImage(layer, 0, 0);
      const m = R.model;
      if (!grid || !m.board) { visible = []; return; }
      ctx.setTransform(tf.s * dpr, 0, 0, tf.s * dpr, tf.dx * dpr, tf.dy * dpr);
      // L'avanzamento del tratto dipende dal tempo passato, non da quanti fotogrammi sono arrivati:
      // su iPhone (Safari dentro CrazyGames) i fotogrammi possono fermarsi e la riga restava allo 0%.
      if (anim) {
        const el = performance.now() - anim.t0;
        if (el >= anim.ms) {
          if (el > anim.ms * 2 + 300 && root.QDLog) root.QDLog.add('animazione in ritardo sulla linea ' + anim.line + ' (' + Math.round(el) + ' ms): la completo');
          const fin = anim; anim = null; if (fin.done) fin.done();
          R.draw(); return;
        }
        const q = Math.max(0, el / anim.ms);
        anim.p = Math.max(anim.p, 1 - Math.pow(1 - q, 2));
      }
      if (!bgReady) { visible = []; return; }
      drawHighlight(m);
      const seen = layerSeen.slice();
      if (m.hover && validLine(m.board, m.hover.line) && m.board.isFree(m.hover.line) && !anim) {
        drawLineStroke(m.board, m.hover.line, m.hover.player, 1, 0.28);
      }
      if (anim && validLine(m.board, anim.line)) {
        const path = drawLineStroke(m.board, anim.line, anim.player, anim.p, undefined, anim.rev);
        const pts = partial(path.pts, anim.rev ? 1 - anim.p : anim.p);
        const head = pts[pts.length - 1];
        drawToolSprite(head.x, head.y, playerTool(anim.player), playerColor(anim.player));
        seen.push(anim.line + ':' + anim.player);
      }
      visible = seen;
    }


    const stats = { full: 0, inc: 0 };
    function signature() {
      const m = R.model, b = m.board;
      // il punteggio non c'è più: quadratini chiusi e punti si aggiungono senza rifare tutto (vedi incremental)
      return [canvas.width, canvas.height, dpr, tf.s, tf.dx, tf.dy, bgReady, sheet && sheet.image, b ? b.g.L : -1, m.ghosts.length,
        grid ? grid.rows + 'x' + grid.cols : '', root.QDI18n ? root.QDI18n.lang : ''].join('|') + '#' + boardId(b);
    }
    const boardIds = new WeakMap(); let nextBoardId = 1;
    function boardId(b) { if (!b) return 0; if (!boardIds.has(b)) boardIds.set(b, nextBoardId++); return boardIds.get(b); }
    /** Tratti da aggiungere allo strato, oppure null se va rifatto tutto. */
    function incremental() {
      const m = R.model;
      if (!grid || !m.board || layerSig !== signature()) return null;
      const want = [];
      for (const st of m.strokes) {
        if (anim && anim.line === st.line) continue;
        if (!validLine(m.board, st.line)) continue;
        want.push(st);
      }
      if (want.length < layerSeen.length) return null;
      for (let i = 0; i < layerSeen.length; i++) if (layerSeen[i] !== want[i].line + ':' + want[i].player) return null;
      // quadratini: si possono solo aggiungere (un quadratino che cambia padrone o si riapre → tutto da rifare)
      const own = m.board.owner, boxes = new Set();
      if (!layerOwners || layerOwners.length !== own.length) return null;
      for (let i = 0; i < own.length; i++) {
        if (own[i] === layerOwners[i]) continue;
        if (layerOwners[i] >= 0) return null;
        boxes.add(i);
      }
      const score = m.board.score.join(',');
      if (score !== layerScore && !sheet.scoreArea) return null;
      return { strokes: want.slice(layerSeen.length), boxes, score: score !== layerScore };
    }

    /** Ridisegno completo: rifà lo strato fisso e poi compone. */
    let slowDraws = 0;
    R.draw = function () {
      const t0 = performance.now();
      if (layer.width !== canvas.width || layer.height !== canvas.height) { layer.width = canvas.width; layer.height = canvas.height; }
      ctx = layerCtx;
      ctx.save();
      try {
        // Se dall'ultimo disegno si sono solo aggiunti tratti, si disegnano solo quelli sullo strato
        // (rifare tutto il foglio a ogni mossa diventava sempre più pesante man mano che si riempiva:
        // sul Galaxy A53 la scheda grafica restava indietro e l'immagine arrivava secondi dopo il suono)
        const add = incremental();
        if (add) {
          const b = R.model.board;
          ctx.setTransform(tf.s * dpr, 0, 0, tf.s * dpr, tf.dx * dpr, tf.dy * dpr);
          if (add.score) { redrawScoreArea(b); layerScore = b.score.join(','); }
          for (const st of add.strokes) { drawLineStroke(b, st.line, st.player, 1); layerSeen.push(st.line + ':' + st.player); }
          if (add.boxes.size) { drawBoxes(b, add.boxes); add.boxes.forEach(i => { layerOwners[i] = b.owner[i]; }); }
          stats.inc++;
        }
        else { buildLayer(); layerSig = signature(); stats.full++; }
      } finally { ctx.restore(); ctx = mainCtx; }
      compose();
      // telefono lento: meno pixel (la differenza a occhio è minima)
      const ms = performance.now() - t0;
      if (ms > 60 && maxDpr > 1.25) {
        if (++slowDraws >= 3) {
          slowDraws = 0; maxDpr = maxDpr > 1.5 ? 1.5 : 1.25;
          if (root.QDLog) root.QDLog.add('disegno lento (' + Math.round(ms) + ' ms): densità ridotta a ' + maxDpr);
          setTimeout(() => R.resize(), 0);
        }
      } else if (ms < 30) slowDraws = 0;
    };
    R.drawQuality = function () { return { dpr, maxDpr, full: stats.full, inc: stats.inc }; };
    /** Chiude subito l'animazione in corso e ridisegna: la riga compare intera. */
    R.finishAnim = function () {
      if (!anim) return;
      const a = anim; anim = null; if (a.done) a.done();
      R.draw();
    };
    R.setMaxDpr = function (v) { maxDpr = v; R.resize(); };
    /** Solo anteprima della riga sotto il dito: copia lo strato fisso, senza ridisegnare il foglio. */
    let overlayQueued = false;
    R.drawOverlay = function () {
      if (layer.width !== canvas.width || layer.height !== canvas.height) { R.draw(); return; }
      if (overlayQueued) return;
      overlayQueued = true;
      requestAnimationFrame(() => { overlayQueued = false; compose(); });
    };

    /** Anima il tratto di una linea già presente in model.strokes. */
    /** Tratti disegnati davvero nell'ultimo fotogramma, come 'linea:giocatore'. */
    R.visibleStrokes = function () { return visible.slice(); };
    R.sheetReady = () => bgReady;
    R._forceFull = () => { layerSig = ''; R.draw(); };   // per i test: ridisegno completo
    R.animInfo = function () { return anim ? { line: anim.line, p: anim.p, ms: anim.ms, rev: !!anim.rev, age: Math.round(performance.now() - anim.t0) } : null; };


    // La scheda grafica può restare indietro anche se il codice è veloce (il tempo misurato in R.draw
    // non lo vede): si guarda quanto arrivano distanziati i fotogrammi durante i tratti.
    let slowAnims = 0, animsSeen = 0, gapSum = 0, gapN = 0;
    function frameCheck(gaps) {
      if (gaps.length < 4 || (typeof document !== "undefined" && document.hidden)) return;
      const g = gaps.slice(1).sort((a, b) => a - b), med = g[Math.floor(g.length / 2)];
      gapSum += med; gapN++;
      if (++animsSeen % 10 === 0 && root.QDLog) {
        root.QDLog.add('fotogrammi: ' + Math.round(gapSum / gapN) + ' ms in media, densità ' + dpr.toFixed(2) + ', ridisegni completi ' + stats.full + ', aggiunte ' + stats.inc);
        gapSum = 0; gapN = 0;
      }
      if (med > 45 && maxDpr > 1) {
        if (++slowAnims >= 2) {
          slowAnims = 0; maxDpr = maxDpr > 1.5 ? 1.5 : maxDpr > 1.25 ? 1.25 : 1;
          if (root.QDLog) root.QDLog.add('fotogrammi lenti (' + Math.round(med) + ' ms): densità ridotta a ' + maxDpr);
          setTimeout(() => R.resize(), 0);
        }
      } else if (med < 25) slowAnims = 0;
    }

    R.animateStroke = function (line, player, ms, rev) {
      return new Promise(resolve => {
        const t0 = performance.now();
        const my = { line, player, p: 0, t0, ms, done: resolve, rev: !!rev };
        anim = my;
        R.draw();   // strato fisso senza la linea che si sta tracciando
        let lastT = t0, gaps = [];
        function frame(t) {
          gaps.push(t - lastT); lastT = t;
          if (anim !== my) { resolve(); frameCheck(gaps); return; }       // sostituita (o chiusa perché bloccata)
          const p = Math.max(0, Math.min(1, (t - t0) / ms));
          my.p = p < 1 ? (1 - Math.pow(1 - p, 2)) : 1; // rallenta alla fine
          compose();
          if (p < 1) requestAnimationFrame(frame);
          else { anim = null; R.draw(); resolve(); frameCheck(gaps); }
        }
        requestAnimationFrame(frame);
      });
    };

    return R;
  }

  /** Disegno di prova di uno strumento su un canvas qualsiasi (usato nei menu). */
  function drawToolSample(cv, cfg, toolKey, color) {
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    c.clearRect(0, 0, w, h);
    const tool = cfg.tools[toolKey];
    const rnd = mulberry32(hashStr(toolKey));
    c.lineCap = 'round';
    c.strokeStyle = color;
    const passes = tool.kind === 'pencil' ? 3 : tool.kind === 'crayon' ? 4 : 1;
    for (let k = 0; k < passes; k++) {
      c.globalAlpha = tool.kind === 'pen' ? 0.9 : tool.kind === 'marker' ? 0.82 : 0.3 + rnd() * 0.25;
      c.lineWidth = tool.width * (passes > 1 ? 0.5 + rnd() * 0.4 : 1) * 1.6;
      c.setLineDash(passes > 1 ? [2 + rnd() * 4, 0.5 + rnd() * 1.5] : []);
      c.beginPath();
      for (let i = 0; i <= 20; i++) {
        const x = 10 + (w - 20) * i / 20;
        const y = h / 2 + Math.sin(i / 3) * 6 + (rnd() - 0.5) * 1.2;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    c.setLineDash([]);
  }

  function hashStr(s) {
    let h = 7;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 2654435761);
    return h >>> 0;
  }

  /**
   * Campo di gioco di un compagno: usa il suo foglio (se ne ha uno) o quello comune.
   * Il campo riempie esattamente il riquadro: colonne = quadretti / step.
   */
  function fieldFor(cfg, classmate) {
    const sheet = (classmate && classmate.sheet) || cfg.sheet;
    const nx = sheet.linesX.length - 1, ny = sheet.linesY.length - 1;
    const cols = Math.floor(nx / sheet.step), rows = Math.floor(ny / sheet.step);
    if (cols * sheet.step !== nx || rows * sheet.step !== ny) {
      console.warn('Quadratini: il riquadro (' + nx + 'x' + ny + ' quadretti) non è divisibile per step ' +
        sheet.step + ': resteranno quadretti avanzati sul bordo.');
    }
    // Forma irregolare: righe di 'X' (campo) e '.' (fuori), una lettera per quadratino
    const mask = sheet.mask || null;
    if (mask && (mask.length !== rows || mask.some(r => r.length !== cols))) {
      console.warn('Quadratini: la maschera deve essere ' + rows + ' righe da ' + cols + ' caratteri.');
    }
    const present = mask ? mask.join('').split('').filter(ch => ch === 'X').length : cols * rows;
    return { sheet, cols, rows, mask, boxes: present, tool: sheet.frameTool || 'penna' };
  }

  root.QDRender = { create, drawToolSample, fieldFor, HAND_FONT, preload, cached };
})(window);
