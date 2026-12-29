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

/**
 * @typedef {object} FrontWindows
 * @property {number} [every=3] Metres from one group to the next.
 * @property {(number | object)[]} [at] In place of that, the middle of each group, metres from the wall's left end as seen from outside; or `{ u, ... }`, that middle with whatever these windows have
 *   otherwise than the rest: `{ u: 4.2, group: 3 }`, `{ u: 9, width: 1.8, sill: 0.1 }`.
 * @property {number} [width=1.2] Of one window.
 * @property {number} [group=1] How many stand together.
 * @property {number} [gap=0.3] Metres between two of a group.
 * @property {number} [sill=0.9] Over the floor. @property {number} [head=2.4] Its top over the floor.
 * @property {number} [span=1] Over how many storeys one window goes.
 * @property {boolean} [band=false] One long window from margin to margin, parted by thin posts every `every` metres.
 * @property {number} [sunk=0.18] How deep the pane lies in the wall.
 * @property {number[]} [panes=[2, 1]] Panes across and up.
 * @property {number} [bar=0.05] The breadth of the bars. @property {number} [frame=0x4a4642] Their colour.
 * @property {string} [room] What a window shows from afar (`ROOM`); if not said, by the use and the size of the room behind it a `'hall'` or an `'office'`; `'school'` for a faculty's, with its blinds.
 * @property {{ surface?: string, colour: number }} [under] A panel under it, down to the floor or to the window below.
 * @property {{ surface?: string, colour: number }} [over] And one over it.
 * @property {{ out: number, high?: number, colour?: number }} [hood] A ledge over it.
 * @property {{ out?: number, high?: number, colour?: number }} [ledge] The slab of its sill, that throws the rain off the wall.
 * @property {{ at: number[], width?: number, sill?: number, head?: number, colour?: number }} [slits] Narrow blind strips of dark stone or glass in the wall beside it: `at`, the middle of each,
 *   metres from the window's own, less than 0 to its left; `sill` and `head` over the floor, the window's own unless told. One that would run into a window, a door or a corner is left out.
 * @property {number} [stain=0] How dark the rain has run down the wall under it, 0 to 1; no two alike.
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
    wall: { ...front.wall, ...more.wall },
    windows: front.windows === null && !more.windows ? null : windows && { ...FRONT_DEFAULTS.windows, ...windows },
  };
}

/**
 * Plans the holes of one wall.
 *
 * @param {object} front What it says, over {@link FRONT_DEFAULTS}: `wall`, `margin`, `windows` ({@link FrontWindows}, or null for none), and `storeys`, a list of
 *   what a storey says otherwise, the lowest first; a storey that says `null` has no windows.
 * @param {object} wall
 * @param {number} wall.length Metres.
 * @param {number[]} wall.levels The height of each floor and, last, of the wall's top.
 * @param {number} [wall.lowest=0] How many of the storeys are cellars: `front.storeys` counts from the first over them.
 * @param {{ u: number, storey: number, width: number, high: number }[]} [wall.doors=[]] Doors in it, `u` metres along it their middle; no window stands in their way.
 * @param {(u: number, storey: number) => boolean} [wall.isOpen] Whether a window may be here: false where the ground stands against the wall.
 * @returns {object[]} From left to right by storeys: `{ u0, u1, v0, v1, storey, kind: 'window' | 'door', ... }` with what the window or the door says of itself.
 */
export function planFront(front, { length, levels, lowest = 0, doors = [], isOpen = () => true }) {
  const whole = frontWith({ ...FRONT_DEFAULTS, wall: { ...FRONT_DEFAULTS.wall }, windows: FRONT_DEFAULTS.windows }, front),
    holes = doors.map(door => ({
      ...door,
      kind: 'door',
      u0: door.u - door.width / 2,
      u1: door.u + door.width / 2,
      v0: levels[door.storey],
      v1: levels[door.storey] + door.high,
    })),
    taken = (u0, u1, v0, v1) =>
      holes.some(hole => hole.kind === 'door' && hole.u0 < u1 + 0.2 && hole.u1 > u0 - 0.2 && hole.v0 < v1 && hole.v1 > v0);
  for (let storey = 0; storey + 1 < levels.length; storey++) {
    const own = front.storeys?.[storey - lowest];
    if (own === null || (storey < lowest && own === undefined && !front.cellar)) continue;
    const here = frontWith(whole, storey < lowest ? front.cellar : own),
      { windows, margin } = here;
    if (!windows) continue;
    const { every, width, group, gap, sill, head, span, band } = windows,
      room = length - margin * 2,
      foot = levels[storey] + sill,
      top = levels[Math.min(levels.length - 2, storey + span - 1)] + head;
    if (room < Math.min(width, 0.5)) continue;
    const add = (u0, u1, own = windows, v0 = foot, v1 = top) => {
      if (u1 - u0 < 0.25 || taken(u0, u1, v0, v1) || !isOpen((u0 + u1) / 2, storey)) return;
      holes.push({ ...own, kind: 'window', u0, u1, v0, v1, storey });
    };
    if (windows.at) {
      for (const told of windows.at) {
        const { u, ...own } = typeof told === 'number' ? { u: told, ...windows } : { ...windows, ...told },
          step = own.width + own.gap,
          last = levels[Math.min(levels.length - 2, storey + own.span - 1)];
        for (let k = 0; k < own.group; k++) {
          const middle = u + (k - (own.group - 1) / 2) * step;
          add(middle - own.width / 2, middle + own.width / 2, own, levels[storey] + own.sill, last + own.head);
        }
      }
      continue;
    }
    if (band) {
      const count = Math.max(1, Math.round(room / every));
      for (let i = 0; i < count; i++) add(margin + (room * i) / count + 0.04, margin + (room * (i + 1)) / count - 0.04);
      continue;
    }
    const wide = group * width + (group - 1) * gap,
      count = Math.max(1, Math.floor((room - wide) / every) + 1),
      begins = length / 2 - ((count - 1) * every) / 2;
    if (wide > room + 0.01) {
      add((length - Math.min(room, width)) / 2, (length + Math.min(room, width)) / 2);
      continue;
    }
    for (let i = 0; i < count; i++)
      for (let k = 0; k < group; k++) {
        const u0 = begins + i * every - wide / 2 + k * (width + gap);
        add(u0, u0 + width);
      }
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
