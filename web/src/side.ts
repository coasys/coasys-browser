/**
 * Beside the plane: panels that belong to the level one is in, and are there only while its `CAN` offers
 * what they are for. The host places and mounts them; what they look like is a view like any other
 * (`trees/chat.tree`).
 */
import { applyThemeVars } from '@we/schema-shared';

import { engine, mountView, open, page, part, textOf, type Tree, watch } from './engine';
import { plainly, titleOf, whoIs } from './names';
import { type Line, nameOf, type Talk, talkAt } from './talk';

const LINES = 50;
const KEEP = 'side-shut';

/** `person` is what an agent is called there. */
export interface Place { id: string; source: string; address: string; tree: Tree | null; name: string; me?: string; person(did: string): string }

export class Side {
  readonly el = document.createElement('div');
  private tab = document.createElement('button');
  private body = document.createElement('div');
  private why = document.createElement('div');
  private shut = localStorage.getItem(KEEP) === '1';
  private at?: Place;
  private talk: Talk = { lines: [], why: '' };
  private view?: ReturnType<typeof mountView> & { source: string };
  private stop?: () => void;
  /** By place: which kind of line, and what was typed and not sent. */
  private chosen = new Map<string, string>();
  private drafts = new Map<string, string>();
  private refused = new Map<string, string>();
  /** What was sent and has no answer yet, by the same. */
  private sending = new Map<string, string[]>();

  /** `changed`: the panel took or gave room. */
  constructor(private place: (id: string) => Place | undefined, theme: unknown, private changed: () => void, tellWhy: boolean, private visit: (address: string) => void = () => {}) {
    this.el.className = 'side';
    this.tab.type = 'button';
    this.tab.className = 'tab';
    this.tab.onclick = this.toggle;
    this.body.className = 'panel';
    applyThemeVars(this.body, theme as never, { crossFade: false });
    this.why.className = 'why';
    this.el.append(this.body, this.tab, ...(tellWhy ? [this.why] : []));
  }

  private talkOf = (p: Place | undefined): Talk => talkAt(p?.tree ?? null, engine.fits('chat'));
  /** How much of the right side it takes at a level, before one is there. */
  width = (id: string): number => (!this.shut && innerWidth >= 900 && this.talkOf(this.place(id)).lines.length ? 384 : 0);

  toggle = (): void => {
    this.shut = !this.shut;
    localStorage.setItem(KEEP, this.shut ? '1' : '0');
    this.show();
    this.changed();
  };

  /** One is at a level now, or what is known of it changed. */
  look(id: string): void {
    const was = this.at && this.view ? 1 : 0;
    this.at = this.place(id);
    this.talk = this.talkOf(this.at);
    this.show();
    if (was !== (this.view ? 1 : 0)) this.changed();
  }
  /** For the check: what is offered here, and why. */
  get says(): { shown: boolean; kinds: string[]; why: string } {
    return { shown: Boolean(this.view), kinds: this.talk.lines.map(nameOf), why: this.talk.why };
  }

  private show(): void {
    const here = this.at;
    const some = Boolean(here && this.talk.lines.length);
    this.tab.hidden = !some || !this.shut;
    this.tab.textContent = 'Chat';
    this.why.textContent = `${some ? 'chat' : 'no chat'}: ${this.talk.why}`;
    if (this.view && (!some || this.shut || this.view.source !== here!.source)) {
      this.view.dispose();
      this.stop?.();
      this.view = undefined;
    }
    this.body.hidden = !some || this.shut;
    if (this.body.hidden) return;
    if (!this.view) {
      const { source } = here!;
      // The answer can come when somebody has gone on to another place: it belongs to where it was sent.
      const answered = (key: string, text: string, why?: string) => {
        const list = this.sending.get(key) ?? [];
        this.sending.set(key, list.filter((_, i) => i !== list.indexOf(text)));
        if (why === undefined) this.refused.delete(key);
        else {
          // The text comes back, unless another is being written.
          this.refused.set(key, why);
          if (!this.drafts.get(key)) this.drafts.set(key, text);
        }
        this.fill();
      };
      const calls = {
        'side.toggle': () => this.toggle(),
        'chat.choose': (name: string) => (this.chosen.set(this.at!.id, name), this.fill()),
        'chat.person': (did: string) => this.visit(did),
        'chat.type': (text: unknown) => (this.drafts.set(this.key(), String(text ?? '')), this.fill()),
        'chat.sending': () => {
          this.sending.set(this.key(), [...(this.sending.get(this.key()) ?? []), this.drafts.get(this.key()) ?? '']);
          this.drafts.delete(this.key());
          this.refused.delete(this.key());
          this.fill();
        },
        'chat.sent': (key: string, text: string) => answered(key, text),
        'chat.refused': (key: string, text: string, why: string) => answered(key, text, why),
      };
      this.view = { ...mountView(this.body, 'chat', source, '', '', calls), source };
      this.view.setLive(true);
      this.stop = watch(source, () => this.fill());
    }
    this.fill();
  }

  private line(): Line {
    const name = this.chosen.get(this.at!.id);
    return this.talk.lines.find((l) => l.action.name === name) ?? this.talk.lines[0];
  }
  private key = (): string => `${this.at!.id}>${this.line().action.name}`;

  private fill(): void {
    if (!this.view || !this.at || !this.talk.lines.length) return;
    const { source, address, me, person } = this.at;
    const line = this.line();
    const group = open(source, line.action.into, page(0, LINES));
    const total = Number((group && part(group, 'COUNT')?.[1]) ?? 0);
    const text = (r: Tree) => String(part(r, line.text.name)?.[1] ?? titleOf(r));
    const lines = (group?.[3] ?? []).filter((r) => r[0] === 'RECORD').map((r) => {
      const by = String(part(r, 'BY')?.[1] ?? '');
      const who = by.startsWith('did:') ? open(source, by) : null;
      return { id: r[1], text: text(r), by: person(by), did: by, picture: (who && textOf(who, 'PICTURE')) ?? '', mine: by === me, at: plainly(String(part(r, 'AT')?.[1] ?? '')) };
    });
    const draft = this.drafts.get(this.key()) ?? '';
    this.view.session.provide('chat', {
      at: address, action: line.action.name, kind: nameOf(line), place: this.at.name, lines, draft, values: { [line.text.name]: draft },
      kinds: this.talk.lines.map((l) => ({ name: l.action.name, label: nameOf(l) })),
      more: total > LINES ? `The last ${LINES} of ${total}` : '',
      hint: `Write a ${nameOf(line).toLowerCase()}`,
      empty: group && part(group, 'PENDING') ? 'loading' : 'Nothing has been said here yet.',
      last: this.refused.get(this.key()) ?? '',
      key: this.key(), sending: this.sending.get(this.key()) ?? [],
    });
    this.view.session.flush();
  }
}
