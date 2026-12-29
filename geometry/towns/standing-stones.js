/**
 * Lofted standing stones, a ring of megaliths and the sealed stone entrance to a mound.
 *
 * ```js
 * buildStandingStones(into, { x: 0, z: 0 }, { ground: groundAt, radius: 14, count: 11 });
 * ```
 *
 * @level place
 * @need a ring of standing stones, or a stone door into a mound
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { loft } from '../people/figure-sculpt.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';

function standingStone(builder, x, y, z, height, width, depth, yaw, leanX, leanZ, stoneColor, random) {
  const matrix = builder.M;
  const moss = [stoneColor[0] * 0.55, stoneColor[1] * 0.72, stoneColor[2] * 0.42];
  const lichen = [stoneColor[0] * 1.12, stoneColor[1] * 1.06, stoneColor[2] * 0.78];
  const segments = 7;
  const rings = [];
  for (let k = 0; k <= segments; k++) {
    const t = k / segments;
    // The shaft swells below its middle before coming to a narrow, broken top.
    const bulge = 0.82 + 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.12)) - 0.42 * t * t;
    const color = t < 0.14 ? moss : random() < 0.3 ? lichen : dim(stoneColor, 0.85 + random() * 0.3);
    rings.push([
      t * height,
      width * bulge * (0.9 + random() * 0.2) * (k === segments ? 0.3 : 1),
      depth * bulge * (0.9 + random() * 0.2) * (k === segments ? 0.3 : 1),
      (random() - 0.5) * 0.24 * width * t,
      (random() - 0.5) * 0.24 * depth * t,
      color,
    ]);
  }
  rings.push([height + 0.12, 0.02, 0.02, rings[segments][3], rings[segments][4], dim(stoneColor, 0.8)]);
  builder.M = TRS(x, y, z, 1, 1, 1, yaw, leanX, leanZ).clone();
  loft(builder, 0, 0, 0, rings, 7);
  builder.M = matrix;
}

// A seal behind two leaning jambs and the lintel. The default opening faces west.
function sealedDoor(builder, x, y, z, stoneColor, sealColor) {
  builder.box(x, y - 1, z - 1.7, 1.2, 4.6, 1.1, stoneColor(), 0, 0, -0.12);
  builder.box(x, y - 1, z + 1.7, 1.2, 4.6, 1.1, stoneColor(), 0, 0, -0.12);
  builder.box(x - 0.2, y + 3.4, z, 1.5, 1.0, 5.2, stoneColor());
  builder.box(x + 0.5, y - 1, z, 0.5, 4.4, 2.6, sealColor);
}

/**
 * Appends the standing stones, a sealed doorway if given, and the surrounding rubble to a geometry builder.
 * The ground sampler seats each part independently. All coordinates and lengths are in metres.
 * @param {GB} builder Geometry builder to fill.
 * @param {{x: number, z: number}} center The centre of the ring.
 * @param {object} [options]
 * @param {(x: number, z: number) => number} [options.ground] Ground height at a point, flat by default.
 * @param {() => number} [options.random] Seeded draw stream. Reuse it across calls to vary multiple rings.
 * @param {number} [options.radius=27] Ring radius.
 * @param {number} [options.count=13] Number of stones.
 * @param {number} [options.phase=0.2] Angle of the first stone in radians from east toward south.
 * @param {number[]} [options.fallen] Indices of stones lying down.
 * @param {{x: number, z: number, seal?: number}} [options.doorway] Stone entrance position and optional hex seal colour.
 * @param {number} [options.rubbleCount=26] Number of rocks scattered about the ring.
 * @param {THREE.BufferGeometry} [options.rockShape] Unit rubble rock.
 * @param {number} [options.stone=0x77736b] Hex colour of dressed stone.
 * @param {(x: number, z: number, radius: number) => void} [options.addCircle] Receives the base of each upright stone.
 * @param {(x: number, z: number, halfDepth: number, halfWidth: number) => void} [options.addBox] Receives the sealed entry.
 * @returns {{x: number, y: number, z: number} | null} Approach point, four metres in front of the door if present.
 */
export function buildStandingStones(
  builder,
  center,
  {
    ground = () => 0,
    random = mulberry32(7),
    radius = 27,
    count = 13,
    phase = 0.2,
    fallen = [4, 9],
    doorway,
    rubbleCount = 26,
    rockShape = defaultUnitShapes().rock,
    stone = 0x77736b,
    addCircle,
    addBox,
  } = {},
) {
  const stoneColor = () => C(stone, 0.16, random);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + phase;
    const x = center.x + Math.cos(angle) * radius;
    const z = center.z + Math.sin(angle) * radius;
    const y = ground(x, z);
    const height = 4 + random() * 2.8;
    const onGround = fallen.includes(i);
    const width = 0.85 + random() * 0.3;
    const depth = 0.5 + random() * 0.2;
    const yaw = -angle + (random() - 0.5) * 0.4;
    const leanX = onGround ? 1.47 : (random() - 0.5) * 0.22;
    const leanZ = (random() - 0.5) * 0.16;
    standingStone(builder, x, y - 0.9 + (onGround ? 0.75 : 0), z, height + 0.9, width, depth, yaw, leanX, leanZ, stoneColor(), random);
    if (onGround) continue;
    addCircle?.(x, z, 1.1);
    for (let rock = 0; rock < 3; rock++) {
      const angle = random() * TAU;
      const distance = 0.9 + random() * 1.3;
      builder.add(
        rockShape,
        stoneColor(),
        TRS(
          x + Math.cos(angle) * distance,
          y - 0.12,
          z + Math.sin(angle) * distance,
          0.3 + random() * 0.45,
          0.22 + random() * 0.3,
          0.3 + random() * 0.45,
          random() * 6,
          random(),
          random(),
        ),
      );
    }
  }

  let approach = null;
  if (doorway) {
    const { x, z, seal = 0x1c211f } = doorway;
    const y = ground(x, z);
    sealedDoor(builder, x, y, z, stoneColor, C(seal));
    addBox?.(x, z, 1, 2.6);
    approach = { x: x - 4, y, z };
  }
  for (let i = 0; i < rubbleCount; i++) {
    const angle = random() * TAU;
    const distance = 8 + random() * 40;
    const x = center.x + Math.cos(angle) * distance;
    const z = center.z + Math.sin(angle) * distance;
    builder.add(
      rockShape,
      stoneColor(),
      TRS(x, ground(x, z) - 0.2, z, 0.7 + random() * 1.5, 0.5 + random(), 0.7 + random() * 1.5, random() * 6, random(), random()),
    );
  }
  return approach;
}
