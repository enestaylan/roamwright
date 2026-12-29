/**
 * What of someone's body their clothes leave bare: the neck and throat under a known person's own head, their arms, and their
 * hands (hand-form.js) and feet (figure-feet.js), as living flesh beside the head's (flesh-mesh.js) on a near body, and in the body's own skin on a far one.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { CHEST, HEAD, NECK, PELVIS, ROOT, SHOULDERS } from '../bodies/figure-bones.js';
import { armShare, createBuild, downArm, shares } from './body-build.js';
import { ARM_OUT, SHOULDER_AT } from './body-form.js';
import { nippleAt } from './body-muscles.js';
import { cutMesh, meshNormals } from './cloth-cut.js';
import { IN, ankleOf, endLegs, fleshFeet, lightLegs } from './figure-feet.js';
import { chestShare, footed } from './figure-skin.js';
import { FLESH } from './flesh-mesh.js';
import { thinned, tuck, uncovered } from './garment-finish.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { handGround, handsOf, stainHands } from './hand-poses.js';
import { handSizeOf } from './figure-limbs.js';
import { chartCode, handKind, handLines, narrowedArm, placedHand, wristOf } from './hand-skin.js';
import { handColour, nailColour } from './limb-colour.js';
import { divided } from '../meshes/mesh-divide.js';
import { neckFollow } from './neck-follow.js';
import { HEAD_AT } from './head-form.js';
import { BODY_SKIN, OPEN, low } from './neck-join.js';
import { skinColour } from './person-skin-colour.js';
import { addArmBands, addFingerRings, addWristBands } from './worn-bands.js';

const NECK_TOP = -153, // how far up inside the head's own neck the body's skin goes (`low`)
  WRIST = 0.632, // and how far down inside the hands',
  CUFFED = 0.15, //   and up a sleeve from there
  IN_SLEEVE = 0.05, //   and how far above it a sleeve has to come for the hand to go in under it
  STUB_FROM = 0.6, // from where down an arm that hand is there, a little below its own end (hand-form.js)
  BARE_FROM = { dressed: 1.16, waist: 0.9, legs: -1, shod: 0.046 }, // how low someone's own skin is drawn: a breast in what is open at the neck, down to under the belt, down to the ground, to what shows above a shoe
  AT_FOOT = 0.04, // so far above a bare leg's end its skin is there under whatever is worn
  GLOVE = 0.0013,
  DEEPER = 0.9, // how much of that skin is drawn in, which has less room to go
  NEAR_DEEP = 0.22, // and near by: more would leave a step at the edge of what is open at the throat
  UNDER = [-180, -162, 0.0055, 0.011, 0.007], // the body's skin sinks by this under the head's neck, between these heights, on a far body by that, and on one between by the last: two skins at one depth cross
  FOREARM = [0.4, 0.46], // where down an arm it is asked whether its sleeve goes so far
  THROAT = [0.86, 1.4, 1.47], // how dark the neck of a head that is not a near one is beside a body's own skin, and between what heights that begins
  ARM_AT = [30, -184, 0], // the place of the head's skin whose colour an arm has
  LEFT = [1, 0.16, 0.04, 0.4], // what share of the net's triangles a body far off keeps, by its level of detail (3: between near and far)
  TO_HAND = [0.86, 0.42, 0.61], // the same of the arms and hands of a body whose nearest are given hands of living flesh: over which metres down an arm it comes
  BETWEEN = 3,
  IN_CUFF = [0.67, 0.655, 0.64, 0.625, 0.61, 0.595], // where down an arm it is asked how far its cuff hides the hand
  NIPPLE = [0.62, 0.4, 0.4], // what of the skin's own colour a man's nipple has
  EDGES = 0.0005, // metres: a side of the near skin's net is halved where a muscle's edge passes between its ends so far out of it
  PAINTED = [3, 0, 0, 2]; // times the skin of a painted arm is divided, where the edges of what is drawn on it pass, by the level of detail

const _follows = [1, 0];
// How strongly an arm or the trunk is painted at a point of the sculpted body.
function drawnOn(paint, fem, x, y, z) {
  const side = Math.sign(x),
    out = (Math.abs(x) - SHOULDER_AT[fem]) * Math.cos(ARM_OUT) + (y - SHOULDERS) * Math.sin(ARM_OUT);
  if (armShare(x, y, fem) > 0.5) return paint.arm?.(downArm(x, y, fem), Math.atan2(z, out), side) ?? 0;
  return paint.trunk?.(x, y, z) ?? 0;
}

// The trunk's share of a point's bones given to the hips and the chest, which the flesh's own skin must name.
function named(bones, y) {
  const out = [];
  for (let i = 0; i < bones.length; i += 2) {
    if (bones[i] !== ROOT) {
      out.push(bones[i], bones[i + 1]);
      continue;
    }
    const chest = chestShare(y);
    if (chest > 0) out.push(CHEST, bones[i + 1] * chest);
    if (chest < 1) out.push(PELVIS, bones[i + 1] * (1 - chest));
  }
  return out;
}

/**
 * What the skin follows at a place of the neck, the throat and the trunk, and with it whatever lies on it there.
 *
 * @param {number[]} place In the pose the skeleton binds, metres.
 * @param {() => number[]} own What the sculpted body follows there, for a place under the neck: bone, share, bone, share …
 * @returns {number[]} The bones and their shares, likewise.
 */
