/**
 * The coat of a clawed beast (geometry/animals/beast-kin.js): the colour of its skin at each point, which way the hair lies there and how long it grows. The
 * marks of a kind (a cat's bars, a tiger's stripes, a bear's pale muzzle, a rat's bare tail) are `marks`, laid between the ground colours and the face.
 *
 * @level part
 * @module
 */
import { hashNumber } from '../../math/numbers/random.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mixInto } from '../../math/numbers/vectors.js';
import { beastHeadPlace } from './beast-skull.js';
import { clawedHair } from './coat-lengths.js';
import { pawedWhite } from './coat-shares.js';
import { COAT_FAR, LONG_COAT_FAR, coatTag } from './coat-tags.js';

/** Linear colours of a beast's bare parts: `HIDE` the skin where no hair grows; the others the lips, the mouth and the tongue. */
const LIP = [0.016, 0.013, 0.013],
  MOUTH = [0.2, 0.055, 0.05],
  TONGUE = [0.42, 0.13, 0.12],
  HIDE = [0.27, 0.19, 0.17],
  WET = 1.35,
  FAR_NOSE = 0.6, // a nose seen from afar is drawn larger, or it falls between the points of the skin
  BARE = 1,
  BODY_METRES = 1.42; // the withers of a clawed beast as it is built (canine-body.js), before its figure's own size

// The way the hair lies in the body's upright plane, 0 straight back, a half pi straight down.
function layAngle(landmarks, y, z, ny, nz, face, tail) {
  if (tail) return 0.75;
  const front = lerp(0.12, 1.45, sstep(0.4, 0.85, nz)); // up and down what faces ahead, back along the rest of the head
  if (face > 0.99) return front;
  const legs = sstep(landmarks.elbow[0] + 0.12, landmarks.elbow[0] - 0.02, y),
    neck = sstep(landmarks.fore + 0.02, landmarks.fore + 0.16, z),
    side = 1 - sstep(0.35, 0.95, ny),
    barrel = lerp(0.12, 0.7, side * sstep(0.95, 0.6, y)),
    girdle =
      Math.max(sstep(landmarks.fore - 0.14, landmarks.fore, z), sstep(landmarks.hind + 0.22, landmarks.hind + 0.05, z)) *
      side *
      sstep(0.95, 0.75, y);
  return lerp(lerp(lerp(lerp(barrel, 1.05, girdle), 0.95 * side + 0.15, neck), 1.45, legs), front, face);
}

/**
 * @typedef {object} CoatPlace What a kind's `marks` read of the point being coloured; one record, written anew at each.
 * @property {number} x @property {number} y @property {number} z In withers heights, and
 * @property {number} nx @property {number} ny @property {number} nz the way the skin faces.
 * @property {number} across @property {number} up @property {number} along On the head, in its own lengths.
 * @property {number} face 0 to 1.
 * @property {number} tail How far along the tail, 0 on the body.
 * @property {number} leg How far down a leg, 0 to 1.
 * @property {number} open How open to the sky.
 * @property {number} detail 2 near, 1 a crowd's, 0 far off: a skin of few points cannot carry a fine mark.
 * @property {(a: number, b: number, octaves: number, seed: number) => number} fbm
 * @property {number} part Which side of the marks' edges is asked for: -1 the coat beside them, 1 the coat within them, 0 as they lie; and a kind whose
 * @property {number} within marks are `parted` writes how far within one the point is, -1 to 1, 0 on its edge.
 */

