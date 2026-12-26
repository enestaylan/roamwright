import assert from 'node:assert/strict';
import test from 'node:test';
import { mirrorTurns, withoutMist } from '../rendering/mirrors/mirror-pass.js';
import { createMirroredWaters, MIRRORED_WATERS } from '../rendering/mirrors/mirrored-waters.js';

const stride = 33,
  sheet = { id: 'land', x0: 0, z0: 0, size: 3200, spacing: 100, stride, depth: new Uint8Array(stride * stride * 4).fill(255) },
  heightAt = x => (x < 1600 ? -4 : 30); // sea to the west, a plateau to the east

function offered(offer, options) {
  const waters = [];
  offer(createMirroredWaters({ registerWater: water => waters.push(water), materials: () => ['water'], ...options }));
  return waters;
}

test("a land's sea, lakes and rivers are offered, each weighed by its kind", () => {
  const lake = { id: 'tarn', x: 2400, z: 1600, rx: 160, rz: 120, level: 34 },
    line = Array.from({ length: 200 }, (_, k) => [2000 + k * 4, 800]),
    land = {
      ...{ sheet, lakes: () => [lake], channels: [{ id: 'beck', fine: line, width: 12, level: () => 33 }] },
      ...{ heightAt, heightPastEdge: () => 20 },
    },
    waters = offered(({ landWaters }) => landWaters({ sea: 0, open: 'open', streams: 'streams' }), { land }),
    [sea, tarn, beck] = waters;
  assert.deepEqual(
    waters.map(({ id }) => id),
    ['land:sea', 'land:lake:tarn', 'land:river:beck'],
  );
  assert.ok(sea.cameraInside({ x: 400, z: 400 }) && !sea.cameraInside({ x: 2400, z: 400 }));
  assert.ok(!sea.cameraInside({ x: -400, z: 400 }), 'past the sheet the outer ground is asked');
  assert.deepEqual([sea.uniforms, tarn.uniforms, beck.uniforms], ['open', 'open', 'streams']);
  assert.equal(beck.scenePriority, MIRRORED_WATERS.river.scenePriority);
});

test('a land without a sea has none, and a water alone is offered with its own materials', () => {
  const land = { sheet, lakes: () => [], channels: [], heightAt, heightPastEdge: () => 20 },
    dry = offered(({ landWaters }) => landWaters({ sea: -50, open: 0, streams: 0 }), { land });
  assert.deepEqual(dry, []);
  let up = false;
  const [bay] = offered(
    ({ openWater }) =>
      openWater({
        ...{ id: 'bay', space: 'coast', level: 0, levelNow: () => 2, stands: () => up, uniforms: 'u', materials: ['own'] },
        ...{ minX: -300, maxX: 300, minZ: 0, maxZ: 400 },
      }),
    { shape: { open: { fadeDistance: [10, 20] } } },
  );
  assert.deepEqual(bay.materials, ['water', 'own']);
  assert.equal(bay.level(), 2);
  assert.equal(bay.blocked(), true);
  up = true;
  assert.equal(bay.blocked(), false);
  assert.deepEqual(bay.fadeDistance, [10, 20]);
});

test("the mist is lowered for the mirror's pass and put back, even when the pass fails", () => {
  const laid = [],
    softness = { value: 0.7 },
    around = withoutMist({ mistNow: () => ({ level: 5, depth: 3, thick: 1 }), setMist: level => laid.push(level), softness, drop: 0.5 });
  around(10, () => assert.equal(softness.value, 0));
  assert.deepEqual(laid, [0, 5]);
  assert.throws(() =>
    around(10, () => {
      throw new Error('lost');
    }),
  );
  assert.deepEqual([laid.at(-1), softness.value], [5, 0.7]);
});

test('in a scene the mirror changes hands only at a cut or in another space', () => {
  const cuts = { inScene: true, cut: false, poll: () => cuts.cut },
    turns = [];
  let space = 'a';
  const render = mirrorTurns({ render: turn => turns.push(turn.allowSwitch), cuts, now: () => ({ space, enabled: true, frame: 1 }) });
  render();
  render();
  cuts.cut = true;
  render();
  cuts.cut = false;
  space = 'b';
  render();
  render();
  cuts.inScene = false;
  render();
  assert.deepEqual(turns, [true, false, true, true, false, true]);
});
