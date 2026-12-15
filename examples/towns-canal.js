import * as THREE from 'three';
import { GeometryBuilder, buildSubsidence, createCanalNetwork, mulberry32 } from 'roamwright';
import { createHarbourProps } from 'roamwright/geometry/prop-harbour.js';
import { buildPoleScaffold } from 'roamwright/geometry/prop-scaffold.js';
import { townFrame } from 'roamwright/geometry/land-town-ground.js';
import { C } from 'roamwright/geometry/primitives.js';
import { sstep } from 'roamwright/math/scalar.js';

export const CANAL_QUARTER = { x: 0, z: 132 };
const TERRACE_Y = 3.0;

/**
 * Grades a level terrace for the canal quarter and cuts the terrain below the canal bed so meadow
 * ground never intersects the sunken canal water. Leaves the rest of the valley untouched.
 */
export function canalQuarterGround(x, z, baseY) {
  const lx = x - CANAL_QUARTER.x,
    lz = z - CANAL_QUARTER.z,
    // Blend toward terrace height within the quarter footprint
    inX = 1 - sstep(64, 82, Math.abs(lx)),
    inZ = 1 - sstep(43, 59, Math.abs(lz)),
    terrace = inX * inZ;
  if (terrace <= 1e-4) return baseY;
  let y = baseY * (1 - terrace) + TERRACE_Y * terrace;
  // Carve a trench along the canal polyline (u in [-48, 48], v = 0 -> world z = CANAL_QUARTER.z)
  const along = 1 - sstep(46, 54, Math.abs(lx)),
    across = 1 - sstep(4.2, 6.2, Math.abs(lz)),
    trench = along * across;
  y -= trench * 5.2;
  return y;
}

/**
 * Builds the canal quarter (cut navigable canal, lined masonry walls, mooring rings, water stairs,
 * stepped lock, arched street bridge, high tower-to-tower footbridge, tiered viewing galleries,
 * bulging older masonry, canal-side houses) and the building works around a subsiding palace wing.
 */
