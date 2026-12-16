#!/usr/bin/env node
/*
 * Crée un nouveau jeu à partir du modèle :
 *   node tools/new-game.mjs <dossier> ["Nom du jeu"] [emoji]
 * Exemple :
 *   node tools/new-game.mjs memory "Memory de Noël" 🧠
 */
import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [id, name, icon = '🎮'] = process.argv.slice(2);

if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  console.error('Usage : node tools/new-game.mjs <dossier> ["Nom du jeu"] [emoji]');
  console.error('Le dossier : lettres minuscules, chiffres et tirets (ex. attrape-cadeaux).');
  process.exit(1);
}
const dest = join(ROOT, 'games', id);
if (existsSync(dest)) {
  console.error(`✗ games/${id}/ existe déjà.`);
  process.exit(1);
}

const title = name || id.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
cpSync(join(ROOT, 'tools', 'template'), dest, { recursive: true });
for (const file of readdirSync(dest)) {
  const path = join(dest, file);
  writeFileSync(path, readFileSync(path, 'utf8').replaceAll('__NAME__', title).replaceAll('__ICON__', icon));
}
console.log(`✓ games/${id}/ créé à partir du modèle.`);
execFileSync(process.execPath, [join(ROOT, 'tools', 'build.mjs')], { stdio: 'inherit' });
