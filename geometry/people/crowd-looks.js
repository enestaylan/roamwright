/**
 * How the people of a crowd look, as rows a world adds its own to: their clothes, what they wear and carry over them, and the skins
 * and hair they are dyed with. Which kind of crowd wears which look is in motion/crowds/crowd-kinds.js.
 *
 * ```js
 * const [[, walker]] = DEFAULT_CROWD_LOOKS;
 * const looks = [...DEFAULT_CROWD_LOOKS, ['smoker', { ...walker, item: 'pipe' }]]; // a row of a world's own beside the engine's
 * ```
 *
 * @level whole
 * @need the clothes, skins and hair a crowd is made of, to add my own to
 * @module
 */

import { FIREWOOD } from './crowd-dress.js';
import { CROWD_DYE, CROWD_PANTS, CROWD_SECOND } from './crowd-weld.js';
import { BEARER_POLE } from '../bodies/figure-bones.js';

/** Default human skin tone palette (sRGB hex) for instanced crowds. */
export const DEFAULT_CROWD_SKINS = Object.freeze([0xebb99b, 0xd6a784, 0xbd8a65, 0xa16b4d, 0x895440, 0x673c2b, 0xc09179]);

/** Default hair colour palette (sRGB hex) for instanced crowds. */
export const DEFAULT_CROWD_HAIR = Object.freeze([0x211914, 0x36251b, 0x593e2a, 0x292321, 0x71492b, 0x9c8b7c, 0x76412a]);

const LEATHER = 0x3a2c22,
  STRAP = 0x33261a,
  FLAX = 0x8c8372,
  RINGS = 0x5d5a55; // mail

// What the looks are dressed in, piece by piece (geometry/people/wardrobe.js); the cuts are few, for each is hung but once.
const hose = { cut: 'hose', colour: CROWD_PANTS },
  boots = { cut: 'boots', colour: 0x2a221c, top: 0.38 },
  belt = { cut: 'belt', colour: STRAP },
  tunic = { cut: 'tunic', colour: CROWD_DYE, hem: 0.66, sleeve: 0.62 },
  gown = { cut: 'robe', colour: CROWD_DYE, cloth: 'linen', drop: 0.045, flare: 1.85, hem: 0.17, cuffs: false },
  robe = { cut: 'robe', colour: CROWD_DYE, drop: 0.03, hem: 0.21 },
  sash = { cut: 'belt', colour: STRAP, wide: 0.03, buckle: 0 },
  waistcoat = { cut: 'waistcoat', colour: CROWD_SECOND },
  shawl = { cut: 'cape', colour: CROWD_SECOND },
  cloak = { cut: 'cloak', colour: CROWD_SECOND, hem: 0.34 },
  hauberk = { cut: 'hauberk', colour: RINGS, sleeve: 0.34 },
  jack = { cut: 'jack', colour: LEATHER, hem: 0.76, studs: 0x7b7d7c },
  pelt = { cut: 'cape', colour: CROWD_SECOND, cloth: 'fur', thick: 0.013, ragged: 1 },
  MAN = [
    { wears: [hose, boots, tunic, belt] },
    { wears: [hose, boots, { cut: 'shirt', colour: FLAX }, { ...waistcoat, colour: CROWD_DYE }, belt] },
    { wears: [hose, boots, tunic, belt, cloak] },
  ],
  WOMAN = [{ wears: [gown, sash] }, { wears: [gown, waistcoat, sash] }, { wears: [gown, sash, shawl] }],
  SOLDIER = [{ wears: [hose, boots, tunic, hauberk, belt] }, { wears: [hose, boots, tunic, jack, belt] }],
  RAIDER = [{ wears: [boots, robe, belt, shawl] }, { wears: [hose, boots, tunic, { ...hauberk, sleeve: 0.27 }, belt] }],
  HERDER = [{ wears: [hose, boots, tunic, belt, pelt] }, { wears: [hose, boots, { ...tunic, cloth: 'leather' }, belt, pelt] }];

