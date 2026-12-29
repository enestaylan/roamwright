/**
 * What stands on the large flat roofs of a city and on the terraces where its towers step back: a house for the machines in the middle, open cooling towers with
 * their fans, runs of ducts, groups of water tanks, the crane that hangs the window cleaners over the edge, solar panels, decks with plants and seats. Worker-safe.
 *
 * @level part
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { SIDE, SURFACE, wallFrame, wearPart } from '../builder/city-surface.js';
import { buildRoofThing } from './city-roof-things.js';
import { LEVEL } from './city-window.js';
import { roomOn } from './roof-room.js';

const VIEW = { gap: 30, rise: 0 },
  STEEL = [0.5, 0.51, 0.5],
  DULL = [0.3, 0.31, 0.31],
  DARK = [0.025, 0.026, 0.028],
  GREENS = [
    [0.09, 0.16, 0.045],
    [0.13, 0.2, 0.06],
    [0.07, 0.13, 0.05],
    [0.2, 0.17, 0.06],
  ];

const TANK = 1.35; // how much larger the tank of a tower is than that of a house of six storeys
const PADS = [0.47, 0.45, 0.41]; // slabs of concrete on a roof

/** Metres from which a tower has a red lamp on its top by night. */
export const BEACONS = 130;

/** The least a flat roof measures, square metres, for a house of machines to stand on it. */
export const LARGE_ROOF = 260;

// A box on the roof, open to all sides.
const box = (walls, [u0, u1], [v0, v1], [o0, o1]) => walls.slab([u0, u1], [v0, v1], [o0, o1], SIDE.all - SIDE.bottom);

// An open cooling tower: louvred cheeks, and a fan in its ring on top.
function coolingTower({ walls, dress, level }, u, out, floor, size) {
  const half = size / 2,
    high = size * 0.95;
  walls.use(SURFACE.metal, STEEL, dress.wear * 0.7, dress.seed);
  box(walls, [u - half, u + half], [floor + 0.5, floor + high], [out - half, out + half]);
  walls.use(SURFACE.metal, DULL, 0.6, dress.seed);
  for (const side of [-1, 1])
    walls.slab(
      [u - half - 0.02, u + half + 0.02],
      [floor + 0.8, floor + high * 0.6],
      [out + side * half - 0.03, out + side * half + 0.03],
      SIDE.front + SIDE.back,
    );
  const ring = half * 0.78,
    sides = level === LEVEL.far ? 8 : 14;
  walls.use(SURFACE.metal, STEEL, 0.5, dress.seed);
  walls.drum([u, floor + high, out], 0.5, [ring, ring], { sides, capped: false });
  walls.use(SURFACE.paint, DARK, 0.4, dress.seed);
  walls.drum([u, floor + high, out], 0.2, [ring * 0.97, ring * 0.97], { sides });
  if (level !== LEVEL.near) return;
  walls.use(SURFACE.metal, STEEL, 0.4, dress.seed);
  for (const turn of [0, Math.PI / 3, -Math.PI / 3])
    walls.bar(
      [u - Math.cos(turn) * ring, floor + high + 0.34, out - Math.sin(turn) * ring],
      [u + Math.cos(turn) * ring, floor + high + 0.34, out + Math.sin(turn) * ring],
      0.07,
    );
}

