---
title: runtime/films
---

# runtime/films

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/films/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A fade to black that stops when the film is paused

`createSceneFade` of `runtime/films/scene-fade.js` ([A world](world.md)). Fades to black and back that keep to a scene's own clock, so that pausing the scene pauses the fade.

```js
import { createSceneFade } from 'roamwright/runtime/films/scene-fade.js';

const curtain = document.createElement('div');
const fade = createSceneFade((frames, timing) => curtain.animate(frames, timing));
```

**Gives back:** `start`, `update`, `clear`.

## A film to pause, and to jump to any second of it

`createScenePlayer` of `runtime/films/scene-player.js` ([A world](world.md)). A scene's player: pausing it, and seeking to any second of it behind a curtain, for the bar (`runtime/films/scene-player-bar.js`) and the keys that ask.

```js
import { createScenePlayer } from 'roamwright/runtime/films/scene-player.js';

const playback = { ev: null, t: 0 };
const film = createScenePlayer({ playback, restage: () => (playback.t = 0), setCurtain() {}, showCaption() {}, sound: { muted: false, mute() {} } });
film.togglePause();
```

**Gives back:** `seekTo(seconds)`, `togglePause()`, `tick()` (each held frame), `reset()` (a scene begun or ended), `finishUnseenSteps()` (after steps run unseen by others), `setWorldStep(step)` (one unseen update of the world by `dt` seconds, and whether it is only passed through), and what stands: `paused`, `seeking`, `settling`, `target`.

## A film's caption that never lies over a face

`createCaptionKeeper` of `runtime/films/caption-keeper.js` ([A page](page.md)). Keeps the words under a film clear of its people's faces: it reads where the caption stands on the page, who faces the lens and what else lies over the picture, asks `createCaptionPlacer` (`runtime/films/caption-place.js`) for the place, and moves the caption there, at once at a cut and gliding within a shot.

```js
import { createCaptionKeeper } from 'roamwright/runtime/films/caption-keeper.js';

const captions = createCaptionKeeper({ caption: () => document.querySelector('#caption'), camera, people: () => [] });
captions.update(1 / 60); // each frame of a film
captions.cut(); // when its camera cuts
```

**Gives back:** `update` makes no new object.

## A film's caption that never lies over a face

`createCaptionPlacer` of `runtime/films/caption-place.js` ([A world](world.md)). Places a scene's caption clear of the faces turned to the lens, those who speak first, then the silent and the dead: stays at bottom-centre when free, snaps to a free corner at a cut, or glides once after `holdSeconds` (default 1 s) mid-shot without bouncing back and forth within a shot. Works at desktop and phone sizes and honours reduced motion.

```js
import { createCaptionPlacer } from 'roamwright/runtime/films/caption-place.js';

const placer = createCaptionPlacer();
const { place } = placer.update({ screen: { width: 1280, height: 720 }, captionSize: { width: 500, height: 90 }, faces: [{ x: 640, y: 640, tall: 120 }], time: 0 });
```

**Gives back:** `update`, `cut`, `reset`, `detectCameraCut`.

## A film's title card, captions, curtains, player's bar and skip button over the picture

`createSceneScreen` of `runtime/films/scene-screen.js` ([A page](page.md)). What stands over the picture while a scene plays: the line that says where it comes from, its card (a mark, a name and a place), the caption, the curtain its script draws and the one its player seeks behind, the player's bar and the button that leaves it. `createSceneScreen` shows, changes and hides them. A page that is there before any script has them already, as `sceneScreenHtml` and `SCENE_SCREEN_CSS` write them (`worldDocument` puts both in); on any other page the screen puts the same markup and style in itself.

```js
import { createSceneScreen } from 'roamwright/runtime/films/scene-screen.js';

const screen = createSceneScreen({ source: film => film.tale });
screen.open({ title: 'The ford at dusk', where: 'Below the mill', tale: 'The miller’s tale' });
screen.caption('Nobody had crossed since the thaw.');
screen.close();
```

**Gives back:** `part` gives the element of one of `SCENE_SCREEN_PARTS`; `caption` changes the words after a breath, if they are `stillShowing` by then, and `showCaption` at once (a seek); `afresh` stands the card there again with no caption, as at a film's start; `fade` is the curtain of the film's own script and `setCurtain` the one it is sought behind; `dispose` leaves the page as it was. **Ends:** `dispose()`.

## A house, a camp or a bridge that stands only at some chapters of a story, with its fires, floors, walls and people

`keepToStory` of `runtime/films/story-stand.js` ([A page](page.md)). What of a place comes and goes with its story. The moment a place shows is that of the film being played there, and none in the free world, which holds the whole story at once (`story-time.js`); what has an era is shown, lit, walked on and in the way only while it stands.

