# Guide pour les agents : créer un nouveau jeu

Ce document s'adresse à un agent IA (ou à un développeur) qui doit **ajouter un mini-jeu** au Hub de Noël.
Lisez-le en entier avant d'écrire du code. Le README décrit le projet pour les humains, ce fichier fixe les règles.

## 1. Le contexte en 30 secondes

- Le hub est une PWA statique (HTML/CSS/JS pur, **aucune dépendance, aucun framework, aucun bundler**),
  hébergée sur GitHub Pages depuis la branche `main`.
- Il tourne sur un **Samsung Galaxy A22 tenu à l'horizontale**, installé en plein écran, et doit marcher
  **sans internet** (environ 800×360 px CSS sur l'A22 4G, 915×412 sur l'A22 5G).
- Le hub ne connaît aucun jeu à l'avance. Chaque jeu est un **dossier autonome** dans `games/`.
  `node tools/build.mjs` le découvre, l'ajoute au menu et met tous ses fichiers en cache hors ligne.
- Le hub ouvre le jeu dans une `iframe` plein écran et pose un bouton 🏠 rond (42 px) **en haut à gauche**.

## 2. Le contrat d'un jeu

```
games/<id>/            ← id : minuscules, chiffres, tirets (ex. attrape-cadeaux)
├── index.html         ← OBLIGATOIRE : point d'entrée du jeu
├── game.json          ← facultatif mais recommandé : nom, icône, ordre
├── style.css          ← libre
├── game.js            ← libre
└── …                  ← images, sons, sous-dossiers : tout est mis en cache automatiquement
```

`game.json` :

| Champ | Type | Rôle | Défaut |
| --- | --- | --- | --- |
| `name` | texte | Nom affiché sur la carte du hub | nom du dossier |
| `icon` | texte | Emoji (`"🧠"`) ou image du dossier (`"icon.png"`) | `icon.png`/`icon.svg` s'il existe, sinon 🎮 |
| `order` | nombre | Position dans le menu (petit = à gauche) | 1000 |
| `description` | texte | Une phrase courte sous le nom | vide |
| `hidden` | booléen | `true` retire le jeu du menu sans le supprimer | `false` |

Les dossiers qui commencent par `_` ou `.` sont ignorés (pratique pour un brouillon).

## 3. Règles obligatoires

1. **Autonome** : le jeu marche seul en ouvrant son `index.html`. Il n'importe rien du hub
   (`css/`, `js/`), sauf le SDK facultatif `../../sdk/hub-sdk.js`.
2. **Chemins relatifs uniquement** : `style.css`, `img/sapin.png`. Jamais `/style.css` : le site est
   servi sous `/hub-christmas-game/`.
3. **Hors ligne** : aucune ressource externe (pas de Google Fonts, de CDN, d'API, d'analytics).
   Tout fichier utilisé doit être **dans le dossier du jeu**. Préférez CSS, SVG en ligne, emojis et
   sons synthétisés (Web Audio) aux gros fichiers.
4. **Paysage, plein écran, sans défilement** : le jeu remplit exactement l'écran (`100dvh` × `100vw`,
   `overflow: hidden`). Dimensionnez avec `dvh`, `vw`, `vmin` et `clamp()`. Testez à 740×330, 800×360
   et 915×412. Le portrait doit rester utilisable mais n'est pas prioritaire.
5. **Zone réservée** : laissez libre un carré d'environ 56×56 px **en haut à gauche** (bouton 🏠 du hub).
   Un décor peut passer dessous, mais pas un bouton ni une information importante.
6. **Tactile** : boutons d'au moins 44 px, `touch-action: manipulation`, `user-select: none`,
   pas de survol (hover) nécessaire pour jouer. Pas de clavier sur le téléphone (vous pouvez ajouter
   Espace/Entrée en bonus pour tester sur ordinateur).
7. **Son** : ne jouez du son qu'après un toucher (règle des navigateurs). Respectez le réglage du hub :
   `localStorage.getItem('hub.muted') === '1'` veut dire silence, vibrations comprises.
8. **Sauvegarde** : `localStorage` est partagé par tous les jeux. Préfixez vos clés
   (`<id>.score`), ou utilisez `HubSDK.save/load` qui le fait pour vous.
9. **Aucun argent réel** : crédits et scores sont fictifs. Rien qui ressemble à un paiement, un pari réel
   ou une collecte de données personnelles.
