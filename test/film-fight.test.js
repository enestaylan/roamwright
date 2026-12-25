/** What the fights and the falls of a film are heard and seen by (motion/films/scene-foley.js, rendering/films/fight-effects.js, runtime/sound/sound-powers.js). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { FOOTLESS_KINDS, SOUNDING_BURSTS, createSceneFoley, isArmoured } from '../motion/films/scene-foley.js';
import { fightFx } from '../motion/fights/melee-state.js';
import { createFightEffects } from '../rendering/films/fight-effects.js';
import { powerVoices } from '../runtime/sound/sound-powers.js';

/** A soundscape that writes down what it is asked to play. */
function listening(more = {}) {
  const heard = [],
    said = {
      ctx: { currentTime: 10 },
      ready: () => true,
      placed(x, y, z, play, far) {
        heard.push(['placed', x, y, z, far]);
        play();
      },
      ...more,
    },
    sound = new Proxy(said, { get: (kept, name) => kept[name] ?? ((...args) => void heard.push([name, ...args])) });
  return { sound, heard, names: () => heard.splice(0).map(([name]) => name).filter(name => name !== 'placed') }; // prettier-ignore
}
const person = more => ({
  ...{ kind: 'human', active: true, x: 0, y: 0, z: 0, yaw: 0, phase: 0, speed: 0, height: 1.8 },
  ...{ group: { scale: { y: 1 }, position: {} }, def: { look: {} } },
  ...more,
});

test('the steps of a script are heard: a blade drawn, a beam, a burst of power, and no burst of dust', () => {
  const { sound, heard, names } = listening(),
    ann = person({ x: 3, hold: { stow: true }, def: { look: { garb: 'mail' } } }),
    foley = createSceneFoley({ sound, actors: { ann }, groundAt: () => 0, listenerAt: () => ({ x: 0, y: 1.6, z: 0 }), random: () => 0.5 }),
    here = { x: 100, y: 5, z: -20 };
  foley.step([0, 'act', 'ann', 'draw'], here);
  assert.ok(names().includes('drawBlade'));
  foley.step([1, 'beam', 'fire', 'ann', [4, 1, 0], 2], here);
  assert.ok(heard.some(row => row[0] === 'beamHum' && row[1] === 'fire' && row[2] === 2));
  names();
  foley.step([1, 'beam', 'white', 'ann', [4, 1, 0], 0.5], here);
  assert.deepEqual(names(), ['swish'], 'a short white beam is a blade');
  foley.step([2, 'burst', 'ice', [4, 2, 1], null, 3], here);
  const [placed, burst] = heard.splice(0);
  assert.deepEqual(
    [placed.slice(1, 4), burst],
    [
      [104, 7, -19],
      ['powerBurst', 'ice', 3],
    ],
  );
  foley.step([2, 'burst', 'dust', [4, 2, 1], null, 0.5], here);
  assert.deepEqual(names(), []);
  assert.ok(SOUNDING_BURSTS.includes('ice') && FOOTLESS_KINDS.includes('raven'));
  assert.deepEqual([isArmoured(ann), isArmoured(person())], [true, false]);
});

test('one who falls is heard on the way down and as the ground or the water meets them', () => {
  const { sound, names } = listening(),
    thrown = [],
    foley = createSceneFoley({ sound, actors: {}, groundAt: () => 0, listenerAt: () => ({ x: 0, y: 1.6, z: 0 }), burst: kind => thrown.push(kind) }); // prettier-ignore
  const falls = more => ({ ...{ x: 0, y: 20, z: 0, speed: 0, seconds: 2, awake: true }, ...more });
  foley.leaves(person(), falls());
  assert.deepEqual(names(), ['fallingAir', 'fallingCry']);
  foley.leaves(person(), falls({ awake: false }));
  foley.leaves(person({ kind: 'horse' }), falls());
  assert.deepEqual(names(), ['fallingAir', 'fallingAir']);
  foley.leaves(person(), falls({ seconds: 0.2 }));
  assert.deepEqual(names(), []);
  foley.lands(person(), { x: 0, y: 0, z: 0, speed: 6, wet: true });
  assert.deepEqual([names(), thrown.splice(0)], [['splash'], ['spray']]);
  foley.lands(person(), { x: 0, y: 0, z: 0, speed: 6, wet: false });
  assert.ok(names().includes('thud') && thrown.length);
});

