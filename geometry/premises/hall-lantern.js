/**
 * A lantern over a hall: its ceiling rises in rows of three-cornered facets from many sides to a ring, and on the ring stands a dome of glass within a lattice
 * of ribs; from outside, a roof that falls to every side of the hall with the same dome on it. One word of a room, `lantern`, tells both. Worker-safe.
 *
 * ```js
 * const lantern = { foot: 7, eye: 3.4, rise: 4, dome: { high: 3.4 } }, // a hall of prayer, a reading room
 *   chapel = { sides: 4, foot: 5, eye: 1.8, rise: 5, tiers: 1, dome: { high: 4.5, point: 0.6, ribs: 8 } },
 *   market = { sides: 12, foot: 9, eye: 5, rise: 3, tiers: 3, dome: null }; // a round light of glass in the roof
 * lantern.lining = { surface: 'veneer', course: 0.8, border: 0x825739, rosette: 0x674127 };
 * const building = readBuilding({
 *   name: 'Reading room',
 *   outline: [[0, 0], [0, 18], [18, 18], [18, 0]],
 *   storeys: [{ height: 6, rooms: { name: 'room', lantern, doors: [{ at: [9, 18] }] } }],
 * });
 * const [room] = building.rooms, // room.lantern.top: metres its dome rises to
 *   faces = new CityFaces();
 * buildHallLanternOutside(faces, room.lantern); // as `buildOutside` does for the whole house
 * ```
 *
 * @level part
 * @need a domed hall, a chapel, a mosque or a reading room with light from above, walked into
 * @module
 */
