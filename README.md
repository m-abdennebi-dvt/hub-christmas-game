# Hub de Noël 🎄

Hub de mini-jeux de Noël, pensé pour un téléphone Android (testé pour un Samsung Galaxy A22).
C'est une PWA (application web installable) en HTML/CSS/JS pur, sans dépendance :
une fois ouverte une première fois avec internet, elle marche **entièrement hors ligne**.

## Mini-jeux

| Jeu | Dossier |
| --- | --- |
| 🎰 Machine à sous de Noël | `games/machine-a-sous/` |

Les crédits de la machine à sous sont fictifs et enregistrés sur le téléphone.

## Mettre en ligne avec GitHub Pages

1. Dans le dépôt GitHub : **Settings → Pages**.
2. *Source* : **Deploy from a branch**, branche `main`, dossier `/ (root)`, puis **Save**.
3. Après une minute, le site est à l'adresse `https://<votre-compte>.github.io/hub-christmas-game/`.

> GitHub Pages sur un dépôt **privé** demande un compte GitHub payant (Pro, Team…).
> Avec un compte gratuit, le dépôt doit être public.

## Installer sur le téléphone

1. Ouvrir l'adresse du site dans **Chrome** (avec internet, une seule fois).
2. Attendre le message « ✔ Prêt à jouer hors ligne » en bas du hub.
3. Menu **⋮ → Ajouter à l'écran d'accueil → Installer**.
4. Lancer le jeu depuis l'icône « Hub Noël » : il s'ouvre en plein écran, sans barre Chrome.
5. Vérifier en mode avion : le jeu doit se lancer normalement.

## Verrouiller le téléphone sur le jeu (épinglage d'écran)

1. **Paramètres → Sécurité et confidentialité → Autres paramètres de sécurité → Épingler des fenêtres** : activer.
   (Activer aussi « Demander le code PIN avant de désépingler ».)
2. Ouvrir le jeu, appuyer sur le bouton **Applications récentes** (▥).
3. Appuyer sur l'icône du Hub Noël en haut de sa fenêtre → **Épingler cette application**.
4. Pour sortir : appuyer longuement sur **Retour + Applications récentes** en même temps.

## Ajouter un mini-jeu

1. Créer un dossier `games/<nom-du-jeu>/` avec son `index.html` (s'inspirer de la machine à sous :
   il inclut `../../css/common.css` et `../../js/common.js`).
2. Ajouter sa carte dans `index.html` (le hub).
3. Ajouter ses fichiers dans la liste `FILES` de `sw.js` **et augmenter `VERSION`**
   (sinon les téléphones garderont l'ancienne version en cache).

## Tester sur un ordinateur

```sh
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000 dans Chrome.
