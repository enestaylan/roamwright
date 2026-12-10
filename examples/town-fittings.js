import * as THREE from 'three';
import {
  colonnade,
  createCityFortification,
  createCityGlow,
  createCityLamplight,
  createDaylightSky,
  createGardenPlants,
  createHarbourKit,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  createPlantList,
  createShipKit,
  createShipMeshes,
  createSimpleWater,
  createSkyPanorama,
  createStormWall,
  createStreetLampNight,
  createStreetLamps,
  createTownGarden,
  createTownHouses,
  createTownWorks,
  mulberry32,
  plainColumn,
  rectFooting,
  SHIP_PRESETS,
  stoneStairFlight,
  TOWN_HOUSE_METRICS,
} from 'roamwright';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { createPlantTints } from 'roamwright/geometry/plant-tints.js';
import { createTrees } from 'roamwright/geometry/plant-trees.js';
import { partsGeometry } from 'roamwright/geometry/foliage.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { createProps } from 'roamwright/geometry/props.js';
import { buildGangway } from 'roamwright/geometry/harbour-gangway.js';
import { oneOf } from 'roamwright/geometry/ship-kit.js';
import { YARD_STOWED } from 'roamwright/geometry/ship-rig.js';
import { townFrame } from 'roamwright/geometry/land-town-ground.js';
import { sstep, TAU } from 'roamwright/math/scalar.js';
import { buildCompounds, DOMES, PALACE, TEMPLE } from './town-fittings-compounds.js';
import { buildYards, YARDS } from './town-fittings-yards.js';
import { buildRiverside, STRAND } from './town-fittings-riverside.js';
import { buildSandQuarter, SAND } from './town-fittings-sand.js';
import { buildCivicOutskirts, CIVIC } from './town-fittings-civic.js';
import { buildOutskirtsShowcase, OUTSKIRTS } from './town-fittings-outskirts.js';
import { initExample } from './stage.js';

const { canvas, renderer, camera, scene, worldGroup, seed, noise, hash, shapes } = initExample({
  fallbackSeed: 42,
  fov: 42,
});
const params = new URL(location.href).searchParams;
let night = params.has('night');

// Coastal desert plain rising gently inland (-z) from a sheltered bay (+z), levelled into a terrace under the palace, with a
// flat-topped rise for the cluster of domes beyond the back wall.
const QUAY_Y = 2.6;
function groundAt(x, z) {
  if (z > 2) return Math.max(-7, -0.14 * (z - 2) - 0.6);
  const inland = Math.max(0, -z);
  const shelf = 2.4 * sstep(4, -6, z);
  const terrace = sstep(80, 50, Math.max(Math.abs(x - PALACE.u) * 0.85, Math.abs(z + PALACE.v)));
  const rise = sstep(DOMES.slope, DOMES.flat, Math.hypot(x - DOMES.u, z + DOMES.v));
  const dunes =
    (1 - terrace) *
    (1 - rise) *
    sstep(90, 260, inland) *
    (16 * noise.fbm(x * 0.006, z * 0.006, 4, 17) + 6 * noise.ridged(x * 0.004, z * 0.004, 3, 29));
  return shelf + 0.006 * Math.min(inland, 120) + dunes + DOMES.height * rise;
}

const sandCol = new THREE.Color(0xcab68c);
const duneCol = new THREE.Color(0xb89662);
const stoneCol = new THREE.Color(0xb8ad96);
const groundMesh = createHeightfieldMesh({
  size: 1600,
  segs: 180,
  heightAt: groundAt,
  colorAt: (x, y, z, up, out) => {
    const grain = noise.fbm(x * 0.03, z * 0.03, 3, 7);
    const inTown = (1 - sstep(115, 145, Math.abs(x))) * sstep(6, -4, z) * (1 - sstep(95, 125, -z));
    out.copy(sandCol).lerp(duneCol, sstep(4, 18, y) * 0.75);
    out.lerp(stoneCol, inTown * 0.65);
    out.multiplyScalar(0.86 + 0.24 * grain);
  },
});
worldGroup.add(groundMesh);

const { mesh: seaMesh, timeUniform: waterTime } = createSimpleWater({
  width: 1800,
  depth: 1800,
  segs: 96,
  level: 0,
  depthAt: (x, z) => Math.max(0, -groundAt(x, z)),
  shallowColor: 0x4b9496,
  deepColor: 0x164a62,
  opacity: 0.94,
});
worldGroup.add(seaMesh);

