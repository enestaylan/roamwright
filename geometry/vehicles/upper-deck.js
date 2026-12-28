/**
 * The upper deck of a bus as a part on the `inside` of a body: a floor over the lower roof, a wall round it with rounded corners in the
 * vehicle's paint, rows of seats; open to the sky, covered over a part of its length, or closed all along with windows. Those who sit up
 * there are seen from the street (its joint `seats`). Worker-safe.
 *
 * ```js
 * const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
 * upperDeck(into, { along: [0.3, 9], floor: 2.5, rows: [[1.6, 8.6]] }); // open
 * upperDeck(into, { along: [0.3, 9], floor: 2.5, rows: [[1.6, 8.6]], cover: [0.3, 3.4] }); // a roof over the front third
 * upperDeck(into, { along: [0.1, 9], floor: 2.4, rows: [[1.2, 8.6]], cover: [0, 9] }).seats.length; // closed: 40
 * ```
 *
 * @level part
 * @need a double-deck bus, open or closed
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { jointOn } from './part-stuffs.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';
import { DRIVES } from './vehicle-inside.js';
import { addBar, addBox, addPad, addTube } from './vehicle-parts.js';

const { paint, board, cloth, bright, gloss, pane, window: clear, dark } = VEHICLE_FACE;

const SEAT = 0.44, // metres over the floor
  THICK = 0.045, // of its wall
  POST = 1.25; // metres between two posts of its windows

// The outline of the deck on the plan, from the rear on the right round the front to the rear on the left, `[x, metres behind the front]`,
// `inset` within the wall's outside.
function outline([from, to], wide, round, pieces, inset) {
  const half = wide / 2,
    bend = Math.max(0.02, round - inset),
    corner = (x, s, first) =>
      Array.from({ length: pieces + 1 }, (_, i) => {
        const turn = first + (i / pieces) * (Math.PI / 2);
        return [x + Math.cos(turn) * bend, s - Math.sin(turn) * bend];
      });
  const [front, rear, side] = [from + round, to - round, half - round];
  return [
    ...corner(side, rear, -Math.PI / 2),
    ...corner(side, front, 0),
    ...corner(-side, front, Math.PI / 2),
    ...corner(-side, rear, Math.PI),
    [side, rear + bend],
  ];
}

function layWall(mesh, told, z, pieces) {
  const { along, wide, floor, rail, round, skirt } = told,
    at = s => z - s,
    ring = (inset, y) => outline(along, wide, round, pieces, inset).map(([x, s]) => [x, y, at(s)]),
    top = floor + rail;
  mesh.grid([ring(0.012, floor - skirt), ring(0, floor), ring(0, top - 0.02), ring(THICK * 0.4, top)], () => paint);
  mesh.grid([ring(THICK * 0.4, top), ring(THICK, top - 0.02), ring(THICK, floor)], () => board);
}

// Panes from the wall to the roof, posts between them, and the roof over them.
function layCover(mesh, glass, told, z, pieces, level) {
  const { cover, along, wide, floor, rail, head, round } = told,
    [from, to] = [Math.max(cover[0], along[0]), Math.min(cover[1], along[1])],
    closed = to >= along[1] - 0.05,
    span = [from, to],
    [low, high] = [floor + rail, floor + head],
    path = outline(span, wide - 0.03, closed ? round : Math.min(round, 0.3), pieces, 0).filter(([, s]) => closed || s < to - 0.2),
    lay = (y, inset = 0) => path.map(([x, s]) => [x - Math.sign(x) * inset, y, z - s]);
  // open behind, the panes end where the roof does
  if (!closed) {
    path.unshift([wide / 2 - 0.015, to]);
    path.push([-wide / 2 + 0.015, to]);
  }
  (level ? mesh : glass).grid([lay(low), lay(high - 0.16, 0.03)], () => (level ? pane : clear));
  mesh.grid([lay(high - 0.18, 0.026), lay(high - 0.08, 0.04)], () => gloss);
  addPad(mesh, {
    at: [0, high - 0.03, z - (from + to) / 2],
    size: [wide - 0.05, 0.13, to - from],
    round: [0.12, 0.06, 0.22],
    face: paint,
    few: level > 1,
  });
  if (level > 2) return;
  const count = Math.max(1, Math.round((to - from) / POST));
  for (let i = 0; i <= count; i++) {
    const s = lerp(from + (closed ? round * 0.7 : 0.25), to - (closed ? round * 0.7 : 0.05), i / count);
    for (const side of [1, -1])
      addBar(mesh, [side * (wide / 2 - 0.03), low - 0.02, z - s], [side * (wide / 2 - 0.055), high - 0.06, z - s], {
        thick: 0.032,
        face: gloss,
        round: level ? 3 : 5,
      });
  }
}

function seatsOf({ rows, pitch, wide }) {
  const seats = [];
  for (const [a, b] of rows)
    for (let s = a; s < b; s += pitch)
      for (const side of [1, -1]) for (const share of [0.29, 0.71]) seats.push([side * (wide / 2 - 0.04 - share * 0.92), s]);
  return seats;
}

/**
 * An upper deck. `along` is where it begins and ends, `rows` the stretches with seats, `cover` the stretch with a roof (none if not said), all metres behind
 * the vehicle's front; `floor` is its height over the road, `rail` how high its wall is over that, `head` how high the roof; `skirt` how
 * far the wall hangs down over the deck below, `round` the radius of its corners on the plan. Joint: `seats`, from the front.
 */
