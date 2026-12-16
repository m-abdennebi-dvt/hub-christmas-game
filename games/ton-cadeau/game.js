/* « Ton cadeau de Noël ? » : le joueur touche un des 3 paquets, découvre son lot,
   puis les 2 autres s'ouvrent pour montrer « ce qu'il a raté ». */
(function () {
  'use strict';

  const sdk = window.HubSDK; // facultatif : sons et vibrations du hub
  const toLot = ([emoji, titre, message]) => ({ emoji, titre, message });
  const DROLES = window.LOTS_DROLES.map(toLot);
  const GROS = window.GROS_LOTS_RATES.map(toLot);
  const CHANCE_GROS_LOT = 0.05;  // 5 % de chances de vraiment gagner un gros lot
  const RECENT_MAX = 20;         // évite de retomber sur les mêmes lots trop souvent

  const $ = (id) => document.getElementById(id);
  const giftsEl = $('gifts');
  const cabinet = $('cabinet');
  const popup = $('popup');
  const hintText = $('hint-text');

  /* idle → choosing (ouverture) → prize (pop-up) → revealed (ce que tu as raté) → idle */
  let state = 'idle';
  let lastTouch = 0;
  const recent = [];

  /* ---------- Tirage ---------- */
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  function pickFresh(list, exclude) {
    const options = list.filter((l) => !exclude.includes(l) && !recent.includes(l));
    return pick(options.length ? options : list.filter((l) => !exclude.includes(l)));
  }
  function draw() {
    const mine = Math.random() < CHANCE_GROS_LOT ? pick(GROS) : pickFresh(DROLES, []);
    const missedFunny = pickFresh(DROLES, [mine]);
    const missedBig = pickFresh(GROS, [mine]);
    // les deux lots ratés sont répartis au hasard entre les deux autres paquets
    const missed = Math.random() < 0.5 ? [missedFunny, missedBig] : [missedBig, missedFunny];
    for (const l of [mine, missedFunny]) {
      recent.push(l);
      if (recent.length > RECENT_MAX) recent.shift();
    }
    return { mine, missed };
  }

  /* ---------- Dessin ---------- */
  const COLORS = ['red', 'green', 'gold'];
  function buildRound() {
    giftsEl.className = 'gifts round idle';
    giftsEl.innerHTML = COLORS.map((color, i) => `
      <div class="slot" data-index="${i}">
        <span class="tag"></span>
        <div class="tile">
          <div class="gift ${color}"><div class="box"></div><div class="lid"><span class="knot"></span></div></div>
          <div class="prize"><span class="prize-emoji"></span><span class="prize-title"></span></div>
        </div>
      </div>`).join('');
    hintText.textContent = 'Touche un cadeau !';
    cabinet.classList.remove('party');
    state = 'idle';
  }

  function fillPrize(slot, lot) {
    slot.querySelector('.prize-emoji').textContent = lot.emoji;
    slot.querySelector('.prize-title').textContent = lot.titre;
  }

  /* ---------- Sons ---------- */
  const N = { C4: 262, E4: 330, G4: 392, C5: 523, E5: 659, G5: 784, C6: 1047 };
  const fanfare = () => sdk?.melody([[N.C5, .1], [N.E5, .1], [N.G5, .1], [N.C6, .3]]);
  const bigFanfare = () => sdk?.melody([[N.G5, .12], [N.G5, .12], [N.G5, .12], [N.C6, .5]]);
  const sadTrombone = () => sdk?.melody([[N.G4, .2], [N.E4, .2], [N.C4, .5]], { type: 'sawtooth', volume: 0.06 });

  function confetti(amount, pieces = ['❄️', '⭐', '🎁', '✨', '🎄', '🍬']) {
    const box = $('celebration');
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

  /* ---------- Déroulé d'une manche ---------- */
  let round = null;

  function choose(index) {
    state = 'choosing';
    round = draw();
    giftsEl.classList.remove('idle');
    giftsEl.classList.add('chosen');
    hintText.textContent = 'Voyons voir…';

    const slots = [...giftsEl.querySelectorAll('.slot')];
    const slot = slots[index];
    slot.classList.add('picked');
    slot.querySelector('.tag').textContent = 'Ton cadeau';
    fillPrize(slot, round.mine);

    const gift = slot.querySelector('.gift');
    gift.classList.add('shake');
    sdk?.vibrate(30);
    sdk?.sound(300, 0.08, { type: 'square', volume: 0.05 });
    setTimeout(() => sdk?.sound(360, 0.08, { type: 'square', volume: 0.05 }), 180);

    setTimeout(() => {
      slot.classList.add('opened');
      sdk?.sound(880, 0.15);
      setTimeout(() => showPrize(round.mine), 650);
    }, 600);
  }

  function showPrize(lot) {
    state = 'prize';
    const isBig = GROS.includes(lot);
    const isCoal = lot.titre.includes('charbon');
    const card = $('card');
    card.className = 'card' + (isBig ? ' jackpot' : isCoal ? ' coal' : '');
    $('card-tag').textContent = isBig ? 'Incroyable !' : 'Ton cadeau';
    $('card-emoji').textContent = lot.emoji;
    $('card-title').textContent = lot.titre;
    $('card-message').textContent = isBig ? 'Le gros lot, pour de vrai ! Le Père Noël t\'adore.' : lot.message;
    popup.hidden = false;

    if (isBig) {
      cabinet.classList.add('party');
      confetti(90, ['💰', '⭐', '✨', '🎉', '🎁']);
      bigFanfare();
      sdk?.vibrate([80, 60, 80, 60, 200]);
    } else if (isCoal) {
      sadTrombone();
      sdk?.vibrate(120);
    } else {
      confetti(25);
      fanfare();
      sdk?.vibrate(50);
    }
  }

  function revealMissed() {
    popup.hidden = true;
    state = 'revealed';
    giftsEl.classList.add('revealed');
    hintText.textContent = 'Touche pour rejouer !';
    const others = [...giftsEl.querySelectorAll('.slot:not(.picked)')];
    others.forEach((slot, i) => {
      const lot = round.missed[i];
      slot.classList.add('missed');
      slot.querySelector('.tag').textContent = GROS.includes(lot) ? 'Raté… 😱' : 'Raté';
      fillPrize(slot, lot);
      setTimeout(() => {
        slot.classList.add('opened');
        sdk?.sound(GROS.includes(lot) ? 220 : 520, 0.2);
        if (GROS.includes(lot)) sdk?.vibrate([40, 40, 40]);
      }, 250 + i * 450);
    });
  }

  /* ---------- Touchers ---------- */
  // Un seul point d'entrée : selon l'étape, un toucher choisit, ferme la pop-up ou relance
  function onTouch(e) {
    const now = Date.now();
    if (now - lastTouch < 450) return; // évite qu'un même toucher enchaîne deux étapes
    if (state === 'idle') {
      const slot = e.target.closest('.slot');
      if (!slot) return; // il faut toucher un paquet
      lastTouch = now;
      choose(Number(slot.dataset.index));
    } else if (state === 'prize') {
      lastTouch = now;
      revealMissed();
    } else if (state === 'revealed') {
      lastTouch = now;
      sdk?.sound(660, 0.06, { type: 'square', volume: 0.05 });
      buildRound();
    }
  }
  document.addEventListener('click', onTouch);

  buildRound();
})();
