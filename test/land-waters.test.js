import assert from 'node:assert/strict';
import test from 'node:test';
import { createClearings, createLineClearings, createRainRule, ellipticalCover, firstEllipseAt } from '../geometry/land/land-clearings.js';
import { layBack } from '../geometry/land/erosion.js';
import { createLandWaters } from '../geometry/land/land-waters.js';
import { LAND_WATERS_SHAPE } from '../geometry/land/land-waters-shape.js';
import { nearestPathPoint } from '../geometry/ground/path-field.js';
import { riverWalls } from '../geometry/towns/river-walls.js';
import { FALL_POOL, poolBank, poolReach } from '../geometry/land/fall-pool.js';
import { streamGeometry } from '../geometry/land/stream.js';
import { fallReaches } from '../geometry/land/waterfall.js';
import { createNoise } from '../math/numbers/noise.js';

const { vnoise } = createNoise(21);
const blank = () => ({ wet: 0, silt: 0, mud: 0, water: 0 });
// A river from the hills at (0, 0) east to the sea at (2000, 0), forded at (1000, 0); a lake and a pit lake to its south.
const river = {
    pts: [
      [0, 0],
      [700, 30],
      [1300, -30],
      [2000, 0],
    ],
    level: [30, 0],
    width: 20,
    depth: 2,
    ford: 'ford',
  },
  lake = { id: 'mere', x: 600, z: 900, rx: 150, rz: 100, level: 14, depth: 5 },
  pit = {
    id: 'pit',
    x: 1500,
    z: 900,
    rx: 80,
    rz: 60,
    level: 4,
    depth: 6,
    pit: true,
    silt: true,
    reeds: true,
    shelves: [{ x: 1500, z: 900, r: 10, y: 5 }],
  },
  stream = {
    pts: [
      [600, 400],
      [600, 700],
      [600, 830],
    ],
    level: [20, 14],
    width: 8,
    depth: 1,
    into: 'mere',
    ford: 'ford',
  };
function waters(site = blank(), options = {}) {
  const made = createLandWaters({ vnoise, site, ...options });
  made.layOut({ rivers: [river, stream], lakes: [lake, pit], sea: 0, places: { ford: { x: 1000, z: 0 } } });
  return made;
}
// The place on the river's line nearest (x, 0): its line is smoothed, so it is looked for across the valley.
function acrossRiver(made, x, h) {
  let lowest = Infinity,
    at = 0;
  for (let z = -60; z <= 60; z += 0.5) {
    const cut = made.carve(x, z, h);
    if (cut < lowest) [lowest, at] = [cut, z];
  }
  return { lowest, at };
}

test("a river is cut under its water's level, and the land beyond its valley is left", () => {
  const site = blank(),
    made = waters(site),
    [channel] = made.channels,
    { lowest, at } = acrossRiver(made, 500, 40);
  assert.ok(channel.level(0) === 30 && channel.level(1) === 0, 'its level falls from its source to its mouth');
  assert.ok(channel.level(0.25) - channel.level(0.5) > channel.level(0.5) - channel.level(0.75), 'steeper where it leaves the hills');
  made.carve(500, at, 40);
  assert.ok(site.water < 30 && site.water > 10, 'the place knows whose water lies there');
  assert.ok(Math.abs(site.water - lowest - river.depth) < 0.05, `its bed lies its depth under the water (${lowest} under ${site.water})`);
  assert.equal(site.wet, 1);
  assert.equal(made.carve(300, at - 300, 40), 40);
  assert.equal(site.water, 0, "beyond the valley the water is the sea's");
  assert.equal(made.found.lake, -Infinity);
});

test("a river's damp green thins out toward its mouth, with no line across it where the sea takes its channel over", () => {
  const site = blank(),
    made = waters(site);
  let last = 1;
  for (let x = 1500; x <= 1990; x += 4) {
    made.carve(x, acrossRiver(made, x, 2).at, 2);
    assert.ok(site.wet <= last + 1e-6 && last - site.wet < 0.12, `by degrees (${site.wet} after ${last} at ${x})`);
    last = site.wet;
  }
  assert.equal(last, 0, 'and none is left at the mouth');
});

test("a river come down nearly to the sea's level over deep water is handed over to the sea's water as it comes", () => {
  const { atSea } = LAND_WATERS_SHAPE,
    // opened to the sea only near its mouth, where it has come down nearly to the sea's level, and its floor let down to its depth
    deep = { mouth: [20, 120], overSea: -5 },
    site = blank(),
    shareAt = (shape, x) => {
      const made = waters(site, { shape });
      made.carve(x, acrossRiver(made, x, 40).at, 40);
      return site.toSea;
    },
    [channel] = waters(blank(), { shape: deep }).channels;
  assert.ok(channel.level(0.95) < atSea.level[1] && channel.level(0.98) < atSea.level[0], 'it comes down to the sea');
  assert.equal(shareAt(deep, 1500), 0, 'upstream its water is its own');
  let last = 0;
  for (let x = 1840; x <= 1930; x += 10) {
    const share = shareAt(deep, x);
    assert.ok(share >= last, `handed over by degrees, never back (${share} at ${x})`);
    last = share;
  }
  assert.ok(last > 0.99, `by its mouth its water is the sea's (${last})`);
  // across its channel, where its water thins out over the rising bank, it stays the river's own
  const made = waters(site, { shape: deep }),
    mid = acrossRiver(made, 1920, 40).at;
  let edge = null;
  for (let dz = 0; dz < 40 && edge === null; dz += 0.25) {
    const h = made.carve(1920, mid + dz, 40);
    if (site.water > 0 && site.water - h < atSea.deep[0]) edge = site.toSea;
  }
  assert.equal(edge, 0, "at the channel's edge, over the thinnest of its water, its water is its own");
  let bank = 0;
  for (let dz = 0; dz < 60; dz += 0.25) {
    made.carve(1920, mid + dz, 40);
    if (site.riverWater > -Infinity) bank = site.toSea;
  }
  assert.ok(bank > 0.9, `and its dry bank is the land's again before the river lets go of it (${bank})`);
  waters(site, { shape: deep }).carve(1500, 300, 40);
  assert.equal(site.toSea, 0, "and away from it the place's record is cleared");
});