import { buildBarrel, readBarrel } from './barrel-lantern.js';
import { OPEN_SKY, SKY_GLASS, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { cutBy } from '../../math/plane/polygon-cut.js';
import { insetPolygon, polygonArea } from '../../math/plane/polygon.js';
import { SLAB, ceilingOf } from './plan-rooms.js';

/** What a lantern has that says nothing of it: metres, sRGB. `glow` is how bright its glass is from outside by night, 0 to 1; from within it is as bright as the sky. */
export const HALL_LANTERN = Object.freeze({
  barrel: null, // a ribbed vault with a strip of glass instead of the ring and dome
  sides: 8,
  foot: 8, // from its middle to the corners its lining begins at
  eye: 4, // to the ring it rises to
  rise: 5, // from the ceiling to the ring
  tiers: 2, // rows of facets
  turn: 0, // radians it is turned about its middle, a corner first lying half a side from the south
  drum: 0.9, // how high the ring stands before the dome begins
  star: 0, // beams across the ring, each from one corner to the corner so many further; 0 for none
  lining: Object.freeze({ surface: 'wood', colour: 0xa9763f, wear: 0.08, course: 0, border: null, rosette: null }),
  beams: Object.freeze({ surface: 'wood', colour: 0x7c5128, wear: 0.1, broad: 0.2 }),
  steel: Object.freeze({ surface: 'metal', colour: 0x6f7376, wear: 0.05 }),
  roof: Object.freeze({ surface: 'metal', colour: 0x7a6248, wear: 0.25, gutter: 0.7, bands: 9 }),
  dome: Object.freeze({
    high: 4,
    point: 0,
    ribs: 24,
    rings: 7,
    braced: false,
    gap: 0.3,
    broad: 0.09,
    glass: 0x5b8fc4,
    panes: null, // rows of coloured glass as seen from within, from the spring up
    colour: 0x8b7a5c,
    glow: 0.35,
  }),
});

const FACET = 1.3, // metres: the longest side of a face that carries light
  BOW = 0.3, // how far the lining bows outward between its foot and its ring, as a share of its rise
  LAP = 0.05; // metres one band of the roof stands over the next

const use = (faces, { surface, colour, wear }, seed = 7) => faces.use(SURFACE[surface], C(colour), wear, seed);

const OVER_LINING = 0.3; // metres of roof over the lining and its beams, at the least

// The roof as it falls to every side of a hall: how far in from its gutter a point lies, how steep it is, and how high it is there. The hips come up to the
// dome's spring, and where a side is nearest it is over the ring already, for the lining is under it there.
function roofPlanes({ base, at, eye, ring, drum, dome, roof: { gutter }, roofFoot }) {
  const reach = eye + 0.15,
    round = Math.max(48, dome?.ribs ?? 24),
    onDrum = k => [Math.sin((k / round) * Math.PI * 2) * reach, Math.cos((k / round) * Math.PI * 2) * reach],
    depthAt = ([x, z]) =>
      Math.min(...base.map(([ax, az], i) => {
        const [bx, bz] = base[(i + 1) % base.length];
        return Math.abs((bz - az) * (x - ax) - (bx - ax) * (z - az)) / Math.hypot(bx - ax, bz - az);
      })) - gutter, // prettier-ignore
    depths = Array.from({ length: round }, (_, k) => depthAt(onDrum(k).map((v, axis) => v + at[axis]))),
    highest = ring + drum - 0.2,
    slope = Math.max((highest - roofFoot) / Math.max(0.5, ...depths), (ring + 0.1 - roofFoot) / Math.max(0.5, Math.min(...depths)));
  return { reach, round, onDrum, depths, highest, slope, heightAt: point => Math.min(highest, roofFoot + depthAt(point) * slope) };
}

/**
 * Reads what a room of a plan says of it.
 *
 * @param {object} [told] Words of {@link HALL_LANTERN} and `at`, its middle; `dome: null` for a flat round of glass. For a barrel vault give `barrel` with the words of `BARREL`. Then `foot` and `eye` are half the widths of the vault and glass, `turn` from +x towards -z.
 * @param {object} room Its `parts`, `y`, `height`, `ceiling`, `where` it is, whether it `isSky` or its ceiling `isOpenAbove`.
 * @param {number[][][]} [over=[]] What the storey above covers.
 * @returns {object | null} The words with `at`, `foot` and `eye` as rows of corners in `rings`, the height of its `ceiling`, `ring` and `top`, and `base`, the outline its roof falls to. A barrel has its local `frame` instead of rings and its `hole` has round ends.
 */
export function readHallLantern(told, room, over = []) {
  if (!told) return null;
  const { parts, where, y, height } = room,
    unknown = Object.keys(told).find(word => word !== 'at' && !(word in HALL_LANTERN));
  if (unknown) throw new TypeError(`${where}: a lantern has no word "${unknown}". It has at, ${Object.keys(HALL_LANTERN).join(', ')}.`);
  if (room.isSky || room.isOpenAbove) throw new TypeError(`${where}: there is no roof for a lantern to stand in`);
  const words = { ...HALL_LANTERN, ...told };
  for (const part of ['lining', 'beams', 'steel', 'roof']) words[part] = { ...HALL_LANTERN[part], ...told[part] };
  if (words.barrel && typeof words.barrel !== 'object') throw new TypeError(`${where}: give the dimensions of the barrel`);
  if (words.barrel && told.dome) throw new TypeError(`${where}: choose a barrel or a dome for the lantern`);
  words.dome = words.barrel || told.dome === null ? null : { ...HALL_LANTERN.dome, ...told.dome };
  const { course } = words.lining;
  if (course !== 0 && (!Number.isFinite(course) || course < 0.15))
    throw new RangeError(`${where}: lining.course is zero or at least 0.15 m`);
  const panes = words.dome?.panes;
  if (
    panes != null &&
    (!Array.isArray(panes) || !panes.length || panes.some(row => !Array.isArray(row) || !row.length || row.length !== panes[0].length))
  )
    throw new TypeError(`${where}: dome.panes needs equal rows of colours`);
  const corners = parts.flat(),
    [xs, zs] = [0, 1].map(axis => corners.map(point => point[axis])),
    box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
    at = words.at ?? [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2],
    { sides, foot, eye, rise, tiers, drum, dome } = words,
    ceiling = y + ceilingOf(room),
    roofFoot = y + height,
    barrel = words.barrel && readBarrel({ ...words, at, ceiling, roofFoot }, where),
    ring = ceiling + rise,
    ringAt = k => {
      const t = k / tiers,
        reach = foot + (eye - foot) * t,
        up = ceiling + rise * (t + BOW * t * (1 - t) * 2);
      return Array.from({ length: sides }, (_, i) => {
        const angle = words.turn + ((i + 0.5 + (k % 2) * 0.5) / sides) * Math.PI * 2;
        return [at[0] + Math.sin(angle) * reach, up, at[1] + Math.cos(angle) * reach];
      });
    },
    rings = barrel ? [] : Array.from({ length: tiers + 1 }, (_, k) => ringAt(k)),
    hole = barrel ? barrel.hole : rings[0].map(([x, , z]) => [x, z]),
    shareOf = pieces => pieces.reduce((sum, piece) => sum + polygonArea(cutBy(piece, hole).inside ?? []), 0),
    base = [[box[0], box[2]], [box[0], box[3]], [box[1], box[3]], [box[1], box[2]]]; // prettier-ignore
  if (!(eye < foot)) throw new RangeError(`${where}: the ring of its lantern (${eye} m) is no narrower than its foot (${foot} m)`);
  if (shareOf(parts) < polygonArea(hole) * 0.999)
    throw new RangeError(`${where}: its lantern, ${foot} m from the middle, does not stand all over it`);
  if (shareOf(over) > 0.001) throw new RangeError(`${where}: its lantern has the storey above over it`);
  if (barrel) {
    if (shareOf((room.rooflights ?? []).map(light => light.rim)) > 0.001) throw new RangeError(`${where}: a roof light crosses its barrel`);
    return barrel;
  }
  const { heightAt } = roofPlanes({ ...words, base, at, ring, roofFoot });
  // a row of the lining that bows up higher than the roof is there comes down under it, as a whole
  for (const row of rings.slice(1, -1)) {
    const most = Math.min(...row.map(([x, , z]) => heightAt([x, z]))) - OVER_LINING;
    for (const corner of row) corner[1] = Math.min(corner[1], most);
  }
  return { ...words, at, rings, hole, base, ceiling, roofFoot, ring, top: ring + drum + (dome?.high ?? 0) };
}

/**
 * What is left of a ceiling round it.
 *
 * @param {number[][][]} pieces Convex. @param {object | null} lantern
 * @returns {number[][][]}
 */
export const roundHallLantern = (pieces, lantern) => (lantern ? pieces.flatMap(piece => cutBy(piece, lantern.hole).outside) : pieces);

// A three-cornered face cut into small ones, so that light can run over it; its boards along its first side.
function facet(faces, [startPoint, endPoint, apex], lining) {
  const long = Math.max(...[[startPoint, endPoint], [endPoint, apex], [apex, startPoint]].map(([p, q]) => Math.hypot(...p.map((value, i) => value - q[i])))), // prettier-ignore
    [first, second] = [endPoint.map((v, i) => v - startPoint[i]), apex.map((v, i) => v - startPoint[i])],
    normal = [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]],
    size = Math.hypot(...normal) || 1,
    unit = normal.map(value => value / size),
    broad = Math.hypot(...first),
    lean = second.reduce((sum, value, i) => sum + (value * first[i]) / broad, 0),
    tall = Math.sqrt(Math.max(0, Math.hypot(...second) ** 2 - lean * lean)),
    cuts = Math.max(1, Math.ceil(long / FACET), lining.course ? Math.round(tall / lining.course) : 0),
    put = (corner, i, j) => faces.corner(corner, startPoint.map((v, k) => v + (first[k] * i + second[k] * j) / cuts), unit, [(broad * i + lean * j) / cuts, (tall * j) / cuts], [0, 1]); // prettier-ignore
  for (let j = 0; j < cuts; j++) {
    // One shared edge at each change of finish. The broad band runs along the foot of upright triangles only.
    if (!j && startPoint[1] < apex[1] && lining.border != null) faces.use(SURFACE[lining.surface], C(lining.border), lining.wear, 7);
    else if (!j || lining.course || (j === 1 && lining.border != null)) use(faces, lining, lining.course ? 7 + j : 7);
    for (let i = 0; i + j < cuts; i++) {
      const start = faces.claim(),
        isLast = i + j + 1 === cuts;
      [[i, j], [i + 1, j], [i, j + 1], isLast ? [i, j + 1] : [i + 1, j + 1]].forEach(([p, q], k) => put(start + k, p, q)); // prettier-ignore
    }
  }
  if (lining.rosette != null && tall > 0) {
    // The incircle keeps the relief clear of all three beams, even on the narrow inverted panels.
    const radius = (broad * tall) / (broad + Math.hypot(lean, tall) + Math.hypot(broad - lean, tall)),
      centre = startPoint.map((v, i) => v + first[i] / 2 + ((second[i] - (first[i] * lean) / broad) * radius) / tall),
      along = first.map(v => v / broad),
      up = second.map((v, i) => (v - along[i] * lean) / tall);
    rosette(faces, centre, along, up, unit, radius * 0.32, lining.rosette);
  }
}

