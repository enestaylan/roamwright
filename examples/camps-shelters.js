/**
 * The lane of poor people's shelters behind an old wall, the old quarry, and the house nobody came back to, for the camps and villages page.
 * @module
 */

import { addFlame, clothBuilder, createSailclothMaterial, mulberry32 } from 'roamwright';
import { pitchCamp } from 'roamwright/geometry/props/camp.js';
import { standing } from 'roamwright/geometry/props/craft.js';
import { standOnGround } from 'roamwright/geometry/props/on-ground.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { campWalker } from 'roamwright/geometry/towns/camp-primitives.js';
import { SHELTER_RUNS, createCampShelters } from 'roamwright/geometry/towns/camp-shelters.js';
import { mazeWalls } from 'roamwright/math/plane/maze.js';

/** Where the lane stands on the page's ground, metres. */
export const SHELTER_LANE = { x: -122, z: -22, radius: 26 };

/**
 * Builds a lane between two rows of shelters: homes of wicker and faded blue canvas on brick footings with reed awnings before
 * them, market awnings, rag shelters under a broken wall, a dry-stone fence and a hearth. Behind it lies a travellers' camp.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.worldGroup What the lane is put into.
 * @param {(x: number, z: number) => number} options.groundAt The ground's height.
 * @param {object} options.houseKit The page's house kit.
 * @param {object} options.kitMeshes Turns what a kit was given into meshes.
 * @param {object} options.props The page's props.
 * @param {Function} options.addCrowd Adds people.
 * @param {object} options.shapes The unit shapes.
 * @param {number} options.seed Which lane.
 */
export function buildShelterLane({ worldGroup, groundAt, houseKit, kitMeshes, props, addCrowd, shapes, seed }) {
  const shelters = createCampShelters({ shapes, tones: { canvas: [0x8798a0, 0x9aa79f, 0xb0a48c], rag: [0x7a4038, 0x56607a, 0x6e6a4a] } }),
    kit = houseKit.kitNew(),
    random = mulberry32(seed * 71 + 13),
    put = (along, across, yaw, build) => {
      const x = SHELTER_LANE.x + along,
        z = SHELTER_LANE.z + across;
      houseKit.kitAt(kit, x, groundAt(x, z), z, yaw, false, build, random);
      return [x, z];
    };
  // the old wall behind the lane, bay upon bay, and what leans on it
  for (let bay = -2; bay <= 2; bay++) put(bay * SHELTER_RUNS.wall, -11, 0, (B, R) => shelters.crumbledWall(B, R, 1.4 + (bay & 1), 0.7));
  for (const along of [-11, -3.5, 5, 11.5]) put(along, -8.6, 0, shelters.ragShelter);
  // homes on the other side, their doors to the lane, two of them with a roof of reeds before the door
  for (const [index, along] of [-13, -4.5, 4.5, 13].entries()) {
    put(along, 6.5, Math.PI, shelters.screenDwelling);
    if (index % 2) put(along, 6.5, Math.PI, (B, R) => shelters.reedAwning(B, R, 4.6, 4.6));
  }
  for (let bay = 0; bay < 3; bay++) put(21, -5 + bay * SHELTER_RUNS.awning, -Math.PI / 2, shelters.awningBay);
  for (let bay = 0; bay < 4; bay++) put(-20, -6 + bay * SHELTER_RUNS.fence, Math.PI / 2, shelters.stoneFence);
  const [x, z] = put(0, -1.5, 0.4, (B, R) => props.hearthRing(B, R, { scale: 1.5 }));
  addFlame(worldGroup, { x, y: groundAt(x, z) + 0.2, z, size: 0.42, shapes });
  // travellers who stopped behind the homes, and the stall one of them keeps under the awnings
  const travellers = [SHELTER_LANE.x + 2, SHELTER_LANE.z + 24],
    camp = pitchCamp(kit, { x: travellers[0], z: travellers[1], yaw: Math.PI / 2, tents: 4, groundAt, seed: seed + 3, detail: 0 }),
    stall = [SHELTER_LANE.x + 16.5, SHELTER_LANE.z - 2.6];
  for (const [fx, fy, fz] of camp.flames) addFlame(worldGroup, { x: fx, y: fy, z: fz, size: 0.5, shapes });
  standOnGround(kit, 'stall', { x: stall[0], y: groundAt(...stall), z: stall[1], yaw: -Math.PI / 2, seed });
  // and herders beside them, with their meat hung to dry
  for (const [name, along, across, told] of [
    ['yurt', -20, 22, { yaw: 0.5, pegs: 6 }],
    ['tipi', -13, 30, { yaw: 1.2 }],
    ['meatTripod', -15.5, 22.5, {}],
  ]) {
    const [hx, hz] = [SHELTER_LANE.x + along, SHELTER_LANE.z + across];
    standOnGround(kit, name, { x: hx, y: groundAt(hx, hz), z: hz, seed: seed + along, detail: 0, ...told });
  }
  kitMeshes.kitStatic(kit, worldGroup);

  const folk = Array.from({ length: 12 }, (_, i) =>
    campWalker(random, SHELTER_LANE.x - 14 + random() * 28, SHELTER_LANE.z - 5 + random() * 7, {
      dx: (random() - 0.5) * 12,
      dz: (random() - 0.5) * 2,
      pace: i % 3 ? 0 : 0.8,
    }),
  );
  addCrowd(folk, { tones: [0x7a6248, 0x5e4c3c, 0x8a7a62, 0x54584a], x: SHELTER_LANE.x, z: SHELTER_LANE.z, range: 200, kind: 'city' });
  const eye = [SHELTER_LANE.x - 29, 0, SHELTER_LANE.z - 2];
  return {
    camp: {
      eye: [travellers[0] + 13, groundAt(travellers[0] + 13, travellers[1] - 3) + 3.4, travellers[1] - 3],
      target: [travellers[0], groundAt(...travellers) + 0.8, travellers[1]],
    },
    view: {
      eye: [eye[0], groundAt(eye[0], eye[2]) + 6.5, eye[2]],
      target: [SHELTER_LANE.x, groundAt(SHELTER_LANE.x, SHELTER_LANE.z) + 1, SHELTER_LANE.z - 1.5],
    },
  };
}

