/**
 * The skin of a town's vehicles, one material for every kind: lacquered paint with flakes of metal in it and dust low down, the gaps
 * between panels, plastic, chrome, tyres, lamps and what is seen inside; and the glass of windows and lamps, a second one, drawn over it
 * near by. Wheels are turned and steered in the vertex shader, and what is polished mirrors the street it stands in.
 *
 * @level matter
 * @module
 */

import * as THREE from 'three';
import { VEHICLE_FACE } from '../../geometry/vehicles/vehicle-mesh.js';
import { LETTERS } from '../../math/textures/letter-texels.js';
import {
  vehicleFragment,
  vehicleNormal,
  vehiclePlace,
  vehicleRoom,
  vehicleStands,
  vehicleUniforms,
  vehicleVertex,
} from './vehicle-shader.js';

const is = name => `vFace == ${VEHICLE_FACE[name]}`;
const any = (...names) => names.map(is).join(' || ');

const spell = word => [...word].map(sign => LETTERS.indexOf(sign)).join(', ');

/**
 * @typedef {object} VehicleHabits What the vehicles of one place have of their own.
 * @property {string | null} [says=null] What the signs of its buses and trams say, at most ten letters, figures and spaces; else each a number and a place of its own.
 * @property {string[]} [plates] What the number plates say, one of them for each copy by its own number, at most nine signs: a country's own order of them. `?` and `#` in it are a letter and a
 *   figure drawn for each: `['06 ??? ##', '06 ?? ###']`; two letters, two figures and three letters unless given.
 * @property {string} [letters] The letters that `?` is one of, where a country leaves some out.
 * @property {string} [cabPlate] A separate plate pattern for cabs, unless they bear their roof number.
 * @property {string} [cabWord=TAXI] Up to six capitals or figures on the roof, unless the cabs are numbered.
 * @property {boolean} [cabNumbers=false] Whether a cab bears a number of its own, on its roof and wide on its plate.
 * @property {number} [dirt=0] How dirty they are beyond a little dust low down, 0 to 1: 1 for a town where it rains and nobody washes them.
 */

const SIGN = 10; // letters a line's sign has room for
// What the sign of a line says: a word of the place's own, in its middle, or the number of a line and one of three places it goes to.
function signOf(says) {
  if (!says)
    return /* glsl */ `
  const int places[21] = int[21](${spell('HARBOURSTATIONGARDENS')});
  if (i < 0 || i > 9 || i == 2) return 0.0;
  float which = i < 2 ? floor(hash21(vec2(float(i) + 3.0, vMore.x * 311.0)) * 9.0) + 1.0 : float(places[int(floor(fract(vMore.x * 41.0) * 3.0)) * 7 + i - 3]);`;
  const word = says.toUpperCase();
  if (word.length > SIGN || [...word].some(sign => sign !== ' ' && !LETTERS.includes(sign)))
    throw new RangeError(`A line's sign says at most ${SIGN} letters of ${LETTERS} and spaces, not "${says}"`);
  const first = Math.floor((SIGN - word.length) / 2);
  return /* glsl */ `
  const int word[${word.length}] = int[${word.length}](${spell(word)});
  if (i < ${first} || i >= ${first + word.length} || word[i - ${first}] < 0) return 0.0;
  float which = float(word[i - ${first}]);`;
}

