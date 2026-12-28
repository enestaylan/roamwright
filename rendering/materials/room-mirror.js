/**
 * A looking-glass on the wall of a room. Nothing is drawn twice for it: it shows a blurred room of its own across from it, with windows, a door, what stands
 * along its wall and lamps on its ceiling, in the light that falls on the glass, so that what is seen moves as one walks by, and goes dark with the room.
 *
 * ```js
 * const mirror = createRoomMirror({ wall: 0xd8d2c4, low: 0x5a4632, deep: 3 });
 * const kit = createWalkInKit({ mirrored: skyTexture, stuffs: { mirror } }); // a world's own; the kit has one already
 * ```
 *
 * @level matter
 * @need a mirror over a washbasin, on a wardrobe, behind a bar
 * @module
 */
import * as THREE from 'three';

const ROOM = Object.freeze({ wall: 0xd6d3cb, ceiling: 0xeceae4, floor: 0x85817a, low: 0x857a6f }),
  EYE = 1.65; // metres the eye of whoever looks is over the floor: so the room stands on theirs

const HEAD = /* glsl */ `
varying vec3 vMirrorAt;
varying vec3 vMirrorNormal;
uniform vec3 uMirrorWall, uMirrorCeiling, uMirrorFloor, uMirrorLow;
uniform vec4 uMirrorRoom; // how deep and how high the room is, metres; how much brighter than the wall its windows are, and than the ceiling its lamps
float mirrorSpan(float at, float low, float high, float soft) { return smoothstep(low - soft, low + soft, at) * (1.0 - smoothstep(high - soft, high + soft, at)); }
// The wall across, the floor or the ceiling, whichever the look meets first, with soft edges: metres along the mirror's wall, up from the floor, and away from it.
vec3 mirroredRoom(vec3 at, vec3 way, vec3 face) {
  float out_ = max(dot(way, face), 0.05), foot = at.y - cameraPosition.y + ${EYE.toFixed(2)}, seed = dot(face.xz, vec2(3.7, 7.1));
  vec3 aside = vec3(face.z, 0.0, -face.x);
  float across = uMirrorRoom.x / out_, up = foot + way.y * across;
  float u = dot(at, aside) + dot(way, aside) * across + seed;
  float bay = floor(u / 2.6), in_ = u - bay * 2.6, pick = fract(sin(bay * 12.9898 + seed) * 43758.5453);
  // on the wall: a window with a bar in the middle, or a doorway, or nothing; and what stands before it
  float opening = mirrorSpan(in_, 0.6, 2.0, 0.12);
  float window_ = step(pick, 0.62) * opening * mirrorSpan(up, 0.95, 2.35, 0.12) * smoothstep(0.0, 0.14, abs(in_ - 1.3));
  float door = step(0.62, pick) * step(pick, 0.8) * opening * (1.0 - smoothstep(1.95, 2.2, up));
  float tall = 0.45 + 0.6 * fract(pick * 7.3), stands = mirrorSpan(in_, 0.2 + 0.5 * fract(pick * 3.1), 1.5 + fract(pick * 5.7), 0.12) * (1.0 - smoothstep(tall - 0.1, tall + 0.1, up));
  vec3 seen = mix(uMirrorWall, uMirrorLow * 0.75, door);
  seen = mix(seen, uMirrorWall * uMirrorRoom.z, window_);
  seen = mix(seen, uMirrorLow * (0.7 + 0.6 * fract(pick * 11.0)), stands * (1.0 - door) * 0.9);
  seen = mix(uMirrorFloor * (0.8 + 0.2 * smoothstep(-0.6, 0.0, up)), seen, smoothstep(-0.1, 0.1, up));
  if (up > uMirrorRoom.y) {
    float reach = (uMirrorRoom.y - foot) / max(way.y, 0.02);
    vec2 row = vec2(dot(at, aside) + dot(way, aside) * reach, out_ * reach) / vec2(2.4, 1.8) + seed;
    vec2 off = abs(fract(row) - 0.5) * vec2(2.4, 1.8);
    seen = uMirrorCeiling * (1.0 + uMirrorRoom.w * (1.0 - smoothstep(0.5, 0.68, off.x)) * (1.0 - smoothstep(0.12, 0.26, off.y)));
  }
  return seen * mix(0.86, 1.0, smoothstep(-0.2, 0.6, up));
}`;

/**
 * Makes it. It is lit as any stuff of the room is, and takes the colour of its corners as the tint of its silver.
 *
 * @param {object} [o]
 * @param {number} [o.wall=0xd6d3cb] The colours of the room it shows, sRGB: its walls,
 * @param {number} [o.ceiling=0xeceae4] its ceiling,
 * @param {number} [o.floor=0x85817a] its floor,
 * @param {number} [o.low=0x857a6f] and what stands along its walls, with its doors.
 * @param {number} [o.deep=4] Metres from the mirror to the wall across. @param {number} [o.high=2.9] Metres up to the ceiling.
 * @param {number} [o.windows=1.8] How much brighter than the wall its windows are; 1 for a room without.
 * @param {number} [o.lamps=1.6] How much brighter than the ceiling its lamps are, 0 for a room without.
 * @param {number} [o.roughness=0.12] How dull its face is, for the sun and for lamps that shine on it.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createRoomMirror({
  wall = ROOM.wall,
  ceiling = ROOM.ceiling,
  floor = ROOM.floor,
  low = ROOM.low,
  deep = 4,
  high = 2.9,
  windows = 1.8,
  lamps = 1.6,
  roughness = 0.12,
} = {}) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0 }),
    uniforms = {
      uMirrorWall: { value: new THREE.Color(wall) },
      uMirrorCeiling: { value: new THREE.Color(ceiling) },
      uMirrorFloor: { value: new THREE.Color(floor) },
      uMirrorLow: { value: new THREE.Color(low) },
      uMirrorRoom: { value: new THREE.Vector4(deep, high, windows, lamps) },
    };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMirrorAt;\nvarying vec3 vMirrorNormal;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMirrorAt = (modelMatrix * vec4(position, 1.0)).xyz;\nvMirrorNormal = mat3(modelMatrix) * normal;',
      );
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace(
      '#include <color_fragment>',
      /* glsl */ `#include <color_fragment>
{
  vec3 face = normalize(vMirrorNormal);
  diffuseColor.rgb *= mirroredRoom(vMirrorAt, reflect(normalize(vMirrorAt - cameraPosition), face), face);
}`,
    );
  };
  material.customProgramCacheKey = () => 'room-mirror';
  return material;
}
