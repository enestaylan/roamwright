/**
 * Worker-safe ballistic volley state pool in flat typed arrays. Tracks arrow and javelin
 * launches between opposing troops, volleys loosed on command (a crossbow line's quarrels, each
 * at a man of its own), parabolic arc flight (`sampleBallisticArc`), ground-stick duration, and
 * recycling with zero Three.js dependencies and zero per-frame allocations.
 *
 * ```js
 * const volleys = createVolleyState({ pool: 200 });
 * ```
 *
 * @level place
 * @need volleys of arrows between two hosts
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { sampleBallisticArc } from '../physics/ballistic-arc.js';

/** Default ballistic volley pool size, range, flight speed, gravity, and ground stick duration. */
export const TROOP_VOLLEY_DEFAULTS = {
  pool: 96,
  minDist: 12,
  maxDist: 125,
  viewDist: 260,
  gravity: 16.5,
  speed: 24,
  stick: 1.6,
};

/**
 * Defaults of a volley loosed on command (`loose`): a crossbow's quarrels, flat and fast at the body. Speed (m/s), the aim's
 * height over the target's ground and the shooter's release over its own (metres), how far a shaft strays from its aim
 * (metres), how long the shooters' release is spread over (seconds), and the shaft's length as a share of an arrow's.
 */
export const TROOP_LOOSE_DEFAULTS = Object.freeze({ speed: 46, height: 1.2, release: 1.4, stray: 0.18, spread: 0.3, length: 0.32 });

const DEFAULT_SADDLE = 1.2;
const DEFAULT_UNSEEN = -1;
// the shortest flight a loosed shaft is given (seconds), so a shot at a man a step away still crosses the gap
const LOOSE_SHORTEST_FLIGHT = 0.06;

function makeArcVec() {
  return {
    x: 0,
    y: 0,
    z: 0,
    set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
      return this;
    },
    lerpVectors(a, b, alpha) {
      this.x = a.x + (b.x - a.x) * alpha;
      this.y = a.y + (b.y - a.y) * alpha;
      this.z = a.z + (b.z - a.z) * alpha;
      return this;
    },
  };
}

const _arcFrom = makeArcVec();
const _arcTo = makeArcVec();
const _arcPos = makeArcVec();
const _arcNext = makeArcVec();
const _launchResult = { fired: 0, x: 0, y: 0, z: 0 };

/**
 * Creates a worker-safe ballistic volley state pool in flat typed arrays.
 *
 * @param {object} [options]
 * @param {number} [options.pool=96] Maximum simultaneous projectiles in the pool.
 * @param {number} [options.gravity=16.5] Arc gravity acceleration (m/s^2).
 * @param {number} [options.speed=24] Nominal horizontal flight speed (m/s).
 * @param {number} [options.stick=1.6] Seconds a landed shaft remains visible before recycling.
 * @param {number} [options.saddle=1.2] Mounted shooter height offset above ground (metres).
 * @param {number} [options.unseen=-1] Hidden `home` sentinel skipped when choosing shooters or targets.
 * @returns {{ reset: () => void, launch: Function, loose: Function, sample: Function, getLiveCount: () => number }}
 */
