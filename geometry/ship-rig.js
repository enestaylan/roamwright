/**
 * A vessel's rig: masts with their tops, yards square or lateen, her sails (ship-sails.js), shrouds set up with deadeyes at
 * the rail and ratlines where sailors climb, stays, and the running rigging (braces, lifts, sheets) brought down to the rail.
 * Builders: parts.spar, parts.rig (rope), parts.set and parts.furl (the canvas either way). Bow to -z.
 * A lateen yard is drawn in one of three poses (spec.lateenYard, lateenMast): hoisted as she sails, lowered along her as
 * she lies at rest, or apart from her hull in both for a boat that does both (lateenYardParts).
 * @module
 */
import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { clamp, lerp } from '../math/scalar.js';
import { GB } from './builder.js';
import { C, TRS, createUnitShapes, stick, without } from './primitives.js';
import { IRON, TAR } from './ship-hull.js';
import { shipLines } from './ship-lines.js';
import { HEMP, SPAR, createShipSails } from './ship-sails.js';

const RATLINE_GAP = 0.42; // metres between the rungs of rope a sailor climbs
// The poses a lateen yard is built in (spec.lateenYard as a boat is built, lateenMast): hoisted at its mast as she sails, the
// default; stowed, lowered along the boat, for a boat that never sets sail, drawn up on a shore or laid up; apart, left out of
// her builders for a boat that both sails and lies, to be built of her own in both poses (lateenYardParts).
const HOISTED = 'hoisted',
  STOWED = 'stowed',
  APART = 'apart';
// A mast's own sail colour where it has one (a ship refitted with canvas taken from other vessels), else the vessel's.
const sailOf = (spec, m) => m.sail ?? spec.sail;

/**
 * Makes the rig builder, with the seeded hash that shades its cloths and the unit shapes its spars and ropes are cut from.
 *
 * @param {object} [options]
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - A seeded hash to [0, 1), as `createHash(seed)` makes.
 * @param {ReturnType<typeof createUnitShapes>} [options.shapes] - Unit shapes, as `createUnitShapes` makes.
 * @returns {{ buildRig: (parts: object, spec: object, lines: object, far?: boolean) => void,
 *   lateenYardParts: (spec: object, far?: boolean) => object }} buildRig puts every mast of the spec, its stays and her
 *   bowsprit into the parts; lateenYardParts builds a lateen yard apart from her hull in both poses, `{ hoisted, stowed }`,
 *   each `{ spar, rig, sail }` as builder arrays (`GB.parts`), null where a pose has none of a kind.
 */
