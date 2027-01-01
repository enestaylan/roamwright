---
title: Lists
---

# What a world’s data may hold

<!-- Made from the tables of the modules by scripts/world-lists.mjs (`make docs`): change it there. -->

The lists behind [Make a world](../make-a-world.md): the fields of each row, the parts and their options, and the names there are.

## Rows of data

### A road

In `roads`.

| Field           | Holds                                     | What it is                                                                                  |
| --------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| `line` (needed) | `[[x, z], ...]`, two or more              | its points in order, `[[x, z], ...]`, metres                                                |
| `name`          | words                                     | for the map and the search                                                                  |
| `width`         | number                                    | metres: 5 unless given                                                                      |
| `surface`       | `earth`, `cobbles`, `fieldstones`, `ruts` | `earth` unless given; `ruts`, earth that carts have cut up                                  |
| `riser`         | number                                    | metres: it climbs in long low steps, each about so high; as smooth as the land unless given |

### An area of the land

In `land.areas`.

| Field    | Holds           | What it is                                                                                                                   |
| -------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `name`   | words           | for whoever reads the data                                                                                                   |
| `points` | `[[x, z], ...]` | its outline, metres                                                                                                          |
| `x`      | number          | or its middle, to the east                                                                                                   |
| `z`      | number          | and to the south                                                                                                             |
| `radius` | number          | and how far it reaches from there, metres                                                                                    |
| `soft`   | number          | metres over which it passes into what lies round it: 3 unless given                                                          |
| `strays` | number          | metres its border wanders to either side in long bays, so that a line told by few points is no straight edge: 0 unless given |
| `dry`    | number          | 0 to 1: green, or cured to straw                                                                                             |
| `damp`   | number          | 0 to 1: rank and dark                                                                                                        |
| `stony`  | number          | 0 to 1: its soil is stones                                                                                                   |
| `worn`   | number          | 0 to 1: trodden until the earth lies bare                                                                                    |
| `tones`  | an object       | of its own soil, sRGB hex, over the country's: needles under pines as its `straw`, a dug plot's `earth`                      |

### A trodden way

In `land.ways`.

| Field           | Holds                        | What it is                                                             |
| --------------- | ---------------------------- | ---------------------------------------------------------------------- |
| `name`          | words                        | for whoever reads the data                                             |
| `line` (needed) | `[[x, z], ...]`, two or more | its points in order, metres                                            |
| `width`         | number                       | metres: 1.1 unless given                                               |
| `soft`          | number                       | metres over which the grass comes back beside it: 0.9 unless given     |
| `worn`          | number                       | 0 to 1: 1 unless given                                                 |
| `tones`         | an object                    | of what feet have laid bare on it, sRGB hex, as an area's: its `earth` |

### A house

In `houses`.

| Field        | Holds                                                         | What it is                                                                           |
| ------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `x` (needed) | number                                                        | where its middle stands, metres                                                      |
| `z` (needed) | number                                                        | north is -z                                                                          |
| `w`          | number                                                        | metres along the front: 9 to 12 unless given, a tower's 6.5                          |
| `d`          | number                                                        | from front to back: 8 unless given                                                   |
| `h`          | number                                                        | of the walls: by its storeys unless given                                            |
| `storeys`    | number                                                        | 2 unless given, a tower's 5                                                          |
| `rise`       | number                                                        | metres of the roof over the walls: 2.8 unless given                                  |
| `rot`        | number                                                        | about the upright, radians: 0 faces towards +z; to the nearest road unless given     |
| `wall`       | number                                                        | the walls' color, `0xrrggbb`                                                         |
| `roof`       | number                                                        | the roof's                                                                           |
| `seed`       | number                                                        | decides what the row leaves out                                                      |
| `form`       | `gable`, `hip`, `flat`, `dome`, `tower`, `round`, `courtyard` | its shape, or a kind of house of your own by its name: `gable` or `hip` unless given |
| `style`      | words                                                         | how it is built: `plaster` or `stone`, or one of the world's own `styles`            |
| `kit`        | an object                                                     | more for the house kit's own spec: `party`, `shop`, `noBal`, `extra` ...             |

### A lamp

In `lamps`, or `lamps.list`.

| Field        | Holds  | What it is                                                                                         |
| ------------ | ------ | -------------------------------------------------------------------------------------------------- |
| `x` (needed) | number | where its post stands, metres                                                                      |
| `z` (needed) | number | north is -z                                                                                        |
| `up`         | number | how high over the ground its flame is, metres; as high as the posts are unless told                |
| `yaw`        | number | for one that hangs on a wall (`planDoorLanterns`): the way that looks, radians from +z towards +x, |
| `out`        | number | and how far before it the flame is, metres                                                         |
| `reach`      | number | metres its light goes, where that is not as far as the others'                                     |

