/**
 * The roofs of the houses of a town of today: flat ones behind a parapet with all that stands on them, steep slated ones with
 * dormers, and gables between party walls with their chimneys. Worker-safe.
 *
 * @level part
 * @module
 */

import { convexParts } from '../../math/plane/polygon-cut.js';
import { insetPolygon, insidePolygon, polygonArea, polygonCentre } from '../../math/plane/polygon.js';
import { ROOM, SIDE, wallFrame, wearPart } from '../builder/city-surface.js';
import { planeThrough } from '../../math/plane/slopes.js';
import { lanternRoof, pyramidRoof, standSlopes, wedgeRoof } from './city-crowns.js';
import { buildHippedRoof } from './city-roof-hipped.js';
import { roomOn } from './roof-room.js';
import { LARGE_ROOF, fillLargeRoof, fillTerrace } from './city-roof-plant.js';
import { buildChimney, buildDormer, buildRoofThing } from './city-roof-things.js';
import { LEVEL } from './city-window.js';

/** How far a flat roof lies under the top of each kind of wall round it, metres. */
export const PARAPET = Object.freeze({ heavy: 0.55, plain: 0.45, coping: 1, cap: 0.6 });
const PARAPET_THICK = 0.3;
const CROWNED = 75; // metres: nobody puts a crown on a lower house
const APART = 3.4; // metres from the middle of one thing on a roof to the next
const TERRACES = 30; // metres: a house as high as that has a use for the roofs of its lower parts
const MANSARD = { height: 2.7, back: 0.95 }; // metres up, and in from the wall's face at its top
const ROOF_VIEW = { gap: 30, rise: 0 };

/**
 * A part of a house that has a roof.
 * @typedef {object} RoofPlan
 * @property {number[][]} outline Its outline, `[x, z]` in metres, counter-clockwise seen from above.
 * @property {string[]} roles What each of its sides looks at (`street`, `court`, `party`).
 * @property {number} y The house's foot in the world.
 * @property {number} top The height of its walls over the foot.
 * @property {boolean} highest Whether it is the topmost part, where the plant stands.
 */

