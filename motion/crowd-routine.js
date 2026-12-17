import { wrapRadians } from '../math/periodic.js';
import { sstep } from '../math/scalar.js';

/**
 * Where a crowd's people are, from routines laid out once: legs walked on a loop of the clock, a circle, or a way walked to and
 * fro; and those routines fitted to the colliders of their space as the walls they stand among are built. A person is a plain
 * record their crowd keeps; no frame allocates.
 *
 * Routine fields on a walker:
 * - `legs`: [{ t0, tw, x0, z0, dx, dz, dir, len, travel, start, stop, hide, yaw, role, rest }], walked over `T` seconds from
 *   phase `ph` at `walkSpeed`, each eased in where it `start`s and out where it `stop`s; a leg that `hide`s ends indoors.
 * - `speed`: moved by a keeper of its own, which sets `speed`, `travel` and `sway` (a turn off the line) each frame.
 * - `r`, `w`: a circle of radius r about (ax, az) at w radians a second.
 * - `sp`, `len`, `dx`, `dz`, `pathYaw`: a way of len metres from (ax, az) along (dx, dz), walked to and fro at sp metres a second,
 *   standing `halt` seconds at each end when it is given.
 * - otherwise they stand at (ax, az) facing `yaw`, `role` naming what they do and `graze` lowering a beast's head.
 */

/**
 * Compile waypoints into a timed loop for followRoutine. Each point has x and z in
 * metres and may have a wait w in seconds, a facing yaw, a role, or a hide flag.
 * retrace returns through the intermediate points in reverse order.
 * clearAt(x, z), when supplied, must allow both endpoints and samples at most
 * half a metre apart on every leg. A blocked route returns null before drawing
 * from rng. A supplied rng draws a phase and a size in [size, size + spread).
 */
export function walkRound(points, speed, { retrace = false, clearAt, rng: random, size = 1, spread = 0 } = {}) {
  if (!points.length || !Number.isFinite(speed) || speed <= 0) throw new RangeError('Expected waypoints and a positive walking speed');
  const seq = retrace ? points.concat(points.slice(1, -1).reverse()) : points;
  const legs = [];
  let time = 0,
    distance = 0;
  for (let i = 0; i < seq.length; i++) {
    const startPoint = seq[i],
      endPoint = seq[(i + 1) % seq.length];
    if (
      !Number.isFinite(startPoint.x) ||
      !Number.isFinite(startPoint.z) ||
      !Number.isFinite(endPoint.x) ||
      !Number.isFinite(endPoint.z) ||
      !Number.isFinite(endPoint.w ?? 0) ||
      (endPoint.w ?? 0) < 0
    )
      throw new RangeError('Invalid waypoint');
    const dx = endPoint.x - startPoint.x,
      dz = endPoint.z - startPoint.z;
    const len = Math.hypot(dx, dz),
      tw = len / speed;
    if (clearAt) {
      const steps = Math.max(1, Math.ceil(len / 0.5));
      for (let j = 0; j <= steps; j++) {
        if (!clearAt(startPoint.x + dx * (j / steps), startPoint.z + dz * (j / steps))) return null;
      }
    }
    legs.push({
      x0: startPoint.x,
      z0: startPoint.z,
      dx,
      dz,
      len,
      travel: distance,
      t0: time,
      tw,
      dir: Math.atan2(dx, dz),
      yaw: endPoint.yaw,
      hide: endPoint.hide,
      start: startPoint.w > 0,
      stop: endPoint.w > 0,
      role: endPoint.role,
    });
    time += tw + (endPoint.w || 0);
    distance += len;
  }
  const { x, z } = seq[0];
  return {
    ax: x,
    az: z,
    bx: x,
    bz: z,
    sp: 0,
    walkSpeed: speed,
    legs: time ? legs : null,
    distance,
    T: time,
    ph: random ? random() * time : 0,
    s: random ? size + random() * spread : size,
  };
}

