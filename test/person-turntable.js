// A person on a turntable, close to. The address may ask for:
//   what=clay    the sculpted head alone, unpainted (wire=1 shows its mesh, coarse=2.6 a coarser one)
//   what=person  a finished head: who=man, a name in test/person-faces.js
//   light=sun, shade or torch
//   angles=0,40,90   a view to each (degrees round, 0 the front), aty the height looked at (millimetres from the pupils),
//   half   half the height framed (millimetres), dist the eye's distance (millimetres), up how far above it stands
import * as THREE from 'three';
import { C } from '../geometry/builder/primitives.js';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { headMesh } from '../geometry/people/head-mesh.js';
import { browsOf } from '../geometry/people/face-hair.js';
import { rootsOf } from '../geometry/people/hair-shade.js';
import { growPersonHair } from '../geometry/people/person-hair.js';
import { buildPersonHead } from '../geometry/people/person-head.js';
import { createClothTextures } from '../math/textures/cloth-textures.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createSurfaceMaterialFactory } from '../rendering/materials/surface-material.js';
import { pixelTexture } from '../rendering/gpu/textures.js';
import { FACES } from './person-faces.js';

// `faces` names another module of people, laid out as person-faces.js is
const PEOPLE = new URLSearchParams(location.search).get('faces')
  ? (await import(new URLSearchParams(location.search).get('faces'))).FACES
  : FACES;

const ask = new URLSearchParams(location.search),
  number = (name, given) => Number(ask.get(name) ?? given),
  MM = 0.001,
  angles = (ask.get('angles') || '0,40,90').split(',').map(Number);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(number('fine', 2)); // each pixel sees its whole span, as the running picture of a game's frames does
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(),
  stand = new THREE.Group();
scene.add(stand);

function clay() {
  const mesh = headMesh(number('coarse', 1)),
    geometry = new THREE.BufferGeometry(),
    tone = new Float32Array(mesh.at.length);
  for (let i = 0; i < mesh.hollow.length; i++) tone.fill(0.25 + 0.75 * mesh.hollow[i], i * 3, i * 3 + 3);
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array(mesh.at).map(v => v * MM),
      3,
    ),
  );
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(mesh.normal), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(tone, 3));
  geometry.setIndex(new THREE.BufferAttribute(mesh.index, 1));
  const material = new THREE.MeshStandardMaterial({ color: 0xb59a86, roughness: 0.62, vertexColors: true, side: THREE.DoubleSide }),
    head = new THREE.Mesh(geometry, material);
  stand.add(head);
  for (const side of [-1, 1]) {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.0121, 32, 24),
      new THREE.MeshStandardMaterial({ color: 0xcfc8c0, roughness: 0.2 }),
    );
    ball.position.set(side * 0.0315, 0, 0.072);
    stand.add(ball);
  }
  return head;
}
function person() {
  const face = PEOPLE[ask.get('who') || 'man'],
    t = performance.now(),
    set = (p, out) => {
      for (let k = 0; k < 3; k++) out[k] = p[k] * MM;
      return out;
    },
    hair = {
      ...face.hair,
      cut: ask.get('cut') ?? face.hair.cut,
      beard: ask.get('beard') ?? face.hair.beard,
      ...Object.fromEntries(
        ['colour', 'browColour', 'beardColour', 'moustacheColour', 'lashColour'].filter(k => k in face.hair).map(k => [k, C(face.hair[k])]),
      ),
    },
    built = buildPersonHead(
      {
        ...face,
        skin: C(face.skin),
        lips: C(face.lips),
        iris: C(face.iris),
        teeth: face.teeth === undefined ? undefined : C(face.teeth),
        chance: mulberry32(number('seed', 7)),
        hair: hair.colour,
        roots: rootsOf(hair),
        brows: browsOf(hair),
        browColour: hair.browColour ?? hair.colour,
      },
      set,
    ),
    parts = built.flesh.parts();
  window.took = performance.now() - t;
  delete parts.skinIndex;
  delete parts.skinWeight;
  const crumple = pixelTexture(256, createClothTextures({ seed: 3 }).crumple(), { data: true }),
    { surfaceMaterial } = createSurfaceMaterialFactory({ shadowedTranslucency: false }),
    material = surfaceMaterial({ kind: 'tri', skin: true, person: 'flesh', vc: true, tex: null, folds: [null, crumple], relief: false });
  const head = new THREE.Mesh(geometryOf(parts), material);
  stand.add(head);
  const t2 = performance.now(),
    grown = growPersonHair(hair, built, set, mulberry32(11)).parts();
  window.took = [Math.round(window.took), Math.round(performance.now() - t2), grown.index.length / 3];
  delete grown.skinIndex;
  delete grown.skinWeight;
  const strands = surfaceMaterial({
      kind: 'tri',
      skin: true,
      person: 'strands',
      vc: true,
      tex: null,
      folds: [null, crumple],
      relief: false,
      side: THREE.DoubleSide,
    }),
    locks = new THREE.Mesh(geometryOf(grown), strands);
  locks.castShadow = locks.receiveShadow = true;
  stand.add(locks);
  return head;
}
const head = ask.get('what') === 'person' ? person() : clay(),
  count = [head.geometry.attributes.position.count, head.geometry.index.count / 3];
