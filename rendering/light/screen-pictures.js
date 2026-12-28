/**
 * What moves on a screen, as shader text: pictures made up on the spot from colours, light and words (silk, a landscape, a bottle that
 * turns, an eye, lights out of focus, shapes, great letters, a person before a lit wall), each held for some seconds and then cut
 * to the next, and a line of letters that runs. One function gives the colour of a place of a picture at a time; the screens draw with it
 * (`screens.js`), and the light they throw is reckoned with it (`screen-light.js`), so both always show the same.
 *
 * @level matter
 * @module
 */

/** The kinds of picture there are, in the order the shader counts them. */
export const SCREEN_SHOTS = Object.freeze(['silk', 'words', 'land', 'bottle', 'shapes', 'eye', 'lights', 'person', 'bars', 'sea']);

/** How the sheet of words is divided: so many words to a row, so many rows of them, and under them so many rows of a running line each. */
export const WORD_SHEET = Object.freeze({ columns: 4, rows: 14, lines: 4, width: 2048, height: 2048 });

/** How many people the sheet of cut-outs holds each way. */
export const CAST_SHEET = 4;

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
const word = 1 / WORD_SHEET.columns;
const row = WORD_SHEET.width / WORD_SHEET.columns / 4 / WORD_SHEET.height; // a word's room is four times as long as it is high
const linesFrom = WORD_SHEET.rows * row;
const lineHigh = (1 - linesFrom) / WORD_SHEET.lines;
const lineLong = WORD_SHEET.width / (WORD_SHEET.height * lineHigh); // a line's length over its height
const f = number => number.toFixed(6);

/**
 * The function `vec3 screenPicture(int panel, vec2 at, float grain, float seconds)` with all it needs: `at` is 0 to 1 over the picture from
 * its lower left, `grain` how many metres a pixel covers there. It gives the colour, linear, 0 to about 1. It reads `uScreens` (four
 * texels to a panel, as `screens.js` writes them), `uScreenWords`, `uScreenCast`, `uScreenCastCount` and `uScreenPalettes`.
 */
