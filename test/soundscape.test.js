import { ensembleStrength } from '../motion/people/ensemble-playing.js';
import { createPlaceLife } from '../rendering/world/place-life.js';
import { createHouseSounds } from '../runtime/sound/house-sounds.js';
import { createCallPlaces } from '../runtime/sound/call-places.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createScriptFoley } from '../runtime/sound/foley-script.js';
import { createStrideFoley } from '../runtime/sound/foley-strides.js';
import { createSoundPlaces, isBetween } from '../runtime/sound/sound-places.js';
import { streetSounds } from '../runtime/sound/street-sounds.js';
import { SOUND_BEDS, createSoundscape } from '../runtime/sound/soundscape.js';
import { placeListenerAt } from '../runtime/sound/spatial-audio.js';
import { createLifeSounds } from '../runtime/sound/life-sounds.js';
import { createWorldSound, soundFromFirstTouch } from '../runtime/sound/world-sound.js';

// A stand-in for the Web Audio API that keeps every node made, what it is connected to, and every value set or scheduled.
function param(value) {
  return {
    value,
    events: [],
    setValueAtTime(v, t) {
      this.events.push(['set', v, t]);
    },
    exponentialRampToValueAtTime(v, t) {
      this.events.push(['exp', v, t]);
    },
    setTargetAtTime(v, t, k) {
      this.events.push(['target', v, t, k]);
    },
  };
}
function fakeHost({ state = 'running' } = {}) {
  const made = [],
    listeners = [];
  class FakeContext {
    constructor() {
      this.state = state;
      this.currentTime = 2;
      this.sampleRate = 1000;
      this.destination = { kind: 'destination' };
      this.listener = {};
      for (const p of ['positionX', 'positionY', 'positionZ', 'forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ'])
        this.listener[p] = param(0);
      this.resumed = 0;
    }
    resume() {
      this.resumed++;
      return Promise.resolve();
    }
    node(kind, params) {
      const n = { kind, outs: [], starts: [], stops: [] };
      for (const p of params) n[p] = param(0);
      n.connect = dest => (n.outs.push(dest), dest);
      n.start = (...args) => n.starts.push(args);
      n.stop = (...args) => n.stops.push(args);
      made.push(n);
      return n;
    }
    createGain() {
      return this.node('gain', ['gain']);
    }
    createBiquadFilter() {
      return this.node('filter', ['frequency', 'Q']);
    }
    createOscillator() {
      return this.node('oscillator', ['frequency']);
    }
    createBufferSource() {
      return this.node('source', ['playbackRate']);
    }
    createPanner() {
      return this.node('panner', ['positionX', 'positionY', 'positionZ']);
    }
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return { length, sampleRate, getChannelData: () => data };
    }
  }
  return { AudioContext: FakeContext, made, listeners, addEventListener: (type, fn, options) => listeners.push([type, options, fn]) };
}

function sounding(options = {}) {
  const host = fakeHost(options);
  const sound = createSoundscape({ host, random: () => 0.5, ...options });
  sound.mute(false);
  return { host, sound };
}

test('a soundscape makes nothing until it is unmuted, then its context, master and beds', () => {
  const host = fakeHost({ state: 'suspended' });
  const sound = createSoundscape({ host });
  sound.init();
  sound.thud(1);
  sound.placed(0, 0, 0, () => sound.footstep('stone'));
  sound.update(0.1);
  assert.equal(sound.ctx, null);
  assert.equal(host.made.length, 0);

  sound.mute(false);
  assert.ok(sound.ctx);
  assert.equal(sound.ctx.resumed, 1);
  assert.deepEqual(
    host.listeners.map(([type]) => type),
    ['pointerdown', 'keydown'],
  );
  assert.deepEqual(
    Object.keys(sound.beds),
    SOUND_BEDS.map(b => b.name),
  );
  assert.equal(sound.master.gain.value, 0.7);
  assert.equal(sound.beds.battle.filter.frequency.value, 320);
  assert.equal(sound.ready(), false, 'a suspended context does not sound');
  sound.ctx.state = 'running';
  assert.equal(sound.ready(), true);

  sound.mute(true);
  assert.deepEqual(sound.master.gain.events.at(-1), ['target', 0, 2, 0.05]);
  assert.equal(sound.ready(), false);
});

