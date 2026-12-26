/**
 * The look of bedded rock: beds of different stone, dust, crust, lichen and snow.
 *
 * ```js
 * const palette = {
 *     ...{ dark: [0.12, 0.08, 0.06], light: [0.42, 0.32, 0.22], iron: [0.3, 0.12, 0.06], shale: [0.1, 0.09, 0.09] },
 *     ...{ dust: [0.45, 0.36, 0.25], lichen: [0.2, 0.2, 0.12], crust: [0.5, 0.45, 0.38], snow: [0.85, 0.88, 0.92] },
 *   },
 *   { material, depth } = createStrataMaterial({ texture: rock, palette });
 * ```
 *
 * @level matter
 * @need a cliff of bedded rock, with dust, lichen and snow on it
 * @module
 */

import { Color, MeshDepthMaterial, MeshStandardMaterial, Vector2, Vector3 } from 'three';

import { patchMatteSurfaceLight } from '../materials/surface-light.js';
import { FAR_BEDS_COLOR, FAR_BEDS_HEAD, FAR_BEDS_NORMAL, FAR_BEDS_SNOW, FAR_BEDS_WEATHER, bedColumnTexture } from './strata-far-beds.js';
import { terrainReliefGLSL } from './terrain-rock.js';

const CLIFF_FRAG_HEAD = `/* glsl */
uniform vec3 uDark, uLight, uIron, uShale, uDust, uLichen, uCrust, uSnow;
uniform sampler2D uRockTex; uniform float uSnowline;
varying vec3 vWP, vWN; varying vec4 vRock; varying float vYY; float gH = 0.5; float gSnow = 0.0;
vec3 rockTri(vec3 p, vec3 bw, float s, float o) { return texture2D(uRockTex, p.zy * s + o).rgb * bw.x + texture2D(uRockTex, p.xz * s + o).rgb * bw.y + texture2D(uRockTex, p.xy * s + o).rgb * bw.z; }`;
// `farBeds`, `farWeather` and `farSnow` are GLSL set into the block; all are empty for a rock without a bed column.
const cliffFragment = (farBeds = '', farWeather = '', farSnow = '') => /* glsl */ `
#include <color_fragment>
  {
    vec3 wn = normalize(vWN), bw = abs(wn); bw *= bw; bw *= bw; bw /= bw.x + bw.y + bw.z;
    float vd = length(vViewPosition), nearK = 1.0 - smoothstep(10.0, 55.0, vd), midK = 1.0 - smoothstep(60.0, 320.0, vd);
    float px = length(fwidth(vWP));                                                                          // metres to a pixel
    // each scale's relief is let go before its grain is finer than a pixel, or its slope taken pixel to pixel lies as a stipple
    float k1 = 1.0 - smoothstep(0.003, 0.009, px), k2 = 1.0 - smoothstep(0.017, 0.05, px), k3 = 1.0 - smoothstep(0.1, 0.3, px);
    vec3 f3 = rockTri(vWP, bw, 0.041, 0.57), f2 = vec3(0.5, 0.0, f3.b), f1 = vec3(0.5, 0.0, 0.5);       // the finer scales only where they show
    if (midK > 0.0) f2 = mix(f2, rockTri(vWP, bw, 0.23, 0.31), midK);
    if (nearK > 0.0) f1 = rockTri(vWP, bw, 1.37, 0.0);
    float t = vRock.x, hard = vRock.y, cav = vRock.z, m = vRock.w;
    ${farBeds}
    vec3 rock = mix(uDark, uLight, t);                                     // grey-brown to pale buff, bed by bed
    rock = mix(rock, uIron, smoothstep(0.8, 0.93, t) * 0.75);                               // a few beds stained with iron
    rock = mix(rock, uShale, smoothstep(0.16, 0.04, t) * 0.7);                              // and a few dark ones
    // Soft beds split into thin laminae, no two of one thickness, their partings open in patches: ruled over a whole face they are corduroy
    float lay = vYY * 1.7 + f2.r * 0.8 + f3.b * 1.6;
    lay += 0.55 * sin(lay * 0.83 + 1.0) + 0.2 * sin(lay * 2.1 + 2.0);
    float lamina = floor(lay), parting = lay - lamina, thin = 0.03 + 3.0 * fwidth(vYY);
    rock *= 1.0 - (1.0 - hard) * midK * (1.0 - smoothstep(0.08, 0.2, fwidth(vYY))) * smoothstep(0.3, 0.6, f3.r)
      * (0.14 * fract(sin(lamina * 127.1) * 43758.5453) + 0.3 * smoothstep(0.4, 0.62, f2.b) * (1.0 - smoothstep(thin, thin * 2.0, min(parting, 1.0 - parting))));
    float gl = max(dot(vColor.rgb, vec3(0.3, 0.55, 0.15)), 0.02);
    rock *= mix(vec3(1.0), clamp(vColor.rgb / gl, 0.7, 1.4), 0.35);                                          // the hue of the ground round it
    rock *= (0.68 + 0.64 * mix(0.5, f1.r, nearK)) * (0.78 + 0.44 * f2.r) * (0.82 + 0.36 * f3.r);
    rock *= 1.0 - 0.16 * f2.g * nearK - 0.16 * f1.g * nearK;                                                // cracks, seen from near
    // Weathering follows the rock grain in fixed world space, including on a curving face.
    float streak = mix(f3.b, f2.b, 0.35);
    float top = smoothstep(0.52, 0.86, wn.y);
    rock *= mix(0.8 + 0.4 * smoothstep(0.3, 0.7, streak), 1.0, smoothstep(0.25, 0.55, wn.y));
    rock *= 1.0 - 0.55 * cav;
    vec3 dust = mix(uDust, vColor.rgb, 0.3) * (0.75 + 0.5 * f2.r);
    rock = mix(rock, dust, top * (0.35 + 0.35 * f3.g) * (1.0 - 0.4 * hard));                                // dust and grit on the ledges
    float lich = smoothstep(0.58, 0.78, f3.b * 0.55 + f2.b * 0.45 + 0.1 * top) * (0.35 + 0.65 * top);
    rock = mix(rock, uLichen * (0.6 + 0.8 * f1.r), lich * 0.42);                             // grey-green lichen, thickest on the tops
    rock = mix(rock, uCrust * (0.7 + 0.5 * f1.r), smoothstep(0.83, 0.92, f2.b) * smoothstep(0.4, 0.7, f3.b) * 0.5 * nearK);   // and a few orange crusts
    ${farWeather}
    float foot = 1.0 - smoothstep(0.12, 0.5, m);
    rock = mix(rock, vColor.rgb * (0.85 + 0.45 * f2.r) * 1.35, foot * 0.8);                                   // where it rises out of the ground
    float snowline = uSnowline + (f3.g - 0.5) * 60.0;
    gSnow = smoothstep(snowline, snowline + 30.0, vWP.y) * smoothstep(0.66, 0.86, wn.y + (f2.r - 0.5) * 0.25${farSnow}) * 0.9;
    rock = mix(rock, uSnow * (0.92 + 0.1 * f1.r), gSnow);                                   // snow lies on the high ledges
    rock *= rockShade(vWP.xz);   // the clouds' shadows, as on the ground below
    diffuseColor.rgb = rock;
    gH = ((f1.r - 0.5) - f1.g * 1.2) * 0.35 * nearK * k1 + ((f2.r - 0.5) - f2.g * nearK) * 0.9 * midK * k2 + (f3.r - 0.5) * 0.6 * k3 - cav * 0.8;
    gH *= 1.0 - gSnow * 0.8;
  }`;
