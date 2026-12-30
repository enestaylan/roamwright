/**
 * The sports ground on the slope west and south of the dormitories' sports hall: the field with its running track and its stand, the pitches of artificial turf, the
 * basketball and tennis courts in their fences, and the white tent over two more. The outlines are the map's; how each looks is from pictures.
 * @module
 */
import { stepStand } from 'roamwright/geometry/towns/step-stand.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { ballCourt, buildLightMast } from 'roamwright/geometry/towns/ball-court.js';
import { buildMembraneHall } from 'roamwright/geometry/towns/membrane-hall.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { insetPolygon, polygonArea } from 'roamwright/math/plane/polygon.js';
import { PITCHES } from '../data/beyond.js';

const HERE = [-565, 440, -390, 725], // x0, z0, x1, z1
  LANE = 1.22,
  TRACK = 8 * LANE,
  RED = { surface: 'paint', colour: 0xa65340, wear: 0.4, seed: 2 },
  TURF = { surface: 'grass', colour: 0x567f38, wear: 0.12, seed: 4 },
  FIELD_Y = 19.6,
  WHITE = { colour: 0xe4e0d8, width: 0.09, wear: 0.35 };

/** @param {{ line: string }} row Of `PITCHES`. @returns {boolean} Whether this file builds it. */
export const isOfGround = ({ line }) => {
  const [x, z] = readMapLine(line)[0];
  return x > HERE[0] && x < HERE[2] && z > HERE[1] && z < HERE[3];
};

const rows = PITCHES.filter(isOfGround).map(({ game, line }) => ({ game, points: readMapLine(line) })),
  // a court from its four corners: its length along the longer of its sides
  measured = points => {
    const [a, b, c] = points,
      [ab, bc] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])],
      [from, to] = ab > bc ? [a, b] : [b, c];
    return {
      at: [(points[0][0] + points[2][0]) / 2, (points[0][1] + points[2][1]) / 2],
      turn: Math.atan2(-(to[1] - from[1]), to[0] - from[0]),
      ...{ long: Math.max(ab, bc), wide: Math.min(ab, bc) },
    };
  },
  isTent = ({ points }) => points[0][0] === -399.8,
  // how high each lies, by where its first corner is: the slope climbs to the east
  HIGH = [[-559.2, 21], [-509.4, 24.8], [-481.2, 28.6], [-456.1, 31.4], [-428, 29.2]], // prettier-ignore
  LOOKS = {
    soccer: { game: 'football', edge: 1.2, lights: 4, mast: { high: 10, heads: 3 }, fence: { high: 5, gates: [[3, 5.4]] } },
    basketball: { game: 'basketball', lights: 2, fence: { gates: [[2, 4]] } },
    tennis: { game: 'tennis', lights: 2, fence: { gates: [[2, 4]] } },
  };

const oval = rows.find(({ game }) => game === 'american_football').points,
  isRight = polygonArea(oval) > 0, // which way round the map has it
  drawnIn = by => insetPolygon(oval, isRight ? by : -by),
  COURTS_HERE = rows
    .filter(row => LOOKS[row.game] && !isTent(row))
    .map(({ game, points }) => ballCourt({ ...LOOKS[game], ...measured(points), y: HIGH.find(([x]) => x === points[0][0])[1] })),
  FIELD = ballCourt({ game: 'football', at: [-491.2, 535], turn: 1.4, y: FIELD_Y, long: 98, wide: 60, floor: { colour: 0x5c8440 } }),
  TENT = { ...measured(rows.find(isTent).points), y: 35.4 },
  // it looks west over the track; its foot is a wall's thickness from the last lane
  STAND = stepStand({ x: -440.4, z: 567, yaw: -Math.PI / 2, width: 46, deep: 12, high: 4.2, steps: 8, y: FIELD_Y, tread: { surface: 'concrete', colour: 0xb9b4a8, wear: 0.5 }, sides: 'wall', wall: { surface: 'concrete', colour: 0xb1aca0 } }); // prettier-ignore

// the tall masts about the field
const MASTS = [[-546, 482], [-532, 600], [-444, 470], [-444, 602]]; // prettier-ignore

