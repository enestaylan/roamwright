/**
 * The Odeon's houses: its stage under the towers, the walls beside the rows, and the front to the forecourt with its columns, its glass and its loggias.
 * @module
 */
import { OPEN_SKY, ROOM, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { addPane } from 'roamwright/geometry/towns/city-window.js';
import { acousticCanopy } from 'roamwright/geometry/towns/acoustic-canopy.js';
import { BOOTH, HOUSE, STONE, THEATRE, LEVELS, bankAt } from './figures.js';
import { rect, turned } from './mason.js';

const SIDES = [1, -1],
  BLOND = { surface: 'wood', colour: 0xe4cba2, wear: 0.25, seed: 14 },
  RED_WOOD = { surface: 'wood', colour: 0xa06f4d, wear: 0.4, seed: 22 },
  LINING = { surface: 'panel', colour: 0xcdb084, wear: 0.1, seed: 31 },
  WHITE_STONE = { surface: 'render', colour: 0xd3d1cd, wear: 0.3 }, // the coffers over the loggias
  PALE = { surface: 'render', colour: 0xcdc0a8, wear: 0.35 },
  SHEET = { surface: 'metal', colour: 0xb2b5b6, wear: 0.5 },
  DARK = { surface: 'metal', colour: 0x24272a, wear: 0.4 },
  WHITE = { surface: 'metal', colour: 0xd8dad6, wear: 0.3 },
  BASE = LEVELS.under; // how deep walls go

const arc = (radius, from, to, parts) =>
  Array.from({ length: parts + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / parts;
    return [-Math.cos(angle) * radius, Math.sin(angle) * radius];
  });

/**
 * The floor of the round, the stage, its box, the canopy over it.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is built into.
 */
export function buildStage(mason) {
  const { block, box, floor, column, faces } = mason,
    { radius, apron, plane } = HOUSE.stage,
    { back, wide, narrow, high } = HOUSE.recess,
    middle = [0, 0],
    turnAt = x => Math.acos(-x / radius),
    fore = turnAt(apron),
    end = turnAt(plane);
  floor(rect(-THEATRE.radius - 3, -HOUSE.side.z0, HOUSE.screen.x, HOUSE.side.z0), 0, { ...STONE, colour: 0xb9ae9b, wear: 0.7 });
  // the round of stone, and before it the apron of wood
  const side = arc(radius, fore, end, 22);
  block([...side, ...side.map(([x, z]) => [x, -z]).reverse()], [-0.3, LEVELS.stage], {
    about: middle,
    stuff: { surface: 'render', colour: 0xcfc6b5, wear: 0.2 },
  });
  block(arc(radius + 0.02, -fore, fore, 26), [-0.3, LEVELS.stage + 0.004], { about: middle, stuff: BLOND, worn: 0.02 });
  // its front of upright boards, with a dark foot
  mason.use(RED_WOOD);
  const line = arc(radius + 0.05, -fore, fore, 40);
  line.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = line[i];
    faces.place(wallFrame([x0, z0], [x1, z1], 0).frame, OPEN_SKY);
    faces.panel(0, 0.06, Math.hypot(x1 - x0, z1 - z0), LEVELS.stage - 0.03);
  });
  // the box behind, lined with wood
  block([[plane, -wide], [plane, wide], [back, narrow], [back, -narrow]], [-0.3, LEVELS.stage], { stuff: BLOND, worn: 0 }); // prettier-ignore
  for (const sign of SIDES) {
    block([[plane + 0.3, wide * sign], [back, narrow * sign], [back, (narrow + 1.8) * sign], [plane + 0.3, (wide + 0.9) * sign]], [LEVELS.stage, high], { stuff: LINING, worn: 0 }); // prettier-ignore
    column(plane - 0.1, (wide - 0.05) * sign, 0.44, [LEVELS.stage, high]);
  }
  box(back, back + 0.3, -narrow - 1.8, narrow + 1.8, LEVELS.stage, high, { stuff: LINING, worn: 0 });
  box(plane - 0.4, back + 0.4, -HOUSE.tower.beside, HOUSE.tower.beside, high, high + 0.9);
  acousticCanopy(faces, {
    at: [0.4, 13.1, 0],
    radius: 9.2,
    band: 2,
    lean: 0.6,
    drop: 2.7,
    back: 3.8,
    inner: 0.5,
    tilt: 0.07,
    wood: 0xe0c79e,
    rim: 0xc6b28c,
    seams: 0x9c8258,
    laid: 'sheets',
  });
  mason.use(DARK);
  faces.turned([1.4, 13.05, 0], [[1.35, 0], [1.35, 0.9], [1.25, 1], [0.02, 1.02]], { sides: 22 }); // prettier-ignore
}