// Shared builders: house kit, props, town works, town garden, garden plants, harbour kit and ship kit.
const houseKit = createHouseKit({ shapes, hash });
const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash, horse: () => {} });
const townWorks = createTownWorks({
  shapes,
  color: C,
  transform: TRS,
  archOpening: houseKit.archOpening,
  facePut: houseKit.facePut,
  waterJar: houseKit.waterJar,
  kitAt: houseKit.kitAt,
  props: {
    bench: props.propBench,
    crates: props.propCrates,
    goods: props.propGoods,
    stall: props.propStall,
    trough: props.propTrough,
    well: props.propWell,
  },
});
const tints = createPlantTints({ fbm: noise.fbm, vnoise: noise.vnoise, hash });
const gardenPlants = createGardenPlants({ crownBlob: tints.crownBlob, crownTint: tints.crownTint });
const townGarden = createTownGarden({
  shapes,
  color: C,
  transform: TRS,
  archRing: houseKit.archRing,
  facePut: houseKit.facePut,
  kitPush: houseKit.kitPush,
  kitPop: houseKit.kitPop,
  kitAt: houseKit.kitAt,
  kitFrame: houseKit.kitFrame,
  levelFloor: townWorks.levelFloor,
  benchProp: props.propBench,
  createPlantList: () => createPlantList({ frame: houseKit.kitFrame, hash, colourDrift: tints.standColourDrift }),
});

const fort = createCityFortification({ ground: groundAt, shapes, color: C, transform: TRS, houseKit });
const frame = townFrame({
  x: 0,
  z: 0,
  plan: {
    yaw: 0,
    half: 130,
    depth: 140,
    quay: QUAY_Y,
    quayHalf: 118,
    wall: 0xd8cbaa,
    yard: { from: 20, to: 112 },
    seawall: { centre: 95, moles: [[195, 5.2, -0.18]] },
  },
  water: 0,
});
const sp = { id: 'harbour-town', decks: [], grid: new Map(), ground: groundAt };
const K = fort.cityKit(sp, frame);
// its domes built in glazed tile: low saucers on the houses and towers, the halls' fuller on their drums, a lantern on the
// palace's great dome
K.domeLook = { rise: 0.95, lantern: 8, laid: 'tile', saucer: { under: 4.5, rise: 0.5, drum: 0.8 } };
K.town = { add: () => 0 };
K.quarter = { add: () => {} };

const townCommon = {
  dressed: [0xd9cfb4, 0xcfc4a8],
  brick: [0xb89a74, 0xa88a66],
  fired: [0x9a6a4a, 0x8e5f42],
  domes: [0x2f6f80, 0x3a7a8a],
  timber: [0x5a4632, 0x4a3828],
  awning: [0xb04a32, 0x2f6a7a, 0xc9a24a],
  clay: [0xa0603c],
  brass: 0xb08b46,
  earth: 0xa8916c,
  water: 0x2a6f78,
};
const townHouses = createTownHouses({
  styles: {
    harbour: { render: [0xdccfb4, 0xd1c1a0, 0xe4dac4], roof: [0x9f8d72], trim: [0x5c4734], door: [0x4c3726] },
    estates: { render: [0xeae2cf, 0xe1d6be, 0xefe8d8], roof: [0x8b7c65], trim: [0x5c4734], door: [0x4c3726] },
  },
  common: townCommon,
  form: 'courtyard',
  defaultDistrict: 'harbour',
  color: C,
  addBox: () => {},
});

const shipKit = createShipKit({ hash });
const { buildShip } = createShipMeshes({ kit: shipKit });
const mooredSpecs = [];
const harbourKit = createHarbourKit({
  shapes,
  color: C,
  transform: TRS,
  kitAt: houseKit.kitAt,
  placeHouse: (kitObj, rng, u, v, spec) => {
    const [x, z] = kitObj.f.world(u, v);
    const y = kitObj.Y(u, v);
    const col = C(0xded2b8, 0.05, rng);
    houseKit.genHouse(kitObj.kit, {
      x,
      y,
      z,
      w: spec.w,
      d: spec.d,
      h: (spec.n ?? 2) * 3.1 + 1.4,
      n: spec.n ?? 2,
      rot: kitObj.f.yaw,
      form: 'flat',
      style: 'adobe',
      col,
      rc: C(0x9a896e, 0.04, rng),
      seed: (rng() * 1e9) | 0,
      shop: spec.shop,
      awning: spec.awning,
      found: 1.5,
    });
    return townHouses;
  },
  quayGate: fort.quayGate,
  carvedLoad: townWorks.carvedChest,
  moor: (spec, x, sea, z, yaw, len, rng) => mooredSpecs.push({ spec, x, sea, z, yaw, len, seed: (rng() * 1e6) | 0 }),
  warship: SHIP_PRESETS.galley,
  props: {
    crane: props.propCrane,
    crates: props.propCrates,
    goods: props.propGoods,
    netRack: props.propNetRack,
    standard: props.propStandard,
    tollBooth: props.propTollBooth,
  },
  hash,
});