// What a plate says: one of those there are, by the copy's number, and whatever of it is drawn for each. `from` is where a sign begins, in signs, a space being half of one.
const PLATE = 9; // signs and spaces a plate has room for
function plateOf(plates, letters, cabPlate) {
  const own = [...letters.toUpperCase()].map(sign => LETTERS.indexOf(sign));
  if (!own.length || own.includes(-1)) throw new RangeError(`The letters of plates are some of ${LETTERS}, not "${letters}"`);
  // each sign as its letter and where it begins, -1 past the last
  const patterns = cabPlate ? [...plates, cabPlate] : plates;
  const cells = patterns.flatMap(plate => {
    const word = plate.toUpperCase();
    if (word.length > PLATE || [...word].some(sign => sign !== ' ' && !(sign in DRAWN) && !LETTERS.includes(sign)))
      throw new RangeError(
        `A plate says at most ${PLATE} letters of ${LETTERS}, spaces, and ? and # for a letter and a figure of its own, not "${plate}"`,
      );
    let at = 0;
    const signs = [...word].flatMap(sign => {
        const cell = sign === ' ' ? [] : [[DRAWN[sign] ?? LETTERS.indexOf(sign), at]];
        at += sign === ' ' ? 0.5 : 1;
        return cell;
      }),
      left = (PLATE_SIGNS - at) / 2; // in the middle of it
    return Array.from({ length: PLATE }, (_, i) => (signs[i] ? [signs[i][0], signs[i][1] + left] : [-1, 0]));
  });
  return /* glsl */ `
  float x = (at.x - 0.075) / 0.85 * ${PLATE_SIGNS.toFixed(1)}, from = -1.0, which = 0.0, nth = 0.0;
  const vec2 signs[${cells.length}] = vec2[${cells.length}](${cells.map(([sign, at]) => `vec2(${sign.toFixed(1)}, ${at.toFixed(2)})`).join(', ')});
  const float letters[${own.length}] = float[${own.length}](${own.map(letter => letter.toFixed(1)).join(', ')});
  int own = ${cabPlate ? `hired ? ${plates.length * PLATE} : ` : ''}int(floor(fract(vMore.x) * ${plates.length.toFixed(1)})) * ${PLATE};
  for (int i = 0; i < ${PLATE}; i++) { vec2 one = signs[own + i]; if (one.x > -1.0 || one.x < -1.5) if (x >= one.y && x < one.y + 1.0) { from = one.y; which = one.x; nth = float(i); } }
  if (from < 0.0) return 0.0;
  // what is drawn for each
  float pick = hash21(vec2(nth + 1.0, vMore.x * 917.0));
  if (which < -2.5) which = floor(pick * 10.0);
  else if (which < 0.0) which = letters[int(floor(pick * ${own.length.toFixed(1)}))];`;
}
const DRAWN = { '?': -2, '#': -3 }, // a letter and a figure that are drawn for each
  PLAIN = ['?? ## ???'],
  A_TO_Z = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const PLATE_SIGNS = 8; // the breadth of a plate, in signs

const GAP = 0.0024; // metres: half the breadth of the gap between two panels

// a cab's is the number on its roof, set wide
const CAB_PLATE = /* glsl */ `
  if (hired) { float far = ((at.x - 0.075) / 0.85 * 8.0 - 1.3) / 1.35, i = floor(far); return i < 0.0 || i > 3.0 ? 0.0 : letter(vec2((far - i) * 1.2 - 0.1, (at.y - 0.16) / 0.68), cabNumber(i)); }`;

function cabSign(word, numbered) {
  const count = numbered ? 4 : word.length;
  if (!numbered && (!count || count > 6 || [...word].some(sign => !LETTERS.includes(sign))))
    throw new RangeError(`A cab sign takes one to six letters of ${LETTERS}, not "${word}"`);
  return /* glsl */ `
    ${numbered ? '' : `const int taxi[${count}] = int[${count}](${spell(word)});`}
    float x = mark.y * ${count}.0;
    int i = int(clamp(x, 0.0, ${count - 1}.0));
    return letter(vec2(x - float(i), mark.z), ${numbered ? 'cabNumber(float(i))' : 'float(taxi[i])'});`;
}

const declarationsOf = ({ says, plates, letters, cabPlate, cabWord, cabNumbers }) => /* glsl */ `
${vehicleFragment}
${vehicleRoom}
uniform float uDirt;
float coatShare, coatRough, insideShare; vec3 bumped; bool within;
const float NIGHT = 1.5; // the lights' state from which they burn as by night
float lit(float level) { return step(level, vState.z); }
// 1 where a lamp for turning burns on this side
float turning() { float turn = floor(vState.w * 0.5 + 0.01); return turn > 0.5 && (turn > 2.5 || (turn < 1.5) == (vPlace.x > 0.0)) ? 1.0 : 0.0; }
float braking() { return mod(floor(vState.w + 0.01), 2.0); }
// a cab's own number: a figure, a letter and two figures
float cabNumber(float i) { float pick = hash21(vec2(i + 1.0, vMore.x * 613.0)); return i == 1.0 ? 10.0 + floor(pick * 26.0) : 1.0 + floor(pick * 9.0); }
// a plate's letters
float plateLetters(vec2 at, bool hired) {${cabNumbers ? CAB_PLATE : ''}${plateOf(plates, letters, cabNumbers ? null : cabPlate)}
  return letter(vec2(x - from, (at.y - 0.16) / 0.68), which);
}
// what a sign says: a taxi's word, or the number of a line and one of three places it goes to
float signInk(vec3 mark) {
  if (mark.x < 9.5) return 0.0;
  if (mark.x < 10.5) { ${cabSign(cabWord, cabNumbers)} }
  float x = mark.y * 11.0 - 0.5, y = (mark.z - 0.12) / 0.76; int i = int(floor(x));
${signOf(says)}
  return letter(vec2(x - float(i), y), which);
}
`;