const SLOT = 0.62, // a pane of the windows in crosses of four, metres
  GAP = 0.2;
const cross = (u, v) =>
  [0, 1].flatMap(i => [0, 1].map(k => ({ u0: u + i * (SLOT + GAP), u1: u + i * (SLOT + GAP) + SLOT, v0: v + k * (SLOT + GAP), v1: v + k * (SLOT + GAP) + SLOT }))); // prettier-ignore

/**
 * The two towers, from the stage to the front, their inner corners cut away over columns.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is built into.
 */
export function buildTowers(mason) {
  const { box, wall, column, panes } = mason,
    { x0, x1, z0, z1, top, beside, aside } = HOUSE.tower,
    face = 0.5; // the thickness of the front's outer wall, in which its windows sit
  for (const mirror of SIDES) {
    const piece = (xa, xb, near, far, ya, yb) => box(xa, xb, near * mirror, far * mirror, ya, yb, { worn: 0 });
    piece(x0, 9, beside, aside, BASE, top);
    piece(9, 12.4, beside, z1, BASE, top);
    piece(12.4, 14.6, z0, z1, BASE, top);
    piece(14.6, x1 - face, 10.4, z1, BASE, top);
    piece(14.6, 17.6, 6.9, 10.4, BASE, top);
    piece(17.6, x1 - face, 6.9, 10.4, 4.7, top);
    piece(14.6, x1 - face, z0, 6.9, 10.2, top);
    piece(14.6, 17.6, z0, 6.9, 3.6, 10.2);
    // the front's outer wall, seen from the south to the north
    const front = (near, far, up, holes = []) => {
      const [from, to] = mirror > 0 ? [far, near] : [-near, -far], // it looks east
        long = far - near,
        set = holes.map(hole => (mirror > 0 ? { ...hole, u0: long - hole.u1, u1: long - hole.u0 } : hole));
      wall({ from: [x1 - face / 2, from], to: [x1 - face / 2, to], up, thick: face, holes: set, floor: BASE });
      panes.place(wallFrame([x1 - 0.42, from], [x1 - 0.42, to], 0).frame, OPEN_SKY);
      for (const { u0, u1, v0, v1 } of set)
        addPane(panes, [u0, u1], [v0, v1], 0, { kind: ROOM.office, u: u0 - 1, v: v0 - 1, width: 5, height: 3, seed: 61, colour: C(0xcfc8b8) }); // prettier-ignore
    };
    front(z0, 6.9, [10.2, top]);
    front(6.9, 10.4, [4.7, top], [...cross(0.9, 10.1), ...cross(0.9, 7.2)]);
    front(10.4, z1, [BASE, top], [...cross(1.3, 3.3), ...cross(1.3, 0.2)]);
    // the pale edge round the roof
    for (const [
      xa,
      xb,
      near,
      far,
    ] of [[12.4, x1, z0, z0 + 0.35], [9, x1, z1 - 0.35, z1], [x1 - 0.35, x1, z0, z1], [x0, x0 + 0.35, beside, aside], [x0, 9.35, aside - 0.35, aside], [x0, 12.4, beside, beside + 0.35]]) // prettier-ignore
      box(xa, xb, near * mirror, far * mirror, top, top + 0.32, { stuff: PALE });
    column(19.7, 6.05 * mirror, 0.72, [LEVELS.plaza + 0.45, 10.2]);
    column(19.7, 8.95 * mirror, 0.6, [LEVELS.plaza + 0.45, 4.7]);
    column(16.2, 6 * mirror, 0.5, [LEVELS.foyer, 3.6]);
    box(14.6, 22.2, z0 * mirror, 11 * mirror, LEVELS.plaza - 0.4, LEVELS.plaza + 0.45);
    box(14.6, 21.7, z0 * mirror, 6.9 * mirror, LEVELS.plaza + 0.3, LEVELS.foyer);
    // the wall by the stage: a slim window and, by the floor, a door for who plays
    box(x0 - 0.02, x0 + 0.04, 11 * mirror, 12.1 * mirror, LEVELS.stage, LEVELS.stage + 2.2, { stuff: { surface: 'wood', colour: 0x6b5239, wear: 0.4 }, worn: 0 }); // prettier-ignore
  }
}

