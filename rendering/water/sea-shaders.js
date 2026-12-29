/**
 * The shader parts of a sea: its waves, the foam of its surf and the wet sand it leaves.
 *
 * ```js
 * const glsl = seaBody({ surf: [0.1, 0.14, 0.13] }); // a step of the water's fragment shader
 * ```
 *
 * @level matter
 * @need swell, surf and wet sand on a coast
 * @module
 */

import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';
import { SEA_CLIFF_FOOT, SEA_SHINGLE } from './shore-shaders.js';

/** The noise foam is torn by, shared by every water (the sea's surf, a wake) and the beach. */
export const FOAM_GLSL = `/* glsl */
      float seaHash(vec2 cell) { cell = mod(cell, 289.0); return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); }
      float seaNoise(vec2 samplePosition) {
        vec2 cell = floor(samplePosition), blend = fract(samplePosition); blend = blend * blend * (3.0 - 2.0 * blend);
        return mix(mix(seaHash(cell), seaHash(cell + vec2(1.0, 0.0)), blend.x), mix(seaHash(cell + vec2(0.0, 1.0)), seaHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);
      }
      // foam's lace, 0 to 1: threads of foam round holes of clear water, gathered in patches tens of metres across; once the
      // threads would be finer than a pixel, the share of the water they cover (px: metres to a pixel)
      float seaLace(vec2 waterPosition, float elapsedTime, float metresPerPixel) {
        // a thread is about a tenth of a metre wide, the finer net's a third of that: each fades to its share of the water
        // while it is still a pixel or two wide, or it crawls and sparkles as the foam drifts; skip the noise once faded out
        float coarse = 0.2;
        if (metresPerPixel < 0.1) {
          vec2 coarsePosition = waterPosition * 0.55 + vec2(0.07, 0.04) * elapsedTime;
          float coarseNoise = seaNoise(coarsePosition + 1.6 * vec2(seaNoise(coarsePosition * 0.43 - 0.03 * elapsedTime), seaNoise(coarsePosition * 0.43 + 5.2)));
          coarse = mix(0.2, smoothstep(0.72, 0.93, 1.0 - abs(2.0 * coarseNoise - 1.0)), 1.0 - smoothstep(0.03, 0.1, metresPerPixel));
        }
        float fine = 0.08;
        if (metresPerPixel < 0.035) {
          float fineNoise = seaNoise(waterPosition * 1.7 - vec2(0.05, 0.11) * elapsedTime);
          fine = mix(0.08, smoothstep(0.78, 0.95, 1.0 - abs(2.0 * fineNoise - 1.0)), 1.0 - smoothstep(0.01, 0.035, metresPerPixel));
        }
        float gathered = mix(0.35, 1.0, smoothstep(0.3, 0.7, seaNoise(waterPosition * 0.09 + 3.1)));
        return max(coarse, 0.7 * fine) * gathered;
      }`;

/**
 * Shared by the water and the beach, so a breaking wave and the swash it sends up the sand keep time: the swell's phase at
 * the water's edge, and its sets. Positions are measured from the land's corner (uSeaO), so the numbers stay small out here,
 * 14 km from the world's middle.
 */
export const SWELL_GLSL = `/* glsl */
      const float SWELL_W = 0.785;                 // radians a second: a wave comes in every eight seconds
      const float SHOAL_K = 8.0;                   // the swell's phase per root metre of depth: its crests close up as the water shoals
      const float SEA_TAU = 6.2831853;
      // how far a crest is put back along the shore, so the waves break in peaks and sections, never in one line
      float swellShift(vec2 q) { return 1.9 * sin(q.x * 0.0123 + 1.3 * sin(q.y * 0.0171)) + 1.2 * sin(q.y * 0.0219 - q.x * 0.0083 + 2.0); }
      // the swell's phase over the shoals, depth metres deep: a crest where it is a whole turn; at the water's edge (depth 0)
      // a crest is a bore reaching the sand
      float swellPhase(vec2 q, float depth, float t) { return SHOAL_K * sqrt(max(depth, 0.0) + 0.03) + t * SWELL_W + swellShift(q); }
      // the height of the set, 0.48 to 1.08: every seventh wave or so is a big one
      float swellSet(vec2 q, float t) { return 0.78 + 0.3 * sin(t * SWELL_W / 7.0 + (q.x + q.y) * 0.0021); }`;

/**
 * How a ring-shaped mole (a curved breakwater about a harbour, open by a mouth) shelters the water inside it.
 * @typedef {object} MoleShelter
 * @property {number} reach - Metres beyond a mole's ring at which its water stops being reckoned as the harbour's (240).
 * @property {number} among - Metres beyond the ring by which its water is wholly among the moles (120).
 * @property {number} behind - The share of the swell that reaches water behind the mole, away from its mouth (0.35).
 * @property {number} mouthEdge - Radians past the mouth's edge over which the shelter comes on (0.1).
 */
