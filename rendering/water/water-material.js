/**
 * Shader materials and vertex attributes for open water and flowing streams.
 *
 * ```js
 * const walls = seaParameters({ moleCount: 0, quayCount: 0, moleReach: 0, moleWidth: 0 }),
 *   { waterMat, streamMat } = createWaterMaterials({
 *     depthRect: new THREE.Vector4(-500, -500, 1000, 1000),
 *     level: 0,
 *     seaParameters: walls,
 *     wakes: createWakes(),
 *   });
 * ```
 *
 * @level part
 * @need a sea, a lake or a stream one can see into
 * @module
 */

import * as THREE from 'three';
import { WATER_GUST_GLSL, WATER_WARP_GLSL } from '../../motion/weather/wind-waves.js';
import { FOAM_GLSL, SEA_WAVES, pileRowsGlsl, seaBody, seaOpacity } from './sea-shaders.js';
import { RAIN_GLSL, RAIN_PARS } from './rain-rings.js';
import { STREAM_FLOW_GLSL } from './stream-flow.js';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';
import { WATER_REFLECTION_TAP } from './water-reflection-taps.js';
import { SEA_PLUME_PARS } from './sea-plume.js';
import { applyWaterTurbidity } from './water-turbidity.js';
import { coversBed } from '../picture/water-cover.js';
import { HULL_WATER_FADE, HULL_WATER_PARS, HULL_WATER_VERTEX, HULL_WATER_VERTEX_PARS, hullWaterGlsl } from './hull-water.js';
import { windWavesGlsl } from './water-waves.js';
import { DEEP, FAR } from '../../geometry/land/stream.js';

/** Default linear RGB colours and Beer-Lambert absorption for open water and streams. */
export const DEFAULT_WATER_LOOK = Object.freeze({
  bank: [0.04, 0.045, 0.045],
  absorption: [0.7, 0.42, 0.35],
  siltDark: [0.045, 0.055, 0.04],
  siltLight: [0.05, 0.095, 0.08],
  stream: [0.06, 0.08, 0.07],
  foam: [0.62, 0.66, 0.64],
  rapid: [0.68, 0.73, 0.74],
  hull: [0.05, 0.042, 0.033],
});

/** Metres a second a stream's ripples run where it is level and its white water where it is steep, unless it says ({@link rippledStream}). */
export const STREAM_SPEED = Object.freeze([1.3, 3.4]);

// How a wave bends the water's lookup into the planar mirror: less with distance (one over 1 + distance times the falloff),
// and smeared up and down by at most REFLECTION_SMEAR_MOST of the mirror's height either way. The mirror pads the water it
// draws for by the same figures (reflectionBendAt and REFLECTION_SMEAR, for createPlanarReflection's bendAt and smear).
const REFLECTION_BEND_FALLOFF = 0.02,
  REFLECTION_SMEAR_MOST = 0.038;
// The roughness (slope variance over the floor) at which the glitter counts as wholly unresolved: about two thirds of the
// wind waves' own variance, as at a few hundred metres.
const UNRESOLVED_ROUGH2 = 0.012;
/**
 * The share of a wave's bend close by that is left at `distance` metres from the eye.
 * @param {number} distance Metres from the eye.
 * @returns {number} The share, 1 at the eye.
 */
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
 * Place row `index` of a water material's rows of piles (see {@link PileRowsOptions}): its seaward anchor (`x`, `z`, metres), the `side`
 * (+1 or -1) its extra ripple spots lie to, and its `heading` (radians) towards the shore.
 * @param {THREE.ShaderMaterial} material - A water material made with `pileRows`.
 */
export function setPileRow(material, index, { x, z, side, heading }) {
  material.uniforms.uPileRows.value[index].set(x, z, side, 10 + heading);
}

