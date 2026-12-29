import encodeQR from 'qr';

/** An SVG of the address, with a quiet zone a phone can read. The address is not a secret. */
export function qrSvg(text: string): string {
  return encodeQR(text, 'svg', { ecc: 'medium', border: 4 });
}