head.castShadow = head.receiveShadow = true;
if (ask.get('wire'))
  head.add(
    new THREE.LineSegments(
      new THREE.WireframeGeometry(head.geometry),
      new THREE.LineBasicMaterial({ color: 0x18304a, transparent: true, opacity: 0.5 }),
    ),
  );

// The light: a low sun and the sky, the sky alone, or one torch at night.
const LIGHTS = {
    sun: { back: 0x7d858c, sky: [0xcfdcec, 0x6a5a4c, 1.3], key: [0xfff0dc, 3.4, [-0.35, 0.42, 0.6]], env: 0.45 },
    shade: { back: 0x8d979c, sky: [0xd8e4f2, 0x7a7064, 2.4], key: [0xdfe8f4, 0.5, [0.2, 0.9, 0.35]], env: 0.7 },
    torch: { back: 0x0b0d12, sky: [0x26324a, 0x0a0806, 0.5], key: [0xff9a4a, 2.6, [-0.45, 0.1, 0.42]], env: 0.05 },
  },
  light = LIGHTS[ask.get('light') || 'sun'];
scene.background = new THREE.Color(light.back);
{
  // what the skin's shine mirrors: a pale sky over a dull ground
  const sky = new THREE.Scene(),
    dome = new THREE.SphereGeometry(10, 32, 16),
    tone = [];
  for (let i = 0; i < dome.attributes.position.count; i++) {
    const y = dome.attributes.position.getY(i) / 10,
      c = y > 0 ? [0.55 + 0.35 * (1 - y), 0.68 + 0.27 * (1 - y), 0.92] : [0.2, 0.17, 0.14];
    tone.push(...c);
  }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
  sky.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(sky).texture;
  scene.environmentIntensity = light.env;
}
const rig = new THREE.Group(),
  [sky, ground, strength] = light.sky,
  [tint, power, from] = light.key;
rig.add(new THREE.HemisphereLight(sky, ground, strength));
const key = new THREE.DirectionalLight(tint, power);
key.position.set(...(ask.get('sun') ? ask.get('sun').split(',').map(Number) : from));
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -0.22, right: 0.22, top: 0.26, bottom: -0.26, near: 0.05, far: 1.6 });
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.0006;
rig.add(key, key.target);
scene.add(rig);
const half = number('half', 165) * MM,
  dist = number('dist', 1300) * MM,
  aty = number('aty', -30) * MM,
  wide = innerWidth / angles.length,
  camera = new THREE.PerspectiveCamera((2 * Math.atan(half / dist) * 180) / Math.PI, wide / innerHeight, 0.01, 9);
renderer.setScissorTest(true);
angles.forEach((angle, i) => {
  const a = (angle * Math.PI) / 180,
    [x, z] = [number('atx', 0) * MM, number('atz', 0) * MM];
  camera.position.set(x + Math.sin(a) * dist, aty + number('up', 0) * MM, z + Math.cos(a) * dist);
  camera.lookAt(x, aty, z);
  if (!ask.get('fixed')) rig.rotation.y = a;
  renderer.setViewport(i * wide, 0, wide, innerHeight);
  renderer.setScissor(i * wide, 0, wide, innerHeight);
  renderer.render(scene, camera);
});
window.result = { points: count[0], triangles: count[1], took: window.took };
window.done = true;
