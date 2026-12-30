/**
 * What stands planted before a door: a box or a bowl of earth, and a plant clipped to a shape.
 *
 * ```js
 * const into = new GeometryBuilder(),
 *   { soil } = planter(into, { wide: 2.4, deep: 0.9, high: 0.7, of: 'stone' });
 * clippedPlant(into, { at: soil.at, shape: 'spiral', high: 1.4, wide: 0.7 });
 * ```
 *
 * @level part
 * @need a planter, a flower tub, a stone trough of plants, topiary, a clipped bush in a pot
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { FACES, standAt, UNDER, within } from './craft.js';
import { ringed } from './limb.js';
import { metalBench } from './sheet-metal.js';
import { turnedAt } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const STONE = 0xb9ae98,
  EARTH = 0x3d3026,
  GREEN = 0x3f5530,
  MOST_LEAVES = 900,
  HEDGE_COVER = 4, // the leaves of a clipped hedge, laid flat in squares of their length, over its faces
  SHAPES = {
    // How far out a plant reaches at a share of its height and an angle, 0 to 1.
    ball: share => Math.sqrt(Math.max(0, 1 - (2 * share - 1) ** 2)),
    cone: share => Math.min(1, share * 14) * (1 - share) ** 0.85,
    column: share => Math.min(1, share * 14, (1 - share) * 5) ** 0.6,
    box: share => (share <= 0 || share >= 1 ? 0 : 1),
    spiral(share, angle) {
      const wound = share * 3.6 - angle / TAU,
        off = Math.abs(wound - Math.floor(wound) - 0.5) * 2; // 0 on the back of the coil, 1 in the groove
      return Math.min(1, share * 14) * (1 - share * 0.86) * (1 - 0.62 * clamp((off - 0.45) / 0.4, 0, 1)) * Math.min(1, (1 - share) * 9);
    },
  };

/** A box of earth to plant, or a bowl of it. Joint: `soil`, the middle of the earth, as wide and deep as that is. */
export const planter = definePart(
  'planter',
  {
    wide: [0.6, 0.1, 12, 'm'],
    deep: [null, 0.1, 12, 'm'], // as wide, if not said
    high: [0.5, 0.05, 2, 'm'],
    round: [false], // a bowl, or a tub, in place of a box
    foot: [1, 0.3, 1.5], // how wide it is below, as a share of its rim
    wall: [0.06, 0.005, 0.4, 'm'],
    rim: [0, 0, 0.3, 'm'], // how far a rim stands out round its top
    belly: [0, 0, 0.5], // how far a round one swells at half its height, as a share of its radius
    band: [null], // the colour of a stripe round the middle of a round one
    of: ['stone'], // or 'wood', 'clay', 'iron', 'polished'
    color: [STONE],
    earth: [EARTH],
    low: [0.06, 0, 0.5, 'm'], // how far below its rim the earth lies
  },
  (into, own) => {
    const { wide, high, round, foot, wall, rim, belly, band: stripe, of, color, earth, detail } = own,
      deep = round ? wide : (own.deep ?? wide),
      low = Math.min(own.low, high * 0.6),
      band = Math.min(0.08, high * 0.2),
      [inWide, inDeep] = [wide - wall * 2, deep - wall * 2];
    within(into, of, own, builder => {
      if (round) {
        const radius = wide / 2,
          swollen = belly ? [[radius * (foot + belly * 0.7), high * 0.2], [radius * (1 + belly), high * 0.5], [radius * (1 + belly * 0.7), high * 0.8]] : [[radius * lerp(foot, 1, 0.7), high * 0.45]], // prettier-ignore
          side = [[0, 0], [radius * foot, 0], ...swollen, [radius, high - (rim ? band : 0)], ...(rim ? [[radius + rim, high - band], [radius + rim, high]] : [[radius, high]]), [radius - wall, high], [radius - wall, high - low - 0.02, 0.6]]; // prettier-ignore
        turnedAt(builder, [0, 0, 0], side, { sides: sidesFor(radius, detail) }, C(color));
        if (stripe !== null) turnedAt(builder, [0, high * 0.46, 0], [[radius * (1 + belly) - 0.01, 0], [radius * (1 + belly) + 0.006, 0.004], [radius * (1 + belly) + 0.006, high * 0.1], [radius * (1 + belly) - 0.01, high * 0.1 + 0.004]], { sides: sidesFor(radius, detail) }, C(stripe)); // prettier-ignore
        return;
      }
      const { casing } = metalBench(builder, own, color),
        [x, z] = [wide / 2, deep / 2];
      for (const s of [-1, 1]) {
        casing([s < 0 ? -x : x - wall, 0, -z], [s < 0 ? -x + wall : x, high, z], { ease: 0.01 });
        casing([-x + wall, 0, s < 0 ? -z : z - wall], [x - wall, high, s < 0 ? -z + wall : z], {
          ease: 0.01,
          against: FACES.filter(([out]) => out),
        });
        if (!rim) continue;
        casing([s < 0 ? -x - rim : x, high - band, -z - rim], [s < 0 ? -x : x + rim, high, z + rim], { ease: 0.008 });
        casing([-x, high - band, s < 0 ? -z - rim : z], [x, high, s < 0 ? -z : z + rim], { ease: 0.008 });
      }
    });
    within(into, 'clay', own, builder => {
      if (round)
        turnedAt(builder, [0, high - low - 0.03, 0], [[wide / 2 - wall, 0], [wide / 2 - wall * 1.1, 0.03], [0, 0.03]], { sides: sidesFor(wide / 2, detail) }, C(earth)); // prettier-ignore
      else
        metalBench(builder, own, earth).casing([-inWide / 2, high - low - 0.03, -inDeep / 2], [inWide / 2, high - low, inDeep / 2], {
          against: UNDER,
        });
    });
    return { soil: standAt(own, [0, high - low, 0], inWide, inDeep) };
  },
);