// The house of the lifts and pumps, its walls as the tower's or of louvres, with a rim round its own roof.
function machineHouse(work, [u0, u1], [rear, front], floor, high, louvred) {
  const { walls, dress, level } = work,
    lip = floor + high;
  if (louvred)
    walls.use(
      SURFACE.metal,
      dress.frame.colour.map(n => 0.12 + n * 0.55),
      0.5,
      dress.seed,
    );
  else wearPart(work, 'wall');
  walls.slab([u0, u1], [floor, lip], [rear, front], SIDE.all - SIDE.bottom - SIDE.top);
  if (louvred && level !== LEVEL.far) {
    walls.use(SURFACE.metal, DARK, 0.4, dress.seed);
    const rows = Math.round(high / (level === LEVEL.near ? 0.3 : 0.7));
    for (let i = 1; i < rows; i++) {
      const v = floor + (high * i) / rows;
      walls.slab([u0 - 0.01, u1 + 0.01], [v, v + 0.12], [rear - 0.01, front + 0.01], SIDE.front + SIDE.back + SIDE.left + SIDE.right);
    }
  }
  walls.slab([u0 + 0.3, u1 - 0.3], [lip - 0.6, lip], [front - 0.3, front - 0.29], SIDE.back);
  wearPart(work, 'roof');
  walls.slab([u0, u1], [lip - 0.6, lip - 0.5], [rear, front], SIDE.top);
  wearPart(work, 'trim');
  for (const [a, b, c, d] of [
    [u0, u1, front - 0.3, front + 0.05],
    [u0, u1, rear - 0.05, rear + 0.3],
    [u0 - 0.05, u0 + 0.3, rear, front],
    [u1 - 0.3, u1 + 0.05, rear, front],
  ])
    walls.slab([a, b], [lip - 0.6, lip + 0.05], [c, d], SIDE.all - SIDE.bottom);
}

// A crane on rails that lowers the window cleaners' cradle over the edge.
function cleanersCrane({ walls, dress }, u, out, floor, reach) {
  walls.use(SURFACE.metal, STEEL, 0.5, dress.seed);
  box(walls, [u - 1.1, u + 1.1], [floor + 0.3, floor + 2.1], [out - 0.9, out + 0.9]);
  walls.bar([u, floor + 2.1, out], [u, floor + 4.6, out], 0.22);
  walls.bar([u, floor + 4.4, out - reach * 0.35], [u, floor + 5.1, out + reach], 0.16);
  walls.use(SURFACE.metal, DULL, 0.6, dress.seed);
  for (const side of [-0.8, 0.8])
    walls.slab([u - 7, u + 7], [floor + 0.05, floor + 0.16], [out + side - 0.05, out + side + 0.05], SIDE.all - SIDE.bottom);
}

/**
 * A bush or a small tree in its box.
 *
 * @param {import('./city-window.js').HouseWork} work The house, its frame set: the box goes to its `walls`, coloured as its `dress` has it, and is rounder at a near `level`.
 * @param {number} u Metres along. @param {number} out Metres out. @param {number} floor The roof's height.
 * @param {number} pick 0 to 1: how large, and which.
 */
export function plantedBox({ walls, dress, level }, u, out, floor, pick) {
  const half = 0.45 + pick * 0.35,
    tall = pick > 0.6 ? 1.1 : 0,
    sides = level === LEVEL.far ? 5 : 8,
    green = GREENS[Math.floor(pick * 37) % GREENS.length];
  walls.use(SURFACE.wood, [0.22, 0.17, 0.12], 0.6, dress.seed);
  box(walls, [u - half, u + half], [floor, floor + 0.6], [out - half, out + half]);
  if (tall) walls.bar([u, floor + 0.6, out], [u, floor + 0.7 + tall, out], 0.05);
  walls.use(SURFACE.grass, green, 0.2, dress.seed);
  walls.drum([u, floor + 0.5 + tall, out], 0.6 + pick * 0.5, [half * 0.7, half * 1.35], { sides, capped: false });
  walls.drum([u, floor + 1.1 + tall + pick * 0.5, out], 0.6 + pick * 0.6, [half * 1.35, half * 0.35], { sides });
}