/**
 * Where the walker’s routine puts them at clock t, into `at` ({ x, z, yaw, speed, travel, focus, head, rest }). False while they are
 * indoors at the end of a leg. `headAtHalt(leg, held, left)` gives a beast's head at a halt (1 down), from the seconds it has
 * been held there and those left before the next leg; without it the head is down while grazing.
 */
export function followRoutine(walker, t, at, headAtHalt) {
  at.x = walker.ax;
  at.z = walker.az;
  at.yaw = walker.yaw || 0;
  at.travel = 0;
  at.speed = 0;
  at.focus = walker.role;
  at.head = walker.graze ? 1 : 0;
  at.rest = 0;
  if (walker.legs) {
    const tt = (t + walker.ph) % walker.T;
    let l = walker.legs[0],
      next = null;
    for (let i = 0; i < walker.legs.length; i++) {
      const q = walker.legs[i];
      if (q.t0 <= tt) l = q;
      else {
        next = q;
        break;
      }
    }
    const local = tt - l.t0,
      ease = Math.min(0.23, l.tw * 0.5);
    let u = Math.min(1, local / Math.max(l.tw, 1e-3));
    if (u === 1 && l.hide) return false;
    if (u < 1) {
      let speed = walker.walkSpeed;
      if (ease > 0 && l.start && local < ease) {
        const f = local / ease;
        u *= f * (2 - f);
        speed *= f * (4 - 3 * f);
      } else if (ease > 0 && l.stop && l.tw - local < ease) {
        const f = (l.tw - local) / ease;
        u = 1 - (1 - u) * f * (2 - f);
        speed *= f * (4 - 3 * f);
      }
      at.speed = speed;
    } else {
      if (l.role) at.focus = l.role;
      if (headAtHalt) at.head = headAtHalt(l, local - l.tw, (next ? next.t0 : walker.T) - tt);
      at.rest = l.rest | 0;
    }
    at.x = l.x0 + l.dx * u;
    at.z = l.z0 + l.dz * u;
    at.yaw = l.yaw !== undefined && u === 1 ? l.yaw : l.dir;
    at.travel = l.travel + l.len * u;
  } else if (walker.speed) {
    at.speed = walker.speed;
    at.travel = walker.travel;
    at.yaw += walker.sway || 0;
  } else if (walker.r) {
    const phaseAngle = t * walker.w + walker.ph,
      speed = Math.abs(walker.w) * walker.r;
    at.x = walker.ax + Math.cos(phaseAngle) * walker.r;
    at.z = walker.az + Math.sin(phaseAngle) * walker.r;
    at.yaw = -phaseAngle + (walker.w > 0 ? 0 : Math.PI);
    at.speed = speed;
    at.travel = t * speed + walker.ph;
  } else if (walker.sp > 0 && walker.len > 0.5 && walker.halt > 0) haltingPace(walker, t, at);
  else if (walker.sp > 0 && walker.len > 0.5) {
    const travel = t * walker.sp + walker.ph,
      f = (travel / walker.len) % 2,
      u = f < 1 ? f : 2 - f;
    at.travel = travel;
    at.x += walker.dx * u;
    at.z += walker.dz * u;
    at.yaw = walker.pathYaw + (f < 1 ? 0 : Math.PI);
    at.speed = walker.sp * sstep(0, 0.23, Math.min(u, 1 - u) * walker.len);
  }
  return true;
}

// A pacer who stops `halt` seconds at each end of their way before turning back: someone stepping out to a door, a stall or a
// corner and standing there a while. Their phase `ph` is metres along the way, as a plain pacer's.
function haltingPace(walker, t, at) {
  const { sp, len, halt } = walker,
    walk = len / sp,
    cycle = 2 * (walk + halt),
    clock = t + walker.ph / sp,
    laps = Math.floor(clock / cycle),
    c = clock - laps * cycle;
  let u, along, back;
  if (c < walk) {
    u = c / walk;
    along = c * sp;
    back = false;
  } else if (c < walk + halt) {
    u = 1;
    along = len;
    back = false;
  } else if (c < 2 * walk + halt) {
    along = len + (c - walk - halt) * sp;
    u = 2 - along / len;
    back = true;
  } else {
    u = 0;
    along = 2 * len;
    back = true;
  }
  at.travel = laps * 2 * len + along;
  at.x += walker.dx * u;
  at.z += walker.dz * u;
  at.yaw = walker.pathYaw + (back ? Math.PI : 0);
  at.speed = u > 0 && u < 1 ? sp * sstep(0, 0.23, Math.min(u, 1 - u) * len) : 0;
}

