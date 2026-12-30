/**
 * Writes what an agent has to know to write a view (`web/src/agent/docs.ts`) into one file, which AD4M carries and serves over MCP.
 *
 *   node scripts/agent-docs.mjs            prints it
 *   node scripts/agent-docs.mjs <file>     writes it there
 *
 * It needs Node 22.18 or later and nothing installed, so that AD4M can run it in a bare clone of the commit it is pinned to. The first
 * line of the file says of which commit it is made; with changes that are not committed it says so too, and AD4M does not take that.
 * Each document stands below a line with its topics.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const root = new URL('..', import.meta.url);
const text = (path) => readFileSync(new URL(path, root), 'utf8');
// As the build of the page does it: imports without an ending, and JSON without a word about it.
registerHooks({
  resolve: (specifier, context, next) => next(/^\./.test(specifier) && !/\.(ts|mjs|json)$/.test(specifier) ? `${specifier}.ts` : specifier, context),
  load: (url, context, next) => (url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, context)),
});
const { documents } = await import('../web/src/agent/docs.ts');
const { quoted } = await import('./agent-docs-read.mjs');

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD') + (git('status', '--porcelain', '--untracked-files=no') ? '-changed' : '');
const out = `<!-- Made by scripts/agent-docs.mjs of coasys/coasys-browser@${commit}. Do not change it by hand. -->\n${documents(quoted(text), commit).map(([topics, words]) => `<!-- topic: ${topics.join(' ')} -->\n${words}\n`).join('')}`;
if (process.argv[2]) writeFileSync(process.argv[2], out);
else process.stdout.write(out);
