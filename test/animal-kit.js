import * as THREE from 'three';
import { rigHorseAtOnce } from 'roamwright/rendering/animals/animal-horse-figure.js';
import { buildCattle } from 'roamwright/rendering/animals/animal-cattle-figure.js';
import { buildCanineAtOnce } from 'roamwright/rendering/animals/animal-canine-figure.js';
import { createFishFigure } from 'roamwright/rendering/animals/fish-figure.js';
import { createScorpionFigure } from 'roamwright/rendering/animals/scorpion-figure.js';
import { fishKind } from 'roamwright/geometry/animals/fish-kinds.js';
import { swimFish } from 'roamwright/motion/animals/fish-swim.js';
import { createToadFigure } from 'roamwright/rendering/animals/toad-figure.js';
import { createLivestockCache } from 'roamwright/rendering/animals/farm-livestock.js';
import { horsePose } from 'roamwright/motion/animals/animal-bearing.js';
import { caninePose } from 'roamwright/motion/animals/animal-canine-bearing.js';
import { GB as GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { membrane } from 'roamwright/geometry/animals/membrane.js';

import { lizardBody } from 'roamwright/geometry/animals/lizard-body.js';
import { createWallLizards } from 'roamwright/rendering/animals/wall-lizards.js';

// Each of the kit's animals is drawn on its bones, and a walking horse's skin moves with its legs.
export async function run(canvas) {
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
    const horse = rigHorseAtOnce(skin, { hex: 0x6a4a32, cloth: 0x6a2a26, tack: true, build: 'horse', marked: true, detail: [2, 0] });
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
      ['a camel', buildCattle('pack camel')],
    ]) {
      beast.mesh.material = skin;
      beast.mesh.updateMatrixWorld(true);
      horsePose(beast, 1 / 30, 40, 0);
      read(sceneOf(beast.mesh), label);
    }
    const dog = buildCanineAtOnce({ breed: 'wolf', h: 0.7, glow: 0xffb040 }, skin);
    const a = { rig: dog.rig, group: dog.group, x: 0, y: 0, z: 0, yaw: Math.PI / 2, seed: 0.4, pose: null, fixY: 0, cur: null };
    dog.group.rotation.y = a.yaw;
    caninePose(a, 1 / 30, 40, null);
    dog.group.updateMatrixWorld(true);
    read(sceneOf(dog.group), 'a wolf');
    const toad = createToadFigure({ h: 1 }, skin);
    read(sceneOf(toad.group), 'a toad');
    const fish = createFishFigure(fishKind({ like: 'shark', long: 2 }), skin);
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
      ['a cast grazing cow', await livestock.cattleGeometry(true, 2, 'cow')],
      ['a cast standing sheep', await livestock.cattleGeometry(false, 2, 'sheep')],
    ]) {
      const mesh = new THREE.Mesh(geo, skin);
      read(sceneOf(mesh), label);
      geo.dispose();
    }
    const colony = createWallLizards(
      {
        bodies: { near: lizardBody() },
        perches: new Float32Array([0, 1, 0, 1, 0, 0, 1, 0, 0, 0]),
        range: 8,
      },
      () => skin,
    );
    const wallScene = sceneOf(colony.mesh);
    colony.update(camera.position, true, 0);
    read(wallScene, 'a lizard against a vertical wall');
    colony.update(camera.position, false, 0);
    renderer.render(wallScene, camera);
    if (renderer.info.render.calls) throw Error('Wall lizards submitted a night draw');
    colony.dispose();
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
