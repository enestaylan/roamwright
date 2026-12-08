// A house kit's dome over a building: its cap (the surface, and ribs from its foot to its crown where it has them), and the
// built dome a style asks for: a drum with lights under a collar, the cap laid in gores of lead sheet or stone, and a lantern
// or finial at the crown. Shared by the courtyard house's ribbed dome (house-kit-courtyard-roof.js), the domed building
// (house-kit-forms.js) and the round house (house-kit-round-house.js). Worker-safe.
import { clamp, TAU } from '../math/scalar.js';
import { TRS } from './primitives.js';
import { facePut } from './house-kit-frame.js';

const RIB_STEPS = 6, // the pieces of a rib from the dome's foot to its crown; in a lean kit (the kit frame's kitNew) fewer
  LEAN_RIB_STEPS = 3,
  LIGHT_GAP = 3.2, // metres of drum round the dome to each light
  LANTERN_FROM = 4, // metres: a dome narrower than this radius has a finial at its crown, not a lantern
  LANTERN_SHARE = 0.12, // a lantern's radius, a share of its dome's
  COLLAR = 0.16; // metres the collar under a dome stands

/**
 * A built dome's look, as a house style's `dome` gives it: what a style leaves out takes these.
 * `rise`, its height over its radius; `drum`, the drum's height as a share of the dome's width (0.8 to 3.2 m); `lantern`, the
 * least radius (metres) given a lantern at its crown, else a finial.
 */
export const BUILT_DOME = Object.freeze({ rise: 0.9, drum: 0.07, lantern: LANTERN_FROM });

/**
 * Makes a house kit's domes, bound to its parts.
 * @param {object} o
 * @param {object} o.U - The unit shapes (`domeGored` for a built dome's gores; `dome16` where a kit's shapes have none).
 * @param {Function} o.kitPush - The kit frame's push.
 * @param {Function} o.kitPop - The kit frame's pop.
 * @param {object} o.palette - The house palette (`windowLight`, `black`).
 * @param {Function} o.kitFinial - The kit's finial (`kit, y, size`), at the frame's middle.
 * @returns {{domeCap: Function, builtDome: Function}} `domeCap(kit, x, z, base, r, colour, options)` lays a dome's cap of
 * radius r on base and returns the height of its crown: `options.rise` (its height over r, 1), `shape` (a unit half sphere,
 * `dome16`), `surface` (the kit's kind it is drawn in, 'roof'), `ribs` (ribs from foot to crown, 0) and `ribColour`.
 * `builtDome(kit, house, spec, o)` builds a whole dome at the frame's middle: `o.r` its radius, `o.y` the foot of its drum,
 * `o.look` the style's dome (`BUILT_DOME`'s keys), `o.colour` the cap's colour, `o.stone` laid in stone (else lead sheet, in
 * the kit's roof), `o.drum` false for a collar alone (a round house's wall is its drum). It returns the crown's height.
 */
export function createKitDome({ U, kitPush, kitPop, palette, kitFinial }) {
  const { windowLight: WARM, black: BLACK } = palette;

  function domeCap(kit, x, z, base, r, col, o = {}) {
    const k = o.rise ?? 1;
    kit[o.surface ?? 'roof'].add(o.shape ?? U.dome16, col, TRS(x, base, z, r * 2, r * 2 * k, r * 2));
    if (o.ribs) {
      const steps = kit.lean ? LEAN_RIB_STEPS : RIB_STEPS;
      for (let q = 0; q < o.ribs; q++) {
        const az = (q * TAU) / o.ribs;
        for (let i = 0; i < steps; i++) {
          const t = ((i + 0.5) / steps) * (Math.PI / 2),
            rr = (r + 0.08) * Math.cos(t),
            yy = base + (r + 0.08) * k * Math.sin(t);
          kit.wall.add(
            U.box,
            o.ribColour,
            TRS(x + Math.sin(az) * rr, yy, z + Math.cos(az) * rr, 0.12, 0.1, ((Math.PI / 2) * r) / steps + 0.06, az, -(t + Math.PI / 2)), // along the meridian, its depth into the dome
          );
        }
      }
    }
    return base + r * k;
  }

  // Lights round a drum of radius r whose foot is at y, each h high, lit by the house's stream.
  function drumLights(kit, house, r, y, h) {
    const n = clamp(Math.round((TAU * r) / LIGHT_GAP), 6, 16);
    for (let q = 0; q < n; q++) {
      kitPush(0, 0, 0, ((q + 0.5) * TAU) / n);
      facePut(0, 0, r * Math.cos(Math.PI / 16) + 0.02)(
        kit.glass,
        U.quad,
        house.R() < house.litP ? WARM[0] : BLACK,
        0,
        y,
        0.03,
        Math.min(0.9, r * 0.16),
        h,
        1,
      );
      kitPop();
    }
  }

  function builtDome(kit, house, s, o) {
    const look = { ...BUILT_DOME, ...o.look },
      r = o.r,
      surface = o.stone ? 'stone' : 'roof';
    let y = o.y;
    if (o.drum !== false) {
      const drum = clamp(r * 2 * look.drum, 0.8, 3.2);
      kit.stone.add(U.cyl16, house.trim, TRS(0, y, 0, r * 2 + 0.1, drum, r * 2 + 0.1));
      drumLights(kit, house, r + 0.05, y + drum * 0.25, drum * 0.5);
      y += drum;
    }
    kit.stone.add(U.cyl16, house.trim, TRS(0, y, 0, r * 2 + 0.3, COLLAR, r * 2 + 0.3));
    const top = domeCap(kit, 0, 0, y + COLLAR - 0.04, r, o.colour, { rise: look.rise, shape: U.domeGored ?? U.dome16, surface });
    if (r < look.lantern) {
      kitFinial(kit, top - 0.05, clamp(r * 0.3, 0.7, 1.2));
      return top;
    }
    // The lantern: a little drum of stone open on its sides, under a cap of the dome's own, and a finial over it.
    const lr = r * LANTERN_SHARE,
      lh = lr * 1.5,
      foot = top - lr * 0.2;
    kit.stone.add(U.cyl16, house.trim, TRS(0, foot, 0, lr * 2, lh, lr * 2));
    for (let q = 0; q < 6; q++) {
      kitPush(0, 0, 0, ((q + 0.5) * TAU) / 6);
      facePut(0, 0, lr * Math.cos(Math.PI / 16) + 0.02)(kit.glass, U.quad, BLACK, 0, foot + lh * 0.2, 0.02, lr * 0.55, lh * 0.6, 1);
      kitPop();
    }
    kit.stone.add(U.cyl16, house.trim, TRS(0, foot + lh, 0, lr * 2.3, lr * 0.15, lr * 2.3));
    const crown = domeCap(kit, 0, 0, foot + lh + lr * 0.15, lr * 1.1, o.colour, { rise: 1, shape: U.domeGored ?? U.dome16, surface });
    kitFinial(kit, crown - 0.05, clamp(lr * 0.5, 0.6, 1.4));
    return crown;
  }

  return { domeCap, builtDome };
}
