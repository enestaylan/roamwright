/**
 * People told one by one: a row of data says where somebody stands, where they walk and how they look, and becomes what a crowd system takes. Each is
 * a crowd of one, in a uniform of their own, so that their colors are theirs and nobody else's, and a lower quality leaves them out last.
 *
 * ```js
 * const rows = [{ name: 'The smith', x: 4, z: -7, hair: 0x2a5fd0, build: 1.2 }, { x: -20, z: 1, walk: [[30, 1]], look: 'basket' }];
 * const { people, kinds } = planPeople({ rows, random: mulberry32(7) });
 * const crowds = createCrowdSystem({ scene, camera, renderer, kinds });
 * for (const { list, clothes, x, z, reach, kind, uniform } of people)
 *   crowds.addCrowd(list, { tones: clothes, x, z, range: reach + 300, kind, uniform });
 * ```
 *
 * @level place
 * @need one person as you want them, among many
 * @module
 */
import { DEFAULT_CROWD_LOOKS } from '../../geometry/people/crowd-looks.js';
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { defineKind, kindListOver, kindsOf } from '../../runtime/kinds/kinds.js';
import { PEOPLES, peopleOf } from '../crowds/crowd-kinds.js';
import { walkRound } from '../crowds/crowd-routine.js';
import { stander } from '../crowds/crowd-stander.js';

/** What a person's row may hold: `x` and `z`, and any of these. */
export const PERSON_FIELDS = Object.freeze({
  x: 'number', // where they stand, metres
  z: 'number', // north is -z
  'name?': 'text', // what they are called: the search then finds them
  'rot?': 'number', // the way they face, radians: 0, as they are, faces +z
  'does?': ['wait', 'talk', 'sell', 'buy', 'sit', 'ground', 'kneel'], // what they do where they stand: `wait` unless given; `ground` is to sit on it; or a `movement` the world has told of (`tellTrades`)
  'walk?': 'points', // the points they walk to and back from, `[[x, z], ...]`, stopping at each end
  'round?': 'boolean', // they go on from the last to where they began, rather than back the same way
  'phase?': 'number', // how far on they are in that when the world opens, 0 to 1: so several keep a file; by chance unless given
  'kind?': Object.keys(PEOPLES), // what people they are of, or one of your own by its name: `city` unless given
  'look?': 'text', // their clothes and cut of hair, by a name of the crowd's looks: as their people wear, else `walker`
  'skin?': 'number', // their skin's color, `0xrrggbb`
  'hair?': 'number', // their hair's, never graying: they then go without a hood or a helmet
  'clothes?': 'number', // the main color of what they wear
  'build?': 'number', // how broad, 1 for most
  'size?': 'number', // how tall, 1 for most
});

const UNDYED = Object.freeze([0x8a7a62]),
  PLAIN_LOOK = 'walker', // of a people that has no looks of its own
  BAREHEADED = Object.freeze({ hood: false, helm: false, greyed: 0 }), // whose hair is to be seen, and in its color
  PACE = 1.25, // metres a second
  STAY = 5, // seconds at each end of a walk
  SPREAD = 0.618; // of the way from where one of those who pass begins to where the next does

/**
 * @param {object} options
 * @param {object[]} options.rows Rows of {@link PERSON_FIELDS}.
 * @param {() => number} options.random
 * @param {ReadonlyArray<[string, object]>} [options.looks=DEFAULT_CROWD_LOOKS] The looks there are, each `[name, look]`.
 * @param {string} [options.kind='city'] What people whoever does not say is of.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {ReadonlyArray<number>} [options.clothes] The colors of clothes for whoever does not say.
 * @returns {{ people: { list: object[], clothes: ReadonlyArray<number>, x: number, z: number, reach: number, kind: string, uniform: string }[],
 *   kinds: import('../../runtime/kinds/kinds.js').KindList }} `people`: a crowd for each, `reach` how far from (x, z) they go; `kinds`: the list for
 *   the crowd system, the one given with these people's own words over it.
 * @throws {TypeError} In one line, for a row that is wrong.
 */
