/**
 * The walls round the north court, that A, H and T share: an olive frame under a thin eave, in it bays of three panes over pale panels, and on top a floor of
 * narrow windows between white fins.
 *
 * @module
 */
const OLIVE = 0x77715c,
  PALE = 0xe2e4e6,
  LEAST = 0.1; // metres a window keeps from where another house stands against the wall

/** An olive wall without windows, as at the returns between them. */
export const COURT_WALL = Object.freeze({ wall: { colour: OLIVE }, crown: { kind: 'eave', high: 0.35, out: 0.5, colour: 0x5c5444 } });

/**
 * The rows of `fronts` for one such wall.
 *
 * @param {number[]} near As in a plan.
 * @param {object} o
 * @param {number} o.long Its length, metres.
 * @param {number} o.bays How many bays.
 * @param {number} o.top The number of its top storey.
 * @param {number} [o.cellars=0] How many storeys under it are in the ground.
 * @param {number[]} [o.free=[0, long]] What of it stands free, metres from its left end as seen from outside: no windows but there.
 * @returns {object[]} Two rows: the whole wall with its bays, then its top storey.
 */
export function courtFront(near, { long, bays, top, cellars = 0, free = [0, long] }) {
  const wide = long / bays,
    middles = (many, width) =>
      Array.from({ length: many }, (_, i) => ((i + 0.5) * long) / many).filter(
        at => at - width / 2 > free[0] + LEAST && at + width / 2 < free[1] - LEAST,
      ),
    pane = wide - 0.6;
  return [
    {
      ...{ near, ...COURT_WALL },
      piers: { every: wide, width: 0.42, out: 0.2, to: top - cellars, colour: OLIVE },
      fins: { every: wide / 4, width: 0.13, out: 0.3, from: top - cellars, colour: PALE },
      windows: {
        ...{ band: false, group: 1, at: middles(bays, pane), width: pane, sill: 1.05, head: 2.5 },
        ...{ panes: [3, 1], under: { surface: 'render', colour: PALE } },
      },
    },
    { near, storeys: [top], windows: { at: middles(bays * 4, 0.6), width: 0.6, sill: 1.1, head: 2.45, panes: [1, 1], under: null } },
  ];
}