// Whether the line from (ax, az) to (bx, bz) comes within r of (x, z).
function lineNear(ax, az, bx, bz, x, z, r) {
  const dx = bx - ax,
    dz = bz - az,
    run = dx * dx + dz * dz,
    u = run > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / run)) : 0;
  return (ax + dx * u - x) ** 2 + (az + dz * u - z) ** 2 < r * r;
}

/**
 * Whether a walker's routine ever brings them within `r` metres of (x, z), read as followRoutine reads it: any leg of a timed
 * loop, a ring's circle, a pacer's line or a stander's spot. A stage that keeps a crowd off it asks once per member, not each
 * frame, so someone whose way crosses it is kept off it the whole time rather than vanishing at its edge.
 *
 * @param {object} walker A routine record (`walkRound`, `pacer`, `stander`).
 * @param {number} x
 * @param {number} z
 * @param {number} r Metres.
 * @returns {boolean}
 */
export function routeNear(walker, x, z, r) {
  if (walker.legs) return walker.legs.some(l => lineNear(l.x0, l.z0, l.x0 + l.dx, l.z0 + l.dz, x, z, r));
  if (!walker.speed && walker.r) return Math.abs(Math.hypot(walker.ax - x, walker.az - z) - walker.r) < r;
  const bx = walker.dx === undefined ? (walker.bx ?? walker.ax) : walker.ax + walker.dx,
    bz = walker.dz === undefined ? (walker.bz ?? walker.az) : walker.az + walker.dz;
  return lineNear(walker.ax, walker.az, bx, bz, x, z, r);
}

/**
 * Whether a walker is kept off a stage `{ x, z, r }` (see `routeNear`), worked out once per walker and stage object and kept
 * on the walker (`clearing`, `cleared`).
 * @param {object} walker A crowd member with a routine.
 * @param {{ x: number, z: number, r: number }} stage The ground kept clear.
 * @returns {boolean}
 */
export function keptOffStage(walker, stage) {
  if (walker.clearing !== stage) {
    walker.clearing = stage;
    walker.cleared = routeNear(walker, stage.x, stage.z, stage.r);
  }
  return walker.cleared;
}

/**
 * Fits routines to the walls round them. A builder lays a walker's way, or a stander's spot, from its plan of streets; the houses
 * and stalls there may be built later. A stander inside a collider is set outside it, and a walker's way ends a little short of
 * the first wall on it (or runs the other way from its start, where that is longer).
 *
 * @param {object} spaces What `createSpaces` returns: `collideIn`, `hit`, `onDeck` and `worldSpace` are read.
 * @param {object} [options]
 * @param {number} [options.body=0.35] Metres: a walker's half width.
 * @param {number} [options.step=0.5] Metres between the spots tested along a way.
 * @param {number} [options.short=0.9] Metres short of a wall a walker turns back.
 * @param {number} [options.least=0.5] Metres: a way shorter than this is no walk, and they stand.
 * @returns {(walker: object, space: object) => void} Fits a walker, whose builder gave it (ox, oz) and, for a walker, the way's far end
 *   (bx, bz), to the colliders of `space` as they stand now: sets ax, az, dx, dz, len, pathYaw or yaw, and `fit` (the
 *   space's collider count it was fitted to). People on decks or roofs, on a keeper's leash (`steady`), on legs or circles keep
 *   what their builder gave them.
 */
