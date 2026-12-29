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
import { FOOTING, SLAB } from './plan-rooms.js';

/**
 * @typedef {object} FrontWindows
 * @property {number} [every=3] Metres from one group to the next.
 * @property {number[]} [at] In place of that, the middle of each group, metres from the wall's left end as seen from outside.
 * @property {number} [width=1.2] Of one window.
 * @property {number} [group=1] How many stand together.
 * @property {number} [gap=0.3] Metres between two of a group.
 * @property {number} [sill=0.9] Over the floor. @property {number} [head=2.4] Its top over the floor.
 * @property {number} [span=1] Over how many storeys one window goes.
 * @property {boolean} [band=false] One long window from margin to margin, parted by thin posts every `every` metres.
 * @property {number} [sunk=0.18] How deep the pane lies in the wall.
 * @property {number[]} [panes=[2, 1]] Panes across and up.
 * @property {number} [bar=0.05] The breadth of the bars. @property {number} [frame=0x4a4642] Their colour.
 * @property {string} [room] What a window shows from afar (`ROOM`); if not said, by the use and the size of the room behind it a `'hall'` or an `'office'`.
 * @property {{ surface?: string, colour: number }} [under] A panel under it, down to the floor or to the window below.
 * @property {{ surface?: string, colour: number }} [over] And one over it.
 * @property {{ out: number, high?: number, colour?: number }} [hood] A ledge over it.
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
    const add = (u0, u1) => {
      if (u1 - u0 < 0.25 || taken(u0, u1, foot, top) || !isOpen((u0 + u1) / 2, storey)) return;
      holes.push({ ...windows, kind: 'window', u0, u1, v0: foot, v1: top, storey });
    };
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
    for (const middle of windows.at ?? Array.from({ length: count }, (_, i) => begins + i * every))
      for (let k = 0; k < group; k++) {
        const u0 = middle - wide / 2 + k * (width + gap);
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

/** Depth of the rim under a pitched roof, metres. Projecting piers end below it. */
export const EAVE_EDGE = 0.16;

/**
 * The lower and upper limits shared by the faces and solids of one front.
 * @param {object} front A wall of the building.
 * @param {object} building The result of readBuilding.
 * @param {object[]} building.storeys Floors, lowest first.
 * @param {object} building.roof Shape, pitch and overhang.
 * @param {number} building.base Lowest floor height, metres.
 * @returns {{ foot: number, crowned: boolean, pierTop: number }}
 */
export function frontLimits(front, { storeys, roof, base }) {
  const first = front.storeys[0],
    last = storeys.length - 1,
    under = roof.kind === 'pitched' && front.storeys.includes(last);
  return {
    foot: first ? storeys[first].y - SLAB : base - FOOTING,
    crowned: !under,
    pierTop: under ? storeys[last].y + storeys[last].height - roof.slope * roof.eave - EAVE_EDGE : Infinity,
  };
}

/**
 * Each uninterrupted piece of a front's trim. The two ends are cut on a mitre only where the band reaches a corner.
 * @param {object} front The front, including the planned openings.
 * @param {object} options
 * @param {number} options.foot Bottom of the face.
 * @param {number} [options.length] Width along the wall.
 * @param {number} [options.pierTop] Underside of an eave.
 * @param {boolean} [options.solidsOnly] Visit only trim that stops a visitor.
 * @param {(piece: object) => void} put Extents along the wall and up it, depth at either height and end offsets per metre of depth.
 */
export function eachProjection(front, { foot, length = front.length, pierTop = Infinity, solidsOnly = false }, put) {
  const { words, holes, levels, lowest = 0 } = front,
    top = levels.at(-1);
  const upright = (row, fin) => {
    if (!row || (solidsOnly && !row.solid)) return;
    const { every = fin ? 1.5 : 6, width = fin ? 0.12 : 0.5, out = 0.25, from = 0, to = Infinity, ends = true, at, splay = 0 } = row,
      count = Math.max(1, Math.round(length / every)),
      v0 = from === 0 ? foot : levels[Math.min(levels.length - 1, lowest + from)],
      v1 = Math.min(pierTop, levels[Math.min(levels.length - 1, lowest + to)]),
      spread = Math.tan(splay);
    if (v1 <= v0) return;
    if (width + 2 * out * spread <= 0) throw new RangeError('The splay leaves no face on the pier');
    const first = at || ends ? 0 : 1,
      past = at ? at.length : count + (ends ? 1 : 0);
    for (let i = first; i < past; i++) {
      const u = at ? at[i] : Math.min(length - width / 2, Math.max(width / 2, (length * i) / count)),
        u0 = u - width / 2,
        u1 = u + width / 2;
      const reach = Math.max(0, out * spread);
      if (holes.some(hole => hole.kind === 'door' && hole.u0 < u1 + reach && hole.u1 > u0 - reach)) continue;
      put({ row, fin, upright: true, u0, u1, v0, v1, out, topOut: out, left: spread, right: spread });
    }
  };
  upright(words.piers, false);
  upright(words.fins, true);
  for (const row of words.bands ? [].concat(words.bands) : []) {
    if (solidsOnly && !row.solid) continue;
    const { low = -0.3, high = 0, out = 0.06, topOut = out, splay = 0, storeys } = row,
      spread = Math.tan(splay);
    for (let k = lowest; k < levels.length; k++) {
      if (storeys && !storeys.includes(k - lowest)) continue;
      const v0 = levels[k] + low,
        v1 = Math.min(top, levels[k] + high);
      if (v0 >= v1) continue;
      const cut = holes.filter(hole => hole.v0 < v1 && hole.v1 > v0).sort((a, b) => a.u0 - b.u0);
      let u0 = 0;
      for (const each of [...cut, { u0: length, u1: length }]) {
        const u1 = each.u0;
        if (u1 - u0 > 0.05) put({ row, u0, u1, v0, v1, out, topOut, left: u0 === 0 ? spread : 0, right: u1 === length ? spread : 0 });
        u0 = Math.max(u0, each.u1);
      }
    }
  }
}
