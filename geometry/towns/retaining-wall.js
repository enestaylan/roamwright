/**
 * A ribbed concrete retaining wall with a rail along the drop. The bank meets the coping at both ends.
 * Give the grade to workedHeights and build the two views in the worker that makes the street.
 *
 * ```js
 * import { retainingWall } from 'roamwright/geometry/towns/retaining-wall.js';
 * const bank = retainingWall({ from: [0, 0], to: [40, 0], high: 5, cell: 2, ivy: [{ start: 21, long: 5 }] });
 * const grades = [bank.grade], { walls, solids } = bank.build();
 * ```
 *
 * @level part
 * @need a steep cut in a hillside held by weathered concrete, with a guarded upper edge
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { dim } from '../../math/numbers/color.js';
import { CityFaces, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { buildIronFence, IRON_FENCES } from './iron-fence.js';
import { buildIvy } from './wall-ivy.js';

const COPING = 0.55; // metres of its head that lie bare

// Ribs cast proud of the shuttering. The joints between pours and the stains below the anchors lie in the recesses.
function concrete(faces, { length, depth, high, pitch, lift, colour, earth, rust, wear, seed }) {
  const random = mulberry32(seed),
    grey = C(colour),
    count = Math.max(1, Math.round(length / pitch)),
    step = length / count,
    half = step * 0.12;
  faces.use(SURFACE.concrete, grey, wear, seed);
  faces.drip = wear;
  faces.slab([0, length], [-0.4, high], [-depth, 0], SIDE.all - SIDE.bottom);
  faces.slab([0, length], [high - 0.17, high], [0, 0.19], SIDE.noBack);
  // the bank lies over its thickness up to the coping: from above only that is seen of it
  faces.use(SURFACE.soil, C(earth), 0.6, seed);
  faces.slab([0, length], [high, high + 0.03], [-depth, -COPING], SIDE.top | SIDE.front);
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * step;
    faces.use(SURFACE.concrete, dim(grey, 0.91 + random() * 0.15), wear);
    faces.slab([u - half, u + half], [-0.38, high - 0.17], [0, 0.115], SIDE.front | SIDE.left | SIDE.right);
    if (i && random() < 0.14 * wear) {
      const x = u - step * 0.5;
      faces.use(SURFACE.concrete, C(rust), wear);
      faces.panel(x - 0.11 * step, high * (0.35 + 0.55 * random()), x + 0.05 * step, high - 0.17, 0.032);
    }
  }
  faces.use(SURFACE.concrete, dim(grey, 0.61), wear);
  for (let v = high - lift; v > 0; v -= lift) faces.panel(0, v - 0.045, length, v, 0.018);
  faces.drip = 0;
}

/**
 * @param {object} options Metres. The low ground is on the side facing positive z for a wall running east.
 * @param {number[]} options.from Start of the exposed face, [x,z].
 * @param {number[]} options.to Other end, [x,z].
 * @param {number} [options.foot=0] Height at the toe.
 * @param {number} [options.high=4] Height above the toe.
 * @param {number} [options.cell=1] Cell size of the held ground.
 * @param {number} [options.blend=12] Reach of the earthworks beyond the wall.
 * @param {number} [options.pitch=0.85] Approximate rib spacing.
 * @param {number} [options.lift=2.4] Height of a pour.
 * @param {number} [options.colour=0xa29d91] Concrete, sRGB.
 * @param {number} [options.earth=0x80775d] The bank where it lies over the wall's thickness, sRGB.
 * @param {number} [options.rust=0x845c45] Water stains, sRGB.
 * @param {number} [options.wear=0.65] Dirt and stains from 0 to 1.
 * @param {number} [options.seed=1] Pattern of weathering.
 * @param {object} [options.rail] Options for buildIronFence over the tube form.
 * @param {{start:number,long:number,high?:number,share?:number}[]} [options.ivy] Strands hanging from the coping, measured from the start.
 * @returns {{ grade: object, build: Function }} A firm grade and a maker of walls and solids for buildQuarterGrounds.
 */
export function retainingWall({
  from,
  to,
  foot = 0,
  high = 4,
  cell = 1,
  blend = 12,
  pitch = 0.85,
  lift = 2.4,
  colour = 0xa29d91,
  earth = 0x80775d,
  rust = 0x845c45,
  wear = 0.65,
  seed = 1,
  rail = {},
  ivy = [],
}) {
  const { frame, length } = wallFrame(from, to, foot),
    { x, z, ax, az, nx, nz } = frame;
  if (!(length > 1e-8 && cell > 0 && high > 0.2 && pitch > 0 && lift > 0 && blend > 0))
    throw new RangeError('A retaining wall needs length, height, positive spacings and a bank');
  // A triangle touching either edge can reach a grid diagonal into the wall. Hide the break in height between those two rows.
  const reach = cell * Math.SQRT2,
    depth = reach * 2,
    at = (u, w) => [x + ax * u + nx * w, z + az * u + nz * w],
    strip = (start, end, back, front) => [at(start, back), at(end, back), at(end, front), at(start, front)],
    grade = {
      points: strip(-reach, length + reach, -depth - reach, reach),
      firm: true,
      blend,
      y(px, pz) {
        const u = (px - x) * ax + (pz - z) * az,
          w = (px - x) * nx + (pz - z) * nz;
        const t = w < -reach ? 0 : Math.max(0, Math.min(1, Math.min(u, length - u) / Math.min(length / 3, high * 1.4)));
        return foot + (high - 0.06) * (1 - t * t * (3 - 2 * t));
      },
    },
    form = { length, depth, high, pitch, lift, colour, earth, rust, wear, seed };
  function side(far) {
    const faces = new CityFaces().place(frame);
    concrete(faces, form);
    for (const { start, long, high: fall = 1.3, share = 0.68 } of ivy) {
      buildIvy(faces, {
        long,
        high: fall,
        hangs: true,
        share,
        seed: seed + Math.floor(start),
        leaf: far ? 0.33 : 0.14,
        at: (along, up) => ({ point: [start + along, high - fall + up, 0.19], looks: [0, 0, 1] }),
      });
    }
    const { solids } = buildIronFence(faces, {
      ...IRON_FENCES.tube,
      ...rail,
      ...(far && { post: 5 }),
      line: [at(0, -0.23), at(length, -0.23)],
      heightAt: () => foot + high,
    });
    return { parts: faces.parts(), solids };
  }
  function build() {
    const near = side(false),
      [mx, mz] = at(length / 2, -depth / 2);
    return {
      walls: [{ near: near.parts, far: side(true).parts, x: mx, z: mz }],
      solids: [{ points: strip(0, length, -depth, 0.115), y0: foot - 0.4, y1: foot + high }, ...near.solids],
    };
  }
  return { grade, build };
}
