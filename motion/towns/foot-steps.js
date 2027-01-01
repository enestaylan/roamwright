/**
 * The steps of people who go along a line of their own (foot-net.js): each frame a figure is brought on towards a point a little ahead of it, slower uphill, and
 * round whoever is in its way.
 *
 * @level place
 * @module
 */
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { wayRound } from './go-round.js';
import { isOpenBetween } from './open-between.js';
import { footPlace } from './pavement-ways.js';

const SLOPE = 0.5, // up to which rise by the metre their own height is the ground's; a step is taken more evenly,
  EVENS = 0.25, // over so many metres,
  LEARNS = 0.3, //   and over so many they take up how steep it is: a height evened out alone would trail behind a steep way, and they float down it
  LEDGE = 0.5, // metres from which on a difference of height is no part of a slope
  STAIRS = [0.25, 0.42], // from which slope on they take shorter steps, and that at which each is one stair,
  STAIR = 0.48, // as a share of their stride
  DOWN = 0.5, // how much less a way down slows them than one up
  AHEAD = 0.8, // metres before them for which they make
  UPHILL = 2.2, // how much of their pace a slope takes, times its rise by the metre
  TURN = 7, // how fast they turn towards it,
  SPIN = 4.2, //   radians a second at most,
  TURNING = 0.12, //   and the share of their pace left to who faces the other way
  CATCHES = 1.5, // how much faster than they walk that point gets away again from who has come near it
  CELL = 2, // metres of the squares by which who is near is found,
  CELLS = 4096,
  SEES = 1.9, // how far ahead somebody is seen who stands in the way,
  WIDE = 0.56, //   what is kept between two shoulders,
  BODY = 0.405, // metres still clear when a wall pushes us back towards somebody else
  SQUEEZE = 0.425, // metres of it still kept when squeezing past
  HIP = 0.16, // metres from a shelf even when turned sideways in a narrow aisle
  SWEEP = 0.08, // metres at a time in which a step is taken past large things: less than a hip, so that nothing is too thin to be met
  THIN = 0.03, // and round each place looked at on the way, by which no pane falls between two
  DODGES = 0.6, //   how far one goes aside for them at most
  STRAIGHTENS = 9, // how fast they are back on their line where there is no room beside it
  SPARE = 0.08, // how much nearer than their line they may come to what stands beside it
  CREEPS = 0.8, // metres a second, over the last steps to a place
  HELD = 0.3, // the share of their pace below which something holds them,
  PATIENCE = 0.6, //   how many seconds of it they bear,
  LOOKS = 0.5, //   how many seconds from one look for a way round that there is not to the next: each goes over the whole ground about them,
  PAST = 1.2, //   how many metres they then go straight on past whoever it is,
  FREES = 2, //   and after how many seconds more, where it is no person, they step over it back to their line
  NEARER = 0.2, // how far ahead on their line they look meanwhile
  GAIT = 8; // how fast their legs take up the pace they really make

/**
 * Has somebody who was moved go on over the ground: their height, and as many steps as the way takes, one to a stair.
 *
 * @param {object} figure One of a crowd, already at its new place `ax`, `az`: its `ground` and `travel` are set.
 * @param {number} moved Metres they went.
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @returns {number} How steep it is to them, 0 to 0.5: uphill, or less of it down stairs.
 */
export function stepOver(figure, moved, heightAt) {
  const { ground, ax, az } = figure,
    here = heightAt(ax, az),
    gap = here - ground,
    climbed = here - (figure.trod ?? here);
  figure.trod = here;
  if (moved > 1e-4) {
    const steepHere = Math.abs(climbed) < LEDGE ? climbed / moved : 0;
    figure.climbs = lerp(figure.climbs ?? 0, steepHere, Math.min(1, moved / LEARNS));
  }
  const goesOn = (figure.climbs ?? 0) * moved;
  figure.ground += Math.abs(gap) <= moved * SLOPE ? gap : goesOn + (gap - goesOn) * (1 - Math.exp(-moved / EVENS));
  const rise = moved > 1e-4 ? (figure.ground - ground) / moved : 0,
    steep = clamp(Math.abs(rise), 0, 0.6);
  figure.steepness = (figure.steepness ?? 0) + (steep - (figure.steepness ?? 0)) * Math.min(1, moved * 2);
  figure.treads = true;
  figure.ahead = lerp(1, STAIR, sstep(...STAIRS, figure.steepness));
  figure.travel += moved / figure.ahead;
  return Math.min(0.5, rise > 0 ? steep : steep > STAIRS[0] ? steep * DOWN : 0);
}

