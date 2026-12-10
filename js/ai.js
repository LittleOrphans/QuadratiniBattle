/*
 * Quadratini - IA dei compagni di classe.
 *
 * Ogni compagno ha un "profilo" (vedi config.js) con questi parametri:
 *   mistake        probabilità di fare una mossa del tutto a caso
 *   greed          probabilità di prendere un quadratino quando può
 *   safety         probabilità di evitare di tracciare il terzo lato
 *   smartSacrifice quando deve regalare, sceglie la catena più corta
 *   handout        sulle catene da 2 regala in modo da non permettere il doppio scambio
 *   doubleDeal     usa il "doppio scambio": cede gli ultimi 2 di una catena per tenere il controllo
 *   rollouts       nel finale di partita simula le varianti per scegliere la mossa migliore
 */
(function (root) {
  'use strict';
  const Logic = root.QDLogic || (typeof require !== 'undefined' ? require('./logic.js') : null);
  const { giveaway } = Logic;

  function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }

  /** Cerca la mossa di "doppio scambio" (lascia 2 quadratini con una sola linea). */
  function doubleDealLine(board, me) {
    const caps = board.capturingLines();
    if (caps.length !== 1) return -1;
    // Quanti box prenderei catturando tutto?
    const sim = board.clone();
    const total = sim.captureAll(me);
    if (total !== 2) return -1;
    // Dopo aver preso tutto, ho ancora mosse sicure? Allora non serve.
    if (sim.isOver() || sim.safeLines().length > 0) return -1;
    // Il costo minimo di ciò che dovrei aprire dopo
    let minGive = Infinity;
    for (const l of sim.available()) {
      const gv = giveaway(sim, l, me);
      if (gv < minGive) minGive = gv;
    }
    if (minGive <= 2) return -1; // conviene prendere tutto e aprire la catena corta

    // Struttura a "domino": box A (3 lati) - linea condivisa - box B (2 lati)
    const shared = caps[0];
    const boxesA = board.g.lineBoxes[shared];
    if (boxesA.length !== 2) return -1;
    let A = -1, B = -1;
    for (const b of boxesA) {
      if (board.sides[b] === 3) A = b; else if (board.sides[b] === 2) B = b;
    }
    if (A < 0 || B < 0) return -1;
    const bl = board.g.boxLines[B];
    let other = -1;
    for (const l of bl) if (board.drawn[l] === 0 && l !== shared) other = l;
    if (other < 0) return -1;
    // La linea `other` non deve regalare altro oltre ai due box
    for (const nb of board.g.lineBoxes[other]) {
      if (nb !== B && board.sides[nb] >= 2) return -1;
    }
    // Verifica: dopo `other`, l'avversario prende esattamente 2 box
    const test = board.clone();
    if (test.play(other, me).length !== 0) return -1;
    if (test.clone().captureAll(1 - me) !== 2) return -1;
    return other;
  }

  /** Mossa "di base" (senza rollout). */
  function basicMove(board, me, p, rng) {
    const avail = board.available();
    if (avail.length === 0) return -1;
    if (rng() < p.mistake) return pick(avail, rng);

    const caps = board.capturingLines();
    if (caps.length > 0) {
      if (p.doubleDeal) {
        const dd = doubleDealLine(board, me);
        if (dd >= 0) return dd;
      }
      if (rng() < p.greed) return pick(caps, rng);
    }

    const safe = board.safeLines();
    if (safe.length > 0 && rng() < p.safety) return pick(safe, rng);

    if (p.smartSacrifice) return cheapestSacrifice(board, me, p, avail);
    return pick(avail, rng);
  }

  /** Tra le mosse che regalano, quella che regala meno. */
  function cheapestSacrifice(board, me, p, avail) {
    let best = [], bestGive = Infinity;
    for (const l of avail) {
      const gv = giveaway(board, l, me);
      if (gv < bestGive) { bestGive = gv; best = [l]; }
      else if (gv === bestGive) best.push(l);
    }
    if (p.handout && best.length > 1 && bestGive === 2) {
      // Preferisci la mossa che lascia 2 box catturabili separatamente
      let top = best[0], topCaps = -1;
      for (const l of best) {
        const b = board.clone();
        b.play(l, me);
        const n = b.capturingLines().length;
        if (n > topCaps) { topCaps = n; top = l; }
      }
      return top;
    }
    return best[0];
  }

  const ROLLOUT_POLICY = {
    mistake: 0, greed: 1, safety: 1, smartSacrifice: true, handout: true, doubleDeal: true
  };

  /** Gioca la partita fino alla fine con una politica forte; ritorna punti miei - suoi. */
  function rollout(board, toMove, me, rng) {
    const b = board.clone();
    let turn = toMove;
    let guard = 0;
    while (!b.isOver() && guard++ < 1000) {
      const l = basicMove(b, turn, ROLLOUT_POLICY, rng);
      const closed = b.play(l, turn);
      if (closed.length === 0) turn = 1 - turn;
    }
    return b.score[me] - b.score[1 - me];
  }

  function now() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  /** Scelta della mossa per un compagno. */
  function chooseMove(board, me, profile, rng) {
    rng = rng || Math.random;
    const p = profile;
    if (p.rollouts && rng() >= p.mistake) {
      const safe = board.safeLines();
      const caps = board.capturingLines();
      // Nel finale (poche mosse sicure) valuta le alternative simulando
      if (caps.length === 0 && safe.length > 0 && safe.length <= (p.rolloutThreshold || 8)) {
        const deadline = now() + (p.timeBudgetMs || 350);
        const n = p.rolloutsPerMove || 4;
        let best = safe[0], bestVal = -Infinity;
        for (const l of safe) {
          let sum = 0;
          for (let k = 0; k < n; k++) {
            const b = board.clone();
            b.play(l, me);
            sum += rollout(b, 1 - me, me, rng);
          }
          const v = sum / n;
          if (v > bestVal) { bestVal = v; best = l; }
          if (now() > deadline) break;
        }
        return best;
      }
    }
    return basicMove(board, me, p, rng);
  }

  const api = { chooseMove, doubleDealLine, basicMove };
  root.QDAI = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
