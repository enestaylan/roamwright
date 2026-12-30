/**
 * Monomorphic record for a person or beast belonging to an instanced crowd. Every crowd builder
 * initializes its members through `CrowdFigure` so hot per-frame loops read and write fields
 * in place with a single V8 hidden class and zero allocation.
 *
 * ```js
 * const porter = new CrowdFigure({ ax: 0, az: 0, bx: 20, bz: 4, sp: 1.1, role: 'carry' });
 * ```
 *
 * @level place
 * @need the record of one person of a crowd, with all it can say
 * @module
 */

import { DEFAULT_ROLE_HOURS } from './crowd-hours.js';

/**
 * Single-shape state record for an instanced crowd member (townsperson, soldier, rider, or herd beast).
 */
export class CrowdFigure {
  /**
   * @param {object} [src={}] Initial routine, role, placement, and formation fields.
   */
  constructor(src = {}) {
    // Routine: segment (ax, az)-(bx, bz) at speed `sp` (m/s), circle radius `r` at `w` (rad/s),
    // or compiled waypoint `legs` over period `T` (s); `ph` is personal phase, `s` scale.
    this.ax = src.ax ?? 0;
    this.az = src.az ?? 0;
    this.bx = src.bx ?? 0;
    this.bz = src.bz ?? 0;
    this.sp = src.sp ?? 0;
    this.halt = src.halt ?? 0; // seconds a pacer stands at each end of its way
    this.r = src.r ?? 0;
    this.w = src.w ?? 0;
    this.legs = src.legs ?? null;
    this.T = src.T ?? 0;
    this.curved = src.curved ?? false; // its legs are curves (motion/animals/beast-way.js)
    this.turnsMost = 0; // radians a second a beast turns at the most, where its kind has that
    this.distance = src.distance ?? 0;
    this.walkSpeed = src.walkSpeed ?? 0;
    this.ph = src.ph ?? 0;
    this.blinks = src.blinks ?? -1; // the clock's time at the middle of a blink that was asked for (crowd-face.js; below 0: none)
    // Those who go together (crowd-companions.js): the group's number (0: alone), their place on the way it shares, how far their
    // own line lies from it, how a child runs ahead, and how they stand and talk at its halts.
    this.group = src.group ?? 0;
    this.kin = src.kin ?? 0; // whom they are out with, by a number: nobody is dressed as one of those (crowd-own.js; 0: anybody)
    this.wayPh = src.wayPh;
    this.groupX = src.groupX ?? 0;
    this.groupZ = src.groupZ ?? 0;
    this.groupWide = src.groupWide ?? 0;
    this.dash = src.dash ?? 0;
    this.haltYaw = src.haltYaw;
    this.talk = src.talk ?? null;
    this.s = src.s ?? 1;
    this.yaw = src.yaw ?? 0;
    this.role = src.role;
    this.sheltered = !!(src.sheltered || src.inRoom); // under a roof, with no need of an umbrella
    this.inRoom = !!src.inRoom; // in a building one walks into, whose lamps light them (crowd-room-light.js)
    this.home = src.home; // undefined, or the share of night after which the member goes indoors
    this.twilight = src.twilight ?? false; // active only during twilight windows (e.g. lamp crews)
    this.out = src.out ?? -1; // settled outdoors state: 1 out, 0 indoors, -1 unsettled
    // The hours kept besides the crowd's own, by name ('': none), and the member's rank [0, 1) among those who keep them: the
    // lowest go in first (crowd-hours.js).
    this.hours = src.hours ?? DEFAULT_ROLE_HOURS[src.role] ?? '';
    this.hoursRank = this.hours ? ((src.ph ?? 0) * 0.618034) % 1 : 0;
    // Whoever rests somewhere (people/pastimes.js): how many metres lower than their seat their feet stand, how far down they are (0 standing before it, 1 at rest),
    // what their hands are `at`, how far they are into it, how high the table before them is (0: none), and what then lies in their hands (crowd-pastimes.js).
    this.perch = src.perch ?? 0;
    this.footAhead = src.footAhead ?? 0;
    this.settled = src.settled ?? 1;
    this.tilt = src.tilt ?? null; // `{ pitch, roll }`, how far the ground they rest on is out of level, radians, as an instance is turned (placement.js)
    this.at = src.at ?? '';
    this.doing = src.doing ?? 1;
    this.table = src.table ?? 0;
    this.lays = src.lays ?? null;
    this.rite = src.rite ?? ''; // what they do together with all who rest there (people/rites.js; '': nothing), and how many seconds they are into it
    this.riteAt = src.riteAt ?? 0;
    this.bag = src.bag ?? false; // whether they set a bag down beside them
    this.ground = src.ground; // cached standing ground height (m), or undefined for dynamic movers
    this.onGround = src.onGround ?? false;
    this.footing = src.footing ?? null; // where a mover puts them on uneven ground: its height at any place, by which each foot comes down on it (biped-cycle.js)
    this.steady = src.steady ?? false;
    this.surge = src.surge ?? false; // a steady watcher who pushes in with a surge (crowd-alarms.js)
    this.graze = src.graze ?? false;
    this.rest = src.rest ?? 0; // which of its kind's rests a beast that stands is in, where nothing else says so
    this.gaze = src.gaze ?? null; // where whoever moves them has them look (street-gaze.js)
    this.leash = src.leash ?? null; // the dog one leads (dogs-on-leads.js)
    // Original anchor before collider fitting, and collider count at last fit (-1: never).
    this.ox = src.ox ?? this.ax;
    this.oz = src.oz ?? this.az;
    this.fit = src.fit ?? -1;
    // Derived by crowd registration and batching.
    this.c1 = src.c1 ?? null;
    this.dx = src.dx ?? 0;
    this.dz = src.dz ?? 0;
    this.len = src.len ?? 0;
    this.pathYaw = src.pathYaw ?? 0;
    this.look = src.look ?? 0;
    this.row = src.row ?? 0;
    this.pace = src.pace ?? 0;
    this.apart = src.apart ?? 0; // metres it keeps from whoever it steps round, where its people have a room of their own (0: as anybody)
    this.stride = src.stride ?? 1;
    // Per-frame rendering state: LOD tier, remote flag, press depth (0 open, 1 front rank, 2 deep press), shadow opt-out in deep press, smoothed heading, and last drawn timestamp.
    this.lod = src.lod ?? 0;
    this.remote = src.remote ?? false;
    this.press = src.press ?? 0;
    this.pressShadow = src.pressShadow ?? true;
    this.dir = src.dir ?? this.yaw;
    this.lastSeen = src.lastSeen ?? -100;
    // Steps taken to turn on the spot, in strides, and how far they are stepping now (0 to 1).
    this.steps = src.steps ?? 0;
    this.stepping = src.stepping ?? 0;
    this.step = src.step ?? null; // a herd's beast: what it keeps of its gait from frame to frame (motion/herds/herd-step.js)
    // Alarm flight offset from routine, flight heading, last step timestamp (-1: none), and obstacle turn side.
    this.fx = src.fx ?? 0;
    this.fz = src.fz ?? 0;
    this.fy = src.fy ?? 0;
    this.ft = src.ft ?? -1;
    this.strode = src.strode ?? NaN; // the way their feet have gone in a flight or press, in metres of their own stride
    this.lean = src.lean ?? 1;
    this.calmed = src.calmed ?? 0;
    // Formation / troop keeper fields (when driven by an external unit controller).
    this.slotX = src.slotX ?? 0;
    this.slotZ = src.slotZ ?? 0;
    this.vary = src.vary ?? 0;
    this.coat = src.coat ?? 0;
    this.travel = src.travel ?? 0;
    this.speed = src.speed ?? 0;
    this.sway = src.sway ?? 0;
    // One of a company who goes on foot (troop-steps.js): the shares of their stride a step covers ahead and aside, where they
    // last stood, and how fast they go (m/s).
    this.treads = src.treads ?? false;
    this.ahead = src.ahead ?? 1;
    this.aside = src.aside ?? 0;
    this.trodX = src.trodX ?? NaN;
    this.trodZ = src.trodZ ?? NaN;
    this.goesX = src.goesX ?? 0;
    this.goesZ = src.goesZ ?? 0;
    this.hx = src.hx ?? 0;
    this.hz = src.hz ?? 0;
    this.move = src.move ?? null;
    this.mounted = src.mounted ?? false;
    this.lift = src.lift ?? 0;
    this.rock = src.rock ?? 0; // rider pitch lean (radians) with mount stride
    this.fallTo = src.fallTo ?? 0;
    this.fall = src.fall ?? 0;
    this.fallAt = src.fallAt;
    this.riseAt = src.riseAt;
    this.reach = src.reach ?? 0;
    this.fightFrom = src.fightFrom ?? 0;
    this.cheerAt = src.cheerAt ?? 0;
    this.cheerEnd = src.cheerEnd ?? 0;
    this.troopPhase = src.troopPhase ?? 0;
    this.manner = null; // their people's walk as they have it, drawn when they are first posed (crowd-pose.js)
    this.held = src.held ?? null; // carried-pole grip record (`crowdHold`), or null
    // Herd trek to water and back: water offset, current trek offset, distance walked, lead hours (-1: none), daily trips.
    this.wx = src.wx ?? 0;
    this.wz = src.wz ?? 0;
    this.tx = src.tx ?? 0;
    this.tz = src.tz ?? 0;
    this.trek = src.trek ?? 0;
    this.lead = src.lead ?? -1;
    this.trips = src.trips ?? 0;
    // Preserve any extra caller-supplied properties.
    for (const key in src) if (!(key in this)) this[key] = src[key];
  }
}
