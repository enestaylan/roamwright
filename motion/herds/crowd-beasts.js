/**
 * The animals of streets and yards (dogs, cats, hens): what each does there, and planners that send them along the ways people
 * walk or about a yard, as herds. A creature of a world's own goes there too, once its row says what it does in the `street`.
 *
 * ```js
 * defineKind('creature', 'fox', { title: 'Fox', street: { ...STREET_BEAST_KINDS.dog, tints: [0xc8703a], heel: undefined } });
 * defineKind('creature', 'yard goose', { title: 'Goose', breed: 'goose', street: { ...STREET_BEAST_KINDS.hen, build: 'yard goose', tints: [0xffffff] } });
 * ```
 *
 * @level place
 * @need dogs, cats and hens in the streets and yards of a town
 * @module
 */

import { COATS } from '../../geometry/animals/coat-breeds.js';
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { kindsOf } from '../../runtime/kinds/kinds.js';
import { freeWalker, goWith } from '../crowds/crowd-companions.js';
import { seedAt } from '../crowds/crowd-gather.js';
import { walkRound } from '../crowds/crowd-routine.js';

const NEAREST = 4;

/**
 * Default presets for small ambient town and farmyard animals (`dog`, `cat`, `hen`).
 * Each entry defines build kind, scale `[min, spread]`, walking speed (m/s), weighted halt rests
 * `[name, probability, [minSeconds, maxSeconds]]`, LOD skin levels, draw reach (m), and coat tints. `heel` says which share of a
 * kind goes with an owner, how far to the side and ahead, the seconds it runs on before, and its rest where they halt.
 */
export const STREET_BEAST_KINDS = Object.freeze({
  dog: {
    build: 'dog',
    look: { kind: 'hound', breed: 'streetDog', h: 1, c1: 'shared', girth: 1.02, depth: 1.02, bone: 0.98 },
    size: [0.32, 0.07],
    speed: 1.3,
    rests: [
      ['sniff', 0.45, [3, 10]],
      ['sit', 0.25, [12, 40]],
      ['lie', 0.14, [40, 150]],
      ['side', 0.09, [60, 240]],
      ['curl', 0.07, [60, 240]],
    ],
    span: 32,
    side: 0.7,
    heel: { share: 0.4, side: [0.5, 0.25], ahead: 0.8, dash: [0.5, 0.9], rest: 1 }, // those that go with an owner, and how they rest at a halt
    levels: [
      { skin: 2, cell: 0, from: 0, most: NEAREST },
      { skin: 0, cell: 0, from: 5, most: 12 },
      { skin: 1, cell: 0, from: 12 },
      { skin: 1, cell: 0.14, from: 28 },
    ],
    reach: 160,
    coats: COATS.dog, // each in one of its own
    tints: [0xffffff],
  },
  cat: {
    build: 'cat',
    look: { kind: 'hound', breed: 'cat', h: 1, c1: 'shared' },
    size: [0.16, 0.03],
    speed: 0.5,
    rests: [
      ['sit', 0.45, [20, 70]],
      ['lie', 0.55, [60, 240]],
    ],
    span: 14,
    side: 0.9,
    levels: [
      { skin: 2, cell: 0, from: 0, most: NEAREST },
      { skin: 0, cell: 0, from: 4, most: 12 },
      { skin: 1, cell: 0, from: 10 },
      { skin: 1, cell: 0.2, from: 20 },
    ],
    reach: 90,
    coats: COATS.cat, // barred, ginger, black, white, or patched, each in its own
    tints: [0xffffff],
  },
  hen: {
    build: 'hen',
    coat: 'brown',
    size: [0.88, 0.16],
    speed: 0.25,
    moments: 12,
    rests: [
      ['peck', 0.85, [5, 18]],
      ['settle', 0.15, [30, 100]],
    ],
    levels: [
      { skin: 0, cell: 0, from: 0, most: NEAREST },
      { skin: 1, cell: 0, from: 5 },
      { skin: 2, cell: 0, from: 20 },
    ],
    reach: 80,
    tints: [0xffffff, 0xd8c8b8, 0xb89888, 0xf0e0c8],
  },
});

/**
 * What a creature does in a street or a yard: the word `street` of a world's own row, or the engine's.
 * @param {string} name A creature; one that has no such word is refused.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {object} A row like those of `STREET_BEAST_KINDS`.
 */
export function streetBeast(name, kinds) {
  const told = kindsOf('creature', { list: kinds }),
    street = told[name]?.street ?? (Object.hasOwn(STREET_BEAST_KINDS, name) ? STREET_BEAST_KINDS[name] : null);
  if (street) return street;
  const known = [...Object.keys(STREET_BEAST_KINDS), ...Object.keys(told).filter(kind => told[kind].street)];
  throw new Error(`No creature "${name}" goes about a street: its row has no \`street\`. Did you mean "${nearestWord(name, known)}"?`);
}

/**
 * Extracts walk segments longer than `least` metres from a crowd member list as `[x, z, dx, dz, len]`.
 *
 * @param {object[]} people Crowd records (with `legs` or `sp`/`len`).
 * @param {number} [least=6] Minimum segment length in metres.
 * @returns {Array<[number, number, number, number, number]>}
 */
