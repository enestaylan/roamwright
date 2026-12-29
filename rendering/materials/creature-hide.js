/**
 * How the hide of an animal without hair meets the light (geometry/animals/hide-builder.js builds it): GLSL stages for the surface material
 * (surface-material.js, `hide: true`), the same stages a garment gives. What a point is comes by its `aHide` (geometry/animals/hide-tags.js).
 *
 * Each kind is a height drawn from the point's own chart or from its place in the body as built, so scales and grains stay with the
 * skin as it moves. The height is read here and one pixel over to either side, which turns the surface smoothly; it fades to the
 * plain colour before a scale is no wider than a pixel, and a far animal costs what a plain one does.
 *
 * ```js
 * const { fragment } = hideStages(); // what `surfaceMaterial({ skin: true, hide: true })` puts in its shader
 * ```
 *
 * @level matter
 * @need the skin of a frog, a seal or a beetle to shine as wet skin and shell do
 * @module
 */
import { HIDE, PUPIL } from '../../geometry/animals/hide-tags.js';
import { LEATHER_COLOUR, LEATHER_DECLARATIONS } from './hide-leather.js';

const literal = v => v.toFixed(4);
const LOOK = {
  fade: [0.28, 0.85], //  cells to a pixel from which the relief fades, and is gone
  scale: { high: 0.2, tone: 0.22, rim: 0.34, tilt: 0.1 }, // how far a scale stands out of the skin (of its own length), how unlike its neighbours it is, how dark the gap is, and how unevenly they lie
  shield: { high: 0.16, rim: 0.4 },
  grain: { high: 0.34, tone: 0.24, rim: 0.42 },
  wart: { high: 0.4, tone: 0.5 },
  membrane: { vein: 0.016, high: 0.009, wrinkle: 0.2, dark: 0.52, rough: 0.66 },
  metal: { high: 0.05, rough: [0.34, 0.86], shine: 0.72 },
  pit: { high: 0.028, tone: 0.1 },
  fuzz: { high: 0.2, tone: 0.55, rim: 0.5 },
  groove: { high: 0.12, tone: 0.45 },
  crease: { high: 0.5, tone: 0.42 },
  wing: { vein: 0.019, dark: 0.84, blur: 0.5, film: 0.5, ink: 0.09 }, // how wide a vein is (of the wing's breadth), how dark, how much of a wing is left to see as it beats too fast for the eye, how much light a clear one gives back seen edge on, and how light its veins are (of its colour)
  ray: { high: 0.09, tone: 0.34 },
  rough: { dry: 0.72, wet: 0.2, chitin: 0.5, polished: 0.2, eye: 0.06, horn: 0.34 },
  hair: { high: 0.5, tone: 0.7, shine: 0.085 }, // how far one hair stands out of a lock (of its breadth), how unlike the next it is, how a lock shines across its fall
  mirrored: 0.16, // how much of the sky a wet eye shows
  silver: 0.62, // how much of a silvered scale's light is a mirror's
};
const is = kind => `abs(vHideKind - ${literal(HIDE[kind])}) < 0.5`;

