/**
 * The front of a large building told as data: which windows it has in which storey, singly, in groups or as one long band, over one floor or
 * two, sunk or flush; its piers, fins and bays; its foot and its crown. From that the holes in each of its walls are planned, the same for whoever
 * draws the wall from the street, whoever draws the room behind it, and what stops a walker. Worker-safe.
 *
 * ```js
 * const holes = planFront({ windows: { every: 3.3, width: 0.9, group: 2, gap: 0.3, sill: 0.9, head: 2.4 } }, {
 *   length: 24,
 *   levels: [0, 3.6, 7.2, 10.8], // the floors, and the top of the wall
 * });
 * ```
 *
 * @level part
 * @need the windows, bands and piers of a school, an office, a hospital or a hall as data
 * @module
 */

import { stuffOver } from '../builder/stuff-seeds.js';
import { balconyDoors, balconyPlaces } from './front-balconies.js';
import { loggiaHoles } from './front-loggias.js';

/**
 * How a wall ends at its top: as its last storey says, else as the whole front does.
 *
 * @param {{ words?: { crown?: object }, own?: { crown?: object }[] }} front Of `readBuilding`; `own` has the words of each of its storeys.
 * @returns {object | undefined} `{ kind, high, out, ... }`, as far as it is told.
 */
export const crownOver = ({ words, own }) => own?.at(-1)?.crown ?? words?.crown;

/**
 * @typedef {object} FrontWindows
 * @property {number} [every=3] Metres from one group to the next.
 * @property {(number | object)[]} [at] In place of that, the middle of each group, metres from the wall's left end as seen from outside, below nought from its right one; one that differs from the others is told as `{ at, width, sill, ... }`,
 *   with whatever of these words it has of its own. Its `at` may be a list: the same window in several places.
 * @property {object[]} [of] In place of `at`, what windows stand in one bay, each `{ at, width, ... }` with `at` metres from the bay's left end: the wall has as many bays of about `every` metres as
 *   it is long, the same as its piers of that `every`.
 * @property {boolean} [mirror=false] Whether every other bay has them the other way round.
 * @property {number} [width=1.2] Of one window.
 * @property {number} [group=1] How many stand together.
 * @property {number} [gap=0.3] Metres between two of a group.
 * @property {number} [sill=0.9] Over the floor. @property {number} [head=2.4] Its top over the floor.
 * @property {number} [span=1] Over how many storeys one window goes; `head` then counts from the floor of the last of them.
 * @property {boolean} [band=false] One long window from margin to margin, parted by thin posts every `every` metres.
 * @property {number} [sunk=0.18] How deep the pane lies in the wall.
 * @property {number[]} [panes=[2, 1]] Panes across and up.
 * @property {import('./front-lights.js').FrontLight[]} [lights] In place of `panes`, its columns from left to right where they are not alike: `[{ wide: 2 }, { wide: 1, rows: [1, 1, 1], sash: 1 }]` is a
 *   broad fixed light beside three panes over one another, the middle one in a sash.
 * @property {number} [bar=0.05] The breadth of the bars. @property {number} [frame=0x4a4642] Their colour.
 * @property {{ bars: number, thick?: number, out?: number, upright?: boolean, colour?: number, high?: number }} [guard] Thin bars before the pane, evenly apart from sill to head, or from side to
 *   side where `upright`: a shop's grille, a ground floor's bars. `thick` 0.022 and `out` of the pane 0.07 metres; of the frame's colour unless they say. With `high` they end so many metres over
 *   the sill under a hand rail: the railing before a window that goes down to the floor.
 * @property {object[]} [rows] More windows in the same storey, over or under these: each what it says otherwise, as `{ sill, head, width, every }`.
 * @property {boolean} [backed] Glazing over a solid inner wall. Its outer pane stays when the room opens.
 * @property {string} [room] What a window shows from afar (`ROOM`); if not said, by the use and the size of the room behind it a `'hall'` or an `'office'`; `'school'` for a faculty's, with its blinds.
 * @property {{ surface?: string, colour: number, sunk?: boolean }} [under] A panel under it, down to the floor. `sunk`, it lies as deep in the wall as the glass and goes down to the window below: with
 *   one over another they make a single strip, whose windows may stand across a floor (`span: 2`).
 * @property {{ surface?: string, colour: number }} [over] And one over it.
 * @property {boolean | { colour?: number, surface?: string }} [post] Where an inner wall meets the window from behind it stays one, with a post before the wall's end in the plane of the glass, in the colour
 *   of its frame unless told. Otherwise it becomes two, with the wall's own stuff between them.
 * @property {{ surface?: string, colour: number, wear?: number }} [lining] The finish inside the recess, otherwise the wall's.
 * @property {{ at: number, upright?: boolean, thick?: number, out?: number, colour?: number }} [blade] A metal shade from the pane out past the wall. Its centre is a fraction of the height from
 *   the sill, or of the width from the left for an upright. By default 5 cm thick, 15 cm proud, in the colour of the frame.
 * @property {{ out: number, high?: number, colour?: number }} [hood] A ledge over it.
 * @property {{ wide?: number, out?: number, colour?: number, surface?: string, wear?: number }} [surround] A raised frame all round its hole on the wall, 16 cm broad and 10 cm proud, in the colour of `frame` unless told.
 * @property {{ out?: number, high?: number, colour?: number }} [ledge] The slab of its sill, that throws the rain off the wall.
 * @property {number} [stain=0] How dark the rain has run down the wall under it, 0 to 1; no two alike.
 * @property {{ at: number[], width?: number, sill?: number, head?: number, colour?: number }} [slits] Narrow blind strips of dark stone or glass in the wall beside it: `at`, the middle of each,
 *   metres from the window's own, less than 0 to its left; `sill` and `head` over the floor, the window's own unless told. One that would run into a window, a door or a corner is left out.
 */

