/**
 * Flocks of winged things that are no birds, on wings of skin and seen from afar (dragons, winged lizards; birds are rendering/animals/bird-flock.js's): one instanced
 * mesh a flock, the wings beaten in the vertex shader. Each beats while it climbs or holds its height and glides on held wings as it comes down, and banks into
 * its turn as far as its speed round it asks.
 *
 * ```js
 * const shape = atOnce(limbedFlier(DRAKE, { manner: DRAKE_MANNER, level: 3 })), // the engine's drake, seen from afar
 *   flock = createFlock({ count: 6, size: 2, look: { shape, beat: 0.8, soar: true }, time: { value: 0 }, lens: camera, random: mulberry32(3) });
 * scene.add(flock.mesh);
 * flock.update(0, 50, 0, 20, 4, seconds); // each frame: round what they fly, how wide, and how much they climb
 * ```
 *
 * @level place
 * @need dragons or winged lizards far off in the sky
 * @module
 */

import * as THREE from 'three';
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { geometryOf, releaseArray } from '../../geometry/meshes/geometry-view.js';
import { placeBankedAt, placement } from '../../geometry/builder/placement.js';
import { createEyeOrigin } from '../batches/eye-origin.js';

/**
 * One of a flock and how it flies.
 *
 * @typedef {object} FlockLook
 * @property {{ position: Float32Array, normal: Float32Array, color: Float32Array, aW: Float32Array, index?: ArrayLike<number>, hinges: [number, number] }} shape
 *   Its body, nose to +z and `FLOCK_SPAN` across, with the wings spread level (`limbedFlier`): linear colours, `aW` 0 on the body, 1 on the arm of a wing and 2 on its hand, and how far out from
 *   the middle the shoulders and the wrists are.
 * @property {number} beat Wingbeats a second. @property {number} [gloss] How rough its skin is, if not the flock's.
 * @property {boolean} [soar] It rides the air on held wings and seldom beats them. @property {boolean} [silent] It does not call.
 */

/** How far a winged thing of a flock measures across the wings at size 1. */
export const FLOCK_SPAN = 3.2;

// The beat in the vertex shader: the arm about the shoulder, the hand about the wrist a little behind it, drawn in and swept back
// on the upstroke; the body rises and falls against the wings; a gliding bird holds its wings in a shallow V.
const BEAT = /* glsl */ `
        float beat = aFlap.y, ph = uTime * uBeat + aFlap.x, up = max(cos(ph), 0.0) * beat;
        if (aW > 0.5) {
          float side = sign(transformed.x), ax = abs(transformed.x);
          float a1 = beat * (0.12 + 0.75 * sin(ph)) + (1.0 - beat) * 0.1;
          float a2 = a1 + beat * 0.5 * sin(ph - 0.9) - (1.0 - beat) * 0.06;
          float r1 = min(ax, uHinges.y) - uHinges.x, r2 = max(ax - uHinges.y, 0.0) * (1.0 - 0.35 * up);
          vec2 xy = vec2(uHinges.x, 0.0) + vec2(cos(a1), sin(a1)) * r1 + vec2(cos(a2), sin(a2)) * r2;
          transformed.x = side * xy.x;
          transformed.y += xy.y;
          transformed.z -= 0.3 * up * r2;
        }
        transformed.y -= beat * 0.06 * sin(ph);`;
// A body as a flock's geometry: its arrays are its own, so that the page lets them go once they are drawn.
function shapedGeometry({ position, normal, color, aW, index }) {
  const geometry = geometryOf({ position, normal, color, index });
  return geometry.setAttribute('aW', new THREE.BufferAttribute(aW, 1).onUpload(releaseArray));
}

/**
 * A flock of `count` birds.
 *
 * @param {object} options
 * @param {number} options.count
 * @param {number} options.size Its birds' size (1: 3.2 across the wings).
 * @param {FlockLook} options.look One of them.
 * @param {{ value: number }} options.time The clock uniform, in seconds.
 * @param {THREE.Camera} options.lens The camera birds keep clear of.
 * @param {() => number} options.random Seeded random numbers for the birds' places.
 * @param {number} [options.roughness=0.7] Its skin's roughness unless the look says.
 * @param {number} [options.lensClear=5] Wingspans a bird keeps from the lens: nearer, one bird would fill the picture.
 * @param {object} [options.calls] Now and then one bird calls: { sound(x, y, z, loudness), heard: metres within which it is heard
 *   (80), gap: [least, most] seconds between calls (4, 12) }.
 * @param {number} [options.showNear=Infinity] Maximum distance in metres from `lens` within which `update()` draws and updates
 *   the flock; beyond this distance the mesh is hidden and matrix updates are skipped.
 * @param {string} [options.key] Told apart from other flock materials (`customProgramCacheKey`).
 * @returns {object} `mesh` to add to the scene, and what sends the flock on its way (`flockFlight`).
 */