/** The default {@link MoleShelter}. */
export const MOLE_SHELTER = Object.freeze({ reach: 240, among: 120, behind: 0.35, mouthEdge: 0.1 });

/**
 * The sea's own uniforms, and `seaWalls(p)`: how far a point lies from the nearest wall and how far the moles shelter it.
 * Moles are rings about a centre (`uMole`: x, z, radius, the mouth's bearing; `uMoleF`: the turn's sin and cos, half the
 * mouth's angle, in use), quays straight walls (`uQuay`: two ends). Both counts must be at least 1.
 * @param {object} options
 * @param {number} options.moleCount - Places kept for moles.
 * @param {number} options.quayCount - Places kept for quays.
 * @param {number} options.moleReach - Radians either side of straight out to sea that a mole's ring spans.
 * @param {number} options.moleWidth - Metres across a mole's wall.
 * @param {Partial<MoleShelter>} [options.shelter] - How a mole shelters its harbour ({@link MOLE_SHELTER}).
 * @returns {string} GLSL for the water's fragment shader, before its main.
 */
export const seaParameters = ({ moleCount, quayCount, moleReach, moleWidth, shelter = {} }) => {
  const { reach, among, behind, mouthEdge } = { ...MOLE_SHELTER, ...shelter };
  return `/* glsl */
      uniform vec4 uSeaO; uniform vec2 uSwellDir;
      uniform vec4 uMole[${moleCount}], uMoleF[${moleCount}], uQuay[${quayCount}];
      ${SWELL_GLSL}
      // The depth map at uv (its R), weighed between its texels in full. A card weighs one texel against the next in 256 steps,
      // which on a map of many metres to a texel are a hand's breadth of ground each, and set teeth along every crest's line.
      float seaBedAt(vec2 uv) {
        ivec2 last = textureSize(uDepth, 0) - 1; vec2 at = uv * vec2(last + 1) - 0.5, part = fract(at);
        ivec2 a = clamp(ivec2(floor(at)), ivec2(0), last), b = min(a + 1, last);
        return mix(mix(texelFetch(uDepth, a, 0).r, texelFetch(uDepth, ivec2(b.x, a.y), 0).r, part.x), mix(texelFetch(uDepth, ivec2(a.x, b.y), 0).r, texelFetch(uDepth, b, 0).r, part.x), part.y);
      }
      // (metres from p to the face of the nearest mole or quay, the share of the swell the moles let reach p, how far p lies
      // among them: there they, not the city's sheltered water, say how still it is)
      vec3 seaWalls(vec2 p) {
        float d = 1e4, open = 1.0, among = 0.0;
        for (int i = 0; i < ${moleCount}; i++) {
          vec4 F = uMoleF[i];                        // the city's turn (sin, cos), half the mouth's angle, in use
          if (F.w < 0.5) continue;
          vec4 M = uMole[i];                         // centre x, z, radius, mouth
          vec2 rel = p - M.xy; float rMax = M.z + ${glslFloat(reach)};
          if (dot(rel, rel) > rMax * rMax) continue;
          float r = length(rel);
          float a = atan(dot(rel, vec2(F.y, -F.x)), dot(rel, F.xy));   // radians round from straight out to sea
          if (abs(a) > ${moleReach.toFixed(2)}) continue;
          among = max(among, smoothstep(M.z + ${glslFloat(reach)}, M.z + ${glslFloat(among)}, r));
          float pastMouth = abs(a - M.w) - F.z;                        // radians beyond the mouth's edge: below 0 in the mouth
          // to the wall, and from the mouth to the end of it: the wall's own look then gives way over the mouth and not at a line
          d = min(d, length(vec2(r - M.z, max(-pastMouth, 0.0) * r)) - ${(moleWidth / 2).toFixed(1)});
          if (r < M.z) open *= mix(1.0, ${glslFloat(behind)}, smoothstep(0.0, ${glslFloat(mouthEdge)}, pastMouth));   // behind the mole, but for what comes in by its mouth
        }
        for (int i = 0; i < ${quayCount}; i++) {
          vec4 Q = uQuay[i];
          vec2 lo = min(Q.xy, Q.zw) - 62.0, hi = max(Q.xy, Q.zw) + 62.0;
          if (p.x < lo.x || p.x > hi.x || p.y < lo.y || p.y > hi.y) continue;
          vec2 ab = Q.zw - Q.xy, ap = p - Q.xy;
          d = min(d, length(ap - ab * clamp(dot(ap, ab) / dot(ab, ab), 0.0, 1.0)));
        }
        return vec3(max(d, 0.0), open, among);
      }`;
};

/**
 * In the water's main: bends its waves (g) by the swell and gives the white water (rapid) and how churned the water is (surf).
 * Reads the water's own: vW, bed, dep, dist, g, fp, OW, wv, uDepth, uDepthR, uTime.
 */
