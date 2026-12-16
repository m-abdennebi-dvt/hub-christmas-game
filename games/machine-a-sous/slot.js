/* Machine à sous de Noël : 3 rouleaux, une ligne gagnante (celle du milieu). */
(function () {
  'use strict';

  /* Symboles, du plus fréquent au plus rare.
     weight = fréquence sur le rouleau, pays = gain (× la mise) pour trois identiques. */
  const SYMBOLS = [
    { icon: '🍪', weight: 8, pays: 4 },
    { icon: '🦌', weight: 7, pays: 5 },
    { icon: '⛄', weight: 6, pays: 6 },
    { icon: '🎄', weight: 5, pays: 8 },
    { icon: '🔔', weight: 4, pays: 10 },
    { icon: '🎁', weight: 3, pays: 15 },
    { icon: '⭐', weight: 2, pays: 25 },
    { icon: '🎅', weight: 1, pays: 50 },
  ];
  const PAIR_PAYS = 2;
  const BETS = [1, 2, 5, 10];
  const START_CREDITS = 100;
  const SPIN_ROWS = 24;          // nombre de symboles qui défilent avant l'arrêt
  const REEL_DURATIONS = [1300, 1750, 2200]; // ms, les rouleaux s'arrêtent l'un après l'autre

  const $ = (id) => document.getElementById(id);
  const reels = [...document.querySelectorAll('.reel')];
  const creditsEl = $('credits');
  const betEl = $('bet');
  const messageEl = $('message');
  const spinBtn = $('spin');
  const lever = $('lever');
  const machine = $('machine');

  const totalWeight = SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
  function randomSymbol() {
    let roll = Math.random() * totalWeight;
    for (const s of SYMBOLS) {
      roll -= s.weight;
      if (roll < 0) return s;
    }
    return SYMBOLS[0];
  }

  /* ---------- État sauvegardé dans le téléphone ---------- */
  let credits = parseInt(localStorage.getItem('slot.credits'), 10);
  if (!Number.isFinite(credits) || credits < 0) credits = START_CREDITS;
  let betIndex = Math.min(parseInt(localStorage.getItem('slot.bet'), 10) || 0, BETS.length - 1);
  let spinning = false;
  // ce que chaque rouleau affiche (haut, milieu, bas)
  const visible = reels.map(() => [randomSymbol(), randomSymbol(), randomSymbol()]);

  function save() {
    localStorage.setItem('slot.credits', String(credits));
    localStorage.setItem('slot.bet', String(betIndex));
  }

  function bet() { return BETS[betIndex]; }

  function render() {
    creditsEl.textContent = credits;
    betEl.textContent = bet();
    $('bet-down').disabled = spinning || betIndex === 0;
    $('bet-up').disabled = spinning || betIndex === BETS.length - 1;
    if (credits === 0 && !spinning) {
      spinBtn.textContent = 'RECHARGER';
    } else {
      spinBtn.textContent = 'TOURNER';
    }
    spinBtn.disabled = spinning;
  }

  function setMessage(text, win = false) {
    messageEl.textContent = text;
    messageEl.classList.toggle('win', win);
  }

  /* ---------- Dessin des rouleaux ---------- */
  function cellHeight() {
    return reels[0].clientHeight / 3;
  }

  function fillStrip(strip, symbols) {
    strip.innerHTML = '';
    for (const s of symbols) {
      const el = document.createElement('div');
      el.className = 'symbol';
      el.textContent = s.icon;
      strip.appendChild(el);
    }
  }

  function drawStill() {
    reels.forEach((reel, i) => {
      const strip = reel.querySelector('.strip');
      strip.style.transition = 'none';
      strip.style.transform = 'translateY(0)';
      fillStrip(strip, visible[i]);
    });
  }

  /* Fait tourner un rouleau jusqu'aux 3 symboles "final". La bande contient, de haut en bas :
     les symboles finaux, des symboles au hasard, puis ceux affichés actuellement.
     On part du bas et on glisse vers le haut de la bande : les symboles défilent vers le bas. */
  function spinReel(index, final, duration) {
    return new Promise((resolve) => {
      const reel = reels[index];
      const strip = reel.querySelector('.strip');
      const filler = Array.from({ length: SPIN_ROWS }, randomSymbol);
      const symbols = [...final, ...filler, ...visible[index]];
      fillStrip(strip, symbols);

      const h = cellHeight();
      const startOffset = -(symbols.length - 3) * h;
      strip.style.transition = 'none';
      strip.style.transform = `translateY(${startOffset}px)`;
      strip.getBoundingClientRect(); // force le navigateur à appliquer la position de départ

      reel.classList.add('blur');
      strip.style.transition = `transform ${duration}ms cubic-bezier(.15,.7,.25,1.04)`;
      strip.style.transform = 'translateY(0)';

      // petits "tic" pendant que le rouleau tourne
      const ticker = setInterval(() => Hub.tone(900 + index * 120, 0.03, { type: 'square', volume: 0.025 }), 90);
      setTimeout(() => reel.classList.remove('blur'), duration * 0.75);

      setTimeout(() => {
        clearInterval(ticker);
        visible[index] = final;
        fillStrip(strip, final); // on ne garde que les 3 symboles visibles
        strip.style.transition = 'none';
        strip.style.transform = 'translateY(0)';
        Hub.tone(180, 0.12, { type: 'triangle', volume: 0.2 });
        Hub.vibrate(25);
        resolve();
      }, duration + 30);
    });
  }

  /* ---------- Résultat ---------- */
  function evaluate(line) {
    const [a, b, c] = line;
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
    machine.classList.remove('winning');
  }

  const NOTE = { C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, C6: 1047 };
  function playWin(big) {
    if (big) {
      // Air de « Vive le vent » (domaine public)
      Hub.melody([
        [NOTE.E5, .2], [NOTE.E5, .2], [NOTE.E5, .4],
        [NOTE.E5, .2], [NOTE.E5, .2], [NOTE.E5, .4],
        [NOTE.E5, .2], [NOTE.G5, .2], [NOTE.C5, .3], [NOTE.D5, .1], [NOTE.E5, .6],
      ], { tempo: 0.9 });
    } else {
      Hub.melody([[NOTE.C5, .1], [NOTE.E5, .1], [NOTE.G5, .1], [NOTE.C6, .25]]);
    }
  }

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

  /* ---------- Un tour ---------- */
  async function spin() {
    if (spinning) return;

    if (credits === 0) {
      credits = START_CREDITS;
      save();
      render();
      bumpCredits();
      setMessage('Le Père Noël te redonne 100 crédits 🎅');
      Hub.melody([[NOTE.G5, .1], [NOTE.C6, .2]]);
      return;
    }
    if (credits < bet()) {
      betIndex = BETS.findLastIndex((b) => b <= credits);
      render();
    }

    spinning = true;
    credits -= bet();
    save();
    clearHighlight();
    setMessage('Ça tourne… 🎶');
    render();
    pullLever();
    Hub.vibrate(15);

    const finals = reels.map(() => [randomSymbol(), randomSymbol(), randomSymbol()]);
    await Promise.all(finals.map((final, i) => spinReel(i, final, REEL_DURATIONS[i])));

    const line = finals.map((f) => f[1]);
    const result = evaluate(line);
    if (result.win > 0) {
      credits += result.win;
      highlight(result.cells);
      bumpCredits();
      const big = result.kind === 'three';
      if (big) {
        machine.classList.add('winning');
        const jackpot = result.symbol.pays >= 25;
        setMessage(`${jackpot ? 'JACKPOT ! ' : 'Bravo ! '}${result.symbol.icon.repeat(3)} +${result.win}`, true);
        confetti(jackpot ? 70 : 35);
        Hub.vibrate([80, 60, 80, 60, 200]);
      } else {
        setMessage(`Deux ${result.symbol.icon} : +${result.win}`, true);
        Hub.vibrate(60);
      }
      playWin(big);
    } else {
      setMessage(credits === 0 ? 'Plus de crédits… appuie sur RECHARGER' : 'Pas de chance, réessaie !');
    }

    spinning = false;
    save();
    render();
  }

  function pullLever() {
    lever.classList.add('pulled');
    setTimeout(() => lever.classList.remove('pulled'), 350);
  }

  /* ---------- Interactions ---------- */
  spinBtn.addEventListener('click', spin);
  lever.addEventListener('pointerdown', (e) => { e.preventDefault(); spin(); });
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); spin(); }
  });

  $('bet-down').addEventListener('click', () => {
    if (betIndex > 0) { betIndex--; Hub.click(); save(); render(); }
  });
  $('bet-up').addEventListener('click', () => {
    if (betIndex < BETS.length - 1) { betIndex++; Hub.click(); save(); render(); }
  });

  const dialog = $('paytable');
  $('paytable-rows').innerHTML = [...SYMBOLS].reverse()
    .map((s) => `<tr><td>${s.icon.repeat(3)}</td><td class="mult">× ${s.pays}</td></tr>`).join('');
  $('show-paytable').addEventListener('click', () => { Hub.click(); dialog.showModal(); });
  $('close-paytable').addEventListener('click', () => dialog.close());

  // Guirlande lumineuse du fronton
  const lights = $('lights-top');
  for (let i = 0; i < 12; i++) lights.appendChild(document.createElement('span'));

  window.addEventListener('resize', () => { if (!spinning) drawStill(); });

  Hub.startSnow(40);
  Hub.wireTopbar();
  Hub.registerServiceWorker('../../sw.js');
  Hub.autoFullscreen();
  drawStill();
  render();
})();
