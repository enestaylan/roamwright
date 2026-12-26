/**
 * The camps and villages page: tents, huts and longhouses, each with the people and gear that belong to it.
 * @module
 */

import * as THREE from 'three';
import {
  GeometryBuilder,
  addFlame,
  buildArmyCamp,
  buildCampRampart,
  buildPicketLine,
  buildRibbedTent,
  buildRingCamp,
  buildWagonCamp,
  createCampPart,
  createCrowdSystem,
  createDaylightSky,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  createSpaces,
  createSpotFrame,
  createTownFields,
  layHamlet,
  mulberry32,
  routeCampLooks,
  scatterTrees,
  scatterTussocks,
  stakeInstances,
} from 'roamwright';
import { horseGeometry } from 'roamwright/geometry/animals/animal-horse-body.js';
import { createHeightfieldMesh } from 'roamwright/geometry/land/heightfield.js';
import { C, TRS } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createStoneTreeProps } from 'roamwright/geometry/props/prop-stone-trees.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { createWind } from 'roamwright/motion/weather/wind.js';
import { initExample } from './stage.js';
import { LONGHOUSE_VILLAGE, buildLonghouseVillage } from './camps-longhouse.js';
import { LOST_HOUSE, OLD_QUARRY, SHELTER_LANE, buildLostHouse, buildOldQuarry, buildShelterLane } from './camps-shelters.js';

const {
  canvas,
  renderer,
  camera,
  scene,
  worldGroup,
  seed,
  random: rng,
  noise,
  hash,
  shapes,
} = initExample({
  seed: 42,
  fov: 42,
});

// Anchors for the three valley settlements (metres): tent city on the plain, highland village on the upper bench,
// and a circular nomad camp on the north-west meadow.
const CITY = { x: -24, z: 30, turn: 0.24, width: 112, depth: 92 };
const VILLAGE = { x: 112, z: -76, way: -0.32 };
const RING = { x: -132, z: -88 };

// Gently graded valley plain rising toward wooded conifer hills in the north-east and a rocky stream bench.
function groundAt(x, z) {
  const cityFlat = 1 - sstep(52, 92, Math.hypot(x - CITY.x, z - CITY.z));
  const villageFlat = 1 - sstep(42, 82, Math.hypot(x - VILLAGE.x, z - VILLAGE.z));
  const ringFlat = 1 - sstep(38, 72, Math.hypot(x - RING.x, z - RING.z));
  const longhouseFlat = 1 - sstep(36, 72, Math.hypot(x - LONGHOUSE_VILLAGE.x, z - LONGHOUSE_VILLAGE.z));
  const laneFlat = 1 - sstep(24, 46, Math.hypot(x - SHELTER_LANE.x, z - SHELTER_LANE.z));
  const slope = sstep(40, 210, x - z * 0.65) * 18;
  const hills =
    sstep(75, 220, Math.hypot(x, z)) * (11 * noise.fbm(x * 0.007, z * 0.007, 4, 17) + 4.5 * noise.ridged(x * 0.005, z * 0.005, 3, 29));
  const swell = 0.55 * Math.sin(x * 0.018) * Math.cos(z * 0.016);
  const raw = slope + hills + swell;
  const bench = 5.4 * villageFlat + 1.8 * longhouseFlat;
  return raw * Math.max(0.08, 1 - 0.85 * Math.max(cityFlat, ringFlat, longhouseFlat, laneFlat) - 0.78 * villageFlat) + bench;
}

const grassCol = new THREE.Color(0x6d7d4d),
  meadowCol = new THREE.Color(0x88935c),
  earthCol = new THREE.Color(0xa08f6c),
  hillCol = new THREE.Color(0x526241),
  stoneCol = new THREE.Color(0x888172);
const terrain = createHeightfieldMesh({
  size: 620,
  segs: 180,
  heightAt: groundAt,
  colorAt: (x, y, z, _up, out) => {
    const grain = noise.fbm(x * 0.032, z * 0.032, 3, 7);
    const inCity = 1 - sstep(44, 68, Math.hypot(x - CITY.x, z - CITY.z));
    const inRing = 1 - sstep(26, 46, Math.hypot(x - RING.x, z - RING.z));
    const inVillage = 1 - sstep(22, 54, Math.hypot(x - VILLAGE.x, z - VILLAGE.z));
    out.copy(grassCol).lerp(meadowCol, grain);
    out.lerp(hillCol, sstep(7, 22, y) * 0.72);
    out.lerp(earthCol, Math.max(inCity * 0.72, inRing * 0.64));
    out.lerp(stoneCol, inVillage * 0.32);
    out.multiplyScalar(0.86 + 0.24 * noise.vnoise(x * 0.13, z * 0.13, 19));
  },
});
worldGroup.add(terrain);