export function buildCanalQuarter({ worldGroup, ground, houseKit, kitStatic, shapes, seed }) {
  const group = new THREE.Group();
  worldGroup.add(group);

  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 });
  const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  const ironMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.55 });
  const poolMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.14,
    metalness: 0.18,
    transparent: true,
    opacity: 0.9,
  });

  // Town frame anchored at CANAL_QUARTER: local u = x, local v = -(z - CANAL_QUARTER.z)
  const frame = townFrame({ id: 'canal-quarter', plan: { yaw: 0 }, x: CANAL_QUARTER.x, z: CANAL_QUARTER.z });
  const Y = (u, v) => {
    const [wx, wz] = frame.world(u, v);
    // Canal coping stands at terrace level even where the trench is carved underneath
    return Math.max(TERRACE_Y, ground(wx, wz));
  };

  const grey = new GeometryBuilder();
  const wood = new GeometryBuilder();
  const iron = new GeometryBuilder();
  const orders = [];
  const K = { f: frame, Y, grey, wood, iron, orders, sp: { decks: [] }, solid: () => {} };

  const canalSpec = {
    id: 'grand',
    pts: [
      [-48, 0],
      [48, 0],
    ],
    width: 9.2,
    wallWidth: 1.2,
    closedStart: true,
    closedEnd: true,
    freeboard: 2.35,
    waterY: TERRACE_Y - 2.35,
    ringStep: 7.5,
    boats: [{ s: 23, length: 7.2 }, { s: 44, length: 5.6 }, { s: 76 }],
    locks: [{ s: 44, length: 14, drop: 1.25 }],
    stairs: [
      { s: 18, side: 1 },
      { s: 70, side: -1 },
    ],
    bridges: [{ s: 64, width: 6.2, archRise: 1.6 }],
    highBridges: [{ s: 82, height: 10.6, width: 3.2, span: 15.6 }],
    galleries: [{ s0: 6, s1: 30, side: 1, tiers: 2 }],
    bulges: [
      { s: 54, side: 1, protrude: 1.05 },
      { s: 30, side: -1, protrude: 0.9 },
    ],
  };

  const { buildCanalNetwork } = createCanalNetwork();
  buildCanalNetwork(K, { seed: seed + 17, canals: [canalSpec] });

  const canalGroup = new THREE.Group();
  canalGroup.position.set(CANAL_QUARTER.x, 0, CANAL_QUARTER.z);
  grey.mesh(stoneMat, canalGroup);
  wood.mesh(woodMat, canalGroup);
  iron.mesh(ironMat, canalGroup);
  for (const order of orders) order.mesh.mesh(poolMat, canalGroup, false);
  group.add(canalGroup);

  // The roadway crosses the canal at x=16. Keep the bridge approaches and
  // the viewing galleries open, with party walls between the shop fronts.
  const kit = houseKit.kitNew();
  const rng = mulberry32(seed + 47);
  const walls = [0xd6cbb6, 0xb18671, 0xc6987e, 0xbdb098];
  const roofs = [0x865945, 0x685044, 0x7c533c, 0x596164];
  const palX = CANAL_QUARTER.x + 30;
  const palZ = CANAL_QUARTER.z + 25;
  const palY = TERRACE_Y + 0.05;
  function terrace(left, right, z, count) {
    const width = (right - left) / count;
    for (let i = 0; i < count; ++i) {
      const n = 2 + Math.floor(rng() * 3);
      houseKit.genHouse(kit, {
        x: CANAL_QUARTER.x + left + (i + 0.5) * width,
        y: palY,
        z: CANAL_QUARTER.z + z,
        w: width - 0.1,
        d: 7 + rng(),
        h: n * 3,
        n,
        rot: z > 0 ? Math.PI : 0,
        form: rng() < 0.4 ? 'hip' : 'gable',
        style: 'camp',
        col: C(walls[Math.floor(rng() * walls.length)]),
        rc: C(roofs[Math.floor(rng() * roofs.length)]),
        rise: 2.1 + rng(),
        seed: (rng() * 1e9) | 0,
        party: [0, i ? 12 : 0, i + 1 < count ? 12 : 0],
        found: 0.8,
      });
    }
  }
  terrace(-53, -16, -17, 4);
  terrace(-14, 10, -14, 3);
  terrace(21, 54, -18, 4);
  terrace(-54, 10, -31, 7);
  terrace(21, 54, -31, 4);
  terrace(-54, -12, 15, 5);
  terrace(-10, 9, 15, 2);
  terrace(-54, 8, 28, 7);
  terrace(22, 53, 11.7, 4);
  terrace(51, 63, 0, 1);
  terrace(54, 63, 12, 1);
  terrace(54, 63, 22, 1);
  terrace(54, 63, 32, 1);
  terrace(54, 63, -10, 1);

  // A continuous bed below the staggered courses hides the cut through
  // the meadow. Only the upper faces of the flags need drawing.
  const yard = new GeometryBuilder();
  for (const side of [-1, 1]) {
    yard.box(0, TERRACE_Y - 1, side * 23.8, 128, 1.025, 36, C(0x736860));
    for (let row = 0; row < 45; row++) {
      const z = side === 1 ? 5.8 + row * 0.8 : -6.6 - row * 0.8;
      for (let i = -64 - (row % 2); i < 64; i += 2) {
        const col = C(row < 4 ? 0xb0a08e : 0x9d9083, 0.09, rng);
        const x = Math.max(-64, i),
          right = Math.min(64, i + 2) - 0.025;
        for (const [a, b] of [
          [x, z],
          [x, z + 0.78],
          [right, z],
          [right, z],
          [x, z + 0.78],
          [right, z + 0.78],
        ])
          yard.raw(a, palY, b, 0, 1, 0, ...col);
      }
    }
    yard.box(side * 56.6, TERRACE_Y - 1, 0, 14.8, 1.05, 11.6, C(0x9c8e7f));
  }
  yard.mesh(stoneMat, canalGroup);
  const { propCrane } = createHarbourProps({ shapes });
  houseKit.kitAt(kit, palX - 14, palY, palZ + 6, Math.PI / 2, false, B => propCrane(B, rng, true));
  houseKit.kitAt(kit, palX, palY, palZ, 0, false, B => {
    buildPoleScaffold(B.wood, { axis: 'z', x: -7.6, length: 12, bays: 4, levels: 4, poleHeight: 11, random: rng, shapes });
    for (const [x, z] of [
      [-16, -2],
      [-10, 8],
      [-12, 2],
      [2, 10],
    ])
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < 4 - row; i++)
          B.stone.box(x + i + row / 2, row * 0.44, z, 0.97, 0.44, 1.2, C(0xb6a68f, 0.14, rng), rng() * 0.06);
  });

  // Central pavilion crowned by an unfinished dome (exposed ribs, partial shell, timber mason's scaffold)
  houseKit.genHouse(kit, {
    x: palX,
    y: palY,
    z: palZ,
    w: 12.5,
    d: 12.5,
    h: 13,
    n: 4,
    rot: Math.PI,
    form: 'dome',
    domeUnfinished: { share: 0.46, ribs: 12, scaffold: true },
    style: 'camp',
    col: C(0xd6cbb4),
    rc: C(0x7c7468),
    seed: seed + 101,
    party: [0, 0, 0],
    found: 1.0,
  });

  // Adjacent wing built into its own kit so `buildSubsidence` settles it cleanly with sheared joint, clay skirt and water ring
  const wingKit = houseKit.kitNew();
  const wingX = palX + 11.65;
  const wingZ = palZ;
  houseKit.genHouse(wingKit, {
    x: wingX,
    y: palY,
    z: wingZ,
    w: 13.2,
    d: 9.6,
    h: 12,
    n: 4,
    rot: Math.PI,
    form: 'flat',
    style: 'camp',
    col: C(0xcec2aa),
    rc: C(0x7c7364),
    seed: seed + 102,
    party: [0, 0, 0],
    found: 1.8,
  });

  const subGround = new GeometryBuilder();
  const subStone = new GeometryBuilder();
  const subOrders = [];
  buildSubsidence(
    { builders: wingKit, ground: subGround, stone: subStone, orders: subOrders },
    {
      footprint: { x: wingX, z: wingZ, width: 13.2, depth: 10.0 },
      depth: 1.65,
      axis: [0, 1],
      angle: 0.175,
      joint: { a: [palX + 6.25, palZ - 4.7], b: [palX + 6.25, palZ + 4.7], height: 12, stoneColor: 0xbcb098 },
      groundAt: () => palY,
      seed: seed + 103,
    },
  );

  kitStatic(kit, group);
  kitStatic(wingKit, group);
  subStone.mesh(stoneMat, group);
  subGround.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }), group);
  for (const order of subOrders) order.mesh.mesh(poolMat, group, false);

  return {
    views: {
      canal: {
        eye: [CANAL_QUARTER.x - 50, TERRACE_Y + 8.8, CANAL_QUARTER.z + 9],
        target: [CANAL_QUARTER.x - 6, TERRACE_Y + 0.4, CANAL_QUARTER.z - 2],
      },
      subsidence: {
        eye: [palX + 1, palY + 2, palZ + 38],
        target: [palX + 1, palY + 9.2, palZ],
      },
    },
  };
}
