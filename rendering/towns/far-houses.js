/**
 * Draws the houses of `buildFarHouses`: quarters by the thousand in a few draws, with rows of windows and balconies that melt into the colour of the wall as they grow smaller than a dot, and
 * windows alight at night, more of them in the evening than toward morning.
 *
 * ```js
 * import * as THREE from 'three';
 * import { buildFarHouses } from 'roamwright/geometry/towns/far-houses.js';
 * import { createFarHouses } from 'roamwright/rendering/towns/far-houses.js';
 *
 * const quarters = createFarHouses({ parent: worldGroup, uniforms: { uNight: { value: 0 }, uAwake: { value: new THREE.Vector2(0.6, 0.2) } } });
 * quarters.add(buildFarHouses({ boxes: [{ x: 900, z: -300, long: 24, deep: 14, turn: 0.4, storeys: 8, look: 'flats' }], heightAt: () => 0 }));
 * ```
 *
 * @level place
 * @need thousands of far houses with windows, by day and at night
 * @module
 */
import * as THREE from 'three';
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { farHouseBody } from '../../geometry/towns/far-houses.js';

const instanced = /* glsl */ `
attribute vec2 aAlong; attribute vec4 iPlace, iSize, iLook, iRoof;
varying vec2 vWall; varying vec3 vTone; flat varying vec2 vMade;
const float FOOT = 5.0;
vec2 bayOf(float kind) { return kind < 0.5 ? vec2(3.4, 3.0) : kind < 1.5 ? vec2(3.8, 3.05) : kind < 2.5 ? vec2(3.2, 3.7) : kind < 3.5 ? vec2(3.6, 3.6) : kind < 4.5 ? vec2(6.0, 4.6) : vec2(4.0, 4.5); }
vec3 turned(vec3 p) { float c = cos(iPlace.w), s = sin(iPlace.w); return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c); }
`,
  placed = /* glsl */ `
  bool isRoof = aAlong.y > 1.5;
  float kind = iLook.w * 255.0;
  vec3 body = vec3(position.x * iSize.x, min(position.y, 1.0) * iSize.y, position.z * iSize.z);
  if (position.y > 1.5) { body.y += iSize.w; body.x = sign(position.x) * max(iSize.x - iSize.z, 0.0) * 0.5; }
  vec3 transformed = turned(body) + iPlace.xyz;
  vec2 bay = bayOf(kind);
  float side = aAlong.y > 0.5 ? iSize.x : iSize.z;
  vWall = vec2(aAlong.x * max(1.0, floor(side / bay.x + 0.5)), (body.y - FOOT) / bay.y);
  if (isRoof) vWall = (body.xz + iPlace.xz) / 9.0;
  vTone = isRoof ? iRoof.rgb : iLook.rgb;
  vMade = vec2(isRoof ? 255.0 : kind, iRoof.w * 255.0);
`,
  leaning = /* glsl */ `
  vec3 objectNormal = normal;
  if (aAlong.y > 1.5) objectNormal = normalize(vec3(normal.x * iSize.w, iSize.z * 0.5, normal.z * iSize.w));
  objectNormal = turned(objectNormal);
`,
  outlined = /* glsl */ `
attribute vec2 aWall; attribute vec4 aLook; attribute float aSeed;
varying vec2 vWall; varying vec3 vTone; flat varying vec2 vMade;
`,
  told = /* glsl */ `
  vec3 transformed = position;
  vWall = aWall; vTone = aLook.rgb; vMade = vec2(aLook.w * 255.0, aSeed * 255.0);
`,
  declarations = /* glsl */ `
uniform float uNight, uShown; uniform vec2 uAwake;
varying vec2 vWall; varying vec3 vTone; flat varying vec2 vMade;
float farHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// how much of a dot lies between two edges that come again in every bay
float between(float at, float from, float to, float dot) {
  float half_ = max(dot, 1e-4) * 0.5, f = fract(at);
  float inside = clamp((min(f + half_, to) - max(f - half_, from)) / (2.0 * half_), 0.0, 1.0);
  return mix(inside, to - from, smoothstep(0.55, 1.1, dot));
}
float farStain(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(farHash(i), farHash(i + vec2(1, 0)), f.x), mix(farHash(i + vec2(0, 1)), farHash(i + vec2(1, 1)), f.x), f.y);
}
vec3 farGlow; float farGloss;
`,
  // sRGB to linear, near enough for a house a kilometre off
  colour = /* glsl */ `
  float kind = vMade.x, seed = vMade.y;
  vec3 tone = vTone * vTone * (0.4 + 0.6 * vTone);
  farGlow = vec3(0.0); farGloss = 0.0;
  if (kind < 252.5) {
    vec2 size = fwidth(vWall);
    vec2 cell = floor(vWall);
    float storey = cell.y, own = farHash(cell + seed * 1.37), column = farHash(vec2(cell.x, seed));
    // breadth and height of the windows in their bay
    vec4 window = kind < 0.5 ? vec4(0.28, 0.72, 0.3, 0.78) : kind < 1.5 ? vec4(0.22, 0.78, 0.3, 0.8) : kind < 2.5 ? vec4(0.06, 0.94, 0.24, 0.86) : kind < 3.5 ? vec4(0.16, 0.84, 0.3, 0.8) : kind < 4.5 ? vec4(0.2, 0.8, 0.5, 0.8) : vec4(0.36, 0.64, 0.2, 0.8);
    float above = smoothstep(-0.02, 0.02, vWall.y);
    float pane = between(vWall.x, window.x, window.y, size.x) * between(vWall.y, window.z, window.w, size.y) * above;
    // every second or third row of windows of a block of flats is balconies: the parapet pale, the room behind it dark
    float isBalcony = kind > 0.5 && kind < 1.5 ? mix(step(0.52, column), 0.48, smoothstep(0.55, 1.1, size.x)) : 0.0;
    float parapet = between(vWall.y, 0.0, 0.34, size.y) * above, recess = between(vWall.y, 0.36, 0.94, size.y) * above;
    tone *= 0.93 + 0.1 * farHash(vec2(seed, storey)) * (1.0 - smoothstep(0.4, 1.0, size.y));
    tone = mix(tone, tone * 0.52, isBalcony * recess * 0.75);
    tone = mix(tone, min(tone * 1.12 + 0.02, vec3(0.85)), isBalcony * parapet);
    // the line of a floor, and rain that has run down
    tone *= 1.0 - 0.09 * between(vWall.y, 0.92, 1.0, size.y);
    vec3 glass = mix(vec3(0.045, 0.055, 0.065), vec3(0.16, 0.17, 0.17), own * own);
    if (kind > 1.5 && kind < 2.5) glass = mix(vec3(0.05, 0.075, 0.09), vec3(0.1, 0.13, 0.15), column);
    tone = mix(tone, glass, pane * 0.9);
    farGloss = pane;
    float share = kind < 1.5 ? uAwake.x : kind > 4.5 ? 0.5 : uAwake.y;
    float far = smoothstep(0.5, 1.0, max(size.x, size.y));
    float lit = mix(step(own, share), share, far) * pane;
    vec3 lamp = mix(vec3(1.0, 0.62, 0.3), vec3(0.95, 0.9, 0.78), step(kind < 1.5 ? 0.72 : 0.25, farHash(cell.yx + seed)));
    farGlow = lamp * lit * uNight * (0.35 + 0.9 * farHash(cell * 1.7 + seed));
    // the street's lamps on the lowest storeys
    farGlow += tone * vec3(1.0, 0.68, 0.4) * uNight * 0.16 * exp(-max(vWall.y, 0.0) * 0.55);
  }
  // floodlights at the foot of what a city is proud of
  if (kind > 252.5 && kind < 253.5) farGlow = tone * vec3(1.0, 0.82, 0.58) * uNight * 0.5;
  // roofs are stained, patched and of different ages
  if (kind > 254.5) tone *= 0.8 + 0.26 * farStain(vWall) + 0.16 * farStain(vWall * 3.7 + seed);
  diffuseColor.rgb = tone;
`;

