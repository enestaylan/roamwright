/**
 * A decked or square-sterned vessel's stern: her transom, bowed out between the fashion pieces her planks end on and closed over the
 * deck by an arched taffrail; and, where her spec asks for them, the windows of the cabin aft, and a gallery under them that turns the
 * corner into a badge on each quarter, with carved panels over them. What it stands on, a counter that leans out over the sternpost, is in her lines
 * (ship-lines.js `overhang`). Bow to -z, the waterline at y 0, metres.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { sweepRound } from './ship-ropes.js';
import { TIMBER_MARKS, board, sweepTimber } from './ship-timber.js';

const CAMBER = 0.055, // how far a ship's transom is bowed out amidships, as a share of her half beam
  ARCH = 0.13, // how much higher her taffrail stands amidships than at her quarters, as a share of its half breadth
  ACROSS = 8, // the pieces a bowed transom is drawn in, side to side
  LEAVES = 8, // round a carved boss
  CASTLE_BOARD = 0.27, // metres: the boards of a stern over her sheer
  WINDOW = Object.freeze({ gap: 0.82, wide: 0.56, high: 0.85, sill: 1.5 }), // metres; the sill under the after deck
  GALLERY = Object.freeze({ under: 0.42, out: 0.72, rail: 0.52, past: 0.16 }), // its floor under the sills, how far it stands out, its rail's height, how far it reaches past her quarters
  BADGE = Object.freeze({ from: 2.5, to: 0.35, out: 0.34 }), // the bay on each quarter: metres before her stern it begins and ends, and how far it stands out
  PANES = Object.freeze({ dark: [0.045, 0.052, 0.056], bright: [0.23, 0.265, 0.28] }), // small old panes seen by day from outside, linear: some look into the cabin, some catch the sky
  OAK = Object.freeze([0.33, 0.255, 0.17]), // the joiners' work about her cabin, oiled and scrubbed, paler than her tarred planks
  WORN = Object.freeze([0.2, 0.18, 0.155]), // the grey of timber rubbed bare at its edges, linear
  STANCHION_GAP = 1.1, // metres between a plain stern's stanchions
  pane = createHash(977);

// The colour of the carved and joined work of her stern: her spec's `trim`, or pale oak darkened some way toward her hull.
const joinery = spec => (spec.trim ? C(spec.trim) : C(spec.hull).map((value, i) => lerp(value, OAK[i], 0.5 * (spec.weather ?? 1))));

/**
 * How far a transom is bowed out aft of the straight line between her quarters.
 * @param {object} spec - The vessel.
 * @param {object} lines - Her lines.
 * @param {number} share - How far across it, -1 port to 1 starboard.
 * @param {number} y - The height, metres.
 * @returns {number} Metres; 0 in an open boat and in a hull seen from afar.
 */
export const transomBow = (spec, lines, share, y) =>
  spec.open || spec.far ? 0 : CAMBER * spec.beam * (1 - share * share) * sstep(0.1, lines.sheer(lines.L) * 0.7, y);

/**
 * Makes the stern builder.
 * @param {object} options
 * @param {Function} options.strakeTone - The colour of a strake by height, as ship-planking.js works it out.
 * @param {Function} options.paintOf - The paint of a strake counted from the rail, or null.
 * @returns {{ stern: (builder: object, spec: object, lines: object) => void }} stern fills a timber builder; a spec with
 *   `far` gets her boards and one dark band for her windows.
 */
