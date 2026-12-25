/**
 * What a ship carries that hangs over her side, flies from her masts or is stowed on her deck, each a part: fenders, a flag, her stern lantern and
 * the riding light of one that lies moored, a fishing boat's nets, casks, and coils of line.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { hull } from 'roamwright/geometry/ships/ship-hull.js';
 * import { casks, sternLantern } from 'roamwright/geometry/ships/ship-stores.js';
 *
 * const quay = new GeometryBuilder();
 * const { deck, stern } = hull(quay, { long: 12, wide: 4 });
 * casks(quay, { at: deck.at, fits: deck, ahead: 1 });
 * sternLantern(quay, { at: stern.at, fits: stern });
 * ```
 *
 * @level part
 * @need a ship's lanterns, flag, fenders, nets and stores
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { clamp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { GB } from '../builder/builder.js';
import { clothBuilder, flownFlag } from '../cloth/hung-cloth.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { IRON } from './ship-hull.js';
import { TAR } from './ship-planking.js';
import { mastUnder } from './ship-rig.js';
import { cask, coilDown } from './ship-ropes.js';
import { HEMP } from './ship-sails.js';
import { aboard, shipUnder } from './ship-vessel.js';

const FLAG = [0.37, 0.12, 0.16], // a deep red flag, unless it is told another
  LANTERN = [1.0, 0.62, 0.28], // a lantern's warm glass
  linear = colour => (Array.isArray(colour) ? colour : C(colour)),
  lanternHigh = ({ L }) => clamp(L * 0.06, 0.3, 0.55); // metres

/** Old rope worked into fat bundles, hung over the side she lies against a quay: `berth` 1 starboard, -1 port, 2 either, 0 none. */
export const fenders = definePart('fenders', { berth: [2] }, (into, own) => {
  const vessel = shipUnder(own, 'fenders hang from the "rail" of a hull');
  if (vessel.far || !own.berth) return {};
  aboard(into, vessel, parts => {
    for (const side of own.berth === 2 ? [1, -1] : [own.berth]) fendersInto(parts, vessel, side);
  });
  return {};
});

/** A flag at the `head` of a mast, stirring in the wind, smaller on a small vessel's: `flagColour` as hex or linear [r, g, b]. */
export const flag = definePart('flag', { flagColour: [FLAG] }, (into, own) => {
  const { mast, vessel } = mastUnder(own, 'a flag flies from the "head" of a mast');
  if (!vessel.far) aboard(into, vessel, parts => flagInto(parts, vessel, mast, linear(own.flagColour)));
  return {};
});

/** A lantern on an iron crane over the `stern` of a decked ship, its panes lit by night: `lanternColour` as hex or linear [r, g, b]. */
export const sternLantern = definePart('sternLantern', { lanternColour: [LANTERN] }, (into, own) => {
  const vessel = shipUnder(own, 'a stern lantern hangs over the "stern" of a hull');
  aboard(into, vessel, parts => {
    if (parts.glass) sternLanternInto(parts, vessel, linear(own.lanternColour));
  });
  return {};
});

/** The light a ship shows while she lies moored (`riding`), hung on its lanyard forward of the `foot` of her foremast. */
export const ridingLight = definePart('ridingLight', { riding: [true], lanternColour: [LANTERN] }, (into, own) => {
  const { mast, vessel } = mastUnder(own, 'a riding light hangs before the "foot" of a mast');
  if (!own.riding) return {};
  aboard(into, vessel, parts => {
    if (parts.glass) ridingLightInto(parts, vessel, mast, linear(own.lanternColour));
  });
  return {};
});

/** A fishing boat's nets heaped in her stern sheets, cork floats along their head-rope, and a basket for the catch. */
export const nets = definePart('nets', {}, (into, own) => {
  const vessel = shipUnder(own, 'nets lie on the "deck" of a hull');
  if (!vessel.far) aboard(into, vessel, parts => netsInto(parts, vessel));
  return {};
});

/** Casks lashed at both her sides, `ahead` of her middle: at the foot of her forecastle, where nothing is said. `clear` metres are left free to port. */
export const casks = definePart('casks', { ahead: [null], clear: [0, 0, 10, 'm'], wood: [null] }, (into, own) => {
  const vessel = shipUnder(own, 'casks stand on the "deck" of a hull'),
    { lines, hash } = vessel,
    foot = own.ahead === null ? (vessel.fore?.[0] ?? -lines.L * 0.4) : -own.ahead,
    y = lines.deck(foot + 0.7),
    wide = lines.inner(foot + 0.7, y + 0.5),
    wood = dim(C(own.wood ?? vessel.hull), 0.95),
    girth = clamp(lines.L * 0.025, 0.22, 0.4);
  if (vessel.far) return {};
  aboard(into, vessel, parts => {
    for (const [k, x] of [-wide + girth + 0.15 + own.clear, -wide + girth * 3 + 0.2 + own.clear, wide - girth - 0.15].entries())
      cask(parts, [x, y, foot + 0.7], girth, { wood: dim(wood, 0.85 + 0.3 * hash(k, 5, 244)), iron: IRON });
  });
  return {};
});

