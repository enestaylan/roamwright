/**
 * The ground past the edge of a land's sheet, as steps of the ground's shader. A map read past its edge repeats its last texel to the
 * horizon, as streaks; these blur it, let its tones wander aside, and give the ground over to the look the land has along its edge, to a
 * belt of dunes, or to its beach where the edge is a shore.
 *
 * ```js
 * const step = outerCountryGLSL({ farmsTo: [26, 48], woodsTo: [90, 170], hasIce: false });
 * ```
 *
 * @level matter
 * @need a land that goes on past the edge of its map, and does not end in streaks
 * @module
 */

import * as THREE from 'three';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';

/** The strand along the dunes' shore, in linear light. */
export const EDGE_TONES = Object.freeze({ strand: [0.75, 0.65, 0.44] });

/** How the look of a land's border is read: within so many points of it, at every so many, so many metres clear of the sea. */
export const EDGE_LOOK = Object.freeze({ within: 48, step: 6, dry: 6 });

/**
 * The step that reads the sheet's maps: `tint`, `cover` and `slopes`, blurred past its edge, with `past`, how far past it a place lies.
 * @param {boolean} [isOpenPlain=false] - Whether the plain runs on for miles: the edge is blurred more, the further out.
 * @returns {string} The step's GLSL.
 */
export function sheetMapsGLSL(isOpenPlain = false) {
  // over an open plain the edge's clamped tint would repeat the same stripes all the way to the horizon
  const blur = isOpenPlain ? 'inlandPast * (7.5 + 2.5 * smoothstep(0.12, 0.6, past))' : 'inlandPast * 7.5';
  return `/* glsl */
      vec2 pastUv = max(vec2(0.0), max(-landUv, landUv - 1.0)); float past = length(pastUv); bool pastEdge = past > 0.0;
      vec2 pastWave = vec2(sin(vWP.z * 0.0113 + vWP.x * 0.0041) + 0.5 * sin(vWP.z * 0.029 - vWP.x * 0.017 + 1.7), sin(vWP.x * 0.0107 - vWP.z * 0.0047 + 0.9) + 0.5 * sin(vWP.x * 0.031 + vWP.z * 0.013)); // past the window the border's tones wander aside as they run out, so a beach that crosses it draws no straight band
      vec2 tintUv = landUv + pastWave * 0.011 * smoothstep(0.0, 0.035, past);
      vec4 tint = texture2D(uTint, tintUv), cover = texture2D(uCover, tintUv);
      vec4 slopes = texture2D(uSlope, landUv);
      if (pastEdge) {                                            // past the window: blur and wander the clamped border laterally so bright border patches never extrude as straight streaks
        float inlandPast = smoothstep(uSea + 2.0, uSea + 8.0, vWP.y) * smoothstep(0.0, 0.14, past);
        if (inlandPast > 0.0) {
          float edgeLod = ${blur}, inset = min(0.35, exp2(edgeLod) / 512.0 * 0.5);
          vec2 edgeUv = clamp(landUv + (d3.rg - 0.5) * 0.22 * inlandPast, inset, 1.0 - inset);
          tint = mix(tint, textureLod(uTint, edgeUv, edgeLod), inlandPast);
          cover = mix(cover, textureLod(uCover, edgeUv, edgeLod), inlandPast);
        }
        float pastFade = 1.0 - smoothstep(0.0, 0.06, past);
        slopes.rg = mix(vec2(0.5), slopes.rg, pastFade);         // flatten border normals outward so edge hills never cast straight bands
        slopes.b *= pastFade;                                    // irrigated fields end cleanly at the window border
      }`;
}

/**
 * The step that gives `base`, the ground's colour, and its cover over to what lies past the edge.
 * @param {object} options
 * @param {number[]} options.seaBed - The tone the sheet has under the sea, in linear light.
 * @param {number} options.wet - How much darker the sea leaves its strand, 0 to 1.
 * @param {{ strand: number[] }} [options.tones=EDGE_TONES] - The colour of the dunes' strand.
 * @returns {string} The step's GLSL.
 */
