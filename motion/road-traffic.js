import { spacedCurve } from '../math/curve.js';
import { along, wayThrough } from '../math/ways.js';

/**
 * Convoys on a road, in metres and seconds: the stretch at each end of a road a convoy keeps clear of (a gate and its walkway, a
 * town's edge: it turns back there); the most a road's surface may rise from one sample to the next (a deck that rises more
 * stands over it, and is passed under) and the longest such deck (a steeper rise that goes on is the land, and is climbed); the distance from the viewer within which a convoy's beasts and vehicles are drawn, and
 * within which they are first made; how fast a convoy gains and loses its pace; how far it keeps behind the one ahead of it, and
 * how much faster it closes for each metre beyond that; how long it rests at a road's end; where a wagon's two oxen walk and
 * the ox in a cart's shafts; the height of a rider's seat; and the `home` that keeps a crowd figure from being drawn (a rider
 * before there is a horse to sit).
 */
export const ROAD_TRAFFIC = Object.freeze({
  trim: 45,
  stepRise: 0.6,
  deckSpan: 60,
  sample: 1.5,
  drawn: 650,
  raise: 1100,
  getGoing: 0.25,
  keepBack: 10,
  closing: 0.15,
  rest: [50, 140],
  team: { ahead: 3.5, apart: 0.62 },
  shafts: 2.95,
  saddle: 1.2,
  unseen: -1,
});

/**
 * Convoys that go along a road at their pace: the road as they follow it, where a member stands on it, how a convoy keeps back
 * from the one ahead, and how it goes on, rests at the end and turns back. Each convoy is a plain record
 * `{ road, pace, s, dir, v, rest, rank, travel, near, front, back }`: its mark `s` in metres along the road, its direction `dir`
 * (+1 or -1), its speed `v` in metres a second, the seconds `rest` it has yet to rest at the road's end, its place `rank` among
 * the day's travellers (0..1, first out in the morning to last), the metres `travel` it has gone (which turn its wheels), whether
 * it is `near` enough to be seen, and `front` and `back` its reach in metres from its mark to its head and to its tail.
 *
 * @param {object} [options]
 * @param {number} [options.trim=ROAD_TRAFFIC.trim] - Metres at each end of a road a convoy keeps clear of.
 * @param {number} [options.stepRise=ROAD_TRAFFIC.stepRise] - Metres: the most a road's surface rises from one sample to the next.
 * @param {number} [options.deckSpan=ROAD_TRAFFIC.deckSpan] - Metres: the longest level deck over a road that it passes under.
 * @param {number} [options.sample=ROAD_TRAFFIC.sample] - Metres between a road's samples.
 * @param {number} [options.getGoing=ROAD_TRAFFIC.getGoing] - The share of its pace a convoy gains a second, and loses stopping.
 * @param {number} [options.keepBack=ROAD_TRAFFIC.keepBack] - Metres a convoy keeps behind the one ahead of it going its way.
 * @param {number} [options.closing=ROAD_TRAFFIC.closing] - Metres a second faster than the one ahead, for each metre of the gap
 *   beyond `keepBack`.
 * @param {number[]} [options.rest=ROAD_TRAFFIC.rest] - The least and the most seconds a convoy rests at the end of its road
 *   before it turns back.
 * @returns {{ road: Function, setOut: Function, traveller: Function, placeOn: Function, keepingBack: Function, goOn: Function }}
 */
