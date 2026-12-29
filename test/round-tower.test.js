import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROUND_TOWERS, buildRoundTower } from '../geometry/towns/landmark-round-tower.js';

const measured = form => {
  const made = buildRoundTower({ x: 100, y: 20, z: -50 }, form),
    { position } = made.walls.parts(),
    points = Array.from({ length: position.length / 3 }, (_, i) => [
      Math.hypot(position[i * 3] - 100, position[i * 3 + 2] + 50),
      position[i * 3 + 1] - 20,
    ]),
    out = (from, to) => Math.max(...points.filter(([, up]) => up >= from && up <= to).map(([away]) => away));
  assert.ok(position.every(Number.isFinite));
  return { ...made, out, top: Math.max(...points.map(([, up]) => up)), panes: made.glass.parts().faces };
};

test('a round tower is as broad and as high as its form says', () => {
  for (const [name, form] of Object.entries(ROUND_TOWERS)) {
    const { top, tip, floor, eave, out } = measured(form);
    assert.ok(Math.abs(top - tip) < 1e-3, name);
    assert.equal(floor, form.shaft.high);
    assert.equal(eave, form.shaft.high + form.drum.high);
    const edge = (form.shaft.topRadius ?? form.shaft.radius) + form.gallery.out;
    assert.ok(Math.abs(out(floor - 0.45, floor) - edge) < 0.02, `${name}: its gallery`);
  }
});

test('every part of it may be left out or told anew', () => {
  const { watch } = ROUND_TOWERS,
    whole = measured(watch),
    bare = measured({ shaft: watch.shaft });
  assert.equal(bare.panes, 0);
  assert.equal(bare.tip, watch.shaft.high);
  assert.ok(whole.panes >= 7 + 8 + 14 + 14);
  assert.ok(measured({ ...watch, stair: null }).out(1, 2.5) < whole.out(1, 2.5) - 1, 'no stair');
  const domed = measured({ ...watch, roof: { ...watch.roof, dome: 1, finial: 0 } });
  assert.ok(domed.out(watch.shaft.high + 14, watch.shaft.high + 16) > whole.out(watch.shaft.high + 14, watch.shaft.high + 16) + 0.5);
  assert.equal(measured({ ...watch, openings: [{ up: 5, count: 3, size: [1, 2] }] }).panes, whole.panes / 43 * 3); // prettier-ignore
});

test('the rain runs down under each sill of the shaft, and nowhere else', () => {
  const dirty = form => {
    const { kind } = buildRoundTower({ x: 0, y: 0, z: 0 }, form).walls.parts();
    return Array.from({ length: kind.length / 4 }, (_, i) => kind[i * 4 + 2]).filter(Boolean).length;
  };
  const shaft = { radius: 8, high: 30, stuff: ['rubble', 0x8d8474, 0.8] },
    opening = { up: 12, size: [1, 2] };
  assert.equal(dirty({ shaft }), 0);
  const [one, four] = [1, 4].map(count => dirty({ shaft, openings: [{ ...opening, count }] }));
  assert.ok(one >= 4 && four > one * 3, `${one}, ${four}`);
});
