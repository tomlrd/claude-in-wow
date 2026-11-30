// The model and the effort of the Claude session this plugin runs in (a session the
// player sees, answering the game's questions): Claude Code writes them with each of
// its messages in the session's file (one line a message); only the last ones are
// read, nothing else of them.

import fs from 'node:fs';
import path from 'node:path';
import { sessionsDir } from './share.mjs';

const TAIL = 512 * 1024; // the end of the file: its last messages
export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']; // as claude takes them

// The session's file: the one Claude Code names for this session, else the newest of
// the folder worked in (Claude Code names its folder after it, every sign a dash).
export function sessionFile({ id = process.env.CLAUDE_CODE_SESSION_ID, cwd = process.cwd(), root = sessionsDir() } = {}) {
  try {
    if (/^[\w-]{8,64}$/.test(String(id || ''))) {
      for (const folder of fs.readdirSync(root, { withFileTypes: true })) {
        const file = path.join(root, folder.name, `${id}.jsonl`);
        if (folder.isDirectory() && fs.existsSync(file)) return file;
      }
    }
    const folder = path.join(root, String(cwd).replace(/[^A-Za-z0-9]/g, '-'));
    const [newest] = fs.readdirSync(folder).filter((name) => name.endsWith('.jsonl'))
      .map((name) => ({ file: path.join(folder, name), at: fs.statSync(path.join(folder, name)).mtimeMs }))
      .sort((a, b) => b.at - a.at);
    return newest?.file || null;
  } catch { return null; }
}

// { model, effort } of the session's last message that says them (each null when unknown).
export function sessionModel(file = sessionFile()) {
  const found = { model: null, effort: null };
  if (!file) return found;
  let text = '';
  try {
    const handle = fs.openSync(file, 'r');
    try {
      const size = fs.fstatSync(handle).size, length = Math.min(TAIL, size);
      const buffer = Buffer.alloc(length);
      fs.readSync(handle, buffer, 0, length, size - length);
      text = buffer.toString('utf8');
    } finally { fs.closeSync(handle); }
  } catch { return found; }
  const lines = text.split('\n');
  for (let index = lines.length - 1; index >= 0 && !(found.model && found.effort); index--) {
    if (!lines[index].includes('"type":"assistant"')) continue;
    let entry = null;
    try { entry = JSON.parse(lines[index]); } catch { continue; } // the first, cut
    if (entry.type !== 'assistant' || entry.isSidechain) continue;
    const model = entry.message?.model;
    if (!found.model && /^claude-/.test(String(model || ''))) found.model = model;
    if (!found.effort && EFFORTS.includes(entry.effort)) found.effort = entry.effort;
  }
  return found;
}
