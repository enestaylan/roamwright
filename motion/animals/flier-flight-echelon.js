/**
 * Orbiting echelon flight for wings of large fliers: smooth circular rounds with slow breathing radius, vertical bob, terrain
 * clearance, optional overhead clearance, realistic bank angle from speed and radius, and staggered beat/glide cycles.
 * Worker-safe arithmetic only (no Three.js dependency) and zero per-frame allocations.
 *
 * ```js
 * const rounds = createEchelonFlight({ center: { x: 0, z: 0 }, wings: [{ off: [0, 0], r: 100, up: 40, turn: 1, phase: 0 }], ground: groundAt });
 * const leader = rounds.poseAt(0, 0, seconds); // the first wing, its first flier
 * ```
 *
 * @level place
 * @need dragons or giant birds that fly rounds over a place in a wedge
 * @module
 */

const DEFAULT_GRAVITY = 9.8; // metres per second squared
const DEFAULT_ECHELON = [11, 7, 1.6]; // metres behind, outside, and above the leader
const DEFAULT_BOB = { reach: 9, rate: 0.05 }; // metres vertical bob amplitude, radians per second
const DEFAULT_BEAT = { rate: 0.11, wingPhase: 1.9, memberLag: 0.35, threshold: 0.55, glide: 0.15 };

/**
 * Kinematics for wings of fliers flying wide circular rounds in echelon behind each wing's leader.
 *
 * @param {object} options
 * @param {{ x: number, z: number }} options.center Orbit origin in world metres.
 * @param {number} [options.baseY=0] Base altitude in metres; update later with `setBaseY(y)`.
 * @param {Array<{ off: [number, number], r: number, up: number, turn: number, phase: number }>} options.wings Wing track specs.
 * @param {[number, number, number]} [options.echelon=[11, 7, 1.6]] Metres each member trails behind, outside, and above the previous one.
 * @param {number} [options.speed=17] Cruising airspeed in metres per second.
 * @param {number} [options.gravity=9.8] Gravity in metres per second squared for coordinated bank angles.
 * @param {{ reach: number, rate: number }} [options.bob={ reach: 9, rate: 0.05 }] Vertical bob amplitude (metres) and angular rate (rad/s).
 * @param {((x: number, z: number) => number) | null} [options.ground=null] Terrain height sampler in metres for ground clearance.
 * @param {number} [options.groundClear=38] Minimum clearance above `ground(x, z)` in metres.
 * @param {((x: number, z: number, y: number) => number) | null} [options.ceiling=null] Optional upper-bound clamp `(x, z, y) => clampedY`.
 * @param {{ rate: number, wingPhase: number, memberLag: number, threshold: number, glide: number }} [options.beat] Beat/glide cycle parameters.
 * @returns {{ poseAt: (wingIndex: number, memberIndex: number, t: number, out?: object) => object, beatAt: (wingIndex: number, memberIndex: number, t: number) => number, setBaseY: (y: number) => void }}
 */
export function createEchelonFlight({
  center,
  baseY = 0,
  wings,
  echelon = DEFAULT_ECHELON,
  speed = 17,
  gravity = DEFAULT_GRAVITY,
  bob = DEFAULT_BOB,
  ground = null,
  groundClear = 38,
  ceiling = null,
  beat = DEFAULT_BEAT,
}) {
  let base = baseY;
  const scratch = { x: 0, y: 0, z: 0, ry: 0, rx: 0, rz: 0 };

  function poseAt(wingIndex, memberIndex, t, out = scratch) {
    const wing = wings[wingIndex],
      ring = wing.r * (1 + 0.12 * Math.sin(t * 0.021 + wing.phase)) + memberIndex * echelon[1],
      a = wing.phase + (wing.turn * (speed * t - memberIndex * echelon[0])) / wing.r,
      climb = bob.reach * bob.rate * Math.cos(t * bob.rate + wing.phase * 3);
    out.x = center.x + wing.off[0] + Math.cos(a) * ring;
    out.z = center.z + wing.off[1] + Math.sin(a) * ring;
    out.y = base + wing.up + memberIndex * echelon[2] + bob.reach * Math.sin(t * bob.rate + wing.phase * 3);
    if (ground) out.y = Math.max(out.y, ground(out.x, out.z) + groundClear);
    if (ceiling) out.y = ceiling(out.x, out.z, out.y);
    out.ry = Math.atan2(-Math.sin(a) * wing.turn, Math.cos(a) * wing.turn);
    out.rz = wing.turn * Math.atan((speed * speed) / (ring * gravity));
    out.rx = -Math.atan2(climb, speed);
    return out;
  }

  function beatAt(wingIndex, memberIndex, t) {
    const glide = Math.sin(t * beat.rate + wingIndex * beat.wingPhase - memberIndex * beat.memberLag);
    return glide > beat.threshold ? beat.glide : 1;
  }

  return {
    poseAt,
    beatAt,
    setBaseY(y) {
      base = y;
    },
  };
}

