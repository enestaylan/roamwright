import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCellLod } from 'roamwright/rendering/cell-lod.js';
import { createFarMaterials } from 'roamwright/rendering/cell-lod-far-material.js';
import { createTreeImpostorAtlas, hashCoords2D } from 'roamwright/rendering/tree-impostor.js';

const BOX = new THREE.BoxGeometry(0.5, 2, 0.5),
  PALE = new THREE.MeshStandardMaterial(),
  DARK = new THREE.MeshStandardMaterial({ color: 0x202020 });

// A cell of `count` copies standing along x from `x`, a metre apart, their centre `r` metres about them.
function makeCell(x, count, { cz = 0, r = 0, casts = true, material = PALE, ...rest } = {}) {
  const near = new THREE.InstancedMesh(BOX, material, count),
    far = new THREE.InstancedMesh(BOX, material, count),
    matrix = new THREE.Matrix4(),
    colour = new THREE.Color();
  for (let k = 0; k < count; k++) {
    near.setMatrixAt(k, matrix.makeTranslation(x + k, 0, cz));
    near.setColorAt(k, colour.setRGB(0.2 + 0.03 * k, 0.5, 0.3));
  }
  far.instanceMatrix = near.instanceMatrix;
  far.instanceColor = near.instanceColor;
  near.castShadow = far.castShadow = casts;
  return { mesh: near, lo: far, cx: x + (count - 1) / 2, cz, r, ...rest };
}

// How many copies a cell draws near, far (by its batch) and as impostors.
const shownBy = (lod, cell) => [
  cell.mesh.visible ? cell.mesh.count : 0,
  lod.batches[cell.farBatch ?? 0]?.visible ? lod.batches[cell.farBatch ?? 0].count : 0,
  cell.impBatch >= 0 ? lod.impostorBatches[cell.impBatch].count : 0,
];

// A small atlas of one kind, for the cells that take impostors.
const atlasOf = () =>
  createTreeImpostorAtlas([{ geometry: new THREE.ConeGeometry(1, 3, 6), silhouette: 'spire' }], { tileSize: 16, supersample: 2 });

// A lone tree whose hashed handover distance lies near the middle of its band, so that the band's edges lie inside the cell's.
function loneTree() {
  let x = 100,
    hash = hashCoords2D(Math.round(x * 13), 0, 101);
  while (Math.abs(hash - 0.5) > 0.2) hash = hashCoords2D(Math.round(++x * 13), 0, 101);
  return { x, hash };
}

test('a copy hands over near -> far at its own hashed distance, keeps its tier across the hysteresis, and comes back at the other edge', () => {
  const { x, hash } = loneTree(),
    jitter = 0.3,
    hysteresis = 5,
    detail = 200,
    edge = detail * (1 + jitter * (2 * hash - 1)),
    cell = makeCell(x, 1),
    cells = [cell],
    lod = createCellLod({ square: 500, compact: true, instanceJitter: jitter, nearHysteresis: hysteresis }),
    isNear = metres => (lod.update(cells, x - metres, 0, 1000, detail, 1), cell.mesh.visible);
  lod.batch(cells, new THREE.Group());
  // going away: near until it is a hysteresis past its edge, then far
  let leaving = null;
  for (let metres = 20; metres <= 320; metres += 0.25) if (!isNear(metres) && leaving === null) leaving = metres;
  assert.ok(leaving !== null, 'the tree is handed over');
  assert.ok(Math.abs(leaving - (edge + hysteresis)) < 0.25, `left near at ${leaving}, a hysteresis past its edge at ${edge + hysteresis}`);
  // coming back: far until it is a hysteresis inside its edge
  let returning = null;
  for (let metres = 320; metres >= 20; metres -= 0.25) if (isNear(metres) && returning === null) returning = metres;
  assert.ok(
    Math.abs(returning - (edge - hysteresis)) < 0.25,
    `came near at ${returning}, a hysteresis inside its edge at ${edge - hysteresis}`,
  );
  assert.ok(Math.abs(leaving - returning - 2 * hysteresis) < 0.5, 'and keeps its tier across twice the hysteresis in between');
});

test('a long lens holds a tree near from further, a camera high above hands it over sooner, and a wider range keeps it near', () => {
  const { x, hash } = loneTree(),
    detail = 200,
    edge = detail * (1 + 0.3 * (2 * hash - 1)),
    cell = makeCell(x, 1),
    cells = [cell],
    lod = createCellLod({ square: 500, compact: true, instanceJitter: 0.3, nearHysteresis: 5 });
  lod.batch(cells, new THREE.Group());
  const metres = edge + 10; // past its edge on the ground, well inside the band the cell straddles
  lod.update(cells, x - metres, 0, 1000, detail, 1);
  assert.equal(cell.mesh.visible, false, 'far from the ground');
  lod.update(cells, x - metres, 0, 1000, detail, 1, undefined, 1, { lensScale: 2 });
  assert.equal(cell.mesh.visible, true, 'near under a lens twice as long');
  lod.update(cells, x - 100, 0, 1000, detail, 1);
  assert.equal(cell.mesh.visible, true, 'near from the ground at 100 m');
  lod.update(cells, x - 100, 0, 1000, detail, 1, 400);
  assert.equal(cell.mesh.visible, false, 'far from 400 m up');
  lod.update(cells, x - 100, 0, 1000, detail, 1, 400, 4);
  assert.equal(cell.mesh.visible, true, 'near again with every distance four times as long');
});