// A low relief with eight leaves inside a raised rim. The rim returns into the lining.
function rosette(faces, centre, along, up, normal, radius, colour) {
  const petal = [0.8, 0.55, 0.27, 0.55],
    steps = petal.length * 8,
    point = (i, scale, out) => {
      const angle = (i * 2 * Math.PI) / steps;
      return centre.map((v, k) => v + radius * scale * (along[k] * Math.cos(angle) + up[k] * Math.sin(angle)) + normal[k] * out);
    },
    heart = point(0, 0, 0.048),
    metal = C(colour),
    // Sink the field between the petals and the lip. The petal tips catch light even seen from the floor.
    field = metal.map(channel => channel * 0.34),
    rim = Array.from({ length: steps }, (_, i) => [
      point(i, petal[i % petal.length], i % petal.length === 0 ? 0.055 : 0.018),
      point(i, 0.87, 0.032),
      point(i, 1, 0),
    ]);
  faces.use(SURFACE.metal, metal, 0.1, 7);
  for (let i = 0; i < steps; i++) {
    const a = rim[i],
      b = rim[(i + 1) % steps];
    faces.face([heart, a[0], b[0], b[0]]);
    faces.face([a[1], a[2], b[1], b[2]]);
  }
  faces.use(SURFACE.metal, field, 0.1, 7);
  for (let i = 0; i < steps; i++) {
    const a = rim[i],
      b = rim[(i + 1) % steps];
    faces.face([a[0], a[1], b[0], b[1]]);
  }
}

