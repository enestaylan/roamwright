/**
 * The hide of a great beast without hair, reptile or mammal, near and far (the `pebbles` of geometry/animals/hide-tags.js), as GLSL for rendering/materials/creature-hide.js.
 * Its relief is of three sizes laid over each other: folds of the skin itself, which run round the neck and round each limb; the net of wrinkles that
 * parts it into uneven plates; and the scales or pores of each plate. Every size fades out by itself as it falls below a pixel, so that a body loses its
 * pores first, then its wrinkles, and last its folds, and never its tone. What stands out is worn pale and dusty, what lies deep is dark.
 *
 * @level matter
 * @module
 */
import { FOLDED } from '../../geometry/animals/hide-tags.js';

const glsl = v => v.toFixed(4);
const LEATHER = {
  fade: [0.3, 0.95], //  cells to a pixel from which a size of the relief fades, and is gone
  fold: { of: 0.075, high: 0.3, dark: 0.4 }, // folds to a scale; how deep one is, of its breadth; how dark
  net: { of: 0.27, high: 0.13, dark: 0.34 }, // wrinkles to a scale
  scale: { high: 0.28, dark: 0.42, tone: 0.26, unlike: 0.2, astray: 0.6 }, // `unlike`: how much greater one is than the next; `astray`: how far their rows wander
  pore: { of: 4.6, high: 0.055, dark: 0.16 },
  worn: 0.3, // how much paler what stands out is
  vein: { of: 6.5, half: 0.045, high: 0.007, dark: 0.2 }, // how many to a metre, half how wide (of the way between two), how far one stands out in metres, how dark
  sheen: 0.17, // the light that dry skin's own dust and down catch at its edge
};

/**
 * The noise a leather hide is drawn from, as GLSL functions; they use `hideNoises`, `hideNearest` and `hideGaps`, which must stand before them. A relief is how much
 * higher the hide stands a pixel over, so each is told of three points at once: p, p + u and p + v, a pixel apart, in the x, y and z of what it gives.
 */
