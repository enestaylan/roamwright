/** The furniture, vessels and small things of `geometry/props/`, and `furnish`, which sets them down in a room. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { assemble, assembleFitted, definePart } from '../geometry/builder/assemble.js';
import { GB } from '../geometry/builder/builder.js';
import { standAt, within } from '../geometry/props/craft.js';
import { curtainRod, pegs } from '../geometry/props/hanging-parts.js';
import { sward } from '../geometry/props/ground-parts.js';
import { leafClump, palmFrond } from '../geometry/props/leaf-parts.js';
import { hangingRope } from '../geometry/props/rope-parts.js';
import { sprig } from '../geometry/props/sprig-part.js';
import { tassel } from '../geometry/props/tassel-parts.js';
import { torc } from '../geometry/props/torc-part.js';
import { woundBand } from '../geometry/props/worn-parts.js';
import { plough } from '../geometry/props/farmyard-parts.js';
import { stoneHearth, trunk } from '../geometry/props/hearth-parts.js';
import { THINGS, buildThing } from '../geometry/props/thing-kinds.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { postBands } from '../geometry/props/ornament-parts.js';
import { plankTop } from '../geometry/props/plank-top.js';

function madeOf(name, options, list) {
  const into = new GB(),
    joints = buildThing(into, name, options, list);
  return { ...into.parts(false), joints, drawn: into.drawn };
}

// The least and the most of each axis, and how many triangles face against their own normals.
function measured({ position, normal, index }) {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity],
    corners = index ?? Array.from({ length: position.length / 3 }, (_, i) => i);
  position.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  // a leaf with both its sides drawn has every triangle twice, and one of the two winds against the normals they share
  const place = i =>
      position
        .slice(i * 3, i * 3 + 3)
        .map(value => value.toFixed(5))
        .join(),
    triangle = i =>
      [0, 1, 2]
        .map(k => place(corners[i + k]))
        .sort()
        .join('|'),
    times = new Map();
  for (let i = 0; i < corners.length; i += 3) times.set(triangle(i), (times.get(triangle(i)) ?? 0) + 1);
  let inward = 0;
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => corners[i + k] * 3),
      side = (from, to) => [0, 1, 2].map(k => position[to + k] - position[from + k]),
      [u, v] = [side(a, b), side(a, c)],
      face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      long = Math.hypot(...face);
    if (long < 1e-9) continue;
    const with3 = face.reduce((sum, value, k) => sum + value * (normal[a + k] + normal[b + k] + normal[c + k]), 0);
    if (with3 < -0.2 * long && times.get(triangle(i)) < 2) inward++;
  }
  return { low, high, inward };
}

// What is driven into the ground, or lies bedded in it, goes a little under it.
const BEDDED = [stoneHearth, trunk, plough, THINGS.ledgedStone.recipe.stone.part], // a plough's share is in the soil
  // roots go down into it as far as they are thick, and rock further than a stake
  deep = ({ recipe }) => (Object.values(recipe).some(({ part }) => 'groundAt' in part.takes || 'roots' in part.takes) ? -1.1 : -0.35),
  // a pole goes down as far as it is told
  driven = ({ recipe }) =>
    Math.max(
      0,
      ...Object.values(recipe).map(({ part, sunk, founded }) => sunk ?? founded ?? (part.takes.founded ?? part.takes.sunk)?.[0] ?? 0),
    ),
  HUNG = [curtainRod, hangingRope, pegs, tassel, sprig, torc, woundBand], // these hang from the origin, or are worn round it
  // what a hand holds, what is worn and what hangs (a sheet rolls down to a metre over the floor) has its origin there, not under it
  HELD = new Set(
    (
      'flake legOfMeat cutOfMeat clayBomb breachingCharge boneWhistle conch eel carriedChild swaddledChild slungPack leatherStrap ' +
      'breastplate spreadWings quiver rope hangingGlobe ringLamp wallScreen rollScreen glassCanopy domeAwning ' +
      'ceilingBox tubeLight downlight shadeLamp wallGlobe twinSpot exitSign wordSign hoseCabinet firstAidCase fuseBox alarmBox lightSwitch wallSocket roomSign warningPlate bedCurtain ' +
      'windowBlind smokeDetector domeCamera radioPoint ceilingGrille wallGrille spaceFrame wireDuct airUnit cardReader hungProjector wallSheet pinnedPrints aisleBoard gridCeiling'
    ).split(' '),
  ),
  TOLD = { rope: { to: [0, 1.5, 0] } }, // what cannot be made untold
  bedded = ({ recipe }) =>
    Object.values(recipe).some(({ part }) => 'sunk' in part.takes || 'founded' in part.takes || BEDDED.includes(part));

for (const [name, thing] of Object.entries(THINGS)) {
  const { title } = thing;
  test(`${title} stands on its foot, whole, and lighter from afar`, () => {
    const told = TOLD[name],
      near = madeOf(name, told),
      { low } = measured(near),
      { inward } = measured(madeOf(name, name === 'armsRack' ? { arms: null } : told)); // a sword's edges are rounded by their normals alone
    assert.ok(near.position.every(Number.isFinite) && near.color.every(value => value >= 0 && value <= 1));
    // a dry frond is stiff: it lies on its curled edges, its rib a few centimetres clear
    if (!HELD.has(name) && !thing.hangs && !Object.values(thing.recipe).some(({ part }) => HUNG.includes(part) || part === palmFrond))
      assert.ok(
        low[1] < 0.01 && low[1] > (bedded(thing) || deep(thing) < -1 ? Math.min(deep(thing), -driven(thing) - 0.05) : -0.01),
        `its foot is at ${low[1]}`,
      );
    // both faces of a leaf are lit as the clump it hangs in is, and both of a blade as the ground it grows on
    const leaves = Object.values(thing.recipe).some(({ part }) => part === leafClump || part === sward);
    const folds = name === 'openSack' ? 14 : near.drawn / 300; // a pinched seam in a cushion may, and the crease under a sack's rolled rim
    assert.ok(leaves || inward <= folds, `${inward} faces look inward`);
    assert.ok(madeOf(name, { ...told, detail: 2 }).drawn <= near.drawn);
    assert.deepEqual(madeOf(name, told).position, near.position, 'the same seed makes the same thing');
  });
}

for (const name of [
  'jar',
  'jug',
  'bottle',
  'flask',
  'cup',
  'goblet',
  'bowl',
  'dish',
  'plate',
  'basin',
  'inkwell',
  'tankard',
  'barrel',
  'basket',
  'roll',
])
  test(`the ${name} is as large as it is told, and what stops or holds it no larger for that`, () => {
    const { usual = {}, recipe } = THINGS[name],
      told = word => usual[word] ?? Object.values(recipe)[0].part.takes[word][0],
      size = { wide: told('wide') * 1.5, high: told('high') * 1.5 },
      { low, high } = measured(madeOf(name, size));
    // the cork and the handle may stand over
    assert.ok(high[1] - low[1] > size.high * 0.95 && high[1] - low[1] < size.high * 1.08, `high ${high[1] - low[1]}`);
    assert.ok(high[0] - low[0] > size.wide * 0.93 && high[0] - low[0] < size.wide * 1.45, `wide ${high[0] - low[0]}`);
  });

test('a lit word sign is centred on its wall fixing with the letters in front', () => {
  for (const height of [0.26, 0.42]) {
    const { low, high } = measured(madeOf('wordSign', { sign: { high: height } }));
    assert.ok(Math.abs(low[1] + height / 2) < 1e-5 && Math.abs(high[1] - height / 2) < 1e-5);
    assert.ok(Math.abs(low[2]) < 1e-5 && high[2] > 0.071);
  }
});

test('slats rest on their stone feet and carry the top joint with them', () => {
  const seat = madeOf('slattedBench', { high: 0.38, board: { thick: 0.07, planks: 6 } });
  assert.equal(measured(seat).high[1].toFixed(2), '0.45');
  assert.equal(seat.joints.board.top.at.elements[13].toFixed(2), '0.45');
});

test('the slats under a canopy fit its depth even when a single slat spans it', () => {
  const canopy = slatPitch => madeOf('doorCanopy', { deep: 0.8, posts: 0, lamps: 0, soffit: 'slats', slatPitch });
  const one = canopy(2),
    four = canopy(0.2);
  assert.ok(four.position.length > one.position.length);
  for (const roof of [one, four]) {
    const { low, high } = measured(roof);
    assert.ok(low[2] > -0.001 && high[2] < 0.801);
    assert.ok(low[1] < 2.8);
  }
});

test('the fascia of a panelled canopy has raised seams only at close range', () => {
  const face = (panels, detail) => measured(madeOf('doorCanopy', { posts: 0, lamps: 0, deep: 3, panels, detail })).high[2];
  assert.ok(face(4, 0) > face(1, 0));
  assert.equal(face(4, 1), face(1, 1));
});

test('a word goes to every part that takes it, and a size to the whole', () => {
  const { low, high } = measured(madeOf('table', { wide: 2, deep: 1, high: 0.5 }));
  assert.deepEqual(
    [high[0] - low[0], high[1], high[2] - low[2]].map(value => value.toFixed(2)),
    ['2.00', '0.50', '1.00'],
  );
  assert.ok(Math.abs(measured(madeOf('chair', { size: 0.5 })).high[1] - measured(madeOf('chair')).high[1] / 2) < 0.001);
  assert.throws(() => buildThing(new GB(), 'table', { height: 1 }), /height.*Did you mean/s);
});

test('what a row says of its part stands against the whole in a fitted recipe, and gives way in any other', () => {
  const told = [],
    plug = definePart('plug', { wide: [1, 0.1, 3, 'm'] }, (into, own) => void told.push(own.wide) ?? {}),
    recipe = { jar: { part: plug }, cork: { part: plug, wide: 0.2 } };
  assembleFitted(null, recipe, { wide: 2 });
  assembleFitted(null, recipe, { wide: 2, cork: { wide: 0.3 } });
  assemble(null, recipe, { wide: 2 });
  assert.deepEqual(told, [2, 0.2, 2, 0.3, 2, 2]);
  assert.throws(() => assembleFitted(null, recipe, { wade: 2 }), /wade.*Did you mean "wide"/s);
});

test('a world makes a kind of its own from the parts, and one of its own part', () => {
  const kinds = createKindList(),
    lattice = definePart('lattice', { wide: [1, 0.1, 3, 'm'], deep: [1, 0.1, 3, 'm'] }, (into, own) => {
      within(into, 'iron', own, builder => builder.box(0, 0, 0, own.wide, 0.02, own.deep, [0.1, 0.1, 0.1]));
      return { top: standAt(own, [0, 0.02, 0], own.wide, own.deep) };
    });
  defineKind(
    'thing',
    'altar',
    { title: 'Altar', recipe: { ...THINGS.table.recipe, board: { part: lattice, on: 'legs.top' } } },
    { list: kinds },
  );
  defineKind('thing', 'lowTable', { ...THINGS.table, title: 'Low table', usual: { wide: 1, deep: 1, high: 0.3 } }, { list: kinds });
  assert.ok(Math.abs(measured(madeOf('altar', {}, kinds)).high[1] - 0.77) < 0.02);
  assert.ok(Math.abs(measured(madeOf('lowTable', {}, kinds)).high[1] - 0.3) < 0.01);
});

test('a room learns from a thing itself what it bars, what it darkens and where its top is', () => {
  const room = startRoom('study', { x: 10, z: 0 }),
    table = furnish(room, 'table', { x: 1, z: 2, yaw: Math.PI / 2, wide: 1.6, deep: 0.8, high: 0.76 });
  assert.equal(room.solid.length, 1);
  const [{ x, z, hx, hz, rot }] = room.solid;
  assert.deepEqual(
    [x, z, hx, hz, rot].map(value => value.toFixed(2)),
    ['11.00', '2.00', '0.80', '0.40', '1.57'],
  );
  assert.equal(room.tops.length, 1);
  assert.ok(Math.abs(room.tops[0].top - 0.76) < 0.001 && room.tops[0].under > 0.5, 'there is room for knees under it');
  assert.ok(
    room.occluders.every(({ y, hy }) => y - hy > 0.5),
    'light goes by under a table',
  );
  furnish(room, 'jug', { on: table.board.top, x: 0.3 });
  assert.equal(room.solid.length + room.tops.length, 2, 'a jug on a table bars nobody');
  furnish(room, 'chest', { x: -2 });
  const chest = room.occluders.at(-1);
  assert.ok(chest.y - chest.hy < 0.03, 'a chest keeps the light out down to the floor');
  furnish(room, 'barrel', { x: -3 });
  assert.ok(room.solid.at(-1).r > 0.25, 'what is round bars as a circle');
  furnish(room, 'stool', { z: -2 });
  assert.equal(room.solid.length, 3, 'a stool is stepped round');
});

test('a jug on a turned table stands on its board', () => {
  const room = startRoom('hall', { x: 0, z: 0 }),
    { board } = furnish(room, 'table', { x: 2, yaw: Math.PI / 2 }),
    { body } = furnish(room, 'jug', { on: board.top, x: 0.5 });
  const [x, y, z] = body.inside.at.elements.slice(12);
  assert.ok(Math.abs(x - 2) < 0.01 && Math.abs(z + 0.5) < 0.01 && y > 0.76 && y < 0.78);
});

test('a part may be left out, or be another', () => {
  assert.ok(measured(madeOf('chair', { back: null })).high[1] < 0.5);
  assert.ok(measured(madeOf('stool', { seat: { part: plankTop, wide: 0.6, deep: 0.6 } })).high[0] > 0.29);
});

test('a counter is closed to those before it and open to the one behind it, and is as high as it is told', () => {
  const made = madeOf('counter', { wide: 4, deep: 0.6, high: 1.1 }),
    { low, high } = measured(made);
  assert.ok(Math.abs(high[1] - 1.1) < 0.005, `${high[1]}`);
  assert.ok(Math.abs(new Vector3().setFromMatrixPosition(made.joints.case.top.at).y - 1.1) < 1e-6);
  assert.ok(high[2] > 0.45 && low[2] > -0.34); // the foot rail stands out before it
  // without its rail and its panels it is boards
  const plain = madeOf('counter', { wide: 4, rail: null, front: { panelled: false } });
  assert.ok(plain.drawn < made.drawn);
  assert.equal(plain.joints.rail, undefined);
});

test('firewood lies course on course within the room it is given', () => {
  const { low, high } = measured(madeOf('firewood', { wide: 0.6, deep: 0.5, count: 9, thick: 0.1 }));
  assert.ok(high[0] - low[0] < 0.66 && high[2] - low[2] < 0.56);
  assert.ok(low[1] > -0.001 && high[1] > 0.15 && high[1] < 0.2, `${high[1]}`);
  assert.ok(measured(madeOf('logBasket')).high[1] > 0.36);
});

test('quills stand in an inkwell when it is told of some', () => {
  const bare = measured(madeOf('inkwell')),
    { high } = measured(madeOf('inkwell', { quills: { count: 2 } }));
  assert.ok(high[1] > bare.high[1] + 0.12);
});

test('a rack holds the tools it is told, those of each rail from the left, their points down and clear of the floor', () => {
  const told = { wide: 3, high: 2.4, frame: { hung: [0.5, 0.95], count: 6 }, arms: { tools: [['knife', ''], ['sword']] } },
    { joints, position } = madeOf('armsRack', told),
    empty = madeOf('armsRack', { ...told, arms: { tools: [['']] } });
  assert.equal(joints.frame.pegs.length, 12);
  assert.deepEqual([joints.frame.pegs[7].rail, joints.frame.pegs[7].nth], [1, 1]);
  const oneKnife = madeOf('armsRack', { ...told, arms: { tools: [['knife', '', '', '', '', ''], ['']] } }),
    knife = oneKnife.position.length - empty.position.length;
  assert.ok(knife > 0 && position.length > empty.position.length + 3 * knife);
  const { low, high } = measured({
    position: oneKnife.position.slice(empty.position.length),
    normal: oneKnife.normal.slice(empty.position.length),
  });
  assert.ok(low[1] > 0.7 && high[1] < 1.5 && high[0] < -0.9, `${low} to ${high}`);
});

test('a stone coffin is hollow, and its lid may lie aside', () => {
  const { joints } = madeOf('stoneCoffin', { wide: 1.2, long: 2.4, high: 0.9, foot: 0.2, thick: 0.2, lid: 0.12, aside: 0.4 }),
    { inside, lid, rim } = joints.coffin;
  assert.deepEqual(
    [inside.wide, inside.deep, inside.high].map(v => +v.toFixed(3)),
    [0.8, 2, 0.7],
  );
  assert.ok(Math.abs(new Vector3().setFromMatrixPosition(lid.at).x - 0.4) < 1e-6);
  assert.ok(Math.abs(new Vector3().setFromMatrixPosition(rim.at).y - 0.9) < 1e-6);
});

test('a fireplace has its fire within its opening and room on its mantel', () => {
  const made = madeOf('fireplace', { wide: 2.8, high: 1.5, deep: 0.8, mantel: 0.3, hood: 1.4 }),
    { breast, coals } = made.joints,
    [flame, hook, shelf] = [coals.flame, breast.hook, breast.shelf].map(({ at }) => new Vector3().setFromMatrixPosition(at)),
    { high, low } = measured(made);
  assert.ok(Math.abs(flame.x) < 1e-6 && flame.y > 0.2 && flame.y < 1.5 && flame.z > 0 && flame.z < 0.8);
  assert.ok(Math.abs(hook.y - 1.5) < 1e-6 && Math.abs(shelf.y - 1.8) < 1e-6);
  assert.ok(Math.abs(high[1] - 3.2) < 1e-6 && low[2] > -0.001, 'its hood is over its mantel, and its back is against the wall');
  assert.ok(measured(madeOf('fireplace', { hood: 0 })).high[1] < 1.75);
  assert.throws(() => madeOf('fireplace', { wide: 1, breast: { pier: 0.6 } }), /leave no opening/);
});

test('the pieces of a broken jar lie round what is left of it', () => {
  const { high, low } = measured(madeOf('brokenJar', { flung: 1.6 })),
    flat = measured(madeOf('brokenJar', { left: 0 }));
  assert.ok(high[0] < 1 && low[0] > -1 && high[1] > 0.15 && high[1] < 0.6);
  assert.ok(flat.high[1] < 0.2, `${flat.high[1]}`);
});

test('fruit is heaped over the rim of a bowl that is lower than one of them', () => {
  const { high } = measured(madeOf('fruitBowl', { high: 0.05 }));
  assert.ok(high[1] > 0.08, `${high[1]}`);
});

test('a rug is woven with as many lozenges as it is told of, along its longer side', () => {
  const plain = madeOf('rug', { wide: 1.6, deep: 3 }).drawn;
  assert.equal(madeOf('rug', { wide: 1.6, deep: 3, lozenges: 5 }).drawn - plain, 5 * 2 * (madeOf('rug', { wide: 1.6, deep: 3, lozenges: 1 }).drawn - plain) / 2); // prettier-ignore
});

test('a stone that shines says where its light is', () => {
  const { joints } = madeOf('crystalSconce', {}),
    at = new Vector3().setFromMatrixPosition(joints.stone.glow.at);
  assert.ok(at.z > 0.2 && at.y > 0.3);
});

test('bands lie round the posts of a seat, also where they lean or splay', () => {
  const { throne } = THINGS,
    round = { part: postBands, wide: null, deep: null },
    banded = {
      ...throne.recipe,
      legs: { ...throne.recipe.legs, splay: 0.2 },
      shoes: { ...round, on: 'legs.posts', bands: [0] },
      rings: { ...round, on: 'back.posts', bands: [1] },
    },
    into = new GB(),
    joints = assembleFitted(into, banded, throne.usual),
    where = joint => new Vector3(0, joint.high, 0).applyMatrix4(joint.at);
  assert.equal(joints.shoes.length, 4);
  assert.equal(joints.rings.length, 2);
  joints.back.posts.forEach((post, i) => {
    const head = new Vector3().setFromMatrixPosition(joints.back.heads[i].at);
    assert.ok(where(post).distanceTo(head) < 1e-6);
  });
  for (const post of joints.legs.posts) assert.ok(Math.abs(where(post).y - (throne.usual.high - throne.recipe.seat.thick)) < 0.05);
});

test('a log split down its length is the half of it, on its back with the riven face up', () => {
  const heights = split => {
    const { position } = madeOf('logSeat', { long: 4, thick: 0.6, split });
    return position.filter((_, i) => i % 3 === 1);
  };
  const [whole, half] = [heights(false), heights(true)];
  assert.ok(Math.abs(Math.min(...half) - Math.min(...whole)) < 0.01);
  assert.ok(Math.max(...half) < 0.65 * Math.max(...whole));
});

test('letters on a wall say what the thing is told, as a plan of a house writes it, and not only what its part is', () => {
  const drawn = told => madeOf('wallName', told).drawn;
  assert.notDeepEqual(drawn({ text: 'I' }), drawn({}), 'the name told is the one that stands there');
  assert.deepEqual(drawn({ text: 'EA', high: 0.7 }), drawn({ letters: { text: 'EA', high: 0.7 } }));
});
