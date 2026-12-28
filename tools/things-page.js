/**
 * What `things.html` draws: things built by their names, parts by the address of their module (`{ part, from }`), whole halls (`{ hall }` by the words of `tieredHall`, `{ court }` by those of `playingHall`), or rooms furnished by their use (`{ use, wide, deep, doors, style }`, with `walls`, a color, within walls one sees through from outside), on a floor before a wall, in even
 * daylight with one low sun.
 * @module
 */
import * as THREE from 'three';
import { GB } from 'roamwright/geometry/builder/builder.js';
import { standing } from 'roamwright/geometry/props/craft.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { playingHall } from 'roamwright/geometry/rooms/playing-hall.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';
import { tieredHall } from 'roamwright/geometry/rooms/tiered-hall.js';
import { createRoomMirror } from 'roamwright/rendering/materials/room-mirror.js';
import { createSkyPanorama } from 'roamwright/rendering/sky/daylight-sky.js';

const STUFFS = {
  wood: { roughness: 0.62 },
  metal: { roughness: 0.42, metalness: 0.55 },
  cloth: { roughness: 0.95 },
  stone: { roughness: 0.85 },
  polished: { roughness: 0.22, metalness: 0.05 },
  clear: { roughness: 0.06, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false },
};
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setScissorTest(true);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.05, 400),
  sun = new THREE.DirectionalLight(0xfff0dc, 2.4),
  floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.8 })),
  wall = new THREE.Mesh(new THREE.PlaneGeometry(400, 60), new THREE.MeshStandardMaterial({ roughness: 0.95 })),
  materials = Object.fromEntries(
    Object.entries(STUFFS).map(([stuff, look]) => [stuff, new THREE.MeshStandardMaterial({ vertexColors: true, ...look })]),
  );
materials.mirror = createRoomMirror();
materials.flame = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(3, 3, 3) }); // as a room's: its hue in its vertices, over white
scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(
  createSkyPanorama(undefined, { width: 1024, height: 512 }),
).texture;
floor.receiveShadow = wall.receiveShadow = sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target, floor, wall);
let shown = null;

// The walls and the ceiling of a room, seen from within alone.
function shell({ wide, deep, high = 3.2, walls }, x, z) {
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(wide, high, deep),
    new THREE.MeshStandardMaterial({ color: walls, roughness: 0.95, side: THREE.BackSide }),
  );
  box.position.set(x, high / 2 + 0.004, z);
  return box;
}

window.stand = async ({ rows }) => {
  if (!rows) return []; // a shot of `cells` sets each up as it is drawn
  const parts = await Promise.all(
    rows.map(({ from, part }) => from && import(new URL(`../${from}`, import.meta.url).href).then(own => own[part])),
  );
  shown?.traverse(({ geometry }) => geometry?.dispose());
  shown?.removeFromParent();
  shown = new THREE.Group();
  scene.add(shown);
  const into = Object.fromEntries(Object.keys(materials).map(stuff => [stuff, new GB()])),
    drawn = () => Object.values(into).reduce((sum, builder) => sum + builder.drawn, 0) / 3,
    told = rows.map(({ thing, hall, court, use, part, from: _, x = 0, y = 0, z = 0, yaw = 0, ...words }, i) => {
      const before = drawn();
      if (hall) tieredHall({ ...startRoom('hall', { x, z }), B: into }, hall);
      else if (court) playingHall({ ...startRoom('court', { x, z }), B: into }, court);
      else if (use) {
        furnishRoom({ ...startRoom('room', { x, z }), B: into }, use, { x, z, ...words });
        if (words.walls !== undefined) shown.add(shell(words, x, z));
      } else if (part) parts[i](into, { at: standing(x, y, z, yaw), ...words });
      else buildThing(into, thing, { at: standing(x, y, z, yaw), ...words });
      return { thing: thing ?? use ?? part ?? (hall ? 'tieredHall' : 'playingHall'), triangles: Math.round(drawn() - before) };
    });
  for (const [stuff, builder] of Object.entries(into)) {
    if (!builder.count) continue;
    const mesh = new THREE.Mesh(builder.build(), materials[stuff]);
    mesh.castShadow = stuff !== 'clear';
    mesh.receiveShadow = true;
    shown.add(mesh);
  }
  return told;
};

// Draws what stands there into a part of the picture, `[left, top, wide, high]` in pixels.
function draw(
  { eye, aim, fov = 32, turn = 0.5, high: up = 0.45, wall: behind = null, paint = [0xa9a69f, 0xd8d6d0], dark = false },
  [left, top, wide, high],
) {
  const box = new THREE.Box3().setFromObject(shown),
    ball = box.getBoundingSphere(new THREE.Sphere()),
    at = aim ? new THREE.Vector3(...aim) : ball.center;
  camera.fov = fov;
  camera.aspect = wide / high;
  if (eye) camera.position.set(...eye);
  else {
    const narrow = Math.min(1, camera.aspect),
      off = (ball.radius * 0.84) / Math.sin((fov * Math.PI) / 360) / narrow;
    camera.position.set(Math.sin(turn), up, Math.cos(turn)).normalize().multiplyScalar(off).add(at);
  }
  camera.lookAt(at);
  camera.updateProjectionMatrix();
  floor.material.color.set(paint[0]);
  wall.material.color.set(paint[1]);
  wall.visible = behind !== null;
  wall.position.z = -(behind ?? 0);
  scene.background = new THREE.Color(paint[1]);
  scene.environmentIntensity = dark ? 0.08 : 0.6;
  sun.intensity = dark ? 0.05 : 2.4;
  const reach = Math.max(4, ball.radius * 1.4);
  sun.target.position.copy(ball.center);
  sun.position
    .set(-0.55, 0.9, 0.7)
    .multiplyScalar(reach * 2)
    .add(ball.center);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: reach * 6 });
  sun.shadow.camera.updateProjectionMatrix();
  renderer.setViewport(left, innerHeight - top - high, wide, high);
  renderer.setScissor(left, innerHeight - top - high, wide, high);
  renderer.render(scene, camera);
  return {
    metres: box
      .getSize(new THREE.Vector3())
      .toArray()
      .map(v => +v.toFixed(2)),
  };
}

window.look = async ({ cells, cols = cells?.length, ...shot }) => {
  if (!cells) return draw(shot, [0, 0, innerWidth, innerHeight]);
  const [wide, high] = [Math.floor(innerWidth / cols), Math.floor(innerHeight / Math.ceil(cells.length / cols))];
  const told = [];
  for (const [i, cell] of cells.entries())
    told.push({ made: await window.stand(cell), ...draw(cell, [(i % cols) * wide, Math.floor(i / cols) * high, wide, high]) });
  return told;
};
window.done = true;
