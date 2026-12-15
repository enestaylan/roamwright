// The house kit's low round house: a drum of one or two storeys, a door to the front, small windows round it, under a dome
// or a cone. Worker-safe.
import { TAU } from '../math/scalar.js';
import { TRS } from './primitives.js';
import { turfRoundhouse } from './turf-roundhouse.js';
import { facePut } from './house-kit-frame.js';

const ROUND_SHARE = 0.45; // without a spec `r`, the drum's radius is this share of the footprint's shorter side
const STOREY = 3.05; // metres a storey, as the town's specs count them
const WINDOW_GAP = 3.4; // metres of wall round the drum to each window
const CONE_EAVES = 0.3; // metres a cone reaches past the drum
const DOME_RISE = 0.9; // a dome's height over the drum, a share of its radius

/**
 * Makes the house kit's `roundhouse` form, bound to its parts. The form is called as form(kit, house, spec): the spec's `r`
 * (metres; else 0.45 of the shorter of `w` and `d`) is the drum's radius, `h` its height, `found` the foundation under it,
 * `cap` `'dome'` (a dome over a stone ring, `DOME_RISE` of the radius high; a built dome under a style's `dome`) or `'cone'` (a cone `rise` high on an eaves ring),
 * A `turf` cap gives it rough log walls and a turf roof; `footing` leaves the open boulder ring.
 * `col` the walls' colour and `rc` the cap's. The door faces the front (+z); a style's `material` picks the walls' material
 * as the kit's body does, and its `windowW` and `windowH` bound the windows. Everything goes into the kit's shared buffers.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {Function} o.kitPush - The kit frame's push.
 * @param {Function} o.kitPop - The kit frame's pop.
 * @param {object} o.palette - The house palette.
 * @param {object} o.openings - The kit's openings (`kitDoor`, `kitWindow`).
 * @param {object} o.roofs - The kit's roofs (`kitFinial`).
 * @param {object} [o.domes] - The kit's domes (`createKitDome`): under a style's `dome`, a dome cap is a built dome.
 * @returns {(kit: object, house: object, s: object) => void} The form.
 */
export function createRoundHouseForm({ U, kitPush, kitPop, palette, openings, roofs, domes }) {
  const { windowLight: WARM } = palette,
    { kitDoor, kitWindow } = openings,
    { kitFinial } = roofs;
  return function kitRoundHouse(kit, house, s) {
    if (s.cap === 'turf' || s.cap === 'footing') return turfRoundhouse(kit, house, s, U);
    const { R: rand, st } = house,
      r = s.r ?? Math.min(s.w, s.d) * ROUND_SHARE,
      h = s.h,
      fd = s.found || 0,
      n = Math.max(1, Math.round(h / STOREY)),
      sh = h / n,
      ap = r * Math.cos(Math.PI / 16),
      stone = st.material === 'stone',
      G = stone ? kit.stone : st.material === 'wood' ? kit.wood : kit.wall,
      col = stone ? s.col.map(c => c * 0.78 + 0.04) : s.col;
    kit.stone.add(U.cyl16, house.plinth, TRS(0, -2.4 - fd, 0, r * 2 + 0.26, 3.0 + fd, r * 2 + 0.26));
    G.add(U.cyl16, col, TRS(0, 0, 0, r * 2, h, r * 2));
    for (let i = 1; i < n; i++) kit.stone.add(U.cyl16, house.trim, TRS(0, i * sh - 0.09, 0, r * 2 + 0.14, 0.18, r * 2 + 0.14));
    const k = Math.max(3, Math.round((TAU * r) / WINDOW_GAP)),
      ww = Math.min(st.windowW ?? 0.8, 0.75, r * 0.3),
      wh = Math.min(st.windowH ?? 1.2, 1.2, sh - 1.5);
    for (let i = 0; i < n; i++)
      for (let q = 0; q < k; q++) {
        kitPush(0, 0, 0, ((q + (i % 2) * 0.5) * TAU) / k);
        const put = facePut(0, 0, ap);
        if (i === 0 && q === 0) kitDoor(kit, house, put, 0, { w: 0.9 });
        else
          kitWindow(kit, put, 0, i * sh + 1.05, ww, wh, {
            frame: house.frame,
            lit: rand() < house.litP ? WARM[(rand() * 3) | 0] : null,
            sill: house.trim,
            lintel: house.trim,
            arched: house.arched,
          });
        kitPop();
      }
    if (s.cap === 'dome' && (st.dome || s.domeUnfinished) && domes) {
      domes.builtDome(kit, house, s, {
        r,
        y: h - 0.08,
        look: st.dome ?? {},
        colour: s.rc,
        stone: !!s.domeStone,
        drum: false,
        unfinished: s.domeUnfinished,
      });
    } else if (s.cap === 'dome') {
      kit.stone.add(U.cyl16, house.trim, TRS(0, h - 0.25, 0, r * 2 + 0.3, 0.45, r * 2 + 0.3));
      kit.cloth.add(U.dome16, s.rc, TRS(0, h + 0.18, 0, r * 2, r * 2 * DOME_RISE, r * 2));
      kitFinial(kit, h + 0.18 + r * DOME_RISE, 0.9);
    } else {
      const e = r * 2 + CONE_EAVES * 2;
      kit.wood.add(U.cyl16, house.tim, TRS(0, h, 0, e, 0.12, e));
      kit.roof.add(U.cone16, s.rc, TRS(0, h + 0.12, 0, e, s.rise, e));
      kitFinial(kit, h + s.rise, 0.8);
    }
  };
}
