/**
 * Where everything stands that grows on the campus: rows, belts and hedges along its roads and walks, the woods of the map, trees on its greens, shrubs at its walls. What stands where is told
 * in `data/planting.js`; the engine's rule (`plantWays`) sets it out. It asks the ground at every step, which takes a second: `standing.js` has it done by a worker.
 * @module
 */
import { BOUNDARY } from './way-rails.js';
import { greenTrees } from './green/planting.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { lineDistance, nearestPathPoint, pathBox } from 'roamwright/geometry/ground/path-field.js';
import { PointBuckets, insideFootprints } from 'roamwright/geometry/ground/point-buckets.js';
import { PARK_TREES, treeForms } from 'roamwright/geometry/plants/park-tree-kinds.js';
import { plantWays } from 'roamwright/geometry/plants/planted-ways.js';
import { standWoods } from 'roamwright/geometry/plants/wood-stands.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { placesAlong } from 'roamwright/math/plane/along-line.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { insetPolygon, insidePolygon, polygonArea, polygonCentre } from 'roamwright/math/plane/polygon.js';
import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';
import { VALLEY_TRACK, WEST_CUT } from './around/west-bank.js';
import { HILL_TRACKS } from './around/east-hill.js';
import { GARDEN_TRACKS } from './around/market-bank.js';

import { turnedAbout } from 'roamwright/math/plane/turned.js';
import marmara, { around as canteen } from './buildings/marmara.js';
import { centerGrounds } from './center/grounds.js';
import { hillTrees } from './center/hill-trees.js';
import { SAPLINGS } from './center/library-bed.js';
import { MEDIAN_TREES, medianWay } from './center/median.js';
import { coffeeGrounds } from './coffee-house/grounds.js';
import { CLEARING } from './around/lower-bank.js';
import { isBeyond, treesAround } from './country.js';
import { GATE_SHRUBS, GATE_WOODS } from './data/gates.js';
import { BARE_SINCE, LAID_BARE, SINCE_TRACKS, SITE_COVER } from './data/since-the-map.js';
import { DRY_GROUND, DRY_SHRUBS, DRY_TREES, WORKS_ENTRIES, WORKS_FRONT } from './data/dry-ground.js';
import { FORECOURT_SHRUBS, FORECOURT_TREES } from './data/ee-forecourt.js';
import { NORTHERN_SHRUBS } from './data/northern-verges.js';
import { TERRACE_PLANTS } from './data/food-terrace.js';
import { HOUSES } from './data/houses.js';
import { BEDS, LAWNS, PINE_BEND, WOODS } from './data/map.js';
import {
  BANKS,
  BUSHES,
  BY_LAW,
  BY_EE,
  EAST_BANK,
  BY_ODEON,
  BY_WALLS,
  DRUM,
  GREENS,
  PICTURED_SHRUBS,
  GROUPS,
  KINDS,
  LOW,
  LOW_BY_ROADS,
  LOW_BY_WALKS,
  MAIN_WALK,
  MAYFEST_ROW,
  MESCIT_ROW,
  OPEN_GRASS,
  RESEARCH_TREES,
  SINGLES,
  SINGLES_IN_PITS,
  STANDS,
  STRIPS,
  TREELESS,
  TREES_BY_ROADS,
  TREES_BY_WALKS,
  WOOD,
} from './data/planting.js';
import { GATE_ROOM } from './around/side-drives.js';
import { LAWN_PLANTS } from './data/side-drives.js';
import { OPEN_HERE, plantsHere } from './dorms/planting.js';
import { trees as mosqueTrees } from './mosque/gardens.js';
import { onMap, TERRACE, west } from './mosque/site.js';
import { wayTrees } from './mosque/way.js';
import { PRECINCT } from './levels.js';
import { isOfQuarter } from './lojmans/wood.js';
import { ROUND_ROADS } from './outskirts.js';
import { views } from './place.js';
import { classOf, isMown } from './road-looks.js';
import { STOPS } from './stops.js';
import { WALKS } from './walks.js';

// each form of each kind is grown once and stands many times: those of a park by their own numbers, the rest by name
const { forms: FORMS, pick: formOf } = treeForms(
    Object.fromEntries(
      Object.entries(KINDS).map(([name, { park, forms }]) => [name, { forms: park ? PARK_TREES[park].forms : Array(forms).fill(null) }]),
    ),
  ),
  FAR = { x: 500, north: 960, south: 500 }, // metres from the middle past which no tree is set by itself
  SEEN = 640, // and within which the roads are planted
  GREEN = { x0: -290, x1: 330, z0: -450, z1: 480 }, // the campus's greens
  CLUMP = 27, // metres of a clump of one mixture
  BY_TRUNK = 1, // metres from a bush to a trunk
  BY_TREE = 2.4, // metres between two trunks at the least, and
  LOW_NUMBERS = 8, // of each low plant in a bed's rows
  PIT = 0.95, // metres from a trunk in the paving to where nothing but its setts may lie, and
  LEVEL = 0.2, // how much higher or lower they may be there
  YOUNG_CONE = 0.99, // the last of a black pine's forms, clad to the ground
  BEFORE_EYES = 6.5, // metres round a view's eyes, a cedar's bough and a little
  CROWN = 2.7, // metres from a wall within which no tree stands
  ROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);