export function createFlock({
  count: n,
  size,
  look,
  time,
  lens,
  random,
  roughness = 0.7,
  lensClear = 5,
  calls,
  showNear = Infinity,
  key = 'winged',
}) {
  const geometry = shapedGeometry(look.shape),
    flap = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2),
    material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: look.gloss || roughness, side: THREE.DoubleSide });
  flap.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aFlap', flap);
  material.onBeforeCompile = sh => {
    sh.uniforms.uTime = time;
    sh.uniforms.uBeat = { value: look.beat * TAU };
    sh.uniforms.uHinges = { value: new THREE.Vector2(...look.shape.hinges) };
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aW; uniform float uTime; attribute vec2 aFlap; uniform float uBeat; uniform vec2 uHinges;',
      )
      .replace(
        '#include <begin_vertex>',
        `/* glsl */
#include <begin_vertex>
        {${BEAT}
        }`,
      );
  };
  const cacheKey = 'flock:' + key;
  material.customProgramCacheKey = () => cacheKey;
  const mesh = new THREE.InstancedMesh(geometry, material, n);
  mesh.frustumCulled = false;
  const birds = [];
  for (let i = 0; i < n; i++)
    birds.push({
      r: 0.55 + random() * 0.9,
      h: random() * 2 - 1,
      sp: (0.05 + random() * 0.08) * (random() < 0.5 ? 1 : -1),
      ph: random() * TAU,
      a: 0, // where it is round its circle, radians
      wob: random() * TAU,
      beat: 1, // how hard it beats now, eased towards what its climb or fall asks
    });
  return flockFlight({
    mesh,
    birds,
    flap,
    size,
    lens,
    soar: look.soar,
    silent: look.silent,
    calls,
    lensClear,
    showNear,
  });
}

const GRAVITY = 9.8, // metres a second a second
  MAX_BANK = 0.7, // radians
  BEAT_EASE = 1.5, // how quickly a bird goes from beating to gliding and back, a share a second
  BOB = 9, // metres a bird rises and falls above and below its own height in the flock, at most
  BOB_SHARE = 3, // and at most this many times the flock's height, so that a flock gathered low stays off the ground
  BOB_RATE = 0.3, // radians a second of that rise and fall
  SOAR_BEAT = 0.12; // how hard a soaring bird beats at most

