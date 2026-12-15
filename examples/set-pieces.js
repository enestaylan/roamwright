import * as THREE from 'three';
import {
  GeometryBuilder,
  addFlame,
  addStillPool,
  buildCampRampart,
  buildCavernCrystal,
  buildFallenIceBlocks,
  buildIceCliffSheet,
  buildIceHollow,
  buildOutcrop,
  buildPuddleIce,
  buildRockDome,
  buildTentLines,
  buildWagonLine,
  createCrystalMaterial,
  createDaylightSky,
  createDustCurtain,
  createFallingWaterSheets,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createIceCliffField,
  createIceMaterial,
  createIceSheetTexture,
  createOrbitCamera,
  createSpotFrame,
  createStormSilhouetteMaterial,
  geometryOf,
  growRootBranch,
  incisedColumnArrays,
  mulberry32,
  placeInstances,
} from 'roamwright';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { SIEGE_WORKS, barricade, ramHousing, ramLog, siegeLadder } from 'roamwright/geometry/prop-siege.js';
import { createProps } from 'roamwright/geometry/props.js';
import { buildAftermath } from './set-pieces-aftermath.js';
import { buildField } from './set-pieces-field.js';
import { CREVASSE, buildIceSetPieces, iceZoneUnderlay } from './set-pieces-ice.js';
import { buildSteppe } from './set-pieces-steppe.js';
import { buildWorks, quarryUnderlay, quayBasinHeight, WORKS } from './set-pieces-works.js';
import { initExample } from './stage.js';

const { canvas, renderer, camera, scene, worldGroup, seed, noise, hash, shapes } = initExample({
  fallbackSeed: 42,
  fov: 42,
});
const rng = mulberry32(seed * 97 + 13);

const openGround = (x, z) => 0.55 * noise.fbm(x * 0.014, z * 0.014, 3, 21) + 0.12 * Math.sin(x * 0.04) * Math.cos(z * 0.035);
// the works' pool lies in a basin beyond its quay wall
const groundAt = (x, z) => quayBasinHeight(x, z, openGround(x, z));

// Warm canyon floor spanning all four showcase zones.
const floorLow = new THREE.Color(0xc2a882);
const floorHigh = new THREE.Color(0x9a8364);
const floorMesh = createHeightfieldMesh({
  size: 560,
  segs: 120,
  heightAt: (x, z) => iceZoneUnderlay(x, z, quarryUnderlay(x, z, groundAt(x, z))),
  colorAt: (_x, y, _z, _up, out) => out.copy(floorLow).lerp(floorHigh, Math.min(1, Math.max(0, y * 0.8))),
  roughness: 0.94,
});
worldGroup.add(floorMesh);

createDaylightSky({
  scene,
  horizon: '#e4d8c4',
  zenith: '#4e7ca8',
  fog: [120, 420],
  sunPosition: [70, 52, 48],
  sunIntensity: 2.8,
  sunColor: '#fff1d6',
  hemiIntensity: 1.05,
});

const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });

// ── 1. Opening zone (origin): wind-carved bedded outcrops, branching roots & cascading fountain ──
const rockGb = new GeometryBuilder();
const rockOpts = { noise: noise.vnoise, hash, rock: shapes.rock, color: C, transform: TRS };
buildOutcrop(rockGb, groundAt, { x: -12, z: -14, rx: 9.5, rz: 7.5, h: 13.5, beds: 4, seed: seed + 3 }, rockOpts);
buildOutcrop(rockGb, groundAt, { x: 14, z: -16, rx: 8.5, rz: 6.5, h: 11.5, beds: 4, yaw: 0.8, seed: seed + 11 }, rockOpts);
buildOutcrop(rockGb, groundAt, { x: 2, z: -26, rx: 12, rz: 7, h: 16, beds: 5, yaw: -0.4, seed: seed + 19 }, rockOpts);
rockGb.mesh(rockMat, worldGroup);

// Tapering gnarled roots spreading from the left outcrop across the terrace.
const rootGb = new GeometryBuilder();
const bark = C(0x4b3828);
for (let i = 0; i < 6; i++) {
  const a = -0.7 + i * 0.48;
  growRootBranch(rootGb, rng, [-6.5, groundAt(-6.5, -8) + 0.4, -8], [Math.cos(a), 0.12, Math.sin(a)], 9.5, 0.34, bark, {
    step: 0.75,
    curl: 0.55,
    sides: 6,
    branches: 3,
    depth: 2,
    ground: groundAt,
    rise: 0.08,
  });
}
rootGb.mesh(woodMat, worldGroup);

