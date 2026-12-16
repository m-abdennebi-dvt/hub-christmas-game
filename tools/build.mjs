#!/usr/bin/env node
/*
 * Auto-découverte des jeux — à lancer avant chaque push :  node tools/build.mjs
 *
 * 1. Cherche chaque dossier games/<id>/ qui contient un index.html.
 * 2. Lit son game.json s'il existe (sinon : nom tiré du dossier, icône 🎮).
 * 3. Écrit games/registry.json : la liste des jeux affichés par le hub, et la vidéo
 *    d'attente (attract/attente.mp4, .webm ou .gif) si elle existe.
 * 4. Écrit precache.js : tous les fichiers du site à mettre en cache hors ligne,
 *    avec une version calculée sur leur contenu (les téléphones se mettent à jour
 *    tout seuls dès qu'un fichier change).
 *
 * Options :
 *   --check         échoue si registry.json ou precache.js ne sont pas à jour (rien n'est écrit)
 *   --install-hook  installe un hook git qui lance ce script à chaque commit
 *
 * Aucune dépendance : Node 18+ suffit.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, chmodSync, mkdirSync } from 'node:fs';
import { join, relative, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAMES_DIR = join(ROOT, 'games');
const REGISTRY = join(GAMES_DIR, 'registry.json');
const PRECACHE = join(ROOT, 'precache.js');

/* Ce qui n'est jamais servi au téléphone, donc jamais mis en cache */
const IGNORED_DIRS = new Set(['.git', '.github', 'node_modules', 'tools']);
const IGNORED_FILES = new Set(['sw.js', 'precache.js', 'README.md', 'AGENTS.md', 'CLAUDE.md', 'LICENSE', '.nojekyll', 'package.json']);

/* Vidéo d'attente affichée après un moment sans toucher l'écran.
   Si plusieurs fichiers existent, le premier de cette liste gagne. */
const ATTRACT_FILES = [
  ['attente.mp4', 'video'],
  ['attente.webm', 'video'],
  ['attente.gif', 'image'],
  ['attente.webp', 'image'],
];

const args = new Set(process.argv.slice(2));

if (args.has('--install-hook')) installHook();
else build();

function build() {
  const games = discoverGames();
  const attract = findAttract();
  const registry = JSON.stringify(attract ? { games, attract } : { games }, null, 2) + '\n';

  // Le registre fait partie des fichiers mis en cache : on calcule la liste avec son nouveau contenu
  const files = listFiles(ROOT).filter((f) => f !== 'games/registry.json').concat('games/registry.json').sort();
  const hash = createHash('sha256');
  for (const f of files) {
    hash.update(f);
    hash.update(f === 'games/registry.json' ? registry : readFileSync(join(ROOT, f)));
  }
  const version = hash.digest('hex').slice(0, 10);
  const precache =
    '/* Fichier généré par tools/build.mjs : ne pas modifier à la main. */\n' +
    `self.PRECACHE_VERSION = '${version}';\n` +
    `self.PRECACHE_FILES = ${JSON.stringify(['./', ...files.map((f) => './' + f)], null, 2)};\n`;

  if (args.has('--check')) {
    const stale = [[REGISTRY, registry], [PRECACHE, precache]]
      .filter(([path, content]) => !existsSync(path) || readFileSync(path, 'utf8') !== content);
    if (stale.length) {
      console.error('✗ Pas à jour : ' + stale.map(([p]) => relative(ROOT, p)).join(', ') + '. Lancez : node tools/build.mjs');
      process.exit(1);
    }
    console.log('✓ Registre et cache à jour.');
    return;
  }

  writeFileSync(REGISTRY, registry);
  writeFileSync(PRECACHE, precache);
  console.log(`✓ ${games.length} jeu(x) : ${games.map((g) => g.id).join(', ') || 'aucun'}`);
  console.log(attract ? `✓ Vidéo d'attente : ${attract.src}` : '· Pas de vidéo d\'attente (attract/attente.mp4, .webm ou .gif)');
  console.log(`✓ ${files.length + 1} fichiers en cache hors ligne, version ${version}`);
}

function discoverGames() {
  if (!existsSync(GAMES_DIR)) return [];
  const games = [];
  for (const id of readdirSync(GAMES_DIR).sort()) {
    const dir = join(GAMES_DIR, id);
    if (id.startsWith('.') || id.startsWith('_') || !statSync(dir).isDirectory()) continue;
    if (!existsSync(join(dir, 'index.html'))) {
      console.warn(`⚠ games/${id}/ ignoré : pas de index.html`);
      continue;
    }

    let meta = {};
    const metaPath = join(dir, 'game.json');
    if (existsSync(metaPath)) {
      try {
        meta = JSON.parse(readFileSync(metaPath, 'utf8'));
      } catch (e) {
        console.error(`✗ games/${id}/game.json n'est pas un JSON valide : ${e.message}`);
        process.exit(1);
      }
    }
    if (meta.hidden) continue;

    // Icône : celle du game.json (emoji ou image du dossier), sinon icon.png/icon.svg, sinon 🎮
    let icon = meta.icon;
    if (!icon) icon = ['icon.png', 'icon.svg', 'icon.webp'].find((f) => existsSync(join(dir, f))) || '🎮';
    const isImage = /\.(png|svg|webp|jpe?g|gif)$/i.test(icon);
    if (isImage && !existsSync(join(dir, icon))) console.warn(`⚠ games/${id}/ : icône ${icon} introuvable`);

    games.push({
      id,
      name: meta.name || prettify(id),
      description: meta.description || '',
      icon: isImage ? `games/${id}/${icon}` : icon,
      iconType: isImage ? 'image' : 'emoji',
      order: Number.isFinite(meta.order) ? meta.order : 1000,
      url: `games/${id}/index.html`,
    });
  }
  return games.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'fr'));
}

function findAttract() {
  for (const [name, type] of ATTRACT_FILES) {
    const path = join(ROOT, 'attract', name);
    if (!existsSync(path)) continue;
    const mb = statSync(path).size / 1e6;
    if (mb > 15) console.warn(`⚠ attract/${name} pèse ${mb.toFixed(1)} Mo : visez moins de 8 Mo (tout est téléchargé sur le téléphone).`);
    return { src: `attract/${name}`, type };
  }
  return null;
}

function prettify(id) {
  const words = id.replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function listFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) {
      if (!IGNORED_DIRS.has(name) && !name.startsWith('.')) out.push(...listFiles(path));
    } else if (!IGNORED_FILES.has(name) && !name.startsWith('.')) {
      out.push(relative(ROOT, path).split(sep).join('/'));
    }
  }
  return out;
}

function installHook() {
  const hooksDir = join(ROOT, '.git', 'hooks');
  if (!existsSync(join(ROOT, '.git'))) {
    console.error('✗ Pas de dossier .git : lancez cette commande dans votre copie du dépôt.');
    process.exit(1);
  }
  mkdirSync(hooksDir, { recursive: true });
  const hook = join(hooksDir, 'pre-commit');
  writeFileSync(hook, '#!/bin/sh\n# Installé par tools/build.mjs\nnode tools/build.mjs && git add games/registry.json precache.js\n');
  chmodSync(hook, 0o755);
  console.log('✓ Hook installé : le registre et le cache seront régénérés à chaque commit.');
}
