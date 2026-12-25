/**
 * A head of one's own: a face, its eyes, its hair and its beard put together, each of which may be told something of its own, or have another in
 * its place. It stands on the foot of its neck, for a statue, a doll, a puppet, or a people whose bodies are your own.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { head } from 'roamwright/geometry/people/head-part.js';
 *
 * const into = new GeometryBuilder();
 * head(into, { skin: 0x3f6fae, hairColour: 0xe8e4da, cut: 'long', earPoint: 1, eyes: { iris: 0xc9a13b } });
 * head(into, { age: 65, beardCut: 'full', grey: 0.6, hair: null, seed: 7 }); // an old man, bald
 * ```
 *
 * @level part
 * @need a head with its face, eyes, hair and beard, in any skin
 * @module
 */
import { assemble } from '../builder/assemble.js';
import { eye } from './eye-part.js';
import { face } from './face-part.js';
import { beard, hair } from './hair-part.js';

/** What a head is made of, and on which joint each stands: change a row, or add your own (`{ part: horn, on: 'face.brow' }`). */
const HEAD_PARTS = Object.freeze({
  face: { part: face },
  eyes: { part: eye, on: 'face.eyes' },
  hair: { part: hair, on: 'face.scalp' },
  beard: { part: beard, on: 'face.jaw' },
});

/**
 * Builds a head.
 *
 * @param {object} into The builder.
 * @param {object} [options] The words of its parts: `skin`, `age`, `build`, `fem`, `traits`, `cut`, `beardCut`, `hairColour` … go to each that takes them (face-part.js,
 *   hair-part.js, eye-part.js); the name of a part changes that alone, `{ eyes: { pupil: 'slit' } }`, puts another `part` in its place, or leaves it out
 *   with null. `at`, `bone`, `detail` and `seed` as every part takes them.
 * @param {object} [parts] What it is made of, in place of `HEAD_PARTS`.
 * @returns {Object<string, object>} The joints of each part by its name: a hat stands on `face.crown`, a horn on `face.brow`.
 */
function head(into, options = {}, parts = HEAD_PARTS) {
  const { seed = 1, face: own } = options,
    // a head without its hair shows no roots of it either
    bare = { ...(options.hair === null ? { cut: 'none' } : {}), ...(options.beard === null ? { beardCut: 'none' } : {}) };
  return assemble(into, parts, { ...options, ...bare, face: own === null ? null : { seed, ...own } });
}

export { HEAD_PARTS, head };
