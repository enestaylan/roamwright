/**
 * The hall one waits in for a ferry of today: a long low house on a landing of its own that floats before the quay or stands there on piles, glazed between slim
 * posts, under a roof that reaches far over, with its name along the edge, the gates one goes aboard by and the bridges that lead to it. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(), glass = new CityFaces({ panes: true }),
 *   quay = { x: 0, y: 0, z: 10, ax: 1, az: 0, nx: 0, nz: 1 }; // y the water's level, the quay behind it, open water before it
 * buildFerryHall(faces, glass, { ...quay, up: 1.5 }, { ...FERRY_HALLS.hall, name: 'OLD QUAY' }); // hipped tiles and wood
 * buildFerryHall(faces, glass, { ...quay, x: 60, up: 1.5 }, { ...FERRY_HALLS.pavilion, name: 'NORTH PIER', length: 24 }); // a flat roof and glass
 * buildFerryHall(faces, glass, { ...quay, x: 110, up: 1.5 }, FERRY_HALLS.stop); // a roof on posts on a small float
 * ```
 *
 * @level whole
 * @need a ferry terminal, a landing hall or a pier with a waiting room
 * @module
 */

import { SIDE, ROOM, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { addPane } from './city-window.js';
import { layWriting, textWidth } from './sign-letters.js';

/**
 * How such a landing is made; metres.
 * @typedef {object} FerryHallForm
 * @property {number} length Along the quay. @property {number} width Out over the water.
 * @property {'float' | 'piles'} [stands='float'] Whether it floats, held by piles, or stands on them.
 * @property {number} [deck=1.05] How high its floor is over the water.
 * @property {number[] | null} [hall] The waiting room: its length and its depth; null for none, a roof on posts alone.
 * @property {number} [high=3.4] How high its walls are.
 * @property {'hip' | 'flat'} [roof='hip'] Its roof, @property {number} [over=1.8] how far that reaches past the walls, @property {number} [rise=1.9] and how much a
 *   hipped one rises.
 * @property {number} [bay=2.4] From one post to the next.
 * @property {number} [bridges=1] How many bridges lead to it from the quay.
 * @property {number} [gates=2] How many gates there are in the rail on the water's side.
 * @property {string} [name] Along the edge of the roof on both sides, in Latin capitals.
 * @property {{ wall?: number, post?: number, roof?: number, edge?: number, letters?: number, float?: number }} [colours] sRGB.
 */

/** Landings that many harbours have, by name. @type {Object<string, FerryHallForm>} */
export const FERRY_HALLS = Object.freeze({
  hall: Object.freeze({
    length: 42,
    width: 13,
    hall: [27, 7],
    high: 3.5,
    roof: 'hip',
    over: 1.9,
    rise: 2.1,
    bay: 2.25,
    bridges: 2,
    gates: 3,
  }),
  pavilion: Object.freeze({
    ...{
      length: 30,
      width: 11,
      stands: 'piles',
      deck: 1.4,
      hall: [20, 6.5],
      high: 3.8,
      roof: 'flat',
      over: 2.6,
      bay: 3.3,
      bridges: 1,
      gates: 2,
    },
    colours: Object.freeze({ wall: 0x4a5054, post: 0xd8dad8, roof: 0x5a6064, edge: 0xe8e8e4, letters: 0x1d3f63 }),
  }),
  stop: Object.freeze({ length: 16, width: 6, hall: null, high: 2.7, roof: 'flat', over: 0.5, bay: 4, bridges: 1, gates: 1 }),
});

const COLOURS = { wall: 0x7a5636, post: 0xe9e4d6, roof: 0x9a5136, edge: 0xe9e4d6, letters: 0x20344e, float: 0x33393b },
  STEEL = C(0x8d9396),
  DARK = C(0x1b1d1f),
  DECK = C(0x7d6a52),
  PILE = C(0x8f8b82),
  LIGHT = [1, 0.86, 0.62],
  SEAT = C(0x8a6a48),
  BUOY = C(0xd0522a),
  RAIL = 1.05,
  UNDER = 5; // metres the piles go down under the water

/**
 * Builds one.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What its faces are added to. @param {import('../builder/city-surface.js').CityFaces} glass And its panes.
 * @param {{ x: number, y?: number, z: number, ax: number, az: number, nx: number, nz: number, up?: number }} at Where the middle of its side towards the quay is: `y` the
 *   water's level, `ax, az` along the quay to the right of who looks out over the water, `nx, nz` out over it, and `up` how high the quay stands over the water.
 * @param {FerryHallForm} [form] How it is made.
 * @param {{ gap?: number }} [o] How far it lies from the quay, metres (2.4).
 * @returns {{ deck: number, footprint: number[][], decks: object[] }} How high its floor is over the water, its outline on the map, `[x, z]`, and its floors and bridges
 *   as `createSpaces` takes them, for who walks on it.
 */
export function buildFerryHall(faces, glass, at, form = FERRY_HALLS.hall, { gap = 2.4 } = {}) {
  const { length, width, stands = 'float', deck = 1.05, hall = null, high = 3.4, roof = 'hip', over = 1.8, rise = 1.9, bay = 2.4 } = form,
    { bridges = 1, gates = 2, name = '' } = form,
    colours = Object.fromEntries(Object.entries({ ...COLOURS, ...form.colours }).map(([key, value]) => [key, C(value)])),
    { y = 0, up = 1.5 } = at,
    half = length / 2,
    frame = { ...at, y },
    use = (surface, colour, wear) => faces.use(surface, colour, wear);
  faces.place(frame);
  glass.place(frame, { gap: 60, rise: 0 });

  // ── what it stands on ──
  if (stands === 'float') {
    use(SURFACE.metal, colours.float, 0.75);
    faces.slab([-half, half], [-0.8, deck - 0.12], [0, width], SIDE.all - SIDE.bottom - SIDE.top);
    use(SURFACE.metal, STEEL, 0.6);
    for (const u of [-half + 1, half - 1]) faces.drum([u, -UNDER, -0.45], UNDER + up + 3.4, [0.27, 0.27], { sides: 12 });
  } else {
    use(SURFACE.concrete, PILE, 0.7);
    for (let u = -half + 1; u <= half - 0.9; u += (length - 2) / Math.max(1, Math.round((length - 2) / 5)))
      for (const out of [0.8, width / 2, width - 0.8])
        faces.drum([u, -UNDER, out], UNDER + deck - 0.12, [0.26, 0.26], { sides: 10, capped: false });
  }
  use(SURFACE.wood, DECK, 0.65);
  faces.slab([-half, half], [deck - 0.14, deck], [0, width], SIDE.all);
  // tyres and boards along the side the ferry comes to
  use(SURFACE.paint, DARK, 0.7);
  for (let u = -half + 0.9; u < half - 0.4; u += 1.9)
    faces.slab([u - 0.17, u + 0.17], [0.05, deck + 0.05], [width, width + 0.17], SIDE.all);

  // ── the house ──
  const [long, deep] = hall ?? [length - 1.6, Math.min(3.4, width - 1.6)],
    back = 0.9 + (hall ? over * 0.45 : 0),
    front = back + deep,
    top = deck + high,
    bays = Math.max(1, Math.round(long / bay)),
    wide = long / bays;
  if (hall) {
    use(SURFACE.wood, colours.wall, 0.4);
    // a low wall, and glass from there to the frieze; a door in every third bay
    const isDoor = i => i % 3 === 1;
    // both long sides are built as the one over the water is, the other in a frame turned about the house's middle
    for (const place of [turned(frame, back + front), frame]) {
      faces.place(place);
      glass.place(place, { gap: 60, rise: 0 });
      for (let i = 0; i < bays; i++) {
        const u = -long / 2 + i * wide,
          foot = isDoor(i) ? 0.02 : 0.85;
        if (!isDoor(i)) {
          use(SURFACE.wood, colours.wall, 0.4);
          faces.slab([u, u + wide], [deck, deck + 0.85], [front - 0.16, front], SIDE.front);
          use(SURFACE.wood, colours.post, 0.3);
          faces.slab([u + 0.05, u + wide - 0.05], [deck + 0.82, deck + 0.9], [front - 0.1, front + 0.05], SIDE.noBack);
        }
        addPane(glass, [u + 0.08, u + wide - 0.08], [deck + foot, top - 0.62], front - 0.07, {
          ...{
            kind: ROOM.hall,
            u: -Math.min(12, long / 2),
            v: deck,
            width: Math.min(24, long),
            height: high - 0.4,
            seed: 40,
            colour: [0.55, 0.4, 0.26],
          },
        });
        use(SURFACE.wood, colours.post, 0.3);
        faces.slab([u + 0.05, u + wide - 0.05], [top - 0.68, top - 0.6], [front - 0.09, front - 0.01], SIDE.noBack);
        if (isDoor(i))
          faces.slab([u + wide / 2 - 0.03, u + wide / 2 + 0.03], [deck, top - 0.66], [front - 0.09, front - 0.01], SIDE.noBack);
      }
      use(SURFACE.wood, colours.post, 0.3);
      for (let i = 0; i <= bays; i++)
        faces.slab(
          [-long / 2 + i * wide - 0.08, -long / 2 + i * wide + 0.08],
          [deck, top - 0.6],
          [front - 0.12, front + 0.04],
          SIDE.noBack,
        );
      use(SURFACE.wood, colours.wall, 0.35);
      faces.slab([-long / 2, long / 2], [top - 0.6, top], [front - 0.16, front], SIDE.front);
    }
    use(SURFACE.wood, colours.wall, 0.4);
    faces.slab([-long / 2, long / 2], [deck, top], [back + 0.02, front - 0.02], SIDE.left + SIDE.right);
    // a hatch at either end where tickets are sold, a lamp over it
    for (const side of [-1, 1]) {
      const edge = (side * long) / 2;
      use(SURFACE.metal, DARK, 0.4);
      faces.slab([Math.min(edge, edge + side * 0.05), Math.max(edge, edge + side * 0.05)], [deck + 1.05, deck + 2.1], [(back + front) / 2 - 0.7, (back + front) / 2 + 0.7], SIDE.all); // prettier-ignore
      use(SURFACE.lamp, LIGHT, 0.3);
      faces.slab([Math.min(edge, edge + side * 0.12), Math.max(edge, edge + side * 0.12)], [deck + 2.3, deck + 2.5], [(back + front) / 2 - 0.7, (back + front) / 2 + 0.7], SIDE.all); // prettier-ignore
    }
  } else {
    use(SURFACE.metal, colours.post, 0.4);
    for (let i = 0; i <= bays; i++)
      faces.drum([-long / 2 + i * wide, deck, back + deep * 0.3], high, [0.07, 0.07], { sides: 8, capped: false });
  }

  // ── the roof ──
  const eaves = [-long / 2 - over, long / 2 + over, back - Math.min(over, back - 0.1), front + over];
  if (roof === 'hip') layHip(faces, eaves, [top, rise], colours);
  else {
    use(SURFACE.metal, colours.roof, 0.4);
    faces.slab([eaves[0], eaves[1]], [top, top + 0.16], [eaves[2], eaves[3]], SIDE.top + SIDE.bottom);
    use(SURFACE.metal, colours.edge, 0.3);
    faces.slab([eaves[0], eaves[1]], [top - 0.06, top + 0.34], [eaves[2], eaves[3]], SIDE.front + SIDE.back + SIDE.left + SIDE.right);
  }
  // slim posts bear its edge over the water's side, with a lamp under it between each two
  const posts = Math.max(1, Math.round((eaves[1] - eaves[0]) / (bay * 2)));
  for (let i = 0; i <= posts; i++) {
    const u = eaves[0] + 0.25 + ((eaves[1] - eaves[0] - 0.5) * i) / posts;
    use(SURFACE.metal, colours.post, 0.35);
    if (hall) faces.drum([u, deck, eaves[3] - 0.25], high, [0.065, 0.055], { sides: 8, capped: false });
    if (i === posts) continue;
    use(SURFACE.lamp, LIGHT, 0.15);
    const middle = u + (eaves[1] - eaves[0]) / posts / 2;
    faces.slab([middle - 0.35, middle + 0.35], [top - 0.1, top - 0.05], [eaves[3] - over * 0.6, eaves[3] - over * 0.6 + 0.12], SIDE.all);
  }
  if (name) {
    const letter = roof === 'hip' ? 0.62 : 0.5,
      wideName = textWidth(name) * letter,
      foot = roof === 'hip' ? top + 0.3 : top - 0.1;
    for (const place of [frame, turned(frame, eaves[2] + eaves[3])]) {
      faces.place(place);
      use(SURFACE.paint, colours.edge, 0.25);
      faces.slab([-wideName / 2 - 0.5, wideName / 2 + 0.5], [foot, foot + letter * 1.75], [eaves[3] - 0.02, eaves[3] + 0.06], SIDE.all);
      use(SURFACE.paint, colours.letters, 0.2);
      layWriting(faces, name, { u: -wideName / 2, v: foot + letter * 0.35, high: letter, out: eaves[3] + 0.075, pen: 0.15 });
    }
    faces.place(frame);
  }

  // ── benches, rails and gates ──
  use(SURFACE.wood, SEAT, 0.5);
  for (let u = -long / 2 + 2; u < long / 2 - 1.6; u += 4.4) {
    const out = hall ? front + 0.35 : back + deep * 0.3 + 0.1;
    for (const k of [0, 1, 2]) faces.slab([u, u + 1.7], [deck + 0.42, deck + 0.46], [out + k * 0.14, out + k * 0.14 + 0.11], SIDE.all);
    use(SURFACE.metal, STEEL, 0.4);
    for (const leg of [0.2, 1.5]) faces.slab([u + leg - 0.025, u + leg + 0.025], [deck, deck + 0.42], [out + 0.04, out + 0.34], SIDE.all);
    use(SURFACE.wood, SEAT, 0.5);
  }
  use(SURFACE.metal, STEEL, 0.4);
  const open = Array.from({ length: gates }, (_, i) => -half + ((i + 0.5) * length) / gates),
    isGate = u => open.some(gate => Math.abs(gate - u) < 1.1);
  line(faces, deck, [-half + 0.06, width - 0.08], [half - 0.06, width - 0.08], isGate);
  line(faces, deck, [-half + 0.06, 0.06], [-half + 0.06, width - 0.08]);
  line(faces, deck, [half - 0.06, 0.06], [half - 0.06, width - 0.08]);
  const paths = Array.from({ length: bridges }, (_, i) => -half + ((i + 0.5) * length) / bridges);
  line(faces, deck, [-half + 0.06, 0.06], [half - 0.06, 0.06], u => paths.some(path => Math.abs(path - u) < 1.3));
  for (const gate of open) {
    use(SURFACE.metal, STEEL, 0.4);
    for (const side of [-1, 1]) faces.drum([gate + side * 1.15, deck, width - 0.08], 1.3, [0.07, 0.07], { sides: 8 });
    use(SURFACE.paint, BUOY, 0.35);
    buoy(faces, [gate + 1.75, deck + 0.68, width - 0.17]);
  }
  // the bridges from the quay
  for (const path of paths) {
    use(SURFACE.metal, STEEL, 0.55);
    slope(faces, [path - 1.15, path + 1.15], [up, -gap - 0.7], [deck + 0.02, 0.5]);
    for (const side of [-1.15, 1.15])
      for (const v of [0.55, RAIL]) faces.bar([path + side, up + v, -gap - 0.7], [path + side, deck + v, 0.5], 0.022);
    for (const side of [-1.15, 1.15])
      for (let i = 0; i <= 3; i++) {
        const out = -gap - 0.7 + ((gap + 1.2) * i) / 3,
          foot = up + ((deck - up) * i) / 3;
        faces.bar([path + side, foot, out], [path + side, foot + RAIL, out], 0.022);
      }
  }

  const { x, z, ax, az, nx, nz } = at,
    onMap = (u, out) => [x + ax * u + nx * out, z + az * u + nz * out],
    floor = (u0, u1, o0, o1, height, k = 0) => {
      const [cx, cz] = onMap((u0 + u1) / 2, (o0 + o1) / 2);
      // a deck's own z runs out over the water
      return { x: cx, z: cz, hx: (u1 - u0) / 2, hz: (o1 - o0) / 2, y: y + height, k, c: nz, s: nx };
    };
  return {
    deck,
    footprint: [onMap(-half, 0), onMap(half, 0), onMap(half, width), onMap(-half, width)],
    decks: [
      floor(-half, half, 0, width, deck),
      ...paths.map(path => floor(path - 1.15, path + 1.15, -gap - 0.7, 0.5, (up + deck) / 2, (deck - up) / (gap + 1.2))),
    ],
  };
}

// The frame that looks back at the quay, its front where this one's `across` lies.
function turned({ x, y, z, ax, az, nx, nz }, across) {
  return { x: x + nx * across, y, z: z + nz * across, ax: -ax, az: -az, nx: -nx, nz: -nz };
}

// A hipped roof over a rectangle: its slopes, the boards of its edge and what is seen of it from below.
function layHip(faces, [u0, u1, back, front], [foot, rise], { roof, edge, wall }) {
  const middle = (back + front) / 2,
    run = (front - back) / 2,
    ridge = [u0 + run, u1 - run],
    slant = Math.hypot(run, rise);
  faces.use(SURFACE.pantiles, roof, 0.45);
  const slopes = [
    [[u0, foot, front], [u1, foot, front], [ridge[0], foot + rise, middle], [ridge[1], foot + rise, middle], u1 - u0],
    [[u1, foot, back], [u0, foot, back], [ridge[1], foot + rise, middle], [ridge[0], foot + rise, middle], u1 - u0],
    [[u0, foot, back], [u0, foot, front], [ridge[0], foot + rise, middle], [ridge[0], foot + rise, middle], run * 2],
    [[u1, foot, front], [u1, foot, back], [ridge[1], foot + rise, middle], [ridge[1], foot + rise, middle], run * 2],
  ];
  for (const [a, b, c, d, wide] of slopes)
    faces.face(
      [a, b, c, d],
      [
        [0, 0],
        [wide, 0],
        [run, slant],
        [Math.max(run, wide - run), slant],
      ],
    );
  // the ridges' round tiles
  for (const [from, to] of [
    [
      [ridge[0], foot + rise + 0.03, middle],
      [ridge[1], foot + rise + 0.03, middle],
    ],
    ...[
      [u0, back, ridge[0]],
      [u0, front, ridge[0]],
      [u1, back, ridge[1]],
      [u1, front, ridge[1]],
    ].map(([u, out, end]) => [
      [u, foot + 0.05, out],
      [end, foot + rise + 0.03, middle],
    ]),
  ])
    faces.bar(from, to, 0.085);
  faces.use(SURFACE.wood, edge, 0.35);
  faces.slab([u0, u1], [foot - 0.2, foot + 0.03], [back, front], SIDE.front + SIDE.back + SIDE.left + SIDE.right);
  faces.use(SURFACE.wood, wall, 0.4);
  faces.slab([u0, u1], [foot - 0.12, foot], [back, front], SIDE.bottom);
}

// A rail along the deck, with openings where `isOpen` says.
function line(faces, deck, [u0, back], [u1, front], isOpen = () => false) {
  const long = Math.hypot(u1 - u0, front - back),
    count = Math.max(1, Math.round(long / 1.1)),
    at = i => [u0 + ((u1 - u0) * i) / count, back + ((front - back) * i) / count];
  for (let i = 0; i < count; i++) {
    const [[a, p], [b, q]] = [at(i), at(i + 1)];
    if (isOpen((a + b) / 2)) continue;
    for (const v of [0.35, 0.7, RAIL]) faces.bar([a, deck + v, p], [b, deck + v, q], v === RAIL ? 0.026 : 0.014);
    faces.bar([a, deck, p], [a, deck + RAIL, p], 0.022);
    faces.bar([b, deck, q], [b, deck + RAIL, q], 0.022);
  }
}

function slope(faces, [u0, u1], [v0, back], [v1, front]) {
  faces.face([
    [u0, v1, front],
    [u1, v1, front],
    [u0, v0, back],
    [u1, v0, back],
  ]);
  faces.face([
    [u1, v1 - 0.16, front],
    [u0, v1 - 0.16, front],
    [u1, v0 - 0.16, back],
    [u0, v0 - 0.16, back],
  ]);
  for (const [u, way] of [
    [u0, -1],
    [u1, 1],
  ]) {
    const [first, last] = way < 0 ? [[v0, back], [v1, front]] : [[v1, front], [v0, back]]; // prettier-ignore
    faces.face([
      [u, first[0] - 0.16, first[1]],
      [u, last[0] - 0.16, last[1]],
      [u, ...first],
      [u, ...last],
    ]);
  }
}

// A lifebuoy flat on a rail.
function buoy(faces, [u, v, out]) {
  const sides = 14;
  for (let i = 0; i < sides; i++) {
    const [a, b] = [i, i + 1].map(k => (k / sides) * 2 * Math.PI),
      at = angle => [u + Math.cos(angle) * 0.29, v + Math.sin(angle) * 0.29, out];
    faces.bar(at(a), at(b), 0.055);
  }
}