// Travel round a clipped hedge by distance. On a long sill the ends need far fewer shoots than the long sides.
function hedgeEdge(wide, deep, sides) {
  const half = Math.floor(sides / 2),
    across = clamp(Math.round((half * wide) / (wide + deep)), 1, half - 1);
  return turn => {
    const step = turn * 2 * half,
      side = step < half ? 1 : -1,
      along = step % half;
    if (along < across) return [side * wide * (along / across - 0.5), (side * deep) / 2, side > 0 ? 0 : Math.PI];
    return [(side * wide) / 2, side * deep * (0.5 - (along - across) / (half - across)), (side * Math.PI) / 2];
  };
}

/** A plant kept to a shape with shears, on a bare stem or from the ground up. Joint: `tip`. */
export const clippedPlant = definePart(
  'clippedPlant',
  {
    shape: ['ball'], // or 'cone', 'column', 'box', 'spiral'
    high: [0.8, 0.05, 8, 'm'], // with its stem
    wide: [0.6, 0.05, 12, 'm'],
    deep: [null, 0.05, 12, 'm'], // as wide, if not said
    stem: [0.06, 0, 4, 'm'], // how much of it is bare
    thick: [0.04, 0.005, 0.4, 'm'],
    leaf: [GREEN],
    long: [0.045, 0.01, 0.4, 'm'], // one leaf
    shaggy: [0.04, 0, 0.3], // how far it has grown out since it was clipped
    bark: [0x5a4a3a],
  },
  (into, own) => {
    const { shape, high, wide, stem, thick, leaf, long, shaggy, bark, detail, seed } = own,
      deep = own.deep ?? wide,
      reachAt = SHAPES[shape],
      crown = high - stem,
      chance = mulberry32(seed),
      color = C(leaf, 0.08, chance),
      box = shape === 'box',
      // A low hedge needs most of its points round its perimeter. Tall narrow forms need them up the sides.
      low = box && Math.max(wide, deep) > 2 * crown,
      sides = (low ? [56, 24, 10] : box ? [22, 12, 6] : [22, 12, 7])[detail] ?? 7,
      edge = box && hedgeEdge(wide, deep, sides),
      growth = shaggy * Math.min(wide, deep, crown),
      rows = (low ? [4, 3, 2] : shape === 'spiral' ? [40, 18, 6] : [14, 8, 5])[detail] ?? 5,
      reach = (share, angle) => {
        const out = reachAt(share, angle);
        if (box) {
          const [x, z, normal] = edge(angle / TAU);
          return [x * out, z * out, out, normal];
        }
        return [(Math.sin(angle) * out * wide) / 2, (Math.cos(angle) * out * deep) / 2, out, angle];
      };
    if (!reachAt) throw new RangeError(`clippedPlant: there is no shape "${shape}". It is one of ${Object.keys(SHAPES).join(', ')}.`);
    if (stem > 0.02)
      within(into, 'wood', own, builder =>
        turnedAt(builder, [0, 0, 0], [[thick / 2, 0], [thick * 0.42, stem + crown * 0.3]], { sides: sidesFor(thick / 2, detail) }, C(bark)),
      ); // prettier-ignore
    within(into, 'leaf', own, builder => {
      // The flat top of a box is closed in steps towards its middle, or its edge would be the rim of a fan.
      const levels = box
        ? [
            [0],
            [0.001],
            ...Array.from({ length: rows - 1 }, (_, i) => [(i + 1) / rows]),
            [0.98],
            ...(low ? [0.84, 0.56, 0.28] : [0.6]).map(inwards => [0.999, inwards]),
            [1],
          ]
        : Array.from({ length: rows + 1 }, (_, i) => [i / rows]);
      ringed(
        builder,
        levels.map(([share, inwards = 1]) =>
          Array.from({ length: sides }, (_, k) => {
            const [x, z, out] = reach(share, (k / sides) * TAU).map((value, i) => (i < 2 ? value * inwards : value)),
              // A shoot grows by its own length, never by a fraction of the whole trough.
              grown = (chance() - 0.5) * (box ? growth : shaggy),
              rise = low && out ? (chance() - 0.5) * Math.min(growth, crown / rows) : 0;
            return [
              x * (1 + (box ? grown / wide : grown)),
              stem + crown * share + (share < 0.01 ? 0 : rise),
              z * (1 + (box ? grown / deep : grown)),
              lerp(0.5, 1, share) *
                lerp(0.55, 1, out > 0.02 ? Math.min(1, out / Math.max(0.05, 1 - share * 0.86)) : 1) *
                (0.86 + 0.28 * chance()) *
                (box ? 0.6 : 1), // what is seen between the leaves of a hedge lies in their shade
            ];
          }),
        ),
        color,
      );
      if (detail > 1) return;
      const around = Math.PI * ((wide + deep) / 2) * crown,
        area = box ? wide * deep + 2 * (wide + deep) * crown : around,
        // A long hedge has no more leaves than a short one may have, but larger sprigs, so that they close over it all the same.
        size = Math.max(long * (detail ? 2 : 1), box ? Math.sqrt((HEDGE_COVER * area) / MOST_LEAVES) : 0),
        count = Math.min(MOST_LEAVES, Math.round(((box ? HEDGE_COVER : 0.7) * (box ? area : around)) / size ** 2));
      const onTop = box ? (wide * deep) / (wide * deep + 2 * (wide + deep) * crown) : 0;
      const sheared = (value, across) => clamp(value, -across / 2 - long * 0.7, across / 2 + long * 0.7); // where the shears went
      for (let i = 0; i < count; i++) {
        const top = box && chance() < onTop,
          share = top ? 1 : clamp((i + chance()) / count, 0.01, 0.99),
          turn = chance() * TAU,
          [x, z, out, angle] = top ? [wide * (chance() - 0.5), deep * (chance() - 0.5), 1, turn] : reach(share, turn);
        if (out < 0.08) continue;
        const [sine, cosine] = [Math.sin(angle), Math.cos(angle)],
          up = top ? 1 : shape === 'ball' ? 2 * share - 1 : 0.25,
          grows = size * (0.5 + 0.6 * chance()),
          [ax, ay, az] = [(chance() - 0.5) * size * 0.7, (chance() - 0.5) * size * 0.7, (chance() - 0.5) * size * 0.7],
          shoot = grows * (box ? shaggy * 3 : shaggy * 8),
          // Sink the stalk inside the uneven clipped surface while keeping the leaf tip in the light.
          dip = box ? growth * 0.2 : 0,
          root = top
            ? [x * (1 - dip / wide), high - dip - grows * 0.05, z * (1 - dip / deep)]
            : [x * (0.97 - dip / wide), stem + crown * share, z * (0.97 - dip / deep)],
          spin = chance() * TAU,
          // A sprig of a hedge lies along the clipped face, `runs` and `climbs` in its plane, and lifts no more than a leaf's length from it.
          [runs, climbs] = [Math.cos(spin) * grows * 0.6, Math.sin(spin) * grows * 0.6],
          lifts = dip + long * (0.2 + 0.6 * chance()),
          tip = !box
            ? [x + sine * shoot + ax, root[1] + grows * (0.3 + up * 0.5), z + cosine * shoot + az]
            : top
              ? [sheared(root[0] + runs, wide), high + lifts - dip, sheared(root[2] + climbs, deep)]
              : [
                  sheared(root[0] + cosine * runs + sine * lifts, wide),
                  clamp(root[1] + climbs, stem, high + long * 0.5),
                  sheared(root[2] - sine * runs + cosine * lifts, deep),
                ],
          middle = [0, 1, 2].map(k => (root[k] + tip[k]) / 2),
          tone = dim(color, lerp(0.7, 1.25, share) * (box ? 0.52 + 0.98 * chance() : 0.8 + 0.45 * chance())),
          [broad, tilt] = [0.24 * size, box ? 0 : ay * 0.4],
          across = !box
            ? [cosine * broad, tilt, -sine * broad]
            : top
              ? [-Math.sin(spin) * broad, 0, Math.cos(spin) * broad]
              : [-Math.sin(spin) * cosine * broad, Math.cos(spin) * broad, Math.sin(spin) * sine * broad],
          corners = [root, middle.map((value, k) => value + across[k]), tip, middle.map((value, k) => value - across[k])];
        for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2])
          builder.raw(...corners[k], sine * 0.85, 0.3 + up * 0.5, cosine * 0.85, ...tone);
      }
    });
    return { tip: standAt(own, [0, high, 0], wide, deep) };
  },
);