export function skinFollows([x, y, z], own) {
  const [head, chest] = neckFollow(x * 1000, (y - HEAD_AT[0]) * 1000, (z - HEAD_AT[1]) * 1000, _follows);
  if (head > 0) return [NECK, 1 - head, HEAD, head];
  return chest < 1 ? [CHEST, chest, NECK, 1 - chest] : named(own(), y);
}

// The net of a near body made finer along the edges of the muscles (body-muscles.js), which are narrower than it is wide. Judged on a
// middling man, so that one net does for all who go so dressed.
function finerAtMuscles(cut, fem) {
  const man = createBuild({ fem, muscle: 1 }),
    [p, a, b] = [0, 1, 2].map(() => [0, 0, 0]),
    split = (i, j) => {
      const { at } = cut;
      man.shape(at[i * 3], at[i * 3 + 1], at[i * 3 + 2], true, a);
      man.shape(at[j * 3], at[j * 3 + 1], at[j * 3 + 2], true, b);
      man.shape(...[0, 1, 2].map(k => (at[i * 3 + k] + at[j * 3 + k]) / 2), true, p);
      return Math.hypot(...p.map((v, k) => v - (a[k] + b[k]) / 2)) > EDGES;
    };
  return divided(cut, [], split);
}

const nearWrist = (x, y, fem) => armShare(x, y, fem) > 0.5 && downArm(x, y, fem) > WRIST - CUFFED - 0.03;

// The skin of a body, drawn in where something is worn over it: as far as that is itself, and a share more.
const tuckedSkin = ({ at, normal }, { beneath, sunk }, fem, deep) =>
  at.map((v, k) => {
    const i = Math.floor(k / 3) * 3;
    return beneath[i / 3] ? v - normal[k] * tuck(at[i], at[i + 1], fem) * (sunk[i / 3] + deep) : v;
  });

// What of the sculpted body no garment hides, and the bones each of its points follows.
function leftBare(net, fem, { covered, beneath, sunk, thin }, { bareArms, lowest, muscled }, left, far) {
  const count = net.at.length / 3,
    // bare legs go down inside the feet they end in
    lowestAt = lowest === 'feet' ? ankleOf({ fem }, 1) - IN.over : BARE_FROM[lowest],
    // cut from the sculpted body, with each point's number for company
    keep = (x, y, z) => {
      const arm = armShare(x, y, fem);
      if (arm > 0.5) {
        const down = downArm(x, y, fem);
        return bareArms ? WRIST - down : Math.max(0.1 - down, Math.min(WRIST - down, down - WRIST + CUFFED));
      }
      return Math.min((NECK_TOP - low(x, y)) / 1000, y - lowestAt - (lowest === 'shod' ? 0.02 * sstep(0.03, 0.1, z) : 0));
    },
    // near by an ankle goes all the way round to its foot, though a trouser leg hangs over it
    atFoot = i => !far && lowest === 'feet' && net.at[i * 3 + 1] < lowestAt + AT_FOOT,
    // one looks up a loose sleeve as far as this; through one in fewer triangles the skin in it would show
    upSleeve = i => !thin && !bareArms && nearWrist(net.at[i * 3], net.at[i * 3 + 1], fem),
    hidden = covered.map((v, i) => (atFoot(i) || upSleeve(i) ? 0 : v)),
    seen = uncovered({ index: net.index, homes: Uint32Array.from({ length: count }, (_, i) => i) }, hidden),
    at = thin ? tuckedSkin(net, { beneath, sunk }, fem, far ? DEEPER : NEAR_DEEP) : net.at,
    cut = cutMesh({ at, normal: net.normal, index: seen }, keep);
  if (!cut.index.length) return null;
  const piece = left < 1 ? thinned(cut, left, fem, !far) : muscled ? finerAtMuscles(cut, fem) : cut,
    bones = [];
  for (let i = 0; i < piece.at.length; i += 3) bones.push(shares(piece.at[i], piece.at[i + 1], fem, true));
  return { at: piece.at, index: piece.index, bones };
}

