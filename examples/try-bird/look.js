// a probe: a bird in poses from several eyes, in cells of one picture; #eagle|glide:ex,ey,ez>ax,ay,az~fov|...
import * as THREE from 'three';
import { createBirdFigure } from '../../rendering/animals/bird-figure.js';
import { POSE, poseBird, standPose } from '../../motion/animals/bird-pose.js';
import { brakePose, hoverPose, leanTrunk, narrowWings, stoopPose, trimForTurn } from '../../motion/animals/bird-air.js';
import { flapPose, glidePose, landPose, risePose } from '../../motion/animals/bird-gaits.js';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(1);
document.body.style.margin = 0;
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.setScissorTest(true);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const [kinds, ...cells] = decodeURIComponent(location.hash.slice(1)).split('|');
const cols = Math.ceil(Math.sqrt(((cells.length * innerWidth) / innerHeight) * 0.75)),
  rows = Math.ceil(cells.length / cols);
const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const stages = [];
for (const [i, cell] of cells.entries()) {
  const [pose, rest] = cell.split(':'),
    [kind, name = 'glide', at = '0'] = pose.includes('/') ? pose.split('/') : [kinds, ...pose.split('@')];
  const [eyes, fov = 35] = rest.split('~'),
    [e, a = '0,0,0'] = eyes.split('>');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fc0dd);
  const sun = new THREE.DirectionalLight(0xfff2dd, 3.2);
  sun.position.set(3, 5, -2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.004;
  scene.add(sun, new THREE.HemisphereLight(0xbcd6f0, 0x8d8468, 1.6));
  const figure = createBirdFigure({ kind, material }),
    { frame, skeleton } = figure.bird;
  const p = new Float32Array(POSE.count),
    t = Number(at);
  if (name === 'stand') figure.group.position.y = -frame.stands.y;
  if (name === 'glide') glidePose(frame, p, 1);
  else if (name === 'flap') flapPose(frame, p, t);
  else if (name === 'stand') standPose(frame, p);
  else if (name === 'land') landPose(frame, p, t);
  else if (name === 'rise') risePose(frame, p, t);
  else if (name === 'hover') hoverPose(frame, p, t);
  else if (name === 'stoop') leanTrunk(frame, stoopPose(frame, p), -t, 0);
  else if (name === 'brake') brakePose(frame, p);
  else if (name === 'narrow') narrowWings(glidePose(frame, p, 0.7), t);
  else if (name === 'bank') {
    glidePose(frame, p, 0.8);
    trimForTurn(p, t);
    leanTrunk(frame, p, 0, t);
  }
  poseBird(frame, p, skeleton.matrices);
  skeleton.sent();
  scene.add(figure.group);
  const camera = new THREE.PerspectiveCamera(Number(fov), innerWidth / cols / (innerHeight / rows), 0.02, 200);
  camera.position.set(...e.split(',').map(Number));
  camera.lookAt(...a.split(',').map(Number));
  stages.push({ scene, camera, i });
}
function draw() {
  for (const { scene, camera, i } of stages) {
    const w = innerWidth / cols,
      h = innerHeight / rows,
      x = (i % cols) * w,
      y = innerHeight - h - Math.floor(i / cols) * h;
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w - 2, h - 2);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(draw);
}
setTimeout(draw, 1500);
