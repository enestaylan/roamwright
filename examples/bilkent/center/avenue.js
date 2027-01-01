/**
 * The broad walk outside the gate and the slabs down the east boulevard. The walk runs under the mouths of the side streets so the asphalt cuts it off at each kerb.
 * @module
 */
import { coveredBy } from 'roamwright/geometry/ground/road-surface.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { ironCover } from 'roamwright/geometry/ground/drains.js';
import { segmentDistance } from 'roamwright/geometry/ground/path-field.js';
import { PointBuckets } from 'roamwright/geometry/ground/point-buckets.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { acrossRoad, crossingApron, roadBrightness, roadGaps, roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { insidePolygon, polygonArea } from 'roamwright/math/plane/polygon.js';
import {
  AT_GATE,
  AVENUE_WALK as WALK,
  BARS_DOWNHILL,
  BARS_UPHILL,
  HUMP,
  HUMP_AT,
  MIDDLES,
  ON_EAST,
  SIDE_STREETS,
  STONE_CHANGES,
} from '../data/avenue.js';
import { LIBRARY_BAYS, LIBRARY_DRIVE, ROUND_ROADS, roadSheet } from '../outskirts.js';
import { stretchesAlike } from 'roamwright/geometry/ground/kerb-side.js';
import { GATE_GROUND } from '../data/gates.js';
import { DRIVE_STUFF, GATE_CROSSING, stuffByGate } from '../data/side-drives.js';
import { LIBRARY_BED, LIBRARY_PASSAGE } from './library-bed.js';
import { signalCrossings, splitterKerbs } from './junctions.js';
import { EAST_MEDIAN, medianBed } from './median.js';

const onEast = leg => leg === 'south' || leg === 'north',
  GATE_LEGS = ['entry', 'circle', 'exit'],
  // the circle inside the eastern gate and what leads to it, of one pale asphalt with the way in (road/28, 30, 64)
  isInGate = ({ leg, arm, name }) => (leg ? GATE_LEGS.includes(leg) : !arm && name === '1600. Cadde');

const HILL = { surface: 'flags', colour: 0xf7f6ef, wear: 0.54, seed: 6 },
  LIP = { side: 'right', width: 0.12, rise: 0.09, colour: 0xbebcb5, nose: 0.018, wear: 0.48 },
  WALL = { ...LIP, width: 0.24, rise: 0.22, colour: 0xf4f3ed, nose: 0.035 },
  STONE = { kerbColour: 0xc6c3bb, kerbNose: 0.025, edge: LIP },
  ASPHALT = { colour: 0xc3c1bc, wear: 0.47 },
  EAST_ROAD = { colour: 0x8c8983, wear: 0.49 }, // two fifths of the white line beside it, in the sun (road/35) as in the shade (20, 24, 31)
  LIBRARY_PATH = { ...WALK, colour: 0x69635c },
  SLABS = { surface: 'flags', colour: 0xb5b3b2, wear: 0.45, seed: 1 },
  EAST_FLAGS = { ...SLABS, colour: 0x787673 },
  GUIDE = { surface: 'tactile', colour: 0xd2c8bb, wear: 0.56, seed: 6 },
  PAINT = { colour: 0xe0b857, width: 0.15, wear: 0.13 },
  WHITE = { colour: 0xf5f4f1, width: 0.12, wear: 0.16 },
  BARS = { long: 3, wide: 0.46, gap: 0.41 },
  CROSSING = { colour: 0xfffefc, wear: 0.13 };

