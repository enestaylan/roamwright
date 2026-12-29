/**
 * The soil of a ground read from a land's sheet, as steps of the ground's shader: its grain at three scales, blown sand with the wind's
 * ripples on it, dry tussocks, hardpan dried into plates, salt with its ridged crust, bare rock with its scree, and dust running over it in
 * a storm. `sheet-ground.js` lays them in order; each reads what those before it leave.
 *
 * ```js
 * const steps = sheetGrainGLSL() + WIND_RIPPLES + dustVeilGLSL();
 * ```
 *
 * @level matter
 * @need sand with the wind's ripples, dust and dry pans on a wide ground
 * @module
 */

import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';
import { ROCK_RAGGED, bareRockGLSL, rockFootEarthGLSL } from './bare-rock.js';
import { GRAIN_MEAN } from './ground-grain.js';
import { LANTERN_POOL } from './town-streets.js';

/**
 * The tones of a sheet's ground. In linear light: `streetSand`, blown over a town's ways (the ground's own colour where null), `veil`, the
 * dust that a storm runs over it, and `footEarth`, the earth at a rock's foot (null where it is the ground's own, times `footTimes`).
 * `rock` is what the engine's rock colours are multiplied by.
 */
export const SHEET_TONES = Object.freeze({
  rock: [1.3, 0.94, 0.7],
  streetSand: null,
  veil: [0.83, 0.66, 0.42],
  footEarth: null,
  footTimes: [1.35, 1.24, 1.12],
});

// From flight height an open plain's repeated grain is read more softly, so that the land's own tint and cover set the larger pattern.
const PLAIN_MIP = 'float plainMip = 3.5 * smoothstep(300.0, 900.0, length(vViewPosition));\n      ',
  REACHES = 'vec2(vWP.x * 0.52 - vWP.z * 0.854, vWP.x * 0.854 + vWP.z * 0.52) * 0.00173 + 0.3 + (d3.rg - 0.5) * 0.38',
  // warping two differently stretched axes keeps the repeating tile from reading as a square grid from above
  BROKEN_REACHES =
    'vec2(vWP.x * 0.52 - vWP.z * 0.854, vWP.x * 0.854 + vWP.z * 0.52) * vec2(0.0013, 0.0022) + 0.3 + (d3.rg - 0.5) * 0.38 + warp3.yx';

const biasOf = openPlain => (openPlain ? ' + plainMip' : '');

/**
 * The first step: the ground's grain at three scales (`d1`, `d2`, `d3`), and how the ground runs across a pixel.
 * @param {boolean} [openPlain=false] - Whether the land is an open plain, over which the grain must never be seen to repeat.
 * @returns {string} The step's GLSL.
 */
export function sheetGrainGLSL(openPlain = false) {
  const bias = biasOf(openPlain);
  return `/* glsl */
      const float RELIEF = 0.35;
      const float LAMPLIGHT = ${glslFloat(LANTERN_POOL.strength)};                               // how bright a lantern's pool of light is on the ground under it
      const float GRAIN_SOFTER = 1.7;                            // the grain is read this many steps down its smaller copies: its finest speckle, sharp enough on pale sand to lie over the plain as dashes, is left out
      vec3 acrossPixel = ROCK_ACROSS(vWP), downPixel = ROCK_DOWN(vWP);
      vec2 landUv = (vWP.xz - uLandR.xy) * uLandR.zw, spanX = acrossPixel.xz, spanY = downPixel.xz;
      vec2 turned = vec2(vWP.x * 0.8 - vWP.z * 0.6, vWP.x * 0.6 + vWP.z * 0.8);
      vec2 mapDx = dFdx(vMapUv), mapDy = dFdy(vMapUv);
      float mapTexLog = log2(float(textureSize(map, 0).x));
      float mapLog = 0.5 * log2(max(max(dot(mapDx, mapDx), dot(mapDy, mapDy)), 1e-12)) + mapTexLog;
      float wpLog = 0.5 * log2(max(max(dot(spanX, spanX), dot(spanY, spanY)), 1e-12)) + mapTexLog;
      vec2 warp3 = vec2(sin(vWP.z * 0.0013 + vWP.x * 0.0007), cos(vWP.x * 0.0011 - vWP.z * 0.0009)) * 0.18;
      ${openPlain ? PLAIN_MIP : ''}vec3 d3 = textureLod(map, turned * 0.00263 + 0.11 + warp3, max(0.0, wpLog - 8.57${bias})).rgb;
      // from high up a grain is only as many pixels across as would show it repeat, as a weave over the whole land: it goes over into its own mean first, and is read no more
      const vec3 GRAIN_MEAN = ${glslVec3(GRAIN_MEAN)};
      vec3 d1 = GRAIN_MEAN, d2 = GRAIN_MEAN;
      if (mapLog < 4.0) d1 = mix(textureLod(map, vMapUv, max(0.0, mapLog + GRAIN_SOFTER)).rgb, GRAIN_MEAN, smoothstep(2.2, 4.0, mapLog));
      if (mapLog - 2.548 < 4.6) d2 = mix(textureLod(map, ${openPlain ? 'vMapUv * vec2(0.171, 0.213) + 0.37 + warp3' : 'vMapUv * 0.171 + 0.37'}, max(0.0, mapLog - 2.548${bias})).rgb, GRAIN_MEAN, smoothstep(2.8, 4.6, mapLog - 2.548));`;
}

