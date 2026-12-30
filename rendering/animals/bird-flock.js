/**
 * Flocks of birds of a kind (geometry/animals/bird-kinds.js): feathered and near, or a speck in the sky, each instance by how far off it is. Every bird is skinned on the graphics card
 * from two rows of its kind's poses (motion/animals/bird-rows.js) and flown by motion/animals/bird-flight.js.
 *
 * ```js
 * const gulls = createBirdFlock({ count: 9, kind: 'gull', lens: camera, random: mulberry32(7) });
 * scene.add(gulls.mesh);
 * gulls.update(0, 26, 0, 40, 8, seconds, 9); // round (0, 26, 0), 40 m wide and 8 m deep, at 9 m a second
 * ```
 *
 * @level place
 * @need birds over a harbour or a field
 * @module
 */

import * as THREE from 'three';
import { placeBankedAt, placement } from '../../geometry/builder/placement.js';
import { birdBody, birdSpeck, birdWork } from '../../geometry/animals/bird-body.js';
import { BIRD_BONES, birdFrame } from '../../geometry/animals/bird-frame.js';
import { birdKind } from '../../geometry/animals/bird-breeds.js';
import { STRAYS, createBirdFlight } from '../../motion/animals/bird-flight.js';
import { ROW, ROW_LENGTH, birdRows } from '../../motion/animals/bird-rows.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { birdGeometry } from './bird-geometry.js';
import { createEyeOrigin } from '../batches/eye-origin.js';
import { isInReach } from '../../math/numbers/kept-in-reach.js';

// The levels a bird is drawn at: the detail of its body, how many of its own spans off it is drawn so at the most, and how many of a flock at once. The next takes the rest.
const LEVELS = [
    { detail: 2, within: 8, most: 3 },
    { detail: 1, within: 42, most: 48 },
    { detail: 0, within: 150, most: 400 },
    { detail: -1, within: Infinity, most: Infinity },
  ],
  NOISE_CARRIES = 2.5, // how much further than people start at a noise the birds that hear it go up
  SMALL = 1.9, // metres of span under which a bird fears one of prey
  CLEAR = 1.3, // spans a flying bird keeps from the lens: nearer, one bird would fill the picture
  WIDE = BIRD_BONES * 3; // texels to a row

const textures = new Map(),
  bodies = new Map(),
  half = THREE.DataUtils.toHalfFloat;

