// Carts and wagons from parts: what the parts take, where their joints are, and how a whole moves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Euler, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { createMovingWhole } from '../rendering/vehicles/moving-whole.js';
import { mulberry32, createHash } from '../math/numbers/random.js';
import { createNoise } from '../math/numbers/noise.js';
import { assemble } from '../geometry/builder/assemble.js';
import { GB } from '../geometry/builder/builder.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { splitMoving } from '../geometry/builder/moving-parts.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createProps } from '../geometry/props/props.js';
import { axle, bed, sides } from '../geometry/vehicles/cart-frame.js';
import { paddedHarness, shafts } from '../geometry/vehicles/cart-draught.js';
import { CARTS, buildCart } from '../geometry/vehicles/cart-kinds.js';
import { panelRow } from '../geometry/vehicles/coach-fittings.js';
import { facePatches, roofSheets } from '../geometry/vehicles/coach-wear.js';
import { wheel } from '../geometry/vehicles/cart-wheel.js';
import { movePart } from '../motion/machines/part-moves.js';
import { jointOnVehicle } from '../motion/vehicles/vehicle-reach.js';
import { ROLLING, layOnWay, pointOnVehicle, straightWay, vehicleLie } from '../motion/vehicles/vehicle-rolling.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const PLANK_CART = {
  axle: { part: axle, high: 0.8, wide: 1 },
  wheels: { part: wheel, on: 'axle.ends', spokes: 0 },
  bed: { part: bed, on: 'axle.bed', long: 1.4, wide: 0.8 },
  sides: { part: sides, on: 'bed.deck', high: 0.25 },
  handles: { part: shafts, on: 'bed.front', long: 1.1, wide: 0.6 },
};

const near = (value, wanted, by = 0.002, what = '') => assert.ok(Math.abs(value - wanted) <= by, `${what} ${value} is not ${wanted}`);
const placeOf = ({ at }) => at.elements.slice(12, 15);

// The places of a builder's corners, moved by `at`.
function corners(into, at = new Matrix4()) {
  const { position } = into.parts(false),
    list = [];
  for (let i = 0; i < position.length; i += 3) list.push(new Vector3(position[i], position[i + 1], position[i + 2]).applyMatrix4(at));
  return list;
}
const lowest = list => Math.min(...list.map(({ y }) => y));

test('each kind stands on its wheels, its bed level over them', () => {
  for (const [name, high] of [
    ['cart', 0.74],
    ['wagon', 0.95],
    ['tiltWagon', 0.95],
    ['flatbed', 0.95],
    ['oxCart', 0.74],
    ['oxWagon', 0.95],
    ['horseWagon', 0.95],
  ]) {
    const into = new GB(),
      { bed: planks } = buildCart(into, name);
    near(placeOf(planks.deck)[1], high, 0.01, name);
    near(lowest(corners(into)), 0, 0.01, `${name}: its foot`);
    assert.ok(CARTS[name].title && Object.values(CARTS[name].moves).includes('rolls'));
  }
});

test('a wheel by itself stands on the ground, and a broken one has lost a share of its rim', () => {
  const whole = new GB(),
    broken = new GB();
  wheel(whole, { high: 1.4 });
  wheel(broken, { high: 1.4, broken: 0.25 });
  const list = corners(whole);
  near(lowest(list), 0, 0.01);
  near(Math.max(...list.map(({ y }) => y)), 1.4, 0.01);
  assert.ok(broken.count < whole.count * 0.85 && broken.count > whole.count * 0.6);
  assert.throws(() => wheel(new GB(), { high: 900 }), /high/);
});

test('a cart of ones own is a recipe of the same parts', () => {
  const into = new GB(),
    joints = assemble(into, PLANK_CART, { wood: 0x8a6a48 });
  assert.equal(joints.wheels.length, 2);
  near(lowest(corners(into)), 0, 0.02);
  assert.throws(() => assemble(new GB(), PLANK_CART, { wheles: { high: 2 } }), /wheles/);
});

// All corners of the parts of a whole that moves, put back in their places.
function putBack(parts) {
  const frames = [],
    list = [];
  parts.forEach(({ places, into }, i) => {
    for (const { on, at } of places) {
      const frame = on < 0 ? at.clone() : frames[on].clone().multiply(at);
      frames[i] ??= frame;
      list.push(...corners(into, frame));
    }
  });
  return list;
}