test('where the land lies lower than its bank a river runs on a levee of its own silt', () => {
  const site = blank(),
    made = waters(site),
    { at } = acrossRiver(made, 500, 3);
  made.carve(500, at, 3);
  const bank = site.water + 0.9,
    beside = made.carve(500, at + 10 + 14, 3);
  assert.ok(bank > 10, 'the river comes down from the hills over land that lies low');
  assert.ok(beside > bank - 0.6, `the ground beside the channel stands at its bank (${beside} of ${bank}), over the low land`);
  assert.ok(made.carve(500, at + LAND_WATERS_SHAPE.reach - 25, 3) < 4, 'and falls away to the land');
});

test('a river shallows at its ford, and runs on into the sea past its mouth', () => {
  const site = blank(),
    made = waters(site),
    [channel] = made.channels,
    // metres of water in the channel's deepest place across it at x
    deep = x => {
      const { lowest, at } = acrossRiver(made, x, 40);
      made.carve(x, at, 40);
      return site.water - lowest;
    };
  assert.ok(deep(1000) > 0.2 && deep(1000) < 0.9, `a ford is waded (${deep(1000)})`);
  assert.ok(deep(700) > 1.5, `the channel upstream of it is not (${deep(700)})`);
  assert.ok(channel.line.at(-1)[0] > 2000 + LAND_WATERS_SHAPE.pastMouth - 45, 'its line is drawn on past its mouth');
  // a beach or bar across its mouth is cut through to under the sea, so none stands across it; but where the sea's floor already
  // lies deeper than a ford its channel ends: no trench is cut on into the shallows
  const { fordDepth: bar, mouthEase } = LAND_WATERS_SHAPE;
  assert.ok(acrossRiver(made, 2000 + mouthEase + 40, 1).lowest <= -bar + 1e-9, 'a bar past its mouth is cut through');
  assert.ok(acrossRiver(made, 2000 + mouthEase + 40, 1).lowest > -bar - 0.01, 'to a little under the sea, not to its bed');
  for (const h of [-bar, -1, -3]) assert.equal(acrossRiver(made, 2000 + mouthEase + 40, h).lowest, h, `the sea's floor at ${h} m is left`);
  // and from its mouth its floor rises to that over mouthEase metres, never a step
  let last = -Infinity;
  for (let x = 2000; x <= 2000 + mouthEase + 20; x += 10) {
    const { lowest } = acrossRiver(made, x, 1);
    assert.ok(lowest >= last - 0.05, `its floor rises past its mouth (${lowest} after ${last} at ${x})`);
    last = Math.max(last, lowest);
  }
  // short of its mouth (before it opens to the sea) its floor stays over the sea, yet never so high that its water runs dry over
  // it as its level comes down
  const short = acrossRiver(made, 2000 - LAND_WATERS_SHAPE.mouth[1] - 40, 40);
  made.carve(2000 - LAND_WATERS_SHAPE.mouth[1] - 40, short.at, 40);
  const { fordDepth } = LAND_WATERS_SHAPE;
  assert.ok(
    short.lowest > Math.min(0.39, site.water - fordDepth - 0.01),
    `short of its mouth its floor stays over the sea (${short.lowest})`,
  );
  assert.ok(site.water - short.lowest > fordDepth - 0.01, `with water over it (${site.water} over ${short.lowest})`);
  assert.ok(made.channels[1].line.at(-1)[1] < 835, 'a river into a lake ends there');
  // out at the far end of the cut, farther from the mouth than it opens by distance, the sea's floor is left as it lies: no
  // bank of the river is raised out of the sea as a bar
  for (let x = 2000 + LAND_WATERS_SHAPE.mouth[1]; x <= 2000 + LAND_WATERS_SHAPE.pastMouth + 180; x += 20)
    for (const z of [-120, -60, 0, 60, 120]) assert.ok(made.carve(x, z, -15) <= -15, `the sea's floor at (${x}, ${z}) is not raised`);
});

