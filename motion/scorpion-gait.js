import { bindPlantedLimb, stepPlantedLimb } from './planted-limb.js';

/** Bind an eight-legged crawler's alternating footfalls, palps and raised tail to its skeleton. */
export function scorpionGait({ legs, palps, tail }, bones) {
  const feet = legs.map(({ name, root, knee, toe, phase }) => ({
    place: bindPlantedLimb(root, knee, toe, [bones[name], bones[name + 'Knee'], bones[name + 'Toe']]),
    phase,
  }));
  const claws = palps.map(({ name, side }) => ({ base: bones[name], finger: bones[name + 'Finger'], side }));
  const links = tail.map((_, i) => bones['tail' + i]);
  let cycle = 0,
    threat = 0;
  return function step(dt, distance, strike, fold = 0) {
    cycle = (cycle + distance / 0.23) % 1;
    threat += (strike - threat) * Math.min(1, dt * 12);
    for (const foot of feet)
      stepPlantedLimb(
        foot.place,
        cycle + foot.phase,
        Math.min(0.23, (distance / Math.max(dt, 0.001)) * 0.45),
        0.66,
        Math.min(0.046, (distance / Math.max(dt, 0.001)) * 0.08),
      );
    for (const claw of claws) {
      claw.base.rotation.y = claw.side * (0.14 * threat - 0.26 * fold);
      claw.base.rotation.x = -0.17 * threat;
      claw.finger.rotation.y = claw.side * (0.16 - 0.36 * threat);
    }
    for (let i = 0; i < links.length; i++) links[i].rotation.x = threat * (i < 2 ? 0.29 : 0.1);
  };
}
