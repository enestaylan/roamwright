/**
 * The craft yards of a town, from rows: slipways, seasoning timber, log piles, saw trestles, log rafts and drying racks
 * (geometry/towns/craft-yards.js), corrals of post and rail with their trough and fodder, and boats drawn up on a beach. Each is built into the town's own
 * timber and stone, so a yard is seen as far as the town's quay and piers are, and keeps the visitor off its ground.
 *
 * ```js
 * import { raiseTownYards } from 'roamwright/geometry/towns/town-yards.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * raiseTownYards(city, [{ kind: 'slipway', u: 40, v: 6, rise: 0.4, hull: { length: 20 } }, { kind: 'corral', u: -30, v: 50, r: 9, horses: 4 }], mulberry32(7));
 * ```
 *
 * @level place
 * @need a shipwright's or a timber yard, a corral or boats on a beach, placed in a town's plan
 * @module
 */
import { TRS } from '../builder/primitives.js';
import { standing } from '../props/craft.js';
import { buildThing } from '../props/thing-kinds.js';
import { createCraftYards } from './craft-yards.js';
import { addFenceRing } from './timber-fence.js';

const CORRAL = { posts: 1.6 }, // posts to a metre of radius
  PARTS = { ...createCraftYards(), corral },
  AFLOAT = new Set(['logRaft']), // set on the water's face, not the ground
  // the ground each kind keeps the visitor off, as half its width and half its length, metres (none for a rack or a raft)
  FOOT = {
    slipway: o => {
      if (!o.hull) return null;
      const hull = o.hull.length ?? 24,
        ramp = o.length ?? 36;
      return [(o.hull.beam ?? 6.2) / 2 + 2, hull / 2, (ramp - hull) * 0.35 + hull / 2]; // as the engine's slipway lays her
    },
    timberStack: o => [((o.across ?? 6) * 0.44) / 2 + 0.2, (o.length ?? 7) / 2, 0],
    logPile: o => [((o.rows ?? 4) * 0.62) / 2 + 0.3, (o.length ?? 9) / 2, 0],
    sawTrestle: o => [0.9, (o.length ?? 6) / 2, 0],
  };

// A corral of post and rail, `r` metres across its middle, round its origin; its `horses` noted in the town's `herds`: how many, their
// `coat` (an index into the page's coats) and the corral they graze in, in the land's frame.
function corral(builders, random, { r: radius, horses = 0, coat = 0 }, city, at) {
  addFenceRing(builders.wood, { groundAt: at.ground, radius: radius, posts: Math.round(radius * CORRAL.posts), random });
  // a plank trough inside the rails, and the fodder heaped beside it
  const a = random() * Math.PI * 2,
    tx = Math.cos(a) * (radius - 2.2),
    tz = Math.sin(a) * (radius - 2.2),
    hx = Math.cos(a + 0.5) * (radius - 2.6),
    hz = Math.sin(a + 0.5) * (radius - 2.6);
  buildThing(builders.wood, 'trough', {
    at: standing(tx, at.ground(tx, tz), tz, Math.PI / 2 - a),
    long: 2.6,
    deep: 0.8,
    high: 0.55,
    of: 'wood',
  }); // along the rails
  buildThing(builders.wood, 'strawBale', { at: standing(hx, at.ground(hx, hz), hz, random() * 3), long: 1.5, wide: 1.1, high: 0.6 });
  if (horses) {
    const [x, z] = city.f.world(at.u, at.v);
    city.herds.push({ coat, x, z, r: radius, horses });
  }
}

/**
 * Builds them.
 *
 * @param {object} city The town's kit: its builders `wood` (which stands in the town's frame) and `grey`, its frame `f` (`world(u, v)`, `water`), `Y(u, v)`,
 *   the ground's height, `solid(u, v, halfWide, halfDeep, turn)`, and `herds`, a list the horses of a corral are told in.
 * @param {{ kind: string, u: number, v: number, turn?: number, rise?: number }[]} yards Each in the town's frame, with what its kind is told besides;
 *   `rise` is how far over the ground its head stands. A `corral` takes `r`, its radius, `horses`, how many, and their `coat`.
 * @param {() => number} rng
 * @param {{ boat?: (yard: object, turn: number) => void }} [options] `boat` builds a drawn-up boat, for a town that has any.
 */
export function raiseTownYards(city, yards, rng, { boat } = {}) {
  const frame = city.wood.M, // the town's frame, shared by its timber, stone, grey and rock
    town = frame.clone(),
    builders = { wood: city.wood, stone: city.grey, trim: city.wood, cloth: city.wood };
  for (const yard of yards) {
    // a raft rides on the water; a slipway's head may stand `rise` metres over the ground, its ramp built up to meet the shore
    const y = AFLOAT.has(yard.kind) ? city.f.water : city.Y(yard.u, yard.v) + (yard.rise ?? 0),
      turn = yard.turn ?? 0;
    frame.copy(town).multiply(TRS(yard.u, y, -yard.v, 1, 1, 1, turn));
    // the ground under a point of the part's own frame, over its origin's (turned as the part is)
    const ground = (x, z) => city.Y(yard.u + x * Math.cos(turn) + z * Math.sin(turn), yard.v + x * Math.sin(turn) - z * Math.cos(turn)) - y;
    if (yard.kind === 'boat') boat(yard, turn);
    else PARTS[yard.kind](builders, rng, yard, city, { u: yard.u, v: yard.v, turn, ground });
    frame.copy(town);
    const foot = FOOT[yard.kind]?.(yard);
    if (!foot) continue;
    // the foot's middle, `along` metres down the part's length from its origin (a slipway's hull lies down its ramp)
    const [hx, hz, along] = foot;
    city.solid(yard.u + Math.sin(turn) * along, yard.v - Math.cos(turn) * along, hx, hz, turn);
  }
}