/** What a front has that does not say. */
export const FRONT_DEFAULTS = Object.freeze({
  wall: Object.freeze({ surface: 'render', colour: 0xc9c2b2, wear: 0.35 }),
  margin: 1.1,
  thick: 0.35,
  windows: Object.freeze({
    ...{ every: 3, width: 1.2, group: 1, gap: 0.3, sill: 0.9, head: 2.4, span: 1, band: false },
    ...{ sunk: 0.18, bar: 0.05, frame: 0x4a4642 },
    panes: Object.freeze([2, 1]),
  }),
});

/**
 * A front with what one of its storeys or walls says otherwise.
 *
 * @param {object} front
 * @param {object} [more]
 * @returns {object}
 */
export function frontWith(front, more = {}) {
  const windows = more.windows === null || more.windows === false ? null : { ...front.windows, ...more.windows };
  return {
    ...front,
    ...more,
    wall: stuffOver(front.wall ?? {}, more.wall),
    windows: front.windows === null && !more.windows ? null : windows && { ...FRONT_DEFAULTS.windows, ...windows },
  };
}

/**
 * Where the windows of a front stand that is told bay by bay (`of`): every bay alike, or every other one the other way round.
 *
 * @param {{ every: number, of: object[], mirror?: boolean }} windows
 * @param {number} length Of the wall, metres.
 * @returns {object[]} As `at` takes them, from left to right.
 */
export function windowsOfBays({ every, of, mirror = false }, length) {
  const count = Math.max(1, Math.round(length / every)),
    wide = length / count;
  return Array.from({ length: count }, (_, i) =>
    of.map(each => ({ ...each, at: wide * i + (mirror && i % 2 ? wide - each.at : each.at) })).sort((a, b) => a.at - b.at),
  ).flat();
}

/**
 * Plans the holes of one wall.
 *
 * @param {object} front What it says, over {@link FRONT_DEFAULTS}: `wall`, `margin`, `windows` ({@link FrontWindows}, or null for none), `balconies` (`FrontBalconies`), whose doors are among the holes, `loggias` (`FrontLoggias`), and `storeys`, a list of
 *   what a storey says otherwise, the lowest first; a storey that says `null` has no windows.
 * @param {object} wall
 * @param {number} wall.length Metres.
 * @param {number[]} wall.levels The height of each floor and, last, of the wall's top.
 * @param {number} [wall.lowest=0] How many of the storeys are cellars: `front.storeys` counts from the first over them.
 * @param {number} [wall.ground] The same for its balconies, where `front.storeys` tells of the cellars too.
 * @param {{ u: number, storey: number, width: number, high: number, sill?: number }[]} [wall.doors=[]] Doors in it, `u` metres along it their middle, optional absolute sill height in the plan. No window stands in their way.
 * @param {(u: number, storey: number) => boolean} [wall.isOpen] Whether a window may be here: false where the ground stands against the wall.
 * @returns {object[]} From left to right by storeys: `{ u0, u1, v0, v1, storey, kind: 'window' | 'door' | 'loggia', ... }` with what the window or the door says of itself.
 */
