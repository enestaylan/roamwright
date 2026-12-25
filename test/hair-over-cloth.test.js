import assert from 'node:assert/strict';
import { test } from 'node:test';
import { todaysBodies, todaysCrowd, todaysHead } from '../geometry/people/crowd-today.js';
import { STRAND } from '../geometry/people/hair-ribbon.js';
import { overCloth } from '../geometry/people/hair-over-cloth.js';
import { TODAY_LOOKS } from '../geometry/people/looks-today.js';
import { hairShown } from '../rendering/materials/person-strands.js';

const COLLAR = 0.1, // metres from the neck's middle
  AXIS = -0.012;

// A stiff collar round a neck, from the shoulders to under the ears.
function collar() {
  const position = [];
  for (let y = 1.4; y < 1.56; y += 0.01)
    for (let k = 0; k < 60; k++) position.push(Math.sin((k / 60) * 6.2832) * COLLAR, y, Math.cos((k / 60) * 6.2832) * COLLAR + AXIS);
  return { position, aTag: new Array(position.length / 3).fill(-1) };
}

test('hair that hangs lies outside a collar, and a beard stays under it', () => {
  const points = [0, 1.6, -0.09, 0, 1.52, -0.085, 0, 1.52, -0.085],
    hair = { position: Float32Array.from(points), aRun: new Int8Array(12).fill(STRAND.heavy) };
  hair.aRun[11] = STRAND.lock;
  overCloth(collar())(hair);
  const far = i => AXIS - hair.position[i * 3 + 2];
  assert.ok(far(1) > COLLAR, `${far(1)} m from the middle`);
  assert.ok(far(0) >= 0.078 && far(0) <= far(1) + 1e-6, 'it bends out over the edge');
  assert.ok(Math.abs(far(2) - 0.073) < 1e-6);
});

test('long hair keeps nearly all its locks, and what is left out is made up for in breadth', () => {
  const buildBody = todaysBodies(),
    looks = new Map(todaysCrowd({ looks: TODAY_LOOKS }).looks),
    [long, short] = ['long coat', 'caller'].map(name => todaysHead(buildBody, { ...looks.get(name), skin: 0xc09070, hair: 0x2a1c14 }, 7));
  assert.ok(long.kept > 0.8 && short.kept < long.kept);
  const near = hairShown(1e4, [0, 0], short.kept);
  assert.equal(near[0], short.kept);
  assert.ok(near[1] > 1.2);
  assert.deepEqual(hairShown(300, [0, 0], short.kept), hairShown(300, [0, 0]));
});