const LEATHER_DECLARATIONS = `/* glsl */
// Every pattern is turned out of the body's own axes, or its rows would lie along them as courses of bricks do.
const mat3 HIDE_ASKEW = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);
// How deep a point lies in the folds of a loose skin: valleys that wander, run together and end. Its height, 0 in the depth to 1.
vec3 hideFolds(vec3 p, vec3 u, vec3 v) {
  p = HIDE_ASKEW * p; u = HIDE_ASKEW * u; v = HIDE_ASKEW * v;
  vec3 bend = hideNoises(p * 0.61 + 17.0, u * 0.61, v * 0.61);
  p += 0.9 * (bend.x - 0.5); u += 0.9 * (bend.y - bend.x); v += 0.9 * (bend.z - bend.x);
  vec3 a = abs(hideNoises(p, u, v) - 0.5) * 2.0, b = abs(hideNoises(p * 2.17 + 9.0, u * 2.17, v * 2.17) - 0.5) * 2.0;
  return 1.0 - 0.68 * exp(-a * 5.5) - 0.32 * exp(-b * 6.0);
}
// The net of wrinkles between uneven plates: how high each point stands on its plate, 0 to 1; of the first point, x: how deep it lies between two; y: whose it is.
vec3 hideNet(vec3 p, vec3 u, vec3 v, out vec2 of) {
  p = HIDE_ASKEW * p; u = HIDE_ASKEW * u; v = HIDE_ASKEW * v;
  vec3 pw = p * 0.8, uw = u * 0.8, vw = v * 0.8;
  mat3 stray = transpose(mat3(hideNoises(pw + 3.0, uw, vw), hideNoises(pw + 31.0, uw, vw), hideNoises(pw + 57.0, uw, vw)));
  p += 0.7 * (stray[0] - 0.5); u += 0.7 * (stray[1] - stray[0]); v += 0.7 * (stray[2] - stray[0]);
  float own; vec3 gap = 1.0 - smoothstep(0.0, 0.3, hideGaps(p, u, v, own));
  // no wrinkle runs all the way round a plate: each fades out somewhere, and a second, finer set crosses the first
  vec3 whole = smoothstep(0.34, 0.66, hideNoises(p * 1.3 + 77.0, u * 1.3, v * 1.3)), line = gap * gap * (0.18 + 0.82 * whole),
    cross_ = abs(hideNoises(p * 2.6 + 11.0, u * 2.6, v * 2.6) - 0.5) * 2.0, small = exp(-cross_ * 7.0) * (1.0 - 0.6 * whole),
    deep = clamp(line + 0.55 * small, 0.0, 1.0);
  of = vec2(sqrt(deep.x), own);
  return 1.0 - 0.8 * deep;
}
// The scales between the wrinkles, no two of a size: a great one here and there with small ones packed round it, each domed and set apart by bare skin.
// Their heights; of the first point, x: how deep in the skin between two, y: whose.
vec3 hideScale(vec3 p, vec3 u, vec3 v, out vec2 of) {
  vec3 a, b; vec2 own; hideNearest(p, 0.48, ${glsl(LEATHER.scale.unlike)}, a, b, own);
  vec3 gap = abs(hideAway(b, u, v) - hideAway(a, u, v) + ${glsl(LEATHER.scale.unlike)} * (own.x * own.x - own.y * own.y)), dome = 1.0 - clamp(gap * 1.5, 0.0, 1.0);
  of = vec2(1.0 - smoothstep(0.0, 0.26, gap.x), own.x);
  return (1.0 - dome * dome) * (0.55 + 0.75 * own.x);
}
// Their size changes over the body by halvings: where it lies between two, great ones give way to small in ragged patches, never one drawn over the other.
vec3 hidePatched(vec3 p, vec3 u, vec3 v, float share, out vec2 of) {
  if (share < 0.01) return hideScale(p + 200.0, u, v, of);
  vec2 small;
  vec3 halved = hideScale(p * 2.0 + 200.0, u * 2.0, v * 2.0, small);
  of = small;
  if (share > 0.99) return halved;
  vec3 great = hideScale(p + 200.0, u, v, of);
  of = mix(of, small, share);
  return mix(great, halved, share);
}
// The veins under a thin skin: stout ones that wander and run together, and finer that leave them. 0 beside one to 1 on its top.
vec3 hideVeins(vec3 p, vec3 u, vec3 v) {
  p = HIDE_ASKEW * p; u = HIDE_ASKEW * u; v = HIDE_ASKEW * v;
  vec3 bend = hideNoises(p * 1.7 + 5.0, u * 1.7, v * 1.7);
  p += 0.55 * (bend.x - 0.5); u += 0.55 * (bend.y - bend.x); v += 0.55 * (bend.z - bend.x);
  vec3 a = abs(hideNoises(p, u, v) - 0.5), b = abs(hideNoises(p * 1.9 + 23.0, u * 1.9, v * 1.9) - 0.5);
  return max(1.0 - smoothstep(0.0, ${glsl(LEATHER.vein.half)}, a), 0.6 - 0.6 * smoothstep(0.0, ${glsl(LEATHER.vein.half)}, b));
}
`;