### A place

In `places`.

| Field           | Holds                                    | What it is                                                                                                             |
| --------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `name` (needed) | words                                    | on the map and in the search                                                                                           |
| `x` (needed)    | number                                   | where it is, metres                                                                                                    |
| `z` (needed)    | number                                   | north is -z                                                                                                            |
| `called`        | words                                    | what the page calls it, in its own language, where the name is in another: its address, the tab and the search have it |
| `aliases`       | texts                                    | other local and familiar names to find in search                                                                       |
| `kind`          | `city`, `landmark`, `district`, `region` | its sign on the map: `landmark` unless given; a `region` and a `district` are written across the ground                |
| `desc`          | words                                    | a line about it, on its card                                                                                           |
| `reach`         | number                                   | how far about its middle a tap or a look finds it, metres (`createWorldTells`)                                         |
| `h`             | number                                   | how high above the ground its name stands, metres: over its roof unless given (`createWorldNames`)                     |
| `sight`         | numbers                                  | a distant landmark's summit [x, y, z] in world metres. The place itself is where one looks from.                       |
| `far`           | number                                   | from how far off its name is read, metres: the taller, the farther, unless given                                       |

### A person

In `people`, or `people.list`.

| Field        | Holds                                                        | What it is                                                                                                                         |
| ------------ | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `x` (needed) | number                                                       | where they stand, metres                                                                                                           |
| `z` (needed) | number                                                       | north is -z                                                                                                                        |
| `name`       | words                                                        | what they are called: the search then finds them                                                                                   |
| `rot`        | number                                                       | the way they face, radians: 0, as they are, faces +z                                                                               |
| `does`       | `wait`, `talk`, `sell`, `buy`, `sit`, `ground`, `kneel`      | what they do where they stand: `wait` unless given; `ground` is to sit on it; or a `movement` the world has told of (`tellTrades`) |
| `walk`       | `[[x, z], ...]`                                              | the points they walk to and back from, `[[x, z], ...]`, stopping at each end                                                       |
| `round`      | boolean                                                      | they go on from the last to where they began, rather than back the same way                                                        |
| `phase`      | number                                                       | how far on they are in that when the world opens, 0 to 1: so several keep a file; by chance unless given                           |
| `kind`       | `city`, `plain`, `camp`, `guard`, `mob`, `trooper`, `raider` | what people they are of, or one of your own by its name: `city` unless given                                                       |
| `look`       | words                                                        | their clothes and cut of hair, by a name of the crowd's looks: as their people wear, else `walker`                                 |
| `skin`       | number                                                       | their skin's color, `0xrrggbb`                                                                                                     |
| `hair`       | number                                                       | their hair's, never graying: they then go without a hood or a helmet                                                               |
| `clothes`    | number                                                       | the main color of what they wear                                                                                                   |
| `build`      | number                                                       | how broad, 1 for most                                                                                                              |
| `size`       | number                                                       | how tall, 1 for most                                                                                                               |

## Names to choose from

### Kinds of places

| Kind       | Called   |
| ---------- | -------- |
| `city`     | Town     |
| `landmark` | Landmark |
| `district` | Quarter  |
| `region`   | Country  |

### Trees

In `trees.kinds`: `broadleaf`, `conifer`, `olive`, `fruitTree`, `acacia`, `thornTree`, `burntTree`, `youngPoplar`, `whitePoplar`, `creepingJuniper`, `maple`, `ash`, `blackPine`, `blueSpruce`, `oak`, `spruce`, `cedar`, `pine`, `willow`, `cypress`, `birch`, `poplar`, `silverPoplar`, `lime`, `chestnut`, `plum`, `juniper`, `plane`, `locust`, `heaven`.

### Looks of people

In `look` of a person. Of the cuts of hair one is drawn by chance; who has a `hair` color goes without the hood or the helmet.

| Look             | Who   | Wears and carries                    | On the head           |
| ---------------- | ----- | ------------------------------------ | --------------------- |
| `walker`         | man   |                                      | parted, cropped, wavy |
| `apron`          | woman | apron                                | bun, plait, hood      |
| `hood`           | man   |                                      | hood                  |
| `basket`         | woman | basket                               | plait, half tied, bun |
| `sack`           | man   | sack                                 | curly, balding        |
| `cap`            | man   | cap                                  | cropped               |
| `soldier`        | man   | sword belt                           | helmet                |
| `fur`            | man   |                                      | tail, shaggy          |
| `finery`         | woman |                                      | bob, half tied, bun   |
| `trooper`        | man   | sword belt, shortsword, round shield | helmet                |
| `raider`         | man   | tulwar, leather shield               | hood                  |
| `soldier bearer` | man   |                                      |                       |
| `raider bearer`  | man   |                                      |                       |
| `fur bearer`     | man   |                                      |                       |
| `sapper`         | man   | sword belt, satchel, firewood        | ragged, helmet        |

