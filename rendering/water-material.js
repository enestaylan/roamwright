/**
 * Shader materials and vertex attributes for open water and flowing streams.
 * @module
 */

import * as THREE from 'three';
import { FOAM_GLSL, SEA_WAVES, pileRowsGlsl, seaBody, seaOpacity } from './sea-shaders.js';
import { RAIN_GLSL, RAIN_PARS } from './rain-rings.js';
import { STREAM_FLOW_GLSL } from './stream-flow.js';
import { glslVec3 } from './glsl-literal.js';
import { DEEP, FAR } from '../geometry/stream.js';

/** Default linear RGB colours and Beer-Lambert absorption for open water and streams. */
export const DEFAULT_WATER_LOOK = Object.freeze({
  bank: [0.04, 0.045, 0.045],
  absorption: [0.7, 0.42, 0.35],
  siltDark: [0.045, 0.055, 0.04],
  siltLight: [0.05, 0.095, 0.08],
  stream: [0.06, 0.08, 0.07],
  foam: [0.62, 0.66, 0.64],
  rapid: [0.8, 0.84, 0.84],
});

// How a wave bends the water's lookup into the planar mirror: less with distance (one over 1 + distance times the falloff),
// and smeared up and down by at most REFLECTION_SMEAR_MOST of the mirror's height either way. The mirror pads the water it
// draws for by the same figures (reflectionBendAt and REFLECTION_SMEAR, for createPlanarReflection's bendAt and smear).
const REFLECTION_BEND_FALLOFF = 0.02,
  REFLECTION_SMEAR_MOST = 0.038;
/** The share of a wave's bend close by that is left at `distance` metres from the eye. */
export const reflectionBendAt = distance => 1 / (1 + distance * REFLECTION_BEND_FALLOFF);
/** The lookup's smear either way, in the mirror camera's clip coordinates (-1 to 1): its outermost tap. */
export const REFLECTION_SMEAR = 2 * 0.75 * REFLECTION_SMEAR_MOST;

/**
 * Rows of piles standing in open water (the legs of a pier, a jetty or a boardwalk), each ringed by small ripples where the
 * water runs past it. A row is placed at run time with {@link setPileRow}: an anchor at its seaward end, a heading towards the
 * shore, and a side (+1 or -1) that mirrors its extra ripple spots. Every row asked for is placed: one left unplaced stands at
 * the origin. Distances are in metres along the row from its anchor
 * (`along`) and across it (`across`).
 * @typedef {object} PileRowsOptions
 * @property {number} rows - How many rows the shader keeps places for.
 * @property {[number, number]} along - The stretch along a row (from, to) whose water is rippled.
 * @property {number} halfWidth - How far either side of a row's line its water is rippled.
 * @property {number} firstPile - Where along the row its first pair of piles stands.
 * @property {number} pitch - The distance between two pairs of piles.
 * @property {number} pairs - How many pairs of piles a row has.
 * @property {number} gap - How far either side of the row's line a pair's piles stand.
 * @property {number} pileRange - How far a pile's rings run out.
 * @property {Array<{ along: number, across: number, stretch: [number, number], range: number, phase: number }>} [spots] -
 *   Extra ripple spots of each row (eddies where the current runs past it): where (`across` is mirrored by the row's side),
 *   how the rings are squeezed (`stretch` along and across), how far they run (`range`) and their phase (radians).
 * @property {number} [reach] - Metres from the eye beyond which no row is rippled (160).
 * @property {number} [strength] - How much the ripples bend the surface's normal (0.19).
 */

/**
 * Place row `index` of a water material's rows of piles (see {@link PileRowsOptions}): its seaward anchor (`x`, `z`, metres),
 * the `side` (+1 or -1) its extra ripple spots lie to, and its `heading` (radians) towards the shore.
 * @param {THREE.ShaderMaterial} material - A water material made with `pileRows`.
 */
export function setPileRow(material, index, x, z, side, heading) {
  material.uniforms.uPileRows.value[index].set(x, z, side, 10 + heading);
}

/**
 * Create the open-water material (`waterMat`), the ribbon material for rivers (`streamMat`),
 * and the live list of derived `waterMaterials`.
 * Supply the depth-map transform, still-water elevation, sea parameters and wake shader inputs.
 * The optional cloud shader supplies a shadow factor at a world-space X/Z position.
 * `pileRows` (see {@link PileRowsOptions}) adds rows of piles whose water ripples about them; with none, no such code is compiled.
 * `seaWater` (see `SeaWater` in sea-shaders.js) colours the water where it is a sea.
 */
