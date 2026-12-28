/**
 * A net of fire thrown over somebody or something by a power: strands of flame knotted into a mesh of diamonds, hung in rings from its foot to its
 * head and drawn in wherever a ring is told narrower, with tongues that lick from its knots. All of it flickers, and is drawn in three goes.
 *
 * ```js
 * import { createFireNet } from 'roamwright/rendering/effects/fire-net.js';
 *
 * const net = createFireNet([[0.05, 0.9], [0.9, 0.8], [1.6, 0.5], [1.9, 0.2]], { knots: 12 }); // over a man on his knees
 * scene.add(net.group);
 * net.update(1 / 60);
 * ```
 *
 * @level part
 * @need a net, a cage or a web of fire, thrown over somebody by a spell
 * @module
 */
import { AdditiveBlending, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { createHeldFlames } from './held-flames.js';

/**
 * How it looks. `knots` go round each ring, `ripple` is how far a ring stands out of the round, as a share of its radius, in so many `ripples`;
 * metres through a strand's glow (`thick`) and its bright heart (`heart`); the two colours; the tongues' height (`tongue`, metres) and breadth
 * (`wide`, as of `createHeldFlames`), spaced `every` knots apart from the second ring up; and how fast it flickers, radians a second.
 */
export const FIRE_NET = Object.freeze({
  knots: 14,
  ripple: 0.07,
  ripples: 3,
  thick: 0.034,
  heart: 0.015,
  color: 0xff6414,
  heartColor: 0xffe066,
  tongue: 0.34,
  wide: 1,
  every: 2,
  fast: 11.3,
  slow: 5.7,
});

const UP = new Vector3(0, 1, 0),
  SIDES = 6;

/** The strands of such a net by the places of their ends: each ring's hoop, and the crossed threads up to the next, whose knots stand half a knot on. */
function strandsOf(knot, rings, knots) {
  const strands = [];
  for (let ring = 0; ring < rings; ring++)
    for (let k = 0; k < knots; k++) {
      const from = knot(ring, k);
      strands.push([from, knot(ring, k + 1)]);
      if (ring + 1 < rings) strands.push([from, knot(ring + 1, k)], [from, knot(ring + 1, k + (ring % 2 ? 1 : -1))]);
    }
  return strands;
}

// All the strands at one thickness, in one draw.
function drawn(shape, strands, thick, material) {
  const mesh = new InstancedMesh(shape, material, strands.length),
    way = new Vector3(),
    middle = new Vector3(),
    size = new Vector3(),
    turn = new Quaternion(),
    place = new Matrix4();
  strands.forEach(([from, to], i) => {
    way.subVectors(to, from);
    const long = way.length();
    turn.setFromUnitVectors(UP, way.normalize());
    mesh.setMatrixAt(i, place.compose(middle.lerpVectors(from, to, 0.5), turn, size.set(thick, long, thick)));
  });
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Throws it.
 * @param {number[][]} rings From its foot to its head: `[height, radius]` of each, metres.
 * @param {Partial<typeof FIRE_NET>} [look]
 * @returns {{ group: Group, update: (dt: number) => void }} Its group, and what makes it flicker: called each frame with the seconds since the last.
 */
export function createFireNet(rings, look = {}) {
  const { knots, ripple, ripples, thick, heart, color, heartColor, tongue, wide, every, fast, slow } = { ...FIRE_NET, ...look };
  if (!Number.isInteger(every) || every < 1 || !Number.isInteger(knots) || knots < 3)
    throw new RangeError('A fire net needs at least three knots per ring and a positive whole spacing.');
  const knot = (ring, k) => {
      const [y, radius] = rings[ring],
        bearing = ((k + (ring % 2) / 2) / knots) * TAU,
        out = radius * (1 + ripple * Math.sin(bearing * ripples + ring));
      return new Vector3(Math.cos(bearing) * out, y, Math.sin(bearing) * out);
    },
    shape = new CylinderGeometry(0.5, 0.5, 1, SIDES, 1, true),
    strands = strandsOf(knot, rings.length, knots),
    glow = new MeshBasicMaterial({ color: new Color(color), transparent: true, blending: AdditiveBlending, depthWrite: false }),
    bright = new MeshBasicMaterial({ color: new Color(heartColor), transparent: true }),
    roots = [];
  for (let ring = 1; ring < rings.length; ring++)
    for (let k = 0; k < knots; k += every) roots.push({ ...knot(ring, k), high: tongue, wide });
  const flames = createHeldFlames(roots),
    group = new Group();
  group.add(drawn(shape, strands, thick, glow), drawn(shape, strands, heart, bright), flames.group);
  let t = 0;
  function update(dt) {
    t += dt;
    const pulse = 0.8 + 0.2 * Math.sin(t * fast) * Math.cos(t * slow);
    glow.opacity = 0.72 + 0.22 * pulse;
    bright.opacity = 0.85 + 0.14 * pulse;
    flames.update(dt);
  }
  update(0);
  return { group, update };
}