/**
 * @param {object} o
 * @param {object} o.coat `canineCoat`'s colours.
 * @param {object} o.A The landmarks. @param {object} o.p The build.
 * @param {import('./beast-skull.js').BeastHead} o.T
 * @param {number[][]} o.tail The line of its tail (`tailCurve`).
 * @param {number} o.detail 2 near enough for its hairs to be seen, 1 a crowd's, 0 far off.
 * @param {(col: number[], at: CoatPlace, coat: object, p: object) => void} o.marks
 * @param {{ nose: number[] | null, lipLine?: number, lipRim?: number, bareTail?: boolean, bareFeet?: number, rim?: number, mouth?: number, combed?: boolean, noseTo?: number }} o.skin The bare parts: the nose's colour (null: the skin's own about it), how much
 *   of the lips' edge is dark and how low on the upper one that is (0 its middle, 1 its rim), whether the tail is bare, up to what height the feet are, how wide the red of the mouth is, whether the hair of the
 *   head is `combed` back along it from the nose, as on a long steep one, and `noseTo` how far out from the nose its dark runs, 1 its edge.
 * @param {(at: number[], n: number[], where: { face: number, tail: number }, out: object) => void} o.grow
 * @param {boolean} [o.parted] Whether the marks have edges the material is to part hair by hair (`withSkin`'s `patch`), near enough to see them.
 */