// A deck of boards or slabs with boxes of plants round it and long seats.
function deckGarden(work, [u0, u1], [rear, front], floor) {
  const { walls, dress, chance } = work;
  walls.use(dress.seed % 2 ? SURFACE.wood : SURFACE.flags, dress.seed % 2 ? [0.3, 0.2, 0.13] : [0.5, 0.48, 0.44], 0.4, 1);
  walls.slab([u0, u1], [floor, floor + 0.14], [rear, front], SIDE.all - SIDE.bottom);
  const along = Math.max(2, Math.round((u1 - u0) / 3.2));
  for (let i = 0; i <= along; i++)
    for (const out of [rear + 0.8, front - 0.8]) {
      const pick = chance(i, Math.round(out), 111);
      if (pick < 0.75) plantedBox(work, u0 + 0.8 + ((u1 - u0 - 1.6) * i) / along, out, floor + 0.14, pick / 0.75);
    }
  walls.use(SURFACE.wood, [0.36, 0.27, 0.18], 0.4, dress.seed);
  for (let i = 0; i < 3; i++) {
    const u = u0 + ((u1 - u0) * (i + 1)) / 4;
    box(walls, [u - 1, u + 1], [floor + 0.14, floor + 0.6], [(rear + front) / 2 - 0.35, (rear + front) / 2 + 0.35]);
  }
}

// Round fans in a row on their curbs, each under its hood.
function fanRow({ walls, dress, level }, u, out, floor, pick) {
  const count = 2 + Math.floor(pick * 2.9),
    radius = 0.36 + ((pick * 7) % 1) * 0.2;
  for (let i = 0; i < count; i++) {
    const at = u + (i - (count - 1) / 2) * (radius * 2 + 0.7);
    walls.use(SURFACE.metal, STEEL, 0.5, dress.seed);
    if (level !== LEVEL.far) box(walls, [at - radius, at + radius], [floor, floor + 0.35], [out - radius, out + radius]);
    walls.drum([at, floor + 0.35, out], 0.5, [radius * 0.8, radius * 1.15], { sides: level === LEVEL.far ? 5 : 10, capped: false });
    walls.drum([at, floor + 0.85, out], 0.22, [radius * 1.15, radius * 0.3], { sides: level === LEVEL.far ? 5 : 10 });
  }
}

// The lid over a ladder, with its guard rail.
function hatch({ walls, dress, level }, u, out, floor) {
  walls.use(SURFACE.metal, STEEL, 0.6, dress.seed);
  box(walls, [u - 0.6, u + 0.6], [floor, floor + 0.5], [out - 0.75, out + 0.75]);
  if (level !== LEVEL.near) return;
  walls.use(SURFACE.metal, [0.62, 0.46, 0.06], 0.4, dress.seed);
  for (const v of [0.6, 1.1])
    for (const side of [-0.95, 0.95]) walls.bar([u + side, floor + v, out - 1], [u + side, floor + v, out + 1], 0.025);
}

// Where a large roof lies in the frame of its longest side, and which of its places are free.
function roofSpace(outline, y) {
  const inner = roomOn(outline, 1.6);
  if (!inner) return null;
  const lengths = outline.map(([x, z], i) => {
      const [nx, nz] = outline[(i + 1) % outline.length];
      return Math.hypot(nx - x, nz - z);
    }),
    longest = lengths.indexOf(Math.max(...lengths)),
    { frame } = wallFrame(outline[longest], outline[(longest + 1) % outline.length], y),
    along = inner.map(([x, z]) => (x - frame.x) * frame.ax + (z - frame.z) * frame.az),
    outward = inner.map(([x, z]) => (x - frame.x) * frame.nx + (z - frame.z) * frame.nz),
    taken = [],
    at = (u, out) => [frame.x + frame.ax * u + frame.nx * out, frame.z + frame.az * u + frame.nz * out],
    isOn = (u, out, half, broad) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].every(([s, t]) => insidePolygon(inner, ...at(u + s * half, out + t * broad)));
  return {
    ...{ frame, at, isOn },
    ...{ left: Math.min(...along), right: Math.max(...along), rear: Math.min(...outward), front: Math.max(...outward) },
    // takes a place for a thing `half` and `broad` to each side of its middle, or tells that it does not fit
    stand(u, out, half, broad = half) {
      if (!isOn(u, out, half, broad) || taken.some(([a, b, c, d]) => u + half > a && u - half < b && out + broad > c && out - broad < d))
        return false;
      taken.push([u - half - 0.35, u + half + 0.35, out - broad - 0.35, out + broad + 0.35]);
      return true;
    },
  };
}

