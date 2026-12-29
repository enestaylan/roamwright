/**
 * What moves on a screen, as shader text: pictures made up on the spot from colours, light and words (silk, a landscape, a bottle that
 * turns, an eye, lights out of focus, shapes, great letters, a name on a lit stage, the sea, a city by
 * night, a flight over clouds, a drink that is poured, a shoal, balloons, fireworks, a name that rolls by, and with those filmed by `screen-cast.js` a face, a play, clothes and a thing for sale), each held for some seconds and then cut
 * to the next, and a line of letters that runs. One function gives the colour of a place of a picture at a time; the screens draw with it
 * (`screens.js`), and the light they throw is reckoned with it (`screen-light.js`), so both always show the same.
 *
 * @level matter
 * @module
 */

import { CAST_SHEET } from './screen-cast-sheet.js';
import { movingShots } from './screen-moving-shots.js';

/** The kinds of picture there are, in the order the shader counts them. */
export const SCREEN_SHOTS = Object.freeze([
  'silk',
  'words',
  'land',
  'bottle',
  'shapes',
  'eye',
  'lights',
  'stage',
  'bars',
  'sea',
  'city',
  'flight',
  'face',
  'show',
  'walk',
  'thing',
  'pour',
  'shoal',
  'rise',
  'sparks',
  'roll',
]);

/** How the sheet of words is divided: so many words to a row, so many rows of them, and under them so many rows of a running line each. */
export const WORD_SHEET = Object.freeze({ columns: 4, rows: 14, lines: 4, width: 2048, height: 2048 });

/** How many sides of a folded screen have names and people of their own, at most: so many rows of the table tell of them. */
export const SCREEN_SIDES = 3;

/** Colours that go together, three to a set, 0xrrggbb: a ground, a second and a bright one. */
export const SCREEN_PALETTES = Object.freeze([
  [0xe4002b, 0x5a0014, 0xffffff],
  [0x0a4bd8, 0x05103a, 0x7fe0ff],
  [0xffc400, 0xe85a00, 0xffffff],
  [0xff3f8e, 0x6a1bb1, 0xffe3f1],
  [0x00a88f, 0x023b45, 0xe8ffd8],
  [0xf3ede2, 0xc9a27c, 0x201a17],
  [0x111318, 0x3a2a63, 0xffb347],
  [0x5bc500, 0x0b5a2a, 0xfff34d],
]);

const PALETTES = SCREEN_PALETTES.length;
const NAMED = 75; // seconds for which a panel shows the pictures of one name
const word = 1 / WORD_SHEET.columns;
const row = WORD_SHEET.width / WORD_SHEET.columns / 4 / WORD_SHEET.height; // a word's room is four times as long as it is high
const linesFrom = WORD_SHEET.rows * row;
const lineHigh = (1 - linesFrom) / WORD_SHEET.lines;
const lineLong = WORD_SHEET.width / (WORD_SHEET.height * lineHigh); // a line's length over its height
const float = number => number.toFixed(6);

/**
 * The function `vec3 screenPicture(int panel, vec2 at, float grain, float seconds)` with all it needs: `at` is 0 to 1 over the picture from
 * its lower left, `grain` how many metres a pixel covers there. It gives the colour, linear, 0 to about 1. It reads `uScreens` (a row
 * of texels to a panel, as `screens.js` writes them), `uScreenWords`, `uScreenPalettes` and who has been filmed, `uScreenCast`.
 */