// the dry ground, where nothing grows but what is told of it
const onDry = createOutlineField([...DRY_GROUND.map(({ line }) => readMapLine(line)), ...BARE_SINCE]),
  isDry = (x, z) => onDry(x, z) >= 0,
  dryRows = [
    ...DRY_GROUND.flatMap(({ rows = [] }) => rows.map(row => ({ ...row, line: readMapLine(row.line), width: 0 }))),
    ...LAID_BARE.rows.map(({ plants, ...row }) => ({ ...row, low: plants })),
  ];

export { FORMS };

/**
 * Trees set elsewhere as the numbers a tree is drawn by.
 * @param {{ kind: string, x: number, z: number, size: number }[]} trees @param {number} seed
 * @returns {Float32Array} `x, 0, z`, the size and the kind's share, five numbers a tree.
 */
export function treeRows(trees, seed) {
  const random = mulberry32(seed * 13 + 3);
  return Float32Array.from(trees.flatMap(({ kind, x, z, size }) => [x, 0, z, size, formOf(kind, random())]));
}

const gardenPlots = insideFootprints([TERRACE.points, ...west.areas.map(area => area.points)]);

const isNear = line => line.some(([x, z]) => Math.hypot(x + 30, z - 60) < SEEN),
  roads = ROUND_ROADS.filter(road => classOf(road) && isNear(road.line)),
  walks = WALKS.map(({ line, ...row }) => ({ ...row, line: readMapLine(line) })).filter(({ line, width }) => width >= 1.6 && isNear(line)),
  outlines = HOUSES.map(({ line }) => readMapLine(line)),
  mainWalk = MAIN_WALK.map(part => ({ ...part, line: readMapLine(part.line), width: 7 })),
  strips = STRIPS.map(part => ({ ...part, line: readMapLine(part.line), width: 0 })),
  // the walls of a house as a way round it, what grows there outside it
  // Outlying houses have their own gardens, with chairs where the campus hedge would be.
  round = outlines
    .filter(points => !points.every(isBeyond))
    .map(points => {
      const line = polygonArea(points) < 0 ? [...points].reverse() : points;
      return { line: [...line, line[0]], width: 0 };
    });

// Allow for the low, spreading boughs of maples and conifers on both sides of a shelter.
const byShelters = reach =>
  insideFootprints(
    STOPS.flatMap(({ shelters }) =>
      shelters.map(({ x, z, nx, nz, form }) => rectangleCorners(x, z, form.long + 2 * reach, form.deep + 2 * reach, Math.atan2(nx, nz))),
    ),
  );
const conifers = new Set(['blackPine', 'cedar', 'blueSpruce', 'spruce']),
  nearRoof = byShelters(4),
  nearScreen = byShelters(2.8);

const isClearOf = field => (x, z, away) => field(x, z) < 0 && ROUND.every(([dx, dz]) => field(x + dx * away, z + dz * away) < 0);

function* spread(points, apart, random) {
  const xs = points.map(point => point[0]),
    zs = points.map(point => point[1]);
  for (let x = Math.max(-FAR.x, Math.min(...xs)); x < Math.min(FAR.x, Math.max(...xs)); x += apart)
    for (let z = Math.max(-FAR.north, Math.min(...zs)); z < Math.min(FAR.south, Math.max(...zs)); z += apart) {
      const [px, pz] = [x + random() * apart * 0.9, z + random() * apart * 0.9];
      if (insidePolygon(points, px, pz)) yield [px, pz];
    }
}

// What nothing tall grows in: the line from where one looks to what one looks at, wider the farther, but down the walk no wider than that is.
const LINES = views.flatMap(({ name, eye: [x, , z], look: [lx, , lz] }) => {
  const long = Math.hypot(lx - x, lz - z);
  return Array.from({ length: Math.ceil(Math.min(long, 60) / 3) + 1 }, (_, i) => {
    const share = Math.min(1, (i * 3) / long);
    return { x: x + (lx - x) * share, z: z + (lz - z) * share, r: Math.min(2.5 + i * 0.35, name === 'promenade' ? 3 : Infinity) };
  });
});

