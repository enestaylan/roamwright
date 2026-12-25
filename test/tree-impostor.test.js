import { onCardOnly } from '../rendering/gpu/textures.js';
import { addLimb, partsGeometry, shapeParts } from '../geometry/plants/foliage.js';
import { addLeafCards } from '../geometry/plants/leaf-cards.js';
import { TRS } from '../geometry/builder/primitives.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildCoveragePreservingMipmaps, dilateRgbaBorders, measureAlphaCoverage } from '../rendering/gpu/alpha-mips.js';
import { createCellLod } from '../rendering/batches/cell-lod.js';
import { detailLens } from '../runtime/frames/detail-range.js';
import { createTreeImpostorBatch, createTreeImpostorMaterial } from '../rendering/batches/tree-impostor.js';
import { createTreeImpostorAtlas, treeImpostorAtlasOfRows } from '../rendering/batches/tree-impostor-atlas.js';
import { bakeTreeImpostorRow } from '../rendering/batches/tree-impostor-row.js';

// Builds a test tree prototype with a brown trunk (`aLeaf = 0`), green boughs (`aLeaf = 1`), and an asymmetric side limb.
function makeTreePrototype({ crownRadius = 2.4, height = 8, asymmetricBranch = false } = {}) {
  const positions = [],
    normals = [],
    colors = [],
    leaves = [];

  function pushBox(cx, cy, cz, sx, sy, sz, color, leafFlag) {
    const box = new THREE.BoxGeometry(sx, sy, sz).translate(cx, cy, cz).toNonIndexed(),
      p = box.attributes.position.array,
      n = box.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      positions.push(p[i], p[i + 1], p[i + 2]);
      normals.push(n[i], n[i + 1], n[i + 2]);
      colors.push(color[0], color[1], color[2]);
      leaves.push(leafFlag);
    }
  }

  pushBox(0, height * 0.25, 0, 0.45, height * 0.5, 0.45, [0.22, 0.14, 0.08], 0);
  pushBox(0, height * 0.68, 0, crownRadius * 1.6, height * 0.52, crownRadius * 1.6, [0.16, 0.34, 0.14], 1);
  pushBox(0.35, height * 0.85, -0.25, crownRadius * 1.1, height * 0.28, crownRadius * 1.1, [0.22, 0.42, 0.18], 1);
  if (asymmetricBranch) {
    pushBox(crownRadius * 1.35, height * 0.62, 0, crownRadius * 0.9, height * 0.22, crownRadius * 0.7, [0.26, 0.46, 0.2], 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aLeaf', new THREE.Float32BufferAttribute(leaves, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

test('coverage-preserving alpha mipmaps dilate border RGB without crossing tile seams and keep lacy coverage', () => {
  const width = 64,
    height = 32,
    tileWidth = 32,
    tileHeight = 32,
    rgba = new Uint8Array(width * height * 4);

  // Tile 0 (left 32x32): lacy checkerboard of bright green foliage over black [0, 0, 0, 0] background.
  for (let y = 6; y < 26; y++) {
    for (let x = 6; x < 26; x++) {
      if ((x + y) % 2 === 0 || x % 3 === 0) {
        const off = (y * width + x) * 4;
        rgba[off] = 48;
        rgba[off + 1] = 164;
        rgba[off + 2] = 62;
        rgba[off + 3] = 255;
      }
    }
  }
  // Tile 1 (right 32x32): solid warm gold crown right against the x = 32 seam so any seam bleed would show in tile 0.
  for (let y = 4; y < 28; y++) {
    for (let x = 32; x < 44; x++) {
      const off = (y * width + x) * 4;
      rgba[off] = 220;
      rgba[off + 1] = 180;
      rgba[off + 2] = 30;
      rgba[off + 3] = 255;
    }
  }

  const dilated = dilateRgbaBorders(rgba, width, height, { passes: 4, tileWidth, tileHeight });
  const borderOff = (10 * width + 4) * 4;
  assert.equal(dilated[borderOff + 3], 0, 'dilation leaves transparent border alpha at zero');
  assert.equal(dilated[borderOff + 1], 164, 'transparent border texel receives foliage green RGB instead of black');

  const seamLeftOff = (12 * width + 31) * 4;
  assert.equal(dilated[seamLeftOff], 0, 'tile-bounded dilation never bleeds neighbour tile RGB across x = 32 seam');

  const mips = buildCoveragePreservingMipmaps(rgba, width, height, {
    referenceThreshold: 0.5,
    dilatePasses: 4,
    tileWidth,
    tileHeight,
  });
  assert.equal(mips.at(-1).width, 1);
  assert.equal(mips.at(-1).height, 1);

  const mip0Coverage = measureAlphaCoverage(mips[0].data, 0.5, { x: 0, y: 0, width: 32, height: 32, stride: 64 });
  for (let level = 1; level <= 3; level++) {
    const subTile = 32 >> level,
      stride = 64 >> level,
      cov = measureAlphaCoverage(mips[level].data, 0.5, { x: 0, y: 0, width: subTile, height: subTile, stride });
    assert.ok(
      Math.abs(cov - mip0Coverage) <= 2 / (subTile * subTile) + 0.04,
      `mip ${level} coverage ${cov.toFixed(3)} stays close to mip 0 coverage ${mip0Coverage.toFixed(3)}`,
    );
  }
});

test('8-heading tree impostor atlas captures real geometry headings, view normals, and fog/light shader chunks', () => {
  const spireGeo = makeTreePrototype({ crownRadius: 1.8, height: 10, asymmetricBranch: true }),
    roundGeo = makeTreePrototype({ crownRadius: 2.8, height: 7.5 }),
    moundGeo = makeTreePrototype({ crownRadius: 3.4, height: 5.5 });

  const atlas = createTreeImpostorAtlas(
    [
      { geometry: spireGeo, silhouette: 'spire', crownWidthScale: 1.12 },
      { geometry: roundGeo, silhouette: 'round', crownWidthScale: 1.15 },
      { geometry: moundGeo, silhouette: 'mound', crownWidthScale: 1.16 },
    ],
    { tileSize: 32, supersample: 2, headings: 8 },
  );

  assert.equal(atlas.width, 256);
  assert.equal(atlas.height, 96);
  assert.equal(atlas.headings, 8);
  assert.equal(atlas.species.length, 3);
  assert.ok(atlas.mipmaps.length >= 8);

  // Heading 0 (viewed along +Z) puts the +X branch on the right (+X) half of tile 0; heading 4 (viewed along -Z) mirrors it to the left.
  const data = atlas.mipmaps[0].data;
  function sideOpaqueCount(heading, rightHalf) {
    let opaque = 0;
    const xStart = heading * 32 + (rightHalf ? 16 : 0),
      xEnd = xStart + 16;
    for (let y = 0; y < 32; y++) {
      for (let x = xStart; x < xEnd; x++) {
        if (data[(y * atlas.width + x) * 4 + 3] >= 128) opaque++;
      }
    }
    return opaque;
  }
  assert.ok(sideOpaqueCount(0, true) > sideOpaqueCount(0, false) + 12, 'heading 0 captures +X branch on right side');
  assert.ok(sideOpaqueCount(4, false) > sideOpaqueCount(4, true) + 12, 'heading 4 captures +X branch on left side');

  // Verify view-aligned normal X separates right (+X > 128) from left (-X < 128) across the crown.
  let leftNxSum = 0,
    leftCount = 0,
    rightNxSum = 0,
    rightCount = 0;
  for (let y = 32 + 12; y < 32 + 28; y++) {
    for (let x = 32; x < 64; x++) {
      const off = (y * atlas.width + x) * 4;
      if (data[off + 3] < 180) continue;
      if (x < 48) {
        leftNxSum += data[off + 1];
        leftCount++;
      } else {
        rightNxSum += data[off + 1];
        rightCount++;
      }
    }
  }
  assert.ok(leftCount > 0 && rightCount > 0);
  assert.ok(rightNxSum / rightCount > 132 && leftNxSum / leftCount < 124, 'view-aligned normal X separates sunlit and shaded sides');

  // Verify patched MeshStandardMaterial preserves USE_FOG chunks, lights, fwidth sharpening, and analytic silhouettes.
  const material = createTreeImpostorMaterial(atlas);
  const mockShader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  };
  material.onBeforeCompile(mockShader);
  for (const fogChunk of [
    '#include <fog_pars_vertex>',
    '#include <fog_vertex>',
    '#include <fog_pars_fragment>',
    '#include <fog_fragment>',
  ]) {
    assert.ok(
      mockShader.vertexShader.includes(fogChunk) || mockShader.fragmentShader.includes(fogChunk),
      `impostor shader preserves ${fogChunk}`,
    );
  }
  assert.ok(mockShader.fragmentShader.includes('evaluateAnalyticSpecies'), 'impostor fragment shader includes analytic species silhouette');
  assert.ok(mockShader.fragmentShader.includes('fwidth(rawAlpha)'), 'impostor fragment shader sharpens alpha with fwidth');

  // Verify batch warmup flag, empty visibility, and matrix packing.
  const batch = createTreeImpostorBatch(atlas, { capacity: 8, material });
  assert.equal(batch.mesh.count, 0, 'empty batch stays at count 0 and relies on warmWhenEmpty');
  assert.equal(batch.mesh.visible, false, 'empty batch is hidden until committed with instances');
  assert.equal(batch.mesh.userData.warmWhenEmpty, true, 'empty batch opts into shader warmup');
  assert.equal(batch.count, 0);
  const m = new THREE.Matrix4().makeScale(1.2, 1.3, 1.2).setPosition(10, 4, -20),
    col = new Float32Array([0.9, 1.05, 0.88]);
  batch.setFromMatrix(0, m.elements, 0, col, 0, 1, 0.42);
  batch.commit(1);
  assert.equal(batch.count, 1);
  assert.equal(batch.mesh.count, 1);
  assert.equal(batch.mesh.visible, true);
  batch.setLensScale(2.5);
  assert.ok(Math.abs(material.userData.impostorUniforms.uImpLens.value.x - 0.4) < 1e-6);
  batch.commit(0);
  assert.equal(batch.mesh.count, 0, 'resetting to zero hides the empty batch with zero draw calls');
  assert.equal(batch.mesh.visible, false);
  batch.dispose();
  material.dispose();
  onCardOnly(atlas.texture);
  assert.ok(atlas.mipmaps.every(mip => mip.data.length));
  atlas.texture.onUpdate(atlas.texture);
  assert.equal(atlas.texture.image.data, null);
  assert.ok(atlas.mipmaps.every(mip => mip.data === null && mip.width > 0 && mip.height > 0));
  atlas.dispose();
});

test('rows baked apart, from the arrays a worker is sent, join into the atlas a one-shot bake makes', () => {
  const prototypes = [
      { geometry: makeTreePrototype({ crownRadius: 1.8, height: 10, asymmetricBranch: true }), silhouette: 'spire', crownWidthScale: 1.12 },
      { geometry: makeTreePrototype({ crownRadius: 2.8, height: 7.5 }), silhouette: 'round' },
    ],
    options = { tileSize: 32, supersample: 2, headings: 8 },
    oneShot = createTreeImpostorAtlas(prototypes, options);
  // a worker is sent a prototype's arrays, and hands a row's back: both through a structured clone
  const sent = geometry =>
    structuredClone({
      position: geometry.attributes.position.array,
      normal: geometry.attributes.normal.array,
      color: geometry.attributes.color.array,
      aLeaf: geometry.attributes.aLeaf.array,
    });
  const rows = prototypes.map(prototype =>
    structuredClone(bakeTreeImpostorRow({ ...prototype, geometry: sent(prototype.geometry) }, options)),
  );
  assert.ok(rows.every(row => row.rgba instanceof Uint8Array && row.rgba.length === 256 * 32 * 4 && Array.isArray(row.species.crownColor)));
  const joined = treeImpostorAtlasOfRows(rows, options);
  assert.equal(joined.width, oneShot.width);
  assert.equal(joined.height, oneShot.height);
  assert.equal(joined.tileSize, oneShot.tileSize);
  assert.equal(joined.headings, oneShot.headings);
  assert.deepEqual(
    joined.mipmaps.map(mip => [mip.width, mip.height]),
    oneShot.mipmaps.map(mip => [mip.width, mip.height]),
  );
  oneShot.mipmaps.forEach((mip, level) => assert.deepEqual(Buffer.from(joined.mipmaps[level].data), Buffer.from(mip.data), `mip ${level}`));
  joined.species.forEach((species, s) => {
    const { crownColor, trunkColor, ...plain } = species,
      { crownColor: wasCrown, trunkColor: wasTrunk, ...plainBefore } = oneShot.species[s];
    assert.deepEqual(plain, plainBefore);
    assert.ok(crownColor.isVector3 && trunkColor.isVector3 && crownColor.equals(wasCrown) && trunkColor.equals(wasTrunk));
  });
  joined.dispose();
  oneShot.dispose();
  assert.throws(() => treeImpostorAtlasOfRows([]), RangeError);
  // Atlases grow past 16 species and wrap into extra heading columns once a column would pass maxTextureSide.
  const manyRows = Array.from({ length: 20 }, (_, i) => rows[i % rows.length]);
  const wide = treeImpostorAtlasOfRows(manyRows, options);
  assert.equal(wide.species.length, 20);
  assert.equal(wide.columns, 1);
  assert.equal(wide.rowsPerColumn, 20);
  assert.equal(wide.speciesTexture.image.width, 4);
  assert.equal(wide.speciesTexture.image.height, 20);
  wide.dispose();

  const wrapped = treeImpostorAtlasOfRows(manyRows, { ...options, maxTextureSide: 512 });
  assert.equal(wrapped.species.length, 20);
  assert.equal(wrapped.columns, 2);
  assert.equal(wrapped.rowsPerColumn, 10);
  assert.equal(wrapped.width, 512);
  assert.equal(wrapped.height, 320);
  const mat = createTreeImpostorMaterial(wrapped);
  assert.equal(mat.userData.impostorUniforms.uImpLayout.value.x, 2);
  assert.equal(mat.userData.impostorUniforms.uImpLayout.value.y, 20);
  assert.equal(mat.userData.impostorUniforms.uImpGrid.value.y, 10);
  mat.dispose();
  wrapped.dispose();
});

test('cell LOD hands individual trees near -> far -> impostor at hashed distances, scales with FOV lens, and holds shots', () => {
  const proto = makeTreePrototype({ crownRadius: 2.0, height: 8 }),
    atlas = createTreeImpostorAtlas([{ geometry: proto, silhouette: 'spire' }], { tileSize: 16, supersample: 2 }),
    mat = new THREE.MeshStandardMaterial();

  const count = 20,
    nearMesh = new THREE.InstancedMesh(proto, mat, count),
    farMesh = new THREE.InstancedMesh(proto, mat, count),
    tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    // Spread 20 trees along X from 76 m to 124 m inside a single cell so straddling bands split the cell cleanly.
    const x = 76 + i * 2.5,
      z = (i % 4) * 3;
    nearMesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z));
    nearMesh.setColorAt(i, tint.setRGB(0.9, 1.0, 0.85));
  }
  farMesh.instanceMatrix = nearMesh.instanceMatrix;
  farMesh.instanceColor = nearMesh.instanceColor;

  const cell = { mesh: nearMesh, lo: farMesh, impostor: 0, full: count, cx: 100, cy: 0, cz: 4.5, r: 30 },
    cells = [cell],
    parent = new THREE.Group(),
    lod = createCellLod({ square: 500, compact: true, instanceJitter: 0.22, impostorAtlas: atlas });
  lod.batch(cells, parent);
  assert.equal(lod.batches.length, 1);
  assert.equal(lod.impostorBatches.length, 1);

  // At detail = 100 m, the cell [76..124 m] straddles the jittered near->far band: some trees are near, the rest are far, none lost.
  lod.update(cells, 0, 0, 1000, 100, 1, 0, 1, { farDistance: 300, impostorDistance: 2000 });
  const splitNear = lod.nearBatches[0].visible ? lod.nearBatches[0].count : 0,
    splitFar = lod.batches[0].visible ? lod.batches[0].count : 0,
    splitImp = lod.impostorBatches[0].count;
  assert.ok(splitNear > 0 && splitFar > 0, `expected per-tree near/far split, got near=${splitNear} far=${splitFar}`);
  assert.equal(splitNear + splitFar + splitImp, count, 'every tree appears in exactly one tier');

  // Narrowing camera FOV from 68 deg to 30 deg (`lensScale > 2.4`) promotes the entire background stand back to 3D `near`.
  const wideCamera = new THREE.PerspectiveCamera(68, 16 / 9, 0.1, 4000),
    longLensCamera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 4000),
    longLensScale = detailLens(longLensCamera, wideCamera.fov);
  assert.ok(longLensScale > 2.4);
  lod.update(cells, 0, 0, 1000, 100, 1, 0, 1, { lensScale: longLensScale, farDistance: 300, impostorDistance: 2000 });
  assert.equal(lod.nearBatches[0].visible && lod.nearBatches[0].count, count, 'long lens promotes background stand to full 3D near');
  assert.equal(lod.impostorBatches[0].count, 0);

  // At farDistance = 100 m (eye at 0, trees at 76..124 m, detail = 20 m), trees split individually across `far -> impostor`.
  lod.update(cells, 0, 0, 1000, 20, 1, 0, 1, { farDistance: 100, impostorDistance: 2000 });
  const farPart = lod.batches[0].visible ? lod.batches[0].count : 0,
    impPart = lod.impostorBatches[0].count;
  assert.ok(farPart > 0 && impPart > 0, `expected per-tree far/impostor split, got far=${farPart} imp=${impPart}`);
  assert.equal(farPart + impPart, count, 'every tree appears in either far or impostor with zero duplicates');

  // While `holdHandover: true` during a held scene shot, moving the camera does NOT pop any tree between tiers until a cut (`false`).
  lod.update(cells, 95, 0, 1000, 20, 1, 0, 1, { holdHandover: true, farDistance: 100, impostorDistance: 2000 });
  assert.equal(lod.batches[0].count, farPart, 'held scene shot locks far count');
  assert.equal(lod.impostorBatches[0].count, impPart, 'held scene shot locks impostor count');

  // Camera cut (`holdHandover: false`) updates immediately to the new camera position (all within 42 m -> near!).
  lod.update(cells, 95, 0, 1000, 42, 1, 0, 1, { holdHandover: false, farDistance: 100, impostorDistance: 2000 });
  assert.ok(lod.nearBatches[0].visible && lod.nearBatches[0].count === count, 'camera cut unlocks and promotes trees immediately');

  lod.impostorBatches[0].dispose();
  atlas.dispose();

  // thinImpostors option enables density thinning for impostor-backed cells too
  const thinAtlas = createTreeImpostorAtlas([{ geometry: proto, silhouette: 'spire' }], { tileSize: 16, supersample: 2 });
  const thinNear = new THREE.InstancedMesh(proto, mat, count);
  const thinFar = new THREE.InstancedMesh(proto, mat, count);
  for (let i = 0; i < count; i++) thinNear.setMatrixAt(i, new THREE.Matrix4().makeTranslation(600 + i, 0, 0));
  thinFar.instanceMatrix = thinNear.instanceMatrix;
  const thinCell = { mesh: thinNear, lo: thinFar, impostor: 0, full: count, cx: 610, cy: 0, cz: 0, r: 20 };
  const thinLod = createCellLod({
    square: 500,
    compact: true,
    thinFrom: 0.4,
    thinTo: 0.5,
    thinImpostors: true,
    nearHysteresis: 4,
    impostorAtlas: thinAtlas,
  });
  thinLod.batch([thinCell], new THREE.Group());
  thinLod.update([thinCell], 0, 0, 1000, 50, 1, 0, 1, { farDistance: 200, impostorDistance: 2000 });
  assert.equal(thinLod.impostorBatches[0].count, 10);
  thinLod.impostorBatches[0].dispose();
  thinAtlas.dispose();
});

