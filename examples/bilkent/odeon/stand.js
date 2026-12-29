/**
 * Stands the Odeon in the campus. It is built by the workers once the campus stands, or before it does for who begins beside it; its chairs and its cloths are drawn from near by.
 * @module
 */
import * as THREE from 'three';
import { releaseArray } from 'roamwright/geometry/meshes/geometry-view.js';
import { createPrismField } from 'roamwright/motion/solids/prism-field.js';
import { plantBed } from 'roamwright/geometry/plants/planted-bed.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { createPaneNet } from 'roamwright/rendering/materials/pane-net.js';
import { createPiercedSheet } from 'roamwright/rendering/materials/pierced-sheet.js';
import { createSailclothMaterial } from 'roamwright/rendering/ships/sailcloth-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createBasinWater } from 'roamwright/rendering/water/basin-water.js';
import { banks } from './ends.js';
import { AT, FOYER, HOUSE, LEVELS } from './figures.js';
import { planted } from './forecourt.js';

const UNDER_ROOF = [0.98, 0.8, 0.6], // what is left of the sky's light on the chairs under the skin, red, green, blue
  BESIDE = 420, // metres from it within which whoever begins there waits for it
  // metres from which its hung cloths are drawn, its chairs, those with their holes and tubes, and its water; on Ultra from however far
  NEAR = { cloth: 380, chairs: 420, whole: 14, water: 260 },
  WEDGES = 16, // the chairs are drawn in pieces: so many round it
  RINGS = [0, 17, 22, 28, 31, 34, 37, 60]; // and so many out from its middle, metres

// What grows in the planters: junipers that creep out over the stone.
const JUNIPER = [
  { names: ['thicket', 'bush', 'thicket'], every: 1.05, size: [0.6, 0.95], from: 0.1, leaf: [0x47543f, 0x52613f, 0x5d6a45] },
  { names: ['bush'], every: 1.7, size: [0.75, 1.1], from: 0.7, share: 0.6, clump: 3, leaf: [0x4b5a40, 0x3f4d38] },
];
// And on the banks past both its ends, thinner: junipers, with firethorn that stands up between them.
const ON_BANKS = [
  { names: ['thicket', 'bush'], every: 1.6, size: [0.8, 1.35], from: 0.25, leaf: [0x47543f, 0x52613f, 0x5d6a45] },
  { names: ['bush'], every: 3.4, size: [1.3, 2], from: 1, share: 0.5, clump: 5, leaf: [0x4b5a40, 0x55633c] },
];
function plantJunipers(group, { wind, time }) {
  const { shrubBatchMaterial: material, castMaterial: casts } = createSmallPlants({ seed: 21, uTime: time, ...wind });
  createPlantBeds({ material, casts, seed: 21 }).standRows(group, [
    ...planted().flatMap(({ points, y }, i) => plantBed(points, { layers: JUNIPER, heightAt: () => y, seed: 21 + i })),
    ...banks().flatMap(({ points, heightAt }, i) => plantBed(points, { layers: ON_BANKS, heightAt, seed: 61 + i })),
  ]);
}

// Once the card has its arrays, the page lets them go.
function released(geometry) {
  geometry.boundingSphere ?? geometry.computeBoundingSphere();
  for (const attribute of [...Object.values(geometry.attributes), geometry.index]) attribute?.onUpload(releaseArray);
  return geometry;
}

const arrays = (geometry, names) => {
  const made = new THREE.BufferGeometry();
  for (const [name, size] of names) made.setAttribute(name, new THREE.BufferAttribute(geometry[name], size));
  if (geometry.index) made.setIndex(new THREE.BufferAttribute(geometry.index, 1));
  return made;
};

