/**
 * Flowers and weeds as whole plants: a rosette at the root, stalks that carry their leaves in the order of their kind, buds, open
 * heads and spent ones. A kind is a row of numbers (`geometry/plants/herb-kinds.js`), so a world adds its own; `createDrifts` says where each grows, in
 * stands some tens of paces across. Drawn by `rendering/plants/plant-material.js`. Worker-safe.
 *
 * ```js
 * const { driftOf, pick } = createDrifts();
 * const kind = pick(null, 12, 40, 0.3); // the flower that grows there, or null
 * const thick = driftOf('poppy', 12, 40); // 0 to 1
 * ```
 *
 * @level whole
 * @need wild flowers and weeds in drifts, as they grow in a meadow
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mixed, moved, unit } from '../../math/numbers/vectors.js';
import { createPlantShape, direction, limberOf, linear } from './plant-parts.js';

const STEM = linear(0x5f7336),
  BUD = linear(0x5f7c35),
  SPENT = linear(0x5a4c38),
  POD = linear(0x8a5a4c),
  ALL_OPEN = [0.86, 0.86, 1], // a raceme's season unless its kind tells one
  BARREN_TOP = 0.92, // how far up a stem that does not flower its leaves stand
  // How much of a plant each ring keeps: its leaves, whether a leaf is drawn in its leaflets (or, a long feather, in the few its kind keeps), its petals and florets, and how
  // much broader what is left is drawn so that the plant keeps its cover and its colour
  MADE_OUT = 0.003, // metres of half-width a stalk has to have to be seen by itself beyond the middle ring
  KEPT = Object.freeze([
    Object.freeze({ leaves: 1, parts: 1, florets: 1, broad: 1, stalks: 1 }),
    Object.freeze({ leaves: 0.7, parts: 0, feather: 1, florets: 0.5, broad: 1.25, stalks: 0.6 }),
    Object.freeze({ leaves: 0.45, parts: 0, florets: 0, broad: 1.8, stalks: 0.34 }),
  ]);

// Attach leaves to the straight sections actually drawn. On long shoots the arc can clear the stalk by several centimetres.
function onStalk(foot, bend, tip, turn, end, t) {
  if (t >= end) return tip;
  if (!bend) return mixed(foot, tip, t / end);
  return t < turn ? mixed(foot, bend, t / turn) : mixed(bend, tip, (t - turn) / (end - turn));
}

// One leaf, whole or in its leaflets: a feather of pairs with one at its end, or a clover's three from one point.
function frond(shape, spec, kept, { at, heading, size, colour, light, outward }) {
  const lift = spec.lift ?? 0.4,
    way = direction(heading, Math.PI / 2 - lift),
    length = spec.length * size,
    part = shape.newPart();
  let foot = at;
  if (spec.stemmed) {
    foot = [at[0], at[1] + lerp(spec.stemmed[0], spec.stemmed[1], size - 0.6), at[2]];
    if (kept.parts)
      shape.stalk([[at[0] - way[0] * 0.02, 0, at[2] - way[2] * 0.02], foot], [0.0006, 0.0005], { colour: STEM, part, light: [0.1, light] });
    for (let k = 0; k < 3; k++)
      shape.leaf({
        at: foot,
        way: direction(heading + (k * TAU) / 3, 1.42),
        length: length * kept.broad,
        width: spec.width * size * kept.broad,
        widest: 0.62,
        colour,
        tint: 0.55,
        part,
        light,
      });
    return;
  }
  const parts = kept.parts ? spec.parts : kept.feather ? spec.feather : 0;
  if (!parts) {
    shape.leaf({
      at: foot,
      way,
      length,
      width: spec.width * size * (spec.parts ? 0.8 : 1) * kept.broad,
      lengths: kept.parts ? (spec.lengths ?? 2) : 1,
      droop: spec.droop,
      colour,
      tint: 0.55,
      part,
      light,
      outward,
    });
    return;
  }
  const point = t => {
      const p = moved(foot, way, length * t);
      p[1] -= spec.droop * length * t * t;
      return p;
    },
    bend = point(0.5),
    end = point(0.92),
    joint = t => onStalk(foot, bend, end, 0.5, 0.92, t),
    pairs = Math.floor(parts / 2),
    // fewer leaflets, each broader: the feather keeps its cover and the light between them
    broad = 1 + (spec.parts / parts - 1) * 0.6;
  if (kept.parts) shape.stalk([foot, bend, end], [0.0011, 0.0009, 0.0004], { colour, part, light, tint: 0.55 });
  for (let k = 0; k < pairs; k++) {
    const t = 0.28 + (k / pairs) * 0.6;
    for (const side of [-1, 1])
      shape.leaf({
        at: joint(t),
        way: direction(heading + side * 0.95, Math.PI / 2 - lift * 0.6 + spec.droop * t),
        length: spec.width * size * 2.3 * (1 - Math.abs(t - 0.5) * 0.7),
        width: spec.width * size * 0.52 * broad,
        colour,
        tint: 0.55,
        part,
        light,
        outward,
      });
  }
  shape.leaf({
    at: joint(0.76),
    way: direction(heading, Math.PI / 2 - lift + spec.droop * 1.4),
    length: length * 0.26,
    width: spec.width * size * 0.62 * broad,
    colour,
    tint: 0.55,
    part,
    light,
    outward,
  });
}

// Florets all over a round head.
function globeHead(few, head, shape, middle, size) {
  for (let k = 0, n = few(head.globe); k < n; k++) {
    const way = direction(k * 2.4, Math.acos(1 - (1.7 * (k + 0.5)) / n));
    shape.leaf({
      at: moved(middle, way, head.size * 0.25),
      way,
      length: head.size * 0.85,
      width: head.size * 0.24 * size,
      widest: 0.7,
      colour: head.heartColour,
      tipColour: head.colour,
      tint: 0,
      light: 0.8 + 0.18 * way[1],
    });
  }
}

// Florets on rays from one place, level at the top.
function flatHead({ few, head, at, up, rng, kept, shape, size }) {
  const n = few(head.flat),
    base = moved(at, up, -head.across * 0.4);
  for (let k = 0; k < n; k++) {
    const a = k * 2.4,
      r = Math.sqrt((k + 0.5) / n) * head.across * 0.5,
      p = [at[0] + Math.cos(a) * r, at[1] + (rng() - 0.5) * 0.006 - r * 0.12, at[2] + Math.sin(a) * r];
    if (kept.parts && k % 3 === 0) shape.stalk([base, p], [0.0007, 0.0005], { colour: STEM, light: [0.7, 0.85] });
    shape.floret({
      at: p,
      up: unit([(p[0] - at[0]) * 6, 1, (p[2] - at[2]) * 6]),
      petals: kept.parts ? 5 : 3,
      length: head.size * size,
      width: head.size * 0.62 * size,
      widest: 0.6,
      cup: 0.25,
      colour: k % 4 ? head.colour : head.heartColour,
      light: 0.93,
    });
  }
}

// A clock of down: a pale ball that is mostly air.
function downClock({ head, at, up, few, shape, size }) {
  const ball = Math.max(head.size ?? 0, 0.017),
    middle = moved(at, up, ball * 0.8);
  for (let k = 0, n = few(18); k < n; k++) {
    const way = direction(k * 2.4, Math.acos(1 - (2 * (k + 0.5)) / n));
    shape.leaf({
      at: moved(middle, way, ball * 0.45),
      way,
      length: ball * 0.6,
      width: ball * 0.2 * size,
      widest: 0.9,
      colour: linear(0xd8d2c4),
      tint: 0,
      light: 0.97,
    });
  }
}

// A flower at the end of its stalk: open, in bud, over, or gone to its down.
function flower(shape, spec, kept, rng, at, up) {
  const { head } = spec;
  if (!kept.florets) {
    // far off it is one spot of its colour, turned to the viewer: a level head seen from the side would be a line
    const wide = head.flat ? head.across * 0.45 : head.globe ? head.size * 1.2 : head.spike ? head.size * 1.6 : head.length * 0.85,
      high = head.flat ? wide * 0.45 : head.spike ? head.spike * 0.5 : wide * 0.8;
    shape.stalk([[at[0], at[1] - high, at[2]], at, [at[0], at[1] + high, at[2]]], [0, wide, 0], {
      colour: head.colour,
      tint: 0,
      light: 0.86,
    });
    return;
  }
  const state = rng(),
    bud = state < (spec.buds ?? 0),
    spent = !bud && state < (spec.buds ?? 0) + (spec.spent ?? 0),
    clock = !bud && !spent && state > 1 - (spec.clocks ?? 0),
    few = n => Math.max(3, Math.round(n * kept.florets)),
    size = kept.broad;
  if (head.spike) {
    const long = head.spike * lerp(0.7, 1.4, rng());
    shape.stalk([at, moved(at, up, long * 0.3), moved(at, up, long * 0.75), moved(at, up, long)], [0.001, head.size, head.size * 0.8, 0], {
      colour: head.colour,
      tint: 0,
      light: 0.95,
    });
    if (kept.parts)
      for (let k = 0; k < 6; k++) {
        const way = direction((k / 6) * TAU, 1.35),
          from = moved(at, up, long * 0.3);
        shape.stalk([from, moved(from, way, head.size * 2)], [0.0003, 0.0009], { colour: head.heartColour, tint: 0, light: 0.97 });
      }
    return;
  }
  if (bud || spent) {
    const wide = (head.size ?? head.heart ?? 0.006) * (spent ? 1.1 : 0.9);
    shape.stalk([at, moved(at, up, wide * 1.2), moved(at, up, wide * 2.8)], [0.0008, wide * size, wide * (spent ? 0.8 : 0.2)], {
      colour: spent ? SPENT : BUD,
      tint: 0,
      light: 0.85,
    });
    return;
  }
  if (clock) {
    downClock({ head, at, up, few, shape, size });
    return;
  }
  if (head.flat) {
    flatHead({ few, head, at, up, rng, kept, shape, size });
    return;
  }
  if (head.globe) {
    const middle = moved(at, up, head.size);
    if (head.tuft) {
      shape.stalk([at, moved(at, up, head.size * 0.9), moved(at, up, head.size * 1.9)], [0.002, head.size * size, head.size * 0.55], {
        colour: head.heartColour,
        tint: 0,
        light: 0.85,
      });
      for (let k = 0, n = few(head.globe); k < n; k++)
        shape.leaf({
          at: moved(at, up, head.size * 1.6),
          way: direction(k * 2.4, 0.15 + 0.75 * Math.sqrt(k / n)),
          length: head.tuft,
          width: 0.0019 * size,
          widest: 0.8,
          colour: head.colour,
          tint: 0,
          light: 0.96,
        });
      return;
    }
    globeHead(few, head, shape, middle, size);
    return;
  }
  for (let row = 0; row < (kept.parts ? (head.rows ?? 1) : 1); row++)
    shape.floret({
      at,
      up,
      petals: few(head.petals),
      length: head.length * (1 - row * 0.28) * lerp(0.88, 1.1, rng()),
      width: head.width * (kept.florets < 1 ? 1.5 : 1),
      cup: head.cup + row * 0.5,
      heart: head.heart * size,
      colour: head.colour,
      tipColour: head.tipColour,
      heartColour: head.heartColour,
      turn: rng() * TAU + row * 0.2,
      lengths: kept.parts && head.width > 0.015 ? 2 : 1,
      droop: head.cup < 0.1 ? 0.12 : 0,
      light: 0.93,
    });
}

// The flowers along a stalk, whose points `point` tells, from the share `head.from` of it to its tip, by turns round it: they open
// from below, so over the seed pods of the first stand those now open, smaller upward, and the last are in bud. How far each stalk
// has come is its own (`head.season`). Far off the open ones are one spindle of their colour, between green below and above.
function raceme(shape, { head }, kept, rng, point) {
  const long = Math.hypot(...point(1).map((v, i) => v - point(head.from)[i])),
    [early, late, open] = head.season ?? ALL_OPEN,
    opened = lerp(early, late, rng()), // the share of the way up to which they have opened
    over = opened - open;
  if (!kept.florets) {
    // one blade no broader than the flowers cover together: half of what lies about the stalk is air
    const wide = head.length * (head.nod > 1.6 ? 0.38 : 0.5),
      up = t => point(lerp(head.from, 1, clamp(t, 0, 1))),
      least = Math.max(over, 0),
      // seen together a flower's deep throat and pale ends are one colour between them
      whole = head.colour.map((v, i) => lerp(v, head.tipColour?.[i] ?? v, 0.7));
    shape.stalk(
      [up(least), up(lerp(least, opened, 0.3)), up(lerp(least, opened, 0.75)), up(opened + 0.3)],
      [wide * 0.5, wide, wide * 0.8, 0],
      {
        colours: [0.1, 0, 0.04, 0.55].map(share => whole.map((v, i) => lerp(v, BUD[i], share))),
        tint: 0,
        light: 0.84,
      },
    );
    return;
  }
  const count = Math.max(2, Math.round(head.raceme * kept.florets));
  for (let k = 0; k < count; k++) {
    const t = k / count,
      at = point(lerp(head.from, 1, t)),
      heading = k * 2.4 + rng() * 0.5,
      size = lerp(1, head.raceme > 6 ? 0.45 : 0.85, t),
      way = direction(heading, head.nod * lerp(1, head.raceme > 6 ? 0.45 : 0.9, t)),
      neck = moved(at, direction(heading, 1.1), Math.min(head.length * 0.45, long * 0.1) * size);
    if (kept.parts) shape.stalk([at, neck], [0.0008, 0.0006], { colour: STEM, tint: 0.5, light: 0.85 });
    if (t < over) {
      // gone to seed: a slender pod that stands off the stalk, some already split and shed
      if (head.pod && (k * 7) % 5) {
        const stands = direction(heading, 0.75);
        shape.stalk([at, moved(at, stands, head.pod * 0.5), moved(at, stands, head.pod)], [0.0007, 0.0014 * kept.broad, 0.0006], {
          colour: k % 3 ? POD : SPENT,
          tint: 0.2,
          light: 0.8,
        });
      }
      continue;
    }
    if (t > opened) {
      const bud = head.length * 0.4;
      shape.stalk([neck, moved(neck, way, bud * 0.6), moved(neck, way, bud * 1.3)], [0.0008, bud * 0.32, 0], {
        colour: BUD.map((v, i) => lerp(v, head.colour[i], 0.35)),
        tint: 0,
        light: 0.9,
      });
      continue;
    }
    shape.floret({
      at: neck,
      up: way,
      petals: Math.max(3, Math.round(head.petals * (kept.parts ? 1 : 0.7))),
      length: head.length * size,
      width: head.width * size * (kept.florets < 1 ? 1.6 : 1),
      cup: head.cup,
      heart: head.heart * size,
      colour: head.colour,
      tipColour: head.tipColour,
      heartColour: head.heartColour,
      turn: rng() * TAU,
      light: 0.93,
    });
  }
}

/**
 * A stand of one kind, its feet at y = 0 about the middle.
 * @param {object} spec - One of `HERBS`, or a world's own.
 * @param {object} [options]
 * @param {number} [options.detail=0] - The ring it is seen in: 0 close by, a single plant in all its parts; 2 far off, a clump.
 * @param {number} [options.seed=5]
 * @returns {import('three').BufferGeometry | null} In the layout of `geometry/plants/plant-parts.js`; null where the kind is not made out.
 */
