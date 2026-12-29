/**
 * Limbs that ease from where they are. A pose, a gesture, an act, a grip or a link each put a figure's joints straight to where
 * they want them, and where one takes over from another (a gesture dropped as the body sits, a carrier's arms let go) a limb
 * would be somewhere else from one frame to the next. Here the finished figure is compared with the frame before: a joint
 * that has suddenly turned goes after its pose over some tenths of a second, and gathers its speed as a limb does. A body another takes up or lets
 * go comes to its new place in the same way.
 *
 * A blow or a throw is as quick as its frames have it and is left as it is. Over a cut of the camera nothing is eased: the new shot shows
 * each body as it now stands.
 *
 * ```js
 * const limbs = createLimbEase();
 * limbs.begin(dt); // before the poses of a frame
 * ```
 *
 * @level part
 * @need arms and legs that never snap when somebody is told to do something else
 * @module
 */
import { Quaternion, Vector3 } from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { acrossOf } from './body-side.js';
import { gatherSpeed } from './action-dynamics.js';

/** What counts as sudden, and how long it takes to die away: radians, metres and seconds. */
const LIMB_EASE = Object.freeze({
  turn: 0.25, // a joint that turns more than this in a frame
  pace: 15, // and faster than this, a second (a long frame shows more of a turn)
  calm: 2.2, // what a joint of the upper body turns in a second that is sudden in one at no blow or throw: a hand would set off at 1.5 m/s
  handed: 0.12, // an arm that turns more than this in the frame in which its pose, its seat or its gesture changes has been handed over,
  handover: 0.4, // and takes this long to its new place
  fastest: 36, // the most a joint turns in a second, however it gathered: a hilt that passes the shoulder would throw the elbow over
  gathered: 0.35, // and that turned less than this share of it the frame before
  least: 0.25, // an ease's seconds at the least
  perTurn: 0.12, // and what each radian adds to them
  shift: 0.12, // metres a body goes at once as it is taken up or let go
  farthest: 3, // and beyond which it was set down elsewhere
  shiftFor: 0.5,
  setDown: 1.6, // metres in a frame, or more than any mount goes in it, by which a body on its own was set down elsewhere, and begins anew
  sinks: 0.2, // metres the hips go at once from their place over the body's own (a rider struck from the saddle, a crawler rising)
  cutMove: 1.5, // metres and radians the camera goes in a frame when it cuts
  cutTurn: 0.26,
  afterCut: 0.1, // seconds after a cut in which bodies are still set where the shot has them
});
const JOINTS = [
  'root',
  'pelvis',
  'armL',
  'foreL',
  'handL',
  'armR',
  'foreR',
  'handR',
  'legL',
  'shinL',
  'footL',
  'legR',
  'shinR',
  'footR',
  'chest',
  'head',
];
const ARMS = new Set(['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR']);
const LEGS = new Set(['legL', 'shinL', 'footL', 'legR', 'shinR', 'footR']); // which a stride moves by what the feet do: eased, they would drag them over the ground

const SQUATS = 0.5, // figure units over the ground under which the hips of someone standing are down
  SETTLES = 6, // how stiff the spring of an ease is for each second of it: by then it is within a fiftieth of its place
  THERE = 0.002; // radians from its pose at which a joint is given back to it

const _turn = new Quaternion(),
  _goes = new Vector3(),
  _shift = new Vector3();

/** The turn that leads from one attitude to another, as an axis as long as its angle (radians). */
function turnBetween(from, to, out) {
  _turn.copy(from).invert().premultiply(to);
  const sign = _turn.w < 0 ? -1 : 1,
    sine = Math.hypot(_turn.x, _turn.y, _turn.z),
    length = sine > 1e-9 ? (2 * sign * Math.atan2(sine, Math.abs(_turn.w))) / sine : 2 * sign;
  return out.set(_turn.x, _turn.y, _turn.z).multiplyScalar(length);
}
/** Turns `rotation` by such a turn, taken `times` over. */
function turnBy(rotation, turn, times) {
  const angle = turn.length() * times,
    share = angle ? Math.sin(angle / 2) / turn.length() : 0;
  return rotation.premultiply(_turn.set(turn.x * share, turn.y * share, turn.z * share, Math.cos(angle / 2)));
}

