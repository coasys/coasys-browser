declare module '@we/tokens/css';
declare module '@we/themes';
declare module '@we/components/styles';
declare module '@we/graph-solid/styles';
declare module '@we/block-solid/styles';
declare module '@we/tokens/css/fonts';
/** The icons of one weight, by name: what stands inside of each drawing. Made by `web/vite.config.ts`. */
declare module 'virtual:icons/*' {
  const icons: Record<string, string>;
  export default icons;
}
/** The package of the elements gives no types for its functions. */
declare module '@we/primitives' {
  export function setIconResolver(resolver: (name: string, weight: string) => string | Promise<string>): void;
}
