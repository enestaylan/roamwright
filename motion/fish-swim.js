/**
 * Advances a travelling lateral wave along the swimmer's spine. The head
 * steers into a turn first and the tail trails outside it. Phase is integrated
 * so changing speed cannot jump the tail from one side to the other.
 * @param {object} rig Holds ordered spine bones, jaw, phase and gape.
 * @param {number} dt Seconds elapsed.
 * @param {number} speed Forward speed in body lengths per second.
 * @param {number} turn Signed yaw rate in radians per second.
 * @param {number} feeding Jaw opening, from zero to one.
 * @param {number} [life=1] Motion remaining as the swimmer goes limp.
 */
export function swimFish(rig, dt, speed, turn, feeding, life = 1) {
  const drive = Math.min(1.5, Math.abs(speed));
  rig.phase = (rig.phase + dt * (1.7 + drive * 4) * life) % (Math.PI * 2);
  rig.gape += (feeding - rig.gape) * Math.min(1, dt * 5);
  const bend = Math.max(-0.32, Math.min(0.32, turn * 0.16));
  for (let i = 0; i < rig.spine.length; i++) {
    const u = i / (rig.spine.length - 1);
    rig.spine[i].rotation.y = life * ((0.015 + u * (0.075 + drive * 0.23)) * Math.sin(rig.phase - u * 3.8) - u * bend);
  }
  rig.jaw.rotation.x = 0.035 + 0.66 * rig.gape;
}
