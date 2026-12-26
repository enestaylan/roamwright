// How long each stretch of a building lasts between two breaths, in Node and without a page: which part holds a frame, before a page is asked
// (set-cost.cjs measures the frame itself). A builder takes a space and `breathe`, which it awaits wherever the page may draw a frame.
//
//   import { timeBreaths } from 'roamwright/tools/build-breaths.mjs';
//   await timeBreaths('buildMill', buildMill, space, { over: 8 });
import { createHash } from 'node:crypto';

/**
 * Every number drawn under a group, in the order it is drawn, as a hash.
 *
 * @param {import('three').Object3D} group
 * @returns {string} 16 digits.
 */
export function hashOfDrawn(group) {
  const hash = createHash('sha256');
  group.updateMatrixWorld(true);
  group.traverse(({ name, matrixWorld, geometry, instanceMatrix }) => {
    hash.update(name + matrixWorld.elements.join());
    for (const { array } of [...Object.values(geometry?.attributes ?? {}), geometry?.index, instanceMatrix].filter(Boolean))
      hash.update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
  });
  return hash.digest('hex').slice(0, 16);
}

/**
 * Runs a builder twice and prints its stretches: the first time with the code still cold, as a visitor's is, and again.
 *
 * @param {string} name What it is called.
 * @param {(space: object, breathe: () => Promise<void>) => Promise<void>} build
 * @param {{ group: object }} space What it builds into.
 * @param {object} [options]
 * @param {number} [options.over=8] Stretches longer than this, in ms, are told one by one, each with the line it ended at.
 * @param {boolean} [options.hash=false] Prints {@link hashOfDrawn} of everything it made the second time.
 * @returns {Promise<number[]>} The longest stretch of each time, in ms.
 */
export async function timeBreaths(name, build, space, { over = 8, hash = false } = {}) {
  const longest = [];
  for (const again of [false, true]) {
    const stretches = [],
      before = new Set(space.group.children);
    let from = performance.now();
    const breathe = async () => {
      stretches.push([performance.now() - from, new Error().stack.split('\n')[2].replace(/.*\/(.*?)\)?$/, '$1')]);
      await new Promise(done => setImmediate(done));
      from = performance.now();
    };
    await build(space, breathe);
    stretches.push([performance.now() - from, 'the end']);
    longest.push(Math.max(...stretches.map(([ms]) => ms)));
    console.log(
      `${name}, ${again ? 'again' : 'the first time'}: ${stretches.length} stretches, the longest ${longest.at(-1).toFixed(1)} ms`,
    );
    for (const [ms, until] of stretches) if (ms > over) console.log(`  ${ms.toFixed(1)} ms until ${until}`);
    if (again && hash) for (const made of space.group.children) if (!before.has(made)) console.log(`  ${hashOfDrawn(made)} ${made.name}`);
  }
  return longest;
}
