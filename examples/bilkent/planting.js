/**
 * What grows on the campus, stood: the trees and what lies under them. Where each stands is worked out in `planting-places.js`.
 * @module
 */
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { geometryOfParts } from 'roamwright/geometry/plants/foliage.js';
import { PARK_TREES } from 'roamwright/geometry/plants/park-tree-kinds.js';
import { orderStreetTrees } from 'roamwright/geometry/plants/street-tree-kinds.js';
import { TREE_KINDS } from 'roamwright/geometry/plants/tree-kinds.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { ANY_WORLD, putPlantsUnderLamps, putUnderLamps } from 'roamwright/rendering/light/lamp-light.js';
import { leafCardTexture, paintPlantTexturesBy, plantTexturesPainted } from 'roamwright/rendering/materials/plant-textures.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { grownTreeKind, standPlaceTrees } from 'roamwright/rendering/plants/place-trees.js';
import { createTreeMaterial } from 'roamwright/rendering/plants/tree-material.js';
import { shadeUnderTrees } from 'roamwright/rendering/towns/canopy-light.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { overFrames } from 'roamwright/runtime/frames/in-steps.js';
import { KINDS } from './data/planting.js';
import { greenRows } from './green/planting.js';
import { FORMS, treeRows } from './planting-places.js';

// What lies under the trees; returns how it is told the time it sways by.
function plantLow({ worldGroup: group, land, seed, sky }, { low, climbing }) {
  const uTime = { value: 0 },
    { shrubBatchMaterial, castMaterial } = createSmallPlants({ seed: seed * 37 + 5, uTime, ...sky?.wind?.uniforms }),
    { uNight, uLampMap, uLampRect, uLampColour } = land.uniforms,
    beds = createPlantBeds({
      material: batch => putUnderLamps(shrubBatchMaterial(batch), { uNight, uLampMap, uLampRect, uLampColour }, ANY_WORLD),
      casts: castMaterial,
      seed,
    });
  // Prepare each kind once while the trees grow on the workers. Keep the single batch for all beds of a reach.
  function* grow() {
    const bedsBelow = [...low, ...greenRows(land.groundAt)];
    for (const { names } of [...bedsBelow, ...climbing]) {
      beds.modelsOf(names);
      yield;
    }
    beds.standRows(group, bedsBelow, { seenTo: 230 });
    yield;
    beds.standRows(group, climbing, { seenTo: 420, foot: 0 }); // a green wall is seen from as far as its house
  }
  return { ready: overFrames(grow()), sway: seconds => (uTime.value = seconds) };
}

// The squares of earth in the paving.
function layPits({ worldGroup: group }, pits, stuff) {
  const faces = new CityFaces();
  for (const place of pits) buildFitting(faces, { ...place, kind: 'pit', ax: 0, az: 1, pick: 0.5 });
  if (faces.faces) group.add(cityMesh(faces, stuff));
}

/**
 * Has the workers grow the trees and paint their leaves, before it is known where each stands.
 *
 * @param {object} world What `createWorld` hands to `build`: its `workers` and the `seed` of it all.
 * @returns {{ leaves: Promise<unknown>, kinds: (() => Promise<object> | object)[] }} For {@link plantCampus}.
 */
export function orderCampusTrees({ workers, seed }) {
  // the leaves are waited for; the bark is asked for as the first tree is drawn, and comes when nothing else is left to do
  paintPlantTexturesBy(workers.pooled() ? what => workers.run('plant texture', what) : null, { fine: true, sharp: 8 });
  leafCardTexture();
  const leaves = plantTexturesPainted(),
    species = Object.values(KINDS).flatMap(({ park }) => park ?? []),
    grown = orderStreetTrees(workers, { species, kinds: PARK_TREES, seed, picture: true }),
    ofPark = async (park, index) => {
      const { near, far, row } = (await grown)[park][index];
      return { near: geometryOfParts(near), far: geometryOfParts(far), row };
    },
    // (a page without workers grows one after another, as they are stood)
    asked = kind => {
      if (!workers.pooled()) return kind;
      const growing = kind();
      growing.catch(() => {}); // (told where it is waited for)
      return () => growing;
    };
  return {
    leaves,
    kinds: FORMS.map(({ name, index }) => {
      const { park, tree, whorls, greens } = KINDS[name];
      return asked(park ? () => ofPark(park, index) : grownTreeKind(workers, tree, { form: index, seed, whorls, greens }));
    }),
  };
}

/**
 * @param {object} world What `createWorld` hands to `build`: the group the trees go into (`worldGroup`), who looks (`camera`), the ground they stand on (`land`),
 *   who takes their pictures (`workers`), the air they stand in (`sky`), the `seed` of it all, and `followLevel` to keep full trees farther away on Ultra.
 * @param {{ trees: Float32Array, pits: object[], low: object[], climbing: object[] }} places What grows where, as `plantedPlaces` tells it (`standing.js` has it).
 * @param {import('three').Material} stuff What the edges of the earth round the trees in the paving are drawn with, as the ground is.
 * @param {ReturnType<typeof orderCampusTrees>} ordered The trees themselves.
 * @param {() => Promise<object[]>} more Orders the trees that are set elsewhere, `{ kind, x, z, size }`, when the campus's own stand.
 * @returns {{ update: (seconds: number) => void, ready: Promise<number> }}
 */
export function plantCampus(world, places, stuff, { leaves, kinds }, more) {
  const { worldGroup: parent, camera, land, workers, sky, seed, followLevel } = world,
    { ready, sway } = plantLow(world, places),
    { material, update } = createTreeMaterial({ wind: sky.wind });
  layPits(world, places.pits, stuff);
  const trees = standPlaceTrees(
    {
      ...{ heightAt: land.bareAt, trees: [], tiles: [{ index: 0 }] },
      treesOf: async () => (await leaves, places.trees),
      later: async () => [treeRows(await more(), seed)],
    },
    {
      ...{ parent, camera, seed, workers, sun: () => sky.sun },
      material: putPlantsUnderLamps(material, land.uniforms),
      kinds,
      reach: { whole: 60, light: 150 },
    },
  );
  followLevel({}, ({ reach }) => trees.setReach(reach));
  return {
    ready: Promise.all([trees.ready, ready]).then(([count]) => count),
    update(seconds) {
      update(seconds);
      trees.update();
      sway(seconds);
    },
  };
}

/**
 * Share one reading of the crowns between the land, the outdoor batches and the street furniture.
 * @param {object} land The campus ground.
 * @param {object} places Tree rows of the campus.
 * @param {CityFaces[]} lots Walls, fences and sports grounds before batching.
 * @returns {Function} The sky seen from the fittings put up next.
 */
export function shadeCampus(land, places, lots) {
  return shadeUnderTrees(land, {
    lots,
    trees: places.trees,
    heightAt: land.bareAt,
    crowns: FORMS.map(({ name, index }) => {
      const { park, tree } = KINDS[name],
        kind = park ? PARK_TREES[park] : TREE_KINDS[tree];
      return kind.forms[index].crown ?? kind.species.crown;
    }),
  });
}