const { sun } = createDaylightSky({
  scene,
  horizon: '#e2d8c5',
  zenith: '#4b7ba8',
  fog: [170, 560],
  sunPosition: [92, 62, 54],
  sunIntensity: 2.85,
  sunColor: '#fff1d6',
  hemiIntensity: 1.05,
  shadowRadius: 145,
  shadowFar: 380,
  normalBias: 0.3, // a texel of so wide a shadow is a hand across, and would stripe the walls the sun grazes
});
const lightDir = sun.position.clone().normalize();

const houseKit = createHouseKit({ shapes, hash });
const kitMaterials = createHouseKitMaterials({ doubleSide: true });
const kitMeshes = createHouseKitMeshes({ materials: kitMaterials });
const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash });
const townFields = createTownFields({ shapes, color: C, transform: TRS });
const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
const earthMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
const farClothMat = kitMaterials.cloth.clone();
farClothMat.color.setHex(0xffffff);
const horseMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0 });
const COATS = [0x6a4a30, 0x3a2a20, 0x9a8468, 0xb8a888];

// Helper to place instanced horses by coat colour at any picket line.
function addHorseLine(spots, parent) {
  if (!spots.length) return;
  const batches = COATS.map(coat => {
    const mesh = new THREE.InstancedMesh(
      horseGeometry(coat, { cloth: 0x6a2a26, tack: false }),
      horseMat,
      Math.ceil(spots.length / COATS.length) + 1,
    );
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  });
  spots.forEach(({ x, z, yaw }, i) => {
    const k = i % batches.length;
    batches[k].setMatrixAt((i / batches.length) | 0, TRS(x, groundAt(x, z), z, 1, 1, 1, yaw));
  });
  batches.forEach((mesh, k) => {
    mesh.count = Math.ceil((spots.length - k) / batches.length);
    if (mesh.count > 0) {
      mesh.computeBoundingSphere();
      parent.add(mesh);
    }
  });
}

const spaceKit = createSpaces({ id: 'valley', flyable: true, waterLevel: -10, bound: 290, rim: 300, cx: 0, cz: 0 });
const crowdSystem = createCrowdSystem({ scene: worldGroup, groundAt, spaceKit, camera, renderer });
const { addCrowd, herdSkins } = crowdSystem;
const space = { id: 'valley', group: worldGroup, nearGroups: [], ticks: [] };
const spot = createSpotFrame({ ground: groundAt, origin: { x: 0, z: 0 }, createBuilder: () => new GeometryBuilder() });
const breathe = async () => {};

// ── 1. Tent city in lanes round a stone well hub with standards, pickets, wagons and horse lines ──
const campPart = createCampPart({
  space,
  spot,
  kitNew: houseKit.kitNew,
  kitAt: houseKit.kitAt,
  kitStatic: kitMeshes.kitStatic,
  kitInstanced: kitMeshes.kitInstanced,
  farTintedMaterial: () => farClothMat,
  farMeshMaterial: kitMaterials.cloth,
  getEye: () => camera.position,
  defaults: { farByArea: true }, // far tents keep their canvas's colour, not their dark pegs' and ropes'
});
const bank = new GeometryBuilder();
const posts = new GeometryBuilder();
const stakes = [];
const tentLooks = routeCampLooks(props.propCookfire, 4, 'tent', 'ridge');
const cityHorses = [];
const CANVAS = [0xb8a988, 0xa89878, 0xc4b494, 0x9a8a6c, 0x8e7c62];
const BANNER_A = C(0x883b2e);
const BANNER_B = C(0xb49448);

