/**
 * The shaders of post-processing (post.js): light shafts, ambient occlusion, bloom's blur, the final pass that puts them together with
 * tone mapping and the grade, and the two halves of the upscale. The bloom's blur and the grade are written from the caller's options
 * (post.js), since they bake their figures in.
 *
 * ```js
 * const texts = postShaders({ bloom: { strength: 0.4 }, grade: { saturation: 1.05 } });
 * ```
 *
 * @level part
 * @need the texts of the passes that give glow, soft corners and colour to the picture
 * @module
 */

import { SQUASH, taaFragment } from './taa.js';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';

/** Metres in front of the eye past which nothing is darkened by ambient occlusion. */
const OCCLUSION_REACH = 240;

/** The vertex shader of every full-screen pass: one quad over the whole picture. */
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// Light shafts: open sky round the sun is smeared away from it. The supplied sky mask is 0 for open sky, the cover for cloud, 1 for solid things.
const rayFragment = (steps = 30) => `/* glsl */ uniform sampler2D tMask; uniform vec2 uSun; uniform float uAspect; varying vec2 vUv;
  void main(){ vec2 dv = (uSun - vUv) / ${steps.toFixed(1)}, uv = vUv + dv * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); float acc = 0.0, w = 1.0;
    for (int i = 0; i < ${steps}; i++) { uv += dv; vec2 q = (uv - uSun) * vec2(uAspect, 1.0); acc += clamp(1.0 - texture2D(tMask, clamp(uv, 0.001, 0.999)).x, 0.0, 1.0) * exp(-dot(q, q) * 9.0) * w; w *= ${Math.pow(0.96, 30 / steps).toFixed(4)}; }
    gl_FragColor = vec4(acc / ${steps.toFixed(1)}, 0.0, 0.0, 1.0); }`;
/**
 * The fragment shader of the light shafts, at 30 steps to a pixel: open sky round the sun smeared away from it. The sky mask is 0 for
 * open sky, the cover for cloud and 1 for solid things.
 */
const RAY_FS = `/* glsl */ uniform sampler2D tMask; uniform vec2 uSun; uniform float uAspect; varying vec2 vUv;
  void main(){ vec2 dv = (uSun - vUv) / 30.0, uv = vUv + dv * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); float acc = 0.0, w = 1.0;
    for (int i = 0; i < 30; i++) { uv += dv; vec2 q = (uv - uSun) * vec2(uAspect, 1.0); acc += clamp(1.0 - texture2D(tMask, clamp(uv, 0.001, 0.999)).x, 0.0, 1.0) * exp(-dot(q, q) * 9.0) * w; w *= 0.96; }
    gl_FragColor = vec4(acc / 30.0, 0.0, 0.0, 1.0); }`;

/**
 * The fragment shader of ambient occlusion, from the depth buffer alone: corners, eaves, doorways, folds and the ground under
 * things darken. The depth each was taken at is kept beside it, exact, in green. With `uAO` at 0 (occlusion off, as on phones) it
 * writes the depth alone in one read, which soft particles still need.
 *
 * Each tap gives the sine of the angle at which something rises over the surface (`sinBias` leaves out the facets of round
 * limbs) and counts for more the nearer it is, up to a bound: without the weight folds, chins and feet lose their dark; without
 * the bound one near tap draws a speck. A 4 x 4 pattern turns the taps, 8 of them (4 past 90 m), and {@link AO_BLUR_FS} takes in
 * all 16 of its phases alike, so none of the pattern is left on smooth skin or cloth.
 *
 * @param {boolean} [smallDepth] Whether it reads a depth made small (post-small-depth.js): a pixel's place is then that of the texel
 *   its depth was taken from (`uPick`), and what it counts in pixels are the picture's (`uFullPx`), so it stays as broad on the screen.
 * @returns {string} The shader.
 */
