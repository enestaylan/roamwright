/**
 * The people of a town of today for the engine's crowd (`createCrowdSystem`): the bodies of their looks (looks-today.js), dressed and with
 * what they carry, and which of them do what.
 *
 * @level whole
 * @module
 */

import { HANDLES, carriedToday } from './carried-today.js';
import { farCrowdFigure } from './crowd-far.js';
import { crowdHead } from './crowd-head.js';
import { CROWD_DYE, CROWD_SECOND, crowdArrays, crowdJoint, hairSwings } from './crowd-weld.js';
import { createFigureBuilder } from './figure-body.js';
import { putParts } from './person-parts.js';
import { HAIR_TODAY } from './hair-today.js';
import { overCloth } from './hair-over-cloth.js';
import { pressedBy, underCloth } from './headwear-today.js';
import { GREY_HAIR, peoplesOf, wardrobeOf } from './peoples-today.js';
import { HEAD, HIPS } from '../bodies/figure-bones.js';
import { THING_GRIPS } from '../../motion/crowds/held-things.js';
import { todaysGarments } from './wardrobe-today.js';

const NEAR = 3; // the level of detail of a body near by (figure-body.js): people of a street are many, and none is a hero
const CLOTH = -1; // what is worn is tagged under this (figure-body.js)

// What each hand does (hand-poses.js): it closes on what it holds, and otherwise hangs slack.
const GRIPS = {
  shopping: [0, HANDLES.shopping],
  briefcase: [0, HANDLES.briefcase],
  'hand basket': [0, HANDLES['hand basket']],
  jug: [0, HANDLES.jug],
  phone: [1, 'cradle'],
  'phone at the ear': [1, 'listen'],
  cup: [1, THING_GRIPS.cup],
  umbrella: [1, THING_GRIPS.umbrella],
  'furled umbrella': [0, THING_GRIPS['furled umbrella']],
  stick: [1, THING_GRIPS.stick],
  lead: [0, THING_GRIPS.lead],
  tray: [0, 'flat'],
};
const BAR = 0.014; // how thick the handlebar is that a rider's hands close on
function handsOf({ has = [] }, rides) {
  if (has.some(([thing]) => thing === 'lute')) return { hold: [THING_GRIPS.lute, 'slack'] };
  if (has.some(([thing]) => thing === 'fishing rod')) return { hold: [THING_GRIPS['fishing rod'], THING_GRIPS['fishing rod']] };
  const hold = rides || has.some(([thing]) => thing === 'pram') ? [BAR, BAR] : ['slack', 'slack'];
  for (const [thing] of has) if (GRIPS[thing]) hold[GRIPS[thing][0]] = GRIPS[thing][1];
  return { hold };
}

// A head is larger for the body the smaller the body is: seven and a half heads to a tall one, six to a child.
const headSizeOf = ({ h = 1, child }) => 1.04 * h ** -0.5 * (child ? 1.12 : 1);

// A hand that carries something hangs a little forward of the hip.
const HUNG = ['shopping', 'briefcase', 'hand basket', 'jug'],
  bendOf = ({ has = [] }) => (has.some(([thing]) => HUNG.includes(thing)) ? -0.1 : 0);

// What they have about them as the poser asks for it (motion/crowds/crowd-pose.js): a pack on the back, a phone in the hand.
const SKIRTS = { skirt: 0.56, dress: 0.52 }, // the heights of their hems where none is told (wardrobe-today.js)
  hangsTo = ({ cut, hem = SKIRTS[cut] }) => (cut in SKIRTS ? HIPS - hem : 0);
const bearingOf = ({ wears, has = [] }) => ({
  skirt: Math.max(...wears.map(hangsTo)), // how far under the joints of the thighs a skirt hangs, metres; 0 without one
  laden: wears.some(({ cut }) => cut === 'backpack') || has.some(([thing]) => thing === 'back load'),
  beside: wears.some(({ cut }) => cut === 'cross bag' || cut === 'shoulder bag'),
  phone: has.some(([thing]) => thing === 'phone'),
});

/**
 * Makes the bodies of people of today (figure-body.js), in the garments of today and those the world told of.
 *
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, where a page has more than one world.
 * @returns {(look: object, seed: number, lod: number) => object}
 */
export const todaysBodies = list => createFigureBuilder({ kinds: todaysGarments(list), hairCuts: HAIR_TODAY, putParts }).buildBody;

/**
 * Builds one look of theirs for the crowd: the body near by, farther off and far off, each with what it carries.
 *
 * @param {ReturnType<typeof todaysBodies>} buildBody
 * @param {object} told The look, dyed with the crowd's markers.
 * @param {number} seed The same seed gives the same body.
 * @returns {{ far: object, figures: object[] }} As `buildCrowdLook` (crowd-look.js) gives them.
 */
