// Machines from parts: that each stands and turns where it should, that what it does is worked out from the moment alone, and what they cost to draw.
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { footOutlines } from '../geometry/ground/foot-outlines.js';
import { assembleAs } from '../geometry/builder/posed-build.js';
import * as gates from '../geometry/machines/gate-parts.js';
import * as gears from '../geometry/machines/gear-parts.js';
import * as lifting from '../geometry/machines/lifting-parts.js';
import * as mining from '../geometry/machines/mine-parts.js';
import * as sieges from '../geometry/machines/siege-parts.js';
import { OUTWARD } from '../geometry/machines/gate-kinds.js';
import { MACHINES, buildMachine } from '../geometry/machines/machine-kinds.js';
import { placedMachine } from '../geometry/machines/placed-machine.js';
import { splitMoving } from '../geometry/builder/moving-parts.js';
import { buildShip, shipKinds } from '../geometry/ships/ship-kinds.js';
import { CARTS, buildCart } from '../geometry/vehicles/cart-kinds.js';
import { addHouses } from '../motion/solids/house-solids.js';
import { LOOSED, WOUND, goesToAndFro, hoists, looses, machineState, opens, strikes, workOf } from '../motion/machines/machine-work.js';
import { movePart } from '../motion/machines/part-moves.js';
import { poseParts } from '../motion/machines/pose-parts.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { MACHINE_FIELDS } from '../rendering/machines/machine-fields.js';
import { createMachines } from '../rendering/machines/machines.js';
import { createMovingWhole } from '../rendering/vehicles/moving-whole.js';
import { createKindList, defineKind, kindOf } from '../runtime/kinds/kinds.js';
import '../examples/small-world-crane.js';

const near = (value, wanted, by = 0.02, what = '') => assert.ok(Math.abs(value - wanted) <= by, `${what} ${value} is not ${wanted}`),
  newInto = () => new GB(),
  corners = into => Array.from({ length: into.count / 3 }, (_, i) => new Vector3(...into.p.subarray(i * 3, i * 3 + 3))),
  spanOf = (list, axis) => [Math.min(...list.map(at => at[axis])), Math.max(...list.map(at => at[axis]))],
  built = (kind, options, how) => {
    const into = new GB(),
      joints = buildMachine(into, kind, options, how);
    return { into, joints, list: corners(into) };
  },
  placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at);
// The corners of one part of a kind as it does what the state says.
function partAt(kind, name, state, options) {
  const { recipe, moves } = MACHINES[kind] ?? kind,
    parts = splitMoving(newInto, recipe, moves, options),
    posed = poseParts(parts);
  posed.pose({ ...machineState(), ...state });
  return parts.flatMap((part, i) =>
    part.name === name ? posed.parts[i].frames.flatMap(frame => corners(part.into).map(at => at.applyMatrix4(frame))) : [],
  );
}

test('a machine is a part of a building where its recipe says, and stops a walker where it is told to', () => {
  const alone = new GB(),
    three = new GB();
  buildMachine(alone, 'ballista', { seed: 3 }, { state: LOOSED });
  const made = placedMachine(three, { kind: 'ballista', seed: 3, up: 6, row: 3, gap: 12, state: LOOSED, solid: [2, 3] }),
    [low] = spanOf(corners(alone), 'y'),
    [from, to] = spanOf(corners(three), 'x');
  near(spanOf(corners(three), 'y')[0] - low, 6);
  assert.ok(to - from > 24 && three.count > alone.count * 2.5);
  assert.deepEqual(
    made.map(({ solids: [{ at, wide, deep }] }) => [Math.round(placeOf({ at }).x), wide, deep]),
    [-12, 0, 12].map(x => [x, 2, 3]),
  );
});

