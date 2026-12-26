/**
 * What is cut into the skin of a car: its panes, lamps, grilles and wheel arches, and the gaps between its panels, each an outline of a
 * few numbers of its kind (`vehicle-kinds.js`). Places are metres from the middle, over the road and behind the front. Worker-safe.
 *
 * @level part
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { NOWHERE, boxDistance, roundedOutline, within } from '../meshes/panel-outlines.js';
import { profile } from './vehicle-body.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';

const { paint, gloss, trim, dark, mesh, headlamp, taillamp, pane, bowl, rubber } = VEHICLE_FACE;
const { hypot, max, min } = Math;

const PILLAR = 0.045, // half the breadth of the black between two side windows, metres
  SCREEN_BORDER = 0.035, // of the black round a windscreen
  LIP = 0.05; // metres round an arch within which its lip bends the skin

/**
 * What is cut into one shell.
 * @typedef {object} ShellDrawing
 * @property {Array<{ far: (p: import('../meshes/cut-shell.js').ShellPoint) => number, fine?: number, from?: number, until: number,
 *   ends?: (p: import('../meshes/cut-shell.js').ShellPoint) => boolean }>} cuts The outlines, how short the edges beside one are, metres, near by (as
 *   the grid has them if not said), the first and the last level of detail that has it, and where it is there, if it ends.
 * @property {Array<{ far: (p: import('../meshes/cut-shell.js').ShellPoint, half: 1 | -1) => number, beyond?: (p: object) => number }>} seams The gaps
 *   between panels, as distances, and how far past the end of one a place is, metres, 0 or less along it.
 * @property {(p: import('../meshes/cut-shell.js').ShellPoint, side: string, level: number) => object} pieceOf What a place is
 *   ({@link geometry/meshes/cut-shell!createCutShell createCutShell}).
 */

/** Pieces as `emit` of a cut shell takes them: near by, with their depth, and farther off, flush. */
export const PIECE = Object.freeze({
  paint: { face: paint },
  gloss: { face: gloss },
  trim: { face: trim },
  dark: { face: dark },
  seal: { face: trim },
  arch: { face: dark, open: true, sink: 0.05, wall: trim, way: [-1, 0, 0] },
  hole: { face: dark, open: true },
  pane: { face: pane },
  glazed: { face: pane, open: true, sink: 0.012, wall: rubber },
  headlamp: { face: headlamp },
  taillamp: { face: taillamp },
  housing: { face: bowl, sink: 0.06, wall: bowl },
  glow: { face: taillamp, sink: 0.03, wall: bowl },
  grille: { face: mesh, sink: 0.035, wall: trim, way: [0, 0, -1] },
  flat: { face: mesh },
  recess: { face: trim, sink: 0.02, wall: trim },
});

/**
 * Metres round a corner of a vehicle from the middle of an end: across it and then back along the flank.
 *
 * @param {import('../meshes/cut-shell.js').ShellPoint} p The place.
 * @param {number} [length=0] The body's length, metres, to measure from its rear; from its front if not said.
 * @returns {number} Metres.
 */
export const round = (p, length = 0) => p.x + (length ? length - p.s : p.s);

/**
 * The wheel arches of a body, as a distance.
 *
 * @param {object} form The body's form.
 * @param {number[]} form.axles Where its axles are, metres behind the front.
 * @param {number} form.radius Its wheels' radius, metres.
 * @param {number} [form.arch=0.05] How far an arch stands off its wheel, metres.
 * @param {number} form.width The body's breadth, metres.
 * @returns {(p: import('../meshes/cut-shell.js').ShellPoint) => number} Metres from a place to the nearest, below 0 in it.
 */
export const arches = ({ axles, radius, arch = 0.05, width }) => {
  const reach = radius + arch,
    inner = width / 2 - 0.34;
  return p => {
    let least = NOWHERE;
    for (const axle of axles) least = min(least, hypot(p.s - axle, p.y - radius) - reach);
    return max(least, inner - p.x);
  };
};

/**
 * The side windows of a cabin: the whole band of them, as a distance.
 *
 * @param {ReturnType<typeof import('../meshes/cut-shell.js').createCutShell>} cabin The cabin.
 * @param {object} glass Its numbers: `pillar`, metres behind the front where the band ends, at its foot and at its top.
 * @returns {{ band: (p: object) => number, low: (s: number) => number, high: (s: number) => number }} The band, its lower and upper edge.
 */
