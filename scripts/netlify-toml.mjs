/** `_headers` and `_redirects` from the `[[headers]]` and `[[redirects]]` of netlify.toml (`netlify-files.mjs` writes them). */
const unquote = (v) => {
  const m = /^"((?:[^"\\]|\\.)*)"$/.exec(v.trim());
  if (!m) throw new Error(`netlify.toml: a value that is not a string: ${v}`);
  return JSON.parse(`"${m[1]}"`);
};

/** The blocks of `[[<table>]]` as `{ ...keys, values: {...} }`. Only strings and numbers, which is all that netlify.toml has there. */
export function blocks(toml, table) {
  const out = [];
  let into; // the object keys go to
  for (const raw of toml.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line === `[[${table}]]`) {
      into = { values: {} };
      out.push(into);
    } else if (line === `[${table}.values]`) {
      into = out.at(-1).values;
    } else if (line.startsWith('[')) {
      into = undefined;
    } else if (into) {
      const eq = line.indexOf('=');
      const [key, value] = [line.slice(0, eq).trim(), line.slice(eq + 1).trim()];
      into[key] = /^\d+$/.test(value) ? Number(value) : unquote(value);
    }
  }
  return out;
}

export function headersFile(toml) {
  return `${blocks(toml, 'headers').map((b) => `${b.for}\n${Object.entries(b.values).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\n`).join('\n')}`;
}

export function redirectsFile(toml) {
  return `${blocks(toml, 'redirects').map((b) => `${b.from} ${b.to} ${b.status}`).join('\n')}\n`;
}

