// A place looks the same on every visit: once the viewer is at rest, what a settlement's blocks hold (which carry their small
// parts, which a lean or a full shell, which stand as the far houses) depends on where the viewer stands, not on the way it
// came, the number of workers, the order their answers come back in or the frame rate.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHouseKit, createUnitShapes } from '../index.js';
import { createViewerRest } from '../motion/visitor/viewer-rest.js';
import { createQuarterStream } from '../rendering/towns/settlement-quarter.js';
import { createSettlementSwitch } from '../rendering/towns/settlement-switch.js';

const shapes = createUnitShapes();
const houseKit = createHouseKit({ shapes });
const KINDS = houseKit.HOUSE_KEYS;

// A batch that keeps what it is handed and hands it to the card at once.
class Batch extends THREE.Object3D {
  constructor(material) {
    super();
    this.material = material;
    this.next = 0;
  }
  tend() {}
  materialView(material) {
    return new THREE.Mesh(undefined, material);
  }
  upload(geometry) {
    return { id: -1, geometry };
  }
  stepUpload(ticket) {
    ticket.id = this.next++;
    return 1;
  }
  show() {}
  setView() {}
  remove() {}
  needsPack() {
    return false;
  }
  pack() {}
  empty() {}
}

const spec = (x, z, seed) => ({
  x,
  y: 0,
  z,
  w: 8 + (seed % 3),
  d: 8,
  h: 6 + (seed % 4),
  rot: 0,
  form: 'gable',
  style: 'any',
  col: [0.6, 0.5, 0.4],
  rc: [0.4, 0.2, 0.1],
  seed,
  rise: 3,
});

/**
 * Two quarters of blocks every 45 m, one along +x and one along +z, streamed under a far reach whose budget holds only some of
 * their shells; the viewer follows `path` (a place for each frame, then stands at its last), with `ms` between frames and a pool
 * of `workers` answering `order` ('first' or 'last' asked first) each frame. Returns what each block holds once at rest, and its bytes: a shell kept full
 * and only called lean weighs more than one built lean.
 */
async function visit({ path, ms = 16, workers = 16, order = 'first', rest, budget = 1.5e6 }) {
  const camera = new THREE.PerspectiveCamera(),
    asked = [];
  let millis = 0;
  const pool = {
    pooled: () => true,
    ready() {},
    run: (job, { specs, build }) => new Promise(resolve => asked.push(() => resolve(houseKit.housesFromSpecs(specs, [], build)))),
  };
  const { Quarter, updateQuarters, quarters } = createQuarterStream({
    houseKit,
    materials: Object.fromEntries(KINDS.map(kind => [kind, new THREE.MeshStandardMaterial()])),
    arriving: { value: 1 },
    fading: material => material,
    PieceBatch: Batch,
    camera,
    ground: () => 0,
    reach: { near: 80, far: { reach: 400, rise: 0, most: 400, bytes: budget } },
    handOver: { anyFrameDrawn: () => true, countHanded: () => {}, frameFull: () => false, shareLeft: () => Infinity },
    pool,
    rest,
    dissolveMs: 0,
    now: () => millis,
  });
  const along = new Quarter({ hide: () => {} }, new THREE.Group(), { lean: true }),
    across = new Quarter({ hide: () => {} }, new THREE.Group(), { lean: true });
  for (let i = 0; i < 9; i++) {
    along.add(spec(i * 45 + 5, 5, i + 1), [i]);
    across.add(spec(-30, i * 45 + 25, i + 21), [i + 20]);
  }
  for (let frame = 0; frame < path.length + 600; frame++, millis += ms) {
    const [x, z] = path[Math.min(frame, path.length - 1)];
    camera.position.set(x, 2, z);
    updateQuarters();
    for (let k = 0; k < workers && asked.length; k++) (order === 'first' ? asked.shift() : asked.pop())();
    await new Promise(resolve => setImmediate(resolve));
  }
  return quarters.map(q => q.list.map(c => `${c.x},${c.z}:${c.held}${c.held && c.lean ? ' lean' : ''} ${c.bytes} bytes`).join(' '));
}

