/**
 * Squat, misshapen towers of rough slabs: four faces that rake in from a broad foot, each bowed its own way, hunched over to one side, course on
 * course of slabs no two of which lie true; and the shells and backbones of old seas that stand out of the stone. A broch, a hermit's tower, a
 * worn stepped tomb. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { fossils, rakedWalls } from 'roamwright/geometry/towns/raked-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * // `spots` are places on its faces: a window left open in the front, a door at the foot of the back, a hook on the right
 * const walls = { wide: 10, high: 11, head: 0.35, lean: 0.9 };
 * const slit = { face: 'front', up: 8, wide: 1.4, high: 1.3 }, way = { face: 'back', wide: 1.2, high: 2 }, hook = { face: 'right', up: 3 };
 * const { spots, faces, top } = rakedWalls(into, { ...walls, spots: [slit, way, hook] });
 * fossils(into, { at: faces.at, fits: faces, count: 80 });
 * ```
 *
 * @level part
 * @need a squat tower of rough slabs, a broch, a hunched or bowed wall, fossils in a stone face
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, solidsOf, wallOf } from './stonework-parts.js';

const FACES = ['front', 'right', 'back', 'left'],
  OUT = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ], // the way each looks
  { vnoise } = createNoise(967),
  hash = createHash(967);

/**
 * How such walls stand, for whatever lies on them or within them.
 * @param {object} own What `rakedWalls` was told: `wide`, `high`, `head`, `rake`, `lean`, `bowed`, `uneven` and `course` as it takes them, its `seed`, and `aside`,
 *   its `leanAside`.
 * @returns {{ middle: (up: number) => number[], half: (up: number, face: number) => number,
 *   spot: (face: number, up: number, along: number, out: number) => number[] }} The middle of it at so many metres up, `[x, z]`; how far a face
 *   stands from there; and a point `along` a face from its middle and `out` from the middle of all, `[x, z]`.
 */
export function rakedShape(own) {
  const { wide, high, head, rake, lean, aside = 0, bowed, uneven, course, seed } = own,
    middle = up => {
      const share = up / high;
      return [aside * share, lean * share ** 1.6];
    },
    half = (up, face) => {
      const share = Math.min(1, Math.max(0, up / high));
      return (
        (wide / 2) * (1 + (head - 1) * share ** rake) +
        bowed * Math.sin(Math.PI * share) * (hash(face, 3, seed) - 0.4) +
        uneven * (hash(Math.round(up / course), face, seed + 4) - 0.5)
      );
    };
  return {
    middle,
    half,
    spot(face, up, along, out) {
      const [x, z] = middle(up),
        [dx, dz] = OUT[face];
      return [x + dx * out + dz * along, z + dz * out - dx * along];
    },
  };
}

/**
 * The walls. Their joints: `top`, the foot of a roof; `faces`, which `fossils` lie on; `spots`, one for each it was asked for, at its height on
 * its face and looking out of it.
 */
