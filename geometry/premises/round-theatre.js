/**
 * An open-air theatre in the round: banks of stone rows that rise from a floor about half a circle or more, cut by stairs, with walks between the banks, a parapet along them and a
 * roofed gallery round the top. It gives the faces, what bears and bars a walker, and where each seat stands. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { roundTheatre } from 'roamwright/geometry/premises/round-theatre.js';
 *
 * const theatre = roundTheatre({ radius: 6, banks: [{ rows: 8, deep: 0.8, high: 0.4 }], stairs: [-0.6, 0.6] }), // a small Greek one
 *   faces = new CityFaces();
 * theatre.build(faces);
 * theatre.seats[0]; // { x, y, z, yaw }: where one sits, looking at the middle
 * ```
 *
 * Its middle is the origin and its floor lies at 0; the rows stand on the side of -x and the stage is thought of on that of +x. Angles are radians from -x, over +z.
 *
 * @level place
 * @need an amphitheatre, an odeon, a Greek or Roman theatre, a stand of rows in the round before a stage
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { polygonArea } from '../../math/plane/polygon.js';
import { SURFACE, wallFrame } from '../builder/city-surface.js';
import { layTube } from '../builder/city-tube.js';
import { C } from '../builder/primitives.js';
import { WORN, buildBlock } from './level-faces.js';

/** What a theatre is that does not say; metres. */
export const ROUND_THEATRE = Object.freeze({
  /** Of the floor before the first row. */
  radius: 8,
  /** The rows run on to this far past the middle, towards the stage; under 0 less than half a circle. */
  past: 1,
  /** From the lowest up: `rows`, each `deep` and `high`; `walk`, how broad a level way runs behind them, `parapet`, how high a low wall stands before that way; `step`, how much higher the first row is than the others. */
  banks: Object.freeze([Object.freeze({ rows: 12, deep: 0.85, high: 0.42 })]),
  /** Where stairs run up through all rows, radians; `{ at, rows: [first, last] }` for one that climbs only some. */
  stairs: Object.freeze([-1, -0.33, 0.33, 1]),
  stairWide: 1.2,
  /** Steps of a stair to each row. */
  steps: 3,
  stone: Object.freeze({ surface: 'stone', colour: 0xcfc4ae, wear: 0.5 }),
  /** Handrails beside the first rows over a walk: how many rows, and what they are of. `null` for none. */
  rails: Object.freeze({ rows: 6, high: 0.92, surface: 'steel', colour: 0x8f9294 }),
  /** Round the top: `deep` and `high` inside, a pair of columns, or of square piers, every `every` metres, the roof `thick`; its rear wall stands to `sill` and comes down from the roof by `lintel`, of the colour `inside`; `outside`, the colour of that wall's stone as one sees it from behind the theatre, the rows' own unless told; `doors`, at which angles one comes in through that wall: the whole bay between two piers stands open there. `null` for none. */
  gallery: null,
  /** Metres from the middle of one seat to the next. */
  seat: 0.54,
  /** Rows without seats, by their number from the lowest, 0 first. */
  bare: Object.freeze([]),
});
const GALLERY = Object.freeze({
  deep: 4,
  high: 2.3,
  every: 2.5,
  pair: 0.55,
  pier: 0.5,
  flutes: 14,
  thick: 0.55,
  out: 0.35,
  sill: 0.75,
  lintel: 0,
  back: 0.45,
  foot: 2,
  colour: 0xb9a98c,
  inside: 0xb9a98c,
  outside: null,
  doors: Object.freeze([]),
});

const PIECE = 0.042, // radians of a ring to one face near the middle; a hand's breadth off the true round at the top
  LONGEST = 1.9, // metres of one face
  SLAB = 0.1, // a row's own slab, which stands out
  UNDER = 0.05, // so much over the wall under it
  EDGE = 0.025, // and its worn edge
  SOLID = 2.4, // metres of a prism one stands on
  RISER = 0.17, // of the steps before a bank's first row,
  TREAD = 0.3,
  STEEP = 0.23, // and the highest they are where there is little room for them
  THRESHOLD = 0.32, // the gallery's floor over the last row
  SEAT_IN = 0.52; // of a row's depth, to the middle of its seats

const placeAt = (angle, radius) => [-Math.cos(angle) * radius, Math.sin(angle) * radius];

