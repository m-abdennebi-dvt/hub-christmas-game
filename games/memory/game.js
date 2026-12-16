/* « Memory de Noël » : 18 cartes, 9 paires à retrouver le plus vite possible. */
(function () {
  'use strict';

  const sdk = window.HubSDK; // facultatif : sons, vibrations et sauvegarde du hub
  const SYMBOLS = ['🦌', '🎄', '🎅', '⛄', '🔔', '🎁', '🍪', '🧦', '⭐', '🕯️', '❄️', '🍬'];
  const PAIRS = 9;
  const FLIP_BACK_MS = 850;

  const $ = (id) => document.getElementById(id);
  const board = $('board');
  const popup = $('popup');
  const timeEl = $('time');
  const movesEl = $('moves');
  const pairsEl = $('pairs');
  const hint = $('hint');

  let first = null;
  let locked = false;
  let moves = 0;
  let found = 0;
  let startedAt = 0;
  let timer = null;
  let popupClosedAt = 0;

  const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const formatTime = (ms) => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  /* ---------- Nouvelle partie ---------- */
  function newGame() {
    clearInterval(timer);
    timer = null;
    first = null;
    locked = false;
    moves = 0;
    found = 0;
    startedAt = 0;
    const symbols = shuffle(SYMBOLS).slice(0, PAIRS);
    const deck = shuffle([...symbols, ...symbols]);
    board.innerHTML = deck.map((s, i) => `
      <div class="card" data-symbol="${s}" data-index="${i}">
        <div class="card-inner">
          <div class="face back"></div>
          <div class="face front">${s}</div>
        </div>
      </div>`).join('');
    hint.textContent = '👆 Retourne deux cartes identiques !';
    updateStats();
  }

  function updateStats() {
    timeEl.textContent = formatTime(startedAt ? Date.now() - startedAt : 0);
    movesEl.textContent = moves;
    pairsEl.textContent = `${found}/${PAIRS}`;
  }

  /* ---------- Retourner une carte ---------- */
  function flip(card) {
    if (locked || card === first || card.classList.contains('found') || card.classList.contains('flipped')) return;
    if (!startedAt) {
      startedAt = Date.now();
      timer = setInterval(updateStats, 250);
    }
    card.classList.add('flipped');
    sdk?.sound(520, 0.06, { type: 'square', volume: 0.04 });

    if (!first) {
      first = card;
      return;
    }

    moves++;
    const second = card;
    if (first.dataset.symbol === second.dataset.symbol) {
      [first, second].forEach((c) => { c.classList.remove('flipped'); c.classList.add('found'); });
      found++;
      first = null;
      sdk?.melody([[660, 0.08], [880, 0.14]]);
      sdk?.vibrate(40);
      hint.textContent = found < PAIRS ? `Bien joué ! Encore ${PAIRS - found} paire${PAIRS - found > 1 ? 's' : ''}` : 'Bravo !';
      updateStats();
      if (found === PAIRS) setTimeout(win, 600);
    } else {
      locked = true;
      const a = first;
      first = null;
      setTimeout(() => { a.classList.add('wrong'); second.classList.add('wrong'); }, 350);
      sdk?.sound(200, 0.15, { type: 'triangle', volume: 0.08 });
      setTimeout(() => {
        a.classList.remove('flipped', 'wrong');
        second.classList.remove('flipped', 'wrong');
        locked = false;
      }, FLIP_BACK_MS);
      updateStats();
    }
  }

  /* ---------- Victoire ---------- */
  function win() {
    clearInterval(timer);
    const elapsed = Date.now() - startedAt;
    updateStats();

    const best = sdk ? sdk.load('best', null) : JSON.parse(localStorage.getItem('memory.best') || 'null');
    const isRecord = !best || elapsed < best.time;
    if (isRecord) {
      const record = { time: elapsed, moves };
      if (sdk) sdk.save('best', record); else localStorage.setItem('memory.best', JSON.stringify(record));
    }

    $('pop-tag').textContent = isRecord ? 'Nouveau record !' : 'Bravo !';
    $('pop-title').textContent = 'Toutes les paires !';
    $('pop-stats').textContent = `⏱ ${formatTime(elapsed)}  ·  🔄 ${moves} coups`;
    $('pop-best').textContent = isRecord
      ? (best ? `Ancien record : ${formatTime(best.time)}` : 'Premier record enregistré')
      : `Record à battre : ${formatTime(best.time)} (${best.moves} coups)`;
    popup.hidden = false;
    hint.textContent = 'Touche pour rejouer !';

    confetti(isRecord ? 80 : 40);
    sdk?.melody([[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.4]]);
    sdk?.vibrate([80, 60, 80, 60, 200]);
  }

  function confetti(amount) {
    const box = $('celebration');
    const pieces = ['❄️', '⭐', '🎁', '✨', '🎄', '🍬'];
    for (let i = 0; i < amount; i++) {
      const el = document.createElement('span');
      el.className = 'confetto';
      el.textContent = pieces[i % pieces.length];
      el.style.left = Math.random() * 100 + 'vw';
      el.style.animationDuration = 2 + Math.random() * 2 + 's';
      el.style.animationDelay = Math.random() * 0.6 + 's';
      el.style.fontSize = 16 + Math.random() * 22 + 'px';
      box.appendChild(el);
      setTimeout(() => el.remove(), 5000);
    }
  }

  /* ---------- Touchers ---------- */
  board.addEventListener('click', (e) => {
    if (Date.now() - popupClosedAt < 400) return;
    const card = e.target.closest('.card');
    if (card) flip(card);
  });
  popup.addEventListener('click', () => {
    popup.hidden = true;
    popupClosedAt = Date.now();
    newGame();
  });

  newGame();
})();