test('taken apart along its joints, a wagon is the wagon it was, all its wheels of one shape', () => {
  const { recipe, moves } = CARTS.oxWagon,
    whole = new GB(),
    rounded = ({ x, y, z }) => `${Math.round(x * 25)} ${Math.round(y * 25)} ${Math.round(z * 25)}`;
  assemble(whole, recipe, { bench: null, seed: 4 });
  const parts = splitMoving(() => new GB(), recipe, moves, { bench: null, seed: 4 }),
    list = putBack(parts);
  assert.deepEqual(
    parts.map(({ name, how, places }) => [name, how, places.length]),
    [
      ['', '', 1],
      ['fore', 'steers', 1],
      ['foreWheels', 'rolls', 4],
    ],
  );
  // the small wheels are the large ones' shape, so a corner may lie a finger's breadth off
  const found = new Set();
  for (const corner of list)
    for (const x of [-0.02, 0.02])
      for (const y of [-0.02, 0.02])
        for (const z of [-0.02, 0.02]) found.add(rounded({ x: corner.x + x, y: corner.y + y, z: corner.z + z }));
  const wanted = corners(whole),
    missing = wanted.filter(corner => !found.has(rounded(corner)));
  assert.ok(missing.length < wanted.length * 0.03, `${missing.length} of ${wanted.length} corners are elsewhere`);
  assert.ok('yoke' in parts[1].joints && 'pole' in parts[1].joints, 'pole and yoke turn with the fore axle');
});

test('a coach stands on its wheels, hangs on its springs, and its load is on its roof', () => {
  const { recipe, moves } = CARTS.coach,
    whole = new GB(),
    joints = buildCart(whole, 'coach', { seed: 2 }),
    parts = splitMoving(() => new GB(), recipe, moves),
    body = parts.find(({ name }) => name === 'body');
  near(lowest(corners(whole)), 0, 0.02);
  assert.equal(body.how, 'gives');
  for (const name of ['roof', 'rack', 'doors', 'box', 'boot', 'lamps']) assert.ok(name in body.joints, `${name} goes with the body`);
  assert.equal(joints.doors.length, 2);
  near(joints.doors[0].step.at.elements[12], -joints.doors[1].step.at.elements[12]);
  // each wheel is clear of the body beside it, and each brake stands behind its own
  for (const { at, deep } of joints.aft.ends) {
    const [x, high, z] = at.elements.slice(12, 15),
      beside = corners(body.into, body.places[0].at).filter(corner => Math.hypot(corner.y - high, corner.z - z) < deep / 2),
      reach = Math.max(...beside.map(corner => corner.x * Math.sign(x)));
    assert.ok(reach < Math.abs(x) - 0.08, `the body reaches ${reach} beside a wheel at ${x}`);
  }
  assert.equal(joints.brakes.length, 2);
  for (const { shoe } of joints.brakes) assert.ok(shoe.at.elements[14] < joints.aft.ends[0].at.elements[14]);
});

test('a moving part is where its vehicle has gone', () => {
  const placed = new Matrix4().makeTranslation(1, 0.5, 2),
    lie = { ...vehicleLie(), travel: Math.PI / 4, steer: 0.3, give: 0.05 }, // a quarter round for a wheel a metre high
    after = (how, at, ...point) => new Vector3(...point).applyMatrix4(movePart(at.clone(), how, { on: -1, at, high: 1 }, lie)).toArray();
  near(after('gives', placed, 0, 0, 0)[1], 0.55);
  near(after('steers', placed, 0, 0, 1)[0], 1 + Math.sin(0.3));
  // the top of a wheel goes ahead, on the left as on the right
  for (const side of [-1, 1]) {
    const hub = placed.clone().multiply(new Matrix4().makeRotationY((side * Math.PI) / 2));
    after('rolls', hub, 0, 0.5, 0).forEach((value, i) => near(value, [1, 0.5, 2.5][i]));
  }
});