export function buildTodaysLook(buildBody, told, seed) {
  const look = {
    ...told,
    wears: told.wears.map(piece => (piece.colour === CROWD_DYE || piece.colour === CROWD_SECOND ? { ...piece, worn: 0 } : piece)), // (the road's dust would hide the marker)
    ofCrowd: true, // the hands of another skin are dyed as they are welded
  };
  // the rig is hung on the far body, whose head it takes for one of the kit's own unless told otherwise
  const far = { ...buildBody(look, seed, 1), known: false },
    bodies = [buildBody(look, seed, NEAR), far, buildBody(look, seed, 2)];
  const has = look.has ?? [],
    press = pressedBy(look);
  return {
    far,
    figures: bodies.map(({ parts, short, handSkin, made }, level) => {
      if (press) {
        const { position, skinIndex, aTag } = parts;
        // the head and its hair, not the scarf over them, or it lies on the very skull
        for (let i = 0; i < position.length / 3; i++) if (aTag[i] > CLOTH && crowdJoint(skinIndex[i * 4]) === HEAD) press(position, i * 3);
      }
      return crowdArrays(parts, carriedToday(has, far.sx, level, far.eyeP), {
        supple: level < 2,
        short,
        hands: handSkin,
        made,
        swings: hairSwings(look),
      });
    }),
  };
}

/**
 * Makes the near head of somebody who wears one of these looks: their hair pressed by what is on their head, and lying over their clothes.
 *
 * @param {ReturnType<typeof todaysBodies>} buildBody
 * @param {object} look The look, with its wearer's own `skin` and `hair`.
 * @param {number} seed The look's.
 * @returns {?import('./crowd-head.js').CrowdHead}
 */
export const todaysHead = (buildBody, look, seed) =>
  crowdHead(buildBody, underCloth(look), seed, {
    press: pressedBy(look),
    lay: overCloth(buildBody({ ...look, hairStyle: 'bald', beard: undefined }, seed, NEAR).parts),
  });

// How finely a look's weight is told: it is named so many times among those a part is drawn from.
const PARTS = 4;

// Who has a telephone in the hand may take a picture with it, and who sits on a bench sits on a step and on the grass, lies there and leans at a wall.
const rolesOf = ({ does, has = [] }) => [
  ...does,
  ...(does.includes('phone') && has.some(([thing]) => thing === 'phone') ? ['snap'] : []),
  ...(does.includes('sit') ? ['ground', 'cross', 'lie', 'prone', 'lean'] : []),
];

/**
 * What the crowd system needs for people of today.
 *
 * @param {object} [options]
 * @param {readonly import('./looks-today.js').TodayLook[]} [options.looks] Who they are, with how often each is met (`weight`):
 *   `wardrobeOf` (peoples-today.js) chooses them for a city.
 * @param {readonly import('./looks-today.js').TodayLook[]} [options.characters=[]] Looks besides, of those who are only met where somebody plays that part: a costume, a uniform.
 *   Each is worn by whoever has a role among its `does` that no other look has.
 * @param {string} [options.city] Whose skins and hair they have (`peoplesOf`).
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {{ looks: Array<[string, object]>, byRole: Object<string, string[]>, pickSkinHair: Function,
 *   buildCrowdLook: Function, fars: () => object[] }} Options for `createCrowdSystem`; `fars` makes the figures for its `build`.
 */
export function todaysCrowd({ looks: worn = wardrobeOf(), characters = [], city, kinds } = {}) {
  const looks = [...worn, ...characters],
    byRole = {},
    peoples = peoplesOf(city),
    chances = Array.from({ length: 256 }, (_, i) => i / 256);
  let buildBody = null; // (made only where the page itself has to build)
  for (const { name, does, has, weight = 1 } of looks)
    for (const role of rolesOf({ does, has }))
      for (let i = 0; i < Math.max(1, Math.round(weight * PARTS)); i++) (byRole[role] ??= []).push(name);
  // whoever plays a part nobody here has is dressed as those who walk
  byRole.other = byRole.walk ?? looks.map(({ name }) => name);
  // and of each part those who may be met in a house too, where that is not everybody
  const outside = new Set(looks.filter(({ onlyOutside }) => onlyOutside).map(({ name }) => name));
  for (const [role, names] of outside.size ? Object.entries(byRole) : []) {
    const within = names.filter(name => !outside.has(name));
    if (within.length) byRole[`${role} indoors`] = within;
  }
  return {
    looks: looks.map(({ name, does, met: _met, weight: _weight, onlyOutside: _only, ...look }) => [
      name,
      {
        person: {},
        garb: 'tunic',
        carryBend: bendOf(look),
        hands: handsOf(look, does.includes('cycle')),
        headSize: headSizeOf(look),
        ...bearingOf(look),
        ...look,
      },
    ]),
    byRole,
    pickSkinHair: (_group, _member, i, pick, look) => {
      const chance = pick(i, 41, chances),
        { skins, hair } = peoples.find(({ share }) => chance < share) ?? peoples[0];
      return [looks[look]?.skin ?? pick(i, 39, skins), pick(i, 40, looks[look]?.grey ? GREY_HAIR : hair)];
    },
    buildCrowdLook: (look, seed) => buildTodaysLook((buildBody ??= todaysBodies(kinds)), look, seed),
    fars: () =>
      ['distant', 'remote', 'press'].map(level => farCrowdFigure(level, { skirt: false, pantsColor: 0x343a46, bootColor: 0x343a46 })),
  };
}
