/**
 * The ways a builder plants with a list of plants (`createPlantList`, `geometry/plants/plant-garden.js`): a hedge along a line, ivy up a wall, a
 * creeper hanging down one, a whole wall latticed with both, a bush in flower in a bed, a small tree; and all the green about a house from rows of data. Worker-safe.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { C, TRS } from '../builder/primitives.js';
import { SHRUBS } from './shrub-kinds.js';

const HEDGE_LONG = 1.9, // metres of a hedge one clipped plant fills, and the breadth and height it stands at as grown
  HEDGE_WIDE = 1.1,
  HEDGE_TALL = 1.12,
  IVY_TALL = 2.2, // metres one ivy climbs, and how much higher the next is rooted on a wall taller than that
  IVY_STEP = 1.6;
/** The tone of a plant that keeps its own colours. */
export const AS_GROWN = Object.freeze([1, 1, 1]);

/**
 * Lays a clipped hedge along a line. One taller than its breadth allows is laid in courses, one on the other, so that its leaves keep their size.
 * @param {(name: string, tone: number[], matrix: import('three').Matrix4) => void} plant - Takes each length of it.
 * @param {[number, number]} from - x and z of one end.
 * @param {[number, number]} to - And of the other.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.ground - Metres of the ground's height.
 * @param {number[][]} [o.tones=[AS_GROWN]] - What to multiply its colours by, one after another along it.
 * @param {number} [o.wide=0.62] - Metres.
 * @param {number} [o.tall=0.6] - Metres.
 */
export function hedgeAlong(plant, [ax, az], [bx, bz], { ground, tones = [AS_GROWN], wide = 0.62, tall = 0.6 }) {
  const long = Math.hypot(bx - ax, bz - az),
    size = wide / HEDGE_WIDE,
    lengths = Math.max(1, Math.round(long / (HEDGE_LONG * size))),
    turn = Math.atan2(-(bz - az), bx - ax),
    courses = Math.max(1, Math.round(tall / (HEDGE_TALL * size * 1.25))),
    each = tall / courses;
  for (let i = 0; i < lengths; i++) {
    const t = (i + 0.5) / lengths,
      x = ax + (bx - ax) * t,
      z = az + (bz - az) * t;
    for (let course = 0; course < courses; course++)
      plant(
        'clipped',
        tones[Math.floor(t * tones.length)],
        TRS(x, ground(x, z) - 0.04 + course * each, z, size, each / HEDGE_TALL, size, turn + ((i + course) % 2 ? Math.PI : 0)),
      );
  }
}

/**
 * Where the plants of an ivy stand that has climbed a wall: one above another, a hand's breadth aside.
 * @param {[number, number, number]} at - Where it is rooted, at the wall's foot.
 * @param {number} turn - The way the wall faces, radians.
 * @param {number} high - Metres it has climbed.
 * @param {number} [wide=1] - Its breadth, as a share of one plant's own.
 * @returns {Generator<import('three').Matrix4>} One shared matrix after another: use each at once.
 */
export function* climbing([x, y, z], turn, high, wide = 1) {
  for (let up = 0, i = 0; up < Math.max(0.1, high - 0.7); up += IVY_STEP, i++) {
    const aside = i ? 0.3 * Math.sin(turn * 7 + x * 3 + i * 2.4) * wide : 0,
      size = wide * (1 - i * 0.08),
      tall = Math.min(1.12, Math.max(0.5, (high - up) / IVY_TALL));
    yield TRS(x + Math.cos(turn) * aside, y + up - 0.03, z - Math.sin(turn) * aside, size, tall, size, turn);
  }
}

/**
 * Plants ivy up a wall, as {@link climbing} has it.
 * @param {(name: string, tone: number[], matrix: import('three').Matrix4) => void} plant - Takes each plant.
 * @param {[number, number, number]} at - Where it is rooted, at the wall's foot.
 * @param {number} turn - The way the wall faces, radians.
 * @param {number} high - Metres it has climbed.
 * @param {object} [o]
 * @param {number} [o.wide=1] - Its breadth, as a share of one plant's own.
 * @param {number[]} [o.tone=AS_GROWN] - What to multiply its colours by.
 */
