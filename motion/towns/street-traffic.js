/**
 * Drives vehicles on the lanes of a town (`street-lanes.js`): each keeps its distance from the one ahead, slows for bends, stops for
 * lights, for people on a crossing and where another street goes first, and enters a junction only when it can leave it again. Trams and
 * buses go their rounds and wait at stops. The same seed and the same steps give the same traffic.
 *
 * ```js
 * const { plan } = planQuarter({ seed: 7 });
 * const traffic = createStreetTraffic({ net: streetLanes(plan), signals: createSignals(plan), count: 40, seed: 7 });
 * traffic.update(1 / 60, seconds); // each frame
 * ```
 *
 * @level place
 * @need cars that drive about a town, keep their distance and stop at the lights
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { drivenKinds } from '../../geometry/vehicles/vehicle-kinds.js';
import { placeOn } from './street-lanes.js';
import { SIGNAL } from './signal-phases.js';

/** How vehicles are driven, metres and seconds. `headway`: seconds kept behind the one ahead; `gap`: metres left when standing. `give`: how near the
 * junction, in metres, one of a higher rank has it to itself; `patience`: seconds after which one of a lower rank goes all the same.
 * `dwell`: seconds at a stop. `abreast`: metres before a junction from which nobody passes a rider any more. `sight`: how far one looks
 * ahead; `hard`: the hardest braking; `longest`: the longest step, seconds. */
export const DRIVING = Object.freeze({
  gap: 1.7,
  headway: 1.15,
  hard: 5.5,
  give: 24,
  sight: 60,
  dwell: [9, 17],
  patience: 9,
  abreast: 9,
  longest: 0.1,
});

/**
 * What a kind of vehicle is to the traffic.
 * @typedef {object} Driven
 * @property {string} name Its name.
 * @property {number} length Metres.
 * @property {number} width Metres.
 * @property {number} gains How fast it gains pace, metres a second each second; `brakes` how fast it loses it for comfort.
 * @property {number} pace The most it goes, metres a second.
 * @property {number} often How often it is met, beside the others.
 * @property {boolean} [slender] It rides at the edge of a lane and is overtaken.
 * @property {boolean} [keepsOn] It turns off only where its street ends: a bus on its line.
 */

const TRAIL = 6; // pieces a vehicle remembers behind it: enough for a long tram over two junctions

/**
 * One vehicle on its way. Read, not written, by others.
 * @typedef {object} Vehicle
 * @property {Driven} kind What it is.
 * @property {number} id Its number.
 * @property {object} piece The lane or link its front is on; `s` metres along it.
 * @property {number} v Its pace, metres a second.
 * @property {number} travelled Metres it has gone, which turn its wheels.
 * @property {number} aside Metres it keeps to the right of the middle of its lane.
 * @property {boolean} braking Whether its brake lights are on.
 * @property {'left' | 'right' | 'on' | 'back' | null} turning Which way it means to turn, once near the junction.
 * @property {number} waits Seconds it still stands at a stop.
 * @property {boolean} isOut Whether it is away from the map: it is not drawn.
 */

/**
 * Sets vehicles on a net of lanes.
 *
 * @param {object} options
 * @param {ReturnType<typeof import('./street-lanes.js').streetLanes>} options.net The lanes.
 * @param {ReturnType<typeof import('./signal-phases.js').createSignals>} options.signals Their lights.
 * @param {number} options.count How many vehicles drive about at will.
 * @param {number} [options.seed=0] The same seed sets out the same traffic.
 * @param {readonly Driven[]} [options.kinds] What drives about at will: every kind that says how it drives in a street, the
 *   world's own too, if not said.
 * @param {Array<{ kind: Driven, count: number, round: { lanes: number[], links: number[] }, stops: Map<number, number> }>} [options.rounds=[]]
 *   Trams and buses: how many go a round (`roundThrough`), and where they stop, by lane, metres along it.
 * @param {(id: number) => number} [options.peopleOn] How many people are on a crossing, by its number, or about to step onto it.
 * @param {typeof DRIVING} [options.driving] How they are driven.
 * @param {(seconds: number) => number} [options.busy] The share of `count` that is about at a time, 0 to 1, by the clock `update` is told. Whoever
 *   drives out of the map stays away while there are more; it takes a net with ways out of it. All are about if not said.
 * @param {() => Iterable<{ x: number, z: number, yaw: number, v: number, length: number }>} [options.others] What else drives on these lanes and is moved by
 *   another: a shuttle on its line. `x`, `z` is its middle, `yaw` the way it goes, radians, 0 to +z. Nobody drives into it.
 * @returns {{ vehicles: Vehicle[], update: (dt: number, seconds: number) => void, onCrossing: (id: number) => number,
 *   behind: (vehicle: Vehicle, back: number, out: object) => object, near: (id: number) => number }} `update` drives everything on;
 *   `onCrossing` tells how many vehicles are on a crossing or let through to it; `behind` gives the place `{ x, z, dx, dz }` on its way so
 *   many metres behind a vehicle's front; `near` the seconds until the next vehicle that has not been stopped can reach a crossing.
 */
