/**
 * People to be on screens (`rendering/light/screen-cast.js`): each made as `createPerson` makes one, in the clothes of today, moving as asked, and filmed twice, once whole
 * and once close, where they look into the camera, turn, smile and blink.
 *
 * ```js
 * import { createScreenActor } from 'roamwright/rendering/people/screen-actors.js';
 * import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
 *
 * const singer = createScreenActor({ fem: true, hairStyle: 'wavy', skin: 0x8a5a3c, does: ['cheer', 'stand'], wears: [{ cut: 'dress', colour: 0xc02040 }] }),
 *   walker = createScreenActor({ hairStyle: 'fade', does: ['walk'], mood: 'proud', turned: 0.4, wears: [{ cut: 'jeans', colour: 0x2a3850 }] }),
 *   elder = createScreenActor({ age: 0.9, hairStyle: 'combed', smiles: 1, does: ['nod', 'stand'] });
 * const cast = createScreenCast({ faces: [singer.face, elder.face], figures: [singer.figure, walker.figure] });
 * ```
 *
 * @level whole
 * @need somebody for an advertisement, a poster or a film on a screen
 * @module
 */
import { HAIR_TODAY } from '../../geometry/people/hair-today.js';
import { todaysGarments } from '../../geometry/people/wardrobe-today.js';
import { naturalEyelidClosure } from '../../motion/people/biped-posture.js';
import { createPerson, personLook } from './person.js';

const FACE = { up: 1.615, middle: 1.53, high: 0.66, away: 2.6 }, // metres: how high a face is, the middle of a close picture and how much it holds, and how far off its camera stands
  WHOLE = { high: 2.12, middle: 1.02, away: 9 }, // the same of a whole figure, whose feet are at the picture's foot
  EYES_TURN = 0.35, // radians the eyes go from the middle at most
  BLINK = 0.15, // seconds
  REST = 1.6; // seconds between two acts

/**
 * @param {object} words What they are like, as `createPerson` takes it (`skin`, `hair`, `age`, `fem`, `hairStyle`, `wears` ...), and
 * @param {readonly string[]} [words.does=['stand']] The movements they go through in the whole picture, one after the other (`createMovement`); a single `'walk'` or `'run'` goes on without end.
 * @param {string | object} [words.mood='glad'] How they feel, as it shows in how they move.
 * @param {number} [words.smiles=0.7] How much they smile, 0 to 1.
 * @param {number} [words.turned=0.25] How far they stand turned from the camera, radians, in the whole picture.
 * @param {number} [words.seed=1] The same seed makes the same person.
 * @param {object} [options]
 * @param {number} [options.detail=0] As for `createPerson`; 1 for a page with little to spend.
 * @param {{ far: object, near?: object }} [options.bodies] Their bodies, where a worker has built them.
 * @returns {{ face: import('../light/screen-cast.js').ScreenTake, figure: import('../light/screen-cast.js').ScreenTake, person: object }}
 */
export function createScreenActor(
  { does = ['stand'], mood = 'glad', smiles = 0.7, turned = 0.25, seed = 1, ...words },
  { detail = 0, bodies } = {},
) {
  const person = createPerson({ seed, ...words }, { detail, bodies, kinds: todaysGarments(), kit: { hairCuts: HAIR_TODAY } }),
    { group, figure } = person,
    tall = group.scale.y,
    own = (seed * 0.618) % 1;
  // one set of movements, begun once each; between two of them one stands
  const acts = does.map(name => ({ name, ...person.move(name, { mood }) })),
    stand = person.move('stand', { mood }),
    round = acts.reduce((sum, { seconds }) => sum + (Number.isFinite(seconds) ? seconds + REST : 0), 0);

  function pose(seconds) {
    if (!round) return acts[0].pose(seconds);
    let left = seconds % round;
    for (const act of acts) {
      if (left < act.seconds) return act.pose(left);
      left -= act.seconds;
      if (left < REST) break;
      left -= REST;
    }
    return stand.pose(seconds);
  }
  function look(seconds, away) {
    const every = 3.1 + own * 1.7,
      since = (seconds + own * 5) % every,
      blink = since < BLINK ? Math.sin((Math.PI * since) / BLINK) : 0;
    if (figure.lid) {
      const closed = naturalEyelidClosure({ restingDrape: figure.lidRest, smile: smiles, blink });
      figure.lid.rotation.x = -figure.lidA * (1 - closed);
    }
    if (!figure.face) return;
    const { corner, eye, felt = 1 } = figure.face;
    corner.forEach((bone, side) =>
      bone.position.set((side ? 1 : -1) * 0.005 * smiles * felt, 0.0085 * smiles * felt, 0.0016 * smiles * felt),
    );
    const toCamera = Math.max(-EYES_TURN, Math.min(EYES_TURN, -away));
    for (const bone of eye) bone.rotation.set(0, toCamera, 0);
  }
  return {
    person,
    face: {
      object: group,
      from: [0, (FACE.up + 0.03) * tall, FACE.away],
      at: [0, FACE.middle * tall, 0],
      high: FACE.high * tall,
      update(seconds) {
        const away = 0.4 * Math.sin(seconds * 0.31 + own * 6);
        stand.pose(seconds);
        group.rotation.y = away;
        look(seconds, away);
      },
    },
    figure: {
      object: group,
      from: [0, WHOLE.middle * tall + 0.25, WHOLE.away],
      at: [0, WHOLE.middle * tall, 0],
      high: WHOLE.high * tall,
      update(seconds) {
        pose(seconds);
        group.rotation.y = turned;
        look(seconds, turned);
      },
    },
  };
}

/**
 * Makes actors whose bodies workers build meanwhile (`screenActorJobs`), in place of some tenths of a second each on the page.
 *
 * @param {{ run: Function } | null} workers The world's pool (`world.workers`); without one the page builds them.
 * @param {readonly object[]} rows Each as {@link createScreenActor} takes it.
 * @param {object} [options] As {@link createScreenActor} takes them.
 * @returns {Promise<Array<ReturnType<typeof createScreenActor>>>}
 */
export function orderScreenActors(workers, rows, options) {
  return Promise.all(
    rows.map(async row => {
      const { does: _does, mood: _mood, smiles: _smiles, turned: _turned, seed = 1, ...words } = row,
        built = await workers?.run('screen person', { look: personLook(words, todaysGarments()), seed })?.catch(() => null);
      return createScreenActor(row, { ...options, bodies: built ? { far: built[0], near: built[1] } : undefined });
    }),
  );
}
