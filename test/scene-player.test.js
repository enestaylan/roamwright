import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScenePlayer } from '../runtime/films/scene-player.js';

const settled = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)));

function stage(over = {}) {
  const said = [],
    playback = { ev: { dur: 10, narration: ['one', 'two'] }, ready: true, ending: false, t: 0, cap: -1, held: false },
    sound = { muted: false, mute: on => (sound.muted = on) },
    player = createScenePlayer({
      playback,
      restage: () => {
        said.push('restaged');
        playback.t = 0;
      },
      setCurtain: on => said.push(on ? 'curtain' : 'lifted'),
      showCaption: text => said.push(text),
      onLanded: () => said.push('landed'),
      sound,
      ...over,
    });
  player.setWorldStep(dt => (playback.t += dt));
  return { player, playback, said, sound };
}

test('a seek lands behind the curtain, which lifts a few held frames later', async () => {
  const { player, playback, said, sound } = stage();
  player.seekTo(6);
  assert.equal(sound.muted, true);
  await settled();
  assert.ok(Math.abs(playback.t - 6) < 1e-6);
  assert.equal(sound.muted, false);
  assert.deepEqual(said, ['curtain', 'two', 'landed']);
  assert.equal(playback.held, true);
  for (let i = 0; i < 4; i++) player.tick();
  assert.equal(playback.held, false);
  assert.equal(said.at(-1), 'lifted');
  player.seekTo(1);
  await settled();
  assert.ok(said.includes('restaged'));
});

test('a pause holds the world, and a scene begun or ended plays on', () => {
  const { player, playback } = stage();
  player.togglePause();
  assert.equal(player.paused && playback.held, true);
  player.reset();
  assert.equal(player.paused || playback.held, false);
});

test('nothing answers until the scene stands ready on a settled arrival', () => {
  let here = false;
  const { player, playback, said } = stage({ isSettled: () => here });
  player.togglePause();
  player.seekTo(3);
  here = true;
  playback.ready = false;
  player.togglePause();
  assert.equal(player.paused, false);
  assert.deepEqual(said, []);
});