export function ivyUp(plant, at, turn, high, { wide = 1, tone = AS_GROWN } = {}) {
  for (const m of climbing(at, turn, high, wide)) plant('ivy', tone, m);
}

/**
 * Hangs a creeper down a wall's face.
 * @param {(name: string, tone: number[], matrix: import('three').Matrix4) => void} plant - Takes each plant.
 * @param {[number, number, number]} at - Where it comes over the wall.
 * @param {number} turn - The way the wall faces, radians.
 * @param {number} drop - Metres it hangs.
 * @param {object} [o]
 * @param {number} [o.wide=1] - Its breadth, as a share of one plant's own.
 * @param {number[]} [o.tone=AS_GROWN] - What to multiply its colours by.
 */
export function hangDown(plant, [x, y, z], turn, drop, { wide = 1, tone = AS_GROWN } = {}) {
  for (let down = 0, i = 0; down < Math.max(0.1, drop - 0.4); down += 0.85, i++) {
    const aside = i ? 0.1 * Math.sin(x * 5 + z * 3 + i * 2.4) : 0,
      tall = Math.min(1.3, Math.max(0.5, (drop - down) / 1.1));
    plant('trailer', tone, TRS(x + Math.cos(turn) * aside, y - down, z - Math.sin(turn) * aside, wide, tall, wide, turn));
  }
}

/**
 * Lattices a wall with creepers on both its faces: some hanging from its top by ones and threes, some that have come up from its foot to meet them.
 * @param {(name: string, tone: number[], matrix: import('three').Matrix4) => void} plant - Takes each plant.
 * @param {[number, number]} from - x and z of one end of the wall's middle line.
 * @param {[number, number]} to - And of the other.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.ground - Metres of the ground's height.
 * @param {number} o.high - How high the wall stands, metres.
 * @param {number} [o.thick=0.5] - Metres.
 * @param {number} [o.hang=1.5] - How many places to a metre of a face something hangs from.
 * @param {number} [o.climb=0.3] - How many come up its foot, to a metre.
 * @param {number[][]} [o.tones=[AS_GROWN]] - What to multiply their colours by, one after another.
 * @param {number} [o.seed=1]
 */
export function vinesOver(plant, from, to, { ground, high, thick = 0.5, hang = 1.5, climb = 0.3, tones = [AS_GROWN], seed = 1 }) {
  const chance = mulberry32(seed),
    [ax, az] = from,
    [bx, bz] = to,
    long = Math.hypot(bx - ax, bz - az),
    [ux, uz] = [(bx - ax) / long, (bz - az) / long],
    out = thick / 2;
  for (const face of [-1, 1]) {
    const [ox, oz] = [uz * face, -ux * face], // out of this face
      turn = Math.atan2(ox, oz),
      spot = off => {
        const along = chance() * long;
        return [ax + ux * along + ox * off, az + uz * along + oz * off];
      },
      tone = () => tones[Math.floor(chance() * tones.length)];
    for (let i = 0; i < Math.round(long * climb); i++) {
      const [x, z] = spot(out);
      ivyUp(plant, [x, ground(x, z), z], turn, high * lerp(0.4, 0.95, chance()), { tone: tone() });
    }
    for (let i = 0; i < Math.round(long * hang); i++) {
      const [x, z] = spot(out + 0.01),
        drop = lerp(0.8, high, chance() ** 1.5),
        colour = tone();
      for (let strand = chance() < 0.3 ? 3 : 1; strand > 0; strand--) {
        const [px, pz] = [x + ux * 0.14 * strand, z + uz * 0.14 * strand];
        hangDown(plant, [px, ground(px, pz) + high + 0.03, pz], turn, drop * (1 - 0.18 * (strand - 1)), { tone: colour });
      }
    }
  }
}