/** Coils of line laid down on her deck by her sides. */
export const coils = definePart('coils', {}, (into, own) => {
  const vessel = shipUnder(own, 'coils of line lie on the "deck" of a hull'),
    { lines } = vessel;
  if (vessel.far) return {};
  aboard(into, vessel, parts => {
    for (const [t, side] of [
      [0.1, 1],
      [-0.15, -1],
      [0.62, 1],
    ]) {
      const z = t * lines.L,
        y = lines.deck(z),
        rope = clamp(lines.L * 0.0014, 0.011, 0.022);
      coilDown(parts.rig, [side * (lines.inner(z, y) - 0.6), y, z], { radius: rope * 16, rope, turns: 5, colour: HEMP });
    }
  });
  return {};
});

// Fenders hung over the side from the rail: old rope worked into fat bundles, on the side she lies against the quay.
function fendersInto(parts, { lines, hash }, side) {
  const { L } = lines,
    { sph } = defaultUnitShapes();
  for (const t of [-0.45, -0.1, 0.25, 0.55]) {
    const z = t * L,
      [x, y] = lines.frame(z, 1),
      h = 0.35 + 0.2 * hash(Math.round(t * 10), 3, 226);
    if (parts.hanging) {
      const pivot = [side * (x - 0.05), y, z],
        rig = clothBuilder();
      stick(rig, [0, 0, 0], [side * 0.13, -h, 0], 0.02, HEMP);
      rig.add(sph, dim(HEMP, 0.75), TRS(side * 0.17, -h - 0.22, 0, 0.24, 0.42, 0.24));
      parts.hanging.push({ kind: 'fender', pivot, length: h + 0.22, height: y, rig });
    } else {
      stick(parts.rig, [side * (x - 0.05), y, z], [side * (x + 0.08), y - h, z], 0.02, HEMP);
      parts.rig.add(sph, dim(HEMP, 0.75), TRS(side * (x + 0.12), y - h - 0.22, z, 0.24, 0.42, 0.24));
    }
  }
}

// Her colours at the main: a flag of `flagColour` on its halyard at the masthead, stirring in the wind (smaller on a
// small vessel's short mast). When `parts.hanging` is provided, built relative to its masthead pivot so it swings with lag.
function flagInto(parts, { lines }, mast, flagColour) {
  const top = lines.deck(mast.z) + mast.height,
    k = Math.min(1, mast.height / 20),
    grey = [0.37, 0.36, 0.34];
  if (parts.hanging) {
    const pivot = [0, top - 0.2, mast.z],
      rig = clothBuilder();
    flownFlag(rig, {
      x: 0,
      y: 0,
      z: 0,
      ry: -Math.PI / 2, // toward her stern
      length: 3.8 * k,
      height: 1.4 * k,
      pole: 0.1,
      nu: 10,
      color: (u, v) => (v < 1 / 3 ? grey : dim(flagColour, 0.92 + 0.12 * Math.sin(u * 11))),
    });
    stick(rig, [0, 0.4, 0], [0, -1.5, 0.1], 0.012, TAR);
    parts.hanging.push({ kind: 'flag', pivot, length: Math.max(0.8, 3.8 * k), height: top, rig });
    return;
  }
  flownFlag(parts.rig, {
    x: 0,
    y: top - 0.2,
    z: mast.z,
    ry: -Math.PI / 2, // toward her stern
    length: 3.8 * k,
    height: 1.4 * k,
    pole: 0.1,
    nu: 10,
    color: (u, v) => (v < 1 / 3 ? grey : dim(flagColour, 0.92 + 0.12 * Math.sin(u * 11))),
  });
  stick(parts.rig, [0, top + 0.2, mast.z], [0, top - 1.7, mast.z + 0.1], 0.012, TAR);
}

// A ship's lantern so high standing at `at`: six panes of horn round the flame, an iron floor and hood and the ring it
// hangs by. The panes are the kit's lit glass, dark by day and glowing at night (no light of its own); far, only they.
function lanternInto(parts, at, high, far, colour) {
  const { box, cone6, cyl6 } = defaultUnitShapes(),
    [x, y, z] = at;
  parts.glass.add(cyl6, colour, TRS(x, y, z, high * 0.62, high, high * 0.62));
  if (far) return;
  parts.iron.add(cyl6, IRON, TRS(x, y - 0.03, z, high * 0.78, 0.04, high * 0.78));
  parts.iron.add(cone6, IRON, TRS(x, y + high, z, high * 0.82, high * 0.42, high * 0.82));
  parts.iron.add(cyl6, IRON, TRS(x, y + high * 1.42, z, high * 0.16, high * 0.12, high * 0.16, 0, Math.PI / 2));
  for (let k = 0; k < 6; k++) {
    const a = (k + 0.5) * (Math.PI / 3);
    parts.iron.add(box, IRON, TRS(x + Math.cos(a) * high * 0.3, y, z + Math.sin(a) * high * 0.3, 0.014, high, 0.014, -a));
  }
}

