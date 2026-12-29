// What stands at a place only at some chapters of its story.
import assert from 'node:assert/strict';
import test from 'node:test';
import { followStory, keepToStory, NOT_IN_THE_WAY, standsNow } from '../runtime/films/story-stand.js';

function filmsOfPlace() {
  const heard = { begin: [], end: [] };
  return {
    films: { onBegin: act => heard.begin.push(act), onEnd: act => heard.end.push(act) },
    begin: (film, isAgain) => heard.begin.forEach(act => act(film, isAgain)),
    end: (film, isAgain) => heard.end.forEach(act => act(film, isAgain)),
  };
}

test('a place shows the moment of its film, and none when it is over; a film gone back over changes nothing', () => {
  const place = filmsOfPlace(),
    seen = [],
    now = followStory(place.films, ({ moment, playing }) => seen.push([moment?.book, moment?.chapter, playing]));
  assert.deepEqual(now, { moment: null, playing: null });
  place.begin({ id: 'ford', book: 2, chapter: 5 });
  assert.equal(standsNow({ until: { book: 2, chapter: 5 } }, now), false);
  place.end({ id: 'ford' }, true);
  place.begin({ id: 'ford', book: 2, chapter: 5 }, true);
  place.end({ id: 'ford' });
  place.begin({ id: 'market' });
  assert.deepEqual(seen, [
    [2, 5, 'ford'],
    [undefined, undefined, null],
    [1, 0, 'market'],
  ]);
});

test('out of its era a camp is not seen, lit, walked on or in the way, and in it all is as it was', () => {
  const place = filmsOfPlace(),
    [fire, other] = [{ id: 'its fire' }, { id: 'a fire of the town' }],
    sites = [fire, other],
    deck = { y: 3 },
    [round, box] = [{ r: 2 }, { hx: 4, hz: 1 }],
    people = { range: 60 },
    actors = {},
    group = { visible: true };
  keepToStory({
    era: { from: { chapter: 4 }, until: { chapter: 9 } },
    ...{ films: place.films, group, fires: [fire], sites, decks: [deck], solids: [round, box], residents: [people], crowds: [actors] },
  });
  const state = () => [group.visible, sites.length, deck.y, round.r, box.hx, people.range];
  assert.deepEqual(state(), [true, 2, 3, 2, 4, 60]);
  assert.equal(actors.shownWith, group);
  place.begin({ id: 'before', chapter: 2 });
  assert.deepEqual(state(), [false, 1, -Infinity, NOT_IN_THE_WAY, NOT_IN_THE_WAY, 0]);
  assert.deepEqual(sites, [other]);
  place.begin({ id: 'long after', chapter: 12 });
  assert.equal(sites.length, 1);
  place.begin({ id: 'there', chapter: 4 });
  assert.deepEqual(state(), [true, 2, 3, 2, 4, 60]);
});

test('what gives way in the free world is down from the start', () => {
  const group = { visible: true };
  keepToStory({ era: { yields: true }, films: filmsOfPlace().films, group });
  assert.equal(group.visible, false);
});
