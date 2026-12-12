// A house kit's keep: the great tower of an old stronghold. Thick walls of dressed stone on a battered base, clasping
// buttresses at its corners and pilaster buttresses between its bays, a few small openings set deep in the walls (arrow slits
// below, narrow windows in its top row), a corbelled and crenellated parapet, and over it a flat roof of leads or a built
// dome. Its front can hold a great arched door in a projecting portal over wide low steps. Worker-safe.
import { dim } from '../math/color.js';
import { C, TRS } from './primitives.js';
import { facePut } from './house-kit-frame.js';
import { litAt } from './house-kit-openings.js';

/**
 * A keep's look, as a spec's `keep` gives it: what a spec leaves out takes these (metres unless said).
 * `talus`, the battered base's height as a share of the walls'; `batter`, how far it leans out, metres per metre of its height;
 * `bay`, the length of wall between buttresses (each face takes the whole number of bays nearest its length over this);
 * `buttress`, a buttress's width and how far it stands out; `level`, the height between rows of openings; `slit`, an arrow slit's
 * width and height; `window`, a window's of the top row; `reveal`, how deep each opening is set into the wall; `parapet`, from the
 * wall head to the merlons' tops; `corbel`, how far the parapet stands out over the walls on its corbels; `door`, the great door's
 * width and the height of its arch's springing, or null for none; `steps`, the wide low steps before it; `roof`, 'flat' (leads
 * behind the parapet) or 'dome' (the style's built dome rising behind it); `dome`, that dome's radius as a share of the shorter side;
 * `broken`, the share of its merlons fallen from an old or battered parapet (the same ones for the same keep).
 */
export const KEEP_LOOK = Object.freeze({
  talus: 0.2,
  batter: 0.3,
  bay: 7,
  buttress: Object.freeze([1.6, 0.8]),
  level: 4.5,
  slit: Object.freeze([0.24, 1.7]),
  window: Object.freeze([0.7, 1.9]),
  reveal: 0.55,
  parapet: 1.9,
  corbel: 0.45,
  door: Object.freeze([2.6, 3.4]),
  steps: 3,
  roof: 'flat',
  dome: 0.43,
  broken: 0,
});

// Whether a merlon of a keep is one of its fallen: a number in [0, 1) the same for the same face, merlon and keep.
const fallen = (face, k, w, d) => {
  const t = Math.sin(face * 12.9898 + k * 78.233 + w * 3.17 + d * 1.37) * 43758.5453;
  return t - Math.floor(t);
};

const BELOW_GROUND = 1.2, // metres the walls and base go below the lowest ground under them, so a slope never shows a gap
  BREAST = 1.0, // the parapet's breast wall under its merlons
  PARAPET_THICK = 0.6,
  MERLON_W = 1.25,
  MERLON_STEP = 2.4, // metres from merlon to merlon
  CORBEL_STEP = 1.1, // metres from corbel to corbel under the parapet
  CORBEL_H = 0.75,
  SILL_OVER = 0.9, // metres from the talus's top to the first row of openings' sills
  HEAD_ROOM = 1.2, // metres kept between the top row's heads and the wall head
  PORTAL_OUT = 1.3, // metres the door's portal stands out from the wall
  PORTAL_PIER = 1.4, // the width of the portal's piers either side of the door
  PORTAL_OVER = 1.6, // metres of portal wall over the arch's crown
  STEP_RISE = 0.17,
  STEP_TREAD = 0.45,
  STEP_SPREAD = 1.2, // metres each step below is wider than the one above it
  DOOR_COLOUR = 0x2e2720;

/**
 * Makes a house kit's keep form, bound to its parts.
 * @param {object} o
 * @param {object} o.U - The unit shapes (`box`, `boxF`, `quad`, `prism`, `pyr`).
 * @param {object} o.palette - The house palette (`windowLight`, `black`).
 * @param {object} o.domes - The kit's domes (`createKitDome`): `builtDome` for a domed roof.
 * @param {Function} o.archOpening - The courtyard parts' `archOpening`: the door's arch, spandrels and portal wall.
 * @returns {Function} The form, called as form(kit, house, spec, bodyOptions): a keep w by d (its walls' faces) and h to its wall
 * head, its front +z, built in the kit's stone with its walls the spec's `col`, its leads or dome the spec's `rc`, its trim the
 * style's; `spec.keep` changes {@link KEEP_LOOK}'s keys, `spec.found` (or the body options') deepens its base under its front, and
 * `spec.domeStone` lays a domed roof in stone.
 */