// Whether a tree of the rows and woods laid out elsewhere, which know nothing of the views, keeps its boughs out of the eyes of who stands at one.
const EYES = views.filter(({ fly }) => !fly).map(({ eye: [x, , z] }) => ({ x, z })),
  isPastEyes = ({ x, z }) => EYES.every(eye => Math.hypot(eye.x - x, eye.z - z) > BEFORE_EYES);

const pineBend = readMapLine(PINE_BEND),
  // The garden and woodland mixes can both reach the same street. North/64, 83 and 121 show green crowns here.
  northernRoads = roads.filter(({ name, isLane }) => !isLane && ['1598. Cadde', '1609. Sokak', '1610. Sokak'].includes(name)),
  fork = readMapLine('10,-455 54,-501 58,-497 14,-451'),
  // North/60 looks back across the mown grass between the Engineering trees.
  openGrass = createOutlineField([...OPEN_GRASS, '99,-335 94,-345 81,-361 75,-357 88,-333'].map(readMapLine)),
  eastBank = readMapLine(EAST_BANK),
  // The map stops at the dining room wall. On the slope below the projecting deck, crowns reach the tables.
  onBank = turnedAbout(...marmara.at, marmara.turn ?? 0),
  terraces = canteen.decks.map(({ outline }) => insetPolygon(outline, -CROWN).map(([x, z]) => onBank(x, z))),
  // Trees set out from the noses of parked cars can reach across the verge into the gates.
  treeless = insideFootprints([
    ...TREELESS.map(readMapLine),
    ...GATE_ROOM,
    ...terraces,
    ...WORKS_ENTRIES.map(entry => entry.points),
    ...SITE_COVER.map(site => site.points),
  ]),
  wireFronts = [WORKS_FRONT, ...BOUNDARY.map(row => row.line)].map(line => ({ line, box: pathBox(line) })),
  isTreeless = (x, z) => wireFronts.some(front => nearestPathPoint(front, x, z, 0.4, near)) || treeless(x, z);

const onCut = (x, z) => insidePolygon(CLEARING, x, z) || insidePolygon(WEST_CUT, x, z);

// The paths are worn into grass, so a check for paving alone would let the older woods grow over them.
const tracks = [...GARDEN_TRACKS, ...HILL_TRACKS, ...SINCE_TRACKS, VALLEY_TRACK].map(({ line, width }) => ({
    line,
    box: pathBox(line),
    width,
  })),
  near = {},
  onTrack = (x, z, margin) => tracks.some(track => nearestPathPoint(track, x, z, track.width / 2 + margin, near));

const untoned = new Set(
  Object.values(LOW)
    .filter(one => !one.tones)
    .map(one => one.plant),
);
const sizedBy = (random, [least, most]) => least + (most - least) * random();

const BED_LINES = BEDS.map(readMapLine).map(points => ({ points, rim: [...points, points[0]], middle: polygonCentre(points) }));

// The bed whose middle is nearest to a place told as `x,z`.
function bedNear(place) {
  const [x, z] = place.split(',').map(Number),
    near = ({ middle }) => Math.hypot(middle[0] - x, middle[1] - z);
  return BED_LINES.reduce((best, bed) => (near(bed) < near(best) ? bed : best));
}

// Low branches need less space than a crown, but still have to clear the full width of a fitting.
const shrubRoom = r => Math.max(0.6, r - 1.2);

