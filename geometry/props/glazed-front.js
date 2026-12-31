/**
 * A wall of framed panes with doors in it: the front of a school's hall, a shop, a station or a winter garden, or a glass wall between two rooms. Its
 * columns and rows are told as data, it stands straight or bent to a round, and it is planned by itself (`planGlazedFront`) for whoever draws its panes in another
 * way, cuts its hole or needs to know where nobody walks through.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { glazedFront } from 'roamwright/geometry/props/glazed-front.js';
 * import { hungLeaf } from 'roamwright/geometry/props/hung-doors.js';
 *
 * const into = new GeometryBuilder(),
 *   tints = { colours: [0x36945a, 0x415ac5], from: 1, layout: [[0, 0, 1, 0, 0]] },
 *   { leaves } = glazedFront(into, { tints, wide: 5, high: 3.4, across: 5, up: [2.3, 1.1], doors: [{ column: 2, leaves: 2, columns: 2 }] });
 * for (const fits of leaves) hungLeaf(into, { at: fits.at, fits, panes: [1, 1], handle: 'pull', color: 0x232528 });
 * ```
 *
 * @level part
 * @need a glass front with doors in it, straight or curved, for a hall, a shop or a station
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { leavesIn } from './hung-doors.js';
import { addSheet, writeShared } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';

const PANE = 0.01, // metres of glass
  WITHIN = 0.003, // metres the ends of its rails lie within the bars at its sides
  SNAPS = 0.25; // metres: a door this near to a rail reaches to it, so that no sliver of glass is left

/**
 * @typedef {object} FrontDoor A doorway in a glazed front.
 * @property {number} column The first column it stands in, from 0 at -x.
 * @property {number} [columns=1] Over how many it goes.
 * @property {number} [high=2.2] Metres.
 * @property {number} [leaves=1] How many hang in it, 0 for an open way or for a door of another make.
 * @property {number} [hand=1] Of a single leaf, as `leavesIn` takes it.
 */

// Lines from 0 to `whole`, by a number of equal steps or by a list of how large each is beside the others.
function linesOf(steps, whole) {
  const shares = Array.isArray(steps) ? steps : Array.from({ length: Math.max(1, Math.round(steps)) }, () => 1),
    all = shares.reduce((sum, share) => sum + share, 0);
  let at = 0;
  return [0, ...shares.map(share => (at += (share / all) * whole))];
}

/**
 * Where the panes and the doors of a front are, with nothing built.
 *
 * @param {object} front
 * @param {number} front.wide Metres; along the round for one that is bent. `high` likewise.
 * @param {number} front.high
 * @param {number | number[]} [front.across=4] Its columns: how many, or how broad each is beside the others.
 * @param {number | number[]} [front.up=2] Its rows from the foot, likewise.
 * @param {FrontDoor[]} [front.doors=[]]
 * @returns {{ columns: number[], rows: number[], panes: { u0: number, u1: number, v0: number, v1: number, column: number, row: number }[],
 *   doors: { u0: number, u1: number, v0: number, v1: number, leaves: number, hand: number }[] }} Metres along the front from its left end and up from its foot,
 *   between the middles of its bars.
 */
export function planGlazedFront({ wide, high, across = 4, up = 2, doors = [] }) {
  const columns = linesOf(across, wide),
    rows = linesOf(up, high),
    ways = doors.map(({ column, columns: over = 1, high: tall = 2.2, leaves = 1, hand = 1 }) => {
      if (!(column >= 0 && column + over < columns.length)) throw new RangeError(`A door in column ${column} over ${over} is not in a front of ${columns.length - 1}.`); // prettier-ignore
      const rail = rows.slice(1).find(row => Math.abs(row - tall) < SNAPS);
      return { u0: columns[column], u1: columns[column + over], v0: 0, v1: rail ?? Math.min(tall, high), leaves, hand, column, over };
    }),
    panes = [];
  for (let column = 0; column + 1 < columns.length; column++) {
    const way = ways.find(each => column >= each.column && column < each.column + each.over);
    for (let row = 0; row + 1 < rows.length; row++) {
      const v0 = Math.max(rows[row], way?.v1 ?? 0);
      if (rows[row + 1] - v0 > 0.01) panes.push({ u0: columns[column], u1: columns[column + 1], v0, v1: rows[row + 1], column, row });
    }
  }
  return { columns, rows, panes, doors: ways.map(({ column: _, over: __, ...way }) => way) };
}

