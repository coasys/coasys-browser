/** Lets a node test import the page's TypeScript, which writes `from './can'` and not `from './can.ts'`. */
export async function resolve(specifier, context, nextResolve) {
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.(?:js|mjs|cjs|json|ts|tsx|node|wasm)$/.test(specifier)) {
    return nextResolve(`${specifier}.ts`, context);
  }
  return nextResolve(specifier, context);
}
