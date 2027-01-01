/**
 * Where people go and stay out of doors on the campus, for `createPlacePeople`: the ways of the map, the doors they lead to, and the benches, rims, steps and corners of the square where
 * somebody is always sitting, reading, eating or talking.
 * @module
 */
import { layFlight } from 'roamwright/geometry/ground/outdoor-flight.js';
import { PointBuckets } from 'roamwright/geometry/ground/point-buckets.js';
import { layRamp } from 'roamwright/geometry/ground/outdoor-ramp.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { solidsAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { wayGround } from 'roamwright/math/plane/polygon-cut.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { besideWays, counterBlocks, spaceStays } from 'roamwright/motion/towns/standing-room.js';
import { doorGroups } from 'roamwright/motion/towns/door-groups.js';
import { blocksOf, heightOnFloors } from 'roamwright/motion/towns/foot-blocks.js';
import { joinWays, ledToStreets, waysApart } from 'roamwright/motion/towns/foot-net.js';
import { placesApart } from 'roamwright/motion/towns/places-apart.js';
import { keptBefore } from 'roamwright/motion/towns/kept-free.js';
import { atChairs, placesOf } from 'roamwright/motion/towns/chair-parties.js';
import { roadsideWays } from 'roamwright/motion/towns/roadside-ways.js';
import { arcLine } from 'roamwright/geometry/towns/screen-walls.js';
import { onBench, onFlight, onRoundSteps, pictureOf, ringOf, rowAlong, strewn } from 'roamwright/motion/towns/place-spots.js';
import { doorSteps } from '../bodies.js';
import law, { around as garden } from '../buildings/b.js';
import { laidPlans } from '../buildings.js';
import { avenuePavements } from '../center/avenue.js';
import { guestsInCourt } from '../center/people.js';
import { ON_A_BENCH, BY_LIBRARY } from '../data/furniture.js';
import { guestsOutside } from '../coffee-house/people.js';
import { HOUSES } from '../data/houses.js';
import { DORMITORIES } from '../dorms/index.js';
import { DORM_PART, WAYS_HERE, tableStays } from '../dorms/life.js';
import { SPORTS_PART, standStays } from '../dorms/sports-ground.js';
import { GARDEN_STAIR, RESEARCH_PATHS, ROADS, STEPS, WATERS } from '../data/map.js';
import { RESEARCH } from '../data/research.js';
import { GREEN_LAWN, GREEN_LINES, PLACE_LAWNS, greenStays, terracePeople } from '../green/life.js';
import { EXTRA_POSTS, extraStays } from '../extras/index.js';
import { crossings, isSoil } from '../ground.js';
import { LEVELS } from '../levels.js';
import { libraryPlan } from '../library.js';
import { QUARTER, freeBenches, oldCouple, streetsOnFoot } from '../lojmans/people.js';
import { spots, views } from '../place.js';
import { kerbSides } from '../road-looks.js';
import { BOWL, BOWL_WALL } from '../square.js';
import { STOPS } from '../stops.js';
import { BENCHES, ROUNDED, benchesOn } from '../things.js';
import { STAFF_HOUSES, staffDoors, staffWays, yardBenches, yardStays } from '../staff-quarter.js';
import { TEACHERS } from 'roamwright/geometry/people/looks-staff.js';
import { areBirdsBy } from './birds.js';
import { entrances, gatheringDoors } from './entrances.js';
import { OUT, STAY } from './hours.js';
import { OUTDOOR_POSTS } from './staff.js';
import { TOUR_STOPS } from './tour-stops.js';
import { researchVisitors } from './research.js';
import { waitForBus } from './shuttle.js';
import { WALKS } from '../walks.js';

/** What hands are at on a bench or a rim, and on the steps. */
const ON_STEPS = { chat: 5, phone: 2, drink: 2.5, eat: 1.5, read: 1.5, write: 0.5 };

