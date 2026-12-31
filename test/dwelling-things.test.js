/** What stands in a home of today: that each thing keeps to the room it takes, stands on its floor, is cheap from afar and hands on its joints. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { DWELLING } from '../geometry/props/dwelling-kinds.js';
import { drawerBase, frontLoader, ovenPair } from '../geometry/props/dwelling-parts.js';
import { roomOf } from '../geometry/props/spread.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

const heightOf = ({ at }) => new Vector3().setFromMatrixPosition(at).y,
  sizeOf = write => {
    const into = new GB(),
      joints = write(into),
      { position } = into.parts(false),
      [low, high] = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; // prettier-ignore
    position.forEach((value, i) => {
      assert.ok(Number.isFinite(value));
      low[i % 3] = Math.min(low[i % 3], value);
      high[i % 3] = Math.max(high[i % 3], value);
    });
    return { low, high, joints, triangles: into.drawn / 3 };
  };

test('every thing of a dwelling stands on its floor within the room it takes, and is light from afar', () => {
  for (const [name, kind] of Object.entries(DWELLING)) {
    const { low, high, triangles } = sizeOf(into => buildThing(into, name, {})),
      far = sizeOf(into => buildThing(into, name, { detail: 2 })).triangles,
      { wide, deep, high: tall } = roomOf(kind);
    assert.ok(Math.abs(low[1]) < 0.02, `${name} stands ${low[1]} off its floor`);
    assert.ok(high[0] - low[0] < wide + 0.06, `${name} is ${high[0] - low[0]} broad, not ${wide}`);
    assert.ok(high[2] - low[2] < deep + 0.06, `${name} is ${high[2] - low[2]} deep, not ${deep}`);
    assert.ok(high[1] < tall + 0.12 && high[1] > tall - 0.2, `${name} is ${high[1]} high, not ${tall}`);
    assert.ok(far < 900 && far < triangles, `${name}: ${triangles} near and ${far} far`);
  }
});

test('a dryer stands on its washer, and a door that is open reaches out before the machine', () => {
  const { high, joints } = sizeOf(into => buildThing(into, 'laundryTower', { high: 0.8 }));
  assert.ok(Math.abs(high[1] - 1.6) < 0.01);
  assert.ok(joints);
  assert.equal(heightOf(sizeOf(into => frontLoader(into, { high: 0.9 })).joints.top), 0.9);
  const [shut, open] = [0, 1].map(ajar => sizeOf(into => frontLoader(into, { ajar })).high[2]);
  assert.ok(open > shut + 0.3, `${shut} and ${open}`);
});

test('an oven may go without a microwave, and a drawer comes out on the side the bed has them', () => {
  assert.equal(heightOf(sizeOf(into => ovenPair(into, { oven: 0.5, microwave: 0 })).joints.top), 0.5);
  const { low, high, joints } = sizeOf(into => drawerBase(into, { side: -1, open: 1 }));
  assert.ok(low[0] < -0.8 && high[0] < 0.5);
  assert.equal(joints.beds.length, 1);
});

test('a bed along a wall takes its length of that wall, with its drawers to the room and its head where it is told', () => {
  for (const head of [-1, 1]) {
    const { low, high } = sizeOf(into => buildThing(into, 'drawerBed', { head, open: 1 }));
    assert.ok(high[0] - low[0] > 1.95 && high[0] - low[0] < 2.1, `${low} to ${high}`);
    assert.ok(high[2] > 0.8 && low[2] > -0.55, `its drawer opens to the room: ${low} to ${high}`);
    const board = new GB();
    drawerBase(board, { head, drawers: 0, sideboard: 0 });
    const { position } = board.parts(false);
    let end = 0;
    for (let i = 0; i < position.length; i += 3) if (position[i + 1] > 0.6) end = position[i];
    assert.equal(Math.sign(end), head);
  }
});