// Dressed stone quayside apron, timber pier and working harbour gear along the merchant waterfront.
const buildRng = mulberry32(seed * 17 + 5);
const quayStone = 0xd6ccb4;
harbourKit.quayside(K.stone, buildRng, 118, QUAY_Y, quayStone, -72, { opening: [0, 8] });
const quayRng = mulberry32(seed * 11);
sp.decks.push(
  ...harbourKit.quayHead(K.stone, quayRng, frame, {
    at: [4, -2.1],
    reach: 18,
    stemWidth: 8,
    headWidth: 26,
    headDepth: 7,
    top: QUAY_Y,
    stone: quayStone,
  }),
);
sp.decks.push(
  harbourKit.quayParapet(K.stone, quayRng, frame, {
    at: [-11, 2],
    length: 18,
    width: 1.1,
    base: QUAY_Y,
    height: 0.65,
    stone: quayStone,
    spikeStep: 1.8,
  }),
);
const coaster = SHIP_PRESETS.cog;
mooredSpecs.push({ spec: coaster, x: 4, sea: 0, z: 32, yaw: Math.PI / 2, len: coaster.len, seed });
buildGangway(K.wood, frame, sp.decks, {
  x: 4,
  width: 1.4,
  boards: C(0x786048),
  rail: C(0x5a4632),
  profile: [
    [26, QUAY_Y + 0.12],
    [32 - coaster.beam * 0.93, coaster.waist + coaster.rail + 0.12],
    [31.6, coaster.waist + 0.08],
  ],
});
harbourKit.pier(K.wood, buildRng, frame, -54, 34, QUAY_Y, { angle: 0.22 }); // turned off straight out
harbourKit.harbourGear(K.kit, buildRng, frame, -116, 12, QUAY_Y, 0, {
  half: 118,
  spare: x => Math.abs(x + 54) < 7 || Math.abs(x - 4) < 12,
  stairX: -72,
  anchorage: [42, 58],
});

const harbourPlan = {
  town: {
    kept: [
      { id: 'garden', u: -48, v: 64, w: 68, d: 30, garden: true },
      // A raised garden left to die: its beds on terraces stepped up from the walks, its water stopped, its trees bare.
      { id: 'deadGarden', u: 20, v: 66, w: 48, d: 34, garden: true, raised: true, dry: true },
    ],
    stores: [
      { u0: -112, u1: -28, v: 36, d: 12 },
      { u0: -22, u1: 2, v: 32, d: 11, house: { n: 3, shop: false, awning: 0 } },
    ],
    landing: {
      gate: [-6, 40],
      booth: [-14, 34],
      standards: [
        [-10, 26],
        [-2, 26],
      ],
      dryingNets: [[-88, 16]],
      stoneLoads: [[-56, 20]],
      palms: [
        [-30, 22],
        [4, 22],
      ],
    },
  },
};

const palms = [];
townGarden.townGardens(K, buildRng, harbourPlan, palms);
harbourKit.harbourStores(K, buildRng, harbourPlan);
harbourKit.harbourLanding(K, buildRng, harbourPlan, palms);
harbourKit.seawall(K, buildRng, 0);
harbourKit.navalYard(K, buildRng, 0);

// The palace, the fort and the temple precinct (town-fittings-compounds.js).
const kits = { houseKit, townHouses, townWorks, props, fort };
const { doorsBefore } = buildCompounds({ K, frame, groundAt, seed, shapes, hash, worldGroup, palms, palette: townCommon, ...kits });
buildYards({ worldGroup, groundAt, shapes, seed }); // the yards on the beach east of the quay (town-fittings-yards.js)
buildRiverside({ worldGroup, groundAt, shapes, seed }); // the fishers' strand west of the walls (town-fittings-riverside.js)