const CLIFF_BUMP = `/* glsl */
#include <normal_fragment_maps>
  normal = terrainReliefNormal(vViewPosition, normal, gH, 2.2, vec2(40.0, 260.0));`;
// Positions and normals are expressed in the same terrain frame as the sample coordinates.
const STATIC_VERTEX = `attribute vec4 aRock; attribute float aYY;
vec3 cP, cN; float cHide;
void cliffMorph() { cP = position; cN = normal; cHide = 0.0; }`;
const FULL_LIGHT = 'float rockShade(vec2 xz) { return 1.0; }';

/**
 * Builds the layered cliff material: rock strata, iron and shale bands, dust, lichen, crust and snow above `snowline`, shaded
 * by `shading` (GLSL defining `rockShade`) over the vertex frame `vertex` sets up, with a depth material that shares it.
 *
 * @param {object} options
 * @param {import('three').Texture} options.texture Rock detail texture.
 * @param {Record<string, number[]>} options.palette Colours of the strata (`dark`, `light`, `iron`, `shale`, `dust`, `lichen`, `crust`, `snow`).
 * @param {number} [options.snowline=1e7] Height above which snow lies.
 * @param {object} [options.beds] The rock's layers for faces beyond the reach of their real geometry: beds, benches, damp streaks
 *   and scrub drawn by the bedding height (`aYY`). Without it a face far off keeps the tone its vertices carry.
 * @param {{ data: Uint8Array, width: number, range: [number, number] }} options.beds.column The layers (`createBedProfile`'s `column()`).
 * @param {[number, number]} [options.beds.reach=[60, 170]] Metres from the eye over which the drawn beds take over.
 * @param {number[]} [options.beds.scrub] Colour of the bushes and grass on the ledges; none grow without it.
 * @param {number} [options.beds.scrubline=0] Height above which none grow.
 * @param {string} [options.shading] GLSL defining `float rockShade(vec2 xz)`; full light by default.
 * @param {string} [options.vertex] GLSL setting `cP`, `cN` and `cHide` in `cliffMorph()`; the static frame by default.
 * @param {object} [options.uniforms={}] Extra uniforms the shading and vertex GLSL read.
 * @param {{ enabled?: boolean | (() => boolean), uniforms: object, dropPointShadows?: boolean } | null} [options.matteLight=null]
 *   Opt-in matte diffuse lighting (`patchMatteSurfaceLight`), for devices that trade the specular path for frames.
 * @returns {{ material: import('three').MeshStandardMaterial, depth: import('three').MeshDepthMaterial }}
 */
