/** What this browser keeps on the device, said in words, and how all of it is let go. No value of it is shown: one of them is an address, and one a password for a relay. */
const WORDS: [RegExp, string][] = [
  [/^ad4m-host$/, 'Where you signed in last'],
  [/^(look|display|theme-scope|template-theme)$/, 'How this app looks, and how you like to read'],
  [/^own-(audio|video|audioinput|videoinput)/, 'Which camera and microphone you chose'],
  [/^(call-|unseen$)/, 'How you like a call: its size, a look at yourself before it, whether others see where you are'],
  [/^own-ice-servers$/, 'The servers for calls you added yourself'],
  [/^(dock|ask-|hints-used|guide)/, 'What was open, where you write, and which hints you have seen'],
  [/^(been-in|since|talk-read)$/, 'Where you have been, and what you have read there'],
  [/^arrange:/, 'How you arranged things in a perspective'],
  [/^(trusted-actions|my-views)$/, 'What you allowed a view to do, and the views you made'],
  [/^(link-language|agent-used|no-keyring-read)$/, 'Small choices: over what you share, and what you read already'],
];
export const remembered = (store: Pick<Storage, 'length' | 'key'>): string[] => {
  const keys = Array.from({ length: store.length }, (_, i) => store.key(i)!);
  return WORDS.filter(([is]) => keys.some((k) => is.test(k))).map(([, words]) => words);
};
