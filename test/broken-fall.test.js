import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { cutMesh } from '../geometry/meshes/cut-mesh.js';
import { mulberry32 } from '../math/numbers/random.js';
import { BrokenFall } from '../motion/physics/broken-fall.js';
import { fallSeconds } from '../motion/physics/free-fall.js';
import { createTopple } from '../motion/physics/topple.js';
import { GB } from '../geometry/builder/builder.js';
import { attributeStore, keepArrays } from '../geometry/meshes/geometry-view.js';
import { createDustyBreaking } from '../rendering/props/breaking-dust.js';
import { createBreakingThing } from '../rendering/props/breaking-thing.js';
import { createLoosePieces } from '../rendering/props/loose-pieces.js';

const FRAME = 1 / 60;

test('a thing goes over in the time its height gives it, its top at the speed a rod about its foot has', () => {
  for (const height of [2, 8, 32]) {
    const { strikes, speed, seconds, at } = createTopple({ height, from: 0.02 });
    assert.ok(Math.abs(speed - Math.sqrt(3 * 9.81 * height)) < 0.03 * speed, `${height} m: ${speed} m/s`);
    assert.ok(Math.abs(at(strikes) - Math.PI / 2) < 0.03 && seconds > strikes);
    assert.ok(at(0.5 * strikes) < 0.35, 'most of the time it hardly leans');
  }
  const [low, high] = [4, 16].map(height => createTopple({ height }).strikes);
  assert.ok(Math.abs(high / low - 2) < 0.02, 'four times as high, twice as long');
});

test('a loose piece falls as free as any, strikes once and comes to lie on a side', () => {
  const blows = [],
    fall = new BrokenFall(1, { struck: (_, speed) => blows.push(speed) });
  fall.begin({ x: 0, z: 0, reach: 5, ground: () => 0 });
  fall.add({ at: [0, 5.4, 0], half: [0.5, 0.4, 0.45], turn: [0.3, 0.1, 0.2, 0.93] });
  let t = 0;
  while (fall.step(FRAME) && t < 9) t += FRAME;
  assert.ok(Math.abs(fall.touched[0] - fallSeconds(5, Infinity)) < 0.06, `${fall.touched[0]} s`);
  assert.ok(blows[0] > 8.5 && blows[0] < 10.5, `${blows}`);
  assert.ok(t < 4, `still after ${t} s`);
  assert.ok(Math.min(...[0.5, 0.4, 0.45].map(half => Math.abs(fall.at[1] - half))) < 0.05, `on a face, its middle ${fall.at[1]} m up`);
});

// Many stones let go over one place.
function heaped(seed, count = 90) {
  const random = mulberry32(seed),
    fall = new BrokenFall(count);
  fall.begin({ x: 0, z: 0, reach: 9, ground: x => 0.1 * x });
  for (let i = 0; i < count; i++) {
    const size = 0.2 + 0.4 * random();
    fall.add({
      at: [2 * random() - 1, 2 + 6 * random(), 2 * random() - 1],
      half: [size, 0.64 * size, 0.76 * size],
      spin: [random(), 2, 0],
    });
  }
  let t = 0;
  while (fall.step(FRAME) && t < 12) t += FRAME;
  return { fall, t };
}

test('what lies bears what comes after it: stones heap, none under the ground, none in the air, and all come to rest', () => {
  const { fall, t } = heaped(5);
  assert.ok(t < 9, `all lie after ${t} s`);
  let highest = 0;
  for (let i = 0; i < fall.count; i++) {
    const over = fall.at[3 * i + 1] - 0.1 * fall.at[3 * i];
    assert.ok(over > 0.4 * 0.64 * 0.2, `stone ${i}: ${over} m`);
    highest = Math.max(highest, over);
    // none is under or over the heap it lies in by more than its own size
    assert.ok(over < 3.2);
  }
  assert.ok(highest > 0.9, `they lie on one another, up to ${highest} m`);
  assert.deepEqual([...heaped(5).fall.at], [...fall.at], 'and the same way each time');
});

const box = (wide, high) => new THREE.BoxGeometry(wide, high, wide).toNonIndexed().translate(0, high / 2, 0);