// The profile of the dome from its spring to its top, `[radius, height]`; `point` draws it up into a point.
function domeLine({ high, point }, radius, steps) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * (Math.PI / 2),
      up = Math.sin(angle);
    return [
      Math.cos(angle) * radius * (1 - point * 0.35 * up * Math.cos(angle)),
      high * (up * (1 - point) + point * (up * 0.55 + 0.45 * (i / steps))),
    ];
  });
}

// A ring of flat bands with sharp edges between them.
const banded = (faces, up, profile, sides) => profile.slice(1).forEach((to, i) => faces.turned([0, up, 0], [profile[i], to], { sides }));

const roundAt = (faces, [x, z]) => faces.place({ x, y: 0, z, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);

/**
 * Its inside: the lining with its beams, the ring, and the glass as one sees it from below.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Those of the room.
 * @param {object} lantern Of {@link readHallLantern}. The `steel` finish covers the ring and ribs. The `star` gives the corner stride of the braces, zero to omit them.
 * @returns {{ x: number, y: number, z: number, w: number, h: number, nx: number, ny: number, nz: number, weight: number }} The window it is for the room's baked light.
 */
export function buildHallLanternInside(faces, lantern) {
  if (lantern.barrel) return buildBarrel(faces, lantern, true);
  const { rings, lining, beams, steel, sides, at, eye, ring, drum, dome, star } = lantern;
  roundAt(faces, [0, 0]);
  const edges = [];
  rings.slice(1).forEach((upper, k) => {
    const lower = rings[k],
      isOdd = k % 2;
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides,
        [a, b] = [lower[i], lower[next]],
        apex = upper[isOdd ? next : i],
        after = upper[isOdd ? (i + 2) % sides : next];
      facet(faces, [b, a, apex], lining);
      facet(faces, [apex, after, b], lining);
      edges.push([a, b], [a, apex], [apex, b]);
    }
  });
  use(faces, beams);
  for (const [from, to] of edges) faces.bar(from.map((v, i) => (i === 1 ? v - beams.broad * 0.2 : v)), to.map((v, i) => (i === 1 ? v - beams.broad * 0.2 : v)), beams.broad / 2); // prettier-ignore
  // the ring: a band of steel round the opening, and what is left between it and the last row of facets
  const across = eye * Math.cos(Math.PI / sides) * 0.97,
    round = Math.max(24, sides * 4),
    spring = ring + drum,
    [cx, cz] = at;
  roundAt(faces, at);
  use(faces, steel);
  banded(faces, ring - 0.12, [[across, drum + 0.12], [across, 0], [eye * 1.02, 0.14]], round); // prettier-ignore
  for (const up of [0.05, drum - 0.05]) banded(faces, ring + up, [[across, 0.08], [across - 0.14, 0.06], [across - 0.14, -0.06], [across, -0.08]], round); // prettier-ignore
  if (star) {
    const corners = Array.from({ length: sides }, (_, i) => {
      const angle = lantern.turn + (i / sides) * Math.PI * 2;
      return [Math.sin(angle) * across, ring + drum * 0.5, Math.cos(angle) * across];
    });
    for (let i = 0; i < sides; i++) faces.bar(corners[i], corners[(i + star) % sides], 0.07);
  }
  const glass = dome?.glass ?? HALL_LANTERN.dome.glass;
  faces.use(SURFACE.signal, C(glass), SKY_GLASS, 3);
  if (dome) {
    if (dome.panes) stainedGlass(faces, dome, across, spring);
    else faces.turned([0, spring, 0], domeLine(dome, across, 9).toReversed(), { sides: Math.max(24, dome.ribs) });
    use(faces, steel);
    ribsOver(faces, dome, { radius: across - 0.05, spring, broad: dome.broad * 0.7 });
  } else faces.turned([0, spring, 0], [[0, 0], [across, 0]], { sides: round }); // prettier-ignore
  return { x: cx, y: ring, z: cz, w: across * 1.8, h: across * 1.8, nx: 0, ny: -1, nz: 0, weight: 0.8 };
}