// Where the covering was mended, and the slabs one walks on from the door to the machines.
function mendRoof({ walls, dress, level }, space, floor, pick) {
  const { left, right, rear, front, isOn } = space,
    tone = dress.roof.colour,
    count = level === LEVEL.far ? 6 : 9;
  for (let i = 0; i < count; i++) {
    const [half, broad] = [1.2 + pick(200 + i) * (right - left) * 0.16, 1 + pick(220 + i) * (front - rear) * 0.16],
      [u, out] = [left + (right - left) * pick(240 + i), rear + (front - rear) * pick(260 + i)],
      by = pick(280 + i) < 0.7 ? 0.38 + 0.3 * pick(300 + i) : 1.3;
    if (!isOn(u, out, half, broad)) continue;
    walls.use(
      SURFACE.felt,
      tone.map(n => Math.min(0.6, n * by)),
      0.7,
      dress.seed + i,
    );
    walls.slab([u - half, u + half], [floor, floor + 0.03 + i * 0.004], [out - broad, out + broad], SIDE.top);
  }
}

/**
 * Fills a large flat roof.
 *
 * @param {import('./city-window.js').HouseWork & { age: number }} work The house: its `style` and `age` say what stands on such a roof, its `chance` how much of it and where; it goes
 *   to its `walls` and `glass`, in the colours of its `dress`.
 * @param {{ outline: number[][], y: number, floor: number, top: number }} roof Its outline, the height of the house's foot in the world, the roof's own height and
 *   that of the walls round it, over the foot, metres.
 * @returns {boolean} False where nothing would find room.
 */
