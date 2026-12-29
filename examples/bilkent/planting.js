/**
 * What grows on the campus: the black pines of the map's woods, the blue spruces and cedars between the square and the road, the maples and lindens along the promenade,
 * planes before A and crimson maples behind the pool.
 * @module
 */
import { insideFootprints } from 'roamwright/geometry/ground/point-buckets.js';
import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';
import { geometryOfParts } from 'roamwright/geometry/plants/foliage.js';
import { PARK_TREES, treeForms } from 'roamwright/geometry/plants/park-tree-kinds.js';
import { orderStreetTrees } from 'roamwright/geometry/plants/street-tree-kinds.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { standPlaceTrees } from 'roamwright/rendering/plants/place-trees.js';
import { createTreeMaterial } from 'roamwright/rendering/plants/tree-material.js';
import { putPlantsUnderLamps } from 'roamwright/rendering/light/lamp-light.js';
import { leafCardTexture, paintPlantTexturesBy, plantTexturesPainted } from 'roamwright/rendering/materials/plant-textures.js';
import { STOPS } from './stops.js';
import { SAPLINGS } from './center/library-bed.js';
import { hillTrees } from './center/hill-trees.js';
import { treesAround } from './country.js';
import { LOT_TREES } from './roads.js';
import { BEDS, WOODS } from './data/map.js';

/** Every tree that stands here: each form of each kind, in the order their places are dealt by. */
const { forms: FORMS, pick: formOf } = treeForms(),
  APART = 5.6, // metres between the trees of a wood
  FAR = 500; // metres from the middle past which no tree is set by itself

// What stands in a bed or a wood: the kinds that mix there, metres between them, and how tall, times a common tree.
const STANDS = [
  {
    beds: ['-58,-21', '-10,-50', '21,-41'],
    kinds: ['blueSpruce', 'cedar', 'blackPine', 'blueSpruce', 'birch'],
    apart: 5.6,
    size: [0.7, 1.05],
  },
  {
    beds: ['-17,236', '-15,173', '-23,301'],
    kinds: ['maple', 'linden', 'maple', 'ash', 'blueSpruce', 'birch'],
    apart: 6.6,
    size: [0.75, 1.05],
  },
  // the junipers that lie over the rims of the beds, and the bushes along the promenade
  { beds: ['-58,-21', '-10,-50', '21,-41'], kinds: ['juniper'], apart: 2.3, size: [0.8, 1.2] },
  { beds: ['-17,236', '-15,173', '-23,301', '11,154'], kinds: ['privet', 'privet', 'juniper'], apart: 3.6, size: [0.8, 1.15] },
  { beds: ['11,154', '-62,115', '14,42', '79,-38'], kinds: ['maple', 'linden', 'plane', 'ash'], apart: 7.8, size: [0.75, 1.05] },
];

/** Single trees, `x,z` each: four crimson maples behind the pool, purple plums along the planted walk, planes before A, maples and lindens on the library's lawn. */
const SINGLES = {
  crimson: ['-40.6,51 -37,43.8 -24.4,43.6 -20.6,50.8', 0.95],
  plum: ['-40.8,72 -41,88 -24,71 -23.6,89', 0.95],
  poplar: ['88,-96 96,-98 101,-108 80,-90', 0.8],
  plane: ['-10.6,79 -10.8,86 -11,93 -12.4,104 -12.6,109', 0.8],
  maple: ['24,-88 60,-84 82,-81', 0.95],
  linden: ['31,-91.5 70,-79 92,-84', 0.85],
  blueSpruce: ['-61,20 -60,29 52,-150 7,-107', 0.95],
};

// Allow for the low, spreading boughs of maples and conifers on both sides of a shelter.
const BOUGH_REACH = 2.8,
  fullBoughs = new Set(['blackPine', 'cedar', 'blueSpruce', 'maple']),
  nearShelter = insideFootprints(
    STOPS.flatMap(({ shelters }) =>
      shelters.map(({ x, z, nx, nz, form }) =>
        rectangleCorners(x, z, form.long + 2 * BOUGH_REACH, form.deep + 2 * BOUGH_REACH, Math.atan2(nx, nz)),
      ),
    ),
  );

const middleOf = points => points.reduce(([x, z], point) => [x + point[0] / points.length, z + point[1] / points.length], [0, 0]);

function* spread(points, apart, random) {
  const xs = points.map(point => point[0]),
    zs = points.map(point => point[1]);
  for (let x = Math.max(-FAR, Math.min(...xs)); x < Math.min(FAR, Math.max(...xs)); x += apart)
    for (let z = Math.max(-FAR, Math.min(...zs)); z < Math.min(FAR, Math.max(...zs)); z += apart) {
      const [px, pz] = [x + random() * apart * 0.9, z + random() * apart * 0.9];
      if (insidePolygon(points, px, pz)) yield [px, pz];
    }
}

