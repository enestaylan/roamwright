/**
 * Who lives in a big city of today: the peoples of it, the colours of their skin and hair, and what somebody of an age wears (looks-today.js).
 *
 * ```js
 * const looks = wardrobeOf({ city: 'american', season: 'wet', quarter: 'office' }); // umbrellas are up
 * ```
 *
 * @level part
 * @need what people wear in the streets of a city of today, by season and quarter
 * @module
 */

import { HELD_THINGS } from '../../motion/crowds/held-things.js';
import { TODAY_LOOKS } from './looks-today.js';

/** The colours their clothes are of, 0xrrggbb: the crowd's `tones`. Most of a street is dark or plain, and a few are not. */
export const TODAY_TONES = Object.freeze([
  0x2a3140, 0x23252a, 0x4b4f55, 0xb8b2a4, 0x39475a, 0x6b7076, 0x8b8576, 0x3d4a3c, 0x5c2b2d, 0xc9c4b8, 0x4f5f72, 0x6e5a47, 0x2f3330,
  0x8a8f94, 0x7f4a3a, 0x9a8055, 0x475a58, 0x6d5563, 0xa8792f, 0x9c3f33, 0xd8cdb4, 0x7d8a6a, 0x7fa0bd, 0xb98584, 0x2f6b6b, 0xdedad0,
]);

/**
 * Skins and the hair that goes with each, and how many of a city's people have them. Black hair is a very dark brown: darker than here it
 * is a hole in the picture, on which no light shows. A place whose people are others than a city's says how many of each `name` it has (`peoplesOf`).
 * @type {readonly { name: string, skins: number[], hair: number[], met: Record<string, number> }[]}
 */
export const TODAY_PEOPLES = Object.freeze([
  {
    name: 'blond',
    skins: [0xe0b8a0, 0xdcb198, 0xd8ac92],
    hair: [0xb8935a, 0xa8824a, 0xc4a26c, 0x9a7443, 0x8f6a3e],
    met: { american: 0, turkish: 0 },
  },
  {
    name: 'fair',
    skins: [0xd8ac92, 0xd2a48a, 0xcd9e84],
    hair: [0x3f2a1b, 0x5a3c22, 0x8a6238, 0xa07c48, 0x6e3a22, 0x2b1d15],
    met: { american: 4, turkish: 2 },
  },
  {
    name: 'olive',
    skins: [0xc99c80, 0xbf8f72, 0xb48669],
    hair: [0x2d2420, 0x34261d, 0x3a291f, 0x452f20],
    met: { american: 2, turkish: 7 },
  },
  { name: 'eastern', skins: [0xc59d78, 0xba906e], hair: [0x2a2422, 0x302825], met: { american: 1.3, turkish: 0.2 } },
  { name: 'brown', skins: [0xa87c62, 0x8a634e], hair: [0x2a2321, 0x312722], met: { american: 1.6, turkish: 0.15 } },
  { name: 'black', skins: [0x705142, 0x584036, 0x44332c], hair: [0x272120, 0x2c2523], met: { american: 2, turkish: 0.05 } },
]);

/** What a look that is `grey` takes in place of its people's own colours: silver to iron, linear 0xrrggbb. */
export const GREY_HAIR = Object.freeze([0x8d8a86, 0xa5a29d, 0x6f6c69, 0xb4b1ac]);

const often = ({ met = {} }, ways) => ways.reduce((share, way) => share * (met[way] ?? 1), 1);

/**
 * The looks of a city's streets, each with how often it is met there (`weight`).
 *
 * @param {object} [o]
 * @param {'american'|'turkish'} [o.city] Which of the two big cities; both alike when left out.
 * @param {'warm'|'cool'|'cold'|'wet'} [o.season='cool'] `wet`: it rains, and umbrellas are up.
 * @param {'office'|'shops'|'homes'} [o.quarter]
 * @param {Partial<Record<'children'|'young'|'grown'|'old', number>>} [o.ages] How often people of an age are met beside others, 1 if it does not
 *   say: many young ones about a university, many children and old ones in a quiet street of flats.
 * @param {number} [o.umbrellas=0] The share of them, 0 to 1, that has an umbrella with them besides, which they hold up as it rains (`getRain` of the crowd).
 * @param {number} [o.most=22] How many looks at most, those met the most: each is a body of its own to make and to hold. Those for sport come besides.
 * @param {readonly TodayLook[]} [o.looks] What is chosen from.
 * @returns {(TodayLook & { weight: number })[]} For `todaysCrowd` (crowd-today.js); of those who alone do something, the riders and those with
 *   a dog, there are always some among them.
 */
