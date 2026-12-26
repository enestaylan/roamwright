/** A shaft of daylight under a hole in a roof, a tail curled on the ground, and a bush in fruit. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { barbedSpine } from '../geometry/props/skeleton-parts.js';
import { grownPlants } from '../geometry/towns/garden-parts.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createLightShaft } from '../rendering/rooms/light-shaft.js';

test('a shaft of light hangs from its opening to the floor, and is taken away whole', () => {
  const cavern = new Group(),
    shaft = createLightShaft({ parent: cavern, at: { x: 4, y: 1, z: -2 }, high: 10, opening: 1.5, spread: 3, fogFades: true });
  assert.deepEqual(shaft.opening.position.toArray(), [4, 11, -2]);
  shaft.air.geometry.computeBoundingBox();
  const { min, max } = shaft.air.geometry.boundingBox;
  assert.deepEqual(
    [min.y, max.y].map(y => y + shaft.air.position.y),
    [1, 11],
  );
  assert.ok(Math.abs(max.x - 3) < 0.05);
  assert.equal(shaft.air.material.defines.FOG_FADES, '');
  shaft.dispose();
  assert.equal(cavern.children.length, 0);
});

test('a barbed spine curls on the ground as far as it is told, its tip where its joint says', () => {
  const reach = curls => {
    const builder = new GeometryBuilder(),
      { tip } = barbedSpine(builder, { long: 2, curls, bows: 0, barbs: 4 });
    return new Vector3().setFromMatrixPosition(tip.at);
  };
  assert.ok(reach(0).distanceTo(new Vector3(2, 0, 0)) < 1e-9);
  const half = reach(Math.PI); // half a circle of two metres
  assert.ok(half.distanceTo(new Vector3(0, 0, 4 / Math.PI)) < 1e-9);
  assert.ok(reach(-Math.PI).z < 0);
});

test('fruit hangs in the bushes told of it, and in no others', () => {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    grown = told => {
      const kit = houses.kitNew(),
        planted = [];
      grownPlants(houses.site({ ...kit, plant: name => planted.push(name) }, { seed: 2 }), { count: 3, ...told });
      return [planted.length, kit.cloth.count];
    };
  assert.deepEqual(grown({}), [3, 0]);
  const [bushes, corners] = grown({ fruit: [0xc8742a], fruits: 5 });
  assert.equal(bushes, 3);
  assert.ok(corners > 0);
});