```js
import { keepToStory } from 'roamwright/runtime/films/story-stand.js';

const heard = { begin: [], end: [] },
  films = { onBegin: act => heard.begin.push(act), onEnd: act => heard.end.push(act) },
  bridge = { visible: true };
keepToStory({ era: { until: { book: 1, chapter: 9 } }, films, group: bridge }); // it burns in the ninth chapter
heard.begin.forEach(act => act({ id: 'the-ford', book: 1, chapter: 12 }));
console.log(bridge.visible); // false
heard.end.forEach(act => act({ id: 'the-ford' }));
console.log(bridge.visible); // true
```

## A list of films to watch, by their groups

`createFilmList` of `runtime/films/film-list.js` ([A page](page.md)). The list of a world's films, or of whatever else is watched or gone to: filed under groups that fold away, found by any word of them, each with its place, what happens in it, and a button to watch it or go there.

```js
import { createFilmList } from 'roamwright/runtime/films/film-list.js';

const list = createFilmList({
  films: [{ id: 'race', name: 'The boat race', where: 'The harbour', group: 'Summer', text: 'Two crews and one buoy.' }],
  watch: film => console.log(film.name),
});
list.draw();
```

**Gives back:** `draw` writes the list and brings the film of now into sight, each time it opens; `say` puts a line where the count stands.

## A town that keeps room for the films played in it

`sceneClearing` of `runtime/films/scene-clearings.js` ([Groups and places](place.md)). What a film needs kept clear where it plays: the spots its people stand on, walk to and are struck at, and its camera's ways. A town that is planned round its story asks for these before it sets a house or a tree down.

```js
import { sceneClearing } from 'roamwright/runtime/films/scene-clearings.js';

const { spots } = sceneClearing({ cast: { smith: { p: [2, 1] } }, steps: [[3, 'move', 'smith', 5, 1, 2]], cam: [] });
spots; // [[2, 1, 0], [5, 1, 0]]
```

**Gives back:** `spots` as `[east, south, up]` from the film's place, metres.

## Every place a film will show loaded before it begins, and its captions timed

`createZonePreparer` of `runtime/films/scene-zones.js` ([A world](world.md)). Scene anchor resolution, multi-zone pre-streaming collector, and caption timing helpers. Pure runtime module with zero Three.js or DOM dependencies.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createZonePreparer } from 'roamwright/runtime/films/scene-zones.js';

const prepare = createZonePreparer({
  ...{ playback: { A: { x: 10, y: 0, z: 0 } }, spaces: { land: { ground: groundAt } }, orderSeenFrom() {}, nearDetailAt: async () => {} },
  anchorAt: (film, key, out) => Object.assign(out, { x: 500, z: 0 }),
});
```

## Places in a film's script written from the scene's middle, or by somebody's name

`resolveScenePos` of `runtime/films/scene-script.js` ([A world](world.md)). Scene script coordinate resolution and step-analysis helpers: resolves anchor-relative positions, named places, `['ground', offset]` heights, continuous walks, prop-carried moves, and blast wear. Pure runtime module with zero Three.js or DOM dependencies.

```js
import * as THREE from 'three';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { resolveScenePos } from 'roamwright/runtime/films/scene-script.js';

const actors = { hero: { x: 4, y: 0, z: -2, height: 1.8, yaw: 0 } };
const at = resolveScenePos('hero:eyes', { x: 0, y: 0, z: 0 }, actors, groundAt, () => null, null, new THREE.Vector3());
```

**Gives back:** The populated `out` object.

## Places that stand only at some chapters of a story

`standsAt` of `runtime/films/story-time.js` ([A page](page.md)). What of a world stands at a moment of its story. A moment is a book and a chapter of it; the free world has none, and holds the whole story at once.

```js
import { standsAt } from 'roamwright/runtime/films/story-time.js';

const inn = { from: { book: 1, chapter: 4 }, until: { book: 2, chapter: 9 } };
standsAt(inn, { book: 1, chapter: 7 }); // true
```

## Play, pause and a scrubber under a film

`createScenePlayerBar` of `runtime/films/scene-player-bar.js` ([A page](page.md)). A scene player's bar: play and pause, ten seconds back and forward, a scrubber showing the scene's length and where it stands (a click or a drag to any moment), and the time. Mouse, touch and pen through pointer events; keys through `handleKey`, which the host calls from its own key handler (Space, the left and right arrows, Home).

```js
import { createScenePlayerBar } from 'roamwright/runtime/films/scene-player-bar.js';

let second = 0,
  isPaused = false;
