import assert from 'node:assert/strict';
import test from 'node:test';

import { CityFaces } from '../geometry/builder/city-surface.js';
import { plantModels } from '../geometry/plants/plant-models.js';
import { WALL_COVERS } from '../geometry/plants/wall-cover-kinds.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { coverFronts } from '../geometry/premises/covered-fronts.js';
import { guardRail } from '../geometry/towns/guard-rail.js';

const LAND = 100,
  storey = (name, doors) => ({ height: 3.4, rooms: { name, ...(doors && { doors }) } }),
  house = readBuilding({
    ...{ name: 'hall', at: [50, 20], y: LAND, turn: 0.4 },
    outline: [[0, 0], [0, 12], [30, 12], [30, 0]], // prettier-ignore
    storeys: [storey('hall', [{ at: [9, 0], wide: 1.6 }]), storey('loft'), storey('attic')],
  }),
  [cos, sin] = [Math.cos(0.4), Math.sin(0.4)],
  world = ([x, z]) => [50 + x * cos + z * sin, 20 - x * sin + z * cos],
  own = ([x, y, z]) => [(x - 50) * cos - (z - 20) * sin, y - LAND, (x - 50) * sin + (z - 20) * cos],
  cover = (along, told = {}) =>
    coverFronts(house, [{ along: along.map(world), ...told }], { groundAt: () => LAND }).flatMap(({ names, rows }) =>
      rows.map(([x, y, z, size, turn]) => ({ name: names[0], at: own([x, y, z]), size, turn })),
    );

test('a wall wholly covered is green from the ground to its eaves, on its outer side', () => {
  const patches = cover([[0, 0], [0, 12]], { full: 1, over: 1 }), // prettier-ignore
    heights = patches.map(({ at }) => at[1]);
  assert.ok(patches.length > 90, `${patches.length} patches`);
  assert.ok(Math.min(...heights) < 0.7 && Math.max(...heights) > 9);
  for (const { at, turn } of patches) {
    assert.ok(at[0] < 0.001 && at[0] > -0.8, `it stands ${at[0]} before the wall`);
    assert.ok(Math.abs(Math.sin(turn - 0.4 + Math.PI / 2)) < 0.1, 'and looks out of it');
  }
});

test('it leaves windows and doors free, and grows over the windows only where it is told', () => {
  const front = house.fronts.find(({ holes }) => holes.some(({ kind }) => kind === 'door')),
    isIn = ({ at: [x, y] }, { u0, u1, v0, v1 }) => {
      const u = Math.abs(x - front.from[0]);
      return u > u0 && u < u1 && y > v0 && y < v1;
    },
    over = (patches, kind) => patches.filter(patch => front.holes.some(hole => hole.kind === kind && isIn(patch, hole))).length,
    along = [[0, 0], [30, 0]]; // prettier-ignore
  assert.equal(over(cover(along, { full: 1, over: 0 }), 'window'), 0);
  assert.ok(over(cover(along, { full: 1, over: 1 }), 'window') > 5);
  assert.equal(over(cover(along, { full: 1, over: 1 }), 'door'), 0);
});

test('single tongues cover less, with bare stems among them; a corner that stands out is covered across', () => {
  const [some, all] = [0, 1].map(full => cover([[0, 12], [30, 12]], { full, over: 1, dead: 0.4 })); // prettier-ignore
  assert.ok(some.length < all.length * 0.85, `${some.length} of ${all.length}`);
  assert.ok(all.some(({ name }) => name === 'bareStems'));
  const turned = cover([[0, 6], [0, 12], [8, 12]], { full: 1, over: 1 }).filter(({ turn }) => Math.abs(Math.cos(turn - 0.4 + Math.PI / 4)) > 0.99); // prettier-ignore
  assert.ok(turned.length > 6);
  assert.throws(() => cover([[0, 30], [9, 30]]), /hall: no wall runs/); // prettier-ignore
});

test('a patch is cheaper the farther off it is, and what is thick stands farther out than what is thin', () => {
  const deep = name => plantModels(name).near.boundingBox.max.z;
  for (const name of Object.keys(WALL_COVERS)) {
    const { near, far, distant } = plantModels(name),
      [close, off] = [near, far].map(({ index }) => index.count / 3);
    assert.ok(close < 1100 && off < close / 4, `${name}: ${close}, ${off}`);
    if (distant) assert.ok(distant.index.count / 3 < off * 0.6);
  }
  assert.ok(deep('ivyThick') > deep('ivyThin') && deep('ivyThin') > deep('bareStems'));
});

test('a guard rail follows its line over the land, its waves towards the road', () => {
  const faces = new CityFaces(),
    heightAt = x => x * 0.1,
    { solids } = guardRail(faces, { line: [[0, 0], [20, 0], [30, 6]], heightAt }), // prettier-ignore
    corners = Array.from({ length: faces.faces * 4 }, (_, i) => faces.position.slice(i * 3, i * 3 + 3)),
    over = corners.filter(([x]) => x < 19).map(([x, y]) => y - heightAt(x));
  assert.ok(Math.max(...over) < 0.85 && Math.max(...over) > 0.7);
  const beam = corners.filter(([x, y, z]) => x < 19 && y - heightAt(x) > 0.5 && z > 0.1);
  assert.ok(beam.length > 100, 'to the right of a line that runs east is south');
  assert.equal(solids.length, 8, 'one from post to post');
  assert.ok(solids.at(-1).y1 > 3.5);
});