const occlusionShader = (
  smallDepth = false,
) => `/* glsl */ uniform sampler2D tDepth; uniform vec2 uNF, uTan, uPx; ${smallDepth ? 'uniform vec2 uFullPx, uPick; ' : ''}uniform float uAspect, uAO; uniform vec2 uContact; varying vec2 vUv;
  vec3 vp(vec2 uv, vec2 invPx){ uv = (floor(uv * invPx) + 0.5) * uPx;      // every lookup is moved onto the centre of a depth texel, so the position and the depth it is built from always belong together (otherwise thin dark lines cross flat ground, worst on phones)
    float z = uNF.x * uNF.y / ((uNF.y - uNF.x) * texture2D(tDepth, uv).x - uNF.y); return vec3((${smallDepth ? '(floor(uv * invPx) * uPick.x + uPick.y + 0.5) * uFullPx' : 'uv'} * 2.0 - 1.0) * uTan * -z, z); }
  void main(){ vec2 invPx = 1.0 / uPx, uv = (floor(vUv * invPx) + 0.5) * uPx;      // a half-size pixel's centre is the corner of four depth texels: step onto one, or rounding picks a different one from row to row and draws lines
    vec3 P = vp(uv, invPx); float dist = -P.z, ao = 1.0;
    if (uAO > 0.0 && dist < ${glslFloat(OCCLUSION_REACH)}) {
      vec3 px = vp(uv + vec2(uPx.x, 0.0), invPx) - P, mx = P - vp(uv - vec2(uPx.x, 0.0), invPx), py = vp(uv + vec2(0.0, uPx.y), invPx) - P, my = P - vp(uv - vec2(0.0, uPx.y), invPx);
      vec3 N = normalize(cross(abs(px.z) < abs(mx.z) ? px : mx, abs(py.z) < abs(my.z) ? py : my));
      float rad = 0.4 + 0.012 * dist, sr = clamp(rad / dist / (2.0 * uTan.y), 3.0 * ${smallDepth ? 'uFullPx' : 'uPx'}.y, 0.1), bias = 0.015 + 0.003 * dist, occ = 0.0;
      float reach = sr * dist * 2.0 * uTan.y, near = min(rad, reach);      // how far the samples really reach in the world once the screen's cap has bitten (metres), and with it how far off a thing still shades: seen close, an arm a hand before the chest would smear it dark along its outline
      vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
      float b0 = mod(cell.x, 2.0) + 2.0 * mod(cell.y, 2.0);
      float b1 = floor(cell.x * 0.5) + 2.0 * floor(cell.y * 0.5);
      float bayer = mod(b0, 2.0) * 8.0 + floor(b0 * 0.5) * 4.0 + mod(b1, 2.0) * 2.0 + floor(b1 * 0.5);
      float a0 = (bayer + 0.5) * 0.0490874;                                // 2*pi / (8 * 16): 128 evenly spaced angles across each 4x4 block
      float rJit = (mod(cell.x + cell.y * 2.0, 4.0) + 0.5) * 0.25;
      vec2 dir = vec2(cos(a0), sin(a0));
      const mat2 ROT = mat2(0.7071068, 0.7071068, -0.7071068, 0.7071068);
      const mat2 ROT2 = mat2(0.0, 1.0, -1.0, 0.0);
      const float RING[8] = float[8](0.125, 0.75, 0.375, 0.0, 0.625, 0.25, 0.875, 0.5);
      vec2 srAspect = vec2(sr / uAspect, sr);
      const float sinBias = 0.05, invNorm = 1.0 / (1.0 - sinBias);
      // Limit a sample's height above the receiving plane as well as its distance. A rail hanging clear of the
      // plane otherwise leaves a broad stripe behind it. Measure along the normal so a sloping plane stays whole.
      // When the screen cap leaves only a hand's breadth of reach, keep the full corner response.
      // As it opens out, narrow the depth of the disc to a third of its width.
      float planeScale = 1.0 + 2.0 * smoothstep(0.25, 0.42, near);
      if (dist < 90.0) {
        for (int i = 0; i < 8; i++) {
          float rf = sqrt(0.08 + 0.90 * fract(RING[i] + rJit * 0.125));
          vec2 o = dir * (rf * srAspect);
          dir = ROT * dir;
          vec3 d = vp(uv + o, invPx) - P;
          float len = sqrt(dot(d, d) + 1e-6);
          float height = dot(N, d);
          float sinH = (height - bias) / max(len, 0.04);
          float h = clamp((sinH - sinBias) * invNorm, 0.0, 1.0);
          occ += h * rad / (len + 0.12 * rad) * (1.0 - smoothstep(near, near * 2.0, max(len, height * planeScale)));
        }
        occ *= 0.125;
      } else {
        // Past 90 m AO is soft and fading out; stepping every second octant preserves radial and angular coverage at half the depth reads.
        for (int i = 0; i < 8; i += 2) {
          float rf = sqrt(0.08 + 0.90 * fract(RING[i] + rJit * 0.125));
          vec2 o = dir * (rf * srAspect);
          dir = ROT2 * dir;
          vec3 d = vp(uv + o, invPx) - P;
          float len = sqrt(dot(d, d) + 1e-6);
          float height = dot(N, d);
          float sinH = (height - bias) / max(len, 0.04);
          float h = clamp((sinH - sinBias) * invNorm, 0.0, 1.0);
          occ += h * rad / (len + 0.12 * rad) * (1.0 - smoothstep(near, near * 2.0, max(len, height * planeScale)));
        }
        occ *= 0.25;
      }
      ao = mix(clamp(1.0 - uAO * occ * 2.3, 0.0, 1.0), 1.0, max(smoothstep(120.0, ${glslFloat(OCCLUSION_REACH)}, dist), 1.0 - smoothstep(0.04, 0.12, reach)));   // under a hand's breadth it would shade a nose's own curve: a face seen close was smeared dark beside the nose
      // Four nearer samples resolve local contacts that can fall inside the first spiral tap.
      // Rotated with the Bayer cell phase so the bilateral blur smooths them across 64 directions, and horizon-biased against curved skin.
      if (uContact.y > 0.0 && dist > 1.5 && dist < 45.0) {
        float r = uContact.x, screenRadius = min(r / (dist * 2.0 * uTan.y), 0.06);
        float pixels = screenRadius ${smallDepth ? '/ uFullPx' : '* invPx'}.y;
        if (pixels > 1.5) {
          float contact = 0.0, contactScale = min(2.0, planeScale);
          float ca = a0 * 2.0 + 0.392699;
          vec2 direction = vec2(cos(ca), sin(ca));
          const float cSinBias = 0.12, cInvNorm = 1.0 / (1.0 - cSinBias);
          for (int j = 0; j < 4; j++) {
            vec2 dUV = direction * vec2(1.0 / uAspect, 1.0) * screenRadius;
            direction = vec2(-direction.y, direction.x);
            vec3 delta = vp(uv + dUV, invPx) - P;
            float separation = length(delta);
            float height = dot(N, delta);
            float horizon = clamp(((height - r * 0.045) / max(separation, r * 0.12) - cSinBias) * cInvNorm, 0.0, 1.0);
            contact += horizon * (1.0 - smoothstep(r * 0.4, r * 2.0, max(separation, height * contactScale)));
          }
          float scale = smoothstep(1.5, 3.0, pixels) * smoothstep(1.5, 3.0, dist) * (1.0 - smoothstep(32.0, 45.0, dist));
          ao *= 1.0 - clamp(uContact.y * 0.38 * contact * scale, 0.0, 0.55);
        }
      }
    }
    gl_FragColor = vec4(ao, dist, 0.0, 1.0); }`;

