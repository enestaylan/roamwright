/**
 * How the hands of a figure lie as it is built: open, slack, flat, or closed on what each holds.
 *
 * @level part
 * @module
 */
import { HAND_L, HAND_R, ITEM_L, ITEM_R, OPEN_L, OPEN_R } from '../bodies/figure-bones.js';
import { bendingHands, slackPose } from '../../motion/people/figure-fingers.js';
import { C } from '../builder/primitives.js';
import { BOOKED, EARED, cradlePose, shutPose } from '../../motion/people/hand-grasp.js';

/**
 * The hands of a figure: for each its side, the bones it is on and how its fingers lie. A look may say how they lie where they never open
 * or shut (`hands.hold`, the left and the right): 'slack', 'cradle' with a telephone lying in it, 'listen' with one held to the ear, 'book' with a book by its upper edge, 'flat',
 * or closed on something of a radius (metres). An empty hand hangs slack, in its own way.
 * @param {object} fig - The figure being built (figure-body.js): its look `L`, the row of the `tool` it carries, its `joints` and its `seed`.
 * @returns {Array<{ s: number, palm: number, first?: number, pose: object }>} As hand-skin.js, placedHand, takes them.
 */
function handsOf(fig) {
  const { L: look, tool, hand } = fig,
    hold = tool?.hold,
    laid = {
      cradle: () => cradlePose(hand),
      listen: () => cradlePose(hand, EARED),
      book: () => cradlePose(hand, BOOKED),
      flat: () => hand.flat,
    },
    bends = bendingHands(look, hold, hand),
    out = [];
  for (const side of [-1, 1]) {
    if (look.handless || (side < 0 && look.onearm)) continue;
    const mine = hold && (hold.both || (side < 0 ? hold.left || hold.flat : !hold.left && !hold.flat)) ? hold : null,
      own = side < 0 ? HAND_L : HAND_R,
      first = side < 0 ? bends.left : bends.right,
      told = look.hands?.hold?.[side < 0 ? 0 : 1],
      slack = () => slackPose(hand, (((fig.seed * 0.317 + side * 0.23) % 1) + 1) % 1),
      shut = r => ({ way: Float32Array.from(shutPose(hand, r, 1, hand.shut).way) });
    if (first >= 0) out.push({ s: side, palm: own, first, pose: hand.bind });
    else if (told !== undefined) out.push({ s: side, palm: own, pose: told === 'slack' ? slack() : (laid[told]?.() ?? shut(told)) });
    else if (mine && mine.r && mine.stow) {
      out.push(
        { s: side, palm: side < 0 ? ITEM_L : ITEM_R, pose: shut(mine.r) },
        { s: side, palm: side < 0 ? OPEN_L : OPEN_R, pose: slack() },
      );
    } else if (mine && mine.r) out.push({ s: side, palm: own, pose: shut(mine.r) });
    else if (side > 0 && look.fist) out.push({ s: side, palm: own, pose: shut(look.fist) });
    else out.push({ s: side, palm: own, pose: mine && mine.flat ? hand.flat : slack() });
  }
  return out;
}

/**
 * The skin a figure's hands begin with, which may be another than the rest of theirs: a look's `hands: { skin: 0xrrggbb }`.
 * @param {object} fig The figure being built.
 * @param {number[]} skin The arm's, linear.
 * @returns {number[]} One of a crowd has the crowd's marker still, and is dyed where the crowd is welded (`stainHands`).
 */
const handGround = (fig, skin) => (fig.L.hands?.skin === undefined || fig.L.dyed || fig.L.ofCrowd ? skin : C(fig.L.hands.skin));

/**
 * Notes which points of a body of a crowd are its hands' own color (figure-body.js, `handSkin`): the other skin takes its wearer's.
 * @param {object} fig The figure being built, whose hands are written.
 * @param {number} from The first point of them.
 */
function stainHands(fig, from) {
  const { L: look, body } = fig;
  if (look.hands?.skin !== undefined && (look.dyed || look.ofCrowd))
    fig.handSkin = { colour: C(look.hands.skin), from, to: body.count / 3 };
}

export { handGround, handsOf, stainHands };
