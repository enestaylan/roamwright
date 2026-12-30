/**
 * The data of a whole world as its author writes it (world.js): what is left out filled in, and what is wrong told in one line.
 *
 * @level world
 * @module
 */
import { checkHomes } from '../../geometry/towns/home-rows.js';
import { checkPeople } from '../../motion/towns/people-rows.js';
import { checkViews } from '../../runtime/visitor/named-views.js';
import { checkRows, checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { checkOptions } from '../../runtime/kinds/check-options.js';
import { MACHINE_FIELDS } from '../machines/machine-fields.js';
import { LAMP_FIELDS } from './world-lamps.js';
import { ROAD_FIELDS } from './world-land.js';
import { PLACE_FIELDS } from '../maps/place-kinds.js';
import { WORLD_PARTS } from './world-parts.js';

const DATA = [
    'name',
    'seed',
    'roads',
    'places',
    'addresses',
    'start',
    'styles',
    'kinds',
    'keys',
    'words',
    'canvas',
    'host',
    'build',
    'onFrame',
  ],
  START_FIELDS = ['x', 'z', 'up', 'look', 'fly'];

const byNumber = (given, field) => (typeof given === 'number' || Array.isArray(given) ? { [field]: given } : given);
/**
 * The rows an author wrote for a part, where there are any.
 *
 * @param {object | false | Function} part What the part was given.
 * @param {string} field Which of its fields holds them.
 * @returns {object[]}
 */
export const rowsOf = (part, field) => (Array.isArray(part?.[field]) ? part[field] : []);

function startOf(given, roads) {
  const [from, to] = roads[0]?.line ?? [
      [0, 0],
      [0, -20],
    ],
    start = { x: from[0], z: from[1], look: to, fly: true, ...(given && checkOptions('createWorld: start', given, START_FIELDS)) };
  checkRows('createWorld', 'start', [start], { x: 'number', z: 'number', 'up?': 'number' });
  if (start.up !== undefined && !start.fly)
    throw new TypeError('createWorld: start.up is how high one begins who flies, and fly: false begins on foot');
  if (!start.look.slice(0, 2).every(Number.isFinite) || start.look.length !== 2)
    throw new TypeError(`createWorld: start looks at a point of the ground, look: [x, z] (it is ${JSON.stringify(start.look)})`);
  return start;
}

/**
 * Reads the options of `createWorld`.
 *
 * @param {object} options As its author gave them.
 * @returns {object} `name`, `seed`, `roads`, `places`, `styles`, `kinds`, `keys`, `host`, `build` and `onFrame`, each there; `given`, what
 *   each part was given, in its long form; and `start`, where the visitor begins.
 * @throws {TypeError} In one line, for an option that is not there or holds what it cannot.
 */
export function worldData(options) {
  checkOptions('createWorld', options, [...DATA, ...Object.keys(WORLD_PARTS)]);
  const {
    name = 'A small world',
    seed = 0,
    roads = [],
    places = [],
    styles,
    kinds,
    keys = [],
    host = globalThis,
    build = () => {},
    onFrame = () => {},
  } = options;
  const given = {
    ...options,
    houses: byNumber(options.houses ?? false, 'houses'),
    machines: Array.isArray(options.machines) ? { list: options.machines } : (options.machines ?? false),
    lamps: Array.isArray(options.lamps) ? { list: options.lamps } : (options.lamps ?? false),
    trees: byNumber(options.trees, 'count'),
    people: byNumber(options.people ?? (roads.length ? {} : false), Array.isArray(options.people) ? 'list' : 'count'),
    films: byNumber(options.films ?? false, 'films'),
    views: Array.isArray(options.views) ? { views: options.views } : (options.views ?? false),
    tells: options.tells ?? false,
    addresses: options.addresses === true ? {} : (options.addresses ?? {}),
    bird: typeof options.bird === 'string' ? { kind: options.bird } : options.bird,
  };
  checkWholeRows('createWorld', 'roads', roads, ROAD_FIELDS);
  checkWholeRows('createWorld', 'places', places, PLACE_FIELDS);
  for (const place of places)
    if (place.sight && (place.sight.length !== 3 || (place.kind && place.kind !== 'landmark')))
      throw new TypeError(`createWorld: "${place.name}" needs a landmark with sight [x, y, z]`);
  checkWholeRows('createWorld', 'machines', rowsOf(given.machines, 'list'), MACHINE_FIELDS);
  checkWholeRows('createWorld', 'lamps', rowsOf(given.lamps, 'list'), LAMP_FIELDS);
  if (kinds !== undefined && !(kinds instanceof Map))
    throw new TypeError(
      "createWorld: kinds is a list of createKindList(), told by defineKind(family, name, row, { list }); a page's one world needs none",
    );
  const { kind, crowds, createCrowds } = given.people || {};
  checkPeople('createWorld', rowsOf(given.people, 'list'), { kinds, kind, looks: crowds?.looks ?? createCrowds?.looks });
  checkHomes('createWorld', rowsOf(given.houses, 'houses'), {
    styles: given.houses?.styles ?? (styles && Object.keys(styles)),
    kinds,
  });
  if (given.views?.views) checkViews('createWorld', given.views.views);
  const start = startOf(options.start, roads);
  return { name, seed, roads, places, styles, kinds, keys, host, build, onFrame, given, start };
}