const surface = /* glsl */ `
  vec3 glow = vec3(0.0); bumped = vec3(0.0);
  coatShare = 0.0; coatRough = 0.05; insideShare = 1.0;
  float bodyRough = 0.7, bodyMetal = 0.0, seed = vMore.x, years = fract(seed * 7.31);
  bool painted = ${any('paint', 'second')};
  // a sliver of a triangle can turn its back at a bend of the skin: only what truly looks away is the inside
  within = !gl_FrontFacing && dot(vNormal, vViewPosition) < -0.12 * length(vViewPosition);
  if (within) { diffuseColor.rgb = vPaint.a < -0.5 ? vec3(0.3, 0.295, 0.28) : vec3(0.028, 0.027, 0.026); // a bus and a tram are lined with something pale
    bodyRough = 0.85; insideShare = 0.3; }
  else if (painted || ${is('gloss')}) {
    diffuseColor.rgb = ${is('gloss')} ? vec3(0.006) : ${is('second')} ? mix(vec3(0.72, 0.72, 0.7), vPaint.rgb, step(vPaint.a, -0.5)) : vPaint.rgb;
    float metal = painted ? clamp(vPaint.a, 0.0, 1.0) : 0.0;
    coatShare = 1.0; coatRough = 0.018;
    if (metal > 0.0) {
      // flakes: each its own way about, gone before they are smaller than a pixel
      vec3 eye = normalize(vViewPosition); float facing = clamp(dot(normalize(vNormal), eye), 0.0, 1.0);
      diffuseColor.rgb *= mix(0.62, 1.12, facing * facing);
      vec3 grain = floor(vPlace * 800.0);
      float seen = 1.0 - smoothstep(0.4, 1.4, length(vViewPosition) * 0.5);
      if (seen > 0.0) diffuseColor.rgb *= 1.0 + seen * metal * (hash21(grain.xy + grain.z * 17.3) - 0.45) * 0.4;
    }
    bodyRough = mix(0.55, 0.36, metal); bodyMetal = metal * 0.55;
    if (painted) {
      // an old one has been washed and has stood in the sun too often: paler, and a duller mirror
      float old = smoothstep(0.72, 1.0, years);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * 1.1 + 0.01, old * 0.07); coatRough = mix(0.018, 0.16, old); coatShare = 1.0 - 0.35 * old;
    }
    // dust gathers low down and behind the wheels, and is washed off by the rain
    float cloud = softNoise(vPlace.zy * 3.1 + seed * 71.0) * 0.6 + softNoise(vPlace.zy * 13.0 + seed * 9.0) * 0.4;
    float dust = (smoothstep(0.62, 0.16, vPlace.y + cloud * 0.22) * 0.5 + 0.045 * cloud) * mix(0.25, 1.15, years) * (1.0 - 0.75 * uWet);
    if (uDirt > 0.0) {
      // a car that is out in every weather: soft patches low on its doors and what the wheels have thrown up round them and behind, no two sides alike
      vec2 lies = vec2(vPlace.z + vPlace.x * 0.83, vPlace.y) + seed * 37.0; float patches = softNoise(lies * vec2(1.1, 1.7)) * 0.65 + softNoise(lies * vec2(3.7, 4.3)) * 0.35, thrown = 0.0;
      if (vMark.y != vMark.z) for (int i = 0; i < 2; i++) {
        vec2 off = vPlace.zy - vec2(i == 0 ? vMark.y : vMark.z, 0.3); off.x *= off.x < 0.0 ? 0.6 : 1.15;
        thrown = max(thrown, 1.0 - smoothstep(0.32, 0.96, length(off) + 0.52 * (0.5 - patches) + 0.28 * (0.5 - cloud)));
      }
      float low = (1.0 - smoothstep(0.25, 0.9, vPlace.y + 0.6 * (0.5 - patches))) * smoothstep(0.16, 0.78, patches + 0.35 * (cloud - 0.5));
      dust = clamp(dust + uDirt * mix(0.45, 1.0, years) * (0.05 * patches + 0.7 * low + 0.7 * thrown * (0.55 + 0.45 * cloud)) * (1.0 - 0.4 * uWet), 0.0, 0.8);
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.125, 0.105), dust); coatShare *= 1.0 - dust; bodyMetal *= 1.0 - dust;
  } else if (${is('trim')}) { diffuseColor.rgb = vec3(0.017, 0.017, 0.018); bodyRough = 0.62; diffuseColor.rgb += 0.012 * smoothstep(0.5, 0.15, vPlace.y); }
  else if (${is('dark')}) { diffuseColor.rgb = vec3(0.008); bodyRough = 0.95; insideShare = 0.3; }
  else if (${is('rubber')}) {
    // vMark: how far out, how far across, and round it
    diffuseColor.rgb = vec3(0.013, 0.0127, 0.0123); bodyRough = 0.9;
    float out_ = vMark.x, across = abs(vMark.y), px = max(fwidth(vMark.y), 1e-4);
    if (out_ > 0.97) {
      float groove = min(min(abs(across - 0.13), abs(across - 0.31)), 0.2) - 0.022;
      float cut = 1.0 - smoothstep(-px, px, groove);
      float bar = abs(fract(vMark.z * 11.0 + across * 1.6 + step(0.0, vMark.y) * 0.5) - 0.5), pb = fwidth(vMark.z * 11.0);
      cut = max(cut, (1.0 - smoothstep(0.06 - pb, 0.06 + pb, bar)) * (1.0 - smoothstep(0.2, 0.5, pb)) * step(0.13, across));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004), cut); diffuseColor.rgb += vec3(0.02, 0.018, 0.015) * (1.0 - cut) * (1.0 - uWet);
    } else {
      float pr = max(fwidth(out_), 1e-4), line = smoothstep(pr * 1.5, 0.0, abs(out_ - 0.92)) + smoothstep(pr * 1.5, 0.0, abs(out_ - 0.79));
      diffuseColor.rgb += 0.02 * min(line, 1.0) * smoothstep(0.03, 0.008, pr) + vec3(0.006, 0.0055, 0.005) * smoothstep(0.86, 0.96, out_);
    }
  } else if (${is('rim')}) {
    vec3 metalOf = fract(seed * 5.17) < 0.62 ? vec3(0.42, 0.43, 0.44) : fract(seed * 11.3) < 0.6 ? vec3(0.05, 0.051, 0.054) : vec3(0.2, 0.205, 0.21);
    bodyRough = 0.34; bodyMetal = 0.75; coatShare = 0.5; coatRough = 0.12; diffuseColor.rgb = metalOf;
    if (vMark.x != 0.0) {
      // farther off the spokes are drawn on it
      float r = length(vMark.yz), a = atan(vMark.z, vMark.y) / 6.2831853, w = max(fwidth(r), 0.01);
      float open;
      if (vMark.x > 0.0) { float spoke = abs(fract(a * vMark.x + 0.5) - 0.5) * 2.0; open = smoothstep(0.3 - w * 4.0, 0.3 + w * 4.0, spoke - 0.12 * r) * smoothstep(0.17, 0.17 + w * 2.0, r) * (1.0 - smoothstep(0.66, 0.66 + w * 2.0, r)); }
      else { float hole = abs(fract(a * -vMark.x) - 0.5) * 2.0; open = smoothstep(0.5, 0.5 + w * 6.0, hole) * smoothstep(0.42, 0.42 + w * 2.0, r) * (1.0 - smoothstep(0.55, 0.55 + w * 2.0, r)); diffuseColor.rgb = mix(vec3(0.33, 0.335, 0.34), vec3(0.12), smoothstep(0.2, 0.17, r)); }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.008), open); bodyMetal *= 1.0 - open; coatShare *= 1.0 - open;
    }
    else { diffuseColor.rgb *= 1.0 - 0.85 * vMark.y; insideShare = 1.0 - 0.75 * vMark.y; coatShare *= 1.0 - vMark.y; } // the well behind the spokes lies in their shadow
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.042, 0.035), 0.3 * fract(seed * 3.7));
  } else if (${is('steel')}) { diffuseColor.rgb = vec3(0.27, 0.26, 0.25) * (0.8 + 0.2 * sin(length(vMark.yz) * 260.0)); bodyRough = 0.42; bodyMetal = 0.9; insideShare = 0.6; }
  else if (${is('bright')}) { diffuseColor.rgb = vec3(0.52); bodyRough = 0.2; bodyMetal = 1.0; coatShare = 0.6; if (vMark.x == 5.0) { diffuseColor.rgb = vec3(0.7); glow = vec3(1.0, 0.94, 0.8) * lit(NIGHT) * 2.6; } }
  else if (${is('mirror')}) { diffuseColor.rgb = vec3(0.02); coatShare = 18.0; coatRough = 0.0; }
  else if (${is('mesh')}) {
    // slats, a little brighter where they turn up to the sky
    float at = vPlace.y / 0.027, w = fwidth(at), slat = fract(at), seen = 1.0 - smoothstep(0.35, 0.9, w);
    float face = smoothstep(0.0, 0.08 + w, slat) * smoothstep(0.52 + w, 0.44, slat);
    diffuseColor.rgb = mix(vec3(0.009), mix(vec3(0.003), vec3(0.03) + 0.05 * smoothstep(0.32, 0.46, slat), face), seen); bodyRough = 0.4; insideShare = 0.55;
  } else if (${is('plate')}) {
    vec2 at = vMark.yz; float rim = min(min(at.x, 1.0 - at.x) * 0.52, min(at.y, 1.0 - at.y) * 0.112), w = max(fwidth(rim), 1e-5);
    float ink = max(plateLetters(at, vMark.x > 9.5), smoothstep(0.0045 + w, 0.0045, rim) * smoothstep(0.0018, 0.0018 + w, rim));
    diffuseColor.rgb = mix(vec3(0.62, 0.62, 0.59), vec3(0.012), ink); bodyRough = 0.42; coatShare = 0.4; coatRough = 0.2;
    glow = vec3(0.5, 0.47, 0.4) * (1.0 - ink) * lit(NIGHT) * step(vPlace.z, 0.0) * 0.5;
  } else if (${is('bowl')}) { diffuseColor.rgb = vec3(0.2, 0.205, 0.215); bodyRough = 0.3; bodyMetal = 0.8; insideShare = 0.7; glow = vec3(1.0, 0.93, 0.8) * lit(NIGHT) * 0.12 * step(0.0, vPlace.z); }
  else if (${is('beam')}) {
    float r = length(vMark.yz);
    diffuseColor.rgb = mix(vec3(0.03, 0.035, 0.045), vec3(0.22, 0.25, 0.3), smoothstep(0.35, 0.95, r)); bodyRough = 0.1; coatShare = 1.6; coatRough = 0.0;
    glow = vec3(1.0, 0.95, 0.86) * lit(NIGHT) * mix(26.0, 6.0, smoothstep(0.1, 0.9, r));
  } else if (${is('daylight')}) { diffuseColor.rgb = vec3(0.62, 0.64, 0.66); bodyRough = 0.3; glow = mix(vec3(1.0, 0.98, 0.95) * lit(0.5) * mix(5.0, 2.2, lit(NIGHT)), vec3(1.0, 0.36, 0.02) * 4.5, turning()); }
  else if (${is('turn')}) { diffuseColor.rgb = vec3(0.4, 0.16, 0.02); bodyRough = 0.35; glow = vec3(1.0, 0.34, 0.015) * 6.0 * turning(); }
  else if (${is('tail')}) { diffuseColor.rgb = vec3(0.3, 0.008, 0.01); bodyRough = 0.35; glow = vec3(1.0, 0.006, 0.008) * (lit(NIGHT) * 4.5 + braking() * 4.0); }
  else if (${is('brake')}) { diffuseColor.rgb = vec3(0.3, 0.008, 0.01); bodyRough = 0.35; glow = vec3(1.0, 0.008, 0.01) * (lit(NIGHT) * 0.6 + braking() * 6.0); }
  else if (${is('reverse')}) { diffuseColor.rgb = vec3(0.5); bodyRough = 0.35; }
  else if (${is('headlamp')}) {
    // the whole lamp in one: a bright floor with dark lenses in it
    float lens = 0.7 * smoothstep(0.35, 0.65, softNoise(vec2(vPlace.x * 14.0 + 4.0, vPlace.z * 6.0)));
    diffuseColor.rgb = mix(vec3(0.26, 0.27, 0.285), vec3(0.05, 0.055, 0.06), lens); bodyRough = 0.3; bodyMetal = 0.4; coatShare = 1.0; coatRough = 0.01;
    glow = vec3(1.0, 0.95, 0.86) * (lit(NIGHT) * mix(3.0, 18.0, lens) + lit(0.5) * 0.7) + vec3(1.0, 0.36, 0.02) * 4.0 * turning() * smoothstep(0.55, 0.75, abs(vPlace.x));
  } else if (${is('taillamp')}) {
    diffuseColor.rgb = vec3(0.09, 0.002, 0.003) * (0.75 + 0.5 * step(0.5, fract(vPlace.x * 55.0)) * (1.0 - smoothstep(0.3, 0.8, fwidth(vPlace.x * 55.0)))); bodyRough = 0.3; coatShare = 1.0; coatRough = 0.02;
    glow = vec3(1.0, 0.006, 0.008) * (lit(NIGHT) * 3.4 + braking() * 4.0) + vec3(1.0, 0.34, 0.02) * 2.5 * turning() * smoothstep(0.6, 0.72, abs(vPlace.x));
  } else if (${is('pane')}) {
    // a dark room with what is seen through it
    diffuseColor.rgb = vec3(0.011, 0.012, 0.013); bodyRough = 0.5; coatShare = 1.15; coatRough = 0.004;
    if (vMark.y > 0.0) glow = roomSeen(vPlace, vMark, normalize(vStands - cameraPosition), vMore.y);
    if (vPaint.a < -0.5) {
      // who rides sits dark before the lit saloon, two and two; the driver's cab at both ends is dark but for what light comes through its door
      vec2 row = vec2(vPlace.z / 0.82, vPlace.y - vMark.y + 0.1); float who = fract(sin(floor(row.x) * 12.99 + seed * 78.2 + step(0.0, vPlace.x) * 3.7) * 4375.5);
      row.x = (fract(row.x) - 0.35 - 0.3 * who) * 0.82; float soft_ = max(0.02, fwidth(vPlace.z) + fwidth(vPlace.y));
      float head = smoothstep(soft_, -soft_, length(row / vec2(0.8, 1.0)) - 0.13), body_ = smoothstep(soft_, -soft_, length((row + vec2(0.0, 0.46)) / vec2(0.72, 1.0)) - 0.33);
      float ends = abs(dot(inverseTransformDirection(normalize(vNormal), viewMatrix).xz, vAhead));
      glow = vec3(1.0, 0.86, 0.62) * lit(NIGHT) * mix(0.3, 0.8, smoothstep(vMark.y - 0.5, vMark.y + 0.6, vPlace.y)) * (0.8 + 0.4 * softNoise(vPlace.zy * vec2(2.6, 1.1)));
      glow *= mix(1.0 - 0.88 * max(head, body_) * step(0.45, who), 0.1, smoothstep(0.5, 0.85, ends));
    }
  } else if (${is('cloth')}) { diffuseColor.rgb = vPaint.a < -0.5 ? (fract(seed * 3.3) < 0.5 ? vec3(0.03, 0.06, 0.16) : vec3(0.16, 0.02, 0.025)) * (0.75 + 0.5 * softNoise(vPlace.xy * 23.0)) : fract(seed * 3.3) < 0.7 ? vec3(0.034, 0.034, 0.036) : fract(seed * 23.0) < 0.5 ? vec3(0.15, 0.12, 0.085) : vec3(0.09, 0.09, 0.092); bodyRough = 0.88; insideShare = 0.42; }
  else if (${is('board')}) { diffuseColor.rgb = vec3(0.022); bodyRough = 0.7; insideShare = 0.5; }
  else if (${is('dial')}) { diffuseColor.rgb = vec3(0.004); bodyRough = 0.15; glow = vec3(0.16, 0.3, 0.42) * lit(0.5) * 0.35 * step(0.4, softNoise(vPlace.xy * 60.0)); }
  else if (${is('sign')}) {
    float ink = signInk(vMark);
    if (vMark.x > 10.5) { diffuseColor.rgb = vec3(0.006); bodyRough = 0.3; coatShare = 1.0; coatRough = 0.01; glow = vec3(1.0, 0.56, 0.08) * ink * lit(0.5) * mix(1.3, 2.4, lit(NIGHT)); }
    else { diffuseColor.rgb = mix(vec3(0.78, 0.6, 0.14), vec3(0.012), ink); bodyRough = 0.4; coatShare = 0.7; coatRough = 0.05; glow = vec3(1.0, 0.72, 0.24) * lit(NIGHT) * 1.6 * (1.0 - ink); }
  }
  // a bus and a tram are lit within by night, but for a deck under the sky
  if (vPaint.a < -0.5 && !(vMark.x > 8.5 && vMark.y > 0.5) && (${any('cloth', 'board', 'steel')} || within || (${is('bright')} && vMark.x != 5.0))) glow += (diffuseColor.rgb + 0.12) * vec3(1.0, 0.88, 0.68) * lit(NIGHT) * mix(0.9, 1.6, smoothstep(0.6, 2.6, vPlace.y));
  // the gap to the next panel: dark, its edges rolled in, as broad from every side; farther off a line of shade a pixel broad
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), plain = normalize(vNormal);
  vec2 slope = vec2(dFdx(vMark.x), dFdy(vMark.x));
  if (!within && vMark.x < 0.06 && (painted || ${any('gloss', 'trim', 'taillamp', 'headlamp')})) {
    float pixel = max(length(dx), length(dy)), close = 1.0 - smoothstep(0.002, 0.005, pixel), away = max(0.0, vMark.x), width = max(pixel, 1e-5), roll = 0.0;
    vec3 across = vec3(0.0);
    if (close > 0.0) {
      // how fast the distance grows on the skin, for between two corners it does so unevenly
      vec3 u = cross(dy, plain), v = cross(plain, dx); float area = dot(dx, u);
      across = (slope.x * u + slope.y * v) * sign(area) / max(abs(area), 1e-12);
      float steep = max(length(across), 1e-3);
      away = mix(away, away / steep, close); width = mix(width, length(slope) / steep, close); across /= steep;
      roll = smoothstep(${(GAP * 3.4).toFixed(4)}, ${(GAP * 0.9).toFixed(5)}, away) * smoothstep(0.004, 0.0012, width) * close;
    }
    float open = clamp((${GAP} - away) / max(width, 1e-5) + 0.5, 0.0, 1.0), share = min(1.0, ${(GAP * 2).toFixed(4)} / max(width, 1e-5));
    // broader and fainter by as much, it no longer breaks into dots
    open = mix(share * (1.0 - smoothstep(0.35, 1.5, away / max(width, 1e-5))) * 0.8, open * share, close) * (1.0 - smoothstep(0.012, 0.03, pixel));
    bumped = -across * roll * 0.9;
    diffuseColor.rgb *= 1.0 - open; coatShare *= 1.0 - open; bodyMetal *= 1.0 - open; bodyRough = mix(bodyRough, 1.0, open); insideShare *= 1.0 - 0.9 * open;
  }
  if (uWet > 0.5) { bodyRough *= 0.8; coatShare = coatShare > 0.0 ? coatShare : insideShare == 1.0 ? 0.5 : 0.0; }
`;