export function herbGeometry(spec, { detail = 0, seed = 5 } = {}) {
  const rng = mulberry32(seed),
    shape = createPlantShape({ sway: limberOf((spec.high[0] + spec.high[1]) / 2, spec.girth) }),
    kept = KEPT[detail],
    roots = spec.clump[detail],
    reach = spec.reach ?? [0.12, 0.36, 0.72][detail];
  if (!roots) return null;
  for (let r = 0; r < roots; r++) {
    const angle = rng() * TAU,
      out = roots > 1 ? Math.sqrt(rng()) * reach * [0, 1, 1.3][detail] : 0,
      root = [Math.cos(angle) * out, 0, Math.sin(angle) * out],
      size = lerp(0.75, 1.1, rng()),
      { basal, up } = spec;
    if (basal)
      for (let k = 0, n = Math.ceil(basal.count * kept.leaves); k < n; k++) {
        const heading = k * 2.4 + rng() * 0.6,
          off = basal.spread ? Math.sqrt(rng()) * basal.spread : 0.004;
        frond(shape, basal, kept, {
          at: [root[0] + Math.sin(heading) * off, 0.004, root[2] + Math.cos(heading) * off],
          heading,
          size: size * lerp(0.6, 1.1, rng()),
          colour: basal.colour.map(v => v * lerp(0.85, 1.15, rng())),
          light: lerp(0.25, 0.5, rng()),
        });
      }
    for (let s = 0, n = Math.ceil(spec.stalks * kept.stalks); s < n; s++) {
      const high = lerp(spec.high[0], spec.high[1], rng()) * size,
        heading = (s / n) * TAU + rng() * 1.4,
        lean = spec.lean * lerp(0.2, 1, rng()),
        // out of one root they stand apart; out of a creeping one each comes up where it will, leaning its own way
        off = spec.creeps ? Math.sqrt(rng()) * spec.creeps : Math.min(0.03, spec.girth * 6) + (spec.reach ? rng() * spec.reach * 0.5 : 0),
        side = spec.creeps ? rng() * TAU : heading,
        barren = rng() < (spec.barren ?? 0),
        foot = [root[0] + Math.sin(side) * off, 0, root[2] + Math.cos(side) * off],
        // it leaves the ground leaning and rights itself
        point = t => [
          foot[0] + Math.sin(heading) * Math.sin(lean) * high * (t - 0.3 * t * t),
          high * t * Math.cos(lean),
          foot[2] + Math.cos(heading) * Math.sin(lean) * high * (t - 0.3 * t * t),
        ],
        girth = spec.girth,
        stem = spec.stem ?? STEM;
      const branches = detail === 2 ? 1 : (spec.branches ?? 1),
        fork = branches > 1 ? 0.62 : 1,
        bend = kept.parts ? point(0.4) : null,
        tip = point(fork);
      // a stalk is drawn a pixel wide at least, so far off thin ones would stand as bars where in truth none is made out
      if (kept.florets || girth > MADE_OUT)
        shape.stalk(bend ? [foot, bend, tip] : [foot, tip], kept.parts ? [girth * 1.3, girth, girth * 0.75] : [girth * 1.3, girth * 0.8], {
          colour: stem,
          tint: 0.5,
          light: [0.1, 0.85],
        });
      if (up)
        for (let k = 0, joints = Math.ceil((up.count * kept.leaves) / up.order); k < joints; k++) {
          const t = lerp(up.from, barren ? BARREN_TOP : up.to, joints > 1 ? k / (joints - 1) : 0.5),
            at = onStalk(foot, bend, tip, 0.4, fork, t);
          for (let j = 0; j < up.order; j++)
            frond(shape, up, kept, {
              at,
              heading: up.order === 2 ? (k % 2) * (Math.PI / 2) + j * Math.PI + heading : k * 2.4 + heading,
              size: size * lerp(1, up.taper, t) * lerp(0.85, 1.1, rng()),
              colour: up.colour.map(v => v * lerp(0.88, 1.16, rng())),
              light: 0.2 + 0.68 * t,
            });
        }
      if (!spec.head || barren) continue;
      if (spec.head.raceme) {
        raceme(shape, spec, kept, rng, point);
        continue;
      }
      for (let b = 0; b < branches; b++) {
        const side = heading + (b * TAU) / branches + rng(),
          from = point(fork),
          tilt = branches > 1 ? lerp(0.15, 0.55, rng()) : lean * 0.5,
          way = direction(side, tilt),
          end = branches > 1 ? moved(from, way, high * (1 - fork) * lerp(0.7, 1.15, rng())) : from;
        if (branches > 1) shape.stalk([from, end], [girth * 0.75, girth * 0.55], { colour: stem, tint: 0.5, light: 0.85 });
        flower(shape, spec, kept, rng, end, unit([way[0] + (rng() - 0.5) * 0.5, way[1], way[2] + (rng() - 0.5) * 0.5]));
      }
    }
  }
  return shape.geometry(spec.high[1]);
}

