import * as THREE from 'three';
import { clamp, lerp } from '../math/scalar.js';
import { C, TRS } from './primitives.js';

/**
 * A drystone wall, in metres: its courses from the footing up (where a course's middle lies as a share of the wall's height, its
 * stones' length and depth, and their height as a share of the wall's; large stones at the foot, smaller ones above, the wall
 * battered narrower as it rises, and on top a cope of thin stones set on edge, leaning a little each way); the one stone every
 * stone is a copy of (its length and depth before it is stretched, and its height); and the box it is drawn as from afar (longer
 * and taller than the wall, and its depth, with its middle set below the foot).
 */
export const DRYSTONE_WALL = Object.freeze({
  courses: [
    { at: 0.14, len: 0.62, tall: 0.3, deep: 0.7 },
    { at: 0.42, len: 0.52, tall: 0.27, deep: 0.6 },
    { at: 0.66, len: 0.46, tall: 0.22, deep: 0.52 },
    { at: 0.87, len: 0.24, tall: 0.3, deep: 0.44, lean: 0.12 },
  ],
  stone: 1.1,
  tall: 0.84,
  farLonger: 0.11,
  farTaller: 1.08,
  farDeep: 0.61,
  farBeneath: 0.2,
  /** How far a stone may stand off its place along the course, off its height, and be turned, as shares and radians. */
  slip: 0.2,
  lift: 0.04,
  turn: 0.3,
  tilt: 0.2,
  lean: 0.3,
  jitter: 0.13,
});

/** Field stone, weathered grey and buff, sRGB. */
export const FIELD_STONE = Object.freeze([0x8e8470, 0xa29680, 0x777163, 0xab9b84, 0x807d6d]);

/**
 * The one stone a drystone wall is built of: an icosahedron of radius 0.56 m, roughened, flattened top and bottom and tilted a
 * little into a bedded shape, with room for each copy's own colour.
 *
 * @param {(x: number, z: number, seed: number) => number} noise - Seeded value noise (`createNoise`), which roughens it.
 * @param {number} [seed=362] - The noise's seed.
 * @returns {import('three').BufferGeometry} With `position`, `normal` and a white `color` attribute.
 */
export function drystoneStone(noise, seed = 362) {
  const stone = new THREE.IcosahedronGeometry(0.56, 1),
    points = stone.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    const r = 0.89 + 0.22 * noise(x * 19 + y * 2, z * 17, seed);
    points.setXYZ(i, x * r + y * 0.12, clamp(y * r, -0.4 + 0.13 * z, 0.44 + 0.12 * x), z * r + x * 0.06);
  }
  stone.computeVertexNormals();
  stone.setAttribute('color', new THREE.BufferAttribute(new Float32Array(points.count * 3).fill(1), 3)); // each stone's own colour is its instance's
  return stone;
}

// The far form's section, across the wall from one side over the cope to the other ([across, up], a unit wall standing on y = 0),
// and the normals it is lit by there. A heap of rounded stones faces the sky more than its battered sides do, so the normals lean
// up further than the faces: once the form is stretched to a wall (about 1.3 m tall and 0.6 m deep), its sides are lit about
// half way between upright and the sky, and its side away from the sun keeps the sky's light and some of the sun's as the stones
// do, not the shade of a sheer face.
const FAR_SECTION = [
  [-0.5, 0],
  [-0.34, 0.84],
  [0, 1],
  [0.34, 0.84],
  [0.5, 0],
];
const FAR_LIGHT = [
  [-0.37, 0.93],
  [-0.17, 0.985],
  [0, 1],
  [0.17, 0.985],
  [0.37, 0.93],
];
let farShape = null;

/**
 * The form a drystone wall is drawn as from afar: a unit length (along x, -0.5 to 0.5) of its section, battered sides rising
 * to a rounded cope, closed at both ends, without a foot; lit as its stones are, not as a box's sheer faces (made on first use).
 * Laid by `createWallCells` stretched to each wall's far box.
 *
 * @returns {import('three').BufferGeometry} With `position` and `normal`.
 */
export function drystoneFarShape() {
  if (farShape) return farShape;
  const positions = [],
    normals = [],
    lit = FAR_LIGHT.map(([z, y]) => {
      const unit = Math.hypot(z, y);
      return [0, y / unit, z / unit];
    });
  // A triangle, wound to face the way its normals do.
  const face = (points, light) => {
    const [a, b, c] = points,
      ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      cross = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]],
      mean = [0, 1, 2].map(k => light[0][k] + light[1][k] + light[2][k]),
      order = cross[0] * mean[0] + cross[1] * mean[1] + cross[2] * mean[2] < 0 ? [0, 2, 1] : [0, 1, 2];
    for (const i of order) {
      positions.push(...points[i]);
      normals.push(...light[i]);
    }
  };
  const at = (x, i) => [x, FAR_SECTION[i][1], FAR_SECTION[i][0]];
  for (let i = 0; i + 1 < FAR_SECTION.length; i++) {
    face([at(-0.5, i), at(0.5, i), at(0.5, i + 1)], [lit[i], lit[i], lit[i + 1]]);
    face([at(-0.5, i), at(0.5, i + 1), at(-0.5, i + 1)], [lit[i], lit[i + 1], lit[i + 1]]);
  }
  for (const x of [-0.5, 0.5]) {
    const end = [x, 0, 0];
    for (let i = 1; i + 1 < FAR_SECTION.length; i++) face([at(x, 0), at(x, i), at(x, i + 1)], [end, end, end]);
  }
  farShape = new THREE.BufferGeometry();
  farShape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  farShape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return farShape;
}