export function planPeople({ rows, random, looks = DEFAULT_CROWD_LOOKS, kind = 'city', kinds, clothes = UNDYED }) {
  checkPeople('planPeople', rows, { looks, kind, kinds });
  const own = kindListOver(kinds),
    tell = (name, row) => (defineKind('people', name, row, { list: own, replace: true }), name);
  // The people somebody is of: theirs, or one with a word of their own over it, which those built and dyed alike share, as each is a body to make.
  function kindOfOne({ kind: name = kind, build, skin, hair }) {
    const words = [build !== undefined && `build ${build}`, skin !== undefined && 'own skin', hair !== undefined && 'own hair'].filter(
      Boolean,
    );
    if (!words.length) return name;
    const { title: _title, look, ...row } = peopleOf(name, kinds),
      said = { ...look, ...(build !== undefined && { w: build }), ...(hair !== undefined && BAREHEADED) };
    if (skin !== undefined) delete said.skin; // else their people's would come before their own
    if (hair !== undefined) delete said.hair;
    return tell([name, ...words].join(', '), { ...row, look: said });
  }
  // What they wear and the colors of it: of their people, unless they say.
  function uniformOf(row, theirs) {
    const { look, skin, hair } = row,
      people = peopleOf(theirs, own),
      worn = look ?? (people.looks || people.roles ? null : PLAIN_LOOK);
    if (!worn && skin === undefined && hair === undefined) return theirs;
    return tell(`${theirs}: ${worn} ${skin} ${hair}`, {
      ...(worn && { looks: [worn] }),
      palette: { ...people.palette, ...(skin !== undefined && { skins: [skin] }), ...(hair !== undefined && { hair: [hair] }) },
    });
  }
  const people = rows.map(row => {
    const { x, z, rot = 0, walk, size = 1, does = 'wait' } = row,
      theirs = kindOfOne(row);
    return {
      list: [walk ? walker(row, random) : stander(x, z, rot, random, { scale: size, role: does })],
      clothes: row.clothes === undefined ? clothes : [row.clothes],
      ...{ x, z, kind: theirs, uniform: uniformOf(row, theirs) },
      reach: Math.max(0, ...(walk ?? []).map(([toX, toZ]) => Math.hypot(toX - x, toZ - z))),
    };
  });
  return { people, kinds: own };
}

function walker({ x, z, walk, size = 1, round = false, phase }, random) {
  const points = [[x, z], ...walk].map(([px, pz]) => ({ x: px, z: pz }));
  if (!round) points[0].w = points.at(-1).w = STAY;
  const way = walkRound(points, PACE, { rng: random, size, retrace: !round });
  return { ...way, ...(phase !== undefined && { ph: phase * way.T }), role: 'walk' };
}

/**
 * People who go up and down a way: rows for {@link planPeople}, each with a stretch of the way for his own, half of them setting out from its far end.
 *
 * ```js
 * const rows = passersAlong([street, street.map(([x, z]) => [x, z + 1.2])], { count: 30, looks: ['porter', 'merchant'], most: [4, 9] });
 * ```
 *
 * @param {number[][][]} lanes The same way several times, side by side: `[[x, z], ...]`, each with as many points as the others. They take them in turn.
 * @param {object} options
 * @param {number} options.count How many go there.
 * @param {string[]} options.looks What they wear, by turns.
 * @param {number} [options.stretch=5] How many points of the way one of them goes.
 * @param {[number, number]} [options.most] Between which points three of four of them begin, so that it is busier there; anywhere unless told.
 * @returns {{ x: number, z: number, look: string, walk: number[][] }[]}
 */
export function passersAlong(lanes, { count, looks, stretch = 5, most }) {
  return Array.from({ length: count }, (_, i) => {
    const line = lanes[i % lanes.length],
      whole = [0, Math.max(0, line.length - stretch)],
      [least, last] = i % 4 && most ? most : whole,
      from = Math.min(whole[1], least + Math.floor(((i * SPREAD) % 1) * (last - least))),
      way = line.slice(from, from + stretch);
    if (i % 2) way.reverse();
    const [[x, z], ...walk] = way;
    return { x, z, look: looks[i % looks.length], walk };
  });
}

/**
 * Checks people's rows before anything is made of them.
 *
 * @param {string} call The function they were given to.
 * @param {object[]} rows
 * @param {object} [known]
 * @param {ReadonlyArray<[string, object]>} [known.looks=DEFAULT_CROWD_LOOKS] The looks there are.
 * @param {string} [known.kind='city'] The people of whoever does not say.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [known.kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {object[]} The rows, all right.
 * @throws {Error} In one line.
 */
export function checkPeople(call, rows, { looks = DEFAULT_CROWD_LOOKS, kind = 'city', kinds } = {}) {
  const peoples = Object.keys(kindsOf('people', { builtIn: PEOPLES, list: kinds })),
    does = [...PERSON_FIELDS['does?'], ...Object.keys(kindsOf('movement', { list: kinds }))];
  peopleOf(kind, kinds); // (refused in one line if nobody has told of it)
  return checkWholeRows(call, 'people', rows, {
    ...PERSON_FIELDS,
    'does?': does,
    'kind?': peoples,
    'look?': [...new Set(looks.map(([name]) => name))],
  });
}
