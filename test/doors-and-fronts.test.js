/** Doors of today, glazed fronts and letters: where the leaves hang and swing, where the panes are, and that a row of letters keeps to its lines. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { createPlaneFinder } from '../geometry/meshes/one-plane.js';
import { bodiesOfBuilder } from '../tools/one-plane.mjs';
import { glazedFront, planGlazedFront } from '../geometry/props/glazed-front.js';
import { doorCase, hungLeaf } from '../geometry/props/hung-doors.js';
import { letterBulbs, signBoard, signLamp } from '../geometry/props/sign-board-parts.js';
import { layLetters, letterRow, strokesOf } from '../geometry/props/stroke-letters.js';

const near = (a, b, off = 1e-6) => assert.ok(Math.abs(a - b) <= off, `${a} is not ${b}`);
const placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at);
const boundsOf = make => {
  const into = new GB(),
    joints = make(into),
    { position } = into.parts(false),
    of = axis => position.filter((_, i) => i % 3 === axis);
  return { joints, low: [0, 1, 2].map(axis => Math.min(...of(axis))), high: [0, 1, 2].map(axis => Math.max(...of(axis))) };
};

test('the leaves of a doorway fill it from jamb to jamb, hinged at its sides, and meet without touching', () => {
  for (const leaves of [1, 2, 4]) {
    const { leaves: hung } = doorCase(new GB(), { wide: 2, high: 2.3, leaves, jamb: 0.05 }),
      spans = hung
        .map(fits => {
          const { low, high } = boundsOf(into => hungLeaf(into, { at: fits.at, fits, handle: 'none' }));
          assert.ok(low[1] > 0 && high[1] < 2.25);
          return [low[0], high[0]];
        })
        .sort((a, b) => a[0] - b[0]);
    near(spans[0][0], -0.95, 0.01);
    near(spans.at(-1)[1], 0.95, 0.01);
    for (let i = 1; i < spans.length; i++) assert.ok(spans[i][0] > spans[i - 1][1] && spans[i][0] - spans[i - 1][1] < 0.012);
  }
});

test('a leaf turns about its hinge towards +z, whichever hand it is', () => {
  for (const hand of [1, -1]) {
    const shut = hungLeaf(new GB(), { wide: 0.9, hand }),
      open = hungLeaf(new GB(), { wide: 0.9, hand, open: Math.PI / 2 }),
      [a, b] = [placeOf(shut.latch), placeOf(open.latch)];
    near(a.x, 0.9 * hand);
    near(b.x, 0);
    near(b.z, 0.9);
    // and whoever swings it by its joint has the same
    const swung = hungLeaf(new GB(), { at: new Matrix4().makeRotationY((-Math.PI / 2) * hand), wide: 0.9, hand });
    assert.ok(placeOf(swung.latch).distanceTo(b) < 1e-6);
  }
});

test('the worn kick plate and lever turn with either hand without overlapping metal faces', () => {
  for (const hand of [1, -1])
    for (const open of [0, 0.7])
      for (const detail of [0, 1, 2]) {
        const metal = new GB(),
          finder = createPlaneFinder({ reach: 35 }),
          leaf = { hand, open, detail, wide: 0.772, panes: [1, 1], kick: 0.26, seed: 3557 };
        hungLeaf({ metal, wood: new GB(), clear: new GB() }, leaf);
        for (const body of bodiesOfBuilder(metal, 'door', 'metal')) finder.add(body);
        assert.deepEqual(finder.find(), []);
      }
});

test('only the exposed plate backs remain against the leaf, including over narrow stiles', () => {
  for (const stile of [0.09, 0.025]) {
    const metal = new GB(),
      kick = 0.26;
    hungLeaf({ metal, wood: new GB(), clear: new GB() }, { panes: [1, 1], kick, stile, seed: 3557 });
    const { position, index } = metal.parts(false);
    for (const face of [-1, 1]) {
      const heights = [];
      for (let i = 0; i < index.length; i += 3) {
        const corners = index.subarray(i, i + 3);
        if (corners.every(j => Math.abs(position[j * 3 + 2] - face * 0.021) < 1e-6))
          for (const j of corners) heights.push(position[j * 3 + 1]);
      }
      // The kick plate extends above the rail. Only the narrow stile leaves the lever plate visible from behind.
      assert.ok(heights.some(y => y > 0.18 && y <= kick));
      assert.equal(
        heights.some(y => y > kick),
        stile < 0.04,
      );
    }
  }
});

test('a bowed pull turns with either leaf and reaches the grip on each face', () => {
  for (const hand of [-1, 1])
    for (const open of [0, Math.PI / 2]) {
      const leaf = { wide: 1, thick: 0.06, hand, open, grip: 1.2, panes: [1, 1], fill: 'panel', stile: 0.16 },
        { joints, low, high } = boundsOf(into => hungLeaf(into, { ...leaf, handle: 'bow' })),
        straight = hungLeaf(new GB(), { ...leaf, handle: 'pull' }),
        depth = open ? 0 : 2;
      near(low[depth], -0.093);
      near(high[depth], 0.093);
      near(placeOf(joints.latch).distanceTo(placeOf(straight.latch)), 0);
      for (const [i, joint] of joints.handles.entries()) {
        const point = placeOf(joint);
        near(point.distanceTo(placeOf(straight.handles[i])), 0);
        near(point.y, leaf.grip);
        near(Math.abs(point.getComponent(depth)), 0.08);
        near(Math.abs(point.getComponent(open ? 2 : 0)), 0.92);
      }
    }
});

test('the ribs and crossed straps stay within either leaf as it swings', () => {
  const look = { wide: 2.7, high: 2.8, thick: 0.08, panes: [1, 1], fill: 'panel', handle: 'none', bracing: { pitch: 0.1 } };
  for (const hand of [-1, 1]) {
    const points = open => {
      const into = new GB();
      hungLeaf(into, { ...look, open, hand });
      return into.parts(false).position;
    };
    const shut = points(0),
      angle = Math.PI / 3,
      swung = points(angle),
      turn = new Matrix4().makeRotationY(-hand * angle);
    let ribs = 0,
      braces = 0;
    for (let i = 0; i < shut.length; i += 3) {
      const p = new Vector3().fromArray(shut, i);
      assert.ok(hand * p.x >= -1e-6 && hand * p.x <= look.wide + 1e-6 && Math.abs(p.z) <= 0.040001);
      if (Math.abs(p.z) > 0.018 && Math.abs(p.z) < 0.019) ribs++;
      if (Math.abs(p.z) > 0.036 && Math.abs(p.z) < 0.037) braces++;
      near(p.applyMatrix4(turn).distanceTo(new Vector3().fromArray(swung, i)), 0);
    }
    assert.ok(ribs > 0 && braces > 0);
  }
  assert.throws(() => hungLeaf(new GB(), { ...look, fill: 'glass' }), /panel fill/);
});

test('fretted panels and hinge straps follow each hand without changing the latch or crossing the free edge', () => {
  const look = { panes: [1, 1], fill: 'panel', fret: { pattern: 'diamond' }, straps: 0.8, handle: 'none' };
  for (const hand of [-1, 1]) {
    const leaf = { wide: 1, hand, open: Math.PI / 2 },
      { joints, low, high } = boundsOf(into => hungLeaf(into, { ...look, ...leaf }));
    near(placeOf(joints.latch).z, 1);
    near(high[2], 1, 0.002);
    assert.ok(low[0] < -0.025 && high[0] > 0.025);
  }
  assert.throws(() => hungLeaf(new GB(), { ...look, fill: 'glass' }), /panel fill/);
});

test('panes and doors cover a front once: none behind a leaf, no sliver over one', () => {
  const front = { wide: 6, high: 3.4, across: [1, 2, 2, 1], up: [0.8, 1.45, 1.15], doors: [{ column: 1, high: 2.2, leaves: 1 }] },
    { panes, doors, columns, rows } = planGlazedFront(front),
    area = ({ u0, u1, v0, v1 }) => (u1 - u0) * (v1 - v0);
  assert.deepEqual([columns, rows.map(v => +v.toFixed(3))], [[0, 1, 3, 5, 6], [0, 0.8, 2.25, 3.4]]); // prettier-ignore
  near(doors[0].v1, 2.25); // it reaches to the rail over it
  near(
    [...panes, ...doors].reduce((sum, each) => sum + area(each), 0),
    6 * 3.4,
    1e-9,
  );
  assert.ok(panes.every(({ u0, u1, v0 }) => u1 <= 1 || u0 >= 3 || v0 >= 2.25));
  assert.throws(() => planGlazedFront({ wide: 4, high: 3, doors: [{ column: 3, columns: 2 }] }), /not in a front of 4/);
});

test('a bent front keeps to its round, and its doors stand in it', () => {
  const radius = 5,
    { leaves, panes } = glazedFront(new GB(), {
      wide: 8,
      high: 3,
      across: 10,
      up: 1,
      radius,
      doors: [{ column: 4, columns: 2, leaves: 2 }],
    }),
    off = joint => Math.hypot(placeOf(joint).x, placeOf(joint).z + radius);
  assert.equal(leaves.length, 2);
  for (const each of [...panes, ...leaves]) assert.ok(off(each) > radius * 0.98 && off(each) < radius * 1.001);
  const back = glazedFront(new GB(), { wide: 8, high: 3, across: 10, up: 1, radius: -radius });
  assert.ok(placeOf(back.panes[0]).z > 0 && placeOf(panes[0]).z < 0, 'the ends of one go back, of the other come forward');
});

test('a row of letters stands on its line, as high as told, no longer than it may be', () => {
  for (const out of [0, 0.03]) {
    const { low, high } = boundsOf(into => letterRow(into, { text: 'MAHKEME 40', high: 0.5, out }));
    near(low[1], 0, 0.004);
    near(high[1], 0.5, 0.004);
    near(low[0], -high[0], 0.03);
    if (out) near(high[2], out);
  }
  // on its back it is as broad, its rows run away from who reads them, and it lies on the floor
  const rows = { text: 'A\nB', high: 0.5, out: 0.02 },
    [up, laid] = [false, true].map(lies => boundsOf(into => letterRow(into, { ...rows, lies })));
  near(laid.high[0], up.high[0]);
  near(-laid.low[2], up.high[1]);
  near(laid.high[1], 0.02, 0.002);
  const { low, high } = boundsOf(into => letterRow(into, { text: 'LONGER THAN ITS PLATE', high: 0.5, fit: 1 }));
  assert.ok(high[0] - low[0] <= 1.001 && high[0] - low[0] > 0.9);
  assert.ok(strokesOf('Çİğş').strokes.length > strokesOf('CIGS').strokes.length, 'accents are strokes of their own');
  assert.throws(() => strokesOf('A§'), /no letter "§"/);
});

test('mixed case keeps small letters, accents and descenders on a sign', () => {
  const text = 'abcdefghijklmnopqrstuvwxyzı®',
    { low, high } = boundsOf(into => letterRow(into, { text, capitals: false, high: 1 }));
  assert.ok(low[1] < -0.2 && high[1] >= 1);
  const lower = boundsOf(into => letterRow(into, { text: 'room', capitals: false, high: 1 }));
  assert.ok(lower.high[1] < 0.85 && lower.high[1] > 0.65);
  assert.deepEqual(strokesOf('room'), strokesOf('ROOM'));
  assert.ok(strokesOf('ö', { capitals: false }).strokes.length > 1);
});

test('coated glass goes to a builder of its own, in its colour, where there is one', () => {
  const filled = (stuffs, coat) => {
    const into = Object.fromEntries(['metal', ...stuffs].map(stuff => [stuff, new GB()]));
    glazedFront(into, { wide: 6, high: 9, across: 5, up: 3, coat });
    return stuffs.filter(stuff => into[stuff].count).join();
  };
  assert.equal(filled(['clear', 'tinted'], undefined), 'clear');
  assert.equal(filled(['clear', 'tinted'], 0x5f7f96), 'tinted');
  assert.equal(filled(['clear'], 0x5f7f96), 'clear');
});

test('marquee lamps and raised letters share a baseline and width, even at a cedilla and a closed stroke', () => {
  const options = { text: 'ÇO\nA', high: 0.52, fit: 0.64, lead: 1.6 },
    { strokes, high, tall } = layLetters(options.text, options),
    lamps = boundsOf(into => letterBulbs(into, options)),
    letters = boundsOf(into => letterRow(into, { ...options, rim: 0.35, out: 0.025 }));
  assert.ok(strokes.some(line => line.closed));
  assert.ok(strokes.some(line => !line.trim));
  assert.ok(high < options.high);
  near(placeOf(lamps.joints.top).y, tall);
  near(letters.joints.top.wide, lamps.joints.top.wide);
  near(letters.high[2], 0.0265, 0.001);
  assert.ok(lamps.low[2] >= -1e-6 && lamps.high[2] > 0.02);
  for (const detail of [0, 1, 2]) {
    const into = { flame: new GB(), metal: new GB() };
    letterBulbs(into, { ...options, detail, lit: false });
    assert.ok(into.metal.drawn && !into.flame.drawn);
    letterBulbs(into, { ...options, detail, lit: true });
    assert.equal(into.flame.drawn, into.metal.drawn);
  }
});

test('a sign lamp turns with its wall and the box lights both its letters and the ends', () => {
  const at = new Matrix4().makeRotationY(Math.PI / 2).setPosition(4, 2, 1),
    lamp = signLamp(new GB(), { at, deep: 0.9, armOut: 0.5, lit: true });
  assert.ok(placeOf(lamp.lens).x > 5.2 && placeOf(lamp.lens).y > 2);
  const into = { flame: new GB(), metal: new GB(), cloth: new GB() },
    options = { at, wide: 3, high: 0.9, deep: 0.9, arms: 2, lines: [{ text: 'HALL', bulbs: 0.07 }], ends: [{ text: '24', glow: true }] };
  assert.ok(!signBoard(into, options).flame && !into.flame.drawn);
  const joints = signBoard(into, { ...options, lit: true });
  near(placeOf(joints.face).x, 4.9);
  assert.ok(placeOf(joints.flame).x > 4.9);
  const z = into.flame.parts(false).position.filter((_, i) => i % 3 === 2);
  assert.ok(Math.min(...z) < -0.5 && Math.max(...z) > 2.5);
  assert.throws(() => signBoard(into, { frame: 0.5 }), /frame/);
});

test('a glazed front reads its tint design from the foot and keeps the doorway and unbacked row clear', () => {
  const draw = layout => {
    const into = Object.fromEntries(['metal', 'tinted', 'clear', 'flame'].map(stuff => [stuff, new GB()]));
    glazedFront(into, {
      wide: 6,
      high: 6,
      across: 3,
      up: 3,
      doors: [{ column: 1, high: 2 }],
      tints: { colours: [0xff0000, 0x0000ff], from: 1, layout, unbacked: [1] },
    });
    return into;
  };
  const front = draw([
    [1, 1, 0],
    [0, null, 1],
  ]);
  const panes = builder => {
    const { position, color } = builder.parts(false),
      seen = new Set();
    for (let i = 0; i < position.length; i += 3) {
      const column = Math.floor((position[i] + 3) / 2),
        row = Math.floor(position[i + 1] / 2);
      seen.add([column, row, color[i] > color[i + 2] ? 'red' : 'blue'].join('/'));
    }
    return [...seen].sort();
  };
  assert.deepEqual(panes(front.tinted), ['0/1/blue', '0/2/red', '1/1/blue', '2/1/red', '2/2/blue']);
  assert.deepEqual(panes(front.flame), ['0/2/red', '2/2/blue']);
  assert.equal(front.clear.count * 5, front.tinted.count * 3);
  const seeded = panes(draw().tinted);
  assert.equal(seeded.length, 6);
  assert.deepEqual(panes(draw().tinted), seeded);
});

test('the small pane of a flush leaf leaves timber above, below and beside the glass after fitting', () => {
  const { leaves } = doorCase(new GB(), { wide: 1.3, high: 2.1, leaves: 2 });
  for (const fits of leaves) {
    const make = (peep, grille = 0) => hungLeaf(new GB(), { at: fits.at, fits, peep, grille });
    for (const peep of [
      [0.3, 1.1, 1.6],
      [0.62, 0.9, 1.4],
      [0.3, 0.6, 0.2],
    ])
      assert.throws(() => make(peep), /pane.*leaf/);
    assert.throws(() => make([0.3, 1.1, 0.9], 0.35), /pane.*leaf/);
    assert.doesNotThrow(() => make([0.3, 1.1, 1.4], 0.35));
  }
});
