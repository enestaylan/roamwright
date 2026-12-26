/**
 * The features of a head in a crowd that a coarse net cannot hold and that are read from a few metres off: an eye with its white,
 * iris and pupil, and an ear.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { EAR_AT, earForm, placeEar } from './ear-form.js';
import { EYE } from './head-form.js';
import { outward } from './head-mesh-ease.js';
import { sideOfHead } from './person-head.js';

const PLAIN = 0, // the body's tag of what is dyed with no colour of its wearer's: a skin's tone would take the white from an eye
  IRIS = 5.9, // the iris's radius (millimetres),
  RINGS = [
    // each ring of the ball inside the lids: how far out from the middle of the gaze, as a share of the iris, and its colour
    [1.06, 'white'],
    [0.94, 'edge'],
    [0.6, 'iris'],
    [0.34, 'pupil'],
  ],
  FEW = [
    // the same of one seen from some metres off
    [1.04, 'white'],
    [0.88, 'iris'],
  ],
  WHITE = [0.74, 0.7, 0.67],
  UNDER_LID = 0.6, // how much of the light reaches the ball right under the upper lid
  GLINT = { at: [-1.7, 2], half: 0.75, colour: [0.9, 0.9, 0.92] }, // the light in an eye: where on the ball, half how broad
  EAR_COARSE = 4.5; // how coarse the ear's net is

/**
 * The ball of an eye in the opening between the lids.
 * @param {object} mesh - The head's net (head-mesh.js).
 * @param {1 | -1} side
 * @param {number[]} loop - The points of the lids' edges, in order round the opening of the left eye.
 * @param {object} o
 * @param {function(number[], number[], number[], number, number): number} o.add Adds a point of the head: its place, the way out there, its colour, tag and bone.
 * @param {function(number[], number[]): number[]} o.warp The person's own shape of face.
 * @param {function(number, number, number): void} o.turned Adds a triangle, turned round on the other side of the face.
 * @param {number[]} o.iris The colour of the iris, linear.
 * @param {number} o.bone The bone it follows.
 * @param {boolean} [o.fine=true] Whether it is seen near by; if not, it has fewer rings and no light in it.
 */
function farEye(mesh, side, loop, { add, warp, turned, iris, bone, fine = true }) {
  const [x0, y0, z0] = EYE.at,
    paint = { white: WHITE, edge: iris.map(v => v * 0.6), iris: iris.map(v => v * 1.6), pupil: iris.map(() => 0.004) },
    put = (x, y, z, colour) => {
      const lit = lerp(UNDER_LID, 1, sstep(EYE.up, EYE.up - 4.5, y - y0)),
        out = [(side * (x - x0)) / EYE.ball, (y - y0) / EYE.ball, 0.95];
      return add(
        warp([side * x, y, z], [0, 0, 0]),
        out,
        colour.map(v => v * lit),
        PLAIN,
        bone,
      );
    },
    onBall = (x, y) => z0 + Math.sqrt(Math.max(0, EYE.ball ** 2 - (x - x0) ** 2 - (y - y0) ** 2)),
    lids = loop.map(i => [mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]]);
  let outer = lids.map(p => put(...p, WHITE));
  for (const [share, name] of fine ? RINGS : FEW) {
    const inner = lids.map(([x, y]) => {
      const [dx, dy] = [x - x0, y - y0],
        k = Math.min(0.99, (share * IRIS) / Math.hypot(dx, dy)); // where a lid lies over the iris, the ring ends at the lid
      return put(x0 + dx * k, y0 + dy * k, onBall(x0 + dx * k, y0 + dy * k), paint[name]);
    });
    outer.forEach((p, i) => {
      const j = (i + 1) % outer.length;
      turned(p, inner[i], outer[j]);
      turned(outer[j], inner[i], inner[j]);
    });
    outer = inner;
  }
  const middle = put(x0, y0, onBall(x0, y0), paint.pupil);
  outer.forEach((p, i) => turned(middle, outer[(i + 1) % outer.length], p));
  if (!fine) return;
  const { at, half, colour } = GLINT,
    [gx, gy] = [x0 + side * at[0], y0 + at[1]], // (on the same side of both eyes)
    corners = [
      [-half, 0],
      [0, -half],
      [half, 0],
      [0, half],
    ].map(([x, y]) => put(gx + x, gy + y, onBall(gx + x, gy + y) + 0.3, colour));
  turned(corners[0], corners[1], corners[2]);
  turned(corners[0], corners[2], corners[3]);
}

