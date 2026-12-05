// The sessions the player sees that listen to the game (listen.mjs): each one leaves a
// file named after its process while it waits, taken away when it ends. The doctor
// (doctor.mjs) counts those still running.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { dataDir } from './home.mjs';
import { alive } from './silent-mode.mjs';

const folder = () => path.join(dataDir(), 'listening');

// The processes listening now: [{ pid, since }].
export function listeners() {
  let names = [];
  try { names = fs.readdirSync(folder()); } catch { return []; }
  return names.map((name) => {
    const pid = Number(/^(\d+)\.json$/.exec(name)?.[1]);
    if (!alive(pid)) return null;
    try { return { pid, since: JSON.parse(fs.readFileSync(path.join(folder(), name), 'utf8')).since || null }; } catch { return { pid, since: null }; }
  }).filter(Boolean);
}

// When no file says so: the processes running a listen.mjs, of an older version of
// the plugin, which left none (CIW_NO_SCAN: not looked for, in tests).
export function listenersRunning() {
  const found = listeners();
  if (found.length || process.env.CIW_NO_SCAN) return found;
  const [program, args] = process.platform === 'win32'
    ? ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ForEach-Object { \"$($_.ProcessId) $($_.CommandLine)\" }"]]
    : ['ps', ['-A', '-o', 'pid=,args=']];
  const { stdout } = spawnSync(program, args, { encoding: 'utf8', windowsHide: true, timeout: 20000 });
  return String(stdout || '').split(/\r?\n/).filter((line) => /[\\/]server[\\/]listen\.mjs/.test(line))
    .map((line) => ({ pid: Number(/^\s*(\d+)/.exec(line)?.[1]) || null, since: null }));
}

// This process listens: its file, taken away as it exits, and those of processes
// that ended without taking theirs (the computer shut down).
export function startListening() {
  try {
    fs.mkdirSync(folder(), { recursive: true });
    for (const name of fs.readdirSync(folder())) {
      const pid = Number(/^(\d+)\.json$/.exec(name)?.[1]);
      if (!alive(pid)) fs.rmSync(path.join(folder(), name), { force: true });
    }
    const file = path.join(folder(), `${process.pid}.json`);
    fs.writeFileSync(file, JSON.stringify({ since: Math.floor(Date.now() / 1000) }));
    process.on('exit', () => { try { fs.rmSync(file, { force: true }); } catch { /* gone */ } });
  } catch { /* listening works without it: only the doctor misses it */ }
}
