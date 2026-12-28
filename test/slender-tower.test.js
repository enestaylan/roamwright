/** A slender tower, a finial and a gabled hall: each stands as high as it is told, whole, and its numbers make another. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit, createUnitShapes } from '../index.js';
import { finial } from '../geometry/towns/finial.js';
import { gabledHall } from '../geometry/towns/gabled-hall.js';
import { slenderTower } from '../geometry/towns/slender-tower.js';

const houses = createHouseKit({ shapes: createUnitShapes() });

function built(part, own) {
  const kit = houses.kitNew(),
    joints = part(houses.site(kit, { seed: 4 }), own),
    points = Object.values(kit).flatMap(builder => {
      const { p } = builder;
      return Array.from({ length: (p?.length ?? 0) / 3 }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
    });
  assert.ok(points.length > 50 && points.every(point => point.every(Number.isFinite)));
  const up = points.map(point => point[1]);
  return { joints, points, top: Math.max(...up), foot: Math.min(...up), reach: Math.max(...points.map(([x, , z]) => Math.hypot(x, z))) };
}

test('a slender tower is a minaret, a chimney or a harbour light by its numbers', () => {
  const minaret = built(slenderTower, { high: 18 }),
    chimney = built(slenderTower, { high: 34, wide: 2.6, balconies: [], head: 0, cap: 0, crown: 0.7, foot: 5, stuff: 'brick' }),
    light = built(slenderTower, { high: 15, wide: 3.4, sides: 8, footWide: 4.4, head: 2.2, headStuff: 'glass', cap: 1.4, ends: 'ball' });
  assert.ok(minaret.top > 18 + 3.2 + 3.4 && minaret.top < 27);
  assert.ok(Math.abs(chimney.top - 34) < 0.01);
  assert.ok(light.reach > 2.2 && light.reach < 3.4);
  assert.equal(minaret.joints.solids.length, 1);
  const gallery = minaret.joints.gallery.at.elements[13];
  assert.equal(gallery, 18);
});

test('a finial ends in what it is told, and in nothing unknown', () => {
  for (const ends of ['ball', 'crescent', 'cross', 'vane']) assert.ok(built(finial, { ends, high: 2 }).top > 1.6, ends);
  assert.throws(() => built(finial, { ends: 'star' }), /one ends in ball, crescent, cross, vane, not "star"/);
});

test('a gabled hall is a church, a barn or a guildhall by its numbers', () => {
  const church = built(gabledHall, { wide: 9, deep: 20, high: 7.5, bells: 1, apse: true }),
    barn = built(gabledHall, { wide: 11, deep: 26, high: 4, pitch: 0.75, stuff: 'wood', ends: 'none', courses: null }),
    guildhall = built(gabledHall, { wide: 12, deep: 16, high: 7, storeys: 2, bells: 2, ends: 'vane' });
  assert.ok(church.top > 7.5 + 2.4 + 2, 'its bell and its cross stand over the ridge');
  assert.ok(church.joints.solids.length > barn.joints.solids.length, 'its round end stops a walker too');
  assert.ok(barn.top < 4 + 5.5 * Math.tan(0.75) + 0.6);
  assert.ok(guildhall.top > 14);
});
