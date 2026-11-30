// The game as it is now: when what is known of the player's character is older than a
// minute (its last photo, or the saved data of a reload), a photo is asked of the running
// game, and waited for a few seconds. The game sets a signal apart for that (the addon's
// Inbox.lua, ns.db.photoAsk, told in each photo and in its saved data) while answers come
// into it by themselves: filled, the game hears it and takes a photo, out of combat. The
// game listens to it while a session the player sees answers (game.mjs gameListens);
// otherwise its questions come in photos already. Without it, the tools say how old the
// data is.

import { channelOf, deliver } from './deliver.mjs';
import { characters, findWowDir, gameListens, loadData, newestTold, screenshotsDir } from './game.mjs';
import { ONE_PAGE_MS, waitForPhoto } from './photo.mjs';
import { gameRunning } from './updates.mjs';

const FRESH_S = 60;    // older: asked again
const WAIT_MS = 10e3;  // for the photo

let pending = null; // { wowDir, promise }: tools called together wait for the same photo

// When the newest character was noted (unix seconds), or null without the addon's data.
function newestAt(wowDir) {
  const data = loadData(wowDir);
  if (data.error || data.noAddonData) return null;
  return characters(data.db)[0]?.data.savedAt || 0;
}

const freshFor = () => {
  const set = Number(process.env.CIW_FRESH_S);
  return Number.isFinite(set) ? set : FRESH_S;
};

// What to tell with the tool's answer: null when nothing was to be asked, else a sentence.
export function freshen(wowDir = findWowDir(), { waitMs = WAIT_MS } = {}) {
  if (!wowDir) return Promise.resolve(null);
  if (pending?.wowDir === wowDir) return pending.promise;
  const at = newestAt(wowDir);
  if (at === null || Date.now() / 1000 - at <= freshFor()) return Promise.resolve(null);
  if (!gameRunning()) return Promise.resolve(null); // closed: what was noted is all there is
  // the signal to fill: the newest the game told
  const signal = gameListens(wowDir) && channelOf(newestTold(wowDir, 'ask', 'photoAsk', 'from')).signal;
  const asked = signal && deliver(wowDir, { signal }, '', false).delivered;
  if (!asked) {
    return Promise.resolve('No photo could be asked of the game (it can while a Claude session the player sees answers it, with what is said there shown in the game): when the present matters, ask the player for one (/claude photo in the game\'s chat, or the photo button of the Claude window).');
  }
  const since = Math.floor(Date.now() / 1000);
  const promise = waitForPhoto(screenshotsDir(wowDir), () => (newestAt(wowDir) || 0) >= since, waitMs, ONE_PAGE_MS)
    .then((came) => (came ? 'A photo was just taken in the game: this is the game as it is now.'
      : `A photo was asked of the game but did not come within ${Math.round(waitMs / 1000)} s (in combat, a loading screen, or the game busy; it comes once out of combat): this is the game as it was when noted. Call again in a moment for the present.`))
    .finally(() => { pending = null; });
  pending = { wowDir, promise };
  return promise;
}