test('a mesh cut across keeps all its skin, corner by corner', () => {
  const geometry = box(2, 9),
    corners = Object.fromEntries(
      ['position', 'normal', 'uv'].map(name => [
        name,
        { array: geometry.attributes[name].array, size: geometry.attributes[name].itemSize },
      ]),
    ),
    area = ({ array }) => {
      let sum = 0;
      for (let i = 0; i < array.length; i += 9) {
        const [a, b, c] = [0, 3, 6].map(k => new THREE.Vector3().fromArray(array, i + k));
        sum += b.sub(a).cross(c.sub(a)).length() / 2;
      }
      return sum;
    },
    pieces = cutMesh(corners, [
      [0, 1, 0, 3],
      [0.1, 0.99, 0, 6],
    ]);
  assert.equal(pieces.length, 3);
  const whole = pieces.reduce((sum, piece) => sum + area(piece.corners.position), 0);
  assert.ok(Math.abs(whole - area(corners.position)) < 1e-3, `${whole} of ${area(corners.position)}`);
  for (const { corners: own } of pieces) assert.equal(own.uv.array.length / 2, own.position.array.length / 3);
  assert.ok(Math.abs(pieces[0].high[1] - 3) < 1e-6 && Math.abs(pieces[0].ends[1].high[0] - 1) < 1e-6 && pieces[0].ends[0] === null);
});

test('a tower leans, breaks across, goes to stones as it strikes, and lies; and stands again when it is told to', () => {
  const material = new THREE.MeshStandardMaterial(),
    parent = new THREE.Group(),
    tower = new THREE.Mesh(box(3, 12), material),
    blows = [],
    thing = createBreakingThing({ meshes: [tower], parent, ground: () => 0, material, struck: blow => blows.push({ ...blow, t }) });
  let t = 0;
  parent.add(tower);
  const seen = [];
  assert.equal(thing.step(FRAME), false);
  thing.go({ way: [0, 1], from: 0.05 });
  assert.equal(tower.visible, false);
  while (thing.step(FRAME) && t < 14) {
    t += FRAME;
    if (seen.at(-1) !== thing.phase()) seen.push(thing.phase());
  }
  assert.deepEqual(seen, ['leans', 'falls']);
  assert.equal(thing.phase(), 'lies');
  const pieces = blows.filter(blow => blow.whole);
  assert.ok(pieces[0].t > 1.5 && pieces[0].t < 4.5, `the first piece strikes after ${pieces[0].t} s`);
  assert.ok(
    pieces.every(blow => blow.z > 0),
    'toward where it leant',
  );
  const shown = parent.children[1].children,
    stones = shown.filter(mesh => mesh.isInstancedMesh),
    matrix = new THREE.Matrix4(),
    at = new THREE.Vector3();
  assert.ok(stones.reduce((sum, mesh) => sum + mesh.count, 0) > 80);
  let farthest = 0;
  for (const mesh of stones)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      at.setFromMatrixPosition(matrix);
      assert.ok(at.y > 0 && at.y < 5, `${at.y} m up`);
      farthest = Math.max(farthest, at.z);
    }
  assert.ok(farthest > 5 && farthest < 26, `${farthest} m from its foot`);
  thing.reset();
  assert.ok(tower.visible && !parent.children[1].visible);
  thing.settle({ way: [0, 1] });
  assert.equal(thing.phase(), 'lies');
  thing.dispose();
  assert.equal(parent.children.length, 1);
});

test('what is under the lowest break can stay standing', () => {
  const material = new THREE.MeshStandardMaterial(),
    parent = new THREE.Group(),
    column = new THREE.Mesh(box(1, 8), material),
    thing = createBreakingThing({
      meshes: [column],
      parent,
      ground: () => 0,
      material,
      weak: [0.25, 0.6],
      stays: true,
      look: { made: 'broken' },
    });
  parent.add(column);
  thing.settle({ way: [1, 0] });
  const [stump] = parent.children[1].children;
  assert.ok(stump.visible && Math.abs(stump.position.y - 1) < 0.15 && stump.quaternion.w === 1);
});

test('a roof comes down in its own beams, each when its turn comes, and goes back up', () => {
  const beams = Array.from({ length: 5 }, (_, i) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 3).translate(0, 5, 0));
      beam.position.x = 0.6 * i;
      return beam;
    }),
    blows = [],
    roof = createLoosePieces({ meshes: beams, ground: () => 0, struck: blow => blows.push(blow) });
  roof.go(i => ({ after: 0.1 * i, spin: [0.6, 0, 0] }));
  roof.step(FRAME);
  assert.ok(beams[0].position.y < 0 && beams[4].position.y === 0, 'the last still holds');
  let t = 0;
  while (roof.step(FRAME) && t < 9) t += FRAME;
  assert.equal(new Set(blows.map(({ part }) => part)).size, 5);
  assert.ok(blows[0].speed > 7 && t < 6, `${blows[0].speed} m/s, still after ${t} s`);
  const box = new THREE.Box3();
  for (const beam of beams) {
    beam.updateMatrixWorld(true);
    box.setFromObject(beam, true);
    assert.ok(box.min.y > -0.05 && box.min.y < 0.7 && box.max.y < 1.2, `from ${box.min.y} to ${box.max.y} m`);
  }
  roof.reset();
  assert.ok(beams.every((beam, i) => beam.position.y === 0 && beam.position.x === 0.6 * i));
});