test('a machine, a cart and a ship stand whole in a builder that has an origin of its own', () => {
  const wholes = {
    machines: [Object.keys(MACHINES), (into, kind) => buildMachine(into, kind, { seed: 3 })],
    carts: [Object.keys(CARTS), (into, kind) => buildCart(into, kind, { seed: 3 })],
    ships: [Object.keys(shipKinds()), (into, kind) => buildShip(into, kind, { seed: 3 })],
  };
  for (const [kinds, build] of Object.values(wholes))
    for (const kind of kinds) {
      const [here, there] = [0, 512].map(x => {
        const into = new GB();
        into.ox = x;
        build(into, kind);
        assert.equal(into.ox, x, kind);
        return corners(into);
      });
      const [low, high] = here.reduce(([least, most], { x }) => [Math.min(least, x), Math.max(most, x)], [Infinity, -Infinity]), // a stone is another there, so that only where they all lie can be told
        astray = there.filter(({ x }) => x - 512 < low - 0.3 || x - 512 > high + 0.3);
      assert.equal(astray.length, 0, `${kind}: ${astray.length} of ${there.length} corners are elsewhere`);
    }
});

test('each machine stands on the ground, near, in the middle and far, and its moving parts are its own', () => {
  for (const [name, { title, recipe, moves, works }] of Object.entries(MACHINES)) {
    assert.ok(title && works, name);
    for (const part in moves) assert.ok(part in recipe, `${name}: ${part}`);
    const counts = [0, 1, 2].map(detail => {
      const { into, list } = built(name, { detail });
      assert.ok(!into.p.some(Number.isNaN), name);
      const [low, high] = spanOf(list, 'y');
      assert.ok(low < 0.01 && (low > -0.62 || name === 'swingBridge') && high > 0.9, `${name} goes from ${low} to ${high}`);
      return into.count;
    });
    assert.ok(counts[2] <= counts[0], `${name} is no finer far away`);
  }
});

test('every part builds by itself, and refuses a word it does not know', () => {
  for (const [name, part] of Object.entries({ ...gates, ...gears, ...lifting, ...mining, ...sieges })) {
    if (!part.takes) continue;
    const into = new GB();
    part(into, {});
    assert.ok(into.count > 100 && !into.p.some(Number.isNaN), name);
    assert.equal(into.M, null, `${name} leaves the builder as it was`);
    assert.throws(() => part(new GB(), { lonh: 3 }), /has no "lonh"/);
  }
  assert.throws(() => gears.burden(new GB(), { of: 'gold' }), /sacks, stone, crate, container/);
});

test('what runs on wheels has them all on the ground, and they turn as far as it goes', () => {
  for (const kind of ['oreTub', 'siegeTower', 'ram']) {
    const { recipe, moves } = MACHINES[kind],
      parts = splitMoving(newInto, recipe, moves),
      wheels = parts.find(({ how }) => how === 'rolls'),
      highest = Math.max(...corners(wheels.into).map(({ x, y }) => Math.hypot(x, y)));
    assert.ok(wheels.places.length >= 4, kind);
    for (const { at, high } of wheels.places) {
      near(at.elements[13], high / 2, 0.001, `${kind}: its axle`);
      near(high / 2, highest, kind === 'oreTub' ? 0.05 : 0.015, `${kind}: its tread`); // a tub's flange goes down beside the rail
    }
  }
});

test('built as it stands at a moment, a machine is its moving parts in their places', () => {
  const state = { drawn: 0.6, held: true, flown: -1 },
    { recipe, moves } = MACHINES.mangonel,
    parts = splitMoving(newInto, recipe, moves),
    posed = poseParts(parts),
    into = new GB();
  posed.pose(state);
  const wanted = parts.flatMap(({ into: shape }, i) =>
    posed.parts[i].frames.filter(frame => frame.determinant()).flatMap(frame => corners(shape).map(at => at.applyMatrix4(frame))),
  );
  const joints = assembleAs(into, recipe, moves, {}, state);
  const list = corners(into);
  assert.equal(list.length, wanted.length);
  for (const axis of ['x', 'y', 'z']) {
    const [ours, theirs] = [list, wanted].map(all => all.map(at => at[axis]).toSorted((a, b) => a - b));
    assert.ok(ours.every((value, i) => Math.abs(value - theirs[i]) < 1e-3));
  }
  assert.ok(placeOf(joints.arm.tip).y > placeOf(joints.frame.skein).y);
  // and in a kit that stands somewhere, with a builder to each stuff
  const kit = Object.fromEntries(
    ['wood', 'trim', 'cloth', 'stone'].map(stuff => [stuff, Object.assign(new GB(), { M: new Matrix4().makeTranslation(50, 0, 0) })]),
  );
  buildMachine(kit, 'gate', {}, { state: { open: 1 } });
  assert.ok(Object.values(kit).every(({ M }) => M.elements[12] === 50));
  const [from, to] = spanOf(corners(kit.wood), 'x');
  assert.ok(from > 46 && to < 54);
});

