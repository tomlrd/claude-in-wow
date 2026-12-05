// Everything the answers need, checked at once (/wow-mcp:doctor): each problem found,
// with what fixes it, and what was found. It only reads.

import fs from 'node:fs';
import path from 'node:path';
import { check } from './autostart.mjs';
import { SIGNALS } from './deliver.mjs';
import { loadData, screenshotsDir } from './game.mjs';
import { listenersRunning } from './listening.mjs';
import { addonVersion, gameRunning, marketplace, newer } from './updates.mjs';
import { NEEDS_ADDON, ROOT, pluginVersion } from './version.mjs';
import { USUAL_SLOTS } from './slots.mjs';
import { when } from './util.mjs';

const OURS = /claude-in-wow/i;

// The signal files the addon came with (claude-in-wow\Inbox\NNN.wav).
function signalsThere(wowDir) {
  try {
    return fs.readdirSync(path.join(wowDir, 'Interface', 'AddOns', 'claude-in-wow', 'Inbox')).filter((name) => /^\d{3}\.wav$/i.test(name)).length;
  } catch { return 0; }
}

// The newest note of the game: a reload, a logout or a photo.
function newestNote(db) {
  const times = Object.values(db.characters || {}).map((char) => Number(char?.savedAt) || 0);
  const newest = Math.max(0, ...times);
  return newest > 0 ? when(newest) : null;
}

export function doctor() {
  const base = check();
  const problems = [];
  const add = (code, level, problem, fix) => problems.push({ code, level, problem, fix });
  const update = marketplace() ? `claude plugin marketplace update ${marketplace()}, then claude plugin update wow-mcp@${marketplace()}, in a terminal; then Claude Code is closed and opened again` : 'the plugin installed again in Claude Code';
  const listening = listenersRunning();
  const plugin = pluginVersion();

  if (Number(/^v(\d+)/.exec(base.node)?.[1]) < 18) add('node', 'blocking', `Node.js ${base.node} is too old for the tools.`, 'Install the current LTS of Node.js (nodejs.org), then close Claude Code and open it again.');
  if (!base.games.length) add('noGame', 'blocking', 'World of Warcraft was not found.', 'Say where its folder is: silent_mode with action "game" and that folder.');

  const games = base.games.map(({ folder, addon, answerAddons }) => {
    const game = { folder, addon, addonVersion: null, answerAddons, signals: 0 };
    if (!addon) {
      add('noAddon', 'blocking', `The claude-in-wow addon is not installed in ${folder}.`, 'Install it from CurseForge, then start the game again.');
      return game;
    }
    const version = addonVersion(folder);
    game.addonVersion = version;
    if (version && newer(NEEDS_ADDON, version)) add('oldAddon', 'blocking', `The addon (${version}) is older than the plugin needs (${NEEDS_ADDON} or newer).`, 'Update the addon (CurseForge, or the update button of the Claude window), then start the game again.');
    else if (version && plugin && newer(version, plugin)) add('oldPlugin', 'warning', `The plugin (${plugin}) is older than the addon (${version}): some of the addon's novelties may not work.`, `Update the plugin: ${update}.`);
    game.signals = signalsThere(folder);
    if (game.signals < SIGNALS) add('signals', 'blocking', `The addon lacks files the answers come back with (${game.signals} of ${SIGNALS} in claude-in-wow\\Inbox).`, 'Install the addon again (the game closed), then start the game.');

    let data = null;
    try { data = loadData(folder); } catch { data = null; }
    if (!data || data.error || data.noAddonData) {
      add('noData', 'blocking', 'The game has not noted anything yet.', 'Log in with a character, and type /reload once.');
      return game;
    }
    const options = data.db.options || {};
    game.answerBy = options.answerBy === 'session' ? 'a session the player sees' : 'the silent mode';
    game.lastNote = newestNote(data.db);
    if (options.answerBy === 'session') {
      if (!listening.length) add('noListener', 'blocking', 'The questions go to a Claude session the player sees ("Who answers", tab Claude of the addon\'s settings), and none listens to the game now.', 'In a Claude conversation opened in the player\'s claude-in-wow folder, say "listen to the game"; or set "Who answers" to the silent mode.');
    } else {
      if (!base.silentMode) add('silentOff', 'blocking', 'The questions go to the silent mode ("Who answers", tab Claude of the addon\'s settings), and it does not run.', 'Say "start the silent mode" in a Claude conversation (silent_mode, action start); or set "Who answers" to a session the player sees, and have it listen.');
      if (base.claudeCode === null) add('noClaudeCode', 'blocking', 'The silent mode needs the claude command, which is not found.', 'Install Claude Code (claude.com/claude-code) so that claude works in a terminal.');
      else if (base.signedIn === false && !base.apiKey) add('notSignedIn', 'blocking', 'The silent mode needs Claude Code signed in, or the player\'s API key: neither is there.', `The player types claude auth login in a terminal, or gives their key with: ${base.apiKeyCommands.give}`);
    }
    const arrive = options.arrive !== false;
    const wanted = Number.isInteger(options.slots) ? options.slots : USUAL_SLOTS;
    game.answersArrive = arrive ? 'by themselves' : 'in the clipboard (Ctrl+V)';
    if (arrive && answerAddons < wanted) add('slots', 'warning', `${answerAddons} of the ${wanted} answer addons are there: answers may come by the clipboard until they all are.`, 'They are made with the next answer; the game sees them once started again.');
    const errors = (data.db.errors || []).filter((error) => OURS.test(`${error.message || ''}\n${error.stack || ''}`));
    game.luaErrors = errors.length;
    if (errors.length) add('luaErrors', 'warning', `The addon had ${errors.length} Lua error(s), the newest: ${String(errors[0].message || '').slice(0, 200)}`, 'lua_errors shows them all, with their stack; they can be reported on the addon\'s page.');
    game.screenshots = fs.existsSync(screenshotsDir(folder));
    return game;
  });

  return {
    ok: !problems.some((problem) => problem.level === 'blocking'),
    problems,
    found: {
      node: base.node,
      claudeCode: base.claudeCode,
      signedIn: base.signedIn,
      apiKey: base.apiKey,
      plugin: { version: plugin, from: marketplace() || ROOT },
      silentMode: base.silentMode,
      sessionsListening: listening.length,
      autostart: base.autostart,
      gameRunning: base.games.length ? gameRunning() : false,
      games,
    },
  };
}
