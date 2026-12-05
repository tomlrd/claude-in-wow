// The tools: what the assistant can ask about the player's game, addons and
// auction house. They read; those marked readOnly: false also write, but only the
// addon's own files in the game folder (answers and signals into the running game,
// the slot addons), the clipboard, and the plugin's own state; none acts in the game.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADDON_TOOLS } from './addon-tools.mjs';
import { findFunctions } from './functions.mjs';
import { answerMark, toClipboard } from './clipboard.mjs';
import { sessionModel } from './session.mjs';
import { freshen } from './fresh.mjs';
import { deliver } from './deliver.mjs';
import { check, setAutostart } from './autostart.mjs';
import { doctor } from './doctor.mjs';
import { running as silentRunning, start as silentStart, status as silentStatus, stop as silentStop } from './silent-mode.mjs';
import { characters, chooseGame, findGames, fold, listScreenshots, loadData, NO_ADDON_DATA, pickCharacter, screenshotsDir, questsDone } from './game.mjs';
import { LOOKUP_TOOLS } from './lookup-tools.mjs';
import { ADDON_TOOL_NAMES, ADDONS_ENV, NOT_IN_SILENT_MODE, SILENT_ENV } from './modules.mjs';
import { STRING_TOOLS } from './string-tools.mjs';
import { say, toSpare } from './said.mjs';
import { gameRunning, undoUpdate } from './updates.mjs';
import { newestOf, ONE_PAGE_MS, questionsAfter, waitForPhoto } from './photo.mjs';
import { PRICE_TOOLS } from './price-tools.mjs';
import { TOPICS } from './questions.mjs';
import { setSlots } from './slots.mjs';
import { capped, itemFacts, money, when } from './util.mjs';

const MAX_TEXT = 40000;
const MAX_READS = 20;        // expressions in one asking, as the addon takes them
const READ_WAIT_MS = 25e3;   // topics may wait for the server a few seconds
// the topics a question clicked may read, but the chat: other players' words come into a
// session only by the player's click
const READ_TOPICS = TOPICS.filter((name) => name !== 'chat');

// Waits for what the game read for a read_game asking (its id), carried by a photo:
// { id, read } or { id, refused }, or null past the wait.
function readsCame(wowDir, id, ms = READ_WAIT_MS) {
  const dir = screenshotsDir(wowDir);
  return waitForPhoto(dir, () => newestOf(dir, (photo) => (Array.isArray(photo.reads) ? photo.reads.filter((reads) => reads?.id === id) : []), 'id'), ms, ONE_PAGE_MS);
}

const characterArg = {
  type: 'string',
  description: 'Part of a character\'s name. Leave it out for the character of the newest snapshot.',
};

// When the waiting ends without a question: the computer slept or shut down, which kills it.
const AGAIN = 'If it ends without printing a question (an exit code other than 0, or nothing printed: the computer slept or was shut down), run the same command again in the background at once: a question sent meanwhile is not lost.';

// What to run in the background to wait for the game's next question.
function listenCommand(after, hours = 0) {
  const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'listen.mjs').replace(/\\/g, '/');
  return `node "${script}" --after ${after}${hours > 0 ? ` --hours ${hours}` : ''}`;
}

// Data, the character asked for, or a reason to stop.
function context(args) {
  const data = loadData();
  if (data.error) return { error: data.error };
  if (data.noAddonData) return { error: NO_ADDON_DATA };
  const picked = pickCharacter(data.db, args.character);
  if (!picked) {
    const names = characters(data.db).map((c) => c.key);
    return { error: `No snapshot for "${args.character}". Characters: ${names.join(', ') || 'none yet'}.` };
  }
  return { data, key: picked.key, char: picked.data };
}

// When the character was noted, and how.
function noted(char) {
  return { ...when(char.savedAt), by: char.fromPhoto ? 'photo taken in game' : 'reload or logout' };
}

// Each item as noted by the addon, with the mark the player pasted on it
// when there is one.
function items(container, marks) {
  return Object.entries(container?.items || {})
    .map(([id, item]) => {
      const mark = marks?.[id];
      return {
        id: Number(id),
        name: item.name,
        count: item.count,
        ...itemFacts(item),
        mark: mark ? { action: mark.action, reason: mark.reason } : undefined,
      };
    })
    .sort((a, b) => fold(a.name).localeCompare(fold(b.name)));
}