/** The step after the maps are read: the ground's colour `base`, its salt and scree, and how deep the sea lies there. */
export const SHEET_MINERALS = `/* glsl */
      vec3 base = tint.rgb;
      float mineral = (tint.a * 255.0 - 128.0) / 127.0;
      float scree = max(0.0, -mineral); tint.a = max(0.0, mineral);
      vec4 seaDepth = (uShore > 0.5 && (pastEdge || vWP.y < uSea + 5.0)) ? textureLod(uSeaDepth, landUv, 0.0) : vec4(0.0); // reused by SHORE_BED and SHORE_GLSL
#define SHORE_DEPTH_SAMPLE seaDepth`;

/** The step that takes the ground's normal `gWN` from the sheet's slopes. */
export const SHEET_TILT = 'vec2 tilt = slopes.rg * 2.0 - 1.0; gWN = vec3(tilt.x, sqrt(max(1.0 - dot(tilt, tilt), 0.0)), tilt.y);';

/** The step that gives a sheer triangle its own slope, which the sheet's cells are too wide to know, and reads the finest grain. */
export const SHEET_FACES = `/* glsl */
      // The slope map's cells are metres wide: beside a cliff it called a sheer triangle level ground, and grass was drawn out down it.
      // So a sheer triangle that the map does not know of is taken by its own slope, read before the eye: far out in the land a
      // place is known to two millimetres only, more than a pixel close by.
      vec3 faceN = normalize(vOwnN);
      if (uLaid.x > 0.5) gWN = faceN;
      else {
        faceN = normalize(cross(acrossPixel, downPixel)); faceN *= faceN.y < 0.0 ? -1.0 : 1.0;
        gWN = normalize(mix(gWN, faceN, smoothstep(0.32, 0.2, faceN.y) * smoothstep(0.6, 0.8, gWN.y)));   // a cliff's only: on a slope less steep one triangle stood out bare among its neighbours
      }
      float vd = length(vViewPosition), close = 1.0 - smoothstep(6.0, 40.0, vd), nearBy = 1.0 - smoothstep(35.0, 170.0, vd);
      // The finest grain shows only close by and where not grazing; its gradients come from outside the branch for exact filtering.
      vec2 fineUv = vMapUv * 5.3 + 0.21, fineDx = dFdx(fineUv), fineDy = dFdy(fineUv);
      float turf = max(step(0.5, uLaid.x), smoothstep(0.4, 0.55, gWN.y)), fine = turf * close * (1.0 - smoothstep(0.05, 0.2, length(abs(fineDx) + abs(fineDy))));      // a sheer face is rock and needs no ground worked out under it, but for a tel's and a ditch's, which are earth
      vec3 d0 = fine > 0.0 ? textureGrad(map, fineUv, fineDx, fineDy).rgb : vec3(0.0);`;

/**
 * The step that lays the soil's colour: mottled ground, and sand of an even tone, blown over the ways of a town too.
 * @param {object} [options]
 * @param {number[] | null} [options.streetSand] - The sand over a town's ways; the ground's own colour when null.
 * @param {boolean} [options.openPlain=false] - Whether the land is an open plain (see {@link sheetGrainGLSL}).
 * @returns {string} The step's GLSL.
 */