/** Where the old quarry lies, metres. */
export const OLD_QUARRY = { x: -172, z: 26, radius: 24 };

/**
 * Lays out a quarry given up long ago: its rock face with what fell from it, the trees felled round it and those that died, and a cairn.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.worldGroup What the quarry is put into.
 * @param {(x: number, z: number) => number} options.groundAt The ground's height.
 * @param {object} options.houseKit The page's house kit.
 * @param {object} options.kitMeshes Turns what a kit was given into meshes.
 * @param {number} options.seed Which quarry.
 * @returns {object} `view`, where to look at it from.
 */
export function buildOldQuarry({ worldGroup, groundAt, houseKit, kitMeshes, seed }) {
  const kit = houseKit.kitNew(),
    put = (name, along, across, told) => {
      const x = OLD_QUARRY.x + along,
        z = OLD_QUARRY.z + across;
      return standOnGround(kit, name, { x, y: groundAt(x, z), z, seed: seed + along, detail: 0, ...told });
    };
  put('rockFace', -2, -12, { wide: 22, high: 7.5, dip: 0.05, seed: seed - 1, groundAt });
  put('scree', 0, -3, { wide: 20, deep: 9, count: 110, groundAt, keeps: x => (Math.abs(x - OLD_QUARRY.x - 3) < 1.4 ? 0 : 1) }); // the way in
  put('deadTree', 11, -4, { high: 9, thick: 0.55, boughs: 9, lean: 0.16, towards: 1.3, groundAt });
  put('snag', -11, 2, { high: 5, groundAt });
  put('fallenTree', -7, 6, { yaw: 0.35, high: 9 });
  for (const [along, across] of [[6, 5], [9, 8], [1, 9]]) put('stump', along, across, { yaw: along, groundAt }); // prettier-ignore
  put('mushrooms', 6.8, 5.7);
  put('cairn', 4.6, 0.8);
  put('slab', 3.4, 7.2, { yaw: 0.5, made: 'block', high: 0.45 }); // a block that was cut and never fetched
  kitMeshes.kitStatic(kit, worldGroup);
  const eye = [OLD_QUARRY.x + 9, OLD_QUARRY.z + 21];
  return {
    view: {
      eye: [eye[0], groundAt(...eye) + 4.2, eye[1]],
      target: [OLD_QUARRY.x, groundAt(OLD_QUARRY.x, OLD_QUARRY.z) + 1.4, OLD_QUARRY.z],
    },
  };
}

