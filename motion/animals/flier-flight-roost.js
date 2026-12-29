/**
 * Roosting, orbiting, gathering, and scattering behaviours for bird flocks over landmarks, plus hearth chimney smoke selection
 * from building roofs. Worker-safe arithmetic only (no Three.js dependency) and zero per-frame allocations.
 *
 * ```js
 * const flock = { mesh: new THREE.Group(), update() {}, reach: height => height }; // a page's own is `createBirdFlock`'s
 * const crows = createFlockCloud(flock, { start: 120, ring: 40, gathered: 6, floor: 2, low: 5, wheel: 10 });
 * crows.show();
 * crows.gather();
 * crows.tick(dt, 0, 0, 0, 1); // each frame: about (0, 0, 0)
 * ```
 *
 * @level place
 * @need crows that wheel over a tower, settle on it and scatter at a noise
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * Attaches a frame-deduplicated `onBeforeRender` hook to a flock's mesh so it orbits a fixed landmark `(x, y, z)` once per
 * rendered frame even when drawn in multiple passes (shadow, reflection, main).
 *
 * @param {{ mesh: { onBeforeRender: Function }, update: Function, f?: number }} flock A flock (`createBirdFlock`, `createFlock`).
 * @param {object} options
 * @param {number} options.x Orbit centre x in metres.
 * @param {number} options.y Orbit centre altitude in metres.
 * @param {number} options.z Orbit centre z in metres.
 * @param {number} options.radius Orbit radius in metres.
 * @param {number} options.height Vertical spread in metres.
 * @param {number} [options.timeScale=1] Multiplier applied to `elapsed()`.
 * @param {number} [options.airspeed=0] Optional constant airspeed in metres per second.
 * @param {() => number} options.elapsed World clock in seconds.
 * @param {() => number} options.frame Monotonic frame counter.
 * @param {number} [options.showNear=Infinity] Optional maximum metres from `lens` within which the flock updates and draws
 *   (beyond this distance it is cleared while `onBeforeRender` keeps polling so the flock returns when approached).
 * @param {{ position: { x: number, y: number, z: number } } | null} [options.lens=null] Camera checked against `showNear`.
 * @returns {object} The flock's mesh.
 */
export function bindFlockOrbit(
  flock,
  { x, y, z, radius, height, timeScale = 1, airspeed = 0, elapsed, frame, showNear = Infinity, lens = null },
) {
  const nearSq = Number.isFinite(showNear) && lens ? showNear * showNear : Infinity;
  flock.mesh.onBeforeRender = () => {
    const current = frame();
    if (flock.f !== current) {
      flock.f = current;
      if (nearSq < Infinity) {
        const at = lens.position,
          dx = x - at.x,
          dy = y - at.y,
          dz = z - at.z;
        if (dx * dx + dy * dy + dz * dz > nearSq) {
          flock.clear();
          return;
        }
      }
      if (airspeed > 0) flock.update(x, y, z, radius, height, elapsed() * timeScale, airspeed);
      else flock.update(x, y, z, radius, height, elapsed() * timeScale);
    }
  };
  return flock.mesh;
}

/**
 * Lets a flock that stands at its perches wheel over the middle of them when it is put up, and come back.
 *
 * @param {object} flock A flock made with those `perches` (`createBirdFlock`).
 * @param {Array<{ x: number, y: number, z: number }>} perches Where its birds stand.
 * @param {object} options
 * @param {() => number} options.elapsed World clock in seconds.
 * @param {() => number} options.frame Monotonic frame counter.
 * @param {{ position: { x: number, y: number, z: number } }} options.lens The camera.
 * @param {number} [options.up=9] Metres over the middle of their perches at which they wheel.
 * @param {number} [options.wide=16] Radius of their circle in metres.
 * @param {number} [options.range=260] Metres from the camera beyond which they are not drawn.
 * @param {number} [options.airspeed=9] Metres per second.
 * @returns {object} The flock's mesh.
 */
export function bindRoost(flock, perches, { elapsed, frame, lens, up = 9, wide = 16, range = 260, airspeed = 9 }) {
  const middle = axis => perches.reduce((sum, perch) => sum + perch[axis], 0) / perches.length,
    over = { x: middle('x'), y: middle('y') + up, z: middle('z') };
  return bindFlockOrbit(flock, { ...over, radius: wide, height: 2, airspeed, elapsed, frame, showNear: range, lens });
}

