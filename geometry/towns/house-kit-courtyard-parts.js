/**
 * The parts of a courtyard house, placed on a wall face (`facePut`): windows in deep reveals behind wooden screens, carved doors in
 * arched surrounds, the benches and jars by them, a shop's counter and awning, water spouts and the ends of roof beams.
 * house-kit-courtyard.js puts them together. `kit.stone` is the mud brick here: a renderer may draw that kind in a brick material of
 * its own. Worker-safe.
 *
 * @level part
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { C, TRS, without } from '../builder/primitives.js';
import { facePut } from './house-kit-frame.js';
import { shopAwning } from '../cloth/hung-cloth.js';
import { kitStain } from './house-kit-marks.js';

const IRON = [0.035, 0.032, 0.03];
const ARCH_STONES = 9, // the voussoirs of an arch head
  KEY_OUT = 0.03, // metres that the keystone is thicker than the others, for they go into each other
  DOOR_OUT = 0.1, // metres before the wall at which a door's leaves stand: before the plinth, which is 0.12 thick
  SHOP_GLOW = 0.4, // a lit shop's opening is a wide pane: dimmer than a window's
  RING = 0.26, // the depth of an arch's ring of stones, from its soffit to its back
  SPANDREL_STEPS = 5;
// A lean kit (the kit frame's kitNew: a block seen from the middle distance) gives what is
// rounded or fine fewer faces where the eye cannot tell them apart there, and draws nothing a house's random stream would not
// draw: so a house is the same house lean or full, with the same lit windows. A door's arch there has fewer stones; a short rod
// out of a wall (a beam's end, a spout) is a box of the same section with no end in the wall (ROD_SQUARE: a square's side for a
// hexagon's width across its corners, of the same area).
const LEAN_ARCH_STONES = 5,
  ROD_SQUARE = 0.8;

// How far across from its middle an arch's soffit stands at the height `y` over its springing, in metres: the ring's stones are laid from their
// feet, half their depth under the arch's own line (archRing).
function ringAcross(radius, pointed, y) {
  let [from, to] = [0, Math.PI / 2];
  for (let k = 0; k < 14; k++) {
    const angle = (from + to) / 2,
      up = radius * Math.sin(angle) * (1 + pointed * (1 - Math.cos(angle)));
    if (up - RING / 2 < y) from = angle;
    else to = angle;
  }
  return radius * Math.cos(from);
}
/** A courtyard house parapet's height over the roof and its thickness, in metres. */
export const PARAPET = Object.freeze({ h: 0.85, t: 0.32 });
/**
 * A parapet's merlons, in metres: one to `step`, their width `w`, height `h` and `cap`, the cap's height `capH`, and the
 * heights of a merlon's foot (`at`, on the coping) and of its cap (`capAt`) over the parapet's top.
 */
export const MERLON = Object.freeze({ step: 0.82, w: 0.46, h: 0.34, cap: 0.24, capH: 0.2, at: 0.07, capAt: 0.41 });

/**
 * The faces of a block w by d, as face placers (0 front, 1 back, 2 +x, 3 -x), offset by (x, z) in the house's frame.
 * @param {number} x - The block's middle across, metres.
 * @param {number} z - The block's middle along, metres.
 * @param {number} w - Its width (x), metres.
 * @param {number} d - Its depth (z), metres.
 * @returns {Function[]} The four placers (`facePut`).
 */
export function blockFaces(x, z, w, d) {
  return [0, 1, 2, 3].map(f => facePut(f, w / 2, d / 2, x, z));
}

/**
 * The courtyard house's parts, bound to the kit's shapes and palette.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {object} o.palette - The house palette.
 * @returns {object} Each placed on a wall by a face placer `put` (`facePut`), in metres along it (u), up it (y) and out of it:
 * `archRing(builder, put, colour, u, y, r, out, thick, depth, pointed, shape, stones)`, the stones of a round or pointed arch
 * of half-width r springing at y; `archOpening(builder, ringBuilder, put, colour, ringColour, u, spring, r, out, depth,
 * pointed, half, top)`, an arched opening through a wall with its spandrels and the wall over its crown; `courtyardWindow(kit,
 * put, u, y, w, h, o)`, a window in a reveal (o.screen: a jutting lattice screen; o.bars; o.shut); `courtyardDoor(kit, put,
 * u, o)`, a studded door under an arch with its step, benches and lamp; `lantern(kit, put, u, y, glow)`; `parapet(kit, house,
 * w, d, h, o)`, the parapet of a flat roof w by d at height h, crenellated where o.crenel, with spouts; `beamEnds(kit, put,
 * len, y, timber, random)`; `waterJar(builder, put, u, out, scale, clay, random)`; `shopFront(kit, put, u, w, o)`.
 */