// The rows of a kind's poses as a texture: three texels to a bone, a row to a pose, read between rows as a mixture of both.
function rowsTexture(kind) {
  let texture = textures.get(kind);
  if (texture) return texture;
  const rows = birdRows(birdFrame(kind)),
    data = new Uint16Array(ROW.count * ROW_LENGTH);
  for (let i = 0; i < data.length; i++) data[i] = half(rows[i]);
  texture = new THREE.DataTexture(data, WIDE, ROW.count, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  textures.set(kind, texture);
  return texture;
}

// A body's attributes, shared by every flock of one kind and look; the nearest one is drawn over a few frames when it is first wanted.
function bodyOf(kind, look, detail) {
  const key = JSON.stringify([kind, look, detail]);
  let made = bodies.get(key);
  if (!made) {
    if (detail < 2) made = { geometry: birdGeometry(detail < 0 ? birdSpeck(kind, look) : birdBody(kind, detail, look)) };
    else {
      made = { geometry: null };
      overFrames(birdWork(kind, detail, look)).then(arrays => (made.geometry = birdGeometry(arrays)));
    }
    bodies.set(key, made);
  }
  return made;
}

const HEAD = /* glsl */ `
attribute vec4 aPose; attribute float aThin; attribute vec4 skinIndex; attribute vec4 skinWeight; uniform sampler2D uRows; varying float vThin, vShade;
mat4 birdBone(float bone, float row) {
  float v = (row + 0.5) / ${ROW.count.toFixed(1)}, u = (bone * 3.0 + 0.5) / ${WIDE.toFixed(1)}, d = 1.0 / ${WIDE.toFixed(1)};
  vec4 a = textureLod(uRows, vec2(u, v), 0.0), b = textureLod(uRows, vec2(u + d, v), 0.0), c = textureLod(uRows, vec2(u + 2.0 * d, v), 0.0);
  return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
}
mat4 birdPose() {
  mat4 m = birdBone(skinIndex.x, aPose.x) * (skinWeight.x * (1.0 - aPose.z)) + birdBone(skinIndex.x, aPose.y) * (skinWeight.x * aPose.z);
  if (skinWeight.y > 0.003) m += birdBone(skinIndex.y, aPose.x) * (skinWeight.y * (1.0 - aPose.z)) + birdBone(skinIndex.y, aPose.y) * (skinWeight.y * aPose.z);
  return m;
}`,
  // the light behind a spread wing comes through its thin feathers
  THROUGH = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
  { float behind = max(0.0, -dot(normal, directionalLights[0].direction)); reflectedLight.directDiffuse += vThin * 0.45 * behind * directionalLights[0].color * BRDF_Lambert(material.diffuseColor); }
#endif`;

function birdMaterial(kind, gloss) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: gloss ? 0.5 : 0.78, side: THREE.DoubleSide }),
    rows = { value: rowsTexture(kind) };
  material.onBeforeCompile = shader => {
    shader.uniforms.uRows = rows;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>' + HEAD)
      .replace(
        '#include <beginnormal_vertex>',
        'mat4 posed = birdPose(); vec3 objectNormal = mat3(posed) * normal; vThin = aThin; vShade = aPose.w;',
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = (posed * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vThin, vShade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vShade;')
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>' + THROUGH);
  };
  material.customProgramCacheKey = () => 'bird-flock';
  return material;
}
// The same for a shadow.
function birdDepth(kind) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }),
    rows = { value: rowsTexture(kind) };
  material.onBeforeCompile = shader => {
    shader.uniforms.uRows = rows;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>' + HEAD)
      .replace('#include <begin_vertex>', 'vThin = aThin; vShade = aPose.w; vec3 transformed = (birdPose() * vec4(position, 1.0)).xyz;');
  };
  material.customProgramCacheKey = () => 'bird-flock-depth';
  return material;
}

/**
 * A flock of `count` birds.
 * @param {object} options
 * @param {number} options.count
 * @param {string | object} options.kind A kind of bird-kinds.js by its name, or a row like one.
 * @param {number} [options.size=1] Times as large as the living bird.
 * @param {object} [options.look] Its own colours over its kind's (geometry/animals/bird-plumage.js, `plumageOf`).
 * @param {THREE.Camera} options.lens What the levels are chosen by, what flying birds keep clear of and perched ones take fright at.
 * @param {() => number} options.random Seeded random numbers.
 * @param {object} [options.calls] Now and then one bird calls: { sound(x, y, z, loudness), heard: metres within which it is heard (80), gap: [least, most] seconds between calls (4, 12) }.
 * @param {number} [options.showNear=Infinity] Metres from the lens beyond which the flock is neither drawn nor flown.
 * @param {{ x: number, y: number, z: number, yaw?: number, ground?: boolean }[]} [options.perches] Where the first of its birds stand until they are put up. Set `ground` on the ground where a bird often pecks.
 * @param {number} [options.startle=0] Metres at which the visitor puts them up; 0 never.
 * @param {number} [options.roostUp] Metres over their perches at which those that were put up wheel.
 * @param {{ number: number, x: number, y: number, z: number, reach: number }} [options.noise] The world's last sudden noise, shared by its
 *   flocks: where it was, metres in the world, how far it is felt, and a `number` that changes with each. Its standing birds go up at it.
 * @param {() => ({ x: number, y: number, z: number } | null)} [options.feared] Where a bird of prey is in the world, or null: `flyerIn` (rendering/world/world-flyer.js) for a visitor who flies as one.
 *   Those on the wing scatter before it, and those that stand and may be put up go up from further off.
 * @param {boolean} [options.shadows=false] Whether the nearer ones cast shadows.
 * @param {number} [options.reach=1] How many times as far off, and how many times as many, are drawn at each finer level.
 */
