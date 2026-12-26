/**
 * The look of watered fields (flooded, sprouting, ripe, fallow) on the ground's material, parcel by parcel.
 *
 * ```js
 * const surface = createIrrigatedFieldSurface({ cities: 2, worldSeed: 7 });
 * ```
 *
 * @level part
 * @need watered fields drawn on the ground, flooded, sprouting, ripe or fallow
 * @module
 */

import * as THREE from 'three';
import { SRGB2LIN } from '../../math/numbers/color.js';
import { IRRIGATED_FIELDS } from '../../geometry/plants/irrigated-fields.js';
import { fieldSurfaceGLSL } from './field-surface.js';
import { glslFloat, vec3Expr } from '../gpu/glsl-literal.js';
import { worldNoiseGLSL } from '../materials/world-noise-glsl.js';

/**
 * The look of an irrigated field's ground, beyond {@link geometry/plants/irrigated-fields!IRRIGATED_FIELDS | IRRIGATED_FIELDS}: a parcel's edge is soft over this many pixels, or
 * this many metres where that is more; the metres a pixel spans across the parcels (and along them) from which they give way to
 * the ground's own baked colour, and at which they are gone; the metres farther than any canal; the radius of the watered basin a
 * palm stands in; how many times the horizon's colour the sky a canal mirrors at a grazing look; and how far the lines between
 * rain-fed parcels show the bunds' and verges' earth over the grass they stand in (a watered field's show it nearly whole).
 */
export const IRRIGATED_FIELD_SURFACE = Object.freeze({
  noCanal: 1e4,
  basin: 1.5,
  edgeSoft: [2.5, 0.12],
  seenAcross: [4, 9],
  seenAlong: [25, 55],
  skyInWater: 1.7,
  grassed: 0.25,
});

/**
 * What each use of {@link geometry/plants/irrigated-fields!IRRIGATED_FIELDS | IRRIGATED_FIELDS}'s `uses` is to the shared picture of a field (`fieldSurfaceGLSL`'s kinds: plough,
 * grain, grass, fallow, orchard, yard, then sown and sprouting): green corn standing, garden beds and a date grove's floor are
 * kinds of their own beyond it.
 */
export const IRRIGATED_FIELD_KIND = Object.freeze({ crop: 7, ripe: 1, tilled: 0, garden: 8, grove: 9, stubble: 1 });

// An sRGB colour `k` times as bright, as a GLSL vec3 in linear light.
const flat = (rgb, k = 1) => `vec3(${rgb.map(c => (SRGB2LIN[c] * k).toFixed(4)).join(', ')})`;

const DEFAULT_IRRIGATED_TONES = Object.freeze({
  crop: [92, 128, 64],
  ripe: [186, 152, 86],
  tilled: [112, 88, 64],
  garden: [84, 118, 66],
  grove: [122, 114, 82],
  stubble: [176, 150, 102],
});

const defaultTone = (use, k) => flat(DEFAULT_IRRIGATED_TONES[use] ?? DEFAULT_IRRIGATED_TONES.crop, k);