// What the photographs show one by one, the beds of the square and the promenade and the young trees of the car parks: all else is planted round them, `r` metres off.
function firstPlaces(isOpen, seed, clear) {
  const random = mulberry32(seed * 7 + 3), // where they stand: the same whatever kinds there are
    pick = mulberry32(seed * 11 + 5), // which they are
    first = [],
    planted = new PointBuckets(first, 4),
    kept = new PointBuckets(clear, 4, one => one.r),
    // no tree in another's place
    stand = (name, x, z, size, isTold = false) => {
      const isBush = name in BUSHES,
        isTaken = one => Math.hypot(one.x - x, one.z - z) < (isBush || one.isBush ? BY_TRUNK : BY_TREE);
      if (!planted.some(x, z, BY_TREE, isTaken)) first.push({ name, x, z, size, isTold, isBush, r: BUSHES[name] ?? 4.5 });
    };
  // Keep the survey trees ahead of the scattered ones, so that none grows in the stays or the shelter.
  for (const { kind, x, z, size } of SAPLINGS) stand(kind, x, z, size);
  stand('ash', 5.15, -228.4, 0.84);
  stand('ash', 5.4, -219.55, 0.79);
  for (const [name, [line, size]] of Object.entries(SINGLES))
    for (const [x, z] of readMapLine(line)) stand(name, x, z, size * (0.9 + 0.2 * pick()));
  for (const { kind, x, z, size } of plantsHere()) {
    const low = kind in BUSHES,
      tooNear = one => Math.hypot(one.x - x, one.z - z) < (low ? shrubRoom(one.r) : one.r);
    if (isOpen(x, z) && !kept.some(x, z, 0, tooNear, true)) stand(kind, x, z, size);
  }
  for (const { beds, kinds, apart, inside = 0, size } of STANDS)
    for (const { points, rim } of beds.map(bedNear))
      for (const [x, z] of spread(points, apart, random))
        if (isOpen(x, z) && lineDistance(rim, x, z) > inside) stand(kinds[Math.floor(pick() * kinds.length)], x, z, sizedBy(pick, size));
  for (const [name, size, line] of [...RESEARCH_TREES, ...LAWN_PLANTS])
    for (const [x, z] of readMapLine(line)) stand(name, x, z, size * (0.9 + 0.2 * pick()));
  stand('goldenCypress', 123.56, -432.39, 0.41);
  stand('goldenCypress', 117.33, -426.91, 0.57);
  for (const [name, [line, size]] of [...Object.entries(BY_EE), ...Object.entries(FORECOURT_TREES)])
    for (const [x, z] of readMapLine(line)) stand(name, x, z, size, true);
  // Broad crowns behind the kerb and down the bank opposite the market (north/23, 26).
  for (const [x, z] of readMapLine(
    '206.9,-411.6 211.5,-411.1 215.1,-407.9 223.4,-404 222,-398 225.5,-393.6 224,-389 221,-385 224.4,-379.7 221,-373.4 222.5,-366.5',
  ))
    if (isOpen(x, z)) stand(pick() < 0.7 ? 'ash' : 'maple', x, z, 0.77 + pick() * 0.36);
  for (const [name, [line, size]] of Object.entries(BY_ODEON))
    for (const [x, z] of readMapLine(line)) stand(name, x, z, size * (0.9 + 0.2 * pick()));
  for (const [name, [line, size]] of [...Object.entries(DRY_TREES), ...Object.entries(BY_LAW)])
    for (const [x, z] of readMapLine(line)) stand(name, x, z, size);
  for (const [x, z] of readMapLine(MAYFEST_ROW)) stand('blueSpruce', x, z, 0.54 + 0.19 * pick());
  for (const [x, z] of readMapLine(MESCIT_ROW)) stand(pick() < 0.7 ? 'ash' : 'maple', x, z, 0.76 + 0.19 * pick());
  // High broad crowns beside the cabin leave its view of the barrier clear (road/45, around/03).
  stand('rowAsh', 490.85, -1291.95, 1.12);
  stand('rowMaple', 487.3, -1290.9, 1.17);
  for (const { kind, x, z, size } of standWoods(GATE_WOODS, { isOpen, seed: 41 })) stand(kind, x, z, size);
  return first;
}

// The rows of the dry ground, by themselves: what stands elsewhere is set out as if they were not.
const dryPlaces = (what, isOpen, seed, clear) =>
  plantWays({ ways: dryRows.map(row => ({ ...row, plants: row[what] })), isFree: isOpen, seed, clear });

