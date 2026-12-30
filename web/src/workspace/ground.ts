/**
 * What is behind a level. It changes exactly when the space does: the first level has the page of the theme, and each
 * space its own ground, its cover picture or else rings of light in its colour. Going deeper in the same space keeps it, a little
 * dimmer. It changes together with the camera, so that one sees oneself going in.
 */
import { EXAMPLES, type Levels, split } from './levels';
import { AT, tintOf } from '../appearance/look';
import { isGround } from './grounds';
import '../appearance/looking.css';
import { hueOf } from '../kinds/names';
import { part, textOf } from '../engine/tree';

/** All but the frames, where the views are: each of these has a colour of its own. */
const AROUND = 'body > :not(#app, script), #app > :not(.stage), .stage > :not(.plane), .plane > :not(.frame)';
const DIM = [1, 0.72, 0.55, 0.45];

export class Ground {
  readonly el = document.createElement('div');
  private now?: { key: string; el: HTMLElement };
  /** The colour of the space one is in. */
  tint = '';
  /**
   * What is around the plane takes it, each for itself, and what lies in the plane beside its frames. It is not said at the
   * root: then Chrome works out every element anew, with all that is in the views, at the start of a zoom (85 ms for 4000).
   */
  private colour(tint: string): void {
    const news = tint !== this.tint;
    this.tint = tint;
    if (news) for (const e of document.querySelectorAll<HTMLElement>(AROUND)) e.dataset.ground = tint;
  }
  constructor(private world: Levels) {
    this.el.className = 'ground';
    this.el.setAttribute('aria-hidden', 'true');
    // What comes later has it too, before it is seen.
    const come = new MutationObserver((all) => { for (const { addedNodes } of all) for (const e of addedNodes) if (e instanceof HTMLElement && e.matches(AROUND)) e.dataset.ground = this.tint; });
    come.observe(document.body, { childList: true });
    come.observe(document.getElementById('app')!, { childList: true });
  }
  /** The space a way ends in, or nothing for what belongs to no space. */
  private spaceOf(path: string[]): string | undefined {
    const id = path[path.length - 1];
    const { source } = split(id);
    return id === this.world.root || id === EXAMPLES || `${source}|` === this.world.node ? undefined : `${source}|`;
  }
  look(path: string[], on = true): void {
    const space = on ? this.spaceOf(path) : undefined;
    const t = space ? this.world.tree(space) : undefined;
    const cover = t ? textOf(t, 'COVER') : undefined;
    const hue = space ? this.world.label(space).hue : undefined;
    const from = space ? this.world.sameId(space) : '';
    const calm = t && !cover ? textOf(t, 'GROUND') : undefined;
    // A colour that was chosen for the place is behind the map as it is, also where it is none of the theme's six.
    const chosen = t && !cover ? Number(part(t, 'COLOUR')?.[1] ?? NaN) : NaN;
    const key = space ? `${space} ${from} ${hue} ${calm} ${cover?.length ?? 0} ${cover?.slice(-24) ?? ''}` : '';
    this.colour(hue === undefined ? 'sun' : tintOf(hue));
    const tint = this.tint;
    this.el.toggleAttribute('data-in-space', Boolean(space));
    if (key !== (this.now?.key ?? '')) {
      const gone = this.now?.el;
      this.now = undefined;
      if (gone) {
        gone.style.opacity = '0';
        setTimeout(() => gone.remove(), 600);
      }
      if (space) {
        const el = document.createElement('div');
        el.className = 'of-space';
        el.dataset.tint = tint;
        el.dataset.space = space;
        if (isGround(calm)) el.dataset.calm = calm;
        else if (Number.isFinite(chosen) && chosen !== AT[tint as keyof typeof AT]) el.style.setProperty('--h', `oklch(0.7 0.13 ${chosen})`);
        if (cover) {
          el.toggleAttribute('data-cover', true);
          el.style.setProperty('--cover', `url(${JSON.stringify(cover)})`);
        } else {
          // Each has its rings at another place.
          const h = hueOf(from);
          el.style.setProperty('--gx', h % 2 ? `${h % 9}%` : `${100 - (h % 9)}%`);
          el.style.setProperty('--gy', h % 3 ? `${96 + (h % 12)}%` : `${-(h % 8)}%`);
        }
        this.el.append(el);
        void el.offsetWidth;
        this.now = { key, el };
      }
    }
    if (!this.now) return;
    const depth = path.length - 1 - path.indexOf(space!);
    this.now.el.style.opacity = String(DIM[Math.min(depth, DIM.length - 1)]);
  }
}