export function waysOf(people, least = 6) {
  const ways = [];
  for (const g of people)
    if (g.legs) {
      for (const l of g.legs) if (l.len > least) ways.push([l.x0, l.z0, l.dx, l.dz, l.len]);
    } else if (g.sp > 0 && g.len > least) ways.push([g.ax, g.az, g.dx, g.dz, g.len]);
  return ways;
}

/**
 * Draws a weighted rest index and duration (seconds) from a beast kind's `rests` table.
 * @param {object} kind Beast kind preset.
 * @param {() => number} random Seeded RNG.
 * @returns {{ rest: number, w: number }}
 */
function restOf(kind, random) {
  let pick = random(),
    k = 0;
  while (k < kind.rests.length - 1 && pick > kind.rests[k][1]) pick -= kind.rests[k++][1];
  const [least, most] = kind.rests[k][2];
  return { rest: k, w: least + random() * (most - least) };
}

/**
 * Compiles a closed walk round through `[x, z]` waypoints with per-halt rest poses for a beast kind.
 * @param {object} kind Beast kind preset.
 * @param {() => number} R Seeded RNG.
 * @param {Array<[number, number]>} points Waypoint coordinates in metres.
 * @returns {ReturnType<typeof walkRound>}
 */
function roundThrough(kind, R, points) {
  const halts = points.map(([x, z]) => ({ x, z, ...restOf(kind, R) })),
    g = walkRound(halts, kind.speed, { rng: R, size: kind.size[0], spread: kind.size[1] });
  g.legs.forEach((leg, i) => {
    const halt = halts[(i + 1) % halts.length];
    leg.graze = true;
    leg.rest = halt.rest;
  });
  return g;
}

/**
 * Plans a beast's round of 2 to 4 halts along a pedestrian way segment `[x0, z0, dx, dz, len]`.
 * @param {object} kind Beast kind preset.
 * @param {() => number} random Seeded RNG.
 * @param {[number, number, number, number, number]} way Street segment.
 * @returns {ReturnType<typeof walkRound>}
 */
function wayRound(kind, random, way) {
  const [x0, z0, dx, dz, len] = way,
    span = Math.min(len, kind.span),
    start = random() * (len - span),
    n = 2 + Math.floor(random() * 3),
    points = [];
  for (let i = 0; i < n; i++) {
    const u = (start + random() * span) / len,
      across = (random() - 0.5) * 2 * kind.side;
    points.push([x0 + dx * u - (dz / len) * across, z0 + dz * u + (dx / len) * across]);
  }
  return roundThrough(kind, random, points);
}

/**
 * Sends a share of a street's dogs out with an owner each: a walker who goes alone. The dog keeps to one side of them, runs ahead
 * now and then, and stops and turns where they do. The others keep the rounds they had.
 * @param {object[]} beasts The kind's rounds, changed in place.
 * @param {object[]} people Crowd records.
 * @param {object} kind Beast kind preset with a `heel`.
 * @param {number} seed Their own stream.
 * @returns {number} How many go with somebody.
 */
export function heelBeasts(beasts, people, { heel }, seed) {
  const random = mulberry32(seed),
    owners = people.filter(g => freeWalker(g) && (g.legs ? g.distance : Math.hypot(g.bx - g.ax, g.bz - g.az)) > 12);
  let n = 0;
  for (let i = 0; i < beasts.length && owners.length; i++) {
    if (random() >= heel.share) continue;
    const [owner] = owners.splice(Math.floor(random() * owners.length), 1),
      side = (random() < 0.5 ? -1 : 1) * (heel.side[0] + random() * heel.side[1]),
      way = goWith(owner, { side, back: -heel.ahead * random(), lag: 0 });
    for (const leg of way.legs ?? []) {
      delete leg.role;
      delete leg.yaw;
      leg.graze = true;
      leg.rest = heel.rest;
    }
    beasts[i] = { ...way, ph: beasts[i].ph, s: beasts[i].s, dash: heel.dash[0] + random() * heel.dash[1] };
    n++;
  }
  return n;
}

/**
 * A beast with places of its own.
 *
 * @param {object} preset What it does in a street (`streetBeast`).
 * @param {object} row
 * @param {{ x: number, z: number, yaw?: number, y?: number, rest?: string, seconds?: number }[]} row.places Where it stays: with one place it is always there, `yaw` the way its head lies,
 *   radians, 0 to +z, `y` how high it lies, metres (the ground's unless given); with more it goes from one to the next in a straight line and round again, and stays `seconds` at each;
 *   a `y` they all have is the height of the whole round, as on a terrace, and one that only some have is refused. `rest`: one of its
 *   kind's rests (`lie`).
 * @param {number} [row.size] How large it is, as its kind's `size` tells it.
 * @param {number} [row.coat] The colour it is, 0xrrggbb, where its kind has no coats.
 * @param {() => number} random
 * @returns {object} Its row for a crowd.
 */
