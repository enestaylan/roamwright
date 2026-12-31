/**
 * The Odeon's houses: its stage under the towers, the walls beside the rows, and the front to the forecourt with its columns, its glass and its loggias.
 * @module
 */
import { OPEN_SKY, ROOM, SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { layTube } from 'roamwright/geometry/builder/city-tube.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { addPane } from 'roamwright/geometry/towns/city-window.js';
import { acousticCanopy } from 'roamwright/geometry/towns/acoustic-canopy.js';
import { BOOTH, FOYER, HOUSE, METAL, STONE, STAGE_STEPS, SUNK, THEATRE, TRODDEN, LEVELS } from './figures.js';
import { rect, turned } from './mason.js';

const SIDES = [1, -1],
  BLOND = { surface: 'wood', colour: 0xe4cba2, wear: 0.25, seed: 14 },
  RED_WOOD = { surface: 'wood', colour: 0xa06f4d, wear: 0.4, seed: 22 },
  LINING = { surface: 'panel', colour: 0xcdb084, wear: 0.1, seed: 31 },
  PALE = { surface: 'render', colour: 0xcac8c4, wear: 0.35 },
  SHEET = { surface: 'paint', colour: METAL.drum, wear: 0.2 }, // smooth sheets, silver-blue under the sky
  DARK = { surface: 'metal', colour: 0x24272a, wear: 0.4 },
  WHITE = { surface: 'paint', colour: METAL.bars, wear: 0.25 },
  VARNISHED = { surface: 'veneer', colour: 0xe8bb84, wear: 0.5, seed: 15 }, // the stage's floor, honey-coloured and trodden
  DECKING = 0.03, // the boards over the stage's stone, metres
  BASE = LEVELS.under; // how deep walls go

const arc = (radius, from, to, parts) =>
  Array.from({ length: parts + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / parts;
    return [-Math.cos(angle) * radius, Math.sin(angle) * radius];
  });

// Five steps of boards up its side, with a bent rail to each hand.
function buildStageSteps({ block, faces }, sign) {
  const { angle, wide, risers, tread } = STAGE_STEPS,
    { radius } = HOUSE.stage,
    [ox, oz] = [-Math.cos(angle), Math.sin(angle) * sign],
    at = (out, across) => [ox * out - oz * across, oz * out + ox * across],
    piece = (r0, r1, from, to) => [at(r0, from), at(r0, to), at(r1, to), at(r1, from)];
  for (let i = 1; i < risers; i++)
    block(piece(radius - 0.1, radius + i * tread, -wide / 2, wide / 2), [0, LEVELS.stage - (i * LEVELS.stage) / risers], { stuff: { ...BLOND, colour: 0xc89a5e, wear: 0.45 }, worn: 0.012 }); // prettier-ignore
  const run = (risers - 1) * tread;
  faces.use(SURFACE.metal, C(0xb4b7b6), 0.3, 7);
  for (const across of [-wide / 2 + 0.05, wide / 2 - 0.05]) {
    const post = (out, y) => {
        const [x, z] = at(radius + out, across);
        return [x, y, z];
      },
      foot = LEVELS.stage / risers;
    layTube(faces, [post(run - 0.08, foot), post(run - 0.08, foot + 0.88), post(run - 0.16, foot + 0.95), post(0.02, LEVELS.stage + 0.92), post(-0.12, LEVELS.stage + 0.92), post(-0.18, LEVELS.stage + 0.85), post(-0.18, LEVELS.stage)], 0.02, { sides: 6 }); // prettier-ignore
  }
}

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
  // the floor of the round, left out over the foyer and where the steps come up from it
  const head = SUNK.foot - (SUNK.steps - 1) * SUNK.tread,
    trodden = TRODDEN.round;
  const edge = HOUSE.side.z0 + 0.45; // on under the rows' ends, where one comes in beside them
  floor(rect(-THEATRE.radius - 3, -edge, head, edge), 0, trodden);
  floor(rect(head, -HOUSE.tower.aside, FOYER.back - 0.05, HOUSE.tower.aside), 0, trodden);
  const [sill, screen] = [HOUSE.screen.x - 0.3, HOUSE.screen.x]; // on through the wall's way in, whose sill is the wall's own
  for (const sign of SIDES) {
    floor(rect(head, SUNK.z1 * sign, sill, HOUSE.side.z0 * sign), 0, trodden);
    mason.solids.push({ points: rect(sill, SUNK.z1 * sign, screen, HOUSE.side.z0 * sign), y0: -1, y1: 0, floor: true });
  }
  // the round of stone, laid with boards since the pictures of 2014, and before it the apron of wood
  const side = arc(radius, fore, end, 22),
    round = [...side, ...side.map(([x, z]) => [x, -z]).reverse()];
  block(round, [-0.3, LEVELS.stage - DECKING], { about: middle, stuff: { surface: 'render', colour: 0xcfc6b5, wear: 0.2 } });
  block(round, [LEVELS.stage - DECKING, LEVELS.stage], { stuff: VARNISHED, worn: 0.004 });
  block(arc(radius + 0.02, -fore, fore, 26), [-0.3, LEVELS.stage], { about: middle, stuff: VARNISHED, worn: 0.004 });
  // its front of upright boards, with a dark foot
  mason.use(RED_WOOD);
  const line = arc(radius + 0.05, -fore, fore, 40);
  line.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = line[i];
    faces.place(wallFrame([x0, z0], [x1, z1], 0).frame, OPEN_SKY);
    faces.panel(0, 0.06, Math.hypot(x1 - x0, z1 - z0), LEVELS.stage - 0.03);
  });
  for (const sign of SIDES) buildStageSteps(mason, sign);
  // the box behind, lined with wood, its floor over the foyer
  block([[plane, -wide], [plane, wide], [back, narrow], [back, -narrow]], [LEVELS.foyer + FOYER.high + 0.01, LEVELS.stage], { stuff: VARNISHED, worn: 0 }); // prettier-ignore
  for (const sign of SIDES) {
    block([[plane + 0.3, wide * sign], [back, narrow * sign], [back, (narrow + 1.8) * sign], [plane + 0.3, (wide + 0.9) * sign]], [LEVELS.stage, high], { stuff: LINING, worn: 0 }); // prettier-ignore
    column(plane - 0.1, (wide - 0.05) * sign, 0.44, [LEVELS.stage - 0.03, high]);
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
    wood: 0xdccdb4,
    rim: 0xc6b28c,
    seams: 0x9c8258,
    laid: 'sheets',
  });
  mason.use(DARK);
  faces.turned([1.4, 13.05, 0], [[1.35, 0], [1.35, 0.9], [1.25, 1], [0.02, 1.02]], { sides: 22 }); // prettier-ignore
}

