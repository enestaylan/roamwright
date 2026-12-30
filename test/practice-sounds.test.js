// Who practises behind a window: phrases made up of a scale, and where they are heard from.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { practiceSounds, practiceVoices, practisedPhrase, SCALES } from '../runtime/sound/practice-sounds.js';

test('what is practised keeps to its scale but for the slip, after which the phrase is begun again', () => {
  const random = mulberry32(5),
    phrases = Array.from({ length: 60 }, () => practisedPhrase(random, { scale: SCALES.minor }).notes);
  for (const notes of phrases) {
    const off = notes.filter(([note]) => !SCALES.minor.includes(((note % 12) + 12) % 12)),
      again = notes.findIndex(([, , rest]) => rest > 0);
    assert.ok(notes.length > 8 && notes.every(([note, long]) => note > -12 && note < 24 && long > 0));
    assert.ok(off.length <= 1, `${off.length} wrong notes`);
    if (again < 0) continue;
    assert.deepEqual(notes[again][0], notes[0][0], 'from its first note');
  }
  assert.ok(phrases.some(notes => notes.some(([, , rest]) => rest > 0)));
});

test('each room is heard by its own instrument, note after note', () => {
  const rows = practiceSounds({ rooms: [{ at: [1, 5, 2], plays: 'piano' }, { at: [9, 5, 2], plays: 'violin' }, { at: [9, 2, 8], plays: 'clarinet' }] }), // prettier-ignore
    random = mulberry32(2);
  assert.throws(() => practiceSounds({ rooms: [{ at: [0, 0, 0], plays: 'drum' }] }), RangeError);
  for (const { voice, at, with: more } of rows) {
    const swells = [],
      sound = { ready: () => true, random, swell: note => swells.push(note) },
      { notes, ...how } = more(random);
    practiceVoices[voice].call(sound, 1, { notes, ...how });
    assert.equal(at.length, 3);
    assert.ok(swells.length >= notes.length);
    assert.ok(
      swells.every(({ frequency, from, gain, cutoff }) => frequency > 80 && frequency < 4200 && from >= 0 && gain < 0.05 && cutoff < 2500),
    );
    const begins = [...new Set(swells.map(({ from }) => from))];
    assert.ok(begins.every((from, i) => i === 0 || from > begins[i - 1]));
  }
});