test('a soundscape without Web Audio stays silent', () => {
  const sound = createSoundscape({ host: {} });
  sound.mute(false);
  assert.equal(sound.ctx, null);
  assert.equal(sound.ready(), false);
  sound.clash(true, true);
});

test('every voice builds envelopes that start and end silent and reach the output', () => {
  const { host, sound } = sounding();
  const voices = [
    () => sound.tone(440, 0, 1, 0.1),
    () => sound.chirp(800, 400, 0, 0.2, 0.05),
    () => sound.crack(0.1),
    () => sound.swish(),
    () => sound.thud(0.3),
    () => sound.boom(0.5),
    () =>
      sound.drone(
        1,
        { type: 'sawtooth', frequency: 120, glide: 0.8, cutoff: 600, gain: 0.05, attack: 0.2 },
        { frequency: 600, q: 1, gain: 0.05, attack: 0.2 },
      ),
    ...['earth', 'sand', 'stone', 'wood'].map(surface => () => sound.footstep(surface, 1)),
    () => sound.splash(2),
    () => sound.clash(false, true),
    () => sound.clash(true, false),
    () => sound.drawBlade(true),
    () => sound.sheatheBlade(false),
    () => sound.bowLoose(false),
    () => sound.bowLoose(true),
    () => sound.rustle(true),
    () => sound.gull(1),
    () => sound.song(1),
    () => sound.caw(1),
    () => sound.hammer(1),
    () => sound.creak(1),
    () => sound.crickets(1),
    () => sound.timberCreak(1),
  ];
  for (const play of voices) {
    const before = host.made.length;
    play();
    const made = host.made.slice(before);
    assert.ok(made.length > 0, play.toString());
    for (const n of made) {
      if (n.kind === 'gain') {
        assert.ok(n.outs.includes(sound.master), 'each envelope is heard: ' + play);
        const ramps = n.gain.events.filter(e => e[0] === 'exp');
        assert.ok(ramps.length >= 1);
        assert.ok(ramps.at(-1)[1] <= 0.0001, 'and ends silent: ' + play);
        assert.ok(
          ramps.every(e => e[1] > 0),
          'exponential ramps never reach 0',
        );
      }
      if (n.kind === 'oscillator' || n.kind === 'source') {
        assert.equal(n.starts.length, 1);
        assert.ok(n.stops.length === 1 || n.kind === 'source', 'every oscillator stops');
      }
    }
  }
});

test('the air and the cry of a fall grow with its speed and are cut off at its end; a stumble makes no cry', () => {
  const { host, sound } = sounding();
  const played = play => {
    const from = host.made.length;
    play();
    return host.made.slice(from);
  };
  const levels = nodes =>
    nodes
      .filter(n => n.kind === 'gain' && n.gain.events.length)
      .at(-1)
      .gain.events.map(e => e[1]);
  const [low, high] = [0.6, 2].map(seconds => levels(played(() => sound.fallingAir(seconds))));
  assert.ok(Math.max(...high) > 3 * Math.max(...low));
  const climbing = high.slice(0, -1);
  assert.ok(climbing.every((level, i) => !i || level > climbing[i - 1]) && high.at(-1) < 0.001, JSON.stringify(high));
  assert.equal(played(() => sound.fallingCry(0.4)).length, 0, 'from a chair');
  const cry = played(() => sound.fallingCry(2, 0, 1.6)),
    voice = cry.find(n => n.kind === 'oscillator');
  assert.ok(voice.starts[0][0] > 2.3 && Math.abs(voice.stops[0][0] - 4.07) < 1e-6, 'it breaks out on the way and ends at the ground');
  assert.ok(played(() => sound.fallingCry(9)).find(n => n.kind === 'oscillator').stops[0][0] < 5.5, 'one breath');
});