/**
 * The court between them: ten steps in arcs, the upper rows of the wall of glass and the drum of sheet metal over it.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is built into.
 */
export function buildFoyer(mason) {
  const { block, box, panes, faces } = mason,
    { x, top } = HOUSE.glass,
    half = HOUSE.tower.z0,
    low = LEVELS.foyer + FOYER.glass,
    steps = 10,
    high = (LEVELS.foyer - LEVELS.plaza) / steps;
  for (let i = 0; i < steps; i++) {
    // three, a landing, and seven more
    const radius = 11.6 - i * 0.38 - (i > 2 ? 1.1 : 0),
      isTop = i === steps - 1,
      turn = isTop ? Math.PI / 2 - Math.asin(half / radius) : 0.35, // the topmost ends at the landings before the towers, which are as high; the others go on round these
      outline = arc(radius, Math.PI / 2 + turn, (Math.PI * 3) / 2 - turn, 30).map(([px, pz]) => [x - 0.6 + px, pz]);
    // and is the landing before the doors, whole back to the glass
    if (isTop) outline.push([x + 0.005, -half], [x + 0.005, half]);
    block(outline, [LEVELS.plaza - 0.4, LEVELS.plaza + high * (i + 1)], { worn: 0.02 });
  }
  // a rail to each hand, on posts in the steps before the towers' feet
  const hand = half - 0.14,
    radiusOf = i => 11.6 - i * 0.38 - (i > 2 ? 1.1 : 0),
    edgeOf = i => x - 0.6 + Math.sqrt(radiusOf(i) ** 2 - hand * hand),
    over = i => LEVELS.plaza + high * (i + 1),
    floorAt = px => over([...Array(steps).keys()].findLast(i => edgeOf(i) >= px) ?? -1);
  for (const sign of SIDES)
    mason.rail({ line: [[0, 0], [2, 2], [3, 3], [9, 9]].map(([at, i]) => [edgeOf(at) - 0.03, over(i) + 0.88, hand * sign]).concat([[edgeOf(9) - 0.6, over(9) + 0.88, hand * sign]]), high: 0.88, floorAt }); // prettier-ignore
  // ten fields wide and five high, white bars; the lowest with the double door is the foyer's own (`buildings/odeon.js`)
  const { frame, length } = wallFrame([x + 0.02, half - 0.42], [x + 0.02, -half + 0.42], 0), // before the edge of the foyer's roof
    fields = 10,
    wide = length / fields,
    rises = [0, 1, 2, 3].map(k => low + ((top - low) * k) / 3);
  panes.place(frame, OPEN_SKY);
  for (let k = 0; k + 1 < rises.length; k++)
    for (let i = 0; i < fields; i++)
      addPane(panes, [i * wide + 0.03, (i + 1) * wide - 0.03], [rises[k] + 0.03, rises[k + 1] - 0.03], 0, { kind: ROOM.lobby, u: 0, v: LEVELS.foyer, width: length, height: top - LEVELS.foyer, seed: 47, colour: C(0xb9c6bd) }); // prettier-ignore
  mason.use(WHITE);
  faces.place(frame, OPEN_SKY);
  for (let i = 0; i <= fields; i++) faces.slab([i * wide - 0.035, i * wide + 0.035], [low, top], [-0.05, 0.09]);
  for (const v of rises) faces.slab([0, length], [v - 0.035, v + 0.035], [-0.05, 0.1]);
  mason.solids.push({ points: rect(x - 0.2, -half, x + 0.12, half), y0: low, y1: top, floor: true });
  // piers of stone beside it
  for (const sign of SIDES) box(x - 0.02, x + 0.22, (half - 0.42) * sign, half * sign, LEVELS.foyer, top);
  // the drum: its middle within, its front standing out over the door
  const round = x - 0.5, // the drum's middle
    drum = turned(arc(4.1, Math.PI / 2, (Math.PI * 3) / 2, 40).map(([px, pz]) => [round + px, pz]));
  block(drum, [top, top + 2.7], { stuff: SHEET, worn: 0.03 });
  box(round, x + 0.35, -half, half, top, top + 1.9, { stuff: SHEET });
  mason.use({ ...SHEET, colour: 0x98a3af });
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  for (let i = 2; i < 40; i += 2) {
    const [px, pz] = drum[i],
      [ox, oz] = [px - round, pz].map(value => value / 4.1);
    if (ox > 0.05) faces.bar([px + ox * 0.005, top + 0.03, pz + oz * 0.005], [px + ox * 0.005, top + 2.67, pz + oz * 0.005], 0.018);
  }
}

