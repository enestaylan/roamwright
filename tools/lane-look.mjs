// Looks at what a branch of a world changed, once, the same way for every branch: a small random set of its changed films and places, a sheet of what
// was seen, and each movement fault by its body, its second and its measure. What was looked at is noted, and left out of the next look unless asked
// for again.
//
//   import { runLaneLook } from 'roamwright/tools/lane-look.mjs';
//   await runLaneLook({ argv: process.argv.slice(2), plan, start, driver, reviewOf: tree => `${tree}/review`, buildFirst: 'run make dev first' });
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { mergeSeen, runPart } from './look-parts.mjs';

const require = createRequire(import.meta.url);
const { lookedLine, readLooked, splitLooks } = require('./look-picker.cjs');
const { lookSummary, writeLookReport } = require('./look-run.cjs');

const PARTS = 3, // browsers side by side
  OPENING = 2; // what opening an address costs, in looks at a film

const USAGE = `usage: look <checkout> [id ...] [--again <id>]... [--most=3] [--seed=<text>] [--since=<commit>] [--review=<folder>] [--as-phone] [--list]`;

/**
 * What the command line asks for.
 *
 * @param {string[]} argv
 * @param {string} [usage] What a wrong one is answered with.
 * @returns {{ tree: string, ids: string[], again: string[], most: number, seed: string, since: string, review: string, phone: boolean, list: boolean }}
 *   What to look at, how, and where it is written.
 */
export function parseLookArgs(argv, usage = USAGE) {
  const args = { ids: [], again: [], most: 3, seed: '', since: '', review: '', phone: false, list: false },
    typed = [];
  for (let i = 0; i < argv.length; i++) {
    const [flag, value] = argv[i].split('=');
    if (flag === '--again') args.again.push(...(value || argv[++i] || '').split(',').filter(Boolean));
    else if (flag === '--most' && +value > 0) args.most = +value;
    else if (['--seed', '--since', '--review'].includes(flag) && value) args[flag.slice(2)] = value;
    else if (flag === '--as-phone') args.phone = true;
    else if (flag === '--list') args.list = true;
    else if (flag.startsWith('--')) throw new Error(`unknown option ${argv[i]}\n${usage}`);
    else typed.push(argv[i]);
  }
  if (!typed.length || (argv.includes('--again') && !args.again.length)) throw new Error(usage);
  return { tree: typed[0], ...args, ids: typed.slice(1) };
}

/** One sheet and one list of what every browser saw, drawn here: it is a canvas, with no world in it. */
async function report(driver, seen, files) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell });
  try {
    return await writeLookReport(browser, seen, files);
  } finally {
    await driver.closeBrowser(browser);
  }
}

/**
 * Plans the look, runs it side by side, and writes `sheet.jpg`, `look.txt` and `looked.txt` into the review folder. A fault sets the process's exit
 * code to 1.
 *
 * @param {object} world
 * @param {string[]} world.argv The command line, as {@link parseLookArgs} reads it.
 * @param {(tree: string, args: object) => Promise<object[]>} world.plan What to look at: for each its `name` and `why` it was taken, and what a look
 *   takes (look-run.cjs), with its `cost`. It is given the words of the command, the `seed`, and what was `looked` at already.
 * @param {(tree: string, words: string[], place: object) => object} world.start How the checkout's look tool is run ({@link runPart}).
 * @param {object} world.driver The page driver: the sheet is drawn here, on a canvas with no world in it.
 * @param {(tree: string) => string} world.reviewOf The folder a checkout's look is written to, unless one is named.
 * @param {string} [world.slot] The checkout's slot; its folder's name when none is given.
 * @param {string|number} [world.port=8999]
 * @param {string} [world.buildFirst='build it first'] What is said when the checkout has no page.
 * @returns {Promise<void>}
 */
export async function runLaneLook({ argv, plan, start, driver, reviewOf, slot, port = 8999, buildFirst = 'build it first' }) {
  const args = parseLookArgs(argv),
    tree = fs.realpathSync(args.tree),
    began = Date.now();
  const lane = path.basename(tree),
    review = path.resolve(args.review || reviewOf(tree)),
    list = path.join(review, 'looked.txt');
  const looked = readLooked(fs.existsSync(list) ? fs.readFileSync(list, 'utf8') : ''),
    head = execFileSync('git', ['-C', tree, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    seed = args.seed || `${head} ${looked.size}`;
  const looks = await plan(tree, { ...args, looked, seed });
  if (!looks.length) return console.log('look: nothing changed that was not looked at already (--again <id> looks once more)');
  for (const { name, why } of looks) console.log(`look: ${name} (${why})`);
  if (args.list) return;
  if (!fs.existsSync(path.join(tree, 'index.html'))) throw new Error(`no build in ${lane}: ${buildFirst}`);

  fs.mkdirSync(review, { recursive: true });
  // the sheet and the list hold all the lane looked at, not only this run's: nobody looks again
  const out = path.join(review, 'look'),
    kept = path.join(out, 'seen.json'),
    before = fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept, 'utf8')) : { runs: 0, seen: [] },
    run = before.runs + 1;
  const parts = await Promise.all(
    splitLooks(looks, PARTS, OPENING).map((share, i) =>
      runPart(share, i + 1, { slot: slot || lane, port, out, run, phone: args.phone, start: (words, place) => start(tree, words, place) }),
    ),
  );
  const seen = parts.flatMap(part => part.seen);
  if (seen.length) {
    const all = mergeSeen(before.seen, seen);
    await report(driver, all, { from: out, sheet: path.join(review, 'sheet.jpg'), list: path.join(review, 'look.txt') });
    fs.writeFileSync(kept, JSON.stringify({ runs: run, seen: all }, null, 1));
    console.log(seen.map(lookSummary).join('\n'));
  }
  // noted once it was seen: a browser that failed leaves its share to be looked at yet
  const notes = looks.filter(({ name }) => !looked.has(name) && seen.some(entry => entry.name === name && !entry.failed));
  if (notes.length) fs.appendFileSync(list, notes.map(lookedLine).join('\n') + '\n');
  const failed = parts.map(part => part.error).filter(Boolean),
    faults = seen.reduce((sum, entry) => sum + entry.faults.length, 0);
  for (const error of failed) console.error('look: ' + error);
  console.log(`look: ${seen.length} of ${looks.length} seen, ${faults} faults, ${((Date.now() - began) / 1000).toFixed(0)} s; look at ${path.join(review, 'sheet.jpg')}`); // prettier-ignore
  if (failed.length || faults) process.exitCode = 1;
}