export function createWalkFit({ collideIn, hit, onDeck, worldSpace }, { body = 0.35, step = 0.5, short = 0.9, least = 0.5 } = {}) {
  const end = { x: 0, z: 0, len: 0 };
  // How far a body may go from (x, z) along (ux, uz) up to len metres before a collider stops it, less `short`; into end.
  function clearRun(grid, x, z, ux, uz, len) {
    let free = len;
    for (let t = step; t < len + step; t += step) {
      const distanceAlong = Math.min(t, len);
      if (collideIn(grid, x + ux * distanceAlong, z + uz * distanceAlong, body)) {
        free = Math.max(0, distanceAlong - step - short);
        break;
      }
    }
    end.len = free;
    end.x = ux * free;
    end.z = uz * free;
  }
  return function fitWalk(walker, sp) {
    walker.fit = sp.colliders;
    if (!sp.grid || walker.steady || walker.legs || walker.r || (walker.ground !== undefined && !walker.onGround)) return;
    let x = walker.ox,
      z = walker.oz;
    if (sp === worldSpace && onDeck(x, z)) return;
    if (collideIn(sp.grid, x, z, body)) {
      x = hit.x;
      z = hit.z;
    }
    walker.ax = x;
    walker.az = z;
    if (walker.onGround) walker.ground = sp.ground(x, z);
    if (!(walker.sp > 0)) return;
    const dx = walker.bx - x,
      dz = walker.bz - z,
      len = Math.hypot(dx, dz);
    if (len < least) return;
    const ux = dx / len,
      uz = dz / len;
    clearRun(sp.grid, x, z, ux, uz, len);
    let run = end.len,
      sx = end.x,
      sz = end.z;
    if (run < len * 0.5) {
      clearRun(sp.grid, x, z, -ux, -uz, len);
      if (end.len > run) {
        run = end.len;
        sx = end.x;
        sz = end.z;
      }
    }
    walker.dx = sx;
    walker.dz = sz;
    walker.len = run;
    if (run >= least) walker.pathYaw = Math.atan2(sx, sz);
    else walker.yaw = Math.atan2(dx, dz); // no room to walk: they stand, facing the way they would have gone
  };
}

/** Turns a heading `dir` towards `want` at `rate` a second over `gap` seconds, at once after a gap of more than `snap` seconds. */
export function easeHeading(dir, want, gap, rate, snap = 0.2) {
  if (gap > snap || gap < 0) return want;
  const turn = want - dir;
  return dir + wrapRadians(turn) * Math.min(1, gap * rate);
}

/** Default body clearance, stockpile radius, shift and walking speeds for settlement errands (metres and m/s). */
export const ERRAND_DEFAULTS = Object.freeze({
  body: 0.48,
  stockRadius: 2.5,
  loadingEdge: 2.8,
  longShift: 0.9,
  gateSpeed: 1.2,
  porterSpeed: 1.05,
  minPorterTrip: 14,
  maxPorterTrip: 55,
});

function framePoint(frame, u, v, w = 0, role) {
  const [x, z] = frame.world(u, v);
  return { x, z, w, role };
}

/**
 * Reassigns the nearest walking crowd member in the first half of `folk` (kept drawn at every quality tier) to
 * `route`, preserving their height scale and population count.
 * @param {object[]} folk - Crowd member descriptors.
 * @param {object} route - Routine returned by {@link walkRound}.
 * @param {string} role - Activity role (e.g. `'walk'`, `'carry'`).
 * @param {number} [phase] - Optional starting phase in seconds (defaults to keeping current phase modulo `route.T`).
 * @param {number} [home] - Optional home-time share override.
 * @returns {object | undefined} The reassigned crowd member, or undefined when none walks.
 */
export function assignErrand(folk, route, role, phase, home) {
  let nearest,
    best = Infinity;
  for (let i = 0; i < Math.ceil(folk.length / 2); i++) {
    const g = folk[i];
    if (!g.sp) continue;
    const d = (g.ax - route.ax) ** 2 + (g.az - route.az) ** 2;
    if (d < best) {
      nearest = g;
      best = d;
    }
  }
  if (!nearest) return;
  Object.assign(nearest, route, { role, s: nearest.s, ph: phase ?? nearest.ph % route.T, home: home ?? nearest.home });
  return nearest;
}

