import * as THREE from 'three';
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createCityMaterial, cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { SCENES } from './xlook-scenes.js';
document.body.style.margin = 0;
const canvas = document.querySelector('canvas'),
  r = new THREE.WebGLRenderer({ canvas, antialias: true }),
  [w, h] = [innerWidth, innerHeight];
r.setSize(w, h);
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFShadowMap;
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9bed2);
scene.add(new THREE.HemisphereLight(0xcfe0f5, 0x8a8172, 2.0));
const sun = new THREE.DirectionalLight(0xfff1da, 3.4);
sun.position.set(-14, 22, 16);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 70 });
scene.add(sun);
const { rows, eye, to, fov = 40, things = [] } = SCENES[location.hash.slice(1) || Object.keys(SCENES)[0]];
const faces = new CityFaces(),
  g = new CityFaces();
g.use(SURFACE.setts, [0.2, 0.195, 0.18], 0.5, 2);
g.ground(
  [
    [-30, 0, 30],
    [30, 0, 30],
    [-30, 0, -30],
    [30, 0, -30],
  ],
  [
    [-30, 30],
    [30, 30],
    [-30, -30],
    [30, -30],
  ],
);
for (const row of rows) buildFitting(faces, { y: 0, ax: 1, az: 0, pick: 0.4, ...row });
const m = createCityMaterial(cityUniforms());
scene.add(cityMesh(faces, m));
scene.add(cityMesh(g, m));
for (const each of things) for (const mesh of await each()) scene.add(mesh);
const cam = new THREE.PerspectiveCamera(fov, w / h, 0.05, 200);
cam.position.set(...eye);
cam.lookAt(...to);
const draw = () => {
  r.render(scene, cam);
  requestAnimationFrame(draw);
};
draw();
canvas.dataset.drawn = '';
console.log(location.hash, faces.faces);