export function sheetSoilGLSL({ streetSand = null, openPlain = false } = {}) {
  const sandTone = streetSand ? glslVec3(streetSand) : 'base',
    bias = biasOf(openPlain);
  return `/* glsl */
      float buried = max(0.0, street.a - street.r - street.g);   // sand over a town's ways: the paving and earth it hides
      float sand = cover.r * (1.0 - street.a) + buried, land = smoothstep(uSea - 0.3, uSea + 0.3, vWP.y);
      diffuseColor.rgb = mix(base, ${sandTone}, buried) * mix(d1 * d2 * d3 * 3.4, vec3(0.8 + 0.3 * d2.r) * (0.88 + 0.24 * d3.g), sand * 0.9);      // loose sand is even in tone; other ground is mottled at three scales
      vec2 macroUv = ${openPlain ? BROKEN_REACHES : REACHES};
      diffuseColor.rgb *= mix(vec3(0.92, 0.92, 0.9), vec3(1.1, 1.04, 0.96), textureLod(map, macroUv, max(0.0, wpLog - 9.175${bias})).r);
      diffuseColor.rgb *= mix(vec3(1.0), 0.62 + 0.62 * d0, fine * (1.0 - 0.5 * sand));
      gTH = (dot(d0, vec3(0.3)) * fine + dot(d1, vec3(0.2))) * (1.0 - 0.6 * sand);
      float flatK = smoothstep(0.72, 0.93, gWN.y);`;
}

/** The step that draws the wind's ripples on sand, across `uWind`, near the eye. */
export const WIND_RIPPLES = `/* glsl */
      if (sand > 0.02 && vd < 40.0) {                            // wind ripples across the wind, a short pace apart
        // Kilometres from the origin a place is known to a millimetre only, and the ripples' slope is taken from pixel to pixel: by
        // the world's own numbers they broke up into short dashes near the eye. So each is counted from the eye, and the eye's own
        // whole turns are left out.
        const vec2 RIPPLE_TURNS = vec2(11.0, 0.87);
        mat2 alongWind = mat2(uWind.x, -uWind.y, uWind.y, uWind.x);
        vec2 turns = alongWind * (vec4(-vViewPosition, 0.0) * viewMatrix).xz * RIPPLE_TURNS + mod(alongWind * cameraPosition.xz * RIPPLE_TURNS, 6.2831853);
        float phase = turns.x + 2.9 * sin(turns.y + d3.g * 4.0) + (d3.r - 0.5) * 3.0;      // crests that wander and fork a little; warped by the fine grain they broke up into dashes
        float resolved = 1.0 - smoothstep(0.8, 2.4, fwidth(phase));                  // fade before successive crests share a pixel
        float ripple = sin(phase) + 0.22 * sin(2.0 * phase - 0.6);
        float exposed = sand * flatK * close * resolved;
        gTH += ripple * exposed * (0.16 + 0.34 * buried);                            // a town's buried ways show their ripples plainly at a walker's height
        diffuseColor.rgb *= 1.0 + (0.04 + 0.1 * buried) * ripple * exposed + (d0.g - 0.5) * fine * (sand * 0.12 + buried * 0.22);
      }`;

/** The step that draws dry tussocks and low thorn where the cover has plants; it leaves `fleck` and `grit`. */
export const DRY_PLANTS = `/* glsl */
      // Dry tussocks, low thorn and gravel: fleck and grit are read only where plants, visible worked fields or close gravel need them.
      vec2 fleckUv = vWP.xz * vec2(0.131, 0.173) + d2.rg * 0.3, turnedUv = turned * 0.37 + 0.31, gritUv = vWP.xz * 2.4 + 0.44;
      float plantsNear = turf * (1.0 - smoothstep(18.0, 70.0, vd)), fleck = 0.0, grit = 0.0; bool hasFleck = false, hasGrit = false;
      if (cover.g * plantsNear > 0.0) {
        fleck = 0.5 * (textureLod(map, fleckUv, max(0.0, wpLog - 2.74)).r + textureLod(map, turnedUv, max(0.0, wpLog - 1.434)).g); hasFleck = true;
        float plants = smoothstep(0.5, 0.62, fleck + cover.g * 0.12) * cover.g * plantsNear;
        if (plants > 0.0) {
          grit = textureLod(map, gritUv, max(0.0, wpLog + 1.263)).g; hasGrit = true;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.7, 0.71, 0.56), vec3(0.94, 0.9, 0.72), grit), plants * 0.7); gTH += plants * 0.3;
        }
      }`;