export function createShipRig({ hash = createHash(), shapes = createUnitShapes() } = {}) {
  const { canvas, clothTone, squareSail, furledSquare, rags } = createShipSails({ hash, shapes }),
    GASKET = without(shapes.cyl6, '+y', '-y'); // a run of a gasket's loop: a rod without its ends, which lie within the next run

  // Where a rope from aloft is made fast at the rail: a point inside the bulwark at z.
  const railPoint = (lines, side, z) => {
    const zz = clamp(z, -lines.L * 0.92, lines.L * 0.92);
    return [side * lines.inner(zz, lines.top(zz)), lines.top(zz) - 0.05, zz];
  };

  // Shrouds from under the masthead (or the top) down to the rail either side, each set up by a pair of deadeyes and its
  // lanyard on a channel outside the hull, with ratlines between them where the mast is tall enough to be climbed.
  function shrouds(parts, lines, z, head, count, climb) {
    const { rig, spar, iron } = parts;
    for (const s of [-1, 1]) {
      const feet = [];
      for (let k = 0; k < count; k++) {
        const fz = z - 0.25 + k * 0.6,
          [fx, fy] = railPoint(lines, s, fz),
          x = s * (Math.abs(fx) + 0.22),
          foot = [x, fy + 0.4, fz];
        feet.push(foot);
        stick(rig, foot, [s * 0.3, head, z], 0.022, TAR);
        spar.add(shapes.cyl6, dim(C(SPAR), 0.5), TRS(x, fy + 0.32, fz, 0.2, 0.08, 0.2, 0, 0, Math.PI / 2)); // the upper deadeye
        spar.add(shapes.cyl6, dim(C(SPAR), 0.5), TRS(x, fy - 0.06, fz, 0.2, 0.08, 0.2, 0, 0, Math.PI / 2)); // and the lower
        stick(rig, [x, fy + 0.3, fz], [x, fy, fz], 0.03, HEMP); // the lanyard between them
        iron.add(shapes.box, IRON, TRS(x, fy - 0.7, fz, 0.04, 0.66, 0.06)); // the chain plate down the side
      }
      if (count > 1) {
        const fz0 = z - 0.4,
          fz1 = z - 0.1 + count * 0.6,
          [cx, cy] = railPoint(lines, s, z + count * 0.3);
        spar.box(s * (Math.abs(cx) + 0.12), cy - 0.12, (fz0 + fz1) / 2, 0.32, 0.08, fz1 - fz0, dim(C(SPAR), 0.75)); // the channel
      }
      if (!climb) continue;
      const span = head - feet[0][1];
      for (let h = 0.45; h < span - 0.5; h += RATLINE_GAP) {
        const t = h / span,
          on = f => [lerp(f[0], s * 0.3, t), lerp(f[1], head, t), lerp(f[2], z, t)];
        stick(rig, on(feet[0]), on(feet[count - 1]), 0.009, HEMP);
      }
    }
  }

  // A square-rigged mast stepped at z: lower mast, a top on trestle-trees (the main with a crow's nest), a topmast, its
  // yards with their sails, braces and lifts, and shrouds.
  function squareMast(parts, spec, lines, m, far, split) {
    const upper = split ?? parts,
      { spar, rig, set } = upper,
      y0 = lines.deck(m.z),
      tall = m.height > 13,
      topY = y0 + m.height * (tall ? 0.62 : 0.92),
      wood = C(SPAR),
      cloth = C(sailOf(spec, m)),
      thick = clamp(m.height / 40, 0.16, 0.62);
    const cylinder = far ? shapes.cyl6 : shapes.cyl16,
      lowerHeight = tall ? m.height * 0.62 : m.height;
    if (split) {
      const breakHeight = clamp(split.height, 0.05, lowerHeight - 0.05);
      split.pivot = [0, y0 + breakHeight, m.z];
      parts.spar.add(cylinder, wood, TRS(0, y0 - 1, m.z, thick, breakHeight + 1, thick));
      spar.add(cylinder, wood, TRS(0, split.pivot[1], m.z, thick, lowerHeight - breakHeight, thick));
    } else spar.add(cylinder, wood, TRS(0, y0 - 1.0, m.z, thick, lowerHeight + 1.0, thick));
    if (tall) {
      spar.add(
        far ? shapes.cyl6 : shapes.cyl16,
        dim(wood, 0.9),
        TRS(0, topY - 0.6, m.z, thick * 0.58, m.height * 0.38 + 0.6, thick * 0.58),
      );
      spar.box(0, topY, m.z, 2.1, 0.09, 1.7, dim(wood, 0.8)); // the top
    }
    m.yards.forEach(([up, halfWidth, drop], n) => {
      const y = y0 + m.height * up,
        z = m.z - thick * 0.7;
      stick(spar, [-halfWidth - 0.35, y, z], [halfWidth + 0.35, y, z], clamp(halfWidth / 30, 0.08, 0.22), wood);
      if (spec.rags) {
        if (!far) rags(upper.furl, [-halfWidth + 0.3, y, z + 0.1], [halfWidth - 0.3, y, z + 0.1], drop, cloth, Math.round(m.z * 3) + n, 9);
      } else {
        squareSail(set, rig, z, y - 0.12, halfWidth, drop, cloth, Math.round(m.z * 3) + n, far);
        furledSquare(upper, z, y, halfWidth, dim(cloth, 0.92), far);
      }
      if (far) return;
      for (const s of [-1, 1]) {
        stick(split?.stays ?? rig, [s * (halfWidth + 0.3), y, z], railPoint(lines, s, m.z + Math.max(3, m.height * 0.25)), 0.014, HEMP); // a brace
        stick(rig, [s * halfWidth, y, z], [0, y + m.height * 0.12, m.z], 0.012, HEMP); // a lift
        if (!spec.rags) stick(set, [s * halfWidth * 0.95, y - drop, z - 0.25], railPoint(lines, s, m.z + 1.4), 0.016, HEMP); // a sheet, seen while she sails
      }
    });
    if (far) return;
    if (tall) {
      for (const s of [-1, 1]) spar.box(s * 0.5, topY - 0.3, m.z, 0.12, 0.3, 1.5, dim(wood, 0.7)); // the trestle-trees under the top
      if (m.nest) {
        const post = k => [Math.cos((k / 10) * Math.PI * 2) * 0.95, topY + 0.09, m.z + Math.sin((k / 10) * Math.PI * 2) * 0.78];
        for (let k = 0; k < 10; k++) {
          const [px, py, pz] = post(k),
            [qx, , qz] = post(k + 1);
          spar.add(shapes.cyl6, dim(wood, 0.85), TRS(px, py, pz, 0.05, 0.95, 0.05));
          stick(spar, [px, py + 0.95, pz], [qx, py + 0.95, qz], 0.06, dim(wood, 0.75)); // the hoop round the nest
        }
      }
    }
    shrouds(split ? { ...parts, rig: split.stays } : parts, lines, m.z, topY - 0.1, tall ? 5 : 2, m.height > 8);
    pinRail(parts, lines, m.z, y0);
  }
  // A fife rail round the mast's foot with belaying pins, the falls of the halyards coiled on the deck below it.
  function pinRail(parts, lines, z, y0) {
    const { spar, rig } = parts,
      w = Math.min(0.75, lines.inner(z, y0) * 0.5),
      wood = dim(C(SPAR), 0.8);
    for (const s of [-1, 1]) {
      spar.box(s * w, y0, z + 0.55, 0.1, 0.85, 0.1, wood);
      spar.box(s * w, y0, z - 0.55, 0.1, 0.85, 0.1, wood);
    }
    spar.box(0, y0 + 0.8, z + 0.55, w * 2 + 0.2, 0.08, 0.12, wood);
    for (let x = -w + 0.15; x < w; x += 0.22) spar.add(shapes.cyl6, dim(wood, 1.2), TRS(x, y0 + 0.72, z + 0.55, 0.035, 0.26, 0.035));
    for (const s of [-1, 1])
      for (let k = 0; k < 3; k++)
        rig.add(shapes.cyl16, HEMP, TRS(s * w * 0.5, y0 + k * 0.04, z + 1.0, 0.5 - k * 0.06, 0.04, 0.5 - k * 0.06));
  }

  // Where a lateen mast's head, the sling of its yard, the yard's two ends and the sail's after corner lie.
  function lateenLines(lines, m) {
    const y0 = lines.deck(m.z),
      [len, up, angle] = m.yard,
      head = [0, y0 + m.height, m.z - 0.12 * m.height],
      sling = [0, y0 + m.height * up, m.z - 0.12 * m.height * up],
      dir = [0, Math.sin(angle), Math.cos(angle)],
      tack = [0, sling[1] - dir[1] * len * 0.42, sling[2] - dir[2] * len * 0.42];
    return {
      y0,
      len,
      head,
      sling,
      tack,
      peak: [0, sling[1] + dir[1] * len * 0.58, sling[2] + dir[2] * len * 0.58],
      clew: [0, lines.top(lines.L * 0.6) + 0.35, Math.min(lines.L * 0.78, tack[2] + len * 0.82)],
    };
  }

  // A lateen sail set, into gb: a sheet of cloths between yard and foot, deeply bellied to leeward (the wind's side is `windward`,
  // +1 starboard), with stitched panel seams, scalloped foot hem, yard lashings, and sheet to the lee rail.
  function lateenSail(gb, spec, lines, m, far, windward) {
    const { len, tack, peak, clew } = lateenLines(lines, m),
      COLS = far ? 2 : 10,
      ROWS = far ? 1 : 6,
      lee = -windward,
      at = (i, j) => {
        const s = i / COLS,
          t = j / ROWS, // along the yard, and down from it toward the foot
          luff = [lerp(tack[0], peak[0], s), lerp(tack[1], peak[1], s), lerp(tack[2], peak[2], s)],
          foot = [lerp(tack[0], clew[0], s), lerp(tack[1], clew[1], s) + 0.16 * Math.sin(s * Math.PI), lerp(tack[2], clew[2], s)],
          belly = Math.sin(s * Math.PI) * Math.sin(t * Math.PI * 0.86) * len * 0.135 * (1 - 0.42 * s);
        return [lerp(luff[0], foot[0], t) + lee * belly, lerp(luff[1], foot[1], t), lerp(luff[2], foot[2], t) - 0.04 * belly];
      };
    canvas(gb, COLS, ROWS, at, (i, j) => {
      const seam = !far && i > 0 && i < COLS && i % 2 === 0 ? 0.88 : 1;
      return dim(clothTone(C(sailOf(spec, m)), i, j, ROWS, m.z), seam);
    });
    if (!far) {
      for (let i = 0; i < COLS; i++) stick(gb, at(i, ROWS), at(i + 1, ROWS), 0.014, HEMP);
      // Yard robands lashing the luff edge along the sloping lateen yard.
      for (let i = 1; i < COLS; i += 2) {
        const p = at(i, 0);
        stick(gb, p, [0, p[1] + 0.09, p[2]], 0.01, HEMP);
      }
      stick(gb, at(COLS, ROWS), railPoint(lines, lee, lines.L * 0.75), 0.012, HEMP); // the sheet
    }
  }

  // The point the share t of the way from a to b.
  const between = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  // The sail gathered into a bundle along its yard, from a little within `from` to a little short of `to`, hanging just under the
  // spar between those two points of it.
  function furledAlong(furl, from, to, tone, far) {
    const a = between(from, to, 0.07),
      b = between(from, to, 0.9);
    stick(furl, [a[0], a[1] - 0.1, a[2]], [b[0], b[1] - 0.1, b[2]], far ? 0.18 : 0.15, tone, far ? shapes.cyl6 : shapes.cyl);
  }

  // The hoisted yard's spar: from a little beyond its tack to a little beyond its peak. Its two ends.
  function hoistedYard(spar, lines, m) {
    const { tack, peak } = lateenLines(lines, m),
      from = [0, tack[1], tack[2] - 0.15],
      to = [0, peak[1], peak[2] + 0.2];
    stick(spar, from, to, 0.07, C(SPAR));
    return [from, to];
  }

  // Its ropes while it is hoisted: the tack lashed at the stem-head, and the halyard's tie from the mast's head to its sling.
  function hoistedRopes(rig, lines, m) {
    const { head, sling, tack } = lateenLines(lines, m);
    stick(rig, tack, [0, lines.top(-lines.L), -lines.L * 0.96], 0.014, HEMP);
    stick(rig, head, sling, 0.02, HEMP);
  }

  // Where a lateen yard lies once it is lowered along the boat (a boat beached, moored or rowed leaves nothing standing that the
  // wind can take): fore and aft to starboard of the mast, a bundle's breadth clear of it, from a rest on her forward quarters to
  // one abreast her after quarters, rising and falling with her sheer between them; its after end overhangs her stern as far as
  // the yard is longer than that.
  function stowedLines(lines, m, spec) {
    const [len] = m.yard,
      ahead = -lines.L * 0.73,
      abaft = lines.L * 0.73,
      aside = 0.1 + m.height * 0.012 + 0.1, // the mast's thickness at its foot (lateenMast) and a hand's room
      // its axis over a rest: the thickness of the rest and of the spar over an open boat's cap rail, a crutch's height over a deck
      over = z => (spec.open ? lines.top(z) + 0.07 : lines.deck(z) + 0.8) + 0.035,
      heel = [aside, over(ahead), ahead];
    return { aside, heel, after: [aside, over(ahead) + ((over(abaft) - over(ahead)) * len) / (abaft - ahead), ahead + len] };
  }

  // What the lowered yard lies on at the station z: in an open boat a tab on the cap rail reaching in under it; on a deck, a
  // crutch standing on the deck, its fork under the spar.
  function yardRest(spar, lines, spec, x, z, wood) {
    if (spec.open) {
      const side = lines.frame(z, 1)[0] - 0.07, // her planking's inner face at the rail (the 0.07 her inside leaves)
        from = x - 0.1;
      spar.box((from + side + 0.03) / 2, lines.top(z), z, side + 0.03 - from, 0.07, 0.16, wood);
      return;
    }
    const foot = lines.deck(z);
    stick(spar, [x, foot, z], [x, foot + 0.8, z], 0.05, wood);
    for (const s of [-1, 1]) stick(spar, [x, foot + 0.68, z], [x + s * 0.12, foot + 0.94, z], 0.03, wood);
  }

  // The yard stowed: the spar lowered along the boat, the sail furled and tied under it; and, near, the two rests it lies on,
  // its gaskets, and its ropes made fast: the halyard from the mast's head to its sling, its heel lashed to the stem-head and its
  // after end guyed to the stern-head.
  function stowedYard(parts, spec, lines, m, far) {
    const { spar, rig, furl } = parts,
      { aside, heel, after } = stowedLines(lines, m, spec),
      wood = C(SPAR);
    stick(spar, heel, after, 0.07, wood);
    furledAlong(furl, heel, after, dim(C(sailOf(spec, m)), 0.72), far);
    if (far) return;
    for (const z of [heel[2], lines.L * 0.73]) yardRest(spar, lines, spec, aside, z, wood);
    // gaskets round spar and sail, a loop over the spar, down each side and under the bundle, of rod without its ends (hidden
    // where each run meets the next)
    const loop = [
        [0, 0.05],
        [-0.12, -0.06],
        [0, -0.2],
        [0.12, -0.06],
      ],
      len = m.yard[0];
    for (let d = 0.8; d < len - 0.8; d += 0.85) {
      const p = between(heel, after, d / len);
      for (let k = 0; k < loop.length; k++)
        stick(
          rig,
          [p[0] + loop[k][0], p[1] + loop[k][1], p[2]],
          [p[0] + loop[(k + 1) % 4][0], p[1] + loop[(k + 1) % 4][1], p[2]],
          0.012,
          HEMP,
          GASKET,
        );
    }
    stick(rig, lateenLines(lines, m).head, between(heel, after, 0.42), 0.02, HEMP); // the halyard, to the yard's sling
    stick(rig, heel, [0, lines.top(-lines.L), -lines.L * 0.96], 0.012, HEMP); // its heel lashed to the stem-head
    stick(rig, after, [0, lines.top(lines.L), lines.L * 0.98], 0.014, HEMP); // its after end guyed to the stern-head
  }

  // A lateen mast: a short pole raked forward and its long yard in one of the three poses. Hoisted, the yard is slung near the
  // mast's head, its tack low by the stem and its peak high aft; her sail under it is set (the wind on her port side;
  // `parts.setOther`, if given, takes it set with the wind on her starboard side, for a boat that goes about), in rags
  // (`spec.rags`), or furled along the yard. Stowed, the yard lies along the boat with the sail furled under it. Apart, only her
  // set sails are drawn here: the yard in both poses is built of her own (lateenYardParts). Her shrouds, a side, always.
  function lateenMast(parts, spec, lines, m, far) {
    const { spar, rig, set, setOther, furl } = parts,
      { y0, len, head, tack, peak } = lateenLines(lines, m),
      pose = spec.lateenYard ?? HOISTED,
      cloth = C(sailOf(spec, m));
    stick(spar, [0, y0 - 0.3, m.z], head, 0.1 + m.height * 0.012, C(SPAR), far ? shapes.cyl6 : shapes.taper);
    if (pose === STOWED) stowedYard(parts, spec, lines, m, far);
    else {
      // her sail under the yard as she carries it at sea: set from either side, or left hanging in rags
      if (spec.rags) {
        if (!far) rags(furl, tack, peak, len * 0.25, cloth, Math.round(m.z), 7);
      } else {
        lateenSail(set, spec, lines, m, far, -1);
        if (setOther) lateenSail(setOther, spec, lines, m, far, 1);
      }
      // the yard of the hull itself, and what belongs to it alone: its sail furled along it, and its two ropes
      if (pose === HOISTED) {
        const [from, to] = hoistedYard(spar, lines, m);
        if (!spec.rags) furledAlong(furl, from, to, dim(cloth, 0.72), far);
        if (!far) hoistedRopes(rig, lines, m);
      }
    }
    if (far) return;
    stick(rig, head, railPoint(lines, 1, m.z + 0.9), 0.014, TAR); // a shroud a side
    stick(rig, head, railPoint(lines, -1, m.z + 0.9), 0.014, TAR);
  }

  // A lateen boat's yard apart from her hull, as arrays for the page to mesh (rendering/ship-meshes.js): `hoisted` (the spar and its two ropes,
  // shown while she sails) and `stowed` (the spar, its rests, gaskets and ropes, and the sail furled under it, shown while she
  // lies), each { spar, rig, sail }, a null where a pose has none of a kind. Every lateen mast of the spec.
  function lateenYardParts(spec, far = false) {
    const lines = shipLines(spec),
      apart = { hoisted: { spar: new GB(), rig: new GB(), sail: null }, stowed: { spar: new GB(), rig: new GB(), sail: new GB() } };
    for (const m of spec.masts ?? []) {
      if (m.rig !== 'lateen') continue;
      hoistedYard(apart.hoisted.spar, lines, m);
      if (!far) hoistedRopes(apart.hoisted.rig, lines, m);
      stowedYard({ spar: apart.stowed.spar, rig: apart.stowed.rig, furl: apart.stowed.sail }, spec, lines, m, far);
    }
    const arrays = gb => (gb?.count ? gb.parts(!gb.wide) : null);
    for (const pose of Object.values(apart)) for (const kind of ['spar', 'rig', 'sail']) pose[kind] = arrays(pose[kind]);
    return apart;
  }

  // A bowsprit run out over the stem, and the stay from the foremast to its end.
  function bowsprit(parts, spec, lines) {
    const { L } = lines,
      bow = lines.deck(-L + 1) + 0.5,
      end = [0, bow + L * 0.2, -L - L * 0.42];
    stick(parts.spar, [0, bow, -L + 2.4], end, clamp(L / 100, 0.08, 0.17), C(SPAR));
    stick(parts.rig, end, [0, lines.keel(-L) * 0.2 + 0.4, -L - 0.2 - (spec.rake?.[0] ?? 0) * L], 0.02, TAR); // the bobstay
    const fore = spec.masts[0];
    stick(parts.rig, [0, lines.deck(fore.z) + fore.height * 0.62, fore.z], end, 0.022, TAR); // the forestay
  }

  // Every mast of a spec, its stays fore and aft, and the bowsprit where she has one.
  function buildRig(parts, spec, lines, far = false, split = null) {
    const masts = spec.masts ?? [];
    for (let i = 0; i < masts.length; i++) {
      const m = masts[i];
      if (m.rig === 'lateen') lateenMast(parts, spec, lines, m, far);
      else squareMast(parts, spec, lines, m, far, split?.index === i ? split : null);
    }
    if (far || !spec.masts) return;
    const { L } = lines;
    spec.masts.forEach((m, i) => {
      if (m.rig === 'lateen') return;
      const head = lines.deck(m.z) + m.height * (m.height > 13 ? 0.62 : 0.92),
        ahead = spec.masts[i - 1],
        rig = split?.index === i ? split.stays : parts.rig;
      if (ahead)
        stick(split?.index === i - 1 ? split.stays : rig, [0, head, m.z], [0, lines.deck(ahead.z) + 1.2, ahead.z], 0.02, TAR); // a stay to the foot of the mast ahead
      else if (!(spec.gear ?? []).includes('bowsprit')) stick(rig, [0, head, m.z], [0, lines.top(-L) + 0.2, -L * 0.98], 0.02, TAR); // the forestay
      stick(rig, [0, lines.deck(m.z) + m.height, m.z], railPoint(lines, 0, clamp(m.z + m.height * 0.5, -L, L - 0.4)), 0.016, TAR); // the backstay
    });
    if ((spec.gear ?? []).includes('bowsprit')) bowsprit(parts, spec, lines);
  }

  return { buildRig, lateenYardParts };
}

export { APART as YARD_APART, HOISTED as YARD_HOISTED, STOWED as YARD_STOWED };
