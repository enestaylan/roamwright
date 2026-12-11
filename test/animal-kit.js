import * as THREE from 'three';
import { rigHorse } from 'roamwright/rendering/animal-horse-figure.js';
import { buildCattle } from 'roamwright/rendering/animal-cattle-figure.js';
import { buildCamel } from 'roamwright/rendering/animal-camel-figure.js';
import { buildCanine } from 'roamwright/rendering/animal-canine-figure.js';
import { createFishFigure, createScorpionFigure } from 'roamwright/rendering/swimmer-crawler.js';
import { swimFish } from 'roamwright/motion/fish-swim.js';
import { createToadFigure } from 'roamwright/rendering/toad-figure.js';
import { createLivestockCache } from 'roamwright/rendering/farm-livestock.js';
import { horsePose } from 'roamwright/motion/animal-bearing.js';
import { caninePose } from 'roamwright/motion/animal-canine-bearing.js';
import { GB as GeometryBuilder } from 'roamwright/geometry/builder.js';
import { membrane } from 'roamwright/geometry/membrane.js';

import { wallLizardParts } from 'roamwright/geometry/wall-lizard.js';
import { createWallLizards } from 'roamwright/rendering/wall-lizards.js';

// Each of the kit's animals is drawn on its bones, and a walking horse's skin moves with its legs.
export function run(canvas) {
  const size = 96,
    renderer = new THREE.WebGLRenderer({ canvas }),
    target = new THREE.WebGLRenderTarget(size, size),
    camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50),
    skin = new THREE.MeshStandardMaterial({ vertexColors: true });
  renderer.setSize(size, size, false);
  renderer.setRenderTarget(target);
  camera.position.set(6, 1.2, 0);
  camera.lookAt(0, 1, 0);
  const read = (scene, label) => {
    const pixels = new Uint8Array(size * size * 4);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
    if (renderer.getContext().getError()) throw Error(label + ': a WebGL error');
    if (!pixels.some((x, i) => i % 4 !== 3 && x > 0)) throw Error(label + ': nothing drawn');
    return pixels;
  };
  const sceneOf = object => {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2), object);
    return scene;
  };
  try {
    const horse = rigHorse(skin, 0x6a4a32, 0x6a2a26, true, 'riding', true, [2, 0]);
    const horseScene = sceneOf(horse.mesh);
    horse.mesh.updateMatrixWorld(true);
    horsePose(horse, 1 / 30, 40, 0);
    const standing = read(horseScene, 'a standing horse');
    for (let t = 0; t < 1; t += 1 / 30) {
      horse.mesh.position.z += 3 / 30;
      horse.mesh.updateMatrixWorld(true);
      horsePose(horse, 1 / 30, 41 + t, 3);
    }
    horse.mesh.position.z = 0;
    horse.mesh.updateMatrixWorld(true);
    const trotting = read(horseScene, 'a trotting horse');
    if (standing.every((x, i) => x === trotting[i])) throw Error('A trotting horse should not look as it stands');
    for (let i = 0; i < 60; i++) horsePose(horse, 1 / 60, 42 + i / 60, 0, null, null, { kind: 'rear', time: i / 60 });
    const rearing = read(horseScene, 'a rearing horse');
    if (standing.every((x, i) => x === rearing[i])) throw Error('A rearing horse should lift off its forefeet');
    for (const [label, beast] of [
      ['a cow', buildCattle('cow')],
      ['a sheep', buildCattle('sheep')],
      ['a camel', buildCamel([2, 0], true)],
    ]) {
      beast.mesh.material = skin;
      beast.mesh.updateMatrixWorld(true);
      horsePose(beast, 1 / 30, 40, 0);
      read(sceneOf(beast.mesh), label);
    }
    const dog = buildCanine({ breed: 'wolf', h: 0.7, glow: 0xffb040 }, skin);
    const a = { rig: dog.rig, group: dog.group, x: 0, y: 0, z: 0, yaw: Math.PI / 2, seed: 0.4, pose: null, fixY: 0, cur: null };
    dog.group.rotation.y = a.yaw;
    caninePose(a, 1 / 30, 40, null);
    dog.group.updateMatrixWorld(true);
    read(sceneOf(dog.group), 'a wolf');
    const toad = createToadFigure({ h: 1 }, skin);
    read(sceneOf(toad.group), 'a toad');
    const fish = createFishFigure(
      {
        length: 2,
        back: 0x58675b,
        belly: 0xb5b79e,
        fin: 0x646751,
        iris: 0xa89965,
        sections: [
          [0.48, 0.002, 0.002, 0.02],
          [0.32, 0.11, 0.07, 0.02],
          [0.03, 0.1, 0.085, 0],
          [-0.23, 0.05, 0.06, 0],
          [-0.42, 0.008, 0.02, 0],
        ],
        mouth: [0.094, -0.02, 0.35, 0.105],
        eye: [0.09, 0.04, 0.34, 0.014],
        fins: [
          [
            [
              [0, 0.025, -0.4],
              [0, 0.14, -0.5],
            ],
            [
              [0, -0.025, -0.4],
              [0, -0.13, -0.5],
            ],
          ],
        ],
      },
      skin,
    );
    fish.group.position.y = 1;
    const fishScene = sceneOf(fish.group);
    const resting = read(fishScene, 'a swimmer');
    for (let i = 0; i < 40; i++) swimFish(fish.rig, 1 / 60, 0.7, 0.4, 1);
    const readFish = read(fishScene, 'a feeding swimmer');
    if (resting.every((x, i) => x === readFish[i])) throw Error('A feeding swimmer must change silhouette');
    const scorpion = createScorpionFigure({ length: 1, shell: 0x715336, plate: 0x866941, legs: 0x9f7844, seam: 0x55432c }, skin);
    scorpion.group.position.y = 0.8;
    scorpion.step(1 / 30, 0.015, 1);
    read(sceneOf(scorpion.group), 'a scorpion');
    const livestock = createLivestockCache();
    for (const [label, geo] of [
      ['a cast grazing cow', livestock.cattleGeometry(true, false, 'cow')],
      ['a cast standing sheep', livestock.sheepGeometry(false, false)],
    ]) {
      const mesh = new THREE.Mesh(geo, skin);
      read(sceneOf(mesh), label);
      geo.dispose();
    }
    const colony = createWallLizards(
      {
        parts: wallLizardParts(),
        perches: new Float32Array([0, 1, 0, 1, 0, 0, 1, 0, 0, 0]),
        range: 8,
      },
      skin,
    );
    const wallScene = sceneOf(colony.mesh);
    colony.update(camera.position, true, 0);
    read(wallScene, 'a lizard against a vertical wall');
    colony.update(camera.position, false, 0);
    renderer.render(wallScene, camera);
    if (renderer.info.render.calls) throw Error('Wall lizards submitted a night draw');
    colony.mesh.dispose();
    colony.mesh.geometry.dispose();
    const sheet = new GeometryBuilder();
    membrane(
      sheet,
      [
        [
          [0, 0, -1],
          [0, 0, 1],
        ],
        [
          [0, 2, -1],
          [0, 2, 1],
        ],
      ],
      [0.4, 0.3, 0.2],
      [0.2, 0.15, 0.1],
    );
    const sheetMesh = new THREE.Mesh(sheet.build(true), skin);
    read(sceneOf(sheetMesh), 'a membrane');
    sheetMesh.geometry.dispose();
  } finally {
    renderer.dispose();
    target.dispose();
  }
  return 'PASS animal kit horses, cattle, a camel, a canine and a membrane draw, and a horse moves its legs';
}