/**
 * The fragment shader that smooths {@link occlusionShader}'s picture at its own half size, run along the rows and then up the columns
 * (`uStep`). Its five weights (0.5, 1, 1, 1, 0.5) take in every phase of the 4 x 4 pattern alike. Each neighbour counts by how
 * near it lies to the plane through this pixel, so shade runs on over a curved cheek and stops at its outline, without a halo.
 * The depth in green passes through unsmoothed, for soft particles and the final pass.
 */
const AO_BLUR_FS = `/* glsl */ uniform sampler2D tSrc; uniform vec2 uStep; varying vec2 vUv;
  void main(){
    vec2 c = texture2D(tSrc, vUv).rg;
    float z0 = c.g;
    if (z0 >= ${glslFloat(OCCLUSION_REACH)}) { gl_FragColor = vec4(c, 0.0, 1.0); return; }
    vec2 p1 = texture2D(tSrc, vUv + uStep).rg, m1 = texture2D(tSrc, vUv - uStep).rg;
    vec2 p2 = texture2D(tSrc, vUv + uStep * 2.0).rg, m2 = texture2D(tSrc, vUv - uStep * 2.0).rg;
    float slope = abs(p1.g - z0) < abs(z0 - m1.g) ? (p1.g - z0) : (z0 - m1.g);
    float invSig = 1.0 / (0.014 * z0 + 0.012);
    float aoS = c.r, wS = 1.0;
    float ep1 = (p1.g - (z0 + slope)) * invSig; float wp1 = exp2(-ep1 * ep1 * 1.442695); aoS += p1.r * wp1; wS += wp1;
    float em1 = (m1.g - (z0 - slope)) * invSig; float wm1 = exp2(-em1 * em1 * 1.442695); aoS += m1.r * wm1; wS += wm1;
    float ep2 = (p2.g - (z0 + 2.0 * slope)) * invSig; float wp2 = 0.5 * exp2(-ep2 * ep2 * 1.442695); aoS += p2.r * wp2; wS += wp2;
    float em2 = (m2.g - (z0 - 2.0 * slope)) * invSig; float wm2 = 0.5 * exp2(-em2 * em2 * 1.442695); aoS += m2.r * wm2; wS += wm2;
    gl_FragColor = vec4(aoS / wS, z0, 0.0, 1.0); }`;

// Additive blending can overflow the half-float buffer; one infinite or invalid pixel would be smeared by bloom into a black square,
// so both the bloom's input and the final pass make every pixel finite and cap it.
const SANE =
  'vec3 sane(vec3 sampleColor){ return vec3(sampleColor.r >= 0.0 ? min(sampleColor.r, 48.0) : 0.0, sampleColor.g >= 0.0 ? min(sampleColor.g, 48.0) : 0.0, sampleColor.b >= 0.0 ? min(sampleColor.b, 48.0) : 0.0); }';

/**
 * The fragment shader that adds the wide levels of the bloom together at the second level's size, so that the final pass reads two
 * textures and not all of them.
 */
const BLOOM_COMBINE_FS = `/* glsl */ uniform sampler2D tBloom1, tBloom2, tBloom3, tBloom4; uniform vec3 uBloomW[5]; varying vec2 vUv;
  void main(){
    gl_FragColor = vec4(uBloomW[1] * texture2D(tBloom1, vUv).rgb + uBloomW[2] * texture2D(tBloom2, vUv).rgb
      + uBloomW[3] * texture2D(tBloom3, vUv).rgb + uBloomW[4] * texture2D(tBloom4, vUv).rgb, 1.0); }`;

const bloomCombineFragment = levelCount => {
  if (levelCount === 5) return BLOOM_COMBINE_FS;
  const samplers = Array.from({ length: levelCount - 1 }, (_, i) => `tBloom${i + 1}`).join(', ');
  const terms = Array.from({ length: levelCount - 1 }, (_, i) => `uBloomW[${i + 1}] * texture2D(tBloom${i + 1}, vUv).rgb`).join(' + ');
  return `/* glsl */ uniform sampler2D ${samplers}; uniform vec3 uBloomW[${levelCount}]; varying vec2 vUv;
  void main(){
    gl_FragColor = vec4(${terms}, 1.0); }`;
};

// Bloom: what is brighter than BLOOM.threshold is blurred at five sizes, from half the frame down to a thirty-second, each level blurred
// with a wider Gaussian (the same blur and weights as Three's UnrealBloomPass), the first across and then down, the smaller ones both ways at once; and the
// final pass adds the five.
// The first blur reads the scene itself and keeps only its bright part, so no half-size copy of the bright part is written first.
/**
 * The bloom's defaults: its strength, the radius its five levels are weighted by, the luminance it begins at and the width of
 * its soft knee above that, the most one pixel may add, and each level's blur kernel and weight.
 */