/**
 * Where every tree stands.
 *
 * @param {(x: number, z: number) => boolean} isOpen Whether a tree may stand there. @param {number} seed
 * @returns {Float32Array} `x, 0, z`, the size and the kind's share, five numbers a tree.
 */
export function treePlaces(isOpen, seed) {
  const random = mulberry32(seed * 7 + 3), // where they stand: the same whatever is open
    pick = mulberry32(seed * 11 + 5), // which they are
    numbers = [],
    set = (name, x, z, size) => {
      const form = formOf(name, pick());
      if (!fullBoughs.has(name) || !nearShelter(x, z)) numbers.push(x, 0, z, size, form);
    },
    beds = BEDS.map(readMapLine).map(points => ({ points, middle: middleOf(points) }));
  for (const { beds: wanted, kinds, apart, size } of STANDS)
    for (const place of wanted) {
      const [x, z] = place.split(',').map(Number),
        near = ({ middle }) => Math.hypot(middle[0] - x, middle[1] - z),
        { points } = beds.reduce((best, bed) => (near(bed) < near(best) ? bed : best));
      for (const [px, pz] of spread(points, apart, random))
        if (isOpen(px, pz)) set(kinds[Math.floor(pick() * kinds.length)], px, pz, size[0] + (size[1] - size[0]) * pick());
    }
  for (const wood of WOODS)
    for (const [x, z] of spread(readMapLine(wood), APART, random))
      if (random() < 0.8 && isOpen(x, z))
        set(pick() < 0.7 ? 'blackPine' : pick() < 0.5 ? 'ash' : pick() < 0.6 ? 'poplar' : 'cedar', x, z, 0.65 + 0.4 * pick());
  for (const [name, [line, size]] of Object.entries(SINGLES))
    for (const [x, z] of readMapLine(line)) set(name, x, z, size * (0.9 + 0.2 * pick()));
  for (const { x, z } of LOT_TREES) set(pick() < 0.6 ? 'maple' : 'ash', x, z, 0.42 + 0.16 * pick());
  for (const { x, z, isPlanted, size } of treesAround()) set(isPlanted ? 'blackPine' : pick() < 0.7 ? 'ash' : 'maple', x, z, size);
  // Two ash trees shade the uphill stop, beyond the ends of the barrel roof.
  set('ash', 5.15, -228.4, 0.84);
  set('ash', 5.4, -219.55, 0.79);
  for (const { kind, x, z, size } of hillTrees(numbers, isOpen)) set(kind, x, z, size);
  for (const { kind, x, z, size } of SAPLINGS) set(kind, x, z, size);
  return Float32Array.from(numbers);
}

/**
 * @param {object} world What `createWorld` hands to `build`: the group the trees go into (`worldGroup`), who looks (`camera`), the ground they stand on (`land`),
 *   who takes their pictures (`workers`), the air they stand in (`sky`), the `seed` of it all, and `followLevel` to keep full trees farther away on Ultra.
 * @param {(x: number, z: number) => boolean} isOpen Whether a tree may stand there.
 * @returns {{ update: (seconds: number) => void, ready: Promise<number> }}
 */
export function plantCampus({ worldGroup: parent, camera, land, workers, sky, seed, followLevel }, isOpen) {
  // the leaves are waited for; the bark is asked for as the first tree is drawn, and comes when nothing else is left to do
  paintPlantTexturesBy(workers.pooled() ? what => workers.run('plant texture', what) : null, { fine: true, sharp: 8 });
  leafCardTexture();
  const leaves = plantTexturesPainted();
  const { material, update } = createTreeMaterial({ wind: sky.wind });
  let standing = null;
  async function stand() {
    const grown = await orderStreetTrees(workers, { species: Object.keys(PARK_TREES), kinds: PARK_TREES, seed, picture: true });
    standing = standPlaceTrees(
      { heightAt: land.bareAt, trees: [], tiles: [{ index: 0 }], treesOf: async () => (await leaves, treePlaces(isOpen, seed)) },
      {
        ...{ parent, camera, seed },
        material: putPlantsUnderLamps(material, land.uniforms),
        kinds: FORMS.map(({ name, index }) => () => {
          const { near, far, row } = grown[name][index];
          return { near: geometryOfParts(near), far: geometryOfParts(far), row };
        }),
        reach: { whole: 60, light: 150 },
        workers,
      },
    );
    followLevel({}, ({ reach }) => standing.setReach(reach));
    return standing.ready;
  }
  return {
    ready: stand(),
    update(seconds) {
      update(seconds);
      standing?.update();
    },
  };
}
