/**
 * The small world's own kind of ship: a river trader with a high post at either end, put together from the engine's parts. Nothing else has to know of
 * her: she lies at the quay by her name, and rides the water as long, as broad and as deep as her hull is.
 * @module
 */
import { boatInside } from 'roamwright/geometry/ships/ship-decks.js';
import { oars, tiller } from 'roamwright/geometry/ships/ship-fittings.js';
import { hull, rudder } from 'roamwright/geometry/ships/ship-hull.js';
import { mast, shrouds, stays, yard } from 'roamwright/geometry/ships/ship-rig.js';
import { casks, flag, ridingLight } from 'roamwright/geometry/ships/ship-stores.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const lines = { long: 12.5, wide: 3.6, waist: 0.35, rail: 0.7, sheer: [0.9, 0.7], open: true, stern: 'pointed', planks: 'clinker' },
  posts = { prow: { rise: 1.5, curl: 1.2 }, sternpost: { rise: 1.1, curl: 1.2 } },
  colours = { wood: 0x8a6a48, canvas: 0xa8452f, paint: [0, 1, 0x2f6470] };

defineKind('ship', 'riverTrader', {
  title: 'River trader',
  recipe: {
    hull: { part: hull, ...lines, ...posts, ...colours },
    rudder: { part: rudder, on: 'hull.stern' },
    inside: { part: boatInside, on: 'hull.deck', thwarts: [3.2, 1.6, -1.8, -3.4] },
    mast: { part: mast, on: 'hull.deck', ahead: 0.4, high: 8.6, yards: [[0.86, 5.6, 5]] },
    yards: { part: yard, on: 'mast.yards' },
    shrouds: { part: shrouds, on: 'mast.head' },
    stays: { part: stays, on: 'mast.head' },
    tiller: { part: tiller, on: 'hull.stern' },
    oars: { part: oars, on: 'hull.sides', laid: true, ahead: 2.4 },
    casks: { part: casks, on: 'hull.deck', ahead: -0.6 },
    flag: { part: flag, on: 'mast.head', flagColour: 0x2f6470 },
    light: { part: ridingLight, on: 'mast.foot' },
  },
});