### Peoples

In `kind` of a person, or of `people` for all of them. One of your own (`defineKind`, [Make a new kind](../make-a-new-kind.md)) stands beside these.

| Kind      | Who they are     |
| --------- | ---------------- |
| `city`    | Townspeople      |
| `plain`   | Country people   |
| `camp`    | Soldiers in camp |
| `guard`   | Guards           |
| `mob`     | A mob            |
| `trooper` | Troopers         |
| `raider`  | Raiders          |

### Colors and letters of the page

Custom properties of a stylesheet, each with `--rw-` before it: `--rw-accent`.

| Name      | Unless given                                                                       | What it is for                         |
| --------- | ---------------------------------------------------------------------------------- | -------------------------------------- |
| `text`    | `#e9e2d0`                                                                          | names, headings and signs              |
| `soft`    | `#d6cfbd`                                                                          | long text                              |
| `dim`     | `#9fb0ab`                                                                          | what stands beside it                  |
| `accent`  | `#62e6cb`                                                                          | what can be pressed                    |
| `warm`    | `#ffb25a`                                                                          | what plays or warns                    |
| `line`    | `rgba(140, 220, 205, 0.22)`                                                        | edges                                  |
| `paper`   | `#0d181c`                                                                          | under a page, a panel or a sheet       |
| `card`    | `rgba(255, 255, 255, 0.03)`                                                        | a card or chip on it                   |
| `hover`   | `color-mix(in srgb, var(--rw-accent, #62e6cb) 8%, transparent)`                    | a card pointed at                      |
| `button`  | `color-mix(in srgb, var(--rw-accent, #62e6cb) 13%, transparent)`                   | under a button                         |
| `lit`     | `color-mix(in srgb, var(--rw-accent, #62e6cb) 28%, transparent)`                   | a button pointed at                    |
| `field`   | `#18242a`                                                                          | where one writes or chooses            |
| `ink`     | `#070d10`                                                                          | behind a picture that is not there yet |
| `font`    | `system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif`       | all other letters                      |
| `display` | `'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif` | names and headings                     |
| `size`    | `14.5px`                                                                           | of long text; the rest follows it      |
| `space`   | `10px`                                                                             | between cards                          |
| `radius`  | `12px`                                                                             | of corners                             |

## Parts of a world and their options

In `createWorld`, each by its name: `false` for none, an object of these options, or a function that makes another. Left out it is the engine’s own; houses, lamps, films and a wiki are none unless given.

### context

`createRenderContext` of `rendering/gpu/context.js`.

| Option                | What it is                                          |
| --------------------- | --------------------------------------------------- |
| `antialias`           | Hardware antialiasing on the drawing buffer.        |
| `fov`                 | Vertical field of view in degrees.                  |
| `near`                | Near clipping plane in world units.                 |
| `far`                 | Far clipping plane in world units.                  |
| `toneMapping`         | Renderer tone-mapping operator.                     |
| `toneMappingExposure` | Renderer tone-mapping exposure.                     |
| `rotationOrder`       | Camera Euler rotation order.                        |
| `enabledLayers`       | Additional camera layers enabled alongside layer 0. |

### workers

`createWorldWorkers` of `rendering/world/world-workers.js`.

| Option         | What it is                                                                                                                                                                                                |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `maxWorkers`   | As `createPool` takes it: one for every core but one unless given, and at most 8, for all of them share the page's memory.                                                                                |
| `script`       | The world's own worker in place of the engine's, with `worldJobs` and what else it has to do. Where a bundler writes the page, give `createWorker` instead, for it finds a worker only where one is made. |
| `createWorker` | Starts one.                                                                                                                                                                                               |

### land

`createWorldLand` of `rendering/world/world-land.js`.

