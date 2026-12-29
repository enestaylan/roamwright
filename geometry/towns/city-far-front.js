/**
 * A front as it is seen from afar: all its windows on one face, which the panes' shader divides by storey and bay (`rendering/towns/city-glass.js`). A tower
 * of a thousand windows is then a few faces, its windows keep their edges at every distance, and by night each is lit or dark by itself. Worker-safe.
 *
 * @level part
 * @module
 */
import { FRONT_STEPS, ROOM, skyShare } from '../builder/city-surface.js';
import { ROOM_MOST } from './city-window.js';

/** Added to the seed of a front behind which people work. */
export const OFFICE_FRONT = 128;
const PIERS = 64, // and of one whose piers run up past every storey, the wall between them lying back
  STEP = ROOM_MOST / 255; // metres: how finely a corner tells a room's size

/** How much darker than its frame the solid panels of a curtain wall are. */
export const CURTAIN_DARK = 0.45;

const stepsOf = share => Math.round(Math.max(0, Math.min(1, share)) * (FRONT_STEPS - 1));

/**
 * The number by which a pane says that it is a whole front.
 *
 * @param {number} across The share of its bay that a window takes, 0 to 1; 1 for a band of glass.
 * @param {number} up The share of its storey.
 * @returns {number} A kind of `ROOM`: `front` and more.
 */
export const frontKind = (across, up) => ROOM.front + stepsOf(up) * FRONT_STEPS + stepsOf(across);

/**
 * Lays a face over a front, or over a part of it, that shows a grid of rooms.
 *
 * @param {import('../builder/city-surface.js').CityFaces} glass The panes, its frame set.
 * @param {number[]} across The face's left (`u0`) and right (`u1`), metres along the wall.
 * @param {number[]} up Its foot (`v0`) and top (`v1`), metres.
 * @param {number} out How far out of the wall it lies.
 * @param {{ kind: number, width: number, height: number, seed: number, colour: number[] }} room The kind, the size of one of its rooms, metres, which goes a whole
 *   number of times into the face, and the colour of what is solid between the windows, linear.
 */
export function addRoomGrid(glass, [u0, u1], [v0, v1], out, { kind, width, height, seed, colour }) {
  if (u1 - u0 < 0.05 || v1 - v0 < 0.05) return;
  const { nx, nz } = glass.frame,
    normal = [nx, 0, nz],
    { rise } = glass.view,
    // a corner tells the size in steps: what it says is laid over the face, not the metres, else the rows would drift up a tower
    [wide, high] = [width, height].map(size => Math.max(1, Math.min(255, Math.round(size / STEP))) * STEP),
    // the sky it sees changes up to the roofs opposite, and no more above them
    stops = [v0, ...(rise > v0 + 6 && rise < v1 - 6 ? [rise] : []), v1];
  glass.use(kind, colour, high / ROOM_MOST, seed);
  for (let i = 1; i < stops.length; i++) {
    const start = glass.claim();
    [stops[i - 1], stops[i]].forEach((v, row) =>
      [u0, u1].forEach((u, column) => {
        const along = [((u - u0) / width) * wide, ((v - v0) / height) * high];
        glass.corner(start + row * 2 + column, glass.point(u, v, out), normal, along, [
          wide / ROOM_MOST,
          skyShare(glass.view, v) * glass.shade,
        ]);
      }),
    );
  }
}

// The share of its bay and of its storey that a window of a style takes.
const sharesOf = ({ front, window }, dress) => [
  front === 'strips' || front === 'curtain' ? 1 : front === 'grid' ? 0.86 : front === 'frame' ? Math.min(0.86, dress.share) : dress.share,
  front === 'curtain' ? 1 : front === 'grid' ? 0.7 : window.height,
];
const numberOf = ({ front, uses }, dress, side) =>
  ((dress.seed + (front === 'curtain' ? 0 : side * 29)) & (PIERS - 1)) +
  (front === 'frame' ? PIERS : 0) +
  (uses[0] === 'office' || uses[0] === 'works' ? OFFICE_FRONT : 0);

/**
 * What {@link addRoomGrid} is told of a whole front of a house, from its foot to its top.
 *
 * @param {import('./city-styles.js').CityStyle} style The house's style. @param {object} dress Its own colours (`dressHouse`).
 * @param {number} side The front's number among the house's. @param {number[]} size Its `length` and how `high` it is, metres.
 * @returns {{ kind: number, width: number, height: number, seed: number, colour: number[] }} The windows, in whole bays and storeys.
 */
export function frontLook(style, dress, side, [length, high]) {
  const bay = ((style.bay[0] + style.bay[1]) / 2) * (style.front === 'curtain' ? 2 : 1);
  return {
    kind: frontKind(...sharesOf(style, dress)),
    width: length / Math.max(1, Math.round(length / bay)),
    height: high / Math.max(1, Math.round(high / style.storey)),
    seed: numberOf(style, dress, side),
    colour: style.front === 'curtain' ? dress.wall.colour.map(n => n * CURTAIN_DARK) : dress.wall.colour,
  };
}

/**
 * Builds a front of any division but a curtain wall's in its plainest form.
 *
 * @param {import('./city-window.js').HouseWork} work The house, the frame of the front set on both its builders, `walls` and `glass`.
 * @param {import('./city-facade.js').HouseWall} wall The front.
 * @param {{ floors: number[], storey: number, bays: number[], bay: number, crown: number }} plan How it is divided (`divideFront`).
 */
export function farFront({ walls, glass, style, dress }, wall, { floors, storey, bays, bay, crown }) {
  const [left, right] = [bays[0], bays.at(-1)],
    [foot, top] = [floors[0], floors.at(-1)];
  walls.use(dress.wall.surface, dress.wall.colour, dress.wear, dress.seed);
  if (!storey || bay < 0.75) return walls.panel(0, foot, wall.length, crown);
  walls.panel(0, foot, left, crown);
  walls.panel(right, foot, wall.length, crown);
  walls.panel(left, top, right, crown);
  return addRoomGrid(glass, [left, right], [foot, top], 0, {
    ...{ kind: frontKind(...sharesOf(style, dress)), width: bay, height: storey },
    ...{ colour: dress.wall.colour, seed: numberOf(style, dress, wall.side) },
  });
}

/**
 * Builds a curtain wall in its plainest form.
 *
 * @param {import('./city-window.js').HouseWork} work The house, the frame of the front set on its panes' builder.
 * @param {import('./city-facade.js').HouseWall} wall The front.
 * @param {{ floors: number[], storey: number, bay: number, crown: number }} plan How it is divided (`divideFront`).
 */
export function farCurtain({ glass, dress, style }, wall, { floors, storey, bay, crown }) {
  const width = wall.length / Math.max(1, Math.round(wall.length / (bay * 2)));
  addRoomGrid(glass, [0, wall.length], [floors[0], crown], 0, {
    ...{ kind: frontKind(1, 1), width, height: storey },
    ...{ colour: dress.wall.colour.map(n => n * CURTAIN_DARK), seed: numberOf(style, dress, wall.side) },
  });
}
