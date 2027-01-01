/**
 * A world's sound, synthesised with the Web Audio API (nothing is loaded): a context prepared on demand, a master
 * gain whose mute fades, looping beds of filtered noise (wind, water, a crowd, talk, rain, a distant battle) whose levels the
 * world sets, sounds placed in the world or somewhere round the listener, the listener carried with the camera, the walker's
 * footfalls by stride, and the synthesised voices of `sound-voices.js`, `sound-impacts.js`, `sound-powers.js` and `sound-calls.js`.
 *
 * Every voice does nothing while the soundscape cannot sound (`ready()`: muted, never unmuted, or a context the browser holds
 * suspended), so a muted page and a headless browser make no node and log no warning.
 *
 * Nothing here reads a DOM global or `three`: the window the context comes from, where the listener stands and looks, and the
 * ground's height are passed in.
 *
 * ```js
 * const sound = createSoundscape({ listenerAt: () => camera.position, listenerMatrix: () => camera.matrixWorld.elements });
 * sound.ready(); // false until the visitor first asks for sound
 * ```
 *
 * @level world
 * @need sound: wind, water, a crowd, footsteps, with no recordings
 * @module
 */

import { callVoices } from './sound-calls.js';
import { fallVoices } from './sound-falls.js';
import { impactVoices } from './sound-impacts.js';
import { powerVoices } from './sound-powers.js';
import { practiceVoices } from './practice-sounds.js';
import { townVoices } from './sound-town.js';
import { soundVoices } from './sound-voices.js';
import { createNoiseLoop, createSpatialPanner, placeListenerAt } from './spatial-audio.js';

const ORIGIN = Object.freeze({ x: 0, y: 0, z: 0 });

/**
 * The beds a soundscape loops from its start, silent until the world raises them (`bedTo`), in the order they are made: each a
 * cut of noise (`pink` for air, else brown) through one filter.
 * @type {ReadonlyArray<{ name: string, type: BiquadFilterType, frequency: number, q: number, pink?: boolean }>}
 */
export const SOUND_BEDS = Object.freeze([
  { name: 'wind', type: 'lowpass', frequency: 380, q: 0.4, pink: true },
  { name: 'water', type: 'lowpass', frequency: 900, q: 0.3 },
  { name: 'stream', type: 'bandpass', frequency: 1350, q: 0.45 },
  { name: 'crowd', type: 'bandpass', frequency: 240, q: 1.2 },
  { name: 'talk', type: 'bandpass', frequency: 520, q: 0.9 },
  { name: 'rain', type: 'highpass', frequency: 700, q: 0.3 },
  { name: 'battle', type: 'bandpass', frequency: 320, q: 0.85, pink: true },
]);

/**
 * Makes a silent soundscape. A touch can `prepare()` the audio device while the picture loads. Only `mute(false)` connects sound. Call `update(dt)` once a frame.
 *
 * @param {object} [options]
 * @param {object} [options.host=globalThis] The window the sound belongs to: its `AudioContext` (or `webkitAudioContext`) and
 *   the `pointerdown` and `keydown` events that wake a suspended context.
 * @param {() => { x: number, y: number, z: number }} [options.listenerAt] Where the listener stands (the camera), metres.
 * @param {() => ArrayLike<number> | null} [options.listenerMatrix] The listener's world matrix, 16 numbers in column order (a
 *   camera's `matrixWorld.elements`): the ears are placed and turned by it each frame. Without it they stay at the origin.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground's height at (x, z), metres: `around` places sounds over it.
 * @param {(x: number, z: number) => boolean} [options.hardGround] Whether the ground at (x, z) is hard (paving, rock): hooves ring on it.
 * @param {() => number} [options.walkingSpeed] The walker's speed over the ground, metres a second, or 0 while not walking on it.
 * @param {(sound: object) => void} [options.onFootfall] Plays one of the walker's footfalls (by default a `footstep` on earth).
 * @param {(sound: object, now: number) => void} [options.onTick] The world's own sound of the place, called every
 *   `tickSeconds` while the soundscape sounds: it raises and lowers the beds and plays the place's calls.
 * @param {Record<string, Function>} [options.voices] The world's own voices, mixed in beside the engine's (`this` is the soundscape).
 * @param {ReadonlyArray<object>} [options.beds=SOUND_BEDS] The looping beds, as `SOUND_BEDS`.
 * @param {() => number} [options.random] Numbers in [0, 1) for each voice's variety (Math.random by default).
 * @param {number} [options.volume=0.7] The master gain.
 * @param {number} [options.muteFade=0.05] Seconds the sound takes to fall silent or come back, so it does not click.
 * @param {number} [options.noiseSeconds=8] Seconds of the noise every bed and voice is cut from: long, so its loop is not heard.
 * @param {number} [options.seam=0.25] Seconds over which the noise's end is blended into its start, so its loop has no click.
 * @param {number} [options.nearDistance=10] Metres within which a placed sound is heard at full level; past it, as one over distance.
 * @param {number} [options.farDistance=160] Metres beyond which a placed sound is not played, unless it says otherwise.
 * @param {number} [options.hoofHeard=45] Metres within which a hoof's strike is heard.
 * @param {number} [options.stride=1.5] Metres the walker covers between two footfalls.
 * @param {number} [options.leastWalk=0.8] Metres a second under which the walker is standing, not walking.
 * @param {number} [options.tickSeconds=0.25] Seconds between two calls of `onTick`.
 * @returns {object} The soundscape: `ctx`, `master`, `noise`, `beds`, `muted`, the methods below, and every voice.
 */