const DECLARATIONS = `/* glsl */
varying vec4 vHide; varying vec3 vBuilt; flat varying float vHideKind; // vBuilt: where the point is in the body as built, whatever size it is drawn at
float gHideWet = 0.0, gHideRough = ${literal(LOOK.rough.dry)}, gHideMetal = 0.0, gHideTone = 1.0, gHideShow = 0.0;
vec2 gHideRise = vec2(0.0); // how much higher the hide stands one pixel over, in metres
float hideHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// a line half_ wide to either side, seen from away: never drawn finer than the pixel (wide), and fainter by as much as it is drawn wider
float hideVein(float away, float half_, float wide) { return (1.0 - smoothstep(half_ * 0.6, half_ + wide, away)) * half_ / (half_ + 0.5 * wide); }
float hideHash3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
// The same of the eight corners of a cell at once, i its lowest: near its floor and over it, the corners by x and then by y. They share what is worked out
// of each axis: q its fractions at i, r one farther.
void hideCorners(vec3 i, out vec4 low, out vec4 over) {
  vec3 q = fract(i * 0.1031), r = fract((i + 1.0) * 0.1031);
  vec2 y = vec2(q.y * (q.y + 31.32), r.y * (r.y + 31.32));
  vec4 xs = vec4(q.x, r.x, q.x, r.x), flat_ = xs + vec4(q.yy, r.yy), below = xs * (2.0 * q.z + 31.32) + 31.32 * q.z + y.xxyy, above = xs * (2.0 * r.z + 31.32) + 31.32 * r.z + y.xxyy;
  low = fract((flat_ + 2.0 * below) * (q.z + below)); over = fract((flat_ + 2.0 * above) * (r.z + above));
}
float hideNoise(vec3 p) {
  vec3 i = floor(p), u = p - i; u = u * u * (3.0 - 2.0 * u);
  vec4 low, over; hideCorners(i, low, over);
  low = mix(low, over, u.z);
  return mix(mix(low.x, low.y, u.x), mix(low.z, low.w, u.x), u.y);
}
// It at three points at once, a pixel or so apart: p, p + u and p + v, whose cell is worked out but once. One that lies over the cell's edge is
// taken at the edge, where the noise is level: as near to it as the pixel is to a cell.
vec3 hideNoises(vec3 p, vec3 u, vec3 v) {
  vec3 i = floor(p), a = p - i, b = clamp(a + u, 0.0, 1.0), c = clamp(a + v, 0.0, 1.0);
  a = a * a * (3.0 - 2.0 * a); b = b * b * (3.0 - 2.0 * b); c = c * c * (3.0 - 2.0 * c);
  vec4 low, over; hideCorners(i, low, over); over -= low;
  vec4 la = low + over * a.z, lb = low + over * b.z, lc = low + over * c.z;
  vec3 near = mix(vec3(la.x, lb.x, lc.x), vec3(la.y, lb.y, lc.y), vec3(a.x, b.x, c.x)), far = mix(vec3(la.z, lb.z, lc.z), vec3(la.w, lb.w, lc.w), vec3(a.x, b.x, c.x));
  return mix(near, far, vec3(a.y, b.y, c.y));
}
// Overlapping scales: each a rounded tongue laid towards the tail over the two behind it. x: height, y: how deep in the gap, z: whose it is.
vec3 hideScales(vec2 p) {
  float row = floor(p.y);
  for (int i = 1; i >= 0; i--) {
    float r = row - float(i), odd = mod(r, 2.0) * 0.5, c = floor(p.x - odd);
    vec2 q = vec2(p.x - odd - c - 0.5, p.y - r); // q.y: 0 at the root, 1 at the next row's, near 2 at its free end
    float edge = 1.92 - 3.5 * q.x * q.x - q.y, own = hideHash(vec2(c, r) + 17.0);
    if (i == 1 && edge <= 0.0) continue;
    float high = 0.45 * q.y - 0.9 * q.x * q.x + ${literal(LOOK.scale.tilt)} * (own - 0.5) * 6.0 * q.x;
    high *= smoothstep(0.0, 0.14, edge);
    // what lies in the shadow of the free ends over it
    vec2 over = vec2(abs(q.x), q.y - (0.92 - 3.5 * (0.5 - abs(q.x)) * (0.5 - abs(q.x))));
    float shut = max(1.0 - smoothstep(0.0, 0.16, edge), 1.0 - smoothstep(0.0, 0.3, over.y));
    return vec3(high, shut, own);
  }
  return vec3(0.0);
}
// Of points scattered one to a cell, astray by so much from its middle, the two nearest p: how far off they lie, and whose each is. One counts as nearer by
// unlike times the square of its own number.
void hideNearest(vec3 p, float astray, float unlike, out vec3 a, out vec3 b, out vec2 own) {
  vec3 at = floor(p - 0.5); float near = 9.0, next = 9.0; a = vec3(3.0, 0.0, 0.0); b = a; own = vec2(0.0);
  vec4 low, over; hideCorners(at + 3.1, low, over);
  for (int k = 0; k < 8; k++) {
    float h = k < 4 ? low[k] : over[k - 4];
    vec3 d = at + vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1)) + 0.5 + astray * (vec3(h, fract(h * 57.31), fract(h * 113.7)) - 0.5) - p;
    float l = dot(d, d) - unlike * h * h;
    if (l < near) { next = near; b = a; own.y = own.x; near = l; a = d; own.x = h; } else if (l < next) { next = l; b = d; own.y = h; }
  }
}
// How far off a point that lies d from p is, squared, from p, p + u and p + v.
vec3 hideAway(vec3 d, vec3 u, vec3 v) { vec3 e = d - u, f = d - v; return vec3(dot(d, d), dot(e, e), dot(f, f)); }
// Grains or warts packed close: how much farther than the nearest the next is, from p, p + u and p + v; own: whose it is.
vec3 hideGaps(vec3 p, vec3 u, vec3 v, out float own) {
  vec3 a, b; vec2 whose; hideNearest(p, 0.4, 0.0, a, b, whose); own = whose.x;
  return abs(sqrt(hideAway(b, u, v)) - sqrt(hideAway(a, u, v)));
}
// Warts of all sizes standing apart on a finely wrinkled skin. x: height, y: how far up a wart, z: whose.
vec3 hideWarts(vec3 p) {
  vec3 at = floor(p - 0.5); float up = 0.0, own = 0.5;
  for (int k = 0; k < 8; k++) {
    vec3 c = at + vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1));
    float h = hideHash3(c + 3.1), wide = 0.16 + 0.34 * h * h;
    vec3 d = c + 0.5 + 0.4 * (vec3(h, fract(h * 57.31), fract(h * 113.7)) - 0.5) - p;
    float w = 1.0 - smoothstep(0.0, wide * wide, dot(d, d)); w *= 0.4 + 1.2 * wide;
    if (w > up) { up = w; own = h; }
  }
  return vec3(up + 0.16 * hideNoise(p * 4.3), up, own);
}
// The veins of a sheet of leather at (across, along) it: a few stout ones that run out from its root, and finer that fork from them.
float hideVessels(vec2 at) {
  float sway = 0.05 * sin(at.y * 9.0 + at.x * 7.0) + 0.02 * sin(at.y * 23.0 + at.x * 31.0), k = (at.x + sway * at.y) * 4.0,
    main = 1.0 - smoothstep(0.0, ${literal(LOOK.membrane.vein)} * (2.4 - 1.6 * at.y), abs(fract(k) - 0.5) / 4.0),
    way = mod(floor(k), 2.0) * 2.0 - 1.0, side = abs(fract(k) - 0.5), b = at.y * 9.0 - side * 3.4 * way + 0.5 * sway,
    fine = (1.0 - smoothstep(0.02, 0.09, abs(fract(b) - 0.5))) * smoothstep(0.5, 0.2, side);
  return max(main, 0.5 * fine);
}
vec3 hideCrease(vec3 p, vec3 u, vec3 v) { // folds of a loose thick skin, long ones crossed by short, at three points
  vec3 n = abs(hideNoises(p, u, v) - 0.5) * 2.0, m = abs(hideNoises(p * 2.3 + 9.0, u * 2.3, v * 2.3) - 0.5) * 2.0;
  return 1.0 - 0.6 * exp(-n * 4.5) - 0.4 * exp(-m * 4.0) + 0.12 * hideNoises(p * 6.1, u * 6.1, v * 6.1);
}
${LEATHER_DECLARATIONS}`;

