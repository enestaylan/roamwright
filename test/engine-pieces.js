import * as THREE from 'three';
import { createDaylightSky } from 'roamwright/rendering/sky/daylight-sky.js';
import { createSimpleWater } from 'roamwright/rendering/water/water-simple.js';
import { createHouseKitMaterials, createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { createCrowdSystem } from 'roamwright/rendering/people/crowd-system.js';
import { createOrbitCamera } from 'roamwright/rendering/camera/orbit-camera.js';
import { createParticleNoiseTexture, createParticleSystem } from 'roamwright/rendering/effects/particles.js';
import { scatterTrees, scatterTussocks } from 'roamwright/rendering/batches/scatter-instances.js';
import { stillMesh } from 'roamwright/geometry/meshes/still-mesh.js';
import { buildFenceRing } from 'roamwright/geometry/towns/timber-fence.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { townFrame } from 'roamwright/geometry/towns/land-town-ground.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { GB } from 'roamwright/geometry/builder/builder.js';
import { buildTool } from 'roamwright/geometry/props/tool-kinds.js';
import { buildBarnDoors, buildHaystacks, buildStonePile } from 'roamwright/geometry/towns/farm-props.js';
import { buildHillRuin } from 'roamwright/geometry/towns/ruins-hill.js';
import { buildMoundRuins } from 'roamwright/geometry/towns/ruins-mound.js';
import { buildRubbleHeap, scatterRubble } from 'roamwright/geometry/towns/ruins-rubble.js';
import { buildRuinWall } from 'roamwright/geometry/towns/ruins-walls.js';
import { buildAshlarWall, buildColumnDrum, buildFlagstones } from 'roamwright/geometry/towns/ruins-masonry.js';
import { buildRubbleMound } from 'roamwright/geometry/towns/ruins-breach.js';
import { buildCraterBowl } from 'roamwright/geometry/towns/ruins-crater.js';
import { buildMesaCap, buildMesaCliff } from 'roamwright/geometry/land/strata-mesa.js';
import { layEarthRows, rampRows, ridgeRows } from 'roamwright/geometry/land/earth-forms.js';
import { knollRings, layKnoll } from 'roamwright/geometry/land/knoll.js';
import { cragRock, createRockShapes, fallenStone } from 'roamwright/geometry/land/strata-rocks.js';
import { createShapeBatches, instancedMesh } from 'roamwright/geometry/builder/instances.js';
import { shrubGeometry } from 'roamwright/geometry/plants/plant-shrub.js';
import { SHRUBS } from 'roamwright/geometry/plants/shrub-kinds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { createFootShadows } from 'roamwright/rendering/shadows/contact-shadows.js';
import { createPloughTeam } from 'roamwright/rendering/props/farm-plough.js';
import { standing } from 'roamwright/geometry/props/craft.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { addStillPool, addWallLantern } from 'roamwright/rendering/towns/ruins-fittings.js';
import { TRS } from 'roamwright/geometry/builder/primitives.js';
import { createPavedGroundMaterial } from 'roamwright/rendering/land/paved-ground.js';
import { layPavedRoad } from 'roamwright/rendering/towns/paved-road.js';
import { planSprings } from 'roamwright/geometry/land/stream-springs.js';
import { meshSprings } from 'roamwright/rendering/water/stream-springs.js';
import { createTrailMarks } from 'roamwright/rendering/land/land-trail-surface.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createCityGlow } from 'roamwright/rendering/towns/street-lamps.js';
import { createStormWall } from 'roamwright/rendering/sky/storm-wall.js';
import { createTownGarden } from 'roamwright/geometry/towns/town-garden.js';
import { createHarbourKit } from 'roamwright/geometry/towns/harbour-kit.js';
import { createBladeTrailPool } from 'roamwright/rendering/effects/blade-trails.js';
import { createProjectilePool } from 'roamwright/rendering/films/scene-projectiles.js';
import { createEnergyBeams } from 'roamwright/rendering/films/scene-beams.js';
import { createSceneProps } from 'roamwright/rendering/films/scene-props.js';
import { createSceneMarkers } from 'roamwright/rendering/marks/scene-markers.js';
import { createLabelRange } from 'roamwright/rendering/marks/label-range.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createTroopDirector } from 'roamwright/rendering/people/troop-director.js';
import { createTroopMounts } from 'roamwright/rendering/people/troop-mounts.js';
import { createTroopStandards } from 'roamwright/rendering/people/troop-standards.js';
import { penRound } from 'roamwright/motion/herds/pen-flocks.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createStoneHalls } from 'roamwright/geometry/rooms/room-halls.js';
import { createRubbleStone } from 'roamwright/geometry/towns/ruins-rubble.js';
import { craterDip } from 'roamwright/geometry/land/crater-profile.js';
import { createDrifts } from 'roamwright/geometry/plants/plant-herb.js';
import { createGroundDrape } from 'roamwright/rendering/land/ground-drape.js';
import { scatterTreeGrove } from 'roamwright/rendering/batches/scatter-instances.js';
import { buildOutcrop } from 'roamwright/geometry/land/rock-sheets.js';
import { buildCavernCrystal } from 'roamwright/geometry/land/cavern-rock.js';
import { buildIceCliffSheet, createIceCliffField } from 'roamwright/geometry/land/ice-cliff.js';
import { buildPuddleIce } from 'roamwright/geometry/land/ice-shards.js';
import { growRootBranch } from 'roamwright/geometry/plants/plant-roots.js';
import { createCrystalMaterial } from 'roamwright/rendering/land/rock-materials.js';
import { createIceMaterial, createIceSheetTexture } from 'roamwright/rendering/land/ice-material.js';
import { createDustCurtain } from 'roamwright/rendering/sky/curtain-sheets.js';
import { createFallingWaterSheets, createWaterfalls } from 'roamwright/rendering/water/falling-water.js';
import { placeInstances } from 'roamwright/geometry/builder/instances.js';
import { addFlame } from 'roamwright/rendering/towns/ruins-fittings.js';
import { buildArchBridge, buildSegmentalBridge } from 'roamwright/geometry/towns/bridge-masonry.js';
import { SPIDER_GAIT, spiderBody } from 'roamwright/geometry/animals/spider-body.js';
import { createWallCrawlers } from 'roamwright/rendering/animals/crawler-pack.js';
import { createSurfaceMaterialFactory } from 'roamwright/rendering/materials/surface-material.js';
import { createRoadTrafficRenderer } from 'roamwright/rendering/vehicles/road-traffic.js';
import { createVehicleTrains } from 'roamwright/rendering/vehicles/vehicle-train.js';
import { buildQuarryFace } from 'roamwright/geometry/land/quarry-face.js';
import { createMineProps } from 'roamwright/geometry/props/prop-mine.js';
import { createGroundCracks } from 'roamwright/rendering/land/ground-cracks.js';
import { createStormSilhouetteMaterial } from 'roamwright/rendering/sky/storm-silhouette.js';
import { createCalmDome } from 'roamwright/rendering/effects/calm-dome.js';
import { createHangingChain } from 'roamwright/rendering/props/hanging-chain.js';
import { createKindList, defineKind } from 'roamwright/runtime/kinds/kinds.js';

const SIZE = 96;

function readPixels(renderer, target, scene, camera) {
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const glErr = renderer.getContext().getError();
  if (glErr) throw new Error(`WebGL error ${glErr}`);
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
  return pixels;
}

function litPixels(pixels) {
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 18) count++;
  return count;
}

