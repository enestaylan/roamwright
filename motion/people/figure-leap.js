/**
 * A leap down, by will: the knees gather, the legs drive, and the body goes the way of anything thrown, for as long as its height
 * takes. The feet come down first, and knees and hips give by as much as the speed asks before the figure stands up into its
 * next pose. From higher than legs can take (LIMIT) nobody lands so: that is a fall (motion/people/figure-fall.js).
 * Metres, seconds, radians.
 *
 * @level part
 * @module
 */
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { HIPS, SHANK, THIGH } from '../../geometry/bodies/figure-bones.js';
import { KeptPose, canFall } from './figure-fall-bones.js';
import { BODY_TERMINAL, GRAVITY, fallSeconds, fallSpeed } from '../physics/free-fall.js';

const GATHER = 0.26, // seconds the knees take to bend, and to drive
  GATHERED = 0.24, // figure units the hips sink meanwhile
  HOP = 1.1, // metres a second upward from an edge; standing people reach about 2.7 (Shaw and Hsu 1998, as Cross cites them)
  FASTEST = 7, // metres a second across: a wide gap is leapt higher, not faster
  OVER = 0.25, // metres a leap to a higher place clears it by
  DEEPEST = 0.5, // figure units the hips can sink over the feet,
  GIVES = 62, // and the metres a second squared legs take a landing up with (an estimate: some six times the weight)
  HOLDS = 0.1, // seconds at the bottom
  TAKES_OVER = 0.12,
  STANDS = 0.4;
const LEG = THIGH + SHANK;

/** One leap by will, or the whole-body flight of whoever has not a person's bones: off the ground, through the air, onto the feet. */
export class Leap {
  constructor(a) {
    this.a = a;
    this.kept = new KeptPose();
  }
  /**
   * Leaves the ground.
   *
   * @param {object} how Where to, how high and how long, or the blow that threw it.
   */
  begin(how) {
    const { a } = this,
      [x, z] = how.to ?? [a.x + Math.sin(a.yaw) * 0.8, a.z + Math.cos(a.yaw) * 0.8];
    this.how = how;
    this.legs = canFall(a);
    this.phase = how.start === 'leap' ? 'gather' : 'air'; // nobody gathers to be thrown
    this.t = 0;
    this.sinks = 0;
    this.from = [a.x, a.y, a.z];
    this.to = [x, how.ground(x, z), z];
    const drop = a.y - this.to[1],
      least = Math.hypot(x - a.x, z - a.z) / FASTEST; // seconds
    this.up =
      how.up ??
      Math.max(drop >= -0.05 ? HOP : Math.sqrt(2 * GRAVITY * (OVER - drop)), least > 0 ? (GRAVITY * least) / 2 - drop / least : 0);
    this.takes = fallSeconds(drop, BODY_TERMINAL, this.up);
    this.meets = fallSpeed(drop + (this.up * this.up) / (2 * GRAVITY));
    this.deep = clamp((this.meets * this.meets) / (2 * GIVES), 0.12, DEEPEST);
    this.gives = (2 * this.deep) / this.meets;
    this.turns = cycleDelta(a.yaw, Math.atan2(x - a.x, z - a.z), TAU);
    if (Math.hypot(x - a.x, z - a.z) < 0.2) this.turns = 0;
    this.yaw = a.yaw;
    if (this.legs) this.kept.keep(a);
    a.move = a.act = null;
    a.turn = NaN;
  }

  /**
   * Moves the leap on, and the figure with it.
   *
   * @param {number} dt Seconds.
   * @returns {boolean} Whether the leap still has the figure.
   */
  travel(dt) {
    const { a, from, to, how } = this;
    this.t += dt;
    if (this.phase === 'stands') return false;
    if (this.phase === 'lands' && (a.move || a.link)) {
      this.stand();
      return false;
    }
    a.move = null;
    if (this.phase === 'gather') {
      a.yaw = this.yaw + this.turns * sstep(0, GATHER, this.t);
      this.sinks = GATHERED * sstep(0, GATHER * 0.65, this.t) * (1 - 0.75 * sstep(GATHER * 0.7, GATHER, this.t));
      if (this.t >= GATHER) {
        this.phase = 'air';
        this.t -= GATHER;
      }
    }
    if (this.phase === 'air') {
      const k = Math.min(1, this.t / this.takes),
        t = Math.min(this.t, this.takes);
      a.x = lerp(from[0], to[0], k);
      a.z = lerp(from[2], to[2], k);
      a.y = Math.max(to[1], from[1] + this.up * t - 0.5 * GRAVITY * t * t);
      this.sinks = lerp(0.06, 0.1, k);
      if (k >= 1) {
        this.phase = 'lands';
        this.t -= this.takes;
        a.y = to[1];
        a.pose = how.outcome;
        a.support = null;
        a.awake = a.forward = false;
        how.landed?.(a, { x: to[0], y: to[1], z: to[2], speed: this.meets, wet: false });
      }
    }
    if (this.phase === 'lands') {
      const { gives, deep, t } = this,
        up = 0.35 + 0.5 * deep,
        g = Math.min(1, t / gives);
      this.sinks = lerp(0.1, deep, 1 - (1 - g) * (1 - g)) * (1 - 0.7 * sstep(gives + HOLDS, gives + HOLDS + up, t));
      if (t >= gives + HOLDS + up) this.stand();
    }
    a.px = a.x;
    a.pz = a.z;
    a.fixY = a.y;
    a.speed = a.spin = a.fwd = a.side = 0;
    return true;
  }