// What a point of each kind is: its height at three places a pixel apart, its colour, how it shines.
// Built as a function so the wing branch joins the template directly and never relies on matching text that GLSL minification compacts.
const colorGLSL = (thin, sheer = 'scattered') => `/* glsl */
{
  gHideWet = clamp(vHide.w, 0.0, 1.0);
  vec3 at = vBuilt, ax = dFdx(vBuilt), ay = dFdy(vBuilt);
  vec2 ch = vHide.xy, cx = dFdx(vHide.xy), cy = dFdy(vHide.xy);
  float metre = max(length(ax), length(ay));
  gHideRough = mix(${literal(LOOK.rough.dry)}, ${literal(LOOK.rough.wet)}, gHideWet);
  if (${is('scales')} || ${is('shields')}) {
    bool shield = ${is('shields')};
    if (shield) { ch.x = 0.0; cx.x = cy.x = 0.0; }
    float wide = max(length(cx), length(cy)), cell = metre / max(wide, 1e-6);
    gHideShow = 1.0 - smoothstep(${literal(LOOK.fade[0])}, ${literal(LOOK.fade[1])}, wide);
    if (gHideShow > 0.01) {
      if (shield) {
        vec3 y = vec3(ch.y, ch.y + cx.y, ch.y + cy.y), g = fract(y);
        vec3 h = (0.4 + 0.6 * g) * smoothstep(vec3(1.0), vec3(0.86), g);
        gHideRise = (h.yz - h.x) * cell * ${literal(LOOK.shield.high)};
        gHideTone = 1.0 - ${literal(LOOK.shield.rim)} * smoothstep(0.84, 1.0, g.x) - 0.1 * (hideHash(vec2(floor(y.x), 3.0)) - 0.5);
      } else {
        vec3 s = hideScales(ch), sx = hideScales(ch + cx), sy = hideScales(ch + cy);
        gHideRise = vec2(sx.x - s.x, sy.x - s.x) * cell * ${literal(LOOK.scale.high)};
        gHideTone = (1.0 + ${literal(LOOK.scale.tone)} * (s.z - 0.5) + 0.12 * (s.x - 0.6)) * (1.0 - ${literal(LOOK.scale.rim)} * s.y);
      }
    }
    float silver = clamp(vHide.w - 1.0, 0.0, 1.0);
    gHideMetal = silver * ${literal(LOOK.silver)};
    gHideRough = mix(gHideRough, 0.3, silver);
  } else if (${is('grains')} || ${is('chitin')} || ${is('folds')} || ${is('slick')} || ${is('fuzz')} || ${is('warts')}) {
    float count = vHide.x, wide = metre * count, cell = 1.0 / max(count, 1.0);
    gHideShow = 1.0 - smoothstep(${literal(LOOK.fade[0])}, ${literal(LOOK.fade[1])}, wide);
    vec3 p = at * count + 200.0, px = ax * count, py = ay * count; // px and py: how far off the next pixels' points lie
    if (gHideShow > 0.01) {
      if (${is('folds')}) {
        vec3 way = vec3(0.7, 0.7, 1.4); vec3 h = hideCrease(p * way, px * way, py * way);
        gHideRise = (h.yz - h.x) * cell * ${literal(LOOK.crease.high)} * vHide.y;
        gHideTone = 1.0 - ${literal(LOOK.crease.tone)} * (1.0 - h.x) * vHide.y;
      } else if (${is('warts')}) {
        vec3 g = hideWarts(p);
        gHideRise = vec2(hideWarts(p + px).x - g.x, hideWarts(p + py).x - g.x) * cell * ${literal(LOOK.wart.high)} * vHide.y;
        gHideTone = 1.0 + vHide.y * (${literal(LOOK.wart.tone)} * (g.y - 0.2) + 0.3 * (hideNoise(p * 4.3) - 0.5));
      } else if (${is('fuzz')}) { // short hair lying close: its tips light, the skin between them dark
        vec3 lie = vec3(1.0, 1.0, 0.5);
        p *= lie; px *= lie; py *= lie;
        vec3 n = hideNoises(p, px, py) * 0.6 + hideNoises(p * 2.6, px * 2.6, py * 2.6) * 0.4;
        gHideRise = (n.yz - n.x) * cell * ${literal(LOOK.fuzz.high)} * vHide.y;
        gHideTone = 1.0 + ${literal(LOOK.fuzz.tone)} * vHide.y * (n.x - 0.5) * 2.0;
      } else if (${is('slick')}) {
        float n = hideNoise(p) * 0.65 + hideNoise(p * 2.7) * 0.35;
        gHideTone = 1.0 + vHide.y * (smoothstep(0.3, 0.7, n) - 0.5);
      } else {
        bool shell = ${is('chitin')};
        float own; vec3 gap = hideGaps(p, px, py, own), g = smoothstep(0.0, 0.36, gap) * (0.6 + 0.8 * own);
        gHideRise = (g.yz - g.x) * cell * (shell ? ${literal(LOOK.pit.high)} : ${literal(LOOK.grain.high)}) * vHide.y;
        gHideTone = 1.0 + vHide.y * ((shell ? ${literal(LOOK.pit.tone)} : ${literal(LOOK.grain.tone)}) * (own - 0.5) - (shell ? 0.1 : ${literal(LOOK.grain.rim)}) * (1.0 - smoothstep(0.0, 0.3, gap.x)));
      }
    }
    // broad uneven colour that no distance takes away: living skin is never one colour
    gHideTone *= 1.0 + 0.16 * (hideNoise(at * count * 0.13 + 40.0) - 0.5);
    if (${is('fuzz')}) { // and the fringe of it that stands against the light
#ifdef FLAT_SHADED
      vec3 faced = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
#else
      vec3 faced = normalize(vNormal);
#endif
      gHideRough = mix(0.92, 0.22, gHideWet); gHideTone *= 1.0 + ${literal(LOOK.fuzz.rim)} * vHide.y * (1.0 - 0.8 * gHideWet) * pow(1.0 - abs(dot(normalize(vViewPosition), faced)), 2.0);
    }
    if (${is('chitin')}) {
      // pits smaller than some pixels turn each its own way: past that they are no relief but a duller shine, or a lamp picks out single pixels
      float under = smoothstep(0.02, 0.24, wide);
      gHideRise *= 1.0 - under;
      gHideRough = sqrt(pow(mix(${literal(LOOK.rough.chitin)}, ${literal(LOOK.rough.polished)}, gHideWet), 2.0) + 0.06 * vHide.y * under);
    }
  } else if (${is('pebbles')}) ${LEATHER_COLOUR}
  else if (${is('membrane')}) {
    float fine = 1.0 / max(vHide.w, 0.001), wide = metre * fine, small = 1.0 - smoothstep(${literal(LOOK.fade[0])}, ${literal(LOOK.fade[1])}, wide);
    float far = max(length(cx.xy), length(cy.xy)), seen = 1.0 - smoothstep(0.03, 0.12, far), v = 0.0; vec3 h = vec3(1.0);
    // most of a great wing's picture stands too far off for one or the other: neither is reckoned where it would not show
    if (seen > 0.0) {
      v = hideVessels(ch.xy);
      gHideRise = vec2(hideVessels(ch.xy + cx.xy) - v, hideVessels(ch.xy + cy.xy) - v) * ${literal(LOOK.membrane.high)} * seen;
    }
    if (small > 0.01) {
      vec3 way = vec3(1.0, 1.4, 0.55) * fine; h = hideCrease(at * way + 30.0, ax * way, ay * way);
      gHideRise += (h.yz - h.x) / fine * ${literal(LOOK.membrane.wrinkle)} * small;
    }
    gHideShow = 1.0; gHideRough = ${literal(LOOK.membrane.rough)};
    gHideTone = (1.0 - ${literal(LOOK.membrane.dark)} * v * seen) * (0.86 + 0.28 * hideNoise(at * 7.0)) * (1.0 - 0.3 * (1.0 - h.x) * small);
  } else if (${is('metal')}) {
    float count = vHide.x, wide = metre * count, rust = vHide.y * smoothstep(0.3, 0.72, hideNoise(at * count * 0.09) * 0.5 + hideNoise(at * count * 0.45) * 0.5);
    gHideShow = 1.0 - smoothstep(${literal(LOOK.fade[0])}, ${literal(LOOK.fade[1])}, wide);
    vec3 p = at * count + 200.0; float n = hideNoise(p);
    gHideRise = vec2(hideNoise(p + ax * count) - n, hideNoise(p + ay * count) - n) / count * ${literal(LOOK.metal.high)} * (1.0 + 5.0 * rust);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.034, 0.016), rust * 0.75);
    gHideMetal = ${literal(LOOK.metal.shine)} * (1.0 - rust);
    gHideRough = mix(mix(${literal(LOOK.metal.rough[1])}, ${literal(LOOK.metal.rough[0])}, gHideWet), 0.92, rust);
    gHideTone = 1.0 + 0.3 * (n - 0.5);
  } ${thin ? wingGLSL(GAPS[sheer]) : ''}else if (${is('rays')}) {
    float wide = max(abs(cx.x), abs(cy.x)), cell = metre / max(wide, 1e-6);
    gHideShow = 1.0 - smoothstep(${literal(LOOK.fade[0])}, ${literal(LOOK.fade[1])}, wide);
    vec3 r = abs(fract(vec3(ch.x, ch.x + cx.x, ch.x + cy.x)) - 0.5) * 2.0, h = smoothstep(0.35, 0.9, r);
    gHideRise = (h.yz - h.x) * cell * ${literal(LOOK.ray.high)};
    gHideTone = 1.0 + gHideShow * ${literal(LOOK.ray.tone)} * (h.x - 0.5) * (1.0 - 0.5 * ch.y);
    gHideTone *= 1.0 - 0.14 * gHideShow * step(0.86, fract(ch.y * 14.0 + 0.3 * hideHash(vec2(floor(ch.x), 1.0)))) * h.x;
  } else if (${is('grooves')}) { // a shell with long grooves pressed in it
    float wide = max(abs(cx.x), abs(cy.x)), cell = metre / max(wide, 1e-6);
    gHideShow = 1.0 - smoothstep(${literal(LOOK.fade[0])}, ${literal(LOOK.fade[1])}, wide);
    vec3 r = abs(fract(vec3(ch.x, ch.x + cx.x, ch.x + cy.x)) - 0.5) * 2.0, h = smoothstep(vec3(1.0), vec3(0.72), r);
    gHideRise = (h.yz - h.x) * cell * ${literal(LOOK.groove.high)};
    gHideTone = 1.0 - gHideShow * ${literal(LOOK.groove.tone)} * (1.0 - h.x);
    gHideRough = mix(${literal(LOOK.rough.chitin)}, ${literal(LOOK.rough.polished)}, gHideWet);
  } else if (${is('eye')}) {
    float r = length(ch), pixel = max(fwidth(r), 1e-4), pupil;
    if (vHide.w > ${literal(PUPIL.facets - 0.5)}) {
      float many = 26.0; vec2 q = ch * many; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 g = abs(fract(q) - 0.5);
      float seen = 1.0 - smoothstep(0.3, 0.9, fwidth(q.y));
      gHideTone = vHide.w > ${literal(PUPIL.bead - 0.5)} ? 1.0 : 1.0 - seen * 0.35 * smoothstep(0.3, 0.5, max(g.x, g.y)); gHideRough = vHide.w > ${literal(PUPIL.cornea - 0.5)} ? 0.05 : 0.16;
      // what a wet ball shows of the world round it: the sky from its brow down to a horizon, and more of it at its edge
#ifdef FLAT_SHADED
      vec3 out_ = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
#else
      vec3 out_ = normalize(vNormal);
#endif
      vec3 seenBy = normalize(vViewPosition), back = reflect(-seenBy, out_);
      float above = dot(back, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), rim = 1.0 - abs(dot(seenBy, out_));
      diffuseColor.rgb += ${literal(LOOK.mirrored)} * smoothstep(0.05, 0.5, above) * (0.3 + 0.7 * rim * rim) * vec3(0.86, 0.95, 1.1);
    } else {
      vec2 q = ch;
      if (vHide.w > ${literal(PUPIL.level - 0.5)}) q = vec2(q.x * 0.62, q.y * (1.5 + 0.5 * q.x * q.x)); else if (vHide.w > ${literal(PUPIL.upright - 0.5)}) q = vec2(q.x * 3.4, q.y * 0.6);
      float d = length(q), a = atan(ch.y, ch.x);
      pupil = 1.0 - smoothstep(0.5 - pixel, 0.5 + pixel, d);
      float fibres = hideNoise(vec3(a * 9.0, r * 5.0, 2.0)) * 0.55 + hideNoise(vec3(a * 23.0, r * 9.0, 7.0)) * 0.45;
      diffuseColor.rgb *= 0.55 + 0.9 * fibres;
      diffuseColor.rgb *= mix(1.25, 1.0, smoothstep(0.52, 0.68, d)); // the bright ring about the pupil
      diffuseColor.rgb *= 1.0 - 0.85 * smoothstep(0.74, 0.98, r);   // and the dark one at the rim
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004), pupil);
      gHideRough = ${literal(LOOK.rough.eye)};
    }
  } else if (${is('hair')}) {
    float wide = max(abs(cx.x), abs(cy.x)), cell = metre / max(wide, 1e-6), run = ch.y * 5.0;
    gHideShow = 1.0 - smoothstep(${literal(LOOK.fade[0])}, ${literal(LOOK.fade[1])}, wide);
    float n = hideNoise(vec3(ch.x, run, 5.0)), strand = hideNoise(vec3(ch.x * 0.21, run * 0.4, 9.0));
    gHideRise = vec2(hideNoise(vec3(ch.x + cx.x, run, 5.0)) - n, hideNoise(vec3(ch.x + cy.x, run, 5.0)) - n) * cell * ${literal(LOOK.hair.high)};
    gHideTone = (1.0 + ${literal(LOOK.hair.tone)} * (n - 0.5) * gHideShow) * (1.0 + ${literal(LOOK.hair.tone)} * (strand - 0.5));
    // the band of light a lock has where it lies across the way to the sky
    vec3 along = dFdx(-vViewPosition) * cy.x - dFdy(-vViewPosition) * cx.x, high = normalize(vViewPosition) + normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float lies = dot(along, along) > 1e-16 ? abs(dot(normalize(along), normalize(high))) : 1.0;
    diffuseColor.rgb += ${literal(LOOK.hair.shine)} * (0.4 + 0.6 * gHideWet) * pow(sqrt(max(0.0, 1.0 - lies * lies)), 14.0) * (0.35 + 1.3 * n);
    gHideShow = 1.0;
    gHideRough = mix(0.66, 0.36, gHideWet);
  } else {
    gHideTone = 1.0 + 0.2 * (hideNoise(vec3(ch.x * 1.7, ch.y * 2.0, 5.0)) - 0.5);
    gHideRough = mix(0.6, ${literal(LOOK.rough.horn)}, gHideWet);
  }
  diffuseColor.rgb *= mix(1.0, gHideTone, max(gHideShow, 0.35));
}`;