export function createBirdFlock({
  count,
  kind: named,
  size = 1,
  look,
  lens,
  random,
  calls,
  showNear = Infinity,
  perches,
  startle = 0,
  noise,
  feared,
  shadows = false,
  roostUp,
  reach = 1,
}) {
  const kind = birdKind(named),
    span = kind.span * size,
    flight = createBirdFlight({ count, kind, size, random, perches, startle, roostUp }),
    material = birdMaterial(kind, (kind.plumage.shine ?? 0) > 0),
    depth = shadows ? birdDepth(kind) : null,
    levels = LEVELS.map(level => levelOf(level)),
    mesh = levels[levels.length - 1].mesh, // the furthest carries the others, so that the flock is one object to whoever places or hides it
    place = placement(),
    sphere = new THREE.Sphere(),
    mirrorBox = new THREE.Box3(),
    heard = calls?.heard ?? 80,
    gap = calls?.gap ?? [4, 12];
  place.s = size;
  mesh.renderOrder = -1; // it is asked first, and flies them all, when it is the picture that moves them
  for (const level of levels) if (level.mesh !== mesh) mesh.add(level.mesh);

  function levelOf({ detail, within, most }) {
    const room = Math.min(count, most * reach),
      geometry = new THREE.BufferGeometry(),
      pose = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage),
      mesh = new THREE.InstancedMesh(geometry, material, room),
      level = { mesh: mesh, pose, room, within: within * span * reach, body: null, detail, used: 0, wanted: false };
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; // until it has been flown once, and its bounds are known
    mesh.boundingSphere = new THREE.Sphere();
    mesh.visible = detail < 2; // not before its body is there
    mesh.count = 0;
    // how many are drawn changes when what is drawn of them reaches the graphics card, and not before
    pose.onUpload(() => (mesh.count = level.used));
    geometry.setAttribute('aPose', pose);
    if (depth && detail > -1) {
      mesh.castShadow = true;
      mesh.customDepthMaterial = depth;
    }
    if (detail < 2) dress(level);
    return level;
  }
  // Puts its body on a level, once it is drawn. Gives whether it has one.
  function dress(level) {
    if (level.dressed) return true;
    level.body ??= bodyOf(kind, look, level.detail);
    const from = level.body.geometry;
    if (!from) return false;
    for (const name in from.attributes) level.mesh.geometry.setAttribute(name, from.attributes[name]);
    level.mesh.geometry.setIndex(from.index);
    level.mesh.visible = true;
    return (level.dressed = true);
  }

  const origin = createEyeOrigin(), // each bird is put down from by the lens
    { base, eye } = origin,
    moved = [mesh], // the other levels hang in it
    from = new THREE.Vector3();
  function draw(i, at, shade) {
    if (i >= out) return;
    let { x, y, z } = at,
      distance = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
    if (distance < span * CLEAR && flight.birds[i].state !== 0) {
      const k = (span * CLEAR) / Math.max(distance, 1e-3);
      x = eye.x + (x - eye.x) * k;
      y = eye.y + (y - eye.y) * k;
      z = eye.z + (z - eye.z) * k;
      distance = span * CLEAR;
    }
    let k = 0;
    while (distance > levels[k].within || levels[k].used >= levels[k].room || !dress(levels[k])) k++;
    const level = levels[k],
      n = level.used++,
      pose = level.pose.array;
    place.x = x - base.x;
    place.y = y - base.y;
    place.z = z - base.z;
    place.ry = at.yaw;
    place.rx = -at.pitch;
    place.rz = at.bank;
    placeBankedAt(level.mesh.instanceMatrix.array, n * 16, place);
    pose[n * 4] = at.from;
    pose[n * 4 + 1] = at.to;
    pose[n * 4 + 2] = at.mix;
    pose[n * 4 + 3] = shade;
  }

  let heardNoise = noise?.number,
    nextCall = 0,
    drawn = false,
    out = count;
  function call(t) {
    if (!calls || kind.silent || !out || t < nextCall) return;
    nextCall = t + gap[0] + Math.random() * (gap[1] - gap[0]);
    const b = flight.birds[Math.floor(Math.random() * out)];
    from.set(b.x, b.y, b.z);
    if (from.distanceTo(eye) > heard) return;
    if (mesh.parent) from.applyMatrix4(mesh.parent.matrixWorld);
    calls.sound(from.x, from.y, from.z, Math.min(1.4, 0.6 + span * 0.18));
  }

  const prey = new THREE.Vector3();
  // Where what they fear is, in the flock's own space, or null.
  function fear() {
    const it = span < SMALL ? feared?.() : null;
    if (!it) return null;
    prey.set(it.x, it.y, it.z);
    return mesh.parent ? mesh.parent.worldToLocal(prey) : prey;
  }

  // A noise since the last frame puts the birds up that hear it.
  function hear() {
    if (!noise || noise.number === heardNoise) return;
    heardNoise = noise.number;
    from.set(noise.x, noise.y, noise.z);
    if (mesh.parent) mesh.parent.worldToLocal(from);
    flight.scare(from.x, from.y, from.z, noise.reach * NOISE_CARRIES);
  }

  return {
    mesh,
    birds: flight.birds,
    /** Draws none of them until the flock is flown again. */
    clear() {
      for (const level of levels) level.mesh.count = level.used = 0;
    },
    /** Has only the first `n` of them out from the next `update` on, as where few fly by night; the others are neither drawn nor heard. */
    only(n) {
      out = Math.max(0, Math.min(count, Math.round(n)));
    },
    /** The most metres a bird flies above or below the flock's middle when `update` is given this height. */
    reach: height => height + flight.bobOf(height),
    /**
     * Flies the flock on to the time t, in seconds, about (cx, cy, cz): its rounds as wide as `radius` and spread over `height` above and below. `airspeed`, in metres a second, flies
     * every bird at about that pace however wide the flock wheels; without it each bird keeps a turn of its own, so that a wider circle is flown faster.
     */
    update(cx, cy, cz, radius, height, t, airspeed = 0) {
      origin.stand(mesh.parent, lens.position, moved);
      if (showNear < Infinity) {
        mesh.visible = isInReach(mesh.visible, Math.hypot(cx - eye.x, cy - eye.y, cz - eye.z), showNear);
        if (!mesh.visible) return;
      }
      const strays = span + (feared ? STRAYS : 0),
        wide = flight.wide(radius) + strays,
        tall = height + flight.bobOf(height) + strays;
      mirrorBox.makeEmpty();
      if (!perches || perches.length < count) mirrorBox.expandByPoint(from.set(cx, cy, cz));
      if (perches) for (const p of perches) mirrorBox.expandByPoint(p);
      from.set(wide, tall + (perches ? (roostUp ?? 9) : 0), wide);
      mirrorBox.expandByVector(from);
      mirrorBox.min.sub(base); // in the mesh's own space, as its matrices are
      mirrorBox.max.sub(base);
      mirrorBox.getBoundingSphere(sphere);
      mesh.userData.mirrorBox = mirrorBox;
      for (const level of levels) {
        level.used = 0;
        level.mesh.boundingSphere.copy(sphere);
        level.mesh.frustumCulled = true;
      }
      if (perches) hear();
      flight.fly(cx, cy, cz, radius, height, t, airspeed, eye, draw, fear());
      for (const level of levels) {
        level.mesh.instanceMatrix.needsUpdate = true;
        level.pose.needsUpdate = true;
      }
      if (drawn) call(t);
      drawn = true;
    },
    dispose() {
      for (const level of levels) level.mesh.dispose();
      material.dispose();
      depth?.dispose();
    },
  };
}