/** The angle between two turns, in radians. */
const apart = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b))));

// One joint's or body's turn: as its pose has it and as it was last shown. A joint put elsewhere goes on for one frame as it
// went, which shows how fast its new pose moves; from then on it goes after that pose, wherever that goes, and gathers its speed.
class Eased {
  constructor(joint, leg = false, arm = false, quick = false) {
    this.quick = quick; // the legs, and the head, which goes ahead of the body into a turn
    this.joint = joint;
    this.leg = leg;
    this.arm = arm;
    this.own = joint.quaternion.clone();
    this.angles = joint.rotation.clone(); // the pose's own angles: a turn read back from a quaternion may name them otherwise
    this.shown = joint.quaternion.clone();
    this.left = joint.quaternion.clone(); // as it was left at the end of the frame, by whatever turned it last
    this.rate = new Vector3(); // how it was seen to turn, radians a second
    this.ownRate = new Vector3(); // and how its pose turned it
    this.off = new Vector3(); // the turn from its pose to where it is shown
    this.turned = 0;
    this.t = 0;
    this.span = 0; // seconds the ease lasts, 0 while there is none
  }
  seed() {
    this.left.copy(this.shown.copy(this.joint.quaternion));
    this.own.copy(this.joint.quaternion);
    this.rate.set(0, 0, 0);
    this.turned = this.span = 0;
  }
  start(span) {
    this.span = span;
    this.t = 0;
  }
  // Puts the joint as its pose left it, unless something else has turned it since it was shown.
  restore() {
    if (this.joint.quaternion.equals(this.left)) this.joint.rotation.copy(this.angles);
  }
  // Reads where the pose has the joint now, and gives how far that is from the frame before.
  read(dt) {
    const { joint, own, ownRate } = this,
      turned = turnBetween(own, joint.quaternion, ownRate).length();
    ownRate.divideScalar(dt || 1);
    own.copy(joint.quaternion);
    return turned;
  }
  // (`strides`: a leg whose foot has its place on the ground stays with its stride, and only what it is off by dies away)
  show(dt, strides = false) {
    const { joint, shown, rate, off } = this;
    if (this.span && dt > 0) {
      if (strides) {
        if (!this.t) turnBetween(this.own, shown, off);
        turnBy(joint.quaternion, off.multiplyScalar(Math.exp((-SETTLES / this.span) * dt)), 1);
        turnBetween(shown, joint.quaternion, rate).divideScalar(dt);
      } else {
        if (this.t > 0) this.follow(dt);
        joint.quaternion.copy(shown);
        turnBy(joint.quaternion, rate, dt);
        turnBetween(this.own, joint.quaternion, off);
      }
      this.t += dt;
      if (off.length() < THERE && this.t > dt) this.span = 0;
    } else {
      turnBetween(shown, joint.quaternion, rate).divideScalar(dt || 1);
      off.set(0, 0, 0);
    }
    this.left.copy(shown.copy(joint.quaternion));
  }
  // The speed it goes on with: that of a critically damped spring from where it is to where its pose will be, which it may gather
  // only as fast as the speed it has lets it. Past its time the spring stiffens, so that it catches a pose that never rests.
  follow(dt) {
    const { rate, ownRate, off, span } = this,
      stiff = (SETTLES / span) * Math.max(1, this.t / span),
      fades = Math.exp(-stiff * dt);
    _goes.copy(rate).sub(ownRate).addScaledVector(off, stiff); // what the spring's speed and its stretch come to
    _goes.multiplyScalar(dt).add(off).multiplyScalar(fades); // how far off it would be after the frame
    turnBetween(this.own, this.shown, off); // and how far off it is if it stays
    _goes.sub(off).divideScalar(dt).sub(rate).divideScalar(dt); // so this is the pull that takes it there
    const pull = _goes.length(),
      speed = rate.length();
    if (pull > 0) rate.addScaledVector(_goes, (gatherSpeed(pull, _goes.dot(rate) < 0 ? -speed : speed, dt) / pull) * dt);
  }
}

