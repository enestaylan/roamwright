import * as THREE from 'three';
import { buildGroundSquareShowcase } from './land-square.js';
import {
  FLOWER_KINDS,
  GeometryBuilder,
  buildBarnDoors,
  buildHaystacks,
  buildSegmentalBridge,
  buildStonePile,
  createCragLibrary,
  createFigureAssembler,
  createFigureBuilder,
  createLivestockCache,
  createPloughTeam,
  createTuftMaterial,
  createUnitShapes,
  drystoneStone,
  geometryOf,
  layRoads,
  meshSprings,
  meshStreamBanks,
  mulberry32,
  planDrystoneWall,
  planRoadBridges,
  planSprings,
  planStreamBanks,
  tuftGeometry,
} from 'roamwright';
import { instanceArrays, instancedMesh, putInstance } from 'roamwright/geometry/instances.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { SRGB2LIN } from 'roamwright/math/color.js';
import { spacedCurve } from 'roamwright/math/curve.js';
import { lerp, TAU } from 'roamwright/math/scalar.js';

// Roads, river springhead, stoned banks, crag boulders, drystone farmstead with barn doors, haystacks, stone pile,
// oxen plough team with ploughman, and flowering meadow tufts for examples/land.js.
export function buildLandFeatures({
  worldGroup,
  camera,
  land,
  waters,
  groundExact,
  roadGround = groundExact,
  sea,
  shoreZ,
  tones,
  seed,
  fbm,
  vnoise,
}) {
  const roadColor = (tone, mul) => ({ r: SRGB2LIN[tone[0]] * mul, g: SRGB2LIN[tone[1]] * mul, b: SRGB2LIN[tone[2]] * mul });
  const roadSoil = roadColor(tones.debris, 0.72),
    roadVerge = roadColor(tones.grass, 0.9);
  layRoads({
    roads: land.roads.map(r => ({ pts: r.pts, w: r.w, crown: 0.15, fadeStart: 20, fadeEnd: 20 })),
    parent: worldGroup,
    ground: roadGround,
    soil: () => roadSoil,
    verge: () => roadVerge,
    material: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, transparent: true }),
  });

  const shapes = createUnitShapes(fbm);
  const crags = createCragLibrary({ fbm, vnoise });
  const [river] = waters.channels;
  const riverPts = river.line.filter(([, z]) => z <= shoreZ + 10);
  const bed = Float32Array.from(riverPts, ([x, z]) => groundExact(x, z) - 0.4);
  const level = Float32Array.from(riverPts, (_, i) =>
    Math.max(river.level(Math.min(1, i / Math.max(1, river.mouthT * (river.n - 1)))), sea + 0.06),
  );
  const plans = planStreamBanks({
    rivers: [{ fine: riverPts, bed, level, w: river.width }],
    waterLevel: sea,
    ground: groundExact,
    random: mulberry32(seed * 41),
  });
  meshStreamBanks({
    plans,
    stone: { geometry: crags.fallenStone(1, seed * 11), material: new THREE.MeshStandardMaterial({ roughness: 0.92 }) },
    log: { geometry: shapes.cyl, material: new THREE.MeshStandardMaterial({ roughness: 0.95 }) },
    parent: worldGroup,
  });
  meshSprings({
    plans: planSprings({
      rivers: [{ fine: riverPts, level, w: river.width }],
      ground: groundExact,
      noise: vnoise,
      random: mulberry32(seed * 47),
    }),
    parent: worldGroup,
    crag: fineness => crags.crag(fineness),
  });

  // Segmental stone arch bridge where the valley road crosses the river near the ford.
  const plannedBridges = planRoadBridges({
    roads: land.roads.map(r => ({ fine: spacedCurve(r.pts, 1.5), w: r.w })),
    rivers: [{ kind: 'stream', name: 'river', fine: spacedCurve(riverPts, 1.5), w: river.width }],
    ground: groundExact,
    streamThreshold: 6,
  });
  if (plannedBridges.bridges.length) {
    const bridgeBuilder = new GeometryBuilder();
    const bridgeRng = mulberry32(seed * 83);
    for (const crossing of plannedBridges.bridges) {
      buildSegmentalBridge(bridgeBuilder, crossing, { ground: groundExact, random: bridgeRng, rise: 2.8, archMargin: 2 });
    }
    bridgeBuilder.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), worldGroup);
  }

  const wallRng = mulberry32(seed * 53);
  const wallCorners = [
    [168, 62],
    [224, 66],
    [220, 118],
    [164, 114],
  ];
  const stones = [],
    tintsOut = [];
  for (let i = 0; i < wallCorners.length; i++) {
    const a = wallCorners[i],
      b = wallCorners[(i + 1) % wallCorners.length];
    const segs = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6));
    for (let s = 0; s < segs; s++) {
      if (i === 0 && s === Math.floor(segs / 2)) continue; // gateway facing the road
      const p0 = [lerp(a[0], b[0], s / segs), lerp(a[1], b[1], s / segs)];
      const p1 = [lerp(a[0], b[0], (s + 1) / segs), lerp(a[1], b[1], (s + 1) / segs)];
      const planned = planDrystoneWall(p0, p1, 0.95, wallRng, { ground: groundExact });
      stones.push(...planned.stones);
      tintsOut.push(...planned.tints);
    }
  }
  const wallMesh = instancedMesh(drystoneStone(vnoise), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }), {
    matrices: new Float32Array(stones),
    colours: new Float32Array(tintsOut),
  });
  wallMesh.castShadow = wallMesh.receiveShadow = true;
  worldGroup.add(wallMesh);

  const placeProp = (build, x, z, roughness, yaw = 0) => {
    const gb = new GeometryBuilder();
    build(gb);
    const mesh = gb.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness }), worldGroup);
    if (mesh) {
      mesh.position.set(x, groundExact(x, z), z);
      mesh.rotation.y = yaw;
      mesh.updateMatrix();
    }
  };
  placeProp(gb => buildHaystacks(gb, mulberry32(seed * 59), { noise: vnoise, box: shapes.box }), 196, 84, 0.96);
  placeProp(gb => buildStonePile(gb, mulberry32(seed * 61), { rock: shapes.rock }), 206, 78, 0.92);

  // Weatherboarded timber barn with Roamwright's braced double barn doors facing the yard.
  const barnRng = mulberry32(seed * 67);
  placeProp(
    gb => {
      const w = 8.4,
        d = 5.9,
        h = 3.9,
        rise = 2.0;
      const wallCol = C(0x7c674c, 0.08, barnRng);
      const roofCol = C(0x6e4a38, 0.1, barnRng);
      gb.box(0, -0.5, 0, w, h + 0.5, d, wallCol);
      // Gable end triangles built with triangular prisms along the ridge.
      const slope = Math.hypot(d * 0.5 + 0.45, rise);
      const pitch = Math.atan2(rise, d * 0.5 + 0.45);
      for (const s of [-1, 1]) {
        // Pitched timber roof deck with overhanging eaves and ridge overlap.
        gb.box(0, h + rise * 0.5 - 0.08, s * (d * 0.25 + 0.12), w + 0.7, 0.24, slope, roofCol, 0, s * pitch);
        // Stepped timber courses filling each gable peak cleanly behind the eaves.
        for (let k = 0; k < 5; k++) {
          const f = (k + 0.5) / 5;
          gb.box(s * (w * 0.5 - 0.18), h + f * rise, 0, 0.36, rise / 5 + 0.04, d * (1 - f), wallCol);
        }
      }
      gb.box(0, h + rise + 0.04, 0, w + 0.76, 0.22, 0.28, C(0x523628, 0.08, barnRng));
      buildBarnDoors(gb, barnRng, { depth: d, box: shapes.box });
    },
    181,
    80,
    0.93,
    0.22,
  );

  // Yoked oxen plough team with a posed ploughman working the open strip inside the farmstead.
  const figureKit = createFigureBuilder();
  const figMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
  const { assembleFigure } = createFigureAssembler({ material: figMat, holds: figureKit.kit.holds });
  const buildFigure = (look, figSeed) => {
    const far = figureKit.buildBody(look, figSeed, 1);
    return assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, null);
  };
  const livestock = createLivestockCache();
  const team = createPloughTeam({
    oxen: livestock.cattleGeometry(false, false, 'ox'),
    random: mulberry32(seed * 71),
    camera: null,
    seenDistance: 0,
    buildFigure,
    shapes,
    layer: null,
  });
  const px = 198,
    pz = 102;
  team.position.set(px, groundExact(px, pz), pz);
  team.rotation.set(0, -0.45, 0, 'YXZ');
  worldGroup.add(team);

  // Flowering meadow tufts (poppies, daisies, buttercups, grain ears) swaying in the wind around the farmstead.
  const tuftRng = mulberry32(seed * 79);
  const tuftGeo = tuftGeometry({ seed: seed * 37 + 5 });
  const uTime = { value: 0 };
  const uCam = { value: new THREE.Vector3(px, groundExact(px, pz), pz) };
  const uR = { value: 90 };
  const tuftMat = createTuftMaterial(uCam, uR, false, {
    uTime,
    uSunLight: { value: 1 },
    uWind: { value: new THREE.Vector3(1.1, 0, 0.4) },
  });
  const flowerKinds = [0, 0, 0, FLOWER_KINDS.poppy, FLOWER_KINDS.daisy, FLOWER_KINDS.buttercup, FLOWER_KINDS.ear];
  const tuftCount = 320;
  const tuftArr = instanceArrays(tuftCount);
  const flowerAttr = new Float32Array(tuftCount);
  let placed = 0;
  for (let i = 0; i < tuftCount; i++) {
    const tx = 166 + tuftRng() * 54;
    const tz = 68 + tuftRng() * 48;
    if (Math.hypot(tx - 181, tz - 80) < 7.5 || Math.hypot(tx - px, tz - pz) < 4.5) continue;
    const ty = groundExact(tx, tz) - 0.03;
    const wide = 0.6 + tuftRng() * 0.45;
    const tall = wide * (0.75 + tuftRng() * 0.55);
    const kind = flowerKinds[(tuftRng() * flowerKinds.length) | 0];
    putInstance(
      tuftArr,
      placed,
      TRS(tx, ty, tz, wide, tall, wide, tuftRng() * TAU),
      0.16 + tuftRng() * 0.08,
      0.24 + tuftRng() * 0.1,
      0.07 + tuftRng() * 0.04,
    );
    flowerAttr[placed] = kind ? kind * 4 + 1 + (i % 3) : 0;
    placed++;
  }
  tuftGeo.setAttribute('aFlower', new THREE.InstancedBufferAttribute(flowerAttr.subarray(0, placed), 1));
  const tufts = instancedMesh(tuftGeo, tuftMat, {
    matrices: tuftArr.matrices.subarray(0, placed * 16),
    colours: tuftArr.colours.subarray(0, placed * 3),
  });
  tufts.receiveShadow = true;
  tufts.frustumCulled = false;
  worldGroup.add(tufts);
  buildGroundSquareShowcase({ worldGroup, fbm, vnoise });

  return {
    update(elapsed) {
      uTime.value = elapsed;
      if (camera) uCam.value.copy(camera.position);
    },
  };
}
