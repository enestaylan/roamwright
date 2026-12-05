/**
 * Synthesised voices of bodies and their gear: footfalls on each kind of ground, a hoof's strike, a splash, steel on steel or on
 * a shield, a blade drawn and sheathed, a bow loosed alone or in a volley, and the rustle of clothes and harness. Each takes only
 * numbers and flags, cuts what it needs from the soundscape's noise, and is sent where the soundscape says (`out()`).
 *
 * They are methods of a soundscape made by `createSoundscape` (`this` is the soundscape) and do nothing while it cannot sound.
 * @module
 */

import { clamp } from '../math/scalar.js';

const SILENT = 0.0001; // the gain an envelope starts from and falls to: exponential ramps cannot reach 0

// Plays a cut of the soundscape's noise through a filter and a gain from `start` to `stop` (seconds on its clock), taken from a
// random place in the noise; the caller has set the filter and the envelope.
function noiseThrough(sound, src, f, g, start, stop) {
  src.connect(f);
  f.connect(g);
  g.connect(sound.out());
  src.start(start, sound.random() * (sound.noiseSeconds - 1));
  src.stop(stop);
}

/**
 * The voices of bodies and gear, mixed into every soundscape.
 */
export const impactVoices = {
  /**
   * One footfall: a gritty scuff on earth (low-passed noise), a soft hiss on sand, a sharp click on stone, a hollow thump under
   * a scuff on wooden boards. Any other surface sounds as earth.
   * @param {'earth' | 'sand' | 'stone' | 'wood'} [surface='earth']
   * @param {number} [weight=1] How heavily it falls, 0.25 (a light step) to 1.4 (a heavy run): its loudness.
   */
  footstep(surface = 'earth', weight = 1) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime,
      w = clamp(weight, 0.25, 1.4);
    const src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    src.buffer = this.noise;
    if (surface === 'stone') {
      src.playbackRate.value = 0.95 + this.random() * 0.3;
      f.type = 'bandpass';
      f.frequency.value = 1550 + this.random() * 520;
      f.Q.value = 1.5;
      g.gain.setValueAtTime(SILENT, t);
      g.gain.exponentialRampToValueAtTime(0.072 * w, t + 0.009);
      g.gain.exponentialRampToValueAtTime(SILENT, t + 0.072);
    } else if (surface === 'sand') {
      src.playbackRate.value = 0.8 + this.random() * 0.25;
      f.type = 'bandpass';
      f.frequency.value = 640 + this.random() * 240;
      f.Q.value = 0.75;
      g.gain.setValueAtTime(SILENT, t);
      g.gain.exponentialRampToValueAtTime(0.085 * w, t + 0.018);
      g.gain.exponentialRampToValueAtTime(SILENT, t + 0.16);
    } else if (surface === 'wood') {
      // a hollow thump of the boards, under the sole's crisp scuff
      const o = c.createOscillator(),
        og = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(165 + this.random() * 35, t);
      o.frequency.exponentialRampToValueAtTime(86, t + 0.075);
      og.gain.setValueAtTime(SILENT, t);
      og.gain.exponentialRampToValueAtTime(0.075 * w, t + 0.008);
      og.gain.exponentialRampToValueAtTime(SILENT, t + 0.085);
      o.connect(og);
      og.connect(this.out());
      o.start(t);
      o.stop(t + 0.1);
      src.playbackRate.value = 0.9 + this.random() * 0.25;
      f.type = 'bandpass';
      f.frequency.value = 980 + this.random() * 350;
      f.Q.value = 1.2;
      g.gain.setValueAtTime(SILENT, t);
      g.gain.exponentialRampToValueAtTime(0.052 * w, t + 0.01);
      g.gain.exponentialRampToValueAtTime(SILENT, t + 0.09);
    } else {
      src.playbackRate.value = 0.88 + this.random() * 0.28;
      f.type = 'lowpass';
      f.frequency.value = 390 + this.random() * 160;
      f.Q.value = 0.7;
      g.gain.setValueAtTime(SILENT, t);
      g.gain.exponentialRampToValueAtTime(0.105 * w, t + 0.012);
      g.gain.exponentialRampToValueAtTime(SILENT, t + 0.135);
    }
    noiseThrough(this, src, f, g, t, t + 0.22);
  },

  /**
   * One hoof striking the ground at (x, y, z) in the world: a dull knock on soft ground, a ringing clack on hard ground
   * (`hardGround(x, z)` of the soundscape), harder at a gallop. Not played past the soundscape's `hoofHeard` metres.
   * @param {number} x Metres.
   * @param {number} y Metres.
   * @param {number} z Metres.
   * @param {number} speed The horse's speed, metres a second (8 and over strikes hardest).
   */
  hoofbeat(x, y, z, speed) {
    if (!this.ready()) return;
    const at = this.listenerAt();
    if (Math.hypot(x - at.x, z - at.z) > this.hoofHeard) return;
    const c = this.ctx,
      hard = this.hardGround(x, z),
      k = 0.5 + 0.5 * Math.min(1, speed / 8);
    this.placed(x, y, z, () => {
      const t = c.currentTime,
        src = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain();
      src.buffer = this.noise;
      f.type = 'bandpass';
      f.frequency.value = hard ? 1100 + this.random() * 400 : 170 + this.random() * 60;
      f.Q.value = hard ? 3 : 1.2;
      g.gain.setValueAtTime(SILENT, t);
      g.gain.exponentialRampToValueAtTime((hard ? 0.16 : 0.3) * k, t + 0.006);
      g.gain.exponentialRampToValueAtTime(SILENT, t + (hard ? 0.09 : 0.12));
      noiseThrough(this, src, f, g, t, t + 0.15);
    });
  },

  /**
   * A splash: a falling band of noise, from a foot in a ford (about 0.3) to a body thrown into a river (5).
   * @param {number} [size=1] Its loudness and length (0.25 to 0.6 s).
   */
  splash(size = 1) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime,
      dur = clamp(0.28 + size * 0.08, 0.25, 0.6),
      src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    src.buffer = this.noise;
    f.type = 'bandpass';
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(980, t);
    f.frequency.exponentialRampToValueAtTime(360, t + dur);
    g.gain.setValueAtTime(SILENT, t);
    g.gain.exponentialRampToValueAtTime(0.075 * clamp(size * 0.5, 0.4, 1.2), t + 0.04);
    g.gain.exponentialRampToValueAtTime(SILENT, t + dur);
    noiseThrough(this, src, f, g, t, t + dur + 0.05);
  },

  /**
   * A blow met at close quarters: blade on blade rings in three partials over a snap; a blow on a shield is a deep knock with a
   * short ring of its rim.
   * @param {boolean} [shield=false] Whether a shield took it.
   * @param {boolean} [heavy=false] A heavy weapon: lower, longer and a quarter louder.
   */
  clash(shield = false, heavy = false) {
    if (!this.ready()) return;
    const scale = heavy ? 1.25 : 1;
    if (shield) {
      const c = this.ctx,
        t = c.currentTime,
        o = c.createOscillator(),
        g = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(165 + this.random() * 30, t);
      o.frequency.exponentialRampToValueAtTime(68, t + 0.12);
      g.gain.setValueAtTime(SILENT, t);
      g.gain.exponentialRampToValueAtTime(0.2 * scale, t + 0.006);
      g.gain.exponentialRampToValueAtTime(SILENT, t + 0.17);
      o.connect(g);
      g.connect(this.out());
      o.start(t);
      o.stop(t + 0.19);
      this.tone(1250 + this.random() * 380, 0, 0.13, 0.028 * scale, 'triangle');
      this.crack(0.095 * scale);
      return;
    }
    const base = heavy ? 1450 : 1850;
    this.tone(base + this.random() * 650, 0, heavy ? 0.28 : 0.2, 0.052 * scale, 'triangle');
    this.tone(base * 1.68 + this.random() * 820, 0, 0.13, 0.028 * scale, 'square');
    this.tone(base * 2.35 + this.random() * 500, 0.01, 0.09, 0.014 * scale, 'sine');
    this.crack(0.11 * scale);
  },

  /** Steel on steel: a light blade-on-blade `clash`. */
  clang() {
    this.clash(false, false);
  },

  /**
   * A blade drawn from its scabbard: a rising metallic whisper, then a brief ring of steel.
   * @param {boolean} [heavy=false] A heavy blade: lower and longer.
   */
  drawBlade(heavy = false) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime,
      dur = heavy ? 0.42 : 0.3,
      src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    src.buffer = this.noise;
    f.type = 'bandpass';
    f.Q.value = 3.2;
    f.frequency.setValueAtTime(heavy ? 1250 : 1750, t);
    f.frequency.exponentialRampToValueAtTime(heavy ? 3200 : 4100, t + dur);
    g.gain.setValueAtTime(SILENT, t);
    g.gain.exponentialRampToValueAtTime(0.048, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(SILENT, t + dur);
    noiseThrough(this, src, f, g, t, t + dur + 0.05);
    this.tone(heavy ? 1950 : 2550, dur * 0.35, 0.16, 0.014, 'sine');
  },

  /**
   * A blade sheathed: a falling metallic slide that ends in the quiet click of the hilt seating.
   * @param {boolean} [heavy=false] A heavy blade: lower and longer.
   */
  sheatheBlade(heavy = false) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime,
      dur = heavy ? 0.34 : 0.25,
      src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    src.buffer = this.noise;
    f.type = 'bandpass';
    f.Q.value = 2.8;
    f.frequency.setValueAtTime(heavy ? 2800 : 3300, t);
    f.frequency.exponentialRampToValueAtTime(heavy ? 1050 : 1350, t + dur);
    g.gain.setValueAtTime(SILENT, t);
    g.gain.exponentialRampToValueAtTime(0.04, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(SILENT, t + dur);
    noiseThrough(this, src, f, g, t, t + dur + 0.05);
    this.tone(360, dur * 0.85, 0.05, 0.022, 'triangle');
  },

  /**
   * A bow loosed: one string's twang and its arrow's zip, or, for a volley of many bows, three staggered whooshes.
   * @param {boolean} [volley=false]
   */
  bowLoose(volley = false) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime;
    if (!volley) {
      this.chirp(245 + this.random() * 35, 132, 0, 0.13, 0.045, 'triangle');
      const src = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain();
      src.buffer = this.noise;
      f.type = 'bandpass';
      f.Q.value = 1.6;
      f.frequency.setValueAtTime(1750, t + 0.02);
      f.frequency.exponentialRampToValueAtTime(620, t + 0.19);
      g.gain.setValueAtTime(SILENT, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.055, t + 0.055);
      g.gain.exponentialRampToValueAtTime(SILENT, t + 0.21);
      noiseThrough(this, src, f, g, t + 0.02, t + 0.24);
      return;
    }
    const WHOOSHES = 3;
    for (let i = 0; i < WHOOSHES; i++) {
      const start = t + i * 0.08 + this.random() * 0.04,
        src = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain();
      src.buffer = this.noise;
      f.type = 'bandpass';
      f.Q.value = 1.4;
      f.frequency.setValueAtTime(1350 + this.random() * 350, start);
      f.frequency.exponentialRampToValueAtTime(480, start + 0.26);
      g.gain.setValueAtTime(SILENT, start);
      g.gain.exponentialRampToValueAtTime(0.042, start + 0.06);
      g.gain.exponentialRampToValueAtTime(SILENT, start + 0.28);
      noiseThrough(this, src, f, g, start, start + 0.32);
    }
  },

  /**
   * A rustle of cloth and leather on a sudden movement, with the faint clink of mail or a buckle on someone in armour.
   * @param {boolean} [armour=false]
   */
  rustle(armour = false) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime,
      src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    src.buffer = this.noise;
    f.type = 'bandpass';
    f.frequency.value = 1250 + this.random() * 650;
    f.Q.value = 1.1;
    g.gain.setValueAtTime(SILENT, t);
    g.gain.exponentialRampToValueAtTime(0.04, t + 0.035);
    g.gain.exponentialRampToValueAtTime(SILENT, t + 0.16);
    noiseThrough(this, src, f, g, t, t + 0.2);
    if (armour) this.tone(2200 + this.random() * 550, 0.02, 0.07, 0.012, 'triangle');
  },
};
