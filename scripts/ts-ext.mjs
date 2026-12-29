/** Lets the host-mode gate import extensionless TypeScript the way the page does. */
export function resolve(specifier, context, next) {
  if (specifier.startsWith('.') && !/\.(ts|tsx|mjs|js|json|css)$/.test(specifier)) return next(`${specifier}.ts`, context);
  return next(specifier, context);
}
