/**
 * The body of a house kit's building: its storeys, jetties, carriage arch, openings, timber framing and balcony. Worker-safe.
 *
 * @level whole
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { clamp } from '../../math/numbers/scalar.js';
import { C, TRS, without } from '../builder/primitives.js';
import { facePut } from './house-kit-frame.js';
import { kitBoards } from './house-kit-boards.js';
import { createDoorstep } from './house-kit-doorstep.js';
import { cornerWear } from './house-kit-wear.js';
import { DRESS_SALT as SALT } from './window-dress.js';

const STOREY_BAND = 0.07; // metres a storey band stands out from the wall it rings
const FLOWER_SHARE = 0.3; // the share of houses with a flower box under a first-floor window, where the style does not say

/**
 * A body house's door column and whether it has a shop front, from its rolls (window-dress.js), so that its far version knows
 * them as well (house kit's `farDress`).
 * @param {object} house - The house (its `dress` and `st`).
 * @param {{ doorCol?: number, shop?: boolean, plain?: boolean }} o - The body's options (or the spec).
 * @returns {{ doorCol: number, shop: boolean }} The door's column before it is taken modulo a face's columns (0..15).
 */
export function bodyChoices(house, o) {
  const dress = house.dress;
  return {
    doorCol: o.doorCol ?? (dress.fraction(0, 0, 0, SALT.door) * 16) | 0,
    shop: o.shop !== undefined ? !!o.shop : !o.plain && dress.under(0, 0, 0, SALT.shop, house.st.shops),
  };
}

/**
 * The body of a house kit's buildings, bound to its shapes, palette and openings.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {object} o.palette - The house palette.
 * @param {object} o.openings - The kit's openings (`createHouseKitOpenings`).
 * @returns {{kitBody: Function}} `kitBody(kit, house, w, d, h, o)`: the storeys, openings, timber and balcony of a rectangular
 * building w by d and h high (metres); o: `n` storeys, `plain`, `timber`, `party` (how high neighbours cover its back, +x and
 * -x sides), `found` (metres of foundation under its front), `arch`, `center`, `shop`, `noBal`, `lite`, `doorCol`, `door`,
 * `sideSkip`, `skip` (the share of windows left out on every face, front and back too: a tower's few openings), `bay` (a
 * loading bay: a cart door in the front, a loft door with a hoist beam in the top storey above it), `boarded` (planks across its
 * front's ground-storey door and a share of its windows: house-kit-boards.js), `hollow` (no floor between
 * its storeys, and no jetty: a building whose inside the world raises itself, a stair climbing through a trapdoor or a hall
 * open to the roof, shows that inside through the storey lines). Returns { n, sh, jet,
 * timber, hd, hw }: storeys, storey height, jetty, whether framed, and its top half-sizes. Where the house keeps `openings`
 * (an array), each window, door and shop front laid is pushed to it, five numbers a piece: its wall's placer (`facePut`),
 * metres along the wall, its head's height, its width and its storey's top.
 */
