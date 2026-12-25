import assert from 'node:assert/strict';
import test from 'node:test';
import { createScatterTiles } from '../geometry/land/scatter-tiles.js';

const RINGS = [
    { cell: 1, side: 4, reach: 10 },
    { cell: 2, side: 5, reach: 40 },
  ],
  key = tile => `${tile.level}:${tile.col}:${tile.row}`;

function ground() {
  const filled = new Map(),
    fills = [],
    tiles = createScatterTiles({
      rings: RINGS,
      fill: tile => {
        filled.set(key(tile), tile);
        fills.push(key(tile));
      },
      empty: tile => filled.delete(key(tile)),
    });
  return { ...tiles, filled, fills };
}

test('all ground the eye sees scenery on is filled at once, and the rest a tile an update', () => {
  const { update, filled, fills, tiles } = ground();
  update(0, 0);
  for (const [level, { cell, side, reach }] of RINGS.entries())
    for (let x = -reach; x <= reach; x += cell)
      for (let z = -reach; z <= reach; z += cell) {
        const away = Math.hypot(x, z);
        if (away > reach * 0.95 || (level && away < RINGS[level - 1].reach * 1.05)) continue;
        assert.ok(filled.has(`${level}:${Math.floor(x / (cell * side))}:${Math.floor(z / (cell * side))}`), `ring ${level} at ${x}, ${z}`);
      }
  const first = fills.length;
  update(0, 0);
  assert.ok(fills.length - first <= 1);
  for (let i = 0; i < 500; i++) update(0, 0);
  for (const held of tiles) for (const tile of held.values()) assert.ok(tile.filled);
});

test('walking fills each tile once and lets go of what is left behind', () => {
  const { update, filled, fills } = ground();
  for (let i = 0; i < 200; i++) update(0, 0);
  const at = fills.length;
  let most = 0;
  for (let x = 0; x < 60; x += 0.05) {
    const before = fills.length;
    update(x, 0);
    most = Math.max(most, fills.length - before);
  }
  assert.ok(most <= 3, `${most} tiles in one update`);
  assert.equal(new Set(fills).size, fills.length, 'no tile twice on one way');
  assert.ok(fills.length > at && ![...filled.values()].some(tile => tile.level === 0 && tile.col < 9), 'the near ring came along');
});

test('ground asked about again is filled anew, only where it was named, and clear lets everything go', () => {
  const { update, invalidate, clear, filled, fills } = ground();
  for (let i = 0; i < 200; i++) update(0, 0);
  const before = fills.length;
  invalidate(1, 1, 2, 2);
  for (let i = 0; i < 10; i++) update(0, 0);
  assert.ok(fills.length > before && fills.length <= before + 2);
  clear();
  assert.equal(filled.size, 0);
  update(0, 0, 0);
  assert.equal(filled.size, 0, 'no density, no scenery');
});
