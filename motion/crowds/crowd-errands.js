/**
 * A settlement's errands: a few of its walkers sent through its gates in pairs that pass each other, and porters carrying loads
 * between a waterfront's goods and its stores. They change a planner's plain records in place (`crowd-routine.js`).
 *
 * ```js
 * const folk = Array.from({ length: 24 }, (_, i) => ({ ...pacer([(i - 12) * 4, 10], [(i - 12) * 4 + 6, 10], { pace: 1, random: mulberry32(i + 1) }), role: 'walk' }));
 * giveSettlementErrands({
 *   ...{ folk, frame: { world: (u, v) => [u, v], u: x => x, v: (x, z) => z }, isBlocked: () => false },
 *   ...{ gates: [{ side: 'back', u: 0, ajar: true }], gateFrame: () => ({ x: 0, z: 40, nx: 0, nz: 1 }), storeGoods: [] },
 * });
 * ```
 *
 * @level place
 * @need porters who carry goods from the harbour, and travellers through a town's gates
 * @module
 */
import { walkRound } from './crowd-routine.js';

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
    const person = folk[i];
    if (!person.sp) continue;
    const distance = (person.ax - route.ax) ** 2 + (person.az - route.az) ** 2;
    if (distance < best) {
      nearest = person;
      best = distance;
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
  const settings = { ...ERRAND_DEFAULTS, ...options };
  const at = (along, side, wait) => framePoint(frame, u + du * along - dv * side, v + dv * along + du * side, wait, 'wait');
  // Equal distances and total dwell times keep the pair in step on every circuit.
  const outbound = walkRound([at(-12, 0.75, 0), at(-2.4, 0.75, 5), at(12, 0.75, 2)], settings.gateSpeed, { clearAt });
  const inbound = walkRound([at(12, -0.75, 0), at(-12, -0.75, 7)], settings.gateSpeed, { clearAt });
  if (!outbound || !inbound) return false;
  const first = assignErrand(folk, outbound, 'walk', undefined, settings.longShift);
  if (first) assignErrand(folk, inbound, 'walk', first.ph, first.home);
  return !!first;
}

/**
 * Staffs the first open wall gate and an optional harbour landing gate with paired passing travellers.
 * @param {object} options
 * @param {{ world: (u: number, v: number) => number[] }} options.frame - Local settlement frame.
 * @param {object[]} options.gates - Wall gate entries (each skipped when `gate.ajar` is true).
 * @param {number[] | null} [options.landingGate=null] - Optional `[u, v]` harbour landing gate facing `[0, -1]`.
 * @param {object[]} options.folk - Crowd member descriptors.
 * @param {(x: number, z: number) => boolean} options.clearAt - Walkability test in world coordinates.
 * @param {(gate: object) => { u: number, v: number, out: number[] }} options.gateFrame - Resolves a gate to `{ u, v, out }`.
 * @param {Partial<typeof ERRAND_DEFAULTS>} [options.options]
 */
export function assignGateTravellers({ frame, gates = [], landingGate = null, folk, clearAt, gateFrame, options }) {
  for (const gate of gates) if (!gate.ajar && staffGateTravellers(frame, folk, clearAt, gateFrame(gate), options)) break;
  if (landingGate) staffGateTravellers(frame, folk, clearAt, { u: landingGate[0], v: landingGate[1], out: [0, -1] }, options);
}

/**
 * Assigns harbour porters carrying loads between placed cargo piles (the apron's nets and gear where it holds no cargo, or
 * opposite-end shops when there is no apron)
 * and waterfront stores, kneeling at pickup and drop-off while clearing colliders and stockpiles.
 * @param {object} options
 * @param {{ world: (u: number, v: number) => number[], u: (x: number, z: number) => number, v: (x: number, z: number) => number }} options.frame
 * @param {Array<{ u: number, v: number, shop?: boolean }>} options.storeGoods - Placed store goods in local `(u, v)`.
 * @param {Array<{ u: number, v: number, cargo?: boolean }>} [options.apronGoods=[]] - Placed quay apron cargo piles.
 * @param {object[]} options.folk - Crowd member descriptors.
 * @param {(x: number, z: number, radius: number) => boolean} options.isBlocked - Returns true when a disc hits a collider.
 * @param {Partial<typeof ERRAND_DEFAULTS>} [options.options]
 */
export function assignHarbourPorters({ frame, storeGoods, apronGoods = [], folk, isBlocked, options = {} }) {
  if (!storeGoods?.length) return;
  const settings = { ...ERRAND_DEFAULTS, ...options },
    stock = [...storeGoods, ...apronGoods],
    clearAt = (x, z) => {
      if (isBlocked(x, z, settings.body)) return false;
      const u = frame.u(x, z),
        v = frame.v(x, z);
      return stock.every(p => (u - p.u) ** 2 + (v - p.v) ** 2 >= settings.stockRadius ** 2);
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
        if (length < settings.minPorterTrip || length > settings.maxPorterTrip) continue;
        const du = (settings.loadingEdge * dx) / length,
          dv = (settings.loadingEdge * dz) / length,
          pickup = framePoint(frame, load.u + du, load.v + dv, 3, 'kneel'),
          drop = framePoint(frame, dest.u - du, dest.v - dv, 4, 'kneel'),
          yaw = Math.atan2(drop.x - pickup.x, drop.z - pickup.z);
        pickup.yaw = yaw + Math.PI;
        drop.yaw = yaw;
        const trip = walkRound([pickup, drop], settings.porterSpeed, { clearAt });
        if (!trip) continue;
        assignErrand(folk, trip, 'carry', undefined, used.size ? undefined : settings.longShift);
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
 * @param {object} options
 * @param {{ world: (u: number, v: number) => number[], u: (x: number, z: number) => number, v: (x: number, z: number) => number }} options.frame
 * @param {object[]} [options.gates=[]] - Settlement wall gates.
 * @param {number[] | null} [options.landingGate=null] - Optional harbour landing gate `[u, v]`.
 * @param {Array<{ u: number, v: number, shop?: boolean }>} [options.storeGoods] - Placed waterfront store goods.
 * @param {Array<{ u: number, v: number, cargo?: boolean }>} [options.apronGoods=[]] - Placed quay apron cargo piles.
 * @param {object[]} options.folk - Crowd member descriptors to update in place.
 * @param {(x: number, z: number, radius: number) => boolean} options.isBlocked - Collider test in world coordinates.
 * @param {(gate: object) => { u: number, v: number, out: number[] }} options.gateFrame - Gate frame resolver.
 * @param {Partial<typeof ERRAND_DEFAULTS>} [options.options]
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
