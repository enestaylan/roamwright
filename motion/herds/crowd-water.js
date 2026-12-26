/**
 * Daily watering treks for grazing herds and their herders: assigns a shore offset and departure lead
 * time per member, advances each member toward water and back smoothly on the daily clock, and
 * locates the nearest river or lake edge within walking reach.
 *
 * ```js
 * const river = { fine: [[40, -30], [40, 0], [40, 30]] },
 *   shore = waterNear(0, 0, 90, { rivers: [river] }), // the nearest water within 90 metres of the pasture
 *   herd = [{ ax: 2, az: 1 }, { ax: -3, az: 4 }];
 * if (shore) driveToWater(herd, { cx: 0, cz: 0, wx: shore.x, wz: shore.z, seed: 7 });
 * console.log(herd[0].lead, herd[0].trips); // when it sets out, and how often in a day
 * ```
 *
 * @level place
 * @need a herd that goes down to the water and back, by the hour
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { followRoutine } from '../crowds/crowd-routine.js';
import { layHerd } from './herd-layout.js';
import { clearLeads } from './herd-trek.js';

const PACE = 1.15; // m/s steady driven herd walk
const DEFAULT_STRAGGLE = 0.35; // hours between first and last departure
const DEFAULT_ONE_TRIP = 1.4; // hours: water farther than this gets one daily trip
const DEFAULT_EDGE = 14; // metres spread laterally along the water's edge
const DEFAULT_BAND = 9; // metres spread back from the water's edge
const SHORE_BODY = [1.1, 0.4]; // at the edge they stand flank to flank, facing the water
const SHORE_ROOM = [0.5, 1.4];
const SHORE_ROOM_YOUNG = [1.9, 2.8]; // with young between them
const SHORE_LANE = [0.8, 2];
const SETS_OUT = 12; // metres of the way in which a beast leaves off its round of the pasture
const CLEAR = 2.5; // metres from her middle, for her size, at which it goes by her head or her tail
const ROUND_HER = 9; // metres of the way in which a young one, as its mother turns to go and again to stand, comes round to her side
const DRAUGHT = 34; // seconds from one long drink to the next, and the seconds a head takes down to the water and up
const BOW = 1.6;
const BANK = { from: 7, to: 28, step: 3, along: [-12, 0, 12], steepest: 0.45 }; // metres back from the water and along it where a herd stands, and the steepest rise there
const OUT = 5.5; // metres from a lake's waterline to the point that stands for its water
const CATCH_UP = 1.6; // speed multiplier when catching up to the clock
const DEFAULT_DAY_LENGTH = 2000; // seconds per 24-hour cycle

/**
 * Assigns each member in `list` (grazing around `(cx, cz)`) an offset `(wx, wz)` to a spot along
 * the water edge at `(wx, wz)`, a departure `lead` in clock hours, and daily `trips` count (1 or 2).
 *
 * They keep their order on the way, the nearest to the water first, and the young their mothers' sides.
 *
 * @param {object[]} list Herd beasts and herders (crowd figures or plain records with `ax, az`; a young one's `mother` its place here).
 * @param {object} options
 * @param {number} options.cx Pasture centre X (metres).
 * @param {number} options.cz Pasture centre Z (metres).
 * @param {number} options.wx Water target X (metres).
 * @param {number} options.wz Water target Z (metres).
 * @param {number} options.seed Seed for per-member shore spread and straggle.
 * @param {number} [options.dayLength=2000] Seconds in a full 24-hour game day.
 * @param {number} [options.pace=1.15] Driven herd walk speed (m/s).
 * @param {number} [options.straggle=0.35] Maximum departure straggle (hours).
 * @param {number} [options.oneTripHours=1.4] Travel-hour threshold above which only one daily trip occurs.
 * @param {number} [options.edgeSpread=14] Half-width spread along the shore (metres).
 * @param {number} [options.bandDepth=9] Depth spread back from the shore (metres).
 */
