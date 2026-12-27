/** Text that grows at its end, line by line: find in it, follow it, copy it. Whose lines they are it does not know. */
import { el } from './panel';

export class Lines {
  readonly el = el('div', 'lines');
  private find = el('input');
  private follow = el('input');
  private level = el('select');
  private box = el('pre');
  private count = el('span', 'what');
  private all: string[] = [];

  constructor() {
    this.find.placeholder = 'Only lines with';
    this.find.setAttribute('aria-label', 'Only lines with');
    this.find.oninput = () => this.draw();
    this.follow.type = 'checkbox';
    this.follow.checked = true;
    this.follow.onchange = () => this.draw();
    this.level.setAttribute('aria-label', 'How bad');
    for (const [value, text] of [['', 'All lines'], ['warn', 'Warnings and errors'], ['error', 'Errors only']]) { const o = el('option', '', text); o.value = value; this.level.append(o); }
    this.level.onchange = () => this.draw();
    const label = el('label', '', 'Follow');
    label.prepend(this.follow);
    const copy = el('button', '', 'Copy');
    copy.type = 'button';
    copy.onclick = () => void navigator.clipboard?.writeText(this.shown().join('\n'));
    // Who reads further up does not want to be taken away from there.
    this.box.onscroll = () => (this.follow.checked = this.box.scrollTop + this.box.clientHeight >= this.box.scrollHeight - 4);
    const head = el('div', 'head');
    head.append(this.find, this.level, label, copy, this.count);
    this.el.append(head, this.box);
  }
  set(lines: string[]): void {
    if (lines.length === this.all.length && lines.at(-1) === this.all.at(-1) && lines[0] === this.all[0]) return;
    this.all = lines;
    this.draw();
  }
  private shown(): string[] {
    const w = this.find.value.toLowerCase();
    const bad = { warn: /\b(WARN|ERROR)/, error: /\bERROR/ }[this.level.value];
    return w || bad ? this.all.filter((l) => l.toLowerCase().includes(w) && (!bad || bad.test(l))) : this.all;
  }
  private draw(): void {
    const shown = this.shown();
    const top = this.box.scrollTop;
    const follow = this.follow.checked;
    this.box.textContent = shown.join('\n');
    this.count.textContent = shown.length === this.all.length ? `${shown.length} lines` : `${shown.length} of ${this.all.length} lines`;
    this.box.scrollTop = follow ? this.box.scrollHeight : top;
  }
}