// How many items carry each mark, or undefined without marks.
function markCounts(marks) {
  const counts = {};
  for (const mark of Object.values(marks || {})) if (mark?.action) counts[mark.action] = (counts[mark.action] || 0) + 1;
  return Object.keys(counts).length ? counts : undefined;
}

// The evening so far (the addon's Session.lua): since the login, until the snapshot.
const list = (value) => (Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value) : []);
function sessionOf(char) {
  const s = char.session, c = char.character || {};
  if (!s || typeof s.start !== 'number') return undefined;
  const minutes = Math.max(0, Math.round(((char.savedAt || s.start) - s.start) / 60));
  const gained = typeof c.money === 'number' && typeof s.money === 'number' ? c.money - s.money : undefined;
  return {
    since: when(s.start),
    lasted: `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`,
    money: gained === undefined ? undefined : `${gained < 0 ? '-' : '+'}${money(Math.abs(gained))}`,
    levels: s.level && c.level && s.level !== c.level ? `${s.level} -> ${c.level}` : undefined,
    xpGained: s.xp || 0,
    questsTurnedIn: s.turnedIn || 0,
    quests: list(s.quests).map((q) => (q.title ? `${q.title} (${q.id})` : String(q.id))),
    deaths: s.deaths || 0,
    zones: list(s.zones),
  };
}