// The shrubs that fill beds of the map or hang over their rims, and those in groups, on a lawn or over a square of earth in the paving.
function bankPlaces(isFree, seed, inPits, isOpen) {
  const random = mulberry32(seed * 13 + 9),
    set = [],
    buckets = new PointBuckets(set, 4);
  // first those along its rim, hard by the paving, which grow out over it
  function* placesIn({ points, rim }, apart) {
    for (const { x, z, yaw } of placesAlong(rim, () => apart * (0.45 + 0.7 * random())))
      for (const side of [0.45, -0.45])
        yield [x + Math.cos(yaw) * side * (0.8 + 0.7 * random()), z - Math.sin(yaw) * side * (0.8 + 0.7 * random())];
    yield* spread(points, apart, random);
  }
  for (const { beds, rim: deep = Infinity, kinds, apart, chance = 1, size } of BANKS)
    for (const bed of beds.map(bedNear))
      for (const [x, z] of placesIn(bed, apart)) {
        const kind = kinds[Math.floor(random() * kinds.length)],
          one = { x, z, kind, size: sizedBy(random, size), turn: 6.3 * random(), r: apart * 0.6 };
        if (random() > chance || !insidePolygon(bed.points, x, z) || lineDistance(bed.rim, x, z) > deep || !isFree(x, z, kind)) continue;
        if (!buckets.some(x, z, one.r, other => Math.hypot(other.x - x, other.z - z) < one.r)) set.push(one);
      }
  // These banks are planted independently of the gate and the fountain.
  const north = mulberry32(seed * 17 + 1),
    onLawns = [...GROUPS, ...DRY_SHRUBS, ...GATE_SHRUBS, ...PICTURED_SHRUBS, ...FORECOURT_SHRUBS]
      .filter(({ half }) => !half)
      .flatMap(bush => readMapLine(bush.at).map(([x, z]) => ({ x, z, bush })));
  // (those set one by one on a lawn are told of: they stand on a verge kept mown too)
  for (const { x, z, bush } of [...inPits, ...onLawns])
    for (let k = 0; bush && k < bush.count; k++) {
      const draw = [NORTHERN_SHRUBS, PICTURED_SHRUBS, FORECOURT_SHRUBS].some(rows => rows.includes(bush)) ? north : random;
      const [turn, out] = [((k + 0.6 * draw()) * 6.283) / bush.count, bush.reach * Math.sqrt(0.1 + 0.9 * draw())],
        [px, pz] = [x + Math.cos(turn) * out, z + Math.sin(turn) * out];
      const dry = DRY_SHRUBS.includes(bush) || FORECOURT_SHRUBS.includes(bush);
      if (!bush.half && !dry && !isFree(px, pz, bush.kind, true)) continue;
      // A dry bank admits its own tufts, but their spread can reach the road.
      // Draw their sizes and turns first so a clipped tuft changes no neighbour.
      const plant = { x: px, z: pz, kind: bush.kind, size: sizedBy(draw, bush.size), turn: 6.3 * draw(), r: 1 };
      if (!dry || isOpen(px, pz)) set.push(plant);
    }
  // A low fringe at the rim and taller shoots between the stems. Keep the spreading tips off the bench.
  for (const [i, [x, z]] of [
    ...roundOutline(DRUM.x, DRUM.z, DRUM.r - 0.55, DRUM.r - 0.55, 12),
    ...roundOutline(DRUM.x, DRUM.z, 0.58, 0.58, 4),
  ].entries())
    set.push({ x, z, kind: 'spreadingJuniper', size: (i < 12 ? 0.53 : 0.82) + random() * 0.12, turn: 6.3 * random(), r: 1 });
  return set;
}

/**
 * What stands in the paving, each in a square of earth: the trees of the main walk and by the fountain, and groups of shrubs. Only where that is setts and not steep, off the stairs and the paths that come in.
 *
 * @param {{ heightAt: (x: number, z: number) => number, surfaceAt: (x: number, z: number) => string }} land @param {number} seed @param {{ x: number, z: number, r: number }[]} clear
 * @returns {{ x: number, z: number, r: number, half?: number, name?: string, size?: number, bush?: object }[]} `name` and `size` of a tree, `bush` of a group of shrubs, a row of `GROUPS`.
 */
function pitPlaces(land, seed, clear) {
  const isOffWalls = isClearOf(createOutlineField(outlines)),
    isLevel = ({ x, z, half = PIT }) => {
      const y = land.heightAt(x, z);
      return ROUND.every(([dx, dz]) => {
        const [ax, az] = [x + dx * half, z + dz * half];
        return land.surfaceAt(ax, az) === 'setts' && Math.abs(land.heightAt(ax, az) - y) < LEVEL;
      });
    };
  const singles = [
      ...Object.entries(SINGLES_IN_PITS).flatMap(([name, [line, size]]) =>
        readMapLine(line).map(([x, z]) => ({ x, z, name, size, r: 4.5 })),
      ),
      ...GROUPS.filter(({ half }) => half).flatMap(bush => readMapLine(bush.at).map(([x, z]) => ({ x, z, bush, half: bush.half, r: 2 }))),
    ].filter(isLevel),
    rows = plantWays({
      ways: [...mainWalk.map(part => ({ ...part, plants: part.pits })), ...walks.filter(({ width }) => width < mainWalk[0].width)],
      isFree: (x, z) => isOffWalls(x, z, CROWN) && isLevel({ x, z }),
      ...{ seed: seed + 2, clear: [...clear, ...LINES, ...singles] },
    });
  return [...singles, ...rows.map(({ x, z, kind, size }) => ({ x, z, name: kind, size, r: 3 }))];
}

/**
 * Where every tree stands.
 *
 * @param {(x: number, z: number) => boolean} isOpen Whether a tree may stand there. @param {number} seed
 * @param {{ x: number, z: number, r: number }[]} [clear=[]] What none grows near: lamps, signs, doors, crossings.
 * @param {{ x: number, z: number, name: string, size: number, r: number }[]} [standing=[]] Those that stand already, of a name in `KINDS`.
 * @param {{ kind: string, x: number, z: number, size: number }[]} [more=[]] Trees that are set elsewhere.
 * @param {Function} [fillSlopes] Planting fitted around existing trees.
 * @returns {{trees: Float32Array, shrubs: object[]}} Five numbers a tree and the shrubs on the slopes and by the gate.
 */
