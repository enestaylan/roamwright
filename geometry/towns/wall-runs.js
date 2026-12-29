/**
 * Free-standing walls on uneven ground: a straight run of wall sunk below the lowest ground under it and topped level over the
 * highest, and a walled rectangle with a gate between two piers. Each run is laid as a collider in a space and marked where it stands
 * (a map draws the marks), by the space's id.
 *
 * ```js
 * const { wallRun } = createWallRuns({ ground: (x, z) => Math.sin(x / 9) });
 * wallRun(into, { id: 'yard' }, 0, 0, 24, 0, 2.2, 0.5, [0.4, 0.36, 0.3]); // from (0, 0) to (24, 0), 2.2 m high
 * ```
 *
 * @level part
 * @need a wall or a walled yard on uneven ground, that nobody walks through
 * @module
 */

/**
 * Wall runs on a world's ground.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.ground - The ground's height in metres.
 * @param {(space: object, x: number, z: number, halfX: number, halfZ: number, rotation: number) => void} [o.addBox] - Lays a box
 * collider into a space (`createSpaces`' `addBox`).
 * @param {Object<string, object[]>} [o.marks] - Every stretch of wall and every tower that stands, by the id of the space it stands
 * in, as the box it takes on the ground (`{ x, z, hx, hz, rot }`); made here if not given.
 * @returns {object} `wallRun(builder, space, x1, z1, x2, z2, height, thickness, colour, sunk)`: a run from (x1, z1) to (x2, z2) into
 * a geometry builder (`GeometryBuilder`), `height` metres over the highest ground at its ends and sunk `sunk` metres (1.5) under the
 * lowest at its ends and middle, the builder's `tv` set to the ground at its foot; its top's height. `wallRect(builder, space, cx,
 * cz, hx, hz, height, colour, gate, gateWidth)`: four runs round a rectangle, `hx` by `hz` metres either side of (cx, cz), a gate
 * `gateWidth` (5) wide between two piers in its side `gate` ('n', 'e', 's' or 'w'); the runs, `[x1, z1, x2, z2, top]`. `markWall(space,
 * x, z, hx, hz, rot)`, a mark of a stretch of wall; `wallMarks`, the marks. A run laid with no space is neither collider nor mark.
 */
export function createWallRuns({ ground, addBox = () => {}, marks = {} }) {
  function markWall(sp, x, z, hx, hz, rot = 0) {
    (marks[sp.id] ??= []).push({ x, z, hx, hz, rot });
  }
  function wallRun(builder, space, x1, z1, x2, z2, height, thick, col, extra = 1.5) {
    const dx = x2 - x1,
      dz = z2 - z1,
      len = Math.hypot(dx, dz),
      rot = Math.atan2(-dz, dx),
      mx = (x1 + x2) / 2,
      mz = (z1 + z2) / 2;
    const y = Math.min(ground(x1, z1), ground(x2, z2), ground(mx, mz)) - extra,
      top = Math.max(ground(x1, z1), ground(x2, z2)) + height;
    builder.tv = y + extra; // the ground at its foot, where a builder that tags its parts lays the damp
    builder.box(mx, y, mz, len + thick * 0.5, top - y, thick, col, rot);
    if (space) {
      addBox(space, mx, mz, len / 2 + thick * 0.25, thick / 2, rot);
      markWall(space, mx, mz, len / 2 + thick * 0.25, thick / 2, rot);
    }
    return top;
  }
  function wallRect(builder, space, cx, cz, hx, hz, height, col, gate, gateWidth = 5) {
    const runs = [],
      run = (ax, az, bx, bz) => runs.push([ax, az, bx, bz, wallRun(builder, space, ax, az, bx, bz, height, 0.9, col)]);
    const side = (ax, az, bx, bz, id) => {
      if (gate === id) {
        const mx = (ax + bx) / 2,
          mz = (az + bz) / 2,
          l = Math.hypot(bx - ax, bz - az),
          ux = (bx - ax) / l,
          uz = (bz - az) / l,
          g = gateWidth / 2;
        run(ax, az, mx - ux * g, mz - uz * g);
        run(mx + ux * g, mz + uz * g, bx, bz);
        for (const s of [-1, 1]) builder.box(mx + ux * g * s, ground(mx, mz) - 1, mz + uz * g * s, 1.4, height + 2.2, 1.4, col);
      } else run(ax, az, bx, bz);
    };
    side(cx - hx, cz - hz, cx + hx, cz - hz, 'n');
    side(cx + hx, cz - hz, cx + hx, cz + hz, 'e');
    side(cx + hx, cz + hz, cx - hx, cz + hz, 's');
    side(cx - hx, cz + hz, cx - hx, cz - hz, 'w');
    return runs;
  }
  return { markWall, wallMarks: marks, wallRect, wallRun };
}
