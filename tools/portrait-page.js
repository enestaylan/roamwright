/**
 * What `portrait.html` draws: a person in the open, under a sky they are mirrored by, seen from where somebody would stand before them.
 * @module
 */
import * as THREE from 'three';
import { createPerson } from 'roamwright/rendering/people/person.js';
import { wearGlasses } from 'roamwright/rendering/people/glasses.js';
import { createSkyPanorama } from 'roamwright/rendering/sky/daylight-sky.js';

const FILM = 36, // millimetres: how high a picture held upright is on film
  LENS = 85,
  FINER = 2, // times the picture is drawn larger than it is shown: as many points to a face as a 4K screen has
  TALK = 1.2, // metres between two who talk
  TURN = Math.PI / 4.5;
// Where the lens stands: how far round from the front (to the right of the picture's subject), how far off, what it looks at.
const VIEWS = {
  front: { turn: 0 },
  // as a friend across a table holds up a telephone: nearer, and a little from above
  across: { turn: 0, metres: 1, lens: 62, high: -0.04, over: 0.05 },
  right: { turn: -TURN },
  left: { turn: TURN },
  side: { turn: -Math.PI / 2 },
  back: { turn: Math.PI },
  nape: { turn: Math.PI * 0.8 },
  near: { turn: 0.25, metres: 0.55 },
  body: { turn: 0, metres: 4.6, lens: 70, share: 0.5 },
  bodySide: { turn: -Math.PI / 2, metres: 4.6, lens: 70, share: 0.5 },
  bodyLeft: { turn: Math.PI / 4, metres: 4.6, lens: 70, share: 0.5 },
  bodyBack: { turn: Math.PI, metres: 4.6, lens: 70, share: 0.5 },
  // as large as a screen shows him: put many beside each other
  away: { turn: 0.5, metres: 25, lens: 39, share: 0.5 },
  rightHand: { turn: -0.3, metres: 0.7, on: 'rightHand.palm' },
  leftHand: { turn: 0.6, metres: 0.7, on: 'leftHand.palm' },
};
const LIGHTS = {
  noon: {
    sky: { sunDir: [-0.45, 0.8, 0.5] },
    sun: [0xfff1dc, 3.4],
    hemi: [0xcfe0f2, 0x8a7c66, 0.35],
    at: [-1.6, 3.4, 2.2],
    around: 0.75,
    exposure: 0.86,
  },
  shade: {
    sky: { sunDir: [0.3, 0.8, -0.9] },
    sun: [0xfff1dc, 0],
    hemi: [0xcfe0f2, 0x8a7c66, 0.5],
    at: [1, 3, -3],
    around: 1,
    exposure: 1.2,
  },
  dusk: {
    sky: {
      zenith: [0.14, 0.2, 0.4],
      horizon: [0.95, 0.6, 0.38],
      ground: [0.2, 0.18, 0.18],
      sunDir: [-0.8, 0.09, 0.5],
      cloudColor: [0.9, 0.55, 0.45],
    },
    sun: [0xff9a55, 2.2],
    hemi: [0x5a6a90, 0x3a302a, 0.3],
    at: [-3.4, 0.7, 2],
    around: 0.55,
    exposure: 1.15,
  },
};

const sheet = document.getElementById('sheet'),
  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene(),
  hemi = new THREE.HemisphereLight(),
  sun = new THREE.DirectionalLight(),
  ground = new THREE.Mesh(
    new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x9a917f, roughness: 1 }),
  ),
  pmrem = new THREE.PMREMGenerator(renderer),
  skies = {};
ground.receiveShadow = true;
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.004;
scene.add(hemi, sun, sun.target, ground);

function light(name) {
  const own = LIGHTS[name];
  skies[name] ??= (() => {
    const back = createSkyPanorama(undefined, { ...own.sky, ground: own.sky.ground ?? [0.42, 0.4, 0.35], width: 1024, height: 512 });
    return { back, around: pmrem.fromEquirectangular(back).texture };
  })();
  scene.background = skies[name].back;
  scene.environment = skies[name].around;
  scene.environmentIntensity = own.around;
  hemi.color.set(own.hemi[0]);
  hemi.groundColor.set(own.hemi[1]);
  hemi.intensity = own.hemi[2];
  sun.color.set(own.sun[0]);
  sun.intensity = own.sun[1];
  renderer.toneMappingExposure = own.exposure;
  return new THREE.Vector3(...own.at);
}