const bar = createScenePlayerBar({
  root: panel,
  duration: () => 90,
  time: () => second,
  paused: () => isPaused,
  onToggle: () => (isPaused = !isPaused),
  onSeek: to => (second = to),
});
bar.update(1 / 60); // each frame
```

**Gives back:** `update`, `handleKey`, `wake`, `reset`, `dispose`. **Ends:** `dispose()`. **Shown by:** [scenes.js](../../examples/scenes.js).

## Smoke, sparks or spray that goes on through a film, at many places or along a front that moves, without a loop

`burstSteps` of `runtime/films/burst-steps.js` ([Parts](part.md)). The bursts of a film that go on for a while: smoke off a row of fires, spirits that circle somebody, the spray and the silt along a wave that runs over the land. Told once with its beat, its places and what changes on the way, in place of a loop over seconds. Each gives rows of a scene's script (`scene-script.js`), to be put among the others.

```js
import { burstSteps, frontSteps } from 'roamwright/runtime/films/burst-steps.js';

burstSteps({ kind: 'smoke', from: 4, to: 9, every: 1.5, at: [[0, 2, 0], [6, 2, 1]], count: 10, size: 2 }); // by turns off two fires
// a wall of water, 12 m high at first and 3 m at last, comes 200 m nearer in ten seconds
frontSteps({ kind: 'spray', from: 20, to: 30, every: 0.8, marks: [[20, -200], [30, 0]], along: [-40, 0, 40], over: [12, 3], count: 50, size: [6, 3], speed: [12, 7] });
```

**Gives back:** The steps: `[second, 'burst', kind, where, count, size, speed]`.

## The look of a film's bar with its play button and its line of time

`SCENE_PLAYER_CSS` of `runtime/films/scene-player-style.js` ([A page](page.md)). The look of a scene player's bar (`scene-player-bar.js`), apart from it, so that a page whose stylesheet has it already fetches it once.

```js
import { SCENE_PLAYER_CSS } from 'roamwright/runtime/films/scene-player-style.js';

const style = document.createElement('style');
style.textContent = SCENE_PLAYER_CSS;
```

## The people and cameras of a film told along a hall, a shore or a street that lies aslant

`turnedMarks` of `runtime/films/turned-marks.js` ([Parts](part.md)). The marks of a film played where nothing lies east and west: a temple's axis, a shore, a street. Its people, bursts and cameras are told along that line and across it, and come out as the film's own metres east and south, written to the hundredth.

```js
import { turnedMarks } from 'roamwright/runtime/films/turned-marks.js';

const hall = turnedMarks({ turn: 0.35 }); // the hall runs so far round from east
hall.spot(8, 0.4); // where somebody stands, 8 m along it and 0.4 m to its right
hall.lens(-3, 1.6, 2); // a camera there, 1.6 m over the film's own ground
hall.over(5, 1.2, 0); // a burst there, 1.2 m over the ground under it
```

**Gives back:** The marks: on the ground, `[x, z]`; in the air, `[x, height, z]`; and so high over the ground of that place, `[x, ['ground', height], z]`.

## The people of one place in the cast, what they share told once, and a list of them for the page of who is who

`personOf` of `runtime/films/cast-rows.js` ([A world](world.md)). The entries of a cast that share what they are: the people of one city, one company, one book. What they share is told once, and each has its own name, part and look; and a list of them for a page of who is who, with what the cast already tells of each.

```js
import { castGroup, personOf } from 'roamwright/runtime/films/cast-rows.js';

const villager = personOf({ race: 'Human', faction: 'village' }),
  cast = {
    ann: villager('Ann', 'The miller', 'She runs the mill by the ford.', { garb: 'tunic' }),
    bob: villager('Bob', 'A pedlar', 'He comes by in spring.', { garb: 'coat' }, { faction: 'road' }),
  };
castGroup({ title: 'The ford', cast, who: ['ann', ['bob', 'Bob, in his winter coat']] });
```

**Gives back:** An entry: what somebody is called, what they are in a line, what is told of them, how they look, and what of the shared is different.

## The same person older, wounded or in other clothes, beside who they were

`laterSelf` of `runtime/films/later-self.js` ([A world](world.md)). The same person at another time: older, wounded, in other clothes, as an entry of the cast beside the one they already have. The earlier entry stays as it is, and one person is not met twice.

```js
import { laterSelf } from 'roamwright/runtime/films/later-self.js';

