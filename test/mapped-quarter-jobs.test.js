import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { plantTreePits } from '../geometry/plants/planted-ways.js';
import { buildQuarterGrounds, mappedQuarterJobs } from '../geometry/towns/mapped-quarter-jobs.js';
import { quarterFenceMeshes } from '../rendering/towns/quarter-fences.js';

test('a worker orders fences before houses and sends only the tree data the view uses', () => {
  const tree = { kind: 'ash', x: 2, z: 3, size: 0.7 },
    jobs = mappedQuarterJobs({
      names: { trees: 'grove' },
      plan: () => assert.fail('the houses were never ordered'),
      trees: () => [{ ...tree, turn: 1 }],
      grounds: () => ({
        heightAt: x => 3 + x / 5,
        wire: [
          {
            line: [
              [0, 0],
              [10, 0],
            ],
          },
        ],
        parts: [{ walls: ['wall'], solids: ['base'] }],
        fittings: () => ['lamp'],
      }),
    });
  assert.deepEqual(jobs.grove(), [tree]);
  assert.equal(jobs.green, undefined);
  const { meshes, solids, walls } = jobs.walls();
  assert.deepEqual(walls, ['wall']);
  assert.equal(solids[0], 'base');
  assert.equal(solids.at(-1), 'lamp');
  assert.ok(solids.length > 2);
  assert.equal(meshes.panels[0].foot[0][1], 3.05);
  assert.equal(meshes.panels.at(-1).foot[1][1], 5.05);
  const material = new MeshStandardMaterial(),
    objects = quarterFenceMeshes(meshes, material, { wire: { colour: 0x453222 } });
  assert.equal(objects.length, 2);
  assert.equal(objects[0].material, material);
  assert.equal(objects[1].material.color.getHex(), 0x453222);
  assert.deepEqual(quarterFenceMeshes(buildQuarterGrounds().meshes, material), []);
});

test('pit widths follow the measured tree or its species, in planting order', () => {
  assert.deepEqual(plantTreePits({ ash: [[3, 5]] }), [{ name: 'ash', x: 3, z: 5, size: 1, half: 0.5 }]);
  const trees = plantTreePits(
    {
      lime: [
        [0, 2, 0.6],
        [0, 7, 1],
      ],
      ash: [[0, 12, 1]],
    },
    (size, name) => (name === 'ash' ? 0.8 : size / 2),
  );
  assert.deepEqual(
    trees.map(tree => tree.half),
    [0.3, 0.5, 0.8],
  );
});