test('a placed sound is heard through a panner at its place, and not at all past its reach', () => {
  const at = { x: 0, y: 0, z: 0 };
  const { host, sound } = sounding({ listenerAt: () => at });
  sound.placed(200, 0, 0, () => sound.thud(1));
  assert.equal(host.made.length - SOUND_BEDS.length * 3 - 1, 0, 'nothing past the default 160 m');
  sound.placed(30, 1, -4, () => sound.thud(1), 40);
  const panner = host.made.find(n => n.kind === 'panner');
  assert.deepEqual([panner.positionX.value, panner.positionY.value, panner.positionZ.value], [30, 1, -4]);
  assert.equal(panner.refDistance, 10);
  assert.ok(panner.outs.includes(sound.master));
  assert.ok(host.made.at(-1).outs.includes(panner), "the voice's gain goes to the panner");
  assert.throws(() =>
    sound.placed(1, 0, 1, () => {
      throw new Error('a voice failed');
    }),
  );
  assert.equal(sound.out(), sound.master, 'a failing voice still leaves sounds going to the master');
});

test('around places a sound between its distances, over the ground there', () => {
  const draws = [0, 0, 0.3, 0.6, 0.99, 0.99];
  let i = 0;
  const { sound } = sounding({ listenerAt: () => ({ x: 10, y: 5, z: -10 }), groundAt: x => x * 0.1, random: () => draws[i++ % 6] });
  const placed = [];
  sound.placed = (x, y, z) => placed.push([x, y, z]);
  i = 0;
  for (let k = 0; k < 3; k++) sound.around(5, 20, 2, () => {});
  assert.equal(placed.length, 3);
  for (const [x, y, z] of placed) {
    const d = Math.hypot(x - 10, z + 10);
    assert.ok(d >= 5 && d <= 20, String(d));
    assert.ok(Math.abs(y - (x * 0.1 + 2)) < 1e-9);
  }
});

test('the walker hears a footfall every stride, the first soon after setting off', () => {
  let speed = 0,
    falls = 0;
  const { sound } = sounding({ walkingSpeed: () => speed, onFootfall: () => falls++ });
  sound.update(0.1);
  speed = 1.5;
  for (let i = 0; i < 60; i++) sound.update(1 / 60); // 1.5 m: 0.9 m to the first footfall, 1.5 m to the next
  assert.equal(falls, 1);
  for (let i = 0; i < 60; i++) sound.update(1 / 60);
  assert.equal(falls, 2);
  speed = 0.5; // standing
  sound.update(0.1);
  assert.ok(Math.abs(sound.stepGone - 0.9) < 1e-12, 'the next first footfall is 0.6 of a stride off');
});

test('the place sounds every tick, and the ears follow the listener', () => {
  const ticks = [];
  const matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 4, 5, 6, 1];
  const { sound } = sounding({ onTick: (s, now) => ticks.push(now), listenerMatrix: () => matrix });
  for (let i = 0; i < 10; i++) sound.update(0.1);
  assert.equal(ticks.length, 4, 'at the first frame, then at the frame that ends each quarter second');
  assert.deepEqual([sound.ctx.listener.positionX.value, sound.ctx.listener.forwardZ.value], [4, -1]);
  sound.bedTo('rain', 0.3, 0.8);
  assert.deepEqual(sound.beds.rain.gain.gain.events.at(-1), ['target', 0.3, 2, 0.8]);
  sound.bedFilterTo('wind', 500, 1.5, 7);
  assert.deepEqual(sound.beds.wind.filter.frequency.events.at(-1), ['target', 500, 7, 1.5]);
});

test('the listener looks down its matrix’s −z with its +y up', () => {
  const L = {};
  for (const p of ['positionX', 'positionY', 'positionZ', 'forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ']) L[p] = { value: 0 };
  // turned a quarter round y: its −z looks down world −x
  placeListenerAt(L, [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 2, 3, 1]);
  assert.deepEqual(
    ['positionX', 'positionY', 'positionZ', 'forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ'].map(p => L[p].value),
    [1, 2, 3, -1, -0, -0, 0, 1, 0],
  );
});

