// All that stands out of doors on the campus has its feet on the ground, its signs by their roads and its stairs' doors over a step one can take.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { plans } from '../examples/bilkent/buildings.js';
import { views } from '../examples/bilkent/place.js';
import { estateThings } from '../examples/bilkent/estates/things.js';
import { campusGround, isSoil } from '../examples/bilkent/ground.js';
import { STAIR_DOORS, buildYards, yardPlaces } from '../examples/bilkent/staff-quarter.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { buildThings } from '../examples/bilkent/things.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { treeStems } from '../geometry/maps/map-woods.js';
import { standFitting } from '../geometry/towns/feet-on-ground.js';
import { thingsInDoorways } from '../geometry/premises/doorway-room.js';
import { signsAstray, thingBefore, thingsInAir } from '../geometry/towns/stands-right.js';

const ground = campusGround(plans),
  { heightAt, surfaceAt } = layCountry(ground),
  { furnished, trees } = standingOn({ surfaceAt, groundAt: heightAt }, ground.roads),
  told = finds =>
    finds.map(({ x, z, off, far, row }) => `${row?.kind ?? 'thing'} at ${x.toFixed(1)}, ${z.toFixed(1)}: ${(off ?? far).toFixed(2)} m`);

test('nothing on the campus has a foot in the air', () => {
  assert.deepEqual(told(thingsInAir(faces => buildThings(faces, heightAt), { heightAt })), []);
  assert.deepEqual(told(thingsInAir(faces => buildYards(faces, heightAt), { heightAt })), []);
  assert.deepEqual(furnished.flatMap(row => told(thingsInAir(faces => standFitting(faces, row, { heightAt }), { heightAt }))), []); // prettier-ignore
});

test('every road sign stands behind the edge of a road, a car park or a walk', () => {
  assert.deepEqual(told(signsAstray(furnished, { isWay: (x, z) => !isSoil(surfaceAt(x, z)) })), []);
});

test('one step leads down from each stair of the staff to the path before it', () => {
  for (const { x, y, z, yaw } of STAIR_DOORS)
    for (const out of [0.6, 1.2]) {
      const down = y - heightAt(x + Math.sin(yaw) * out, z + Math.cos(yaw) * out);
      assert.ok(
        down > 0 && down < 0.35,
        `the door at ${x.toFixed(1)}, ${z.toFixed(1)} is ${down.toFixed(2)} m over the ground ${out} m before it`,
      );
    }
});

test('no trunk stands in a container, a bench or a fence of the yards', () => {
  const stems = treeStems(trees);
  for (const { x, z } of yardPlaces) assert.ok(!stems.some(stem => Math.hypot(stem.x - x, stem.z - z) < 0.8), `a tree in what stands at ${x.toFixed(1)}, ${z.toFixed(1)}`); // prettier-ignore
});

test('nothing taller than a kerb stands within three metres before the lens of any view one is led to', () => {
  const stems = treeStems(trees),
    things = new CityFaces(),
    low = views.filter(({ eye }) => eye[1] < 6),
    isNear = row => low.some(({ eye: [x, , z] }) => Math.hypot(row.x - x, row.z - z) < 12);
  buildThings(things, heightAt);
  buildYards(things, heightAt);
  for (const row of [...furnished, ...estateThings(() => true)].filter(isNear)) standFitting(things, row, { heightAt });
  const told = low.flatMap(view => {
    const [x, , z] = view.eye,
      [ux, uz] = [view.look[0] - x, view.look[2] - z],
      thing = thingBefore(things, view, { heightAt }),
      stem = stems.find(at => {
        const far = Math.hypot(at.x - x, at.z - z);
        return far < 3 && (at.x - x) * ux + (at.z - z) * uz > 0.76 * far * Math.hypot(ux, uz);
      });
    return [
      ...(thing ? [`${view.name}: a thing at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}, ${thing.high.toFixed(1)} m high`] : []),
      ...(stem ? [`${view.name}: a trunk at ${stem.x.toFixed(1)}, ${stem.z.toFixed(1)}`] : []),
    ];
  });
  assert.deepEqual(told, []);
});

test('nothing stands in the way of whoever comes in at a door', () => {
  const inWay = plans.flatMap(plan =>
    thingsInDoorways(plan, { houses: plans }).map(({ thing, place }) => `${plan.name}: ${thing} at ${place.slice(0, 2)}`),
  );
  assert.deepEqual(inWay, []);
});