const light = /* glsl */ `#include <lights_fragment_end>
  reflectedLight.indirectDiffuse *= insideShare; reflectedLight.indirectSpecular *= insideShare;
  {
    // under the sill the road and the body itself keep the light off
    float low = smoothstep(-0.05, 0.5, vPlace.y) * 0.45 + 0.55; reflectedLight.indirectDiffuse *= low;
    vec3 out_ = inverseTransformDirection(normal, viewMatrix), eye = normalize(vViewPosition);
    reflectedLight.directDiffuse += diffuseColor.rgb * screenLightAt(vStands + out_ * 0.3, out_) * insideShare;
    if (uNight > 0.0) {
      vec3 shone = lampShine(out_);
      reflectedLight.directDiffuse += diffuseColor.rgb * RECIPROCAL_PI * shone * (0.55 + 0.45 * max(0.0, out_.y)) * insideShare;
    }
    if (coatShare > 0.0) {
      vec3 bent = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
      float facing = clamp(dot(normal, eye), 0.0, 1.0), fresnel = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
      fresnel = min(1.0, fresnel * coatShare);
      reflectedLight.directDiffuse *= 1.0 - fresnel; reflectedLight.indirectDiffuse *= 1.0 - fresnel;
      // under the lacquer only the flakes shine by themselves, in the sun as in the light of the sky: a second dull gloss would pale the paint
      float under = mix(1.0, min(1.0, bodyMetal * 1.6), min(1.0, coatShare));
      reflectedLight.directSpecular *= under;
      reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * under
         + streetMirror(bent, coatRough) * fresnel;
      #if NUM_DIR_LIGHTS > 0
        // the sun's own glint in the lacquer
        vec3 halfway = normalize(eye + directionalLights[0].direction);
        float high = max(0.0, dot(normal, halfway)), glint = pow(high, 1800.0) * 26.0 + pow(high, 90.0) * 0.1;
        reflectedLight.directSpecular += min(vec3(9.0), directLight.color * glint * fresnel * step(0.0, dot(normal, directionalLights[0].direction)));
      #endif
    }
  }`;

