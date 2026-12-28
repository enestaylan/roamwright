/**
 * What `things.html` draws: things, parts and small groups of them, each in a cell of its own, lit and seen as somebody before them would.
 * @module
 */
import * as THREE from 'three';
import { GB } from 'roamwright/geometry/builder/builder.js';
import { buildGroup } from 'roamwright/geometry/props/thing-group.js';
import { createSkyPanorama } from 'roamwright/rendering/sky/daylight-sky.js';

const LIGHTS = {
    day: { sun: [0xfff1dc, 3.2], hemi: [0xdce6f0, 0x8d8272, 0.5], from: [-1.4, 2.2, 1.9], around: 0.6, exposure: 0.9 },
    room: { sun: [0xfff4e6, 1.5], hemi: [0xf3efe6, 0x9a8f80, 1.1], from: [-0.7, 2.6, 1.2], around: 0.45, exposure: 0.95 },
    dusk: { sun: [0xffb27a, 0.5], hemi: [0x5c6c92, 0x2c2622, 0.45], from: [-2.4, 0.9, 1.1], around: 0.12, exposure: 1.05 },
  },
  FLOOR = 0xa8a196;

const sheet = document.getElementById('sheet'),
  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }),
  scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(),
  hemi = new THREE.HemisphereLight(),
  sun = new THREE.DirectionalLight(),
  plain = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }),
  floor = new THREE.Mesh(new THREE.CircleGeometry(80, 64).rotateX(-Math.PI / 2), plain(FLOOR, 0.85)),
  wall = new THREE.Mesh(new THREE.PlaneGeometry(160, 80), plain(0xd9d5cb, 0.95));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.006;
floor.receiveShadow = wall.receiveShadow = true;
scene.background = new THREE.Color(0xc9ccca);
scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(
  createSkyPanorama(undefined, { width: 1024, height: 512 }),
).texture;
scene.add(hemi, sun, sun.target, floor, wall);

const standard = (roughness, metalness = 0, more) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, ...more }),
  STUFFS = {
    wood: standard(0.6),
    metal: standard(0.5, 0.35),
    polished: standard(0.3, 0.75),
    cloth: standard(0.95),
    stone: standard(0.8),
    leaf: standard(0.8, 0, { side: THREE.DoubleSide }),
    clear: standard(0.05, 0, { transparent: true, opacity: 0.22, depthWrite: false }),
    flame: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2, 2, 2) }),
  };

const box = new THREE.Box3(),
  middle = new THREE.Vector3(),
  size = new THREE.Vector3();

async function built({ thing, told, things, from, make }) {
  const into = Object.fromEntries(Object.keys(STUFFS).map(name => [name, new GB()])),
    group = new THREE.Group();
  if (from) {
    const own = await import(new URL(`../${from}`, import.meta.url).href);
    await own[make](into, told ?? {}, THREE);
  } else buildGroup(into, things ?? [{ thing, ...told }]);
  let triangles = 0;
  for (const [name, builder] of Object.entries(into)) {
    if (!builder.count) continue;
    triangles += builder.drawn / 3;
    const mesh = builder.mesh(STUFFS[name], group, name !== 'clear' && name !== 'flame');
    if (mesh?.isMesh) mesh.receiveShadow = true;
  }
  return { group, triangles: Math.round(triangles) };
}

function draw(group, cell, wide, high) {
  const own = LIGHTS[cell.light ?? 'day'],
    { turn = 0.55, up = 0.32, near = 1, lens = 32 } = cell;
  box.setFromObject(group);
  box.getSize(size);
  box.getCenter(middle);
  if (cell.at) middle.set(...cell.at);
  const reach = size.length() / 2,
    far = (reach / Math.sin((Math.min(lens, (lens * wide) / high) * Math.PI) / 360) / near) * 0.92;
  floor.visible = cell.floor !== null;
  floor.material.color.set(cell.floor ?? FLOOR);
  wall.visible = !!cell.wall;
  wall.position.set(0, 0, box.min.z - 0.01);
  renderer.toneMappingExposure = own.exposure;
  scene.environmentIntensity = own.around;
  hemi.color.set(own.hemi[0]);
  hemi.groundColor.set(own.hemi[1]);
  hemi.intensity = own.hemi[2];
  sun.color.set(own.sun[0]);
  sun.intensity = own.sun[1];
  camera.fov = lens;
  camera.aspect = wide / high;
  camera.near = 0.02;
  camera.far = 400;
  if (cell.eye) camera.position.set(...cell.eye);
  else camera.position.set(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up)).multiplyScalar(far).add(middle); // prettier-ignore
  camera.lookAt(middle);
  camera.updateProjectionMatrix();
  Object.assign(sun.shadow.camera, {
    left: -reach * 1.3,
    right: reach * 1.3,
    top: reach * 1.3,
    bottom: -reach * 1.3,
    near: 0.1,
    far: reach * 8,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.copy(box.getCenter(size));
  sun.position.set(...own.from).normalize().multiplyScalar(reach * 4).add(sun.target.position); // prettier-ignore
  renderer.setSize(wide, high, false);
  renderer.render(scene, camera);
}

window.look = async ({ cells, cols = cells.length, kinds = [] }) => {
  for (const address of kinds) await import(new URL(`../${address}`, import.meta.url).href);
  const rows = Math.ceil(cells.length / cols),
    [wide, high] = [Math.floor(innerWidth / cols), Math.floor(innerHeight / rows)],
    told = [];
  sheet.width = innerWidth;
  sheet.height = innerHeight;
  const paper = sheet.getContext('2d');
  for (const [i, cell] of cells.entries()) {
    const { group, triangles } = await built(cell);
    scene.add(group);
    draw(group, cell, wide, high);
    paper.drawImage(renderer.domElement, (i % cols) * wide, Math.floor(i / cols) * high);
    box.setFromObject(group).getSize(size);
    told.push(`${cell.thing ?? cell.make ?? 'group'} ${size.toArray().map(v => v.toFixed(2)).join(' x ')} m, ${triangles} triangles`); // prettier-ignore
    group.removeFromParent();
    group.traverse(o => o.geometry?.dispose());
  }
  return told;
};
window.done = true;
