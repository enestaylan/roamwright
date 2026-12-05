import * as THREE from 'three';
import { geometryOf } from '../geometry/builder.js';
import { placeBankedAt, placement } from '../geometry/placement.js';
import { detailLens, withinDetailRange } from './detail-range.js';
import { bindFlierShape, flierShapeGeometry } from './flier-swarm.js';

/**
 * How the wings beat: `rate` beats a second, `swing` how far (radians), `lag` the hind pair's lag behind the fore pair (radians),
 * and `glide` how far a gliding flier holds its wings raised (radians).
 */
const DEFAULT_BEAT = { rate: 6, swing: 0.5, lag: 1.5, glide: 0.08 };
/** How the tail sways: `rate` waves a second, `wave` radians along a metre of it, `reach` metres a metre [up, across]. */
const DEFAULT_SWAY = { rate: 1.25, wave: 0.6, reach: [0.05, 0.03] };

// The wings: each turns about its hinge on the thorax's top; aFlap is the flier's [phase, beat strength], and a gliding flier
// holds its wings out level, a little raised.
const wingsShader = (beat, splitZ) => /* glsl */ `
        {
          float side = sign(transformed.x), hinge = abs(transformed.x) - aW, b = aFlap.y;
          float lag = transformed.z > ${Number.isInteger(splitZ) ? splitZ.toFixed(1) : splitZ} ? 0.0 : ${beat.lag.toFixed(2)};
          float a = b * ${beat.swing.toFixed(2)} * sin(uTime * ${(beat.rate * 6.2832).toFixed(3)} + aFlap.x - lag) + (1.0 - b) * ${beat.glide.toFixed(2)};
          transformed.x = side * (hinge + aW * cos(a));
          transformed.y += aW * sin(a);
        }`;
// The tail: each point behind its root swings by how far along it lies, the wave running down it to the tip.
const tailShader = (sway, tailRoot) => /* glsl */ `
        if (transformed.z < ${tailRoot.toFixed(2)}) {
          float u = ${tailRoot.toFixed(2)} - transformed.z, w = uTime * ${(sway.rate * 6.2832).toFixed(3)} + aPhase - u * ${sway.wave.toFixed(2)};
          transformed.y += sin(w) * ${sway.reach[0].toFixed(3)} * u;
          transformed.x += sin(w * 0.7 + 1.3) * ${sway.reach[1].toFixed(3)} * u;
        }`;

function patched(mat, key, time, head, body) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\n' + head)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + body);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// An instanced mesh of `geo` for n, drawn whatever the camera sees (the company moves), with a dynamic attribute `name` of `size`.
function instanced(geo, mat, n, name, size) {
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute(name, attr);
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  return { mesh, attr };
}

/**
 * Draw a company from caller-built body and wing arrays. The near and far bodies share a material, with the transparent wings
 * in their own draw. Geometry faces +z and the wings carry the distance from their hinges in `aW`.
 *
 * @param {object} options
 * @param {number} options.count
 * @param {{ near: object, far: object, wings: object }} options.shapes
 * @param {number} options.tailRoot Local z in metres. Only body vertices behind it sway.
 * @param {number} [options.splitZ=0] Local z in metres that separates the fore wings from the more delayed hind wings.
 * @param {{ value: number }} options.time The clock uniform, in seconds.
 * @param {(camera: THREE.Camera) => number} [options.lens=detailLens] How much nearer the camera's lens brings things, for the
 *   near body's range.
 * @param {[number, number]} [options.near=[150, 165]] Metres through a lens of 1 where the near body is taken up and let go.
 * @param {{ rate: number, swing: number, lag: number, glide: number }} [options.beat] Wing beat rate in Hz,
 *   swing and phase lag in radians, and angle at rest in radians.
 * @param {{ rate: number, wave: number, reach: [number, number] }} [options.sway] Tail wave rate in Hz,
 *   wave number in radians per metre and vertical and horizontal amplitudes per metre from the root.
 * @param {string} [options.key] Unique key for this wing beat and tail sway. Defaults to keys derived from the shader patches.
 * @returns {{ group: THREE.Group, place: Function, draw: (camera: THREE.Camera) => void }} `place(i, pose, beat)` sets flier i for
 *   this frame (pose: { x, y, z, ry, rx, rz } as `placeBankedAt` reads it; beat: 0 gliding to 1 beating hard); `draw(camera)` hands
 *   the frame's places to the card once every flier is placed.
 */
