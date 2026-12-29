/**
 * What is made round: thrown on a wheel, turned on a lathe, blown, beaten, put together from staves. Each from a profile,
 * the outline of its side from the foot to the rim; and the bent rod of a handle.
 *
 * ```js
 * const wall = hollow([[0.1, 0, 0.8], [0.18, 0.15, 1], [0.12, 0.32, 1]], 0.01); // up the outside and down within
 * ```
 *
 * @level matter
 * @need a jar, a bowl, a barrel or a table leg from its outline
 * @module
 */
import { Matrix4 } from 'three';
import { layFrame } from '../builder/builder-frame.js';
import { writeShared } from './shared-corners.js';

const TAU = Math.PI * 2,
  INSIDE = 0.5, // how bright a vessel's inside is beside its outside
  JOINT_SHADE = 0.5, // how bright the joint between two staves is
  PLAIN_JOINT = 0.66, // and the darker side of one from across a room
  // Near, across a room and far: how far, in metres, a flat face may lie from the round it stands for, how far a point of an outline from the
  // line past it, and the fewest and the most faces there are.
  OFF_ROUND = [0.0005, 0.0025, 0.012],
  OFF_LINE = [0.0005, 0.0025, 0.008],
  THIN_LIP = 0.005, // metres: the lip of a thinner wall is an edge
  FEWEST = [8, 6, 5],
  BROAD = 0.4, // metres: the radius from which corners would be seen in twenty sides, as of a table one sits at
  MOST_BROAD = 34,
  MOST = [20, 10, 6];

// Which way the side faces at each point of a profile, `[outward, up]`. Two points at one place make a sharp edge there: each faces as
// the side next to it does.
function facings(profile) {
  const along = i => {
    const [r0, y0] = profile[i],
      [r1, y1] = profile[i + 1],
      long = Math.hypot(r1 - r0, y1 - y0);
    return long < 1e-6 ? null : [(y1 - y0) / long, (r0 - r1) / long];
  };
  return profile.map((_, i) => {
    const before = i ? along(i - 1) : null,
      after = i < profile.length - 1 ? along(i) : null,
      [ax, ay] = before ?? after ?? [1, 0],
      [bx, by] = after ?? before ?? [1, 0],
      long = Math.hypot(ax + bx, ay + by) || 1;
    return [(ax + bx) / long, (ay + by) / long];
  });
}

/**
 * How many faces what is made round needs to look it: a wine cask more than an inkwell, and both fewer from across a room.
 *
 * @param {number} radius Metres.
 * @param {number} [detail=0] 0 near, 1 across a room, 2 far.
 * @returns {number} An even number, but far off.
 */
export function sidesFor(radius, detail = 0) {
  const wanted = Math.PI / Math.acos(1 - Math.min(1, OFF_ROUND[detail] / radius));
  const most = detail || radius < BROAD ? MOST[detail] : MOST_BROAD;
  return Math.min(most, Math.max(FEWEST[detail], 2 * Math.round(wanted / 2)));
}

/**
 * An outline without the points that would not be missed: each lies on the line between those that are left, near enough for the eye.
 *
 * @param {number[][]} profile `[radius, height, brightness]`, metres.
 * @param {number} [detail=0] As `sidesFor` takes it.
 * @returns {number[][]} The points that are left, the first and the last with them.
 */
export function plainer(profile, detail = 0) {
  const off = OFF_LINE[detail],
    keep = new Set([0, profile.length - 1]),
    between = (from, to) => {
      const [r0, y0] = profile[from],
        run = [profile[to][0] - r0, profile[to][1] - y0],
        long = Math.hypot(...run) || 1;
      let farthest = 0,
        which = 0;
      for (let i = from + 1; i < to; i++) {
        const away = Math.abs((profile[i][0] - r0) * run[1] - (profile[i][1] - y0) * run[0]) / long;
        if (away > farthest) [farthest, which] = [away, i];
      }
      if (farthest <= off) return;
      keep.add(which);
      between(from, which);
      between(which, to);
    };
  between(0, profile.length - 1);
  return profile.filter((_, i) => keep.has(i));
}