  /** The height the figure is held at once it is down, or null: the ground's own. */
  get standsAt() {
    return this.how.y ?? null;
  }

  /** Ends the leap: the figure stands where it came down. */
  stand() {
    const { a } = this;
    this.phase = 'stands';
    this.t = 0;
    if (this.legs) this.kept.keep(a);
    a.fixY = this.standsAt;
    a.feet = null;
    a.settled = false;
    a.hip = NaN;
  }

  // A beast goes nose up and comes down nose first, on its own legs' pose.
  pitch() {
    const { a, up, takes } = this;
    if (this.phase === 'air') {
      const over = sstep(0, 0.1, this.t) * (1 - sstep(takes - 0.08, takes, this.t));
      a.group.rotateX(clamp((GRAVITY * this.t - up) / 9, -0.5, 0.6) * over);
    }
    if (this.phase === 'stands') a.falls = null;
  }

  /** Poses the figure for the moment of the leap it is in; call it after the figure's own pose. */
  pose() {
    const { a } = this;
    if (!this.legs) {
      this.pitch();
      return;
    }
    if (this.phase === 'stands') {
      this.kept.blend(a, sstep(0, STANDS, this.t));
      if (this.t >= STANDS) a.falls = null;
      return;
    }
    // hips over the feet, as far down as the knees have given
    const reach = LEG - clamp(this.sinks, 0.005, DEEPEST),
      thigh = Math.acos((THIGH * THIGH + reach * reach - SHANK * SHANK) / (2 * THIGH * reach)),
      knee = Math.PI - Math.acos((THIGH * THIGH + SHANK * SHANK - reach * reach) / (2 * THIGH * SHANK)),
      aloft = this.phase === 'air' ? sstep(0, 0.12, this.t) * (1 - sstep(this.takes - 0.12, this.takes, this.t)) : 0,
      down = this.sinks / DEEPEST,
      lean = 0.95 * down * (1 - aloft) + 0.12 * aloft,
      size = a.group.scale.y,
      { group } = a;
    group.position.set(a.x, a.y - this.sinks * size, a.z);
    group.rotation.set(0, a.yaw, 0, 'YXZ');
    a.root.position.set(0, 0, -0.16 * down);
    a.root.rotation.set(0, 0, 0);
    a.pelvis?.rotation.set(0, 0, 0);
    a.legL.position.set(-a.lx, HIPS, 0);
    a.legR.position.set(a.lx, HIPS, 0);
    const back = 0.16 * down; // the hips go back over the heels, and the thighs reach forward by as much
    a.legL.rotation.set(-thigh - back - 0.22 * aloft, 0, -0.06 - 0.1 * down);
    a.legR.rotation.set(-thigh - back + 0.2 * aloft, 0, 0.06 + 0.1 * down);
    a.shinL.rotation.set(knee + 0.25 * aloft, 0, 0);
    a.shinR.rotation.set(knee + 0.3 * aloft, 0, 0);
    a.footL.rotation.set(thigh - knee + back + 0.45 * aloft, 0, 0);
    a.footR.rotation.set(thigh - knee + back + 0.5 * aloft, 0, 0);
    a.chest.rotation.set(lean, 0, 0);
    a.head.rotation.set(-0.7 * lean + 0.2 * aloft, 0, 0);
    // the arms swing back as it gathers, up and out in the air, forward and down as it lands
    const gathers = this.phase === 'gather' ? Math.sin(Math.PI * clamp(this.t / GATHER, 0, 1)) : 0,
      swing = 0.75 * gathers - 1.0 * aloft - (this.phase === 'lands' ? 1.1 * down : 0),
      out = 0.12 + 0.75 * aloft + 0.3 * down;
    a.armL.rotation.set(swing, 0, -out);
    a.armR.rotation.set(swing - 0.15 * aloft, 0, out);
    a.foreL.rotation.set(-0.35 - 0.3 * aloft, 0, 0);
    a.foreR.rotation.set(-0.4 - 0.25 * aloft, 0, 0);
    if (this.phase === 'gather') this.kept.blend(a, sstep(0, TAKES_OVER, this.t));
  }
}
