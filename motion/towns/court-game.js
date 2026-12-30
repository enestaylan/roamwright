/**
 * A game with a ball between two teams on a court: they run to either end, one bounces the ball, throws it on or at the hoop, the others stand free of it or before
 * whoever has it. Figures for a crowd as `createPlacePeople` gives them, and where the ball is.
 *
 * ```js
 * import { Object3D } from 'three';
 * import { createCourtGame } from 'roamwright/motion/towns/court-game.js';
 *
 * const ball = new Object3D(); // a mesh of 0.24 m
 * const game = createCourtGame({ court: { x: 0, z: 0, yaw: 0, long: 28, wide: 15 }, many: 5 });
 * game.update(1 / 60, 18); // each frame, at six in the evening
 * ball.position.copy(game.ball); // where its middle is; `createGameBall` draws one
 * ```
 *
 * @level place
 * @need a game of basketball, a training or a match, that goes on while one looks on
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { shareAt } from './place-hours.js';
import { createGaze } from './street-gaze.js';

/** How a game goes, metres and seconds. */
export const COURT_GAME = Object.freeze({
  hoop: Object.freeze([1.575, 3.05]), // from the end line, and up
  pace: 4.2, // the fastest they run, metres a second
  holds: Object.freeze([1.1, 3.2]),
  flies: 9.5, // metres a second of a ball that is thrown on
  shoots: 6.5, // from how near one throws at the hoop,
  makes: 0.5, // how often at the end of a hold, and how many go in
  ball: 0.12, // its radius
});

// Where the five of a team stand who have the ball: metres before the hoop, and to its side. Whoever is more stands between them.
const DRIBBLE = 5.6, // radians a second, the ball strikes at each half turn
  PLACES = [[7.6, 0], [5.6, -5.2], [5.6, 5.2], [1.8, -3.2], [2.6, 3.4], [9.4, 3.6], [9.4, -3.6]], // prettier-ignore
  APART = 0.85, // metres between two
  OFF = 1.25; // metres a guard stands from whoever they guard

/**
 * @param {object} o
 * @param {{ x: number, z: number, yaw?: number, y?: number, long?: number, wide?: number }} o.court Its middle, the way it lies (at 0 along x), its floor's height and its measures: basketball's unless told.
 * @param {number} [o.many=5] How many a team has, 2 to 7.
 * @param {number | [number, number][]} [o.hours=1] When they play, as `shareAt` reads it: under a half nobody is there.
 * @param {number} [o.hour=12] The hour it begins at.
 * @param {number} [o.seed=0] The same seed gives the same game.
 * @param {typeof COURT_GAME} [o.rules]
 * @returns {{ figures: object[], bodies: object[], middle: { x: number, z: number }, reach: number, ball: { x: number, y: number, z: number, on: boolean, bounces: number }, score: number[], update: (dt: number, hour?: number) => void }}
 *   `figures` for a crowd, the first team's first; `ball` where its middle is, `on` while they play, `bounces` counts the strikes on the floor; `score` how many balls went in, by team.
 */
