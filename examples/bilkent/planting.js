/**
 * What grows on the campus: the woods of the map, the spruces and pines between the square and the road, the maples of the terrace and the promenade.
 * @module
 */
import * as THREE from 'three';
import { partsGeometry } from 'roamwright/geometry/plants/foliage.js';
import { createPlantTints } from 'roamwright/geometry/plants/plant-tints.js';
import { createTrees } from 'roamwright/geometry/plants/plant-trees.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { leafCardCutout } from 'roamwright/rendering/materials/leaf-card-texture.js';
import { standPlaceTrees } from 'roamwright/rendering/plants/place-trees.js';
import { BEDS, WOODS } from './data/map.js';

/** The kinds, by the engine's name for the tree and how its leaves are tinted: red, green and blue times as much. */
const KINDS = {
    spruce: { tree: 'conifer', tint: [0.9, 1.02, 1.12] },
    pine: { tree: 'pine', tint: [0.8, 0.86, 0.84] },
    cedar: { tree: 'cedar', tint: [0.95, 1.02, 1.08] },
    maple: { tree: 'broadleaf', tint: [1.02, 1.08, 0.9] },
    copper: { tree: 'broadleaf', tint: [2.7, 0.62, 0.95] },
    ash: { tree: 'broadleaf', tint: [0.92, 0.98, 0.86] },
  },
  NAMES = Object.keys(KINDS),
  APART = 6.2, // metres between the trees of a wood
  FAR = 500; // metres from the middle past which no tree is set by itself

// What stands in a bed or a wood: the kinds that mix there, metres between them, and how tall, times a common tree.
const STANDS = [
  { beds: ['-58,-21', '-10,-50', '21,-41'], kinds: ['spruce', 'cedar', 'pine', 'spruce'], apart: 5.2, size: [0.8, 1.25] },
  { beds: ['-17,236', '-15,173', '-23,301'], kinds: ['maple', 'maple', 'pine', 'ash'], apart: 7, size: [0.5, 0.75] },
  { beds: ['11,154', '-62,115', '14,42', '79,-38'], kinds: ['maple', 'ash', 'spruce'], apart: 8.5, size: [0.5, 0.8] },
];

/** Single trees, `x,z` each: four copper maples behind the pool, more along the planted walk, a row of maples before A. */
const SINGLES = {
  copper: ['-40.6,51 -37,43.8 -24.4,43.6 -20.6,50.8 -40.8,72 -41,88 -24,71 -23.6,89', 0.62],
  maple: ['-10.6,79 -10.8,86 -11,93 -12.4,104 -12.6,109 24,-88 31,-91.5 60,-84 70,-79 82,-81 92,-84', 0.56],
  spruce: ['-61,20 -60,29 52,-150 7,-107', 0.8],
};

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
  const random = mulberry32(seed * 7 + 3),
    numbers = [],
    set = (name, x, z, size) => numbers.push(x, 0, z, size, (NAMES.indexOf(name) + 0.5) / NAMES.length),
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
      if (random() < 0.8 && isOpen(x, z)) set(random() < 0.62 ? 'pine' : random() < 0.5 ? 'ash' : 'cedar', x, z, 0.6 + 0.6 * random());
  for (const [name, [line, size]] of Object.entries(SINGLES))
    for (const [x, z] of readMapLine(line)) set(name, x, z, size * (0.9 + 0.2 * random()));
  return Float32Array.from(numbers);
}

function tinted(part, tint) {
  const geometry = partsGeometry(part),
    { color, aLeaf } = geometry.attributes;
  if (color && aLeaf)
    for (let i = 0; i < color.count; i++)
      if (aLeaf.getX(i) > 0) color.setXYZ(i, color.getX(i) * tint[0], color.getY(i) * tint[1], color.getZ(i) * tint[2]);
  return geometry;
}

/**
 * @param {object} world What `createWorld` hands to `build`: the group the trees go into (`worldGroup`), who looks (`camera`), the ground they stand on (`land`),
 *   where the visitor goes about (`spaces`), who takes their pictures (`workers`), and the `seed` of it all.
 * @param {(x: number, z: number) => boolean} isOpen Whether a tree may stand there.
 * @returns {{ update: () => void, ready: Promise<number> }}
 */
export function plantCampus({ worldGroup: parent, camera, land, spaces, workers, seed }, isOpen) {
  const noise = createNoise(seed),
    hash = createHash(seed),
    trees = createTrees({ hash, ...createPlantTints({ vnoise: noise.vnoise, hash }), seed }),
    picture = far => {
      const { position, normal, color, aLeaf } = far.attributes,
        arrays = Object.fromEntries(
          Object.entries({ position, normal, color, aLeaf }).flatMap(([name, held]) => (held ? [[name, held.array]] : [])),
        );
      return workers.run('tree picture', { geometry: { ...arrays, index: far.index?.array ?? null } });
    };
  return standPlaceTrees(
    { heightAt: land.groundAt, trees: [], tiles: [{ index: 0 }], treesOf: async () => treePlaces(isOpen, seed) },
    {
      ...{ parent, camera, seed, crowns: spaces.crowns },
      kinds: NAMES.map(name => () => {
        const { tree, tint } = KINDS[name],
          { near, far } = trees[tree](NAMES.indexOf(name) % 2);
        return { near: tinted(near, tint), far: tinted(far, tint) };
      }),
      material: leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide })),
      reach: { whole: 60, light: 150 },
      ...(workers?.pooled() && { bakeRow: picture }),
    },
  );
}