const people = new Map();
let shown = null;
async function personOf(who, { glasses, ...also }) {
  const key = JSON.stringify([who, also, glasses]);
  if (!people.has(key)) {
    const own = typeof who === 'string' ? await import(new URL(`../${who}`, import.meta.url).href) : {},
      make = Object.values(own).find(one => typeof one === 'function'),
      person = make ? make(also) : createPerson({ ...who, ...also });
    if (glasses) wearGlasses(person, glasses);
    people.set(key, person);
  }
  const person = people.get(key);
  if (shown !== person) {
    shown?.group.removeFromParent();
    scene.add(person.group);
    shown = person;
  }
  return person;
}

const at = new THREE.Vector3(),
  eyeAt = new THREE.Vector3(),
  camera = new THREE.PerspectiveCamera();
/** Draws one cell; the person stands on the origin and faces +z. */
function draw(person, cell, wide, high) {
  const { turn, metres = TALK, lens = LENS, share, on, high: up, over = 0.02 } = { ...VIEWS[cell.view], ...cell },
    from = light(cell.light ?? 'noon'),
    { figure, group } = person;
  // (`eye`: how far off the person is told the eye is, for a look at the body they would have there)
  person.update?.(cell.seconds ?? 0, eyeAt.set(0, 1.7, cell.eye ?? 0));
  // (`pose`: how far the head is turned to its left, nodded and leaned, radians)
  const [turned, nodded, leaned] = cell.pose ?? [0, 0, 0];
  if (cell.pose || cell.seconds === undefined) figure.head.rotation.set(nodded, turned, leaned, 'YXZ');
  group.updateMatrixWorld(true);
  if (on) {
    const [name, joint] = on.split('.'),
      { bone, at: frame } = [person.parts[name][joint]].flat()[0],
      { skeleton } = figure.hi;
    at.setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(skeleton.boneInverses[bone], frame)).applyMatrix4(
      skeleton.bones[bone].matrixWorld,
    );
  } else if (share) at.set(0, group.scale.y * 1.8 * share, 0);
  else {
    figure.head.getWorldPosition(at);
    at.y += 0.045 + (up ?? 0);
    at.z += 0.05;
  }
  camera.fov = (Math.atan(FILM / 2 / lens) * 360) / Math.PI;
  camera.aspect = wide / high;
  camera.near = 0.05;
  camera.far = 200;
  camera.position.set(at.x + Math.sin(turn) * metres, at.y + (share ? 0.35 : over), at.z + Math.cos(turn) * metres);
  camera.lookAt(at);
  camera.updateProjectionMatrix();
  camera.layers.enableAll();
  const reach = share ? 1.3 : 0.45;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 9 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.camera.layers.enableAll();
  sun.target.position.copy(at);
  sun.position.copy(at).add(from);
  renderer.setSize(wide * FINER, high * FINER, false);
  renderer.render(scene, camera);
}

// How long one frame takes, of so many in a row, the last of them waited for (milliseconds).
function timed(frame, times) {
  const gl = renderer.getContext(),
    begun = performance.now();
  for (let i = 0; i < times; i++) frame();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  return ((performance.now() - begun) / times).toFixed(2);
}

window.look = async ({ who, also = {}, cells = [{ view: 'front' }], cols = cells.length }) => {
  const person = await personOf(who, also),
    rows = Math.ceil(cells.length / cols),
    [wide, high] = [Math.floor(innerWidth / cols), Math.floor(innerHeight / rows)];
  sheet.width = innerWidth;
  sheet.height = innerHeight;
  const paper = sheet.getContext('2d');
  paper.imageSmoothingQuality = 'high';
  const took = [];
  for (const [i, cell] of cells.entries()) {
    draw(person, cell, wide, high);
    draw(person, cell, wide, high); // (what is warmed by the first is drawn by the second)
    if (cell.times) took.push(timed(() => draw(person, cell, wide, high), cell.times));
    paper.drawImage(renderer.domElement, (i % cols) * wide, Math.floor(i / cols) * high, wide, high);
  }
  return took.length ? `${cells.length}, ms a frame: ${took.join(', ')}` : cells.length;
};
window.done = true;
