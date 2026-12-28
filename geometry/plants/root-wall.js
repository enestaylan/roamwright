/**
 * Walls of living roots as high as a house, for a maze, a hedge round something that keeps itself shut, or the bank of a drowned wood: a dark mat with a
 * ragged top at the heart, great roots that rise out of the ground along it like boles, and others woven along its faces; and single roots that lie over
 * the ground, now under the earth and now out of it.
 *
 * ```js
 * import { GB } from 'roamwright/geometry/builder/builder.js';
 * import { groundRoot, rootNet, rootWall } from 'roamwright/geometry/plants/root-wall.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const [roots, crowns] = [new GB(), new GB()],
 *   random = mulberry32(4);
 * rootWall(roots, crowns, { from: [-10, 0], to: [10, 4], height: 7, way: 1, random, noise: createNoise(4) });
 * groundRoot(roots, { x: 0, z: 9, turn: 0.4, length: 14, radius: 0.3, depth: 1, random, groundAt: () => 0 });
 * rootNet(roots, { count: 40, place: random => [random() * 60 - 30, 20 + random() * 30], random, groundAt: () => 0 });
 * ```
 *
 * @level part
 * @need a wall or a maze of living roots, or roots that lie over the ground like a net
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, plainUnitShapes, TRS } from '../builder/primitives.js';
import { buildRootTube as tube, growRootBranch as grow } from './plant-roots.js';

const BARK = 0x54453a,
  WEATHERED = 0x6a5a4a, // paler than the earth it lies on
  DUST = 0xb59b74,
  LEAF = 0x3e4a2c;

/**
 * A wall from one place to another, its foot at 0 of the builder's frame.
 *
 * @param {import('../builder/builder.js').GB} builder The wood.
 * @param {import('../builder/builder.js').GB} crowns Takes the leaves of the trees that now and then grow out of its top.
 * @param {object} wall
 * @param {[number, number]} wall.from `[x, z]`, metres.
 * @param {[number, number]} wall.to
 * @param {number} wall.height Of its boles; the mat ends lower.
 * @param {-1 | 0 | 1} [wall.way=0] The face looked at from near, 1 for the one to the right of who goes from `from` to `to`: weavers and climbers cover
 *   it. 0 for a wall seen from far off, which keeps only its mat and boles.
 * @param {number} [wall.bark]
 * @param {number} [wall.dust] What is blown against its foot.
 * @param {number} [wall.leaf]
 * @param {() => number} wall.random
 * @param {{ fbm: Function }} wall.noise
 */