const army = await buildArmyCamp({
  camp: CITY,
  spot,
  random: rng,
  kit: campPart,
  placeKit: tentLooks,
  buildTent: (B, r, canvas) => props.propTentS(B, r, canvas, 3.2 + r() * 0.4, 4.5 + r() * 0.5, 2.2 + r() * 0.25),
  buildCookfire: props.propCookfire,
  onFire: (fx, fy, fz) => addFlame(worldGroup, { x: fx, y: fy + 0.24, z: fz, size: 0.34, shapes }),
  canvasPalette: CANVAS,
  color: C,
  quadrants: true,
  margins: { inset: 5, via: 12, middle: 18 },
  cornerStandards: true,
  onRampart: () =>
    campPart.whenRaised(() =>
      buildCampRampart({
        bank,
        wood: posts,
        spot,
        random: mulberry32(seed * 23 + 5),
        ...CITY,
        gates: ['front', 'back'],
        color: C,
        stakes: (...s) => stakes.push(...s),
      }),
    ),
  onHub: (x, z, yaw) => {
    campPart.put(x, z, yaw, props.propDesertWell);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      campPart.put(x + Math.cos(a) * 4.4, z + Math.sin(a) * 4.4, a, props.propPlankTrough);
    }
  },
  onPavilion: (x, z, yaw) =>
    campPart.put(x - Math.cos(yaw) * 11, z + Math.sin(yaw) * 11, yaw, (B, r) => props.propPavilion(B, r, 7.2, 2.5, 5.2), 'round'),
  onStandard: (x, z, yaw, role) =>
    campPart.put(x, z, yaw, (B, r) => props.propStandard(B, r, role === 'corner' ? 7.2 : 6.5, 2.2, 1.3, BANNER_A, BANNER_B), null),
  onGateFire: (x, z) => {
    campPart.put(x, z, 0.4, props.propCookfire, null);
    addFlame(worldGroup, { x, y: groundAt(x, z) + 0.28, z, size: 0.44, shapes });
  },
  onWoodpile: (x, z) => campPart.put(x, z, 0.2, props.propWoodpile),
  horseLines: [
    { across: -63, along: -20, count: 10, step: 4.0 },
    { across: -70, along: -16, count: 8, step: 4.0 },
  ],
  onHorse: (x, z, yaw) => cityHorses.push({ x, z, yaw }),
  walkers: 28,
});
addHorseLine(cityHorses, worldGroup);

// Supply wagon park beside the east flank and a forward picket hearth line.
const supplyGuards = await buildWagonCamp({
  zone: { x: CITY.x + 76, z: CITY.z + 8, width: 32, depth: 44, wagons: 8 },
  sides: 2,
  kit: campPart,
  spot,
  random: rng,
  placeKit: routeCampLooks(null, 3, 'wagon', 'box'),
  buildWagon: props.propWagon,
  onCenter: (cx, cz) => campPart.put(cx, cz, 0.3, props.propStores),
  onCrate: (x, z, yaw, i) => campPart.put(x, z, yaw, i % 2 ? props.propCrates : props.propGoods),
  guards: 8,
});
const picketFolk = await buildPicketLine({
  zone: { x: CITY.x + 6, z: CITY.z + 68, width: 78, depth: 24 },
  random: rng,
  hearths: 6,
  shelters: 18,
  looks: 3,
  onHearth: (x, z, yaw) => {
    campPart.put(x, z, yaw, props.propCookfire, null);
    addFlame(worldGroup, { x, y: groundAt(x, z) + 0.24, z, size: 0.32, shapes });
  },
  onShelter: (x, z, yaw, look) =>
    campPart.many(`picket${look}`, (B, r) => props.propLeanTo(B, r, C(CANVAS[look % CANVAS.length], 0.1, r), false), x, z, yaw, 'lean'),
  onStandard: (x, z, yaw) => campPart.put(x, z, yaw, (B, r) => props.propStandard(B, r, 5.8, 1.9, 1.1, BANNER_A, BANNER_B), null),
});
// A stand of trees turned to stone beyond the camp, whole within the part's near range and, beyond it, as one bare trunk with
// its first limbs (a look's far form given as a simpler prop of its own: one far mesh for every look that shares it). Each
// copy is stretched a little by a size of its own, so three looks stand as two dozen different trees.
const stoneTrees = createStoneTreeProps({ shapes }),
  bareTree = (B, r) => stoneTrees.stoneTree(B, r, 7, 0);
