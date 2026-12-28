/**
 * Glasses: two rims round lenses of any outline, the bridge between them and the arms to the ears. Reading glasses, a round wire pair, dark ones for the
 * sun and goggles for work are one part with other numbers.
 *
 * ```js
 * const into = new GeometryBuilder();
 * glasses(into, { frame: 0x111111, tint: 0xc8641e }); // for a show case
 * glasses(into, { lens: [0.046, 0.046], square: 0, rim: 0.0012, frame: { color: 0xb8a878, of: 'iron' } }); // round, of wire
 * glasses(into, { lens: [0.054, 0.028], square: 0.9, flat: 0.6, lenses: false, frame: 0x5a2c1c }); // narrow and square, with no glass in them
 * ```
 *
 * On a head it stands on `head.bridge`, whose joint tells it how far away the ears are. For lenses that are looked through there is
 * `createGlasses` (rendering/people/glasses.js).
 *
 * @level part
 * @need glasses of any outline, on a face or on a shelf
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { cross, unitInPlace } from '../../math/numbers/vectors.js';
import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { paint } from '../builder/stuff.js';
import { drawSection } from '../shapes/drawn-section.js';

const ROUND = [88, 48, 24], // points round a rim, near, in the middle and far
  LENS_RINGS = 6,
  EARS = [0.0755, 0.012, -0.104], // where an arm bends down behind the ear on a common head, from between the lenses (metres: aside, up, forward)
  HOOK = [
    [-0.003, -0.013, -0.014],
    [-0.006, -0.038, -0.018],
  ], // where it lies behind the ear from there, and where it ends
  BEND = 11; // how far a lens bulges: the curve of its face to a metre

/**
 * The outline of a lens: a place on it, from the wearer's nose outward and up, in metres from its own middle.
 *
 * @param {number} angle Radians from outward, over the top.
 * @param {{ lens: number[], square: number, flat: number, raise: number, taper: number, nasal?: number }} own As the part takes them.
 * @returns {number[]} Outward and up.
 */
export function lensOutline(angle, { lens: [wide, high], square, flat, raise, taper, nasal = 0 }) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)],
    // between an ellipse and a box; above it may be straighter than below
    // (a round one has nothing to be straightened, and would run to a point below)
    level = flat * Math.min(1, 4 * square),
    power = 2 / (2 + 3.2 * clamp(square + (s > 0 ? level : -level * 0.5) - (c < 0 && s < 0 ? nasal : 0), -0.2, 1.6)),
    x = Math.sign(c) * Math.abs(c) ** power,
    y = Math.sign(s) * Math.abs(s) ** power;
  return [
    (x * wide * (1 - taper * (x > 0 ? 1 : 0.4) * 0.5 * (1 - y))) / 2,
    (y * high) / 2 + raise * high * sstep(-0.2, 1, x) * sstep(-0.6, 1, y),
  ];
}

/**
 * Builds them. They lie as they are worn, seen by who wears them: x to their left, y up, the lenses toward +z; the origin is where the bridge rests on the nose.
 *
 * Joints: `lenses`, the middle of each, its own right first; `hinges`; `tips`, the ends of the arms.
 *
 * @param {object} into The builder, or a table of them by stuff: `frame`, `metal` and `lens`.
 */
