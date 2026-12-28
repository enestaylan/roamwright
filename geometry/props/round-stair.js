/**
 * A stair built of masonry that winds round an open well, between two solid strings: treads with a nosing on a smooth soffit, a parapet on both its sides and a
 * handrail over it. With a narrow well it is a stairwell's, with a broad one the grand curve of an entrance hall. (An open one of metal is `windingStair` of
 * winding-stair.js.)
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { roundStair, stepOfRoundStair } from 'roamwright/geometry/props/round-stair.js';
 *
 * const told = { high: 3.6, well: 0.5, wide: 1.2, turn: 5 };
 * roundStair(new GeometryBuilder(), told);
 * stepOfRoundStair(told, 0.2, 1.1); // the height of the tread there, or null beside the stair
 * ```
 *
 * @level part
 * @need a curved or spiral stair with solid sides and stone treads, and how high its steps are for whoever climbs it
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { edgeRail } from './hall-parts.js';
import { addSheet, writeShared } from './shared-corners.js';

const TAU = Math.PI * 2,
  RISE = 0.165; // metres a step is high, about, where nobody says how many there are

const TAKES = {
  high: [3.5, 0.2, 30, 'm'], // from floor to floor
  well: [0.6, 0.05, 30, 'm'], // the radius of the open middle
  wide: [1.2, 0.3, 12, 'm'], // between its strings
  turn: [4.7, -40, 40, 'radians'], // how far it winds: from +z towards +x, or the other way under nought
  from: [0, -7, 7, 'radians'], // where its first step lies, from +z towards +x
  steps: [null, 2, 400], // as many as make them easy to climb, if not said
  waist: [0.16, 0.03, 1, 'm'], // of masonry under the steps
  nosing: [0.025, 0, 0.1, 'm'],
  string: [0.1, 0.02, 0.6, 'm'], // how thick its sides are
  parapet: [0.72, 0, 2, 'm'], // how high they stand over the steps
  rail: [0.95, 0.3, 2, 'm'], // how high the handrail does
  tread: [0x4a4c4f],
  riser: [0x5a5c5f],
  color: [0xe9e7e1], // strings and soffit
  hand: ['wood'], // the handrail's stuff
  handColor: [null],
};

const said = (told, word) => told[word] ?? TAKES[word][0],
  stepsOf = told => said(told, 'steps') ?? Math.max(2, Math.round(said(told, 'high') / RISE));

/**
 * How high the tread is at a place on a round stair, for whoever walks there.
 *
 * @param {object} told What the stair was told: `high`, `well`, `wide`, `turn`, `from` and `steps` as `roundStair` takes them.
 * @param {number} x Metres from the middle of its well, in its own frame; `z` likewise.
 * @param {number} z
 * @returns {number | null} Metres over its foot; null where the stair does not go.
 */
export function stepOfRoundStair(told, x, z) {
  const [well, turn, steps] = [said(told, 'well'), said(told, 'turn'), stepsOf(told)],
    out = Math.hypot(x, z);
  if (out < well || out > well + said(told, 'wide')) return null;
  const bearing = Math.atan2(x, z) - said(told, 'from'),
    along = (((bearing * Math.sign(turn)) % TAU) + TAU) % TAU,
    share = along / Math.abs(turn);
  return share > 1 ? null : (Math.min(steps, Math.floor(share * steps) + 1) / steps) * said(told, 'high');
}

/** The stair, the middle of its well at the joint. Joints: `foot`, before the first step, its front the way one goes up, and `top`, where one arrives. */
export const roundStair = definePart('roundStair', TAKES, (into, own) => {
  const { high, well, wide, turn, from, waist, nosing, string, parapet, rail, tread, riser, color, hand, handColor, detail } = own,
    steps = stepsOf(own),
    rise = high / steps,
    way = Math.sign(turn),
    outer = well + wide,
    bends = detail ? 1 : Math.max(1, Math.ceil(((Math.abs(turn) / steps) * outer) / 0.16)), // pieces to the edge of a tread
    bearing = share => from + share * turn,
    point = (radius, share, y) => [Math.sin(bearing(share)) * radius, y, Math.cos(bearing(share)) * radius],
    write = (stuff, shade, draw) =>
      within(into, stuff, own, builder => {
        const corners = [],
          triangles = [];
        // it winds the other way round where it turns the other way
        draw((points, normal) => addSheet(corners, triangles, way > 0 ? points : points.toReversed(), normal));
        writeShared(builder, corners, triangles, C(shade));
      });
  write('stone', tread, put => {
    for (let i = 0; i < steps; i++)
      for (let k = 0; k < bends; k++) {
        const y = (i + 1) * rise,
          lap = nosing / ((well + outer) / 2) / Math.abs(turn), // the nosing, as a share of the whole way
          [a, b] = [(i + k / bends) / steps - (k ? 0 : lap), (i + (k + 1) / bends) / steps];
        put([point(well, a, y), point(outer, a, y), point(outer, b, y), point(well, b, y)], [0, 1, 0]);
        if (!k && nosing && detail < 2) {
          const back = [-Math.cos(bearing(a)) * way, 0, Math.sin(bearing(a)) * way],
            low = y - 0.03;
          put([point(outer, a, y), point(well, a, y), point(well, a, low), point(outer, a, low)], back);
          put([point(outer, a, low), point(well, a, low), point(well, a + lap, low), point(outer, a + lap, low)], [0, -1, 0]);
        }
      }
  });
  write('stone', riser, put => {
    for (let i = 0; i < steps; i++) {
      const a = i / steps,
        back = [-Math.cos(bearing(a)) * way, 0, Math.sin(bearing(a)) * way];
      put([point(outer, a, (i + 1) * rise), point(well, a, (i + 1) * rise), point(well, a, i * rise), point(outer, a, i * rise)], back);
    }
  });
  const pieces = detail > 1 ? steps : steps * bends,
    under = share => Math.max(0, share * high - waist);
  write('clay', color, put => {
    for (let i = 0; i < pieces; i++) {
      const [a, b] = [i / pieces, (i + 1) / pieces];
      if (under(b) > 0) put([point(outer, a, under(a)), point(well, a, under(a)), point(well, b, under(b)), point(outer, b, under(b))], [0, -1, 0]); // prettier-ignore
    }
    put([point(outer, 1, under(1)), point(well, 1, under(1)), point(well, 1, high), point(outer, 1, high)], [Math.cos(bearing(1)) * way, 0, -Math.sin(bearing(1)) * way]); // prettier-ignore
  });
  for (const radius of [well - string / 2, outer + string / 2]) {
    if (radius < string) continue;
    edgeRail(into, {
      at: own.at,
      bone: own.bone,
      detail,
      seed: own.seed,
      line: Array.from({ length: pieces + 1 }, (_, i) => point(radius, i / pieces, (i / pieces) * high + rise * 0.5)),
      thick: string,
      high: rail,
      gap: Math.max(0, rail - 0.05 - parapet),
      under: waist + rise,
      floor: 0,
      every: 1.1,
      color,
      handOf: hand,
      handColor,
    });
  }
  const middle = well + wide / 2,
    faces = share => bearing(share) + (way * Math.PI) / 2;
  return {
    foot: standAt(own, point(middle, 0, 0), wide, undefined, { turn: faces(0) }),
    top: standAt(own, point(middle, 1, high), wide, undefined, { turn: faces(1) }),
  };
});