function standCloth(parts, material, group) {
  const mesh = new THREE.Mesh(arrays(parts, [['position', 3], ['normal', 3], ['color', 3], ['aTag', 1]]), material); // prettier-ignore
  released(mesh.geometry);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// The chairs in pieces by where they stand, each whole or in few faces by how near one is.
function standChairs(seats, { near, far }, group, frameMaterial) {
  const shell = createPiercedSheet({ color: 0xdad4c4, sky: UNDER_ROOF }),
    shapes = [near, far].map(({ shell: part }) => arrays(part, [['position', 3], ['normal', 3], ['uv', 2]])), // prettier-ignore
    tubes = released(cityMesh(near.frame, frameMaterial).geometry),
    pieces = new Map(),
    turn = new THREE.Object3D();
  for (let i = 0; i < seats.length; i += 4) {
    const [x, , z] = seats.subarray(i, i + 3),
      ring = RINGS.findIndex((_, k) => Math.hypot(x, z) < RINGS[k + 1]),
      key = ring * WEDGES + Math.min(WEDGES - 1, Math.max(0, Math.floor(((Math.atan2(z, -x) + 1.75) / 3.5) * WEDGES)));
    if (!pieces.has(key)) pieces.set(key, []);
    pieces.get(key).push(i);
  }
  const stood = [...pieces.values()].map(own => {
    const meshes = [
      new THREE.InstancedMesh(shapes[0], shell, own.length),
      new THREE.InstancedMesh(tubes, frameMaterial, own.length),
      new THREE.InstancedMesh(shapes[1], shell, own.length),
    ];
    own.forEach((i, k) => {
      turn.position.set(seats[i], seats[i + 1], seats[i + 2]);
      turn.rotation.y = seats[i + 3];
      turn.updateMatrix();
      meshes[0].setMatrixAt(k, turn.matrix);
    });
    for (const mesh of meshes) {
      mesh.instanceMatrix = meshes[0].instanceMatrix; // (one placing serves all three)
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
    meshes[0].instanceMatrix.onUpload(releaseArray);
    meshes[2].castShadow = true;
    return { meshes, ball: meshes[2].boundingSphere };
  });
  for (const shape of shapes) released(shape);
  return function show(eye, isNear, whole) {
    for (const { meshes, ball } of stood) {
      const isWhole = isNear && ball.center.distanceTo(eye) - ball.radius < whole;
      meshes[0].visible = meshes[1].visible = isWhole;
      meshes[2].visible = isNear && !isWhole;
    }
  };
}

// Whether an eye is in the hall under the stage: from there neither a chair nor a cloth is to be seen.
const isInFoyer = ({ x, y, z }) =>
  x > FOYER.back && x < HOUSE.glass.x && Math.abs(z) < FOYER.wall && y > LEVELS.foyer && y < LEVELS.foyer + FOYER.high;

/**
 * @param {object} world What `createWorld` hands to `build`.
 * @param {object} o
 * @param {object} o.kit The campus's materials (`premises.kit`). @param {Promise<unknown>} o.after When the campus stands.
 * @returns {{ first: Promise<unknown> | null, ready: Promise<void>, update: (seconds: number) => void }} `first` is waited for as the world opens: by who begins beside it.
 */
export function standOdeon(world, { kit, after }) {
  const { worldGroup, camera, workers, spaces, sky } = world,
    group = new THREE.Group(),
    time = { value: 0 },
    eye = new THREE.Vector3(),
    isBeside = Math.hypot(camera.position.x - AT.x, camera.position.z - AT.z) < BESIDE;
  let show = () => {},
    water = null,
    sheets = null,
    farther = 1; // times as far as `NEAR` says
  group.position.set(AT.x, AT.y, AT.z);
  worldGroup.add(group);
  world.followLevel?.({}, ({ reach = 1 }) => (farther = Math.max(1, reach)));

  async function raise() {
    const [body, roof, chair] = await Promise.all(['odeon body', 'odeon roof', 'odeon chair'].map(job => workers.run(job)));
    const [stone, panes] = [cityMesh(body.faces, kit.outside), cityMesh(body.panes, kit.painted)];
    for (const mesh of [stone, panes]) released(mesh.geometry);
    group.add(stone);
    panes.castShadow = false;
    group.add(panes);
    const cloth = createSailclothMaterial({ seed: 9, wind: sky?.wind?.uniforms ?? null, time });
    standCloth(roof.skin, cloth, group);
    sheets = standCloth(roof.sheets, cloth, group);
    const net = arrays(roof.net, [['position', 3], ['uv', 2]]); // prettier-ignore
    net.computeVertexNormals();
    released(net);
    const glass = new THREE.Mesh(net, createPaneNet({ glass: 0xa3aaa4, solid: 0.42 }));
    glass.renderOrder = 2;
    group.add(glass);
    show = standChairs(body.seats, chair, group, kit.outside);
    group.updateMatrixWorld(true);
    const field = createPrismField(body.solids);
    spaces.addOverhead(field);
    spaces.solids.add(field);
    if (sky?.wind) plantJunipers(worldGroup, { wind: sky.wind.uniforms, time });
    water = createBasinWater({ parent: worldGroup, basins: body.basins, time, around: 0.25, foam: 0.6 });
  }
  const ready = isBeside ? raise() : after.then(raise);
  return {
    ...{ ready, first: isBeside ? ready : null },
    update(seconds) {
      time.value += seconds;
      eye.copy(camera.position).sub(group.position);
      const away = eye.length(),
        isOut = !isInFoyer(eye);
      show(eye, isOut && away < NEAR.chairs * farther, NEAR.whole * farther);
      if (sheets) sheets.visible = isOut && away < NEAR.cloth * farther;
      if (!water) return;
      const isSeen = away < NEAR.water * farther;
      for (const mesh of [water.mesh, ...water.jets]) mesh.visible = isSeen;
      if (isSeen) water.update(seconds);
    },
  };
}