// Each course follows the hoops. The pattern in a bay repeats from one rib to the next.
function stainedGlass(faces, dome, radius, spring) {
  const { rings, ribs, panes } = dome,
    profile = domeLine(dome, radius, rings + 1);
  for (let i = 0; i <= rings; i++) {
    const colours = panes[i % panes.length].map(colour => C(colour)),
      sectors = ribs * colours.length,
      sides = sectors * Math.ceil(48 / sectors),
      strip = [profile[i + 1], profile[i]];
    for (let sector = 0; sector < sectors; sector++) {
      faces.use(SURFACE.signal, colours[sector % colours.length], SKY_GLASS, 3);
      faces.turned([0, spring, 0], strip, { sides, arc: [sector / sectors, (sector + 1) / sectors] });
    }
  }
}

// Its ribs and rings.
function ribsOver(faces, dome, { radius, spring, broad, braced = false }) {
  const { ribs, rings } = dome,
    line = domeLine(dome, radius, rings + 1),
    point = (k, [reach, up]) => [Math.sin((k / ribs) * Math.PI * 2) * reach, spring + up, Math.cos((k / ribs) * Math.PI * 2) * reach];
  for (let i = 0; i <= rings; i++)
    for (let k = 0; k < ribs; k++) {
      // A zigzag between adjacent hoops makes triangles. Stop below the crown where the ribs meet.
      if (braced && i < rings) {
        const next = i % 2 ? k - 1 : k + 1;
        faces.bar(point(k, line[i]), point(next, line[i + 1]), broad * 0.27);
      }
      if (i < rings || k % 3 === 0) faces.bar(point(k, line[i]), point(k, line[i + 1]), broad / 2);
      if (i) faces.bar(point(k, line[i]), point(k + 1, line[i]), broad * 0.4);
    }
}

