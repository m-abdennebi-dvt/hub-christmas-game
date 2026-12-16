/* Petits outils de la machine à sous (sons, neige, message, vibration).
   Le jeu est autonome : il ne dépend d'aucun fichier du hub. */
(function () {
  'use strict';

  const Kit = {};
  const store = window.localStorage;

  /* ---------- Préférences (son) ---------- */
  Kit.isMuted = () => store.getItem('hub.muted') === '1';
  Kit.setMuted = (muted) => store.setItem('hub.muted', muted ? '1' : '0');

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

  Kit.tone = function (freq, duration, { type = 'sine', volume = 0.15, delay = 0 } = {}) {
    if (Kit.isMuted()) return;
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
  Kit.melody = function (notes, { type = 'triangle', volume = 0.14, tempo = 1 } = {}) {
    let t = 0;
    for (const [freq, dur] of notes) {
      if (freq) Kit.tone(freq, dur * tempo * 0.95, { type, volume, delay: t });
      t += dur * tempo;
    }
    return t;
  };

  Kit.click = () => Kit.tone(660, 0.06, { type: 'square', volume: 0.05 });

  Kit.vibrate = (pattern) => {
    if (!Kit.isMuted() && navigator.vibrate) navigator.vibrate(pattern);
  };

  /* ---------- Message temporaire ---------- */
  let toastTimer;
  Kit.toast = function (text) {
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

  /* ---------- Neige ---------- */
  Kit.startSnow = function (count = 70) {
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

  /* Boutons standards de la barre du haut (son, plein écran) */
  Kit.wireTopbar = function () {
    const muteBtn = document.querySelector('[data-action="mute"]');
    const renderMute = () => { if (muteBtn) muteBtn.textContent = Kit.isMuted() ? '🔇' : '🔊'; };
    renderMute();
    muteBtn?.addEventListener('click', () => {
      Kit.setMuted(!Kit.isMuted());
      renderMute();
      Kit.click();
    });
  };

  window.Kit = Kit;
})();