test('a gate opens both its leaves to one side, or to the other if its kind says so', () => {
  const shut = partAt('gate', 'leaves', { open: 0 }),
    open = partAt('gate', 'leaves', { open: 1 });
  assert.ok(spanOf(shut, 'z').every(z => Math.abs(z) < 0.2));
  near(spanOf(shut, 'x')[0], -spanOf(shut, 'x')[1]);
  assert.ok(
    open.every(({ x, z }) => Math.abs(x) > 1.2 && z > -0.2),
    'the way is clear',
  );
  const { recipe } = MACHINES.gate,
    out = splitMoving(newInto, recipe, { leaves: OUTWARD }),
    posed = poseParts(out);
  posed.pose({ open: 1 });
  assert.ok(posed.parts[1].frames.flatMap(frame => corners(out[1].into).map(at => at.applyMatrix4(frame))).every(({ z }) => z < 0.2));
});

test('a portcullis goes up over a rider, a drawbridge lies level and stands up, a bridge turns out of the way', () => {
  const { lift } = poseParts(splitMoving(newInto, MACHINES.portcullis.recipe, MACHINES.portcullis.moves));
  assert.ok(spanOf(partAt('portcullis', 'grille', {}), 'y')[0] < 0.02);
  assert.ok(spanOf(partAt('portcullis', 'grille', { haul: lift }), 'y')[0] > 2.7);
  const down = partAt('drawbridge', 'deck', { open: 1 }),
    up = partAt('drawbridge', 'deck', { open: 0 });
  assert.ok(spanOf(down, 'z')[1] > 4.5 && spanOf(down, 'y')[1] < 0.05);
  assert.ok(spanOf(up, 'z')[1] < 1.2 && spanOf(up, 'y')[1] > 4);
  assert.ok(spanOf(partAt('swingBridge', 'deck', { open: 0 }), 'z')[1] < 2);
  assert.ok(spanOf(partAt('barrier', 'boom', { open: 1 }), 'y')[1] > 4);
  assert.ok(spanOf(partAt('slidingGate', 'leaf', { open: 1 }), 'x')[1] < -1.8);
});

test('a crane hauls its hook up by the metre, and its rope goes from the one to the other', () => {
  const { recipe, moves } = MACHINES.jibCrane,
    parts = splitMoving(newInto, recipe, moves),
    posed = poseParts(parts),
    hook = parts.findIndex(({ name }) => name === 'hook'),
    fall = parts.findIndex(({ name }) => name === 'fall'),
    at = (part, ...point) => new Vector3(...point).applyMatrix4(posed.parts[part].frames[0]);
  posed.pose({ haul: 0, slew: 0 });
  const low = at(hook, 0, 0, 0);
  for (const [haul, slew] of [
    [1.5, 0],
    [posed.lift, 1.2],
  ]) {
    // prettier-ignore
    posed.pose({ haul, slew });
    const now = at(hook, 0, 0, 0);
    near(now.y - low.y, haul);
    near(Math.atan2(now.x, now.z), slew);
    near(at(fall, 0, 0, 0).distanceTo(now), 0);
    const end = at(fall, 0, 0, parts[fall].places[0].high);
    near(end.x, now.x);
    assert.ok(end.y > now.y + 0.2, 'the hook stays under its block');
  }
  // the same drum turned by a rope: twice round for twice its girth
  const [{ at: joint, high }] = parts.find(({ name }) => name === 'drum').places,
    girth = high * Math.PI,
    frame = movePart(joint.clone(), 'winds', { at: joint, high }, { haul: girth / 4 });
  near(
    new Vector3(1, 0, 0)
      .applyMatrix4(frame)
      .sub(placeOf({ at: joint }))
      .dot(new Vector3(1, 0, 0).transformDirection(joint)),
    0,
  );
});

