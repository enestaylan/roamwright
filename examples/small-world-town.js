/**
 * The town of the small world: streets, houses and a market from the kits.
 * @module
 */

import * as THREE from 'three';
import {
  createCityFortification,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createStallNotes,
  createStreetLamps,
  GeometryBuilder,
} from 'roamwright';
import { townFrame } from 'roamwright/geometry/towns/land-town-ground.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createHouseMovers } from 'roamwright/rendering/towns/house-movers.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createMachines } from 'roamwright/rendering/machines/machines.js';
import './small-world-crane.js';
import './small-world-mill.js';

const STYLES = {
  town: {
    material: 'wall',
    storey: 3,
    timber: 0.55,
    jetty: 0.35,
    shutters: 0.6,
    shops: 0.45,
    windowW: 0.85,
    windowH: 1.35,
    frame: 0x4a3524,
    door: 0x35241a,
    trim: 0xb9ae98,
  },
  stone: {
    material: 'stone',
    storey: 3.2,
    timber: 0,
    jetty: 0,
    shutters: 0.4,
    balconies: 0.35,
    windowW: 0.95,
    windowH: 1.55,
    frame: 0xd9d2c0,
    door: 0x3a2618,
    trim: 0xcfc6b0,
    rich: true,
  },
};

const WALL_PALETTE = [0xdac9a8, 0xcab58f, 0xe4d9c0, 0xc2aa86];
const ROOF_PALETTE = [0x8c4c38, 0x674b3d, 0x9b5f3d, 0x5c686a];

/**
 * Builds the walled harbour town, its varied houses, windmill and quay crane, market/quay props,
 * pasture haycock and street lamps for the Small World showcase.
 *
 * @param {object} options
 * @param {object} options.world The world's own data (`examples/small-world.js`).
 * @param {THREE.Object3D} options.worldGroup What it is put into.
 * @param {number} options.seed Which town.
 * @param {() => number} options.rng A number from 0 to 1.
 * @param {object} options.noise The world's noise.
 * @param {Function} options.hash The world's hash.
 * @param {object} options.shapes The unit shapes.
 * @param {Function} options.groundAt The ground's height.
 * @param {object} options.spaceKit What walkers may not pass; added to.
 */
export function buildSmallWorldTown({ world, worldGroup, seed, rng, noise, hash, shapes, groundAt, spaceKit }) {
  const houseKit = createHouseKit({ shapes, styles: STYLES, movingApart: true });
  const fort = createCityFortification({ ground: groundAt, addBox: spaceKit.addBox, shapes, houseKit });
  const frame = townFrame({ ...world.town, water: -1.5 });
  const townSpace = { id: world.town.id, decks: [], grid: new Map(), ground: groundAt };
  const K = fort.cityKit(townSpace, frame);
  fort.cityWalls(K, rng);
  fort.quayGate(K, 0, 5, groundAt(...frame.world(0, 5)));

  const fortStone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const fortWood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  for (const [b, mat] of [
    [K.stone, fortStone],
    [K.grey, fortStone],
    [K.wood, fortWood],
    [K.kit.stone, fortStone],
    [K.kit.wall, fortStone],
    [K.kit.wood, fortWood],
  ]) {
    if (!b.count) continue;
    const m = new THREE.Mesh(b.build(), mat);
    m.castShadow = m.receiveShadow = true;
    worldGroup.add(m);
  }

  const scratch = new THREE.Color();
  const linear = hex => scratch.setHex(hex).toArray();
  const houseSpecs = world.houses.map((h, i) => ({
    ...h,
    y: groundAt(h.x, h.z) - 0.25,
    n: 2,
    rise: 2.8,
    col: linear(WALL_PALETTE[(i + Math.abs(seed)) % WALL_PALETTE.length]),
    rc: linear(ROOF_PALETTE[(i + Math.abs(seed)) % ROOF_PALETTE.length]),
    brick: linear(0xa27658),
    party: [0, 0, 0],
    seed: seed * 37 + i,
    streetLit: true,
  }));

  const houseMats = createHouseKitMaterials({ roughness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, emissive: 0xffb25a, emissiveIntensity: 0 });
  houseMats.glass = glass;
  const meshes = createHouseKitMeshes({ materials: houseMats }),
    { kitMeshes, kitStatic, instancedOf } = meshes;

  const townGroup = new THREE.Group();
  kitMeshes(houseKit.housesFromSpecs(houseSpecs).kits, townGroup);
  worldGroup.add(townGroup);
  const movers = createHouseMovers({ houseKit, houses: houseSpecs, parent: townGroup, meshes });

  // The crane on the quay, beside the trader.
  const quayCrane = { kind: 'treadCrane', x: 12.5, y: 1.95, z: 24.4 },
    machines = createMachines({
      parent: townGroup,
      machines: [quayCrane],
      meshes: { kitNew: houseKit.kitNew, kitInstanced: meshes.kitInstanced },
    });
  addHouses(spaceKit, machines.outlines);

  // Market stalls, well, cart, quay cargo and pasture haycock.
  const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash });
  const stallNotes = createStallNotes({ getFrame: () => houseKit.kitFrame });
  const propKit = houseKit.kitNew();
  for (const [sx, sz, ry] of world.marketStalls) {
    houseKit.kitAt(
      propKit,
      sx,
      groundAt(sx, sz),
      sz,
      ry,
      false,
      (B, r) => {
        stallNotes.noteStall();
        props.propStall(B, r);
      },
      rng,
    );
  }
  const stalls = stallNotes.takeStalls();
  houseKit.kitAt(propKit, -8, groundAt(-8, -9), -9, 0.2, false, props.propWell, rng);
  houseKit.kitAt(propKit, 11, groundAt(11, -10), -10, -0.4, false, props.propCart, rng);
  houseKit.kitAt(propKit, -16, 1.95, 22, 0.3, false, props.propCrates, rng);
  houseKit.kitAt(propKit, 20, 1.95, 22, -0.2, false, props.propCrates, rng);
  kitStatic(propKit, townGroup);

  const hayBuilder = new GeometryBuilder();
  props.haycock(hayBuilder, false);
  const hayMesh = hayBuilder.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), townGroup);
  hayMesh.position.set(world.pasture.x + 14, groundAt(world.pasture.x + 14, world.pasture.z - 10), world.pasture.z - 10);

  // Street lamps along the quay and market square.
  const lampUniforms = { night: { value: 0 }, time: { value: 0 }, sky: { value: new THREE.Color(0x223344) } };
  const lamps = createStreetLamps({
    lamps: world.lamps.map(([x, z]) => ({ x, y: Math.max(1.9, groundAt(x, z)) + 4.2, z })),
    color: new THREE.Color(1, 0.74, 0.42),
    uniforms: lampUniforms,
    pointScale: { value: 600 },
    shapes,
    postMaterial: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
  });
  lamps.posts.castShadow = true;
  worldGroup.add(lamps.panes, lamps.mantles, lamps.posts, lamps.points);

  return {
    glass,
    lampUniforms,
    movers,
    machines,
    market: { stalls, houseKit, kitStatic, instancedOf },
  };
}
