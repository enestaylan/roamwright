/**
 * A vine that creeps over the ground: its runners from the root outwards, winding, with its fruit lying along them. It bears no leaves of its own:
 * it gives back where they stand, for the plants of the place, a garden's or a meadow's, to be drawn as copies there.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { creepingVine } from 'roamwright/geometry/props/creeping-vine.js';
 *
 * const { leaves } = creepingVine(new GeometryBuilder(), { runners: 5, long: 4, fruit: 3, color: 0xbebe6c }); // [{ x, y, z, yaw }, ...]
 * ```
 *
 * @level part
 * @need melons, gourds, pumpkins or a wild vine that runs along the ground
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standing, within } from './craft.js';
import { roundFood } from './round-food.js';
import { bentRod } from './turned.js';

const STEP = 0.35; // metres from one bend of a runner to the next

// The line through its bends, rounded: each corner cut twice.
const rounded = points =>
  points.flatMap((point, i) => {
    const before = points[i - 1],
      after = points[i + 1];
    if (!before || !after) return [point];
    return [before, after].map(other => point.map((value, k) => lerp(value, other[k], 0.27)));
  });

/** The vine about its joint. Its `leaves` are places, not joints: `{ x, y, z, yaw }` in the frame it is built in. */
export const creepingVine = definePart(
  'creepingVine',
  {
    runners: [4, 1, 200],
    long: [4, 0.2, 40, 'm'], // each of them
    root: [0, 0, 60, 'm'], // how far from the joint they begin: over nought, many plants round about it
    winds: [0.9, 0, 3, 'radians'], // how much one bends at a step
    thick: [0.016, 0.002, 0.4, 'm'],
    stem: [0x646438],
    fruit: [1, 0, 40], // on each runner
    wide: [[0.2, 0.28]], // the smallest and the largest of them, metres
    tall: [0.88, 0.3, 3], // beside that
    color: [0xbebe6c],
    mottled: [0.12, 0, 0.6],
    leafy: [1, 0, 8], // leaves to a metre
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame it is built in. Level if not said
  },
  (into, own) => {
    const { at, runners, long, root, winds, thick, stem, fruit, wide, tall, color, mottled, leafy, groundAt, detail, seed } = own,
      chance = mulberry32(seed),
      [ox, oy, oz] = at ? at.elements.slice(12, 15) : [0, 0, 0],
      high = (x, z) => (groundAt ? groundAt(ox + x, oz + z) - oy : 0),
      steps = Math.max(1, Math.round(long / STEP)),
      step = long / steps,
      leaves = [];
    for (let nth = 0; nth < runners; nth++) {
      const way = nth * 2.4,
        begins = root * (0.25 + 0.75 * chance()),
        points = [];
      let [x, z, yaw] = [Math.sin(way) * begins, Math.cos(way) * begins, way];
      for (let i = 0; i <= steps; i++) {
        points.push([x, high(x, z) + thick, z]);
        yaw = way + (yaw - way) * 0.5 + (chance() * 2 - 1) * winds;
        x += Math.sin(yaw) * step;
        z += Math.cos(yaw) * step;
      }
      within(into, 'wood', own, builder =>
        bentRod(builder, detail > 1 ? points : rounded(points), { thick, sides: detail ? 3 : 5 }, C(stem, mottled, chance)),
      );
      const spot = share => points[Math.min(steps, Math.floor(share * (steps + 1)))];
      for (let i = 0; i < Math.round(leafy * long); i++) {
        const [u, v, w] = spot((i + chance()) / (leafy * long));
        leaves.push({ x: ox + u, y: oy + v - thick, z: oz + w, yaw: chance() * TAU });
      }
      for (let i = 0; i < fruit; i++) {
        const [u, , w] = spot((i + 0.3 + 0.7 * chance()) / fruit),
          across = lerp(...wide, chance()),
          side = (chance() < 0.5 ? -1 : 1) * across * 0.4,
          [p, q] = [u + Math.cos(way) * side, w - Math.sin(way) * side],
          place = standing(p, high(p, q) - across * 0.05, q, chance() * TAU, 0.5 * chance());
        roundFood(into, {
          ...{ at: at ? at.clone().multiply(place) : place, bone: own.bone, wide: across, high: across * tall, hollow: 0.05 },
          ...{ color: C(color, mottled, chance), stem, blush: 0.9, seed: seed + i, detail: Math.min(2, detail + 1) },
        });
      }
    }
    return { leaves };
  },
);
