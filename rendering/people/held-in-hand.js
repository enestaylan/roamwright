/**
 * A thing put into somebody's hand, in its own size whatever theirs is, with the fingers closed on it: a paper cup, a telephone, or a thing of one's own that is round or
 * flat. It goes with the hand from then on; what the arm does with it is another's (motion/people/standing-hands.js), who takes what this gives back.
 *
 * ```js
 * import { holdInHand } from 'roamwright/rendering/people/held-in-hand.js';
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const friend = createPerson({ seed: 4, grip: true, leftGrip: true }), // fingers that bend
 *   coffee = holdInHand(friend, 'cup', { hand: 'right', sleeve: { color: 0x2f5a46 } });
 * coffee.name; // 'cup': for `createStandingHands` and `createTalk`, as `holds: { right: coffee }`
 * ```
 *
 * @level whole
 * @need somebody with a coffee, a telephone or a thing of mine in the hand
 * @module
 */
import * as THREE from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { HEAD_JOINT } from '../../geometry/bodies/figure-bones.js';
import { THING_COLOURS, pastimeThing } from '../../geometry/people/pastime-things.js';
import { cupHeld } from '../../geometry/props/paper-cup.js';
import { buildThing } from '../../geometry/props/thing-kinds.js';
import { CRADLED } from '../../motion/people/hand-grasp.js';
import { gripFlat, gripOn } from '../../motion/people/figure-grip.js';
import { GRASPS, hungOn } from '../../motion/people/pastime-grasps.js';

let shared = null;
// what is of paper and card, and what is of glass and metal
const materials = () =>
  (shared ??= {
    cup: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
    telephone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.1 }),
  });

// What each is made of: its shape, how it lies in the hand and how far its foot is under the hand's middle.
const MAKES = {
  cup(words) {
    const into = new GeometryBuilder(),
      { round, up, rim } = cupHeld(words);
    buildThing(into, 'paperCup', words);
    return { geometry: into.build(), round, up, rim };
  },
  telephone: ({ colour = THING_COLOURS.phone[0][0] }) => ({ geometry: pastimeThing('phone', [[colour]])[0], lies: CRADLED }),
};

// Where somebody's lips meet, on the figure as it is modelled.
function lipsOf({ parts, figure: { headSize = 1 } }) {
  const mouth = parts.head?.mouth,
    [x, y, z] = mouth ? [12, 13, 14].map(k => mouth.at.elements[k]) : [];
  return mouth && [x * headSize, HEAD_JOINT[1] + (y - HEAD_JOINT[1]) * headSize, HEAD_JOINT[2] + (z - HEAD_JOINT[2]) * headSize];
}

/**
 * Puts a thing into a hand.
 *
 * @param {import('./person.js').Person} person Whose hand it is, as `createPerson` gives them: it goes with their `figure`, in the size of their `group`. The fingers of a look with `grip` (the right) and `leftGrip` (the left) close on it.
 * @param {'cup' | 'telephone' | { name: string, object: THREE.Object3D, round?: number, up?: number, rim?: number[], lies?: object }} thing A paper cup, a telephone, or one of your own: `round`, half its thickness where it is held,
 *   and `up`, how far over its foot that is, metres, and `rim`, how far from there up and out the edge is that is drunk from; or for a flat one how it `lies` (hand-grasp.js).
 * @param {object} [options] `hand`, and any words of the thing: those of `paperCup` for a cup, `colour` for a telephone.
 * @param {'left' | 'right'} [options.hand='right'] Which hand of theirs.
 * @returns {{ name: string, hand: string, object: THREE.Object3D, thick: number, rim?: number[], lips?: number[], dispose: () => void }} `thick`: half its thickness, `rim` and where their `lips` are, in
 *   the figure's own metres.
 */
export function holdInHand(person, thing, { hand = 'right', ...words } = {}) {
  const { figure, group } = person,
    isStrong = (hand === 'right') === figure.rightHanded, // whose bones are on the side x > 0 of the figure as it is modelled
    wrist = isStrong ? figure.handR : figure.handL,
    grip = isStrong ? figure.gripR : figure.gripL,
    size = group.scale.y,
    name = typeof thing === 'string' ? thing : thing.name;
  if (typeof thing === 'string' && !MAKES[thing])
    throw new RangeError(`Nobody holds a "${thing}"; there are ${Object.keys(MAKES).join(', ')}, or one of your own`);
  const { geometry, object, round, up = 0, rim, lies } = typeof thing === 'string' ? MAKES[thing](words) : thing,
    held = object ?? new THREE.Mesh(geometry, materials()[thing]),
    thick = round ? round / size : 0,
    girth = wrist.scale.x || 1,
    m = hungOn(round ? { round: thick / girth } : { lies: lies ?? CRADLED, middle: GRASPS.phone.middle }),
    side = isStrong ? 1 : -1;
  const frame = new THREE.Matrix4().set(
    ...[m[0], side * m[3], side * m[6], side * m[9]],
    ...[side * m[1], m[4], m[7], m[10]],
    ...[side * m[2], m[5], m[8], m[11]],
    ...[0, 0, 0, 1],
  );
  held.traverse(one => {
    if (!one.isMesh) return;
    one.castShadow = one.receiveShadow = true;
    one.layers.enable(1);
  });
  const own = new THREE.Group();
  own.name = name;
  own.applyMatrix4(frame);
  own.scale.divideScalar(size * girth);
  held.position.y -= up;
  if (round) held.rotation.y += Math.PI; // the hole of a lid is on the side of whoever drinks
  own.add(held);
  wrist.add(own);
  if (grip && round) gripOn(grip, thick, true);
  else if (grip) gripFlat(grip, lies ?? CRADLED);
  return {
    ...{ name, hand, object: own, thick, rim: rim?.map(v => v / size), lips: rim && lipsOf(person) },
    dispose() {
      own.removeFromParent();
      geometry?.dispose();
      if (grip) gripOn(grip, 0);
    },
  };
}
