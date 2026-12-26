/**
 * The wall of a height field's own ground, as a rock face laid before it stands where that wall is kept: rolled smooth. The
 * triangles of a sheer wall that runs aslant of its grid stand in teeth, each as wide as a cell; a face that followed them would be
 * toothed too, and one laid clear of them would bury what is built on the wall. So it lies on the foremost of them and bows only a
 * little into the gaps between, as a great wheel rolled along the wall would. Whatever is set on such a wall is seated by the same
 * ground. Plain arithmetic, the same on a page and in a worker.
 *
 * ```js
 * const wall = rolledWall((x, z) => (x + 0.3 * z < 0 ? 12 : 0), 1, 0); // a wall that faces +x, in teeth where it runs aslant of the grid
 * wall(0.5, 3); // the height there with the rolled face over it
 * ```
 *
 * @level part
 * @need a smooth face of rock before a land's own steep wall
 * @module
 */

const BEFORE = 0.7, // metres before the foremost of the land's own rock
  REACH = 12, // metres to either side the teeth are looked for
  STEP = 1.5,
  WHEEL = 80; // twice the wheel's radius, metres: it dips 1.8 m into a gap 24 m wide

/**
 * A ground whose walls that face (nx, nz) are rolled smooth.
 * @param {(x: number, z: number) => number} land - The ground's height at a place, as it is drawn.
 * @param {number} nx - The way out of the wall, level and of unit length.
 * @param {number} nz - The other way.
 * @returns {(x: number, z: number) => number} Its height with the wall's rolled face over it.
 */
export function rolledWall(land, nx, nz) {
  return (x, z) => {
    let most = -Infinity;
    for (let aside = -REACH; aside <= REACH; aside += STEP) {
      const back = (aside * aside) / WHEEL - BEFORE;
      most = Math.max(most, land(x - nz * aside + nx * back, z + nx * aside + nz * back));
    }
    return most;
  };
}