export function createCourtyardParts({ U: shapes, palette }) {
  const { windowLight: WARM, black: BLACK } = palette;
  // Parts without the faces that lie against something, near or far, where no one sees them: a rod set in a wall without its end
  // there (a beam's end, a spout), a bar standing in a window's reveal without its ends in the sill and the lintel; and in a
  // screen, its posts and the uprights of its lattice without their ends in its floor and roof, the lattice's rails without their
  // ends in the posts, the lattice without its back to the room, each corbel without its top (under the one above) and its back
  // (on the wall).
  const ROD = without(shapes.cyl6, '-y'),
    BAR = without(shapes.cyl6, '-y', '+y'),
    POST = without(shapes.box, '-y', '+y'),
    UPRIGHT = without(shapes.box, '-y', '+y', '-z'),
    RAIL = without(shapes.box, '-x', '+x', '-z'),
    CORBEL = without(shapes.box, '+y', '-z');

  // A ring of short boxes along a round or pointed arch of half-width r whose springing line is at y; `pointed` lifts its crown.
  // `geo`: a whole box where the arch is seen from behind too; `stones`: how many, an odd number so one is the keystone.
  function archRing(builder, put, col, u, y, radius, out, thick, depth, pointed = 0, geo = shapes.boxF, stones = ARCH_STONES) {
    for (let stone = 0; stone < stones; stone++) {
      const a = (Math.PI * (stone + 0.5)) / stones,
        lift = pointed * Math.sin(a) * (1 - Math.abs(Math.cos(a))) * radius,
        x = u + radius * Math.cos(a),
        yy = y + radius * Math.sin(a) + lift;
      put(
        builder,
        geo,
        stone === (stones - 1) / 2 ? dim(col, 1.08) : col,
        x,
        yy - thick / 2,
        out,
        ((radius + thick) * Math.PI) / stones + 0.04,
        thick,
        depth + (stone === (stones - 1) / 2 ? KEY_OUT : 0),
        a - Math.PI / 2,
      );
    }
  }

  // An opening under an arch in a wall of thickness `depth` (centred at out) whose edges stand at u ± half: the arch's ring of
  // half-width r springing at `spring`, the spandrels filled in steps between its back and the wall's edges, and the wall over
  // its crown up to `top`. `ring` is the builder of the ring's stones, `gb` that of the wall.
  function archOpening(builder, ring, put, col, ringCol, u, spring, radius, out, depth, pointed, half, top) {
    archRing(ring, put, ringCol, u, spring, radius, out, RING, depth, pointed, shapes.box);
    const crown = spring + radius * (1 + pointed) + RING,
      rise = crown - 0.3 - spring, // up to the wall over its crown
      steps = Math.max(SPANDREL_STEPS, Math.ceil(rise / RING)); // no step higher than the ring's stones are deep, or it would show past them
    for (let j = 0; j < steps; j++) {
      const low = (rise * j) / steps,
        high = (rise * (j + 1)) / steps,
        inner = ringAcross(radius, pointed, low) + 0.02; // in behind the ring, as far as its soffit at the foot of the step
      for (const s of [-1, 1])
        put(
          builder,
          shapes.box,
          col,
          u + (s * (inner + half)) / 2,
          spring + low,
          out,
          half - inner + 0.02,
          high - low + 0.01,
          depth - 0.04,
        );
    }
    put(builder, shapes.box, col, u, crown - 0.3, out, 2 * half + 0.02, top - crown + 0.3, depth - 0.04); // behind the ring's face, as the spandrels
  }

  // A short rod standing out of a wall from `out`, `len` long and `d` thick, tilted out of the wall by rx, with no end in the wall:
  // six-sided, or in a lean kit a box of the same section.
  function wallRod(kit, gb, put, col, u, y, out, d, len, rx) {
    if (kit.lean) put(gb, shapes.boxFootless, col, u, y, out, d * ROD_SQUARE, len, d * ROD_SQUARE, 0, rx);
    else put(gb, ROD, col, u, y, out, d, len, d, 0, rx);
  }

  // A window: a dark opening (lit at night) in a reveal of render, a timber lintel over it and a brick sill under it; o.screen
  // adds a mashrabiya, a box of turned lattice that juts from the wall on a corbel; o.bars, iron bars; o.shut, shutters folded back.
  function courtyardWindow(kit, put, u, y, width, height, options) {
    const col = options.render,
      lit = options.lit;
    const dark = lit ? height * 0.35 : 0; // the lit room is darker below the sill line, so its pane is in two
    put(kit.glass, shapes.quad, lit || BLACK, u, y + dark, 0.03, width, height - dark, 1);
    if (lit)
      put(
        kit.glass,
        shapes.quad,
        lit.map(c => c * 0.35),
        u,
        y,
        0.03,
        width,
        dark,
        1,
      );
    for (const sg of [-1, 1])
      put(kit.wall, shapes.boxF, dim(col, 0.97), u + sg * (width / 2 + 0.08), y - 0.06, 0.1, 0.16, height + 0.12, 0.2);
    put(kit.wood, shapes.boxF, options.timber, u, y + height, 0.08, width + 0.56, 0.15, 0.17); // the lintel, a palm trunk split and laid in the wall
    put(kit.stone, shapes.boxF, options.sill, u, y - 0.14, 0.11, width + 0.3, 0.1, 0.22);
    if (!options.dry)
      kitStain(kit, put, {
        u,
        top: y - 0.14,
        width: width + 0.2,
        height: Math.min(0.9, y * 0.4),
        seed: u * 0.731 + y * 0.317 + put.halfWidth * 0.113 + put.face * 0.21,
      });
    if (options.screen) {
      const screenWidth = width + 0.36,
        screenHeight = height + 0.3,
        deep = 0.46,
        y0 = y - 0.18,
        wood = options.screenWood,
        uprights = Math.max(3, Math.round(screenWidth / 0.14)),
        rails = Math.max(4, Math.round(screenHeight / 0.14));
      // its floor, its corbels stepping back to the wall (in a lean kit each a block of the same bulk), and its little roof
      put(kit.wood, shapes.boxF, dim(wood, 0.85), u, y0 - 0.16, deep / 2, screenWidth + 0.12, 0.16, deep + 0.02);
      for (let k = 0; k < 3; k++)
        if (kit.lean)
          put(kit.wood, shapes.boxF, dim(wood, 0.8), u + (k - 1) * screenWidth * 0.36, y0 - 0.46, deep * 0.325, 0.1, 0.3, deep * 0.65);
        else
          for (let step = 0; step < 3; step++)
            put(
              kit.wood,
              CORBEL,
              dim(wood, 0.8),
              u + (k - 1) * screenWidth * 0.36,
              y0 - 0.16 - (step + 1) * 0.1,
              (deep * (0.9 - step * 0.25)) / 2,
              0.1,
              0.1,
              deep * (0.9 - step * 0.25),
            );
      put(kit.wood, shapes.boxF, wood, u, y0 + screenHeight, deep / 2 + 0.03, screenWidth + 0.22, 0.12, deep + 0.12);
      for (const sg of [-1, 1]) {
        put(kit.wood, POST, wood, u + (sg * screenWidth) / 2, y0, deep - 0.03, 0.07, screenHeight, 0.07); // the front posts
        put(kit.trim, shapes.boxF, dim(wood, 0.9), u + (sg * screenWidth) / 2, y0, deep / 2, 0.02, screenHeight, deep, 0, 0); // and the sides, close boarded
      }
      // a lean shell (the middle distance, without its small parts) shows the lattice as one dark face in its place
      if (kit.lean) put(kit.wood, shapes.quad, dim(wood, 0.62), u, y0, deep - 0.02, screenWidth, screenHeight, 1);
      for (let k = 1; k < uprights; k++)
        put(kit.trim, UPRIGHT, wood, u - screenWidth / 2 + (k * screenWidth) / uprights, y0, deep - 0.02, 0.028, screenHeight, 0.028);
      for (let k = 1; k < rails; k++) put(kit.trim, RAIL, wood, u, y0 + (k * screenHeight) / rails, deep - 0.02, screenWidth, 0.028, 0.028);
      put(kit.trim, shapes.box, dim(wood, 0.9), u, y0 + screenHeight * 0.42, deep, screenWidth + 0.02, 0.06, 0.05); // the rail across the middle
    } else if (options.bars) {
      for (let k = 1; k < 4; k++) put(kit.cloth, BAR, IRON, u - width / 2 + (k * width) / 4, y - 0.05, 0.12, 0.035, height + 0.1, 0.035);
    } else if (options.shut) {
      const shutterWidth = width / 2;
      for (const sg of [-1, 1]) {
        put(kit.wood, shapes.boxF, options.shut, u + sg * (width / 2 + 0.16 + shutterWidth / 2), y, 0.035, shutterWidth, height, 0.05); // the leaves in the shell, kept in the middle distance
        for (let k = 1; k < 5; k++)
          put(
            kit.trim,
            shapes.boxF,
            dim(options.shut, 0.75),
            u + sg * (width / 2 + 0.16 + shutterWidth / 2),
            y + (k * height) / 5,
            0.065,
            shutterWidth - 0.06,
            0.03,
            0.02,
          ); // louvres
      }
    }
  }

  // A door in an arched surround: two leaves of studded, panelled wood set back in a reveal, piers and a ring of brick or carved
  // plaster round the arch, a carved panel over it, a step, and mud-brick benches either side for sitting out at dusk.
  function courtyardDoor(kit, put, u, options) {
    const { R, render: col, door: doorColour } = options,
      doorWidth = options.w ?? 1.25 + R() * 0.35,
      doorHeight = options.h ?? 2.35 + R() * 0.3,
      radius = doorWidth / 2,
      spring = doorHeight - radius,
      pointed = R() < 0.5 ? 0.35 : 0,
      frame = options.rich ? dim(options.trim, 1.02) : options.sill;
    put(kit.glass, shapes.quad, BLACK, u, 0, 0.02, doorWidth + 0.1, doorHeight + 0.25, 1); // the dark of the arch above the leaves
    for (const side of [-1, 1]) {
      const leafU = u + (side * doorWidth) / 4;
      put(kit.trim, shapes.boxF, dim(doorColour, 0.94 + 0.08 * side), leafU, 0.04, DOOR_OUT, doorWidth / 2 - 0.02, spring + 0.1, 0.07);
      for (let k = 0; k < 3; k++)
        put(
          kit.trim,
          shapes.boxF,
          dim(doorColour, 0.78),
          leafU,
          0.32 + k * (spring - 0.3) * 0.33,
          DOOR_OUT + 0.05,
          doorWidth / 2 - 0.22,
          (spring - 0.6) * 0.26,
          0.03,
        ); // panels
      for (let a = 0; a < 3; a++)
        for (let b = 0; b < 4; b++)
          put(
            kit.cloth,
            shapes.boxF,
            IRON,
            leafU + (a - 1) * doorWidth * 0.14,
            0.25 + b * spring * 0.27,
            DOOR_OUT + 0.065,
            0.045,
            0.045,
            0.03,
          ); // studs
      put(
        kit.cloth,
        shapes.cyl6,
        [0.3, 0.24, 0.1],
        leafU - side * doorWidth * 0.16,
        spring * 0.55,
        DOOR_OUT + 0.09,
        0.09,
        0.09,
        0.05,
        0,
        Math.PI / 2,
      ); // a ring to knock with
    }
    for (const sg of [-1, 1]) put(kit.wall, shapes.boxF, col, u + sg * (radius + 0.2), 0, 0.17, 0.4, spring + 0.02, 0.34); // the piers, deep as the wall is thick
    archRing(kit.stone, put, frame, u, spring, radius, 0.2, 0.26, 0.38, pointed, shapes.boxF, kit.lean ? LEAN_ARCH_STONES : ARCH_STONES);
    put(kit.wall, shapes.boxF, dim(col, 1.02), u, spring + radius * (1 + pointed * 0.4) + 0.12, 0.12, doorWidth + 0.9, 0.5, 0.24); // the wall over the arch, standing proud
    const nb = Math.max(3, Math.round(doorWidth / 0.22));
    for (let k = 0; k < nb; k++)
      put(
        kit.wall,
        shapes.boxF,
        dim(col, 0.9),
        u + (k + 0.5 - nb / 2) * ((doorWidth + 0.7) / nb),
        spring + radius * (1 + pointed * 0.4) + 0.2,
        0.27,
        0.1,
        0.26,
        0.06,
      ); // its carved band
    put(kit.stone, shapes.box, dim(options.sill, 0.92), u, -0.6, 0.35, doorWidth + 0.9, 0.78, 0.7); // the step
    if (options.benches)
      for (const sg of [-1, 1]) put(kit.wall, shapes.box, dim(col, 0.95), u + sg * (radius + 1.2), -0.3, 0.28, 1.4, 0.78, 0.56);
    if (options.lamp) lantern(kit, put, u + radius + 0.6, spring + 0.4, options.lamp);
  }

  // An oil lantern on an iron bracket by a door, lit at night.
  function lantern(kit, put, u, y, glow) {
    put(kit.cloth, shapes.box, IRON, u, y + 0.5, 0.22, 0.04, 0.04, 0.44);
    put(kit.cloth, shapes.box, IRON, u, y + 0.34, 0.42, 0.22, 0.04, 0.22);
    put(kit.glass, shapes.box, glow, u, y + 0.06, 0.42, 0.16, 0.28, 0.16);
    put(kit.cloth, shapes.cone6, IRON, u, y + 0.38, 0.42, 0.26, 0.16, 0.26);
  }

  // The parapet round a flat roof of w by d at height h: walls of brick under render, a coping, and on a rich house a crest of
  // stepped merlons; water spouts of hollowed palm through its foot, each with the stain of its run-off down the wall below. Each of
  // its blocks stands on the one below, without the foot no one sees; the coping, whose edge stands out over the wall, keeps its
  // own in a full kit, where its underside shows from the street.
  function parapet(kit, house, width, depth, height, options) {
    const col = options.render,
      ph = options.ph ?? PARAPET.h,
      t = PARAPET.t,
      coping = kit.lean ? shapes.boxFootless : shapes.box,
      box = (x, y, z, sx, sy, sz, c, shape = shapes.boxFootless) => kit.wall.add(shape, c, TRS(x, y, z, sx, sy, sz));
    box(0, height, depth / 2 - t / 2, width, ph, t, col);
    box(0, height, -depth / 2 + t / 2, width, ph, t, col);
    for (const sg of [-1, 1]) box((sg * (width - t)) / 2, height, 0, t, ph, depth - 2 * t, col);
    const top = height + ph;
    box(0, top, depth / 2 - t / 2, width + 0.06, 0.07, t + 0.06, dim(col, 1.06), coping);
    box(0, top, -depth / 2 + t / 2, width + 0.06, 0.07, t + 0.06, dim(col, 1.06), coping);
    for (const sg of [-1, 1]) box((sg * (width - t)) / 2, top, 0, t + 0.06, 0.07, depth - 2 * t, dim(col, 1.06), coping);
    if (options.crenel) {
      const step = MERLON.step;
      for (const [len, sx, sz, along] of [
        [width, 0, depth / 2 - t / 2, 'x'],
        [width, 0, -depth / 2 + t / 2, 'x'],
        [depth - 2 * t, width / 2 - t / 2, 0, 'z'],
        [depth - 2 * t, -width / 2 + t / 2, 0, 'z'],
      ]) {
        const n = Math.max(1, Math.floor(len / step));
        for (let k = 0; k < n; k++) {
          const a = (k + 0.5 - n / 2) * (len / n),
            x = along === 'x' ? a : sx,
            z = along === 'z' ? a : sz;
          box(x, top + MERLON.at, z, along === 'x' ? MERLON.w : t, MERLON.h, along === 'x' ? t : MERLON.w, col);
          box(x, top + MERLON.capAt, z, along === 'x' ? MERLON.cap : t * 0.7, MERLON.capH, along === 'x' ? t * 0.7 : MERLON.cap, col);
        }
      }
    }
    for (const face of options.spoutFaces) {
      const put = options.faces[face],
        len = face < 2 ? width : depth,
        n = Math.max(1, Math.round(len / 5));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5 - n / 2) * (len / n) + (house.R() - 0.5) * 0.8;
        wallRod(kit, kit.wood, put, options.timber, u, height + 0.12, -0.1, 0.16, 0.8, Math.PI / 2 - 0.12);
        kitStain(kit, put, {
          u,
          top: height + 0.05,
          width: 0.5,
          height: Math.min(height - 0.5, 1.6 + house.R() * 2.5),
          seed: u * 0.37 + face * 0.19 + height * 0.07,
        });
      }
    }
  }

  // The ends of the palm-trunk beams that carry a floor, standing out of the wall in a row under it.
  function beamEnds(kit, put, len, y, timber, random) {
    const n = Math.max(2, Math.round(len / 0.7));
    for (let k = 0; k < n; k++)
      wallRod(
        kit,
        kit.wood,
        put,
        dim(timber, 0.85 + random() * 0.3),
        (k + 0.5 - n / 2) * (len / n),
        y,
        -0.05,
        0.17,
        0.2 + random() * 0.18, // how far it stands out of the wall
        Math.PI / 2,
      );
  }

  // A big water jar of fired clay, with its neck and a lid of wood.
  function waterJar(gb, put, u, out, s, clay, R) {
    put(gb, shapes.sph, clay, u, 0.02, out, 0.62 * s, 0.86 * s, 0.62 * s);
    put(gb, shapes.taper, dim(clay, 0.92), u, 0.6 * s, out, 0.3 * s, 0.26 * s, 0.3 * s);
    if (R() < 0.6) put(gb, shapes.cyl, C(0x5a4632, 0.1, R), u, 0.88 * s, out, 0.34 * s, 0.04, 0.34 * s);
  }

  // A shop in the ground floor: a wide opening with a counter across it, wares on it and hung rugs beside it, and an awning of
  // striped cloth on poles over the way.
  function shopFront(kit, put, u, width, options) {
    const { R: random, timber } = options,
      awning = C(pickR(random, options.awnings), 0.08, random),
      stripe = C(0xd8cfb8, 0.05, random);
    put(kit.glass, shapes.quad, options.lit ? dim(WARM[2], SHOP_GLOW) : BLACK, u, 0.1, 0.025, width, 2.2, 1); // a shop's deep room, lamplit far inside
    for (const sg of [-1, 1]) put(kit.wall, shapes.boxF, dim(options.render, 0.96), u + sg * (width / 2 + 0.12), 0, 0.12, 0.24, 2.4, 0.24);
    put(kit.wood, shapes.boxF, timber, u, 2.3, 0.09, width + 0.6, 0.18, 0.18);
    put(kit.wood, shapes.box, dim(timber, 1.1), u, 0, 0.45, width - 0.2, 0.85, 0.6); // the counter
    for (let k = 0; k < 4; k++) {
      const x = u + (k - 1.5) * (width / 4.2),
        wares = pickR(random, [0x9a5a2a, 0xc9a24a, 0x7a3a2a, 0x5a6a2a, 0xd8cfb8, 0xa0603c]);
      put(kit.cloth, shapes.cyl, C(0x8a7048, 0.1, random), x, 0.85, 0.45, 0.42, 0.18, 0.42);
      put(kit.cloth, shapes.sph, C(wares, 0.12, random), x, 0.93, 0.45, 0.36, 0.18, 0.36);
    }
    const aw = width + 0.8;
    shopAwning(kit.cloth, put, u, aw, { wall: 3.0, front: 2.54, out: 1.88, stripes: 7, colors: [stripe, awning], valance: awning });
    for (const sg of [-1, 1]) put(kit.wood, shapes.cyl6, timber, u + sg * (aw / 2 - 0.05), -0.2, 1.86, 0.08, 2.75, 0.08);
    if (random() < 0.7) {
      const rug = C(pickR(random, options.rugs), 0.1, random),
        ru = u + (random() < 0.5 ? -1 : 1) * (width / 2 + 0.9);
      put(kit.cloth, shapes.quad, dim(rug, 0.55), ru, 0.7, 0.04, 1.2, 1.9, 1);
      put(kit.cloth, shapes.quad, rug, ru, 0.82, 0.05, 0.94, 1.66, 1);
      put(kit.cloth, shapes.quad, dim(rug, 1.6), ru, 1.4, 0.055, 0.4, 0.4, 1, Math.PI / 4);
    }
  }

  return { archOpening, archRing, beamEnds, courtyardDoor, courtyardWindow, lantern, parapet, shopFront, waterJar };
}
