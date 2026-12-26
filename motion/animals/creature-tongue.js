/**
 * A panting animal's tongue (geometry/animals/canine-tongue.js draws it): it slides out over the lower teeth, broadens as its blood comes, hangs down over the lip and
 * bobs with the quick shallow breath; and it is drawn in again before the mouth shuts.
 *
 * @level part
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { BONE, rememberBoneRest } from './quadruped-rig.js';

const OVER = 0.1, // how far it is raised to clear the teeth, as a share of its way out
  HANGS = 0.95, // how far its front is bent down over the lip, radians
  BOBS = 0.1, // and how much of that goes with each breath
  BROADENS = 0.55,
  THICKENS = 1.2, // it swells with blood: a hanging tongue is as thick as a finger is at its tip
  OPEN = [0.1, 0.22]; // how far the jaw must be open for it to come out, radians

/**
 * Puts out an animal's tongue, or draws it in.
 *
 * @param {object} rig Its rig; `tongue.out` is how far its root goes to the rim of the lip, [across, up, ahead] in the rig's own lengths. One without is left alone.
 * @param {number} out How far it lets it hang, 0 to 1.
 * @param {number} open How far its jaw is open, radians: the tongue is never caught between the teeth.
 * @param {number} breath -1 to 1, with each breath.
 */
function setTongue(rig, out, open, breath) {
  if (!rig.tongue) return;
  const bone = rig.bones[BONE.tongue],
    rest = rememberBoneRest(bone),
    { out: way } = rig.tongue,
    up = way[1],
    ahead = way[2],
    share = out * sstep(OPEN[0], OPEN[1], open),
    slide = share * (1 + 0.5 * BOBS * breath),
    over = OVER * sstep(0, 0.4, share);
  // out along the jaw, and over the teeth square to that
  bone.position.set(rest.x, rest.y + up * slide + ahead * over, rest.z + ahead * slide - up * over);
  bone.rotation.x = HANGS * share ** 1.5 * (1 + BOBS * breath);
  bone.scale.set(1 + BROADENS * share, 1 + THICKENS * share, 1);
}

export { setTongue };
