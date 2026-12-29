/**
 * Whole quarters of a city seen from one to thirteen kilometres off, each house in its true place: thousands of plain bodies as copies of one, told by their middle, their sides, their storeys and
 * their look; the few whose shape one still makes out as walls along their own outline; mosques with dome and minarets. What makes them houses, their rows of windows and balconies, the shader
 * draws (`createFarHouses`, rendering/towns/far-houses.js). Worker-safe: arrays only.
 *
 * ```js
 * const { copies, walls } = buildFarHouses({
 *   boxes: [{ x: 900, z: -300, long: 24, deep: 14, turn: 0.4, storeys: 8, look: 'flats' }],
 *   outlines: [{ points: [[1500, 0], [1560, 0], [1560, 40], [1530, 40], [1530, 20], [1500, 20]], storeys: 5, look: 'public' }],
 *   squares: [{ x: 6000, z: 0, side: 150, count: 14, size: 10, storeys: 3, turn: 0.3 }],
 *   heightAt: () => 0,
 * });
 * ```
 *
 * @level place
 * @need the quarters of a real city round a place, each house where the map has it, out to the horizon
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { trianglesOf } from '../../math/plane/polygon-cut.js';
import { insidePolygon, polygonArea } from '../../math/plane/polygon.js';

/**
 * How the houses of each look are: `kind`, the number by which the shader knows its windows; `bay`, metres from one window to the next; `storey`, metres; `roof`, how steep a tiled roof is,
 * 0 for a flat one; `walls` and `roofs`, their colours, `0xrrggbb`.
 */
export const FAR_LOOKS = Object.freeze({
  villa: { kind: 0, bay: 3.4, storey: 3, roof: 0.5, walls: [0xe4dccb, 0xd9c9a9, 0xe9e5dc, 0xd3b896, 0xcfc8b8], roofs: [0x9c5f49, 0xa96b52, 0x8c5746, 0x7d5a4c, 0xb07a5e] },
  flats: { kind: 1, bay: 3.8, storey: 3, roof: 0.36, walls: [0xe2d9c6, 0xd8c8aa, 0xe8e4da, 0xcfbf9f, 0xd9bfa6, 0xc9cbbd], roofs: [0x9a604b, 0xa66a52, 0x8a5847, 0x94796a, 0xad7459] },
  tower: { kind: 1, bay: 3.8, storey: 3.05, roof: 0, walls: [0xe6e1d5, 0xd7cdb9, 0xdedcd6, 0xc8bda8, 0xcdd0cf, 0xb9b2a4], roofs: [0x9b9890, 0x88867f] },
  office: { kind: 2, bay: 3.2, storey: 3.7, roof: 0, walls: [0xaeb4b6, 0xc9c8c1, 0x8d979d, 0xd6d3ca], roofs: [0x8e8d88, 0xa3a199] },
  public: { kind: 3, bay: 3.6, storey: 3.6, roof: 0, walls: [0xdfd6c2, 0xe8e4da, 0xcfc4ac, 0xd5cdc0], roofs: [0xa19d93, 0x8f8c84, 0x9c6450] },
  works: { kind: 4, bay: 6, storey: 4.6, roof: 0.07, walls: [0xc9c9c4, 0xb5babb, 0xd5cfc0, 0xa8adb0], roofs: [0xb4b6b4, 0x9ba1a3, 0xc4c0b6, 0x8a8f91] },
  mosque: { kind: 5, bay: 4, storey: 4.5, roof: 0, walls: [0xe3dccd, 0xd9d0bd], roofs: [0x8d9297, 0x9aa09f] },
}); // prettier-ignore

const FOOT = 5, // metres a wall goes down into the ground, which slopes
  STAIN = 9, // metres of a roof to one of its stains
  STAIR = 3.2, // metres: the head of the stairs and the lifts on a flat roof
  ROOF = 255, // what the shader reads in the place of a kind on a roof
  rgb = hex => [hex >> 16, (hex >> 8) & 255, hex & 255];

