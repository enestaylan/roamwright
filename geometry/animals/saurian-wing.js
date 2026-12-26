/**
 * A saurian's wings: forelimbs whose fingers have grown out into struts, with a sheet of leather between each two, and from the last of them and the arm
 * to the flank. Sculpted open, as in flight. A sheet's points hang between the bones either side of it, so that it folds as the fingers close.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mixed, unit } from '../../math/numbers/vectors.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE } from './hide-tags.js';
import { SAURIAN as S } from './saurian-landmarks.js';
import { tooth } from './saurian-head.js';

/**
 * @typedef {object} SaurianWing Lengths in hip heights.
 * @property {number[][]} tips Where each finger ends, the leading one first: [across, up, along].
 * @property {number} thick The leading finger's half thickness at its root.
 * @property {number[][]} flank Where the sheet meets the body, from the arm back: [across, up, along].
 * @property {number} scallop How far the edge is drawn in between two fingertips, as a share.
 * @property {number} sag How far a sheet hangs from flat, as a share of its width.
 * @property {number} claw The free claw at the wrist.
 * @property {number} [pleat] How deep the pleats between two fingers are, as a share of the sheet's width (0.03).
 * @property {number} [torn] How ragged years of thorn and wind have left its hem, 0 to 1 (0.3).
 * @property {number} [leather] Half the thickness of a sheet (0.004): a great one seen from far away wants more, or its two faces are drawn through each other.
 *
 * @typedef {object} WingFrame What the sheets hang from.
 * @property {SaurianWing} [wing] The wing, where it is not the build's own `wing`.
 * @property {(name: string) => number} bone The number of a bone by its name.
 * @property {Object<string, string>} [named] What the bones `arm`, `fore`, `hand`, `grip` and the fingers, `wing1` and on, are called, without their side.
 * @property {number[]} shoulder @property {number[]} elbow @property {number[]} wrist The right arm's joints, [x, y, z] in hip heights.
 * @property {number} wristWide The arm's half thickness at the wrist.
 */

const NET = [
  [1, 1, 2],
  [2, 2, 4],
  [4, 4, 8],
  [9, 18, 36],
];

// The sheet to the flank begins at the last fingertip and goes in along the arm; where on that way it passes the wrist, and where the elbow.
const AT_WRIST = 0.42,
  AT_ELBOW = 0.7;

/**
 * Where the rows of the sheet to the flank lie on its way. Along the last finger they lie where the points of the hand's last sheet do, and one lies at the
 * wrist and one at the elbow, however few there are: sheets that meet on a line in other steps than each other's leave gaps the sky shows through.
 *
 * @param {number[]} finger How far out along the last finger the points of the hand's sheet lie, 0 at the wrist.
 * @param {number} count About how many rows there are to be in all.
 * @returns {number[]} From 0 at the fingertip to 1 at the shoulder.
 */
const flankRows = (finger, count) => {
  const outwards = finger.at(-1) < 0.999 ? [...finger, 1] : finger,
    spread = (from, to) => {
      const steps = Math.max(1, Math.round((to - from) * count));
      return Array.from({ length: steps }, (_, i) => lerp(from, to, (i + 1) / steps));
    };
  return [...outwards.map(u => AT_WRIST * (1 - u)).reverse(), ...spread(AT_WRIST, AT_ELBOW), ...spread(AT_ELBOW, 1)];
};

const THIN = 0.004; // half the thickness of a sheet of skin, hip heights

/** A pleat's profile over its own length, 0 to 1: a sharp fold with a slack curve to each side, as cloth and skin have where they are drawn to a point. */
const pleated = v => 1 - 2 * Math.abs(Math.sin(Math.PI * v)) ** 0.7;

/** A finger's line: it bows ahead and up, its middle joint a third of the way out. */
function strutOf(root, tip, i) {
  const long = Math.hypot(...tip.map((v, c) => v - root[c]));
  return u => {
    const at = mixed(root, tip, u),
      bow = Math.sin(Math.PI * Math.min(1, u * 1.05)) * long;
    at[2] += bow * lerp(0.075, 0.03, Math.min(1, i / 2));
    at[1] += bow * 0.035;
    return at;
  };
}

