import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { UNIVERSES } from '../../desktop/electron/universes.js';
import { headersFile, redirectsFile } from '../../scripts/netlify-toml.mjs';
import { CONNECT, PAGE, UNIVERSE } from '../src/app/universe';

test('a build without a universe is the development one, with its own sign-in site', () => {
  assert.equal(UNIVERSE, 'development');
  assert.equal(CONNECT, UNIVERSES.development.connect);
  assert.equal(PAGE, UNIVERSES.development.page);
});

test('the policy of index.html and of netlify.toml name no universe: the headers carry the same policy', () => {
  const toml = readFileSync(`${process.cwd()}/netlify.toml`, 'utf8');
  const html = readFileSync(`${process.cwd()}/web/index.html`, 'utf8');
  const meta = /Content-Security-Policy" content="([^"]*)"/.exec(html)![1]!;
  const file = headersFile(toml);
  assert.ok(file.includes(`Content-Security-Policy: ${meta}; frame-ancestors 'none'`), 'the header is the meta tag, and forbids frames');
  for (const u of Object.values(UNIVERSES)) assert.ok(!meta.includes(u.connect), `the page's policy names ${u.connect}`);
});

test('_headers and _redirects carry what netlify.toml sets', () => {
  const toml = readFileSync(`${process.cwd()}/netlify.toml`, 'utf8');
  const headers = headersFile(toml);
  for (const name of ['X-Content-Type-Options: nosniff', 'Strict-Transport-Security:', 'Permissions-Policy:', 'Referrer-Policy:', '/assets/*\n  Cache-Control: public, max-age=31536000, immutable', '/*.wasm\n  Content-Type: application/wasm']) assert.ok(headers.includes(name), name);
  assert.equal(redirectsFile(toml), '/assets/* /404.html 404\n/* /index.html 200\n');
});