for (let k = 0; k < 24; k++) {
  const tall = 6 + (k % 3) * 1.5;
  campPart.many(
    `stoneTree${k % 3}`,
    (B, r) => stoneTrees.stoneTree(B, r, tall, 2),
    70 + (k % 6) * 7,
    -60 + Math.floor(k / 6) * 8,
    k,
    bareTree,
    [0.85 + ((k * 7) % 5) * 0.08, 0.8 + ((k * 3) % 4) * 0.12, 0.85 + ((k * 5) % 5) * 0.08],
  );
}
campPart.whenRaised(group => {
  bank.mesh(earthMat, group);
  posts.mesh(woodMat, group);
  stakeInstances(campPart, stakes.splice(0), group, { material: woodMat });
});
campPart.finish(CITY.x, CITY.z, 260);
await campPart.raise(breathe);
campPart.group.visible = true;
for (const ng of space.nearGroups) {
  if (ng.far) ng.far.visible = false;
  ng.raise?.();
}
addCrowd([...army.folk, ...supplyGuards, ...picketFolk], {
  tones: [0x6e4338, 0x524c44, 0x745842, 0x453d36],
  x: CITY.x,
  z: CITY.z,
  range: 320,
  kind: 'camp',
});

// ── 2. Mountain village of round stone-footed timber huts (generic default `layHamlet` + `buildRoundHut`) ──
const villageKit = houseKit.kitNew();
const villageSpace = { ground: groundAt };
const villageOut = layHamlet({
  origin: VILLAGE,
  way: VILLAGE.way,
  houses: 11,
  random: mulberry32(seed * 41 + 9),
  smallRandom: mulberry32(seed * 43 + 3),
  ground: groundAt,
  kit: { kitAt: houseKit.kitAt, builder: villageKit },
  shapes,
  shape: { reach: 48, minRadius: 14, roadClear: 9, houseGap: 12, fields: [56, 86], plots: 4, folkCount: 16 },
  onWell: (r, x, z, yaw) => houseKit.kitAt(villageKit, x, groundAt(x, z), z, yaw, false, props.propWell, r),
  onTrough: (r, x, z, yaw) => houseKit.kitAt(villageKit, x, groundAt(x, z), z, yaw, false, props.propTrough, r),
  onPlot: (r, x, z, ry, w, d) =>
    houseKit.kitAt(villageKit, x, groundAt(x, z), z, ry, false, (B, rr) => townFields.fieldPlot(B, rr, w * 0.72, d * 0.72, () => {}), r),
  onThreshingFloor: (r, x, z, ry) =>
    houseKit.kitAt(villageKit, x, groundAt(x, z), z, ry, false, (B, rr) => townFields.threshingFloor(B, rr, 6.5), r),
  onPen: (r, x, z) => townFields.thornPen(villageKit.wood, r, villageSpace, x, z),
});
// Drying racks, cordwood and hearth cookfires beside the village square.
for (const [dx, dz, fn, fire] of [
  [-8, -12, props.propRack, false],
  [9, -8, props.propWoodpile, false],
  [-11, 5, props.propWoodpile, false],
  [-2, -16, props.propCookfire, true],
  [12, -26, props.propCookfire, true],
]) {
  const px = VILLAGE.x + dx,
    pz = VILLAGE.z + dz;
  houseKit.kitAt(villageKit, px, groundAt(px, pz), pz, rng() * Math.PI * 2, false, fn, rng);
  if (fire) addFlame(worldGroup, { x: px, y: groundAt(px, pz) + 0.24, z: pz, size: 0.3, shapes });
}
kitMeshes.kitStatic(villageKit, worldGroup);
addCrowd(villageOut.folk, { tones: [0x6e5e4a, 0x564c3e, 0x7c6a52, 0x4c5442], x: VILLAGE.x, z: VILLAGE.z, range: 260, kind: 'city' });

