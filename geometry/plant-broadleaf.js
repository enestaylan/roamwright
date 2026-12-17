// An oak-like broadleaf about eight metres tall, near and far, and its arrays for a worker to hand over. Worker-safe.
import { clamp, lerp, TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';
import { TRS } from './primitives.js';
import { addLimb, partsArrays, shapeParts } from './foliage.js';
import { addLeafCards } from './leaf-cards.js';
import { between, direction, lifted, moved } from './plant-shrub.js';

/**
 * The broadleaf bound to the kit's tints.
 * @param {object} o
 * @param {Function} o.barkTint - The kit's bark tint (`createPlantTints`).
 * @param {Function} o.crownTint - The kit's foliage tint (`createPlantTints`).
 * @returns {{broadleaf: Function, broadleafArrays: Function}} `broadleaf(variant = 0)`: `{ near, far }` parts for
 *   `partsGeometry`, its foot at the origin; `broadleafArrays(variant = 0)`: the near tree as transferable arrays
 *   (`partsArrays`). Variant zero is the original tree; later variants grow from their own scaffold seeds.
 */
export function createBroadleaf({ barkTint, crownTint }) {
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
    NEAR_CARD = 0.5, // metres across a near tree's leaf card: a twig's spray of small leaves
    NEAR_DENSITY = 0.62, // its cards, as a share of the kit's fill: sprays with sky between them, the outer third open
    HEART_DENSITY = 0.35, // the crown's heart's cards, thinner, so the limbs show between them
    FAR_CARD = 2.1, // and a far tree's, which stands for several, so that it keeps the near tree's outline and its gaps
    FAR_DENSITY = 0.75, // the far tree's cards, as a share of the kit's fill
    FAR_SPRAYS = 2; // a far tree's cards to a spray: fewer, as each stands for several
  // A broadleaf's forms, by variant: how many scaffold boughs rise from the fork besides the leader, and how far its boughs and
  // branches reach (a share of the kit's first). The first is the oak-like tree; the second is open, with fewer, longer boughs;
  // the third is a close, rounder crown of short boughs. The far tree reads the same form.
  const BROAD_FORMS = [
    { boughs: BROAD_BOUGHS, span: 1 },
    { boughs: 4, span: 1.1 },
    { boughs: 6, span: 0.88 },
  ];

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

  // Where the broadleaf's limbs and clumps of leaves stand. `R` draws the shape both versions share; `fine` draws what only the
  // near one carries (roots, twigs and their clumps), so the far tree keeps the near one's boughs and crown.
  function broadleafPlan(variant = 0) {
    const { boughs, span } = BROAD_FORMS[variant % BROAD_FORMS.length],
      R = mulberry32(4242 + variant * 1013),
      fine = mulberry32(4243 + variant * 1013),
      rf = (least, most) => lerp(least, most, R()),
      limbs = [], // [from, to, foot radius, tip radius, rank: 0 trunk, 1 bough, 2 branch, 3 twig or root]
      clumps = []; // { at, size, flat, turn, hex, bough, rank: 1 a bough's or branch's end, 3 a twig's }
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
    return { limbs, clumps, boughs, variant };
  }

  // A broadleaf: its near version, or with `far` its far one, which keeps the trunk and the boughs and gathers each bough's
  // clumps into one of larger, fewer cards. Every card's normal leans out from the crown's middle, so near and far the crown is
  // lit as one mass.
  function buildBroadleaf(far, plan = broadleafPlan()) {
    const parts = shapeParts(),
      bark = barkTint(BROAD_BARK),
      { limbs, clumps, boughs } = plan,
      sides = far ? [5, 3, 0, 0] : [8, 6, 4, 3],
      crown = clumps.filter(c => c.rank === 1),
      heart = [0, 1, 2].map(k => crown.reduce((sum, c) => sum + c.at[k], 0) / crown.length);
    for (const [from, to, foot, tip, rank] of limbs) if (sides[rank]) addLimb(parts, from, to, foot, tip, sides[rank], bark);
    const putClump = (at, size, flat, turn, hex, seed, density = far ? FAR_DENSITY : NEAR_DENSITY) => {
      const tint = crownTint(hex);
      addLeafCards(
        parts,
        TRS(at[0], at[1], at[2], size, size * flat, size, turn),
        (x, y, z, out) => {
          tint(x, y, z, out);
          lit(out, broadLight(at[0] + x * size, at[1] + y * size * flat, at[2] + z * size)); // where this vertex stands in the tree, near enough
        },
        {
          seed,
          leaf: 'broad',
          card: far ? FAR_CARD : NEAR_CARD,
          density,
          flat: CLUMP_UNDERSIDE,
          crown: heart,
          sprays: far ? FAR_SPRAYS : undefined,
        },
      );
    };
    if (far) {
      for (let bough = 0; bough <= boughs; bough++) {
        const own = clumps.filter(c => c.bough === bough && c.rank === 1),
          at = [0, 1, 2].map(k => own.reduce((sum, c) => sum + c.at[k], 0) / own.length),
          spread = Math.max(...own.map(c => Math.hypot(c.at[0] - at[0], c.at[2] - at[2]) + c.size * 0.5));
        putClump(at, spread * 2 * FAR_CLUMP_GROWS, 0.8, own[0].turn, own[0].hex, 300 + bough);
      }
      // and one great clump at the crown's heart, so that far off it is a dome and never a ring of lumps
      putClump(heart, BROAD_CROWN_REACH * 1.5, 0.75, 0, BROAD_GREENS[4], 310);
      return parts;
    }
    clumps.forEach((c, n) => putClump(c.at, c.size, c.flat, c.turn, c.hex, 1 + n, c.rank === 2 ? HEART_DENSITY : NEAR_DENSITY));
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
