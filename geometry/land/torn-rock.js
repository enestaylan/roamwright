/**
 * A mountain that hangs free, of basalt columns: the leaning blocks of columns that fill its outline (torn-rock-shape.js), its loose stone, its colours, and
 * what keeps a flyer out of it. It draws nothing and may be built on workers, each block by one of its own; `columnRockMaterial` draws it, and its small
 * stones are `createLooseStones`.
 *
 * ```js
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';
 *
 * const profile = [[-60, 0], [-30, 22], [0, 34], [25, 24], [40, 6]],
 *   crown = { from: 22, base: 24, rise: 12, foot: 28, bench: { at: [0, 0], half: [8, 8], level: [30, 0, 0] } };
 * const { whole } = createTornRock({
 *   shape: { low: -60, high: 40, profile, crown },
 *   blocks: [{ at: [0, 30, 0], lean: [0, 0], across: 2 }, { at: [0, -20, 0], lean: [0.1, 0.1], across: 3 }],
 * }, { noise: createNoise(7), seed: 7 });
 * const { position, normal, color, face, field } = whole(); // its corners, and the field a flyer is kept out by
 * ```
 *
 * @level whole
 * @need a floating mountain of basalt columns that a visitor flies round and lands on
 * @module
 */
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { addRounds, bakeSolidField, createSolidField } from '../../motion/solids/solid-field.js';
import { createTriangleHeightField } from '../../motion/solids/triangle-height-field.js';
import { brokenRock, restStones, STONE_NUMBERS } from '../stones/broken-rock.js';
import { CAP_NUMBERS, columnRock, joinRocks, jointedEnds } from './column-rock.js';
import { createTornRockShape } from './torn-rock-shape.js';

/** What a rock has that says nothing else, metres; colours are linear. */
export const TORN_ROCK = Object.freeze({
  /** How far a block may reach from its middle, and how far each reaches into its neighbours. */
  reach: 62,
  overlap: 4.5,
  /** Where people stand on the bench: `[east, south, how far round]`. The columns end evenly there and no stone lies on them. */
  standing: [],
  /** Its outline and its blocks of columns where none is told: a mountain of two blocks, the first its crown with a bench, as the example shows. */
  shape: {
    low: -60,
    high: 40,
    profile: [
      [-60, 0],
      [-30, 22],
      [0, 34],
      [25, 24],
      [40, 6],
    ],
    crown: { from: 22, base: 24, rise: 12, foot: 28, bench: { at: [0, 0], half: [8, 8], level: [30, 0, 0] }, peaks: [[-12, -10, 40, 8]] },
  },
  blocks: [
    { at: [0, 30, 0], lean: [0, 0], across: 2 },
    { at: [0, -20, 0], lean: [0.1, 0.1], across: 3 },
  ],
  /** How many kinds of broken stone lie about; a stone as large as `boulder` belongs to the rock itself, the rest are grit, for near by only. */
  stones: 7,
  boulder: 1.15,
  /** How many places are kept where birds may sit: columns' ends free to the air, none below `roostFrom`. */
  perches: 300,
  roostFrom: -45,
  /** The grid its keep-out is baked on. */
  cell: 2.5,
  /** Its colours: the weathered rock, iron rust, dust in its joints, fresh rock where a cliff has gone, soot there, the soil under it, droppings. */
  rock: [0.058, 0.059, 0.065],
  rust: [0.042, 0.022, 0.006],
  dust: [0.02, 0.018, 0.012],
  fresh: 0.03,
  soot: [0.034, 0.03, 0.03],
  earth: [0.17, 0.118, 0.072],
  droppings: [0.36, 0.35, 0.32],
  /** Between which heights the rust comes, and the soil still clings. */
  rusts: [-110, 40],
  earthy: [-34, -92],
});

const ROUND = 0.55, // a broken stone's radius, of its size
  STONE_FACE = 64, // a loose stone's faces, in the fourth of a corner's four numbers (column-rock.js)
  DEPTHS = [2.5, 8, 24]; // metres off a face at which it is asked how open the sky lies there

function joined(Kind, arrays) {
  const all = new Kind(arrays.reduce((sum, array) => sum + array.length, 0));
  let at = 0;
  for (const array of arrays) {
    all.set(array, at);
    at += array.length;
  }
  return all;
}

// The columns' ends as `ends` breaks them, but where the gate was cut: there they end at the cut, and none hangs into its mouth.
function trueByGate([bx, by, bz], gate, ends) {
  if (!gate) return ends;
  const {
    at: [px, , pz],
    y,
    height,
    depth,
  } = gate;
  return (x, z, end, isTop) => {
    const up = by + end - y,
      isNear = up > -3 && up < height + 4 && Math.hypot(bx + x - px, bz + z - pz) < depth + 9;
    return isNear ? end : ends(x, z, end, isTop);
  };
}

