/**
 * A car park as its outline has it: rows of straight or slanted bays beside the aisles one drives in by, painted as lines on the ground, and where in them a car stands. The aisles are
 * the map's where it has them; a lot without any gets its own, along its longer side, as many as it holds. Where that leaves a lot all but empty, a bent strip beside a road or one its lane runs
 * askew through, its bays are tried from the other side and then along its border, and it keeps what holds the most. Worker-safe.
 *
 * ```js
 * import { carPark, parkingStrip } from 'roamwright/geometry/ground/car-park.js';
 * import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
 *
 * const lot = [[0, 0], [40, 0], [40, 17], [0, 17]],
 *   { bays, marks } = carPark({ points: lot, slant: Math.PI / 8 });
 * console.log(bays.length); // a car may stand at the `x`, `z` of each, turned by its `yaw`
 * const beside = carPark({ points: [[0, 0], [24, 0], [24, 3], [0, 3]], kerb: [[0, 0], [24, 0]], paint: 0 }); // four cars facing east without painted dividers
 * const ground = layGround({ heightAt: () => 0, rect: { x0: -8, z0: -8, x1: 48, z1: 32 }, areas: [{ points: lot, surface: 'asphalt', colour: 0x55565a }, ...marks] });
 * const strip = parkingStrip([0,0],[40,0]); // bays to the left, looking down the aisle
 * ```
 *
 * @level part
 * @need a car park: bays painted in rows, and where the cars stand in them
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { roadMarks } from './road-marks.js';
import { ROAD_PAINT, disabledBay, roadArrow } from './road-symbols.js';

/** What a car park has that does not say. */
export const CAR_PARK = Object.freeze({
  bay: Object.freeze([2.5, 5]), // metres, its breadth and its depth
  aisle: 6, // metres, how broad one is that the lot lays itself
  slant: 0, // radians from square towards the direction of travel
  paint: 0.1, // metres, the breadth of a line, zero for unmarked bays
  colour: 0xd9d7cf, // sRGB
  wear: 0.5, // of the lines, 0 to 1
  arrows: 0, // metres from one arrow in an aisle to the next; 0 for none
  arrowColour: ROAD_PAINT.yellow,
});

const lengthOf = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az);

// The corners of a bay: its middle, the way it is driven into and half its breadth and depth, drawn in by `less`.
function cornersOf({ x, z, way: [wx, wz] }, [wide, deep], less = 0) {
  const [half, reach] = [wide / 2 - less, deep / 2 - less];
  return [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ].map(([u, v]) => [x - wz * half * u + wx * reach * v, z + wx * half * u + wz * reach * v]);
}

// How far a place lies from a line, metres.
const offLine = (line, x, z) =>
  line.slice(1).reduce((near, b, i) => {
    const a = line[i],
      [dx, dz] = [b[0] - a[0], b[1] - a[1]],
      along = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.min(near, Math.hypot(x - a[0] - dx * along, z - a[1] - dz * along));
  }, Infinity);

const ALONG = 5.6, // metres of a bay in which a car stands along the road
  KERBSIDE = [ALONG, 2.2], // such a bay beside the border of a lot
  SHARP = 0.87, // cosine of the bend from which a border has a corner there
  THIN = 100; // square metres of a lot for each bay, over which it is all but empty

// The bays of a lot that is narrower than a car is long, else none.
function stripOf(points, deep) {
  const sides = points.map((a, i) => [a, points[(i + 1) % points.length]]),
    [a, b] = sides.reduce((best, side) => (lengthOf(...side) > lengthOf(...best) ? side : best)),
    long = lengthOf(a, b),
    across = points.map(([x, z]) => ((z - a[1]) * (b[0] - a[0]) - (x - a[0]) * (b[1] - a[1])) / long),
    broad = Math.max(...across) - Math.min(...across);
  return broad < deep - 0.4 ? [ALONG, Math.min(2.4, broad)] : null;
}