test('as the camera slides past a straddling wood every tree is drawn exactly once, and hands over only outward or only inward', () => {
  const count = 24,
    cell = makeCell(60, count, { r: 12, impostor: 0 }),
    cells = [cell],
    atlas = atlasOf(),
    lod = createCellLod({ square: 500, compact: true, instanceJitter: 0.25, impostorAtlas: atlas }),
    options = { farDistance: 45, impostorDistance: 200 },
    tiersAt = cameraX => (lod.update(cells, cameraX, 0, 1000, 40, 1, 0, 1, options), cell.lod.tiers.slice(0, count));
  lod.batch(cells, new THREE.Group());
  assert.equal(lod.batches.length, 1);
  assert.equal(lod.impostorBatches.length, 1);
  let was = tiersAt(30),
    split = false;
  // receding: near (1), far (2) and impostor (3) come in that order for every tree
  for (let cameraX = 30; cameraX >= -60; cameraX -= 0.5) {
    const tiers = tiersAt(cameraX),
      shown = shownBy(lod, cell);
    assert.equal(
      shown.reduce((total, n) => total + n, 0),
      count,
      'every tree is drawn once',
    );
    assert.ok(
      tiers.every((tier, k) => tier >= was[k]),
      'a tree does not come back while the camera recedes',
    );
    split ||= shown.every(n => n > 0);
    was = tiers;
  }
  assert.ok(split, 'the wood is split between near, far and impostors at some point');
  assert.ok(
    was.every(tier => tier === 3),
    'and is altogether impostors from afar',
  );
  for (let cameraX = -60; cameraX <= 56; cameraX += 0.5) {
    const tiers = tiersAt(cameraX);
    assert.equal(
      shownBy(lod, cell).reduce((total, n) => total + n, 0),
      count,
      'every tree is drawn once',
    );
    assert.ok(
      tiers.every((tier, k) => tier <= was[k]),
      'a tree does not go out while the camera approaches',
    );
    was = tiers;
  }
  assert.ok(
    was.every(tier => tier === 1),
    'and is altogether near again from beside it',
  );
});

test('a packed near mesh, a compact far batch and an impostor batch hold the copies of their own tier, in the order of the cells', () => {
  const count = 24,
    cell = makeCell(60, count, { r: 12, impostor: 0 }),
    cells = [cell],
    atlas = atlasOf(),
    lod = createCellLod({ square: 500, compact: true, instanceJitter: 0.25, impostorAtlas: atlas }),
    source = cell.mesh.instanceMatrix.array.slice(),
    sourceColours = cell.mesh.instanceColor.array.slice();
  lod.batch(cells, new THREE.Group());
  let cameraX = 30,
    shown;
  do shown = (lod.update(cells, cameraX, 0, 1000, 40, 1, 0, 1, { farDistance: 45, impostorDistance: 200 }), shownBy(lod, cell));
  while (shown.some(n => n === 0) && (cameraX -= 0.5) > -60);
  const [near, far, impostors] = shown,
    tiers = cell.lod.tiers,
    // what `read` makes of each copy that stands in `tier`, in the order of the cells
    inTier = (tier, read) => {
      const found = [];
      for (let k = 0; k < count; k++) if (tiers[k] === tier) found.push(read(k));
      return found;
    };
  assert.ok(near > 0 && far > 0 && impostors > 0, 'the wood is split three ways');
  const batch = lod.batches[0];
  assert.equal(batch.count, far);
  inTier(2, k => source.slice(k * 16, k * 16 + 16)).forEach((matrix, slot) =>
    assert.deepEqual(batch.instanceMatrix.array.slice(slot * 16, slot * 16 + 16), matrix),
  );
  inTier(2, k => sourceColours.slice(k * 3, k * 3 + 3)).forEach((colour, slot) =>
    assert.deepEqual(batch.instanceColor.array.slice(slot * 3, slot * 3 + 3), colour),
  );
  // the near mesh draws from a packed copy of the near ones, since it shows some of the copies and not all
  assert.equal(cell.mesh.instanceMatrix, cell.lod.nearMatrix);
  assert.equal(cell.mesh.count, near);
  inTier(1, k => source.slice(k * 16, k * 16 + 16)).forEach((matrix, slot) =>
    assert.deepEqual(cell.lod.nearMatrix.array.slice(slot * 16, slot * 16 + 16), matrix),
  );
  // and the impostor batch one billboard to an impostor, standing where its tree does
  const billboards = lod.impostorBatches[0].mesh.geometry.attributes.aImpostorPos.array;
  assert.equal(lod.impostorBatches[0].mesh.count, impostors);
  inTier(3, k => source.slice(k * 16 + 12, k * 16 + 15)).forEach((place, slot) =>
    assert.deepEqual(billboards.slice(slot * 4, slot * 4 + 3), place),
  );
});

