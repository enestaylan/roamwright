import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHouseKit, createUnitShapes } from '../index.js';
import { createBlockWarmer, createPackedMaterialWarmer, SHOWN_IN_PLAY_MS } from '../rendering/loading/settlement-quarter-warm.js';
import { createQuarterStream } from '../rendering/towns/settlement-quarter.js';

const shapes = createUnitShapes();
const KINDS = ['wall', 'stone', 'wood', 'roof', 'glass', 'cloth', 'trim', 'stain', 'rubble'];

class StubBatch extends THREE.Object3D {
  constructor(material, _vertices, _indices, _fit, quadFaces = false) {
    super();
    this.material = material;
    this.quadFaces = quadFaces;
    this.pieces = new Map();
    this.used = { vertices: 0, indices: 0 };
    this.reservedCalls = [];
    this.droppedUploads = [];
    this.next = 0;
  }
  tend() {}
  reserve(vertices, indices = 0) {
    this.reservedCalls.push({ vertices, indices });
    return false;
  }
  materialView(material) {
    return new THREE.Mesh(undefined, material);
  }
  upload(geometry) {
    return { id: -1, geometry };
  }
  stepUpload(ticket) {
    ticket.id = this.next++;
    this.pieces.set(ticket.id, ticket.geometry);
    this.used.vertices += ticket.geometry?.attributes?.position?.count ?? 0;
    return 100;
  }
  dropUpload(ticket) {
    this.droppedUploads.push(ticket);
  }
  show(id) {
    assert.ok(this.pieces.has(id), 'cannot show a removed piece');
  }
  setView() {}
  remove(id) {
    this.pieces.delete(id);
  }
  needsPack() {
    return false;
  }
  pack() {}
  empty() {}
}

function houseAt(x, z, seed) {
  return {
    x,
    y: 0,
    z,
    w: 8,
    d: 8,
    h: 7,
    rot: 0,
    form: 'gable',
    style: 'any',
    col: [0.6, 0.5, 0.4],
    rc: [0.4, 0.2, 0.1],
    seed,
    rise: 3,
  };
}

test('prepareQuarters drops out-of-range departure blocks, reserves once, and routes destination uploads through preShow', async () => {
  const houseKit = createHouseKit({ shapes });
  const materials = Object.fromEntries(KINDS.map(kind => [kind, new THREE.MeshStandardMaterial({ name: kind })]));
  const camera = new THREE.PerspectiveCamera();
  const hidden = new Set();
  const town = { hide: (ids, on) => ids.forEach(id => (on ? hidden.add(id) : hidden.delete(id))) };
  const preShowCalls = [];
  const preShow = {
    async prepare(_roots, { uploads = [], signal } = {}) {
      preShowCalls.push(uploads.length);
      for (const task of uploads) {
        signal?.throwIfAborted();
        while (!task.done()) task.step(1024);
        task.onDone?.();
      }
      return { textures: 0, geometries: 0, bytes: uploads.length * 100 };
    },
  };
  let yields = 0;
  const painted = async () => {
    yields++;
  };
  const { Quarter, updateQuarters, prepareQuarters } = createQuarterStream({
    houseKit,
    materials,
    arriving: { value: 1 },
    fading: material => material,
    PieceBatch: StubBatch,
    camera,
    ground: () => 0,
    reach: { near: 90, far: null },
    handOver: { anyFrameDrawn: () => true, countHanded: () => {}, frameFull: () => false, shareLeft: () => Infinity },
    preShow,
    painted,
  });

  const q = new Quarter(town, new THREE.Group(), { cell: 40 });
  // Departure block near (0, 0) and two destination blocks near (1000, 0).
  q.add(houseAt(10, 10, 1), [1]);
  q.add(houseAt(1005, 5, 2), [2]);
  q.add(houseAt(1045, 5, 3), [3]);

  // First build the departure block live at (0, 0).
  camera.position.set(10, 5, 10);
  for (let i = 0; i < 4; i++) updateQuarters();
  assert.ok(q.list[0].held > 0, 'departure block stands before travel');
  assert.equal(q.list[1].held, 0, 'destination block not built yet');

  // Stage arrival at (1020, 5, 5): drops departure block outright, reserves batches once, uploads both via preShow.
  const staged = await prepareQuarters({ x: 1020, y: 5, z: 5 });
  assert.equal(staged, 2, 'staged both destination blocks');
  assert.equal(q.list[0].held, 0, 'departure block dropped outright before destination allocation');
  assert.ok(q.list[1].held > 0 && q.list[2].held > 0, 'destination blocks installed');
  assert.equal(q.list[1].fading, null, 'staged arrival installs outright with no fade-in');
  assert.equal(q.list[2].fading, null);
  assert.equal(hidden.has(1), false, 'departure far house restored');
  assert.equal(hidden.has(2) && hidden.has(3), true, 'destination far houses replaced');
  assert.equal(preShowCalls.length, 1, 'routed staged quarter uploads through preShow.prepare');
  assert.ok(preShowCalls[0] > 0);
  assert.equal(q.batches.wall.reservedCalls.length, 1, 'pre-reserved wall batch once for both blocks');
  assert.ok(yields >= 1, 'yielded frames during staged build');
  assert.equal(q.job, null, 'no leftover active jobs after staging');

  // Loading-screen mode (`atOnce: true`) uploads immediately without frame yields or preShow calls.
  q.add(houseAt(2005, 5, 4), [4]);
  const yieldsBefore = yields;
  const stagedLoading = await prepareQuarters({ x: 2005, y: 5, z: 5 }, { atOnce: true });
  assert.equal(stagedLoading, 1);
  assert.equal(yields, yieldsBefore, 'atOnce skips rAF yields behind a loading bar');
  assert.equal(preShowCalls.length, 1, 'atOnce uploads directly without preShow pacing');
  assert.ok(q.list[3].held > 0, 'loading block installed before first frame');

  // Overlapping prepareQuarters calls serialize cleanly without double-consuming quarter.job entries.
  q.add(houseAt(3005, 5, 5), [5]);
  const [first, second] = await Promise.all([prepareQuarters({ x: 3005, y: 5, z: 5 }), prepareQuarters({ x: 3010, y: 5, z: 5 })]);
  assert.equal(first + second, 1, 'serialized overlapping calls install the block once without crashing');
  assert.ok(q.list[4].held > 0);
  assert.equal(q.job, null);
});