// How a wing's gaps are left: clear ones in a pass of their own (`motion.sheer`), 'alone' there, by how much light each stops, and 'apart' from the solid body, where
// none of them is drawn; those of small creatures as a scatter of pixels, in one pass with their bodies.
const GAPS = {
  alone: 'diffuseColor.a = stops;',
  apart: 'discard;',
  scattered: 'if (stops < 0.99 && stops < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;',
};
// A thin wing, for a crowd that beats its own (`motion.thin`): its veins, its powder, and the light that comes through it.
const wingGLSL = gaps => `/* glsl */
else if (${is('wing')}) {
    float net = floor(ch.y * 0.5 + 0.01), v = ch.y - 2.0 * net, u = ch.x, wideV = max(abs(cx.y) + abs(cy.y), 1e-5), wideU = max(abs(cx.x) + abs(cy.x), 1e-5);
    float width = ${literal(LOOK.wing.vein)}, vein = 0.0, stops = vHide.w;
    bool powder = net < 0.5;
    float bent = v + 0.05 * sin(u * 5.0) * v;
    if (net < 2.5 || net > 3.5) {
      float many = powder ? 9.0 : net > 3.5 ? 5.0 : 6.0, k = bent * many, line = abs(fract(k + 0.5) - 0.5) / many;
      vein = hideVein(line, width * 0.5, wideV);
      if (!powder && net < 3.5) {
        float row = floor(k), at = 0.38 + 0.34 * hideHash(vec2(row, net)), at2 = 0.7 + 0.2 * hideHash(vec2(row, net + 5.0));
        float cross_ = min(abs(u - at), net > 1.5 ? abs(u - at2) : 9.0);
        vein = max(vein, hideVein(cross_, width * 0.25, wideU));
        vein *= smoothstep(0.98, 0.8, u + (net > 1.5 ? 0.35 * v * v : 0.0)); // they end short of the edge
      }
      if (net > 3.5) vein = 0.0;
    } else {
      // cells between long veins that wander, no two rows of one length and each cross vein leaning its own way: a net that grew, not one that was laid
      vec2 g = vec2(u * 21.0, bent * 6.5 + 0.2 * sin(u * 8.0 + 3.0 * v)); float row = floor(g.y), own = hideHash(vec2(row, 3.0));
      g.x = g.x * (0.65 + 0.8 * own) + 0.4 * sin(u * 31.0 + 9.0 * own) + (own - 0.5) * 1.1 * (fract(g.y) - 0.5) + 7.0 * own;
      vec2 l = 0.5 - abs(fract(g) - 0.5);
      vein = max(0.7 * hideVein(l.x, 0.032, wideU * 21.0), hideVein(l.y, 0.03 + 0.03 * own, wideV * 6.5));
    }
    vein = max(vein, powder ? 0.0 : hideVein(v, width, wideV)); // the stout fore edge
    if (powder) {
      float grain = hideHash(floor(vec2(u * 90.0, v * 70.0)));
      gHideTone = 1.0 + 0.16 * (grain - 0.5) * (1.0 - smoothstep(0.3, 1.0, wideU * 90.0)) - 0.16 * vein;
      gHideRough = 0.94;
    } else if (net > 3.5) {
      // thin skin stretched between wing bones: fine elastin grain and organic tissue variation, warm backlit translucency, solid shadow
      float fibres = hideNoise(vec3(u * 16.0, v * 42.0, 2.0)) * 0.55 + hideNoise(at * 55.0) * 0.45;
      float patch_ = hideNoise(vec3(u * 6.5, v * 9.0, 4.3));
      gHideTone = 1.0 + 0.24 * (fibres - 0.5) + 0.14 * (patch_ - 0.5);
      gHideRough = 0.56;
      gHideThin = clamp(vHide.w, 0.0, 1.0) * (0.78 + 0.35 * patch_);
      stops = 1.0;
    } else {
      float film = 6.2832 * (1.4 * v + 0.8 * u); // faint thin-film tint over a clear membrane; dark smoky chitin veins carry the pattern
      vec3 clearTint = diffuseColor.rgb * 0.09 * (1.0 + 0.34 * vec3(sin(film), sin(film + 2.1), sin(film + 4.2)));
      vec3 veinCol = diffuseColor.rgb * ${literal(LOOK.wing.ink)};
      float solid = smoothstep(0.82, 0.95, stops);
      float ink = smoothstep(0.06, 0.42, vein);
      diffuseColor.rgb = mix(mix(clearTint, veinCol, ink), diffuseColor.rgb, solid);
      gHideTone = 1.0;
      gHideRough = mix(0.58, 0.5, max(ink, solid));
      gHideClear = 1.0 - 0.2 * solid;
      stops = mix(stops, 0.94, ink);
      // seen along itself a clear membrane is a mirror, and gives back the sky and the moon: it is what shows of such a wing by night
      vec3 lies = cross(dFdx(vViewPosition), dFdy(vViewPosition));
      float along_ = 1.0 - abs(dot(normalize(vViewPosition), lies)) / max(length(lies), 1e-9), film_ = ${literal(LOOK.wing.film)} * along_ * along_ * along_ * (1.0 - ink) * (1.0 - solid);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.57, 0.6), film_ / max(stops + film_, 0.01));
      stops += film_ * (1.0 - stops);
    }
    gHideShow = 1.0;
    stops *= mix(1.0, ${literal(LOOK.wing.blur)}, vBlur);
    ${gaps}
  } `;