/**
 * Sets a bush in a flower bed, and its flowers over it if it is in flower.
 * @param {(name: string, tone: number[], matrix: import('three').Matrix4) => void} plant - Takes the bush and its flowers.
 * @param {[number, number, number]} at - Its foot.
 * @param {object} o
 * @param {number[]} o.leaf - What to multiply its leaves' colours by.
 * @param {number[] | null | false} [o.flower=null] - The colour of its flowers; none where it has none.
 * @param {number} o.wide - Metres.
 * @param {number} o.tall - Metres.
 * @param {number} [o.turn=0] - Radians.
 */
export function bedPlant(plant, [x, y, z], { leaf, flower = null, wide, tall, turn = 0 }) {
  plant('bush', leaf, TRS(x, y, z, wide, tall, wide, turn));
  if (flower) plant('blossom', flower, TRS(x, y, z, wide, tall, wide, turn));
}

/**
 * A head of leaves in a small tree: where its foot is, how wide and how tall it is in metres, and the heading from the trunk to it.
 * @typedef {{ foot: [number, number, number], across: number, tall: number, out: number }} LeafHead
 */

/**
 * Plants a small garden tree: a trunk that leans a little and divides into limbs, and at each limb's end a head of leaves of its own
 * size and tone, so that its crown is broken as a real one's is.
 * @param {(name: string, tone: number[], matrix: import('three').Matrix4) => void} plant - Takes each head of leaves.
 * @param {(matrix: import('three').Matrix4, shade: number) => void} limb - Takes each limb, as the place of a tapered post a metre high and
 *   one through with its foot at the origin, and how light its bark is.
 * @param {[number, number, number]} at - Its foot.
 * @param {object} o
 * @param {number} o.trunk - Metres to where its limbs begin.
 * @param {number} o.crown - Metres across, about.
 * @param {number[]} o.leaf - What to multiply its leaves' colours by.
 * @param {() => number} o.rng - Its own stream.
 * @param {typeof TRS} [o.transform=TRS] - Makes a matrix.
 * @returns {LeafHead[]} Its heads of leaves, so that what hangs in the tree (`onLeaves`) hangs on them.
 */
export function gardenTree(plant, limb, [x, y, z], { trunk, crown, leaf, rng, transform = TRS }) {
  const lean = lerp(0.05, 0.17, rng()),
    turn = rng() * TAU,
    girth = 0.1 + crown * 0.05,
    // a limb from a point by its heading and tilt; returns where it ends
    grow = (from, yaw, tilt, length, thick, shade) => {
      limb(transform(from[0], from[1], from[2], thick, length, thick, yaw, tilt), shade);
      const out = Math.sin(tilt) * length;
      return [from[0] + Math.sin(yaw) * out, from[1] + Math.cos(tilt) * length, from[2] + Math.cos(yaw) * out];
    },
    limbs = 4 + Math.floor(rng() * 3),
    heads = [];
  grow([x, y, z], turn, lean, trunk * 1.12, girth, 1);
  for (let i = 0; i < limbs; i++) {
    const up = trunk * (0.66 + (0.34 * (i + rng() * 0.5)) / limbs),
      from = [x + Math.sin(lean) * Math.sin(turn) * up, y + Math.cos(lean) * up, z + Math.sin(lean) * Math.cos(turn) * up],
      end = grow(
        from,
        turn + i * 2.4 + rng() * 0.7,
        lerp(0.35, 1, rng()),
        crown * lerp(0.4, 0.8, rng()),
        girth * 0.5,
        lerp(0.9, 1.1, rng()),
      ),
      head = crown * lerp(0.6, 1.15, rng()),
      // a head of leaves hangs about its limb's end, its foot below it
      foot = [end[0], end[1] - head * 0.36, end[2]],
      tone = dim(leaf, lerp(0.82, 1.16, rng())),
      tall = head * lerp(0.62, 0.92, rng());
    plant('bush', tone, transform(...foot, head, tall, head, rng() * TAU));
    heads.push({ foot, across: head, tall, out: Math.atan2(end[0] - x, end[2] - z) });
  }
  return heads;
}

/**
 * Finds a place on the outside of a head of leaves, where a fruit hangs half among them.
 * @param {LeafHead} head - One that `gardenTree` gave.
 * @param {number} turn - Radians round it from the side that looks away from the trunk.
 * @param {number} up - How far up it, 0 at its foot and 1 at its top. A grown bush is widest up to its middle and draws in above.
 * @returns {[number, number, number]} The place.
 */