function beastHide({ coat, A: landmarks, p: build, T: headTable, tail, detail, marks, skin, grow: growth, parted = false }) {
  const { body, dark, pale, fbm, long } = coat,
    onHead = beastHeadPlace(landmarks, headTable),
    place = [0, 0, 0],
    near = detail > 1,
    lengthAt = clawedHair(build, landmarks),
    onIt = { face: 0, along: 0, up: 0 }, // where on the head a point is, for its hair's length
    flat = long ? LONG_COAT_FAR : COAT_FAR,
    at = {
      x: 0,
      y: 0,
      z: 0,
      nx: 0,
      ny: 0,
      nz: 0,
      across: 0,
      up: 0,
      along: 0,
      face: 0,
      tail: 0,
      leg: 0,
      open: 1,
      detail,
      fbm,
      part: 0,
      within: -1,
    },
    from = landmarks.poll[1] - 0.12 * headTable.long,
    under = landmarks.poll[0] - Math.max(0.75, Math.sin(headTable.slope) + 0.35) * headTable.long, // a steep head hangs lower
    corner = headTable.lip.at(-1),
    [eyeAcross, eyeUp, eyeAlong] = headTable.eye.at,
    noseTable = headTable.nose,
    slopeCos = Math.cos(headTable.slope),
    slopeSin = Math.sin(headTable.slope),
    [, hingeUp, hingeAlong] = headTable.hinge,
    // a black beast's nose is black
    lit = sstep(0.01, 0.045, (body[0] + body[1] + body[2]) / 3),
    leather = skin.nose?.map((v, i) => (noseTable.leather ? lerp(LIP[i], v, lit) : v * lerp(0.08, 1, lit))),
    lipAlong = headTable.lip.map(l => l[2]),
    painted = [0, 0, 0, 0]; // the colour and the tag last asked for
  // how far along the tail a point is, 0 on the body
  const tailAt = (y, z) => {
    if (z > landmarks.dock[1] + 0.02) return 0;
    let best = 1e9,
      u = 0;
    for (let i = 1; i < tail.length; i++) {
      const [y0, z0, r] = tail[i - 1],
        [y1, z1] = tail[i],
        t = clamp(((y - y0) * (y1 - y0) + (z - z0) * (z1 - z0)) / ((y1 - y0) ** 2 + (z1 - z0) ** 2), 0, 1),
        d = Math.hypot(y - y0 - (y1 - y0) * t, z - z0 - (z1 - z0) * t) - r;
      if (d < best) {
        best = d;
        u = (i - 1 + t) / (tail.length - 1);
      }
    }
    return best < 0.03 ? Math.max(0.01, u) : 0;
  };
  const faceAt = (y, z) => (z > from && y > under ? sstep(0.02, 0.2, place[2]) : 0);
  // one of the upper lip's numbers at a place along the muzzle
  const lipAt = (along, n) => {
    let i = 0;
    while (i < headTable.lip.length - 2 && along < lipAlong[i + 1]) i++;
    return lerp(headTable.lip[i][n], headTable.lip[i + 1][n], clamp((along - lipAlong[i]) / (lipAlong[i + 1] - lipAlong[i]), 0, 1));
  };
  // its lower edge there, and how far out from the middle it is
  const lipUnder = along => lipAt(along, 1) - (skin.lipRim ? skin.lipRim * lipAt(along, 3) : 0),
    lipAcross = along => lipAt(along, 0);

  function find(x, y, z) {
    onHead(x, y, z, place);
    at.x = x;
    at.y = y;
    at.z = z;
    at.across = place[0];
    at.up = place[1];
    at.along = place[2];
    at.face = faceAt(y, z);
    at.tail = at.face ? 0 : tailAt(y, z);
  }

  function paint(col, x, y, z, nx, ny, nz, open) {
    find(x, y, z);
    at.within = -1;
    at.nx = nx;
    at.ny = ny;
    at.nz = nz;
    at.open = open;
    const { face, tail: brush } = at,
      haunch = sstep(landmarks.hind + 0.42, landmarks.hind + 0.34, z),
      high = lerp(landmarks.floor + 0.02, landmarks.stifle[0] - 0.04, haunch),
      ragged = fbm(z * 9 + x * 4 + 31, y * 9, 3, coat.seed) - 0.5,
      streak = fbm(z * 26 + 7, y * 26 + x * 20, 2, coat.seed + 3) - 0.5,
      off = (1 - face) * (brush ? 0 : 1);
    at.leg = face || brush ? 0 : sstep(high, high - 0.08, y);
    const top = sstep(0.6, 0.92, y + 0.1 * ragged + 0.06 * ny),
      belly = off * build.pale * sstep(lerp(-0.15, -0.5, haunch), lerp(-0.8, -0.95, haunch), ny + 0.3 * ragged) * sstep(0.85, 0.6, y),
      bib = off * build.pale * sstep(landmarks.fore + 0.08, landmarks.fore + 0.17, z) * sstep(0.35, -0.45, ny) * 0.8,
      inside = at.leg * build.pale * sstep(0.2, -0.6, nx * Math.sign(x)) * lerp(1, sstep(0.36, 0.18, y), 0.6 * haunch);
    for (let i = 0; i < 3; i++) col[i] = body[i];
    mixInto(col, dark, off * (1 - at.leg) * build.saddle * clamp(top + 0.35 * streak * top, 0, 1));
    mixInto(col, pale, Math.max(belly, bib, 0.8 * inside));
    marks(col, at, coat, build);
    if (build.socks) mixInto(col, dark, build.socks * at.leg * sstep(0.4, 0.12, y + 0.1 * ragged));
    const tone = (1 + 0.32 * ragged + 0.4 * streak * (1 - at.leg)) * lerp(0.38, 1.05, open);
    for (let i = 0; i < 3; i++)
      col[i] *= lerp(tone, lerp(0.42, 1.04, open) * (1 + 0.05 * (hashNumber(x * 411 + y * 977 + z * 613) - 0.5)), face);
    if (near) {
      onIt.face = face;
      onIt.along = 0.35 * place[2]; // its own head's lengths as a canine's
      onIt.up = 0.35 * place[1];
      col[3] = coatTag(layAngle(landmarks, y, z, ny, nz, face, brush), BODY_METRES * lengthAt([x, y, z], ny, onIt));
    } else col[3] = flat;
    if ((brush && skin.bareTail) || (skin.bareFeet && at.leg && y < skin.bareFeet)) {
      const bare = brush ? sstep(0.01, 0.12, brush) : sstep(skin.bareFeet, 0.6 * skin.bareFeet, y);
      mixInto(
        col,
        (brush ? skin.tail : skin.feet).map(v => v * lerp(0.4, 1.05, open)),
        bare,
      );
      if (bare > 0.5) col[3] = BARE;
    }
    if (face) bareFace(col, open);
  }

  // The rims of the eyes, the lips, the mouth and the nose.
  function bareFace(col, open) {
    const { across, up, along, ny, nz } = at,
      x = Math.abs(across),
      r = headTable.eye.r,
      eye = Math.hypot(x - eyeAcross, (up - eyeUp) * 1.15, (along - eyeAlong) * 0.9) / r,
      rim = sstep(1.2, 1.0, eye) * (skin.rim ?? 1);
    mixInto(col, LIP, 0.92 * rim);
    if (rim > 0.5) col[3] = BARE;
    const du = up - hingeUp,
      da = along - hingeAlong,
      half = Math.atan2(-du, da), // how far round the hinge from the line of the face
      lower = headTable.jaw && da > 0.05 && half > headTable.gape / 2 + 0.13 ? 1 : 0,
      c = Math.cos(headTable.gape),
      s = Math.sin(headTable.gape),
      shutUp = lower ? hingeUp + du * c + da * s : up,
      shutAlong = lower ? hingeAlong + da * c - du * s : along,
      nUp = ny * slopeCos + nz * slopeSin,
      edge = lipUnder(shutAlong);
    if (shutAlong > corner[2] - 0.04) {
      const turned = lower ? sstep(0.1, 0.55, nUp) : skin.lipRim ? sstep(-0.4, -0.85, nUp) : sstep(0.05, -0.55, nUp),
        rimmed = lower ? sstep(edge - 0.06, edge - 0.02, shutUp) : sstep(edge + 0.03, edge - 0.012, up),
        wide = skin.lipRim
          ? lipAcross(shutAlong) + 0.02
          : lerp(corner[0] * (skin.mouth ?? 1.15), headTable.lip[0][0] + 0.04, sstep(corner[2], 0.96, shutAlong)),
        within = sstep(1.3 * wide, 1.05 * wide, x),
        inMouth = headTable.jaw ? turned * rimmed * within : 0,
        line = (skin.lipLine ?? 0.8) * sstep(0.028, 0.01, Math.abs(shutUp - edge + (lower ? 0.03 : -0.004))) * within;
      mixInto(col, LIP, Math.max(line * 0.85, 0.95 * inMouth));
      if (inMouth > 0) {
        // the few points of a skin seen from afar would carry the red out over the lips
        const flesh = detail ? (skin.lipRim ? inMouth ** 4 : inMouth) * sstep(0.95, 0.55, open) : 0;
        mixInto(col, lower && x < 0.4 * wide ? TONGUE.map(v => v * lerp(0.35, 1, open)) : MOUTH.map(v => v * lerp(0.15, 1, open)), flesh);
        if (inMouth > 0.4) col[3] = WET;
      }
    }
    if (!leather) return;
    if (noseTable.leather) {
      // the groove from the nose down to where the lip parts
      const groove =
        sstep(0.011, 0.002, x) * sstep(noseTable.leather[1] + 0.02, noseTable.leather[1], up) * sstep(0.9, 0.93, along) * (lower ? 0 : 1);
      mixInto(col, LIP, 0.75 * groove);
    }
    // how far a point is from the middle of a nose without an outline, 1 on its edge
    const away = noseTable.leather
        ? 0
        : (detail ? 1 : FAR_NOSE) *
          Math.hypot(
            across / (noseTable.wing[0] + noseTable.wingR[0]),
            (up - noseTable.at[1] + 0.12 * noseTable.r[1]) / (1.02 * noseTable.r[1]),
            Math.min(0, along - noseTable.at[2] - 0.2 * noseTable.r[2]) / noseTable.r[2],
          ),
      nose = noseTable.leather ? leatherAt(noseTable, x, up, along) : sstep(skin.noseTo ?? 1.24, 1.06, away);
    if (nose > 0) {
      mixInto(
        col,
        leather.map(v => v * lerp(0.25, 1.15, open)),
        nose,
      );
      if (noseTable.leather ? nose > 0.4 : away < 1.17) col[3] = WET;
      if (noseTable.leather && near) {
        // no light comes back out of a nostril
        const hole = sstep(
          1.25,
          0.95,
          Math.hypot((x - noseTable.nostril[0]) / noseTable.nostrilR[0], (up - noseTable.nostril[1]) / (1.4 * noseTable.nostrilR[1])),
        );
        for (let i = 0; i < 3; i++) col[i] *= 1 - 0.93 * hole;
        if (hole > 0.2) col[3] = COAT_FAR; // dry: nothing glints in it
      }
    }
  }

  // The nose's bare leather where the table draws its outline: [its top, its foot, half its breadth above and at the foot], a triangle on its point.
  function leatherAt({ at: [, , front], leather: [top, foot, broad, narrow] }, x, up, along) {
    const t = clamp((top - up) / (top - foot), 0, 1),
      half = lerp(broad, narrow, t ** 1.5) * Math.sqrt(clamp(t * 6 + 0.35, 0, 1));
    // the few points of a skin seen from afar stand wide of the edge
    return sstep(near ? 0.007 : 0.035, -0.003, Math.max(x - half, up - top, foot - up)) * sstep(front - 0.09, front - 0.06, along);
  }

  function lay([x, y, z], [, ny, nz], out) {
    find(x, y, z);
    if (at.tail) {
      const i = Math.min(tail.length - 2, Math.max(1, Math.round(at.tail * (tail.length - 1))));
      out[0] = 0;
      out[1] = tail[i + 1][0] - tail[i][0];
      out[2] = tail[i + 1][1] - tail[i][1];
      return;
    }
    if (at.face && skin.combed) {
      // back over the brow, back and down over the cheeks
      const low = sstep(0.12, -0.12, at.up) * at.face;
      out[0] = Math.sign(x) * lerp(0.12, 0.5, low);
      out[1] = lerp(slopeSin, -0.55, low);
      out[2] = -slopeCos;
      return;
    }
    const a = layAngle(landmarks, y, z, ny, at.face ? 0 : nz, at.face, 0);
    out[0] = Math.sign(x) * (at.face ? 0.35 : 0.12);
    out[1] = -Math.sin(a) - (at.face ? 0.35 : 0);
    out[2] = -Math.cos(a);
  }
  function grow(point, normal, out) {
    find(...point);
    out.dense = out.length = out.lift = 0;
    out.half = 0.002;
    out.fall = 0;
    out.raised = false;
    if ((at.tail && skin.bareTail) || point[1] < 0.12) return;
    growth(point, normal, at, out);
    // no hair grows from the lips or in the mouth
    if (out.dense && at.face && at.along > corner[2] - 0.15) {
      paint(painted, ...point, ...normal, 1);
      if (painted[3] === WET || painted[3] === BARE) out.dense = out.length = 0;
    }
  }
  function colour([x, y, z], [nx, ny, nz], open, tone, t) {
    paint(painted, x, y, z, nx, ny, nz, open);
    const v = lerp(0.88, 1.05, sstep(0, 0.6, t)) * lerp(0.88, 1.12, tone),
      tip = (build.agouti || 0) * sstep(0.6, 0.95, t) * sstep(0.3, 0.6, tone);
    // hair paler at its tips (`agouti` below 0), or banded and darker there
    return [0, 1, 2].map(i => {
      const own = painted[i] * v;
      return tip < 0 ? own + (pale[i] - own) * -tip : own * (1 - 0.45 * tip);
    });
  }
  const side = (part, ...of) => {
    at.part = part;
    paint(...of);
    at.part = 0;
    return at.within;
  };
  // for a skin of shares (coat-shares.js), its head's own lengths made a canine's
  const reachOf = (x, y, z, up) => {
    find(x, y, z);
    return pawedWhite({
      y,
      z,
      up,
      shoulder: landmarks.fore,
      tail: at.tail,
      face: at.face,
      across: 0.35 * at.across,
      along: 0.35 * at.along,
    });
  };
  const partOf = (x, y, z) => {
    find(x, y, z);
    if (at.face) return -at.face * clamp(at.along, 0, 1);
    return at.tail ? 0 : clamp(1 - y / (landmarks.elbow[0] - 0.02), 0, 1);
  };
  return {
    at: paint,
    lay,
    grow,
    colour,
    partOf,
    reachOf,
    parted: parted && near ? { beside: (...of) => void side(-1, ...of), within: (...of) => side(1, ...of) } : null,
  };
}

export { BODY_METRES, HIDE, beastHide };
