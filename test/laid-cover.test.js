// The grass of a land laid out in areas: on its lawns and nowhere else, off the stones of their edge, uneven, and the same every time.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createLaidCover } from '../geometry/ground/laid-cover.js';
import { layGround } from '../geometry/ground/laid-ground.js';

const LAWN = { surface: 'grass', colour: 0x7f8649, wear: 0.45 };
const square = (from, to) => [[from, from], [from, to], [to, to], [to, from]]; // prettier-ignore

for (const rise of [0, 0.12])
  test(`grass keeps off a lawn's ${rise ? 'raised' : 'flush'} edge even before the tile is drawn`, () => {
    const ground = layGround({
        rect: { x0: -40, z0: -40, x1: 40, z1: 40 },
        heightAt: () => 0,
        base: { surface: 'asphalt', colour: 0x777777 },
        areas: [{ ...LAWN, points: square(-20, 20), edge: { rise, width: 0.3, surface: 'granite', colour: 0x999999 } }],
      }),
      cover = createLaidCover({ laidAt: ground.laidAt }),
      wornAt = (x, z) => cover.at(x, z, [])[3];
    assert.equal(ground.laidAt(-19.9, 0), null, 'a stone of the edge');
    assert.equal(wornAt(30, 0), 1, 'none on the asphalt');
    for (const x of [-20.05, -19.9, 19.9, 20.05]) assert.equal(wornAt(x, 3), 1, `none on the edge at ${x}`);
    assert.ok(wornAt(0, 0) < 1);
    assert.equal(cover.grass, 'lawn');
  });

test('a lawn is uneven: more of it is dry and bald where it is much used, and it is the same each time', () => {
  const tell = (wear, turf) => {
    const cover = createLaidCover({ laidAt: () => ({ ...LAWN, wear }), turf, seed: 3 }),
      out = [];
    let dry = 0,
      bald = 0,
      count = 0;
    for (let x = 0; x < 120; x += 0.9)
      for (let z = 0; z < 120; z += 0.9, count++) {
        cover.at(x, z, out);
        dry += out[0];
        bald += out[3] > 0.42 ? 1 : 0;
      }
    return { dry: dry / count, bald: bald / count, tone: cover.colorAt(7, 9, []) };
  };
  const kept = tell(0.2),
    used = tell(0.8);
  assert.ok(used.dry > kept.dry + 0.2);
  assert.ok(used.bald > kept.bald * 2, `${used.bald} against ${kept.bald}`);
  for (const bald of [0.1, 0.3])
    assert.ok(Math.abs(tell(0.4, { bald }).bald - bald) < 0.05, `as much of it is bare as is told: ${tell(0.4, { bald }).bald}`);
  assert.equal(tell(0.8, { bald: 0 }).bald, 0);
  assert.deepEqual(tell(0.8), used);
});

test('a lawn with no bare patches still has a finite colour and no wear', () => {
  for (const [wear, bald] of [
    [0, 0.5],
    [0.7, 0],
  ]) {
    const cover = createLaidCover({ laidAt: () => ({ ...LAWN, wear }), turf: { bald } });
    assert.equal(cover.at(0, 0, [])[3], 0);
    assert.ok(cover.colorAt(0, 0, []).every(Number.isFinite));
  }
});