// A stone's corners and faces, laid as it lies, onto the end of `out`.
function layStone(out, stone, [x, y, z, size, qx, qy, qz, qw], own) {
  const turn = (from, k, scale, [ax, ay, az], into) => {
    const [vx, vy, vz] = [from[k], from[k + 1], from[k + 2]],
      tx = 2 * (qy * vz - qz * vy),
      ty = 2 * (qz * vx - qx * vz),
      tz = 2 * (qx * vy - qy * vx);
    into.push(ax + scale * (vx + qw * tx + qy * tz - qz * ty));
    into.push(ay + scale * (vy + qw * ty + qz * tx - qx * tz), az + scale * (vz + qw * tz + qx * ty - qy * tx));
  };
  for (let k = 0; k < stone.position.length; k += 3) {
    turn(stone.position, k, size, [x, y, z], out.position);
    turn(stone.normal, k, 127, [0, 0, 0], out.normal);
    out.normal.push(0);
    out.rock.push(128, 0, own, STONE_FACE);
  }
}

// How much stone lies on a column's end: heaps at the foot of what it fell from, a scatter on the floors, nothing on a bare end by a drop. Returns null
// for none. `bench`: how far it is on the crown's bench, 0 to 1; `over`: how high the rock stands over it, metres; `level`: how level it lies.
function heapOn(place, size, bench, over, level, random) {
  if (bench > 0.5) return random() < 0.55 ? { ...place, most: 0.5, count: 1 + Math.floor(7 * random() ** 2) } : null;
  if (over > 2.5 && random() < 0.92) {
    // most of it where the wall is high, a heap over several columns' ends, a house of a block now and then
    const heap = over > 4.5 && level > 0.2 && random() < 0.6,
      house = heap && level > 0.3 && random() < 0.12,
      most = house ? 7.5 : Math.min(3.4, 0.7 + over * 0.17),
      count = (heap ? 24 : 5) + Math.floor((heap ? 36 : 10) * random());
    return { ...place, reach: heap ? 4.5 : place.reach, rise: heap ? 3.5 : 1.5, most, count };
  }
  return level > 0.4 && random() < 0.8 ? { ...place, most: 1.1 + random(), count: 2 + Math.floor(8 * random() ** 2) } : null;
}

/**
 * Tells how the rock is made. Its outline is worked out once, when it is first needed.
 *
 * @param {object} told What TORN_ROCK has, and:
 * @param {object} [told.shape] Its outline, as `createTornRockShape` takes it; TORN_ROCK's where none is told.
 * @param {{ at: number[], lean: number[], across: number }[]} [told.blocks] The blocks of columns: where each has its middle, how its columns lean (metres
 *   sideways for a metre up, east and south) and how far apart they stand. The first is the crown with its bench: upright, and finer, as it is walked on.
 *   TORN_ROCK's where none are told.
 * @param {object} world
 * @param {{ fbm: Function, ridged: Function, vnoise: Function }} world.noise `createNoise`'s own.
 * @param {number} world.seed
 * @param {(i: number, j: number, salt: number) => number} [world.hash] The world's seeded hash.
 * @returns {{ block: (n: number) => object, whole: (parts?: object[]) => object }} `block` lays the n'th block and asks nothing of the others; `whole`
 *   joins them (laid there, if none are given): `position`, `normal`, `color` and `face` of its corners, the keep-out's `field`, the `grit` and the kinds
 *   of `stones` it is made of, the `hollows`, the `perches` (x, y, z and the way out, four numbers each) and the `gate`.
 */