export function createRoadTraffic({
  trim = ROAD_TRAFFIC.trim,
  stepRise = ROAD_TRAFFIC.stepRise,
  deckSpan = ROAD_TRAFFIC.deckSpan,
  sample = ROAD_TRAFFIC.sample,
  getGoing = ROAD_TRAFFIC.getGoing,
  keepBack = ROAD_TRAFFIC.keepBack,
  closing = ROAD_TRAFFIC.closing,
  rest = ROAD_TRAFFIC.rest,
} = {}) {
  const at = { x: 0, z: 0, dx: 0, dz: 0, i: 0, t: 0 },
    place = { x: 0, y: 0, z: 0, yaw: 0 }; // scratch: read `place` before the next call

  /**
   * A road as convoys follow it: its middle sampled every `sample` metres, and its surface's height at each sample. The height
   * follows the ground and decks laid along the road (a bridge), but not a deck standing over it (a gate's walkway): a step up
   * too steep for any road, onto a level top that comes back down within `deckSpan`, is passed under. A steep rise that goes on
   * is the land itself (a road up a hillside) and is climbed, so beasts and carts keep to the ground their walkers and riders
   * go over.
   *
   * @param {number[][]} pts - The road's line as `[x, z]` points, metres.
   * @param {(x: number, z: number) => number} ground - The ground's height at a place, metres.
   * @returns {{ way: object, y: Float32Array }} The way (`ways.js`: its points, the metres gone at each, its length) and the
   *   surface's height at each of its points.
   */
  function road(pts, ground) {
    const fine = spacedCurve(pts, sample),
      way = wayThrough(fine),
      n = fine.length,
      h = new Float32Array(n),
      y = new Float32Array(n);
    for (let i = 0; i < n; i++) h[i] = ground(fine[i][0], fine[i][1]);
    for (let i = 0; i < n; i++) {
      const end = i && h[i] - y[i - 1] > stepRise ? deckEnd(h, i, y[i - 1]) : 0;
      if (end) {
        y.fill(y[i - 1], i, end); // under the deck, at the road's own height
        i = end - 1;
      } else y[i] = h[i];
    }
    return { way, y };
  }

  // Where a step up at sample `from`, off a road at height `level`, is a deck standing over it: its top level (within
  // `stepRise` of the step's height) and back down to the road within `deckSpan`. Returns the first sample past the deck, or
  // 0 if the ground there is the land rising (or the road ends under it).
  function deckEnd(h, from, level) {
    const top = h[from],
      last = Math.min(h.length - 1, from + Math.ceil(deckSpan / sample));
    for (let j = from + 1; j <= last; j++) {
      if (h[j] - level <= stepRise) return j;
      if (Math.abs(h[j] - top) > stepRise) return 0;
    }
    return 0;
  }

  /**
   * A convoy set out on its road: its mark spread along it (the `order`th of `count` convoys on the road, each a share of the
   * way, set back from either end by `trim`), its direction, and its place among the day's travellers.
   *
   * @param {object} road - {@link createRoadTraffic}'s `road`.
   * @param {number} pace - Its pace in metres a second.
   * @param {object} where
   * @param {number} where.order - Which of the road's convoys this is, from 0.
   * @param {number} where.count - How many convoys the road has.
   * @param {Function} where.random - A repeatable stream, drawn from four times.
   * @returns {object} The convoy's record (`front` and `back` are the caller's to set from its members).
   */
  function setOut(road, pace, { order, count, random }) {
    const span = road.way.length - 2 * trim;
    return {
      road,
      pace,
      s: trim + ((order + 0.2 + random() * 0.6) / count) * span,
      dir: random() < 0.5 ? 1 : -1,
      v: 0,
      rest: 0, // seconds it has yet to rest at the road's end
      rank: random(), // its place among the day's travellers, first out in the morning to last
      travel: random() * 100, // metres gone, which turn its wheels and set its beasts' strides
      near: false,
      front: 0,
      back: 0,
    };
  }

  /**
   * One of a convoy's people, walking or riding, as a crowd's figure it becomes: moved by its convoy, never a stander whose
   * ground is looked up once. A rider is lifted to the saddle and kept from being drawn until there is a horse to sit (`home`).
   *
   * @param {'walker' | 'rider'} kind - What the traveller is.
   * @param {number} pace - The convoy's pace in metres a second, which the walker keeps.
   * @param {Function} random - A repeatable stream, drawn from twice.
   * @returns {object} The figure's initial record, for a crowd kit (`crowd-figure.js`).
   */
  function traveller(kind, pace, random) {
    const rider = kind === 'rider';
    return {
      ax: 0,
      az: 0,
      bx: 0,
      bz: 0,
      sp: 1e-6, // not a stander whose ground is looked up once: these are moved
      ph: random() * 100,
      s: 0.93 + random() * 0.12,
      walkSpeed: pace,
      steady: true,
      speed: 0,
      travel: 0,
      mounted: rider,
      lift: rider ? ROAD_TRAFFIC.saddle : 0,
      role: rider ? 'ride' : undefined,
      home: rider ? ROAD_TRAFFIC.unseen : undefined,
    };
  }

  /**
   * Where a convoy's member stands: `ahead` metres before its mark and `side` metres right of the road's middle.
   *
   * @param {object} c - The convoy.
   * @param {number} ahead - Metres before the convoy's mark (negative: behind it).
   * @param {number} side - Metres right of the road's middle.
   * @returns {{ x: number, y: number, z: number, yaw: number }} The member's place on the road's surface and the way it faces;
   *   a shared scratch, to be read before the next call.
   */
  function placeOn(c, ahead, side) {
    const { way, y } = c.road,
      p = along(way, c.s + ahead * c.dir, at),
      l = Math.hypot(p.dx, p.dz) || 1,
      fx = (p.dx / l) * c.dir,
      fz = (p.dz / l) * c.dir;
    place.x = p.x - fz * side;
    place.z = p.z + fx * side;
    place.y = y[p.i] + (y[Math.min(p.i + 1, y.length - 1)] - y[p.i]) * p.t;
    place.yaw = Math.atan2(fx, fz);
    return place;
  }

  /**
   * How fast a convoy may go so as not to run into the one ahead of it on its road going its way.
   *
   * @param {object} c - The convoy.
   * @param {object[]} convoys - Every convoy, to find the one ahead.
   * @returns {number} Metres a second (Infinity if none is near).
   */
  function keepingBack(c, convoys) {
    let most = Infinity;
    for (let i = 0; i < convoys.length; i++) {
      const o = convoys[i];
      if (o === c || o.road !== c.road || o.dir !== c.dir) continue;
      const gap = (o.s + o.back * o.dir - (c.s + c.front * c.dir)) * c.dir;
      if (gap > -1 && gap < 60) most = Math.min(most, Math.max(0, o.v + (gap - keepBack) * closing));
    }
    return most;
  }

  /**
   * Moves a convoy on along its road at its pace while the hour has it travelling, easing into its pace and out of it, resting
   * at a road's end before it turns back (only where nobody sees it do so, the whole convoy at once).
   *
   * @param {object} c - The convoy.
   * @param {number} dt - The seconds gone by.
   * @param {object[]} convoys - Every convoy, for {@link createRoadTraffic}'s `keepingBack`.
   * @param {boolean} travelling - Whether the hour has this convoy on the road.
   */
  function goOn(c, dt, convoys, travelling) {
    const end = c.dir > 0 ? c.road.way.length - trim : trim,
      left = (end - c.s) * c.dir;
    if (left <= 0 && c.rest <= 0) c.rest = rest[0] + (rest[1] - rest[0]) * c.rank;
    if (c.rest > 0) {
      c.rest -= dt;
      // it turns back only where nobody sees it do so, the whole convoy at once
      if (c.rest <= 0 && c.near) c.rest = 1;
      else if (c.rest <= 0) c.dir = -c.dir;
    }
    const goal = travelling && c.rest <= 0 ? Math.min(c.pace * Math.min(1, 0.3 + Math.max(0, left) / 6), keepingBack(c, convoys)) : 0;
    c.v += Math.max(-getGoing * c.pace * dt, Math.min(getGoing * c.pace * dt, goal - c.v));
    c.s += c.v * dt * c.dir;
    c.travel += c.v * dt;
  }

  return { road, setOut, traveller, placeOn, keepingBack, goOn };
}
