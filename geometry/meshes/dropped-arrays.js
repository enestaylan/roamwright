/**
 * Says in clear words that somebody reads numbers of a shape that the page has let go of: only the graphics card has them then, and what
 * three.js itself says of it ("Cannot read properties of null") names neither the shape's part nor what to do.
 *
 * ```js
 * const { array } = geometry.attributes.position;
 * numbersOf(geometry.attributes.position) === array; // while the page has them; afterwards it throws, and says how they are kept
 * ```
 *
 * @level matter
 * @need to be told which shape's numbers are gone from the page, and how they are kept, instead of an error about null
 * @module
 */
import { BufferAttribute, InterleavedBuffer, InterleavedBufferAttribute } from 'three';

const READS = ['getComponent', 'getX', 'getY', 'getZ', 'getW', 'clone', 'toJSON'],
  WRITES = ['set', 'copyAt', 'setComponent', 'setX', 'setY', 'setZ', 'setW', 'setXY', 'setXYZ', 'setXYZW'],
  KINDS = [BufferAttribute, InterleavedBuffer, InterleavedBufferAttribute];
const told = new WeakSet();
let isWatching = false;

function wordsFor(attribute, done) {
  const { name, count, itemSize, stride, isInterleavedBuffer } = attribute;
  return `${name ? `"${name}", ` : ''}${count} corners of ${isInterleavedBuffer ? stride : itemSize} numbers each, ${done} after the page let go of them: only the graphics card has them. Call \`keepArrays(mesh)\` (geometry/meshes) before the mesh is first drawn, or read them while it is built.`;
}

/**
 * The numbers of an attribute, for who reads its array itself.
 *
 * @param {import('three').BufferAttribute | import('three').InterleavedBufferAttribute | import('three').InterleavedBuffer} attribute
 * @returns {ArrayLike<number>}
 * @throws {Error} Once the page has let go of them.
 */
export function numbersOf(attribute) {
  if (attribute.array === null) throw new Error(wordsFor(attribute, 'read'));
  return attribute.array;
}

function guard(own, done) {
  // five are the most any of them takes; named, for they are called once a corner
  return function guarded(a, b, c, d, e) {
    if (this.array === null) throw new Error(wordsFor(this, done));
    return own.call(this, a, b, c, d, e);
  };
}

/**
 * From now on three.js's own ways to read and write an attribute say so too: a ray, a bound, a copy, a baked matrix. Whoever lets go of an array calls it; the first call
 * counts. To mark a dropped array as changed is told once in the console: nothing of the change would ever be drawn.
 */
export function watchDropped() {
  if (isWatching) return;
  isWatching = true;
  for (const { prototype } of KINDS) {
    for (const [names, done] of [
      [READS, 'read'],
      [WRITES, 'written'],
    ])
      for (const name of names) if (Object.hasOwn(prototype, name)) prototype[name] = guard(prototype[name], done);
    if (prototype === InterleavedBufferAttribute.prototype) continue; // it hands the mark on to its buffer
    const { set } = Object.getOwnPropertyDescriptor(prototype, 'needsUpdate');
    Object.defineProperty(prototype, 'needsUpdate', {
      configurable: true,
      set(value) {
        if (value === true && this.array === null && !told.has(this)) {
          told.add(this);
          console.error(wordsFor(this, 'marked as changed'));
        }
        set.call(this, value);
      },
    });
  }
}