export function sheetEdgeGLSL({ seaBed, wet, tones = EDGE_TONES }) {
  const bed = glslVec3(seaBed);
  return `/* glsl */
      vec3 outerTone = mix(${bed}, uOuterLook.rgb, smoothstep(uSea - 0.2, uSea + 1.4, vWP.y)); // the country's tone on land; under the sea the bed's, as the sheet has it
      if (uShore > 0.5 && pastEdge) {                            // past the edge, where the edge is sea, the ground is another land's or this one come out again: the edge's bed is no tone for it
        float across = smoothstep(0.02, 0.2, seaDepth.r) * smoothstep(0.0, 0.014 + 0.003 * (pastWave.x + pastWave.y), past); // not at once, or the border shows as a ruled line; and from the strand's foot: the edge's beach, read on outward, would lie over it as a pale band
        base = mix(base, outerTone, across); cover *= 1.0 - across; tint.a *= 1.0 - across; scree *= 1.0 - across;
      }
      float rimOut = 0.0;
      if (uRim > 0.5) {                                          // a sheet that lies past another's western edge: over a reach that wanders along each border, its north, west and south rims take on the look the outer land has there, so the two sheets meet with no straight seam
        float inX = landUv.x / uLandR.z, inZ = min(landUv.y, 1.0 - landUv.y) / uLandR.w;
        float reachX = 380.0 + 150.0 * sin(vWP.x * 0.0019 + 1.3) + 70.0 * sin(vWP.x * 0.0053 + 0.4) + 30.0 * sin(vWP.x * 0.013 + 2.1);
        float reachZ = 380.0 + 150.0 * sin(vWP.z * 0.0019 + 0.7) + 70.0 * sin(vWP.z * 0.0053 + 2.4) + 30.0 * sin(vWP.z * 0.013 + 0.9);
        rimOut = 1.0 - smoothstep(0.0, reachX, inZ) * smoothstep(0.0, reachZ, inX);
      }
      bool westDesert = uDesert.w > 0.5 && (uRim > 0.5 || (pastEdge && vWP.x < uLandR.x));
      float pastOut = pastEdge ? smoothstep(westDesert ? 0.002 : 0.004, westDesert ? 0.035 : 0.055 + 0.014 * (pastWave.x + pastWave.y), past) : rimOut;
      float dzDesert = abs(vWP.z - uDesert.x);
      float farDune = westDesert ? (1.0 - smoothstep(uDesert.y, uDesert.z, dzDesert)) : 0.0;
      if (pastOut > 0.0) {                                       // feather clamped border texels (or such a sheet's outer rims) into the outer land tone (or the dune belt's sand) so no edge streaks run to the horizon
        float inBed = westDesert ? (1.0 - smoothstep(uDesert.y - 220.0, uDesert.y, dzDesert)) : 0.0;
        vec3 outerBase = westDesert ? mix(uOuterLook.rgb, uDesertTone, 0.34) : outerTone;
        vec3 farTone = mix(outerBase, uDesertTone * mix(1.0, 0.9, inBed), farDune);
        float outerSand = westDesert ? max(farDune, 0.44) : farDune;
        if (westDesert) {                                        // pale sandy strand along the wandering northern coast
          float strand = smoothstep(uSea + 3.6, uSea + 0.25, vWP.y) * smoothstep(uSea - 1.2, uSea - 0.1, vWP.y);
          farTone = mix(farTone, ${glslVec3(tones.strand)}, strand * 0.85);
          outerSand = max(outerSand, strand * 0.9);
        }
        base = mix(base, farTone, pastOut); cover.r = mix(cover.r, outerSand, pastOut); cover.g = mix(cover.g, westDesert ? 0.0 : uOuterLook.a, pastOut); cover.ba *= 1.0 - pastOut; tint.a *= 1.0 - pastOut; scree *= 1.0 - pastOut;
      }
      if (pastEdge && vEdgeTone.r > 0.0) {                       // near a shore the land's own colours go on past the edge from its first metre, so a strand crosses it in one tone; the sea's bed under them by the height, as the bake lays it
        float ownTone = vEdgeTone.r * smoothstep(0.0, 0.003, past), dry = smoothstep(uSea - 0.2, uSea + 1.4, vWP.y);
        vec3 strandTone = vEdgeTone.gba * (vEdgeTone.gba * (vEdgeTone.gba * 0.3053 + 0.6822) + 0.0125) * (1.0 - ${glslFloat(wet)} * smoothstep(uSea + 0.9, uSea + 0.1, vWP.y));
        base = mix(base, mix(${bed}, strandTone, dry), ownTone); cover = mix(cover, vec4(vEdgeCover.rgb * dry, 0.0), ownTone);
        tint.a *= 1.0 - ownTone; scree *= 1.0 - ownTone;
      }`;
}

/** The step that turns the ground's normal `gWN` from the sheet's slopes to the mesh's own, past the edge. */
export const SHEET_EDGE_NORMAL = `/* glsl */
      if (pastEdge || rimOut > 0.0) { // outside the sheet (or on such a sheet's outer rims), hand off to outer mesh normals and clear clamped border streaks on edgeFade lands
        float pastM = max(pastUv.x / uLandR.z, pastUv.y / uLandR.w);
        vec3 outerN = normalize(vOwnN);
        if (farDune > 0.01) { // gentle dune-scale sand swells in the dune belt
          vec2 du = vec2(d3.r - 0.5, d3.g - 0.5) * 0.24 * farDune;
          outerN = normalize(vec3(outerN.x + du.x, outerN.y, outerN.z + du.y));
        }
        gWN = normalize(mix(gWN, outerN, pastEdge ? smoothstep(0.0, 220.0, pastM) : rimOut));
      }`;

