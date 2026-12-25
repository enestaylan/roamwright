import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mulberry32 } from '../math/numbers/random.js';
import { createEyeOrigin } from '../rendering/batches/eye-origin.js';
import { createBirdFlock } from '../rendering/animals/bird-flock.js';
import { createCarpetSwarm } from '../rendering/animals/flier-carpet.js';
import { createRiddenFlierCompany } from '../rendering/animals/flier-company.js';
import { createSwarm, bindFlierShape } from '../rendering/animals/flier-swarm.js';
import { createFlock } from '../rendering/animals/flocks.js';
import { createMovingCrowd } from '../rendering/animals/moving-crowd.js';
import { wingedLook } from './winged-shape.js';

const FAR = [38_000, 120, -21_000], // metres from the world's origin, where a 32-bit number steps by two to four millimetres
  BY_THE_EYE = 200; // metres: within them it steps by a hundredth of a millimetre

const triangle = () => ({
  position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]),
  normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]),
  color: new Float32Array(9).fill(1),
  aW: new Float32Array([0, 1, 0]),
});
const time = { value: 0 },
  ground = () => FAR[1];

/** Every crowd of small or flying bodies: made with a camera, and put down once about the far place, from the time t. */
const CROWDS = {
  'birds of a kind': camera => {
    const flock = createBirdFlock({ count: 5, kind: 'gull', lens: camera, random: mulberry32(1) });
    return { root: flock.mesh, step: t => flock.update(...FAR, 12, 3, t, 8) };
  },
  'winged things': camera => {
    const flock = createFlock({ count: 5, size: 0.4, look: wingedLook(), time, lens: camera, random: mulberry32(1) });
    return { root: flock.mesh, step: t => flock.update(...FAR, 12, 3, t, 8) };
  },
  hoppers: camera => {
    const anchors = [...FAR, FAR[0] + 4, FAR[1] + 1, FAR[2] + 3],
      swarm = createSwarm({ shape: bindFlierShape(triangle()), time, camera, count: 5, manner: 'hop', anchors, random: mulberry32(1) });
    return { root: swarm.mesh, step: swarm.update };
  },
  crawlers: camera => {
    const swarm = createSwarm({ manner: 'crawl', count: 5, camera, geometry: new THREE.BufferGeometry() });
    return { root: swarm.mesh, step: t => swarm.update(t, FAR[0], FAR[2], 4, ground) };
  },
  'running crawlers': camera => {
    const run = { levels: [[new THREE.BufferGeometry(), new THREE.BufferGeometry()]], stride: 0.4 },
      swarm = createSwarm({ manner: 'crawl', count: 5, camera, run, material: new THREE.MeshBasicMaterial() });
    return { root: swarm.mesh, step: t => swarm.update(t, FAR[0], FAR[2], 4, ground) };
  },
  carpet: camera => {
    const swarm = createCarpetSwarm({ count: 9, camera, geometry: new THREE.BufferGeometry(), material: new THREE.MeshBasicMaterial() });
    return { root: swarm.mesh, step: t => swarm.flow(t, FAR[0], FAR[2], 0.4, ground) };
  },
  'ridden fliers': camera => {
    const company = createRiddenFlierCompany({
      count: 2,
      bodies: [triangle(), triangle()],
      material: () => new THREE.MeshBasicMaterial(),
      time,
      tailRoot: -1,
      lens: () => 1,
    });
    return {
      root: company.group,
      step(t) {
        for (let i = 0; i < 2; i++)
          company.place(i, { x: FAR[0] + i * 5 + t * 0.37, y: FAR[1], z: FAR[2] + t * 0.13, ry: 0, rx: 0, rz: 0 }, 1);
        company.draw(camera);
      },
    };
  },
  'small animals': camera => {
    const crowd = createMovingCrowd({ bodies: { near: triangle() }, material: new THREE.MeshBasicMaterial(), count: 3 });
    return {
      root: crowd.group,
      step(t) {
        crowd.begin(camera.position);
        crowd.place(FAR[0] + t * 0.37, FAR[1], FAR[2] + t * 0.13, 0, 1, []);
        crowd.end();
      },
    };
  },
};

