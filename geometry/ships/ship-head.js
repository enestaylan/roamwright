/**
 * What a vessel carries before her stem and at the ends of her keel: the head of a deep-sea ship (the knee that reaches out from her
 * stem, the grating over it, the rails that sweep down to its tip from her bows, the scroll they end in), a galley's beak, and the
 * posts of a longboat or a galley, carried up over her rail and bent inboard. Each is asked for by her spec. Bow to -z, the waterline at
 * y 0, metres.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { C, TRS } from '../builder/primitives.js';
import { transomBow } from './ship-stern.js';
import { TIMBER_MARKS, board, sweepTimber } from './ship-timber.js';

const RAILS = 3, // the head rails of a side
  RAIL_POINTS = 9, // the points each is bent through
  FRAMES = [0.3, 0.52, 0.72], // shares of the way out where a timber ties the rails of a side to the knee
  POST_POINTS = 10, // the points a carried-up post is bent through
  // the ribs of a square stern's ornament: how far each lies across her transom, as a share of its half breadth, and how high it goes
  PLUME = [
    [-0.62, 0.72],
    [-0.32, 0.9],
    [0, 1],
    [0.32, 0.9],
    [0.62, 0.72],
  ];

const quadratic = (a, b, c, t) => a.map((v, i) => lerp(lerp(v, b[i], t), lerp(b[i], c[i], t), t));

// What draws the knee's lower edge up into its hollow, between her stem and its tip.
const hollow = (foot, root, tip) => [0, lerp(foot[1], root[1], 0.8), lerp(root[2], tip[2], 0.22)];

/**
 * Where the head's knee stands: its foot and top on her stem and its tip, in her frame's middle plane.
 * @param {object} spec - The vessel; `spec.head` is `[reach, lift]`, metres the tip lies before her stem and over its root.
 * @param {object} lines - Her lines.
 * @returns {{ foot: number[], root: number[], tip: number[], under: number[] }} Points [x, y, z]; `under` lies on its lower edge, where a bobstay is
 *   made fast.
 */
export function headKnee(spec, lines) {
  const [reach, lift] = spec.head,
    { L } = lines,
    onStem = y => [0, y, lines.frame(-L, lines.uAt(-L, y))[2]],
    sheer = lines.sheer(-L),
    foot = onStem(sheer * 0.16),
    root = onStem(sheer - 0.75),
    tip = [0, root[1] + lift, root[2] - reach];
  return { foot, root, tip, under: quadratic(foot, hollow(foot, root, tip), tip, 0.45) };
}

/**
 * Makes the head builder.
 * @returns {{ head: Function, beak: Function, posts: Function }} Each takes a timber builder, the spec and her lines, and leaves the
 *   builder as it was where the spec asks for none of it.
 */