function treePlaces(isOpen, seed, clear = [], standing = [], more = [], fillSlopes) {
  const random = mulberry32(seed * 7 + 3),
    { vnoise } = createNoise(seed + 71),
    hash = createHash(seed + 5),
    numbers = [],
    // what a tree is follows from its place, so that one more or fewer changes none of the rest
    of = (x, z, what) => hash(Math.round(x * 100), Math.round(z * 100), what),
    set = (name, x, z, size, form, isTold = false) => {
      // The young pines continue right to the verge of 1609. The north end by the footway on 1610 is mixed.
      if (z > -450 && insidePolygon(pineBend, x, z)) {
        name = 'blackPine';
        size *= 0.8;
      }
      if (insidePolygon(fork, x, z)) {
        name = 'blackPine';
        size *= 0.68;
      } else if (
        !isTold &&
        z < -140 &&
        (name === 'plum' || name === 'redPlum') &&
        northernRoads.some(({ line, width }) => lineDistance(line, x, z) < width / 2 + 11)
      )
        name = 'ash';
      const kind = formOf(name, form ?? of(x, z, 13));
      if (isBare(x, z, isTold)) return;
      if (form === undefined && (conifers.has(name) ? nearRoof(x, z) : name === 'maple' && nearScreen(x, z))) return;
      numbers.push(x, 0, z, size, kind);
    },
    isBare = (x, z, isTold = false) =>
      isTreeless(x, z) || onTrack(x, z, 1.1) || (!isTold && (insidePolygon(eastBank, x, z) || onCut(x, z) || gardenPlots(x, z))),
    isOffWalls = isClearOf(createOutlineField(outlines)),
    ofShrubs = BANKS.filter(({ isBare }) => isBare).flatMap(({ beds }) => beds.map(bedNear)),
    // on open ground on every side, so that no trunk stands at the very edge of the paving; a row looks for its place behind what is kept bare, and is not thinned out by it
    isFree = (x, z) =>
      isOpen(x, z) &&
      !isDry(x, z) &&
      !isOfQuarter(x, z) &&
      !isMown(x, z) &&
      !ofShrubs.some(({ points }) => insidePolygon(points, x, z)) &&
      !isBare(x, z) &&
      ROUND.every(([dx, dz], i) => i % 2 || isOpen(x + dx * 0.8, z + dz * 0.8)) &&
      isOffWalls(x, z, CROWN),
    // the mixture of the clump a place lies in, whose border wanders
    ofClump = (x, z, clumps) => {
      const [i, j] = [Math.floor((x + 22 * vnoise(x / 19, z / 19, 3)) / CLUMP), Math.floor((z + 22 * vnoise(x / 19, z / 19, 7)) / CLUMP)];
      const kinds = clumps[Math.floor(hash(i, j, 11) * clumps.length)];
      return kinds[Math.floor(of(x, z, 17) * kinds.length)];
    };
  for (const { name, x, z, size, isTold } of standing) set(name, x, z, size, undefined, isTold);
  // The terrace planting has fixed forms, so it spends none of the draws for the woods.
  for (const { name, x, z, size, form } of TERRACE_PLANTS) set(name, x, z, size, form);
  standing.push(...TERRACE_PLANTS);
  for (const { kind, x, z, size } of greenTrees()) {
    set(kind, x, z, size, hash(Math.round(x * 10), Math.round(z * 10), 17));
    standing.push({ x, z, r: 4.5 });
  }
  const along = plantWays({
    ways: [
      ...[...mainWalk, ...strips].filter(({ trees }) => trees).map(part => ({ ...part, plants: part.trees })),
      ...roads.map(road => ({ ...road, plants: TREES_BY_ROADS[classOf(road)] })),
      ...walks.map(walk => ({ ...walk, plants: TREES_BY_WALKS })),
      ...round.map(way => ({ ...way, plants: BY_WALLS.trees })),
    ],
    ...{ isFree, seed, clear: [...clear, ...LINES, ...standing] },
  });
  for (const { x, z, kind, size } of [...along, ...more.filter(isPastEyes)]) set(kind, x, z, size);
  // the woods and the greens fill what is left
  const stood = [...standing, ...along],
    stems = new PointBuckets(stood, 8),
    kept = new PointBuckets([...clear, ...LINES], 8, ({ r }) => r),
    isBy = (one, x, z, away) => Math.hypot(one.x - x, one.z - z) < away,
    lawns = createOutlineField([...LAWNS, ...WOODS, ...OPEN_HERE].map(readMapLine), { cell: 60 }),
    fill = (x, z, { size, clumps }, room) => {
      if (stems.some(x, z, room, one => isBy(one, x, z, room)) || kept.some(x, z, 0, one => isBy(one, x, z, one.r), true)) return;
      if (!isFree(x, z)) return;
      stood.push({ x, z });
      const own = sizedBy(() => of(x, z, 19), size);
      set(ofClump(x, z, clumps), x, z, own);
    };
  for (const wood of WOODS)
    for (const [x, z] of spread(readMapLine(wood), WOOD.apart, random)) if (random() < WOOD.chance) fill(x, z, WOOD, 3);
  const { x0, x1, z0, z1 } = GREEN,
    corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; // prettier-ignore
  for (const [x, z] of spread(corners, GREENS.apart, random)) {
    if (random() > GREENS.chance || lawns(x, z) >= 0 || insidePolygon(PRECINCT, x, z)) continue;
    const isDry = x > 150 || x < -200;
    fill(x, z, isDry ? { ...GREENS, clumps: GREENS.dry } : GREENS, 6);
  }
  for (const { x, z, isPlanted, size } of treesAround()) {
    const [kind, form] = isPlanted ? ['blackPine', random() < 0.85 ? YOUNG_CONE : 0] : [random() < 0.7 ? 'ash' : 'maple'];
    if (isOpen(x, z)) set(kind, x, z, size, form);
  }
  for (const { kind, x, z, size } of hillTrees(numbers, isOpen)) if (isPastEyes({ x, z })) set(kind, x, z, size);
  for (const { kind, x, z, size } of [...coffeeGrounds.trees, ...centerGrounds.trees]) set(kind, x, z, size);
  for (const { name, x, z, size } of DRUM.stems) set(name, x, z, size);
  for (const { kind, places, size } of mosqueTrees)
    for (const [u, v] of places) {
      const [x, z] = onMap(u, v);
      set(kind, x, z, size, random(), true);
    }
  for (const { kind, x, z, size } of wayTrees(isOpen)) set(kind, x, z, size, undefined, true);
  // Plant the slopes last so neither the roads nor the woods elsewhere change their forms.
  const shrubs = [];
  for (const slope of fillSlopes?.(numbers) ?? []) {
    for (const { kind, x, z, size } of slope.trees) if (isPastEyes({ x, z })) set(kind, x, z, size, undefined, onCut(x, z));
    shrubs.push(...slope.shrubs);
  }
  // The island trees stand in bare pits. Keep them apart from the ivy and shrubs in the campus pits.
  for (const { name, x, z, size } of MEDIAN_TREES) set(name, x, z, size);
  return { trees: Float32Array.from(numbers), shrubs };
}

