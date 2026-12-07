/**
 * Generic per-pixel procedural skin stripe shader snippets for figure materials.
 *
 * Stripes wrap around torso, limbs, neck, and outer head in bind-pose coordinates (`vL`), stay clear
 * of the face centre, taper into barbed tips and secondary spurs, and analytically antialias to their
 * mean tone as a stripe approaches a pixel's width. Unpatterned figures (`vPat <= 0.001`) bypass the
 * block completely so they render byte-for-byte unchanged on the same shared WebGL program.
 * @module
 */

import { SKIN_PATTERN_TAG } from '../geometry/skin-pattern-tags.js';
import { glslVec3 } from './glsl-literal.js';

const shaderFloat = value => value.toFixed(4);
const vec3Expr = value => (typeof value === 'string' ? value : glslVec3(value));

/** Default generic barbed skin-stripe appearance in linear RGB and bind-pose figure units (metres). */
const DEFAULT_SKIN_PATTERN = {
  colour: [0.024, 0.015, 0.011], // dark stripe pigment in linear RGB
  spacing: 0.068, //                distance between primary stripe centres on torso and limbs (m)
  width: 0.3, //                    maximum primary stripe width as a fraction of spacing (< 0.5)
  barb: 0.78, //                    how strongly stripes wave, taper into barbed tips, and fork (0..1)
  strength: 0.88, //                maximum pigment opacity into the skin (0..1)
  roughness: 0.78, //               matte weathered skin roughness on patterned skin (<= 0 keeps default)
  limbX: 0.19, //                   half-width past which a point belongs to an arm rather than torso (m)
  limbAxis: 0.24, //                approximate arm centreline |x| in bind-pose figure units (m)
  headY: 1.54, //                   height above which head scaling and face clearing apply (m)
  headScale: 0.52, //               stripe spacing multiplier on the head relative to the body
  faceCenter: [1.662, 0.08], //     [y, z] centre of the cleared face oval in bind-pose units (m)
  faceClear: [0.056, 0.082], //     [halfWidth, halfHeight] of the cleared face oval (m)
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
 * @param {number} [look.barb] Organic wave, barb tapering, and secondary spur strength (`0..1`).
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
          float spSmoothX = sqrt(vL.x * vL.x + 0.0016);
          float spHead = smoothstep(${headLo}, ${headHi}, vL.y);
          float spArm = smoothstep(${limbLo}, ${limbHi}, spAbsX) * (1.0 - smoothstep(1.42, 1.50, vL.y));
          float spSpace = mix(${spacing}, ${headSpacing}, spHead);
          // Continuous 3D wrapping across torso, arms, neck and outer head with no atan branch cut or x=0 V-kink.
          float spTorsoSlope = -0.14 * spSmoothX * (0.4 + 0.6 * smoothstep(-0.08, 0.08, vL.z));
          float spArmSlope = -0.18 * (spAbsX - ${limbAxis}) + 0.14 * vL.z;
          float spHeadSlope = 0.22 * spSmoothX - 0.06 * vL.z;
          float spSlope = mix(mix(spTorsoSlope, spArmSlope, spArm), spHeadSlope, spHead);
          float spWave = ${barb} * spSpace * (0.14 * sin(vL.x * 22.0 + vL.z * 17.0 + vL.y * 5.0) + 0.07 * sin(vL.z * 34.0 - vL.x * 29.0 + vL.y * 9.0));
          // Anchor vertical phase at headY so varying spSpace across the neck never compresses extra rings.
          float spPhase = (vL.y - ${headY} + spSlope + spWave) / spSpace;
          // Screen-space phase footprint computed on continuous phase before floor() to avoid seam spikes.
          float spFw = max(length(vec2(dFdx(spPhase), dFdy(spPhase))), 1e-4);
          float spAlong = mix(vL.x * 15.0 + vL.z * 12.0, (vL.x - sign(vL.x) * ${limbAxis}) * 26.0 + vL.z * 26.0, spArm) * (1.0 + 0.65 * spHead);
          float spBand = floor(spPhase);
          float spPinch = 0.5 + 0.5 * sin(spAlong + spBand * 2.17);
          float spEdge = 0.5 + 0.5 * sin(spAlong * 2.1 - spBand * 3.43 + vL.y * 6.0);
          float spMidline = (1.0 - spArm) * (1.0 - spHead) * smoothstep(0.09, 0.0, spAbsX) * smoothstep(-0.02, 0.08, vL.z);
          float spTaper = mix(1.0, 0.22 + 0.78 * smoothstep(0.14, 0.78, spPinch) * (0.65 + 0.35 * spEdge), ${barb}) * (1.0 - 0.45 * spMidline);
          float spDuty = ${width} * spTaper;
          float spMean1 = ${width} * mix(1.0, 0.57, ${barb}) * (1.0 - 0.45 * spMidline);
          float spAa = max(spFw * 0.75, 0.036);
          float spRaw = spDuty > 0.002 ? 1.0 - smoothstep(max(0.0, 0.5 * spDuty - spAa), 0.5 * spDuty + spAa, abs(fract(spPhase) - 0.5)) : 0.0;
          float spCov = mix(spMean1, spRaw, 1.0 - smoothstep(${fadeLo}, ${fadeHi}, spFw));
          // Secondary tapered barb spurs tucked into the wider gaps between primary stripes.
          float spPhase2 = spPhase + 0.5 + 0.12 * sin(spAlong * 1.4 + vL.y * 12.0);
          float spFw2 = max(length(vec2(dFdx(spPhase2), dFdy(spPhase2))), 1e-4);
          float spBand2 = floor(spPhase2);
          float spSpur = smoothstep(0.56, 0.92, 0.5 + 0.5 * sin(spAlong * 1.3 - spBand2 * 2.71)) * (1.0 - 0.55 * spMidline);
          float spDuty2 = ${width} * 0.62 * ${barb} * spSpur;
          float spMean2 = ${width} * 0.198 * ${barb} * (1.0 - 0.55 * spMidline);
          float spAa2 = max(spFw2 * 0.75, 0.036);
          float spRaw2 = spDuty2 > 0.002 ? 1.0 - smoothstep(max(0.0, 0.5 * spDuty2 - spAa2), 0.5 * spDuty2 + spAa2, abs(fract(spPhase2) - 0.5)) : 0.0;
          float spCov2 = mix(spMean2, spRaw2, 1.0 - smoothstep(${fadeLo}, ${fadeHi}, spFw2));
          float spTotal = clamp(spCov + spCov2 * (1.0 - spCov), 0.0, 1.0);
          // Keep eyes, nose bridge, and mouth clear while stripes radiate across temples and outer cheeks.
          float spFaceFront = smoothstep(0.01, 0.055, vL.z);
          float spFaceOval = length(vec2(vL.x / ${faceRx}, (vL.y - ${faceY}) / ${faceRy}));
          float spFaceKeep = 1.0 - spHead * spFaceFront * (1.0 - smoothstep(0.62, 1.18, spFaceOval));
          float spMask = clamp(vPat * spFaceKeep * spTotal * ${strength}, 0.0, 1.0);
          float spShade = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 2.8, 0.35, 1.15);
          diffuseColor.rgb = mix(diffuseColor.rgb, ${colour} * spShade, spMask);
        }`,
    roughness,
  };
}

export { DEFAULT_SKIN_PATTERN, skinPatternShader };
