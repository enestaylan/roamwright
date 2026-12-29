// A game with a ball: it goes on, inside its lines, nobody in another, and whoever is told to stop is gone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bindBody } from '../geometry/bodies/skeleton.js';
import { PLAYS, playPose } from '../motion/crowds/crowd-play-pose.js';
import { COURT_GAME, createCourtGame } from '../motion/towns/court-game.js';

const court = { x: 40, z: -12, yaw: 0.7, y: 2, long: 28, wide: 15 };
const inCourt = ({ ax, az }) => {
  const [dx, dz] = [ax - court.x, az - court.z];
  return [dx * Math.cos(court.yaw) - dz * Math.sin(court.yaw), dx * Math.sin(court.yaw) + dz * Math.cos(court.yaw)];
};

test('they play on both halves, throw and score, and nobody runs through another or off the floor', () => {
  const game = createCourtGame({ court, many: 5, seed: 2 }),
    seen = new Set();
  let [least, most, highest, tooNear] = [9, -9, 0, 0];
  for (let i = 0; i < 60 * 240; i++) {
    game.update(1 / 60, 18);
    for (const figure of game.figures) {
      const [u, v] = inCourt(figure);
      assert.ok(Math.abs(u) < 15 && Math.abs(v) < 8.2, `${u.toFixed(1)}, ${v.toFixed(1)}`);
      assert.ok(Number.isFinite(figure.yaw) && figure.speed <= COURT_GAME.pace + 0.01);
      assert.ok(figure.play.as in PLAYS && figure.play.share >= 0 && figure.play.share <= 1);
      seen.add(figure.play.as);
    }
    game.figures.forEach((one, k) => game.figures.slice(k + 1).forEach(other => (tooNear += Math.hypot(one.ax - other.ax, one.az - other.az) < 0.4)));
    const [u] = inCourt({ ax: game.ball.x, az: game.ball.z });
    [least, most, highest] = [Math.min(least, u), Math.max(most, u), Math.max(highest, game.ball.y - court.y)];
    assert.ok(game.ball.y - court.y >= COURT_GAME.ball - 0.01, `the ball in the floor, ${game.ball.y}`);
  }
  assert.ok(least < -8 && most > 8, `the ball from ${least.toFixed(1)} to ${most.toFixed(1)}`);
  assert.ok(highest > COURT_GAME.hoop[1], `as high as ${highest.toFixed(1)} m`);
  assert.ok(game.score[0] > 0 && game.score[1] > 0, game.score.join(':'));
  assert.ok(tooNear < 60, `${tooNear} times in one another`);
  for (const as of ['ready', 'hold', 'dribble', 'reach', 'guard']) assert.ok(seen.has(as), as);
}); // prettier-ignore

test('they come at their hour and go after it', () => {
  const game = createCourtGame({ court, many: 3, hours: [[17, 0], [17.1, 1], [21, 1], [21.1, 0]], hour: 12 }); // prettier-ignore
  assert.equal(game.ball.on, false);
  assert.ok(game.figures.every(({ out }) => out === 0));
  game.update(1 / 60, 18);
  assert.ok(game.ball.on && game.figures.length === 6 && game.figures.every(({ out }) => out === 1));
});

test('the arms of each go to where they are wanted, by as much as is told', () => {
  for (const as of Object.keys(PLAYS)) {
    const body = bindBody();
    body.right.upper.rotation.x = 0.3;
    playPose(body, { as, share: 0 }, 0);
    assert.ok(Math.abs(body.right.upper.rotation.x - 0.3) < 1e-9);
    playPose(body, { as, share: 1, beat: 0.5 }, 0);
    assert.ok(Math.abs(body.left.upper.rotation.x - PLAYS[as][1][0]) < 0.2, as);
  }
});