// The surface turned by its relief: the rise one pixel over either way, against the pixel's own size.
const NORMAL = `/* glsl */
{
  vec2 rise = gHideRise * gHideShow;
  if (dot(rise, rise) > 0.0) {
    vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
    float det = dot(px, r1), built = max(length(dFdx(vBuilt)), length(dFdy(vBuilt))), drawn = max(length(px), length(py));
    rise *= drawn / max(built, 1e-7); // the animal may be drawn at another size than it was built
    rise = clamp(rise, -0.8 * drawn, 0.8 * drawn);
    vec3 bent = abs(det) * normal - sign(det) * (rise.x * r1 + rise.y * r2);
    float l = dot(bent, bent);
    if (l > 1e-20) normal = normalize(mix(normal, bent * inversesqrt(l), 0.92));
  }
}`;

const after = (fragment, include, text) => fragment.replace(`#include <${include}>`, `#include <${include}>\n${text}`);

/**
 * The stages of a bare hide, in the shape `createFigureStages` gives the surface material.
 * @param {{ key: string, uniforms?: object, vertex?: (shader: string) => string, built?: string } | null} [motion] How a crowd's bodies move in
 *   the vertex shader (rendering/bodies/crowd-motion.js); `built`, the attribute that says where a point lay before it was posed.
 */
