/** The functions of WE an expression can call: its own library and those its program lends. Imported and not copied, and nowhere else. */
import { getFunction } from '@we/expressions';
import { catalogFunctions } from '@we/host/functions';

/** A function by its name, or nothing when WE has none. */
export function weFunction(name: string): ((args: unknown[]) => unknown) | undefined {
  const catalog = catalogFunctions[name] as ((o: unknown) => unknown) | undefined;
  if (catalog) return ([o]) => catalog(o ?? {});
  const fn = getFunction(name);
  return fn && ((args) => fn.impl(args as never, { context: {} } as never));
}