// A ground of strips along x: water under x < 0, mud to 2, sand to 4, stone to 6, earth past it.
function stripSurface() {
  const s = { kind: 'earth', audioKind: 'earth', waterY: -Infinity };
  return (x, _y, _z) => {
    s.kind = x < 0 ? 'water' : x < 2 ? 'mud' : x < 4 ? 'sand' : x < 6 ? 'stone' : 'earth';
    s.audioKind = s.kind === 'sand' || s.kind === 'stone' ? s.kind : 'earth';
    s.waterY = x < 0 ? 0.4 : -Infinity;
    return s;
  };
}
function foleyRig(extra = {}) {
  const { sound } = sounding();
  const heard = [],
    bursts = [],
    prints = [],
    worn = [];
  sound.placed = (x, y, z, play) => heard.push([x, y, z, play.toString()]);
  const foley = createStrideFoley({
    sound,
    surfaceAt: stripSurface(),
    groundAt: () => 0,
    listenerAt: () => ({ x: 0, z: 0 }),
    burst: (kind, ...rest) => bursts.push([kind, ...rest]),
    print: (kind, ...rest) => prints.push([kind, ...rest]),
    wear: (w, dust, sweat) => worn.push([w.name, dust, sweat]),
    random: () => 0.5,
    ...extra,
  });
  return { sound, foley, heard, bursts, prints, worn };
}

test('a walker raises the dust and prints of the ground under each stride, and is heard', () => {
  const { foley, heard, bursts, prints } = foleyRig();
  const walker = { name: 'walker', x: 2.2, y: 0, z: 0, yaw: Math.PI / 2 }; // walking along +x
  foley.begin();
  foley.follow(walker);
  for (let i = 0; i < 60; i++) {
    walker.x += 1.4 / 30;
    foley.update(1 / 30);
  }
  const strides = Math.floor((2.8 - 0.41) / 0.82) + 1; // 2.8 m walked, the first fall half a stride in
  assert.equal(prints.length >= strides - 1, true);
  assert.ok(
    bursts.every(([kind]) => kind === 'dust'),
    'sand raises dust; stone and earth at a walk do not',
  );
  assert.ok(prints.every(([kind, , , , , , wet]) => kind === 'boot' && wet === false));
  assert.equal(heard.length, prints.length + 1, 'every footfall is heard, on stone too');
  assert.ok(heard.some(([, , , play]) => play.includes('footstep')));
});

test('hooves strike in four beats, splash in water and are not followed while the walker does not track', () => {
  let tracking = true;
  const { foley, bursts, heard } = foleyRig({ gait: () => 'hooves', tracks: () => tracking });
  const horse = { name: 'horse', x: -4, y: 0, z: 0, yaw: Math.PI / 2 };
  foley.begin();
  foley.follow(horse);
  for (let i = 0; i < 30; i++) {
    horse.x += 6 / 30;
    foley.update(1 / 30);
  }
  assert.ok(bursts.some(([kind]) => kind === 'spray'));
  assert.ok(heard.some(([, , , play]) => play.includes('splash')));
  const seen = bursts.length;
  tracking = false;
  for (let i = 0; i < 30; i++) {
    horse.x += 6 / 30;
    foley.update(1 / 30);
  }
  assert.equal(bursts.length, seen);
});

test('a large cast is capped in what one frame shows and plays', () => {
  const { foley, bursts, heard } = foleyRig();
  const cast = Array.from({ length: 20 }, (_, i) => ({ name: 'w' + i, x: 3, y: 0, z: i * 0.1, yaw: Math.PI / 2 }));
  foley.begin();
  for (const w of cast) foley.follow(w);
  for (const w of cast) w.x += 0.5;
  foley.update(0.3);
  assert.equal(bursts.length, 6);
  assert.equal(heard.length, 2);
});

test('a scuff and a fall answer by the ground; boards take no scuff', () => {
  const { foley, bursts, prints } = foleyRig();
  foley.scuff(-1, 0, 0, 1);
  foley.scuff(1, 0, 0, 0.5);
  foley.bodyFall(3, 0, 0);
  assert.deepEqual(
    bursts.map(([k]) => k),
    ['spray', 'mud', 'dust'],
  );
  assert.equal(prints.length, 1);
  const boards = foleyRig({ surfaceAt: () => ({ kind: 'wood', audioKind: 'wood', waterY: -Infinity }) });
  boards.foley.scuff(0, 0, 0);
  assert.equal(boards.bursts.length, 0);
  boards.foley.bodyFall(0, 0, 0);
  assert.deepEqual(
    boards.bursts.map(([k]) => k),
    ['stoneDust'],
    'a body raises grit off boards, not the dust of the land',
  );
});