export function createShipStern({ strakeTone, paintOf }) {
  // The points of her transom: `at(share, y)` at a share of the way across, -1 port to 1 starboard, at a height.
  function shape(spec, lines) {
    const { L } = lines,
      top = lines.top(L),
      corner = y => lines.frame(L, lines.uAt(L, Math.min(y, top)));
    return {
      corner,
      at(share, y, out = 0) {
        const [x, , z] = corner(y);
        return [share * x, y, z + out + transomBow(spec, lines, share, y)];
      },
      half: y => corner(y)[0],
      arch: spec.open ? 0 : ARCH * corner(top)[0],
      top,
    };
  }

  function stern(builder, spec, lines) {
    const { L } = lines,
      body = shape(spec, lines),
      count = spec.strakes,
      heightAt = lines.strakes(L),
      heights = Array.from({ length: count + 1 }, (_, i) => heightAt(i / count)),
      raised = body.top - lines.sheer(L),
      extra = raised > 0.05 ? Math.max(2, Math.round(raised / CASTLE_BOARD)) : 0,
      across = spec.far || spec.open ? 1 : ACROSS;
    for (let i = 1; i <= extra; i++) heights.push(lines.sheer(L) + (raised * i) / extra);
    const rows = heights.length - 1;
    for (let row = 0; row < rows; row++) {
      const painted = paintOf(spec, rows - 1 - row),
        tone = strakeTone(spec, Math.min(row, count), count, painted),
        mark = spec.far
          ? TIMBER_MARKS.along.x
          : TIMBER_MARKS.strake + TIMBER_MARKS.athwart + 2 * (row % 100) + (painted ? TIMBER_MARKS.painted : 0);
      for (let i = 0; i < across; i++) {
        const [port, starboard] = [(2 * i) / across - 1, (2 * (i + 1)) / across - 1];
        board(
          builder,
          [
            body.at(starboard, heights[row]),
            body.at(starboard, heights[row + 1]),
            body.at(port, heights[row + 1]),
            body.at(port, heights[row]),
          ],
          point => tone(point[1]),
          spec.far ? Array(4).fill(mark) : [mark, mark + 1, mark + 1, mark],
        );
      }
    }
    if (spec.far) return void (spec.windows && farWindows(builder, spec, lines, body));
    fashionPieces(builder, spec, lines, heights.map(body.corner));
    if (!spec.open) taffrail(builder, spec, lines, body);
    if (spec.windows) windows(builder, spec, lines, body);
    else if (!spec.open) belts(builder, spec, lines, body);
    if (spec.windows && spec.gallery) {
      gallery(builder, spec, lines, body);
      for (const side of [1, -1]) badge(builder, spec, lines, side);
    }
  }

  // The timbers her planks end on, up both edges of the transom from the tuck: under it she closes on the sternpost.
  function fashionPieces(builder, spec, lines, corners) {
    const outline = corners.filter(([x]) => x > lines.half(lines.L) * 0.3),
      heft = Math.min(1, spec.beam / 4);
    if (outline.length < 2) return;
    for (const side of [1, -1])
      sweepTimber(
        builder,
        outline.map(([x, y, z]) => [side * (x - 0.05 * heft), y, z + 0.03 * heft]),
        { breadth: 0.12 * heft + 0.05, depth: 0.16 * heft + 0.03, side: [0, 0, 1], colour: dim(C(spec.hull), 0.7) },
      );
  }

  // The arched board over her transom with a heavy rail along it, and her stern's inside from the deck up to that.
  function taffrail(builder, spec, lines, body) {
    const { top, arch } = body,
      deck = lines.deck(lines.L),
      wood = dim(C(spec.hull), 0.85),
      over = share => top + arch * (1 - share * share),
      heft = Math.min(1, spec.beam / 4);
    for (let i = 0; i < ACROSS; i++) {
      const [port, starboard] = [(2 * i) / ACROSS - 1, (2 * (i + 1)) / ACROSS - 1];
      board(
        builder,
        [body.at(starboard, top), body.at(starboard, over(starboard)), body.at(port, over(port)), body.at(port, top)],
        wood,
        Array(4).fill(TIMBER_MARKS.along.x),
      );
      board(
        builder,
        [
          body.at(port, deck - 0.1, -0.07),
          body.at(port, over(port), -0.07),
          body.at(starboard, over(starboard), -0.07),
          body.at(starboard, deck - 0.1, -0.07),
        ],
        dim(wood, 1.1),
        Array(4).fill(TIMBER_MARKS.along.x),
      );
    }
    sweepTimber(
      builder,
      Array.from({ length: ACROSS + 1 }, (_, i) => {
        const share = (2 * i) / ACROSS - 1;
        return body.at(share, over(share) + 0.03, -0.02);
      }),
      { breadth: 0.22 * heft, depth: 0.11 * heft, side: [0, 0, 1], colour: dim(C(spec.hull), 0.7) },
    );
  }

  // A moulding right across her transom at a height, following its bow.
  const moulding = (builder, body, y, { breadth, depth, colour }) =>
    sweepTimber(
      builder,
      Array.from({ length: ACROSS + 1 }, (_, i) => body.at((2 * i) / ACROSS - 1, y, breadth / 2 - 0.02)),
      { breadth, depth, side: [0, 0, 1], colour },
    );

  // A plain stern's timbers: her side's wales carried round across it, wherever it is broad enough to need them, one at her deck, and
  // stanchions from that up to her taffrail. Their edges are worn pale, so that the stern of a black ship is still read in the shade.
  function belts(builder, spec, lines, body) {
    const heft = Math.min(1, spec.beam / 4),
      raise = lines.sheer(lines.L) - lines.sheer(0), // her wales sweep up toward her stern as her sheer does
      deck = lines.deck(lines.L) - 0.1,
      colour = C(spec.hull).map((value, i) => Math.max(value * 1.2, lerp(value, WORN[i], 0.45)));
    for (const y of [...(spec.wales ?? []).slice(-2).map(wale => wale + raise * 0.8), deck])
      if (y < body.top - 0.2 && body.half(y) > spec.beam * 0.45)
        moulding(builder, body, y, { breadth: 0.15 * heft, depth: 0.14 * heft, colour });
    if (body.top - deck < 0.6) return;
    const spans = clamp(Math.round((body.half(deck) * 2) / STANCHION_GAP), 2, 8);
    for (let k = 1; k < spans; k++) {
      const share = (2 * k) / spans - 1;
      sweepTimber(
        builder,
        [deck, (deck + body.top) / 2, body.top + body.arch * (1 - share * share) * 0.9].map(y => body.at(share, y, 0.03)),
        { breadth: 0.1 * heft, depth: 0.08 * heft, colour },
      );
    }
  }

  // One window: small panes set in jambs, a sill and a hood, a mullion and two bars across it. `at(across, up)` gives the point of
  // the face it stands in, metres from the middle of its sill, `out` the way it faces and `side` the way it runs across.
  function lights(builder, at, side, { wide, high, colour }) {
    const half = wide / 2,
      piece = (from, to, breadth, depth, k = 1) =>
        sweepTimber(builder, [at(...from, 0.04), at(...to, 0.04)], { breadth, depth, side, colour: dim(colour, k) });
    for (let k = 0; k < 6; k++) {
      const [left, low] = [(k % 2) * half - half, (Math.floor(k / 2) * high) / 3],
        [x, y, z] = at(left, low, 0),
        sky = Math.pow(pane(Math.round((x + z) * 50), Math.round(y * 50), k), 2);
      board(
        builder,
        [at(left + half, low, 0.02), at(left + half, low + high / 3, 0.02), at(left, low + high / 3, 0.02), at(left, low, 0.02)],
        PANES.dark.map((value, i) => lerp(value, PANES.bright[i], sky)),
      );
    }
    for (const x of [-half - 0.03, half + 0.03]) piece([x, -0.02], [x, high + 0.02], 0.08, 0.1); // the jambs
    piece([0, 0], [0, high], 0.035, 0.05);
    const cross = (y, reach, tall, thick, k) =>
      sweepTimber(builder, [at(-reach, y, 0.05), at(reach, y, 0.05)], {
        breadth: tall,
        depth: thick,
        side: [0, 1, 0],
        colour: dim(colour, k),
      });
    for (const y of [high / 3, (2 * high) / 3]) cross(y, half, 0.03, 0.04, 1);
    cross(-0.04, half + 0.1, 0.09, 0.16, 0.9);
    cross(high + 0.05, half + 0.12, 0.1, 0.2, 0.9);
  }

  // The row of her windows from afar: one band, of their frames and panes together.
  function farWindows(builder, spec, lines, body) {
    const sill = lines.deck(lines.L) - WINDOW.sill,
      colour = dim(joinery(spec), 0.62), // frames, and the panes dark between them
      at = (share, up) => body.at(share, sill + up, 0.03);
    board(builder, [at(0.9, 0), at(0.9, WINDOW.high), at(-0.9, WINDOW.high), at(-0.9, 0)], colour, Array(4).fill(TIMBER_MARKS.along.x));
  }

  // The row of windows across her transom between two mouldings, with a pilaster between each and the next.
  function windows(builder, spec, lines, body) {
    const sill = lines.deck(lines.L) - WINDOW.sill,
      frame = joinery(spec),
      half = body.half(sill),
      reach = Math.floor((half - WINDOW.gap * 0.45) / WINDOW.gap);
    for (let k = -reach; k <= reach; k++)
      lights(builder, (x, up, out) => body.at((k * WINDOW.gap + x) / body.half(sill + up), sill + up, out), [1, 0, 0], {
        wide: WINDOW.wide,
        high: WINDOW.high,
        colour: frame,
      });
    const over = sill + WINDOW.high + 0.2;
    for (const y of [sill - 0.17, over]) moulding(builder, body, y, { breadth: 0.18, depth: 0.12, colour: dim(frame, 0.85) });
    for (let k = -reach - 0.5; k <= reach + 0.5; k++) {
      const x = k * WINDOW.gap;
      if (Math.abs(x) > body.half(body.top) - 0.1) continue;
      // each runs on up the stern to her taffrail
      sweepTimber(
        builder,
        [sill - 0.15, sill + 0.45, over, lerp(over, body.top, 0.5), body.top].map(y => body.at(x / body.half(y), y, 0.04)),
        { breadth: 0.09, depth: 0.09, colour: dim(frame, 0.92) },
      );
    }
    moulding(builder, body, body.top - 0.02, { breadth: 0.14, depth: 0.1, colour: dim(frame, 0.85) });
    if (spec.gallery) carving(builder, body, { reach, low: over + 0.16, high: body.top - 0.2, colour: frame });
  }

  // The carver's work between the pilasters over her windows: in each panel a boss in a ring of leaves, and over it a garland hung
  // from corner to corner.
  function carving(builder, body, { reach, low, high, colour }) {
    const tall = high - low;
    if (tall < 0.5) return;
    for (let k = -reach; k <= reach; k++) {
      const at = (across, up, out) => body.at((k * WINDOW.gap + across) / body.half(low + up), low + up, out),
        middle = tall * 0.42,
        ring = Math.min(0.29, tall * 0.28),
        leaf = i => {
          const turn = (i / LEAVES) * TAU;
          return [Math.sin(turn), Math.cos(turn)];
        };
      sweepRound(builder, [at(0, middle, 0), at(0, middle, 0.07), at(0, middle, 0.1)], (_, i) => ring * [0.5, 0.42, 0.2][i], colour, {
        sides: 8,
      });
      for (let i = 0; i < LEAVES; i++) {
        const [s, c] = leaf(i);
        sweepRound(
          builder,
          [0.55, 0.85, 1.15].map((far, step) => at(s * ring * far, middle + c * ring * far, [0.03, 0.06, 0.02][step])),
          (_, step) => ring * [0.16, 0.3, 0.08][step],
          dim(colour, i % 2 ? 0.8 : 1),
          { sides: 4 },
        );
      }
      sweepRound(
        builder,
        [-1, -0.5, 0, 0.5, 1].map(share => at(share * WINDOW.gap * 0.4, tall * (0.8 + 0.16 * share * share), 0.05)),
        share => 0.03 + 0.035 * Math.sin(Math.PI * share),
        dim(colour, 0.9),
        { sides: 5 },
      );
    }
  }

  // The gallery: a floor on knees out from the counter under the windows, and a rail on turned balusters round it.
  function gallery(builder, spec, lines, body) {
    const floor = lines.deck(lines.L) - WINDOW.sill - GALLERY.under,
      wood = joinery(spec),
      half = body.half(floor) + GALLERY.past,
      // the edge of its floor, bowed as her transom is, at a share across and a share of the way out
      edge = (share, out, y) => {
        const [, , z] = body.at(clamp(share, -1, 1), y);
        return [share * half, y, z + GALLERY.out * out * (1 - 0.25 * Math.pow(Math.abs(share), 6))];
      },
      shares = Array.from({ length: ACROSS + 1 }, (_, i) => (2 * i) / ACROSS - 1);
    for (let i = 0; i < ACROSS; i++) {
      const [port, starboard] = [shares[i], shares[i + 1]],
        plate = y => [edge(port, 0, y), edge(port, 1, y), edge(starboard, 1, y), edge(starboard, 0, y)];
      board(builder, plate(floor), dim(wood, 0.95), Array(4).fill(TIMBER_MARKS.along.x));
      board(builder, plate(floor - 0.09).reverse(), dim(wood, 0.6), Array(4).fill(TIMBER_MARKS.along.x));
    }
    const round = (y, breadth, depth, k) =>
      sweepTimber(builder, [edge(-1, 0, y), ...shares.map(share => edge(share, 1, y)), edge(1, 0, y)], {
        breadth,
        depth,
        side: [0, 1, 0],
        colour: dim(wood, k),
      });
    round(floor - 0.05, 0.16, 0.1, 0.8);
    round(floor + GALLERY.rail, 0.08, 0.13, 1);
    const count = Math.round((half * 2) / 0.21);
    for (let i = 0; i <= count; i++) {
      const [x, , z] = edge((2 * i) / count - 1, 1, floor);
      sweepTimber(
        builder,
        [0, 0.3, 0.6, 1].map(share => [x, floor + share * GALLERY.rail, z]),
        {
          breadth: share => (share > 0.2 && share < 0.5 ? 0.085 : 0.045),
          depth: share => (share > 0.2 && share < 0.5 ? 0.085 : 0.045),
          colour: dim(wood, 0.95),
        },
      );
    }
    // the knees that carry it, each curved down on to the counter
    for (let k = -2; k <= 2; k++) {
      const share = k * 0.42,
        x = share * half,
        foot = floor - 0.85,
        on = y => body.at(clamp(x / body.half(y), -1, 1), y, 0.02);
      sweepTimber(
        builder,
        [on(foot), [x, lerp(foot, floor, 0.55), lerp(on(foot)[2], edge(share, 1, floor)[2], 0.32)], edge(share, 0.88, floor - 0.1)],
        {
          breadth: 0.12,
          depth: part => lerp(0.1, 0.2, part),
          colour: dim(wood, 0.75),
        },
      );
    }
  }

  // The badge on a quarter: a shallow bay with two windows of its own, a hood over it and a drop under it that dies into her side.
  function badge(builder, spec, lines, side) {
    const { L } = lines,
      sill = lines.deck(L) - WINDOW.sill,
      wood = joinery(spec),
      [low, high] = [sill - GALLERY.under, sill + WINDOW.high + 0.2],
      // a point of her side at a share of the badge's length and a height, `out` metres off her
      on = (share, y, out) => {
        const z = L - lerp(BADGE.from, BADGE.to, share),
          [x, , along] = lines.frame(z, lines.uAt(z, y));
        return [side * (x + out * (y > low - 0.01 ? sstep(-0.9, 0.55, share) : 1)), y, along]; // it grows out of her side toward her stern
      },
      face = (a, b, c, d, colour) => board(builder, side > 0 ? [a, b, c, d] : [d, c, b, a], colour, Array(4).fill(TIMBER_MARKS.along.z)),
      out = BADGE.out,
      shares = [0, 0.34, 0.67, 1];
    for (let i = 0; i < shares.length - 1; i++) {
      const [a, b] = [shares[i], shares[i + 1]],
        middle = share => lerp(0.62, share, 0.12);
      face(on(a, low, out), on(a, high, out), on(b, high, out), on(b, low, out), dim(wood, 0.9)); // its wall
      face(on(a, high, out + 0.08), on(a, high + 0.5, -0.02), on(b, high + 0.5, -0.02), on(b, high, out + 0.08), dim(wood, 0.62)); // its hood
      face(
        on(middle(a), low - 1.05, -0.02),
        on(a, low, out + 0.04),
        on(b, low, out + 0.04),
        on(middle(b), low - 1.05, -0.02),
        dim(wood, 0.7),
      ); // its drop
    }
    for (const [share, turn] of [
      [0, 1],
      [1, -1],
    ]) {
      const end = [on(share, low, -0.02), on(share, high, -0.02), on(share, high, out), on(share, low, out)];
      board(builder, side * turn > 0 ? end : end.reverse(), dim(wood, 0.8), Array(4).fill(TIMBER_MARKS.along.y));
      const hood = [on(share, high, -0.02), on(share, high + 0.5, -0.02), on(share, high, out + 0.08), on(share, high, out + 0.08)];
      board(builder, side * turn > 0 ? hood : [hood[2], hood[1], hood[0], hood[0]], dim(wood, 0.6));
    }
    for (const y of [low, high])
      sweepTimber(
        builder,
        shares.map(share => on(share, y, out + 0.03)),
        { breadth: 0.12, depth: 0.12, colour: dim(wood, 0.72) },
      );
    const [first, last] = [on(0, sill, out), on(1, sill, out)],
      long = Math.hypot(last[0] - first[0], last[2] - first[2]);
    for (const middle of [0.28, 0.72])
      lights(builder, (x, up, off) => on(middle - (side * x) / long, sill + up, out + off), [0, 0, 1], {
        wide: WINDOW.wide,
        high: WINDOW.high,
        colour: wood,
      });
  }

  return { stern };
}
