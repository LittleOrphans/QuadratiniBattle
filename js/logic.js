/*
 * Quadratini - logica di gioco pura (Dots and Boxes).
 * Nessuna dipendenza dalla grafica: usata dal gioco e dai test in Node.
 *
 * Griglia di cols x rows quadratini.
 * Linee orizzontali: (rows+1) * cols, id = r*cols + c
 * Linee verticali:   rows * (cols+1), id = H + r*(cols+1) + c
 *
 * Campi irregolari (a L, a C...): "mask" è un elenco di righe di testo,
 * 'X' = quadratino che fa parte del campo, '.' = fuori dal campo.
 * Le linee che non toccano nessun quadratino del campo non esistono.
 */
(function (root) {
  'use strict';

  const geomCache = {};

  function geometry(cols, rows, mask) {
    const key = cols + 'x' + rows + (mask ? ':' + mask.join('/') : '');
    if (geomCache[key]) return geomCache[key];
    const present = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        present[r * cols + c] = mask ? (mask[r] && mask[r][c] === 'X' ? 1 : 0) : 1;
      }
    }
    const H = (rows + 1) * cols;
    const V = rows * (cols + 1);
    const L = H + V;
    const nBoxes = cols * rows;
    const boxLines = new Array(nBoxes);
    const lineBoxes = new Array(L);
    for (let i = 0; i < L; i++) lineBoxes[i] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const b = r * cols + c;
        const top = r * cols + c;
        const bottom = (r + 1) * cols + c;
        const left = H + r * (cols + 1) + c;
        const right = H + r * (cols + 1) + c + 1;
        boxLines[b] = [top, bottom, left, right];
        if (!present[b]) continue;          // fuori dal campo: non conta per nessuna linea
        lineBoxes[top].push(b);
        lineBoxes[bottom].push(b);
        lineBoxes[left].push(b);
        lineBoxes[right].push(b);
      }
    }
    // Estremi di ogni linea in coordinate di griglia (punti)
    const lineEnds = new Array(L);
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c < cols; c++) {
        lineEnds[r * cols + c] = { x1: c, y1: r, x2: c + 1, y2: r, horizontal: true };
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= cols; c++) {
        lineEnds[H + r * (cols + 1) + c] = { x1: c, y1: r, x2: c, y2: r + 1, horizontal: false };
      }
    }
    let nPresent = 0;
    for (let b = 0; b < nBoxes; b++) nPresent += present[b];
    const g = { cols, rows, H, V, L, nBoxes, nPresent, present, boxLines, lineBoxes, lineEnds };
    geomCache[key] = g;
    return g;
  }

  class Board {
    constructor(cols, rows, mask) {
      this.g = geometry(cols, rows, mask);
      this.cols = cols;
      this.rows = rows;
      // 0 = libera, 1/2 = giocatore+1, 3 = bordo già tracciato, 4 = fuori dal campo
      this.drawn = new Int8Array(this.g.L);
      this.sides = new Int8Array(this.g.nBoxes);
      this.owner = new Int8Array(this.g.nBoxes).fill(-1);
      this.score = [0, 0];
      this.movesLeft = this.g.L;
      for (let i = 0; i < this.g.L; i++) {
        if (this.g.lineBoxes[i].length === 0) { this.drawn[i] = 4; this.movesLeft--; }
      }
    }

    clone() {
      const b = Object.create(Board.prototype);
      b.g = this.g;
      b.cols = this.cols;
      b.rows = this.rows;
      b.drawn = this.drawn.slice();
      b.sides = this.sides.slice();
      b.owner = this.owner.slice();
      b.score = this.score.slice();
      b.movesLeft = this.movesLeft;
      return b;
    }

    /**
     * Il perimetro del campo conta come già tracciato (è la cornice disegnata sul foglio).
     * Sono le linee che toccano un solo quadratino del campo: diventano "di nessuno"
     * (valore 3) e non danno punti. Vale anche per i campi a L o a C.
     */
    presetBorder() {
      for (let id = 0; id < this.g.L; id++) {
        if (this.drawn[id] !== 0 || this.g.lineBoxes[id].length !== 1) continue;
        this.drawn[id] = 3;
        this.movesLeft--;
        this.sides[this.g.lineBoxes[id][0]]++;
      }
      return this;
    }

    /** Il quadratino fa parte del campo? */
    isPresent(b) { return this.g.present[b] === 1; }

    isFree(id) { return this.drawn[id] === 0; }
    isOver() { return this.movesLeft === 0; }

    available() {
      const out = [];
      for (let i = 0; i < this.g.L; i++) if (this.drawn[i] === 0) out.push(i);
      return out;
    }

    /** Traccia una linea. Ritorna i quadratini chiusi (se >0 il giocatore rigioca). */
    play(id, player) {
      if (this.drawn[id] !== 0) throw new Error('Linea già tracciata: ' + id);
      this.drawn[id] = player + 1;
      this.movesLeft--;
      const closed = [];
      const boxes = this.g.lineBoxes[id];
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        this.sides[b]++;
        if (this.sides[b] === 4) {
          this.owner[b] = player;
          this.score[player]++;
          closed.push(b);
        }
      }
      return closed;
    }

    /** Linea libera rimasta in un quadratino (se ne ha una sola). */
    freeLineOfBox(b) {
      const ls = this.g.boxLines[b];
      for (let i = 0; i < 4; i++) if (this.drawn[ls[i]] === 0) return ls[i];
      return -1;
    }

    /** Linee che chiudono subito almeno un quadratino. */
    capturingLines() {
      const out = [];
      const seen = new Set();
      for (let b = 0; b < this.g.nBoxes; b++) {
        if (this.sides[b] === 3) {
          const l = this.freeLineOfBox(b);
          if (!seen.has(l)) { seen.add(l); out.push(l); }
        }
      }
      return out;
    }

    /** Linee che non regalano un quadratino (nessun box adiacente arriva a 3 lati). */
    safeLines() {
      const out = [];
      for (let i = 0; i < this.g.L; i++) {
        if (this.drawn[i] !== 0) continue;
        const boxes = this.g.lineBoxes[i];
        let ok = true;
        for (let k = 0; k < boxes.length; k++) {
          if (this.sides[boxes[k]] >= 2) { ok = false; break; }
        }
        if (ok) out.push(i);
      }
      return out;
    }

    /** Fa catturare greedy a `player` tutto il catturabile. Ritorna quanti box ha preso. */
    captureAll(player) {
      let taken = 0;
      for (;;) {
        const caps = this.capturingLines();
        if (caps.length === 0) break;
        taken += this.play(caps[0], player).length;
      }
      return taken;
    }
  }

  /** Quanti quadratini regala all'avversario tracciare `id` (simulazione). */
  function giveaway(board, id, me) {
    const b = board.clone();
    const closed = b.play(id, me).length;
    if (closed > 0) return -closed; // in realtà cattura
    return b.captureAll(1 - me);
  }

  const api = { Board, geometry, giveaway };
  root.QDLogic = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