test('a vehicle lies on its way: along it, up its slopes, its fore axle to where it is drawn', () => {
  const reach = { fore: 1.2, aft: -1.2, drawn: 4 },
    still = { rough: 0, turn: ROLLING.turn },
    lie = vehicleLie(),
    lay = way => layOnWay(way, reach, 12, lie, still);
  assert.equal(
    lay(ahead => ({ x: 0, y: 0, z: ahead })),
    lie,
  );
  near(lie.yaw, 0);
  near(lie.steer, 0);
  near(lie.z, 0);
  lay(ahead => ({ x: 0, y: ahead * 0.1, z: ahead }));
  near(lie.pitch, -Math.atan(0.1)); // its front is higher
  near(lie.y, 0);
  lay(ahead => ({ x: 20 - 20 * Math.cos(ahead / 20), y: 0, z: 20 * Math.sin(ahead / 20) })); // round to +x
  assert.ok(lie.steer > 0.05 && lie.steer < 0.2, `turned ${lie.steer}`);
  lay(ahead => (ahead > 1.3 ? { x: 9, y: 0, z: 1.2 } : { x: 0, y: 0, z: ahead }));
  near(lie.steer, ROLLING.turn); // no farther than its wheels let it
});

test('a straight way keeps to the ground, and a point of a vehicle goes where the vehicle lies', () => {
  const slope = (x, z) => 5 + z * 0.1,
    way = straightWay(slope, { x: 3, heading: Math.PI, origin: { x: 0, z: 40 } }),
    { x, y, z } = way(10);
  near(x, 3);
  near(z, -10);
  near(y, -1); // measured from the ground at its origin
  near(straightWay(slope, { z: 20 })(10).y, 8);
  const lie = layOnWay(way, { fore: 1.2, aft: -1.2, drawn: 1.2 }, 0, vehicleLie(), { rough: 0, turn: 0 }),
    { x: tipX, y: tipY, z: tipZ } = pointOnVehicle(lie, { ahead: 4 });
  near(tipX, 3);
  near(tipY, tipZ * 0.1); // on the road still, that falls evenly
  near(Math.hypot(tipX - lie.x, tipY - lie.y, tipZ - lie.z), 4);
  // it turns as three.js has it
  const leans = { x: 1, y: 2, z: 3, yaw: 0.7, pitch: -0.3, roll: 0.2, steer: 0 },
    as = new Vector3(0.9, 1.1, 2.5).applyEuler(new Euler(-0.3, 0.7, 0.2, 'YXZ')).add(new Vector3(1, 2, 3)),
    at = pointOnVehicle(leans, { side: 0.9, up: 1.1, ahead: 2.5 });
  for (const axis of ['x', 'y', 'z']) near(at[axis], as[axis]);
});

test('props load a vehicle with what is usual for it, or what is asked, of a kind of the worlds own too', () => {
  const list = createKindList(),
    shapes = createUnitShapes(),
    houseKit = createHouseKit({ shapes }),
    { propCart, propVehicle } = createProps({ houseKit, shapes, vnoise: createNoise(13).vnoise, hash: createHash(13), list }),
    built = build => {
      const kit = houseKit.kitNew();
      houseKit.kitAt(kit, 0, 0, 0, 0, false, build, mulberry32(5));
      return kit.cloth.count + kit.wood.count;
    };
  const bare = built((kit, random) => propCart(kit, random, { load: null }));
  for (const load of ['sacks', 'crates', 'sheaves']) assert.ok(built((kit, random) => propCart(kit, random, { load })) > bare, load);
  assert.throws(() => built((kit, random) => propCart(kit, random, { load: 'stars' })), /no load "stars"/);
  assert.throws(() => built((kit, random) => propVehicle(kit, random, 'sledge')), /sledge/);
  defineKind('vehicle', 'plankCart', { recipe: PLANK_CART, moves: { wheels: 'rolls' } }, { list });
  assert.ok(built((kit, random) => propVehicle(kit, random, 'plankCart')) > 300);
});

