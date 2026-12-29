/**
 * What the skin and the glass of a town's vehicles share in their shaders: how a copy is placed, its wheels turned and its body leant,
 * and what a polished thing in a street sees. Used by `vehicle-material.js`.
 *
 * @level matter
 * @module
 */

import * as THREE from 'three';
import { lampSpillRead } from '../light/lamp-light.js';
import { BICYCLE_AT } from '../../geometry/vehicles/rider-on-bicycle.js';
import { VEHICLE_FACE } from '../../geometry/vehicles/vehicle-mesh.js';
import { LETTER_CELLS, letterTexels } from '../../math/textures/letter-texels.js';
import { screenLightRead, screenLightUniforms } from '../light/screen-light-read.js';
import { readStreetHeight, streetHeightFragment, streetHeightVertex } from '../towns/street-heights.js';

const { dark } = VEHICLE_FACE;

/** Attributes, varyings and functions of the vertex shaders. */
export const vehicleVertex = /* glsl */ `
attribute float aFace; attribute vec3 aWheel, aMark; attribute vec4 iPaint, iState, iMore;
flat varying int vFace; varying vec3 vMark, vPlace, vStands; flat varying vec4 vPaint, vState, vMore; flat varying vec2 vAhead;
${streetHeightVertex}
vec2 turnedBy(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
// a caliper holds still beside its disc
bool rolls() { return aWheel.y > 0.0 && !(int(aFace + 0.5) == ${dark} && aMark.x < -0.5); }
`;

/** Turns the normals; after three's `beginnormal_vertex`. */
export const vehicleNormal = /* glsl */ `
  if (aWheel.y > 0.0) {
    if (rolls()) objectNormal.yz = turnedBy(objectNormal.yz, iState.x);
    if (aWheel.z != 0.0) objectNormal.xz = turnedBy(objectNormal.xz, -iState.y);
  }
`;

/** Places a corner; after three's `begin_vertex`. */
export const vehiclePlace = /* glsl */ `
  vFace = int(aFace + 0.5); vMark = aMark; vPlace = position; vPaint = iPaint; vState = iState; vMore = iMore;
  if (aWheel.y < 0.0) { vec2 axle = vec2(-aWheel.y, aWheel.x); transformed.yz = axle + turnedBy(transformed.yz - axle, iState.x * ${BICYCLE_AT.gear.toFixed(3)}); }
  else if (aWheel.y > 0.0) {
    if (rolls()) transformed.yz = aWheel.yx + turnedBy(transformed.yz - aWheel.yx, iState.x);
    if (aWheel.z != 0.0) transformed.xz = aWheel.zx + turnedBy(transformed.xz - aWheel.zx, -iState.y);
    // the tyre gives where it stands
    transformed.y = max(transformed.y, 0.0);
  } else {
    // the body dips and leans on its springs
    transformed.y += transformed.z * iMore.z + transformed.x * iMore.w;
  }
`;

/** Where a copy stands; after three's `project_vertex`. */
export const vehicleStands = /* glsl */ `
  vStands = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; ${readStreetHeight('vStands.xz')} vAhead = normalize((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xz);
`;

