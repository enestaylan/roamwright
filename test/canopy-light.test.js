import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { cityMesh } from '../rendering/towns/city-mesh.js';
import { shadeUnderTrees } from '../rendering/towns/canopy-light.js';

const MUCH = (255 * 2) / 3; // what is left of a face's sky when a third or more is gone
const crown = { foot: 3, top: 9, reach: 4 };
function pavement(surface, sky = 1) {
  const faces = new CityFaces(),
    points = [
      [0, 0, 0],
      [2, 0, 0],
      [0, 0, 5],
      [2, 0, 5],
    ];
  faces.use(SURFACE[surface], [0.34, 0.34, 0.34]);
  faces.ground(
    points,
    points.map(([x, , z]) => [x, z]),
    sky,
  );
  return cityMesh(faces);
}

test('the ground loses sky gradually under a crown and more where crowns meet', () => {
  const tile = pavement('setts'),
    open = pavement('flags'),
    under = pavement('flags', 0.5),
    lawn = pavement('grass'),
    road = pavement('asphalt');
  const sky = mesh => mesh.geometry.attributes.aKind.getW(0);
  const run = (mesh, trees) => {
    shadeUnderTrees([mesh], { trees, crowns: [crown] });
    return sky(mesh);
  };
  const one = [0, 0, 0, 1, 0.5],
    pair = [...one, -4, 0, 0, 1, 0.5];
  const single = run(tile, one),
    both = run(open, pair),
    kind = tile.geometry.attributes.aKind;
  assert.ok(both < single && single < 255 && both > 0);
  // Two neighbours of equal spread also cut off the light returned from the open sides.
  const twins = run(pavement('setts'), [-2, 0, 0, 1, 0.5, 2, 0, 0, 1, 0.5]);
  assert.ok(255 - twins > 2 * (255 - kind.getW(1)));
  assert.ok(single < kind.getW(1) && kind.getW(1) < kind.getW(2));
  assert.equal(kind.getX(0), SURFACE.setts);
  assert.ok(Math.abs(run(under, one) - single / 2) <= 1);
  assert.equal(run(lawn, one), single, 'grass and asphalt as much as paving');
  assert.equal(run(road, one), single);
  assert.equal(run(pavement('setts'), [40, 0, 0, 1, 0.5]), 255);
});

test('a wall and a high place lose the sky that crowns before them hide, and a tree on a hill hides it from there', () => {
  const faces = new CityFaces(),
    sides = [
      [0, 0, 1],
      [0, 0, -1],
    ];
  faces.use(SURFACE.concrete, [0.5, 0.5, 0.5]);
  const wall = (y, normal) => {
    const first = faces.claim();
    [
      [0, y, 0],
      [1, y, 0],
      [1, y + 0.5, 0],
      [0, y + 0.5, 0],
    ].forEach((point, i) => faces.corner(first + i, point, normal, [0, 0], [0, 1]));
  };
  for (const y of [3, 40]) for (const normal of sides) wall(y, normal);
  const mesh = cityMesh(faces),
    trees = [0, 0, 6, 1, 0.5, 5, 0, 6, 1, 0.5, -5, 0, 6, 1, 0.5],
    skyOf = face => mesh.geometry.attributes.aKind.getW(face * 4),
    kept = mesh.geometry.attributes.aKind.array.slice();
  shadeUnderTrees([mesh], { trees, crowns: [crown] });
  assert.ok(skyOf(0) < MUCH, `${skyOf(0)} before the trees`);
  assert.deepEqual([skyOf(1), skyOf(2), skyOf(3)], [255, 255, 255], 'turned from them, and high over them');
  mesh.geometry.attributes.aKind.array.set(kept);
  shadeUnderTrees([mesh], { trees, crowns: [crown], heightAt: () => 37 });
  assert.equal(skyOf(0), 255, 'the trees stand far over it, and it looks level');
  assert.ok(skyOf(2) < MUCH);
});