// Where the lowest rows end at the way in to the floor a stair climbs along their end, up to a man's height and more over that way: a cheek of stone stands between them.
function buildCheeks({ block }, rows) {
  const { from: end, rows: ends } = THEATRE.open.find(({ from, rows: [first] }) => first === 0 && from > 0),
    last = rows[ends[1] - 1],
    way = (radius, off) => {
      const [out, aside] = [Math.cos(end), Math.sin(end)];
      return [-out * radius + aside * off, aside * radius + out * off];
    },
    over = (px, pz) => 0.4 + ((Math.hypot(px, pz) - rows[0].inner) / (last.outer - rows[0].inner)) * (last.y - 0.4) + 0.78;
  for (const mirror of SIDES) {
    const points = [way(rows[0].inner - 0.06, 0), way(rows[0].inner - 0.06, 0.24), way(last.outer, 0.24), way(last.outer, 0)];
    block(points.map(([x, z]) => [x, -z * mirror]), [-0.05, over], { stuff: { ...STONE, colour: 0xe0d6c2 } }); // prettier-ignore
  }
}

/**
 * Between the rows: the half-round booth of the sound, the glazed one at the top, and the two stairs that come up out of the bank.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What it is built into.
 * @param {ReturnType<import('./figures.js').rows>} theatre The rows they stand among.
 */