export const SEA_WAVES = `/* glsl */
        vec2 sq = vW.xz - uSeaO.xy;
        float seaPx = length(fwidth(sq)), seaAfar = smoothstep(0.05, 0.3, seaPx);   // metres to a pixel; and how far that is from near
        vec3 walls = dist < 2500.0 ? seaWalls(vW.xz) : vec3(1e4, 1.0, 0.0);
        float exposed = mix(clamp(1.0 - bed.b * 1.15, 0.0, 1.0), 1.0, walls.z) * walls.y;   // the bed's B is sheltered water (0.84 at most): a harbour lies still
        float setH = swellSet(sq, uTime), offshore = smoothstep(5.0, 7.8, dep);
        // offshore, two trains of long swell running before the wind
        float owSwell0 = OW(0.074), owSwell1 = OW(0.11), swellW = offshore * exposed;
        if (swellW > 0.0) {
          if (owSwell0 > 0.0) g += wv(sq, -uSwellDir, 0.074, 0.85, 0.34 * setH) * (owSwell0 * swellW);
          if (owSwell1 > 0.0) {
            vec2 swell2 = mat2(0.9, 0.435, -0.435, 0.9) * uSwellDir;
            g += wv(sq, -swell2, 0.11, 1.04, 0.18) * (owSwell1 * swellW);
          }
        }
        // over the shoals the crests follow the depth, closing up as it shallows: the phase is SHOAL_K times its root, which
        // spaces them as waves are spaced over a steady slope. Offshore and in still water none of this is worked out.
        float shoals = (1.0 - offshore) * exposed, surf = 0.0, white = 0.0, seaLaceK = 0.0;
        vec2 seaward = -uSwellDir;
        if (shoals > 0.0) {
          vec2 bedUv = uDepthR.xy + vW.xz * uDepthR.zw;                               // (no mipmaps: the level is always 0)
          vec2 eastUv = bedUv + vec2(uDepthR.z * uSeaO.z, 0.0), southUv = bedUv + vec2(0.0, uDepthR.w * uSeaO.z); vec3 beds;
          // near by, where a crest's line is seen, the depth is weighed in full (seaBedAt)
          if (seaPx < 0.06) beds = vec3(seaBedAt(bedUv), seaBedAt(eastUv), seaBedAt(southUv));
          else beds = vec3(bed.r, textureLod(uDepth, eastUv, 0.0).r, textureLod(uDepth, southUv, 0.0).r);
          vec2 deepens = (beds.yz - beds.x) * (10.0 / uSeaO.z);
          float slope = length(deepens), h = seaPx < 0.06 ? max(beds.x * 10.0 - 2.0, 0.0) : max(dep, 0.0);
          float rootH = sqrt(h + 0.03);
          if (slope > 0.002) seaward = deepens / slope;
          float psi = swellPhase(sq, h, uTime);
          float sharp = mix(1.0, 4.5, smoothstep(4.0, 0.8, h));                     // round swell, peaked as it shoals
          float crest = exp(sharp * (cos(psi) - 1.0));
          float dpsi = SHOAL_K * min(slope, 0.25) / (2.0 * rootH);                  // radians a metre, seaward
          float breakAt = (1.6 + 0.6 * sin(sq.x * 0.029 + sq.y * 0.023)) * setH;    // the depth the crests break at: deeper for a set's big waves, and in peaks
          surf = smoothstep(breakAt, breakAt * 0.5, h) * shoals;
          float swellH = 0.3 * setH * shoals * mix(1.0, 0.45, surf) * smoothstep(0.0, 0.3, h);   // a broken wave runs on as a lower bore
          g -= seaward * (swellH * sharp * sin(psi) * crest * min(dpsi, 2.5)) * OW(dpsi * sharp);
          // white water: the lip as a crest curls, the bore it leaves rolling in, and lace torn from it lying between
          if (surf > 0.0) {
            seaLaceK = seaLace(sq + seaward * (uTime * 0.6), uTime, seaPx);
            // measured in metres of water, each no wider than such foam is: over a flat a wave is tens of metres long, and shares of
            // it laid slabs of white with a ruled edge there. It has spent itself on the way over a flat, too, and the crest's line,
            // which follows the depth, has no depth to follow: there it is let go
            float torn = 0.6 * seaNoise(sq * 0.7) + 0.4 * seaNoise(sq * 2.7 + 5.0) - 0.5, turn = max(dpsi, 0.02);
            float behind = fract((psi + 1.5 * turn * torn) / SEA_TAU), waveL = SEA_TAU / turn, back = behind * waveL, ahead = waveL - back;
            float spent = smoothstep(0.012, 0.035, slope), froth = 0.5 + 0.5 * mix(smoothstep(0.25, 0.7, seaNoise(sq * 6.0 + seaward * uTime * 0.4)), 0.6, smoothstep(0.02, 0.08, seaPx));
            white = surf * froth * (spent * (exp(-back / min(0.1 * waveL, 0.9)) * (0.55 + 0.45 * seaLaceK) + exp(-back / min(0.45 * waveL, 4.5)) * seaLaceK * 0.9 + (1.0 - smoothstep(0.0, min(0.08 * waveL, 0.7), ahead)) * 0.5) + 0.45 * seaLaceK * mix(0.4, 1.0, spent));
            // from afar the breakers' white lines, each a pixel or two, come and go along the whole coast at once: there the white
            // water is held at what it is on average over a wave, as the beach's swash is (SHORE_GLSL)
            white = mix(white, surf * (0.085 + 0.745 * seaLaceK), seaAfar);
          }
        }
        // at a mole or a quay's foot: a ring of foam, bursting out as each crest of the swell strikes; a lap of it in a harbour
        if (walls.x < 60.0) {
          if (surf <= 0.0) seaLaceK = seaLace(sq + seaward * (uTime * 0.6), uTime, seaPx);
          float strike = mix(pow(0.5 + 0.5 * cos(-0.074 * dot(uSwellDir, sq) + 0.85 * uTime), 4.0), 0.27, seaAfar);   // its mean, from afar
          float reach = mix(1.2, 13.0, exposed * (0.3 + 0.7 * strike));                // metres the foam spreads from the wall's foot
          float burst = exp(-walls.x / reach) * (0.6 + 0.4 * seaLaceK) * (0.3 + 0.7 * exposed * (0.45 + 0.55 * strike));
          white = max(white, burst + exp(-walls.x / 22.0) * exposed * seaLaceK * 0.8);   // and the lace it leaves spreading round it
        }
        extraRough2 += (0.00032 * (1.0 - owSwell0 * owSwell0) + 0.0002 * (1.0 - owSwell1 * owSwell1)) * offshore * exposed + surf * 0.016;
        rapid = clamp(white, 0.0, 1.0) * mix(1.0, 0.7, 1.0 - OW(1.5));`;

