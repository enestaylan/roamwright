/**
 * Where the clouds are: the one field that the sky draws them from and the ground takes their shadows from, so that a shadow lies
 * under its cloud.
 *
 * ```js
 * const field = createCloudField({ height: 1200 });
 * ```
 *
 * @level world
 * @need clouds whose shadows lie under them
 * @module
 */

import { Vector4 } from 'three';

/**
 * A page's clouds and the shadows they throw: the GLSL that reads the field the clouds are cut from and that shades what lies
 * under a cloud, the uniforms that place the field over the viewer, the block of billows the clouds' sides are shaped by, and
 * the two textures filled from a page's fills (`fillTextures`, `grainTexture`; `rendering/gpu/texture-fills.js`).
 *
 * @param {object} [options] - The field's shape and placing.
 * @param {number} [options.textureSize=512] - Pixels across the sheet of the field.
 * @param {number} [options.height=1500] - The height the clouds lie at, in metres; with `projection`, it sets how much ground one
 *   repeat of the field covers (`height / projection` metres).
 * @param {number} [options.projection=1.15] - How far the field is spread for the height it lies at.
 * @param {number} [options.horizonDip=0.04] - Added to the light's height when a shadow's slant is worked out, so a light on the
 *   horizon throws none without end.
 * @param {number} [options.fadeStart=0.05] - Where the clouds thin out towards the edge of the sky, as the sky and the cloud dome
 *   read it (`rendering/sky/sky.js`, `rendering/sky/cloud-dome.js`): where the thinning begins.
 * @param {number} [options.fadeEnd=0.14] - And where the clouds have gone.
 * @param {number} [options.thickness=0.75] - A cloud's thickness, as a share: with `shadowHeight`, how far down a cloud its shadow
 *   is thrown from.
 * @param {number} [options.span=1.2] - The field's span, as the cloud dome reads it.
 * @param {number} [options.sheetSpan=16] - Repeats of the field the sheet's texture spans: the texture repeats every
 *   `sheetSpan * height / projection` metres.
 * @param {number} [options.windFactor=4.5] - How many times faster the wind carries the clouds aloft than the drift of the air
 *   near the ground.
 * @param {number} [options.shadowHeight=0.15] - The share of a cloud's thickness its shadow is thrown from, below its top.
 * @param {number} [options.shadowThreshold=0.02] - Over the clouds' threshold, where a shadow begins.
 * @param {number} [options.shadowEdge=0.05] - Over which a shadow's edge softens.
 * @param {number} [options.shadowStrength=0.42] - A shadow's full depth.
 * @returns {object}
 * @property {number} textureSize - Pixels across the sheet.
 * @property {number} projection - The `projection` given.
 * @property {number} dip - The `horizonDip` given.
 * @property {number} fadeStart - The `fadeStart` given.
 * @property {number} fadeEnd - The `fadeEnd` given.
 * @property {number} thickness - The `thickness` given.
 * @property {number} span - The `span` given.
 * @property {number} sheetSpan - The `sheetSpan` given.
 * @property {string} fieldGLSL - Declares the sheet and `cloudField(texel)`: the field's value from a texel of it.
 * @property {string} shadowGLSL - Declares `cloudShade(xz)`: what is left of the light at a point of the land.
 * @property {string} packedShadowGLSL - The same for a material with no texture unit to spare for the sheet whose `map` is a ground's
 *   grain carrying a copy of the field in its alpha.
 * @property {{ uCloudField: { value: THREE.Texture | null }, uCloudSh: { value: THREE.Vector4} }} uniforms - The sheet and its
 *   shadows' placing, for every material that reads them.
 * @property {{ value: THREE.Texture | null }} billows - The block of billows, for the cloud dome.
 * @property {{ x: number, z: number }} overhead - Where the sheet lies over the viewer, in its own units.
 * @property {(x: number, z: number, drift: THREE.Vector2, light: THREE.Vector3, threshold: number, shade: number) => void} place -
 *   Each frame: where the sheet lies, moved by the wind, and its shadows' by the light's slant.
 * @property {Function} fillTextures - `fillTextures(filledTexture, { sheet, volume, anisotropy })`: the field's sheet and billows,
 *   filled once from a page's fills (`createTextureFills`'s `filledTexture`; the two fills' names; both are data textures).
 * @property {Function} grainTexture - `grainTexture(filledTexture, { grain, sheet, volume }, { grainAnisotropy, fieldAnisotropy })`:
 *   a ground's grain, which carries a copy of the field in its alpha, made once; the field's two textures are made with it the
 *   first time it is asked for.
 */
