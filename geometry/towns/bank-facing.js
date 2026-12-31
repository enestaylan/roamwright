/**
 * The facing of a steep bank between two levels: a sheet of concrete or stone cast on the slope from its upper edge down to a low toe, in bays with open joints. Held land is a net of squares, and where
 * it falls by metres within one of them its triangles stand up as teeth along any bend; let the land fall short behind the sheet and it is the sheet one sees. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildBankFacing } from 'roamwright/geometry/towns/bank-facing.js';
 *
 * const faces = new CityFaces();
 * buildBankFacing(faces, { top: [[0, 0], [20, 0], [38, 6]], foot: [[0, 3], [19.4, 3], [36.8, 8.8]], heightAt: (x, z) => (z > 9 ? 0 : 5) });
 * ```
 *
 * @level part
 * @need a steep bank faced with concrete or stone, below a street or behind a yard
 * @module
 */
import { OPEN_SKY, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const WORLD = Object.freeze({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 }), // faces told in the world's own metres
  OVER = 0.12, // metres that its lip stands over the land at its upper edge
  LIP = 0.2, // and how far it reaches back over it
  JOINT = 0.05; // metres, an open joint between two bays

// `[x, z]` of both edges at `share` of the way from station `i` to the next.
const between = (line, i, share) => line[i].map((value, k) => value + (line[i + 1][k] - value) * share);

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to.
 * @param {object} o Metres.
 * @param {number[][]} o.top Its upper edge, `[x, z]`, either way along.
 * @param {number[][]} o.foot Its toe, as many points, each across from one of the edge.
 * @param {(x: number, z: number) => number} o.heightAt The land above and below.
 * @param {number} [o.beyond=1.5] How far outside either edge the land is asked for its height, where it lies level again.
 * @param {number} [o.toe=0.45] How high its toe stands upright.
 * @param {number} [o.bay=6] From joint to joint.
 * @param {number} [o.step=1] The longest face along it, so that it goes round a bend.
 * @param {string} [o.surface='concrete'] One of `SURFACE`. @param {number} [o.colour=0xd3cfc4] sRGB hex. @param {number} [o.wear=0.45] @param {number} [o.seed=1]
 * @returns {{ points: number[][] }} Its outline as seen from above.
 */
export function buildBankFacing(
  faces,
  { top, foot, heightAt, beyond = 1.5, toe = 0.45, bay = 6, step = 1, surface = 'concrete', colour = 0xd3cfc4, wear = 0.45, seed = 1 },
) {
  const outside = ([x, z], [fromX, fromZ]) => {
      const long = Math.hypot(x - fromX, z - fromZ) || 1;
      return heightAt(x + ((x - fromX) / long) * beyond, z + ((z - fromZ) / long) * beyond);
    },
    // the land is asked at every section: it rises and falls between two points as well
    section = (i, share) => {
      const [edge, under] = [between(top, i, share), between(foot, i, share)],
        [high, low] = [outside(edge, under) + OVER, outside(under, edge)],
        [[x, z], [u, w]] = [edge, under],
        back = LIP / (Math.hypot(x - u, z - w) || 1),
        [bx, bz] = [x + (x - u) * back, z + (z - w) * back];
      return {
        edge: [x, high, z],
        toe: [u, Math.min(low + toe, high), w],
        ground: [u, low - 0.3, w],
        back: [bx, high, bz],
        root: [bx, high - OVER - 0.2, bz],
      };
    },
    // which way round it was told: its faces look out from the bank
    [[ax, az], [bx, bz], [cx, cz]] = [top[0], top[1], foot[0]],
    turned = (bx - ax) * (cz - az) - (bz - az) * (cx - ax) < 0,
    quad = (left, right, lower, upper) => {
      const [a, b] = turned ? [right, left] : [left, right];
      faces.face([a[lower], b[lower], a[upper], b[upper]]);
    };
  faces.place(WORLD, OPEN_SKY);
  let gone = 0; // metres since the last joint
  for (let i = 0; i + 1 < top.length; i++) {
    const long = Math.hypot(top[i + 1][0] - top[i][0], top[i + 1][1] - top[i][1]),
      count = Math.max(1, Math.ceil(long / step));
    for (let k = 0; k < count; k++) {
      gone += long / count;
      const isJoint = gone >= bay,
        end = (k + 1) / count,
        cut = isJoint ? end - JOINT / long : end,
        [left, right, next] = [section(i, k / count), section(i, cut), section(i, end)];
      faces.use(SURFACE[surface], C(colour), wear, seed);
      quad(left, right, 'toe', 'edge');
      quad(left, right, 'ground', 'toe');
      quad(left, right, 'edge', 'back');
      quad(right, left, 'root', 'back');
      if (!isJoint) continue;
      gone = 0;
      faces.use(SURFACE[surface], C(0x5b5852), wear, seed);
      quad(right, next, 'toe', 'edge');
      quad(right, next, 'ground', 'toe');
      quad(right, next, 'edge', 'back');
    }
  }
  return { points: [...top, ...foot.toReversed()] };
}