export function createTornRock(told, { noise, seed, hash = createHash() }) {
  const rock = { ...TORN_ROCK, ...told },
    { blocks, reach, overlap } = rock,
    middles = blocks.map(block => block.at),
    stoneRandom = mulberry32(seed + 899),
    STONES = Array.from({ length: rock.stones }, (_, i) => brokenRock(stoneRandom, { flat: lerp(0.5, 0.85, i / (rock.stones - 1)) })),
    stoodOn = (x, z, room) => rock.standing.some(([atX, atZ, round]) => Math.hypot(x - atX, z - atZ) < round + room);
  let outlined = null;
  const outline = () => (outlined ??= createTornRockShape(rock.shape, { noise, seed: seed + 868 }));

  // Whether a point belongs to the n'th block, the one whose middle is nearest: distances warped, so that no seam runs straight.
  function isOf(n, x, y, z) {
    const [bx, by, bz] = middles[n],
      own = Math.hypot(x - bx, y - by, z - bz) + 3 * Math.sin(x * 0.09 + y * 0.05) * Math.sin(z * 0.08 - y * 0.04 + n);
    for (let i = 0; i < middles.length; i++) {
      const m = middles[i];
      if (i !== n && Math.hypot(x - m[0], y - m[1], z - m[2]) < own - overlap * 2) return false;
    }
    return true;
  }
  // The ends of the crown's columns: even where people stand, uneven off the bench.
  const crownEnds =
    ([bx, , bz]) =>
    (x, z, y, isTop) => {
      const uneven = stoodOn(bx + x, bz + z, 1.5) ? 0.12 : lerp(2.6, 0.34, outline().bench(bx + x, bz + z)),
        own = hash(Math.round(x * 32), Math.round(z * 32), 873) - 0.5;
      return isTop ? y + own * uneven : y;
    };
  function block(n) {
    const { at, lean, across } = blocks[n],
      [bx, by, bz] = at,
      [lx, lz] = lean,
      { bench, gate, within } = outline(),
      fine = Math.hypot(lx, lz, 1),
      isCrown = n === 0;
    return columnRock({
      area: { x0: -reach, x1: reach, z0: -reach, z1: reach },
      y0: -reach,
      y1: reach,
      spacing: isCrown ? (x, z) => lerp(across * 2.1, across, bench(bx + x, bz + z)) : across * 1.25,
      drum: 9,
      // the columns' frame: upright at the block's middle, sheared to its lean, bowed a little as they cooled
      place: (x, y, z, out) => {
        const bow = (y * y) / 900;
        out[0] = bx + x + (lx * y) / fine + lx * bow;
        out[1] = by + y / fine;
        out[2] = bz + z + (lz * y) / fine + lz * bow;
      },
      within: (x, y, z) => isOf(n, x, y, z) && within(x, y, z),
      ends: isCrown ? crownEnds(at) : trueByGate(at, gate, jointedEnds({ ledge: 7, bundle: 13, uneven: 1, seed: n })),
      least: isCrown ? 2.5 : 5,
      gap: 3.5,
      random: mulberry32(seed + 880 + n),
    });
  }

  // Where birds sit: columns' ends that stand free to the air, in no order.
  function perchesOn(caps, distance) {
    const random = mulberry32(seed + 903),
      { axisAt, bench } = outline(),
      found = [],
      axis = [0, 0];
    for (let i = 0; i < caps.length; i += CAP_NUMBERS) {
      const [x, y, z, size] = caps.subarray(i, i + 4);
      axisAt(y, axis);
      const a = Math.atan2(z - axis[1], x - axis[0]),
        [ax, az] = [Math.cos(a), Math.sin(a)];
      if (y < rock.roostFrom || size < 1.1 || bench(x, z) > 0.1 || distance(x + 5 * ax, y + 1.5, z + 5 * az) < 2.5) continue;
      found.push([random(), x + 0.22 * size * ax, y, z + 0.22 * size * az, a + (random() - 0.5) * 1.2]);
    }
    found.sort((p, q) => p[0] - q[0]);
    return Float32Array.from(found.slice(0, rock.perches).flatMap(p => p.slice(1)));
  }

  // Its loose stone: the large ones as part of the rock (`rounds`, as the keep-out has them: x, y, z, radius), the small ones listed by their kind.
  function layStones({ position, rock: faces, caps }) {
    const random = mulberry32(seed + 900),
      floors = createTriangleHeightField({ cell: 4 }),
      { bench } = outline(),
      ends = [],
      places = [];
    for (let i = 0; i < faces.length; i += 12) if (faces[i + 3] === 255) for (let k = 0; k < 9; k++) ends.push(position[(i / 12) * 9 + k]);
    floors.add(ends);
    for (let i = 0; i < caps.length; i += CAP_NUMBERS) {
      const [x, y, z, size, over, level] = caps.subarray(i, i + CAP_NUMBERS),
        place = heapOn({ x, y, z, reach: size * 0.8 }, size, bench(x, z) * (y > blocks[0].at[1] - 9), over, level, random);
      if (place) places.push(place);
    }
    const laid = restStones({ places, groundAt: floors.at, kinds: rock.stones, least: 0.2, random }),
      out = { position: [], normal: [], rock: [] },
      rounds = [],
      grit = laid.map((list, kind) => {
        const small = [];
        for (let i = 0; i < list.length; i += STONE_NUMBERS) {
          const stone = list.subarray(i, i + 8),
            [x, y, z, size] = stone;
          if (y > blocks[0].at[1] - 14 && stoodOn(x, z, size)) continue;
          if (size < rock.boulder) small.push(...stone);
          else {
            rounds.push(x, y, z, ROUND * size);
            layStone(out, STONES[kind], stone, Math.floor(256 * random()));
          }
        }
        return Float32Array.from(small);
      });
    return {
      boulders: { position: Float32Array.from(out.position), normal: Int8Array.from(out.normal), rock: Uint8Array.from(out.rock) },
      rounds,
      grit,
    };
  }

  function whole(parts = blocks.map((_, n) => block(n))) {
    const { hollows, gate } = outline(),
      // one skin of them all, and how far any point lies from it
      field = bakeSolidField({ position: joined(Float32Array, parts.map(part => part.position)), cell: rock.cell }), // prettier-ignore
      { distance } = createSolidField(field),
      body = joinRocks(parts, distance),
      { boulders, rounds, grit } = layStones(body),
      position = joined(Float32Array, [body.position, boulders.position]),
      normal = joined(Int8Array, [body.normal, boulders.normal]),
      face = joined(Uint8Array, [body.rock, boulders.rock]);
    addRounds(field, rounds);
    const color = rockColors(rock, outline(), noise, { position, normal, face }, distance);
    return { position, normal, face, color, field, grit, stones: STONES, hollows, perches: perchesOn(body.caps, distance), gate };
  }
  return { block, whole };
}