/** The kind's own branch: what its relief, its tone and its light are at a point of the chart. */
const LEATHER_COLOUR = `/* glsl */{
    float count = max(vHide.x, 1.0), octave = log2(count), size = exp2(floor(octave)),
      up = clamp(vHide.y, 0.0, 1.0), lie = clamp((vHide.z - vHideKind) / ${glsl(FOLDED)}, -1.0, 1.0), fold = abs(lie);
    vec4 cells = size * vec4(${glsl(LEATHER.fold.of)}, ${glsl(LEATHER.net.of)}, 1.0, ${glsl(LEATHER.pore.of)}),
      seen = 1.0 - smoothstep(vec4(${glsl(LEATHER.fade[0])}), vec4(${glsl(LEATHER.fade[1])}), metre * cells);
    // folds and plates lie across the way the skin gives: round a limb that stands, or round a neck that lies along
    vec3 way = lie > 0.0 ? vec3(0.62, 1.55, 0.62) : vec3(0.62, 0.62, 1.55), drawn = mix(vec3(1.0), sqrt(way), min(1.0, 1.4 * fold));
    float tone = 1.0, worn = 0.0;
    gHideShow = 1.0;
    // the folds and the net grow finer by doubling as the scales do; where one size gives way to the next both are drawn, so that no edge is seen
    float next = smoothstep(0.72, 1.0, octave - floor(octave));
    for (int k = 0; k < 2; k++) {
      float part = k == 0 ? 1.0 - next : next;
      if (part < 0.01) continue;
      vec2 cell = cells.xy * (k == 0 ? 1.0 : 2.0), shown = part * (1.0 - smoothstep(vec2(${glsl(LEATHER.fade[0])}), vec2(${glsl(LEATHER.fade[1])}), metre * cell));
      if (shown.x * fold > 0.01) {
        vec3 q = way * cell.x, h = hideFolds(at * q + 60.0, ax * q, ay * q); float by = shown.x * smoothstep(0.0, 0.8, fold);
        gHideRise += (h.yz - h.x) / cell.x * ${glsl(LEATHER.fold.high)} * by;
        tone *= 1.0 - ${glsl(LEATHER.fold.dark)} * (1.0 - h.x) * by; worn += 0.5 * (h.x - 0.6) * by;
      }
      if (shown.y > 0.01) {
        vec2 of; vec3 q = drawn * cell.y, n = hideNet(at * q + 130.0, ax * q, ay * q, of); float by = shown.y * (0.55 + 0.45 * fold);
        gHideRise += (n.yz - n.x) / cell.y * ${glsl(LEATHER.net.high)} * by;
        tone *= 1.0 - ${glsl(LEATHER.net.dark)} * of.x * of.x * by; tone *= 1.0 + 0.14 * (of.y - 0.5) * by; worn += (0.55 - of.x) * by;
      }
    }
    if (seen.z * up > 0.01) {
      vec3 own = HIDE_ASKEW * at, stray = own * size * 0.37;
      own += ${glsl(LEATHER.scale.astray)} / size * (vec3(hideNoise(stray), hideNoise(stray + 19.0), hideNoise(stray + 47.0)) - 0.5);
      float share = smoothstep(0.46, 0.54, octave - floor(octave) + 0.36 * (hideNoise(stray * 0.6 + 83.0) - 0.5));
      vec2 of; vec3 g = hidePatched(own * size, HIDE_ASKEW * ax * size, HIDE_ASKEW * ay * size, share, of); float by = seen.z * up;
      gHideRise += (g.yz - g.x) / count * ${glsl(LEATHER.scale.high)} * by;
      tone *= 1.0 + by * (${glsl(LEATHER.scale.tone)} * (of.y - 0.5) - ${glsl(LEATHER.scale.dark)} * of.x);
    }
    if (seen.w > 0.01) {
      vec3 n = hideNoises(at * cells.w + 90.0, ax * cells.w, ay * cells.w); float pit = smoothstep(0.42, 0.2, n.x);
      gHideRise += (n.yz - n.x) / cells.w * ${glsl(LEATHER.pore.high)} * 5.0 * seen.w;
      tone *= 1.0 + seen.w * (0.12 * (n.x - 0.5) - ${glsl(LEATHER.pore.dark)} * pit);
    }
    float veined = clamp(-vHide.w, 0.0, 1.0) * smoothstep(0.0, 0.25, fold) * (1.0 - smoothstep(0.002, 0.007, metre));
    if (veined > 0.01) { // they run the way the limb or the neck does
      vec3 q = (lie > 0.0 ? vec3(1.25, 0.45, 1.25) : vec3(1.25, 1.25, 0.45)) * ${glsl(LEATHER.vein.of)};
      vec3 v = hideVeins(at * q + 160.0, ax * q, ay * q);
      gHideRise += (v.yz - v.x) * ${glsl(LEATHER.vein.high)} * veined;
      tone *= 1.0 - ${glsl(LEATHER.vein.dark)} * v.x * veined;
    }
    // the tone no distance takes away: broad patches, and streaks and stains in them
    float broad = hideNoise(at * 3.1 + 40.0), stain = hideNoise(at * 11.0 + 71.0);
    tone *= (1.0 + 0.36 * (broad - 0.5)) * (1.0 + 0.26 * (stain - 0.5));
    float dry = 1.0 - gHideWet;
    worn = clamp(worn + 0.7 * (stain - 0.5), 0.0, 1.0) * dry;
    diffuseColor.rgb = mix(diffuseColor.rgb, 1.28 * diffuseColor.rgb + 0.03, ${glsl(LEATHER.worn)} * worn);
    gHideTone = tone;
#ifdef FLAT_SHADED
    vec3 faced = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
#else
    vec3 faced = normalize(vNormal);
#endif
    float edge = 1.0 - abs(dot(normalize(vViewPosition), faced));
    diffuseColor.rgb += ${glsl(LEATHER.sheen)} * dry * edge * edge * edge * (0.35 + 0.65 * broad) * vec3(1.05, 1.0, 0.92);
    gHideRough = mix(0.66 + 0.2 * (1.0 - tone) + 0.14 * worn, gHideRough, max(gHideWet, 0.2));
  }`;

export { LEATHER_COLOUR, LEATHER_DECLARATIONS };