/** Where the kinds of `HERBS` stand thick: a noise `seed`, the noise above which they grow, and the most of the cells they take. */
export const HERB_DRIFTS = Object.freeze({
  poppy: Object.freeze({ seed: 41, from: 0.56, share: 0.5 }),
  cornflower: Object.freeze({ seed: 42, from: 0.62, share: 0.3 }),
  daisy: Object.freeze({ seed: 43, from: 0.58, share: 0.42 }),
  buttercup: Object.freeze({ seed: 44, from: 0.58, share: 0.42 }),
  yarrow: Object.freeze({ seed: 46, from: 0.58, share: 0.34 }),
  tansy: Object.freeze({ seed: 47, from: 0.64, share: 0.34 }),
  clover: Object.freeze({ seed: 48, from: 0.5, share: 0.4 }),
  dandelion: Object.freeze({ seed: 49, from: 0.5, share: 0.1 }),
  plantain: Object.freeze({ seed: 50, from: 0.46, share: 0.14 }),
  thistle: Object.freeze({ seed: 51, from: 0.66, share: 0.2 }),
  nettle: Object.freeze({ seed: 52, from: 0.7, share: 0.6 }),
  asphodel: Object.freeze({ seed: 53, from: 0.62, share: 0.16 }),
  rockDaisy: Object.freeze({ seed: 54, from: 0.56, share: 0.24 }),
  everlasting: Object.freeze({ seed: 55, from: 0.56, share: 0.2 }),
  seaLavender: Object.freeze({ seed: 56, from: 0.52, share: 0.34 }),
  anemone: Object.freeze({ seed: 57, from: 0.6, share: 0.22 }),
  globeThistle: Object.freeze({ seed: 58, from: 0.66, share: 0.14 }),
  foxglove: Object.freeze({ seed: 59, from: 0.66, share: 0.16 }),
  willowherb: Object.freeze({ seed: 60, from: 0.64, share: 0.46 }),
  harebell: Object.freeze({ seed: 61, from: 0.54, share: 0.24 }),
  cowParsley: Object.freeze({ seed: 62, from: 0.62, share: 0.36 }),
  cottonGrass: Object.freeze({ seed: 63, from: 0.54, share: 0.36 }),
});

