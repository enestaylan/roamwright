/**
 * Loose stones among what is built. A material made for walls lays its courses and joints over whatever is drawn with it, so that a
 * boulder heaped into the same shape as a wall, or the stones round a hearth, stood there cut into blocks. Told which material natural
 * rock has beside a wall's own, a builder's stones are drawn with that one.
 *
 * ```js
 * const masonry = new THREE.MeshStandardMaterial({ vertexColors: true }),
 *   rock = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
 * drawStonesWith(masonry, rock);
 * ```
 *
 * @level matter
 * @need boulders in a wall's mesh drawn as rock, not cut into its courses
 * @module
 */

import { atOnce, isWork } from '../../runtime/frames/in-steps.js';
import { looseStones, noteLooseStones, noteStones, stonesNoted } from './stone-family.js';

const rockBeside = new WeakMap(); // a wall's material -> the rock that stones are drawn with beside it

/**
 * Has the stones among what is drawn with one material drawn with another.
 *
 * @template {import('three').Material} T
 * @param {T} walls - What the walls are drawn with. A copy of it is told anew.
 * @param {import('three').Material} rock - What the stones are drawn with. It reads no `aTag`.
 * @returns {T} `walls`.
 */
export function drawStonesWith(walls, rock) {
  rockBeside.set(walls, rock);
  return walls;
}

// Attributes a stone has. A shape with others (bones, seams, paint) is of a piece with what it is built into.
const OWN = ['position', 'normal', 'color', 'aTag'],
  UNSEEN = 'aTag', // what a wall's material reads of a vertex, and rock does not
  APART = ['sphere', 'index']; // the ball round the whole, which is neither's, and the triangles' corners, which are not a vertex's

// The triangles of what is built and of the stones (`ranges`), whose vertices are counted anew in either. Nothing where they come one after another.
function partIndex(index, count, ranges) {
  const own = new Uint32Array(count), // each vertex's place in the part it goes to
    lies = new Uint8Array(count);
  for (let i = 0; i < ranges.length; i += 2) lies.fill(1, ranges[i] / 3, ranges[i + 1] / 3);
  const past = [0, 0];
  for (let i = 0; i < count; i++) own[i] = past[lies[i]]++;
  const corners = [[], []];
  for (const vertex of index) corners[lies[vertex]].push(own[vertex]);
  return corners.map((list, k) =>
    list.length === past[k] && list.every((vertex, i) => vertex === i) ? null : new (past[k] > 65535 ? Uint32Array : Uint16Array)(list),
  );
}

/**
 * A builder's arrays (`GB.parts`) as two: what is built, and the stones lying among it.
 *
 * @param {object} parts - The arrays by name; they are not changed.
 * @returns {{ built: object | null, stones: object } | null} Either's arrays, `built` null where there are only stones; null where
 *   there is no stone, or none that can be told apart. The stones that may be let down into their ground are noted anew.
 */
export function partStones(parts) {
  const ranges = looseStones(parts.position),
    names = Object.keys(parts).filter(name => parts[name] && !APART.includes(name));
  if (!ranges || names.some(name => !OWN.includes(name))) return null;
  const numbers = parts.position.length;
  let among = 0; // how many of the numbers are stones'
  for (let i = 0; i < ranges.length; i += 2) among += ranges[i + 1] - ranges[i];
  const built = among < numbers ? {} : null,
    stones = {};
  for (const name of names) {
    const from = parts[name],
      share = from.length / numbers, // of a position's numbers, that this attribute has
      loose = name === UNSEEN ? null : (stones[name] = new from.constructor(among * share));
    if (built) built[name] = new from.constructor((numbers - among) * share);
    let past = 0,
      laid = 0;
    for (let i = 0; i <= ranges.length; i += 2) {
      const first = ranges[i] ?? numbers,
        end = ranges[i + 1] ?? numbers;
      built?.[name].set(from.subarray(past * share, first * share), (past - laid) * share);
      loose?.set(from.subarray(first * share, end * share), laid * share);
      laid += end - first;
      past = end;
    }
  }
  if (parts.index) {
    const [standing, lying] = partIndex(parts.index, numbers / 3, ranges);
    if (built && standing) built.index = standing;
    if (lying) stones.index = lying;
  }
  const settling = stonesNoted(parts.position);
  if (settling) {
    const free = new Set(settling.filter((_, i) => i % 2 === 0)),
      moved = [];
    for (let i = 0, laid = 0; i < ranges.length; laid += ranges[i + 1] - ranges[i], i += 2)
      if (free.has(ranges[i])) moved.push(laid, laid + ranges[i + 1] - ranges[i]);
    if (moved.length) noteStones(stones.position, moved);
  }
  noteLooseStones(stones.position, [0, among]);
  return { built, stones };
}

/**
 * A builder's arrays as a mesh, the stones among them drawn as rock where the material has rock beside it ({@link drawStonesWith}).
 *
 * @param {object} parts - The arrays by name.
 * @param {import('three').Material} material
 * @param {(parts: object, material: import('three').Material) => import('three').Mesh} meshOf - Makes the one mesh, or each of the two.
 * @returns {import('three').Mesh} The mesh of what is built, which carries that of its stones; the stones' own where there is nothing else.
 */
export function meshWithStones(parts, material, meshOf) {
  return atOnce(meshWithStonesWork(parts, material, meshOf));
}

/**
 * Split the same meshes as {@link meshWithStones}, letting either mesh take several steps.
 * @param {object} parts The arrays by name.
 * @param {import('three').Material} material The material of the building.
 * @param {Function} meshOf Takes arrays and a material and gives a mesh or work returning one.
 * @returns {Generator<void, import('three').Mesh>} Work returning the parent mesh.
 */
export function* meshWithStonesWork(parts, material, meshOf) {
  function* make(arrays, drawnWith) {
    const mesh = meshOf(arrays, drawnWith);
    return isWork(mesh) ? yield* mesh : mesh;
  }
  const rock = rockBeside.get(material),
    split = rock ? partStones(parts) : null;
  if (!split) return yield* make(parts, material);
  const stones = yield* make(split.stones, rock);
  return split.built ? (yield* make(split.built, material)).add(stones) : stones;
}