/** The ground they want level: `{ points, y }`, as `LEVELS` has it. */
export const LEVEL_HERE = [
  { points: drawnIn(-1.5), y: FIELD_Y, blend: 14 },
  { points: STAND.outline, y: FIELD_Y },
  ...COURTS_HERE.map(({ level }) => level),
  { points: rows.find(isTent).points, y: TENT.y },
];

const field = createOutlineField(LEVEL_HERE.map(({ points }) => points));
/** @param {number} x @param {number} z @returns {boolean} Whether a place lies on one of them: nothing grows there. */
export const isPlayedOn = (x, z) => field(x, z) >= 0;

/** The ways over them, rows as `WAYS_HERE` has them: once round the track, and in from the two paths that come to it. */
export const WAYS_THERE = (() => {
  const ring = drawnIn(5).flatMap(([x, z], i, all) => {
      const [bx, bz] = all[(i + 1) % all.length],
        many = Math.ceil(Math.hypot(bx - x, bz - z) / 8);
      return Array.from({ length: many }, (_, k) => [x + ((bx - x) * k) / many, z + ((bz - z) * k) / many]);
    }),
    nearest = ([x, z]) => {
      const far = ring.map(([rx, rz]) => Math.hypot(rx - x, rz - z));
      return ring[far.indexOf(Math.min(...far))];
    },
    written = points => points.map(point => point.map(v => v.toFixed(1)).join(',')).join(' ');
  return [
    { width: 6, line: written([...ring, ring[0]]) },
    ...[
      [-446.6, 511],
      [-462, 472],
    ].map(from => ({ width: 2.4, line: written([from, nearest(from)]) })),
  ];
})();

/** Who sits on the stand, a few by two and three. @type {import('roamwright/motion/towns/place-spots.js').Stay[]} */
export const standStays = () =>
  STAND.seats({ taken: 0.05, seed: 5 }).map(({ x, y, z, yaw, perch, role }) => ({
    spots: [{ x, y, z, yaw, perch }],
    ...{ rest: role, at: { phone: 3, listen: 3, drink: 2, chat: 2, read: 1 }, minutes: [6, 25], busy: 3 },
  }));

/** Who is about there: rows as `PARTS` of `life/outdoors.js`. */
export const SPORTS_PART = {
  ...{ name: 'sports ground', within: [-540, 454, -411, 614], count: 26 },
  lawns: [{ count: 5, area: '-512,500 -476,494 -470,560 -500,570' }], // on the field
  rings: '-458,536 -524,540',
};

/** @returns {object[]} Their floors, lanes and lines, as areas of the ground. */
export const groundsHere = () => [
  { ...RED, points: oval, y: FIELD_Y, edge: { width: 0.12, colour: 0xc9c5ba } },
  { ...TURF, points: drawnIn(TRACK), y: FIELD_Y },
  ...roadMarks(
    [2, 4, 6, 8].map(lane => ({ ...WHITE, y: FIELD_Y, line: [...drawnIn(lane * LANE - 0.05), drawnIn(lane * LANE - 0.05)[0]] })),
  ),
  ...FIELD.areas.slice(1),
  ...STAND.areas,
  ...COURTS_HERE.flatMap(({ areas }) => areas),
];

/**
 * Builds what stands on them.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces
 * @param {(x: number, z: number) => number} groundAt
 * @returns {{ lamps: object[], solids: object[] }}
 */
export function buildSportsGround(faces, groundAt) {
  const built = [...COURTS_HERE, FIELD].map(court => court.build(faces)),
    masts = MASTS.map(([x, z]) =>
      buildLightMast(faces, { x, z, y: groundAt(x, z), looks: Math.atan2(-491 - x, 535 - z), high: 24, rows: 4, heads: 6 }),
    );
  STAND.build(faces, faces);
  const tent = buildMembraneHall(faces, {
    x: TENT.at[0],
    z: TENT.at[1],
    y: TENT.y,
    turn: TENT.turn + Math.PI / 2,
    wide: TENT.wide,
    long: TENT.long,
    high: 9.5,
    cloth: 0xe4daca,
  });
  return {
    lamps: [...built, ...masts].flatMap(({ lamps }) => lamps).map(lamp => ({ kind: 'lantern', ...lamp, ax: 1, az: 0 })),
    solids: [...[...built, ...masts, tent].flatMap(({ solids }) => solids), ...STAND.solids],
  };
}
