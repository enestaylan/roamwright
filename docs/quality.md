# Quality that fits the device

A picture is made of parts that cost and parts that are seen, and they are not the same ones. A slow device is brought to sixty frames a second by dropping first what costs much and is hardly missed, in one order on a phone and in another on a desk. This page gives the figures for that, and the command that measures them for a world of your own.

## At which level you use it

| You have                           | You do                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a world of the engine              | nothing: `createWorldQuality` (`rendering/world/world-quality.js`) opens on the level guessed for the device, times two frames a second and moves the level until sixty hold                                                                                                                                                        |
| other levels, or parts of your own | the same with `levels`, `phone`, `ladder` and `onLevel`                                                                                                                                                                                                                                                                             |
| a picture and passes of your own   | `createQualityLevels` (`runtime/device/quality-levels.js`): one table of what each level draws with, and the level kept in the browser; and `createLevelFit` (`rendering/picture/level-fit.js`), which puts the one that holds to use. On a phone `createLevelPace` (`rendering/picture/level-pace.js`) keeps the frames even at it |
| a loop and presets of your own     | `createQualityFit` (`runtime/device/quality-fit.js`), which chooses, and `createQualityStore` (`runtime/device/quality-store.js`), which keeps the visitor's choice until they change it                                                                                                                                            |
| a question: what should go first?  | the table below, or one of your own world by `runQualityTable` (`tools/quality-table.cjs`)                                                                                                                                                                                                                                          |

## The levels, and what holds on every one of them

A visitor chooses between Automatic, which is the default, and four levels. They are the same in every world of the engine:

|                              | Low                       | Medium                                        | High                  | Ultra                                    |
| ---------------------------- | ------------------------- | --------------------------------------------- | --------------------- | ---------------------------------------- |
| size of the picture, desk    | the limit                 | the limit                                     | the limit             | the limit                                |
| size of the picture, phone   | 0.75 of each side         | 0.75 of each side                             | the limit             | the limit                                |
| the sun's shadows            | none                      | 1024 texels over 68 m (a phone: 768 over 28)  | 2048 texels over 85 m | 8192 texels over 240 m, drawn each frame |
| shade in corners             | none                      | none                                          | whole                 | whole, at every pixel                    |
| glow, and the eye's own pace | none                      | every second and fourth frame (a phone: 4, 4) | each frame            | each frame                               |
| soft edges                   | none                      | over time                                     | over time             | over time                                |
| people about                 | half                      | all                                           | all                   | all                                      |
| people far off               | detail to 0.72 (0.52)     | whole (a phone: 0.52)                         | whole                 | 16 times as far                          |
| a street's own heads, hands  | the nearest few, 7 m      | the nearest few, 7 m                          | the nearest few, 7 m  | everybody within 28 m                    |
| houses and cars far off      | finer forms to 0.6 (0.45) | whole (a phone: 0.7)                          | whole                 | all in full, however far                 |
| trees                        | in full to 130 m or 60 m  | the same                                      | the same              | in full to 780 m                         |
| grass                        | in three rings to 64 m    | the same                                      | the same              | rings 2, 3 and 5 times as far            |
| reflections on a wet street  | none                      | none                                          | yes                   | yes                                      |
| clouds, rain                 | plain, half               | middling, 0.8 (a phone: plain, half)          | full                  | the finest                               |
| who takes it                 | Automatic, or a hand      | Automatic, or a hand                          | Automatic, or a hand  | a hand alone                             |

**The largest picture** is 3840 x 2160 on a desk and 1920 x 1080 on a phone, on every level, Ultra too (`PICTURE_LIMITS`, `runtime/device/picture-limits.js`). It is a ceiling: a screen of fewer dots is drawn at its own. The long side of the limit goes with the long side of the page, so a phone draws as much upright as on its side. A level's share of the size is a share of the limit, and a small screen loses less by it:

| Screen                         | High and Ultra          | Medium, Low on a phone |
| ------------------------------ | ----------------------- | ---------------------- |
| 1366 x 768, one dot a pixel    | 1366 x 768              |                        |
| 1280 x 720, one dot, and two   | 1280 x 720, 2560 x 1440 |                        |
| 2560 x 1440                    | 2560 x 1440             |                        |
| 3840 x 2160                    | 3840 x 2160             |                        |
| 6016 x 3384                    | 3840 x 2160             |                        |
| phone, 932 x 430 at three dots | 1920 x 885              | 1440 x 664             |
| the same upright               | 885 x 1920              | 664 x 1440             |
| phone, 800 x 360 at two dots   | 1600 x 720              | 1440 x 648             |

**The smoothed picture** (`rendering/picture/taa.js`) keeps what is thinner than a dot for eight frames, all the steps of the lens, except where somebody walks or has just walked, so that nobody leaves a trail. Whoever walks near the lens carries only what is theirs.