export function rootWall(
  builder,
  crowns,
  { from: a, to, height, way = 0, bark: root = BARK, dust = DUST, leaf = LEAF, random: rng, noise },
) {
  const len = Math.hypot(to[0] - a[0], to[1] - a[1]),
    ux = (to[0] - a[0]) / len,
    uz = (to[1] - a[1]) / len,
    at = (s, out, y) => [a[0] + ux * s - uz * out, y, a[1] + uz * s + ux * out],
    dir = (along, out, up) => [ux * along - uz * out, up, uz * along + ux * out],
    bark = () => dim(C(root, 0.08, rng), 0.7 + rng() * 0.6),
    near = way !== 0; // `way` faces out to that side
  rootMat(builder, { at, len, height, root, dust, random: rng, noise });
  // the boles: each rises leaning and twisting, flares into the ground at its foot, and at its head arches over along the wall
  for (let along = rng() * 1.5; along < len; along += near ? 1.3 + rng() * 1.2 : 2.4 + rng() * 1.8) {
    const out = (rng() - 0.5) * 0.7,
      radius = 0.3 + rng() * 0.32,
      col = bark(),
      tall = height * (0.7 + rng() * 0.45),
      lean = (rng() - 0.5) * 0.5,
      pts = grow(builder, rng, at(along, out, -0.6), {
        direction: dir(lean, (rng() - 0.5) * 0.3, 1),
        length: tall,
        radius,
        color: col,
        step: 1.1,
        curl: 0.35,
        pull: [0, 0.04, 0],
        sides: near ? 7 : 5,
      }),
      head = pts[Math.floor(pts.length * 0.72)]; // the arch springs from high on the bole, where it is still as thick as the arch
    for (let k = 0; k < (near ? 3 : 2); k++) {
      const sg = rng() < 0.5 ? -1 : 1;
      grow(builder, rng, at(along, out * 0.7, -0.3), {
        direction: dir(sg * (rng() - 0.5), sg, -0.45),
        length: 2 + rng() * 2.5,
        radius: radius * 0.75,
        color: col,
        step: 0.7,
        curl: 0.5,
        sides: 5,
      }); // a flare
    }
    const over = rng() < 0.5 ? -1 : 1;
    grow(builder, rng, head, {
      direction: dir(over, (rng() - 0.5) * 0.4, 0.5),
      length: 3 + rng() * 4,
      radius: radius * 0.3,
      color: col,
      step: 0.9,
      curl: 0.5,
      pull: [0, -0.07, 0],
      sides: 5,
      branches: near ? 2 : 0,
    });
  }
  if (!near) return;
  // the weavers: along each face, dipping in and out of the mat, rising and falling as they go
  for (const face of [-1, 1])
    for (let k = 0; k < len * 0.55; k++) {
      const side = rng() < 0.5 ? -1 : 1,
        start = rng() * len,
        y0 = 0.3 + rng() * height * 0.8,
        slope = (rng() - 0.5) * 0.5,
        long = 5 + rng() * 9,
        ph = rng() * TAU,
        pts = [];
      for (let t = 0; t <= long; t += 0.9) {
        const sx = Math.max(0, Math.min(len, start + side * t));
        pts.push(at(sx, face * (0.55 + 0.35 * Math.sin(t * 0.8 + ph)), Math.max(0.1, y0 + slope * t + 0.5 * Math.sin(t * 0.45 + ph))));
      }
      pts.unshift(at(Math.max(0, Math.min(len, start)), face * 0.1, pts[0][1])); // out of the mat, so its cut foot is hidden
      tube(builder, pts, { baseRadius: 0.15 + rng() * rng() * 0.35, color: bark(), sides: 6, random: rng });
      if (rng() < 0.6) {
        const p = pts[(pts.length * (0.2 + rng() * 0.4)) | 0];
        grow(builder, rng, p, {
          direction: dir(side * 0.5, face * 0.4, rng() < 0.5 ? -0.8 : 0.6),
          length: 1.5 + rng() * 2.5,
          radius: 0.06 + rng() * 0.06,
          color: bark(),
          step: 0.6,
          curl: 0.7,
          sides: 4,
        });
      }
    }
  // the climbers up the face to the way, and now and then a tree grown up out of the wall's top
  for (let k = 0; k < len * 0.4; k++)
    grow(builder, rng, at(rng() * len, way * (0.8 + rng() * 0.4), -0.3), {
      direction: dir((rng() - 0.5) * 0.6, way * 0.15, 1),
      length: height * (0.5 + rng() * 0.6),
      radius: 0.1 + rng() * rng() * 0.25,
      color: bark(),
      step: 0.8,
      curl: 0.45,
      pull: [way * uz * 0.03, 0.02, -way * ux * 0.03], // held to the wall
      sides: 5,
      branches: 2,
      share: 0.4,
    });
  if (rng() < 0.45) wallTree(builder, crowns, at(len * (0.2 + rng() * 0.6), 0, height * 0.55), { height, root, leaf, random: rng });
}
// The mat at a wall's heart: one sheet of dark root drawn round the wall's section, foot to ragged top and down the far side,
// so nothing is seen through the wall between the roots in front of it. Its faces are roots too: bundles that cross one
// another on the slant, each a ridge standing out of the mat with a hollow either side, and the whole knotted and lumpy.
const MAT_ROWS = 7; // rows up each face of the mat
function rootMat(builder, { at, len, height, root, dust: earth, random: rng, noise: { fbm } }) {
  const cols = Math.max(2, Math.ceil(len / 0.6)),
    seed = (rng() * 1000) | 0,
    tops = [],
    points = [],
    col = dim(C(root, 0.05, rng), 0.62),
    // the strands over a face at (s, y): two sets of bundles crossing on the slant, each a ridge with soft hollows between
    strands = (s, y, face) => {
      const a = Math.abs(Math.sin(s * 1.9 + y * 0.8 * face + 2.4 * fbm(s * 0.2, y * 0.2 + face, 2, 214))),
        b = Math.abs(Math.sin(s * 1.3 - y * 1.1 * face + 3.1 * fbm(s * 0.17 + 9, y * 0.25, 2, 215)));
      return 0.2 * Math.max(a, b) ** 3 + 0.05 * Math.min(a, b);
    },
    profile = (s, top) => {
      const side = face => {
        const rows = [];
        for (let k = 0; k <= MAT_ROWS; k++) {
          const y = -0.6 + ((top - 0.3 + 0.6) * k) / MAT_ROWS,
            flare = 0.68 * Math.max(0, 1 - Math.max(0, y + 0.15) / 1.35) ** 2, // flaring root buttress skirt into the ground
            narrow = 0.62 + flare - 0.32 * (Math.max(0, y) / top) ** 2;
          const ridge = strands(s, y, face);
          rows.push([face * (narrow + ridge), y, ridge]);
        }
        return rows;
      };
      return [...side(-1), [0, top + 0.3, 0.1], ...side(1).reverse()];
    };
  for (let i = 0; i <= cols; i++) tops.push(height * (0.62 + 0.3 * fbm(i * 0.15, seed, 2, 211)));
  for (let i = 0; i <= cols; i++) {
    const s = (i / cols) * len;
    points.push(
      profile(s, tops[i]).map(([o, y, ridge], j) => [...at(s, o * (1 + 0.6 * (fbm(s * 0.5, j * 0.7 + seed, 2, 212) - 0.3)), y), ridge]),
    );
  }
  const rows = points[0].length,
    sand = C(earth),
    { ox, oy, oz } = builder,
    put = (i, j, ni) => {
      const p = points[i][j],
        k = (0.7 + 0.4 * fbm(p[0] * 0.6, p[2] * 0.6 + p[1], 2, 213)) * (0.65 + 3 * p[3]), // a strand paler, the hollows by it dark
        dust = Math.max(0, Math.min(0.68, (0.52 - p[1]) * 0.95)), // blown sand banked against its foot
        r = col[0] * k * (1 - dust) + sand[0] * dust,
        g = col[1] * k * (1 - dust) + sand[1] * dust,
        b = col[2] * k * (1 - dust) + sand[2] * dust;
      builder.raw(p[0] + ox, p[1] + oy, p[2] + oz, ni[0], ni[1], ni[2], r, g, b);
    },
    normal = (i, j) => {
      const v = (q, k, c) => points[Math.max(0, Math.min(cols, q))][Math.max(0, Math.min(rows - 1, k))][c],
        ax = v(i + 1, j, 0) - v(i - 1, j, 0),
        ay = v(i + 1, j, 1) - v(i - 1, j, 1),
        az = v(i + 1, j, 2) - v(i - 1, j, 2),
        bx = v(i, j + 1, 0) - v(i, j - 1, 0),
        by = v(i, j + 1, 1) - v(i, j - 1, 1),
        bz = v(i, j + 1, 2) - v(i, j - 1, 2),
        nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx,
        l = Math.hypot(nx, ny, nz) || 1;
      return [nx / l, ny / l, nz / l];
    };
  for (let i = 0; i < cols; i++)
    for (let j = 0; j + 1 < rows; j++) {
      const a = normal(i, j),
        b = normal(i + 1, j),
        c = normal(i + 1, j + 1),
        d = normal(i, j + 1);
      put(i, j, a);
      put(i + 1, j, b);
      put(i + 1, j + 1, c);
      put(i, j, a);
      put(i + 1, j + 1, c);
      put(i, j + 1, d);
    }
}
// A tree grown up out of a wall: a twisting trunk, limbs forking off it, and a thin crown of leaves at their ends.
function wallTree(builder, crowns, foot, { height, root, leaf: green, random: rng }) {
  const tips = [],
    col = dim(C(root, 0.08, rng), 0.9),
    leaf = C(green, 0.12, rng);
  grow(builder, rng, foot, {
    direction: [(rng() - 0.5) * 0.3, 1, (rng() - 0.5) * 0.3],
    length: height * 0.6 + 3 + rng() * 3,
    radius: 0.38 + rng() * 0.15,
    color: col,
    step: 1,
    curl: 0.4,
    pull: [0, 0.03, 0],
    sides: 7,
    branches: 4,
    share: 0.55,
    rise: 0.5,
    depth: 2,
    tips,
  });
  for (const t of tips) {
    // a few loose clumps of leaf round each twig's end, flattened, each its own green
    for (let c = 0; c < 3; c++) {
      const size = 0.45 + rng() * 0.6;
      crowns.add(
        plainUnitShapes().sph,
        dim(leaf, 0.75 + rng() * 0.5),
        TRS(
          t[0] + (rng() - 0.5) * 1.4,
          t[1] + (rng() - 0.3) * 0.6,
          t[2] + (rng() - 0.5) * 1.4,
          size * 1.5,
          size * 0.7,
          size * 1.3,
          rng() * TAU,
        ),
      );
    }
  }
}