export function driveToWater(
  list,
  {
    cx,
    cz,
    wx,
    wz,
    seed,
    dayLength = DEFAULT_DAY_LENGTH,
    pace = PACE,
    straggle = DEFAULT_STRAGGLE,
    oneTripHours = DEFAULT_ONE_TRIP,
    edgeSpread = DEFAULT_EDGE,
    bandDepth = DEFAULT_BAND,
  },
) {
  const daySpeed = 24 / dayLength,
    far = Math.hypot(wx - cx, wz - cz) || 1,
    trips = (far / pace) * daySpeed > oneTripHours ? 1 : 2,
    bx = (cx - wx) / far,
    bz = (cz - wz) / far,
    facing = Math.atan2(-bx, -bz),
    led = list.filter(g => g.mother === undefined),
    // how far one stands from the water on its pasture, and how far along the shore
    back = g => (g.ax - wx) * bx + (g.az - wz) * bz,
    along = g => (g.az - wz) * bx - (g.ax - wx) * bz;
  // as many places at the edge, in as many rows as the shore's breadth asks, no two in one spot
  let shore = null;
  for (let deep = bandDepth; !shore || (shore.grown < led.length && deep < 8 * bandDepth); deep *= 1.3)
    shore = layHerd({
      ...{
        random: mulberry32(seed),
        count: led.length,
        body: SHORE_BODY,
        room: led.length < list.length ? SHORE_ROOM_YOUNG : SHORE_ROOM,
        lane: SHORE_LANE,
        open: 0,
      },
      draw(random, out) {
        out.x = (random() * 2 - 1) * edgeSpread;
        out.z = random() ** 1.5 * deep;
      },
      inside: (x, z) => z >= 0 && z <= deep && Math.abs(x) <= edgeSpread,
    });
  // each goes to the place that lies to the others as it stood to them, so that none crosses another's way: by files along the shore, and
  // in each file those before first
  const files = Math.max(1, Math.round(Math.sqrt((led.length * 2 * edgeSpread) / bandDepth) / 1.4)),
    each = Math.ceil(led.length / files),
    inFiles = (items, side, deep) => {
      const by = items.slice().sort((a, b) => side(a) - side(b));
      return Array.from({ length: files }, (_, f) => by.slice(f * each, (f + 1) * each).sort((a, b) => deep(a) - deep(b))).flat();
    },
    places = Array.from({ length: led.length }, (_, i) => i % shore.grown);
  const to = inFiles(
    places,
    i => shore.x[i],
    i => shore.z[i],
  );
  inFiles(led, along, back).forEach((person, k) => {
    const x = wx - bz * shore.x[to[k]] + bx * shore.z[to[k]],
      z = wz + bx * shore.x[to[k]] + bz * shore.z[to[k]];
    person.wx = x - person.ax;
    person.wz = z - person.az;
    person.trips = trips;
    if (person.band !== undefined) person.shore = facing + shore.turn[to[k]];
  });
  // those nearest the water set out first and the rest behind them, and a young one goes with its mother
  const first = led.reduce((least, g) => Math.min(least, back(g)), Infinity),
    deep = led.reduce((most, g) => Math.max(most, back(g)), -Infinity) - first || 1;
  for (const g of led) g.lead = (far / pace) * daySpeed + straggle * (1 - (back(g) - first) / deep);
  for (const young of list) {
    if (young.mother === undefined) continue;
    // at her side there as it was on the pasture, turned as she has turned
    const mother = list[young.mother],
      going = Math.atan2(mother.wx, mother.wz),
      off = cycleDelta(mother.legs?.at(-1).yaw ?? going, going, TAU), // how far she turns to go, and to stand at the water
      round = off + cycleDelta(going, mother.shore, TAU),
      ox = young.ax - mother.ax,
      oz = young.az - mother.az,
      sin = Math.sin(round),
      cos = Math.cos(round);
    young.wx = mother.wx + ox * (cos - 1) + oz * sin;
    young.wz = mother.wz + oz * (cos - 1) - ox * sin;
    Object.assign(young, {
      lead: mother.lead,
      trips,
      shore: mother.shore,
      by: {
        wx: mother.wx,
        wz: mother.wz,
        x: ox,
        z: oz,
        off,
        round,
        turned: ROUND_HER / far,
        wide: Math.max(0, (CLEAR * (mother.s ?? 1)) / (Math.hypot(ox, oz) || 1) - 1),
      },
    });
  }
  clearLeads(list);
}