test('cell LOD shows a cell that is not instanced (a group, or one mesh on its own) whole by distance, beside instanced cells', () => {
  const proto = makeTreePrototype(),
    mat = new THREE.MeshStandardMaterial(),
    count = 6,
    nearMesh = new THREE.InstancedMesh(proto, mat, count);
  for (let i = 0; i < count; i++) nearMesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(10 + i * 4, 0, 0));
  nearMesh.computeBoundingSphere();
  // a team at work in a field: several meshes in one group, with no copies and no far version of its own
  const team = new THREE.Group(),
    cells = [
      { mesh: nearMesh, cx: 22, cz: 0, r: 20 },
      { mesh: team, cx: 400, cz: 0, r: 5 },
    ],
    lod = createCellLod({ square: 500, compact: true, instanceJitter: 0.22 });
  lod.batch(cells, new THREE.Group());

  // from the origin the trees are near and the team lies past the tree distance
  lod.update(cells, 0, 0, 300, 100, 1);
  assert.equal(team.visible, false, 'a group past the tree distance is not shown');
  assert.ok(nearMesh.visible && nearMesh.count === count, 'the trees within reach are all drawn');

  // from beside the team it is shown whole, and the trees now lie beyond the distance
  lod.update(cells, 380, 0, 300, 100, 1);
  assert.equal(team.visible, true, 'a group within the tree distance is shown');
  assert.equal(nearMesh.visible, false, 'trees past the distance are not');

  // and the same holds for a caller that never asked for per-copy handovers
  const plain = createCellLod({ square: 500, compact: true });
  plain.batch(cells, new THREE.Group());
  plain.update(cells, 0, 0, 300, 100, 1);
  assert.equal(team.visible, false);
  plain.update(cells, 380, 0, 300, 100, 1);
  assert.equal(team.visible, true);
});