// The viewer's way from (x0, z0) to (x1, z1) over `frames` frames.
const walk = (x0, z0, x1, z1, frames) =>
  Array.from({ length: frames + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / frames, z0 + ((z1 - z0) * i) / frames]);

const HERE = [90, 60];
const WAYS = {
  'set down there, sixteen workers': { path: [HERE] },
  'set down there, two workers answering the last asked first, at 15 frames a second': { path: [HERE], workers: 2, order: 'last', ms: 66 },
  'walked in along the row from beyond the far blocks': { path: walk(400, 25, ...HERE, 300), ms: 50 },
  'flown in from the far side over the other quarter, one worker': { path: walk(-250, 420, ...HERE, 200), workers: 1, ms: 33 },
  'arrived, left past the reach and came back': {
    path: [...walk(...HERE, 90, 330, 150), ...walk(90, 330, ...HERE, 150)],
    workers: 4,
    ms: 50,
  },
};

test('at rest, what the blocks hold is the same whatever way the viewer came and however the blocks were built', async () => {
  const held = {};
  for (const [way, o] of Object.entries(WAYS)) held[way] = await visit(o);
  const [first, ...others] = Object.keys(held);
  const kinds = held[first].flatMap(q => [...q.matchAll(/:(\d+)/g)].map(m => +m[1]));
  assert.ok(
    kinds.some(k => k === (1 << KINDS.length) - 1),
    'blocks near the viewer hold every kind',
  );
  assert.ok(
    kinds.some(k => k === 0),
    'the budget leaves some blocks within the far reach to the far houses',
  );
  for (const way of others) assert.deepEqual(held[way], held[first], `${way} holds what ${first} does`);
});

test('kept margins make what the blocks hold follow the way the viewer came, which rest takes away', async () => {
  const held = new Set();
  for (const o of Object.values(WAYS)) held.add(JSON.stringify(await visit({ ...o, rest: { ms: Infinity } })));
  assert.ok(held.size > 1, 'never at rest, the margins kept and the budget latch keep what the way left');
});

test('a viewer is at rest once it stays within its reach of one place for its time, and a slow creep is not rest', () => {
  const atRest = createViewerRest({ ms: 1000, reach: 0.25 });
  assert.equal(atRest(0, 0, 0, 0), false);
  assert.equal(atRest(0.1, 0, 0.1, 600), false);
  assert.equal(atRest(0.1, 0.05, 0, 1000), true);
  assert.equal(atRest(5, 0, 0, 1100), false, 'moving off starts the time again');
  const creep = createViewerRest({ ms: 1000, reach: 0.25 });
  let rested = false;
  for (let t = 0; t <= 5000; t += 16) rested ||= creep((t / 1000) * 0.3, 0, 0, t); // 0.3 m/s
  assert.equal(rested, false);
});

test('a settlement at rest within its switch margin shows the version its range gives, whatever way the viewer came', () => {
  const camera = new THREE.PerspectiveCamera();
  let millis = 0;
  const towns = [true, false].map(startFar => {
    const town = { isFar: startFar, setFar: far => (town.isFar = far) };
    return { x: 0, z: 0, range: 500, town, near: [] };
  });
  const sw = createSettlementSwitch({ camera, ground: () => 0, settlements: towns, now: () => millis });
  camera.position.set(520, 2, 0); // within the margin beyond the range: each keeps the version it had while the viewer moves
  sw.update();
  assert.deepEqual(
    towns.map(s => s.town.isFar),
    [true, false],
  );
  for (; millis <= 2000; millis += 100) sw.update();
  assert.deepEqual(
    towns.map(s => s.town.isFar),
    [true, true],
    'at rest beyond the range both stand far',
  );
});