// Two-tier cascading stone fountain with still water basins, falling water curtains and lamp flames.
const fy = groundAt(2, 2);
const fGb = new GeometryBuilder();
fGb.ox = 2;
fGb.oz = 2;
fGb.add(shapes.cyl16, C(0xb8ad98), TRS(0, fy - 0.15, 0, 8.0, 0.45, 8.0));
fGb.add(shapes.cyl16, C(0xa69b86), TRS(0, fy + 0.3, 0, 7.2, 0.35, 7.2));
// Rim coping segments around the lower basin so the turquoise water pool is clearly recessed inside.
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2;
  fGb.add(shapes.box, C(0xc6bba6), TRS(Math.cos(a) * 3.45, fy + 0.65, Math.sin(a) * 3.45, 0.38, 0.42, 1.48, -a));
}
fGb.add(shapes.cyl16, C(0xc4b9a4), TRS(0, fy + 0.5, 0, 1.35, 1.55, 1.35));
fGb.add(shapes.taper, C(0xbeb39e), TRS(0, fy + 2.05, 0, 3.2, 0.36, 3.2, 0, Math.PI));
fGb.add(shapes.cyl16, C(0xc4b9a4), TRS(0, fy + 2.05, 0, 0.46, 0.9, 0.46));
fGb.add(shapes.taper, C(0xbeb39e), TRS(0, fy + 2.98, 0, 1.62, 0.24, 1.62, 0, Math.PI));
fGb.mesh(stoneMat, worldGroup);

const poolMat = new THREE.MeshStandardMaterial({ color: 0x226870, roughness: 0.08, metalness: 0.18 });
addStillPool(worldGroup, { origin: { x: 2, z: 2 }, y: fy + 0.72, radius: 3.3, segments: 36, material: poolMat, renderOrder: 5 });
addStillPool(worldGroup, { origin: { x: 2, z: 2 }, y: fy + 2.1, radius: 1.46, segments: 32, material: poolMat, renderOrder: 5 });
addStillPool(worldGroup, { origin: { x: 2, z: 2 }, y: fy + 3.02, radius: 0.72, segments: 24, material: poolMat, renderOrder: 5 });

const waterFalls = createFallingWaterSheets(worldGroup, {
  origin: { x: 2, z: 2 },
  streams: [{ lip: [1.5, fy + 2.1, 0], toe: [2.06, fy + 0.75, 0], width: 0.17 }],
  cylinders: [
    { topRadius: 1.52, bottomRadius: 1.68, height: 1.36, y: fy + 1.42, segments: 40 },
    { topRadius: 0.76, bottomRadius: 0.84, height: 0.9, y: fy + 2.55, segments: 28 },
  ],
  rings: [
    { innerRadius: 1.45, outerRadius: 2.05, y: fy + 0.75, segments: 40 },
    { innerRadius: 0.72, outerRadius: 1.05, y: fy + 2.12, segments: 28 },
  ],
});

// Flanking stone braziers with practical flames beside the fountain.
for (const dx of [-5.2, 5.2]) {
  const bx = 2 + dx;
  const bz = 5.5;
  const by = groundAt(bx, bz);
  const stand = new GeometryBuilder();
  stand.add(shapes.cyl6, C(0x4b443b), TRS(bx, by, bz, 0.5, 0.2, 0.5));
  stand.add(shapes.cyl6, C(0x3a3632), TRS(bx, by + 0.18, bz, 0.34, 1.05, 0.34));
  stand.add(shapes.taper, C(0x2e2a26), TRS(bx, by + 1.25, bz, 0.56, 0.22, 0.56, 0, Math.PI));
  stand.mesh(stoneMat, worldGroup);
  addFlame(worldGroup, { x: bx, y: by + 1.42, z: bz, size: 0.38, shapes });
}