/**
 * An ear: the near head's own (ear-form.js) in a coarse net.
 * @param {1 | -1} side
 * @param {object} o
 * @param {function(number[], number[], number[], number, number): number} o.add
 * @param {function(number[], number[]): number[]} o.warp
 * @param {function(number, number, number): void} o.turned
 * @param {{ skin: number[], earSize?: number, earFlare?: number, earLobe?: number, earPoint?: number }} o.look Whose ear it is.
 * @param {number} o.tag The body's tag of skin.
 * @param {number} o.bone
 */
function farEarOf(side, { add, warp, turned, look, tag, bone }) {
  const { at, index, back } = earForm(EAR_COARSE),
    count = at.length / 3,
    own = { size: look.earSize ?? 1, flare: look.earFlare ?? 0, lobe: look.earLobe ?? 0, point: look.earPoint ?? 0, x: sideOfHead },
    placed = new Float64Array(at.length),
    p = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    placeEar(at[i * 3], at[i * 3 + 1], at[i * 3 + 2], own, p);
    placed.set(warp([side * p[0], p[1], p[2]], [0, 0, 0]), i * 3);
  }
  const corners = side > 0 ? index : index.map((_, i) => index[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1]),
    out = outward(placed, corners),
    points = Array.from({ length: count }, (_, i) => {
      const [e, f, h] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]],
        deep = i < back ? sstep(2, -9, h) : 0.3 * sstep(back, count, i),
        thin = sstep(18, 32, e) + sstep(-16, -28, f); // the blood shows through its rim and lobe
      return add(
        placed.subarray(i * 3, i * 3 + 3),
        out.subarray(i * 3, i * 3 + 3),
        look.skin.map((v, k) => v * [1.02, 0.9, 0.88][k] * (1 - [0, 0.08, 0.08][k] * thin) * (1 - 0.68 * deep)),
        tag,
        bone,
      );
    });
  for (let i = 0; i < index.length; i += 3) turned(points[index[i]], points[index[i + 1]], points[index[i + 2]]);
}

const EAR = [6, 30, 17, 13]; // how many points round it, half its height, half its breadth, how far it stands off
/**
 * An ear seen from far off: a shell of two rings and a hollow, standing off the head at its back.
 *
 * @param {1 | -1} side
 * @param {object} tools As farEarOf's.
 */
function lightEar(side, tools) {
  const { add, warp, turned, look } = tools,
    [round, tall, broad, off] = EAR,
    rings = [1, 0.55].map((size, r) =>
      Array.from({ length: round }, (_, i) => {
        const a = (i / round) * Math.PI * 2,
          [back, up] = [Math.cos(a) * broad * size, Math.sin(a) * tall * size * (Math.sin(a) < 0 ? 0.85 : 1)],
          x = 68 + (r ? 2 : 0) + off * sstep(-broad, broad, back) * (r ? 0.7 : 1);
        return add(
          warp([side * x, EAR_AT[0] + up, EAR_AT[1] - back - up * 0.18], [0, 0, 0]),
          [0.86 * side, 0, 0.5],
          look.skin.map((v, k) => v * (r ? 0.42 : [1.02, 0.86, 0.84][k])),
        );
      }),
    );
  for (let i = 0; i < round; i++) {
    const j = (i + 1) % round;
    turned(rings[0][i], rings[0][j], rings[1][j]);
    turned(rings[0][i], rings[1][j], rings[1][i]);
    if (i > 1) turned(rings[1][0], rings[1][i - 1], rings[1][i]);
  }
}

export { farEarOf, farEye, lightEar };
