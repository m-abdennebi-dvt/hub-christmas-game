# Hub de Noël 🎄

Hub de mini-jeux pour un téléphone Android tenu à l'horizontale (pensé pour un Samsung Galaxy A22).
C'est une PWA (application web installable) en HTML/CSS/JS pur, sans dépendance :
après une première ouverture avec internet, elle marche **entièrement hors ligne**.

Le hub est **générique** : il ne connaît aucun jeu à l'avance. Chaque jeu est un dossier
autonome dans `games/`, et un script les découvre tout seul.

## Sapin Express 🎄

[Sapin Express](games/sapin-express/index.html) se joue avec un seul doigt, en paysage :
touche la grande aire de jeu pour commencer, puis appuie quand le sommet de l'étage mobile
est dans le halo doré. Empile 7 étages pour allumer l'étoile !

- Une pose rapporte 100 points, ou 150 si elle est parfaitement centrée.
- Sept poses parfaites donnent un bonus de 300 points.
- Un étage hors du halo termine la manche. Le résultat se ferme après 3 secondes ou d'un toucher.
- Le record reste sur l'appareil. Le petit bouton de son partage le réglage du hub.
- Pas de panneau de commandes : toute la zone sous la barre d'informations est tactile.
  Sur ordinateur, le bouton de jeu accepte aussi Espace et Entrée.

## Ajouter un jeu

1. Déposez votre jeu dans `games/<nom-du-dossier>/`. La seule obligation : un `index.html`.
   Le jeu peut être fait avec ce que vous voulez, il fonctionne aussi tout seul, sans le hub.
2. (Facultatif) Ajoutez un `game.json` pour choisir le nom et l'icône :
   ```json
   {
     "name": "Memory de Noël",
     "icon": "🧠",
     "order": 2,
     "description": "Retrouve les paires !"
   }
   ```
   `icon` accepte un emoji ou une image du dossier (`"icon.png"`). Sans `game.json`, le hub prend
   le nom du dossier, et `icon.png` s'il existe (sinon 🎮). `"hidden": true` masque un jeu.
3. Lancez le script, puis commitez et poussez :
   ```sh
   node tools/build.mjs
   git add -A && git commit -m "Ajout du jeu memory" && git push
   ```

C'est tout : la carte apparaît dans le hub, **tous les fichiers du dossier** sont mis en cache hors
ligne, et les téléphones récupèrent la nouvelle version à leur prochaine connexion.

Pour partir d'un exemple qui marche : `node tools/new-game.mjs memory "Memory de Noël" 🧠`
(copie `tools/template/` dans `games/memory/` et relance le script).

Pour ne jamais oublier le script : `node tools/build.mjs --install-hook` (il se lancera à chaque commit).

### Règles pour qu'un jeu marche bien dans le hub

- Utilisez des **chemins relatifs** (`style.css`, `img/sapin.png`), jamais `/style.css`.
- Pas de ressources sur internet (polices Google, CDN…) : elles ne marcheraient pas hors ligne.
  Mettez tout dans le dossier du jeu.
- Prévoyez l'écran **à l'horizontale, sans défilement** (ex. tailles en `dvh`).
- Laissez le coin **en haut à gauche** libre : le hub y ajoute le bouton 🏠 de retour au menu.

### SDK facultatif

Un jeu peut inclure `<script src="../../sdk/hub-sdk.js"></script>` pour avoir `HubSDK` :
sons (`sound`, `melody`), `vibrate`, sauvegarde (`save` / `load`), `exit()` pour revenir au menu,
et le réglage du son du hub (`muted`). Voir l'en-tête de `sdk/hub-sdk.js`.

## Vidéo d'attente (écran de veille)

Après **30 secondes** sans toucher l'écran (dans le menu comme dans un jeu), le hub affiche une vidéo
en boucle par-dessus tout. Un toucher la ferme et on retrouve l'écran où l'on était.

