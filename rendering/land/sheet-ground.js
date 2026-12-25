/**
 * The ground of a land read from its sheet's maps, in one material: sand, scrub, cracked hardpan, salt crust, irrigated fields, towns laid
 * out street by street, tels in their layers, bare rock and scree, the sea's shore and bed, dust and the wet after rain, and past the
 * sheet's edge the look of its border, a belt of dunes, or a wild country running on to the haze.
 *
 * One program serves a sheet and whatever is laid over it: `laid` tells a cliff's face, a wall or a ditch from the sheet itself by a
 * uniform, so nothing is compiled as a visitor comes near one.
 *
 * ```js
 * import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
 * import { createGroundLight } from 'roamwright/rendering/land/ground-light.js';
 * import { createSheetGround } from 'roamwright/rendering/land/sheet-ground.js';
 *
 * const { uniforms, shadowGLSL } = createCloudField(),
 *   ground = createSheetGround({
 *     slots: 1,
 *     shared: { uTime: { value: 0 }, uNight: { value: 0 }, uDamp: { value: 0 }, uDust: { value: 0 }, uHorizonLight: { value: [0, 1, 0, 0] } },
 *     light: createGroundLight({ uniforms: { uGroundLift: { value: 0.2 } } }),
 *     clouds: { uniforms, shadeGLSL: shadowGLSL },
 *     seaBed: { tone: [0.18, 0.27, 0.22], beach: [0.73, 0.62, 0.41], weed: [0.12, 0.16, 0.1] },
 *   }),
 *   own = ground.uniformsOf({ x0: 0, z0: 0, spacing: 4, stride: 257, rows: 257 }, { waterLevel: 0, wind: [1, 0] }),
 *   desert = ground.material(own, { key: 'desert' });
 * // ground.fill(own, sheet), once the sheet is baked
 * ```
 *
 * @level part
 * @need a land's ground read from its sheet: desert or green country with towns, tels, fields, rock, a shore and what lies past its edge
 * @module
 */

import * as THREE from 'three';
import { HORIZON_SUN_FRAGMENT_PARS, HORIZON_SUN_VERTEX, HORIZON_SUN_VERTEX_PARS } from '../../geometry/land/horizon-angles.js';
import { glslVec3 } from '../gpu/glsl-literal.js';
import { onCardOnly } from '../gpu/textures.js';
import { crustGLSL } from '../materials/crust.js';
import { FOAM_GLSL, SHORE_GLSL, SWELL_GLSL, shoreBed } from '../water/sea-shaders.js';
import { STONES_GLSL } from '../water/shore-shaders.js';
import { groundGritGLSL } from './ground-grit.js';
import { groundWeatherGLSL } from './ground-light.js';
import { createLandMaterial, sheetTexture } from './land-material.js';
import { MOUND_FLANKS } from './mound-flanks.js';
import { SHEET_EDGE_NORMAL, borderLook, sheetEdgeGLSL, sheetMapsGLSL } from './sheet-edge.js';
import {
  DRY_PANS,
  DRY_PLANTS,
  SHEET_FACES,
  SHEET_MINERALS,
  SHEET_TILT,
  SHEET_TONES,
  WET_BANK,
  WIND_RIPPLES,
  dustVeilGLSL,
  sheetGrainGLSL,
  sheetRockGLSL,
  sheetSoilGLSL,
} from './sheet-surface.js';
import { talusGLSL } from './talus.js';
import { farRockGLSL, groundBumpGLSL, terrainBedsGLSL } from './terrain-rock.js';
import {
  LANTERN_POOL,
  READ_STREET,
  TRODDEN_TOWN,
  createStreetAtlas,
  nearestTownGLSL,
  streetDeclarations,
  streetPavingGLSL,
} from './town-streets.js';

/** What a mesh is, for `uLaid`: the sheet itself, a cliff's face, a wall of mud brick or a dug ditch, the last three lit by their own normals. */
export const LAID_MESH = Object.freeze({ sheet: [0, 0, 0, 0], face: [1, 0, 0, 0], wall: [1, 1, 0, 0], dug: [1, 0, 1, 0] });

/**
 * What `createIrrigatedFieldSurface` is given to draw its fields on a sheet's ground: `couldAt`, how well a place could be farmed, from the
 * sheet's slope map, and `prepareGrain`, which reads the fleck and the grit where a field needs them and no step before has.
 */
export const SHEET_FIELD_READS = Object.freeze({
  couldAt: at => `textureLod(uSlope, (${at} - uLandR.xy) * uLandR.zw, 0.0).b`,
  prepareGrain: `if (!hasFleck) { fleck = 0.5 * (textureLod(map, fleckUv, max(0.0, wpLog - 2.74)).r + textureLod(map, turnedUv, max(0.0, wpLog - 1.434)).g); hasFleck = true; }
              if (!hasGrit) { grit = textureLod(map, gritUv, max(0.0, wpLog + 1.263)).g; hasGrit = true; }`,
});