// ── 2. Glacial ice cliff zone (far west, x = -125) ──
const iceOrigin = { x: -125, z: -20 };
const iceGround = (x, z) => groundAt(iceOrigin.x + x, iceOrigin.z + z);
const iceField = createIceCliffField({ half: 22, ends: 7, tall: 15, step: 0.7, bodies: 0, noise: noise.vnoise, hash });
const make = () => new GeometryBuilder();
const iceInto = { solid: make(), pane: make(), plug: make(), teeth: make(), deep: make(), socket: make(), veils: [make(), make()] };
buildIceCliffSheet(iceField, iceOrigin, iceGround, rng, iceInto);
buildIceHollow(iceField, iceOrigin, iceGround, iceInto);
buildFallenIceBlocks(iceField, iceInto.solid, iceOrigin, iceGround, rng, { count: 48, transform: TRS });
for (let i = 0; i < 8; i++) buildPuddleIce(iceInto.pane, iceOrigin, iceGround, rng, (rng() - 0.5) * 20, 2 + rng() * 6, 0.8 + rng() * 1.2);
const iceSheet = createIceSheetTexture({ size: 128, seed });
const iceOpaque = createIceMaterial({ sheet: iceSheet, glow: 0.14 });
const iceDeep = createIceMaterial({ sheet: iceSheet, glow: 0.45 });
const iceClear = createIceMaterial({ sheet: iceSheet, glow: 0.18, clear: true, thin: 0.32 });
const iceVeil = createIceMaterial({ sheet: iceSheet, glow: 0.2, clear: true, thin: 0.05 });
iceInto.solid.mesh(iceOpaque, worldGroup).receiveShadow = false;
iceInto.deep.mesh(iceDeep, worldGroup, false);
for (const veil of iceInto.veils) veil.mesh(iceVeil, worldGroup, false);
iceInto.pane.mesh(iceClear, worldGroup, false);
iceInto.plug.mesh(iceClear, worldGroup, false);

// ── 3. Subterranean crystal grotto zone (east, buried below ground so its dome never breaks the horizon) ──
const grottoX = 120;
const grottoZ = -35;
const grottoFloor = groundAt(grottoX, grottoZ) - 22;
const grottoGround = () => grottoFloor;
const grottoGb = new GeometryBuilder();
buildRockDome(grottoGb, grottoX, grottoZ, grottoFloor - 0.4, 15, 11.5, 3.2, 2.5, [1.35, 1.8], { noise: noise.vnoise });
// Inner dark stone cavern floor so the interior reads as a subterranean chamber.
grottoGb.add(shapes.cyl16, C(0x3a322b), TRS(grottoX, grottoFloor - 0.08, grottoZ, 29, 0.28, 29));
grottoGb.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, side: THREE.DoubleSide }), worldGroup);

const crystalMat = createCrystalMaterial();
const crystalGb = buildCavernCrystal(grottoX, grottoZ - 1, grottoGround, 9.5, { x: grottoX + 1.8, z: grottoZ - 4.2, h: 9.2 }, rng, {
  clusters: 26,
  hash,
  shapes,
  color: C,
  transform: TRS,
});
crystalGb.mesh(crystalMat, worldGroup);
const grottoLight = new THREE.PointLight(0x98b8f8, 38, 28, 1.4);
grottoLight.position.set(grottoX, grottoFloor + 4.8, grottoZ - 1);
worldGroup.add(grottoLight);
const grottoFill = new THREE.PointLight(0xe4b888, 14, 22, 1.6);
grottoFill.position.set(grottoX - 3.5, grottoFloor + 2.8, grottoZ + 4.5);
worldGroup.add(grottoFill);

// ── 4. Field camp & rising dust curtain zone (south-east, x = 52, z = 68) ──
const houseKit = createHouseKit({ shapes, hash });
const kitMeshes = createHouseKitMeshes({ materials: createHouseKitMaterials({ doubleSide: true, stainOpacity: 0.08 }) });
const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash, horse: () => {} });
const campSpot = createSpotFrame({ ground: groundAt, origin: { x: 52, z: 68 }, createBuilder: () => new GeometryBuilder() });
const campKit = houseKit.kitNew();
buildTentLines({
  kit: campKit,
  spot: campSpot,
  random: rng,
  x: 0,
  z: 0,
  turn: 0.2,
  rows: 2,
  files: 4,
  placeKit: houseKit.kitAt,
  buildTent: props.propTentS,
  buildCookfire: props.propCookfire,
  onFire: (fx, fy, fz) => addFlame(worldGroup, { x: fx, y: fy + 0.25, z: fz, size: 0.34, shapes }),
});
await buildWagonLine({
  kit: campKit,
  spot: campSpot,
  random: rng,
  x: -14,
  z: -2,
  turn: 0.18,
  count: 4,
  gap: 6.8,
  placeKit: houseKit.kitAt,
  buildWagon: props.propWagon,
});
kitMeshes.kitStatic(campKit, worldGroup);

// Instanced weathered sandstone boulders marking the camp perimeter via placeInstances.
const cairnMat = new THREE.MeshStandardMaterial({ color: 0x917b5d, roughness: 0.92, metalness: 0 });
placeInstances({
  geometry: shapes.rock,
  material: cairnMat,
  capacity: 18,
  parent: worldGroup,
  place(put) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const px = 52 + Math.cos(a) * 28;
      const pz = 68 + Math.sin(a) * 20;
      put(TRS(px, groundAt(px, pz) + 0.22, pz, 0.95, 0.65, 0.82, a));
    }
  },
});