test('aboard, the timbers creak along the deck now and then', () => {
  const { foley, heard } = foleyRig({ aboard: () => true, gust: () => 1 });
  foley.begin();
  for (let i = 0; i < 300; i++) foley.update(1 / 30); // ten seconds
  assert.ok(heard.length >= 2 && heard.length <= 5, String(heard.length));
  for (const [x, , z, play] of heard) {
    assert.equal(Math.abs(x), 2.8);
    assert.ok(Math.abs(z) <= 9);
    assert.ok(play.includes('timberCreak'));
  }
});

test("a script's steps are heard where they happen", () => {
  const { sound } = sounding();
  const heard = [],
    told = [];
  sound.placed = (x, y, z, play, reach) => heard.push([x, y, z, reach, play.toString()]);
  const walker = { x: 1, y: 2, z: 3 };
  const step = createScriptFoley({
    sound,
    walkerOf: id => (id === 'w' ? walker : undefined),
    pointOf: (spec, anchor, out) => {
      if (spec === 'w') return (Object.assign(out, walker), true);
      if (Array.isArray(spec)) return (Object.assign(out, { x: anchor.x + spec[0], y: anchor.y + spec[1], z: anchor.z + spec[2] }), true);
      return false;
    },
    heavy: () => true,
    sheathed: () => true,
    onBeam: (...args) => told.push(['beam', ...args]),
    onBurst: (...args) => told.push(['burst', ...args]),
  });
  const anchor = { x: 10, y: 0, z: 0 };
  step([0, 'act', 'w', 'draw'], anchor);
  step([0, 'act', 'w', 'flinch'], anchor);
  step([0, 'act', 'w', 'wave'], anchor);
  step([0, 'pose', 'w', 'guard'], anchor);
  step([0, 'pose', 'w', 'kneel'], anchor);
  step([0, 'burst', 'spray', [1, 0, 0]], anchor);
  step([0, 'burst', 'dust', 'w', null, 3], anchor);
  step([0, 'burst', 'dust', 'w', null, 1], anchor);
  step([0, 'burst', 'fire', 'nowhere'], anchor);
  step([0, 'beam', 'cold', 'w', [0, 2, 3], 2], anchor);
  assert.deepEqual(
    heard.map(([x, y, z, reach]) => [x, y, z, reach]),
    [
      [1, 3.1, 3, 65],
      [1, 3.1, 3, 42],
      [1, 3.1, 3, 60],
      [1, 2.7, 3, 35],
      [11, 0, 0, 120],
      [1, 2, 3, 140],
    ],
  );
  assert.ok(heard[0][4].includes('drawBlade'));
  assert.deepEqual(told, [
    ['burst', 'dust', 1, 1, 2, 3],
    ['beam', 'cold', 2, 5.5, 2, 3],
  ]);
  sound.mute(true);
  step([0, 'act', 'w', 'draw'], anchor);
  assert.equal(heard.length, 6, 'nothing while it cannot sound');
});

test('a place calls within reach, once for one voice at one spot, until its space is let go', () => {
  const places = createCallPlaces({ reach: 100 });
  places.add('land', { x: 0, z: 0, voice: 'low' });
  places.add('land', { x: 0.2, z: 0, voice: 'low' });
  places.add('land', { x: 60, z: 0, voice: 'bark' });
  const heard = new Set([0.1, 0.9].map(share => places.pick('land', 10, 0, () => share).voice));
  assert.deepEqual([...heard].sort(), ['bark', 'low']);
  assert.equal(places.pick('land', 500, 0, Math.random), null);
  places.release('land');
  assert.equal(places.pick('land', 0, 0, Math.random), null);
});

