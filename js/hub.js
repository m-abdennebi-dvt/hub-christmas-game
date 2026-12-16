/* Le hub : lit games/registry.json (généré par tools/build.mjs), affiche une carte
   par jeu et ouvre le jeu choisi dans un cadre plein écran. */
(function () {
  'use strict';

  const gamesEl = document.getElementById('games');
  const player = document.getElementById('player');
  let frame = null;
  const note = document.getElementById('offline-note');
  let games = [];
  let updatePending = false;

  Hub.startSnow();
  Hub.wireTopbar();
  Hub.autoFullscreen();

  /* ---------- Menu ---------- */
  function card(game) {
    const btn = document.createElement('button');
    btn.className = 'game';
    btn.dataset.id = game.id;
    if (game.iconType === 'image') {
      const img = document.createElement('img');
      img.className = 'icon';
      img.src = game.icon;
      img.alt = '';
      btn.appendChild(img);
    } else {
      const span = document.createElement('span');
      span.className = 'emoji';
      span.textContent = game.icon;
      btn.appendChild(span);
    }
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = game.name;
    btn.appendChild(name);
    if (game.description) {
      const desc = document.createElement('span');
      desc.className = 'desc';
      desc.textContent = game.description;
      btn.appendChild(desc);
    }
    btn.addEventListener('click', () => { Hub.click(); location.hash = `#/jeu/${game.id}`; });
    return btn;
  }

  async function loadGames() {
    let registry = {};
    try {
      registry = await (await fetch('games/registry.json')).json();
    } catch (e) { /* registre absent : aucun jeu */ }
    games = registry.games || [];
    Attract.setup(registry.attract);
    gamesEl.replaceChildren(...games.map(card));
    if (!games.length) {
      gamesEl.innerHTML = '<p class="empty">Aucun jeu pour l\'instant. Ajoute un dossier dans games/ puis lance node tools/build.mjs.</p>';
    }
    route();
  }

  /* ---------- Ouvrir / fermer un jeu (#/jeu/<id>, le bouton Retour d'Android ferme le jeu) ---------- */
  function route() {
    const match = location.hash.match(/^#\/jeu\/([^/]+)$/);
    const game = match && games.find((g) => g.id === decodeURIComponent(match[1]));
    if (game) {
      if (frame?.dataset.id !== game.id) openFrame(game);
      player.hidden = false;
      document.title = game.name;
      frame.focus();
    } else {
      player.hidden = true;
      frame?.remove();
      frame = null;
      document.title = 'Hub de Noël';
      if (updatePending) location.reload();
    }
  }

  /* Un cadre neuf à chaque partie : changer le src d'un cadre existant ajouterait
     une étape à l'historique et le bouton Retour ne fermerait plus le jeu. */
  function openFrame(game) {
    frame?.remove();
    frame = document.createElement('iframe');
    frame.title = game.name;
    frame.allow = 'autoplay; fullscreen; screen-wake-lock';
    frame.src = game.url;
    frame.dataset.id = game.id;
    // les touchers dans le jeu comptent aussi comme de l'activité (le jeu est sur la même origine)
    frame.addEventListener('load', () => {
      try { Attract.watch(frame.contentWindow); } catch (e) { /* jeu sur une autre origine */ }
    });
    player.prepend(frame);
  }

  function closeGame() {
    Hub.click();
    if (history.length > 1 && location.hash) history.back();
    else location.hash = '';
  }

  window.addEventListener('hashchange', route);
  document.getElementById('home-btn').addEventListener('click', closeGame);
  // Un jeu qui utilise le SDK peut demander à revenir au menu
  window.addEventListener('message', (e) => {
    if (e.origin === location.origin && e.data?.type === 'hub:exit') closeGame();
  });

  /* ---------- Vidéo d'attente après un moment d'inactivité ---------- */
  const Attract = (() => {
    // ?attente=5 dans l'adresse pour tester avec 5 secondes
    const seconds = Number(new URLSearchParams(location.search).get('attente')) || 30;
    const DELAY = seconds * 1000;
    const box = document.getElementById('attract');
    const mediaBox = document.getElementById('attract-media');
    let media = null;
    let timer = null;
    let closedAt = 0;

    function show() {
      if (!media || !box.hidden) return;
      box.hidden = false;
      if (media.tagName === 'VIDEO') {
        media.currentTime = 0;
        media.play().catch(() => {});
      } else {
        media.src = media.dataset.src; // recharger le GIF le relance depuis le début
      }
    }
    function hide() {
      box.hidden = true;
      if (media?.tagName === 'VIDEO') media.pause();
      closedAt = Date.now();
    }
    function activity() {
      clearTimeout(timer);
      if (media) timer = setTimeout(show, DELAY);
    }
    function watch(win) {
      ['pointerdown', 'keydown', 'wheel'].forEach((type) =>
        win.addEventListener(type, activity, { capture: true, passive: true }));
    }

    // Le toucher qui ferme l'écran d'attente ne doit rien déclencher derrière
    box.addEventListener('pointerdown', (e) => { e.stopPropagation(); hide(); activity(); });
    window.addEventListener('click', (e) => {
      if (Date.now() - closedAt < 350) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); else activity(); });

    return {
      watch,
      setup(config) {
        if (!config?.src) return;
        if (config.type === 'video') {
          media = document.createElement('video');
          Object.assign(media, { src: config.src, muted: true, loop: true, playsInline: true, preload: 'auto' });
          media.setAttribute('muted', '');
          media.setAttribute('playsinline', '');
        } else {
          media = document.createElement('img');
          media.alt = '';
          media.dataset.src = config.src;
          media.src = config.src;
        }
        mediaBox.replaceChildren(media);
        watch(window);
        activity();
      },
    };
  })();

  /* ---------- Hors ligne ---------- */
  if ('serviceWorker' in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    Hub.registerServiceWorker('sw.js');
    navigator.serviceWorker.ready.then(() => { note.textContent = '✔ Prêt à jouer hors ligne'; });
    // Nouvelle version installée : on recharge le menu (jamais pendant une partie)
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data?.type !== 'updated' || !hadController) return;
      if (player.hidden) location.reload();
      else updatePending = true;
    });
  } else {
    note.textContent = 'Mode hors ligne non disponible sur ce navigateur';
  }

  loadGames();
})();