// The hips' place over the body's own, eased in the same way. Where the body's own place changes under hips that stay (a fall
// or a getting up that is over hands them from the one to the other) there is nothing to ease.
class EasedPlace {
  constructor(joint, actor) {
    this.joint = joint;
    this.group = actor.group;
    this.across = acrossOf(actor);
    this.world = new Vector3(); // where they were in the frame before
    this.posed = joint.position.clone();
    this.own = joint.position.clone();
    this.shown = joint.position.clone();
    this.lack = new Vector3();
    this.went = 0;
    this.t = 0;
    this.span = 0;
  }
  seed() {
    this.own.copy(this.joint.position);
    this.shown.copy(this.joint.position);
    this.went = this.span = 0;
    this.placed(this.world);
  }
  placed(out) {
    const { position, quaternion, scale } = this.group;
    out.copy(this.joint.position).multiply(scale).x *= this.across;
    return out.applyQuaternion(quaternion).add(position);
  }
  restore() {
    if (this.joint.position.equals(this.shown)) this.joint.position.copy(this.posed);
  }
  ease(dt, at) {
    const { position } = this.joint,
      went = position.distanceTo(this.own);
    this.own.copy(position);
    const sudden = Math.max(at.sinks, 4 * dt);
    if (went > sudden && this.went < went * at.gathered && this.placed(_shift).distanceTo(this.world) > sudden) {
      this.lack.copy(this.shown).sub(position);
      this.t = 0;
      this.span = at.least + 0.25 * this.lack.length();
    }
    this.went = went;
    if (this.span) {
      this.t += dt;
      if (this.t >= this.span) this.span = 0;
      else position.addScaledVector(this.lack, 1 - sstep(0, this.span, this.t));
    }
    this.shown.copy(position);
    this.placed(this.world);
  }
}

/** Whether an actor is at a blow or a throw, whose arms are as quick as they are. */
const strikes = ({ act, fx_ }) => !!(act?.A?.blow || act?.A?.hurls || fx_?.busy);

class Body {
  constructor(actor) {
    this.group = actor.group;
    this.arm = actor.armL;
    this.joints = JOINTS.flatMap(name =>
      actor[name]?.quaternion ? [new Eased(actor[name], LEGS.has(name), ARMS.has(name), LEGS.has(name) || name === 'head')] : [],
    );
    this.root = new Eased(actor.group);
    this.hips = actor.root ? new EasedPlace(actor.root, actor) : null;
    this.at = new Vector3(); // where the pose has the body, where it was shown, and what it lacks
    this.shownAt = new Vector3();
    this.lackAt = new Vector3();
    this.link = null;
    this.pose = this.support = null; // what had its arms in the frame before
    this.gesturing = false;
    this.frame = -1;
  }
  seed(actor) {
    for (const joint of this.joints) joint.seed();
    this.root.seed();
    this.hips?.seed();
    this.shownAt.copy(actor.group.position);
    this.link = actor.link ?? null;
    this.handedOver(actor);
  }
  // Whether its arms have passed from one keeping to another since the frame before.
  handedOver({ pose, support, gesturing }) {
    const changed = pose !== this.pose || support !== this.support || gesturing !== this.gesturing;
    this.pose = pose;
    this.support = support;
    this.gesturing = gesturing;
    return changed;
  }
  // A body set elsewhere since it was shown (its script put it there) stays where it was set.
  restore() {
    for (let i = 0; i < this.joints.length; i++) this.joints[i].restore();
    this.hips?.restore();
    if (!this.root.span) return;
    this.root.restore();
    if (this.group.position.equals(this.shownAt)) this.group.position.copy(this.at);
  }
}

/**
 * Eases the limbs of a world's people, and the bodies taken up and let go.
 *
 * @param {object} options
 * @param {{ position: { x: number, y: number, z: number }, quaternion?: Quaternion }} options.camera The view, for its cuts.
 * @param {Partial<typeof LIMB_EASE>} [options.limits]
 * @returns {{ begin: (dt: number) => void, posed: (actor: object) => void, ease: (actor: object, dt: number) => void, leave: (actor: object) => void }}
 *   `begin` once a frame before anything is moved or posed, which puts the joints as their poses left them; `posed` for each figure
 *   shown, once its pose and its links have set it and before a hand is guided further; and `ease` for each
 *   figure shown, after all that turns its joints, and `leave` after what still bends them round the things about it. A figure passed over for a frame begins anew. Nothing is allocated after a
 *   figure's first frame.
 */