export function fillLargeRoof(work, { outline, y, floor, top }) {
  const { walls, glass, style, dress, chance, age, level } = work,
    space = roofSpace(outline, y);
  if (!space) return false;
  const { frame, left, right, rear, front, stand } = space,
    [wide, deep] = [right - left, front - rear],
    isHome = style.uses[0] === 'home',
    isFar = level === LEVEL.far,
    pick = i => chance(i, 7, 112),
    onFrame = () => {
      walls.place(frame, VIEW);
      glass.place(frame, VIEW);
    },
    put = (name, u, out, v, i, grown = 1) => {
      const [x, z] = space.at(u, out),
        at = { ...frame, x, z, y: y + v };
      walls.place(at, VIEW);
      glass.place(at, VIEW);
      buildRoofThing(work, name, pick(i), grown);
      onFrame();
    };
  onFrame();
  mendRoof(work, space, floor, pick);
  const share = isHome ? 0.28 : 0.4,
    [halfWide, halfDeep] = [wide * (share + 0.12 * pick(0)) * 0.5, deep * (0.34 + 0.16 * pick(1)) * 0.5],
    [middle, centre] = [(left + right) / 2 + (pick(2) - 0.5) * wide * 0.2, (rear + front) / 2 + (pick(3) - 0.5) * deep * 0.24],
    high = Math.max(3.4, Math.min(8.5, Math.min(wide, deep) * 0.2)) * (0.8 + 0.4 * pick(4)),
    hasHouse = stand(middle, centre, halfWide, halfDeep);
  if (hasHouse)
    machineHouse(
      work,
      [middle - halfWide, middle + halfWide],
      [centre - halfDeep, centre + halfDeep],
      floor,
      high,
      age < 72 && pick(5) < 0.6,
    );
  // tanks of staves stand on the house of the machines, two or three together; what is younger has cooling towers there
  const roof = floor + (hasHouse ? high - 0.5 : 0);
  if (age > 45) {
    const tanks = 1 + Math.floor(pick(6) * 2.6);
    for (let i = 0; i < tanks; i++) {
      const u = middle + (i - (tanks - 1) / 2) * 5.2;
      if (Math.abs(u - middle) < halfWide - 2 || !hasHouse) put('waterTank', u, centre, roof, 20 + i, TANK);
    }
  } else if (hasHouse && !isHome) {
    const size = Math.min(4.6, halfDeep * 1.1),
      count = Math.min(5, Math.floor((halfWide * 2 - 1) / (size + 0.5)));
    for (let i = 0; i < count; i++) coolingTower(work, middle + (i - (count - 1) / 2) * (size + 0.5), centre, roof, size);
  }
  if (wide > 16 && (isHome || dress.seed % 4 === 0)) {
    const [half, broad] = [wide * 0.12, deep * 0.34],
      side = pick(7) < 0.5 ? -1 : 1;
    for (const u of [middle + side * (halfWide + half + 1), middle - side * (halfWide + half + 1)]) {
      if (!stand(u, (rear + front) / 2, half, broad)) continue;
      deckGarden(work, [u - half, u + half], [(rear + front) / 2 - broad, (rear + front) / 2 + broad], floor);
      break;
    }
  }
  if (!isHome && top > 90 && age < 70 && front - centre - halfDeep > 3.4 && stand(middle, front - 1.4, 2, 1))
    cleanersCrane(work, middle, front - 1.4, floor, 2.6 + (top - floor > 2 ? 2 : 0));
  // a broad roof has more than one house on it: another shaft of lifts, a stair, a room of switches, each with its own small things on top
  const more = Math.min(9, Math.floor((wide * deep) / 380));
  for (let i = 0, tries = 0; i < more && tries < 24; tries++) {
    const [half, broad] = [1.8 + pick(320 + tries) * 3.4, 1.6 + pick(350 + tries) * 2.4],
      [u, out] = [left + wide * pick(700 + tries), rear + deep * pick(730 + tries)],
      rises = 2.8 + pick(760 + tries) * 2.6;
    if (!stand(u, out, half + 0.4, broad + 0.4)) continue;
    machineHouse(work, [u - half, u + half], [out - broad, out + broad], floor, rises, i % 2 === 1);
    if (age > 45 && half > 2.4 && pick(780 + tries) < 0.6) put('waterTank', u, out, floor + rises - 0.5, 790 + tries, TANK);
    else if (half > 2.6) fanRow(work, u, out, floor + rises - 0.5, 0.2);
    i++;
  }
  // slabs to walk on, from the door along the machines to the ladders
  walls.use(SURFACE.flags, PADS, 0.5, dress.seed);
  if (hasHouse)
    for (const [way, out] of [
      [1, centre - halfDeep - 1],
      [-1, centre + halfDeep + 1],
    ]) {
      const end = way > 0 ? right - 1 : left + 1,
        [a, b] = [Math.min(middle - way * halfWide, end), Math.max(middle - way * halfWide, end)];
      if (space.isOn((a + b) / 2, out, (b - a) / 2, 0.4)) walls.slab([a, b], [floor, floor + 0.07], [out - 0.4, out + 0.4], SIDE.top);
    }
  // pipes on their feet from the machines to the far ends
  walls.use(SURFACE.metal, [0.42, 0.42, 0.4], 0.6, dress.seed);
  for (let i = 0; i < (hasHouse ? 6 : 0); i++) {
    const way = i % 2 ? -1 : 1,
      out = centre + (pick(140 + i) - 0.5) * halfDeep * 1.6,
      from = middle + way * halfWide,
      long = (way > 0 ? right - from : from - left) * (0.5 + 0.45 * pick(130 + i));
    if (long > 3 && space.isOn(from + way * long, out, 0.3, 0.3))
      walls.bar([from, floor + 0.34, out], [from + way * long, floor + 0.34, out], (isFar ? 0.18 : 0.11) + 0.1 * pick(150 + i));
  }
  // the rest in rows, as fitters set them, thicker about the machines
  // (vents and aerials are too thin to be seen from afar)
  const small = isFar
      ? ['cooler', 'duct', 'fans', 'stairHead', 'cooler', 'hatch', 'duct', 'roofLight']
      : age < 45
        ? ['cooler', 'cooler', 'fans', 'duct', 'sunPanels', 'cooler', 'fans', 'hatch', 'roofLight']
        : ['fans', 'cooler', 'duct', 'roofLight', 'stairHead', 'hatch', 'aerial', 'cooler', 'vents'],
    step = Math.max(4.4, Math.sqrt((wide * deep) / (isFar ? 60 : 120)));
  let number = 0;
  for (let out = rear + 2; out < front - 1.5; out += step)
    for (let u = left + 2.4; u < right - 2; u += step) {
      const i = 400 + number++ * 4;
      if (pick(i) > 0.8) continue;
      const name = small[Math.floor(pick(i + 1) * small.length)],
        half = { duct: 3.6, sunPanels: 2.6, stairHead: 2, fans: 1.9 }[name] ?? 1.4,
        [at, back] = [u + (pick(i + 2) - 0.5) * 1.6, out + (pick(i + 3) - 0.5) * 0.9];
      if (!stand(at, back, half, name === 'duct' || name === 'fans' ? 0.7 : half)) continue;
      if (name === 'fans') fanRow(work, at, back, floor, (pick(i + 1) * 9) % 1);
      else if (name === 'hatch') hatch(work, at, back, floor);
      else put(name, at, back, floor, i + 2);
    }
  if (top < BEACONS) return true;
  // by night a red lamp on what stands highest
  walls.use(SURFACE.lamp, [1, 0.05, 0.03], 0, dress.seed);
  const [half, foot] = [isFar ? 0.6 : 0.16, hasHouse ? floor + high : top];
  walls.bar([middle - halfWide * 0.8, foot, centre], [middle - halfWide * 0.8, foot + 1.6, centre], 0.05);
  walls.slab(
    [middle - halfWide * 0.8 - half, middle - halfWide * 0.8 + half],
    [foot + 1.6, foot + 1.6 + half * 2],
    [centre - half, centre + half],
    SIDE.all,
  );
  return true;
}

