/** A machine for the checks: nothing is started and nothing is stopped. */
import type { Machine } from './index';

export function fakeMachine(): Machine {
  const look = new Set<() => void>();
  const say = () => look.forEach((f) => f());
  const lines = ['12:00:01 INFO  node: started', '12:00:02 INFO  spaces: 3 opened'];
  let running = true;
  const soon = (on: boolean, line: string) => new Promise<void>((done) => setTimeout(() => ((running = on), lines.push(line), say(), done()), 60));
  return {
    state: () => ({ running, version: '0.0.0-fake', folder: '/nowhere/ad4m' }),
    start: () => soon(true, '12:01:00 INFO  node: started'),
    stop: () => soon(false, '12:00:30 INFO  node: stopped'),
    lines: (many) => lines.slice(-many),
    changed: (f) => void look.add(f),
  };
}