// Aisles of its own for a lot that has none: along its longest side, each with a row at either hand; a narrow lot is driven past and has its rows beside its own border, `isBack` the farther one.
function ownAisles(points, [, deep], aisle, isBack = false) {
  const sides = points.map((a, i) => [a, points[(i + 1) % points.length]]),
    [a, b] = sides.reduce((best, side) => (lengthOf(...side) > lengthOf(...best) ? side : best)),
    long = lengthOf(a, b),
    [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
    along = points.map(([x, z]) => (x - a[0]) * ux + (z - a[1]) * uz),
    across = points.map(([x, z]) => (z - a[1]) * ux - (x - a[0]) * uz),
    [u0, u1, v0, v1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)],
    room = 2 * deep + aisle,
    count = Math.floor((v1 - v0) / room),
    at = (u, v) => [a[0] + ux * u - uz * v, a[1] + uz * u + ux * v],
    line = v => [at(u0, v), at(u1, v)];
  if (count)
    return Array.from({ length: count }, (_, i) => ({ line: line(v0 + (v1 - v0 - count * room) / 2 + (i + 0.5) * room), width: aisle }));
  // the aisle keeps the border it lies nearest to, half of it outside where the lot is but one row deep
  const off = v1 - v0 >= deep + aisle ? aisle / 2 : -aisle / 2;
  return [{ line: line(isBack ? v1 - off : v0 + off), width: aisle }];
}

// The border of a lot in steps as long as a bay, for cars that stand along it however it bends: each step a line of its own, driven past on the lot's side.
function borderSteps(points, step) {
  const steps = [];
  let from = points[0];
  for (let i = 1; i <= points.length; i++) {
    const to = points[i % points.length];
    for (let left = lengthOf(from, to); left >= step; left = lengthOf(from, to)) {
      const on = [from[0] + ((to[0] - from[0]) * step) / left, from[1] + ((to[1] - from[1]) * step) / left];
      steps.push({ line: [from, on], width: 0 });
      from = on;
    }
    // round a sharp corner none stands: the next side begins at it
    const next = points[(i + 1) % points.length],
      turn =
        ((to[0] - points[i - 1][0]) * (next[0] - to[0]) + (to[1] - points[i - 1][1]) * (next[1] - to[1])) /
        (lengthOf(points[i - 1], to) * lengthOf(to, next) || 1);
    if (turn < SHARP) from = to;
  }
  return steps;
}

// Arrows along an aisle where it lies within the lot.
function arrowsAlong({ line, isOneWay }, { points, every, ...look }) {
  const areas = [];
  let left = every / 2;
  line.slice(1).forEach((b, i) => {
    const a = line[i],
      long = lengthOf(a, b),
      way = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    for (; left < long; left += every) {
      const at = [a[0] + way[0] * left, a[1] + way[1] * left],
        isBack = !isOneWay && areas.length % 2;
      if (insidePolygon(points, ...at))
        areas.push(...roadArrow({ ...look, at, way: isBack ? [-way[0], -way[1]] : way, long: 1.9, wide: 0.6 }));
    }
    left -= long;
  });
  return areas;
}

/**
 * Lays one out.
 *
 * @param {object} o
 * @param {string | number} [o.lot] A key carried on each bay, for per-lot parking shares in `carsInBays`.
 * @param {number[][]} o.points The lot's outline, metres.
 * @param {{ line: number[][], width: number, isOneWay?: boolean }[]} [o.aisles] What is driven in, over the lot and past it; its own unless given. An arrow in one that is driven both ways points either way by turns.
 * @param {boolean} [o.parallel=false] Park along both sides of the aisles, as in a narrow roadside lot; `bay` then as with a `kerb`.
 * @param {number[][]} [o.kerb] Instead of aisles, the outside edge of a strip of parallel parking, in driving order. Each straight takes whole
 *   bays along it. Here `bay` measures along the kerb and then across it (default 5.6 by 2.4 metres). Cars face along the kerb even when backed in.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether a bay may lie there: not on a road, under a house or in a bed.
 * @param {(bay: { x: number, z: number, way: number[], yaw: number }) => boolean} [o.isUsable] Whether one bay as a whole is of use, asked last.
 * @param {number[]} [o.bay] @param {number} [o.aisle] @param {number} [o.paint] Divider width in metres, zero for unmarked bays. @param {number} [o.colour] @param {number} [o.wear] @param {number} [o.arrows] @param {number} [o.arrowColour] As {@link CAR_PARK}.
 * @param {number} [o.slant=0] Radians from perpendicular towards the end of the aisle, strictly between -π/2 and π/2. Bays along an aisle or a border stay parallel.
 * @param {number} [o.under] How bright the asphalt under the paint is, as `roadMarks` takes it. @param {(bay: { x: number, z: number }) => boolean} [o.isKept] Whether a bay is kept for the disabled, painted blue. @param {number} [o.rise] How much higher than the land the lot lies, metres, so that its lines lie on it. @param {string} [o.fits] What it gave as `fits` of the same lot before: nothing is asked again then.
 * @returns {{ bays: { x: number, z: number, yaw: number, way: number[], deep: number, directed?: boolean, lot?: string | number, isKept?: true }[], fits: string, marks: object[] }} `bays`: the middle of each, `way` how one drives into it and `yaw` the turn
 *   of a car that did, its nose along +z at 0; `deep` how long it is, metres, as the car stands; a directed bay fixes which end is the front; `marks`: the lines between them, areas for `layGround` that come after the lot's own; `fits`: which way of laying it out was kept, and whether there is room for each bay that was tried, a 0 or a 1.
 */
