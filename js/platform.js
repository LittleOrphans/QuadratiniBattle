/*
 * Quadratini - integrazione con Poki (SDK HTML5 v2).
 * Se il gioco non gira su Poki (doppio clic da PC, altro sito, SDK bloccato da un adblock)
 * tutte le funzioni qui sotto non fanno nulla: il gioco funziona uguale, senza pubblicità.
 * Documentazione: https://sdk.poki.com/html5
 * La vecchia integrazione con CrazyGames è in tools/piattaforme/platform-crazygames.js.
 */
(function (root) {
  'use strict';

  const SDK_URL = 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js';
  const log = (m, bad) => { if (root.QDLog) root.QDLog.add('poki: ' + m, bad); };

  let sdk = null;
  let env = 'nessuno';           // 'poki' | 'nessuno'
  let playing = false;
  let adRunning = false;
  const muteListeners = [];
  const tellMute = () => muteListeners.forEach(f => { try { f(adRunning); } catch (e) { /* ignora */ } });

  // Salvataggi nel browser. In navigazione in incognito (o con i cookie bloccati) localStorage può
  // non funzionare: allora si tiene tutto in memoria finché la pagina resta aperta.
  const mem = {};
  let storageOk = true;
  try { const k = '__qd_test'; localStorage.setItem(k, '1'); storageOk = localStorage.getItem(k) === '1'; localStorage.removeItem(k); } catch (e) { storageOk = false; }
  const storage = {
    getItem(k) {
      if (storageOk) { try { return localStorage.getItem(k); } catch (e) { /* passa alla memoria */ } }
      return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null;
    },
    setItem(k, v) {
      mem[k] = String(v);
      if (storageOk) { try { localStorage.setItem(k, v); } catch (e) { log('salvataggio fallito: ' + e.message, true); } }
    },
    /** false = i progressi non resteranno dopo aver chiuso la pagina */
    get persistent() { return storageOk; }
  };

  function loadScript() {
    return new Promise(resolve => {
      if (location.protocol === 'file:') return resolve(false);   // aperto con doppio clic
      if (root.PokiSDK) return resolve(true);
      const s = document.createElement('script');
      s.src = SDK_URL;
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
      setTimeout(() => resolve(false), 3000);   // SDK irraggiungibile: si gioca senza
    });
  }

  const ready = (async () => {
    try {
      if (!(await loadScript()) || !root.PokiSDK) { log('SDK non caricato: si gioca senza'); return; }
      try { await Promise.race([root.PokiSDK.init(), new Promise((_, rej) => setTimeout(() => rej(new Error('init troppo lento')), 5000))]); }
      catch (e) { log('init non riuscito (' + (e && e.message || e) + '): si continua lo stesso'); }
      sdk = root.PokiSDK;
      env = 'poki';
      log('attivo');
    } catch (e) {
      log('non disponibile: ' + (e && e.message || e));
      sdk = null;
    }
  })();

  function call(fn) { if (sdk) { try { fn(sdk); } catch (e) { log(e.message); } } }

  // Pubblicità: si ferma il gioco, si spegne l'audio, poi si riprende
  function commercial() {
    return new Promise(resolve => {
      if (!sdk || adRunning) return resolve(false);
      if (playing) { playing = false; call(s => s.gameplayStop()); }
      let started = false;
      try {
        sdk.commercialBreak(() => { started = true; adRunning = true; tellMute(); })
          .then(() => { adRunning = false; tellMute(); resolve(started); })
          .catch(() => { adRunning = false; tellMute(); resolve(false); });
      } catch (e) { adRunning = false; resolve(false); }
    });
  }
  function rewarded() {
    return new Promise(resolve => {
      if (!sdk || adRunning) return resolve(false);
      if (playing) { playing = false; call(s => s.gameplayStop()); }
      try {
        sdk.rewardedBreak({ size: 'small', onStart: () => { adRunning = true; tellMute(); } })
          .then(ok => { adRunning = false; tellMute(); resolve(!!ok); })
          .catch(() => { adRunning = false; tellMute(); resolve(false); });
      } catch (e) { adRunning = false; resolve(false); }
    });
  }

  // Su Poki la pagina non deve scorrere con frecce e spazio (tranne mentre si scrive il nome)
  document.addEventListener('keydown', e => {
    const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
    if (!typing && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Spacebar'].includes(e.key)) e.preventDefault();
  });

  root.QDPlatform = {
    ready,
    storage,
    get env() { return env; },
    get active() { return !!sdk; },
    locale() { return null; },          // la lingua la prende il gioco dal browser
    async username() { return null; },  // Poki non ha account giocatore
    loaded() { call(s => s.gameLoadingFinished()); },
    gameplayStart() { if (!playing && !adRunning) { playing = true; call(s => s.gameplayStart()); } },
    gameplayStop() { if (playing) { playing = false; call(s => s.gameplayStop()); } },
    happytime() { /* non c'è su Poki */ },
    progress() { /* non c'è su Poki */ },
    sdkMuted() { return adRunning; },
    onMuteChange(f) { muteListeners.push(f); },
    adsAvailable() { return !!sdk; },
    /** pubblicità tra una partita e l'altra: decide Poki se e quando mostrarla */
    midgame: commercial,
    /** video scelto dal giocatore in cambio di un premio: true se l'ha visto tutto */
    rewarded
  };
})(window);
