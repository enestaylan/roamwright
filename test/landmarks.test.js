import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { buildHouse } from '../geometry/towns/city-building.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { LEVEL } from '../geometry/towns/city-window.js';
import { bridgeLine, bridgeSolids, buildSuspensionBridge } from '../geometry/towns/landmark-bridge.js';
import { buildDomedHall } from '../geometry/towns/landmark-hall.js';
import { buildSteppedTower } from '../geometry/towns/landmark-tower.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { cityGlassUniforms } from '../rendering/towns/city-glass.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import { RENDER_LAYERS } from '../rendering/gpu/context.js';
import { CITY_REACH, createCityQuarterView } from '../rendering/towns/city-quarter-view.js';

const MAKERS = [
  { make: buildDomedHall, size: [47, 47], height: 36 },
  { make: buildSteppedTower, size: [30, 30], height: 100 },
  { make: buildSuspensionBridge, size: [180, 7], height: 17 },
];

test('every maker keeps to its size, is the plainer the farther it is, and is the same each time', () => {
  for (const { make, size, height } of MAKERS) {
    const spec = { x: 100, y: 2, z: -40, yaw: 0, size, height },
      forms = Object.values(LEVEL).map(level => make(spec, { level }));
    assert.deepEqual(make(spec, { level: LEVEL.near }), forms[LEVEL.near]);
    assert.ok(
      forms[LEVEL.near].walls.faces >= forms[LEVEL.middle].walls.faces && forms[LEVEL.middle].walls.faces >= forms[LEVEL.far].walls.faces,
    );
    for (const { walls, glass } of forms)
      for (const { position, normal } of [walls, glass]) {
        assert.ok(position.every(Number.isFinite) && normal.length === (position.length / 3) * 4);
        for (let i = 0; i < position.length; i += 3) {
          assert.ok(Math.abs(position[i] - 100) <= size[0] / 2 + 3, `${make.name}: ${position[i]}`);
          assert.ok(Math.abs(position[i + 2] + 40) <= size[1] / 2 + 3, `${make.name}: ${position[i + 2]}`);
          assert.ok(position[i + 1] < 2 + height * 1.6);
        }
      }
  }
});

test("the stones round the heads of a hall's windows look out of its wall", () => {
  const { walls } = buildDomedHall({ x: 0, y: 0, z: 0, yaw: 0, size: [47, 47], height: 36 }, { level: LEVEL.near }),
    half = 47 * 0.37;
  let stones = 0;
  // the first side looks along -z or +z; what lies 8 cm before a wall is the ring, and its corners turn as its normal points
  for (let i = 0; i < walls.position.length; i += 12) {
    const corner = k => new THREE.Vector3().fromArray(walls.position, i + k * 3),
      [a, b, c] = [0, 1, 2].map(corner);
    if (![a, b, c].every(({ z }) => Math.abs(Math.abs(z) - half - 0.08) < 1e-3)) continue;
    const out = b.sub(a).cross(c.sub(a)).z * Math.sign(a.z);
    assert.ok(out > 0, `a stone at ${a.toArray()} looks into the wall`);
    stones++;
  }
  assert.ok(stones >= 24);
});

test('a hall keeps its piers and the round heads of its windows at every distance', () => {
  for (const level of Object.values(LEVEL)) {
    const { walls } = buildDomedHall({ x: 0, y: 0, z: 0, yaw: 0, size: [47, 47], height: 36 }, { level }),
      half = 47 * 0.37;
    let piers = 0,
      heads = 0;
    for (let i = 0; i < walls.position.length; i += 12) {
      const corners = [0, 3, 6, 9].map(k => [...walls.position.subarray(i + k, i + k + 3)]),
        [out] = corners.map(([, , z]) => Math.abs(z) - half),
        flat = corners.every(([, , z]) => Math.abs(Math.abs(z) - half - out) < 1e-3),
        across = Math.max(...corners.map(([x]) => x)) - Math.min(...corners.map(([x]) => x));
      if (flat && Math.abs(out - 0.22) < 1e-3 && Math.abs(across - 0.7) < 1e-3) piers++;
      if (flat && out > 0.07 && out < 0.15) heads++;
    }
    assert.ok(piers >= 8, `${piers} piers at level ${level}`);
    assert.ok(heads >= 24, `${heads} stones of round heads at level ${level}`);
  }
});

test('a landmark takes the block nearest to where it is wanted, and the rest of the town stays as it is', () => {
  const plain = planQuarter({ seed: 7 }),
    { plan, houses, landmarks } = planQuarter({ seed: 7, landmarks: [{ ...MAKERS[0], near: [-140, -32] }] }),
    [hall] = landmarks,
    block = plan.blocks.findIndex(({ outline, outer }) => !outer && insidePolygon(outline, hall.x, hall.z));
  assert.ok(Math.hypot(hall.x + 140, hall.z + 32) < 30);
  assert.ok(hall.footprint.every(([x, z]) => insidePolygon(plan.blocks[block].outline, x, z)));
  assert.ok(houses.length && houses.every(house => house.block !== block));
  assert.deepEqual(
    houses.map(({ seed }) => seed),
    plain.houses.filter(house => house.block !== block).map(({ seed }) => seed),
  );
  assert.throws(() => planQuarter({ seed: 7, landmarks: [{ ...MAKERS[0], size: [400, 400], near: [0, 0] }] }), RangeError);
});

