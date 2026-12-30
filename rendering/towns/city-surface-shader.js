/**
 * The shader text that tells the surfaces of a town of today apart: brick, stone, concrete, render, metal, asphalt, slabs, setts, paint
 * and the rest, each worked out in metres from the numbers its corners carry (`geometry/builder/city-surface.js`).
 *
 * @level matter
 * @module
 */

import { citySoil } from './city-soil.js';
import { lampSpillRead } from '../light/lamp-light.js';
import { COPING, GLOSS, KERB_STONES, PLANKS, SURFACE, SURFACES, WORN_BY } from '../../geometry/builder/city-surface.js';
import { wornEdgeAssign, wornEdgeDeclarations, wornEdgeVertex } from '../materials/worn-edges.js';
import { readStreetHeight, streetHeightFragment, streetHeightVertex } from './street-heights.js';

/** Up to how many metres over its floor a face indoors tells how high it is (`CityFaces.panel`, `seen`). */
export const INDOOR_REACH = 5;

const SIGNAL_BY_DAY = 0.36; // how brightly what always shines does so at noon, of what it does by night: read in the sun, without a halo

const is = name => `kind == ${SURFACE[name]}`;

const wornTable = WORN_BY.map(metres => metres.toFixed(3)).join(', ');

/**
 * What the fragment shader declares: the uniforms, what the vertex shader hands on, and the helpers. `cityJoint(e, half)` is how much of
 * a pixel a joint covers that lies e metres away, `half` its half breadth.
 */
export const cityDeclarations = /* glsl */ `
uniform sampler2D uDetail, uLampMap, uBeamMap, uMirror;
uniform mat4 uMirrorAt;
uniform vec4 uLampRect;
uniform vec3 uLampColour, uBeamRect, uSkylight;
uniform mat3 uGlowColours;
uniform float uWet, uNight, uGleam, uMirrorOn, uPolish, uPlain, uDamp, uIndoors;
uniform vec4 uSettFans[20];
${streetHeightFragment}
${lampSpillRead}varying vec4 vPaint; varying vec2 vAlong; varying vec2 vSeen; flat varying vec2 vMade;
float cityGloss, cityMetal, cityGlow, cityRough, cityStands;
const float WORN_BY[${SURFACES}] = float[${SURFACES}](${wornTable});
${wornEdgeDeclarations}float cityHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cityJoint(float e, float halfWide, float pixel) { return clamp((halfWide - e) / max(pixel, 1e-4) + 0.5, 0.0, 1.0); }
// how much of a pixel a crack covers that lies e metres away: one much thinner than the pixel only greys it
float cityHairline(float e, float halfWide, float pixel) { return (1.0 - smoothstep(halfWide, halfWide + 0.002 + pixel, e)) * min(1.0, 3.0 * halfWide / pixel); }
// a line cut into lengths of which no two are alike: which one, and how far its two ends are, in the mean length of one
vec3 cityUneven(float v, float line) {
  float i = floor(v), low = i + 0.62 * (cityHash(vec2(i, line)) - 0.5), high = i + 1.0 + 0.62 * (cityHash(vec2(i + 1.0, line)) - 0.5);
  if (v < low) { high = low; i -= 1.0; low = i + 0.62 * (cityHash(vec2(i, line)) - 0.5); }
  else if (v >= high) { low = high; i += 1.0; high = i + 1.0 + 0.62 * (cityHash(vec2(i + 1.0, line)) - 0.5); }
  return vec3(i, v - low, high - v);
}
// how much of a pixel the joints of a course cover: sharp near by, their mean share far off
float cityJoints(vec2 f, vec2 size, float halfWide, float pixel) {
  vec2 e = min(f, 1.0 - f) * size;
  float near = max(cityJoint(e.x, halfWide, pixel), cityJoint(e.y, halfWide, pixel)), mean = 2.0 * halfWide * (1.0 / size.x + 1.0 / size.y);
  return mix(near, mean, smoothstep(0.25, 0.7, pixel / min(size.x, size.y)));
}
// small cubes in fans that lie over one another as scales, row over row by half a fan: where in its stone a point is, which stone it is, and which fan that is of and how near its rim, 0 to 1. laid: half a fan, a stone, half a joint, how low its rings' middle is
void cityFans(vec2 q, vec4 laid, out vec2 f, out vec2 stone, out vec3 whole) {
  float half_ = laid.x, row = floor(q.y / half_), low = laid.w * half_; vec2 at = vec2(0.0), fan = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    float r = row + float(i), aside = mod(r, 2.0) * half_, n = floor((q.x - aside) / (2.0 * half_) + 0.5);
    at = vec2(q.x - aside - n * 2.0 * half_, q.y - r * half_); fan = vec2(n, r);
    if (dot(at, at) <= half_ * half_) break;
  }
  // rings from its rim inward; whole stones in each, laid across the joints of the last. The rim is round its own middle, the rings round one lower down
  float out_ = half_ + low, ring = (out_ - length(at + vec2(0.0, low))) / laid.y, k = floor(ring), mid = max(out_ - (k + 0.5) * laid.y, laid.y * 0.5),
    along = atan(at.x, at.y + low) * max(3.0, floor(6.2831853 * mid / laid.y + 0.5)) / 6.2831853 - 0.5 * mod(k, 2.0);
  f = vec2(fract(along), fract(ring)); stone = vec2(floor(along) + 31.0 * fan.x, k + 53.0 * fan.y); whole = vec3(fan, length(at) / half_);
}
// Use the same metre coordinates on either side of a tile cut. Four adjacent panels share a centre.
// Round the number of stones to a whole ring so the two sides of the angular seam meet.
void cityCourses(vec2 q, vec4 laid, float panel, float pattern, out vec2 f, out vec2 stone, out vec3 whole) {
  if (pattern < 0.5) { cityFans(q, laid, f, stone, whole); return; }
  vec2 cell;
  if (pattern == 4.0) {
    // The centres form two rectangular lattices. The nearer centre owns the stone, including across tile boundaries.
    vec2 pitch = vec2(1.0, 1.7320508), at = q / laid.y;
    vec2 a = floor(at / pitch + 0.5), b = floor(at / pitch) + 0.5;
    vec2 da = at - a * pitch, db = at - b * pitch;
    bool first = dot(da, da) <= dot(db, db);
    f = (first ? da : db) + 0.5;
    stone = 2.0 * (first ? a : b);
    whole = vec3(0.0);
    return;
  }
  if (pattern == 2.0) {
    cell = q / laid.y;
    cell.x += 0.5 * mod(floor(cell.y), 2.0);
    whole = vec3(0.0);
  } else {
    float pitch = pattern == 1.0 ? (panel > 0.0 ? panel : laid.x) * 2.0 : panel;
    vec2 centre = pitch > 0.0 ? floor(q / pitch) + 0.5 : vec2(0.0);
    vec2 d = q - centre * pitch;
    float radius = length(d) / laid.y, ring = floor(radius + 0.5);
    float count = max(1.0, floor(6.2831853 * ring + 0.5));
    float angle = ring == 0.0 ? 0.0 : atan(d.y, d.x) / 6.2831853;
    cell = vec2(mod(angle * count + 0.5 * mod(ring, 2.0) + 0.5, count), radius + 0.5);
    whole = vec3(centre, 0.0);
  }
  f = fract(cell); stone = floor(cell) + whole.xy * vec2(131.0, 97.0);
}

// A grey course between two narrower, warmer ones. The flanks run to the next crossing.
// One square stone closes the crossing, without a mitre running through its middle.
void cityBands(vec2 q, vec4 frame, vec4 course, float pixel, float grain, inout vec3 tone, inout float relief) {
  vec2 grid = q / frame.x, node = floor(grid + 0.5), delta = abs(grid - node) * frame.x;
  float across = min(delta.x, delta.y), along = max(delta.x, delta.y), side = across - frame.y;
  float band = 1.0 - smoothstep(-pixel, pixel, side);
  float core = course.y, flank = smoothstep(core - pixel, core + pixel, across);
  float seat = max(core, 0.001), span = max(frame.x - 2.0 * seat, 0.001);
  float pieces = max(1.0, floor(span / max(course.z, 0.001) + 0.5));
  float run = span / pieces, pos = (along - seat) / run;
  float crossGap = abs(along - seat), cut = abs(fract(pos + 0.5) - 0.5) * run;
  float end = across > core ? abs(along - frame.y) : (along < seat ? crossGap : cut);
  float seam = min(abs(side), min(abs(across - core), end));
  float gap = cityJoint(seam, 0.003, pixel) * (1.0 - smoothstep(0.01, 0.08, pixel));
  vec2 unit = floor((fract(grid) * frame.x - seat) / run) + floor(grid) * pieces;
  float block = cityHash(along < seat ? node : (delta.x < delta.y ? vec2(node.x, unit.y) : vec2(unit.x, node.y)) + 11.0);
  float inset = 1.0 - smoothstep(seat - pixel, seat + pixel, along);
  vec3 tint = mix(vec3(0.96, 1.0, 1.04), vec3(1.0) + frame.w * vec3(0.18, -0.08, -0.16), flank);
  float edge = smoothstep(0.47, 0.97, length(delta) / seat + (grain - 1.0)) * inset;
  vec3 slab = tint * frame.z * grain * (0.92 + 0.16 * block + 0.23 * inset - 0.46 * edge);
  float fade = smoothstep(frame.y, frame.x, pixel);
  float field = max(0.0, 1.0 - 2.0 * frame.y / frame.x);
  band = mix(band, 1.0 - field * field, fade);
  tone = mix(tone, mix(slab, vec3(frame.z * grain), fade), band) * (1.0 - 0.48 * gap);
  relief = mix(relief, 0.95, band) * (1.0 - gap);
  cityRough = mix(cityRough, 0.66, band);
}

`;

