/**
 * Where the beasts of a herd stand, at any number from a handful to thousands: arithmetic only (worker-safe, no Three.js).
 *
 * A herd is no field of rows. It is made of bands, a few beasts to a dozen and a half that keep together, each grown one by one from
 * a beast beside another it knows; within a band some stand flank to flank and some keep their distance; between bands lie lanes and
 * open ground; a few beasts stand off by themselves; the young stand at their mothers' sides. Each body is as long and as broad as it
 * is, however it is turned, and no two are in one place.
 *
 * ```js
 * const herd = layHerd({ count: 200, random: mulberry32(4), draw: at => Object.assign(at, { x: 0, z: 0 }) });
 * ```
 *
 * @level place
 * @need a herd of any number spread over the plain as beasts stand, in bands and pairs
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';

/** What a herd is laid out with when a caller gives nothing else: a horse's measures, in metres and radians. */
export const HERD_LAYOUT_DEFAULTS = Object.freeze({
  body: Object.freeze([1, 0.36]), // half the length of a grown beast's spine, and half its breadth
  youngBody: Object.freeze([0.6, 0.24]),
  band: Object.freeze([3, 15]), // the fewest and the most grown beasts that keep together
  alone: 0.16, // of the bands, how many are one or two beasts that stand off from the rest
  room: Object.freeze([0.45, 2.4]), // from flank to flank within a band: the closest friends, and the shyest
  lane: Object.freeze([1.4, 7]), // between one band and the next
  open: 0.3, // of the ground, about how much is left open between the bands, in glades and long gaps
  glade: 17, // metres from one such glade to the next
  turn: 0.3, // how far a beast stands turned from the way its herd faces, at most
  youngTurn: 0.9,
  young: 0, // of the grown beasts that may have young, how many have one at their side
  leads: 0, // of a band's grown beasts, how many have never any young: its first
});

const FRIENDS = 5, // a band's newcomer stands by one of the last so many that joined it, which draws the band out along a way of its own
  TRIES = 9, // places a newcomer looks at before the band goes without it
  SEEDS = 40, // places a band looks at before the ground is taken to be full
  FULL = 30; // bands in a row that found none

/**
 * A number between two, drawn.
 *
 * @param {number[]} range The least and the most.
 * @param {number} share The draw, 0 to 1.
 * @returns {number}
 */
export const drawn = ([least, most], share) => least + (most - least) * share;

/**
 * How a body lies on the ground, for `spineGap`.
 *
 * @param {number} yaw Its heading, radians, 0 toward +z.
 * @param {number} half Half its spine's length, metres.
 * @returns {{ sin: number, cos: number, half: number }}
 */
export const spineOf = (yaw, half) => ({ sin: Math.sin(yaw), cos: Math.cos(yaw), half });

/**
 * How far apart the spines of two bodies are, each a straight line on the ground about its middle; 0 where they cross.
 *
 * @param {number} dx From the first's middle to the second's, metres.
 * @param {number} dz
 * @param {{ sin: number, cos: number, half: number }} first How the first lies (`spineOf`).
 * @param {{ sin: number, cos: number, half: number }} second
 * @returns {number} Metres.
 */
export function spineGap(dx, dz, first, second) {
  // each one's middle seen by the other, along its spine and across it
  const along = dx * first.sin + dz * first.cos,
    across = dx * first.cos - dz * first.sin,
    alike = first.sin * second.sin + first.cos * second.cos, // how far the two lie the same way,
    over = second.sin * first.cos - second.cos * first.sin; // and across one another
  if (Math.abs(over) > 1e-6) {
    const onSecond = -across / over,
      onFirst = along + onSecond * alike;
    if (Math.abs(onSecond) <= second.half && Math.abs(onFirst) <= first.half) return 0;
  }
  let best = Infinity;
  for (let end = -1; end <= 1; end += 2) {
    // an end of the second against the first, then an end of the first against the second
    let lengthwise = along + end * second.half * alike,
      crosswise = across + end * second.half * over,
      past = Math.max(0, Math.abs(lengthwise) - first.half);
    best = Math.min(best, past * past + crosswise * crosswise);
    const ex = end * first.half * first.sin - dx,
      ez = end * first.half * first.cos - dz;
    lengthwise = ex * second.sin + ez * second.cos;
    crosswise = ex * second.cos - ez * second.sin;
    past = Math.max(0, Math.abs(lengthwise) - second.half);
    best = Math.min(best, past * past + crosswise * crosswise);
  }
  return Math.sqrt(best);
}

