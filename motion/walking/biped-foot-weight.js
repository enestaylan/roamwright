/**
 * Which leg a biped's weight is on, and the rule that it goes there before the other foot lifts. A person who sets off, turns or
 * steps a foot home first brings the hips over the leg that is to bear; the foot comes off the ground only then: 0.3 s from the
 * first shift to the heel's rise in haste (Farinelli and others 2021, Frontiers in Human Neuroscience 15, 709780), and about
 * half a second at an easy pace, which is an estimate.
 *
 * It is kept with the feet (biped-stride.js): feet[24] is where the weight is, 1 all on the left leg and -1 on the right, and
 * feet[25] how fast it goes there.
 *
 * @level part
 * @module
 */
const AT = 24,
  SPEED = 25,
  STRIDES = 24, // how closely the weight follows a stride, a spring's rate a second,
  SHIFTS = 7.5, // how briskly it is brought over for a step,
  SETTLES = 3.6, // and how it goes from leg to leg at ease
  BORNE = 0.45, // how far it must be over one leg for the other foot to lift
  LEANS = 0.2; // and from how far over that leg is the one it goes on to bear on

/**
 * The rule of where a biped's weight goes, for one stride solver.
 * @returns {{ swings: Function, bearing: Function, settles: Function, wants: number, goes: Function }} Which foot lifts first,
 *   which leg bears, which standing foot may step home, where the weight should be for it (1 left, -1 right, 0 anywhere), and
 *   `goes(feet, to, striding, thrown, forStep, dt)`, which moves it on over a frame.
 */
export function createFootWeight() {
  // The leg that will bear for someone about to set off: the one that does already, or each person's own.
  const bearing = (feet, seed) => (Math.abs(feet[AT]) > LEANS ? Math.sign(feet[AT]) : seed > 0.5 ? -1 : 1);
  return {
    /** The foot that lifts first (0 the left, 1 the right). */
    swings: (feet, seed) => (bearing(feet, seed) > 0 ? 1 : 0),
    bearing,
    /**
     * The standing foot that may step home this frame, or -1: the one already in the air, or the further out of its place
     * (`offL`, `offR`, more than `from`) once the weight is on the other; at once for a body that is not `upright`, whose
     * legs do not bear it. `wants` is then where the weight should go.
     */
    settles(feet, offL, offR, from, upright) {
      const up = feet[4] > 1e-4 ? 0 : feet[5] > 1e-4 ? 1 : -1,
        next = up >= 0 ? up : Math.max(offL, offR) > from ? (offL >= offR ? 0 : 1) : -1;
      const lands = up >= 0 && (up ? offR : offL) <= from; // over its place and coming down on it: the weight may follow
      this.wants = next < 0 || lands ? 0 : next ? 1 : -1;
      return up >= 0 || !upright || feet[AT] * this.wants > BORNE ? next : -1;
    },
    wants: 0,
    /**
     * Brings the weight on towards `to` over a frame: with a stride (`striding`), for a step, or at ease; or as
     * briskly as whatever its owner is doing throws it over (`thrown`, a rate a second).
     */
    goes(feet, to, striding, thrown, forStep, dt) {
      const rate = striding ? STRIDES : thrown || (forStep ? SHIFTS : SETTLES),
        off = feet[AT] - to,
        on = (feet[SPEED] + rate * off) * dt,
        kept = Math.exp(-rate * dt); // a spring that never overshoots, worked out exactly: the same at any frame rate
      feet[SPEED] = (feet[SPEED] - rate * on) * kept;
      return (feet[AT] = to + (off + on) * kept);
    },
  };
}
