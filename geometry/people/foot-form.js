/**
 * A bare foot as one skin (creature-field.js, creature-net.js): made once for each number of toes and each level of detail, and kept.
 *
 * It lies as foot-solid.js has it: a right one, its great toe toward +x, the ground at y = 0 and the shin's line at z = 0.
 * @level part
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { creatureNet, latticeLines, settle } from '../bodies/creature-net.js';
import { relax, turnEdges } from '../meshes/mesh-even.js';
import { thinMesh } from '../meshes/mesh-thin.js';
import { cutMesh } from './cloth-cut.js';
import { footSolid } from './foot-solid.js';

/** How high over the ground the shin is cut off (metres, of a grown man's). */
const ANKLE = 0.128;
const ASIDE = 0.2,
  SPACING = 0.0024,
  FINENESS = [5600, 1200, 240], // triangles, by the level of detail
  FACED = [0.0018, 0.003, 0.02], // over how much of the foot the way it faces is read there (metres): a few large triangles would show each bone and
  //   hollow a point happens to lie on as a facet
  TOES_CARE = 24, // how much more a toe's form matters than the heel's
  NAIL = { rows: 5, cols: 7, long: 0.98, broad: 0.68, ends: 0.55, off: 0.0009 }; // a nail's plate: its points, its size and how far on it ends in shares of the toe's thickness, and how far off the skin it lies (metres), which is not quite the field's once it is thinned

function* drawn(field) {
  const { box } = field,
    room = SPACING * 2.5,
    lines = k => latticeLines(box[k * 2] - room, box[k * 2 + 1] + room, () => SPACING),
    net = yield* creatureNet(field, { x: lines(0), y: lines(1), z: lines(2) }),
    fine = () => SPACING * 0.3;
  net.normal = new Float64Array(net.position.length);
  yield* settle(field, net, SPACING, fine);
  for (let i = 0; i < 3; i++) {
    turnEdges(net.position, net.index);
    relax(net.position, net.normal, net.index, net.middle);
    yield* settle(field, net, SPACING, fine);
  }
  return net;
}

// The way out of the foot at its points, from its form.
function waysOut(field, at, step) {
  const out = new Float64Array(at.length);
  for (let i = 0; i < at.length; i += 3) {
    const [x, y, z] = [at[i], at[i + 1], at[i + 2]];
    out.set(
      unit([
        field.at(x + step, y, z) - field.at(x - step, y, z),
        field.at(x, y + step, z) - field.at(x, y - step, z),
        field.at(x, y, z + step) - field.at(x, y, z - step),
      ]),
      i,
    );
  }
  return out;
}

// A toe's nail: a small plate on the back of its end.
function nailOn(field, line) {
  const [x0, y0, z0, thick] = line[line.length - 1],
    at = [],
    normal = [],
    index = [],
    step = SPACING / 4;
  for (let row = 0; row < NAIL.rows; row++)
    for (let col = 0; col < NAIL.cols; col++) {
      const side = (col / (NAIL.cols - 1)) * 2 - 1,
        down = row / (NAIL.rows - 1),
        x = x0 + side * thick * NAIL.broad,
        z = z0 + thick * (NAIL.ends - NAIL.long * (1 - down) - 0.36 * side * side * (down * 2 - 1));
      let [within, out] = [y0, y0 + 0.03];
      for (let n = 0; n < 12; n++) {
        const mid = (within + out) / 2;
        if (field.at(x + ASIDE, mid, z) < 0) within = mid;
        else out = mid;
      }
      at.push(x, within + NAIL.off, z);
      normal.push(
        ...unit([
          field.at(x + ASIDE + step, within, z) - field.at(x + ASIDE - step, within, z),
          field.at(x + ASIDE, within + step, z) - field.at(x + ASIDE, within - step, z),
          field.at(x + ASIDE, within, z + step) - field.at(x + ASIDE, within, z - step),
        ]),
      );
      if (row && col) {
        const i = row * NAIL.cols + col;
        index.push(i - NAIL.cols - 1, i - 1, i - NAIL.cols, i - NAIL.cols, i - 1, i);
      }
    }
  return { at, normal, index };
}

const KEPT = new Map(); // by the number of toes: its field, its skin before it is thinned, and that at each level
/**
 * A foot's skin, open where the shin is cut off.
 *
 * @param {number} toes How many it has.
 * @param {0 | 1 | 2} detail The level of detail.
 * @returns {{ at: Float64Array, normal: Float64Array, index: Uint32Array, flush: Float32Array, nails: object[], lines: number[][][] }} `flush`: how red each
 *   point is, 0 to 1; `nails`, near by, each `{ at, normal, index }`; `lines`: its toes' (foot-solid.js).
 */
function footForm(toes, detail) {
  if (!KEPT.has(toes)) KEPT.set(toes, { field: footSolid(toes, ASIDE), made: [] });
  const kept = KEPT.get(toes),
    { field, made } = kept;
  if (made[detail]) return made[detail];
  if (!kept.net) {
    kept.net = atOnce(drawn(field));
    kept.care = Float32Array.from(
      { length: kept.net.position.length / 3 },
      (_, i) => 1 + (TOES_CARE - 1) * sstep(0.12, 0.15, kept.net.position[i * 3 + 2]),
    );
  }
  const { position, index } = atOnce(thinMesh(kept.net.position, kept.net.index, FINENESS[detail], { care: kept.care })),
    cut = cutMesh(
      { at: Float64Array.from(position, (v, i) => (i % 3 ? v : v - ASIDE)), normal: waysOut(field, position, FACED[detail]), index },
      (x, y) => ANKLE - y,
    ),
    // red at the toes' ends, the heel and the outer edge, where it is pressed
    flush = Float32Array.from({ length: cut.at.length / 3 }, (_, i) => {
      const [x, y, z] = cut.at.subarray(i * 3, i * 3 + 3);
      return clamp(
        sstep(0.15, 0.185, z + Math.max(0, -x) * 0.9) + 0.8 * sstep(-0.03, -0.06, z) * sstep(0.06, 0.02, y) + 0.4 * sstep(-0.03, -0.045, x),
        0,
        1,
      );
    });
  return (made[detail] = { ...cut, flush, nails: detail ? [] : field.lines.map(line => nailOn(field, line)), lines: field.lines });
}

export { ANKLE, footForm };