/**
 * A root that lies along the ground: it wanders, half sunk, now humping up out of the earth and now diving under it, tapering as it goes, and puts out
 * side roots that do the same.
 *
 * @param {import('../builder/builder.js').GB} builder
 * @param {object} root
 * @param {number} root.x Where it comes out, metres.
 * @param {number} root.z
 * @param {number} root.turn The way it sets out, radians from x to z.
 * @param {number} root.length
 * @param {number} root.radius Half its thickness there.
 * @param {number} [root.depth=0] How many times its side roots put out more.
 * @param {number} [root.color]
 * @param {() => number} root.random
 * @param {(x: number, z: number) => number} root.groundAt The ground's height, in the builder's frame.
 */
export function groundRoot(builder, { x, z, turn, length, radius, depth = 0, color = WEATHERED, random: rng, groundAt }) {
  const pts = [],
    ph = rng() * TAU,
    col = dim(C(color, 0.1, rng), 0.9 + rng() * 0.5); // weathered paler than the earth it lies on
  let bend = 0;
  for (let t = 0; t <= length; t += 1.2) {
    const hump = t ? 0.25 + 0.55 * Math.sin(t * 0.3 + ph) : -1.5; // humped out of the earth, then under it; out of it at its foot
    pts.push([x, groundAt(x, z) + radius * hump, z]);
    bend = bend * 0.7 + (rng() - 0.5) * 0.35;
    turn += bend;
    x += Math.cos(turn) * 1.2;
    z += Math.sin(turn) * 1.2;
  }
  tube(builder, pts, { baseRadius: radius, color: col, sides: radius > 0.15 ? 6 : 4, random: rng });
  if (depth <= 0) return;
  for (let k = 0; k < 2; k++) {
    const i = 1 + ((rng() * (pts.length - 2) * 0.7) | 0),
      share = i / (pts.length - 1);
    if (i >= pts.length - 1) continue;
    const p = pts[i];
    groundRoot(builder, {
      random: rng,
      groundAt,
      color,
      x: p[0],
      z: p[2],
      turn: turn + (rng() < 0.5 ? -1 : 1) * (0.6 + rng() * 0.6),
      length: length * (1 - share) * 0.6,
      radius: radius * (1 - 0.8 * share) * 0.6,
      depth: depth - 1,
    });
  }
}