// The outline of a column with flutes round it, counter-clockwise.
const fluted = ([x, z], radius, flutes) =>
  Array.from({ length: flutes * 2 }, (_, i) => {
    const angle = (i / flutes) * Math.PI,
      r = i % 2 ? radius * 0.9 : radius;
    return [x + Math.sin(angle) * r, z + Math.cos(angle) * r];
  });

// Counter-clockwise from above, as prisms and blocks take it.
const turnedRight = points => (polygonArea(points) < 0 ? [...points].reverse() : points);

/**
 * Plans the theatre.
 *
 * @param {Partial<typeof ROUND_THEATRE>} [options] Changes to {@link ROUND_THEATRE}.
 * @param {{ tint: number[], deep: number } | null} [options.foot=null] What dust, damp and the chairs' shade make of the stone where a row meets the riser behind it: what its colour is multiplied by, linear, and over how many metres of the row it fades out.
 * @param {{ from: number, to: number, rows: number[] }[]} [options.open=[]] Where rows are left out, radians and the first and last row: for a booth, a door.
 * @param {number} [options.seed=3] Of the stones' shades.
 * @returns {{ rows: { inner: number, outer: number, y: number, under: number, bank: number }[], walks: { inner: number, outer: number, y: number }[], entries: { from: number, to: number, radius: number, y: number }[], top: { radius: number, y: number }, seats: { x: number, y: number, z: number, yaw: number, row: number }[],
 *   solids: { points: number[][], y0: number, y1: number, floor?: boolean }[], build: (faces: import('../builder/city-surface.js').CityFaces) => void }} `rows` from the lowest up,
 *   `y` what one stands on; `entries`, the gallery's doors clear of their piers; `top` where the highest thing ends outward and the level there; `solids` for `createPrismField`.
 */
