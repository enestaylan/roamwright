/**
 * A scene's player: pausing it, and seeking to any second of it behind a curtain, for the bar (`runtime/films/scene-player-bar.js`)
 * and the keys that ask.
 *
 * A seek lands on the very state playing would have reached: the seeker (`runtime/films/scene-seek.js`) steps the world's own update
 * on in fixed steps with nothing drawn, from where the scene stands or, going back, from its first second staged afresh.
 * Meanwhile `playback.held` keeps the frame loop from stepping the world, the picture stays what it was under the curtain, and
 * the sound is muted so the steps passed over make none. Once landed the caption is set at once, the camera counts as cut, and
 * a few held frames let what follows the camera (the ground's detail, the shadows, the sky's occlusion) catch up behind the
 * curtain before it lifts, so no half-built state shows. While paused nothing moves: the loop draws the held picture and steps
 * nothing (several motions divide by their step).
 *
 * ```js
 * const playback = { ev: null, t: 0 };
 * const film = createScenePlayer({ playback, restage: () => (playback.t = 0), setCurtain() {}, showCaption() {}, sound: { muted: false, mute() {} } });
 * film.togglePause();
 * ```
 *
 * @level world
 * @need a film to pause, and to jump to any second of it
 * @module
 */
import { createNextTask } from '../frames/next-task.js';
import { SEEK_STEP, createSceneSeek } from './scene-seek.js';
import { captionIndexAt } from './scene-zones.js';

const SETTLE_FRAMES = 4; // held frames drawn behind the curtain after a seek lands, before it lifts
const SLICE_MS = 7; // milliseconds of unseen steps between two yields to the page

/**
 * @param {object} options
 * @param {object} options.playback The scene being played: `ev` (its record: `dur`, `narration`, `captionAt`), `ready`, `ending`,
 *   `t` (seconds into it) and `cap` (the caption showing, -1 for none). The player keeps `held` on it, true while the world is
 *   not to be stepped.
 * @param {() => void} options.restage Puts the scene back to its first second, as it stood when it began.
 * @param {() => boolean} [options.isSettled] False while the page is still arriving at a place: the player does not answer.
 * @param {(on: boolean) => void} options.setCurtain Draws the curtain over the picture, or lifts it.
 * @param {(text: string | null) => void} options.showCaption Shows a caption at once, or none.
 * @param {{ readonly muted: boolean, mute: (on: boolean) => void }} options.sound
 * @param {() => void} [options.onLanded] Unseen steps are over and the picture is to be drawn: what is written to the card a
 *   frame at a time is written whole, and the shot counts as cut to.
 * @returns {object} `seekTo(seconds)`, `togglePause()`, `tick()` (each held frame), `reset()` (a scene begun or ended),
 *   `finishUnseenSteps()` (after steps run unseen by others), `setWorldStep(step)` (one unseen update of the world by `dt`
 *   seconds, and whether it is only passed through), and what stands: `paused`, `seeking`, `settling`, `target`.
 */
export function createScenePlayer({ playback, restage, isSettled = () => true, setCurtain, showCaption, sound, onLanded = () => {} }) {
  let worldStep = null,
    open = false, // a seek's curtain and muting are up
    wasMuted = true, // whether the sound was muted before the seek muted it
    settle = 0, // held frames left before the curtain lifts
    paused = false,
    sought = null; // the scene the seek was asked in

  const playing = () => !!playback.ev && playback.ready && !playback.ending;
  // A chain of nested timers adds a four-millisecond wait to every slice. Post a task instead and yield more often.
  const nextTask = createNextTask();
  const seeker = createSceneSeek({
    sliceMs: SLICE_MS,
    yieldSlice: () => new Promise(nextTask),
    now: () => playback.t,
    duration: () => playback.ev?.dur ?? 0,
    restage,
    advance: (dt, intermediate) => worldStep(dt, intermediate),
    alive: () => playback.ev === sought && playing(),
    endMargin: SEEK_STEP, // the scene ends on reaching its length: a seek lands on its last moment, never past it
  });

  function refresh() {
    playback.held = paused || open || settle > 0;
  }
  // Whether the player answers: a scene stands ready (not behind its opening curtain, not ending) on a settled arrival.
  const answers = () => playing() && !!worldStep && isSettled();

  function finishUnseenSteps() {
    onLanded();
    settle = SETTLE_FRAMES;
    refresh();
  }

  function close() {
    if (!open) return;
    open = false;
    if (!wasMuted) sound.mute(false);
    const { ev: scene } = playback;
    if (scene === sought && playing()) {
      // the caption of the moment landed on, shown at once (playing fades it in a beat after its time)
      playback.cap = captionIndexAt(playback.t, scene.dur, scene.narration.length, scene.captionAt);
      showCaption(playback.cap >= 0 ? scene.narration[playback.cap] : null);
      finishUnseenSteps();
    } else {
      settle = 0;
      setCurtain(false);
    }
    sought = null;
    refresh();
  }

  return {
    setWorldStep(step) {
      worldStep = step;
    },
    // Goes to the scene's second `t` (clamped into it, from its first step to its last). One asked while another runs takes its place.
    seekTo(t) {
      if (!answers()) return;
      if (!open) {
        open = true;
        sought = playback.ev;
        wasMuted = sound.muted;
        if (!wasMuted) sound.mute(true);
        setCurtain(true);
      }
      settle = 0;
      refresh();
      // no earlier than the first step: a scene's first cues run in its first update, so a restaged scene still at 0 shows
      // the cast and the light where the last seek left them, a state playing never shows
      seeker.seek(Math.max(t, SEEK_STEP)).then(
        () => {
          if (!seeker.busy) close(); // the last of the seeks asked for has landed (or the scene ended under it)
        },
        error => {
          console.warn('scene seek', error);
          seeker.cancel();
          close();
        },
      );
    },
    togglePause() {
      if (!answers()) return;
      paused = !paused;
      refresh();
    },
    tick() {
      if (settle > 0 && --settle === 0) {
        setCurtain(false);
        refresh();
      }
    },
    reset() {
      seeker.cancel();
      paused = false;
      settle = 0;
      if (open) close();
      setCurtain(false);
      refresh();
    },
    finishUnseenSteps,
    get paused() {
      return paused;
    },
    get seeking() {
      return seeker.busy || open;
    },
    get settling() {
      return settle > 0;
    },
    get target() {
      return seeker.target;
    },
  };
}