| Option        | What it is                                                                                                              |
| ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `size`        | Side of the land in metres, round the origin.                                                                           |
| `heightAt`    | The ground's height, metres; hills round a level middle if not given.                                                   |
| `hills`       | How high those hills are, metres; 0 for a plain.                                                                        |
| `keepLevel`   | Places `[x, z]`, besides the roads, round which they leave the ground level.                                            |
| `floors`      | Level floors over the ground or the water that `groundAt` tells of: stages, decks, bridges.                             |
| `country`     | What lies there where nothing else is said: `meadow`, `steppe`, `lawn`, `heath` or `waste` (`COUNTRIES`).               |
| `areas`       | Rows of `AREA_FIELDS`: what of it is `dry`, `damp`, `stony` or `worn`.                                                  |
| `ways`        | Rows of `WAY_FIELDS`: paths that feet have trodden over it, unlike `roads`, which were laid.                            |
| `tones`       | Colours of its soil over the country's, sRGB hex: `grass`, `straw`, `earth`, `stones`, `rock`, `sand`.                  |
| `colorAt`     | Paints the ground by hand instead, point by point, and no grass grows; `up` is 1 on the level and 0 on a cliff.         |
| `shallows`    | The sea over its shallows.                                                                                              |
| `deep`        | The sea where it is deep.                                                                                               |
| `roadColours` | The colours of the roads and the grass beside them, as `createStreetSurfaces` takes them.                               |
| `sea`         | The height of a sea, metres; null for none.                                                                             |
| `bound`       | How far from the middle the visitor gets, metres; not quite to the land's edge if not given.                            |
| `rim`         | How far from the middle the haze closes over the land's end, metres; 0 where the world lays lands of its own beyond it. |
| `seed`        | Decides what is left to chance; the world's own unless given.                                                           |
| `material`    | What the ground is drawn with instead.                                                                                  |

### stuffs

`createBuildingStuffs` of `rendering/towns/building-stuffs.js`.

| Option      | What it is                                                                                                                                                                                                        |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `seed`      | Another seed, other stones in the walls.                                                                                                                                                                          |
| `age`       | 0, a town just built, to 1, one long weathered in a damp air: the moss on its stone.                                                                                                                              |
| `looks`     | Over `STUFF_LOOKS`, by the stuff's name: `{ rubble: { scale: 0.22 } }` for larger stones, `{ rubble: { tex: 'limed rubble' } }` for walls whose joints are full of pale lime (the tiles: `buildingTextureFills`). |
| `dust`      | The dust of its streets on the feet of its walls, linear, as GLSL.                                                                                                                                                |
| `lamplight` | What colours the light of all windows, sRGB hex: white leaves it, amber for a town that burns oil and tallow.                                                                                                     |
| `surface`   | More for `createSurfaceMaterialFactory`: a world's own cloud shadows, lamps ...                                                                                                                                   |

### houses

`standHomes` of `rendering/world/world-homes.js`.

| Option      | What it is                                                                             |
| ----------- | -------------------------------------------------------------------------------------- |
| `houses`    | How many along the roads, or rows of `HOME_FIELDS`.                                    |
| `styles`    | The names of the styles there are, taken in turn; those of `HOME_STYLES` if not given. |
| `walls`     | What the walls are given in turn, sRGB hex.                                            |
| `roofs`     | What the roofs are given in turn, sRGB hex.                                            |
| `seed`      | Decides what the rows leave out.                                                       |
| `lamplight` | What the windows shine with at night, sRGB hex; lamps of oil and candles unless given. |
| `materials` | Materials by the kit's kinds, over those.                                              |

### machines

`standWorldMachines` of `rendering/world/world-machines.js`.

| Option   | What it is                                                                  |
| -------- | --------------------------------------------------------------------------- |
| `list`   | Rows of `MACHINE_FIELDS` (machine-fields.js).                               |
| `meshes` | A house kit's builders and instanced meshes, for the world's own materials. |

### lamps

`standWorldLamps` of `rendering/world/world-lamps.js`.

| Option  | What it is                                                                                                         |
| ------- | ------------------------------------------------------------------------------------------------------------------ |
| `list`  | Where they stand: rows of `LAMP_FIELDS`. Along the roads unless given.                                             |
| `every` | Metres of road from one to the next, on its two sides in turn.                                                     |
| `color` | Of their light, sRGB hex.                                                                                          |
| `light` | How brightly the ground is lit under one.                                                                          |
| `reach` | Metres its light goes.                                                                                             |
| `posts` | Whether a lamp on a post stands there; else its light alone, for a lantern or a torch of its own that hangs there. |
| `halo`  | How broad the glow about such a light is, metres.                                                                  |
| `iron`  | The colors of the posts and the burners.                                                                           |

### trees

`standWorldTrees` of `rendering/world/world-trees.js`.

| Option    | What it is                                                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `size`    | Side of the land they stand on.                                                                                                              |
| `count`   | How many trees.                                                                                                                              |
| `kinds`   | Names of `WORLD_TREES`; those beside each other in the list mix most.                                                                        |
| `growth`  | Form, colours and tiers of branches by registered name, as for `growKind`.                                                                   |
| `canopy`  | Light through the leaves and the bark surface for the whole stand.                                                                           |
| `at`      | Trees that have their place, besides those: in a yard, at a well; `size` 1 unless given, `kind` one of `kinds`, left to chance unless given. |
| `clearAt` | Whether a tree may stand there.                                                                                                              |
| `seed`    | Decides what is left to chance; the world's own unless given.                                                                                |

### grass

`growGrass` of `rendering/plants/grass-about.js`.