export function roundTheatre(options = {}) {
  const told = { ...ROUND_THEATRE, ...options },
    { banks, stairWide, steps, past, seat, bare, foot = null, open = [], seed = 3 } = told,
    stairs = told.stairs.map(stair => (typeof stair === 'number' ? { at: stair, rows: [0, Infinity] } : stair)),
    rails = told.rails && { ...ROUND_THEATRE.rails, ...told.rails },
    gallery = told.gallery && { ...GALLERY, ...told.gallery },
    rows = [],
    walks = [],
    parapets = [];
  let radius = told.radius,
    y = 0;
  banks.forEach(({ rows: count, deep, high, walk = 0, parapet = 0, step = 0 }, bank) => {
    for (let i = 0; i < count; i++) {
      const under = y;
      y += high + (i ? 0 : step);
      rows.push({ inner: radius, outer: radius + deep, y, under, bank, number: i });
      radius += deep;
    }
    if (!walk) return;
    if (parapet) parapets.push({ inner: radius, outer: radius + 0.34, y0: y, y1: y + parapet, row: rows.length - 1 });
    walks.push({ inner: radius, outer: radius + walk, y });
    radius += walk;
  });
  const lastRow = y,
    first = told.radius,
    endAt = r => (past >= r ? Math.PI : Math.acos(-past / r)),
    halfStair = r => Math.asin(Math.min(1, stairWide / 2 / r));

  const isAt = row => ({ rows: [low, high] }) => row >= low && row <= high; // prettier-ignore

  // the stretches of a ring between the stairs, the ends and what is left open, each as the angles of its two sides by the radius
  function stretches(row = -1, isCut = true) {
    const gaps = [
        ...(isCut ? stairs.filter(isAt(row)).map(({ at }) => [r => at - halfStair(r), r => at + halfStair(r)]) : []),
        ...open.filter(isAt(row)).map(({ from, to }) => [() => from, () => to]),
      ].sort((a, b) => a[0](first) - b[0](first)),
      parts = [];
    let from = r => -endAt(r);
    for (const [left, right] of gaps) {
      parts.push([from, left]);
      from = right;
    }
    parts.push([from, endAt]);
    return parts.filter(([a, b]) => b(radius) - a(radius) > 0.01 && b(first) - a(first) > 0.01);
  }

  /* ---- what one stands on ---- */
  const solids = [];
  function ringSolids(inner, outer, y0, y1, parts, floor = true) {
    for (const [a, b] of parts) {
      const many = Math.max(1, Math.ceil(((b(outer) - a(outer)) * outer) / SOLID));
      for (let i = 0; i < many; i++) {
        const at = (r, k) => placeAt(a(r) + ((b(r) - a(r)) * k) / many, r);
        solids.push({ points: turnedRight([at(inner, i), at(inner, i + 1), at(outer, i + 1), at(outer, i)]), y0, y1, floor });
      }
    }
  }
  const stairPiece = (angle, r0, r1, half = stairWide / 2) => {
    const [ox, oz] = placeAt(angle, 1),
      at = (r, off) => [ox * r - oz * off, oz * r + ox * off];
    return turnedRight([at(r0, -half), at(r0, half), at(r1, half), at(r1, -half)]);
  };
  // each step of a stair: the row's own depth in as many parts, the first level with it; before the lowest row, on the floor
  const flights = rows.flatMap((row, index) => {
    const next = rows[index + 1],
      isLast = !next || next.bank !== row.bank,
      starts = row.number === 0,
      climb = [];
    if (starts) {
      // up to the first row, on the ground before it; where that is the last row of the bank below, the steps keep to it and are higher
      const high = row.y - row.under,
        below = rows[index - 1],
        room = !below ? Infinity : row.inner - below.outer > 0.1 ? row.inner - below.outer : below.outer - below.inner,
        easy = Math.max(1, Math.round(high / RISER)),
        risers = (easy - 1) * TREAD <= room ? easy : Math.ceil(high / STEEP),
        tread = Math.min(TREAD, room / risers);
      for (let k = 0; k < risers - 1; k++)
        climb.push({
          r0: row.inner - (risers - 1 - k) * tread,
          r1: row.inner - (risers - 2 - k) * tread,
          y: row.under + (high * (k + 1)) / risers,
          under: row.under,
        });
    }
    const deep = row.outer - row.inner,
      high = !isLast ? next.y - row.y : !next && gallery ? THRESHOLD : 0,
      many = !isLast ? steps : high ? 2 : 1;
    for (let k = 0; k < many; k++)
      climb.push({
        r0: row.inner + (deep * k) / many,
        r1: row.inner + (deep * (k + 1)) / many,
        y: row.y + (high * k) / many,
        under: row.under,
      });
    return climb.map(step => ({ ...step, row: index }));
  });
  const flightsOf = ({ rows: [low, high] }) => flights.filter(({ row }) => row >= low && row <= high);
  rows.forEach(({ inner, outer, y: top, under }, i) => {
    const isLast = rows[i + 1]?.bank !== rows[i].bank;
    ringSolids(inner, outer + (isLast ? 0 : 0.2), Math.min(under, top - 0.4) - 0.4, top, stretches(i));
  });
  for (const { inner, outer, y: top } of walks) ringSolids(inner - 0.1, outer + 0.2, top - 0.6, top, stretches(-1, false));
  for (const { inner, outer, y0, y1, row } of parapets) ringSolids(inner, outer, y0, y1, stretches(row), false);
  for (const stair of stairs) for (const { r0, r1, y: top } of flightsOf(stair)) solids.push({ points: stairPiece(stair.at, r0, r1 + 0.05), y0: top - 0.5, y1: top, floor: true }); // prettier-ignore

  /* ---- the gallery ---- */
  const floorY = lastRow + (gallery ? THRESHOLD : 0),
    outer = gallery ? radius + gallery.deep : radius,
    piers = [],
    entries = [],
    blocks = [];
  function ringBlocks(inner, rim, y0, y1, { parts = stretches(-1, false), isFloor = false, worn = WORN, colour } = {}) {
    for (const [a, b] of parts) {
      const many = Math.max(1, Math.ceil(((b(rim) - a(rim)) * rim) / LONGEST));
      for (let i = 0; i < many; i++) {
        const at = (r, k) => placeAt(a(r) + ((b(r) - a(r)) * k) / many, r);
        blocks.push({
          points: turnedRight([at(inner, i), at(inner, i + 1), at(rim, i + 1), at(rim, i)]),
          y0,
          y1,
          worn,
          colour,
          isRound: true,
          ends: [i === 0, i === many - 1],
        });
      }
    }
    ringSolids(inner, rim, y0, y1, parts, isFloor);
  }
  if (gallery) {
    const { high, every, pair, pier, thick, out, sill, lintel, inside, back, foot, deep, doors } = gallery,
      end = endAt(radius),
      many = Math.round((2 * end * radius) / every),
      wall = radius + deep - back,
      pierAt = i => -end + 0.02 + ((2 * end - 0.04) * i) / many,
      doorOf = angle => {
        const bay = Math.max(0, Math.min(many - 1, Math.floor(((angle + end - 0.02) / (2 * end - 0.04)) * many)));
        return [pierAt(bay), pierAt(bay + 1)];
      },
      ways = doors.map(doorOf).sort(([a], [b]) => a - b),
      // what stands between the doors, over the floor
      closed = [-end, ...ways.flat(), end].reduce((list, angle, i, all) => (i % 2 ? [...list, [i === 1 ? r => -endAt(r) : () => all[i - 1], i === all.length - 1 ? endAt : () => angle]] : list), []); // prettier-ignore
    ringSolids(radius - 0.05, outer, floorY - 0.6, floorY, stretches(-1, false));
    ringBlocks(radius - out, outer + out, floorY + high, floorY + high + thick, { isFloor: true, colour: gallery.colour });
    if (doors.length) ringBlocks(wall, outer, floorY - foot, floorY - 0.004);
    ringBlocks(wall, outer, doors.length ? floorY - 0.004 : floorY - foot, floorY + sill, { parts: closed });
    if (lintel) ringBlocks(wall, outer, floorY + high - lintel, floorY + high, { parts: closed, worn: 0, colour: inside });
    for (let i = 0; i <= many; i++) {
      const angle = pierAt(i);
      for (const side of [-1, 1])
        piers.push({ angle: angle + (side * pair) / 2 / radius, r0: radius + 0.05, r1: radius + 0.05 + pier, wide: pier });
      piers.push({ angle, r0: wall, r1: outer, wide: pair + pier });
    }
    for (const { angle, r0, r1, wide } of piers)
      solids.push({ points: stairPiece(angle, r0, r1, wide / 2), y0: floorY, y1: floorY + high });
    for (const [a, b] of ways)
      entries.push({ from: a + (pair + pier) / 2 / outer, to: b - (pair + pier) / 2 / outer, radius: outer, y: floorY });
  }

  /* ---- the seats ---- */
  const seats = rows.flatMap(({ inner, outer: end, y: level }, row) => {
    if (bare.includes(row)) return [];
    const r = inner + (end - inner) * SEAT_IN;
    return stretches(row).flatMap(([a, b]) => {
      const spare = 0.12 / r,
        long = b(r) - a(r) - spare * 2,
        many = Math.floor((long * r) / seat);
      return Array.from({ length: Math.max(0, many) }, (_, i) => {
        const angle = a(r) + spare + (long * (i + 0.5)) / many,
          [x, z] = placeAt(angle, r);
        return { x, y: level, z, yaw: Math.atan2(-x, -z), row };
      });
    });
  });

  function build(faces) {
    const random = mulberry32(seed),
      { surface, colour, wear } = { ...ROUND_THEATRE.stone, ...told.stone },
      stuff = shade => faces.use(SURFACE[surface], C(colour).map(value => value * shade), wear, Math.floor(random() * 250)); // prettier-ignore
    faces.place(wallFrame([0, 0], [1, 0], 0).frame);
    // where a row meets the riser behind it, under the chairs
    const footed = point => Object.assign(point, { isFoot: !!foot }),
      soil = ({ paint }, corner) => foot.tint.forEach((share, k) => (paint[corner * 4 + k] = Math.round(paint[corner * 4 + k] * share)));
    // one ring's stretch as strips of faces: each line of the section `[radius, y, look out, look up]` to the next
    function strip(section, [a, b], along) {
      const outermost = section.at(-1)[0],
        long = (b(outermost) - a(outermost)) * outermost,
        many = Math.max(1, Math.ceil(Math.max((b(outermost) - a(outermost)) / PIECE / 2, long / LONGEST)));
      for (let i = 0; i < many; i++)
        for (let k = 0; k + 1 < section.length; k++) {
          const corner = (end, [r, level]) => {
              const angle = a(r) + ((b(r) - a(r)) * (i + end)) / many,
                [x, z] = placeAt(angle, r);
              return { at: [x, level, z], angle, u: angle * outermost };
            },
            [low, high] = [section[k], section[k + 1]],
            four = [corner(1, low), corner(0, low), corner(1, high), corner(0, high)],
            look = (angle, [, , back, up]) => [-Math.cos(angle) * back, up, Math.sin(angle) * back];
          faces.face(
            four.map(({ at }) => at),
            four.map(({ u }, n) => [u, along + (n < 2 ? low.run : high.run)]),
            [look(four[0].angle, low), look(four[1].angle, low), look(four[2].angle, high), look(four[3].angle, high)],
          );
          if (low.isFoot || high.isFoot) [low, low, high, high].forEach(({ isFoot }, n) => isFoot && soil(faces, (faces.faces - 1) * 4 + n)); // prettier-ignore
        }
    }
    // the outline of a row's section from its foot to its back, with how far one has come along it
    function section(points) {
      let run = 0;
      return points.map((point, i) => {
        if (i) run += Math.hypot(point[0] - points[i - 1][0], point[1] - points[i - 1][1]);
        return Object.assign([...point], { run, isFoot: point.isFoot });
      });
    }
    const IN = [-1, 0],
      UP = [0, 1],
      DOWN = [0, -1];
    rows.forEach(({ inner, outer: end, y: top, under }, i) => {
      stuff(0.93 + random() * 0.12);
      const riser = section([footed([inner + UNDER, under, ...IN]), [inner + UNDER, top - SLAB, ...IN]]),
        lip = section([
          [inner + UNDER, top - SLAB, ...DOWN],
          [inner, top - SLAB, ...DOWN],
        ]),
        slab = section([
          [inner, top - SLAB, ...IN],
          [inner, top - EDGE, ...IN],
          [inner + EDGE, top, ...UP],
          ...(foot ? [[end - foot.deep, top, ...UP]] : []),
          footed([end + UNDER, top, ...UP]),
        ]);
      for (const part of stretches(i)) {
        strip(riser, part, i * 0.71);
        strip(lip, part, 0);
        strip(slab, part, i * 1.37);
        // where it ends: at a stair it is seen from the side, at the stage's walls too
        for (const [side, way] of [[part[0], 1], [part[1], -1]]) endOf(inner, end, Math.min(under, top - 0.2), top, side, way); // prettier-ignore
      }
    });
    function endOf(r0, r1, low, high, side, way) {
      const [a, b] = [r0, r1].map(r => placeAt(side(r), r)),
        [from, to] = way > 0 ? [a, b] : [b, a];
      const quad = [[from[0], low, from[1]], [to[0], low, to[1]], [from[0], high, from[1]], [to[0], high, to[1]]]; // prettier-ignore
      faces.face(quad, [[0, low], [r1 - r0, low], [0, high], [r1 - r0, high]]); // prettier-ignore
    }
    for (const { inner, outer: end, y: level } of walks) {
      stuff(1);
      // laid round it in courses, a little darker where all pass
      for (const part of stretches(-1, false))
        strip(section([[inner, level, ...UP], [(inner + end) / 2, level, ...UP], [end + UNDER, level, ...UP]]), part, 0.4); // prettier-ignore
    }
    for (const { inner, outer: end, y0, y1, row } of parapets) {
      stuff(1.04);
      const around = section([[inner, y0, ...IN], [inner, y1 - EDGE, ...IN], [inner + EDGE, y1, ...UP], [end - EDGE, y1, ...UP], [end, y1 - EDGE, 1, 0], [end, y0, 1, 0]]); // prettier-ignore
      for (const part of stretches(row)) {
        strip(around, part, 0.2);
        for (const [side, way] of [[part[0], 1], [part[1], -1]]) endOf(inner, end, y0, y1 - EDGE, side, way); // prettier-ignore
      }
    }
    // the stairs
    for (const stair of stairs) {
      const [ox, oz] = placeAt(stair.at, 1),
        at = (r, off, level) => [ox * r + oz * off, level, oz * r - ox * off],
        half = stairWide / 2;
      for (const { r0, r1, y: level, under } of flightsOf(stair)) {
        stuff(0.9 + random() * 0.08);
        faces.face([at(r0, half, under), at(r0, -half, under), at(r0, half, level - EDGE), at(r0, -half, level - EDGE)], [[0, under], [stairWide, under], [0, level], [stairWide, level]]); // prettier-ignore
        faces.face([at(r0, half, level - EDGE), at(r0, -half, level - EDGE), at(r0 + EDGE, half, level), at(r0 + EDGE, -half, level)], null, [[-ox, 0, -oz], [-ox, 0, -oz], [0, 1, 0], [0, 1, 0]]); // prettier-ignore
        // where it comes out on a level way its straight end goes under that way's round one
        const end = walks.some(walk => walk.y === level && walk.inner === r1) ? level - 0.015 : level;
        faces.face([at(r0 + EDGE, half, level), at(r0 + EDGE, -half, level), at(r1, half, end), at(r1, -half, end)]);
        for (const side of [-1, 1]) {
          const [near, far] = side > 0 ? [r1, r0] : [r0, r1];
          faces.face([
            at(near, half * side, under),
            at(far, half * side, under),
            at(near, half * side, level),
            at(far, half * side, level),
          ]);
        }
      }
    }
    if (rails) buildRails(faces);
    if (gallery) {
      const first = faces.faces;
      stuff(0.98);
      const floor = section([[radius + UNDER, lastRow, ...IN], [radius + UNDER, floorY - EDGE, ...IN], [radius + UNDER + EDGE, floorY, ...UP], [outer, floorY, ...UP]]); // prettier-ignore
      for (const part of stretches(-1, false)) strip(floor, part, 0);
      for (const { points, y0, y1, worn, ends, colour } of blocks) {
        if (colour !== undefined) faces.use(SURFACE.render, C(colour), 0.4, 4);
        else stuff(0.97 + random() * 0.08);
        buildBlock(faces, points, [y0, y1], { worn, about: [0, 0], cuts: cutsOf(points, ends) });
      }
      for (const { angle, r0, r1, wide, flutes } of piers) {
        stuff(0.94 + random() * 0.1);
        buildBlock(faces, flutes ? fluted(placeAt(angle, (r0 + r1) / 2), wide / 2, flutes) : stairPiece(angle, r0, r1, wide / 2), [
          floorY,
          floorY + gallery.high,
        ]);
      }
      faces.place(wallFrame([0, 0], [1, 0], 0).frame);
      if (gallery.outside !== null) faceOut(faces, first, SURFACE[surface]);
    }
  }
  // what of the gallery looks away from the round is of the stone of the houses beside it
  function faceOut({ position, normal, paint, kind, faces }, first, surface) {
    const colour = C(gallery.outside).map(value => Math.round(value * 255));
    for (let face = first * 4; face < faces * 4; face += 4) {
      const corners = [0, 1, 2, 3].map(k => face + k);
      if (!corners.every(i => looksOut(position[i * 3], position[i * 3 + 2], normal[i * 4], normal[i * 4 + 2]))) continue;
      for (const i of corners) {
        paint.set(colour, i * 4);
        kind[i * 4] = surface;
      }
    }
  }
  const looksOut = (x, z, nx, nz) => {
    const far = Math.hypot(x, z),
      isEnd = Math.abs(Math.atan2(z, -x)) > endAt(far) - EDGE && far > outer - gallery.back - EDGE;
    return (far > outer - EDGE * 2 && (x * nx + z * nz) / far > 127 * 0.7) || (isEnd && Math.abs(x * nz - z * nx) / far > 127 * 0.9);
  };
  // the sides of a ring's block that go on in the next one: those that run along a radius, but at the ring's own ends
  function cutsOf(points, [isFirst, isLast]) {
    const cuts = new Set();
    points.forEach(([x, z], i) => {
      const [nx, nz] = points[(i + 1) % points.length];
      if (Math.abs(Math.hypot(x, z) - Math.hypot(nx, nz)) < 0.05) return;
      const angle = Math.atan2(z + nz, -(x + nx)),
        middle = points.reduce(([a, b], [px, pz]) => [a + px, b + pz], [0, 0]),
        isBefore = Math.sin(angle - Math.atan2(middle[1], -middle[0])) < 0;
      if (isBefore ? !isFirst : !isLast) cuts.add(i);
    });
    return cuts;
  }
  // a bent bar at each row beside the stair, as high as a hand
  function buildRails(faces) {
    faces.use(SURFACE[rails.surface], C(rails.colour), 0.45, 9);
    for (const {
      at: angle,
      rows: [low, high],
    } of stairs)
      // prettier-ignore
      for (const { inner, outer: end, y: level, bank, number } of rows.slice(low, high + 1)) {
        if (number >= rails.rows || (bank === 0 && banks.length > 1 && number > 3)) continue;
        const [ox, oz] = placeAt(angle, 1),
          off = stairWide / 2 + 0.06,
          at = (r, up) => [ox * r - oz * off, level + up, oz * r + ox * off],
          [r0, r1] = [inner + 0.2, end - 0.14];
        layTube(faces, [at(r0, 0), at(r0, rails.high - 0.05), at(r0 + 0.05, rails.high), at(r1 - 0.05, rails.high), at(r1, rails.high - 0.05), at(r1, 0)], 0.021, { sides: 6 }); // prettier-ignore
      }
  }
  return { rows, walks, entries, top: { radius: outer, y: floorY }, seats, solids, build };
}
