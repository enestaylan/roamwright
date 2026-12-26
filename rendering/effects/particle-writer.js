/**
 * Writes new particles into the buffers the graphics card reads, only those that changed.
 *
 * @level matter
 * @module
 */

import * as THREE from 'three';

/**
 * Write, reset and upload particle rings against the same clock as their shaders.
 *
 * @param {object} options
 * @param {() => number} options.elapsed The particles' clock, seconds.
 * @param {object} options.fxU The uniforms the particles' shaders share; `uTime` is that clock.
 * @param {() => number} options.random A number from 0 to 1.
 * @param {(particle: object, out: THREE.Vector2) => boolean} options.verticalBounds Whether a particle is held between a floor and a
 *   ceiling, which it writes to `out`, metres.
 * @returns {object} `spawn`, the record to fill in for the next particle; `pSpawn(pool)`, which sends it out; `pFlush()` once a frame;
 *   and `pReset()`, which clears them all.
 */
export function createParticleWriter({ elapsed, fxU, random, verticalBounds }) {
  const interval = new THREE.Vector2();
  // The particle pSpawn sends out next, set field by field by its caller: pSpawn is too long for the engine to take into its callers,
  // and the numbers it was passed as arguments were made anew at every call, sixteen a particle. Place, velocity, life (seconds),
  // size, colour, drag and gravity are set for every particle; e1, e2 and e3 only where they differ from what pSpawn puts back:
  // additive pool: kind (0 glow, 1 flame, 2 ember), large burst glare reduction (1 on), how hard the wind pushes it;
  // alpha pool: opacity (negative for dust and vapour, lit evenly as the ground is, without smoke's dark heart), heat (orange light from a fire beneath), how
  // hard the wind pushes it (negative, with a negative opacity, for vapour, which is never drawn below `vapourFloor`).
  const spawn = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0, r: 0, g: 0, b: 0, drag: 0, grav: 0, e1: NaN, e2: 0, e3: 0 };
  // Sends out the particle set in `spawn` from pool s, and puts its e1 (NaN: the pool's own, 0 additive, 0.5 alpha), e2 and e3 back.
  function pSpawn(system) {
    const particle = spawn,
      i = system.head,
      threeAt = i * 3,
      fourAt = i * 4;
    system.head = i + 1 === system.cap ? 0 : i + 1;
    if (system.head === 0) system.wrapped = true;
    if (system.bounds) {
      const enclosed = verticalBounds(particle, interval);
      system.bounds[2 * i] = enclosed ? interval.x : 0;
      system.bounds[2 * i + 1] = enclosed ? interval.y : 0;
    }
    system.pos[threeAt] = particle.x;
    system.pos[threeAt + 1] = particle.y;
    system.pos[threeAt + 2] = particle.z;
    system.vel[threeAt] = particle.vx;
    system.vel[threeAt + 1] = particle.vy;
    system.vel[threeAt + 2] = particle.vz;
    const time = elapsed();
    system.dat[fourAt] = time;
    system.dat[fourAt + 1] = particle.life;
    // Use the birth and lifetime the shader receives, including float32 rounding.
    system.cycleEnd = Math.max(system.cycleEnd, system.dat[fourAt] + system.dat[fourAt + 1]);
    if (system.head === 0) {
      system.previousCycleEnd = system.cycleEnd;
      system.cycleEnd = -Infinity;
    }
    if (time + particle.life > system.until) system.until = time + particle.life;
    system.dat[fourAt + 2] = particle.size;
    system.dat[fourAt + 3] = particle.grav;
    system.col[fourAt] = particle.r;
    system.col[fourAt + 1] = particle.g;
    system.col[fourAt + 2] = particle.b;
    system.col[fourAt + 3] = particle.drag;
    system.sed[fourAt] = random();
    system.sed[fourAt + 1] = Number.isNaN(particle.e1) ? (system.add ? 0 : 0.5) : particle.e1;
    system.sed[fourAt + 2] = particle.e2;
    system.sed[fourAt + 3] = particle.e3;
    particle.e1 = NaN;
    particle.e2 = particle.e3 = 0;
    if (i < system.lo) system.lo = i;
    if (i > system.hi) system.hi = i;
    system.dirty = true;
  }
  // A clock moving backwards would bring particles from a later cue back to life. Forget both laps of the ring.
  function pReset(system) {
    system.head = 0;
    system.cycleEnd = system.previousCycleEnd = system.until = -Infinity;
    system.lo = system.cap;
    system.hi = -1;
    system.dirty = system.wrapped = system.pts.visible = false;
    system.pts.geometry.instanceCount = 0;
  }
  // Uploads the parts of a particle system's buffers that changed this frame, and draws the system only while a particle lives.
  // After many steps without a draw, upload the whole pool once. Only the last step's dirty range would otherwise remain.
  function pFlush(system, whole = false) {
    system.pts.visible = elapsed() < system.until;
    // All slots at or beyond the write head are from the previous lap of the ring.
    // Keep their original blend order until even its longest-lived particle has expired.
    system.pts.geometry.instanceCount = Math.fround(fxU.uTime.value) <= system.previousCycleEnd ? system.cap : system.head;
    if (!system.dirty && !whole) return;
    for (let k = 0; k < system.attrs.length; k++) {
      const attribute = system.attrs[k];
      attribute.clearUpdateRanges();
      if (!whole && !system.wrapped)
        attribute.addUpdateRange(system.lo * attribute.itemSize, (system.hi - system.lo + 1) * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    system.dirty = false;
    system.wrapped = false;
    system.lo = 1e9;
    system.hi = -1;
  }

  return { pFlush, pReset, pSpawn, spawn };
}