test('the cables hang from the towers and never touch the deck, which can be walked from end to end', () => {
  const line = bridgeLine({ length: 180, rise: 4.5, tower: 17, towerAt: 0.23 });
  for (let u = 6; u <= 174; u += 1) assert.ok(line.cableAt(u) > line.deckAt(u) + 0.4, `at ${u} m`);
  assert.ok(line.towers.every(u => line.cableAt(u) - line.deckAt(u) > 16.9));
  const lengths = bridgeSolids({ x: 0, y: 0.1, z: 0, yaw: 0, size: [180, 7] });
  lengths.forEach(({ y1 }, i) => assert.ok(!i || Math.abs(y1 - lengths[i - 1].y1) < 0.3));
});

// Stands in for a batch of `createPieceBatch`: keeps which of its pieces are shown, and in which view.
class Batch extends THREE.Object3D {
  pieces = new Map();
  count = 0;
  isFull = false;
  reserve() {}
  expect() {}
  tend() {
    this.isFull = false; // a frame later there is more room
    return 0;
  }
  prepareRoom() {
    return !this.isFull;
  }
  add({ attributes }) {
    assert.ok(!this.isFull, 'nothing is added where there is no room');
    this.pieces.set(++this.count, { corners: attributes.position.count, shown: true, view: null });
    return this.count;
  }
  upload(geometry) {
    return { geometry, left: geometry.attributes.position.count * 80, id: -1 }; // bytes
  }
  stepUpload(ticket, bytes) {
    const sent = Math.min(ticket.left, bytes);
    this.most = Math.max(this.most ?? 0, sent);
    ticket.left -= sent;
    if (!ticket.left && ticket.id < 0) ticket.id = this.add(ticket.geometry);
    return sent;
  }
  show(id, shown) {
    this.pieces.get(id).shown = shown;
  }
  setView(id, view = null) {
    assert.ok(!view || view.batch === this, 'a view belongs to one batch');
    this.pieces.get(id).view = view;
  }
  remove(id) {
    this.pieces.delete(id);
  }
  materialView = material => ({ material, layers: new THREE.Layers(), batch: this });
  free() {}
}

test('whoever comes nearer sees one form of a house give way to the next, and never two whole ones or none', () => {
  const quarter = planQuarter({ seed: 7 }),
    house = quarter.houses.find(({ x, z }) => Math.abs(x) < 60 && z < -60),
    group = new THREE.Group(),
    uniforms = cityUniforms(),
    view = createCityQuarterView({
      Batch,
      group,
      quarter: { ...quarter, houses: [house], pieces: [], landmarks: [] },
      uniforms,
      glassUniforms: cityGlassUniforms(uniforms, null),
      now: () => seconds,
    }),
    walls = group.children.filter(({ castShadow }) => castShadow).slice(0, -1), // the last of them holds panes
    told = [];
  let seconds = 0,
    cameIn = 0;
  // someone comes nearer, a step in a tenth of a second, and stops for a second at the end of it
  const steps = [...Array.from({ length: 180 }, (_, i) => 320 - i * 1.7), ...Array.from({ length: 10 }, () => 14)];
  for (const away of steps) {
    seconds += 0.1;
    view.update({ x: house.x, y: 1.7, z: house.z + away }, 1);
    const all = walls.flatMap(({ pieces }) => [...pieces.values()].filter(({ shown }) => shown)),
      forms = all.filter(({ view: seen }) => !seen?.layers.isEnabled(RENDER_LAYERS.mirrorOnly)),
      reflected = all.filter(({ view: seen }) => !seen?.layers.isEnabled(RENDER_LAYERS.unmirrored));
    assert.ok(reflected.length === forms.length, 'a mirror shows as many forms as the eye sees');
    if (forms.length === 1) assert.ok(!forms[0].view || forms[0].view.layers.isEnabled(RENDER_LAYERS.unmirrored), `${away} m`);
    else {
      assert.equal(forms.length, 2, `${away} m`);
      assert.ok(forms[0].view && forms[1].view && forms[0].view !== forms[1].view, `${away} m`);
    }
    const story = forms
      .map(({ corners }) => corners)
      .sort((a, b) => a - b)
      .join();
    if (story === told.at(-1)) continue;
    told.push(story);
    if (told.length === 4) cameIn = away;
  }
  // far, far giving way to middle, middle, middle giving way to near, near
  assert.equal(told.length, 5, told.join(' | '));
  assert.ok(view.update({ x: house.x, y: 1.7, z: house.z + 14 }, 1), 'nothing changes while the eye stands still');
  // whoever goes back to where the form in full came in, and a step to and fro there, still sees it, alone
  for (let step = 0; step < 12; step++) {
    seconds += 1;
    view.update({ x: house.x, y: 1.7, z: house.z + cameIn + (step % 2 ? 1 : -1) }, 1);
    const shown = walls.flatMap(({ pieces }) => [...pieces.values()].filter(({ shown }) => shown));
    assert.equal(Math.max(...shown.map(({ corners }) => corners)), Math.max(...told.at(-1).split(',').map(Number)));
    assert.equal(shown.filter(({ view: seen }) => !seen?.layers.isEnabled(RENDER_LAYERS.mirrorOnly)).length, 1);
  }
  assert.ok(CITY_REACH.near < CITY_REACH.middle);
  view.dispose();
});

