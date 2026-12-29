/**
 * A town's temple precinct, set in a town frame: a domed hall on a dais of broad, shallow steps facing a square, and a cluster
 * of domed halls with slender spires on a stepped rise. The halls and spires go through the caller's town-house placer, so a
 * world keeps its own houses and colours; the dais and the rise are stone blocks among the town's far parts (`K.town`, drawn
 * near and far as the houses' parts are), with a walkable deck on every step.
 *
 * ```js
 * const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
 *   town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
 * const halls = [];
 * const { steppedHall } = createTownTemple({
 *   ...{ placeHouse: (kit, random, u, v, spec) => halls.push({ u, v, ...spec }), pick: pickR }, // a town's own is `createTownHouses`'s
 *   palette: { fired: [0xb08050, 0xa07048], domes: [0x5080a0, 0x40a090] },
 * });
 * const { door } = steppedHall(Object.assign(town, { town: { add: kind => [kind, 0] } }), mulberry32(4), { u: 0, v: 60 });
 * ```
 *
 * @level place
 * @need a domed temple on broad steps, or a cluster of domes and spires
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { doorAlong, middleDoor } from './house-kit-courtyard.js';
import { C as defaultColor } from '../builder/primitives.js';

/** A broad, shallow step: its rise and tread in metres. */
const STEP = { rise: 0.45, tread: 1.8 };
/** Metres a dais's blocks reach below the lowest ground under them. */
const SINK = 0.6;
/** The spire a precinct raises by default: a slender square tower under a small dome. */
const SPIRE = { w: 4.6, d: 4.6, n: 7, dome: 1.7 };
/** Share of a hall's narrower side its dome spans, and its drum's height in metres. */
const DOME_SHARE = 0.33,
  DOME_DRUM = 1.6;

/**
 * The way a building turned by `turn` from a town frame's front (−v) faces, and the way across it, in the frame's (u, v).
 * @param {number} turn - Radians turned from facing −v.
 * @returns {{ front: [number, number], across: [number, number] }} Unit vectors.
 */
export function templeFacing(turn) {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return { front: [s, -c], across: [c, s] };
}

/**
 * Binds the temple builders to a world's house placer and palette. Each builder takes the town kit `K` (`K.f` its frame with
 * `world(u, v)` and `yaw`, `K.Y(u, v)` its ground, `K.town.add(...)` its far parts and `K.sp.decks` its walkable decks) and,
 * for those placing houses, a seeded random generator `R`; the draws come in a fixed order, so a precinct is the same on every
 * build.
 * @param {object} options - World bindings.
 * @param {(K: object, R: () => number, u: number, v: number, o: object) => void} options.placeHouse - Town-house placer; `o.y`
 *   sets a house's floor and `o.rot` its world turn.
 * @param {{ fired: number[], domes: number[] }} options.palette - Fired brick and dome colours.
 * @param {<T>(R: () => number, list: T[]) => T} options.pick - Seeded picker.
 * @param {(hex: number, jitter?: number, R?: () => number) => unknown} [options.color] - Colour factory.
 * @param {string} [options.district] - House district of the temples (`'estates'` by default).
 * @returns {{ stepDais: Function, steppedHall: Function, domeCluster: Function, slenderTower: Function, templeHouse: Function }}
 *   The precinct builders and the temple's house placer.
 */