/**
 * How wide a profile is at a height.
 *
 * @param {number[][]} profile `[radius, height]` from the foot to the rim.
 * @param {number} height Metres.
 * @returns {number} The radius there, metres.
 */
export function radiusAt(profile, height) {
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1],
      [r1, y1] = profile[i];
    if (height >= y0 && height <= y1 && y1 > y0) return r0 + ((r1 - r0) * (height - y0)) / (y1 - y0);
  }
  return profile[height <= profile[0][1] ? 0 : profile.length - 1][0];
}

/**
 * The profile of the whole wall of an open vessel: up its outside, over a rounded lip and down its inside to the floor.
 *
 * @param {number[][]} profile Its outside, `[radius, height, brightness]` from the foot to the rim.
 * @param {number} thick How thick its wall is, metres.
 * @param {number} [detail=0] As `sidesFor` takes it. From across a room its lip is an edge, and its inside goes straight down as far as one
 *   sees into it.
 * @returns {number[][]} The whole of it.
 */
export function hollow(profile, thick, detail = 0) {
  const [rim, top, bright = 1] = profile.at(-1),
    floor = profile[0][1] + thick,
    within = radius => Math.max(0.001, radius - thick);
  if (detail) {
    const [low, deep] = seenInto(profile, thick, floor);
    return [...profile, [within(rim), top, bright * 0.9], [low, deep, INSIDE * 0.8], [0, deep, INSIDE * 0.8]];
  }
  const inside = profile
      .slice(1, -1)
      .reverse()
      .filter(([radius, height]) => height > floor && radius > thick * 1.5)
      .map(([radius, height]) => [radius - thick, height, INSIDE]),
    lip =
      thick < THIN_LIP
        ? [
            [rim, top, bright],
            [within(rim), top, bright * 0.9],
          ]
        : [
            [rim, top - thick * 0.4, bright],
            [rim - thick * 0.5, top, bright * 1.06],
            [within(rim), top - thick * 0.4, bright * 0.8],
          ];
  return [...profile.slice(0, -1), ...lip, ...inside, [within(radiusAt(profile, floor)), floor, INSIDE * 0.8], [0, floor, INSIDE * 0.8]];
}

// How deep a straight wall from the lip can go and still be within the vessel, `[radius, height]`: to the floor of a bowl, to the neck of a
// jug, to the stem of a goblet.
function seenInto(profile, thick, floor) {
  const [rim, top] = profile.at(-1);
  let deepest = null;
  for (let i = profile.length - 2; i >= 0; i--) {
    const height = Math.max(floor, profile[i][1]),
      radius = Math.max(0.001, radiusAt(profile, height) - thick),
      // how wide the straight wall is at a height
      wallAt = y => radius + ((rim - thick - radius) * (y - height)) / (top - height || 1);
    if (deepest && profile.slice(i + 1, -1).some(([r, y]) => y > height && wallAt(y) > r)) break;
    deepest = [radius, height];
    if (height === floor) break;
  }
  return deepest;
}

/**
 * Turns a profile round the upright through the origin.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its stuff.
 * @param {number[][]} profile `[radius, height, brightness (1)]` from the foot to the rim, metres. A point told twice is a sharp edge.
 * @param {object} shape
 * @param {number} [shape.sides=16] Faces round it.
 * @param {number} [shape.flat=1] How deep it is beside its breadth: under 1 a flask, flat from front to back.
 * @param {(angle: number, height: number) => number} [shape.drawn] How far it strays from round there, 1 for not at all: a hand's work, a
 *   lip drawn out to pour. The angle goes from +z towards +x.
 * @param {number[]} [shape.at=[0, 0, 0]] Where the upright it is turned round stands, `[x, y, z]` metres.
 * @param {number[]} color Linear colour.
 */