/** Uniforms, varyings and functions of the fragment shaders. */
export const vehicleFragment = /* glsl */ `
${screenLightRead}uniform sampler2D uSkyMap, uLetters, uLampMap, uBeamMap; uniform vec4 uLampRect; uniform vec3 uFacing, uLampColour, uBeamRect; uniform mat3 uGlowColours; uniform float uSkyLevel, uNight, uWet;
${streetHeightFragment}
${lampSpillRead}flat varying int vFace; varying vec3 vMark, vPlace, vStands; flat varying vec4 vPaint, vState, vMore; flat varying vec2 vAhead;
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float softNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + 1.0), f.x), f.y); }
// what a polished thing in a street sees: the road, the houses on both sides with their shops, and the sky over them, which opens along the street
vec3 streetMirror(vec3 r, float rough) {
  vec3 up = vec3(r.x, abs(r.y), r.z);
  vec3 sky = textureLod(uSkyMap, vec2(atan(up.z, up.x) / 6.2831853 + 0.5, asin(clamp(up.y, 0.0, 1.0)) / 3.14159265 + 0.5), rough * 6.0).rgb * uSkyLevel;
  float level = max(length(r.xz), 1e-3), side = r.x * vAhead.y - r.z * vAhead.x, across = abs(side) / level, rise = r.y / level;
  float reach = 8.5 / max(across, 0.05), along = dot(vStands.xz + r.xz / level * reach, vAhead), block = floor(along / 12.0), one = hash21(vec2(block, sign(side) + 3.0));
  float roof = (9.0 + 15.0 * one * one) / reach, soft = 0.09 + rough * 0.6;
  float over = smoothstep(roof - soft, roof + soft, rise);
  float height = rise * reach + vStands.y - vStreet;
  vec2 bay = vec2(along / 2.6, height / 3.3);
  float near = (1.0 - smoothstep(0.05, 0.5, max(fwidth(bay.x), fwidth(bay.y)) + rough)) * (1.0 - smoothstep(16.0, 40.0, reach));
  vec2 cell = abs(fract(bay) - 0.5);
  // lacquer is a soft mirror: its windows run out into the wall
  float pane = mix(0.22, smoothstep(0.38, 0.12, cell.x) * smoothstep(0.42, 0.18, cell.y), near) * smoothstep(0.0, 0.1, rise), shop = smoothstep(0.0, 1.8, height) * smoothstep(3.8, 2.8, height) * step(0.35, hash21(vec2(block, sign(side) + 9.0)));
  vec3 house = uFacing * (0.75 + 0.5 * one) * mix(1.0, 0.82, pane) + sky * pane * 0.06 + vec3(1.0, 0.68, 0.36) * pane * uNight * 0.3 * step(0.5, hash21(floor(bay) + block));
  house += vec3(1.0, 0.74, 0.45) * uNight * shop * (0.35 + 0.55 * hash21(vec2(floor(along / 4.0), 5.0)));
  // the road lies darker near by, where the thing itself keeps the light off it
  vec3 road = uFacing * vec3(0.62, 0.64, 0.68) * mix(0.35, 1.0, smoothstep(-0.95, -0.15, r.y));
  // pressed sheet is never quite flat: in lacquer the foot of the houses melts into the road, or every ripple would draw it ragged
  float melt = min(1.0, rough * 45.0);
  vec3 seen = mix(mix(road, house, smoothstep(-0.1 - rough - 0.12 * melt, 0.02 + rough + 0.24 * melt, rise)), sky, over);
  if (uNight > 0.0) {
    // the lamps over the pavements, one after another
    vec2 off = vec2((fract(along / 24.0) - 0.5) * 24.0, height - 7.5) / (0.45 + rough * 14.0);
    seen += uLampColour * uNight * 2.2 * exp(-dot(off, off)) / (1.0 + rough * 40.0);
  }
  // the screens on the fronts run over it as bands of their colours
  return seen + screenLightAt(vStands + r * (1.5 + 3.0 * rough), r) * (1.0 - 0.5 * rough);
}
// what lights a thing in a street by night, as it does the walls beside it (city-material.js): the lamps, shop windows and signs, the
// lamps of what drives by, and a little of the sky
vec3 lampShine(vec3 way) {
  vec4 glow = texture2D(uLampMap, (vStands.xz + way.xz * 0.9 - uLampRect.xy) * uLampRect.zw);
  float height = max(0.0, vStands.y - vStreet), up = max(way.y, 0.0);
  vec3 shone = uLampColour * glow.r * mix(0.62, 1.0, smoothstep(0.0, 0.7, way.y)) + uGlowColours * glow.gba * exp(-height * 0.3);
  vec2 spot = (vStands.xz + way.xz * 0.5 - uBeamRect.xy) * uBeamRect.z;
  if (uBeamRect.z > 0.0 && abs(spot.x - 0.5) < 0.5 && abs(spot.y - 0.5) < 0.5) {
    // its own red and its own indicator reach little of it
    vec3 beam = texture2D(uBeamMap, spot).rgb;
    shone += (vec3(1.5, 1.44, 1.3) * beam.r + (vec3(2.6, 0.09, 0.05) * beam.g + vec3(2.4, 0.9, 0.06) * beam.b) * 0.25) * exp(-height * 0.9) * mix(1.0, 0.5, up);
  }
  return (shone + vec3(0.13, 0.14, 0.2) + lampSpillAt(vStands, height, way)) * uNight;
}
// a sign out of the picture of letters: 1 on its strokes
float letter(vec2 at, float which) {
  if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) return 0.0;
  vec2 cell = vec2(mod(which, ${LETTER_CELLS.columns}.0), floor(which / ${LETTER_CELLS.columns}.0));
  float far = texture2D(uLetters, (cell + clamp(at, 0.03, 0.97)) / vec2(${LETTER_CELLS.columns}.0, ${LETTER_CELLS.rows}.0)).r - 0.5;
  // from one cell to the next the picture jumps, which is no slope
  return clamp(far / clamp(fwidth(far), 0.02, 0.4) + 0.5, 0.0, 1.0) * step(far, 0.5);
}
`;