export function onLeaves({ foot, across, tall, out }, turn, up) {
  const reach = across * (up < 0.5 ? 0.46 : lerp(0.46, 0.14, (up - 0.5) * 2)),
    yaw = out + turn;
  return [foot[0] + Math.sin(yaw) * reach, foot[1] + up * tall, foot[2] + Math.cos(yaw) * reach];
}

/**
 * Plants all that is told of the green about a house: hedges along lines, and shrubs one by one.
 *
 * ```js
 * import { createPlantList } from 'roamwright/geometry/plants/plant-garden.js';
 * import { plantOut } from 'roamwright/geometry/plants/plant-ways.js';
 *
 * const list = createPlantList();
 * const solids = plantOut(list, [
 *   { hedge: [[0, 0], [8, 0], [9, 5]], wide: 0.8, tall: 1.7, leaf: 0x38492a },
 *   { shrub: 'thuja', leaf: 0x5a6a35, places: [[-2, 1, 1.1, 2.6]] },
 * ]);
 * solids.length; // three: the two lengths of the hedge and the thuja
 * ```
 *
 * @param {(name: string, tone: number[], matrix: import('three').Matrix4) => void} plant - Takes each plant.
 * @param {({ hedge: number[][], wide?: number, tall?: number, leaf?: number } | { shrub: string, leaf?: number, places: number[][] })[]} rows - A `hedge` is a line of
 *   `[x, z]` points, 0.8 m broad and 1.2 m tall unless told; a `shrub` one of `SHRUBS` (`shrub-kinds.js`) at `[x, z, wide, tall, turn = 0]`, metres and radians. `leaf` is the sRGB
 *   colour of its leaves, for the kinds whose place gives them theirs (`clipped`, `bush`, `thuja`).
 * @param {{ ground?: (x: number, z: number) => number }} [o] - `ground` is the height under a point.
 * @returns {{ points: number[][], y0: number, y1: number }[]} What stands in the way of whoever walks there, for `addHouses`.
 */
export function plantOut(plant, rows, { ground = () => 0 } = {}) {
  const solid = (points, tall) => {
    const heights = points.map(([x, z]) => ground(x, z));
    return { points, y0: Math.min(...heights) - 0.2, y1: Math.max(...heights) + tall };
  };
  return rows.flatMap(({ hedge, shrub, leaf, places, wide = 0.8, tall = 1.2 }) => {
    const tones = leaf === undefined ? [AS_GROWN] : [0.94, 1.06, 1].map(share => dim(C(leaf), share));
    if (hedge)
      return hedge.slice(1).map((to, i) => {
        const from = hedge[i],
          long = Math.hypot(to[0] - from[0], to[1] - from[1]),
          [ax, az] = [((to[0] - from[0]) / long) * (wide / 2), ((to[1] - from[1]) / long) * (wide / 2)];
        // each length goes on half its breadth past a corner, so that the two meet there
        hedgeAlong(plant, [from[0] - ax / 2, from[1] - az / 2], [to[0] + ax / 2, to[1] + az / 2], { ground, tones, wide, tall });
        return solid([[from[0] - az, from[1] + ax], [to[0] - az, to[1] + ax], [to[0] + az, to[1] - ax], [from[0] + az, from[1] - ax]], tall); // prettier-ignore
      });
    const own = SHRUBS[shrub];
    if (!own) throw new RangeError(`plantOut: there is no shrub "${shrub}". It is one of ${Object.keys(SHRUBS).join(', ')}.`);
    return places.map(([x, z, across, high, turn = 0], i) => {
      const size = across / (own.crown[0] * 2);
      plant(shrub, tones[i % tones.length], TRS(x, ground(x, z) - 0.03, z, size, high / own.crown[1], size, turn));
      const corners = Array.from({ length: 8 }, (_, k) => [x + Math.cos((k * TAU) / 8) * across * 0.4, z - Math.sin((k * TAU) / 8) * across * 0.4]); // prettier-ignore
      return solid(corners, high);
    });
  });
}