export function createShipHead() {
  // The knee in one flat piece, cut hollow under and nearly straight above.
  function knee(builder, spec, { foot, root, tip }, thick, colour) {
    const shape = new THREE.Shape(),
      deep = 0.34;
    shape.moveTo(foot[2] + 0.2, foot[1]);
    shape.quadraticCurveTo(...hollow(foot, root, tip).slice(1).reverse(), tip[2], tip[1] - deep);
    shape.lineTo(tip[2], tip[1]);
    shape.quadraticCurveTo(lerp(root[2], tip[2], 0.55), root[1] - 0.05, root[2] + 0.2, root[1] + 0.05);
    shape.closePath();
    // drawn in (z, y) and stood up along her middle line; made at half its length and set out at twice, so that its grain runs along her
    builder.add(
      new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 8 })
        .translate(0, 0, -thick / 2)
        .rotateY(-Math.PI / 2)
        .scale(1, 1, 0.5),
      colour,
      TRS(0, 0, 0, 1, 1, 2),
    );
  }

  // A scroll at the end of the knee: a timber that tapers as it winds in.
  function scroll(builder, tip, size, colour) {
    const turns = Array.from({ length: 15 }, (_, i) => {
      const t = i / 14,
        a = -0.5 + t * 7.4,
        r = size * (1 - 0.78 * t);
      return [0, tip[1] + size * 0.75 - Math.cos(a) * r, tip[2] - size * 0.25 - Math.sin(a) * r];
    });
    sweepTimber(builder, turns, { breadth: t => lerp(0.2, 0.13, t), depth: t => lerp(0.17, 0.05, t), colour });
  }

  // The knee from afar: a plate of the same outline, seen from both sides.
  function farKnee(builder, { foot, root, tip }, colour) {
    const under = quadratic(foot, hollow(foot, root, tip), tip, 0.45),
      low = [0, tip[1] - 0.34, tip[2]];
    for (const face of [
      [foot, under, root, root],
      [under, low, tip, root],
    ])
      for (const corners of [face, [...face].reverse()]) board(builder, corners, colour, Array(4).fill(TIMBER_MARKS.along.z));
  }

  function head(builder, spec, lines) {
    if (!spec.head) return;
    const { L } = lines,
      place = headKnee(spec, lines),
      { root, tip } = place,
      wood = C(spec.trim ?? spec.hull);
    if (spec.far) return farKnee(builder, place, dim(wood, 0.7));
    const thick = 0.12 + 0.03 * spec.beam,
      from = -L * 0.93,
      sheer = lines.sheer(from),
      rails = Array.from({ length: RAILS }, (_, k) => {
        const [x, y, z] = lines.frame(from, lines.uAt(from, sheer - 0.05 - k * 0.5)),
          end = [0.1 + 0.05 * (RAILS - 1 - k), tip[1] + 0.24 - k * 0.17, tip[2] + 0.12 + k * 0.1],
          bend = [x * 0.62, Math.min(y, end[1]) - 0.24 + 0.1 * k, lerp(z, end[2], 0.62)];
        return t => quadratic([x + 0.03, y, z], bend, end, t);
      });
    knee(builder, spec, place, thick, dim(C(spec.hull), 0.7));
    scroll(builder, tip, 0.3, dim(wood, 0.85));
    for (const side of [1, -1]) {
      const over = ([x, y, z]) => [side * x, y, z];
      rails.forEach((rail, k) =>
        sweepTimber(
          builder,
          Array.from({ length: RAIL_POINTS }, (_, i) => over(rail(i / (RAIL_POINTS - 1)))),
          { breadth: t => lerp(0.13, 0.07, t), depth: t => lerp(k ? 0.13 : 0.18, 0.08, t), colour: dim(wood, k ? 0.8 : 0.95) },
        ),
      );
      for (const t of FRAMES) {
        const low = rails[RAILS - 1](t);
        sweepTimber(
          builder,
          [rails[0](t), rails[1](t), low, [thick * 0.4, Math.min(low[1] - 0.15, lerp(root[1], tip[1], t) - 0.1), low[2] + 0.05]].map(over),
          {
            breadth: 0.09,
            depth: 0.09,
            side: [0, 0, 1],
            colour: dim(wood, 0.72),
          },
        );
      }
    }
    grating(builder, rails[1], dim(C(spec.deckTone), 0.7));
  }

  // The grating between the rails of both sides: ledges athwart, and three battens along them.
  function grating(builder, rail, colour) {
    for (let t = 0.1; t < 0.8; t += 0.055) {
      const [x, y, z] = rail(t);
      builder.box(0, y - 0.03, z, x * 2, 0.05, 0.08, colour);
    }
    for (const across of [-0.55, 0, 0.55])
      sweepTimber(
        builder,
        [0.08, 0.3, 0.55, 0.8].map(t => {
          const [x, y, z] = rail(t);
          return [across * x, y + 0.03, z];
        }),
        { breadth: 0.09, depth: 0.04, colour },
      );
  }

  // A galley's beak: a spur run out from her stem over the water, held by a strake from each bow that closes on it.
  function beak(builder, spec, lines) {
    if (!spec.beak) return;
    const bow = -lines.L,
      y = lines.sheer(bow) * 0.42,
      [, , stem] = lines.frame(bow, lines.uAt(bow, y)),
      tip = [0, y + spec.beak * 0.13, stem - spec.beak],
      dark = dim(C(spec.hull), 0.75);
    sweepTimber(builder, [[0, y - 0.05, stem + 0.5], [0, y, stem - spec.beak * 0.45], tip], {
      breadth: t => lerp(0.42, 0.14, t),
      depth: t => lerp(0.5, 0.16, t),
      colour: dark,
    });
    if (spec.far) return;
    for (const side of [1, -1])
      for (const lift of [0, 0.42]) {
        const run = [0.8, 0.87, 0.94].map(share => {
          const [x, h, z] = lines.frame(bow * share, lines.uAt(bow * share, y + lift));
          return [side * (x + 0.04), h, z];
        });
        sweepTimber(builder, [...run, [side * 0.12, y + lift * 0.4 + spec.beak * 0.07, stem - spec.beak * (0.62 - lift * 0.3)]], {
          breadth: 0.12,
          depth: t => lerp(0.2, 0.1, t),
          colour: dim(C(spec.hull), 0.85),
        });
      }
  }

  // The points of a timber that goes on from `from` through `to` and bends inboard as it rises: `rise` metres of it, turning `curl`
  // radians in all, ever faster toward its tip.
  function bentOver(from, to, forward, rise, curl) {
    const path = [from, to],
      piece = rise / (POST_POINTS - 1);
    const [x] = to;
    let [, y, z] = to,
      way = Math.atan2((to[2] - from[2]) * -forward, to[1] - from[1]); // how far it leans outboard of upright, radians
    for (let i = 1; i < POST_POINTS; i++) {
      way -= (curl * 2 * i) / (POST_POINTS * (POST_POINTS - 1));
      y += Math.cos(way) * piece;
      z -= forward * Math.sin(way) * piece;
      path.push([x, y, z]);
    }
    return path;
  }

  // The stem or the sternpost carried on over her rail: it leaves in the way the post leans there and turns inboard as it rises.
  function carried(builder, spec, lines, end, { rise, curl = 1, panel = false }) {
    const forward = end < 0 ? 1 : -1, // the way inboard, along z
      heft = 0.1 + 0.055 * spec.beam,
      path = bentOver([0, ...lines.frame(end, 0.8).slice(1)], [0, ...lines.frame(end, 1).slice(1)], forward, rise, curl);
    const colour = dim(C(spec.hull), 0.85);
    sweepTimber(builder, path, { breadth: t => heft * lerp(1, 0.6, t), depth: t => heft * lerp(2.1, 0.8, t), colour });
    if (!panel) return;
    // a carved board on each side of it, let in between the post and her rail: a raised rim, and scrolls within it
    const along = forward * rise * 0.95,
      rail = share => {
        const [x, h, w] = lines.frame(end + along * share, 1);
        return [Math.max(0.05, x), h + 0.05, w];
      },
      upper = path.slice(1, Math.ceil(POST_POINTS * 0.6) + 1),
      wood = dim(C(spec.trim ?? spec.hull), spec.trim ? 0.8 : 1.25);
    for (const side of [1, -1]) {
      const out = ([x, h, w], more = 0) => [side * (Math.max(x, 0.07) + more), h, w],
        // the board's edge from her rail abaft up to the post, hollow like a spread wing's
        crest = Array.from({ length: 7 }, (_, i) => quadratic(rail(1), rail(0.42), upper[upper.length - 1], i / 6)),
        sill = Array.from({ length: 7 }, (_, i) => (i < 4 ? rail(1 - i / 3) : upper[Math.round(((i - 3) / 3) * (upper.length - 1))]));
      for (let i = 0; i < 6; i++) {
        const outside = [out(sill[i]), out(crest[i]), out(crest[i + 1]), out(sill[i + 1])];
        for (const corners of [outside, [...outside].reverse()]) board(builder, corners, wood, Array(4).fill(TIMBER_MARKS.along.z));
      }
      sweepTimber(
        builder,
        crest.map(point => out(point, 0.02)),
        { breadth: 0.09, depth: 0.1, colour },
      );
      const heart = quadratic(rail(0.35), rail(0.2), upper[Math.floor(upper.length / 2)], 0.5);
      for (const [size, off] of [
        [rise * 0.13, 0],
        [rise * 0.085, rise * 0.24],
      ]) {
        const wound = Array.from({ length: 13 }, (_, i) => {
          const t = i / 12,
            a = t * 7,
            r = size * (1 - 0.75 * t);
          return out([heart[0], heart[1] + Math.cos(a) * r - off * 0.5, heart[2] + forward * (off + Math.sin(a) * r)], 0.04);
        });
        sweepTimber(builder, wound, { breadth: 0.05, depth: 0.05, colour: dim(wood, 1.25) });
      }
    }
  }

  // The stern ornament of a galley with a square stern: ribs that leave her transom side by side and go on over her taffrail, bent in
  // over the helmsman and drawing together as they rise, the middle one the highest, with two bands that bind them.
  function plume(builder, spec, lines, { rise, curl = 1 }) {
    const { L } = lines,
      heft = 0.1 + 0.03 * spec.beam,
      colour = dim(C(spec.trim ?? spec.hull), 0.85),
      low = lines.uAt(L, lerp(lines.deck(L), lines.top(L), 0.72)), // let in at the back of the taffrail, just under its rail
      ribs = PLUME.map(([share, height]) => {
        const at = u => {
            const [x, y, z] = lines.frame(L, u);
            return [share * x, y, z + transomBow(spec, lines, share, y) + heft * 0.35];
          },
          [foot, middle, head] = [low, lerp(low, 1, 0.5), 1].map(at),
          bent = bentOver(middle, head, -1, rise * height, curl).slice(1),
          gathered = bent.map(([x, y, z], i) => [x * lerp(1, 0.3, Math.pow(i / (bent.length - 1), 0.8)), y, z]);
        return [foot, middle, ...gathered];
      });
    for (const rib of ribs)
      sweepTimber(builder, rib, { breadth: t => heft * lerp(1.15, 0.55, t), depth: t => heft * lerp(1, 0.6, t), colour });
    for (const at of [5, 8])
      sweepTimber(
        builder,
        ribs.map(rib => rib[at]),
        { breadth: heft * 0.7, depth: heft * 1.3, side: [0, 1, 0], colour: dim(colour, 0.7) },
      );
  }

  function posts(builder, spec, lines) {
    if (spec.prow) carried(builder, spec, lines, -lines.L, spec.prow);
    if (!spec.sternpost) return;
    if (lines.pointed) carried(builder, spec, lines, lines.L, spec.sternpost);
    else plume(builder, spec, lines, spec.sternpost);
  }

  return { posts, head, beak };
}
