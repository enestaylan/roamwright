/**
 * A known person's head as it is seen from farther off: the same sculpted head in a coarse net (far-face.js), moved by their own
 * traits and put into the body's one skin. Hair and beard are the skull's own points raised by as much as the hair stands off it,
 * so a head of hair costs no triangles; only what hangs from it does. No more triangles than the plain far head (figure-head.js).
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { CHEST, HEAD, NECK } from '../bodies/figure-bones.js';
import { browAt, facingAt, farNet, fill, fillNostril, jawAt, lidLoop, skinAt, twoBones } from './far-face.js';
import { farEarOf, farEye, lightEar } from './far-features.js';
import { hangBeard } from './far-beard.js';
import { ROOTED, SHADOWED, falls, hang, jawed, lockAt, parted, raisedAt, shellOver } from './far-hair.js';
import { scalp } from './hair-cuts.js';
import { HAIR_FAR, thinHair } from './hair-tags.js';
import { EYE } from './head-form.js';
import { outward } from './head-mesh-ease.js';

const SKIN = 1, // the body's tag of skin
  BROW_SEEN = 0.04, // the least of a brow that is more than skin,
  FROM = 0.1, // how thick hair must stand for a point to be raised with it
  LIT = 0.86, // the body's surface is laid on brighter than a near head's
  HIDDEN = 12, // how far above a helmet's rim the head goes on under it (millimetres)
  WHITE = [0.36, 0.33, 0.31];
const _n = [0, 0, 0],
  _b = [0, 0, 0],
  _s = [0, 0, 0];

// The triangles that reach below a height.
function openTo(height, mesh, index) {
  const corners = [];
  for (let t = 0; t < index.length; t += 3)
    if ([0, 1, 2].some(k => mesh.at[index[t + k] * 3 + 1] < height)) corners.push(index[t], index[t + 1], index[t + 2]);
  return corners;
}

/**
 * @param {import('../builder/builder.js').GB} body - The body's builder.
 * @param {import('./person-head.js').PersonLook} look
 * @param {import('./person-hair.js').HairLook} hair
 * @param {{ skin: function(number[], number[]): number[], hair: function(number[], number[]): number[], onBody: function(number[], number[]): number, heldOnBody: function(number, number): number[] }} set - Set a point of the
 *   head's millimetres in the figure: its flesh, and what grows on it; `onBody` and `heldOnBody` are neck-join.js's `facingAt` and `heldAt`.
 * @param {number} lod - 1, or 2 for the lightest.
 */