test('a town is heard by its horns, bells, strings and singing, each with its own numbers', () => {
  const { host, sound } = sounding();
  const reeds = play => {
    const before = host.made.length;
    play();
    return host.made.slice(before).filter(({ kind }) => kind === 'oscillator');
  };
  assert.equal(reeds(() => sound.shipHorn(1, { pitch: 120, blasts: [1, 0.5] })).length, 6, 'three reeds a blast');
  assert.equal(reeds(() => sound.siren(1, { every: 0.5, long: 3 })).length, 1, 'one reed that wails');
  const once = reeds(() => sound.bell(1, { pitch: 900, strokes: 1 })),
    thrice = reeds(() => sound.bell(1, { pitch: 900, strokes: 3 }));
  assert.equal(thrice.length, once.length * 3);
  assert.ok(once.some(({ frequency }) => frequency.value === 900));
  const before = host.made.length;
  sound.steam(1, { long: 3 });
  assert.equal(host.made.slice(before).filter(({ loop }) => loop).length, 1, 'steam is noise that runs on');
  const phrase = reeds(() => sound.lute(1, { root: 100, notes: [0, 12], pace: 0.2 }));
  assert.ok(
    phrase.some(({ frequency }) => Math.abs(frequency.value - 400) < 1e-6),
    'an octave over its string, an octave up',
  );
  const [voice] = reeds(() => sound.farSong(1, { root: 200, line: [[0, 1], [12, 1]] })); // prettier-ignore
  assert.ok(voice.frequency.events.every(([, hertz]) => hertz >= 195 && hertz < 410));
  assert.ok(Math.abs(voice.stops[0][0] - voice.starts[0][0] - 2.05) < 1e-9, 'as long as its notes together');
  for (const { gain } of host.made)
    for (const [how, value] of gain?.events ?? []) assert.ok(how === 'target' || (value > 0 && value < 0.3), `${how} ${value}`);
});

test('what sounds in a place sounds from there, at its hours, and never two at once', () => {
  const { sound } = sounding(),
    heard = [];
  sound.placed = (x, _y, z, play, within) => (heard.push([x, z, within]), play());
  sound.ring = (strength, given) => heard.at(-1).push(strength, given);
  let isThere = true;
  const places = createSoundPlaces([
    { voice: 'ring', at: [4, 2, 6], every: [10, 10], heard: 50, strength: 0.5, with: { pitch: 3 } },
    { voice: 'ring', at: [[1, 0, 1], [2, 0, 2], [3, 0, 3]], every: [10, 10], hours: [20, 4] }, // prettier-ignore
    { voice: 'ring', at: () => (isThere ? { x: 9, y: 0, z: 9 } : null), every: [10, 10], with: random => random() },
  ]);
  const pass = (seconds, hour) => {
    heard.length = 0;
    for (let t = 0; t < seconds; t += 0.25) {
      sound.ctx.currentTime += 0.25;
      places.play(sound, hour);
    }
    return heard.map(([x]) => x).sort();
  };
  assert.deepEqual(pass(9, 12), [4, 9], 'the second keeps still by day');
  assert.deepEqual(pass(10, 23), [2, 4, 9]);
  assert.deepEqual(
    heard.find(([x]) => x === 4),
    [4, 6, 50, 0.5, { pitch: 3 }],
  );
  isThere = false;
  assert.deepEqual(pass(10, 12), [4]);
  assert.ok(isBetween(23, [20, 4]) && isBetween(3, [20, 4]) && !isBetween(4, [20, 4]));
});

test('a sound the visitor has already touched the page for waits for the first picture, and never begins in a world that has gone', async () => {
  const muted = [],
    sound = { mute: is => muted.push(is) },
    host = { navigator: { userActivation: { hasBeenActive: true } }, addEventListener() {}, removeEventListener() {} };
  let shown;
  const after = new Promise(resolve => (shown = resolve));
  soundFromFirstTouch(sound, host, { after });
  assert.deepEqual(muted, []);
  const end = soundFromFirstTouch({ mute: is => muted.push(`gone ${is}`) }, host, { after });
  end();
  shown();
  await after;
  await null;
  assert.deepEqual(muted, ['gone true', false]);
  soundFromFirstTouch(sound, host);
  assert.deepEqual(muted, ['gone true', false, false], 'at once where nothing is waited for');
});

