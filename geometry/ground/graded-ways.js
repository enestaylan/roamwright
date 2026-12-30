/**
 * The heights of a net of paths whose stairs are counted. A map of heights is smooth and knows no step; the steps on the ground do. So
 * every flight takes exactly its steps, what is known to be level stays level, and the slopes between share out what is left of the fall.
 *
 * ```js
 * const graded = gradeWays({
 *   heightAt: (x, z) => -z * 0.05,
 *   ways: [{ line: [[0, 0], [0, 40]] }, { line: [[0, 40], [0, 44]], rise: -1.5 }, { line: [[0, 44], [0, 90]] }],
 *   pins: [{ x: 0, z: 0, y: 0 }],
 * });
 * graded[1].line; // [[0, y, 40], [0, y - 1.5, 44]]
 * ```
 *
 * @level matter
 * @need the heights of paths between counted flights of steps
 * @module
 */

const STEEPEST = 0.12, // a path's slope that is not made steeper than the land
  ROUNDS = 400,
  SETTLED = 1e-4, // metres a round must still move something
  LAND = 0.02, // how firmly a point is held to the land beside the ways that meet there
  MEET = 0.6; // metres at which the ends of two ways are one point

/**
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt The land, metres.
 * @param {{ line: number[][], rise?: number }[]} options.ways Lines of `[x, z]`; those that end or bend at the same point are joined there. `rise` is
 *   how much a flight climbs from its first point to its last, metres.
 * @param {{ x: number, z: number, y: number, r?: number }[]} [options.pins=[]] Points whose height is known, and all within `r` metres of them.
 * @returns {{ line: number[][] }[]} For each way its points as `[x, y, z]`. Points of one way so close that they are the same place are given once.
 */
export function gradeWays({ heightAt, ways, pins = [] }) {
  const nodes = [],
    cells = new Map(),
    keyOf = (i, j) => `${i},${j}`;
  function nodeAt(x, z) {
    const i = Math.floor(x / MEET),
      j = Math.floor(z / MEET);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const node of cells.get(keyOf(a, b)) ?? []) if (Math.hypot(node.x - x, node.z - z) < MEET) return node;
    const land = heightAt(x, z),
      pin = pins.find(each => Math.hypot(each.x - x, each.z - z) <= (each.r ?? MEET)),
      node = { x, z, y: pin ? pin.y : land, land, fixed: !!pin, links: [] };
    nodes.push(node);
    const key = keyOf(i, j);
    cells.set(key, [...(cells.get(key) ?? []), node]);
    return node;
  }
  const lines = ways.map(({ line, rise }) => {
    const points = line.map(([x, z]) => nodeAt(x, z)),
      long = points.slice(1).map((node, i) => Math.hypot(node.x - points[i].x, node.z - points[i].z)),
      whole = long.reduce((sum, each) => sum + each, 0) || 1;
    points.slice(1).forEach((node, i) => {
      const from = points[i];
      if (from === node) return;
      const isFlight = rise !== undefined,
        // a path wants the slope of the land; a flight has its own
        climb = isFlight ? (rise * long[i]) / whole : Math.max(-STEEPEST, Math.min(STEEPEST, (node.land - from.land) / long[i])) * long[i],
        firm = isFlight ? 400 : 1 / Math.max(0.5, long[i]);
      from.links.push({ to: node, climb: -climb, firm });
      node.links.push({ to: from, climb, firm });
    });
    return points;
  });
  for (let round = 0; round < ROUNDS; round++) {
    let moved = 0;
    for (const node of nodes) {
      if (node.fixed || !node.links.length) continue;
      let sum = node.land * LAND,
        weight = LAND;
      for (const { to, climb, firm } of node.links) {
        sum += (to.y + climb) * firm;
        weight += firm;
      }
      const y = sum / weight;
      moved = Math.max(moved, Math.abs(y - node.y));
      node.y = y;
    }
    if (moved < SETTLED) break;
  }
  // a point given twice would leave the road no direction there; a way that is all in one place keeps its two ends
  return lines.map(points => {
    const apart = points.filter((node, i) => node !== points[i - 1]);
    return { line: (apart.length > 1 ? apart : points).map(({ x, y, z }) => [x, y, z]) };
  });
}
