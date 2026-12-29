/**
 * A horse's coat (animal-horse-body.js builds the horse): its colours from the body's colour, and the skin's colour at each point.
 *
 * ```js
 * const [bay] = [horseCoats(0x6a4630)],
 *   colours = coatPalette([bay, horseCoats(0x2a2523)], 4, () => new THREE.Color()); // eight, no two of them marked alike
 * ```
 *
 * @level part
 * @need horses of a herd or a troop in the bays, greys and blacks horses go in
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { COATS } from './coat-breeds.js';
import { BODY, POINTS, UNDER } from './coat-shares.js';
import { COAT_FAR, coatTag } from './coat-tags.js';
import { FACE, NOSTRIL } from './horse-landmarks.js';
import { C } from '../builder/primitives.js';

const clamp01 = v => Math.max(0, Math.min(1, v));

// A brown as hair can be: both of its pigments take the green out of the light, and the blue more yet (WARMTH). A grey is left as it is.
function asHair([red, green, blue]) {
  return [red, green, red > green ? Math.min(blue, green * (green / red) ** WARMTH) : blue];
}

/**
 * Figures of a horse's coat: `SLEEK` is the tag of short hair seen from too far to draw its hairs, and `MEALY` the pale colour of a
 * mule's muzzle, belly and the skin round its eyes (linear).
 */
const SLEEK = COAT_FAR,
  BARE = 1, // the bare skin of the muzzle and round the eyes
  HORN = 1.15, // the hoof's horn
  COAT_GAIN = 1.6, // a coat's colour is given as it looks; in the sun's exposure a dark bay needs this much to keep its form
  MUTED = 0.22, // hair is never as strong a colour as the paint it is chosen by
  WARMTH = 0.7, // how much more of the blue than of the green the pigments of hair take: a brown coat is tan or red, never pink or wine
  DUSTY = 0.24, // how unevenly its coat has faded and gathered dust
  MEALY = [0.5, 0.42, 0.33], // the pale points of a mule's coat: its muzzle, round its eyes, its belly
  FAR_MARKS = 1.6, // how much broader a star or a snip is on a skin seen from afar, whose points lie too far apart to keep a small one
  VELVET = [0.115, 0.098, 0.092], // a dark muzzle where its short hair catches the light
  PINK = [0.44, 0.27, 0.24],
  HOOF = [0.075, 0.062, 0.05],
  PALE_HOOF = [0.3, 0.25, 0.18],
  SINEW = [0.2, 0.15, 0.105], // dried tendon and bone, where a withered horse's hide has split
  EMPTY = [0.006, 0.005, 0.005];

/**
 * The colours of a coat from its body colour (a hex, or linear [r, g, b]): black points on a bay or a dun, a chestnut's mane of its
 * own red, a grey's dapples, and no brown pinker than hair can be; here and there a white sock or a blaze (marked; a number picks which, where the colour does not).
 *
 * @returns {object} The coat: its colours, linear, and which marks it has.
 */
function coatOf(colour, marked) {
  const given = Array.isArray(colour) ? colour : C(colour),
    light = given[0] * 0.3 + given[1] * 0.59 + given[2] * 0.11,
    body = asHair(given.map(v => (v + (light - v) * MUTED) * COAT_GAIN)),
    max = Math.max(...body),
    min = Math.min(...body),
    grey = max - min < 0.08 * (max + 0.05) + 0.012,
    black = max < 0.03,
    seed = typeof marked === 'number' ? marked : Array.isArray(colour) ? Math.round(colour[0] * 977 + colour[1] * 613) % 89 : colour % 89,
    luck = n => {
      const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
      return v - Math.floor(v);
    },
    chestnut = !grey && !black && luck(7) < 0.4, // of the browns, some are red all over, the rest bay or dun with black points
    points = grey || chestnut || black ? body.map(v => v * (grey ? 0.55 : 0.8)) : [0.03, 0.026, 0.024],
    socks = [0, 1, 2, 3].map(i => (marked !== false && luck(i) < 0.22 ? 0.16 + 0.1 * luck(i + 9) : 0)), // how high each leg is white
    blaze = marked !== false && luck(5) < 0.4 ? 0.3 + 0.7 * luck(6) : 0,
    // a horse with no blaze may have a star between the eyes, a white snip on the nose, or both
    star = marked !== false && !blaze && luck(11) < 0.45 ? 0.6 + 0.4 * luck(12) : 0,
    snip = marked !== false && !blaze && luck(13) < 0.3 ? 0.6 + 0.4 * luck(14) : 0;
  return {
    body,
    points,
    grey,
    socks,
    blaze,
    star,
    snip,
    hair: grey ? points : chestnut ? body.map(v => v * 0.68) : points,
    white: [0.62, 0.6, 0.56],
    skin: [0.045, 0.036, 0.033],
    seed,
  };
}
/**
 * The coat of a horse whose skin many wear, each in its own colours: its parts as shares (geometry/animals/coat-shares.js), with no marks of
 * its own.
 *
 * @returns {object} The coat.
 */