test('one vehicle by itself: a node for each part that moves, its wheels one shape, turned by the way it has gone', () => {
  const paint = new MeshBasicMaterial(),
    dressed = [],
    cart = createMovingWhole(CARTS.horseWagon, {
      newInto: () => new GB(),
      meshesOf: (into, parent) => into.mesh(paint, parent),
      dress: (joints, into, name) => dressed.push(name),
    }),
    wheels = Object.entries(cart.nodes).flatMap(([name, nodes]) => (/wheel/i.test(name) ? nodes : []));
  assert.ok(dressed.includes('') && dressed.length === new Set(dressed).size, 'each shape is dressed once');
  assert.equal(wheels.length, 4);
  assert.ok(cart.joints.bed.deck && cart.beasts.length, 'its joints and its beasts are told');
  assert.equal(wheels.at(-1).children[0].geometry, wheels.at(-2).children[0].geometry);

  const before = wheels.at(-1).matrix.clone(),
    lie = cart.follow(ahead => ({ x: 3, y: 1, z: 12 + ahead }), 0.4);
  near(cart.group.position.x, 3);
  near(cart.group.position.z, 12);
  near(lie.travel, 0.4);
  const spoke = new Vector3(0, 1, 0),
    turned = spoke.clone().transformDirection(wheels.at(-1).matrix).angleTo(spoke.transformDirection(before));
  near(turned, 0.4 / before.elements[13], 0.01); // as high as its hub
});

test('a joint of a vehicle is told where it is on the whole, also of a part that stands on one that steers', () => {
  const { recipe, moves } = CARTS.oxWagon,
    built = assemble(new GB(), recipe, {}).pole.tip.at.elements,
    { side, up, ahead } = jointOnVehicle(
      splitMoving(() => new GB(), recipe, moves),
      'pole',
      'tip',
    );
  near(side, built[12]);
  near(up, built[13]);
  near(ahead, built[14]);
  assert.throws(() => jointOnVehicle([], 'pole', 'tip'), /pole\.tip/);
});

test('of a wreck, the planks and boards that are gone are not there, and the others where they were', () => {
  const corners = build => {
      const into = new GB();
      build(into);
      return into.parts(false).position.length / 9;
    },
    planks = gone => corners(into => bed(into, { planks: 6, gone })),
    boards = gone => corners(into => sides(into, { boards: 3, front: false, tail: false, gone }));
  assert.equal(planks(null) - planks([1, 4]), 2 * (planks(null) - planks([0])));
  assert.equal(boards(null) - boards([0, 3, 5]), 3 * (boards(null) - boards([2])));
  assert.ok(boards([0, 1, 2, 3, 4, 5]) > 0, 'its staves still stand');
});

test('soot lies on a coach’s side and not past it, sheets on its roof, and a part that is null is left out of one that moves', () => {
  const yard = new GB();
  facePatches(yard, { wide: 4, high: 2, count: 60, proud: 0.03 });
  for (const { x, y, z } of corners(yard))
    assert.ok(Math.abs(x) <= 2.001 && y >= -0.001 && y <= 2.001 && z > 0.02 && z < 0.08, `${x} ${y} ${z}`);
  const roof = new GB();
  roofSheets(roof, { wide: 2, long: 6, over: 0.05, askew: 0 });
  near(Math.max(...corners(roof).map(({ x }) => x)), 1.05, 0.06);
  const rich = new GB();
  panelRow(rich, { long: 3, up: 0.4, high: 0.4 });
  for (const { x, y } of corners(rich)) assert.ok(Math.abs(x) < 1.6 && y > 0.3 && y < 0.9, `${x} ${y}`);
  const { recipe, moves } = CARTS.oxWagon;
  assert.deepEqual(
    splitMoving(() => new GB(), { ...recipe, bench: null }, moves, { seed: 4 }).map(({ name }) => name),
    ['', 'fore', 'foreWheels'],
  );
});

test('a padded collar sits on the neck of a horse that stands lower than its wagon', () => {
  const harness = new GB(),
    horse = new Matrix4().makeTranslation(0.8, -0.5, 4),
    { neck } = paddedHarness(harness, { horse, tip: [0, 1, 4.6], bar: [0, 0.5, 2.3] });
  assert.deepEqual(
    placeOf(neck).map(value => Math.round(value * 100) / 100),
    [0.8, 0.81, 4.68],
  );
  near(Math.min(...corners(harness).map(({ y }) => y)), 0.44, 0.04, 'its lowest is the foot of the collar');
});
