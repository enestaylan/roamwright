/**
 * What grows on the campus: the woods of the map, the spruces and pines between the square and the road, the maples of the terrace and the promenade.
 * @module
 */
import * as THREE from 'three';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { putPlantsUnderLamps } from 'roamwright/rendering/light/lamp-light.js';
import { leafCardCutout } from 'roamwright/rendering/materials/leaf-card-texture.js';
import { leafCardTexture, paintPlantTexturesBy, plantTexturesPainted } from 'roamwright/rendering/materials/plant-textures.js';
import { grownTreeKind, standPlaceTrees } from 'roamwright/rendering/plants/place-trees.js';
import { treesAround } from './country.js';
import { BEDS, WOODS } from './data/map.js';
import { LOT_TREES } from './roads.js';
import { gardenTrees } from './staff-quarter.js';

/** The kinds, by the engine's name for the tree, how many of its forms stand here, and the colours of its leaves where they are its own. */
const KINDS = {
    blueSpruce: { forms: 3 },
    spruce: { forms: 2 },
    blackPine: { forms: 3 },
    cedar: { forms: 2 },
    ash: { forms: 3 },
    maple: { forms: 3 },
    copper: { tree: 'maple', forms: 3, greens: [0x7d3034, 0x853536, 0x752c31, 0x883a37, 0x702a30] },
    cypress: {
      forms: 1,
      whorls: { foot: 0.28, reach: 3.65, pitch: [0.38, 1.02], profile: [0.84, 1, 0.92, 0.74, 0.55, 0.36, 0.1] },
      greens: [0x6e763a, 0x898c4d, 0x555e30, 0x757e41, 0x626b34],
    },
  },
  // each form of each kind is grown once and stands many times
  GROWN = Object.entries(KINDS).flatMap(([name, { tree = name, forms, ...settings }]) =>
    Array.from({ length: forms }, (_, form) => ({ name, tree, form, settings })),
  ),
  APART = 6.2, // metres between the trees of a wood
  FAR = { x: 500, north: 670, south: 500 }; // metres from the middle past which no tree is set by itself

// What stands in a bed or a wood: the kinds that mix there, metres between them, and how tall, times a common tree.
const STANDS = [
  {
    beds: ['-58,-21', '-10,-50', '21,-41'],
    kinds: ['blueSpruce', 'cedar', 'blackPine', 'blueSpruce', 'spruce'],
    apart: 5.2,
    size: [0.8, 1.15],
  },
  { beds: ['-17,236', '-15,173', '-23,301'], kinds: ['maple', 'maple', 'blackPine', 'ash'], apart: 7, size: [0.5, 0.75] },
  { beds: ['11,154', '-62,115', '14,42', '79,-38'], kinds: ['maple', 'ash', 'blueSpruce'], apart: 8.5, size: [0.5, 0.8] },
];

/** Single trees, `x,z` each: four copper maples behind the pool, more along the planted walk, a row of maples before A. */
const SINGLES = {
  copper: ['-40.6,51 -37,43.8 -24.4,43.6 -20.6,50.8 -40.8,72 -41,88 -24,71 -23.6,89', 0.62],
  maple: ['-10.6,79 -10.8,86 -11,93 -12.4,104 -12.6,109 24,-88 31,-91.5 60,-84 70,-79 82,-81 92,-84', 0.56],
  blueSpruce: ['-61,20 -60,29 52,-150 7,-107', 0.85],
};

// what the woods west of the square and round the campus are of: mostly pines, ash and cedar among them
const woodKind = share => (share < 0.52 ? 'blackPine' : share < 0.74 ? 'ash' : share < 0.86 ? 'cedar' : 'spruce');

const middleOf = points => points.reduce(([x, z], point) => [x + point[0] / points.length, z + point[1] / points.length], [0, 0]);