export const screenPictures = /* glsl */ `
uniform highp sampler2D uScreens;
uniform sampler2D uScreenWords, uScreenCast;
uniform float uScreenCastCount;
uniform vec3 uScreenPalettes[${PALETTES * 3}];
float shotHash(float n) { return fract(sin(n * 91.3458 + 4.117) * 47453.5453); }
float shotHash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float shotNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(shotHash2(i), shotHash2(i + vec2(1.0, 0.0)), f.x), mix(shotHash2(i + vec2(0.0, 1.0)), shotHash2(i + 1.0), f.x), f.y); }
float shotRidge(float x, float seed) { return 0.55 * shotNoise(vec2(x, seed)) + 0.28 * shotNoise(vec2(x * 2.3, seed + 3.0)) + 0.12 * shotNoise(vec2(x * 5.9, seed + 7.0)) + 0.05 * shotNoise(vec2(x * 15.0, seed + 11.0)); }
// how much of a word covers a place: at is counted from its middle, high is its height, both in the picture's own measure
float shotWord(float which, vec2 at, float high, float grain) {
  vec2 cell = at / high * vec2(0.25, 1.0) + 0.5;
  if (cell.x <= 0.0 || cell.x >= 1.0 || cell.y <= 0.0 || cell.y >= 1.0) return 0.0;
  float n = mod(which, ${f(WORD_SHEET.columns * WORD_SHEET.rows)});
  vec2 spot = vec2((mod(n, ${f(WORD_SHEET.columns)}) + cell.x) * ${f(word)}, (floor(n / ${f(WORD_SHEET.columns)}) + 1.0 - cell.y) * ${f(row)});
  return smoothstep(0.35, 0.65, textureLod(uScreenWords, spot, clamp(log2(max(grain / high * ${f(WORD_SHEET.height * row)}, 1.0)), 0.0, 5.0)).r);
}
float shotLine(float x, float y, float grain) {
  float n = floor(x / ${f(lineLong)}), along = fract(x / ${f(lineLong)});
  return textureLod(uScreenWords, vec2(along, ${f(linesFrom)} + (mod(n, ${f(WORD_SHEET.lines)}) + 1.0 - y) * ${f(lineHigh)}), clamp(log2(max(grain * ${f(WORD_SHEET.height * lineHigh)}, 1.0)), 0.0, 4.0)).r;
}
vec3 shotSilk(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c) {
  vec2 p = q * 1.4 + s * 7.0;
  for (int i = 0; i < 4; i++) p += 0.42 * sin(p.yx * vec2(1.7, 2.3) + t * vec2(0.21, 0.27) + float(i) * 1.9);
  float fold = 0.5 + 0.5 * sin(p.x * 2.6 + p.y * 1.7), sheen = pow(0.5 + 0.5 * sin(p.x * 5.2 + p.y * 3.4 + 0.7), 7.0);
  return mix(b, a, fold) * (0.35 + 0.8 * fold) + c * sheen * 0.55;
}
vec3 shotLand(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c) {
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
vec3 shotPerson(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c, float name, float grain) {
  float wash = smoothstep(0.9, 0.0, length(q - vec2(0.35 * sin(t * 0.35 + s * 4.0), 0.1))); vec3 seen = mix(b, a, wash) * (0.5 + 0.75 * wash);
  float ray = 0.5 + 0.5 * sin(atan(q.y + 0.9, q.x) * 22.0 + t * 0.4); seen += c * 0.08 * ray;
  seen = mix(seen, c, 0.85 * shotWord(name, q - vec2(0.12 * sin(t * 0.13), 0.12), 0.62, grain));
  if (uScreenCastCount > 0.5) {
    float who = floor(shotHash(s + 2.0) * uScreenCastCount), near = 1.0 + 0.012 * t; vec2 at = (q - vec2(0.0, -0.5)) / (1.12 * near) + vec2(0.5, 0.0);
    if (at.x > 0.0 && at.x < 1.0 && at.y > 0.0 && at.y < 1.0) {
      vec4 cut = textureLod(uScreenCast, (vec2(mod(who, ${f(CAST_SHEET)}), floor(who / ${f(CAST_SHEET)})) + at) / ${f(CAST_SHEET)}, clamp(log2(max(grain * 512.0, 1.0)), 0.0, 4.0));
      seen = mix(seen, cut.rgb / max(cut.a, 0.01), smoothstep(0.3, 0.7, cut.a));
    }
  }
  return seen;
}
vec3 shotBars(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c, float grain) {
  float lean = q.x + q.y * 0.6 - t * 0.12, wide = 0.16 + 0.14 * shotHash(s), n = floor(lean / wide), h = shotHash(n + s * 7.0), in_ = fract(lean / wide), soft = grain / wide + 0.01;
  vec3 seen = h < 0.36 ? a : h < 0.6 ? b : h < 0.8 ? mix(a, b, 0.5) : c * 0.9;
  return seen * (0.82 + 0.25 * in_) * (1.0 - 0.6 * (smoothstep(soft, 0.0, in_)));
}
vec3 shotSea(vec2 q, float t, float s, vec3 a, vec3 b, vec3 c) {
  float level = 0.2; if (q.y > level) return mix(c, a, smoothstep(level - 0.05, 0.75, q.y)) * (0.8 + 0.3 * shotNoise(vec2(q.x * 2.0 + t * 0.05, q.y * 7.0)));
  float deep = 0.07 / (level + 0.03 - q.y); vec2 at = vec2(q.x * deep * 9.0, deep * 14.0 + t * 0.7); float wave = shotNoise(at * 1.3) * 0.6 + shotNoise(at * 3.1 + t * 0.4) * 0.4;
  return mix(b, a, wave * 0.8) + c * smoothstep(0.7, 0.86, wave) * 0.8;
}
vec3 screenPicture(int panel, vec2 at, float grain, float seconds) {
  vec4 one = texelFetch(uScreens, ivec2(0, panel), 0), two = texelFetch(uScreens, ivec2(1, panel), 0), three_ = texelFetch(uScreens, ivec2(2, panel), 0);
  float least = min(one.x, one.y); vec2 metres = (at - 0.5) * one.xy, q = metres / least; grain /= least;
  if (three_.w > 0.5) {
    // a running line, its letters made of the lamps that are there
    float x = at.x * one.x / one.y + seconds * two.w / one.y; vec3 ink = uScreenPalettes[int(three_.x) * 3 + 2]; float lit = shotLine(x + one.z * 50.0, at.y, grain * least / one.y);
    return uScreenPalettes[int(three_.x) * 3 + 1] * 0.12 + ink * lit * 1.1;
  }
  float spent = seconds + two.y, shot = two.x > 0.0 ? floor(spent / two.x) : 0.0, t = two.x > 0.0 ? spent - shot * two.x : 0.0, s = shotHash(one.z * 57.0 + shot * 1.37), slow = two.x > 0.0 ? t : 3.0;
  int set = three_.x < 0.0 ? int(shotHash(s * 77.0) * ${f(PALETTES - 0.001)}) : int(three_.x);
  vec3 a = uScreenPalettes[set * 3], b = uScreenPalettes[set * 3 + 1], c = uScreenPalettes[set * 3 + 2];
  // which of the kinds it may show: the so-manieth that is among them
  int may = int(one.w + 0.5), many = 0; for (int i = 0; i < ${SCREEN_SHOTS.length}; i++) many += (may >> i) & 1;
  int left = int(shotHash(s * 13.0 + 0.5) * (float(many) - 0.001)), kind = 0; for (int i = 0; i < ${SCREEN_SHOTS.length}; i++) if (((may >> i) & 1) == 1) { if (left == 0) { kind = i; break; } left--; }
  float name = three_.y + floor(shotHash(one.z * 9.0 + (three_.z > 1.5 ? floor(s * 3.0) : 0.0)) * three_.z), wide = one.x / least, fits = min(0.9, wide * 0.27);
  vec3 seen;
  if (kind == 0) seen = shotSilk(q, slow, s, a, b, c);
  else if (kind == 1) {
    vec3 ground = s < 0.5 ? mix(a, b, 0.5 + 0.5 * sin(q.x * 1.5 + slow * 0.4)) : a; float high = fits * (1.0 + 0.02 * slow);
    if (one.y > one.x * 1.15) { seen = ground; for (int i = 0; i < 4; i++) seen = mix(seen, i == int(mod(slow * 1.5, 4.0)) ? c : mix(ground, c, 0.35), shotWord(name, q - vec2(0.0, (1.5 - float(i)) * high * 1.15), high, grain)); }
    else { seen = mix(ground, c, shotWord(name, q - vec2(0.0, 0.04), high, grain)); }
  }
  else if (kind == 2) seen = shotLand(q, slow, s, a, b, c);
  else if (kind == 3) seen = shotBottle(q - vec2(wide > 1.6 ? 0.26 * wide : 0.0, 0.0), slow, s, a, b, c, name, grain);
  else if (kind == 4) seen = shotShapes(q, slow, s, a, b, c, grain);
  else if (kind == 5) seen = shotEye(q, slow, s, a, b, c);
  else if (kind == 6) seen = shotLights(q, slow, s, a, b, c);
  else if (kind == 7) seen = shotPerson(q, slow, s, a, b, c, name, grain);
  else if (kind == 8) seen = shotBars(q, slow, s, a, b, c, grain);
  else seen = shotSea(q, slow, s, a, b, c);
  // whose picture it is stands small at one side or under it
  if (kind != 1 && kind != 7) {
    bool aside = kind == 3 && wide > 1.6; float high = aside ? min(0.42, wide * 0.13) : min(0.26, wide * 0.17); vec2 where_ = aside ? vec2(-0.2 * wide, 0.05) : vec2(0.0, kind == 5 || kind == 2 ? -0.38 : -0.36);
    float bright = dot(seen, vec3(0.3, 0.5, 0.2)); seen = mix(seen, bright > 0.55 ? b * 0.5 : vec3(1.0), 0.95 * shotWord(name, q - where_, high, grain));
  }
  return seen;
}
`;