test('a lake lies in a basin with a shore, and a river into it is cut into its floor', () => {
  const site = blank(),
    made = waters(site),
    middle = made.carve(600, 900, 30);
  assert.equal(middle, lake.level - lake.depth);
  assert.equal(made.found.lake, lake.level);
  assert.equal(site.water, lake.level);
  assert.equal(site.wet, 1);
  assert.equal(made.carve(600, 1200, 30), 30, 'the land beyond is left');
  assert.equal(made.carve(600, 1200, 3), 3);
  const rim = made.carve(600 + 150 * 1.5, 900, 3);
  assert.ok(rim > 3 && rim <= lake.level + 1.2, `low ground round it is raised to hold the water (${rim})`);
  assert.ok(made.watersideAt(600 + 150 * 1.1, 900) > 0.8 && made.watersideAt(600, 1300) === 0);
  assert.ok(made.watersideAt(500, 12) > 0.9, "a river's banks are waterside too");
});

test('a lake in a pit has a beach on the floor, a shelf, silt and mud, and never raises the ground', () => {
  const site = blank(),
    made = waters(site, { mudAt: (k, x, z, h) => (h < k.level ? 0.75 : 0) });
  assert.equal(made.carve(1500, 900, 30), 5, 'a shelf its water leaves dry');
  assert.ok(made.carve(1530, 900, 30) < pit.level - 2, 'deep water beside it');
  assert.equal(site.mud, 0.75, "the land's own rule says where the reeds' mud lies");
  assert.equal(site.water, pit.level);
  // on the pit's floor, a little over the water, a beach runs down to it; a wall that stands higher is left standing at the water
  const beach = made.carve(1500 + 80 * 1.15, 900, 6);
  assert.ok(beach > pit.level && beach < 6, `a beach round the water (${beach})`);
  assert.equal(made.carve(1500 + 80 * 1.15, 900, 30), 30);
  let silted = 0;
  for (let x = 1560; x < 1620; x += 1) {
    made.carve(x, 900, 6);
    silted = Math.max(silted, site.silt);
  }
  assert.ok(silted > 0.5, `silt is washed up the beach (${silted})`);
  for (const h of [30, 2, -3]) for (let x = 1380; x < 1720; x += 17) assert.ok(made.carve(x, 900, h) <= h);
  assert.equal(createLandWaters({ vnoise, site: blank() }).carve(0, 0, 9), 9, 'a land with no waters laid out is left as it is');
});

test('a river with no ford stays deep and never reads a missing ford', () => {
  const site = blank(),
    made = createLandWaters({ vnoise, site });
  made.layOut({ rivers: [{ ...river, ford: undefined }], lakes: [], sea: 0 });
  const [channel] = made.channels,
    { lowest, at } = acrossRiver(made, 1000, 40);
  assert.deepEqual(channel.fords, []);
  made.carve(1000, at, 40);
  assert.ok(site.water - lowest > 1.5, `the channel without a ford keeps its full depth (${site.water - lowest})`);
});

test("a river's bank is so many metres off, within the reach asked", () => {
  const made = waters(),
    { at } = acrossRiver(made, 500, 40);
  assert.ok(Math.abs(made.bankDistance(500, at + 110, 600) - 100) < 8, 'from its middle, less half its width');
  assert.ok(Math.abs(made.bankDistance(500, at + 160, 600) - made.bankDistance(500, at + 110, 600) - 50) < 1);
  assert.equal(made.bankDistance(500, at + 110, 80), Infinity);
});

test('what spreads over a land keeps off its clearings', () => {
  const clearings = createClearings();
  assert.equal(clearings.clearOf(0, 0), 1, 'no clearings, all clear');
  clearings.set([
    [100, 0, 50],
    [400, 0, 10],
  ]);
  assert.equal(clearings.clearOf(100, 20), 0);
  assert.equal(clearings.clearOf(100, 50 + 80), 1);
  assert.equal(clearings.clearOf(100, 50 + 40), 0.5);
  assert.equal(clearings.clearOf(405, 0), 0);
  assert.equal(createClearings({ fade: 10 }).clearOf(0, 0), 1);
  clearings.set([]);
  assert.equal(clearings.clearOf(100, 20), 1, 'a new list takes the place of the old');
});

test('rain wears only high ground, back from shore, rivers, the edge, the clearings and what a land keeps', () => {
  const clearings = createClearings(),
    square = { x0: -800, z0: -800, size: 1600 },
    wearsOn = createRainRule({ clearings, keeps: ['town'] }),
    wears = (x, z, height, found, edge, town) => wearsOn(x, z, height, { ...found, town }, { ...square, x0: -edge }),
    hill = { relief: 40, shore: 900, water: 0, riverD: 500 };
  assert.equal(wears(0, 0, 60, hill, 800, 0), 1);
  assert.equal(wears(0, 0, 60, { ...hill, relief: 0.5 }, 800, 0), 0, 'the plain is left');
  assert.equal(wears(0, 0, 60, { ...hill, shore: 30 }, 800, 0), 0);
  assert.equal(wears(0, 0, 60, { ...hill, riverD: 20 }, 800, 0), 0);
  assert.equal(wears(0, 0, 3, hill, 800, 0), 0, 'ground barely over its water');
  assert.equal(wears(0, 0, 60, hill, 10, 0), 0, "at the land's edge");
  assert.equal(wears(0, 0, 60, hill, 800, 0.4), 0, 'a town, a field, sand');
  const partly = wears(0, 0, 60, { ...hill, relief: 6 }, 800, 0.1);
  assert.ok(partly > 0 && partly < 1);
  clearings.set([[0, 0, 100]]);
  assert.equal(wears(0, 0, 60, hill, 800, 0), 0, 'in a clearing');
  assert.equal(createRainRule({ clearings: createClearings(), reach: { over: 80 } })(0, 0, 60, hill, square), 0);
});