export function createWaterMaterials({
  depthRect,
  level,
  seaParameters,
  wakes,
  cloudShader = 'float cloudShade(vec2 p) { return 1.0; }',
  cloudUniforms = {},
  pileRows = null,
  seaWater = {},
  waterLook = {},
}) {
  const look = { ...DEFAULT_WATER_LOOK, ...waterLook };
  const { WAKE_GLSL, WAKE_PARS, wakeUniforms } = wakes;
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3() },
        uSunCol: { value: new THREE.Color() },
        uHorizon: { value: new THREE.Color() },
        uZenith: { value: new THREE.Color() },
        uDeep: { value: new THREE.Color() },
        uHasDepth: { value: 1 },
        uGust: { value: 0 }, // squall wind intensity raising chop and wave slope variance
        uLum: { value: 1 },
        uRefl: { value: null },
        uReflM: { value: new THREE.Matrix4() },
        uReflOn: { value: 0 },
        uReflLevel: { value: level }, // elevation of the water body currently holding the planar mirror
        uReflSpan: { value: 0.65 }, // vertical tolerance in metres around uReflLevel
        uReflMaxDist: { value: 0 }, // horizontal fade cutoff when the reflection target is cell-masked (0: no distance fade)
        uDepthR: { value: depthRect.clone() }, // depth map UV transform: uv = xy + world.xz * zw
        uLevel: { value: level }, // still-water elevation into which a stream ribbon fades
        uRain: { value: 0 }, // local rainfall intensity in [0, 1]
        uTint: { value: new THREE.Color(1, 1, 1) }, // per-lake linear RGB water tint
      },
    ]),
    vertexShader: `/* glsl */
      #include <common>
      #include <fog_pars_vertex>
      attribute vec2 aCurrent; attribute vec3 aFlow; attribute vec4 aBank;
      varying vec3 vW, vFlow; varying vec2 vCurrent; varying vec4 vBank;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz;
        vFlow = aFlow; vCurrent = aCurrent; vBank = aBank;
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `/* glsl */
      uniform float uTime, uHasDepth, uLum, uReflOn, uReflLevel, uReflSpan, uReflMaxDist, uGust;
      uniform vec3 uSunDir, uSunCol, uHorizon, uZenith, uDeep;
      uniform sampler2D uDepth, uRefl;
      uniform mat4 uReflM;
      uniform vec4 ${pileRows ? `uPileRows[${pileRows.rows}], ` : ''}uDepthR;
      uniform float uLevel;
      uniform vec3 uTint;
      varying vec3 vW, vFlow; varying vec2 vCurrent; varying vec4 vBank;
      #include <common>
      #include <fog_pars_fragment>
      ${cloudShader}
      ${FOAM_GLSL}
      ${WAKE_PARS}
      ${RAIN_PARS}
      #ifdef STREAM_RIFFLES
      uniform vec2 uStreamSpeed;
      ${STREAM_FLOW_GLSL}
      #endif
      #ifdef SEA
      uniform vec3 uPlumeColor;
      ${seaParameters}
      #endif
      vec2 wv(vec2 waterPosition, vec2 waveDirection, float frequency, float angularSpeed, float amplitude){
        return waveDirection * (frequency * amplitude * cos(dot(waveDirection, waterPosition) * frequency + uTime * angularSpeed));
      }
      vec2 ripple(vec2 offset, vec2 stretch, float range, float phase) {
        vec2 q = offset * stretch;
        float d = length(q), amp = smoothstep(0.04, 0.45, d) * (1.0 - smoothstep(0.4, range, d));
        return q * stretch * (amp * cos(d * 8.0 - uTime * 3.1 + phase) / max(d, 0.04));
      }
      void accumulateReflTap(vec2 baseUv, float offsetY, float weight, inout vec3 sumColor, inout float sumWeight) {
        vec3 tap = texture2D(uRefl, clamp(baseUv + vec2(0.0, offsetY), 0.003, 0.997)).rgb;
        if (tap.r >= 0.0 && tap.g >= 0.0 && tap.b >= 0.0 && tap.r < 200.0 && tap.g < 200.0 && tap.b < 200.0) {
          sumColor += min(tap, vec3(24.0)) * weight;
          sumWeight += weight;
        }
      }
      void main(){
        vec3 V = cameraPosition - vW; float dist = max(length(V), 0.001); V /= dist;
        vec2 depthUv = uDepthR.xy + vW.xz * uDepthR.zw;
        vec4 bed4 = uHasDepth > 0.5 ? texture2D(uDepth, depthUv) : vec4(0.0, 0.0, 0.0, 1.0); vec3 bed = bed4.rgb;
        float dep = mix(vBank.x, bed.r * 10.0 - 2.0, uHasDepth);
        if (uHasDepth > 0.5) {
          // Beyond the baked depth map, hand off smoothly to the vertex depth attribute so coastal sheets extend cleanly to the horizon.
          vec2 pastUv = max(-depthUv, depthUv - 1.0);
          vec2 invSpan = max(abs(uDepthR.zw), vec2(1e-6));
          float pastEdge = smoothstep(0.0, 300.0, max(pastUv.x / invSpan.x, pastUv.y / invSpan.y));
          dep = mix(dep, vBank.x, pastEdge);
          bed.gb *= 1.0 - pastEdge;
          bed4.a = mix(bed4.a, 1.0, pastEdge);
        }
        float waterline = max(dep, 0.0);
        float opticalPath = waterline / max(V.y, 0.28);
        float flow = clamp(length(vCurrent), 0.0, 1.0);
        vec2 p = vW.xz + 1.7 * vec2(sin(vW.z * 0.071 + uTime * 0.09) + 0.6 * sin(vW.z * 0.23 - vW.x * 0.11), cos(vW.x * 0.063 - uTime * 0.07) + 0.6 * cos(vW.x * 0.19 + vW.z * 0.13));
        // Pixel footprint on the water plane: octaves finer than the pixel attenuate out of N while folding their variance into rough2.
        float fp = max(dist * 0.0016 / max(V.y, 0.04), max(length(dFdx(vW.xz)), length(dFdy(vW.xz))));
        #define OW(f) (1.0 - smoothstep(1.5, 3.6, fp * f))
        float ow0 = OW(0.33), ow1 = OW(0.61), ow2 = OW(1.37), ow3 = OW(2.9), ow4 = OW(6.3);
        vec2 g = vec2(0.0);
        if (ow0 > 0.0) g += wv(p, vec2(0.8, 0.6), 0.33, 1.0, 0.24) * ow0;
        if (ow1 > 0.0) g += wv(p, vec2(-0.5, 0.866), 0.61, 1.45, 0.13) * ow1;
        if (ow2 > 0.0) g += wv(p, vec2(0.2, -0.98), 1.37, 2.2, 0.055) * ow2;
        if (ow3 > 0.0) g += wv(p, vec2(-0.93, -0.36), 2.9, 3.0, 0.024) * ow3;
        if (ow4 > 0.0) g += wv(p, vec2(0.6, -0.8), 6.3, 4.4, 0.009) * ow4;
        float nearW = 1.0 / (1.0 + dist * 0.03);
        float ow5 = OW(11.0) * nearW, ow6 = OW(17.0) * nearW, ow7 = OW(27.0) * nearW, ow8 = OW(43.0) * nearW;
        if (ow5 > 0.0) {
          g += wv(p, vec2(0.36, 0.93), 11.0, 5.6, 0.005) * ow5;
          if (ow6 > 0.0) g += wv(p, vec2(-0.86, 0.5), 17.0, 7.1, 0.0032) * ow6;
          if (ow7 > 0.0) g += wv(p, vec2(0.97, -0.24), 27.0, 9.0, 0.002) * ow7;
          if (ow8 > 0.0) g += wv(p, vec2(-0.3, -0.95), 43.0, 12.0, 0.0012) * ow8;
        }
        float gust = sin(p.x * 0.013 + uTime * 0.05) * sin(p.y * 0.017 - uTime * 0.04) + 0.5 * sin(dot(p, vec2(0.031, -0.022)) + uTime * 0.07);
        float waveScale = (0.5 + 0.6 * smoothstep(-0.8, 0.9, gust)) * (1.0 + 1.3 * uGust)
                        * mix(0.39, 1.0, smoothstep(0.0, 2.9, waterline)) * (1.0 - uHasDepth * bed.b * 0.55);
        g *= waveScale;
        // LEAN sub-pixel wave slope variance from attenuated octaves: 0.5 * (freq * amp)^2 * (1 - ow^2).
        float extraRough2 = (0.00314 * (1.0 - ow0 * ow0) + 0.00314 * (1.0 - ow1 * ow1)
                           + 0.00284 * (1.0 - ow2 * ow2) + 0.00242 * (1.0 - ow3 * ow3)
                           + 0.00161 * (1.0 - ow4 * ow4) + 0.00151 * (1.0 - ow5 * ow5)
                           + 0.00148 * (1.0 - ow6 * ow6) + 0.00146 * (1.0 - ow7 * ow7)
                           + 0.00133 * (1.0 - ow8 * ow8)) * (waveScale * waveScale);
        float currentFleck = 0.0, rapid = 0.0;
        if (flow > 0.01) {
          vec2 downstream = vCurrent / flow, transverse = vec2(-downstream.y, downstream.x);
          float owFlow = OW(3.6);
          #ifdef STREAM_RIFFLES
          vec4 motion = streamFlow(vFlow, vBank.w, dep, uTime * mix(uStreamSpeed.x, uStreamSpeed.y, vFlow.z), dist, fp);
          g = mix(downstream * motion.y + transverse * motion.x, g, 0.22);
          currentFleck = motion.z;
          rapid = motion.w;
          #else
          float speed = mix(1.4, 4.5, vFlow.z), run = vFlow.y, crossRun = vFlow.x;
          float drift = sin(crossRun * 2.1) * 0.18 + cos(crossRun * 4.1) * 0.1;
          float phase = run * 3.6 - uTime * speed * (2.4 + drift) + sin(crossRun * 2.8 + run * 0.14) * 1.7;
          float moving = run - uTime * speed;
          float crease = moving * 1.15 + cos(crossRun * 9.5 + moving * 0.17) * 1.3;
          float threads = sin(crossRun * 7.5 + cos(moving * 0.43)) * cos(moving * 0.68 + crossRun * 8.1);
          vec2 current = downstream * (0.06 * cos(phase) * owFlow + 0.09 * cos(crease) * OW(1.15))
                       + transverse * (0.052 * threads + 0.055 * cos(phase) * owFlow);
          g = mix(current, g, 0.16);
          currentFleck = smoothstep(0.61, 0.99, sin(crease)) * smoothstep(0.35, 0.9, threads) * (0.08 + 0.32 * vFlow.z) * owFlow;
          float steep = smoothstep(0.28, 0.8, vFlow.z);
          float streak = 0.5 + 0.5 * sin(crossRun * 11.0 + 2.0 * cos(moving * 0.9));
          float churn = 0.5 + 0.5 * sin(moving * 2.3 + crossRun * 5.0 + 1.6 * sin(moving * 0.37 + crossRun * 1.9))
                            * cos(moving * 0.7 - crossRun * 3.0 + 0.9 * sin(moving * 0.21 - crossRun * 0.8));
          float banded = smoothstep(0.42, 0.95, streak * 0.55 + churn * 0.7) * mix(0.6, 1.0, OW(2.3));
          float even = max(smoothstep(45.0, 220.0, dist), 1.0 - OW(2.3));
          rapid = steep * mix(banded, 0.38, even) * max(1.0 - 0.5 * crossRun * crossRun, 0.0) * smoothstep(0.3, 1.6, dep);
          #endif
          extraRough2 += flow * (0.0032 * (1.0 - owFlow * owFlow) + rapid * 0.014);
          float eye = length(vBank.zw);
          g += (downstream * vBank.z + transverse * vBank.w) * (exp(-eye * 0.8) * 0.2 * cos(eye * 5.2 - uTime * 3.3) / max(eye, 0.08) * OW(5.2));
        }
${pileRowsGlsl(pileRows)}        #ifdef SEA
        ${SEA_WAVES}
        #endif
        ${WAKE_GLSL}
        ${RAIN_GLSL}
        float fade = 1.0 / (1.0 + dist * 0.011);
        vec2 resolvedSlope = g * fade;
        vec3 N = normalize(vec3(-resolvedSlope.x, 1.0, -resolvedSlope.y));
        // Combine LEAN filtered-octave slope variance with screen-space Toksvig slope derivatives and a clean roughness floor.
        vec2 dSlopeX = dFdx(resolvedSlope), dSlopeY = dFdy(resolvedSlope);
        float toksvigVar = 0.25 * (dot(dSlopeX, dSlopeX) + dot(dSlopeY, dSlopeY));
        const float ROUGH2_FLOOR = 0.0022;
        float rough2 = clamp(ROUGH2_FLOOR + extraRough2 + 0.5 * dot(g, g) * (1.0 - fade * fade) + toksvigVar, ROUGH2_FLOOR, 0.14);
        float rough = sqrt(rough2);

        const float WATER_F0 = 0.068;
        float NoV = max(dot(N, V), 0.0);
        float grazingMax = max(1.0 - rough * 1.15, WATER_F0);
        float fres = WATER_F0 + (grazingMax - WATER_F0) * pow(1.0 - NoV, 5.0);

        vec3 R = reflect(-V, N);
        R.y = abs(R.y);
        vec2 reflDirXZ = R.xz / max(length(R.xz), 1e-4);
        vec2 sunDirXZ = uSunDir.xz / max(length(uSunDir.xz), 1e-4);
        float lowSunGlow = pow(max(dot(reflDirXZ, sunDirXZ), 0.0), 4.0)
                         * smoothstep(-0.08, 0.28, uSunDir.y) * (1.0 - smoothstep(0.08, 0.48, uSunDir.y));
        vec3 skyHorizon = uHorizon + uSunCol * (0.16 * lowSunGlow);
        vec3 sky = mix(skyHorizon, uZenith, pow(clamp(R.y, 0.0, 1.0), 0.5));
        // Analytic far-bank / shoreline band near grazing R.y so non-mirrored lakes, rivers and distant bays still reflect land.
        float bankSoft = 0.01 + rough * 0.075;
        if (R.y < 0.056 * mix(1.0, 1.3, flow) + bankSoft) {
          float bankNoise = 0.62 * seaNoise(reflDirXZ * 7.5 + vW.xz * 0.0022) + 0.38 * seaNoise(reflDirXZ * 23.0 - vW.xz * 0.0065 + 4.7);
          float bankTop = mix(0.013, 0.056, bankNoise) * mix(1.0, 1.3, flow);
          float bankBand = 1.0 - smoothstep(bankTop - bankSoft * 0.5, bankTop + bankSoft, R.y);
          vec3 bankShade = mix(${glslVec3(look.bank)} * uLum * clamp(uTint, vec3(0.55), vec3(1.35)), skyHorizon * 0.44, 0.46 + 0.24 * smoothstep(140.0, 950.0, dist));
          float bankWeight = mix(0.56, 0.7, flow) * (1.0 - 0.35 * smoothstep(550.0, 2400.0, dist));
          sky = mix(sky, bankShade, bankBand * bankWeight);
        }

        float levelMatch = 1.0 - smoothstep(uReflSpan * 0.4, uReflSpan, abs(vW.y - uReflLevel));
        float distFade = uReflMaxDist > 0.0 ? 1.0 - smoothstep(uReflMaxDist * 0.5, uReflMaxDist * 0.88, dist) : 1.0;
        float reflWeight = uReflOn * levelMatch * distFade;
        if (reflWeight > 0.01) {
          vec4 rc = uReflM * vec4(vW, 1.0);
          if (rc.w > 0.0001) {
            float bend = clamp(V.y * 4.0, 0.15, 1.0) / (1.0 + dist * ${REFLECTION_BEND_FALLOFF});
            vec2 reflUv = rc.xy / rc.w + N.xz * vec2(0.11, 0.18) * bend;
            float contactSharp = mix(1.0, smoothstep(0.0, 1.4, waterline), uHasDepth);
            float smearY = clamp((rough * 0.2 + length(N.xz) * 0.13) * (0.35 + 0.9 * (1.0 - NoV)) * contactSharp, 0.0012, ${REFLECTION_SMEAR_MOST});
            vec3 reflSum = vec3(0.0); float reflValid = 0.0;
            if (smearY < 0.0022) {
              accumulateReflTap(reflUv, -0.35 * smearY, 0.5, reflSum, reflValid); accumulateReflTap(reflUv, 0.35 * smearY, 0.5, reflSum, reflValid);
            } else {
              accumulateReflTap(reflUv, -0.75 * smearY, 0.18, reflSum, reflValid); accumulateReflTap(reflUv, -0.25 * smearY, 0.32, reflSum, reflValid);
              accumulateReflTap(reflUv, 0.25 * smearY, 0.32, reflSum, reflValid); accumulateReflTap(reflUv, 0.75 * smearY, 0.18, reflSum, reflValid);
            }
            if (reflValid > 0.0) sky = mix(sky, reflSum / reflValid, reflWeight);
          }
        }

        float foam = 0.0;
        #ifndef SEA
        if (uHasDepth > 0.5) {
          float lap = dep + 0.17 * sin(uTime * 1.25 + p.x * 0.29 + p.y * 0.21);
          float breaks = sin(p.x * 0.53 + p.y * 0.73 - uTime * 1.15) * sin(p.y * 0.94 - p.x * 0.32) + 0.33 * gust;
          foam = smoothstep(0.06, 0.22, lap) * (1.0 - smoothstep(0.27, 0.64, lap))
               * smoothstep(0.24, 0.74, breaks) * bed.g * (1.0 - bed.b * 0.85) * OW(2.9);
        }
        #endif

        float shallow = 1.0 - smoothstep(0.0, 4.2, waterline); vec3 body;
        #ifdef SEA
        ${seaBody(seaWater)}
        #else
        vec3 bedTransmittance = exp(-${glslVec3(look.absorption)} * opticalPath), silt = mix(${glslVec3(look.siltDark)}, ${glslVec3(look.siltLight)}, bed.g);
        body = mix(mix(uDeep, silt * uLum + uDeep * 0.55, bedTransmittance), ${glslVec3(look.stream)} * uLum, flow * 0.82 * exp(-opticalPath * 0.24));
        #endif
        body *= uTint;
        float lit = cloudShade(vW.xz);
        body *= lit;

        // Two-lobe Gaussian sun glitter (narrow glint core + wider shimmer skirt), energy-conserved by 1 / rough2.
        vec3 halfRaw = V + uSunDir;
        vec3 H = halfRaw / max(length(halfRaw), 1e-4);
        float NoH = max(dot(N, H), 0.0);
        float tan2H = (1.0 - NoH * NoH) / max(NoH * NoH, 1e-4);
        float coreVar = rough2 * 0.65 + 0.00055;
        float skirtVar = rough2 * 5.8 + 0.016;
        float sunCore = exp(-tan2H / coreVar) * (0.019 / coreVar);
        float sunSkirt = exp(-tan2H / skirtVar) * (0.0042 / skirtVar);
        float fresSun = WATER_F0 + (1.0 - WATER_F0) * pow(1.0 - max(dot(V, H), 0.0), 5.0);
        float smithMask = 1.0 / max(NoV + sqrt(rough2 + NoV * NoV), 0.22);
        float sunGate = smoothstep(-0.02, 0.09, uSunDir.y) * (lit * lit * lit);
        float glitterTerm = min((sunCore + sunSkirt) * min(fresSun / WATER_F0, 3.0) * smithMask, 16.0);
        vec3 sunGlitter = uSunCol * (sunGate * glitterTerm);

        vec3 col = mix(body, sky, fres) + sunGlitter + ${glslVec3(look.foam)} * (foam * 0.47 + currentFleck * 0.47) * uLum;
        col = mix(col, ${glslVec3(look.rapid)} * uLum, rapid * 0.86);

        #ifdef SEA
        float opacity;
        ${seaOpacity(seaWater)}
        #else
        float opacity = mix(0.14, 0.94, 1.0 - dot(bedTransmittance, vec3(0.22, 0.5, 0.28)));
        #endif
        float edge = mix(1.0, smoothstep(-0.11, 0.21, dep), uHasDepth);
        #ifdef SEA
        if (vW.y < uLevel + 0.5) edge *= bed4.a;
        #endif
        float riverEdge = min(vBank.y, 1.0) * smoothstep(0.1, 1.0, vBank.x) * mix(1.0, 0.83, flow * shallow);
        gl_FragColor = vec4(col, mix(opacity, 1.0, max(max(fres, foam * 0.45), rapid)) * edge * riverEdge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  if (pileRows) waterMat.uniforms.uPileRows = { value: Array.from({ length: pileRows.rows }, () => new THREE.Vector4()) };
  Object.assign(waterMat.uniforms, wakeUniforms, cloudUniforms);
  const streamMat = cloneWaterMaterial(waterMat);
  Object.assign(streamMat.uniforms, wakeUniforms, cloudUniforms);
  streamMat.uniforms.uHasDepth.value = 0;
  streamMat.uniforms.uRefl = { value: null };
  const waterMaterials = [waterMat, streamMat];
  waterMat._waterMaterials = waterMaterials;
  streamMat._waterMaterials = waterMaterials;
  for (const material of waterMaterials) stillByDefault(material);
  return { waterMat, streamMat, waterMaterials };
}

const isRenderTargetUniform = v => Boolean(v?.isRenderTargetTexture || (Array.isArray(v) && v.some(x => x?.isRenderTargetTexture)));

// Clone a water ShaderMaterial without feeding render-target textures (such as `uRefl`) into Three's
// `UniformsUtils.clone`, which warns and nulls them; skipped uniforms are shared by reference.
function cloneWaterMaterial(source, shareAll = false) {
  const saved = source.uniforms,
    shared = [];
  if (shareAll) source.uniforms = {};
  else {
    const filtered = {};
    for (const [key, entry] of Object.entries(saved)) {
      if (isRenderTargetUniform(entry?.value)) shared.push([key, entry]);
      else filtered[key] = entry;
    }
    if (shared.length) source.uniforms = filtered;
  }
  let variant;
  try {
    variant = source.clone();
  } finally {
    source.uniforms = saved;
  }
  if (shareAll) variant.uniforms = { ...saved };
  else for (const [key, entry] of shared) variant.uniforms[key] = entry;
  return variant;
}

function trackWaterVariant(source, variant) {
  const list = source._waterMaterials;
  if (list) {
    variant._waterMaterials = list;
    list.push(variant);
  }
}

// Preserve the live lighting, clock and wake uniforms when specializing a water material.
function waterVariant(material) {
  const variant = cloneWaterMaterial(material, true);
  Object.assign(variant.defaultAttributeValues, material.defaultAttributeValues);
  trackWaterVariant(material, variant);
  return variant;
}

/**
 * Create a variant with its own linear RGB tint. Lighting, wave and wake uniforms stay linked to the original.
 * Optional inland turbidity strengthens absorption from `clearEdge` to `opaqueDepth`, fully hides the bed at that depth,
 * and scales sky reflection. The unoptioned variant keeps the source shader byte-identical.
 * @param {THREE.ShaderMaterial} material - Water material to specialize.
 * @param {[number, number, number]} tint - Linear RGB body multiplier.
 * @param {{ absorption?: number, reflection?: number, opaqueDepth?: number, clearEdge?: number } | null} [turbidity]
 *   Absorption multiplier beyond the edge, sky-reflection scale (0–1), and the metre depths bounding the clearer shoreline.
 */
export function tintedWater(material, tint, turbidity = null) {
  const variant = waterVariant(material);
  variant.uniforms.uTint = { value: new THREE.Color(...tint) };
  if (!turbidity) return variant;
  const { absorption = 12, reflection = 0.2, opaqueDepth = 0.5, clearEdge = 0.05 } = turbidity;
  if (!(absorption > 0) || !(reflection >= 0 && reflection <= 1) || !(clearEdge >= 0 && opaqueDepth > clearEdge))
    throw new RangeError('Turbidity needs positive absorption, reflection in [0, 1], and opaqueDepth greater than clearEdge');
  variant.uniforms.uTurbidity = { value: new THREE.Vector4(absorption, reflection, opaqueDepth, clearEdge) };
  const replace = (pattern, after) => {
    const found = typeof pattern === 'string' ? variant.fragmentShader.includes(pattern) : pattern.test(variant.fragmentShader);
    if (!found) throw new Error(`Water shader no longer contains: ${pattern}`);
    variant.fragmentShader = variant.fragmentShader.replace(pattern, after);
  };
  replace(/uniform\s+vec3\s+uTint\s*;/, 'uniform vec3 uTint;\nuniform vec4 uTurbidity;');
  replace(
    /float\s+opticalPath\s*=\s*waterline\s*\/\s*max\(V\.y,[^;]+;/,
    `float opticalPath = waterline / max(V.y, 0.28);
        #ifndef SEA
        opticalPath *= mix(1.0, uTurbidity.x, smoothstep(uTurbidity.w, uTurbidity.z, waterline));
        #endif
`,
  );
  replace(
    /float\s+fres\s*=\s*WATER_F0\s*\+\s*\(grazingMax\s*-\s*WATER_F0\)\s*\*\s*pow\([^;]+;/,
    'float fres = WATER_F0 + (grazingMax - WATER_F0) * pow(1.0 - NoV, 5.0) * uTurbidity.y;',
  );
  replace(
    /gl_FragColor\s*=\s*vec4\(col,\s*mix\(opacity,[^;]+;/,
    `
#ifndef SEA
        opacity = max(opacity, smoothstep(uTurbidity.w, uTurbidity.z, waterline));
        #endif

        gl_FragColor = vec4(col, mix(opacity, 1.0, max(max(fres, foam * 0.45), rapid)) * edge * riverEdge);`,
  );
  // All four turbidity terms are uniforms, so every turbid water variant shares one compiled program.
  const baseKey = variant.customProgramCacheKey.bind(variant);
  variant.customProgramCacheKey = () => `${baseKey()}:turbid`;
  return variant;
}

/** Create a flowing stream variant with level and steep riffle speeds in metres per second. */
export function rippledStream(material, { speed, rapidSpeed = speed }) {
  const variant = waterVariant(material);
  variant.defines = { ...variant.defines, STREAM_RIFFLES: '' };
  variant.uniforms.uStreamSpeed = { value: new THREE.Vector2(speed, rapidSpeed) };
  return variant;
}

function stillByDefault(material) {
  material.defaultAttributeValues.aCurrent = [0, 0];
  material.defaultAttributeValues.aFlow = [0, 0, 0];
  material.defaultAttributeValues.aBank = [DEEP, 1, FAR, FAR];
}

/** Horizontal open-water plane without a normal attribute so it shares one water program with streams and sea grids. */
export function waterPlane(width, depth, widthSegments = 1, depthSegments = 1) {
  const geometry = new THREE.PlaneGeometry(width, depth, widthSegments, depthSegments).rotateX(-Math.PI / 2);
  geometry.deleteAttribute('normal');
  return geometry;
}

/** Populate `aBank` visibility weights across a partial open-water sheet. */
export function partSheet(geometry, shareAt) {
  const pos = geometry.attributes.position,
    bank = new Float32Array(pos.count * 4);
  for (let v = 0; v < pos.count; v++) bank.set([DEEP, shareAt(pos.getX(v), pos.getZ(v)), FAR, FAR], v * 4);
  geometry.setAttribute('aBank', new THREE.BufferAttribute(bank, 4));
  geometry.deleteAttribute('normal');
  return geometry;
}

/** Populate per-vertex bed depths for open-water sheets extending past the baked depth map. */
export function sheetDepths(geometry, depthAt) {
  const count = geometry.attributes.position.count,
    bank = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) bank.set([depthAt(v) ?? DEEP, 1, FAR, FAR], v * 4);
  geometry.setAttribute('aBank', new THREE.BufferAttribute(bank, 4));
  geometry.deleteAttribute('normal');
  return geometry;
}

const SHARED = [
  'uTime',
  'uSunDir',
  'uSunCol',
  'uHorizon',
  'uZenith',
  'uLum',
  'uDeep',
  'uGust',
  'uCloudField',
  'uCloudSh',
  'uWake',
  'uWakeS',
  'uRain',
];

/** Clone open-water and stream materials for another land while sharing global lighting, wind and wake uniforms. */
export function landWater(waterMat, depth, rect, level, sea = null) {
  const make = (hasDepth, own) => {
    const variant = cloneWaterMaterial(waterMat);
    for (const uniformName of SHARED) {
      if (waterMat.uniforms[uniformName]) variant.uniforms[uniformName] = waterMat.uniforms[uniformName];
    }
    variant.uniforms.uDepth = { value: depth };
    variant.uniforms.uDepthR.value.copy(rect);
    variant.uniforms.uLevel.value = level;
    variant.uniforms.uReflLevel.value = level;
    variant.uniforms.uHasDepth.value = hasDepth;
    variant.uniforms.uRefl = { value: null };
    if (own) {
      variant.uniforms.uPlumeColor = { value: new THREE.Color() };
      Object.assign(variant.uniforms, own);
      variant.defines = { SEA: '' };
    }
    stillByDefault(variant);
    trackWaterVariant(waterMat, variant);
    return variant;
  };
  return { open: make(1, sea), stream: make(0) };
}