// A laid design can repeat a colour. The seeded pattern keeps like colours apart.
function tintsOf({ colours, from = 0, to = Infinity, layout }, { seed, across, up }) {
  if (layout) return ({ row, column }) => (row <= to ? (colours[layout[row - from]?.[column]] ?? null) : null);
  const chance = mulberry32(seed * 31 + 7),
    laid = Array.from({ length: up * across }, () => -1);
  for (let row = 0; row < up; row++)
    for (let column = 0; column < across; column++) {
      const near = [column ? laid[row * across + column - 1] : -1, row ? laid[(row - 1) * across + column] : -1],
        free = colours.map((_, i) => i).filter(i => !near.includes(i));
      laid[row * across + column] = free[Math.floor(chance() * free.length)] ?? 0;
    }
  return ({ row, column }) => (row >= from && row <= to ? colours[laid[row * across + column]] : null);
}

// The hall sees daylight. The street sees light from the hall through the tint, so keep that face behind the glass.
function lightBehind(into, own, { pane, long, inset, tint, shine, outward }) {
  const [half, low, high] = [long / 2 - inset, pane.v0 + inset, pane.v1 - inset];
  within(into, 'glow', own, builder => {
    const [corners, triangles] = [[], []],
      side = (x, z, normal, power) => {
        addSheet(corners, triangles, [[-x, low, z], [x, low, z], [x, high, z], [-x, high, z]], [0, 0, normal], power); // prettier-ignore
      };
    if (shine) side(half, PANE, 1, shine);
    if (outward) side(-half, PANE * 2, -1, outward);
    writeShared(builder, corners, triangles, C(tint));
  });
}

/**
 * Builds the front, its foot's middle at the joint and its outside to +z. Joints: `leaves`, where the leaves of its doors hang (`hungLeaf` of hung-doors.js),
 * `ways`, the middle of each doorway's foot with its `wide` and `high`, `panes`, the middle of each pane, and `top`.
 * In `tints.layout` each row lists palette indices from left to right as seen from +z. Rows start at `from` and go up.
 * A null or missing cell leaves the ordinary glass or board. Omit the layout for a seeded pattern.
 */