function createLimbEase({ camera, limits } = {}) {
  const at = { ...LIMB_EASE, ...limits },
    bodies = new WeakMap(),
    shown = [], // the bodies eased in the frame before
    eye = new Vector3(NaN, 0, 0),
    facing = new Quaternion();
  let frame = 0,
    sinceCut = Infinity;

  function begin(dt) {
    for (let i = 0; i < shown.length; i++) shown[i].restore();
    shown.length = 0;
    frame++;
    sinceCut += dt;
    if (!camera) return;
    const { position, quaternion } = camera;
    if (Math.hypot(position.x - eye.x, position.y - eye.y, position.z - eye.z) > at.cutMove || (quaternion && apart(quaternion, facing) > at.cutTurn)) sinceCut = 0; // prettier-ignore
    eye.set(position.x, position.y, position.z);
    if (quaternion) facing.copy(quaternion);
  }

  function bodyOf(actor) {
    let body = bodies.get(actor);
    if (!body || body.arm !== actor.armL || body.group !== actor.group) bodies.set(actor, (body = new Body(actor)));
    return body;
  }
  // A pose sets the angles it knows of and leaves the others, so what turns a joint after it must not be there at the next one.
  function posed(actor) {
    const body = bodyOf(actor);
    for (let i = 0; i < body.joints.length; i++) body.joints[i].angles.copy(body.joints[i].joint.rotation);
    body.root.angles.copy(actor.group.rotation);
    body.hips?.posed.copy(actor.root.position);
  }

  function ease(actor, dt) {
    const body = bodyOf(actor);
    const goesOn = body.frame === frame - 1 && sinceCut > at.afterCut;
    body.frame = frame;
    shown.push(body);
    // a body that falls is moved by its weight, and as suddenly as the ground stops it; one that somebody takes up is eased into their hold
    if (
      !goesOn ||
      (actor.falls && !actor.link) ||
      (body.link === (actor.link ?? null) &&
        !(actor.link && body.root.span) &&
        body.shownAt.distanceTo(body.group.position) > Math.max(at.setDown, 40 * dt))
    )
      return body.seed(actor);

    const sudden = Math.max(at.turn, at.pace * dt),
      calm = strikes(actor) ? sudden : at.calm * dt,
      handed = body.handedOver(actor),
      // hips as low as in a crouch: the legs follow the seat, where they otherwise go by what the feet do
      stands = actor.striding || (actor.afoot && (!!actor.move || !(actor.hip < SQUATS)));
    for (let i = 0; i < body.joints.length; i++) {
      const joint = body.joints[i],
        turned = joint.read(dt),
        strides = joint.leg && stands,
        // a leg somebody stands on swings round at once where their seat passes over its foot, over two frames as over one
        swings = joint.leg && actor.afoot && !strikes(actor) && turned > sudden;
      const passes = handed && joint.arm && turned > at.handed,
        flies = turned > Math.max(sudden, at.fastest * dt);
      if (!strides && (flies || passes || swings || (turned > (joint.quick ? sudden : calm) && joint.turned < turned * at.gathered)))
        joint.start(Math.max(passes ? at.handover : 0, at.least + at.perTurn * apart(joint.own, joint.shown)));
      joint.turned = turned;
      joint.show(dt, strides);
    }
    body.hips?.ease(dt, at);
    easeRoot(actor, body, dt);
  }

  // The figure as the frame shows it: what bent its joints after their ease is taken back before the next pose.
  function leave(actor) {
    const { joints } = bodyOf(actor);
    for (let i = 0; i < joints.length; i++) joints[i].left.copy(joints[i].joint.quaternion);
  }

  function easeRoot(actor, body, dt) {
    const { root, group } = body,
      link = actor.link ?? null,
      turned = root.read(dt);
    if (link !== body.link) {
      body.link = link;
      const far = _shift.copy(body.shownAt).sub(group.position).length();
      if (far < at.farthest && (far > at.shift || turned > at.turn)) {
        root.start(at.shiftFor);
        body.lackAt.copy(_shift);
      }
    }
    body.at.copy(group.position);
    root.show(dt);
    if (root.span) group.position.addScaledVector(body.lackAt, 1 - sstep(0, root.span, root.t));
    body.shownAt.copy(group.position);
  }

  return { begin, ease, leave, posed };
}

export { LIMB_EASE, createLimbEase };
