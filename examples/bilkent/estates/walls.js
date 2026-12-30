/**
 * The walls and fences before the gardens of the estates: rubble under ivy and pale stone with dark rails along the villas' lanes, a knee-high wall with red rails before the rows of Bilkent 1,
 * rose render along Flamingo Caddesi. Each is open at its gates and where another street comes in.
 * @module
 */
import { roadsideFences } from 'roamwright/geometry/towns/roadside-fences.js';
import { bareLand } from '../levels.js';
import { BROAD, STREETS, isBuilt, onLots } from './streets.js';

// `high` of the rails over the wall; `gate` metres from one gate to the next, `pier` the posts on both sides of it: half a side, height, colour of the post and of its cap
const FORMS = {
  rubble: {
    ...{ high: 0.85, post: 2.2, bar: 0.13, heads: 'plain', colour: 0xe6e3da, wear: 0.3, gate: 35 },
    wall: { high: 1.7, thick: 0.5, stuff: ['rubble', 0x8f7f75, 0.6] },
  },
  stone: {
    ...{ high: 1, post: 2.4, bar: 0.13, heads: 'plain', colour: 0x2a2c2e, wear: 0.4, gate: 17.5 },
    wall: { high: 0.8, thick: 0.28, stuff: ['stone', 0xcbb6a4, 0.45] },
    pier: { half: 0.24, high: 1.75, colour: 0xcdb9a6, cap: 0xd8cbbb },
  },
  red: {
    ...{ high: 0.24, post: 3, bar: 3, heads: 'plain', colour: 0xa5352b, wear: 0.35, gate: 8 },
    wall: { high: 0.38, thick: 0.24, stuff: ['stone', 0xbdb5a6, 0.5] },
    pier: { half: 0.2, high: 0.95, colour: 0xc9c0b0, cap: 0xa5352b },
  },
  rose: {
    ...{ high: 0.2, post: 3, bar: 3, heads: 'plain', colour: 0x7a4a3e, wear: 0.4, gate: 60 },
    wall: { high: 1.35, thick: 0.26, stuff: ['render', 0xc58f7c, 0.55] },
  },
};

// The street's number, the side of it (`l` left of its line, `r` right), the form, and `where` it runs, if not all along.
const WALLS = [
  { way: 208807797, side: 'r', form: 'stone', where: x => x < 662 },
  { way: 208807797, side: 'l', form: 'rubble', where: x => x < 662 },
  { way: 208807797, side: 'r', form: 'stone', where: (x, z) => x > 676 && z < -1092 },
  { way: 208807797, side: 'l', form: 'rubble', where: (x, z) => x > 676 && z < -1092 },
  { way: 225524329, side: 'l', form: 'red' },
  { way: 225524329, side: 'r', form: 'red' },
  { way: 225524341, side: 'l', form: 'red' },
  { way: 225524341, side: 'r', form: 'red' },
  { way: 225524321, side: 'l', form: 'red' },
  { way: 225524321, side: 'r', form: 'red' },
  { way: 975620591, side: 'l', form: 'rose' },
  { way: 975620592, side: 'l', form: 'rose' },
];

/** @returns {ReturnType<typeof roadsideFences>} Faces at both distances and the solids of the walls. */
export const estateWalls = () =>
  roadsideFences({
    streets: STREETS,
    rows: WALLS,
    forms: FORMS,
    heightAt: bareLand,
    walk: BROAD,
    isOpen: (x, z) => !onLots(x, z, 0.4) && !isBuilt(x, z),
  });