/**
 * The court between them: ten steps in arcs, the wall of glass and the drum of sheet metal over it.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is built into.
 */
export function buildFoyer(mason) {
  const { block, box, panes, faces } = mason,
    { x, top } = HOUSE.glass,
    half = HOUSE.tower.z0,
    steps = 10,
    high = (LEVELS.foyer - LEVELS.plaza) / steps;
  for (let i = 0; i < steps; i++) {
    // three, a landing, and seven more
    const radius = 11.6 - i * 0.38 - (i > 2 ? 1.1 : 0),
      outline = arc(radius, Math.PI / 2 + 0.35, (Math.PI * 3) / 2 - 0.35, 30).map(([px, pz]) => [x - 0.6 + px, pz]);
    block([...outline.filter(([px]) => px > x - 0.2)], [LEVELS.plaza - 0.4, LEVELS.plaza + high * (i + 1)], { worn: 0.02 });
  }
  box(9, x + 0.4, -half, half, LEVELS.plaza - 0.4, LEVELS.foyer);
  // ten fields wide and four high, white bars, the double door in the middle
  const { frame, length } = wallFrame([x, half], [x, -half], 0),
    fields = 10,
    wide = length / fields,
    rises = [LEVELS.foyer, LEVELS.foyer + 2.3, LEVELS.foyer + 3.6, LEVELS.foyer + 4.9, top];
  panes.place(frame, OPEN_SKY);
  for (let k = 0; k + 1 < rises.length; k++)
    for (let i = 0; i < fields; i++)
      addPane(panes, [i * wide + 0.03, (i + 1) * wide - 0.03], [rises[k] + 0.03, rises[k + 1] - 0.03], 0, { kind: ROOM.lobby, u: 0, v: LEVELS.foyer, width: length, height: top - LEVELS.foyer, seed: 47, colour: C(0xb9c6bd) }); // prettier-ignore
  mason.use(WHITE);
  faces.place(frame, OPEN_SKY);
  for (let i = 0; i <= fields; i++) faces.slab([i * wide - 0.035, i * wide + 0.035], [LEVELS.foyer, top], [-0.05, 0.09]);
  for (const v of rises) faces.slab([0, length], [v - 0.035, v + 0.035], [-0.05, 0.1]);
  for (const u of [length / 2 - wide, length / 2, length / 2 + wide])
    faces.slab([u - 0.07, u + 0.07], [LEVELS.foyer, LEVELS.foyer + 2.34], [0, 0.14]);
  mason.use({ surface: 'steel', colour: 0xb9bcbc, wear: 0.3 });
  for (const u of [-0.12, 0.12])
    faces.slab([length / 2 + u - 0.02, length / 2 + u + 0.02], [LEVELS.foyer + 0.8, LEVELS.foyer + 1.5], [0.14, 0.2]);
  mason.solids.push({ points: rect(x - 0.2, -half, x + 0.12, half), y0: BASE, y1: top, floor: true });
  // the drum: its middle within, its front standing out over the door
  const round = x - 0.5, // the drum's middle
    drum = turned(arc(4.1, Math.PI / 2, (Math.PI * 3) / 2, 40).map(([px, pz]) => [round + px, pz]));
  block(drum, [top, top + 2.7], { stuff: SHEET, worn: 0.03 });
  box(round, x + 0.35, -half, half, top, top + 1.9, { stuff: SHEET });
  mason.use({ ...SHEET, colour: 0x6f7a86 });
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  for (let i = 2; i < 40; i += 3) {
    const [px, pz] = drum[i],
      [ox, oz] = [px - round, pz].map(value => value / 4.1);
    if (ox > 0.05) faces.bar([px + ox * 0.005, top + 0.03, pz + oz * 0.005], [px + ox * 0.005, top + 2.67, pz + oz * 0.005], 0.018);
  }
}