function placed(shader, uniforms) {
  Object.assign(shader.uniforms, vehicleUniforms(uniforms));
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${vehicleVertex}`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${vehicleNormal}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vehiclePlace}`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${vehicleStands}`);
}

/**
 * The material of the vehicles. Its geometry carries `aFace`, `aWheel` and `aMark` (`buildVehicle`), each copy `iPaint`, its colour,
 * linear, and how metallic it is (-1 for one whose panes are lit from inside by night); `iState`: how far its wheels have turned and how
 * far they are steered (radians), its lights (0 off, 1 by day, 2 by night) and its signals (1 for the brakes, 2 for a left and 4 for a
 * right turn while that lamp is lit); and `iMore`: a number of its own, 0 to 1, from which its plate, its rims and its years come, how many sit in it, and how steeply it dips ahead and
 * leans to its left on its springs.
 *
 * @param {object} uniforms What the town's windows share (`cityGlassUniforms`): the sky, the light of the houses, the lamps, the night and the rain.
 * @param {VehicleHabits} [habits]
 * @returns {THREE.MeshStandardMaterial} For `InstancedMesh`es.
 */
export function createVehicleMaterial(
  uniforms,
  { says = null, plates = PLAIN, letters = A_TO_Z, cabPlate, cabWord = 'TAXI', cabNumbers = false, dirt = 0 } = {},
) {
  const declarations = declarationsOf({ says, plates, letters, cabPlate, cabWord, cabNumbers });
  const material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, shadowSide: THREE.FrontSide });
  material.onBeforeCompile = shader => {
    placed(shader, uniforms);
    Object.assign(shader.uniforms, { uDirt: { value: dirt } });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${declarations}`)
      .replace('#include <map_fragment>', surface)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = bodyRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = bodyMetal;')
      .replace('#include <normal_fragment_maps>', 'if (!gl_FrontFacing && !within) normal = -normal; normal = normalize(normal + bumped);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow;')
      .replace('#include <lights_fragment_end>', light);
  };
  material.customProgramCacheKey = () => `vehicle ${says ?? ''} ${plates} ${letters} ${cabPlate ?? ''} ${cabWord} ${cabNumbers}`;
  return material;
}