/** What is seen in a room behind a pane that is painted; the skin's fragment shader alone needs it. */
export const vehicleRoom = /* glsl */ `
// how much of a ball round a place lies on a line of sight, its edge as soft as a pixel
float inSight(vec3 from, vec3 way, vec3 at, vec3 size, float soft) {
  vec3 o = (from - at) / size, d = way / size; float along = -dot(o, d) / dot(d, d);
  return 1.0 - smoothstep(1.0 - soft, 1.0 + soft, length(o + d * along));
}
// the light behind a pane from afar: the street through the windows opposite, seats and heads dark before it
vec3 roomSeen(vec3 pane, vec3 mark, vec3 toPane, float crew) {
  vec3 way = vec3(toPane.x * vAhead.y - toPane.z * vAhead.x, toPane.y, dot(toPane.xz, vAhead));
  bool car = mark.x > 0.0; float half_ = car ? mark.x + 0.27 : 1.12;
  float low = car ? mark.y - 0.24 : mark.y - 0.55, high = car ? mark.y + 0.1 : mark.y + 0.62;
  float side = abs(way.x) > 1e-3 ? (sign(way.x) * half_ - pane.x) / way.x : 1e3;
  vec3 out_ = pane + way * side; float soft = 0.05 + 0.03 * length(vViewPosition) * 0.1;
  float open = smoothstep(low - soft, low + soft, out_.y) * smoothstep(high + soft, high - soft, out_.y);
  if (car) open *= smoothstep(1.5, 1.1, abs(out_.z - mark.z + 0.3));
  if (car) {
    float px = clamp(length(vViewPosition) * 0.012, 0.08, 0.6);
    for (int i = 0; i < 2; i++) {
      vec3 seat = vec3(i == 0 ? mark.x : -mark.x, mark.y, mark.z);
      open *= 1.0 - inSight(pane, way, seat + vec3(0.0, -0.42, -0.1), vec3(0.25, 0.36, 0.1), px);
      open *= 1.0 - inSight(pane, way, seat + vec3(0.0, -0.06, -0.2), vec3(0.13, 0.09, 0.05), px);
      if (crew > float(i) + 0.5) {
        open *= 1.0 - inSight(pane, way, seat, vec3(0.085, 0.13, 0.1), px);
        open *= 1.0 - inSight(pane, way, seat + vec3(0.0, -0.4, 0.05), vec3(0.23, 0.3, 0.14), px);
      }
    }
  }
  return streetMirror(toPane, 0.1) * open * 0.3;
}
`;

let letters = null;

/**
 * The picture of the letters that plates and signs are set with; one for all.
 * @returns {THREE.DataTexture} The texture.
 */
function letterTexture() {
  if (letters) return letters;
  const { data, width, height } = letterTexels();
  letters = new THREE.DataTexture(data, width, height, THREE.RedFormat);
  letters.minFilter = letters.magFilter = THREE.LinearFilter;
  letters.needsUpdate = true;
  return letters;
}

/**
 * The uniforms both shaders read.
 *
 * @param {object} uniforms What the town's windows share (`cityGlassUniforms`), with the lamps of its streets and how high these lie
 *   (`cityUniforms`; `uSpill`: how much of the lamps' light the street throws back at them; `uStreetMap` and `uStreetRect` hold the heights, laid by
 *   `laySlopingStreets`).
 * @returns {object} Those of them that vehicles need.
 */
export function vehicleUniforms(uniforms) {
  const {
      uSkyMap,
      uFacing,
      uSkyLevel,
      uNight,
      uWet,
      uStreet,
      uStreetMap,
      uStreetRect,
      uLampMap,
      uLampRect,
      uLampColour,
      uGlowColours,
      uSpill,
      uBeamMap,
      uBeamRect,
    } = uniforms,
    { uScreenLight, uScreenLightRect, uScreenLightGrid } = uniforms.uScreenLight ? uniforms : screenLightUniforms();
  return {
    uSkyMap,
    uFacing,
    uSkyLevel,
    uNight,
    uWet,
    uStreet,
    uStreetMap,
    uStreetRect,
    uLampMap,
    uLampRect,
    uLampColour,
    uGlowColours,
    uSpill,
    uBeamMap,
    uBeamRect,
    uScreenLight,
    uScreenLightRect,
    uScreenLightGrid,
    uLetters: { value: letterTexture() },
  };
}