test('a trebuchet is wound to the ground, throws, and stands up; its weight hangs plumb', () => {
  const tipOf = state => spanOf(partAt('trebuchet', 'arm', state), 'y');
  assert.ok(tipOf(WOUND)[0] > 0.2 && tipOf(WOUND)[0] < 1);
  assert.ok(tipOf(LOOSED)[1] > 14);
  for (const drawn of [0, 0.4, 1]) {
    const weight = partAt('trebuchet', 'weight', { drawn, held: true }),
      [low, high] = spanOf(weight, 'y');
    near(high - low, 2.35, 0.25, 'it hangs down');
    assert.ok(low > 0.3, `clear of the ground at ${drawn}: ${low}`);
  }
  assert.equal(
    built('trebuchet', {}, { state: LOOSED }).into.count < built('trebuchet').into.count,
    true,
    'its stone has gone, and its winding rope',
  );
  // however high it is made, its arm comes down to where men can lay the sling
  assert.ok(spanOf(partAt('trebuchet', 'arm', WOUND, { frame: { high: 4.4, arm: 6 } }), 'y')[0] > 0.3);
});

test('what a machine does is worked out from the moment alone, and never leaps', () => {
  const reach = { lift: 5 };
  for (const [works, field, fastest] of [
    [hoists(), 'haul', 1.1],
    [hoists({ turn: 1.7 }), 'slew', 0.6],
    [opens({ every: 40 }), 'open', 0.4],
    [strikes(), 'swing', 3],
    [looses(), 'drawn', 3],
    [goesToAndFro(), 'travel', 2.5],
  ]) {
    const state = machineState(1),
      at = time => (Object.assign(state, { time }), works(state, reach), state[field]);
    let before = at(0),
      least = before,
      most = before;
    for (let i = 1; i < 120 * 60; i++) {
      const now = at(i / 60);
      assert.ok(Math.abs(now - before) * 60 <= fastest + 1e-9, `${field} goes ${Math.abs(now - before) * 60} a second at ${i / 60}`);
      before = now;
      [least, most] = [Math.min(least, now), Math.max(most, now)];
    }
    assert.ok(most - least > 0.3, `${field} moves`);
    const later = at(77);
    at(3);
    assert.equal(at(77), later);
  }
  const state = machineState();
  for (const [hour, open] of [
    [5, 0],
    [6.2, 1],
    [19.9, 1],
    [20.2, 0],
    [23, 0],
  ]) {
    // prettier-ignore
    state.hour = hour;
    opens()(state, reach);
    near(state.open, open, 0.001, `at ${hour}`);
  }
  state.hour = 1;
  opens({ hours: [21, 4] })(state, reach); // by night
  assert.equal(state.open, 1);
  workOf([hoists(), strikes()])(Object.assign(state, { time: 7 }), reach);
  assert.ok(state.haul && state.swing);
});

