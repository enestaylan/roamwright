/**
 * Generic per-pixel procedural skin stripe shader snippets for figure materials.
 *
 * Long, continuous narrow bands wrap around torso, limbs, neck, and outer head in bind-pose
 * coordinates (`vL`), tapering smoothly to barbed points toward the front and back midlines (with
 * fewer bands reaching the back's middle), keeping the face centre clear, and analytically
 * antialiasing to their band-independent mean tone as a stripe nears a pixel's width. Unpatterned
 * figures (`vPat <= 0.001`) bypass the block completely on the same shared WebGL program.
 *
 * ```js
 * const { declarations } = skinPatternShader({ colour: [0.1, 0.2, 0.4], spacing: 0.05 });
 * ```
 *
 * @level matter
 * @need people or creatures with striped or painted skin
 * @module
 */

import { SKIN_PATTERN_TAG } from '../../geometry/people/skin-pattern-tags.js';
import { vec3Expr } from '../gpu/glsl-literal.js';

const shaderFloat = value => value.toFixed(4);
/** Default generic barbed skin-stripe appearance in linear RGB and bind-pose figure units (metres). */
const DEFAULT_SKIN_PATTERN = {
  colour: [0.024, 0.015, 0.011], // dark stripe pigment in linear RGB
  spacing: 0.084, //                distance between stripe centres on torso and limbs (m)
  width: 0.25, //                   maximum stripe width as a fraction of spacing (< 0.5, wide bare skin between bands)
  barb: 1, //                       organic sweep and barbed midline tapering strength (0..1; 1 tapers tips to true zero)
  strength: 0.88, //                maximum pigment opacity into the skin (0..1)
  roughness: 0.8, //                matte weathered skin roughness on patterned skin (<= 0 keeps default)
  limbX: 0.19, //                   half-width past which a point belongs to an arm rather than torso (m)
  limbAxis: 0.24, //                approximate arm centreline |x| in bind-pose figure units (m)
  headY: 1.54, //                   height above which head scaling and face clearing apply (m)
  headScale: 0.48, //               stripe spacing multiplier on the head relative to the body
  faceCenter: [1.662, 0.08], //     [y, z] centre of the cleared face oval in bind-pose units (m)
  faceClear: [0.058, 0.084], //     [halfWidth, halfHeight] of the cleared face oval (m)
  fade: [0.28, 0.76], //            phase cycles per pixel over which stripes antialias to their mean tone
};

/**
 * Builds the vertex and fragment GLSL snippets for procedural per-pixel skin stripes on a figure
 * surface material.
 *
 * @param {object} [look] Overrides for {@link DEFAULT_SKIN_PATTERN}.
 * @param {string | [number, number, number]} [look.colour] Linear RGB pigment colour or GLSL `vec3(...)`.
 * @param {number} [look.spacing] Primary stripe spacing on torso and limbs (metres in bind-pose units).
 * @param {number} [look.width] Maximum stripe width as a fraction of spacing (`0..1`).
 * @param {number} [look.barb] Organic wave and barbed midline tapering strength (`0..1`).
 * @param {number} [look.strength] Maximum pigment blend into skin (`0..1`).
 * @param {number} [look.roughness] Target roughness on patterned skin (`<= 0` leaves roughness unchanged).
 * @param {number} [look.limbX] Bind-pose `|x|` threshold transitioning from torso to arm framing.
 * @param {number} [look.limbAxis] Bind-pose arm centreline `|x|` offset.
 * @param {number} [look.headY] Bind-pose height where head scaling and face-centre clearing begin.
 * @param {number} [look.headScale] Head stripe spacing scale relative to body spacing.
 * @param {[number, number]} [look.faceCenter] `[y, z]` centre of the cleared face oval.
 * @param {[number, number]} [look.faceClear] `[halfWidth, halfHeight]` of the cleared face oval.
 * @param {[number, number]} [look.fade] Screen-space cycles-per-pixel range over which stripes blend to mean tone.
 * @returns {{
 *   vertexDeclarations: string,
 *   vertexAssign: string,
 *   declarations: string,
 *   color: string,
 *   roughness: string
 * }} GLSL snippets stitched into `surface-material.js`.
 */
