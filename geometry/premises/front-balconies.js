/**
 * The balconies of a building told by its plan: where they are along a front, the glass doors that lead onto them, and what stands out of the wall there: the slab, its parapet or
 * rail, cheeks to both sides that make a shaded loggia of it, and what those who live there keep on it. The make of a rail and the things on it are the town's (`buildBalcony`). Worker-safe.
 *
 * ```js
 * import { balconyPlaces } from 'roamwright/geometry/premises/front-balconies.js';
 *
 * // one storey over another from the first floor up, as `balconies` of a front (`planFront`, `buildFront`) has them
 * const balconies = { every: 8, wide: 5, kinds: 'solid', things: { washing: 0.4, plants: 0.5 } };
 * const row = { at: [3, 6, 9], wide: 3, kinds: 'tubes', dividers: { every: 0.18 }, surround: {} };
 * balconyPlaces(row, { length: 12, levels: [0, 3, 6] }).length; // 3
 * balconyPlaces(balconies, { length: 24, levels: [0, 3, 6, 9] }).length; // 6
 * ```
 *
 * @level part
 * @need balconies and loggias on the front of a house of flats told as data, some glazed in, lived in
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { buildBalcony, buildPots, buildWashing } from '../towns/city-balconies.js';
import { hangDish } from '../towns/city-wall-things.js';
import { LEVEL } from '../towns/city-window.js';
import { createHash } from '../../math/numbers/random.js';
import { buildBowedBalcony } from './bowed-balcony.js';
import { wallRound } from './wall-round.js';

/**
 * @typedef {object} FrontBalconies
 * @property {number} [every=7] Metres from the middle of one to the next. @property {(number | { at: number, wide: number, door?: object } | { from: number, wides: number[], doors?: object[] })[]} [at] In place of that their middles, metres from the wall's left end as seen from outside, below nought from its right end; `{ at, wide, door }` is one of its own breadth and with a door of its own, for what that says otherwise.
 *   `{ from, wides, doors }` is several side by side without a gap, the first beginning at `from`: the breadth of each, and its door where it has one of its own.
 * @property {number} [wide=4] @property {number} [depth=1.25] How far they stand out.
 * @property {number} [from=1] The first storey that has them, 0 the ground floor. @property {number} [to] And the last.
 * @property {number} [least=0] Fronts shorter than this have none, metres.
 * @property {string | [string, number][]} [kinds='solid'] Their rails (`BALCONY_KINDS`), each with how often: `closed` is one glazed in by whoever lives there.
 * @property {import('../towns/city-balconies.js').BalconyThings & { dish?: number }} [things] What is kept there, each how likely, 0 to 1; `dish`, one for the television on the wall beside it.
 * @property {{ wide?: number, high?: number, panes?: number[], frame?: number, off?: number }} [door] The glass door onto it, with whatever a window of the front may say; `off`, metres from its middle.
 *   `lights` put a fixed pane beside the leaf in one frame.
 * @property {{ wide: number, sill: number, head: number, off: number }} [window] A window beside that door.
 * @property {number | { thick: number, surface?: string, colour?: number, wear?: number }} [cheeks=0] How thick the walls to both its sides are, from floor to floor, metres: none unless told;
 *   with a stuff of their own they are screens between one and the next.
 * @property {{ every?: number, colour?: number }} [dividers] In place of cheeks on balconies with 'tubes', one open metal screen per shared side.
 *   Horizontal blades every 0.18 metres, the colour of the rails unless told. A surround closes the outer ends.
 * @property {{ wide?: number, colour: number }} [downlight] A flush square fitting under each slab or surround covering a balcony, 0.2 metres across.
 * @property {{ thick?: number, out?: number, surface?: string, colour?: number, wear?: number }} [surround] One frame round all that stand side by side and over one another: `thick` metres
 *   broad (0.24), `out` metres before their slabs (0.07).
 * @property {number[]} [round] The radius of its left and its right corner, metres, 0 for a square one: it then has a solid parapet that goes round them in one bend (`bowed-balcony.js`), whatever `kinds` says.
 * @property {{ colour: number, over: number }} [rail] A thin rail over such a parapet, `over` metres. @property {{ at: number[], radius: number }} [columns] Slender columns behind its edge, `at` metres from its middle, from the ground up to the highest balcony.
 * @property {{ surface?: string, colour: number, wear?: number }} [back] What the wall behind them is faced with, from each floor to the slab over it.
 * @property {string} [surface='render'] @property {number} [colour] Of its slab and parapet; the wall's unless told. @property {number} [wear=0.35]
 * @property {number} [iron=0x3a3d40] Of rails. @property {number} [frame=0xe4e2dc] Of what is glazed in.
 */

