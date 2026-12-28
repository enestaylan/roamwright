/**
 * Sets things out where there is room for them: in a row on a shelf, strewn over a table, heaped in a bowl, in courses in a hold.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { spread } from 'roamwright/geometry/props/spread.js';
 * import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
 *
 * const shelf = new GeometryBuilder();
 * spread(shelf, { things: [THINGS.jug, THINGS.cup], lay: 'row', wide: 1.4, deep: 0.3, gone: [2] }); // somebody has the third
 * ```
 *
 * @level part
 * @need many things set out in a row, strewn, heaped or stacked
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { assembleFitted, definePart } from '../builder/assemble.js';
import { standAt } from './craft.js';

/**
 * How much room a thing takes, from what the whole or its first part is told or takes, or as its kind reckons it (`takesRoom`), where no word says it: a row of
 * so many seats.
 *
 * @param {{ recipe: object, usual?: object, takesRoom?: (told: object) => { wide: number, deep: number, high: number, back?: number } }} thing The kind's row.
 * @param {object} [told] What else the whole will be told.
 * @returns {{ wide: number, deep: number, high: number, back?: number }} Metres; `back` where it does not stand about its middle: how far it reaches behind its joint, 0 for what hangs
 *   on a wall or stands with its back at it.
 */
export function roomOf({ recipe, usual, takesRoom }, told = {}) {
  const [first] = Object.values(recipe),
    size = told.size ?? usual?.size ?? 1;
  if (takesRoom) {
    const { wide, deep, high, back = deep / 2 } = takesRoom({ ...usual, ...told });
    return { wide: wide * size, deep: deep * size, high: high * size, back: back * size };
  }
  const read = word => told[word] ?? first[word] ?? usual?.[word] ?? first.part.takes[word]?.[0];
  return {
    wide: (read('wide') ?? read('long') ?? 0.1) * size,
    deep: (read('deep') ?? (read('wide') ? (read('long') ?? read('wide')) : read('thick')) ?? 0.1) * size, // a scroll is long across
    high: (read('high') ?? read('thick') ?? 0) * size,
  };
}

/**
 * The `takesRoom` of a kind that lies flat on a wall, its joint at the wall.
 *
 * @param {number} usualWide Its breadth where none is told, in metres; `usualHigh` likewise.
 * @param {number} deep How far it stands out.
 * @param {number} usualHigh
 * @returns {(told: object) => { wide: number, deep: number, high: number, back: number }}
 */
export const onWall =
  (usualWide, deep, usualHigh) =>
  ({ wide = usualWide, high = usualHigh }) => ({ wide, deep, high, back: 0 });

/**
 * Sets things out on a joint: in a row along it, strewn over it, heaped, or side by side in `courses` one on another. Each is a kind's row, `{ recipe, usual }`, taken by turns or, with
 * `mixed`, by chance. What is strewn on a joint that `rises`, `(x, z) => metres` over it, stands as high as that. Joint: `places`, where
 * each stands.
 */