**The most frames** are sixty a second (`MOST_FRAMES`, `runtime/frames/frame-cap.js`): on a screen of 120 or 144 Hz the refreshes between are passed over. A tool that times frames lifts it (`ROAMWRIGHT.uncapFrames()`).

**Automatic** follows the device: it opens on what is guessed for it, or on what held on the last visit, and moves by the frames. **A level chosen by hand** is kept in the browser, stands still however slow it is, and is there on the next visit; choosing Automatic again takes the kept choice away. Where the browser keeps nothing a choice holds for the page. The settings name both: `Automatic (Medium)`, and in one line what is reduced now.

**An address may name the level:** `?quality=low`, `medium`, `high`, `ultra` or `auto`, in every world. It goes before everything else: the level chosen before, what suits the device, and a `level` the world holds by itself. It is not kept, it stays in the address from place to place (`withAskedQuality`), and a choice in the settings takes it out. Only a page whose card or memory was lost opens lower for that once.

**A level that needs other programs waits for them.** Whether the picture goes through passes and whether the sun throws shadows decide which program each material is drawn by, so the last steps down to Low ask for a second one of every material. Drawn at once, the next frame waits for them all: a town's stood still for one second on a free computer and for twelve on a busy one. The world goes on at the level it has while they link and changes when they are there (`createLevelPrograms`, `rendering/loading/level-programs.js`; with parts of your own, the `link` of `createWorldQuality` or `createLevelFit`). A change that is not ready after ten seconds, or that fails, is given up: the picture stays at the level it has, the console says so, and Automatic tries no other for a minute (`createLevelChange`, `rendering/picture/level-change.js`). A choice made by hand is kept all the same, and the next visit opens on it.