const USUAL = Object.freeze({ every: 7, wide: 4, depth: 1.25, from: 1, to: Infinity, least: 0, kinds: 'solid', cheeks: 0, iron: 0x3a3d40, frame: 0xe4e2dc }), // prettier-ignore
  DOOR = Object.freeze({ wide: 1.5, high: 2.25, panes: [2, 1], bar: 0.07, off: 0 }),
  CLEAR = 0.25; // metres of wall between a balcony's end and the corner of the house

// what `at` tells as several side by side, one by one
const sideBySide = place => {
  if (!place.wides) return [place];
  let from = place.from;
  return place.wides.map((wide, i) => ({ at: (from += wide) - wide / 2, wide, door: place.doors?.[i] }));
};

/**
 * Where a front has them.
 *
 * @param {FrontBalconies | null | undefined} told
 * @param {{ length: number, levels: number[], lowest?: number }} wall As `planFront` takes it.
 * @returns {{ u0: number, u1: number, storey: number }[]} `storey` is counted from the lowest cellar, as in a hole.
 */
export function balconyPlaces(told, { length, levels, lowest = 0 }) {
  if (!told) return [];
  const { every, at, wide, from, to, least } = { ...USUAL, ...told },
    room = length - CLEAR * 2;
  if (length < least || room < Math.min(wide, 1.6)) return [];
  const count = Math.max(1, Math.floor((room - wide) / every) + 1),
    middles = at?.flatMap(sideBySide) ?? Array.from({ length: count }, (_, i) => length / 2 + (i - (count - 1) / 2) * every),
    places = [];
  for (let storey = lowest + from; storey + 1 < levels.length && storey <= lowest + to; storey++)
    for (const place of middles) {
      const own = typeof place === 'number' ? { at: place, wide } : place,
        middle = own.at < 0 ? length + own.at : own.at,
        [u0, u1] = [Math.max(CLEAR, middle - own.wide / 2), Math.min(length - CLEAR, middle + own.wide / 2)];
      if (u1 - u0 > 1) places.push({ u0, u1, storey, ...(own.door && { door: own.door }) });
    }
  return places;
}

/**
 * The glass doors onto them, as holes of a front.
 *
 * @param {FrontBalconies} told
 * @param {ReturnType<typeof balconyPlaces>} places
 * @param {number[]} levels
 * @param {object} windows What the windows of that wall are, for what a door does not say.
 * @returns {object[]} The door of each says `isOnto`.
 */
export function balconyDoors(told, places, levels, windows) {
  if (!places.length) return [];
  const usual = { ...DOOR, frame: windows?.frame, room: windows?.room, sunk: windows?.sunk ?? 0.18, ...told.door };
  return places.flatMap(({ u0, u1, storey, door: own }) => {
    const { wide, high, off, ...door } = { ...usual, ...own },
      middle = (u0 + u1) / 2 + off,
      hole = (u, half, low, head, more) => ({ ...more, kind: 'window', u0: u - half, u1: u + half, v0: levels[storey] + low, v1: levels[storey] + head, storey }), // prettier-ignore
      beside = told.window;
    return [
      hole(middle, wide / 2, 0.06, high, { ...door, isOnto: true }),
      ...(beside ? [hole((u0 + u1) / 2 + beside.off, beside.wide / 2, beside.sill, beside.head, { ...door, panes: [2, 1] })] : []),
    ];
  });
}

/**
 * Builds them, the front's frame set on both batches.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {import('../builder/city-surface.js').CityFaces | null} painted Where panes go of what is glazed in; without it none is.
 * @param {object} front As `buildFront` takes it.
 * @param {{ surface?: string, colour?: number, wear?: number }} wall The wall's stuff.
 */
