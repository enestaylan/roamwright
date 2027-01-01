/**
 * The Odeon's two towers between the stage and the front, their inner corners cut away over columns, hollow where the rooms behind the stage lie (`buildings/odeon-backstage.js`), and the
 * steps beside them from the foyer up to the floor of the round.
 * @module
 */
import { OPEN_SKY, ROOM, SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { layTube } from 'roamwright/geometry/builder/city-tube.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { addPane } from 'roamwright/geometry/towns/city-window.js';
import { BACKSTAGE, FOYER, HOUSE, LEVELS, METAL, SUNK, TRODDEN } from './figures.js';
import { buildFlank } from './wings.js';

const SIDES = [1, -1],
  PALE = { surface: 'render', colour: 0xcac8c4, wear: 0.35 },
  BASE = LEVELS.under; // how deep walls go

// What of a box is left outside a hollow in it, both as `[x0, x1, z0, z1, y0, y1]`: up to six boxes that do not overlap.
function lessHollow(box, hollow) {
  if ([0, 2, 4].some(i => hollow[i + 1] <= box[i] || hollow[i] >= box[i + 1])) return [box];
  const left = [...box],
    parts = [];
  for (const i of [4, 0, 2]) {
    if (hollow[i] > left[i]) parts.push(left.with(i + 1, hollow[i]));
    if (hollow[i + 1] < left[i + 1]) parts.push(left.with(i, hollow[i + 1]));
    [left[i], left[i + 1]] = [Math.max(left[i], hollow[i]), Math.min(left[i + 1], hollow[i + 1])];
  }
  return parts;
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
    const piece = (...told) => {
      const left = BACKSTAGE.hollows.reduce((boxes, hollow) => boxes.flatMap(each => lessHollow(each, hollow)), [told]);
      for (const [xa, xb, near, far, ya, yb] of left) box(xa, xb, near * mirror, far * mirror, ya, yb, { worn: 0 });
    };
    piece(x0, FOYER.ways[0], beside, aside, BASE, top);
    piece(...FOYER.ways, beside, aside, LEVELS.foyer + FOYER.high, top); // over the way out of the foyer
    piece(9, 12.4, beside, z1, BASE, top);
    piece(12.4, 14.6, z0, z1, BASE, top);
    piece(14.6, 17.6, 10.4, z1, BASE, top);
    piece(17.6, x1 - face, 10.4, z1 - 0.4, BASE, top);
    buildFlank(mason, { x0: 17.6, x1: x1 - face, z: z1, thick: 0.4, up: [BASE, top], mirror });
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
    for (const [xa, xb, near, far] of [
      [12.4, x1, z0, z0 + 0.35],
      [9, x1, z1 - 0.35, z1],
      [x1 - 0.35, x1, z0, z1],
      [x0, x0 + 0.35, beside, aside],
      [x0, 9.35, aside - 0.35, aside],
      [x0, 12.4, beside, beside + 0.35],
    ])
      // prettier-ignore
      box(xa, xb, near * mirror, far * mirror, top, top + 0.32, { stuff: PALE });
    column(19.7, 6.05 * mirror, 0.72, [LEVELS.plaza + 0.45, 10.2]);
    column(19.7, 8.95 * mirror, 0.6, [LEVELS.plaza + 0.45, 4.7]);
    column(16.2, 6 * mirror, 0.5, [LEVELS.foyer, 3.6]);
    for (let i = 0; i < 3; i++)
      box(
        14.6,
        22.2 - i * 0.36,
        z0 * mirror,
        (11.72 - i * 0.36) * mirror,
        LEVELS.plaza - (i ? -0.15 * i : 0.4),
        LEVELS.plaza + 0.15 * (i + 1),
        { worn: 0.02 },
      ); // its foot in three steps
    box(14.6, 17.5, z0 * mirror, 6.9 * mirror, LEVELS.plaza + 0.45, LEVELS.foyer);
    buildSunkSteps(mason, mirror);
  }
}

// From the foyer's side door up to the floor of the round, between the tower and the way in from the loggia, with a wall and a rail along the drop.
function buildSunkSteps({ box, faces, use, flight }, mirror) {
  const { z1, foot, steps, tread } = SUNK,
    { aside } = HOUSE.tower,
    head = foot - (steps - 1) * tread,
    worn = { stuff: TRODDEN.deck };
  box(foot, HOUSE.screen.x, aside * mirror, z1 * mirror, BASE, LEVELS.foyer, worn);
  flight({
    foot: [foot, ((aside + z1) / 2) * mirror],
    way: [-1, 0],
    steps,
    tread,
    wide: z1 - aside,
    from: LEVELS.foyer,
    to: 0,
    under: BASE,
  });
  box(head, HOUSE.screen.x, z1 * mirror, (z1 + 0.19) * mirror, BASE, 0.12);
  box(head, HOUSE.tower.x0, (aside - 0.2) * mirror, aside * mirror, BASE, 0.12);
  use();
  faces.use(SURFACE.metal, C(METAL.rails), 0.3, 7);
  const along = (x0, x1, z) => {
    layTube(faces, [[x0, 0.1, z], [x0, 0.97, z], [x0 + 0.05, 1.02, z], [x1, 1.02, z]], 0.022, { sides: 8 }); // prettier-ignore
    layTube(faces, [[x0, 0.55, z], [x1, 0.55, z]], 0.014, { sides: 6 }); // prettier-ignore
    for (let x = x0 + 1.3; x < x1 - 0.2; x += 1.3) layTube(faces, [[x, 0.1, z], [x, 1.02, z]], 0.018, { sides: 6 }); // prettier-ignore
  };
  along(head + 0.1, HOUSE.screen.x - 0.02, (z1 + 0.1) * mirror);
  along(head + 0.1, HOUSE.tower.x0, (aside - 0.1) * mirror);
  // and one that falls with the steps, along the tower
  const up = x => ((foot - x) / ((steps - 1) * tread)) * -LEVELS.foyer + LEVELS.foyer + 0.92;
  layTube(faces, [[foot + 0.35, LEVELS.foyer + 0.92], [foot, LEVELS.foyer + 0.96], [head + 1.4, up(head + 1.4)]].map(([x, y]) => [x, y, (aside + 0.08) * mirror]), 0.022, { sides: 8 }); // prettier-ignore
}
