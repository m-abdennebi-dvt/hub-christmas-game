(function () {
  'use strict';

  const LEVELS = 7;
  const HEIGHT = 600;
  const BASE_Y = 502;
  const STEP = 41;
  const DROP = 32;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const sdk = window.HubSDK;
  const $ = (id) => document.getElementById(id);
  const game = $('game');
  const scene = $('scene');
  const playfield = $('playfield');
  const movingTier = $('moving-tier');
  const result = $('result');
  const muteButton = $('mute');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let phase = 'ready';
  let worldWidth = 1333;
  let baseWidth = 360;
  let level = 0;
  let score = 0;
  let perfectCount = 0;
  let best = 0;
  let muted = true;
  let storageAvailable = true;
  let movingX = 0;
  let direction = 1;
  let landing = null;
  let lastTime = 0;
  let snowTime = 0;
  let popupTimer;
  let feedbackTimer;

  function storageError(error) {
    storageAvailable = false;
    muted = true;
    muteButton.disabled = true;
    $('storage-notice').hidden = false;
    console.warn('[Sapin Express] Sauvegarde ou réglages indisponibles.', error);
    renderMute();
  }

  try {
    const savedBest = Number(localStorage.getItem('sapin-express.best') ?? 0);
    if (Number.isSafeInteger(savedBest) && savedBest >= 0) best = savedBest;
    else console.warn('[Sapin Express] Record invalide ignoré.');
    muted = localStorage.getItem('hub.muted') === '1';
  } catch (error) {
    storageError(error);
  }

  function setPhase(next) {
    phase = next;
    game.dataset.phase = next;
  }

  function renderMute() {
    muteButton.textContent = muted ? '🔇' : '🔊';
    muteButton.setAttribute('aria-label', muted ? 'Activer le son' : 'Couper le son');
    muteButton.setAttribute('aria-pressed', String(muted));
  }

  function feedback(notes, vibration) {
    if (!storageAvailable) return;
    sdk?.melody(notes, { volume: .08 });
    sdk?.vibrate(vibration);
  }

  function renderScore() {
    $('level').textContent = `${level} / ${LEVELS}`;
    $('score').textContent = score.toLocaleString('fr-FR');
    $('best').textContent = best.toLocaleString('fr-FR');
  }

  const tierWidth = (index) => baseWidth * .84 ** index;
  const tierY = (index) => BASE_Y - STEP * index;

  function positionTier(element, x, y, width, angle = 0) {
    element.setAttribute('transform', `translate(${x} ${y}) rotate(${angle}) scale(${width / 300} 1) translate(-150 -75)`);
  }

  function makeTier(index) {
    const tier = document.createElementNS(SVG_NS, 'use');
    tier.setAttribute('href', '#tier-art');
    positionTier(tier, worldWidth / 2, tierY(index), tierWidth(index));
    return tier;
  }

  function renderTree() {
    $('stack').replaceChildren(...Array.from({ length: level + 1 }, (_, index) => makeTier(index)));
    $('preview').replaceChildren(...Array.from({ length: LEVELS }, (_, index) => makeTier(index + 1)));
    $('star').setAttribute('transform', `translate(${worldWidth / 2} ${tierY(LEVELS) - 88})`);
  }

  function renderTarget() {
    const width = tierWidth(level + 1);
    const tolerance = width * .32;
    const y = tierY(level + 1);
    $('landing-zone').setAttribute('x', worldWidth / 2 - tolerance);
    $('landing-zone').setAttribute('y', y - 80);
    $('landing-zone').setAttribute('width', tolerance * 2);
    $('landing-zone').setAttribute('height', 83);
    $('center-mark').setAttribute('d', `M${worldWidth / 2} ${y - 88}v15m-7-8 7 8 7-8`);
  }

  const snowflakes = Array.from({ length: 24 }, (_, index) => {
    const flake = document.createElementNS(SVG_NS, 'circle');
    flake.setAttribute('r', 1.2 + index % 3);
    flake.setAttribute('fill', '#f8fbff');
    flake.setAttribute('opacity', .2 + (index % 4) * .12);
    $('snow').appendChild(flake);
    return flake;
  });

  function resize() {
    worldWidth = HEIGHT * scene.clientWidth / scene.clientHeight;
    baseWidth = Math.min(360, worldWidth * .6);
    scene.setAttribute('viewBox', `0 0 ${worldWidth} ${HEIGHT}`);
    const center = worldWidth / 2;
    const chaletWidth = Math.min(205, worldWidth * .2);
    $('scenery').innerHTML = `
      <ellipse cx="${center}" cy="260" rx="${baseWidth * 1.1}" ry="260" fill="url(#moonlight)"/>
      <circle cx="${worldWidth * .81}" cy="123" r="29" fill="#fff1a8" opacity=".9"/>
      <circle cx="${worldWidth * .82}" cy="114" r="28" fill="#193c51"/>
      <path d="M0 446Q${worldWidth * .2} 345 ${center} 437T${worldWidth} 421V600H0Z" fill="#153f4d"/>
      ${[.025, .13, .28, .69, .86, .96].map((x, i) =>
        `<use href="#fir" x="${worldWidth * x - 45}" y="${300 + i % 3 * 28}" width="90" height="185" opacity=".7"/>`
      ).join('')}
      <use href="#chalet" x="${worldWidth * .17 - chaletWidth / 2}" y="350" width="${chaletWidth}" height="175"/>
      <use href="#chalet" x="${worldWidth * .83 - chaletWidth / 2}" y="350" width="${chaletWidth}" height="175"/>
      <path d="M0 525Q${worldWidth * .25} 478 ${center} 526T${worldWidth} 512V600H0Z" fill="#a9d4dc"/>
      <path d="M0 552Q${worldWidth * .3} 499 ${center} 551T${worldWidth} 539V600H0Z" fill="#dfedf0"/>
      <path d="M0 590Q${center} 548 ${worldWidth} 583V600H0Z" fill="#f8fbff"/>`;
    $('pedestal').innerHTML = `
      <ellipse cx="${center}" cy="536" rx="${baseWidth * .64}" ry="15" fill="#6c9dad" opacity=".4"/>
      <path d="M${center - 15} 465h30v65h-30z" fill="#855034"/>
      <path d="M${center - 6} 478h5v47" stroke="#b57c4a" stroke-width="4"/>
      <use href="#gift" x="${center - baseWidth * .59}" y="494" width="54" height="58"/>
      <use href="#gift" x="${center + baseWidth * .44}" y="501" width="44" height="48"/>`;
    renderTree();
    renderTarget();
    if (phase === 'moving') {
      const margin = (tierWidth(level + 1) / 2 + 20) / worldWidth;
      movingX = Math.max(margin, Math.min(1 - margin, movingX));
    }
    renderMoving();
    renderSnow();
  }

  function renderSnow() {
    snowflakes.forEach((flake, index) => {
      flake.setAttribute('cx', ((index * .618 + Math.sin(snowTime * .3 + index) * .008) % 1 + 1) % 1 * worldWidth);
      flake.setAttribute('cy', (index * 83 + snowTime * (8 + index % 4 * 3)) % HEIGHT);
    });
  }

  function renderMoving() {
    if (phase !== 'moving' && phase !== 'dropping') return;
    let x = movingX;
    let y = tierY(level + 1) - DROP;
    let angle = 0;
    if (phase === 'dropping') {
      const progress = Math.min(landing.elapsed / (landing.success ? .2 : .48), 1);
      if (landing.success) {
        const eased = 1 - (1 - progress) ** 3;
        x += (.5 - x) * eased;
        y += DROP * eased;
      } else {
        y += (HEIGHT + 150 - y) * progress ** 2;
        angle = direction * progress * 28;
      }
    }
    positionTier(movingTier, x * worldWidth, y, tierWidth(level + 1), angle);
  }

  function spawnTier() {
    const margin = (tierWidth(level + 1) / 2 + 20) / worldWidth;
    direction = level % 2 === 0 ? 1 : -1;
    movingX = direction === 1 ? margin : 1 - margin;
    movingTier.removeAttribute('hidden');
    $('target').removeAttribute('hidden');
    setPhase('moving');
    renderTarget();
    renderMoving();
    $('hint-text').textContent = 'Vise le halo doré. Appuie pour poser !';
    playfield.setAttribute('aria-label', `Poser l'étage ${level + 1} du sapin`);
  }

  function startRound() {
    clearTimeout(feedbackTimer);
    $('feedback').hidden = true;
    $('intro').hidden = true;
    $('preview').setAttribute('hidden', '');
    $('star').setAttribute('hidden', '');
    $('celebration').replaceChildren();
    level = 0;
    score = 0;
    perfectCount = 0;
    landing = null;
    renderScore();
    renderTree();
    spawnTier();
    feedback([[523, .08]], 15);
  }

  function act() {
    if (phase === 'ready') {
      startRound();
    } else if (phase === 'moving') {
      const distance = Math.abs(movingX - .5) * worldWidth;
      const width = tierWidth(level + 1);
      landing = { success: distance <= width * .32, perfect: distance <= width * .1, elapsed: 0 };
      setPhase('dropping');
      $('target').setAttribute('hidden', '');
      $('hint-text').textContent = 'Un peu de magie…';
      feedback([[330, .05]], 15);
    }
  }

  function finishLanding() {
    if (!landing.success) {
      showResult(false);
      return;
    }
    level++;
    const points = landing.perfect ? 150 : 100;
    score += points;
    if (landing.perfect) perfectCount++;
    renderScore();
    renderTree();
    feedback([[523 + level * 45, .07], [784 + level * 45, .1]], landing.perfect ? 30 : 15);
    if (level === LEVELS) {
      showResult(true);
      return;
    }
    $('feedback').textContent = landing.perfect ? `PARFAIT ! +${points}` : `BIEN POSÉ ! +${points}`;
    $('feedback').hidden = false;
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => { $('feedback').hidden = true; }, 700);
    spawnTier();
  }

  function celebrate() {
    const pieces = Array.from({ length: 38 }, () => {
      const piece = document.createElement('i');
      piece.className = 'confetto';
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.animationDelay = `${Math.random() * .5}s`;
      piece.style.animationDuration = `${1.7 + Math.random() * .8}s`;
      return piece;
    });
    $('celebration').replaceChildren(...pieces);
  }

  function showResult(won) {
    setPhase('result');
    movingTier.setAttribute('hidden', '');
    $('target').setAttribute('hidden', '');
    $('feedback').hidden = true;
    $('star').toggleAttribute('hidden', !won);
    const jackpot = won && perfectCount === LEVELS;
    if (jackpot) score += 300;
    if (score > best) {
      best = score;
      if (storageAvailable) {
        try {
          localStorage.setItem('sapin-express.best', String(best));
        } catch (error) {
          storageError(error);
        }
      }
    }
    renderScore();
    $('result-card').className = `result-card ${won ? (jackpot ? 'big' : 'win') : 'lose'}`;
    $('result-title').textContent = won ? (jackpot ? 'JACKPOT !' : 'GAGNÉ !') : 'Perdu…';
    $('result-detail').textContent = won
      ? (jackpot ? '7 poses parfaites ! Bonus de 300 points.' : `Sapin illuminé ! ${perfectCount} / 7 poses parfaites.`)
      : `${level} / ${LEVELS} étages posés. Le prochain sera le bon !`;
    $('result-score').textContent = score.toLocaleString('fr-FR');
    result.hidden = false;
    game.inert = true;
    $('continue').focus({ preventScroll: true });
    if (won) {
      celebrate();
      feedback([[523, .12], [659, .12], [784, .12], [1047, .3]], [30, 40, 30]);
    } else {
      feedback([[392, .12], [262, .22]], 40);
    }
    clearTimeout(popupTimer);
    popupTimer = setTimeout(dismissResult, 3000);
  }

  function dismissResult() {
    if (phase !== 'result') return;
    clearTimeout(popupTimer);
    result.hidden = true;
    game.inert = false;
    setPhase('ready');
    $('intro').hidden = false;
    $('preview').toggleAttribute('hidden', level !== 0);
    $('celebration').replaceChildren();
    $('hint-text').textContent = 'Touche n’importe où pour rejouer';
    playfield.setAttribute('aria-label', 'Rejouer à Sapin Express');
    playfield.focus({ preventScroll: true });
  }

  function tick(now) {
    const delta = lastTime ? Math.min((now - lastTime) / 1000, .05) : 0;
    lastTime = now;
    if (!document.hidden) {
      if (!reducedMotion.matches) {
        snowTime += delta;
        renderSnow();
      }
      if (phase === 'moving') {
        const margin = (tierWidth(level + 1) / 2 + 20) / worldWidth;
        movingX += direction * (.2 + level * .013) * delta;
        if (movingX > 1 - margin) {
          movingX = 2 * (1 - margin) - movingX;
          direction = -1;
        } else if (movingX < margin) {
          movingX = 2 * margin - movingX;
          direction = 1;
        }
        renderMoving();
      } else if (phase === 'dropping') {
        landing.elapsed += delta;
        renderMoving();
        if (landing.elapsed >= (landing.success ? .2 : .48)) finishLanding();
      }
    }
    requestAnimationFrame(tick);
  }

  playfield.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    playfield.focus({ preventScroll: true });
    act();
  });
  playfield.addEventListener('click', (event) => {
    if (event.detail === 0) act();
  });
  playfield.addEventListener('keydown', (event) => {
    if (event.repeat && (event.code === 'Space' || event.code === 'Enter')) event.preventDefault();
  });
  result.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    dismissResult();
  });
  $('continue').addEventListener('click', dismissResult);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') dismissResult();
  });
  muteButton.addEventListener('click', () => {
    try {
      muted = !muted;
      localStorage.setItem('hub.muted', muted ? '1' : '0');
    } catch (error) {
      storageError(error);
    }
    renderMute();
  });
  window.addEventListener('storage', (event) => {
    if (event.key === 'hub.muted' || event.key === null) {
      muted = event.newValue === '1';
      renderMute();
    }
  });
  document.addEventListener('visibilitychange', () => { lastTime = 0; });

  muteButton.hidden = !sdk;
  renderMute();
  renderScore();
  new ResizeObserver(resize).observe(scene);
  resize();
  requestAnimationFrame(tick);
})();