export const screenPictures = /* glsl */ `
uniform highp sampler2D uScreens;
uniform sampler2D uScreenWords, uScreenCast;
uniform float uScreenBreadths[${WORD_SHEET.columns * WORD_SHEET.rows}];
uniform vec3 uScreenCastCounts;
uniform vec3 uScreenPalettes[${PALETTES * 3}];
float shotHash(float n) { return fract(sin(n * 91.3458 + 4.117) * 47453.5453); }
float shotHash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float shotNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(shotHash2(i), shotHash2(i + vec2(1.0, 0.0)), f.x), mix(shotHash2(i + vec2(0.0, 1.0)), shotHash2(i + 1.0), f.x), f.y); }
float shotRidge(float x, float seed) { return 0.55 * shotNoise(vec2(x, seed)) + 0.28 * shotNoise(vec2(x * 2.3, seed + 3.0)) + 0.12 * shotNoise(vec2(x * 5.9, seed + 7.0)) + 0.05 * shotNoise(vec2(x * 15.0, seed + 11.0)); }
// how much of a word covers a place: at is counted from its middle, high is its height, both in the picture's own measure
bool shotNamed;
float shotWord(float which, vec2 at, float high, float grain) {
  vec2 cell = at / high * vec2(0.25, 1.0) + 0.5;
  if (!shotNamed || cell.x <= 0.0 || cell.x >= 1.0 || cell.y <= 0.0 || cell.y >= 1.0) return 0.0;
  float n = mod(which, ${float(WORD_SHEET.columns * WORD_SHEET.rows)});
  vec2 spot = vec2((mod(n, ${float(WORD_SHEET.columns)}) + cell.x) * ${float(word)}, (floor(n / ${float(WORD_SHEET.columns)}) + 1.0 - cell.y) * ${float(row)});
  return smoothstep(0.35, 0.65, textureLod(uScreenWords, spot, clamp(log2(max(grain / high * ${float(WORD_SHEET.height * row)}, 1.0)), 0.0, 5.0)).r);
}
// how high a name is set so that it is whole within a room, and no higher than told
float shotFits(float which, float room, float highest) { return min(highest, room * 0.25 / uScreenBreadths[int(mod(which, ${float(WORD_SHEET.columns * WORD_SHEET.rows)}))]); }
// how long a name is, times its height
float shotLong(float which) { return 4.0 * uScreenBreadths[int(mod(which, ${float(WORD_SHEET.columns * WORD_SHEET.rows)}))]; }
float shotLight(vec3 colour) { return dot(colour, vec3(0.2126, 0.7152, 0.0722)); }
// a name's colour on a ground: the one wished for if it is read there (3 to 1), else the dark one, as deep as reading asks (4.5 to 1)
vec3 shotInk(vec3 wished, vec3 dark, vec3 ground) {
  float g = shotLight(ground) + 0.05, w = shotLight(wished) + 0.05;
  return max(g, w) / min(g, w) >= 3.0 ? wished : g < 0.23 ? vec3(1.0) : dark * min(1.0, max(g / 4.5 - 0.05, 0.004) / max(shotLight(dark), 0.001));
}
// whom a picture shows: the next at each cut, and beside it another. Neighbours take theirs from two halves of the row, every other one, so that they never show the same
float shotTurn, shotHalf;
float shotWho(float k, float many) {
  if (many < 1.5) return 0.0;
  float own = floor((many + 1.0 - shotHalf) * 0.5);
  return k < own ? 2.0 * mod(shotTurn + k, own) + shotHalf : mod(2.0 * (k - own) + 1.0 - shotHalf, many);
}
// one of those filmed, cut out: at is its place in its picture, 0 to 1, grain a point's size there
vec4 shotCast(float which, vec2 at, float grain) {
  if (at.x < 0.004 || at.x > 0.996 || at.y < 0.004 || at.y > 0.996) return vec4(0.0);
  vec2 cell = vec2(mod(which, ${float(CAST_SHEET.columns)}), floor(which / ${float(CAST_SHEET.columns)})), sheet = vec2(${float(CAST_SHEET.columns)}, ${float(CAST_SHEET.rows)});
  return textureLod(uScreenCast, (cell + at) / sheet, clamp(log2(max(grain * float(textureSize(uScreenCast, 0).x) / sheet.x, 1.0)), 0.0, 4.0));
}
vec3 shotOver(vec3 behind, vec4 cut) { return behind * (1.0 - clamp(cut.a, 0.0, 1.0)) + cut.rgb; }
float shotLine(float x, float y, float grain) {
  float n = floor(x / ${float(lineLong)}), along = fract(x / ${float(lineLong)});
  return textureLod(uScreenWords, vec2(along, ${float(linesFrom)} + (mod(n, ${float(WORD_SHEET.lines)}) + 1.0 - y) * ${float(lineHigh)}), clamp(log2(max(grain * ${float(WORD_SHEET.height * lineHigh)}, 1.0)), 0.0, 4.0)).r;
}
vec3 shotSilk(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c) {
  vec2 p = q * 1.4 + s * 7.0;
  for (int i = 0; i < 4; i++) p += 0.42 * sin(p.yx * vec2(1.7, 2.3) + t * vec2(0.21, 0.27) + float(i) * 1.9);
  float fold = 0.5 + 0.5 * sin(p.x * 2.6 + p.y * 1.7), sheen = pow(0.5 + 0.5 * sin(p.x * 5.2 + p.y * 3.4 + 0.7), 7.0);
  return mix(b, a, fold) * (0.35 + 0.8 * fold) + c * sheen * 0.55;
}
vec3 shotLand(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c) {
  // (a land has colours of its own; the picture's only tint them)
  float hour = shotHash(s + 8.0); a = mix(hour < 0.5 ? vec3(0.62, 0.3, 0.2) : vec3(0.2, 0.42, 0.66), a, 0.3); b = mix(hour < 0.5 ? vec3(0.09, 0.1, 0.24) : vec3(0.05, 0.16, 0.17), b, 0.3); c = mix(hour < 0.5 ? vec3(1.0, 0.66, 0.3) : vec3(0.95, 0.93, 0.85), c, 0.3);
  float pan = t * 0.02 + s * 9.0, level = -0.16; vec2 at = q; float wet = 0.0;
  if (q.y < level) { wet = 1.0; at.y = 2.0 * level - q.y; at.x += (shotNoise(vec2(q.x * 7.0, q.y * 60.0 - t * 1.3)) - 0.5) * 0.12 * (level - q.y + 0.08); }
  vec2 sun = vec2(0.35 * sin(s * 5.0), 0.13);
  vec3 sky = mix(mix(c, a, 0.35), mix(a, b, 0.55), smoothstep(-0.1, 0.55, at.y));
  float off = length(at - sun); sky += c * (1.0 - smoothstep(0.075, 0.08, off)) * 0.9 + c * 0.3 * exp(-off * 5.0);
  vec3 seen = sky;
  for (int i = 0; i < 4; i++) {
    float k = float(i), high = level + 0.34 - 0.095 * k + (0.3 - 0.05 * k) * (shotRidge(at.x * (1.1 + 0.7 * k) + pan * (1.0 + k * 1.6) + k * 17.0, s * 13.0 + k) - 0.45);
    seen = mix(seen, mix(sky * 0.85, b * 0.3, 0.28 + 0.24 * k), smoothstep(high + 0.004, high - 0.004, at.y));
  }
  return mix(seen, seen * 0.72 + a * 0.05, wet);
}
// a thing turned on a wheel: a bottle, a can, a jar or a lipstick, lit from two sides, its label going round
vec3 shotBottle(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c, float name, float grain) {
  vec3 ground = mix(a, b, smoothstep(0.1, 0.95, length(q - vec2(0.0, 0.05)))) * (0.75 + 0.35 * smoothstep(-0.5, 0.4, q.y)); float table = -0.36;
  if (q.y < table) ground = mix(b, a, 0.35) * (0.8 + 1.4 * (q.y - table));
  float sort = floor(shotHash(s + 3.0) * 4.0), swell = 1.0 + 0.02 * sin(t * 0.5);
  vec2 p = q / swell; bool below = p.y < table; if (below) p.y = 2.0 * table - p.y; float y = p.y - table, r = 0.0;
  if (sort < 1.0) r = y < 0.46 ? 0.135 * smoothstep(-0.02, 0.02, y) : y < 0.6 ? mix(0.135, 0.045, smoothstep(0.46, 0.6, y)) : y < 0.74 ? 0.045 : y < 0.78 ? 0.055 : 0.0;
  else if (sort < 2.0) r = y < 0.55 ? 0.15 - 0.025 * (smoothstep(0.03, 0.0, y) + smoothstep(0.5, 0.55, y)) : 0.0;
  else if (sort < 3.0) r = y < 0.3 ? 0.21 : y < 0.33 ? 0.19 : y < 0.45 ? 0.215 : 0.0;
  else r = y < 0.3 ? 0.075 : y < 0.42 ? 0.06 : y < 0.42 + 0.2 * smoothstep(0.0, 2.5, t) ? 0.05 : 0.0;
  if (abs(p.x) >= r || r <= 0.0) return ground * (below ? 1.0 : 1.0) + c * 0.12 * exp(-abs(length(q * vec2(1.0, 0.8)) - 0.42) * 14.0);
  float n = p.x / r, face = sqrt(1.0 - n * n), high = sort < 1.0 ? 0.46 : sort < 2.0 ? 0.5 : sort < 3.0 ? 0.3 : 0.3;
  bool cap = (sort < 1.0 && y > 0.68) || (sort > 1.5 && sort < 2.5 && y > 0.32), stick = sort > 2.5 && y > 0.42;
  vec3 skin = cap ? c * 0.8 : stick ? a : sort > 2.5 ? vec3(0.5, 0.36, 0.14) : mix(b, a, 0.25);
  float round_ = asin(n) / 3.14159 + t * 0.045 + s, tag = step(0.1, y) * step(y, high - 0.06) * (sort > 2.5 ? 0.0 : 1.0);
  if (tag > 0.5) { float tile = fract(round_ * 1.0) - 0.5; skin = mix(c * 0.92, a, shotWord(name, vec2(tile * 3.14159 * r * 1.6, y - high * 0.5), 0.13, grain)); }
  float strip = exp(-pow((n + 0.62) * 9.0, 2.0)) + 0.6 * exp(-pow((n - 0.74) * 13.0, 2.0));
  vec3 seen = skin * (0.22 + 0.85 * pow(face, 0.7) * (0.75 - 0.35 * n)) + vec3(strip * (tag > 0.5 ? 0.28 : 0.75));
  return below ? mix(ground, seen, 0.3 * smoothstep(0.35, 0.0, y)) : seen;
}
vec3 shotShapes(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c, float grain) {
  float many = 2.0 + floor(shotHash(s + 1.0) * 3.0); vec2 p = q * many + vec2(t * 0.09, 0.0), id = floor(p), at = fract(p) - 0.5; float h = shotHash2(id + s * 31.0), beat = floor(t * 0.5 + h), k = shotHash2(id + beat * 3.0 + s), soft = grain * many + 0.004;
  float turn = floor(k * 4.0) + smoothstep(0.0, 0.35, fract(t * 0.5 + h)); float cs = cos(turn * 1.5708), sn = sin(turn * 1.5708); at = mat2(cs, sn, -sn, cs) * at;
  vec3 low = h < 0.33 ? a : h < 0.66 ? b : mix(a, b, 0.5), top = k < 0.5 ? c : k < 0.75 ? a * 0.7 + c * 0.3 : b; float in_ = 0.0;
  if (k < 0.3) in_ = smoothstep(soft, -soft, length(at) - 0.4);
  else if (k < 0.6) in_ = smoothstep(soft, -soft, length(at + 0.5) - 1.0);
  else if (k < 0.8) in_ = smoothstep(soft, -soft, abs(length(at) - 0.3) - 0.1);
  else in_ = smoothstep(-soft, soft, at.x + at.y);
  return mix(low, top, in_);
}
vec3 shotEye(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c) {
  float tone = shotHash(s + 5.0); vec3 skin = mix(vec3(0.62, 0.36, 0.25), vec3(0.13, 0.065, 0.042), tone * tone) * (0.72 + 0.4 * smoothstep(-0.6, 0.5, q.x + q.y)) * (0.93 + 0.12 * shotNoise(q * 60.0));
  vec2 look = 0.045 * vec2(sin(floor(t * 0.45) * 5.0 + s), 0.5 * sin(floor(t * 0.45) * 3.0)); float shut = smoothstep(0.93, 0.97, fract(t * 0.21 + s)) * (1.0 - smoothstep(0.97, 1.0, fract(t * 0.21 + s)));
  float x = q.x / 0.62, curve = max(0.0, 1.0 - x * x), upper = mix(0.25, -0.11, shut) * pow(curve, 0.75), lower = -0.17 * pow(curve, 1.15);
  float lid = min(upper - q.y, q.y - lower); vec2 e = q - look; float r = length(e), way = atan(e.y, e.x);
  vec3 ball = vec3(0.78, 0.77, 0.76) * (0.72 + 0.28 * smoothstep(0.6, 0.1, abs(q.x)));
  float fibre = 0.6 + 0.4 * shotNoise(vec2(way * 14.0, r * 9.0)) + 0.35 * shotNoise(vec2(way * 37.0, r * 3.0)); vec3 iris = mix(c, a, smoothstep(0.07, 0.2, r)) * fibre * (1.0 - 0.75 * smoothstep(0.16, 0.21, r));
  ball = mix(ball, iris, smoothstep(0.215, 0.205, r)); ball = mix(ball, vec3(0.005), smoothstep(0.082, 0.074, r)); ball += vec3(1.0) * smoothstep(0.036, 0.026, length(e - vec2(-0.07, 0.08))) + 0.35 * smoothstep(0.024, 0.014, length(e - vec2(0.06, -0.07)));
  ball *= 0.45 + 0.55 * smoothstep(0.0, 0.11, upper - q.y);
  float brow = smoothstep(0.045, 0.0, abs(q.y - 0.4 - 0.07 * curve) - 0.012 * curve) * step(abs(q.x), 0.6), lash = smoothstep(0.03, 0.0, abs(q.y - upper) - 0.012) * step(abs(x), 1.0);
  float shine = smoothstep(0.17, 0.0, abs(q.y - upper - 0.07)) * curve; vec3 paint = mix(skin, a, shine * 0.75) + c * shine * 0.12 * shotNoise(q * 130.0);
  return mix(mix(mix(paint, skin * 0.18, brow * 0.85), ball, smoothstep(-0.004, 0.004, lid)), vec3(0.01), lash);
}
vec3 shotLights(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c) {
  vec3 seen = b * 0.25 * (1.0 + q.y);
  for (int i = 0; i < 11; i++) {
    float k = float(i), h = shotHash(k + s * 17.0), g = shotHash(k * 3.1 + s * 5.0); vec2 at = vec2(mod(h * 5.0 + t * (0.02 + 0.05 * g), 2.6) - 1.3, (g - 0.5) * 1.1 + 0.04 * sin(t * 0.4 + k)); float r = 0.05 + 0.16 * shotHash(k + 9.0 + s), off = length(q - at);
    seen += (i % 3 == 0 ? c : i % 3 == 1 ? a : mix(a, c, 0.5)) * (0.24 * smoothstep(r, r - 0.012, off) + 0.16 * smoothstep(0.016, 0.0, abs(off - r + 0.008)));
  }
  return seen;
}
vec3 shotStage(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c, float name, float wide, float grain) {
  float wash = smoothstep(0.9, 0.0, length(q - vec2(0.35 * sin(t * 0.35 + s * 4.0), 0.1))); vec3 seen = mix(b, a, wash) * (0.5 + 0.75 * wash);
  float ray = 0.5 + 0.5 * sin(atan(q.y + 0.9, q.x) * 22.0 + t * 0.4); seen += c * 0.08 * ray;
  seen = mix(seen, c, 0.85 * shotWord(name, q - vec2(0.03 * sin(t * 0.13) * wide, 0.12), shotFits(name, 0.86 * wide, 0.62), grain));
  return seen;
}
vec3 shotBars(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c, float grain) {
  float lean = q.x + q.y * 0.6 - t * 0.12, wide = 0.16 + 0.14 * shotHash(s), n = floor(lean / wide), h = shotHash(n + s * 7.0), in_ = fract(lean / wide), soft = grain / wide + 0.01;
  vec3 seen = h < 0.36 ? a : h < 0.6 ? b : h < 0.8 ? mix(a, b, 0.5) : c * 0.9;
  return seen * (0.82 + 0.25 * in_) * (1.0 - 0.6 * (smoothstep(soft, 0.0, in_)));
}
vec3 shotSea(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c) {
  float hour = shotHash(s + 8.0); a = mix(hour < 0.6 ? vec3(0.09, 0.32, 0.5) : vec3(0.3, 0.2, 0.32), a, 0.14); b = mix(hour < 0.6 ? vec3(0.01, 0.07, 0.15) : vec3(0.03, 0.035, 0.1), b, 0.22); c = mix(hour < 0.6 ? vec3(0.9, 0.95, 0.95) : vec3(1.0, 0.6, 0.28), c, 0.14);
  float level = 0.2; if (q.y > level) return mix(c, a, smoothstep(level - 0.05, 0.75, q.y)) * (0.8 + 0.3 * shotNoise(vec2(q.x * 2.0 + t * 0.05, q.y * 7.0)));
  float deep = 0.07 / (level + 0.03 - q.y); vec2 at = vec2(q.x * deep * 9.0, deep * 14.0 + t * 0.7); float wave = shotNoise(at * 1.3) * 0.6 + shotNoise(at * 3.1 + t * 0.4) * 0.4;
  return mix(b, a, wave * 0.8) + c * smoothstep(0.7, 0.86, wave) * 0.8;
}
// a city by night, looked at from over the water, the lights of its streets going by
vec3 shotCity(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c, float grain) {
  float shore = -0.24; vec2 at = q; float wet = 0.0;
  if (q.y < shore) { wet = 1.0; at.y = 2.0 * shore - q.y; at.x += (shotNoise(vec2(q.x * 9.0, q.y * 70.0 - t * 1.1)) - 0.5) * 0.14 * (shore - q.y + 0.06); }
  vec3 seen = mix(mix(vec3(0.75, 0.3, 0.16), a, 0.35), mix(vec3(0.02, 0.035, 0.11), b, 0.25), smoothstep(-0.28, 0.4, at.y + 0.05 * shotNoise(vec2(at.x * 2.0, at.y * 9.0) + t * 0.03)));
  for (int i = 0; i < 3; i++) {
    float k = float(i), many = 9.0 - 2.4 * k, x = at.x * many + t * (0.05 + 0.07 * k) + s * 40.0 + k * 13.0, n = floor(x), in_ = fract(x), h = shotHash(n + k * 57.0), high = shore + 0.1 + (0.5 - 0.11 * k) * h * h + 0.07 * shotHash(n * 3.0 + k);
    float narrow = step(at.y, high - 0.07) + step(0.22, in_) * step(in_, 0.78); if (at.y > high || narrow < 0.5) continue;
    vec2 pane = vec2(in_ * 7.0, (at.y - shore) * (62.0 - 12.0 * k)); float lit = step(0.52 + 0.2 * h, shotHash2(floor(pane) + n * 11.0 + k * 5.0)); vec2 within = fract(pane);
    float shape = mix(smoothstep(0.12, 0.2, within.x) * smoothstep(0.88, 0.8, within.x) * smoothstep(0.2, 0.3, within.y), 0.45, smoothstep(0.004, 0.016, grain));
    seen = mix(seen, vec3(0.012, 0.016, 0.035) * (3.0 - k), 0.94) + mix(vec3(1.0, 0.72, 0.36), c, 0.25) * lit * shape * (0.3 + 0.25 * k) * (0.6 + 0.6 * shotHash2(floor(pane) + 3.0));
  }
  if (wet < 0.5) { float run = at.y - shore - 0.012, car = shotHash2(vec2(floor(at.x * 26.0 - t * 1.9), 3.0 + s)); seen += (car > 0.6 ? vec3(1.0, 0.85, 0.6) : vec3(0.7, 0.05, 0.02)) * step(0.35, car) * smoothstep(0.008, 0.0, abs(run)) * smoothstep(0.5, 0.2, abs(fract(at.x * 26.0 - t * 1.9) - 0.5)); }
  return wet > 0.5 ? seen * 0.62 + vec3(0.004, 0.008, 0.02) : seen;
}
// over the clouds, towards the light
vec3 shotFlight(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c) {
  float level = 0.12, early = shotHash(s + 6.0); vec2 sun = vec2(0.3 * sin(s * 9.0), level + 0.1); float off = length(q - sun);
  vec3 low = mix(early < 0.7 ? vec3(1.0, 0.55, 0.3) : vec3(0.7, 0.82, 0.92), c, 0.2), high = mix(early < 0.7 ? vec3(0.12, 0.2, 0.45) : vec3(0.06, 0.24, 0.6), a, 0.25);
  vec3 sky = mix(low, high, smoothstep(level, level + 0.5, q.y)) + low * (0.9 * exp(-off * 9.0) + 0.9 * smoothstep(0.045, 0.035, off));
  if (q.y > level + 0.03) return sky;
  float deep = 0.12 / (level + 0.05 - q.y); vec2 at = vec2((q.x - sun.x) * deep * 7.0, deep * 8.0 + t * 0.6); float heap = 0.0, shaded = 0.0, share = 0.5; vec2 p = at;
  for (int i = 0; i < 4; i++) { heap += share * shotNoise(p); shaded += share * shotNoise(p + vec2(0.0, 0.42)); p = p * 2.07 + 3.1; share *= 0.5; }
  // heaps lit from where the light is, their near sides in shade, and the sea between them
  float lit = clamp(0.42 + (heap - shaded) * 3.4, 0.0, 1.0), there = smoothstep(0.3, 0.5, heap);
  vec3 cloud = mix(high * 0.55 + low * 0.08, low * 1.05 + 0.05, lit), sea = high * 0.2 + low * 0.5 * exp(-abs(q.x - sun.x) * 5.0) * smoothstep(0.35, 0.6, shotNoise(at * vec2(3.0, 9.0)));
  return mix(mix(sea, cloud, there), low, 0.8 * smoothstep(level - 0.2, level + 0.03, q.y));
}
// a face, close, before a coloured ground with lights out of focus; the wall beside it is left to a name
vec3 shotFace(vec2 q, vec2 size, float t, float s, vec3 a, vec3 b, vec3 c, float grain) {
  float aside = size.x > 1.5 ? 0.22 * size.x * (shotHash(s + 2.0) < 0.5 ? 1.0 : -1.0) : 0.0, large = max(1.62 * (1.0 + 0.008 * t), (0.5 * size.y + 0.07) / 0.6);
  vec3 seen = mix(b, a, smoothstep(1.1, 0.0, length(q - vec2(-aside * 0.4, 0.15)))) * (0.55 + 0.45 * smoothstep(-0.6, 0.6, q.y));
  for (int i = 0; i < 5; i++) { float k = float(i), h = shotHash(k + s * 19.0); vec2 at = vec2((h - 0.5) * size.x * 1.2 + 0.05 * sin(t * 0.3 + k), (shotHash(k * 5.0 + s) - 0.4) * size.y); float r = 0.05 + 0.1 * shotHash(k + s * 3.0); seen += (k < 2.0 ? c : a) * 0.13 * smoothstep(r, r * 0.86, length(q - at)); }
  vec2 at = (q - vec2(aside, 0.07)) / large + vec2(0.5, 0.628);
  return shotOver(seen, shotCast(shotWho(0.0, uScreenCastCounts.x), at, grain / large));
}
// players on a stage under lamps that move, the title of their play over them
vec3 shotShow(vec2 q, vec2 size, float t, float s, vec3 a, vec3 b, vec3 c, float name, float grain) {
  float foot = -0.44 * size.y, up = q.y - foot; vec3 seen = b * (0.16 + 0.3 * smoothstep(size.y, 0.0, up)) + a * 0.05;
  for (int i = 0; i < 5; i++) { float k = float(i), x = (k - 2.0) * 0.27 * size.x, lean = 0.34 * sin(t * (0.3 + 0.07 * k) + k * 2.0 + s * 6.0), off = abs(q.x - x - lean * (0.5 * size.y - q.y)); seen += mix(a, c, fract(k * 0.4)) * 0.4 * smoothstep(0.05 + 0.12 * (0.5 * size.y - q.y), 0.0, off) * (0.35 + 0.65 * smoothstep(-0.5, 0.5, q.y / size.y)); }
  if (up < 0.0) seen = mix(a, b, 0.4) * (0.28 + 1.5 * (up + 0.06)); 
  float many = size.x > 1.35 ? 3.0 : 1.0, large = min(0.86 * size.y, many > 1.0 ? 0.92 : 1.5);
  for (int i = int(many) - 1; i >= 0; i--) {
    float k = float(i), side = k < 0.5 ? 0.0 : k < 1.5 ? -1.0 : 1.0, tall = large * (k < 0.5 ? 1.0 : 0.84), who = shotWho(k, uScreenCastCounts.y);
    vec2 at = vec2(q.x - side * min(0.62, 0.27 * size.x), up + (k < 0.5 ? 0.05 : 0.0)) / tall + vec2(0.5, 0.02);
    seen = shotOver(seen, shotCast(uScreenCastCounts.x + who, at, grain / tall));
  }
  float high = shotFits(name, 0.88 * size.x, 0.3), deep = foot + 0.1 + high * 0.5; seen *= 1.0 - 0.72 * smoothstep(deep + high * 1.2, deep - high * 0.2, q.y);
  seen = mix(seen, mix(c, vec3(1.0), 0.5), shotWord(name, q - vec2(0.0, deep), high, grain));
  float line = 0.045, small = (q.y - foot - 0.02) / line; // who plays in it, too small to read from afar
  if (small > 0.0 && small < 1.0 && abs(q.x) < 0.36 * size.x) seen = mix(seen, vec3(0.8), 0.7 * shotLine((q.x + 9.0 + s * 30.0) / line, small, grain / line));
  return seen;
}
// clothes: somebody walks before their maker's name, which stands behind them as high as a door
vec3 shotWalk(vec2 q, vec2 size, float t, float s, vec3 a, vec3 b, vec3 c, float name, float grain) {
  // on a wide one the name has a side to itself, on an upright one the room over their heads, else that under their feet
  bool beside = size.x > 1.3, over = size.y > 1.45; float high = shotFits(name, (beside ? 0.46 : 0.9) * size.x, beside ? 0.42 : over ? 0.34 : 0.24);
  float foot = beside || over ? -0.4 * size.y : -0.5 * size.y + 0.08 + high, up = q.y - foot, large = beside ? 0.95 : over ? min(0.9 * size.y - 1.1 * high - 0.05, 1.8) : (0.47 * size.y - foot) / 0.87;
  vec3 light = mix(mix(c, a, 0.28), vec3(0.82, 0.8, 0.77), 0.45), seen = light * (0.72 + 0.34 * smoothstep(0.9, 0.0, length(q - vec2(0.0, 0.1))));
  if (up < 0.0) seen = light * (0.62 + 0.9 * (up + 0.12));
  vec2 stands = beside ? vec2(-0.24 * size.x, 0.05) : over ? vec2(0.0, foot + large + 0.02 + 0.6 * high) : vec2(0.0, -0.5 * size.y + 0.04 + 0.5 * high); if (beside || over) seen = mix(seen, shotInk(mix(a, b, 0.5), b, light * 0.8), 0.92 * shotWord(name, q - stands, high, grain));
  float many = size.x > 2.9 ? 3.0 : size.x > 2.0 ? 2.0 : 1.0;
  for (int i = 0; i < int(many); i++) {
    float k = float(i), who = shotWho(k, uScreenCastCounts.y), x = (beside ? 0.27 * size.x : 0.0) + (k - 0.5 * (many - 1.0)) * 0.48 + 0.05 * sin(t * 0.12 + s * 6.0);
    vec2 at = vec2(q.x - x, up) / large + vec2(0.5, 0.02);
    seen *= 1.0 - 0.35 * smoothstep(0.2, 0.0, length(vec2(q.x - x, up * 4.0)));
    if (up < 0.0) { vec4 mirrored = shotCast(uScreenCastCounts.x + who, vec2(at.x, 0.04 - at.y), grain * 3.0); seen = shotOver(seen, mirrored * 0.22 * smoothstep(-0.1, 0.0, up)); }
    seen = shotOver(seen, shotCast(uScreenCastCounts.x + who, at, grain / large));
  }
  if (!beside && !over) { float off = (q.y - stands.y) / (high * 1.2); seen = mix(seen * (1.0 - 0.3 * exp(-off * off)), shotInk(mix(a, b, 0.7) * 0.6, b, light * 0.8), shotWord(name, q - stands, high, grain)); }
  return seen;
}
// a thing for sale: on a dark mirror, before a bright sheet of its own colour, or before a disc of light
vec3 shotThing(vec2 q, vec2 size, float t, float s, vec3 a, vec3 b, vec3 c, float grain) {
  float floor_ = -0.2, large = min(1.18 * size.y, size.x * 0.96), who = uScreenCastCounts.x + uScreenCastCounts.y + shotWho(0.0, uScreenCastCounts.z), way = shotHash(s + 5.0);
  bool below = q.y < floor_; float up = below ? floor_ - q.y : q.y - floor_, near = length(vec2(q.x, up) * vec2(0.7, 1.3)); vec3 seen; float back = 0.35;
  if (way < 0.4) seen = mix(b * 0.35, mix(a, c, 0.3), smoothstep(0.75, 0.0, near)) * (below ? 0.35 : 1.0);
  else if (way < 0.75) { seen = mix(a, c, 0.32 * smoothstep(1.1, 0.0, near)) * (below ? 0.8 - 0.35 * exp(-up * 9.0) : 1.0); back = 0.14; }
  else { float off = length(q - vec2(0.0, 0.12)), soft = grain + 0.004; seen = mix(mix(b, a, 0.3), mix(c, a, 0.25 + 0.3 * smoothstep(-0.3, 0.5, q.y)), smoothstep(soft, -soft, off - 0.37 - 0.02 * sin(t * 0.8))) * (below ? 0.55 : 1.0); }
  if (below) seen *= 1.0 - 0.45 * exp(-dot(vec2(q.x * 2.6, up * 14.0), vec2(q.x * 2.6, up * 14.0)));
  vec4 cut = shotCast(who, vec2(q.x, up) / large + vec2(0.5, 0.085), grain / large);
  return shotOver(seen, below ? cut * back * smoothstep(0.3, 0.0, up) : cut);
}
// a place counted from the middle of a stretch (its middle and breadth, metres), by the lesser of its breadth and height; over and over round a drum
void shotFrame(vec2 stretch, vec2 metres, float high, float again, out vec2 q, out vec2 size, out float least) {
  least = min(stretch.y, high); size = vec2(stretch.y, high) / least; q = vec2(metres.x - stretch.x, metres.y - 0.5 * high) / least;
  if (again > 0.0) q.x = mod(q.x + 0.5 * again / least, again / least) - 0.5 * again / least;
}
${movingShots}
vec3 screenPicture(int panel, vec2 at, float grain, float seconds) {
  vec4 one = texelFetch(uScreens, ivec2(0, panel), 0), two = texelFetch(uScreens, ivec2(1, panel), 0), three_ = texelFetch(uScreens, ivec2(2, panel), 0), five = texelFetch(uScreens, ivec2(4, panel), 0);
  if (three_.w > 0.5) {
    // a running line, its letters made of the lamps that are there
    float x = at.x * one.x / one.y + seconds * two.w / one.y; vec3 ink = uScreenPalettes[int(three_.x) * 3 + 2]; float lit = shotLine(x + one.z * 50.0, at.y, grain / one.y);
    return uScreenPalettes[int(three_.x) * 3 + 1] * 0.12 + ink * lit * 1.1;
  }
  float spent = seconds + two.y, shot = two.x > 0.0 ? floor(spent / two.x) : 0.0, t = two.x > 0.0 ? spent - shot * two.x : 0.0, s = shotHash(one.z * 57.0 + shot * 1.37), slow = two.x > 0.0 ? t : 3.0; shotTurn = shot + float(panel / 2); shotHalf = five.w;
  int set = three_.x < 0.0 ? int(shotHash(s * 77.0) * ${float(PALETTES - 0.001)}) : int(three_.x);
  vec3 a = uScreenPalettes[set * 3], b = uScreenPalettes[set * 3 + 1], c = uScreenPalettes[set * 3 + 2];
  // which of the kinds it may show: the next at each cut
  int may = int(one.w + 0.5), many = 0; for (int i = 0; i < ${SCREEN_SHOTS.length}; i++) many += (may >> i) & 1;
  int left = int(mod(shot + two.w, float(many)) + 0.5), kind = 0; for (int i = 0; i < ${SCREEN_SHOTS.length}; i++) if (((may >> i) & 1) == 1) { if (left == 0) { kind = i; break; } left--; }
  // its own name, which it changes for the next one when all do; or one of the few it is given
  float name = three_.z < 0.0 ? mod(three_.y + floor((shot * two.x - two.y) / ${float(NAMED)}), -three_.z) : three_.y + floor(shotHash(one.z * 9.0 + (three_.z > 1.5 ? floor(s * 3.0) : 0.0)) * three_.z);
  if ((kind == 12 && uScreenCastCounts.x < 0.5) || ((kind == 13 || kind == 14) && uScreenCastCounts.y < 0.5) || (kind == 15 && uScreenCastCounts.z < 0.5)) kind = kind == 12 ? 5 : kind == 13 ? 7 : kind == 14 ? 0 : 3; // nobody has come to be filmed
  // a view goes on round a fold, composed about the broadest side; a name, a person or a thing stands anew on each side
  bool view = kind != 1 && kind != 3 && kind != 5 && kind != 7 && (kind < 12 || (kind > 16 && kind < 20)); vec2 side = five.xy, metres = at * one.xy, q, size; float least;
  shotNamed = true;
  for (int i = 0; i < ${SCREEN_SIDES}; i++) { vec4 next = texelFetch(uScreens, ivec2(5 + i, panel), 0); if (next.z <= 0.0) break; side = next.yz; shotNamed = next.w < 0.5 || kind == 1 || kind == 7; if (metres.x < next.x) break; shotTurn += 1.0; }
  shotFrame(view ? five.xy : side, metres, one.y, five.z, q, size, least); float wide = size.x, fine = grain; grain = fine / least;
  vec3 seen;
  if (kind == 0) seen = shotSilk(q, slow, s, a, b, c);
  else if (kind == 1) {
    vec3 ground = s < 0.5 ? mix(a, b, 0.5 + 0.5 * sin(q.x * 1.5 + slow * 0.4)) : a, ink = shotInk(c, b, ground); float high = shotFits(name, 0.88 * wide, 0.8) * (0.94 + 0.007 * min(slow, 9.0));
    if (size.y > 1.15) { seen = ground; for (int i = 0; i < 4; i++) seen = mix(seen, i == int(mod(slow * 1.5, 4.0)) ? ink : mix(ground, ink, 0.35), shotWord(name, q - vec2(0.0, (1.5 - float(i)) * min(high * 1.5, 0.22 * size.y)), high, grain)); }
    else { seen = mix(ground, ink, shotWord(name, q - vec2(0.0, 0.04), high, grain)); }
  }
  else if (kind == 2) seen = shotLand(q, slow, s, a, b, c);
  else if (kind == 3) seen = shotBottle(q - vec2(wide > 1.6 ? 0.26 * wide : 0.0, 0.0), slow, s, a, b, c, name, grain);
  else if (kind == 4) seen = shotShapes(q, slow, s, a, b, c, grain);
  else if (kind == 5) seen = shotEye(q, slow, s, a, b, c);
  else if (kind == 6) seen = shotLights(q, slow, s, a, b, c);
  else if (kind == 7) seen = shotStage(q, slow, s, a, b, c, name, wide, grain);
  else if (kind == 8) seen = shotBars(q, slow, s, a, b, c, grain);
  else if (kind == 9) seen = shotSea(q, slow, s, a, b, c);
  else if (kind == 10) seen = shotCity(q, slow, s, a, b, c, grain);
  else if (kind == 11) seen = shotFlight(q, slow, s, a, b, c);
  else if (kind == 16) seen = shotPour(q - vec2(wide > 1.6 ? 0.26 * wide : 0.0, 0.0), slow, s, a, b, c, grain);
  else if (kind == 17) seen = shotShoal(q, slow, s, a, b, c, grain);
  else if (kind == 18) seen = shotRise(q, slow, s, a, b, c, grain);
  else if (kind == 19) seen = shotSparks(q, slow, s, a, b, c, grain);
  else if (kind == 20) seen = shotRoll(q, size, slow, s, a, b, c, name, grain);
  else if (kind == 12) seen = shotFace(q, size, slow, s, a, b, c, grain);
  else if (kind == 13) seen = shotShow(q, size, slow, s, a, b, c, name, grain);
  else if (kind == 14) seen = shotWalk(q, size, slow, s, a, b, c, name, grain);
  else seen = shotThing(q - vec2(wide > 1.6 ? 0.26 * wide : 0.0, 0.0), size, slow, s, a, b, c, grain);
  // whose picture it is stands small at one side or under it
  if (shotNamed && kind != 1 && kind != 7 && kind != 13 && kind != 14 && kind != 20) {
    if (view) { shotFrame(side, metres, one.y, five.z, q, size, least); wide = size.x; grain = fine / least; }
    bool aside = ((kind == 3 || kind == 15 || kind == 16) && wide > 1.6) || (kind == 12 && wide > 1.5); float room = aside ? 0.46 * wide : 0.8 * wide, high = shotFits(name, room, aside ? 0.36 : 0.2);
    vec2 where_ = aside ? vec2(kind == 3 || kind == 15 || kind == 16 || shotHash(s + 2.0) < 0.5 ? -0.24 * wide : 0.24 * wide, 0.02) : vec2(0.0, -0.5 * size.y + max(0.1, high * 0.75));
    // dark letters on a light ground, else white ones, with a little shade behind them
    bool dark = dot(a, vec3(0.3, 0.55, 0.15)) > 0.42 && (kind == 0 || kind == 4 || kind == 8 || kind == 12) && aside; vec2 off = (q - where_) / vec2(room * 0.62, high * 1.3);
    if (!dark) seen *= 1.0 - 0.42 * exp(-dot(off, off) * 1.4);
    seen = mix(seen, dark ? b * 0.25 : vec3(1.0), 0.95 * shotWord(name, q - where_, high, grain));
  }
  return seen;
}
`;
