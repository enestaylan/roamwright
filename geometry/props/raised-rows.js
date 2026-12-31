/**
 * A floor that rises in rows, straight or bent round its front, with ways up through it: under the seats of a lecture hall, a cinema, a chapel or
 * a stand by a playing field. The first row lies at the joint, its front edge to +z; each further one lies behind it and higher.
 *
 * ```js
 * import { raisedRows, rowsPlan } from 'roamwright/geometry/props/raised-rows.js';
 *
 * const told = { wide: 12, rows: 11, rise: 0.3, aisles: [[-0.96, 1.1], [0.96, 1.1]] };
 * const { rows } = raisedRows(into, told); // a joint for each stretch of seats
 * const { heightAt } = rowsPlan(told); // how high the floor is, for whoever walks there
 * raisedRows(into, { wide: 14, rows: 9, rise: 0.25, radius: 11, aisles: [[0, 1.2]], stepLight: 0xffaa56 }); // a theatre with a lit aisle
 * raisedRows(into, { wide: 24, rows: 5, deep: 0.7, rise: 0.42, base: 0.42, open: true, thick: 0.05, floor: 0x7a6248 }); // boards by a tilting yard
 * ```
 *
 * @level part
 * @need a floor that rises in rows, for a lecture hall, a cinema or a stand, with steps up its aisles
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { timber } from './timber.js';

const PIECE = 0.7, // metres of a bent row drawn as one flat piece, near
  FRAME = 0.05, // metres of a post under open rows
  UNDER_LIP = 0.62; // how bright a riser is just under the edge above it

/**
 * Where the rows and their aisles lie, as numbers alone: a walker's floor and the drawn one are worked out from the same.
 *
 * @param {object} told As `raisedRows` takes it: `wide`, `rows`, `deep`, `rise`, `radius`, `base`, `aisles`, `steps`.
 * @returns {{ stretches: { row: number, from: number, to: number, level: number, reach: number }[], ways: { row: number, from: number, to: number,
 *   level: number }[], place: (reach: number, along: number) => number[], heightAt: (x: number, z: number) => number, deep: number }} The stretches
 *   between the aisles and the ways themselves, `from` and `to` as shares of half the breadth; `place` the point at a depth and a share.
 */
export function rowsPlan({ wide = 10, rows = 8, deep = 0.95, rise = 0.3, radius = 0, base = 0, aisles = [], steps = 2 } = {}) {
  const half = radius ? wide / 2 / radius : wide / 2, // an angle where the rows are bent
    // a row further back is longer where it is bent, and an aisle stays as broad
    shareOf = (metres, reach) => metres / (radius ? (radius + reach) * half : half),
    place = (reach, along) =>
      radius ? [Math.sin(along * half) * (radius + reach), radius - Math.cos(along * half) * (radius + reach)] : [along * half, -reach],
    cutAt = reach =>
      aisles
        .map(([middle, broad]) => [middle - shareOf(broad / 2, reach), middle + shareOf(broad / 2, reach)])
        .map(([from, to]) => [Math.max(-1, from), Math.min(1, to)])
        .filter(([from, to]) => to > from)
        .sort((a, b) => a[0] - b[0]),
    stretches = [],
    ways = [];
  for (let row = 0; row < rows; row++) {
    const reach = (row + 0.5) * deep,
      level = base + row * rise;
    let from = -1;
    for (const [start, end] of [...cutAt(reach), [1, 1]]) {
      if (start - from > 1e-3) stretches.push({ row, from, to: start, level, reach });
      if (end > start) ways.push({ row, from: start, to: end, level });
      from = Math.max(from, end);
    }
  }
  const heightAt = (x, z) => {
    const reach = radius ? Math.hypot(x, radius - z) - radius : -z,
      along = radius ? Math.atan2(x, radius - z) / half : x / half,
      row = Math.floor(reach / deep);
    if (row < 0 || row >= rows || Math.abs(along) > 1) return 0;
    const inWay = row < rows - 1 && ways.some(way => way.row === row && along >= way.from && along <= way.to),
      up = inWay ? Math.floor((reach / deep - row) * steps) / steps : 0;
    return base + (row + up) * rise;
  };
  return { stretches, ways, place, heightAt, deep };
}

// How many flat pieces a stretch that ends `far` behind the front is drawn as.
const piecesOf = ({ wide, radius, detail = 0 }, from, to, far) =>
  radius ? Math.max(1, Math.ceil(((to - from) * (wide / 2) * ((radius + far) / radius)) / (PIECE * (1 + detail * 2)))) : 1;