/**
 * The worked ground of an irrigated plain as a ground shader draws it: the parcels of `irrigated-fields.js` worked out again for
 * each pixel from the same numbers (the cities' frames, the same hash and noise in whole numbers as the page has them), so a
 * parcel's side is a line at any distance of the eye where a map of the fields over a land six kilometres across would hold a texel
 * to several metres. Of the land's sheet it reads only how far a point could be worked and how far it lies from a river. Each
 * parcel is painted by the shared picture of a field (`fieldSurfaceGLSL`) in the colours the caller gives, with the uses of its
 * own, and over the parcels lie the dry bunds between them, the canals with their banks and weedy verges, and the feeders that
 * fill them.
 *
 * @param {object} [options]
 * @param {number} [options.cities=4] - The cities of one land: as many as the land with the most has (the shader's arrays).
 * @param {number} [options.worldSeed=0] - The world's seed, which its hash adds to every sample (the shader's hash must match it).
 * @param {number} [options.riverFields=600] - Metres from a river within which its fields are looked for (the slope map holds the
 *   distance as a share of it).
 * @param {(use: string, k: number) => number[] | string} [options.tone] - A use's colour as the ground carries it from afar, `k` times as
 *   bright, in linear light: three numbers, or a GLSL `vec3`.
 * @param {number[]} [options.earth] - The plain's dry earth, sRGB: the bunds are trodden pale, the dug bank dark.
 * @param {number[]} [options.weeds] - The weeds along a canal's verge, sRGB.
 * @param {number[]} [options.canal] - A canal's water, sRGB.
 * @param {number[]} [options.hedge] - The hedges of rain-fed fields, sRGB.
 * @param {(at: string) => string} [options.couldAt] - The GLSL for how far the land says it could be worked at the place `at` (a GLSL
 *   `vec2`, world X and Z), 0 to 1: read at the middle of a parcel where a land has farms of its own, so a farm ends by whole parcels.
 * @param {object} [options.look] - The shared field surface's palette and pitches (`fieldSurfaceGLSL`), a world's own.
 * @param {Partial<typeof IRRIGATED_FIELDS>} [options.shape] - The fields' numbers, the same the page's `createIrrigatedFields`
 *   was given.
 * @param {Partial<typeof IRRIGATED_FIELD_SURFACE>} [options.surface] - Changes to {@link IRRIGATED_FIELD_SURFACE}.
 * @param {string} [options.prepareGrain=''] - Optional GLSL run once a pixel is confirmed to be inside visible worked
 *   fields (`fBest > 0.0 && fSeen > 0.0`), before `fleck` or `grit` are read, so callers can defer those texture lookups.
 * @returns {{ pars: string, fields: string, water: string, paint: string, uniforms: Function }} `pars`: the declarations and
 *   helpers the fields need in the fragment shader's head; `fields`: the fields under a pixel, for the ground's `map_fragment`,
 *   which expects `landUv`, `slopes` (the slope map's texel), `spanX` and `spanY` (the ground the pixel spans to its right and
 *   upward, taken outside every branch), `cityAt`, the detail samples `d2` and `d3`, `fleck` and `grit`, and `gTH`; `water`: for
 *   once the normal and roughness are set, the sky in a canal's still water; `uniforms(frames, { windDrift, sky, grid, rainfed })`: the
 *   uniform values the cities' frames fill, `grid` whether the land lays fields of its own (fieldsAt's `grid`), `rainfed` whether
 *   its fields go unwatered (a grass headland where a canal would run, no basin about a tree).
 */
