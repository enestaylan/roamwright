/** A farmyard's well, trough, bales and straw, a shield by itself, arms on their rack wherever it stands, cobbles, and what lies on sloping ground. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { wellCurb, windlass } from '../geometry/props/farmyard-parts.js';
import { shield } from '../geometry/props/shield-parts.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { raiseHouses } from '../geometry/towns/raised-houses.js';
import { cobbles, heavedPaving } from '../geometry/towns/rough-parts.js';
import { yardWall } from '../geometry/towns/stonework-parts.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  axis = (list, k) => [...list].filter((_, i) => i % 3 === k),
  span = (list, k) => [Math.min(...axis(list, k)), Math.max(...axis(list, k))],
  close = (a, b, by, words) => assert.ok(Math.abs(a - b) <= by, `${words}: ${a}, not ${b}`),
  at = joint => new Vector3().setFromMatrixPosition(joint.at);

function made(name, told, frame) {
  const into = new GB();
  if (frame) into.M = frame;
  const joints = buildThing(into, name, told),
    { position } = into.parts(false);
  return { joints, position, triangles: into.drawn / 3 };
}

test('a well is as wide and as high as it is told, its windlass stands beside the curb and its bucket hangs over the shaft', () => {
  const { joints, position } = made('well', { wide: 2, curb: { high: 0.9 }, frame: { high: 2.4 } });
  close(at(joints.curb.rim).y, 0.9, 0.05, 'the rim');
  const { x, y, z } = at(joints.frame.hung);
  close(Math.hypot(x, z), 0, 0.1, 'the bucket hangs over the middle');
  assert.ok(y > at(joints.curb.water).y && y < 2.4);
  const into = new GB(),
    { foot } = wellCurb(into, { wide: 2 }),
    curb = into.drawn;
  windlass(into, { fits: foot });
  const posts = into.parts(false).position.slice(0);
  assert.ok(into.drawn > curb && span(posts, 0)[1] > 1, 'its posts stand outside the curb');
  assert.ok(span(position, 1)[1] > 2.3);
});

test('a trough holds water as full as it is told, of stone or of planks', () => {
  for (const of of ['stone', 'wood']) {
    const { position } = made('trough', { long: 3, deep: 0.8, high: 0.6, of });
    close(span(position, 0)[1] - span(position, 0)[0], 3, 0.15, `${of}: its length lies across`);
    close(span(position, 1)[1], 0.6, 0.05, `${of}: its rim`);
  }
  assert.notDeepEqual([...made('trough', { full: 0.2 }).position], [...made('trough', { full: 0.8 }).position]);
  assert.throws(() => made('trough', { of: 'glass' }), /glass/);
});

test('a bale lies on the ground, round or square, and loose straw keeps to its floor', () => {
  for (const round of [false, true]) {
    const { position, joints } = made('strawBale', { round, long: 1.2, wide: 0.6, high: 0.5, ragged: 0, stalks: 0 });
    close(span(position, 1)[0], 0, 0.04, 'its underside');
    close(span(position, 0)[1] - span(position, 0)[0], 1.2, 0.15, 'its length');
    close(at(joints.bale.top).y, span(position, 1)[1], 0.05, 'what is laid on it');
  }
  const floor = made('straw', { wide: 5, deep: 3, stalks: 80 });
  for (const [k, wide] of [[0, 5], [2, 3]]) assert.ok(span(floor.position, k)[1] < wide / 2 + 0.3); // prettier-ignore
});

test('a shield stands on its lowest edge in each of its shapes, and is refused another', () => {
  for (const shape of ['round', 'oblong', 'kite']) {
    const { position } = made('shield', { shape, wide: 0.6, high: 1 });
    close(span(position, 1)[0], 0, 0.05, `${shape}: its foot`);
    close(span(position, 1)[1], 1, 0.08, `${shape}: its head`);
  }
  assert.throws(() => made('shield', { shape: 'star' }), /round, oblong, kite, not "star"/);
  // of two fields, each colour has half of the face
  const into = new GB();
  shield(into, { fields: [0xff0000, 0x0000ff], wear: 0, rim: 0, boss: 0, detail: 2 });
  const { color } = into.parts(false);
  let [red, blue] = [0, 0];
  for (let i = 0; i < color.length; i += 3) {
    if (color[i] > 0.9 && color[i + 2] < 0.1) red++;
    if (color[i + 2] > 0.9 && color[i] < 0.1) blue++;
  }
  assert.ok(red && blue);
});

test('arms hang on their rack wherever it is built, within a frame of its own too', () => {
  const by = [100, 50, 20],
    plain = made('armsRack', { detail: 1 }).position,
    moved = made('armsRack', { detail: 1 }, new Matrix4().makeTranslation(...by)).position;
  assert.equal(moved.length, plain.length);
  for (const k of [0, 1, 2]) span(plain, k).forEach((v, i) => close(span(moved, k)[i], v + by[k], 1e-3, `axis ${k}`));
});

test('a tool out of hand lies on its joint, or leans with the end down that it is told', () => {
  const flat = made('looseTool', { tool: 'sword' }).position;
  close(span(flat, 1)[0], 0, 1e-3, 'on the ground');
  assert.ok(span(flat, 1)[1] < 0.12 && span(flat, 2)[1] > 0.6, 'its point to the front');
  const wide = (position, low) => {
    const [least, most] = span(position, 1),
      near = [...position.keys()].filter(i => i % 3 === 1 && (low ? position[i] < least + 0.1 : position[i] > most - 0.1));
    return near.length;
  };
  for (const down of ['butt', 'head']) {
    const { position, joints } = made('looseTool', { tool: 'spear', leans: 1.3, down });
    close(span(position, 1)[0], 0, 0.02, `${down}: its lowest point`);
    close(at(joints.tool.top).y, span(position, 1)[1], 0.05, `${down}: its highest`);
    assert.ok(span(position, 1)[1] > 1.4 && span(position, 2)[0] > -0.02, `${down}: it leans forward`);
    assert.ok(wide(position, true) > 0);
  }
  assert.throws(() => made('looseTool', { leans: 1, down: 'left' }), /not "left"/);
});

test('what lies on the ground in a raised house follows the set it stands on', () => {
  const list = createKindList(),
    solid = [],
    kit = houses.kitNew(),
    set = { Y: x => 10 + x * 0.1, build: build => build(kit), block: each => solid.push(each) }; // it rises a metre in ten
  defineKind(
    'house',
    'yard',
    {
      title: 'Yard',
      recipe: {
        wall: { part: yardWall, long: 1, high: 2, sunk: 0, aside: 10, onGround: true },
        stones: { part: cobbles, aside: -10, wide: 2, deep: 2, count: 50, proud: 0.05, onGround: true },
      },
    },
    { list },
  );
  raiseHouses(set, [{ kind: 'yard', up: 0.5 }], houses, list);
  const corners = Object.values(kit).flatMap(builder => {
      const { p } = builder;
      return p ? Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3], p[i * 3 + 1]]) : [];
    }),
    high = side => corners.filter(([x]) => x * side > 0).map(([, y]) => y);
  close(Math.min(...high(1)), 11, 0.1, 'the wall, uphill');
  close(Math.max(...high(-1)), 9.05, 0.15, 'the cobbles, downhill');
});

test('an old road follows its ground, and under a drift only a flag here and there shows', () => {
  const laid = told => {
      const kit = houses.kitNew();
      heavedPaving(houses.site({ ...kit, groundAt: (x, z) => z * 0.1 }, { seed: 5 }), { onGround: true, long: 60, lanes: 4, ...told });
      return kit.stone.p;
    },
    [bare, drifted] = [laid({ lost: 0 }), laid({ lost: 0, drifts: 1 })];
  assert.ok(drifted.length < bare.length * 0.4);
  const tops = [];
  for (let i = 0; i < bare.length; i += 3) if (Math.abs(bare[i]) < 1.9) tops.push(bare[i + 1] - bare[i + 2] * 0.1);
  close(Math.max(...tops), 0.12, 0.08, 'their tops over the ground');
  close(span(bare, 2)[1], 30, 0.1, 'as long as it is told');
});

test('a punt is as long and as wide as it is told, its bottom flat in the middle and risen at both ends', () => {
  const { joints, position } = made('punt', { long: 5, wide: 1.4, high: 0.4, rises: 0.3, seats: 3 }),
    [low, high] = span(position, 1),
    [left, right] = span(position, 0),
    [stern, bow] = span(position, 2);
  close(low, 0, 0.01, 'its bottom');
  close(high, 0.72, 0.06, 'its ends');
  close(right - left, 1.4, 0.1, 'across');
  close(bow - stern, 5, 0.12, 'along');
  assert.equal(joints.hull.seats.length, 3);
  assert.ok(made('punt', { detail: 2 }).triangles < made('punt').triangles / 2);
});
