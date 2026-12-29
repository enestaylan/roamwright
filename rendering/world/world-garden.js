/**
 * What grows in a world's gardens, yards and courts: the plants the parts of a town set by name (`grownPlants`, `pergola`, `climber`,
 * `plantTub`) are gathered while it is built, and stood in one go. A site takes `plant`; without it those parts stay bare.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { houseYard } from 'roamwright/geometry/towns/house-yard.js';
 * import { createWorldGarden } from 'roamwright/rendering/world/world-garden.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const garden = createWorldGarden({ parent: worldGroup, frame: houses.kitFrame }); // and `wind`, the sky's
 * const into = houses.site({ ...houses.kitNew(), plant: garden.plant }, { seed: 3 });
 * houseYard(into, { holds: ['bed', 'vine'] });
 * garden.stand(); // once all is built
 * garden.update(2.5); // each frame, with the seconds the world has stood
 * ```
 *
 * @level place
 * @need vines, vegetables and bushes that the parts of a town plant, drawn in a world
 * @module
 */
import { Group } from 'three';
import { createPlantList } from '../../geometry/plants/plant-garden.js';
import { createHash } from '../../math/numbers/random.js';
import { createWind } from '../../motion/weather/wind.js';
import { createPlantBeds } from '../plants/plant-beds.js';
import { createSmallPlants } from '../plants/plant-material.js';

/**
 * @param {object} options
 * @param {import('three').Object3D} options.parent What the plants join.
 * @param {import('three').Matrix4} options.frame The house kit's own (`kitFrame`), by which a part's place becomes the world's.
 * @param {ReturnType<typeof createWind>} [options.wind] The world's wind; a light one of its own unless given.
 * @param {number} [options.seenTo=170] Metres from the eye beyond which no plant is drawn.
 * @param {number} [options.seed=0]
 * @returns {{ plant: Function, stand: () => import('three').Group, update: (seconds: number) => void }} `plant(name, tone, matrix)`, for a site; `stand`,
 *   once, when everything has been planted; `update`, each frame, with how long the world has stood.
 */
export function createWorldGarden({ parent, frame, wind = createWind(), seenTo = 170, seed = 0 }) {
  const uTime = { value: 0 },
    plant = createPlantList({ frame, hash: createHash(seed + 19) });
  return {
    plant,
    stand() {
      const { shrubBatchMaterial, castMaterial } = createSmallPlants({ seed: seed * 37 + 5, uTime, ...wind.uniforms }),
        beds = createPlantBeds({ material: shrubBatchMaterial, casts: castMaterial, seed: seed + 5 }),
        group = new Group();
      for (const { plants } of plant.orders()) group.add(beds.plantsMesh(plants, { seenTo }));
      parent.add(group);
      return group;
    },
    update(seconds) {
      uTime.value = seconds;
    },
  };
}
