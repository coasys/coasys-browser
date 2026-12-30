/**
 * Me, over the page (`?me=page`): what it says when a host has answered nothing, and what it says when it is told.
 * No host. The page has to be served: `scripts/serve.sh`.
 *
 *   PORT=… node scripts/check-me.mjs [folder for pictures]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { counter, launch, person } from './lib.mjs';

const { ok, end } = counter();
const shots = process.argv[2];
const root = new URL('..', import.meta.url).pathname;
const layer = readdirSync(`${root}web/src/me`).filter((name) => /\.(ts|css)$/.test(name));
const said = layer.map((name) => readFileSync(`${root}web/src/me/${name}`, 'utf8')).join('\n');
ok('the layer does not say node or executor', !/\b(node|executor)\b/i.test(said), layer);
ok('and it asks nobody itself', !/from ['"][^'"]*\/(ad4m|node|machine)\//.test(said));

const FACE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const sample = {
  name: 'Ada',
  about: 'Gardens',
  picture: FACE,
  id: 'did:scid:coasys:1:QmbRug3RXVRbxDDLDLka3uk7TY42vAxqBWpkpT7776G3PQ',
  devices: [{ name: 'This host', kind: 'host' }, { name: 'A device', detail: 'Signed this session in', kind: 'device' }, { name: 'Your bot', kind: 'bot' }],
  log: [
    { title: 'You created your ID', kind: 'start' },
    { title: 'You added a device', kind: 'add' },
    { title: 'You added a device', kind: 'add', ended: true },
    { title: 'You added a sign-in', kind: 'add', of: 'signIn', ended: true },
    { title: 'You removed a device', kind: 'remove' },
    { title: 'You replaced your master key', detail: 'with your recovery phrase', kind: 'words' },
  ],
};

const browser = await launch();
try {
  const desk = await person(await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }), { query: 'me=page&machine=1', shut: true });
  const { page } = desk;
  const dialog = () => page.evaluate(() => {
    const d = document.querySelector('dialog.me-page');
    const h = d?.querySelector('h1');
    const active = document.activeElement;
    return {
      open: Boolean(d?.open),
      role: d?.getAttribute('role') ?? '',
      modal: d?.getAttribute('aria-modal') ?? '',
      labelled: d?.getAttribute('aria-labelledby') ?? '',
      title: h?.textContent ?? '',
      titleId: h?.id ?? '',
      focus: active?.textContent ?? '',
      inDialog: Boolean(d && active && d.contains(active)),
      text: d?.textContent ?? '',
      html: d?.innerHTML ?? '',
    };
  });
  const first = await dialog();
  ok('it is open, named by its heading, and the close button has the focus', first.open && first.role === 'dialog' && first.modal === 'true' && first.labelled === 'me-title' && first.titleId === 'me-title' && first.focus === 'Close' && first.inDialog, first);
  ok('before a host answers, nothing is invented', first.text.includes('Nothing of you is known from this host.') && !first.text.includes('on your phone') && !/\b(node|executor)\b/i.test(first.text), first.text);

  await page.evaluate((known) => window.browser.me.show(known), sample);
  const shown = await dialog();
  const want = ['Ada', 'Gardens', 'Coasys ID', 'QmbR ug3R XVRb xDDL DLka 3uk7 TY42 vAxq BWpk pT77 76G3 PQ', 'This host', 'A device', 'Your bot', 'Signed this session in', 'History', 'You created your ID', 'You added a sign-in', 'with your recovery phrase', 'Everybody can check it, and nobody can change what is in it.', 'Keep it safe', 'The master key stays on your phone.', 'Add a device', 'Add a bot', 'Remove a device', 'Replace master key', 'Enter recovery phrase'];
  ok('what it was told is there, in the layer only', want.every((line) => shown.text.includes(line)) && shown.title === 'Ada' && !shown.text.includes('Your key log') && !shown.text.includes('Adding a device is on your phone.'), want.filter((line) => !shown.text.includes(line)));
  ok('a key, a token and the words node and executor are not', !/z6Mk|salt|proof|offer|grant-secret|store\.example|\b(node|executor)\b/i.test(`${shown.text}\n${shown.html}`) && !/\b(abandon|zoo|legal|wine)\b/.test(shown.text), shown.text.slice(0, 400));
  const drawn = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.me-past li')].map((li) => ({ title: li.querySelector('.sname').textContent, icon: li.querySelector('we-icon').getAttribute('name'), dim: li.hasAttribute('data-dim'), color: getComputedStyle(li.querySelector('we-icon')).color }));
    const device = getComputedStyle(document.querySelector('.me-devs .nic')).color;
    const removed = rows.find((row) => row.title === 'You removed a device');
    const signIn = rows.find((row) => row.title === 'You added a sign-in');
    return {
      open: document.querySelector('.me-history').open,
      order: [...document.querySelectorAll('.me-page main h2')].map((h) => h.textContent),
      rings: document.querySelectorAll('.me-rings, #me-log-title').length,
      titles: rows.map((row) => row.title),
      removedDim: Boolean(removed?.dim && removed.icon === 'device-mobile' && removed.color !== device),
      signIn: signIn?.icon === 'browser' && signIn.dim,
      liveAdd: rows.some((row) => row.title === 'You added a device' && !row.dim),
    };
  });
  ok('History is closed, under the devices, and the log is not a second section', drawn.open === false && drawn.order.join() === 'Your devices,Keep it safe' && drawn.rings === 0, drawn);
  ok('each line has its device icon, a removed one is dim, a live add is not repeated, and the newest is first', drawn.titles[0] === 'You replaced your master key' && drawn.titles.at(-1) === 'You created your ID' && drawn.removedDim && drawn.signIn && !drawn.liveAdd, drawn);
  const ways = await page.locator('dialog.me-page [data-way] .sname').allInnerTexts();
  ok('behind it are two pages, one deep', ways.join() === 'Sign-in and recovery,Your profile, field by field', ways);
  await page.locator('dialog.me-page [data-way]').first().click();
  ok('one of them opens in the same layer, with a way back', await page.evaluate(() => window.browser.me.page === 'keys' && document.querySelector('dialog.me-page').open && !document.querySelector('dialog.me-page .layer-back').hidden));
  await page.locator('dialog.me-page .layer-back').click();
  ok('and Back is Me again', await page.evaluate(() => window.browser.me.page === '' && Boolean(document.querySelector('dialog.me-page .me-cols')) && !document.querySelector('dialog.me-page .sheet')));
  const face = await page.evaluate(() => {
    const img = document.querySelector('dialog.me-page img');
    const ring = document.querySelector('dialog.me-page .me-face')?.getBoundingClientRect();
    const head = document.querySelector('dialog.me-page header')?.getBoundingClientRect();
    const main = document.querySelector('dialog.me-page main')?.getBoundingClientRect();
    const button = document.querySelector('dialog.me-page .layer-x')?.getBoundingClientRect();
    return {
      src: img?.getAttribute('src')?.slice(0, 15) ?? '',
      alt: img?.getAttribute('alt') ?? '',
      ring: Math.round(ring?.width ?? 0),
      beside: (main?.x ?? 0) > (head?.right ?? 0) - 2,
      target: (button?.width ?? 0) >= 44 && (button?.height ?? 0) >= 44,
    };
  });
  ok('the picture is the one it was given, beside the rest, and close is large enough to press', face.src === 'data:image/png;' && face.alt === 'Ada' && face.ring === 224 && face.beside && face.target, face);

  await page.locator('dialog.me-page .layer-x').focus();
  await page.keyboard.press('Tab');
  ok('Tab stays in the layer', await page.evaluate(() => { const d = document.querySelector('dialog.me-page'); return d.contains(document.activeElement); }));

  const bg = () => page.evaluate(() => getComputedStyle(document.querySelector('dialog.me-page')).backgroundColor);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('dialog.me-page .me-history summary').click();
  await page.evaluate(() => window.browser.look.choose('glow-dark'));
  const dark = await bg();
  if (shots) await page.screenshot({ path: `${shots}/me-dark-1440.png` });
  await page.evaluate(() => window.browser.look.choose('glow-light'));
  const light = await bg();
  if (shots) await page.screenshot({ path: `${shots}/me-light-1440.png` });
  ok('light and dark are different', dark !== light && light !== 'rgba(0, 0, 0, 0)' && dark !== 'rgba(0, 0, 0, 0)', { dark, light });

  await page.keyboard.press('Escape');
  const shut = await page.evaluate(() => {
    const d = document.querySelector('dialog.me-page');
    return { opened: window.browser.me.opened, open: d.open, inside: d.contains(document.activeElement) };
  });
  ok('Escape closes it and the focus leaves it', shut.opened === false && shut.open === false && shut.inside === false, shut);
  await page.evaluate(() => window.browser.me.open());
  ok('it opens again', await page.evaluate(() => window.browser.me.opened && document.querySelector('dialog.me-page').open));
  await page.locator('dialog.me-page .layer-x').click();
  const closed = await page.evaluate(() => {
    const d = document.querySelector('dialog.me-page');
    return { opened: window.browser.me.opened, open: d.open, inside: d.contains(document.activeElement) };
  });
  ok('Close closes it and the focus leaves it', closed.opened === false && closed.open === false && closed.inside === false, closed);

  const phone = await person(await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' }), { query: 'me=page&machine=1', shut: true });
  await phone.page.evaluate((known) => window.browser.me.show(known), sample);
  const narrow = await phone.page.evaluate(() => {
    const d = document.querySelector('dialog.me-page');
    const ring = d.querySelector('.me-face').getBoundingClientRect();
    const head = d.querySelector('header').getBoundingClientRect();
    const main = d.querySelector('main').getBoundingClientRect();
    return { ring: Math.round(ring.width), stacked: main.y >= head.bottom - 2, wide: d.scrollWidth - d.clientWidth };
  });
  ok('on a phone of 390 it is one column, the face is smaller, and nothing runs off the side', narrow.ring === 156 && narrow.stacked && narrow.wide <= 1, narrow);
  await phone.page.locator('dialog.me-page .me-history summary').click();
  const off = await phone.page.evaluate(() => document.querySelector('dialog.me-page').scrollWidth - document.querySelector('dialog.me-page').clientWidth);
  ok('opened, History stays on the phone', off <= 1, off);
  if (shots) {
    await phone.page.evaluate(() => window.browser.look.choose('glow-dark'));
    await phone.page.screenshot({ path: `${shots}/me-dark-390.png` });
    await phone.page.evaluate(() => window.browser.look.choose('glow-light'));
    await phone.page.screenshot({ path: `${shots}/me-light-390.png` });
  }
  // The public section has its button only where the page can edit it: the page of the browser can.
  await page.evaluate(() => { window.browser.me.open?.(); window.browser.me.show({ public: [{ title: 'Name', detail: 'Ada' }], may: true }); });
  const gap = await page.evaluate(() => document.querySelector('[data-public]').getBoundingClientRect().top - document.querySelector('[data-public]').previousElementSibling.getBoundingClientRect().bottom);
  ok('the button under what everybody can read stands clear of the last line', gap >= 8, gap);
  ok('nothing went wrong on the page', desk.errors.length === 0 && phone.errors.length === 0, [...desk.errors, ...phone.errors]);
} finally {
  await browser.close();
}
end();