/** Where the house nobody came back to stands, metres. */
export const LOST_HOUSE = { x: 4, z: -168, radius: 22 };

/**
 * Lays out a house that was burnt in a war and what is round it: the banner of those who held it and the washing they left, moving in the
 * wind, the goods they could not carry, their graves, one who had none, and what is left of an older place.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.worldGroup What the house is put into.
 * @param {(x: number, z: number) => number} options.groundAt The ground's height.
 * @param {object} options.houseKit The page's house kit.
 * @param {object} options.kitMeshes Turns what a kit was given into meshes.
 * @param {object} options.wind The page's wind (`createWind`).
 * @param {{ value: number }} options.time Its clock, seconds.
 * @param {number} options.seed Which house.
 * @returns {{ view: { eye: number[], target: number[] } }} Where to look at it from.
 */
export function buildLostHouse({ worldGroup, groundAt, houseKit, kitMeshes, wind, time, seed }) {
  const kit = houseKit.kitNew(),
    cloth = clothBuilder(), // it keeps how each piece hangs, for the wind
    lie = (along, across) => [LOST_HOUSE.x + along, LOST_HOUSE.z + across],
    put = (name, along, across, told) => {
      const [x, z] = lie(along, across);
      return standOnGround(kit, name, { x, y: groundAt(x, z), z, seed: seed + along, detail: 0, ...told });
    },
    hang = (name, along, across, yaw, told) => {
      const [x, z] = lie(along, across);
      buildThing(cloth, name, { at: standing(x, groundAt(x, z), z, yaw), seed: seed + along, ...told });
    };
  put('houseShell', 0, -2, { wide: 9, deep: 6.5, high: 3.6, stone: [0x9a8f7c, 0x877d6c], charred: 0.45, founded: 1.2 });
  hang('banner', 5.6, 1.4, 0.3, { cloth: { cloth: 0x6d2a24, figures: [{ shape: 'crescent', wide: 0.42, color: 0xd9c48a }] } });
  hang('clothesline', -8, 3.4, 0.4);
  hang('bunting', 12.5, -3.5, -0.4);
  put('coveredGoods', 3.4, 4.6, { yaw: 0.3 });
  put('netHeap', -4.4, 3.6);
  put('ropeCoil', 1.6, 3.9);
  for (const [along, across] of [[-6.4, 8.2], [-4.6, 8.6]]) put('grave', along, across, { yaw: 1.4 }); // prettier-ignore
  put('shroud', -2.6, 8.4, { yaw: 1.5 }); // whom nobody was left to bury
  put('carcass', 7.4, 9.2, { yaw: 2.6 });
  put('skeleton', 1.4, 8.8, { yaw: 0.7 });
  put('column', -11, -5, { high: 4.4 });
  put('brokenColumn', -11, -1.4, { high: 2.1 });
  put('fallenColumn', -12.6, 2.4, { yaw: 1.2 });
  // the walks of its garden, gone to low walls
  const garden = { cols: 6, rows: 3, cell: 3.4, x0: -10.2, z0: -19.5 };
  for (const [ax, az, bx, bz] of mazeWalls({ ...garden, breach: 0.25, mouth: 0.4, random: mulberry32(seed + 17) }))
    put('brokenWall', (ax + bx) / 2, (az + bz) / 2, { yaw: ax === bx ? Math.PI / 2 : 0, long: garden.cell + 0.3, high: 1.1, thick: 0.4 });
  kitMeshes.kitStatic(kit, worldGroup);
  cloth.mesh(createSailclothMaterial({ wind: wind.uniforms, time }), worldGroup, true);
  const [x, z] = lie(3, 21);
  return { view: { eye: [x, groundAt(x, z) + 3.6, z], target: [LOST_HOUSE.x, groundAt(LOST_HOUSE.x, LOST_HOUSE.z) + 1.3, LOST_HOUSE.z] } };
}
