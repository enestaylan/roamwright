// A house kit's dome over a building: its cap (the surface, and ribs from its foot to its crown where it has them), and the
// built dome a style asks for: a drum with lights under a collar, the cap laid in gores of sheet or stone or as one shell of
// glazed tile or limewashed plaster, and a lantern or finial at the crown. A look may make its smaller domes a house's low
// saucer. Shared by the courtyard house's roof dome (house-kit-courtyard-roof.js), the domed building (house-kit-forms.js)
// and the round house (house-kit-round-house.js); a town's far houses read the same form (town-houses.js). Worker-safe.
import { dim } from '../math/color.js';
import { mulberry32 } from '../math/random.js';
import { clamp, TAU } from '../math/scalar.js';
import { C, TRS } from './primitives.js';
import { facePut } from './house-kit-frame.js';
import { buildPoleScaffold } from './prop-scaffold.js';
import { sampleSurface } from './sampled-surface.js';

const RIB_STEPS = 6, // the pieces of a rib from the dome's foot to its crown; in a lean kit (the kit frame's kitNew) fewer
  LEAN_RIB_STEPS = 3,
  LIGHT_GAP = 3.2, // metres of drum round the dome to each light
  LIGHTS_FROM = 0.6, // metres: a drum lower than this is a plain ring, too low for a light
  LANTERN_FROM = 4, // metres: a dome narrower than this radius has a finial at its crown, not a lantern
  LANTERN_SHARE = 0.12, // a lantern's radius, a share of its dome's
  COLLAR = 0.16; // metres the collar under a dome stands

/**
 * What a built dome's cap is laid in, by a look's `laid`: the kit's kind it is drawn in, and whether it is laid in gores
 * (sheet or stone, each gore flat) or as one smooth shell (tile or plaster over brick).
 * `sheet`: lead or copper sheet, in the kit's roof; `tile`: glazed tile, the roof; `stone`: the stone; `plaster`: a limewashed
 * shell, the kit's wall.
 */
const LAID = Object.freeze({
  sheet: { surface: 'roof', gored: true },
  tile: { surface: 'roof', gored: false },
  stone: { surface: 'stone', gored: true },
  plaster: { surface: 'wall', gored: false },
});

/**
 * A built dome's look, as a house style's `dome` (or a town's, a house spec's `domeLook`) gives it: what a look leaves out
 * takes these. `rise`, its height over its radius; `drum`, the drum's height as a share of the dome's width (0.8 to 3.2 m)
 * where its builder does not give one; `lantern`, the least radius (metres) given a lantern at its crown, else a finial;
 * `laid`, what its cap is laid in (`sheet`, `tile`, `stone` or `plaster`; a spec's `domeStone` lays it in stone); `laidBy`,
 * null, or a list of `[colour, laid]` (a colour as a hex number) for a town whose domes are of several materials: a dome takes
 * the `laid` of the listed colour nearest its own in hue, its brightness aside (so glazed blue tile and plaster domes of one
 * town each keep their own), and the look's `laid` where it has no colour; `saucer`, null, or `{ under, rise, drum, laid }`:
 * every dome narrower than `under` metres is a house's low saucer of that rise, on a drum `drum` metres high (none at 0) and
 * laid as `laid` (the look's own where it gives none).
 */
export const BUILT_DOME = Object.freeze({ rise: 0.9, drum: 0.07, lantern: LANTERN_FROM, laid: 'sheet', laidBy: null, saucer: null });

/**
 * What a look lays a dome of a colour in: by its `laidBy`, the `laid` of the listed colour nearest the dome's in hue (both as
 * directions in linear RGB, so a colour made lighter or darker keeps its entry); else the look's `laid`.
 * @param {object} look - A look with BUILT_DOME's keys all given.
 * @param {number[]} [colour] - The dome's linear RGB colour.
 * @returns {string} A `laid` (BUILT_DOME's).
 */
function laidOf(look, colour) {
  if (!look.laidBy || !colour) return look.laid;
  const size = Math.hypot(colour[0], colour[1], colour[2]) || 1;
  let laid = look.laid,
    least = Infinity;
  for (const [hex, kind] of look.laidBy) {
    const listed = C(hex),
      listedSize = Math.hypot(listed[0], listed[1], listed[2]) || 1;
    let apart = 0;
    for (let i = 0; i < 3; i++) apart += (listed[i] / listedSize - colour[i] / size) ** 2;
    if (apart < least) [least, laid] = [apart, kind];
  }
  return laid;
}

/**
 * How a built dome of radius r stands under a look: the same for a house built near and its far form, so the two agree.
 * @param {object} look - A look (BUILT_DOME's keys; those left out are BUILT_DOME's).
 * @param {number} r - The dome's radius in metres.
 * @param {number} [drum] - The building's own drum height in metres; left out, the look's share of the dome's width.
 * @param {number[]} [colour] - The dome's linear RGB colour, which picks its `laid` by the look's `laidBy`.
 * @returns {{rise: number, drum: number, laid: string, lantern: boolean}} Its rise over its radius, its drum's height in
 * metres (0 for none), what its cap is laid in, and whether a lantern stands at its crown.
 */
