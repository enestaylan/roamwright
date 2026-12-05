// An oak-like broadleaf about eight metres tall, near and far, and its arrays for a worker to hand over. Worker-safe.
import { clamp, lerp, TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';
import { C, TRS } from './primitives.js';
import { addLimb, addShape, partsArrays, shapeParts } from './foliage.js';
import { between, direction, lifted, moved } from './plant-shrub.js';

/**
 * The broadleaf bound to the kit's tints.
 * @param {object} o
 * @param {Function} o.barkTint - The kit's bark tint (`createPlantTints`).
 * @param {Function} o.crownBlob - The kit's crown lump (`createPlantTints`).
 * @param {Function} o.crownTint - The kit's foliage tint (`createPlantTints`).
 * @returns {{broadleaf: Function, broadleafArrays: Function}} `broadleaf(variant = 0)`: `{ near, far }` parts for
 *   `partsGeometry`, its foot at the origin; `broadleafArrays(variant = 0)`: the near tree as transferable arrays
 *   (`partsArrays`). Variant zero is the original tree; later variants grow from their own scaffold seeds.
 */
export function createBroadleaf({ barkTint, crownBlob, crownTint }) {
  // ════════════════════════════════════════════════════════════════════════
  //  The broadleaf of woods and meadows, an oak-like tree about eight metres tall. A grey-brown trunk, leaning a
  //  little and flared into roots at its foot, forks at three metres into scaffold boughs (one leaving lower and nearly level, as
  //  an old tree's lowest limb does) that rise and turn up towards the light; each bough carries branches and twigs to either
  //  side, and every branch and twig ends in a clump of leaves. Many clumps of different sizes, flat beneath where the leaves
  //  lie in layers, with shade and sky between them and the limbs showing through: a crown that reads as foliage on branches and
  //  never as a few round lumps. Lower and inner clumps are darker and cooler, the sunlit top lighter and warmer.
  // ════════════════════════════════════════════════════════════════════════
  const BROAD_BARK = 0x6a5d4f, // grey-brown, as an oak's or a beech's bark weathers: never the red of fresh-cut wood
    BROAD_GREENS = [0x3e5a2e, 0x4a6534, 0x35502a, 0x56703a, 0x2f4626, 0x4f6a3a],
    BROAD_BOUGHS = 5, // scaffold boughs round the trunk, besides the leader rising up its middle
    BROAD_CROWN_FOOT = 3.2, // metres: the height of the crown's lowest clumps
    BROAD_CROWN_SPAN = 6, // and how far it rises above them
    BROAD_CROWN_REACH = 4.4, // and how far it spreads from the trunk
    CLUMP_UNDERSIDE = 0.7, // a clump's underside drawn in flatter than its top, as layered leaves are
    FAR_CLUMP_GROWS = 1.15, // a far bough's single clump, beyond the spread of the clumps it stands for
    ROSETTE_REACH = 0.65, // metres from a leaf rosette's heart to its long leaves' tips
    ROSETTE_POINTS = 8, // leaves round a rosette, long and short by turns
    CLUMP_RING = 3; // rosettes round the sides of each clump at a bough's or a branch's end
  // A broadleaf's forms, by variant: how many scaffold boughs rise from the fork besides the leader, and how far its boughs and
  // branches reach (a share of the kit's first). The first is the oak-like tree; the second is open, with fewer, longer boughs;
  // the third is a close, rounder crown of short boughs. The far tree reads the same form.
  const BROAD_FORMS = [
    { boughs: BROAD_BOUGHS, span: 1 },
    { boughs: 4, span: 1.1 },
    { boughs: 6, span: 0.88 },
  ];

  // A clump of leaves: a lumpy crown blob with a flatter underside.
  function leafClump(seed, detail) {
    const g = crownBlob(seed, detail),
      a = g.attributes.position.array;
    for (let i = 1; i < a.length; i += 3) if (a[i] < 0) a[i] *= CLUMP_UNDERSIDE;
    return g;
  }
  // How light the foliage is at [x, y, z] in the tree: darker low and within the crown, lighter on its sunlit top and outer edge.
  function broadLight(x, y, z) {
    const up = clamp((y - BROAD_CROWN_FOOT) / BROAD_CROWN_SPAN, 0, 1),
      out = clamp(Math.hypot(x, z) / BROAD_CROWN_REACH, 0, 1);
    return 0.78 + 0.26 * up + 0.12 * out;
  }
  // Shades `tint`'s colour by `light`: the lit foliage a little warmer and yellower, the shaded a little bluer.
  function lit(out, light) {
    out[0] *= light * (1 + 0.18 * (light - 0.9));
    out[1] *= light;
    out[2] *= light * (1 - 0.18 * (light - 0.9));
  }

  // A rosette of leaves at `at`, facing `facing` (unit length): a ragged star of `points` leaves round a dark heart, long and short
  // by turns, the long ones hanging, `reach` metres across from heart to tip. Its leaves are wide wedges sharing their edges, so it
  // reads as a fan of foliage breaking a clump's outline (a narrow leaf alone, that far out, reads as a thorn). Written on both
  // faces, so a material that draws front faces only shows it from either side. `colour` is its linear [r, g, b].
  function addLeafRosette(parts, at, facing, reach, points, colour, random) {
    const f = facing,
      ref = Math.abs(f[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0],
      e1 = [ref[1] * f[2] - ref[2] * f[1], ref[2] * f[0] - ref[0] * f[2], ref[0] * f[1] - ref[1] * f[0]],
      l1 = Math.hypot(e1[0], e1[1], e1[2]);
    for (let i = 0; i < 3; i++) e1[i] /= l1;
    const e2 = [f[1] * e1[2] - f[2] * e1[1], f[2] * e1[0] - f[0] * e1[2], f[0] * e1[1] - f[1] * e1[0]], // e1 × e2 = f: a turn from e1 to e2 runs counter-clockwise seen from the way it faces
      turn = random() * TAU,
      rim = [];
    for (let k = 0; k < points; k++) {
      const t = turn + ((k + (random() - 0.5) * 0.6) / points) * TAU,
        long = k % 2 === 0,
        out = [0, 1, 2].map(i => e1[i] * Math.cos(t) + e2[i] * Math.sin(t)),
        span = reach * (long ? 0.85 + 0.3 * random() : 0.5 + 0.2 * random()),
        lift = reach * (long ? -(0.12 + 0.3 * random()) : 0.08),
        way = out.map((value, i) => f[i] + value * 0.8),
        size = Math.hypot(way[0], way[1], way[2]);
      rim.push({
        p: at.map((value, i) => value + out[i] * span + f[i] * lift),
        n: way.map(value => value / size),
        shade: long ? 1.05 + 0.2 * random() : 0.75,
      });
    }
    const heart = at.map((value, i) => value + f[i] * reach * 0.15),
      put = (p, n, shade, side) => {
        parts.p.push(p[0], p[1], p[2]);
        parts.n.push(n[0] * side, n[1] * side, n[2] * side);
        parts.c.push(colour[0] * shade, colour[1] * shade, colour[2] * shade);
        parts.l.push(1);
      };
    for (let k = 0; k < points; k++) {
      const a = rim[k],
        b = rim[(k + 1) % points];
      put(heart, f, 0.6, 1);
      put(a.p, a.n, a.shade, 1);
      put(b.p, b.n, b.shade, 1);
      put(heart, f, 0.6, -1); // the back face, wound the other way
      put(b.p, b.n, b.shade * 0.85, -1);
      put(a.p, a.n, a.shade * 0.85, -1);
    }
  }

  // Where the broadleaf's limbs, clumps and leaf sprays stand. `R` draws the shape both versions share; `fine` draws what only the
  // near one carries (roots, twigs and their clumps, sprays), so the far tree keeps the near one's boughs and crown.
  function broadleafPlan(variant = 0) {
    const { boughs, span } = BROAD_FORMS[variant % BROAD_FORMS.length],
      R = mulberry32(4242 + variant * 1013),
      fine = mulberry32(4243 + variant * 1013),
      rf = (least, most) => lerp(least, most, R()),
      limbs = [], // [from, to, foot radius, tip radius, rank: 0 trunk, 1 bough, 2 branch, 3 twig or root]
      clumps = [], // { at, size, flat, turn, hex, bough, rank: 1 a bough's or branch's end, 3 a twig's }
      sprays = []; // { at, facing, hex }
    // leaf sprays standing out of a clump's outer surface, so its outline breaks into leaves: one facing out and, unless `count`
    // says one, one facing up
    const spraysOver = (c, count = 2) => {
      const aside = Math.hypot(c.at[0] - fork[0], c.at[2] - fork[2]) || 1,
        outX = (c.at[0] - fork[0]) / aside,
        outZ = (c.at[2] - fork[2]) / aside;
      for (let k = 0; k < count; k++) {
        const way = k ? [outX * 0.5, 0.87, outZ * 0.5] : [outX * 0.94, 0.34, outZ * 0.94]; // unit length, both
        sprays.push({ at: moved(c.at, way, c.size * 0.4 * (k ? c.flat : 1)), facing: way, hex: c.hex });
      }
    };
    const leanWay = R() * TAU,
      lean = rf(0.2, 0.4),
      knee = [Math.sin(leanWay) * lean * 0.35, 1.5, Math.cos(leanWay) * lean * 0.35],
      fork = [Math.sin(leanWay) * lean, 2.9, Math.cos(leanWay) * lean];
    limbs.push([[0, -0.3, 0], knee, 0.42, 0.33, 0], [knee, fork, 0.33, 0.25, 0]);
    for (let k = 0; k < 5; k++) {
      // the root flare: buttresses running from the bole down and out into the ground
      const a = (k + fine() * 0.6) * 1.257,
        out = 0.75 + fine() * 0.35;
      limbs.push([
        [Math.cos(a) * 0.12, 0.9 + fine() * 0.3, Math.sin(a) * 0.12],
        [Math.cos(a) * out, -0.28, Math.sin(a) * out],
        0.2,
        0.06,
        3,
      ]);
    }
    const clump = (at, size, bough, rank) =>
      clumps.push({ at, size, flat: rf(0.7, 0.85), turn: R() * TAU, hex: BROAD_GREENS[(R() * BROAD_GREENS.length) | 0], bough, rank });
    for (let i = 0; i <= boughs; i++) {
      const leader = i === boughs,
        low = i === 0, // the lowest limb leaves the trunk under the fork and reaches out nearly level
        heading = (i / boughs) * TAU + rf(-0.4, 0.4),
        tilt = leader ? rf(0.05, 0.25) : low ? rf(1.05, 1.2) : rf(0.55, 0.85),
        length = (leader ? rf(3.2, 3.8) : low ? rf(3.2, 3.8) : rf(3, 3.6)) * span,
        from = low ? between(knee, fork, 0.6) : fork,
        mid = moved(from, direction(heading, tilt), length * 0.5),
        end = moved(mid, direction(heading + rf(-0.3, 0.3), tilt * 0.7), length * 0.5); // a bough turns up towards the light
      limbs.push([from, mid, leader ? 0.15 : 0.17, 0.11, 1], [mid, end, 0.11, 0.06, 1]);
      clump(end, rf(2.0, 2.6), i, 1);
      clump(lifted(moved(mid, direction(heading, 1.2), 0.5), 0.4), rf(1.8, 2.3), i, 1); // leaves along the bough itself
      if (leader) clump(lifted(end, 0.9), rf(2.4, 2.9), i, 1); // the crown's domed top
      for (let j = 0; j < 3; j++) {
        const at = j === 0 ? between(from, mid, 0.7) : j === 1 ? mid : between(mid, end, 0.6),
          side = j % 2 ? 1 : -1,
          way = heading + side * rf(0.6, 1.1),
          // the first branch, low on the bough, reaches out level or a little down: the crown's skirt, so it is deep at its sides
          // and not a table on a stem; the others rise
          rise = j === 0 && !leader ? Math.min(tilt + rf(0.45, 0.7), 1.65) : Math.min(tilt + rf(-0.2, 0.35), 1.45),
          reach = rf(1.4, 2.1) * (leader ? 0.8 : 1) * span,
          tip = moved(at, direction(way, rise), reach);
        tip[1] += reach * (j === 0 ? 0.04 : 0.15); // a branch arches up at its end
        limbs.push([at, tip, 0.06, 0.025, 2]);
        clump(tip, rf(1.5, 2.1), i, 1);
        spraysOver(clumps[clumps.length - 1]);
        const twigFrom = between(at, tip, 0.45 + fine() * 0.2),
          twig = moved(twigFrom, direction(way - side * (0.8 + 0.4 * fine()), rise * 0.8 + fine() * 0.3), 0.8 + 0.5 * fine());
        limbs.push([twigFrom, twig, 0.025, 0.01, 3]);
        clumps.push({
          at: twig,
          size: 1.1 + 0.4 * fine(),
          flat: 0.65,
          turn: fine() * TAU,
          hex: BROAD_GREENS[(fine() * 6) | 0],
          bough: i,
          rank: 3,
        });
        spraysOver(clumps[clumps.length - 1], 1);
      }
    }
    for (let k = 0; k < 3; k++) {
      // the crown's heart, in shade: mass between the boughs, so the crown is not hollow where it is seen through
      const a = k * 2.1 + fine();
      clumps.push({
        at: [fork[0] + Math.cos(a) * 0.9, 4.6 + k * 1.1, fork[2] + Math.sin(a) * 0.9],
        size: 2.6 + 0.4 * fine(),
        flat: 0.8,
        turn: fine() * TAU,
        hex: BROAD_GREENS[4],
        bough: -1,
        rank: 2,
      });
    }
    for (const c of clumps) {
      if (c.rank !== 1) continue;
      // a ring of rosettes round each clump's sides, facing out from its own middle, so its whole surface breaks into leaves
      const turn = fine() * TAU;
      for (let k = 0; k < CLUMP_RING; k++) {
        const a = turn + (k / CLUMP_RING) * TAU + (fine() - 0.5) * 0.8,
          rise = (fine() - 0.3) * 0.6,
          way = [Math.cos(a) * Math.cos(rise), Math.sin(rise), Math.sin(a) * Math.cos(rise)];
        sprays.push({
          at: [c.at[0] + way[0] * c.size * 0.42, c.at[1] + way[1] * c.size * c.flat * 0.42, c.at[2] + way[2] * c.size * 0.42],
          facing: way,
          hex: c.hex,
        });
      }
    }
    return { limbs, clumps, sprays, boughs, variant };
  }

  // A broadleaf: its near version, or with `far` its far one, which keeps the trunk and the boughs and gathers each bough's
  // clumps into one, a fifth of the near tree's triangles.
  function buildBroadleaf(far, plan = broadleafPlan()) {
    const parts = shapeParts(),
      bark = barkTint(BROAD_BARK),
      { limbs, clumps, sprays, boughs, variant } = plan,
      sides = far ? [5, 3, 0, 0] : [8, 6, 4, 3];
    for (const [from, to, foot, tip, rank] of limbs) if (sides[rank]) addLimb(parts, from, to, foot, tip, sides[rank], bark);
    const putClump = (at, size, flat, turn, hex, seed, detail) => {
      const tint = crownTint(hex);
      addShape(
        parts,
        far ? crownBlob(seed, detail) : leafClump(seed, detail), // far off a flat underside reads as a mushroom's cap
        TRS(at[0], at[1], at[2], size, size * flat, size, turn),
        (x, y, z, out) => {
          tint(x, y, z, out);
          lit(out, broadLight(at[0] + x * size, at[1] + y * size * flat, at[2] + z * size)); // where this vertex stands in the tree, near enough
        },
        1,
      );
    };
    if (far) {
      for (let bough = 0; bough <= boughs; bough++) {
        const own = clumps.filter(c => c.bough === bough && c.rank === 1),
          at = [0, 1, 2].map(k => own.reduce((sum, c) => sum + c.at[k], 0) / own.length),
          spread = Math.max(...own.map(c => Math.hypot(c.at[0] - at[0], c.at[2] - at[2]) + c.size * 0.5));
        putClump(at, spread * 2 * FAR_CLUMP_GROWS, 0.8, own[0].turn, own[0].hex, 300 + bough, 0);
      }
      // and one great clump at the crown's heart, so that far off it is a dome and never a ring of lumps
      const crown = clumps.filter(c => c.rank === 1),
        heart = [0, 1, 2].map(k => crown.reduce((sum, c) => sum + c.at[k], 0) / crown.length);
      putClump(heart, BROAD_CROWN_REACH * 1.5, 0.75, 0, BROAD_GREENS[4], 310, 0);
      return parts;
    }
    clumps.forEach((c, n) => putClump(c.at, c.size, c.flat, c.turn, c.hex, 1 + n, c.rank === 1 ? 1 : 0));
    const random = mulberry32(4244 + variant * 1013),
      colour = [0, 0, 0];
    sprays.forEach(({ at, facing, hex }) => {
      const green = C(hex),
        light = broadLight(at[0], at[1], at[2]) * 1.05;
      colour[0] = green[0];
      colour[1] = green[1];
      colour[2] = green[2];
      lit(colour, light);
      addLeafRosette(parts, at, facing, ROSETTE_REACH, ROSETTE_POINTS, colour, random);
    });
    return parts;
  }

  // Returns both detail levels from one shared scaffold plan, matching every other tree builder's `{ near, far }` shape.
  function broadleaf(variant = 0) {
    const plan = broadleafPlan(variant);
    return { near: buildBroadleaf(false, plan), far: buildBroadleaf(true, plan) };
  }

  // The broadleaf as the arrays of its geometry (foliage.js's partsArrays), for the pool's workers to hand over: the model is
  // too large to build in one frame on a page that draws.
  const broadleafArrays = (variant = 0) => partsArrays(buildBroadleaf(false, broadleafPlan(variant)));
  return { broadleaf, broadleafArrays };
}