const cast = { miller: { name: 'The miller', look: { garb: 'tunic', hair: 0x2a2018 }, home: { at: 'mill', d: [2, 1] } } };
cast.miller_old = laterSelf(cast.miller, { hair: 0xb8b4ac, age: 1 }, { at: 'inn', d: [0, 3] });
```

## The walk of a film's people along a road, in a file or as a group, without working out each leg's seconds

`walkSteps` of `runtime/films/script-ways.js` ([Matter and motion](matter.md)). The steps of a film for people who are on their way: along marks at one pace, each leg begun as the last one ends; a part of a long road that many share, each at a place in the file; a group that keeps its order; and guards who do not wait like posts. Each gives rows of a scene's script (`scene-script.js`), to be put among the others in the order of their times. Metres and seconds are written to the hundredth.

```js
import { fileSteps, walkSteps } from 'roamwright/runtime/films/script-ways.js';

walkSteps(2, 'ann', [[0, 0], [4, 0], [4, 6]], { pace: 1.3 });
// [[2, 'move', 'ann', 4, 0, 3.08], [5.08, 'move', 'ann', 4, 6, 4.62]]
const road = [[0, 0], [0, -40], [30, -70]];
[...fileSteps(0, 'ox', road, [6, 60], { pace: 1 }), ...fileSteps(0, 'carter', road, [4, 58], { pace: 1, side: 1.2 })];
```

**Gives back:** The steps.

## Things that each happen once, at their second: a bell, a line, a door

`CueCursor` of `runtime/films/cue-cursor.js` ([Matter and motion](matter.md)). Plays a list of timed cues forward, each once: what a scene, a tour or a day's timetable does at its moments.

```js
import { CueCursor } from 'roamwright/runtime/films/cue-cursor.js';

const cues = new CueCursor();
cues.advance([[1, 'bell'], [4, 'door']], seconds, ([at, what]) => {}); // each frame: those whose second has come
```

## To be told what is wrong in a film I wrote as data

`filmLength` of `runtime/films/film-rows.js` ([Matter and motion](matter.md)). What a film told as data must hold, checked as it is given: who is in it, what each does and when, in one line that names the film, the step and what is allowed there.

```js
import { checkFilm, filmLength, lineAt } from 'roamwright/runtime/films/film-rows.js';

const film = { name: 'Bread', cast: { ann: { p: [0, 0] } }, steps: [[1, 'act', 'ann', 'wave']], lines: [[1, 4, 'Good morning.']] };
checkFilm('createFilmStage', film, { verbs: ['act'] });
// of a step for 'bob' it says: the film "Bread", step 0 ([1,"act","bob","wave"]): "bob" is not one of its cast: ann
const seconds = filmLength(film);
const line = lineAt(film.lines, 2);
```

**Gives back:** Seconds.

**Made of:**

- `runtime/films/scene-step-names.js`: Which words of a scene's steps are names, and of what: read by tools that check a script against what a world has.

## To jump to any second of a film, forward or back

`planSceneSeek` of `runtime/films/scene-seek.js` ([A world](world.md)). Seeking a scripted scene to any second, forward or back, so that it lands on the state playing would have reached there.

```js
import { planSceneSeek } from 'roamwright/runtime/films/scene-seek.js';

const { restage, steps } = planSceneSeek(12, 4, 60); // back from the twelfth second to the fourth
```

**Gives back:** `restage`, `from`, `to`, `steps`.

## To play a film in the world and put the visitor back where he was

`createSceneDirector` of `runtime/films/scene-director.js` ([A world](world.md)). Plays one scene, then puts the world back: makes ready what the scene needs (its place, set, script, people and props) behind the visitor's view or behind the dark, begins it on its first shot, runs its steps and captions as their time comes, and gives the visitor back the world where they were.

```js
import { createSceneDirector } from 'roamwright/runtime/films/scene-director.js';
import { createCurtain } from 'roamwright/runtime/loading/curtain.js';

const director = createSceneDirector({
  ...{ playback: { ev: null, t: 0 }, cues: { advance() {} }, runStep() {}, page: { mode: 'play' } },
  ...{ places: { spaces: {} }, sets: {}, cast: {}, fetchScript: async () => {}, prepareProps: async () => {} },
  ...{ passage: {}, stage: {}, visitor: player, curtain: createCurtain({ element: () => document.body }) },
});
```

**Gives back:** `start(ev, replay)` plays a scene (`replay`: asked for, not walked into); `placeLost(id)`: a space could not be built; `moved(space)`: the visitor is in another space.

## Which corner of the picture is free of faces

`chooseCaptionPlace` of `runtime/films/caption-slots.js` ([Matter and motion](matter.md)). Which corner of the picture is free for a caption: the faces turned to the lens as boxes on the screen, the slots a caption can stand in, and the best of them.

```js
import { chooseCaptionPlace } from 'roamwright/runtime/films/caption-slots.js';

const place = chooseCaptionPlace({
  screen: { width: 1280, height: 720 },
  captionSize: { width: 500, height: 90 },
  faces: [{ x: 640, y: 640, tall: 120 }], // somebody low in the middle
});
```
