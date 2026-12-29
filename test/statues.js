// Statues that share nothing but the calls: a man in a suit in bronze with books at his side, a figure of plain shapes in old marble on a drum, a horse in
// green copper on steps. `?form=founder|column|horse`, and `?near=1` for its head.
import * as THREE from 'three';
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { horsePose } from 'roamwright/motion/animals/animal-bearing.js';
import { rigHorseAtOnce } from 'roamwright/rendering/animals/animal-horse-figure.js';
import { createStatue } from 'roamwright/rendering/people/statue.js';

// An urn of plain shapes: any object will do for a figure.
function urn() {
  const group = new THREE.Group();
  for (const [shape, y] of [
    [new THREE.CylinderGeometry(0.16, 0.26, 0.12, 40), 0.06],
    [new THREE.SphereGeometry(0.42, 48, 32), 0.52],
    [new THREE.TorusGeometry(0.26, 0.05, 16, 48).rotateX(Math.PI / 2), 0.94],
  ]) {
    const mesh = new THREE.Mesh(shape);
    mesh.position.y = y;
    group.add(mesh);
  }
  return group;
}

export const FORMS = {
  founder: () => ({
    person: {
      ...{ seed: 5, age: 74, size: 0.97, build: 1.1, hairStyle: 'receding' },
      wears: [{ cut: 'shoes' }, { cut: 'trousers', wide: 1.14 }, { cut: 'buttoned shirt' }, { cut: 'tie' }, { cut: 'blazer' }],
    },
    people: { kinds: todaysGarments() },
    move: ['reach', { to: [0.33, 0.95, 0.17], hand: 'right' }],
    glasses: { lens: [0.05, 0.043], heavy: 1.3 },
    beside: [
      { thing: 'stonePillar', at: [-0.34, 0, 0.13], wide: 0.21, high: 0.8 },
      { thing: 'book', at: [-0.34, 0.8, 0.15], wide: 0.2, long: 0.28, thick: 0.05, turn: 0.1 },
    ],
    tall: 2.8,
    offset: [0.12, 0],
    baseColour: 0x6b4f49,
    base: { foot: { wide: 1.65, top: 1.25, ledge: 0.5 }, shaft: { wide: 1.25 }, slab: { wide: 1.16 }, name: { text: 'THE FOUNDER', high: 0.08 }, words: { text: 'FROM HIS CITY\n2002', high: 0.05 } },
  }),
  column: () => ({
    ...{ figure: urn(), stuff: 'marble', baseStuff: 'limestone', tall: 1.1, age: 0.95 },
    base: { sides: 32, steps: { count: 2, wide: 2.6 }, shaft: { wide: 0.9, high: 2.2, slims: 0.15 }, slab: null, words: null, name: null },
  }),
  horse: () => {
    const horse = rigHorseAtOnce(new THREE.MeshStandardMaterial(), { hex: 0x6e4326, build: 'horse', tack: false, marked: false, detail: [2, 0] });
    horsePose(horse, 1 / 60, 0, 0);
    return {
      ...{ figure: horse.mesh, stuff: 'copper', tall: 2.4, age: 0.8 },
      base: { sides: 4, deep: 1.9, steps: { count: 3, wide: 3.4 }, foot: { wide: 2, top: 1.5 }, shaft: { wide: 1.5, high: 1.2 }, slab: { wide: 1.3 }, name: { text: '1912', high: 0.2 } },
    };
  },
}; // prettier-ignore

if (typeof document !== 'undefined') {
  const ask = new URLSearchParams(location.search),
    canvas = document.querySelector('#view'),
    result = document.querySelector('#result'),
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(ask.get('near') ? 14 : 38, innerWidth / innerHeight, 0.1, 200),
    sun = new THREE.DirectionalLight(0xfff0d8, 3.2),
    sky = new THREE.Color(0xa9c3e0),
    began = performance.now(),
    statue = createStatue(FORMS[ask.get('form') ?? 'founder']());
  canvas.dataset.took = String(Math.round(performance.now() - began));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene.background = sky;
  scene.add(new THREE.HemisphereLight(0xc4d8f0, 0x7a6c58, 1.4), sun, sun.target, statue.group);
  sun.position.set(6, 9, 8);
  sun.target.position.y = 2;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, far: 30 });
  sun.shadow.normalBias = 0.015;
  const dome = new THREE.Scene();
  dome.background = sky;
  dome.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(50, 16, 8, 0, Math.PI * 2, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x6b6256, side: THREE.BackSide }),
    ),
  );
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(dome).texture;
  scene.environmentIntensity = 0.6;
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x9d978c, roughness: 0.95 }),
  );
  ground.receiveShadow = true;
  scene.add(ground);
  const aim = ask.get('near') ? statue.high - 0.45 : statue.high * 0.52;
  camera.position.set(1.8, ask.get('near') ? statue.high - 0.8 : 1.7, statue.high * 1.5 + 0.6);
  camera.lookAt(0, aim, 0);
  renderer.setAnimationLoop(() => {
    renderer.render(scene, camera);
    canvas.dataset.drawn = '';
    if (result.textContent) return;
    const { triangles } = renderer.info.render,
      isDrawn = triangles > 1000 && renderer.getContext().getError() === 0;
    result.textContent = `${isDrawn ? 'PASS' : 'FAIL'}: a statue of ${triangles} triangles drawn, made in ${canvas.dataset.took} ms`;
  });
}
