/**
 * Draws the trees of `planFarWoods`: thousands of plain crowns, torn at the rim, darker underneath, no two the same, fading with the haze.
 *
 * ```js
 * const woods = createFarCrowns({ parent: worldGroup });
 * planFarWoods({ kindAt: () => 'wood', heightAt: () => 0, from: 400, to: 3000 }).forEach(woods.add);
 * ```
 *
 * @level place
 * @need woods on the hills round a place
 * @module
 */
import * as THREE from 'three';
import { farCrownBody } from '../../geometry/plants/far-woods.js';
import { cardOnly } from '../../geometry/rooms/card-only.js';

const vertex = /* glsl */ `
attribute vec4 iPlace, iLook;
varying vec3 vCrown; varying vec4 vLeaf; varying vec3 vOut, vToEye;
vec3 crownTurned(vec3 p) { float c = cos(iLook.z * 6.2832), s = sin(iLook.z * 6.2832); return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c); }
`,
  // a tree with leaves is a ball, a conifer a cone
  placed = /* glsl */ `
  vec3 body = position;
  body.xz *= mix(1.0, 0.75 + 1.1 * position.y * (1.6 - 1.45 * position.y), iLook.w);
  vec3 transformed = crownTurned(body * vec3(iPlace.w, iLook.x * 24.0, iPlace.w)) + iPlace.xyz;
  vCrown = mix(uConifer, uLeafy, iLook.w) * (0.72 + 0.56 * iLook.y) * (0.5 + 0.62 * position.y);
  // where on the crown, in clumps of leaves: round it, up it, and how much of a cone it is
  vLeaf = vec4(position.xz * vec2(9.0) + iLook.yz * 91.0, position.y * 8.0 + iLook.y * 37.0, 1.0 - iLook.w);
  vOut = crownTurned(normal);
  vToEye = cameraPosition - transformed;
`,
  ragged = /* glsl */ `
  float grain = 1.0 - smoothstep(0.5, 1.6, fwidth(vLeaf.z) + fwidth(vLeaf.x) + fwidth(vLeaf.y));
  vec3 leaf = vLeaf.xyz + vec3(0.0, 0.0, vLeaf.w * 0.7 * sin(vLeaf.z * 3.1));
  float clump = mix(0.5, crownNoise(leaf) * 0.62 + crownNoise(leaf * 2.3) * 0.38, grain);
  // the rim is torn: one sees between its twigs
  float facing = abs(dot(normalize(vOut), normalize(vToEye)));
  if (facing < (clump - 0.25) * 1.25 * grain) discard;
  diffuseColor.rgb = vCrown * (0.55 + 0.9 * clump);
`,
  noise = /* glsl */ `
float crownHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float crownNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(crownHash(i), crownHash(i + vec3(1, 0, 0)), f.x), mix(crownHash(i + vec3(0, 1, 0)), crownHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(crownHash(i + vec3(0, 0, 1)), crownHash(i + vec3(1, 0, 1)), f.x), mix(crownHash(i + vec3(0, 1, 1)), crownHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;

/**
 * @param {object} o
 * @param {THREE.Object3D} o.parent @param {{ uShown?: { value: number } }} [o.uniforms] How far they have come out of the haze, 0 to 1.
 * @param {number} [o.conifer=0x48533b] @param {number} [o.leafy=0x66704a] What they are like, `0xrrggbb`.
 * @returns {{ group: THREE.Group, add: (file: { file: string, places: Float32Array, looks: Uint8Array }) => void, dispose: () => void }}
 */
export function createFarCrowns({ parent, uniforms: { uShown = { value: 1 } } = {}, conifer = 0x48533b, leafy = 0x66704a }) {
  const group = new THREE.Group(),
    bodies = [
      [8, 5],
      [6, 3],
      [4, 3],
    ].map(([sides, rings]) => {
      const { positions, normals, index } = farCrownBody(sides, rings);
      return {
        position: new THREE.BufferAttribute(positions, 3),
        normal: new THREE.BufferAttribute(normals, 3),
        index: new THREE.BufferAttribute(index, 1),
      };
    }),
    material = new THREE.MeshLambertMaterial(),
    uniforms = { uShown, uConifer: { value: new THREE.Color(conifer) }, uLeafy: { value: new THREE.Color(leafy) } };
  material.customProgramCacheKey = () => 'far-crowns';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uConifer, uLeafy;${vertex}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = crownTurned(normalize(normal + vec3(0.0, 0.75, 0.0)));')
      .replace('#include <begin_vertex>', placed);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vCrown, vOut, vToEye; varying vec4 vLeaf; uniform float uShown;${noise}`,
      )
      .replace('#include <map_fragment>', ragged)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb = mix(fogColor, gl_FragColor.rgb, uShown);');
  };
  parent.add(group);
  return {
    group,
    add({ file, places, looks }) {
      const geometry = new THREE.InstancedBufferGeometry(),
        body = bodies[Math.min(parseInt(file, 10) || 0, bodies.length - 1)],
        box = new THREE.Box3(),
        point = new THREE.Vector3();
      geometry.setAttribute('position', body.position);
      geometry.setAttribute('normal', body.normal);
      geometry.setIndex(body.index);
      geometry.setAttribute('iPlace', new THREE.InstancedBufferAttribute(places, 4));
      geometry.setAttribute('iLook', new THREE.InstancedBufferAttribute(looks, 4, true));
      geometry.instanceCount = places.length / 4;
      for (let i = 0; i < places.length; i += 4) box.expandByPoint(point.fromArray(places, i));
      geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      geometry.boundingSphere.radius += 40;
      const mesh = new THREE.Mesh(cardOnly(geometry, { isOwn: true }), material);
      mesh.name = file;
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = 1;
      group.add(mesh);
    },
    dispose() {
      for (const mesh of group.children) mesh.geometry.dispose();
      material.dispose();
      group.removeFromParent();
    },
  };
}