export function createTownTemple({ placeHouse, palette, pick, color: colourOf = defaultColor, district = 'estates' }) {
  /**
   * Places one temple house in the precinct's stone and dome colours, its door in the middle of its front.
   * @param {object} kit - Town kit.
   * @param {() => number} random - Seeded random generator.
   * @param {number} u - Place across the frame.
   * @param {number} v - Place along the frame.
   * @param {object} o - House options (`w`, `d`, `n`, `y`, `rot`, `dome` …) over the temple's; `options.stone` and `options.domeCol` are
   *   the render and dome colours (hex).
   */
  function templeHouse(kit, random, u, v, { stone, domeCol, ...options }) {
    placeHouse(kit, random, u, v, {
      district,
      col: colourOf(stone, 0.03, random),
      brick: colourOf(pick(random, palette.fired), 0.05, random),
      rc: colourOf(domeCol, 0.04, random),
      bare: 0,
      screens: 0.6,
      buttress: 0,
      crenel: false,
      awning: 0,
      litP: 0.5,
      found: 0.8,
      doorK: middleDoor(options.w),
      ...options,
    });
  }

  /**
   * Builds a dais of `steps` broad steps round a flat top `width` × `depth`, its lowest step set on the highest ground under it, and
   * pushes a deck on every step.
   * @param {object} kit - Town kit.
   * @param {object} o - The dais.
   * @param {number} o.u - Middle of the top across the frame.
   * @param {number} o.v - Middle of the top along the frame.
   * @param {number} o.w - Width of the top.
   * @param {number} o.d - Depth of the top.
   * @param {number} [o.turn] - Radians turned from facing the frame's front (−v).
   * @param {number} [o.steps] - Number of steps (3).
   * @param {number} [o.rise] - Rise of a step in metres.
   * @param {number} [o.tread] - Tread of a step in metres.
   * @param {number} o.col - Stone colour (hex); each step a shade lighter than the one below.
   * @returns {{ top: number, ground: number, ids: Array<[string, number]> }} The top's height, the ground the lowest step
   *   stands on, and the far parts' ids.
   */
  function stepDais(kit, { u, v, w: width, d: depth, turn = 0, steps = 3, rise = STEP.rise, tread = STEP.tread, col }) {
    const { across, front } = templeFacing(turn);
    const reach = (steps - 1) * tread;
    const heights = [-1, 1].flatMap(a =>
      [-1, 1].map(b =>
        kit.Y(
          u + a * across[0] * (width / 2 + reach) + b * front[0] * (depth / 2 + reach),
          v + a * across[1] * (width / 2 + reach) + b * front[1] * (depth / 2 + reach),
        ),
      ),
    );
    const ground = Math.max(...heights),
      low = Math.min(...heights) - SINK,
      rot = kit.f.yaw + turn,
      cos = Math.cos(rot),
      sin = Math.sin(rot),
      [x, z] = kit.f.world(u, v),
      ids = [];
    for (let i = 0; i < steps; i++) {
      const out = (steps - 1 - i) * tread,
        sw = width + 2 * out,
        sd = depth + 2 * out,
        y = ground + (i + 1) * rise;
      ids.push(kit.town.add('box', x, low, z, sw, y - low, sd, rot, colourOf(shade(col, 0.92 + (0.08 * i) / steps))));
      kit.sp.decks.push({ x, z, hx: sw / 2, hz: sd / 2, c: cos, s: sin, y });
    }
    return { top: ground + steps * rise, ground, ids };
  }

  /**
   * Builds a domed hall on a stepped dais, its door to the dais's front edge and the square before it: the hall stands at the
   * back of the top, an apron of open stone before its door.
   * @param {object} kit - Town kit.
   * @param {() => number} random - Seeded random generator.
   * @param {object} o - The precinct.
   * @param {number} o.u - Middle of the dais top across the frame.
   * @param {number} o.v - Middle of the dais top along the frame.
   * @param {number} [o.turn] - Radians turned from facing the frame's front (−v): the way the hall and its steps face.
   * @param {number} [o.w] - Width of the dais top.
   * @param {number} [o.d] - Depth of the dais top.
   * @param {number} [o.steps] - Number of broad steps (3).
   * @param {number} [o.rise] - Rise of a step.
   * @param {number} [o.tread] - Tread of a step.
   * @param {number} [o.apron] - Open stone between the dais's front edge and the hall's door.
   * @param {object} [o.hall] - House options of the hall over the temple's (`w`, `d`, `n`, `tall`, `dome` …).
   * @param {number} [o.stone] - Stone and render colour (hex).
   * @param {number} [o.domeCol] - Dome colour (hex); one of the palette's domes if not given.
   * @returns {{ top: number, door: [number, number], front: [number, number], ids: Array<[string, number]> }} The dais top's
   *   height, the hall door's place and the middle of the lowest step's front edge (u, v), and the dais's far parts.
   */
  function steppedHall(
    kit,
    random,
    {
      u,
      v,
      turn = 0,
      w: width = 36,
      d: depth = 32,
      steps = 3,
      rise = STEP.rise,
      tread = STEP.tread,
      apron = 7,
      hall = {},
      stone = 0xd8ccb0,
      domeCol,
    },
  ) {
    const { front, across } = templeFacing(turn);
    const dais = stepDais(kit, { u, v, w: width, d: depth, turn, steps, rise, tread, col: stone });
    const hallWidth = hall.w ?? width - 6,
      hallDepth = hall.d ?? depth - apron - 2,
      along = depth / 2 - apron - hallDepth / 2;
    templeHouse(kit, random, u + front[0] * along, v + front[1] * along, {
      stone,
      domeCol: domeCol ?? pick(random, palette.domes),
      w: hallWidth,
      d: hallDepth,
      n: 2,
      tall: 1.25,
      dome: [0, 0, Math.min(hallWidth, hallDepth) * DOME_SHARE, 0.15, DOME_DRUM],
      ...hall,
      y: dais.top,
      rot: kit.f.yaw + turn,
    });
    const door = depth / 2 - apron,
      side = doorAlong(hallWidth, hall.doorK ?? middleDoor(hallWidth)),
      edge = depth / 2 + (steps - 1) * tread;
    return {
      top: dais.top,
      door: [u + front[0] * door + across[0] * side, v + front[1] * door + across[1] * side],
      front: [u + front[0] * edge, v + front[1] * edge],
      ids: dais.ids,
    };
  }

  /**
   * Places one slender spire: a narrow square tower whose roof is kept clear, under a small dome.
   * @param {object} kit - Town kit.
   * @param {() => number} random - Seeded random generator.
   * @param {number} u - Place across the frame.
   * @param {number} v - Place along the frame.
   * @param {object} [options] - House options over the spire's (`w`, `d`, `n`, `y`, `stone`, `domeCol` …).
   */
  function slenderTower(kit, random, u, v, options = {}) {
    templeHouse(kit, random, u, v, {
      stone: 0xd8ccb0,
      domeCol: pick(random, palette.domes),
      watchTower: true,
      w: SPIRE.w,
      d: SPIRE.d,
      n: SPIRE.n,
      dome: [0, 0, SPIRE.dome, 0.1],
      rot: kit.f.yaw,
      ...options,
    });
  }

  /**
   * Builds a cluster of domes with slender spires on a rise: a stepped square plinth, a great domed hall in its middle, a
   * ring of smaller domed halls facing out, and spires standing between them.
   * @param {object} kit - Town kit.
   * @param {() => number} random - Seeded random generator.
   * @param {object} o - The cluster.
   * @param {number} o.u - Middle across the frame.
   * @param {number} o.v - Middle along the frame.
   * @param {number} [o.r] - Half the plinth top's side (at least 18).
   * @param {number} [o.lift] - Height of the plinth above the highest ground under it.
   * @param {number} [o.tiers] - Steps of the plinth.
   * @param {number} [o.domes] - Domed halls in the ring.
   * @param {number} [o.spires] - Spires, at most one between each two halls of the ring.
   * @param {number} [o.turn] - Radians the plinth is turned from the frame.
   * @param {number} [o.stone] - Stone and render colour (hex).
   * @returns {{ top: number, ids: Array<[string, number]>, spires: Array<[number, number]> }} The plinth top's height, its far
   *   parts and the spires' places (u, v).
   */
  function domeCluster(kit, random, { u, v, r = 24, lift = 2.4, tiers = 2, domes = 5, spires = 3, turn = 0, stone = 0xd8ccb0 }) {
    const side = 2 * Math.max(18, r);
    const plinth = stepDais(kit, { u, v, w: side, d: side, turn, steps: tiers, rise: lift / tiers, tread: 2.2, col: stone });
    const half = side / 2,
      y = plinth.top,
      domeCol = pick(random, palette.domes);
    const core = half * 0.75;
    templeHouse(kit, random, u, v, {
      stone,
      domeCol,
      w: core,
      d: core,
      n: 2,
      tall: 1.3,
      dome: [0, 0, core * 0.38, 0.15, DOME_DRUM],
      y,
      rot: kit.f.yaw + turn,
    });
    const ring = half * 0.72,
      size = half * 0.38,
      fromAngle = turn + random() * TAU;
    for (let i = 0; i < domes; i++) {
      const a = fromAngle + (i * TAU) / domes,
        du = Math.sin(a) * ring,
        dv = -Math.cos(a) * ring,
        s = size * (0.85 + random() * 0.25);
      templeHouse(kit, random, u + du, v + dv, {
        stone,
        domeCol: random() < 0.7 ? domeCol : pick(random, palette.domes),
        w: s,
        d: s,
        n: 1 + (random() < 0.5 ? 1 : 0),
        dome: [0, 0, s * 0.36, 0.1],
        y,
        rot: kit.f.yaw + a,
      });
    }
    const places = [];
    const count = Math.min(spires, domes);
    for (let j = 0; j < count; j++) {
      const slot = Math.round((j * domes) / count),
        a = fromAngle + ((slot + 0.5) * TAU) / domes,
        reach = half * 0.86;
      const su = u + Math.sin(a) * reach,
        sv = v - Math.cos(a) * reach;
      slenderTower(kit, random, su, sv, { stone, domeCol, n: SPIRE.n + ((random() * 3) | 0), y });
      places.push([su, sv]);
    }
    return { top: y, ids: plinth.ids, spires: places };
  }

  return { stepDais, steppedHall, domeCluster, slenderTower, templeHouse };
}

/**
 * A hex colour scaled by `k`, each channel kept within a byte.
 * @param {number} hex - Colour.
 * @param {number} k - Scale.
 * @returns {number} The scaled colour.
 */
function shade(hex, k) {
  const ch = sh => Math.min(255, Math.round(((hex >> sh) & 255) * k)) << sh;
  return ch(16) | ch(8) | ch(0);
}