export const rakedWalls = placedPart(
  'rakedWalls',
  {
    wide: [10, 0.5, 200, 'm'], // at the foot, both ways
    high: [11, 0.5, 200, 'm'],
    head: [0.35, 0.02, 1.5], // how wide it is at the top, of that
    rake: [0.7, 0.2, 4], // under 1 it draws in at the foot and stands steeper above; 1 is a straight rake
    lean: [0, -40, 40, 'm'], // how far its top is over its front
    leanAside: [0, -40, 40, 'm'],
    bowed: [0.7, 0, 10, 'm'], // how far a face may belly out or in
    uneven: [0.16, 0, 4, 'm'], // how far a course is out of true
    course: [0.7, 0.1, 6, 'm'],
    slab: [1.25, 0.1, 12, 'm'], // how long one is, more or less
    thick: [0.7, 0.05, 10, 'm'],
    proud: [0.15, 0, 3, 'm'], // how far one may stand out beside the next
    canted: [0.045, 0, 0.6, 'rad'],
    corners: [0.65, 0, 6, 'm'], // the lumps of rock that bind them, 0 for none
    washed: [0.45, 0, 1], // how dark old rain has run down from under the roof
    packing: [null], // the dark between the slabs, seen in their joints from outside and within; null, none
    from: [0, 0, 1], // the share of its height it is built from, and to: for a coat over a part of it
    to: [1, 0, 1],
    spots: [[]], // `{ face, up, along, wide, high }`, metres, on its `front`, `right`, `back` or `left`; one with a size is an opening left there
    stone: [null], // one color or a list of them
    vary: [0.08, 0, 1],
    sunk: [0.3, 0, 40, 'm'],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, high, course, slab, thick, proud, canted, corners, washed, packing, vary, sunk } = own,
      chance = mulberry32(own.seed),
      // told apart from the seed of one of many, so that a coat has the slabs of what it covers
      shape = { ...own, aside: own.leanAside },
      { half, spot } = rakedShape(shape),
      tones = (Array.isArray(own.stone) ? own.stone : [own.stone]).map(tone => wallOf(into, tone)),
      builder = into[own.stuff],
      spots = own.spots.map(({ face: name, up = 0, along = 0, wide: across = 0, high: tall = 0 }) => {
        const face = FACES.indexOf(name);
        if (face < 0) throw new Error(`A spot is on the ${FACES.join(', ')}, not the "${name}"`);
        return { face, up, along, across, tall };
      }),
      rows = Math.max(1, Math.round(high / course)),
      tall = high / rows;
    // what of a course between two points along a face is not left open there: `[middle, length]` of each piece
    const pieces = (face, up, from, to) =>
      spots
        .filter(
          ({ face: its, up: low, tall: open, across }) => across && its === face && up + tall * 0.6 > low && up + tall * 0.4 < low + open,
        )
        .reduce(
          (runs, { along, across }) =>
            runs.flatMap(([a, b]) => [
              [a, Math.min(b, along - across / 2)],
              [Math.max(a, along + across / 2), b],
            ]).filter(([a, b]) => b - a > 0.06), // prettier-ignore
          [[from, to]],
        )
        .map(([a, b]) => [(a + b) / 2, b - a]);
    inFrame(into, own, () => {
      for (let i = 0; i < rows; i++) {
        const built = i / rows >= own.from - 1e-6 && i / rows < own.to - 1e-6,
          up = i * tall,
          foot = i ? 0 : sunk;
        for (let face = 0; face < 4; face++) {
          const reach = half(up, face),
            count = Math.max(1, Math.round((2 * reach) / (slab * (0.72 + 0.56 * hash(i, face, 962))))),
            step = (2 * reach) / count,
            yaw = (face * Math.PI) / 2;
          for (let k = 0; k < count; k++) {
            const along = Math.min(reach - step / 2, -reach + (k + 0.5 + (i % 2) / 2) * step), // each course breaks joint with the last
              out = reach - thick * 0.43 + (hash(i * 7 + k, face, 963) - 0.5) * 2 * proud,
              bands = vnoise(along * 0.9 + face * 17, 0.5, 967),
              wash = 1 - washed * Math.min(1, Math.max(0, (bands - 0.55) / 0.3)) * (0.4 + (0.6 * up) / high),
              color = dim(shaded(tones[Math.floor(hash(i, k + face * 31, 968) * tones.length)], vary, chance), wash),
              turned = (chance() - 0.5) * 2 * canted,
              tipped = (chance() - 0.5) * 2 * canted;
            if (!built) continue;
            for (const [middle, long] of pieces(face, up, along - step / 2, along + step / 2)) {
              const [x, z] = spot(face, up, middle, out);
              builder.box(x, up - foot, z, long - 0.02, tall * (0.85 + 0.3 * hash(k, i, 966)) + foot, thick, color, yaw + turned, tipped);
            }
          }
          if (packing !== null && built)
            for (const [middle, long] of pieces(face, up, thick * 0.25 - reach, reach - thick * 0.25)) {
              const [x, z] = spot(face, up, middle, reach - thick * 0.43);
              builder.box(x, up - 0.03, z, long, tall + 0.06, thick * 0.43, paint(into, packing), yaw);
            }
        }
        if (corners && i % 2 === 0)
          for (let face = 0; face < 4; face++) {
            const reach = half(up, face),
              size = corners * (1.2 + 0.8 * chance()),
              turned = chance() * TAU,
              color = shaded(tones[(i + face) % tones.length], vary, chance),
              [x, z] = spot(face, up, half(up, (face + 1) % 4) - 0.2 - thick * 0.1, reach - thick * 0.2);
            if (built) builder.add(into.shapes.rock, color, TRS(x, up + tall * 0.43, z, size, size * 0.8, size, turned));
          }
      }
    });
    const [tx, tz] = rakedShape(shape).middle(high),
      rim = 2 * half(high, 0);
    return {
      top: uprightJoint(own, [tx, high, tz], { wide: rim, deep: rim }),
      faces: uprightJoint(own, [0, 0, 0], { wide, high, shape, open: spots.filter(({ across }) => across) }),
      spots: spots.map(({ face, up, along, across, tall: open }) => {
        const [x, z] = spot(face, up, along, half(up, face));
        return uprightJoint(own, [x, up, z], { wide: across, deep: open }, (face * Math.PI) / 2);
      }),
      solids: solidsOf(own, wide, wide),
    };
  },
);