Everything below is about Automatic, but for [Ultra](#ultra-the-level-that-holds-nothing-back), which only a hand can choose.

## The ladder: one part of the picture at a time

Automatic has more levels between Low and Medium and between Medium and High, each one part of the picture away from the next (`createWholeLadder`, `runtime/device/whole-ladder.js`): a phone goes up and down its own (`PHONE_STEPS`), a desk and a tablet theirs (`DESK_STEPS`, `rendering/world/world-quality.js`).

- **What the eye misses most goes last, and at Low alone:** the passes over the picture, the sun's shadows, half of the people about. Such a step is marked `last`, whatever it would gain.

- **The order comes from the table below.** Going up from Medium, what the eye gains most by for its cost comes first; coming down, what costs much and is hardly missed goes first. A world of the engine gives up its clouds first and the sharpness of its picture late.
- **Phone and desk differ.** A phone opens at Medium and climbs; a desk opens on High and gives something up only when it must. A desk keeps the screen's own size and full light at every level down to Medium; a phone gives up size, though late.
- **A picture lost unseen waits.** A phone short of memory takes the picture of a page that is not shown. `watchContextLost` renews it when the visitor comes back, on the same level: renewed unseen, it would take the memory from the page that is looked at.
- **It knows what is slow.** There is one order for a device whose graphics card is short of time and one for a device whose script is. They meet at Low, Medium and High, and there the fit takes the other one if it must.
- **A late frame is answered once.** From what each part gains the fit reckons the first level that would hold, and goes there at a stroke, about four seconds after the frames grew late (some ten where they are only just late), but never past Medium in one go. Where the reckoning was wrong it goes on to Medium itself about two seconds later, and from there to Low. A part with nothing to give up where the visitor stands counts nothing (`idle`): reflections on a dry street, people where nobody walks, shadows without a sun. A world of the engine knows it by itself; a part of your own says so by `world.followLevel`.
- **Nobody sees it.** More is drawn only while the lens turns or the view is cut (`createUnseenMoment`, `rendering/picture/unseen-moment.js`); less waits a second for such a moment. What has not been drawn on this page yet comes one level at a time, and only where the next is reckoned to hold.
- **What a load took away comes back in strides.** With the load gone the picture goes up at once as far as it is reckoned to hold, and never past what has held on this page. A card with little to do lowers its clock and shows no room; there it goes up by one level, then three, then nine. After one load it does so within six seconds though nobody turns.
- **A level that does not hold is left alone** (`createQualityPatience`, `runtime/device/quality-patience.js`). It is tried again five to fifteen seconds after a first miss, half a minute after several, and then every three minutes, or ten if it never held on this page; sooner where the frames show that the load has gone. A try that fails is taken back within three or four seconds. The steps down that one load makes count as one miss, and a minute in which the level holds forgets them all.
- **Light waits for the next page.** A part marked `shades` builds other shaders, which would hold the picture for seconds. It belongs to the level above it, and is drawn by a page that opens there.
- **The next visit starts where this one held** for a minute, and a phone's page within 60 MB over Medium (`opensWithin`) and never below Medium.
- **Below Medium** a phone may have one more thing to give, the size of the world inside the picture (`runtime/frames/steady-frames.js`).

A world of the engine has all this from its first line. It gives its own parts by `ladder`:

```js
import { createWorld } from 'roamwright/rendering/world/world.js';

await createWorld({
  name: 'harbour',
  people: 0,
  quality: {
    ladder: {
      steps: [
        // a part of your own: from full to least, and what the step down gains (milliseconds, megabytes) and loses
        { name: 'boats', words: 'boats far out', settings: [{ boats: 40 }, { boats: 12 }], down: [{ card: 0.2, script: 0.3, loss: 1.1 }] },
      ],
      order: ['boats'], // given back before all others
      pin: { shadow: 1 }, // and the shadows never at their least
    },
  },
});
// world.quality.getLevel().boats is 12 at Medium and 40 from the next level on, on a phone and on a desk
```

Its figures come with the level, to whoever follows it:

```js
import { createWorld } from 'roamwright/rendering/world/world.js';

await createWorld({
  name: 'harbour',
  people: 0,
  quality: { ladder: { steps: [{ name: 'boats', settings: [{ boats: 40 }, { boats: 12 }], down: [{ card: 0.2, script: 0.3, loss: 1.1 }] }] } },
  build(world) {
    const fleet = { shown: 0, isNear: () => world.camera.position.y < 80 };
    // the steps it has something to give up for, now or always; and each level's figures, at once and at each change
    world.followLevel({ boats: () => fleet.isNear() }, ({ boats }) => (fleet.shown = boats));
  },
});
```

What the engine raises follows by itself: people and grass, a town's houses, its traffic, its walkers and its wet streets (`standCityQuarter`, `fillCityStreets`). The settings say in one line what is reduced now, by the parts' `words`.

To measure an example world: `node scripts/world-table.mjs times-square --phone`, then `node tools/quality-table.cjs table`.

With a loop and presets of your own, the ladder goes to the store and to the fit, and `applyQuality` is given its levels:

```js
import { createQualityLadder } from 'roamwright/runtime/device/quality-ladder.js';

const ladder = createQualityLadder({
  steps: [
    { name: 'mirror', settings: [{ mirror: true }, { mirror: false }], down: [{ card: 0.51, script: 0.41, loss: 0.84 }] },
    { name: 'grass', settings: [{ grass: 42 }, { grass: 14 }], down: [{ card: 0.29, script: 0.28, loss: 3.29 }] },
  ],
  frame: { card: 1.66, script: 2.42 }, // what a frame cost at Medium where that was measured
});
ladder.orders.card; // ['low', 'medium', 'medium+card1', 'high']: the grass comes back first, the reflections last
ladder.figuresOf('medium+card1'); // { mirror: false, grass: 42 }
// createQualityStore('harbour', { device, levels: ladder.names });
// createQualityFit({ ladder, applyQuality: level => drawWith(presetOf(level), ladder.figuresOf(level)), … });
```

## What each part gains, and what the eye loses

Each row is one step down, the best bargain first: 0 is the fullest setting, the last one where a phone starts today. The figures are those of a large world with cities, forests and films of crowds. A gain is told as milliseconds of the card and as a share of its whole frame.

| Step down      | To                                                                                                                              | Card, ms (share of a frame) | Most, where                      | By pixel / by shape, ms | Script, ms | Memory, MB | Lost by the step (from full) | Most lost, where                   | Gain over loss |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | -------------------------------- | ----------------------- | ---------- | ---------- | ---------------------------- | ---------------------------------- | -------------- |
| mirror 0 to 1  | mirror false                                                                                                                    | 0.51 (31 %)                 | 1.25, great city from its fields | 0.02 / 0.36             | 0.41       | 0.7        | 0.84 (0.84)                  | 4.37, harbour market by day        | 1.09           |
| near 1 to 2    | sceneBodyRange 6.5, nearMost 2                                                                                                  | 0.00 (0 %)                  | 0.02, forest                     | 0.05 / -0.04            | 0.18       | 0.0        | 0.03 (0.10)                  | 0.17, film of one by a wall by day | 0.76           |
| air 0 to 1     | bloomEvery 4, eyeEvery 4, fx 0.45, clouds 3                                                                                     | 0.47 (27 %)                 | 0.79, film of a battle           | 0.24 / 0.23             | -0.10      | 24.9       | 0.96 (0.96)                  | 2.61, city at night                | 0.49           |
| size 1 to 2    | drawScale 0.75, worldScale 1                                                                                                    | 0.15 (9 %)                  | 0.23, forest                     | 0.08 / 0.03             | 0.08       | 4.0        | 0.67 (5.84)                  | 1.29, forest                       | 0.34           |
| houses 1 to 2  | houses 24                                                                                                                       | 0.10 (6 %)                  | 0.33, film of a battle           | 0.19 / -0.17            | 0.11       | 0.0        | 0.65 (0.81)                  | 7.74, harbour market by day        | 0.32           |
| crowd 0 to 1   | crowdDetail 0.34, crowdMaxLod 1, crowdMaxRigged 36, crowdRemoteScale 0.2, crowdPressFrom 20, crowdMassFrom 36, crowdMassEvery 4 | 0.17 (9 %)                  | 0.72, film of a battle           | -0.04 / 0.08            | 0.20       | 0.0        | 1.34 (1.34)                  | 9.34, film of a battle             | 0.28           |
| shadow 0 to 1  | shadow 1024, range 40, shadowEvery 2, shadowNightEvery 6                                                                        | 0.13 (8 %)                  | 0.27, forest                     | 0.01 / 0.10             | 0.28       | 24.0       | 1.46 (1.46)                  | 9.28, forest                       | 0.28           |
| grass 0 to 1   | grass 14                                                                                                                        | 0.29 (16 %)                 | 0.87, film of a battle           | -0.06 / 0.31            | 0.28       | 0.5        | 3.29 (3.29)                  | 15.16, film of a battle            | 0.17           |
| size 3 to 4    | worldScale 0.65                                                                                                                 | 0.18 (11 %)                 | 0.31, forest                     | 0.22 / -0.01            | 0.06       | 6.3        | 1.90 (10.02)                 | 3.23, forest                       | 0.13           |
| shapes 0 to 1  | lodScale 0.52, fogFar extinction 2.5,min 1800,groundMin 1100,nightMax 450,max 5000                                              | 0.34 (20 %)                 | 0.76, film of a battle           | 0.10 / 0.06             | 0.16       | 0.0        | 4.05 (4.05)                  | 18.60, forest                      | 0.12           |
| corners 0 to 1 | aoEnabled false                                                                                                                 | 0.01 (1 %)                  | 0.04, forest                     | 0.01 / 0.00             | 0.16       | 0.0        | 1.32 (1.32)                  | 3.50, forest                       | 0.12           |
| size 0 to 1    | worldScale 0.8                                                                                                                  | 0.48 (30 %)                 | 0.75, forest                     | 0.48 / -0.02            | 0.09       | 18.7       | 5.16 (5.16)                  | 9.95, harbour market by day        | 0.11           |
| trees 0 to 1   | treeHi 10, treeDist 260, treeDensity 0.8                                                                                        | 0.30 (18 %)                 | 0.63, forest                     | -0.42 / 0.88            | 0.09       | 0.5        | 4.60 (4.60)                  | 38.85, forest                      | 0.08           |
| size 2 to 3    | worldScale 0.8                                                                                                                  | 0.17 (10 %)                 | 0.24, film of a battle           | 0.16 / 0.01             | -0.13      | 10.5       | 2.28 (8.11)                  | 4.26, forest                       | 0.08           |
| light 0 to 1   | leanLit own [figure,cloth], fireShadow 0                                                                                        | 0.04 (3 %)                  | 0.14, forest                     | 0.03 / -0.02            | 0.06       | 0.0        | 2.50 (2.50)                  | 7.24, harbour market by day        | 0.04           |
| light 1 to 2   | leanLit relief true                                                                                                             | 0.02 (1 %)                  | 0.14, film of a battle           | -0.08 / 0.03            | 0.03       | 0.0        | 0.48 (2.52)                  | 3.12, room by lamplight            | no gain told   |
| light 2 to 3   | leanLit true                                                                                                                    | -0.03 (-2 %)                | 0.03, harbour market by day      | 0.02 / -0.01            | -0.07      | 0.0        | 0.98 (3.45)                  | 4.59, film of one by a wall by day | no gain told   |
| shadow 1 to 2  | shadow 768, range 28, shadowEvery 4, shadowNightEvery 12                                                                        | 0.00 (0 %)                  | 0.02, harbour market by day      | 0.02 / -0.01            | -0.18      | 3.5        | 0.23 (1.65)                  | 0.73, harbour market by day        | no gain told   |
| casting 0 to 1 | crowdCastWithin 14, castWithin 7.5                                                                                              | -0.01 (0 %)                 | 0.03, harbour market by day      | 0.02 / -0.03            | -0.04      | 0.0        | 0.24 (0.24)                  | 2.37, harbour market by day        | no gain told   |
| near 0 to 1    | sceneBodyRange 12, nearMost 4                                                                                                   | -0.06 (-4 %)                | 0.02, great city from its fields | -0.19 / 0.12            | -0.01      | 0.0        | 0.07 (0.07)                  | 0.39, harbour market by day        | no gain told   |
| houses 0 to 1  | houses 60                                                                                                                       | -0.03 (-1 %)                | 0.11, harbour market by day      | -0.18 / 0.11            | 0.01       | 0.0        | 0.16 (0.16)                  | 1.24, harbour market by day        | no gain told   |

Losses from 12 views: bay before a city, city at night, film of a battle, film of a siege, film of faces at night, film of one by a wall by day, forest, great city from its fields, harbour market by day, open grassland, room by lamplight, timber town on a cold coast. Gains from 4 of them: film of a battle, forest, great city from its fields, harbour market by day.
At the start a frame takes the card, at its full clock, 1.66 ms and the script 2.42 ms, and holds 148 MB.
Noise in one view: 0.054 ms of the card, 0.11 ms of the script, 0.82 of loss. Over the views a gain is told from nothing above 0.03 ms of the card and 0.05 ms of the script, a loss above 0.24.

## What the table says

- **Reflections go first.** They take more than half of a frame in the two cities, nothing in the battle, and are missed only where water fills the picture. In a city seen from its fields they cost most and are seen least: drawing them only where water is near and large would be better than any switch.
- **Then what nobody misses:** the last step of people near, and the glow, smoke and clouds, which also hold 25 MB. In a crowd the far ranks, and far shadows wherever memory is short (24 MB).
- **Full light is nearly free, and the eye misses it most of all that is.** All three steps of it together gain 0.06 to 0.15 ms of the card in the three quiet views, 3 to 10 % of a frame, and in the forest nothing that could be told; they lose 3.5, and 8 where faces are near. A phone that has any room should have it back first. It builds other shaders, though, so it is chosen as a page opens and never in the middle of a visit: a phone that held more than Medium has it from its next visit on.
- **Grass, trees and far shapes are dear on both sides:** 16 to 20 % of a frame each, and the largest losses of all where they fill the picture (39 for the trees in a forest, 19 for far shapes there, 15 for the grass of a meadow). They go late, and in a city before in open country.
- **The size of the picture** is the surest gain, by the pixel alone, and is seen everywhere. The first step, to 0.8 of each side, loses more than the next two together.
- **Some steps are not worth having:** whose shadow falls, the first step of people near and of houses, and the last of the shadows gain nothing that can be told.
- **A step's settings need not lose more and more.** Light at its second setting loses no more than at its first; a ladder asks the table and not the number.

## The same on a desk

From High down, at 3840 x 2160. `size` was measured only to say what it costs: a desk never draws its world smaller. The gains of `flames`, `near`, `shapes`, `trees` and `grass` come from the two cities alone; the other gains from all four views.

| Step down      | To                                        | Card, ms (share of a frame) | Most, where                      | By pixel / by shape, ms | Script, ms | Memory, MB | Lost by the step (from full) | Most lost, where                  | Gain over loss |
| -------------- | ----------------------------------------- | --------------------------- | -------------------------------- | ----------------------- | ---------- | ---------- | ---------------------------- | --------------------------------- | -------------- |
| glow 0 to 1    | bloomEvery 2, eyeEvery 4, fx 0.75         | 3.46 (17 %)                 | 4.66, forest                     | 3.30 / -0.05            | 0.67       | 0.0        | 0.46 (0.46)                  | 2.22, forest                      | 8.97           |
| mirror 0 to 1  | mirror false                              | 1.69 (9 %)                  | 3.40, great city from its fields | -0.23 / 0.89            | 2.01       | 5.9        | 0.74 (0.74)                  | 5.69, harbour market by day       | 5.02           |
| shadow 0 to 1  | shadowEvery 2, shadowNightEvery 4         | 1.03 (5 %)                  | 2.98, forest                     | 0.80 / 0.59             | -0.17      | 0.0        | 0.12 (0.12)                  | 0.47, forest                      | 4.02           |
| corners 0 to 1 | contact 0                                 | 0.82 (3 %)                  | 2.28, great city from its fields | -0.21 / 0.88            | -0.25      | 0.0        | 0.23 (0.23)                  | 0.85, forest                      | 3.18           |
| flames 0 to 1  | fireShadow 256                            | 0.35 (2 %)                  | 0.54, harbour market by day      | 0.55 / -0.20            | 0.86       | 0.0        | 0.45 (0.45)                  | 2.15, forest                      | 1.91           |
| size 0 to 1    | worldScale 0.85                           | 3.12 (15 %)                 | 4.13, forest                     | 2.24 / 0.40             | 0.09       | 70.0       | 4.51 (4.51)                  | 8.17, harbour market by day       | 0.69           |
| corners 1 to 2 | aoEnabled false                           | 0.70 (4 %)                  | 2.02, forest                     | 1.30 / -0.22            | 0.65       | 0.0        | 2.36 (2.59)                  | 5.13, forest                      | 0.57           |
| shapes 1 to 2  | lodScale 0.72                             | 0.25 (2 %)                  | 0.25, harbour market by day      | -0.53 / 0.77            | 0.73       | 0.0        | 1.57 (2.88)                  | 7.16, forest                      | 0.46           |
| shadow 1 to 2  | shadow 1024, range 68, broadCasts false   | 0.42 (2 %)                  | 1.19, film of a battle           | 0.16 / 0.07             | 0.52       | 24.0       | 1.30 (1.42)                  | 4.27, forest                      | 0.40           |
| houses 0 to 1  | housesFar none, townRise 0                | 0.68 (3 %)                  | 1.58, forest                     | 1.32 / 0.17             | -0.65      | 0.0        | 2.62 (2.62)                  | 12.02, great city from its fields | 0.26           |
| trees 0 to 1   | treeHi 40, treeDist 1000, treeDensity 0.8 | 0.56 (2 %)                  | 1.42, great city from its fields | 0.45 / 0.11             | 0.18       | 0.0        | 2.74 (2.74)                  | 18.49, forest                     | 0.20           |
| clouds 0 to 1  | clouds 4                                  | -0.41 (-2 %)                | 0.49, forest                     | -0.73 / 0.09            | -0.29      | 14.0       | 0.42 (0.42)                  | 2.27, forest                      | no gain told   |
| near 0 to 1    | crowdHeads 3, nearBeasts 4                | -0.02 (0 %)                 | 0.07, harbour market by day      | -0.13 / 0.11            | -0.40      | 0.0        | 0.41 (0.41)                  | 2.52, forest                      | no gain told   |
| shapes 0 to 1  | lodScale 0.9                              | -0.05 (-2 %)                | 0.86, great city from its fields | -0.57 / 0.52            | -1.14      | 0.0        | 1.31 (1.31)                  | 5.77, forest                      | no gain told   |
| grass 0 to 1   | grass 26                                  | 0.16 (0 %)                  | 0.57, great city from its fields | 0.56 / -0.40            | -0.02      | 0.0        | 3.85 (3.85)                  | 13.99, film of a battle           | no gain told   |
| grass 1 to 2   | grass 14                                  | -0.57 (-2 %)                | 0.03, harbour market by day      | -1.88 / 1.31            | 0.24       | 0.0        | 0.29 (4.12)                  | 1.15, film of a siege             | no gain told   |

Losses from 9 views: city at night, film of a battle, film of a siege, film of faces at night, film of one by a wall by day, forest, great city from its fields, harbour market by day, room by lamplight. Gains from 4 of them: film of a battle, forest, great city from its fields, harbour market by day.
At the start a frame takes the card, at its full clock, 20.65 ms and the script 8.34 ms, and holds 464 MB.
Noise in one view: 0.936 ms of the card, 0.75 ms of the script, 0.77 of loss. Over the views a gain is told from nothing above 0.47 ms of the card and 0.38 ms of the script, a loss above 0.26.

- **Three small things and the reflections make the difference.** The sun's shadows drawn every other frame, the glow every other frame, the small shade where things touch and the reflections take 7 of the 20.7 milliseconds of a frame, and all four together lose 1.6, less than half of what grass alone loses.
- **What is easily seen is kept.** Less grass, fewer trees and coarser far shapes are among the largest losses of the table (14 for the grass before an army, 18 for trees in a forest) and gained half a millisecond or nothing in the two cities. What they would gain where they fill the picture was not timed. So no level of a desk down to Medium gives them up, though a phone's do.
- **A smaller picture is a bad bargain.** At 0.85 of each side it gains less than the glow alone and loses ten times as much.
- **Clouds, the shadow map's size and the far houses are given up for memory** first of all (14, 24 and, before a great city, 48 MB), at Medium.

### A street of shops

`istanbul-today`, down its street of cafés at 3840 x 2160 (`node scripts/world-table.mjs istanbul-today --places=street --what=cost`), one run on a laptop with other work on it: a frame took the card 24.7 ms.

| Step down                                | Card, ms (share of a frame) |
| ---------------------------------------- | --------------------------- |
| glow 0 to 1: every other frame           | 7.26 (29 %)                 |
| corners 1 to 2: no shade in corners      | 5.29 (21 %)                 |
| shadows of the sun, one step at a time   | 1.2 or nothing told         |
| clouds, reflections, people, far houses  | 1.3 or nothing told         |
| passes 0 to 1: no finishing passes, last | 15.04 (61 %)                |

- **The glow wins the most here too, and is seen the least,** so it stays the first to go, and the passes the last.
- **Passes cost more than their pixels.** The glow draws few pixels, but each pass must wait for the one before it, and on a busy card other pages' work comes in between. So its small levels are blurred both ways in one pass each: 7 passes where there were 11.
- **A window's shader is as dear as the dearest room it knows.** Shop windows, with their shelves, are drawn apart from all other panes (`rooms` of `createCityGlass`, `facesApart`): the same picture for 2 to 3 ms less in a street of shops.

### What the small worlds lose

The steps below Medium were measured in two example worlds, each from one view: the quay of `modern-town` before evening and the steps of `times-square`. Only what the eye loses was measured there; the milliseconds of these steps are estimates. A dash: not measured.

| Step down, at Low or on the way to it | Desk: the quay | Desk: the square | Phone: the quay |
| ------------------------------------- | -------------- | ---------------- | --------------- |
| the passes over the picture           | 18.73          | 21.59            | 18.44           |
| half of the people about              | 1.79           | 8.11             | 1.58            |
| houses far off, all steps             | 4.64           | 3.04             | 1.22            |
| people far off                        | 1.10           | 3.91             | 0.75            |
| no shadows of the sun, all steps      | 3.64           | 2.65             | 3.43            |
| clouds and rain, all steps            | 0.85           | 0.00             | 0.80            |
| the smallest world inside the picture | -              | -                | 1.20            |

The same picture taken twice differs by 1.57 at the quay and by 5.91 on the square, where people and screens never stand still: on the square only the passes and the people about are told from that noise, and at the quay only the passes, the houses, the shadows and, just, the people about.

- **The passes are worth more than all the rest together.** Without them the low sun loses its glow and the picture its depth, and edges are hard. They go at Low alone, with the last step.
- **How much a crowd is missed is the place's own affair:** at a glance on a full square, hardly on a quay.

## Ultra: the level that holds nothing back

Low, Medium and High weigh the picture against the frame. Ultra does not: whatever the eye could still tell stands, whatever a frame then costs. Houses and cars stand in full however far they are, trees to where a leaf is under a pixel, everybody near by has a head and hands of their own, however many they are, shadows are sharp and wide, every pass works at the picture's own size, all that moves is posed in every frame, and the picture is never drawn smaller. What nobody can see is still left out on every level: what lies behind the eye, or is smaller than a pixel.

**Only the visitor's hand takes it.** `BY_HAND` of `quality-store.js` lists such levels, `LEVELS` those that a page may take by itself, and `CHOICES` both.

| Who could choose a level                                 | What happens with Ultra                                                                              |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| the visitor, in Settings                                 | it is kept with no end date, like every choice                                                       |
| Automatic, and the ladder from Low to High               | their highest is High                                                                                |
| the guess for a device, a fit kept from an earlier visit | `createQualityStore` gives no such level back, whatever was stored                                   |
| `?quality=ultra` in an address                           | taken, before everything else, and not kept                                                          |
| the page, while Ultra is on                              | it lowers nothing: no step down, no smaller picture                                                  |
| a page whose card or memory was lost on Ultra            | it opens on High that once, or it would be lost again; the choice stays, and the next visit is Ultra |

**A desktop may suggest it.** `offers` of `createQualityFit` names a level that the page may suggest and never takes, and `offerFor(device)` gives it for a desktop only: a phone or a tablet gets none. The figures that decide are those the fit has already: at High, with the picture whole, forty frames are timed in seconds that hold the target rate, some twenty seconds in all, and the quickest tenth of them cost less than `share` of a frame by both the card and the script (0.6, so under 10 ms of 16.7). The middle one says nothing here: a strong card lowers its clock until High fills the frame (an Apple M5 with nothing else to do reads 16 ms for most frames and 8 to 9 for some), but none draws faster than it can. A verdict of late frames takes the word back, and so does a card lost on Ultra, for a week. `recommendedQuality()` is that word, for "Suggested: ...". `suggestedQuality()` stays the level that Automatic draws with, so "Automatic (High)" never says Ultra.

**A page is built for it.** Much of a page is made once, before its first frame: how finely textures are sampled, how large a mirror or a shadow map is. So taking or leaving Ultra loads the page again behind its loading bar (`renew`), and nothing that Ultra alone needs is fetched or kept on another level. `openedByHand(id)` says, before anything is built, whether this page is such a one.

### Give your world its Ultra

A world of `createWorld` has it at once: the engine's figures are `QUALITY_LEVELS.ultra`, the passes work at full size, and Settings names it. For parts of your own:

1. Write Ultra's figures out whole. Never lay them over High's: a figure added to High later would slip in unseen.
2. Say for each figure which way shows more: `more`, `less`, `on`, `off`, `any`, or a function of two values.
3. Ask `levelFaults` in a test, with every level that a page may take by itself:

```js
import assert from 'node:assert/strict';
import { levelFaults } from 'roamwright/runtime/device/level-faults.js';

const levels = { high: { lanterns: 40, shadowEvery: 2 }, ultra: { lanterns: 200, shadowEvery: 1 } }; // the world's own, whole
assert.deepEqual(levelFaults({ levels, fuller: { lanterns: 'more', shadowEvery: 'less' }, automatic: ['low', 'medium', 'high'] }), []);
```

It has a line for each figure without a direction, without a value for Ultra or with less there than High has, and for a level taken by hand that Automatic could reach.

**When you add a saving** that the eye can see, by distance, by count, by time or by a smaller picture, make it a figure of the levels and let Ultra's value switch it off. The parts of the engine take theirs as options: `reach` of flocks and near groups, and of grass ring by ring, `farLeaves` of the leaf material, `seldom` of a troop of apes, `count`, `reach` and `shadowEvery` of the flames' lights, `passing` of street trees, `finestLimit` and `finestDistance` of herds, `getLeastRange` and `getPressed` of crowds, `wholePasses` of the picture, `finestTextures` of the renderer. A saving goes to no level that is there already unless it was asked for: a fingerprint of their figures in the tests holds that.

## How it is measured

- **Gain** is measured where the device starts, a phone at its Medium and a desk at High, for that is where a slow device looks for room. Each setting is put on by itself, by turns with the start before and after it. The card's time is taken at the full size of the picture and at half its sides: what shrinks with the picture is work by the pixel, the rest is work by the shape.
- **A card with little to do lowers its clock,** and a small picture then takes it as long as a large one. So a piece of work that is always the same is timed beside every frame, and the frame is told in that. Without it the noise was 0.8 ms in a frame of 1.2 ms, more than any step gains; with it, 0.02 to 0.03 ms on a quiet card and 0.16 ms in the forest, where other work ran beside it.
- **Loss** is measured from the full picture, everything full and one step put down, the same moment held. Tone, grain and flicker are compared in a space even to the eye (OKLab); a face counts up to thirteen times as much as the ground beside it, people near up to five times. A loss of 1 is hardly seen, one of 5 at a glance.
- **What it does not tell.** The card is a laptop's (Apple M5), the pictures a phone's (a 932 x 430 screen at 3x) and a large desk's (3840 x 2160). A desk's own card may be weaker by shapes than by pixels, and then grass and trees would gain more than they do here. The shares of a frame carry over to a phone better than the milliseconds, but a phone's own card may weigh shapes and pixels otherwise; heat and an old phone's memory are not in it. The two cities were timed in a world held still, where clouds, drawn anew by the clock, cost nothing: glow, smoke and clouds are told by the forest and the battle alone, and the battle stood still too. How a gain parts into pixels and shapes is rougher than the gain itself, for it was timed once where the whole was timed twice.

## Measure your own world

Give the page's contract the steps of your picture, each from full to least, and a way to draw with any mix of them:

```js
import { createPageContract } from 'roamwright/runtime/pages/page-contract.js';

const STEPS = [
  { name: 'size', settings: [{ drawScale: 1 }, { drawScale: 0.75 }] },
  { name: 'shadow', settings: [{ shadow: 2048, range: 85 }, { shadow: 768, range: 28 }] },
];
const drawn = {}; // what your own renderer reads

window.HARBOUR = createPageContract({
  renderer,
  camera,
  startScene: () => {},
  qualitySteps: () => ({
    steps: STEPS,
    start: { size: 1, shadow: 1 }, // where a phone opens
    full: { size: 0, shadow: 0 },
    use(place, share = 1) {
      for (const { name, settings } of STEPS) Object.assign(drawn, settings[place[name]]);
      drawn.drawScale *= share;
    },
    people: () => [{ x: 0, y: 0, z: -4, height: 1.7 }], // who is near, so that faces weigh more
  }),
});
```

`peopleNear` (`rendering/people/crowd-minding.js`) finds who is near among a world's figures and crowds. The contract also holds what every tool asks of a page: `state`, `step`, `draw` and `memory` ([the tools' page](../tools/README.md)).

Then name the views, a dozen that a visitor meets (a street, open country, water, a room, night, faces near), and let a tool of yours open them, on a driver of `createPageDriver`:

```cjs
const { runQualityTable } = require('roamwright/tools/quality-table.cjs');

await runQualityTable(driver, { views: [{ name: 'street by day', address: '#/street' }], open: async view => openPage(view), argv: process.argv.slice(2) });
```

Each view leaves its figures and stills in a folder, and `node roamwright/tools/quality-table.cjs <folder>` makes the table of all of them. Measure the costs with nothing else at work on the card, two views at a time; the losses may be taken beside other work.
