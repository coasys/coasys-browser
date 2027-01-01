/**
 * Which way a call goes: through the node (its SFU, `relay`) or directly between those in it (`mesh`). Two on different ways
 * do not hear each other, so it is one choice for the whole call. It goes round with what each one says of where they are: the
 * way they go, and the number of the choice that is about. The last choice counts, and of two with the same number the direct
 * way: it is there for everybody. Whoever can not go the way that was chosen stays on the direct one, and so takes all along.
 */
export type Way = 'relay' | 'mesh';
/** `comes`: they go through the host, and have no line to it yet. */
export interface Going { how: Way; turn: number; comes?: boolean }
/**
 * Why a call goes directly. `late`: the host did not say in time whom it serves. `elsewhere`: it does not serve somebody in the call.
 * `silent`: nothing came through it. `apart`: somebody in the call was not met there. `failed`: it did not let me in. `theirs`: somebody
 * else in the call goes directly. `chosen`: somebody pressed the switch.
 */
export type Because = 'late' | 'elsewhere' | 'silent' | 'apart' | 'failed' | 'theirs' | 'chosen';
const BECAUSE: Record<Because, string> = {
  late: 'the host did not answer in time', elsewhere: 'somebody in the call was not at this host', silent: 'no sound came through the host', apart: 'somebody in the call did not come through the host',
  failed: 'the host did not take the call', theirs: 'somebody in the call goes directly', chosen: 'somebody turned the relay off',
};
/** So long the host may take to say whom it serves. A busy one takes 3 to 8 seconds for an answer. */
export const PATIENT = 10_000;

/** Where I go now, after what the others say. */
export function together(mine: Going, others: Going[], can: boolean): Going {
  const turn = Math.max(mine.turn, ...others.map((o) => o.turn));
  const direct = [mine, ...others].some((o) => o.turn === turn && o.how === 'mesh');
  return { how: direct || !can ? 'mesh' : 'relay', turn };
}
/** A choice after all there were. */
export const after = (how: Way, mine: Going, others: Going[]): Going => ({ how, turn: Math.max(mine.turn, ...others.map((o) => o.turn)) + 1 });

/**
 * Before the line is opened: whether to go on waiting for the host's word. Nobody hears me meanwhile, so it is only waited while the
 * host is the way the call goes: one who goes directly has settled it.
 */
export const awaits = (said: boolean | undefined, others: Going[], ms: number): boolean => said === undefined && ms < PATIENT && together({ how: 'relay', turn: 0 }, others, true).how === 'relay';
/** The host's word came late, and nobody else is in the call yet: it can still go through the host, and nobody is cut off. */
export const returns = (mine: Going, because: Because | undefined, said: boolean | undefined, alone: boolean): boolean => mine.how === 'mesh' && mine.turn === 0 && because === 'late' && said === true && alone;
/** Whether somebody who goes through the host is not met there. Who is still on the way to it is not missed yet. */
export const misses = (others: { who: string; going: Going }[], line: string[]): boolean => others.some((o) => !o.going.comes && !line.includes(o.who));

/**
 * What stands at the switch. `carries`: what the space says it can carry a call with. `because`: why the call goes directly.
 * `served`: whether the node serves everybody who is in the call, as far as it has said.
 */
export function wayWords(how: Way, carries: string[], because?: Because, wished?: 'mine' | 'theirs', served?: boolean): { via: boolean; viaFixed: boolean; viaSays: string; viaNo: string; viaGrey: string } {
  const via = how === 'relay';
  const here = (carries.includes('relay') || carries.includes('shut')) && served !== false;
  const why = !here ? 'Only when everybody in the call is at the same host' : !carries.includes('signals') ? 'This space carries no signals, so there is no direct way.' : '';
  const no = carries.includes('shut') ? 'This host can not carry a call: its address for sound and pictures can not be reached from outside.' : '';
  const says = via ? 'Through the host.' : !why && !no && because ? `Directly between you: ${BECAUSE[because]}.` : 'Directly between you.';
  return { via, viaFixed: Boolean(why), viaGrey: why, viaSays: [says, why || (via ? '' : no)].filter(Boolean).join(' '), viaNo: via || !wished ? '' : wished === 'mine' ? 'It stays direct.' : because ? '' : 'Somebody in the call goes directly, so all of you do.' };
}
/** The facts of the choice in one line, for the console. Nobody in the call is named. */
export const wayLine = (at: { how: Way; turn: number; because?: Because; carries: string[]; served?: boolean }, people: number, asked: number): string =>
  `Call: ${at.how === 'relay' ? 'through the host' : `directly (${at.because ?? 'no host for all'})`}. ${people} in it, the space carries ${at.carries.join(' and ')}, the host serves them: ${at.served === undefined ? 'not known' : at.served ? 'yes' : 'no'}, waited ${(asked / 1000).toFixed(1)} s, choice ${at.turn}`;