// How far one is from its pasture at a share of its way, into `_gone`: straight along it, a young one at its mother's side, round her on an arc as she turns.
const _gone = { x: 0, z: 0 };
function goneBy(person, share) {
  const by = person.by;
  _gone.x = (by ?? person).wx * share;
  _gone.z = (by ?? person).wz * share;
  if (!by) return _gone;
  const out = Math.min(1, share / by.turned),
    round = by.off * out + (by.round - by.off) * Math.max(0, 1 - (1 - share) / by.turned),
    wide = 1 + by.wide * Math.abs(Math.sin(by.off * (1 - out))) * Math.min(1, 6 * out), // clear of her length while she is turned across it
    sin = Math.sin(round) * wide,
    cos = Math.cos(round) * wide;
  _gone.x += by.x * (cos - 1) + by.z * sin;
  _gone.z += by.z * (cos - 1) - by.x * sin;
  return _gone;
}

/**
 * Advances a crowd member's water-trek offset `(tx, tz)` toward `share * (wx, wz)` and applies it
 * in place onto `here`. When `snap` is true (entering sight or jumping the clock), teleports to
 * the clock-driven offset immediately. A beast at the edge stands at its own place there, facing the water, and drinks.
 *
 * @param {object} person Crowd figure with `wx, wz, tx, tz, trek, lead, trips`.
 * @param {{ x: number, z: number, yaw: number, speed: number, travel: number, head: number, focus: any }} here In-place routine sample.
 * @param {{ t: number, dt: number }} now Clock time and frame delta in seconds.
 * @param {boolean} snap True to snap immediately to `share` without stepping.
 * @param {number} share Current daily trek progress `[0, 1]` (`0` at pasture, `1` at water).
 */
export function trekToWater(person, here, { t, dt }, snap, share) {
  const { x: goX, z: goZ } = goneBy(person, share),
    dx = goX - person.tx,
    dz = goZ - person.tz,
    distance = Math.sqrt(dx * dx + dz * dz);
  if (person.shore !== undefined && share > 0) {
    // it leaves off its round of the pasture as it sets out, and at the edge has its own place there and drinks
    const off = Math.min(1, (share * Math.hypot(person.wx, person.wz)) / SETS_OUT);
    here.x = lerp(here.x, person.ax, off);
    here.z = lerp(here.z, person.az, off);
    if (share >= 1) {
      here.yaw = person.shore;
      here.speed = 0;
      here.rest = 0;
      here.head = drinking(t + DRAUGHT * 9 * Math.abs(Math.sin(person.ax * 3.7 + person.az * 5.3)));
    }
  }
  if (snap) {
    person.tx = goX;
    person.tz = goZ;
  } else if (distance > 0.02 && dt > 0) {
    const step = Math.min(distance, CATCH_UP * PACE * dt);
    person.tx += (dx / distance) * step;
    person.tz += (dz / distance) * step;
    person.trek += step;
    here.speed = step / dt;
    here.travel = person.trek;
    here.left = Infinity;
    here.yaw = Math.atan2(dx, dz);
    here.head = 0;
    here.focus = undefined;
  }
  here.x += person.tx;
  here.z += person.tz;
}

// How far down a beast at the water has its head at a second of its own: long draughts, and between them it stands with its head up.
function drinking(t) {
  const n = Math.floor(t / DRAUGHT),
    into = t - n * DRAUGHT,
    long = DRAUGHT * (0.45 + 0.4 * ((Math.sin(n * 12.9898) * 43758.5453) % 1) ** 2);
  return clamp(Math.min(into, long - into) / BOW, 0, 1);
}

