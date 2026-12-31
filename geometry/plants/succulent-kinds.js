/**
 * The kinds of succulent `geometry/plants/plant-succulent.js` grows, each a row of numbers. A world adds its own beside them. Worker-safe.
 *
 * @level whole
 * @module
 */
import { linear } from './plant-parts.js';

const kind = numbers => Object.freeze({ tint: 0.3, dead: 0, ribs: 5, deep: 0.3, spines: 0, spineColour: linear(0xd9cba4), ...numbers });

/**
 * The kinds, by name, sizes in metres; those of the prickly pear, the century plant and the candelabra from published
 * measurements, all others estimates. To each:
 * - `form`: `pads` (flat joints growing one from the rim of another), `rosette` (thick pointed leaves round one heart), `columns`
 *   (ribbed branches that rise side by side) or `globes` (a cluster of ribbed balls);
 * - `crown`: [half-breadth, height] it keeps about within; `tint`: how much of its colour its place tints;
 * - `greens`: its colours, linear, the young first; `old`: that of its oldest wood or dead leaves;
 * - `spines`: their length, 0 for none, and `spineColour`;
 * - of pads: `pads`: how many at most, `rise`: how many stand on one another, `pad`: [length, half-width, half-thickness], `fruit`
 *   and `bloom`: { share of the last pads' places, colour };
 * - of a rosette: `leaves`, `leaf`: [length, half-width, thickness], `spread`: the outermost leaves' angle from the upright, radians,
 *   `curl`: how far a leaf's end turns up (below zero: down) as a share of its length, `teeth` on each edge, `dead`: withered leaves
 *   under it, `mast`: { high, girth, from (the share of it that bears flowers), branches, florets, floret (length), colour };
 * - of columns: `stems`, `trunk`: how high the stem below them is, `girth`: half a branch's thickness, `joints`: its waists, and of
 *   both columns and globes `ribs` round it and `deep`, how far the furrows go in, as a share of its half-thickness;
 * - of globes: `globes`: how many, `girth`: the largest one's half-breadth, `tall`: its height beside that, `bloom`: { share, colour }.
 */
export const SUCCULENTS = Object.freeze({
  // flat grey-green joints on an old woody foot, fruit along the top rims
  pricklyPear: kind({
    form: 'pads',
    crown: [0.95, 1.35],
    greens: [linear(0x7f9464), linear(0x73895f), linear(0x687d5c), linear(0x86905f)],
    old: linear(0x8a7a5e),
    pads: 34,
    rise: 4,
    pad: [0.33, 0.105, 0.017],
    spines: 0.026,
    fruit: { share: 0.4, colour: linear(0x9c3f45) },
    bloom: { share: 0.1, colour: linear(0xe8bd3a) },
  }),
  // a century plant: a rosette of grey-blue swords, toothed, each with a dark end spine
  agave: kind({
    form: 'rosette',
    crown: [1.15, 1.15],
    greens: [linear(0x9aa996), linear(0x87998a), linear(0x7b8d82)],
    old: linear(0x9a8662),
    leaves: 34,
    leaf: [1.2, 0.09, 0.045],
    spread: 1.32,
    curl: 0.16,
    teeth: 8,
    spines: 0.02,
    spineColour: linear(0x4a3528),
    dead: 6,
  }),
  // Adam's needle, as gardens far from the desert have it: many thin green swords, stiff, without teeth
  yucca: kind({
    form: 'rosette',
    crown: [0.7, 0.85],
    greens: [linear(0xb2bf78), linear(0x8c9f5c), linear(0x778c50)],
    old: linear(0xa89a68),
    leaves: 58,
    leaf: [0.74, 0.026, 0.008],
    spread: 1.4,
    curl: 0.05,
    teeth: 0,
    dead: 7,
  }),
  // the same in its one flowering, its mast many times its height
  agaveMast: kind({
    form: 'rosette',
    crown: [1.1, 6],
    greens: [linear(0xa3a889), linear(0x97997a), linear(0x9c9570)],
    old: linear(0x9a8662),
    leaves: 28,
    leaf: [1.15, 0.088, 0.04],
    spread: 1.42,
    curl: 0.02,
    teeth: 8,
    spines: 0.02,
    spineColour: linear(0x4a3528),
    dead: 9,
    mast: { high: 5.6, girth: 0.055, from: 0.52, branches: 19, florets: 14, floret: 0.07, colour: linear(0xc3b25a) },
  }),
  // aloe: a small upright rosette, often several, under a spike of hanging orange tubes
  aloe: kind({
    form: 'rosette',
    crown: [0.45, 0.95],
    greens: [linear(0x8c9f76), linear(0x7d9270), linear(0x8a8a62)],
    old: linear(0x957b55),
    leaves: 18,
    leaf: [0.5, 0.034, 0.026],
    spread: 1.02,
    curl: 0.2,
    teeth: 7,
    spines: 0.007,
    dead: 4,
    mast: { high: 0.95, girth: 0.008, from: 0.68, branches: 0, florets: 54, floret: 0.03, colour: linear(0xd0682f) },
  }),
  // candelabra spurge: four- and five-edged leafless branches curving up from a short trunk
  candelabra: kind({
    form: 'columns',
    crown: [0.95, 2.7],
    greens: [linear(0x7d9058), linear(0x6e8453), linear(0x647a50)],
    old: linear(0x83765f),
    stems: 13,
    trunk: 0.5,
    girth: 0.062,
    joints: 5,
    ribs: 5,
    deep: 0.52,
    spines: 0.012,
  }),
  // a low mat of ribbed buttons sunk in stony ground
  button: kind({
    form: 'globes',
    crown: [0.3, 0.12],
    greens: [linear(0x7f9168), linear(0x748763), linear(0x8d9468)],
    old: linear(0x8b7c62),
    globes: 11,
    girth: 0.085,
    tall: 1.15,
    ribs: 11,
    deep: 0.22,
    spines: 0.022,
    bloom: { share: 0.3, colour: linear(0xc2527c) },
  }),
});
