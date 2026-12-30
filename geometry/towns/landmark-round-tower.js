/**
 * An old round tower in a town of today: a tapering shaft with bands, small openings and a door at the head of a stair that climbs round it, a gallery on corbels with its
 * rail, a drum of windows behind which rooms are lit, and a roof of sheet metal with its seams and finial. The sister of `greatTower` (which is built with the house kit),
 * made of a town's faces, so that it has panes with rooms, dirt, wet and lamps as the houses about it. Every part is told by numbers and can be left out. Worker-safe.
 *
 * ```js
 * const { walls, glass } = buildRoundTower({ x: 0, y: 0, z: 0 }); // a town's old watchtower
 * // a water tower of brick, its tank thrown out over the shaft, no stair
 * buildRoundTower({ x: 60, y: 0, z: 0 }, { ...ROUND_TOWERS.water, shaft: { radius: 4.2, high: 24, stuff: ['brick', 0x8a4b37, 0.6] } });
 * // a lighthouse: slender, white, with a lamp room of glass
 * buildRoundTower({ x: 120, y: 0, z: 0 }, ROUND_TOWERS.light);
 * ```
 *
 * @level whole
 * @need an old round tower among the houses of a town of today, with lit windows, a gallery and a stair to its door
 * @module
 */
import { CityFaces, ROOM, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { addPane } from './city-window.js';

const TAU = Math.PI * 2,
  SIDES = 64,
  IRON = ['metal', 0x2b2f31, 0.4],
  LAMP = ['lamp', 0xffb765, 0.1],
  GOLD = 0xc9a24a,
  RUNS = 5.5, // metres that the rain's dirt runs down from a sill
  SUNK = 6; // metres its foot goes into the ground

/**
 * What something is made of: a name of `SURFACE`, its sRGB colour, and how worn it is, 0 to 1.
 * @typedef {[string, number, number]} Stuff
 */

/**
 * A ring of openings, each with a pane under a round head.
 * @typedef {object} TowerOpenings
 * @property {'shaft' | 'drum'} [on='shaft'] Which wall they are in. @property {number} up Their sills over the foot of that wall, metres. @property {number} count How many go round it.
 * @property {number} [turned=0] By what share of the way from one to the next they are turned. @property {number[]} size `[wide, high]`, metres. @property {string} [room='hall'] A name of `ROOM`.
 * @property {Stuff} [trim] What stands about them. @property {number} [rim=0.19] How broad that is. @property {number[]} [bars=[]] Shares of the height at which a bar crosses the pane; an upright too.
 */

/**
 * How a tower is made; metres, and angles in radians: 0 looks east (+x), a quarter turn south (+z).
 * @typedef {object} RoundTowerForm
 * @property {{ radius: number, topRadius?: number, high: number, stuff: Stuff, plinth?: number, bands?: { up: number, high: number, stuff: Stuff }[] }} shaft `plinth`: how far its foot stands out.
 * @property {{ out: number, stuff: Stuff, corbels?: number, rail?: number } | null} [gallery] How far it is thrown out, how many corbels carry it, how high its rail is.
 * @property {{ setBack: number, high: number, stuff: Stuff, courses?: number[], eave?: number } | null} [drum] The wall over the gallery: how far it stands back from the shaft's face (thrown out where
 *   that is below nought), where bands run round it, and how far its eave stands out.
 * @property {{ rise: number, stuff: Stuff, seams?: number, finial?: number, gold?: number, dome?: number } | null} [roof] `rise` to its point; `dome` from 0, a cone, to 1, half a ball; `finial` metres of the
 *   point over it in the colour `gold`.
 * @property {TowerOpenings[]} [openings]
 * @property {{ turn: number, up: number, size: number[], stuff: Stuff, trim: Stuff } | null} [door] `up`: its sill over the foot.
 * @property {{ from: number, steps: number, wide: number, stuff: Stuff, foot?: number } | null} [stair] Climbs round the shaft from the angle `from`, `foot` metres over the tower's, to the door.
 */

const STONE = ['stone', 0xd8d0c0, 0.6],
  RED = ['brick', 0x9a5f48, 0.6];

/** Three to begin from: a town's watchtower, a water tower, a lighthouse. @type {Readonly<Object<string, RoundTowerForm>>} */
export const ROUND_TOWERS = Object.freeze({
  watch: {
    shaft: {
      radius: 8,
      topRadius: 7.7,
      high: 38,
      stuff: ['rubble', 0x9a8f82, 0.8],
      plinth: 0.3,
      bands: [{ up: 14, high: 0.6, stuff: RED }],
    },
    gallery: { out: 0.9, stuff: STONE, corbels: 52, rail: 1.15 },
    drum: { setBack: 1.2, high: 10, stuff: ['render', 0xd8d0c0, 0.6], courses: [6.5], eave: 0.7 },
    roof: { rise: 11, stuff: ['metal', 0x6e7478, 0.8], seams: 40, finial: 6, gold: 0xc9a24a },
    openings: [
      { up: 9, count: 7, size: [0.6, 1.4], room: 'stair', trim: RED },
      { up: 24, count: 8, turned: 0.5, size: [0.6, 1.4], room: 'stair', trim: RED },
      { on: 'drum', up: 1.1, count: 14, size: [1.5, 4.6], trim: RED, bars: [0.33, 0.66] },
      { on: 'drum', up: 7.4, count: 14, turned: 0.5, size: [0.9, 1.6], trim: RED },
    ],
    door: { turn: Math.PI / 2, up: 2.7, size: [1.5, 2.6], stuff: ['wood', 0x4a3020, 0.5], trim: STONE },
    stair: { from: Math.PI * 1.05, steps: 16, wide: 1.8, stuff: ['stone', 0xb5a48f, 0.6] },
  },
  water: {
    shaft: { radius: 4.6, topRadius: 4.2, high: 26, stuff: RED, bands: [{ up: 8, high: 0.4, stuff: STONE }, { up: 17, high: 0.4, stuff: STONE }] }, // prettier-ignore
    gallery: { out: 1.9, stuff: STONE, corbels: 28 },
    drum: { setBack: -1.8, high: 7, stuff: RED, courses: [0.6, 6.2], eave: 0.4 },
    roof: { rise: 3.2, stuff: ['slate', 0x5a5c5e, 0.5], dome: 0.4, finial: 1.6 },
    openings: [
      { up: 4, count: 6, size: [0.8, 2.4], room: 'stair', trim: STONE },
      { up: 12.5, count: 6, turned: 0.5, size: [0.8, 2.4], room: 'stair', trim: STONE },
      { on: 'drum', up: 3, count: 12, size: [0.7, 1.4], room: 'store', trim: STONE },
    ],
    door: { turn: 0.4, up: 0.1, size: [1.3, 2.4], stuff: ['wood', 0x39453f, 0.6], trim: STONE },
  },
  light: {
    shaft: { radius: 3.4, topRadius: 2.2, high: 24, stuff: ['render', 0xe6e2d8, 0.5], bands: [{ up: 9, high: 4.5, stuff: ['render', 0xa8322a, 0.5] }] }, // prettier-ignore
    gallery: { out: 0.95, stuff: STONE, corbels: 18, rail: 1.1 },
    drum: { setBack: 0.7, high: 3, stuff: ['metal', 0xd8d6cc, 0.4], eave: 0.25 },
    roof: { rise: 1.7, stuff: ['metal', 0x7a2f26, 0.5], dome: 0.8, seams: 12, finial: 1.4, gold: 0x3b403b },
    openings: [
      { up: 6, count: 1, size: [0.6, 1.2], room: 'stair' },
      { up: 16, count: 1, turned: 0.4, size: [0.6, 1.2], room: 'stair' },
      { on: 'drum', up: 0.5, count: 8, size: [0.95, 2], bars: [0.5], rim: 0.08, trim: ['metal', 0x3b403b, 0.4] },
    ],
    door: { turn: 1.2, up: 0.1, size: [1, 2.1], stuff: ['paint', 0x31507a, 0.4], trim: STONE },
  },
});

const use = (faces, [surface, colour, wear]) => faces.use(SURFACE[surface], C(colour), wear, 11);

// Places the frame on a round wall, looking out of it: `turn` 0 to the east, a quarter to the south.
function faceOut(faces, { x, y, z }, turn, up, out) {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  return faces.place({ x: x + cos * out, y: y + up, z: z + sin * out, ax: sin, az: -cos, nx: cos, nz: sin });
}
const stand = (faces, { x, y, z }) => faces.place({ x, y, z, ax: 1, az: 0, nx: 0, nz: 1 });

// A shaft's profile with the places in it where the rain runs down from sills, and how dirty it is there. The dirt begins under each sill and fades as it falls.
function runsUnder(openings, onShaft, from) {
  const points = [],
    marks = [];
  let low = from;
  const rows = openings.filter(({ on = 'shaft', up }) => on === 'shaft' && up > from + 0.5).sort((a, b) => a.up - b.up);
  for (const row of rows) {
    const sill = row.up - 0.12;
    if (sill < low + 0.3) continue;
    for (const [up, mark] of [
      [Math.max(low + 0.02, sill - RUNS), null],
      [sill, row],
      [sill + 0.01, null],
    ]) {
      // prettier-ignore
      points.push([onShaft(up), up]);
      marks.push(mark);
    }
    low = sill + 0.01;
  }
  const dirtAt = (share, k) => {
    const row = marks[k];
    if (!row) return 0;
    const each = (((0.25 - share) * row.count - (row.turned ?? 0)) % 1) + 2.5, // shares of the way from one opening to the next
      aside = (Math.abs((each % 1) - 0.5) / row.count) * TAU * onShaft(row.up);
    return Math.max(0, 1 - Math.max(0, aside - row.size[0] / 2) / 0.9);
  };
  return { points, dirtAt };
}

const headPoint = (half, high, grown) => k => [
  Math.cos((k / 10) * Math.PI) * (half + grown),
  high - half + Math.sin((k / 10) * Math.PI) * (half + grown),
];

/**
 * An opening with a round head in a round wall: its sill, its frame of brick or stone, and a pane with a room behind it.
 * @param {CityFaces} faces The frame set on the wall, its foot at the sill. @param {CityFaces} glass Where the pane goes.
 * @param {object} o @param {number[]} o.size `[wide, high]`, metres. @param {Stuff} o.wall What the wall round it is of. @param {Stuff} [o.trim] @param {Stuff} [o.sill] @param {number} [o.rim=0.19]
 * @param {string} [o.room='hall'] @param {number[]} [o.bars=[]] @param {number} [o.seed=0]
 */
export function roundHeadedWindow(
  faces,
  glass,
  { size: [wide, high], wall, trim = wall, sill = STONE, rim = 0.19, room = 'hall', bars = [], seed = 0 },
) {
  const half = wide / 2,
    [inner, outer] = [headPoint(half, high, 0), headPoint(half, high, rim)],
    proud = 0.11;
  use(faces, sill);
  faces.slab([-half - rim - 0.05, half + rim + 0.05], [-0.16, 0], [-0.5, 0.17]);
  use(faces, trim);
  for (const side of [-1, 1]) {
    const edges = [side * half, side * (half + rim)];
    faces.slab([Math.min(...edges), Math.max(...edges)], [0, high - half], [0, proud]);
  }
  for (let k = 0; k < 10; k++) {
    const [a, b, c, d] = [inner(k + 1), inner(k), outer(k + 1), outer(k)];
    faces.face([[...a, proud], [...b, proud], [...c, proud], [...d, proud]]); // prettier-ignore
    faces.face([[...c, proud], [...d, proud], [...c, 0], [...d, 0]]); // prettier-ignore
  }
  glass.place(faces.frame);
  addPane(glass, [-half, half], [0, high], 0.06, { kind: ROOM[room], u: -half - 1, v: -0.8, width: wide + 2, height: high + 1.4, seed: seed & 255, colour: [0.5, 0.42, 0.3] }); // prettier-ignore
  // the wall closes the pane's upper corners over the round head
  use(faces, wall);
  for (let k = 0; k < 10; k++) {
    const [[u0, v0], [u1, v1]] = [inner(k + 1), inner(k)];
    faces.face([[u0, v0, 0.07], [u1, v1, 0.07], [u0, high, 0.07], [u1, high, 0.07]]); // prettier-ignore
  }
  if (!bars.length) return;
  use(faces, IRON);
  faces.slab([-0.03, 0.03], [0, high - 0.02], [0.05, 0.1]);
  for (const share of bars) faces.slab([-half, half], [high * share - 0.02, high * share + 0.02], [0.05, 0.09]);
}

// A rail of iron round a gallery.
function railRound(faces, radius, up, high) {
  const point = (turn, v) => [Math.sin(turn) * radius, v, Math.cos(turn) * radius],
    posts = Math.max(12, Math.round((radius * TAU) / 0.8));
  use(faces, IRON);
  for (let i = 0; i < posts; i++) {
    const [a, b] = [(i / posts) * TAU, ((i + 1) / posts) * TAU];
    for (const v of [0.12, high]) faces.bar(point(a, up + v), point(b, up + v), 0.022);
    for (let k = 0; k < 6; k++) faces.bar(point(a + ((b - a) * k) / 6, up), point(a + ((b - a) * k) / 6, up + high), k ? 0.009 : 0.022);
  }
}

// A stair on its own solid foot round the shaft, a landing at its head before the door, and a rail on its outer side.
function climbRound(faces, at, { shaft: { radius }, door, stair: { from, steps, wide, stuff, foot = 0 } }) {
  const tread = (Math.abs(from - door.turn) / steps) * (radius + wide);
  for (let i = 0; i <= steps; i++) {
    const isLast = i === steps,
      turn = isLast ? door.turn : from + ((door.turn - from) * (i + 0.5)) / steps,
      top = foot + ((door.up - foot) * (i + 1)) / (steps + 1),
      half = isLast ? Math.max(1, door.size[0] / 2 + 1.1) : tread / 2 + 0.02,
      rise = isLast ? 0 : (door.up - foot) / (steps + 1),
      way = Math.sign(door.turn - from) || 1; // which end of the step is the higher
    faceOut(faces, at, turn, 0, radius);
    use(faces, stuff);
    faces.slab([-half, half], [-3, top], [-0.2, wide]);
    use(faces, IRON);
    const rail = u => [u, top + 0.95 - (rise * u * way) / (2 * half), wide - 0.08];
    faces.bar(rail(-half), rail(half), 0.022);
    for (let u = -half + 0.08; u < half; u += 0.14) faces.bar([u, top, wide - 0.08], rail(u), 0.009);
  }
}

/**
 * Builds the tower.
 * @param {{ x: number, y: number, z: number }} at The middle of its foot, metres.
 * @param {RoundTowerForm} [form=ROUND_TOWERS.watch]
 * @returns {{ walls: CityFaces, glass: CityFaces, floor: number, eave: number, tip: number }} Its faces, for `cityMesh`, and how high over its foot the gallery's floor, the foot of its roof and its
 *   highest point are.
 */
export function buildRoundTower(at, form = ROUND_TOWERS.watch) {
  const walls = new CityFaces(),
    glass = new CityFaces({ panes: true }),
    { shaft, gallery = null, drum = null, roof = null, openings = [], door = null, stair = null } = form,
    { radius, topRadius = radius, high: floor } = shaft,
    wide = drum ? topRadius - drum.setBack : topRadius,
    eave = floor + (drum?.high ?? 0),
    brim = wide + (drum?.eave ?? 0),
    onShaft = up => radius + ((topRadius - radius) * up) / floor,
    ring = (stuff, profile, drip) => {
      use(walls, stuff);
      walls.turned([0, 0, 0], profile, { sides: SIDES, drip });
    };
  stand(walls, at);
  const plinth = shaft.plinth ?? 0,
    base = [[radius + plinth, -SUNK], [radius + plinth, 0.5], [radius, 0.5 + plinth * 1.4]], // prettier-ignore
    runs = runsUnder(openings, onShaft, base[2][1]);
  ring(shaft.stuff, [...base, ...runs.points, [topRadius, floor]], (share, i) => runs.dirtAt(share, i - base.length));
  for (const { up, high, stuff } of shaft.bands ?? []) ring(stuff, [[onShaft(up) + 0.04, up], [onShaft(up + high) + 0.04, up + high]]); // prettier-ignore
  if (gallery) {
    const edge = topRadius + gallery.out;
    ring(gallery.stuff, [[topRadius, floor - 0.7], [edge, floor - 0.45], [edge, floor], [Math.min(wide, edge - 0.01), floor]]); // prettier-ignore
    for (let i = 0; i < (gallery.corbels ?? 0); i++) {
      faceOut(walls, at, (i / gallery.corbels) * TAU, floor, topRadius);
      walls.slab([-0.17, 0.17], [-1.1, -0.45], [-0.1, gallery.out * 0.84]);
      walls.slab([-0.15, 0.15], [-1.7, -1.1], [-0.1, gallery.out * 0.4]);
    }
    stand(walls, at);
    if (gallery.rail) railRound(walls, edge - 0.15, floor, gallery.rail);
  }
  if (drum) {
    const courses = (drum.courses ?? []).flatMap(up => [[wide, floor + up - 0.1], [wide + 0.25, floor + up + 0.05], [wide + 0.25, floor + up + 0.3], [wide, floor + up + 0.45]]); // prettier-ignore
    ring(drum.stuff, [[wide, floor], ...courses, [wide, eave], [brim, eave + 0.4], [brim, eave + 0.7]]);
  }
  const foot = drum ? eave + 0.7 : floor;
  let tip = foot;
  if (roof) {
    // from a cone to half a ball
    const rows = roof.dome ? 9 : 1,
      point = k => {
        const share = k / rows,
          round = [Math.cos((share * Math.PI) / 2), Math.sin((share * Math.PI) / 2)],
          dome = roof.dome ?? 0;
        return [Math.max(0.25, brim * (1 - share + (round[0] - 1 + share) * dome)), foot + roof.rise * (share + (round[1] - share) * dome)];
      },
      slope = Array.from({ length: rows + 1 }, (_, k) => point(k));
    ring(roof.stuff, slope);
    use(walls, [roof.stuff[0], roof.stuff[1], 0.5]);
    for (let i = 0; i < (roof.seams ?? 0); i++) {
      const [sin, cos] = [Math.sin((i / roof.seams) * TAU), Math.cos((i / roof.seams) * TAU)];
      for (let k = 0; k < rows; k++) {
        const [[r0, v0], [r1, v1]] = [slope[k], slope[k + 1]];
        walls.bar([sin * r0, v0 + 0.03, cos * r0], [sin * r1, v1 + 0.03, cos * r1], 0.035);
      }
    }
    tip = foot + roof.rise;
    if (roof.finial) {
      const up = share => tip + roof.finial * share;
      ring(['metal', roof.gold ?? GOLD, 0.1], [[0.25, tip], [0.1, up(0.2)], [0.42, up(0.27)], [0.42, up(0.33)], [0.1, up(0.42)], [0.24, up(0.5)], [0.24, up(0.55)], [0.06, up(0.62)], [0.02, up(1)]]); // prettier-ignore
      tip = up(1);
    }
  }
  openings.forEach(({ on = 'shaft', up, count, turned = 0, ...window }, row) => {
    const isShaft = on === 'shaft';
    for (let i = 0; i < count; i++) {
      faceOut(walls, at, ((i + turned) / count) * TAU, isShaft ? up : floor + up, isShaft ? onShaft(up) : wide);
      roundHeadedWindow(walls, glass, { ...window, wall: isShaft ? shaft.stuff : drum.stuff, seed: i * 37 + row * 61 });
    }
  });
  if (door) {
    faceOut(walls, at, door.turn, door.up, radius);
    const leaf = (half, high, out) => {
      walls.panel(-half, 0, half, high - half, out);
      const head = headPoint(half, high, 0);
      for (let k = 0; k < 10; k++) walls.face([[...head(k), out], [...head(k + 1), out], [0, high - half, out], [0, high - half, out]]); // prettier-ignore
    };
    use(walls, door.trim);
    leaf(door.size[0] / 2 + 0.35, door.size[1] + 0.35, 0.1);
    use(walls, door.stuff);
    leaf(door.size[0] / 2, door.size[1], 0.12);
    walls.slab([-0.02, 0.02], [0, door.size[1] - 0.05], [0.12, 0.14], SIDE.noBack);
    // the lamp over it
    use(walls, LAMP);
    walls.slab([-0.12, 0.12], [door.size[1] + 0.5, door.size[1] + 0.85], [0.15, 0.4], SIDE.all);
    if (stair) climbRound(walls, at, form);
  }
  return { walls, glass, floor, eave, tip };
}