test('a road, its bank and its ditches are laid back as they were built, and the wear beside them stays', () => {
  const roads = createLineClearings(),
    width = 41,
    grid = { x0: 0, z0: -100, spacing: 5 },
    laidOut = Float32Array.from({ length: width * width }, () => 60),
    worn = laidOut.map(height => height - 4),
    at = z => worn[((z - grid.z0) / grid.spacing) * width + 20];
  layBack(worn, laidOut, width, grid, roads.clearOf);
  assert.equal(at(0), 56, 'no road, all worn');
  roads.set([{ line: [[0, 0], [600, 0]], clear: 31 }, { line: [[0, 80], [600, 80]], clear: 10 }, { line: [[0, 0]], clear: 500 }]); // prettier-ignore
  layBack(worn, laidOut, width, grid, roads.clearOf);
  for (const z of [0, 5, -20, 30, 75, 90]) assert.equal(at(z), 60, `${z} m`);
  assert.ok(at(-40) > 56 && at(-40) < 60, 'the gully runs out before the bank, not in a step');
  assert.equal(at(-55), 56);
});
test('a river two roads cross is waded at both of its fords', () => {
  const site = blank(),
    made = createLandWaters({ vnoise, site });
  made.layOut({
    rivers: [{ ...river, ford: ['upper', 'lower'] }],
    lakes: [],
    sea: 0,
    places: { upper: { x: 700, z: 30 }, lower: { x: 1300, z: -30 } },
  });
  const deep = x => {
    const { lowest, at } = acrossRiver(made, x, 40);
    made.carve(x, at, 40);
    return site.water - lowest;
  };
  assert.ok(deep(700) < 0.9 && deep(1300) < 0.9, `both fords are waded (${deep(700)}, ${deep(1300)})`);
  assert.ok(deep(1000) > 1.5, `the channel between them is not (${deep(1000)})`);
});

// The same river in a chasm: its rim 24 m over its water, its walls 8 m from the water's edge to the rim, over a 300 m shoulder.
function gorgeWaters(site = blank(), gorge = {}) {
  const made = createLandWaters({ vnoise, site });
  made.layOut({
    rivers: [{ ...river, gorge: { rim: 24, walls: 8, shoulder: 300, ...gorge } }],
    lakes: [],
    sea: 0,
    places: { ford: { x: 1000, z: 0 } },
  });
  return made;
}

test('a river in a gorge runs deep under a tableland, between sheer walls, and is never forded', () => {
  const site = blank(),
    made = gorgeWaters(site),
    [channel] = made.channels,
    { lowest } = acrossRiver(made, 500, 6),
    // the middle of its flat bed, which acrossRiver finds the first point of
    bed = [];
  for (let z = -60; z <= 60; z += 0.25) if (made.carve(500, z, 6) <= lowest + 0.01) bed.push(z);
  const at = (bed[0] + bed.at(-1)) / 2;
  made.carve(500, at, 6);
  const water = site.water,
    hw = river.width / 2;
  assert.ok(Math.abs(water - lowest - river.depth) < 0.05, `its bed lies its depth under its water (${lowest} under ${water})`);
  const rim = made.carve(500, at + hw + 8 + 2, 6);
  assert.ok(rim > water + 23, `the land beside it is raised to the rim (${rim} over water at ${water})`);
  const wallFoot = made.carve(500, at + hw + 1, 6),
    wallTop = made.carve(500, at + hw + 7, 6);
  assert.ok(wallTop - wallFoot > 15, `its walls are sheer: ${wallTop - wallFoot} m over 6 m`);
  assert.ok(made.carve(500, at + hw + 8 + 300 + 20, 6) === 6, 'past its shoulder the land is its own');
  assert.equal(channel.fords.length, 0, 'it has no ford');
  const { lowest: atFord } = acrossRiver(made, 1000, 6);
  made.carve(1000, acrossRiver(made, 1000, 6).at, 6);
  assert.ok(site.water - atFord > river.depth - 0.1, 'and is as deep where a road would have waded it');
  // where the land stands higher than the rim (hills), the walls climb on as steep rock instead of a broad valley
  const high = made.carve(500, at + hw + 8 + 20, 80);
  assert.ok(high > water + 24 && high < 80, `through hills it is a steep cleft (${high})`);
  // the sea's floor is never raised: the tableland meets the sea in a cliff
  assert.ok(made.carve(1900, 200, -3) <= -3, 'the sea beside its mouth is left as it is');
  assert.ok(made.watersideAt(500, at + hw + 30) === 0, 'its rim is no riverside');
  // the place's record says how far it lies inside the chasm, for a world's bare rock
  made.carve(500, at + hw + 4, 6);
  assert.equal(site.chasm, 1, 'its walls are the chasm');
  made.carve(500, at + hw + 8 + 20, 6);
  assert.equal(site.chasm, 0, 'its rim past the lip is not');
});

