/**
 * The broad walk outside the gate and the slabs down the east boulevard. The walk runs under the mouths of the side streets so the asphalt cuts it off at each kerb.
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { ironCover } from 'roamwright/geometry/ground/drains.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { acrossRoad, roadGaps, roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { MIDDLES } from '../data/avenue.js';
import { signalCrossings } from './junctions.js';

const WALK = { surface: 'asphalt', colour: 0xada9a8, wear: 0.19 },
  HILL = { surface: 'flags', colour: 0xf7f6ef, wear: 0.54, seed: 5 },
  STONE = { kerbColour: 0xc6c3bb, kerbNose: 0.025 },
  ASPHALT = { colour: 0xc3c1bc, wear: 0.47 },
  SLABS = { surface: 'flags', colour: 0xb5b3b2, wear: 0.45, seed: 1 },
  GUIDE = { surface: 'tactile', colour: 0xd2c8bb, wear: 0.56, seed: 6 },
  PAINT = { colour: 0xe0b857, width: 0.15, wear: 0.13 },
  WHITE = { colour: 0xf5f4f1, width: 0.12, wear: 0.16 },
  BARS = { long: 3, wide: 0.46, gap: 0.41 },
  CROSSING = { colour: 0xfffefc, wear: 0.13 };

// The paving changes at the bend where the two carriageways begin to draw apart.
function stretches(roads) {
  return roads.flatMap(road => {
    const { leg, line } = road;
    if (leg !== 'back' && leg !== 'out') return [road];
    const back = leg === 'back',
      cut = back ? line.findIndex(([x]) => x < 300) : line.findLastIndex(([x]) => x < 300);
    return [
      { ...road, line: line.slice(0, cut + 1), hill: !back },
      { ...road, line: line.slice(cut), hill: back },
    ];
  });
}

// Both halves of each crossing face the same point in the reservation. Estimated from the drives, the hotel sign and the security cabin.
const EAST = [[1242, -850], [1280, -671], [1300, -585]]; // prettier-ignore
const GATE = { out: [[480, -1294]], back: [[474.5, -1307.5]] };

// Inbound, just before the main gate. The cover is abreast of the rubber strip, on the outer walk.
const HUMP = { high: 0.055, deep: 0.46, panel: 0.44, alternate: 0x77705e };

/**
 * @param {number[][]} line The carriageway going towards the campus.
 * @returns {object} The crest on the lane line and its right-hand normal.
 */
export const gateHump = line => nearestOnLine(line, 550.1, -1339.2);

function gateApproach({ line, width }, rise) {
  const crest = gateHump(line),
    [, [u, v]] = acrossRoad(crest, width + 1.56);
  return [
    ...roadMarks([{ line: acrossRoad(crest, width - 1), rise, colour: 0x393b3e, wear: 0.26, hump: HUMP }]).map(row => ({
      ...row,
      group: 'road',
    })),
    ...ironCover(u, v, { round: 0.32, frame: 0.03, group: 'paving' }),
  ];
}

/**
 * @param {object} road One carriageway, with its leg and centre line.
 * @returns {object[]} Places of the zebra crossings, with the stop bar and any speed hump in metres along the road from the crossing.
 */
export function avenueCrossings({ leg, line }) {
  const gate = GATE[leg],
    stations = gate ?? (leg === 'north' || leg === 'south' ? EAST : []);
  return stations.map(([x, z]) => ({
    ...nearestOnLine(line, x, z),
    stop: gate ? -2.15 : -2.5,
    hump: gate ? -2.75 : 0,
  }));
}

function crossingPaint(road, rise, crossings, roadColour) {
  const width = road.width - 0.72;
  return roadMarks(
    crossings.flatMap(place => [
      ...(place.bare ? [] : [{ line: acrossRoad(place, width), rise, bars: BARS, roadColour, ...CROSSING }]),
      ...(place.stop || place.bare ? [{ line: acrossRoad(place, width, place.stop), rise, width: 0.38, roadColour, ...CROSSING }] : []),
      ...(place.hump
        ? [
            {
              line: acrossRoad(place, width, place.hump),
              rise,
              colour: 0x393b3e,
              wear: 0.27,
              hump: { ...HUMP, alternate: 0xc7a54b },
            },
          ]
        : []),
    ]),
  );
}

