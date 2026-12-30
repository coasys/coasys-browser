/**
 * `_headers` and `_redirects` for a static site, from the `[[headers]]` and `[[redirects]]` of netlify.toml. So that
 * `netlify deploy --dir out/web` keeps the policy that netlify.toml sets, with one place that says what it is.
 *
 *   node scripts/netlify-files.mjs <folder>     writes <folder>/_headers and <folder>/_redirects
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { headersFile, redirectsFile } from './netlify-toml.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('usage: netlify-files.mjs <folder>');
const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
writeFileSync(path.join(dir, '_headers'), headersFile(toml));
writeFileSync(path.join(dir, '_redirects'), redirectsFile(toml));