function* spread(points, apart, random) {
  const xs = points.map(point => point[0]),
    zs = points.map(point => point[1]);
  for (let x = Math.max(-FAR.x, Math.min(...xs)); x < Math.min(FAR.x, Math.max(...xs)); x += apart)
    for (let z = Math.max(-FAR.north, Math.min(...zs)); z < Math.min(FAR.south, Math.max(...zs)); z += apart) {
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
  const random = mulberry32(seed * 7 + 3),
    numbers = [],
    set = (name, x, z, size) => {
      const own = GROWN.flatMap((kind, i) => (kind.name === name ? [i] : []));
      numbers.push(x, 0, z, size, (own[Math.floor(random() * own.length)] + 0.5) / GROWN.length);
    },
    beds = BEDS.map(readMapLine).map(points => ({ points, middle: middleOf(points) }));
  for (const { beds: wanted, kinds, apart, size } of STANDS)
    for (const place of wanted) {
      const [x, z] = place.split(',').map(Number),
        near = ({ middle }) => Math.hypot(middle[0] - x, middle[1] - z),
        { points } = beds.reduce((best, bed) => (near(bed) < near(best) ? bed : best));
      for (const [px, pz] of spread(points, apart, random))
        if (isOpen(px, pz)) set(kinds[Math.floor(random() * kinds.length)], px, pz, size[0] + (size[1] - size[0]) * random());
    }
  for (const wood of WOODS)
    for (const [x, z] of spread(readMapLine(wood), APART, random))
      if (random() < 0.8 && isOpen(x, z)) set(woodKind(random()), x, z, 0.65 + 0.55 * random());
  for (const [name, [line, size]] of Object.entries(SINGLES))
    for (const [x, z] of readMapLine(line)) set(name, x, z, size * (0.9 + 0.2 * random()));
  for (const { x, z } of LOT_TREES) set(random() < 0.6 ? 'maple' : 'ash', x, z, 0.42 + 0.16 * random());
  for (const { kind, x, z, size } of gardenTrees()) if (isOpen(x, z)) set(kind, x, z, size);
  for (const { x, z, isPlanted, size } of treesAround()) set(isPlanted ? 'blackPine' : random() < 0.7 ? 'ash' : 'maple', x, z, size);
  set('cypress', 123.56, -432.39, 0.41);
  set('cypress', 117.33, -426.91, 0.57);
  // Broad crowns behind the kerb and down the bank opposite the market (north/23, 26).
  for (const [x, z] of readMapLine(
    '206.9,-411.6 211.5,-411.1 215.1,-407.9 223.4,-404 222,-398 225.5,-393.6 224,-389 221,-385 224.4,-379.7 221,-373.4 222.5,-366.5',
  ))
    if (isOpen(x, z)) set(random() < 0.7 ? 'ash' : 'maple', x, z, 0.77 + random() * 0.36);
  return Float32Array.from(numbers);
}

/**
 * @param {object} world What `createWorld` hands to `build`: the group the trees go into (`worldGroup`), who looks (`camera`), the ground they stand on (`land`),
 *   who takes their pictures (`workers`), and the `seed` of it all.
 * @param {(x: number, z: number) => boolean} isOpen Whether a tree may stand there.
 * @returns {{ update: () => void, ready: Promise<number> }}
 */
export function plantCampus({ worldGroup: parent, camera, land, workers, seed }, isOpen) {
  // the leaves are waited for; the bark is asked for as the first tree is drawn, and comes when nothing else is left to do
  paintPlantTexturesBy(workers.pooled() ? what => workers.run('plant texture', what) : null, { fine: true, sharp: 8 });
  leafCardTexture();
  const leaves = plantTexturesPainted();
  return standPlaceTrees(
    { heightAt: land.bareAt, trees: [], tiles: [{ index: 0 }], treesOf: async () => (await leaves, treePlaces(isOpen, seed)) },
    {
      ...{ parent, camera, seed },
      kinds: GROWN.map(({ tree, form, settings }) => grownTreeKind(workers, tree, { form, seed, ...settings })),
      material: putPlantsUnderLamps(
        leafCardCutout(
          new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }),
          { sky: 0.3, sun: 0.2, glow: 0.25 }, // held low, or needles against the sun go white
          { bark: true, bias: -0.5 },
        ),
        land.uniforms,
      ),
      reach: { whole: 60, light: 150 },
    },
  );
}
