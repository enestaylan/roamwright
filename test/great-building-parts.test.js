/**
 * The parts of a great building and its yard: each stands where it is told, once or many times, by itself or in a recipe, says what stops a
 * visitor and what carries them, and is the same on every visit.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { assemble, definePart, jointAt } from '../geometry/builder/assemble.js';
import { GB } from '../geometry/builder/builder.js';
import { placedPart, stand } from '../geometry/builder/placed-part.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { standingGround } from '../geometry/ground/standing-ground.js';
import { stillFlame } from '../geometry/props/light-parts.js';
import { placedThing } from '../geometry/towns/placed-thing.js';
import { placedTool } from '../geometry/towns/placed-tool.js';
import * as aged from '../geometry/towns/aged-parts.js';
import * as arcades from '../geometry/towns/arcade-parts.js';
import * as walks from '../geometry/towns/boardwalk-parts.js';
import * as basins from '../geometry/towns/basin-parts.js';
import * as belfries from '../geometry/towns/belfry-parts.js';
import * as battered from '../geometry/towns/battered-parts.js';
import * as blind from '../geometry/towns/blind-parts.js';
import * as blocks from '../geometry/towns/block-parts.js';
import { colossusFinger } from '../geometry/towns/colossus-finger.js';
import { hutRanks } from '../geometry/towns/hut-ranks.js';
import { thatchSlope } from '../geometry/towns/thatch-slope.js';
import * as carved from '../geometry/towns/carved-parts.js';
import { coursedTower } from '../geometry/towns/coursed-tower.js';
import * as domes from '../geometry/towns/dome-parts.js';
import * as floors from '../geometry/towns/floor-parts.js';
import * as fallen from '../geometry/towns/fallen-roof.js';
import * as fronts from '../geometry/towns/front-parts.js';
import * as signs from '../geometry/towns/sign-parts.js';
import * as gardens from '../geometry/towns/garden-parts.js';
import * as gates from '../geometry/towns/gate-parts.js';
import { buildHouse } from '../geometry/towns/house-kinds.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { domeRoof, gableRoof } from '../geometry/towns/house-parts.js';
import * as markets from '../geometry/towns/market-parts.js';
import * as refuse from '../geometry/towns/refuse-parts.js';
import * as raked from '../geometry/towns/raked-parts.js';
import * as roughs from '../geometry/towns/rough-parts.js';
import * as roofs from '../geometry/towns/roof-parts.js';
import * as stones from '../geometry/towns/stonework-parts.js';
import { houseAlone, raiseHouses, townStage } from '../geometry/towns/raised-houses.js';
import { townFrame } from '../geometry/towns/town-frame.js';
import { strewBones } from '../geometry/props/remains.js';
import * as masonry from '../geometry/towns/masonry-parts.js';
import * as terraces from '../geometry/towns/terrace-parts.js';
import * as watersides from '../geometry/towns/waterside-parts.js';
import * as cliffs from '../geometry/towns/cliff-parts.js';
import * as marks from '../geometry/towns/wall-marks.js';
import * as woods from '../geometry/towns/woodwork-parts.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { createSetFrame } from '../runtime/loading/lazy-sets.js';
import * as yards from '../geometry/towns/yard-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const near = (a, b, words) => assert.ok(Math.abs(a - b) < 1e-6, `${words}: ${a}, not ${b}`);
const partsOf = module => Object.entries(module).filter(([, part]) => part.takes);

// Builds something into a fresh kit and gives back its joints and all its corners.
function built(build) {
  const kit = houses.kitNew(),
    joints = build(houses.site(kit, { seed: 5 }));
  return { joints, corners: KIT_KEYS.flatMap(kind => [...kit[kind].p]) };
}
const span = (corners, axis) => {
  const along = corners.filter((_, i) => i % 3 === axis);
  return [Math.min(...along), Math.max(...along)];
};

test('a placed part stands once, in a mirrored pair, in a row and wherever a list says', () => {
  const peg = placedPart('peg', { high: [1, 0, 9, 'm'] }, (into, own) => ({
    top: jointAt(own, own.high),
    told: [{ side: own.side, seed: own.seed }],
  }));
  const at = made =>
    [made].flat().map(({ top }) =>
      new Vector3()
        .setFromMatrixPosition(top.at)
        .toArray()
        .map(v => Math.round(v * 1e6) / 1e6 + 0),
    );
  assert.deepEqual(at(peg(null, { aside: 2, up: 1 })), [[2, 1, 1]]);
  assert.deepEqual(at(peg(null, { aside: 2, turn: Math.PI / 2, pair: true })), [
    [3, 0, 0],
    [-3, 0, 0],
  ]);
  assert.deepEqual(at(peg(null, { row: 3, gap: 2, high: 0 })), [
    [-2, 0, 0],
    [0, 0, 0],
    [2, 0, 0],
  ]);
  assert.deepEqual(at(peg(null, { places: [[1, 0, 5], { aside: -1, high: 4 }] })), [
    [1, 0, 6],
    [-1, 0, 4],
  ]);
  assert.deepEqual(at(peg(null, { ahead: 5, ring: 4 })), [
    [0, 0, 6],
    [6, 0, 0],
    [0, 0, -6],
    [-6, 0, 0],
  ]);
  assert.equal(peg(null, { ahead: 5, aside: 1, pair: true, ring: 3 }).length, 6, 'a pair at each place of a ring');
  const seeds = peg(null, { row: 4, seed: 7 }).map(({ told: [{ seed }] }) => seed);
  assert.equal(new Set(seeds).size, 4, 'each has a chance of its own');
  assert.throws(() => peg(null, { rowAlong: 'sideways' }), /A row runs aside, up, ahead/);
  assert.throws(() => peg(null, { places: [{ hihg: 4 }] }), /Did you mean "high"/);
});

test('what stands on a part that is there many times stands on each', () => {
  const foot = placedPart('foot', {}, (into, own) => ({ top: jointAt(own, 1) })),
    cap = definePart('cap', {}, (into, own) => ({ top: jointAt(own, 1) }));
  const { cap: caps, foot: feet } = assemble(new GB(), {
    foot: { part: foot, row: 2, pair: true, aside: 3 },
    cap: { part: cap, on: 'foot.top' },
  });
  assert.equal(feet.length, 4);
  assert.equal(caps.length, 4);
});

// what some of them are told for this
const TOLD = {
  clippedHedge: { bed: 0.2 }, // its plants go to the world's list
  timberFrame: { posts: [-1, 1], rails: [2], braces: [[-1, 0, 1, 2]] },
  carvedBorder: { shape: () => createUnitShapes().rock, tail: 0.6 },
  rakedWalls: { corners: 0 }, // which stone binds a corner goes by where it lies
  fossils: { fits: { wide: 4, high: 3 } }, // the face they stand out of
  tubPlant: { trees: 0 }, // a tree has more corners than a bush
  refuseHeap: { pots: 0, crates: 0, rags: 0 }, // which way each lies is by its own chance
  spoil: { boards: 0.6, pots: 0.4 }, // no two stones are turned alike, wherever they lie
  kitProp: { make: (kit, random, count = 2) => kit.wood.box(0, 0, 0, count, 1 + random(), 1, [1, 1, 1]) },
};
const MODULES = [
  stones,
  fronts,
  woods,
  yards,
  carved,
  domes,
  gates,
  gardens,
  roughs,
  refuse,
  markets,
  arcades,
  walks,
  marks,
  masonry,
  blocks,
  watersides,
  fallen,
  cliffs,
  raked,
  basins,
  floors,
  { coursedTower },
  belfries,
  terraces,
  { placedThing },
  aged,
  blind,
  { batteredPlatform: battered.batteredPlatform },
];
// what a loose stone is like depends on where it lies, and plants go to the world's list: each has a test of its own
const APART = new Set(['riprap', 'grownPlants']);
for (const [name, part] of MODULES.flatMap(partsOf).filter(([own]) => !APART.has(own)))
  test(`${name}: by itself, moved as it is told, and the same each time`, () => {
    const own = TOLD[name] ?? {},
      build = more => built(into => part(into, { ...own, ...more })),
      { corners } = build({});
    assert.ok(corners.length && corners.every(Number.isFinite), 'it has a shape');
    assert.deepEqual(build({}).corners, corners);
    const [low] = span(corners, 0),
      [moved] = span(build({ aside: 7 }).corners, 0);
    assert.ok(Math.abs(moved - low - 7) < 1e-3, `moved by ${moved - low}`);
    const three = build({ row: 3, gap: 9 }).corners.length / corners.length; // each by its own chance, so not to the last corner
    assert.ok(three > 2.5 && three < 3.5, `three of them are ${three} times one`);
  });

test('loose rock against a wall lies as far out and as high as it is told, all along it, and lower the farther out it is', () => {
  const told = { long: 14, out: 4, high: 2.5, size: 1.2, sunk: 0.3 },
    { corners } = built(into => blocks.riprap(into, told)),
    [west, east] = span(corners, 0),
    [back, front] = span(corners, 2),
    highest = from => Math.max(...corners.filter((_, i) => i % 3 === 1 && corners[i + 1] > from));
  assert.deepEqual(built(into => blocks.riprap(into, told)).corners, corners, 'the same each time');
  assert.ok(west < -5.5 && west > -8.5 && east > 5.5 && east < 8.5, `from ${west} to ${east}`);
  assert.ok(front > 2.5 && front < 5.5 && back > -1.5, `from ${back} to ${front}`);
  assert.ok(highest(-9) < 3.6 && highest(3) < highest(-9) - 0.6, `${highest(-9)} at the wall, ${highest(3)} at its foot`);
  assert.ok(built(into => blocks.riprap(into, { ...told, close: 0.5 })).corners.length < corners.length * 0.75, 'fewer, less close');
});

test('plants over a piece of ground keep to it, out of its middle, and go to the list of the world', () => {
  const planted = told => {
      const list = [],
        kit = {
          ...houses.kitNew(),
          plant: (name, tone, matrix) => list.push({ name, tone, at: new Vector3().setFromMatrixPosition(matrix) }),
        };
      gardens.grownPlants(houses.site({ ...kit, groundAt: x => 0.1 * x }, { seed: 5 }), told);
      return list;
    },
    ring = planted({ wide: 20, round: true, inner: 0.5, count: 200, grows: ['sedge', 'nettle'], onGround: true }),
    outs = ring.map(({ at }) => Math.hypot(at.x, at.z));
  assert.equal(ring.length, 200);
  assert.deepEqual([...new Set(ring.map(({ name }) => name))].sort(), ['nettle', 'sedge']);
  assert.ok(Math.min(...outs) >= 5 && Math.max(...outs) <= 10.001, `from ${Math.min(...outs)} to ${Math.max(...outs)}`);
  assert.ok(
    ring.every(({ at }) => Math.abs(at.y - 0.1 * at.x) < 0.05),
    'each on its own ground',
  );
  const bed = planted({ count: 40, leaf: 0x4a6a34, flowers: [0x9a3a34, 0xc49a42], flowering: 1 });
  assert.equal(bed.filter(({ name }) => name === 'blossom').length, 40);
});

test('a patch of another ground follows what it lies on, goes under at its edge and leaves clear what it is told', () => {
  const ground = (x, z) => 0.05 * x + 0.02 * z,
    build = more => {
      const kit = houses.kitNew();
      yards.laidGround(houses.site({ ...kit, groundAt: ground }, { seed: 5 }), {
        wide: 12,
        deep: 8,
        out: 0.04,
        under: 0.2,
        onGround: true,
        ...more,
      });
      return kit.cloth.p;
    },
    over = corners => {
      const all = [];
      for (let i = 0; i < corners.length; i += 3)
        all.push({ x: corners[i], z: corners[i + 2], up: corners[i + 1] - ground(corners[i], corners[i + 2]) });
      return all;
    },
    all = over(build());
  assert.ok(
    all.every(({ up }) => Math.abs(up - 0.04) < 1e-4 || Math.abs(up + 0.2) < 1e-4),
    'over the ground or under it',
  );
  assert.ok(all.every(({ x, z }) => Math.abs(x) <= 6.001 && Math.abs(z) <= 4.001));
  const cleared = over(build({ clear: [[1, 0, 3]] })).filter(({ x, z }) => Math.hypot(x - 1, z) < 1.49);
  assert.ok(cleared.length && cleared.every(({ up }) => up < 0), 'nothing of it in the piece left clear');
});

test('a kerb goes all round, and is left out where a way crosses it', () => {
  const points = [[-6, -4], [6, -4], [6, 4], [-6, 4]], // prettier-ignore
    { corners: whole } = built(into => roughs.kerbStones(into, { points, long: 2 })),
    { corners: open } = built(into => roughs.kerbStones(into, { points, long: 2, gaps: [[1, -4, 3]] })),
    inWay = corners => corners.filter((x, i) => i % 3 === 0 && Math.abs(x - 1) < 1.45 && corners[i + 2] < -3).length;
  near(whole.length / (36 * 3), 20, 'one length each two metres'); // of 40 m
  assert.deepEqual(span(whole, 0).map(Math.round), [-6, 6]);
  assert.ok(inWay(whole) > 0);
  assert.equal(inWay(open), 0);
});

test('moss lies on a round wall as it does on a flat one', () => {
  const { corners } = built(into => marks.mossPatches(into, { round: 3, wide: 18, high: 5, count: 60, size: 0.8, out: 0.05 }));
  for (let i = 0; i < corners.length; i += 3) {
    const out = Math.hypot(corners[i], corners[i + 2] + 3);
    assert.ok(out > 2.95 && out < 3.12, `${out} metres from the middle of the tower`);
  }
  assert.ok(span(corners, 2)[0] < -5, 'on its far side too');
});

test('a part of a recipe may be called what its joints are', () => {
  const joints = assemble(houses.site(houses.kitNew(), { seed: 5 }), {
    treads: { part: stones.wallMass, wide: 2, deep: 1, high: 1, walked: true, row: 2, gap: 3 },
    solids: { part: stones.wallMass, ahead: 5, wide: 1, deep: 1 },
  });
  const { solids, treads } = standingGround(joints);
  assert.deepEqual([solids.length, treads.length], [3, 2]);
});

test('a mass of wall says where its faces and its top are, and what stops a walker', () => {
  const { joints, corners } = built(into =>
    stones.wallMass(into, { wide: 6, deep: 4, high: 5, sunk: 1, bands: [[4, 0.5, 0.25]], ahead: 10 }),
  );
  assert.deepEqual(span(corners, 1), [-1, 5]);
  near(span(corners, 0)[1], 3.25, 'its band stands out');
  near(new Vector3().setFromMatrixPosition(joints.front.at).z, 12, 'its front');
  const { solids } = standingGround(joints);
  assert.equal(solids.length, 1);
  near(solids[0].z, 10, 'its middle');
  assert.deepEqual([solids[0].halfWide, solids[0].halfDeep], [3, 2]);
});

test('steps carry a walker from the ground to the sill, each before the one over it', () => {
  const { joints } = built(into => stones.doorSteps(into, { count: 4, rise: 0.2, run: 0.4, deep: 3 })),
    { treads } = standingGround(joints);
  assert.deepEqual(
    treads.map(({ y }) => Math.round(y * 10) / 10),
    [0.2, 0.4, 0.6, 0.8],
  );
  for (let i = 1; i < 4; i++) near(treads[i].z + treads[i].halfDeep, treads[i - 1].z - treads[i - 1].halfDeep, 'no gap between two');
  near(treads[3].z - treads[3].halfDeep, 0, 'the last reaches the wall');
});

test('windows leave out the ones they are told to, and only so many are lit', () => {
  const glass = options => {
    const kit = houses.kitNew();
    fronts.windowRows(houses.site(kit, { seed: 5 }), { columns: [-2, 0, 2], sills: [1, 4], coarse: true, ...options });
    return kit.glass.count;
  };
  assert.equal(
    glass({}) / 6,
    glass({
      but: [
        [0, 0],
        [1, 0],
        [2, 0],
        [0, 1],
        [1, 1],
      ],
    }),
    'one is left of six',
  );
  const lit = houses.kitNew();
  fronts.windowRows(houses.site(lit, { seed: 5 }), { columns: [-2, 0, 2], coarse: true, lit: [[1, 0]], light: 1 });
  assert.ok(new Set(lit.glass.c).size > 1, 'one is brighter than the others');
});

test('boards and rungs that are gone are left out', () => {
  const boards = gone => built(into => woods.boarding(into, { count: 8, gone })).corners.length;
  assert.equal(boards([1, 4]), (boards(null) * 6) / 8);
  const rungs = gone => built(into => woods.ladder(into, { gone })).corners.length;
  assert.ok(rungs([3, 1]) < rungs(null));
});

test('a wing is told its outer side, and a prop what stops a walker beside it', () => {
  const { joints } = built(into => stones.wallMass(into, { aside: 6, pair: true, wide: 4 })),
    facing = joints.map(({ outer }) => Math.round(new Vector3().setFromMatrixPosition(outer.at).x));
  assert.deepEqual(facing, [8, -8]);
  const { joints: prop } = built(into => yards.kitProp(into, { ...TOLD.kitProp, solid: [3, 1], ahead: 2 }));
  assert.deepEqual(
    standingGround(prop).solids.map(({ z, halfWide, halfDeep }) => [z, halfWide, halfDeep]),
    [[2, 1.5, 0.5]],
  );
  assert.throws(() => built(into => yards.kitProp(into, {})), /needs `make`/);
});

test('a prop may be named, and the kit it is built into says what makes it', () => {
  const kit = { ...houses.kitNew(), props: { crates: TOLD.kitProp.make } },
    into = houses.site(kit, { seed: 5 });
  yards.kitProp(into, { make: 'crates' });
  assert.ok(kit.wood.count > 0);
  assert.throws(() => yards.kitProp(into, { make: 'crate' }), /Did you mean "crates"/);
  assert.throws(() => built(plain => yards.kitProp(plain, { make: 'crates' })), /has no `props`/);
});

test('a roof stands on a joint of its own over walls in pieces', () => {
  const roofed = built(into =>
    assemble(into, { over: { part: stand, up: 7, wide: 8, deep: 12 }, roof: { part: gableRoof, on: 'over.top', rise: 3, lights: false } }),
  );
  const [low, high] = span(roofed.corners, 1);
  assert.ok(low > 6 && high > 10 && high < 11, `${low} to ${high}`);
});

test('the wood of a kind is that of its window frames and of its roof’s edges too', () => {
  const recipe = {
    hall: { part: stones.wallMass },
    lights: { part: fronts.windowRows, on: 'hall.front', coarse: true },
    roof: { part: gableRoof, on: 'hall.top', lights: false },
  };
  const greens = parts => {
    const kit = houses.kitNew();
    buildHouse(houses.site(kit, { seed: 5 }), parts, { seed: 5 }, { usual: { wood: 0x00ff00 } });
    return KIT_KEYS.flatMap(key => [...kit[key].c]).filter((value, i, all) => i % 3 === 1 && value > 0.99 && all[i - 1] === 0).length;
  };
  const [both, noRoof, noLights] = [recipe, { ...recipe, roof: null }, { ...recipe, lights: null }].map(greens);
  assert.ok(noRoof > 0 && noLights > 0);
  assert.equal(both, noRoof + noLights);
});

test('a kind says its colors once for all its parts, and a row or a place may say otherwise', () => {
  const recipe = {
    hall: { part: stones.wallMass },
    roof: { part: gableRoof, on: 'hall.top', lights: false },
    post: { part: stones.pillar, stone: 0x0000ff, foot: 0 },
  };
  const reds = spec => {
    const kit = houses.kitNew();
    buildHouse(houses.site(kit, { seed: 5 }), recipe, { seed: 5, ...spec }, { usual: { wall: 0xff0000, stone: 0x00ff00 } });
    return [...kit.wall.c].filter((value, i) => i % 3 === 0 && value > 0.99).length;
  };
  assert.ok(reds({}) > 0, 'the kind’s own');
  assert.equal(reds({ col: [0, 1, 0] }), 0, 'the place goes before it');
});

const placesOf = joints =>
  [joints].flat().map(({ top }) => {
    const { x, z } = new Vector3().setFromMatrixPosition(top.at);
    return [x, z].map(value => Math.round(value * 100) / 100 + 0);
  });
const peg = placedPart('peg', {}, (into, own) => ({ top: jointAt(own, 0) }));

test('a ring goes round its joint facing out, and what is spread fills what it stands on', () => {
  assert.deepEqual(placesOf(peg(null, { ring: 4, ahead: 3 })), [
    [0, 3],
    [3, 0],
    [0, -3],
    [-3, 0],
  ]);
  const wall = { wide: 10, deep: 6 };
  assert.deepEqual(placesOf(peg(null, { row: 3, spread: 1, fits: wall })), [
    [-4, 0],
    [0, 0],
    [4, 0],
  ]);
  assert.deepEqual(placesOf(peg(null, { ring: 2, spread: 1, fits: wall })), [
    [0, 4],
    [0, -4],
  ]);
  assert.throws(() => peg(null, { row: 3, spread: 1 }), /has to stand on something/);
});

test('what stands on the ground takes its height from the site, and so does each tuft of a piece of it', () => {
  const site = houses.site({ ...houses.kitNew(), groundAt: (x, z) => x + z / 10 }, { seed: 5 }),
    { top } = peg(site, { aside: 3, ahead: 10, up: 0.5, onGround: true });
  near(new Vector3().setFromMatrixPosition(top.at).y, 4.5, 'over the ground there');
  roughs.spoil(site, { wide: 8, count: 80, onGround: true });
  const [low, high] = span([...site.rubble.p], 1);
  assert.ok(low < -2 && high > 2, `it follows the slope: ${low} to ${high}`);
});

test('a course is as large as what it lies on and its margin, and a wall may be stopped wider than it is', () => {
  const { joints, corners } = built(into =>
    assemble(into, {
      hall: { part: stones.wallMass, wide: 6, deep: 4, high: 5, solid: 0.5 },
      cornice: { part: stones.wallMass, on: 'hall.top', over: 0.25, high: 0.5, sunk: 0, solid: false },
    }),
  );
  assert.deepEqual(span(corners, 0), [-3.25, 3.25]);
  const [solid] = standingGround(joints).solids;
  assert.deepEqual([solid.halfWide, solid.halfDeep], [3.5, 2.5]);
  assert.equal(joints.hall.faces.length, 4);
});

test('a gate loses a row by its name, and refuses one it does not have', () => {
  const corners = parts => built(into => gates.greatGate(into, { parts })).corners.length;
  assert.ok(corners({ bars: null, ring: null }) < corners(null));
  assert.throws(() => corners({ barz: null }), /bars/);
});

test('a way through a wall stops a walker at its jambs and not between them', () => {
  const { joints } = built(into => gates.archway(into, { wide: 8, clear: 6, deep: 3 })),
    { solids } = standingGround(joints);
  assert.deepEqual(
    solids.map(({ x, halfWide }) => [x, halfWide]),
    [
      [-3.5, 0.5],
      [3.5, 0.5],
    ],
  );
});

test('a course on arches ends where it is told, over a pier', () => {
  const { joints } = built(into => arcades.arcadeWay(into, { long: 30, high: 8, spans: 3, pier: 2 })),
    end = new Vector3().setFromMatrixPosition(joints.end.at),
    { solids } = standingGround(joints);
  assert.deepEqual([end.y, end.z], [8, 30]);
  assert.deepEqual(
    solids.map(({ z }) => Math.round(z * 100) / 100),
    [1, 10.33, 19.67, 29],
  );
});

test('boards that carry a walker do so as far as each of them goes', () => {
  const { joints } = built(into => woods.boarding(into, { count: 4, long: 3, uneven: 1, flush: true, walked: true })),
    { treads } = standingGround(joints);
  assert.equal(treads.length, 4);
  for (const { z, halfDeep } of treads) near(z - halfDeep, -1.5, 'their near ends in line');
  assert.equal(new Set(treads.map(({ halfDeep }) => halfDeep)).size, 4);
});

test('a walk goes once round a pond with no gap in its floor, its piles down to the bed', () => {
  const kit = houses.kitNew(),
    site = houses.site({ ...kit, groundAt: () => -3 }, { seed: 5 }),
    made = walks.boardwalk(site, { round: [20, 14], pieces: 24, tall: [3] }),
    { treads, solids } = standingGround(made);
  assert.deepEqual([treads.length, solids.length, made.lamps.length], [24, 24, 1]);
  near(treads[0].y, 0, 'its floor at its joint');
  assert.ok(span([...kit.wood.p], 1)[0] < -3);
  for (const [i, { x, z, halfWide }] of treads.entries()) {
    const next = treads[(i + 1) % treads.length];
    assert.ok(Math.hypot(next.x - x, next.z - z) < halfWide + next.halfWide, `piece ${i} reaches the next`);
  }
});

test('the broken head of a round tower stands highest in its peaks, and is as wide as what it is on', () => {
  const told = { least: 0.3, most: 3, peaks: 2, ragged: 0 },
    { corners } = built(into => blocks.brokenCrown(into, { ...told, wide: 6 })),
    topNear = angle => {
      let high = 0;
      for (let i = 0; i < corners.length; i += 3)
        if (Math.hypot(corners[i] - Math.sin(angle) * 2.6, corners[i + 2] - Math.cos(angle) * 2.6) < 0.8)
          high = Math.max(high, corners[i + 1]);
      return high;
    };
  assert.ok(topNear(Math.PI / 4) > 2.9 && topNear((Math.PI * 5) / 4) > 2.9);
  assert.ok(topNear((Math.PI * 3) / 4) < 0.9);
  const [west, east] = span(corners, 0);
  assert.ok(east - west > 5.9 && east - west < 6.5, `${east - west} across`);
});

test('what stands on a stack of blocks finds how wide its topmost course is, one block at least', () => {
  const wide = told => built(into => blocks.blockStack(into, { wide: 1, joint: 0, ...told })).joints.top.wide;
  near(wide({ count: 1, courses: 7 }), 1, 'a post of single blocks');
  near(wide({ count: 5, courses: 3 }), 3, 'a stepped heap');
  near(wide({ count: 4, courses: 3, fewer: 0, shorter: 0.1 }), 3.2, 'a wall of blocks that grow narrower');
});

test('reeds stand where the water is shallow, with a pad over each whose foot is wet', () => {
  const bed = [0, -0.5, -3],
    grown = depth => {
      const kit = houses.kitNew();
      gardens.reedClumps(houses.site({ ...kit, groundAt: () => depth }, { seed: 5 }), { onGround: true, count: 3, blades: 5, water: -0.2 });
      return kit.wood.count;
    },
    [dry, wet, deep] = bed.map(grown);
  assert.equal(deep, 0);
  near(wet / dry, 6 / 5, 'five blades each, and a pad');
});

test('houses are raised on a set from rows, with what stops a visitor where they stand and are turned', () => {
  const list = createKindList(),
    set = createSetFrame({ space: { ground: x => x / 10 }, origin: { x: 100, z: 40 }, createKit: () => houses.kitNew() });
  defineKind(
    'house',
    'gatehouse',
    { title: 'Gatehouse', recipe: { walls: { part: stones.wallMass, wide: 6, deep: 2, ahead: 5 } } },
    { list },
  );
  defineKind('house', 'silo', { title: 'Silo', recipe: { drum: { part: stones.drumMass, wide: 4, solid: true } } }, { list });
  const [gate] = raiseHouses(
    set,
    [
      { kind: 'gatehouse', x: 8, turn: Math.PI / 2, up: 1, stops: [[0, 0, 1, 0.5]] },
      { kind: 'silo', z: -9 },
    ],
    houses,
    list,
  );
  assert.ok(gate.walls.top);
  const [walls, kept, silo] = set.solid;
  near(walls.x, 113, 'its walls lie ahead of it, the way it is turned');
  near(walls.z, 40, 'and no further along');
  assert.deepEqual([walls.hx, walls.hz], [3, 1]);
  near(walls.rot, Math.PI / 2, 'turned with it');
  near(kept.x, 108, 'what a row keeps clear');
  assert.deepEqual([silo.x, silo.z, silo.r], [100, 31, 2]);
  // the ground is 10.8 m high under the gatehouse, which stands a metre over it and is 3 m high, and 10 m under the silo
  const heights = [...set.B.wall.p].filter((_, i) => i % 3 === 1);
  near(Math.min(...heights), 10, 'the silo on its own ground');
  near(Math.max(...heights), 11.8 + gate.walls.top.at.elements[13], 'and the gatehouse on its own');
  const tags = [...new Set(set.B.wall.tg)].map(tag => Math.round((tag + 1000) * 10) / 10);
  assert.deepEqual(tags.sort(), [10, 10.8], 'each weathers from its own ground up');
});

test('the earth of a joisted roof may have a colour of its own', () => {
  const tones = own => {
    const kit = houses.kitNew();
    roofs.joistRoof(houses.site(kit, { seed: 2 }), { wall: 0xffffff, ...own });
    return new Set([...kit.wall.c]).size;
  };
  assert.ok(tones({ soil: 0x553311 }) > tones({}));
});

test('an empty window has no glass and a bare one no curtains, and chips on a floor are not sunk in it', () => {
  const kit = houses.kitNew(),
    into = houses.site(kit, { seed: 4 });
  fronts.windowRows(into, { empty: true });
  assert.equal(kit.glass.p.length, 0);
  fronts.windowRows(into, {});
  assert.ok(kit.glass.p.length);
  const hangs = told => {
    const own = houses.kitNew();
    fronts.windowRows(houses.site(own, { seed: 4 }), { columns: [-4, -2, 0, 2, 4], ...told });
    return own.cloth.p.length;
  };
  assert.ok(hangs({}) > 0);
  assert.equal(hangs({ bare: true }), 0);
  const low = sunk => span(built(site => blocks.rubbleHeap(site, { size: 0.3, sunk })).corners, 1)[0];
  near(low(0.13) - low(0.02), -0.11, 'as deep as it is told');
});

test('a wall in courses stops a visitor beside its opening, and not in it', () => {
  const into = houses.site(houses.kitNew(), { seed: 3 }),
    { solids, top } = masonry.courseWall(into, { long: 10, high: 3, thick: 0.8, opening: [4, 6, 2.2], coping: 0.2 });
  assert.deepEqual(
    solids.map(({ at, wide, deep }) => [+at.elements[12].toFixed(6), wide, deep]),
    [
      [-3, 4, 0.8],
      [3, 4, 0.8],
    ],
  );
  near(top.at.elements[13], 3, 'its coping is part of its height');
  // nothing stands in the opening
  const { p: points } = into.stone;
  for (let i = 0; i < points.length; i += 3)
    if (points[i + 1] < 1.9 && points[i + 1] > 0.05) assert.ok(Math.abs(points[i]) > 0.6, `open at ${points[i]}, ${points[i + 1]}`);
});

test('a house built alone stands at the origin, also while a set is being built elsewhere', () => {
  defineKind('house', 'lonelyGate', { title: 'Lonely gate', recipe: { wall: { part: stones.wallMass, wide: 2, deep: 1, high: 3 } } });
  const middle = kit => {
      const { p } = kit.wall,
        xs = p.filter((_, i) => i % 3 === 0);
      return (Math.min(...xs) + Math.max(...xs)) / 2;
    },
    set = createSetFrame({
      space: { ground: () => 0 },
      origin: { x: 100, z: 40 },
      createKit: houses.kitNew,
      placeKit: (kit, x, y, z, yaw, plain, build, chance) => houses.kitAt(kit, x, y, z, yaw, false, build, chance),
    });
  let gate;
  set.build(kit => {
    gate = houseAlone(houses, 'lonelyGate');
    raiseHouses(set, [{ kind: 'lonelyGate', x: 5 }], houses);
    assert.ok(Math.abs(middle(kit) - 105) < 1e-3, `the set's own at ${middle(kit)}`);
  });
  assert.ok(Math.abs(middle(gate)) < 1e-6);
  assert.ok(Math.abs(middle(houseAlone(houses, 'lonelyGate', { parts: { wall: { wide: 4 } } }))) < 1e-6);
});

test('a wall in courses has fewer stones the longer they are, and one dark core behind each course', () => {
  const boxes = told => {
    const into = houses.site(houses.kitNew(), { seed: 3 });
    masonry.courseWall(into, { long: 24, high: 1.6, course: 0.8, thick: 0.6, ...told });
    return into.stone.p.length / 108;
  };
  const [usual, long] = [boxes({}), boxes({ block: 3 })];
  assert.ok(usual > 46 && usual < 58, `a metre each: ${usual}`);
  assert.ok(long > 16 && long < 22, `three metres each: ${long}`);
});

test('the blocks beside a trimmed opening end at its edges, and a course lies over it', () => {
  const into = houses.site(houses.kitNew(), { seed: 3 });
  masonry.courseWall(into, { long: 10, high: 3, thick: 0.8, opening: [4, 6, 2.2], trimmed: true });
  const { p: points } = into.stone,
    edge = side => {
      const reached = new Set();
      for (let i = 0; i < points.length; i += 3)
        if (points[i + 1] < 2.2 && Math.abs(points[i] - side) < 0.02) reached.add(Math.floor((points[i + 1] + 0.02) / 0.42));
      return reached.size;
    };
  for (const side of [-1, 1]) assert.ok(edge(side) >= 5, `courses that reach ${side}: ${edge(side)}`);
  let over = false;
  for (let i = 0; i < points.length; i += 3) {
    if (Math.abs(points[i]) >= 0.97) continue;
    assert.ok(points[i + 1] > 1.8, `open at ${points[i]}, ${points[i + 1]}`);
    over = true;
  }
  assert.ok(over || points.some((x, i) => i % 3 === 0 && Math.abs(x) < 2 && points[i + 1] > 2), 'spanned');
});

test('a dome told of no finial has a bare crown, however wide, and a pillar may have a head of its own color', () => {
  const crown = more => span(built(site => domeRoof(site, { wide: 9.6, look: { rise: 0.8, laid: 'stone' }, ...more })).corners, 1)[1],
    bare = crown({ finial: 0 });
  assert.ok(bare < crown({}) - 0.5 && bare < 4.8 * 0.8 + 0.5, `${bare}`);
  const tones = headColor => {
    const kit = houses.kitNew();
    stones.pillar(houses.site(kit, { seed: 5 }), { stone: 0xaa8a66, headColor });
    return new Set(kit.wall.c ?? kit.wall.parts(false).color).size;
  };
  assert.ok(tones(0x3f6fae) > tones(null));
});

test('an arch hewn from the rock is told apart from one that is laid in courses', () => {
  const loose = uncut => {
    const kit = houses.kitNew();
    masonry.archWall(houses.site(kit, { seed: 5 }), { uncut });
    return kit.stone.loose?.length ?? 0;
  };
  assert.ok(loose(true) > 0 && loose(false) === 0);
});

test('a wall with an arched way leaves the way free, as wide as it says', () => {
  const { joints, corners } = built(into => masonry.archWall(into, { long: 10, high: 7, way: 4, spring: 3, thick: 1 })),
    { solids } = standingGround(joints);
  assert.deepEqual(
    solids.map(({ x, halfWide }) => [x, halfWide]).sort((a, b) => a[0] - b[0]),
    [
      [-3.5, 1.5],
      [3.5, 1.5],
    ],
  );
  for (let i = 0; i < corners.length; i += 3)
    assert.ok(Math.abs(corners[i]) > 1.9 || corners[i + 1] > 2.9, `nothing stands in the way at ${corners.slice(i, i + 2)}`);
  near(span(corners, 1)[1], 7, 'its top');
});

test('a long flight ends at its rise, with a wall on either side that stays over the steps', () => {
  const { joints, corners } = built(into => masonry.stairFlight(into, { wide: 4, long: 9, rise: 4, cheek: 0.5, tall: 0.9 }));
  const top = new Vector3().setFromMatrixPosition(joints.top.at);
  near(top.y, 4, 'its head');
  near(top.z, 9, 'and how far on it is');
  near(span(corners, 1)[1], 4.9, 'the walls end over it');
  assert.equal(standingGround(joints).solids.length, 2);
  assert.equal(built(into => masonry.stairFlight(into, {})).joints.solids.length, 0, 'none without its walls');
});

test('each stage of a buttress stands within the one under it, and its foot on the wall', () => {
  const widest = built(into => masonry.buttress(into, { wide: 2, deep: 2, stages: 3, slab: 0, sunk: 0 })).corners,
    low = widest.filter((_, i) => i % 3 === 2);
  near(Math.min(...low), 0, 'its back is in the wall’s face');
  near(Math.max(...low), 2, 'its lowest stage');
  const high = [];
  for (let i = 0; i < widest.length; i += 3) if (widest[i + 1] > 7) high.push(widest[i + 2]);
  assert.ok(Math.max(...high) < 1.2, 'its highest');
});

test('merlons have slabs, and a tower without them ends at its ring', () => {
  const top = options => span(built(into => masonry.battlement(into, { high: 1, tall: 1, ...options })).corners, 1)[1];
  near(top({ cap: 0.2 }), top({}) + 0.2, 'the slab lies on them');
  const tower = tall => span(built(into => masonry.roundTower(into, { high: 9, head: 0.6, tall })).corners, 1)[1];
  assert.ok(tower(0) < 9.4 && tower(1.1) > 10, `${tower(0)} and ${tower(1.1)}`);
});

test('a quay has no facing where a jetty meets it, and the jetty’s bollards stop a walker', () => {
  const whole = built(into => watersides.quayFront(into, { long: 20, fender: 0 })).corners.length,
    open = built(into => watersides.quayFront(into, { long: 20, fender: 0, open: [[8, 12]] })).corners.length;
  assert.ok(open < whole);
  const { joints } = built(into => watersides.stoneJetty(into, { long: 30, wide: 8, first: 5, apart: 10 })),
    { solids } = standingGround(joints);
  assert.equal(solids.length, 6);
  assert.ok(solids.every(({ x }) => Math.abs(x) < 4 && Math.abs(x) > 2.5));
});

test('a bank follows its line, its walk on the side of the water, and has none where it is told', () => {
  const line = [
      [0, 0],
      [8, 0],
      [16, 0],
    ],
    bank = options => built(into => watersides.embankment(into, { line, walk: 3, ...options })).corners;
  assert.ok(span(bank({}), 2)[1] > 2.4);
  assert.ok(span(bank({ water: [0, -1] }), 2)[0] < -2.4);
  assert.ok(span(bank({ but: () => true }), 2)[1] < 1, 'the wall alone');
  assert.ok(bank({ shelf: () => -2, drain: 1 }).length > bank({}).length);
});

test('a dome of patched tiles shows what is under them, and a robed figure is as high as it says', () => {
  const kinds = patches => {
    const kit = houses.kitNew();
    roofs.patchedDome(houses.site(kit, { seed: 5 }), { wide: 10, patches, bleached: 0, roof: 0x0000ff, under: 0xff0000, finial: 0 });
    return [...kit.roof.c].filter((value, i) => i % 3 === 0 && value > 0.5).length / (kit.roof.c.length / 3);
  };
  assert.ok(kinds(0) < 0.05 && kinds(0.5) > 0.2 && kinds(0.5) < 0.9, `${kinds(0)} and ${kinds(0.5)}`);
  const [low, high] = span(built(into => carved.robedFigure(into, { high: 2 })).corners, 1);
  assert.ok(Math.abs(low) < 1e-6 && Math.abs(high - 2) < 0.06, `${low} to ${high}`);
});

test('a flat bridge has a wall on either side of its roadway, and nothing on it', () => {
  const { joints, corners } = built(into => watersides.flatBridge(into, { long: 20, wide: 6, span: 12 })),
    { solids } = standingGround(joints);
  assert.deepEqual(solids.map(({ z }) => Math.sign(z)).sort(), [-1, 1]);
  for (let i = 0; i < corners.length; i += 3)
    if (Math.abs(corners[i]) < 9 && Math.abs(corners[i + 2]) < 2.5) assert.ok(corners[i + 1] < 1e-6, 'the way is free');
});

test('a house may be told the level its floor is on, over water or over a drop', () => {
  const list = createKindList(),
    set = createSetFrame({ space: { ground: () => -9 }, origin: { x: 0, z: 0 }, createKit: () => houses.kitNew() });
  defineKind('house', 'pierhead', { title: 'Pier head', recipe: { stage: { part: stones.wallMass, high: 1, sunk: 0 } } }, { list });
  raiseHouses(set, [{ kind: 'pierhead', level: 2.4 }], houses, list);
  const [low] = span([...set.B.wall.p], 1);
  near(low, 2.4, 'its foot');
});

test('any part may be one mass of rock or earth, with no courses laid over it', () => {
  const kit = houses.kitNew(),
    site = houses.site(kit, { seed: 5 });
  signs.boss(site, { wide: 2, stuff: 'rubble' });
  assert.ok(!kit.rubble.loose?.length);
  const first = kit.rubble.count;
  signs.boss(site, { wide: 2, stuff: 'rubble', uncut: true, aside: 5 });
  assert.deepEqual(kit.rubble.loose, [first, kit.rubble.count]);
});

test('a heap of rubbish lies on its bed of muck, with as much of each thing in it as it is told', () => {
  const bare = { boards: 0, crates: 0, rags: 0, pots: 0, peelings: 0 },
    heap = options => built(into => refuse.refuseHeap(into, { wide: 4, deep: 2.4, high: 0.7, ...options }));
  const bed = heap(bare),
    [low, top] = span(bed.corners, 1);
  assert.ok(low < 0 && top > 0.55 && top < 0.85, `from ${low} to ${top}`);
  assert.ok(span(bed.corners, 0)[1] < 2.4 && span(bed.corners, 2)[1] < 1.5, 'it stays within its measures');
  near(bed.joints.top.at.elements[13], 0.7, 'the joint on its top');
  assert.ok(Math.abs(bed.joints.back.rises(1.99, 0)) < 0.03, 'it runs out over the ground');
  for (const word of Object.keys(bare)) assert.ok(heap({ ...bare, [word]: 5 }).corners.length > bed.corners.length, `${word} lie on it`);
  assert.ok(span(heap({}).corners, 1)[1] < 1.6, 'nothing stands up out of it');
});

test('the stones of a fallen wall lie on its mound, and some of them are squared', () => {
  const top = options => span(built(into => blocks.rubbleHeap(into, { wide: 8, count: 30, size: 0.4, ...options })).corners, 1);
  assert.ok(top({ rise: 2 })[1] > 1.8 && top({})[1] < 0.6);
  assert.ok(top({ rise: 2 })[0] < 0, 'its edge is in the ground');
  const faces = share => built(into => blocks.rubbleHeap(into, { count: 30, blocks: share })).corners.length;
  assert.ok(faces(1) < faces(0), 'a block has fewer faces than a broken stone');
  const corner = even => {
    const { corners } = built(into => blocks.rubbleHeap(into, { wide: 8, deep: 8, count: 400, size: 0.3, even }));
    return corners.filter((x, i) => i % 3 === 0 && Math.abs(x) > 3 && Math.abs(corners[i + 2]) > 3).length;
  };
  assert.ok(corner(true) > 2 * corner(false), 'one that lies even reaches into its corners');
});

test('a hung cloth falls from its joint, as wide and as long as it is told', () => {
  const corners = built(into => yards.hangingCloth(into, { wide: 2, long: 1.5 })).corners,
    [low, high] = span(corners, 1),
    [left, right] = span(corners, 0);
  assert.ok(high < 0.05 && low < -1.45 && low > -1.7);
  assert.ok(right - left > 1.9 && right - left < 2.2);
});

test('a painted mark is its face alone, where a cut one has sides', () => {
  const faces = options => built(into => marks.wallDrawing(into, options)).corners.length;
  assert.ok(faces({ flat: true }) < faces({}) / 4);
  const [near, far] = span(built(into => marks.wallDrawing(into, { flat: true, out: 0.03 })).corners, 2);
  assert.ok(Math.abs(near - 0.03) < 1e-6 && Math.abs(far - 0.03) < 1e-6);
});

test('a woven cloth is as large as it is told, and a letter without a yarn is refused', () => {
  const told = { wide: 2, high: 1.5, weave: ['x.', '.x'], yarns: { x: 0x5c221b } },
    corners = built(into => yards.wovenCloth(into, told)).corners;
  assert.deepEqual(
    span(corners, 1).map(up => Math.round(up * 100) / 100),
    [0, 1.5],
  );
  assert.throws(() => built(into => yards.wovenCloth(into, { ...told, yarns: {} })), /none of its yarns/);
});

test('a house on a town’s stage stands where the plan says, and what stops a walker is told in the world', () => {
  const town = townFrame({ id: 'port', plan: { yaw: Math.PI / 2 }, x: 100, z: 40, water: 0 }),
    kit = houses.kitNew(),
    told = [],
    stage = townStage(town, { kit, ground: x => x / 100, kitAt: houses.kitAt, random: () => 0.5, addSolid: solid => told.push(solid) }),
    [x, z] = town.world(12, 5);
  near(stage.Y(12, -5), x / 100, 'the ground there');
  stage.build(into => into.stone.box(12, 0, -5, 1, 1, 1, [1, 1, 1]));
  const [low, high] = span([...kit.stone.p], 0);
  near((low + high) / 2, x, 'its middle');
  stage.block({ x: 12, z: -5, hx: 1, hz: 2, rot: 0.3 });
  stage.block({ x: 12, z: -5, r: 1 });
  near(told[0].z, z, 'a box');
  near(told[0].rot, Math.PI / 2 + 0.3, 'its turn');
  assert.ok(told[1].r === 1 && !('rot' in told[1]) && stage.solids.length === 2);
});

test('strewn bones lie within their breadth, a skull among them', () => {
  const lay = options => {
    const at = [];
    const sink = { add: (_, __, m) => at.push([m.elements[12], m.elements[14]]) };
    let n = 0;
    strewBones(sink, createUnitShapes(), () => (n = (n + 0.37) % 1), { color: () => [1, 1, 1], dark: [0, 0, 0], ...options });
    return at;
  };
  assert.ok(lay({ wide: 2, bones: 8 }).every(([x, z]) => Math.abs(x) <= 1.3 && Math.abs(z) <= 1.3));
  assert.ok(lay({ bones: 2, skulls: 1 }).length > lay({ bones: 2 }).length);
});

test('a hill of rock stands round what is hollowed out of it, spreads at its foot, and leaves its way in open', () => {
  const told = { wide: 40, deep: 30, high: 20, sunk: 0, gate: [6, 7] },
    { corners } = built(into => cliffs.rockWalls(into, told));
  let widest = 0;
  for (let i = 0; i < corners.length; i += 3) {
    const [x, y, z] = [corners[i], corners[i + 1], corners[i + 2]];
    assert.ok(Math.abs(x) >= 20 - 6 || Math.abs(z) >= 15 - 0.001, 'nothing inside its outline');
    assert.ok(!(z > 0 && Math.abs(x) < 2.9 && y < 6.9), 'the way in is open');
    widest = Math.max(widest, Math.abs(x));
  }
  assert.ok(widest > 22 && widest < 20 + 1.45 + 4 * 1.6);
});

test('galleries are as many as told, evenly over their height, and every bay has a door or a window', () => {
  const told = { wide: 12, high: 12, floors: 4, bay: 4 },
    ledges = built(into => cliffs.galleryRows(into, told)).corners,
    [low, high] = span(ledges, 1);
  assert.ok(low > -0.9 && low < -0.7 && high > 9 && high < 12);
  const fewer = built(into => cliffs.galleryRows(into, { ...told, floors: 2 })).corners;
  assert.ok(Math.abs(ledges.length / fewer.length - 2) < 0.01);
});

test('studs stand out of the face they are on', () => {
  const corners = built(into => fronts.faceStuds(into, { wide: 2, count: 3, ups: [1, 2], out: 0.05 })).corners;
  const [near_, far] = span(corners, 2);
  assert.ok(near_ > -0.001 && Math.abs(far - 0.05) < 1e-3);
});

test('a heap may lie on a mound that something else draws, or on one of another stuff', () => {
  const told = { wide: 6, rise: 2, count: 9, stuff: 'stone' },
    drawn = bedding => {
      const kit = houses.kitNew();
      blocks.rubbleHeap(houses.site(kit, { seed: 5 }), { ...told, ...bedding });
      return [kit.stone.count, kit.wall.count];
    },
    [all] = drawn({}),
    [bare] = drawn({ bed: false }),
    [apart, bed] = drawn({ bedStuff: 'wall' });
  assert.ok(bare > 0 && bare < all && apart === bare && bed === all - bare);
});

test('what has only just been broken takes no damp from the ground', () => {
  defineKind('house', 'brokenBlock', { title: 'Broken block', recipe: { block: { part: stones.wallMass, wide: 1, deep: 1, high: 1 } } });
  const tagOf = fresh => {
    const set = createSetFrame({ space: { ground: () => 3, group: null }, origin: { x: 0, z: 0 }, createKit: houses.kitNew });
    let tag;
    raiseHouses({ ...set, build: work => set.build(kit => (work(kit), (tag = kit.wall.tv))) }, [{ kind: 'brokenBlock', fresh }], houses);
    return tag;
  };
  assert.equal(tagOf(false), 3 - 1000);
  assert.ok(tagOf(true) < tagOf(false) - 20);
});

test('a part may not take for itself a word that says where every part stands', () => {
  assert.throws(() => placedPart('nest', { ring: [0.5, 0, 1] }, () => ({})), /nest has a word of its own .*: ring/);
});

test('a pool’s water lies within its kerb and under its top, and one walks round it', () => {
  const { joints, corners } = built(into => basins.kerbedPool(into, { wide: 5, deep: 3, high: 0.5, kerb: 0.4, full: 1 }));
  near(joints.water.wide, 4.2, 'its breadth');
  near(joints.water.deep, 2.2, 'its depth');
  const { y } = new Vector3().setFromMatrixPosition(joints.water.at);
  assert.ok(y > 0.2 && y < 0.5, `${y}`);
  near(joints.solids[0].wide, 5, 'what stops a walker');
  assert.ok(span(corners, 1)[1] <= 0.5 + 1e-6);
});

test('a floor of figures keeps within its edge, is as high as it is told, and says no more than it was told to cut', () => {
  const counted = told => built(into => floors.figuredFloor(into, { wide: 8, rise: 0.4, size: 1.2, ...told })),
    plain = counted({ eight: true }),
    cut = counted({ eight: true, figured: 1, scored: 1 });
  assert.ok(cut.corners.length > plain.corners.length);
  const [low, high] = span(plain.corners, 0);
  assert.ok(low >= -4.35 && high <= 4.35, 'its corners are cut, across the flats it is 8 m');
  assert.ok(span(plain.corners, 1)[1] <= 0.4 + 1e-6, 'nothing stands over a whole floor');
  assert.ok(span(counted({ torn: 1 }).corners, 1)[1] > 0.45, 'a flag torn up does');
});

test('a banded floor is left open where it was dug through, down to its bed', () => {
  const over = told => {
      const { corners } = built(into => floors.bandedFloor(into, { wide: 7, size: 0.7, ...told }));
      let inside = 0;
      for (let i = 0; i < corners.length; i += 3)
        if (Math.abs(corners[i] - 1) < 0.3 && corners[i + 1] > -0.4 && Math.abs(corners[i + 2]) < 0.6) inside++;
      return inside;
    },
    whole = built(into => floors.bandedFloor(into, { wide: 7, eight: true }));
  assert.ok(over({}) > 0);
  assert.equal(over({ open: [[1, 0, 0.8, 1.6]], bed: 1.1 }), 0);
  assert.ok(Math.abs(span(whole.corners, 1)[1]) < 1e-6, 'one walks on its face at the joint');
});

test('a tool stands on its butt in a house and lies on its side where it is laid', () => {
  const standing = built(into => placedTool(into, { kind: 'spear' })),
    lying = built(into => placedTool(into, { kind: 'spear', lies: true, up: 0.8 }));
  assert.ok(Math.abs(span(standing.corners, 1)[0]) < 0.01 && span(standing.corners, 1)[1] > 2);
  assert.ok(Math.abs(span(lying.corners, 1)[0] - 0.8) < 0.02 && span(lying.corners, 1)[1] < 0.95);
  assert.ok(span(lying.corners, 2)[1] > 1);
  const half = built(into => placedTool(into, { kind: 'spear', size: 0.5 }));
  assert.ok(Math.abs(span(half.corners, 1)[1] - span(standing.corners, 1)[1] / 2) < 0.02, 'half as large as its kind');
});

test('an arch told how high it rises is a piece of a larger circle', () => {
  const { corners } = built(into => fronts.archStones(into, { wide: 2.6, rise: 0.4, count: 11, thick: 0.25 })),
    [low, high] = span(corners, 1);
  assert.ok(high > 0.6 && high < 0.7, `${high}`);
  assert.ok(low > -0.1);
});

test('a broken tower in courses is open, whole on one side and down on the other', () => {
  const { corners } = built(into =>
      coursedTower(into, { wide: 10, high: 8, course: 0.9, blocks: 14, deep: 1.3, broken: 0.8, brokenTo: 0, batter: 0 }),
    ),
    top = [0, 0];
  let middle = 0;
  for (let i = 0; i < corners.length; i += 3) {
    const [x, y, z] = corners.slice(i, i + 3);
    top[x > 3 ? 1 : 0] = Math.max(top[x > 3 ? 1 : 0], y);
    if (Math.hypot(x, z) < 3) middle++;
  }
  assert.ok(top[0] > 6 && top[1] < 4.5, `${top}`);
  assert.equal(middle, 0, 'nothing stands inside it');
});

test('a broken tower has no stone over a gap, however ragged its edge', () => {
  const told = { wide: 6, high: 20, course: 1, blocks: 12, broken: 0.3, ragged: 0.5, weathered: 0, vary: 0, batter: 0 },
    { corners } = built(into => coursedTower(into, told)),
    courses = Array.from({ length: 20 }, () => new Set());
  for (let i = 0; i < corners.length; i += 3) courses[Math.min(19, Math.floor(corners[i + 1] + 0.01))]?.add(Math.round((Math.atan2(corners[i + 2], corners[i]) / Math.PI) * 180)); // prettier-ignore
  const near = (a, b) => Math.abs(((a - b + 540) % 360) - 180) < 30;
  for (let row = 1; row < 20; row++)
    for (const at of courses[row])
      assert.ok(
        [...courses[row - 1]].some(under => near(at, under)),
        `course ${row}`,
      );
  assert.ok(courses[19].size < courses[0].size);
});

test('a tower in courses draws in as it rises, and its slits look out of it', () => {
  const { joints, corners } = built(into =>
      coursedTower(into, { wide: 6, high: 12, batter: 0.2, slits: 3, corbels: false, merlon: 0, weathered: 0, vary: 0 }),
    ),
    broadAt = (from, to) => {
      let most = 0;
      for (let i = 0; i < corners.length; i += 3) if (corners[i + 1] >= from && corners[i + 1] <= to) most = Math.max(most, Math.hypot(corners[i], corners[i + 2])); // prettier-ignore
      return most;
    };
  assert.ok(broadAt(0, 0.5) > broadAt(11, 11.7) + 0.3, 'narrower at its head');
  assert.equal(joints.slits.length, 3);
  for (const { at } of joints.slits) {
    const place = new Vector3().setFromMatrixPosition(at),
      out = new Vector3(0, 0, 1).transformDirection(at);
    assert.ok(out.dot(place.clone().setY(0).normalize()) > 0.999);
  }
  assert.equal(joints.solids[0].round, true);
});

test('a sun cloth is tied at the height it is told and hangs through between', () => {
  const { corners } = built(into => yards.sunCloth(into, { up: 3, wide: 3.2, sag: 0.4 })),
    [low, high] = span(corners, 1);
  assert.ok(low > 2.5 && low < 2.7 && high < 3.15, `${low} to ${high}`);
  const [left, right] = span(corners, 0);
  assert.ok(left > -1.65 && right < 1.65);
});

test('a balustrade goes round the corners of its line, with a newel at each and a solid along each run', () => {
  const line = [
      [-3, 0],
      [-3, 4],
      [3, 4],
    ],
    { joints, corners } = built(into => terraces.balustrade(into, { line })),
    places = joints.newels.map(({ at }) => new Vector3().setFromMatrixPosition(at).toArray());
  assert.deepEqual(
    places.map(([x, , z]) => [x, z]),
    line,
  );
  const { solids } = standingGround(joints);
  assert.equal(solids.length, 2);
  near(solids[0].z, 2, 'the middle of the first run');
  near(Math.abs(Math.sin(solids[0].turn)), 1, 'which lies the other way');
  assert.ok(span(corners, 1)[1] < 1.2 && span(corners, 1)[0] > -1e-6);
});

test('a platform and a floor of flags carry a visitor where they are told to', () => {
  const treads = make => standingGround(built(make).joints).treads;
  assert.equal(treads(into => stones.wallMass(into, {})).length, 0);
  const [top] = treads(into => stones.wallMass(into, { wide: 6, deep: 4, high: 1.2, walked: true }));
  assert.deepEqual([top.y, top.halfWide, top.halfDeep], [1.2, 3, 2]);
  assert.equal(treads(into => masonry.flagFloor(into, { walked: true })).length, 1);
});

test('a squared timber used as a tread carries a foot at its drawn top', () => {
  const timber = { wide: 0.33, deep: 1.1, high: 0.74, up: 0.62, turn: Math.PI / 4 };
  const { joints, corners } = built(into => woods.post(into, { ...timber, walked: true }));
  const [top] = standingGround(joints).treads;
  near(top.y, span(corners, 1)[1], 'the visible top supports the foot');
  near(top.turn, timber.turn, 'the tread turns with the timber');
  assert.deepEqual([top.halfWide, top.halfDeep], [0.165, 0.55]);
  assert.equal(standingGround(built(into => woods.post(into, timber)).joints).treads.length, 0);
});

test('a floor of flags keeps its size with a border round it', () => {
  const across = options => span(built(into => masonry.flagFloor(into, { wide: 8, deep: 6, ...options })).corners, 0);
  assert.ok(Math.abs(across({})[0] - across({ border: 1, others: 0x998877 })[0]) < 0.05);
});

test('a bell hangs under its beam, and a hatch lies open beside its hole or shut over it', () => {
  const bell = built(into => belfries.hungBell(into, { wide: 1, up: 3 }));
  assert.ok(span(bell.corners, 1)[1] < 3.001, 'nothing over the beam it hangs from');
  near(new Vector3().setFromMatrixPosition(bell.joints.mouth.at).y, 3 - 0.26 - 0.06 - 0.9, 'its mouth');
  const [left, right] = span(built(into => belfries.floorHatch(into, { wide: 1, open: 1 })).corners, 0),
    [shutLeft] = span(built(into => belfries.floorHatch(into, { wide: 1, open: 0 })).corners, 0);
  assert.ok(left < -1.4 && right < 0.7 && shutLeft > -0.7, `${left} to ${right}, shut from ${shutLeft}`);
});

test('spikes stand on what they are told to stand on, from end to end of it', () => {
  const { corners } = built(into => masonry.wallSpikes(into, { fits: { wide: 9 }, missing: 0 }));
  const [low, high] = span(corners, 0);
  assert.ok(high - low > 8.9 && high - low < 9.4);
});

test("a still flame shines with a house's lit windows, and stands in any builder by itself", () => {
  const kit = houses.kitNew();
  stillFlame(houses.site(kit, { seed: 5 }), { high: 0.4 });
  assert.ok(kit.glass.count > 0 && kit.wall.count === 0);
  const alone = new GB();
  stillFlame(alone, { high: 0.4, bright: 1 });
  near(span([...alone.p], 1)[1], Math.fround(0.4), 'its tip');
});

test('a battered wall is as long and as high as it is told, leans back by its measure and has its walk behind its edge', () => {
  const { joints, corners } = built(into => battered.batteredWall(into, { long: 30, high: 10, deep: 12, leans: 4, piers: 0, sunk: 0 })),
    [low, high] = span(corners, 1),
    [back, front] = span(corners, 2),
    [left, right] = span(corners, 0),
    at = joint => new Vector3().setFromMatrixPosition(joint.at);
  assert.ok(right - left > 29.9 && right - left < 30.8);
  assert.ok(Math.abs(low) < 0.3 && high > 9.9 && high < 10.4);
  assert.ok(front > 5.9 && front < 6.4 && back > -6.2 && back < -5.7);
  near(at(joints.top).z, 2, 'its upper edge');
  near(at(joints.walk).z, -2, 'its walk');
  assert.equal(joints.walk.deep, 8);
  assert.equal(joints.solids[0].deep, 12);
  // nothing of the face stands before the slope, but for the bands
  for (let i = 0; i < corners.length; i += 3)
    if (corners[i + 1] > 5) assert.ok(corners[i + 2] < 6 - 4 * (corners[i + 1] / 10) + 0.5, `${corners[i + 2]} at ${corners[i + 1]}`);
});

test('the feet of a colossus stand on its plinth, side by side, their toes ahead', () => {
  const { joints, corners } = built(into => carved.colossusFeet(into, { plinth: [6, 1, 5], slab: 0.3 })),
    bare = built(into => carved.colossusFeet(into, { plinth: false }));
  near(new Vector3().setFromMatrixPosition(joints.top.at).y, 1.3, 'the top of the plinth');
  assert.ok(span(corners, 1)[1] > 2.4 && span(bare.corners, 1)[1] < 2.6);
  const [left, right] = span(bare.corners, 0);
  assert.ok(Math.abs(left + right) < 0.2 && right > 1.5 && right < 2);
  assert.ok(span(bare.corners, 2)[1] > 1.3);
});

test('a slab told to be uncut is noted as one stone', () => {
  const kit = houses.kitNew();
  stones.wallMass(houses.site(kit, {}), { wide: 2, deep: 0.5, high: 0.3, stuff: 'stone', uncut: true, vary: 0 });
  assert.equal(kit.stone.loose.length, 2);
});

test('a fallen roof hangs from its plates down to the floor, and what gave way first is gone', () => {
  const roof = told => built(into => fallen.fallenRoof(into, { wide: 6, deep: 8, high: 2.5, ...told })),
    { joints, corners } = roof(),
    count = told => roof(told).corners.length;
  near(joints.eaves[1].at.elements[12], 3, 'the plate to the right');
  assert.equal(joints.solids.length, 2);
  assert.ok(span(corners, 1)[0] < 0.6 && span(corners, 1)[1] < 3.2);
  assert.ok(span(corners, 0)[1] < 3.6, 'no board stands far out over the eaves');
  assert.ok(count({ gone: 0 }) > count({ gone: 0.5 }) && count({ gone: 0.5 }) > count({ gone: 1 }));
});

test('a house one can walk into has its doorway where it is told, and stops nobody in it', () => {
  const { joints, corners } = built(into =>
      stones.hollowWalls(into, { wide: 8, deep: 6, high: 4, doorWide: 2, doorHigh: 3, doorAside: 1.5 }),
    ),
    { doorway, flanks, others, solids } = joints;
  near(doorway.at.elements[12], 1.5, 'the doorway');
  assert.equal(others.length, 3);
  assert.deepEqual(
    flanks.map(({ at, wide }) => [at.elements[12] - wide / 2, at.elements[12] + wide / 2].map(x => +x.toFixed(6))),
    [
      [2.5, 4],
      [-4, 0.5],
    ],
  );
  assert.ok(solids.every(({ at, wide, deep }) => Math.abs(at.elements[12] - 1.5) > wide / 2 || Math.abs(at.elements[14] - 2.8) > deep / 2));
  assert.deepEqual(span(corners, 0).map(Math.round), [-4, 4]);
});

test('a stain of several strips begins raggedly under its joint, and one of a single strip along the whole of it', () => {
  const tops = told => {
    const into = createHouseKit({ shapes: createUnitShapes() }).site(createHouseKit({ shapes: createUnitShapes() }).kitNew(), { seed: 4 });
    marks.wallStains(into, { columns: [0], wide: 3, long: 8, ...told });
    const { position } = into.kit.stain.parts(false),
      heights = [];
    // a mark is two triangles, its upper corners the third and the fifth
    for (let i = 0; i < position.length; i += 18) heights.push(position[i + 7]);
    return heights;
  };
  assert.deepEqual(tops({}), [0]);
  const ragged = tops({ strips: 6, ragged: 0.6 });
  assert.equal(ragged.length, 6);
  assert.ok(new Set(ragged.map(y => y.toFixed(2))).size > 3 && ragged.every(y => y <= 0 && y > -5));
});

test("a colossus's finger stands as long as it is told, leans where it is told, and is thickest at the ground", () => {
  const upright = built(into => colossusFinger(into, { long: 12, thick: 2.6, sunk: 2, curls: 0 })),
    [low, high] = span(upright.corners, 1),
    [left, right] = span(upright.corners, 0);
  assert.ok(Math.abs(low + 2) < 1e-5 && Math.abs(high - 12) < 1e-5, `${low} to ${high}`);
  assert.ok(right - left > 2.5 && right - left < 3.2, `${right - left} across`);
  const { joints } = built(into => colossusFinger(into, { long: 12, curls: 0, leans: 0.5, leansTo: Math.PI / 2 })),
    tip = new Vector3().setFromMatrixPosition(joints.tip.at);
  near(tip.x, 12 * Math.sin(0.5), 'its tip, to its left');
  near(tip.z, 0, 'and no further out');
});

test('a slope of thatch is low at the front and high at the back, its eave hangs over the edge, and from afar it is one sheet', () => {
  const slope = told => built(into => thatchSlope(into, { wide: 9, deep: 4, rise: 1, hangs: 0.4, ...told })),
    { joints, corners } = slope(),
    at = side => corners.filter((_, i) => i % 3 === 1 && corners[i + 1] * side > 1.9);
  near(joints.eave.at.elements[14], 2, 'the eave');
  assert.ok(Math.min(...at(1)) < -0.3 && Math.max(...at(-1)) > 0.95);
  assert.ok(slope({ detail: 2 }).corners.length < corners.length / 8);
});

test('huts stand in ranks with lanes between, none quite in line, and none where they may not', () => {
  const plan = { x: -40, z: 0, ranks: 4, columns: 10, apart: [9, 13], lane: { after: 6, x: 30 }, seed: 5 },
    huts = hutRanks(plan, { clear: (x, z) => Math.hypot(x, z) > 6 });
  assert.ok(huts.length > 28 && huts.length < 40, `${huts.length}`);
  assert.deepEqual(hutRanks(plan, { clear: (x, z) => Math.hypot(x, z) > 6 }), huts);
  for (const { x, z, wide, deep, rank, column, turn } of huts) {
    assert.ok(Math.abs(z - rank * 13) <= 0.8 && wide <= 7.2 && deep >= 4 && Math.hypot(x, z) > 6);
    assert.equal(x, column < 6 ? -40 + column * 9 : 30 + (column - 6) * 9);
    assert.equal(turn, rank % 2 ? Math.PI : 0);
  }
});
