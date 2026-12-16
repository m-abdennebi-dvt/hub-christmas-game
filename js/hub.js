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
    try {
      const res = await fetch('games/registry.json');
      games = (await res.json()).games || [];
    } catch (e) {
      games = [];
    }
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