const bulges = outline =>
  outline.every((b, i) => {
    const a = outline.at(i - 1),
      c = outline[(i + 1) % outline.length];
    return (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > -1e-6;
  });

// Faces that fill an outline at one height, a hollow one in convex parts.
function fillOutline(walls, whole, height, frame) {
  walls.place(frame, ROOF_VIEW);
  for (const part of bulges(whole) ? [whole] : convexParts(whole)) fillConvex(walls, part, height, frame);
}

function fillConvex(walls, outline, height, frame) {
  const local = outline.map(([x, z]) => {
    const [dx, dz] = [x - frame.x, z - frame.z];
    return [dx * frame.ax + dz * frame.az, height, dx * frame.nx + dz * frame.nz];
  });
  for (let i = 1; i + 1 < local.length; i += 2) {
    const last = local[i + 2] ?? local[0];
    // lower left, lower right, upper left, upper right
    walls.face([local[0], local[i], last === local[0] ? local[i + 1] : last, local[i + 1]]);
  }
}

function sidesOf(outline, y) {
  return outline.map((from, i) => wallFrame(from, outline[(i + 1) % outline.length], y));
}

// Where things may stand: places spread over a roof, each as far from its edge as asked.
function placesOn(outline, keep, count, chance) {
  const inner = roomOn(outline, keep) ?? roomOn(outline, keep * 0.55);
  if (!inner) return [];
  const [cx, cz] = polygonCentre(inner),
    places = [];
  for (let tried = 0; tried < count * 12 && places.length < count; tried++) {
    const corner = inner[tried % inner.length],
      next = inner[(tried + 1) % inner.length],
      side = chance(tried, 0, 90),
      far = Math.sqrt(chance(tried, 1, 91)),
      edge = [corner[0] + (next[0] - corner[0]) * side, corner[1] + (next[1] - corner[1]) * side],
      x = cx + (edge[0] - cx) * far,
      z = cz + (edge[1] - cz) * far;
    if (!insidePolygon(inner, x, z)) continue;
    if (places.every(place => Math.hypot(place[0] - x, place[1] - z) > APART)) places.push([x, z]);
  }
  return places;
}

function thingsFor(work, area, height) {
  const { dress, style, chance, age } = work,
    things = ['stairHead'];
  if (height > 24) things.push('liftHouse');
  if (dress.has.tank) things.push('waterTank');
  if (dress.has.tank && area > 420) things.push('waterTank');
  const modern = age < 45,
    small = modern
      ? ['cooler', 'cooler', 'duct', 'vents', 'sunPanels', 'roofLight', 'aerial']
      : ['vents', 'cooler', 'aerial', 'roofLight', 'vents', 'duct'],
    often = style.uses[0] === 'office' ? 34 : 55;
  for (let i = 0; i < Math.min(14, 1 + area / often); i++) things.push(small[Math.floor(chance(i, 2, 92) * small.length)]);
  if (style.onRoof) things.push(...keptThere(style.onRoof, Math.min(16, 2 + area / 24), chance));
  return things;
}

// What those who live below keep there, each as often as its row says.
function keptThere(rows, count, chance) {
  const all = rows.reduce((sum, [, often]) => sum + often, 0);
  return Array.from({ length: Math.floor(count) }, (_, i) => {
    let left = chance(i, 6, 92) * all;
    return rows.find(([, often]) => (left -= often) < 0)?.[0] ?? rows[0][0];
  });
}

function flatRoof(work, { outline, roles, y, top, highest, crowned = false }) {
  const { walls, glass, style, dress, chance, level } = work,
    sides = sidesOf(outline, y),
    screen = highest && !crowned && style.parapet,
    floor = top - (screen ? screen[0] + (screen[1] - screen[0]) * chance(0, 6, 95) : PARAPET[style.top]);
  work.endsAt?.(y + floor);
  wearPart(work, 'roof');
  fillOutline(walls, outline, floor, sides[0].frame);
  sides.forEach(({ frame, length }) => {
    walls.place(frame, ROOF_VIEW);
    wearPart(work, 'wall');
    walls.slab([0, length], [floor, top], [-PARAPET_THICK, 0], SIDE.back);
    wearPart(work, 'trim');
    walls.slab([0, length], [top - 0.03, top + 0.05], [-PARAPET_THICK - 0.04, 0.04], level === LEVEL.far ? SIDE.top : SIDE.all);
  });
  if (crowned) return;
  if (!highest) {
    if (work.height > TERRACES) fillTerrace(work, { outline, roles, y, floor, top });
    return;
  }
  const area = Math.abs(polygonArea(outline)),
    { frame } = sides[0];
  if (area > LARGE_ROOF && top > TERRACES && fillLargeRoof(work, { outline, y, floor, top })) return;
  const things = thingsFor(work, area, top),
    places = placesOn(outline, 2.6, things.length, chance);
  places.forEach(([x, z], i) => {
    const turned = chance(i, 3, 93) < 0.3 ? { ax: frame.nx, az: frame.nz, nx: -frame.ax, nz: -frame.az } : frame,
      at = { ax: turned.ax, az: turned.az, nx: turned.nx, nz: turned.nz, x, y: y + floor, z };
    walls.place(at, ROOF_VIEW);
    glass.place(at, ROOF_VIEW);
    buildRoofThing(work, things[i], chance(i, 4, 94));
  });
  if (work.age > 70 && top < 32) {
    sides.forEach((side, i) => {
      if (roles[i] !== 'party' || side.length < 6 || i % 2 === 0) return;
      walls.place(side.frame, ROOF_VIEW);
      buildChimney(work, [side.length * (0.3 + 0.4 * chance(i, 5, 95)), floor, -0.5], 2.1, 1 + (dress.seed % 3));
    });
  }
}

function mansardRoof(work, { outline, roles, y, top }) {
  const { walls, glass, dress, style, level } = work,
    { height, back } = MANSARD,
    foot = top - 0.12,
    insets = roles.map(role => (role === 'party' ? 0 : back)),
    upper = insetPolygon(outline, insets),
    lifted = insetPolygon(
      outline,
      insets.map(inset => (inset ? inset + 1.6 : 0)),
    );
  if (!upper || !lifted) {
    flatRoof(work, { outline, roles, y, top, highest: true });
    return;
  }
  const sides = sidesOf(outline, y),
    high = foot + height,
    wall = (frame, [x, z], v) => [
      (x - frame.x) * frame.ax + (z - frame.z) * frame.az,
      v,
      (x - frame.x) * frame.nx + (z - frame.z) * frame.nz,
    ];
  sides.forEach(({ frame, length }, i) => {
    const next = (i + 1) % outline.length,
      party = roles[i] === 'party';
    walls.place(frame, ROOF_VIEW);
    if (party) wearPart(work, 'wall');
    else wearPart(work, 'slate');
    walls.face([
      wall(frame, outline[i], foot),
      wall(frame, outline[next], foot),
      wall(frame, upper[i], high),
      wall(frame, upper[next], high),
    ]);
    wearPart(work, party ? 'wall' : 'roof');
    walls.face([
      wall(frame, upper[i], high),
      wall(frame, upper[next], high),
      wall(frame, lifted[i], high + 0.55),
      wall(frame, lifted[next], high + 0.55),
    ]);
    if (party) {
      if (i % 2) buildChimney(work, [length * 0.45, high - 0.3, -0.36], 1.9, 2 + (dress.seed % 3));
      return;
    }
    wearPart(work, 'trim');
    if (level !== LEVEL.far) {
      // the strip on the edge between the steep slope and the flat one, no longer than that edge
      const edge = [wall(frame, upper[i], high)[0] - 0.1, wall(frame, upper[next], high)[0] + 0.1];
      walls.slab(edge, [high - 0.06, high + 0.1], [-back - 0.04, -back + 0.1], SIDE.noBack);
    }
    glass.place(frame, ROOF_VIEW);
    const apart = ((style.bay[0] + style.bay[1]) / 2) * (1 + (dress.seed % 2)),
      count = Math.max(1, Math.floor((length - 1.6) / apart));
    for (let k = 0; k < count; k++) {
      const middle = length / 2 + (k - (count - 1) / 2) * apart;
      buildDormer(work, middle, foot, { kind: ROOM.home, seed: (dress.seed + k * 37 + i * 11) & 255, colour: [0.6, 0.57, 0.5] });
    }
  });
  standSlopes(work, [outline, y + foot], [upper, y + high]);
  standSlopes(work, [upper, y + high], [lifted, y + high + 0.55]);
  wearPart(work, 'roof');
  fillOutline(walls, lifted, high + 0.55, sides[0].frame);
}

// Two slopes with the ridge along the street, between walls that rise with them.
function gableRoof(work, plan) {
  const { outline, roles, y, top } = plan;
  if (outline.length !== 4 || roles[1] === 'street' || roles[3] === 'street') {
    flatRoof(work, { ...plan, highest: true });
    return;
  }
  const { walls, dress, chance, level } = work,
    [frontLeft, frontRight, backRight, backLeft] = outline,
    middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    ridgeRight = middle(frontRight, backRight),
    ridgeLeft = middle(frontLeft, backLeft),
    deep = Math.hypot(backLeft[0] - frontLeft[0], backLeft[1] - frontLeft[1]),
    foot = top - 0.1,
    ridge = foot + deep * (0.3 + 0.12 * chance(0, 0, 96)),
    { frame, length } = wallFrame(frontLeft, frontRight, y),
    at = ([x, z], v) => [(x - frame.x) * frame.ax + (z - frame.z) * frame.az, v, (x - frame.x) * frame.nx + (z - frame.z) * frame.nz];
  const corner = ([x, z], v) => [x, y + v, z];
  work.stands?.({
    points: outline,
    y0: y + foot - 0.1,
    slopes: [
      planeThrough(corner(frontLeft, foot), corner(frontRight, foot), corner(ridgeLeft, ridge)),
      planeThrough(corner(backRight, foot), corner(backLeft, foot), corner(ridgeLeft, ridge)),
    ],
  });
  walls.place(frame, ROOF_VIEW);
  wearPart(work, 'slate');
  walls.face([at(frontLeft, foot), at(frontRight, foot), at(ridgeLeft, ridge), at(ridgeRight, ridge)]);
  walls.face([at(backRight, foot), at(backLeft, foot), at(ridgeRight, ridge), at(ridgeLeft, ridge)]);
  wearPart(work, 'wall');
  walls.face([at(frontRight, foot), at(backRight, foot), at(ridgeRight, ridge), at(ridgeRight, ridge)]);
  walls.face([at(backLeft, foot), at(frontLeft, foot), at(ridgeLeft, ridge), at(ridgeLeft, ridge)]);
  wearPart(work, 'trim');
  const rise = ridge - foot;
  if (level !== LEVEL.far) {
    // the party walls stand a hand over the slates, and tiles ride the ridge
    for (const [low, high, inner] of [
      [frontLeft, ridgeLeft, 1],
      [frontRight, ridgeRight, -1],
    ]) {
      const a = at(low, foot),
        b = at(high, ridge);
      walls.bar([a[0] + inner * 0.12, a[1] + 0.08, a[2]], [b[0] + inner * 0.12, b[1] + 0.08, b[2]], 0.13);
    }
    const a = at(ridgeLeft, ridge),
      b = at(ridgeRight, ridge);
    walls.bar([a[0], a[1] + 0.02, a[2]], [b[0], b[1] + 0.02, b[2]], 0.09);
  }
  const stack = chance(1, 0, 97) < 0.5 ? 0.45 : length - 0.45;
  buildChimney(work, [stack, foot + rise * 0.55, -deep * 0.32], rise * 0.45 + 1.3, 2 + (dress.seed % 4));
  if (chance(2, 0, 98) < 0.45) {
    work.glass.place(frame, ROOF_VIEW);
    buildDormer(work, length / 2, foot, { kind: ROOM.home, seed: dress.seed, colour: [0.6, 0.57, 0.5] });
  }
}

function hipRoof(work, plan) {
  if (!buildHippedRoof(work, plan)) flatRoof(work, plan);
}

// A crown stands on a flat roof with nothing on it.
const crowned = build => (work, plan) => {
  if (plan.top < CROWNED) return flatRoof(work, plan);
  flatRoof(work, { ...plan, crowned: true });
  return build(work, plan);
};

const ROOFS = {
  ...{ flat: flatRoof, mansard: mansardRoof, gable: gableRoof, hip: hipRoof },
  ...{ pyramid: crowned(pyramidRoof), wedge: wedgeRoof, lantern: crowned(lanternRoof) },
};

/**
 * Builds the roof of a house or of a part of it that steps back.
 *
 * @param {import('./city-window.js').HouseWork & { age: number }} work The house.
 * @param {RoofPlan} plan The part.
 */
export function buildRoof(work, plan) {
  work.walls.shade = 1;
  if (plan.highest) ROOFS[work.dress.roofForm](work, plan);
  else flatRoof(work, plan);
}