/**
 * The skin of the neck, the throat, the arms, and of a bare trunk and bare legs, that no garment hides.
 * @param {{ bareArms: boolean, lowest: string, muscled: boolean }} bare - Whether their arms are, how low they are (BARE_FROM), and whether their muscles show.
 * @returns {?{ at: number[], normal: number[], index: number[], base: number[], bones: number[][] }} In the pose the skeleton binds.
 */
function bareSkin(build, { wearer, outfit }, bare, painted, lod) {
  const left = LEFT[lod];
  const { fem } = build,
    // the same of everybody so dressed
    { skins } = outfit,
    key = `${left} ${bare.bareArms} ${bare.lowest} ${bare.muscled}`;
  if (!skins.has(key)) skins.set(key, leftBare(wearer.net, fem, outfit, bare, left, lod > 0 && lod !== BETWEEN));
  const piece = skins.get(key);
  if (!piece) return null;
  const { at: base, bones } = piece,
    points = bones.length;
  // the sculpted pose straight to the bound one, through standing at ease
  const hung = build.hung(build.stood(build.shaped(base, true), bones), bones);
  if (bare.lowest === 'feet') endLegs(hung, build, outfit.hems, lod > 0 && lod !== BETWEEN);
  const way = meshNormals(hung, piece.index);
  if (bare.lowest === 'feet') lightLegs(way, hung, build);
  let skin = { at: hung, normal: way, index: piece.index, more: [base] };
  const onArm = ([b], i) => armShare(b[i * 3], b[i * 3 + 1], fem) >= 0.5;
  if (!lod || lod === BETWEEN) {
    // finer where the head's neck passes into it
    const meets = i => sstep(UNDER[0] - 14, UNDER[0], low(skin.at[i * 3], skin.at[i * 3 + 1]));
    skin = divided(skin, skin.more, (i, j, more) => i < points && j < points && !onArm(more, i) && meets(i) + meets(j) > 0);
  }
  for (let i = 0; i < skin.at.length / 3; i++) {
    const deep = UNDER[lod === BETWEEN ? 4 : lod ? 3 : 2] * sstep(UNDER[0], UNDER[1], low(skin.at[i * 3], skin.at[i * 3 + 1]));
    // an ankle goes down into its shoe
    const into = bare.lowest === 'shod' ? 0.007 * sstep(0.1, 0.062, skin.more[0][i * 3 + 1]) : 0;
    if (into) for (let k = 0; k < 3; k++) skin.at[i * 3 + k] -= skin.normal[i * 3 + k] * into;
    if (deep && !onArm(skin.more, i)) for (let k = 0; k < 3; k++) skin.at[i * 3 + k] -= skin.normal[i * 3 + k] * deep;
  }
  if (painted) {
    // finer only where an edge of what is drawn on it passes
    const shown = ([b], i, j, t) => painted(...[0, 1, 2].map(k => lerp(b[i * 3 + k], b[j * 3 + k], t))),
      crossed = (i, j, [b]) => {
        const seen = [0, 0.25, 0.5, 0.75, 1].map(t => shown([b], i, j, t));
        return Math.max(...seen) - Math.min(...seen) > 0.2;
      };
    for (let i = 0; i < PAINTED[lod]; i++) skin = divided(skin, skin.more, crossed);
  }
  const own = [];
  for (let i = 0; i < skin.at.length / 3; i++) {
    const b = skin.more[0],
      y = skin.at[i * 3 + 1],
      z = skin.at[i * 3 + 2],
      bones = skinFollows([skin.at[i * 3], y, z], () => shares(b[i * 3], b[i * 3 + 1], fem, true));
    own.push(lod ? bones : footed(bones, y, z)); // a body farther off has its feet shared out with its boots (figure-skin.js)
  }
  return { ...skin, base: skin.more[0], bones: own };
}