export function createCloudField({
  textureSize = 512,
  height: CLOUD_HEIGHT = 1500,
  projection: FLARE = 1.15,
  horizonDip: DIP = 0.04,
  fadeStart: LOWEST = 0.05,
  fadeEnd: WHOLE = 0.14,
  thickness: THICK = 0.75,
  span: SPAN = 1.2,
  sheetSpan: CLOUD_SHEET = 16,
  windFactor: ALOFT = 4.5,
  shadowHeight: SHADOW_AT = 0.15,
  shadowThreshold: SHADOW_FROM = 0.02,
  shadowEdge: SHADOW_EDGE = 0.05,
  shadowStrength: SHADOW_DEPTH = 0.42,
} = {}) {
  const FIELD_PER_METRE = FLARE / CLOUD_HEIGHT,
    SHEET_PER_METRE = FIELD_PER_METRE / CLOUD_SHEET;
  const cloudU = {
    uCloudField: { value: null },
    uCloudSh: { value: new Vector4(0, 0, 0.5, 0) },
  };
  // The block of billows the clouds' sides and tops are shaped by of the procedural volume texture.
  const cloudBillows = { value: null };
  // Where the field lies over the viewer, in its own units and not wrapped to the sheet: what the clouds' picture is taken from
  // and moved by (the cloud dome).
  const overhead = { x: 0, z: 0 };
  // Declares the sheet and cloudField(texel): the field's value from a texel of it, its coarse part and its fine part
  // added.
  const CLOUD_FIELD_PARS = `/* glsl */
  uniform sampler2D uCloudField;
  float cloudField(vec4 texel) { return texel.r + (texel.a - 0.5) * ${(1 / 255).toFixed(8)}; }`;
  // Declares cloudShade(xz): what is left of the light at a point of the land (1 in the open, less under a cloud).
  const CLOUD_SHADE_PARS = `/* glsl */
  ${CLOUD_FIELD_PARS}
  uniform vec4 uCloudSh;
  float cloudShade(vec2 xz) { return 1.0 - uCloudSh.w * smoothstep(uCloudSh.z, uCloudSh.z + ${SHADOW_EDGE}, cloudField(texture2D(uCloudField, xz * ${SHEET_PER_METRE.toExponential(6)} + uCloudSh.xy))); }`;
  // The same for a material whose fragment shader has no texture unit to spare for the sheet and whose `map` is the ground's
  // grain, which carries a copy of the field in its alpha. A macro, since Three
  // declares `map` after the place this is spliced in.
  const CLOUD_SHADE_FROM_GRAIN = `/* glsl */
  uniform vec4 uCloudSh;
  #define cloudShade(xz) (1.0 - uCloudSh.w * smoothstep(uCloudSh.z, uCloudSh.z + ${SHADOW_EDGE}, texture2D(map, (xz) * ${SHEET_PER_METRE.toExponential(6)} + uCloudSh.xy).a))`;

  const wrap = v => v - Math.floor(v);
  // Each frame: where the sheet lies. Over the viewer at (x, z) it is `overhead`; the shadows' place is the same drift moved by
  // the light's slant (`light` points at the sun or moon). drift (a Vector2): how far the wind near the ground has carried the
  // air, in metres; threshold: the field's value where cloud begins; shade: 0 to 1, how much of a shadow's full depth shows
  // (none at night, under a closed sky, or indoors).
  function placeCloudField(x, z, drift, light, threshold, shade) {
    const driftX = drift.x * ALOFT * FIELD_PER_METRE,
      driftZ = drift.y * ALOFT * FIELD_PER_METRE,
      slant = (FLARE * (1 + SHADOW_AT * THICK)) / (Math.max(light.y, 0) + DIP),
      cloudShadow = cloudU.uCloudSh.value;
    overhead.x = x * FIELD_PER_METRE + driftX;
    overhead.z = z * FIELD_PER_METRE + driftZ;
    cloudShadow.set(
      wrap((driftX + light.x * slant) / CLOUD_SHEET),
      wrap((driftZ + light.z * slant) / CLOUD_SHEET),
      threshold + SHADOW_FROM,
      SHADOW_DEPTH * shade,
    );
  }
  // The field's two textures, filled from a page's fills once: its sheet, which whatever shades under a cloud reads (uCloudField),
  // and the block of billows the clouds' sides and tops are shaped by. Both hold data, not colour, and are read at a low frequency,
  // where anisotropic filtering shows nothing. Asking again, once they are made, does nothing.
  function fillTextures(filledTexture, { sheet, volume, anisotropy = 1 } = {}) {
    if (!cloudU.uCloudField.value) cloudU.uCloudField.value = filledTexture(sheet, { data: true, aniso: anisotropy });
    if (!cloudBillows.value) cloudBillows.value = filledTexture(volume, { data: true, aniso: anisotropy });
  }
  // The grain a page's grounds are drawn with, which carries a copy of the field in its alpha (`packedShadowGLSL` reads it there:
  // a ground's shader may have no texture unit to spare for the sheet). Made once; the first time it is asked for, the field's own
  // two textures are made with it, so the grain is never filled without the clouds whose shadows it holds.
  let grain = null;
  function grainTexture(filledTexture, fills, { grainAnisotropy = 4, fieldAnisotropy = 1 } = {}) {
    if (!grain) {
      grain = filledTexture(fills.grain, { aniso: grainAnisotropy });
      fillTextures(filledTexture, { ...fills, anisotropy: fieldAnisotropy });
    }
    return grain;
  }
  return {
    textureSize,
    projection: FLARE,
    dip: DIP,
    fadeStart: LOWEST,
    fadeEnd: WHOLE,
    thickness: THICK,
    span: SPAN,
    sheetSpan: CLOUD_SHEET,
    fieldGLSL: CLOUD_FIELD_PARS,
    shadowGLSL: CLOUD_SHADE_PARS,
    packedShadowGLSL: CLOUD_SHADE_FROM_GRAIN,
    uniforms: cloudU,
    billows: cloudBillows,
    overhead,
    place: placeCloudField,
    fillTextures,
    grainTexture,
  };
}