const BLOOM = Object.freeze({
  strength: 0.46,
  radius: 0.5,
  threshold: 1.35,
  knee: 0.2,
  cap: 7.5,
  startDivisor: 2,
  kernels: [3, 5, 7, 9, 11],
  factors: [1.0, 0.8, 0.6, 0.4, 0.2],
});
/** The blur of one bloom level, keeping only what is brighter than the bloom's threshold where it reads the scene. */
const blurFragment = bloom => {
  const BLUR_TAPS = Math.max(...bloom.kernels);
  return `/* glsl */ uniform sampler2D tSrc; uniform vec2 uStep; uniform float uK[${BLUR_TAPS}], uOff[${BLUR_TAPS}]; uniform int uTaps; uniform bool uBright; uniform float uBloomCap;
  varying vec2 vUv; ${SANE}
  vec3 src(vec2 uv){
    if (uBright) {
      vec3 c = sane(texture2D(tSrc, uv).rgb);
      float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float gate = smoothstep(${bloom.threshold.toFixed(3)}, ${(bloom.threshold + bloom.knee).toFixed(3)}, lum);
      // Cap per-pixel bright-pass contribution so lone 1-pixel water glints and specular sparks never bloom or flicker,
      // while multi-pixel flames, bright beams, and sun halos retain full area glare.
      float keep = min(1.0, uBloomCap / max(lum, 1e-4));
      return c * (gate * keep);
    }
    return texture2D(tSrc, uv).rgb; }
  void main(){ float ws = uK[0]; vec3 s = src(vUv) * ws;
    for (int i = 1; i < ${BLUR_TAPS}; i++) { if (i >= uTaps) break; vec2 o = uStep * uOff[i]; s += (src(vUv + o) + src(vUv - o)) * uK[i]; ws += 2.0 * uK[i]; }
    gl_FragColor = vec4(s / ws, 1.0); }`;
};
/** The same blur across and down in one pass, for a picture that is small and holds the bright part alone. */
const spreadFragment = ({ kernels }) => {
  const taps = Math.max(...kernels);
  return `/* glsl */ uniform sampler2D tSrc; uniform vec2 uStep; uniform float uK[${taps}], uOff[${taps}]; uniform int uTaps; varying vec2 vUv;
  void main(){ float ws = 0.0; vec3 s = vec3(0.0);
    for (int j = 1 - uTaps; j < uTaps; j++) for (int i = 1 - uTaps; i < uTaps; i++) {
      ivec2 k = abs(ivec2(i, j)); float w = uK[k.x] * uK[k.y];
      s += w * texture2D(tSrc, vUv + uStep * vec2(sign(ivec2(i, j))) * vec2(uOff[k.x], uOff[k.y])).rgb; ws += w; }
    gl_FragColor = vec4(s / ws, 1.0); }`;
};

/**
 * The grade's defaults, which leave the picture as tone mapping made it: full saturation, no added contrast, no split tone and
 * no vignette. `saturation` (1 as it is, 0 grey) and `vignette` (how much the corners darken) start the grade's uniforms;
 * `contrast` is the share of an S-curve mixed in; the shadows are tinted by `shadowTint` and the lights by `lightTint`, mixed
 * by luminance up to `lightAt`; `open` is how many times over the deepest shade is lifted out of the film's dark foot, less the
 * lighter it is, half as much at a luminance of some 0.03; 0 leaves its text out; the vignette begins `vignetteFrom` of the way out and is stretched by `vignetteStretch`.
 */
const GRADE_LOOK = Object.freeze({
  saturation: 1,
  vignette: 0,
  contrast: 0,
  open: 0,
  shadowTint: [1, 1, 1],
  lightTint: [1, 1, 1],
  lightAt: 0.75,
  vignetteFrom: 0.22,
  vignetteStretch: 2.3,
});
// The grade after tone mapping: saturation, contrast, a split tone of shadows and lights, the vignette. Shared by the final
// pass and the names drawn after it, so both are graded alike.
const OPEN_TO = 0.08; // the luminance at which a quarter of the lift is left
const gradeGlsl = look => `/* glsl */ uniform float uVig, uSat;${look.open ? '\n  uniform float uOpen;' : ''}
  vec3 gradeTail(vec3 sceneColor, vec2 uv){
    float l = dot(sceneColor, vec3(0.2126, 0.7152, 0.0722));
${look.open ? `    float foot = 1.0 + l / ${OPEN_TO}; float lift = 1.0 + uOpen / (foot * foot); sceneColor *= lift; l *= lift;\n` : ''}    sceneColor = mix(vec3(l), sceneColor, uSat);
    sceneColor = mix(sceneColor, sceneColor * sceneColor * (3.0 - 2.0 * sceneColor), ${glslFloat(look.contrast)});
    sceneColor *= mix(${glslVec3(look.shadowTint)}, ${glslVec3(look.lightTint)}, smoothstep(0.0, ${glslFloat(look.lightAt)}, l));
    vec2 q = uv - 0.5; return sceneColor * (1.0 - uVig * smoothstep(${glslFloat(look.vignetteFrom)}, 1.0, dot(q, q) * ${glslFloat(look.vignetteStretch)})); }`;
// A pixel's own noise of half a step of the 8-bit screen, against banding.
const DITHER = '(fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0';

/**
 * Depth of field (dof.js): the circle of confusion at view depth z, in pixels of the full picture, from uDof (focus distance,
 * the circle far behind it and the widest circle, both in pixels, and how far the effect is in); and what the final pass mixes in by it.
 */
const DOF_COC = `/* glsl */ float cocAt(float z){ return min(uDof.y * abs(z - uDof.x) / max(z, 0.05), uDof.z); }`;
const DOF_MIX = `/* glsl */
    if (uDof.w > 0.0) { soft = texture2D(tDof, vUv).rgb; softShare = smoothstep(0.8, 2.5, cocAt(z)) * uDof.w; }`;
