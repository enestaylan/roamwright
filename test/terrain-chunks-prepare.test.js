import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildChunkArrays, chunkShapeError } from '../geometry/land/terrain-chunk-arrays.js';
import { terrainChunks } from '../geometry/land/terrain-chunks.js';

function makeLand(gridChunks = 4, cells = 8, spacing = 10) {
  const stride = gridChunks * cells + 1;
  const count = stride * stride;
  return {
    cells,
    stride,
    spacing,
    x0: 0,
    z0: 0,
    bedY: -100,
    heights: new Float32Array(count),
    colors: new Uint8Array(count * 3).fill(128),
    normals: new Float32Array(count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)),
  };
}

test('only skirts on the outside of the sheet can extend into adjoining land', () => {
  const land = { ...makeLand(), borderSkirt: 30 };
  const { positions } = buildChunkArrays(land, 0, 0, 0, 1);
  const width = land.cells + 3;
  const point = (column, row) => [...positions.slice((row * width + column) * 3, (row * width + column + 1) * 3)];
  assert.deepEqual(point(0, 0), [-30, -5, -30]);
  assert.deepEqual(point(1, 1), [0, 0, 0]);
  assert.deepEqual(point(0, 1), [-30, -5, 0]);
  assert.deepEqual(point(width - 1, 1), [80, -5, 0]);
  assert.deepEqual(point(1, width - 1), [0, -5, 80]);
  const interior = buildChunkArrays(land, 1, 1, 0, 1);
  assert.deepEqual(interior, buildChunkArrays(makeLand(), 1, 1, 0, 1));
});

test('terrainChunks.prepareAt refines nearest chunks first across frames and leaves zero work for update(true)', async () => {
  const land = makeLand(4, 8, 25);
  const parent = new THREE.Group();
  const camera = { position: new THREE.Vector3(0, 10, 0) };
  const material = new THREE.MeshBasicMaterial();
  const addedCentres = [];
  const createBatch = () => {
    const group = new THREE.Group();
    let nextId = 1;
    group.add = geo => {
      addedCentres.push(geo.boundingSphere.center.clone());
      return nextId++;
    };
    group.remove = () => {};
    return group;
  };
  const updateChunks = terrainChunks(parent, land, [material, material], {
    camera,
    createBatch,
    distances: [150, 350, 600],
    initialPosition: { x: 20, y: 10, z: 20 },
  });
  addedCentres.length = 0;

  let clock = 0,
    yields = 0;
  const target = { x: 780, y: 10, z: 780 };
  const rebuilt = await updateChunks.prepareAt(target, {
    budgetMs: 4,
    now: () => (clock += 5),
    yieldFrame: async () => void yields++,
  });
  assert.ok(rebuilt > 1, `expected multiple chunks rebuilt, got ${rebuilt}`);
  assert.ok(yields >= rebuilt - 1, `expected yields across frames, got ${yields} for ${rebuilt} chunks`);
  const d0 = addedCentres[0].distanceTo(new THREE.Vector3(target.x, 0, target.z));
  const dLast = addedCentres.at(-1).distanceTo(new THREE.Vector3(target.x, 0, target.z));
  assert.ok(d0 < dLast, `expected nearest chunk first (${d0.toFixed(1)} < ${dLast.toFixed(1)})`);

  // Once prepared, moving camera to target and calling update(true) rebuilds zero chunks.
  addedCentres.length = 0;
  camera.position.set(target.x, target.y, target.z);
  updateChunks(true);
  assert.equal(addedCentres.length, 0, 'no chunk rebuilt synchronously after prepareAt');
});

test('terrainChunks.prepareAt warms newly created material batches', async () => {
  const land = makeLand(4, 32, 10);
  land.bedY = -50;
  // Dip a 3x3 interior patch between step-8 vertices below bedY (and below skirt depth) so coarse LOD 3 stays above bedY while fine LOD 0 creates the bed batch.
  const stride = land.stride;
  for (let z = 1; z <= 3; z++) for (let x = 1; x <= 3; x++) land.heights[z * stride + x] = -60;
  const parent = new THREE.Group();
  const camera = new THREE.PerspectiveCamera();
  const matGround = new THREE.MeshStandardMaterial({ name: 'ground' });
  const matBed = new THREE.MeshStandardMaterial({ name: 'bed' });
  const createBatch = material => {
    const group = new THREE.Group();
    group.material = material;
    group.add = () => 1;
    group.remove = () => {};
    return group;
  };
  const updateChunks = terrainChunks(parent, land, [matGround, matBed], {
    camera,
    createBatch,
    distances: [300, 600, 1000],
    initialPosition: { x: 1200, y: 10, z: 1200 },
  });
  const warmed = [];
  const rebuilt = await updateChunks.prepareAt(
    { x: 20, y: 10, z: 20 },
    {
      budgetMs: 100,
      yieldFrame: async () => {},
      warm: async batches => warmed.push(...batches),
    },
  );
  assert.ok(rebuilt > 0);
  assert.equal(warmed.length, 1);
  assert.equal(warmed[0].material, matBed);
});