export function createSoundscape({
  host = globalThis,
  listenerAt = () => ORIGIN,
  listenerMatrix = () => null,
  groundAt = () => 0,
  hardGround = () => false,
  walkingSpeed = () => 0,
  onFootfall = sound => sound.footstep('earth', 1),
  onTick = () => {},
  voices = {},
  beds = SOUND_BEDS,
  random = () => Math.random(),
  volume = 0.7,
  muteFade = 0.05,
  noiseSeconds = 8,
  seam = 0.25,
  nearDistance = 10,
  farDistance = 160,
  hoofHeard = 45,
  stride = 1.5,
  leastWalk = 0.8,
  tickSeconds = 0.25,
} = {}) {
  const sound = {
    /** The audio context, null until prepared or unmuted. */
    ctx: null,
    /** The master gain everything is heard through. */
    master: null,
    /** The noise every bed and voice is cut from (brown, with a little white), once unmuted. */
    noise: null,
    /** The looping beds by name, each `{ gain, filter }`, once unmuted. */
    beds: {},
    /** Whether the sound is muted. A new soundscape is. */
    muted: true,
    noiseSeconds,
    hoofHeard,
    random,
    listenerAt,
    groundAt,
    hardGround,
    spot: null, // the panner a voice being played is sent through (`placed`), or null: heard where the listener is
    stepGone: 0, // metres walked since the last footfall
    tickLeft: 0, // seconds until the next `onTick`

    /** Whether the soundscape can sound now: unmuted, with a running context. */
    ready() {
      return !!(this.ctx && !this.muted && this.noise && this.ctx.state === 'running');
    },

    /**
     * Mutes the sound or lets it sound, fading the master over `muteFade`; the first unmute connects the voices.
     * @param {boolean} on
     */
    mute(on) {
      this.muted = on;
      if (!on && !this.noise) this.init();
      if (!on && this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(on ? 0 : volume, this.ctx.currentTime, muteFade);
    },

    /** Open the device in the visitor's gesture. Nothing connects to its output until the first unmute. */
    prepare() {
      if (this.ctx) return;
      try {
        const AudioContextClass = host.AudioContext || host.webkitAudioContext;
        if (!AudioContextClass) return;
        this.ctx = new AudioContextClass();
      } catch {
        this.ctx = null;
      }
    },

    /** Makes the master, the noise and the beds once, on demand. */
    init() {
      if (this.noise || this.muted) return;
      this.prepare();
      const context = this.ctx;
      if (!context) return;
      try {
        if (context.state === 'suspended') {
          // made without a touch or a key (a page that enters its world by itself): it sounds from the first one on
          const wake = () => context.resume().catch(() => {});
          host.addEventListener('pointerdown', wake, { once: true });
          host.addEventListener('keydown', wake, { once: true });
        }
        this.master = context.createGain();
        this.master.gain.value = this.muted ? 0 : volume;
        this.master.connect(context.destination);
        const brown = createNoiseLoop(context, { seconds: noiseSeconds, crossfade: seam }),
          pink = createNoiseLoop(context, { pink: true, seconds: noiseSeconds, crossfade: seam });
        for (const bed of beds) this.beds[bed.name] = loopBed(this, bed.pink ? pink : brown, bed, noiseSeconds - seam);
        this.noise = brown;
      } catch {
        this.master = null;
        this.ctx = null;
        void context.close?.();
      }
    },

    /** Where a voice being played is sent: the panner of the place it is placed at (`placed`), or the master. */
    out() {
      return this.spot || this.master;
    },

    /**
     * Plays `play` (one or more voices) at (x, y, z) in the world: heard from that side, fainter with distance, and not played at
     * all past `maxDistance` from the listener.
     * @param {number} x Metres.
     * @param {number} y Metres.
     * @param {number} z Metres.
     * @param {() => void} play
     * @param {number} [maxDistance=farDistance] Metres.
     */
    placed(x, y, z, play, maxDistance = farDistance) {
      if (!this.ready()) return;
      const at = listenerAt(),
        dx = x - at.x,
        dy = y - at.y,
        dz = z - at.z;
      if (dx * dx + dy * dy + dz * dz > maxDistance * maxDistance) return;
      const pan = createSpatialPanner(this.ctx, x, y, z, { referenceDistance: nearDistance });
      pan.connect(this.master);
      const previous = this.spot;
      this.spot = pan;
      try {
        play();
      } finally {
        this.spot = previous;
      }
    },

    /**
     * Plays `play` somewhere round the listener, between `near` and `far` metres off at random, `up` metres over the ground there.
     * @param {number} near Metres.
     * @param {number} far Metres.
     * @param {number} up Metres.
     * @param {() => void} play
     */
    around(near, far, up, play) {
      if (!this.ready()) return;
      const at = listenerAt(),
        a = random() * Math.PI * 2,
        d = near + random() * (far - near),
        x = at.x + Math.cos(a) * d,
        z = at.z + Math.sin(a) * d;
      this.placed(x, groundAt(x, z) + up, z, play);
    },

    /**
     * Moves a bed's level towards `level`, easing over about `seconds`.
     * @param {string} name A bed's name.
     * @param {number} level Its gain.
     * @param {number} seconds The ease's time constant.
     * @param {number} [now] The context's time it starts at (its current time).
     */
    bedTo(name, level, seconds, now = this.ctx.currentTime) {
      this.beds[name].gain.gain.setTargetAtTime(level, now, seconds);
    },

    /**
     * Moves a bed's filter towards `frequency` hertz, easing over about `seconds`.
     * @param {string} name A bed's name.
     * @param {number} frequency Hertz.
     * @param {number} seconds The ease's time constant.
     * @param {number} [now] The context's time it starts at (its current time).
     */
    bedFilterTo(name, frequency, seconds, now = this.ctx.currentTime) {
      this.beds[name].filter.frequency.setTargetAtTime(frequency, now, seconds);
    },

    /** Places the ears where the listener stands, turned as it looks: read from its matrix, so nothing is made each frame. */
    listen() {
      const elements = listenerMatrix();
      if (elements) placeListenerAt(this.ctx.listener, elements);
    },

    /**
     * Plays a footfall each `stride` metres the walker covers; the first comes soon after setting off.
     * @param {number} dt Seconds since the last frame.
     */
    footfalls(dt) {
      const speed = walkingSpeed();
      if (speed < leastWalk) {
        this.stepGone = stride * 0.6;
        return;
      }
      this.stepGone += speed * dt;
      if (this.stepGone < stride) return;
      this.stepGone -= stride;
      onFootfall(this);
    },

    /**
     * Once a frame: the ears follow the listener, the walker's footfalls, and every `tickSeconds` the world's `onTick`.
     * @param {number} dt Seconds since the last frame.
     */
    update(dt) {
      if (!this.ready()) return;
      this.listen();
      this.footfalls(dt);
      this.tickLeft -= dt;
      if (this.tickLeft > 0) return;
      this.tickLeft = tickSeconds;
      onTick(this, this.ctx.currentTime);
    },
  };
  return Object.assign(sound, soundVoices, impactVoices, powerVoices, callVoices, fallVoices, townVoices, practiceVoices, voices);
}

// One looping bed: the noise from a random rate, through its filter, into a gain that starts silent. It loops before the
// noise's last `seam` seconds, which are blended into its start (createNoiseLoop).
function loopBed(sound, noise, { type, frequency, q: sharpness }, loopEnd) {
  const context = sound.ctx,
    src = context.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  src.loopEnd = loopEnd;
  src.playbackRate.value = 0.8 + sound.random() * 0.4;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = sharpness;
  const gain = context.createGain();
  gain.gain.value = 0;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(sound.master);
  src.start();
  return { gain, filter };
}