export function turned(builder, profile, { sides = 16, flat = 1, drawn, at: [x, rise, z] = [0, 0, 0] }, color) {
  const faces = facings(profile),
    corners = [],
    triangles = [];
  for (const [ring, [radius, y, bright = 1]] of profile.entries()) {
    const [out, up] = faces[ring];
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * TAU,
        sin = Math.sin(angle),
        cos = Math.cos(angle),
        wide = radius * (drawn ? drawn(angle, y) : 1),
        nz = (cos * out) / flat,
        long = Math.hypot(sin * out, up, nz) || 1;
      corners.push([x + sin * wide, rise + y, z + cos * wide * flat, (sin * out) / long, up / long, nz / long, bright]);
    }
  }
  for (let ring = 0; ring < profile.length - 1; ring++) {
    const [r0, y0] = profile[ring],
      [r1, y1] = profile[ring + 1];
    if (Math.abs(r1 - r0) + Math.abs(y1 - y0) < 1e-6) continue;
    for (let i = 0; i < sides; i++) {
      const a = ring * sides + i,
        b = ring * sides + ((i + 1) % sides);
      if (r0 > 1e-6) triangles.push(a, b, b + sides);
      if (r1 > 1e-6) triangles.push(a, b + sides, a + sides);
    }
  }
  writeShared(builder, corners, triangles, color);
}

/**
 * Turns a profile round an upright that stands elsewhere, or leans: a glide under a chair's leg, a tap on a bench, a castor's wheel.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its stuff.
 * @param {number[] | Matrix4} place Where its foot is, `[x, y, z]` metres, or a frame of its own, for one that leans or lies.
 * @param {number[][]} profile As `turned` takes it.
 * @param {object} shape As `turned` takes it.
 * @param {number[]} color Linear colour.
 */
export function turnedAt(builder, place, profile, shape, color) {
  const takeOff = layFrame(builder, Array.isArray(place) ? new Matrix4().makeTranslation(...place) : place);
  turned(builder, profile, shape, color);
  takeOff();
}

/**
 * Staves set round in a ring, each a little rounded, with the dark joints between them: the wall of a barrel, a bucket or a tankard.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its wood.
 * @param {number[][]} profile As `turned` takes it.
 * @param {object} shape
 * @param {number} [shape.staves=14] How many.
 * @param {number} [shape.seed=1] Which wood: each stave has a tone of its own.
 * @param {boolean} [shape.plain=false] From across a room or a street: each stave is one face, darker towards one side of it, and that edge
 *   is its joint.
 * @param {number[]} color Linear colour.
 */
export function staved(builder, profile, { staves = 14, seed = 1, plain = false }, color) {
  const faces = facings(profile),
    corners = [],
    triangles = [],
    // where across a stave, how bright, and how far its face still leans to its joint
    across = plain
      ? [
          [0, PLAIN_JOINT, 0],
          [1, 1.04, 0],
        ]
      : [
          [0.02, JOINT_SHADE, 0.62],
          [0.14, 1, 0.3],
          [0.86, 1, -0.3],
          [0.98, JOINT_SHADE, -0.62],
        ];
  for (let stave = 0; stave < staves; stave++) {
    const first = corners.length,
      wave = Math.sin(seed * 7.13 + stave * 41.7) * 9973.1,
      own = 0.88 + 0.22 * (wave - Math.floor(wave)),
      middle = ((stave + 0.5) / staves) * TAU;
    for (const [ring, [radius, y, bright = 1]] of profile.entries()) {
      const [out, up] = faces[ring];
      for (const [share, shade, lean] of across) {
        const angle = ((stave + share) / staves) * TAU,
          faced = middle + (angle - middle) * (plain ? 1 : 0.7) - (lean * TAU) / staves / 2,
          deep = radius * (shade < 1 && !plain ? 0.985 : 1);
        corners.push([
          Math.sin(angle) * deep,
          y,
          Math.cos(angle) * deep,
          Math.sin(faced) * out,
          up,
          Math.cos(faced) * out,
          bright * own * shade,
        ]);
      }
    }
    const n = across.length;
    for (let ring = 0; ring < profile.length - 1; ring++) {
      const [[r0, y0], [r1, y1]] = [profile[ring], profile[ring + 1]];
      if (Math.abs(r1 - r0) + Math.abs(y1 - y0) < 1e-6) continue; // a sharp edge is told twice
      for (let i = 0; i < (plain ? n - 1 : n); i++) {
        const a = first + ring * n + i,
          joint = i === n - 1; // to the first edge of the next stave, whose corners are not written yet
        const b = joint ? (stave === staves - 1 ? ring * n : first + profile.length * n + ring * n) : a + 1;
        if (r0 > 1e-6) triangles.push(a, b, b + n);
        if (r1 > 1e-6) triangles.push(a, b + n, a + n);
      }
    }
  }
  writeShared(builder, corners, triangles, color);
}