/**
 * Sets out the terrace where a tower steps back: a rail on the wall's edge, boxes of plants before homes, a machine or two before offices.
 *
 * @param {import('./city-window.js').HouseWork} work The house: its `style` says whether people live there, its `chance` what stands where; all goes to its `walls`, in the colours
 *   of its `dress`, but for the panes a machine may have, which go to its `glass`.
 * @param {{ outline: number[][], roles: string[], y: number, floor: number, top: number }} roof As {@link fillLargeRoof} takes it, with what its sides look at.
 */
export function fillTerrace(work, { outline, roles, y, floor, top }) {
  const { walls, glass, style, chance, dress, level } = work,
    home = style.uses[0] === 'home' || dress.seed % 5 === 0;
  outline.forEach((from, i) => {
    if (roles[i] !== 'street') return;
    const { frame, length } = wallFrame(from, outline[(i + 1) % outline.length], y);
    if (length < 9) return;
    walls.place(frame, VIEW);
    if (level === LEVEL.near) {
      walls.use(SURFACE.metal, DULL, 0.5, dress.seed);
      for (const v of [0.5, 0.95]) walls.bar([0.3, top + v, -0.16], [length - 0.3, top + v, -0.16], 0.022);
      for (let u = 0.3; u < length; u += 1.8) walls.bar([u, top, -0.16], [u, top + 0.95, -0.16], 0.022);
    }
    for (let k = 1; k * 5 < length - 3; k++) {
      const pick = chance(i * 40 + k, Math.round(floor), 113);
      if (home && pick < 0.62) plantedBox(work, k * 5, -1.25, floor, pick / 0.62);
      else if (!home && pick < 0.16) {
        const at = {
          ...frame,
          x: frame.x + frame.ax * k * 5 - frame.nx * 1.3,
          z: frame.z + frame.az * k * 5 - frame.nz * 1.3,
          y: y + floor,
        };
        walls.place(at, VIEW);
        glass.place(at, VIEW);
        buildRoofThing(work, pick < 0.1 ? 'cooler' : 'vents', pick * 6);
        walls.place(frame, VIEW);
      }
    }
  });
}