/**
 * Where the drawn back of a row bends, for whoever builds on behind it without a gap.
 *
 * @param {object} told As {@link rowsPlan} takes it, with `detail` where it is drawn coarser.
 * @param {number} [told.wide=10] Metres of the first row. @param {number} [told.deep=0.95] Metres from one row to the next.
 * @param {number} [told.radius=0] Metres from the first row's front to the middle it is bent round; 0 for straight.
 * @param {number} [told.detail=0] How coarse, 0 to 2.
 * @param {number} row From the front, 0 the first.
 * @returns {number[]} Shares of half the breadth, from -1 to 1.
 */
export function rowCuts({ wide = 10, deep = 0.95, radius = 0, detail = 0, ...told }, row) {
  const { stretches, ways } = rowsPlan({ wide, deep, radius, ...told });
  return [...stretches, ...ways]
    .filter(each => each.row === row)
    .sort((a, b) => a.from - b.from)
    .flatMap(({ from, to }, i) => {
      const many = piecesOf({ wide, radius, detail }, from, to, (row + 1) * deep);
      return Array.from({ length: many + 1 }, (_, k) => from + ((to - from) * k) / many).slice(i ? 1 : 0);
    });
}

function sheet(builder, list, color) {
  const corners = [],
    triangles = [];
  for (const four of list) {
    const at = corners.length;
    corners.push(...four);
    triangles.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  if (corners.length) writeShared(builder, corners, triangles, color);
}

/**
 * The floor. Joints: `rows`, the middle of each stretch of a row between two aisles, `wide` and `deep` as there is room, `row` its number from the
 * front, `stretch` its number in that row from -x, and `radius` how far off the middle is that it is bent round (0 for straight); `ends`, the top of each aisle; `behind`, the middle of the back.
 */
export const raisedRows = definePart(
  'raisedRows',
  {
    wide: [10, 0.5, 200, 'm'], // of the first row
    rows: [8, 1, 120],
    deep: [0.95, 0.3, 6, 'm'], // from one row to the next
    rise: [0.3, 0, 2, 'm'], // of each row over the one before it
    base: [0, 0, 20, 'm'], // how high the first lies over the joint: 0 is on the floor
    radius: [0, 0, 400, 'm'], // from the first row's front to the middle it is bent round, in front of it; 0 for straight rows
    aisles: [[]], // `[share of half the breadth, metres broad]` of each way up; -1 and 1 are the two sides
    steps: [2, 1, 6], // from one row to the next, in the aisles
    nosing: [0.04, 0, 0.3, 'm'], // the strip along each edge; 0 for none
    stepLight: [null], // colour of the luminous strip in place of each aisle nosing, null for ordinary edges
    open: [false], // a stand of boards: nothing under the rows but the frames that carry them; 'shell' for treads and risers alone, which `standShell` closes from below
    thick: [0.12, 0.01, 1, 'm'], // of a row that is open underneath
    frames: [2.4, 0, 20, 'm'], // under open rows, from one frame that carries them to the next; 0 for rows that something else carries
    of: ['iron'], // what those are of; 'wood'
    frame: [0x5d6163],
    floor: [0x8d8a84],
    riser: [null], // the colour of what stands up; null, the floor's
    edge: [0x3a3835],
  },
  (into, own) => {
    const { rows, deep, rise, base, steps, radius, nosing, open, thick, floor, riser, edge, detail } = own,
      { stretches, ways, place } = rowsPlan(own),
      half = own.wide / 2,
      isShell = open === 'shell',
      tread = C(floor),
      upright = C(riser ?? floor),
      strip = C(edge),
      lights = own.stepLight == null ? null : [];
    within(into, 'stone', own, builder => {
      // one length of floor from share to share: its top, what stands under its front, its two ends and, last of all, its back
      const length = (from, to, near, far, low, high, { back = false, ends = [true, true], lip = nosing, lit = false } = {}) => {
        const pieces = piecesOf(own, from, to, far),
          tops = [],
          fronts = [],
          strips = lit ? lights : [],
          up = (reach, along, y, tone = 1) => {
            const [x, z] = place(reach, along);
            return [x, y, z, 0, 1, 0, tone];
          },
          facing = (reach, along, y, sign, tone) => {
            const [x, z] = place(reach, along),
              turn = radius ? (along * half) / radius : 0;
            return [x, y, z, -Math.sin(turn) * sign, 0, Math.cos(turn) * sign, tone];
          };
        const inner = lip && (lit || !detail) ? Math.min(far, near + lip) : near;
        for (let i = 0; i < pieces; i++) {
          const here = from + ((to - from) * i) / pieces,
            next = from + ((to - from) * (i + 1)) / pieces;
          tops.push([up(inner, here, high), up(inner, next, high), up(far, next, high, 0.86), up(far, here, high, 0.86)]);
          if (inner > near) strips.push([up(near, here, high), up(near, next, high), up(inner, next, high), up(inner, here, high)]);
          if (high > low)
            fronts.push([
              facing(near, here, low, 1, 0.8),
              facing(near, next, low, 1, 0.8),
              facing(near, next, high, 1, detail ? 0.9 : UNDER_LIP + 0.3),
              facing(near, here, high, 1, detail ? 0.9 : UNDER_LIP + 0.3),
            ]);
          if (back)
            fronts.push([
              facing(far, next, low, -1, 0.7),
              facing(far, here, low, -1, 0.7),
              facing(far, here, high, -1, 1),
              facing(far, next, high, -1, 1),
            ]);
        }
        for (const [end, along] of [from, to].entries()) {
          if (!ends[end] || high <= low) continue;
          const [ax, az] = place(near, along),
            [bx, bz] = place(far, along),
            turn = radius ? (along * half) / radius : 0,
            sign = end ? 1 : -1,
            normal = [Math.cos(turn) * sign, 0, Math.sin(turn) * sign],
            side = [
              [ax, low, az, ...normal, 0.8],
              [bx, low, bz, ...normal, 0.8],
              [bx, high, bz, ...normal, 1],
              [ax, high, az, ...normal, 1],
            ];
          fronts.push(end ? side : [...side].reverse());
        }
        sheet(builder, tops, tread);
        sheet(builder, fronts, upright);
        if (!lit) sheet(builder, strips, strip);
      };
      for (const { row, from, to, level } of stretches) {
        if (!level) continue; // it is the floor
        const under = isShell ? Math.max(0, level - rise) : open ? level - Math.min(thick, level) : 0;
        length(from, to, row * deep, (row + 1) * deep, under, level, {
          back: !isShell && (open || row === rows - 1),
          ends: [!isShell, !isShell], // the cheeks close them
        });
      }
      for (const { row, from, to, level } of ways)
        for (let step = 0; step < (row < rows - 1 ? steps : 1); step++) {
          const high = level + (step * rise) / steps,
            each = row < rows - 1 ? deep / steps : deep;
          if (!high) continue;
          const low = isShell ? Math.max(0, high - rise / steps) : open ? high - Math.min(thick, high) : 0;
          length(from, to, row * deep + step * each, row * deep + (step + 1) * each, low, high, {
            back: !isShell && (row === rows - 1 || open),
            ends: isShell && row === rows - 1 ? [false, false] : [true, true], // the last lies level with its row
            lip: nosing * 0.8,
            lit: lights !== null,
          });
        }
    });
    // Replace the strip itself. A second face on the same tread would flicker.
    if (lights?.length) within(into, 'glow', own, builder => sheet(builder, lights, C(own.stepLight)));
    if (open && !isShell && own.frames)
      within(into, own.of, own, builder => {
        const count = Math.max(1, Math.round(own.wide / own.frames)),
          color = C(own.frame),
          under = row => base + row * rise - Math.min(thick, base + row * rise),
          bar = (from, to, broad) => timber(builder, from, to, { wide: broad, thick: broad, ease: 0, step: Infinity, end: 1 }, color);
        for (let i = 0; i <= count; i++) {
          const along = ((i / count) * 2 - 1) * (1 - 0.12 / own.wide),
            foot = (reach, y) => {
              const [x, z] = place(reach, along);
              return [x, y, z];
            };
          for (let row = 0; row < rows; row++) {
            if (under(row) <= 0) continue;
            const [front, back] = [(row + 0.12) * deep, (row + 0.88) * deep];
            for (const reach of [front, back]) bar(foot(reach, 0), foot(reach, under(row)), FRAME);
            bar(foot(front, under(row) - FRAME / 2), foot(back, under(row) - FRAME / 2), FRAME);
          }
          // a brace from the lowest foot to the highest row keeps them from leaning
          if (rows > 1 && !detail) bar(foot(deep * 0.12, 0.05), foot((rows - 0.12) * deep, under(rows - 1) - FRAME), FRAME * 0.8);
        }
      });
    const jointOf = (along, reach, y, broad, extra) => {
      const [x, z] = place(reach, along),
        turn = radius ? -(along * half) / radius : 0;
      return { ...standAt(own, [x, y, z], broad, deep, { turn }), ...extra };
    };
    return {
      rows: stretches.map(({ row, from, to, level, reach }, i) => {
        const bent = radius ? radius + reach : 0;
        return jointOf((from + to) / 2, reach, level, (to - from) * half * (radius ? bent / radius : 1), {
          ...{ row, radius: bent },
          stretch: i - stretches.findIndex(each => each.row === row),
        });
      }),
      ends: ways
        .filter(({ row }) => row === rows - 1)
        .map(({ from, to, level }) => jointOf((from + to) / 2, (rows - 0.5) * deep, level, (to - from) * half)),
      behind: jointOf(0, rows * deep, base + (rows - 1) * rise, own.wide),
    };
  },
);
