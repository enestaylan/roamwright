/**
 * The air about a bird that stoops: a few short streaks that go by it, and a small feather it loses on the way. Nothing of it comes before the eye behind it.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';

const STREAKS = 16,
  ABOUT = [0.75, 2.3], // metres from the bird's middle at which they go by,
  ALONG = 7, // over so long a way, the bird in its middle,
  LONG = [0.35, 0.014], // each so long, and longer by so many seconds of its flight
  FAINT = 0.2,
  FEATHER = { seconds: 3.2, long: 0.085, wide: 0.02, after: 0.7, sinks: 0.9 }; // metres; how far it has folded its wings when one comes loose; metres a second it floats down at

function featherShape() {
  const { long, wide } = FEATHER,
    rows = 5,
    points = [],
    index = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      half = wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) ** 0.7;
    for (const side of [-1, 1]) points.push(side * half, 0.02 * Math.sin(t * Math.PI), (t - 0.5) * long);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/**
 * @param {THREE.Object3D} parent
 * @param {{ colour?: number, seed?: number }} [options] The feather's colour, as the bird's back.
 * @returns {{ update: (seconds: number, at: { x: number, y: number, z: number }, way: { vx: number, vy: number, vz: number }, stooping: number) => void, hide: () => void,
 *   dispose: () => void }} `update` takes where the bird is, how fast it goes, metres a second, and how far it has folded its wings, 0 to 1.
 */
export function createSlipstream(parent, { colour = 0x4d3828, seed = 7 } = {}) {
  const chance = mulberry32(seed),
    ends = new Float32Array(STREAKS * 6),
    shape = new THREE.BufferGeometry(),
    paint = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }),
    streaks = new THREE.LineSegments(shape, paint),
    down = new THREE.Mesh(featherShape(), new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide })),
    own = Array.from({ length: STREAKS }, () => ({
      turn: chance() * Math.PI * 2,
      off: ABOUT[0] + (ABOUT[1] - ABOUT[0]) * chance(),
      along: chance() * ALONG,
    })),
    way = new THREE.Vector3(),
    side = new THREE.Vector3(),
    up = new THREE.Vector3(),
    drift = new THREE.Vector3();
  let isLost = false, // whether it has lost a feather in this stoop
    floats = 0; // seconds the feather has left
  shape.setAttribute('position', new THREE.BufferAttribute(ends, 3).setUsage(THREE.DynamicDrawUsage));
  streaks.frustumCulled = false;
  streaks.visible = down.visible = false;
  streaks.castShadow = down.castShadow = false;
  parent.add(streaks, down);

  function float(seconds, at, going, stooping) {
    if (stooping < 0.1) isLost = false;
    if (!isLost && stooping > FEATHER.after) {
      isLost = true;
      floats = FEATHER.seconds;
      down.position.set(at.x, at.y + 0.1, at.z);
      drift.set(going.vx, going.vy, going.vz).multiplyScalar(0.7);
    }
    floats -= seconds;
    down.visible = floats > 0;
    if (!down.visible) return;
    const t = FEATHER.seconds - floats,
      kept = Math.exp(-3.2 * seconds);
    drift.multiplyScalar(kept);
    drift.y -= FEATHER.sinks * (1 - kept);
    down.position.addScaledVector(drift, seconds);
    down.rotation.set(0.9 * Math.sin(t * 5.1), t * 3.4, 0.8 * Math.cos(t * 4.3));
    down.scale.setScalar(sstep(0, 0.4, floats));
  }

  return {
    update(seconds, at, going, stooping) {
      float(seconds, at, going, stooping);
      way.set(going.vx, going.vy, going.vz);
      const speed = way.length(),
        share = sstep(0.35, 0.9, stooping) * sstep(12, 40, speed);
      streaks.visible = share > 0.01;
      if (!streaks.visible) return;
      way.divideScalar(speed);
      side.set(way.z, 0, -way.x);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      up.crossVectors(way, side);
      paint.opacity = FAINT * share;
      const long = LONG[0] + LONG[1] * speed;
      for (let i = 0; i < STREAKS; i++) {
        const streak = own[i];
        streak.along -= Math.min(speed, 26) * seconds;
        if (streak.along < 0) {
          streak.along += ALONG;
          streak.turn = chance() * Math.PI * 2;
        }
        const middle = streak.along - ALONG * 0.45,
          half = (long / 2) * clamp(Math.min(streak.along, ALONG - streak.along) / 1.2, 0, 1), // it grows and goes, and never starts at once
          across = Math.cos(streak.turn) * streak.off,
          over = Math.sin(streak.turn) * streak.off;
        for (let end = 0; end < 2; end++) {
          const on = middle + (end ? half : -half),
            k = i * 6 + end * 3;
          ends[k] = side.x * across + up.x * over + way.x * on;
          ends[k + 1] = side.y * across + up.y * over + way.y * on;
          ends[k + 2] = side.z * across + up.z * over + way.z * on;
        }
      }
      streaks.position.set(at.x, at.y, at.z);
      shape.attributes.position.needsUpdate = true;
    },
    hide() {
      streaks.visible = down.visible = false;
      floats = 0;
    },
    dispose() {
      streaks.removeFromParent();
      down.removeFromParent();
      shape.dispose();
      paint.dispose();
      down.geometry.dispose();
      down.material.dispose();
    },
  };
}