/**
 * Approach-triggered patrol controller for an echelon company: orders shapes ahead of view distance, builds the company once
 * within view, hides it when far, and updates every member's pose and wing beat each frame.
 *
 * @param {object} options
 * @param {() => { x: number, z: number } | null} options.center Patrol origin getter (returns null if the landmark is absent).
 * @param {number} [options.view=3200] Distance in metres within which the patrol is built and drawn.
 * @param {number} [options.ahead=600] Extra metres beyond `view` where shapes are ordered ahead of arrival.
 * @param {Array<{ off: [number, number], r: number, up: number, turn: number, phase: number }>} options.wings Wing track specs.
 * @param {number} [options.each=4] Members per wing.
 * @param {[number, number, number]} [options.echelon] Echelon offsets `[behind, outside, above]` in metres.
 * @param {number} [options.speed=17] Cruising airspeed in metres per second.
 * @param {number} [options.gravity=9.8] Gravity in metres per second squared.
 * @param {{ reach: number, rate: number }} [options.bob] Vertical bob amplitude and rate.
 * @param {((x: number, z: number) => number) | null} [options.ground=null] Terrain height sampler in metres.
 * @param {number} [options.groundClear=38] Minimum terrain clearance in metres.
 * @param {((x: number, z: number, y: number) => number) | null} [options.ceiling=null] Optional upper-bound height clamp.
 * @param {{ rate: number, wingPhase: number, memberLag: number, threshold: number, glide: number }} [options.beat] Beat/glide cycle parameters.
 * @param {() => Promise<unknown>} options.order Async loader for the company's shapes (and optional renderer module).
 * @param {(loaded: unknown, total: number) => { group: { visible: boolean }, place: Function, draw: Function }} options.build Builds the company from `order()`'s result.
 * @param {(company: object) => void | Promise<void>} [options.onBuild] Called once when the company is constructed (e.g. shader warm-up and scene attach); returned promise is awaited by `prepare`.
 * @param {(wingIndex: number, memberIndex: number, pose: object) => void} [options.onPlace] Optional per-member callback after placement.
 * @returns {{ update: (camera: { position: { x: number, z: number } }, elapsed: number) => void, prepare: (x: number, z: number) => Promise<boolean> }}
 */
export function createEchelonPatrol({
  center,
  view = 3200,
  ahead = 600,
  wings,
  each = 4,
  echelon = DEFAULT_ECHELON,
  speed = 17,
  gravity = DEFAULT_GRAVITY,
  bob = DEFAULT_BOB,
  ground = null,
  groundClear = 38,
  ceiling = null,
  beat = DEFAULT_BEAT,
  order,
  build,
  onBuild = null,
  onPlace = null,
}) {
  let company = null,
    loaded = null,
    ordered = null,
    flight = null,
    built = null;

  function ensureOrdered() {
    if (!ordered) {
      ordered = Promise.resolve(order()).then(result => {
        loaded = result;
        return result;
      });
    }
    return ordered;
  }

  function instantiate(origin) {
    if (company) return built;
    flight = createEchelonFlight({
      center: origin,
      baseY: ground ? ground(origin.x, origin.z) : 0,
      wings,
      echelon,
      speed,
      gravity,
      bob,
      ground,
      groundClear,
      ceiling,
      beat,
    });
    company = build(loaded, wings.length * each);
    loaded = null;
    built = Promise.resolve(onBuild ? onBuild(company) : undefined);
    return built;
  }

  async function prepare(x, z) {
    const origin = center();
    if (!origin) return false;
    const away = Math.hypot(x - origin.x, z - origin.z);
    if (away >= view) return false;
    if (company) {
      await built;
      return true;
    }
    await ensureOrdered();
    if (!company && loaded) await instantiate(origin);
    else if (built) await built;
    return !!company;
  }

  function update(camera, elapsed) {
    const origin = center();
    if (!origin) return;
    const away = Math.hypot(camera.position.x - origin.x, camera.position.z - origin.z),
      near = away < view;
    if (!company) {
      if (!ordered && away < view + ahead) ensureOrdered();
      if (!near || !loaded) return;
      instantiate(origin);
    }
    company.group.visible = near;
    if (!near) return;
    for (let wingIndex = 0; wingIndex < wings.length; wingIndex++)
      for (let k = 0; k < each; k++) {
        const at = flight.poseAt(wingIndex, k, elapsed);
        company.place(wingIndex * each + k, at, flight.beatAt(wingIndex, k, elapsed));
        if (onPlace) onPlace(wingIndex, k, at);
      }
    company.draw(camera);
  }

  return { prepare, update };
}