| Option    | What it is                                                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `flowers` | What flowers where it is `damp`, `fair`, `dry` and `left` unmown, by the names of `HERBS`; null for none; what the country has unless given. |
| `reach`   | How many times as far as usual each ring of it stands, from the inmost.                                                                      |
| `clearAt` | Where grass may stand, and its leaves hang: not on a road that was laid, nor in a house.                                                     |
| `seed`    | Other grass; the world's own unless given.                                                                                                   |

### people

`standWorldPeople` of `rendering/world/world-people.js`.

| Option          | What it is                                                                                                                                                                                                                                                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `count`         | How many more, planned along the roads: 20, or none beside a list, unless given.                                                                                                                                                                                                                                             |
| `list`          | People told one by one: rows of `PERSON_FIELDS`.                                                                                                                                                                                                                                                                             |
| `clothes`       | Colours of their clothes.                                                                                                                                                                                                                                                                                                    |
| `kind`          | What people they are, where a row does not say: one of `PEOPLES`, or of the world's own.                                                                                                                                                                                                                                     |
| `clearAt`       | Whether one may stand there.                                                                                                                                                                                                                                                                                                 |
| `seed`          | Decides what is left to chance; the world's own unless given.                                                                                                                                                                                                                                                                |
| `crowds`        | More for `createCrowdSystem`: looks, skins, hair, materials ...                                                                                                                                                                                                                                                              |
| `createCrowds`  | Another maker of crowds: `dressedPeople` (dressed-people.js), for people in clothes of the world's own. It is told all that `createCrowdSystem` is, and `workers`.                                                                                                                                                           |
| `movers`        | Gives people who go by their own hours, moved by whoever made them and drawn to `seen` metres past where they are: `createPlacePeople` (motion/towns/place-people.js). The `owners` among them, by number, have each a dog on a lead, of the kind `dog` (`'dog'`). Looks named in `without` nobody among them has by chance. |
| `moversInSteps` | What `movers` gives, a step at a time, for a page that is still opening (`layWorldPeople`, which `createWorld` calls); `createPlaceLife` gives both.                                                                                                                                                                         |
| `beasts`        | Gives the cats and dogs of the place, each with places of its own (`restingBeast`, motion/herds/crowd-beasts.js): asleep on a lawn, on a wall, or going from one to the next. A worker of the world's own that does `'herd poses'` (`herdWork`, rendering/animals/animal-herd-cast.js) makes them; else the page does.       |
| `bring`         | Brings in who else is drawn with them, beasts for one (`bringHerds`), before the crowds are raised: who comes later is not drawn.                                                                                                                                                                                            |

### sky

`createWorldSky` of `rendering/world/world-sky.js`.

| Option       | What it is                                                                                                                                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hour`       | The hour it opens at, 0 to 24.                                                                                                                                                                                               |
| `dayMinutes` | How long a day of the world lasts; 0 lets the hour stand still.                                                                                                                                                              |
| `weather`    | What the space has where it says nothing itself; `false` for a sky always clear.                                                                                                                                             |
| `clouds`     | How finely the clouds are drawn; `setClouds` changes it.                                                                                                                                                                     |
| `sees`       | How far one sees by a dry day, metres: there the haze leaves a twentieth of what stands. A place that lives by its view, over water or from a height, wants several thousand.                                                |
| `fill`       | How strongly the sky and the ground light by day what the sun does not reach, times the usual: some two under a wide pale sky over open ground, where shade is soft and blue; 1 among fronts and trees that hide most of it. |
| `wind`       | As `createWind` takes it.                                                                                                                                                                                                    |
| `palette`    | Colours over `DEFAULT_SKY_PALETTE` (rendering/sky/day-cycle-defaults.js).                                                                                                                                                    |
| `day`        | More for `createDayCycle`: `orbit`, `lighting`, `shadow`, `defaultRidges` ...                                                                                                                                                |
| `seed`       | Decides what is left to chance; the world's own unless given.                                                                                                                                                                |

### picture

`createWorldPicture` of `rendering/world/world-picture.js`.

| Option  | What it is                                                                                             |
| ------- | ------------------------------------------------------------------------------------------------------ |
| `light` | Fewer and smaller passes, for a phone.                                                                 |
| `grade` | Over `WORLD_GRADE`. `open`, 1 to 2: how far the shade of a bright day is opened, as a camera opens it. |
| `bloom` | Over `WORLD_BLOOM`.                                                                                    |
| `post`  | More for `createPostProcessing`.                                                                       |

### quality

`createWorldQuality` of `rendering/world/world-quality.js`.

| Option     | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`     | Under which the visitor's choice is kept in the browser.                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `level`    | The level it holds, whatever the device, unless the page's address names one (`?quality=`); without it the level fits itself.                                                                                                                                                                                                                                                                                                                                                                                   |
| `opens`    | The level it opens on at a desk until the visitor chooses another, or Automatic; a phone opens on what suits it.                                                                                                                                                                                                                                                                                                                                                                                                |
| `levels`   | Over `QUALITY_LEVELS`, level by level.                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `phone`    | The same on a phone, over what its ladder gives (`PHONE_STEPS`).                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `ladder`   | How Automatic goes between Low and High, one part of the picture at a time. `steps`: parts of the world's own, with what each gains and loses, or others in place of those of `PHONE_STEPS` and `DESK_STEPS` by the same name; their figures come to `onLevel`. `medium`: where Medium stands on them, their last setting unless said. `order`: the parts to give back first; `pin`: the setting a part keeps; `opensWithin`: the megabytes over Medium a page may open with; false for the three levels alone. |
| `device`   | What it is shown on, as `readDevice` tells it; read from the browser unless given.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `onChange` | Told of the level drawn at and of a new suggestion.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