/**
 * One house as a body a metre long, deep and high: its walls, and over them a hipped roof that lies flat where a house has none.
 *
 * @returns {{ positions: Float32Array, normals: Float32Array, along: Float32Array, index: Uint16Array }} `along`: how far along its wall a corner is, 0 to 1, and whether that is a long wall (1), a short one (0) or the roof (2).
 */
export function farHouseBody() {
  const [positions, normals, along, index] = [[], [], [], []],
    face = (corners, normal, tells) => {
      const at = positions.length / 3;
      corners.forEach((corner, i) => {
        positions.push(...corner);
        normals.push(...normal);
        along.push(...tells[i]);
      });
      index.push(at, at + 1, at + 2);
      if (corners.length > 3) index.push(at, at + 2, at + 3);
    },
    half = 0.5;
  // south, east, north, west
  for (const [ax, az, bx, bz, nx, nz, isLong] of [
    [-half, half, half, half, 0, 1, 1],
    [half, half, half, -half, 1, 0, 0],
    [half, -half, -half, -half, 0, -1, 1],
    [-half, -half, -half, half, -1, 0, 0],
  ])
    face([[ax, 0, az], [bx, 0, bz], [bx, 1, bz], [ax, 1, az]], [nx, 0, nz], [[0, isLong], [1, isLong], [1, isLong], [0, isLong]]); // prettier-ignore
  // the slopes: y over 1 is the ridge, which the shader sets as deep into the length as the roof is steep; their normals it works out
  for (const [
    corners,
    nx,
    nz,
  ] of [
    [[[-half, 1, half], [half, 1, half], [half, 2, 0], [-half, 2, 0]], 0, 1],
    [[[half, 1, half], [half, 1, -half], [half, 2, 0]], 1, 0],
    [[[half, 1, -half], [-half, 1, -half], [-half, 2, 0], [half, 2, 0]], 0, -1],
    [[[-half, 1, -half], [-half, 1, half], [-half, 2, 0]], -1, 0],
  ]) // prettier-ignore
    face(
      corners,
      [nx, 1, nz],
      corners.map(() => [0, 2]),
    );
  return {
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    along: Float32Array.from(along),
    index: Uint16Array.from(index),
  };
}

// Copies of that body, file by file: they are drawn a file at a time, so that those behind the eye are not.
function createCopies() {
  const files = new Map();
  return {
    add(file, { x, y, z, turn, long, deep, high, rise = 0, wall, roof, kind, seed }) {
      const to = files.get(file) ?? files.set(file, { places: [], sizes: [], looks: [], roofs: [] }).get(file);
      to.places.push(x, y - FOOT, z, turn);
      to.sizes.push(long, high + FOOT, deep, rise);
      to.looks.push(...wall, kind);
      to.roofs.push(...roof, seed & 255);
    },
    close: () =>
      [...files].map(([file, { places, sizes, looks, roofs }]) => ({
        file,
        places: Float32Array.from(places),
        sizes: Float32Array.from(sizes),
        looks: Uint8Array.from(looks),
        roofs: Uint8Array.from(roofs),
      })),
  };
}

// Walls and roofs along an outline of their own.
function createWalls() {
  const files = new Map(),
    fileOf = file => files.get(file) ?? files.set(file, { positions: [], normals: [], walls: [], looks: [], seeds: [] }).get(file);
  function corner(to, [x, y, z], normal, wall, look, seed) {
    to.positions.push(x, y, z);
    to.normals.push(...normal.map(value => Math.round(value * 127)), 0);
    to.walls.push(...wall);
    to.looks.push(...look);
    to.seeds.push(seed);
  }
  const faceOf = (a, b, c) => {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
      long = Math.hypot(...normal) || 1;
    return normal.map(value => value / long);
  };
  function face(file, corners, look, seed, tells = null) {
    const to = fileOf(file),
      normal = faceOf(...corners);
    for (const i of corners.length > 3 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2])
      corner(to, corners[i], normal, tells ? tells[i] : [0, 0], look, seed);
  }
  return {
    face,
    close: () =>
      [...files].map(([file, { positions, normals, walls, looks, seeds }]) => ({
        file,
        positions: Float32Array.from(positions),
        normals: Int8Array.from(normals),
        walls: Float32Array.from(walls),
        looks: Uint8Array.from(looks),
        seeds: Uint8Array.from(seeds, seed => seed & 255),
      })),
  };
}