test('a prototype whose colours are stored as bytes, four to a vertex, gives its cards the same colours as one in floats', () => {
  const floats = makeTreePrototype({ crownRadius: 2.2, height: 9 }),
    bytes = floats.clone(),
    count = bytes.attributes.position.count,
    store = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    store[i * 4] = Math.round(floats.attributes.color.getX(i) * 255);
    store[i * 4 + 1] = Math.round(floats.attributes.color.getY(i) * 255);
    store[i * 4 + 2] = Math.round(floats.attributes.color.getZ(i) * 255);
    store[i * 4 + 3] = 255;
  }
  bytes.setAttribute('color', new THREE.BufferAttribute(store, 4)); // as a compact builder hands its colours out
  const fromFloats = createTreeImpostorAtlas([{ geometry: floats, silhouette: 'spire' }], { tileSize: 16, supersample: 2 }),
    fromBytes = createTreeImpostorAtlas([{ geometry: bytes, silhouette: 'spire' }], { tileSize: 16, supersample: 2 });
  for (const part of ['crownColor', 'trunkColor']) {
    const a = fromFloats.species[0][part],
      b = fromBytes.species[0][part];
    for (const axis of ['x', 'y', 'z'])
      assert.ok(Math.abs(a[axis] - b[axis]) < 0.02 + 0.04 * a[axis], `${part}.${axis}: ${a[axis]} vs ${b[axis]}`);
  }
  fromFloats.dispose();
  fromBytes.dispose();
});