/**
 * The beach's own colour, in the ground's shader as soon as its baked colour (base) is read: the bake fades the foot of the beach into
 * the grey-green of a lake's bed over the 1.6 m about the sea's level, which on the sea's shore laid a green band along every beach.
 * There the sea's bed is drawn instead: the beach's pale sand into the shallows, darkening and greening with weed only as it deepens.
 * Reads vWP, landUv, uLandR, uSea, uShore; sets base, and past the map's edge under the sea tint's salt and cover too. If the caller
 * defines `SHORE_DEPTH_SAMPLE`, it reuses that `vec4` instead of reading `uSeaDepth` again.
 *
 * @param {object} options
 * @param {string} options.lakeBed What the bake has coloured the bed there, as a shader's `vec3`.
 */
export const shoreBed = ({ beach, lakeBed, weed }) => `/* glsl */
      float bedAtSea = uShore > 0.5 && vWP.y < uSea + 1.4 ? smoothstep(0.08, 0.92, (
#ifdef SHORE_DEPTH_SAMPLE
        SHORE_DEPTH_SAMPLE
#else
        texture2D(uSeaDepth, landUv)
#endif
      ).a) : 0.0;
      if (bedAtSea > 0.0) {   // the sea's bed, never a lake's sunk below the sea (the map's A); where a river is handed over to the sea, by as much as it is
        const vec3 BEACH = vec3(${beach.join(', ')}), LAKE_BED = vec3(${lakeBed.join(', ')}), WEED = vec3(${weed.join(', ')});   // palette values in linear light
        const float OFF_MAP_FADE = 150.0;                                               // metres past the map's edge over which its own bed gives way
        float baked = 1.0 - smoothstep(uSea - 0.2, uSea + 1.4, vWP.y);                 // how much of the bed's tone the bake laid here
        float under = uSea - vWP.y;                                                     // metres of water over the bed
        // wet sand in the shallows, weed on the middle slope, and the bed's own tone by 7 m, the plain bed material's
        vec3 seaBed = mix(BEACH * 0.72, mix(LAKE_BED, WEED, 0.4 * (1.0 - smoothstep(4.5, 7.0, under))), smoothstep(1.2, 6.0, under));
        // past the map's edge its maps are read at the edge, so a cape that meets it ran on as a pale band of sand under the sea
        // to the horizon: under water out there the bed takes the tone the bake lays under all the sea, crust and cover none
        vec2 pastUv = max(-landUv, landUv - 1.0);
        float offMap = smoothstep(0.0, OFF_MAP_FADE, max(pastUv.x / uLandR.z, pastUv.y / uLandR.w)) * (1.0 - smoothstep(uSea - 0.3, uSea + 0.3, vWP.y)) * bedAtSea;
        base = mix(base, LAKE_BED, offMap); tint.a *= 1.0 - offMap; cover *= 1.0 - offMap;
        base += (seaBed - LAKE_BED) * baked * bedAtSea;
      }`;

