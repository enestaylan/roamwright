/**
 * What is built on a slope and against a cliff, and what is left of what burned: the ways up a hill, a pergola, a bridge's landings, stones seated in a
 * wall of the land, columns of basalt, and the finding of the ground they stand on.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { columnBlock, columnDrum } from '../geometry/land/column-drums.js';
import { fallOfGround, footOfWall, marchTo } from '../geometry/land/ground-march.js';
import { lawnAt } from '../geometry/land/lawn-map.js';
import { wallSeat } from '../geometry/land/wall-seat.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { buildAmphitheatre } from '../geometry/towns/amphitheatre.js';
import * as arbours from '../geometry/towns/arbour-parts.js';
import { bridgeDecks, buildBridgeLandings } from '../geometry/towns/bridge-landings.js';
import * as burned from '../geometry/towns/burned-parts.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { stairFlight } from '../geometry/towns/masonry-parts.js';
import * as slopes from '../geometry/towns/slope-parts.js';
import { layFarTower, towerParts } from '../geometry/towns/town-minaret.js';
import { mulberry32 } from '../math/numbers/random.js';
import { along, nearestAlong, nearestOn, wayThrough } from '../math/plane/ways.js';
import { groundMapsStep } from '../rendering/land/ground-maps.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
// builds into a fresh kit, on level ground if not said, and gives back every corner
function corners(build, groundAt = () => 0) {
  const kit = houses.kitNew();
  build(houses.site({ ...kit, groundAt }, { seed: 5 }), kit);
  return KIT_KEYS.flatMap(kind => [...kit[kind].p]);
}
const span = (points, axis) => {
  const values = points.filter((_, i) => i % 3 === axis);
  return [Math.min(...values), Math.max(...values)];
};
const close = (value, wanted, within, words) => assert.ok(Math.abs(value - wanted) <= within, `${words}: ${value}, not ${wanted}`);

for (const [name, part] of [slopes, arbours, burned].flatMap(Object.entries).filter(([, made]) => made.takes))
  test(`${name}: has a shape, stands where it is told, and is the same each time`, () => {
    const build = told => corners(into => part(into, told)),
      made = build({});
    assert.ok(made.length && made.every(Number.isFinite));
    assert.deepEqual(build({}), made);
    close(span(build({ aside: 7 }), 0)[0], span(made, 0)[0] + 7, 1e-3, 'moved aside');
  });

test('a stair and a path go up with the hill they are laid on', () => {
  const hill = (x, z) => 0.4 * z;
  for (const [name, points] of [
    ['hillStair', [[0, 0], [0, 20]]],
    ['benchedPath', [[0, 0], [0, 10], [0, 20]]],
  ]) {
    const made = corners(into => slopes[name](into, { onGround: true, points }), hill),
      highest = from => Math.max(...made.filter((_, i) => i % 3 === 1 && Math.abs(made[i + 1] - from) < 1.5));
    close(highest(19) - highest(1), 0.4 * 18, 1.5, name);
  } // prettier-ignore
});

test('a flight of stairs has its cheeks where it is told, and a paler lip on each step', () => {
  const told = { wide: 3, long: 4, rise: 2, cheek: 0.5 },
    build = more => corners(into => stairFlight(into, { ...told, ...more })),
    both = span(build({}), 0),
    left = span(build({ cheekAt: [-1] }), 0);
  close(both[1], 2, 0.1, 'a cheek on the right');
  close(left[1], 1.5, 0.05, 'none there');
  close(left[0], both[0], 1e-6, 'and one on the left');
  assert.ok(build({ nosing: 0.12 }).length > build({}).length);
});

test('a bridge comes down to its banks on causeways that its decks follow, and on none where the bank is as high', () => {
  const ground = x => (x > 0 ? 4.9 : 0),
    frame = { x: 0, z: 0, y: 5, len: 40, w: 3, dx: 1, dz: 0 },
    decks = bridgeDecks(frame, { ground, ramp: 20 });
  assert.equal(decks.length, 2, 'the span and one causeway');
  close(decks[1].x, -30, 1e-9, 'its middle');
  close(decks[1].y, 2.5, 1e-9, 'half way down');
  close(decks[1].k * decks[1].hz * 2, -5, 1e-9, 'down to the bank');
  const stone = new GB();
  buildBridgeLandings(stone, frame, { ground, ramp: 20, random: mulberry32(3) });
  const [west, east] = span(stone.p, 0);
  assert.ok(west < -40 && west > -52, `the causeway and its abutment end at ${west}`);
  assert.ok(east > 20 && east < 32, `the abutment alone at ${east}`);
});

test('the foot of a wall, the way down and a first spot are found by walking', () => {
  const mesa = (x, z) => Math.max(0, Math.min(20, (60 - Math.hypot(x, z)) * 4));
  assert.deepEqual(fallOfGround(mesa, 57, 0), [1, 0]);
  assert.deepEqual(fallOfGround(mesa, 200, 0), [0, 0], 'level');
  close(footOfWall(mesa, { x: 0, z: 0 }, [1, 0]).far, 62, 3, 'the foot');
  assert.equal(
    footOfWall(() => 3, { x: 0, z: 0 }, [1, 0]),
    null,
  );
  const up = marchTo({ x: 100, z: 0 }, [-1, 0], ({ x, z }) => mesa(x, z) > 2, { step: 1 });
  close(up.x, 59, 1.01, 'the first spot that is 2 m up');
});

test('a stone is seated where the rock begins behind all of it, and turned along with the wall', () => {
  const foot = { x: 0, z: 0, nx: 0, nz: -1 },
    lengths = { wide: 4, low: 5, high: 6 },
    level = wallSeat((x, z) => Math.max(0, z * 5), foot, lengths);
  close(level.near, 1.2, 0.41, 'near');
  assert.equal(level.bend, 0);
  // a wall that runs away from its foot to one side
  const askew = (x, z) => Math.max(0, (z - 5 + 0.5 * x) * 50),
    straight = wallSeat(askew, foot, lengths),
    bent = wallSeat(askew, foot, { ...lengths, bends: true });
  assert.ok(straight.far - straight.near > 1.4, 'a straight stone has to reach over the whole slope');
  assert.ok(bent.far - bent.near < 0.9, `one turned with it does not: ${bent.far - bent.near}`);
  close(Math.abs(bent.bend), Math.atan(0.5), 0.12, 'turned');
  assert.equal(
    wallSeat(() => 0, foot, lengths),
    null,
    'no wall',
  );
});

test('the nearest place on a way lies between its points too', () => {
  const way = wayThrough([[0, 0], [100, 0], [100, 50]]); // prettier-ignore
  close(nearestAlong(way, 30, 8), 30, 1e-9, 'on the first stretch');
  close(nearestAlong(way, 120, 20), 120, 1e-9, 'on the second');
  assert.equal(nearestOn(way, 30, 8), 0, 'where only its points are asked');
  close(along(way, nearestAlong(way, 30, 8), {}).x, 30, 1e-9, 'found again');
});

test('a block of columns stands within its oval, as high as it is told, with its frame left as it was', () => {
  const at = new Matrix4().makeTranslation(10, 0, 0),
    kept = at.clone(),
    block = new GB(),
    drum = new GB();
  columnBlock(block, { at, wide: 4, deep: 3, high: 9, random: mulberry32(2) });
  assert.ok(at.equals(kept));
  const [west, east] = span(block.p, 0);
  assert.ok(west > 4 && east < 16, `from ${west} to ${east}`);
  assert.ok(span(block.p, 1)[1] > 6 && span(block.p, 1)[1] < 13);
  columnDrum(drum, new Matrix4(), [0.1, 0.1, 0.1], mulberry32(2));
  assert.ok(span(drum.p, 1)[1] <= 1.05);
});

test('an arena has a floor of sand where it is told one', () => {
  const at = { x: 0, z: 0, y: 2 },
    bare = buildAmphitheatre(new GB(), at).builder.p.length,
    sanded = buildAmphitheatre(new GB(), at, { floor: 0xd8c49a }).builder.p;
  assert.equal(sanded.length - bare, 56 * 9);
  assert.deepEqual([...sanded.slice(-9)].slice(0, 3).map(Math.fround), [0, 2.02, 0].map(Math.fround), 'level, from its middle');
});

test('a tower lays its far parts in a town turned as it is', () => {
  const shape = { r: 2, height: 14, color: 0xb0a080, accent: 0x905040 },
    far = towerParts(shape).filter(part => part.far),
    laid = [],
    town = { add: (...told) => laid.push(told) };
  assert.equal(layFarTower(town, shape, { x: 30, y: 5, z: -10, turn: 0.4 }, hex => [hex, 0, 0]).length, far.length);
  assert.equal(laid.length, far.length);
  assert.ok(laid.every(([, x, y, z]) => Math.hypot(x - 30, z + 10) < 6 && y >= 4));
});

test('turf lies inside its lawn and gravel along its walks', () => {
  const lawn = { r: [0, 0, 20, 10], w: [[-20, 0, 20, 0]] };
  assert.deepEqual(lawnAt(lawn, 0, 0), { turf: 1, walk: 1 });
  assert.deepEqual(lawnAt(lawn, 0, 6), { turf: 1, walk: 0 });
  assert.equal(lawnAt(lawn, 0, 12).turf, 0);
});

test('a ground takes its maps by the names its shader reads them under', () => {
  const shader = { uniforms: {}, fragmentShader: '#include <emissivemap_fragment>' },
    map = { isTexture: true };
  groundMapsStep({ maps: { uLawn: map }, rect: [1, 2, 0.1, 0.2], define: 'LAWN', windows: true })(shader);
  assert.equal(shader.uniforms.uLawn.value, map);
  assert.deepEqual(shader.uniforms.uGroundMapR.value.toArray(), [1, 2, 0.1, 0.2]);
  assert.match(shader.fragmentShader, /#define LAWN\nuniform sampler2D uLawn;/);
  assert.match(shader.fragmentShader, /texture2D\(uLampMap/, 'lit windows throw their light on it');
});

const thing = (name, told) => corners((_, kit) => buildThing(kit, name, { seed: 3, ...told }));

test('a heap of straw is round and highest in its middle, and a bed as it was', () => {
  const heap = thing('straw', { wide: 2, deep: 2, high: 0.4, round: true, stalks: 0 }),
    out = heap.flatMap((x, i) => (i % 3 ? [] : [Math.hypot(x, heap[i + 2])]));
  assert.ok(Math.max(...out) < 1.12, `no corners to it: ${Math.max(...out)}`);
  assert.ok(span(heap, 1)[1] > 0.28);
  assert.ok(span(thing('straw', { wide: 2, deep: 2, stalks: 0 }), 1)[1] <= 0.051);
});

test('stones from a cliff lie the larger the further they rolled', () => {
  const places = rolled => {
      const kit = houses.kitNew();
      return buildThing(kit, 'scree', { wide: 40, deep: 40, least: 0.6, most: 0.7, rolled, seed: 4, stones: { count: 200 } }).stones.places;
    },
    size = (list, near) => {
      const some = list.filter(({ at }) => Math.hypot(at.elements[12], at.elements[14]) < 8 === near);
      return some.reduce((sum, { wide }) => sum + wide, 0) / some.length;
    };
  assert.ok(size(places(3), false) > 1.4 * size(places(3), true));
  close(size(places(1), false), size(places(1), true), 0.05, 'and all alike, if not told');
});

for (const [name, long] of [
  ['plough', 2.2],
  ['palmFrond', 2.4],
  ['helmet', 0.3],
])
  // prettier-ignore
  test(`${name}: made of real size, on the ground`, () => {
    const made = thing(name);
    assert.ok(made.length);
    const [back, front] = span(made, 2);
    close(front - back, long, long * 0.45, 'as long');
    assert.ok(span(made, 1)[0] > -0.1);
  });
test('a spade is among the tools that lie about', () => {
  assert.ok(thing('looseTool', { tool: 'spade' }).length);
});
