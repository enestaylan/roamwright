/**
 * The faces of something wide, a campus's walls and fences, taken apart by the squares of the ground they stand on, so that what draws them can leave out the squares nobody sees.
 *
 * ```js
 * const faces = new CityFaces(); // … with what is built into it
 * const squares = facesInSquares(faces.parts(), 120); // each again as `cityGeometry` takes it
 * ```
 *
 * @level matter
 * @need a surface wider than what one sees at once, with few triangles drawn for what lies out of sight
 * @module
 */
const CORNERS = 4;

/**
 * @param {ReturnType<import('./city-surface.js').CityFaces['parts']>} parts The faces, four corners to each.
 * @param {number} side Metres a side of the squares.
 * @returns {ReturnType<import('./city-surface.js').CityFaces['parts']>[]} The same faces, each in the one square its middle lies in, with the box and the sphere of that square's own.
 */
export function facesInSquares({ faces, panes, box: _box, sphere: _sphere, ...attributes }, side) {
  const { position } = attributes,
    squares = new Map();
  for (let face = 0; face < faces; face++) {
    const at = face * CORNERS * 3,
      middle = from => (position[from] + position[from + 3] + position[from + 6] + position[from + 9]) / CORNERS,
      square = `${Math.floor(middle(at) / side)},${Math.floor(middle(at + 2) / side)}`;
    if (!squares.has(square)) squares.set(square, []);
    squares.get(square).push(face);
  }
  return [...squares.values()].map(own => {
    const taken = { faces: own.length, panes };
    for (const [name, all] of Object.entries(attributes)) {
      const each = all.length / faces,
        part = (taken[name] = new all.constructor(own.length * each));
      own.forEach((face, i) => part.set(all.subarray(face * each, (face + 1) * each), i * each));
    }
    return Object.assign(taken, boundsOf(taken.position));
  });
}

function boundsOf(position) {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) {
    const axis = i % 3;
    if (position[i] < low[axis]) low[axis] = position[i];
    if (position[i] > high[axis]) high[axis] = position[i];
  }
  const middle = low.map((value, axis) => (value + high[axis]) / 2);
  return { box: [...low, ...high], sphere: [...middle, Math.hypot(...high.map((value, axis) => value - middle[axis]))] };
}