test('a battle a long way off is a murmur, a blow now and then, and nothing out of earshot', () => {
  const { sound, names } = listening(),
    din = [],
    foley = createSceneFoley({ sound, actors: {}, groundAt: () => 0, listenerAt: () => ({ x: 0, y: 0, z: 0 }), setDin: level => din.push(level), random: () => 0.5 }); // prettier-ignore
  foley.hostClash(100, 0, 0, 1);
  foley.hostClash(100, 0, 0, 1); // at the same moment: no second blow
  assert.deepEqual(names(), ['clash']);
  assert.ok(din[0] > 0 && din[0] < 1);
  foley.hostClash(400, 0, 0, 1);
  assert.equal(din.length, 2);
  foley.hostVolley(100, 0, 0);
  assert.deepEqual(names(), ['bowLoose']);
  foley.clear();
  assert.equal(din.at(-1), 0);
});

test('a blow draws blood and a parry sparks; a shaft sparks on stone alone; a beam shakes where it lands', () => {
  const { sound, names } = listening(),
    bursts = [],
    scars = [],
    impulses = [],
    shaken = { shake: 0, shakeT: 0, shakeDur: 0 };
  let stone = false;
  const { blows, shafts, beams } = createFightEffects({
    sound,
    shaken,
    burst: kind => bursts.push(kind),
    scar: (kind, x) => scars.push([kind, x]),
    impulse: (x, y, z, strength) => impulses.push(strength),
    bloodOf: struck => (struck.kind === 'golem' ? 'dust' : 'blood'),
    onStone: () => stone,
  });
  const man = { x: 1, y: 0, z: 0 };
  blows.onHit(man, 1.2, 1, 0, 0, false, false, false, false, false);
  assert.deepEqual([bursts.splice(0), scars.splice(0), names(), shaken.shake], [['blood'], [['blood', 1.5]], ['thud'], 0]);
  blows.onHit({ ...man, kind: 'golem' }, 1.2, 1, 0, 1, true, false, false, false, true); // a wing's blow, in the air
  assert.deepEqual([bursts.splice(0), scars.length, shaken.shake], [['dust'], 0, 0.3]);
  names();
  blows.onParry(1, 1, 0, man, 1, 0, false, true);
  assert.deepEqual([bursts.splice(0), names()], [['gold', 'white', 'dust'], ['clash']]);
  shafts.onGroundHit({ x: 0, y: 0, z: 0 });
  stone = true;
  shafts.onGroundHit({ x: 0, y: 0, z: 0 });
  assert.deepEqual(bursts.splice(0), ['dust', 'gold', 'dust']);
  impulses.length = 0;
  beams.onLand('shadow', { x: 0, y: 1, z: 0 }, 1, null, 1);
  assert.deepEqual([bursts.splice(0), impulses.length], [['shadow'], 0]);
  beams.onLand('fire', { x: 0, y: 1, z: 0 }, 1, null, 1);
  assert.deepEqual([bursts.splice(0), impulses.length], [['fire', 'dust'], 1]);
  beams.onBrace(man, 0.6, 0.8);
  assert.deepEqual([fightFx(man).br, fightFx(man).bx, fightFx(man).bz], [0.2, 0.6, 0.8]);
});

test('motes are written into the particles’ own record, and none without particles', () => {
  const put = [],
    spawn = {},
    { sound } = listening(),
    given = { burst() {}, sound, random: () => 0 },
    { beams, shafts } = createFightEffects({
      ...given,
      motes: { spawn, put: pool => put.push([pool, { ...spawn }]), pool: () => 'light' },
    });
  beams.onStreamParticle(1, 2, 3, 0, 0, 0, 0.5, 0.1, 1, 0.5, 0.2, true);
  assert.deepEqual([put[0][0], put[0][1].x, put[0][1].life, put[0][1].grav], ['light', 1, 0.5, 1.2]);
  put.length = 0;
  shafts.onGlint({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, 1);
  assert.equal(put.length, 2, 'at most two motes a frame');
  createFightEffects(given).beams.onStreamParticle(1, 2, 3, 0, 0, 0, 0.5, 0.1, 1, 0.5, 0.2, true);
});

test('a beam hums and a burst claps by its kind, and neither while nothing can sound', () => {
  const voices = (name, ...args) => {
    const { sound, names } = listening({ ...powerVoices, random: () => 0.5 });
    sound[name](...args);
    return names();
  };
  assert.deepEqual(voices('beamHum', 'ice', 1), ['drone', 'crack']);
  assert.deepEqual(voices('powerBurst', 'fire', 1), ['boom', 'crack']);
  assert.deepEqual(voices('powerBurst', 'ice', 1), ['tone', 'tone', 'crack']);
  assert.deepEqual(voices('powerBurst', 'dark', 1), ['thud', 'drone', 'crack']);
  assert.deepEqual([voices('sting').length, voices('chime').length], [4, 4]);
  const { sound, names } = listening({ ...powerVoices, ready: () => false });
  for (const name of Object.keys(powerVoices)) sound[name]();
  assert.deepEqual(names(), []);
});
