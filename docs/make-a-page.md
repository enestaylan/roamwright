---
title: Make the page round a world
---

# Make the page round a world

Every world opens with a title over a drawn picture of its own, and tells there step by step how it is made, until the finished world shows through. `createWorld` does it for you. This guide says what each part is for, what can be changed, and how a part of your own takes its place.

## One page for every world

A campus, two centuries of one harbor and a town by a river open, look and are used alike: the same title and bar, column of buttons, keys, compass, small and whole map, search, settings, quality and numbers, with a mouse as with a finger. Who has found the way about one world has found it about all.

![Six example worlds, each on a desk and below it on a phone held on its side: the same buttons, compass, small map and quality around six different views.](https://raw.githubusercontent.com/enestaylan/roamwright/main/docs/one-page.jpg)

A world brings what is its own, and the page follows:

| A world gives                              | The page has                                                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `name`, `title`                            | the title, its picture and the steps on its bar                                                                                 |
| `places`                                   | their names over the roofs, on both maps, on the compass and in the search; each has an address of its own, which the bar shows |
| `roads`, `people`                          | streets on both maps, and the names of both in the search                                                                       |
| `wiki`, `films`, `sound`                   | their buttons, keys and rows; without them there are none                                                                       |
| `settings.rows`, `keys`, `buttons.buttons` | rows, keys and buttons of its own beside those of every world                                                                   |
| `words`, and the custom properties `--rw-` | its language, colors and letters                                                                                                |

A world with addresses of its own beside its places (a scene, a map, an article) says what each kind means with `createAddressKinds`: `find` gives what an address names, `open` goes there, `missing` says that there is none. Give its `open` to `createAddressBar` as `opens`. `leadsOn` says where an old address leads now, `missingAt` where the visitor is told that there is no such thing, `panels` makes an opened panel a step that Back closes, and `raises: true` is for a world that raises its land by the address and leads the visitor there once they are in.

What the page cannot do yet is added to the engine, by an option, and every world has it from then on. `npx roamwright check page` holds a world to that: it tells each line that listens to the keys, asks which device it is, keeps something in the browser, runs frames or lays its own words over the picture, and names the part that does it. A world with several lands and pages of its own takes the same parts one by one, as `createWorld` does.

## The title

With nothing passed, the title has the world's name, the same keys as the page's corner, a loading bar and a sky with mountains. A line over it and one under it make it yours:

```js
await createWorld({
  ...place,
  title: { over: 'A walk through', sub: 'Ten houses and a hill' },
});
```

| Field         | What it is                                                                            | By default                                      |
| ------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `name`        | the world's name                                                                      | the world's own                                 |
| `over`, `sub` | a small line over it, and one under it                                                | none                                            |
| `parts`       | what the world is made of (books, islands), as a numbered column                      | none                                            |
| `hints`       | lines of its own in place of the keys, `[keys, what they do]`; an empty list for none | the rows of the page's corner, `createKeyGuide` |
| `credits`     | what the world is after: one line, and the rest behind a word                         | none                                            |
| `links`       | small links, `{ name, href }`                                                         | none                                            |
| `light`       | `'day'`: dark letters on a bright sky. `'night'`: bright ones on a dark sky           | `'day'`                                         |
| `theme`       | its colours and letters, over those of the light                                      | `TITLE_LIGHTS`                                  |
| `look`        | any other property of its style, by its full name (`--tt-size`)                       | `TITLE_CSS`                                     |
| `backdrop`    | the picture behind it; `false` for none                                               | a clear morning over mountains                  |
| `opening`     | what the bar says before the first step                                               | Opening the page                                |
| `waits`       | whether the visitor presses a button to come in                                       | `false`: the title goes by itself               |
| `fadeMs`      | how long it takes to go                                                               | 900                                             |

`title: false` leaves it out. A name that is not there is told in one line, with what there is instead.

The titles of six example worlds, each drawn from its own `title.js`:

![Six titles, each with its world's name, the steps on a bar, the keys and a drawn picture: two of Istanbul, New York, a campus, a town by a river and a valley.](https://raw.githubusercontent.com/enestaylan/roamwright/main/docs/titles.jpg)

This one is changed much: a night, with letters of its own, and a picture of high buildings and walls of light.

```js
await createWorld({
  ...place,
  title: {
    over: 'The lower town',
    sub: 'It never sleeps',
    light: 'night',
    theme: { accent: '#ffb84d', display: "'Avenir Next', sans-serif" },
    look: { '--tt-size': '60px' },
    hints: [['Any key', 'go on']],
    backdrop: {
      seed: 42,
      layers: [
        { kind: 'sky', stops: [[0, '#141a3a'], [0.7, '#c9688a'], [1, '#f6b27e']] },
        { kind: 'skyline', base: 0.9, of: [{ form: 'highOnes', count: 24, lit: 0.4 }], haze: ['rgba(250, 164, 130, 0.6)', 0.4] },
        { kind: 'signs', base: 0.9, at: [[0.1, 0.05, 0.08, 0.12], [0.9, 0.08, 0.06, 0.16]] },
        { kind: 'water', top: 0.9, colours: ['#3d2f55', '#17182c'], glint: '#ffb7cf' },
      ],
    },
  },
});
```

## The picture behind it

The picture is a list of layers, painted from the back to the front. It is drawn as shapes at the screen's own size, so it is sharp on every screen, needs no file, and moves a little: clouds, boats, gulls, light on the water. The same rows and `seed` give the same picture. For a visitor who asks for less motion it stands still. A soft ground lies behind the words, so that they are easy to read over any picture; `veil` in the backdrop changes it.

| `kind`                             | What it draws                                                            |
| ---------------------------------- | ------------------------------------------------------------------------ |
| `sky`                              | the sky's colours from top to foot, and its sun                          |
| `clouds`, `gulls`, `beasts`        | what goes over it                                                        |
| `range`, `hills`, `haze`           | snowy mountains, soft hills, the air between near and far                |
| `water`, `boats`, `ships`, `shore` | water that glitters, with boats of four forms, or tall ships on a sea    |
| `skyline`                          | a town, on ground that rises and falls, with its reflection in the water |
| `signs`                            | walls of light that change their picture                                 |
| `floatingMountain`, `dustColumn`   | for a world of wonders                                                   |

[`TITLE_LAYERS`](../rendering/pages/title-layers.js) tells the fields of each. A layer's `depth` says what stands before what; layers of one depth stand as they are listed.

A `skyline` lists its buildings by their `form`: `houses`, `tower`, `domes`, `blocks`, `highOnes`, `wall`, `bridge`, `trees` and `statue`. A place across the picture is a share of its width; a size is a share of a measure that all of them have in common, so a tower keeps its height beside its houses on a wide screen and on a phone held upright. The word `'ground'` lays the ground there: what is listed before it stands behind the hill.

```js
import { openTitle } from 'roamwright/rendering/pages/open-title.js';

openTitle({
  name: 'Haven',
  sub: 'A small town by the water',
  backdrop: {
    layers: [
      { kind: 'sky' },
      { kind: 'clouds', count: 5 },
      { kind: 'hills', height: 0.24, top: 0.52, colours: ['#a3b8b4', '#ccd6c8'] },
      { kind: 'water', top: 0.78 },
      {
        kind: 'skyline',
        base: 0.8,
        mirror: 0.3,
        climb: [[0, 0.02], [0.3, 0.08], [1, 0]], // the ground: how far up it is, from the left to the right
        of: [
          { form: 'tower', x: 0.3, high: 0.24, roof: { high: 0.1, colour: '#5f666b' } },
          'ground',
          { form: 'houses', to: 0.7, rows: 3, roof: 'gable', walls: ['#e2cfa9', '#d8b48f'] },
          { form: 'trees', from: 0.6, kinds: ['cypress', 'round'], count: 12 },
        ],
      },
      { kind: 'boats', forms: ['lateen', 'row'], count: 3 },
    ],
  },
});
```

**A building of your own** is a `form` with its fields and how it is painted. It stands among the engine's in the same row, in the same light:

```js
import { createTitleBackdrop } from 'roamwright/rendering/pages/title-backdrop.js';

const mill = {
  row: { x: 0.5, high: 0.16, colour: '#8a6a55' },
  paint({ pen, size, width, groundAt }, { x, high, colour }) {
    const [at, tall] = [x * width, high * size];
    pen.fillStyle = colour;
    pen.fillRect(at - tall * 0.2, groundAt(at) - tall, tall * 0.4, tall);
  },
};
createTitleBackdrop(canvas, { layers: [{ kind: 'sky' }, { kind: 'skyline', forms: { mill }, of: [{ form: 'houses' }, { form: 'mill', x: 0.7 }] }] });
```

**A layer of your own** is given as `kinds: { rain: { row, make, draw } }` beside the engine's: `make` paints what it needs once, `draw` puts it on the picture at a moment. **A picture of your own** altogether is a function in the place of `backdrop`: it is given the canvas, and gives back what ends it.

## How the loading is told

One bar on the title tells every step: `4 of 9 · Laying the land`. It only rises, and nothing else tells of the loading. It is as full as the time the steps take: how long each took is kept in the browser, and the next visit's bar goes by that (`world.took` tells it). Inside a long step it goes on by itself towards the step's end, slower on a device that has been slow so far, also while the page is too busy to draw anything else; it is full when the title goes. When the first picture is drawn, the title fades over it.

A world that makes much of its own in `build` tells of it there. `tell` puts a line on the bar and waits until it is seen:

```js
await createWorld({
  ...place,
  async build(world, tell) {
    await tell('Raising the towers');
    // ... the towers
    await tell('Hanging the lamps');
    // ... the lamps
  },
});
```

A world that goes on raising houses frame by frame, near ones first, tells how much of them stands, in words of its own. The title stays until all of it does, and its bar goes on meanwhile; it goes too if nothing more comes to stand for twenty seconds:

```js
let near = 40; // houses still to be raised
await createWorld({
  ...place,
  onFrame: (_, world) => world.tellRaised({ 'Raising the houses': 1 - Math.max(0, --near) / 40 }),
});
```

Whoever is near in the first view stands there before the title goes. The engine sees to it for the `people` of the world. People of another kind tell of themselves: `raised()` of `createStreetLife` gives `{ all, inSight }`, and `tellRaised` takes that in the place of a number. The title waits for what is `inSight`; the others come while the visitor is already there, and the canvas has `data-settled="true"` once all of them have.

The words of the engine's own steps are the world's `words`, the names of `WORLD_WORDS`: `words: { build: 'Building the town' }`. If the world cannot be made, the bar says so and a button loads the page again.

**A title that waits** has a button, for a world that begins with sound or fills the screen, which a browser allows only after a press:

```js
await createWorld({
  ...place,
  title: { waits: true },
  words: { enter: 'Come in' },
});
```

## The picture on the browser's tab

Every page has one: the engine's own, unless its title names another. `icon` is `'hills'`, `'tower'`, `'tree'`, `'skyline'` or `'houses'`, drawn in the title's `accent`; or SVG shapes of your own in a square of 32; or the address of a picture:

```js
export const TITLE = { name: 'The valley', icon: 'tree', theme: { accent: '#ffb84d' } };
```

It is written into the page as a data address (`runtime/pages/tab-icon.js`), so no browser asks the server for a `favicon.ico`.

## Its size, its pace and its quality

Nothing is to be done for them. The picture is as large as the screen, at most 3840 x 2160 on a desk and 1920 x 1080 on a phone, and moves at sixty frames a second at the most. The settings offer Automatic, Low, Medium, High and Ultra, and a choice is kept in the browser. [Quality that fits the device](quality.md) tells what each level draws, and how a part of your own follows them.

## What stands round the view

Every world has the same edges, and shows of them what it has something for (`rendering/world/world-edges.js`):

| Where                 | What                                                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| At the head           | The compass with the `places` on it, and under it the place one is at, or the nearest and how far                                    |
| At the left           | The column of buttons: map, search, wiki, settings, day or night, flying, the numbers, full screen or controls, sound                |
| At the right          | The small map, and under it the level of quality and whether it follows the device; a press opens the settings                       |
| Under these, or by F3 | How the page runs: frames a second, the time of script and card, the picture's size, memory and threads. At a desk they show at once |
| In a corner           | The keys, for those who have them                                                                                                    |
| At the foot           | A short message, which comes and goes: `world.page.edges.say('The last boat goes at dusk.')`                                         |

A world without a sky has no button for the day, one without a sound none to mute it. The words of a button, one more of your own, and one to leave out:

```js
await createWorld({
  ...place,
  buttons: {
    names: { map: 'The chart of the bay' },
    buttons: [{ name: 'Ring the bell', letter: 'B', press: () => bell.ring() }],
    without: ['metrics'],
  },
});
```

`buttons: false` leaves out the column. Its colours are those of the page's [theme](../runtime/pages/page-theme.js).

**On a phone** the page lies on its side however the phone is held, clear of the notch. A stick comes up under the left thumb, any other finger looks round, and while one flies two arrows rise and sink. The controls' button tells it. What you add to such a page asks `createStageView` ([`stage-view.js`](../runtime/pages/stage-view.js)) for its width, its height and where a finger is, since the browser answers for the phone as it is held.

## There with the page's first bytes

`createWorld` can only lay the title when its script has come, and that takes a moment. So that a visitor sees the picture at once, keep the title as data in a file of its own, `title.js`, which imports nothing:

```js
export const TITLE = { name: 'The valley', sub: 'Ten houses and a hill', backdrop: { layers: [{ kind: 'sky' }, { kind: 'range' }] } };
```

And open it in the page, ahead of the world's own script:

```html
<script type="module" data-title="./title.js">
  import { openTitle } from 'roamwright/rendering/pages/open-title.js';
  import { TITLE } from './title.js';

  openTitle(TITLE);
</script>
<script type="module" src="./world.js"></script>
```

`npx roamwright build` then writes the words, their style and the script that draws the picture into the page itself: the title stands before anything else is asked for. `createWorld` finds it there, tells its steps on it, and fades it. `world.js` needs no word about it.

**A picture of the world itself** can stand there in place of a drawn one: `picture` in the title's data, with `backdrop: false`. `from` is the view it is taken from, and `node scripts/world-pictures.mjs examples/<world> title title-tall` takes it, with nobody close before the lens. `sharp` is the same picture at 3840 x 2160: a browser loads it only where the screen can show it. `tall` is for a phone held upright.

```js
export const TITLE = {
  name: 'The valley',
  picture: {
    src: './title.webp',
    sharp: './title-sharp.webp',
    from: { eye: [0, 1.8, 20], look: [0, 3, 0], hour: 14, fov: 46, exposure: 1.1 },
    tall: { src: './title-tall.webp', from: { eye: [0, 1.8, 16], look: [0, 4, 0], hour: 14, fov: 58 } },
  },
  backdrop: false,
};
```
