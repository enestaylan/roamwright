/**
 * Vessels any world on water might have, as specs for the ship kit (createShipKit): a one-masted cargo boat, an open rowing and
 * sailing boat, a shallow-draught clinker longboat under oars and a single square sail, a three-masted ship, and a galley under
 * oars. A world adds its own kinds beside them, or builds from its own table alone; these are starting points, in metres in the
 * ship's frame (middle on the waterline, bow to -z, starboard +x), colours as sRGB hex.
 * @module
 */

/**
 * The kit's presets, by name.
 * @type {Record<'cog' | 'rowingBoat' | 'longboat' | 'threeMaster' | 'galley', object>}
 */
export const SHIP_PRESETS = {
  // A beamy cargo boat, clinker-built: one mast with a square sail, a deckhouse aft and a hatch over her hold.
  cog: {
    len: 12,
    L: 6,
    beam: 2,
    draught: 1,
    waist: 0.6,
    rail: 0.55,
    sheer: [0.6, 0.4],
    rake: [0.12, 0.05],
    stern: 'transom',
    build: 'clinker',
    strakes: 10,
    hull: 0x7e6c56,
    deckTone: 0x9e8c70,
    paint: [0, 0, 0x6e5a3a],
    sail: 0xd0c4a2,
    cabin: [2.2, 5.2, 1.5],
    hatch: [-1.2, 0.8, 1.2],
    masts: [{ z: -0.8, height: 10.5, rig: 'square', yards: [[0.86, 3.5, 6]] }],
    gear: ['windlass', 'tiller', 'anchors', 'fenders', 'coils', 'casks', 'lanterns'],
  },
  // An open double-ended boat: ribs and thwarts inside, a short mast with a lateen sail, a pair of oars at the thole pins.
  rowingBoat: {
    len: 5.6,
    L: 2.8,
    beam: 0.9,
    draught: 0.35,
    waist: 0.02,
    rail: 0.5,
    sheer: [0.3, 0.2],
    rake: [0.1, 0.08],
    stern: 'pointed',
    build: 'clinker',
    strakes: 6,
    open: true,
    thwarts: [-0.4, 0.1, 0.5],
    hull: 0x8c7c64,
    deckTone: 0x9c8c70,
    paint: [0, 0, 0x4a5a40],
    sail: 0xd6caa8,
    masts: [{ z: -1.1, height: 3.8, rig: 'lateen', yard: [5.6, 0.95, 0.8] }],
    oars: { banks: [0.54], n: 1, z: 0.55, gap: 0, reach: [0.8, 1.9] },
    gear: ['tiller', 'oars', 'nets'],
  },
  // A shallow-draught double-ended clinker longboat: high curved stems, open rowing thwarts, one square-rigged mast and a bank of oars a side.
  longboat: {
    len: 17,
    L: 8.5,
    beam: 1.9,
    draught: 0.55,
    waist: 0.28,
    rail: 0.62,
    sheer: [0.85, 0.78],
    rake: [0.16, 0.14],
    stern: 'pointed',
    build: 'clinker',
    strakes: 8,
    open: true,
    thwarts: [-0.52, -0.34, -0.16, 0.02, 0.2, 0.38, 0.56],
    hull: 0x4f4338,
    deckTone: 0x766652,
    paint: [0, 0, 0x3a342e],
    sail: 0xc4b9a0,
    masts: [{ z: -0.4, height: 10.4, rig: 'square', yards: [[0.84, 3.8, 5.8]] }],
    oars: { banks: [0.68], n: 7, z: -4.4, gap: 1.45, reach: [1.1, 2.7] },
    gear: ['steering', 'sweeps', 'anchors', 'fenders', 'coils'],
  },
  // A deep-sea ship, carvel-built: a forecastle and a raised quarterdeck, three square-rigged masts, a crow's nest at the main.
  threeMaster: {
    len: 30,
    L: 15,
    beam: 4,
    draught: 2.3,
    waist: 2.6,
    rail: 1.05,
    sheer: [0.55, 0.35],
    rake: [0.1, 0.03],
    stern: 'transom',
    build: 'carvel',
    strakes: 15,
    wales: [0.55, 1.9],
    fore: [-9.5, 1.4],
    aft: [7, 1.8],
    hull: 0x705c48,
    deckTone: 0x9a8668,
    sail: 0xbcb096,
    hatch: [-3, 1.3, 1.7],
    windows: true,
    masts: [
      {
        z: -8,
        height: 19,
        rig: 'square',
        yards: [
          [0.56, 5.6, 7.6],
          [0.92, 4, 5.6],
        ],
      },
      {
        z: 0.6,
        height: 23,
        rig: 'square',
        yards: [
          [0.54, 6.8, 8.8],
          [0.91, 4.8, 6.8],
        ],
        nest: true,
      },
      { z: 10.5, height: 14, rig: 'square', yards: [[0.62, 3.8, 5.2]] },
    ],
    gear: ['capstan', 'tiller', 'binnacle', 'bowsprit', 'anchors', 'coils', 'casks', 'colours', 'lanterns'],
  },
  // A long galley: one bank of sweeps a side, a square sail amidships and a lateen aft, steered by oars on her quarters.
  galley: {
    len: 36,
    L: 18,
    beam: 3.4,
    draught: 1.4,
    waist: 1.9,
    rail: 0.9,
    sheer: [0.7, 0.5],
    rake: [0.08, 0.02],
    stern: 'transom',
    build: 'carvel',
    strakes: 12,
    wales: [0.45],
    fore: [-13, 0.8],
    aft: [9, 1.3],
    hull: 0x5a4c40,
    deckTone: 0x8a7a64,
    sail: 0xc6b898,
    hatch: [-4, 1.1, 1.6],
    oars: { banks: [0.8], n: 14, z: -10, gap: 1.5 },
    masts: [
      { z: -2, height: 18, rig: 'square', yards: [[0.6, 5.4, 7]] },
      { z: 14, height: 12, rig: 'lateen', yard: [11, 0.92, 0.5] },
    ],
    gear: ['steering', 'anchors', 'sweeps', 'colours'],
  },
};