export function createIrrigatedFieldSurface({
  cities: CITIES = 4,
  worldSeed: WORLD_SEED = 0,
  riverFields: RIVER_FIELDS = 600,
  tone: toneOf = defaultTone,
  earth = [178, 154, 118],
  weeds = [108, 122, 68],
  canal = [68, 92, 96],
  hedge = [52, 66, 38],
  couldAt = () => 'slopes.b',
  look = {},
  shape = {},
  surface = {},
  prepareGrain = '',
} = {}) {
  const tone = (use, k) => vec3Expr(toneOf(use, k));
  const {
    from: FROM,
    reach: REACH,
    wanderReach: WANDER_REACH,
    wanderSpan: WANDER_SPAN,
    wanderSeed: WANDER_SEED,
    bays: BAYS,
    river: RIVER,
    riverYaw: RIVER_YAW,
    riverSeed: RIVER_SEED,
    citySeed: CITY_SEED,
    cell: CELL,
    canalRun: CANAL_RUN,
    keep: KEEP,
    bend: BEND,
    edge: EDGE,
    whole: WHOLE,
    taken: TAKEN,
    net: NET,
    bund: BUND,
    water: WATER,
    bank: BANK,
    verge: VERGE,
    hedge: HEDGE,
    palmPitch: PALM_PITCH,
    palmRoom: PALM_ROOM,
    bed: BED,
    bedRun: BED_RUN,
    furrow: FURROW,
    bedBare: BED_BARE,
    bedSeed: BED_SEED,
    uses: USES,
    progress: PROGRESS,
    done: DONE,
  } = { ...IRRIGATED_FIELDS, ...shape };
  const {
    noCanal: NO_CANAL,
    basin: BASIN,
    edgeSoft: EDGE_SOFT,
    seenAcross: SEEN_A,
    seenAlong: SEEN_B,
    skyInWater: SKY_IN_WATER,
    grassed: GRASSED,
  } = {
    ...IRRIGATED_FIELD_SURFACE,
    ...surface,
  };
  const float = glslFloat,
    KIND = IRRIGATED_FIELD_KIND,
    NOWHERE = 1e9; // a slot no city fills: its frame lies far off the land

  // The uses of the plain's own, for the field surface shader: green corn standing, with the wind over it; a garden's beds, each
  // run of a bed sown with one thing, a watered furrow between two beds; and the floor of a date grove, littered with dry fronds,
  // each palm in the basin that is flooded for it.
  const KINDS = `/* glsl */ else if (kind > 6.5 && kind < 7.5) {
            float gust = smoothstep(0.8, 0.92, textureLod(map, (vWP.xz - uWindDrift * 0.8) * 0.013, max(0.0, log2((spanAlong + spanAcross) * 3.3))).r);
            crop = mix(${tone('crop', 0.82)}, ${tone('crop', 1.14)}, tone) * (0.9 + 0.2 * gust) * (0.93 + 0.14 * lined) * (0.9 + 0.2 * patchy);
            rough += 0.5 * speck;
          } else if (kind > 7.5 && kind < 8.5) {
            float bedAt = across / ${float(BED)} + tint * 7.0, bed = floor(bedAt), inBed = fract(bedAt), bedSpan = spanAcross / ${float(BED)};
            float bedSeen = 1.0 - smoothstep(0.2, 0.55, bedSpan);                                     // the beds while they can be told apart
            float furrow = bedSeen > 0.0 ? lineCover(min(inBed, 1.0 - inBed), ${float(FURROW)}, bedSpan) * bedSeen : 0.0;
            float sownK = bedSeen * (1.0 - smoothstep(1.5, 4.0, spanAlong)), sown = 0.6;
            if (sownK > 0.0) {
              float rawSown = fieldHash(int(bed), int(floor(along / ${float(BED_RUN)} + fieldHash(int(bed), 0, fSeed + ${BED_SEED[0]}) * 7.0)), fSeed + ${BED_SEED[1]});      // the page's gardenBed
              sown = mix(0.6, rawSown, sownK);
            }
            float clumpK = 1.0 - smoothstep(0.09, 0.3, spanAlong * 2.3), clumps = 0.55;
            if (clumpK > 0.0) {
              float plantAt = along * 2.3 + sin(across * 4.1) * 0.3;
              clumps = mix(0.55, smoothstep(0.2, 0.75, sin(plantAt * 6.2831853) * 0.5 + 0.5), clumpK);
            }
            vec3 leaf = mix(${tone('garden', 0.62)}, ${tone('crop', 1.05)}, fract(sown * 7.3)) * mix(vec3(0.86, 1.0, 0.92), vec3(1.12, 1.04, 0.8), fract(sown * 3.1));
            crop = mix(dirt * 1.25, leaf, step(${float(BED_BARE)}, sown) * clumps * (0.55 + 0.45 * patchy) * 0.92);
            crop = mix(crop, dirt * 0.62, furrow);
            rough += 0.35 * clumps * bedSeen - 0.5 * bedSeen * (1.0 - smoothstep(${float(FURROW)}, ${float(FURROW * 2.5)}, min(inBed, 1.0 - inBed))); arable = 0.0;
          } else if (kind > 8.5) {
            float basin = 0.0, rim = 0.0, groveSpan = spanAlong + spanAcross;
            if (groveSpan < 1.2) {
              vec2 palmAt = (floor(plan / ${float(PALM_PITCH)}) + 0.5) * ${float(PALM_PITCH)};
              vec2 fPalmIn = palmAt / vec2(${float(CELL[0])}, ${float(CELL[1])}) - fCell;
              float fPalmAcross = (fPalmIn.x * fStrips - fStrip) * fWidth;
              float fPalm = step(${float(PALM_ROOM)}, min(min(fPalmAcross, fWidth - fPalmAcross), min(fPalmIn.y, 1.0 - fPalmIn.y) * ${float(CELL[1])} - ${float(VERGE)}));
              if (fPalm > 0.5) {
                float palmD = length(plan - palmAt);
                basin = (1.0 - smoothstep(${float(BASIN)} - 0.25, ${float(BASIN)}, palmD)) * (1.0 - smoothstep(0.3, 1.2, groveSpan)) * (1.0 - uFieldRainfed); // rain-fed trees stand in no flooded basin
                rim = groveSpan < 0.5 ? (1.0 - smoothstep(0.0, 0.3, abs(palmD - ${float(BASIN)} - 0.1))) * (1.0 - smoothstep(0.15, 0.5, groveSpan)) * (1.0 - uFieldRainfed) : 0.0;
              }
            }
            vec3 litter = mix(dirt * 1.5, straw * 0.62, smoothstep(0.3, 0.75, patchy * 0.6 + tone * 0.4));
            litter = mix(litter, pasture * 0.9, smoothstep(0.55, 0.85, wide) * 0.45);                 // weeds where the shade is thin
            crop = mix(mix(litter, dirt * 0.72, basin), dirt * 1.7, rim);
            rough += 0.4 * rim - 0.3 * basin + 0.3 * speck; arable = 0.0;
          }`;
  const PAINT = fieldSurfaceGLSL({
    ...look,
    read: 'vec4 lot = fLot; vec2 plan = fPlan;',
    dirt: [tone('tilled', 0.72), tone('tilled', 1.16)],
    straw: [tone('stubble', 0.74), tone('stubble', 1.2)],
    pasture: [tone('crop', 0.7), tone('crop', 1.08)],
    standing: [tone('ripe', 0.86), tone('ripe', 1.2)],
    baked: 'vec3(1.0)',
    fixedAxis: 'y',
    kinds: KINDS,
  });
  // The use (its index in `uses`) of a parcel whose draw is `fPick`: each use that comes before the last adds a step, so the
  // count of steps passed is the index.
  const USE_OF = [];
  let sum = 0;
  for (const [, share] of USES.slice(0, -1)) USE_OF.push(`step(${float((sum += share))}, fPick)`);
  const useOf = USE_OF.join(' + '),
    KIND_OF = USES.map(([name]) => float(KIND[name])).join(', '),
    index = name => USES.findIndex(([use]) => use === name);
  // Metres inside the season's work, of a parcel whose use is being worked across it (`progress`), by its draw `fDone`.
  const workOf = ([whole, least, most], rest) =>
    `(fDone < ${float(whole)} ? ${float(rest)} : (${float(least)} + ${float((most - least) / (1 - whole))} * (fDone - ${float(whole)})) * fWidth - fAcross)`;
  const minReach = Math.min(KEEP[0] + Math.min(0, KEEP[1]) - KEEP[2], NET[0]);

  // The declarations and helpers the fields need in the fragment shader's head: the cities' frames, a coordinate hash and value
  // noise in whole numbers as the page has them, and the share of a pixel a thin band covers.
  const FIELD_PARS = `/* glsl */
      uniform vec4 uFieldCity[${CITIES}]; uniform vec4 uFieldPlan[${CITIES}]; uniform vec2 uFieldReach[${CITIES}]; uniform vec2 uWindDrift; uniform vec3 uSky; uniform float uFieldGrid; uniform float uFieldRainfed;
      float gWater = 0.0;                                         // how far the pixel is a canal's water${worldNoiseGLSL(WORLD_SEED)}
      float lineCover(float d, float reach, float px) { return clamp((min(d + 0.5 * px, reach) - max(d - 0.5 * px, -reach)) / max(px, 1e-3), 0.0, 1.0); }`;

  // The fields under a pixel, in the ground's map_fragment: nothing in it asks the GPU for a derivative.
  // Since fBest <= 1, fReach = fBest * slopes.b cannot exceed slopes.b; guarding by max(0.004, minReach) skips the city/river
  // search completely on ground too sparse to ever produce parcels or canals.
  const FIELDS = `/* glsl */
      if (slopes.b > ${float(Math.max(0.004, minReach))} && length(spanX) + length(spanY) < ${float(SEEN_A[1] + SEEN_B[1])}) {
        // Evaluate the same reach for every city as the ground plan. A strict comparison keeps the first city in a tie.
        // Defer fWander until a pixel is within a city's or river's reach, and stop once unused sentinel slots start.
        float fWander = 0.0; bool hasWander = false;
        float fBest = 0.0; int fCi = -1;
        for (int i = 0; i < ${CITIES}; i++) {
          if (uFieldCity[i].x > 1e8) break;
          vec2 c = cityAt(uFieldCity[i], vWP.xz);
          vec2 past = vec2(abs(c.x) - uFieldPlan[i].x, max(c.y - uFieldPlan[i].y, -c.y));
          float outside = max(past.x, past.y), away = min(past.x, past.y) > 0.0 ? length(past) : outside;    // the page's out and away
          vec2 reach = uFieldReach[i];
          float reachScale = reach.y / ${float(REACH[1])};
          if (outside <= uFieldPlan[i].z || away >= reach.y + ${float(WANDER_REACH)} * reachScale) continue;
          if (!hasWander) { fWander = (fieldNoise(vWP.xz / ${float(WANDER_SPAN)}, ${WANDER_SEED}) - 0.5) * ${float(2 * WANDER_REACH)}; hasWander = true; }
          vec2 bay = sin(vWP.xz * vec2(${float((2 * Math.PI) / BAYS[0])}, ${float(((2 * Math.PI) / BAYS[0]) * 0.93)}));
          float w = (fWander - ${float(0.25 * BAYS[1])} * (2.0 - bay.x - bay.y)) * reachScale;
          float k = smoothstep(uFieldPlan[i].z, uFieldPlan[i].w, outside) * (1.0 - smoothstep(reach.x + w, reach.y + w, away));
          if (k > fBest) { fBest = k; fCi = i; }
          if (fBest == 1.0) break;
        }
        vec2 fAB = vec2(0.0), fAlong = vec2(1.0, 0.0), fOut = vec2(0.0, 1.0); int fSeed = 0;
        if (fCi >= 0) {
          vec4 F = uFieldCity[fCi]; vec2 c = cityAt(F, vWP.xz);
          float beside = abs(c.x) - uFieldPlan[fCi].x, behind = c.y - uFieldPlan[fCi].y;
          fSeed = ${CITY_SEED[0]} + fCi * ${CITY_SEED[1]};
          if (beside > behind) { fAB = vec2(c.y, abs(c.x)); fAlong = vec2(-F.w, -F.z); fOut = sign(c.x) * vec2(F.z, -F.w); }
          else { fAB = c; fAlong = vec2(F.z, -F.w); fOut = vec2(-F.w, -F.z); }
        }
        float fRiverD = slopes.a * ${float(RIVER_FIELDS)};
        float fRiver = 0.0;
        if (fRiverD < ${float(RIVER[1] + WANDER_REACH)}) {
          if (!hasWander) { fWander = (fieldNoise(vWP.xz / ${float(WANDER_SPAN)}, ${WANDER_SEED}) - 0.5) * ${float(2 * WANDER_REACH)}; hasWander = true; }
          fRiver = 1.0 - smoothstep(${float(RIVER[0])}, ${float(RIVER[1])} + fWander * 0.5, fRiverD);
        }
        if (fRiver > fBest || (fBest <= 0.0 && uFieldGrid > 0.5)) { // or a river's, to the land's own grid, or the land's own fields
          fBest = max(fRiver, fBest <= 0.0 && uFieldGrid > 0.5 ? 1.0 : 0.0); fSeed = ${RIVER_SEED}; fAlong = vec2(${float(Math.cos(RIVER_YAW))}, ${float(-Math.sin(RIVER_YAW))}); fOut = vec2(${float(Math.sin(RIVER_YAW))}, ${float(Math.cos(RIVER_YAW))});
          fAB = vec2(dot(vWP.xz, fAlong), dot(vWP.xz, fOut));
        }
        float fReach = fBest * slopes.b;
        if (fBest > 0.0 && (uFieldGrid > 0.5 || fReach > ${float(minReach)})) {
          vec2 groundX = vec2(dot(spanX, fAlong), dot(spanX, fOut)), groundY = vec2(dot(spanY, fAlong), dot(spanY, fOut));      // the pixel's span on the plan
          float fSpanA = abs(groundX.x) + abs(groundY.x), fSpanB = abs(groundX.y) + abs(groundY.y);
          float fSeen = (1.0 - smoothstep(${float(SEEN_A[0])}, ${float(SEEN_A[1])}, fSpanA)) * (1.0 - smoothstep(${float(SEEN_B[0])}, ${float(SEEN_B[1])}, fSpanB));
          if (fSeen > 0.0) {
            vec2 fPlan = fAB + (fieldNoise2(fAB / ${float(BEND[1])}, fSeed) - 0.5) * ${float(2 * BEND[0])};
            vec2 fCell = floor(fPlan / vec2(${float(CELL[0])}, ${float(CELL[1])})), fIn = fPlan / vec2(${float(CELL[0])}, ${float(CELL[1])}) - fCell; ivec2 fC = ivec2(fCell);
            float fStrips = 1.0 + min(2.0, floor(fieldHash(fC.x, fC.y, fSeed + 2) * 3.0)), fStrip = min(fStrips - 1.0, floor(fIn.x * fStrips));
            int fId = fC.x * 3 + int(fStrip);
            float fEdgeAt = ${float(EDGE)};
            if (uFieldGrid > 0.5) {                                                // the page's parcelMiddle: a farm's edge takes a parcel whole
              vec2 fToMiddle = (vec2((fStrip + 0.5) / fStrips, 0.5) - fIn) * vec2(${float(CELL[0])}, ${float(CELL[1])});
              float fMiddle = ${couldAt('(vWP.xz + fAlong * fToMiddle.x + fOut * fToMiddle.y)')};
              if (fMiddle > ${float(TAKEN)}) {                                               // a middle under a wood or a wall says nothing of the rest
                fReach = fBest * fMiddle;
                fEdgeAt = min(fEdgeAt, ${float(WHOLE[0])} + ${float(WHOLE[1])} * fMiddle);
              }
            }
            float fKeep = ${float(KEEP[0])} + ${float(KEEP[1])} * fieldHash(fId, fC.y, fSeed + 5);
            float fWhole = smoothstep(0.0, fEdgeAt, slopes.b);            // the page's workOn
            float fK = smoothstep(fKeep - ${float(KEEP[2])}, fKeep + ${float(KEEP[2])}, fReach) * fWhole;       // how far this parcel is worked,
            float fNet = max(fK, smoothstep(${float(NET[0])}, ${float(NET[1])}, fReach) * fWhole);              // and how far the bunds and canals run here, worked or fallow
            if (fNet > 0.0) {
              float fWidth = ${float(CELL[0])} / fStrips, fAcross = (fIn.x * fStrips - fStrip) * fWidth;
              float fEdge = min(fAcross, fWidth - fAcross), fEnd = min(fIn.y, 1.0 - fIn.y) * ${float(CELL[1])};
              float fRun = floor(fCell.x / ${float(CANAL_RUN)}), fInRun = fCell.x - fRun * ${float(CANAL_RUN)};
              float fFeeder = fInRun < 0.5 ? fIn.x * ${float(CELL[0])} : fInRun > ${float(CANAL_RUN - 1.5)} ? (1.0 - fIn.x) * ${float(CELL[0])} : ${float(NO_CANAL)};
              float fLateral = 1.0 - mod(fRun + fCell.y + step(0.5, fIn.y), 2.0);                         // a canal along the nearer end, at every other row's
              // the parcel within its bunds and the canals' verges, its edge soft over a hand's breadth or a few pixels (the relief
              // follows the parcel's cover: a step in it a pixel wide lay along every bund as a dotted line)
              float fSide = min(fEdge - ${float(BUND)}, fFeeder - ${float(VERGE)}), fRowEnd = fEnd - mix(${float(BUND)}, ${float(VERGE)}, fLateral);
              float fCover = fK * fSeen * clamp(fSide / max(fSpanA * ${float(EDGE_SOFT[0])}, ${float(EDGE_SOFT[1])}) + 0.5, 0.0, 1.0) * clamp(fRowEnd / max(fSpanB * ${float(EDGE_SOFT[0])}, ${float(EDGE_SOFT[1])}) + 0.5, 0.0, 1.0);
              if (fCover > 0.004) {
                ${prepareGrain}
                float fPick = fieldHash(fId, fC.y, fSeed + 3), fTint = fieldHash(fId, fC.y, fSeed + 4), fDone = fieldHash(fId, fC.y, fSeed + 6);
                int fUse = int(${useOf} + 0.5);
                const float FIELD_KIND[${USES.length}] = float[${USES.length}](${KIND_OF});
                float fKind = FIELD_KIND[fUse];
                float fWork = fUse == ${index('ripe')} ? ${workOf(PROGRESS.ripe, -DONE)} : fUse == ${index('tilled')} ? ${workOf(PROGRESS.tilled, DONE)} : fUse == ${index('stubble')} ? ${float(DONE)} : ${float(-DONE)};
                vec4 farm = vec4(0.5, fKind * ${float(42 / 255)}, 0.0, fCover);
                vec4 fLot = vec4(fTint, clamp(fRowEnd, 0.0, 12.75) / 12.75, clamp(127.5 + fWork * 20.0, 0.0, 255.0) / 255.0, clamp(min(fSide, fRowEnd), 0.0, 12.75) / 12.75);
                ${PAINT}
              }
              // the dry bund between two parcels, trodden pale along its top: a rounded ridge in the relief
              if (fEdge < max(${float(BUND)} + 0.5 * fSpanA, ${float(BUND * 1.8)}) || (fLateral < 0.5 && fEnd < max(${float(BUND)} + 0.5 * fSpanB, ${float(BUND * 1.8)}))) {
                ${prepareGrain}
                float fBund = max(lineCover(fEdge, ${float(BUND)}, fSpanA), lineCover(fEnd, ${float(BUND)}, fSpanB) * (1.0 - fLateral)) * fNet * fSeen;
                float fRidge = max(1.0 - smoothstep(0.0, ${float(BUND * 1.8)}, fEdge), (1.0 - smoothstep(0.0, ${float(BUND * 1.8)}, fEnd)) * (1.0 - fLateral)) * fNet * fSeen;
                vec3 fDry = ${flat(earth, 0.86)} * (0.8 + 0.3 * d2.r) * (0.84 + 0.3 * grit) * (1.0 + 0.16 * fRidge * fRidge);
                diffuseColor.rgb = mix(diffuseColor.rgb, fDry, fBund * mix(0.9, ${float(GRASSED)}, uFieldRainfed)); gTH += fRidge * 0.7;
              }
              // a canal: weeds along its verge, the dug bank dark where the water wets it, the water itself (a rain-fed land's fields have
              // the weedy verge alone, a grass headland between the parcels, with no bank, water or dug channel)
              float fLatEnd = mix(${float(NO_CANAL)}, fEnd, fLateral);
              float fCanalD = min(fLatEnd, fFeeder), fCanalPx = fFeeder < fLatEnd ? fSpanA : fSpanB;
              if (fCanalD < max(${float(Math.max(VERGE, BANK, WATER))} + 0.5 * fCanalPx, ${float(Math.max(BANK + 0.4, WATER * 1.2))})) {
                ${prepareGrain}
                float fWater = lineCover(fCanalD, ${float(WATER)}, fCanalPx), fBank = lineCover(fCanalD, ${float(BANK)}, fCanalPx), fVerge = lineCover(fCanalD, ${float(VERGE)}, fCanalPx);
                float fWeeds = smoothstep(0.35, 0.75, 0.6 * smoothstep(0.74, 0.96, d2.g) + 0.4 * smoothstep(0.76, 0.96, fleck));
                vec3 fGreen = mix(${flat(earth, 0.9)}, ${flat(weeds, 0.9)}, 0.45 + 0.5 * fWeeds) * (0.85 + 0.3 * grit);
                diffuseColor.rgb = mix(diffuseColor.rgb, fGreen, fVerge * fNet * fSeen * mix(0.9, ${float(GRASSED)}, uFieldRainfed));
                float fWet = 1.0 - uFieldRainfed;
                diffuseColor.rgb = mix(diffuseColor.rgb, ${flat(earth, 0.5)} * (0.8 + 0.4 * d2.r) * mix(0.62, 1.0, smoothstep(${float(WATER)}, ${float(BANK)}, fCanalD)), fBank * fNet * fSeen * fWet);
                gWater = fWater * fNet * fSeen * fWet;
                diffuseColor.rgb = mix(diffuseColor.rgb, ${flat(canal, 0.5)} * (0.85 + 0.3 * d3.g), gWater);
                // in the relief the bank falls to the water, which lies level: smoothly, since a step a pixel wide shows as a dotted line
                float fCanal = fNet * fSeen * fWet, fLevel = fCanal * (1.0 - smoothstep(${float(WATER * 0.75)}, ${float(WATER * 1.2)}, fCanalD));
                gTH = mix(gTH + fVerge * fCanal * 0.5 * fWeeds, 0.0, fLevel) - 0.8 * fCanal * (1.0 - smoothstep(${float(WATER)}, ${float(BANK + 0.4)}, fCanalD));
                // and the hedge that stands on it, with its gaps (the page's hedgePoints, which its bushes are planted on)
                if (uFieldRainfed > 0.5 && fCanalD < ${float(HEDGE.half)} + 0.5 * fCanalPx) {
                  bool fOutward = fFeeder < fLatEnd;
                  int fLine = fOutward ? fC.x + (fInRun < 0.5 ? 0 : 1) : fC.y + (fIn.y < 0.5 ? 0 : 1);
                  if (fieldHash(fLine, fOutward ? fC.y : fC.x, fSeed + (fOutward ? ${HEDGE.seed[1]} : ${HEDGE.seed[0]})) <= ${float(HEDGE.share)}) {
                    float fGrown = fieldNoise(vec2((fOutward ? fPlan.y : fPlan.x) / ${float(HEDGE.gaps[0])}, float(fLine)), fSeed + ${HEDGE.seed[2]});
                    float fHalf = ${float(HEDGE.half)} * smoothstep(${float(HEDGE.gaps[1])}, ${float(HEDGE.gaps[1] + 0.16)}, fGrown) * (0.72 + 0.28 * smoothstep(0.4, 0.8, d2.g));
                    float fHedge = lineCover(fCanalD, fHalf, fCanalPx) * fNet * fSeen;
                    diffuseColor.rgb = mix(diffuseColor.rgb, ${flat(hedge, 1)} * (0.7 + 0.6 * fleck), fHedge * 0.92);
                  }
                }
              }
            }
          }
        }
      }`;
  // A canal's water lies level and still, and the sky is in it, more the flatter the look across it: for the ground's shader once
  // its normal and roughness are set (the ground has no map of the sky to mirror: `uSky` is the horizon's colour).
  const FIELD_WATER = `/* glsl */
      if (gWater > 0.0) {
        normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), gWater));
        float fresnel = 0.03 + 0.97 * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 5.0);
        totalEmissiveRadiance += uSky * (${float(SKY_IN_WATER)} * fresnel * gWater);
        diffuseColor.rgb *= 1.0 - fresnel * gWater;
        roughnessFactor = mix(roughnessFactor, 0.05, gWater);
      }`;

  // The uniforms the shader reads of the land laid out: its cities' frames (a slot no city fills lies far off the land), the
  // wind that runs over the standing corn, the sky a canal mirrors, whether the land lays fields of its own on the rivers' grid
  // where no city's or river's reach (`grid`, as the page's fieldsAt is told), and whether its fields are rain-fed (`rainfed`: grass
  // headlands for canals, no flooded basins).
  function uniforms(frames, { windDrift, sky, grid = false, rainfed = false }) {
    const city = Array.from({ length: CITIES }, () => new THREE.Vector4(NOWHERE, NOWHERE, 1, 0)),
      plan = Array.from({ length: CITIES }, () => new THREE.Vector4(0, 0, FROM[0], FROM[1])),
      reach = Array.from({ length: CITIES }, () => new THREE.Vector2(REACH[0], REACH[1]));
    frames.forEach((frame, i) => {
      const from = frame.plan.fieldsFrom ?? FROM,
        end = frame.plan.fieldsReach ?? REACH;
      city[i].set(frame.x, frame.z, Math.cos(frame.yaw), Math.sin(frame.yaw));
      plan[i].set(frame.plan.half, frame.plan.depth, from[0], from[1]);
      reach[i].set(end[0], end[1]);
    });
    return {
      uFieldCity: { value: city },
      uFieldPlan: { value: plan },
      uFieldReach: { value: reach },
      uWindDrift: windDrift,
      uSky: sky,
      uFieldGrid: { value: grid ? 1 : 0 },
      uFieldRainfed: { value: rainfed ? 1 : 0 },
    };
  }

  return { pars: FIELD_PARS, fields: FIELDS, water: FIELD_WATER, paint: PAINT, uniforms };
}
