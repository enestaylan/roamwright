/**
 * Where the lines along a road break off: over the mouth of every road that joins it.
 * @module
 */
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { nearestOnLine, placesAlong } from 'roamwright/math/plane/along-line.js';

const EVERY = 2, // metres between two looks
  CELL = 24; // metres, of the squares that the roads are sorted into

const onStretch = ([ax, az], [bx, bz], half) => {
  const [dx, dz] = [bx - ax, bz - az],
    square = dx * dx + dz * dz || 1;
  return (x, z) => {
    const share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / square)),
      [px, pz] = [x - ax - dx * share, z - az - dz * share];
    return px * px + pz * pz < half * half;
  };
};

// Every stretch and every corner, in the squares it touches.
function sorted(roads) {
  const cells = new Map();
  function put(owner, corners, spare, isOn) {
    const [xs, zs] = [0, 1].map(axis => corners.map(point => point[axis])),
      ends = [Math.min(...xs) - spare, Math.max(...xs) + spare, Math.min(...zs) - spare, Math.max(...zs) + spare].map(v =>
        Math.floor(v / CELL),
      );
    for (let i = ends[0]; i <= ends[1]; i++)
      for (let j = ends[2]; j <= ends[3]; j++) {
        const key = `${i},${j}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push({ owner, isOn });
      }
  }
  for (const road of roads) {
    const { points, line, width } = road;
    if (points) put(road, points, 0, (x, z) => insidePolygon(points, x, z));
    else
      for (let i = Math.min(1, line.length - 1); i < line.length; i++) {
        const ends = [line[Math.max(0, i - 1)], line[i]];
        put(road, ends, width / 2, onStretch(...ends, width / 2));
      }
  }
  return cells;
}

/**
 * @param {object[]} roads Every road that can join another, with its `line` and `width`; one of a single point is a round place. What rounds the corners may be among them, by its `points`.
 * @returns {(road: object, off: number) => number[][]} The stretches, metres along the road's line, where the place `off` metres to its right lies on another one.
 */
export function mouthsOf(roads) {
  const cells = sorted(roads);
  return (road, off) => {
    // `yaw` looks back along the line
    const places = placesAlong(road.line, EVERY).map(({ x, z, yaw }) => [x + Math.cos(yaw) * off, z - Math.sin(yaw) * off]),
      last = places.length - 1,
      step = nearestOnLine(road.line, ...road.line[0]).long / Math.max(1, last),
      isMouth = ([x, z]) =>
        !!cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)?.some(({ owner, isOn }) => owner !== road && isOn(x, z)),
      met = places.map(isMouth),
      mouths = [];
    // between a place in the mouth and the free one next to it, to a few centimetres
    function brink(inside, free) {
      let [near, far] = [0, 1];
      const [[ax, az], [bx, bz]] = [places[inside], places[free]];
      while (far - near > 0.02) {
        const half = (near + far) / 2;
        if (isMouth([ax + (bx - ax) * half, az + (bz - az) * half])) near = half;
        else far = half;
      }
      return (inside + (free - inside) * far) * step;
    }
    for (let i = 0; i <= last; i++) {
      if (!met[i]) continue;
      const from = i ? brink(i, i - 1) : -1;
      while (i < last && met[i + 1]) i++;
      mouths.push([from, i < last ? brink(i, i + 1) : last * step + 1]);
    }
    return mouths;
  };
}