export const glasses = definePart(
  'glasses',
  {
    lens: [[0.052, 0.042]], // metres across and up
    bridge: [0.017, 0.006, 0.04, 'm'],
    square: [0.55, 0, 1], // 0 a round lens, 1 a square one
    flat: [0.25, 0, 1], // how much straighter it runs above than below
    raise: [0.04, -0.2, 0.4], // how much higher its outer corner stands, of its height
    taper: [0.06, 0, 0.6], // how much narrower it is below, most of it at its outer edge
    nasal: [0, 0, 0.8], // how much rounder its lower corner beside the nose is than the outer one
    high: [0.17, -0.1, 0.46], // how high the bridge stands between the lenses, of their height from the middle: near 0.45 it is one bar with the tops of the rims
    bar: [null], // how high the bridge is itself, metres; else as thick as the rims
    rim: [0.0034, 0.0004, 0.012, 'm'],
    heavy: [0.35, 0, 2], // how much stronger the rim is above
    deep: [0.0042, 0.0006, 0.03, 'm'], // from front to back
    round: [0.55, 0, 1], // how round its edges are
    arm: [0.0062, 0.0008, 0.02, 'm'], // how high the arms are
    wrap: [1.1, 0, 6], // how far the front follows the face round: a curve of so much to a metre
    tilt: [0.12, -0.3, 0.4, 'radians'], // how far the lenses lean in below
    drop: [0.003, -0.02, 0.02, 'm'], // how far the middle of the lenses lies under where they rest
    out: [0.0035, -0.01, 0.04, 'm'], // and how far before it
    ears: [null], // where they bend: aside, up and forward of the bridge; else as the joint they stand on says, else a common head's
    hook: [null], // the same of where they lie on the skull behind the ears, and where they end
    frame: [0x141210],
    inlay: [null], // a small plate let into each outer corner: its colour
    tint: [0x9fb0b4],
    tintAbove: [null], // the lens's colour at its top, where it goes over from one to another
    lenses: [true],
  },
  (into, own) => {
    const { lens, bridge, rim, heavy, deep, round, arm, high, bar, wrap, tilt, drop, out, detail } = own,
      by = into.box ? { frame: into, metal: into, lens: into } : into,
      frame = paint(by.frame, own.frame),
      inlay = own.inlay === null ? null : paint(by.metal, own.inlay),
      [below, above] = [paint(by.lens, own.tint), paint(by.lens, own.tintAbove ?? own.tint)],
      ears = own.ears ?? own.fits?.ears ?? EARS,
      middle = bridge / 2 + rim + lens[0] / 2,
      count = ROUND[detail],
      [ct, st] = [Math.cos(tilt), Math.sin(tilt)],
      // from the flat front of a pair of glasses to where it lies: curved round the face and leaned
      set = ([x, y, z]) => {
        const bent = z - wrap * x * x;
        return [x, y * ct - bent * st - drop, y * st + bent * ct + out];
      },
      way = ([x, y, z]) => unitInPlace([x, y * ct - z * st, y * st + z * ct]),
      edge = (side, i) => {
        const angle = (i / count) * Math.PI * 2,
          [x, y] = lensOutline(angle, own);
        return [side * (middle + x), y];
      },
      joints = { lenses: [], hinges: [], tips: [] };

    const rims = side => {
      const path = [];
      for (let i = 0; i < count; i++) {
        const [x, y] = edge(side, i),
          [x0, y0] = edge(side, i - 0.5),
          [x1, y1] = edge(side, i + 0.5),
          u = unitInPlace([side * (y1 - y0), side * -(x1 - x0), 0]),
          thick = rim * lerp(1, 1 + heavy, sstep(-0.1, 0.9, u[1])),
          at = [x + u[0] * thick * 0.5, y + u[1] * thick * 0.5, 0];
        path.push({ at: set(at), u: way(u), v: way([2 * wrap * x, 0, 1]), wide: thick, high: deep, round });
      }
      drawSection(by.frame, path, { colour: frame, closed: true, steps: detail ? 1 : 3 });
    };
    // Two arches of one bar over the nose, meeting the rims at two fifths of the way up.
    const nose = () => {
      const half = bridge / 2 + rim * 0.7,
        lift = lens[1] * high + (high > 0.3 ? rim * (1 + heavy) - (bar ?? rim) / 2 : 0),
        path = [];
      for (let i = 0; i <= 12; i++) {
        const t = (i / 12) * 2 - 1,
          // a bar grows downward into the rims, its upper edge one line with theirs
          grows = bar ? bar * 0.55 * t ** 4 : 0,
          y = lift - grows / 2 + 0.0022 * (1 - t * t) * sstep(0.4, 0.2, high),
          slope = unitInPlace([1, -0.0044 * t * half * 30, 0]);
        path.push({
          at: set([t * half, y, 0.0004]),
          u: way([-slope[1], slope[0], 0]),
          v: way([0, 0, 1]),
          wide: bar ? bar + grows : rim * (1.25 + 0.55 * t * t) * (1 + heavy * 0.3),
          high: deep * 0.92,
          round,
        });
      }
      drawSection(by.frame, path, { colour: frame, steps: detail ? 1 : 3 });
    };
    const armOf = side => {
      // it leaves the outer corner of the rim above the middle
      let corner = 0;
      for (let i = 0; i <= count / 4; i++) if (edge(1, i)[1] <= lens[1] * Math.max(0.3, high - 0.1)) corner = i;
      const [x, y] = edge(side, corner),
        outer = Math.abs(x) + rim * 0.7,
        [hx, hy, hz] = set([side * outer, y, -deep * 0.35]),
        ear = [side * (Math.max(ears[0], 0.05) + arm * 0.1), ears[1], ears[2]],
        steps = detail ? 10 : 26,
        points = [
          [hx - side * rim * 0.9, hy, hz + deep * 0.2],
          [hx + side * 0.0006, hy, hz - deep * 0.9],
        ];
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        points.push([lerp(hx, ear[0], t) + side * 0.0035 * Math.sin(Math.PI * t), lerp(hy, ear[1], t), lerp(hz - deep, ear[2], t)]);
      }
      // behind the ear it bends down and lies along the skull
      const [behind, tip] = (own.hook ?? own.fits?.hook ?? HOOK.map(by => by.map((v, k) => v + ears[k]))).map(([x0, ...rest]) => [
          side * x0,
          ...rest,
        ]),
        over = behind.map((v, k) => 2 * v - (ear[k] + tip[k]) / 2); // (the curve goes through all three)
      for (let i = 1; i <= 7; i++) {
        const t = i / 7;
        points.push(ear.map((v, k) => (1 - t) ** 2 * v + 2 * t * (1 - t) * over[k] + t * t * tip[k]));
      }
      const path = points.map((at, i) => {
        const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]],
          run = unitInPlace(b.map((v, k) => v - a[k])),
          u = i ? unitInPlace(cross(run, [0, side, 0.0001])) : [0, 0, 1],
          v = unitInPlace(cross(run, u)),
          back = i / (points.length - 1);
        return {
          at,
          u,
          v,
          wide: (i ? lerp(rim * 0.95, rim * 0.66, sstep(0.05, 0.4, back)) : deep) + 0.0008 * sstep(0.8, 0.95, back),
          high: arm * lerp(1.12, 0.72, sstep(0, 0.75, back)) * (1 + 0.25 * sstep(0.8, 0.95, back)),
          round,
        };
      });
      drawSection(by.frame, path, { colour: frame, steps: detail ? 1 : 2 });
      if (inlay && !detail) {
        // let into the front of the corner, standing a hair's breadth out of it
        const [px, py] = edge(side, corner - 1);
        const plate = [-1, 1].map(end => ({
          at: set([px + side * rim * (0.62 + end * 0.52), py + 0.0008 + end * 0.0004, deep * 0.5]),
          u: way([0, 1, 0]),
          v: way([0, 0, 1]),
          wide: rim * 0.62,
          high: 0.0007,
          round: 0.7,
        }));
        drawSection(by.metal, plate, { colour: inlay, steps: 2 });
      }
      joints.hinges.push(jointAt(own, 0));
      joints.hinges.at(-1).at.setPosition(hx, hy, hz);
      joints.tips.push(jointAt(own, 0));
      joints.tips.at(-1).at.setPosition(...points.at(-1));
    };
    // The lens: a shallow bowl, thicker than a sheet only by its edge, which the rim hides.
    const glass = side => {
      const first = by.lens.count / 3,
        corners = [],
        bone = by.lens.bone ?? 0;
      for (let ring = 0; ring <= LENS_RINGS; ring++)
        for (let i = 0; i < count; i++) {
          const [ex, ey] = edge(side, i),
            share = ring / LENS_RINGS,
            x = lerp(side * middle, ex, share),
            y = ey * share,
            bulge = 0.0012 * (1 - share * share),
            n = way([(2 * wrap + BEND) * (x - side * middle) + 2 * wrap * side * middle, BEND * y, 1]),
            upward = sstep(-0.45, 0.35, y / lens[1]);
          by.lens.raw(...set([x, y, bulge]), ...n, ...below.map((v, k) => lerp(v, above[k], upward)), bone);
        }
      for (let ring = 0; ring < LENS_RINGS; ring++)
        for (let i = 0; i < count; i++) {
          const [a, b] = [ring * count + i, ring * count + ((i + 1) % count)],
            [c, d] = [a + count, b + count];
          if (side > 0) corners.push(a, c, d, a, d, b);
          else corners.push(a, d, c, a, b, d);
        }
      by.lens.triangles(first, corners);
    };
    inFrame(into, own, () => {
      nose();
      for (const side of [-1, 1]) {
        rims(side);
        armOf(side);
        if (own.lenses) glass(side);
        joints.lenses.push(jointAt(own, 0));
        joints.lenses.at(-1).at.setPosition(...set([side * middle, 0, 0]));
      }
    });
    if (own.at) for (const list of Object.values(joints)) for (const joint of list) joint.at.premultiply(own.at);
    return joints;
  },
);