/**
 * Assigns a paired outbound waiting traveller and inbound passing walker through a single gate opening so the
 * inbound walker passes four seconds into the outbound traveller's halt.
 * @param {{ world: (u: number, v: number) => number[] }} frame - Local settlement frame.
 * @param {object[]} folk - Crowd member descriptors.
 * @param {(x: number, z: number) => boolean} clearAt - Walkability test in world coordinates.
 * @param {{ u: number, v: number, out: number[] }} gate - Gate local position and outward unit direction `[du, dv]`.
 * @param {Partial<typeof ERRAND_DEFAULTS>} [options]
 * @returns {boolean} Whether both paired travellers were assigned.
 */
export function staffGateTravellers(frame, folk, clearAt, { u, v, out: [du, dv] }, options = {}) {
  const K = { ...ERRAND_DEFAULTS, ...options };
  const at = (along, side, wait) => framePoint(frame, u + du * along - dv * side, v + dv * along + du * side, wait, 'wait');
  // Equal distances and total dwell times keep the pair in step on every circuit.
  const outbound = walkRound([at(-12, 0.75, 0), at(-2.4, 0.75, 5), at(12, 0.75, 2)], K.gateSpeed, { clearAt });
  const inbound = walkRound([at(12, -0.75, 0), at(-12, -0.75, 7)], K.gateSpeed, { clearAt });
  if (!outbound || !inbound) return false;
  const first = assignErrand(folk, outbound, 'walk', undefined, K.longShift);
  if (first) assignErrand(folk, inbound, 'walk', first.ph, first.home);
  return !!first;
}

/**
 * Staffs the first open wall gate and an optional harbour landing gate with paired passing travellers.
 * @param {object} o
 * @param {{ world: (u: number, v: number) => number[] }} o.frame - Local settlement frame.
 * @param {object[]} o.gates - Wall gate entries (each skipped when `gate.ajar` is true).
 * @param {number[] | null} [o.landingGate=null] - Optional `[u, v]` harbour landing gate facing `[0, -1]`.
 * @param {object[]} o.folk - Crowd member descriptors.
 * @param {(x: number, z: number) => boolean} o.clearAt - Walkability test in world coordinates.
 * @param {(gate: object) => { u: number, v: number, out: number[] }} o.gateFrame - Resolves a gate to `{ u, v, out }`.
 * @param {Partial<typeof ERRAND_DEFAULTS>} [o.options]
 */
export function assignGateTravellers({ frame, gates = [], landingGate = null, folk, clearAt, gateFrame, options }) {
  for (const gate of gates) if (!gate.ajar && staffGateTravellers(frame, folk, clearAt, gateFrame(gate), options)) break;
  if (landingGate) staffGateTravellers(frame, folk, clearAt, { u: landingGate[0], v: landingGate[1], out: [0, -1] }, options);
}

/**
 * Assigns harbour porters carrying loads between placed cargo piles (the apron's nets and gear where it holds no cargo, or
 * opposite-end shops when there is no apron)
 * and waterfront stores, kneeling at pickup and drop-off while clearing colliders and stockpiles.
 * @param {object} o
 * @param {{ world: (u: number, v: number) => number[], u: (x: number, z: number) => number, v: (x: number, z: number) => number }} o.frame
 * @param {Array<{ u: number, v: number, shop?: boolean }>} o.storeGoods - Placed store goods in local `(u, v)`.
 * @param {Array<{ u: number, v: number, cargo?: boolean }>} [o.apronGoods=[]] - Placed quay apron cargo piles.
 * @param {object[]} o.folk - Crowd member descriptors.
 * @param {(x: number, z: number, radius: number) => boolean} o.isBlocked - Returns true when a disc hits a collider.
 * @param {Partial<typeof ERRAND_DEFAULTS>} [o.options]
 */