export function buildBooths(mason, { rows, top }) {
  const { box, block, panes } = mason;
  buildSoundBooth(mason, rows);
  buildCheeks(mason, rows);
  // the room of the lights, let into the gallery
  const r = top.radius - 4.4;
  box(-(r + 4), -r, -1.9, 1.9, top.y - 0.4, top.y + 2.6, { stuff: PALE });
  box(-r - 0.02, -r + 0.1, -1.95, 1.95, top.y + 2.33, top.y + 2.75, { stuff: { surface: 'metal', colour: 0x6b6a62, wear: 0.4 } });
  panes.place(wallFrame([-r + 0.03, 1.6], [-r + 0.03, -1.6], 0).frame, OPEN_SKY);
  for (const u of [0, 1.62]) addPane(panes, [u, u + 1.55], [top.y + 0.9, top.y + 2.3], 0, { kind: ROOM.office, u: 0, v: top.y, width: 3.2, height: 2.6, seed: 9, colour: C(0xb9b4a6) }); // prettier-ignore
  for (const mirror of SIDES) {
    const [from, to] = [rows[19], rows[25]],
      way = (angle, radius) => [-Math.cos(angle) * radius, Math.sin(angle) * radius * mirror],
      [a, b] = THEATRE.open.filter(({ rows: [k] }) => k === 19).map(span => [Math.abs(span.from), Math.abs(span.to)].sort((p, q) => p - q))[0]; // prettier-ignore
    const wedge = (aa, ab, r0, r1) => [way(aa, r0), way(ab, r0), way(ab, r1), way(aa, r1)],
      slope = radius => from.y + ((radius - from.inner) / (to.outer - from.inner)) * (to.y - from.y) + 0.72;
    // a floor that goes on into the bank to a dark door, between two cheeks of pale stone
    block(wedge(a, b, from.inner, to.outer), [from.under - 1, from.under + 0.02], { stuff: TRODDEN.deck });
    for (const [p, q] of [[a - 0.013, a + 0.0006], [b - 0.0006, b + 0.013]]) // prettier-ignore
      block(wedge(p, q, from.inner - 0.1, to.outer), [from.under - 0.5, (px, pz) => slope(Math.hypot(px, pz))], { stuff: { ...STONE, colour: 0xe0d6c2 } }); // prettier-ignore
    block(wedge(a, b, to.outer - 0.35, to.outer + 0.1), [from.under, to.y + 0.75]);
    block(wedge(a + 0.012, b - 0.012, to.outer - 0.38, to.outer - 0.34), [from.under + 0.02, from.under + 2.15], { stuff: DARK, worn: 0 });
  }
}

const SHELL = TRODDEN.booth;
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
  const inside = half - 0.006; // (under the walls beside it, not in their plane)
  block([way(-inside, first.inner), way(inside, first.inner), way(inside, last.outer), way(0, last.outer), way(-inside, last.outer)], [floor - 1, floor + 0.01]); // prettier-ignore
  // beside it the rows end in walls that go down to its floor
  for (const sign of SIDES)
    for (const { inner, outer, y } of rows.slice(BOOTH[0], BOOTH[1] + 1))
      block([way(sign * (half - 0.012), inner), way(sign * half, inner), way(sign * half, outer), way(sign * (half - 0.012), outer)], [floor - 1, y], { stuff: THEATRE.stone, worn: 0 }); // prettier-ignore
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
  const end = Math.sin(half) * last.outer; // to the rows' ends, so that nobody steps off the walk
  block(rect(back - 0.1, -end, back + 0.25, end), [floor, last.y + 0.42], { stuff: SHELL });
}
