/**
 * The parts of houses that move: a windmill's sails, a watermill's wheel, a vane, a sign that swings. A kind of house says in `moves` how each of them turns
 * (geometry/towns/house-kinds.js). All that have one shape are one instanced mesh, so a hundred mills cost what one costs in draws.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { createWind } from 'roamwright/motion/weather/wind.js';
 * import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
 * import { createHouseMovers } from 'roamwright/rendering/towns/house-movers.js';
 *
 * const houseKit = createHouseKit({ shapes: createUnitShapes(), movingApart: true }), // leaves them out of the houses
 *   houses = [{ form: 'towerMill', x: 40, y: 0, z: 8, w: 6, d: 6, h: 9, seed: 2 }], // the kind of geometry/towns/mill-parts.js
 *   breeze = createWind({ speed: 4 });
 * const movers = createHouseMovers({ houseKit, houses, parent: scene, meshes: createHouseKitMeshes() });
 * movers.update(1.5, breeze); // each frame
 * ```
 *
 * @level place
 * @need windmills whose sails turn in the wind
 * @module
 */
import { Group, Matrix4 } from 'three';
import { TAU } from '../../math/numbers/scalar.js';

const STEADY = 3, // metres a second, where no wind is given
  STREAM = 1.2; // and of the water under a mill's wheel
const turned = new Matrix4();

/**
 * @param {object} o
 * @param {{ movingParts: Function, kitNew: Function }} o.houseKit The house kit (`createHouseKit` with `movingApart`).
 * @param {object[]} o.houses The specs of the houses; those with nothing that moves are passed over.
 * @param {import('three').Object3D} o.parent What the meshes join.
 * @param {{ kitInstanced: Function }} o.meshes The kit's meshes (`createHouseKitMeshes`), for the world's own materials.
 * @returns {{ group: Group, count: number, update: (seconds: number, breeze?: object) => void, dispose: () => void }}
 */
export function createHouseMovers({ houseKit, houses, parent, meshes: { kitInstanced } }) {
  const group = new Group(),
    shapes = new Map(),
    air = { time: 0, wind: STEADY, gust: 0, run: 0, water: 0, phase: 0 };
  for (const part of houses.flatMap(spec => houseKit.movingParts(spec))) {
    if (!shapes.has(part.key)) shapes.set(part.key, []);
    shapes.get(part.key).push(part);
  }
  const movers = [...shapes.values()].map(parts => {
    const kit = houseKit.kitNew();
    parts[0].build(kit);
    const drawn = kitInstanced(kit, parts.length, group);
    for (const mesh of drawn) {
      mesh.count = parts.length;
      mesh.visible = true;
    }
    return { drawn, turns: parts.map(({ at, seed, moves, high }) => ({ at, high, moves, phase: ((seed % 4096) / 4096) * TAU })) };
  });
  parent.add(group);

  function update(seconds, breeze = null) {
    air.time = seconds;
    air.wind = breeze ? breeze.wind.speed : STEADY;
    air.gust = breeze ? breeze.wind.gust : 0;
    air.run = breeze ? breeze.uniforms.uWindDrift.value.length() : STEADY * seconds;
    air.water = STREAM * seconds;
    for (const { drawn, turns } of movers) {
      for (let i = 0; i < turns.length; i++) {
        const { at, moves, phase } = turns[i]; // its place: where it is and how high
        air.phase = phase;
        turned.makeRotationZ(moves(air, turns[i])).premultiply(at);
        for (let m = 0; m < drawn.length; m++) drawn[m].setMatrixAt(i, turned);
      }
      for (let m = 0; m < drawn.length; m++) drawn[m].instanceMatrix.needsUpdate = true;
    }
  }
  update(0);
  return {
    group,
    count: movers.reduce((sum, { turns }) => sum + turns.length, 0),
    update,
    dispose() {
      group.removeFromParent();
      for (const { drawn } of movers)
        for (const mesh of drawn) {
          mesh.geometry.dispose();
          mesh.dispose();
        }
    },
  };
}
