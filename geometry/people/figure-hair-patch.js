/**
 * Hair laid on a figure as patches of points and triangles, each point weighted to the figure's bones (between the head and
 * the body below the nape, or as a skin function says), and the masses of hair (shells over the skull) built that way.
 * @module
 */
import { createHairShells, massOf as createMass, placeHairShell, roundPole } from './hair-shell.js';
import { POINT, packHairPatch } from './hair-patch.js';
import { sstep } from '../../math/numbers/scalar.js';
import { HEAD, JAW, ROOT } from '../bodies/figure-bones.js';
import { SKULL } from './head-presets.js';
import { sculptMesh } from './figure-sculpt.js';

const NECK = [1.4, 1.5], // heights between which hair goes over from the body to the head
  JAW_LEAST = 0.004; // the least share of the jaw worth a third bone

/**
 * Adds a patch of hair to a figure's builder: its points weighted to the head and the root by height, or by `skin`.
 * @param {object} body - The figure's geometry builder.
 * @param {Float32Array|number[]} points - The patch's points, POINT numbers each (figure-hair-patch.js).
 * @param {number[]} triangles - Its triangles, as corners.
 * @param {Function|null} [skin=null] - `skin(p)` sets its own `bone`, `other`, `weight` and `jaw` share for point p.
 */
function hairPatch(body, points, triangles, skin = null) {
  const first = body.count / 3,
    originalTag = body.tv;
  const corners = packHairPatch(points, triangles, (start, tag) => {
    body.tv = tag;
    if (skin) skin(start);
    body.raw(
      points[start],
      points[start + 1],
      points[start + 2],
      points[start + 3],
      points[start + 4],
      points[start + 5],
      points[start + 6],
      points[start + 7],
      points[start + 8],
      skin ? skin.bone : HEAD,
      skin ? skin.other : ROOT,
      skin ? skin.weight : sstep(NECK[0], NECK[1], points[start + 1]),
    );
    if (skin && skin.jaw > JAW_LEAST) body.third(JAW, skin.jaw);
  });
  body.tv = originalTag;
  body.triangles(first, corners);
}
/** The shell of short hair of a cut, made once for each cut (`createHairShells`). */
const shellOf = createHairShells(sculptMesh);
/**
 * A mass of hair over the figure's skull (hair-shell.js `massOf`, with SKULL).
 * @param {object} options - The mass's options.
 * @returns {object} The mass.
 */
const massOf = options => createMass({ ...options, skull: SKULL });
/**
 * Lays a shell of hair over a head and adds it to the figure.
 * @param {object} fig - The figure being built.
 * @param {object} head - Its head (figure-head.js).
 * @param {object} shell - The shell (shellOf).
 * @param {number[]} colour - The hair's colour.
 */
function growMass(fig, head, shell, colour) {
  const { points, triangles } = placeHairShell(shell, head.place, colour);
  hairPatch(fig.body, points, triangles);
}
export { POINT, growMass, hairPatch, massOf, roundPole, shellOf };