const vertexLayers = slots => {
  const { vertex } = streetDeclarations(slots);
  return {
    common: `#include <common>\n${HORIZON_SUN_VERTEX_PARS}\nvarying vec3 vWP, vOwnN;
attribute vec4 aEdgeTone, aEdgeCover; varying vec4 vEdgeTone, vEdgeCover;
${vertex}`, // the edge's tones are set on the land past the edge alone (landEdgeMesh); all else reads 0 of them
    begin_vertex: `#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz; vOwnN = mat3(modelMatrix) * objectNormal;\n${HORIZON_SUN_VERTEX}
vEdgeTone = aEdgeTone; vEdgeCover = aEdgeCover;
${nearestTownGLSL(slots)}`,
  };
};

const declarations = ({ slots, clouds, fields }, { beddedStone, country }) => `/* glsl */
#define HAS_HORIZON_SUN 1
#include <common>
${HORIZON_SUN_FRAGMENT_PARS}
${farRockGLSL}${beddedStone ? '\n' + terrainBedsGLSL : ''}
${talusGLSL}
${groundGritGLSL}
      ${clouds.shadeGLSL}
      varying vec3 vWP, vOwnN; varying vec4 vEdgeTone, vEdgeCover;
      uniform sampler2D uTint, uSlope, uCover, uTel, uSeaDepth; uniform vec4 uLandR, uLaid, uOuterLook, uDesert; uniform vec2 uWind;
      uniform float uSea, uTime, uNight, uDamp, uDust, uShore, uRim; uniform vec3 uDesertTone;
      ${FOAM_GLSL}
      ${STONES_GLSL}
      ${SWELL_GLSL}
      ${streetDeclarations(slots).fragment}
      float gTH = 0.5; vec3 gWN = vec3(0.0, 1.0, 0.0);
      ${crustGLSL}
      ${fields?.pars ?? ''}${country?.glsl ?? ''}`;

const colourGLSL = ({ fields, seaBed }, { tones, flags, wet, beddedStone, snowy, openPlain, beach, country }) =>
  [
    '/* glsl */',
    sheetGrainGLSL(openPlain),
    sheetMapsGLSL(openPlain),
    SHEET_MINERALS,
    sheetEdgeGLSL({ seaBed: seaBed.tone, wet }),
    country?.step ?? '',
    shoreBed({ beach: beach ?? seaBed.beach, lakeBed: seaBed.tone, weed: seaBed.weed }),
    SHEET_TILT,
    SHEET_EDGE_NORMAL,
    SHEET_FACES,
    READ_STREET,
    sheetSoilGLSL({ streetSand: tones.streetSand, openPlain }),
    WIND_RIPPLES,
    DRY_PLANTS,
    fields ? `if (uLaid.x < 0.5) ${fields.fields}` : '',
    DRY_PANS,
    streetPavingGLSL(flags),
    TRODDEN_TOWN,
    MOUND_FLANKS,
    sheetRockGLSL({ tones, beddedStone, snowy }),
    SHORE_GLSL,
  ].join('\n');

const layersOf = (kit, look) => ({
  common: declarations(kit, look),
  map_fragment: colourGLSL(kit, look),
  normal_fragment_maps: `/* glsl */
      normal = normalize((viewMatrix * vec4(gWN + shoreLean + gRockLean, 0.0)).xyz);
      gTH *= RELIEF;                                             // pale ground under a low sun shows every grain of the relief as a dark speck: it is kept low here
      ${groundBumpGLSL}`,
  emissivemap_fragment: `/* glsl */
#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * ${glslVec3(LANTERN_POOL.tone)} * street.b * street.a * uNight * LAMPLIGHT;   // a lantern's pool of light on a street at night
      ${groundWeatherGLSL()}
      ${dustVeilGLSL(look.tones)}
      ${WET_BANK}
      roughnessFactor = mix(mix(roughnessFactor, 0.32, shoreDamp), 0.07, shoreGloss);   // the beach's wet sand, and the swash's sheet of water
      ${kit.fields?.water ?? ''}`,
});

// Packs a finished bake into the maps every material of the sheet reads: colour and salt, slopes and worked ground, cover, and tels.
function fillMaps(uniforms, sheet) {
  const points = sheet.stride * sheet.rows,
    tint = new Uint8Array(points * 4),
    slope = new Uint8Array(points * 4);
  for (let k = 0; k < points; k++) {
    for (let c = 0; c < 3; c++) tint[k * 4 + c] = sheet.colors[k * 3 + c];
    tint[k * 4 + 3] = sheet.mineral[k];
    slope[k * 4] = 127.5 + 127.5 * sheet.normals[k * 3];
    slope[k * 4 + 1] = 127.5 + 127.5 * sheet.normals[k * 3 + 2];
    if (!sheet.worked) continue;
    slope[k * 4 + 2] = sheet.worked[k * 2];
    slope[k * 4 + 3] = sheet.worked[k * 2 + 1];
  }
  uniforms.uTint.value = onCardOnly(sheetTexture(sheet, tint, THREE.RGBAFormat, true));
  uniforms.uSlope.value = onCardOnly(sheetTexture(sheet, slope, THREE.RGBAFormat));
  uniforms.uCover.value = sheetTexture(sheet, sheet.cover, THREE.RGBAFormat);
  uniforms.uTel.value = sheetTexture(sheet, sheet.tel, THREE.RedFormat);
}

