/**
 * The water as it meets the hulls near the eye. A sheet of water is drawn flat, its waves only in its light, so a hull's
 * waterline was ruled along her side and she seemed to stand on the picture of a sea. Each of the nearest hulls is given a collar of
 * water (geometry/people/hull-collar.js) in the very material of the sheet she floats on: there the waves rise and wash along her
 * planking, with foam where they slap it, her shade on the water, and her side seen in it where no mirror is drawn
 * (`HULL_WATER_GLSL`, read by water-material.js).
 *
 * Nothing is registered: a hull is any object with `userData.afloat = { outline }` (`hullOutline`), her frame's height 0 at her
 * waterline and her bow to -z, or an instanced mesh of such hulls, as a ship kit's ships and a moored fleet's are. One drawn up on
 * a beach, or standing on nothing but land, has no sheet at her waterline and gets none.
 *
 * ```js
 * const collars = createHullWater({ scene, camera, elapsed: () => performance.now() / 1000 });
 * ```
 *
 * @level part
 * @need a ship that lies in the water, not on the picture of it
 * @module
 */
import * as THREE from 'three';
import { hullCollar, hullCollarReach } from '../../geometry/people/hull-collar.js';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';
import { windRiseGlsl } from './water-waves.js';
import { standsInScene } from '../gpu/stands.js';

/** What a water's vertices away from any hull carry in `aHull`: far off her side, and no side. */
export const NO_HULL = Object.freeze([99, 0, 0, 0]);

const FADE = [hullCollarReach * 0.45, hullCollarReach * 0.95]; // metres off her side over which the raised water sinks into the sheet

/** Declarations for the water's vertex shader, which must have its own `vW`, `uTime` and the uniforms of its depth map. */
export const HULL_WATER_VERTEX_PARS = /* glsl */ `
      attribute vec4 aHull; varying vec4 vHull; varying float vRise; // metres over the still water`;
/**
 * In the water's vertex shader once `vW` is known: raises the water of a hull's collar by the waves drawn there. Only crests are
 * raised: the still sheet lies under the collar, and a trough would sink beneath it. Moves `wp` and `vW`.
 */
export const HULL_WATER_VERTEX = /* glsl */ `
        vHull = vec4(${NO_HULL.map(glslFloat).join(', ')}); vRise = 0.0;
        if (aHull.w > 0.0 && dot(aHull.yz, aHull.yz) > 0.0) { // a sheet with no hull has no side
          float rise = 0.0, deepness = 1.0, sheltered = 0.0;
          if (uHasDepth > 0.5) {
            vec4 bedHere = textureLod(uDepth, uDepthR.xy + vW.xz * uDepthR.zw, 0.0);
            deepness = smoothstep(0.0, 2.9, bedHere.r * 10.0 - 2.0); sheltered = bedHere.b;
          }
${windRiseGlsl()}
          rise *= mix(0.39, 1.0, deepness) * (1.0 - 0.55 * sheltered) * (1.0 + 1.3 * uGust);
          float held = 1.0 - smoothstep(${glslFloat(FADE[0])}, ${glslFloat(FADE[1])}, aHull.x);
          vRise = held * 0.5 * (rise + sqrt(rise * rise + 0.003)) + 0.004;
          wp.y += vRise;
          vW = wp.xyz;
          vHull = vec4(aHull.x, normalize(mat3(modelMatrix) * vec3(aHull.y, 0.0, aHull.z)).xz, aHull.w * length(modelMatrix[0].xyz));
        }`;
/** Declarations for the water's fragment shader, which must have its own `uReflM`. */
export const HULL_WATER_PARS = /* glsl */ `
      varying vec4 vHull; varying float vRise;
      // How far over the foot of a hull's side the mirror's picture is looked up here, in the picture's own height. The nearer a thing
      // stands, the less a wave can bend its image: a lookup bent by more than this fell past her foot, on the bright sky under her.
      float hullFoot(vec3 V, float dist, float w) {
        float squarely = dot(V.xz, vHull.yz);
        if (vHull.w <= 0.0 || squarely < 0.02) return 1.0;
        float height = max(vHull.x, 0.0) * max(V.y + vRise / max(dist, 0.1), 0.0) / squarely;
        vec3 up = vec3(uReflM[0][1], uReflM[1][1], uReflM[2][1]); // half the picture's scale and half its way ahead, at right angles
        return height * sqrt(max(dot(up, up) - 0.25, 0.0)) / w;
      }`;
