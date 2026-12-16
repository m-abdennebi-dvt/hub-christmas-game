(function () {
  'use strict';
  // window.HubSDK existe seulement si hub-sdk.js est inclus : le jeu marche aussi sans.
  const sdk = window.HubSDK;
  const scoreEl = document.getElementById('score');
  let score = sdk ? sdk.load('score', 0) : 0;
  scoreEl.textContent = score;

  document.getElementById('target').addEventListener('click', () => {
    score++;
    scoreEl.textContent = score;
    sdk?.save('score', score);
    sdk?.sound(500 + (score % 8) * 60, 0.12);
    sdk?.vibrate(20);
  });
})();
