// Writes down what a world works out once and never changes by itself, so that no page and no worker of it works it out again: each entry of `WORKED` in the
// world's `worked.js`, a function that gives a text, as a constant of its `data/worked.js`. What reads that file reads the new one at the next entry.
//   node scripts/write-worked.mjs examples/<world>
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [folder, only] = process.argv.slice(2);
if (!folder) throw new Error('node scripts/write-worked.mjs examples/<world>');
const HEAD = `/** Worked out by \`worked.js\` and written by scripts/write-worked.mjs: never by hand. @module */\n`,
  told = path.resolve(folder, 'worked.js'),
  file = path.resolve(folder, 'data/worked.js'),
  read = () =>
    existsSync(file)
      ? Object.fromEntries([...readFileSync(file, 'utf8').matchAll(/^export const (\w+) =\s+'(.*)';$/gm)].map(([, k, v]) => [k, v]))
      : {},
  write = values =>
    writeFileSync(
      file,
      HEAD +
        Object.entries(values)
          .map(([name, text]) => `export const ${name} =\n  '${text}';\n`)
          .join(''),
    );

if (only) {
  const { WORKED } = await import(pathToFileURL(told).href),
    text = WORKED[only]();
  if (!/^[\w\- .,;:]*$/.test(text)) throw new Error(`${only} is no plain text`);
  write({ ...read(), [only]: text });
  console.log(`${only}: ${(text.length / 1000).toFixed(0)} kB`);
} else {
  const names = [...readFileSync(told, 'utf8').matchAll(/^ {2}(\w+): \(\) =>/gm)].map(([, name]) => name);
  // the constants have to be there for the world to be read at all
  write({ ...Object.fromEntries(names.map(name => [name, ''])), ...read() });
  for (const name of names) {
    const { status } = spawnSync(process.execPath, [import.meta.filename, folder, name], { stdio: 'inherit' });
    if (status) process.exit(status);
  }
}