export function createCourtGame({ court, many = 5, hours = 1, hour: begins = 12, seed = 0, rules = COURT_GAME }) {
  const { x, z, yaw = 0, y = 0, long = 28, wide = 15 } = court,
    [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    random = mulberry32(seed + 9241),
    size = clamp(Math.round(many), 2, PLACES.length),
    // [u, v] along the court and across it; the first team throws at the end of +u
    players = Array.from({ length: size * 2 }, (_, n) => ({
      ...{ team: n < size ? 0 : 1, k: n % size, u: (random() - 0.5) * 8, v: (random() - 0.5) * 8, wants: [0, 0], own: random() * 40 },
    })),
    figures = players.map(({ own }) => ({
      ...{ ax: x, az: z, ground: y, onGround: false, yaw: 0, dir: 0, speed: 0, travel: random() * 1.4, gaze: createGaze() },
      ...{ role: 'talk', dressedFor: 'sport', ph: own, s: 0.99 + random() * 0.07, home: 1, out: 1, steady: false, bag: false, play: { as: 'ready', share: 1, beat: 0 } },
    })), // prettier-ignore
    ball = { x, y: y + 1, z, on: true, bounces: 0 },
    score = [0, 0],
    at = { u: 0, v: 0, y: 1 }, // the ball, in the court's own frame
    fly = { from: [0, 0, 0], to: [0, 0, 0], since: 0, takes: 1, high: 0, isShot: false };
  let now = 0,
    holder = 0,
    until = 1.5,
    state = 'held', // 'held', 'flies' or 'falls'
    next = 0;

  const towards = team => (team ? -1 : 1),
    hoopOf = team => [towards(team) * (long / 2 - rules.hoop[0]), 0];

  function want(player, n) {
    const has = players[holder].team,
      [hoop] = hoopOf(has),
      side = towards(has),
      wander = 0.9;
    if (player.team === has) {
      const [before, across] = PLACES[player.k],
        // whoever has the ball goes for the hoop
        in_ = n === holder ? 2.2 : 0;
      player.wants[0] = hoop - side * (before - in_) + wander * Math.sin(now * 0.5 + player.own);
      player.wants[1] = across * (wide / 15) + wander * 1.4 * Math.sin(now * 0.37 + player.own * 2.3);
      return;
    }
    const other = players[has * size + player.k],
      [du, dv] = [hoop - other.u, -other.v],
      off = Math.hypot(du, dv) || 1,
      by = Math.min(OFF, off * 0.5);
    player.wants[0] = other.u + (du / off) * by;
    player.wants[1] = other.v + (dv / off) * by;
  }

  function run(player, n, dt) {
    const figure = figures[n];
    want(player, n);
    let [du, dv] = [player.wants[0] - player.u, player.wants[1] - player.v];
    const off = Math.hypot(du, dv),
      pace = off < 0.12 ? 0 : Math.min(rules.pace * (0.86 + 0.14 * Math.sin(player.own)), 0.35 + off * 1.3);
    player.speed = (player.speed ?? 0) + clamp(pace - (player.speed ?? 0), -9 * dt, 6 * dt);
    const by = Math.min(player.speed * dt, off);
    [du, dv] = off > 1e-4 ? [(du / off) * by, (dv / off) * by] : [0, 0];
    for (const other of players) {
      if (other === player) continue;
      const [pu, pv] = [player.u - other.u, player.v - other.v],
        apart = Math.hypot(pu, pv);
      if (apart >= APART) continue;
      const away = ((APART - apart) * Math.min(1, dt * 5)) / (apart || 1);
      du += (pu || 0.01) * away;
      dv += (pv || 0.01) * away;
    }
    player.u = clamp(player.u + du, -long / 2 - 0.6, long / 2 + 0.6);
    player.v = clamp(player.v + dv, -wide / 2 - 0.4, wide / 2 + 0.4);
    const moved = Math.hypot(du, dv),
      faces = player.speed > 1.1 && moved > 1e-4 ? Math.atan2(du, dv) : Math.atan2(at.u - player.u, at.v - player.v),
      wanted = n === holder && state === 'held' && player.speed <= 1.1 ? Math.atan2(hoopOf(player.team)[0] - player.u, -player.v) : faces;
    // (u, v) turned by the court's yaw is (x, z)
    figure.yaw += wrapRadians(wanted + yaw - figure.yaw) * Math.min(1, dt * 7);
    figure.dir = figure.yaw;
    figure.ax = x + player.u * cos + player.v * sin;
    figure.az = z - player.u * sin + player.v * cos;
    figure.speed = moved / Math.max(dt, 1e-4) < 0.12 ? 0 : player.speed;
    figure.travel += moved;
    figure.role = figure.speed > 0.2 ? 'walk' : 'talk';
  }

  // What each does with the arms, and how far into it they are.
  function arms(player, n, dt) {
    const { play } = figures[n],
      isHolder = n === holder && state === 'held',
      isNext = state === 'flies' && !fly.isShot && n === next && fly.takes - fly.since < 0.45,
      threw = state === 'flies' && n === holder && fly.since < 0.45,
      guards = player.team !== players[holder].team && player.k === players[holder].k && Math.hypot(at.u - player.u, at.v - player.v) < 2.6,
      as = threw || (isNext && fly.to[2] > 1.6) ? 'reach' : isNext ? 'hold' : isHolder ? (player.speed > 0.5 ? 'dribble' : 'hold') : guards ? 'guard' : 'ready',
      share = as === 'ready' ? 0.85 - 0.6 * clamp((player.speed ?? 0) / 3, 0, 1) : 1;
    if (play.as !== as) {
      play.as = as;
      play.share = Math.min(play.share, 0.35);
    }
    play.share += clamp(share - play.share, -4 * dt, 4 * dt);
  } // prettier-ignore

  function send(to, takes, high, isShot) {
    fly.from = [at.u, at.v, at.y];
    Object.assign(fly, { to, takes, high, isShot, since: 0 });
    state = 'flies';
  }

  function moveBall(dt) {
    const player = players[holder],
      figure = figures[holder];
    if (state === 'held') {
      const turn = figure.yaw - yaw,
        ahead = [Math.sin(turn), Math.cos(turn)],
        goes = player.speed > 0.5,
        beat = goes ? Math.abs(Math.sin(now * DRIBBLE)) : 1,
        [out, before] = goes ? [0.3, 0.42] : [0, 0.36];
      // (to their right as they look: -x of one who looks to +z)
      at.u = player.u + ahead[0] * before - ahead[1] * out;
      at.v = player.v + ahead[1] * before + ahead[0] * out;
      at.y = goes ? lerp(rules.ball, 0.92, beat) : 1.18;
      if (goes && Math.floor((now * DRIBBLE) / Math.PI) > Math.floor(((now - dt) * DRIBBLE) / Math.PI)) ball.bounces++;
      figure.play.beat = 1 - beat;
      if (now < until) return;
      const [hoop] = hoopOf(player.team),
        off = Math.hypot(hoop - player.u, player.v);
      at.y = 2.05;
      if (off < rules.shoots && random() < 0.55) return send([hoop, 0, rules.hoop[1] + 0.1], 0.75 + off * 0.045, 1.1 + off * 0.12, true);
      at.y = 1.3;
      next = player.team * size + ((player.k + 1 + Math.floor(random() * (size - 1))) % size);
      const other = players[next],
        far = Math.hypot(other.u - player.u, other.v - player.v);
      return send([other.u, other.v, 1.25 + 0.5 * random()], Math.max(0.35, far / rules.flies), 0.25 + far * 0.05, false);
    }
    fly.since += dt;
    const t = Math.min(1, fly.since / fly.takes);
    if (state === 'flies') {
      if (!fly.isShot) [fly.to[0], fly.to[1]] = [players[next].u, players[next].v];
      at.u = lerp(fly.from[0], fly.to[0], t);
      at.v = lerp(fly.from[1], fly.to[1], t);
      at.y = lerp(fly.from[2], fly.to[2], t) + 4 * fly.high * t * (1 - t);
      if (t < 1) return;
      if (!fly.isShot) return take(next);
      const goesIn = random() < rules.makes;
      if (goesIn) score[player.team]++;
      // straight down through the net, or off the ring into the field
      state = 'falls';
      fly.from = [at.u, at.v, at.y];
      fly.to = goesIn ? [at.u, at.v, rules.ball] : [at.u - towards(player.team) * (1.5 + random() * 2), (random() - 0.5) * 5, rules.ball];
      Object.assign(fly, { since: 0, takes: 1.5 });
      return;
    }
    if (fly.since >= 0.75 && fly.since - dt < 0.75) ball.bounces++;
    const fell = Math.min(1, fly.since / 0.75);
    at.u = lerp(fly.from[0], fly.to[0], t);
    at.v = lerp(fly.from[1], fly.to[1], t);
    at.y =
      fell < 1 ? lerp(fly.from[2], rules.ball, fell * fell) : rules.ball + 0.9 * Math.sin(Math.PI * clamp((fly.since - 0.75) / 0.75, 0, 1));
    if (t < 1) return;
    // the others have it now, whoever of them is nearest
    const others = players
      .map((each, n) => ({ n, team: each.team, off: Math.hypot(each.u - at.u, each.v - at.v) }))
      .filter(({ team }) => team !== player.team);
    take(others.reduce((best, each) => (each.off < best.off ? each : best)).n);
  }
  function take(n) {
    holder = n;
    state = 'held';
    until = now + lerp(...rules.holds, random());
  }

  function update(dt, hour = begins) {
    const plays = shareAt(hours, hour) >= 0.5;
    if (plays !== ball.on) for (const figure of figures) Object.assign(figure, { home: plays ? 1 : -1, out: plays ? 1 : 0 });
    ball.on = plays;
    if (!plays || !(dt > 0)) return;
    now += dt;
    players.forEach((player, n) => run(player, n, dt));
    moveBall(dt);
    players.forEach((player, n) => arms(player, n, dt));
    ball.x = x + at.u * cos + at.v * sin;
    ball.y = y + at.y;
    ball.z = z - at.u * sin + at.v * cos;
  }
  update(1 / 60, begins);
  return { figures, bodies: [], middle: { x, z }, reach: Math.hypot(long, wide) / 2 + 1, ball, score, update };
}