export function createStreetTraffic({
  net,
  signals,
  count,
  seed = 0,
  kinds = drivenKinds(),
  rounds = [],
  peopleOn = () => 0,
  driving = DRIVING,
  busy = null,
  others = null,
}) {
  const random = mulberry32(seed + 4177),
    { lanes, links, crossings } = net,
    // on each piece the vehicles whose front is there, the foremost first; the last that left it; what is on its way to it, metres
    stateOf = () => ({ on: [], left: null, leftAt: 0, due: 0 }),
    laneState = lanes.map(stateOf),
    linkState = links.map(() => ({ ...stateOf(), users: 0 })),
    held = new Map([...crossings.keys()].map(id => [id, 0])),
    vehicles = [],
    state = piece => (piece.links ? laneState[piece.id] : linkState[piece.id]),
    entrances = busy
      ? [...new Set(links.filter(({ isAway }) => isAway).map(({ to }) => to))].map(id => links.find(link => link.isAway && link.to === id))
      : [],
    outside = [], // who is away from the map
    lightOf = ({ light, leg, reversed }, seconds) =>
      light === null ? SIGNAL.go : light ? signals.at(...light, seconds) : signals.at(leg, reversed ? 0 : 1, seconds),
    isLit = ({ node, from }) => (lanes[from].light === undefined ? signals.has(node) : lanes[from].light !== null),
    into = lanes.map(({ id }) => links.filter(link => link.to === id && !link.isAway));
  let isDue = 0; // when the next of them may come in, seconds

  function setOut(kind, lane, distance, round = null, step = 0) {
    const vehicle = {
      id: vehicles.length,
      kind,
      piece: lane,
      s: distance,
      v: 0,
      travelled: random() * 50,
      aside: kind.slender ? Math.min(1.42, lane.each ? 1.42 : 1) : (random() - 0.5) * 0.24,
      braking: false,
      turning: null,
      waits: 0,
      isOut: false,
      served: false,
      round,
      step,
      next: null,
      admitted: false,
      arrived: Infinity,
      trail: new Array(TRAIL).fill(null),
      clearing: [], // what it holds behind it: [kind of hold, number, metres travelled at which its rear is clear]
      eager: 0.9 + random() * 0.2,
    };
    vehicle.next = nextFor(vehicle);
    // behind a vehicle that is only now set out lies a lane that leads here
    let back = lane;
    for (let i = 0; i < TRAIL; i++) {
      const before = back.links ? links.find(link => link.to === back.id) : lanes[back.from];
      vehicle.trail[i] = before ?? back;
      back = vehicle.trail[i];
    }
    vehicles.push(vehicle);
    const { on } = state(lane);
    on.push(vehicle);
    on.sort((a, b) => b.s - a.s);
    return vehicle;
  }

  function nextFor(vehicle) {
    const { piece, round } = vehicle;
    if (round) return links[round.links[vehicle.step]];
    const { links: open } = piece;
    // a rider keeps to the near side; who drives goes straight on more often than not
    let left = 0;
    const goesOn = vehicle.kind.keepsOn && open.some(id => links[id].turn === 'on'),
      weight = id =>
        (links[id].often ?? 1) *
        (links[id].turn === 'on' ? 3 : goesOn ? 0 : links[id].turn === 'left' ? (vehicle.kind.slender ? 0.3 : 1) : 1.2);
    for (const id of open) left += weight(id);
    left *= random();
    for (const id of open) if ((left -= weight(id)) <= 0) return links[id];
    return links[open[open.length - 1]];
  }

  // Sets out the rounds first, evenly along them, then the rest wherever there is room.
  for (const { kind, count: many, round, stops } of rounds) {
    const at = round.lanes.map(id => lanes[id].length),
      whole = at.reduce((sum, length) => sum + length, 0);
    for (let i = 0; i < many; i++) {
      let s = (whole * (i + 0.35)) / many,
        step = 0;
      while (s > at[step]) s -= at[step++];
      const lane = lanes[round.lanes[step]];
      setOut(kind, lane, clamp(s, Math.min(kind.length + 1, lane.stop - 1), lane.stop - 1), { ...round, stops }, step);
    }
  }
  const often = kinds.reduce((sum, kind) => sum + kind.often, 0),
    ground = lanes.reduce((sum, lane) => sum + lane.length * (0.3 + lane.rank), 0);
  const pick = () => {
    let left = random() * often;
    return kinds.find(kind => (left -= kind.often) <= 0) ?? kinds[0];
  };
  for (let placed = 0, tries = 0; placed < count && tries < count * 30; tries++) {
    const kind = pick();
    let left = random() * ground;
    const lane = lanes.find(one => (left -= one.length * (0.3 + one.rank)) <= 0) ?? lanes[0],
      distance = kind.length + 1 + random() * (lane.stop - kind.length - 2);
    if (kind.slender && lane.index !== lane.each - 1) continue;
    if (distance > lane.stop - 1 || distance < kind.length) continue;
    if (state(lane).on.some(other => distance > other.s - other.kind.length - 4 && distance - kind.length - 4 < other.s)) continue;
    setOut(kind, lane, distance);
    placed++;
  }

  const pass = (one, other) => {
    // two that share a lane side by side: a rider at its edge and what is slim enough to go by, but not where one of them may turn
    if (!one.kind.slender === !other.kind.slender || one.piece !== other.piece || !one.piece.links) return false;
    if (Math.max(one.s, other.s) > one.piece.stop - driving.abreast) return false;
    return Math.abs(one.aside - other.aside) > (one.kind.width + other.kind.width) / 2 + 0.12;
  };

  // How far ahead of a vehicle's front the rear of the next one is, and how fast that goes: into `ahead`.
  const ahead = { gap: Infinity, v: 0 };
  function lookAhead(vehicle) {
    ahead.gap = Infinity;
    ahead.v = 0;
    const own = state(vehicle.piece),
      see = (gap, v) => {
        if (gap < ahead.gap) {
          ahead.gap = gap;
          ahead.v = v;
        }
      };
    for (let i = own.on.indexOf(vehicle) - 1; i >= 0; i--) {
      // not only the next: a rider beside a van hides the van's rear
      const other = own.on[i];
      if (!pass(vehicle, other)) see(other.s - other.kind.length - vehicle.s, other.v);
    }
    if (ahead.gap < Infinity) return;
    let piece = vehicle.piece,
      off = piece.length - vehicle.s,
      from = own;
    for (let step = 0; step < 3 && off < driving.sight; step++) {
      // one whose front has left the piece may still have its rear on it, whichever way it went
      if (from.left && from.left !== vehicle) {
        const clear = from.left.travelled - from.leftAt - from.left.kind.length;
        if (clear < 2.5) see(off + clear, from.left.v);
      }
      const next = piece.links ? (piece === vehicle.piece ? vehicle.next : null) : lanes[piece.to];
      if (!next) return;
      const there = state(next);
      for (let i = there.on.length - 1; i >= 0; i--) {
        const other = there.on[i];
        if (other !== vehicle) see(off + other.s - other.kind.length, other.v);
      }
      if (ahead.gap < Infinity) return;
      off += next.length;
      piece = next;
      from = there;
    }
  }

  // What another moves on the same lanes: only what goes the same way and lies before one, within its breadth.
  const foreign = [],
    ABREAST = 2.2,
    here = {};
  function lookRound(vehicle) {
    placeOn(vehicle.piece, vehicle.s, here);
    for (const { x, z, yaw, v, length } of foreign) {
      const [ox, oz] = [x - here.x, z - here.z];
      if (Math.abs(ox) > driving.sight || Math.abs(oz) > driving.sight) continue;
      const gap = ox * here.dx + oz * here.dz - length / 2,
        aside = Math.abs(ox * here.dz - oz * here.dx),
        along = Math.sin(yaw) * here.dx + Math.cos(yaw) * here.dz;
      if (gap < -length || gap >= ahead.gap || aside > ABREAST + Math.max(0, gap) * 0.06 || along < 0.3) continue;
      ahead.gap = gap;
      ahead.v = v * along;
    }
  }
  const mostAt = ({ every, most }, s) => most[Math.min(most.length - 1, Math.max(0, Math.floor(s / every)))];

  // Who is about, but for the rounds.
  const about = () => vehicles.length - outside.length - vehicles.filter(({ round }) => round).length;
  function leave(vehicle) {
    const { on } = state(vehicle.piece);
    on.splice(on.indexOf(vehicle), 1);
    if (vehicle.admitted) laneState[vehicle.piece.to].due -= vehicle.kind.length + driving.gap;
    // all it still holds behind it is free
    const { travelled } = vehicle;
    vehicle.travelled = Infinity;
    letGo(vehicle);
    vehicle.travelled = travelled;
    for (const each of [...laneState, ...linkState]) if (each.left === vehicle) each.left = null;
    vehicle.isOut = true;
    vehicle.admitted = false;
    outside.push(vehicle);
  }
  function comeIn(seconds) {
    if (!outside.length || !entrances.length || seconds < isDue || about() >= Math.floor(count * busy(seconds))) return;
    isDue = seconds + 0.5 + random() * 2;
    const link = entrances[Math.floor(random() * entrances.length)],
      lane = lanes[link.to],
      own = laneState[lane.id],
      last = own.on.at(-1);
    if (own.due > 0 || (last && last.s - last.kind.length < driving.gap + 8)) return;
    const vehicle = outside.shift();
    Object.assign(vehicle, {
      piece: lane,
      s: 0,
      v: lane.pace * 0.7,
      isOut: false,
      admitted: false,
      arrived: Infinity,
      served: false,
      turning: null,
      waits: 0,
    });
    vehicle.trail.fill(link);
    vehicle.next = nextFor(vehicle);
    own.on.push(vehicle);
  }

  // Whether a vehicle at the head of its lane may go onto its link now.
  function admits(vehicle, seconds) {
    const lane = vehicle.piece,
      link = vehicle.next,
      to = lanes[link.to],
      light = lightOf(lane, seconds),
      away = lane.stop - vehicle.s;
    if (light === SIGNAL.stop) return false;
    if (light === SIGNAL.amber && (vehicle.v * vehicle.v) / (2 * vehicle.kind.brakes) < away) return false;
    if (lane.reaches !== null && peopleOn(lane.reaches) > 0) return false;
    if (to.leaves !== null && peopleOn(to.leaves) > 0) return false;
    // room to leave the junction and the crossing behind it
    const there = laneState[to.id],
      last = there.on[there.on.length - 1],
      room = (last ? last.s - last.kind.length + Math.min(last.v * 2, 12) : Infinity) - there.due,
      far = to.leavesAt ? to.leavesAt[1] : 0;
    if (room < vehicle.kind.length + driving.gap + far) return false;
    for (const id of link.crosses) if (linkState[id].users > 0) return false;
    // who else wants to cross, and goes first
    for (const id of link.crosses) {
      const other = lanes[links[id].from],
        first = headOf(other);
      if (!first && other.rank > lane.rank && comesTo(other) < driving.give && seconds - vehicle.arrived <= driving.patience) return false;
      if (!first || first === vehicle || first.next !== links[id] || first.admitted || first.waits > 0) continue;
      const otherAway = other.stop - first.s;
      if (otherAway > driving.give || lightOf(other, seconds) !== SIGNAL.go) continue;
      const patient = seconds - vehicle.arrived > driving.patience,
        turnsOver = link.turn === 'left' && links[id].turn !== 'left' && other.rank >= lane.rank && isLit(link);
      if (other.rank > lane.rank || turnsOver) {
        if (!patient && (first.v > 0.4 || first.arrived <= vehicle.arrived)) return false;
      } else if (other.rank === lane.rank && first.arrived < vehicle.arrived - 0.01 && first.v < 0.4 && !isLit(link)) return false;
    }
    return true;
  }
  const headOf = lane => laneState[lane.id].on[0];
  // How far from the junction ahead of an empty lane the next is who comes into it, metres.
  function comesTo(lane) {
    let least = Infinity;
    if (lane.stop < driving.give)
      for (const link of into[lane.id])
        for (const { s, v } of linkState[link.id].on) if (v > 1) least = Math.min(least, lane.stop + link.length - s);
    return least;
  }

  function admit(vehicle) {
    const lane = vehicle.piece,
      link = vehicle.next,
      to = lanes[link.to],
      length = vehicle.kind.length,
      toEnd = vehicle.travelled + lane.length - vehicle.s;
    vehicle.admitted = true;
    linkState[link.id].users++;
    laneState[to.id].due += length + driving.gap;
    vehicle.clearing.push(['link', link.id, toEnd + link.length + length]);
    if (lane.reaches !== null) {
      held.set(lane.reaches, held.get(lane.reaches) + 1);
      vehicle.clearing.push(['crossing', lane.reaches, toEnd - lane.length + lane.reachesAt[1] + length + 0.4]);
    }
    if (to.leaves !== null) {
      held.set(to.leaves, held.get(to.leaves) + 1);
      vehicle.clearing.push(['crossing', to.leaves, toEnd + link.length + to.leavesAt[1] + length + 0.4]);
    }
  }

  function moveOn(vehicle) {
    const { piece } = vehicle,
      own = state(piece),
      next = piece.links ? vehicle.next : lanes[piece.to];
    vehicle.s -= piece.length;
    own.on.splice(own.on.indexOf(vehicle), 1);
    own.left = vehicle;
    own.leftAt = vehicle.travelled - vehicle.s;
    for (let i = TRAIL - 1; i > 0; i--) vehicle.trail[i] = vehicle.trail[i - 1];
    vehicle.trail[0] = piece;
    vehicle.piece = next;
    state(next).on.push(vehicle);
    if (next.links) {
      laneState[next.id].due -= vehicle.kind.length + driving.gap;
      if (vehicle.round) vehicle.step = (vehicle.step + 1) % vehicle.round.lanes.length;
      vehicle.next = nextFor(vehicle);
      vehicle.admitted = false;
      vehicle.arrived = Infinity;
      vehicle.served = false;
      vehicle.turning = null;
    }
  }

  function letGo(vehicle) {
    const { clearing } = vehicle;
    for (let i = clearing.length - 1; i >= 0; i--) {
      if (vehicle.travelled < clearing[i][2]) continue;
      const [what, id] = clearing[i];
      if (what === 'link') linkState[id].users--;
      else held.set(id, held.get(id) - 1);
      clearing.splice(i, 1);
    }
  }

  // How hard a vehicle may press on for something that stands or moves so far ahead (the intelligent driver's rule).
  const pressing = (vehicle, gap, v) => {
    const { gains, brakes } = vehicle.kind,
      wanted = driving.gap + Math.max(0, vehicle.v * driving.headway + (vehicle.v * (vehicle.v - v)) / (2 * Math.sqrt(gains * brakes)));
    return (wanted / Math.max(0.05, gap)) ** 2;
  };

  function drive(vehicle, dt, seconds) {
    const { piece, kind } = vehicle,
      onLane = Boolean(piece.links);
    let pace = Math.min(kind.pace, (piece.paces ? mostAt(piece.paces, vehicle.s) : piece.pace) * vehicle.eager),
      press = 0,
      stop = Infinity; // metres to a place it has to stop at
    lookAhead(vehicle);
    if (foreign.length) lookRound(vehicle);
    if (ahead.gap < driving.sight) press = pressing(vehicle, ahead.gap, ahead.v);
    if (onLane) {
      const away = piece.stop - vehicle.s;
      if (away < 38) vehicle.turning = vehicle.next.turn;
      // slows for the bend it is about to take
      pace = Math.min(pace, Math.sqrt(vehicle.next.pace ** 2 + 2 * kind.brakes * 0.7 * Math.max(0, piece.length - vehicle.s)));
      if (!vehicle.admitted) {
        if (away < 3 && vehicle.arrived === Infinity) vehicle.arrived = seconds;
        const reach = (vehicle.v * vehicle.v) / (2 * kind.brakes) + vehicle.v * 0.8 + 3;
        if (away < reach && headFor(vehicle) && admits(vehicle, seconds)) admit(vehicle);
        else stop = away + driving.gap; // the rule leaves its gap before what it stops for; before a line none is wanted
      }
      const at = vehicle.round?.stops.get(piece.id) ?? piece.halt?.at,
        stay = piece.halt?.stay ?? driving.dwell;
      if (at !== undefined && !vehicle.served) {
        const off = at - vehicle.s;
        if (off > -0.6) stop = Math.min(stop, off + driving.gap);
        if (off < 0.9 && vehicle.v < 0.25) {
          if (vehicle.waits <= 0) vehicle.waits = stay[0] + random() * (stay[1] - stay[0]);
          vehicle.waits -= dt;
          if (vehicle.waits <= 0) {
            vehicle.waits = 0;
            vehicle.served = true;
          }
        }
      }
    }
    if (stop < driving.sight) press = Math.max(press, pressing(vehicle, stop, 0));
    const free = vehicle.v > pace ? -((vehicle.v - pace) * 1.4) : kind.gains * (1 - (vehicle.v / pace) ** 4);
    let gain = Math.max(-driving.hard, free > 0 ? Math.min(free, kind.gains * (1 - press)) : free - kind.gains * press);
    if (vehicle.waits > 0) gain = Math.min(gain, -1);
    let v = Math.max(0, vehicle.v + gain * dt);
    // never into what is ahead, whatever the rule says
    const least = Math.min(ahead.gap - 0.35, stop - driving.gap + 0.25);
    if (v * dt > least) v = Math.max(0, least / dt);
    vehicle.braking = gain < -0.7 || (v < 0.05 && !kind.slender);
    vehicle.v = v;
    vehicle.s += v * dt;
    vehicle.travelled += v * dt;
    if (vehicle.s >= piece.length) moveOn(vehicle);
    if (busy && vehicle.piece.isAway && about() > count * busy(seconds)) leave(vehicle);
    if (vehicle.clearing.length) letGo(vehicle);
  }
  // Whether nobody but who may be passed stands between a vehicle and the junction.
  const headFor = vehicle => {
    const { on } = state(vehicle.piece);
    for (const other of on) {
      if (other === vehicle) return true;
      if (!pass(vehicle, other)) return false;
    }
    return true;
  };

  // Keeps the foremost first where a car has gone by a rider.
  const inOrder = list => {
    for (let i = 1; i < list.length; i++)
      for (let j = i; j > 0 && list[j].s > list[j - 1].s; j--) {
        const other = list[j];
        list[j] = list[j - 1];
        list[j - 1] = other;
      }
  };

  // at an hour when few are about the rest begin outside
  let begun = !entrances.length;
  function begin(seconds) {
    begun = true;
    const most = Math.floor(count * busy(seconds)),
      free = vehicles.filter(({ round }) => !round);
    for (const vehicle of free.slice(most)) leave(vehicle);
  }

  return {
    vehicles,
    update(dt, seconds) {
      if (!begun) begin(seconds);
      if (busy) comeIn(seconds);
      if (others) foreign.splice(0, Infinity, ...others());
      const steps = Math.max(1, Math.ceil(dt / driving.longest));
      for (let step = 0; step < steps; step++) {
        const now = seconds - (dt * (steps - 1 - step)) / steps;
        for (const vehicle of vehicles) if (!vehicle.isOut) drive(vehicle, dt / steps, now);
        for (const { on } of laneState) if (on.length > 1) inOrder(on);
        for (const { on } of linkState) if (on.length > 1) inOrder(on);
      }
    },
    onCrossing: id => held.get(id) ?? 0,
    near(id) {
      const { leg, end } = crossings.get(id);
      let least = Infinity;
      for (const lane of lanes) {
        if (lane.leg !== leg) continue;
        const coming = lane.reaches === id,
          span = coming ? lane.reachesAt : lane.leaves === id ? lane.leavesAt : null;
        if (!span || (end !== (lane.reversed ? 0 : 1)) === coming) continue;
        for (const other of laneState[lane.id].on) {
          const off = span[0] - other.s;
          if (off > 0 && other.v > 0.5) least = Math.min(least, off / other.v);
        }
      }
      return least;
    },
    behind(vehicle, back, out) {
      let piece = vehicle.piece,
        distance = vehicle.s - back;
      for (let i = 0; distance < 0 && i < TRAIL; i++) {
        // who has just come in from outside the map comes straight in
        if (piece.isAway) {
          placeOn(piece, 0, out);
          out.x += out.dx * distance;
          out.z += out.dz * distance;
          return out;
        }
        piece = vehicle.trail[i];
        distance += piece.length;
      }
      return placeOn(piece, Math.max(0, distance), out);
    },
  };
}