// Carry the paving through the map join at Engineering. Change stone on a straight below the gate, where both halves share a normal.
function stretches(roads) {
  return roads.flatMap(road => {
    const { leg, line } = road;
    if (!LIBRARY_DRIVE[leg]) return [road];
    const back = leg === 'back',
      cut = line.findIndex(([x]) => (back ? x < STONE_CHANGES : x >= STONE_CHANGES)),
      joint = line[cut].map((v, i) => (line[cut - 1][i] + v) / 2),
      before = [...line.slice(0, cut), joint],
      after = [joint, ...line.slice(cut)],
      campus = LIBRARY_DRIVE[leg];
    return [
      { ...road, line: back ? before : after },
      { ...road, hill: true, line: back ? [...after, ...campus.slice(1)] : [...campus.slice(0, -1), ...before] },
    ];
  });
}

// Resurfaced aprons reach under the kerb round the turning circle and the mouths of the two car park drives.
const APRONS = [
  [[-32,-435],[-8,-443],[9,-433],[2,-420],[16,-406],[10,-397],[-4,-388],[-27,-395]],
  [[-18,-269],[-10,-269],[-11,-379],[-1,-379],[3,-269],[5,-269],[5,-250],[-18,-250]],
  [[-19,-208],[5,-208],[5,-191],[-19,-191]],
  [[-8,-197],[2,-197],[5,-132],[-8,-132]],
]; // prettier-ignore
// The overhead views show the uphill crossing above the island, then the pair by the bus shelters and the crossing beside the library.
const ENGINEERING = [-17.2, -416.8],
  SPLITTER = [-4, -405],
  AT_KERB = 1; // metres past the edge of a carriageway its kerb may lie, round the corners

/**
 * @param {number[][]} line A closed kerb of the road sheet, in metres.
 * @returns {boolean} Whether it carries one of the two continuous yellow rings above the library.
 */
export const hasPaintedRing = line => polygonArea(line) < 0 && [ENGINEERING, SPLITTER].some(point => insidePolygon(line, ...point));

// the pieces of the avenue by where they lie, for some ten thousand points of kerbs ask: `r` as far as each reaches past its middle
const pieces = new PointBuckets(
  ROUND_ROADS.filter(({ isAvenue }) => isAvenue).flatMap(({ line, width }) =>
    line.slice(1).map((to, i) => {
      const from = line[i],
        away = width / 2 + AT_KERB;
      return {
        ...{ from, to, away, x: (from[0] + to[0]) / 2, z: (from[1] + to[1]) / 2 },
        r: Math.hypot(to[0] - from[0], to[1] - from[1]) / 2 + away,
      };
    }),
  ),
  16,
  ({ r }) => r,
);

/**
 * @param {number[][]} line A closed kerb of the road sheet, in metres.
 * @returns {boolean} Whether it goes round a reservation or an island of the avenue, whose ground is told here and is grass where nothing is.
 */
export function isReservation(line) {
  if (polygonArea(line) >= 0) return false;
  const isAtKerb = ([x, z]) => pieces.some(x, z, 0, ({ from, to, away }) => segmentDistance(x, z, from, to) < away, true);
  return line.filter(isAtKerb).length > line.length / 2; // (the rest is where another road comes in, or its nose)
}

/**
 * @param {number[][]} line The carriageway going towards the campus.
 * @returns {object} The crest on the lane line and its right-hand normal.
 */
export const gateHump = line => nearestOnLine(line, ...HUMP_AT);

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
 * @param {object} road One carriageway.
 * @param {string} road.leg Its direction along the avenue.
 * @param {number[][]} road.line Centre line in metres.
 * @param {string} [road.arm] Which approach to the lights.
 * @param {boolean} [road.hill=false] Use the crossings from the library up the hill to the gate.
 * @returns {object[]} Places of the zebra crossings, with the stop bar and any speed hump in metres along the road from the crossing.
 */
export function avenueCrossings({ leg, arm, line, hill }) {
  if (arm === 'lights in' || arm === 'lights out') return [{ ...nearestOnLine(line, 670.5, -1579), stop: -2.5, hump: 0 }];
  if (hill) return (leg === 'out' ? BARS_UPHILL : BARS_DOWNHILL).map(([x, z]) => ({ ...nearestOnLine(line, x, z), stop: -2.5, hump: 0 }));
  const gate = AT_GATE[leg],
    stations = gate ?? (onEast(leg) ? ON_EAST : []);
  return stations.map(([x, z]) => ({
    ...nearestOnLine(line, x, z),
    stop: gate ? -2.15 : -2.5,
    hump: gate ? -2.75 : 0,
  }));
}