/**
 * The walls beside the rows with their square openings, and the loggias before them, to the ends of the front.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is built into.
 */
export function buildWings(mason) {
  const { box, wall, column, block, faces } = mason,
    { side, screen, loggia, tower } = HOUSE;
  for (const mirror of SIDES) {
    const run = (x, near, far) => ({ from: [x, near * mirror], to: [x, far * mirror] }),
      square = (u, v, wide = 1.6, high = 1.4) => ({ u0: u, u1: u + wide, v0: v, v1: v + high });
    // three, two and one of them, as the rows rise before the wall
    wall({
      ...run(side.x, side.z0, side.z1),
      ...{ up: [BASE, side.top], thick: 0.5, floor: 0 },
      holes: [square(1.2, 5.3), square(3.7, 5.3), square(6.2, 5.3), square(1.2, 3.4), square(3.7, 3.4), square(1.2, 1.5)],
    });
    box(side.x + 0.25, screen.x, side.z0 * mirror, (side.z0 + 0.5) * mirror, BASE, side.top - 0.4); // towards the way in beside the stage
    box(side.x + 0.25, screen.x, side.z0 * mirror, side.z1 * mirror, 0.9, 1.3, { stuff: { ...STONE, colour: 0x8d8476 } });
    box(side.x + 1.3, side.x + 1.4, side.z0 * mirror, side.z1 * mirror, 1.3, side.top, {
      stuff: { surface: 'render', colour: 0x4a4338, wear: 0.2 },
      worn: 0,
    }); // the dark of the room behind them
    box(side.x - 0.45, screen.x, side.z0 * mirror, side.z1 * mirror, side.top, side.top + 0.4);
    box(side.x + 0.25, screen.x, (side.z1 - 0.5) * mirror, side.z1 * mirror, BASE, side.top);
    // on towards the rim it climbs with the rows
    const [from, rim] = [side.z1 - 0.6, 41.8],
      [low, high] = [from, rim].map(z => bankAt(Math.hypot(side.x, z)) + 0.62);
    block(rect(side.x - 0.25, from * mirror, side.x + 0.3, rim * mirror), [BASE, (x, z) => low + ((high - low) * (Math.abs(z) - from)) / (rim - from)]); // prettier-ignore
    // the way in from the loggia, and at its end the one to the gap behind the rows
    const gates = [{ u0: 0.15, u1: 1.75, v0: 0, v1: 2.7 }, { u0: 22.5, u1: 25, v0: 0, v1: 2.7 }]; // prettier-ignore
    wall({
      ...run(screen.x, screen.z0, screen.z1),
      ...{ up: [BASE, screen.top], thick: 0.6, floor: 0 },
      holes: [...gates, ...[...[0, 1, 2, 3, 4].map(i => 2.4 + i * 2.9), ...[0, 1, 2, 3].map(i => 18.4 + i * 2.7)].flatMap(u => [square(u, 7.8, 1.75, 1.5), square(u, 9.9, 1.75, 1.5)])], // prettier-ignore
    });
    box(screen.x - 0.45, screen.x + 0.45, screen.z0 * mirror, screen.z1 * mirror, screen.top, screen.top + 0.25, { stuff: PALE });
    buildGates(mason, screen.x + 0.05, gates.map(({ u0, u1 }) => [(screen.z0 + u0) * mirror, (screen.z0 + u1) * mirror])); // prettier-ignore

    /* the loggia */
    const deck = { stuff: { ...STONE, wear: 0.5 } },
      [near, far] = [tower.z1, loggia.z1];
    box(loggia.x0, loggia.x1, loggia.bay * mirror, loggia.open * mirror, BASE, LEVELS.loggia, deck);
    buildBay(mason, near, mirror);
    box(HOUSE.side.x, screen.x - 0.3, side.z1 * mirror, (far + 0.75) * mirror, BASE, LEVELS.loggia, deck); // the gap behind the rows
    for (const z of [18.6, 24.1, 29.8, 35.4]) column(16.35, z * mirror, 0.56, [z < loggia.bay ? LOW : LEVELS.loggia, loggia.low]);
    // a gangway along the wall behind, on piers, with a closed parapet
    box(screen.x + 0.3, 11.4, loggia.bay * mirror, 42 * mirror, 3, 3.35, { stuff: { ...STONE, wear: 0.5 } });
    box(11, 11.4, loggia.bay * mirror, 42 * mirror, 2.7, 4.4);
    for (let z = loggia.bay + 1; z < 42; z += 4.4) box(10.7, 11.45, z * mirror, (z + 0.8) * mirror, LEVELS.loggia, 2.7);
    // its roof on beams, in squares
    box(loggia.x0 + 1.6, loggia.x1, near * mirror, far * mirror, loggia.top - 0.45, loggia.top, { stuff: WHITE_STONE });
    box(loggia.x1 - 0.55, loggia.x1, near * mirror, far * mirror, loggia.low, loggia.top + 0.25);
    box(loggia.x0 + 1.6, loggia.x0 + 2.1, near * mirror, far * mirror, loggia.low + 1.2, loggia.top + 0.25);
    for (let z = near + 2.2; z < far - 1; z += 2.35) box(loggia.x0 + 2.1, loggia.x1 - 0.55, (z - 0.2) * mirror, (z + 0.2) * mirror, loggia.low + 1.5, loggia.top - 0.45, { stuff: WHITE_STONE, isFree: true, worn: 0 }); // prettier-ignore
    for (const x of [loggia.x0 + 3.9, loggia.x0 + 5.7]) box(x - 0.17, x + 0.17, near * mirror, far * mirror, loggia.low + 1.55, loggia.top - 0.45, { stuff: WHITE_STONE, isFree: true, worn: 0 }); // prettier-ignore
    // the wall at its end leans in as it rises
    batter(mason, {
      x0: loggia.x0,
      x1: loggia.x1,
      z0: far,
      z1: far + 1.1,
      y0: LEVELS.loggia - 0.85,
      y1: loggia.top + 0.25,
      lean: 1.5,
      mirror,
    });
    // a parapet before the drop, with its cap; it falls beside the stairs
    box(loggia.x1 - 0.42, loggia.x1, loggia.bay * mirror, 36.4 * mirror, LEVELS.loggia, LEVELS.loggia + 1);
    buildStair(mason, mirror);
    // doors of the houses behind, in the towers' flanks
    box(12, 13.1, (near - 0.02) * mirror, (near + 0.05) * mirror, 0, 2.2, {
      stuff: { surface: 'metal', colour: 0x767b7d, wear: 0.4 },
      worn: 0,
    });
  }
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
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

// Slats of steel that slide before the ways in: they stand open.
function buildGates({ faces, use }, x, ways) {
  use({ surface: 'metal', colour: 0x7f8587, wear: 0.4 });
  for (const [near, far] of ways) {
    const long = Math.abs(far - near),
      way = Math.sign(far - near);
    for (let u = 0.05; u < long * 0.45; u += 0.11) faces.bar([x, 0.05, near + way * u], [x, 2.5, near + way * u], 0.02);
    for (const y of [0.1, 2.45]) faces.bar([x, y, near], [x, y, far], 0.03);
  }
}

const STEPS = 22,
  TREAD = 0.37,
  TOP = { x: 25.2, z: 44.6 }; // the corner of the topmost step, from which all fold outward

// The stair at the end of the front: it falls to the east and to its end alike, folded round the corner, between two cheeks.
const LOW = LEVELS.plaza + 0.45; // the floor of the open bay, three steps over the forecourt

/** The open bay beside a tower: its low floor, the bridge along its back to the gate, and the stair up to the deck. */
function buildBay({ box, block }, near, mirror) {
  const { loggia, tower } = HOUSE,
    { bay } = loggia,
    worn = { stuff: { ...STONE, wear: 0.5 } },
    bridge = loggia.x0 + 2.3,
    count = 21,
    tread = (loggia.x1 - bridge) / count,
    rise = (LEVELS.loggia - LOW) / count,
    width = 1.7;
  box(loggia.x0 - 0.3, loggia.x1, near * mirror, bay * mirror, BASE, LOW, worn);
  for (const i of [1, 2]) box(loggia.x1, loggia.x1 + 0.4 * i, near * mirror, bay * mirror, LEVELS.plaza - 0.4, LOW - 0.15 * i, { worn: 0.02 }); // prettier-ignore
  box(loggia.x0 - 0.3, bridge, near * mirror, bay * mirror, LEVELS.loggia - 0.55, LEVELS.loggia, worn);
  box(bridge - 0.3, bridge, near * mirror, (bay - width) * mirror, LEVELS.loggia, LEVELS.loggia + 1.05);
  for (let i = 0; i < count; i++)
    box(loggia.x1 - (i + 1) * tread, loggia.x1 - i * tread, (bay - width) * mirror, bay * mirror, LOW - 0.1, LOW + (i + 1) * rise, { worn: 0.02 }); // prettier-ignore
  // its cheek climbs with it, and the deck's edge has a parapet over it
  const cheek = rect(bridge, (bay - width - 0.3) * mirror, loggia.x1, (bay - width) * mirror);
  block(cheek, [LOW, x => LOW + 1.1 + ((loggia.x1 - x) / tread) * rise]);
  box(bridge + 0.9, loggia.x1, bay * mirror, (bay + 0.35) * mirror, LEVELS.loggia, LEVELS.loggia + 1);
  // slim windows one over the other in the tower's flank
  for (const y of [-2.4, 0.8, 4, 7.2])
    box(18.4, 19.1, tower.z1 * mirror, (tower.z1 + 0.02) * mirror, y, y + 1.7, { stuff: { surface: 'metal', colour: 0x39454a, wear: 0.2 }, isFree: true, worn: 0 }); // prettier-ignore
}

function buildStair(mason, mirror) {
  const { box, block, use, faces } = mason,
    { loggia } = HOUSE,
    west = loggia.x1 + 1.6,
    inner = loggia.open, // the cheek on the forecourt's side
    high = (LEVELS.loggia - LEVELS.plaza) / STEPS;
  // the landing, whose floor goes on from the loggia's
  box(loggia.x1, TOP.x, inner * mirror, TOP.z * mirror, BASE, LEVELS.loggia, { worn: 0 });
  // toward the towers it lies on piers, dark under it
  box(loggia.x1, TOP.x, 30.5 * mirror, inner * mirror, LEVELS.loggia - 0.85, LEVELS.loggia, { worn: 0 });
  for (const z of [30.55, 34.1, inner - 0.8]) box(TOP.x - 1.1, TOP.x - 0.3, z * mirror, (z + 0.8) * mirror, LEVELS.plaza - 0.4, LEVELS.loggia - 0.85); // prettier-ignore
  for (let i = 1; i < STEPS; i++) {
    const out = i * TREAD,
      up = [LEVELS.plaza - 0.5, LEVELS.loggia - i * high];
    box(west, TOP.x + out, TOP.z * mirror, (TOP.z + out) * mirror, ...up, { worn: 0.02 });
    box(TOP.x + out - TREAD, TOP.x + out, inner * mirror, TOP.z * mirror, ...up, { worn: 0.02 });
  }
  // the cheeks fall with them, lamps let into each
  const reach = STEPS * TREAD + 0.5,
    fall = from => (x, z) => 1.02 + LEVELS.loggia - (Math.max(0, from(x, z)) * high) / TREAD,
    lamp = { surface: 'lamp', colour: 0xffd9a0, wear: 0.1, seed: 4 };
  block(rect(TOP.x, (inner - 0.45) * mirror, TOP.x + reach, inner * mirror), [LEVELS.plaza - 0.5, fall(x => x - TOP.x)]);
  block(rect(west - 0.45, TOP.z * mirror, west, (TOP.z + reach) * mirror), [LEVELS.plaza - 0.5, fall((_, z) => Math.abs(z) - TOP.z)]);
  box(TOP.x - 0.42, TOP.x, 30.5 * mirror, inner * mirror, LEVELS.loggia, LEVELS.loggia + 1);
  box(loggia.x1, TOP.x, 30.5 * mirror, 30.95 * mirror, LEVELS.loggia, LEVELS.loggia + 1);
  use(lamp);
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  for (let i = 3; i < STEPS; i += 6) {
    const y = LEVELS.loggia - i * high + 0.35;
    box(TOP.x + i * TREAD - 0.14, TOP.x + i * TREAD + 0.14, inner * mirror, (inner + 0.012) * mirror, y, y + 0.1, { stuff: lamp, isFree: true, worn: 0 }); // prettier-ignore
    box(west, west + 0.012, (TOP.z + i * TREAD - 0.14) * mirror, (TOP.z + i * TREAD + 0.14) * mirror, y, y + 0.1, { stuff: lamp, isFree: true, worn: 0 }); // prettier-ignore
  }
}

/**
 * Between the rows: the half-round booth of the sound, the glazed one at the top, and the two stairs that come up out of the bank.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is built into.
 * @param {ReturnType<import('./figures.js').rows>} theatre The rows they stand among.
 */
export function buildBooths(mason, { rows, top }) {
  const { box, block, panes, faces, use } = mason;
  buildSoundBooth(mason, rows);
  // the room of the lights, let into the gallery
  const r = top.radius - 4.4;
  box(-(r + 4), -r, -1.9, 1.9, top.y - 0.4, top.y + 2.6, { stuff: PALE });
  box(-r - 0.02, -r + 0.1, -1.95, 1.95, top.y + 2.35, top.y + 2.75, { stuff: { surface: 'metal', colour: 0x6b6a62, wear: 0.4 } });
  panes.place(wallFrame([-r + 0.03, 1.6], [-r + 0.03, -1.6], 0).frame, OPEN_SKY);
  for (const u of [0, 1.62]) addPane(panes, [u, u + 1.55], [top.y + 0.9, top.y + 2.3], 0, { kind: ROOM.office, u: 0, v: top.y, width: 3.2, height: 2.6, seed: 9, colour: C(0xb9b4a6) }); // prettier-ignore
  for (const mirror of SIDES) {
    const [from, to] = [rows[19], rows[25]],
      way = (angle, radius) => [-Math.cos(angle) * radius, Math.sin(angle) * radius * mirror],
      [a, b] = THEATRE.open.filter(({ rows: [k] }) => k === 19).map(span => [Math.abs(span.from), Math.abs(span.to)].sort((p, q) => p - q))[0]; // prettier-ignore
    const wedge = (aa, ab, r0, r1) => [way(aa, r0), way(ab, r0), way(ab, r1), way(aa, r1)],
      slope = radius => from.y + ((radius - from.inner) / (to.outer - from.inner)) * (to.y - from.y) + 0.72;
    // a floor that goes on into the bank to a dark door, between two cheeks of pale stone
    block(wedge(a, b, from.inner, to.outer), [from.under - 1, from.under + 0.02], { stuff: { ...STONE, wear: 0.6 } });
    for (const [p, q] of [[a - 0.013, a], [b, b + 0.013]]) // prettier-ignore
      block(wedge(p, q, from.inner - 0.1, to.outer), [from.under - 0.5, (px, pz) => slope(Math.hypot(px, pz))], { stuff: { ...STONE, colour: 0xe0d6c2, wear: 0.3 } }); // prettier-ignore
    block(wedge(a, b, to.outer - 0.35, to.outer + 0.1), [from.under, to.y + 0.75]);
    block(wedge(a + 0.012, b - 0.012, to.outer - 0.38, to.outer - 0.34), [from.under + 0.02, from.under + 2.15], { stuff: DARK, worn: 0 });
  }
}

const SHELL = { ...STONE, colour: 0xcbbfa9, wear: 0.4 };
// The booth of the sound: a low house with a row of panes to the stage, its roof a soft shell, between two cheeks that bend in to the walk behind it.
function buildSoundBooth({ block, faces, panes, use }, rows) {
  const [first, last] = BOOTH.map(k => rows[k]),
    { to: half } = THEATRE.open.find(({ rows: taken }) => taken === BOOTH),
    floor = rows[BOOTH[0] - 1].y,
    way = (angle, radius) => [-Math.cos(angle) * radius, Math.sin(angle) * radius],
    [front, back] = [-(first.inner + 0.55), -(last.outer - 0.1)],
    [sill, head, eaves] = [0.9, 1.5, 1.74].map(up => floor + up),
    wide = 2.35,
    // its plan: round where it looks to the stage, `less` metres within the walls
    plan = (less = 0) => {
      const bend = 0.8,
        corner = sign =>
          Array.from({ length: 7 }, (_, i) => {
            const angle = (i / 6) * (Math.PI / 2);
            return [front - bend + Math.cos(angle) * (bend - Math.min(less, 0.7)) - Math.max(0, less - 0.7), sign * (wide - bend + Math.sin(angle) * (bend - Math.min(less, 0.7)) - Math.max(0, less - 0.7))]; // prettier-ignore
          });
      return [[back, wide - less], ...corner(1).reverse(), ...corner(-1), [back, less - wide]];
    };
  block([way(-half, first.inner), way(half, first.inner), way(half, last.outer), way(0, last.outer), way(-half, last.outer)], [floor - 1, floor + 0.01]); // prettier-ignore
  block(plan(), [floor, sill], { stuff: SHELL });
  block(plan(0.1), [sill, head], { stuff: DARK, worn: 0 });
  block(plan(), [head, eaves], { stuff: SHELL });
  for (const sign of SIDES) block(rect(back, sign * wide, front - 1.1, sign * (wide - 0.3)), [sill, head], { stuff: SHELL, worn: 0 });
  // four panes and the bars between them
  const run = wide - 0.75,
    { frame, length } = wallFrame([front - 0.04, run], [front - 0.04, -run], 0),
    field = length / 4;
  panes.place(frame, OPEN_SKY);
  for (let i = 0; i < 4; i++)
    addPane(panes, [i * field, (i + 1) * field], [sill + 0.03, head], 0, { kind: ROOM.office, u: 0, v: floor, width: length, height: 2.2, seed: 23, colour: C(0xb9b4a6) }); // prettier-ignore
  use(SHELL);
  faces.place(frame, OPEN_SKY);
  for (let i = 0; i <= 4; i++) faces.slab([i * field - 0.05, i * field + 0.05], [sill, head], [-0.12, 0.04]);
  // the shell: each line of it farther in and higher, flatter towards the top
  use(SHELL);
  const lines = [[0, 0], [0.12, 0.24], [0.4, 0.46], [0.85, 0.62], [1.5, 0.72], [2.3, 0.76]].map(([less, up]) => plan(less).map(([x, z]) => [x, eaves + up, z])); // prettier-ignore
  for (let k = 0; k + 1 < lines.length; k++)
    for (let i = 0; i + 1 < lines[k].length; i++) {
      const [a, b, c, d] = [lines[k][i], lines[k][i + 1], lines[k + 1][i], lines[k + 1][i + 1]];
      faces.face([a, b, c, d]);
    }
  // the cheeks rise as they bend in
  for (const sign of SIDES) {
    const bent = (share, out) => {
        const angle = share * 1.15;
        return [front + 0.25 - Math.sin(angle) * (front - back + 0.2) * 1.06, sign * (wide + 0.35 + Math.cos(angle) * 0.75 + out)];
      },
      parts = 9;
    for (let i = 0; i < parts; i++) {
      const [p, q] = [i / parts, (i + 1) / parts],
        up = x => floor + 1.1 + 1.7 * Math.sqrt(Math.min(1, Math.max(0, (front + 0.25 - x) / (front - back))));
      block([bent(p, 0), bent(p, 0.32), bent(q, 0.32), bent(q, 0)], [floor, x => up(x)], { stuff: SHELL, worn: 0 });
    }
  }
  block(rect(back - 0.1, -3.2, back + 0.25, 3.2), [floor, last.y + 0.42], { stuff: SHELL });
}