test('horns come from the cars that drive, and a street without tables or sirens has only them', () => {
  const traffic = { vehicles: [{ x: 5 }, { x: 9 }], behind: car => ({ x: car.x, z: 2 }) },
    [horn, ...more] = streetSounds({ traffic: () => traffic, heightAt: () => 3 }),
    { taps, pitch } = horn.with(() => 0.9),
    [x, y, z] = horn.at();
  assert.deepEqual(more, []);
  assert.ok([5, 9].includes(x) && y === 4 && z === 2);
  assert.ok(taps.length && pitch > 300 && pitch < 560);
  assert.equal(streetSounds({}).at(0).at(), null, 'nobody drives yet');
  assert.deepEqual(
    streetSounds({ sirens: [[0, 3, 0]], tables: [[1, 1, 1]] }).map(({ voice }) => voice),
    ['carHorn', 'siren', 'glass'],
  );
});

test('a house is heard from within by its rows and its talk, its tables outside from without', () => {
  const ears = { x: 5, y: 2, z: 4 },
    told = [],
    sound = { ready: () => true, ctx: { currentTime: 0 }, random: () => 0, placed: (x, y, z, voice) => voice(), steam: () => told.push('steam'), glass: () => told.push('glass'), bedTo: (name, level) => told.push([name, level]) }, // prettier-ignore
    house = createHouseSounds({
      ...{ outline: [[0, 0], [0, 8], [10, 8], [10, 0]], floor: 0.4, ears, talk: hour => hour / 24, loud: 0.1 }, // prettier-ignore
      rows: [{ voice: 'steam', at: [2, 1, 3], every: [1, 1] }, { voice: 'glass', at: [12, 1, 4], every: [1, 1], isOutside: true }], // prettier-ignore
    }),
    heard = () => (house.play(sound), (sound.ctx.currentTime += 2), told.splice(0));
  assert.deepEqual(heard(), ['steam', ['talk', 0.05]]);
  ears.x = 20;
  assert.deepEqual(heard(), ['glass', ['talk', 0]], 'the talk is given back silent, once');
  assert.deepEqual(heard(), ['glass']);
  assert.ok(house.isWithin(5, 4) && !house.isWithin(20, 4));
});

test('live voices follow their floor and group, while water and a passing bus stay outside', () => {
  const position = { x: 0, y: 1.5, z: 0 },
    guest = { ax: 1, ground: 0, az: 1, at: 'dine', out: 1 },
    group = { figures: [{ ...guest, at: 'chat' }] },
    bus = { x: 4, y: 0, z: 1, v: 6, open: 0 },
    hall = { name: 'hall', plan: { name: 'Hall' }, figures: [guest], games: [] },
    study = { ...hall, name: 'study', plan: { name: 'Study' } },
    host = fakeHost(),
    heard = [],
    ground = [];
  let plan = null;
  const life = createLifeSounds({
      home: () => plan,
      levels: { study: 0.04 },
      houses: [hall, study],
      outdoors: [group],
      buses: [bus],
      strikes: [{ x: 1, y: 0, z: 0, speed: 5 }],
    }),
    options = {
      camera: { position, matrixWorld: { elements: null } },
      groundAt: () => 0,
      air: { day: 1, rain: 1 },
      homes: [{ x: 1, z: 1 }],
      soundscape: { host, random: () => 0.8 },
    },
    sound = createWorldSound({
      ...options,
      life,
      player: { grounded: true, vx: 3, vz: 0 },
      surfaceAt: (x, z, inside) => (ground.push(inside), 'stone'),
    }),
    gain = name => sound.beds[name].gain.gain.events.at(-1)[1],
    tick = () => sound.update(0.3);
  sound.mute(false);
  sound.steam = () => heard.push('air');
  tick();
  assert.ok(gain('talk') > 0 && gain('motor') > 0 && gain('stream') > 0);
  const driving = gain('motor'),
    rain = gain('rain');
  bus.v = 0;
  bus.open = 0.1;
  tick();
  tick();
  assert.ok(gain('motor') < driving);
  assert.deepEqual(heard, ['air']);
  position.y = 60;
  tick();
  assert.deepEqual(['motor', 'stream', 'talk', 'crowd'].map(gain), [0, 0, 0, 0]);
  position.y = 1.5;
  plan = { ...hall.plan };
  tick();
  tick();
  const full = gain('talk');
  assert.ok(full > 0 && gain('rain') < rain && ground.at(-1));
  assert.deepEqual(['motor', 'stream'].map(gain), [0, 0]);
  plan = study.plan;
  tick();
  assert.ok(Math.abs(gain('talk') / full - 0.04) < 1e-6);
  plan = hall.plan;
  guest.ground = 3.4;
  tick();
  assert.equal(gain('crowd'), 0);
  guest.ground = 0;
  guest.out = 0;
  tick();
  assert.equal(gain('talk'), 0);
  const plain = createWorldSound(options);
  plain.mute(false);
  plain.update(0.3);
  assert.ok(!plain.beds.motor && plain.beds.crowd.gain.gain.events.at(-1)[1] > 0);
});

