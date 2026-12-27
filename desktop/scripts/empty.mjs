/**
 * The database a new node begins with, as the packed executor itself makes it: its tables, and not one row. Making it at
 * the first start takes from some seconds to a minute on a disk, because every table is made safe by itself.
 *
 *   node scripts/empty.mjs        into .executor/empty.sqlite, once for each executor
 */
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const here = path.resolve(import.meta.dirname, '../.executor');
const [bin, out, which] = ['ad4m-executor', 'empty.sqlite', 'empty-commit'].map((f) => path.join(here, f));
const commit = readFileSync(path.join(here, 'commit'), 'utf8');
if (existsSync(out) && existsSync(which) && readFileSync(which, 'utf8') === commit) process.exit(0);
const home = mkdtempSync(path.join(tmpdir(), 'coasys-empty-'));
try {
  const env = { PATH: process.env.PATH, HOME: home, AD4M_ADMIN_CREDENTIAL: 'only-for-this' };
  const data = path.join(home, 'node');
  execFileSync(bin, ['init', '--data-path', data, '--universe', 'local'], { env, stdio: 'ignore' });
  const port = 31_000 + Math.floor(Math.random() * 1000);
  const node = spawn(bin, ['run', '--app-data-path', data, '--universe', 'local', '--port', String(port), '--run-holochain', 'false', '--run-dapp-server', 'false', '--watch-stdin', 'true'], { env, stdio: ['pipe', 'ignore', 'ignore'] });
  const ended = new Promise((r) => node.on('exit', r));
  for (let i = 0; ; i++) {
    if (i > 1200) throw new Error('the executor did not get ready');
    if (await fetch(`http://127.0.0.1:${port}/health`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  node.stdin.end();
  await ended;
  const file = path.join(data, 'ad4m_db.sqlite');
  if (existsSync(`${file}-wal`) || existsSync(`${file}-journal`)) throw new Error('it was not closed cleanly');
  const db = new DatabaseSync(file, { readOnly: true });
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((t) => t.name);
  // Nothing of the one who packs goes to everybody.
  for (const t of tables) if (db.prepare(`SELECT count(*) AS n FROM "${t}"`).get().n) throw new Error(`${t} is not empty`);
  db.close();
  copyFileSync(file, out);
  writeFileSync(which, commit);
  console.log(`an empty database with ${tables.length} tables`);
} finally {
  rmSync(home, { recursive: true, force: true });
}