const handedOn = /* glsl */ `
attribute vec4 aPaint; attribute vec2 aAlong; attribute vec4 aKind;
varying vec4 vPaint; varying vec2 vAlong; varying vec2 vSeen; flat varying vec2 vMade;`;
const handOn = kind =>
  `vPaint = aPaint; vAlong = aAlong; vSeen = aKind.zw / 255.0; vMade = vec2(${kind}, aKind.y); ${readStreetHeight('vL.xz')}`;

/** What the vertex shader of solids declares and hands on; the options `vertex` of `createProjectedMaterial` takes. */
export const cityVertex = Object.freeze({
  declarations: `${handedOn} ${wornEdgeVertex}\n${streetHeightVertex}`,
  assign: `${handOn(`mod(aKind.x, ${SURFACES}.0)`)}${wornEdgeAssign(`int(aKind.x) / ${SURFACES}`)}`,
});

/** The same for panes, which wear no edges: their whole number is the room behind, or how large the windows of a distant front are. */
export const paneVertex = Object.freeze({ declarations: `${handedOn}\n${streetHeightVertex}`, assign: handOn('aKind.x') });

// The walls. Each sets \`tone\` (what the colour is multiplied by), \`relief\` (0 to 1) and the gloss.
const walls = /* glsl */ `
  if (${is('brick')}) {
    vec2 size = vec2(0.225, 0.075), c = q / size; c.x += 0.5 * mod(floor(c.y), 2.0);
    vec2 id = floor(c);
    float joint = cityJoints(fract(c), size, 0.0052, pixel), far = smoothstep(0.3, 1.1, pixel / size.y), h = cityHash(id + seed);
    float one = mix(0.72 + 0.46 * h + (h > 0.93 ? -0.3 : 0.0), 0.95, far);
    tone *= one * (0.86 + 0.28 * fine.g);
    tone = mix(tone, tone * vec3(1.06, 0.98, 0.9), cityHash(id * 1.7 + seed) * (1.0 - far));
    body = mix(body * tone, vec3(0.36, 0.33, 0.29) * (0.75 + 0.5 * mid.r), joint * 0.82); tone = vec3(1.0);
    relief = (1.0 - joint) * (0.8 + 0.2 * fine.g); cityRough = 0.9; cityStands = 0.007;
  } else if (${is('travertinePanels')}) {
    // Vein-cut slabs, the beds running across them. Another cut of the quarry in the odd replacement.
    float upper = step(0.4, fract(q.y)), height = 0.4 + upper * 0.2;
    vec2 id = vec2(floor(q.x), 2.0 * floor(q.y) + upper), at = vec2(fract(q.x), (fract(q.y) - upper * 0.4) / height);
    // A joint five millimetres wide covers at most that much of the pixel, even seen edge on.
    vec2 span = max(dq, vec2(0.0001)), edge = min(at, 1.0 - at) * vec2(1.0, height);
    vec2 seam = clamp((0.0025 - edge) / span + 0.5, vec2(0.0), min(vec2(1.0), 0.005 / span));
    float joint = mix(max(seam.x, seam.y), 0.015, grey), cut = cityHash(id + seed), near = 1.0 - grey;
    float bed = 0.5;
    if (afar < 1.0) bed = texture2D(uDetail, q * vec2(0.12, 1.7) + vec2(cut, mid.r * 0.05)).r;
    float pores = smoothstep(0.63, 0.83, fine.g * 0.6 + bed * 0.4) * (1.0 - afar);
    tone *= 1.0 + (0.2 * (cut - 0.5) - 0.32 * step(0.975, cut) * wear) * near + 0.15 * (mid.r - 0.5) + 0.12 * (bed - 0.5) * (1.0 - afar);
    tone *= 1.0 - 0.32 * pores - 0.66 * joint;
    relief = (1.0 - joint) * (0.93 - 0.4 * pores); cityRough = 0.68 + 0.12 * mid.g; cityStands = 0.003;
  } else if (${is('cladding')}) {
    // Smooth sheets hung in line, their open joints dark: three unlike breadths to every three modules, a low course and a high one, nothing of the quarry in them.
    float m = max(seed, 10.0) * 0.01, third = q.x / (3.0 * m), a = fract(third) * 3.0, b = fract(q.y / (2.6 * m)) * 2.6;
    vec2 low = vec2(a < 0.8 ? 0.0 : a < 2.0 ? 0.8 : 2.0, b < 1.0 ? 0.0 : 1.0), high = vec2(a < 0.8 ? 0.8 : a < 2.0 ? 2.0 : 3.0, b < 1.0 ? 1.0 : 2.6);
    vec2 size = (high - low) * m, f = (vec2(a, b) - low) / (high - low), id = vec2(floor(third) * 3.0 + low.x, floor(q.y / (2.6 * m)) * 2.6 + low.y);
    float joint = cityJoints(f, size, 0.007, pixel), lot = cityHash(id * 3.7 + 5.0);
    tone *= (0.965 + 0.07 * lot) * (0.95 + 0.1 * broad.r) * (0.97 + 0.06 * mid.r) * (1.0 - 0.62 * joint);
    // dust runs out of the joint over a sheet and dries in its upper third
    tone *= 1.0 - 0.22 * wear * (1.0 - afar) * smoothstep(0.55, 0.85, streak.r) * smoothstep(0.65, 1.0, f.y);
    relief = (1.0 - joint) * (0.92 + 0.08 * mid.r); cityRough = 0.55 + 0.12 * mid.g; cityStands = 0.006;
  } else if (${is('stone')}) {
    float row = floor(q.y / 0.42), wide = 0.72 + 0.34 * cityHash(vec2(row, seed));
    vec2 size = vec2(wide, 0.42), c = vec2(q.x / wide + 0.5 * mod(row, 2.0), q.y / 0.42);
    float joint = cityJoints(fract(c), size, 0.004, pixel);
    tone *= (0.88 + 0.2 * cityHash(floor(c) + seed)) * (0.86 + 0.3 * mid.r) * (0.94 + 0.12 * fine.g) * (1.0 - 0.45 * joint);
    relief = (1.0 - joint) * (0.85 + 0.15 * fine.r); cityRough = 0.82; cityStands = 0.005;
  } else if (${is('travertine')}) {
    // sawn slabs, all but of one shade: its beds run level through each, broken into short dark pits, and no slab goes on with its neighbour's
    float high = level ? 0.6 : 0.4, row = floor(q.y / high), wide = level ? 1.2 : 0.66 + 0.16 * cityHash(vec2(row, seed)); vec2 size = vec2(wide, high), c = vec2(q.x / wide + 0.5 * mod(row, 2.0), q.y / high);
    float joint = cityJoints(fract(c), size, 0.0025, pixel), h = cityHash(floor(c) + seed), beds = afar < 1.0 ? mix(texture2D(uDetail, vec2(q.x * 0.31 + h * 7.0, q.y * 3.7 + h * 3.0)).r, 0.5, afar) : 0.5;
    float pits = grey < 1.0 ? smoothstep(0.74, 0.86, texture2D(uDetail, vec2(q.x * 2.3 + h * 5.0, q.y * 11.0)).g * 0.75 + 0.35 * (beds - 0.2)) * (1.0 - grey) : 0.0;
    tone *= mix(0.94 + 0.1 * h, 0.985, afar * 0.5) * (0.93 + 0.14 * beds) * (0.95 + 0.1 * mid.r) * (1.0 - 0.3 * joint) * (1.0 - 0.32 * pits);
    tone *= mix(vec3(1.0), h > 0.5 ? vec3(1.03, 1.0, 0.95) : vec3(0.98, 1.0, 1.02), 0.8);
    relief = (1.0 - joint) * (0.92 + 0.08 * fine.r) * (1.0 - 0.5 * pits); cityRough = 0.72; cityStands = 0.003;
  } else if (${is('rubble')}) {
    // broken stones laid as they fit: rows that wander, each stone its own length and shade, their corners worn round, lime between them
    // and in patches of a few metres what was mended in another age: with small stuff, or with great squared blocks, greyer or redder than the rest
    vec2 ragged = 2.0 * vec2(broad.g, broad.b) - 1.0; float mended = cityHash(floor((q + 0.9 * ragged) / vec2(3.7, 2.3)) + seed * 1.3), small = step(0.8, mended), great = step(mended, 0.2);
    vec2 cell = vec2(0.43, 0.255) * (1.0 - 0.4 * small + 0.5 * great), p = (q + 0.03 * (vec2(mid.r, mid.g) - 0.5) + (0.3 - 0.24 * great) * (vec2(broad.g, broad.r) - 0.5)) / cell;
    vec3 row = cityUneven(p.y, seed), one = cityUneven(p.x + 7.3 * cityHash(vec2(row.x, seed)), row.x * 1.7 + seed);
    vec2 e = vec2(min(one.y, one.z), min(row.y, row.z)) * cell; float edge = 0.045 - length(max(vec2(0.045) - e, 0.0)), far = smoothstep(0.3, 1.1, pixel / cell.y);
    float h = cityHash(vec2(one.x, row.x) + seed), lot = fract(h * 7.31), joint = mix(cityJoint(edge, 0.005 + 0.013 * mid.b, pixel), 0.1, smoothstep(0.25, 0.7, pixel / cell.y));
    tone *= mix(0.6 + 0.68 * h, 0.95, far) * (0.76 + 0.48 * mid.r) * (0.82 + 0.36 * fine.g);
    tone *= mix(lot < 0.34 ? vec3(1.14, 1.02, 0.82) : lot > 0.72 ? vec3(0.9, 0.97, 1.05) : lot > 0.6 ? vec3(1.16, 0.93, 0.84) : vec3(1.0), vec3(1.02, 1.0, 0.95), far);
    tone *= mix(vec3(1.0), small > 0.5 ? vec3(1.16, 0.96, 0.84) : great > 0.5 ? vec3(0.94, 0.98, 1.04) : vec3(1.0), 0.8);
    body = mix(body, vec3(dot(body, vec3(0.3, 0.6, 0.1))) * vec3(1.03, 1.0, 0.95), 0.62 * smoothstep(0.35, 0.7, fract(h * 3.7) * 0.5 + broad.b * 0.6)); // some brown, some all but grey
    body = mix(body * tone, vec3(0.3, 0.27, 0.225) * (0.66 + 0.68 * mid.g), joint * 0.8); tone = vec3(1.0);
    // dark where the rain has run for ages, pale where the lime was washed out over it, green and black low down
    float ran = smoothstep(0.5, 0.78, streak.r * 0.75 + broad.g * 0.3), damp = level ? 0.0 : 1.0 - smoothstep(0.3, 3.6, vL.y - vStreet + 2.4 * (broad.r - 0.5));
    body *= 1.0 - 0.26 * wear * ran; body = mix(body, vec3(0.36, 0.34, 0.3), 0.3 * wear * smoothstep(0.6, 0.85, streak.g) * (1.0 - ran));
    body = mix(body, vec3(0.05, 0.062, 0.028), damp * wear * smoothstep(0.42, 0.72, broad.b * 0.6 + mid.b * 0.4) * 0.6);
    relief = (1.0 - joint) * smoothstep(-0.01, 0.045, edge) * (0.6 + 0.28 * mid.r + 0.12 * fine.g); cityRough = 0.94; cityStands = 0.024;
  } else if (${is('concrete')}) {
    vec2 size = vec2(2.4, 1.2), c = q / size; vec2 f = fract(c);
    float joint = cityJoints(f, size, 0.006, pixel), board = cityHash(vec2(floor(q.y / 0.15), seed));
    vec2 tie = (abs(f - 0.5) - vec2(0.25)) * size;
    float hole = (1.0 - smoothstep(0.016, 0.022 + pixel, length(tie))) * (1.0 - smoothstep(0.008, 0.024, pixel));
    tone *= (0.8 + 0.42 * broad.r) * (0.88 + 0.24 * mid.r) * (0.96 + 0.08 * board) * (0.93 + 0.14 * fine.g) * (1.0 - 0.35 * joint) * (1.0 - 0.55 * hole);
    tone *= 1.0 - 0.12 * smoothstep(0.55, 0.9, mid.b) * wear;
    relief = (1.0 - joint) * (1.0 - hole) * (0.9 + 0.1 * fine.r); cityRough = 0.86; cityStands = 0.004;
  } else if (${is('render')}) {
    float crack = smoothstep(0.9, 0.97, broad.a) * wear * (1.0 - afar), old = smoothstep(0.55, 0.92, wear), gone = smoothstep(0.7, 0.74, broad.r * 0.6 + mid.r * 0.4 + wear * 0.1 + 0.036 * old);
    // a coat that is kept clean is of one shade; it clouds with the years
    tone *= mix(1.0, (0.84 + 0.3 * broad.g) * (0.92 + 0.16 * mid.r), 0.25 + 0.75 * smoothstep(0.0, 0.3, wear)) * (0.95 + 0.1 * fine.g) * (1.0 - 0.4 * crack);
    // where it has come off: the coarse coat under it, and in the midst of a great hole the bricks
    body = mix(body, vec3(0.34, 0.31, 0.28), gone * wear * 0.8);
    if (gone * old > 0.01) { vec2 size = vec2(0.225, 0.075), c = q / size; c.x += 0.5 * mod(floor(c.y), 2.0);
      float bare = old * smoothstep(0.755, 0.785, broad.r * 0.6 + mid.r * 0.4 + wear * 0.1 + 0.036 * old), joint = cityJoints(fract(c), size, 0.006, pixel);
      body = mix(body, mix(vec3(0.27, 0.115, 0.07) * (0.7 + 0.5 * cityHash(floor(c) + seed)), vec3(0.33, 0.3, 0.26), joint * 0.8), bare); }
    // here and there a patch of newer coat
    tone *= 1.0 + 0.1 * step(0.9, cityHash(floor(q / vec2(3.1, 2.3)) + seed)) * step(0.35, wear);
    relief = 0.8 + 0.2 * fine.r - 0.5 * gone * wear; cityRough = 0.93; cityStands = 0.004;
  } else if (${is('slabPanels')}) {
    // slabs hung before a wall, their size told by the seed: courses begun each elsewhere, upright ones with their heads at no one height, great panels in line
    vec2 size = 0.3 * max(vec2(floor(seed / 16.0), mod(seed, 16.0)), 1.0), c = q / size; bool great = min(size.x, size.y) > 2.0;
    if (!great && size.y > size.x) c.y += cityHash(vec2(floor(c.x), seed)); else if (!great) c.x += cityHash(vec2(floor(c.y), seed));
    float joint = cityJoints(fract(c), size, great ? 0.011 : 0.0035, pixel), h = cityHash(floor(c) + seed), far = smoothstep(0.3, 1.1, pixel / min(size.x, size.y));
    // the beds of the stone run along each slab
    float beds = great || afar >= 1.0 ? 0.5 : mix(texture2D(uDetail, (size.y > size.x ? q.yx : q) * vec2(0.13, 1.9) + h).r, 0.5, afar);
    tone *= mix(great ? 0.96 + 0.08 * h : 0.88 + 0.22 * h, 1.0, far) * (0.9 + 0.2 * broad.r) * (0.94 + 0.12 * mid.r) * (0.95 + 0.1 * fine.g) * (0.92 + 0.16 * beds) * (1.0 - (great ? 0.5 : 0.36) * joint);
    if (!great) tone = mix(tone, tone * vec3(1.05, 1.0, 0.92), step(0.6, fract(h * 7.0)) * (1.0 - far));
    relief = (1.0 - joint) * (0.88 + 0.12 * fine.r); cityRough = 0.8; cityStands = 0.005;
  } else if (${is('panel')}) {
    // sheets as they came from the works: lengths of several breadths, each lot of them a shade of its own, none lying quite flat
    float row = floor(q.y / 0.9), wide = 1.2 + 0.6 * step(0.5, fract(seed * 0.37)), run = wide * (2.0 + floor(3.0 * cityHash(vec2(row, seed))));
    vec2 size = vec2(run, 0.9), c = vec2(q.x / run + cityHash(vec2(row, seed + 5.0)), q.y / 0.9), id = floor(c), f = fract(c);
    float joint = cityJoints(f, size, 0.006, pixel), lot = cityHash(id + seed), bowed = sin(f.x * 3.14159) * sin(f.y * 3.14159);
    tone *= (0.9 + 0.2 * lot) * mix(1.0, 0.97 + 0.06 * bowed, 1.0 - afar) * (1.0 - 0.6 * joint) * (0.93 + 0.14 * broad.r) * (0.97 + 0.06 * mid.r);
    tone = mix(tone, tone * vec3(1.05, 1.0, 0.94), step(0.6, fract(lot * 7.0)));
    relief = (1.0 - joint) * (0.8 + 0.2 * bowed); cityRough = 0.42 + 0.12 * fract(lot * 5.0); cityStands = 0.005;
  } else if (${is('seamed')}) {
    // trays folded up at their sides: a bright line and its shade at each seam, the sheet between them never quite flat, dust washed down it in streaks
    float tray = seed < 10.0 ? 0.5 : seed * 0.01, c = q.x / tray, f = fract(c), h = cityHash(vec2(floor(c), 3.0)), far = smoothstep(0.25, 0.8, pixel / tray);
    float seam = mix(cityJoint(min(f, 1.0 - f) * tray, 0.011, pixel), 0.022 / tray, far), shade = mix(cityJoint(abs(f * tray - 0.026), 0.014, pixel), 0.028 / tray, far);
    float washed = texture2D(uDetail, vec2(q.x * 0.6, q.y * 0.045) + own).r;
    tone *= (0.95 + 0.1 * h) * (0.98 + 0.04 * sin(f * 6.2831853) * (1.0 - far)) * (0.93 + 0.14 * broad.r) * (0.97 + 0.06 * mid.r) * (1.0 + 0.16 * seam) * (1.0 - 0.34 * shade);
    tone *= 1.0 - 0.22 * wear * smoothstep(0.5, 0.8, washed * 0.7 + broad.b * 0.3);
    cityMetal = 0.35; cityRough = 0.46 + 0.14 * mid.r + 0.12 * wear; relief = 0.9 + 0.1 * seam; cityStands = 0.008;
  } else if (${is('metal')}) {
    // painted iron rusts where the wet stands, along a seam or a ledge above and at its foot in the splash, and runs down from there; what
    // lies between has a few pits where the paint was knocked off. Only iron that nobody has painted for long goes brown all over
    float splash = level ? 0.0 : 1.0 - smoothstep(0.0, 0.45, abs(vL.y - vStreet)), begins = max(vSeen.x, splash * 0.8);
    float runs = 0.0, pits = smoothstep(0.84, 0.88, fine.r * 0.6 + mid.b * 0.4) * (1.0 - grey), all = (0.35 + 0.5 * streak.r + 0.15 * mid.r) * smoothstep(0.72, 0.95, wear);
    if (begins > 0.3) { float thin = texture2D(uDetail, vec2(q.x * 1.9, q.y * 0.09) + own).r; runs = smoothstep(0.74, 0.92, thin + 0.75 * (streak.r - 0.6)) * smoothstep(0.52, 0.82, begins + 0.28 * (thin - 0.8)); }
    float rust = wear * max(all, max(runs * 1.2, pits * 0.7));
    tone *= 0.88 + 0.24 * mid.g; body = mix(body, vec3(0.2, 0.09, 0.045) * (0.6 + 0.8 * fine.g), rust * 0.75);
    cityMetal = 0.55 * (1.0 - rust); cityRough = mix(0.4 + 0.2 * mid.r, 0.95, rust);
    if (seed == ${GLOSS.toFixed(1)}) { cityMetal = 0.0; cityRough = mix(0.24 + 0.14 * mid.r, 0.95, rust); } // a coat of gloss paint mirrors the sky though it is black
  } else if (${is('steel')}) {
    // rubbed along its length: fine lines that part the light, wiped clean in arcs, a little hollow between its folds; fat and fingers dull it
    float lines = afar < 1.0 ? mix(texture2D(uDetail, vec2(q.x * 0.23, q.y * 7.3) + own).r, 0.5, afar) : 0.5, dull = wear * smoothstep(0.4, 0.75, mid.b * 0.6 + broad.r * 0.4);
    tone *= (0.95 + 0.1 * lines) * (0.98 + 0.04 * broad.g) * (1.0 - 0.14 * dull);
    cityMetal = 0.88 - 0.2 * dull; cityRough = 0.2 + 0.12 * lines + 0.05 * mid.r + 0.16 * dull;
  } else if (${is('slate')}) {
    vec2 size = vec2(0.26, 0.2), c = q / size; c.x += 0.5 * mod(floor(c.y), 2.0);
    vec2 f = fract(c); float joint = cityJoints(f, size, 0.004, pixel), far = smoothstep(0.3, 1.1, pixel / size.y);
    tone *= mix(0.72 + 0.5 * cityHash(floor(c) + seed), 0.97, far) * (0.85 + 0.3 * mid.r) * (1.0 - 0.5 * joint) * (0.88 + 0.12 * mix(f.y, 0.5, far));
    body = mix(body, vec3(0.12, 0.14, 0.05), smoothstep(0.62, 0.8, broad.g) * wear * 0.6);
    relief = (1.0 - joint) * (1.0 - 0.6 * f.y); cityRough = 0.6; cityStands = 0.012;
  } else if (${is('pantiles')}) {
    // hollow tiles laid down the slope: each row a channel and a ridge, each course lapping the one below, some paler, some mossed
    vec2 size = vec2(0.215, 0.36), c = q / size, id = floor(c), f = fract(c); float far = smoothstep(0.35, 1.3, pixel / size.x), h = cityHash(id + seed);
    float hollow = 0.5 + 0.5 * cos((f.x - 0.5) * 6.2832), lap = smoothstep(0.0, 0.12, f.y);
    tone *= mix(0.78 + 0.32 * h, 0.94, far) * mix(0.34 + 0.76 * hollow, 0.8, far) * mix(0.7 + 0.3 * lap, 0.97, far) * (0.76 + 0.48 * mid.r);
    tone = mix(tone, tone * vec3(1.12, 1.1, 1.05), step(0.82, fract(h * 13.0)) * (1.0 - far));
    body = mix(body, vec3(dot(body, vec3(0.4, 0.4, 0.2))) * vec3(1.05, 1.0, 0.9), 0.45 * smoothstep(0.4, 0.75, broad.g) * wear);
    body = mix(body, vec3(0.09, 0.1, 0.04), smoothstep(0.6, 0.78, broad.r * 0.7 + mid.g * 0.3) * wear * 0.55);
    relief = mix(hollow * (0.55 + 0.45 * (1.0 - f.y)), 0.5, far); cityRough = 0.88; cityStands = 0.035;
  } else if (${is('wood')}) {
    float c = q.x / 0.13, joint = cityJoint(min(fract(c), 1.0 - fract(c)) * 0.13, 0.004, pixel);
    vec4 grain = texture2D(uDetail, vec2(q.x * 2.9, q.y * 0.21) + own);
    tone *= (0.72 + 0.5 * cityHash(vec2(floor(c), seed))) * (0.76 + 0.5 * grain.g) * (1.0 - 0.6 * joint); relief = 1.0 - joint; cityRough = 0.88; cityStands = 0.005;
  } else if (${is('veneer')}) {
    // cut from one trunk and laid sheet by sheet: a wide quiet figure along the grain, fine pores, a hair between two sheets, a coat of satin varnish
    float c = q.x / 1.22, joint = cityJoint(min(fract(c), 1.0 - fract(c)) * 1.22, 0.0016, pixel);
    vec4 grain = texture2D(uDetail, vec2(q.x * 2.3, q.y * 0.16) + own), figure = texture2D(uDetail, vec2(q.x * 0.5, q.y * 0.045) + own);
    tone *= (0.95 + 0.1 * cityHash(vec2(floor(c), seed))) * (0.93 + 0.14 * grain.g) * (0.91 + 0.18 * figure.r) * (1.0 - 0.5 * joint) * (1.0 - 0.12 * wear * mid.r);
    relief = 1.0 - joint; cityRough = 0.46 + 0.2 * wear; cityStands = 0.001;
  } else if (${is('quay')}) {
    // great blocks in courses, their height counted from the water: slime under it, weed at its edge, a dark band as high as the waves wet
    float high = level ? 0.41 : 0.56, row = floor(q.y / high), wide = level ? 0.56 + 0.22 * cityHash(vec2(row, seed)) : 1.15 + 0.5 * cityHash(vec2(row, seed)), h, ragged = 0.32 * (broad.g - 0.5) + 0.3 * (mid.r - 0.5) + 0.42 * (streak.r - 0.5);
    vec2 size = vec2(wide, high), c = vec2(q.x / wide + 0.5 * mod(row, 2.0), q.y / high), f = fract(c); h = cityHash(floor(c) + seed);
    float joint = cityJoints(f, size, level ? 0.005 : 0.011, pixel), draught = 1.0 - smoothstep(0.02, 0.05 + pixel, min(min(f.x, 1.0 - f.x) * wide, min(f.y, 1.0 - f.y) * high));
    tone *= (0.78 + 0.4 * h) * (0.84 + 0.32 * mid.r) * (0.9 + 0.2 * fine.g) * (1.0 - 0.55 * joint) * (1.0 + 0.06 * draught * (1.0 - joint));
    body = mix(body, body * vec3(1.12, 0.94, 0.74), smoothstep(0.55, 0.75, streak.g) * 0.5);
    float up = q.y + ragged, wetted = 1.0 - smoothstep(0.85, 1.35, up), weed = 1.0 - smoothstep(0.42, 0.62, up), slime = 1.0 - smoothstep(0.05, 0.2, up);
    tone *= mix(1.0, 0.56, wetted) * (1.0 + 0.22 * exp(-pow((up - 1.42) * 9.0, 2.0)));
    // it hangs in tufts from the joints and thins upward
    float tuft = smoothstep(0.3, 0.62, mid.g * 0.5 + fine.r * 0.25 + 0.3 * joint + 0.35 * weed);
    body = mix(body, mix(vec3(0.075, 0.1, 0.022), vec3(0.03, 0.045, 0.016), fine.g), weed * tuft * 0.9); body = mix(body, vec3(0.022, 0.028, 0.014), slime * 0.85);
    relief = (1.0 - joint) * (0.62 + 0.38 * mid.r) + weed * tuft * 0.2; cityRough = mix(0.86, 0.34, wetted); cityStands = 0.016;
    if (level) {
      // where it is walked and worked on: slabs mended in another stone, rust from the chains and what was trodden in; no dark patch without a cause one sees
      float trod = cityHash(floor(vL.xz * 2.3) + 3.0); vec2 at = fract(vL.xz * 2.3) - 0.3 - 0.4 * vec2(trod, fract(trod * 9.0));
      tone *= mix(1.0, 1.0 / (0.78 + 0.4 * h), 0.6) * (1.0 + 0.1 * step(0.94, h) - 0.12 * step(h, 0.07)) * (1.0 - 0.36 * step(0.72, trod) * (1.0 - smoothstep(0.03, 0.05 + pixel * 2.0, length(at))));
      tone = mix(tone, tone * vec3(1.12, 0.9, 0.72), smoothstep(0.66, 0.84, broad.g * 0.7 + mid.g * 0.3)); tone *= 0.86 + 0.28 * smoothstep(0.3, 0.7, vast.r);
      // earth and slime in the joints, wider where they are never swept, and the tide lines that fish water dried in
      float beside = min(min(f.x, 1.0 - f.x) * wide, min(f.y, 1.0 - f.y) * high), dirt = 1.0 - smoothstep(0.0, 0.004 + 0.024 * smoothstep(0.45, 0.8, broad.b) + pixel, beside + 0.03 * (fine.r - 0.5));
      tone *= 1.0 - 0.24 * dirt * (1.0 - afar); body = mix(body, vec3(0.06, 0.066, 0.035), 0.5 * dirt * (1.0 - afar) * smoothstep(0.5, 0.7, broad.b));
      float dried = broad.g * 0.6 + mid.b * 0.4, line = 1.0 - smoothstep(0.0, 0.03, abs(dried - 0.42)); tone *= 1.0 - (0.07 * line + 0.1 * smoothstep(0.41, 0.52, dried)) * smoothstep(0.5, 0.66, vast.b) * (1.0 - afar);
    }
  } else if (${is('cloth')}) {
    // canvas: the weave near by, seams from breadth to breadth, the sun's bleaching and the green where water stands
    float weave = 0.5 + 0.25 * sin(q.x * 1900.0) + 0.25 * sin(q.y * 1900.0);
    tone *= (0.9 + 0.2 * broad.r) * mix(1.0, 0.86 + 0.28 * weave, 1.0 - smoothstep(0.0004, 0.0014, pixel)) * (0.95 + 0.1 * mid.r);
    body = mix(body, vec3(0.13, 0.13, 0.1), smoothstep(0.52, 0.85, streak.r * 0.6 + broad.b * 0.4) * wear * 0.55);
    cityRough = 0.95; cityStands = 0.0; relief = 0.5;
  } else if (${is('tile')}) {
    // each fired a shade of its own and set a hair out of true, in pale grout
    vec2 size = vec2(seed < 2.0 ? 0.1 : seed * 0.01), c = q / size, id = floor(c); float joint = cityJoints(fract(c), size, 0.0022, pixel), far = smoothstep(0.3, 1.1, pixel / size.y);
    tone *= mix(0.86 + 0.24 * cityHash(id), 0.98, far) * (0.95 + 0.1 * mid.r); body = mix(body * tone, vec3(0.5, 0.5, 0.47) * (0.8 + 0.3 * mid.g - 0.4 * wear), joint * 0.85); tone = vec3(1.0);
    relief = 1.0 - joint; cityRough = mix(0.16 + 0.1 * cityHash(id * 1.3), 0.9, joint); cityStands = 0.003;
  }`;