/**
 * The beach, in the ground's shader after its colour and relief are worked out: where the sea meets the sand, the swash runs
 * up and drains back with a band of foam at its front, the sand under it dark and glassy; below the highest reach of a set's
 * swash the sand lies wet, darker and glossier the lower it is, and at that reach a line of the foam's last lace and the wrack
 * it left; shingle in stretches; under shallow water, caustics; and at a cliff's foot wet rock, weed and barnacles.
 *
 * Its contract with the ground's shader, which must declare before it:
 * - varyings and locals: `vWP` (world position), `landUv` (the land's map coordinates), `vd` (metres from the eye), `gWN` (the ground's world normal),
 *   `gTH` (the ground's relief height), and `diffuseColor`, which it changes;
 * - uniforms: `uSea` (the still sea's height), `uTime`, `uLandR` (the land's origin in xy), `uShore` (above 0.5 to draw the
 *   swash), `uSeaDepth` (the water's depth map: B how sheltered, A whether it is sea), `uWind` (a unit vector on the ground),
 *   `uNight` (0 to 1);
 * - functions: those of {@link SWELL_GLSL}, {@link FOAM_GLSL} and `STONES_GLSL` (shore-shaders.js).
 *
 * A shore with no depth map defines `SHORE_EXPOSED` (how open to the swell it is, 0 to 1) first. It declares `shoreGloss`
 * (glassy) and `shoreDamp` (wet), 0 to 1, for the roughness that follows, and `shoreLean`, to be added to the ground's world
 * normal: the pebbles' sides.
 */
