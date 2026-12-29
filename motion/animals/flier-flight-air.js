/**
 * Ambient air life across a land: grid-anchored day and night insect/hunter swarms near the viewer, site-bound flocks (harbour
 * gulls, coastal birds) gated by distance, and a daytime soaring kettle that drifts slowly toward the viewer.
 * Worker-safe arithmetic only (no Three.js dependency) and zero per-frame allocations.
 *
 * ```js
 * const anchors = new Float32Array(12),
 *   moths = createSwarm({ shape: bindFlierShape(mothBody()), time: { value: 0 }, count: 12, manner: 'hop', anchors, random: mulberry32(3) });
 * const tick = createLandAirFlight({ hash: createHash(5), ground: groundAt, swarms: [{ anchors, up: 1.2, night: true, swarm: moths }] });
 * tick(eye.x, eye.y, eye.z, seconds, dt, 1); // each frame: the viewer, the time and how much of the night there is
 * ```
 *
 * @level place
 * @need butterflies by day and moths by night wherever the visitor goes
 * @module
 */

import { createHash } from '../../math/numbers/random.js';

const DEFAULT_HASH = createHash(0);

/**
 * Fits `spots` jittered grid cell anchors nearest `(cx, cz)` and writes `(x, surface(x, z) + swarm.up, z)` into each swarm's
 * anchor buffer so swarms stay rooted to ground spots as the viewer walks past them.
 *
 * @param {number} cx Viewer x coordinate in metres.
 * @param {number} cz Viewer z coordinate in metres.
 * @param {object} options
 * @param {number} [options.cell=36] Grid cell spacing in metres.
 * @param {number} [options.spots=4] Number of nearby grid spots (up to 4 surrounding cells).
 * @param {(jx: number, jz: number, seed: number) => number} [options.hash] Deterministic `[0, 1)` grid hash.
 * @param {number} [options.seedX=71] Hash seed for x jitter inside a cell.
 * @param {number} [options.seedZ=72] Hash seed for z jitter inside a cell.
 * @param {(x: number, z: number) => number} options.surface Surface height sampler in metres (typically `Math.max(ground, water)`).
 * @param {Array<{ anchors: Float32Array, up: number }>} options.swarms Swarms receiving the fitted anchor positions.
 */
export function fitGridSpots(cx, cz, { cell = 36, spots = 4, hash = DEFAULT_HASH, seedX = 71, seedZ = 72, surface, swarms }) {
  const ix = Math.floor(cx / cell),
    iz = Math.floor(cz / cell),
    fx = cx / cell - ix < 0.5 ? -1 : 1,
    fz = cz / cell - iz < 0.5 ? -1 : 1;
  for (let k = 0; k < spots; k++) {
    const jx = ix + (k & 1 ? fx : 0),
      jz = iz + (k & 2 ? fz : 0),
      x = (jx + 0.2 + 0.6 * hash(jx, jz, seedX)) * cell,
      z = (jz + 0.2 + 0.6 * hash(jx, jz, seedZ)) * cell,
      y = surface(x, z);
    for (let swarmIndex = 0; swarmIndex < swarms.length; swarmIndex++) {
      const a = swarms[swarmIndex].anchors;
      a[k * 3] = x;
      a[k * 3 + 1] = y + swarms[swarmIndex].up;
      a[k * 3 + 2] = z;
    }
  }
}

/**
 * Per-frame controller for a land's air life: grid-anchored day/night swarms near the ground, distance-gated site flocks, and an
 * optional daytime soaring kettle drifting after the viewer.
 *
 * @param {object} options
 * @param {number} [options.cell=36] Grid cell size in metres for swarm anchors.
 * @param {number} [options.spots=4] Grid anchor count per swarm.
 * @param {number} [options.refit=0.5] Seconds between refitting grid anchors to the viewer's cell.
 * @param {number} [options.close=60] Height above ground in metres beyond which low swarms hide.
 * @param {number} [options.dusk=0.25] Night-factor threshold separating daytime and nighttime fliers.
 * @param {(jx: number, jz: number, seed: number) => number} options.hash Deterministic `[0, 1)` grid hash.
 * @param {number} [options.seedX=71] Grid jitter x hash seed.
 * @param {number} [options.seedZ=72] Grid jitter z hash seed.
 * @param {(x: number, z: number) => number} options.ground Terrain height sampler in metres.
 * @param {number} [options.waterLevel=0] Water surface elevation in metres.
 * @param {Array<{ anchors: Float32Array, up: number, night: boolean, swarm: { mesh: { visible: boolean }, update: (t: number) => void } }>} [options.swarms=[]]
 * @param {Array<{ flock: { mesh: { visible: boolean }, update: Function }, x: number, y: number, z: number, wide: number, height?: number, airspeed?: number, reach?: number }>} [options.sites=[]]
 * @param {number} [options.siteReach=1400] Default visibility distance in metres for site flocks.
 * @param {number} [options.siteHeight=6] Default vertical spread in metres for site flocks.
 * @param {number} [options.siteAirspeed=9] Default airspeed in metres per second for site flocks.
 * @param {{ flock: { mesh: { visible: boolean }, update: Function }, up: [number, number], wide: number, airspeed: number, follow: number, lost: number, x?: number, z?: number } | null} [options.kettle=null]
 * @returns {(cx: number, cy: number, cz: number, t: number, dt: number, night: number) => void}
 */
export function createLandAirFlight({
  cell = 36,
  spots = 4,
  refit = 0.5,
  close = 60,
  dusk = 0.25,
  hash = DEFAULT_HASH,
  seedX = 71,
  seedZ = 72,
  ground,
  waterLevel = 0,
  swarms = [],
  sites = [],
  siteReach = 1400,
  siteHeight = 6,
  siteAirspeed = 9,
  kettle = null,
}) {
  const surface = (x, z) => Math.max(ground(x, z), waterLevel);
  const spotOpts = { cell, spots, hash, seedX, seedZ, surface, swarms };
  let lastRefit = -1,
    vx = kettle?.x ?? 0,
    vz = kettle?.z ?? 0;

  return function tickLandAir(cx, cy, cz, t, dt, night) {
    const low = cy - ground(cx, cz) < close;
    if (low && (t - lastRefit > refit || t < lastRefit)) {
      lastRefit = t;
      fitGridSpots(cx, cz, spotOpts);
    }
    for (let h = 0; h < sites.length; h++) {
      const site = sites[h],
        shown = Math.hypot(cx - site.x, cz - site.z) < (site.reach ?? siteReach);
      site.flock.mesh.visible = shown;
      if (shown) site.flock.update(site.x, site.y, site.z, site.wide, site.height ?? siteHeight, t, site.airspeed ?? siteAirspeed);
    }
    if (kettle) {
      kettle.flock.mesh.visible = night < dusk;
      if (kettle.flock.mesh.visible) {
        const k = Math.hypot(cx - vx, cz - vz) > kettle.lost ? 1 : Math.min(1, dt * kettle.follow);
        vx += (cx - vx) * k;
        vz += (cz - vz) * k;
        kettle.flock.update(vx, surface(vx, vz) + kettle.up[0], vz, kettle.wide, kettle.up[1] / 2, t, kettle.airspeed);
      }
    }
    for (let s = 0; s < swarms.length; s++) {
      const swarm = swarms[s],
        shown = low && swarm.night === night > dusk;
      swarm.swarm.mesh.visible = shown;
      if (shown) swarm.swarm.update(t);
    }
  };
}