test("a gorge's own shore says how wide a strand its sea cliff leaves", () => {
  // land 0.6 m over the sea, 60 m north of the line near its mouth: on the default shore a strand, hardly raised
  const strand = gorgeWaters().carve(1900, -60, 0.6),
    narrow = gorgeWaters(blank(), { shore: [0.1, 0.5] }).carve(1900, -60, 0.6);
  assert.ok(strand < 0.6 + 8, `the default leaves it low (${strand})`);
  assert.ok(narrow > 0.6 + 18, `a narrow shore raises it toward the rim, so the cliff stands at the water (${narrow})`);
  assert.ok(gorgeWaters(blank(), { shore: [0.1, 0.5] }).carve(1900, -60, 0.05) <= 0.05, "the water's edge itself is left");
  assert.equal(gorgeWaters(blank(), { shore: LAND_WATERS_SHAPE.gorgeShore }).carve(1900, -60, 0.6), strand, 'the default is the shape');
});

test("a gorge's walls run either side of its line with its water on their left, and its level is read along them", () => {
  const made = gorgeWaters(),
    [channel] = made.channels,
    [near, far] = riverWalls(channel, 12),
    left = ([ax, az], [bx, bz]) => [(bz - az) / Math.hypot(bx - ax, bz - az), -(bx - ax) / Math.hypot(bx - ax, bz - az)];
  assert.ok(near.length > 10 && near.length === far.length, 'one point of each wall for each of the line to its mouth');
  for (const wall of [near, far]) {
    const i = Math.floor(wall.length / 2),
      [sx, sz] = left(wall[i], wall[i + 1]),
      probe = [wall[i][0] + sx * 12, wall[i][1] + sz * 12];
    let d = Infinity;
    for (const [x, z] of channel.line) d = Math.min(d, Math.hypot(x - probe[0], z - probe[1]));
    assert.ok(d < 4, `the water lies on the wall's left (${d} m from the line)`);
  }
  assert.ok(Math.abs(made.levelAt(channel, 0, 0) - 30) < 0.5 && made.levelAt(channel, 2000, 30) < 1, 'its level falls along it');
});

test('a river with two drops crosses a shelf and enters the lake at its own level', () => {
  const water = createLandWaters({ vnoise, site: blank() });
  const shelves = [{ x: lake.x + 104, z: lake.z, y: 18, r: 9 }];
  water.layOut({
    rivers: [
      {
        ...stream,
        marks: [
          [0.2, 19],
          [0.24, 17],
          [0.6, 17],
          [0.66, 14],
        ],
      },
    ],
    lakes: [{ ...lake, shelves }],
    sea: 0,
    fordOf: () => [],
  });
  const level = water.channels[0].level;
  assert.deepEqual([0, 0.2, 0.22, 0.4, 0.63, 1].map(level), [20, 19, 18, 17, 15.5, 14]);
  assert.ok(water.carve(shelves[0].x, shelves[0].z, 30) > lake.level);
  water.layOut({ rivers: [], lakes: [{ ...lake, shelves }], sea: 0, fordOf: () => [] });
  assert.equal(water.carve(shelves[0].x, shelves[0].z, 30), shelves[0].y);
  assert.ok(water.carve(lake.x + 60, lake.z, 30) < lake.level);
});

test('raised banks taper towards an alluvial inlet', () => {
  const bank = inletRise => {
    const water = createLandWaters({ vnoise, site: blank() });
    water.layOut({ rivers: [{ ...stream, inletRise, ford: undefined }], lakes: [], sea: 0 });
    return z => water.carve(620, z, 2);
  };
  const ordinary = bank(undefined),
    inlet = bank(5);
  assert.equal(inlet(405), ordinary(405));
  assert.ok(inlet(730) < ordinary(730));
  assert.ok(inlet(825) < ordinary(825) - 10);
});

test('overlapping ellipses retain the strongest cover in their soft margins', () => {
  const patches = [
    { x: 0, z: 0, rx: 10, rz: 2 },
    { x: 12, z: 0, rx: 6, rz: 4 },
  ];
  assert.equal(ellipticalCover(patches, 40, 2, 0.5, 1), 0);
  assert.equal(ellipticalCover(patches, 10, 0, 0.5, 1), 1);
  assert.equal(ellipticalCover(patches, 0, 1.5, 0.5, 1), 0.5);
});

test('a variable ellipse boundary is sampled once for overlapping candidates', () => {
  const first = { x: 0, z: 0, rx: 2, rz: 1 };
  const second = { x: 1, z: 0, rx: 4, rz: 2 };
  const patches = [first, second];
  let samples = 0;
  const radius = () => {
    samples++;
    return 0.65;
  };
  assert.equal(firstEllipseAt(patches, 100, 100, 1, radius), undefined);
  assert.equal(samples, 0);
  assert.equal(firstEllipseAt(patches, 1.5, 0, 1, radius), second);
  assert.equal(samples, 1);
  assert.equal(firstEllipseAt(patches, 0, 0, 1), first);
  assert.equal(firstEllipseAt([first], 2, 0, 1), undefined);
});