test('staged arrival keeps active and queued dissolves intact until small parts can be dropped', async () => {
  const camera = new THREE.PerspectiveCamera();
  const materials = Object.fromEntries(KINDS.map(kind => [kind, new THREE.MeshStandardMaterial()]));
  let millis = 0;
  const { Quarter, updateQuarters, prepareQuarters } = createQuarterStream({
    houseKit: createHouseKit({ shapes }),
    materials,
    arriving: { value: 1 },
    fading: material => material,
    PieceBatch: StubBatch,
    camera,
    ground: () => 0,
    reach: { near: 90, far: { reach: 400, most: 400, rise: 0 } },
    handOver: { anyFrameDrawn: () => true, countHanded: () => {}, frameFull: () => false, shareLeft: () => Infinity },
    now: () => millis,
    dissolveMs: 100,
  });
  const q = new Quarter({ hide() {} }, new THREE.Group());
  q.add(houseAt(20, 20, 1), [1]);
  q.add(houseAt(60, 20, 2), [2]);
  camera.position.set(20, 2, 20);
  for (let i = 0; i < 4; i++) updateQuarters();
  const [first, second] = q.list;
  assert.ok(first.fading && second.fading, 'one block is arriving and the next awaits its turn');
  const full = second.held;
  camera.position.set(225, 2, 20);
  await prepareQuarters(camera.position);
  millis = 101;
  updateQuarters();
  assert.equal(first.fading, null);
  assert.ok(second.fading);
  assert.equal(second.held, full, 'the queued block starts with all its pieces');
  millis = 202;
  updateQuarters();
  assert.equal(second.fading, null);
  updateQuarters();
  assert.ok(q.beyond(second), 'the small parts are out of reach');
  assert.equal(second.held, full & ~q.beyond(second), 'only the shell remains after the dissolve');
});

test('a packed material prepares its live passes once and retires after the loading screen', () => {
  let loading = true,
    time = 10;
  const warm = createPackedMaterialWarmer({ loading: () => loading, now: () => time });
  const group = new THREE.Group(),
    material = new THREE.MeshStandardMaterial(),
    layers = new THREE.Layers();
  layers.set(1);
  warm(group, material, { layers, castShadow: false });
  warm(group, material);
  assert.equal(group.children.length, 1);
  const [mesh] = group.children;
  assert.equal(mesh.layers.mask, layers.mask);
  assert.equal(mesh.castShadow, false);
  // laid out as a padded block's colour: four bytes to a vertex, three drawn
  assert.equal(mesh.geometry.getAttribute('color').itemSize, 3);
  assert.equal(mesh.geometry.getAttribute('color').data.stride, 4);
  mesh.onAfterRender();
  time += SHOWN_IN_PLAY_MS + 1;
  loading = false;
  mesh.onAfterRender();
  assert.ok(mesh.visible);
  time += SHOWN_IN_PLAY_MS + 1;
  mesh.onAfterRender();
  assert.equal(mesh.visible, false);
});

test('createPackedMaterialWarmer supports custom layouts and zero-scale instanced stand-ins', () => {
  const warm = createPackedMaterialWarmer({ loading: () => true });
  const group = new THREE.Group();
  const customGeo = new THREE.BufferGeometry();
  customGeo.setAttribute('position', new THREE.Float32BufferAttribute(9, 3));
  customGeo.setAttribute('aLook', new THREE.Float32BufferAttribute(12, 4));
  const material = new THREE.MeshStandardMaterial({ transparent: true });

  warm(group, material, { geometry: customGeo, castShadow: false });
  warm(group, material, { geometry: customGeo.clone(), castShadow: false });
  warm(group, material, { geometry: customGeo, instanced: true });
  warm(group, material, { geometry: customGeo, instanced: true, instanceColor: true });

  assert.equal(group.children.length, 3);
  assert.equal(group.children[0].geometry, customGeo);
  assert.equal(group.children[0].castShadow, false);
  assert.equal(group.children[1].instanceColor, null);
  const inst = group.children[2];
  assert.equal(inst.isInstancedMesh, true);
  assert.equal(inst.count, 1);
  assert.ok(inst.instanceColor);
  assert.equal(inst.instanceMatrix.array[0], 0);
});

test('createBlockWarmer uses the packed speck geometry even when a batch mesh holds an empty geometry', () => {
  const warmQuarter = createBlockWarmer({ loading: () => true });
  const group = new THREE.Group();
  const emptyBatch = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial());
  emptyBatch.castShadow = false;
  warmQuarter({ group, batches: { glass: emptyBatch }, arriving: {}, leaving: {} });
  assert.equal(group.children.length, 1);
  const [standIn] = group.children;
  assert.notEqual(standIn.geometry, emptyBatch.geometry);
  assert.ok(standIn.geometry.getAttribute('normal'));
  assert.equal(standIn.castShadow, false);
});
