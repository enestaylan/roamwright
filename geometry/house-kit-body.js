// The body of a house kit's building: its storeys, jetties, carriage arch, openings, timber framing and balcony. Worker-safe.
import { dim } from '../math/color.js';
import { pickR } from '../math/random.js';
import { clamp } from '../math/scalar.js';
import { C, TRS, without } from './primitives.js';
import { facePut } from './house-kit-frame.js';
import { kitBoards } from './house-kit-boards.js';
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
export function createHouseKitBody({ U, palette, openings }) {
  const WARM = palette.windowLight,
    { kitDoor, kitShop, kitWindow } = openings;
  const NO_PARTY = [0, 0, 0]; // a house's party walls: how high its neighbours cover its back, its +x side and its -x side
  let openStoreys = null; // a hollow building's storey shells, made with the first one: the ground's without its top, the middle ones open both ways
  // One storey's walls from y up sh, w by d: closed, or for a hollow building of n storeys open where storey meets storey.
  function storeyBox(B, hollow, i, n, x, y, w, sh, d, color) {
    if (!hollow) return B.box(x, y, 0, w, sh, d, color);
    openStoreys ??= { ground: without(U.box, '+y'), middle: without(U.box, '+y', '-y') };
    const shape = i === 0 ? openStoreys.ground : i === n - 1 ? U.boxFootless : openStoreys.middle;
    return B.add(shape, color, TRS(x, y, 0, w, sh, d));
  }
  // A loading bay's loft door under the eaves: an opening behind two shutter leaves standing open, a sill, and a hoist beam
  // over it with its pulley. u, y0: its centre along the face and the floor of its storey; lw, lh: its opening (metres).
  function kitLoft(kit, house, put, u, y0, lw, lh) {
    const tim = house.tim;
    put(kit.glass, U.quad, dim(tim, 0.35), u, y0 + 0.2, 0.035, lw, lh, 1);
    for (const sg of [-1, 1])
      put(kit.wood, U.boxF, dim(tim, sg < 0 ? 0.92 : 1.04), u + sg * (lw / 2 + lw * 0.24), y0 + 0.24, 0.09, lw * 0.48, lh - 0.1, 0.1);
    put(kit.stone, U.boxF, house.trim, u, y0 + 0.08, 0.16, lw + 0.3, 0.16, 0.34);
    put(kit.wood, U.box, tim, u, y0 + lh + 0.32, 0.6, 0.24, 0.28, 1.5);
    put(kit.wood, U.cyl6, tim, u, y0 + lh + 0.16, 1.2, 0.24, 0.12, 0.24, 0, 0, Math.PI / 2);
  }
  // Storeys, openings, timber and balcony of a rectangular building; returns its storey count and top half-sizes.
  function kitBody(kit, house, w, d, h, o = {}) {
    const { R: rand, st, col } = house,
      n = o.n || Math.max(1, Math.round(h / st.storey)),
      sh = h / n,
      hollow = !!o.hollow && n > 1;
    const rolledJet = !o.plain && n > 1 && rand() < st.jetty ? 0.24 + rand() * 0.14 : 0,
      jet = hollow ? 0 : rolledJet, // a jetty's overhang would stand open underneath a hollow storey; rolled all the same, so the stream runs on
      rolled = !o.plain && n > 1 && rand() < st.timber, // drawn even where the spec says, so the house's stream runs on as it always did
      timber = o.timber === undefined ? rolled : !o.plain && n > 1 && o.timber;
    // a house of rubble stone is built of it to the eaves, unless its upper storeys are framed
    const G = house.rubble ? kit.rubble : st.material === 'stone' ? kit.stone : st.material === 'wood' ? kit.wood : kit.wall,
      UP = house.rubble && !timber ? kit.rubble : st.material === 'wood' ? kit.wood : kit.wall;
    const party = o.party || NO_PARTY,
      fd = o.found || 0,
      gcol = st.material === 'stone' ? [col[0] * 0.78 + 0.04, col[1] * 0.78 + 0.04, col[2] * 0.78 + 0.04] : col;
    const aw = o.arch ? Math.min(2.9, w - 2.3) : 0,
      ah = Math.min(sh - 0.3, aw / 2 + 1.55); // a carriage arch through the ground floor: its width and the height of its crown
    if (aw > 0) {
      const pw = (w - aw) / 2,
        px = (w + aw) / 4,
        r = aw / 2,
        sp = ah - r,
        NS = 10;
      for (const sg of [-1, 1]) {
        kit.stone.box(sg * px, -2.4 - fd, 0, pw + 0.13, 3.0 + fd, d + 0.26, house.plinth);
        storeyBox(G, hollow, 0, n, sg * px, 0, pw, sh, d, gcol);
      }
      storeyBox(G, hollow, 0, n, 0, ah, aw, sh - ah, d, gcol);
      for (let q = 0; q < NS; q++) {
        // the arch itself: spandrels on both fronts and the soffit between them
        const a0 = (Math.PI * q) / NS,
          a1 = (Math.PI * (q + 1)) / NS,
          x0 = r * Math.cos(a0),
          y0 = sp + r * Math.sin(a0),
          x1 = r * Math.cos(a1),
          y1 = sp + r * Math.sin(a1),
          am = (a0 + a1) / 2;
        for (const sg of [1, -1]) {
          const z = (sg * d) / 2,
            A = sg > 0 ? [x0, y0, x1, y1] : [x1, y1, x0, y0];
          G.raw(A[0], A[1], z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
          G.raw(A[0], ah, z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
          G.raw(A[2], ah, z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
          G.raw(A[0], A[1], z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
          G.raw(A[2], ah, z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
          G.raw(A[2], A[3], z, 0, 0, sg, gcol[0], gcol[1], gcol[2]);
        }
        const nx = -Math.cos(am),
          ny = -Math.sin(am),
          k = 0.62;
        for (const [xa, ya, za] of [
          [x0, y0, d / 2],
          [x1, y1, d / 2],
          [x1, y1, -d / 2],
          [x0, y0, d / 2],
          [x1, y1, -d / 2],
          [x0, y0, -d / 2],
        ])
          G.raw(xa, ya, za, nx, ny, 0, gcol[0] * k, gcol[1] * k, gcol[2] * k);
      }
      for (const f of [0, 1]) {
        const put = facePut(f, w / 2, d / 2); // dressed stones round the opening, and a wheel-guard at each jamb
        for (let q = 0; q < 9; q++) {
          const a = (Math.PI * (q + 0.5)) / 9;
          put(
            kit.stone,
            U.boxF,
            q === 4 ? dim(house.trim, 1.1) : dim(house.trim, q % 2 ? 0.94 : 1),
            r * Math.cos(a),
            sp + r * Math.sin(a),
            q === 4 ? 0.06 : 0.045,
            ((r + (q === 4 ? 0.5 : 0.36)) * Math.PI) / 9 + 0.01,
            q === 4 ? 0.5 : 0.36,
            q === 4 ? 0.12 : 0.09,
            a - Math.PI / 2,
          );
        }
        for (const sg of [-1, 1]) {
          put(kit.stone, U.boxF, house.trim, sg * (r + 0.2), 0, 0.05, 0.4, sp, 0.1);
          put(kit.stone, U.cyl6, house.plinth, sg * (r - 0.02), -0.2, 0.12, 0.34, 0.85, 0.34);
        }
      }
    } else {
      kit.stone.box(0, -2.4 - fd, 0, w + 0.26, 3.0 + fd, d + 0.26, house.plinth);
      storeyBox(G, hollow, 0, n, 0, 0, w, sh, d, gcol);
    }
    for (let i = 1; i < n; i++) {
      const j = jet * i,
        ew = jet ? 0.08 * i : 0;
      storeyBox(UP, hollow, i, n, 0, i * sh, w + ew * 2, sh, d + j * 2, col);
      if (jet)
        for (const sg of [1, -1]) {
          kit.wood.box(0, i * sh - 0.2, sg * (d / 2 + j - 0.1), w + ew * 2 + 0.08, 0.24, 0.26, house.tim);
          const nj = Math.max(2, Math.round(w / 1.5));
          for (let k = 0; k <= nj; k++)
            kit.wood.box((k / nj - 0.5) * (w - 0.3), i * sh - 0.44, sg * (d / 2 + j - 0.32), 0.17, 0.26, 0.6, house.tim);
        }
      else if (!timber && !hollow) kit.stone.box(0, i * sh - 0.09, 0, w + 0.14, 0.18, d + 0.14, house.trim);
      else if (!timber)
        for (const sg of [-1, 1]) {
          // a hollow building's storey band only rings its walls, standing out from them as the solid one does
          kit.stone.box(0, i * sh - 0.09, sg * (d / 2 + STOREY_BAND / 2), w + STOREY_BAND * 2, 0.18, STOREY_BAND, house.trim);
          kit.stone.box(sg * (w / 2 + STOREY_BAND / 2), i * sh - 0.09, 0, STOREY_BAND, 0.18, d, house.trim);
        }
    }
    const { doorCol, shop } = bodyChoices(house, o),
      dress = house.dress, // each window's choices are its own rolls, which its far version reads too
      wh0 = Math.min(st.windowH, sh - 1.45),
      flower = rand() < (st.flowers ?? FLOWER_SHARE) ? C(pickR(rand, [0xb03a3a, 0xd0a030, 0xc060a0, 0xe0e0d0]), 0.1, rand) : null;
    for (let i = 0; i < n; i++) {
      const j = jet * i,
        ew = jet ? 0.08 * i : 0,
        y0 = i * sh;
      for (let f = 0; f < 4; f++) {
        const hid = f > 0 ? party[f - 1] : 0; // how high a neighbour's wall covers this face
        if (hid > y0 + sh - 0.4) continue;
        const fw = f < 2 ? w + ew * 2 : d + j * 2,
          put = facePut(f, w / 2 + ew, d / 2 + j),
          side = f > 1;
        let nc = Math.max(1, Math.floor((fw - 0.7) / (st.windowW + 1.2)));
        if (o.center && f === 0 && nc % 2 === 0) nc--;
        const pitch = fw / nc,
          kd = o.center ? (nc - 1) >> 1 : doorCol % nc;
        if (!(hid > y0 + 1.5) && !(aw > 0 && i === 0 && f < 2))
          for (let k = 0; k < nc; k++) {
            const u = (k + 0.5 - nc / 2) * pitch;
            if (i === 0 && f === 0 && k === kd) {
              const door = o.bay ? { w: Math.min(3.2, pitch * 2 - 1.3), h: Math.min(3, sh - 0.4) } : o.door;
              kitDoor(kit, house, put, u, door);
              house.openings?.push(put, u, (door?.h ?? 2.1) + 0.2, door?.w ?? 1.05, sh);
              continue;
            }
            if (o.bay && f === 0 && Math.abs(k - kd) === 1 && i === 0) continue; // the cart door's breadth
            if (o.bay && f === 0 && k === kd && i === n - 1) {
              kitLoft(kit, house, put, u, y0, Math.min(1.8, pitch - 0.5), Math.min(1.9, sh - 0.6));
              continue;
            }
            if (i === 0 && f === 0 && shop && nc > 1 && k === (kd === nc - 1 ? kd - 1 : kd + 1)) {
              kitShop(kit, house, put, u, Math.min(pitch - 0.5, 2.3));
              house.openings?.push(put, u, 2.4, Math.min(pitch - 0.5, 2.3), sh);
              continue;
            }
            if (side && dress.under(f, i, k, SALT.sideSkip, o.sideSkip ?? 0.4)) continue;
            if (o.skip && dress.under(f, i, k, SALT.skip, o.skip)) continue;
            if (i === 0 && st.material === 'wood' && dress.under(f, i, k, SALT.woodSkip, 0.4)) continue;
            const sill = y0 + (i === 0 ? 1.05 : 0.88),
              wh = i === 0 ? Math.min(wh0, sh - 1.7) : wh0;
            house.openings?.push(put, u, sill + wh, st.windowW, y0 + sh);
            kitWindow(kit, put, u, sill, st.windowW, wh, {
              frame: house.frame,
              lit: dress.under(f, i, k, SALT.lit, house.litP) ? WARM[(dress.fraction(f, i, k, SALT.warm) * 3) | 0] : null,
              sill: house.trim,
              lintel: st.material === 'stone' && (i === 0 || !timber) ? house.trim : null,
              shut: house.hasShut && !side ? house.shut : null,
              box: flower && i === 1 && f === 0 ? flower : null,
              drop: i === 0 ? 0.8 : 0.62,
              lite: o.lite && f > 0,
              arched: house.arched,
              pick: salt => dress.fraction(f, i, k, salt),
            });
          }
        if (o.boarded && i === 0 && f === 0 && !(aw > 0)) kitBoards(kit, U, put, house, { nc, pitch, door: kd });
        if (timber && i > 0) {
          for (let k = 0; k <= nc; k++)
            put(kit.wood, U.boxF, house.tim, clamp((k - nc / 2) * pitch, -fw / 2 + 0.1, fw / 2 - 0.1), y0, 0.035, 0.19, sh, 0.07);
          put(kit.wood, U.boxF, house.tim, 0, y0 + 0.02, 0.03, fw, 0.17, 0.06);
          put(kit.wood, U.boxF, house.tim, 0, y0 + 0.62, 0.03, fw, 0.13, 0.06);
          put(kit.wood, U.boxF, house.tim, 0, y0 + sh - 0.2, 0.03, fw, 0.18, 0.06);
          const run = Math.min(pitch - 0.3, 1.1),
            bl = Math.hypot(run, 0.6),
            an = Math.atan2(run, 0.6);
          put(kit.wood, U.boxF, house.tim, -fw / 2 + 0.2, y0 + 0.08, 0.03, 0.12, bl, 0.055, -an);
          put(kit.wood, U.boxF, house.tim, fw / 2 - 0.2, y0 + 0.08, 0.03, 0.12, bl, 0.055, an);
        }
      }
    }
    if (n > 1 && !o.plain && !o.noBal && rand() < st.balconies) {
      const put = facePut(0, w / 2, d / 2 + jet),
        bw = Math.min(w - 1.4, 3.2),
        y = sh,
        nb = Math.round(bw / 0.28);
      put(kit.stone, U.box, house.trim, 0, y - 0.12, 0.5, bw, 0.14, 1.0);
      for (const sg of [-1, 1]) {
        put(kit.stone, U.box, house.trim, sg * (bw / 2 - 0.25), y - 0.5, 0.3, 0.2, 0.4, 0.6);
        put(kit.stone, U.box, house.trim, sg * (bw / 2 - 0.05), y + 0.8, 0.5, 0.09, 0.09, 0.95);
      }
      for (let k = 0; k <= nb; k++) put(kit.stone, U.box, house.trim, (k / nb - 0.5) * (bw - 0.1), y, 0.93, 0.07, 0.8, 0.07);
      put(kit.stone, U.box, house.trim, 0, y + 0.8, 0.93, bw, 0.09, 0.13);
    }
    return { n, sh, jet, timber, hd: d / 2 + jet * (n - 1), hw: w / 2 + (jet ? 0.08 * (n - 1) : 0) };
  }

  return { kitBody };
}