// ── 3. Nomad ring camp with tents, central fire, horse line, well, troughs and grazing herd ──
const ringKit = houseKit.kitNew();
const ringPalette = [0x8a7458, 0x9a8464, 0x7a5a40, 0x6a4a3a, 0xa8926e, 0x7a3e32];
const ringPut = (x, z, yaw, prop, r) => houseKit.kitAt(ringKit, x, groundAt(x, z), z, yaw, false, prop, r);
const ringOut = buildRingCamp({
  origin: RING,
  tents: 14,
  herd: 16,
  random: mulberry32(seed * 53 + 7),
  shape: {
    innerRadius: 22,
    ringStep: 13,
    horses: 10,
    horseOffset: [-48, -16],
    herdOffset: [62, -32],
    herdRadius: 34,
    wellOffset: [42, 16],
  },
  placeTent: (x, z, yaw, r) => {
    const cloth = C(ringPalette[(r() * ringPalette.length) | 0], 0.1, r);
    ringPut(
      x,
      z,
      yaw,
      (B, rr) => (r() < 0.35 ? props.propTent(B, rr, cloth) : props.propTentS(B, rr, cloth, 3.4 + r(), 4.6 + r(), 2.1)),
      r,
    );
  },
  onCookfire: (x, z, yaw, r) => {
    ringPut(x, z, yaw, props.propCookfire, r);
    addFlame(worldGroup, { x, y: groundAt(x, z) + 0.24, z, size: 0.3, shapes });
  },
  onRack: (x, z, yaw, r) => ringPut(x, z, yaw, r() < 0.5 ? props.propRack : props.propWoodpile, r),
  onGoods: (x, z, yaw, r) => ringPut(x, z, yaw, props.propGoods, r),
  onHubTent: (x, z, yaw, r) => ringPut(x, z, yaw, (B, rr) => props.propTent(B, rr, C(0x7a3a2e, 0.06, rr), 5.8, 7.6, 3.2), r),
  onWell: (x, z, yaw, r) => ringPut(x, z, yaw, props.propDesertWell, r),
  onTrough: (x, z, yaw, r) => ringPut(x, z, yaw, props.propPlankTrough, r),
});
// The camp's gathering tent, over bent poles on the level ground before the ring.
const GATHERING = {
  length: 13,
  width: 7.5,
  foot: 0,
  rise: [2.6, 0.9],
  between: 1.8,
  hem: 0,
  torn: 0.02,
  hangings: 0,
  cloth: [0x9fb0b4, 0x8fa2a8],
  fading: [0.8, 0.2],
  rib: 0x7a5c3e,
};
ringPut(RING.x - 37, RING.z + 14, -0.25, (B, r) => buildRibbedTent(B, r, GATHERING), mulberry32(seed * 61 + 5));
kitMeshes.kitStatic(ringKit, worldGroup);
addHorseLine(ringOut.horseSpots, worldGroup);
addCrowd(ringOut.folk, { tones: [0x82644a, 0x6e523a, 0x9c8668, 0x5a463a], x: RING.x, z: RING.z, range: 260, kind: 'camp' });
addCrowd(ringOut.herd, {
  tones: [0x9a6a4c, 0x80553c, 0xbfa07c, 0xddd3c0],
  x: ringOut.pasture[0],
  z: ringOut.pasture[1],
  range: 280,
  kind: 'herd',
  beasts: herdSkins.herdLook('cow'),
});

// ── 4. Palisaded longhouse village with overhanging eaves, beehive brick stores and roofed gate tunnel ──
const longhouseOut = buildLonghouseVillage({
  worldGroup,
  groundAt,
  houseKit,
  kitMeshes,
  props,
  addCrowd,
  shapes,
  seed,
});

// ── 5. Lane of poor people's shelters: screens on brick footings, market awnings, rags under a broken wall ──
const laneOut = buildShelterLane({ worldGroup, groundAt, houseKit, kitMeshes, props, addCrowd, shapes, seed });
// ── 6. A quarry given up long ago ──
const quarryOut = buildOldQuarry({ worldGroup, groundAt, houseKit, kitMeshes, seed });
// ── 7. A house nobody came back to, its cloth in the wind ──
const wind = createWind({ speed: 2.6, direction: 0.5 }),
  time = { value: 0 };
const lostHouseOut = buildLostHouse({ worldGroup, groundAt, houseKit, kitMeshes, wind, time, seed });