// The sanded quarter east along the shore (town-fittings-sand.js).
buildSandQuarter({ K, groundAt, seed, shapes, houseKit, noise, renderer, worldGroup });
// Civic works, cemetery and irrigated farmsteads west of the walls (town-fittings-civic.js).
buildCivicOutskirts({ K, frame, sp, seed, shapes, hash, tints, houseKit, props, palms });
// Garrison compound, caravan staging ground, midden and traders' gate camp (town-fittings-outskirts.js).
buildOutskirtsShowcase({ K, fort, seed, shapes, hash, tints, houseKit, props, palms });

// Terraced hillside platform seated with rectFooting and approached by a cheek-walled outdoor stone stair flight, a portico of
// two rows of columns at its head (colonnade).
const STAIR_TERRACE = { u: 54, v: 156, w: 20, d: 15 };
{
  const { u, v, w, d } = STAIR_TERRACE;
  const { foot, top } = rectFooting(K.Y, u, v, w, d, { sink: 0.6, lift: 1.4 });
  const dressed = C(0xb8ab93, 0.03, buildRng);
  const coping = C(0xc9bda5, 0.03, buildRng);
  K.stone.box(u, foot, -v, w, top - foot, d, dressed);
  K.stone.box(u, top - 0.28, -v, w + 0.5, 0.28, d + 0.5, coping);
  for (const s of [-1, 1]) K.stone.box(u + s * (w / 2 - 0.35), top, -v, 0.7, TOWN_HOUSE_METRICS.parapet, d, dressed);
  K.stone.box(u, top, -(v + d / 2 - 0.35), w, TOWN_HOUSE_METRICS.parapet, 0.7, dressed);
  // Real house-kit tower pavilion on the terrace, sized from TOWN_HOUSE_METRICS
  const [tx, tz] = frame.world(u + 4.2, v + 1.5);
  houseKit.genHouse(K.kit, {
    x: tx,
    y: top,
    z: tz,
    w: 7.2,
    d: 7.2,
    h: 2 * TOWN_HOUSE_METRICS.storey,
    n: 2,
    rot: 0,
    rise: 2.2,
    form: 'dome',
    style: 'estate',
    col: C(0xc4b59a, 0.03, buildRng),
    rc: C(0x3a6a7a, 0.03, buildRng),
    brick: C(0xa58962),
    party: [0, 0, 0],
    found: 0.4,
    seed: seed * 97 + 13,
  });
  // A portico at the head of the stair: a front row of columns under an entablature, a cornice and a roof back to a second row
  const porch = { u: u - 4.6, front: v - d / 2 + 1.3, back: v - d / 2 + 5.3 };
  for (const [line, beams] of [
    [porch.back, [{ length: 9.6, height: 0.55, depth: 0.8, shade: 0.98 }]],
    [
      porch.front,
      [
        { length: 9.8, height: 0.7, depth: 1, shade: 0.98 },
        { at: porch.front - 0.05, up: 0.7, length: 10.2, height: 0.2, depth: 1.4, shade: 1.07 },
        { at: (porch.front + porch.back) / 2, up: 0.55, length: 10, height: 0.3, depth: porch.back - porch.front + 1.2, shade: 0.95 },
      ],
    ],
  ])
    colonnade(K.stone, {
      line,
      center: porch.u,
      count: 4,
      spacing: 3.3,
      y: top,
      parts: plainColumn(0.62, 3.9),
      beams,
      color: dressed,
      shapes,
    });
  // Stone stair flight climbing up the sunlit southern slope to the terrace front
  const stairFrontV = v - d / 2;
  const stairFootV = stairFrontV - 10;
  const footGround = K.Y(u - 3, stairFootV);
  stoneStairFlight(K.stone, {
    from: [u - 3, -stairFootV],
    to: [u - 3, -stairFrontV],
    width: 6.4,
    baseY: footGround,
    topY: top,
    footY: footGround - 0.5,
    maxRiser: 0.28,
    color: dressed,
    shade: 0.96,
    shadeStep: 0.004,
    cheeks: { width: 0.65, lift: 0.55, color: coping },
  });
}

// Upload masonry, timber, rock, house-kit props, water pools, garden plants, palms and ships.
const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
for (const [gb, mat] of [
  [K.stone, stoneMat],
  [K.grey, stoneMat],
  [K.wood, woodMat],
  [K.rock, rockMat],
]) {
  const m = gb.mesh(mat, worldGroup);
  if (m) m.castShadow = m.receiveShadow = true;
}
createHouseKitMeshes({ materials: createHouseKitMaterials({ doubleSide: true }) }).kitStatic(K.kit, worldGroup);

