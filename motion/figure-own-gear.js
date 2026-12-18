/**
 * A figure's own gear in its hands: a blade drawn for a fight and put away after it, kept through a fall, let fall by a dead
 * hand and taken up again on rising, and what a scene takes from it and gives back.
 * @module
 */
import { gripOn } from './figure-grip.js';

/** The scale of what is put away: too small to see, never zero. */
const STOWED = 0.001,
  // the poses a fighter is struck down into, blade in hand: wounded on the feet, on a knee, on the ground, dead
  STRUCK_DOWN = { slump: true, wounded: true, kneel: true, lie: true, prone: true, dead: true };

/**
 * The gear of a world's people in their hands (figure-arms.js holds it in each frame).
 * @param {object} options
 * @param {{endSlide: Function, followAct: Function}} options.blade - figure-blade-slide.js.
 * @param {function(object): THREE.Object3D} options.dropInto - What a dead hand's weapon falls into, to lie on the ground.
 * @returns {object} wornBlade(a, w, held, handsBusy): a frame of the blade worn put away; dropItem(a): lets what the hand holds
 *   fall, or takes it up again; gearGone(a): a frame of gear that was taken; takeGear(a), giveGear(a); ownGrip(a, left): the
 *   radius of what a hand holds of its own; gripOwn(a); showOpenFingers(bone, open).
 */
function createFigureOwnGear({ blade, dropInto }) {
  const { endSlide, followAct } = blade;
  // A blade comes out for a fight and goes back after it, in the hand or put away at once; drawn or put away by an act, it comes
  // out of its sheath along its length, or goes back in, as the hand takes it (figure-blade-slide.js).
  function wornBlade(a, w, held, handsBusy = false) {
    // a fighter struck down keeps the blade that was out in the fist, on a knee, on the ground and dead (dropItem lays it down
    // and gives it back on rising); only one who leaves the fight on their feet puts it away, and a blade carried bare (its hold's
    // `bare`) is never put away, though it is out of sight while both hands carry something. A blow struck or met brings the
    // blade out; a bystander's flinch from a fight beside them (fx_.shy) does not, so a blade put away stays put away.
    const kept = a.armed && STRUCK_DOWN[a.pose],
      armed =
        !handsBusy &&
        !a.gearTaken &&
        (held.bare || a.drawn || a.pose === 'guard' || a.pose === 'strike' || (!!w.blow && !w.blow.shy) || !!kept || w.seatBlade);
    if (armed !== a.armed) showBlade(a, held, armed);
    followAct(a);
  }
  // The blade in the hand, and the weapon worn put away, shown or hidden by size; the hand closes on the hilt as the blade comes
  // out, and opens as it goes back.
  function showBlade(a, held, out) {
    a.armed = out;
    const on = (out ? 1 : STOWED) * a.itemSize;
    a.itemR.scale.setScalar(on);
    a.sheath.scale.setScalar(out ? STOWED : 1);
    showOpenFingers(a.openR, !out);
    if (held.both) {
      a.itemL.scale.setScalar(on);
      showOpenFingers(a.openL, !out);
    }
    gripOwn(a);
  }
  // The open fingers of a hand whose weapon is put away show while it is, or while the hand has let it fall.
  function showOpenFingers(bone, open) {
    if (bone) bone.scale.setScalar(open ? 1 : STOWED);
  }
  // The radius of what a hand of actor a holds of its own just now: the hilt of a blade that is out, the bow that is up, the
  // staff, spear or cane it keeps; 0 for an empty hand, a weapon put away, and what a dead hand has let fall.
  function ownGrip(a, left) {
    const held = a.hold;
    if (!held || !held.r || a.drop || a.gearTaken) return 0;
    if (!held.both && !!held.left !== left && !(left && held.supportGrip && !a.mount && !a.def?.look.onearm)) return 0;
    return held.stow && !a.armed ? 0 : held.r;
  }
  // The hands of actor a close on what they hold of their own, or open: called when that changes (a blade drawn or put away, a
  // bow raised, a thing dropped).
  function gripOwn(a) {
    if (a.gripR) gripOn(a.gripR, ownGrip(a, false));
    if (a.gripL) gripOn(a.gripL, ownGrip(a, true));
  }
  // What a hand held falls when its owner dies and lies on the ground beside the body; when the figure rises again (on a knee, to
  // its feet, or a scene starts over), it is back in the hand as it was: a blade that was out is out again, the fingers round it.
  const DROPPED_AT = 0.75; // metres from the body
  function dropItem(a) {
    const it = a.itemR;
    endSlide(a);
    if (!a.drop) {
      a.drop = {
        parent: it.parent,
        p: it.position.clone(),
        q: it.quaternion.clone(),
        s: it.scale.clone(),
        open: a.openR ? a.openR.scale.x : 1,
      };
      dropInto(a).attach(it);
      gripOwn(a); // the dead hand opens
      showOpenFingers(a.openR, true);
      it.scale.setScalar(1);
      const side = a.seed > 0.5 ? 1 : -1,
        r = a.yaw + side * (1.1 + 0.6 * a.seed);
      it.position.set(
        a.group.position.x + Math.sin(r) * DROPPED_AT,
        a.group.position.y + 0.06,
        a.group.position.z + Math.cos(r) * DROPPED_AT,
      );
      it.rotation.set(0, a.yaw + 2.4 * a.seed, 0, 'YXZ'); // flat on the ground: what is held runs along its bone's z
    } else {
      const d = a.drop;
      it.visible = true; // taken up by another in a scene, it is its owner's again
      d.parent.add(it);
      it.position.copy(d.p);
      it.quaternion.copy(d.q);
      it.scale.copy(d.s);
      showOpenFingers(a.openR, d.open > STOWED);
      a.drop = null;
      gripOwn(a);
    }
  }
  // A figure's own gear (what its hands hold, what it wears put away, what its dead hand let fall) taken from it, and given back.
  function takeGear(a) {
    a.gearTaken = true;
    gripOwn(a);
  }
  function giveGear(a) {
    if (!a.gearTaken) return;
    a.gearTaken = false;
    if (a.sheath) a.sheath.scale.setScalar(1);
    if (a.drop && a.itemR) a.itemR.scale.setScalar(1);
    a.armed = undefined; // the blade's place, hand or sheath, is found again on the next frame
    gripOwn(a);
  }
  // What was taken from them (takeGear) is gone: from the hands, from the sheath, from the ground where a dead hand let it fall.
  function gearGone(a) {
    if (a.itemR) a.itemR.scale.setScalar(STOWED);
    if (a.itemL) a.itemL.scale.setScalar(STOWED);
    if (a.sheath) a.sheath.scale.setScalar(STOWED);
  }
  return { dropItem, gearGone, giveGear, gripOwn, ownGrip, showOpenFingers, takeGear, wornBlade };
}

export { STOWED as STOWED_SCALE, createFigureOwnGear };