/**
 * Create the open-water material (`waterMat`), the ribbon material for rivers (`streamMat`), and the live list of derived `waterMaterials`.
 * Supply the depth-map transform, still-water elevation, sea parameters and wake shader inputs. The optional cloud shader supplies a shadow
 * factor at a world-space X/Z position. `pileRows` (see {@link PileRowsOptions}) adds rows of piles whose water ripples about them; with
 * none, no such code is compiled. `seaWater` (see `SeaWater` in sea-shaders.js) colours the water where it is a sea.
 * @param {object} options
 * @param {number[]} options.depthRect The square the depth map covers: its two least corners and one over its sides, metres.
 * @param {number} options.level The still water's height, metres.
 * @param {object} options.seaParameters The sea's own uniforms (its swell and shore).
 * @param {object} options.wakes The wakes on it (`createWakes`).
 * @param {string} [options.cloudShader] Shader text with `cloudShade(vec2)`, the sun's share under the clouds at a place.
 * @param {Record<string, { value: unknown }>} [options.cloudUniforms] What that text reads.
 * @param {object} [options.waterLook] Changes to the water's colours and clearness.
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
        uReflPart: { value: new THREE.Vector4(0, 0, 1, 1) }, // UV rectangle the fitted mirror actually drew
        uReflOn: { value: 0 },
        uReflLevel: { value: level }, // elevation of the water body currently holding the planar mirror
        uReflSpan: { value: 0.65 }, // vertical tolerance in metres around uReflLevel
        uReflMaxDist: { value: 0 }, // horizontal fade cutoff when the reflection target is cell-masked (0: no distance fade)
        uDepthR: { value: depthRect.clone() }, // depth map UV transform: uv = xy + world.xz * zw
        uLevel: { value: level }, // still-water elevation into which a stream ribbon fades
        uRain: { value: 0 }, // local rainfall intensity in [0, 1]
        uTint: { value: new THREE.Color(1, 1, 1) }, // per-lake linear RGB water tint
        uStreamSpeed: { value: new THREE.Vector2(...STREAM_SPEED) }, // a stream's, level and steep, metres a second
      },
    ]),
    vertexShader: `/* glsl */
      #include <common>
      #include <fog_pars_vertex>
      attribute vec2 aCurrent; attribute vec4 aFlow; attribute vec4 aBank;
      varying vec3 vW; varying vec4 vFlow; varying vec2 vCurrent; varying vec4 vBank;
      uniform float uTime, uHasDepth, uGust; uniform vec4 uDepthR; uniform sampler2D uDepth;${HULL_WATER_VERTEX_PARS}
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz;${HULL_WATER_VERTEX}
        vFlow = aFlow; vCurrent = aCurrent;
        vBank = aBank == vec4(0.0, 0.0, 0.0, 1.0) ? vec4(${[DEEP, 1, FAR, FAR].map(glslFloat).join(', ')}) : aBank; // a sheet with no banks
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `/* glsl */
      uniform float uTime, uHasDepth, uLum, uReflOn, uReflLevel, uReflSpan, uReflMaxDist, uGust;
      uniform vec3 uSunDir, uSunCol, uHorizon, uZenith, uDeep;
      uniform sampler2D uDepth, uRefl;
      uniform mat4 uReflM;
      uniform vec4 ${pileRows ? `uPileRows[${pileRows.rows}], ` : ''}uDepthR, uReflPart;
      uniform float uLevel;
      uniform vec3 uTint;
      varying vec3 vW; varying vec4 vFlow; varying vec2 vCurrent; varying vec4 vBank;${HULL_WATER_PARS}
      #include <common>
      #include <fog_pars_fragment>
      ${cloudShader}
      ${FOAM_GLSL}
      ${WAKE_PARS}
      ${RAIN_PARS}
      uniform vec2 uStreamSpeed;
      ${STREAM_FLOW_GLSL}
      #ifdef SEA
      ${SEA_PLUME_PARS}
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
      ${WATER_REFLECTION_TAP}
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
        float flow = clamp(length(vCurrent), 0.0, 1.0);
        if (uHasDepth < 0.5 && flow > 0.01) dep = streamBed(vFlow, vBank.w, dep);
        float waterline = max(dep, 0.0);
        float opticalPath = waterline / max(V.y, 0.28);
        ${WATER_WARP_GLSL}
        // Pixel footprint on the water plane: octaves finer than the pixel attenuate out of N while folding their variance into rough2.
        float fp = max(dist * 0.0016 / max(V.y, 0.04), max(length(dFdx(vW.xz)), length(dFdy(vW.xz))));
        #define OW(f) (1.0 - smoothstep(1.5, 3.6, fp * f))
${windWavesGlsl()}
        ${WATER_GUST_GLSL}
        float waveScale = (0.5 + 0.6 * smoothstep(-0.8, 0.9, gust)) * (1.0 + 1.3 * uGust)
                        * mix(0.39, 1.0, smoothstep(0.0, 2.9, waterline)) * (1.0 - uHasDepth * bed.b * 0.55);
        g *= waveScale;
        // LEAN: the slope variance of the waves the pixel cannot resolve, scaled as their slopes are.
        float extraRough2 = windVar * (waveScale * waveScale);
        float currentFleck = 0.0, rapid = 0.0, pool = 0.0, hurried = 0.0, chopped = 0.0;
        if (flow > 0.01) {
          vec2 downstream = vCurrent / flow, transverse = vec2(-downstream.y, downstream.x);
          float owFlow = OW(3.6);
          // the level and the steep water each run at their own speed, and between them the two are blended rather than one
          // pattern run at a blended speed, which would shear it ever finer across the change as time goes on
          vec3 motion = vFlow.z < 0.999 ? streamFlow(vFlow, vBank.w, uTime * uStreamSpeed.x, fp) : vec3(0.0);
          if (vFlow.z > 0.001) motion = mix(motion, streamFlow(vFlow, vBank.w, uTime * uStreamSpeed.y, fp), vFlow.z);
          g = mix(downstream * motion.y + transverse * motion.x, g, 0.22);
          currentFleck = motion.z;
          pool = streamPool(vFlow, vBank.w, dep, uTime);
          vec3 chop = streamChop(vFlow, vBank.w, uTime);
          g += downstream * chop.y + transverse * chop.x;
          chopped = chop.z;
          rapid = max(streamWhite(vFlow, vBank.w, dep, uTime * uStreamSpeed.y), pool);
          hurried = smoothstep(0.15, 0.8, vFlow.z);
          extraRough2 += flow * (0.0032 * (1.0 - owFlow * owFlow) + rapid * 0.014) + 0.02 * chopped;
          float eye = length(vBank.zw);
          g += (downstream * vBank.z + transverse * vBank.w) * (exp(-eye * 0.8) * 0.2 * cos(eye * 5.2 - uTime * 3.3) / max(eye, 0.08) * OW(5.2));
        }
${pileRowsGlsl(pileRows)}        #ifdef SEA
        ${SEA_WAVES}
        #endif
        ${WAKE_GLSL}
        ${RAIN_GLSL}
        // Resolved slopes ease into roughness with distance (the pixel filter does most of it): slowly, so the glitter stays
        // broken into the glints of the waves well out, rather than a solid path a few tens of metres from the eye.
        float fade = 1.0 / (1.0 + dist * 0.004);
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
        fres *= 1.0 - 0.6 * hurried; // water that hurries is broken all over, and holds little of the sky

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
        float reflWeight = uReflOn * levelMatch * distFade, mirrored = 0.0;
        if (reflWeight > 0.01) {
          vec4 rc = uReflM * vec4(vW.x, vW.y - vRise, vW.z, 1.0); // looked up where the still water lies, whose mirror it is
          if (rc.w > 0.0001) {
            float bend = clamp(V.y * 4.0, 0.15, 1.0) / (1.0 + dist * ${REFLECTION_BEND_FALLOFF});
            float foot = hullFoot(V, dist, rc.w);
            vec2 reflUv = rc.xy / rc.w + vec2(N.x * 0.11 * bend, clamp(N.z * 0.18 * bend, -0.5 * foot, 0.5 * foot));
            float contactSharp = mix(1.0, smoothstep(0.0, 1.4, waterline), uHasDepth);
            float smearY = min(0.6 * foot, clamp((rough * 0.2 + length(N.xz) * 0.13) * (0.35 + 0.9 * (1.0 - NoV)) * contactSharp, 0.0012, ${REFLECTION_SMEAR_MOST}));
            vec3 reflSum = vec3(0.0); float reflValid = 0.0;
            smearedRefl(reflUv, smearY, reflSum, reflValid);
            mirrored = reflWeight * reflValid * (1.0 - 0.6 * chopped);
            if (reflValid > 0.0) sky = mix(sky, reflSum / reflValid, mirrored);
          }
        }
${hullWaterGlsl(look.hull)}

        float foam = 0.0;
        #ifndef SEA
        if (uHasDepth > 0.5) {
          float lap = dep + 0.17 * sin(uTime * 1.25 + p.x * 0.29 + p.y * 0.21);
          float breaks = sin(p.x * 0.53 + p.y * 0.73 - uTime * 1.15) * sin(p.y * 0.94 - p.x * 0.32) + 0.33 * gust;
          float bankLap = flow > 0.01 ? smoothstep(0.55, 0.92, abs(vFlow.x)) // a river laps only at its banks, in broken stretches
                    * smoothstep(0.15, 0.75, 0.5 + 0.5 * sin(vFlow.y * 0.21 + 2.3 * sin(vFlow.y * 0.047 + vFlow.x * 1.3))) : 1.0;
          foam = smoothstep(0.06, 0.22, lap) * (1.0 - smoothstep(0.27, 0.64, lap))
               * smoothstep(0.24, 0.74, breaks) * bed.g * (1.0 - bed.b * 0.85) * OW(2.9) * bankLap;
        }
        #endif

        float shallow = 1.0 - smoothstep(0.0, 4.2, waterline); vec3 body;
        #ifdef SEA
        ${seaBody(seaWater)}
        #else
        vec3 bedTransmittance = exp(-${glslVec3(look.absorption)} * opticalPath), silt = mix(${glslVec3(look.siltDark)}, ${glslVec3(look.siltLight)}, bed.g);
        body = mix(mix(uDeep, silt * uLum + uDeep * 0.55, bedTransmittance), ${glslVec3(look.stream)} * uLum, flow * (0.5 + 0.35 * exp(-opticalPath * 0.24)));
        if (vFlow.w <= 0.0) body = mix(body, ${glslVec3(look.foam)} * uLum * 0.42, 0.7 * exp(1.5 * vFlow.w)); // air carried down hangs in the pool
        #endif
        body *= uTint;
        float lit = cloudShade(vW.xz);
        body *= lit * (1.0 - 0.5 * besideHull); // she keeps the sky's light off the water at her side

        // Two-lobe Gaussian sun glitter (narrow glint core + wider shimmer skirt), energy-conserved by 1 / rough2. Where the
        // waves are resolved (near the eye) the light breaks into the glints they make, so the skirt's haze is mostly left
        // out and a glint may burn white; where they are not (afar) the glitter is their average, a soft path widening with
        // the roughness, held under a soft knee so a low sun on a river is a bright sheen, never a white blob.
        vec3 halfRaw = V + uSunDir;
        vec3 H = halfRaw / max(length(halfRaw), 1e-4);
        float NoH = max(dot(N, H), 0.0);
        float tan2H = (1.0 - NoH * NoH) / max(NoH * NoH, 1e-4);
        float unresolved = clamp((rough2 - ROUGH2_FLOOR) * ${glslFloat(Number((1 / UNRESOLVED_ROUGH2).toFixed(3)))}, 0.0, 1.0);
        float coreVar = max(rough2 - 0.0016, 0.0) * 0.65 + 0.0008 + 0.0035 * flow; // a resolved wave's thin crescent; a river's softer
        float skirtVar = rough2 * 5.8 + 0.016;
        float sunCore = exp(-tan2H / coreVar) * (0.019 / coreVar) * (1.0 - 0.5 * flow);
        float sunSkirt = exp(-tan2H / skirtVar) * (0.0042 / skirtVar) * mix(0.2, 1.0, unresolved);
        float fresSun = WATER_F0 + (1.0 - WATER_F0) * pow(1.0 - max(dot(V, H), 0.0), 5.0);
        float smithMask = 1.0 / max(NoV + sqrt(rough2 + NoV * NoV), 0.22);
        float sunGate = smoothstep(-0.02, 0.09, uSunDir.y) * (lit * lit * lit) * sunPast;
        float glitterRaw = (sunCore + sunSkirt) * min(fresSun / WATER_F0, 3.0) * smithMask;
        float glitterTerm = glitterRaw / (1.0 + glitterRaw / mix(10.0, 2.2, max(unresolved, 0.6 * flow))); // a river's under a lower knee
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
        float riverEdge = (flow > 0.01 ? streamRim(vFlow, vBank.w, vBank.y) : min(vBank.y, 1.0)) * smoothstep(0.1, 1.0, uHasDepth > 0.5 ? vBank.x : dep) * mix(1.0, 0.83, flow * shallow);
        gl_FragColor = vec4(col, mix(opacity, 1.0, max(max(fres, foam * 0.45), rapid)) * edge * riverEdge * ${HULL_WATER_FADE});
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  if (pileRows) waterMat.uniforms.uPileRows = { value: Array.from({ length: pileRows.rows }, () => new THREE.Vector4()) };
  Object.assign(waterMat.uniforms, wakeUniforms, cloudUniforms);
  coversBed(waterMat);
  const streamMat = cloneWaterMaterial(waterMat);
  Object.assign(streamMat.uniforms, wakeUniforms, cloudUniforms);
  streamMat.uniforms.uHasDepth.value = 0;
  streamMat.uniforms.uRefl = { value: null };
  const waterMaterials = [waterMat, streamMat];
  waterMat._waterMaterials = waterMaterials;
  streamMat._waterMaterials = waterMaterials;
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
  return coversBed(variant);
}

function trackWaterVariant(source, variant) {
  const list = source._waterMaterials;
  if (!list) return;
  variant._waterMaterials = list;
  list.push(variant);
}

// Preserve the live lighting, clock and wake uniforms when specializing a water material.
function waterVariant(material) {
  const variant = cloneWaterMaterial(material, true);
  trackWaterVariant(material, variant);
  return variant;
}

/**
 * Create a variant with its own linear RGB tint and optional inland turbidity (`applyWaterTurbidity`).
 * @param {THREE.ShaderMaterial} material The water it differs from.
 */
export function tintedWater(material, tint, turbidity = null) {
  const variant = waterVariant(material);
  variant.uniforms.uTint = { value: new THREE.Color(...tint) };
  return turbidity ? applyWaterTurbidity(variant, turbidity) : variant;
}

/**
 * Create a flowing stream variant with level and steep riffle speeds in metres per second; where a stream steepens the two patterns are
 * blended, so no seam opens across it however long the water has run.
 * @param {THREE.ShaderMaterial} material The stream's material.
 * @param {object} options
 * @param {number} options.speed How fast the ripples run where it is level, metres a second.
 * @param {number} [options.rapidSpeed] And where it is steep.
 */
export function rippledStream(material, { speed, rapidSpeed = speed }) {
  const variant = waterVariant(material);
  variant.uniforms.uStreamSpeed = { value: new THREE.Vector2(speed, rapidSpeed) };
  return variant;
}

/**
 * Horizontal open-water plane without a normal attribute so it shares one water program with streams and sea grids.
 * @param {number} width Metres along x.
 * @param {number} depth Metres along z.
 * @param {number} [widthSegments=1] Pieces along x: more where something is written to each corner.
 * @param {number} [depthSegments=1] Pieces along z.
 * @returns {THREE.PlaneGeometry} The plane, about the origin.
 */
export function waterPlane(width, depth, widthSegments = 1, depthSegments = 1) {
  const geometry = new THREE.PlaneGeometry(width, depth, widthSegments, depthSegments).rotateX(-Math.PI / 2);
  geometry.deleteAttribute('normal');
  return geometry;
}

/**
 * Populate `aBank` visibility weights across a partial open-water sheet.
 * @param {THREE.BufferGeometry} geometry The sheet.
 * @param {(x: number, z: number) => number} shareAt How much of the water is seen at a place, 0 to 1.
 * @returns {THREE.BufferGeometry} The same.
 */
export function partSheet(geometry, shareAt) {
  const pos = geometry.attributes.position,
    bank = new Float32Array(pos.count * 4);
  for (let v = 0; v < pos.count; v++) bank.set([DEEP, shareAt(pos.getX(v), pos.getZ(v)), FAR, FAR], v * 4);
  geometry.setAttribute('aBank', new THREE.BufferAttribute(bank, 4));
  geometry.deleteAttribute('normal');
  return geometry;
}

/**
 * Populate per-vertex bed depths for open-water sheets extending past the baked depth map.
 * @param {THREE.BufferGeometry} geometry The sheet.
 * @param {(vertex: number) => number | undefined} depthAt How deep the bed lies under a corner, metres; nothing for deep water.
 * @returns {THREE.BufferGeometry} The same.
 */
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

/**
 * Clone open-water and stream materials for another land while sharing global lighting, wind and wake uniforms.
 * @param {THREE.ShaderMaterial} waterMat The first land's water.
 * @param {THREE.Texture} depth This land's map of depths.
 * @param {THREE.Vector4} rect The square it covers.
 * @param {number} level Its water's height, metres.
 * @param {object | null} [sea=null] Its sea's own uniforms, if it has a shore.
 * @returns {{ open: THREE.ShaderMaterial, stream: THREE.ShaderMaterial }} The two materials.
 */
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
      variant.uniforms.uPlumeAt = { value: new THREE.Vector4() };
      variant.uniforms.uPlumeSize = { value: new THREE.Vector4(0, 0, 0, 0) }; // of no strength until setSeaPlume
      Object.assign(variant.uniforms, own);
      variant.defines = { SEA: '' };
    }
    trackWaterVariant(waterMat, variant);
    return variant;
  };
  return { open: make(1, sea), stream: make(0) };
}