for (const order of K.orders) {
  if (order.glow) {
    const { size, hex, intensity, at, ry } = order.glow;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(intensity) }),
    );
    plane.position.set(...at);
    plane.rotation.y = ry;
    worldGroup.add(plane);
  } else if (order.plants) {
    worldGroup.add(gardenPlants.plantsMesh(order.plants));
  } else if (order.mesh) {
    const m = order.mesh.mesh(stoneMat, worldGroup);
    if (m) m.castShadow = m.receiveShadow = order.shadow !== false;
  }
}

// Procedural courtyard shade trees placed at every palm mark returned by townGardens and harbourLanding.
const treeKit = createTrees({
  hash,
  barkTint: tints.barkTint,
  crownBlob: tints.crownBlob,
  crownTint: tints.crownTint,
  seed,
});
const treeGeo = partsGeometry(treeKit.acacia().near);
const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const treeMesh = new THREE.InstancedMesh(treeGeo, treeMat, palms.length);
palms.forEach(([u, v, scale = 1, y], i) => {
  const [px, pz] = frame.world(u, v);
  const py = y ?? groundAt(px, pz);
  const s = 0.72 * scale;
  treeMesh.setMatrixAt(i, TRS(px, py - 0.1, pz, s, s * (0.9 + buildRng() * 0.25), s, buildRng() * TAU));
});
treeMesh.castShadow = treeMesh.receiveShadow = true;
treeMesh.matrixAutoUpdate = false;
treeMesh.computeBoundingSphere();
worldGroup.add(treeMesh);

for (const { spec, x, sea, z, yaw, len, seed: shipSeed } of mooredSpecs) {
  const ship = buildShip(oneOf({ ...spec, lateenYard: YARD_STOWED }, mulberry32(shipSeed)), { riding: true });
  const scale = len / (spec.len || 30);
  ship.group.scale.setScalar(scale);
  ship.group.position.set(x, sea, z);
  ship.group.rotation.y = yaw;
  if (ship.set && ship.furl) ship.set.visible = !(ship.furl.visible = true);
  ship.group.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  worldGroup.add(ship.group);
}

// Street lamps along the quay and garden road, distant city sky-glow, and per-city lamplight registry.
const lampUniforms = {
  night: { value: night ? 1 : 0 },
  litShare: { value: 0 },
  time: { value: 0 },
  sky: { value: new THREE.Color(0x223344) },
};
const lampSpots = [];
for (let x = -104; x <= 104; x += 26) lampSpots.push({ x, y: QUAY_Y + 3.5, z: -8 });
for (let x = -80; x <= -16; x += 16) lampSpots.push({ x, y: groundAt(x, -46) + 3.5, z: -46 });
for (const [u, v, y] of K.doors.slice(doorsBefore).flatMap(door => door.lamps ?? [])) {
  const [x, z] = frame.world(u, v);
  lampSpots.push({ x, y, z });
}
const streetLamps = createStreetLamps({
  lamps: lampSpots,
  color: new THREE.Color(1, 0.72, 0.36),
  uniforms: lampUniforms,
  pointScale: { value: 600 },
  shapes,
  postMaterial: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
});
const cityGlow = createCityGlow({
  color: new THREE.Color(1, 0.72, 0.36),
  size: [260, 110],
  position: [-10, 42, -45],
});
worldGroup.add(streetLamps.posts, streetLamps.mantles, streetLamps.panes, streetLamps.points, cityGlow);

const lampState = { ...streetLamps, glow: cityGlow };
const updateNightLamps = createStreetLampNight({
  uniforms: lampUniforms,
  camera,
  center: { x: -10, z: -45 },
  lamps: lampState,
  glowFade: [90, 260],
  nearRange: 650,
});

const cityLights = createCityLamplight({
  camera,
  map: { value: null },
  rect: { value: new THREE.Vector4() },
  night: lampUniforms.night,
  land: () => 'harbour-town',
  pointScale: { value: 600 },
  pointColor: [0.95, 0.75, 0.42],
});
const flatLamps = [];
const distantPoints = [];
for (const l of lampSpots) {
  flatLamps.push(l.x, l.z);
  distantPoints.push(l.x, l.y, l.z);
}
cityLights.addCity({ id: 'harbour-town', group: worldGroup }, -10, -45, {
  lamps: flatLamps,
  lights: new Float32Array(distantPoints),
});