test('terrainChunks measures altitude above ground so standing on a high plateau keeps LOD 0 underfoot', () => {
  const land = makeLand(2, 16, 10);
  land.heights.fill(920);
  const parent = new THREE.Group();
  const camera = new THREE.PerspectiveCamera();
  const material = new THREE.MeshStandardMaterial();
  // Compare standing 2 m above a 920 m plateau against standing 2 m above a sea-level plain: both must keep LOD 0 underfoot.
  const collectCounts = (landSheet, initialPosition) => {
    const counts = [];
    terrainChunks(new THREE.Group(), landSheet, material, {
      camera,
      createBatch: () => {
        const group = new THREE.Group();
        group.add = (_geometry, _start, count) => {
          counts.push(count);
          return counts.length;
        };
        group.remove = () => {};
        return group;
      },
      distances: [300, 600, 1000],
      initialPosition,
    });
    return counts;
  };
  const seaLevel = makeLand(2, 16, 10);
  const seaCounts = collectCounts(seaLevel, { x: 80, y: 2, z: 80 });
  const plateauCounts = collectCounts(land, { x: 80, y: 922, z: 80 });
  const highCounts = collectCounts(land, { x: 80, y: 1820, z: 80 });
  assert.equal(plateauCounts[0], seaCounts[0], 'nearest chunk on a 920 m plateau matches sea-level LOD 0 when eye is 2 m above ground');
  assert.ok(highCounts[0] < plateauCounts[0], 'high flight above the plateau still coarsens LOD');
});

test('ground lowered under a mesh laid over it later is drawn again, and the mesh waits until it is', () => {
  const land = makeLand(4, 8, 25),
    lowered = new Set(),
    built = [],
    held = [];
  land.sunkAt = (k, lod) => (lowered.has(k) && lod <= 1 ? 40 : 0);
  const camera = { position: new THREE.Vector3(100, 10, 100) },
    createBatch = () => {
      const group = new THREE.Group();
      let next = 1;
      group.add = geometry => {
        built.push(geometry);
        return next++;
      };
      group.remove = () => {};
      return group;
    },
    update = terrainChunks(new THREE.Group(), land, new THREE.MeshBasicMaterial(), {
      camera,
      createBatch,
      distances: [300, 500, 700],
      held,
      initialPosition: camera.position,
    });
  const drawn = built.length;
  lowered.add(4 * land.stride + 4); // a point of the first chunk
  held.push({ box: [90, 90, 110, 110], range: 300, level: 1, lowers: true });
  update(false);
  assert.equal(held[0].fine, true);
  assert.equal(built.length, drawn + 1, 'only the ground under it is drawn again');
  const { array } = built.at(-1).attributes.position;
  assert.ok(array.some((metres, i) => i % 3 === 1 && metres === -40));
});

test('a far summit is drawn in the triangles its shape needs, and the plain beside it in the fewest', () => {
  const land = makeLand(4, 8, 25),
    summit = { i: 20, j: 20 }; // in the middle of chunk (2, 2)
  for (let j = 0; j < land.stride; j++)
    for (let i = 0; i < land.stride; i++) {
      const off = Math.hypot(i - summit.i, j - summit.j) * land.spacing;
      land.heights[j * land.stride + i] = Math.max(0, 80 * (1 - (off / 90) ** 2));
    }
  assert.equal(chunkShapeError(land, 0, 0, 3), 0, 'a plain loses nothing');
  const missed = [1, 2, 3].map(lod => chunkShapeError(land, 2, 2, lod));
  assert.ok(missed[0] < missed[2] && missed[2] > 70, `the summit is lost at the coarsest level: ${missed}`);

  const material = new THREE.MeshBasicMaterial(),
    pointsAt = new Map(); // a chunk's middle -> how many points it is drawn with
  const createBatch = () => {
    const group = new THREE.Group();
    group.add = geometry => {
      const middle = geometry.boundingBox.getCenter(new THREE.Vector3());
      pointsAt.set(`${middle.x},${middle.z}`, geometry.attributes.position.count);
      return 1;
    };
    group.remove = () => {};
    return group;
  };
  const eye = { x: -3000, y: 10, z: 450 },
    draw = shapeError =>
      terrainChunks(new THREE.Group(), land, [material, material], {
        camera: { position: eye },
        createBatch,
        distances: [150, 350, 600],
        shapeError,
        initialPosition: eye,
      });
  const side = lod => (land.cells / (1 << lod) + 3) ** 2;
  draw();
  assert.equal(pointsAt.get('500,500'), side(1), 'the summit keeps its shape');
  assert.equal(pointsAt.get('100,100'), side(3), 'the plain takes the fewest points');
  draw(Infinity);
  assert.equal(pointsAt.get('500,500'), side(3), 'by distance alone the summit would be a spike or be gone');
});