// ACES fitted curve by Stephen Hill, from Baking Lab (licenses/baking-lab.txt), as used in Three.js (licenses/three.txt).
const ACES = `/* glsl */ vec3 fit(vec3 exposedColor){
  vec3 numerator = exposedColor * (exposedColor + 0.0245786) - 0.000090537;
  vec3 denominator = exposedColor * (0.983729 * exposedColor + 0.4329510) + 0.238081;
  return numerator / denominator;
}
  vec3 acesCurve(vec3 c){
    const mat3 mi = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
    const mat3 mo = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
    return clamp(mo * fit(mi * c), 0.0, 1.0); }`;
// Light as the screen shows it, encoded for it (sRGB).
const ENCODE = 'c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));';
// With temporal anti-aliasing (taa.js) the final pass writes the running picture (exposed light, squashed) and the present
// pass tone-maps and grades it onto the screen. The running picture's neighbourhood is this frame's scene at the pixel and the eight
// round it, in YCoCg, lit as the pixel itself is: its depth of field, occlusion, shafts and bloom are soft enough to be shared by
// its neighbours, so they make one gain and one lift for all five, which carry the neighbourhood's mean and spread over whole.
// Four neighbours made a box that changed with each step of the lens, so every edge flickered in a still picture.
const STEADY = `/* glsl */
    float ex = uExposure * eyeEx / 0.6;
    if (uFresh > 0.5) { gl_FragColor = vec4(squash(c * ex), depthKept(depth)); return; }
    float gain = shade * (1.0 - softShare) * ex;
    vec3 lift = toYCoCg((soft * softShare * shade + rays + bloom) * ex), y = toYCoCg(min(raw, vec3(48.0))), m1 = y, m2 = y * y;
    ivec2 nbLo = max(fc - 1, ivec2(0)), nbHi = min(fc + 1, lim);
    vec4 beside;
    y = toYCoCg(sane(texelFetch(tScene, ivec2(nbLo.x, fc.y), 0).rgb)); m1 += y; m2 += y * y; beside.x = y.x;
    y = toYCoCg(sane(texelFetch(tScene, ivec2(nbHi.x, fc.y), 0).rgb)); m1 += y; m2 += y * y; beside.y = y.x;
    y = toYCoCg(sane(texelFetch(tScene, ivec2(fc.x, nbLo.y), 0).rgb)); m1 += y; m2 += y * y; beside.z = y.x;
    y = toYCoCg(sane(texelFetch(tScene, ivec2(fc.x, nbHi.y), 0).rgb)); m1 += y; m2 += y * y; beside.w = y.x;
    // (the light of the four corners, squashed, tells how it rises over the pixel)
    vec4 corner;
    y = toYCoCg(sane(texelFetch(tScene, nbLo, 0).rgb)); m1 += y; m2 += y * y; corner.x = y.x;
    y = toYCoCg(sane(texelFetch(tScene, nbHi, 0).rgb)); m1 += y; m2 += y * y; corner.y = y.x;
    y = toYCoCg(sane(texelFetch(tScene, ivec2(nbHi.x, nbLo.y), 0).rgb)); m1 += y; m2 += y * y; corner.z = y.x;
    y = toYCoCg(sane(texelFetch(tScene, ivec2(nbLo.x, nbHi.y), 0).rgb)); m1 += y; m2 += y * y; corner.w = y.x;
    // how much lighter or darker the pixel is than both its sides, along the lines through it: something thinner than a pixel
    vec4 low = vec4(beside.xz, corner.xz) * gain, high = vec4(beside.yw, corner.yw) * gain;
    float own = toYCoCg(min(raw, vec3(48.0))).x * gain;
    low = own / (1.0 + own) - low / (1.0 + low); high = own / (1.0 + own) - high / (1.0 + high);
    low = max(min(low, high), min(-low, -high));
    float ridge = max(max(low.x, low.y), max(low.z, low.w));
    corner /= 1.0 + corner;
    vec2 edge = vec2(corner.y + corner.z - corner.x - corner.w, corner.y + corner.w - corner.x - corner.z);
    vec3 mean = m1 / 9.0, spread = sqrt(max(m2 / 9.0 - mean * mean, 0.0));
    gl_FragColor = vec4(steady(c * ex, mean * gain + lift, spread * gain, depth, edge, gain, ridge), depthKept(depth));`;
const STEADY_FAST = `/* glsl */
    float ex = uExposure * eyeEx / 0.6;
    if (uFresh > 0.5) { gl_FragColor = vec4(squash(c * ex), 1.0); return; }
    float gain = shade * (1.0 - softShare) * ex;
    vec3 lift = toYCoCg((soft * softShare * shade + rays + bloom) * ex), y = toYCoCg(min(raw, vec3(48.0))), m1 = y, m2 = y * y;
    ivec2 nbLo = max(fc - 1, ivec2(0)), nbHi = min(fc + 1, lim);
    y = toYCoCg(sane(texelFetch(tScene, ivec2(nbLo.x, fc.y), 0).rgb)); m1 += y; m2 += y * y;
    y = toYCoCg(sane(texelFetch(tScene, ivec2(nbHi.x, fc.y), 0).rgb)); m1 += y; m2 += y * y;
    y = toYCoCg(sane(texelFetch(tScene, ivec2(fc.x, nbLo.y), 0).rgb)); m1 += y; m2 += y * y;
    y = toYCoCg(sane(texelFetch(tScene, ivec2(fc.x, nbHi.y), 0).rgb)); m1 += y; m2 += y * y;
    vec3 mean = m1 * 0.2, spread = sqrt(max(m2 * 0.2 - mean * mean, 0.0));
    gl_FragColor = vec4(steady(c * ex, mean * gain + lift, spread * gain, depth, vec2(0.0), gain, 0.0), 1.0);`;
