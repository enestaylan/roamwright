import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial } from 'three';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { buildNearAndFar } from '../geometry/towns/furnished-ways.js';
import { atOnce } from '../runtime/frames/in-steps.js';
import { cityMesh } from '../rendering/towns/city-mesh.js';
import { shadeStandardMesh, shadeUnderTrees } from '../rendering/towns/canopy-light.js';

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

test('one canopy reaches unbatched faces, late ground and both forms of furniture', () => {
  const lot = new CityFaces(),
    trees = [-2, 0, 0, 1, 0, 2, 0, 0, 1, 0],
    land = { eachTile: visit => (land.arrive = visit) },
    tile = pavement('flags');
  lot.use(SURFACE.flags, [0.4, 0.4, 0.4]);
  lot.ground(
    [
      [0, 0, 0],
      [1, 0, 0],
      [0, 0, 1],
      [1, 0, 1],
    ],
    [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ],
    0.5,
  );
  const skyAt = shadeUnderTrees(land, { trees, crowns: [crown], lots: [lot] });
  land.arrive(tile);
  const sky = tile.geometry.attributes.aKind.getW(0);
  assert.ok(sky < 255 && Math.abs(lot.kind[3] - sky / 2) <= 1);
  assert.equal(skyAt(50, 0, 0), 1);
  assert.equal(shadeUnderTrees([], { trees, crowns: [undefined] })(0, 0, 0), 1);
  const rows = ['hydrant', 'bench', 'lamp'].map(kind => ({ kind, x: 0, z: 0, ax: 1, az: 0, pick: 0.4 })),
    build = light => buildNearAndFar(rows, { heightAt: () => 0, skyAt: light })[0],
    open = build(),
    shaded = build(skyAt);
  function compare(a, b, start = 0, end = a.faces) {
    let less = 0;
    for (let i = start * 16 + 3; i < end * 16; i += 4) {
      if (a.kind[i] > b.kind[i]) less++;
      assert.ok(a.kind[i] >= b.kind[i]);
    }
    assert.ok(less > 0);
  }
  compare(open.faces, shaded.faces, 0, open.plain);
  compare(open.faces, shaded.faces, open.plain);
  compare(atOnce(open.inFull()), atOnce(shaded.inFull()));
});

test('the measured and planted trees shade masonry and individual posts without changing their paint', () => {
  const trees = [Float32Array.of(-2, 0, 0, 1, 0), Float32Array.of(2, 0, 0, 1, 0)],
    skyAt = shadeUnderTrees([], { trees, crowns: [crown] }),
    posts = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 2),
    wall = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  posts.setMatrixAt(0, new Matrix4());
  posts.setMatrixAt(1, new Matrix4().makeTranslation(60, 0, 0));
  shadeStandardMesh(posts, skyAt);
  shadeStandardMesh(wall, skyAt);
  const light = posts.geometry.attributes.aSkyOpen;
  assert.ok(light.isInstancedBufferAttribute && light.getX(0) < 1 && light.getX(1) === 1);
  assert.ok(wall.geometry.attributes.aSkyOpen.array.some(v => v < 255));
  assert.equal(posts.instanceColor, null);
  const far = new Mesh(new BoxGeometry().translate(60, 0, 0), new MeshStandardMaterial());
  shadeStandardMesh(far, skyAt);
  assert.equal(far.geometry.attributes.aSkyOpen, undefined);
});