export function createRiddenFlierCompany({
  count: n,
  shapes,
  tailRoot,
  splitZ = 0,
  time,
  lens = detailLens,
  near: nearRange = [150, 165],
  beat = DEFAULT_BEAT,
  sway = DEFAULT_SWAY,
  key,
}) {
  const tail = tailShader(sway, tailRoot),
    flap = wingsShader(beat, splitZ),
    bodyMat = patched(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.2 }),
      key === undefined ? 'ridden-flier:body:' + tail : key + ':body',
      time,
      'attribute float aPhase;',
      tail,
    ),
    near = instanced(geometryOf(shapes.near), bodyMat, n, 'aPhase', 1),
    far = instanced(geometryOf(shapes.far), bodyMat, n, 'aPhase', 1),
    wingMat = patched(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.18,
        metalness: 0.35,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        side: THREE.DoubleSide,
        // Flat translucent wing blades have no closed back/front overlap, so one pass avoids a duplicate FLIP_SIDED program.
        forceSinglePass: true,
      }),
      key === undefined ? 'ridden-flier:wings:' + flap : key + ':wings',
      time,
      'attribute float aW; attribute vec2 aFlap;',
      flap,
    ),
    wings = instanced(flierShapeGeometry(bindFlierShape(shapes.wings)), wingMat, n, 'aFlap', 2),
    all = [near, far, wings],
    group = new THREE.Group(),
    nearShown = new Array(n).fill(undefined), // indexed by flier, independent of the compacted draw slots
    poses = new Float32Array(n * 7), // each flier's x, y, z, ry, rx, rz, beat for this frame
    place = placement();
  near.mesh.castShadow = far.mesh.castShadow = false; // seen against the sky, high over the ground their shadow would not reach
  wings.mesh.renderOrder = 1;
  group.add(near.mesh, far.mesh, wings.mesh);
  const set = (i, pose, strength) => {
    const o = i * 7;
    poses[o] = pose.x;
    poses[o + 1] = pose.y;
    poses[o + 2] = pose.z;
    poses[o + 3] = pose.ry;
    poses[o + 4] = pose.rx;
    poses[o + 5] = pose.rz;
    poses[o + 6] = strength;
  };
  const draw = camera => {
    const magnification = lens(camera);
    let nn = 0,
      nf = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 7,
        d2 = (poses[o] - camera.position.x) ** 2 + (poses[o + 1] - camera.position.y) ** 2 + (poses[o + 2] - camera.position.z) ** 2,
        isNear = (nearShown[i] = withinDetailRange(d2, nearShown[i], magnification, nearRange)),
        body = isNear ? near : far,
        slot = body === near ? nn++ : nf++;
      place.x = poses[o];
      place.y = poses[o + 1];
      place.z = poses[o + 2];
      place.ry = poses[o + 3];
      place.rx = poses[o + 4];
      place.rz = poses[o + 5];
      place.s = 1;
      placeBankedAt(body.mesh.instanceMatrix.array, slot * 16, place);
      placeBankedAt(wings.mesh.instanceMatrix.array, i * 16, place);
      body.attr.array[slot] = i * 2.39;
      wings.attr.array[i * 2] = i * 1.71;
      wings.attr.array[i * 2 + 1] = poses[o + 6];
    }
    near.mesh.count = nn;
    far.mesh.count = nf;
    wings.mesh.count = n;
    for (let k = 0; k < all.length; k++) {
      all[k].mesh.instanceMatrix.needsUpdate = true;
      all[k].attr.needsUpdate = true;
    }
  };
  return { group, place: set, draw };
}