/**
 * Roots that lie over a stretch of ground like a net, each from a place of its own and its own way.
 *
 * @param {import('../builder/builder.js').GB} builder
 * @param {object} net
 * @param {number} net.count How many are set out.
 * @param {(random: () => number) => [number, number] | null} net.place Where the next comes out, [x, z] in metres; null where none may.
 * @param {number[]} [net.length=[12, 14]] Metres: the shortest, and how much longer one may be.
 * @param {number[]} [net.radius=[0.14, 0.4]] Half its thickness, metres: the thinnest, and how much thicker one may be.
 * @param {boolean} [net.fewThick=true] Whether thick ones are few among many thin, else every thickness is as common.
 * @param {number} [net.depth=2] As {@link groundRoot}'s, and so `color`, `random` and `groundAt`.
 * @param {number} [net.color]
 * @param {() => number} net.random
 * @param {(x: number, z: number) => number} net.groundAt
 */
export function rootNet(
  builder,
  { count, place, length = [12, 14], radius = [0.14, 0.4], fewThick = true, depth = 2, color, random, groundAt },
) {
  for (let k = 0; k < count; k++) {
    const at = place(random);
    if (!at) continue;
    groundRoot(builder, {
      x: at[0],
      z: at[1],
      turn: random() * TAU,
      length: length[0] + random() * length[1],
      radius: radius[0] + random() * (fewThick ? random() : 1) * radius[1],
      depth,
      color,
      random,
      groundAt,
    });
  }
}