export function createVolleyState({
  pool = TROOP_VOLLEY_DEFAULTS.pool,
  gravity = TROOP_VOLLEY_DEFAULTS.gravity,
  speed = TROOP_VOLLEY_DEFAULTS.speed,
  stick = TROOP_VOLLEY_DEFAULTS.stick,
  saddle = DEFAULT_SADDLE,
  unseen = DEFAULT_UNSEEN,
} = {}) {
  const fx = new Float32Array(pool),
    fy = new Float32Array(pool),
    fz = new Float32Array(pool),
    tx = new Float32Array(pool),
    ty = new Float32Array(pool),
    tz = new Float32Array(pool),
    t0 = new Float32Array(pool),
    dur = new Float32Array(pool),
    landYaw = new Float32Array(pool),
    landPitch = new Float32Array(pool),
    length = new Float32Array(pool).fill(1),
    stuck = new Uint8Array(pool),
    struck = new Uint8Array(pool), // 1 for a shaft that ends in a body: gone on arrival, not left standing in the air
    active = new Uint8Array(pool);
  let cursor = 0,
    liveCount = 0,
    taken = new Uint8Array(0); // the targets a command volley has given a shooter already, grown to the largest list

  // Puts one shaft in flight from (sx, sy, sz) to (ex, ey, ez), leaving at `t0At` and taking `flight` seconds.
  function addShaft(sx, sy, sz, ex, ey, ez, t0At, flight, size, endsInBody) {
    const idx = cursor;
    cursor = (cursor + 1) % pool;
    if (!active[idx]) liveCount++;
    active[idx] = 1;
    stuck[idx] = 0;
    struck[idx] = endsInBody ? 1 : 0;
    length[idx] = size;
    fx[idx] = sx;
    fy[idx] = sy;
    fz[idx] = sz;
    tx[idx] = ex;
    ty[idx] = ey;
    tz[idx] = ez;
    t0[idx] = t0At;
    dur[idx] = flight;
    const horiz = Math.hypot(ex - sx, ez - sz);
    landYaw[idx] = Math.atan2(ex - sx, ez - sz);
    const vyEnd = (ey - sy) / flight - 0.5 * gravity * flight;
    landPitch[idx] = -Math.atan2(vyEnd, horiz / flight);
  }

  return {
    getLiveCount: () => liveCount,
    reset() {
      active.fill(0);
      stuck.fill(0);
      liveCount = 0;
    },
    launch(fromTroop, toTroop, groundAt, t, rng) {
      _launchResult.fired = 0;
      const shooters = fromTroop.list,
        targets = toTroop.list;
      if (!shooters.length || !targets.length) return _launchResult;
      const count = fromTroop.ranged ? 10 + ((rng() * 6) | 0) : 6 + ((rng() * 5) | 0);
      let fired = 0,
        sumX = 0,
        sumY = 0,
        sumZ = 0;
      for (let n = 0; n < count; n++) {
        const sIdx = fromTroop.ranged
          ? (rng() * shooters.length) | 0
          : Math.min(shooters.length - 1, ((0.35 + rng() * 0.65) * shooters.length) | 0);
        const shooter = shooters[sIdx];
        if (shooter.fall || shooter.home === unseen) continue;
        const target = targets[(rng() * targets.length) | 0];
        if (target.home === unseen) continue;
        const sx = shooter.ax,
          sz = shooter.az,
          sy = groundAt(sx, sz) + (shooter.mounted ? saddle + 1.45 : (shooter.lift || 0) + 1.55); // a shooter on a roof shoots from it
        const ex = target.ax + (rng() - 0.5) * 4.5,
          ez = target.az + (rng() - 0.5) * 4.5,
          ey = groundAt(ex, ez) + (target.mounted ? 0 : target.lift || 0) + 0.15;
        const horiz = Math.hypot(ex - sx, ez - sz);
        if (horiz < 8) continue;
        const flight = clamp(horiz / (speed * (0.88 + rng() * 0.24)), 0.45, 2.8);
        addShaft(sx, sy, sz, ex, ey, ez, t + rng() * 0.28, flight, 1, false);
        sumX += (sx + ex) * 0.5;
        sumY += (sy + ey) * 0.5 + 3;
        sumZ += (sz + ez) * 0.5;
        fired++;
      }
      _launchResult.fired = fired;
      if (fired > 0) {
        _launchResult.x = sumX / fired;
        _launchResult.y = sumY / fired;
        _launchResult.z = sumZ / fired;
      }
      return _launchResult;
    },
    /**
     * Looses one volley on command: each standing shooter one shaft at a target of its own (the nearest not yet taken), aimed
     * at the body and flying flat and fast as a crossbow's quarrel, at most `shots` of them. Each target struck is told when
     * its shaft arrives (`onStrike(member, seconds)`), and the shaft is gone with it. Fallen, falling and hidden members
     * neither shoot nor are shot.
     *
     * @param {object[]} shooters Members loosing (`ax`, `az`, `lift`, `fall`, `home`).
     * @param {object[]} targets Members shot at, from one troop or several.
     * @param {(x: number, z: number) => number} groundAt Ground height sampler.
     * @param {number} t Simulation time of the command (s).
     * @param {() => number} rng Random source in [0, 1).
     * @param {Partial<typeof TROOP_LOOSE_DEFAULTS> & { shots?: number }} [options]
     * @param {((member: object, seconds: number) => void)|null} [onStrike] Told of each target struck and when.
     * @returns {{ fired: number, x: number, y: number, z: number }} How many were loosed and their middle (shared result).
     */
    loose(shooters, targets, groundAt, t, rng, options = {}, onStrike = null) {
      const { speed: looseSpeed, height, release, stray, spread, length: size } = { ...TROOP_LOOSE_DEFAULTS, ...options },
        shots = options.shots ?? Infinity;
      if (taken.length < targets.length) taken = new Uint8Array(targets.length);
      taken.fill(0, 0, targets.length);
      let fired = 0,
        sumX = 0,
        sumY = 0,
        sumZ = 0;
      for (let n = 0; n < shooters.length && fired < shots; n++) {
        const shooter = shooters[n];
        if (shooter.fall || shooter.fallAt !== undefined || shooter.home === unseen) continue;
        let best = -1,
          bestDist = Infinity;
        for (let k = 0; k < targets.length; k++) {
          const target = targets[k];
          if (taken[k] || target.fall || target.fallAt !== undefined || target.home === unseen) continue;
          const dist = Math.hypot(target.ax - shooter.ax, target.az - shooter.az);
          if (dist < bestDist) {
            bestDist = dist;
            best = k;
          }
        }
        if (best < 0) break;
        taken[best] = 1;
        const target = targets[best],
          sx = shooter.ax,
          sz = shooter.az,
          sy = groundAt(sx, sz) + (shooter.lift || 0) + release,
          ex = target.ax + (rng() - 0.5) * 2 * stray,
          ez = target.az + (rng() - 0.5) * 2 * stray,
          ey = groundAt(target.ax, target.az) + (target.lift || 0) + height + (rng() - 0.5) * stray,
          flight = Math.max(LOOSE_SHORTEST_FLIGHT, Math.hypot(ex - sx, ez - sz) / looseSpeed),
          leaves = t + rng() * spread;
        addShaft(sx, sy, sz, ex, ey, ez, leaves, flight, size, true);
        if (onStrike) onStrike(target, leaves + flight);
        sumX += (sx + ex) * 0.5;
        sumY += (sy + ey) * 0.5;
        sumZ += (sz + ez) * 0.5;
        fired++;
      }
      _launchResult.fired = fired;
      if (fired > 0) {
        _launchResult.x = sumX / fired;
        _launchResult.y = sumY / fired;
        _launchResult.z = sumZ / fired;
      }
      return _launchResult;
    },
    sample(t, onImpact, onDraw) {
      if (!liveCount) return 0;
      let stillLive = 0;
      for (let i = 0; i < pool; i++) {
        if (!active[i]) continue;
        const age = t - t0[i];
        if (age < 0) {
          stillLive++;
          continue;
        }
        const flight = dur[i];
        if (age > flight + (struck[i] ? 0 : stick)) {
          active[i] = 0;
          continue;
        }
        stillLive++;
        let px, py, pz, yaw, pitch;
        if (age < flight) {
          const phase = age / flight;
          _arcFrom.set(fx[i], fy[i], fz[i]);
          _arcTo.set(tx[i], ty[i], tz[i]);
          sampleBallisticArc(_arcPos, _arcFrom, _arcTo, phase, flight, gravity);
          sampleBallisticArc(_arcNext, _arcFrom, _arcTo, Math.min(1, phase + 0.03), flight, gravity);
          px = _arcPos.x;
          py = _arcPos.y;
          pz = _arcPos.z;
          const dx = _arcNext.x - px,
            dy = _arcNext.y - py,
            dz = _arcNext.z - pz;
          yaw = Math.atan2(dx, dz);
          pitch = -Math.atan2(dy, Math.hypot(dx, dz) || 1e-4);
        } else {
          if (!stuck[i]) {
            stuck[i] = 1;
            if (onImpact) onImpact(i, tx[i], ty[i], tz[i]);
          }
          px = tx[i];
          py = ty[i];
          pz = tz[i];
          yaw = landYaw[i];
          pitch = landPitch[i];
        }
        if (onDraw) onDraw(i, px, py, pz, yaw, pitch, length[i]);
      }
      liveCount = stillLive;
      return liveCount;
    },
  };
}
