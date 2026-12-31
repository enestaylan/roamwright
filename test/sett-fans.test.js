// The fans in which setts are laid: what a land says of them reaches its ground, and what it leaves out is as it was.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { slotDrain } from '../geometry/ground/drains.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { SETT_FANS, cityUniforms, settFans } from '../rendering/towns/city-material.js';

test('six rows of fans go to the ground as four vectors each, and one that is told changes only what it names', () => {
  const usual = settFans(),
    told = settFans([{}, { panel: 2.2, wide: 1 }]);
  assert.equal(usual.length, 24);
  for (let row = 0; row < 6; row++) {
    const [shape, stone, panels] = usual.slice(row * 4);
    assert.deepEqual(shape.toArray(), [SETT_FANS.wide / 2, SETT_FANS.sett, SETT_FANS.joint / 2, SETT_FANS.low]);
    assert.deepEqual(stone.toArray(), [SETT_FANS.dark, SETT_FANS.relief, SETT_FANS.spread, SETT_FANS.hues]);
    assert.equal(panels.x, 0, 'no bands between them unless told');
  }
  assert.equal(told[6].x, 2.2);
  assert.deepEqual(told[4].toArray(), [0.5, ...usual[4].toArray().slice(1)]);
  told.forEach((vector, i) => i === 4 || i === 6 || assert.deepEqual(vector.toArray(), usual[i].toArray()));
  assert.deepEqual(cityUniforms({ fans: [{ joint: 0.01 }] }).uSettFans.value[0].z, 0.005);
});

test('the flanks darken independently and fade by their share of the band area', () => {
  const { uSettTrim, uSettFans } = cityUniforms({ fans: [{ trimLight: 0.4 }, { panel: 2, band: 0.4, trim: 0.25, trimLight: 0.5 }] });
  assert.equal(uSettTrim.value[0].y, 1, 'no band');
  assert.equal(uSettFans.value[6].z, SETT_FANS.pale, 'the centre stone keeps its light');
  const [near, far] = uSettTrim.value[1].toArray();
  assert.equal(near, 0.5);
  assert.ok(Math.abs(far - (0.76 + 0.5 * 0.68) / 1.44) < 1e-8);
  for (const other of uSettTrim.value.slice(2)) assert.deepEqual(other.toArray(), [1, 1]);
});

test('each seed selects its own courses, centre width, slab length and joint growth', () => {
  const hex = settFans([{}, {}, {}, { pattern: 'hexagons', sett: 0.14, joint: 0.008 }, { pattern: 'hexagons', sett: 0.23, joint: 0.007 }]);
  assert.equal(hex[19].x, 4);
  assert.equal(hex[16].y, 0.23);
  assert.equal(hex[16].z, 0.0035);
  assert.equal(hex[15].x, 4);
  assert.equal(hex[12].y, 0.14);
  assert.equal(hex[12].z, 0.004);
  const patterns = ['fans', 'quarters', 'rows', 'rings'];
  const cast = settFans([{}, {}, {}, {}, {}, { pattern: 'interlocked', sett: 0.11 }]);
  assert.equal(cast[23].x, 5);
  assert.equal(cast[20].y, 0.11);
  const rows = settFans(patterns.map(pattern => ({ pattern, band: 0.32, trim: 0.25, length: 0.54, moss: 0.7 })));
  for (let i = 0; i < patterns.length; i++) assert.deepEqual(rows[i * 4 + 3].toArray(), [i, 0.08, 0.54, 0.7]);
});

test('a turned grid keeps its phase across tiles and a cast drain follows the paving without a step', () => {
  const turn = 0.048,
    rect = { x0: -4, x1: 4, z0: -4, z1: 4 },
    heightAt = (x, z) => 0.015 * x + 0.03 * z,
    line = [[-3, 0], [3, 0]], // prettier-ignore
    covers = slotDrain(line, { transverse: true, width: 0.32 }),
    ground = layGround({ rect, tile: 4, heightAt, base: { surface: 'setts', seed: 5, turn, colour: 0x888888 }, areas: covers });
  assert.equal(covers.length, 1);
  assert.throws(() => slotDrain(line, { transverse: true, width: 2.56 }), RangeError);
  let slabs = 0,
    panels = 0;
  for (const { faces } of ground.tiles()) {
    const { position, kind, along } = faces.parts();
    for (let i = 0; i < position.length / 3; i++) {
      const x = position[3 * i],
        y = position[3 * i + 1],
        z = position[3 * i + 2];
      assert.ok(Math.abs(y - heightAt(x, z)) < 1e-5);
      if (kind[i * 4] % SURFACES === SURFACE.drain) {
        slabs++;
        assert.equal(kind[i * 4 + 1], 32);
        assert.ok(Math.abs(along[i * 2] + z) < 1e-5 && Math.abs(along[i * 2 + 1] - x - 3) < 1e-5);
      } else {
        panels++;
        assert.equal(kind[i * 4] % SURFACES, SURFACE.setts);
        assert.ok(Math.abs(along[i * 2] - x * Math.cos(turn) - z * Math.sin(turn)) < 1e-5);
        assert.ok(Math.abs(along[i * 2 + 1] - z * Math.cos(turn) + x * Math.sin(turn)) < 1e-5);
      }
    }
  }
  assert.ok(slabs && panels);
});