const ICE_NOISE = `/* glsl */
      float ofHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ofNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(ofHash(i), ofHash(i + vec2(1.0, 0.0)), f.x), mix(ofHash(i + vec2(0.0, 1.0)), ofHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }`;

/**
 * Declares `outerIce(place, turf)`, an ice field past the edge: whole within most of its radius, then through its last third breaking into
 * floes, then drifts in the turf's hollows, so that it ends ragged on the grass and never along a line.
 * @param {object} ice
 * @param {number} ice.x - The middle of the field, metres.
 * @param {number} ice.z - And its z.
 * @param {number} ice.r - Its radius, metres.
 * @param {number[]} ice.tone - Its colour, in linear light.
 * @returns {string} The declaration.
 */
export const outerIceGLSL = ({ x, z, r, tone }) => `${ICE_NOISE}
      vec3 outerIce(vec2 p, vec3 turf) {
        float d = length(p - vec2(${glslFloat(x)}, ${glslFloat(z)})) / ${glslFloat(r)};
        float broken = 0.55 * ofNoise(p * 0.004 + 2.3) + 0.3 * ofNoise(p * 0.013 + 5.1) + 0.15 * ofNoise(p * 0.041 + 8.7);
        float k = smoothstep(1.0, 0.62, d + (broken - 0.5) * 0.5);
        float drift = smoothstep(0.62, 0.7, ofNoise(p * 0.021 + 4.4)) * (1.0 - smoothstep(0.95, 1.3, d));
        vec3 ice = ${glslVec3(tone)} * (0.9 + 0.14 * ofNoise(p * 0.011 + 1.7));
        return mix(turf, ice, max(k, drift * 0.8));
      }`;

/**
 * The step that lays a wild country over the tone past the edge.
 * @param {object} options
 * @param {number[]} options.farmsTo - Metres over the sea at which the last farms thin out, and are gone.
 * @param {number[]} options.woodsTo - And the last of the country: above it the land runs on in its own tone.
 * @param {boolean} options.hasIce - Whether `outerIce` lies over it.
 * @returns {string} The step's GLSL.
 */
export function outerCountryGLSL({ farmsTo, woodsTo, hasIce }) {
  const band = ([from, to]) => `(1.0 - smoothstep(uSea + ${glslFloat(from)}, uSea + ${glslFloat(to)}, vWP.y))`;
  return `/* glsl */
      if (pastOut > 0.0 && !westDesert) {
        float outerK = pastOut * smoothstep(uSea + 2.0, uSea + 6.0, vWP.y) * ${band(woodsTo)};
        if (outerK > 0.0) base = mix(base, wildCountry(vWP.xz, base, length(abs(spanX) + abs(spanY)), ${band(farmsTo)}), outerK);${
          hasIce ? '\n        base = mix(base, outerIce(vWP.xz, base), pastOut * smoothstep(uSea + 2.0, uSea + 6.0, vWP.y));' : ''
        }
      }`;
}

/**
 * Reads the look of a land along its border: its mean tone there and its share of grass, for `uOuterLook`.
 * @param {{ stride: number, heights: Float32Array, colors: Uint8Array, cover: Uint8Array, worked?: Uint8Array }} sheet - The land's sheet:
 *   its points along a side, heights, colours in sRGB, covers (the second is grass) and worked ground.
 * @param {object} options
 * @param {number} options.waterLevel - The sea's level, metres.
 * @param {boolean} [options.isGreen=false] - Whether the land's own ground is its grass, not its ice or its rock.
 * @returns {THREE.Vector4 | null} The tone in linear light and the share of grass; null where all the border is sea or fields.
 */
export function borderLook({ stride, heights, colors, cover, worked }, { waterLevel, isGreen = false }) {
  const sum = [0, 0, 0, 0],
    { within, step, dry } = EDGE_LOOK;
  let weight = 0;
  for (let j = 0; j < stride; j += step)
    for (let i = 0; i < stride; i += step) {
      const k = j * stride + i;
      if (Math.min(i, j, stride - 1 - i, stride - 1 - j) > within || heights[k] < waterLevel + dry) continue;
      if (worked?.[k * 2]) continue; // a field is no country's tone
      const share = isGreen ? cover[k * 4 + 1] / 255 : 1;
      weight += share;
      for (let c = 0; c < 3; c++) sum[c] += share * colors[k * 3 + c];
      sum[3] += share * cover[k * 4 + 1];
    }
  if (!weight) return null;
  const [r, g, b, grass] = sum.map(v => v / weight / 255),
    tone = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
  return new THREE.Vector4(tone.r, tone.g, tone.b, grass);
}