const TOOLS = [
  {
    name: 'game_state',
    description: 'Snapshot of the player\'s World of Warcraft character, noted by the claude-in-wow addon at the last reload or logout, or by a photo the player took in game (/claude photo in the chat), whichever is newer: who, where (zone, subzone, map and coordinates in %, instance), group, professions, money, XP, equipped items, bag space, counts of quests (and of quests left out under folded headers) and Lua errors, and the evening so far (since the login: time played, money and XP gained, levels, quests turned in, deaths, zones). Says how old the snapshot is. Call it first for any question about the player\'s game.',
    readOnly: false, // as the other tools reading the character: may ask the game for a photo (fresh.mjs)
    inputSchema: { type: 'object', properties: { character: characterArg }, additionalProperties: false },
    run(args) {
      const ctx = context(args);
      if (ctx.error) return ctx;
      const { data, key, char } = ctx;
      const c = char.character || {};
      return {
        character: key,
        snapshot: noted(char),
        level: c.level,
        class: c.class,
        race: c.race,
        faction: c.faction,
        guild: c.guild,
        money: money(c.money),
        xp: c.xpMax ? `${c.xp}/${c.xpMax} (${Math.round((100 * c.xp) / c.xpMax)}%)${c.rested ? `, rested ${c.rested}` : ''}` : undefined,
        maxHealth: c.healthMax,
        dead: c.dead || undefined,
        location: char.location,
        group: char.group,
        professions: char.professions,
        equipment: char.equipment,
        bags: char.bags ? { free: char.bags.free, slots: char.bags.slots, marked: markCounts(char.marks) } : undefined,
        bankNoted: char.bank ? when(char.bank.savedAt) : null,
        quests: (char.quests || []).length,
        questsNotListed: char.questsNotListed,
        session: sessionOf(char),
        luaErrors: (data.db.errors || []).length,
        otherCharacters: characters(data.db).map((x) => x.key).filter((k) => k !== key),
        question: char.question
          ? { text: char.question.text, kind: char.question.kind, asked: when(Number(char.question.at) || char.savedAt) }
          : undefined,
      };
    },
  },
  {
    name: 'listen',
    description: 'Listening to the game: the player sends questions from the game\'s Claude window, each in a photo with the game state. Gives the shell command that waits for the next one: run it in the background (Bash, run_in_background). It waits as long as it takes, prints the question and exits when one arrives, which wakes you; answer it, then call listen again with the after it printed. Use when the player asks you to listen to the game.',
    inputSchema: {
      type: 'object',
      properties: {
        after: { type: 'number', description: 'Only questions sent after this time (unix seconds), e.g. the last one answered. Default: now.' },
        hours: { type: 'number', description: 'How long to wait before giving up. Default: no limit, it waits until a question comes.' },
      },
      additionalProperties: false,
    },
    run(args) {
      const after = Number.isFinite(args.after) ? Math.floor(args.after) : Math.floor(Date.now() / 1000);
      const hours = Number.isFinite(args.hours) && args.hours > 0 ? args.hours : 0;
      return {
        command: listenCommand(after, hours),
        after,
        howTo: `Run the command in the background (run_in_background) and end your turn: you are woken when it exits. It prints the question${hours > 0 ? ', or that it stopped listening after the hours given' : ''}. ${AGAIN}`,
        silentMode: silentRunning()
          ? 'The silent mode is running: it answers the questions, but those sent while the player\'s setting "Who answers" (the addon\'s settings, tab Claude) says a session they see, which come here. To get all of them, tell the player to choose that, or stop the silent mode (silent_mode) if they prefer.'
          : undefined,
      };
    },
  },
  {
    name: 'silent_mode',
    description: 'The silent mode: Claude answers the questions sent from the game\'s Claude window with no conversation open. A hidden program waits for each question, asks Claude Code without a window (claude -p, the player\'s own account or API key, these tools), and puts the answer in the game\'s window, or in the clipboard with a sound when it cannot show by itself, for the player to paste with Ctrl+V. It keeps one Claude conversation per conversation of the game\'s window. Actions: start (when the player asks for the silent mode, "mode silencieux"), stop, status, check (what the answers need: Claude Code, its sign-in or the player\'s API key, with the commands the player types themselves to give or remove one - never ask for it nor run them -, the game, the addon, the answer addons), game (where World of Warcraft is, when it was not found: folder, as the player says it), undo_update (the addon as it was before its last update from GitHub, the game closed: only when the player asks), autostart and no_autostart (starting with Windows: only when the player asks for it; it puts a small script in their Startup folder). It runs until stopped, and starts again by itself when a Claude session opens these tools after the computer restarted; each answer uses the player\'s usage like a message, or is paid by use with an API key.',
    readOnly: false,
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['start', 'stop', 'status', 'check', 'game', 'undo_update', 'autostart', 'no_autostart'] },
        folder: { type: 'string', description: 'For game: the World of Warcraft folder. For start and autostart: the folder Claude works in for the answers (its CLAUDE.md and memory apply), usually this conversation\'s working folder.' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    run(args) {
      if (args.action === 'start') return silentStart(args.folder || process.cwd());
      if (args.action === 'stop') return silentStop();
      if (args.action === 'check') return check();
      if (args.action === 'game') return chooseGame(args.folder);
      if (args.action === 'undo_update') return undoUpdate();
      if (args.action === 'autostart') return setAutostart(true, args.folder || process.cwd());
      if (args.action === 'no_autostart') return setAutostart(false);
      return silentStatus();
    },
  },
  {
    name: 'doctor',
    description: 'Checks at once everything the answers in the game need, when the player asks what is wrong or why Claude does not answer in the game (/wow-mcp:doctor): Node.js, the game\'s folder, the addon installed and its version with the plugin\'s, its files the answers come back with, the answer addons, whether the silent mode runs or a session the player sees listens, as their setting "Who answers" wants, Claude Code signed in, and the addon\'s Lua errors. Gives each problem with what fixes it (blocking: no answer comes; warning: some may not), and what was found.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run() {
      return doctor();
    },
  },
  {
    name: 'answer_to_game',
    description: 'Answers a question sent from the game: your answer shows in the game\'s Claude window when the question asks for that (the player\'s setting); when it cannot show by itself, it goes in the system clipboard instead (replacing what the player had there), for them to paste it with Ctrl+V, with a short sound. Pass the answer exactly as you wrote it, Markdown and marks block included. With asked in place of question: what the player said in this conversation itself, shown in the game with your answer.',
    readOnly: false,
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'The answer, as written to the player.' },
        question: { type: 'number', description: 'Which question it answers: the "after" the listen command printed. The game\'s window only takes an answer marked with its question, so always give it for a question from the game.' },
        asked: { type: 'string', description: 'What the player said in this conversation (typed or dictated), in their words, for it and your answer to show in the game\'s window. Never with question.' },
        sound: { type: 'boolean', description: 'Play the sound that tells the player it is ready (default true).' },
      },
      required: ['text'],
      additionalProperties: false,
    },
    run(args) {
      let text = String(args.text || '').trim();
      if (!text) return { error: 'No answer to copy.' };
      let delivered = false, left = null;
      const fromGame = Number.isFinite(args.question);
      if (!fromGame && String(args.asked || '').trim()) ({ text, delivered, left } = say(args.asked, text, args.sound !== false));
      if (fromGame) {
        text = `${answerMark(args.question, sessionModel())}\n\n${text}`;
        const games = findGames().map((wowDir) => ({ wowDir, asked: questionsAfter(screenshotsDir(wowDir), args.question - 1).find(({ at }) => at === args.question) }));
        const { wowDir, asked } = games.find((game) => game.asked) || {};
        if (asked) {
          try { setSlots(wowDir, asked.question.options?.slots); } catch { /* as many as there are */ }
          delivered = deliver(wowDir, asked.question, text, args.sound !== false).delivered;
        }
      }
      // the clipboard only when it could not show by itself: what the player keeps there stays
      const result = delivered ? { copied: false } : toClipboard(text, args.sound !== false);
      if (result.error) return result;
      return {
        delivered, copied: !delivered, characters: text.length,
        next: fromGame ? `To wait for the next question, run in the background: ${listenCommand(Math.floor(args.question))}. ${AGAIN}` : undefined,
        places: left === null ? undefined : left > 0 ? `${left} more can show by themselves before the player's next question or photo from the game.` : 'No place is left for more: the player\'s next question or photo from the game (with "Who answers" on a session they see) gives some.',
        tell: delivered ? 'The answer shows in the game\'s Claude window by itself (the clipboard is left as it was).'
          : 'The answer is in the clipboard: the player presses Ctrl+V in the game\'s Claude window.',
      };
    },
  },
  {
    name: 'read_game',
    description: 'Reads in the running game what the snapshot and the other tools do not hold, at once, with no click of the player: topics (guild, friends, reputations, talents, spells, stats, recipes of the profession window open, lockouts...) and calls of the game\'s functions that only read (game_functions finds them), such as IsSpellKnown(18629) for a recipe or a spell learned, C_Reputation.GetFactionDataByIndex(1..40), GetBindLocation(). Use it whenever an answer depends on something of the game you would otherwise guess. It works while a Claude session the player sees answers the game, with what is said there shown in the game (and the player\'s setting that lets the game be read); otherwise propose the question with its read for the player to click (modules/50-questions.md).',
    readOnly: false,
    inputSchema: {
      type: 'object',
      properties: {
        topics: { type: 'array', items: { type: 'string', enum: READ_TOPICS }, maxItems: 6, description: 'Topics to read, as for a question clicked (not the chat: other players\' words come in only by the player\'s click).' },
        reads: { type: 'array', items: { type: 'string' }, maxItems: MAX_READS, description: 'Calls of functions that only read, one each, as in a question\'s read: arguments are numbers, texts, true, false, nil, Enum values or other calls; 1..40 calls once for each number, each(...) once for each element of a list; then .field or [index].' },
      },
      additionalProperties: false,
    },
    async run(args) {
      const topics = (Array.isArray(args.topics) ? args.topics : []).filter((name) => READ_TOPICS.includes(name));
      const reads = (Array.isArray(args.reads) ? args.reads : []).map((read) => String(read).trim()).filter((read) => read && !/[\r\n]/.test(read)).slice(0, MAX_READS);
      if (!topics.length && !reads.length) return { error: 'Nothing to read: give topics or reads.' };
      if (!gameRunning()) return { error: 'The game is closed: nothing can be read in it now.' };
      const id = Date.now();
      const text = [`[claude-in-wow lis ${id}]`, topics.length ? `topics ${topics.join(' ')}` : null, ...reads].filter(Boolean).join('\n');
      const sent = toSpare(text, false);
      if (!sent.delivered) {
        return { error: 'The game could not be asked: it can while a Claude session the player sees answers it, with what is said there shown in the game, and a place is left for it (the player\'s next question or photo gives more). Propose the question with its read for the player to click instead.' };
      }
      const found = await readsCame(sent.game, id);
      if (!found) return { error: `Asked, but nothing came back within ${READ_WAIT_MS / 1000} s (in combat, a loading screen, or the game busy: it comes once out of combat). Try again in a moment.` };
      if (found.refused) return { error: 'The player chose not to let the game be read beyond the photo (their setting "Do not read more than the photo"): say so, and answer with what is known.' };
      return { read: found.read, placesLeft: sent.left };
    },
  },
  {
    name: 'game_functions',
    description: 'Finds, among the thousands of functions the game documents, those that only read (their arguments, what they give): what a question proposed to the player in an answer can have read in the running game ("read" in the questions block of the wow skill). Search in English by what it is about ("trainer service", "auction", "C_Map area", "quest reward").',
    inputSchema: {
      type: 'object',
      properties: {
        search: { type: 'string', description: 'Words the function\'s name, arguments or results must all hold.' },
        limit: { type: 'number', description: 'At most this many (default 25).' },
      },
      required: ['search'],
      additionalProperties: false,
    },
    run(args) {
      return findFunctions(args.search, Math.min(Math.max(Number(args.limit) || 25, 1), 60));
    },
  },
  {
    name: 'quests',
    description: 'The quest log of the snapshot: each quest with its ID, level, zone header, dungeon or group tag, objectives (done, have/need) and whether it is complete or ready to hand in. Says when quests under a header folded in the game\'s log are left out.',
    readOnly: false,
    inputSchema: {
      type: 'object',
      properties: {
        character: characterArg,
        search: { type: 'string', description: 'Part of a quest\'s title, zone or objectives (accents and case ignored), to narrow the list.' },
        ids: { type: 'array', items: { type: 'number' }, maxItems: 200, description: 'Numbers of quests: for each, whether it is in the log or handed in (as of the last reload or logout). In place of the log.' },
      },
      additionalProperties: false,
    },
    run(args) {
      const ctx = context(args);
      if (ctx.error) return ctx;
      let quests = ctx.char.quests || [];
      if (Array.isArray(args.ids)) {
        const log = new Map(quests.map((q) => [q.id, q]));
        const done = questsDone(ctx.char);
        return { character: ctx.key, quests: args.ids.map((id) => ({ id, title: log.get(id)?.title, inLog: log.has(id), handedIn: done ? done.has(id) : 'unknown until the next /reload' })) };
      }
      if (args.search) {
        const q = fold(args.search);
        quests = quests.filter((x) => fold(x.title).includes(q) || fold(x.zone).includes(q)
          || (x.objectives || []).some((o) => fold(o.text).includes(q)));
      }
      const notListed = ctx.char.questsNotListed
        ? `${ctx.char.questsNotListed} more quests are in the log under folded headers: the player can unfold them, then take a photo (/claude photo in the chat) or /reload.`
        : undefined;
      return { character: ctx.key, snapshot: noted(ctx.char), notListed, quests };
    },
  },
  {
    name: 'find_item',
    description: 'Finds an item by part of its name or by item ID in every character\'s bags, bank and equipped items, and in the account bank. The bank is only known as it was when last opened (its date is given).',
    readOnly: false,
    inputSchema: {
      type: 'object',
      properties: {
        search: { type: 'string', description: 'Part of the item\'s name (accents and case ignored), or its item ID.' },
        character: { type: 'string', description: 'Only this character (part of its name). Leave it out to search them all.' },
      },
      required: ['search'],
      additionalProperties: false,
    },
    run(args) {
      const data = loadData();
      if (data.error) return data;
      const q = fold(args.search);
      const id = /^\d+$/.test(args.search.trim()) ? Number(args.search.trim()) : null;
      const match = (itemID, name) => (id ? itemID === id : fold(name).includes(q));
      const found = [];

      const look = (owner, place, container, noted, marks) => {
        for (const item of items(container, marks)) {
          if (match(item.id, item.name)) found.push({ owner, place, ...item, ...(noted ? { noted } : {}) });
        }
      };

      const list = args.character ? [pickCharacter(data.db, args.character)].filter(Boolean) : characters(data.db);
      for (const { key, data: char } of list) {
        look(key, 'bags', char.bags, undefined, char.marks);
        if (char.bank) look(key, 'bank', char.bank, when(char.bank.savedAt));
        for (const [slot, item] of Object.entries(char.equipment || {})) {
          if (match(item.id, item.name)) found.push({ owner: key, place: `equipped (${slot})`, id: item.id, name: item.name, count: 1 });
        }
      }
      if (data.db.warbandBank) look('account', 'account bank', data.db.warbandBank, when(data.db.warbandBank.savedAt));
      return { search: args.search, found };
    },
  },
  {
    name: 'inventory',
    description: 'Everything in the character\'s bags, bank (as last opened) or account bank, added up by item, or the equipped items with durability. Each item with what its tooltip says (gear stats, "Use:" and "Equip:" effects, description) and, in the bags, the mark the player pasted from the assistant (sell, destroy, bank...).',
    readOnly: false,
    inputSchema: {
      type: 'object',
      properties: {
        character: characterArg,
        where: { type: 'string', enum: ['bags', 'bank', 'equipped', 'account bank'], description: 'Which container. Bags by default.' },
      },
      additionalProperties: false,
    },
    run(args) {
      const ctx = context(args);
      if (ctx.error) return ctx;
      const where = args.where || 'bags';
      if (where === 'equipped') return { character: ctx.key, equipped: ctx.char.equipment || {} };
      const container = where === 'bank' ? ctx.char.bank : where === 'account bank' ? ctx.data.db.warbandBank : ctx.char.bags;
      if (!container) return { character: ctx.key, where, note: where === 'bags' ? 'No bag data.' : 'Not noted yet: the player has to open it once.' };
      return {
        character: ctx.key,
        where,
        noted: when(container.savedAt || ctx.char.savedAt),
        free: container.free,
        slots: container.slots,
        items: items(container, where === 'bags' ? ctx.char.marks : undefined),
      };
    },
  },
  {
    name: 'lua_errors',
    description: 'The last Lua errors and blocked actions (taint) the game had, newest first, with their stack, how many times they came and on which character. The game hides them by default, so the player may not have seen them.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'How many, 10 by default.' },
        include_stack: { type: 'boolean', description: 'With the stack traces (default true).' },
      },
      additionalProperties: false,
    },
    run(args) {
      const data = loadData();
      if (data.error) return data;
      const limit = Math.max(1, Math.min(Number(args.limit) || 10, 30));
      const errors = (data.db.errors || []).slice(0, limit).map((e) => ({
        kind: e.kind,
        message: e.message,
        count: e.count,
        character: e.character,
        ...when(e.time),
        ...(args.include_stack === false ? {} : { stack: e.stack }),
      }));
      return { total: (data.db.errors || []).length, errors };
    },
  },
  {
    name: 'screenshots',
    description: 'The newest screenshots of the game (taken with the game\'s screenshot key), newest first, as file paths with their time. Open one with the Read tool to look at it.',
    inputSchema: {
      type: 'object',
      properties: { count: { type: 'number', description: 'How many, 3 by default.' } },
      additionalProperties: false,
    },
    run(args) {
      const data = loadData();
      if (!data.wowDir) return data;
      const count = Math.max(1, Math.min(Number(args.count) || 3, 20));
      const shots = listScreenshots(data.wowDir, count).map((s) => ({
        path: s.file,
        ...when(Math.round(s.mtimeMs / 1000)),
        ...(/\.tga$/i.test(s.file) ? { note: 'TGA: may not open. The game can save JPG instead (screenshotFormat).' } : {}),
      }));
      return { screenshots: shots };
    },
  },
  ...ADDON_TOOLS,
  ...PRICE_TOOLS,
  ...LOOKUP_TOOLS,
  ...STRING_TOOLS,
];

