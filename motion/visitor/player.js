/**
 * First-person walking and flight over terrain, water and raised surfaces.
 *
 * ```js
 * const spaces = createSpaces(
 *     { id: 'meadow', bound: 500, waterLevel: -10 },
 *     { deckCellSize: 24, colliderCellSize: 16, maxRadius: 1 },
 *   ),
 *   player = createPlayer(spaces);
 * player.input.forward = 1;
 * player.update(1 / 60);
 * ```
 *
 * @level world
 * @need a visitor who walks, swims, climbs steps and flies
 * @module
 */

import { keepInBorder, slackenAtBorder } from './soft-border.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { BODY_TERMINAL, GRAVITY } from '../physics/free-fall.js';
import { resolveFlightCeiling, resolveFlightEnvelope } from '../solids/spaces.js';
import { createWalkerDrop, fallingOn } from './walker-drop.js';

const DRAWS = 4, // metres a second towards the middle of a door for each metre beside it, for a flyer who comes to it
  INDOORS = 0.35, // metres a flyer keeps from walls within a building and in its doors
  RISES = 0.002, // metres a floor lies over a flyer who came to it before it counts as one that rose under them
  WEDGED = 0.8; // of the room a flyer keeps from a face: with less over them, where the floor rises, they are wedged. A low door leaves more
const WALKER_DEPTH = 0.6; // how far within a solid, in clearances, a walker's eye is surely in it: a baked distance is coarse

/**
 * A first-person controller for a createSpaces registry. Distances are metres,
 * speeds are metres per second, angles are radians, and update takes seconds.
 * Set input.right, forward and up to signed axes, and run, jump and fly to booleans.
 * A space may tell by `quarters` (`motion/visitor/close-quarters.js`) where a flyer comes to a door or is within a building: there they fly slowly and
 * close to the walls, are drawn to the middle of the door, and `player.close` says how much of that holds, 0 to 1.
 * After updating, call `applyCamera(camera)` to copy the eye position and view
 * angles to a Three.js camera with YXZ rotation order.
 * For a crawl-only cut set space.crawl to {eye, head, radius, step, walk, run}
 * (eye above the bed, extra headroom, body radius, sill height in metres,
 * ordinary and hurried speeds in m/s). Supply ground and roofHeight (clear
 * height above ground) from a continuous bed with non-finite samples outside.
 * Place on the bed. Movement follows the grade and ignores jump.
 * Solids registered with the spaces (`solids`, `motion/solids/keep-out.js`) stop a flyer `solidClearance` metres off their faces, at any
 * speed, and carry them along; `solidEase` is the speed at which one who is nearer is eased away. To the walls of a building
 * (`motion/solids/solid-shell.js`) a slow flyer may come as near as `solidClose` metres, and so through a door, on foot or on the wing.
 * `wish(out)` writes the way the input asks to go, of length 1 at full speed, even where a wall stops them.
 * A walker who steps off a height falls as a body does, with `gravity` against an air that holds them at `terminal`, keeps the way
 * they had (`airEase` is how much of it they can change), and lands in knees that give (`motion/visitor/walker-drop.js`): `onLand(speed)`
 * is called as their feet meet the ground, and `falling()` tells the speed of the fall till then. Steps down of up to `dropHeight`
 * metres are taken on foot, no faster than a fall. A floor `slopeScan` metres and more over their feet a little way ahead is the storey above,
 * as beside the landing of a stair, and no slope that is too steep; and to the face of a ledge or a plinth they walk all the way.
 * @param spatial - Registry returned by `createSpaces`.
 * @param options - Movement, collision and camera settings, with optional initial player state in `start`.
 */