test('a stream with a narrow valley leaves the cliffs beside it standing', () => {
  const narrow = { ...river, valley: 40 },
    site = blank(),
    made = createLandWaters({ vnoise, site });
  made.layOut({ rivers: [narrow], lakes: [], sea: 0, places: { ford: { x: 1000, z: 0 } } });
  const broad = waters(blank());
  const { at } = acrossRiver(made, 500, 120);
  assert.ok(made.carve(500, at, 120) < 30, 'its channel is cut');
  assert.equal(made.carve(500, at + 45, 120), 120, 'a cliff 45 m off is left whole');
  assert.ok(broad.carve(500, at + 45, 120) < 120, 'where a broad valley would cut it back');
  made.carve(500, at + 30, 20);
  assert.ok(site.wet < 0.5, 'its damp ground stays in its valley');
});

test("a river's dry bank is one side of one stretch of it, and only near it", () => {
  const made = createLandWaters({ vnoise, site: blank() });
  // the river runs toward +x: its right bank, looking downstream, lies toward +z
  made.layOut({ rivers: [{ ...river, dryBank: { side: 1, t: [0.2, 0.5] } }], lakes: [], sea: 0 });
  assert.equal(made.onDryBank(700, 260, 600), true, 'its right bank on the stretch is dry');
  assert.equal(made.onDryBank(700, -200, 600), false, 'its other bank is not');
  assert.equal(made.onDryBank(1800, 260, 600), false, 'nor its right bank past the stretch');
  assert.equal(made.onDryBank(700, 900, 600), false, 'nor a place beyond the reach');
  made.layOut({ rivers: [river], lakes: [], sea: 0 });
  assert.equal(made.onDryBank(700, 260, 600), false, 'a river without one has no dry bank');
});

test('a steep river winds through a valley without a step where its reaches meet, and a river of the plain is left as it is', () => {
  // two reaches side by side, 160 m apart, joined by a bend: the water of one stands far over the other's
  const NARROW = [[0, 0], [250, 5], [500, 0], [580, 80], [500, 160], [250, 155], [0, 160]], // prettier-ignore
    WIDE = [[0, 0], [600, 0], [820, 20], [820, 130], [680, 190], [820, 250], [820, 360], [600, 378], [0, 378]]; // prettier-ignore
  const winding = (fall, shape, more) => {
    const made = createLandWaters({ vnoise, site: blank(), shape });
    made.layOut({
      rivers: [{ pts: NARROW, level: [40 + fall, 40], width: 20, depth: 2, into: 'none', ...more }], // prettier-ignore
      lakes: [],
      sea: 0,
      fordOf: () => [],
    });
    return made;
  };
  // the most the ground rises or falls in 2 m across the line halfway between the reaches
  const step = made => {
    let most = 0;
    for (let x = 60; x < 420; x += 6)
      for (let z = 66; z < 94; z += 2) most = Math.max(most, Math.abs(made.carve(x, z, 90) - made.carve(x, z + 2, 90)));
    return most;
  };
  // how much of the valley is left just within its reach: the ground there against the land's own, 90 m
  const beside = { d: 0 },
    rimStep = (made, x, z) => {
      const [channel] = made.channels;
      if (!nearestPathPoint(channel, x, z, channel.reach, beside) || beside.d < channel.reach - 2) return 0;
      return made.carve(x, z, 90) - 90;
    };
  const cut = winding(60, { bendStep: Infinity }),
    eased = winding(60);
  assert.ok(step(cut) > 4, `by its nearest water alone the valley steps ${step(cut)} m`);
  assert.ok(step(eased) < step(cut) / 4, `eased it falls ${step(eased)} m in two metres at the most`);
  // nor does it end in one where the valley does, between two reaches whose valleys only just meet
  const wide = winding(60, {}, { pts: WIDE });
  assert.ok(wide.channels[0].easing);
  let rim = 0;
  for (let x = 40; x < 600; x += 5) for (let z = 170; z < 208; z += 0.5) rim = Math.max(rim, Math.abs(rimStep(wide, x, z)));
  assert.ok(rim < 0.6, `at its rim the valley steps ${rim} m`);
  // into the sea its cut runs on past its mouth, and the ground has a height all the way
  const toSea = createLandWaters({ vnoise, site: blank() });
  toSea.layOut({
    rivers: [{ pts: NARROW, level: [60, 0], width: 20, depth: 2 }], // prettier-ignore
    lakes: [],
    sea: 0,
    fordOf: () => [],
  });
  assert.ok(toSea.channels[0].easing);
  for (let x = -600; x < 800; x += 7) for (let z = -230; z < 390; z += 7) assert.ok(Number.isFinite(toSea.carve(x, z, 3)), `${x} ${z}`);
  const plain = winding(1.5),
    asNearest = winding(1.5, { bendStep: Infinity });
  assert.equal(plain.channels[0].easing, null);
  assert.equal(winding(60, {}, { sheer: true }).channels[0].easing, null, 'nor is one whose falls stand in sheer rock');
  for (let x = 0; x < 500; x += 37) for (let z = -100; z < 260; z += 23) assert.equal(plain.carve(x, z, 60), asNearest.carve(x, z, 60));
});

