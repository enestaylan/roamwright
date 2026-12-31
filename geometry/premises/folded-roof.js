/**
 * A broad roof of sheet metal over a large house of today, folded once along a ridge: standing seams that run down from it, an eave far out over the walls with boards under it, the walls
 * drawn up to it at its ends, holes where the rooms below have their roof lights, dormers of dark glass that lean out of it and boxes for the air. A plan has it by
 * `roof: { kind: 'folded', ... }`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildFoldedRoof } from 'roamwright/geometry/premises/folded-roof.js';
 *
 * const faces = new CityFaces();
 * buildFoldedRoof(faces, {
 *   outline: [[0, 0], [0, 30], [18, 30], [18, 0]],
 *   y: 7,
 *   ridge: [[9, 0], [9, 30]],
 *   eave: [1.5, 0.8, 1.2, 0.8], // one for each side of the outline
 *   dormers: [{ at: [4, 8], wide: 3.4, deep: 1.8, high: 1.1 }],
 *   boxes: [{ at: [13, 24], wide: 2.4, deep: 1.4, high: 1.9 }],
 * });
 * ```
 *
 * @level part
 * @need the roof of a canteen, a hall or a terminal: sheet metal in one low fold with deep eaves
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { cleanOutline, convexParts, cutBy, splitByLine } from '../../math/plane/polygon-cut.js';
import { insetPolygon } from '../../math/plane/polygon.js';

const PLAN = Object.freeze({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 }), // the plan's own frame
  GLASS = 0x1b2226,
  RIM = 0.12, // metres the frame of an opening stands over the sheet
  LEAST = 0.02; // metres of wall under it that are worth a face

/** What a folded roof has that does not say: metres, and the look of its parts. */
export const FOLDED_ROOF = Object.freeze({
  slope: 0.06, // metres up to a metre
  eave: 1,
  thick: 0.3, // of its edge
  seam: 0.5, // from one standing seam to the next
  board: 0.3, // of the boards under the eave
  vent: Object.freeze({ surface: 'metal', colour: 0x7f878a, wear: 0.4 }),
  louvre: Object.freeze({ surface: 'metal', colour: 0x5d6467, wear: 0.5 }),
  sheet: Object.freeze({ colour: 0xb4b9ba, wear: 0.35 }),
  edge: Object.freeze({ surface: 'metal', colour: 0x565c60, wear: 0.3 }),
  under: Object.freeze({ colour: 0x6a6e69, wear: 0.4 }),
  wall: Object.freeze({ surface: 'stone', colour: 0xcdb793, wear: 0.4 }),
});

/**
 * Builds it in the plan's frame.
 *
 * @example Shelter an entrance under the same sheet as the hall.
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildFoldedRoof } from 'roamwright/geometry/premises/folded-roof.js';
 *
 * const faces = new CityFaces();
 * buildFoldedRoof(faces, {
 *   outline: [[0, 0], [0, 12], [3, 12], [3, 18], [0, 18], [0, 30], [18, 30], [18, 0]],
 *   eaveOutline: [[0, 0], [0, 30], [18, 30], [18, 0]], // shelter the recessed entrance
 *   y: 7,
 *   ridge: [[9, 0], [9, 30]],
 *   eave: [1.5, 0.8, 1.2, 0.8], // one for each side of eaveOutline
 *   dormers: [{ at: [4, 8], wide: 3.4, deep: 1.8, high: 1.1 }],
 *   boxes: [{ at: [13, 24], wide: 2.4, deep: 1.4, high: 1.9 }],
 * });
 * ```
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {object} o
 * @param {number[][]} o.outline The walls it lies on, `[x, z]`, counter-clockwise seen from above. @param {number} o.y The top of those walls, metres: the roof meets it where it is lowest.
 * @param {number[][]} o.ridge Two places of the line it is folded along. @param {number} [o.slope=0.06] Metres up to a metre, on both sides.
 * @param {number[][]} [o.eaveOutline] Perimeter from which to measure the eaves, with offsets in the cleaned counter-clockwise order. Defaults to the walls. Enclose them to span recesses while lining the underside up to the real walls.
 * @param {number | number[]} [o.eave=1] How far it goes out from that perimeter: one for all, or one for each side. @param {number | number[]} [o.out=0] How far the walls lean out at their top, likewise.
 * @param {number} [o.thick=0.3] Of its edge. @param {number} [o.seam=0.5] From one seam to the next. @param {number} [o.board=0.3] A board's breadth under the eave.
 * @param {object} [o.sheet] `{ colour, wear }` of the metal; @param {object} [o.edge] `{ surface, colour, wear }` of its edge, @param {object} [o.under] of the boards and
 * @param {object} [o.wall] of what closes the walls up to it.
 * @param {object} [o.vent] Surface, colour and wear of each ventilation box. @param {object} [o.louvre] The same for its slats.
 * @param {number[][]} [o.openings=[]] `[x, z, wide, deep]`: holes over the roof lights of the rooms.
 * @param {{ at: number[], wide: number, deep: number, high: number, turn?: number }[]} [o.dormers=[]] Lights that lean out of it: `wide` along x and `deep` along z before they are turned, glazed to +x.
 * @param {{ at: number[], wide: number, deep: number, high: number }[]} [o.boxes=[]] Louvred boxes and stacks that stand on it.
 * @returns {{ heightAt: (x: number, z: number) => number }} How high the sheet lies at a place, for whatever else stands on it.
 */