// Towering desert storm wall sweeping across the inland horizon behind the town.
const stormWall = createStormWall({
  parent: worldGroup,
  x: -240,
  z: -420,
  radius: 340,
  sweep: 0.65,
  width: 65,
  height: 165,
  wind: [0.86, 0.51],
  ground: groundAt,
  tfbm: noise.tfbm,
  camera,
  layers: 4,
  along: 90,
  up: 8,
  billow: 16,
});

// Daylight and night sky presets.
const {
  sky: daySky,
  sun,
  hemi,
} = createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [-0.68, 0.34, 0.65] },
  sunPosition: [-120, 74, 105],
  shadowRadius: 170,
  shadowFar: 460,
  fogColor: 0xdccfb4,
  fogDensity: 0.0009,
});
const nightSky = createSkyPanorama(noise, {
  zenith: [0.03, 0.06, 0.14],
  horizon: [0.09, 0.13, 0.22],
  ground: [0.06, 0.07, 0.1],
  cloudColor: [0.15, 0.19, 0.28],
  sunGlow: [0.42, 0.52, 0.76],
  sunDir: [-0.48, 0.44, -0.76],
  cloudCover: 0.45,
  stars: 0.85,
});

const dayHorizon = new THREE.Color(0xdccfb4);
const nightHorizon = new THREE.Color(0x162038);
const hourBtn = document.querySelector('#hour');
function applyHour() {
  scene.background = night ? nightSky : daySky;
  scene.fog.color.setHex(night ? 0x101828 : 0xdccfb4);
  scene.fog.density = night ? 0.0014 : 0.0009;
  hemi.color.setHex(night ? 0x3b4d74 : 0xe8eff6);
  hemi.groundColor.setHex(night ? 0x1b1c22 : 0x9b8766);
  hemi.intensity = night ? 0.38 : 1.15;
  sun.color.setHex(night ? 0x8ea6dc : 0xffe4bc);
  sun.intensity = night ? 0.35 : 2.6;
  hourBtn.setAttribute('aria-pressed', String(night));
  hourBtn.textContent = night ? 'Day' : 'Night';
}
hourBtn.addEventListener('click', () => {
  night = !night;
  applyHour();
});
applyHour();

const views = {
  garden: { eye: [-92, 16, -92], target: [-36, 3.5, -52] },
  deadGarden: { eye: [24, 15, -94], target: [6, 1, -60] },
  quay: { eye: [-25, 11, 33], target: [2, 2.5, 8] },
  harbour: { eye: [148, 36, 128], target: [-10, 4, -10] },
  palace: { eye: [60, 62, -40], target: [-40, 8, -170] },
  fort: { eye: [130, 30, -40], target: [64, 4, -94] },
  temple: { eye: [TEMPLE.u + 30, 20, -TEMPLE.square + 30], target: [TEMPLE.u, 7, -TEMPLE.v] },
  domes: { eye: [DOMES.u - 70, 44, -DOMES.v + 70], target: [DOMES.u, 16, -DOMES.v] },
  yards: { eye: [YARDS.x + 26, 22, YARDS.z + 66], target: [YARDS.x - 10, 1, YARDS.z - 8] },
  strand: { eye: [STRAND.x - 30, 15, STRAND.z + 52], target: [STRAND.x + 12, 1, STRAND.z - 6] },
  storm: { eye: [-60, 26, -110], target: [80, 48, -380] },
  sand: { eye: [SAND.x + 1, 6.5, SAND.z + 2], target: [SAND.x - 1, 2, SAND.z - 42] },
  stairs: { eye: [28, 15, -120], target: [54, 7.5, -155] },
  civic: { eye: [CIVIC.u + 32, 26, -(CIVIC.v - 62)], target: [CIVIC.u + 4, 5, -(CIVIC.v + 2)] },
  outskirts: { eye: [OUTSKIRTS.u + 110, 44, -(OUTSKIRTS.v - 102)], target: [OUTSKIRTS.u - 10, 5, -(OUTSKIRTS.v + 2)] },
};

createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: views[params.get('view')] ? params.get('view') : 'garden',
  groundAt,
  minClearance: 2,
  minDistance: 10,
  maxDistance: 520,
  far: 2400,
  onDraw: () => {},
});

function frameLoop(ms) {
  const t = ms / 1000;
  waterTime.value = t;
  updateNightLamps(night ? 1 : 0, 0, night ? 21 / 24 : 15 / 24, t, night ? nightHorizon : dayHorizon);
  cityLights.bindNearest();
  stormWall.update(t, night ? 0 : 1, 1);
  renderer.render(scene, camera);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