test('many machines of one make cost the draws of one, and each keeps its own time', () => {
  const parent = new Group(),
    row = { kind: 'jibCrane', x: 0, z: 0 },
    one = createMachines({ parent, machines: [row] }),
    many = createMachines({
      parent,
      machines: [row, { ...row, x: 20, yaw: 1 }, { ...row, x: 40, seed: 5 }, { ...row, x: 60, options: { burden: { of: 'crate' } } }],
      groundAt: x => x / 10,
    });
  assert.equal(many.group.children.length, one.group.children.length * 2, 'the one with a crate is of another make');
  many.update(11);
  assert.equal(new Set(many.machines.map(({ state }) => state.haul)).size > 1, true);
  assert.equal(new Set(many.machines.map(({ state }) => state.phase)).size, 4);
  assert.equal(many.machines[1].y, 2);
  const matrices = many.group.children[1].instanceMatrix.array.slice();
  many.update(30);
  assert.notDeepEqual(many.group.children[1].instanceMatrix.array, matrices);
  many.update(11);
  assert.deepEqual(many.group.children[1].instanceMatrix.array, matrices, 'wound back, all is as it was');
  assert.ok(many.group.children.every(({ boundingSphere: { radius } }) => radius > 10));
  many.dispose();
  one.dispose();
  assert.equal(parent.children.length, 0);
  assert.ok('kind' in MACHINE_FIELDS);
});

test('one walks through an open gate and not through a shut one, and always round its posts', () => {
  let hour = 3;
  const machines = createMachines({ parent: new Group(), machines: [{ kind: 'gate', x: 10, z: 5 }] }),
    spaces = createSpaces({ id: 'yard' }),
    show = () => machines.update(1, { hour });
  show();
  addHouses(spaces, machines.outlines);
  const isWall = (x, fromZ, toZ) => spaces.overheads.some(({ wall }) => wall?.(x, fromZ, x, toZ, 0));
  assert.equal(isWall(10, 6, 5.4), true);
  hour = 12;
  show();
  assert.equal(isWall(10, 6, 5.4), false);
  assert.equal(isWall(8.1, 6, 5.4), true);
  const posts = new GB();
  for (const x of [-2, 2]) posts.box(x, 0, 0, 0.4, 3, 0.4, [1, 1, 1]);
  assert.equal(footOutlines(posts.p).length, 2);
});

test('a machine of ones own is a row like theirs, drawn alone or among others', () => {
  const kinds = createKindList();
  defineKind(
    'machine',
    'wheelCrane',
    {
      ...MACHINES.crane,
      title: 'Tread-wheel crane',
      recipe: { ...MACHINES.crane.recipe, drum: { part: gears.treadwheel, on: 'winch.drum' } },
    },
    { list: kinds },
  );
  const { machines } = createMachines({ parent: new Group(), machines: [{ kind: 'wheelCrane', x: 0, z: 0 }], kinds });
  assert.equal(machines[0].name, 'Tread-wheel crane');
  assert.throws(() => createMachines({ parent: new Group(), machines: [{ kind: 'wheelCrane', x: 0, z: 0 }] }), /wheelCrane/);
  assert.throws(() => splitMoving(newInto, MACHINES.crane.recipe, { drum: 'wind' }), /"winds"/);
  const alone = createMovingWhole(MACHINES.portcullis, { newInto, meshesOf() {} });
  alone.move({ haul: alone.lift });
  assert.ok(alone.nodes.grille[0].matrix.elements[13] > 2.7);
  assert.equal(alone.nodes.chains.length, 2);
  assert.equal(alone.nodes.chains[0].parent, alone.group);
});

test('the small world’s own crane, told in under forty lines, stands and hauls by itself', () => {
  const lines = readFileSync(new URL('../examples/small-world-crane.js', import.meta.url), 'utf8').split('\n');
  assert.ok(lines.length < 40);
  const {
      machines: [crane],
      ...yard
    } = createMachines({ parent: new Group(), machines: [{ kind: 'treadCrane', x: 0, z: 0 }] }),
    hauls = [0, 5, 10, 18, 30].map(time => (yard.update(time), crane.state.haul));
  assert.ok(Math.max(...hauls) - Math.min(...hauls) > 3, `it lifts its crate: ${hauls}`);
  const wheel = partAt(kindOf('machine', 'treadCrane'), 'drum', {});
  assert.ok(spanOf(wheel, 'y')[0] > 0.05, `its wheel turns clear of the ground, at ${spanOf(wheel, 'y')}`);
});