/**
 * Turns somebody towards where they make for, as fast as a person turns.
 *
 * @param {{ yaw: number }} figure Its `yaw` is set, radians.
 * @param {number} dx How far off that is, metres.
 * @param {number} dz
 * @param {number} dt Seconds.
 * @returns {number} The share of their pace they keep meanwhile: 1 where they face it, little with their back to it, for nobody walks backwards.
 */
export function turnInto(figure, dx, dz, dt) {
  const turn = wrapRadians(Math.atan2(dx, dz) - figure.yaw),
    most = SPIN * dt,
    by = clamp(turn * Math.min(1, dt * TURN), -most, most);
  figure.yaw += by;
  return lerp(TURNING, 1, sstep(-0.2, 0.8, Math.cos(turn - by)));
}

/**
 * How far on along their line somebody is after a step who makes for a point `ahead` metres before them on it. Past a sharp turn they cut the corner and come near that point: it then gets
 * away from them, for whoever stands on it no longer knows which way to face.
 *
 * @param {number} off Metres from them to that point.
 * @param {number} ahead Metres it is to be before them.
 * @param {number} moved Metres they went.
 * @returns {number} Metres.
 */
export const getsOn = (off, ahead, moved) => moved + clamp(ahead - off, 0, CATCHES * moved);

/**
 * Whether somebody has room at a place, clear of the large things about it.
 *
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {ReturnType<typeof import('../solids/prism-field.js').createPrismField>} [o.obstacles] Those things; there is room everywhere without them.
 * @returns {(x: number, z: number) => boolean} By a place, metres.
 */
export const roomToStand =
  ({ heightAt, obstacles }) =>
  (x, z) =>
    !obstacles || obstacles.clear(x, z, heightAt(x, z), HIP);

/**
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {object[]} [o.traffic] A list shared by groups on the same ground: whoever is in one of them goes round those of the others. Each adds its own grid and how far it reaches, so that groups far off cost nothing.
 * @param {object[]} o.figures All who are about, those who stay where they are among them; one with `out` 0 is not there.
 * @param {ReturnType<typeof import('../solids/prism-field.js').createPrismField>} [o.obstacles] The large things a walker cannot step through, in three dimensions.
 * @param {(x: number, z: number) => boolean} [o.isFree] Open ground for a detour round a post, everywhere unless given.
 * @param {(at: { x: number, z: number }, spare: number) => void} [o.clear] Moves a point out of what stands there (`createFootLayer`), for whoever is pushed aside by others.
 * Whoever cannot get past a barrier or would stand inside a round block has `isBarred` set on their figure.
 * @returns {{ canPass: (figure: object, x: number, z: number) => boolean, canStand: (x: number, z: number) => boolean, begin: () => void, go: (walker: object, figure: object, pace: number, dt: number) => void, creep: (figure: object, x: number, z: number, dt: number) => boolean, putAlong: (walker: object, figure: object) => void, putPartyAlong: (members: object[], far: number, beside: number) => void }} `canStand` checks room for a walker. `canPass` checks a proposed short step against nearby people after `begin`. `begin` once a frame; `go` brings a
 *   walker (`way`, `gone`, `slowed`, `dodge`, `party`: who shares it walk together, `isNarrow`: there is no room beside their line now) on along their way; `creep` leads a figure the last steps to a place, true once it
 *   is there; `putAlong` sets it down where `gone` says. `putPartyAlong` places companions a fraction of the way along their own routes, giving them space in single file on a narrow stretch.
 */