export function createKeepForm({ U, palette, domes, archOpening }) {
  const { windowLight: WARM, black: BLACK } = palette;

  // The battered base: a sloping skirt of stone against each face from below the ground to `top`, `spread` out at its foot, and a
  // pyramid at each corner where two skirts meet; the front's is broken for `gap` metres round the door, whose portal covers its ends.
  function talus(kit, w, d, foot, top, spread, gap, col) {
    const high = top - foot;
    for (const sg of [-1, 1]) {
      kit.stone.add(U.prism, col, TRS(sg * (w / 2), foot, 0, 2 * spread, high, d, 0));
      if (sg < 0 || gap <= 0) kit.stone.add(U.prism, col, TRS(0, foot, sg * (d / 2), 2 * spread, high, w, Math.PI / 2));
      else
        for (const side of [-1, 1]) {
          const len = w / 2 - gap / 2;
          kit.stone.add(U.prism, col, TRS((side * (w / 2 + gap / 2)) / 2, foot, d / 2, 2 * spread, high, len, Math.PI / 2));
        }
      for (const end of [-1, 1]) kit.stone.add(U.pyr, col, TRS(sg * (w / 2), foot, end * (d / 2), 2 * spread, high, 2 * spread, 0));
    }
  }

  // The rows of openings up a wall h high whose talus stands `top`: arrow slits, and windows in the top row where there are two
  // rows or more. Each row is { y: its sills' height, w, h, window }.
  function rowsOf(look, h, top) {
    const rows = [];
    for (let y = top + SILL_OVER; y + look.slit[1] <= h - HEAD_ROOM; y += look.level) rows.push({ y, w: look.slit[0], h: look.slit[1] });
    const last = rows.at(-1);
    if (rows.length > 1 && last.y + look.window[1] <= h - HEAD_ROOM / 2)
      Object.assign(last, { w: look.window[0], h: look.window[1], window: true });
    return rows;
  }

  function kitKeep(kit, house, s, opts = {}) {
    const look = { ...KEEP_LOOK, ...s.keep },
      { w, d, h } = s,
      R = house.R,
      wall = s.col,
      stone = dim(wall, 1.03),
      base = dim(wall, 0.9),
      trim = house.trim,
      reveal = look.reveal,
      foot = -(opts.found ?? s.found ?? 0) - BELOW_GROUND,
      top = look.talus * h,
      rows = rowsOf(look, h, top),
      door = look.door,
      half = door ? door[0] / 2 + PORTAL_PIER : 0;
    // The core, behind the openings' depth: only its faces at the backs of the openings are ever seen.
    kit.stone.box(0, foot, 0, w - 2 * reveal, h - foot, d - 2 * reveal, dim(wall, 0.7));
    for (let f = 0; f < 4; f++) {
      const along = f < 2 ? w : d,
        reach = f < 2 ? w / 2 : d / 2 - reveal, // the side faces' skin runs between the front's and the back's
        put = facePut(f, w / 2, d / 2),
        bays = Math.max(1, Math.round(along / look.bay)),
        bayW = along / bays,
        [bw, bout] = look.buttress;
      // Openings: a bay's opening on every other row, the next bay's on the rows between, and the next face's turned again, so the
      // walls are pierced sparely and evenly; none behind the door's portal.
      const cuts = rows.map((row, i) => {
        const at = [];
        for (let j = 0; j < bays; j++) {
          const u = -along / 2 + (j + 0.5) * bayW;
          if ((i + j + (f >> 1)) % 2) continue;
          if (f === 0 && door && Math.abs(u) < half + row.w && row.y < door[1] + door[0] / 2 + PORTAL_OVER) continue;
          at.push(u);
        }
        return at;
      });
      // The skin: the walls' outer `reveal` of stone laid round each opening, so each is a true recess with its sides in the light.
      const piece = (u0, u1, y0, y1) => {
        if (u1 - u0 > 0.01 && y1 - y0 > 0.01) put(kit.stone, U.box, stone, (u0 + u1) / 2, y0, -reveal / 2, u1 - u0, y1 - y0, reveal);
      };
      let y0 = foot;
      rows.forEach((row, i) => {
        if (!cuts[i].length) return;
        piece(-reach, reach, y0, row.y);
        let u0 = -reach;
        for (const u of cuts[i]) {
          piece(u0, u - row.w / 2, row.y, row.y + row.h);
          u0 = u + row.w / 2;
          const lit = row.window && R() < house.litP ? litAt(WARM[(R() * WARM.length) | 0], R()) : null;
          put(kit.glass, U.quad, lit || BLACK, u, row.y, 0.03 - reveal, row.w, row.h, 1);
          put(kit.stone, U.boxF, trim, u, row.y + row.h, 0.03, row.w + 0.5, 0.3, 0.1); // the lintel stone
          if (row.window) put(kit.stone, U.boxF, trim, u, row.y - 0.14, 0.06, row.w + 0.3, 0.14, 0.18);
        }
        piece(u0, reach, row.y, row.y + row.h);
        y0 = row.y + row.h;
      });
      piece(-reach, reach, y0, h);
      // A string course over the talus, the buttresses (one clasping each corner, one between each pair of bays) and the corbel table.
      put(kit.stone, U.boxF, trim, 0, top - 0.15, 0.02, along + 0.2, 0.3, 0.22);
      for (let k = 0; k <= bays; k++) {
        const u = k === 0 ? bw / 2 - along / 2 : k === bays ? along / 2 - bw / 2 : -along / 2 + k * bayW,
          setOff = top + (h - top) * 0.55;
        if (f === 0 && door && Math.abs(u) < half + bw / 2) continue;
        put(kit.stone, U.boxF, stone, u, foot, bout / 2, bw, setOff - foot, bout);
        put(kit.stone, U.boxF, stone, u, setOff, bout * 0.3, bw, h - setOff, bout * 0.6);
      }
      const corbels = Math.max(2, Math.round(along / CORBEL_STEP));
      for (let k = 0; k < corbels; k++)
        put(kit.stone, U.boxF, base, ((k + 0.5) / corbels - 0.5) * along, h - CORBEL_H, look.corbel / 2, 0.4, CORBEL_H, look.corbel);
      // The parapet over the corbels: its breast wall and merlons, its outer face `corbel` out from the wall's.
      const len = f < 2 ? along + 2 * look.corbel : along + 2 * look.corbel - 2 * PARAPET_THICK,
        out = look.corbel - PARAPET_THICK / 2,
        merlons = Math.max(2, Math.floor(len / MERLON_STEP));
      put(kit.stone, U.box, stone, 0, h, out, len, BREAST, PARAPET_THICK);
      put(kit.stone, U.box, trim, 0, h + BREAST, out, len + 0.04, 0.08, PARAPET_THICK + 0.06);
      for (let k = 0; k < merlons; k++) {
        if (look.broken && fallen(f, k, w, d) < look.broken) continue; // a merlon fallen
        put(
          kit.stone,
          U.box,
          stone,
          (k + 0.5 - merlons / 2) * (len / merlons),
          h + BREAST + 0.08,
          out,
          MERLON_W,
          look.parapet - BREAST - 0.08,
          PARAPET_THICK,
        );
      }
    }
    talus(kit, w, d, foot, top, look.batter * (top - foot), door ? 2 * half : 0, base);
    // The roof: a walk of leads inside the parapet, and a dome rising behind it where asked.
    if (look.roof === 'dome') kit.stone.box(0, h - 0.06, 0, w - 0.2, 0.14, d - 0.2, dim(wall, 0.8));
    else kit.roof.box(0, h - 0.06, 0, w - 0.2, 0.14, d - 0.2, s.rc);
    if (look.roof === 'dome')
      domes.builtDome(kit, house, s, {
        r: Math.min(w, d) * look.dome,
        y: h + BREAST,
        look: house.st.dome,
        colour: s.rc,
        stone: !!s.domeStone,
      });
    if (door) frontDoor(kit, house, look, d, foot, wall, stone, trim);
  }

  // The great door: a round arch in a portal standing out of the front, double leaves of dark oak set back the portal's depth, and
  // wide low steps up to it, each wider than the one above.
  function frontDoor(kit, house, look, d, foot, wall, stone, trim) {
    const [dw, spring] = look.door,
      r = dw / 2,
      half = r + PORTAL_PIER,
      sill = look.steps * STEP_RISE,
      put = facePut(0, 0, d / 2);
    for (const sg of [-1, 1])
      put(kit.stone, U.box, stone, sg * (r + PORTAL_PIER / 2), foot, PORTAL_OUT / 2, PORTAL_PIER, sill + spring - foot, PORTAL_OUT);
    archOpening(
      kit.stone,
      kit.stone,
      put,
      stone,
      trim,
      0,
      sill + spring,
      r,
      PORTAL_OUT / 2,
      PORTAL_OUT,
      0,
      half,
      sill + spring + r + PORTAL_OVER,
    );
    put(kit.stone, U.boxF, dim(wall, 0.5), 0, sill + spring - 0.05, 0.02, dw, r + 0.1, 0.04); // the dark tympanum within the arch
    const oak = C(DOOR_COLOUR, 0.12, house.R);
    for (const sg of [-1, 1]) put(kit.trim, U.boxF, dim(oak, sg < 0 ? 1 : 0.92), (sg * dw) / 4, sill, 0.04, dw / 2 - 0.03, spring, 0.08);
    for (const y of [0.25, 0.55, 0.85]) put(kit.trim, U.boxF, [0.03, 0.03, 0.032], 0, sill + spring * y, 0.09, dw - 0.1, 0.08, 0.03); // iron straps
    for (let k = 0; k < look.steps; k++)
      put(
        kit.stone,
        U.box,
        dim(trim, 0.92 - k * 0.03),
        0,
        foot,
        (PORTAL_OUT + (k + 1) * STEP_TREAD) / 2,
        2 * half + 2 + k * STEP_SPREAD,
        sill - k * STEP_RISE - foot,
        PORTAL_OUT + (k + 1) * STEP_TREAD,
      );
  }

  return kitKeep;
}
