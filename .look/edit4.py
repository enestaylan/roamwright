def ed(p, *rs):
    s = open(p).read()
    for a, b in rs:
        assert s.count(a) == 1, (p, s.count(a), a[:90])
        s = s.replace(a, b)
    open(p, "w").write(s)


X = "examples/istanbul-1580/"
ed(
    "rendering/world/world-lamps.js",
    (
        "as high as the posts are unless told\n",
        "as high as the posts are unless told\n  'yaw?': 'number', // for one that hangs on a wall (`planDoorLanterns`): the way that looks, radians from +z towards +x,\n  'out?': 'number', // and how far before it the flame is, metres\n",
    ),
)
ed(
    "docs/make-a-world.md",
    (
        "changes them, a `list` among it. What you add",
        "changes them, a `list` among it. Before there were street lamps, a lantern hung by the door: `planDoorLanterns` (`geometry/towns/before-doors.js`) says where, `standDoorLanterns` hangs them, and `lamps: { list, posts: false, reach: 8, light: 2.5 }` gives their light alone. What you add",
    ),
)
ed(
    X + "plots.js",
    (
        "/** The yards behind them,",
        """/** The lanterns at their doors, more of them along the great lanes than in the hollow ones. */
export const LANTERNS = planDoorLanterns({ ...LANTERN, plots: PLOTS.filter(({ x, z }) => fromTower(x, z) < 170), seed });
/** The yards behind them,""",
    ),
)
s = open(X + "plots.js").read()
print(s[:1400])
ed(
    X + "place.js",
    (
        "/** What people keep before their houses",
        """/** The lanterns that hang at the doors: at how many of a hundred houses, and how high. A street had no other light. */
export const LANTERN = Object.freeze({ share: 0.4, up: 2.0, out: 0.4 });
/** Their light: how strong, how far it goes, and its colour, of oil behind oiled paper. */
export const LANTERN_LIGHT = Object.freeze({ light: 3.4, reach: 8.5, color: 0xffa84f, halo: 2.2 });
/** The sky at the sea's edge as the sun sinks: rose and gold toward it, blue overhead, so that a lane still has light after sunset. Linear RGB. */
export const EVENING = Object.freeze({ duskZen: [0.2, 0.27, 0.52], duskHor: [0.86, 0.5, 0.3], blueZen: [0.09, 0.16, 0.4], blueHor: [0.27, 0.28, 0.42] });

/** What people keep before their houses""",
    ),
    (
        "  stones: { count: 1500, size: [0.1, 0.5], to: 15 }, // within so many metres of the way along it\n",
        """  stones: { count: 1500, size: [0.1, 0.5], to: 15 }, // within so many metres of the way along it
  edge: { count: 1300, size: [0.25, 1.05], to: 2.2 }, // and the large ones thrown down at the water's edge, which hold it
""",
    ),
    (
        "/** The herds that graze there",
        """/** What lies along the shore, waiting for a ship or a porter: every so many metres, between how many from the water, how many places are taken, and of what. */
export const LANDED = Object.freeze([
  { every: 6.5, back: [5, 9], taken: 0.62, of: ['casks', 'sacks', 'bales', 'crates', 'jars', 'casks', 'wood', 'kegs'] },
  { every: 11, back: [16, 16.8], taken: 0.6, of: ['wood', 'baskets', 'casks', 'crates', 'sacks'] },
]);
/** What the fishermen and the boatmen have there: a thing, every so many metres, between how many from the water. */
export const ON_THE_STRAND = Object.freeze([
  { thing: 'netRack', every: 27, back: [6, 8], taken: 0.7, turns: 0.3 },
  { thing: 'ropeCoil', every: 9, back: [3.4, 6], taken: 0.6 },
  { thing: 'netHeap', every: 17, back: [3.6, 7], taken: 0.6 },
  { thing: 'handledCrate', every: 13, back: [4, 8], taken: 0.6 },
  { thing: 'basket', every: 10, back: [4, 8.6], taken: 0.6 },
  { thing: 'driftwood', every: 21, back: [2.4, 4], taken: 0.5 },
  { thing: 'brazier', every: 44, back: [8, 9], taken: 0.8 },
  { thing: 'trough', every: 73, back: [15.8, 16.2], taken: 1, turns: 0.05 },
  { thing: 'bench', every: 38, back: [16, 16.4], taken: 0.8, turns: 0.05 },
]);

/** The herds that graze there""",
    ),
)
ed(
    X + "quay.js",
    (
        "import { heightAt, OUT_ON_THE_HORN, shoreAt } from './ground.js';\nimport { AT_A_STAGE, HARBOUR, SEA_WALL } from './place.js';",
        "import { nearestOnRoads } from 'roamwright/geometry/towns/home-rows.js';\nimport { strewBeside } from 'roamwright/geometry/towns/beside-line.js';\nimport { heightAt, OUT_ON_THE_HORN, shoreAt } from './ground.js';\nimport { AT_A_STAGE, HARBOUR, LANDED, ON_THE_STRAND, SEA_WALL, seed } from './place.js';",
    ),
)
s = (
    open(X + "quay.js").read()
    + """/** The paved way along the shore, before the wall and its gates. */
export const QUAY_ROAD = Object.freeze({ line: along(12.4), width: 4.6, surface: 'fieldstones' });
/** The water's edge. */
export const EDGE = along(0.6);

// Nothing lies on a paved way, at the head of a stage or at anybody's feet.
const isFree = ({ x, z }) =>
    nearestOnRoads([...CAUSEWAYS, QUAY_ROAD], x, z).away > 2.6 &&
    STAGES.every(stage => Math.hypot(stage.x - x, stage.z - z) > stage.wide / 2 + 2.5) &&
    ON_THE_QUAY.every(one => Math.hypot(one.x - x, one.z - z) > 1.7),
  strewn = (rows, kindOf) => rows.flatMap((row, i) => strewBeside(EDGE, { kind: '', turns: 0.35, ...row, seed: seed + i * 7 }).filter(isFree).map(place => kindOf(place, row))); // prettier-ignore
/** The heaps of goods there: `{ of, x, z, yaw, wide, deep, high }`. */
export const LOTS = strewn(LANDED, ({ x, z, yaw, pick }, { of }) => ({
  ...{ x, z, yaw, of: of[Math.floor(pick * of.length)] },
  ...{ wide: 1.4 + ((pick * 37) % 1) * 1.7, deep: 1 + ((pick * 91) % 1) * 1.1, high: 1 + Math.floor((pick * 53) % 3) },
}));
/** And what the fishermen and the boatmen keep there: `{ thing, x, z, yaw }`. */
export const STRAND = strewn(ON_THE_STRAND, ({ x, z, yaw }, { thing }) => ({ thing, x, z, yaw }));
"""
)
open(X + "quay.js", "w").write(s)
ed(
    X + "town.js",
    (
        "import { CAUSEWAYS, QUAY, STAGES } from './quay.js';",
        "import { CAUSEWAYS, EDGE, LOTS, QUAY, QUAY_ROAD, STAGES, STRAND } from './quay.js';",
    ),
    ("import { AT_THE_DOORS, fromTower, PLOTS,", "import { AT_THE_DOORS, fromTower, LANTERNS, PLOTS,"),
    (
        "import { domedHall }",
        "import { standDoorLanterns } from 'roamwright/geometry/towns/before-doors.js';\nimport { cargoLot } from 'roamwright/geometry/towns/cargo-lot.js';\nimport { domedHall }",
    ),
    (
        "  TIMBER = [0x8a7a66,",
        "  DOORS = [0x6e5842, 0x5d4936, 0x7a4a38, 0x4c5a50, 0x55606a, 0x82694c], // of its doors: oiled, or painted once\n  TIMBER = [0x8a7a66,",
    ),
    (
        "lit: 0.3, bare: true, courses: pickR(chance, COURSES) }",
        "lit: 0.5, bare: true, courses: pickR(chance, COURSES), leaf: pickR(chance, DOORS), wood: pickR(chance, TIMBER) }",
    ),
    ("        lit: 0.55,", "        lit: 0.7,"),
    (
        """  strewGround(siteAt, {
    ...SHORE,
    stones: { ...SHORE.stones, beside: { line: QUAY.line, side: 0, to: SHORE.stones.to } },
    groundAt: ground,
    but: (x, z) => outsideWall(x, z) < 2 || ground(x, z) < 0.25 || nearestOnRoads(CAUSEWAYS, x, z).away < 1.5,
    seed: seed + 5,
  });
""",
        """  const isPaved = (x, z) => outsideWall(x, z) < 2 || nearestOnRoads([...CAUSEWAYS, QUAY_ROAD], x, z).away < 1.7;
  strewGround(siteAt, {
    ...SHORE,
    stones: { ...SHORE.stones, beside: { line: QUAY.line, side: 0, to: SHORE.stones.to } },
    groundAt: ground,
    but: (x, z) => ground(x, z) < 0.25 || isPaved(x, z),
    seed: seed + 5,
  });
  strewGround(siteAt, { stones: { ...SHORE.edge, beside: { line: EDGE, side: 0, to: SHORE.edge.to } }, groundAt: ground, but: isPaved, seed: seed + 6 });
  for (const { x, z, yaw, ...lot } of LOTS)
    stand(cargoLot(siteAt(x, z), { at: new Matrix4().makeRotationY(yaw).setPosition(x, ground(x, z), z), detail: 1, seed: Math.round(x * 7 + z), ...lot })); // prettier-ignore
""",
    ),
    (
        "for (const { thing, x, z, yaw, words, wide, deep } of [...STANDING_ABOUT, ...AT_THE_DOORS]) {",
        "standDoorLanterns(LANTERNS, siteAt, { groundAt: ground });\n  for (const { thing, x, z, yaw } of STRAND) standOnGround(siteAt(x, z), thing, { x, y: ground(x, z), z, yaw });\n  for (const { thing, x, z, yaw, words, wide, deep } of [...STANDING_ABOUT, ...AT_THE_DOORS]) {",
    ),
)
ed(
    X + "world.js",
    ("    ...CAUSEWAYS,\n", "    ...CAUSEWAYS,\n    QUAY_ROAD,\n"),
    ("import { BEACH, CAUSEWAYS, ON_THE_QUAY, QUAY } from", "import { BEACH, CAUSEWAYS, ON_THE_QUAY, QUAY, QUAY_ROAD } from"),
    ("import { openForTrees } from", "import { LANTERNS, openForTrees } from"),
    ("import { LANES, name,", "import { EVENING, LANES, LANTERN_LIGHT, name,"),
    (
        "  stuffs: { looks: { rubble: { scale: 0.72 } } }, // stones that a man can lift",
        "  stuffs: { age: 0.3, looks: { rubble: { tex: 'limed rubble', scale: 0.72 } } }, // stones that a man can lift, in the pale lime of the Genoese",
    ),
    (
        "  ...{ houses: false, lamps: false },",
        "  houses: false,\n  lamps: { ...LANTERN_LIGHT, list: LANTERNS, posts: false },\n  picture: { post: { adaptationStrength: 0.45, maxExposureStops: 1.1 } }, // the eye opens as the light goes",
    ),
    ("sky: { hour: 16.7, dayMinutes: 48, sees: 4200 },", "sky: { hour: 16.7, dayMinutes: 48, sees: 4200, palette: EVENING },"),
)
ed(X + "people.js", ("  INK = 0x1c1a1b,", "  INK = 0x2a272b,"))