function sharedCoat() {
  return { ...coatOf([0.5, 0.5, 0.5], false), body: BODY, points: POINTS, hair: POINTS, grey: false, shared: true };
}
/**
 * The coats of a herd of horses of one colour (sRGB hex, or linear [r, g, b]), as `wearCoat` (geometry/animals/coat-breeds.js) takes them.
 *
 * @returns {{ rows: object[], body: number[] }} The coats.
 */
const horseCoats = colour => ({ rows: COATS.horse, body: coatOf(colour, false).body });

/**
 * What part of a horse each point is of, -1 the muzzle to 1 the hooves, and how soon it turns white on one with white on it: the star
 * and the blaze between its eyes first, then its heels.
 *
 * @param {{ along: Function, eye: number[] }} head `headPlace`'s.
 * @returns {{ partOf: Function, reachOf: Function }} Both are asked with a point of the body, in withers heights.
 */
function horsePlaces(head) {
  const place = [0, 0, 0],
    onFace = (x, y, z) => {
      if (z <= head.poll[1] - 0.03 || y <= head.lip) return 0;
      head.along(x, y, z, place);
      return sstep(-0.02, 0.05, place[2]);
    },
    partOf = (x, y, z) => {
      const face = onFace(x, y, z);
      if (face) return -face * Math.max(0, Math.min(1, place[2] / 0.42));
      return z < -0.44 && y > 0.12 ? 0 : Math.max(0, Math.min(1, 1 - y / 0.5));
    };
  return {
    partOf,
    reachOf(x, y, z, ny) {
      const face = onFace(x, y, z),
        [across, up, along] = place;
      if (face) {
        const front = sstep(0, 0.02, up + 0.005),
          strip = front * sstep(0.034, 0.012, Math.abs(across) + 0.005 * Math.sin(along * 60)),
          star = front * sstep(0.04, 0.012, Math.hypot(across, (along - 0.105) * 0.7));
        return Math.max(0.34, 0.8 * strip, 0.98 * star);
      }
      const part = partOf(x, y, z);
      return part > 0.05 ? 0.4 + 0.56 * part : 0.36 + 0.26 * sstep(-0.1, -0.8, ny) - 0.06 * sstep(0.5, 1, ny);
    },
  };
}

/**
 * The side of the neck a horse's mane falls to, 1 or -1, from its coat's own seed.
 *
 * @returns {1 | -1} The side.
 */
const maneSide = seed => (seed % 2 ? 1 : -1);

/**
 * The colour of a horse's skin at each point of its body, in withers heights.
 * @param {object} coat Its colours (`coatOf`), with the noise its dapples are drawn with (`fbm`) and whether it is `mealy`.
 * @param {{ along: Function, eye: number[] }} head Where a point is on the head (`headPlace` of horse-landmarks.js).
 * @param {boolean} [near] Drawn near enough for its hairs to be seen: the tag then says which way they lie.
 * @returns {(col: number[], x: number, y: number, z: number, nx: number, ny: number, nz: number, open: number) => void} Writes the
 *   colour and the tag into `col`; `open` is how open to the light the point is.
 */