function flockFlight({ mesh, birds, flap, size, lens, soar, silent, calls, lensClear, showNear = Infinity }) {
  const n = birds.length,
    place = placement(),
    clear = lensClear * FLOCK_SPAN * size, // metres
    nearSq = Number.isFinite(showNear) ? showNear * showNear : Infinity,
    heard = calls?.heard ?? 80,
    gap = calls?.gap ?? [4, 12];
  const origin = createEyeOrigin(), // each is put down from by the lens
    { base, eye } = origin,
    moved = [mesh],
    calling = new THREE.Vector3();
  let last = null,
    nextCall = 0;
  const flockSphere = new THREE.Sphere(),
    mirrorBox = new THREE.Box3();
  place.s = size;
  // A bird nearer the lens than `clear` metres is pushed out along the line from it to that distance.
  function keepFromLens(p) {
    const dx = p.x - eye.x,
      dy = p.y - eye.y,
      dz = p.z - eye.z,
      distance = Math.hypot(dx, dy, dz);
    if (distance >= clear) return;
    const k = clear / Math.max(distance, 1e-3);
    p.x = eye.x + dx * k;
    p.y = eye.y + dy * k;
    p.z = eye.z + dz * k;
  }
  // now and then one bird of a flock being drawn calls from where it flies, if the listener is near enough to hear it
  function call(t, loud) {
    if (!calls || silent || t < nextCall) return;
    nextCall = t + gap[0] + Math.random() * (gap[1] - gap[0]);
    const e = mesh.instanceMatrix.array,
      matrixOffset = Math.floor(Math.random() * n) * 16;
    calling.fromArray(e, matrixOffset + 12).add(base);
    if (calling.distanceTo(eye) > heard) return;
    if (mesh.parent) calling.applyMatrix4(mesh.parent.matrixWorld);
    calls.sound(calling.x, calling.y, calling.z, loud);
  }
  return {
    mesh,
    birds,
    /** Draws none of them until it is flown again. */
    clear() {
      mesh.count = 0;
    },
    // the most metres a bird flies above or below the flock's middle when update is given this height
    reach: height => height + Math.min(BOB, BOB_SHARE * height),
    // Each bird rounds the centre on a circle of its own, rising and falling slowly; t is the flock's clock in seconds. airspeed, in
    // metres a second, flies every bird at about that pace however wide the flock wheels; without it each bird keeps a turn of its
    // own, so that a wider circle is flown faster.
    update(cx, cy, cz, radius, height, t, airspeed = 0) {
      origin.stand(mesh.parent, lens.position, moved);
      if (nearSq < Infinity) {
        const dx = cx - eye.x,
          dy = cy - eye.y,
          dz = cz - eye.z;
        if (dx * dx + dy * dy + dz * dz > nearSq) {
          mesh.visible = false;
          return;
        }
        mesh.visible = true;
      }
      const first = last === null,
        deltaSeconds = first ? 0 : Math.min(0.1, Math.max(0, t - last)),
        bob = Math.min(BOB, BOB_SHARE * height),
        pad = FLOCK_SPAN * size,
        reachXZ = radius * 1.45 + pad,
        reachY = height + bob + pad;
      last = t;
      mesh.count = n;
      flockSphere.center.set(cx, cy, cz).sub(base); // in the mesh's own space, as its matrices are
      flockSphere.radius = Math.hypot(reachXZ, reachY);
      mesh.boundingSphere = flockSphere;
      mirrorBox.min.set(cx - reachXZ, cy - reachY, cz - reachXZ);
      mirrorBox.max.set(cx + reachXZ, cy + reachY, cz + reachXZ);
      mirrorBox.min.sub(base);
      mirrorBox.max.sub(base);
      mesh.userData.mirrorBox = mirrorBox;
      mesh.frustumCulled = true;
      for (let i = 0; i < n; i++) {
        const flockMember = birds[i],
          ring = radius * flockMember.r,
          dir = flockMember.sp > 0 ? 1 : -1,
          pace = 0.8 + (Math.abs(flockMember.sp) - 0.05) * 5, // 0.8 to 1.2: some birds fly a little faster than others
          turn = airspeed > 0 ? (dir * airspeed * pace) / Math.max(ring, 1) : flockMember.sp * 6; // radians a second round the circle
        flockMember.a = first ? flockMember.ph + t * turn : flockMember.a + turn * deltaSeconds;
        const orbitAngle = flockMember.a,
          yaw = -orbitAngle + (dir > 0 ? 0 : Math.PI);
        place.x = cx + Math.cos(orbitAngle) * ring;
        place.z = cz + Math.sin(orbitAngle) * ring;
        place.y = cy + flockMember.h * height + Math.sin(t * BOB_RATE + flockMember.wob) * bob;
        place.ry = yaw;
        const speed = Math.abs(turn) * ring,
          climb = bob * BOB_RATE * Math.cos(t * BOB_RATE + flockMember.wob), // metres a second up
          bank = Math.min(MAX_BANK, Math.atan((speed * Math.abs(turn)) / GRAVITY)) * dir,
          pitch = Math.atan2(climb, Math.max(speed, 1));
        flockMember.beat += (sstep(-0.6, 0.2, climb) * (soar ? SOAR_BEAT : 1) - flockMember.beat) * Math.min(1, deltaSeconds * BEAT_EASE);
        keepFromLens(place);
        place.x -= base.x;
        place.y -= base.y;
        place.z -= base.z;
        place.rx = -pitch;
        place.rz = bank;
        placeBankedAt(mesh.instanceMatrix.array, i * 16, place);
        flap.array[i * 2] = flockMember.ph * 3;
        flap.array[i * 2 + 1] = flockMember.beat;
      }
      mesh.instanceMatrix.needsUpdate = true;
      flap.needsUpdate = true;
      if (!first) call(t, Math.min(1.4, 0.6 + size * 0.5));
    },
  };
}
