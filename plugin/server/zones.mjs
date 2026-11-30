// Zone names, from Questie's own lookups: Questie's database uses the game's
// old AreaTable IDs, GatherMate2 uses uiMap IDs; both turned into names here,
// the game's own when the addon saved them, else in the game's language when
// Questie has the translation. Only the tools on the player's addons need it.

import fs from 'node:fs';
import path from 'node:path';
import { loadData } from './game.mjs';
import { questieSupport } from './questie.mjs';

let cache = null;

function read(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch { return ''; }
}

// Questie's names of a game, and the game's own (the addon's Places.lua: uiMap ID -> name).
function load(wowDir) {
  let db = null;
  try { db = loadData(wowDir).db; } catch { db = null; }
  const locale = db?.game?.locale;
  if (!cache || cache.wowDir !== wowDir || cache.locale !== locale) cache = { wowDir, locale, ...questieNames(wowDir, db, locale) };
  if (!cache.own || cache.places !== db?.places) {
    const places = Array.isArray(db?.places) ? db.places : [];
    cache.places = db?.places;
    cache.own = new Map(places.filter((p) => p.kind === 'zone').map((p) => [Number(p.map), p.name]));
  }
  return cache;
}

function questieNames(wowDir, db, locale) {
  const addons = path.join(wowDir, 'Interface', 'AddOns');
  const english = new Map();
  const lookup = read(path.join(addons, 'Questie', 'Localization', 'lookups', 'lookupZones.lua'));
  const start = lookup.indexOf('l10n.zoneLookup');
  for (const m of lookup.slice(Math.max(start, 0)).matchAll(/\[(\d+)\]\s*=\s*"([^"]*)"/g)) {
    if (!english.has(Number(m[1]))) english.set(Number(m[1]), m[2]);
  }
  const categories = read(path.join(addons, 'Questie', 'Localization', 'lookups', 'lookupQuestCategories.lua'));
  for (const m of categories.matchAll(/\[(-\d+)\]\s*=\s*"([^"]*)"/g)) english.set(Number(m[1]), m[2]);

  const translated = new Map(); // English name -> in the game's language
  const translations = path.join(addons, 'Questie', 'Localization', 'Translations', 'Zones');
  let files = [];
  if (/^[a-z]{2}[A-Z]{2}$/.test(locale || '') && locale !== 'enUS') {
    try { files = fs.readdirSync(translations).filter((f) => f.endsWith('.lua')); } catch { /* none */ }
  }
  const own = new RegExp(`\\["${locale}"\\]\\s*=\\s*\\(?[^"\\n]*?"([^"]+)"`);
  for (const file of files) {
    const text = read(path.join(translations, file));
    for (const m of text.matchAll(/\["([^"]+)"\]\s*=\s*\{([\s\S]*?)\n\s*\},?/g)) {
      const name = own.exec(m[2]);
      if (name) translated.set(m[1], name[1]);
    }
  }

  const uiMapToArea = new Map();
  const areaToUiMap = new Map(); // the first map of an area: its main one
  const support = questieSupport(wowDir, db);
  const maps = support ? read(path.join(support, 'Zones', 'uiMapIdToAreaId.lua')) : '';
  for (const m of maps.matchAll(/\[(\d+)\]\s*=\s*(\d+)/g)) {
    if (!uiMapToArea.has(Number(m[1]))) uiMapToArea.set(Number(m[1]), Number(m[2]));
    if (!areaToUiMap.has(Number(m[2]))) areaToUiMap.set(Number(m[2]), Number(m[1]));
  }
  return { english, translated, uiMapToArea, areaToUiMap };
}

// The game's map (uiMap ID) of an AreaTable ID, for links that open the map
// in the game; undefined when Questie has none.
export function uiMapOf(wowDir, areaId) {
  return load(wowDir).areaToUiMap.get(Number(areaId));
}

// A zone's name from its AreaTable ID (or a negative quest category).
export function zoneName(wowDir, areaId) {
  const { english, translated, areaToUiMap, own } = load(wowDir);
  const game = own.get(areaToUiMap.get(Number(areaId)));
  if (game) return game;
  const en = english.get(Number(areaId));
  if (!en) return `zone ${areaId}`;
  return translated.get(en) || en;
}

// A zone's name from a uiMap ID (GatherMate2, the game's map API).
export function mapName(wowDir, uiMapId) {
  const { own, uiMapToArea } = load(wowDir);
  const game = own.get(Number(uiMapId));
  if (game) return game;
  const area = uiMapToArea.get(Number(uiMapId));
  return area ? zoneName(wowDir, area) : `map ${uiMapId}`;
}