function coatAt(coat, head, near = false) {
  const { body, points, white } = coat,
    place = [0, 0, 0],
    falls = near || coat.upright ? 0 : maneSide(coat.seed),
    mix = (col, to, share) => {
      for (let i = 0; i < 3; i++) col[i] += (to[i] - col[i]) * share;
    };
  return (col, x, y, z, nx, ny, nz, open) => {
    head.along(x, y, z, place);
    const [across, up, along] = place,
      face = z > head.poll[1] - 0.03 && y > head.lip ? sstep(-0.02, 0.05, along) : 0,
      hind = z < -0.15,
      leg = y < 0.56 && face === 0 ? 1 : 0,
      sock = leg && coat.socks[(hind ? 2 : 0) + (x > 0 ? 1 : 0)],
      // the black of a bay's legs, from the hoof to over the knee and the hock, higher in front than behind, its edge broken
      ragged = coat.fbm(x * 60 + 9, y * 22 + z * 40, 2, 3) - 0.5,
      black = leg * sstep(hind ? 0.47 : 0.45, hind ? 0.34 : 0.3, y + ragged * 0.05),
      // a coat is brightest over the ribs and the quarters, and darkens along the back, down the flank to the belly, and down the legs
      above = sstep(0.55, 1, ny) * sstep(0.75, 0.9, y),
      below = Math.max(sstep(-0.25, -0.9, ny) * sstep(0.45, 0.6, y), leg * sstep(0.3, 0.56, y) * sstep(0.35, -0.6, nx * Math.sign(x))),
      flank = (1 - face) * Math.max(sstep(0.76, 0.56, y) * sstep(0.45, 0.6, y), leg * sstep(0.6, 0.4, y)),
      patch = coat.fbm(z * 5 + x * 3 + 40, y * 6, 3, coat.seed + 5) - 0.5,
      dapples = coat.fbm(z * 17 + x * 6, y * 17, 2, coat.seed) - 0.5,
      // a grey is dappled over the quarters and the barrel; a coat in health shows the same rounds, faintly;
      // soften high-frequency vertex dapples on lighter skins so they do not alias across coarse triangles
      bloom = sstep(0.5, 0.75, y) * (1 - face) * (coat.grey ? 1.5 : 0.24) * (near ? 1 : 0.45) * dapples,
      tone = (1.06 - 0.24 * above - 0.26 * flank + (coat.mealy ? 0.2 : -0.16) * below + DUSTY * 1.4 * patch + bloom) * lerp(0.45, 1, open);
    for (let i = 0; i < 3; i++) col[i] = body[i] * tone * (coat.shared ? 1 : 1 + Math.max(below, flank) * [0.08, 0.0, -0.06][i]);
    if (coat.shared) mix(col, UNDER, below);
    else if (coat.mealy) mix(col, MEALY, 0.75 * below);
    mix(col, points, black * (coat.grey ? 0.5 : 0.96));
    col[3] = SLEEK;
    mix(col, coat.hair, 0.9 * head.rooted(x, y, z, falls));
    if (sock) mix(col, white, sstep(sock + 0.015, sock - 0.015, y + ragged * 0.03));
    if (leg && y < 0.066) {
      // the horn, ringed as it grew, under the hair of the coronet
      const horn = sstep(0.06, 0.052, y),
        ring = 0.88 + 0.12 * Math.sin(y * 1500) + 0.5 * ragged;
      mix(
        col,
        (sock ? PALE_HOOF : HOOF).map(v => v * ring),
        horn,
      );
      col[3] = lerp(SLEEK, HORN, horn);
    }
    if (face) headAt(coat, col, head, across, up, along, mix, near ? 1 : FAR_MARKS);
    if (coat.withered) wither(coat, col, x, y, z, face, head, across, up, along, open, mix);
    if (near && col[3] === SLEEK) col[3] = coatTag(layAt(head, y, z, ny, face, along));
  };
}

// A withered horse's hide: split along the pull of the tendons on the legs and the neck and in rags over the barrel, sinew and bone
// showing through, dark in the hollows, and nothing in the sockets of the eyes.
function wither(coat, col, x, y, z, face, head, across, up, along, open, mix) {
  const legs = sstep(0.6, 0.45, y),
    strands = coat.fbm((x + z) * 95 + 3, y * 9, 2, 7),
    rags = coat.fbm(z * 11 + x * 4, y * 26 + z * 5, 3, 13),
    split = Math.max(
      legs * sstep(0.5, 0.62, strands),
      (1 - legs) * sstep(0.6, 0.68, rags),
      face * sstep(0.55, 0.66, rags) * sstep(0.06, 0.2, along),
    ),
    share = split * coat.withered * (y < 0.06 ? 0 : 1),
    socket = face * sstep(0.034, 0.022, Math.hypot((Math.abs(across) - head.eye[0]) * 0.5, up - head.eye[1], along - head.eye[2]));
  mix(
    col,
    SINEW.map(v => v * (0.55 + 0.9 * coat.fbm(x * 130 + z * 130, y * 30, 2, 5))),
    0.85 * share,
  );
  mix(col, EMPTY, Math.max(socket, 0.75 * sstep(0.85, 0.5, open)));
  if (share > 0.3 || socket > 0.3) col[3] = BARE;
}