// A stand of incised earthen posts on the rise before the camp, one shared geometry drawn as instances, each tinted,
// turned and stood a little taller or shorter than the next.
const postMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
const postRng = mulberry32(seed * 31 + 5);
placeInstances({
  geometry: geometryOf(incisedColumnArrays({ radius: 0.45, height: 3, grooves: 2, pitch: 1.4, seed: 5 })),
  material: postMat,
  capacity: 11,
  parent: worldGroup,
  place(put) {
    for (let i = 0; i < 11; i++) {
      const px = 30 + (i % 4) * 2.4 + (postRng() - 0.5) * 0.8;
      const pz = 80 + Math.floor(i / 4) * 2.6 + (i % 2) * 1.1;
      const tall = 0.8 + postRng() * 0.4;
      put(TRS(px, groundAt(px, pz) - 0.1, pz, 1, tall, 1, postRng() * Math.PI * 2), C(0x9c8462, 0.1, postRng));
    }
  },
});

const dustCurtain = createDustCurtain({
  parent: worldGroup,
  x: 52,
  y: groundAt(52, 68),
  z: 68,
  rings: [30, 42],
  height: 46,
  around: 56,
  up: 10,
});
// A far outcrop reads through moving dust at the edge of the camp.
const stormRock = new GeometryBuilder();
const stormRockX = 71;
const stormRockZ = 49;
buildOutcrop(
  stormRock,
  (x, z) => groundAt(stormRockX + x, stormRockZ + z),
  {
    x: 0,
    z: 0,
    rx: 9,
    rz: 6,
    h: 16,
    beds: 4,
    seed: seed + 29,
  },
  rockOpts,
);
const silhouette = stormRock.mesh(
  createStormSilhouetteMaterial({ show: dustCurtain.material.uniforms.uShow, time: dustCurtain.material.uniforms.uTime }),
  worldGroup,
  false,
);
silhouette.position.set(stormRockX, 0, stormRockZ);
silhouette.updateMatrix();
silhouette.renderOrder = dustCurtain.mesh.renderOrder - 1;

// ── 5. Siege lines (south-west, x = -64, z = 112): a fortified camp's bank and stakes round its tent lines, and before its
// gate a trebuchet cocked, a mangonel loosed and their shot, a ram and its ladders; its back gate barricaded ──
const siegeSpot = createSpotFrame({ ground: groundAt, origin: { x: -64, z: 112 }, createBuilder: () => new GeometryBuilder() });
const siegeKit = houseKit.kitNew();
const siegeBank = new GeometryBuilder();
const siegeStakes = new GeometryBuilder();
const siegeTurn = -0.35;
buildCampRampart({
  bank: siegeBank,
  wood: siegeStakes,
  spot: siegeSpot,
  random: rng,
  turn: siegeTurn,
  width: 46,
  depth: 34,
  gates: ['front', 'back'],
});
buildTentLines({
  kit: siegeKit,
  spot: siegeSpot,
  random: rng,
  turn: siegeTurn,
  rows: 3,
  files: 5,
  placeKit: houseKit.kitAt,
  buildTent: props.propTentS,
  buildCookfire: props.propCookfire,
  onFire: (fx, fy, fz) => addFlame(worldGroup, { x: fx, y: fy + 0.25, z: fz, size: 0.3, shapes }),
});
// the engines stand out before the gate, throwing along the camp's bearing, an assault tower beside them
const before = (across, ahead) => [
  across * Math.cos(siegeTurn) + ahead * Math.sin(siegeTurn),
  -across * Math.sin(siegeTurn) + ahead * Math.cos(siegeTurn),
];
for (const [across, ahead, build] of [
  [-13, 34, (B, R) => props.propTrebuchet(B, R, true)],
  [11, 31, (B, R) => props.propMangonel(B, R, false)],
  [-3, 29, (B, R) => props.propShotPile(B, R, 11)],
  [16, 27, (B, R) => props.propShotPile(B, R, 7, 0.32)],
  [-26, 26, (B, R) => props.propSiegeTower(B, R)],
]) {
  const [px, pz] = before(across, ahead);
  houseKit.kitAt(siegeKit, siegeSpot.x0 + px, siegeSpot.Y(px, pz), siegeSpot.z0 + pz, siegeTurn, false, build, rng);
}
// a ram's housing with its log hung in it and ladders laid ready beside the engines, and the back gate barricaded with carts,
// beams and barrels (the siege works at a wall)
const siegeWorks = new GeometryBuilder();
{
  const [rx, rz] = before(4, 22);
  siegeWorks.M = TRS(siegeSpot.x0 + rx, siegeSpot.Y(rx, rz), siegeSpot.z0 + rz, 1, 1, 1, siegeTurn + Math.PI).clone(); // its head toward the walls
  ramHousing(siegeWorks, shapes, rng, 0, 0, 0);
  ramLog(siegeWorks, shapes, 0, 0, 0);
  for (const lx of [-3.4, -4.2, -5])
    siegeLadder(siegeWorks, shapes, lx, 0.05, 4, 0.12 + (lx + 5) * 0.05, -3.5, C(SIEGE_WORKS.timber[1], 0.08, rng));
  siegeWorks.M = null;
  const [ax, az] = before(-5, -19),
    [bx, bz] = before(5, -19);
  barricade(siegeWorks, shapes, rng, groundAt, siegeSpot.x0 + ax, siegeSpot.z0 + az, siegeSpot.x0 + bx, siegeSpot.z0 + bz);
}
siegeWorks.mesh(woodMat, worldGroup);
kitMeshes.kitStatic(siegeKit, worldGroup);
siegeBank.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }), worldGroup);
siegeStakes.mesh(woodMat, worldGroup);