/**
 * In the water's fragment shader, once the sky it reflects (`sky`), how much of that is the mirror's (`mirrored`), `R`, `rough` and `rapid`
 * are known: her side reflected where there is no mirror, how much of the sun gets past her (`sunPast`),
 * and the foam along her. Reads `seaLace` and `seaNoise`.
 * @param {number[]} tone - Linear RGB of a hull's side, as the water shows it.
 */
export const hullWaterGlsl = tone => /* glsl */ `
        float besideHull = 0.0, sunPast = 1.0;
        if (vHull.w > 0.0) {
          float off = max(vHull.x, 0.0), back = -dot(R.xz, vHull.yz);                      // how squarely the light comes from her side
          float struck = back > 0.02 ? off * R.y / back : 1e3;                             // how high up it
          float shown = (1.0 - smoothstep(vHull.w * (0.92 - rough), vHull.w * (1.0 + rough), struck)) * smoothstep(0.02, 0.2, back);
          sky = mix(sky, ${glslVec3(tone)} * uLum, shown * 0.88 * (1.0 - mirrored));
          besideHull = 1.0 - smoothstep(0.0, 1.7, off);
          // the sun's own light, which no mirror holds, is stopped by her side as well
          float sunBack = -dot(uSunDir.xz, vHull.yz), sunStruck = off * max(uSunDir.y, 0.0) / max(sunBack, 0.02);
          sunPast -= (1.0 - smoothstep(vHull.w * 0.8, vHull.w * 1.15, sunStruck)) * smoothstep(0.02, 0.2, sunBack);
          // foam: a thread along her planking, thrown wide where a crest slaps it and drawn out in lace as it falls away
          float slap = smoothstep(0.04, 0.23, vRise), along = dot(vW.xz, vec2(-vHull.z, vHull.y));
          float gathers = smoothstep(0.35, 0.75, seaNoise(vec2(along * 0.45 - uTime * 0.12, uTime * 0.16 + 3.0))); // in stretches, bare between
          float ragged = seaNoise(vec2(along * 1.9, uTime * 0.35)) * 0.55 + seaNoise(vW.xz * 6.0 + uTime * 0.3) * 0.45;
          float wide = (0.02 + 0.3 * slap * gathers) * (0.1 + 1.6 * ragged), hullPx = length(fwidth(vW.xz));
          float lace = seaLace(vW.xz * 2.3, uTime, hullPx * 2.3);
          float froth = (1.0 - smoothstep(wide * 0.2, wide + hullPx, off)) * wide / (wide + hullPx) * smoothstep(0.2, 0.62, ragged);
          float trailing = (1.0 - smoothstep(wide, wide * 4.0 + 0.7, off)) * lace * (0.15 + 0.85 * slap) * (0.3 + 0.7 * gathers);
          rapid = max(rapid, clamp(froth * 0.8 + trailing * 0.7, 0.0, 1.0));
        }`;
/** How much of the collar is drawn at a pixel, by how far it is off her side: it thins into the sheet under it. */
export const HULL_WATER_FADE = `(1.0 - smoothstep(${glslFloat(FADE[0])}, ${glslFloat(FADE[1])}, vHull.w > 0.0 ? vHull.x : 0.0))`;

const _matrix = new THREE.Matrix4(),
  _box = new THREE.Box3();

