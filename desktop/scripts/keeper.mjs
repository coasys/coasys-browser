/**
 * The keeper of the master key (`ad4m-custody`), built from AD4M's source at the commit of `executor.json`
 * (at `keeper` when that file still names one, as the Mac build does), into
 * `.executor/ad4m-custody`. AD4M publishes no built one. Needs Rust and a local clone (`AD4M_REPO`).
 * With `AD4M_CUSTODY` (a release) it takes that file instead and builds nothing.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { took } from './external.mjs';

// A release: the keeper AD4M built, from AD4M_CUSTODY.
if (took('AD4M_CUSTODY', 'ad4m-custody')) process.exit(0);

const here = path.resolve(import.meta.dirname, '..');
const { commit: node, keeper } = JSON.parse(readFileSync(path.join(here, 'executor.json'), 'utf8'));
const commit = keeper?.commit ?? node;
const [out, which] = [path.join(here, '.executor/ad4m-custody'), path.join(here, '.executor/custody-commit')];
if (existsSync(out) && existsSync(which) && readFileSync(which, 'utf8') === commit) process.exit(0);
const run = (cmd, args, more = {}) => { const r = spawnSync(cmd, args, { stdio: 'inherit', ...more }); if (r.status !== 0) throw new Error(`${cmd} ended with ${r.status}`); };
const repo = process.env.AD4M_REPO;
if (!repo) throw new Error('set AD4M_REPO to a local clone of coasys/ad4m');
const tree = path.join(here, '.executor/ad4m');
if (!existsSync(tree)) run('git', ['-C', repo, 'worktree', 'add', '--detach', tree, commit]);
const target = path.join(here, '.executor/target');
run('cargo', ['build', '--release', '--locked', '-p', 'ad4m-custody', '--bin', 'ad4m-custody'], { cwd: tree, env: { ...process.env, CARGO_TARGET_DIR: target } });
mkdirSync(path.dirname(out), { recursive: true });
copyFileSync(path.join(target, 'release/ad4m-custody'), out);
writeFileSync(which, commit);
run('git', ['-C', repo, 'worktree', 'remove', '--force', tree]);