// ── 6. The works (east-south-east, x = 170, z = 110): a quarry bowl, a timbered cut with its mine works, cracks, a calm dome, a chain and a quay ──
const works = await buildWorks({
  worldGroup,
  groundAt,
  shapes,
  noise,
  hash,
  seed,
  materials: { rock: rockMat, wood: woodMat, stone: stoneMat },
});

// ── 7. A horde's ground (south, x = -40, z = -180): shelters in full near the eye and as far forms beyond ──
const field = buildField({ worldGroup, groundAt, houseKit, kitMeshes, props, rng });

// ── 8. The aftermath before the siege camp's back gate (x = -52, z = 64): the dead, picked carcasses, a pyre's bones, a ditch ──
const aftermath = await buildAftermath({
  worldGroup,
  groundAt,
  shapes,
  props,
  rng,
  material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }),
});

// ── 9. A steppe camp (x = 70, z = -110): yurts round a hearth ring, standards and a line of skulls on poles, a storm-felled tree
// and a dry conduit on piers ──
const steppe = buildSteppe({ worldGroup, groundAt, shapes, rng, materials: { wood: woodMat, stone: stoneMat } });

// ── 10. Glacial crevasse with banded walls, snow bridges and entombed quadruped herd + timed freezing tarn ──
const icePieces = buildIceSetPieces({
  worldGroup,
  groundAt,
  iceMaterials: { opaque: iceOpaque, clear: createIceMaterial({ sheet: iceSheet, glow: 0.14, clear: true, thin: 0.09 }) },
  poolMat,
  noise,
  shapes,
  seed,
});

// ── Camera viewpoints and animation loop ──
const VIEWS = {
  outcrops: { eye: [14, 7.2, 20], target: [1, 3.8, -8] },
  glacier: { eye: [-113, 8.5, 14], target: [-125, 6, -20] },
  grotto: { eye: [120, grottoFloor + 3.2, grottoZ + 9.2], target: [120, grottoFloor + 3.2, grottoZ - 3.5] },
  camp: { eye: [22, 11.5, 96], target: [52, 3.2, 66] },
  posts: { eye: [24, 3.4, 92], target: [34, 2.2, 82] },
  siege: { eye: [-34, 13, 172], target: [-70, 3.4, 124] },
  field: field.view,
  aftermath: aftermath.view,
  steppe: steppe.view,
  ...icePieces.views,
  ...works.views,
};
const requestedView = new URLSearchParams(location.search).get('view');

createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views: VIEWS,
  initialView: Object.hasOwn(VIEWS, requestedView) ? requestedView : 'outcrops',
  groundAt: (x, z) => {
    if (Math.hypot(x - grottoX, z - grottoZ) < 18) return grottoFloor;
    if (Math.hypot(x - WORKS.x, z - WORKS.z) < 69) return works.floorAt(x, z);
    if (Math.hypot(x - CREVASSE.x, z - CREVASSE.z) < 42) return icePieces.floorAt(x, z);
    return groundAt(x, z);
  },
  minClearance: 1.5,
  minDistance: 8,
  maxDistance: 220,
  far: 1200,
  onDraw: () => {},
});

function frameLoop(ms) {
  const t = ms / 1000;
  waterFalls.setTime(t);
  dustCurtain.update(t, 0.85, 0.9);
  works.update(t);
  icePieces.update(t);
  field.update(camera.position);
  renderer.render(scene, camera);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