function crossingPaint(road, rise, crossings, under) {
  const width = road.width - 0.72;
  return roadMarks(
    crossings.flatMap(place => [
      ...(place.bare ? [] : [{ line: acrossRoad(place, width), rise, bars: BARS, under, ...CROSSING }]),
      ...(place.stop || place.bare ? [{ line: acrossRoad(place, width, place.stop), rise, width: 0.38, under, ...CROSSING }] : []),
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

// The piece between the gate's two mouths, which has no leg of its own.
const joinsSouth = ({ leg, line }) => !leg && line[0][0] > 1390 && line[0][1] > -31;
// What a stretch is laid with where it is not the avenue's own asphalt.
const stuffAt = road => (onEast(road.leg) ? EAST_ROAD : isInGate(road) || joinsSouth(road) ? DRIVE_STUFF.gate : null);
// The boulevard is as pale as its gate from the stop line on, by the newest picture from above (road/64), and grey farther north (road/20 to 26).
const piecesOf = road =>
  onEast(road.leg)
    ? stretchesAlike(road.line, (_, z) => stuffByGate(z) ?? EAST_ROAD)
    : [{ line: road.line, kind: road.hill ? ASPHALT : stuffAt(road) }];

/**
 * At the bends where a new street name starts, the outside kerb sweeps round the two square ends.
 * @param {object[]} roads The roads on the map, as laid.
 * @param {object} asphalt The same pavement and kerb as those of the road.
 * @returns {object[]} The asphalt finishes inside the common kerb, including the paved turns.
 */
function avenueSurface(roads, asphalt) {
  const corners = roads.flatMap(({ leg, line, width, hill }) => {
    if (hill) return [];
    const turns = ['out', 'north', 'south', 'exit'].includes(leg) ? [line.at(-1)] : [];
    return turns.map(([x, z]) => ({ ...asphalt, points: roundOutline(x, z, width / 2) }));
  });
  return [
    ...corners,
    { ...asphalt, ...DRIVE_STUFF.gate, points: GATE_CROSSING },
    ...APRONS.map(points => ({ ...asphalt, ...ASPHALT, points })),
    // The sheet trims the extra bitumen to the rounded kerbs, including where they leave the straight at an island nose. The boulevard lies over the mouths of its gate.
    ...[...roads.filter(isInGate), ...roads.filter(road => !isInGate(road))].flatMap(road =>
      piecesOf(road).map(({ line, kind }) => ({ ...asphalt, ...kind, line, width: road.hill ? road.width + 0.8 : road.width })),
    ),
  ];
}

// Parallel parking takes the place of the east walk. Follow the outer kerb to the drive behind each row.
const besideBays = z => LIBRARY_BAYS.some(({ kerb }) => z < kerb[0][1] && z > kerb.at(-1)[1]);
const SOUTH_WALK = -126,
  NORTH_WALK = -386;

function parkingWalks() {
  // The two drives interrupt the yellow stripe. The returns use the kerb as laid, including the bends where the parking narrows.
  const east = roadSheet().kerbs.find(line => line.some(([x, z]) => x > 0 && x < 2 && z < -280 && z > -320)),
    turn = (south, north) => east.filter(([x, z]) => x > -6 && x < 5 && z <= south && z >= north),
    lines = [[[-1.65, SOUTH_WALK], ...turn(-130, -197)], turn(-202, -256), [...turn(-262, -384), [-5.08, NORTH_WALK]]];
  return roadMarks(
    lines.flatMap(line => [
      { line, at: [0.9], width: 2.35, ...WALK },
      { line, at: [0.28], ...PAINT, width: 0.14 },
    ]),
  ).map(row => ({ ...row, ...STONE, edge: false, group: 'paving', follows: true }));
}

// The white wall above the wooded slope stops short of the zebra and starts again beyond the bus stop.
function hillWalk(line, kerb, west, inMiddle) {
  const offset = kerb + 1,
    strip = { line, at: [offset], width: 2 + 2 * LIP.width, ...HILL },
    edgeAt = z => (z < -340 || z > -155 ? LIP : z < -239 || z > -216 ? WALL : null);
  return (west ? [LIP, WALL, null] : [LIP]).flatMap(edge => {
    const gaps = roadGaps(line, offset, (x, z) => inMiddle(x, z) || (west ? edgeAt(z) !== edge : z < SOUTH_WALK && z > NORTH_WALK));
    return roadMarks([{ ...strip, gaps }]).map(row => ({ ...row, ...STONE, edge, group: 'paving', follows: true }));
  });
}

/**
 * @param {object[]} roads The roads on the map, as laid.
 * @param {number} rise The road height relative to the walk, metres.
 * @returns {object[]} The paving outside the two campuses.
 */
function avenueWalks(roads, rise) {
  // no walk goes on over the open middle of a junction
  const inMiddle = (x, z) => MIDDLES.some(({ line: [[u, v]], width }) => Math.hypot(x - u, z - v) < width / 2 + 2);
  const halves = ['south', 'north'].map(leg => avenueCrossings(roads.find(road => road.leg === leg))),
    refuges = halves[0].map(({ x, z }, i) => ({
      ...EAST_FLAGS,
      group: 'paving',
      width: 3.4,
      line: [
        [x, z],
        [halves[1][i].x, halves[1][i].z],
      ],
    }));
  const walks = roads.flatMap(road => {
    const { leg, arm, name, isOneWay, line, width } = road;
    if ((!leg && !arm && !name) || leg === 'circle') return [];
    if (road.hill) return hillWalk(line, width / 2, leg === 'back', inMiddle);
    // East of the lights one row of flags lies between the kerb and the ribs, two beyond them.
    const east = onEast(leg),
      kerb = width / 2,
      rows = east
        ? [
            // The flag bond starts at the strip centre. The road cuts off the inward half of the first pair.
            { line, at: [kerb, kerb + 1.2], width: 0.9, ...EAST_FLAGS },
            { line, at: [kerb + 0.6], width: 0.3, ...GUIDE, colour: 0xc9ab64 },
            { line, at: [kerb + 1.7], width: 0.1, surface: 'granite', colour: 0xa8a5a3, wear: 0.5 },
          ]
        : [{ line, at: isOneWay ? [kerb + 1] : [kerb + 1, -kerb - 1], width: 2.08, ...WALK }],
      gaps = roadGaps(line, kerb + 1, inMiddle);
    return roadMarks(rows.map(row => ({ ...row, gaps }))).map(row => ({ ...row, group: 'paving', follows: true }));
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
  const hill = leg => roads.find(road => road.leg === leg && road.hill).line;
  const median = {
    points: [...hill('out'), ...hill('back')],
    surface: 'setts',
    group: 'paving',
    colour: 0xe7d9c4,
    wear: 0.53,
    seed: 7,
    kerbColour: 0xc4ab98,
    kerbNose: 0.028,
  };
  const circle = {
    surface: 'grass',
    group: 'paving',
    colour: 0x899051,
    wear: 0.53,
    seed: 4,
    ...STONE,
    points: roundOutline(...ENGINEERING, 3.5),
  };
  const splitter = { ...median, points: roundOutline(...SPLITTER, 3.2) };
  // The return across the library bays turns away from the kerb. The dark walk across the wider island joins two zebras at an angle.
  const landings = [
    { from: [-15.6, -231], to: [-18, -231.02], paving: HILL },
    { from: [-0.8, -231], to: [1.62, -230.95], paving: WALK },
    { from: [-10, -231], to: [-6.5, -231], run: 0, paving: median },
    { ...LIBRARY_PASSAGE, run: 0, paving: LIBRARY_PATH },
  ].flatMap(row => crossingApron({ ...row, rise }));
  return [
    median,
    medianBed,
    EAST_MEDIAN,
    LIBRARY_BED,
    ...GATE_GROUND.map(row => ({ group: 'paving', ...row })),
    ...walks,
    ...parkingWalks(),
    circle,
    splitter,
    ...refuges,
    ...islands,
    ...paths,
    ...landings,
  ];
}

// The legs with lines at their kerbs; those of the eastern gate have them round the islands of its circle (road/28, 30).
const PAINTED = new Set(['out', 'back', 'south', 'north', 'slip', ...GATE_LEGS]);

/**
 * @param {object[]} roads The roads on the map, as laid.
 * @param {{rise: number, colour: number}} asphalt Height offset in metres and sRGB colour of the road.
 * @param {object[]} sweeps The rounded corners, as `junctionAreas` gives them.
 * @param {(x:number,z:number)=>boolean} isOnRoad Whether a point is within the kerbs of any road or yard.
 * @returns {object[]} Lane markings, stop lines and crossings on the two divided roads and the arms of their junctions.
 */
function avenuePaint(roads, asphalt, sweeps, isOnRoad) {
  const { rise } = asphalt,
    under = roadBrightness(asphalt.colour),
    hillUnder = roadBrightness(ASPHALT.colour),
    splitters = splitterKerbs(),
    // A closed stripe replaces the straight sides and round ends. Only the edge lines break here, never the lane dashes.
    onSplitter = coveredBy(splitters.map(line => line.toReversed()));
  // No line runs over the mouth of another road, nor over the open middle of a junction.
  const drives = ROUND_ROADS.filter(({ isDrive, name }) => isDrive && !name),
    // the lanes' dashes run on past the drive of a house, whose cars wait (road/17, 21, 35)
    isAtDrive = (x, z) => drives.some(({ line, width }) => nearestOnLine(line, x, z).away < width / 2 + 7);
  const lines = roads.flatMap(road => {
    const { leg, arm, name, line, width, lanes = width > 6 ? 2 : 1 } = road;
    if (leg ? !PAINTED.has(leg) : !arm && !name) return [];
    const inset = width / 2 - (AT_GATE[leg] ? 0.34 : 0.24),
      crossings = [...avenueCrossings(road), ...(road.hill ? [] : signalCrossings(road))],
      sides = [1, -1].map(side => {
        const offset = side * (width / 2 + 0.15),
          breaks = roadGaps(line, offset, isOnRoad);
        return { side, breaks, edge: road.hill ? breaks : [...breaks, ...roadGaps(line, offset, onSplitter)] };
      }),
      dashBreaks = onEast(leg)
        ? [1, -1].map(side => roadGaps(line, side * (width / 2 + 0.15), (x, z) => isOnRoad(x, z) && !isAtDrive(x, z)))
        : sides.map(({ breaks }) => breaks),
      // The dashed line continues past parked cars but stops at the two drives into the grounds.
      outside = road.hill && leg === 'out' ? roadGaps(line, width / 2 + 0.15, (x, z) => !besideBays(z) && isOnRoad(x, z)) : dashBreaks[0],
      // At the booth the two lanes separate around the barrier cabinets.
      gaps = crossings.map(({ along, hump, stop }) => (hump ? [along - 7, along + 7] : [along + Math.min(stop, -1.75) - 0.25, along + 2])),
      stretch = { line, rise, under: road.hill ? hillUnder : stuffAt(road) ? roadBrightness(stuffAt(road).colour) : under },
      // The extra broken yellow line runs beside the office gate, and from the railing's southern half on past the drives to the hotel.
      // The ends of the bays between the views from the road are estimates.
      byGate = leg === 'south' ? roadGaps(line, 0, (_, z) => z < -1254 || (z > -1175 && z < -960) || z > -579) : null,
      stripes = roadMarks([
        ...(lanes > 1
          ? [
              {
                ...stretch,
                at: Array.from({ length: lanes - 1 }, (_, i) => width * ((i + 1) / lanes - 0.5)),
                gaps: [...outside, ...dashBreaks[1], ...gaps],
                dash: onEast(leg) ? [3, 9] : [3, 5],
                ...WHITE,
              },
            ]
          : []),
        ...(byGate ? [{ ...stretch, at: [inset - 1.24], gaps: [...byGate, ...outside, ...gaps], dash: [1.45, 2.2], ...PAINT }] : []),
        ...sides.map(({ side, edge }) => ({ ...stretch, gaps: edge, at: [side * inset], ...(road.hill && side > 0 ? WHITE : PAINT) })),
      ]);
    return [...stripes, ...crossingPaint(road, rise, crossings, stretch.under)].map(row => ({ ...row, group: 'road' }));
  });
  // The edge line goes round each corner with the kerb. Where the sheet closed over a corner there is no verge within, so no line either.
  const hasVerge = ({ kerb, x, z }) => {
    const [u, v] = kerb[kerb.length >> 1],
      share = 0.5 / Math.hypot(x - u, z - v),
      px = u + (x - u) * share,
      pz = v + (z - v) * share;
    return !isOnRoad(px, pz) && !onSplitter(px, pz);
  };
  const bends = roadMarks(
    sweeps.filter(hasVerge).map(({ kerb, x, z, radius }) => {
      const out = 1 + 0.24 / radius;
      return { line: kerb.map(([u, v]) => [x + (u - x) * out, z + (v - z) * out]), rise, under, ...PAINT };
    }),
  ).map(row => ({ ...row, group: 'road' }));
  const back = roads.find(road => road.leg === 'back');
  const sideBars = roadMarks(SIDE_STREETS.map(line => ({ line, bars: BARS, rise, under: hillUnder, ...CROSSING }))).map(row => ({
    ...row,
    group: 'road',
  }));
  // The painted ring follows the actual kerb, even where the island flattens towards the side street.
  const rings = (loops, offset, brightness) =>
    roadMarks(loops.map(kerb => ({ line: [...kerb, kerb[0]], at: [-offset], rise, under: brightness, ...PAINT }))).map(row => ({
      ...row,
      group: 'road',
    }));
  return [
    ...rings(splitters, 0.24, under),
    ...lines,
    ...bends,
    ...rings(roadSheet().kerbs.filter(hasPaintedRing), 0.34, hillUnder),
    ...sideBars,
    ...gateApproach(back, rise),
  ];
}

/**
 * Where one walks beside the avenue.
 * @returns {{ line: number[][], width: number }[]} The middles of its pavements, metres.
 */
export const avenuePavements = () =>
  avenueWalks(stretches(ROUND_ROADS.filter(road => road.isAvenue)), 0)
    .filter(({ line, width }) => line && width > 2 && width < 2.5)
    .map(({ line, width }) => ({ line, width }));

/**
 * @param {object[]} roads The joined avenue and its side streets.
 * @param {object} asphalt The road surface and height.
 * @param {object[]} sweeps Curves of the turning lanes.
 * @param {Function} isOnRoad Whether a point lies inside the kerbs.
 * @returns {{ walks: object[], pavement: object[] }} Walks go under the road sheet, finishes and paint above it, on both grids.
 */
export function avenueAreas(roads, asphalt, sweeps, isOnRoad) {
  const parts = stretches(roads);
  return {
    walks: avenueWalks(parts, asphalt.rise),
    pavement: [...avenueSurface(parts, asphalt), ...avenuePaint(parts, asphalt, sweeps, isOnRoad)],
  };
}
