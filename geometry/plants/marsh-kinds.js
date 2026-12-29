/**
 * What `geometry/plants/plant-marsh.js` grows, each a row of numbers. A world adds its own beside them. Worker-safe.
 *
 * ```js
 * const kinds = Object.keys(MARSH_PLANTS);
 * ```
 *
 * @level whole
 * @need reeds, rushes, water lilies or a water plant of my own
 * @module
 */

/**
 * The kinds, by name; metres and sRGB colours. Their sizes lie within the ranges C. A. Stace's New Flora of the British Isles gives for
 * common reed, bulrush, soft rush, greater pond sedge and white water-lily, and those of F. Bunker and others' Seaweeds of Britain and
 * Ireland for bladder wrack; they were set down from memory, not from a copy at hand. How many stems a clump has is an estimate.
 * - `form`: how it grows: `culm`, `strap`, `rush`, `sedge`, `lily` or `weed`; `sway`: how far it goes with the wind beside a blade of
 *   grass; `spread`: the radius its feet stand in; `high`: [least, most];
 * - `stems`, `leaves`, `girth` (a stem's half-width), `width` (a leaf's), `leaf`: its length, or [least, most]; `lean` as a share of its height;
 * - `greens`, `dead`: colours, and `old`: the share of it that is last year's.
 */
export const MARSH_PLANTS = Object.freeze({
  /** Common reed: `plume` its length, on the share `plumed` of the culms, `plumes` this year's colour and last year's. */
  reed: Object.freeze({
    form: 'culm',
    sway: 0.42,
    spread: 0.6,
    high: Object.freeze([1.15, 2.05]),
    stems: 15,
    leaves: 10,
    girth: 0.0034,
    leaf: Object.freeze([0.2, 0.46]),
    width: 0.0092,
    lean: 0.14,
    old: 0.24,
    plumed: 0.62,
    plume: Object.freeze([0.15, 0.27]),
    plumes: Object.freeze([0x75604f, 0xa8977a]),
    greens: Object.freeze([0x71804a, 0x7f8a52, 0x64763f, 0x8d9159]),
    dead: 0xb09e70,
  }),
  /** Bulrush, or great reedmace; its cob, and the thin spike over it that has shed its pollen. */
  reedmace: Object.freeze({
    form: 'strap',
    sway: 0.4,
    spread: 0.46,
    crowns: 5,
    high: Object.freeze([1.05, 1.95]),
    leaves: 56,
    stems: 3,
    girth: 0.0055,
    width: 0.0088,
    old: 0.16,
    cob: Object.freeze({ long: 0.13, thick: 0.0125, spike: 0.1, colour: 0x55382a }),
    greens: Object.freeze([0x6f8355, 0x7d8f5f, 0x647a4c]),
    dead: 0xab9a70,
  }),
  /** Soft rush: `knot` the colour of its flowers, on the share `flowering` of the stems. */
  rush: Object.freeze({
    form: 'rush',
    sway: 0.5,
    spread: 0.17,
    high: Object.freeze([0.42, 0.98]),
    stems: 95,
    girth: 0.0014,
    lean: 0.62,
    old: 0.16,
    flowering: 0.42,
    knot: 0x6b5236,
    greens: Object.freeze([0x5f7a3c, 0x6b8544, 0x557036]),
    dead: 0xa08a5c,
  }),
  /** Pond sedge: `ear` the colour of its spikes. */
  sedge: Object.freeze({
    form: 'sedge',
    sway: 0.6,
    spread: 0.2,
    high: Object.freeze([0.45, 1.05]),
    leaves: 84,
    stems: 7,
    width: 0.0047,
    greens: Object.freeze([0x6d8048, 0x7c8b4c, 0x5f7441, 0x868c50]),
    dead: 0x9c8557,
    ear: 0x5a4630,
  }),
  /** White water-lily: `pad` a leaf's radius, `under` its red underside, `flower` a petal's length. */
  lily: Object.freeze({
    form: 'lily',
    sway: 0,
    spread: 0.95,
    pads: 21,
    pad: Object.freeze([0.055, 0.14]),
    flowers: 3,
    flower: 0.058,
    greens: Object.freeze([0x4c6b36, 0x587840, 0x446232]),
    under: 0x7a5c3c,
    petal: 0xf0ece2,
    heart: 0xe0b030,
  }),
  /** Bladder wrack on a rock between the tides, combed one way (+z): `lengths` between its forks, `curl` how it wanders, radians, `heap` how deep it lies, `flat` its depth beside its breadth, `tip` the bladders' colour. */
  rockweed: Object.freeze({
    form: 'weed',
    sway: 0,
    combed: true,
    spread: 0.36,
    flat: 1,
    stems: 78,
    leaf: 0.062,
    lengths: 3,
    forking: 0.6,
    curl: 0.7,
    width: 0.0088,
    heap: 0.07,
    bladders: 0.16,
    greens: Object.freeze([0x5a5428, 0x4a4726, 0x675d30, 0x3d3b24]),
    tip: 0x6f6434,
  }),
  /** What a tide leaves along its highest reach (x): weed gone black and dry, `crumbs` of it, sticks and shells. */
  strandline: Object.freeze({
    form: 'weed',
    sway: 0,
    combed: false,
    spread: 0.62,
    flat: 0.5,
    stems: 84,
    leaf: 0.06,
    lengths: 3,
    forking: 0.12,
    curl: 1.3,
    width: 0.0105,
    heap: 0.075,
    crumbs: 300,
    sticks: 5,
    shells: 6,
    greens: Object.freeze([0x3a3226, 0x4a3d2a, 0x5c4c34, 0x33302a, 0x54513a]),
    tip: 0x4a3f2a,
  }),
});