// A coiled shell in relief on its slab: one ridge wound in on itself, `size` metres across, `raw` triangles from its lip to its heart.
function coil(builder, size, color, detail) {
  const steps = [22, 14, 9][detail],
    turns = 2.3,
    rim = i => (size / 2) * Math.exp(-0.36 * turns * TAU * (i / steps) * 0.42),
    around = i => (i / steps) * turns * TAU,
    line = (i, share, out) => {
      const r = rim(i) * share;
      return [Math.cos(around(i)) * r, Math.sin(around(i)) * r, out * rim(i)];
    },
    // the outer flank of the ridge, then the inner
    bands = [
      [1, -0.1, 0.74, 0.34],
      [0.74, 0.34, 0.4, 0],
    ];
  const quad = (a, b, c, d, tone) => {
    const [ux, uy, uz] = b.map((value, k) => value - a[k]),
      [vx, vy, vz] = d.map((value, k) => value - a[k]),
      normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
      length = Math.hypot(...normal) || 1;
    for (const corner of [a, b, c, a, c, d]) builder.raw(...corner, ...normal.map(value => value / length), ...tone);
  };
  for (let i = 0; i < steps; i++)
    for (const [from, low, to, up] of bands)
      quad(line(i, from, low), line(i + 1, from, low), line(i + 1, to, up), line(i, to, up), dim(color, i % 2 ? 0.86 : 1.04));
}

/**
 * Coiled shells and runs of backbone that stand out of a face of stone, on `walls.faces` of `rakedWalls`, or strewn over the upright flat of any
 * other joint that says how wide and high it is.
 */
export const fossils = placedPart(
  'fossils',
  {
    count: [40, 0, 2000],
    size: [0.7, 0.03, 20, 'm'], // a shell's; no two are of one
    bones: [0.33, 0, 1], // the share that are backbones and not shells
    joints: [7, 2, 60], // how many bones in one
    from: [0.04, 0, 1], // where on the wall, shares of its height
    to: [0.94, 0, 1],
    tone: [0xcfc09a],
    vary: [0.08, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { count, size, bones, joints, vary, detail, fits } = own,
      { wide, high, shape, open = [] } = fits ?? {};
    if (!(wide && high)) throw new Error('Fossils stand on a face that says how wide and high it is: `on: "walls.faces"`');
    const chance = mulberry32(own.seed),
      color = paint(into, own.tone),
      builder = into[own.stuff],
      walls = shape && rakedShape(shape),
      // a frame on the wall, x along it and z out of it
      put = (face, along, up, out, roll) => {
        if (!walls) return TRS(along, up, out, 1, 1, 1, 0, 0, roll).clone();
        const [x, z] = walls.spot(face, up, along, walls.half(up, face) + out);
        return TRS(x, up, z, 1, 1, 1, (face * Math.PI) / 2, 0, roll).clone();
      },
      draw = (frame, make) => inFrame(into, { ...own, at: own.at.clone().multiply(frame) }, make);
    for (let i = 0; i < count; i++) {
      const face = walls ? i % 4 : 0,
        up = high * (own.from + (own.to - own.from) * chance()),
        reach = walls ? walls.half(up, face) : wide / 2,
        across = size * (0.6 + 0.8 * chance()),
        along = (chance() - 0.5) * 2 * Math.max(0, reach - across),
        roll = chance() * TAU,
        tone = shaded(color, vary, chance),
        coiled = chance() >= bones,
        hangs = open.some(
          spot =>
            spot.face === face &&
            Math.abs(along - spot.along) < (spot.across + across) / 2 + 0.2 &&
            Math.abs(up - spot.up - spot.tall / 2) < (spot.tall + across) / 2 + 0.2,
        );
      if (hangs) continue; // over an opening there is no stone for it
      if (coiled) draw(put(face, along, up, 0.1, roll), () => coil(builder, across, tone, detail));
      else
        draw(put(face, along, up, 0.03, (roll / TAU - 0.5) * 0.8), () => {
          const bone = across * 0.28;
          for (let k = 0; k < joints; k++) {
            const x = (k - (joints - 1) / 2) * bone * 1.08,
              y = Math.sin(k * 0.9 + roll) * bone * 0.7,
              scale = 1 - 0.5 * (k / joints);
            builder.box(
              x,
              y - (bone * scale) / 2,
              0,
              bone * scale,
              bone * scale * 0.85,
              bone * scale,
              tone,
              0,
              0,
              Math.cos(k * 0.9 + roll) * 0.5,
            );
            if (!detail)
              builder.box(x, y - bone * scale * 0.95, 0, bone * scale * 0.3, bone * scale * 1.9, bone * scale * 0.7, dim(tone, 0.94));
          }
        });
    }
    return {};
  },
);