test('a touch during loading prepares a single silent device, even when the page closes before the picture', async () => {
  for (const leaveEarly of [false, true]) {
    const host = fakeHost();
    host.removeEventListener = () => {};
    const sound = createSoundscape({ host });
    let shown;
    const after = new Promise(resolve => (shown = resolve));
    const end = soundFromFirstTouch(sound, host, { after });
    assert.equal(sound.ctx, null);
    host.listeners.find(([type]) => type === 'pointerup')[2]();
    const device = sound.ctx;
    assert.ok(device);
    assert.equal(host.made.length, 0);
    assert.equal(sound.ready(), false);
    let closed = 0;
    device.close = () => closed++;
    if (leaveEarly) end();
    shown();
    await after;
    assert.equal(sound.ctx, device);
    assert.equal(sound.ready(), !leaveEarly);
    if (leaveEarly) assert.equal(host.made.length, 0);
    else end();
    assert.equal(closed, 1);
  }
});

test('a listening audience stirs only in the breaks, at occupied seats on the pose clock', () => {
  const position = { x: 2, y: 1.6, z: 3 },
    world = { people: { elapsed: 0 } },
    life = createPlaceLife({
      hour: 20,
      crowds: { looks: [] },
      outdoors: () => [
        {
          ways: [{ line: [[-5, 0], [5, 0]] }], // prettier-ignore
          doors: [{ x: -5, z: 0 }, { x: 5, z: 0 }], // prettier-ignore
          heightAt: () => 0,
          count: 2,
          gathering: {
            hours: [19, 22],
            playing: ensembleStrength,
            spots: [
              { x: 2, y: 0.6, z: 3, yaw: 0, at: 'listen' },
              { x: 2, z: 7, yaw: Math.PI, rest: 'wait', at: 'conduct' },
            ],
          },
        },
      ],
    }),
    voices = life.sounds(),
    [hall] = life.people.movers({ groundAt: () => 0 }),
    { sound, host } = sounding({ listenerAt: () => position, random: () => 0.01 });
  life.show(world, {});
  function hear(time, sources = 0) {
    world.people.elapsed = time;
    const from = host.made.length,
      { crowd, talk } = voices.mix(sound),
      made = host.made.slice(from);
    assert.equal(made.filter(n => n.kind === 'source').length, sources);
    if (!sources) assert.equal(made.length, 0);
    else {
      const [pan] = made.filter(n => n.kind === 'panner');
      assert.deepEqual([pan.positionX.value, pan.positionY.value, pan.positionZ.value], [2, 1.6, 3]);
      assert.equal(pan.distanceModel, 'inverse');
      assert.equal(made.filter(n => n.outs.includes(pan)).length, sources);
      assert.ok(made.filter(n => n.kind === 'source').every(n => n.stops[0][0] <= sound.ctx.currentTime + 0.25));
    }
    return crowd + talk;
  }
  assert.equal(hear(15), 0);
  assert.equal(hear(80, 2), 0);
  const beside = hear(87, 1);
  assert.ok(beside > 0);
  position.x += 8;
  assert.equal(hear(87, 1), beside / 2);
  position.x += 12;
  assert.equal(hear(87), 0);
  hear(80, 2);
  position.x += 20;
  hear(80);
  position.x = 2;
  hall.figures[0].out = 0;
  hear(80);
  assert.equal(hear(87), 0);
  hall.figures[0].out = 1;
  sound.mute(true);
  hear(80);
  assert.equal(hear(87), 0);
  sound.mute(false);
  assert.equal(hear(94), 0);
  hall.update(0.1, 22);
  assert.equal(hall.playing, undefined);
  hear(80);
  hear(87);
});