const finalFragment = (
  gradeText,
  taaText,
  fastTaa = false,
) => `/* glsl */ uniform sampler2D tScene, tDepth, tAO, tRay, tBloom0, tBloomWide; uniform vec3 uBloomW0; uniform vec2 uSun, uNF, uTan, uPx, uHp; uniform float uRay, uAspect, uAO, uExposure, uTime; uniform vec3 uRayCol; uniform sampler2D tEye, tDof; uniform vec3 uEye; uniform vec4 uDof; varying vec2 vUv;
  float eyeEx = 1.0;
  ${SANE}
  ${gradeText}
#ifdef TAA
  ${taaText}
#endif
  ${DOF_COC}
  ${ACES}
  vec3 exposed(vec3 c){ return c * uExposure * eyeEx / 0.6; }
  vec3 aces(vec3 c){ return acesCurve(exposed(c)); }
  void main(){
    // the eye: a part of how far the metered brightness lies from what the hour leads one to expect (uEye: expected log2 brightness,
    // the part, and how far either way at most, in stops), so a dark room opens it and a bright sky closes it
    eyeEx = exp2(clamp(uEye.y * (uEye.x - texture2D(tEye, vec2(0.5)).r), -uEye.z, uEye.z));
    ivec2 fc = ivec2(gl_FragCoord.xy), lim = textureSize(tScene, 0) - 1;
    vec3 c = texelFetch(tScene, fc, 0).rgb; if (!(c.r >= 0.0)) c.r = 0.0; if (!(c.g >= 0.0)) c.g = 0.0; if (!(c.b >= 0.0)) c.b = 0.0;
    vec3 raw = c, soft = vec3(0.0), rays = vec3(0.0); float softShare = 0.0, shade = 1.0;   // the scene's light; depth of field, occlusion, the shafts
    float depth = texelFetch(tDepth, fc, 0).x, z = -uNF.x * uNF.y / ((uNF.y - uNF.x) * depth - uNF.y);
${DOF_MIX}
    c = mix(c, soft, softShare);
    if (uAO > 0.0) {
      // Four depth-weighted taps across the bracketing half-size texels smooth occlusion cleanly along edges.
      if (z < ${glslFloat(OCCLUSION_REACH)}) {
        vec2 p = vUv / uHp - 0.5, g = floor(p), f = p - g; float aoS = 0.0, wS = 0.0;
        for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
          vec2 sm = texture2D(tAO, (g + vec2(float(i), float(j)) + 0.5) * uHp).rg;
          float wx = i == 0 ? 1.0 - f.x : f.x, wy = j == 0 ? 1.0 - f.y : f.y;
          float rel = abs(sm.g - z) / z;
          float w = wx * wy / (0.01 + rel * rel * 120.0) + 1e-5;
          aoS += sm.r * w; wS += w;
        }
        shade = 0.3 + 0.7 * mix(aoS / wS, 1.0, smoothstep(1.5, 5.0, max(c.r, max(c.g, c.b))));
        c *= shade;
      }
    }
    if (uRay > 0.002) {                                  // the shafts were smeared at half size (they are soft); here they are only added
      vec2 q0 = (vUv - uSun) * vec2(uAspect, 1.0);
      float sh = texture2D(tRay, vUv).r * uRay * 2.2 * exp(-dot(q0, q0) * 1.2);
      rays = uRayCol * (0.6 * (1.0 - exp(-sh * 1.2)));     // soft-capped, so facing a low sun gives a glow with shafts in it, not a white-out
    }
    c = min(c + rays, vec3(48.0));
    vec3 bloom = uBloomW0 * texture2D(tBloom0, vUv).rgb + texture2D(tBloomWide, vUv).rgb;
    c += bloom;
#ifdef TAA
${fastTaa ? STEADY_FAST : STEADY}
#else
    c = gradeTail(aces(c), vUv);
    ${ENCODE}
    gl_FragColor = vec4(c + ${DITHER}, 1.0);
    gl_FragDepth = depth;                                // the screen keeps the scene's depth, for the names drawn after (drawnAtFullSize)
#endif
  }`;
// Edge adaptation and sharpening follow AMD FidelityFX Super Resolution 1 (licenses/fidelityfx-fsr.txt).
// A sharpening held within its neighbours (as FSR 1's RCAS): e is pushed away from the four round it (b above, d left, f right, h below)
// by up to sharp (0 to 1), only as far as keeps it inside their range, so edges come back crisp without halos.
const SHARPEN = `/* glsl */ vec3 sharpen(vec3 upperColor, vec3 leftColor, vec3 centerColor, vec3 rightColor, vec3 lowerColor, float sharp){
    vec3 neighbourMin = min(min(upperColor, leftColor), min(rightColor, lowerColor)), neighbourMax = max(max(upperColor, leftColor), max(rightColor, lowerColor));
    vec3 lobes = max(-min(neighbourMin, centerColor) / (4.0 * neighbourMax + 1e-5), (1.0 - max(neighbourMax, centerColor)) / (4.0 * neighbourMin - 4.0 - 1e-5));
    float lobe = max(-0.1875, min(max(lobes.r, max(lobes.g, lobes.b)), 0.0)) * sharp;
    return (lobe * (upperColor + leftColor + rightColor + lowerColor) + centerColor) / (4.0 * lobe + 1.0); }`;