/**
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground, metres.
 * @param {{ x: number, z: number, long: number, deep: number, turn: number, storeys: number, look: string }[]} [o.boxes=[]] Houses as oblongs: `turn` radians from east to south.
 * @param {{ points: number[][], storeys: number, look: string }[]} [o.outlines=[]] Houses by their outlines.
 * @param {{ x: number, z: number, side: number, count: number, size: number, storeys: number, turn: number }[]} [o.squares=[]] Squares of land by their north-west corner with so many low houses
 *   of about `size` metres on them, which stand in rows along streets that lie as `turn`.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether a house may stand there: something else builds the others.
 * @param {(x: number, z: number) => boolean} [o.isNear] Whether one can come to a house there, so that it has to be solid; none unless given.
 * @param {(x: number, z: number) => string} [o.fileOf] In which file a house is kept; those of one are drawn together.
 * @param {typeof FAR_LOOKS} [o.looks=FAR_LOOKS]
 * @param {number} [o.seed=0]
 * @returns {{ copies: object[], walls: object[], stands: object[], bodies: { points: number[][], y0: number, y1: number }[] }} The files of both; where the houses stand, as `landCoverPicture` takes them; and the near ones as
 *   `addHouses` (motion/solids/house-solids.js) takes them.
 */
export function buildFarHouses({
  heightAt,
  boxes = [],
  outlines = [],
  squares = [],
  isFree = () => true,
  isNear = () => false,
  fileOf = () => 'all',
  looks = FAR_LOOKS,
  seed = 0,
}) {
  const random = mulberry32(seed + 7),
    pick = list => list[Math.floor(random() * list.length)],
    copies = createCopies(),
    walls = createWalls(),
    stands = [],
    bodies = [],
    grey = rgb(0x8f8d86);
  function stand({ x, z, long, deep, turn, storeys, look }, isPlain = false) {
    const { kind, storey, roof, walls: hues, roofs } = looks[look],
      file = fileOf(x, z),
      high = storeys * storey + (roof ? 0 : 1),
      y = heightAt(x, z),
      wall = rgb(pick(hues)).map(value => value * (0.94 + random() * 0.1)),
      own = { x, z, y, turn, kind, seed: Math.floor(random() * 256) },
      // a high house has no tiles on it, whatever its look
      rise = storeys > 9 ? 0 : (deep / 2) * roof;
    copies.add(file, { ...own, long, deep, high, rise, wall, roof: rgb(pick(roofs)) });
    stands.push({ x, z, ax: (Math.cos(turn) * (long - deep)) / 2, az: (Math.sin(turn) * (long - deep)) / 2, wide: deep });
    if (isNear(x, z)) {
      const [ux, uz, vx, vz] = [Math.cos(turn) * long, Math.sin(turn) * long, -Math.sin(turn) * deep, Math.cos(turn) * deep].map(way => way / 2); // prettier-ignore
      bodies.push({ points: [[x - ux - vx, z - uz - vz], [x + ux - vx, z + uz - vz], [x + ux + vx, z + uz + vz], [x - ux + vx, z - uz + vz]], y0: y - FOOT, y1: y + high + rise }); // prettier-ignore
    }
    if (isPlain) return;
    if (!rise && storeys > 4)
      copies.add(file, { ...own, long: long * 0.36, deep: deep * 0.42, high: high + STAIR, kind: ROOF - 1, wall: wall.map(v => v * 0.93), roof: grey }); // prettier-ignore
    if (look === 'mosque') crown(file, own, { long, deep, high, wall });
  }

  // A mosque: its dome, and a minaret at its corner; four about a great one.
  function crown(file, { x, z, y, turn, seed: own }, { long, deep, high, wall }) {
    const wide = Math.min(long, deep) * 0.42,
      lead = [...rgb(0x838b91), ROOF],
      stone = [...wall.map(Math.round), ROOF],
      ring = (r, h, k, sides) => {
        const a = (k / sides) * Math.PI * 2;
        return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
      },
      round = (mx, mz, profile, sides, look) => {
        for (let i = 0; i + 1 < profile.length; i++)
          for (let k = 0; k < sides; k++) {
            const [[r0, h0], [r1, h1]] = [profile[i], profile[i + 1]],
              at = [ring(r0, h0, k + 1, sides), ring(r0, h0, k, sides), ring(r1, h1, k, sides), ring(r1, h1, k + 1, sides)].map(
                ([px, py, pz]) => [px + mx, py, pz + mz],
              );
            walls.face(file, r1 ? at : at.slice(0, 3), look, own);
          }
      },
      great = long * deep > 1500,
      tall = great ? high * 2.6 + 18 : high * 1.5 + 14;
    round(0, 0, [[wide, high - 1], [wide, high + 1.5], [wide * 0.9, high + 1.5 + wide * 0.42], [wide * 0.62, high + 1.5 + wide * 0.78], [wide * 0.3, high + 1.5 + wide * 0.95], [0, high + 1.6 + wide]], 12, lead); // prettier-ignore
    for (const [sx, sz] of great
      ? [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]
      : [[1, -1]]) {
      // prettier-ignore
      const [ox, oz] = [(sx * long) / 2, (sz * deep) / 2];
      round(ox * Math.cos(turn) - oz * Math.sin(turn), ox * Math.sin(turn) + oz * Math.cos(turn), [[1.5, -FOOT], [1.25, tall * 0.7], [2, tall * 0.71], [2, tall * 0.74], [1, tall * 0.75], [0.95, tall * 0.88], [0, tall]], 7, stone); // prettier-ignore
    }
  }

  for (const box of boxes) if (isFree(box.x, box.z)) stand(box);

  for (const { points: told, storeys, look } of outlines) {
    const points = polygonArea(told) < 0 ? [...told].reverse() : told,
      [x, z] = points.reduce(([sx, sz], [px, pz]) => [sx + px / points.length, sz + pz / points.length], [0, 0]);
    if (!isFree(x, z)) continue;
    const { kind, bay, storey, roof, walls: hues, roofs } = looks[look],
      file = fileOf(x, z),
      y = heightAt(x, z),
      high = storeys * storey + 0.8,
      own = Math.floor(random() * 256),
      wall = [...rgb(pick(hues)).map(value => Math.round(value * (0.94 + random() * 0.08))), kind],
      tiles = [...rgb(pick(roofs)), ROOF],
      // the ridge runs along the longest way through the house
      far = points.reduce((best, p) => (Math.hypot(p[0] - x, p[1] - z) > Math.hypot(best[0] - x, best[1] - z) ? p : best), points[0]),
      long = Math.hypot(far[0] - x, far[1] - z) || 1,
      [dx, dz] = [(far[0] - x) / long, (far[1] - z) / long],
      across = Math.max(...points.map(([px, pz]) => Math.abs((px - x) * dz - (pz - z) * dx))),
      reach = Math.max(0, long - across) * 0.85,
      onRidge = ([px, pz]) => {
        const along = Math.max(-reach, Math.min(reach, (px - x) * dx + (pz - z) * dz));
        return [x + dx * along, z + dz * along];
      },
      // slopes up to one ridge fit a house without a deep corner; any other lies flat
      isPlain = points.every((point, i) => polygonArea([point, points[(i + 1) % points.length], onRidge(point)]) > 0),
      rise = storeys > 6 || points.length > 14 || !isPlain ? 0 : across * roof * 0.8;
    if (isNear(x, z)) bodies.push({ points, y0: y - FOOT, y1: y + high + rise });
    points.forEach(([ax, az], i) => {
      const [bx, bz] = points[(i + 1) % points.length],
        side = Math.hypot(bx - ax, bz - az),
        bays = Math.max(1, Math.round(side / bay)),
        foot = -FOOT / storey,
        top = high / storey;
      walls.face(file, [[ax, y - FOOT, az], [ax, y + high, az], [bx, y + high, bz], [bx, y - FOOT, bz]].reverse(), wall, own, [[bays, foot], [bays, top], [0, top], [0, foot]]); // prettier-ignore
      if (!rise) return;
      const ridge = point => {
          const [px, pz] = onRidge(point);
          return [px, y + high + rise, pz];
        },
        [ra, rb] = [ridge([ax, az]), ridge([bx, bz])];
      walls.face(file, [[ax, y + high, az], [bx, y + high, bz], ra], tiles, own);
      if (Math.hypot(ra[0] - rb[0], ra[2] - rb[2]) > 0.1) walls.face(file, [[bx, y + high, bz], rb, ra], tiles, own);
      stands.push({ x: (ax + bx) / 2, z: (az + bz) / 2, ax: (bx - ax) / 2, az: (bz - az) / 2, wide: 6 });
    });
    if (!rise)
      for (const triangle of trianglesOf(points)) {
        const at = (polygonArea(triangle) > 0 ? triangle : [...triangle].reverse()).map(([px, pz]) => [px, y + high, pz]);
        walls.face(file, at, tiles, own, at.map(([px, , pz]) => [px / STAIN, pz / STAIN])); // prettier-ignore
      }
    if (rise || storeys < 3) continue;
    // the heads of its stairs, along its longer way
    for (let k = -Math.floor(long / 45); k <= Math.floor(long / 45); k++) {
      const [px, pz] = [x + dx * k * 38, z + dz * k * 38];
      if (insidePolygon(points, px, pz))
        copies.add(file, { x: px, z: pz, y: y + high - 0.4, turn: Math.atan2(dz, dx), long: 7.5, deep: 4.6, high: STAIR, kind: ROOF - 1, wall: wall.slice(0, 3).map(v => v * 0.93), roof: grey, seed: own }); // prettier-ignore
    }
  }

  for (const { x, z, side, count, size, storeys, turn } of squares) {
    const rows = Math.max(1, Math.round(Math.sqrt(count * 0.7))),
      columns = Math.ceil(count / rows),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    for (let i = 0; i < count; i++) {
      const u = (((i % columns) + 0.5) / columns - 0.5 + (random() - 0.5) * (0.35 / columns)) * side * 0.94,
        v = ((Math.floor(i / columns) + 0.5) / rows - 0.5 + (random() - 0.5) * (0.2 / rows)) * side * 0.94,
        [px, pz] = [x + side / 2 + u * cos - v * sin, z + side / 2 + u * sin + v * cos],
        long = Math.min(size * (0.85 + random() * 0.5), (side / columns) * 1.25),
        deep = Math.min(size * (0.7 + random() * 0.3), (side / rows) * 0.85),
        many = Math.max(1, Math.round(storeys * (0.75 + random() * 0.5)));
      if (!isFree(px, pz)) continue;
      const isAcross = deep > long;
      stand({ x: px, z: pz, long: isAcross ? deep : long, deep: isAcross ? long : deep, turn: turn + (isAcross ? Math.PI / 2 : 0), storeys: many, look: many > 3 ? 'flats' : 'villa' }, true); // prettier-ignore
    }
  }
  return { copies: copies.close(), walls: walls.close(), stands, bodies };
}