export function builtDomeForm(look, r, drum, colour) {
  const full = { ...BUILT_DOME, ...look },
    saucer = full.saucer && r < full.saucer.under ? full.saucer : null;
  return {
    rise: saucer ? saucer.rise : full.rise,
    drum: saucer ? saucer.drum : (drum ?? clamp(r * 2 * full.drum, 0.8, 3.2)),
    laid: (saucer && saucer.laid) || laidOf(full, colour),
    lantern: !saucer && r >= full.lantern,
  };
}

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
 * `o.look` the look (`BUILT_DOME`'s keys), `o.colour` the cap's colour (which picks its `laid` by the look's `laidBy`), `o.stone`
 * laid in stone whatever the look says,
 * `o.drum` false for a collar alone (a round house's wall is its drum) or the drum's height in metres (`builtDomeForm`),
 * `o.drumColour` and `o.drumSurface` the colour and kit's kind of its drum, collar and lantern (the house's trim, in stone),
 * `o.finial` a builder's own finial (`kit, y, size`, at the frame's middle; the kit's). It returns the crown's height.
 */
export function createKitDome({ U, kitPush, kitPop, palette, kitFinial }) {
  const { windowLight: WARM, black: BLACK } = palette;

  function domeCap(kit, x, z, base, r, col, o = {}) {
    const k = o.rise ?? 1;
    if (o.unfinished) {
      const unfin = typeof o.unfinished === 'object' ? o.unfinished : {},
        share = clamp(unfin.share ?? 0.52, 0.16, 0.85),
        ribCount = unfin.ribs ?? clamp(Math.round(r * 2.1), 8, 16),
        ribCol = unfin.ribColour ?? o.ribColour ?? dim(col, 0.9),
        surface = kit[o.surface ?? 'roof'],
        steps = kit.lean ? LEAN_RIB_STEPS : RIB_STEPS + 2,
        radial = 16,
        rings = 5;

      // Partial dome shell built up to `share` with stepped, unfinished masonry courses at its top rim.
      // Reversed azimuth `(1 - u)` ensures outward-facing (+radial) normals on the dome exterior.
      sampleSurface(
        surface,
        radial,
        rings,
        (u, v) => {
          const az = (1 - u) * TAU,
            gore = Math.floor(u * radial),
            stepEdge = share + 0.08 * ((gore % 3) - 1) * (1 - share),
            lat = v * clamp(stepEdge, 0.14, 0.9) * (Math.PI / 2),
            rr = r * Math.cos(lat),
            yy = base + r * k * Math.sin(lat);
          return [x + Math.sin(az) * rr, yy, z + Math.cos(az) * rr];
        },
        (_u, v) => dim(col, 0.94 + 0.08 * v),
      );

      // Exposed meridian ribs rising past the partial shell to an open unfinished compression ring
      const crownLat = Math.PI * 0.44,
        crownY = base + r * k * Math.sin(crownLat),
        ribLatStep = crownLat / steps;
      for (let q = 0; q < ribCount; q++) {
        const az = (q * TAU) / ribCount;
        for (let i = 0; i < steps; i++) {
          const t = (i + 0.5) * ribLatStep,
            rr = (r + 0.06) * Math.cos(t),
            yy = base + (r + 0.06) * k * Math.sin(t);
          kit.stone.add(
            U.box,
            ribCol,
            TRS(x + Math.sin(az) * rr, yy, z + Math.cos(az) * rr, 0.16, 0.18, r * ribLatStep + 0.08, az, -(t + Math.PI / 2)),
          );
        }
      }
      // Open upper compression ring & intermediate tie ring bracing the exposed ribs
      for (const lat of [crownLat, Math.min(crownLat * 0.72, share * (Math.PI / 2) + 0.18)]) {
        const ringR = (r + 0.05) * Math.cos(lat),
          ringY = base + (r + 0.05) * k * Math.sin(lat),
          segLen = (TAU * ringR) / ribCount + 0.06;
        for (let q = 0; q < ribCount; q++) {
          const az = ((q + 0.5) * TAU) / ribCount;
          kit.stone.add(U.box, ribCol, TRS(x + Math.sin(az) * ringR, ringY, z + Math.cos(az) * ringR, segLen, 0.16, 0.18, az));
        }
      }

      // Timber mason's scaffold from prop-scaffold.js seated on the roof corners around the drum and inside the open shell
      if (unfin.scaffold !== false && kit.wood) {
        const rand = unfin.random ?? mulberry32(Math.round((r * 100 + base * 10) | 0) || 17),
          drumDrop = unfin.drumHeight ?? 0.9,
          scafSides = 4,
          scafR = r + 0.55,
          scafLen = clamp(r * 0.72, 2.2, 4.2),
          scafH = Math.max(2.6, r * k * Math.min(0.84, share + 0.25)) + drumDrop;
        for (let i = 0; i < scafSides; i++) {
          // Place bays at the 4 diagonal corners so every scaffold leg stands squarely on the building's roof deck
          const az = ((i + 0.5) * TAU) / scafSides;
          kitPush(x + Math.sin(az) * scafR, base - drumDrop, z + Math.cos(az) * scafR, az);
          buildPoleScaffold(kit.wood, {
            axis: 'x',
            length: scafLen,
            depth: 1.0,
            bays: Math.max(1, Math.round(scafLen / 2.0)),
            baseY: -0.15,
            poleHeight: scafH,
            poleSpread: 0.5,
            levels: Math.max(1, Math.min(3, Math.floor(scafH / 2.0))),
            deckSpacing: Math.max(1.6, scafH / Math.max(2, Math.floor(scafH / 2.0) + 1)),
            random: rand,
            shapes: U,
          });
          kitPop();
        }
        // Central timber working tower inside the open dome shell
        if (r >= 2.4) {
          buildPoleScaffold(kit.wood, {
            axis: 'x',
            x,
            z,
            length: Math.min(r * 0.78, 3.4),
            depth: Math.min(r * 0.68, 2.6),
            bays: 1,
            baseY: base - 0.15,
            poleHeight: crownY - base + 0.55,
            poleSpread: 0.45,
            levels: Math.max(1, Math.min(3, Math.floor((crownY - base) / 2.0))),
            deckSpacing: 2.0,
            random: rand,
            shapes: U,
          });
        }
      }

      return crownY;
    }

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
    const r = o.r,
      form = builtDomeForm(o.look, r, typeof o.drum === 'number' ? o.drum : undefined, o.colour),
      laid = LAID[o.stone ? 'stone' : form.laid] ?? LAID.sheet,
      cap = { rise: form.rise, shape: laid.gored ? (U.domeGored ?? U.dome16) : U.dome16, surface: laid.surface },
      trim = o.drumColour ?? house.trim,
      walls = kit[o.drumSurface ?? 'stone'],
      finial = o.finial ?? kitFinial;
    let y = o.y;
    if (o.drum !== false && form.drum > 0) {
      walls.add(U.cyl16, trim, TRS(0, y, 0, r * 2 + 0.1, form.drum, r * 2 + 0.1));
      if (form.drum >= LIGHTS_FROM) drumLights(kit, house, r + 0.05, y + form.drum * 0.25, form.drum * 0.5);
      y += form.drum;
    }
    walls.add(U.cyl16, trim, TRS(0, y, 0, r * 2 + 0.3, COLLAR, r * 2 + 0.3));
    const unfinished = o.unfinished ?? o.look?.unfinished ?? s?.domeUnfinished ?? false;
    if (unfinished) {
      const drumH = o.drum !== false ? form.drum + COLLAR : COLLAR;
      return domeCap(kit, 0, 0, y + COLLAR - 0.04, r, o.colour, {
        ...cap,
        ribColour: trim,
        unfinished:
          typeof unfinished === 'object' ? { random: house.R, drumHeight: drumH, ...unfinished } : { random: house.R, drumHeight: drumH },
      });
    }
    const top = domeCap(kit, 0, 0, y + COLLAR - 0.04, r, o.colour, cap);
    if (!form.lantern) {
      finial(kit, top - 0.05, clamp(r * 0.3, 0.7, 1.2));
      return top;
    }
    // The lantern: a little drum open on its sides, under a cap of the dome's own, and a finial over it.
    const lr = r * LANTERN_SHARE,
      lh = lr * 1.5,
      foot = top - lr * 0.2;
    walls.add(U.cyl16, trim, TRS(0, foot, 0, lr * 2, lh, lr * 2));
    for (let q = 0; q < 6; q++) {
      kitPush(0, 0, 0, ((q + 0.5) * TAU) / 6);
      facePut(0, 0, lr * Math.cos(Math.PI / 16) + 0.02)(kit.glass, U.quad, BLACK, 0, foot + lh * 0.2, 0.02, lr * 0.55, lh * 0.6, 1);
      kitPop();
    }
    walls.add(U.cyl16, trim, TRS(0, foot + lh, 0, lr * 2.3, lr * 0.15, lr * 2.3));
    const crown = domeCap(kit, 0, 0, foot + lh + lr * 0.15, lr * 1.1, o.colour, { ...cap, rise: 1 });
    finial(kit, crown - 0.05, clamp(lr * 0.5, 0.6, 1.4));
    return crown;
  }

  return { domeCap, builtDome };
}