/**
 * Makes the ground of a world's sheets.
 * @param {object} kit
 * @param {number} kit.slots - How many towns laid out to a plan its shaders have room for: as many as the land with the most has.
 * @param {Record<string, { value: unknown }>} kit.shared - The uniforms all its grounds share: `uTime`, `uNight`, `uDamp`, `uDust` and
 *   `uHorizonLight`.
 * @param {(shader: object) => void} kit.light - How it is lit (`createGroundLight`).
 * @param {{ uniforms: object, shadeGLSL: string }} kit.clouds - A cloud field's uniforms and its `shadowGLSL`.
 * @param {{ tone: number[], beach: number[], weed: number[] }} kit.seaBed - In linear light, the tone the sheets have under the sea, the
 *   sand of the beaches and the weed on the bed.
 * @param {{ pars: string, fields: string, water: string }} [kit.fields] - Its farmland (`createIrrigatedFieldSurface`).
 * @returns {{ streets: object, uniformsOf: Function, material: Function, fill: Function, readBorder: Function }}
 *   - `streets`, the atlas of its towns (`createStreetAtlas`);
 *   - `uniformsOf(sheet, { waterLevel, wind, dunes, isInner, fields })`, a sheet's own uniforms: the sea's level, the wind's direction
 *     `[x, z]`, a belt of `dunes` past its western edge (`{ z, within: [inner, outer], tone }`, `tone` in sRGB bytes), whether it lies
 *     past another sheet's edge and takes the outer land's look along its rims, and the fields' uniforms;
 *   - `material(uniforms, look)`, the material of a sheet or of a mesh laid on it: `key` (a different one for every look), `grain` (the
 *     soil's texture), `laid` (a name of {@link LAID_MESH}), `tones` (`SHEET_TONES`), `flags` (`FLAGSTONES`), `wet`, how much darker the
 *     sea leaves its strand (0.5), `beddedStone`, `snowy`, `openPlain`, `beach` and `country` (`{ glsl, step, uniforms, drawWith }`);
 *   - `fill(uniforms, sheet)`, which packs a baked sheet into its maps once, and returns whether it did;
 *   - `readBorder(sheet, options)`, which gives the country past the edge the look of the land's border (`borderLook`).
 */
export function createSheetGround(kit) {
  const streets = createStreetAtlas(kit.slots),
    outerLook = { value: new THREE.Vector4() },
    { uHorizonLight, ...shared } = kit.shared,
    vertex = vertexLayers(kit.slots);
  return {
    streets,
    uniformsOf({ x0, z0, spacing, stride, rows }, { waterLevel, wind, dunes = null, isInner = false, fields = {} }) {
      return {
        uTint: { value: null },
        uSlope: { value: null },
        uCover: { value: null },
        uTel: { value: null },
        uLandR: { value: new THREE.Vector4(x0 - spacing / 2, z0 - spacing / 2, 1 / (stride * spacing), 1 / (rows * spacing)) },
        uSea: { value: waterLevel },
        uWind: { value: new THREE.Vector2(...wind).normalize() },
        ...shared,
        ...kit.clouds.uniforms,
        uSeaDepth: { value: null }, // the sea's depth map, once the water is made, and uShore 1 then
        uShore: { value: 0 },
        uRim: { value: isInner ? 1 : 0 },
        uDesert: { value: dunes ? new THREE.Vector4(dunes.z, ...dunes.within, 1) : new THREE.Vector4(0, 0, 0, 0) },
        uDesertTone: { value: new THREE.Color().setRGB(...(dunes?.tone ?? [0, 0, 0]).map(c => c / 255), THREE.SRGBColorSpace) },
        uOuterLook: outerLook,
        ...streets.uniforms,
        ...fields,
      };
    },
    material(uniforms, { key, grain, laid = 'sheet', country = null, tones, wet = 0.5, ...look }) {
      const material = createLandMaterial({
        parameters: { map: grain, roughness: 0.96, metalness: 0 },
        uniforms: [uniforms, { uHorizonLight }, { uLaid: { value: new THREE.Vector4(...LAID_MESH[laid]) } }, country?.uniforms ?? {}],
        vertex,
        fragment: () => layersOf(kit, { ...look, wet, country, tones: { ...SHEET_TONES, ...tones } }),
        after: [kit.light],
        cacheKey: `sheet-ground-${key}`,
      });
      country?.drawWith(material);
      return material;
    },
    fill(uniforms, sheet) {
      if (uniforms.uTint.value) return false;
      fillMaps(uniforms, sheet);
      return true;
    },
    readBorder(sheet, options) {
      const look = borderLook(sheet, options);
      if (look) outerLook.value.copy(look);
    },
  };
}