/**
 * A rod bent along points: a handle, a hoop, a bail, the rim of a basket.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its stuff.
 * @param {number[][]} points Its middle, `[x, y, z]` metres, one after another.
 * @param {object} shape
 * @param {number} shape.thick Metres through it.
 * @param {number} [shape.wide] Metres the other way, along `across`; as thick as it is if not said.
 * @param {number[]} [shape.across=[1, 0, 0]] Which way its breadth lies; not along the rod.
 * @param {number} [shape.sides=6] Faces round it.
 * @param {number} [shape.twist=0] How strongly it looks twisted of strands, light and dark by turns.
 * @param {boolean} [shape.closed=false] Its end meets its start.
 * @param {boolean} [shape.sunk=false] Its ends are in what it stands on, and are not drawn.
 * @param {number[]} color Linear colour.
 */
export function bentRod(
  builder,
  points,
  { thick, wide = thick, across = [1, 0, 0], sides = 6, twist = 0, closed = false, sunk = false },
  color,
) {
  const n = points.length,
    corners = [],
    triangles = [];
  for (let i = 0; i < n; i++) {
    const before = points[closed ? (i + n - 1) % n : Math.max(0, i - 1)],
      after = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)],
      way = [after[0] - before[0], after[1] - before[1], after[2] - before[2]],
      up = [way[1] * across[2] - way[2] * across[1], way[2] * across[0] - way[0] * across[2], way[0] * across[1] - way[1] * across[0]],
      upLong = Math.hypot(...up) || 1,
      wayLong = Math.hypot(...way) || 1,
      over = up.map(v => v / upLong),
      ahead = way.map(v => v / wayLong),
      side = [over[1] * ahead[2] - over[2] * ahead[1], over[2] * ahead[0] - over[0] * ahead[2], over[0] * ahead[1] - over[1] * ahead[0]];
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * TAU,
        a = Math.cos(angle),
        b = Math.sin(angle),
        normal = side.map((v, axis) => v * a * thick + over[axis] * b * wide),
        long = Math.hypot(...normal) || 1;
      corners.push([
        ...points[i].map((v, axis) => v + (side[axis] * a * wide + over[axis] * b * thick) / 2),
        normal[0] / long,
        normal[1] / long,
        normal[2] / long,
        twist ? 1 + twist * ((i + k) % 2 ? 0.5 : -0.5) : 1,
      ]);
    }
  }
  for (let i = 0; i < (closed ? n : n - 1); i++)
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k,
        b = i * sides + ((k + 1) % sides),
        next = ((i + 1) % n) * sides;
      triangles.push(a, b, next + (b % sides), a, next + (b % sides), next + k);
    }
  if (!closed && !sunk)
    for (let k = 1; k < sides - 1; k++) {
      const last = (n - 1) * sides;
      triangles.push(0, k + 1, k, last, last + k, last + k + 1);
    }
  writeShared(builder, corners, triangles, color);
}
