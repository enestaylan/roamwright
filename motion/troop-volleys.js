/**
 * Worker-safe ballistic volley state pool in flat typed arrays. Tracks arrow and javelin
 * launches between opposing troops, parabolic arc flight (`sampleBallisticArc`), ground-stick
 * duration, and recycling with zero Three.js dependencies and zero per-frame allocations.
 * @module
 */

import { clamp } from '../math/scalar.js';
import { sampleBallisticArc } from './ballistic-arc.js';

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

const DEFAULT_SADDLE = 1.2;
const DEFAULT_UNSEEN = -1;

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
 * @returns {{ reset: () => void, launch: Function, sample: Function, getLiveCount: () => number }}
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
    stuck = new Uint8Array(pool),
    active = new Uint8Array(pool);
  let cursor = 0,
    liveCount = 0;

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
        const idx = cursor;
        cursor = (cursor + 1) % pool;
        if (!active[idx]) liveCount++;
        active[idx] = 1;
        stuck[idx] = 0;
        fx[idx] = sx;
        fy[idx] = sy;
        fz[idx] = sz;
        tx[idx] = ex;
        ty[idx] = ey;
        tz[idx] = ez;
        t0[idx] = t + rng() * 0.28;
        dur[idx] = flight;
        landYaw[idx] = Math.atan2(ex - sx, ez - sz);
        const vyEnd = (ey - sy) / flight - 0.5 * gravity * flight;
        landPitch[idx] = -Math.atan2(vyEnd, horiz / flight);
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
        if (age > flight + stick) {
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
        if (onDraw) onDraw(i, px, py, pz, yaw, pitch);
      }
      liveCount = stillLive;
      return liveCount;
    },
  };
}