test('what is to be broken keeps its corners after its first draw, and anything else lets them go', () => {
  const box = () => {
      const builder = new GB();
      builder.box(0, 0, 0, 1, 3, 1, new THREE.Color(0x888888));
      return builder.mesh(new THREE.MeshBasicMaterial());
    },
    drawn = mesh => {
      for (const attribute of Object.values(mesh.geometry.attributes)) {
        const { store } = attributeStore(attribute);
        store.onUploadCallback?.call(store); // as three does on its first draw
      }
      return mesh;
    },
    parent = new THREE.Group();
  assert.equal(attributeStore(drawn(box()).geometry.attributes.position).array, null);
  const kept = drawn(keepArrays(box()));
  parent.add(kept);
  const thing = createBreakingThing({ meshes: [kept], parent, ground: () => 0, material: kept.material });
  thing.settle();
  assert.ok(!kept.visible && parent.children[1].children[0].geometry.attributes.position.count > 12);
});

test('a thing is cut where it stands in the world, whatever holds it and however its corners are kept', () => {
  const corners = new THREE.BoxGeometry(1, 2, 1).toNonIndexed(),
    bytes = Int16Array.from(corners.attributes.position.array, v => Math.round(v * 32767)),
    held = new THREE.Group(),
    parent = new THREE.Group();
  corners.setAttribute('position', new THREE.BufferAttribute(bytes, 3, true));
  const statue = new THREE.Mesh(corners, new THREE.MeshBasicMaterial());
  statue.scale.setScalar(6);
  held.position.set(20, 6, -9);
  held.rotation.y = 1;
  parent.position.set(-100, 0, 40);
  parent.add(held.add(statue));
  createBreakingThing({ meshes: [statue], stands: [held], parent, ground: () => 0, material: statue.material }).go();
  const box = new THREE.Box3().setFromObject(parent.children[1], true),
    middle = box.getCenter(new THREE.Vector3());
  assert.ok(!held.visible && middle.distanceTo(new THREE.Vector3(-80, 6, 31)) < 0.6, `at ${middle.toArray()}`);
  assert.ok(box.max.y - box.min.y > 11, `${box.max.y - box.min.y} m high`);
});

test('the rough stone in a break stays within the skin, and out of sight while the thing is whole', () => {
  const parent = new THREE.Group(),
    round = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 12, 24), new THREE.MeshBasicMaterial());
  parent.add(round);
  const thing = createBreakingThing({ meshes: [round], parent, ground: () => -6, material: round.material });
  thing.go({ from: 0, push: 0.3 });
  const pieces = parent.children[1].children.filter(node => !node.isInstancedMesh),
    rough = pieces.flatMap(({ children }) => children),
    corner = new THREE.Vector3();
  assert.ok(rough.length === 4 && rough.every(node => !node.visible));
  for (const node of rough) {
    const { position } = node.geometry.attributes;
    let out = 0;
    node.updateMatrix();
    for (let i = 0; i < position.count; i++) {
      corner.fromBufferAttribute(position, i).applyMatrix4(node.matrix).add(node.parent.position);
      out = Math.max(out, Math.hypot(corner.x, corner.z));
    }
    assert.ok(out > 1.3 && out < 2.1, `${out} m from the axis of a shaft of 2 m`);
  }
  for (let t = 0; t < 4 && thing.phase() === 'leans'; t += FRAME) thing.step(FRAME);
  assert.ok(rough.every(node => node.visible));
});

test('each blow raises dust and is heard on land, and throws up spray at the height of the water', () => {
  const bursts = [],
    sounds = [],
    breaking = createDustyBreaking({ burst: (...burst) => bursts.push(burst), sound: (x, y, z, blow) => sounds.push(blow) }),
    fallen = (options, at = 0) => {
      const parent = new THREE.Group(),
        shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 12, 12), new THREE.MeshBasicMaterial());
      parent.position.y = at;
      parent.add(shaft);
      const thing = breaking({ meshes: [shaft], parent, ground: () => -6, material: shaft.material, ...options });
      bursts.length = sounds.length = 0;
      thing.go();
      for (let t = 0; t < 14 && thing.step(FRAME); t += FRAME);
    };
  fallen({ dust: 'ash' }, 40);
  assert.ok(bursts.length > 3 && bursts.every(([kind, , y]) => kind === 'ash' && y > 33 && y < 47), JSON.stringify(bursts[0]));
  assert.ok(sounds.length > 0 && sounds.every(({ wet, hard }) => !wet && hard > 0 && hard <= 1));
  fallen({ water: 1 });
  assert.ok(bursts.some(([kind, , y]) => kind === 'spray' && y === 1) && sounds.some(({ wet }) => wet));
});