/** Where every body drawn stands: in the world as the scene counts it (64 bits), and as its matrix holds it, from its mesh. */
function placesOf(root) {
  const places = [];
  root.updateWorldMatrix(true, true);
  root.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    const at = mesh.instanceMatrix.array;
    mesh.geometry.attributes.aPose?.onUploadCallback(); // a bird is counted once it has reached the graphics card
    for (let i = 0; i < mesh.count; i++) {
      const held = [at[i * 16 + 12], at[i * 16 + 13], at[i * 16 + 14]],
        stands = mesh.matrixWorld.elements;
      places.push({ held, world: held.map((v, k) => v + stands[12 + k]) });
    }
  });
  return places.sort((a, b) => a.world[0] - b.world[0]); // a body may be drawn by another mesh once the eye is further off
}

for (const [name, make] of Object.entries(CROWDS))
  test(`${name}: put down from by the eye, far from the world's origin`, () => {
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(FAR[0] + 6, FAR[1] + 60, FAR[2] - 9); // high over them: birds keep clear of the lens
    const crowd = make(camera),
      scene = new THREE.Scene();
    scene.add(crowd.root);
    crowd.step(1.5);
    const places = placesOf(crowd.root);
    assert.ok(places.length > 0, 'it draws somebody');
    for (const { held, world } of places) {
      for (const v of held) assert.ok(Math.abs(v) < BY_THE_EYE, `${v} m from its mesh`);
      assert.ok(Math.hypot(world[0] - FAR[0], world[2] - FAR[2]) < 60, `and in the world where it belongs: ${world}`);
    }
    // the eye goes on across the grid and the bodies stay where they were
    camera.position.x += 40;
    crowd.step(1.5);
    const again = placesOf(crowd.root);
    assert.equal(again.length, places.length);
    again.forEach(({ world }, i) =>
      world.forEach((v, k) => assert.ok(Math.abs(v - places[i].world[k]) < 1e-4, `${v} was ${places[i].world[k]}`)),
    );
  });

test('the origin moves with the eye by whole steps, in the frame the crowd hangs in', () => {
  const frame = new THREE.Group(),
    mesh = new THREE.Object3D(),
    origin = createEyeOrigin();
  frame.position.set(1000, 0, 0);
  frame.add(mesh);
  origin.stand(frame, { x: 1070, y: 3, z: 0 }, [mesh]);
  assert.deepEqual(origin.eye.toArray(), [70, 3, 0]);
  assert.deepEqual(mesh.position.toArray(), [64, 0, 0]);
  origin.stand(frame, { x: 1075, y: 3, z: 0 }, [mesh]);
  assert.deepEqual(mesh.position.toArray(), [64, 0, 0], 'it stays for a short step');
});

test('a flock in a building that stands turned, far out, flies about the place it is told there', () => {
  const camera = new THREE.PerspectiveCamera(),
    building = new THREE.Group(),
    flock = createBirdFlock({ count: 8, kind: 'pigeon', lens: camera, random: mulberry32(1) });
  building.position.fromArray(FAR);
  building.rotation.y = 0.7;
  building.add(flock.mesh);
  camera.position.set(FAR[0] + 20, FAR[1] + 4, FAR[2] - 10);
  flock.update(0, 6, 0, 5, 0.9, 2, 7);
  const places = placesOf(building);
  assert.equal(places.length, 8);
  const centre = new THREE.Vector3(FAR[0], FAR[1] + 6, FAR[2]);
  building.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    for (let i = 0; i < mesh.count; i++) {
      const at = new THREE.Vector3().fromArray(mesh.instanceMatrix.array, i * 16 + 12).applyMatrix4(mesh.matrixWorld);
      assert.ok(at.distanceTo(centre) < 12, `${at.distanceTo(centre).toFixed(1)} m from the building`);
    }
  });
});
