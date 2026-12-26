// Judges how everybody moves in every film of a world from end to end, by numbers and without a picture: what a look at three films cannot tell, the
// count of faulty films over the whole set and the worst of them by cause.
//
//   import { runMovementAll } from 'roamwright/tools/movement-all.mjs';
//   await runMovementAll({ argv: process.argv.slice(2), planFilms, planRooms, start, driver });
//
// The words: <checkout> <folder> [film ...] [--browsers=3] [--wood] [--rooms] [--sample=30 --seed=1]
// `--wood` tells only which part of whom is inside which table, bench, bed or rail, how deep and for how long (furniture-check.cjs);
// `--rooms` walks through every room too, where its own people are; `--sample` takes so many of all by seed, of the films only those in which
// anybody sits. It writes <folder>/movement.json as it goes and <folder>/movement.txt at the end. A film already in movement.json is not played
// again unless it is named; delete the folder to begin anew.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { mergeSeen, runPart } from './look-parts.mjs';

const require = createRequire(import.meta.url),
  { seededRandom, splitLooks } = require('./look-picker.cjs'),
  { scoreLine } = require('./movement-score.cjs');

const SHARE = 900, // seconds of film a browser is given at a time: a run that fails costs no more,
  WOOD_SHARE = 3000, // and where furniture alone is judged, which takes a tenth of the film's own time
  LONGEST = 8 * 3600, // seconds all the shares may take together, most of them in the line for a turn: each has a limit of its own
  OPENING = 60; // what opening an address costs, in seconds of film

/**
 * The films in shares, those that open by the same address together.
 * @param {object[]} films Each with its `cost` in seconds.
 * @param {number} [share] About how many seconds a share is to take.
 * @returns {object[][]}
 */
export function sharesOf(films, share = SHARE) {
  const cost = films.reduce((sum, film) => sum + film.cost, 0);
  return splitLooks(films, Math.max(1, Math.ceil(cost / share)), OPENING);
}

/**
 * So many of the films by seed, of those in which anybody sits.
 * @param {object[]} films
 * @param {number} most How many; all of them for 0.
 * @param {number|string} seed
 * @returns {object[]}
 */
export function sampled(films, most, seed) {
  if (!most) return films;
  const random = seededRandom(`${seed} sample`);
  return films
    .filter(({ sits }) => sits)
    .map(film => [random(), film])
    .sort((a, b) => a[0] - b[0])
    .slice(0, most)
    .map(([, film]) => film);
}

/**
 * What was found, in lines: the counts, the films by the score of their movement, then each fault by its kind.
 * @param {object[]} seen Each film's `name`, `faults` and `score`.
 * @returns {string}
 */
export function movementReport(seen) {
  const found = seen.flatMap(({ name, faults }) => faults.map(fault => ({ film: name, ...fault }))),
    faulty = seen.filter(({ faults }) => faults.length),
    kinds = Map.groupBy(found, ({ kind }) => kind),
    scored = seen.filter(({ score }) => score).sort((a, b) => a.score.film - b.score.film),
    lines = [`${faulty.length} of ${seen.length} films with a fault, ${found.length} faults${scored.length ? `; movement ${(scored.reduce((sum, { score }) => sum + score.film, 0) / scored.length).toFixed(0)} of 100 on the whole` : ''}`]; // prettier-ignore
  if (scored.length)
    lines.push('', 'The films by their score, the lowest first:', ...scored.map(({ name, score }) => `  ${name}: ${scoreLine(score)}`));
  for (const [kind, list] of [...kinds].sort((a, b) => b[1].length - a[1].length)) {
    lines.push('', `${kind}: ${list.length} in ${new Set(list.map(({ film }) => film)).size} films`);
    for (const { film, t, body, measure } of list.sort((a, b) => a.film.localeCompare(b.film)))
      lines.push(`  ${film} ${t.toFixed(1)} s  ${body}: ${measure}`);
  }
  return lines.join('\n') + '\n';
}

/**
 * Judges them all, share by share.
 *
 * @param {object} world
 * @param {string[]} world.argv The words, above.
 * @param {(tree: string, ids: string[]) => Promise<object[]>} world.planFilms A look's entries for every film, or for those of `ids`: each with its
 *   `cost` in seconds, and `sits` when anybody in it sits.
 * @param {(tree: string, seed: string|number) => Promise<object[]>} [world.planRooms] The same for every room, for `--rooms`.
 * @param {(tree: string, words: string[], place: object) => object} world.start How the checkout's look tool is run ({@link runPart}).
 * @param {object} world.driver The page driver.
 * @param {string} [world.slot] The checkout's slot; its folder's name when none is given.
 * @param {string|number} [world.port=8999]
 * @returns {Promise<void>}
 */
export async function runMovementAll({ argv, planFilms, planRooms, start, driver, slot, port = 8999 }) {
  const [tree, folder, ...rest] = argv,
    ids = rest.filter(arg => !arg.startsWith('--')),
    option = (name, other) => (rest.find(arg => arg.startsWith(`--${name}=`)) ?? `=${other}`).split('=')[1],
    browsers = +option('browsers', 3),
    sample = +option('sample', 0),
    wood = rest.includes('--wood');
  if (!tree || !folder) throw new Error('usage: movement-all <checkout> <folder> [film ...] [--browsers=3]');
  driver.longRun(LONGEST);
  const root = fs.realpathSync(tree),
    out = path.resolve(folder),
    kept = path.join(out, 'movement.json');
  fs.mkdirSync(out, { recursive: true });
  let seen = fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept, 'utf8')) : [];
  const wanted = [...(await planFilms(root, ids)), ...(rest.includes('--rooms') ? await planRooms(root, option('seed', 1)) : [])];
  const done = new Set(ids.length ? [] : seen.filter(entry => !entry.failed).map(({ name }) => name)),
    shares = sharesOf(
      sampled(wanted, sample, option('seed', 1)).filter(({ name }) => !done.has(name)),
      wood ? WOOD_SHARE : SHARE,
    ),
    place = { slot: slot || path.basename(root), port };
  let next = 0;
  async function browser(part) {
    while (next < shares.length) {
      const run = ++next,
        { seen: now, error } = await runPart(shares[run - 1], part, {
          ...place,
          out,
          run,
          wood,
          start: (words, at) => start(root, words, at),
        });
      seen = mergeSeen(seen, now);
      fs.writeFileSync(kept, JSON.stringify(seen));
      console.log(`share ${run} of ${shares.length}: ${now.length} of ${shares[run - 1].length} films${error ? '; ' + error : ''}`);
    }
  }
  await Promise.all(Array.from({ length: browsers }, (_, i) => browser(i + 1)));
  fs.writeFileSync(path.join(out, 'movement.txt'), movementReport(seen));
  console.log(movementReport(seen).split('\n')[0]);
}