/**
 * At the bends where a new street name starts, the outside kerb sweeps round the two square ends.
 * @param {object[]} roads The roads on the map, as laid.
 * @param {object} asphalt The same pavement and kerb as those of the road.
 * @returns {object[]} The two colours of asphalt inside the common kerb, including the paved turns.
 */
export function avenueSurface(roads, asphalt) {
  const corners = roads.flatMap(({ leg, line, width }) => {
    const turns = leg === 'out' ? [line[0], line.at(-1)] : ['back', 'north', 'south', 'exit'].includes(leg) ? [line.at(-1)] : [];
    return turns.map(([x, z]) => ({ ...asphalt, points: roundOutline(x, z, width / 2) }));
  });
  return [...corners, ...stretches(roads).map(({ line, width, hill }) => ({ ...asphalt, ...(hill && ASPHALT), line, width }))];
}

/**
 * @param {object[]} roads The roads on the map, as laid.
 * @returns {object[]} The paving outside the two campuses.
 */
export function avenueWalks(roads) {
  // no walk goes on over the open middle of a junction
  const inMiddle = (x, z) => MIDDLES.some(({ line: [[u, v]], width }) => Math.hypot(x - u, z - v) < width / 2 + 2);
  const halves = ['south', 'north'].map(leg => avenueCrossings(roads.find(road => road.leg === leg))),
    refuges = halves[0].map(({ x, z }, i) => ({
      ...SLABS,
      group: 'paving',
      width: 3.4,
      line: [
        [x, z],
        [halves[1][i].x, halves[1][i].z],
      ],
    }));
  const walks = stretches(roads).flatMap(road => {
    const { leg, arm, name, isOneWay, line, width } = road;
    if ((!leg && !arm && !name) || leg === 'circle') return [];
    // East of the lights one row of flags lies between the kerb and the ribs, two beyond them.
    const east = leg === 'south' || leg === 'north',
      kerb = width / 2,
      rows = road.hill
        ? [{ line, at: [kerb + 1], width: 2, ...HILL }]
        : east
          ? [
              // The flag bond starts at the strip centre. The road cuts off the inward half of the first pair.
              { line, at: [kerb, kerb + 1.2], width: 0.9, ...SLABS },
              { line, at: [kerb + 0.6], width: 0.3, ...GUIDE },
              { line, at: [kerb + 1.7], width: 0.1, surface: 'granite', colour: 0xa8a5a3, wear: 0.5 },
            ]
          : [{ line, at: isOneWay ? [kerb + 1] : [kerb + 1, -kerb - 1], width: 2.08, ...WALK }],
      gaps = roadGaps(line, kerb + 1, inMiddle);
    return roadMarks(rows.map(row => ({ ...row, gaps }))).map(row => ({ ...row, ...(road.hill && STONE), group: 'paving', follows: true }));
  });
  // The zebras carry on across the reservation. Leave the noses long enough for the two posts beside each one.
  const islands = [
    [
      [734.2, -1426.2],
      [739.3, -1416.8],
    ],
    [
      [1006.1, -1672.7],
      [1014.4, -1664.9],
    ],
    [
      [1034.3, -1662.2],
      [1037.8, -1663.6],
      [1043.7, -1675.9],
      [1047, -1677.4],
    ],
    [
      [761.7, -1439.2],
      [766.2, -1430.5],
    ],
    [
      [1032, -1706.9],
      [1039, -1701.4],
    ],
    [
      [752.7, -1418.1],
      [757, -1417.9],
    ],
  ].map(line => ({ ...SLABS, group: 'paving', width: 5.4, line }));
  const approach = roads.find(road => road.leg === 'out'),
    [crossing] = signalCrossings(approach),
    verge = [-10, 1.75, 6].map(d => acrossRoad(crossing, approach.width, d)[1]),
    paths = roadMarks([
      { line: verge, at: [1.02], width: 2.07, ...SLABS },
      { line: verge, at: [1.26], width: 0.32, ...GUIDE },
      { line: acrossRoad(crossing, approach.width + 2.8), width: 0.32, ...GUIDE },
    ]).map(row => ({ ...row, group: 'paving', follows: true }));
  // Pale setts from the turn above Engineering until the two roads draw apart below the gate.
  const hill = leg => roads.find(road => road.leg === leg).line.filter(([x]) => x < 300);
  const median = {
    points: [...hill('out'), ...hill('back')],
    surface: 'setts',
    group: 'paving',
    colour: 0xe7d9c4,
    wear: 0.53,
    seed: 7,
    kerbColour: 0xc49379,
    kerbNose: 0.028,
  };
  return [median, ...walks, ...refuges, ...islands, ...paths];
}