// A look of somebody with a head and a body of the sculpted kind, and what its people choose among: one face, which each one's own seed
// bends, under several cuts of hair, and their clothes.
const person = (faceSeed, cuts, clothes, own) => ({
  person: {},
  either: [cuts.map(cut => ({ faceSeed, ...cut })), clothes],
  ...own,
});
const bearing = ({ either, gear: _, ...look }) => ({ ...look, ...either[0][0], ...either[1][0], fist: BEARER_POLE });
const SOLDIERS = [
    { hairStyle: 'cropped', helm: true },
    { hairStyle: 'cropped', helm: 'open', beard: 'short' },
  ],
  RAIDERS = [
    { hood: CROWD_DYE, beard: 'full' },
    { hood: CROWD_SECOND, beard: 'short' },
  ],
  soldier = person(131, SOLDIERS, SOLDIER, { w: 1.06, gear: ['swordBelt'] }),
  raider = person(137, RAIDERS, RAIDER, { w: 1.02, gear: ['tulwar', 'leatherShield'] }),
  herder = person(
    139,
    [
      { hairStyle: 'tail', beard: 'full' },
      { hairStyle: 'shaggy', beard: 'short' },
    ],
    HERDER,
    {},
  );

/**
 * Default generic crowd looks: `[name, figureLookSpec]`. A look's `gear` names what is worn and carried over its clothes (`CROWD_GEAR` in
 * geometry/people/crowd-dress.js), its `either` what its people choose among (geometry/people/crowd-either.js), and `carryBend` is the bend (radians) of a left
 * forearm that carries. Index 0 (`walker`) supplies the skeleton used to bake the shared distant and remote walk clips; a look's place in the
 * table sets its seed, so a world adds its own at the end.
 */
export const DEFAULT_CROWD_LOOKS = Object.freeze([
  [
    'walker',
    person(101, [{ hairStyle: 'parted' }, { hairStyle: 'cropped', beard: 'stubble' }, { hairStyle: 'wavy', beard: 'short' }], MAN),
  ],
  [
    'apron',
    person(103, [{ hairStyle: 'bun' }, { hairStyle: 'plait' }, { hood: CROWD_SECOND }], WOMAN.slice(0, 2), { fem: true, gear: ['apron'] }),
  ],
  [
    'hood',
    person(
      107,
      [
        { hood: CROWD_DYE, beard: 'full' },
        { hood: CROWD_SECOND, beard: 'short' },
      ],
      [MAN[2], { wears: [boots, robe, belt, shawl] }],
      { w: 1.06 },
    ),
  ],
  [
    'basket',
    person(109, [{ hairStyle: 'plait' }, { hairStyle: 'halfTied' }, { hairStyle: 'bun' }], WOMAN, {
      fem: true,
      gear: ['basket'],
      carryBend: -0.68,
    }),
  ],
  [
    'sack',
    person(113, [{ hairStyle: 'curly' }, { hairStyle: 'balding', beard: 'full' }], MAN.slice(0, 2), {
      age: 0.6,
      w: 1.1,
      gear: ['sack'],
      carryBend: -0.16,
    }),
  ],
  [
    'cap',
    person(
      127,
      [
        { hairStyle: 'cropped', beard: 'full' },
        { hairStyle: 'cropped', beard: 'moustache' },
      ],
      MAN.slice(0, 2),
      { gear: ['cap'] },
    ),
  ],
  ['soldier', soldier],
  ['fur', herder],
  [
    'finery',
    person(149, [{ hairStyle: 'bob' }, { hairStyle: 'halfTied' }, { hairStyle: 'bun' }], [WOMAN[1], { wears: [gown, sash, cloak] }], {
      fem: true,
    }),
  ],
  ['trooper', { ...soldier, gear: ['swordBelt', 'shortsword', 'roundShield'] }],
  ['raider', raider],
  ['soldier bearer', bearing(soldier)],
  ['raider bearer', bearing(raider)],
  ['fur bearer', bearing(herder)],
  [
    'sapper',
    person(
      151,
      [
        { hairStyle: 'ragged', beard: 'full' },
        { hairStyle: 'cropped', helm: 'open', beard: 'short' },
      ],
      SOLDIER.slice(1),
      {
        w: 1.04,
        fist: FIREWOOD.r,
        gear: ['swordBelt', 'satchel', 'firewood'],
      },
    ),
  ],
]);