test('a cell that says how many it holds in full is thinned past a share of the distance, as the density leaves them, but never to none', () => {
  const cell = makeCell(0, 10, { full: 10 }),
    cells = [cell],
    lod = createCellLod({ thinFrom: 0.5, thinTo: 0.4 });
  lod.batch(cells, new THREE.Group());
  lod.update(cells, 0, 0, 1000, 100, 1);
  assert.equal(cell.mesh.count, 10, 'whole within half the distance');
  lod.update(cells, -600, 0, 1000, 100, 1);
  assert.equal(cell.mesh.count, 4, 'two in five of them past it');
  lod.update(cells, -600, 0, 1000, 100, 0.5);
  assert.equal(cell.mesh.count, 2, 'and as many again as the density leaves');
  lod.update(cells, -600, 0, 1000, 100, 0.01);
  assert.equal(cell.mesh.count, 1, 'but never none');
});

test('far batches share a mesh by kind and square; a casting one has shadow bodies that hide as the picture does, a compact one packs', () => {
  // the same five cells twice over (a batching takes the far copies out of the cells it batches): two in one square of 500 m,
  // then one each of another kind, another square along z and another casting
  const cellsFor = () => [
      makeCell(100, 3),
      makeCell(200, 3),
      makeCell(700, 3, { material: DARK }),
      makeCell(100, 3, { cz: 600 }),
      makeCell(100, 3, { casts: false }),
    ],
    masked = createCellLod(),
    batches = masked.batch(cellsFor(), new THREE.Group()),
    compact = createCellLod({ square: 500, compact: true });
  compact.batch(cellsFor(), new THREE.Group());
  assert.deepEqual(
    batches.map(batch => batch.count),
    [6, 3, 3, 3],
    'two cells of a kind in one square share a batch; another kind, another square and another casting do not',
  );
  assert.deepEqual(
    batches.map(batch => batch.castShadow),
    [true, true, true, false],
    'a batch casts as its cells do',
  );
  const [depth, distance] = [batches[0].customDepthMaterial, batches[0].customDistanceMaterial];
  assert.ok(batches[0].userData.partShown && depth && distance, 'a casting batch says its slots are partly shown and casts what it shows');
  assert.ok(!batches[3].userData.partShown && !batches[3].customDepthMaterial && !batches[3].customDistanceMaterial);
  assert.equal(depth.customProgramCacheKey(), 'far-batch-depth');
  assert.equal(distance.customProgramCacheKey(), 'far-batch-distance');
  assert.notEqual(batches[0].material, batches[1].material);
  assert.equal(batches[0].material.customProgramCacheKey(), PALE.customProgramCacheKey() + ':far-batch');
  assert.equal(batches[0].geometry.attributes.aFar.array.length, 6 * 2, 'a slot knows the entry of the table it is shown by');
  // the clone keeps the material's own program and adds the hiding, bound to the table
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader };
  batches[0].material.onBeforeCompile(shader, {});
  assert.ok(shader.vertexShader.includes('uniform sampler2D uFarShown;') && shader.uniforms.uFarShown.value?.image?.width === 64);
  assert.deepEqual(
    compact.batches.map(batch => batch.material),
    [PALE, DARK, PALE, PALE],
    'a compact batch draws with the material itself',
  );
  assert.ok(
    compact.batches.every(batch => !batch.geometry.attributes.aFar),
    'and packs its visible copies instead of hiding by the table',
  );
  assert.ok(compact.batches[0].customDepthMaterial.customProgramCacheKey() !== 'far-batch-depth');
});

test('a far material is cloned once for each kind and always hides by the table; the shadow bodies are made once and hide only where a batch does', () => {
  const base = new THREE.MeshStandardMaterial();
  base.onBeforeCompile = shader => (shader.uniforms.uTint = { value: 0.5 });
  base.customProgramCacheKey = () => 'tinted';
  for (const [compact, hides] of [
    [false, true],
    [true, false],
  ]) {
    const materials = createFarMaterials({ compact, tableWidth: 64, shown: { value: null } }),
      cache = new Map(),
      far = materials.far(base, cache);
    assert.equal(materials.far(base, cache), far, 'one clone for one material');
    assert.equal(far.customProgramCacheKey(), 'tinted:far-batch');
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader };
    far.onBeforeCompile(shader, {});
    assert.ok('uTint' in shader.uniforms, "the material's own patch is kept");
    assert.ok(shader.vertexShader.includes('uFarShown'), 'the far copy hides by the table');
    assert.equal(materials.shadow(), materials.shadow());
    assert.equal(materials.distance(), materials.distance());
    assert.equal(materials.shadow().customProgramCacheKey() === 'far-batch-depth', hides);
    assert.equal(materials.distance().customProgramCacheKey() === 'far-batch-distance', hides);
  }
});