10. **Écran d'attente** : après 30 s sans toucher, le hub couvre le jeu avec la vidéo d'attente
    (`attract/`, voir le README). Un toucher la ferme et le jeu reprend tel quel. Le jeu n'a rien à faire,
    mais il ne doit pas compter sur un toucher continu (un chrono qui tourne peut continuer pendant l'attente).
11. **Ne modifiez pas** `sw.js`, `games/registry.json` ni `precache.js` à la main, ni les fichiers d'un
    autre jeu ou du hub, sauf si la demande le dit.

## 4. Le style maison (à suivre pour la cohérence)

Le jeu de référence est `games/machine-a-sous/` : inspirez-vous-en, sans le copier tel quel.

- **Ambiance** : fête foraine de Noël, chaleureuse et brillante.
- **Couleurs** : rouge `#d0202f` / `#8e0f1a`, or `#fff1a8` → `#f5c542` → `#b8860b`, vert sapin
  `#1e7a3c` / `#2fa35a`, nuit `#0b1d33`, blanc neige `#f8fbff`.
- **Matières** : cadres dorés en dégradé, guirlandes d'ampoules qui clignotent, branches de sapin et boules
  dans les coins, flocons. Ombres franches (`box-shadow: 0 6px 0 …`) pour des boutons « enfonçables ».
- **Typo** : `"Trebuchet MS", system-ui, sans-serif`. Pour les gros titres : `Impact, "Arial Black", sans-serif`
  (Android n'a pas Impact : le repli doit rester joli).
- **Langue** : tous les textes du jeu sont en **français**.
- **Retour de partie** : chaque manche se termine par une **pop-up** centrée, animée (zoom rebond),
  qui se ferme seule après 1,5 à 3,5 s ou d'un toucher :
  « GAGNÉ ! » (vert), « JACKPOT ! » ou gros gain (rouge + confettis), « Perdu… » (bleu nuit),
  avec le détail (symboles, points) et la mention « Touche pour continuer ».
- **Place à l'écran** : le jeu domine. Le moins de boutons possible : on joue en **touchant directement le jeu**
  (dans la machine à sous, toucher la machine lance les rouleaux, sans bouton SPIN ni mise). Une consigne animée
  (👈 « Touche la machine pour jouer ! ») et un cadre qui « respire » montrent quoi faire. Les réglages (son,
  règles) sont de petites icônes rondes. Les éléments de jeu gardent leurs proportions et grandissent avec l'écran.
- **Parties courtes** : peu de crédits au départ (5 dans la machine à sous). Quand il n'y en a plus, un toucher
  en redonne (« Cadeau du Père Noël ! »).
- **Feedback** : petit son et vibration courte (15–60 ms) à chaque action importante.

## 5. Le SDK facultatif

```html
<script src="../../sdk/hub-sdk.js"></script>
```

| API | Effet |
| --- | --- |
| `HubSDK.inHub` | `true` si le jeu est ouvert depuis le hub |
| `HubSDK.exit()` | revient au menu du hub (ne fait rien hors du hub) |
| `HubSDK.sound(freq, durée, {type, volume, delay})` | une note, coupée si le son est désactivé |
| `HubSDK.melody([[freq, durée], …])` | une suite de notes (`0` = silence) |
| `HubSDK.vibrate(ms ou motif)` | vibration, coupée si le son est désactivé |
| `HubSDK.save(clé, valeur)` / `HubSDK.load(clé, défaut)` | sauvegarde JSON rangée au nom du jeu |
| `HubSDK.muted` | réglage du son du hub |

Écrivez le jeu pour qu'il marche aussi sans le SDK : `window.HubSDK?.sound(…)`.

## 6. Marche à suivre

1. Partez du modèle :
   ```sh
   node tools/new-game.mjs <id> "Nom du jeu" 🎁
   ```
   Cela crée `games/<id>/` (un jeu d'exemple qui utilise le SDK) et relance le build.
2. Codez le jeu dans ce dossier en suivant les règles 3 et 4.
3. Régénérez le registre et le cache **après chaque modification** :
   ```sh
   node tools/build.mjs          # écrit games/registry.json et precache.js
   node tools/build.mjs --check  # doit afficher « ✓ Registre et cache à jour. »
   ```
4. Testez (section 7).
5. Commitez **avec** `games/registry.json` et `precache.js`, puis ouvrez une PR vers `main`.

## 7. Vérifications avant de rendre le travail

Servez le dépôt en local : `python3 -m http.server 8000`, puis ouvrez `http://localhost:8000`.

- [ ] La carte du jeu apparaît dans le hub avec le bon nom et la bonne icône.
- [ ] Le jeu s'ouvre depuis le hub. 🏠 et le bouton Retour reviennent au menu.
- [ ] À 740×330, 800×360 et 915×412 : rien n'est coupé, aucun défilement
      (`document.documentElement.scrollHeight <= innerHeight`), le coin haut gauche est libre.
- [ ] Une partie complète se joue au toucher, avec la pop-up gagné/perdu.
- [ ] Hors ligne : chargez le hub une fois, coupez le réseau, rechargez. Le jeu s'ouvre et fonctionne.
- [ ] Le son coupé dans le hub coupe aussi le jeu.
- [ ] Aucune erreur dans la console.
- [ ] `node tools/build.mjs --check` passe.

Avec Playwright, un test minimal ressemble à ceci :

```js
const page = await browser.newPage({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true });
await page.goto('http://localhost:8000/');
await page.click('.game[data-id="<id>"]');
const game = page.frameLocator('.player iframe');
// … jouer, puis vérifier qu'il n'y a pas de défilement et prendre une capture
```

## 8. À éviter

- Les frameworks ou paquets npm, et toute étape de build autre que `tools/build.mjs`.
- `alert()`, `confirm()` et `prompt()` : faites de vraies pop-ups en HTML.
- Les fichiers lourds (vidéos, musiques de plusieurs Mo) : tout est téléchargé sur le téléphone.
- Recréer un jeu existant et connu (nom, personnages, graphismes) : inventez un jeu original.