// A saurian's wing arm is its forelimb.
const forelimb = (landmarks, build) => ({
  bone: name => S[name],
  shoulder: landmarks.armR,
  elbow: landmarks.foreR,
  wrist: landmarks.handR,
  wristWide: build.limbs.wrist,
});

/**
 * Draws both wings into the skin, spread as in flight: the sheets between the fingers, the one to the flank, the one before the elbow, the fingers and
 * the free claw. A build without a `wing` has none.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin they are drawn into, in metres.
 * @param {object} body
 * @param {Object<string, number[]>} body.landmarks Every bone's place in hip heights (`saurianLandmarks`).
 * @param {import('./saurian-landmarks.js').SaurianBuild} body.build The reptile as numbers; its `wing` is a `SaurianWing`.
 * @param {object} body.colours Linear colours (`hideColours`).
 * @param {number} body.level 0 distant to 3 near: how fine the sheets are, and from 2 on they have two faces.
 * @param {WingFrame} [frame] The arm that carries them; a saurian's own forelimb if not given.
 */
function saurianWings(builder, { landmarks, build, colours, level }, frame) {
  const wing = frame?.wing ?? build.wing;
  if (!wing) return;
  const { bone: numbered, named = {}, shoulder: root, elbow, wrist, wristWide } = frame ?? forelimb(landmarks, build),
    hip = build.hip,
    [outCount, rowCount, flankCount] = NET[level],
    struts = wing.tips.map((tip, i) => strutOf(wrist, tip, i)),
    dry = colours.dead ?? 0,
    leather = wing.leather ?? THIN,
    pleat = level > 2 ? (wing.pleat ?? 0.03) : 0,
    torn = level > 1 ? (wing.torn ?? 0.3) : 0,
    // how much of the way to its hem is left of a sheet: worn thin all along it, bitten out here and there
    left = place => {
      const worn = mottle(place * 9.1, 3.7, 1.3),
        bite = sstep(0.62, 0.74, mottle(place * 5.3, 11.2, 7.9));
      return 1 - torn * (0.09 * worn + 0.3 * bite);
    };
  for (const side of [-1, 1]) {
    const bone = name => numbered((named[name] ?? name) + (side < 0 ? 'L' : 'R')),
      place = q => [q[0] * side * hip, q[1] * hip, q[2] * hip],
      // the upper face dark as the back, the under one paler, stained at its root and worn thin to its edge
      sheet = (rows, chart, bones, wrinkle) => {
        const faces = level > 1 ? [1, -1] : [1];
        for (const face of faces)
          builder.grid(
            rows.map((row, r) =>
              row.map((q, k) => {
                const out = place(q);
                // thin as it is, it has two faces; they meet at the edge
                if (level > 1) {
                  const last = row.length - 1,
                    hem = Math.min(r, rows.length - 1 - r) / (rows.length - 1); // and at the bones it is stretched between
                  out[1] +=
                    face *
                    hip *
                    (THIN * Math.min(1, 4 * (1 - k / last) + 0.15) +
                      (leather - THIN) * Math.min(1, 5 * hem, 4 * (k / last), Math.max(0.3, 4 * (1 - k / last))));
                }
                return out;
              }),
            ),
            {
              flip: side * face > 0,
              color: (r, k, q) => {
                const along = k / (rows[r].length - 1),
                  cloud = mottle(q[0] * 2.2, q[1] * 2.2, q[2] * 2.2),
                  stain = mottle(q[0] * 7.3, q[1] * 7.3, q[2] * 7.3),
                  // thick and dark as the back where it leaves the bone, thin and warm in the middle, dry and scarred along its hem
                  thick = sstep(0.45, 0, along),
                  hem = sstep(0.78, 1, along + 0.12 * (stain - 0.5)),
                  over =
                    face > 0
                      ? blend(shade(colours.wing, 0.72), shade(colours.back, 0.62), 0.35 + 0.5 * thick)
                      : blend(colours.wing, colours.belly, 0.35 * (1 - thick)),
                  marked = blend(over, colours.mark, 0.6 * sstep(0.5, 0.75, cloud) + 0.3 * thick),
                  col = blend(marked, shade(colours.mark, 0.8), 0.55 * hem);
                return shade(col, lerp(0.8, 1.12, along) * lerp(0.82, 1.18, stain) * (1 - 0.4 * dry * cloud));
              },
              hide: (r, k) => [...chart(r, k), HIDE.membrane, wrinkle * hip],
              bones,
            },
          );
      };
    // how far out the points of the sheet behind finger `i` lie, `v` of the way to the next one, where its hem is drawn in between the two
    const outAlong = (i, v) => {
      const drawn = 1 - (1 - wing.scallop * Math.sin(Math.PI * v)) * left(i * 3.1 + v * 2 + side * 7);
      return Array.from({ length: outCount + 1 }, (_, k) => (k / outCount) * (1 - drawn * (k / outCount) ** 2));
    };
    // between the fingers
    for (let i = 0; i + 1 < struts.length; i++) {
      const [one, two] = [struts[i], struts[i + 1]],
        rows = [];
      for (let r = 0; r <= rowCount; r++) {
        const v = r / rowCount,
          belly = Math.sin(Math.PI * v),
          row = [];
        for (const u of outAlong(i, v)) {
          const q = mixed(one(u), two(u), v),
            wide = Math.hypot(...one(u).map((x, j) => x - two(u)[j]));
          // it hangs, and is drawn in pleats that run out from the wrist and die towards the hem
          q[1] -= wide * (wing.sag * belly - pleat * pleated(v * 3) * Math.min(1, 3 * belly) * (1 - 0.55 * u));
          row.push(q);
        }
        rows.push(row);
      }
      sheet(
        rows,
        (r, k) => [r / rowCount, k / outCount],
        r => [bone('wing' + (i + 1)), bone('wing' + (i + 2)), 1 - r / rowCount],
        0.03,
      );
    }
    // from the last finger, the forearm and the arm to the flank
    const last = struts.at(-1),
      shoulder = [root[0] * 0.9, root[1] + 0.02, root[2]],
      flank = wing.flank,
      deep = Math.max(2, rowCount),
      rows = [];
    // u 0 to 1 from the fingertip in to the wrist, and on along the arm to the shoulder; the hem runs from the fingertip to the flank
    const fore = u =>
        u < AT_WRIST
          ? last(1 - u / AT_WRIST)
          : u < AT_ELBOW
            ? mixed(wrist, elbow, (u - AT_WRIST) / (AT_ELBOW - AT_WRIST))
            : mixed(elbow, shoulder, (u - AT_ELBOW) / (1 - AT_ELBOW)),
      hem = u => {
        if (u < AT_WRIST) return mixed(last(1), flank.at(-1), sstep(0, 1, u / AT_WRIST) * 0.62);
        const s = (u - AT_WRIST) / (1 - AT_WRIST),
          edge = mixed(last(1), flank.at(-1), Math.min(1, 0.62 + s * 0.9));
        if (s < 0.42) return edge;
        const f = ((s - 0.42) / 0.58) * (flank.length - 1),
          i = Math.min(flank.length - 2, Math.floor(f));
        return mixed(flank[flank.length - 1 - i], flank[flank.length - 2 - i], f - i);
      },
      // a sheet draws together as it folds: that to the flank has a bone of its own, which goes with the last finger and shrinks towards it
      foreBone = u => (u < AT_WRIST ? bone('wing' + struts.length) : u < AT_ELBOW ? bone('fore') : bone('arm')),
      // how far a place on the hem has come from the fingertip to the body: what is not yet there folds with the finger
      body = u => (u < AT_WRIST ? sstep(0, 1, u / AT_WRIST) * 0.62 : Math.min(1, 0.62 + ((u - AT_WRIST) / (1 - AT_WRIST)) * 0.9)),
      hemBone = u => (u < 0.78 ? S.hips : u < 0.88 ? S.spine : S.chest),
      ways = flankRows(outAlong(struts.length - 2, 1), flankCount);
    for (const u of ways) {
      const [a, z] = [fore(u), hem(u)],
        wide = Math.hypot(...a.map((x, j) => x - z[j])),
        open = Math.sin(Math.PI * clamp(u, 0, 1)),
        row = [];
      for (let k = 0; k <= deep; k++) {
        const v = k / deep,
          place = mixed(
            a,
            z,
            v *
              (1 -
                (1 - (1 - 0.6 * wing.scallop * Math.sin(Math.PI * clamp(u / 0.75, 0, 1))) * (u < 0.75 ? left(20 + u * 6 + side * 7) : 1)) *
                  v),
          );
        place[1] -=
          wide * wing.sag * Math.sin(Math.PI * v) * open -
          0.8 * pleat * wide * pleated(u * 7) * Math.sin(Math.PI * Math.min(1, v * 0.9)) * open;
        row.push(place);
      }
      rows.push(row);
    }
    sheet(
      rows,
      (r, k) => [3 * ways[r], k / deep],
      (r, k) => {
        const u = ways[r];
        // the arm, the last finger and the body each pull at it
        const v = k / deep,
          held = Math.round(255 * sstep(0.05, 0.95, v) * sstep(0.5, 1, body(u))),
          finger = Math.round((255 - held) * (u < AT_WRIST ? sstep(0, 0.35, v) * sstep(0, 0.12, u) : sstep(0, 0.6, v) * sstep(1, 0.62, u)));
        return { index: [foreBone(u), bone('grip'), hemBone(u), 0], weight: [255 - held - finger, finger, held, 0] };
      },
      0.034,
    );
    // the skin before the elbow, from the neck's root to the wrist
    if (level > 1) {
      const front = [root[0] * 0.5, root[1] + 0.02, root[2] + 0.12],
        many = 6;
      sheet(
        Array.from({ length: many + 1 }, (_, r) => {
          const u = r / many,
            arm = u < 0.5 ? mixed(shoulder, elbow, u * 2) : mixed(elbow, wrist, u * 2 - 1),
            edge = mixed(front, wrist, u);
          return Array.from({ length: 4 }, (_, k) => {
            const q = mixed(arm, edge, (k / 3) * (1 - 0.22 * Math.sin(Math.PI * u)));
            q[1] -= 0.03 * Math.sin((Math.PI * k) / 3) * Math.sin(Math.PI * u);
            return q;
          });
        }),
        (r, k) => [r / many, k / 3],
        (r, k) => {
          if (r === many) return [bone('fore'), 0, 1];
          if (r === 0) return [bone('arm'), S.chest, 1 - k / 3];
          return k === 0 ? [bone(r > many / 2 ? 'fore' : 'arm'), 0, 1] : [bone('arm'), bone('fore'), r > many / 2 ? 0.35 : 0.75];
        },
        0.03,
      );
    }
    // the fingers themselves, thick at the root and the joint
    for (let i = 0; i < struts.length; i++) {
      const own = bone('wing' + (i + 1)),
        r = wing.thick * (1 - 0.1 * i);
      builder.loft(
        [-0.02, 0.08, 0.3, 0.36, 0.42, 0.7, 1].map(u => {
          const knot = u === 0.36 ? 1.16 : 1,
            s = r * lerp(1, 0.16, clamp(u, 0, 1) ** 0.8) * knot;
          return [...place(struts[i](clamp(u, 0, 1))), s * hip, s * hip * 0.9];
        }),
        {
          sides: level > 2 ? 10 : level > 1 ? 5 : 3,
          steps: level > 2 ? 3 : 1,
          color: (u, a) =>
            shade(blend(colours.back, colours.mark, 0.25 + 0.3 * Math.sin(u * 40) ** 2), 0.7 + 0.35 * Math.sin(a * 6.283) ** 2),
          hide: () => [colours.scales[1] / hip, 0.9, HIDE.pebbles, 0.1],
          bones: () => [own, 0, 1],
        },
      );
    }
    if (level > 0 && wing.claw)
      tooth(builder, {
        root: place([wrist[0], wrist[1] + 0.01, wrist[2] + 0.75 * wristWide]),
        way: unit([side * 0.25, -0.15, 1]),
        bend: [0, -0.9, 0],
        long: wing.claw * hip,
        thick: 0.3 * wristWide * hip,
        colour: colours.claw,
        bone: bone('hand'),
        sides: level > 2 ? 8 : 4,
        steps: level > 2 ? 4 : 1,
        wet: 0.25,
        flat: 0.6,
        worn: 0.7,
      });
  }
}

export { saurianWings };
