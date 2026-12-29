/**
 * What `stand.html` draws: the people of one place of `standPerson` at one moment after another, posed frame by frame as a visit would have them.
 * @module
 */
import * as THREE from 'three';
import { gather, giveHands } from 'roamwright/rendering/people/company.js';
import { createSkyPanorama } from 'roamwright/rendering/sky/daylight-sky.js';

const FILM = 24, // millimetres: how high a picture is on film
  STEP = 1 / 30; // seconds from one frame to the next

const sheet = document.getElementById('sheet'),
  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }),
  scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(),
  sun = new THREE.DirectionalLight(0xfff1dc, 3.2),
  ground = new THREE.Mesh(
    new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x9a917f, roughness: 1 }),
  );
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.86;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
camera.layers.enable(1);
ground.receiveShadow = sun.castShadow = true;
sun.position.set(-3.2, 6.8, 4.4);
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.004;
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
const sky = createSkyPanorama(undefined, { sunDir: [-0.45, 0.8, 0.5], ground: [0.42, 0.4, 0.35], width: 1024, height: 512 });
scene.background = sky;
scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(sky).texture;
scene.environmentIntensity = 0.75;
scene.add(sun, sun.target, ground, new THREE.HemisphereLight(0xcfe0f2, 0x8a7c66, 0.35));

const places = new Map();
let shown = null,
  given = null;
async function placeOf(who, place) {
  const key = `${who} ${place}`;
  if (!places.has(key)) {
    const { make, at, as, heeds } = Object.values(await import(new URL(`../${who}`, import.meta.url).href)).find(one => one?.at),
      { with: others = [], talk, heeds: own } = [at].flat()[place],
      person = make();
    given ??= { ...as, holds: giveHands(person, as?.holds) };
    const made = others.map(({ make: makes, ...one }) => ({ ...one, person: makes() })),
      group = new THREE.Group().add(person.group, ...made.map(one => one.person.group)),
      sights = own?.sights && []; // (theirs are places of a world)
    places.set(key, {
      group,
      clock: 0,
      talk: gather(person, made, { ...talk, as: { ...given, heeds: { ...heeds, ...own, ...(sights && { sights }) } } }),
    });
    given = null;
  }
  const here = places.get(key);
  if (shown !== here) {
    shown?.group.removeFromParent();
    scene.add(here.group);
    shown = here;
  }
  return here;
}

window.look = async ({
  who,
  place = 0,
  from = 0,
  every = 1,
  count = 8,
  cols = 4,
  metres = 2,
  turn = 0,
  high = 1.6,
  on = 1.15,
  ahead = 0.4,
  lens = 35,
  visitor = false,
  aside = 0,
}) => {
  const here = await placeOf(who, place),
    rows = Math.ceil(count / cols),
    [wide, tall] = [innerWidth / cols, innerHeight / rows],
    away = { visitor: { x: 0, y: 1.7, z: 60 }, eye: camera.position };
  sheet.width = innerWidth * 2;
  sheet.height = innerHeight * 2;
  sheet.style.width = `${innerWidth}px`;
  renderer.setPixelRatio(2);
  renderer.setSize(wide, tall, false);
  camera.aspect = wide / tall;
  camera.fov = (2 * Math.atan(FILM / 2 / lens) * 180) / Math.PI;
  camera.position.set(aside + Math.sin(turn) * metres, high, ahead + Math.cos(turn) * metres);
  camera.lookAt(aside, on, ahead);
  camera.near = 0.05;
  camera.updateProjectionMatrix();
  if (visitor) away.visitor = camera.position;
  const said = [];
  let most = 0,
    spent = 0,
    frames = 0;
  for (let i = 0; i < count; i++) {
    const until = from + i * every;
    while (here.clock < until) {
      const began = performance.now();
      here.talk.update((here.clock += STEP), away);
      const took = performance.now() - began;
      spent += took;
      most = Math.max(most, took);
      frames++;
    }
    if (!frames) here.talk.update(here.clock, away);
    renderer.render(scene, camera);
    sheet.getContext('2d').drawImage(renderer.domElement, (i % cols) * wide * 2, Math.floor(i / cols) * tall * 2, wide * 2, tall * 2);
    said.push(here.talk.turns?.at(here.clock).speaker);
  }
  return { said, milliseconds: +(spent / frames).toFixed(3), most: +most.toFixed(1), frames };
};
window.done = true;