export function buildFoldedRoof(faces, o) {
  const { outline, y, ridge, slope, eave, eaveOutline, out = 0, thick, seam, board, openings = [], dormers = [], boxes = [] } = { ...FOLDED_ROOF, ...o },
    look = name => ({ ...FOLDED_ROOF[name], ...o[name] }),
    [[ax, az], [bx, bz]] = ridge,
    long = Math.hypot(bx - ax, bz - az),
    [ux, uz] = [(bx - ax) / long, (bz - az) / long],
    offRidge = (x, z) => Math.abs((x - ax) * uz - (z - az) * ux),
    alongRidge = (x, z) => (x - ax) * ux + (z - az) * uz,
    top = y + slope * Math.max(...outline.map(point => offRidge(...point))) + thick,
    heightAt = (x, z) => top - slope * offRidge(x, z),
    grown = (line, by) => insetPolygon(line, Array.isArray(by) ? by.map(value => -value) : -by),
    rim = grown(eaveOutline ? cleanOutline(eaveOutline) : outline, eave),
    // two sides of the ridge, each one plane
    halvesOf = piece => Object.values(splitByLine(piece, ridge[0], ridge[1])).filter(Boolean),
    box = ([x, z, wide, deep]) => [[x - wide / 2, z - deep / 2], [x - wide / 2, z + deep / 2], [x + wide / 2, z + deep / 2], [x + wide / 2, z - deep / 2]]; // prettier-ignore

  const plane = (piece, at, looks) => {
    const corners = looks > 0 ? piece : [...piece].reverse(),
      [first] = corners,
      side = Math.sign((corners.reduce((sum, [x]) => sum + x, 0) / corners.length - ax) * uz - (corners.reduce((sum, [, z]) => sum + z, 0) / corners.length - az) * ux), // prettier-ignore
      lean = Math.hypot(1, slope),
      normal = [(uz * side * slope * looks) / lean, looks / lean, (-ux * side * slope * looks) / lean],
      put = (slot, [x, z]) => faces.corner(slot, [x, at(x, z), z], normal, [alongRidge(x, z), offRidge(x, z)], [0, 1]);
    for (let i = 1; i + 1 < corners.length; i += 2) {
      const start = faces.claim();
      [first, corners[i], corners[Math.min(i + 2, corners.length - 1)], corners[i + 1]].forEach((point, k) => put(start + k, point));
    }
  };
  const paint = ({ surface, colour, wear }, seed) => faces.use(SURFACE[surface], C(colour), wear, seed);
  // upright faces along a line, from one height to another, cut where the ridge crosses it
  const upright = (line, low, high) =>
    line.forEach((from, i) => {
      const to = line[(i + 1) % line.length],
        [p, q] = [from, to].map(([x, z]) => (x - ax) * uz - (z - az) * ux),
        share = p / (p - q),
        stops = p * q < 0 ? [from, [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share], to] : [from, to];
      let far = 0;
      stops.slice(1).forEach((b, k) => {
        const a = stops[k],
          run = Math.hypot(b[0] - a[0], b[1] - a[1]),
          tops = [a, b].map(point => high(...point)),
          feet = [a, b].map(point => low(...point));
        if (run > LEAST && Math.max(tops[0] - feet[0], tops[1] - feet[1]) > LEAST)
          faces.face(
            [[a[0], feet[0], a[1]], [b[0], feet[1], b[1]], [a[0], tops[0], a[1]], [b[0], tops[1], b[1]]],
            [[far, feet[0]], [far + run, feet[1]], [far, tops[0]], [far + run, tops[1]]],
          ); // prettier-ignore
        far += run;
      });
    });

  faces.place(PLAN, OPEN_SKY);
  const holes = openings.map(box),
    pieces = convexParts(rim);
  paint({ surface: 'seamed', ...look('sheet') }, Math.round(seam * 100));
  for (const piece of holes.reduce((list, hole) => list.flatMap(part => cutBy(part, hole).outside), pieces.flatMap(halvesOf))) plane(piece, heightAt, 1); // prettier-ignore
  paint({ surface: 'seamed', ...look('under') }, Math.round(board * 100));
  const lowAt = (x, z) => heightAt(x, z) - thick,
    walls = grown(outline, out);
  for (const piece of convexParts(walls)
    .reduce((list, by) => list.flatMap(part => cutBy(part, by).outside), pieces)
    .flatMap(halvesOf))
    plane(piece, lowAt, -1);
  paint(look('edge'));
  upright(rim, lowAt, heightAt);
  paint(look('wall'));
  upright(walls, () => y, lowAt);

  // the holes: a frame that stands up out of the sheet, and its sides down to the roof under it
  for (const hole of holes) {
    paint(look('edge'));
    upright(hole, lowAt, (x, z) => heightAt(x, z) + RIM);
    upright([...hole].reverse(), () => y, (x, z) => heightAt(x, z) + RIM); // prettier-ignore
  }
  for (const { at, wide, deep, high, turn = 0 } of dormers) {
    faces.place(
      { x: at[0], y: heightAt(...at), z: at[1], ax: Math.cos(turn), az: Math.sin(turn), nx: -Math.sin(turn), nz: Math.cos(turn) },
      OPEN_SKY,
    );
    const [u, w, foot] = [wide / 2, deep / 2, -slope * wide];
    paint({ surface: 'seamed', ...look('sheet') }, Math.round(seam * 100));
    faces.face([[-u, 0, w], [u, high, w], [-u, 0, -w], [u, high, -w]]); // prettier-ignore
    paint(look('edge'));
    faces.face([[-u, foot, w], [u, foot, w], [-u, 0, w], [u, high, w]]); // prettier-ignore
    faces.face([[u, foot, -w], [-u, foot, -w], [u, high, -w], [-u, 0, -w]]); // prettier-ignore
    faces.face([[u, foot, w], [u, foot, -w], [u, high, w], [u, high, -w]]); // prettier-ignore
    faces.use(SURFACE.paint, C(GLASS), 0.1);
    faces.face([[u + 0.02, 0.1, w - 0.1], [u + 0.02, 0.1, 0.1 - w], [u + 0.02, high - 0.1, w - 0.1], [u + 0.02, high - 0.1, 0.1 - w]]); // prettier-ignore
  }
  for (const { at, wide, deep, high } of boxes) {
    faces.place({ x: at[0], y: heightAt(...at) - slope * wide, z: at[1], ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
    paint(look('vent'));
    faces.slab([-wide / 2, wide / 2], [0, high], [-deep / 2, deep / 2], SIDE.all - SIDE.bottom);
    paint(look('louvre'));
    // its louvres
    const many = Math.floor((high - 0.3) / 0.16);
    for (let i = 0; i < many; i++)
      faces.slab([-wide / 2 - 0.02, wide / 2 + 0.02], [0.2 + i * 0.16, 0.27 + i * 0.16], [-deep / 2 - 0.02, deep / 2 + 0.02], SIDE.all);
  }
  faces.place(PLAN, OPEN_SKY);
  return { heightAt };
}