export function assignHarbourPorters({ frame, storeGoods, apronGoods = [], folk, isBlocked, options = {} }) {
  if (!storeGoods?.length) return;
  const K = { ...ERRAND_DEFAULTS, ...options },
    stock = [...storeGoods, ...apronGoods],
    clearAt = (x, z) => {
      if (isBlocked(x, z, K.body)) return false;
      const u = frame.u(x, z),
        v = frame.v(x, z);
      return stock.every(p => (u - p.u) ** 2 + (v - p.v) ** 2 >= K.stockRadius ** 2);
    },
    used = new Set(),
    cargo = apronGoods.filter(p => p.cargo);
  // Serve one shop at either end of the waterfront.
  for (const reverse of [false, true]) {
    const shops = reverse ? storeGoods.slice().reverse() : storeGoods;
    for (const dest of shops) {
      if (!dest.shop || used.has(dest)) continue;
      // the quay's cargo piles; where its apron holds only nets and gear, those; with no apron, the shops at the other end
      const loads = (cargo.length ? cargo : apronGoods).slice();
      if (!loads.length) loads.push(...shops.filter(p => p.shop));
      loads.sort((a, b) => Math.hypot(a.u - dest.u, a.v - dest.v) - Math.hypot(b.u - dest.u, b.v - dest.v));
      let served = false;
      for (const load of loads) {
        if (used.has(load) || load === dest) continue;
        const dx = dest.u - load.u,
          dz = dest.v - load.v,
          length = Math.hypot(dx, dz);
        if (length < K.minPorterTrip || length > K.maxPorterTrip) continue;
        const du = (K.loadingEdge * dx) / length,
          dv = (K.loadingEdge * dz) / length,
          pickup = framePoint(frame, load.u + du, load.v + dv, 3, 'kneel'),
          drop = framePoint(frame, dest.u - du, dest.v - dv, 4, 'kneel'),
          yaw = Math.atan2(drop.x - pickup.x, drop.z - pickup.z);
        pickup.yaw = yaw + Math.PI;
        drop.yaw = yaw;
        const trip = walkRound([pickup, drop], K.porterSpeed, { clearAt });
        if (!trip) continue;
        assignErrand(folk, trip, 'carry', undefined, used.size ? undefined : K.longShift);
        used.add(load);
        used.add(dest);
        served = true;
        break;
      }
      if (served) break;
    }
  }
}

/**
 * Assigns paired gate travellers and waterfront harbour porters into an existing settlement crowd.
 * @param {object} o
 * @param {{ world: (u: number, v: number) => number[], u: (x: number, z: number) => number, v: (x: number, z: number) => number }} o.frame
 * @param {object[]} [o.gates=[]] - Settlement wall gates.
 * @param {number[] | null} [o.landingGate=null] - Optional harbour landing gate `[u, v]`.
 * @param {Array<{ u: number, v: number, shop?: boolean }>} [o.storeGoods] - Placed waterfront store goods.
 * @param {Array<{ u: number, v: number, cargo?: boolean }>} [o.apronGoods=[]] - Placed quay apron cargo piles.
 * @param {object[]} o.folk - Crowd member descriptors to update in place.
 * @param {(x: number, z: number, radius: number) => boolean} o.isBlocked - Collider test in world coordinates.
 * @param {(gate: object) => { u: number, v: number, out: number[] }} o.gateFrame - Gate frame resolver.
 * @param {Partial<typeof ERRAND_DEFAULTS>} [o.options]
 */
export function giveSettlementErrands({
  frame,
  gates = [],
  landingGate = null,
  storeGoods,
  apronGoods = [],
  folk,
  isBlocked,
  gateFrame,
  options = {},
}) {
  const body = options.body ?? ERRAND_DEFAULTS.body;
  assignGateTravellers({ frame, gates, landingGate, folk, clearAt: (x, z) => !isBlocked(x, z, body), gateFrame, options });
  assignHarbourPorters({ frame, storeGoods, apronGoods, folk, isBlocked, options });
}
