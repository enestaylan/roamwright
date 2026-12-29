/**
 * The neck of a plain figure's head (figure-head.js): the sculpted one (neck-form.js) in rings from under the collar up onto the skull. It turns with the head as
 * every neck does (neck-follow.js), meets the plain skull behind without an edge, and on bare shoulders runs out over them into the trunk's own surface.
 *
 * @level part
 * @module
 */
import { Vector3 } from 'three';
import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { CHEST, HEAD, NECK } from '../bodies/figure-bones.js';
import { C } from '../builder/primitives.js';
import { loft } from './figure-sculpt.js';
import { HEAD_AT } from './head-form.js';
import { neckFollow } from './neck-follow.js';
import { AXIS } from './neck-form.js';
import { NECK_FORE, onNeck } from './neck-shape.js';

const RINGS = [1.486, 1.5, 1.515, 1.53, 1.545, 1.56, 1.578, 1.598, 1.618, 1.638, 1.652, 1.67], // the heights of its rings, from under the collar up into the skull
  SHOULDERS = [1.41, 1.425, 1.44, 1.455, 1.47], // and of those that lie on bare shoulders
  SIDES = 28,
  MIDDLE = AXIS + NECK_FORE,
  // the back of the plain skull, which it follows from the nape up: heights, and how far that is from the neck's middle
  SKULL = [
    [1.595, 0.058],
    [1.618, 0.0622],
    [1.638, 0.0697],
    [1.652, 0.0765],
    [1.67, 0.0785],
  ],
  BEHIND = [1.8, 2.5], // how far round from the front that begins, radians, and holds
  SUNK = [1.526, 1.5, 0.035], // between which heights it goes in under what is worn, by how much
  UNDER_JAW = [1.56, 1.625], // and between which its throat goes into the shadow of the jaw
  SOFT = 0.034, // over how many metres it and the trunk pass into one another,
  LIES = 0.0022, //  and how far under the trunk's skin it ends
  MEETS = [-1, -0.4], // how far off the trunk's skin, in that breadth, it begins to be shaded as the trunk is, and is wholly
  ALIKE = { from: 1.4, to: 1.45, about: 0.02 }, // between which heights the trunk's own points begin to face as those about them do, and how far about, metres
  WAYS = 48, // ways round in which the trunk is measured
  LINEN = 0xd8cdb4, // an unbleached linen bandage
  // its rings: how high, and how far off the skin
  WOUND = [
    [1.52, -0.002],
    [1.527, 0.005],
    [1.545, 0.0065],
    [1.565, 0.0065],
    [1.586, 0.005],
    [1.593, -0.002],
  ];

const fromFront = a => Math.abs(Math.atan2(Math.cos(a), Math.sin(a))), // the angle round from the front of the throat: PI at the nape
  _follows = [1, 0],
  _bones = [HEAD, NECK, 1],
  [_here, _there, _sum] = [new Vector3(), new Vector3(), new Vector3()];

// How far the skull's back is from the neck's middle at a height.
function skullAt(y) {
  let i = 1;
  while (i < SKULL.length - 1 && SKULL[i][0] < y) i++;
  const [[low, from], [high, to]] = [SKULL[i - 1], SKULL[i]];
  return lerp(from, to, Math.min(1, Math.max(0, (y - low) / (high - low))));
}

// How far a trunk's skin is from the neck's middle at a height, by the way round: read off its own ring there.
function trunkRound(trunk, y) {
  const ring = trunk.ring(y, 1, null),
    lay = trunk.lay(1),
    far = new Float32Array(WAYS);
  let before = null;
  for (let i = 0; i <= 4 * WAYS; i++) {
    const a = (i / (4 * WAYS)) * TAU,
      p = [Math.cos(a) * ring[1], y, ring[4] + Math.sin(a) * ring[2]];
    lay(p, a, ring);
    const way = (((Math.atan2(p[2] - MIDDLE, p[0]) / TAU) * WAYS + WAYS) % WAYS) + 0,
      reach = Math.hypot(p[0], p[2] - MIDDLE);
    // every way between the last point and this one
    if (before) {
      let to = way;
      if (to - before[0] < -WAYS / 2) to += WAYS;
      for (let k = Math.ceil(before[0]); k <= to; k++)
        far[k % WAYS] = Math.max(far[k % WAYS], lerp(before[1], reach, (k - before[0]) / (to - before[0] || 1)));
    }
    before = [way, reach];
  }
  return a => {
    const at = (((a / TAU) % 1) + 1) * WAYS,
      k = Math.floor(at);
    return lerp(far[k % WAYS], far[(k + 1) % WAYS], at - k);
  };
}

