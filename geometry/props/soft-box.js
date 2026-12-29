/**
 * A stuffed body with four corners: the seat, the arm or the back of a sofa, a pad, a pouffe. Its corners and its edges are round, its top is domed as filling
 * domes it, and its sides belly out a little.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { C } from 'roamwright/geometry/builder/primitives.js';
 * import { softBox } from 'roamwright/geometry/props/soft-box.js';
 *
 * softBox(new GeometryBuilder(), [0, 0.2, 0], [0.7, 0.18, 0.65], { crown: 0.03 }, C(0xb08a58));
 * ```
 *
 * @level part
 * @need a cushion, the arm of a sofa, anything stuffed that must have no sharp edge
 * @module
 */
import { writeShared } from './shared-corners.js';

const TURNS = [4, 2, 1], // pieces of a quarter turn, by how far off it is seen
  FOOT_TONE = 0.72; // how dark its foot is, where little light comes

// The rim `inset` metres within its own: `[x, z, nx, nz]`, turning from +z to +x.
function rimOf(wide, deep, round, inset, turns) {
  // On a narrow arm or back the two corner arcs must still fit side by side at the crown.
  const room = Math.min(wide, deep) / 2 - inset,
    bend = Math.min(Math.max(0.001, round - inset * 0.7), room * 0.99);
  return [0, 1, 2, 3].flatMap(quarter =>
    Array.from({ length: turns + 1 }, (_, i) => {
      const angle = ((quarter + i / turns) * Math.PI) / 2,
        [nx, nz] = [Math.sin(angle), Math.cos(angle)],
        [right, front] = [quarter < 2 ? 1 : -1, quarter === 0 || quarter === 3 ? 1 : -1];
      return [right * (wide / 2 - inset - bend) + nx * bend, front * (deep / 2 - inset - bend) + nz * bend, nx, nz];
    }),
  );
}

/**
 * Writes one.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its cloth.
 * @param {number[]} foot The middle of its foot, `[x, y, z]`, metres.
 * @param {number[]} size `[wide, high, deep]`, metres, without its crown.
 * @param {object} [shape]
 * @param {number} [shape.round=0.06] The radius of its upright corners.
 * @param {number} [shape.soft=0.05] That of the edge round its top; the lower one is half as soft.
 * @param {number} [shape.crown=0.02] How much higher its middle is than its edge.
 * @param {number} [shape.belly=0.008] How far its sides stand out.
 * @param {number} [shape.detail=0] 0 near, 1 across a room, 2 far.
 * @param {number[]} color Linear.
 */
export function softBox(
  builder,
  [x, y, z],
  [wide, high, deep],
  { round = 0.06, soft = 0.05, crown = 0.02, belly = 0.008, detail = 0 } = {},
  color,
) {
  const turns = TURNS[detail] ?? 1,
    corner = Math.min(round, wide / 2 - 0.001, deep / 2 - 0.001),
    edge = Math.min(soft, high / 2, wide / 2.2, deep / 2.2),
    under = Math.min(edge / 2, high * 0.3),
    quarter = Array.from({ length: turns + 1 }, (_, i) => (i / turns) * (Math.PI / 2)),
    // from its foot to its middle: metres in from its rim, its height, how the way it looks rises
    rows = [
      ...quarter.map(angle => ({ inset: under * (1 - Math.sin(angle)), up: under * (1 - Math.cos(angle)), rise: -Math.cos(angle) })),
      ...(detail ? [] : [{ inset: -belly, up: high * 0.5, rise: 0 }]),
      ...quarter.map(angle => ({
        inset: edge * (1 - Math.cos(angle)),
        up: high - edge * (1 - Math.sin(angle)),
        rise: Math.sin(angle) * 0.94,
      })),
      { inset: edge + (Math.min(wide, deep) / 2 - edge) * 0.45, up: high + crown * 0.72, rise: 0.985 },
    ],
    around = (turns + 1) * 4,
    corners = [],
    triangles = [];
  rows.forEach(({ inset, up, rise }, row) => {
    const flat = Math.sqrt(Math.max(0, 1 - rise * rise)),
      tone = FOOT_TONE + (1 - FOOT_TONE) * Math.min(1, up / (high * 0.6));
    for (const [px, pz, nx, nz] of rimOf(wide, deep, corner, inset, turns))
      corners.push([x + px, y + up, z + pz, nx * flat, rise, nz * flat, tone]);
    if (!row) return;
    for (let i = 0; i < around; i++) {
      const [a, b] = [(row - 1) * around + i, (row - 1) * around + ((i + 1) % around)];
      triangles.push(a, b, a + around, b, b + around, a + around);
    }
  });
  const last = (rows.length - 1) * around;
  corners.push([x, y + high + crown, z, 0, 1, 0, 1]);
  for (let i = 0; i < around; i++) triangles.push(rows.length * around, last + i, last + ((i + 1) % around));
  writeShared(builder, corners, triangles, color);
}
