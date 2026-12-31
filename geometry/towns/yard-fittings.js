/**
 * What stands in the yard between houses of flats: a frame of swings, a slide with its ladder, a seesaw, a duck on a spring, a sandpit within boards, posts with lines of washing, a beam to beat carpets
 * on. `buildFitting` (street-fittings.js) makes each by its name. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 * import { YARD_FITTINGS } from 'roamwright/geometry/towns/yard-fittings.js';
 *
 * const faces = new CityFaces();
 * Object.keys(YARD_FITTINGS); // every kind there is
 * buildFitting(faces, { kind: 'swings', seats: 2, x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.3 });
 * buildFitting(faces, { kind: 'slide', colour: 0xc8402c, x: 6, y: 0, z: 1, ax: 0, az: 1, pick: 0.6 });
 * ```
 *
 * @level part
 * @need swings, a slide, washing lines or a sandpit for a yard, a park or a school
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { layRound } from '../builder/city-round.js';
import { GLOSS, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layWriting, textWidth } from './sign-letters.js';

const STEEL = 0x8b8f90,
  LINEN = [0xe8e6e0, 0xdcdfe4, 0x5f7d9c, 0xb9474a, 0xd8c08a, 0x3d4654, 0x9db59a, 0xc98a9a],
  // what they are made of besides the colours each is asked for in
  STUFF = Object.freeze({
    trodden: 0x6f5b42,
    deck: 0x8c6f4d,
    yellow: 0xe0a52a,
    spring: 0x33373a,
    beak: 0xd2562a,
    sand: 0xc9b083,
    boards: 0x86694a,
    post: 0x6a7a72,
    line: 0xa9a9a2,
    concrete: 0xaaa59a,
    paving: 0xc4bfb2,
    iron: 0x7d8183,
    zinc: 0xa9adad,
    slot: 0x2b2d2f,
    bin: 0x8a9094,
    lid: 0x24282a,
    rail: 0x8b8f90,
    plate: 0xf1efe8,
    number: 0x20262b,
    legs: 0x6d7174,
    beam: 0x5a5f58,
    papers: [0xeae6da, 0xd9c14a, 0xc9574a],
  });

const pipe = (faces, from, to, thick, sides = 8) => {
  const way = to.map((n, k) => n - from[k]),
    long = Math.hypot(...way);
  layRound(faces, from, way, [[thick, 0], [thick, long], [0, long]], sides); // prettier-ignore
};
const painted = (faces, colour, wear = 0.45) => faces.use(SURFACE.metal, C(colour), wear, GLOSS);

/** Their makers by name, each told `faces`, its frame set, and the row it was asked for by. */
export const YARD_FITTINGS = Object.freeze({
  /** A beam on two pairs of legs with `seats` swings on chains; `colour` of the frame, `seat` of the seats. */
  swings(faces, { seats = 2, high = 2.25, colour = 0x2f6a9c, seat = 0x2a2c2e, pick }) {
    const half = seats * 0.75 + 0.35,
      random = mulberry32(Math.floor(pick * 9973) + 11);
    painted(faces, colour);
    pipe(faces, [-half, high, 0], [half, high, 0], 0.045);
    for (const u of [-half, half]) for (const out of [-0.85, 0.85]) pipe(faces, [u, high, 0], [u + Math.sign(u) * 0.12, -0.2, out], 0.038);
    for (let i = 0; i < seats; i++) {
      const u = (i - (seats - 1) / 2) * 1.5,
        lean = (random() - 0.5) * 0.24, // the wind and whoever sat there last
        at = (side, down) => [u + side * 0.23, high - down * Math.cos(lean), down * Math.sin(lean)];
      faces.use(SURFACE.metal, C(STEEL), 0.5);
      for (const side of [-1, 1]) faces.bar(at(side, 0.03), at(side, high - 0.5), 0.008);
      const [, v, out] = at(0, high - 0.48);
      faces.use(SURFACE.paint, C(seat), 0.5);
      faces.slab([u - 0.26, u + 0.26], [v - 0.035, v], [out - 0.1, out + 0.1], SIDE.all);
      // trodden hollow under it
      faces.use(SURFACE.soil, C(STUFF.trodden), 0.8);
      faces.slab([u - 0.4, u + 0.4], [0, 0.012], [-0.3, 0.3], SIDE.top);
    }
  },
  /** A ladder up to a small deck under rails and a chute down from it, along the frame. */
  slide(faces, { high = 1.45, colour = 0xc4402c, frame = 0xe0a52a }) {
    const deck = [-0.3, 0.35],
      foot = deck[1] + high * 1.55;
    painted(faces, frame);
    for (const u of deck)
      for (const out of [-0.28, 0.28]) {
        pipe(faces, [u, -0.2, out], [u, high + 0.75, out], 0.026);
        if (u === deck[0]) pipe(faces, [u, 0.02, out], [u - 0.62, -0.02, out], 0.02, 6);
      }
    for (const out of [-0.28, 0.28]) {
      pipe(faces, [deck[0], high + 0.75, out], [deck[1], high + 0.75, out], 0.022);
      pipe(faces, [deck[0] - 0.62, 0, out], [deck[0], high, out], 0.024);
    }
    for (let v = 0.24; v < high; v += 0.24) pipe(faces, [deck[0] - 0.62 * (1 - v / high), v, -0.28], [deck[0] - 0.62 * (1 - v / high), v, 0.28], 0.016, 6); // prettier-ignore
    faces.use(SURFACE.wood, C(STUFF.deck), 0.6);
    faces.slab(deck, [high - 0.05, high], [-0.27, 0.27], SIDE.all);
    // the chute: down steeply and level at its foot, its rims turned up
    const line = [[deck[1], high], [deck[1] + 0.25, high - 0.1], [foot - 0.75, 0.42], [foot - 0.35, 0.27], [foot, 0.24]]; // prettier-ignore
    painted(faces, colour, 0.35);
    for (let i = 0; i + 1 < line.length; i++) {
      const [[u0, v0], [u1, v1]] = [line[i], line[i + 1]],
        strip = (a, b, up) => {
          faces.face([[u0, v0 + up, b], [u1, v1 + up, b], [u0, v0 + up, a], [u1, v1 + up, a]]); // prettier-ignore
          faces.face([[u1, v1 + up - 0.02, b], [u0, v0 + up - 0.02, b], [u1, v1 + up - 0.02, a], [u0, v0 + up - 0.02, a]]); // prettier-ignore
        };
      strip(-0.24, 0.24, 0);
      for (const out of [-0.25, 0.25]) {
        faces.face([[u0, v0 - 0.02, out], [u1, v1 - 0.02, out], [u0, v0 + 0.15, out], [u1, v1 + 0.15, out]]); // prettier-ignore
        faces.face([[u1, v1 - 0.02, out], [u0, v0 - 0.02, out], [u1, v1 + 0.15, out], [u0, v0 + 0.15, out]]); // prettier-ignore
        pipe(faces, [u0, v0 + 0.15, out], [u1, v1 + 0.15, out], 0.018, 6);
      }
    }
    painted(faces, frame);
    for (const out of [-0.2, 0.2]) pipe(faces, [foot - 0.4, -0.2, out], [foot - 0.4, 0.26, out], 0.022);
  },
  /** A plank on a post, one end down. */
  seesaw(faces, { long = 3, colour = 0x3a7a4c }) {
    const lean = 0.19,
      at = (u, up) => [u * Math.cos(lean) - up * Math.sin(lean), 0.52 + u * Math.sin(lean) + up * Math.cos(lean), 0];
    painted(faces, STUFF.yellow);
    for (const out of [-0.18, 0.18]) pipe(faces, [0, 0.52, 0], [0, -0.1, out], 0.035);
    pipe(faces, [0, 0.52, -0.16], [0, 0.52, 0.16], 0.04);
    painted(faces, colour);
    faces.bar(at(-long / 2, 0.03), at(long / 2, 0.03), 0.05);
    for (const s of [-1, 1]) {
      const u = s * (long / 2 - 0.62),
        [a, v] = at(u, 0.08);
      pipe(faces, [a, v, 0], [a, v + 0.32, 0], 0.018, 6);
      pipe(faces, [a, v + 0.3, -0.17], [a, v + 0.3, 0.17], 0.018, 6);
      const [end, low] = at(s * (long / 2 - 0.2), 0.08);
      faces.slab([end - 0.17, end + 0.17], [low, low + 0.04], [-0.12, 0.12], SIDE.all);
    }
  },
  /** A beast to ride on a coiled spring, its body two boards cut round. */
  rider(faces, { colour = 0xe9b52c }) {
    faces.use(SURFACE.metal, C(STUFF.spring), 0.5);
    for (let i = 0; i < 26; i++) {
      const point = k => [Math.cos(k * 1.15) * 0.085, 0.02 + k * 0.0145, Math.sin(k * 1.15) * 0.085];
      faces.bar(point(i), point(i + 1), 0.013);
    }
    painted(faces, colour, 0.3);
    const round = (u, v, r, half) => layRound(faces, [u, v, -half], [0, 0, 1], [[0, 0], [r, 0], [r, half * 2], [0, half * 2]], 14); // prettier-ignore
    round(0, 0.6, 0.22, 0.09);
    round(0.24, 0.84, 0.13, 0.08);
    round(-0.2, 0.66, 0.12, 0.075);
    faces.use(SURFACE.paint, C(STUFF.beak), 0.2);
    round(0.39, 0.82, 0.05, 0.05);
    painted(faces, STUFF.spring);
    pipe(faces, [0.13, 0.8, -0.2], [0.13, 0.8, 0.2], 0.014, 6);
    pipe(faces, [0.05, 0.44, -0.2], [0.05, 0.44, 0.2], 0.014, 6);
  },
  /** Sand within a frame of old boards one can sit on; `wide` each way. */
  sandpit(faces, { wide = 3 }) {
    const half = wide / 2;
    faces.use(SURFACE.soil, C(STUFF.sand), 0.25);
    faces.slab([-half, half], [-0.05, 0.1], [-half, half], SIDE.top);
    faces.use(SURFACE.wood, C(STUFF.boards), 0.7);
    for (const s of [-1, 1]) {
      faces.slab([-half - 0.12, half + 0.12], [-0.1, 0.25], [s * half - 0.1, s * half + 0.1], SIDE.all);
      faces.slab([s * half - 0.1, s * half + 0.1], [-0.1, 0.24], [-half, half], SIDE.all);
    }
  },
  /** Two posts with arms and four lines between them, `long` metres; `washing`, 0 to 1, how much hangs there. */
  clothesLines(faces, { long = 5, washing = 0.6, pick }) {
    const random = mulberry32(Math.floor(pick * 9973) + 29),
      high = 1.85;
    painted(faces, STUFF.post, 0.6);
    for (const u of [-long / 2, long / 2]) {
      pipe(faces, [u, -0.2, 0], [u, high, 0], 0.03);
      pipe(faces, [u, high - 0.04, -0.6], [u, high - 0.04, 0.6], 0.02, 6);
    }
    for (const out of [-0.55, -0.2, 0.2, 0.55]) {
      const sag = u => high - 0.04 - 0.07 * (1 - (2 * u / long) ** 2); // prettier-ignore
      faces.use(SURFACE.metal, C(STUFF.line), 0.3);
      for (let i = 0; i < 6; i++) {
        const [a, b] = [i, i + 1].map(k => -long / 2 + (long * k) / 6);
        faces.bar([a, sag(a), out], [b, sag(b), out], 0.003);
      }
      for (let u = -long / 2 + 0.3; u < long / 2 - 0.7; ) {
        const wide = 0.3 + random() * 0.5,
          deep = 0.4 + random() * 0.55,
          sway = (random() - 0.35) * 0.12;
        if (random() < washing) {
          faces.use(SURFACE.cloth, C(LINEN[Math.floor(random() * LINEN.length)]), 0.15);
          for (const side of [1, -1]) {
            const at = (s, t) => [u + wide * (side > 0 ? s : 1 - s), sag(u) - deep * t, out + side * 0.004 + sway * t];
            faces.face([at(0, 1), at(1, 1), at(0, 0), at(1, 0)]);
          }
        }
        u += wide + 0.06;
      }
    }
  },
  /**
   * What is about the door of a stair of flats, its wall behind it: a step, a slab over it with a lamp under that, the bells to the right and the letter boxes to the left, a box and a bell to
   * each of the `flats`. `wide` metres is the door's own breadth, its floor the height it stands at; `lit`, the colour the bells
   * shine in, where they do; `down`, how far under the floor the step reaches, so that it stands on ground that falls.
   */
  stairDoor(faces, { flats = 8, wide = 1.8, up = 2.4, lit = null, down = 0.4, pick = 0.5 }) {
    const random = mulberry32(Math.floor(pick * 1e6) + 83),
      half = wide / 2 + 0.3;
    faces.use(SURFACE.concrete, C(STUFF.concrete), 0.6);
    faces.slab([-half, half], [-down, -0.03], [-0.05, 1.05], SIDE.all);
    faces.use(SURFACE.concrete, C(STUFF.paving), 0.55);
    faces.slab([-half - 0.1, half + 0.1], [up, up + 0.11], [-0.05, 1.1], SIDE.all);
    faces.use(SURFACE.metal, C(STUFF.iron), 0.5);
    faces.slab([-half - 0.12, half + 0.12], [up + 0.07, up + 0.14], [1.08, 1.12], SIDE.all); // the sheet round its edge
    faces.use(SURFACE.lamp, [0.95, 0.86, 0.68], 0.25);
    faces.drum([0, up - 0.07, 0.45], 0.08, [0.09, 0.12]);
    // the bells, a steel plate with a button to each
    const rows = Math.ceil(flats / 2),
      right = wide / 2 + 0.24;
    faces.use(SURFACE.metal, C(STUFF.zinc), 0.35, GLOSS);
    faces.slab([right - 0.08, right + 0.08], [1.25, 1.42 + rows * 0.045], [0, 0.02], SIDE.all);
    if (lit === null) faces.use(SURFACE.paint, C(STUFF.slot), 0.2);
    else faces.use(SURFACE.lamp, C(lit), 0.2);
    for (let i = 0; i < flats; i++) faces.slab([right - 0.055 + (i % 2) * 0.075, right - 0.02 + (i % 2) * 0.075], [1.28 + Math.floor(i / 2) * 0.045, 1.305 + Math.floor(i / 2) * 0.045], [0.02, 0.026], SIDE.noBack); // prettier-ignore
    // the letter boxes, some with a paper in their slot
    const columns = Math.ceil(flats / 3),
      left = -wide / 2 - 0.22 - columns * 0.3;
    for (let i = 0; i < flats; i++) {
      const [u, v] = [left + (i % columns) * 0.3, 1.02 + Math.floor(i / columns) * 0.24];
      painted(faces, STUFF.bin, 0.35 + 0.4 * random());
      faces.slab([u, u + 0.285], [v, v + 0.225], [0, 0.13], SIDE.all);
      faces.use(SURFACE.paint, C(STUFF.lid), 0.2);
      faces.slab([u + 0.05, u + 0.235], [v + 0.16, v + 0.178], [0.13, 0.133], SIDE.noBack);
      if (random() < 0.3) {
        faces.use(SURFACE.paint, C(STUFF.papers[Math.floor(random() * 3)]), 0.2);
        faces.slab([u + 0.07, u + 0.2], [v + 0.165, v + 0.173], [0.1, 0.19], SIDE.all);
      }
    }
  },
  /**
   * A hump over a road, the road running to and from whoever looks at it: `wide` metres from kerb to kerb, blocks of rubber by turns in two `colours`, rubbed where wheels go over them, and a sign on
   * a post to its right. `slope` is how much the road rises along it, metres to a metre.
   */
  speedHump(faces, { wide = 5.4, long = 0.9, high = 0.065, slope = 0, colours = [0xd9a81e, 0xe4e2da], lines = ['HIZ', 'KASISI'] }) {
    const count = Math.round(wide / 0.5),
      each = wide / count,
      rounds = 6,
      at = (u, k) => {
        const s = (k / rounds) * 2 - 1;
        return [u, high * (1 - s * s) + slope * s * (long / 2) - 0.004, (s * long) / 2];
      },
      looks = k => {
        const tilt = ((k / rounds) * 2 - 1) * ((4 * high) / long) - slope;
        return [0, 1, tilt].map(n => n / Math.hypot(1, tilt));
      };
    for (let i = 0; i < count; i++) {
      const [u0, u1] = [-wide / 2 + i * each + 0.006, -wide / 2 + (i + 1) * each - 0.006],
        isUnderWheels = Math.abs(Math.abs((u0 + u1) / 2) - wide / 4) > 0.45 && Math.abs((u0 + u1) / 2) < wide / 2 - 0.5;
      faces.use(SURFACE.paint, C(colours[i % colours.length]), isUnderWheels ? 0.85 : 0.55);
      for (let k = 0; k < rounds; k++)
        faces.face([at(u0, k + 1), at(u1, k + 1), at(u0, k), at(u1, k)], null, [looks(k + 1), looks(k + 1), looks(k), looks(k)]);
    }
    const post = wide / 2 + 0.75;
    painted(faces, STUFF.rail, 0.45);
    pipe(faces, [post, -0.3, 0], [post, 2.3, 0], 0.03);
    faces.use(SURFACE.paint, C(STUFF.plate), 0.4);
    faces.slab([post - 0.3, post + 0.3], [1.72, 2.26], [0.03, 0.045], SIDE.all);
    faces.use(SURFACE.paint, C(STUFF.number), 0.25);
    lines.forEach((text, i) => {
      const size = Math.min(0.15, 0.5 / textWidth(text));
      layWriting(faces, text, { u: post - (textWidth(text) * size) / 2, v: 2.06 - i * 0.22, high: size, out: 0.048 });
    });
  },
  /** A board with `lines` of lettering, `wide` metres, the letters `size` high at most; `colour` of the board, `ink` of the letters. On posts unless given a `depth` out from the wall, with its foot at y.
   *  On posts it hangs `up` metres over the ground, on posts of the radius `post`, the board `thick` metres. */
  nameBoard(
    faces,
    { lines = [], wide = 1.6, depth, colour = 0xf2f1ec, ink = 0x2a3f66, size: most = 0.115, up = 1.05, post = 0.028, thick = 0.025 },
  ) {
    const row = most * 1.74,
      high = 0.18 + row * Math.max(1, lines.length),
      foot = depth ? 0 : up,
      back = depth ? 0 : post + 0.002,
      out = depth ?? back + thick;
    if (!depth) {
      painted(faces, STUFF.legs, 0.5);
      for (const u of [-wide / 2 + 0.08, wide / 2 - 0.08]) pipe(faces, [u, -0.3, 0], [u, foot + high + 0.05, 0], post);
    }
    faces.use(SURFACE.paint, C(colour), 0.35);
    faces.slab([-wide / 2, wide / 2], [foot, foot + high], [back, out], SIDE.all);
    faces.use(SURFACE.paint, C(ink), 0.25);
    lines.forEach((text, i) => {
      const size = Math.min(most, (wide - 0.24) / textWidth(text));
      layWriting(faces, text, {
        u: (-textWidth(text) * size) / 2,
        v: foot + high - 0.09 - row * (i + 0.5) - size / 2,
        high: size,
        out: out + 0.003,
      });
    });
  },
  /** The beam one hangs a carpet over to beat it, with one left on it where `carpet` gives its colour. */
  carpetBeam(faces, { wide = 1.9, carpet = null }) {
    painted(faces, STUFF.beam, 0.7);
    for (const u of [-wide / 2, wide / 2]) pipe(faces, [u, -0.2, 0], [u, 1.55, 0], 0.03);
    pipe(faces, [-wide / 2, 1.55, 0], [wide / 2, 1.55, 0], 0.032);
    if (carpet === null) return;
    faces.use(SURFACE.cloth, C(carpet), 0.35);
    faces.slab([-0.68, 0.6], [0.55, 1.6], [0.034, 0.05], SIDE.all);
    faces.slab([-0.68, 0.6], [0.95, 1.6], [-0.05, -0.034], SIDE.all);
    faces.slab([-0.68, 0.6], [1.585, 1.605], [-0.05, 0.05], SIDE.all);
  },
});
