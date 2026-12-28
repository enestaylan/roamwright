/**
 * What a two-legged walker's legs do in one frame, as its stride tells the rest of the body.
 *
 * @level part
 * @module
 */

/**
 * A step of nothing yet, for a stride to write over frame after frame.
 * @returns {object} Thigh and knee angles, how far the figure's origin rides above the ground, the measure of the stride the arms and
 *   trunk swing to, the hips' own turn (to the right is less) and list (the left side down is more), each sole's pitch against the
 *   trunk the legs are solved in (toes down is more), how far its toes bend up to stay on the ground, the roll both soles take on
 *   cross-slopes, plus pivot-step and slope-adaptation diagnostics.
 */
export function newStep() {
  return {
    lateralL: 0,
    lateralR: 0,
    thighL: 0,
    kneeL: 0,
    thighR: 0,
    kneeR: 0,
    rise: 0,
    swing: 0,
    arms: 0,
    elbows: 0,
    armReach: 0,
    sway: 1,
    nod: 0,
    go: 0,
    run: 0,
    bearing: 0,
    lean: 0,
    turn: 0,
    list: 0,
    soleL: 0,
    soleR: 0,
    toesL: 0,
    toesR: 0,
    roll: 0,
    turnStepPhase: 0,
    turnActive: 0,
    slopeLean: 0,
    kneeAbsorb: 0,
  };
}