function sideBand(cabin, { pillar, low = 0.15, high = 0.86, post = 0.075, corner = 0.035 }) {
  const along = Array.from({ length: 13 }, (_, i) => lerp(-1, 1, i / 12)),
    edgeAt = up =>
      profile(
        along
          .map(back => cabin.point(1, up, back))
          .map(({ s, y }) => [s, y])
          .filter(([s], i, all) => i === 0 || s > all[i - 1][0] + 1e-4),
      ),
    lower = edgeAt(low * 2 - 1),
    upper = edgeAt(high * 2 - 1),
    front = profile([0.05, 0.3, 0.5, 0.7, 0.9, 0.99].map(up => cabin.point(1, up * 2 - 1, -1)).map(({ s, y }) => [y, s + post])),
    [y0, y1] = [lower(pillar[0]), upper(pillar[1])],
    rear = y => lerp(pillar[0], pillar[1], (y - y0) / (y1 - y0)),
    steep = hypot(1, (front(y1) - front(y0)) / (y1 - y0)),
    leaning = hypot(1, (pillar[1] - pillar[0]) / (y1 - y0));
  return {
    low: lower,
    high: upper,
    band: p =>
      within(
        within((front(p.y) - p.s) / steep, (p.s - rear(p.y)) / leaning, 0.01),
        within(lower(p.s) - p.y, p.y - upper(p.s), 0.01),
        corner,
      ),
  };
}

// A windscreen or a rear window: as broad as the cabin is at each height, less its posts.
function endPane(cabin, back, { low, high, post }) {
  const ups = [0.02, 0.15, 0.3, 0.5, 0.7, 0.85, 0.99],
    wide = profile(ups.map(up => cabin.point(1, up * 2 - 1, back)).map(({ x, y }) => [y, x - post])),
    bottomless = low < 0,
    [bottom, top] = [low, high].map(up => cabin.point(0, up * 2 - 1, back).y);
  return p => within(p.x - wide(p.y), bottomless ? p.y - top : within(bottom - p.y, p.y - top, 0.01), 0.06);
}

/**
 * Draws a car.
 *
 * @param {import('./vehicle-kinds.js').VehicleKind} kind Its row of numbers.
 * @param {ReturnType<typeof import('./vehicle-body.js').bodyCurves>} curves Its body's curves.
 * @param {ReturnType<typeof import('../meshes/cut-shell.js').createCutShell>} cabin Its cabin.
 * @returns {{ body: ShellDrawing, cabin: ShellDrawing }} What is cut into each.
 */