### visitor

`createWalkAndFly` of `motion/visitor/walk-and-fly.js`.

| Option     | What it is                                                                       |
| ---------- | -------------------------------------------------------------------------------- |
| `orbit`    | What `createOrbitCamera` gave.                                                   |
| `pace`     | Settings for `createPlayer` over `VISITOR_PACE`.                                 |
| `onChange` | Told whenever the visitor sets off, changes between flying and walking, or ends. |
| `onKey`    | The page's own keys, heard first; `true` for one it has dealt with.              |
| `root`     | Where the stick and the buttons are put; the page's body unless given.           |

### bird

`createVisitorBird` of `rendering/animals/visitor-bird.js`.

| Option     | What it is                                                                                                                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kind`     | What bird: a name of bird-breeds.js, a world's own, or a row like one. `eagle` is the golden eagle, `bonelli` Bonelli's.                                    |
| `look`     | Its own colours over its kind's.                                                                                                                            |
| `size`     | How many times as large as its kind it is made, at as many times its distance: the picture of it is the same, and small it is in no wall one stands before. |
| `material` | A material for skinned figures that reads the corners' colours; `featherMaterial` if not given.                                                             |
| `worn`     | Changes to `WORN_BIRD`: how much of it is seen.                                                                                                             |
| `onCall`   | Told when it calls, which is seldom.                                                                                                                        |

### views

`createNamedViews` of `runtime/visitor/named-views.js`.

| Option   | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `views`  | The views, rows of `VIEW_FIELDS`: the first nine have the keys 1 to 9. `level` is the height that `up` counts from, for a view in a house, whose cellar lies in a pit of the land; from the ground there if it does not say. `hour` turns the day there, `rain` (0 to 1) lets it rain at once, or keeps it dry with 0, `fov` is the camera's angle, `drift` how much of the usual it drifts (0 holds it still), `fly` whether one sets off on the wing; by the height of the eye if it does not say; and `begins` that one sets off at once, with no camera that drifts before. |
| `drift`  | Changes to `VIEW_DRIFT`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `onView` | Told of each view that is gone to.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

### tells

`createWorldTells` of `rendering/world/world-tells.js`.

| Option    | What it is                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------- |
| `whatAt`  | What else there is at a point, asked first: `{ name, sub, text, tag }` as `createInfoCard` shows it, or null. |
| `looks`   | Seconds one looks at a thing until it is told, while the visitor goes about; 0 to tell only by a tap.         |
| `seconds` | How long the card stays.                                                                                      |
| `far`     | Metres a tap reaches.                                                                                         |

### names

`createWorldNames` of `rendering/world/world-names.js`.

| Option    | What it is                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `most`    | How many are read at once.                                                                                                     |
| `font`    | As `createPlaceNames` takes it.                                                                                                |
| `streets` | Streets that are named as well, each along its line (`streetNameRows`); a place of the same name then stands on the map alone. |

### sound

`createWorldSound` of `runtime/sound/world-sound.js`.

| Option       | What it is                                                                                                                              |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `surfaceAt`  | What a foot falls on there, a name `footstep` knows; earth unless given.                                                                |
| `also`       | More of the place's own, four times a second: `low` 1 on the ground and 0 high up, `town` how near the houses are, `dry` 0 in the rain. |
| `soundscape` | More for `createSoundscape`.                                                                                                            |

### films

`createWorldFilms` of `rendering/world/world-films.js`.

| Option  | What it is                                                                                                                                                                                                                                                                                                                         |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `films` | Each its name; the place its rows are measured from, at the ground's height there; the camera's rows `[second, x, y, z, lookX, lookY, lookZ, cut?, lens?]` (`cameraKeyAt`), which a film with a `cast` can do without; its lines, from which second to which; and who acts in it, for `createFilmStage`, with all else that takes. |
| `stage` | More for that stage: `underfoot`, `performer`, `people` ...                                                                                                                                                                                                                                                                        |
| `words` | What is said round a film, in the world's language.                                                                                                                                                                                                                                                                                |
| `mount` | What the lines of a film are put into; the page's body unless given.                                                                                                                                                                                                                                                               |

### title

`createWorldTitle` of `rendering/world/world-title.js`.

| Option     | What it is                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------- |
| `name`     | The world's name.                                                                           |
| `over`     | A small line over the name.                                                                 |
| `sub`      | A line under it.                                                                            |
| `parts`    | What the world is made of (books, islands), in a numbered column.                           |
| `credits`  | A line that says what the world is after, and the rest behind a word (`titleHtml`).         |
| `hints`    | Lines of its own in place of the page's keys, `[keys, what they do]`.                       |
| `links`    | Small links under it all.                                                                   |
| `opening`  | What the bar says before the first step.                                                    |
| `light`    | Dark letters on a bright picture, or bright ones on a dark one (`TITLE_LIGHTS`).            |
| `theme`    | Its colours and letters over those of the light, by the names of `PAGE_THEME`.              |
| `look`     | Other properties of its style by their full names, as `--tt-size`.                          |
| `backdrop` | The picture behind it, for `createTitleBackdrop`: `layers`, `seed` ...; `false` for none.   |
| `picture`  | A picture of the world in the backdrop's place (`titleText`).                               |
| `waits`    | Whether the visitor presses to come in; else the title goes by itself.                      |
| `onChoose` | Called in the visitor's own click, which is when a page may begin sound or fill the screen. |
| `onFail`   | Called when the world could not be made; a text it gives is said in place of `failed`.      |
| `fadeMs`   | How long it takes to fade over the finished picture, milliseconds.                          |

### map

`createWorldMap` of `rendering/maps/world-map.js`.

| Option       | What it is                                                                                                                                                                                                                             |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `colours`    | Its colours: of its ground, water and houses, sRGB 0 to 255, over `MAP_LAND_COLOURS`, and of its rivers and ways, as CSS writes them, over `MAP_LINE_COLOURS`. On pale ground the names are dark unless `name` and `halo` say another. |
| `atlas`      | The sheet of a world of several lands (`rendering/maps/map-world-sheet.js` paints one): its size in its own units, its painting `(context, view)`, its legend's rows and a line over them, and what readies it ahead of time.          |
| `legend`     | The rows of a land's legend, `{ id, label, group, note, only }`: `only` the id of the one land that has it.                                                                                                                            |
| `legendMore` | Rows after them, with their heading; each is switched on when its land's legend is first written.                                                                                                                                      |
| `shadeOf`    | The colour of a baked land's sheet at a point of its grid: with it the legend shows swatches of the ground.                                                                                                                            |
| `groups`     | The list's groups (`rendering/maps/map-list.js`), in place of those by `group` or kind.                                                                                                                                                |
| `listWords`  | Over `PLACE_LIST_WORDS`.                                                                                                                                                                                                               |
| `words`      | What the map says, in the world's language.                                                                                                                                                                                            |
| `sheet`      | More for `paintLandSheet`: marks, figures, works, the floor one stands on.                                                                                                                                                             |
| `hooks`      | Rules of `createMapPanel` in place of the map's own (`spot`, `selectionOf`, `go`, `hereLand` ...); `goTo` and `show` likewise for a row of the list.                                                                                   |
| `drawGlyph`  | Draws a glyph by its name, for a world with some of its own.                                                                                                                                                                           |
| `font`       | The sheets' letters.                                                                                                                                                                                                                   |
| `key`        | The key that opens and shuts it, as `KeyboardEvent.code` writes it.                                                                                                                                                                    |
| `mini`       | The small map: made, not made, made in another corner or as wide as so many pixels, or the page's own canvas. The page's style may set its width (`--wm-mini`) and how far from the page's top or foot it stands (`--wm-mini-top`).    |
| `credits`    | Whose data the map is made of, told at the foot of the open map, as open data asks.                                                                                                                                                    |
| `read`       | Opens a place's article; without it there is no such button.                                                                                                                                                                           |
| `hasArticle` | Whether a place has one: all have unless told.                                                                                                                                                                                         |
| `travel`     | Takes the visitor there; the visitor's own `arrive` unless given. Without either, nothing offers a way.                                                                                                                                |

### search

`createWorldSearch` of `runtime/search/world-search-page.js`.

| Option          | What it is                                                                                                                                                                                                                                                                         |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `entries`       | What can be found: a name, what it is, and where: `x` and `z`, or `spots` for what stands in more places than one, each with the name of its place. `aliases` find it too, a higher `rank` puts it before its likes. Further fields are the world's own and come back in `travel`. |
| `travel`        | Takes the visitor there instead. The line is shown when its promise has come true; one that comes to `false` says the arrival later by `arrived` (after a page of its own was loaded, say).                                                                                        |
| `key`           | The sign that opens it, as `KeyboardEvent.key` writes it.                                                                                                                                                                                                                          |
| `anotherKey`    | The key for another place of the same name; R unless given.                                                                                                                                                                                                                        |
| `button`        | The page's own button; `true` makes one at the top left, `false` none.                                                                                                                                                                                                             |
| `bannerSeconds` | How long the line of the arrival is shown.                                                                                                                                                                                                                                         |
| `keep`          | The world's name in the tab's storage: the places seen are remembered over a new load.                                                                                                                                                                                             |
| `placeOf`       | Tells places apart: forty people of one camp are one place.                                                                                                                                                                                                                        |
| `limit`         | Names listed at once.                                                                                                                                                                                                                                                              |
| `words`         | `WORLD_SEARCH_WORDS` and the words of `createWorldSearchBox`.                                                                                                                                                                                                                      |

### wiki

`createWorldWiki` of `runtime/wiki/world-wiki.js`.

| Option     | What it is                                                                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `kinds`    | The kinds of articles there are.                                                                                                             |
| `articles` | Its articles. `place` is where one is, `{ x, z }` or the name of one of the `places`; one that is called as a place is there without a word. |
| `site`     | The world's name, over the lists.                                                                                                            |
| `key`      | The key that opens it, as `KeyboardEvent.code` writes it.                                                                                    |
| `load`     | Fetches the articles' texts, once.                                                                                                           |
| `lists`    | The lists of each kind.                                                                                                                      |
| `rows`     | What stands under an article.                                                                                                                |
| `show`     | What of an article is left out.                                                                                                              |
| `actions`  | More buttons on an article.                                                                                                                  |
| `targets`  | What else a link may lead to.                                                                                                                |
| `follow`   | Follows such a link.                                                                                                                         |
| `parts`    | Parts of its page in place of the engine's.                                                                                                  |
| `words`    | Its words.                                                                                                                                   |
| `theme`    | Its colors and letters.                                                                                                                      |
| `language` | The language's code.                                                                                                                         |
| `base`     | The site's path, for plain addresses.                                                                                                        |
| `address`  | A router of the world's own.                                                                                                                 |

### settings

`createSettings` of `runtime/pages/settings-panel.js`.

| Option     | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rows`     | The settings, in order. `name` is what the visitor reads, `note` the smaller line under it, or a function of the value that writes one. The world's value is asked for by `get` and told by `set`; a row without `get` holds its own, from `start`, and may still have a `set` to hear of it. `keep` remembers it under that name. `fixed` says that it cannot be set just now, by `true` or by the reason, which takes the note's place. A `slider` has `min`, `max` and `step`; a `choice` its `choices`, words or `{ value, name }`, or a function that gives them; a `button` its words `button` and `press`. |
| `title`    | Its heading.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `sub`      | A line under the heading.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `key`      | The key that opens and shuts it, as `KeyboardEvent.code` writes it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `onChange` | Called after the visitor set a row.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `frame`    | A panel of the page's own, in place of `createPanelFrame`'s: `{ body, isOpen, open, close, dispose }`; it calls `sync()` when it opens.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