/**
 * Lays out a herd.
 * @param {object} options What is not given is as in `HERD_LAYOUT_DEFAULTS`.
 * @param {() => number} options.random A repeatable stream in [0, 1).
 * @param {number} options.count Grown beasts wanted; fewer where the ground is full.
 * @param {(random: () => number, out: { x: number, z: number }) => void} options.draw Draws a place where a band may begin: how often it
 *   draws one part of the ground rather than another is how thick the herd stands there.
 * @param {(x: number, z: number) => boolean} [options.inside] Whether a beast may stand at a place; everywhere when not given.
 * @param {(x: number, z: number) => number} [options.heading] Which way the herd faces there, radians, 0 toward +z.
 * @param {number[]} [options.body] Half a grown beast's spine and half its breadth, metres; and `youngBody`, the young's.
 * @param {number[]} [options.band] The fewest and the most grown beasts that keep together, and `alone`, the share of bands of one or two.
 * @param {number[]} [options.room] Metres from flank to flank within a band, and `lane`, from one band to the next: the least and the most.
 * @param {number} [options.open] Of the ground, about how much is left open, in glades some `glade` metres apart.
 * @param {number} [options.turn] How far a beast stands turned from `heading`, at most, radians; and `youngTurn`, the young.
 * @param {number} [options.young] Of the grown, how many have young at their side; `leads`: the share of each band, its first, that have none.
 * @returns {{ count: number, grown: number, x: Float32Array, z: Float32Array, turn: Float32Array, band: Int32Array, place: Int32Array,
 *   leads: Uint8Array, mother: Int32Array, side: Float32Array, back: Float32Array }} The grown beasts, then the young: where each stands and how far it is turned from the
 *   herd's way there; its band and how many joined that before it; whether it is one of its band's leads; and of the young, its mother (else
 *   -1) and how far it stands to her left (+) and behind her, against the way the herd faces where she stands.
 */