export function carDrawing(kind, curves, cabin) {
  const { form, drawn } = kind,
    { length, axles, radius, width, front } = form,
    { doors, bonnet, lid } = drawn,
    { screen, back, bow = [0.15, 0.1] } = kind.cabin,
    { deck, foot } = curves,
    [doorFront, post, doorRear] = doors,
    sill = foot((axles[0] + axles[1]) / 2) + 0.085,
    archEdge = radius + (form.arch ?? 0.05),
    bowed = p => form.front.bow * (p.x / (width / 2)) ** (front.power ?? 2.6),
    arch = arches(form);

  // the panels
  const bonnetEnd = p => screen[0] - 0.075 + bow[0] * (p.x / (width / 2)) ** 2.2,
    bonnetPanel = p =>
      p.y < form.deck[0][1] - 0.06
        ? NOWHERE
        : max(p.x - lerp(bonnet.nose, bonnet.half, min(1, p.s / 0.8)), bonnet.from + bowed(p) - p.s, p.s - bonnetEnd(p)),
    lowDoor = [
      [doorFront + 0.035, sill + 0.05],
      [doorFront, deck(doorFront) - 0.2],
      [doorFront + 0.03, deck(doorFront) - 0.03],
      [doorFront + 0.2, deck(doorFront) + 0.12],
    ],
    frontDoor = roundedOutline([...lowDoor, [post, deck(post) + 0.12], [post, sill], [doorFront + 0.06, sill]], 0.02),
    wheelSide = [0.95, 0.75, 0.5, 0.25].map(turn => [
      axles[1] - (archEdge + 0.05) * Math.cos((1 - turn) * 1.25),
      radius + (archEdge + 0.05) * Math.sin((1 - turn) * 1.25),
    ]),
    rearDoor = roundedOutline(
      [
        [post, sill],
        [post, deck(post) + 0.12],
        [doorRear, deck(doorRear) + 0.12],
        [doorRear, deck(doorRear) - 0.12],
        ...wheelSide.toReversed().filter(([s, y]) => s < doorRear - 0.02 && y > sill + 0.06),
        [min(doorRear - 0.05, axles[1] - archEdge - 0.06), sill],
      ],
      0.02,
    ),
    onFlank = far => p => (p.x < width * 0.3 ? NOWHERE : far(p.s, p.y)),
    tailRound = p => round(p, length),
    lidPanel = p =>
      p.s < axles[1] ? NOWHERE : max(p.x - lerp(lid.half - 0.05, lid.half, (p.y - lid.low) / 0.2), lid.low - p.y, 0.025 - cabin.covers(p)),
    noseCover = p => p.s - lerp(drawn.cover[0], drawn.cover[1], p.y / 0.7),
    tailCover = p => p.y - lid.low + 3 * max(0, axles[1] - 0.05 - p.s),
    flap = (p, half) =>
      half < 0 || p.x < width * 0.4 ? NOWHERE : boxDistance(p.s - axles[1] - 0.12, p.y - deck(axles[1]) + 0.17, 0.075, 0.07, 0.03);

  // what is let into it
  const lamp = roundedOutline(drawn.headlamp, 0.012),
    lampAt = p => (p.s > axles[0] ? NOWHERE : lamp(round(p), p.y)),
    tail = roundedOutline(drawn.taillamp, 0.014),
    tailAt = p => (p.s < axles[1] ? NOWHERE : tail(tailRound(p), p.y)),
    opening = (points, soft) => {
      const far = roundedOutline([...points, ...points.toReversed().map(([x, y]) => [-x, y])], soft);
      return p => (p.s > axles[0] * 0.6 ? NOWHERE : far(p.x, p.y));
    },
    grille = opening(drawn.grille, 0.02),
    intake = opening(drawn.intake, 0.02),
    vent = drawn.vent && roundedOutline(drawn.vent, 0.015),
    ventAt = p => (!vent || p.s > axles[0] ? NOWHERE : vent(round(p), p.y)),
    skirt = drawn.clad ?? 0.035,
    lower = p =>
      min(
        p.y - foot(p.s) - skirt,
        drawn.clad ? hypot(p.s - axles[0], p.y - radius) - archEdge - 0.055 : NOWHERE,
        drawn.clad ? hypot(p.s - axles[1], p.y - radius) - archEdge - 0.055 : NOWHERE,
      ),
    diffuser = p => (p.s < length - 0.6 ? NOWHERE : max(p.y - drawn.diffuser[1], p.x - drawn.diffuser[0])),
    niche = drawn.plate.rear,
    plateAt = p => (p.s < length - 0.6 ? NOWHERE : boxDistance(p.x, p.y - niche, 0.3, 0.085, 0.02)),
    cowl = p => (p.y < form.deck[0][1] ? NOWHERE : max(bonnetEnd(p) - p.s, p.x - bonnet.half, p.s - screen[0] - 0.4)),
    // the deck under the cabin is cut away: one looks in through the windows
    under = p => max(cabin.covers(p) + 0.02, deck(p.s) - 0.05 - p.y);

  // the windows
  const { band, low } = sideBand(cabin, drawn.glass),
    first = p => within(band(p), p.s - post + PILLAR, 0.02),
    quarter = drawn.glass.quarter,
    quarterPost = p => (p.x < width * 0.2 ? NOWHERE : quarter - (p.y - deck(quarter)) * 0.12 - p.s),
    second = p => within(within(band(p), post + PILLAR - p.s, 0.02), quarter ? 0.02 - quarterPost(p) : -1, 0.02),
    third = p => (quarter ? within(band(p), quarterPost(p) + 0.02, 0.02) : NOWHERE),
    panes = p => (p.x < width * 0.2 ? NOWHERE : min(first(p), second(p), third(p))),
    edge = drawn.glass.trim ?? 0.011,
    windscreen = endPane(cabin, -1, { low: -1, high: 0.93, post: 0.05 }),
    screenFoot = cabin.point(0, -0.86, -1).y,
    screenClear = p => within(windscreen(p) + SCREEN_BORDER, screenFoot - p.y, 0.05),
    rearPane = endPane(cabin, 1, drawn.rearGlass ?? { low: 0.12, high: 0.9, post: 0.085 }),
    frames = p => band(p) - 0.04,
    postSeam = p => (p.x < width * 0.25 ? NOWHERE : p.s - post),
    rearFrame = p => (p.s < back[1] - 0.05 ? NOWHERE : rearPane(p) - 0.045);

  const seams = [
    { far: bonnetPanel },
    { far: onFlank(frontDoor) },
    { far: onFlank(rearDoor) },
    { far: lidPanel },
    { far: noseCover, beyond: p => max(-bonnetPanel(p), 0.45 - p.x) },
    { far: tailCover, beyond: p => max(-lidPanel(p), axles[1] - p.s) },
    { far: flap },
  ];
  return {
    body: {
      cuts: [
        { far: arch, fine: 0.165, until: 3 },
        { far: p => arch(p) - LIP, fine: 0.3, until: 0 },
        { far: under, fine: 0.16, until: 0 },
        { far: lampAt, fine: 0.077, until: 2 },
        { far: tailAt, fine: 0.088, until: 2 },
        { far: grille, fine: 0.154, until: 2 },
        { far: intake, fine: 0.154, until: 2 },
        ...(vent ? [{ far: ventAt, fine: 0.099, until: 1 }] : []),
        { far: plateAt, fine: 0.176, until: 0 },
        { far: lower, fine: 0.55, until: drawn.clad ? 2 : 1 },
        { far: diffuser, fine: 0.44, until: 1 },
        { far: cowl, fine: 0.33, until: 1 },
        ...seams.map(({ far }) => ({ far, fine: 0.198, until: 1 })),
      ],
      seams,
      pieceOf(spot, side, level) {
        const near = level === 0;
        if (arch(spot) < 0) return PIECE.arch;
        if (side === 'under') return PIECE.dark;
        if (near && under(spot) < 0) return PIECE.hole;
        if (level < 3) {
          if (lampAt(spot) < 0) return near ? PIECE.housing : PIECE.headlamp;
          if (tailAt(spot) < 0) return near ? PIECE.glow : PIECE.taillamp;
          if (grille(spot) < 0 || intake(spot) < 0 || ventAt(spot) < 0) return near ? PIECE.grille : PIECE.flat;
        }
        if (near && plateAt(spot) < 0) return PIECE.recess;
        if (lower(spot) < 0 || diffuser(spot) < 0 || cowl(spot) < 0) return PIECE.trim;
        return PIECE.paint;
      },
    },
    cabin: {
      cuts: [
        { far: panes, fine: 0.176, until: 3 },
        { far: p => (p.x < width * 0.2 ? NOWHERE : band(p)), fine: 0.264, until: 1 },
        { far: p => (p.x < width * 0.2 ? NOWHERE : band(p) - edge), fine: 0.264, until: 1 },
        { far: windscreen, fine: 0.264, until: 2 },
        { far: screenClear, fine: 0.33, until: 2 },
        { far: rearPane, fine: 0.264, until: 3 },
        { far: p => rearPane(p) + SCREEN_BORDER * 0.7, fine: 0.33, until: 0 },
        ...[frames, postSeam, rearFrame, ...(quarter ? [quarterPost] : [])].map(far => ({ far, fine: 0.264, until: 1 })),
      ],
      seams: [
        { far: frames, beyond: p => max(0.02 - windscreen(p), low(p.s) - p.y, quarter ? -quarterPost(p) : p.s - doorRear) },
        { far: postSeam, beyond: frames },
        ...(quarter ? [{ far: quarterPost, beyond: frames }] : []),
        { far: rearFrame },
      ],
      pieceOf(spot, side, level) {
        const near = level === 0,
          clear = near ? PIECE.glazed : PIECE.pane;
        if (side === 'side') {
          if (panes(spot) < 0) return clear;
          const around = band(spot);
          if (around < 0) return PIECE.gloss;
          return around < edge ? (drawn.glass.bright ? BRIGHT : PIECE.seal) : PIECE.paint;
        }
        if (side === 'front') {
          if (screenClear(spot) < 0) return clear;
          return windscreen(spot) < 0 ? PIECE.gloss : PIECE.paint;
        }
        if (side === 'rear') {
          const far = rearPane(spot);
          if (far < (near ? -SCREEN_BORDER * 0.7 : 0)) return clear;
          return far < 0 ? PIECE.gloss : PIECE.paint;
        }
        return PIECE.paint;
      },
    },
  };
}

const BRIGHT = { face: VEHICLE_FACE.bright };
