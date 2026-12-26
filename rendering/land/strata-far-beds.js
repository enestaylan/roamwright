/**
 * Bedded rock beyond the reach of its real geometry. A mesh of two-metre cells cannot carry beds of a metre or two, so from there on
 * the layers are drawn: a one-row texture of the beds is read by the bedding height each vertex carries, and its mipmaps run finer
 * beds together into their mean tone instead of a shimmer.
 *
 * @level matter
 * @module
 */

import { ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from 'three';

/**
 * @param {{ data: Uint8Array, width: number }} column - The layers (`createBedProfile`'s `column()`).
 * @returns {import('three').DataTexture} One row of texels from the lowest bed to the highest, with mipmaps.
 */
export function bedColumnTexture({ data, width }) {
  const texture = new DataTexture(data, width, 1, RGBAFormat, UnsignedByteType);
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** What the drawn beds read and keep: their uniforms, the lean of a ledge, the slope of a rib, and the rock's grain down a face. */
export const FAR_BEDS_HEAD = /* glsl */ `
uniform sampler2D uBeds; uniform vec2 uBedRange, uBedReach; uniform vec3 uScrub; uniform float uScrubline;
float gLean = 0.0, gRib = 0.0; vec3 gStrike = vec3(1.0, 0.0, 0.0);
// the rock's grain drawn out down the face, on its two upright planes, a mipmap coarser than the pixel asks
vec3 rockDown(vec3 p, vec2 side, vec2 shift) {
  vec3 q = p * vec3(0.057, 0.0137, 0.057) + 0.13;
  return texture2D(uRockTex, q.zy + shift, 1.0).rgb * side.x + texture2D(uRockTex, q.xy + shift, 1.0).rgb * side.y;
}`;

/**
 * Reads the beds, and rock drawn out down the face: buttress edges, open joints and the stains that run from them. The beds are
 * read a little up or down by the rock's own grain and fade in and out along the face: ruled evenly across it they look printed.
 * The ribs' slope across the face is the difference of two reads a stride apart: taken from pixel to pixel it lies as dashes.
 */
export const FAR_BEDS_COLOR = /* glsl */ `
    float drawn = smoothstep(uBedReach.x, uBedReach.y, vd);
    vec4 bedHere = vec4(0.5); vec3 along = vec3(0.5), down = vec3(0.5);
    if (drawn > 0.0) {
      bedHere = texture2D(uBeds, vec2((vYY + (f3.r - 0.5) * 1.6 - uBedRange.x) * uBedRange.y, 0.5));
      along = rockTri(vWP, bw, 0.0083, 0.21);
      float outcrop = smoothstep(0.34, 0.62, along.r * 0.7 + f3.b * 0.3), body = drawn * smoothstep(0.15, 0.6, m);
      // shifted here and there along the face, or the grain repeats; never up it, or the ribs would swirl like marble and not stand
      vec2 side = bw.xz / max(bw.x + bw.z, 1e-4), shift = (texture2D(uRockTex, vWP.xz * 0.0031 + 0.4, 3.0).rg - 0.5) * 1.4;
      gStrike = normalize(vec3(wn.z, 0.0, -wn.x) + vec3(1e-4, 0.0, 0.0));
      down = rockDown(vWP, side, shift);
      t = mix(t, clamp(0.5 + (bedHere.r - 0.5) * mix(0.2, 0.7, outcrop) + (along.b - 0.5) * 0.5, 0.0, 1.0), drawn);
      hard = mix(hard, bedHere.g, drawn);
      gLean = (bedHere.b - 0.5) * 2.0 * mix(0.3, 1.0, outcrop) * body;
      gRib = (rockDown(vWP + gStrike * 1.1, side, shift).r - down.r) * 1.8 * body * (1.0 - bw.y);
    }`;

/**
 * Weather on the drawn face: shade under each ledge, damp running down from it, grit and bushes on the benches, and at the foot
 * broken stone banked up against the rock in a ragged line.
 */
export const FAR_BEDS_WEATHER = /* glsl */ `
    float steepness = 1.0 - smoothstep(0.5, 0.8, wn.y);
    rock *= 1.0 - drawn * (0.2 * smoothstep(0.1, -0.7, gLean) * (1.0 - hard));
    rock *= 1.0 - drawn * 0.45 * smoothstep(0.5, 0.72, down.b * 0.75 + along.g * 0.25) * steepness * (1.0 - bedHere.a);
    rock = mix(rock, dust, drawn * (0.6 * bedHere.a * smoothstep(0.35, 0.65, wn.y) + 0.45 * smoothstep(0.15, 0.7, gLean) * (1.0 - 0.6 * bedHere.a)));
    float bushes = smoothstep(0.44, 0.6, f3.g * 0.45 + down.r * 0.3 + along.r * 0.25 + 0.2 * bedHere.a + 0.12 * gLean) * smoothstep(0.38, 0.66, wn.y + 0.18 * gLean)
      * smoothstep(uScrubline, uScrubline - 55.0, vWP.y + (f3.r - 0.5) * 70.0);
    rock = mix(rock, uScrub * (0.6 + 0.8 * f3.r), drawn * bushes * 0.85);
    float banked = 1.0 - smoothstep(0.55, 0.98, m + (down.r - 0.5) * 0.7 + (f3.b - 0.5) * 0.5);
    rock = mix(rock, mix(uDust, uLight, 0.45) * (0.7 + 0.6 * f3.r), drawn * banked * 0.8);`;

/** What holds snow on the drawn face besides its own slope: its ledges, and its gullies, where it lies longest. */
export const FAR_BEDS_SNOW = ' + (0.34 * max(gLean, 0.0) + 0.5 * cav) * drawn';

/**
 * The face leans back at a ledge and stands up at a wall. The lean turns the normal about the contour by the bed's own amount,
 * the ribs turn it along the contour; neither needs a screen derivative, so both stay still under a moving eye.
 */
export const FAR_BEDS_NORMAL = /* glsl */ `
  {
    vec3 upward = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    normal = normalize(normal - (viewMatrix * vec4(gStrike, 0.0)).xyz * gRib * (1.0 - gSnow * 0.7));
    normal = normalize(normal + (upward - normal * dot(normal, upward)) * gLean * 0.55);
  }`;