export function buildFrontBalconies(faces, painted, front, wall) {
  const told = { ...USUAL, ...front.words.balconies },
    { from, to, levels, lowest = 0, number = 0 } = front,
    length = Math.hypot(to[0] - from[0], to[1] - from[1]),
    { depth, cheeks, kinds, iron, frame, things = {} } = told,
    { surface = wall.surface ?? 'render', colour = wall.colour, wear = 0.35 } = told,
    chance = createHash(number * 131 + Math.round(length * 10) + Math.round((from[0] + from[1]) * 7)),
    seed = (number * 17 + 5) & 255,
    rows = typeof kinds === 'string' ? [[kinds, 1]] : kinds,
    whole = rows.reduce((sum, [, often]) => sum + often, 0),
    trim = { surface: SURFACE[surface], colour: C(colour) },
    { thick = 0, ...make } = typeof cheeks === 'number' ? { thick: cheeks } : cheeks,
    screen = { surface: SURFACE[make.surface ?? surface], colour: C(make.colour ?? colour), wear: make.wear ?? wear },
    places = balconyPlaces(told, { length, levels, lowest }).filter(({ u0, u1, storey }) =>
      front.holes.some(hole => hole.isOnto && hole.storey === storey && hole.u0 > u0 && hole.u1 < u1),
    ),
    bays = told.surround ? balconyBays(places) : [],
    dividers = kinds === 'tubes' && !thick && told.dividers,
    work = {
      ...{ walls: faces, glass: painted, level: LEVEL.near, chance },
      dress: { trim, iron: { surface: SURFACE.metal, colour: C(iron) }, frame: { surface: SURFACE.paint, colour: C(frame) }, wear, seed },
    };
  const last = Math.min(levels.length - 2, lowest + told.to),
    bowed = ([u0, u1], storey, { trim, own }) => {
      const { round, rail, columns } = told,
        floor = levels[storey],
        isFirst = storey === lowest + told.from,
        { plants = 0, washing = 0 } = things,
        parapet = 0.82;
      faces.seed = seed;
      buildBowedBalcony(faces, [u0, u1], floor, {
        ...{ depth, round, trim, parapet, rail: rail ? { colour: C(rail.colour), over: rail.over } : null },
        // one from the ground up to the highest, built with the lowest
        columns:
          columns && isFirst
            ? { at: columns.at.map(at => (u0 + u1) / 2 + at), radius: columns.radius, foot: levels[0], top: levels[last] - 0.1 }
            : null,
      });
      const flat = [u0 + round[0], u1 - round[1]],
        hung = own(1) < washing && flat[1] - flat[0] > 1.2;
      if (hung) buildWashing(work, [flat[0], Math.min(flat[1], flat[0] + 2.4)], floor, depth, n => own(100 + n));
      if (own(3) < plants + 0.25)
        buildPots(work, flat, [floor + parapet, depth - 0.05], { plants, own, least: hung ? 2.2 : 0, broad: [0.2, 0.25] });
    };
  for (const { u0, u1, storey } of places) {
    const place = Math.round(u0 * 10),
      own = n => chance(storey, place, n);
    let left = own(1) * whole;
    const kind = rows.find(([, often]) => (left -= often) < 0)?.[0] ?? rows[0][0];
    if (told.round) {
      bowed([u0, u1], storey, { trim: { ...trim, wear }, own });
      continue;
    }
    // the last storey's cheeks end under the eave, the others' under the slab over them
    if (thick) {
      const top = storey + 2 < levels.length ? levels[storey + 1] - 0.16 : levels[storey] + 2.62;
      faces.use(screen.surface, screen.colour, screen.wear, seed);
      for (const u of [u0, u1 - thick]) faces.slab([u, u + thick], [levels[storey], top], [0, depth - 0.02], SIDE.all);
    }
    if (told.back) {
      const top =
        storey + 2 < levels.length ? levels[storey + 1] - 0.16 : levels[storey + 1] - (told.surround?.thick ?? (told.surround ? 0.24 : 0));
      faces.use(SURFACE[told.back.surface ?? 'render'], C(told.back.colour), told.back.wear ?? wear, seed);
      wallRound(faces, { across: [u0, u1], up: [levels[storey], top], holes: front.holes, out: 0.012 });
    }
    let returns;
    if (dividers || told.downlight) {
      const bay = bays.find(b => b.u0 <= u0 && b.u1 >= u1),
        floor = levels[storey],
        ceiling = u =>
          places.some(p => p.storey === storey + 1 && p.u0 <= u && u <= p.u1)
            ? levels[storey + 1] - 0.16
            : bay?.last === storey
              ? levels[storey + 1] - (told.surround.thick ?? 0.24)
              : null;
      if (dividers) {
        // Only the left balcony makes a shared screen. At an empty opening the rail still turns back.
        const right = places.some(p => p.storey === storey && Math.abs(p.u0 - u1) < 1e-6),
          left = places.some(p => p.storey === storey && Math.abs(p.u1 - u0) < 1e-6);
        returns = [!left && bay?.u0 !== u0, !right && bay?.u1 !== u1];
        if (right && depth > 0.28) {
          faces.use(SURFACE.metal, C(dividers.colour ?? iron), wear, seed);
          buildDivider(faces, u1, floor, ceiling(u1) ?? floor + Math.min(2.4, levels[storey + 1] - floor), depth, dividers.every);
        }
      }
      const middle = (u0 + u1) / 2,
        top = ceiling(middle);
      if (told.downlight && top !== null) {
        const half = Math.min(told.downlight.wide ?? 0.2, depth, u1 - u0) / 2;
        faces.use(SURFACE.metal, C(told.downlight.colour), wear, seed);
        faces.slab([middle - half, middle + half], [top - 0.02, top], [depth / 2 - half, depth / 2 + half], SIDE.all - SIDE.top);
      }
    }
    // between its cheeks, a centimetre in them: beside them the sides of one glazed in would flicker in their plane
    const inside = thick ? thick - 0.01 : 0;
    buildBalcony(work, [u0 + inside, u1 - inside], levels[storey], {
      kind: kind === 'closed' && !painted ? 'solid' : kind,
      floorSpan: [u0, u1],
      returns,
      depth,
      foot: 'none',
      things,
      own,
    });
    if (things.dish && own(9) < things.dish) hangDish(work, u1 + 0.45, levels[storey] + 1.5);
  }
  if (told.surround) buildSurrounds(faces, bays, { levels, depth, seed, stuff: { surface, colour, wear }, ...told });
}