test('a river that steps down eases the step over its valley side in ledges of rock and holds its water at the lip', () => {
  // a river level at 100 m to a brink at x 500, then 60 m lower beyond it, across land that slopes down with it
  const falls = (stepEase, site = blank()) => {
    const made = createLandWaters({ vnoise, site });
    made.layOut({
      rivers: [
        {
          pts: [
            [0, 0],
            [500, 0],
            [1000, 0],
          ],
          level: [100, 30],
          marks: [
            [0.5, 100],
            [0.51, 40],
          ],
          width: 20,
          depth: 2,
          into: 'none',
          stepEase,
        },
      ],
      lakes: [],
      sea: 0,
      fordOf: () => [],
    });
    return made;
  };
  const land = x => 120 - x * 0.12; // above the water everywhere but just past the brink
  const wall = made => {
    // the steepest the valley side falls along the river 80 m from it, across the brink
    let steepest = 0;
    for (let x = 400; x < 640; x += 2) steepest = Math.max(steepest, made.carve(x, 80, land(x)) - made.carve(x + 2, 80, land(x + 2)));
    return steepest / 2;
  };
  const sheer = falls(false),
    eased = falls(true);
  assert.ok(wall(sheer) > 2, `a step straight across the valley (${wall(sheer)})`);
  assert.ok(wall(eased) < wall(sheer) / 3, `eased: ${wall(eased)} against ${wall(sheer)}`);
  // the bank beside the water above the brink stands over the water, so the lip holds it
  for (let x = 470; x <= 498; x += 4) assert.ok(eased.carve(x, 14, land(x)) > 100, `bank at ${x}`);
  // and the eased side is broken rock: ledges, with level benches between them, not one smooth slope
  let benches = 0,
    run = 0;
  for (let x = 480; x < 580; x += 2) {
    const level = Math.abs(eased.carve(x, 80, land(x)) - eased.carve(x + 2, 80, land(x + 2))) < 0.3;
    run = level ? run + 1 : 0;
    if (run === 3) benches++;
  }
  assert.ok(benches >= 2, `benches on the eased side: ${benches}`);
});

test('where rivers join or cross, no bank or levee of one fills the bed of another, whichever is cut first', () => {
  // over low land a river runs east to the sea on a levee of its own silt; a branch leaves its line at x 1300 for the sea to the
  // south-east, as a delta's arm does, and a cut crosses it at x 800 from north to south at its level there
  const main = {
      id: 'river',
      pts: [
        [0, 0],
        [700, 20],
        [1300, 0],
        [2000, 0],
      ],
      level: [30, 0],
      width: 28,
      depth: 3,
    },
    made = createLandWaters({ vnoise, site: blank() }),
    at = (c, t) => {
      const i = Math.min(c.n - 1, Math.round(t * (c.n - 1)));
      return c.line[i];
    };
  made.layOut({ rivers: [main], lakes: [], sea: 0 });
  const [laid] = made.channels,
    levelOn = (x, z) => made.levelAt(laid, x, z),
    [jx, jz] = at(laid, 1300 / 2000),
    [cx, cz] = at(laid, 800 / 2000),
    branch = {
      id: 'branch',
      pts: [
        [jx, jz],
        [jx + 200, jz + 120],
        [jx + 500, jz + 300],
        [jx + 800, jz + 400],
      ],
      level: [levelOn(jx, jz), 0],
      width: 18,
      depth: 2,
    },
    cross = {
      id: 'cut',
      pts: [
        [cx, cz - 400],
        [cx, cz],
        [cx, cz + 400],
      ],
      level: [levelOn(cx, cz) + 0.4, levelOn(cx, cz) - 0.4],
      width: 12,
      depth: 1.5,
      into: 'none',
    },
    land = 1; // lower than every bank, so each river raises a levee beside it
  for (const rivers of [
    [main, branch, cross],
    [cross, branch, main],
  ]) {
    made.layOut({ rivers, lakes: [], sea: 0 });
    for (const c of made.channels) {
      const last = Math.floor(c.mouthT * (c.n - 1)); // to its mouth: past it the sea's water is its own
      for (let i = 0; i <= last; i++) {
        const [x, z] = c.line[i],
          water = c.level(Math.min(1, i / (c.n - 1) / c.mouthT)),
          ground = made.carve(x, z, land);
        assert.ok(ground < water - 0.4, `${c.id}'s bed at ${x}, ${z}: ${ground} under its water at ${water}`);
      }
    }
  }
});

test('a river begins as a spring and dies out on dry land, its bed growing from nothing; a branch leaves its river at full depth', () => {
  const site = blank(),
    waters = createLandWaters({ vnoise, site }),
    land = 32,
    { spring, dying } = LAND_WATERS_SHAPE,
    line = [
      [0, 0],
      [1500, 0],
      [3000, 0],
    ],
    main = { id: 'main', pts: line, level: [30, 28], width: 20, depth: 2, dies: true },
    arm = { id: 'arm', pts: [[1500, 0], [1500, 900], [1500, 1800]], level: [29, 28], width: 12, depth: 2, dies: true }; // prettier-ignore
  waters.layOut({ rivers: [main, arm], lakes: [], sea: 0 });
  const deep = (x, z = 0) => land - waters.carve(x, z, land);
  assert.ok(deep(2) < 0.05, 'no pit at its head');
  assert.ok(deep(spring[0] / 2) > 0.5 && deep(spring[0] / 2) < deep(spring[0] + 20));
  assert.ok(deep(2995) < 0.05, 'nor at its end');
  assert.ok(deep(3000 - dying / 2) > 0.5);
  assert.deepEqual(
    waters.channels.map(c => c.springs),
    [true, false],
  );
  assert.ok(deep(1500, 25) > 2, 'the arm is cut from its first metre');
});

