/* Outils du hub (la coquille). Les jeux ne dépendent pas de ce fichier. */
(function () {
  'use strict';

  const Hub = {};
  const store = window.localStorage;

  /* ---------- Préférences (son) ---------- */
  Hub.isMuted = () => store.getItem('hub.muted') === '1';
  Hub.setMuted = (muted) => store.setItem('hub.muted', muted ? '1' : '0');

  /* ---------- Sons synthétisés (aucun fichier audio, donc rien à télécharger) ---------- */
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

  Hub.tone = function (freq, duration, { type = 'sine', volume = 0.15, delay = 0 } = {}) {
    if (Hub.isMuted()) return;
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
  };

  /* Joue une suite de notes : [[fréquence, durée], ...] (fréquence 0 = silence) */
  Hub.melody = function (notes, { type = 'triangle', volume = 0.14, tempo = 1 } = {}) {
    let t = 0;
    for (const [freq, dur] of notes) {
      if (freq) Hub.tone(freq, dur * tempo * 0.95, { type, volume, delay: t });
      t += dur * tempo;
    }
    return t;
  };

  Hub.click = () => Hub.tone(660, 0.06, { type: 'square', volume: 0.05 });

  Hub.vibrate = (pattern) => {
    if (!Hub.isMuted() && navigator.vibrate) navigator.vibrate(pattern);
  };

  /* ---------- Message temporaire ---------- */
  let toastTimer;
  Hub.toast = function (text) {
    let el = document.querySelector('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  };

  /* ---------- Plein écran et écran toujours allumé ---------- */
  Hub.toggleFullscreen = function () {
    const doc = document;
    if (!doc.fullscreenElement) {
      (doc.documentElement.requestFullscreen || doc.documentElement.webkitRequestFullscreen)
        ?.call(doc.documentElement, { navigationUI: 'hide' })
        ?.catch?.(() => {});
    } else {
      (doc.exitFullscreen || doc.webkitExitFullscreen)?.call(doc);
    }
  };

  /* Installé depuis l'écran d'accueil, le jeu est déjà en plein écran (manifest).
     Ouvert dans un onglet Chrome, on passe en plein écran au premier toucher pour
     cacher la barre d'adresse (le navigateur exige un geste de l'utilisateur). */
  Hub.isInstalled = () =>
    matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

  Hub.autoFullscreen = function () {
    if (Hub.isInstalled()) return;
    const enter = () => {
      if (document.fullscreenElement) return;
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!req) return;
      Promise.resolve(req.call(el, { navigationUI: 'hide' }))
        .then(() => screen.orientation?.lock?.('landscape'))
        .catch(() => {});
    };
    document.addEventListener('pointerup', enter, { capture: true });
  };

  let wakeLock = null;
  async function keepAwake() {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') {
        wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch (e) { /* refusé ou non supporté : pas grave */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') keepAwake();
  });
  keepAwake();

  /* ---------- Neige ---------- */
  Hub.startSnow = function (count = 70) {
    const canvas = document.createElement('canvas');
    canvas.id = 'snow';
    document.body.prepend(canvas);
    const c = canvas.getContext('2d');
    let w, h, flakes;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function makeFlake(randomY) {
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -10,
        r: 1 + Math.random() * 3,
        speed: 0.4 + Math.random() * 1.2,
        drift: Math.random() * Math.PI * 2,
      };
    }
    resize();
    flakes = Array.from({ length: count }, () => makeFlake(true));
    window.addEventListener('resize', resize);

    function frame() {
      c.clearRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,.85)';
      for (const f of flakes) {
        f.y += f.speed;
        f.drift += 0.01;
        f.x += Math.sin(f.drift) * 0.4;
        if (f.y > h + 10) Object.assign(f, makeFlake(false));
        c.beginPath();
        c.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        c.fill();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };

  /* ---------- Mode hors ligne : enregistre le service worker ---------- */
  Hub.registerServiceWorker = function (swUrl) {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(swUrl, { updateViaCache: 'none' }).catch((err) => console.warn('Service worker :', err));
    });
  };

  /* Boutons standards de la barre du haut (son, plein écran) */
  Hub.wireTopbar = function () {
    const muteBtn = document.querySelector('[data-action="mute"]');
    const fsBtn = document.querySelector('[data-action="fullscreen"]');
    const renderMute = () => { if (muteBtn) muteBtn.textContent = Hub.isMuted() ? '🔇' : '🔊'; };
    renderMute();
    muteBtn?.addEventListener('click', () => {
      Hub.setMuted(!Hub.isMuted());
      renderMute();
      Hub.click();
    });
    fsBtn?.addEventListener('click', () => { Hub.click(); Hub.toggleFullscreen(); });
  };

  window.Hub = Hub;
})();
