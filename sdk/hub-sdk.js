/*
 * SDK facultatif du Hub de Noël.
 * Un jeu n'en a PAS besoin pour apparaître dans le hub. Il peut l'inclure pour
 * profiter de petits outils communs :
 *
 *   <script src="../../sdk/hub-sdk.js"></script>
 *
 *   HubSDK.inHub          true si le jeu est lancé depuis le hub
 *   HubSDK.exit()         revient au menu du hub (ne fait rien hors du hub)
 *   HubSDK.sound(f, d)    joue une note (fréquence en Hz, durée en s), coupée si son désactivé
 *   HubSDK.melody(notes)  joue [[fréquence, durée], ...]
 *   HubSDK.vibrate(p)     vibration (ms ou motif), coupée si son désactivé
 *   HubSDK.save(k, v)     enregistre une valeur sur le téléphone, rangée au nom du jeu
 *   HubSDK.load(k, def)   relit une valeur (def si absente)
 *   HubSDK.muted          true si le son est coupé dans le hub
 */
(function () {
  'use strict';

  const inHub = window.parent !== window;
  const gameId = (location.pathname.match(/games\/([^/]+)\//) || [])[1] || 'jeu';
  const isMuted = () => localStorage.getItem('hub.muted') === '1';

  let ctx = null;
  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function sound(freq, duration = 0.15, { type = 'triangle', volume = 0.15, delay = 0 } = {}) {
    if (isMuted()) return;
    const ac = audio();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  window.HubSDK = {
    inHub,
    gameId,
    get muted() { return isMuted(); },
    exit() { if (inHub) window.parent.postMessage({ type: 'hub:exit' }, location.origin); },
    sound,
    melody(notes, options) {
      let t = 0;
      for (const [freq, dur] of notes) {
        if (freq) sound(freq, dur * 0.95, { ...options, delay: t });
        t += dur;
      }
    },
    vibrate(pattern) { if (!isMuted() && navigator.vibrate) navigator.vibrate(pattern); },
    save(key, value) { localStorage.setItem(`game.${gameId}.${key}`, JSON.stringify(value)); },
    load(key, fallback = null) {
      try {
        const raw = localStorage.getItem(`game.${gameId}.${key}`);
        return raw === null ? fallback : JSON.parse(raw);
      } catch { return fallback; }
    },
  };
})();
