/**
 * What grows on the campus: rows, belts and hedges along its roads and walks, the woods of the map, trees on its greens, shrubs at its walls. What stands where is told in
 * `data/planting.js`; the engine's rule (`plantWays`) sets it out.
 * @module
 */
import * as THREE from 'three';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { PointBuckets } from 'roamwright/geometry/ground/point-buckets.js';
import { plantWays } from 'roamwright/geometry/plants/planted-ways.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { insidePolygon, polygonArea, polygonCentre } from 'roamwright/math/plane/polygon.js';
import { ANY_WORLD, putPlantsUnderLamps, putUnderLamps } from 'roamwright/rendering/light/lamp-light.js';
import { leafCardCutout } from 'roamwright/rendering/materials/leaf-card-texture.js';
import { leafCardTexture, paintPlantTexturesBy, plantTexturesPainted } from 'roamwright/rendering/materials/plant-textures.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { grownTreeKind, standPlaceTrees } from 'roamwright/rendering/plants/place-trees.js';
import { treesAround } from './country.js';
import { HOUSES } from './data/houses.js';
import { BEDS, LAWNS, PATHS, WOODS } from './data/map.js';
import {
  BY_WALLS,
  GREENS,
  KINDS,
  LOT_KINDS,
  LOW,
  LOW_BY_ROADS,
  LOW_BY_WALKS,
  SINGLES,
  STANDS,
  TREES_BY_ROADS,
  TREES_BY_WALKS,
  WOOD,
} from './data/planting.js';
import { PRECINCT } from './levels.js';
import { ROUND_ROADS } from './outskirts.js';
import { views } from './place.js';
import { classOf } from './road-looks.js';
import { LOT_TREES } from './roads.js';

// each form of each kind is grown once and stands many times
const GROWN = Object.entries(KINDS).flatMap(([name, { tree = name, forms, greens }]) =>
    Array.from({ length: forms }, (_, form) => ({ name, tree, form, greens })),
  ),
  ownOf = Object.fromEntries(Object.keys(KINDS).map(name => [name, GROWN.flatMap((kind, i) => (kind.name === name ? [i] : []))])),
  FAR = 500, // metres from the middle past which no tree is set by itself
  SEEN = 640, // and within which the roads are planted
  GREEN = { x0: -290, x1: 330, z0: -450, z1: 480 }, // the campus's greens
  CLUMP = 27, // metres of a clump of one mixture
  CROWN = 2.7, // metres from a wall within which no tree stands
  ROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);

const isNear = line => line.some(([x, z]) => Math.hypot(x + 30, z - 60) < SEEN),
  roads = ROUND_ROADS.filter(road => classOf(road) && isNear(road.line)),
  walks = PATHS.map(({ line, ...row }) => ({ ...row, line: readMapLine(line) })).filter(({ line, width }) => width >= 1.6 && isNear(line)),
  outlines = HOUSES.map(({ line }) => readMapLine(line)),
  // the walls of a house as a way round it, what grows there outside it
  round = outlines.map(points => {
    const line = polygonArea(points) < 0 ? [...points].reverse() : points;
    return { line: [...line, line[0]], width: 0 };
  });

const isClearOf = field => (x, z, away) => field(x, z) < 0 && ROUND.every(([dx, dz]) => field(x + dx * away, z + dz * away) < 0);

function* spread(points, apart, random) {
  const xs = points.map(point => point[0]),
    zs = points.map(point => point[1]);
  for (let x = Math.max(-FAR, Math.min(...xs)); x < Math.min(FAR, Math.max(...xs)); x += apart)
    for (let z = Math.max(-FAR, Math.min(...zs)); z < Math.min(FAR, Math.max(...zs)); z += apart) {
      const [px, pz] = [x + random() * apart * 0.9, z + random() * apart * 0.9];
      if (insidePolygon(points, px, pz)) yield [px, pz];
    }
}

// What nothing tall grows in: the line from where one looks to what one looks at, wider the farther.
const LINES = views.flatMap(({ eye: [x, , z], look: [lx, , lz] }) => {
  const long = Math.hypot(lx - x, lz - z);
  return Array.from({ length: Math.ceil(Math.min(long, 60) / 3) + 1 }, (_, i) => {
    const share = Math.min(1, (i * 3) / long);
    return { x: x + (lx - x) * share, z: z + (lz - z) * share, r: 2.5 + i * 0.35 };
  });
});