export function carPark({
  points,
  aisles,
  kerb,
  parallel = Boolean(kerb),
  lot,
  isFree = () => true,
  isUsable = () => true,
  rise,
  under,
  isKept = () => false,
  fits: told = null,
  ...more
}) {
  const { bay: asked, aisle, slant, paint, colour, wear, arrows, arrowColour } = { ...CAR_PARK, ...more },
    strip = parallel ? (more.bay ?? [ALONG, 2.4]) : aisles?.length ? null : stripOf(points, asked[1]),
    lanes = aisles ?? [],
    own = isAcross => ownAisles(points, [asked[0], slantedBay(asked, slant).depth], aisle, isAcross),
    // what is tried, one after another, until a lot is not all but empty
    ways = parallel
      ? [
          () => ({
            ways: kerb ? [{ line: kerb, width: 0 }] : lanes.length ? lanes : ownAisles(points, strip, aisle),
            ...{ bay: strip, isStrip: true, isDirected: !!kerb },
          }),
        ]
      : [
          () =>
            lanes.length
              ? { ways: lanes, bay: asked }
              : strip
                ? { ways: ownAisles(points, strip, aisle), bay: strip, isStrip: true }
                : { ways: own(), bay: asked },
          () => ({ ways: own(), bay: asked }),
          () => ({ ways: own(true), bay: asked }),
          () => ({ ways: borderSteps(points, KERBSIDE[0] + 0.01), bay: KERBSIDE, isStrip: true }),
        ],
    lay = (which, fits) => ({ which, ...layBays({ ...ways[which](), slant, points, lanes, isFree, isUsable, told: fits }) });
  if (!(Math.abs(slant) < Math.PI / 2)) throw new RangeError('Parking slant must be less than a right angle from square');
  let laid = told ? lay(+told[0], told.slice(1)) : lay(0);
  if (!told)
    for (let which = 1; which < ways.length && laid.bays.length * THIN < areaOf(points); which++) {
      const other = lay(which);
      if (other.bays.length > laid.bays.length) laid = other;
    }
  const { bay } = laid,
    look = { wear, rise, under },
    bays = laid.bays.map(each => ({ ...each, ...(isKept(each) && { isKept: true }), ...(lot !== undefined && { lot }) }));
  return {
    ...{ bays, fits: laid.which + laid.noted },
    marks: [
      ...bays
        .filter(each => each.isKept)
        .flatMap(({ x, z, way }) => disabledBay({ x, z, way, bay: laid.isStrip ? [bay[1], bay[0]] : bay, ...look })),
      ...(paint ? roadMarks(laid.lines.map(line => ({ line, ...look, width: paint, colour }))) : []),
      ...(arrows && !kerb
        ? (lanes.length ? lanes : laid.ways).flatMap(way => arrowsAlong(way, { points, every: arrows, ...look, colour: arrowColour }))
        : []),
    ],
  };
}