// A stern lantern on an iron crane over the taffrail. With `parts.hanging` it is built relative to its hanging pivot, so that it swings after the hull's
// roll with the lag its lanyard gives.
function sternLanternInto(parts, vessel, colour) {
  const { lines, far } = vessel,
    { L } = lines,
    size = lanternHigh(lines);
  const over = vessel.overhang?.[1] ?? 0, // a counter carries the crane out with it
    z = L - 0.25 - vessel.rake[1] * L + over * 1.4,
    y = lines.top(L),
    at = [0, y + 0.45 + size * 0.6, z + size * 0.7];
  if (!far) {
    stick(parts.iron, [0, y - 0.25, z], [0, at[1] + 0.03, z], 0.035, IRON); // the crane's upright on the taffrail
    stick(parts.iron, [0, at[1], z], [0, at[1], at[2]], 0.03, IRON); // its arm out over the stern
  }
  if (parts.hanging && !far) {
    const pivot = [at[0], at[1], at[2]],
      item = { kind: 'lantern', pivot, length: size * 1.15, height: at[1], glass: new GB(), iron: clothBuilder() };
    lanternInto(item, [0, -size * 1.6, 0], size, false, colour);
    stick(item.iron, [0, 0, 0], [0, -size * 0.15, 0], 0.008, IRON); // the hook swinging from the crane tip
    parts.hanging.push(item);
  } else {
    lanternInto(parts, [at[0], at[1] - size * 1.6, at[2]], size, far, colour);
    if (!far) stick(parts.iron, [0, at[1], at[2]], [0, at[1] - size * 0.15, at[2]], 0.008, IRON); // the hook
  }
}

// A riding light, into builders of its own where it is taken in when she sails (`parts.ridingLight`: its glass, iron and rig).
function ridingLightInto(parts, vessel, mast, colour) {
  const { lines, far } = vessel,
    deck = lines.deck(mast.z),
    hang = deck + Math.min(2.4, mast.height * 0.42),
    light = lanternHigh(lines) * 0.9,
    at = [0, hang - light * 1.5 - 0.25, mast.z - 0.3],
    into = parts.ridingLight ?? parts; // builders of its own, where it is taken in when she sails
  if (parts.ridingLight && !far) {
    const pivot = [0, hang, mast.z - 0.08];
    parts.ridingLight.pivot = pivot;
    parts.ridingLight.length = Math.max(0.55, hang - (at[1] + light * 0.5));
    parts.ridingLight.height = hang;
    lanternInto(into, [at[0] - pivot[0], at[1] - pivot[1], at[2] - pivot[2]], light, false, colour);
    stick(into.rig ?? into.iron, [0, 0, 0], [at[0] - pivot[0], at[1] + light * 1.45 - pivot[1], at[2] - pivot[2]], 0.006, HEMP);
  } else {
    lanternInto(into, at, light, far, colour);
    if (!far) stick(into.rig ?? into.iron, [0, hang, mast.z - 0.08], [0, at[1] + light * 1.45, at[2]], 0.006, HEMP); // its lanyard to the mast
  }
}

// A fishing boat's nets heaped in her stern sheets, cork floats along their head-rope, a basket for the catch.
function netsInto(parts, { lines, waist, hash }) {
  const { L: halfLength } = lines,
    { cyl, sph } = defaultUnitShapes(),
    y = waist + 0.05,
    net = [0.17, 0.16, 0.12];
  for (let k = 0; k < 5; k++) {
    const z = halfLength * (0.35 + k * 0.07),
      w = lines.inner(z, y + 0.2) * 0.8;
    parts.rig.add(sph, dim(net, 0.85 + 0.2 * hash(k, 1, 227)), TRS((k % 2 ? 0.08 : -0.1) * w, y, z, w * 1.5, 0.3, 0.55));
  }
  for (let k = 0; k < 7; k++)
    parts.rig.add(sph, [0.52, 0.42, 0.26], TRS(-0.2 + (k % 3) * 0.2, y + 0.18, halfLength * (0.38 + k * 0.045), 0.09, 0.07, 0.09));
  parts.deck.add(cyl, [0.36, 0.3, 0.18], TRS(0, y, -halfLength * 0.15, 0.48, 0.32, 0.48));
}
