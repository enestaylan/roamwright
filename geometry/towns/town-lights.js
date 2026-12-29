/**
 * Planned-town nocturnal lighting and hearth smoke: places wall-bracket lanterns along streets and lit lanes, chained
 * lanterns along covered market lanes, square and compound braziers, perimeter keep lanterns with wall-wash records,
 * builder-registered doorway/gateway lights (`K.doors`: lanterns `[u, v, y, chain, rot]`, and fires `[u, v]` on the ground or
 * `[u, v, y]` standing on a structure at height `y`), rooftop hearth smoke sites, and distant city light point
 * arrays. Worker-safe.
 *
 * ```js
 * const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
 *   town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
 * const { lantern, facePut, kitAt } = createHouseKit({ shapes: createUnitShapes() }),
 *   fires = [];
 * const { brazier } = createTownLights({ lantern, facePut, kitAt, addSite: site => fires.push(site) }); // each flame and smoke, for the page to light
 * brazier(town, mulberry32(4), 0, 60, []);
 * ```
 *
 * @level place
 * @need a town by night: lanterns along its streets, braziers in its squares, smoke from its hearths
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { C as defaultColor } from '../builder/primitives.js';
import { createHouseKit } from './house-kit.js';
import { brazierFire } from '../props/brazier-fire.js';
import { baysOf } from './house-kit-courtyard.js';
import { HOUSE } from './town-plan.js';
import { placeInTown, townFacing } from './town-works.js';

const LANTERN_STEP = 15; // bracket lantern spacing along arterial streets, metres
const LANTERN_Y = 2.7; // wall-bracket lantern height above ground, metres
const SOUK_Y = 3.1; // chain-hung market lantern height above ground, metres
const HEARTHS = 40; // default roof hearth-smoke count
const COMPOUND_IN = 5; // setback of lit compound braziers inside compound edge, metres
const KEEP_LAMP_STEP = 13; // spacing of lanterns along a dark keep's perimeter wall, metres
const KEEP_GATE = 3; // half-width of keep gate kept clear of perimeter lanterns, metres
const LANTERN_OUT = 0.45; // horizontal projection of lantern flame from its wall bracket, metres
const KEEP_WASH = 1.5; // keep wall-wash brightness multiplier
const POOL_OUT = 1.2; // ground light-pool offset out from wall bracket, metres
const CHAIN = 0.55; // chain top attachment height above lantern origin, metres
const IRON = [0.035, 0.032, 0.03];
const DEFAULT_WARM = [1.0, 0.72, 0.34];

/**
 * Creates a planned-town night-lighting and hearth-smoke builder bound to house-kit lantern primitives, brazier prop,
 * and effect-site sink.
 * @param {object} [options] - Geometry, prop, palette, and site-recording hooks.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.lantern] - House-kit `lantern(kit, put, x, y, warmColor)` builder.
 * @param {Function} [options.facePut] - House-kit `facePut` helper.
 * @param {Function} [options.kitAt] - House-kit `kitAt` placer.
 * @param {Function} [options.brazierProp] - Prop builder for a standing brazier.
 * @param {number[]} [options.warmColor] - Linear RGB lantern glow colour.
 * @param {(site: object) => void} [options.addSite] - Callback receiving each fire, light, or smoke effect site record.
 * @returns {{
 *   wayLanterns: Function,
 *   streetLanterns: Function,
 *   brazier: Function,
 *   squareBraziers: Function,
 *   washSpot: Function,
 *   keepLights: Function,
 *   doorLights: Function,
 *   hearthSmoke: Function,
 *   townNight: Function,
 * }}
 */
