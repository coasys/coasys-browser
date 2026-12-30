// @vitest-environment happy-dom
/**
 * What this app's window shows, recorded before those sentences are in the source. We's tests still
 * describe We's own words. These are the ones a person already sees here.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { heading, type Screen } from './screens';
import windowSource from './window.ts?raw';

const LEAD =
  'They all stay, and get the new master key, unless you tick one. Tick only a device that is lost, stolen or not yours any more. It is locked out of your ID at once, and can’t sign in as you again.';

const restore = (lockOut: boolean): Screen => ({
  screen: 'restore-devices',
  did: 'did:scid:coasys:1:Qm',
  devices: [{ keyId: 'd2', name: 'Phone', kind: 'app', lockOut }],
  note: null,
});

describe('the sentences a person already sees', () => {
  it('names the other devices, and a ticked one can say since when it was missing', () => {
    const screen = heading({ screen: 'restore-devices', did: 'did:scid:coasys:1:Qm', devices: [], note: null });
    expect(screen.title).toBe('Your other devices');
    expect(screen.lead).toContain(LEAD);
    expect(screen.lead).toContain(
      'For a ticked one you can say since when it was missing: what arrives from it from then on may no longer show as yours.',
    );
  });

  it('keeps the phone line that cannot set an earlier time', () => {
    expect(
      heading({ screen: 'restore-devices', did: 'did:scid:coasys:1:Qm', devices: [], note: null }, 'phone').lead,
    ).toContain("This phone can't set an earlier time.");
  });

  it('says lock out, and the picker speaks of a tick', () => {
    expect(windowSource).toContain('If you ticked one: missing since (empty means now)');
    expect(windowSource).toContain('Lock out ${');
  });
});

describe('no device starts ticked', () => {
  beforeEach(() => document.body.replaceChildren());

  it('leaves every box clear, and keeps a tick the person made when the screen comes again', async () => {
    vi.resetModules();
    const { runIdentityWindow: run } = await import('./window');
    const answers: Screen[] = [restore(true)];
    run({
      start: () => Promise.resolve(restore(true)),
      step: () => Promise.resolve(answers.shift() ?? restore(true)),
      cancel: () => Promise.resolve(null),
      finish: () => Promise.resolve(),
    });
    await vi.waitFor(() => expect(document.querySelector('h1')?.textContent).toBe('Your other devices'));
    const box = () => document.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    const label = () => box().closest('label')!.textContent;
    expect(box().checked).toBe(false);
    expect(label()).toBe('Lock out Phone');
    box().checked = true;
    Array.from(document.querySelectorAll('button')).find((b) => b.textContent === 'Restore')!.click();
    await vi.waitFor(() => expect(document.querySelectorAll('input[type=checkbox]')).toHaveLength(1));
    expect(box().checked).toBe(true);
    expect(label()).toBe('Lock out Phone');
  });
});

const check = (urlOpened: boolean, note: string | null = null, discard = false) =>
  ({ screen: 'check-email-in-browser', urlOpened, note, discard }) as unknown as Screen;
const timedOut = () => ({ screen: 'email-check-timed-out' }) as unknown as Screen;

const buttons = () => Array.from(document.querySelectorAll<HTMLButtonElement>('#screen button'));
const press = (text: string) => buttons().find((b) => b.textContent === text)!.click();

describe('the email check, in this window', () => {
  beforeEach(() => document.body.replaceChildren());

  async function open(first: Screen, step: (input: { kind: string }) => Promise<Screen> | Screen) {
    vi.resetModules();
    const { runIdentityWindow: run } = await import('./window');
    const sent: string[] = [];
    let onCancel: () => void = () => {};
    run({
      start: () => Promise.resolve(first),
      step: (input) => {
        sent.push(input.kind);
        return Promise.resolve(step(input));
      },
      cancel: () => {
        onCancel();
        return Promise.resolve(null);
      },
      finish: () => Promise.resolve(),
    });
    await vi.waitFor(() => expect(document.querySelector('#screen h1')).not.toBeNull());
    return {
      sent,
      whenCancelled(fn: () => void) {
        onCancel = fn;
      },
    };
  }

  it('says to continue in the browser, and waits once', async () => {
    const { sent } = await open(check(true), () => new Promise<Screen>(() => {}));
    const h1 = document.querySelector<HTMLElement>('#screen h1')!;
    expect(h1.textContent).toBe('Continue in your browser');
    expect(document.activeElement).toBe(h1);
    expect(h1.tabIndex).toBe(-1);
    expect(document.body.textContent).toContain(
      'A page of Coasys ID is open in your browser. It checks your email address, so that a person makes this ID. It speaks of “the Coasys app”. That is this one.',
    );
    expect(Array.from(document.querySelectorAll('#screen li')).map((li) => li.textContent)).toEqual([
      'Press “Continue” there, and type your email address.',
      'Type the code from the email.',
      'Come back here. This window continues by itself.',
    ]);
    expect(document.body.textContent).toContain('One address works for one ID. The page waits half an hour.');
    expect(buttons().map((b) => b.textContent)).toEqual(['Open the page again', 'Not now']);
    expect(buttons()[0].classList.contains('primary')).toBe(false);
    expect(buttons().every((b) => b.parentElement?.classList.contains('row'))).toBe(true);
    await vi.waitFor(() => expect(sent).toEqual(['wait-email-check']));
  });

  it('says when the page did not open, and can give the ID up', async () => {
    await open(check(false, 'The page did not open.', true), () => new Promise<Screen>(() => {}));
    expect(document.querySelector('#screen p.error')?.textContent).toBe('The page did not open.');
    expect(document.body.textContent).toContain('Your browser did not open. Try it again.');
    expect(buttons().map((b) => b.textContent)).toEqual(['Open the page again', 'Not now', 'Give up this ID']);
  });

  it('opening the page again does not start a second wait', async () => {
    const { sent } = await open(check(true), (input) =>
      input.kind === 'open-email-page' ? check(true) : new Promise<Screen>(() => {}),
    );
    await vi.waitFor(() => expect(sent).toEqual(['wait-email-check']));
    press('Open the page again');
    await vi.waitFor(() => expect(sent).toContain('open-email-page'));
    await Promise.resolve();
    expect(sent.filter((kind) => kind === 'wait-email-check')).toEqual(['wait-email-check']);
  });

  it('does not blank the screen before Not now is answered', async () => {
    let headingAtCancel = '';
    const { whenCancelled } = await open(check(true), () => new Promise<Screen>(() => {}));
    whenCancelled(() => {
      headingAtCancel = document.querySelector('#screen h1')?.textContent ?? '';
    });
    press('Not now');
    await vi.waitFor(() => expect(headingAtCancel).toBe('Continue in your browser'));
  });

  it('ignores a wait that fails after the ID is given up', async () => {
    let failWait: (error: unknown) => void = () => {};
    const { sent } = await open(check(true, null, true), (input) => {
      if (input.kind === 'wait-email-check') return new Promise<Screen>((_, reject) => { failWait = reject; });
      return { screen: 'failed', message: 'Left this ID' };
    });
    await vi.waitFor(() => expect(sent).toContain('wait-email-check'));
    press('Give up this ID');
    await vi.waitFor(() => expect(document.body.textContent).toContain('Left this ID'));
    failWait(new Error('the page stopped'));
    await Promise.resolve();
    expect(document.body.textContent).toContain('Left this ID');
    expect(document.body.textContent).not.toContain('the page stopped');
  });

  it('says the check took too long, and starting again waits', async () => {
    const { sent } = await open(timedOut(), (input) =>
      input.kind === 'open-email-page' ? check(true) : new Promise<Screen>(() => {}),
    );
    const h1 = document.querySelector<HTMLElement>('#screen h1')!;
    expect(h1.textContent).toBe('The email check took too long');
    expect(document.activeElement).toBe(h1);
    expect(document.body.textContent).toContain('Nothing was lost. Your recovery phrase stays the same.');
    expect(buttons().map((b) => [b.textContent, b.classList.contains('primary')])).toEqual([
      ['Start it again', true],
      ['Not now', false],
    ]);
    expect(sent).toEqual([]);
    press('Start it again');
    await vi.waitFor(() => expect(sent).toEqual(['open-email-page', 'wait-email-check']));
  });
});
