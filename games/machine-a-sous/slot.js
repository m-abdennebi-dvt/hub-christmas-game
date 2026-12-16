/* Machine à sous de Noël : 3 rouleaux, une ligne gagnante (celle du milieu, entre les flèches). */
(function () {
  'use strict';

  const HOLLY = '<svg viewBox="0 0 100 100" aria-label="houx">' +
    '<path d="M50 52 C38 30 20 38 6 30 C14 42 8 50 16 58 C10 64 14 72 24 70 C30 78 40 70 50 52Z" fill="#1e8a3e" stroke="#0f5a26" stroke-width="3"/>' +
    '<path d="M50 52 C62 30 80 38 94 30 C86 42 92 50 84 58 C90 64 86 72 76 70 C70 78 60 70 50 52Z" fill="#27a34b" stroke="#0f5a26" stroke-width="3"/>' +
    '<circle cx="42" cy="56" r="10" fill="#d7192a"/><circle cx="58" cy="56" r="10" fill="#d7192a"/><circle cx="50" cy="44" r="10" fill="#e8283a"/>' +
    '<circle cx="46" cy="40" r="3" fill="#fff" opacity=".7"/></svg>';

  /* Symboles, du plus fréquent au plus rare.
     weight = fréquence sur le rouleau, pays = gain (× la mise) pour trois identiques. */
  const SYMBOLS = [
    { id: 'flocon', html: '❄️', weight: 8, pays: 4 },
    { id: 'renne', html: '🦌', weight: 7, pays: 5 },
    { id: 'cadeau', html: '🎁', weight: 6, pays: 6 },
    { id: 'houx', html: HOLLY, weight: 5, pays: 8 },
    { id: 'cloche', html: '🔔', weight: 4, pays: 10 },
    { id: 'pere-noel', html: '🎅', weight: 3, pays: 15 },
    { id: '777', html: '<span class="sym-777">777</span>', weight: 2, pays: 25 },
    { id: 'jackpot', html: '<span class="sym-jackpot">JACKPOT</span>', weight: 1, pays: 50 },
  ];
  const PAIR_PAYS = 2;
  const BETS = [1, 2, 5, 10];
  const START_CREDITS = 100;
  const SPIN_ROWS = 24;                       // symboles qui défilent avant l'arrêt
  const REEL_DURATIONS = [1300, 1750, 2200];  // ms, les rouleaux s'arrêtent l'un après l'autre

  const $ = (id) => document.getElementById(id);
  const reels = [...document.querySelectorAll('.reel')];
  const cabinet = $('cabinet');
  const creditsEl = $('credits');
  const betEl = $('bet');
  const spinBtn = $('spin');
  const spinLabel = $('spin-label');
  const popup = $('result');

  const totalWeight = SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
  function randomSymbol() {
    let roll = Math.random() * totalWeight;
    for (const s of SYMBOLS) {
      roll -= s.weight;
      if (roll < 0) return s;
    }
    return SYMBOLS[0];
  }
  const symHtml = (s) => `<span class="sym">${s.html}</span>`;

  /* ---------- État sauvegardé dans le téléphone ---------- */
  let credits = parseInt(localStorage.getItem('slot.credits'), 10);
  if (!Number.isFinite(credits) || credits < 0) credits = START_CREDITS;
  let betIndex = Math.min(parseInt(localStorage.getItem('slot.bet'), 10) || 0, BETS.length - 1);
  let spinning = false;
  const visible = reels.map(() => [randomSymbol(), randomSymbol(), randomSymbol()]);

  function save() {
    localStorage.setItem('slot.credits', String(credits));
    localStorage.setItem('slot.bet', String(betIndex));
  }
  const bet = () => BETS[betIndex];

  function render() {
    creditsEl.textContent = credits;
    betEl.textContent = bet();
    $('bet-btn').disabled = spinning;
    spinLabel.textContent = credits === 0 && !spinning ? 'RECHARGER' : 'SPIN !';
    spinBtn.style.fontSize = credits === 0 && !spinning ? 'clamp(10px, 3.4dvh, 15px)' : '';
    spinBtn.disabled = spinning;
  }

  /* ---------- Dessin des rouleaux ---------- */
  const cellHeight = () => reels[0].clientHeight / 3;

  function fillStrip(strip, symbols) {
    strip.innerHTML = symbols.map((s) => `<div class="symbol">${s.html}</div>`).join('');
  }

  function drawStill() {
    reels.forEach((reel, i) => {
      const strip = reel.querySelector('.strip');
      strip.style.transition = 'none';
      strip.style.transform = 'translateY(0)';
      fillStrip(strip, visible[i]);
    });
  }

  /* La bande contient, de haut en bas : les symboles finaux, des symboles au hasard, puis ceux
     affichés actuellement. On part du bas et on glisse vers le haut : les symboles défilent vers le bas. */
  function spinReel(index, final, duration) {
    return new Promise((resolve) => {
      const reel = reels[index];
      const strip = reel.querySelector('.strip');
      const symbols = [...final, ...Array.from({ length: SPIN_ROWS }, randomSymbol), ...visible[index]];
      fillStrip(strip, symbols);

      strip.style.transition = 'none';
      strip.style.transform = `translateY(${-(symbols.length - 3) * cellHeight()}px)`;
      strip.getBoundingClientRect(); // applique la position de départ

      reel.classList.add('blur');
      strip.style.transition = `transform ${duration}ms cubic-bezier(.15,.7,.25,1.04)`;
      strip.style.transform = 'translateY(0)';

      const ticker = setInterval(() => Kit.tone(900 + index * 120, 0.03, { type: 'square', volume: 0.025 }), 90);
      setTimeout(() => reel.classList.remove('blur'), duration * 0.75);

      setTimeout(() => {
        clearInterval(ticker);
        visible[index] = final;
        fillStrip(strip, final);
        strip.style.transition = 'none';
        strip.style.transform = 'translateY(0)';
        Kit.tone(180, 0.12, { type: 'triangle', volume: 0.2 });
        Kit.vibrate(25);
        resolve();
      }, duration + 30);
    });
  }

  /* ---------- Résultat ---------- */
  function evaluate([a, b, c]) {
    if (a === b && b === c) return { win: bet() * a.pays, kind: 'three', symbol: a, cells: [0, 1, 2] };
    if (a === b) return { win: bet() * PAIR_PAYS, kind: 'pair', symbol: a, cells: [0, 1] };
    if (b === c) return { win: bet() * PAIR_PAYS, kind: 'pair', symbol: b, cells: [1, 2] };
    if (a === c) return { win: bet() * PAIR_PAYS, kind: 'pair', symbol: a, cells: [0, 2] };
    return { win: 0 };
  }

  function highlight(cells) {
    cells.forEach((i) => reels[i].querySelectorAll('.symbol')[1]?.classList.add('win'));
  }
  function clearHighlight() {
    document.querySelectorAll('.symbol.win').forEach((el) => el.classList.remove('win'));
    cabinet.classList.remove('winning');
  }

  const NOTE = { C4: 262, E4: 330, G4: 392, C5: 523, D5: 587, E5: 659, G5: 784, C6: 1047 };
  function playWin(big) {
    if (big) {
      // Air de « Vive le vent » (domaine public)
      Kit.melody([
        [NOTE.E5, .2], [NOTE.E5, .2], [NOTE.E5, .4],
        [NOTE.E5, .2], [NOTE.E5, .2], [NOTE.E5, .4],
        [NOTE.E5, .2], [NOTE.G5, .2], [NOTE.C5, .3], [NOTE.D5, .1], [NOTE.E5, .6],
      ], { tempo: 0.9 });
    } else {
      Kit.melody([[NOTE.C5, .1], [NOTE.E5, .1], [NOTE.G5, .1], [NOTE.C6, .25]]);
    }
  }
  const playLose = () => Kit.melody([[NOTE.G4, .15], [NOTE.E4, .15], [NOTE.C4, .3]], { volume: 0.1 });

  function confetti(amount) {
    const box = $('celebration');
    const pieces = ['❄️', '⭐', '🎁', '🎄', '✨', '🔔'];
    for (let i = 0; i < amount; i++) {
      const el = document.createElement('span');
      el.className = 'confetto';
      el.textContent = pieces[i % pieces.length];
      el.style.left = Math.random() * 100 + 'vw';
      el.style.animationDuration = 2 + Math.random() * 2 + 's';
      el.style.animationDelay = Math.random() * 0.8 + 's';
      el.style.fontSize = 18 + Math.random() * 22 + 'px';
      box.appendChild(el);
      setTimeout(() => el.remove(), 5000);
    }
  }

  function bumpCredits() {
    creditsEl.classList.remove('bump');
    void creditsEl.offsetWidth;
    creditsEl.classList.add('bump');
  }

  /* ---------- Pop-up ---------- */
  let popupTimer;
  function showPopup({ kind, title, symbols = [], amount = '' }, duration) {
    const card = $('result-card');
    card.className = `result-card ${kind}`;
    $('result-title').textContent = title;
    $('result-symbols').innerHTML = symbols.map(symHtml).join('');
    $('result-amount').textContent = amount;
    popup.hidden = false;
    clearTimeout(popupTimer);
    popupTimer = setTimeout(hidePopup, duration);
  }
  let popupClosedAt = 0;
  function hidePopup() {
    clearTimeout(popupTimer);
    popup.hidden = true;
  }
  // Le toucher qui ferme la pop-up ne doit pas relancer les rouleaux juste derrière
  popup.addEventListener('pointerdown', () => { hidePopup(); popupClosedAt = Date.now(); });

  /* ---------- Un tour ---------- */
  async function spin() {
    if (spinning || Date.now() - popupClosedAt < 400) return;
    hidePopup();

    if (credits === 0) {
      credits = START_CREDITS;
      save();
      render();
      bumpCredits();
      showPopup({ kind: 'win', title: 'Cadeau !', symbols: [SYMBOLS[5]], amount: `+${START_CREDITS} crédits` }, 2000);
      Kit.melody([[NOTE.G5, .1], [NOTE.C6, .2]]);
      return;
    }
    if (credits < bet()) {
      betIndex = BETS.findLastIndex((b) => b <= credits);
    }

    spinning = true;
    credits -= bet();
    save();
    clearHighlight();
    render();
    Kit.vibrate(15);

    const finals = reels.map(() => [randomSymbol(), randomSymbol(), randomSymbol()]);
    await Promise.all(finals.map((final, i) => spinReel(i, final, REEL_DURATIONS[i])));

    const line = finals.map((f) => f[1]);
    const result = evaluate(line);
    if (result.win > 0) {
      credits += result.win;
      highlight(result.cells);
      bumpCredits();
      if (result.kind === 'three') {
        const jackpot = result.symbol.pays >= 25;
        cabinet.classList.add('winning');
        showPopup({ kind: 'big', title: jackpot ? 'JACKPOT !' : 'GAGNÉ !', symbols: line, amount: `+${result.win}` }, 3500);
        confetti(jackpot ? 80 : 40);
        Kit.vibrate([80, 60, 80, 60, 200]);
        playWin(true);
      } else {
        showPopup({ kind: 'win', title: 'GAGNÉ !', symbols: [result.symbol, result.symbol], amount: `+${result.win}` }, 2000);
        confetti(12);
        Kit.vibrate(60);
        playWin(false);
      }
    } else {
      showPopup({
        kind: 'lose',
        title: 'Perdu…',
        symbols: line,
        amount: credits === 0 ? 'Plus de crédits : appuie sur RECHARGER' : 'Retente ta chance !',
      }, 1600);
      playLose();
    }

    spinning = false;
    save();
    render();
  }

  /* ---------- Interactions ---------- */
  spinBtn.addEventListener('click', spin);
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); spin(); }
  });
  // Mise : un toucher passe à la suivante (1 → 2 → 5 → 10 → 1), sans dépasser les crédits
  $('bet-btn').addEventListener('click', () => {
    if (spinning) return;
    do { betIndex = (betIndex + 1) % BETS.length; } while (betIndex > 0 && BETS[betIndex] > credits);
    Kit.click();
    save();
    render();
  });
  // Toucher les rouleaux lance aussi la partie : la plus grande cible de l'écran
  $('window').addEventListener('click', spin);

  const dialog = $('paytable');
  $('paytable-rows').innerHTML = [...SYMBOLS].reverse()
    .map((s) => `<tr><td class="syms">${symHtml(s).repeat(3)}</td><td class="mult">× ${s.pays}</td></tr>`).join('');
  $('show-paytable').addEventListener('click', () => { Kit.click(); dialog.showModal(); });
  $('close-paytable').addEventListener('click', () => dialog.close());

  window.addEventListener('resize', () => { if (!spinning) drawStill(); });

  Kit.wireTopbar();
  drawStill();
  render();
})();
