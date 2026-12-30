/**
 * People killed where they stand or in the saddle: which way each goes down, and the fall that takes them there (motion/people/figure-fall.js) in place
 * of a pose they are laid into. A blow that folds the body brings it down forward over the wound, any other takes it back the
 * way the blow went; and nobody is sent into a wall while there is room on another side. Who lies down within a moment of a blow, a wound
 * or a slip, or out of a fighter's stance, goes down by the same fall, and lives.
 * No Three.js; metres, seconds and radians.
 *
 * ```js
 * const deaths = createStruckDown({ groundAt });
 * const isDown = isFalling(actor);
 * ```
 *
 * @level part
 * @need somebody killed by a blow, a shot or a fall from the saddle who goes down the right way
 * @module
 */

const ROOM = [0.55, 1.15], // metres along the way at which a body that goes down needs room,
  WIDE = 0.25, // and half as wide as that
  ASIDE = [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI], // radians off the way it would go, tried in this order
  OFF_GROUND = 0.12, // metres off the ground from which somebody stands on something the ground does not know (a deck, a roof)
  FOLDS_ASIDE = 0.5, // radians a body that folds forward goes to the side of the blow,
  BACK_ASIDE = 0.35, // and one that goes back
  UNSTEADY = 1.7, // seconds after a blow or a slip in which whoever is laid down has been felled by it,
  DRIVEN = 1.3; // and metres a second from which one who goes back is driven there
// Out of these nobody lies down by choice.
const FIGHTING = new Set(['guard', 'strike', 'cast', 'aim', 'shoot', 'restrain']);
// Who does not stand on their own legs does not fall from them.
const NOT_STANDING = new Set([
  'lie',
  'prone',
  'dead',
  'sit',
  'sittalk',
  'crawl',
  'swim',
  'climb',
  'fly',
  'suspended',
  'crucified',
  'embrace',
]);

/**
 * Whether a figure is in a fall or lies in the pose one gave it: who gets up again out of that pose can fall anew.
 * @param {object} a The figure.
 * @returns {boolean}
 */
export const isFalling = a => !!a.falls && a.falls.phase !== 'rises' && a.falls.phase !== 'lowers';

// Whether a move takes somebody backward faster than they would step
const isDriven = m => !!m?.back && Math.hypot(m.x1 - m.x0, m.z1 - m.z0) > DRIVEN * m.dur;

/**
 * Binds the deaths of a world's people to its ground, its walls and its falls.
 * @param {object} options
 * @param {function(object, object): boolean} [options.fall] The figures' own fall (figure-pose.js `fall`): `(figure, how)`,
 *   true when it takes the figure. Without it nobody falls, and both answers below are false.
 * @param {function(number, number, number): boolean} [options.collide] Whether a circle at (x, z) meets something solid.
 * @param {function(number, number): number} [options.groundAt] The ground's height at (x, z).
 * @param {function(object, object): void} [options.landed] Called as the trunk meets the ground: `(figure, { x, y, z, speed })`.
 * @returns {{ byBlow: function(object, number, number, boolean, number): boolean, byItself: function(object): boolean, wound: function(object): void, laidDown: function(object): boolean, watch: function(object, number): void }}
 *   `byBlow(figure, x, z, folds, side)` brings down whoever a blow along (x, z) has killed; `byItself(figure)` whoever simply dies;
 *   `laidDown(figure)` whoever is posed `lie` (onto the back, or the face where it lies `forward`) or `prone` (onto the face) off their
 *   feet within UNSTEADY seconds of an act that drives a body back (figure-acts.js `act.drives`), of being driven or thrown back, or of
 *   a wound told by `wound(figure)`, or out of a fighter's stance, as nobody lies down by choice then. Each answers whether a fall
 *   took them. `watch(figure, dt)` is told of every figure once a frame, after the others, to know how each stood before.
 */
export function createStruckDown({ fall = null, collide = () => false, groundAt = () => 0, landed = null }) {
  const stood = new WeakMap(),
    unsteady = new WeakMap(); // seconds each still has in which lying down is a fall

  // The way nearest to `angle` with room for a body.
  function wayWithRoom(a, angle) {
    for (const off of ASIDE) {
      const x = Math.sin(angle + off),
        z = Math.cos(angle + off);
      if (!ROOM.some(far => collide(a.x + far * x, a.z + far * z, WIDE))) return [x, z];
    }
    return [Math.sin(angle), Math.cos(angle)];
  }

  function goDown(a, start, angle, outcome = 'dead') {
    if (!fall || a.link || isFalling(a) || (!a.mount && NOT_STANDING.has(stood.get(a) ?? a.pose))) return false;
    const under = groundAt(a.x, a.z);
    return fall(a, {
      start,
      way: wayWithRoom(a, angle),
      y: !a.mount && Math.abs(under - a.y) > OFF_GROUND ? a.y : undefined,
      outcome,
      landed,
    });
  }

  return {
    wound: a => void unsteady.set(a, UNSTEADY),
    byBlow(a, x, z, folds, side) {
      const along = Math.atan2(x, z);
      return goDown(a, 'struck', folds ? along + Math.PI + FOLDS_ASIDE * side : along + BACK_ASIDE * side);
    },
    byItself(a) {
      const aside = ((a.seed ?? 0.5) - 0.5) * 1.2;
      return goDown(a, 'faint', a.yaw + aside + (a.forward ? 0 : Math.PI));
    },
    laidDown(a) {
      const was = stood.get(a);
      if (a.mount || was === a.pose || !(unsteady.get(a) > 0 || FIGHTING.has(was))) return false;
      const aside = ((a.seed ?? 0.5) - 0.5) * 0.8;
      return a.forward || a.pose === 'prone'
        ? goDown(a, 'push', a.yaw + aside, a.pose)
        : goDown(a, 'struck', a.yaw + Math.PI + aside, 'lie');
    },
    watch(a, dt = 0) {
      if (a.pose !== 'dead' && stood.get(a) !== a.pose) stood.set(a, a.pose);
      const left = unsteady.get(a) ?? 0;
      if ((a.act?.drives && a.act.t <= dt) || isDriven(a.move)) unsteady.set(a, UNSTEADY);
      else if (left > 0) unsteady.set(a, left - dt);
    },
  };
}