/**
 * Where flowers and weeds grow: each kind in drifts of its own, thick at the heart and thinning out, so that a kind is met in
 * stands and not sprinkled. Nothing is allocated for a sample.
 * @param {object} [options]
 * @param {(x: number, z: number, seed: number) => number} [options.vnoise] - Seeded value noise in [0, 1).
 * @param {Record<string, { seed: number, from: number, share: number }>} [options.drifts] - As `HERB_DRIFTS`.
 * @param {number} [options.across=30] - Metres between one drift and the next.
 * @param {number} [options.ramp=0.2] - The noise between a drift's edge and its heart.
 * @returns {{ driftOf: (kind: string, x: number, z: number) => number, pick: (kinds: readonly string[] | null, x: number, z: number, own: number) => string | null }}
 *   `driftOf`: the share of the ground a kind takes at a point. `pick`: which of `kinds` stands there, or null for none, `own`
 *   being the cell's own number in [0, 1).
 */
export function createDrifts({ vnoise = createNoise().vnoise, drifts = HERB_DRIFTS, across = 30, ramp = 0.2 } = {}) {
  // a stand has a ragged edge and holes in it: half its noise is of a few paces
  const driftOf = (kind, x, z) => {
    const { seed, from, share } = drifts[kind],
      here = 0.74 * vnoise(x / across, z / across, seed) + 0.26 * vnoise(x / (across * 0.13), z / (across * 0.13), seed + 100);
    return share * sstep(from, from + ramp, here);
  };
  function pick(kinds, x, z, own) {
    if (!kinds) return null;
    let below = 0;
    for (const kind of kinds) {
      below += driftOf(kind, x, z);
      if (own < below) return kind;
    }
    return null;
  }
  return { driftOf, pick };
}