// The ground, which lies in the world's own metres where a crossroads has no along and across.
const grounds = /* glsl */ `
  else if (${is('asphalt')}) {
    vec2 g = vL.xz; float lanes = seed;
    float stones = smoothstep(0.52, 0.78, fine.g), near = 1.0 - smoothstep(0.012, 0.06, pixel);
    tone *= (0.88 + 0.24 * broad.r) * (0.94 + 0.12 * mid.r) * mix(1.0 + 0.2 * (stones - 0.2), 1.0, smoothstep(0.004, 0.03, pixel));
    // paled by the sun over many metres, without an edge: one that runs across a road shows from the air as a stripe
    tone *= 0.9 + 0.2 * smoothstep(0.25, 0.75, vast.b);
    if (lanes > 0.5) {
      // wheels polish two tracks in every lane and engines drip between them
      float lane = fract(q.x / 3.2 + 0.5 * mod(lanes, 2.0)) - 0.5, track = exp(-pow((abs(lane) - 0.25) * 9.0, 2.0)), middle = exp(-pow(lane * 9.0, 2.0));
      // on an old, pale one the tracks are the darker, for there the grit and the dust are gone
      tone *= 1.0 + mix(0.07, -0.14, smoothstep(0.6, 0.9, wear)) * track * (0.6 + 0.8 * broad.r) - 0.1 * middle * smoothstep(0.3, 0.7, broad.g);
      cityGloss = track * 0.1;
    }
    // trenches dug and filled again, a little darker, their edges sealed with tar; along and across the road where one knows which way it runs
    vec2 cell = vec2(7.5, 13.0), c = (lanes > 0.5 ? q + vec2(2.6, 0.0) : g) / cell, id = floor(c), f = (fract(c) - 0.5) * cell;
    float h = cityHash(id + 7.0), turn = step(0.5, fract(h * 17.0));
    vec2 half2 = mix(vec2(0.45, 2.2 + 2.6 * fract(h * 31.0)), vec2(1.9, 0.6 + 0.6 * fract(h * 13.0)), turn), d2 = abs(f) - half2; float edge = max(d2.x, d2.y) + (mid.g - 0.5) * 0.05;
    if (h > 0.74) { float inside = 1.0 - smoothstep(-pixel, pixel, edge), tar = 1.0 - smoothstep(0.014, 0.022 + pixel, abs(edge));
      tone *= mix(1.0, 0.8 + 0.14 * fract(h * 7.0), inside * (1.0 - 0.6 * smoothstep(0.05, 0.25, pixel))); tone *= 1.0 - 0.3 * tar * near; cityGloss += tar * 0.25 * near; }
    // hair cracks where the road is old, and here and there the thin line of tar that closed one
    float spent = smoothstep(0.6, 0.9, wear), age = smoothstep(0.08, 0.8, wear), old = smoothstep(0.75, 0.9, vast.r + 0.2 * age);
    float crack = smoothstep(0.88, 0.96, broad.a) * old * age * (1.0 - spent), sealed = near * age * (1.0 - spent) * smoothstep(0.78, 0.84, vast.g + 0.2 * age), seal = 0.0;
    if (sealed > 0.0) seal = smoothstep(0.955, 0.98, texture2D(uDetail, turned * 0.06).a) * sealed;
    tone *= 1.0 - 0.3 * crack * near; tone *= 1.0 - 0.26 * seal; cityGloss += seal * 0.18;
    if (spent > 0.0) {
      // An outworn one is torn along single lines a hair to a finger broad, that jerk from stone to stone, thin out and stop. (jag: how far such a line strays, in metres either way)
      float jag = 0.3 * (mid.r - 0.5) + 0.07 * (fine.g - 0.5), thin = 0.0015 + 0.0045 * smoothstep(0.35, 0.75, mid.b), torn = 0.0, tar = 0.0;
      if (lanes > 0.5) {
        // where two passes of the paving machine met, the seam opens along the road, and stretches of it were run over with tar
        float part = q.y / 17.0, own2 = cityHash(vec2(floor(part), 3.0 + seed)), end = abs(fract(part) - 0.5) * 17.0 - 3.0 - 5.0 * own2;
        float seam = abs(q.x - 0.28 - 0.5 * (broad.g - 0.5) - 0.3 * jag), poured = step(0.62, own2), broadTar = (0.004 + 0.03 * smoothstep(0.3, 0.7, mid.g)) * (1.0 - smoothstep(-1.2, 0.0, end));
        float opens = step(0.3, own2) * (1.0 - smoothstep(-2.0, 0.0, end)) * smoothstep(0.3, 0.42, mid.g + 0.3 * poured);
        torn = cityHairline(seam, thin, pixel) * opens; tar = cityHairline(seam, broadTar, pixel) * poured * opens;
        // and it tore across, from the kerb to somewhere in its middle, once in a while
        float across = q.y / 7.0, own3 = cityHash(vec2(floor(across), 11.0 + seed)), hand = fract(own3 * 23.0) - 0.5;
        float gash = abs((fract(across) - 0.5) * 7.0 - 3.0 * (fract(own3 * 7.0) - 0.5) - 1.1 * (broad.r - 0.5) - 1.4 * jag - hand * q.x * 0.5), reaches = smoothstep(-0.6, 0.6, sign(hand) * q.x + 5.0 * (fract(own3 * 41.0) - 0.3));
        torn = max(torn, cityHairline(gash, thin, pixel) * step(0.5, own3) * reaches * smoothstep(0.34, 0.44, mid.b));
        // one lane was laid anew for a stretch, and has not yet paled as the other has
        float laid = q.y / 31.0, own4 = cityHash(vec2(floor(laid), sign(q.x) + 5.0)), ends = 15.5 * (0.35 + 0.5 * fract(own4 * 13.0)) - abs(fract(laid) - 0.5) * 31.0 + 0.6 * jag;
        tone *= 1.0 - 0.13 * step(0.66, own4) * smoothstep(-pixel, pixel + 0.02, ends);
      }
      // elsewhere, and between, where a cloud's height is just so; not where the cloud lies nearly level, or the line would close into a ring
      float cloud = texture2D(uDetail, askew * 0.043 + 0.31).b - 0.5 + 0.09 * jag, steep = length(vec2(dFdx(cloud), dFdy(cloud))) / pixel, from = abs(cloud) / max(steep, 1e-4);
      torn = max(torn, cityHairline(from, thin, pixel) * smoothstep(0.03, 0.07, steep) * smoothstep(0.5, 0.56, mix(broad.g, vast.r, 0.4)) * smoothstep(0.36, 0.46, mid.g));
      // a few places are crazed all over
      float crazed = smoothstep(0.9, 0.97, mid.a) * smoothstep(0.72, 0.8, mix(vast.r, broad.b, 0.35)) * near;
      tone *= 1.0 - spent * 0.62 * torn; tone *= 1.0 - 0.5 * spent * tar; tone *= 1.0 - 0.3 * spent * crazed; cityGloss += tar * 0.2;
      // its stones lie bare, light and dark
      tone *= 1.0 + spent * near * (0.12 * (stones - 0.3) + 0.5 * (texture2D(uDetail, turned * 1.9).g - 0.5)); tone *= 1.0 - 0.13 * spent * smoothstep(0.5, 0.7, broad.b);
    }
    tone *= 1.0 - 0.12 * smoothstep(0.62, 0.8, mid.b) * near;
    relief = 0.7 + 0.3 * stones; cityRough = 0.88; cityStands = 0.004;
  } else if (${is('tactile')}) {
    // A guiding strip has a whole tile across its centre. The ribs stop short of the mortar at either end.
    vec2 c = q / 0.30 + vec2(0.5, 0.0), f = fract(c);
    float joint = cityJoints(f, vec2(0.30), 0.0025, pixel), pitch = 0.30 / clamp(seed, 1.0, 8.0);
    vec2 stud = (fract(5.0 * f) - 0.5) * 0.06;
    vec2 rib = vec2((fract(f.x * seed) - 0.5) * pitch, max(0.0, abs(f.y - 0.5) * 0.30 - 0.128));
    float edge = seed < 0.5 ? length(stud) - 0.012 : length(rib) - min(0.014, 0.32 * pitch);
    // Looking along a strip, a pixel can span the end of a rib while still resolving its sides.
    float span = seed < 0.5 || rib.y > 0.0 ? pixel : dq.x;
    float raised = (1.0 - smoothstep(-0.003 - span, 0.003 + span, edge)) * (1.0 - smoothstep(0.01, 0.035, span));
    tone *= (0.94 + 0.12 * cityHash(floor(c))) * (0.89 + 0.2 * mid.r) * (1.0 - 0.36 * joint + 0.17 * raised);
    relief = 0.38 * (1.0 - joint) + 0.62 * raised; cityRough = 0.83 - 0.22 * raised * wear; cityStands = 0.008;
  } else if (${is('flags')}) {
    float squares = step(9.5, seed); // a floor's: fired stoneware, none of it broken
    bool paired = seed == 6.0, mixed = seed == 5.0;
    vec2 size = squares > 0.5 ? vec2(seed * 0.01) : paired ? vec2(0.5) : mixed ? vec2(0.6, 0.4) : seed > 3.5 ? vec2(1.52) : seed > 2.5 ? vec2(0.3) : seed > 1.5 ? vec2(0.9, 0.6) : vec2(0.6, 0.45), g = q.yx, c = g / size; c.x += seed > 2.5 ? 0.0 : 0.5 * mod(floor(c.y), 2.0);
    vec2 id = floor(c); float joint = cityJoints(fract(c), size, 0.0045, pixel), h = cityHash(id), far = smoothstep(0.3, 1.0, pixel / size.y);
    // A pair of half-metre slabs, then a pair of the other shade. The next course starts on the other foot.
    if (paired) tone *= mix(0.83 + 0.34 * mod(floor(id.x * 0.5) + id.y, 2.0), 1.0, far);
    tone *= mix(0.84 + 0.26 * h, 0.97, far) * mix(1.0, 0.9 + 0.2 * cityHash(floor(vL.xz / vec2(9.0, 7.0)) + 21.0), far) * (0.8 + 0.36 * broad.r) * (0.88 + 0.22 * mid.r) * (0.93 + 0.14 * fine.g) * (1.0 - 0.55 * joint);
    // two quarries' stone laid as it came: pale, and one in three grey with veins
    if (mixed) tone *= mix(1.0, 0.66 + 0.16 * mid.b, step(0.66, cityHash(id + 41.0)) * (1.0 - 0.6 * far));
    // a slab laid new, another cracked through, and what people have trodden into them: none of it where the paving is young
    float old = smoothstep(0.08, 0.28, wear); tone *= 1.0 + 0.16 * old * step(0.965, h) * (1.0 - far); tone *= 1.0 - 0.5 * old * step(1.0 - 0.2 * wear, h) * smoothstep(0.84, 0.94, mid.a) * (1.0 - far) * (1.0 - squares);
    vec2 spot = vL.xz * 2.3; float gum = cityHash(floor(spot) + 3.0); vec2 at = fract(spot) - 0.3 - 0.4 * vec2(gum, fract(gum * 9.0));
    tone *= 1.0 - 0.38 * old * step(0.7, gum) * (1.0 - smoothstep(0.03, 0.05 + pixel * 2.0, length(at)));
    tone *= 1.0 - 0.1 * smoothstep(0.55, 0.8, broad.b) * smoothstep(0.4, 0.7, mid.r);
    // where it is worn and the damp stands, moss has filled the joints and creeps over the slabs' rims, in patches of a few metres
    float green = smoothstep(0.45, 0.8, wear) * smoothstep(0.5, 0.68, broad.b * 0.72 + mid.g * 0.28) * cityJoints(fract(c), size, 0.007 + 0.016 * fine.g, pixel);
    tone = mix(tone, vec3(0.42, 0.48, 0.24) * (0.7 + 0.6 * fine.g), 0.8 * green * (1.0 - squares));
    relief = (1.0 - joint) * (0.9 + 0.1 * fine.g); cityRough = mix(0.85, 0.42 + 0.4 * wear, squares); cityStands = 0.006;
  } else if (${is('precast')} && seed > ${PLANKS.first - 0.5}) {
    // granite sawn into planks: two make up a field, met at another place in each strip; the seed says how many in a hundred are bars of basalt or white stone (plankSeed)
    float told = seed - ${PLANKS.first.toFixed(1)}, seamed = step(${(PLANKS.most + 0.5).toFixed(1)}, told), share = (told - seamed * ${(PLANKS.most + 1).toFixed(1)}) * 0.01;
    float strip = floor(q.x / 0.305), begun = cityHash(vec2(strip, 5.0)), run = q.y / 2.4 + (1.0 - seamed) * begun * 7.0, field = floor(run), t = fract(run);
    float cut = 0.33 + 0.34 * cityHash(vec2(field, strip + 0.5)), second = step(cut, t), h = cityHash(vec2(strip, 2.0 * field + second) + 17.0), far = smoothstep(0.4, 1.3, pixel / 0.305);
    float toEnd = min(abs(t - cut), min(t, 1.0 - t)) * 2.4, toSide = min(fract(q.x / 0.305), 1.0 - fract(q.x / 0.305)) * 0.305, toSeam = min(t, 1.0 - t) * 2.4;
    float joint = mix(max(cityJoint(toEnd, 0.0025, pixel), cityJoint(toSide, 0.0025, pixel)), 0.03, far), seam = seamed * cityJoint(toSeam, 0.02, pixel);
    float bar = step(h, share), white = bar * step(0.68, fract(h * 97.0));
    vec3 own = mix(vec3(0.93 + 0.14 * fract(h * 31.0)), mix(vec3(0.19, 0.195, 0.21), vec3(1.5, 1.45, 1.3), white), bar);
    // crystals near by; over many metres what rain and feet have left, more of it on the pale stone than on the dark
    tone *= mix(own, vec3(1.0 - 0.39 * share), far) * (0.84 + 0.3 * broad.r) * (0.9 + 0.2 * mid.r) * (0.76 + 0.48 * mix(fine.g, 0.5, smoothstep(0.003, 0.012, pixel)));
    tone *= (1.0 - 0.5 * joint) * (1.0 - 0.55 * seam) * (1.0 - 0.16 * wear * smoothstep(0.5, 0.75, vast.b * 0.6 + broad.b * 0.4));
    relief = (1.0 - max(joint, seam)) * (0.94 + 0.06 * fine.g); cityRough = mix(0.62, 0.46, bar * (1.0 - white)); cityStands = 0.004;
  } else if (${is('precast')}) {
    // strips beside one another, each begun at another place; two greys, and here and there a coin of steel, trodden dull
    float strip = floor(q.x / 0.305), begun = cityHash(vec2(strip, seed + 5.0));
    vec2 size = vec2(0.305, 1.07 + 0.76 * step(0.5, fract(begun * 7.0))), c = vec2(q.x / size.x, q.y / size.y + begun * 3.0), id = floor(c), f = fract(c);
    float joint = cityJoints(f, size, 0.0035, pixel), h = cityHash(id + seed), far = smoothstep(0.3, 1.0, pixel / size.x);
    tone *= mix((h < 0.44 ? 0.78 : 1.0) * (0.94 + 0.12 * fract(h * 13.0)), 0.9, far) * (0.8 + 0.36 * broad.r) * (0.86 + 0.26 * mid.r) * (0.9 + 0.2 * fine.g) * (1.0 - 0.6 * joint);
    float coin = step(0.8, fract(h * 29.0)) * (1.0 - smoothstep(0.02, 0.021 + pixel, length((f - vec2(0.5, 0.15 + 0.7 * fract(h * 41.0))) * size))) * (1.0 - far);
    body = mix(body * tone, vec3(0.17, 0.168, 0.164) * (0.7 + 0.5 * fract(h * 53.0)), coin * 0.85); tone = vec3(1.0); cityMetal = coin * 0.45; relief = (1.0 - joint) * (0.9 + 0.1 * fine.g); cityRough = mix(0.8, 0.62, coin); cityStands = 0.005;
  } else if (${is('drain')}) {
    // Slotted cast covers. The slots stop short of the frame and the joints between adjacent covers.
    float width = seed * 0.01, pitch = width * 0.25, unit = q.y / pitch;
    float slit = abs(fract(unit + q.x * 0.09 / pitch) - 0.5) * pitch;
    float end = abs(q.x) - width * 0.37;
    float cut = cityJoint(length(vec2(slit, max(end, 0.0))), pitch * 0.095, pixel);
    float seam = cityJoint(abs(fract(unit / 8.0 + 0.5) - 0.5) * 8.0 * pitch, 0.003, pixel);
    float gap = mix(max(cut, seam * 0.75), 0.15, smoothstep(0.2, 0.85, pixel / pitch));
    tone *= (0.82 + 0.28 * fine.r) * (0.83 + 0.25 * mid.b) * (1.0 - 0.96 * gap);
    cityRough = 0.72; relief = 1.0 - gap; cityStands = 0.006;
  } else if (${is('grate')}) {
    // deep bars close together and a thin rod across them every so often: nothing but dark between, and seen flat it is all steel
    vec2 size = vec2(0.032, 0.1), f = fract(q / size); float bar = cityJoint(min(f.x, 1.0 - f.x) * size.x, 0.0055, pixel), rod = cityJoint(min(f.y, 1.0 - f.y) * size.y, 0.004, pixel) * 0.8;
    float steep = clamp(normalize(cameraPosition - vL).y, 0.0, 1.0), shows = mix(max(bar, rod), 0.42, smoothstep(0.3, 0.8, pixel / size.x)); shows = mix(1.0, shows, smoothstep(0.08, 0.5, steep));
    body = mix(vec3(0.008), body * (0.6 + 0.7 * mid.r) * mix(vec3(1.0), vec3(1.25, 0.8, 0.5), smoothstep(0.5, 0.75, broad.g)), shows); cityMetal = 0.6 * shows; cityRough = 0.5; relief = shows; cityStands = 0.012;
  } else if (${is('chequer')}) {
    // lozenges in two ways by turns, bright where soles rub them
    vec2 size = vec2(0.03), c = q / size, id = floor(c), f = (fract(c) - 0.5) * size; float way = mod(id.x + id.y, 2.0) * 2.0 - 1.0; vec2 e = vec2(f.x + way * f.y, f.y - way * f.x) * 0.7071;
    float lozenge = 1.0 - smoothstep(0.0, 0.0015 + pixel, abs(e.x) * 0.36 + abs(e.y) - 0.0042); lozenge = mix(lozenge, 0.3, smoothstep(0.2, 0.6, pixel / size.x));
    tone *= (0.66 + 0.3 * mid.r + 0.55 * lozenge) * mix(vec3(1.0), vec3(1.2, 0.86, 0.62), wear * smoothstep(0.52, 0.74, broad.g)); cityMetal = 0.72; cityRough = 0.5 - 0.2 * lozenge; relief = lozenge; cityStands = 0.004;
  } else if (${is('gutter')}) {
    // washed down to the kerb and never quite dry there: fine grit, a dark line, and light scraps the wind has laid against the stone
    float off = abs(q.x), wander = 0.09 * (mid.r - 0.5) + 0.16 * (broad.g - 0.5), silt = 1.0 - smoothstep(0.03, 0.3 + wander, off + wander), stones = smoothstep(0.5, 0.75, fine.g);
    tone *= (0.88 + 0.24 * broad.r) * mix(1.0 + 0.35 * (stones - 0.2), 1.0, smoothstep(0.004, 0.03, pixel)); tone *= mix(vec3(1.0), vec3(0.46, 0.42, 0.36) * (0.7 + 0.6 * mid.g), silt * wear);
    vec2 bits = q * vec2(34.0, 21.0); float bit = cityHash(floor(bits)), near = 1.0 - smoothstep(0.006, 0.02, pixel);
    tone = mix(tone, mix(vec3(2.6, 2.4, 2.0), vec3(1.5, 0.95, 0.5), step(0.985, bit)), near * step(0.962, bit) * step(off, 0.1 + 0.2 * mid.g) * step(length(fract(bits) - 0.5), 0.42));
    cityGloss = 0.35 * smoothstep(0.55, 0.7, broad.b + 0.3 * silt - 0.1) * silt; relief = 0.7 + 0.3 * stones; cityRough = 0.88; cityStands = 0.004;
  } else if (${is('setts')}) {
    if (seed > 3.5 && seed < 8.5) {
      int row = 4 * int(seed - 3.5); vec4 laid = uSettFans[row], look = uSettFans[row + 1], frame = uSettFans[row + 2], course = uSettFans[row + 3]; vec2 f, one; vec3 whole;
      cityCourses(q + 0.016 * (mid.rg - 0.5), laid, frame.x, course.x, f, one, whole);
      // split by hand: each stone its own size, a little out of line, its corners knocked round
      float h = cityHash(one), hue = cityHash(one.yx + 7.0) - 0.5, far = smoothstep(0.3, 1.1, pixel / laid.y), askew = 0.16 * (cityHash(one + 3.0) - 0.5); vec2 own = vec2(cityHash(one + 11.0), cityHash(one.yx + 23.0)), p = (f - 0.5) * laid.y;
      p += askew * vec2(-p.y, p.x) + 0.5 * laid.z * (own - 0.5) + 0.0035 * (mid.gb - 0.5) + 0.004 * (fine.rb - 0.5); float corner = laid.y * (0.065 + 0.095 * own.x);
      vec2 e = abs(p) - (0.5 * laid.y - laid.z) * (1.0 - 0.095 * own.yx) + corner;
      // Fold the six edges onto the two nearest face normals before rounding the corner.
      if (course.x == 4.0) {
        vec2 v = abs(p);
        vec2 axis = vec2(-0.8660254, 0.5);
        v -= 2.0 * max(0.0, dot(axis, v)) * axis;
        float side = dot(v, vec2(0.5, 0.8660254));
        float reach = (0.5 * laid.y - laid.z) * (1.0 - 0.095 * own.y) - corner;
        vec2 vertex = vec2(reach, reach * 0.5773503);
        vec2 d = v - vertex;
        // Outside the corner cone the closest point lies on one of the two straight sides.
        e = d.y > 0.0 && d.y < 1.7320508 * d.x ? d : vec2(max(v.x, side) - reach, 0.0);
      }
      float joint = mix(clamp((length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - corner) / max(pixel, 1e-4) + 0.5, 0.0, 1.0), min(4.0 * laid.z / laid.y + 0.10, 0.6), smoothstep(0.25, 0.7, pixel / laid.y));
      // flat stones, each its own; sand in the joints; and over many metres where feet have cleaned it and where rain lies
      vec3 stone = vec3(1.0 + look.z * (h - 0.5)) * (1.0 + look.w * hue * vec3(0.16, 0.02, -0.18)) * (h > 0.96 ? 0.8 : 1.0) * (0.81 + 0.38 * fine.g);
      // where no stone can be told from the next one still sees the fans, each of another basketful: no more than that, or every one of them looks domed
      vec3 basket = vec3(1.0 + (1.0 - smoothstep(0.12, 0.5, pixel / laid.x)) * (0.06 * (cityHash(whole.xy + 5.0) - 0.5) - 0.04 * smoothstep(0.86, 1.0, whole.z)));
      tone *= mix(stone, basket, far) * mix(vec3(1.0), vec3(1.0 - look.x) * vec3(1.1, 1.0, 0.84) * (0.86 + 0.28 * fine.r), joint) * (0.84 + 0.32 * broad.r) * (0.93 + 0.14 * mid.r);
      // all in one plane, but one stands a hair higher than the next and leans its own way
      relief = (1.0 - joint) * mix(0.7 + 0.3 * h + 0.5 * dot(p, own - 0.5) / laid.y + 0.08 * fine.g, 0.85, far); cityRough = 0.8; cityStands = look.y;
      float growth = course.w * wear * smoothstep(0.54, 0.71, mid.b * 0.6 + broad.g * 0.4) * joint * (1.0 - far);
      tone = mix(tone, vec3(0.37, 0.44, 0.16) * (0.7 + 0.55 * fine.r), growth);
      if (frame.x > 0.0 && frame.y > 0.0) {
        float grain = (0.86 + 0.24 * mid.r) * (0.89 + 0.22 * fine.g) * (0.86 + 0.28 * broad.r);
        cityBands(q, frame, course, pixel, grain, tone, relief);
      }
    } else {
    // in rows across the way; of seed 2 small cubes in arcs that lean on one another, bay beside bay; of seed 3 cubes in plain rows
    vec2 size = vec2(0.2, 0.11), c = q.xy / size;
    if (seed == 2.0) {
      float bay = q.x / 1.5, aside = (fract(bay) - 0.5) * 1.5, radius = 1.07; size = vec2(0.106);
      c = vec2(asin(aside / radius) * radius, q.y - sqrt(radius * radius - aside * aside) + 0.05 * mod(floor(bay), 2.0)) / size + vec2(37.0 * floor(bay), 0.0);
      c.y += 0.16 * (texture2D(uDetail, q * 0.31).r - 0.5);
    } else if (seed == 3.0) size = vec2(0.1), c = q / size;
    c.x += 0.5 * mod(floor(c.y), 2.0);
    vec2 f = fract(c); float joint = cityJoints(f, size, 0.009, pixel), far = smoothstep(0.3, 1.1, pixel / size.y), h = cityHash(floor(c));
    float crown = 1.0 - pow(max(abs(f.x - 0.5), abs(f.y - 0.5)) * 2.0, 4.0);
    tone *= mix(0.68 + 0.6 * h, 0.98, far) * (0.8 + 0.4 * broad.r) * (1.0 - 0.62 * joint); relief = (1.0 - joint) * mix(crown, 1.0, far); cityRough = 0.72; cityStands = 0.02;
    }
  } else if (${is('granite')}) {
    bool coping = seed == ${COPING}.0;
    float c = coping ? q.x : max(q.x, q.y) / 0.92, toJoint = min(fract(c), 1.0 - fract(c)) * (coping ? 0.24 : 0.92), worn = step(${KERB_STONES - 0.5}, seed),
      // worn stones stand apart, their corners broken off here and there
      joint = cityJoint(toJoint - worn * (0.006 + 0.03 * smoothstep(0.6, 0.75, mid.r)), 0.005, coping ? max(dq.x * 0.24, dq.y) : pixel);
    tone *= (0.72 + 0.56 * mix(fine.g, 0.5, smoothstep(0.004, 0.02, pixel))) * (0.84 + 0.3 * mid.r) * (0.9 + 0.2 * cityHash(vec2(floor(c), 3.0))) * (1.0 - mix(0.6, 0.78, worn) * joint); relief = 1.0 - joint; cityRough = 0.7; cityStands = 0.004;
  } else if (${is('marking')}) {
    // paint worn off the crowns of the stones first, so that the road shows through; its ends ragged
    // while it is hardly worn it thins grain by grain: a broad field of it would else open in clouds, as a pool shows the sky
    float gone = smoothstep(0.5, 0.72, mix(0.3 + fine.g * 0.42, mid.r * 0.36 + fine.g * 0.22 + broad.r * 0.3, 0.1 + 0.9 * smoothstep(0.1, 0.35, wear)) + wear * 0.3 - 0.02);
    // (the seed says how bright that road is; a dark one where it says nothing)
    body = mix(body, (seed > 0.5 ? vec3(1.0, 0.975, 0.93) * seed * 0.004 : vec3(0.095, 0.092, 0.088)) * (0.8 + 0.4 * mid.r), gone * 0.92); tone *= (0.8 + 0.26 * mid.r) * (0.9 + 0.12 * fine.g); cityRough = 0.62;
  } else if (${is('felt')}) {
    float c = q.x / 1.02, joint = cityJoint(min(fract(c), 1.0 - fract(c)) * 1.02, 0.012, pixel), pool = smoothstep(0.52, 0.66, broad.g);
    tone *= (0.72 + 0.5 * broad.r) * (0.88 + 0.24 * mid.r) * (0.92 + 0.16 * fine.g) * (1.0 + 0.24 * joint) * (1.0 - 0.13 * pool) * (0.94 + 0.12 * cityHash(vec2(floor(c), seed)));
    tone *= 1.0 + 0.1 * smoothstep(0.3, 0.6, pool) * (1.0 - smoothstep(0.6, 0.95, pool)); relief = 0.6 + 0.4 * joint; cityRough = 0.92; cityStands = 0.004;
  } else if (${is('soil')} || ${is('grass')} || ${is('gravel')}) {
    ${citySoil}
  } else {
    // a coat of paint clouds with the years, as render does
    tone *= (${is('paint')} ? mix(1.0, 0.92 + 0.14 * mid.r, 0.15 + 0.85 * smoothstep(0.0, 0.4, wear)) : 0.92 + 0.14 * mid.r) * (1.0 - 0.3 * wear * smoothstep(0.62, 0.8, mid.b * 0.6 + fine.r * 0.4) * 0.5); cityRough = ${is('paint')} ? 0.55 : 0.4;
  }`;