export function createTownLights(options = {}) {
  const color = options.color ?? defaultColor;
  let fallback = null;
  const kitFallback = () => (fallback ??= createHouseKit());
  const lantern = options.lantern ?? kitFallback().lantern;
  const facePut = options.facePut ?? kitFallback().facePut;
  const kitAt = options.kitAt ?? kitFallback().kitAt;
  const brazierProp = options.brazierProp ?? (() => {});
  const warmColor = options.warmColor ?? DEFAULT_WARM;
  const addSite = options.addSite ?? (() => {});

  const front = facePut(0, 0, 0);
  const setDown = (K, rng, u, v, ry, prop, y) => placeInTown(kitAt, K, rng, { u, v, ry, prop, y });

  function lanternSite(K, u, v, y) {
    const [x, z] = K.f.world(u, v);
    addSite({ space: K.sp.id, type: 'light', kind: 'lantern', x, y, z, rate: 0 });
  }

  function lanternLight(K, u, v, y) {
    lanternSite(K, u, v, K.Y(u, v) + y);
  }

  function wayLanterns(kit, rng, plan, pts, width, step, souk, lamps) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [u0, v0] = pts[i];
      const [u1, v1] = pts[i + 1];
      const len = Math.hypot(u1 - u0, v1 - v0);
      const du = (u1 - u0) / len;
      const dv = (v1 - v0) / len;
      let side = rng() < 0.5 ? 1 : -1;
      for (let t = step / 2; t < len; t += step * (0.8 + rng() * 0.4), side = -side) {
        const outU = -dv * side;
        const outV = du * side;
        const u = u0 + du * t;
        const v = v0 + dv * t;
        if (souk) {
          setDown(kit, rng, u, v, townFacing(du, dv), kit => {
            kit.cloth.box(0, SOUK_Y + 0.6, 0, 0.03, 1.1, 0.03, IRON);
            lantern(kit, front, 0, SOUK_Y, warmColor);
          });
          lanternLight(kit, u, v, SOUK_Y);
          lamps.push([u, v]);
          continue;
        }
        const eu = u + outU * (width / 2);
        const ev = v + outV * (width / 2);
        if (plan.at(eu + outU * 1.2, ev + outV * 1.2) !== HOUSE) continue;
        setDown(kit, rng, eu, ev, townFacing(-outU, -outV), kit => lantern(kit, front, 0, LANTERN_Y, warmColor));
        lanternLight(kit, eu - outU * LANTERN_OUT, ev - outV * LANTERN_OUT, LANTERN_Y);
        lamps.push([eu - outU * 1.5, ev - outV * 1.5]);
      }
    }
  }

  function streetLanterns(K, rng, plan, lamps) {
    for (const s of plan.town.streets) wayLanterns(K, rng, plan, s.pts, s.w, LANTERN_STEP, s.souk, lamps);
    for (const l of plan.lines) {
      const step = l.kind === 'lane' && plan.town.districts.find(d => d.id === l.district).lamps;
      if (step) wayLanterns(K, rng, plan, l.pts, l.w, step, false, lamps);
    }
  }

  // A brazier on the ground, its light pooled on the street (`lamps`), or standing at height `raised` on a wall or tower,
  // whose light falls on no street.
  function brazier(K, rng, u, v, lamps, pool = false, raised = undefined) {
    const y = raised ?? K.Y(u, v);
    const [x, z] = K.f.world(u, v);
    setDown(K, rng, u, v, 0, brazierProp, y);
    addSite(brazierFire({ space: K.sp.id, x, y, z, pool }));
    if (raised === undefined) lamps.push([u, v]);
  }

  function squareBraziers(K, rng, plan, lamps) {
    for (const sq of plan.town.squares)
      for (const s of [-1, 1]) brazier(K, rng, sq.u + s * (sq.r ? sq.r * 0.75 : sq.w / 2 - 4), sq.v, lamps);
    for (const k of plan.town.kept)
      if (k.lit)
        for (const a of [-1, 0, 1])
          for (const b of [-1, 0, 1])
            if (a || b) brazier(K, rng, k.u + a * (k.w / 2 - COMPOUND_IN), k.v + b * (k.d / 2 - COMPOUND_IN), lamps);
  }

  function washSpot(K, u, v, nu, nv, lift, reach, up, strength) {
    const [x, z] = K.f.world(u, v);
    const [ox, oz] = K.f.world(u + nu, v + nv);
    const y = K.Y(u, v);
    return [x, y + lift, z, ox - x, oz - z, reach, up, lift, strength];
  }

  function keepLights(kit, rng, lamps) {
    const k = kit.p.keep;
    const halfWide = k.w / 2;
    const halfDeep = k.d / 2;
    const out = 0.85;
    const spots = [];
    for (const [u0, v0, u1, v1, outU, outV, gate] of [
      [-halfWide, -halfDeep, halfWide, -halfDeep, 0, -1, true],
      [halfWide, -halfDeep, halfWide, halfDeep, 1, 0],
      [halfWide, halfDeep, -halfWide, halfDeep, 0, 1],
      [-halfWide, halfDeep, -halfWide, -halfDeep, -1, 0],
    ]) {
      const len = Math.hypot(u1 - u0, v1 - v0);
      const n = Math.max(1, Math.round(len / KEEP_LAMP_STEP));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const u = k.u + u0 + (u1 - u0) * t + outU * out;
        const v = k.v + v0 + (v1 - v0) * t + outV * out;
        if (gate && Math.abs(t - 0.5) * len < KEEP_GATE + 2.5) continue;
        setDown(kit, rng, u, v, townFacing(outU, outV), kit => lantern(kit, front, 0, LANTERN_Y + 0.6, warmColor));
        lanternLight(kit, u + outU * LANTERN_OUT, v + outV * LANTERN_OUT, LANTERN_Y + 0.6);
        lamps.push([u + outU * 1.5, v + outV * 1.5]);
        spots.push(...washSpot(kit, u + outU * 0.05, v + outV * 0.05, outU, outV, LANTERN_Y + 0.66, 5.5, 4.4, 1));
      }
    }
    for (const s of [-1, 1])
      spots.push(...washSpot(kit, k.u + s * (KEEP_GATE + 1.6), k.v - halfDeep - out - 0.05, 0, -1, 1.2, 4.6, 5.5, 1.5));
    kit.wash(
      spots,
      color(k.col).map((c, i) => c * warmColor[i] * KEEP_WASH),
    );
  }

  function doorLights(kit, rng, plan, lamps) {
    for (const { lamps: hung, fires } of kit.doors) {
      for (const [u, v, y, chain, rot] of hung) {
        setDown(
          kit,
          rng,
          u,
          v,
          rot,
          kit => {
            if (chain) kit.cloth.box(0, CHAIN, 0, 0.03, chain - CHAIN, 0.03, IRON);
            lantern(kit, front, 0, 0, warmColor);
          },
          y,
        );
        const du = Math.sin(rot);
        const dv = -Math.cos(rot);
        const pool = chain ? LANTERN_OUT : POOL_OUT;
        lanternSite(kit, u + du * LANTERN_OUT, v + dv * LANTERN_OUT, y);
        lamps.push([u + du * pool, v + dv * pool]);
      }
      for (const [u, v, raised] of fires) {
        if (raised !== undefined) {
          brazier(kit, rng, u, v, lamps, false, raised);
          continue;
        }
        const beyond = plan.index(u, v) < 0;
        if (!beyond && plan.at(u, v) === HOUSE) continue;
        brazier(kit, rng, u, v, lamps, beyond);
      }
    }
  }

  function hearthSmoke(K, rng, houses, hearths) {
    for (let k = 0; k < Math.min(hearths, houses.length); k++) {
      const s = houses[(rng() * houses.length) | 0];
      addSite({
        space: K.sp.id,
        type: 'smoke',
        x: s.x + (rng() - 0.5) * s.w * 0.5,
        y: s.y + s.h + 1.2,
        z: s.z + (rng() - 0.5) * s.d * 0.5,
        rate: 0.6 + rng() * 0.4,
        size: 1.2 + rng() * 0.8,
        heat: 0.15,
        dark: 0.2,
        thin: 0.6,
        hearth: true,
      });
    }
  }

  function townNight(K, rng, plan, houses) {
    const lamps = [];
    streetLanterns(K, rng, plan, lamps);
    squareBraziers(K, rng, plan, lamps);
    if (K.p.keep.wallLamps) keepLights(K, rng, lamps);
    doorLights(K, rng, plan, lamps);
    hearthSmoke(K, rng, houses, plan.town.hearths ?? HEARTHS);
    return lamps;
  }

  return { wayLanterns, streetLanterns, brazier, squareBraziers, washSpot, keepLights, doorLights, hearthSmoke, townNight };
}

/**
 * Packs a town's street flames (lanterns and braziers) and a seeded sample of lit upper windows into a flat
 * `[x, y, z, ...]` Float32Array for distant night-light rendering beyond detailed house range.
 * @param {{ fx: Array<object>, houses: Array<[object, any]> }} city - Completed city pass data.
 * @returns {Float32Array} World-space light coordinates `[x0, y0, z0, ...]`.
 */
export function distantTownLights(city) {
  const xyz = [];
  for (const flame of city.fx) if (flame.kind === 'lantern' || flame.kind === 'brazier') xyz.push(flame.x, flame.y, flame.z);
  for (const [spec] of city.houses) {
    const rng = mulberry32(spec.seed);
    if (rng() >= spec.litP) continue;
    const bays = baysOf(spec.w);
    const bay = ((Math.floor(rng() * bays) + 0.5) / bays - 0.5) * spec.w;
    const front = spec.d / 2 + 0.12;
    const c = Math.cos(spec.rot);
    const s = Math.sin(spec.rot);
    xyz.push(spec.x + c * bay + s * front, spec.y + spec.h - 1.5, spec.z - s * bay + c * front);
  }
  return new Float32Array(xyz);
}