export function restingBeast(preset, { places, size: told, coat }, random) {
  const size = told ?? preset.size[0] + random() * preset.size[1],
    restAt = ({ rest = 'lie' }) => {
      const nth = preset.rests.findIndex(([name]) => name === rest);
      if (nth < 0) throw new RangeError(`A beast does not "${rest}": it can ${preset.rests.map(([name]) => name).join(', ')}`);
      return nth;
    },
    [{ x, z, yaw = 0, y }] = places,
    own = { s: size, ph: random() * 60, ...(coat !== undefined && { coat }) };
  if (places.length === 1)
    return {
      ...{ ax: x, az: z, bx: x, bz: z, sp: 0, yaw, graze: true, steady: true, rest: restAt(places[0]) }, // (used to people: it does not get up for them)
      ...own,
      ...(y !== undefined && { ground: y }),
    };
  if (places.some(place => place.y !== y))
    throw new RangeError('A beast goes from place to place at one height: give all its places the same `y`, or none');
  const round = walkRound(
    places.map(place => ({ x: place.x, z: place.z, yaw: place.yaw, w: place.seconds ?? preset.rests[restAt(place)][2][1] })),
    preset.speed,
    { rng: random, size, spread: 0 },
  );
  round.legs.forEach((leg, i) => {
    leg.graze = true;
    leg.rest = restAt(places[(i + 1) % places.length]);
  });
  return Object.assign(round, { ph: random() * round.T, ...(coat !== undefined && { coat }), ...(y !== undefined && { ground: y }) });
}

/**
 * Creates `streetBeasts` and `beastsAbout` helpers bound to a world's `addCrowd` and `herdLook` functions.
 *
 * @param {object} config
 * @param {Function} config.addCrowd Adds a crowd: `(list, { tones, x, z, range, kind, beasts, space })`, as a crowd system's does.
 * @param {Function} config.herdLook Herd skin look registry `(build, coat, options)`.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [config.kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {{ streetBeasts: Function, beastsAbout: Function, beastsLed: Function, beastsAtRest: Function }}
 */
export function createStreetBeasts({ addCrowd, herdLook, kinds }) {
  const lookOf = preset =>
    herdLook(preset.build, preset.coat ?? preset.look.breed, {
      levels: preset.levels,
      speed: preset.speed,
      moments: preset.moments,
      rests: preset.rests.map(r => r[0]),
      look: preset.look ?? null,
      coats: preset.coats,
      size: preset.look ? preset.size[0] + preset.size[1] / 2 : 1,
      reach: preset.reach,
      peck: preset.rests.some(([rest]) => rest === 'peck'),
    });

  /**
   * Puts so many of each kind on the ways of `people`: `{ dog: 6, cat: 3 }`.
   */
  function streetBeasts(people, random, counts, cx, cz, range, space) {
    const ways = waysOf(people, 6);
    if (!ways.length) return;
    for (const [kind, n] of Object.entries(counts)) {
      if (!n) continue;
      const K = streetBeast(kind, kinds),
        list = Array.from({ length: n }, () => wayRound(K, random, ways[Math.floor(random() * ways.length)]));
      if (K.heel) heelBeasts(list, people, K, seedAt(cx, cz, 7));
      addCrowd(list, { tones: K.tints, x: cx, z: cz, range, kind: 'herd', beasts: lookOf(K), space });
    }
  }

  /**
   * Populates beasts of `kind` (`'hen'`, `'dog'`, or one of the world's own) wandering around each `[x, z, count, reach]` spot.
   */
  function beastsAbout(kind, spots, random, cx, cz, range, space) {
    const preset = streetBeast(kind, kinds),
      list = [];
    for (const [x, z, n, reach] of spots)
      for (let i = 0; i < n; i++) {
        const points = [];
        for (let k = 0; k < 3 + Math.floor(random() * 3); k++) {
          const a = random() * TAU,
            r = 0.3 + random() * (reach - 0.3);
          points.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
        }
        list.push(roundThrough(preset, random, points));
      }
    if (list.length) addCrowd(list, { tones: preset.tints, x: cx, z: cz, range, kind: 'herd', beasts: lookOf(preset), space });
  }

  /**
   * Adds beasts of a kind that something else moves: dogs on their leads (dogs-on-leads.js).
   */
  function beastsLed(kind, list, cx, cz, range, sp) {
    const preset = streetBeast(kind, kinds);
    return list.length && addCrowd(list, { tones: preset.tints, x: cx, z: cz, range, kind: 'herd', beasts: lookOf(preset), space: sp });
  }

  /**
   * Adds beasts that have places of their own: asleep in the sun, on a wall, or going from one to the next and staying a while.
   */
  function beastsAtRest(rows, random, cx, cz, range, space) {
    for (const kind of new Set(rows.map(row => row.kind))) {
      const preset = streetBeast(kind, kinds),
        list = rows.filter(row => row.kind === kind).map(row => restingBeast(preset, row, random));
      addCrowd(list, { tones: preset.tints, x: cx, z: cz, range, kind: 'herd', beasts: lookOf(preset), space });
    }
  }

  return { streetBeasts, beastsAbout, beastsLed, beastsAtRest };
}