function diffPixels(a, b) {
  let diff = 0;
  for (let i = 0; i < a.length; i += 4)
    if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) diff++;
  return diff;
}

// Exercises the visual output of the daylight sky, simple water, default-material house kit,
// crowd system facade, orbit camera helper, and stillMesh matrixAutoUpdate default in WebGL.
export async function run(canvas) {
  canvas.style.width = `${SIZE}px`;
  canvas.style.height = `${SIZE}px`;
  const renderer = new THREE.WebGLRenderer({ canvas });
  renderer.setSize(SIZE, SIZE, false);
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.2, 400);
  const orbit = createOrbitCamera({
    camera,
    canvas,
    renderer,
    scene,
    views: { open: { eye: [0, 5, 14], target: [0, 1.5, 0] } },
    viewButtons: false,
    onDraw: () => {},
  });

  // 1. Daylight sky + simple water.
  const sky = createDaylightSky({ scene, horizon: '#dce6ef', zenith: '#3a72a8', fog: [20, 160] });
  const water = createSimpleWater({
    width: 40,
    depth: 40,
    segs: 24,
    level: 0,
    depthAt: (x, z) => (x * x + z * z > 64 ? 0.2 : 3.5),
  });
  scene.add(water.mesh);
  const t0 = readPixels(renderer, target, scene, camera);
  water.update(4.5);
  const t1 = readPixels(renderer, target, scene, camera);
  const waterDrawn = litPixels(t0);
  const waterMoved = diffPixels(t0, t1);
  if (waterDrawn < SIZE * SIZE * 0.5) throw new Error(`Sky/water barely drew: ${waterDrawn} px`);
  if (waterMoved < 10) throw new Error(`Simple water did not animate: ${waterMoved} px`);

  // 2. Default-material house kit without handOver or PieceBatch.
  const materials = createHouseKitMaterials({ trimColor: 0x3b2c1d });
  const { kitMeshes } = createHouseKitMeshes({ materials });
  const houseKit = createHouseKit({ shapes: createUnitShapes() });
  const built = houseKit.housesFromSpecs([
    {
      x: 0,
      y: 0,
      z: 0,
      w: 7,
      d: 6,
      h: 5.5,
      n: 2,
      rot: 0.2,
      rise: 2.6,
      form: 'gable',
      style: 'town',
      col: new THREE.Color(0xdac9a8).toArray(),
      rc: new THREE.Color(0x824a38).toArray(),
      brick: new THREE.Color(0xa37658).toArray(),
      party: [0, 0, 0],
      seed: 42,
    },
  ]);
  const house = new THREE.Group();
  kitMeshes(built.kits, house);
  scene.add(house);
  const withHouse = readPixels(renderer, target, scene, camera);
  const houseDiff = diffPixels(t1, withHouse);
  if (houseDiff < 200) throw new Error(`Default house kit did not draw: ${houseDiff} px`);

  // 3. stillMesh moves after creation without manual updateMatrix().
  const block = stillMesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ color: 0xe02020 }), false);
  block.position.set(-4, 2.2, 4);
  scene.add(block);
  const blockLeft = readPixels(renderer, target, scene, camera);
  block.position.set(4, 2.2, 4);
  const blockRight = readPixels(renderer, target, scene, camera);
  const blockShift = diffPixels(blockLeft, blockRight);
  if (blockShift < 120) throw new Error(`stillMesh did not move on position change: ${blockShift} px`);

  // 4. Crowd system facade builds and draws walkers cleanly.
  let now = 0.25;
  let frame = 1;
  const crowd = createCrowdSystem({
    scene,
    camera,
    renderer,
    groundAt: () => 0,
    getTime: () => now,
    getFrame: () => frame,
    getLightDir: () => sky.sun.position,
  });
  const rng = mulberry32(7);
  // far enough before the camera that all of them are in the picture from head to foot
  const walkers = Array.from({ length: 10 }, (_, i) => penRound(rng, [-2.5 + i * 0.55, 6 + (i % 2) * 0.6, 0, 1.05, 0], 2));
  crowd.addCrowd(walkers, [0xc02820, 0x284068, 0x9c6b30], 0, 6.3, 80, 'city');
  crowd.build();
  if (!crowd.poseTexture) throw new Error('Crowd system did not expose poseTexture');
  camera.updateMatrixWorld(true);
  crowd.updateCrowds();
  now += 0.1;
  frame += 1;
  crowd.updateCrowds();
  const withCrowd = readPixels(renderer, target, scene, camera);
  const crowdDiff = diffPixels(blockRight, withCrowd);
  if (crowdDiff < 400) throw new Error(`Crowd system did not draw: ${crowdDiff} px`);

  // 5. Springhead meshing, trail-marks shader, and farmyard haystacks/stone pile render without GL errors.
  const groundScene = new THREE.Scene();
  groundScene.add(new THREE.DirectionalLight(0xffffff, 2).translateY(10).translateZ(8), new THREE.AmbientLight(0xffffff, 0.7));
  const groundCam = new THREE.PerspectiveCamera(45, 1, 0.2, 200);
  groundCam.position.set(0, 8, 14);
  groundCam.lookAt(0, 0.5, 0);
  const { vnoise } = createNoise(19);
  const marks = createTrailMarks({ bounds: { x0: -20, z0: -20, x1: 20, z1: 20 } });
  marks.bake({
    paths: {
      trails: [
        [
          [-16, -2],
          [0, 0],
          [16, 2],
        ],
      ],
      washes: [
        [
          [-4, -16],
          [0, 0],
          [4, 16],
        ],
      ],
    },
  });
  const plainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  plainMat.onBeforeCompile = sh => {
    sh.uniforms.uPlain = marks.uniforms.tex;
    sh.uniforms.uPlainR = marks.uniforms.rect;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform sampler2D uPlain; uniform vec4 uPlainR; float gTH = 0.5;',
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 d2 = vec3(0.85), d3 = vec3(0.85); float fleck = 0.85, grit = 0.85, vd = length(vViewPosition);
        vec2 groundX = dFdx(vWP.xz), groundY = dFdy(vWP.xz);
        ${marks.glsl}`,
      );
  };
  plainMat.customProgramCacheKey = () => 'engine-pieces-trail-marks';
  const planeGeo = new THREE.PlaneGeometry(36, 36, 4, 4).rotateX(-Math.PI / 2);
  planeGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(planeGeo.attributes.position.count * 3).fill(0.45), 3));
  groundScene.add(new THREE.Mesh(planeGeo, plainMat));
  const plainFrame = readPixels(renderer, target, groundScene, groundCam);
  const springGroup = new THREE.Group();
  const riverPts = Array.from({ length: 16 }, (_, i) => [-4, -6 + i * 1.5]);
  const springPlans = planSprings({
    rivers: [{ fine: riverPts, level: new Float32Array(16).fill(0.2), w: 5 }],
    ground: () => 0,
    noise: vnoise,
    random: mulberry32(11),
  });
  meshSprings({ plans: springPlans, parent: springGroup });
  const hayB = new GB(),
    stoneB = new GB();
  buildHaystacks(hayB, mulberry32(13), { noise: vnoise });
  buildStonePile(stoneB, mulberry32(17));
  const hayM = hayB.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), springGroup);
  if (hayM) {
    hayM.position.set(4, 0, 2);
    hayM.updateMatrix();
  }
  const stoneM = stoneB.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), springGroup);
  if (stoneM) {
    stoneM.position.set(5, 0, -2);
    stoneM.updateMatrix();
  }
  groundScene.add(springGroup);
  const withGroundProps = readPixels(renderer, target, groundScene, groundCam);
  const groundPropsDiff = diffPixels(plainFrame, withGroundProps);
  if (groundPropsDiff < 120) throw new Error(`Springs/haystacks/stone-pile did not draw: ${groundPropsDiff} px`);

  // 6. Timber fence ring, scattered trees and tussocks, particle noise texture, and houseKit fortification.
  const noise = createNoise(42);
  const hash = createHash(42);
  const stageRng = mulberry32(42);
  const fence = buildFenceRing({ parent: scene, radius: 6.5, posts: 16, random: stageRng });
  const trees = scatterTrees({
    parent: scene,
    noise,
    hash,
    seed: 42,
    random: stageRng,
    attempts: 6,
    maxPerSpecies: 2,
    species: ['conifer'],
    scaleRange: [0.5, 0.1],
    sample: i => [-4 + i * 1.6, 5.5],
  });
  const tussocks = scatterTussocks({
    parent: scene,
    seed: 99,
    random: stageRng,
    count: 6,
    attempts: 6,
    material: trees.material,
    sample: i => [-3 + i * 1.2, 8.2],
  });
  const fort = createCityFortification({ ground: () => 0, shapes: createUnitShapes(), houseKit });
  const fortFrame = townFrame({
    x: 0,
    z: -14,
    plan: { yaw: 0, half: 14, depth: 18, wall: 0xc0b49c, round: false, wallWalk: false, inland: true, gates: [{ side: 'front', u: 0 }] },
    water: -2,
  });
  const fortKit = fort.cityKit({ id: 'fort', decks: [], grid: new Map(), ground: () => 0 }, fortFrame);
  fort.cityWalls(fortKit, mulberry32(5));
  const fortMesh = fortKit.stone.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), scene);
  const noiseTex = createParticleNoiseTexture({ noise, size: 64 });
  const particles = createParticleSystem({
    scene,
    pointScale: { value: 260 },
    sceneDepth: { uDepth: { value: null }, uDepthPx: { value: new THREE.Vector2(1, 1) }, uSoft: { value: 0 } },
    elapsed: () => 0.1,
    noiseTexture: noiseTex,
  });
  const firePool = particles.makeParticles(8, true);
  Object.assign(particles.spawn, { x: 0, y: 1.5, z: 7, vx: 0, vy: 1, vz: 0, life: 2, size: 1.6, r: 1, g: 0.55, b: 0.15, drag: 0, grav: 0 });
  particles.pSpawn(firePool);
  particles.pFlush(firePool);
  const withStage = readPixels(renderer, target, scene, camera);
  const stageDiff = diffPixels(withCrowd, withStage);
  if (stageDiff < 100) throw new Error(`Fence/trees/fort/particles did not draw: ${stageDiff} px`);

  // 7. Town fittings: garden plants, city glow sprite, storm wall shader and harbour kit render cleanly.
  const fitScene = new THREE.Scene();
  fitScene.add(new THREE.DirectionalLight(0xffffff, 2.2).translateY(14).translateZ(10), new THREE.AmbientLight(0xffffff, 0.8));
  const fitCam = new THREE.PerspectiveCamera(45, 1, 0.2, 400);
  fitCam.position.set(0, 12, 36);
  fitCam.lookAt(0, 4, -20);
  const fitBase = readPixels(renderer, target, fitScene, fitCam);
  const fitShapes = createUnitShapes();
  const fitGarden = createTownGarden({
    shapes: fitShapes,
    archRing: houseKit.archRing,
    facePut: houseKit.facePut,
    kitPush: houseKit.kitPush,
    kitPop: houseKit.kitPop,
    kitAt: houseKit.kitAt,
    kitFrame: houseKit.kitFrame,
  });
  const fitHarbour = createHarbourKit({ shapes: fitShapes });
  const fitKit = fort.cityKit(
    { id: 'fit', decks: [], grid: new Map(), ground: () => 0 },
    townFrame({
      x: 0,
      z: 0,
      plan: { yaw: 0, half: 30, depth: 40, quay: 1.5, quayHalf: 24, wall: 0xd8cbaa, yard: { from: 4, to: 22 } },
      water: 0,
    }),
  );
  const fitPalms = [];
  fitGarden.townGardens(fitKit, mulberry32(9), { town: { kept: [{ id: 'g', u: 0, v: 20, w: 30, d: 22, garden: true }] } }, fitPalms);
  fitHarbour.navalYard(fitKit, mulberry32(11), 0);
  const fitPlants = createSmallPlants(),
    fitPlantKit = createPlantBeds({ material: fitPlants.shrubBatchMaterial, casts: fitPlants.castMaterial });
  for (const order of fitKit.orders) if (order.plants) fitScene.add(fitPlantKit.plantsMesh(order.plants));
  const fitGlow = createCityGlow({ color: 0xffb85c, size: [18, 12], position: [-6, 8, -10] });
  fitGlow.material.opacity = 0.7;
  fitScene.add(fitGlow);
  const fitStorm = createStormWall({
    parent: fitScene,
    x: -70,
    z: -40,
    radius: 75,
    sweep: 0.7,
    width: 14,
    height: 36,
    layers: 3,
    along: 24,
    up: 4,
    tfbm: noise.tfbm,
    camera: fitCam,
  });
  fitStorm.update(4.2, 1, 1);
  const withFittings = readPixels(renderer, target, fitScene, fitCam);
  const fittingsDiff = diffPixels(fitBase, withFittings);
  if (fittingsDiff < 120) throw new Error(`Town fittings did not draw: ${fittingsDiff} px`);
  fitStorm.dispose();
  fitGlow.material.map.dispose();
  fitGlow.material.dispose();

  // 8. Ruins kit, strata rocks, paved road with arch & cedar avenue, and procedural paved ground render without GL errors.
  const ruinsScene = new THREE.Scene();
  ruinsScene.add(new THREE.DirectionalLight(0xffffff, 2.2).translateY(25).translateZ(18), new THREE.AmbientLight(0xffffff, 0.7));
  const ruinsCam = new THREE.PerspectiveCamera(45, 1, 0.2, 400);
  ruinsCam.position.set(0, 14, 28);
  ruinsCam.lookAt(0, 1.5, 0);
  const pavedGeo = new THREE.PlaneGeometry(44, 44, 8, 8).rotateX(-Math.PI / 2);
  pavedGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pavedGeo.attributes.position.count * 3).fill(0.75), 3));
  const pavedMat = createPavedGroundMaterial({
    origin: { x: 0, z: 0 },
    rings: [{ x: 0, z: 4, r: 9, ring: 1.4 }],
    strips: [{ x0: -4, z0: -22, x1: 4, z1: 22, len: 1.2, course: 0.9, along: 'z', wear: 1.8 }],
    cobble: 0.18,
    wet: 0.75,
    pools: [[2, 6, 4, 3]],
  });
  ruinsScene.add(new THREE.Mesh(pavedGeo, pavedMat));
  const pavedFrame = readPixels(renderer, target, ruinsScene, ruinsCam);
  const pavedLit = litPixels(pavedFrame);
  if (pavedLit < SIZE * SIZE * 0.25) throw new Error(`Paved ground barely drew: ${pavedLit} px`);

  const ruinsGroup = new THREE.Group();
  const ruinsStoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const ruinKit = { hill: { u: -10, v: 8, r: 10 }, stone: new GB(), rock: new GB(), orders: [], Y: () => 0, G: () => 0 };
  buildHillRuin(ruinKit, mulberry32(23), { shape: { tumbled: 18, rooms: 2, flank: 12, scree: 40, oldWalls: 8, pools: 1, sinkholes: 1 } });
  buildRubbleHeap(ruinKit.stone, mulberry32(24), { x: 6, z: 4, radius: 2.5, count: 8 });
  scatterRubble(ruinKit.rock, mulberry32(25), { x: 9, z: 2, radius: 2.5, count: 8 });
  ruinKit.stone.mesh(ruinsStoneMat, ruinsGroup);
  ruinKit.rock.mesh(ruinsStoneMat, ruinsGroup);
  const moundBuilt = buildMoundRuins({ x: 10, z: -8, r: 18, h: 4 }, 5101, false, () => 0, { noise: noise.vnoise, shape: { sherds: 40 } });
  const moundGeo = new THREE.BufferGeometry();
  moundGeo.setAttribute('position', new THREE.BufferAttribute(moundBuilt.walls.position, 3));
  moundGeo.setAttribute('normal', new THREE.BufferAttribute(moundBuilt.walls.normal, 3));
  moundGeo.setIndex(new THREE.BufferAttribute(moundBuilt.walls.index, 1));
  ruinsGroup.add(new THREE.Mesh(moundGeo, new THREE.MeshStandardMaterial({ color: 0xb89c78, roughness: 0.95 })));
  const rockShapes = createRockShapes();
  const rockMesh = new THREE.Mesh(rockShapes.outcropShapes()[0], ruinsStoneMat);
  rockMesh.position.set(5, 0, 8);
  rockMesh.scale.setScalar(2.4);
  ruinsGroup.add(rockMesh);
  layPavedRoad({
    road: {
      pts: [
        [-4, 24],
        [-4, -24],
      ],
      w: 6,
      trees: 20,
    },
    ground: () => 0,
    parent: ruinsGroup,
    random: mulberry32(29),
    arch: true,
    camera: ruinsCam,
  });
  ruinsScene.add(ruinsGroup);
  const withRuins = readPixels(renderer, target, ruinsScene, ruinsCam);
  const ruinsDiff = diffPixels(pavedFrame, withRuins);
  if (ruinsDiff < 150) throw new Error(`Ruins/rocks/paved-road did not draw: ${ruinsDiff} px`);
  pavedGeo.dispose();
  pavedMat.dispose();
  moundGeo.dispose();
  ruinsStoneMat.dispose();

  // 9. Small plants, foot shadows, barn doors, plough team, crag/fallen rocks, mesa cliff,
  //    coursed/ashlar/column masonry, fittings, crater bowl and shape batches render without GL errors.
  const masonryScene = new THREE.Scene();
  masonryScene.add(new THREE.DirectionalLight(0xffffff, 2.2).translateY(16).translateZ(14), new THREE.AmbientLight(0xffffff, 0.7));
  const masonryCam = new THREE.PerspectiveCamera(45, 1, 0.2, 300);
  masonryCam.position.set(0, 7, 18);
  masonryCam.lookAt(0, 1.5, 0);
  const baseBlank = readPixels(renderer, target, masonryScene, masonryCam);

  const mKit = { stone: new GB(), wall: new GB(), trim: new GB(), cloth: new GB(), earth: new GB(), rock: new GB(), wood: new GB() };
  const mRng = mulberry32(71);
  buildAshlarWall(mKit.stone, mRng, { x0: -6, z0: -4, x1: 6, z1: -4, height: 3.4, ragged: 0.25, gap: [4.8, 7.2, 2.3] });
  buildFlagstones(mKit.stone, { x0: -5, z0: -4, x1: 5, z1: 4, y: 0, size: 1.2 });
  buildColumnDrum(mKit.wall, mRng, { x: -3, y: 0, z: 2, radius: 0.4, length: 2.6, lying: false });
  buildColumnDrum(mKit.wall, mRng, { x: 2.5, y: 0, z: 2.5, radius: 0.38, length: 2.0, lying: true, yaw: 0.4 });
  buildRuinWall(mKit.stone, mRng, { ax: 6, az: -4, bx: 10, bz: 4, tall: 2.4 });
  buildBarnDoors(mKit.wood, mRng, { z: -1 });
  buildCraterBowl({ builders: mKit, random: mRng, x: -7, z: 5, crater: { x: -7, z: 5, r: 3.5, deep: 0.8 } });
  buildRubbleMound({ builders: mKit, random: mRng, x: 7, z: 5, radius: 2.2, height: 0.9 });
  buildThing(mKit, 'lampStand', { at: standing(-1.5, 0, -2.5) });
  addWallLantern(mKit, { group: masonryScene, x: -5.6, y: 2.4, z: -3.5, out: 0, ground: 0 });
  addStillPool(masonryScene, { x: 0, y: 0.04, z: 0.2, width: 3.2, depth: 2.2 });
  const mStoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  mKit.stone.mesh(mStoneMat, masonryScene);
  mKit.wall.mesh(mStoneMat, masonryScene);
  mKit.trim.mesh(mStoneMat, masonryScene);
  mKit.cloth.mesh(mStoneMat, masonryScene);
  mKit.earth.mesh(mStoneMat, masonryScene, false);
  mKit.rock.mesh(mStoneMat, masonryScene);
  mKit.wood.mesh(mStoneMat, masonryScene);
  buildMesaCliff({ x: 0, z: -18, r: 9 }, (x, z) => (Math.hypot(x, z + 18) < 7 ? 7 : 0), { noise: noise.vnoise }).mesh(
    mStoneMat,
    masonryScene,
  );
  buildMesaCap({ x: 0, z: -18, r: 9 }, 7, { noise: noise.vnoise }).mesh(mStoneMat, masonryScene);
  const earthForms = new GB(),
    flat = () => 0,
    clay = () => [0.42, 0.34, 0.25];
  layEarthRows(earthForms, rampRows({ from: [9, -12], to: [16, -2], wide: [4, 7], level: [6.8, 0], ground: flat, flank: 2 }), clay);
  layEarthRows(
    earthForms,
    ridgeRows({
      line: [
        [-14, -6],
        [-10, 2],
        [-13, 9],
      ],
      ground: flat,
      height: 1.6,
      base: 2,
      noise: noise.vnoise,
    }),
    clay,
  );
  // a weathered knoll beside them, sand banked at its foot
  layKnoll(
    earthForms,
    knollRings({ x: 20, z: 10, radius: a => 6 + Math.sin(a * 3) * 0.8, level: 3.5, ground: flat, noise: noise.vnoise, segments: 48 }),
    (x, y, z, part) => (part === 'sand' ? [0.55, 0.45, 0.3] : [0.62, 0.58, 0.5]),
  );
  earthForms.mesh(mStoneMat, masonryScene);

  const shapeBatches = createShapeBatches([cragRock(1, { fbm: noise.fbm }), fallenStone(1, 7, { vnoise: noise.vnoise })], 6);
  shapeBatches.put(TRS(-4, 0.3, 6, 1.4, 1.2, 1.4), [0.65, 0.6, 0.55]);
  shapeBatches.put(TRS(4, 0.3, 6, 1.2, 0.9, 1.2), [0.6, 0.56, 0.5]);
  shapeBatches.addTo(masonryScene, mStoneMat);

  const oxGeo = new THREE.BoxGeometry(0.6, 1.1, 1.6);
  const plough = createPloughTeam({ oxen: oxGeo, random: mRng, layer: null });
  plough.position.set(0, 0, 5.5);
  masonryScene.add(plough);

  const footShadows = createFootShadows({ scene: masonryScene, capacity: 8, layer: null });
  footShadows.begin();
  footShadows.add(0, 0, 5.5, 1.5, 25, 1);
  footShadows.end();

  // Every sort of small plant, in the one program they share.
  const plants = createSmallPlants({ seed: 13 });
  const plantGeos = [
    plants.plantGeometry('grass', 0),
    plants.plantGeometry('corn', 1),
    plants.plantGeometry('poppy', 0),
    shrubGeometry(SHRUBS.sage),
  ];
  plantGeos.forEach((geometry, i) => {
    const matrices = TRS(i * 2 - 3, 0, 8, 1.2, 1.4, 1.2).toArray(new Float32Array(16), 0);
    masonryScene.add(instancedMesh(geometry, plants.material, { matrices, colours: new Float32Array([0.2, 0.32, 0.1]) }));
  });

  const withMasonry = readPixels(renderer, target, masonryScene, masonryCam);
  const masonryDiff = diffPixels(baseBlank, withMasonry);
  if (masonryDiff < 300) throw new Error(`Masonry/tufts/plough/mesa did not draw: ${masonryDiff} px`);
  footShadows.dispose();
  for (const geometry of plantGeos) geometry.dispose();
  plants.material.dispose();
  oxGeo.dispose();
  mStoneMat.dispose();

  // 10. Scene playback visuals: blade trails, projectile pool, energy beams, props and instanced markers render cleanly.
  const playbackScene = new THREE.Scene();
  playbackScene.add(new THREE.DirectionalLight(0xffffff, 2.2).translateY(10).translateZ(10), new THREE.AmbientLight(0xffffff, 0.8));
  const playbackCam = new THREE.PerspectiveCamera(45, 1, 0.2, 200);
  playbackCam.position.set(0, 3.2, 10);
  playbackCam.lookAt(0, 1.5, 0);
  playbackCam.updateMatrixWorld(true);
  playbackCam.updateProjectionMatrix();
  const playbackBase = readPixels(renderer, target, playbackScene, playbackCam);

  const trails = createBladeTrailPool({ scene: playbackScene, layer: 0 });
  const trail = trails.acquire();
  trail.n = 0;
  trail.life = 0.25;
  trail.mesh.visible = true;
  const ta = new THREE.Vector3();
  const tb = new THREE.Vector3();
  for (let i = 0; i < 6; i++) {
    ta.set(-2.5 + i * 0.4, 1.0, 0);
    tb.set(-2.2 + i * 0.4, 2.4, 0.3);
    trails.push(trail, ta, tb);
  }
  const projPool = createProjectilePool({
    scene: playbackScene,
    resolvePos: (spec, out) => out.set(spec[0], spec[1], spec[2]),
    groundAt: () => 0,
    layer: 0,
  });
  projPool.launch('quarrel', [-3, 1.6, 0], [3, 1.6, 0], 0.4);
  projPool.update(0.16);
  const sceneBeams = createEnergyBeams({
    scene: playbackScene,
    resolvePos: (spec, out) => out.set(spec[0], spec[1], spec[2]),
    groundAt: () => 0,
    colors: { test: [0.3, 0.7, 1] },
    styles: { test: { speed: 75, arc: 0.02, writhe: 0.35 } },
  });
  sceneBeams.start('test', [-3.5, 2.2, -1], [3.5, 2.2, -1], 2.0);
  for (let i = 0; i < 6; i++) sceneBeams.update(0.08);
  const propBoxGeo = new THREE.BoxGeometry(1.1, 1.1, 1.1);
  const propBoxMat = new THREE.MeshStandardMaterial({ color: 0xd4a44a, roughness: 0.4 });
  const propLight = new THREE.PointLight(0xffbd70, 0, 6);
  playbackScene.add(propLight);
  const tool = new GB(),
    toolMat = new THREE.MeshStandardMaterial({ vertexColors: true });
  buildTool(tool, 'mallet');
  const toolMesh = tool.mesh(toolMat, null, false);
  toolMesh.matrixAutoUpdate = true;
  toolMesh.userData.light = { offset: [0, 0.3, 0], power: 16 };
  const sceneProps = createSceneProps({
    scene: playbackScene,
    makers: { crate: () => new THREE.Mesh(propBoxGeo, propBoxMat), mallet: () => toolMesh },
    makeLight: () => ({
      move(point, power) {
        propLight.position.copy(point);
        propLight.intensity = power;
      },
      release() {
        propLight.intensity = 0;
      },
    }),
  });
  sceneProps.show('crate', -1.8, 0.55, 0.8, 1);
  sceneProps.show('mallet', 1.1, 1.15, 1.4, 2);
  sceneProps.update(0.05);
  if (propLight.intensity !== 16 || Math.abs(propLight.position.y - 1.75) > 1e-5) throw new Error('The light did not follow its prop');
  const sceneMarkers = createSceneMarkers({
    camera: playbackCam,
    defaultParent: playbackScene,
    getViewport: () => ({ width: SIZE, height: SIZE }),
    labelRange: createLabelRange(2, 30, 5, 5),
  });
  sceneMarkers.addMarkers([
    { ev: { id: 'm1', title: 'Test Marker' }, spaceId: 's', parent: playbackScene, x: 2.2, y: 0, z: 0, roof: null },
  ]);
  sceneMarkers.refresh({ shown: true, isDone: () => false, isEligible: () => true });
  sceneMarkers.update({ time: 0.4, spaceId: 's' });
  const withPlayback = readPixels(renderer, target, playbackScene, playbackCam);
  const playbackDiff = diffPixels(playbackBase, withPlayback);
  if (playbackDiff < 120) throw new Error(`Scene playback pieces did not draw: ${playbackDiff} px`);
  sceneProps.clear();
  if (propLight.intensity || !propLight.visible) throw new Error('Hiding the prop must dim the light');
  trails.dispose();
  projPool.dispose();
  sceneBeams.dispose();
  propBoxGeo.dispose();
  propBoxMat.dispose();
  toolMesh.geometry.dispose();
  toolMat.dispose();

  // 11. Stone halls, tiled cedar grove, ground drape with pebbles, rubble stone, crater dip and flower drift render cleanly.
  const hallScene = new THREE.Scene();
  hallScene.add(new THREE.DirectionalLight(0xffffff, 2.2).translateY(14).translateZ(12), new THREE.AmbientLight(0xffffff, 0.9));
  const hallCam = new THREE.PerspectiveCamera(48, 1, 0.2, 240);
  hallCam.position.set(0, 7, 18);
  hallCam.lookAt(0, 1.5, 0);
  hallCam.updateMatrixWorld(true);
  hallCam.updateProjectionMatrix();
  const hallBase = readPixels(renderer, target, hallScene, hallCam);

  const hallStone = new GB();
  const hallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const halls = createStoneHalls({ hash: createHash(17) });
  const hallK = { B: { stone: hallStone }, solid: [], O: { x: 0, z: 0 } };
  halls.wall(hallK, [-6, -4], [6, -4], 0, 3.4, [{ at: 6, w: 1.6, h: 2.2 }]);
  halls.flags(hallK, -6, 6, -4, 4, 0);
  halls.barrelVault(hallK, -6, 6, -4, 4, 3.0, 1.6);
  hallStone.add(createRubbleStone({ seed: 29 }), [0.55, 0.5, 0.45], TRS(-3, 0, 4, 1.4, 1.2, 1.4));
  hallStone.mesh(hallMat, hallScene);

  const grove = scatterTreeGrove({
    parent: hallScene,
    seed: 19,
    random: mulberry32(19),
    x: 0,
    z: -12,
    rx: 8,
    rz: 4,
    count: 5,
  });

  const drapeNoise = createNoise(23);
  const drapeKit = createGroundDrape({ fbm: drapeNoise.fbm });
  const drapePatches = drapeKit.groundPatches();
  const craterSpec = { x: 0, z: 6, r: 4, deep: 0.9 };
  const drapeAt = { x0: 0, z0: 0, Y: (x, z) => craterDip(craterSpec, x - craterSpec.x, z - craterSpec.z, drapeNoise.vnoise) };
  drapeKit.drape(drapePatches, drapeAt, mulberry32(23), 0, 6, 8, 5, [0.42, 0.36, 0.28], 0.05, 0.1, 'trodden');
  drapePatches.mesh(hallScene);

  const drift = createDrifts({ vnoise: drapeNoise.vnoise }).driftOf('poppy', 12, 18);
  if (!(drift >= 0 && drift <= 1)) throw new Error('Invalid flower drift');

  const withHalls = readPixels(renderer, target, hallScene, hallCam);
  const hallsDiff = diffPixels(hallBase, withHalls);
  if (hallsDiff < 250) throw new Error(`Stone halls/grove/drape did not draw: ${hallsDiff} px`);
  grove.dispose();
  hallMat.dispose();

  // 12. Troop director with mounts, carried standards, and ballistic volleys draws cleanly in WebGL.
  const troopScene = new THREE.Scene();
  troopScene.add(new THREE.DirectionalLight(0xffffff, 2.2).translateY(14).translateZ(12), new THREE.AmbientLight(0xffffff, 0.8));
  const troopCam = new THREE.PerspectiveCamera(45, 1, 0.2, 200);
  troopCam.position.set(0, 5.5, 18);
  troopCam.lookAt(0, 1.8, 0);
  troopCam.updateMatrixWorld(true);
  troopCam.updateProjectionMatrix();
  const troopBase = readPixels(renderer, target, troopScene, troopCam);

  const troopProps = createProps({ houseKit, shapes: fitShapes, vnoise: noise.vnoise, hash });
  const troopKitMeshes = createHouseKitMeshes({ materials: createHouseKitMaterials({ doubleSide: true }) });
  const troopMounts = createTroopMounts({ camera: troopCam });
  const troopStandards = createTroopStandards({
    kitNew: houseKit.kitNew,
    kitAt: houseKit.kitAt,
    kitInstanced: troopKitMeshes.kitInstanced,
    propStandard: troopProps.propStandard,
    getFrame: () => 1,
    standardOf: id => (id === 'north' ? [0x6e2824, 0xd4c298] : [0x24466b, 0xc8c0a8]),
  });
  let troopTime = 0;
  const kinds = createKindList();
  defineKind('people', 'steppe', { looks: ['fur'], bearer: 'fur bearer' }, { list: kinds });
  const troopCrowd = createCrowdSystem({
    kinds,
    scene: troopScene,
    camera: troopCam,
    renderer,
    groundAt: () => 0,
    getTime: () => troopTime,
    getFrame: () => 1,
    getLightDir: () => sky.sun.position,
  });
  const director = createTroopDirector({
    kinds,
    seed: 11,
    camera: troopCam,
    getTime: () => troopTime,
    addCrowd: (list, tones, cx, cz, near, kind, _bodyId, spaceId) => troopCrowd.addCrowd(list, tones, cx, cz, near, kind, null, spaceId),
    standardOf: id => (id === 'north' ? [0x6e2824, 0xd4c298] : [0x24466b, 0xc8c0a8]),
    makeMounts: troopMounts.makeMounts,
    makeHerd: troopMounts.makeHerd,
    makeStandards: troopStandards.makeStandards,
  });
  const troopSpace = { id: 'world', group: troopScene, ground: () => 0 };
  const tickTroops = director.raiseHost(troopSpace, 'demo', [
    {
      originX: 0,
      originZ: 0,
      troops: {
        northGuard: { body: 'north', kind: 'trooper', tones: [0x6e2824], n: 8, wide: 4, at: [-4, 0], face: [4, 0] },
        southLancers: {
          body: 'south',
          kind: 'steppe',
          tones: [0x24466b],
          n: 4,
          wide: 2,
          gap: [2.2, 3],
          mounted: true,
          lance: true,
          at: [4, 0],
          face: [-4, 0],
        },
      },
    },
  ]);
  troopCrowd.build();
  await Promise.resolve();
  await Promise.resolve();
  director.cue('demo', [0, 'cue', 'demo', 'fight', ['northGuard', 'southLancers'], 1.0], { x: 0, z: 0 });
  troopTime = 0.5;
  tickTroops(0.25);
  troopCrowd.updateCrowds();
  const withTroops = readPixels(renderer, target, troopScene, troopCam);
  const troopDiff = diffPixels(troopBase, withTroops);
  if (troopDiff < 120) throw new Error(`Troop director pieces did not draw: ${troopDiff} px`);
  troopCrowd.dispose();

  // 13. Set pieces: rock outcrop, cavern crystal, ice cliff + ice material, root branch, curtains, placeInstances, addFlame.
  const setScene = new THREE.Scene();
  setScene.background = new THREE.Color(0x0c141d);
  setScene.add(new THREE.HemisphereLight(0xdce8f8, 0x3a3228, 1.3));
  const setSun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  setSun.position.set(16, 20, 18);
  setScene.add(setSun);
  const setCam = new THREE.PerspectiveCamera(45, 1, 0.2, 260);
  setCam.position.set(0, 8, 28);
  setCam.lookAt(0, 3, 0);
  setCam.updateProjectionMatrix();
  const setBase = readPixels(renderer, target, setScene, setCam);

  const setGb = new GB();
  buildOutcrop(setGb, () => 0, { x: -7, z: -2, rx: 4, rz: 4, h: 7, beds: 3, seed: 5 });
  growRootBranch(setGb, mulberry32(5), [-2, 0.4, 2], {
    direction: [1, 0.2, 0.2],
    length: 5,
    radius: 0.25,
    color: [0.35, 0.24, 0.16],
    branches: 2,
    depth: 1,
  });
  const setRockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  setGb.mesh(setRockMat, setScene);

  const setCrystalMat = createCrystalMaterial();
  const setCrystal = buildCavernCrystal(7, -2, () => 0, { radius: 3, column: { x: 7, z: -2, h: 4 }, random: mulberry32(7), clusters: 6 });
  setCrystal.mesh(setCrystalMat, setScene);

  const setIceField = createIceCliffField({ half: 8, ends: 3, tall: 7, step: 1, bodies: 0 });
  const setIceInto = {
    solid: new GB(),
    pane: new GB(),
    plug: new GB(),
    teeth: new GB(),
    deep: new GB(),
    socket: new GB(),
    veils: [new GB(), new GB()],
  };
  buildIceCliffSheet(setIceField, { x: 0, z: -8 }, () => 0, mulberry32(11), setIceInto);
  buildPuddleIce(setIceInto.pane, { x: 0, z: -2 }, () => 0, mulberry32(12), { x: 0, z: 3, radius: 2 });
  const setIceTex = createIceSheetTexture({ size: 32, seed: 2 });
  const setIceMat = createIceMaterial({ sheet: setIceTex, glow: 0.2 });
  setIceInto.solid.mesh(setIceMat, setScene);

  const setFalls = createFallingWaterSheets(setScene, {
    origin: { x: 0, z: 3 },
    cylinders: [{ topRadius: 1.2, bottomRadius: 1.3, height: 2.5, y: 1.5, segments: 20 }],
  });
  setFalls.setTime(1.2);
  const riverFalls = createWaterfalls({
    parent: setScene,
    rivers: [
      {
        points: Array.from({ length: 20 }, (_, i) => [i - 10, -6]),
        levels: Array.from({ length: 20 }, (_, i) => (i < 9 ? 5 : i < 12 ? 5 - (i - 8) * 1.4 : 0.6)),
        width: 3,
      },
    ],
    ground: () => 0,
  });
  if (riverFalls.reaches[0].length !== 1 || riverFalls.meshes.length !== 3) throw Error('the river does not fall');
  const setDust = createDustCurtain({ parent: setScene, x: 0, y: 0, z: 0, rings: [14], height: 12, around: 24, up: 4 });
  setDust.update(1.4, 0.8, 0.9);
  const setShapes = createUnitShapes();
  addFlame(setScene, { x: 0, y: 2.2, z: 4, size: 0.5, shapes: setShapes });
  placeInstances({
    geometry: setShapes.box,
    material: setRockMat,
    capacity: 3,
    parent: setScene,
    place(put) {
      put(TRS(-3, 0, 4, 1, 1, 1));
      put(TRS(3, 0, 4, 1, 1, 1));
    },
  });

  const withSets = readPixels(renderer, target, setScene, setCam);
  const setPiecesDiff = diffPixels(setBase, withSets);
  if (setPiecesDiff < 250) throw new Error(`Set pieces did not draw: ${setPiecesDiff} px`);
  setFalls.dispose();
  setDust.dispose();
  setIceMat.dispose();
  setIceTex.dispose();
  setCrystalMat.dispose();
  setRockMat.dispose();

  // 14. Stone bridge masonry, wall-dashing spiders, and road convoy renderer draw cleanly in WebGL.
  const bridgeScene = new THREE.Scene();
  bridgeScene.add(new THREE.DirectionalLight(0xffffff, 2.2).translateY(22).translateZ(20), new THREE.AmbientLight(0xffffff, 0.8));
  const bridgeCam = new THREE.PerspectiveCamera(45, 1, 0.2, 300);
  bridgeCam.position.set(16, 12, 26);
  bridgeCam.lookAt(0, 5, 0);
  bridgeCam.updateMatrixWorld(true);
  bridgeCam.updateProjectionMatrix();
  const bridgeBase = readPixels(renderer, target, bridgeScene, bridgeCam);
  const bridgeStone = new GB();
  const bridgeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  buildArchBridge(
    bridgeStone,
    { x: 0, z: -4, y: 10, len: 36, rot: 0 },
    { ground: x => (Math.abs(x) < 10 ? 1 : 7), random: mulberry32(31), archRadius: 9 },
  );
  buildSegmentalBridge(
    bridgeStone,
    { x: 0, z: 10, y: 4.5, len: 16, w: 2.8, river: 6, rot: 0 },
    { ground: () => 1.5, random: mulberry32(37) },
  );
  const bridgeMesh = bridgeStone.mesh(bridgeMat, bridgeScene);
  const withBridges = readPixels(renderer, target, bridgeScene, bridgeCam);
  const bridgeDiff = diffPixels(bridgeBase, withBridges);
  if (bridgeDiff < 250) throw new Error(`Stone bridges did not draw: ${bridgeDiff} px`);

  const spiderScene = new THREE.Scene();
  spiderScene.add(new THREE.DirectionalLight(0xffffff, 2.2).translateY(6).translateZ(10), new THREE.AmbientLight(0xffffff, 0.9));
  const spiderCam = new THREE.PerspectiveCamera(45, 1, 0.1, 80);
  spiderCam.position.set(0, 1.5, 4.5);
  spiderCam.lookAt(0, 1.5, 0);
  spiderCam.updateMatrixWorld(true);
  spiderCam.updateProjectionMatrix();
  const wallBg = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 0.4), new THREE.MeshStandardMaterial({ color: 0xc8bfa8, roughness: 0.95 }));
  wallBg.position.set(0, 1.5, -0.2);
  spiderScene.add(wallBg);
  const { surfaceMaterial } = createSurfaceMaterialFactory({ shadowedTranslucency: false });
  const wallSpiders = createWallCrawlers({
    bodies: { near: spiderBody(), far: spiderBody({ far: true }) },
    gait: SPIDER_GAIT,
    material: motion => surfaceMaterial({ kind: 'tri', vc: true, tex: null, relief: false, skin: true, hide: true, motion }),
    eye: spiderCam.position,
    count: 10,
    origin: { x: 0, z: 0 },
    x0: -3.2,
    x1: 3.2,
    y0: 0,
    height: 3.0,
    halfWidth: 0.04,
    sides: [1],
    size: 0.3,
    random: mulberry32(43),
  });
  spiderScene.add(wallSpiders.mesh);
  wallSpiders.crawl(0.4);
  const spidersT0 = readPixels(renderer, target, spiderScene, spiderCam);
  wallSpiders.crawl(3.8);
  const spidersT1 = readPixels(renderer, target, spiderScene, spiderCam);
  const spiderMove = diffPixels(spidersT0, spidersT1);
  if (spiderMove < 12) throw new Error(`Wall crawlers did not draw or move: ${spiderMove} px`);

  const convoyScene = new THREE.Scene();
  convoyScene.add(new THREE.DirectionalLight(0xffffff, 2.2).translateY(14).translateZ(14), new THREE.AmbientLight(0xffffff, 0.8));
  const convoyCam = new THREE.PerspectiveCamera(45, 1, 0.2, 200);
  convoyCam.position.set(0, 3.2, 9.5);
  convoyCam.lookAt(0, 1.2, 0.8);
  convoyCam.updateMatrixWorld(true);
  convoyCam.updateProjectionMatrix();
  const convoyBase = readPixels(renderer, target, convoyScene, convoyCam);
  let convoyTime = 0;
  const convoyCrowd = createCrowdSystem({
    scene: convoyScene,
    camera: convoyCam,
    renderer,
    groundAt: () => 0,
    getTime: () => convoyTime,
    getFrame: () => 1,
    getLightDir: () => sky.sun.position,
  });
  const convoyVehicles = createVehicleTrains({
    kitNew: houseKit.kitNew,
    kitInstanced: troopKitMeshes.kitInstanced,
    movingVehicle: troopProps.movingVehicle,
  });
  const convoyMounts = createTroopMounts({ camera: convoyCam, makeVehicles: convoyVehicles.makeVehicles });
  const convoySystem = createRoadTrafficRenderer({
    entries: [['lane', 'caravan']],
    specs: {
      caravan: {
        pace: 0.9,
        members: [
          ['rider', 4.5, 0.8],
          ['oxWagon', 0, 0.8],
          ['oxCart', -7.5, 0.8],
          ['walker', 2.6, 1.9],
        ],
      },
    },
    roads: [
      {
        id: 'lane',
        pts: [
          [-140, 0],
          [140, 0],
        ],
      },
    ],
    ground: () => 0,
    group: convoyScene,
    spaceId: 'lane',
    camera: convoyCam,
    random: mulberry32(71),
    addCrowd: (list, tones, cx, cz, near, kind, _beasts, spaceId) => convoyCrowd.addCrowd(list, tones, cx, cz, near, kind, null, spaceId),
    loadAssets: () => ({
      makeMounts: convoyMounts.makeMounts,
      makeHerd: convoyMounts.makeHerd,
      orderBeasts: convoyMounts.orderBeasts,
      makeVehicles: convoyVehicles.makeVehicles,
    }),
  });
  // Place the convoy right in front of the camera for the render check.
  convoySystem.convoys[0].s = 140;
  convoyCrowd.build();
  convoySystem.tick(0.2);
  await convoyMounts.orderBeasts(); // the convoy sets out once its beasts are cast, a little a frame
  for (let k = 0; k < 6; k++) await Promise.resolve();
  convoySystem.tick(0.2);
  for (let k = 0; k < 6; k++) await Promise.resolve();
  convoyTime = 0.6;
  convoySystem.tick(0.2);
  convoyCrowd.updateCrowds();
  const withConvoy = readPixels(renderer, target, convoyScene, convoyCam);
  const convoyDiff = diffPixels(convoyBase, withConvoy);
  if (convoyDiff < 80) throw new Error(`Road convoy renderer did not draw: ${convoyDiff} px`);
  convoySystem.dispose();
  convoyCrowd.dispose();
  wallSpiders.dispose();
  wallBg.geometry.dispose();
  wallBg.material.dispose();
  bridgeMesh.geometry.dispose();
  bridgeMat.dispose();

  // 15. Works pieces: quarry face, mine props, ground cracks, storm silhouette, calm dome, hanging chain and quay wall.
  const worksScene = new THREE.Scene();
  worksScene.background = new THREE.Color(0x141b24);
  worksScene.add(new THREE.HemisphereLight(0xdce8f8, 0x3a3228, 1.3));
  const worksSun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  worksSun.position.set(16, 20, 18);
  worksScene.add(worksSun);
  const worksCam = new THREE.PerspectiveCamera(45, 1, 0.2, 260);
  worksCam.position.set(0, 9, 26);
  worksCam.lookAt(0, 3, 0);
  worksCam.updateProjectionMatrix();
  const worksBase = readPixels(renderer, target, worksScene, worksCam);

  const worksMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const worksGb = new GB();
  const worksPts = [];
  for (let i = 0; i <= 8; i++) worksPts.push({ x: -10 + i * 2.5, z: -6, nx: 0, nz: 1, y0: 0, top: 6, cap: 4, dust: [0.6, 0.56, 0.48] });
  buildQuarryFace(worksGb, worksPts, { floor: 0, bed: 2.2, cap: 4, tones: [0xd9d1b9, 0xcfc6ab], capTone: 0xcdc5ae, seed: 3 });
  const worksRng = mulberry32(31);
  const worksMine = createMineProps({ shapes: setShapes });
  const worksFrame = worksMine.frame({ x: 0, y: 0, z: -4, ahead: [0, 1] });
  worksMine.propTimbering(worksGb, worksFrame, worksRng, { half: 3, sets: 2 });
  worksMine.propTrack(worksGb, worksGb, worksFrame, worksRng, { run: 8, lift: () => 0, from: -1 });
  worksMine.propWatchTower(worksGb, { x: 8, y: 0, z: 0 }, worksRng);
  createHarbourKit({ shapes: setShapes }).quayWall(worksGb, worksRng, {
    width: 18,
    level: () => 0.4,
    out: 6,
    foot: -2,
    stone: 0xb7ae98,
    bollards: { half: 6, step: 4, at: 7.5 },
  });
  worksGb.mesh(worksMat, worksScene);

  const worksCracks = createGroundCracks({ parent: worksScene, centre: { x: -4, z: 4 }, ground: () => 0, random: mulberry32(7) });
  worksCracks.front.value = 12;
  worksCracks.heat.value = 0.85;
  worksCracks.mesh.visible = true;

  const silhouetteGeo = new THREE.ConeGeometry(3, 10, 8);
  const silhouetteMat = createStormSilhouetteMaterial({ show: { value: 0.9 }, time: { value: 1.5 } });
  const silhouetteMesh = new THREE.Mesh(silhouetteGeo, silhouetteMat);
  silhouetteMesh.position.set(-7, 5, -2);
  worksScene.add(silhouetteMesh);

  const worksDome = createCalmDome({ parent: worksScene, radius: 5, opacity: 0.14, at: { x: 5, y: 0, z: 5 } });
  worksDome.visible = true;

  const worksChain = createHangingChain({ parent: worksScene, spans: 2 });
  worksChain.begin();
  worksChain.from.set(-6, 3, 6);
  worksChain.to.set(-2, 3, 6);
  worksChain.addSpan();
  worksChain.from.set(-2, 3, 6);
  worksChain.to.set(2, 3, 6);
  worksChain.addSpan();
  worksChain.finish();

  const withWorks = readPixels(renderer, target, worksScene, worksCam);
  const worksDiff = diffPixels(worksBase, withWorks);
  if (worksDiff < 250) throw new Error(`Works pieces did not draw: ${worksDiff} px`);
  worksCracks.dispose();
  worksChain.dispose();
  worksDome.geometry.dispose();
  worksDome.material.dispose();
  silhouetteGeo.dispose();
  silhouetteMat.dispose();
  worksMat.dispose();

  noiseTex.dispose();
  fortMesh.geometry.dispose();
  fortMesh.material.dispose();
  tussocks.dispose();
  trees.dispose();
  fence.geometry.dispose();
  fence.material.dispose();
  crowd.dispose();
  water.dispose();
  orbit.dispose();
  sky.dispose();
  target.dispose();
  renderer.dispose();
  return `PASS sky/water ${waterDrawn} px (${waterMoved} moved), house ${houseDiff} px, stillMesh ${blockShift} px, crowd ${crowdDiff} px, stage ${stageDiff} px, ground-props ${groundPropsDiff} px, fittings ${fittingsDiff} px, ruins ${ruinsDiff} px, masonry ${masonryDiff} px, playback ${playbackDiff} px, ground-last ${hallsDiff} px, troops ${troopDiff} px, set-pieces ${setPiecesDiff} px, bridges ${bridgeDiff} px, wall-spiders ${spiderMove} px, convoy ${convoyDiff} px, works ${worksDiff} px`;
}