// Someone's bare feet (figure-feet.js), their skin going on from the leg's, and their nails.
function addFeet({ put, begin, finish }, feet, { person, near }) {
  const colour = [0, 0, 0];
  for (const foot of feet) {
    const add = ({ at, normal, index }, from, write) => {
        const ids = Array.from({ length: at.length / 3 }, (_, i) =>
          write(i, at.subarray(i * 3, i * 3 + 3), normal.subarray(i * 3, i * 3 + 3)),
        );
        finish(
          from,
          Array.from(index, i => ids[i]),
        );
      },
      follows = ([, y, z]) => (near ? footed([foot.bone, 1], y, z) : [foot.bone, 1]); // (a body farther off has its feet shared out with its boots)
    add(foot, begin(), (i, point, facing) => {
      const across = point[0] * 1000,
        up = (point[1] - HEAD_AT[0]) * 1000;
      skinColour(across, Math.max(ARM_AT[1], up), point[2] * 1000, person, colour); // (as the leg above)
      for (let k = 0; k < 3; k++) colour[k] = Math.min(1, colour[k] * foot.share[i * 3 + k]);
      return put(point, facing, colour, across, up, BODY_SKIN, follows(point));
    });
    for (const nail of foot.nails)
      add(nail, begin(), (_, point, facing) => put(point, facing, foot.nail, 0, -500, FLESH.wet, follows(point)));
  }
}

/**
 * Adds someone's bare skin, hands and feet.
 * @param {object} fig - The figure being built.
 * @param {object} dressed - person-dress.js, dressPerson's.
 * @param {object} build
 * @param {object} o
 * @param {?object} o.flesh - The near head's mesh (FleshMesh), or null on a far body.
 * @param {object} o.person - complexion's, of the head.
 * @param {number} o.own - What the head's skin has of its own in its third number (person-head.js).
 * @param {?object} o.paint - What is drawn on the body: `colour`, and how strongly on the arms (`arm(down, round, side)`) and the trunk (`trunk(x, y, z)`).
 * @param {boolean} [o.dyed] - Whether the body says how strongly each point is painted (builder.js, `painted`) and leaves the colour to who draws it.
 */