test('a crown of leaf cards bakes with the gaps the leaf atlas cuts, not as solid quads', () => {
  // one big card standing square to the first heading, as a crown, on a thin trunk; drawn once cut by the atlas and once solid
  const card = solid => {
    const parts = shapeParts();
    addLeafCards(parts, TRS(0, 6, 0, 3, 3, 3), (x, y, z, out) => out.splice(0, 3, 0.2, 0.4, 0.1), { seed: 2, card: 2.5, density: 0.4 });
    if (solid) for (let i = 0; i < parts.l.length; i++) parts.l[i] = 1;
    addLimb(parts, [0, 0, 0], [0, 5, 0], { foot: 0.15, tip: 0.08, sides: 5, tint: (x, y, z, out) => out.splice(0, 3, 0.3, 0.2, 0.1) });
    return { geometry: partsGeometry(parts), silhouette: 'round' };
  };
  const covered = solid => {
    const { rgba } = bakeTreeImpostorRow(card(solid), { tileSize: 32, supersample: 2, headings: 1 });
    let n = 0;
    for (let i = 3; i < rgba.length; i += 4) if (rgba[i] >= 128) n++;
    return n;
  };
  const cut = covered(false),
    whole = covered(true);
  assert.ok(cut > 0, 'the crown is drawn');
  assert.ok(cut < whole * 0.85, `the atlas's gaps show (${cut} texels covered against ${whole} solid)`);
});
