/**
 * Many figures that stir where they are bound: the dead writhing in a gate, sleepers who turn, a host in chains. One body in two attitudes
 * (posed-figure.js), and each of its copies goes from the one to the other and back in its own time. The graphics card mixes the two, so a hundred
 * of them cost the script nothing in a frame.
 *
 * ```js
 * import { geometryOf, mulberry32, posedFigureGeometry } from 'roamwright';
 * import { stirringFigures } from 'roamwright/rendering/people/stirring-figures.js';
 *
 * // a body of the page's `buildBody`, on bones by its `assembleFigure`, fixed in each of two attitudes
 * const look = { garb: 'skin', h: 1, w: 1, skin: 0x8a6a50, hair: 0x2a2018, hairStyle: 'short' },
 *   posed = attitude => {
 *     const built = buildBody(look, 7, 1);
 *     return posedFigureGeometry(assembleFigure(look, 'human', { ...built, geo: geometryOf(built.parts) }), attitude);
 *   };
 * const clock = { value: 0 }; // seconds; the world winds it on each frame
 * stirringFigures(scene, [posed({ arms: [-2.4, -2.2], legs: [-0.3, 0.1] }), posed({ arms: [-2.8, -1.7], legs: [-0.7, 0.2], shins: [0.8, 0.2], nod: -0.4 })], material, [{ at: matrix, tone: 0x3a2c20 }], { clock, random: mulberry32(5) });
 * ```
 *
 * @level place
 * @need many bodies that writhe, struggle or turn in their sleep, each in its own time
 * @module
 */
import * as THREE from 'three';

const PARS = /* glsl */ `
attribute vec3 aStrained;
attribute vec3 aStrainedNormal;
attribute vec4 aStir;
uniform float uStirClock;
// Two slow swells that never fall together again: how far this one is from its rest, 0 to 1.
float stirNow() {
  float turn = uStirClock * aStir.y + aStir.x;
  return aStir.z * (0.5 - 0.3 * cos(turn) - 0.2 * cos(turn * 1.618 + aStir.w));
}
`;

// `copy` draws what `base` does, mixed between the two attitudes. A clone keeps no patch of the material it was made from: that one's goes first.
function stirred(copy, base, clock) {
  copy.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer);
    shader.uniforms.uStirClock = clock;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace(
        '#include <beginnormal_vertex>', // which what a shadow is drawn with has not
        '#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, aStrainedNormal, stirNow()));',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = mix(transformed, aStrained, stirNow());');
  };
  copy.customProgramCacheKey = () => `${base.customProgramCacheKey()}:stirring`;
  return copy;
}

const twins = new WeakMap(); // one stirring copy to a material and clock, so that all its figures share a program
function twinOf(material, clock) {
  const own = twins.get(material);
  if (own?.clock === clock) return own;
  const plain = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
    twin = { clock, lit: stirred(material.clone(), material, clock), shadow: stirred(plain.clone(), plain, clock) };
  twins.set(material, twin);
  return twin;
}

/**
 * Draws one body at many places as one instanced mesh, added to `group`.
 *
 * @param {THREE.Object3D} group What it is added to.
 * @param {THREE.BufferGeometry[]} attitudes `[at rest, strained]`: the same body posed twice (`posedFigureGeometry` of one look and seed). The
 *   first is used up: it becomes the mesh's own and takes in the second, which is let go.
 * @param {THREE.Material} material A vertex-coloured one.
 * @param {{ at: THREE.Matrix4, tone?: THREE.ColorRepresentation }[]} places Where each stands, in `group`'s space, and what its colours are
 *   multiplied by; white unless given.
 * @param {object} options
 * @param {{ value: number }} options.clock Seconds, wound on by the world.
 * @param {() => number} options.random For each one's own time.
 * @param {number} [options.pace=0.5] How fast they stir, radians a second; each is up to a third slower or faster.
 * @param {number} [options.reach=1] How far toward the strained attitude they go at most.
 * @returns {THREE.InstancedMesh}
 */
export function stirringFigures(group, [rest, strained], material, places, { clock, random, pace = 0.5, reach = 1 }) {
  const count = rest.attributes.position.count;
  if (strained.attributes.position.count !== count) throw new Error('the two attitudes are not of one body');
  rest.setAttribute('aStrained', strained.attributes.position);
  rest.setAttribute('aStrainedNormal', strained.attributes.normal);
  const own = new Float32Array(places.length * 4);
  for (let i = 0; i < places.length; i++) {
    own[i * 4] = random() * Math.PI * 2;
    own[i * 4 + 1] = pace * (0.67 + 0.66 * random());
    own[i * 4 + 2] = reach;
    own[i * 4 + 3] = random() * Math.PI * 2;
  }
  rest.setAttribute('aStir', new THREE.InstancedBufferAttribute(own, 4));
  const around = new THREE.Box3().setFromBufferAttribute(rest.attributes.position);
  rest.boundingBox = around.union(new THREE.Box3().setFromBufferAttribute(strained.attributes.position));
  rest.boundingSphere = around.getBoundingSphere(new THREE.Sphere());
  const { lit, shadow } = twinOf(material, clock),
    mesh = new THREE.InstancedMesh(rest, lit, places.length),
    color = new THREE.Color();
  places.forEach(({ at, tone = 0xffffff }, i) => {
    mesh.setMatrixAt(i, at);
    mesh.setColorAt(i, color.set(tone));
  });
  mesh.customDepthMaterial = shadow;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}