/**
 * The colour, in place of three's map. It leaves the height of the relief in `gH`, and in `cityRough`, `cityMetal`, `cityGlow` and
 * `citySky` how rough and metallic the point is, how much light it gives off and how much of its sky it sees.
 */
export const cityColour = /* glsl */ `
  float gH = 0.5, citySky = vSeen.y, cityWetness = uWet, cityPool = 0.0;
  cityGloss = 0.0; cityMetal = 0.0; cityGlow = 0.0; cityRough = 0.85; cityStands = 0.0;
  {
    int kind = int(vMade.x + 0.5); float seed = floor(vMade.y + 0.5), wear = vPaint.a;
    vec2 q = vAlong, dq = fwidth(q); float pixel = max(max(dq.x, dq.y), 1e-4);
    bool level = vLN.y > 0.6; vec2 own = level ? vec2(0.0) : seed * vec2(0.137, 0.291), place = level ? vL.xz : q;
    // each scale lies turned another way, the blotches fade before their tile shows as a pattern, and what is over many metres never repeats in sight
    vec2 turned = vec2(place.x * 0.8 + place.y * 0.6, place.y * 0.8 - place.x * 0.6), askew = vec2(place.x * 0.92 - place.y * 0.39, place.y * 0.92 + place.x * 0.39);
    vec4 vast = texture2D(uDetail, askew * 0.0113 + own.yx), broad = texture2D(uDetail, turned * 0.083 + own), mid = vec4(0.5, 0.5, 0.5, 0.2), fine = vec4(0.5), streak = vec4(0.5);
    // a read is the dearest thing here: none is made whose pattern is finer than the pixel, nor of streaks where nothing runs down
    float afar = max(uPlain, smoothstep(0.02, 0.1, pixel)), grey = max(uPlain, smoothstep(0.12, 0.2, pixel)); broad.rgb = mix(broad.rgb, vast.brg, 0.35 + 0.3 * afar);
    if (afar < 1.0) mid = mix(texture2D(uDetail, askew * 0.61 + own * 1.7), mid, afar);
    if (grey < 1.0) fine = mix(texture2D(uDetail, place * 2.7 + own * 2.3), fine, grey);
    if (!level || kind == ${SURFACE.cloth}) streak = texture2D(uDetail, vec2(q.x * 0.41, q.y * 0.031) + own);
    vec3 body = vPaint.rgb, tone = vec3(1.0); float relief = 0.5;
    ${walls}
    ${grounds}
    diffuseColor.rgb = body * tone;
    if (uIndoors > 0.5) {
      // floors of stone are ground and polished under a roof, duller where many walk
      if (level && (${is('granite')} || ${is('stone')} || ${is('tile')})) cityRough = min(cityRough, 0.26 + 0.5 * wear + 0.16 * mid.r);
      // under a roof no rain runs down and no street splashes: chairs' backs rub a wall at their height, shoes kick its foot, hands touch it at the doors
      if (!level && vSeen.x > 0.0) {
        float up = vSeen.x * ${INDOOR_REACH.toFixed(1)}, rubs = texture2D(uDetail, vec2(q.x * 0.55, q.y * 9.0) + own).r, often = smoothstep(0.5, 0.75, broad.b * 0.6 + mid.b * 0.4), worn = clamp(wear * 3.0, 0.0, 1.0);
        float back = smoothstep(0.6, 0.76, up) * (1.0 - smoothstep(0.8, 0.98, up)), kicked = 1.0 - smoothstep(0.05, 0.36, up), touched = smoothstep(0.7, 1.0, up) * (1.0 - smoothstep(1.35, 1.9, up));
        // thin strokes along the wall, many where one sits and few elsewhere, over a greyness that has no edge
        float marks = back * (0.05 * often + smoothstep(0.66, 0.92, rubs * 0.8 + fine.g * 0.2) * (0.06 + 0.2 * often)) + kicked * (0.07 + smoothstep(0.6, 0.95, rubs * 0.65 + mid.r * 0.35) * 0.26) + (touched * 0.08 + 0.03) * smoothstep(0.45, 0.75, broad.g);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.135, 0.115), marks * worn * (1.0 - afar));
      }
    } else if (!level && vLN.y > -0.5) {
      // soot in the lee, what the rain has washed off a ledge, runs under every sill, and what the street splashes up at the foot
      if (kind == ${SURFACE.paint}) wear *= 0.45; float runs = smoothstep(0.42, 0.82, streak.r) * (0.65 + 0.7 * mid.g), drips = vSeen.x * (0.35 + 1.1 * runs), grime = wear * (0.08 + 0.3 * smoothstep(0.6, 0.95, wear) + 0.55 * smoothstep(0.38, 0.75, broad.g * 0.75 + streak.r * 0.25) + 0.25 * runs);
      float low = vL.y - vStreet, foot = low < 4.0 && kind != ${SURFACE.quay} ? 1.0 - smoothstep(0.0, 0.3 + 0.8 * mid.r + 0.5 * streak.g, low - 0.1) : 0.0, hands = low < 3.0 && kind != ${SURFACE.quay} ? wear * (1.0 - smoothstep(1.2, 2.6, low)) * smoothstep(0.45, 0.7, broad.r) : 0.0;
      if (kind == ${SURFACE.quay}) { drips *= 0.6; grime *= 0.4; }
      diffuseColor.rgb *= 1.0 - clamp(drips * 0.5, 0.0, 0.6);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.078, 0.068), clamp(grime * 0.34 + hands * 0.16 + foot * (0.2 + 0.42 * wear) * (seed > ${KERB_STONES - 0.5} && ${is('granite')} ? 0.3 : 1.0), 0.0, 0.75));
      // moss creeps up out of the pavement's edge where it is always damp
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.065, 0.025), foot * wear * smoothstep(0.6, 0.8, broad.b) * 0.6);
    }
    gH = relief;
    float wornBy = WORN_BY[kind] * (0.45 + 1.1 * wear);
    if (wornBy > 0.0 && uPlain < 0.5) {
      // worn more here and less there, with a chip out of it now and then; rubbed paler where it is
      float rubbed = wearEdges(wornBy * (0.55 + 0.7 * mid.g + 1.6 * smoothstep(0.66, 0.8, fine.r) * wear));
      diffuseColor.rgb *= 1.0 + rubbed * (0.1 + 0.16 * wear) * (1.0 - cityMetal);
      cityRough = mix(cityRough, max(cityRough, 0.6), rubbed);
    }
    cityRough -= cityGloss;
    if (${is('lamp')}) { cityGlow = uNight * (1.0 - wear); diffuseColor.rgb = body * mix(0.75, 1.0, uNight); }
    if (${is('signal')}) cityGlow = mix(${SIGNAL_BY_DAY}, 1.0, uNight);
    float rained = uWet;
    if (level && uDamp > 0.0 && kind != ${SURFACE.grate}) {
      // what was hosed, dripped or poured out and has not dried yet, and what feet have trodden into the ground all about: gum old and new, and spills with a darker rim
      // a wet place here and there, each round its own middle and frayed at its edge; most of the ground is dry
      vec2 cell = floor(place / 13.0); float drawn = cityHash(cell + 53.0), reach = 1.1 + 3.4 * fract(drawn * 71.0);
      vec2 off = place - (cell + 0.36 + 0.28 * vec2(fract(drawn * 17.0), fract(drawn * 43.0))) * 13.0; off.y *= 1.0 + 1.2 * fract(drawn * 29.0);
      rained = max(rained, uDamp * step(0.7, drawn) * smoothstep(0.0, 0.16, 1.0 - length(off) / reach + 1.5 * (broad.g - 0.5) + 0.5 * (mid.b - 0.5)));
      if (pixel < 0.02 && (kind == ${SURFACE.flags} || kind == ${SURFACE.precast} || kind == ${SURFACE.concrete})) {
        float near = 1.0 - smoothstep(0.008, 0.02, pixel);
        vec2 at = place * 4.3, own_ = floor(at); float one = cityHash(own_ + 31.0), size = 0.012 + 0.014 * fract(one * 23.0); vec2 lies = (fract(at) - 0.25 - 0.5 * vec2(fract(one * 7.0), fract(one * 57.0))) / 4.3;
        float gum = step(0.62, one) * (1.0 - smoothstep(size, size + 0.002 + pixel, length(lies * vec2(1.0, 1.0 + 0.5 * fract(one * 91.0))) + 0.006 * (fine.g - 0.5))) * near;
        diffuseColor.rgb = mix(diffuseColor.rgb, one > 0.985 ? vec3(0.17, 0.15, 0.142) : vec3(0.026, 0.025, 0.024) + 0.03 * fract(one * 3.0), gum * 0.82);
        at = place * 0.62; own_ = floor(at); one = cityHash(own_ + 77.0); size = 0.08 + 0.34 * fract(one * 19.0) * fract(one * 19.0); lies = (fract(at) - 0.3 - 0.4 * vec2(fract(one * 11.0), fract(one * 37.0))) / 0.62;
        float edge = length(lies) + 0.34 * size * (mid.r + mid.g - 1.0), spill = step(0.45, one) * (1.0 - smoothstep(size * 0.86, size, edge)), rim = spill * smoothstep(size * 0.66, size * 0.92, edge);
        diffuseColor.rgb *= 1.0 - near * spill * (0.16 + 0.2 * fract(one * 5.0)) - 0.14 * rim * near;
      }
    }
    if (rained > 0.001) {
      float porous = 1.0 - cityMetal, up = clamp(vLN.y, 0.0, 1.0);
      cityWetness = rained * mix(0.45 + 0.4 * smoothstep(0.35, 0.65, streak.r), 1.0, up);
      diffuseColor.rgb *= 1.0 - mix(0.3, 0.5, up) * cityWetness * porous * (${is('marking')} ? 0.4 : 1.0);
      // rain lies in a film on what is hard; between blades and crumbs it sinks in, and they stay rough
      bool drinks = ${is('grass')} || ${is('soil')} || ${is('gravel')};
      cityRough = mix(cityRough, 0.3 + 0.22 * mid.r, cityWetness * (drinks ? 0.15 : 0.8));
      float low = broad.b * 0.62 + mid.r * 0.24 + (1.0 - relief) * 0.12;
      // it stands only where it cannot run off: not on a slope nor on a roof
      cityPool = smoothstep(0.985, 0.998, up) * (${is('grass')} ? 0.0 : drinks ? 0.4 : 1.0) * smoothstep(0.585, 0.66, low + (kind == ${SURFACE.asphalt} ? 0.02 : -0.02)) * rained;
      cityRough = mix(cityRough, 0.05, cityPool); diffuseColor.rgb *= 1.0 - 0.45 * cityPool;
    }
  }`;