/**
 * State machine for a gathering and scattering cloud of birds (e.g. crows wheeling high, closing into a ring, descending into a
 * tight swirl above a floor clearance, and scattering wide).
 *
 * @param {{ mesh: { visible: boolean }, update: Function, reach: (height: number) => number }} flock A flock (`createBirdFlock`, `createFlock`).
 * @param {object} config
 * @param {number} config.start Initial wheeling radius in metres.
 * @param {number} config.ring Gathered wheeling radius in metres.
 * @param {number} config.gathered Tight descending swirl radius in metres.
 * @param {number} config.floor Minimum metres above ground for the lowest birds when gathered low.
 * @param {number} config.low Airspeed in metres per second when tightly gathered.
 * @param {number} config.wheel Airspeed in metres per second when wheeling wide.
 * @param {number} [config.aloft=90] Altitude above ground in metres when wheeling beyond 100 m radius.
 * @param {number} [config.midHeight=24] Altitude above ground in metres at intermediate radii (10 to 100 m).
 * @param {number} [config.startHeight] Altitude above the ground before the first cue, for example a cloud low on the horizon.
 * @param {number} [config.spread=0.22] Vertical spread as a share of the current radius.
 * @param {number} [config.ease=0.9] Exponential approach rate per second between states.
 * @param {number} [config.scatterRadius=400] Target radius in metres on `scatter()`.
 * @returns {{ show: () => void, gather: () => void, descend: () => void, scatter: () => void, hide: () => void, tick: (dt: number, x: number, ground: number, z: number, elapsed: number) => void }}
 */
export function createFlockCloud(
  flock,
  { start, ring, gathered, floor, low, wheel, aloft = 90, midHeight = 24, startHeight, spread = 0.22, ease = 0.9, scatterRadius = 400 },
) {
  flock.mesh.visible = false;
  const height = w => (w < 10 ? floor + flock.reach(w * spread) : w > 100 ? aloft : midHeight);
  const initialHeight = startHeight ?? height(start);
  let wide = start,
    want = start,
    high = initialHeight,
    wantHeight = initialHeight;
  return {
    show() {
      flock.mesh.visible = true;
    },
    gather() {
      want = ring;
      wantHeight = height(ring);
    },
    descend() {
      want = gathered;
      wantHeight = height(gathered);
    },
    scatter() {
      want = scatterRadius;
      wantHeight = height(scatterRadius);
    },
    hide() {
      flock.mesh.visible = false;
      wide = want = start;
      high = wantHeight = initialHeight;
    },
    tick(dt, x, ground, z, elapsed) {
      if (!flock.mesh.visible) return;
      const step = Math.min(1, dt * ease);
      wide += (want - wide) * step;
      high += (wantHeight - high) * step;
      flock.update(x, ground + high, z, wide, wide * spread, elapsed, lerp(low, wheel, sstep(3, 40, wide)));
    },
  };
}

/**
 * Picks hearth smoke emitter sites from a list of building roof boxes (`{ x, y, z, sx, sy, sz }`), consuming the caller's RNG
 * stream in fixed order (`index`, `dx`, `dz`, `rate`, `size`).
 *
 * @param {Array<{ x: number, y: number, z: number, sx: number, sy: number, sz: number }>} roofs Candidate roof boxes.
 * @param {object} options
 * @param {() => number} options.random Seeded `[0, 1)` random generator.
 * @param {number} [options.count=24] Number of chimney sites to emit.
 * @param {number} [options.lift=3.3] Metres above the roof top (`y + sy`) for the smoke source.
 * @param {[number, number]} [options.rate=[1.1, 0.5]] Base and random range for emission rate.
 * @param {[number, number]} [options.size=[3.0, 1.2]] Base and random range for plume size in metres.
 * @param {number} [options.dark=2.7] Smoke darkness factor.
 * @param {number} [options.heat=0.03] Thermal lift factor.
 * @param {number} [options.thin=0.3] Smoke opacity thinning factor.
 * @param {object[]} [options.out=[]] Destination array to append sites into.
 * @returns {object[]} The populated `out` array.
 */
export function pickHearthSites(
  roofs,
  { random: rng, count = 24, lift = 3.3, rate = [1.1, 0.5], size = [3.0, 1.2], dark = 2.7, heat = 0.03, thin = 0.3, out = [] },
) {
  for (let i = 0; i < count && roofs.length; i++) {
    const roof = roofs[(rng() * roofs.length) | 0];
    out.push({
      type: 'smoke',
      x: roof.x + (rng() - 0.5) * roof.sx * 0.5,
      y: roof.y + roof.sy + lift,
      z: roof.z + (rng() - 0.5) * roof.sz * 0.5,
      rate: rate[0] + rng() * rate[1],
      size: size[0] + rng() * size[1],
      dark,
      heat,
      thin,
      hearth: true,
    });
  }
  return out;
}
