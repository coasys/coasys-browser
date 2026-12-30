/** Trees from their text form, by the engine itself. */
import { readFileSync } from 'node:fs';
import type { Tree } from '../src/engine/tree';
import { Engine, initSync } from '../src/wasm/engine_wasm.js';
const root = `${process.cwd()}/`;
initSync({ module: readFileSync(`${root}web/src/wasm/engine_wasm_bg.wasm`) });
export const engine = new Engine(() => null);
export const tree = (text: string): Tree => JSON.parse(engine.tree(text)) as Tree;
export const data = (name: string): string => readFileSync(`${root}trees/data/${name}.tree`, 'utf8');