export const upperDeck = definePart(
  'upperDeck',
  {
    along: [[0.2, 9]],
    rows: [[[1.4, 8.6]]],
    cover: [null],
    floor: [2.55, 0.5, 8, 'm'],
    rail: [0.95, 0.3, 2, 'm'],
    head: [1.95, 1, 3, 'm'],
    skirt: [0.12, 0, 1, 'm'],
    wide: [null, 0.8, 5, 'm'],
    round: [0.45, 0.03, 2, 'm'],
    pitch: [0.82, 0.4, 5, 'm'],
  },
  ({ mesh, glass, level }, told) => {
    const wide = told.wide ?? told.fits?.wide ?? 2.5,
      front = told.fits?.front ?? 0,
      own = { ...told, wide },
      { along, floor, rail, cover } = own,
      pieces = [6, 4, 2, 1, 1][level],
      seats = seatsOf(own);
    mesh.at(told.at, ([, , z0]) => {
      const z = z0 + front,
        half = wide / 2 - THICK;
      addBox(mesh, [-half, floor - 0.05, z - along[1] + 0.03], [half, floor, z - along[0] - own.round * 0.4], dark);
      const roofed = behind => Boolean(cover) && behind >= cover[0] && behind <= cover[1];
      mesh.open = !roofed(along[1] - 0.05);
      layWall(mesh, own, z, pieces);
      mesh.open = false;
      if (cover) layCover(mesh, glass, own, z, pieces, level);
      if (level < 2) {
        // a rail along the edge, where one looks over it
        const edge = outline(along, wide, own.round, pieces, THICK * 0.5).filter(([, s]) => !cover || s > cover[1]);
        mesh.open = true;
        if (edge.length > 2 && !roofed(along[1] - 0.05))
          addTube(mesh, edge.map(([x, s]) => [x, floor + rail + 0.09, z - s]), { thick: 0.018, face: bright, round: 4, closed: !cover }); // prettier-ignore
      }
      if (level < 3)
        for (const [x, behind] of seats) {
          if (level > 1 && x > 0 !== (behind * 10) % 2 > 1) continue;
          mesh.open = !roofed(behind);
          if (level) {
            // from a few metres on nobody sees how round a cushion is
            addBox(mesh, [x - 0.21, floor + SEAT - 0.035, z - behind - 0.2], [x + 0.21, floor + SEAT + 0.035, z - behind + 0.2], cloth);
            addBox(mesh, [x - 0.21, floor + 0.46, z - behind - 0.25], [x + 0.21, floor + 1.1, z - behind - 0.19], cloth);
            continue;
          }
          addPad(mesh, { at: [x, floor + SEAT, z - behind], size: [0.42, 0.07, 0.4], round: 0.025, face: cloth, few: true });
          addPad(mesh, {
            at: [x, floor + 0.78, z - behind - 0.21],
            size: [0.42, 0.66, 0.06],
            round: 0.025,
            tilt: 0.14,
            face: cloth,
            few: true,
          });
        }
      mesh.open = false;
    });
    return { seats: seats.map(([x, s]) => jointOn(told, [x, floor + SEAT + 0.05 + DRIVES.hip, front - s - 0.02])) };
  },
);
