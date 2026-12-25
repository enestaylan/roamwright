/**
 * Chains, link by link: where each link of one lies from its one end to its other, every other one turned on its side, for an instanced mesh of one
 * link. A wall of irons, a well's chain and a drawbridge's are a few lines and one draw.
 *
 * ```js
 * import { InstancedMesh, MeshStandardMaterial } from 'three';
 * import { chainLinks, linkShape } from 'roamwright/geometry/chain-links.js';
 *
 * const places = chainLinks([0, 2, 0], [0.3, 0.6, 0.1], { slack: 0.05 });
 * const chain = new InstancedMesh(linkShape(), new MeshStandardMaterial(), places.length);
 * places.forEach((place, i) => chain.setMatrixAt(i, place));
 * ```
 *
 * @level part
 * @need a chain from a wall to a wrist, over a well or under a lamp
 * @module
 */
import { Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three';
import { inFrame } from './assemble.js';
import { placedPart } from './placed-part.js';
import { TRS } from './primitives.js';
import { paint } from './stuff.js';

const UP = new Vector3(0, 1, 0),
  OUT = new Vector3(0, 0, 1),
  QUARTER = Math.PI / 2;

/**
 * One link, or a ring: a loop one metre from its middle to the middle of its bar, open toward +z.
 * @param {number} [bar=0.226] How thick its bar is, as a share of that metre.
 * @returns {TorusGeometry} A new one.
 */
export const linkShape = (bar = 0.226) => new TorusGeometry(1, bar, 5, 10);

/**
 * Where a ring lies: a shackle round a wrist, or what a chain is made fast to.
 * @param {number[]} at Its middle, metres.
 * @param {number[]} way What goes through it, as a direction.
 * @param {number} round From its middle to the middle of its bar, metres.
 * @param {number} [broad] How broad its band is, over a bar as thick as it is round; left out, as thick.
 * @returns {Matrix4} For a `linkShape`.
 */
export const ringAt = (at, way, round, broad = round) =>
  new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromUnitVectors(OUT, new Vector3(...way).normalize()),
    new Vector3(round, round, broad),
  );

/**
 * Where the links of a chain lie.
 * @param {number[]} from Its one end, `[x, y, z]`, metres.
 * @param {number[]} to Its other end.
 * @param {object} [o]
 * @param {number} [o.pitch=0.092] From one link to the next, about: they are spread evenly.
 * @param {number} [o.wide=0.035] Half a link's breadth.
 * @param {number} [o.thick=0.042] How thick its bar is, over that breadth.
 * @param {number} [o.slack=0] How far its middle hangs under the straight line, metres.
 * @param {number} [o.turn=0.37] How far the first is turned about the chain, radians.
 * @returns {Matrix4[]} One for each link, for a `linkShape`; none at the two ends, which are rings of their own.
 */
export function chainLinks(from, to, { pitch = 0.092, wide = 0.035, thick = 0.042, slack = 0, turn = 0.37 } = {}) {
  const a = new Vector3(...from),
    b = new Vector3(...to),
    count = Math.max(2, Math.round((a.distanceTo(b) + (slack * slack * 8) / (3 * Math.max(0.01, a.distanceTo(b)))) / pitch)),
    at = share => new Vector3().lerpVectors(a, b, share).addScaledVector(UP, -4 * slack * share * (1 - share)),
    step = share => at(share + 0.5 / count).sub(at(share - 0.5 / count));
  return Array.from({ length: count - 1 }, (_, i) => {
    const share = (i + 1) / count,
      run = step(share),
      half = run.length() * 0.605;
    return new Matrix4().compose(
      at(share),
      new Quaternion().setFromUnitVectors(UP, run.normalize()).multiply(new Quaternion().setFromAxisAngle(UP, (i + 1) * QUARTER + turn)),
      new Vector3(wide, half, thick),
    );
  });
}

/** A ring of iron as a part of a house or a thing, upright and open to the front: a door's, a quay's, or one link for `chainLinks` to place. */
export const ironRing = placedPart(
  'ironRing',
  {
    round: [0.08, 0.002, 20, 'm'], // from its middle to the middle of its bar
    bar: [0.226, 0.01, 0.9], // its bar's thickness, as a share of that
    iron: [0x454540],
    stuff: ['trim'],
  },
  (into, own) => {
    inFrame(into, own, () => {
      into[own.stuff].add(linkShape(own.bar), paint(into, own.iron), TRS(0, 0, 0, own.round, own.round, own.round));
    });
    return {};
  },
);