export function createHouseKitBody({ U: shapes, palette, openings }) {
  const { doorstep } = createDoorstep({ U: shapes });
  const WARM = palette.windowLight,
    { kitDoor, kitShop, kitWindow } = openings;
  const NO_PARTY = [0, 0, 0]; // a house's party walls: how high its neighbours cover its back, its +x side and its -x side
  let openStoreys = null; // a hollow building's storey shells, made with the first one: the ground's without its top, the middle ones open both ways
  // One storey's walls from y up sh, w by d: closed, or for a hollow building of n storeys open where storey meets storey.
  function storeyBox(B, hollow, i, n, x, y, w, sh, d, color) {
    if (!hollow) return B.box(x, y, 0, w, sh, d, color);
    openStoreys ??= { ground: without(shapes.box, '+y'), middle: without(shapes.box, '+y', '-y') };
    const shape = i === 0 ? openStoreys.ground : i === n - 1 ? shapes.boxFootless : openStoreys.middle;
    return B.add(shape, color, TRS(x, y, 0, w, sh, d));
  }
  // A loading bay's loft door under the eaves: an opening behind two shutter leaves standing open, a sill, and a hoist beam
  // over it with its pulley. u, y0: its centre along the face and the floor of its storey; lw, lh: its opening (metres).
  function kitLoft(kit, house, put, u, y0, lw, lh) {
    const tim = house.tim;
    put(kit.glass, shapes.quad, dim(tim, 0.35), u, y0 + 0.2, 0.035, lw, lh, 1);
    for (const sg of [-1, 1])
      put(kit.wood, shapes.boxF, dim(tim, sg < 0 ? 0.92 : 1.04), u + sg * (lw / 2 + lw * 0.24), y0 + 0.24, 0.09, lw * 0.48, lh - 0.1, 0.1);
    put(kit.stone, shapes.boxF, house.trim, u, y0 + 0.08, 0.16, lw + 0.3, 0.16, 0.34);
    put(kit.wood, shapes.box, tim, u, y0 + lh + 0.32, 0.6, 0.24, 0.28, 1.5);
    put(kit.wood, shapes.cyl6, tim, u, y0 + lh + 0.16, 1.2, 0.24, 0.12, 0.24, 0, 0, Math.PI / 2);
  }
  // A stone balcony on the front of the first floor.
  function balcony({ width, depth, jet, storeyHeight, kit, house }) {
    const put = facePut(0, width / 2, depth / 2 + jet),
      bw = Math.min(width - 1.4, 3.2),
      y = storeyHeight,
      nb = Math.round(bw / 0.28);
    put(kit.stone, shapes.box, house.trim, 0, y - 0.12, 0.5, bw, 0.14, 1.0);
    for (const sg of [-1, 1]) {
      put(kit.stone, shapes.box, house.trim, sg * (bw / 2 - 0.25), y - 0.5, 0.3, 0.2, 0.4, 0.6);
      put(kit.stone, shapes.box, house.trim, sg * (bw / 2 - 0.05), y + 0.8, 0.5, 0.09, 0.09, 0.95);
    }
    for (let k = 0; k <= nb; k++) put(kit.stone, shapes.box, house.trim, (k / nb - 0.5) * (bw - 0.1), y, 0.93, 0.07, 0.8, 0.07);
    put(kit.stone, shapes.box, house.trim, 0, y + 0.8, 0.93, bw, 0.09, 0.13);
  }

  // The timber frame of one face of an upper storey: posts between the columns of windows, three rails, and a brace at each corner.
  function framedFace({ columnCount, put, kit, house, pitch, faceWidth, y0, storeyHeight }) {
    for (let k = 0; k <= columnCount; k++)
      put(
        kit.wood,
        shapes.boxF,
        house.tim,
        clamp((k - columnCount / 2) * pitch, -faceWidth / 2 + 0.1, faceWidth / 2 - 0.1),
        y0,
        0.035,
        0.19,
        storeyHeight,
        0.07,
      );
    put(kit.wood, shapes.boxF, house.tim, 0, y0 + 0.02, 0.03, faceWidth, 0.17, 0.06);
    put(kit.wood, shapes.boxF, house.tim, 0, y0 + 0.62, 0.03, faceWidth, 0.13, 0.06);
    put(kit.wood, shapes.boxF, house.tim, 0, y0 + storeyHeight - 0.2, 0.03, faceWidth, 0.18, 0.06);
    const run = Math.min(pitch - 0.3, 1.1),
      bl = Math.hypot(run, 0.6),
      an = Math.atan2(run, 0.6);
    put(kit.wood, shapes.boxF, house.tim, -faceWidth / 2 + 0.2, y0 + 0.08, 0.03, 0.12, bl, 0.055, -an);
    put(kit.wood, shapes.boxF, house.tim, faceWidth / 2 - 0.2, y0 + 0.08, 0.03, 0.12, bl, 0.055, an);
  }

  // The storeys over the first: the walls of each, and between two of them the beams a jetty rests on or a band of stone.
  function upperStoreys({ n, jet, UP, hollow, storeyHeight, width, depth, col, kit, house, timber }) {
    for (let i = 1; i < n; i++) {
      const j = jet * i,
        ew = jet ? 0.08 * i : 0;
      storeyBox(UP, hollow, i, n, 0, i * storeyHeight, width + ew * 2, storeyHeight, depth + j * 2, col);
      if (jet)
        for (const sg of [1, -1]) {
          kit.wood.box(0, i * storeyHeight - 0.2, sg * (depth / 2 + j - 0.1), width + ew * 2 + 0.08, 0.24, 0.26, house.tim);
          const nj = Math.max(2, Math.round(width / 1.5));
          for (let k = 0; k <= nj; k++)
            kit.wood.box((k / nj - 0.5) * (width - 0.3), i * storeyHeight - 0.44, sg * (depth / 2 + j - 0.32), 0.17, 0.26, 0.6, house.tim);
        }
      else if (!timber && !hollow) kit.stone.box(0, i * storeyHeight - 0.09, 0, width + 0.14, 0.18, depth + 0.14, house.trim);
      else if (!timber)
        for (const side of [-1, 1]) {
          // a hollow building's storey band only rings its walls, standing out from them as the solid one does
          kit.stone.box(
            0,
            i * storeyHeight - 0.09,
            side * (depth / 2 + STOREY_BAND / 2),
            width + STOREY_BAND * 2,
            0.18,
            STOREY_BAND,
            house.trim,
          );
          kit.stone.box(side * (width / 2 + STOREY_BAND / 2), i * storeyHeight - 0.09, 0, STOREY_BAND, 0.18, depth, house.trim);
        }
    }
  }

  // The ground storey of a house with a carriage arch through it: the walls beside and over the way, the arch's spandrels and soffit, and
  // on both fronts the dressed stones round it and a wheel-guard at each jamb.
  function archedStorey({ width, archWidth, archHeight, kit, footing, depth, house, ground, hollow, n, storeyHeight, gcol }) {
    const pw = (width - archWidth) / 2,
      px = (width + archWidth) / 4,
      radius = archWidth / 2,
      springY = archHeight - radius,
      NS = 10;
    for (const sg of [-1, 1]) {
      kit.stone.box(sg * px, -2.4 - footing, 0, pw + 0.13, 3.0 + footing, depth + 0.26, house.plinth);
      storeyBox(ground, hollow, 0, n, sg * px, 0, pw, storeyHeight, depth, gcol);
    }
    storeyBox(ground, hollow, 0, n, 0, archHeight, archWidth, storeyHeight - archHeight, depth, gcol);
    for (let q = 0; q < NS; q++) {
      // the arch itself: spandrels on both fronts and the soffit between them
      const a0 = (Math.PI * q) / NS,
        a1 = (Math.PI * (q + 1)) / NS,
        x0 = radius * Math.cos(a0),
        y0 = springY + radius * Math.sin(a0),
        x1 = radius * Math.cos(a1),
        y1 = springY + radius * Math.sin(a1),
        middleAngle = (a0 + a1) / 2;
      for (const sg of [1, -1]) {
        const z = (sg * depth) / 2,
          A = sg > 0 ? [x0, y0, x1, y1] : [x1, y1, x0, y0];
        ground.raw(A[0], A[1], z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
        ground.raw(A[0], archHeight, z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
        ground.raw(A[2], archHeight, z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
        ground.raw(A[0], A[1], z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
        ground.raw(A[2], archHeight, z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
        ground.raw(A[2], A[3], z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
      }
      const nx = -Math.cos(middleAngle),
        ny = -Math.sin(middleAngle),
        k = 0.62;
      for (const [xa, ya, za] of [
        [x0, y0, depth / 2],
        [x1, y1, depth / 2],
        [x1, y1, -depth / 2],
        [x0, y0, depth / 2],
        [x1, y1, -depth / 2],
        [x0, y0, -depth / 2],
      ])
        ground.raw(xa, ya, za, nx, ny, 0, gcol[0] * k, gcol[1] * k, gcol[2] * k);
    }
    for (const f of [0, 1]) {
      const put = facePut(f, width / 2, depth / 2); // dressed stones round the opening, and a wheel-guard at each jamb
      for (let voussoir = 0; voussoir < 9; voussoir++) {
        const a = (Math.PI * (voussoir + 0.5)) / 9;
        put(
          kit.stone,
          shapes.boxF,
          voussoir === 4 ? dim(house.trim, 1.1) : dim(house.trim, voussoir % 2 ? 0.94 : 1),
          radius * Math.cos(a),
          springY + radius * Math.sin(a),
          voussoir === 4 ? 0.06 : 0.045,
          ((radius + (voussoir === 4 ? 0.5 : 0.36)) * Math.PI) / 9 + 0.01,
          voussoir === 4 ? 0.5 : 0.36,
          voussoir === 4 ? 0.12 : 0.09,
          a - Math.PI / 2,
        );
      }
      for (const sg of [-1, 1]) {
        put(kit.stone, shapes.boxF, house.trim, sg * (radius + 0.2), 0, 0.05, 0.4, springY, 0.1);
        put(kit.stone, shapes.cyl6, house.plinth, sg * (radius - 0.02), -0.2, 0.12, 0.34, 0.85, 0.34);
      }
    }
  }

  // Storeys, openings, timber and balcony of a rectangular building; returns its storey count and top half-sizes.
  function kitBody(kit, house, width, depth, height, options = {}) {
    const { R: rand, st: style, col } = house,
      n = options.n || Math.max(1, Math.round(height / style.storey)),
      storeyHeight = height / n,
      hollow = !!options.hollow && n > 1;
    const rolledJet = !options.plain && n > 1 && rand() < style.jetty ? 0.24 + rand() * 0.14 : 0,
      jet = hollow ? 0 : rolledJet, // a jetty's overhang would stand open underneath a hollow storey; rolled all the same, so the stream runs on
      rolled = !options.plain && n > 1 && rand() < style.timber, // drawn even where the spec says, so the house's stream runs on as it always did
      timber = options.timber === undefined ? rolled : !options.plain && n > 1 && options.timber;
    // a house of rubble stone is built of it to the eaves, unless its upper storeys are framed
    const ground = house.rubble ? kit.rubble : style.material === 'stone' ? kit.stone : style.material === 'wood' ? kit.wood : kit.wall,
      UP = house.rubble && !timber ? kit.rubble : style.material === 'wood' ? kit.wood : kit.wall;
    const party = options.party || NO_PARTY,
      footing = options.found || 0,
      gcol = style.material === 'stone' ? [col[0] * 0.78 + 0.04, col[1] * 0.78 + 0.04, col[2] * 0.78 + 0.04] : col;
    const archWidth = options.arch ? Math.min(2.9, width - 2.3) : 0,
      archHeight = Math.min(storeyHeight - 0.3, archWidth / 2 + 1.55); // a carriage arch through the ground floor: its width and the height of its crown
    if (archWidth > 0) {
      archedStorey({ width, archWidth, archHeight, kit, footing, depth, house, ground, hollow, n, storeyHeight, gcol });
    } else {
      kit.stone.box(0, -2.4 - footing, 0, width + 0.26, 3.0 + footing, depth + 0.26, house.plinth);
      storeyBox(ground, hollow, 0, n, 0, 0, width, storeyHeight, depth, gcol);
      if (ground === kit.wall)
        cornerWear(kit.stone, house.dress, { w: width, d: depth, y0: 0.6, y1: storeyHeight - 0.3, color: dim(house.trim, 0.72), party });
    }
    upperStoreys({ n, jet, UP, hollow, storeyHeight, width, depth, col, kit, house, timber });
    const { doorCol, shop } = bodyChoices(house, options),
      dress = house.dress, // each window's choices are its own rolls, which its far version reads too
      wh0 = Math.min(style.windowH, storeyHeight - 1.45),
      flower = rand() < (style.flowers ?? FLOWER_SHARE) ? C(pickR(rand, [0xb03a3a, 0xd0a030, 0xc060a0, 0xe0e0d0]), 0.1, rand) : null;
    for (let i = 0; i < n; i++) {
      const j = jet * i,
        ew = jet ? 0.08 * i : 0,
        y0 = i * storeyHeight;
      for (let face = 0; face < 4; face++) {
        const hid = face > 0 ? party[face - 1] : 0; // how high a neighbour's wall covers this face
        if (hid > y0 + storeyHeight - 0.4) continue;
        const faceWidth = face < 2 ? width + ew * 2 : depth + j * 2,
          put = facePut(face, width / 2 + ew, depth / 2 + j),
          side = face > 1;
        let columnCount = Math.max(1, Math.floor((faceWidth - 0.7) / (style.windowW + 1.2)));
        if (options.center && face === 0 && columnCount % 2 === 0) columnCount--;
        const pitch = faceWidth / columnCount,
          doorColumn = options.center ? (columnCount - 1) >> 1 : doorCol % columnCount;
        if (!(hid > y0 + 1.5) && !(archWidth > 0 && i === 0 && face < 2))
          for (let k = 0; k < columnCount; k++) {
            const u = (k + 0.5 - columnCount / 2) * pitch;
            if (i === 0 && face === 0 && k === doorColumn) {
              const door = options.bay ? { w: Math.min(3.2, pitch * 2 - 1.3), h: Math.min(3, storeyHeight - 0.4) } : options.door;
              kitDoor(kit, house, put, u, door);
              house.openings?.push(put, u, (door?.h ?? 2.1) + 0.2, door?.w ?? 1.05, storeyHeight);
              continue;
            }
            if (options.bay && face === 0 && Math.abs(k - doorColumn) === 1 && i === 0) continue; // the cart door's breadth
            if (options.bay && face === 0 && k === doorColumn && i === n - 1) {
              kitLoft(kit, house, put, u, y0, Math.min(1.8, pitch - 0.5), Math.min(1.9, storeyHeight - 0.6));
              continue;
            }
            if (
              i === 0 &&
              face === 0 &&
              shop &&
              columnCount > 1 &&
              k === (doorColumn === columnCount - 1 ? doorColumn - 1 : doorColumn + 1)
            ) {
              kitShop(kit, house, put, u, Math.min(pitch - 0.5, 2.3));
              house.openings?.push(put, u, 2.4, Math.min(pitch - 0.5, 2.3), storeyHeight);
              continue;
            }
            if (side && dress.under(face, i, k, SALT.sideSkip, options.sideSkip ?? 0.4)) continue;
            if (options.skip && dress.under(face, i, k, SALT.skip, options.skip)) continue;
            if (i === 0 && style.material === 'wood' && dress.under(face, i, k, SALT.woodSkip, 0.4)) continue;
            const sill = y0 + (i === 0 ? 1.05 : 0.88),
              wh = i === 0 ? Math.min(wh0, storeyHeight - 1.7) : wh0;
            house.openings?.push(put, u, sill + wh, style.windowW, y0 + storeyHeight);
            kitWindow(kit, put, u, sill, style.windowW, wh, {
              frame: house.frame,
              lit: dress.under(face, i, k, SALT.lit, house.litP) ? WARM[(dress.fraction(face, i, k, SALT.warm) * 3) | 0] : null,
              sill: house.trim,
              lintel: style.material === 'stone' && (i === 0 || !timber) ? house.trim : null,
              shut: house.hasShut && !side ? house.shut : null,
              box: flower && i === 1 && face === 0 ? flower : null,
              drop: i === 0 ? 0.8 : 0.62,
              lite: options.lite && face > 0,
              arched: house.arched,
              pick: salt => dress.fraction(face, i, k, salt),
            });
          }
        if (i === 0 && face === 0 && !options.center && !options.bay && !options.plain && !(archWidth > 0))
          for (let k = 0; k < columnCount; k++)
            if (k !== doorColumn && !(shop && columnCount > 1 && k === (doorColumn === columnCount - 1 ? doorColumn - 1 : doorColumn + 1)))
              doorstep(kit, dress, put, {
                bay: k,
                u: (k + 0.5 - columnCount / 2) * pitch,
                width: pitch - 0.5,
                timber: house.tim,
                found: options.found,
              });
        if (options.boarded && i === 0 && face === 0 && !(archWidth > 0))
          kitBoards(kit, shapes, put, house, { columns: columnCount, pitch, door: doorColumn });
        if (timber && i > 0) {
          framedFace({ columnCount, put, kit, house, pitch, faceWidth, y0, storeyHeight });
        }
      }
    }
    if (n > 1 && !options.plain && !options.noBal && rand() < style.balconies) {
      balcony({ width, depth, jet, storeyHeight, kit, house });
    }
    return { n, sh: storeyHeight, jet, timber, hd: depth / 2 + jet * (n - 1), hw: width / 2 + (jet ? 0.08 * (n - 1) : 0) };
  }

  return { kitBody };
}