// The present pass, with temporal anti-aliasing: the running picture sharpened a little (a running picture is a little softer than one
// frame; where the upscale follows, its own sharpening does this), tone-mapped, graded and encoded for the screen, with its noise and
// the depth.
const presentFragment =
  gradeText => `/* glsl */ uniform sampler2D tSrc, tDepth; uniform vec2 uPx; uniform float uSharp, uTime; varying vec2 vUv;
  ${gradeText}
  ${SHARPEN}
  ${ACES}
  ${SQUASH}
  void main(){
    ivec2 fc = ivec2(gl_FragCoord.xy), lim = textureSize(tSrc, 0) - 1;
    vec3 c = texelFetch(tSrc, fc, 0).rgb;
    if (uSharp > 0.0) c = sharpen(
      texelFetch(tSrc, ivec2(fc.x, min(fc.y + 1, lim.y)), 0).rgb,
      texelFetch(tSrc, ivec2(max(fc.x - 1, 0), fc.y), 0).rgb,
      c,
      texelFetch(tSrc, ivec2(min(fc.x + 1, lim.x), fc.y), 0).rgb,
      texelFetch(tSrc, ivec2(fc.x, max(fc.y - 1, 0)), 0).rgb,
      uSharp
    );
    c = gradeTail(acesCurve(unsquash(c)), vUv);
    ${ENCODE}
    gl_FragColor = vec4(c + ${DITHER}, 1.0);
    gl_FragDepth = texelFetch(tDepth, fc, 0).x; }`;

// The single-pass upscale with temporal anti-aliasing (`fastUpscale`): reads the filtered running picture directly,
// sharpens it within its four screen-pixel neighbours, tone-maps, grades and encodes onto the screen with its depth,
// skipping both intermediate upscale targets and the edge-adaptive pass.
const presentUpscaleFragment =
  gradeText => `/* glsl */ uniform sampler2D tSrc, tDepth; uniform vec2 uPx; uniform float uSharp, uTime; varying vec2 vUv;
  ${gradeText}
  ${SHARPEN}
  ${ACES}
  ${SQUASH}
  void main(){
    vec3 c = texture2D(tSrc, vUv).rgb;
    if (uSharp > 0.0) c = sharpen(
      texture2D(tSrc, vUv + vec2(0.0, uPx.y)).rgb,
      texture2D(tSrc, vUv - vec2(uPx.x, 0.0)).rgb,
      c,
      texture2D(tSrc, vUv + vec2(uPx.x, 0.0)).rgb,
      texture2D(tSrc, vUv - vec2(0.0, uPx.y)).rgb,
      uSharp
    );
    c = gradeTail(acesCurve(unsquash(c)), vUv);
    ${ENCODE}
    gl_FragColor = vec4(c + ${DITHER}, 1.0);
    gl_FragDepth = texture2D(tDepth, vUv).x; }`;

/**
 * The upscale's first half, edge-adaptive (as FSR 1's EASU): twelve texels round the sample, weighted by a windowed Lanczos-2 that is
 * stretched along the edge the four nearest texels show and narrowed across it, then held within those four, so it neither blurs nor rings.
 * Works on the graded picture, where steps of light are as the eye sees them.
 */
