/**
 * Monomorphic record for a person or beast belonging to an instanced crowd. Every crowd builder
 * initializes its members through `CrowdFigure` so hot per-frame loops read and write fields
 * in place with a single V8 hidden class and zero allocation.
 * @module
 */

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
    this.distance = src.distance ?? 0;
    this.walkSpeed = src.walkSpeed ?? 0;
    this.ph = src.ph ?? 0;
    this.s = src.s ?? 1;
    this.yaw = src.yaw ?? 0;
    this.role = src.role;
    this.home = src.home; // undefined, or the share of night after which the member goes indoors
    this.twilight = src.twilight ?? false; // active only during twilight windows (e.g. lamp crews)
    this.out = src.out ?? -1; // settled outdoors state: 1 out, 0 indoors, -1 unsettled
    // Market rank [0, 1) for stallholders/shoppers, or -1 for other roles.
    this.market = src.role === 'sell' || src.role === 'buy' ? ((src.ph ?? 0) * 0.618034) % 1 : -1;
    this.ground = src.ground; // cached standing ground height (m), or undefined for dynamic movers
    this.onGround = src.onGround ?? false;
    this.steady = src.steady ?? false;
    this.surge = src.surge ?? false; // a steady watcher who pushes in with a surge (crowd-alarms.js)
    this.graze = src.graze ?? false;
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
    this.stride = src.stride ?? 1;
    // Per-frame rendering state: LOD tier, remote flag, press depth (0 open, 1 front rank, 2 deep press), shadow opt-out in deep press, smoothed heading, and last drawn timestamp.
    this.lod = src.lod ?? 0;
    this.remote = src.remote ?? false;
    this.press = src.press ?? 0;
    this.pressShadow = src.pressShadow ?? true;
    this.dir = src.dir ?? this.yaw;
    this.lastSeen = src.lastSeen ?? -100;
    // Alarm flight offset from routine, flight heading, last step timestamp (-1: none), and obstacle turn side.
    this.fx = src.fx ?? 0;
    this.fz = src.fz ?? 0;
    this.fy = src.fy ?? 0;
    this.ft = src.ft ?? -1;
    this.lean = src.lean ?? 1;
    // Formation / troop keeper fields (when driven by an external unit controller).
    this.slotX = src.slotX ?? 0;
    this.slotZ = src.slotZ ?? 0;
    this.vary = src.vary ?? 0;
    this.coat = src.coat ?? 0;
    this.travel = src.travel ?? 0;
    this.speed = src.speed ?? 0;
    this.sway = src.sway ?? 0;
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
