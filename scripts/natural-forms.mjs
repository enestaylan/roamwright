/**
 * Holds what looks geometric in the worlds of `examples/`: a list of places with the thousands of pixels each spoils by its knife edges, coarse
 * rounds, flat facets and kinks (tools/natural-forms.cjs), which may only fall.
 *
 *   node scripts/natural-forms.mjs                       lint: no number of the list rose since `main`, and no place left it
 *   node scripts/natural-forms.mjs --measure [bilkent]   measures its places (or a world's) in a browser and says what rose
 *   node scripts/natural-forms.mjs --measure --lower     and takes in what has fallen
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { parseYaml } = createRequire(import.meta.url)('../tools/yaml.cjs'),
  { KINDS, sumsOf } = createRequire(import.meta.url)('../tools/natural-forms.cjs'),
  LIST = 'scripts/natural-forms.yaml',
  HEAD = `# What looks geometric at places of the example worlds: thousands of pixels of a 4K picture, by kind. Written by natural-forms.mjs,
# never raised by hand: a number may only fall (--measure --lower).
`,
  // two looks at one place differ by this much: people and leaves move
  SHARE = 0.06,
  LEAST = 6;

/**
 * Reads the list.
 *
 * @param {string} text YAML: each page with its looks, each look with `edge 531, round 93`.
 * @returns {Record<string, Record<string, Record<string, number>>>} By page and look, thousands of pixels by kind.
 */
export function readForms(text) {
  const pages = parseYaml(text) ?? {};
  return Object.fromEntries(
    Object.entries(pages).map(([page, looks]) => [
      page,
      Object.fromEntries(
        Object.entries(looks).map(([look, told]) => [look, Object.fromEntries(told.split(', ').map(part => [part.split(' ')[0], Number(part.split(' ')[1])]))]), // prettier-ignore
      ),
    ]),
  );
}

/**
 * Writes the list.
 *
 * @param {object} pages As {@link readForms} gives it.
 * @returns {string} The text that it reads.
 */
export const formsText = pages =>
  HEAD +
  Object.entries(pages)
    .map(
      ([page, looks]) =>
        `${page}:\n` +
        Object.entries(looks)
          .map(([look, sums]) => `  "${look}": ${KINDS.map(kind => `${kind} ${sums[kind]}`).join(', ')}\n`)
          .join(''),
    )
    .join('');

/**
 * What rose between two lists.
 *
 * @param {object} held What was, as {@link readForms} gives it.
 * @param {object} now What is.
 * @param {object} [options]
 * @param {number} [options.share=0] The share a number may rise by, for two looks at one place are never quite alike.
 * @param {number} [options.least=0] Thousands of pixels it may rise by.
 * @param {boolean} [options.whole=false] Whether a place that is no longer there is told too.
 * @returns {string[]} A line for each.
 */
export function risen(held, now, { share = 0, least = 0, whole = false } = {}) {
  const lines = [];
  for (const [page, looks] of Object.entries(held))
    for (const [look, sums] of Object.entries(looks)) {
      const found = now[page]?.[look];
      if (!found) {
        if (whole) lines.push(`${page} ${look}: left out`);
        continue;
      }
      for (const kind of KINDS)
        if (found[kind] > Math.max(sums[kind] * (1 + share), sums[kind] + least))
          lines.push(`${page} ${look}: ${kind} ${sums[kind]} -> ${found[kind]}`);
    }
  return lines;
}

function measure(held, world) {
  const now = {};
  for (const [page, looks] of Object.entries(held)) {
    if (world && !page.includes(world)) continue;
    const out = mkdtempSync(join(tmpdir(), 'forms-'));
    const { status } = spawnSync('node', ['scripts/page-looks.mjs', page, ...Object.keys(looks), '--forms', '--quality=high', '--wait=5', `--out=${out}`], { stdio: 'inherit' }); // prettier-ignore
    if (status) throw new Error(`natural-forms: ${page} could not be looked at`);
    const files = readdirSync(out).filter(file => file.endsWith('.forms.json'));
    now[page] = {};
    for (const look of Object.keys(looks)) {
      const { table } = JSON.parse(
        readFileSync(
          join(
            out,
            files.find(file => JSON.parse(readFileSync(join(out, file), 'utf8')).look === look),
          ),
          'utf8',
        ),
      );
      now[page][look] = sumsOf(table);
    }
    rmSync(out, { recursive: true });
  }
  return now;
}

function heldOnMain() {
  try {
    const git = (...words) => execFileSync('git', words, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return readForms(git('show', `${git('merge-base', 'HEAD', 'main').trim()}:${LIST}`));
  } catch {
    return {}; // no git here, or the list is new
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.chdir(fileURLToPath(new URL('../', import.meta.url)));
  const words = process.argv.slice(2),
    held = readForms(readFileSync(LIST, 'utf8'));
  let lines;
  if (words.includes('--measure')) {
    const now = measure(
      held,
      words.find(word => !word.startsWith('--')),
    );
    lines = risen(held, now, { share: SHARE, least: LEAST });
    if (words.includes('--lower')) {
      for (const [page, looks] of Object.entries(now))
        for (const [look, sums] of Object.entries(looks))
          for (const kind of KINDS) held[page][look][kind] = Math.min(held[page][look][kind], sums[kind]);
      writeFileSync(LIST, formsText(held));
    }
  } else lines = risen(heldOnMain(), held, { whole: true });
  for (const line of lines) console.error(`natural-forms: ${line}`);
  if (lines.length) {
    console.error('natural-forms: these rose: wear the edges (wornParts), round what is round, bend what turns (docs/make-a-new-kind.md)');
    process.exit(1);
  }
  console.log('natural-forms: nothing has grown more geometric');
}