/**
 * Plan a length of drystone wall from `a` to `b` of a given height: a box it is drawn as from afar, and the wall itself as
 * thousands of the one stone, each turned, stretched and tinted, course by course, each course breaking the joints of the one
 * below. Pure arithmetic over the caller's ground, noise and stone palette.
 *
 * @param {number[]} a - The wall's foot at one end, `[x, z]` in metres.
 * @param {number[]} b - Its foot at the other end.
 * @param {number} height - The wall's height in metres.
 * @param {Function} rng - A repeatable stream.
 * @param {object} readers
 * @param {(x: number, z: number) => number} readers.ground - The terrain's height at a place, metres.
 * @param {number[]} [readers.palette=FIELD_STONE] - The stones' colours, sRGB.
 * @param {number} [readers.jitter=DRYSTONE_WALL.jitter] - How far each stone's colour may stray from its palette's.
 * @param {Partial<typeof DRYSTONE_WALL>} [readers.shape] - Changes to {@link DRYSTONE_WALL}.
 * @returns {{ stones: number[], tints: number[], far: { x: number, y: number, z: number, length: number, height: number, depth: number, colour: number[], yaw: number, pitch: number }, foot: { x: number, z: number, halfLength: number, halfDepth: number, yaw: number } }}
 *   `stones`: a matrix (16 numbers, Three.js order) to a stone; `tints`: a linear colour (3 numbers) to a stone; `far`: the box the
 *   wall is from afar; `foot`: what the walker collides with (a rectangle half `halfLength` by `halfDepth`, turned `yaw`).
 */
export function planDrystoneWall(a, b, height, rng, { ground, palette = FIELD_STONE, jitter = DRYSTONE_WALL.jitter, shape = {} }) {
  const {
    courses,
    stone: STONE_SIZE,
    tall: STONE_TALL,
    farLonger,
    farTaller,
    farDeep,
    farBeneath,
    slip,
    lift,
    turn,
    tilt,
    lean,
  } = {
    ...DRYSTONE_WALL,
    ...shape,
  };
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    length = Math.hypot(dx, dz),
    yaw = Math.atan2(-dz, dx);
  const x = (a[0] + b[0]) * 0.5,
    z = (a[1] + b[1]) * 0.5;
  const ya = ground(...a),
    yb = ground(...b),
    pitch = Math.atan2(yb - ya, length);
  const far = {
    x,
    y: (ya + yb) * 0.5 - farBeneath,
    z,
    length: length + farLonger,
    height: height * farTaller,
    depth: farDeep,
    colour: C(palette[0], jitter, rng),
    yaw,
    pitch,
  };
  const stones = [],
    tints = [];
  for (let course = 0; course < courses.length; course++) {
    const { at, len, tall, deep, lean: courseLean } = courses[course],
      steps = Math.max(1, Math.round(length / len)),
      span = length / steps,
      stagger = course % 2 ? 0.5 : 0; // each course breaks the joints of the one below
    for (let i = 0; i < steps; i++) {
      const t = (((i + 0.5 + stagger) % steps) + (rng() - 0.5) * slip) / steps, // a staggered course's last stone straddles the joint at its start
        px = lerp(a[0], b[0], t),
        pz = lerp(a[1], b[1], t);
      tints.push(...C(palette[Math.floor(rng() * palette.length)], jitter, rng));
      const placed = TRS(
        px,
        ground(px, pz) + height * at + (rng() - 0.5) * lift,
        pz,
        (span / STONE_SIZE) * (1.12 + rng() * 0.16),
        ((height * tall) / STONE_TALL) * (0.85 + 0.3 * rng()),
        (deep / STONE_SIZE) * (0.88 + rng() * 0.24),
        yaw + (rng() - 0.5) * turn,
        (rng() - 0.5) * tilt + (courseLean ? (i % 2 ? courseLean : -courseLean) : 0),
        (rng() - 0.5) * lean,
      );
      for (let e = 0; e < 16; e++) stones.push(placed.elements[e]);
    }
  }
  return { stones, tints, far, foot: { x, z, halfLength: length * 0.51, halfDepth: 0.31, yaw } };
}
