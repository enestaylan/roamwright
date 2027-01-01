/**
 * The voices of a place come from its people. A full hall sounds different from the same hall after supper. Out of doors one hears the jets of a basin and the buses passing.
 *
 * ```js
 * import { createLifeSounds } from 'roamwright/runtime/sound/life-sounds.js';
 * const life = createLifeSounds({ outdoors: [{ figures: [{ ax: 2, az: 1, ground: 0, out: 1, role: 'talk' }] }] });
 * life.mix({ listenerAt: () => ({ x: 0, y: 1.7, z: 1 }) }).talk; // gain for the bed of voices
 * ```
 *
 * @level place
 * @need talk where people meet, quiet rooms, the sound of a court, a bus line and fountains
 * @module
 */
const VOICES = 16, // metres to the last voice
  APPLAUSE = 38, // metres to the last handclap
  MOTOR = 42, // metres to the last bus heard
  RELEASE = { long: 0.42 }; // seconds of air escaping at the doors

function passing(bus) {
  let open = bus.open > 0;
  return (sound, mix) => {
    const starts = !open && bus.open > 0;
    open = bus.open > 0;
    if (mix.inside) return;
    const { x, y, z, v } = bus,
      ears = sound.listenerAt();
    const distance = Math.hypot(x - ears.x, y - ears.y, z - ears.z);
    if (distance >= MOTOR) return;
    if (starts) sound.placed(x, y + 1, z, () => sound.steam(0.65, RELEASE), 19);
    // One continuous rumble, following the loudest bus even as two pass.
    const gain = (0.044 + 0.004 * v) * (1 - distance / MOTOR) ** 2;
    if (gain > mix.motor) {
      mix.motor = gain;
      mix.hz = 84 + 6 * v;
    }
  };
}

function bouncing({ ball }) {
  let heard = ball.bounces;
  return (sound, here) => {
    if (ball.bounces === heard) return;
    heard = ball.bounces;
    if (here && ball.on) sound.placed(ball.x, ball.y, ball.z, () => sound.thud(0.32), 28);
  };
}

// Listeners begin a little after the players stop. Hands die away before
// conversation does, and the room is quiet by the next downbeat.
function audience(sound, mix, figures, playing, time) {
  if (!sound.ready() || time < 0.25 || playing(time) || playing(time - 0.25) || playing(time + 0.75)) return;
  const ears = sound.listenerAt(),
    clapping = time >= 4 && playing(time - 4) > 0;
  for (let i = 0; i < figures.length; i++) {
    const person = figures[i];
    if (!(person.out > 0) || person.at !== 'listen') continue;
    const x = person.ax,
      y = person.ground + 1,
      z = person.az,
      distance = Math.hypot(x - ears.x, y - ears.y, z - ears.z);
    if (distance >= APPLAUSE) continue;
    if (clapping) {
      if (sound.random() < 0.18) sound.placed(x, y, z, () => sound.clap(0.6 + sound.random() * 0.65), APPLAUSE);
    } else if (distance < VOICES) {
      mix.talk += (1 - distance / VOICES) * 0.009;
      if (sound.random() < 0.045) sound.placed(x, y, z, () => sound.rustle(), VOICES);
    }
  }
}

const sameHouse = (plan, here) =>
  plan === here || (plan.name === here.name && (plan.at?.[0] ?? 0) === (here.at?.[0] ?? 0) && (plan.at?.[1] ?? 0) === (here.at?.[1] ?? 0));

/**
 * @param {object} o
 * @param {object[]} [o.outdoors=[]] Groups from `createPlacePeople`. @param {object[]} [o.games=[]] Outdoor games with a ball.
 * @param {{name:string, plan:object, figures:object[], games:object[]}[]} [o.houses=[]] The people and games of each plan.
 * @param {() => number} [o.elapsed] Seconds on the pose clock (`standWorldPeople().elapsed`) for gatherings with `playing`.
 * @param {() => object | null} [o.home] The plan the listener is in, or null outside.
 * @param {object[]} [o.buses=[]] The buses of `createBusLine`. @param {object[]} [o.strikes=[]] Where jets fall back into the water, from `createBasinWater`.
 * @param {Record<string, number>} [o.levels={}] Multiplier for voices by house name, zero for silence.
 * @returns {{hasBuses:boolean, mix: (sound: object) => {inside:boolean, talk:number, crowd:number, stream:number, motor:number, hz:number}}} The mix for `createWorldSound`. Each tick plays passing sounds and returns the same record with new gains.
 */
export function createLifeSounds({
  outdoors = [],
  elapsed,
  games = [],
  houses = [],
  home = () => null,
  buses = [],
  strikes = [],
  levels = {},
} = {}) {
  const motors = buses.map(passing),
    courts = games.filter(game => game.ball).map(bouncing),
    halls = houses.map(house => ({ ...house, courts: house.games.map(bouncing), level: levels[house.name] ?? 1 })),
    jets = strikes.map(({ x, y, z, speed }) => ({ x, y, z, reach: 8 + 2 * speed })),
    mix = { inside: false, talk: 0, crowd: 0, stream: 0, motor: 0, hz: 84 };

  // Only those actually out count. Listening never asks the workers to furnish an empty floor.
  function listen({ figures, middle, reach }, ears, level) {
    if (!level || (middle && (middle.x - ears.x) ** 2 + (middle.z - ears.z) ** 2 > (reach + VOICES) ** 2)) return;
    for (let i = 0; i < figures.length; i++) {
      const person = figures[i];
      if (!(person.out > 0)) continue;
      const dy = person.ground + 1.4 - ears.y;
      if (mix.inside && Math.abs(dy) > 2.2) continue;
      const d2 = (person.ax - ears.x) ** 2 + (person.az - ears.z) ** 2 + dy * dy;
      if (d2 >= VOICES * VOICES) continue;
      const near = level * person.out * (1 - Math.sqrt(d2) / VOICES);
      mix.crowd += near * 0.004;
      if (person.role === 'talk' || person.at === 'chat') mix.talk += near * 0.018;
      else if (person.at === 'dine' || person.at === 'eat' || person.at === 'drink') mix.talk += near * 0.006;
    }
  }
  return {
    hasBuses: buses.length > 0,
    mix(sound) {
      const ears = sound.listenerAt(),
        plan = home();
      mix.inside = !!plan;
      mix.talk = mix.crowd = mix.stream = mix.motor = 0;
      for (let i = 0; i < halls.length; i++) {
        const hall = halls[i],
          here = plan && sameHouse(hall.plan, plan);
        if (here) listen(hall, ears, hall.level);
        for (let j = 0; j < hall.courts.length; j++) hall.courts[j](sound, here);
      }
      for (let i = 0; i < motors.length; i++) motors[i](sound, mix);
      for (let i = 0; i < courts.length; i++) courts[i](sound, !plan);
      if (!plan) {
        for (let i = 0; i < outdoors.length; i++) {
          const group = outdoors[i],
            playing = group.playing;
          if (!playing) listen(group, ears, 1);
          else if (elapsed) audience(sound, mix, group.figures, playing, elapsed());
        }
        for (let i = 0; i < jets.length; i++) {
          const { x, y, z, reach } = jets[i];
          const distance = Math.hypot(x - ears.x, y - ears.y, z - ears.z);
          if (distance < reach) mix.stream += 0.065 * (1 - distance / reach);
        }
      }
      mix.stream = Math.min(0.18, mix.stream);
      mix.talk = Math.min(0.095, mix.talk);
      mix.crowd = Math.min(0.085, mix.crowd);
      return mix;
    },
  };
}
