/**
 * The wings of the Odeon's front: the wall beside the rows, the lattice of openings behind it through which one sees the wood, the loggia under its coffers, and the folded stair at its end.
 * @module
 */
import { OPEN_SKY, ROOM, SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { roofed } from 'roamwright/geometry/builder/roofed-faces.js';
import { cofferedCeiling } from 'roamwright/geometry/premises/coffered-ceiling.js';
import { addPane } from 'roamwright/geometry/towns/city-window.js';
import { layPrint } from 'roamwright/geometry/towns/printed-face.js';
import { slatGate } from 'roamwright/geometry/towns/slat-gate.js';
import { HOUSE, LEVELS, METAL, PLASTER, STONE, TRODDEN, bankAt } from './figures.js';
import { rect } from './mason.js';

const SIDES = [1, -1],
  BASE = LEVELS.under, // how deep walls go
  LOW = LEVELS.plaza + 0.45, // the floor of the open bay, three steps over the forecourt
  RIM = 41.8, // how far out the wall beside the rows climbs with them
  HAND = 0.86, // metres of a rail over the edges of its steps
  OFF = 0.075, // and from the wall that bears it
  UNDER = 0.45, // the share of the sky that the loggia's roof leaves to its floors
  PALE = { surface: 'render', colour: 0xcac8c4, wear: 0.35 },
  LINING = { surface: 'wood', colour: 0x9a7650, wear: 0.35, seed: 19 }, // of the rooms behind the wall beside the rows
  DOOR = { surface: 'metal', colour: 0x767b7d, wear: 0.4 },
  SHELL = { surface: 'lamp', colour: 0xe9dfcc, wear: 0.35, seed: 4 },
  LAMP = { surface: 'lamp', colour: 0xf0e4cf, wear: 0.15, seed: 4 },
  LAMP_RIM = { surface: 'metal', colour: 0xb6b7b3, wear: 0.4 },
  SLOT = { surface: 'metal', colour: 0x3c3e3d, wear: 0.4 },
  SASH = { surface: 'metal', colour: 0x70777a, wear: 0.35 },
  PLATE = { edge: { surface: 'paint', colour: 0xdfe1df, wear: 0.3 }, ground: 0xe4e6e4, ink: 0x5b7186 },
  COOLER = { case: { surface: 'paint', colour: 0xd9d9d3, wear: 0.35 }, fan: 0x3a3e41, hub: 0xb9bab6 },
  OFFICE = { kind: ROOM.office, width: 5, height: 3, seed: 61, colour: C(0xcfc8b8) },
  { steps: STEPS, tread: TREAD, top: TOP } = HOUSE.stair;

// The openings of the lattice, `[z, to z]`: five over the wall beside the rows, three past the bay that is open to the full height, and one small window at the end.
const row = (from, count) => Array.from({ length: count }, (_, i) => [from + 2.4 * i, from + 2.4 * i + 1.6]),
  LATTICE = [...row(15.1, 5), ...row(31.8, 3)],
  ROWS_UP = [[5.5, 7], [7.9, 9.4]], // prettier-ignore
  /** The bay open to its full height, a pier in its middle. */
  BAY = [[27.1, 28.7], [29.3, 30.9]], // prettier-ignore
  BESIDE_STAGE = [14.65, 16.25];

/** The openings of one wing's lattice that one sees through, `[z, to z, foot, top]` for the south. */
export const OPENINGS = LATTICE.flatMap(([z0, z1]) => ROWS_UP.map(([y0, y1]) => [z0, z1, y0, y1]));

/**
 * @param {ReturnType<import('./mason.js').createMason>} mason What they are built into.
 */
export function buildWings(mason) {
  for (const mirror of SIDES) {
    buildSideWall(mason, mirror);
    buildScreen(mason, mirror);
    buildLoggia(mason, mirror);
    buildBay(mason, mirror);
    buildStair(mason, mirror);
  }
  mason.faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
}

// Beside the rows, up to the cross aisle, where it ends; three, two and one opening as they rise before it, and the rooms lined with wood behind those.
function buildSideWall({ box, wall, block }, mirror) {
  const { side, screen } = HOUSE,
    square = (u, v) => ({ u0: u, u1: u + 1.6, v0: v, v1: v + 1.15 });
  wall({
    ...{ from: [side.x, side.z0 * mirror], to: [side.x, side.z1 * mirror], up: [BASE, side.top], thick: 0.5, floor: 0 },
    holes: [
      [0.7, 3.4],
      [2.8, 3.4],
      [4.9, 3.4],
      [0.7, 2],
      [2.8, 2],
      [0.7, 0.6],
    ].map(([u, v]) => square(u, v)),
  });
  box(side.x + 0.25, screen.x - 0.3, side.z0 * mirror, (side.z0 + 0.5) * mirror, BASE, side.top); // towards the way in beside the stage
  const [within, beyond] = [side.z0 + 0.5, side.z1 - 0.5].map(z => z * mirror); // between its two end walls
  box(side.x + 0.25, screen.x - 0.3, within, beyond, 0.3, 0.55, { stuff: TRODDEN.deck });
  box(side.x + 1.6, side.x + 1.7, within, beyond, 0.55, side.top, { stuff: LINING, worn: 0 }); // prettier-ignore
  box(side.x - 0.4, screen.x - 0.3, side.z0 * mirror, side.z1 * mirror, side.top, side.top + 0.3);
  box(side.x + 0.25, screen.x - 0.3, (side.z1 - 0.5) * mirror, side.z1 * mirror, BASE, side.top);
  // on beside the cross aisle, and from its far side it climbs with the rows to the rim
  const from = side.z1 - 0.6,
    climbs = 25.2,
    [low, high] = [climbs, RIM].map(z => bankAt(Math.hypot(side.x, z)) + 0.62);
  box(side.x - 0.25, side.x + 0.3, from * mirror, climbs * mirror, BASE, low);
  block(rect(side.x - 0.25, climbs * mirror, side.x + 0.3, RIM * mirror), [
    BASE,
    (x, z) => low + ((high - low) * (Math.abs(z) - climbs)) / (RIM - climbs),
  ]);
}

// The lattice: a wall with two rows of openings, the way in beside the stage, and the bay with its gates.
function buildScreen({ box, wall, faces, solids }, mirror) {
  const { screen } = HOUSE,
    hole = ([z0, z1], [v0, v1]) => ({ u0: z0 - screen.z0, u1: z1 - screen.z0, v0, v1 }),
    top = HOUSE.loggia.low - 0.45;
  wall({
    ...{
      from: [screen.x, screen.z0 * mirror],
      to: [screen.x, screen.z1 * mirror],
      up: [BASE, screen.top],
      thick: 0.6,
      floor: 0,
      through: 1.2,
    },
    holes: [
      hole(BESIDE_STAGE, [0, 2.7]),
      ...BAY.map(span => hole(span, [0, top])),
      ...LATTICE.flatMap(span => ROWS_UP.map(up => hole(span, up))),
      hole([40.2, 41.1], [5.6, 6.5]),
    ],
  });
  box(screen.x - 0.45, screen.x + 0.45, screen.z0 * mirror, screen.z1 * mirror, screen.top, screen.top + 0.25, { stuff: PALE });
  // their leaves stand open, to the loggia
  for (const [z, way, wide] of [[BESIDE_STAGE[1], -1, 1.5], [BAY[0][0], 1, 1.5], [BAY[1][1], -1, 1.5]]) // prettier-ignore
    solids.push(
      slatGate(faces, {
        hinge: [screen.x + 0.34, z * mirror],
        way: [0, way * mirror],
        wide,
        open: way * mirror * 1.5,
        colour: METAL.gates,
      }),
    );
  if (mirror < 0) layPlate(faces, wallFrame([screen.x + 0.3, -31], [screen.x + 0.3, -31.7], 0).frame, [0.35, 1.9, 0], ['A1', 'KAPISI', 'TEKLER']); // prettier-ignore
}

/**
 * A white plate with the words of a gate, one under the other, let on to a wall.
 *
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces @param {object} frame Of the wall. @param {number[]} at `[u, v, out]` of the middle of its foot.
 * @param {string[]} words From the uppermost.
 * @param {{ wide?: number, high?: number, arrow?: boolean }} [o] `arrow`: one to the right stands under the first word.
 */
export function layPlate(faces, frame, [u, v, out], words, { wide = 0.62, high = 0.62, arrow = false } = {}) {
  const lines = arrow ? words.length + 1 : words.length,
    each = 1 / (lines + 0.35),
    at = i => 1 - each * (i + 0.95),
    { ink } = PLATE,
    shaft = at(1) + each * 0.3;
  faces.place(frame, OPEN_SKY);
  faces.use(SURFACE[PLATE.edge.surface], C(PLATE.edge.colour), PLATE.edge.wear);
  faces.slab([u - wide / 2, u + wide / 2], [v, v + high], [out, out + 0.012]);
  layPrint(
    faces,
    {
      ground: PLATE.ground,
      shapes: arrow ? [{ points: [[0.24, shaft - 0.018], [0.6, shaft - 0.018], [0.6, shaft + 0.018], [0.24, shaft + 0.018]], colour: ink }, { points: [[0.58, shaft - 0.07], [0.76, shaft], [0.58, shaft + 0.07]], colour: ink }] : [], // prettier-ignore
      words: words.map((text, i) => ({ text, at: at(arrow && i ? i + 1 : i), high: high * each * 0.68, colour: ink })),
    },
    { wide, high, at: (x, y) => [u + x, v + y, out + 0.016] },
  );
}

function buildLoggia(mason, mirror) {
  const { box, column, faces, use } = mason,
    { side, screen, loggia, tower } = HOUSE,
    [near, far] = [tower.z1, loggia.z1],
    east = (from, to, x) => wallFrame([x, Math.max(from * mirror, to * mirror)], [x, Math.min(from * mirror, to * mirror)], 0); // looks to the forecourt
  roofed(faces, UNDER, () =>
    box(loggia.x0, loggia.x1, loggia.bay * mirror, loggia.open * mirror, BASE, LEVELS.loggia, { stuff: TRODDEN.deck }),
  );
  box(side.x + 0.3, screen.x - 0.3, side.z1 * mirror, (far + 0.75) * mirror, BASE, LEVELS.loggia, { stuff: TRODDEN.deck }); // the gap behind the rows
  for (const z of [18.6, 24.1, 29.8, 35.4]) column(16.35, z * mirror, 0.56, [z < loggia.bay ? LOW : LEVELS.loggia, loggia.low]);
  // a gangway along the wall behind, on piers, with a closed parapet and shells of light on it
  const [start, end] = [31.4, 42];
  box(screen.x + 0.3, 11.4, start * mirror, end * mirror, 3, 3.35, { stuff: TRODDEN.deck });
  box(11, 11.4, start * mirror, end * mirror, 2.7, 4.4);
  for (let z = start + 0.4; z < end; z += 3.3) box(10.7, 11.38, z * mirror, (z + 0.8) * mirror, LEVELS.loggia, 2.7);
  const shells = east(start, end, 11.4);
  for (const share of [0.2, 0.5, 0.8]) {
    faces.place(shells.frame, OPEN_SKY);
    faces.use(SURFACE[SHELL.surface], C(SHELL.colour), SHELL.wear, SHELL.seed);
    faces.turned([shells.length * share, 3.5, 0], [[0.03, 0], [0.15, 0.03], [0.23, 0.09], [0.26, 0.17], [0.24, 0.175], [0.02, 0.13]], { sides: 20, arc: [-0.25, 0.25] }); // prettier-ignore
  }
  if (mirror < 0) {
    // the box that cools the room behind the wall
    const v = LEVELS.loggia + 0.5;
    faces.place(east(start, end, screen.x + 0.3).frame, OPEN_SKY);
    faces.use(SURFACE[COOLER.case.surface], C(COOLER.case.colour), COOLER.case.wear);
    faces.slab([1.2, 2.05], [v, v + 0.58], [0.1, 0.42]);
    layPrint(faces, { ground: COOLER.case.colour, shapes: [{ disc: [0.4, 0.5, 0.27], colour: COOLER.fan }, { disc: [0.4, 0.5, 0.08], colour: COOLER.hub, over: 1 }] }, { wide: 0.85, high: 0.58, at: (x, y) => [1.625 + x, v + y, 0.424] }); // prettier-ignore
  }
  // its roof: one great beam to the forecourt, a lesser one behind, coffers between them, and the sky between those and the lattice
  const back = loggia.x0 + 1.6;
  box(back + 0.02, loggia.x1 - 0.05, near * mirror, far * mirror, loggia.top - 0.45, loggia.top, { stuff: PLASTER });
  box(loggia.x1 - 0.55, loggia.x1, near * mirror, far * mirror, loggia.low, loggia.top + 0.25);
  box(back, back + 0.5, near * mirror, far * mirror, loggia.low, loggia.top + 0.25);
  use(PLASTER);
  const [z0, z1] = [near * mirror, far * mirror].sort((a, b) => a - b);
  cofferedCeiling(faces, { from: [back + 0.5, z0], to: [loggia.x1 - 0.55, z1], y: loggia.low + 0.02, across: 3, beam: 0.36, deep: 0.78 });
  // slots in the great beam, dark
  const beam = east(near, far, loggia.x1);
  faces.place(beam.frame, OPEN_SKY);
  faces.use(SURFACE[SLOT.surface], C(SLOT.colour), SLOT.wear);
  for (const share of [0.11, 0.36, 0.62, 0.87]) faces.panel(beam.length * share - 0.27, loggia.top - 0.95, beam.length * share + 0.27, loggia.top - 0.8, 0.004); // prettier-ignore
  // the wall at its end leans in as it rises
  batter(mason, { x0: loggia.x0, x1: loggia.x1, z0: far, z1: far + 1.1, y0: LEVELS.loggia - 0.85, y1: loggia.top + 0.25, lean: 1.5, mirror }); // prettier-ignore
  // a parapet before the drop, with its cap; it falls beside the stairs
  box(loggia.x1 - 0.42, loggia.x1, loggia.bay * mirror, 36.4 * mirror, LEVELS.loggia, LEVELS.loggia + 1);
  // doors of the houses behind, in the towers' flanks
  box(12, 13.1, (near - 0.02) * mirror, (near + 0.05) * mirror, 0, 2.2, { stuff: DOOR, worn: 0 }); // prettier-ignore
}

// A wall whose outer end leans: broader at its foot than at its top.
function batter({ faces, use, solids }, { x0, x1, z0, z1, y0, y1, lean, mirror }) {
  use(STONE);
  const at = (x, y, z) => [x, y, z * mirror],
    slope = [[x1 + lean, y0], [x1, y1]], // prettier-ignore
    face = (a, b, c, d) => (mirror > 0 ? faces.face([a, b, c, d]) : faces.face([b, a, d, c]));
  for (const [z, turn] of [[z1, 1], [z0, -1]]) // prettier-ignore
    (turn > 0 ? face : (a, b, c, d) => face(b, a, d, c))(at(x0, y0, z), at(slope[0][0], y0, z), at(x0, y1, z), at(slope[1][0], y1, z));
  face(at(slope[0][0], y0, z1), at(slope[0][0], y0, z0), at(x1, y1, z1), at(x1, y1, z0));
  face(at(x0, y0, z0), at(x0, y0, z1), at(x0, y1, z0), at(x0, y1, z1));
  face(at(x0, y1, z1), at(x1, y1, z1), at(x0, y1, z0), at(x1, y1, z0));
  solids.push({ points: rect(x0, z0 * mirror, x1 + lean * 0.6, z1 * mirror), y0, y1, floor: true });
}

// The open bay beside a tower: its low floor, the bridge along its back to the gate, and the stair up to the deck.
function buildBay({ box, block, rail, faces }, mirror) {
  const { loggia, tower } = HOUSE,
    near = tower.z1,
    { bay } = loggia,
    worn = { stuff: TRODDEN.deck },
    bridge = loggia.x0 + 2.3,
    count = 20,
    foot = loggia.x1 - 0.4, // a tread within the floor's edge, or its first step and the floor's would be one
    tread = (foot - bridge) / count,
    rise = (LEVELS.loggia - LOW) / count,
    width = 1.7;
  roofed(faces, UNDER, () => box(loggia.x0 - 0.3, loggia.x1, near * mirror, bay * mirror, BASE, LOW, worn));
  for (const i of [1, 2]) box(loggia.x1, loggia.x1 + 0.4 * i, near * mirror, bay * mirror, LEVELS.plaza - 0.4, LOW - 0.15 * i, { worn: 0.02, stuff: TRODDEN.steps }); // prettier-ignore
  box(loggia.x0 - 0.3, bridge, near * mirror, bay * mirror, LEVELS.loggia - 0.55, LEVELS.loggia, worn);
  box(bridge - 0.3, bridge, near * mirror, (bay - width) * mirror, LEVELS.loggia, LEVELS.loggia + 1.05);
  for (let i = 0; i < count; i++)
    box(foot - (i + 1) * tread, foot - i * tread, (bay - width) * mirror, bay * mirror, LOW, LOW + (i + 1) * rise, { worn: 0.02, stuff: TRODDEN.steps }); // prettier-ignore
  // its cheek climbs with it, and the deck's edge has a parapet over it
  const cheek = rect(bridge, (bay - width - 0.3) * mirror, foot, (bay - width) * mirror);
  block(cheek, [LOW, x => LOW + 1.1 + ((foot - x) / tread) * rise]);
  box(bridge + 0.9, loggia.x1, bay * mirror, (bay + 0.35) * mirror, LEVELS.loggia, LEVELS.loggia + 1);
  for (const [z, wall] of [[bay - width + OFF, -mirror], [bay - OFF, mirror]]) // prettier-ignore
    rail({ line: [[foot, LOW + rise + HAND, z * mirror], [bridge + tread, LEVELS.loggia + HAND, z * mirror]], wall: [0, 0, wall], off: OFF }); // prettier-ignore
}

// The stair at the end of the front: it falls to the east and to its end alike, folded round the corner, between two cheeks.
function buildStair(mason, mirror) {
  const { box, block, rail } = mason,
    { loggia } = HOUSE,
    west = loggia.x1 + 1.6,
    inner = loggia.open, // the cheek on the forecourt's side
    high = (LEVELS.loggia - LEVELS.plaza) / STEPS,
    steps = { worn: 0.02, stuff: TRODDEN.steps };
  // the landing, whose floor goes on from the loggia's
  box(loggia.x1, TOP.x, inner * mirror, TOP.z * mirror, BASE, LEVELS.loggia, { worn: 0 });
  // a low wall parts it from the deck but for a way at its inner end
  box(loggia.x1 + 0.02, loggia.x1 + 0.4, (inner + 1.9) * mirror, loggia.z1 * mirror, LEVELS.loggia, LEVELS.loggia + 1);
  // toward the towers it lies on piers, dark under it
  box(loggia.x1, TOP.x, 30.5 * mirror, inner * mirror, LEVELS.loggia - 0.85, LEVELS.loggia, { worn: 0 });
  for (const z of [30.55, 34.1, inner - 0.8]) box(TOP.x - 1.1, TOP.x - 0.3, z * mirror, (z + 0.8) * mirror, LEVELS.plaza - 0.4, LEVELS.loggia - 0.85); // prettier-ignore
  for (let i = 1; i < STEPS; i++) {
    const out = i * TREAD,
      up = [LEVELS.plaza - 0.5, LEVELS.loggia - i * high];
    box(west, TOP.x + out, TOP.z * mirror, (TOP.z + out) * mirror, ...up, steps);
    box(TOP.x + out - TREAD, TOP.x + out, inner * mirror, TOP.z * mirror, ...up, steps);
  }
  // the cheeks fall with them, a rail along each and small lamps let into it
  const run = (STEPS - 1) * TREAD,
    reach = STEPS * TREAD + 0.5,
    fall = from => (x, z) => 1.02 + LEVELS.loggia - (Math.max(0, from(x, z)) * high) / TREAD,
    foot = LEVELS.loggia - (STEPS - 1) * high + HAND;
  block(rect(TOP.x, (inner - 0.45) * mirror, TOP.x + reach, inner * mirror), [LEVELS.plaza - 0.5, fall(x => x - TOP.x)]);
  block(rect(west - 0.45, TOP.z * mirror, west, (TOP.z + reach) * mirror), [LEVELS.plaza - 0.5, fall((_, z) => Math.abs(z) - TOP.z)]);
  box(TOP.x - 0.42, TOP.x, 30.5 * mirror, inner * mirror, LEVELS.loggia, LEVELS.loggia + 1);
  box(loggia.x1, TOP.x, 30.5 * mirror, 30.95 * mirror, LEVELS.loggia, LEVELS.loggia + 1);
  rail({ line: [[TOP.x, LEVELS.loggia + HAND, (inner + OFF) * mirror], [TOP.x + run, foot, (inner + OFF) * mirror]], wall: [0, 0, -mirror], off: OFF }); // prettier-ignore
  rail({
    line: [
      [west + OFF, LEVELS.loggia + HAND, TOP.z * mirror],
      [west + OFF, foot, (TOP.z + run) * mirror],
    ],
    wall: [-1, 0, 0],
    off: OFF,
  });
  for (let i = 3; i < STEPS; i += 6) {
    const y = LEVELS.loggia - i * high + 0.34;
    for (const [half, up, out, stuff] of [
      [0.15, [y, y + 0.11], 0.01, LAMP_RIM],
      [0.12, [y + 0.03, y + 0.08], 0.014, LAMP],
    ]) {
      const flat = { stuff, isFree: true, worn: 0 };
      box(TOP.x + i * TREAD - half, TOP.x + i * TREAD + half, inner * mirror, (inner + out) * mirror, ...up, flat);
      box(west, west + out, (TOP.z + i * TREAD - half) * mirror, (TOP.z + i * TREAD + half) * mirror, ...up, flat);
    }
  }
}

/**
 * The slim windows one over the other in a tower's flank, towards the loggia, let into a wall of their own.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is built into.
 * @param {object} o `x0` to `x1`, the wall; `z`, its outer face, metres from the axis; `thick`; `up`, its foot and top; `mirror`, 1 in the south and -1 in the north.
 */
export function buildFlank({ wall, panes, faces, use }, { x0, x1, z, thick, up, mirror }) {
  const holes = [-2.4, 0.8, 4, 7.2].map(v => ({ u0: 18.4 - x0, u1: 19.1 - x0, v0: v, v1: v + 1.7 })),
    long = x1 - x0,
    seen = mirror > 0 ? holes : holes.map(({ u0, u1, ...hole }) => ({ ...hole, u0: long - u1, u1: long - u0 })),
    line = at => (mirror > 0 ? [[x0, at], [x1, at]] : [[x1, -at], [x0, -at]]); // prettier-ignore
  const [from, to] = line(z - thick / 2);
  wall({ from, to, up, thick, holes: seen, floor: BASE });
  const { frame } = wallFrame(...line(z - 0.2), 0);
  for (const { u0, u1, v0, v1 } of seen) {
    panes.place(frame, OPEN_SKY);
    addPane(panes, [u0, u1], [v0, v1], 0, { ...OFFICE, u: u0 - 1, v: v0 - 1 });
    use(SASH);
    faces.place(frame, OPEN_SKY);
    for (const [a, b] of [[v0, v0 + 0.05], [(v0 + v1) / 2 - 0.02, (v0 + v1) / 2 + 0.02], [v1 - 0.05, v1]]) faces.slab([u0, u1], [a, b], [0, 0.05]); // prettier-ignore
    for (const [a, b] of [[u0, u0 + 0.045], [u1 - 0.045, u1]]) faces.slab([a, b], [v0, v1], [0, 0.045]); // prettier-ignore
  }
}