/**
 * Where every tree stands.
 *
 * @param {(x: number, z: number) => boolean} isOpen Whether a tree may stand there. @param {number} seed
 * @param {{ x: number, z: number, r: number }[]} [clear=[]] What none grows near: lamps, signs, doors, crossings.
 * @returns {Float32Array} `x, 0, z`, the size and the kind's share, five numbers a tree.
 */
export function treePlaces(isOpen, seed, clear = []) {
  const random = mulberry32(seed * 7 + 3),
    { vnoise } = createNoise(seed + 71),
    hash = createHash(seed + 5),
    numbers = [],
    set = (name, x, z, size) => numbers.push(x, 0, z, size, (ownOf[name][Math.floor(random() * ownOf[name].length)] + 0.5) / GROWN.length),
    isOffWalls = isClearOf(createOutlineField(outlines)),
    // on open ground on every side, so that no trunk stands at the very edge of the paving
    isFree = (x, z) => isOpen(x, z) && ROUND.every(([dx, dz], i) => i % 2 || isOpen(x + dx * 0.8, z + dz * 0.8)) && isOffWalls(x, z, CROWN),
    // the mixture of the clump a place lies in, whose border wanders
    ofClump = (x, z, clumps) => {
      const [i, j] = [Math.floor((x + 22 * vnoise(x / 19, z / 19, 3)) / CLUMP), Math.floor((z + 22 * vnoise(x / 19, z / 19, 7)) / CLUMP)];
      const kinds = clumps[Math.floor(hash(i, j, 11) * clumps.length)];
      return kinds[Math.floor(random() * kinds.length)];
    },
    sized = ([least, most]) => least + (most - least) * random(),
    beds = BEDS.map(readMapLine).map(points => ({ points, middle: polygonCentre(points) }));
  // what the photographs show one by one, and the square's beds, stand first: all else is planted round them
  for (const [name, [line, size]] of Object.entries(SINGLES))
    for (const [x, z] of readMapLine(line)) set(name, x, z, size * (0.9 + 0.2 * random()));
  for (const { beds: wanted, kinds, apart, size } of STANDS)
    for (const place of wanted) {
      const [x, z] = place.split(',').map(Number),
        near = ({ middle }) => Math.hypot(middle[0] - x, middle[1] - z),
        { points } = beds.reduce((best, bed) => (near(bed) < near(best) ? bed : best));
      for (const [px, pz] of spread(points, apart, random))
        if (isOpen(px, pz)) set(kinds[Math.floor(random() * kinds.length)], px, pz, sized(size));
    }
  for (const { x, z } of LOT_TREES) set(LOT_KINDS[Math.floor(random() * LOT_KINDS.length)], x, z, 0.46 + 0.2 * random());
  const standing = [];
  for (let i = 0; i < numbers.length; i += 5) standing.push({ x: numbers[i], z: numbers[i + 2], r: 4.5 });
  const along = plantWays({
    ways: [
      ...roads.map(road => ({ ...road, plants: TREES_BY_ROADS[classOf(road)] })),
      ...walks.map(walk => ({ ...walk, plants: TREES_BY_WALKS })),
      ...round.map(way => ({ ...way, plants: BY_WALLS.trees })),
    ],
    ...{ isFree, seed, clear: [...clear, ...LINES, ...standing] },
  });
  for (const { x, z, kind, size } of along) set(kind, x, z, size);
  // the woods and the greens fill what is left
  const stood = [...standing, ...along],
    stems = new PointBuckets(stood, 8),
    kept = new PointBuckets([...clear, ...LINES], 8, ({ r }) => r),
    isBy = (one, x, z, away) => Math.hypot(one.x - x, one.z - z) < away,
    lawns = createOutlineField([...LAWNS, ...WOODS].map(readMapLine), { cell: 60 }),
    fill = (x, z, { size, clumps }, room) => {
      if (stems.some(x, z, room, one => isBy(one, x, z, room)) || kept.some(x, z, 0, one => isBy(one, x, z, one.r), true)) return;
      if (!isFree(x, z)) return;
      stood.push({ x, z });
      set(ofClump(x, z, clumps), x, z, sized(size));
    };
  for (const wood of WOODS)
    for (const [x, z] of spread(readMapLine(wood), WOOD.apart, random)) if (random() < WOOD.chance) fill(x, z, WOOD, 3);
  const { x0, x1, z0, z1 } = GREEN,
    corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; // prettier-ignore
  for (const [x, z] of spread(corners, GREENS.apart, random)) {
    if (random() > GREENS.chance || lawns(x, z) >= 0 || insidePolygon(PRECINCT, x, z)) continue;
    const isDry = x > 150 || x < -200;
    fill(x, z, isDry ? { ...GREENS, clumps: GREENS.dry } : GREENS, 6);
  }
  for (const { x, z, isPlanted, size } of treesAround()) set(isPlanted ? 'blackPine' : random() < 0.7 ? 'ash' : 'maple', x, z, size);
  return Float32Array.from(numbers);
}