/**
 * Where the hedges, the shrubs and the rough grass stand.
 *
 * @param {(x: number, z: number) => boolean} isOpen @param {number} seed @param {{ x: number, z: number, r: number }[]} clear As {@link treePlaces} takes them.
 * @param {object[]} inPits As {@link pitPlaces} tells them.
 * @param {object[]} bushes Bushes already set out among the trees.
 * @returns {{ x: number, z: number, kind: string, size: number, turn: number }[]} `kind` a name of `LOW`.
 */
function lowPlaces(isOpen, seed, clear, inPits, bushes) {
  const inHouse = createOutlineField(outlines),
    off = clear.map(({ x, z, r }) => ({ x, z, r: shrubRoom(r) })),
    kept = new PointBuckets(off, 8, one => one.r),
    // `told`: a group set one by one, which stands on a verge kept mown as the trees named for it do; nothing else grows there
    isFree = (x, z, kind, told = false) => {
      const away = LOW[kind].room ?? 0.7;
      return (
        isOpen(x, z) &&
        !isDry(x, z) &&
        !isOfQuarter(x, z) &&
        (told || !isMown(x, z)) &&
        ROUND.every(([dx, dz], i) => i % 2 || isOpen(x + dx * away, z + dz * away)) &&
        inHouse(x, z) < 0
      );
    },
    banks = bankPlaces(
      (x, z, kind, told) => isFree(x, z, kind, told) && !kept.some(x, z, 0, one => Math.hypot(one.x - x, one.z - z) < one.r, true),
      seed,
      inPits,
      isOpen,
    );
  const along = plantWays({
    ways: [
      ...[...strips, ...mainWalk].map(part => ({ ...part, plants: part.low })),
      ...round.map(way => ({ ...way, plants: BY_WALLS.low })),
      medianWay,
      ...roads.map(road => ({ ...road, plants: LOW_BY_ROADS[classOf(road)] })),
      ...walks.map(walk => ({ ...walk, plants: LOW_BY_WALKS })),
    ],
    ...{ isFree, seed: seed + 1, clear: [...off, ...LINES, ...banks, ...bushes, ...TERRACE_PLANTS] },
  });
  return [...banks, ...along, ...dryPlaces('low', isOpen, seed + 4, off)];
}

