/**
 * The trees a town grows outside its walls: groves of old ones standing about a middle, and nursery rows of young ones set out in lines to be lifted and
 * sold; and the palms that lean out over a beach either side of its walls. It says where each stands, on dry ground only; which tree it is, is
 * whoever draws them's.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { growBeachPalms, growTownGroves } from 'roamwright/geometry/towns/town-groves.js';
 *
 * const kit = { f: { water: 0, world: (u, v) => [u, -v] }, Y: () => 4, solid: () => {} },
 *   trees = growTownGroves(kit, { groves: [{ u: 0, v: 40, r: 30, n: 9 }], nursery: [{ u: 60, v: 0, rows: 4, per: 12, gap: 1.4, row: 2 }] }, mulberry32(3)),
 *   palms = growBeachPalms({ ...kit, Y: (u, v) => v * 0.1 }, { from: 60, reach: 90 }, mulberry32(3));
 * ```
 *
 * @level part
 * @need a grove of old trees by a town, or a nursery of young ones in rows; palms leaning over a beach
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { TRS } from '../builder/primitives.js';

const OLD = { size: 0.7, spread: 0.5, apart: 7, tries: 6 }, // a grove tree's scale (1: ~14 m tall): least, and how much more; metres apart at least; places tried for each
  YOUNG = { size: 0.12, spread: 0.07, shake: 0.3 }, // a nursery tree's scale, and how far off its line it stands, metres
  BOLE = 0.8, // metres: half the side of the collider round an old tree's bole, at scale 1
  DRY = 1.2, // metres a tree's foot stands over the water at the least
  SINK = 0.25; // metres a tree's foot is set into the ground, so no root shows air on a slope

/**
 * Grows them.
 *
 * @param {object} kit The town's: `f`, its frame (`world(u, v)` gives a place's x and z; `water` is its water's level), `Y(u, v)`, the ground's height, and
 *   `solid(u, v, halfWide, halfDeep)`, which an old tree's bole is told to.
 * @param {object} grown
 * @param {{ u: number, v: number, r: number, n: number }[]} [grown.groves] Each about a middle, metres in the town's frame: its radius and its trees.
 * @param {{ u: number, v: number, turn?: number, rows: number, per: number, gap: number, row: number }[]} [grown.nursery] `rows` rows, `row` metres apart, of
 *   `per` trees each `gap` metres apart, the first tree at (u, v) and the rows running along `turn` (0: along +u).
 * @param {() => number} rng
 * @returns {Float32Array} Sixteen numbers a tree, its place in the land; a tree of scale 1 is an old one of full height.
 */
export function growTownGroves(kit, { groves = [], nursery = [] }, rng) {
  const matrices = [],
    plant = (u, v, s) => {
      const y = kit.Y(u, v);
      if (y < kit.f.water + DRY) return false;
      const [x, z] = kit.f.world(u, v);
      matrices.push(TRS(x, y - SINK, z, s, s * (0.9 + rng() * 0.2), s, rng() * TAU).toArray());
      return true;
    };
  for (const g of groves) {
    const stood = [];
    for (let i = 0; i < g.n; i++)
      for (let t = 0; t < OLD.tries; t++) {
        const a = rng() * TAU,
          d = Math.sqrt(rng()) * g.r,
          u = g.u + Math.cos(a) * d,
          v = g.v + Math.sin(a) * d;
        if (stood.some(([su, sv]) => Math.hypot(u - su, v - sv) < OLD.apart)) continue;
        const s = OLD.size + rng() * OLD.spread;
        if (plant(u, v, s)) {
          stood.push([u, v]);
          kit.solid(u, v, BOLE * s, BOLE * s);
        }
        break;
      }
  }
  for (const n of nursery) {
    const c = Math.cos(n.turn ?? 0),
      s = Math.sin(n.turn ?? 0);
    for (let r = 0; r < n.rows; r++)
      for (let i = 0; i < n.per; i++) {
        const along = i * n.gap + (rng() - 0.5) * YOUNG.shake,
          across = r * n.row + (rng() - 0.5) * YOUNG.shake;
        plant(n.u + along * c - across * s, n.v + along * s + across * c, YOUNG.size + rng() * YOUNG.spread);
      }
  }
  return new Float32Array(matrices.flat());
}

/** Palms on a beach, for {@link growBeachPalms}: metres and radians, unless told otherwise. */
export const BEACH_PALMS = Object.freeze({
  /** From one to the next along the shore, about, and the least share and how much more. */
  step: 7,
  uneven: Object.freeze([0.7, 0.6]),
  /** Where across the shore sand is looked for, from the walls' line: from, to, and by how much at a time. */
  across: Object.freeze([-8, 30, 3]),
  /** How far over the water the sand stands that takes one, the least and the most; and how far inland of it the palm may stand. */
  rise: Object.freeze([0.4, 2.6]),
  shake: 4,
  /** The share of the places with none, so that the row has gaps. */
  bare: 0.35,
  /** Its size, 1 the model's: the least, and how much more; its breadth and its height as shares of that. */
  size: Object.freeze([1.15, 0.25]),
  form: Object.freeze([0.9, 1.35]),
  /** How far it leans, the least and how much more; and how far off straight out to sea it may lean, both ways together. */
  lean: Object.freeze([0.12, 0.2]),
  astray: 1.2,
});

// A palm at (x, y, z), leaning about `seaward`, as its sixteen numbers.
function leaningPalm(random, { size, form, lean, astray }, [x, y, z], seaward) {
  const s = size[0] + random() * size[1],
    turn = seaward + (random() - 0.5) * astray;
  return TRS(x, y, z, s * form[0], s * form[1], s * form[0], turn, lean[0] + random() * lean[1]).toArray();
}

/**
 * Palms along the beach either side of a town, wherever the sand stands a little over the water, each leaning out to sea.
 *
 * @param {object} kit The town's: `f`, its frame (`world(u, v)` gives a place's x and z; `water` is its water's level), and `Y(u, v)`, the ground's height;
 *   the sea lies toward -v.
 * @param {{ from: number, reach: number }} beach From how far along the shore either side of the town's middle, and for how far, metres.
 * @param {() => number} random
 * @param {Partial<typeof BEACH_PALMS>} [shape] Changes to {@link BEACH_PALMS}.
 * @returns {Float32Array} Sixteen numbers a palm, its place in the land; empty where the shore has no such sand.
 */
export function growBeachPalms(kit, { from, reach }, random, shape = {}) {
  const own = { ...BEACH_PALMS, ...shape },
    [first, last, by] = own.across,
    { water } = kit.f,
    [seaX, seaZ] = kit.f.world(0, -1),
    [midX, midZ] = kit.f.world(0, 0),
    seaward = Math.atan2(seaX - midX, seaZ - midZ),
    palms = [];
  for (const side of [-1, 1])
    for (let a = from; a < from + reach; a += own.step * (own.uneven[0] + random() * own.uneven[1]))
      for (let v = first; v < last; v += by) {
        const over = kit.Y(side * a, v) - water;
        if (over < own.rise[0] || over > own.rise[1]) continue;
        if (random() >= own.bare) {
          const [x, z] = kit.f.world(side * a, v + random() * own.shake);
          palms.push(leaningPalm(random, own, [x, water + over, z], seaward));
        }
        break; // one to a stretch of shore, or none
      }
  return new Float32Array(palms.flat());
}