export function planFront(front, { length, levels, lowest = 0, ground = lowest, doors = [], isOpen = () => true }) {
  const whole = frontWith({ ...FRONT_DEFAULTS, wall: { ...FRONT_DEFAULTS.wall }, windows: FRONT_DEFAULTS.windows }, front),
    holes = doors.map(door => ({
      ...door,
      kind: 'door',
      u0: door.u - door.width / 2,
      u1: door.u + door.width / 2,
      v0: door.sill ?? levels[door.storey],
      v1: (door.sill ?? levels[door.storey]) + door.high,
    })),
    taken = (u0, u1, v0, v1) =>
      holes.some(hole => hole.kind === 'door' && hole.u0 < u1 + 0.2 && hole.u1 > u0 - 0.2 && hole.v0 < v1 && hole.v1 > v0);
  const balconies = balconyPlaces(front.balconies, { length, levels, lowest: ground }).filter(
    ({ u0, u1, storey }) => !taken(u0, u1, levels[storey], levels[storey] + 2.4) && isOpen((u0 + u1) / 2, storey),
  );
  const loggias = loggiaHoles(front.loggias, { length, levels, lowest: ground }, whole.windows).filter(
    ({ u0, u1, v0, v1, storey }) => !taken(u0, u1, v0, v1) && isOpen((u0 + u1) / 2, storey),
  );
  holes.push(...loggias, ...balconyDoors(front.balconies, balconies, levels, whole.windows));
  const addRow = (windows, storey, margin, extra = false) => {
    const { every, width, group, gap, band } = windows,
      room = length - margin * 2;
    if (room < Math.min(width, 0.5)) return;
    const add = (u0, u1, words = windows) => {
      const foot = levels[storey] + words.sill,
        top = levels[Math.min(levels.length - 2, storey + words.span - 1)] + words.head;
      // over the last floor one that stands across the floors has nothing to end in
      if (u1 - u0 < 0.25 || top <= foot || taken(u0, u1, foot, top) || !isOpen((u0 + u1) / 2, storey)) return;
      if ([...balconies, ...loggias].some(at => at.storey === storey && at.u0 < u1 + 0.1 && at.u1 > u0 - 0.1)) return;
      if (extra && holes.some(hole => hole.u0 < u1 && hole.u1 > u0 && hole.v0 < top && hole.v1 > foot)) return;
      if (top > levels.at(-1))
        throw new RangeError(
          `front: a window of storey ${storey} ends ${(top - levels.at(-1)).toFixed(2)} m over its wall; \`head\` counts from the floor of the last storey it spans`,
        );
      holes.push({ ...words, kind: 'window', u0, u1, v0: foot, v1: top, storey });
    };
    if (band) {
      const count = Math.max(1, Math.round(room / every));
      for (let i = 0; i < count; i++) add(margin + (room * i) / count + 0.04, margin + (room * (i + 1)) / count - 0.04);
      return;
    }
    const wide = group * width + (group - 1) * gap,
      count = Math.max(1, Math.floor((room - wide) / every) + 1),
      begins = length / 2 - ((count - 1) * every) / 2;
    if (!windows.at && !windows.of && wide > room + 0.01) {
      add((length - Math.min(room, width)) / 2, (length + Math.min(room, width)) / 2);
      return;
    }
    for (const place of windows.at ??
      (windows.of && windowsOfBays(windows, length)) ??
      Array.from({ length: count }, (_, i) => begins + i * every)) {
      const { at, ...own } = typeof place === 'number' ? { at: place } : place,
        words = { ...windows, ...own };
      for (const middle of [at].flat()) {
        const from = (middle < 0 ? length + middle : middle) - (words.group * words.width + (words.group - 1) * words.gap) / 2;
        for (let k = 0; k < words.group; k++) {
          const u0 = from + k * (words.width + words.gap);
          add(u0, u0 + words.width, words);
        }
      }
    }
  };
  for (let storey = 0; storey + 1 < levels.length; storey++) {
    const own = front.storeys?.[storey - lowest];
    if (own === null || (storey < lowest && own === undefined && !front.cellar)) continue;
    const here = frontWith(whole, storey < lowest ? front.cellar : own),
      { windows, margin } = here;
    if (!windows) continue;
    const { rows = [], ...first } = windows;
    addRow(first, storey, margin);
    for (const row of rows) addRow({ ...first, ...row }, storey, margin, true);
  }
  // a storey skipped by the windows of the one below has none of its own
  return holes
    .filter(
      (hole, i) =>
        !holes.some(
          (other, k) =>
            k < i &&
            other.kind === 'window' &&
            hole.kind === 'window' &&
            other.storey < hole.storey &&
            other.v1 > hole.v0 &&
            other.u0 < hole.u1 &&
            other.u1 > hole.u0,
        ),
    )
    .sort((a, b) => a.u0 - b.u0 || a.v0 - b.v0);
}