// Which way the hair lies, as `coatTag` takes it: down the face to the muzzle, down and back along the neck, back along the top of the
// barrel and ever more down its side, and straight down the legs.
function layAt(head, y, z, ny, face, along) {
  const [py, pz] = head.poll,
    neck = sstep(0.36, 0.52, z) * sstep(0.8, 0.95, y),
    legs = sstep(0.62, 0.46, y),
    girdles = Math.max(sstep(0.2, 0.34, z), sstep(-0.24, -0.4, z)), // over the shoulder and the quarters it turns down towards the leg
    barrel = lerp(0.12, 0.75, sstep(0.9, 0.55, y)) * (1 - 0.7 * sstep(0.5, 0.95, ny)),
    body = lerp(barrel, 1.15, girdles * sstep(0.95, 0.7, y)),
    down = lerp(lerp(body, 0.95, neck), 1.5, legs);
  return face && y > py - 0.5 && z > pz - 0.05 ? lerp(down, Math.PI - FACE - 0.05, sstep(-0.01, 0.06, along)) : down;
}

// The head's own colours: a dark muzzle, or on a mule a pale one, dark skin round the eye, the white of a blaze, a star or a snip.
function headAt(coat, col, head, across, up, along, mix, spread) {
  const eye = Math.hypot((Math.abs(across) - head.eye[0]) * 0.7, up - head.eye[1], along - head.eye[2]),
    mottled = coat.fbm(across * 45 + 7, along * 45 + up * 30, 2, 21) - 0.5,
    muzzle = sstep(0.265, 0.42, along + Math.max(0, -up) * 0.35 + 0.09 * mottled),
    rim = sstep(0.027, 0.014, eye),
    width = 0.016 + 0.018 * coat.blaze,
    edge = Math.abs(across + 0.004 * Math.sin(along * 23 + coat.seed)) + 0.009 * mottled,
    front = sstep(0, 0.02, up + 0.005),
    marks = Math.max(
      coat.blaze ? front * sstep(width, width - 0.008, edge) * sstep(0.03, 0.06, along) * sstep(0.39, 0.33 * coat.blaze, along) : 0,
      coat.star * front * sstep(0.026 * spread, 0.01 * spread, Math.hypot(edge, (along - 0.105) * 0.7) + 0.01 * mottled),
      coat.snip * front * sstep(0.021 * spread, 0.004 * spread, Math.hypot(edge, (along - 0.37) * 0.55) + 0.012 * mottled),
    );
  if (coat.mealy)
    mix(
      col,
      coat.shared ? UNDER : MEALY,
      0.85 * Math.max(sstep(0.25, 0.32, along) * (1 - 0.6 * sstep(0.38, 0.41, along)), 0.42 * sstep(0.055, 0.022, eye) * (1 - rim)),
    );
  else {
    // dark skin under the finest of hair, greyer where that lies thicker; on a pale horse's lips the skin itself shows pink
    const velvet = clamp01(0.45 + 1.6 * mottled) * (1 - 0.6 * sstep(0.4, 0.43, along));
    mix(col, coat.skin, 0.92 * muzzle * (1 - marks));
    mix(col, VELVET, 0.5 * velvet * muzzle * (1 - marks));
    mix(col, PINK, muzzle * sstep(0.45, 0.8, Math.min(...coat.body)) * clamp01(0.5 + 2.2 * mottled));
  }
  mix(
    col,
    coat.skin.map(v => v * 0.6),
    0.6 * rim,
  );
  mix(col, coat.white, marks);
  // the hollow under the nostril's own rim (animal-horse-muzzle.js)
  mix(
    col,
    EMPTY,
    sstep(0.0205, 0.0155, Math.hypot(Math.abs(across) - NOSTRIL[0] - 0.002, up - NOSTRIL[1] + 0.003, along - NOSTRIL[2] - 0.0025)),
  );
  if (Math.max(muzzle, rim) > 0.35) col[3] = lerp(SLEEK, BARE, rim); // the muzzle is velvet: hair too short to be seen
}

export { MEALY, SLEEK, coatAt, coatOf, horseCoats, horsePlaces, maneSide, sharedCoat };