export const SHORE_GLSL = `/* glsl */
#define SWASH_RUN 11.0 // metres of sand at most that a wave runs up
#ifndef SHORE_EXPOSED
#ifdef SHORE_DEPTH_SAMPLE
#define SHORE_EXPOSED clamp(1.0 - (SHORE_DEPTH_SAMPLE).b * 1.15, 0.0, 1.0)
#define SHORE_AT_SEA ((SHORE_DEPTH_SAMPLE).a > 0.5)
#else
#define SHORE_EXPOSED clamp(1.0 - texture2D(uSeaDepth, landUv).b * 1.15, 0.0, 1.0)
#define SHORE_AT_SEA (texture2D(uSeaDepth, landUv).a > 0.5)
#endif
#else
#define SHORE_AT_SEA true
#endif
      float shoreGloss = 0.0, shoreDamp = 0.0; vec3 shoreLean = vec3(0.0);
      float rise = vWP.y - uSea;                                  // metres above the still sea
      if (uShore > 0.5 && rise < 1.0 && rise > -0.3 && SHORE_AT_SEA) {   // the sea's swash, never on a lake's bed sunk below it
        // the swash's marks fade out over the last of the block, under the still sea, rather than stop at a line along the shore
        vec3 dry = diffuseColor.rgb; float flatTH = gTH, inSwash = smoothstep(-0.3, -0.1, rise);
        vec2 sq = vWP.xz - uLandR.xy;
        float exposed = SHORE_EXPOSED, px = length(fwidth(sq));    // metres to a pixel
        // seen from afar the swash's running edge is a pixel or less across and its sheet sweeps metres of sand at a time:
        // there its edge is softened and the sheet held nearer its average, so the coast does not pulse
        float afar = smoothstep(0.05, 0.3, px);
        float setH = swellSet(sq, uTime);
        // the sand's own slope, so that foam is measured in metres along it: on a flat beach a few centimetres' rise is metres of
        // sand, and a band of foam so many centimetres high lay there as a wide grey slab
        float slope = clamp(length(gWN.xz) / max(gWN.y, 0.2), 0.02, 0.7);
        // how high the swash climbs: a lap of a few centimetres in a harbour, and never more than its run's worth of flat sand
        float runUp = min(0.05 + 0.42 * setH * exposed, 0.03 + SWASH_RUN * slope);
        float turns = swellPhase(sq, 0.0, uTime) / SEA_TAU, tau = fract(turns);  // how far through its wave: 0 as the bore reaches the sand
        float up = tau < 0.3 ? 1.0 - (1.0 - tau / 0.3) * (1.0 - tau / 0.3) : 1.0 - pow((tau - 0.3) / 0.7, 1.4);   // a quick rush up, a slow drain back
        // each wave runs up in tongues of its own, some metres apart, that part as it climbs and are gone where it turns
        vec2 tongue = vec2(3.7, 9.1) * mod(floor(turns), 61.0);
        float tongues = 0.62 * seaNoise(sq * 0.23 + tongue) + 0.28 * seaNoise(sq * 0.7 - tongue) + 0.1 * seaNoise(sq * 2.6 + tongue) - 0.5;
        float ragged = min(1.7 * runUp, 2.6 * slope) * tongues, still = min(0.03, 0.8 * slope) * (seaNoise(sq * 0.31) - 0.5) - 0.02;
        float crest = runUp + ragged, front = crest * up + still, fw = fwidth(rise) + min(0.003, 0.03 * slope) + 0.06 * afar * runUp;
        float sheet = 1.0 - smoothstep(front - fw, front + fw, rise);                 // the sheet of water as it is now; the foam rides its front
        float film = mix(sheet, 1.0 - smoothstep(-0.02, runUp * 0.75, rise), afar * 0.85);   // and as it darkens the sand: from afar, the time it covers it
        float lace = seaLace(sq, uTime, px);
        ${SEA_SHINGLE}
        // a lip of froth rides the front up the sand, a hand or two across and torn, with lace drawn out for a few metres behind it;
        // as the water drains the lace thins, and at the wave's highest the lip is left lying as a thin line until the next comes.
        // It gathers over the wave's first moments: the waves come in by sections along the shore, and where one section's wave
        // begins beside the last of its neighbour's the foam would else stop at an upright edge
        float rush = smoothstep(0.0, 0.09, tau) * (1.0 - smoothstep(0.15, 0.6, tau));
        float behind = (front - rise) / slope, alongPx = fw / slope;                 // metres of sand
        float torn = 0.55 * seaNoise(sq * 3.1 + tongue) + 0.45 * seaNoise(sq * 8.0 - tongue), lip = (0.08 + 0.3 * rush) * (0.2 + 1.5 * torn);
        float edge = sheet * (1.0 - smoothstep(lip * 0.5, lip + alongPx, behind)) * (0.3 + 0.7 * torn) * (0.25 + 0.75 * rush) * smoothstep(0.0, 0.09, tau);
        float trail = sheet * lace * (rush * exp(-max(behind, 0.0) / 1.9) + 0.3 * (1.0 - rush) * exp(-max(behind, 0.0) / 3.5)) * smoothstep(-0.25, -0.05, rise);
        float left = (1.0 - smoothstep(0.03, 0.09 + alongPx, abs(rise - crest - still) / slope)) * smoothstep(0.3, 0.42, tau) * (1.0 - smoothstep(0.5, 0.95, tau)) * smoothstep(0.35, 0.6, torn);
        float stranded = max(trail, 0.7 * left);
        // from afar the foam riding up and down the sand is a white line sweeping the beach every eight seconds, which reads as the
        // whole coast flickering: there it is held at where it lies on average, a faint band over the swash's middle
        float meanFoam = exp(-abs(rise - 0.5 * runUp) / max(0.4 * runUp, fw)) * (0.15 + 0.15 * lace);
        float foam = clamp(mix(max(edge, stranded), meanFoam, afar) * (0.3 + 0.7 * exposed), 0.0, 1.0);
        // the tide line: as high as a set's big waves reach, ragged along the shore; the sand below it is wet, darkest and
        // glossiest at the bottom, and glassy for a moment where the backwash has just drained off it
        float reach = 0.07 + 0.46 * exposed * (0.9 + 0.2 * seaNoise(sq * 0.045)) + 0.09 * (seaNoise(sq * 0.11 + 7.0) - 0.5) + 0.03 * (seaNoise(sq * 0.6) - 0.5);   // meandering
        float wet = 1.0 - smoothstep(reach - 0.1, reach + fw, rise), low = 1.0 - smoothstep(0.0, reach, rise);
        float drained = (1.0 - smoothstep(front, front + min(0.1, 3.0 * slope), rise)) * (1.0 - sheet) * (1.0 - rush) * (1.0 - afar);
        // the foot of the beach is already the wet sand of the bed (SHORE_BED): darkened again here, and again under the still sea,
        // it lay along every shore as a dark outline between the dry sand and the shallows, metres wide on a gentle beach
        float notUnder = smoothstep(-0.15, 0.05, rise);
        diffuseColor.rgb *= 1.0 - wet * mix(0.08, 0.16, low) * notUnder;
        shoreDamp = wet * mix(0.6, 1.0, low);
        // the foam's last reach: a line of its dried lace a hand wide, with dark wrack caught in it, gone to a faint line
        // before it is finer than a pixel
        // (measured across the sand, not up it: on a flat beach the rise hardly changes from pixel to pixel however far off)
        float lineW = 0.012 + fw, atLine = exp(-abs(rise - reach - 0.01) / lineW), sharpLine = (1.0 - smoothstep(0.012, 0.04, fw)) * (1.0 - smoothstep(0.02, 0.06, px));
        float wrack = smoothstep(0.66, 0.82, seaNoise(sq * 6.5 + 3.0)) * smoothstep(0.4, 0.7, seaNoise(sq * 0.5)) * sharpLine;   // in flecks, gathered in stretches
        float dried = atLine * mix(0.35, 0.4 + 0.6 * smoothstep(0.1, 0.5, seaLace(sq * 1.7, 0.0, px * 1.7)), sharpLine) * exposed;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.69, 0.64), dried * 0.75);
        diffuseColor.rgb *= 1.0 - atLine * wrack * 0.45 * exposed;
        diffuseColor.rgb *= 1.0 - 0.14 * film * notUnder;          // sand under a sheet of water is darker,
        shoreGloss = max(film, drained * 0.7);                     // and glassy, and so for a moment where it has drained
        gTH *= 1.0 - 0.7 * film - 0.25 * wet;                      // water smooths the grain over
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.8, 0.78), foam);
        diffuseColor.rgb = mix(dry, diffuseColor.rgb, inSwash);
        gTH = mix(flatTH, gTH, inSwash);
        shoreGloss *= inSwash;
        shoreDamp *= inSwash;
      }
      ${SEA_CLIFF_FOOT}
      // the bed under the shallows: ripples the waves raise in the sand, running along the shore a hand's breadth high, and the
      // sun's light gathered by the waves into a moving net; each gone before it is finer than a pixel
      if (uShore > 0.5 && rise < 0.05 && rise > -4.5 && vd < 70.0 && SHORE_AT_SEA) {
        vec2 sq = vWP.xz - uLandR.xy, down = length(gWN.xz) > 0.004 ? normalize(gWN.xz) : uWind;   // down the bed's slope: out to sea
        float across = dot(sq, down), along = dot(sq, vec2(-down.y, down.x));
        float phase = across * 8.5 + 1.8 * sin(along * 0.9 + across * 0.3) + 0.9 * sin(along * 2.3 - across * 0.5);
        float seenR = (1.0 - smoothstep(0.4, 1.2, fwidth(phase))) * (1.0 - smoothstep(30.0, 70.0, vd)) * smoothstep(0.02, 0.4, -rise);
        float ripple = sin(phase) + 0.3 * sin(2.0 * phase + 1.1);
        gTH += ripple * seenR * 0.2;
        diffuseColor.rgb *= 1.0 + 0.07 * ripple * seenR;                // silt settles in the troughs
        vec2 cq = sq * 0.9;
        float lines = abs(sin(cq.x + sin(cq.y * 1.3 + uTime * 0.9)) + sin(cq.y * 1.1 + sin(cq.x * 0.8 - uTime * 0.7)));
        float lines2 = abs(sin(cq.x * 1.7 - cq.y * 0.6 + sin(cq.y * 1.9 - uTime * 1.1)) + sin(cq.y * 1.5 + cq.x * 0.4 + sin(cq.x * 1.4 + uTime * 0.8)));
        float caustic = (1.0 - smoothstep(0.0, 0.3, lines)) + (1.0 - smoothstep(0.0, 0.3, lines2)) * 0.7;
        float seenC = (1.0 - smoothstep(0.05, 0.15, length(fwidth(cq)))) * smoothstep(0.03, 0.3, -rise) * (1.0 - smoothstep(1.5, 4.5, -rise));
        diffuseColor.rgb *= 1.0 + caustic * seenC * 0.55 * (1.0 - uNight);
      }`;