function houseMaterial(uniforms, isCopies) {
  const material = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.9 });
  material.customProgramCacheKey = () => `far-houses-${isCopies}`;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${isCopies ? instanced : outlined}`)
      .replace('#include <beginnormal_vertex>', isCopies ? leaning : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', isCopies ? placed : told);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${declarations}`)
      .replace('#include <map_fragment>', colour)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.92, 0.3, farGloss);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += farGlow;')
      .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb = mix(fogColor, gl_FragColor.rgb, uShown);');
  };
  return material;
}

// The ball round one file's houses, so that it is not drawn behind the eye.
function ballOf(places, step, room) {
  const box = new THREE.Box3(),
    point = new THREE.Vector3();
  for (let i = 0; i < places.length; i += step) box.expandByPoint(point.fromArray(places, i));
  const ball = box.getBoundingSphere(new THREE.Sphere());
  ball.radius += room;
  return ball;
}

/**
 * @param {object} o
 * @param {THREE.Object3D} o.parent
 * @param {{ uNight: { value: number }, uAwake: { value: THREE.Vector2 }, uShown?: { value: number } }} o.uniforms Shared with whoever turns the hours: 0 by day to 1 at night; the share of the homes and of the works whose
 *   lamps burn; and 0 to 1, how far the houses have come out of the haze (1).
 * @returns {{ group: THREE.Group, add: (built: { copies: object[], walls: object[] }) => void, dispose: () => void }} `add` takes what `buildFarHouses` gave.
 */
