/**
 * Which sets are a change's own, by land, and how much each land's sets use of what it touched: for a check that looks only where a change can be
 * seen. A changed module that at most a few sets use gives it those sets; one that more use gives it only the sets it builds itself, and is named
 * as wide: what it does to the rest is seen on a sample. A registry that only joins the change's new modules to its lists gives none. Nothing
 * outside `src/` and no change of the engine is any set's own.
 * @module
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const { changedFiles, idsReached, joinsOf, sourcesOf, usersOf } = createRequire(import.meta.url)('./set-reach.cjs');

/**
 * The sets that are the changed files' own.
 * @param {object} sets Every set and what builds it, as `readSets` gives them.
 * @param {string[]} touched The changed files.
 * @param {{ few?: number, joins?: Set<string>, raisesLand?: RegExp }} [options] How many sets may use a file for them to be its own, and the files that
 * only join others and are left out; `raisesLand`: the modules that raise a land with its towns.
 * @returns {{ own: Map<string, object>, wide: string[] }} `own`, by file: { ids, loops: [[declaration, its ids that use the file]],
 * land: a land is built with it }; `wide`: the files more sets use.
 */
export function ownSets(sets, touched, { few = sets.how.few, joins = new Set(), raisesLand = null } = {}) {
  const { entries, loops } = sets,
    own = new Map(),
    wide = [];
  const builtBy = (file, reached) => {
    const uses = modules => [...modules].some(module => reached.has(module));
    return {
      ids: [...entries].filter(([, modules]) => uses(modules)).map(([id]) => id),
      loops: loops.filter(({ modules }) => uses(modules)).map(loop => [loop, idsReached(sets, loop, [file], reached)]),
    };
  };
  for (const file of touched) {
    if (joins.has(file)) continue;
    const reached = usersOf(sets, [file], joins);
    let built = builtBy(file, reached);
    if (built.ids.length + built.loops.length > few) {
      wide.push(file);
      built = builtBy(file, new Set([file]));
    }
    own.set(file, { ...built, land: !!raisesLand && [...reached].some(module => raisesLand.test(module)) });
  }
  return { own, wide };
}

/** @typedef {object} OwnWorld What a world says of its sets, beside how it writes them (`setReachOf`).
 * @property {ReturnType<typeof import('./set-reach.cjs').setReachOf>} reach
 * @property {(name: string) => string | null | undefined} landOf The land a place stands on: null for one of a room or a vision, undefined for a
 *   name that is no place.
 * @property {(word: string) => boolean} isLand Whether a word names a land.
 * @property {RegExp} raisesLand The modules that raise a land with its towns.
 */

/**
 * What a change can alter, for whoever picks the places to look at.
 * @param {OwnWorld} world
 * @param {string[]} args The tree, its base, the engine's tree and its base.
 * @returns {object} `own`: `{ land: [id, ...] }`, the change's own sets by the land they stand on (for one declared in a loop, the words of the
 *   loop's data that may be its id); `rooms`: its own that stand on no land; `lands`: the lands each changed module's own sets stand on, for one
 *   no land itself is built with; `wide`: the changed modules more than a few sets use; `joins`: those that only join its new modules to a list;
 *   `points`: each land's share of what the changed builders raise.
 */
export function analyzeOwnSets({ reach, landOf, isLand, raisesLand }, [tree, base, engine = null, engineBase = 'main']) {
  const sets = reach.readSets(tree),
    touched = sourcesOf(changedFiles(tree, base), sets),
    joins = joinsOf(tree, base, sets, touched),
    wordsOf = file => [...fs.readFileSync(path.join(tree, file), 'utf8').matchAll(/['"](\w+)['"]/g)].map(m => m[1]),
    landsNamed = words => [...new Set(words.map(word => (isLand(word) ? word : landOf(word))).filter(Boolean))];
  const { own, wide } = ownSets(sets, touched, { joins, raisesLand });
  const landsOf = id => {
    const { place, file } = sets.places.get(id),
      land = landOf(place);
    return land === undefined ? landsNamed(wordsOf(file)) : [land].filter(Boolean);
  };
  const byLand = {},
    lands = {},
    rooms = new Set();
  for (const [file, { ids, loops, land }] of own) {
    const stand = [...ids.map(id => [landsOf(id), [id]]), ...loops.map(([loop, some]) => [landsNamed(loop.words), some])];
    for (const [on, some] of stand) {
      if (!on.length) for (const id of some) rooms.add(id);
      for (const land of on) for (const id of some) (byLand[land] ??= new Set()).add(id);
    }
    const all = new Set(stand.flatMap(([on]) => on));
    if (all.size && !land && !wide.includes(file)) lands[file] = [...all];
  }
  const points = {};
  for (const [module, share] of reach.reachedBuilders({ tree, base, engine, engineBase })) {
    const built = [...sets.entries].filter(([, modules]) => modules.has(module)).flatMap(([id]) => landsOf(id));
    for (const { modules, words } of sets.loops) if (modules.has(module)) built.push(...landsNamed(words));
    const some = new Set(built);
    for (const land of some) points[land] = (points[land] ?? 0) + share / some.size;
  }
  const listed = Object.fromEntries(Object.entries(byLand).map(([land, ids]) => [land, [...ids]]));
  return { own: listed, rooms: [...rooms], lands, wide, joins: [...joins], points };
}