/** The step that dries hardpan into plates with gravel on them, and salt into wider ones with ridged edges. */
export const DRY_PANS = `/* glsl */
      const float GRAVEL_CYCLES = 14.4;                          // stones to a metre: the grain is read 2.4 times a metre and holds six to a reading
      float gritSpan = length(abs(spanX) + abs(spanY)) * GRAVEL_CYCLES, gritSeen = 1.0 - smoothstep(0.08, 0.22, gritSpan);
      float telK = uLaid.y > 0.5 ? 1.0 : texture2D(uTel, landUv).r;
      float pan = cover.b * smoothstep(0.93, 0.985, gWN.y) * (1.0 - telK), crust = tint.a * flatK;   // a tel is loose debris, and water stands on no slope to dry: no plates there
      float outside = flatK * (1.0 - street.a), town = smoothstep(0.04, 0.3, cover.a) * outside, setts = smoothstep(0.54, 0.9, cover.a) * outside;
      // Pad the gravel guard past visible cutoffs so all four pixels of any active quad hold valid grit for fwidth(grit).
      if (!hasGrit && gritSpan < 0.25 && ((pan > 0.005 && nearBy > 0.005) || town > 0.005)) { grit = textureLod(map, gritUv, max(0.0, wpLog + 1.263)).g; hasGrit = true; }
      float gritW = fwidth(grit);
#define gravelAt(lo, hi) (smoothstep(lo - gritW, hi + gritW, grit) * gritSeen)
      if (max(pan, crust) > 0.02 && nearBy > 0.01) {             // hardpan: a crust dried into plates, with gravel lying on it; salt: wider plates, their edges lifted into pale ridges
        float salty = step(pan, crust); pan *= 1.0 - salty; crust *= salty;
        // plates about 1.3 m across (salt's 2.8 m), warped by the grain at two scales so they are of many sizes
        vec3 cl; vec3 cr = crustCracks(vWP.xz * mix(0.78, 0.36, salty), (d2.rg - 0.5) * 1.6 + (d1.rg - 0.5) * 0.5, cl);
        float stones = gritSeen > 0.0 ? gravelAt(0.6, 0.74) * (1.0 - cr.x - cr.z) : 0.0;
        diffuseColor.rgb *= 1.0 - (0.3 * cr.x + 0.14 * cr.z - 0.07 * cr.y - 0.2 * stones + 0.05) * pan * nearBy;
        gTH += (stones * 0.5 + cl.y * 0.4 - cl.x * 0.8 - cl.z * 0.35) * pan * nearBy;
        // salt: its plates' edges pushed up into pale ridges
        diffuseColor.rgb *= 1.0 + (0.14 * cr.y + 0.08 * cr.x - 0.05) * crust * nearBy; gTH += (cl.x + cl.y) * 0.7 * crust * nearBy;
      }`;

const beddedFaceGLSL =
  stone => `// a level-bedded land's sheer faces: read from the sheet's smoothed slope, which runs on across its triangles, so their
      // edge with the top and the foot follows no triangle and wanders with the grain; and a sheer triangle rock by its own slope
      float edgeGrain = textureLod(map, vWP.xz * 0.037 + vec2(0.61, 0.23), max(0.0, wpLog - 4.756)).g - 0.5;
      vec2 bare = rockShare(gWN.y, 0.68, 0.86, (edgeGrain - 0.21) * 0.2 + ${ROCK_RAGGED}) * land * (1.0 - sand) * (1.0 - rubble) * (1.0 - telK);
      float steep = max(bare.x, smoothstep(0.5, 0.34, faceN.y) * land * (1.0 - sand) * (1.0 - rubble) * (1.0 - telK));
      diffuseColor.rgb = mix(diffuseColor.rgb, ${glslVec3(stone)} * (0.85 + 0.3 * d2.r), steep);
      // and the debris fallen from them, over the sheet's smoothed slope, so the colour's edge at a face's foot leaves the fold
      // of its triangles and wanders with the grain
      float footDebris = smoothstep(0.95, 0.88, gWN.y + edgeGrain * 0.3 + ${ROCK_RAGGED} * 0.7) * (1.0 - steep) * land * (1.0 - sand) * (1.0 - rubble) * (1.0 - telK);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${glslVec3(stone)} * vec3(1.3, 1.36, 1.4) * (0.7 + 0.5 * d2.g), footDebris * 0.7);`;

// Old snow ends on the rock at a ragged edge, not in a haze from one point of the sheet to the next.
const openRockGLSL = (
  { footEarth, footTimes },
  snowy,
) => `vec2 bare = rockShare(gWN.y, 0.58, 0.84, ${ROCK_RAGGED}) * land * (1.0 - sand) * (1.0 - rubble) * (1.0 - telK) * (1.0 - street.a)${snowy ? ` * (1.0 - smoothstep(0.42, 0.6, base.b + ${ROCK_RAGGED} * 0.5))` : ''};
      float steep = bare.x;
      ${rockFootEarthGLSL('(bare.y * 0.6)', footEarth ? glslVec3(footEarth) : `base * ${glslVec3(footTimes)}`)}`;

