import * as THREE from 'three';
import { GeometryBuilder, buildSubsidence, createCanalNetwork, layTown, mulberry32, townLots } from 'roamwright';
import { addRoundTower } from 'roamwright/geometry/fort-parts.js';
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
    inX = 1 - sstep(56, 78, Math.abs(lx)),
    inZ = 1 - sstep(38, 58, Math.abs(lz)),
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
 * bulging older masonry, canal-side houses) and the subsiding palace wing + unfinished dome +
 * leaning tower beside it.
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

  // Use town-plan.js with `canals` to place waterfront houses strictly off the canal corridor
  const plan = layTown(
    {
      half: 52,
      depth: 64,
      inland: true,
      canals: [
        {
          ...canalSpec,
          pts: [
            [-48, 32],
            [48, 32],
          ],
          margin: 2.4,
        },
      ],
      town: {
        margin: 4,
        kept: [
          { u: 0, v: 32, w: 96, d: 15 },
          { u: 34, v: 32, w: 18, d: 24 },
        ],
        squares: [],
        streets: [
          {
            pts: [
              [-44, 18],
              [44, 18],
            ],
            w: 4.5,
          },
          {
            pts: [
              [-44, 46],
              [44, 46],
            ],
            w: 4.5,
          },
        ],
        districts: [{ id: 'canal', u0: -48, u1: 48, v0: 6, v1: 58, lane: 3.4, spacing: 26, cobbled: true }],
      },
    },
    mulberry32(seed + 41),
  );
  const lots = townLots(plan, mulberry32(seed + 43));
  const kit = houseKit.kitNew();
  const linear = hex => C(hex);
  const walls = [0xd6cbb6, 0xcabca0, 0xddd4c2, 0xbdb098];
  const roofs = [0x6e4f40, 0x5c4c44, 0x7c533c, 0x4e5456];
  const rng = mulberry32(seed + 47);

  for (let i = 0; i < Math.min(18, lots.length); i++) {
    const lot = lots[i];
    const wx = CANAL_QUARTER.x + lot.u;
    const wz = CANAL_QUARTER.z + (32 - lot.v);
    // Keep the east subsidence plaza and the canal camera corridor clear of foreground house roofs
    if (wx > 12 && wz > CANAL_QUARTER.z + 10) continue;
    if (wx < -12 && wz > CANAL_QUARTER.z + 4) continue;
    if (Math.abs(wz - CANAL_QUARTER.z) < 12.5) continue;
    const h = 5.8 + (i % 3) * 2.4;
    houseKit.genHouse(kit, {
      x: wx,
      y: ground(wx, wz),
      z: wz,
      w: Math.min(9.5, lot.w),
      d: Math.min(8.5, lot.d),
      h,
      n: Math.round(h / 3),
      rot: wz > CANAL_QUARTER.z ? Math.PI : 0,
      form: i % 5 === 0 ? 'tower' : i % 3 === 0 ? 'hip' : 'gable',
      style: 'camp',
      col: linear(walls[i % walls.length]),
      rc: linear(roofs[i % roofs.length]),
      rise: 2.4 + rng() * 1.1,
      seed: (rng() * 1e9) | 0,
      party: [0, 0, 0],
      found: 0.8,
    });
  }

  // ── Subsidence showcase: upright pavilion with an unfinished dome, a sinking sheared wing, and a leaning tower ──
  const palX = CANAL_QUARTER.x + 36;
  const palZ = CANAL_QUARTER.z + 25;
  const palY = ground(palX, palZ);

  // Central pavilion crowned by an unfinished dome (exposed ribs, partial shell, timber mason's scaffold)
  houseKit.genHouse(kit, {
    x: palX,
    y: palY,
    z: palZ,
    w: 12.5,
    d: 12.5,
    h: 7.4,
    n: 2,
    rot: Math.PI,
    form: 'dome',
    domeUnfinished: { share: 0.46, ribs: 12, scaffold: true },
    style: 'camp',
    col: linear(0xd6cbb4),
    rc: linear(0x7c7468),
    seed: seed + 101,
    party: [0, 0, 0],
    found: 1.0,
  });

  // Adjacent wing built into its own kit so `buildSubsidence` settles it cleanly with sheared joint, clay skirt and water ring
  const wingKit = houseKit.kitNew();
  const wingX = palX + 10.95;
  const wingZ = palZ;
  houseKit.genHouse(wingKit, {
    x: wingX,
    y: palY,
    z: wingZ,
    w: 10.2,
    d: 9.6,
    h: 6.4,
    n: 2,
    rot: Math.PI,
    form: 'flat',
    style: 'camp',
    col: linear(0xcec2aa),
    rc: linear(0x7c7364),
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
      footprint: { x: wingX, z: wingZ, width: 10.6, depth: 10.0 },
      depth: 1.65,
      axis: [0, 1],
      angle: 0.175,
      joint: { a: [palX + 6.25, palZ - 4.7], b: [palX + 6.25, palZ + 4.7], height: 6.8, stoneColor: 0xbcb098 },
      groundAt: ground,
      seed: seed + 103,
    },
  );

  // A slender coastal-style round tower leaning noticeably via the exact same `buildSubsidence` call
  const towerGb = new GeometryBuilder();
  const towerX = palX - 16.5;
  const towerZ = palZ + 5.5;
  const towerY = ground(towerX, towerZ);
  addRoundTower(towerGb, {
    x: towerX,
    y: towerY,
    z: towerZ,
    diameter: 5.4,
    height: 17.5,
    deep: 2.5,
    color: C(0xc2b69e),
    cylinder: shapes.cyl16,
    loops: 6,
  });
  buildSubsidence(
    { builders: towerGb, ground: subGround },
    {
      footprint: { x: towerX, z: towerZ, radius: 3.1 },
      depth: 0.65,
      axis: [0, -1],
      angle: 0.165,
      joint: null,
      water: false,
      groundAt: ground,
      seed: seed + 104,
    },
  );

  kitStatic(kit, group);
  kitStatic(wingKit, group);
  towerGb.mesh(stoneMat, group);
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
        eye: [palX - 10, palY + 2, palZ + 46],
        target: [palX - 2.5, palY + 7.8, palZ],
      },
    },
  };
}