export function createPlayer(spatial, options = {}) {
  const {
    eye = 1.7,
    radius = 0.35,
    radiusRoom = radius,
    gravity = GRAVITY,
    terminal = BODY_TERMINAL,
    jumpSpeed = 4,
    pitchLimit = Math.PI / 2,
    walk = 2,
    run = 4,
    fly = 10,
    flyFast = 20,
    flyBounded = fly,
    flyBoundedFast = flyFast,
    flyRoom = 3,
    flyRoomFast = 6,
    liftSpeedRoom = 3,
    flightMargin = 0,
    flightCeiling = Infinity,
    flightHeadroom = 50,
    flightBoost = 2,
    flyEase = 6,
    walkEase = 10,
    airEase = 2.5,
    arrivalHeight = 0,
    liftSpeed = 4,
    liftRange = 1,
    obstacleScan = 2,
    overheadStep = 0.4,
    wadingDepth = 0.5,
    stepHeight = 0.3,
    stepProbe = 0.6,
    stepSlope = 1,
    maxStep = 0.5,
    slopeProbe = 0.8,
    slopeScan = 1.6,
    maxSlope = 1,
    flightFloorProbe = 0.1,
    dropHeight = 0.4,
    solidClearance = 1,
    solidClose = radius,
    solidEase = 5,
    groundEase = 15,
    bobStart = 0.3,
    bobRate = 1,
    bobAmplitude = 0,
    restingPitch = 0,
    start = {},
    onLand = null,
  } = options;
  const player = {
    x: 0,
    y: eye,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: restingPitch,
    grounded: true,
    bob: 0,
    moved: 0,
    close: 0,
    ...start,
  };
  const input = { right: 0, forward: 0, up: 0, run: false, jump: false, fly: false };
  const { collide, hit, overhead, solids } = spatial;
  const drop = createWalkerDrop({ eye, gravity, terminal, steepest: maxSlope });
  let flown = false, // whether the last step was on the wing
    settling = 0; // metres a second the ground let a walker down at, at their last step
  const sweeping = { clearance: solidClearance, close: solidClose, ease: solidEase, seconds: 0 };
  const flightDefaults = {
    fly,
    flyFast,
    flyBounded,
    flyBoundedFast,
    flyRoom,
    flyRoomFast,
    flightMargin,
    flightCeiling,
    flightHeadroom,
    flightBoost,
  };
  const from = { x: 0, y: 0, z: 0 };
  const flightScratch = { cx: 0, cz: 0, bx: 0, bz: 0, span: 0, speed: 0, fastSpeed: 0, ground: null };

  // A room is walked and flown at a body's own width, open country with some room to spare.
  const bodyRadius = space => (space.flyInside ? radiusRoom : radius);

  function canStand(space, nx, nz, dirx, dirz, at = player) {
    const feet = at.y - eye,
      ceiling = feet + obstacleScan;
    const overheadHeight = overhead.ground(nx, nz, ceiling),
      groundHeight = Math.max(space.ground(nx, nz), overheadHeight);
    if ((groundHeight === overheadHeight && groundHeight - feet > overheadStep) || overhead.wall(at.x, at.z, nx, nz, feet)) return false;
    if (space.water && groundHeight < space.waterLevel - wadingDepth) return false;
    if (groundHeight - feet > stepHeight) {
      const x2 = nx + dirx * stepProbe,
        z2 = nz + dirz * stepProbe;
      const g2 = Math.max(space.ground(x2, z2), overhead.ground(x2, z2, ceiling));
      return (g2 - feet) / stepProbe <= stepSlope && groundHeight - feet <= maxStep;
    }
    const x2 = nx + dirx * slopeProbe,
      z2 = nz + dirz * slopeProbe;
    const most = maxSlope * slopeProbe,
      raised = overhead.ground(x2, z2, feet + slopeScan) - groundHeight;
    if (space.ground(x2, z2) - groundHeight > most) return false;
    if (!(raised > most)) return true;
    // A slope rises all the way. What rises at one place alone is the face of a ledge, a plinth or a low eave: they may walk up to it.
    const halfway = overhead.ground(nx + (dirx * slopeProbe) / 2, nz + (dirz * slopeProbe) / 2, feet + slopeScan) - groundHeight;
    return Math.min(halfway, raised - halfway) <= most / 2;
  }

  // whoever walks or flies toward the end of a land that has a soft border slackens before it
  const border = { cx: 0, cz: 0, bx: 0, bz: 0, round: false };
  function slacken(space, pace) {
    if (!space.softBorder) return;
    if (space.border) {
      slackenAtBorder(player, space.border, space.softBorder, pace);
      return;
    }
    border.cx = space.cx;
    border.cz = space.cz;
    border.bx = space.bx ?? space.bound;
    border.bz = space.bz ?? space.bound;
    border.round = !!space.round;
    slackenAtBorder(player, border, space.softBorder, pace);
  }

  function keepWithin(space) {
    if (space.border) keepInBorder(player, space.border);
    else if (space.round) {
      const rx = player.x - space.cx,
        rz = player.z - space.cz,
        radialDistance = Math.hypot(rx, rz);
      if (radialDistance > space.bound) {
        player.x = space.cx + (rx / radialDistance) * space.bound;
        player.z = space.cz + (rz / radialDistance) * space.bound;
      }
    } else {
      const bx = space.bx ?? space.bound,
        bz = space.bz ?? space.bound;
      player.x = clamp(player.x, space.cx - bx, space.cx + bx);
      player.z = clamp(player.z, space.cz - bz, space.cz + bz);
    }
  }

  function flyStep(space, deltaSeconds, mx, mz, sinYaw, cosYaw) {
    const env = resolveFlightEnvelope(space, flightDefaults, flightScratch);
    // near a door they fly at, and within a building, they go as in a room
    const near = space.quarters?.(player) ?? null,
      drawn = near ? DRAWS * Math.min(1, Math.hypot(mx, mz)) : 0;
    player.close = near?.share ?? 0;
    const speed = lerp(input.run ? env.fastSpeed : env.speed, input.run ? flyRoomFast : flyRoom, player.close);

    const cosPitch = Math.cos(player.pitch),
      sinPitch = Math.sin(player.pitch);
    const wantX = (-sinYaw * cosPitch * mz + cosYaw * mx) * speed + (near ? near.dx * drawn : 0),
      wantZ = (-cosYaw * cosPitch * mz - sinYaw * mx) * speed + (near ? near.dz * drawn : 0),
      wantY = (sinPitch * mz + input.up) * speed + (near ? near.dy * drawn : 0);
    const ease = 1 - Math.exp(-deltaSeconds * flyEase);
    player.vx += (wantX - player.vx) * ease;
    player.vy += (wantY - player.vy) * ease;
    player.vz += (wantZ - player.vz) * ease;
    slackenAtBorder(player, space.border ?? env, space.softBorder, speed);
    const previousFeet = player.y - eye;
    from.x = player.x;
    from.y = player.y;
    from.z = player.z;
    player.x += player.vx * deltaSeconds;
    player.y += player.vy * deltaSeconds;
    player.z += player.vz * deltaSeconds;
    if (space.border) keepInBorder(player, space.border);
    else {
      player.x = clamp(player.x, env.cx - env.bx, env.cx + env.bx);
      player.z = clamp(player.z, env.cz - env.bz, env.cz + env.bz);
    }
    if (solids) {
      sweeping.seconds = deltaSeconds;
      sweeping.clearance = lerp(solidClearance, Math.min(solidClearance, INDOORS), player.close);
      sweeping.close = Math.min(solidClose, sweeping.clearance);
      solids.sweep(player, from.x, from.y, from.z, sweeping);
    }
    const under = env.ground(player.x, player.z);
    const floor =
      Math.max(under, space.water ? space.waterLevel : -Infinity, overhead.ground(player.x, player.z, previousFeet + flightFloorProbe)) +
      eye;
    if (player.y < floor) {
      player.y = floor;
      player.vy = 0;
      if (solids && floor > from.y + RISES) keepFromWedge();
    }
    const ceiling = resolveFlightCeiling(space, floor, eye, player.x, player.z, flightDefaults);
    if (!space.air && space.flightRoom !== undefined && space.ceiling) {
      if (collide(player.x, player.z, bodyRadius(space))) {
        player.x = hit.x;
        player.z = hit.z;
      }
    }
    if (player.y > ceiling) player.y = ceiling;
    if (space.air?.fly(from, player) && deltaSeconds > 0) {
      // the speed is what was flown, so that one who leaves a wall does not carry the push against it
      player.vx = (player.x - from.x) / deltaSeconds;
      player.vy = (player.y - from.y) / deltaSeconds;
      player.vz = (player.z - from.z) / deltaSeconds;
    }
    player.grounded = false;
  }

  // Where the ground rises to meet a roof or a brow, it lifts a low flyer against the face: that step is not taken. (On a level floor, as in a
  // doorway, one who only sinks onto it goes on.)
  function keepFromWedge() {
    const room = solids.distance(player.x, player.y, player.z);
    if (room >= sweeping.close * WEDGED || room >= solids.distance(from.x, from.y, from.z)) return;
    player.x = from.x;
    player.y = from.y;
    player.z = from.z;
    player.vx = player.vz = 0;
  }

  // A walker is held up and stopped by the ground and the walls. Should a slope or a crack between two of those let them into a
  // solid all the same, the step is not taken; one who is in already may always walk towards its face.
  function keepOutOfSolids(fromX, fromY, fromZ) {
    const depth = -solids.distance(player.x, player.y, player.z, 0, true);
    if (depth < solidClearance * WALKER_DEPTH || depth <= -solids.distance(fromX, fromY, fromZ, 0, true)) return;
    player.x = fromX;
    player.y = fromY;
    player.z = fromZ;
    player.vx = player.vz = 0;
    player.vy = Math.max(0, player.vy);
  }

  function walkStep(space, deltaSeconds, mx, mz, sinYaw, cosYaw) {
    const speed = input.run ? run : walk;
    if (flown) player.vy = Math.min(player.vy, jumpSpeed); // one who stops flying does not go on up as they flew
    flown = false;
    player.close = 0;
    const wantX = (-sinYaw * mz + cosYaw * mx) * speed,
      wantZ = (-cosYaw * mz - sinYaw * mx) * speed;
    // nobody can walk on air: what way they have, they keep, save the haste of a flight
    const inAir = !player.grounded && Math.hypot(player.vx, player.vz) <= run;
    const ease = 1 - Math.exp(-deltaSeconds * (inAir ? airEase : walkEase));
    player.vx += (wantX - player.vx) * ease;
    player.vz += (wantZ - player.vz) * ease;
    slacken(space, speed);
    const before = player.grounded ? groundUnder(space) : 0,
      wasX = player.x,
      wasZ = player.z;
    const stepx = player.vx * deltaSeconds,
      stepz = player.vz * deltaSeconds,
      stepLength = Math.hypot(stepx, stepz);
    if (stepLength > 1e-5) {
      let nx = player.x + stepx,
        nz = player.z + stepz;
      if (collide(nx, nz, bodyRadius(space))) {
        nx = hit.x;
        nz = hit.z;
      }
      if (overhead.push?.(nx, nz, player.y - eye, bodyRadius(space))) {
        nx = hit.x;
        nz = hit.z;
      }
      if (canStand(space, nx, nz, stepx / stepLength, stepz / stepLength)) {
        player.x = nx;
        player.z = nz;
      } else if (Math.abs(stepx) > 1e-5 && canStand(space, nx, player.z, Math.sign(stepx), 0)) {
        player.x = nx;
        player.vz *= 0.5;
      } else if (Math.abs(stepz) > 1e-5 && canStand(space, player.x, nz, 0, Math.sign(stepz))) {
        player.z = nz;
        player.vx *= 0.5;
      } else {
        player.vx = player.vz = 0;
      }
    }
    // A flight envelope can extend past the walking surface. On landing,
    // restore its bounds even if the player has no horizontal velocity.
    if (stepLength > 1e-5 || space.flight) keepWithin(space);
    const eyes = groundUnder(space) + eye;
    if (player.grounded) {
      drop.groundMoved(eyes - eye - before, Math.hypot(player.x - wasX, player.z - wasZ));
      if (input.jump) {
        player.vy = jumpSpeed;
        player.grounded = false;
      } else if (player.y - eyes > dropHeight) {
        player.grounded = false;
        player.vy = -settling;
      } else {
        const above = drop.over,
          high = player.y;
        player.vy = drop.reachDown(player.vy, deltaSeconds);
        player.y += drop.over - above;
        player.y += (eyes + drop.over - player.y) * Math.min(1, deltaSeconds * groundEase);
        settling = deltaSeconds > 0 ? Math.max(0, (high - player.y) / deltaSeconds) : 0;
      }
    }
    if (!player.grounded) fallStep(space, deltaSeconds, eyes);
    const pace = Math.hypot(player.vx, player.vz);
    player.moved += pace * deltaSeconds;
    if (player.grounded && pace > bobStart) player.bob += deltaSeconds * pace * bobRate;
  }

  const groundUnder = space =>
    Math.max(space.ground(player.x, player.z), overhead.ground(player.x, player.z, player.y - eye + overheadStep));

  function fallStep(space, deltaSeconds, eyes) {
    const was = player.vy;
    drop.over = 0;
    player.vy = fallingOn(was, deltaSeconds, gravity, terminal);
    player.y += ((was + player.vy) / 2) * deltaSeconds;
    if (player.y <= eyes) {
      const speed = Math.max(0, -player.vy);
      player.y = eyes;
      player.vy = settling = 0;
      player.grounded = true;
      drop.land(speed);
      onLand?.(speed);
    } else if (space.flightRoom !== undefined && space.roofHeight) {
      // A jump under a low roof needs the same headroom as flight. Use the actual
      // roof here, since a room can separately limit how high a flyer may go.
      const clearance = space.roofHeight(player.x, player.z) - eye - space.flightRoom;
      const top = eyes + Math.max(0, clearance);
      if (player.y > top) {
        player.y = top;
        player.vy = Math.min(0, player.vy);
      }
    }
  }

  /** Metres a second a walker falls at through the air, 0 on the ground and on the wing. */
  const falling = () => (player.grounded || input.fly ? 0 : Math.max(0, -player.vy));

  // A crawl follows the actual bed, even on a climb steeper than the
  // outdoor slope limit. Check the sides too, including unmarked jambs.
  function fits(space, x, z) {
    const h = space.roofHeight(x, z);
    return Number.isFinite(h) && h >= space.crawl.eye + space.crawl.head && Number.isFinite(space.ground(x, z));
  }

  function crawlFits(space, x, z, r) {
    return fits(space, x, z) && fits(space, x - r, z) && fits(space, x + r, z) && fits(space, x, z - r) && fits(space, x, z + r);
  }

  function crawlBy(space, dx, dz) {
    const crawl = space.crawl,
      radius = crawl.radius;
    let x = player.x + dx,
      z = player.z + dz;
    if (collide(x, z, radius)) {
      x = hit.x;
      z = hit.z;
    }
    if (!crawlFits(space, x, z, radius)) return false;
    let y = space.ground(x, z) + crawl.eye;
    // Pace is distance along the grade. Leave a small abrupt sill
    // climbable even when it is taller than one frame's travel.
    const rise = y - player.y;
    const stride = Math.hypot(dx, dz);
    if (Math.abs(rise) > stride * 0.5) {
      const scale = stride / Math.hypot(stride, rise);
      x = player.x + (x - player.x) * scale;
      z = player.z + (z - player.z) * scale;
      if (!crawlFits(space, x, z, radius)) return false;
      y = space.ground(x, z) + crawl.eye;
      if (Math.abs(y - player.y) > Math.max(crawl.step, 2 * stride)) return false;
    }
    player.moved += Math.hypot(x - player.x, z - player.z, y - player.y);
    player.x = x;
    player.z = z;
    player.y = y;
    return true;
  }

  function crawlStep(space, dt, mx, mz, sinYaw, cosYaw) {
    const crawl = space.crawl,
      speed = input.run ? crawl.run : crawl.walk;
    const ease = 1 - Math.exp(-dt * walkEase);
    player.vx += ((-sinYaw * mz + cosYaw * mx) * speed - player.vx) * ease;
    player.vz += ((-cosYaw * mz - sinYaw * mx) * speed - player.vz) * ease;
    player.vy = 0;
    player.grounded = true;
    const steps = Math.ceil((Math.hypot(player.vx, player.vz) * dt) / (crawl.radius * 0.5));
    // Reject an unsafe frame instead of stretching a stride through a wall.
    const maxCrawlSteps = 32;
    if (!(crawl.radius > 0) || !Number.isFinite(crawl.radius) || !Number.isFinite(steps) || steps > maxCrawlSteps) {
      player.vx = player.vz = 0;
      return;
    }
    for (let i = 0; i < steps; i++) {
      const dx = (player.vx * dt) / steps,
        dz = (player.vz * dt) / steps;
      if (Math.abs(dx) + Math.abs(dz) < 1e-6) break;
      if (crawlBy(space, dx, dz)) continue;
      if (Math.abs(dx) > 1e-6 && crawlBy(space, dx, 0)) player.vz = 0;
      else if (Math.abs(dz) > 1e-6 && crawlBy(space, 0, dz)) player.vx = 0;
      else {
        player.vx = player.vz = 0;
        break;
      }
    }
  }

  function update(deltaSeconds) {
    let mx = input.right,
      mz = input.forward;
    const magnitude = Math.hypot(mx, mz);
    if (magnitude > 1) {
      mx /= magnitude;
      mz /= magnitude;
    }
    const sinYaw = Math.sin(player.yaw),
      cosYaw = Math.cos(player.yaw);
    if (input.fly) flyStep(spatial.space, deltaSeconds, mx, mz, sinYaw, cosYaw);
    else if (spatial.space.crawl) crawlStep(spatial.space, deltaSeconds, mx, mz, sinYaw, cosYaw);
    else {
      const { x, y, z } = player;
      walkStep(spatial.space, deltaSeconds, mx, mz, sinYaw, cosYaw);
      if (solids) keepOutOfSolids(x, y, z);
    }
    player.pitch = clamp(player.pitch, -pitchLimit, pitchLimit);
    if (input.fly || spatial.space.crawl) drop.reset();
    flown = input.fly;
    drop.update(deltaSeconds, falling(), player.grounded && !spatial.space.crawl);
  }

  /**
   * The height of the eye after a step from `at` to (x, z) in the active space, or null where a walker is stopped: by a solid
   * nearer than `reach` (their own width unless given), a sill too high, a wall or deep water.
   */
  function tread(at, x, z, reach = bodyRadius(spatial.space)) {
    const space = spatial.space,
      dx = x - at.x,
      dz = z - at.z,
      length = Math.hypot(dx, dz) || 1;
    if (collide(x, z, reach) || !canStand(space, x, z, dx / length, dz / length, at)) return null;
    return Math.max(space.ground(x, z), overhead.ground(x, z, at.y - eye + overheadStep)) + eye;
  }

  function place(x, z, yaw) {
    const space = spatial.space;
    player.x = x;
    player.z = z;
    player.vx = player.vy = player.vz = 0;
    drop.reset();
    flown = false;
    settling = 0;
    const ground = input.fly && space.flight?.ground ? space.flight.ground(x, z) : space.ground(x, z),
      floor = input.fly && space.water ? Math.max(ground, space.waterLevel) : ground;
    const floorEye = floor + (input.fly ? eye : (space.crawl?.eye ?? eye));
    player.y = input.fly ? Math.min(floorEye + arrivalHeight, resolveFlightCeiling(space, floorEye, eye, x, z, flightDefaults)) : floorEye;
    player.grounded = !input.fly;
    if (yaw !== undefined) {
      player.yaw = yaw;
      player.pitch = restingPitch;
    }
  }
  function applyCamera(camera) {
    const pace = Math.hypot(player.vx, player.vz);
    const bob = Math.sin(player.bob) * bobAmplitude * Math.min(1, pace / walk) * drop.stride;
    camera.position.set(player.x, player.y + bob, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    drop.applyTo(camera);
  }
  function look(dx, dy, sensitivity) {
    player.yaw -= dx * sensitivity;
    player.pitch = clamp(player.pitch - dy * sensitivity, -pitchLimit, pitchLimit);
  }
  function liftOff() {
    const space = spatial.space,
      feet = player.y - eye;
    const floor = Math.max(
      space.ground(player.x, player.z),
      space.water ? space.waterLevel : -Infinity,
      overhead.ground(player.x, player.z, feet + overheadStep),
    );
    if (feet < floor + liftRange) player.vy = space.flyInside ? liftSpeedRoom : liftSpeed;
  }
  // The way the visitor asks to go, of length 1 at full speed, whatever stops them: a wall takes away their speed, not their wish.
  function wish(out) {
    const mx = input.right,
      mz = input.forward,
      full = Math.max(1, Math.hypot(mx, mz)),
      sinYaw = Math.sin(player.yaw),
      cosYaw = Math.cos(player.yaw),
      level = input.fly ? Math.cos(player.pitch) : 1;
    out.x = (-sinYaw * level * mz + cosYaw * mx) / full;
    out.y = input.fly ? (Math.sin(player.pitch) * mz) / full + input.up : 0;
    out.z = (-cosYaw * level * mz - sinYaw * mx) / full;
    return out;
  }
  return { player, input, update, place, applyCamera, look, liftOff, tread, wish, falling };
}