export function layHerd(options) {
  const wants = { ...HERD_LAYOUT_DEFAULTS, ...options },
    { random, count, draw, inside = () => true, heading = () => 0 } = wants,
    [half, wide] = wants.body,
    [youngHalf, youngWide] = wants.youngBody,
    cell = 2 * (half + wide) + wants.lane[1],
    cells = new Map(),
    // every body so far, young and grown as they came: place, the herd's way there and its own as sine and cosine, half length and breadth, band, room
    bodies = [],
    lanes = [],
    spot = { x: 0, z: 0 };

  const keyOf = (ix, iz) => ix * 73856093 + iz * 19349663;
  function keep(beast) {
    const key = keyOf(Math.floor(beast.x / cell), Math.floor(beast.z / cell)),
      list = cells.get(key);
    if (list) list.push(beast);
    else cells.set(key, [beast]);
    bodies.push(beast);
    return beast;
  }
  const bodyAt = (x, z, turn, young, band, room) => {
    const way = heading(x, z);
    return {
      ...{ x, z, way, turn, band, room },
      half: young ? youngHalf : half,
      wide: young ? youngWide : wide,
      went: spineOf(way, young ? youngHalf : half), // as it lies while the herd goes, and as it stands
      stood: spineOf(way + turn, young ? youngHalf : half),
      ...{ mother: null, side: 0, back: 0, index: 0, rank: 0, lead: false, young },
    };
  };
  // Ground the herd leaves open: where a slow noise lies low
  const { fbm } = createNoise(Math.floor(random() * 65536)),
    bare = 0.27 + 0.47 * wants.open, // the height below which so much of that noise lies
    open = (x, z) => wants.open > 0 && fbm(x / wants.glade, z / wants.glade, 2, 1) < bare;
  // Whether a body has the room it wants from all but `but`, as it stands and with all of them turned the herd's way, as they are when they go
  function fits(body, but = null) {
    if (!inside(body.x, body.z)) return false;
    const ix = Math.floor(body.x / cell),
      iz = Math.floor(body.z / cell);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const list = cells.get(keyOf(ix + i, iz + j));
        if (!list) continue;
        for (const other of list) {
          if (other === but) continue;
          const dx = other.x - body.x,
            dz = other.z - body.z,
            own = other.band === body.band ? Math.min(other.room, body.room) : (lanes[other.band] + lanes[body.band]) / 2,
            touch = other.wide + body.wide,
            most = own + touch + other.half + body.half;
          if (dx * dx + dz * dz > most * most) continue;
          if (spineGap(dx, dz, body.went, other.went) < own + touch) return false;
          if (spineGap(dx, dz, body.stood, other.stood) < Math.min(own, wants.room[0]) + touch) return false;
        }
      }
    return true;
  }
  // The young one of a beast that has just been given its place, at one side of her or the other
  function giveYoung(mother) {
    const first = random() < 0.5 ? -1 : 1;
    for (let k = 0; k < 4; k++) {
      const side = (k % 2 ? -first : first) * (wide + youngWide + 0.18 + 0.75 * random()),
        back = lerp(-0.25, 1.15, random()) * half,
        x = mother.x + mother.went.cos * side - mother.went.sin * back,
        z = mother.z - mother.went.sin * side - mother.went.cos * back,
        young = bodyAt(x, z, 0, true, mother.band, mother.room);
      // it goes as she goes
      young.went = { ...mother.went, half: youngHalf };
      young.turn = (random() + random() - 1) * wants.youngTurn;
      young.stood = spineOf(mother.way + young.turn, youngHalf);
      if (!fits(young, mother) || spineGap(x - mother.x, z - mother.z, mother.stood, young.stood) < wide + youngWide) continue;
      young.mother = mother;
      young.side = side;
      young.back = back;
      return keep(young);
    }
    return null;
  }

  let grown = 0,
    failed = 0;
  while (grown < count && failed < FULL) {
    const band = lanes.length,
      strays = random() < wants.alone,
      size = Math.min(count - grown, strays ? 1 + Math.floor(random() * 2) : Math.round(drawn(wants.band, random() ** 1.3))),
      leads = Math.max(wants.leads > 0 ? 1 : 0, Math.round(size * wants.leads)),
      members = [],
      newTurn = () => (random() + random() - 1) * wants.turn,
      newRoom = () => drawn(wants.room, random() ** 1.8),
      join = beast => {
        beast.rank = members.length;
        beast.lead = beast.rank < leads && (size > 2 || random() < 0.5);
        beast.index = grown++;
        members.push(keep(beast));
        if (!beast.lead && wants.young && random() < wants.young) giveYoung(beast);
      };
    lanes.push(drawn(wants.lane, strays ? 0.35 + 0.65 * random() : random() ** 1.6));
    let begun = false;
    for (let k = 0; k < SEEDS && !begun; k++) {
      draw(random, spot);
      if (open(spot.x, spot.z) && !(strays && random() < 0.5)) continue;
      const b = bodyAt(spot.x, spot.z, newTurn(), false, band, newRoom());
      if ((begun = fits(b))) join(b);
    }
    if (!begun) {
      failed++;
      continue;
    }
    failed = 0;
    for (let n = 1; n < size; n++)
      for (let k = 0; k < TRIES; k++) {
        const by = members[Math.max(0, members.length - 1 - Math.floor(random() * FRIENDS))],
          room = newRoom(),
          a = random() * TAU,
          // as far as two bodies lying so are apart, one end to the other or flank to flank, and the room it wants
          far = 2 * wide + 2 * half * Math.abs(Math.cos(a - by.way)) + room * (1 + 0.5 * random()),
          b = bodyAt(by.x + Math.sin(a) * far, by.z + Math.cos(a) * far, newTurn(), false, band, room);
        if ((open(b.x, b.z) && random() < 0.85) || !fits(b)) continue;
        join(b);
        break;
      }
  }

  const all = bodies.length,
    out = {
      count: all,
      grown,
      x: new Float32Array(all),
      z: new Float32Array(all),
      turn: new Float32Array(all),
      band: new Int32Array(all),
      place: new Int32Array(all),
      leads: new Uint8Array(all),
      mother: new Int32Array(all).fill(-1),
      side: new Float32Array(all),
      back: new Float32Array(all),
    };
  let next = grown;
  for (const body of bodies) {
    const i = body.young ? next++ : body.index;
    out.x[i] = body.x;
    out.z[i] = body.z;
    out.turn[i] = body.turn;
    out.band[i] = body.band;
    out.place[i] = body.rank;
    out.leads[i] = body.lead ? 1 : 0;
    if (!body.young) continue;
    out.mother[i] = body.mother.index;
    out.side[i] = body.side;
    out.back[i] = body.back;
  }
  return out;
}