// Each tool with what it does: readOnly false, it writes (the addon's own files, the
// clipboard, the plugin's own state); openWorld, it asks the web.
export function listTools() {
  return TOOLS.map(({ name, description, inputSchema, readOnly, openWorld = false }) => ({
    name,
    description,
    inputSchema,
    annotations: readOnly === false
      ? { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: openWorld }
      : { readOnlyHint: true, openWorldHint: openWorld },
  }));
}

const REFUSED = "This question does not let you look in the player's addons: use the game's own data, the web, or what you know; or propose it as a question naming the addon.";
const NOT_SILENT = 'Not in the silent mode: no one is there to see it. Answer with what the other tools read; propose a question for the player to click when the game must be read.';

// The tools that read the character: the game as it is now, asked for when what is noted is old.
const FRESH_TOOLS = new Set(['game_state', 'quests', 'inventory', 'find_item']);

export async function callTool(name, args) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) return { isError: true, content: [{ type: 'text', text: `Unknown tool: ${name}` }] };
  if (process.env[ADDONS_ENV] === 'no' && ADDON_TOOL_NAMES.has(name)) {
    return { isError: true, content: [{ type: 'text', text: REFUSED }] };
  }
  if (process.env[SILENT_ENV] && NOT_IN_SILENT_MODE.has(name)) {
    return { isError: true, content: [{ type: 'text', text: NOT_SILENT }] };
  }
  try {
    const fresh = FRESH_TOOLS.has(name) ? await freshen() : null;
    const result = await tool.run(args || {});
    if (fresh && result && typeof result === 'object' && !result.error) result.photo = fresh;
    const isError = Boolean(result && result.error && Object.keys(result).length <= 2);
    return { isError, content: [{ type: 'text', text: capped(JSON.stringify(result, null, 1), MAX_TEXT) }] };
  } catch (err) {
    return { isError: true, content: [{ type: 'text', text: `Error: ${err.message}` }] };
  }
}