export function createStrataMaterial({
  texture,
  palette,
  snowline = 1e7,
  shading = FULL_LIGHT,
  vertex = STATIC_VERTEX,
  uniforms = {},
  matteLight = null,
  beds = null,
}) {
  const head = vertex + '\nvarying vec3 vWP, vWN; varying vec4 vRock; varying float vYY;';
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.93 });
  const useMatte = !!(matteLight && (typeof matteLight.enabled === 'function' ? matteLight.enabled() : matteLight.enabled !== false));
  const colors = {};
  for (const key of ['dark', 'light', 'iron', 'shale', 'dust', 'lichen', 'crust', 'snow']) {
    const rgb = palette[key];
    if (!rgb || rgb.length !== 3 || !rgb.every(Number.isFinite)) throw new TypeError('Expected a linear RGB triple for ' + key);
    colors['u' + key[0].toUpperCase() + key.slice(1)] = { value: new Color(...rgb) };
  }
  const { column, reach = [60, 170], scrub = null, scrubline = 0 } = beds ?? {};
  const bedUniforms = beds && {
    uBeds: { value: bedColumnTexture(column) },
    uBedRange: { value: new Vector2(column.range[0], 1 / (column.range[1] - column.range[0])) },
    uBedReach: { value: new Vector2(...reach) },
    uScrub: { value: new Vector3(...(scrub ?? [0, 0, 0])) },
    uScrubline: { value: scrub ? scrubline : -1e7 },
  };
  const fragmentHead = CLIFF_FRAG_HEAD + '\n' + terrainReliefGLSL + (beds ? '\n' + FAR_BEDS_HEAD : ''),
    fragmentColor = beds ? cliffFragment(FAR_BEDS_COLOR, FAR_BEDS_WEATHER, FAR_BEDS_SNOW) : cliffFragment(),
    fragmentNormal = CLIFF_BUMP + (beds ? '\n' + FAR_BEDS_NORMAL : '');
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms, colors, bedUniforms, { uRockTex: { value: texture }, uSnowline: { value: snowline } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + head)
      .replace('#include <beginnormal_vertex>', 'cliffMorph(); vec3 objectNormal = cN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = cP; vWP = cP; vWN = cN; vRock = aRock; vYY = aYY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (cHide > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + shading + '\n' + fragmentHead)
      .replace('#include <color_fragment>', fragmentColor)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, gSnow);')
      .replace('#include <normal_fragment_maps>', fragmentNormal);
    if (useMatte) {
      patchMatteSurfaceLight(shader, matteLight.uniforms, {
        dropPointShadows: matteLight.dropPointShadows ?? true,
        oneTapShadow: !!matteLight.oneTapShadow,
      });
    }
  };
  if (beds) material.addEventListener('dispose', () => bedUniforms.uBeds.value.dispose());
  material.customProgramCacheKey = () =>
    'strata:' +
    vertex +
    ':' +
    shading +
    (beds ? ':far-beds' : '') +
    (useMatte ? (matteLight.oneTapShadow ? ':matte:one-tap' : ':matte') : '');
  const depth = new MeshDepthMaterial();
  depth.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + vertex)
      .replace('#include <begin_vertex>', 'cliffMorph(); vec3 transformed = cP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (cHide > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
  };
  depth.customProgramCacheKey = () => 'strata-depth:' + vertex;
  return { material: material, depth };
}