**Le fichier**
- Dossier : `attract/` à la racine du dépôt.
- Nom : `attente.mp4` (recommandé), `attente.webm` ou `attente.gif`. Un seul suffit. S'il y en a
  plusieurs, l'ordre de priorité est mp4, puis webm, puis gif.
- Ensuite : `node tools/build.mjs`, commit, push (comme pour un jeu).

**Le format à respecter**

| | GIF | MP4 (recommandé) |
| --- | --- | --- |
| Taille d'image | 1280×576 (ou 1600×720) | 1600×720 |
| Proportions | 20:9, paysage (l'écran de l'A22) | 20:9, paysage |
| Durée | 5 à 15 s, boucle sans coupure | 5 à 15 s, boucle sans coupure |
| Fluidité | 12 à 15 images/s | 24 à 30 images/s |
| Poids | **moins de 8 Mo** (15 Mo maximum) | **moins de 5 Mo** |
| Son | aucun | aucun (la vidéo est lue sans le son) |
| Encodage | boucle infinie | H.264, `yuv420p`, « faststart » |

- L'image remplit tout l'écran : si les proportions diffèrent, les bords sont rognés. Gardez le texte et
  les éléments importants **au centre**, à l'écart des bords (environ 10 %).
- Laissez libre le **bas de l'image au centre** : le hub y affiche « 👆 Touche l'écran pour jouer ! ».
- Le fichier est téléchargé sur le téléphone pour marcher hors ligne : plus il est léger, mieux c'est.
  Un MP4 est souvent 5 à 10 fois plus léger qu'un GIF, pour une image plus belle.
- Pour convertir un GIF en MP4 :
  `ffmpeg -i attente.gif -movflags +faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" -an attente.mp4`

Pour tester sans attendre 30 s, ajoutez `?attente=5` à l'adresse du hub (5 secondes).
Le fichier `attract/attente.gif` actuel est le GIF retenu ; pour le changer, remplacez-le par un fichier du même nom.

## Comment ça marche

| Fichier | Rôle |
| --- | --- |
| `index.html`, `css/hub.css`, `js/hub.js` | Le menu : lit `games/registry.json`, ouvre un jeu dans un cadre plein écran |
| `games/<jeu>/` | Un jeu autonome (+ `game.json` facultatif) |
| `games/registry.json` | **Généré** : la liste des jeux |
| `precache.js` | **Généré** : les fichiers à mettre en cache et la version |
| `sw.js` | Service worker (hors ligne), à ne pas modifier |
| `sdk/hub-sdk.js` | Outils facultatifs pour les jeux |
| `attract/` | Vidéo d'attente affichée après 30 s d'inactivité |
| `tools/` | Scripts (jamais envoyés au téléphone) |

Le jeu s'ouvre dans un cadre par-dessus le menu, sans changer de page : le plein écran est conservé,
et le bouton Retour d'Android revient au menu.

## Mettre en ligne (GitHub Pages)

Settings → Pages → *Deploy from a branch* → `main`, dossier `/ (root)`.
Le site : https://m-abdennebi-dvt.github.io/hub-christmas-game/

## Installer sur le téléphone

1. Ouvrir le site dans **Chrome** (avec internet, une seule fois) et attendre « ✔ Prêt à jouer hors ligne ».
2. Menu **⋮ → Installer l'application** (pas « Créer un raccourci »).
3. Lancer depuis l'icône « Hub Noël » : plein écran, à l'horizontale, sans barre Chrome.
4. Vérifier en mode avion.

## Verrouiller le téléphone sur le jeu (épinglage d'écran)

1. **Paramètres → Sécurité et confidentialité → Autres paramètres de sécurité → Épingler des fenêtres** : activer
   (et « Demander le code PIN avant de désépingler »).
2. Ouvrir le jeu, bouton **Applications récentes**, icône de l'app → **Épingler cette application**.
3. Pour sortir : appui long sur **Retour + Applications récentes**.

## Tester sur un ordinateur

```sh
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000 dans Chrome (outils de développement → mode appareil, à l'horizontale).