const library = placesOf(libraryPlan);
// Cross the apron along the ramp and turn on its landing. A diagonal to the door meets the retaining wall.
const LIBRARY_WALK = [
  [0, 8],
  [2.3, 10.8],
  [2.3, 24.8],
  [11.65, 24.8],
  [11.65, 22.93],
].map(([u, v]) => library(u, v));
// Over the paving, where the map has no line: across the square and the terrace, and along the main road to the bus stop.
const OVER_PAVING = [
  { width: 1.8, line: '-69.74,21.98 -65.5,17.34 -63.7,15.82 -61.6,14.86 -59.5,14.6 -49.6,14.6' },
  { width: 5, line: '-49.6,20.6 -38,20.4 -22,21.2 -10,20.6' },
  { width: 3, line: '-49.6,14.6 -38,20.4 -28.6,22.4' },
  { width: 3, line: '-10,20.6 -22,21.2 -28.6,22.4' },
  {
    width: 3,
    line: `-26.6,-52 -34,-58.6 -45,-54 ${[...STOPS[0].walk]
      .reverse()
      .map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`)
      .join(' ')} -100.6,-37.2`,
  },
  // in ones and twos over the middle of the square, each their own way
  { width: 3, line: '-49.6,14.6 -47.8,11.5 -38,12.4 -30,12 -21,18 -10,20.6' },
  { width: 3, line: '-49.6,20.6 -44,17 -38,12.4 -34,6' },
  { width: 2.5, line: '-38,20.4 -30,12 -26,5' },
  { width: 3, line: '46.3,16.4 58.5,16.5 82.3,16.7 104,18' }, // the car park by L
  { width: 3, line: '-4.5,68.7 0.1,69 28,71.7 38.3,79.5 52.8,98.5 90.7,102.1' }, // the lane by G
  // The two planted strips separate the walks. The eastern one ends at the square instead of cutting west through both.
  { width: 3, line: '0.3,-62 0.6,-54.5' },
  // V opens onto the raised pavement. Go out to the street round the bed, never down the retaining wall to the red path (south-middle/50).
  { width: 2, line: '104,197.4 108.6,198.1 109.4,205 109.4,208.6 108.4,214.9 106.1,218.6 101.3,218.9 92,218.7' },
  ...GREEN_LINES,
  // over the lawn of the Mayfest, from the road to its far side
  { width: 4, line: '201,142.8 212,134 230,122 252,112 276,102 298,96' },
  { width: 3, line: '252,112 256,126 258,138.4' },
  { width: 3, line: '230,122 214,108 196,98 184,92' },
];

/** What only a few wear on the whole campus, who are told one by one, and on its outer ways alone (`wears`): nobody has it by chance. */
export const HEADSCARVES = ['headscarf', 'headscarf and trousers'];

const LED = 20; // metres from a door to a way that leads to it, at the most
const NORTH = QUARTER.within[3]; // z where the north of the staff's quarter begins
/** The parts of the campus, each with people of its own: the ground they keep to, `[x0, z0, x1, z1]`, how many there are at the busiest hour, and what is theirs alone. */
const PARTS = [
  {
    ...{ name: 'square', within: [-118, -134, 116, 200], count: 190 },
    crowded: '-45.1,23.55 -37.2,24.2 -36.2,18.6 -30,6.4 -14.4,18.6 -49,35.2 -14.4,12.4 -35.4,11 -12.4,34 -49.6,41 -48.4,17.6 -49,47',
    lawns: [
      { count: 6, area: '-61,23 -56.5,19 -57,44 -61.5,44 -62,30' },
      { count: 10, area: '-1,29 24,29 24,34 14,38 12,62 -1,62' },
      GREEN_LAWN,
      { count: 7, area: '40,-58 97,-57 97,-46 41,-44' },
      { count: 9, area: '4,128 19,130 19,196 4,196' },
    ],
    rings: '-12.4,24.6 -12.4,47 -8.4,20.4 -36.4,16.2 -47.6,24.2 -47,59.4 -21.6,60.4 -31,-49 2.6,-57 6.6,-64.6 -30.8,99.6 -46,104 12.6,116.4 -6.4,120 -52,28.6 -11.6,41',
    wears: TEACHERS, // one of them among students, on the grass, on the steps or on the way
  },
  {
    ...{ name: 'library green', within: [-2, -234, 118, -100], count: 30 }, // few ways and two doors: between the library, the rectorate and the refectory
    lawns: [
      ...PLACE_LAWNS,
      { count: 6, area: '30,-172 60,-185 78,-190 66,-170 45,-172' },
    ],
    rings: '92.6,-116.6 79,-139 69,-164 84,-188 103,-140 101,-187 90,-159 60,-178',
  },
  {
    ...{ name: 'arts', within: [-118, 186, 116, 348], count: 64 },
    lawns: [{ count: 4, area: '4,190 19,190 19,232 4,232' }],
    rings: '-40,300 -36,306 -33.6,280 -8,281 14,280.6 26,298 -24,200.4 -29,240 47.6,322 14,331',
  },
  {
    ...{ name: 'mayfest', within: [178, 74, 312, 148], count: 54 },
    lawns: [{ count: 56, area: '194,100 212,92 250,88 290,86 300,100 276,118 250,130 224,138 204,130' }],
    rings: '208,130 244,121 270,99 222,104 200,106 214,98 216,120 231,95 236,110 228,130 247,96 256,106 262,116 280,92 288,99 278,110 240,132',
    wears: [...HEADSCARVES, ...HEADSCARVES],
  },
  {
    ...{ name: 'studios', within: [62, 205, 118, 340], count: 12, lawns: [], rings: '96,300 88,270' }, // the ways behind the houses of art
    wears: HEADSCARVES,
  },
  // the south of the staff's quarter and the market: some on their way, somebody on a bench, children in the yard with whoever minds them; its north is `QUARTER`'s
  {
    ...{ name: 'by the market', within: [22, NORTH, 262, -330], count: 32, who: QUARTER.who },
    ...{ rings: `${yardStays.rings} ${yardStays.play}`, doors: staffDoors.filter(({ z }) => z > NORTH) },
  },
  { ...QUARTER, doors: [...QUARTER.doors, ...staffDoors.filter(({ z }) => z <= NORTH)] },
  // Append new districts here. Each part's index seeds its walks.
  DORM_PART,
  SPORTS_PART,
]; // prettier-ignore

/** Where friends take pictures of one another: who holds the telephone, `x,z`, and what is behind the others, `x,z`. */
const PICTURES = [
  '-45.7,26.3 -30.3,28.3', // the statue, over the square
  '-24.4,42.6 -30.3,28.3', // and across the pool
  '53.3,-96.9 46.9,-103.3', // the library
  '-28.5,140.5 -38,135', // the fountain of the faculties of science
];

const areaOf = line => readMapLine(line),
  boxOf = points => [0, 1].map(axis => points.map(point => point[axis])).flatMap(values => [Math.min(...values), Math.max(...values)]),
  isInside = ({ points, box: [x0, x1, z0, z1] }, x, z) => x > x0 && x < x1 && z > z0 && z < z1 && insidePolygon(points, x, z),
  // The recessed entrances and the arcade follow the cut in the ground, beyond the map's outline.
  walls = [
    ...[...HOUSES, ...STAFF_HOUSES].filter(house => !DORMITORIES.some(plan => plan.name === house.name)).map(({ line }) => areaOf(line)),
    ...DORMITORIES.map(plan => groundUnder(plan).points),
  ],
  waters = [WATERS.square, WATERS.bubble, WATERS.channel].map(areaOf),
  barred = [...walls, ...waters].map(points => ({ points, box: boxOf(points) })),
  isIn = ([x0, z0, x1, z1], x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1,
  lanes = [...WALKS, ...STEPS, ...ROADS].map(({ line, width }) => ({ line: readMapLine(line), half: width / 2 })),
  roads = ROADS.map(({ line, width }) => ({ line: readMapLine(line), half: width / 2 })),
  ways = joinWays([
    ...ledToStreets(
      [...WALKS, ...STEPS, ...OVER_PAVING, ...WAYS_HERE]
        .filter(path => path !== GARDEN_STAIR && !RESEARCH_PATHS.includes(path))
        .map(({ line, width }) => ({ line: readMapLine(line), width })),
      streetsOnFoot,
      5.2, // a verge lies between some of them and the paths from the doors
    ),
    ...staffWays,
    ...streetsOnFoot,
    { line: LIBRARY_WALK, width: 1.6 },
  ]);

// The pieces of the ways that lie within a part.
const waysWithin = (within, all = ways) =>
  all.flatMap(({ line, ...way }) => {
    const pieces = [[]];
    for (const point of line)
      if (isIn(within, ...point)) pieces.at(-1).push(point);
      else pieces.push([]);
    return pieces.filter(({ length }) => length > 1).map(piece => ({ ...way, line: piece }));
  });

// Where a way ends at no house, one comes from beyond and goes on out of sight; on a road nobody stands and waits to be gone.
function openEnds(lines, doors = [], spare = 1) {
  const met = ([x, z]) => lines.reduce((sum, { line }) => sum + line.filter(([px, pz]) => Math.hypot(px - x, pz - z) < 1).length, 0);
  return lines
    .flatMap(({ line }) => [line[0], line.at(-1)])
    .filter(
      point =>
        met(point) === 1 &&
        !walls.some(points => nearOutline(points, point)) &&
        !roads.some(road => toLine(road.line, ...point) < road.half + spare),
    )
    .filter(([x, z]) => !doors.some(door => Math.hypot(door.x - x, door.z - z) < 1))
    .map(([x, z]) => ({ x, z, busy: 0.6 }));
}
const nearOutline = (points, [x, z]) =>
  points.some(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length],
      [dx, dz] = [bx - ax, bz - az],
      share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * share, z - az - dz * share) < 4;
  });

/** Daylight hours when the lawns and benches are in use. */
export const SITS_OUT = [[8.5, 0], [10, 0.6], [12, 1], [17.5, 1], [19.6, 0.4], [20.6, 0]]; // prettier-ignore
// Leave the centre of each table to the pole, and the aisle between them to people coming up from the square.
const put = placesOf(law),
  TABLES = garden.parasols.flatMap(row =>
    row.places.map(([u, v]) => {
      const [x, z] = put(u, v);
      return { x, z, r: 0.54 };
    }),
  ),
  UNDER_PARASOLS = atChairs(
    garden.things.filter(row => row.thing === 'shellChair'),
    {
      plan: law,
      table: 0.74,
      stay: { at: ON_A_BENCH, hours: SITS_OUT, busy: 8, minutes: [6, 26] },
    },
  );
// The parties around a person in a named place need the same room from a passing tour as from other walkers.
const company = Object.values(spots).map(({ x, z, free }) => ({ x, z, r: free + 0.3 }));

const HEART = [-56, 8, -4, 68], // the square about the pool, where nobody finds a bench free by day
  staysOn = (benches, within, groundAt, name) =>
    benches
      .filter(({ x, z, area }) => (area ? area === name : isIn(within, x, z)))
      .map(({ x, z, looks, area }) => ({
        ...onBench({
          x,
          z,
          y: groundAt(x, z),
          yaw: looks,
          at: area === 'library green' ? BY_LIBRARY.at : ON_A_BENCH,
          count: area === 'library green' ? BY_LIBRARY.count : 2,
          minutes: [5, 24],
        }),
        busy: area === 'library green' ? BY_LIBRARY.busy : isIn(HEART, x, z) ? 6 : 2,
      }));

// On the rim of the main pool, all round but for the arc at the terrace, and on the bowl of the science fountain.
const RIM = { y: 0.42 - 0.45, rest: 'sit', back: 0.36, at: ON_A_BENCH, minutes: [4, 18], busy: 7 }, // as high as its stone, less what the seat of whoever sits is over the ground
  SAT_ON = [10, 11, 15, 16]; // the sides of the pool by the numbers of the corners they begin at
function rimStays() {
  const pool = readMapLine(WATERS.square);
  return SAT_ON.flatMap(i => rowAlong({ ...RIM, line: [pool[i + 1], pool[i]], between: 1.5, seed: i }));
}
const bowlStays = () => {
  const { y } = LEVELS.find(({ name }) => name === 'science');
  const top = y + BOWL.rows * BOWL.high, // what the feet of whoever sits on the wall round it stand on
    wall = arcLine([BOWL.x, BOWL.z], BOWL_WALL.inner, 0.45 * Math.PI, 1.01 * Math.PI, 0.6);
  return [
    ...onRoundSteps({ ...BOWL, y, rows: [2, 3, 5, 6, 8], from: 0.2, to: 1.1, at: ON_STEPS, minutes: [8, 25], between: 4.5, busy: 4 }),
    ...rowAlong({
      line: wall,
      y: top + BOWL_WALL.high - 0.45,
      rest: 'sit',
      back: 0.14,
      at: ON_A_BENCH,
      minutes: [6, 20],
      between: 5,
      busy: 4,
      seed: 7,
    }),
  ];
};
const BROAD = 4.5; // metres from which a flight has room for whoever sits on it
const flightStays = (within, flights) =>
  flights.flatMap((flight, i) => {
    const { from, to, steps, width, y0, y1, isRamp } = flight,
      isBroad = !isRamp && steps >= 5 && width >= BROAD && y0 !== undefined && y1 !== undefined;
    if (!isBroad || !isIn(within, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2)) return [];
    return onFlight({ ...flight, count: width > 6 ? 6 : 3, seed: i, at: ON_STEPS, minutes: [3, 14], busy: 2 });
  });
const pictureStays = within =>
  PICTURES.map(readMapLine)
    .filter(([from]) => isIn(within, ...from))
    .map(([[x, z], [toX, toZ]]) => pictureOf({ x, z, yaw: Math.atan2(toX - x, toZ - z), busy: 8 }));
const ringStays = rings =>
  readMapLine(rings).map(([x, z], i) =>
    ringOf({ x, z, count: 2 + (i % 2), wide: 0.55, turn: i * 1.9, rest: 'talk', informal: 'after', minutes: [2, 8] }),
  );

// Over the lawns, clear of the trees, the paths, the walls and the steep: in rings, on their backs with a book, asleep.
const STEEP = 0.16, // metres in a metre
  FLAT = 0.9; // metres about whoever lies there that it is measured over
// Nobody stays before a view one is led to, however long one looks: whoever goes by may cross it, a seat or a group would stand in it for good.
const beforeViews = views.map(view => keptBefore(view, { ...view.free, seconds: Infinity })).filter(Boolean),
  isInView = (x, z) => beforeViews.some(view => view.holds(x, z)),
  outOfViews = stays => stays.filter(({ spots: taken }) => !taken.some(({ x, z }) => isInView(x, z)));
// Nor does anybody where a tree, a hedge or a lamp stands: each has room for half a body about it.
const clearOf = (stands, stays) =>
  outOfViews(stays).filter(
    ({ spots: taken }) =>
      !taken.some(spot => stands.some(spot.x, spot.z, 0, ({ x, z, r }) => Math.hypot(x - spot.x, z - spot.z) < r - 0.25, true)),
  );
const toLine = (line, x, z) =>
  line.slice(1).reduce((least, [bx, bz], i) => {
    const [ax, az] = line[i],
      [dx, dz] = [bx - ax, bz - az],
      share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.min(least, Math.hypot(x - ax - dx * share, z - az - dz * share));
  }, Infinity);
const isAbout = ([x0, x1, z0, z1], x, z) => x > x0 - 3 && x < x1 + 3 && z > z0 - 3 && z < z1 + 3;
function lawnStays(lawns, standing, groundAt) {
  return lawns.flatMap(({ area, count }, i) => {
    const points = readMapLine(area),
      [x0, x1, z0, z1] = boxOf(points),
      near = standing.filter(({ x, z }) => isAbout([x0, x1, z0, z1], x, z)),
      by = lanes.filter(({ line }) => line.some(([x, z], n) => n && x > x0 - 60 && x < x1 + 60 && z > z0 - 60 && z < z1 + 60));
    const isFree = (x, z) => {
      if (areBirdsBy(x, z, 1.2)) return false;
      if (near.some(one => Math.hypot(one.x - x, one.z - z) < one.r + 1.4)) return false;
      if (barred.some(area_ => isInside(area_, x, z) || (x > area_.box[0] - 2 && x < area_.box[1] + 2 && z > area_.box[2] - 2 && z < area_.box[3] + 2 && toLine([...area_.points, area_.points[0]], x, z) < 1.8))) return false;
      if (by.some(({ line, half }) => toLine(line, x, z) < half + 1.7)) return false;
      const heights = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => groundAt(x + dx * FLAT, z + dz * FLAT));
      return Math.max(...heights) - Math.min(...heights) < STEEP * 2 * FLAT;
    };
    return strewn({ area: points, count, apart: 4.2, isFree, minutes: [6, 25], busy: 3, hours: SITS_OUT, seed: 60 + i });
  });
} // prettier-ignore

// What stands before the houses that one goes round, metres broad and deep, and how far before its place its middle is.
const STANDING_THINGS = {
  // tables and seats
  ...{ roundTable: [0.9, 0.9], footTable: [1.2, 0.8], slatTable: [0.9, 0.75], chair: [0.5, 0.5], shellChair: [0.5, 0.5], paddedChair: [0.55, 0.55], wovenChair: [0.56, 0.54] },
  ...{ bench: [1.8, 0.6], stoneBench: [7, 0.6], slattedBench: [1.8, 0.7], table: [1.06, 1.06], drumSeat: [0.4, 0.4] },
  // plants
  ...{ trough: [6.8, 0.95], pottedPlant: [0.55, 0.55], planter: [1.2, 0.6], plantBowl: [0.9, 0.9], leafTree: [0.8, 0.8] },
  clippedBush: ({ wide = 0.6, deep = wide }) => [wide, deep],
  plantTub: ({ box: { wide = 0.7, deep = wide } = {} }) => [wide, deep],
  // bins, boards and posts
  ...{ sortingBins: [1.6, 0.5], wheeledBin: [0.5, 0.62], roundBin: [0.55, 0.55], wasteBin: [0.3, 0.3] },
  ...{ standingBoard: [0.9, 0.5], wetFloorSign: [0.3, 0.3], bendingPost: [0.2, 0.2], flagpole: [0.3, 0.3] },
  ...{ noticeBoard: [1.2, 0.2], wayBoard: [1.7, 0.2], pathLamp: [0.3, 0.3], forkedLamp: [0.4, 0.4], patioHeater: [0.6, 0.6], column: [0.7, 0.7], spiralFireStair: [1.9, 1.9], parcelLockers: [5.2, 0.6] },
  glazedLeanTo: ({ wide, deep }) => [wide, deep, deep / 2],
  // what a shop sets out
  ...{ bookDisplay: [1, 0.6], displayShelves: [1.1, 0.34, 0.15], coolChest: [1.32, 1.22], palletPile: [1.2, 0.8], trolleyRow: [0.6, 2.9, 1.42], crate: [0.6, 0.4] },
}; // prettier-ignore
const SHELTER_BENCH = readMapLine('-63,-44.8 -63.6,-44.7 -55.6,-47.3').map(([x, z]) => ({ x, z, r: 0.6 }));
// The posts and rails about the houses, and the rails of the steps.
const aroundHouses = laidPlans.flatMap(plan => (plan.around ? solidsAround(plan, plan.around, STANDING_THINGS) : []));
const barriers = (flights, groundAt) =>
  blocksOf(
    [
      ...aroundHouses,
      ...BENCHES.map(({ x, z, looks }) => ({ x, z, hx: 0.95, hz: 0.3, rot: looks })),
      ...flights.filter(({ rail, isRamp, y0, y1 }) => rail && !isRamp && y0 !== undefined && y1 !== undefined).flatMap(flight => layFlight(flight).solids),
    ],
    { heightAt: groundAt },
  ); // prettier-ignore

// On the pavements of the roads all round, wherever these lead: one or two, now and then three, never a crowd.
const ROUND = [-420, -470, 330, 440], // where they are walked, beyond the parts told above
  EACH = 48, // metres of pavement for each who walks there
  SHORT = 130; // metres of ways under which nobody walks a piece no other is joined to
const besideRoads = groundAt =>
  waysApart(
    roadsideWays({
      ...{ sides: waysWithin(ROUND, kerbSides().sides), pavements: waysWithin(ROUND, avenuePavements()) },
      ...{ crossings: crossings(), paths: ways, heightAt: groundAt },
    }),
  )
    .filter(({ long }) => long > SHORT)
    .map(({ ways: own, long }, i) => ({
      ...{ ways: own, doors: openEnds(own, [], 0.3), stays: [], heightAt: groundAt, count: Math.round(long / EACH), seed: 80 + i },
      day: { out: OUT, stay: 0 },
    }))
    .filter(({ doors }) => doors.length > 1);

/**
 * A piece of the campus as whoever goes about on it by a mover of their own takes it (`createGuidedGroup`): `ways`, `heightAt`, `blocks`, those who sit on the steps or stand about there among them, and `isFree`.
 *
 * @param {number[]} within `[x0, z0, x1, z1]`.
 * @param {(x: number, z: number) => number} landAt @param {object[]} flights @param {{ x: number, z: number, r: number }[]} standing As for `campusOutdoors`.
 * @returns {{ ways: object[], heightAt: Function, blocks: { x: number, z: number, r: number }[], isFree: (x: number, z: number) => boolean }} Metres.
 */
export function openGround(within, landAt, flights, standing) {
  const heightAt = heightOnFloors(landAt, aroundHouses),
    sat = [...flightStays(within, flights), ...PARTS.flatMap(({ rings, crowded }) => [...ringStays(rings), ...(crowded ? ringStays(crowded) : [])])],
    blocks = [...ROUNDED, ...company, ...barriers(flights, heightAt), ...standing, ...sat.flatMap(({ spots: taken }) => taken.map(({ x, z }) => ({ x, z, r: 0.45 })))];
  return { ways: waysWithin(within), heightAt, blocks: blocks.filter(({ x, z }) => isIn(within, x, z)), isFree: (x, z) => !barred.some(area => isInside(area, x, z)) };
} // prettier-ignore

// The paving laid before the houses, in the world: level with the land it bars nobody, so `solidsAround` leaves it out.
const apronsOf = ({ at: [ax, az], turn = 0, around }) => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return (around?.aprons ?? []).map(({ outline }) => outline.map(([x, z]) => [ax + x * c + z * s, az - x * s + z * c]));
};

/**
 * Where one stands on paving: that of the ground, or what is laid before a house.
 *
 * @param {(x: number, z: number) => number} landAt The ground's height, metres. @param {(x: number, z: number) => string} surfaceAt Its surface.
 * @returns {(x: number, z: number) => boolean}
 */
export function pavedAt(landAt, surfaceAt) {
  const floorAt = heightOnFloors(landAt, aroundHouses),
    aprons = laidPlans.flatMap(apronsOf);
  return (x, z) => !isSoil(surfaceAt(x, z)) || floorAt(x, z) > landAt(x, z) + 0.02 || aprons.some(points => insidePolygon(points, x, z));
}
/**
 * The people out of doors of each part of the campus.
 *
 * @param {(x: number, z: number) => number} landAt The ground's height, metres: on stairs, the step's.
 * @param {ReturnType<typeof import('./roads.js').startRoads>} shuttle The buses.
 * @param {object[]} flights The steps as they are laid in the ground (`campusGround`).
 * @param {object} ground What stands on that ground and what it is of.
 * @param {{ x: number, z: number, r: number }[]} ground.blocks Trees, hedges, lamps (`standing.js`). @param {(x: number, z: number) => string} ground.surfaceAt The surface at a place.
 * @returns {object[]} Options of `createPlacePeople`.
 */
export function campusOutdoors(landAt, shuttle, flights, { blocks: standing, surfaceAt }) {
  const groundAt = heightOnFloors(landAt, [...aroundHouses, ...doorSteps()]);
  const [eyeX, , eyeZ] = views[0].eye,
    [doorX, , doorZ] = views.find(view => view.name === 'library-door').eye,
    kept = [
      { x: doorX, z: doorZ, r: 1 },
      ...[-0.27, 4.47].map(at => {
        const [x, z] = library(-1.18, at);
        return { x, z, r: 0.55 };
      }),
      ...company,
      { x: eyeX - 0.6, z: eyeZ + 2, r: 4.4 }, // before the eye of whoever comes in
    ],
    bars = [...TABLES, ...barriers(flights, groundAt), ...SHELTER_BENCH, ...counterBlocks(EXTRA_POSTS)],
    stands = new PointBuckets(standing, 4, ({ r }) => r),
    benches = [...benchesOn(landAt), ...yardBenches],
    [boarding, alighting] = shuttle.doors;
  const parts = PARTS.map(({ name, within, count, rings, crowded, lawns = [], wears, who, dogs, day, doors: ofHouses = [] }, i) => {
    const own = waysWithin(within),
      isSquare = name === 'square',
      doors = [
        ...ofHouses,
        // (a door that only the pavement of a street leads to is no door of the part: one would go to it straight through the houses)
        ...entrances.filter(
          ({ x, z, area, house }) =>
            !RESEARCH[house.file] && (area ? area === name : isIn(within, x, z) && own.some(({ line }) => toLine(line, x, z) < LED)),
        ),
        ...openEnds(own, ofHouses),
      ];
    return {
      ways: own,
      doors: isSquare ? [...doors, boarding, alighting] : doors,
      stays: [
        // (the benches of the staff's streets are among what stands there)
        ...outOfViews(staysOn(freeBenches, within, groundAt)),
        ...clearOf(stands, [
          ...(isSquare ? UNDER_PARASOLS : []),
          ...staysOn(benches, within, groundAt, name),
          ...flightStays(within, flights),
          ...ringStays(rings),
          ...greenStays((x, z) => isIn(within, x, z) && isSquare === z >= -100, groundAt),
          ...pictureStays(within),
          ...lawnStays(lawns, standing, groundAt),
          ...(isSquare
            ? [
                ...rimStays(),
                ...bowlStays(),
                ...ringStays(crowded).map(stay => ({ ...stay, busy: 4 })),
                ...waitForBus(0, doors.length, groundAt),
              ]
            : []),
          ...(name === DORM_PART.name ? tableStays() : []),
          ...(name === SPORTS_PART.name ? standStays() : []),
        ]),
        ...outOfViews(extraStays(within)), // (each beside its own thing, not in it)
      ],
      blocks: [...ROUNDED, ...kept, ...bars.filter(({ x, z }) => isIn(within, x, z)), ...standing.filter(({ x, z }) => isIn(within, x, z))],
      heightAt: isSquare ? (x, z) => shuttle.floorAt(x, z) ?? groundAt(x, z) : groundAt,
      isFree: (x, z) => !barred.some(area => isInside(area, x, z)),
      day: day ?? { out: OUT, stay: STAY },
      ...{ count, wears, who, dogs, seed: 40 + i },
    };
  });

  parts.push(...researchVisitors(groundAt));
  const atCoffee = guestsOutside(landAt),
    isByCoffee = ({ x, z }) => atCoffee.doors.some(door => Math.hypot(door.x - x, door.z - z) < 45),
    guests = { ...atCoffee, blocks: [...atCoffee.blocks, ...bars.filter(isByCoffee)] },
    shoppers = guestsInCourt(landAt),
    onRoad = createOutlineField(roads.flatMap(({ line, half }) => wayGround(line, 2 * half + 0.7).parts)),
    inside = createOutlineField([...walls, ...waters]),
    ramps = flights.filter(f => f.isRamp && f.y0 !== undefined && f.y1 !== undefined).map(layRamp),
    edges = createOutlineField([
      ...walls.flatMap(points => wayGround([...points, points[0]], 1.2).parts),
      ...ramps.map(ramp => ramp.outline),
    ]),
    rampWalls = blocksOf(
      ramps.flatMap(ramp => ramp.solids),
      { heightAt: groundAt },
    ),
    seats = flights.flatMap((flight, i) =>
      !flight.isRamp && flight.steps >= 3 && flight.width >= BROAD && flight.y0 !== undefined && flight.y1 !== undefined
        ? onFlight({ ...flight, count: 4, seed: i, at: ON_STEPS, minutes: [2, 7] })
        : [],
    ),
    roadBlocks = [...bars, ...guests.blocks, ...shoppers.blocks, ...standing],
    walking = besideRoads(groundAt).map(part => ({ ...part, blocks: roadBlocks, isFree: (x, z) => inside(x, z) < 0 })),
    posts = [...OUTDOOR_POSTS, ...EXTRA_POSTS].flatMap(post => post.spots.map(([x, z]) => ({ x, z, r: 1.2 }))),
    stations = [...posts, ...TOUR_STOPS.flat().map(({ x, z }) => ({ x, z, r: 1.2 }))],
    districts = [...parts, ...walking, guests, shoppers, terracePeople()],
    canStay = (x, z) => onRoad(x, z) < 0 && edges(x, z) < 0 && !isInView(x, z),
    clear = besideWays(districts.flatMap(part => part.ways)),
    spaced = spaceStays(districts, { reserved: stations, canStay, clear, reach: 5 }),
    // Beside a bench the occupied place includes the step taken to stand up.
    reserved = spaced.flatMap(({ stays }) =>
      stays.flatMap(({ spots, rest = 'sit' }) => spots.map(({ x, z }) => ({ x, z, r: rest === 'sit' ? 1.6 : 1.2 }))),
    ),
    atDoors = doorGroups({
      doors: gatheringDoors(),
      heightAt: groundAt,
      seats,
      reserved,
      keeps: 2,
      seed: 713,
      blocks: [...ROUNDED, ...kept, ...bars, ...rampWalls, ...guests.blocks, ...shoppers.blocks, ...standing, ...stations],
      isFree: (x, z) => inside(x, z) < 0,
      canStay: (x, z) => canStay(x, z) && clear(x, z),
      rather: pavedAt(landAt, surfaceAt), // and not in the green along the wall
    });
  const { ways, blocks, heightAt } = parts[PARTS.findIndex(({ name }) => name === QUARTER.name)];
  // Keep district order stable, including the three terraces after the doors.
  spaced.splice(parts.length + walking.length, 0, ...atDoors);
  // Walls and brinks cut the ways of the wide parts: the people of each are spread over all of them.
  return [...spaced.flatMap(part => placesApart(part)), oldCouple({ ways, blocks, heightAt })];
}