/**
 * All of it, ready to be stood.
 *
 * @param {{ heightAt: (x: number, z: number) => number, surfaceAt: (x: number, z: number) => string }} land The ground laid (`layCountry`).
 * @param {{ isOpen: (x: number, z: number) => boolean, seed: number, clear: { x: number, z: number, r: number }[], more?: { trees: object[], low: object[] }, fillSlopes?: Function }} how
 *   Where something may grow, what nothing grows near, and `more` that is set elsewhere: rows of `{ kind, x, z, size }`, the low ones with their `turn`.
 * @returns {{ trees: Float32Array, pits: { x: number, y: number, z: number, lean: number[] }[], low: { names: string[], rows: Float32Array }[] }} `pits` where the paving is open round a tree, `low` the beds as `createPlantBeds` stands them, one for each of the engine's plants.
 */
export function plantedPlaces(land, how) {
  const places = plantedBy(land, how);
  return { ...places, ...raisedPlants(land, places) };
}

/**
 * How high what was planted stands. It takes as long as finding the places, and the page can do without it until it plants them.
 *
 * @param {{ heightAt: (x: number, z: number) => number }} land
 * @param {{ pits: object[], low: { names: string[], rows: Float32Array }[] }} places As {@link plantedBy} gives them.
 * @returns {{ pits: object[], low: object[] }} As {@link plantedPlaces}.
 */
export function raisedPlants(land, { pits, low }) {
  return {
    // in the paving as that slopes
    pits: pits.map(({ x, z, half }) => {
      const radius = half ?? PIT,
        rise = (dx, dz) =>
          (land.heightAt(x + dx * radius, z + dz * radius) - land.heightAt(x - dx * radius, z - dz * radius)) / (2 * radius);
      return { x, y: land.heightAt(x, z), z, lean: [rise(0, 1), -rise(1, 0)], ...(half && { half }) };
    }),
    low: low.map(({ names, rows }) => {
      const raised = Float32Array.from(rows);
      for (let i = 0; i < raised.length; i += LOW_NUMBERS) raised[i + 1] = land.heightAt(rows[i], rows[i + 2]);
      return { names, rows: raised };
    }),
  };
}

/**
 * The places of all that is planted, on the level.
 *
 * @param {{ heightAt: (x: number, z: number) => number, surfaceAt: (x: number, z: number) => string }} land As {@link plantedPlaces} takes it.
 * @param {object} how And the rest.
 * @returns {{ trees: Float32Array, pits: object[], low: object[] }} The same, but for the heights.
 */
export function plantedBy(land, how) {
  const { isOpen, seed, clear, more = { trees: [], low: [] }, fillSlopes } = how,
    inPits = pitPlaces(land, seed, clear),
    first = firstPlaces(isOpen, seed, clear),
    bushes = first.filter(({ isBush }) => isBush),
    low = [...lowPlaces(isOpen, seed, clear, inPits, bushes), ...more.low],
    { trees, shrubs } = treePlaces(
      isOpen,
      seed,
      clear,
      [
        ...inPits.filter(({ name }) => name),
        ...first,
        ...dryPlaces('trees', isOpen, seed + 3, clear).map(row => ({ ...row, name: row.kind, r: 3 })),
      ],
      more.trees,
      fillSlopes && (stems => fillSlopes(stems, low)),
    ),
    beds = new Map(),
    random = mulberry32(seed + 77);
  const atFeet = inPits
    .filter(({ name }) => name)
    .map(({ x, z }) => ({ x, z, kind: 'ivy', size: 0.42 + 0.14 * random(), turn: 6 * random() }));
  for (const { x, z, kind, size, turn } of [...atFeet, ...low, ...shrubs]) {
    const { plant, size: own, tones } = LOW[kind],
      shade = tones ? tones[Math.floor(random() * tones.length)] : Array(3).fill(0.88 + 0.24 * random());
    // Mow after choosing the shades so the other beds keep their colours.
    if (openGrass(x, z) >= 0) continue;
    const angle = turn ?? random() * 2 * Math.PI;
    if (onTrack(x, z, 0.5)) continue;
    // a plant whose place always gives it its colour is grown once, any other twice
    if (!beds.has(plant)) beds.set(plant, { names: untoned.has(plant) ? [plant, plant] : [plant], rows: [] });
    beds.get(plant).rows.push(x, 0, z, own * size, angle, ...shade);
  }
  return {
    trees,
    pits: [...inPits, ...MEDIAN_TREES].map(({ x, z, half }) => ({ x, z, ...(half && { half }) })),
    low: [...beds.values()].map(({ names, rows }) => ({ names, rows: Float32Array.from(rows) })),
  };
}