/**
 * @param {object[]} roads The roads on the map, as laid.
 * @param {{rise: number, colour: number}} asphalt Height offset in metres and sRGB colour of the road.
 * @param {object[]} sweeps The rounded corners, as `junctionAreas` gives them.
 * @param {(x:number,z:number)=>boolean} isOnRoad Whether a point is within the kerbs of any road or yard.
 * @returns {object[]} Lane markings, stop lines and crossings on the two divided roads and the arms of their junctions.
 */
export function avenuePaint(roads, asphalt, sweeps, isOnRoad) {
  const { rise, colour: roadColour } = asphalt;
  // No line runs over the mouth of another road, nor over the open middle of a junction.
  const lines = stretches(roads).flatMap(road => {
    const { leg, arm, name, line, width, lanes = width > 6 ? 2 : 1 } = road;
    if (leg ? !['out', 'back', 'south', 'north', 'slip'].includes(leg) : !arm && !name) return [];
    const inset = width / 2 - (GATE[leg] ? 0.34 : 0.24),
      crossings = road.hill ? [] : [...avenueCrossings(road), ...signalCrossings(road)],
      sides = [1, -1].map(side => ({ side, breaks: roadGaps(line, side * (width / 2 + 0.15), isOnRoad) })),
      // At the booth the two lanes separate around the barrier cabinets.
      gaps = crossings.map(({ along, hump, stop }) => (hump ? [along - 7, along + 7] : [along + Math.min(stop, -1.75) - 0.25, along + 2])),
      stretch = { line, rise, roadColour: road.hill ? ASPHALT.colour : roadColour },
      stripes = roadMarks([
        ...(lanes > 1
          ? [
              {
                ...stretch,
                at: Array.from({ length: lanes - 1 }, (_, i) => width * ((i + 1) / lanes - 0.5)),
                gaps: [...sides[0].breaks, ...sides[1].breaks, ...gaps],
                dash: [3, 5],
                ...WHITE,
              },
            ]
          : []),
        ...sides.map(({ side, breaks }) => ({ ...stretch, gaps: breaks, at: [side * inset], ...(road.hill && side > 0 ? WHITE : PAINT) })),
      ]);
    return [...stripes, ...crossingPaint(road, rise, crossings, roadColour)].map(row => ({ ...row, group: 'road' }));
  });
  // the edge line goes round each corner with the kerb
  const bends = roadMarks(
    sweeps.map(({ kerb, x, z, radius }) => {
      const out = 1 + 0.24 / radius;
      return { line: kerb.map(([u, v]) => [x + (u - x) * out, z + (v - z) * out]), rise, roadColour, ...PAINT };
    }),
  ).map(row => ({ ...row, group: 'road' }));
  const back = roads.find(road => road.leg === 'back');
  return [...lines, ...bends, ...gateApproach(back, rise)];
}