export function createFarHouses({ parent, uniforms: { uShown = { value: 1 }, ...shared } }) {
  const uniforms = { uShown, ...shared },
    group = new THREE.Group(),
    { positions, normals, along, index } = farHouseBody(),
    body = {
      position: new THREE.BufferAttribute(positions, 3),
      normal: new THREE.BufferAttribute(normals, 3),
      aAlong: new THREE.BufferAttribute(along, 2),
    },
    corners = new THREE.BufferAttribute(index, 1),
    materials = [houseMaterial(uniforms, true), houseMaterial(uniforms, false)];
  parent.add(group);
  function show(geometry, material, file) {
    const mesh = new THREE.Mesh(cardOnly(geometry, { isOwn: true }), material);
    mesh.name = file;
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 1; // behind most of what else there is
    group.add(mesh);
  }
  return {
    group,
    add({ copies, walls }) {
      for (const { file, places, sizes, looks, roofs } of copies) {
        const geometry = new THREE.InstancedBufferGeometry();
        for (const [name, attribute] of Object.entries(body)) geometry.setAttribute(name, attribute);
        geometry.setIndex(corners);
        geometry.setAttribute('iPlace', new THREE.InstancedBufferAttribute(places, 4));
        geometry.setAttribute('iSize', new THREE.InstancedBufferAttribute(sizes, 4));
        geometry.setAttribute('iLook', new THREE.InstancedBufferAttribute(looks, 4, true));
        geometry.setAttribute('iRoof', new THREE.InstancedBufferAttribute(roofs, 4, true));
        geometry.instanceCount = places.length / 4;
        geometry.boundingSphere = ballOf(places, 4, 160);
        show(geometry, materials[0], file);
      }
      for (const { file, positions: at, normals: lean, walls: along_, looks, seeds } of walls) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(lean, 4, true));
        geometry.setAttribute('aWall', new THREE.BufferAttribute(along_, 2));
        geometry.setAttribute('aLook', new THREE.BufferAttribute(looks, 4, true));
        geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1, true));
        geometry.boundingSphere = ballOf(at, 3, 1);
        show(geometry, materials[1], file);
      }
    },
    dispose() {
      for (const mesh of group.children) mesh.geometry.dispose();
      for (const material of materials) material.dispose();
      group.removeFromParent();
    },
  };
}
