/**
 * The colours a house kit dresses its houses in, as a world gives them (each has a default): window light, curtains, timber, shutters,
 * awnings and washing; the courtyard house's colours, and the kinds of stuff a house is made of. Colours are linear [r, g, b] or sRGB hex numbers, as noted.
 *
 * ```js
 * import { KIT_KEYS, tagGround } from 'roamwright/geometry/builder/house-kit-palette.js';
 *
 * tagGround(kit, 2.5); // its walls stand on ground 2.5 m high
 * const colors = Object.fromEntries(KIT_KEYS.map(key => [key, key === 'roof' ? 0x8a4a34 : 0xcdbfa4])); // for a material each, sRGB hex
 * ```
 *
 * @level matter
 * @need the kinds of stuff a house is made of, to give each a material
 * @module
 */

import { IcosahedronGeometry } from 'three';

/**
 * The kinds a house is made of, one geometry builder and one material each, in the order every kit's arrays are given.
 * `trim` is woodwork too small to cast a shadow worth drawing (window frames, shutters, door leaves); `stain` holds the
 * see-through weathering decals; `rubble`, the unsquared stone of the meanest houses.
 * @type {ReadonlyArray<string>}
 */
export const HOUSE_KEYS = Object.freeze(['wall', 'stone', 'wood', 'roof', 'glass', 'cloth', 'trim', 'stain', 'rubble']);
/**
 * The kinds of a kit: a house's ({@link HOUSE_KEYS}) and after them `timber`, the planks and spars of the boats that lie at a place,
 * whose marks a ship's own material reads (rendering/materials/timber-surface.js).
 * What few places have is in {@link EXTRA_KEYS}.
 * @type {ReadonlyArray<string>}
 */
export const KIT_KEYS = Object.freeze([...HOUSE_KEYS, 'timber']);
/**
 * The kinds a kit carries besides, for what few houses and places have. Their arrays follow those of {@link KIT_KEYS}, in this order, and only if
 * there is something in them: `hide`, the skins of beasts that stand still in a place, whose tags a figure's own material reads; `metal`, sheets of
 * lead, copper or tin on a roof, a dome or a finial; `brick`, courses of it in a wall of stone, or a wall of nothing else.
 * @type {ReadonlyArray<string>}
 */
export const EXTRA_KEYS = Object.freeze(['hide', 'metal', 'brick']);

/** The kinds whose edges hands, wheels and weather wear round (`wornQuads`, geometry/meshes/worn-parts.js). */
export const EDGED_KEYS = Object.freeze(['wall', 'stone', 'rubble', 'wood', 'trim', 'roof', 'timber', 'metal', 'brick']);

/**
 * Sets the ground's height that a kit's walls, woodwork and glass are tagged with. Its cloth is left alone: a cloth's tag says how
 * it hangs in the wind (motion/weather/cloth-wind.js), and none means still; and its boats' timber, whose tags say how its grain runs.
 * @param {object} kit - The kit.
 * @param {number} tag - Metres.
 */
export const tagGround = (kit, tag) => {
  for (const k of KIT_KEYS) if (k !== 'cloth' && k !== 'timber') kit[k].tv = tag;
  for (const k of ['metal', 'brick']) if (kit[k]) kit[k].tv = tag;
};

/**
 * The house kit's default palette. A world passes its own to `createHouseKit({ palette })`; keys it leaves out take these.
 * - `windowLight`: three warm lamplights of lit windows, linear [r, g, b].
 * - `black`: an unlit opening.
 * - `drapes`: the curtains behind windows, linear; `indoors`: the light a curtain takes in a room's shade, as a share of the
 *   street's; `folds`: a drawn curtain's folds across it, the light on each.
 * - `timbers`: a house's timber frame (sRGB hex), picked by where the house stands; `hemp`: rope and lines, linear.
 * - `shutters`, `awnings`, `cloths`: sRGB hex choices for shutters, shop awnings, and washing on a line.
 */
export const HOUSE_PALETTE = Object.freeze({
  windowLight: [
    [1.0, 0.62, 0.28],
    [1.0, 0.74, 0.42],
    [0.92, 0.5, 0.2],
  ],
  black: [0, 0, 0],
  // three muted dyes, linen the commonest: faded madder, ochre, undyed linen twice
  drapes: [
    [0.4, 0.16, 0.12],
    [0.46, 0.36, 0.19],
    [0.6, 0.56, 0.48],
    [0.6, 0.56, 0.48],
  ],
  indoors: 0.3,
  folds: [0.95, 0.6, 1, 0.7],
  // weathered oak, mostly brown, some silvered grey, some tarred dark
  timbers: [0x5a4434, 0x6a5644, 0x6a5644, 0x7c7468, 0x3e3128],
  hemp: [0.3, 0.25, 0.15],
  shutters: [0x2f4a44, 0x4a2a24, 0x2a3a52, 0x3d3324, 0x55452c, 0x304030],
  awnings: [0x8a3a30, 0x2f5a52, 0x9a7a35, 0x3a4a6a, 0x6a3a55],
  cloths: [0xb9ad92, 0x8a3a30, 0x3f5a6a, 0xc9b98a, 0x6a7a4a, 0x9a8a9a, 0xd8d2c4],
});

/**
 * The courtyard house's default colours (sRGB hex choices): `fired`, fired brick of plinths and sills; `timber`, lintels and
 * screens; `clay`, water jars; `awning`, `rugs`, `washing`, the cloth of awnings, hung rugs and washing; `brass`, finials.
 * A world passes its own to `createHouseKit({ courtyard })`.
 */
export const COURTYARD_PALETTE = Object.freeze({
  fired: [0x9a6a4a, 0x8e5f42, 0xa5765a],
  timber: [0x5a4632, 0x4a3828, 0x6a5238, 0x3f3022],
  clay: [0xa0603c, 0xb07048, 0x8f5636],
  awning: [0xb04a32, 0x2f6a7a, 0xc9a24a, 0x7a3a5a, 0xd8cfb8, 0x4a6a3a, 0x9a5a2a],
  rugs: [0x8a2a24, 0x2a3a6a, 0x6a2a3a, 0x9a6a2a, 0x3a5a4a],
  washing: [0xe0d8c4, 0xb9ad92, 0x8a3a30, 0x3f5a6a, 0xc9b98a, 0x2a4a6a, 0xd8c070],
  brass: 0xb8923a,
});

/** A cheap rounded lump, half a metre across (an icosahedron): flower heads, loaves, cabbages. */
export const KIT_LUMP = new IcosahedronGeometry(0.5, 0);
