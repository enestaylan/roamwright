/**
 * What is worked out once in a script and kept, by its name: so that one worker of a page can hand it to the others, and none works it out again.
 *
 * ```js
 * const circle = n => keptOnce(`circle ${n}`, () => Float32Array.from({ length: n }, (_, i) => Math.sin((i / n) * 2 * Math.PI)));
 * const things = keptBy(() => circle(64)); // in one worker: goes to the page as a message, and from it to the others
 * takeKept(things); // in another: circle(64) is there
 * ```
 *
 * @level matter
 * @need a table that every worker needs, worked out by one of them
 * @module
 */
const kept = new Map();
let asked = null; // while `keptBy` listens: what was asked for

/**
 * Gives a thing, worked out when it is first asked for in this script.
 *
 * @template T
 * @param {string} name What tells it from every other in the whole script: whoever makes another thing takes another name.
 * @param {() => T} make Works it out, the same each time: arrays, numbers, words, maps and plain objects of them, no functions, so that it can go from one worker to another.
 * @returns {T} It is everybody's: not to be written to.
 */
export function keptOnce(name, make) {
  let thing = kept.get(name);
  if (thing === undefined) kept.set(name, (thing = make()));
  asked?.set(name, thing);
  return thing;
}

/**
 * Copies of all that some work asked {@link keptOnce} for, by name, to be sent away: what this script keeps stays here.
 *
 * @param {() => void} work
 * @returns {Record<string, unknown>}
 */
export function keptBy(work) {
  asked = new Map();
  try {
    work();
    return structuredClone(Object.fromEntries(asked));
  } finally {
    asked = null;
  }
}

/**
 * Takes over what another script worked out. What is here already stays.
 *
 * @param {Record<string, unknown> | null} things As {@link keptBy} gave them.
 */
export function takeKept(things) {
  for (const [name, thing] of Object.entries(things ?? {})) if (!kept.has(name)) kept.set(name, thing);
}