### controls

`createControlsPanel` of `runtime/pages/key-guide.js`.

| Option     | What it is                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------------- |
| `controls` | Line by line; the keys of `createWalkAndFly`, or what a finger does on a device that has only fingers, unless given. |
| `title`    | Its heading.                                                                                                         |
| `key`      | The key that opens and shuts it, as `KeyboardEvent.code` writes it.                                                  |
| `frame`    | A panel of the page's own, in place of `createPanelFrame`'s: `{ body, isOpen, open, close, dispose }`.               |

### guide

`createKeyGuide` of `runtime/pages/key-guide.js`.

| Option   | What it is                                                  |
| -------- | ----------------------------------------------------------- |
| `keys`   | The keys and what they do, line by line.                    |
| `joined` | Whether keys of one letter share a line (`joinSingleKeys`). |
| `label`  | Its name for a screen reader.                               |

### buttons

`hudButtons` of `runtime/visitor/hud-buttons.js`.

| Option    | What it is                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------ |
| `buttons` | More, of the world's own, under the engine's: rows of `PAGE_BUTTON_FIELDS`, each with `press`, what it does. |
| `names`   | What a pointer shows of them, in place of the engine's words.                                                |
| `without` | Those of the engine's that are left out all the same.                                                        |

### warm

`createShaderWarmup` of `rendering/loading/shader-warmup.js`.

| Option           | What it is                                                 |
| ---------------- | ---------------------------------------------------------- |
| `pollIntervalMs` | Milliseconds between checks of the programs still linking. |
