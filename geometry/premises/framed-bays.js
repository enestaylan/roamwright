/**
 * A front in a frame: piers from bay to bay, in each bay a window of several panes over a panel, and on top a floor of narrow windows between fins. It is told
 * in rows for the `fronts` of a building's plan, so all else a plan says of its walls still holds. Worker-safe.
 *
 * ```js
 * const rows = framedBays([6, 8], { long: 12, bays: 4, top: 2 });
 * rows[0].piers.every; // 3
 * rows[1].storeys; // [2]
 * ```
 *
 * @level part
 * @need a front of a house of today in a frame of bays, with narrow windows between fins on its top floor
 * @module
 */
const LEAST = 0.1, // metres a window keeps from where another house stands against the wall
  FINS = 4; // to a bay

/**
 * @param {number[]} near The wall, as a row of `fronts` tells it.
 * @param {object} o
 * @param {number} o.long Its length, metres.
 * @param {number} o.bays How many bays.
 * @param {number} o.top The number of its top storey.
 * @param {number} [o.cellars=0] How many storeys under it are in the ground.
 * @param {number[]} [o.free=[0, long]] What of it stands free, metres from its left end as seen from outside: no windows but there.
 * @param {number} [o.frame=0x77715c] The colour of the piers. @param {number} [o.panel=0xe2e4e6] That of the panels under the windows and of the fins.
 * @param {number} [o.panes=3] How many panes a bay's window has.
 * @param {object} [o.more] What else the row of the whole wall says: its `wall`, its `crown`.
 * @returns {object[]} Two rows: the whole wall with its bays, then its top storey.
 */
export function framedBays(
  near,
  { long, bays, top, cellars = 0, free = [0, long], frame = 0x77715c, panel = 0xe2e4e6, panes = 3, more = {} },
) {
  const wide = long / bays,
    pane = wide - 0.6,
    middles = (many, width) =>
      Array.from({ length: many }, (_, i) => ((i + 0.5) * long) / many).filter(
        at => at - width / 2 > free[0] + LEAST && at + width / 2 < free[1] - LEAST,
      );
  return [
    {
      ...{ near, ...more },
      piers: { every: wide, width: 0.42, out: 0.2, to: top - cellars, colour: frame },
      fins: { every: wide / FINS, width: 0.13, out: 0.3, from: top - cellars, colour: panel },
      windows: {
        ...{ band: false, group: 1, at: middles(bays, pane), width: pane, sill: 1.05, head: 2.5 },
        ...{ panes: [panes, 1], under: { surface: 'render', colour: panel } },
      },
    },
    { near, storeys: [top], windows: { at: middles(bays * FINS, 0.6), width: 0.6, sill: 1.1, head: 2.45, panes: [1, 1], under: null } },
  ];
}