/**
 * The colour of a sea's water. Linear RGB.
 * @typedef {object} SeaWater
 * @property {[number, number, number]} absorption - What a metre of the water takes out of each channel (Beer-Lambert).
 * @property {[number, number, number]} shallow - The water's own colour where its bed shows through, by the lake's light.
 * @property {[number, number, number]} surf - The colour of water churned white by surf.
 */
/** The default {@link SeaWater}: a clear green-blue coastal sea. */
export const SEA_WATER = Object.freeze({ absorption: [0.56, 0.24, 0.19], shallow: [0.032, 0.152, 0.144], surf: [0.11, 0.15, 0.14] });

/**
 * In the water's main: the sea's body colour, by Beer-Lambert absorption over the slanted `opticalPath`, plus surf aeration.
 * @param {Partial<SeaWater>} [water]
 * @returns {string}
 */
export const seaBody = (water = {}) => {
  const { absorption, shallow, surf } = { ...SEA_WATER, ...water };
  return `/* glsl */
        vec3 seaTransmittance = exp(-${glslVec3(absorption)} * opticalPath);
        body = mix(uDeep, ${glslVec3(shallow)} * uLum, seaTransmittance);
        vec3 plume = seaPlume();
        if (plume.z > 0.0001) {
          float reach = plume.x, side = plume.y;
          // The outflow meanders. Different stretches of its two flanks entrain different amounts of clear water.
          vec2 drift = vec2(reach * 11.0 - uTime * 0.004, side * 1.8);
          float billow = seaNoise(drift + vec2(4.7, 8.1)) - 0.5;
          side -= 0.19 * sin(reach * 10.0) + 0.56 * billow;
          float station = 4.2 * reach + 0.13 * sin(17.0 * reach) + (side > 0.0 ? 0.34 : 0.0) - uTime * 0.0018;
          float cell = floor(station), flank = sign(side);
          float shear = seaHash(vec2(cell + 1.0, flank));
          float core = 0.75 + 0.27 * shear;
          vec2 rim = vec2((fract(station) - 0.5) * 1.8, abs(side) - core);
          float turn = (1.1 + 1.5 * shear + 0.2 * sin(cell + uTime * 0.032))
                     * (1.0 - smoothstep(0.0, 0.6 + 0.23 * shear, length(rim)));
          float folded = core + dot(rim, vec2(sin(turn), cos(turn)));
          // Streaks follow the folded interface. They and the fold are kept gentle: one water passes into the other over
          // tens of metres, and no eddy ends in a line.
          float streak = seaNoise(vec2(reach * 24.0 - uTime * 0.012, folded * 5.0 + 2.6 * billow));
          float front = folded + 0.1 * (streak - 0.5);
          float load = 1.0 - smoothstep(0.3, 1.24, front);
          // silt hangs all through a harbour's still shallows: no eddy brings the clear sea to a quay
          load = max(load, bed.b * (1.0 - 0.45 * smoothstep(1.0, 8.0, waterline))) * plume.z * (0.76 + 0.24 * streak);
          // Suspended grains return the light falling into the water. In a dark sky the background
          // sea still supplies the body colour, with just the sediment contrast the moon can reveal.
          vec3 incident = min(vec3(1.0), uZenith + uSunCol * max(uSunDir.y, 0.0));
          body = mix(body, uPlumeColor * uLum * (0.87 + 0.16 * streak), load * incident);
        }
        body = mix(body, ${glslVec3(surf)} * uLum, surf * 0.45);`;
};
/**
 * In the water's main: how much of the bed the sea hides: clearer in the shallows by the same absorption, and opaque by 7.8 m
 * of water so that the edge of a submerged bed drawn to 9 m never shows through from the air.
 *
 * @returns {string}
 */