const EASU_FS = `/* glsl */ uniform sampler2D tSrc; uniform vec2 uSrcSize; varying vec2 vUv;
  vec3 tap(vec2 p){ return texture2D(tSrc, (p + 0.5) / uSrcSize).rgb; }
  float luma(vec3 color){ return color.g + 0.5 * (color.r + color.b); }
  // the edge at one of the four central texels, from its four neighbours, weighted by the sample's nearness to it: its direction, and how
  // much it is an edge (a step on one side only) rather than a thin line or noise (steps both ways)
  void edge(inout vec2 dir, inout float len, float w, float up, float left, float mid, float right, float down){
    float dx = right - left, dy = down - up;
    float lx = clamp(abs(dx) / max(max(abs(right - mid), abs(mid - left)), 1e-5), 0.0, 1.0);
    float ly = clamp(abs(dy) / max(max(abs(down - mid), abs(mid - up)), 1e-5), 0.0, 1.0);
    dir += vec2(dx, dy) * w; len += (lx * lx + ly * ly) * w; }
  // one texel's share: off is from the sample to the texel, turned onto the edge and scaled by len2; lob is the negative lobe's depth
  void take(inout vec3 sum, inout float wsum, vec3 c, vec2 off, vec2 dir, vec2 len2, float lob, float clp){
    vec2 v = vec2(dot(off, dir), dot(off, vec2(-dir.y, dir.x))) * len2;
    float d2 = min(dot(v, v), clp), wb = 0.4 * d2 - 1.0, wa = lob * d2 - 1.0;
    wb = 1.5625 * wb * wb - 0.5625; float w = wb * wa * wa;
    sum += c * w; wsum += w; }
  void main(){
    vec2 pp = vUv * uSrcSize - 0.5, p = floor(pp), f = pp - p;
    //      b c
    //    e F g h        F is the texel at or before the sample, k the one after it both ways
    //    i j k l
    //      n o
    vec3 b = tap(p + vec2(0.0, -1.0)), c = tap(p + vec2(1.0, -1.0)), e = tap(p + vec2(-1.0, 0.0)), F = tap(p), g = tap(p + vec2(1.0, 0.0)),
      h = tap(p + vec2(2.0, 0.0)), i = tap(p + vec2(-1.0, 1.0)), j = tap(p + vec2(0.0, 1.0)), k = tap(p + vec2(1.0, 1.0)),
      l = tap(p + vec2(2.0, 1.0)), n = tap(p + vec2(0.0, 2.0)), o = tap(p + vec2(1.0, 2.0));
    float lb = luma(b), lc = luma(c), le = luma(e), lF = luma(F), lg = luma(g), lh = luma(h), li = luma(i), lj = luma(j), lk = luma(k),
      ll = luma(l), ln = luma(n), lo = luma(o);
    vec2 dir = vec2(0.0); float len = 0.0;
    edge(dir, len, (1.0 - f.x) * (1.0 - f.y), lb, le, lF, lg, lj);
    edge(dir, len, f.x * (1.0 - f.y), lc, lF, lg, lh, lk);
    edge(dir, len, (1.0 - f.x) * f.y, lF, li, lj, lk, ln);
    edge(dir, len, f.x * f.y, lg, lj, lk, ll, lo);
    float d2 = dot(dir, dir);
    dir = d2 < 1.0 / 32768.0 ? vec2(1.0, 0.0) : dir * inversesqrt(d2);
    len *= 0.5; len *= len;
    float stretch = 1.0 / max(abs(dir.x), abs(dir.y));     // 1 along an axis, the square root of 2 on a diagonal
    vec2 len2 = vec2(1.0 + (stretch - 1.0) * len, 1.0 - 0.5 * len);
    float lob = 0.5 - 0.29 * len, clp = 1.0 / lob;
    vec3 sum = vec3(0.0); float ws = 0.0;
    take(sum, ws, b, vec2(0.0, -1.0) - f, dir, len2, lob, clp); take(sum, ws, c, vec2(1.0, -1.0) - f, dir, len2, lob, clp);
    take(sum, ws, e, vec2(-1.0, 0.0) - f, dir, len2, lob, clp); take(sum, ws, F, -f, dir, len2, lob, clp);
    take(sum, ws, g, vec2(1.0, 0.0) - f, dir, len2, lob, clp); take(sum, ws, h, vec2(2.0, 0.0) - f, dir, len2, lob, clp);
    take(sum, ws, i, vec2(-1.0, 1.0) - f, dir, len2, lob, clp); take(sum, ws, j, vec2(0.0, 1.0) - f, dir, len2, lob, clp);
    take(sum, ws, k, vec2(1.0, 1.0) - f, dir, len2, lob, clp); take(sum, ws, l, vec2(2.0, 1.0) - f, dir, len2, lob, clp);
    take(sum, ws, n, vec2(0.0, 2.0) - f, dir, len2, lob, clp); take(sum, ws, o, vec2(1.0, 2.0) - f, dir, len2, lob, clp);
    gl_FragColor = vec4(clamp(sum / ws, min(min(F, g), min(j, k)), max(max(F, g), max(j, k))), 1.0); }`;

/** The fragment shader of the upscale's second half: the screen's picture sharpened, with its fine noise, and the depth written. */
const RCAS_FS = `/* glsl */ uniform sampler2D tSrc, tDepth; uniform vec2 uPx; uniform float uSharp, uTime; varying vec2 vUv; ${SHARPEN}
  vec3 at(float x, float y){ return texture2D(tSrc, (gl_FragCoord.xy + vec2(x, y)) * uPx).rgb; }
  void main(){
    vec3 c = sharpen(at(0.0, 1.0), at(-1.0, 0.0), at(0.0, 0.0), at(1.0, 0.0), at(0.0, -1.0), uSharp);
    gl_FragColor = vec4(c + ${DITHER}, 1.0);
    gl_FragDepth = texture2D(tDepth, vUv).x; }`;

/**
 * The texts of the passes whose figures are the caller's: the bloom's blur, the grade, and the final and present passes that
 * carry the grade.
 *
 * @param {object} [options]
 * @param {Partial<typeof BLOOM>} [options.bloom] Replaces any of {@link BLOOM}'s figures.
 * @param {Partial<typeof GRADE_LOOK>} [options.grade] Replaces any of {@link GRADE_LOOK}'s figures.
 * @param {object} [options.taa] Changes to temporal smoothing's figures (`TAA_DEFAULTS`).
 * @param {number} [options.raySteps=30] Steps of the light shafts to a pixel: fewer cost less and show bands.
 * @returns {object} The shader texts and `bloom`, the figures they were written with.
 */
function postShaders({ bloom = {}, grade = {}, taa = {}, raySteps = 30 } = {}) {
  const bloomFigures = { ...BLOOM, ...bloom },
    look = { ...GRADE_LOOK, ...grade },
    gradeText = gradeGlsl(look),
    taaText = taaFragment(taa);
  return {
    bloom: bloomFigures,
    look,
    BLUR_FS: blurFragment(bloomFigures),
    SPREAD_FS: spreadFragment(bloomFigures),
    BLOOM_COMBINE_FS: bloomCombineFragment(bloomFigures.kernels.length),
    GRADE: gradeText,
    RAY_FS: raySteps === 30 ? RAY_FS : rayFragment(raySteps),
    FINAL_FS: finalFragment(gradeText, taaText, !!taa.fast),
    PRESENT_FS: presentFragment(gradeText),
    PRESENT_UPSCALE_FS: presentUpscaleFragment(gradeText),
  };
}

export {
  AO_BLUR_FS,
  BLOOM,
  BLOOM_COMBINE_FS,
  DOF_COC,
  EASU_FS,
  OCCLUSION_REACH,
  GRADE_LOOK,
  occlusionShader,
  QUAD_VS,
  RAY_FS,
  RCAS_FS,
  postShaders,
};