export function wardrobeOf({ city, season = 'cool', quarter, ages = {}, umbrellas = 0, most = 22, looks = TODAY_LOOKS } = {}) {
  const ways = [city, season, quarter].filter(Boolean),
    met = looks
      .map(look => ({ ...look, weight: often(look, ways) * (ages[ageOf(look)] ?? 1) }))
      .filter(({ weight }) => weight > 0)
      .sort((a, b) => b.weight - a.weight),
    kept = new Set(ALONE.map(act => met.find(({ does }) => does.includes(act))).filter(Boolean));
  const [asked, about] = [true, false].map(is => met.filter(({ does }) => does.includes('sport') === is));
  for (const look of about) if (kept.size < most) kept.add(look);
  for (const look of asked) kept.add(look); // (a body nobody is asked for is never made)
  const dressed = looks.map(({ name }) => [...kept].find(look => look.name === name)).filter(Boolean);
  return umbrellas > 0 ? withUmbrellas(dressed, umbrellas) : dressed;
}

const CANOPIES = [0x23252a, 0x2f3d55, 0x6a2430, 0x4a5a4c, 0x23252a, 0xa8843f],
  // The rig can pose one held thing. A phone takes the umbrella hand and a furled umbrella is already one.
  BUSY = [...HELD_THINGS, 'phone', 'furled umbrella'];
const canHold = ({ child, does, has = [] }) =>
  !child && !does.some(act => ALONE.includes(act)) && !has.some(([thing]) => BUSY.includes(thing));

// Gives an umbrella to so many of them, by how often each is met, spread over the whole row of looks.
function withUmbrellas(looks, share) {
  const whole = looks.reduce((sum, { weight }) => sum + weight, 0),
    open = looks.filter(canHold),
    able = open.reduce((sum, { weight }) => sum + weight, 0),
    each = able ? Math.min(1, (share * whole) / able) : 0;
  let due = 0,
    given = 0;
  return looks.map(look => {
    if (!canHold(look)) return look;
    due += each * look.weight;
    if (due < look.weight / 2) return look;
    due -= look.weight;
    return { ...look, has: [...(look.has ?? []), ['umbrella', CANOPIES[given++ % CANOPIES.length]]] };
  });
}

const ALONE = ['cycle', 'dog']; // what only some have the clothes or the things for
const ageOf = ({ child, age = 0.3 }) => (child ? 'children' : age < 0.25 ? 'young' : age < 0.7 ? 'grown' : 'old');

/**
 * The skins and hairs of a city's people, each as often as it is met.
 *
 * ```js
 * peoplesOf({ fair: 5, olive: 2 }).map(({ share }) => share.toFixed(2)); // ['0.00', '0.71', '1.00', '1.00', '1.00', '1.00']
 * ```
 *
 * @param {'american'|'turkish'|Record<string, number>} [city] One of the two big cities, or how many there are of each people by its `name` (`TODAY_PEOPLES`): `blond`,
 *   `fair`, `olive`, `eastern`, `brown`, `black`; who is not named is not met.
 * @returns {{ share: number, skins: number[], hair: number[] }[]} `share`: up to which chance, 0 to 1, one of these is drawn.
 */
export function peoplesOf(city) {
  const many = typeof city === 'object' ? ({ name }) => city[name] ?? 0 : people => often(people, [city]),
    all = TODAY_PEOPLES.reduce((sum, people) => sum + many(people), 0);
  let share = 0;
  return TODAY_PEOPLES.map(people => ({ share: (share += many(people) / all), skins: people.skins, hair: people.hair }));
}
