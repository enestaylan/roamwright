/**
 * Round halls, barrel roofs, stacks of logs, a ship's stocks, coppice and the strands wound or hung on a building: each keeps the measures it is
 * told, and stands in a town and in a room alike.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { raiseInRoom } from '../geometry/towns/room-houses.js';
import { GB } from '../geometry/builder/builder.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { standingGround } from '../geometry/ground/standing-ground.js';
import { carvedCoil, windingBand } from '../geometry/towns/carved-parts.js';
import { hungStrips } from '../geometry/towns/front-parts.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createLandmarks } from '../geometry/towns/landmarks.js';
import { placedThing } from '../geometry/towns/placed-thing.js';
import { seatTiers, staveCone } from '../geometry/towns/round-hall-parts.js';
import { doorSteps, drumMass, pillar, wallMass } from '../geometry/towns/stonework-parts.js';
import { hullCradle, logStack } from '../geometry/towns/timber-yard-parts.js';
import { barrelRoof, vaultNet } from '../geometry/towns/vault-parts.js';
import { plankBridge } from '../geometry/towns/bridge-parts.js';
import { raiseHouses } from '../geometry/towns/raised-houses.js';
import { beamRoof } from '../geometry/towns/shed-parts.js';
import { laidHide } from '../geometry/towns/yard-parts.js';
import { boarding, ladder, post } from '../geometry/towns/woodwork-parts.js';
import { mulberry32 } from '../math/numbers/random.js';
import { defineKind } from '../runtime/kinds/kinds.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const near = (a, b, words, by = 1e-4) => assert.ok(Math.abs(a - b) < by, `${words}: ${a}, not ${b}`);
function built(build) {
  const kit = houses.kitNew(),
    joints = build(houses.site(kit, { seed: 5 }));
  return { joints, corners: KIT_KEYS.flatMap(key => [...kit[key].p]) };
}
// Every corner written with the way its face looks: x, y, z and the three of its normal.
function facing(build, stuff) {
  const kit = houses.kitNew();
  build(houses.site(kit, { seed: 5 }));
  const { position, normal } = kit[stuff].parts();
  return Array.from({ length: position.length / 3 }, (_, i) => [...position.slice(i * 3, i * 3 + 3), ...normal.slice(i * 3, i * 3 + 3)]);
}
const span = (corners, axis) => {
  const along = corners.filter((_, i) => i % 3 === axis);
  return [Math.min(...along), Math.max(...along)];
};

test('tiers rise round a floor, and carry a walker on every side of each', () => {
  const { joints, corners } = built(into => seatTiers(into, { rings: [5, 7, 9], rise: 0.5, sides: 16 })),
    { treads } = standingGround(joints);
  assert.equal(treads.length, 32);
  near(treads[0].y, 0.5, 'the first tier');
  near(treads[31].y, 1, 'the second');
  near(span(corners, 1)[1], 1, 'nothing over it');
  assert.ok(
    corners.every((_, i) => i % 3 || Math.hypot(corners[i], corners[i + 2]) > 4.9),
    'the floor is free',
  );
  assert.equal(joints.tiers.length, 2);
});

test('a cone of a roof stands on its eaves and leaves its smoke hole open', () => {
  const { joints, corners } = built(into => staveCone(into, { wide: 20, hole: 2, pitch: 0.5, thick: 0.3 }));
  near(span(corners, 1)[0], -0.3, 'its underside at the eaves');
  near(joints.hole.at.elements[13], 4.5, 'the hole');
  assert.ok(
    corners.every((_, i) => i % 3 || Math.hypot(corners[i], corners[i + 2]) > 0.95),
    'open to the sky',
  );
});

test('a barrel roof covers the walls it stands on and closes at both ends', () => {
  const { joints, corners } = built(into => {
    const { top } = wallMass(into, { wide: 10, deep: 16, high: 4 });
    return barrelRoof(into, { at: top.at, fits: top, rise: 5, over: 0.5, eave: 1, ribs: 5 });
  });
  near(span(corners, 0)[1], 5.5, 'past its sides', 0.2);
  near(span(corners, 2)[1], 9, 'past its ends');
  near(span(corners, 1)[1], 9, 'its crown', 0.2);
  const outside = facing(into => barrelRoof(into, { wide: 10, deep: 16, rise: 5 }), 'roof');
  // each corner has a face that looks out: up from its slopes, away along it from its ends
  assert.ok(outside.some(([, y, , , up]) => y > 4.5 && up > 0.9));
  for (const end of [-1, 1]) assert.ok(outside.some(([, , z, , , ahead]) => Math.abs(z - end * 8) < 0.01 && ahead * end > 0.9));
  assert.equal(joints.ties.length, 5);
  near(joints.ties[0].at.elements[14], -8, 'the first tie');
});

test('logs lie course on course on their bearers, and a hull has a pair of shores to a block', () => {
  const { joints, corners } = built(into => logStack(into, { long: 10, uneven: 0, thick: 0.4, count: 5, courses: 3, lifts: 0.6 }));
  near(span(corners, 1)[1], joints.top.at.elements[13], 'its top', 0.02);
  near(span(corners, 0)[1], 5, 'its end');
  assert.equal(standingGround(joints).solids.length, 1);
  const plain = built(into => hullCradle(into, { count: 6 })).corners.length;
  assert.equal(plain, 6 * 3 * 12 * 9, 'a block and two shores, six times');
});

test('what winds, hangs or is climbed keeps to its shaft, its opening and its height', () => {
  const band = built(into => windingBand(into, { wide: 1, high: 5, thick: 0.05 })).corners;
  assert.ok(band.every((_, i) => i % 3 || Math.hypot(band[i], band[i + 2]) < 0.56));
  const strips = built(into => hungStrips(into, { wide: 3, high: 2.4, rise: 0.8 })).corners;
  near(span(strips, 1)[1], 3.2, 'the head of the arch', 0.05);
  const net = built(into => vaultNet(into, { wide: 8, rise: 3, long: 10, along: 4, across: 6 })).corners;
  near(span(net, 2)[1], 5, 'its end', 0.1);
  const rungs = built(into => ladder(into, { high: 3, reach: 0, round: true, rung: 0.02 })).corners;
  assert.ok(span(rungs, 1)[1] >= 3);
});

test('a round floor and a wet flight carry a walker', () => {
  const { treads } = standingGround(built(into => drumMass(into, { wide: 6, high: 1, walked: true })).joints);
  assert.equal(treads.length, 8);
  near(treads[0].y, 1, 'its top');
  const flight = built(into => doorSteps(into, { count: 6, wet: 0x111111, wetSteps: 2 })).joints;
  assert.equal(flight.treads.length, 6);
});

test('a coppice stool grows leaves at the end of every pole and fork', () => {
  const into = new GB(),
    { poles, leaves } = buildThing(into, 'coppiceStool', { boughs: 4, detail: 1 });
  assert.equal(poles.length, 4);
  assert.equal(leaves.length, 12); // each pole's own end and its two forks'
});

defineKind('house', 'testGate', {
  title: 'Gate for a test',
  usual: { stuff: 'polished' },
  recipe: {
    posts: { part: pillar, aside: 2, pair: true, high: 4, foot: 0 },
    wall: { part: wallMass, ahead: -1, wide: 1, deep: 1, high: 1, stuff: 'wall' },
  },
});

test('a piece of building stands in a room as a thing does, in the room’s own surfaces', () => {
  const room = startRoom('hall', { x: 100, z: 50 });
  const [joints] = raiseInRoom(room, [{ kind: 'testGate', x: 3, y: 0.5, z: -4, turn: Math.PI / 2 }], houses);
  assert.ok(room.B.polished.count > 0 && room.B.plaster.count > 0);
  assert.equal(room.solid.length, 3);
  near(room.solid[0].x, 103, 'a post lies across the turn');
  near(Math.abs(room.solid[0].z - 46), 2, 'and aside of its middle');
  near(joints.posts[0].top.at.elements[13], 4, 'its joints are its own, over its foot');
  near(span([...room.B.polished.p], 1)[0], 0.5, 'it stands on its dais');
  assert.equal(room.B.polished.M ?? null, null, 'the room’s builders are as they were');
  raiseInRoom(room, [{ kind: 'testGate', bars: false }], houses);
  assert.equal(room.solid.length, 3);
});

test('a landmark may stand by the plan’s own middle, in a town that is turned', () => {
  const { raise } = createLandmarks({ houses, plots: {} }),
    kit = {
      kit: houses.kitNew(),
      ...{ grey: new GB(), stone: new GB() },
      f: { yaw: Math.PI / 2, world: (u, v) => [-v, -u] },
      Y: () => 2,
      solid: () => {},
      ...{ sp: { decks: [] }, doors: [], workers: [], orders: [] },
    };
  defineKind('house', 'testBlock', {
    title: 'Block for a test',
    recipe: { block: { part: wallMass, wide: 2, deep: 8, high: 1, sunk: 0, stuff: 'farStone' } },
  });
  raise(kit, [{ at: [10, 0], kind: 'testBlock', seed: 1 }], mulberry32(1));
  const [low, high] = span([...kit.stone.p], 2);
  near(low, -11, 'ten metres along the plan');
  near(high, -9, 'ten metres along the plan');
  near(span([...kit.stone.p], 0)[1], 4, 'turned with it');
});

test('a roof on beams keeps its ridge and its eaves where it is told, and closes its gables', () => {
  const told = { wide: 8, deep: 10, rise: 3, over: 0.5, eave: 0.5, thick: 0.2, beam: 0.3 },
    { joints, corners } = built(into => beamRoof(into, { ...told, ties: 3, rafters: 3 }));
  near(span(corners, 2)[1], 5.58, 'its eave');
  near(joints.ridge.at.elements[13], 3.3, 'its ridge');
  assert.ok(span(corners, 1)[1] < 3.4);
  assert.equal(joints.ties.length, 3);
  assert.ok(built(into => beamRoof(into, { ...told, gables: 8 })).corners.length > corners.length);
});

test('a plank bridge rises from bank to bank on piles that reach the ground, and carries a visitor up its slope', () => {
  const kit = houses.kitNew(),
    bed = (aside, ahead) => -4 + Math.abs(ahead) / 4,
    joints = plankBridge(houses.site({ ...kit, groundAt: bed }, { seed: 1 }), { wide: 3, long: 12, climbs: 1.2, piles: 3, sunk: 0.5 }),
    { treads } = standingGround(joints);
  near(treads[0].slope, 0.1, 'its slope');
  near(joints.ends[0].at.elements[13], 0.6, 'its front end');
  near(span([...kit.wood.p], 1)[0], -4.5, 'its middle piles stand in the bed');
  const decks = [],
    set = { Y: () => 5, build: draw => draw(houses.kitNew()), block: () => {}, floor: deck => decks.push(deck) };
  defineKind('house', 'testBridge', { title: 'Bridge for a test', recipe: { bridge: { part: plankBridge, long: 12, climbs: 1.2 } } });
  raiseHouses(set, [{ kind: 'testBridge', x: 7, turn: Math.PI / 2, up: 1 }], houses);
  near(decks[0].y, 6, 'its deck');
  near(decks[0].s, 1, 'turned with it');
  near(decks[0].k, 0.1, 'and sloping');
});

test('a bridge may arch over with nothing under it, its rails on posts of their own', () => {
  const { joints, corners } = built(into => plankBridge(into, { wide: 2, long: 16, rise: 3, piles: 0, rails: [1], posts: 9 }));
  near(joints.ends[0].at.elements[13], 0, 'its end');
  const [low, high] = span(corners, 1);
  assert.ok(low > -1.2 && low < -0.3, `its foot at ${low}`);
  assert.ok(high > 3.9 && high < 4.2, `its rail at ${high}`);
  const { treads } = joints;
  assert.ok(treads.length > 4 && treads[0].slope > 0.5 && treads.at(-1).slope < -0.5, 'one walks up it and down again');
  near(Math.max(...treads.map(({ at }) => at.elements[13])), 3, 'to its middle', 0.1);
});

test('a stack of logs that burned is charred at one end only', () => {
  const front = burnt => {
    const kit = houses.kitNew();
    logStack(houses.site(kit, { seed: 2 }), { long: 8, uneven: 0, count: 6, courses: 3, bearer: 0, burnt, bark: 0xffffff, char: 0 });
    const { p, c } = kit.wood;
    return [...c].flatMap((tone, i) => (i % 3 === 0 && tone < 0.1 ? [p[i]] : []));
  };
  assert.equal(front(0).length, 0);
  const dark = front(1);
  assert.ok(dark.length && Math.min(...dark) > 1.9 && Math.max(...dark) > 4, `${Math.min(...dark)}`);
});

test('a coil carved on a wall is as broad as it is told and stands out before it', () => {
  const { corners, joints } = built(into => carvedCoil(into, { wide: 3, high: 2, turns: 2, thick: 0.4 }));
  const [left, right] = span(corners, 0);
  assert.ok(right - left > 2.8 && right - left < 3.05, `${right - left} m`);
  assert.ok(span(corners, 1)[0] > -0.05 && span(corners, 1)[1] < 2.05);
  near(joints.middle.at.elements[13], 1, 'its middle', 0.2);
  const before = facing(into => carvedCoil(into, { wide: 3, rings: 0 }), 'stone').filter(([, , z]) => z > 0.1);
  assert.ok(before.length && before.every(([, , , , , out]) => out > 0), 'its front looks out of the wall');
});

test('a house that has foundered leans over whole, about its own foot', () => {
  const kit = houses.kitNew(),
    set = { Y: () => 0, build: draw => draw(kit), block: () => {} };
  defineKind('house', 'testMast', { title: 'Mast for a test', recipe: { mast: { part: post, wide: 0.2, high: 10 } } });
  raiseHouses(set, [{ kind: 'testMast', heel: Math.PI / 2 }], houses);
  const [left, right] = span([...kit.wood.p], 0);
  near(left, -10, 'its head lies ten metres to its left', 0.01);
  near(right, 0, 'and its foot where it was', 0.01);
});

test('a board laid on a bank lies as the bank does', () => {
  const kit = houses.kitNew();
  boarding(houses.site({ ...kit, groundAt: x => x / 2 }, { seed: 1 }), {
    wide: 2,
    long: 2,
    count: 1,
    thick: 0.1,
    seam: 0,
    onGround: 'laid',
  });
  const [low, high] = span([...kit.wood.p], 1);
  assert.ok(low < -0.43 && high > 0.52, `${low} to ${high}`);
  const hide = built(into => laidHide(into, { wide: 1, long: 2 })).corners;
  near(span(hide, 2)[1], 1, 'as long as it is told');
  assert.ok(
    facing(into => laidHide(into, {}), 'cloth').every(([, , , , up]) => up > 0.5),
    'its upper face is drawn',
  );
});

test('a bench placed in a building gives back its own joints, and people lean on it where it stands', () => {
  const bench = { kind: 'settle', aside: 3, up: 1, ahead: 2, turn: Math.PI / 2, told: { wide: 2, high: 0.5, back: { tall: 0.5 } } },
    { joints } = built(into => placedThing(into, bench)),
    [x, y, z] = joints.seat.top.at.elements.slice(12);
  near(x, 3, 'aside');
  near(y, 1.5, 'the height of its seat');
  near(z, 2, 'ahead');
  assert.ok(joints.back.crest.at.elements[12] < 2.95, 'its back is behind it as it is turned');
  assert.deepEqual(joints.solids, []);
});