function buildFarHead(body, look, hair, set, lod) {
  const net = farNet(look, hair, lod),
    { mesh, count, warp, cut, grows, close, near, drawn } = net,
    at = new Float64Array(mesh.at.length),
    hairy = new Uint8Array(count),
    browLock = (hair.browColour ?? hair.colour).map(v => v * SHADOWED),
    tint = [];
  for (let i = 0; i < count; i++) {
    const point = [mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]],
      [, y, z] = point,
      thick = grows.thick[i],
      own = jawed(net, i) ? net.beardColour : net.hairColour,
      colour = skinAt(net, i);
    if (close) {
      const shade = Math.max(thick, net.roots?.(mesh.at[i * 3], y, z) ?? 0);
      tint.push(colour.map((v, k) => lerp(v, own[k] * SHADOWED, ROOTED * shade)));
    } else if (thick > FROM && !(jawed(net, i) && z > 62 && y > -80)) {
      // (the hair about the lips lies close: a shade of the skin)
      raisedAt(net, i, point);
      hairy[i] = 1;
      tint.push(lockAt(net, i));
    } else tint.push(colour.map((v, k) => lerp(v, thick ? own[k] * SHADOWED : v, thick)));
    at.set(warp(point, [0, 0, 0]), i * 3);
  }
  const out = outward(at, mesh.index),
    first = body.count / 3,
    { grown, bare: open } = close ? parted(mesh.index, grows.thick) : { grown: [], bare: mesh.index },
    // (a beard that hangs leaves the skin behind it to be looked at from under the lip)
    bare = net.roots ? mesh.index : open,
    // what a helmet hides is left out: a broad crown would come through it
    corners = look.under === undefined ? Array.from(bare) : openTo(look.under + HIDDEN, mesh, bare);
  let points = first;
  const add = (p, n, colour, tag = SKIN, bone = HEAD, other = bone, held = 1) => {
    (tag === SKIN ? set.skin : set.hair)(p, _s);
    body.tv = tag;
    // the foot of the neck is lit as the body it lies on, near by, where a seam would be seen
    const share = close && tag === SKIN ? set.onBody(_s, _b) : 0;
    if (share) {
      n = _b.map((v, k) => lerp(n[k], v, share));
      if (other === NECK) [bone, other, held] = set.heldOnBody(bone === CHEST ? -held : held, share);
    }
    body.raw(_s[0], _s[1], _s[2], n[0], n[1], n[2], colour[0] * LIT, colour[1] * LIT, colour[2] * LIT, bone, other, held);
    return points++ - first;
  };
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]];
    facingAt(net, out, i, _n, !!hairy[i]);
    // a brow is thin hair: what shows between it is its wearer's own skin
    const brow = net.softBrows && !hairy[i] ? browAt(net, i) : 0,
      [colour, tag] = brow > BROW_SEEN ? [browLock, thinHair(brow)] : [tint[i], hairy[i] ? HAIR_FAR : SKIN];
    add(at.subarray(i * 3, i * 3 + 3), _n, colour, tag, ...twoBones(jawAt(mesh, i), x, y, z));
    if (look.dyed && drawn && z > 0 && !hairy[i]) body.painted(drawn.at(Math.abs(x), y, z));
  }
  if (close) {
    const painted = look.dyed && drawn;
    shellOver(net, grown, {
      add,
      corners,
      paintAt: painted ? (x, y, z) => (z > 0 ? drawn.at(Math.abs(x), y, z) : 0) : null,
      painted: paint => body.painted(paint),
      // where no hair is left it is the face itself; a crowd's hair and skin are mixed as they are drawn (rendering/people/crowd-own-shader.js)
      colourAt: (i, lock, cover) => (look.dyed && cover ? lock : tint[i].map((v, k) => lerp(v, lock[k], cover))),
      bonesAt: twoBones,
    });
  }
  for (const side of [1, -1]) {
    const turned = (a, b, c) => (side > 0 ? corners.push(a, b, c) : corners.push(a, c, b)),
      lids = lidLoop(mesh);
    if (close) farEye(mesh, side, lids, { add, warp, turned, iris: look.iris, bone: HEAD, fine: near });
    else
      fill(mesh, side, lids, {
        add,
        warp,
        turned,
        at: [EYE.at[0], EYE.at[1], EYE.at[2] + EYE.ball],
        colour: look.iris.map(v => v * 0.2),
        // the white shows to either side, and the upper lid shades what is under it
        rim: ([x, y]) => {
          const aside = sstep(4, 11, Math.abs(x - EYE.at[0])),
            shade = sstep(6, -4, y - EYE.at[1]);
          return WHITE.map((v, k) => lerp(look.iris[k] * 0.3, v * lerp(0.5, 0.8, shade), aside));
        },
      });
    fillNostril(net, side, { add, warp, turned });
    const clipped = net.roots && cut?.faded?.(62, 10, 0) < 0.5; // over the ear
    if (look.ears === false || (cut && !clipped && (cut.full > 7 || (near && falls(cut, hair))) && scalp(62, 10, 0, cut) > FROM)) continue;
    if (near) farEarOf(side, { add, warp, turned, look, tag: SKIN, bone: HEAD });
    else lightEar(side, { add, warp, turned, look });
  }
  if (cut) for (const part of [cut, ...(cut.also ?? [])]) hang(part, hair, { add, warp, corners });
  if (look.under === undefined) hangBeard(hair, { add, warp, corners, colour: net.beardColour.map(v => v * SHADOWED) });
  body.triangles(first, Uint16Array.from(corners));
  body.tv = 0;
}

export { buildFarHead };