function skinPatternShader(look = {}) {
  const cfg = { ...DEFAULT_SKIN_PATTERN, ...look };
  const threshold = shaderFloat(SKIN_PATTERN_TAG - 0.5);
  const tagBase = shaderFloat(SKIN_PATTERN_TAG);
  const spacing = shaderFloat(cfg.spacing);
  const headSpacing = shaderFloat(cfg.spacing * cfg.headScale);
  const width = shaderFloat(cfg.width);
  const barb = shaderFloat(cfg.barb);
  const strength = shaderFloat(cfg.strength);
  const limbAxis = shaderFloat(cfg.limbAxis);
  const limbLo = shaderFloat(cfg.limbX - 0.03);
  const limbHi = shaderFloat(cfg.limbX + 0.03);
  const headY = shaderFloat(cfg.headY);
  const headLo = shaderFloat(cfg.headY - 0.04);
  const headHi = shaderFloat(cfg.headY + 0.04);
  const faceY = shaderFloat(cfg.faceCenter[0]);
  const faceRx = shaderFloat(cfg.faceClear[0]);
  const faceRy = shaderFloat(cfg.faceClear[1]);
  const fadeLo = shaderFloat(cfg.fade[0]);
  const fadeHi = shaderFloat(cfg.fade[1]);
  const colour = vec3Expr(cfg.colour);
  const roughness =
    cfg.roughness > 0
      ? `/* glsl */
        if (vPat > 0.001) roughnessFactor = mix(roughnessFactor, ${shaderFloat(cfg.roughness)}, smoothstep(0.0, 0.15, vPat));`
      : '';

  return {
    vertexDeclarations: '\nvarying float vPat;',
    // Split patterned-skin tags (>= SKIN_PATTERN_TAG - 0.5) back into plain skin smoothness (vSk = 1.0)
    // and a separate weight vPat so garment-to-skin seam triangles never interpolate across eye or hair tags.
    vertexAssign: ` { float isPat = step(${threshold}, aTag); vSk = mix(aTag, 1.0, isPat); vPat = isPat * clamp(aTag - ${tagBase}, 0.0, 1.0); }`,
    declarations: ' varying float vPat;',
    // Runs right after #include <color_fragment> so diffuseColor.rgb already carries vertex colours and skin tone.
    color: `/* glsl */
        if (vPat > 0.001) {
          float spAbsX = abs(vL.x);
          float spSmoothX = sqrt(vL.x * vL.x + 0.0025);
          float spHead = smoothstep(${headLo}, ${headHi}, vL.y);
          float spArm = smoothstep(${limbLo}, ${limbHi}, spAbsX) * (1.0 - smoothstep(1.42, 1.50, vL.y));
          float spSpace = mix(${spacing}, ${headSpacing}, spHead);
          // Continuous 3D wrapping across torso, arms, neck and outer head with long organic sweep and no x=0 V-kink.
          float spTorsoSlope = -0.26 * spSmoothX + 0.06 * vL.z;
          float spArmSlope = -0.18 * (spAbsX - ${limbAxis}) + 0.16 * vL.z;
          float spHeadSlope = 0.22 * spSmoothX - 0.05 * vL.z;
          float spSlope = mix(mix(spTorsoSlope, spArmSlope, spArm), spHeadSlope, spHead);
          // Long-wavelength curve across the whole torso/limb so bands stay continuous without breaking into short cells.
          float spWave = ${barb} * spSpace * 0.24 * sin(vL.x * 8.5 + vL.z * 7.0 + vL.y * 4.0);
          // Anchor vertical phase at headY so varying spSpace across the neck never compresses extra rings.
          float spPhase = (vL.y - ${headY} + spSlope + spWave) / spSpace;
          // Screen-space phase footprint computed on continuous phase before floor() to avoid seam spikes.
          float spFw = max(length(vec2(dFdx(spPhase), dFdy(spPhase))), 1e-4);
          // Each band runs continuously round the flank/outer arm and tapers smoothly to a sharp barbed point near the midline.
          float spBack = smoothstep(0.03, -0.05, vL.z);
          float spBand = floor(spPhase);
          float spBandVar = fract(sin(spBand * 12.9898 + 4.1414) * 43758.5453);
          float spSideVar = fract(sin(spBand * 19.13 + (vL.x >= 0.0 ? 1.7 : 5.3)) * 43758.5453);
          float spVar = mix(spBandVar, spSideVar, smoothstep(0.02, 0.08, spAbsX));
          // Fewer bands reach the back's middle (larger stop offset on back) so the spine stays open and clean.
          float spTorsoStop = mix(0.008 + 0.095 * spVar, 0.050 + 0.110 * spVar, spBack);
          float spTorsoTaper = smoothstep(spTorsoStop, spTorsoStop + 0.100, spAbsX);
          float spBridge = (1.0 - spBack) * smoothstep(0.24, 0.0, spBandVar) * 0.55;
          spTorsoTaper = max(spTorsoTaper, spBridge);
          float spArmStop = -0.045 + 0.045 * spVar;
          float spArmTaper = smoothstep(spArmStop, spArmStop + 0.065, spAbsX - ${limbAxis});
          float spHeadTaper = mix(1.0, smoothstep(0.015, 0.055, spAbsX), spBack);
          float spTaper = mix(1.0, mix(mix(spTorsoTaper, spArmTaper, spArm), spHeadTaper, spHead), ${barb});
          float spDuty = ${width} * spTaper;
          // Band-independent analytic mean coverage for shimmer-free far fade.
          float spMidStop = mix(0.055, 0.105, spBack);
          float spTorsoMean = smoothstep(spMidStop - 0.03, spMidStop + 0.12, spAbsX);
          float spArmMean = smoothstep(-0.045, 0.035, spAbsX - ${limbAxis});
          float spMean = ${width} * mix(1.0, mix(mix(spTorsoMean, spArmMean, spArm), spHeadTaper, spHead), ${barb});
          float spAa = max(spFw * 0.75, 0.034);
          float spRaw = spDuty > 0.002 ? 1.0 - smoothstep(max(0.0, 0.5 * spDuty - spAa), 0.5 * spDuty + spAa, abs(fract(spPhase) - 0.5)) : 0.0;
          float spCov = mix(spMean, spRaw, 1.0 - smoothstep(${fadeLo}, ${fadeHi}, spFw));
          // Keep eyes, nose bridge, and mouth clear while stripes radiate across temples and outer cheeks.
          float spFaceFront = smoothstep(0.01, 0.055, vL.z);
          float spFaceOval = length(vec2(vL.x / ${faceRx}, (vL.y - ${faceY}) / ${faceRy}));
          float spFaceKeep = 1.0 - spHead * spFaceFront * (1.0 - smoothstep(0.62, 1.18, spFaceOval));
          float spMask = clamp(vPat * spFaceKeep * spCov * ${strength}, 0.0, 1.0);
          float spShade = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 2.8, 0.35, 1.15);
          diffuseColor.rgb = mix(diffuseColor.rgb, ${colour} * spShade, spMask);
        }`,
    roughness,
  };
}

export { DEFAULT_SKIN_PATTERN, skinPatternShader };