export function createFootSteps({ heightAt, figures, obstacles, traffic = [], clear = null, isFree }) {
  const heads = new Int32Array(CELLS),
    nexts = new Int32Array(figures.length),
    occupied = new Uint16Array(Math.min(figures.length, CELLS)),
    spot = { x: 0, y: 0, z: 0 },
    hit = { x: 0, z: 0 },
    cellOf = (i, k) => (Math.imul(i, 73856093) ^ Math.imul(k, 19349663)) & (CELLS - 1);

  heads.fill(-1);
  const own = { figures, heads, nexts, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  traffic.push(own);

  // Small groups at a door use only a handful of cells. Clear those before filing the next frame.
  let used = 0;
  function begin() {
    while (used) heads[occupied[--used]] = -1;
    own.x0 = own.z0 = Infinity;
    own.x1 = own.z1 = -Infinity;
    for (let n = 0; n < figures.length; n++) {
      const { out, ax, az } = figures[n];
      if (out === 0) continue;
      const cell = cellOf(Math.floor(ax / CELL), Math.floor(az / CELL));
      if (heads[cell] < 0) occupied[used++] = cell;
      nexts[n] = heads[cell];
      heads[cell] = n;
      if (ax < own.x0) own.x0 = ax;
      if (ax > own.x1) own.x1 = ax;
      if (az < own.z0) own.z0 = az;
      if (az > own.z1) own.z1 = az;
    }
    own.x0 -= SEES;
    own.x1 += SEES;
    own.z0 -= SEES;
    own.z1 += SEES;
  }

  // A companion does not make us dodge, but still needs shoulder room in a tight turn.
  const close = [];
  let count = 0,
    room = 1,
    nearest = null;
  function together(members, n) {
    for (let i = 0; i < members.length; i++) if (members[i].n === n) return true;
    return false;
  }
  function asideFor(walker, figure, ux, uz, ahead) {
    const { ax, az } = figure,
      column = Math.floor(ax / CELL),
      row = Math.floor(az / CELL);
    let most = 0,
      width = DODGES,
      side = 0;
    room = 1;
    nearest = null;
    count = 0;
    let least = AHEAD * AHEAD;
    const pressing = figure.pushesOn > 0 || figure.isFreed;
    for (let g = 0; g < traffic.length; g++) {
      const grid = traffic[g];
      if (ax < grid.x0 || ax > grid.x1 || az < grid.z0 || az > grid.z1) continue;
      for (let i = column - 1; i <= column + 1; i++)
        for (let k = row - 1; k <= row + 1; k++)
          for (let n = grid.heads[cellOf(i, k)]; n >= 0; n = grid.nexts[n]) {
            const other = grid.figures[n];
            if (other === figure || other.out === 0 || Math.abs((other.ground ?? 0) - figure.ground) > 1.2) continue;
            const dx = other.ax - ax,
              dz = other.az - az,
              apart = dx * dx + dz * dz;
            if (apart < AHEAD * AHEAD) close[count++] = other;
            if (apart < least) {
              least = apart;
              nearest = other;
            }
            if (!walker || pressing || (grid.figures === figures && together(walker.party.members, n))) continue;
            const on = dx * ux + dz * uz,
              off = dz * ux - dx * uz; // (to their right)
            if (on < -0.35 || on > SEES || Math.abs(off) > WIDE) continue;
            const near = 1 - Math.max(0, on) / SEES;
            if (near <= most) continue;
            most = near;
            // who comes towards one is passed on the right; who stands or goes the same way, on the side that is open
            const meets = other.speed > 0.2 && Math.cos(other.yaw - figure.yaw) < -0.3;
            side = meets || Math.abs(off) < 0.06 ? 1 : -Math.sign(off);
            if (on > 0 && on < 0.75 && !meets) {
              // Two neighbours in a row of seats can otherwise send the walker first one way, then the other.
              if (other.role === 'sit') {
                if (Math.abs(walker.dodge) > 0.2) side = Math.sign(walker.dodge);
                width = Math.max(DODGES, ahead * 1.6);
                room = 0.7;
              } else room = clamp((on - 0.2) / 0.5, 0.12, 1);
            }
          }
    }
    // A head-on push from a post has no sideways component. Take a pace to one side before returning to the line.
    if (!walker) return 0;
    if (figure.metBlock && pressing) return (walker.dodge < -0.1 ? -1 : 1) * DODGES;
    // After waiting, pass a stopped neighbour on the open side. Keep the shoulder test even for companions.
    if (pressing && nearest) {
      const dx = nearest.ax - ax,
        dz = nearest.az - az,
        off = dz * ux - dx * uz;
      if (dx * ux + dz * uz > 0 && Math.abs(off) < WIDE) return (off > 0.03 ? -1 : 1) * DODGES;
    }
    return side * Math.min(1, most * 1.8) * width;
  }

  // A step against one shoulder or a wall can land on another. Somebody starting too close may always step apart.
  function apartFrom(ax, az, x, z) {
    for (let n = 0; n < count; n++) {
      const other = close[n],
        gap = (x - other.ax) ** 2 + (z - other.az) ** 2;
      if (gap < BODY * BODY && gap < (ax - other.ax) ** 2 + (az - other.az) ** 2) return false;
    }
    return true;
  }
  function canPass(figure, x, z) {
    asideFor(null, figure, 0, 0, 0);
    return apartFrom(figure.ax, figure.az, x, z);
  }
  function yieldToOthers(figure, ax, az) {
    if (apartFrom(ax, az, figure.ax, figure.az)) return;
    figure.ax = ax;
    figure.az = az;
    figure.metPerson = true;
    if (figure.isFreed) barred(figure);
  }

  // What they really went, by which their legs move: nobody walks on the spot. It is taken with its direction, for whoever is pushed back as far as they step goes nowhere. Whoever is held by somebody who stays squeezes past, and at last out from between a table and a chair.
  function tell(figure, fromX, fromZ, pace, dt) {
    const went = Math.hypot(figure.ax - fromX, figure.az - fromZ);
    if (!(dt > 0)) return went;
    const soon = Math.min(1, dt * GAIT);
    figure.goesX = lerp(figure.goesX ?? 0, (figure.ax - fromX) / dt, soon);
    figure.goesZ = lerp(figure.goesZ ?? 0, (figure.az - fromZ) / dt, soon);
    const gets = Math.hypot(figure.goesX, figure.goesZ);
    figure.speed = Math.min(pace, gets);
    figure.pushesOn = Math.max(0, (figure.pushesOn ?? 0) - Math.max(went, pace * dt * HELD));
    if (figure.isFreed) {
      // (`obstacles` knows the large things only: what is small enough to be missing there is stepped over within `PAST`)
      figure.freedFor -= went;
      figure.isFreed = figure.freedFor > 0 || (!!obstacles && !obstacles.clear(figure.ax, figure.az, figure.ground, HIP));
      return went;
    }
    figure.stoodFor = Math.min(gets, went / dt) < pace * HELD ? (figure.stoodFor ?? 0) + dt : Math.max(0, (figure.stoodFor ?? 0) - dt);
    if (figure.stoodFor > PATIENCE && !figure.pushesOn) figure.pushesOn = PAST;
    if (figure.stoodFor > PATIENCE + (figure.goesRound ? FREES * 2 : FREES))
      Object.assign(figure, { stoodFor: 0, isFreed: true, freedFor: PAST, goesRound: null });
    return went;
  }

  function openAt(x, z, spare) {
    if (!clear) return true;
    spot.x = x;
    spot.z = z;
    clear(spot, spare);
    return Math.abs(spot.x - x) + Math.abs(spot.z - z) < 1e-6;
  }
  function barred(figure) {
    figure.isFreed = false;
    figure.isBarred = true;
  }

  // A bend cut short or a shoulder in the way may take a walker off a clear route.
  function advance(figure, x, z, walking = false) {
    figure.metBlock = false;
    if (figure.isFreed) {
      if (walking && clear) {
        const many = Math.max(1, Math.ceil(Math.hypot(x - figure.ax, z - figure.az) / SWEEP));
        for (let n = 1; n <= many; n++)
          if (!openAt(lerp(figure.ax, x, n / many), lerp(figure.az, z, n / many), SPARE)) return barred(figure);
      }
      passSmall(figure, x, z);
      return;
    }
    // a little at a time, pushed back at each: looked at only where the step ends one would come out behind a thin wall
    const many = obstacles || clear ? Math.max(1, Math.ceil(Math.hypot(x - figure.ax, z - figure.az) / SWEEP)) : 1,
      dx = (x - figure.ax) / many,
      dz = (z - figure.az) / many;
    for (let n = 0; n < many; n++) {
      hold(figure, figure.ax + dx, figure.az + dz);
      if (!clear) continue;
      spot.x = figure.ax;
      spot.z = figure.az;
      clear(spot, SPARE);
      if (spot.x === figure.ax && spot.z === figure.az) continue;
      const off = Math.hypot(spot.x - figure.ax, spot.z - figure.az);
      // (pushed off a small thing nobody is pushed through a large one)
      if (off > 1e-6) figure.metBlock = true;
      for (let left = Math.ceil(off / SWEEP); left > 0; left--)
        hold(figure, lerp(figure.ax, spot.x, 1 / left), lerp(figure.az, spot.z, 1 / left));
    }
  }
  function hold(figure, x, z) {
    const isHeld = !!obstacles && obstacles.push(x, z, figure.ground, HIP, hit);
    // (between a thing and a wall one is pushed from the one into the other, and out of that on its far side)
    if (isHeld && Math.hypot(hit.x - figure.ax, hit.z - figure.az) > HIP && !isClearTo(figure, hit)) return;
    figure.ax = isHeld ? hit.x : x;
    figure.az = isHeld ? hit.z : z;
  }
  const isClearTo = ({ ax, az, ground }, to) => isOpenBetween({ x: ax, z: az }, to, (px, pz) => obstacles.clear(px, pz, ground, THIN));
  // Out from between a table and a chair, and over what is small; into a large thing nobody steps, and whoever stands before one has to go elsewhere.
  function passSmall(figure, x, z) {
    // A new route must start with an ordinary step. Staying freed here would reject it against the same wall every other frame.
    if (obstacles && !isClearTo(figure, { x, z })) return barred(figure);
    figure.ax = x;
    figure.az = z;
  }

  function goRound(walker, figure) {
    // (each place at its own height: up a flight of steps their line goes on over what bars whoever stands beside it)
    // A route planned round a post must also get round the people standing beside it.
    asideFor(null, figure, 0, 0, 0);
    const isClear = (x, z) =>
      apartFrom(figure.ax, figure.az, x, z) &&
      (obstacles ? obstacles.clear(x, z, heightAt(x, z), HIP) : openAt(x, z, SPARE) && (!isFree || isFree(x, z)));
    figure.goesRound = wayRound({ way: walker.way, gone: walker.gone, x: figure.ax, z: figure.az, heightAt, isClear });
    // Trying the same blocked corner again does not restart the waiting time.
    if (figure.goesRound && !figure.metPerson) figure.stoodFor = 0;
    figure.looksIn = figure.goesRound ? 0 : obstacles ? LOOKS : FREES;
  }

  // From corner to corner, until they are on their own line again.
  function followRound(walker, figure, pace, dt) {
    const { points, gone } = figure.goesRound,
      [x, z] = points[0],
      { ax, az } = figure,
      off = Math.hypot(x - ax, z - az),
      goes = pace * walker.slowed * (off > 1e-3 ? turnInto(figure, x - ax, z - az, dt) : 1),
      moved = Math.min(goes * dt, off);
    const nx = ax + ((x - ax) / (off || 1)) * moved,
      nz = az + ((z - az) / (off || 1)) * moved;
    if (!canPass(figure, nx, nz)) {
      tell(figure, ax, az, goes, dt);
      if (figure.stoodFor > PATIENCE) {
        figure.goesRound = null;
        figure.metPerson = true;
      }
      return;
    }
    figure.ax = nx;
    figure.az = nz;
    stepOver(figure, tell(figure, ax, az, goes, dt), heightAt);
    if (off - moved > 0.05) return;
    points.shift();
    if (points.length) return;
    figure.goesRound = null;
    walker.gone = gone;
  }

  function go(walker, figure, pace, dt) {
    if (figure.looksIn > 0) figure.looksIn -= dt;
    else if (figure.stoodFor > PATIENCE && !figure.goesRound && (obstacles || figure.metBlock || figure.metPerson)) goRound(walker, figure);
    if (figure.goesRound) return followRound(walker, figure, pace, dt);
    const ahead = walker.isNarrow || figure.isFreed ? NEARER : AHEAD;
    footPlace(walker.way, walker.gone + ahead, spot); // (round a corner by the line itself)
    let [dx, dz] = [spot.x - figure.ax, spot.z - figure.az],
      off = Math.hypot(dx, dz) || 1e-3;
    const aside = asideFor(walker, figure, dx / off, dz / off, off);
    // between two rows of seats a step aside or a corner cut short ends in a chair
    if (walker.isNarrow) nearest = null;
    walker.dodge += ((walker.isNarrow ? 0 : aside) - walker.dodge) * Math.min(1, dt * (walker.isNarrow ? STRAIGHTENS : 3.5));
    [dx, dz] = [dx - (dz / off) * walker.dodge, dz + (dx / off) * walker.dodge];
    const far = off;
    off = Math.hypot(dx, dz) || 1e-3;
    const faces = turnInto(figure, dx, dz, dt),
      paced = pace * walker.slowed * room * faces * dt,
      moved = Math.min(paced, off),
      { ax, az } = figure;
    let x = ax + (dx / off) * moved,
      z = az + (dz / off) * moved;
    // Slide the proposed step along the nearest shoulder before testing the walls.
    if (nearest && moved > 0) {
      const nx = x - nearest.ax,
        nz = z - nearest.az,
        gap = Math.hypot(nx, nz);
      const width = figure.pushesOn > 0 ? SQUEEZE : WIDE;
      if (gap < width) {
        const by = (width - gap) / (gap || off);
        x += (gap ? nx : -dz) * by;
        z += (gap ? nz : dx) * by;
        // Two routes can start together. Step apart at walking pace.
        const stride = Math.hypot(x - ax, z - az),
          limit = pace * faces * dt;
        if (stride > limit) {
          x = ax + (x - ax) * (limit / stride);
          z = az + (z - az) * (limit / stride);
        }
      }
    }
    figure.metPerson = false;
    advance(figure, x, z, true);
    yieldToOthers(figure, ax, az);
    const went = tell(figure, ax, az, pace * walker.slowed * faces, dt);
    walker.gone += far < AHEAD * 1.35 ? getsOn(far, ahead, paced) : Math.min(paced, went) * 0.35; // (their line waits for who is held)
    const steep = stepOver(figure, went, heightAt);
    walker.slowed += (1 / (1 + UPHILL * steep) - walker.slowed) * Math.min(1, dt * 2);
  }

  function creep(figure, x, z, dt) {
    const [dx, dz] = [x - figure.ax, z - figure.az],
      off = Math.hypot(dx, dz);
    asideFor(null, figure, 0, 0, 0);
    if (off < 0.03 && apartFrom(figure.ax, figure.az, x, z)) {
      figure.ax = x;
      figure.az = z;
      return true;
    }
    // One may step over a low rail on the way to a chair, but not stand in the rail itself.
    if ((figure.isFreed || figure.metBlock) && !openAt(x, z, HIP)) {
      barred(figure);
      return false;
    }
    const pace = Math.min(CREEPS, 0.25 + off * 1.6),
      moved = Math.min(pace * dt, off),
      { ax, az } = figure,
      round = wrapRadians(Math.atan2(dx, dz) - figure.yaw);
    // (a small step is taken as one stands)
    if (off > 0.16) figure.yaw += round * Math.min(1, dt * TURN);
    advance(figure, figure.ax + (dx / off) * moved, figure.az + (dz / off) * moved);
    yieldToOthers(figure, ax, az);
    stepOver(figure, tell(figure, ax, az, pace, dt), heightAt);
    return false;
  }

  function putAlong(walker, figure) {
    footPlace(walker.way, walker.gone, spot);
    // (they are set down there, and do not walk to it from where they were)
    Object.assign(figure, { ax: spot.x, az: spot.z, stoodFor: 0, pushesOn: 0, isFreed: false, isBarred: false, goesRound: null });
    // on the floor there before anything holds them: at the height they stood at elsewhere a flight of steps is a wall, and they are pushed out at its far end
    figure.ground = heightAt(spot.x, spot.z);
    advance(figure, spot.x, spot.z);
    figure.ground = heightAt(figure.ax, figure.az);
    footPlace(walker.way, walker.gone + 0.5, spot);
    if (Math.hypot(spot.x - figure.ax, spot.z - figure.az) > 0.05)
      figure.yaw = figure.dir = Math.atan2(spot.x - figure.ax, spot.z - figure.az);
  }
  function putPartyAlong(members, far, beside) {
    for (let index = 0; index < members.length; index++) {
      const member = members[index],
        figure = figures[member.n],
        length = member.way.at.at(-1) ?? 0,
        start = far * length;
      member.gone = start;
      putAlong(member, figure);
      if (far === 0 || far === 1) continue;
      // Where there is no room abreast, start a step behind or ahead on the same line. Seats and doors stay put.
      for (let step = 1; step <= 12; step++) {
        let clear = true;
        for (let j = 0; j < member.n; j++) {
          const other = figures[j];
          if (!other.out || Math.abs(other.ground - figure.ground) > 1.2) continue;
          if ((figure.ax - other.ax) ** 2 + (figure.az - other.az) ** 2 < (beside * 0.8) ** 2) {
            clear = false;
            break;
          }
        }
        if (clear) break;
        const gone = start + (step % 2 ? -1 : 1) * Math.ceil(step / 2) * beside;
        if (gone <= 0 || gone >= length) continue;
        member.gone = gone;
        putAlong(member, figure);
      }
    }
  }
  return { begin, go, creep, putAlong, putPartyAlong, canPass, canStand: roomToStand({ heightAt, obstacles }) };
}