/**
 * Where the hedges, the shrubs and the rough grass stand.
 *
 * @param {(x: number, z: number) => boolean} isOpen @param {number} seed @param {{ x: number, z: number, r: number }[]} [clear=[]] As {@link treePlaces} takes them.
 * @returns {{ x: number, z: number, kind: string, size: number, turn: number }[]} `kind` a name of `LOW`.
 */
export function lowPlaces(isOpen, seed, clear = []) {
  const inHouse = createOutlineField(outlines);
  return plantWays({
    ways: [
      ...round.map(way => ({ ...way, plants: BY_WALLS.low })),
      ...roads.map(road => ({ ...road, plants: LOW_BY_ROADS[classOf(road)] })),
      ...walks.map(walk => ({ ...walk, plants: LOW_BY_WALKS })),
    ],
    isFree: (x, z, kind) => {
      const away = LOW[kind].room ?? 0.7;
      return isOpen(x, z) && ROUND.every(([dx, dz], i) => i % 2 || isOpen(x + dx * away, z + dz * away)) && inHouse(x, z) < 0;
    },
    ...{ seed: seed + 1, clear: [...clear.map(({ x, z, r }) => ({ x, z, r: Math.max(0.6, r - 1.2) })), ...LINES] },
  });
}

// The low ones as `createPlantBeds` stands them, one bed for each of the engine's plants.
function plantLow({ worldGroup: group, land, seed, sky }, places) {
  const beds = new Map(),
    random = mulberry32(seed + 77);
  for (const { x, z, kind, size, turn } of places) {
    const { plant, size: own, tones } = LOW[kind],
      shade = tones ? tones[Math.floor(random() * tones.length)] : 0.88 + 0.24 * random();
    if (!beds.has(plant)) beds.set(plant, { names: tones ? [plant] : [plant, plant], rows: [] });
    beds.get(plant).rows.push([x, land.groundAt(x, z), z, own * size, turn, shade]);
  }
  const uTime = { value: 0 },
    { shrubBatchMaterial, castMaterial } = createSmallPlants({ seed: seed * 37 + 5, uTime, ...sky?.wind?.uniforms }),
    { uNight, uLampMap, uLampRect, uLampColour } = land.uniforms;
  createPlantBeds({
    material: batch => putUnderLamps(shrubBatchMaterial(batch), { uNight, uLampMap, uLampRect, uLampColour }, ANY_WORLD),
    casts: castMaterial,
    seed,
  }).standRows(group, [...beds.values()], { seenTo: 230 });
  return seconds => (uTime.value += seconds);
}

/**
 * @param {object} world What `createWorld` hands to `build`: the group the trees go into (`worldGroup`), who looks (`camera`), the ground they stand on (`land`),
 *   who takes their pictures (`workers`), and the `seed` of it all.
 * @param {(x: number, z: number) => boolean} isOpen Whether a tree may stand there.
 * @param {{ x: number, z: number, r: number }[]} clear What nothing grows near.
 * @returns {{ update: (seconds: number) => void, ready: Promise<number> }}
 */
export function plantCampus(world, isOpen, clear) {
  const { worldGroup: parent, camera, land, workers, seed } = world,
    sway = plantLow(world, lowPlaces(isOpen, seed, clear));
  // the leaves are waited for; the bark is asked for as the first tree is drawn, and comes when nothing else is left to do
  paintPlantTexturesBy(workers.pooled() ? what => workers.run('plant texture', what) : null, { fine: true, sharp: 8 });
  leafCardTexture();
  const leaves = plantTexturesPainted(),
    trees = standPlaceTrees(
      { heightAt: land.bareAt, trees: [], tiles: [{ index: 0 }], treesOf: async () => (await leaves, treePlaces(isOpen, seed, clear)) },
      {
        ...{ parent, camera, seed },
        kinds: GROWN.map(({ tree, form, greens }) => grownTreeKind(workers, tree, { form, seed, ...(greens && { greens }) })),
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
  return {
    ready: trees.ready,
    update(seconds) {
      trees.update();
      sway(seconds);
    },
  };
}