export const seaOpacity = () => `/* glsl */
        opacity = mix(0.06, 0.95, 1.0 - dot(seaTransmittance, vec3(0.2, 0.5, 0.3)));
        opacity = mix(opacity, 1.0, smoothstep(6.0, 7.8, waterline));`;

const glslStretch = ([along, across]) =>
  along === across ? `vec2(${glslFloat(along)})` : `vec2(${glslFloat(along)}, ${glslFloat(across)})`;
const glslAcross = across => (across < 0 ? `-pileRow.z * ${glslFloat(-across)}` : `pileRow.z * ${glslFloat(across)}`);

/**
 * Generates the GLSL snippet for water ripples around rows of pier/jetty piles (`uPileRows`), returning an empty string
 * when no pile rows are configured so materials without piles compile no loop.
 * @param {object|null} options Pile-row shader options (`PileRowsOptions`).
 * @returns {string}
 */
export function pileRowsGlsl(options) {
  if (!options) return '';
  const { rows, along, halfWidth, firstPile, pitch, pairs, gap, pileRange, spots = [], reach = 160, strength = 0.19 } = options;
  const spotLines = spots.map(
    spot =>
      `            pileRipples += ripple(q - vec2(${glslFloat(spot.along)}, ${glslAcross(spot.across)}), ${glslStretch(spot.stretch)}, ${glslFloat(spot.range)}, ${glslFloat(spot.phase)});\n`,
  );
  return `        if (uHasDepth > 0.5 && dist < ${glslFloat(reach)}) {
          vec2 pileRipples = vec2(0.0);
          for (int i = 0; i < ${rows}; i++) {
            vec4 pileRow = uPileRows[i]; vec2 d = vec2(cos(pileRow.w - 10.0), sin(pileRow.w - 10.0)), r = vW.xz - pileRow.xy, q = vec2(dot(r, d), d.x * r.y - d.y * r.x);
            if (pileRow.w < 0.5 || abs(q.y) > ${glslFloat(halfWidth)} || q.x < ${glslFloat(along[0])} || q.x > ${glslFloat(along[1])}) continue;
            float pile = clamp(floor((q.x - ${glslFloat(firstPile)}) / ${glslFloat(pitch)} + 0.5), 0.0, ${glslFloat(pairs - 1)});
            pileRipples += ripple(q - vec2(${glslFloat(firstPile)} + ${glslFloat(pitch)} * pile, sign(q.y) * ${glslFloat(gap)}), vec2(1.0), ${glslFloat(pileRange)}, pile);
${spotLines.join('')}          }
          g += pileRipples * ${glslFloat(strength)} * OW(8.0);
        }
`;
}
