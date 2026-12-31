import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { cityMesh } from '../rendering/towns/city-mesh.js';
import { shadePaving } from '../rendering/towns/canopy-light.js';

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

test('laid stone loses sky gradually under a crown and more where crowns meet', () => {
  const tile = pavement('setts'),
    open = pavement('flags'),
    under = pavement('flags', 0.5),
    lawn = pavement('grass');
  const sky = mesh => mesh.geometry.attributes.aKind.getW(0);
  const run = (mesh, trees) => {
    shadePaving([mesh], { trees, crowns: [crown] });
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
  assert.equal(run(lawn, one), 255);
  assert.equal(run(pavement('setts'), [40, 0, 0, 1, 0.5]), 255);
});