/**
 * Its outside: the roof that falls to every side of the hall in lapped bands, the drum and the dome in its lattice.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {object} lantern Of {@link readHallLantern}. The roof starts at height `roofFoot`. The drum uses `steel`. The outer ribs, hoops, braces and cap use `dome.colour`.
 */
export function buildHallLanternOutside(faces, lantern) {
  if (lantern.barrel) {
    buildBarrel(faces, lantern, false);
    return;
  }
  const { base, roof, at, ring, drum, dome, roofFoot, steel } = lantern,
    { gutter, bands } = roof,
    spring = ring + drum,
    { reach, round, onDrum, depths, highest, slope } = roofPlanes(lantern),
    isUnder = outline => outline.every(([x, z]) => Math.hypot(x - at[0], z - at[1]) < reach * 0.94);
  let outline = insetPolygon(base, gutter),
    up = roofFoot + 0.12;
  roundAt(faces, [0, 0]);
  use(faces, roof, 12);
  const edge = (from, to, low, high, deep = 0) =>
    from.forEach((a, i) => {
      const next = (i + 1) % from.length,
        [b, c, d] = [from[next], to[i], to[next]],
        { frame, length } = wallFrame(a, b, 0),
        along = ([x, z]) => (x - a[0]) * frame.ax + (z - a[1]) * frame.az,
        rises = Math.hypot(high - low, deep);
      faces.place(frame, OPEN_SKY);
      const out = ([x, z]) => (x - a[0]) * frame.nx + (z - a[1]) * frame.nz;
      faces.face(
        [[0, low, 0], [length, low, 0], [along(c), high, out(c)], [along(d), high, out(d)]],
        [[0, low], [length, low], [along(c), low + rises], [along(d), low + rises]],
      ); // prettier-ignore
    });
  edge(outline, outline, roofFoot - SLAB * 0.2, up);
  const deep = Math.max(...depths) / Math.max(1, bands);
  for (let i = 0; i < 60 && !isUnder(outline); i++) {
    const next = insetPolygon(outline, deep);
    if (!next) break;
    const over = Math.min(highest, up + deep * slope),
      under = Math.max(up, over - LAP);
    edge(outline, next, up, under, deep);
    if (over > under) edge(next, next, under, over);
    up = over;
    outline = next;
  }
  roundAt(faces, at);
  use(faces, steel);
  // its foot follows the roof it stands in: any deeper it would come through the lining, which the flat sides bring nearer than the corners
  const footAt = k => Math.min(highest, roofFoot + depths[k % round] * slope) - 0.1;
  for (let k = 0; k < round; k++) {
    const [[ax, az], [bx, bz]] = [onDrum(k), onDrum(k + 1)],
      [u0, u1] = [k, k + 1].map(i => (i / round) * Math.PI * 2 * reach);
    faces.face(
      [[ax, footAt(k), az], [bx, footAt(k + 1), bz], [ax, spring - 0.1, az], [bx, spring - 0.1, bz]],
      [[u0, footAt(k)], [u1, footAt(k + 1)], [u0, spring - 0.1], [u1, spring - 0.1]],
    ); // prettier-ignore
  }
  banded(faces, 0, [[reach, spring - 0.1], [reach + 0.12, spring - 0.08], [reach + 0.12, spring + 0.06], [reach - 0.3, spring + 0.08]], round); // prettier-ignore
  const glass = dome?.glass ?? HALL_LANTERN.dome.glass;
  faces.use(SURFACE.lamp, C(glass), 1 - (dome?.glow ?? HALL_LANTERN.dome.glow), 3);
  if (!dome) {
    faces.turned([0, spring, 0], [[reach, 0], [0, 0.25]], { sides: round }); // prettier-ignore
    return;
  }
  faces.turned([0, spring, 0], domeLine(dome, reach - dome.gap, 10), { sides: Math.max(24, dome.ribs) });
  use(faces, { surface: 'metal', colour: dome.colour, wear: 0.15 });
  ribsOver(faces, dome, { radius: reach, spring, broad: dome.broad, braced: dome.braced });
  faces.drum([0, spring + dome.high - 0.05, 0], 0.16, [reach * 0.1, reach * 0.07], 12);
}
