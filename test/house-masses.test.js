// A house given as several masses: each as high and as wide as told, on the one under it, of its own make; outlines with corners inward are roofed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildHouse } from '../geometry/towns/city-building.js';
import { homeOutlines } from '../geometry/towns/home-rows.js';

const foot = [[0, 0], [30, 0], [30, -20], [0, -20]], // prettier-ignore
  slab = [[4, -4], [26, -4], [26, -16], [4, -16]], // prettier-ignore
  highest = ({ walls }) => walls.position.reduce((most, value, i) => (i % 3 === 1 ? Math.max(most, value) : most), 0);

test('a slab stands on a broad foot', () => {
  const house = buildHouse({ footprint: foot, height: 12, style: 'ribbon', tiers: [{ top: 12, bare: true }, { outline: slab, top: 60, style: 'glass', bare: true }] }); // prettier-ignore
  assert.ok(Math.abs(highest(house) - 60) < 0.2);
  const { position } = house.walls;
  let outside = 0;
  for (let i = 0; i < position.length; i += 3) if (position[i + 1] > 13 && (position[i] < 3 || position[i] > 27)) outside++;
  assert.equal(outside, 0);
});

test('a part of its own make is another front than the house', () => {
  const tiers = [{ top: 12 }, { outline: slab, top: 40 }],
    plain = buildHouse({ footprint: foot, height: 12, style: 'ribbon', tiers }),
    mixed = buildHouse({ footprint: foot, height: 12, style: 'ribbon', tiers: [tiers[0], { ...tiers[1], style: { like: 'bank', bay: [6, 6] } }] }); // prettier-ignore
  assert.notEqual(plain.walls.faces, mixed.walls.faces);
  assert.equal(plain.style, mixed.style);
});

test('a hollow outline has a roof over itself and none over its yard', () => {
  const hollow = [[0, 0], [30, 0], [30, -20], [20, -20], [20, -8], [10, -8], [10, -20], [0, -20]], // prettier-ignore
    { position, normal } = buildHouse({ footprint: hollow, height: 14, style: 'slab', tiers: [{ top: 14, bare: true }] }).walls;
  let over = 0;
  for (let k = 0; k < position.length / 12; k++) {
    const corners = [0, 1, 2, 3].map(c => (k * 4 + c) * 3),
      [x, z] = [0, 2].map(axis => corners.reduce((sum, at) => sum + position[at + axis] / 4, 0));
    if (normal[k * 16 + 1] > 100 && position[corners[0] + 1] > 12 && x > 11 && x < 19 && z < -9.5) over++;
  }
  assert.equal(over, 0);
});

test('a home with an outline of its own stands on it, for walkers and for the map', () => {
  assert.deepEqual(homeOutlines([{ x: 15, z: -10, y: 1, h: 9, outline: foot }]), [{ points: foot, y0: 1, y1: 10 }]);
});