function hideStages(motion = null) {
  return {
    textured: false,
    uniforms: { ...motion?.uniforms },
    handed: {},
    vertexDeclarations: `\nattribute vec4 aHide; ${motion?.built ? `attribute vec3 ${motion.built}; ` : ''}varying vec4 vHide; varying vec3 vBuilt; flat varying float vHideKind;`,
    vertexAssign: ` vHide = aHide; vBuilt = ${motion?.built ?? 'position'}; vHideKind = floor(aHide.z + 0.5);`,
    declarations: DECLARATIONS + (motion?.thin ? 'varying float vBlur; uniform vec3 uGlow; float gHideThin = 0.0, gHideClear = 0.0;' : ''),
    color: '',
    normal: () => NORMAL,
    emissive: motion?.thin ? '\ntotalEmissiveRadiance += uGlow * diffuseColor.rgb;' : '', // the light of a lamp close by
    vertex: motion?.vertex ?? null,
    finish(fragment) {
      const coloured = after(fragment, 'color_fragment', colorGLSL(!!motion?.thin, motion?.sheer)),
        rough = after(coloured, 'roughnessmap_fragment', 'roughnessFactor = gHideRough;'),
        metal = after(rough, 'metalnessmap_fragment', 'metalnessFactor = gHideMetal;');
      if (!motion?.thin) return metal;
      // Clear insect wings (membrane and fine veins alike) tame both F0 and grazing F90 specular so surviving stipple pixels never blow out to solid white in full sun under TAA.
      const clearSpec = after(
        metal,
        'lights_physical_fragment',
        `if (gHideClear > 0.01) {
          material.specularColor *= mix(1.0, 0.05, gHideClear);
          material.specularColorBlended = mix(material.specularColor, diffuseColor.rgb, metalnessFactor);
          material.specularF90 *= mix(1.0, 0.08, gHideClear);
        }`,
      );
      // Thin skin wings transmit warm light when backlit against the sun and sky.
      return clearSpec.replace(
        '#include <opaque_fragment>',
        `if (gHideThin > 0.01) {
          #if NUM_DIR_LIGHTS > 0
            vec3 toEye = normalize(vViewPosition);
            float against = max(-dot(toEye, directionalLights[0].direction), 0.0);
            float backHit = max(-dot(normal, directionalLights[0].direction), 0.0);
            float thru = (0.36 * backHit + 0.85 * pow(against, 2.2) * (0.35 + 0.65 * backHit)) * gHideThin;
            #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( HAS_SUN_SHADOW )
              if (receiveShadow && backHit > 0.0) thru *= sunShadow();
            #endif
            vec3 warmSkin = mix(diffuseColor.rgb, pow(max(diffuseColor.rgb, vec3(0.005)), vec3(0.68)) * vec3(1.05, 0.48, 0.20), 0.52);
            outgoingLight += warmSkin * directionalLights[0].color * thru;
          #endif
          #if NUM_HEMI_LIGHTS > 0
            outgoingLight += diffuseColor.rgb * vec3(1.25, 0.85, 0.55) * hemisphereLights[0].skyColor * max(-dot(normal, hemisphereLights[0].direction), 0.0) * 0.28 * gHideThin;
          #endif
        }
        #include <opaque_fragment>`,
      );
    },
  };
}

/** The `motion` of a hide whose bodies are poses already baked (`posedSkinGeometry`): its scales lie where the skin was built. */
const POSED_HIDE = {
  key: 'posed',
  built: 'aBuilt',
};

export { POSED_HIDE, hideStages };