// The posts stand just behind the front rail. Each blade meets their inner faces.
function buildDivider(faces, u, floor, top, depth, every = 0.18) {
  const end = depth - 0.12,
    height = top - floor;
  if (height <= 0) return;
  const count = Math.max(1, Math.round(height / Math.max(every, 0.08))),
    pitch = height / count,
    half = Math.min(0.03, pitch / 4);
  for (const at of [0.04, end]) faces.slab([u - 0.025, u + 0.025], [floor, top], [at - 0.025, at + 0.025], SIDE.all - SIDE.bottom);
  for (let i = 0; i < count; i++) {
    const y = floor + (i + 0.5) * pitch;
    faces.slab([u - 0.018, u + 0.018], [y - half, y + half], [0.065, end - 0.025], SIDE.left + SIDE.right + SIDE.top + SIDE.bottom);
  }
}

/**
 * The balconies that make one bay: side by side with no wall between them, and over one another.
 *
 * @param {ReturnType<typeof balconyPlaces>} places
 * @param {number} [gap=0.4] Metres of wall between two that still count as side by side.
 * @returns {{ u0: number, u1: number, first: number, last: number }[]} `first` and `last` are storeys, from left to right.
 */
export function balconyBays(places, gap = 0.4) {
  const bays = [];
  for (const { u0, u1, storey } of [...places].sort((a, b) => a.u0 - b.u0)) {
    const bay = bays.at(-1);
    if (!bay || u0 > bay.u1 + gap) bays.push({ u0, u1, first: storey, last: storey });
    else Object.assign(bay, { u1: Math.max(bay.u1, u1), first: Math.min(bay.first, storey), last: Math.max(bay.last, storey) });
  }
  return bays;
}

function buildSurrounds(faces, bays, { levels, depth, seed, stuff, surround }) {
  const { thick = 0.24, out = 0.07, surface = stuff.surface, colour = stuff.colour, wear = stuff.wear } = surround,
    deep = [0, depth + out];
  faces.use(SURFACE[surface], C(colour), wear, seed);
  for (const { u0, u1, first, last } of bays) {
    const [low, high] = [levels[first] - 0.17, levels[last + 1]];
    for (const [from, to] of [[u0 - thick, u0], [u1, u1 + thick]]) faces.slab([from, to], [low - thick, high], deep, SIDE.noBack); // prettier-ignore
    // between them, so that no two lie in one plane
    faces.slab([u0, u1], [low - thick, low], deep, SIDE.front + SIDE.bottom + SIDE.top);
    faces.slab([u0, u1], [high - thick, high], deep, SIDE.front + SIDE.bottom + SIDE.top);
  }
}