test('under a fall a river lies in a rounded pool, its banks wander below it, and its ribbon fills them', () => {
  const site = blank(),
    made = createLandWaters({ vnoise, site }),
    width = 10;
  // straight south over a step of 30 m, 300 m from its spring, so that a bank that is not straight is the pool's doing
  made.layOut({
    rivers: [
      {
        pts: [
          [0, 0],
          [0, 300],
          [0, 700],
          [0, 1000],
        ],
        level: [60, 24],
        marks: [
          [0.3, 58],
          [0.32, 27],
        ],
        width,
        depth: 1.5,
        valley: 36,
      },
    ],
    lakes: [],
    sea: -100,
    fordOf: () => undefined,
  });
  const [channel] = made.channels,
    [foot] = channel.feet,
    bank = (z, side) => {
      for (let out = 0; out < 40; out += 0.1) if (made.carve(side * out, z, 70) > site.water) return out;
      return 40;
    },
    banks = (from, to, side) => Array.from({ length: Math.floor((to - from) / 2) }, (_, i) => bank(from + i * 2, side)),
    spread = list => Math.max(...list) - Math.min(...list);
  assert.equal(channel.feet.length, 1);
  assert.ok(foot > 300 && foot < 340, `it has one fall, whose foot is where its level says (${foot})`);
  const own = bank(foot + 400, 1);
  for (const side of [-1, 1]) {
    const pool = Math.max(...banks(foot + 4, foot + 24, side));
    assert.ok(pool > own + 1.5, `its pool is wider than the river (${pool} m from its middle, the river ${own})`);
    assert.ok(spread(banks(foot + 36, foot + 90, side)) > 0.8, 'and below it the bank runs in and out');
    assert.ok(spread(banks(foot + 200, foot + 300, side)) < 0.3, 'until the river runs as it did');
  }
  const apart = Array.from({ length: 30 }, (_, i) => bank(foot + 36 + i * 2, 1) - bank(foot + 36 + i * 2, -1));
  assert.ok(spread(apart) > 0.8, 'the one bank not as the other');

  // the ribbon reaches past the water's edge all the way, on both sides
  const { line } = channel,
    levels = line.map((_, i) => channel.level(Math.min(1, i / (line.length - 1) / channel.mouthT))),
    ribbon = streamGeometry(line, width, t => channel.level(Math.min(1, t / channel.mouthT)), levels, {
      banks: { ground: () => -100, reach: 5 },
      falls: fallReaches(line, levels),
    }),
    at = ribbon.getAttribute('position');
  for (let i = 0; i < at.count; i += 9) {
    const past = at.getZ(i) - foot;
    if (past < 6 || past > 120) continue;
    for (const [corner, side] of [
      [i, Math.sign(at.getX(i))],
      [i + 8, Math.sign(at.getX(i + 8))],
    ])
      assert.ok(Math.abs(at.getX(corner)) > bank(at.getZ(corner), side), `${past} m past the foot the water reaches its bank`);
  }
  ribbon.dispose();
});

test("a pool's bank never lies further out than its river's ribbon is told, nor above the fall", () => {
  assert.equal(poolReach(-1, 12), 0);
  assert.equal(poolBank(-1, 12, { x: 3, z: 4, noise: vnoise, channel: 1 }), 0);
  for (const width of [3, 12, 60])
    for (let past = 0; past < 200; past += 3) {
      const reach = poolReach(past, width);
      assert.ok(reach <= FALL_POOL.most + FALL_POOL.wandersMost);
      for (let x = 0; x < 200; x += 37) assert.ok(poolBank(past, width, { x, z: past, noise: vnoise, channel: 1 }) <= reach + 1e-9);
    }
  assert.equal(poolReach(Math.max(FALL_POOL.settles[1], 60 * FALL_POOL.ends) + 1, 60), 0);
});

test('water does not lie behind a bank narrower than the way between two of its ribbon’s vertices', () => {
  // a river 40 m wide whose ribbon reaches 40 m to a side in vertices 10 m apart, with a crest from 25 to 28 m and low land past it
  const ground = (x, z) => {
      const aside = Math.abs(z);
      return aside < 22 ? -2 : aside > 25 && aside < 28 ? 1 : -1;
    },
    points = Array.from({ length: 11 }, (_, i) => [i * 40, 0]),
    geometry = streamGeometry(
      points,
      40,
      () => 0,
      points.map(() => -2),
      { banks: { ground, reach: 20 } },
    ),
    { array } = geometry.attributes.aBank;
  let behind = 0;
  for (let i = 0; i < array.length; i += 4) {
    const [depth, , , aside] = array.slice(i, i + 4);
    if (Math.abs(aside) < 21) assert.ok(depth > 0, 'the river itself is wet');
    if (Math.abs(aside) > 28) {
      behind++;
      assert.ok(depth < 0, `no water ${aside} m aside, behind the bank`);
    }
  }
  assert.ok(behind > 0);
});