function collarGeometry(outline) {
  const { position, hull, index } = hullCollar(outline),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aHull', new THREE.BufferAttribute(hull, 4));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Lays collars of water round the hulls nearest the eye.
 * @param {object} options
 * @param {THREE.Scene} options.scene - Where hulls and sheets of water are found, and the collars drawn.
 * @param {THREE.Camera} options.camera
 * @param {() => number} options.elapsed - Seconds since the page began.
 * @param {number} [options.slots=6] - Hulls at once.
 * @param {number} [options.reach=130] - Metres from the eye beyond which a hull's collar is finer than the eye sees.
 * @param {number} [options.afloat=1.1] - Metres at most between a hull's waterline, as she lifts, and the still water.
 * @param {number} [options.listInterval=2] - Seconds a list of the scene's hulls and waters stands before it is made again.
 * @returns {{ update: () => void, forget: () => void, collars: THREE.Mesh[] }} `update` each frame, once the world matrices are worked out;
 *   `forget` lets go of what was listed (a place was left).
 */
export function createHullWater({ scene, camera, elapsed, slots = 6, reach = 130, afloat = 1.1, listInterval = 2 }) {
  let listedAt = -Infinity;
  const hulls = [], // objects that carry userData.afloat
    sheets = [], // { mesh, level, box }: the level waters
    near = Array.from({ length: slots }, () => ({ object: null, sheet: null, d2: Infinity, matrix: new THREE.Matrix4() })),
    collars = [];

  function list(now) {
    listedAt = now;
    hulls.length = sheets.length = 0;
    scene.traverseVisible(object => {
      if (object.userData.afloat) hulls.push(object);
      else if (object.isMesh && object.material._waterMaterials && !object.userData.collar) {
        const { geometry } = object;
        // one whose arrays were let go once they were on the card says no more than it said before
        if (!geometry.boundingBox && geometry.attributes.position.array) geometry.computeBoundingBox();
        if (!geometry.boundingBox) return;
        const box = _box.copy(geometry.boundingBox).applyMatrix4(object.matrixWorld);
        if (box.max.y - box.min.y < 0.01) sheets.push({ mesh: object, level: box.min.y, box: box.clone() });
      }
    });
  }
  // The sheet of water at a hull's waterline, or null: the one nearest her height, for a lake may lie over a sea's plane.
  function sheetAt(x, y, z) {
    let best = null,
      least = afloat;
    for (let i = 0; i < sheets.length; i++) {
      const { box, level } = sheets[i],
        apart = Math.abs(level - y);
      if (apart < least && x > box.min.x && x < box.max.x && z > box.min.z && z < box.max.z) {
        least = apart;
        best = sheets[i];
      }
    }
    return best;
  }
  // Keeps a hull if she floats and is among the nearest: they stand in order, nearest first.
  function offer(object, matrix) {
    const elements = matrix.elements,
      eye = camera.position,
      squared = (elements[12] - eye.x) ** 2 + (elements[13] - eye.y) ** 2 + (elements[14] - eye.z) ** 2;
    if (squared > reach * reach || squared >= near[slots - 1].d2) return;
    const sheet = sheetAt(elements[12], elements[13], elements[14]);
    if (!sheet || !standsInScene(sheet.mesh)) return;
    const last = near[slots - 1];
    let at = slots - 1;
    for (; at > 0 && near[at - 1].d2 > squared; at--) near[at] = near[at - 1];
    near[at] = last;
    last.object = object;
    last.sheet = sheet;
    last.d2 = squared;
    last.matrix.copy(matrix);
  }
  function collarOf(slot) {
    let mesh = collars[slot];
    if (!mesh) {
      mesh = collars[slot] = new THREE.Mesh();
      mesh.name = 'water about a hull';
      mesh.matrixAutoUpdate = false;
      mesh.userData.collar = true;
      mesh.outline = null;
      scene.add(mesh);
    }
    return mesh;
  }
  function lay(slot, { object, sheet, matrix }) {
    const mesh = collarOf(slot),
      { outline } = object.userData.afloat,
      elements = matrix.elements,
      scale = Math.hypot(elements[0], elements[1], elements[2]),
      flat = Math.hypot(elements[8], elements[10]) || 1,
      sinYaw = (elements[8] / flat) * scale,
      cosYaw = (elements[10] / flat) * scale;
    if (mesh.outline !== outline) {
      if (mesh.outline) mesh.geometry.dispose();
      mesh.geometry = collarGeometry(outline);
      mesh.outline = outline;
    }
    mesh.material = sheet.mesh.material;
    mesh.layers.mask = sheet.mesh.layers.mask;
    mesh.renderOrder = sheet.mesh.renderOrder + 0.5; // over the sheet it thins into
    mesh.matrix.set(cosYaw, 0, sinYaw, elements[12], 0, scale, 0, sheet.level, -sinYaw, 0, cosYaw, elements[14], 0, 0, 0, 1);
    mesh.matrixWorld.copy(mesh.matrix); // the scene's own frame is the world's
    mesh.visible = true;
  }
  function update() {
    const now = elapsed();
    if (now - listedAt > listInterval || now < listedAt) list(now);
    for (let i = 0; i < slots; i++) {
      near[i].object = null;
      near[i].d2 = Infinity;
    }
    for (let i = 0; i < hulls.length; i++) {
      const hull = hulls[i];
      if (!standsInScene(hull)) continue;
      if (hull.isInstancedMesh) {
        for (let k = 0; k < hull.count; k++) {
          hull.getMatrixAt(k, _matrix);
          offer(hull, _matrix.premultiply(hull.matrixWorld));
        }
      } else offer(hull, hull.matrixWorld);
    }
    for (let i = 0; i < slots; i++) {
      if (near[i].object) lay(i, near[i]);
      else if (collars[i]) collars[i].visible = false;
    }
  }
  function forget() {
    hulls.length = sheets.length = 0;
    for (const slot of near) slot.object = slot.sheet = null;
    for (const mesh of collars) {
      mesh.removeFromParent();
      if (mesh.outline) mesh.geometry.dispose();
    }
    collars.length = 0;
    listedAt = -Infinity;
  }
  return { update, forget, collars };
}
