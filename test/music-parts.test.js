/** What music is made at: pianos in three forms, stands for notes, the cases of instruments, and the flag that stands by them. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { deskStand, keyed } from '../geometry/props/music-parts.js';
import { MUSIC } from '../geometry/props/music-kinds.js';
import { THINGS, buildThing } from '../geometry/props/thing-kinds.js';

function shape(make) {
  const builder = new GB();
  make(builder);
  const { position, normal, index } = builder.parts(false),
    corners = index ?? position.map((_, i) => i).slice(0, position.length / 3),
    low = [0, 1, 2].map(axis => position.reduce((least, value, i) => (i % 3 === axis ? Math.min(least, value) : least), Infinity)),
    high = [0, 1, 2].map(axis => position.reduce((most, value, i) => (i % 3 === axis ? Math.max(most, value) : most), -Infinity));
  let turned = 0;
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(axis => position[corners[i + k] * 3 + axis])),
      [u, v] = [b, c].map(point => point.map((value, axis) => value - a[axis])),
      out = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (out.reduce((sum, value, axis) => sum + value * normal[corners[i] * 3 + axis], 0) < -1e-9) turned++;
  }
  return { low, high, turned, faces: corners.length / 3 };
}

test('each stands on the floor within the room it says it takes, and no face of it is turned inside out', () => {
  for (const name of [...Object.keys(MUSIC), 'standingFlag'])
    for (const detail of [0, 2]) {
      const { low, high, turned } = shape(builder => buildThing(builder, name, { detail })),
        room = THINGS[name].takesRoom({});
      assert.equal(turned, 0, name);
      assert.ok(low[1] > -0.01 && low[1] < 0.06, `${name} stands at ${low[1]}`);
      assert.ok(high[0] - low[0] < room.wide + 0.06 && high[2] - low[2] < room.deep + 0.06, `${name} is wider than it says`);
    }
});

test('a grand piano, an upright one and a keyboard are three forms, coarser from afar', () => {
  const [winged, upright, crossed] = ['winged', 'upright', 'crossed'].map(form => shape(builder => keyed(builder, { form })));
  assert.ok(winged.high[2] - winged.low[2] > 2 * (upright.high[2] - upright.low[2]));
  assert.ok(crossed.high[1] < upright.high[1]);
  for (const form of ['winged', 'upright', 'crossed'])
    assert.ok(shape(builder => keyed(builder, { form, detail: 2 })).faces < shape(builder => keyed(builder, { form })).faces / 2);
});

test('the lid of a grand piano opens upward, and a shut one lies flat', () => {
  const [open, shut] = [1, 0].map(lid => shape(builder => keyed(builder, { form: 'winged', lid, sheet: false })));
  assert.ok(open.high[1] > shut.high[1] + 0.4);
});

test('the desk of a stand is one board or pierced, at the height it is told', () => {
  const [whole, pierced] = [{ bars: 0 }, { bars: 4 }].map(told => shape(builder => deskStand(builder, { ...told, sheet: false })));
  assert.notEqual(whole.faces, pierced.faces);
  assert.ok(shape(builder => deskStand(builder, { high: 1.3 })).high[1] > whole.high[1] + 0.15);
});