/**
 * The step that shows bare rock on steep ground, grit underfoot, and the scree under the rock.
 * @param {object} [options]
 * @param {object} [options.tones=SHEET_TONES] - The ground's tones.
 * @param {number[] | null} [options.beddedStone=null] - For a land whose rock lies in level beds and shows on its cliffs alone, the colour
 *   of the stone they are cut in, in linear light: laid over a sheer face before its beds are drawn, so that the cover of its top and
 *   foot, blended from their points across the face's triangles, never shows on the face in teeth.
 * @param {boolean} [options.snowy=false] - Whether old snow lies on its heights, which rock does not show through.
 * @returns {string} The step's GLSL.
 */
export function sheetRockGLSL({ tones = SHEET_TONES, beddedStone = null, snowy = false } = {}) {
  const bedded = !!beddedStone;
  return `/* glsl */
      ${bedded ? beddedFaceGLSL(beddedStone) : openRockGLSL(tones, snowy)}
      // grit and small stones underfoot, the more of them where earth has washed off the rock
      float underfoot = (1.0 - smoothstep(9.0, 30.0, vd)) * (1.0 - steep) * (1.0 - street.a) * (1.0 - 0.7 * sand) * land;
      if (underfoot > 0.02) diffuseColor.rgb *= 1.0 + underfoot * groundGrit(map, vWP.xz, max(smoothstep(0.7, 0.8, d1.g), bare.y) * (1.0 - 0.6 * cover.g), gritSun());
      ${bareRockGLSL('gWN', { bedded, toned: `rock.rgb * ${glslVec3(tones.rock)} + diffuseColor.rgb * 0.12`, ground: '(0.43 + 0.65 * fine) * (1.0 - 0.6 * sand)' })}
      float apron = scree * land * (1.0 - street.a) * (1.0 - rubble) * smoothstep(0.52, 0.84, gWN.y) * (1.0 - smoothstep(${bedded ? '18.0, 50.0' : '22.0, 66.0'}, vd))${bedded ? ' * (1.0 - steep)' : ''};
      if (apron > 0.0) {
        // a level-bedded land lies broad in loose rock: its chips are drawn only close, where they show
        vec2 blocks = talusFragment(vWP.xz, spanX, spanY, 0.47, 0.37), chips = ${bedded ? 'vd > 24.0 ? vec2(0.0) : ' : ''}talusFragment(vWP.zx, spanX.yx, spanY.yx, 0.19, 0.81);
        diffuseColor.rgb *= 1.0 + apron * 0.6 * (blocks.x + chips.x * (1.0 - blocks.y)); gTH += apron * (blocks.y * 0.75 + chips.y * (1.0 - blocks.y) * 0.3);
      }`;
}

/**
 * The step that runs a storm's dust over the ground in long veils down the wind, by `uDust`; it reads the clouds' sheet, `uCloudField`.
 * @param {object} [tones=SHEET_TONES] - The ground's tones.
 * @returns {string} The step's GLSL.
 */
export const dustVeilGLSL = (tones = SHEET_TONES) => `/* glsl */
      if (uDust > 0.01) {      // in a dust storm the sand runs over the ground in long veils, down the wind
        vec2 dw = vec2(dot(vWP.xz, uWind), dot(vWP.xz, vec2(-uWind.y, uWind.x)));
        float veil = texture2D(uCloudField, vec2(dw.x * 0.0023 - uTime * 0.041, dw.y * 0.011)).b * texture2D(uCloudField, vec2(dw.x * 0.0061 - uTime * 0.109, dw.y * 0.027) + 0.4).b;
        diffuseColor.rgb = mix(diffuseColor.rgb, ${glslVec3(tones.veil)}, uDust * smoothstep(0.16, 0.5, veil) * 0.7);
      }`;

/** The step that keeps the foot of a water's bank dark and wet; a sea's shore has its own. */
export const WET_BANK = `/* glsl */
      { float wash = (1.0 - smoothstep(uSea + 0.1, uSea + 0.85, vWP.y + (d2.r - 0.5) * 0.5)) * land * (1.0 - uShore); diffuseColor.rgb *= 1.0 - 0.34 * wash; roughnessFactor = mix(roughnessFactor, 0.3, wash * 0.8); }      // water keeps the foot of its bank dark and wet`;