// Where a bare neck and the trunk pass into one another, lets the points of both face as the skin about them does on the whole: nothing is seen
// of the line where the one surface comes out of the other, nor of the crest the trunk's rings end in on the shoulder. `lies` is how far each point
// of the neck lies on the trunk.
function faceAlike(body, trunkAt, first, lies) {
  const { positions, normals } = body,
    all = [], // where each point's numbers begin, how much it says to its neighbours, and how far it is told by them
    kept = [];
  for (let i = trunkAt[0]; i < trunkAt[1]; i += 3)
    if (positions[i + 1] > ALIKE.from - 3 * ALIKE.about) all.push([i, 1, sstep(ALIKE.from, ALIKE.to, positions[i + 1])]);
  lies.forEach((share, n) => share && all.push([first + n * 3, 1 - share, share]));
  for (const [at, , told] of all) {
    if (!told) continue;
    _here.fromArray(normals, at);
    _sum.set(0, 0, 0);
    for (const [i, says] of all) {
      const d =
        (positions[i] - positions[at]) ** 2 + (positions[i + 1] - positions[at + 1]) ** 2 + (positions[i + 2] - positions[at + 2]) ** 2;
      if (!says || d > (3 * ALIKE.about) ** 2) continue;
      _there.fromArray(normals, i);
      if (_there.dot(_here) > 0) _sum.addScaledVector(_there, says * Math.exp(-d / (2 * ALIKE.about ** 2)));
    }
    if (_sum.lengthSq() > 1e-12) kept.push([at, _here.lerp(_sum.normalize(), told).normalize().clone()]);
  }
  for (const [at, facing] of kept) body.turnNormal(at, facing);
}

/**
 * Builds the neck of a plain head. A look's `bandage` winds a band of cloth round it: true for linen, or its colour.
 *
 * @param {object} fig The figure being built (figure-body.js): `body` its builder, `skin` the colour of its skin, `neckAt` how far out that is at a height and an angle (neck-shape.js),
 *   `trunk` (figure-trunk.js) and `L` its look.
 */
export function plainNeck(fig) {
  const { body, skin, neckAt, trunk, L: look } = fig,
    bare = !!look.bare,
    trunks = new Map(),
    first = body.count,
    lies = [], // of each point, in the order they are laid: how far it lies on the trunk
    tagged = body.tagCol,
    laid = (point, a) => {
      const [, y] = point;
      onNeck(neckAt, point, a);
      let reach = Math.hypot(point[0], point[2] - MIDDLE),
        on = 0;
      const skull = sstep(BEHIND[0], BEHIND[1], fromFront(a));
      if (skull && y > SKULL[0][0]) reach = lerp(reach, Math.max(reach, skullAt(y)), skull);
      if (!bare) reach -= SUNK[2] * sstep(SUNK[0], SUNK[1], y);
      else if (y < trunk.neckY) {
        if (!trunks.has(y)) trunks.set(y, trunkRound(trunk, y));
        const own = trunks.get(y)(a) - LIES,
          near = Math.max(0, 1 - Math.abs(own - reach) / SOFT);
        on = sstep(MEETS[0], MEETS[1], (own - reach) / SOFT);
        reach = Math.max(own, reach) + (near * near * SOFT) / 4;
      }
      point[0] = Math.cos(a) * reach;
      point[2] = MIDDLE + Math.sin(a) * reach;
      lies.push(on);
    },
    // what a point follows as the head turns, by where it is
    follows = (y, a) => {
      const r = neckAt(y, a - Math.PI / 2),
        [head, chest] = neckFollow(
          Math.cos(a) * r * 1000,
          (y - HEAD_AT[0]) * 1000,
          (MIDDLE + Math.sin(a) * r - HEAD_AT[1]) * 1000,
          _follows,
        );
      _bones[0] = chest > 0 ? CHEST : HEAD;
      _bones[2] = chest > 0 ? chest : head;
      return _bones;
    },
    ringOf = (y, colour, off) => [y, 0.06, 0.06, 0, MIDDLE, colour, HEAD, NECK, 1, off];
  body.tagCol = null; // the rings are shaded, so the builder cannot tell them for skin by their colour
  body.tv = 1;
  loft(
    body,
    0,
    0,
    0,
    [...(bare ? SHOULDERS : []), ...RINGS].map((y, i) => {
      const ring = ringOf(y, skin, 0);
      ring.fine = i % 2 === 1;
      return ring;
    }),
    SIDES,
    {
      joined: true,
      lay: laid,
      sk: follows,
      // the jaw's shadow lies on the throat below it; behind, only the hollow of the nape is a little darker
      tint: (p, a) => {
        const at = fromFront(a),
          on = lies.at(-1),
          own =
            lerp(lerp(1, 0.66, sstep(...UNDER_JAW, p[1])), 1, sstep(1.5, 2.3, at)) -
            0.05 * Math.exp(-(((at - Math.PI) / 0.3) ** 2)) * sstep(1.54, 1.58, p[1]) * sstep(1.64, 1.6, p[1]);
        return on ? lerp(own, trunk.shade(p, a, p.slice(1)), on) : own;
      },
    },
  );
  body.tv = 0;
  body.tagCol = tagged;
  if (bare) faceAlike(body, fig.trunkAt, first, lies);
  if (look.bandage) {
    const cloth = C(look.bandage === true ? LINEN : look.bandage),
      rings = WOUND.map(([y, off]) => ringOf(y, cloth, off));
    loft(body, 0, 0, 0, rings, 20, { lay: (p, a, ring) => onNeck(neckAt, p, a, ring[9]), sk: follows });
  }
}
