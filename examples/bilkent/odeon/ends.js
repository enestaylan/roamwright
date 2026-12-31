/**
 * The two ends of the front: the deck's last bays, open on fluted columns, the narrow stair up behind the rows, and the planted banks held by walls beside it.
 * @module
 */
import { roofed } from 'roamwright/geometry/builder/roofed-faces.js';
import { SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { layTube } from 'roamwright/geometry/builder/city-tube.js';
import { AT, BANKS, BEHIND, HOUSE, LEVELS, METAL, TRODDEN, bankTop } from './figures.js';
import { rect } from './mason.js';
import { buildBehind, heaps } from './behind.js';
import { layPlate } from './wings.js';

const SIDES = [1, -1],
  OUTER = BEHIND.radius + BEHIND.wide + 0.1, // the line of the stair's outer wall at its foot
  BASE = LEVELS.under,
  WORN = { stuff: TRODDEN.deck },
  EARTH = { stuff: { surface: 'soil', colour: 0x575239, wear: 0.5 }, worn: 0 },
  STEPS = 22,
  FOOT = 11, // where the narrow stair begins,
  HEAD = 5, // where it is up,
  NEAR = 44.6, // and between which lines it climbs
  FAR = 46.5,
  RAIL = 0.022;

/**
 * @param {ReturnType<import('./mason.js').createMason>} mason What they are built into.
 */
export function buildEnds(mason) {
  for (const mirror of SIDES) {
    buildUndercroft(mason, mirror);
    buildNarrowStair(mason, mirror);
    buildBehind(mason, mirror, { x: HEAD + (FOOT - HEAD) / STEPS, z: NEAR });
    buildBank(mason, mirror);
  }
  // to the doors of the singles they go up, to those of the pairs past the end
  layPlate(mason.faces, wallFrame([BANKS.x1, BANKS.z1], [BANKS.x1, BANKS.step], 0).frame, [BANKS.z1 - BANKS.step - 1.35, LEVELS.plaza + 1.75, 0], ['B KAPILARI', 'ÇİFTLER'], { wide: 1.3, high: 0.8, arrow: true }); // prettier-ignore
}

// Under the deck's end one walks in between columns; the wall over them leans in as it rises.
function buildUndercroft({ box, column, faces }, mirror) {
  const { loggia, screen } = HOUSE,
    { x0, x1, open, z1 } = loggia,
    slab = [LEVELS.loggia - 0.85, LEVELS.loggia];
  roofed(faces, 0.45, () => box(x0, x1, open * mirror, z1 * mirror, ...slab, WORN));
  box(x0, x1 + 1.7, z1 * mirror, NEAR * mirror, ...slab, { worn: 0 });
  box(screen.x - 0.3, x0, screen.z1 * mirror, NEAR * mirror, BASE, screen.top);
  for (const x of [10.6, 13.5, 16.4]) column(x, 43.95 * mirror, 0.48, [LEVELS.plaza, slab[0]]);
  for (const x of [12, 15]) column(x, 40.6 * mirror, 0.48, [LEVELS.plaza, slab[0]]);
  // a door of steel in the wall behind
  box(x0, x0 + 0.05, 39.1 * mirror, 40.4 * mirror, LEVELS.plaza, LEVELS.plaza + 2.15, {
    stuff: { surface: 'metal', colour: 0x767b7d, wear: 0.4 },
    worn: 0,
  });
}

// Up between two walls to a landing at the rows' back, whence a way goes in behind them.
function buildNarrowStair({ box, block, faces, use, flight }, mirror) {
  const tread = (FOOT - HEAD) / STEPS,
    wide = FAR - NEAR,
    { side, screen, loggia } = HOUSE,
    { rail } = flight({ foot: [FOOT, ((NEAR + FAR) / 2) * mirror], way: [-1, 0], steps: STEPS, tread, wide, from: LEVELS.plaza, to: LEVELS.loggia, under: BASE }); // prettier-ignore
  // (from the wall beside the rows on, the floor behind that wall is there already)
  box(1.3, side.x + 0.3, 41.9 * mirror, NEAR * mirror, BASE, LEVELS.loggia, WORN);
  box(side.x + 0.3, HEAD + tread, (loggia.z1 + 0.75) * mirror, NEAR * mirror, BASE, LEVELS.loggia, WORN);
  box(1, 1.3, 41.9 * mirror, 45.6 * mirror, BASE, LEVELS.loggia + 1.1);
  // the pier at the rows' end stands over the way in; from there the wall goes on beside the stair, falling as the rows do
  for (const [z0, z1, y0] of [
    [41.8, 42.35, BASE],
    [44, NEAR, BASE],
    [42.35, 44, 2.6],
  ])
    // prettier-ignore
    box(side.x - 0.25, side.x + 0.3, z0 * mirror, z1 * mirror, y0, screen.top, { worn: 0 });
  box(side.x + 0.3, screen.x - 0.3, (NEAR - 0.35) * mirror, NEAR * mirror, BASE, 7.2);
  // the wall that holds the bank: from the landing along the stair, then out and round to the forecourt's end
  const wall = 0.4,
    top = x => bankTop(x) + 0.14,
    edge = HEAD + tread;
  box(edge, edge + wall, FAR * mirror, OUTER * mirror, BASE, top(edge));
  block(rect(edge, FAR * mirror, FOOT, (FAR + wall) * mirror), [BASE, top]);
  box(FOOT - wall, FOOT, (FAR + wall) * mirror, (BANKS.step + wall) * mirror, BASE, top(FOOT));
  box(FOOT, BANKS.x1, BANKS.step * mirror, (BANKS.step + wall) * mirror, BASE, top(FOOT));
  box(BANKS.x1 - wall, BANKS.x1, (BANKS.step + wall) * mirror, BANKS.z1 * mirror, BASE, top(FOOT));
  for (const [from, to] of [
    [BANKS.x0, BANKS.knee],
    [BANKS.knee, BANKS.bend],
    [BANKS.bend, BANKS.x1],
  ])
    // prettier-ignore
    block(rect(from, (BANKS.z1 - wall) * mirror, to, BANKS.z1 * mirror), [BASE, top]);
  // a rail on each side, bent level at both its ends
  use();
  faces.use(SURFACE.metal, C(METAL.rails), 0.3, 7);
  for (const sign of SIDES) layTube(faces, rail({ across: sign * (wide / 2 - 0.09), high: 0.92, after: 0.3 + tread }), RAIL, { sides: 8 });
}

function buildBank({ block }, mirror) {
  for (const { points } of bankPieces(mirror)) block(points, [BASE, x => bankTop(x)], EARTH);
  for (const { points, heightAt } of heaps(mirror)) block(points, [BASE, heightAt], EARTH);
}

// A bank in pieces that are each of one slope.
function bankPieces(mirror) {
  const { x0, x1, knee, bend, step, z1 } = BANKS,
    near = FAR + 0.4,
    edge = HEAD + (FOOT - HEAD) / STEPS + 0.4;
  return [[x0, knee, OUTER], [knee, bend, OUTER], [bend, edge, OUTER], [edge, FOOT - 0.4, near], [FOOT - 0.4, x1 - 0.4, step + 0.4]].map(([a, b, from]) => ({ points: rect(a, from * mirror, b, (z1 - 0.4) * mirror) })); // prettier-ignore
}

/** @returns {{ points: number[][], heightAt: (x: number, z: number) => number }[]} Both banks' earth, in the campus's metres, and what is heaped against the stairs behind the rows. */
export const banks = () =>
  SIDES.flatMap(mirror => [...bankPieces(mirror).map(({ points }) => ({ points, heightAt: bankTop })), ...heaps(mirror)]).map(
    ({ points, heightAt }) => ({
      points: points.map(([x, z]) => [x + AT.x, z + AT.z]),
      heightAt: (x, z) => AT.y + heightAt(x - AT.x, z - AT.z),
    }),
  );