// How open the sky lies over a face, 0 to 1.
function openAt(distance, x, y, z, nx, ny, nz) {
  let open = 1;
  for (const h of DEPTHS)
    open *= 0.42 + 0.58 * clamp((1.1 * distance(x + nx * h * 0.8, y + ny * h * 0.8 + h * 0.3, z + nz * h * 0.8)) / h, 0, 1);
  return open;
}

// Its colours, and in their fourth number the light that reaches into its hollows. Returns four 16-bit shares a corner.
function rockColors(rock, shape, { fbm, vnoise }, { position, normal, face }, distance) {
  const corners = position.length / 3,
    color = new Uint16Array(corners * 4),
    { rusts, earthy } = rock;
  for (let i = 0; i < corners; i++) {
    const [x, y, z] = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]],
      ny = normal[i * 4 + 1] / 127,
      open = openAt(distance, x, y, z, normal[i * 4] / 127, ny, normal[i * 4 + 2] / 127),
      own = face[i * 4 + 2] / 255,
      kind = face[i * 4 + 3],
      up = kind === 255 || (kind === STONE_FACE && ny > 0.4) ? 1 : 0,
      // iron in the rock rusts where the weather gets at it, more on some columns than on others
      rust = sstep(0.5, 0.85, fbm(x / 26 + 0.3, z / 29 - y / 60, 3, 830)) * (0.4 + 0.6 * own) * sstep(rusts[0], rusts[1], y),
      // the soil that came up with the root still clings under it
      clings = y > earthy[0] ? 0 : sstep(earthy[0], earthy[1], y) * sstep(0.4, 0.55, fbm(x / 13 + 5, z / 13 + y / 17, 3, 834)),
      earth = clings * (ny < 0.35 ? 1 : 0.5),
      // birds' droppings run down from their roosts
      roost = ny > -0.2 ? shape.under(x, y, z) : 0,
      white = roost && roost * sstep(0.35, 0.75, vnoise(x * 1.7 + z * 1.3, y * 0.16, 836)),
      // where a cliff has gone the rock is fresh and grey, not yet weathered; what struck it there streaks it with soot and rock run to glass
      sheared = shape.sheared(x, y, z),
      scorched = sheared && sheared * sstep(0.5, 0.7, fbm((x - z) / 21 + 9, y / 46, 3, 838)),
      dust = up * (1 - open) * 0.5,
      shade = (0.8 + 0.42 * own) * (0.35 + 0.65 * open),
      fresh = rock.fresh * sheared * (1 - scorched);
    for (let k = 0; k < 3; k++) {
      let tone = rock.rock[k] + rock.rust[k] * rust + rock.dust[k] * dust;
      tone = lerp(tone + fresh, rock.soot[k], scorched * 0.7);
      tone = lerp(lerp(tone, rock.earth[k], earth * 0.85), rock.droppings[k], white * 0.6);
      color[i * 4 + k] = Math.min(65535, tone * shade * 65535);
    }
    color[i * 4 + 3] = Math.round(open * 65535);
  }
  return color;
}