export const glazedFront = definePart(
  'glazedFront',
  {
    wide: [4, 0.4, 200, 'm'],
    high: [3, 0.4, 60, 'm'],
    across: [4],
    up: [2],
    doors: [[]],
    radius: [0, -500, 500, 'm'], // bent to a round, its middle foremost, or with less than nought hindmost; 0 for straight
    bar: [0.05, 0.01, 0.6, 'm'], // the breadth of its bars
    deep: [0.09, 0.01, 1, 'm'], // and how deep they are
    edge: [null, 0.01, 1, 'm'], // the breadth of the frame round it; its bars' if not said
    blind: [[]], // the rows, from 0 at the foot, that are boarded and not glazed
    of: ['iron'],
    color: [0x232528],
    board: [null], // of the blind rows; the frame's if not said
    coat: [null], // the colour of glass coated against the sun, which one sees less through; clear if not said
    tints: [null], // coloured panes: `{ colours, layout, from, to, shine, outward, unbacked }`, rows from 0 at the foot and brightness on the +z and −z sides
    glass: [0xc4d2d0], // null leaves the panes empty, for whoever draws them otherwise
  },
  (into, own) => {
    const { wide, high, radius, bar, deep, blind, of, color, board, coat, glass } = own,
      edge = own.edge ?? bar,
      { columns, rows, panes, doors } = planGlazedFront(own),
      tintOf = own.tints ? tintsOf(own.tints, { seed: own.seed, across: columns.length, up: rows.length }) : () => null,
      last = columns.length - 1,
      // a point of the front by how far along it is, and the frame of a stretch of it, which is straight from bar to bar
      pointAt = u => {
        const along = u - wide / 2;
        return radius ? [Math.sin(along / radius) * radius, (Math.cos(along / radius) - 1) * radius] : [along, 0];
      },
      stretch = (u0, u1) => {
        const [[ax, az], [bx, bz]] = [pointAt(u0), pointAt(u1)],
          turn = Math.atan2(az - bz, bx - ax);
        return { x: (ax + bx) / 2, z: (az + bz) / 2, turn, long: Math.hypot(bx - ax, bz - az) };
      },
      frameOf = ({ x, z, turn }, y = 0) => standAt(own, [x, y, z], undefined, undefined, { turn }),
      barred = (u, v) => doors.some(door => u > door.u0 + 1e-6 && u < door.u1 - 1e-6 && v < door.v1 - 1e-6);
    const stretches = columns.slice(1).map((u1, i) => stretch(columns[i], u1));
    // the bars that stand
    for (const [i, u] of columns.entries()) {
      const over = doors.find(door => u > door.u0 + 1e-6 && u < door.u1 - 1e-6),
        broad = i === 0 || i === last ? edge : bar,
        shift = i === 0 ? broad / 2 : i === last ? -broad / 2 : 0,
        [x, z] = pointAt(u + shift),
        turn = radius ? (u - wide / 2) / radius : 0;
      within(into, of, { ...own, at: frameOf({ x, z, turn }).at }, builder =>
        metalBench(builder, { ...own, seed: own.seed + i }, color).casing(
          [-broad / 2, over?.v1 ?? 0, -deep / 2],
          [broad / 2, high, deep / 2],
        ),
      );
    }
    // the rails, from bar to bar
    for (const [i, each] of stretches.entries()) {
      const middle = (columns[i] + columns[i + 1]) / 2,
        half = each.long / 2,
        heads = doors.filter(door => middle > door.u0 && middle < door.u1).map(door => door.v1);
      within(into, of, { ...own, at: frameOf(each).at }, builder => {
        const { casing } = metalBench(builder, { ...own, seed: own.seed + i }, color);
        for (const v of new Set([...rows, ...heads])) {
          if (barred(middle, v)) continue;
          const [low, tall] = v === 0 ? [0, edge] : v === high ? [high - edge, edge - WITHIN] : [v - bar / 2, bar];
          // the first and the last end within the outermost bars
          casing(
            [i ? -half : WITHIN - half, low, (-deep / 2) * 0.96],
            [i < stretches.length - 1 ? half : half - WITHIN, low + tall, (deep / 2) * 0.96],
          );
        }
      });
    }
    // what fills them
    const inset = Math.min(bar, edge) / 4, // each pane ends within the bars round it, not in the plane of their outer sides
      fill = (stuff, pane, shade, thick) => {
        const each = stretches[pane.column];
        within(
          into,
          stuff,
          { ...own, at: frameOf(each).at },
          builder =>
        metalBench(builder, { seed: own.seed + pane.row, detail: 2 }, shade).casing([inset - each.long / 2, pane.v0 + inset, -thick / 2], [each.long / 2 - inset, pane.v1 - inset, thick / 2]), // prettier-ignore
        );
      };
    for (const pane of panes) {
      const tint = tintOf(pane);
      if (tint !== null) {
        fill('tinted', pane, tint, PANE);
        const { shine = 0.5, outward = 0 } = own.tints;
        // Without a luminous backing the street and the hall see each other through the coloured glass.
        if ((shine || outward) && !own.tints.unbacked?.includes(pane.row)) {
          const each = stretches[pane.column];
          lightBehind(into, { ...own, at: frameOf(each).at }, { pane, long: each.long, inset, tint, shine, outward });
        }
      } else if (blind.includes(pane.row)) fill(of, pane, board ?? color, deep * 0.4);
      else if (glass !== null) fill(coat === null ? 'clear' : 'tinted', pane, coat ?? glass, PANE);
    }
    const ways = doors.map(({ u0, u1, v1, leaves, hand }) => {
      const each = stretch(u0, u1);
      return { ...frameOf(each), wide: each.long - bar, high: v1 - bar / 2, leaves, hand };
    });
    return {
      leaves: ways.flatMap(way => leavesIn({ ...own, at: way.at }, [0, 0, 0], way)),
      ways: ways.map(({ at, bone, wide: w, high: h }) => ({ at, bone, wide: w, high: h })),
      panes: panes.map(pane => {
        const each = stretches[pane.column],
          joint = frameOf(each, (pane.v0 + pane.v1) / 2);
        return { ...joint, wide: each.long - bar, high: pane.v1 - pane.v0 - bar };
      }),
      top: standAt(own, [0, high, 0], wide, deep),
    };
  },
);
