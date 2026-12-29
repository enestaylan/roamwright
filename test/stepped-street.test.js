// A street that climbs in steps: its treads over the hill, the stones at their edges, and the height one stands at.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { STEPPED_STREET, steppedStreet } from '../geometry/towns/stepped-street.js';
import { createDeckSurface } from '../motion/solids/deck-surface.js';
import { createWorldLand } from '../rendering/world/world-land.js';

const hill = (x, z) => z * 0.12 - x * 0.1, // it falls across the street as well
  line = [[0, 0], [2, 30], [-3, 62]], // prettier-ignore
  width = 4;

test('a street climbs a hill in steps of its riser, never under the ground and leaning with it', () => {
  const { decks } = steppedStreet({ line, width, riser: 0.15 }, hill),
    heightAt = createDeckSurface(decks, hill, { x0: -40, z0: -10, size: 90, cellSize: 4 });
  assert.ok(decks.length > 40 && decks.length < 62, `${decks.length} steps for 7.7 m`);
  for (let i = 2; i < decks.length - 1; i++) {
    const riser = heightAt(decks[i].x, decks[i].z) - heightAt(decks[i - 1].x, decks[i - 1].z);
    assert.ok(riser > 0.05 && riser < 0.26, `a step of ${riser}`);
  }
  for (const { x, z, k } of decks) {
    assert.ok(Math.abs(Math.abs(k) - 0.1) < 0.03, 'it does not lean as the hill does');
    for (const off of [-1.7, 0, 1.7]) {
      const over = heightAt(x + off, z) - hill(x + off, z);
      assert.ok(over > 0 && over < 0.3, `a tread ${over} over the ground`);
    }
  }
  assert.equal(heightAt(12, 30), hill(12, 30));
});

test('one that hardly climbs has treads no deeper than told, and goes down as well as up', () => {
  const { decks } = steppedStreet({ line: [[0, 0], [0, 40]], width }, (x, z) => -Math.abs(z - 20) * 0.02); // prettier-ignore
  assert.ok(decks.every(({ hx }) => hx * 2 <= STEPPED_STREET.tread + 0.6));
});

test('its treads look up, and every stone at an edge has its front to whoever climbs, but for the row that closes its upper end', () => {
  for (const slope of [0.12, -0.12]) {
    const { treads, stones } = steppedStreet({ line: [[0, 0], [0, 30]], width, riser: 0.15 }, (x, z) => z * slope); // prettier-ignore
    const top = slope > 0 ? 30 : 0;
    let [up, down, worn, front] = [0, 0, 0, 0];
    for (const { normal, position, isTread } of [{ ...treads, isTread: true }, stones])
      for (let i = 0; i < normal.length; i += 9) {
        if (normal[i + 1] > 0.9) up++;
        if (normal[i + 1] < -0.1) down++;
        if (isTread || normal[i + 1] < 0.3 || normal[i + 1] > 0.9) continue;
        if (Math.abs(position[i + 2] - top) < 0.2) continue;
        worn++;
        if (normal[i + 2] * slope < 0) front++;
      }
    assert.equal(down, 0);
    assert.ok(up > 100);
    assert.ok(worn > 50);
    assert.equal(front, worn, 'a worn edge that looks up the hill');
    assert.ok([...treads.position, ...stones.position].every(Number.isFinite));
  }
});

test('a road of a world with a riser is laid in steps, and people stand on them', () => {
  const parent = new THREE.Group(),
    road = { line: [[0, -40], [0, 40]], width, surface: 'fieldstones' }, // prettier-ignore
    heightAt = (x, z) => z * 0.12,
    colorAt = (x, y, z, up, out) => out.set(0x808080),
    smooth = createWorldLand({ parent: new THREE.Group(), size: 200, heightAt, colorAt, roads: [road] }),
    land = createWorldLand({ parent, size: 200, heightAt, colorAt, roads: [{ ...road, riser: 0.16 }] }),
    heights = Array.from({ length: 80 }, (_, i) => land.groundAt(0, -20 + i * 0.5));
  assert.equal(parent.children.length, 4, 'the land, the street, its treads and its stones');
  assert.ok(new Set(heights.map(y => y.toFixed(3))).size < 45, 'it is a ramp');
  assert.ok(heights.every((y, i) => y >= smooth.groundAt(0, -20 + i * 0.5)));
  assert.equal(land.groundAt(9, 5), smooth.groundAt(9, 5));
  const floors = [{ x: 30, z: 0, y: 9, wide: 4, long: 12 }],
    decked = createWorldLand({ parent: new THREE.Group(), size: 200, heightAt, colorAt, floors });
  assert.deepEqual([decked.groundAt(31, 6), decked.groundAt(34, 6)], [9, smooth.groundAt(34, 6)], 'and on a deck');
});