test('a house is put in when its batch has room for it, and not before', async () => {
  const quarter = planQuarter({ seed: 7 }),
    house = quarter.houses.find(({ x, z }) => Math.abs(x) < 60 && z < -60),
    group = new THREE.Group(),
    uniforms = cityUniforms(),
    view = createCityQuarterView({
      ...{ Batch, group, uniforms, glassUniforms: cityGlassUniforms(uniforms, null) },
      quarter: { ...quarter, houses: [house], pieces: [], landmarks: [] },
      makeHouse: async (spec, level) => buildHouse(spec, { level }),
    }),
    walls = group.children.filter(({ castShadow }) => castShadow).slice(0, -1), // the last of them holds panes
    held = () => walls.reduce((sum, { pieces }) => sum + pieces.size, 0),
    eye = { x: house.x, y: 1.7, z: house.z + 30 },
    before = held();
  view.update(eye, 1);
  await null;
  for (const batch of walls) {
    batch.isFull = true;
    batch.tend = () => 0; // the card is still making it
  }
  assert.equal(view.update(eye, 1), false);
  assert.equal(held(), before);
  for (const batch of walls) batch.isFull = false;
  view.update(eye, 1);
  assert.equal(held(), before + 1);
  view.dispose();
});

test('a tower goes to the card a share a frame once the world stands, and its batch knows what is still to come', async () => {
  const quarter = planQuarter({ seed: 7 }),
    near = quarter.houses.find(({ x, z }) => Math.abs(x) < 60 && z < -60),
    far = { ...near, x: near.x + 900, footprint: near.footprint.map(([x, z]) => [x + 900, z]) },
    group = new THREE.Group(),
    uniforms = cityUniforms(),
    parts = buildHouse(far, { level: 0 }),
    many = Math.ceil((5 << 20) / (parts.walls.faces * 320)), // so often the house's faces make five million bytes
    tower = () => {
      const walls = { ...parts.walls, faces: parts.walls.faces * many };
      for (const name of ['position', 'normal', 'paint', 'along', 'kind']) {
        walls[name] = new parts.walls[name].constructor(parts.walls[name].length * many);
        for (let i = 0; i < many; i++) walls[name].set(parts.walls[name], i * parts.walls[name].length);
      }
      return { ...parts, walls };
    },
    view = createCityQuarterView({
      ...{ Batch, group, uniforms, glassUniforms: cityGlassUniforms(uniforms, null) },
      quarter: { ...quarter, houses: [near, far], pieces: [], landmarks: [] },
      makeHouse: async (spec, level) => (spec === far ? tower() : buildHouse(spec, { level })),
    }),
    [, , , houses] = group.children,
    at = ({ x, z }) => ({ x, y: 1.7, z: z + 30 }),
    settle = async eye => {
      let frames = 0;
      while (!view.update(eye, 1) && frames++ < 400) await null;
      return frames;
    };
  await settle(at(near));
  view.update(at(near), 1);
  assert.equal(houses.toCome, 0, 'all that is due stands');
  for (let i = 0; i < 2; i++) view.update(at(far), 1);
  assert.ok(houses.toCome > 0, 'what the next house takes is foreseen');
  houses.most = 0;
  await settle(at(far));
  assert.ok(houses.most > 0 && houses.most <= 2 << 20, `${houses.most} bytes at once`);
  view.dispose();
});

test('the houses before the camera are made first, and are told of by themselves', () => {
  const quarter = planQuarter({ seed: 7 }),
    uniforms = cityUniforms(),
    camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 3000),
    view = createCityQuarterView({
      ...{ Batch, camera, now: () => seconds, group: new THREE.Group(), uniforms, glassUniforms: cityGlassUniforms(uniforms, null) },
      quarter: { ...quarter, houses: quarter.houses.slice(0, 60), pieces: [], landmarks: [] },
      makeHouse: (spec, level) => (made++, buildHouse(spec, { level })),
    });
  const [first] = quarter.houses;
  camera.position.set(first.x, 1.7, first.z + 40);
  let hasAllInSight = false,
    made = 0,
    seconds = 0;
  for (let frame = 1; frame < 900; frame++) {
    seconds += 0.1;
    const isWhole = view.update(camera.position, 0),
      { all, inSight } = view.raised();
    if (inSight === 1 && all < 1 && !hasAllInSight) {
      hasAllInSight = true;
      assert.equal(frame, made, 'one was made a frame, and none was waited for while it dissolved');
    }
    if (isWhole) break;
  }
  assert.ok(hasAllInSight, 'what is in sight stands before the rest does');
  assert.deepEqual(view.raised(), { all: 1, inSight: 1 });
  view.dispose();
});