function addFlesh(fig, dressed, build, { flesh, person, own, paint, dyed }) {
  const { body, lod } = fig,
    far = lod > 0 && lod !== BETWEEN,
    { gloves } = dressed,
    larger = handSizeOf(fig.L),
    colour = [0, 0, 0],
    put = flesh
      ? (p, n, c, u, v, tag, bones) => flesh.add(p, n, c, u, v, OPEN + own, 0, tag, bones)
      : (p, n, c, u, v, tag, bones) => {
          body.raw(...p, ...n, ...c, bones[0], bones[2] ?? bones[0], bones.length > 2 ? bones[1] / (bones[1] + bones[3]) : 1);
          return body.count / 3 - 1;
        },
    begin = () => (flesh ? 0 : body.count / 3),
    finish = (first, index) => {
      if (flesh) for (let t = 0; t < index.length; t += 3) flesh.triangle(index[t], index[t + 1], index[t + 2]);
      else
        body.triangles(
          first,
          index.map(i => i - first),
        );
    };
  // whether something is worn so far down an arm: hiding it, or, `over`, lying on it to its very edge
  const sleevedAt = (side, far, over = false) => {
    const { at } = dressed.wearer.net,
      worn = over ? dressed.beneath : dressed.covered;
    let [hidden, all] = [0, 0];
    for (let i = 0; i < dressed.covered.length; i++) {
      const [x, y] = [at[i * 3], at[i * 3 + 1]];
      if (x * side < 0 || armShare(x, y, build.fem) < 0.5 || Math.abs(downArm(x, y, build.fem) - far) > 0.015) continue;
      all++;
      hidden += worn[i] ? 1 : 0;
    }
    return hidden > all / 2;
  };
  // a sleeve that ends at the elbow leaves the forearm to be seen
  const bareArms = !!fig.L.bare || FOREARM.some(down => !sleevedAt(1, down));
  if (!flesh) body.tv = 1;
  const drawn = !!(paint?.arm || paint?.trunk),
    bare = {
      bareArms,
      lowest: dressed.barefoot ? 'feet' : dressed.bareLegs ? (dressed.shod ? 'shod' : 'legs') : fig.L.bare ? 'waist' : 'dressed',
      muscled: build.muscle > 0,
    },
    skin = bareSkin(build, dressed, bare, drawn && !far ? (...at) => drawnOn(paint, build.fem, ...at) : null, lod);
  // (the hand of one between near and far meets a coarse arm, and goes in under any cuff that comes down over its end)
  const cuffed = [-1, 1].map((side, i) =>
      sleevedAt(side, WRIST - IN_SLEEVE) || (lod === BETWEEN && sleevedAt(side, STUB_FROM, true)) ? dressed.cuffs[i] : null,
    ),
    // the arm's skin at the edge of a cuff, which the hand there goes in under: it would stand about the hand's own end like a second wrist
    doubled = i => {
      const [x, y] = [skin.base[i * 3], skin.base[i * 3 + 1]];
      return cuffed[x < 0 ? 0 : 1] && armShare(x, y, build.fem) > 0.5 && downArm(x, y, build.fem) > STUB_FROM;
    };
  if (skin) {
    const first = begin(),
      ids = skin.bones.map((bones, i) => {
        const point = [skin.at[i * 3], skin.at[i * 3 + 1], skin.at[i * 3 + 2]],
          facing = [skin.normal[i * 3], skin.normal[i * 3 + 1], skin.normal[i * 3 + 2]],
          [bx, by] = [skin.base[i * 3], skin.base[i * 3 + 1]],
          arm = armShare(bx, by, build.fem) > 0.5,
          up = (point[1] - HEAD_AT[0]) * 1000;
        if (arm) narrowedArm(point, build.sx, larger, !lod);
        if (arm) skinColour(ARM_AT[0], ARM_AT[1], ARM_AT[2], person, colour);
        else skinColour(point[0] * 1000, Math.max(ARM_AT[1], up), point[2] * 1000, person, colour);
        if (lod === BETWEEN && arm)
          for (let k = 0; k < 3; k++) colour[k] *= lerp(1, TO_HAND[0], sstep(TO_HAND[1], TO_HAND[2], downArm(bx, by, build.fem)));
        if (lod === BETWEEN && !arm) for (let k = 0; k < 3; k++) colour[k] *= lerp(1, THROAT[0], sstep(THROAT[1], THROAT[2], point[1]));
        const quiet = !lod && bare.lowest !== 'dressed' && bare.muscled && !arm ? 0.6 * nippleAt(bx, by, skin.base[i * 3 + 2]) : 0;
        for (let k = 0; quiet && k < 3; k++) colour[k] *= lerp(1, NIPPLE[k], quiet);
        const strong = drawn ? drawnOn(paint, build.fem, bx, by, skin.base[i * 3 + 2]) : 0;
        if (!dyed) {
          for (let k = 0; strong && k < 3; k++) colour[k] = lerp(colour[k], paint.colour[k], strong);
        }
        const id = put(
          point,
          facing,
          colour,
          (arm ? Math.atan2(point[2], Math.abs(point[0]) - build.sx) * 45 : point[0] * 1000) + (point[0] < 0 ? -400 : 400) * (arm ? 1 : 0),
          up,
          BODY_SKIN,
          bones,
        );
        if (dyed && strong > 0) body.painted(strong);
        return id;
      });
    finish(
      first,
      Array.from(skin.index)
        .filter((_, i, index) => ![0, 1, 2].some(k => doubled(index[i - (i % 3) + k])))
        .map(i => ids[i]),
    );
  }
  if (!lod && fig.L.armBands) addArmBands(fig, skin ? [skin, ...dressed.sleeves] : dressed.sleeves, build.fem);
  if (skin && dressed.barefoot) {
    const tone = [0, 0, 0];
    skinColour(...ARM_AT, person, tone);
    addFeet({ put, begin, finish }, fleshFeet(skin, { fig, girth: build.leg, lx: build.lx, tone, hems: dressed.outfit.hems }), {
      person,
      near: !lod,
    });
  }
  const ground = [0, 0, 0]; // the arm's own colour, which the hand goes on in
  skinColour(ARM_AT[0], ARM_AT[1], ARM_AT[2], person, ground);
  ground.splice(0, 3, ...handGround(fig, ground));
  const nature = {
      fem: !!build.fem,
      age: fig.L.handAge ?? person.age ?? 0,
      weather: person.weather ?? 0,
      stout: build.arm,
      child: !!fig.L.child,
    },
    kind = handKind(nature),
    fineness = flesh ? 'close' : far ? (lod === 2 ? 'light' : 'far') : 'near',
    lined = handLines(nature);
  if (!gloves) fig.hands = { joints: fig.hand.joints, fingers: fig.hand.fingers, ground, kind, lined, own, arms: [] };
  const from = body.count / 3,
    shown = lod === BETWEEN ? ground.map(v => v * TO_HAND[0]) : ground;
  for (const hand of handsOf(fig)) {
    const sleeved = cuffed[hand.s < 0 ? 0 : 1],
      // how far up into a sleeve of fewer triangles the hand goes
      hidden = !flesh && sleeved ? IN_CUFF.find(down => sleevedAt(hand.s, down)) : undefined,
      arm = {
        sx: fig.sx,
        larger,
        kind,
        wrist: skin ? wristOf(skin, hand.s, fig.sx) : null,
        sleeved,
      },
      made = placedHand(fig.hand, hand, { ...arm, fineness, ends: hidden && -hidden });
    fig.hands?.arms.push({ s: hand.s, palm: hand.palm, ...arm });
    if (gloves) {
      putGlove(body, made, gloves);
      continue;
    }
    if (!flesh) body.tv = 1;
    const first = begin(),
      ids = made.bones.map((bones, i) => {
        const [across, down] = made.chart ? chartCode(made.chart, i) : [0, 0];
        handColour(shown, made.flush[i], made.facing[i * 3], made.rest[i * 3 + 1], colour);
        return put(
          [made.at[i * 3], made.at[i * 3 + 1], made.at[i * 3 + 2]],
          [made.normal[i * 3], made.normal[i * 3 + 1], made.normal[i * 3 + 2]],
          colour,
          across,
          down,
          FLESH.skin + lined,
          bones,
        );
      });
    finish(
      first,
      made.index.map(i => ids[i]),
    );
    if (!lod) {
      addFingerRings(fig, made, hand.s);
      addWristBands(fig, made, hand.s);
    }
    const tint = nailColour(handGround(fig, person.skin));
    for (const nail of made.nails) {
      const from = begin(),
        points = [];
      for (let i = 0; i < nail.at.length; i += 3)
        points.push(put(nail.at.subarray(i, i + 3), nail.normal.subarray(i, i + 3), tint, 0, -500, FLESH.wet, nail.bones));
      finish(
        from,
        nail.index.map(i => points[i]),
      );
    }
  }
  if (!gloves) stainHands(fig, from);
  body.tv = 0;
}

// A glove of hide: the hand, a little larger, creased where it bends.
function putGlove(body, made, colour) {
  const first = body.count / 3;
  body.tv = garmentTag(0.55, KIND.leather);
  made.bones.forEach((bones, i) => {
    const v = made.rest[i * 3 + 1],
      bend = Math.exp(-(((v + 0.762) / 0.006) ** 2)) + Math.exp(-(((v + 0.726) / 0.008) ** 2)),
      shade = 1 - 0.25 * bend + 0.12 * sstep(-0.79, -0.81, v),
      n = [made.normal[i * 3], made.normal[i * 3 + 1], made.normal[i * 3 + 2]];
    body.raw(
      ...n.map((w, k) => made.at[i * 3 + k] + w * GLOVE),
      ...n,
      ...colour.map(c => Math.min(1, c * shade)),
      bones[0],
      bones[2] ?? bones[0],
      bones.length > 2 ? bones[1] / (bones[1] + bones[3]) : 1,
    );
  });
  body.triangles(first, Uint32Array.from(made.index));
  body.tv = 0;
}

export { addFlesh };
