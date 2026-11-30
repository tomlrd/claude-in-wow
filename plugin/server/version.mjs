// This plugin's folder and what its manifest says (.claude-plugin/plugin.json):
// its version, told to the game with every answer (clipboard.mjs, answerMark), and
// where it is published (updates.mjs).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export function manifest() {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin', 'plugin.json'), 'utf8')) || {}; } catch { return {}; }
}

export const pluginVersion = () => manifest().version || null;
