/**
 * Which way a call goes: through the node (its SFU, `relay`) or directly between those in it (`mesh`). Two on different ways
 * do not hear each other, so it is one choice for the whole call. It goes round with what each one says of where they are: the
 * way they go, and the number of the choice that is about. The last choice counts, and of two with the same number the direct
 * way: it is there for everybody. Whoever can not go the way that was chosen stays on the direct one, and so takes all along.
 */
export type Way = 'relay' | 'mesh';
export interface Going { how: Way; turn: number }

/** Where I go now, after what the others say. */
export function together(mine: Going, others: Going[], can: boolean): Going {
  const turn = Math.max(mine.turn, ...others.map((o) => o.turn));
  const direct = [mine, ...others].some((o) => o.turn === turn && o.how === 'mesh');
  return { how: direct || !can ? 'mesh' : 'relay', turn };
}
/** A choice after all there were. */
export const after = (how: Way, mine: Going, others: Going[]): Going => ({ how, turn: Math.max(mine.turn, ...others.map((o) => o.turn)) + 1 });

/**
 * What stands at the switch. `carries`: what the space says it can carry a call with. `silent`: nothing came through the node.
 * `served`: whether the node serves everybody who is in the call, as far as it has said.
 */
export function wayWords(how: Way, carries: string[], silent: boolean, wished?: 'mine' | 'theirs', served?: boolean): { via: boolean; viaFixed: boolean; viaSays: string; viaNo: string; viaGrey: string } {
  const via = how === 'relay';
  const here = (carries.includes('relay') || carries.includes('shut')) && served !== false;
  const why = !here ? 'Only when everybody in the call is at the same host' : !carries.includes('signals') ? 'This space carries no signals, so there is no direct way.' : '';
  const no = carries.includes('shut') ? 'This host can not carry a call: its address for sound and pictures can not be reached from outside.' : silent ? 'No sound and no picture came through this node.' : '';
  return { via, viaFixed: Boolean(why), viaGrey: why, viaSays: [via ? 'Through the host.' : 'Directly between you.', why || (via ? '' : no)].filter(Boolean).join(' '), viaNo: via || !wished ? '' : wished === 'theirs' ? 'Somebody in the call goes directly, so all of you do.' : 'It stays direct.' };
}