/**
 * Where a crowd figure stands at clock `t`, as it is drawn on coming into sight: its routine, and the share of its walk to water.
 *
 * @param {object} person Crowd figure: a routine, and `wx, wz, lead, trips` when it is driven to water.
 * @param {number} t Clock time in seconds.
 * @param {(lead: number, trips: number) => number} [waterShare] Trek progress `[0, 1]` at the present hour.
 * @returns {{ x: number, z: number, homeX: number, homeZ: number }|null} The place, and where it would be without the trek; `null`
 *   while the figure is indoors.
 */
export function figurePlace(person, t, waterShare = () => 0) {
  const at = {};
  if (!followRoutine(person, t, at)) return null;
  const { x: homeX, z: homeZ } = at,
    share = person.lead >= 0 ? waterShare(person.lead, person.trips) : 0,
    gone = share ? goneBy(person, share) : null;
  return { x: homeX + (gone?.x ?? 0), z: homeZ + (gone?.z ?? 0), homeX, homeZ };
}

// Whether a herd can come down to the water from a pasture: no ground too steep to stand on where it comes to the edge, as wide as it stands there.
function gentleBank(height, x, z, [wx, wz, far]) {
  const backX = (x - wx) / far,
    backZ = (z - wz) / far;
  for (let back = BANK.from; back <= Math.min(BANK.to, far); back += BANK.step)
    for (const along of BANK.along) {
      const px = wx + backX * back - backZ * along,
        pz = wz + backZ * back + backX * along,
        riseX = (height(px + 1, pz) - height(px - 1, pz)) / 2,
        riseZ = (height(px, pz + 1) - height(px, pz - 1)) / 2;
      if (Math.hypot(riseX, riseZ) > BANK.steepest) return false;
    }
  return true;
}

/**
 * Finds the nearest river sample or lake shore point within `reach` metres of `(x, z)`.
 *
 * @param {number} x Search origin X (metres).
 * @param {number} z Search origin Z (metres).
 * @param {number} reach Maximum distance in metres.
 * @param {object} [options]
 * @param {Array<{ fine: Array<[number, number]> }>} [options.rivers=[]] River records with dense `[x, z]` sample arrays.
 * @param {((x: number, z: number) => number)|null} [options.waterSignedDistance=null] Signed-distance sampler for lakes/coasts.
 * @param {number} [options.shoreThreshold=0.82] Threshold below which `waterSignedDistance` counts as water.
 * @param {((x: number, z: number) => number)|null} [options.height=null] The ground's height: given, only water whose bank a herd can walk down counts.
 * @param {number|null} [options.level=null] The lakes' height: given with `height`, a lake's point lies as far out from its waterline as a river's
 *   middle does from its bank, not wherever `waterSignedDistance` was met.
 * @returns {[number, number, number]|null} `[x, z, distanceMetres]` or `null` if none within `reach`.
 */
export function waterNear(
  x,
  z,
  reach,
  { rivers = [], waterSignedDistance = null, shoreThreshold = 0.82, height = null, level = null } = {},
) {
  const found = [];
  for (const r of rivers)
    for (let i = 0; i < r.fine.length; i += 3) {
      const [rx, rz] = r.fine[i],
        d = Math.hypot(rx - x, rz - z);
      if (d < reach) found.push([rx, rz, d]);
    }
  if (waterSignedDistance)
    for (let a = 0; a < 48; a++)
      for (let distance = 10; distance < reach; distance += 10) {
        const alongX = Math.cos((a / 48) * TAU),
          alongZ = Math.sin((a / 48) * TAU);
        if (waterSignedDistance(x + alongX * distance, z + alongZ * distance) >= shoreThreshold) continue;
        let far = distance;
        if (height && level !== null) {
          while (far > 0 && height(x + alongX * far, z + alongZ * far) < level) far -= 0.5;
          far += OUT;
        }
        found.push([x + alongX * far, z + alongZ * far, far]);
        break;
      }
  found.sort((a, b) => a[2] - b[2]);
  return found.find(water => !height || gentleBank(height, x, z, water)) ?? null;
}