const areaOf = points =>
  Math.abs(points.reduce((sum, [x, z], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * z, 0)) / 2;

// What a slant makes of a bay: how far apart two are along the aisle, how much of it one spans and how deep the row is, metres.
function slantedBay([wide, deep], slant) {
  const [lean, square] = [Math.sin(slant), Math.cos(slant)],
    pitch = wide / square;
  return { lean, square, pitch, span: pitch + deep * Math.abs(lean), depth: deep * square + wide * Math.abs(lean) };
}

// The bays at either hand of such ways that lie whole in a lot, with the lines between them. `told` says which do, where that is known.
function layBays({ ways, bay, isStrip = false, isDirected = false, slant, points, lanes, isFree, isUsable, told }) {
  const [wide, deep] = bay,
    { lean, square, pitch, span, depth } = slantedBay(bay, isStrip ? 0 : slant),
    kept = [...new Set([...ways, ...lanes])],
    bays = [],
    lines = [];
  let noted = '';
  // (a car that stands along a bent border has its corners a little over it)
  const less = isStrip ? 0.3 : 0.15;
  const holds = spot =>
    cornersOf(spot, bay, less).every(
      ([x, z]) => insidePolygon(points, x, z) && isFree(x, z) && !kept.some(({ line, width }) => offLine(line, x, z) < width / 2 - 0.2),
    ) &&
    !bays.some(
      other =>
        Math.abs(other.x - spot.x) + Math.abs(other.z - spot.z) < 2 * (wide + deep) &&
        (cornersOf(spot, bay, less + 0.05).some(([x, z]) => insidePolygon(cornersOf(other, bay), x, z)) ||
          insidePolygon(cornersOf(other, bay), spot.x, spot.z)),
    ) &&
    isUsable(spot);
  for (const { line, width } of ways)
    for (let leg = 0; leg + 1 < line.length; leg++) {
      const [a, b] = [line[leg], line[leg + 1]],
        long = lengthOf(a, b),
        [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
        // (the corners of the first and the last slanted car clear the ends too)
        count = lean ? Math.max(0, 1 + Math.floor((long - span) / pitch)) : Math.floor(long / wide),
        first = (long - count * pitch) / 2;
      for (const side of [1, -1]) {
        const normal = [-uz * side, ux * side],
          way = [normal[0] * square + ux * lean, normal[1] * square + uz * lean],
          off = width / 2 + depth / 2,
          // the middle of the row at such a length, `t` of a bay's depth further on
          at = (u, t = 0) => [a[0] + ux * u + normal[0] * off + way[0] * deep * t, a[1] + uz * u + normal[1] * off + way[1] * deep * t],
          divide = u => lines.push([at(u, -0.5), at(u, 0.5)]);
        let isOpen = false;
        for (let i = 0; i < count; i++) {
          const u = first + (i + 0.5) * pitch,
            [x, z] = at(u),
            yaw = isDirected ? Math.atan2(ux, uz) : Math.atan2(way[0], way[1]) + (isStrip ? Math.PI / 2 : 0),
            spot = { x, z, way, yaw, deep: isStrip ? wide : deep, ...(isDirected && { directed: true }) };
          const fits = told ? told[noted.length] === '1' : holds(spot);
          noted += +fits;
          if (fits) bays.push(spot);
          if (fits || isOpen) divide(u - pitch / 2);
          isOpen = fits;
        }
        if (isOpen) divide(first + count * pitch);
      }
    }
  // The overlap test uses the painted bay axes. A parallel car faces along the long side instead.
  if (isStrip) for (const spot of bays) spot.way = [Math.sin(spot.yaw), Math.cos(spot.yaw)];
  return { bays, lines, noted, ways, bay, isStrip };
}

/**
 * @param {number[]} a First end of an aisle, [x,z].
 * @param {number[]} b Last end.
 * @param {number} [out=5.2] Depth of the bays on the left. A negative depth puts them on the right.
 * @returns {number[][]} Four corners in order for carPark or a paved border.
 */
export function parkingStrip(a, b, out = 5.2) {
  const [ax, az] = a,
    [bx, bz] = b,
    long = Math.hypot(bx - ax, bz - az);
  if (!long) throw new RangeError('A parking strip needs distinct ends');
  const nx = ((bz - az) / long) * out,
    nz = (-(bx - ax) / long) * out;
  return [
    [ax, az],
    [bx, bz],
    [bx + nx, bz + nz],
    [ax + nx, az + nz],
  ];
}
