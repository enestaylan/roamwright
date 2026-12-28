// A world's land laid out in areas: what a world asks of its land it gives, with the pools and the rails of its steps, in the light of the world's sky.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { landJobs, layCountry } from '../geometry/ground/laid-country.js';
import { createLaidLand } from '../rendering/world/laid-land.js';

test('a laid land gives a world its ground, its water and what bars the way', async () => {
  const parent = new THREE.Group(),
    square = [[-20, -20], [-20, 20], [20, 20], [20, -20]], // prettier-ignore
    land = await createLaidLand({
      parent,
      breathe: async () => {},
      size: 95,
      heightAt: x => x * 0.02,
      grades: [{ points: square, y: 0, blend: 10 }],
      areas: [{ points: square, y: 0, surface: 'setts', colour: 0x9a948a }],
      flights: [{ from: [-20, 0], to: [-23, 0], width: 5, steps: 4, y1: -0.6, rail: {} }],
      basins: [{ points: [[-5, -4], [-5, 4], [5, 4], [5, -4]], y: 0, rise: 0.4, jets: [{ x: 0, z: 0, high: 2 }] }], // prettier-ignore
    });
  assert.equal(land.size, 96);
  assert.equal(land.groundAt(15, 3), 0);
  assert.equal(land.surfaceAt(15, 3), 'setts');
  assert.ok(Math.abs(land.groundAt(4.9, 0) - 0.4) < 1e-6);
  assert.equal(land.solids.length, 2);
  assert.equal(land.strikes.length, 1);
  land.update(4, { day: 0.25, wet: 0.5 });
  assert.deepEqual([land.uniforms.uNight.value, land.uniforms.uWet.value], [0.75, 0.5]);
  assert.equal(parent.children.length, 1);
  land.dispose();
  assert.equal(parent.children.length, 0);
});

test('a town on a hill by the sea is laid finely, the country round it in broad squares, and the water over all of it', async () => {
  const parent = new THREE.Group(),
    heightAt = (x, z) => 20 - z * 0.05,
    land = await createLaidLand({
      ...{ parent, heightAt, size: 128, seaLevel: 0, sea: { segs: 8 } },
      breathe: async () => {},
      base: { surface: 'granite', colour: 0x777777 },
      round: { size: 1024, cell: 32, base: { surface: 'gravel', colour: 0x888888 } },
    });
  assert.equal(land.size, 1024);
  assert.equal(land.bound, 57);
  assert.equal(land.surfaceAt(10, 10), 'granite');
  assert.equal(land.surfaceAt(200, 10), 'gravel');
  assert.ok(Math.abs(land.groundAt(200, 500) - heightAt(200, 500)) < 1e-6);
  land.dispose();
  await assert.rejects(createLaidLand({ parent, size: 96, breathe: async () => {}, round: { size: 1024, cell: 32 } }), /squares round it/);
});

test('a land may be an oblong that reaches from a hill to its shore', async () => {
  const parent = new THREE.Group(),
    heightAt = (x, z) => 20 - z * 0.05,
    land = await createLaidLand({
      ...{ parent, heightAt, rect: { x0: -64, z0: -64, x1: 64, z1: 128 } },
      breathe: async () => {},
      base: { surface: 'granite', colour: 0x777777 },
      round: { size: 1024, cell: 32, base: { surface: 'gravel', colour: 0x888888 } },
    });
  assert.equal(land.surfaceAt(10, 120), 'granite');
  assert.equal(land.surfaceAt(10, -90), 'gravel', 'it ends sooner on the other side');
  assert.equal(land.surfaceAt(90, 10), 'gravel');
  assert.ok(Math.abs(land.groundAt(10, 120) - heightAt(10, 120)) < 1e-6);
  land.dispose();
});

test('no edge of the country round a land stands up within the land', () => {
  const strip = { points: [[-400, -10], [400, -10], [400, 10], [-400, 10]], y: 9, surface: 'granite', colour: 0x888888 }, // prettier-ignore
    country = layCountry({ size: 128, round: { size: 512, cell: 16, areas: [strip] } });
  country.tiles.forEach((_, i) => {
    const { position } = country.buildTile(i).parts();
    for (let k = 0; k < position.length; k += 12) {
      const [x, z] = [0, 2].map(axis => (position[k + axis] + position[k + 3 + axis]) / 2);
      if (Math.max(Math.abs(x), Math.abs(z)) < 60) assert.ok(position[k + 1] < 1 && position[k + 7] < 1, `${x}, ${z}`);
    }
  });
});

test('a land whose tiles workers build is the same land, and the page builds what no worker could', async () => {
  const options = { size: 128, heightAt: (x, z) => x * 0.03 + z * 0.01, round: { size: 512, cell: 16 } },
    jobs = landJobs(() => options),
    asked = [],
    pool = {
      pooled: () => true,
      run: async (job, input) => {
        asked.push(input.share);
        if (input.share === 1) throw new Error('worker gone');
        return jobs[job](input);
      },
    },
    trianglesOf = ({ mesh }) => mesh.children.reduce((sum, { geometry }) => sum + (geometry?.index?.count ?? 0), 0),
    own = await createLaidLand({ parent: new THREE.Group(), breathe: async () => {}, ...options }),
    shared = await createLaidLand({ parent: new THREE.Group(), breathe: async () => {}, ...options, builders: pool });
  assert.ok(asked.length > 1);
  assert.ok(trianglesOf(own) > 0);
  assert.equal(trianglesOf(shared), trianglesOf(own));
  assert.equal(shared.groundAt(200, 40), own.groundAt(200, 40));
});