export const spread = definePart(
  'spread',
  {
    things: [null], // the kinds' rows: `[THINGS.jug, THINGS.cup]`
    lay: ['row'], // or 'strewn', 'heaped', 'courses'
    count: [null, 1, 400], // as many as there is room for, if not said
    gap: [0.03, -0.5, 5, 'm'], // between two in a row
    turned: [0.4, 0, 7, 'radians'], // how far each may be turned from the front
    facing: [0, -7, 7, 'radians'], // which way all of them look
    mixed: [false],
    wide: [null, 0.02, 20, 'm'],
    deep: [null, 0.02, 20, 'm'],
    gone: [null], // the places left empty, by their numbers from 0: `[4]`, one that somebody has taken
    told: [{}], // what each of them is told; `{ detail: 1 }` makes many small ones light
  },
  (into, own) => {
    const { fits, lay, count, gap, turned: turns, facing, mixed, told, seed, detail, bone } = own,
      room = thing => roomOf(thing, told),
      wide = own.wide ?? fits?.wide ?? 1,
      deep = own.deep ?? fits?.deep ?? 0.4,
      chance = mulberry32(seed),
      low = own.things.filter(thing => !(room(thing).high > fits?.high)), // what is too tall for its shelf stays away
      things = low.length || lay !== 'heaped' ? low : own.things, // but a heap stands over the rim of what it lies in
      places = [],
      pick = i => (mixed ? pickR(chance, things) : things[i % things.length]),
      place = (thing, i, x, y, z) => {
        const stands = standAt(own, [x, y, z], undefined, undefined, { turn: facing + (chance() - 0.5) * turns }),
          { size = 1, ...words } = { ...thing.usual, ...told };
        if (own.gone?.includes(i)) return;
        assembleFitted(into, thing.recipe, {
          ...words,
          at: size === 1 ? stands.at : stands.at.clone().multiply(new Matrix4().makeScale(size, size, size)),
          bone,
          detail: Math.max(detail, told.detail ?? 0),
          seed: (seed + i * 7919) >>> 0,
        });
        places.push(stands);
      };
    if (lay === 'row') {
      const row = [];
      let long = -gap;
      for (let i = 0; i < (count ?? 400); i++) {
        const thing = pick(i),
          own = room(thing).wide + gap;
        if (long + own > wide) break;
        row.push([thing, own]);
        long += own;
      }
      const loose = count ? 0 : (wide - long) / Math.max(1, row.length);
      let x = -(long + loose * (row.length - 1)) / 2;
      row.forEach(([thing, own], i) => {
        const free = Math.max(0, deep - room(thing).deep) * 0.3;
        place(thing, i, x + (own - gap) / 2, 0, (chance() - 0.5) * free);
        x += own + loose;
      });
    } else if (lay === 'strewn') {
      const taken = [];
      for (let i = 0, tries = 0; i < (count ?? 6) && tries < 400; tries++) {
        const thing = pick(i),
          own = room(thing),
          reach = Math.max(own.wide, own.deep) / 2,
          x = (chance() - 0.5) * Math.max(0, wide - reach * 2),
          z = (chance() - 0.5) * Math.max(0, deep - reach * 2);
        if (taken.some(([tx, tz, other]) => Math.hypot(tx - x, tz - z) < other + reach + gap)) continue;
        taken.push([x, z, reach]);
        place(thing, i++, x, fits?.rises?.(x, z) ?? 0, z);
      }
    } else if (lay === 'courses') {
      const own = room(things[0]),
        across = Math.max(1, Math.floor((wide + gap) / (own.wide + gap))),
        along = Math.max(1, Math.floor((deep + gap) / (own.deep + gap)));
      for (let i = 0; i < (count ?? across * along); i++) {
        const course = Math.floor(i / (across * along)),
          [a, b] = [i % across, Math.floor(i / across) % along];
        // a course is a little askew on the one under it
        place(
          pick(i),
          i,
          (a - (across - 1) / 2) * (own.wide + gap) + (chance() - 0.5) * gap,
          course * own.high,
          (b - (along - 1) / 2) * (own.deep + gap) + (chance() - 0.5) * gap,
        );
      }
    } else {
      const own = room(things[0]),
        aside = Math.abs(Math.sin(facing)) > 0.7,
        [stepX, stepZ] = aside ? [own.deep, own.wide] : [own.wide, own.deep],
        across = Math.max(1, Math.floor(wide / stepX)),
        along = Math.max(1, Math.floor(deep / stepZ)),
        most = count ?? 400;
      // each layer lies in the hollows of the one under it; what is laid end to end keeps its rows
      for (let layer = 0, i = 0; layer < across && i < most; layer++) {
        const rows = Math.max(1, along - (along > 1 ? layer : 0));
        for (let a = 0; a < across - layer; a++)
          for (let b = 0; b < rows && i < most; b++, i++)
            place(pick(i), i, (a - (across - layer - 1) / 2) * stepX, layer * Math.min(stepX, stepZ) * 0.8, (b - (rows - 1) / 2) * stepZ);
      }
    }
    return { places };
  },
);
