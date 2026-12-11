/*
 * Quadratini - una partita contro un compagno.
 * Giocatore 0 = tu, giocatore 1 = compagno.
 */
(function (root) {
  'use strict';
  const T = (k, p) => (root.QDI18n ? root.QDI18n.t(k, p) : k);
  const { Board } = root.QDLogic;

  // Registro degli eventi (per il pannello diagnostico, tasto D)
  const LOG = root.QDLog = root.QDLog || { items: [], anomaly: null, add(msg, bad) {
    const t = new Date();
    const line = String(t.getMinutes()).padStart(2, '0') + ':' + String(t.getSeconds()).padStart(2, '0') + '.' +
      String(t.getMilliseconds()).padStart(3, '0') + '  ' + msg;
    this.items.push(line);
    if (this.items.length > 300) this.items.shift();
    if (bad) { this.anomaly = line; if (this.onAnomaly) this.onAnomaly(line); }
  } };

  function initialsFor(name) {
    return (name || '?').trim().charAt(0).toUpperCase() || '?';
  }

  let sessionMatches = 0;   // partite giocate da quando la pagina è aperta
  function start(opts) {
    const { cfg, renderer, canvas, rival, hud } = opts;
    const tools = cfg.tools;
    const playerTool = opts.playerTool;
    // Il compagno usa lo strumento con cui è disegnata la cornice del suo foglio
    const field = QDRender.fieldFor(cfg, rival);
    const rivalTool = field.tool;
    let rivalColor = tools[rivalTool].color;
    if (field.sheet.inkColor) rivalColor = field.sheet.inkColor;            // inchiostro del foglio (es. penna nera)
    else if (rivalTool === playerTool) rivalColor = cfg.rivalAltColor[rivalTool] || '#111';

    let pInit = initialsFor(opts.playerName);
    let rInit = initialsFor(rival.name);
    if (pInit === rInit) rInit = rival.name.slice(0, 2);

    const players = [
      { name: opts.playerName, initial: pInit, tool: playerTool, color: tools[playerTool].color },
      { name: rival.name, initial: rInit, tool: rivalTool, color: rivalColor }
    ];

    const makeBoard = () => new Board(field.cols, field.rows, field.mask).presetBorder();
    const seed = Math.floor(Math.random() * 1e9);
    const st = {
      board: makeBoard(),
      history: [],
      ghosts: [],
      turn: 0,
      busy: false,
      over: false,
      aborted: false,
      turnCaptures: 0,
      bonusGiven: false,
      erasers: opts.erasers,
      preview: -1
    };

    renderer.setGame(field, players, seed);
    // Solo l'ultima partita avviata è "proprietaria" del foglio. Se una partita
    // precedente fosse ancora viva, appena prova a disegnare o a ricevere clic si ferma.
    const me = { id: Math.random().toString(36).slice(2, 8) };
    renderer.owner = me;
    const mine = () => renderer.owner === me && !st.aborted;
    LOG.add('inizio partita ' + me.id + ' contro ' + rival.name + ' (' + field.cols + 'x' + field.rows + ')');
    try {
      // per capire i rallentamenti dopo tante partite: memoria della pagina (solo Chrome) e qualità del disegno
      const pm = performance.memory, q = renderer.drawQuality ? renderer.drawQuality() : null;
      LOG.add('stato: ' + (pm ? 'memoria ' + Math.round(pm.usedJSHeapSize / 1e6) + '/' + Math.round(pm.jsHeapSizeLimit / 1e6) + ' MB, ' : '') +
        (q ? 'densità ' + q.dpr + ' (max ' + q.maxDpr + '), ridisegni ' + q.full + '+' + q.inc : '') + ', partite in questa sessione ' + (++sessionMatches));
    } catch (e) { /* solo diagnostica */ }
    syncModel();

    function syncModel() {
      renderer.model.board = st.board;
      renderer.model.strokes = st.history.map(h => ({ line: h.line, player: h.player }));
      renderer.model.ghosts = st.ghosts;
      renderer.model.hover = null;
      renderer.model.highlight = [];
    }

    // Controllo di coerenza: foglio disegnato, mosse in memoria e scacchiera devono coincidere.
    // Se non coincidono lo segnala (rapporto automatico) e rimette in ordine il foglio.
    function verify(where) {
      if (st.aborted || st.busy) return true;
      const problems = [];
      const b = makeBoard();
      const seen = new Set();
      for (const h of st.history) {
        if (seen.has(h.line)) problems.push('linea ' + h.line + ' giocata due volte');
        seen.add(h.line);
        if (!b.isFree(h.line)) problems.push('linea ' + h.line + ' non libera ripercorrendo le mosse');
        else b.play(h.line, h.player);
      }
      for (let i = 0; i < b.drawn.length; i++) {
        if (b.drawn[i] !== st.board.drawn[i]) { problems.push('linea ' + i + ': in partita ' + st.board.drawn[i] + ', nelle mosse ' + b.drawn[i]); break; }
      }
      for (let i = 0; i < b.owner.length; i++) {
        if (b.owner[i] !== st.board.owner[i]) { problems.push('quadratino ' + i + ' di ' + st.board.owner[i] + ' invece di ' + b.owner[i]); break; }
      }
      if (b.score[0] !== st.board.score[0] || b.score[1] !== st.board.score[1]) problems.push('punteggio ' + st.board.score + ' invece di ' + b.score);
      const ms = renderer.model.strokes;
      if (ms.length !== st.history.length) problems.push('sul foglio ' + ms.length + ' tratti ma ' + st.history.length + ' mosse');
      else for (let i = 0; i < ms.length; i++) {
        if (ms[i].line !== st.history[i].line || ms[i].player !== st.history[i].player) { problems.push('tratto ' + i + ' disegnato su linea ' + ms[i].line + ' ma mossa su ' + st.history[i].line); break; }
      }
      if (renderer.model.board !== st.board) problems.push('il foglio mostra un\'altra scacchiera');
      // quello che è stato disegnato davvero sullo schermo
      if (renderer.visibleStrokes) {
        renderer.draw();
        const vis = renderer.visibleStrokes().sort().join(' ');
        const exp = st.history.map(h => h.line + ':' + h.player).sort().join(' ');
        if (vis !== exp) {
          const vs = new Set(vis.split(' ')), es = new Set(exp.split(' '));
          const extra = [...vs].filter(x => x && !es.has(x)), missing = [...es].filter(x => x && !vs.has(x));
          problems.push('sullo schermo ' + (extra.length ? 'in più: ' + extra.join(',') + ' ' : '') + (missing.length ? 'mancano: ' + missing.join(',') : '') +
            (renderer.animInfo() ? ' (animazione su ' + JSON.stringify(renderer.animInfo()) + ')' : ''));
        }
      }
      if (renderer.animInfo) {
        const a = renderer.animInfo();
        if (a && st.history.some(h => h.line === a.line)) { problems.push('la linea ' + a.line + ' è ancora a metà animazione (' + Math.round(a.p * 100) + '%)'); renderer.finishAnim(); }
      }
      // ogni quadratino chiuso deve avere i 4 lati: giocati (e quindi disegnati) o di cornice
      for (let bx = 0; bx < st.board.owner.length; bx++) {
        if (st.board.owner[bx] < 0) continue;
        const miss = st.board.g.boxLines[bx].filter(l => st.board.drawn[l] !== 3 && !st.history.some(h => h.line === l));
        if (miss.length) { problems.push('quadratino ' + bx + ' chiuso senza i lati ' + miss.join(',')); break; }
      }
      if (renderer.owner !== me) problems.push('il foglio è di un\'altra partita');
      if (!problems.length) return true;
      LOG.add('INCOERENZA dopo ' + where + ': ' + problems.join('; '), true);
      if (opts.onProblem) opts.onProblem('incoerenza dopo ' + where + ': ' + problems[0]);
      // rimette in ordine: la verità sono le mosse
      if (renderer.owner === me) {
        st.board = b;
        syncModel();
        renderer.draw();
      }
      return false;
    }

    function canErase() {
      return !st.over && !st.busy && st.turn === 0 && tools[playerTool].erasable &&
        st.erasers > 0 && st.history.some(h => h.player === 0);
    }

    // ------------------------------------------------ tempo per la tua mossa
    // Dipende dalla "fretta" del compagno. Si ferma durante i tratti e se la finestra è nascosta.
    // ogni compagno può avere il suo tempo (turnSeconds); altrimenti vale la tabella della "fretta"
    const fretta = (rival.stats && rival.stats.fretta) || 3;
    const turnMs = (rival.turnSeconds || ((cfg.turnTime || [])[fretta]) || 20) * 1000;
    const TICK_FROM = 20;   // negli ultimi 20 secondi: tic-tac e timer in evidenza
    const clock = { left: turnMs, last: 0, id: null, key: -1 };
    function clockStart() {
      clock.left = turnMs;
      clock.tick = -1;
      clock.last = performance.now();
      if (!clock.id) clock.id = setInterval(clockTick, 100);
      clockTick();
    }
    function clockStop() {
      if (clock.id) { clearInterval(clock.id); clock.id = null; }
      clock.key = -1;
      if (hud.clock) hud.clock(null);
    }
    function clockTick() {
      const now = performance.now(), dt = now - clock.last;
      clock.last = now;
      if (!mine() || st.over) return clockStop();
      if (st.turn !== 0) return;
      if (!st.busy && !document.hidden) clock.left -= dt;
      const secs = Math.max(0, Math.ceil(clock.left / 1000));
      if (hud.clock) hud.clock(Math.max(0, clock.left) / turnMs, secs, secs <= TICK_FROM);
      // tic-tac: uno al secondo, più fitto negli ultimi 5
      if (secs <= TICK_FROM && secs > 0 && !st.busy && !document.hidden) {
        const step = secs <= 5 ? 500 : 1000, k = Math.floor(clock.left / step);
        if (k !== clock.tick) { clock.tick = k; QDAudio.play(k % 2 ? 'tic' : 'tac'); }
      }
      if (clock.left <= 0) {
        clockStop();
        LOG.add('tempo scaduto (' + turnMs / 1000 + ' s)');
        st.timeout = true;
        finish();
      }
    }

    function updateHud() {
      if (st.over) return;
      // il tempo riparte a ogni tua mossa (anche quando continui dopo aver chiuso un quadratino)
      if (st.turn === 0) { if (clock.key !== st.history.length) { clockStart(); clock.key = st.history.length; } }
      else if (clock.id) clockStop();
      if (hud.turn) hud.turn(st.turn === 0 && !st.busy);
      hud.setErasers(st.erasers, tools[playerTool].erasable, canErase());
    }

    function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    function thinking(name) { if (hud.thinking) hud.thinking(name); }

    // Velocità del compagno: quanto pensa e quanto è rapido il tratto
    const speed = (rival.stats && rival.stats.velocita) || 3;
    const thinkK = (cfg.speedThink || [])[speed] || 1;
    const rivalStrokeMs = Math.round(cfg.timing.stroke * (((cfg.speedStroke || [])[speed]) || 1));
    // quando il compagno chiude un quadratino e deve rigiocare, va alla velocità del livello 5 finché non passa il turno
    const fastThinkK = Math.min(thinkK, (cfg.speedThink || [])[5] || thinkK);
    const fastStrokeMs = Math.min(rivalStrokeMs, Math.round(cfg.timing.stroke * (((cfg.speedStroke || [])[5]) || 1)));
    let rivalChain = false;

    async function doMove(line, player, rev) {
      const who = player === 0 ? 'tu' : rival.name;
      if (!mine()) {
        LOG.add('PARTITA ' + me.id + ' FERMATA: il foglio è della partita ' + (renderer.owner ? renderer.owner.id : '-') +
          ' (mossa di ' + who + ' linea ' + line + ')', !st.aborted);
        st.aborted = true;
        return null;
      }
      if (!st.board.isFree(line)) {
        LOG.add('MOSSA RIFIUTATA: ' + who + ' linea ' + line + ' non libera (stato ' + st.board.drawn[line] + ')', true);
        return null;
      }
      LOG.add(who + ' traccia la linea ' + line);
      st.busy = true;
      renderer.model.hover = null;
      if (player === 0) renderer.model.highlight = [];
      st.preview = -1;
      renderer.model.strokes.push({ line, player });
      const ms = player === 0 ? cfg.timing.stroke : (rivalChain ? fastStrokeMs : rivalStrokeMs);
      QDAudio.play('tratto-' + players[player].tool, ms);
      // se il browser mette in pausa le animazioni, la mossa si completa comunque
      await Promise.race([
        renderer.animateStroke(line, player, ms, rev),
        wait(ms + 250).then(() => LOG.add('animazione in ritardo sulla linea ' + line))
      ]);
      renderer.finishAnim();   // la riga deve essere intera sul foglio prima di contare la mossa
      if (!mine()) {
        LOG.add('PARTITA ' + me.id + ' FERMATA durante il tratto (foglio della partita ' + (renderer.owner ? renderer.owner.id : '-') + ')', !st.aborted);
        st.aborted = true;
        return null;
      }
      const closed = st.board.play(line, player);
      st.history.push({ line, player, closed: closed.length });
      if (player === 0) guideDone();
      if (closed.length) tipBox(player);
      else if (player === 0) tipThree();
      if (closed.length) QDAudio.play('chiudi');
      renderer.draw();
      st.busy = false;
      verify('la mossa di ' + who + ' (linea ' + line + ')');
      return closed;
    }

    // ------------------------------------------------ guida della prima partita
    // Finché il giocatore non fa la prima mossa: una mano mostra il gesto su una riga vera.
    // Poi due avvisi una volta sola: "tocca ancora per confermare" e "chi chiude un quadratino rigioca".
    const tut = { on: !!opts.tutorial, moved: false, tapTip: false, boxTip: false, threeTip: false, line: -1, timer: null };
    function guideLine() {
      const b = st.board, av = b.available();
      if (!av.length) return -1;
      if (tut.line >= 0 && b.isFree(tut.line)) return tut.line;
      // la riga libera più vicina al centro del foglio, che non lascia un quadratino da chiudere al compagno
      const ends = av.map(l => ({ l, c: renderer.lineClient(l) })).filter(o => o.c);
      if (!ends.length) return -1;
      const cx = ends.reduce((a, o) => a + (o.c.x1 + o.c.x2) / 2, 0) / ends.length;
      const cy = ends.reduce((a, o) => a + (o.c.y1 + o.c.y2) / 2, 0) / ends.length;
      ends.forEach(o => { o.d = Math.hypot((o.c.x1 + o.c.x2) / 2 - cx, (o.c.y1 + o.c.y2) / 2 - cy); });
      ends.sort((a, b) => a.d - b.d);
      for (let i = 0; i < Math.min(ends.length, 12); i++) if (!givesBox(ends[i].l)) return ends[i].l;   // prime 12 più vicine al centro
      return ends[0].l;
    }
    function givesBox(l) {
      // dopo questa riga, il compagno potrebbe chiudere subito un quadratino?
      try { const b2 = st.board.clone(); b2.play(l, 0); return b2.available().some(x => b2.clone().play(x, 1).length > 0); }
      catch (e) { return false; }
    }
    function guideUpdate() {
      if (!tut.on || tut.moved || st.aborted || st.over) { if (hud.guide) hud.guide(null); return; }
      const show = st.turn === 0 && !st.busy && !renderer.freeMode;
      if (!show) { hud.guide(null); return; }
      tut.line = guideLine();
      const c = tut.line >= 0 ? renderer.lineClient(tut.line) : null;
      if (!c) { hud.guide(null); return; }
      const touch = matchMedia('(pointer: coarse)').matches;
      const mode = touch ? controls().touch : 'tap';
      hud.guide({ x1: c.x1, y1: c.y1, x2: c.x2, y2: c.y2, swipe: mode === 'swipe',
        text: T('tutGoal', { name: rival.name }) + '\n' + T(touch ? (mode === 'swipe' ? 'tutSwipe' : 'tutTap') : 'tutClick') });
    }
    if (tut.on) tut.timer = setInterval(guideUpdate, 400);
    function guideDone() {
      if (!tut.on || tut.moved) return;
      tut.moved = true;
      if (hud.guide) hud.guide(null);
      if (opts.onTutorialMove) opts.onTutorialMove();
    }
    // prima partita: la prima volta che il giocatore lascia un quadratino con 3 lati, lo avvisa
    function tipThree() {
      if (!tut.on || tut.threeTip) return;
      if (!st.board.capturingLines().length) return;
      tut.threeTip = true;
      hud.toast(T('tutThree', { name: rival.name }), 3800);
    }
    function tipBox(player) {
      if (!tut.on || tut.boxTip) return;
      tut.boxTip = true;
      hud.toast(player === 0 ? T('tutBoxYou') : T('tutBoxRival', { name: rival.name }), 3600);
    }

    async function afterMove(closed) {
      if (st.aborted) return;
      if (st.board.isOver()) return finish();
      if (closed.length === 0) {
        st.turn = 1 - st.turn;
        st.turnCaptures = 0;
        st.bonusGiven = false;
      }
      updateHud();
      if (st.turn === 1) rivalTurn();
    }

    async function rivalTurn() {
      renderer.model.highlight = [];
      rivalChain = false;
      while (!st.aborted && !st.over && st.turn === 1) {
        const t = cfg.timing;
        // finestra nascosta (altra scheda, ridotta a icona): il compagno aspetta che torni
        if (document.hidden) {
          LOG.add('finestra nascosta: ' + rival.name + ' aspetta');
          while (document.hidden && mine()) await wait(300);
          if (!mine()) { st.aborted = true; return; }
          renderer.draw();
        }
        thinking(rival.name);
        await wait((t.aiThinkMin + Math.random() * (t.aiThinkMax - t.aiThinkMin)) * (rivalChain ? fastThinkK : thinkK));
        if (!mine()) { st.aborted = true; return; }
        let line = QDAI.chooseMove(st.board, 1, rival.ai, Math.random);
        thinking(null);
        if (!st.board.isFree(line)) {
          LOG.add('IA: scelta una linea non libera (' + line + '), ne prendo un\'altra', true);
          const av = st.board.available();
          if (!av.length) return finish();
          line = av[Math.floor(Math.random() * av.length)];
        }
        const closed = await doMove(line, 1);
        if (st.aborted) return;
        if (closed === null) continue;          // mossa rifiutata: riprova
        if (cfg.showRivalLastMove) renderer.model.highlight.push(line);
        rivalChain = closed.length > 0;
        if (closed.length) {
          // niente avviso "ha chiuso un quadratino": lo dicono già il suono e le stanghette del punteggio
        }
        if (st.board.isOver()) return finish();
        if (closed.length === 0) {
          st.turn = 0;
          st.turnCaptures = 0;
          st.bonusGiven = false;
        }
        updateHud();
      }
    }

    function finish() {
      st.over = true;
      thinking(null);
      clockStop();
      const s = st.board.score;
      const result = st.timeout
        ? { win: false, draw: false, timeout: true, score: s.slice(), erasers: st.erasers }
        : { win: s[0] > s[1], draw: s[0] === s[1], score: s.slice(), erasers: st.erasers };
      QDAudio.play(result.win ? 'vittoria' : 'sconfitta');
      if (hud.turn) hud.turn(null);
      hud.setErasers(st.erasers, tools[playerTool].erasable, false);
      setTimeout(() => { if (mine()) opts.onEnd(result); }, 900);
    }

    // ------------------------------------------------------------- gomma
    function erase() {
      if (!mine() || !canErase()) return;
      let i = st.history.length - 1;
      while (i >= 0 && st.history[i].player !== 0) i--;
      if (i < 0) return;
      const removed = st.history.slice(i);
      st.history = st.history.slice(0, i);
      removed.forEach(h => st.ghosts.push({ line: h.line, player: h.player }));
      const b = makeBoard();
      st.history.forEach(h => b.play(h.line, h.player));
      st.board = b;
      st.erasers--;
      st.turn = 0;
      st.turnCaptures = 0;
      st.bonusGiven = false;
      syncModel();
      QDAudio.play('gomma');
      hud.toast(T('erasedLeft', { n: st.erasers, g: st.erasers === 1 ? T('eraserOne') : T('eraserMany') }));
      opts.onErasers && opts.onErasers(st.erasers);
      renderer.draw();
      LOG.add('gomma: cancellate ' + removed.length + ' mosse (' + removed.map(h => (h.player ? 'R' : 'T') + h.line).join(' ') + ')');
      verify('la gomma');
      updateHud();
    }

    // ------------------------------------------------------------- input
    // La linea scelta deve stare vicino al mouse: se no, la conversione schermo -> foglio è sbagliata
    let farReported = false;
    function checkNear(l, e, what) {
      if (l < 0 || farReported) return;
      const c = renderer.lineCenterClient(l);
      const o = renderer.toClient(0, 0), o1 = renderer.toClient(1, 0);
      const cellPx = renderer.cellSizePx() * (o1.x - o.x);
      const d = Math.hypot(c.x - e.clientX, c.y - e.clientY);
      if (d > cellPx * 1.5) {
        farReported = true;
        const r = canvas.getBoundingClientRect();
        LOG.add(what.toUpperCase() + ' LONTANA DAL MOUSE: mouse ' + Math.round(e.clientX) + ',' + Math.round(e.clientY) +
          ' linea ' + l + ' disegnata a ' + Math.round(c.x) + ',' + Math.round(c.y) + ' (' + (d / cellPx).toFixed(1) + ' quadretti)' +
          ' | canvas ' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) +
          ' | scroll ' + Math.round(scrollX) + ',' + Math.round(scrollY) + ' dpr ' + devicePixelRatio +
          ' | ' + JSON.stringify(renderer.debugInfo()), true);
      }
    }
    let down = null;
    // Comandi scelti nel menu: sul telefono 'swipe' (trascina lungo il lato, va bene anche toccare due volte),
    // 'preview' (tocca e conferma) o 'tap' (un tocco traccia subito); col mouse anteprima al passaggio sì/no
    const controls = () => (opts.controls ? opts.controls() : null) || { touch: 'preview', hover: true };
    const touchLike = e => e.pointerType === 'touch' || e.pointerType === 'pen';
    const myTurnFree = () => !st.busy && !st.over && st.turn === 0;
    function setPreview(l) {
      const cur = renderer.model.hover ? renderer.model.hover.line : -1;
      if (l === cur) return;
      renderer.model.hover = l >= 0 ? { line: l, player: 0 } : null;
      renderer.drawOverlay();
    }
    function onMove(e) {
      if (!mine() || renderer.freeMode) return;
      if (touchLike(e)) {
        // strisciata: la riga segue il dito, si traccia quando lo alzi
        if (!down || controls().touch !== 'swipe' || !myTurnFree()) return;
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 12) return;
        const a = renderer.toImage(down.x, down.y), b = renderer.toImage(e.clientX, e.clientY);
        down.drag = renderer.lineFromDrag(a.x, a.y, b.x, b.y);
        st.preview = -1;
        setPreview(down.drag);
        return;
      }
      if (!myTurnFree()) return;
      if (!controls().hover) { if (renderer.model.hover) setPreview(-1); return; }
      const p = renderer.toImage(e.clientX, e.clientY);
      const l = renderer.lineAt(p.x, p.y);
      checkNear(l, e, 'anteprima');
      canvas.style.cursor = l >= 0 ? 'pointer' : 'default';
      setPreview(l);
    }
    function onDown(e) { down = renderer.freeMode ? null : { x: e.clientX, y: e.clientY, drag: -1 }; }
    function onCancel() { if (down && down.drag >= 0) setPreview(-1); down = null; }
    function onUp(e) {
      if (!mine() || renderer.freeMode) return;
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), start = down;
      down = null;
      const mode = controls().touch;
      if (moved > 12) {
        if (!touchLike(e) || mode !== 'swipe') return;
        QDAudio.unlock();
        if (!myTurnFree()) { setPreview(-1); return; }
        const a = renderer.toImage(start.x, start.y), b = renderer.toImage(e.clientX, e.clientY);
        const l = renderer.lineFromDrag(a.x, a.y, b.x, b.y);
        LOG.add('strisciata da ' + Math.round(a.x) + ',' + Math.round(a.y) + ' a ' + Math.round(b.x) + ',' + Math.round(b.y) + ' -> linea ' + l);
        st.preview = -1;
        if (l < 0) { setPreview(-1); return; }
        doMove(l, 0, renderer.dragIsReverse(l, a.x, a.y, b.x, b.y)).then(c => { if (c !== null) afterMove(c); });
        return;
      }
      QDAudio.unlock();
      if (!myTurnFree()) return;
      const p = renderer.toImage(e.clientX, e.clientY);
      const near = renderer.lineNear(p.x, p.y), l = near.best;
      checkNear(l, e, 'clic');
      LOG.add('clic ' + (e.pointerType || '') + ' schermo ' + Math.round(e.clientX) + ',' + Math.round(e.clientY) +
        ' foglio ' + Math.round(p.x) + ',' + Math.round(p.y) + ' -> linea ' + l + (l >= 0 ? ' (stato ' + st.board.drawn[l] + ')' : ''));
      if (l < 0) {
        if (st.preview >= 0) { st.preview = -1; setPreview(-1); }
        return;
      }
      if (touchLike(e) && st.preview !== l) {
        // tocco diretto: traccia subito, a meno che il tocco cada a metà tra due linee
        const sure = near.second < 0 || near.d2 - near.d1 > near.cell * 0.12;
        if (mode !== 'tap' || !sure) {
          // primo tocco = anteprima, secondo tocco sulla stessa linea = conferma
          st.preview = l;
          setPreview(l);
          if (tut.on && !tut.tapTip && !tut.moved) { tut.tapTip = true; hud.toast(T(mode === 'swipe' ? 'tutTapAgainSwipe' : 'tutTapAgain'), 3200); }
          return;
        }
      }
      doMove(l, 0).then(c => { if (c !== null) afterMove(c); });
    }

    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);

    // Chi comincia: a sorte (nella primissima partita comincia sempre il giocatore)
    st.turn = opts.firstTurn === 0 || opts.firstTurn === 1 ? opts.firstTurn : (Math.random() < 0.5 ? 0 : 1);
    hud.toast(st.turn === 0 ? T('youStart') : T('rivalStarts', { name: rival.name }));
    updateHud();
    if (st.turn === 1) rivalTurn();

    return {
      erase,
      players,
      verify,
      destroy() {
        LOG.add('chiusa la partita ' + me.id);
        if (tut.timer) clearInterval(tut.timer);
        if (hud.guide) hud.guide(null);
        clockStop();
        thinking(null);
        st.aborted = true;
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onCancel);
      },
      id: me.id,
      // per i test automatici
      _state: st,
      _play(line) { if (!st.busy && st.turn === 0 && !st.over) return doMove(line, 0).then(c => { if (c !== null) afterMove(c); }); }
    };
  }

  root.QDGame = { start };
})(window);