// Valley conifers and oaks framing the highland village and surrounding hills, clear of all three settlements.
const treeRng = mulberry32(seed * 17 + 11);
scatterTrees({
  parent: worldGroup,
  seed: seed * 17 + 11,
  noise,
  hash,
  random: treeRng,
  groundAt,
  attempts: 520,
  maxPerSpecies: 70,
  species: ['conifer', 'cedar', 'broadleaf'],
  sample() {
    const x = (treeRng() - 0.5) * 520,
      z = (treeRng() - 0.5) * 520;
    if (Math.hypot(x - CITY.x, z - CITY.z) < 84) return null;
    if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 46) return null;
    if (Math.hypot(x - RING.x, z - RING.z) < 56) return null;
    if (Math.hypot(x - LONGHOUSE_VILLAGE.x, z - LONGHOUSE_VILLAGE.z) < longhouseOut.radius + 8) return null;
    if (Math.hypot(x - SHELTER_LANE.x, z - SHELTER_LANE.z) < SHELTER_LANE.radius + 10) return null;
    if (Math.hypot(x - OLD_QUARRY.x, z - OLD_QUARRY.z) < OLD_QUARRY.radius + 6) return null;
    if (Math.hypot(x - LOST_HOUSE.x, z - LOST_HOUSE.z) < LOST_HOUSE.radius + 6) return null;
    if (Math.hypot(x - RING.x + 58, z - RING.z - 34) < 26) return null; // the ring camp's view
    if (Math.hypot(x - ringOut.pasture[0], z - ringOut.pasture[1]) < 36) return null;
    return [x, z];
  },
});
const grassRng = mulberry32(seed * 29 + 3);
scatterTussocks({
  parent: worldGroup,
  seed: seed * 29 + 3,
  random: grassRng,
  groundAt,
  attempts: 420,
  maxInstances: 320,
  sample() {
    const x = (grassRng() - 0.5) * 440,
      z = (grassRng() - 0.5) * 440;
    if (Math.hypot(x - CITY.x, z - CITY.z) < 58) return null;
    if (Math.hypot(x - RING.x, z - RING.z) < 32) return null;
    if (Math.hypot(x - LONGHOUSE_VILLAGE.x, z - LONGHOUSE_VILLAGE.z) < longhouseOut.radius + 4) return null;
    if (Math.hypot(x - SHELTER_LANE.x, z - SHELTER_LANE.z) < SHELTER_LANE.radius) return null;
    if (Math.hypot(x - OLD_QUARRY.x, z - OLD_QUARRY.z) < OLD_QUARRY.radius) return null;
    if (Math.hypot(x - LOST_HOUSE.x, z - LOST_HOUSE.z) < 15) return null;
    return [x, z];
  },
});

const VIEWS = {
  'tent-city': {
    eye: [CITY.x - 92, groundAt(CITY.x - 92, CITY.z + 52) + 21, CITY.z + 52],
    target: [CITY.x - 6, groundAt(CITY.x, CITY.z) + 2.8, CITY.z - 2],
  },
  village: {
    eye: [VILLAGE.x - 42, groundAt(VILLAGE.x - 42, VILLAGE.z + 32) + 12.5, VILLAGE.z + 32],
    target: [VILLAGE.x + 4, groundAt(VILLAGE.x, VILLAGE.z) + 2.8, VILLAGE.z - 14],
  },
  'ring-camp': {
    eye: [RING.x - 74, groundAt(RING.x - 74, RING.z + 44) + 15, RING.z + 44],
    target: [RING.x + 2, groundAt(RING.x, RING.z) + 2.2, RING.z - 4],
  },
  longhouse: longhouseOut.view,
  shelters: laneOut.view,
  travellers: laneOut.camp,
  quarry: quarryOut.view,
  'lost-house': lostHouseOut.view,
  overview: {
    eye: [-6, 118, 206],
    target: [4, 4, -18],
  },
};
const requestedView = new URLSearchParams(location.search).get('view');
const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views: VIEWS,
  initialView: Object.hasOwn(VIEWS, requestedView) ? requestedView : 'tent-city',
  groundAt,
  minClearance: 1.8,
  minDistance: 10,
  maxDistance: 320,
  far: 1200,
  onDraw: () => {},
});

crowdSystem.build();
let elapsed = 0,
  frame = 0;
const updater = crowdSystem.createUpdater({
  getTime: () => elapsed,
  getFrame: () => frame,
  getLightDir: () => lightDir,
  shadowRange: 145,
  shadowFar: 380,
});
const clock = new THREE.Timer();
function frameLoop() {
  clock.update();
  elapsed += Math.min(clock.getDelta(), 0.1);
  frame++;
  time.value = elapsed;
  wind.update(elapsed, 0);
  rig.clampCamera();
  campPart.drawNear(camera.position, frame === 1);
  updater.updateCrowds();
  renderer.render(scene, camera);
  requestAnimationFrame(frameLoop);
}
frameLoop();