/**
 * The glass of the vehicles near by: windows that dim what is behind them and lenses that hardly do, both mirroring the street.
 *
 * @param {object} uniforms As {@link createVehicleMaterial} takes them.
 * @returns {THREE.MeshStandardMaterial} For `InstancedMesh`es of the same copies.
 */
export function createVehicleGlass(uniforms) {
  const material = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, roughness: 1 });
  material.onBeforeCompile = shader => {
    placed(shader, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${vehicleFragment}`)
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        vec3 eye = normalize(vViewPosition), out_ = inverseTransformDirection(normal, viewMatrix), bent = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
        float facing = clamp(dot(normal, eye), 0.0, 1.0), fresnel = 0.075 + 0.925 * pow(1.0 - facing, 5.0);
        // the panes behind are darker than those in front in many a car
        float dim = ${is('window')} ? mix(0.38, vPlace.z < 0.1 && fract(vMore.x * 19.0) < 0.4 ? 0.8 : 0.42, step(vPlace.z, 0.1)) : ${is('lens')} ? 0.06 : 0.35;
        vec3 seen = streetMirror(bent, 0.0) * fresnel;
        #if NUM_DIR_LIGHTS > 0
          vec3 halfway = normalize(eye + directionalLights[0].direction);
          seen += min(vec3(8.0), directionalLights[0].color * pow(max(0.0, dot(normal, halfway)), 9000.0) * 60.0 * fresnel) * step(0.0, dot(normal, directionalLights[0].direction));
        #endif
        vec3 body = ${is('redLens')} ? vec3(0.09, 0.001, 0.002) : ${is('window')} ? vec3(0.006, 0.008, 0.008) : vec3(0.0);
        vec3 around = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse;
        // dust on the glass, and drops in the rain
        body += vec3(0.007, 0.0067, 0.006) * softNoise(vPlace.zy * 5.0 + vMore.x * 30.0) * (1.0 - uWet) * (${is('window')} ? 1.0 : 0.3);
        gl_FragColor = vec4(seen + body * around * (1.0 - fresnel), 1.0 - (1.0 - dim) * (1.0 - fresnel));`,
      )
      .replace('#include <premultiplied_alpha_fragment>', '');
  };
  material.customProgramCacheKey = () => 'vehicle-glass';
  return material;
}
