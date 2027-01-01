---
title: Make a thing
---

# Make a thing

Furniture, vessels, the small things that lie on them, lamps, market stalls, tents, loose rock and dead trees are made from parts, as tools are. This page builds one by its name, changes it, sets it down in a room or out of doors, lights it, furnishes a whole room by its use, pitches a camp, lays out rock and fallen trees, and makes a kind of your own. [Make a new kind](make-a-new-kind.md) has the rules every part keeps.

## Build one by its name

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

const into = new GeometryBuilder();
buildThing(into, 'table', { wide: 2, wood: 0x3c2a1e, wear: 0.8 }); // a long, dark, worn table
buildThing(into, 'chair', { back: { filled: 'panel' }, seat: { thick: 0.05 } }); // another back, a thicker seat
buildThing(into, 'chest', { lid: { open: 1.4 }, bands: null }); // open, and with no iron on its box
const furniture = into.build();
```

A word goes to every part that takes it, unless the kind's recipe has fixed it for one (a cork is no wider for a wider jar); a part's own name with words in braces changes that part alone, and `null` leaves it out. Seats and beds take `high` as the height one sits or lies at. Things stand with their foot at the origin, y up, their front to +z. `at` stands one elsewhere, `seed` makes another of the same kind, `detail` is 0 near, 1 and 2 farther off, and `size` makes the whole larger or smaller.

| What for                                                    | Names                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| To sit and to eat                                           | `table`, `roundTable`, `trestleTable`, `desk`, `counter`, `bench`, `curvedBench`, `stoneBench`, `slattedBench` (`high` to the top of the stone feet, `board: { thick: 0.05, planks: 5 }` above them by `plankTop` with `rests: true`), `settle`, `stool`, `chair`, `elbowChair`, `armchair`, `throne`, `stoneThrone`, `foldingStool`, `foldingChair`; on steel tube `shellChair` (`frame: { stance }` on `'legs'`, a `'sled'` or a `'cantilever'`; `shell: { parted: true, of: 'wood' }` of bent plywood), `tabletChair` (with a board to write on), `swivelChair`, `highStool`, `tubeTable`, `beamSeats` (`count` in a row, `beam: { tables: [3] }` with a small table in a place)                                                                                                                                       |
| In a hall and at its door                                   | `shopSign`, `lectureRows`, `auditorium`, `openStand`, `deskRow`, `foldingSeats`, `whiteboard`, `slidingBoards`, `standingBoard`, `blackboard`, `noticeBoard`, `standingNotices`, `noticeStand`, `doorCanopy`, `foldedCanopy`, `glassCanopy`, `domeAwning`, `roundPavilion` (iron posts under a pointed cloth), `shadeSail` (taut cloth between masts, or between steel beams with `girders`)                                                                                                                                                                                                                                                                                                                                                                                                                              |
| To keep things in                                           | `shelves`, `openShelves`, `bookcase`, `cupboard`, `chestOfDrawers`, `chest`, `openChest`, `coffer`, `crate`, `pantry`, `bottleRack`, `scrollRack`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| To work at                                                  | `officeDesk`, `drawerPedestal`, `filingCabinet`, `glassCabinet`, `steelShelves`, `computerPlace` (a desk with screen, keyboard, mouse and case), `monitor` and `wallScreen` (`screen: { shows }` a `'page'`, `'code'`, a `'chart'`, a `'picture'`, or `'dark'`), `keyboard`, `mouse`, `laptop`, `computerCase`, `deskPhone` (with `wall: true` a hooded call box, back centred at the joint, `wide` across the case, `color` and `key` for case and keys, `off` hangs the receiver by the cord), `projector` (`drop` hangs it), `rollScreen`                                                                                                                                                                                                                                                                              |
| To sleep in                                                 | `bed`, `bunk`, `cot`, `bedroll`, `stretcher`, `laidStretcher` (its `body.neck` is where a `head` goes), `travois` (two poles and a load, for a beast or a man to draw)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| To eat and to pour from                                     | `jar`, `amphora`, `jug`, `bottle`, `flask`, `decanter`, `cup`, `tankard`, `goblet`, `bowl`, `dish`, `plate`, `basin`, `pan`, `cauldron`, `bucket`, `barrel`, `basket`, `brokenJar`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| To lie about                                                | `book`, `openBook`, `books`, `scroll`, `papers`, `clayTablet`, `scribers`, `inkwell`, `loaf`, `roll`, `cheese`, `fish`, `roastFowl`, `slicedMeat`, `apple`, `onion`, `fruitBowl`, `jars`, `fruitBox`, `rug`, `tableCloth`, `foldedCloth`, `droppedCloth`, `pitBoard`, `counters`, `sack`, `lyingSack`, `firewood`, `logBasket`, `fishSpine`, `satchel` (open, with room in its mouth for what sticks out), `card`, `cardSpill`, `doll`, `ragBeast`, `openSack`, `boot`, `irons` (cast off, their chain slack), `pack` (its `pouches` left, right or both), `marchingPack` (one with a bedroll on it), `torc`, `chart`, `waterskin`, `scales`, `flake`                                                                                                                                                                     |
| To carry and to hand over                                   | `heldWaterskin`, `phial`, `gourd`, `gourdLadle`, `gourdFunnel`, `eel`, `legOfMeat`, `cutOfMeat`, `clayBomb`, `breachingCharge`, `boneWhistle`, `conch`, `fanShell`, `acorn`, `coin`, `knucklebone`, `paintedCard`, `cardDeck`, `carriedChild`, `swaddledChild`, `hideBundle`, `slungPack`, `handledCrate`, `quiver`, `breastplate`, `shoulderPiece`, `spreadWings`                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| To give light                                               | `candle`, `dishCandle`, `candlestick`, `candelabra`, `oilLamp`, `lampStand`, `twinSpot`, `lantern`, `torch`, `poleTorch`, `brazier`, `tallBrazier`, `columnBrazier`, `censer`; on a wall `wallLantern`, `wallTorch`, `wallCresset`, `wallSconce`, `crystalSconce`; on a `chain` `hangingLantern`, `hangingLamp`; and by electricity `ceilingBox` (`case: { front }` `'milky'`, `'slats'` or `'tubes'`), `tubeLight`, `downlight` (`can: { out, stem, tilt }` under the ceiling, or turned at a wall), `uplight` (the same `spotCan` set `up: true` in a floor), `pathLamp` (a low post beside a way), `shadeLamp` (`shade: { shape }` a `'dome'`, `'cone'`, `'drum'` or `'bell'`), `wallGlobe`, `exitSign`, `wordSign` (`sign: { wide, ground }`, `words: { text }`): these are set down where the ceiling or the wall is |
| Doors and fronts                                            | `roomDoor`, `panelledDoor`, `glazedDoors`, `glazedEntrance`: see [Doors, glazed fronts and names](#doors-glazed-fronts-and-names)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| On a corridor's wall                                        | `radiator` (`body: { make }` a `'panel'`, `'columns'` or `'rungs'`), `hoseCabinet`, `firstAidCase`, `fuseBox` (`case: { open, pane, sunk }`), `alarmBox`, `lightSwitch`, `wallSocket` (`box: { fields }` side by side), `wallClock` (`clock: { hour, square, numbers }`), `roomSign`, `floorsSign` (`board: { title, floors: [{ name, tag, rooms }] }`, a house's directory), `wallName` (`text`, `high`, `color`), `floorName` (the same, lying on a slab or a floor)                                                                                                                                                                                                                                                                                                                                                    |
| On a large house of today, outside                          | `drainpipe` (`high`, `reach` out to the gutter, `square`, `hopper`), `roofUnit` (`fans`, `duct`), `ventHood` (`hood: false` for an open flue, `wide` over the flange, `neck` as a fraction of it, `seam` in metres between joints, at least 0.25 or 0 to omit them), `coolingBox`, `fireStair` (`floors`, `each`, `first`, `barred`), `spiralFireStair` (`wide`, `turns`) for a slot, `windowGrille` (`bulge`, `apart`), `sunPanels` (`across`, `rows`, `tilt`), `parcelLockers` (`wide`, `screen`, `roof`, `band`), `wayBoard` (`rows: ['< LIBRARY', 'SPORTS HALL >']`, on `posts` or, with 0, on a wall)                                                                                                                                                                                                                |
| Under the ceiling, in the windows, along the walls of today | `windowBlind` (`make` `'roller'`, `'slats'` or `'strips'`, `drawn` 0 to 1, `askew`, `off`), `smokeDetector`, `domeCamera` (`onWall: true` to face out, centred on its mounting), `radioPoint`, `ceilingGrille`, `ceilingTruss`, `hungProjector`, `wireDuct`, `airUnit`, `cardReader`, `wallSheet`, `wasteBin`; a house sets them by itself: `style: { dressing: 'today' }`                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Out of doors                                                | `stall`, `marketShade`, `grill`, `skewer`, `ridgeTent`, `wallTent`, `hearth`, `cookfire`, `logSeat`, `choppingBlock`, `woodpile`, `ashes`, `fallenTent`, `blanketOver` (over who sleeps or what is hidden), `tipi`, `domeTent`, `burntTent`, `yurt`, `poleTripod`, `meatTripod`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| In a farmyard                                               | `well`, `trough` (of `'stone'` or `'wood'`), `strawBale` (`round` or not), `straw` over a floor, `plough`, `punt`, a `punt` on the bank                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| In a hall and a tomb                                        | `armsRack` (`arms: { tools: [['sword'], ['daggers', 'knife']] }`, a row of names for each rail in `frame: { hung }`), `pegRail`, `shield`, `looseTool` (any `tool` by its name, lying, or it `leans`), `practicePost`, `fireplace` (`beam: 0x4a3826` for a mantel of wood), `stoneCoffin`, `boneThrone`, `doorLeaf` (whole or `split`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Rock                                                        | `boulder`, `rock`, `slab`, `standingStone`, `rubble`, `scree`, `cairn`, `stoneRing`, `crag`, `rockFace`, `ledgedStone` (cut back by the wind), `brick`, `waymark`, `waymark` (a cairn whose top stone points a way)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| What grew                                                   | `stump`, `snappedStump`, `deadTree`, `leafTree` (the trunk’s `body` sets the solid below its crown), `snag`, `fallenTree`, `driftwood`, `root`, `mushroom`, `mushrooms`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Cloth and rope                                              | `curtain`, `doorCurtain`, `tapestry`, `wallBanner`, `wallPegs`, `banner`, `standingBanner`, `standard`, `flagpole`, `clothesline`, `bunting`, `canopy`, `coveredGoods`, `bundle`, `packedBedroll`, `shroud`, `netRack`, `netHeap`, `ropeCoil`, `noose`, `tassel`, `rope`, `leatherStrap` and `bentRod` through the places you tell, `chainHeap`                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| The dead                                                    | `skull`, `beastSkull`, `bone`, `ribs`, `skeleton`, `standingSkeleton` (a great beast on two legs, put up again), `carcass`, `strewnBones`, `boneHeap`, `grave`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Ruins                                                       | `brokenWall`, `brokenCorner`, `houseShell`, `footings`, `column`, `brokenColumn`, `fallenColumn`, `holeThrough`, `burntHouse`, `burntHouse` (its charred posts still up)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Doors that stand by themselves                              | `revolvingDoor`, `wideRevolvingDoor` (three wings, a motor), `turnstile` (of bars, as high as a man), `armGate` (a case beside the way, `closed: 'arms'`, `'pane'` as a library's, or `'none'` for the last of a row; `shown`, its light); to turn, see [A door that revolves](#a-door-that-revolves)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| To serve many from                                          | `warmCounter`, `coldCounter`, `plainCounter`, `cutleryStand`, `trayPile`, `mealTray`, `usedTray`, `trayTrolley`, `juiceTap`, `teaUrn`, `standingCard` (`text`, a price), `teaGlass`, `paperCup` (`sleeve` and `lid`, each with a `color`, or null), `waterBottle`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| In a large kitchen                                          | `stove`, `busyStove`, `steelTable`, `steelSink`, `extractHood` (it hangs `under` metres up), `wireShelves`, `refrigerator`, `glassRefrigerator`, `potShelves`, `canShelves`, `drinksCabinet`, `tiltKettle`, `steamOven`, `hoodWasher`, `kitchenCounter` (cupboards under a top with a basin), `hungCupboards` (`up` a wall), `floorDrain`, `airDuct` (it hangs under the ceiling)                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| What lies about where many are cooked for                   | `ladleRail`, `panRail`, `knifeStrip`, `apronHooks` (they hang), `choppingBoard`, `platePile`, `bowlPile`, `glassRack`, `stockPot`, `breadBasket`, `tableStand` (salt, pepper, oil, napkins), `napkinBox`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| To keep a house clean                                       | `wheeledBin` (`opened`, how far its lid is thrown back; `text`), `roundBin` (with its bag), `wetFloorSign`, `mopBucket`, `barredCage` (bags of rubbish wait in it; `gate`, `ajar`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| To part a large room                                        | `lowWall` (`wide`, `high`, its `coping` and `cap`, or `coping: 0` and `ease` in metres for a bevel), `plantedWall`, `screenWall` (a pane on it)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Where guests are received and people meet                   | `meetingTable`, `paddedChair`, `paddedBench`, `receptionDesk`, `till`, and over them `hoopLamp`, `candleHoop`, `bulbString`, `bulbHoop` and `boardedCeiling` (they hang at the height they are set at)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| In a laboratory and a studio                                | `oscilloscope`, `powerSupply`, `equipmentRack`, `mixingDesk`, `microphone`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Where things are built                                      | `circuitBoard`, `tryingBoard`, `solderStation`, `smallDrawers`, `magnifierLamp`, `wheeledRobot`, `multicopter`, `turningLathe`, `uprightMill`, `postGrinder`, `instrumentCabinet` (a glass case of them)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Where people sit about and wait                             | `deckTiles`, `courtTree`, `wovenChair` (`wide` makes a bench of it, `arms: 1` a tub), `slatPanel` (strips before a wall, `metal` for painted louvres, `lying: true` for horizontal blades, `board: false` for open rails), `paddedPanel` (cloth that swallows the echo of a hall), `slatScreen` (strips one sees through), `pebbleBed` (`heap`, `kerb`, `stone`, `colors`), `drumSeat` (a round stool of stone; `waist`), `brimBasin` (still water level with its rim)                                                                                                                                                                                                                                                                                                                                                    |
| Lifts                                                       | `liftDoor` (`front: { leaves, aside, open }`), `goodsLift`, `cageLift` (its leaves a lattice)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| In a washroom                                               | `washbasins`, `washbasin`, `closet`, `squatCloset`, `cubicles` (a closet in each), `towelBox`, `soapBox`, `handDryer`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Planted before a door or on a sill                          | `planter` (a stone trough with a clipped spiral), `plantTub` (wood, a cone), `plantBowl` (stone, round), `windowBox` (it hangs); `box: { ... }` tells the trough and `plant: { shape }` what grows in it: `'ball'`, `'cone'`, `'column'`, `'box'` or `'spiral'`; a round one may swell (`belly`) and have a stripe about it (`band`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| In a laboratory                                             | `labBench`, `labIsland` (one works at both its sides), `labSink`, `fumeCupboard` (`cabinet: { open }` its pane, from 0 to 1), `opticalTable`, `opticMount` (`mount: { holds }` a `'lens'`, `'mirror'`, `'laser'` or `'stage'`), `microscope` (`eyes`, `objectives`), `tubeRack`, `conicalFlask`, `roundFlask`, `beaker`, `measuringGlass`, `reagentBottle`, `drenchShower`, `socketBench` (sockets in its apron, for a class), `gasBottle`, `wetBench`, `processTool`, `inspectionStation`                                                                                                                                                                                                                                                                                                                                |
| In a sickroom                                               | `examCouch` and `hospitalBed` (`pads: { raised }` the head), `bedCurtain` (it hangs from the ceiling; `cloth: { drawn }`), `bodyScales`, `dripStand`, `medicineCabinet`, `trolley`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| In a hall of many storeys                                   | `piercedWall`, `tallWindow`, `barrelSkylight`, `galleryEdge`, `roundStair`, `wallRelief`, and the green in it, `pottedPlant`, `hangingIvy`, `plantWall`: see [A hall of many storeys](#a-hall-of-many-storeys)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

For a moulded chair with a handhold through the back, try `buildThing(into, 'shellChair', { grip: true, shell: [0x26262a, 0xe1dfd5], seed: 9 })`. Its `shellSeat` uses the seed to choose one colour at every distance. A grip needs a one-piece back at least 20 cm high and no pad.

For a portable `wayBoard` use `{ posts: 1, deep: 0.32, wide: 0.34, high: 1.1, each: 0.36, rows: ['P'], barred: true }`. `deep` gives the steel foot its depth in metres. On a single portable post, `sleeve: [0xdd5522, 0xffffff, 0xdd5522]` adds a tapered cone striped from bottom to top. `barred` crosses out the first row inside a ring.

A builder of your own takes everything in one mesh. A table of them by stuff (`{ wood, metal, cloth, stone }`), as a room and a house kit have, takes each stuff in its own. The silver of a mirror goes to `mirror` where the table has one, for `createRoomMirror` (`rendering/materials/room-mirror.js`), which shows a blurred room in it, and else with what is polished. What glows, a lantern's panes and a fire's coals, goes to `flame` in such a table, and leaves to `leaf`; both go with the cloth where there is none.

### A planted court

`deckTiles` lays a basket weave of square tiles. Set `side` in metres, `slats` to the number on each tile and `gap` to the seam. Set `woven: false` for parallel strips. The stone `frame` runs round the outside and each opening in `open`, given as `[x, z, wide, deep]` from the centre. Leave room between the surrounds. Its `deck.top` carries the furniture and `deck.open` gives the bare places on the ground. A `courtTree` combines a tapering `bole` with forked `bough` parts. Only its trunk bars the way.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

const court = new GeometryBuilder();
const { deck } = buildThing(court, 'deckTiles', { wide: 7, deep: 5, open: [[1, 0, 1.2, 1.2]] });
buildThing(court, 'courtTree', { at: deck.open[0].at, high: 5, limbs: { forks: 4 } });
```

### A sheltered entrance

A `windLobby` stands with its back at the street door and its opening towards +z. Give the clear height as `high`, the roof thickness as `thick` and the passage width as `way`. The `vestibuleSides` part gives two walls with skirting, joints for the fixed lights and doors, and the clear `way`. Both lights and doors use `hungLeaf`. Its `body` joint turns with it. The `entranceCanopy` supplies the roof. For a flat roof its `slab` joint carries the clearance `under` in metres above the foot of the whole. A room uses that clearance for `barsBy` so a flyer can pass under the slab and land on it.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { standing } from 'roamwright/geometry/props/craft.js';

const hall = new GeometryBuilder();
buildThing(hall, 'windLobby', { wide: 4.2, deep: 3, way: 2, lamps: 2 });
buildThing(hall, 'weepingFig', { at: standing(3, 0, 1), high: 2.2, boughs: 14, pot: { color: 0xb86641 } });
```

The fig uses two `vessel` parts for its saucer and pot. A `bole` rises from the soil with a `bough` at each branch joint. Change `limbs.forks` and `leaves.long` to vary the sprays of `leafClump`. The pot and stem leave the space under the leaves free.

## Several as one

An armful, a load on a back, a laid table or a hoard is a list of rows, each a thing or a tool with its place. `buildGroup` builds them into one mesh and gives back the joints of each.

```js
import { GeometryBuilder } from 'roamwright';
import { buildGroup } from 'roamwright/geometry/props/thing-group.js';

const load = new GeometryBuilder();
buildGroup(load, [
  { thing: 'droppedCloth', wide: 0.34, high: 0.17, cloth: 0x8c2f3a },
  { thing: 'pan', at: [0, 0.12, 0.05], turn: 2.6, tip: 0.3, wide: 0.18 },
  { tool: 'axe', at: [0.2, -0.1, -0.1], towards: [0, 1, 0], roll: Math.PI / 2 }, // `towards` is the way its working end points
  { tool: 'sword', at: [-0.2, 0.4, -0.1], towards: [0.4, -1, 0], sheathed: true },
]);
```

A row's `at`, `turn`, `tip`, `roll` and `size` place it; every other word is told to the thing or the tool. Among the tools that lie about in a scene are `fiddle`, `fiddleBow`, `arrow`, `fireArrow` (tow behind its head, to be shot alight) and `quarrel` (`fletching: { of: 'bone' }` for vanes of bone).

A row may name a `house` too, a kind of house or a wall, a doorway or a roof of your own made as a kind of house: `buildGroup(load, rows, { houses: kit })` with the house kit that knows it, and the same option of `createStageProps` and `createMovingProp`. It then stands among the things as one of them, in the same mesh and material.

## Set it down in a room

`furnish` works out from a thing's shape what it does to the room: where nobody can walk, what light it keeps out, and where its tops are, for people to lay their arms on. A kind of your own has all this too, with nothing to say about it.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { furnish } from 'roamwright/geometry/rooms/furnish.js';

const room = startRoom('study', { x: 0, z: 0 });
const table = furnish(room, 'table', { x: 1, z: -0.5, yaw: Math.PI / 2 });
furnish(room, 'candlestick', { on: table.board.top, x: 0.4 }); // on its board, 0.4 m along it
furnish(room, 'chair', { x: 0.3, z: -0.5, yaw: Math.PI / 2 });
furnish(room, 'showcase', { x: 3, wide: 1.3, holds: ['globe', 'microscope', ['wonCup', { high: 0.24 }]] }); // its shelves filled with these, by chance
```

Use `fittingFloor` to reserve space for a fitting before laying out the rest of a room. It returns the four floor corners in metres. Give it the position and options you pass to `furnish` so both calls agree on which doors stand open. The last argument leaves a clear strip in front.

```js
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { fittingFloor } from 'roamwright/geometry/rooms/furnish.js';

const bank = { x: 3, z: 4, yaw: Math.PI / 2, across: 4, ajar: 0.3 };
const taken = fittingFloor(THINGS.lockers, bank, 0.6);
```

Many things are rows of data: `furnishRows(room, [{ thing: 'stool', places: [[0.2, 1.1], [1.8, 1.1, Math.PI]] }])` sets one down at each `[x, z, yaw]`, and with a room kit's `lamp` as its last argument it hangs lamps.

What it gives back are the joints of the thing's parts, and `on` takes any of them. A thing on another bars nobody, nor does what is low or narrow enough to step round; `bars` says it for one thing. What one goes into, as a row of cubicles, says in its kind which joints bar the way, and only those do: `barsBy: ['stalls.walls', 'closets.body']`, each joint with its `wide`, `deep` and `high`.

A room that is only seen from across it, or is one of hundreds, is made coarser as a whole: `startRoom('study', { x: 0, z: 0 }, { detail: 1 })`. A thing's own `detail` goes before the room's.

## Light it

A room's kit has `lamp`: it sets down what burns as `furnish` sets down any thing, draws its flame and lights the room from it. Its kind says how large the flame is and how far it shines; `lit`, `light`, `flameSize` and `tint` say it for one.

```js
import { furnish } from 'roamwright/geometry/rooms/furnish.js';
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';

const { startRoom, lamp } = createRoomKit();
const room = startRoom('cellar', { x: 0, z: 0 });
const table = furnish(room, 'table', { z: 1 });
lamp(room, 'candlestick', { on: table.board.top, x: 0.3 });
lamp(room, 'wallTorch', { x: 2, y: 1.8, z: -3 }); // its back to a wall behind it
lamp(room, 'hangingLamp', { y: 2, ceiling: 3 }); // its chain goes up to the ceiling
lamp(room, 'uplight', { x: 1.6, z: -2.7, wide: 0.14 }); // a pool of light at the foot of the wall
lamp(room, 'brazier', { x: -2, lit: false });
```

Any thing with a joint `flame` is a lamp. Out of a room, `flamesOf(joints)` (`geometry/props/craft.js`) tells where its flames are, for a flame and a light of your own.
Use `flameSize: 0` for a light behind a lens that glows by itself. It still lights the room.

## What moves by itself in a scene

A door that is slammed, pages that fly out of a book, the moon on a floor, an owl that takes a mouse: each is told as data and set by the seconds since its beginning, so it can be shown from any moment on.

| What for                                                        | Made by                                       | File                                  |
| --------------------------------------------------------------- | --------------------------------------------- | ------------------------------------- |
| A door, a lid, a drawer, a ramp that is let fall                | `createMovingProp`                            | `rendering/props/moving-prop.js`      |
| What falls, hops, leans, grows or sways as the seconds go by    | `createTimedPose`                             | `motion/machines/timed-pose.js`       |
| The heaved ridges at the edge of an ice field                   | `layPressureRidges`                           | `geometry/land/pressure-ridges.js`    |
| Far fields told as colours of the ground                        | `fieldPatchwork`                              | `geometry/land/field-patchwork.js`    |
| Deep water seen from its bed                                    | `createWaterOverhead`                         | `rendering/effects/water-overhead.js` |
| An army's camp, its lines, fires and rampart, in my own props   | `createCampLines`                             | `rendering/props/camp-lines.js`       |
| Walls in the way only while a camp or a barricade stands        | `createPassingSolids`                         | `motion/solids/passing-solids.js`     |
| Tongs, a staff or a rope between two moving things              | `layBetween`                                  | `motion/machines/held-between.js`     |
| People who talk round a fire                                    | `settleToTalk`, `talkInTurn`                  | `motion/people/fireside-talk.js`      |
| Pages, letters, cards or feathers that settle on the floor      | `createScatteredLeaves`                       | `rendering/props/scattered-leaves.js` |
| Moonlight on a floor, a glow in a window, with no lamp          | `createLightPatches`                          | `rendering/light/light-patches.js`    |
| A glow that gathers in the air and lights what is round it      | `createGlowCloud`                             | `rendering/light/glow-cloud.js`       |
| A huge moon low over the land, that comes up out of the dark    | `createHungMoon`                              | `rendering/sky/hung-moon.js`          |
| Where a fiddle, its bow and the player's two hands go           | `createFiddlePlaying`                         | `motion/people/fiddle-playing.js`     |
| Spiders' silk let down, a web over someone who lies there       | `createWebOver`                               | `rendering/props/spider-silk.js`      |
| A crowd of spiders or rats that bursts apart and is gone        | `createCrawlerScatter`                        | `rendering/animals/crawler-pack.js`   |
| A bird that stoops, strikes and climbs away with what it caught | `createHuntingBird`                           | `rendering/animals/hunting-bird.js`   |
| Threads or webs, slung and drawn taut, or adrift and cut        | `createSlungThreads`, `createDriftingThreads` | `rendering/effects/loose-threads.js`  |
| A wave of mist that curls over, a gate adrift                   | `createVeilSheets`                            | `rendering/props/veil-sheets.js`      |
| A cut-off head that still blinks                                | `createBlinkingHead`                          | `rendering/people/blinking-head.js`   |
| Fire in the hand, of wood or of all colours (`hues`)            | `createHeldFlames`                            | `rendering/effects/held-flames.js`    |

```js
import { MeshStandardMaterial } from 'three';
import { lid } from 'roamwright/geometry/props/box-parts.js';
import { createLightPatches } from 'roamwright/rendering/light/light-patches.js';
import { createMovingProp } from 'roamwright/rendering/props/moving-prop.js';

const material = new MeshStandardMaterial({ vertexColors: true });
const chest = createMovingProp(
  [
    { build: [{ thing: 'chest', lid: null }] },
    { build: into => lid(into, { wide: 0.95, deep: 0.52 }), at: [0, 0.46, -0.26], track: [[1, {}], [2.2, { tip: -1.4 }]] }, // opens from the first second on
  ],
  { material },
);
const moon = createLightPatches([{ wide: 1.7, long: 3.4, lies: true, up: 0.03 }], { light: [0.62, 0.76, 1], strength: 0.34, fades: 0.4 });
scene.add(chest.group, moon.mesh);
chest.update(1.6); // each frame, with the seconds
```

A part of `createMovingProp` may be something drawn already, a still beast or a veil, and `sways: { tip: [0.16, 2.3] }` has it swing without end round where its track puts it. In a film, `moving` and `sinceCue` of `createStageProps` (`geometry/props/stage-props.js`) give such a thing its seconds from when it is shown, and from a cue.

What is set down out of doors stands on uneven ground: `thingsOnGround(rows, { material, groundAt })` (`rendering/land/things-on-ground.js`) puts each thing at the height under it, and `laidWhereShown(group, lay, groundAt)` (`rendering/land/laid-on-ground.js`) lays a whole camp or a field of the dead anew wherever it is shown. `createFallenHerd` (`rendering/animals/fallen-herd.js`) is a herd that lies dead where it fell.

## A door that revolves

Its drum stands and its wings turn, so the two go into builders of their own. `createDoorRevolving` (`motion/rooms/door-revolving.js`) says how far the wings are round: pushed on by whoever walks in it, or `driven` by a motor while anyone is near, never into the back of anyone, and running down until both its mouths are closed again.

```js
import { Group } from 'three';
import { GeometryBuilder } from 'roamwright';
import { doorDrum, drumWalls, revolvingWings } from 'roamwright/geometry/props/revolving-parts.js';
import { createDoorRevolving } from 'roamwright/motion/rooms/door-revolving.js';

const size = { radius: 1.1, high: 2.2, wings: 4 },
  still = new GeometryBuilder(),
  turning = new GeometryBuilder(),
  wings = new Group(); // the mesh of `turning` hangs in it
doorDrum(still, size);
revolvingWings(turning, { ...size, angle: 0 }); // the door says the angle

const door = createDoorRevolving({ x: 0, z: 0, y: 0, nx: 0, nz: 1, radius: 1.1, height: 2.2, wings: 4 }),
  walls = drumWalls({ radius: 1.1 }), // `[x0, z0, x1, z1]` each: solids that stay
  walker = { x: 0.3, y: 0, z: 1.2, vx: 0, vz: -1.2, radius: 0.24 };
door.carry(walker, walker); // in the drum one goes round with it
door.step(1 / 60, [walker]);
wings.rotation.y = door.angle;
door.bars(walker.x, walker.z, walker.radius); // whether a wing is in the way there
```

`door.passage(side)` is the line people take who go through it by a route.

## Out of doors

`standOnGround` stands a thing in a house kit's builders with the shade on the ground that a room's own light would give it. `tilt` leans it to its front, radians: a sunk statue, a log that lies down a slope.

```js
import { standOnGround } from 'roamwright/geometry/props/on-ground.js';

standOnGround(kit, 'stall', { x: 4, z: 2, yaw: 0.2 });
standOnGround(kit, 'barrel', { x: 6, z: 2.4 });
standOnGround(kit, 'crate', { x: 6.8, z: 2.2, case: { shut: false }, lid: null }); // open: you see into it
```

`standThings(set, rows)` (`geometry/props/things-on-set.js`) stands many on a set from rows of data, each on the ground under it, with what stops a visitor, as `raiseHouses` does with houses. A row of either says the way its front looks as `turn`, and one with a word that is none of a row's is refused by its number, with the words there are: what the thing itself is told goes into `told`, a house's into `parts`. A row may lean its thing too: `tip` to its front and `roll` to its left, in radians, for a log down a slope or a wagon on a broken wheel. One with `lies: 4` reaches so many metres along its own x, a felled trunk or a beam, and is rolled until its far end is on the ground too. What an army or a fight leaves is laid by functions of its own: `litterBones` and `boneMound` (`geometry/props/littered-bones.js`), `layDriedBody` (`dried-body.js`), `distantFires` (`distant-fires.js`), a map weighted at its corners and the pieces on it (`map-parts.js`, `map-pawns.js`). `set.drawnBy(chance)` is the same set drawn by numbers of its own: what stands in it moves nothing that comes after.

`strewnRows` (`geometry/props/strewn-rows.js`) makes such rows out of one line of data: so many of a thing strewn round a place, in a ring or along a line, each turned and sized by its own chance. (What open country sheds by itself, boulders and scrub, is `strewThings`, further down.)

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { strewnRows } from 'roamwright/geometry/props/strewn-rows.js';
import { standThings } from 'roamwright/geometry/props/things-on-set.js';
import { createSetFrame } from 'roamwright/runtime/loading/lazy-sets.js';

const ground = (x, z) => 0.03 * x + 0.02 * z,
  houses = createHouseKit({ shapes: createUnitShapes() }),
  field = createSetFrame({ space: { ground, group: null }, origin: { x: 60, z: 0 }, createKit: houses.kitNew });
standThings(field, [
  ...strewnRows({ kind: 'beastSkull', count: 14, from: 8, to: 9, even: true, faces: 'out', seed: 3 }), // a ring that looks out
  ...strewnRows({ kind: 'grassyGrave', count: 24, from: 10, to: 30, between: { long: [1.8, 2.5] }, among: { earth: [0x7c7a4a, 0x6e7046] } }),
  ...strewnRows({ kind: 'stump', count: 9, along: [[-40, 0], [40, 6]], from: 3, to: 5, even: true }),
  { kind: 'scree', x: 12, z: -20, onGround: true, told: { wide: 14, count: 40 } }, // each stone on the slope
  { kind: 'houseShell', x: -20, z: -25, stops: true }, // its walls stop a visitor, its doorway does not
  { kind: 'jug', x: 3, level: 4.2 }, // at a height of its own
]);
```

- `between` gives each a number of its own between two, `among` one of a list. `keeps(x, z)` says where none may lie, and `clear` which ways and places are kept free: `[{ line: [[0, 0], [0, 9]], wide: 2 }]`.
- `towards` lays them thicker near the middle, `strays` is how far a look or an even step may be off.

`pitchCamp` pitches a camp: tents round a fire, their doors to it, and between them what its people have set down.

```js
import { pitchCamp } from 'roamwright/geometry/props/camp.js';

const { seats, solid, flames } = pitchCamp(kit, {
  x: 40,
  z: -12,
  tents: 5,
  groundAt: (x, z) => 0.02 * x,
  style: { ridgeTent: { long: 5 }, barrel: { wood: 0x4a3322 } },
});
```

`seats` are where people can sit and which way they look, `solid` what bars the way, `flames` where to burn its fire. `tent`, `fire`, `seat` and `goods` name other things for it.

`standInStreet` (`geometry/props/street-kinds.js`) does the same with the short list of what streets and camps have, for a module of a page's first load, and `standGrown` (`geometry/props/growth-kinds.js`) with that of what grew.

## Rock and dead wood

Loose rock and what is left of trees are things as well. Those that spread over the ground take `groundAt`, its height by place: each stone of a scree lies on it, each root creeps over it and ends in it.

```js
import { standOnGround } from 'roamwright/geometry/props/on-ground.js';

const groundAt = (x, z) => 0.04 * x;
standOnGround(kit, 'rockFace', { z: -14, wide: 18, high: 7, seed: 4, groundAt });
standOnGround(kit, 'deadTree', { x: 6, y: groundAt(6, -2), z: -2, high: 9, thick: 0.5, boughs: 9, lean: 0.2, towards: 1.2, groundAt });
standOnGround(kit, 'fallenTree', { x: -3, y: groundAt(-3, 1), z: 1, yaw: 0.6, bark: 0x6b6258 });
standOnGround(kit, 'scree', { wide: 12, deep: 6, count: 90, made: 'slab', groundAt, keeps: x => (Math.abs(x) < 1 ? 0 : 1) }); // a path through it
standOnGround(kit, 'mushrooms', { x: -2, z: 1.8, seed: 3 });
```

- `made` is how a stone came to be, which gives it its shape: `broken`, `block`, `slab`, `field`, `boulder`, `river`, `wind`. `sunk` is the share of it in the ground, `soil` how far that has browned its foot.
- `level: 0.4` cuts a stone off flat, for a seat or a table, so high a share of it; `falls` slopes that cut down to its right, from `fallsFrom` on: a sheared boulder that one can lie on.
- `stone` and `bark` are colours; the stones of a heap take a list of them.
- `boughs` and `roots` are counts, and 0 is none. `reach` is how long the boughs are, `clear` how much of the trunk is bare of them, `forks` how often each parts, and `towards` the way a trunk leans, from +z towards +x.
- A trunk's `top` is `sawn`, `snapped` or `whole`. `moss` is the colour of what has grown over its foot, and `mossy` how far up that has crept.

A cave that is gone into is `boulderCave(rock, floor, { chambers, mouth })` (`geometry/land/boulder-cave.js`): chambers of piled boulders, open into each other, with one mouth that the daylight comes in by.

All of them stand in the old quarry of the [camps example](https://enestaylan.github.io/roamwright/examples/camps-and-villages.html?view=quarry), laid out in 25 lines (`examples/camps-shelters.js`).

Open country is strewn by rows: `strewThings` puts so many of a kind over a piece of ground or along a line, few of them large, on the ground and where they may stand. On a steep bank `lies: 1` lays stones with the slope, so that none shows its underside.

```js
import { strewThings } from 'roamwright/geometry/props/strewn-things.js';

const slope = (x, z) => 0.04 * x + 0.01 * z;
strewThings(
  kit,
  [
    { kind: 'boulder', wide: 90, deep: 60, count: 30, least: 0.5, most: 5, told: { moss: 0x69704a, mossy: 0.4 }, bars: 1.5 },
    { kind: 'scrub', word: 'long', wide: 90, deep: 60, count: 60, least: 0.4, most: 0.9 },
    { kind: 'driftwood', word: 'high', line: [[-40, 32], [45, 36]], wide: 5, deep: 5, count: 9, least: 1.5, most: 5, by: { thick: 0.07 } },
  ],
  { groundAt: slope, keeps: (x, z, size) => Math.abs(z) > 2 + size / 2, block: ({ x, z, r }) => {} },
);
```

- `keeps` keeps a road, a door or a view clear; `block` is told what bars the way: whatever is larger than its row's `bars`.
- A thing whose size has another name than `wide` says so with `word`, and `by` sizes its other words by the same share.

Parts for country of its own: `furrowedTrunk` and `cutFace` (`old-trunk-parts.js`) are an old tree or a worn stone with a face in it, `grownColumn` (`crystal-parts.js`) a column of salt or ice, `fanShell` (`shell-parts.js`) a shell, `puddle` (`puddle-parts.js`) what is spilt or thawed, `coinHeap` (`coin-parts.js`) coins in a chest or on a floor (its `layCoinRows` lays them in rows round a body, `strewCoins` as they were dropped); `beakedSkull` and `fingerBones` (`beast-bones.js`) lie among the bones of `remains.js`; `shadeKnot` (`torn-shade.js`) is a ghost in a torn mantle, or a knot of them for `createGroundStream`.

Ground that has been through something has modules of its own, each a function that builds into your builder or gives back where your own things belong: `heapRocks` and `lineRocks` (`geometry/land/rock-heaps.js`) tumble rocks about a middle or stand them along a line, `trailCuttings` (`trail-cuttings.js`) finds where rock stands out over a road cut into a slope, `glassCut` (`glass-cut.js`) is a wall of black glass in a mountain, `buildRadialSplits` and `buildFlungIce` (`ice-shards.js`) are the splits and the blocks round a place where ice burst, `planShingle` (`shingle.js`) a beach of small stones and `tilledBed` (`tilled-bed.js`) a field's ridges. On it lie bones (`strewBones`, `geometry/props/bone-field.js`), coins (`strewCoins`, `coin-parts.js`), bodies tipped with their slope (`layBodies`, `rendering/props/fallen-bodies.js`) and grass over a whole land (`createOpenGrass`, `geometry/plants/open-grass.js`); farmsteads take their places from `planFarmsteads` (`geometry/towns/farmstead-plan.js`), and stones set as a ship or along a spiral from `boatLine` and `spiralPoints` (`math/plane/ways.js`).

A tree of your own is a recipe like any other.

```js
import { GROWTH } from 'roamwright/geometry/props/growth-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const { trunk, footing, limbs } = GROWTH.deadTree.recipe;
defineKind('thing', 'leaningPine', {
  title: 'Leaning pine',
  usual: { high: 11, thick: 0.6, boughs: 14, clear: 0.5, reach: 0.6, roots: 6, lean: 0.3, top: 'whole', bark: 0x5b4a3a },
  recipe: { trunk, footing, limbs: { ...limbs, forks: 1 } },
});
```

What a part's row says in a recipe stands: a word told of the whole does not change it, so that a cork is no wider for a wider jar. A word that is to differ from one of them to the next (how high, what color) belongs in `usual`, and is then changed by a row's `told`; or it is told by the part's name, `told: { trunk: { high: 9 } }`.

## Cloth, banners, ropes and nets

What hangs moves with the wind where its builder keeps how each piece is held (`clothBuilder`) and its material is told the wind; in any other builder it hangs still. Its pole, its pegs and its frame stand still in both.

```js
import { createSailclothMaterial } from 'roamwright';
import { clothBuilder } from 'roamwright/geometry/cloth/hung-cloth.js';
import { standing } from 'roamwright/geometry/props/craft.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { createWind } from 'roamwright/motion/weather/wind.js';

const wind = createWind({ speed: 2.5 }), // `wind.update(seconds, 0)` each frame, and `time.value = seconds`
  time = { value: 0 },
  cloth = clothBuilder();
buildThing(cloth, 'banner', {
  at: standing(2, 0, 0, 0.4), // x, y, z, and which way its front looks
  pole: { high: 5 },
  cloth: { wide: 1, long: 2.4, hem: 'swallow', cloth: 0x27405e, trim: 0xb99a4c, figures: [{ shape: 'star', wide: 0.5, color: 0xd9c48a }] },
});
buildThing(cloth, 'clothesline', { at: standing(-3, 0, 0) });
buildThing(cloth, 'netRack', { at: standing(-8, 0, 1) });
cloth.mesh(createSailclothMaterial({ wind: wind.uniforms, time }), scene, true);
```

- `hem` is `straight`, `swallow`, `pointed`, `scalloped`, `tongued` or `ragged`, and `cut` how deep. `worn` is how unevenly its dye has gone, `slips` how far one corner has come off its rod, `folds` and `deep` how it is gathered.
- `border`, `trim` and `bands` are woven in; `figures` are laid on: `disc`, `diamond`, `bar`, `cross`, `chevron`, `star`, `crescent`, `lune`, or an `outline` of your own in metres. Give a figure a `turn` in radians clockwise about its centre.
- A `star` has five `points` unless told. Its `first` tip points up by default (−π/2 radians clockwise from the right). The valleys reach an `inner` fraction of its radius (0.42 by default).
- A `lune` is a disc cut by a second disc to its right. The cut has `inner` times the radius (0.9 by default) and its centre lies `offset` metres to the right (one sixth of the width by default). The circles must cross. Try `figures: [{ shape: 'lune', wide: 1, inner: 0.75, offset: 0.25 }]`.
- `plait` runs like a rope, flat and of three strands, and `cloth` may name a color for each; told `through`, it lies along places instead. `wrap` winds a band or a plait round a post, with `turns`, `slips` and loose `tails`; its joints are the `ends`.
- `roundPaint` paints dabs and strokes on what is round, a trunk or a column, and `holds` the places where something is stuck in it.
- `laidCloth` lies on the ground, creased, torn at its edges as it is `worn`, staked down with `pegs`.
- `hungThing` hangs any thing by any end, `by: 'foot'`, from any joint, and the next one hangs from its `end`.
- A rope runs `from` a joint `to` another and `hangs` between them. A net's `mesh` is how wide its holes are.
- `shroud`, `bundle` and `packedBedroll` are one part, `boundCloth`; `coveredGoods` lays a `cover` over whatever stands under it.

A post hung about with what people brought, from those parts:

```js
import { bole } from 'roamwright/geometry/props/growth-parts.js';
import { hungThing } from 'roamwright/geometry/props/hung-thing.js';
import { plait, wrap } from 'roamwright/geometry/props/plait-parts.js';
import { hangingRope } from 'roamwright/geometry/props/rope-parts.js';
import { roundPaint } from 'roamwright/geometry/props/round-paint.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('thing', 'prayerPost', {
  title: 'Prayer post',
  recipe: {
    post: { part: bole, high: 2.2, thick: 0.3, narrows: 0.9, flare: 0 },
    hand: { part: roundPaint, on: 'post.foot', wide: 0.3, up: 1.1, dabs: [{ at: [0, 0], wide: 0.14 }], color: 0xb0402c },
    band: { part: wrap, on: 'post.foot', wide: 0.3, up: 1.5, turns: 3, tails: 4, tail: 0, spreads: 6.28, cloth: [0x7a2c24, 0xa8884a, 0x3a4a6a] },
    cords: { part: hangingRope, on: 'band.ends', long: 0.3, thick: 0.012 },
    gifts: { part: hungThing, on: 'cords.end', thing: [THINGS.jug, THINGS.basket, THINGS.beastSkull], by: 'foot', size: 0.5 },
    line: { part: plait, on: 'post.top', to: [5, -0.3, 0], sag: 0.6, broad: 0.07 },
  },
});
```

In a room, `furnish` hangs a curtain or a tapestry with the wall at its back: `furnish(room, 'tapestry', { y: 2.4, z: -2.8, wide: 2 })`.

## The dead, and what is left of their houses

```js
import { standOnGround } from 'roamwright/geometry/props/on-ground.js';

const { walls } = standOnGround(kit, 'houseShell', { z: -4, wide: 8, deep: 6, high: 3.4, fallen: 0.6, charred: 0.5, seed: 9 });
standOnGround(kit, 'brokenWall', { x: 9, long: 12, high: 4, course: 0.12, block: 0.3, stone: [0x8a6148, 0x93684c], openings: [[5, 6.4, 0, 2.2]] }); // brick
standOnGround(kit, 'skeleton', { x: 1, z: 2, yaw: 0.7 });
standOnGround(kit, 'carcass', { x: -4, z: 3, skull: { horns: 0.4 } }); // an ox
standOnGround(kit, 'grave', { x: -7, z: 1, marker: null }); // one that is not marked
```

- A wall is dressed stone, brick or mud by its `course`, `block` and `stone`. `fallen` is how far it has come down, from 0, whole, to 1; no block is left hanging. `openings` are `[from, to, sill, top]`, metres from its left end. `walls.solids` are the stretches that stop a walker.
- `founded` is how deep a wall or a column goes into the ground, for ground that falls away under it.
- `houseShell` takes `door` and `windows`; its `rubble` and `beams` are parts, `null` for a house swept bare.
- `column` stands whole, `brokenColumn` is `snapped` as rough as you say, and `fallenColumn` lies in its drums.
- A skeleton lies on its back, its head to +x, and its `arms` and `legs` take `bent`. `boneBetween` (`geometry/props/skeleton-parts.js`) lays a bone from a point to another, for one that stands.

All of this stands round the lost house of the [camps example](https://enestaylan.github.io/roamwright/examples/camps-and-villages.html?view=lost-house) (`examples/camps-shelters.js`).

## Ground that was dug or heaped

```js
import { spread } from 'roamwright/geometry/props/spread.js';
import { boardSteps, gangplank } from 'roamwright/geometry/props/boarding-parts.js';
import { craterRim, earthBank, holeMouth } from 'roamwright/geometry/towns/earthwork-parts.js';
import { standOnGround } from 'roamwright/geometry/props/on-ground.js';
import { stones } from 'roamwright/geometry/props/rock-parts.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('thing', 'brokenCauseway', {
  title: 'Causeway taken apart',
  recipe: {
    bank: { part: earthBank, crown: 5, high: 1.6, runs: [5, 9], gaps: [3, 6] },
    paving: { part: stones, on: 'bank.gaps', wide: 8, count: 3, least: 0.5, most: 0.9, made: 'slab' },
  },
});
defineKind('thing', 'crater', {
  title: 'Crater',
  recipe: { rim: { part: craterRim, wide: 8 }, clods: { part: stones, wide: 24, bare: 0.45, count: 30, made: 'field' } },
});
defineKind('thing', 'openPit', {
  title: 'Open pit',
  recipe: { pit: { part: holeMouth, wide: 0.9, deep: 1.7 }, thrown: { part: spread, on: 'pit.beside', things: [THINGS.bone], lay: 'strewn', count: 3 } },
});

const groundAt = (x, z) => 0.02 * x;
standOnGround(kit, 'brokenCauseway', { bank: { line: [[0, 40], [60, 52], [130, 44]] }, groundAt });
standOnGround(kit, 'crater', { x: 20, y: groundAt(20, 0), groundAt });
standOnGround(kit, 'openPit', { x: 4, y: groundAt(4, 0) });
gangplank(kit, { to: [0, 1.4, -3.3], cleats: 7 }); // from a quay up over a rail
boardSteps(kit, { high: 0.75, steps: 3 });
```

- A bank is whole, or broken into `runs` steps long with `gaps` between; its joints are its `lengths` and the `gaps`, for what was spilled there.
- A `craterRim` is `scorched` inside. `stones` told `bare` leave that share of their breadth empty in the middle, as what was thrown out does.
- `holeMouth` is a hole where the ground itself is not cut: a lip of earth and the dark in it, `beside` it the ground at its two sides.
- `grassyGrave`, `grassTufts` and `antNest` are kinds; `sward` is the part that grows on any joint.

## What the sand or the sea gives back

```js
import { planBaredTown } from 'roamwright/geometry/towns/bared-town.js';
import { wallFeet, wornPaving } from 'roamwright/geometry/props/footing-parts.js';
import { standOnGround } from 'roamwright/geometry/props/on-ground.js';
import { SHIP_BONES } from 'roamwright/geometry/towns/ship-bones.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('thing', 'wreck', { ...SHIP_BONES, usual: { long: 22 } });
defineKind('thing', 'footing', { title: 'Feet of walls', recipe: { feet: { part: wallFeet } } });
defineKind('thing', 'oldFloor', { title: 'Floor of a lost hall', recipe: { flags: { part: wornPaving, wide: 13, round: 1 } } });

const groundAt = (x, z) => 0.02 * x;
const town = planBaredTown({ from: [-80, -140], to: [80, -20], ways: [{ x: 0, wide: 10 }], keeps: (x, z) => x < 60 });
standOnGround(kit, 'wreck', { x: -12, z: 18, yaw: 1.1, groundAt, heel: -0.34, broken: 0.6, planked: 0.3 });
standOnGround(kit, 'footing', { lines: town.houses, groundAt });
standOnGround(kit, 'footing', { lines: town.banks, wide: 0.8, high: [0.35, 0.45], groundAt });
standOnGround(kit, 'oldFloor', { x: 40, z: 20, y: groundAt(40, 20), groundAt, gone: 0.2, keeps: (x, z) => Math.hypot(x, z) > 2 });
```

- `shipBones` lays a ship's keel, ribs and strakes on the lines a whole hull of that size is planked on. `heel` rolls her over, `broken` and `missing` tell of her ribs, `planked` of her strakes; `weed` and `bleached` colour one that lies where the tide comes.
- `wallFeet` follows the ground along as many `lines` as it is given, in one part: a house, or a town. `wornPaving` is a floor with flags heaved and `gone`, `round` or square, that `keeps` off what stands on it.
- `planBaredTown` gives lines and nothing else: `houses`, `great` buildings, canal `banks`, their `beds` (for a road's builder) and the stubs of `bridges`. `ways` stay open, `spares` leave a block empty, and `keeps` says where there is ground for it.
- Stones that slid down a bank's side take `over`, how high the bank is there: `strewnRows({ ..., over: (x, z) => rowsHeight(rows, x, z) ?? 0 })`, with the `rows` its earth was laid from (`bankRows`, `geometry/land/earth-forms.js`).

## A hall hewn out of the rock

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { hewnHall, rockBehind } from 'roamwright/geometry/rooms/hewn-hall.js';

const room = startRoom('deep', { x: 0, z: 0 }),
  area = { x0: -8, x1: 8, z0: -10, z1: 10 };
hewnHall(room, { area, roof: 9, openAt: (x, z) => (Math.hypot(x / 6, z / 8) < 1 ? 7 - 4 * Math.hypot(x / 6, z / 8) : 0), rock: 0x55565c });
rockBehind(room, { area, roof: 9 });
```

The rock stands in columns, broken overhead and worn level underfoot. `createRoomHewn` cuts a passage out of plain rock, and `rockCleft` (`geometry/land/rock-cleft.js`) splits a narrow way, open to the sky or roofed, shut at its `ends` if told; `hewnFace` beside it faces a wall across the way with split slabs.

## Light in crystal, and a rainbow in pieces

```js
import { Scene } from 'three';
import { createBrokenBow } from 'roamwright/rendering/sky/broken-bow.js';
import { createFacetLights } from 'roamwright/rendering/light/facet-light.js';

const scene = new Scene();
const cut = createFacetLights({ wide: 2.8, high: 5.2, round: { count: 12, out: 5.6 }, tints: [[0.55, 0.83, 0.92], [0.87, 0.49, 0.29]], parent: scene });
cut.mesh.position.set(0, 2.6, 0); // the middle of the crystal
const bow = createBrokenBow({ radius: 29, wide: 6, parent: scene });
bow.mesh.position.set(0, 0, -71); // it faces +z
function frame(seconds) {
  bow.update(seconds);
}
```

The light of each facet winds down into a dark hole; the stone itself is a `turnedMass` with as many sides. The bow is an arch of shards that part from each other as one walks by.

## Hands that open, and light out of them

```js
import { Matrix4, Scene } from 'three';
import { createOpeningHands } from 'roamwright/rendering/effects/opening-hands.js';
import { createLightShafts, shaftsAbout } from 'roamwright/rendering/light/light-shafts.js';

const scene = new Scene();
const hands = createOpeningHands({ count: 2, color: 0x7d8f86, arm: { gaunt: 0.5 }, pairs: true, veins: { color: 0xffe2a0 }, parent: scene });
const rays = createLightShafts({ shafts: shaftsAbout({ count: 7, out: 3, from: 12, long: [9, 16], wide: 2 }), count: 2, parent: scene });
const place = new Matrix4();
function frame(seconds) {
  for (let i = 0; i < 2; i++) {
    rays.set(i, place.makeTranslation(i * 40, 0, 0));
    hands.set(i, place.multiply(new Matrix4().makeScale(90, 90, 90)), 0.5 + 0.5 * Math.sin(seconds + i)); // the wrist stands at the place
  }
}
```

The hand is the one people have (`hand`, `arm`), bent on the graphics card from `closed` over `through` to `open`, each a grip that `hand` takes. `shine` changes the light of either.

## Lights that gather, a hole that cools, and surf

```js
import { Group, Scene } from 'three';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createBlownOff } from 'roamwright/rendering/effects/blown-off.js';
import { createBurntHole } from 'roamwright/rendering/effects/burnt-hole.js';
import { createDrawnLights } from 'roamwright/rendering/light/drawn-lights.js';

const scene = new Scene();
const sites = [[3, 0, 1], [-2, 1, 4], [0, 2, -3]]; // where they come from, about the place they are drawn into
const lights = createDrawnLights({ sites, pointScale: { value: 800 }, random: mulberry32(7), parent: scene });
const hole = createBurntHole({ seed: 3, parent: scene });
const hat = createBlownOff(new Group());
hat.set(true); // the wind takes it; `false` puts it back
function frame(seconds, delta) {
  lights.step(seconds);
  hole.cool(seconds); // since it was burnt
  hat.step(delta);
}
```

`surfSpray(spray, line)` (`rendering/effects/surf-spray.js`) throws the bursts of a line of breakers too far off to be water, into a fountain of drops you have. `laidCrown` (`geometry/plants/laid-crown.js`) says where the model of a standing tree goes so that it lies felled on the ground, and `keptSink` (`geometry/builder/kept-sink.js`) wraps a builder so that what is strewn leaves a way clear.

## Mist that closes in, snow on the wind

```js
import { Scene } from 'three';
import { createSpecks } from 'roamwright/rendering/effects/blown-specks.js';
import { createMistWalls } from 'roamwright/rendering/effects/mist-wall.js';

const scene = new Scene();
const rings = [{ radius: 32, opacity: 0.96 }, { radius: 15, opacity: 0.42 }]; // the nearest the thinnest
scene.add(createMistWalls({ rings, high: 18, head: 6 }));
const snow = createSpecks({ box: [20, 8, 30], count: 2400, wrap: 3 });
scene.add(snow);
function frame(seconds) {
  snow.position.x = (snow.position.x + seconds * 7) % 20;
}
```

Over water give the walls a `foot`: they come in from it and leave no hard ring. `createSpecks` with `low: 2` is the grit a river carries. What shines or glows by itself has its materials by name in `bright-materials.js`: `createShinyMaterial('struck')` for coins, `'blade'`, `'polished'`, `'wet'`, and `createUnlitMaterial()` for coals.

## A sky torn open

```js
import { Scene } from 'three';
import { createFallingStones } from 'roamwright/rendering/effects/falling-stones.js';
import { createSkyRent } from 'roamwright/rendering/sky/sky-rent.js';

const scene = new Scene();
const rent = createSkyRent({ width: 210, height: 100, edge: [0.9, 0.3, 0.12], glow: [0.35, 0.06, 0.05], ragged: 0.5, parent: scene });
rent.mesh.position.set(0, 190, -420); // it faces +z
const fall = createFallingStones({ count: 120, mouth: [130, 40], spread: [220, 110], height: 190, least: 1, most: 6, parent: scene });
fall.group.position.set(0, 0, -400); // its middle on the ground
// each frame, with the clock's seconds
rent.update(12.5, 0.8); // four fifths open
fall.update(12.5);
```

- A rent has four colors, linear RGB: its lips (`edge`), the light in the air round it (`glow`), the walls behind it (`deep`) and what lies at the end (`dark`). `glow` over a bright sky darkens it as cloud does.
- `ragged` is how far the lips are torn, `taper` draws it out from an oval to a slit, `depth` is how far back its walls stand, and `swirl` winds its light about it. `pace` slows it, or stops it.
- The same sheet two metres high is a gate that opens in a room: `createSkyRent({ width: 1.1, height: 2.3, taper: 1 })`, its `open` run from 0 to 1.
- `flames: {}` sets its lips on fire, with tongues that lick outward as far as `high`; `arms: { count: 7 }` winds arms of storm out of it, as far as its `reach`. Each takes only what differs, and a rent without them costs no more than before.
- Stones come out of the `mouth`, turn as they fall and begin again at the top. Large, slow ones look far away.
- What is drawn along a way and not dropped is `createTumblingStream` (`tumbling-stream.js`): statues, wreckage or stones that tumble `from` one point `to` another, past the watcher, for ever. With `opens: 0.3` they come out of a single point and have spread by a third of the way.
- Stone that glows from within, with lit rims, is `createLitRimStone` (`lit-rim-stone.js`): jade unless told. A clear one (`opacity: 0.4`) is the skin of a `crowdedOrb` (`crowded-orb.js`), a ball packed with figures who writhe.

## Doors, glazed fronts and names

A door is a case and its leaves, which are parts by themselves: whatever opens doors moves the leaf, and it looks as it should from both sides. A leaf's hinge is at its joint, it reaches out along +x (`hand: -1` the other way), and turning the joint about y opens it.

```js
import { GeometryBuilder } from 'roamwright';
import { glazedFront } from 'roamwright/geometry/props/glazed-front.js';
import { doorCase, hungLeaf } from 'roamwright/geometry/props/hung-doors.js';
import { letterRow } from 'roamwright/geometry/props/stroke-letters.js';

const into = new GeometryBuilder(),
  door = doorCase(into, { wide: 1, high: 2.5, deep: 0.25, light: 0.35 }); // in a wall 25 cm thick, with a light of glass over it
for (const fits of door.leaves) hungLeaf(into, { at: fits.at, fits, peep: [0.16, 0.6, 1.5], grille: 0.2, closer: true });

// a hall's front, bent to a round, a pair of doors in its middle and boards along its foot
const front = glazedFront(into, {
  wide: 9,
  high: 3.6,
  across: 10,
  up: [0.7, 1.6, 1.3],
  radius: 6,
  blind: [0],
  doors: [{ column: 4, columns: 2, high: 2.3, leaves: 2 }],
});
for (const fits of front.leaves) hungLeaf(into, { at: fits.at, fits, of: 'iron', color: 0x232528, coat: 0x375361, panes: [1, 1], stile: 0.07, kick: 0.26, handle: 'pull', open: 0.7 });
letterRow(into, { at: front.top.at, text: 'WINTER GARDEN', high: 0.35, out: 0.04, of: 'iron' });
```

- On a moving leaf, `kick: 0.26` fits steel plates up to 26 cm from the bottom on both sides. A plate taller than the bottom rail (`foot`) shows its back through the glass. Its scuffs stay on the outer face as the door swings.
- A panelled leaf takes a lattice on both faces. Try `hungLeaf(into, { panes: [1, 1], fill: 'panel', fret: { pattern: 'star', each: 0.28, broad: 0.014, wood: 0xbc8e56 }, straps: 0.8 })`. The `frettedScreen` pattern fits each panel. The two metal hinge straps reach this share of the way across the leaf.
- For a flush leaf, `peep: [0.3, 1.1, 1.4]` cuts a pane 30 cm wide and 1.1 m high, centred 1.4 m above the bottom of the leaf. Keep timber on all four sides and between the pane and any `grille`. Check against the fitted width and height from `doorCase` after allowing for the jambs, threshold and play. A pane that touches or crosses those limits raises a `RangeError`.
- A leaf is flush, with a small pane (`peep`) or slats (`grille`) in it, or framed: `panes: [2, 3]` with `fill: 'glass'` or `'panel'`. Its `handle` is a `'lever'`, a `'pull'`, a `'push'` bar or a `'knob'`, on both faces.
- `planGlazedFront` says where the panes and doors of a front are, in metres along it and up, with nothing built: for the hole in the wall, for what stops a walker, or for panes drawn in another way (`glass: null` leaves them out).
- A door of another make goes into a front with `leaves: 0`: the joint `ways` says how wide and high the way is.
- `letterRow` writes capitals, figures, accents and ® as strokes, painted or, with `out`, as solid letters; `fit` keeps a long name to its plate. Use `letterRow(into, { text: 'Studio', capitals: false })` to keep the written case. `wallPlate` (`geometry/props/wall-fittings.js`) has the joints `name` and `under` for two lines.

### A shop sign

`buildThing(into, 'shopSign', { lines: [{ text: 'OPEN' }] })` hangs a board by the middle of its lower back edge. It faces +z. The board takes `wide`, `high`, `deep`, `of`, `color`, `frame` and `frameColor`. Stack rows on the front with `lines` or on both short sides with `ends`. Set a row's `y` for a specific baseline.

```js
import { GeometryBuilder } from 'roamwright';
import { signBoard } from 'roamwright/geometry/props/sign-board-parts.js';

signBoard(new GeometryBuilder(), {
  wide: 3, high: 0.9, color: 0x201b18, lit: true,
  lines: [{ text: 'SHOW', high: 0.58, bulbs: 0.07, channel: { out: 0.02, color: 0xad783d } }],
});
```

A painted row takes the options of `letterRow`. Give it a `rim` as a share of the stroke width and a `rimColor` for edged lettering. Use `glow: true` for a luminous row. For individual bulbs give `bulbs` as their spacing in metres and an optional `channel` with the finish of the raised letters behind them. `lit` switches bulbs and lamps on together and gives the room one light. `arms` counts the lamps above the box. `armUp` and `armOut` set their reach in metres.

Use `signLamp(into, { deep: 0.3 })` above a picture or `letterBulbs(into, { text: '24' })` on a stage without a board. `layLetters('24', { high: 0.5 })` from `stroke-letters.js` gives the strokes in metres for another part to follow.

## A room by its use

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';

const room = startRoom('inn', { x: 0, z: 0 });
const { flames } = furnishRoom(room, 'tavern', {
  wide: 7,
  deep: 5.5,
  doors: [[0, 2.75]], // kept free
  style: { wood: 0x6a5236, wear: 1, chair: { back: { filled: 'panel' } } },
});
```

The uses are `study`, `bedchamber`, `diningHall`, `tavern`, `store` and `barracks`, and of today `office`, `computerRoom`, `classroom`, `deskClassroom`, `seminarRoom`, `laboratory`, `waitingRoom` and `examinationRoom` (`geometry/rooms/workplace-uses.js`), whose back wall has the board and whose front the door, and `refectory`, `servery`, `kitchen`, `scullery`, `meetingRoom`, `electronicsLab`, `machineShop` (lathes in rows, mills, drill and saw at the walls), `soundStudio` and `washroom` (`geometry/rooms/premises-uses.js`). What finds no room is left out, the least needed first. `style` is told to every thing that takes the word, and a kind's name in it changes that kind alone. `flames` are the places where candles burn, for your lamps.

For a flat floor, `classroom` has chairs with writing arms. In `deskClassroom` two people share a desk. Both face the same board and screen. A plan can use `{ name: 'east', use: 'deskClassroom', serves: 'classroom', towards: '-x' }` to keep the classroom doors and fittings and put the board on the west wall.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { furnishRoom, ROOM_USES } from 'roamwright/geometry/rooms/room-uses.js';

const size = { wide: 9, deep: 8 };
furnishRoom(startRoom('pairs', { x: 0, z: 0 }), 'deskClassroom', size);
const [desks, ...equipment] = ROOM_USES.deskClassroom;
const exam = [{ ...desks, many: 1, told: { wide: 0.8, deep: 0.6 } }, ...equipment];
furnishRoom(startRoom('exam', { x: 12, z: 0 }), exam, size);
```

## A hall whose seats rise, and its door

`tieredHall` lays a whole hall in a room: rows that climb away from a stage, their seats and desks, the boards behind whoever speaks. It is a lecture hall with nothing told, and a theatre, a cinema or a chapter house by its words.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { tieredHall } from 'roamwright/geometry/rooms/tiered-hall.js';
import { furnish } from 'roamwright/geometry/rooms/furnish.js';

const room = startRoom('hall', { x: 0, z: 0 });
const { heightAt, seats, speaker } = tieredHall(room, { wide: 12, rows: 11, rise: 0.3, boards: { across: 3 } });
const theatre = startRoom('theatre', { x: 40, z: 0 });
tieredHall(theatre, { kind: 'auditorium', wide: 14, rows: 9, radius: 14, stage: { high: 0.9, deep: 6 }, boards: null, seats: { cloth: 0x2f4a6a } });
const corridor = startRoom('corridor', { x: 0, z: 40 });
furnish(corridor, 'noticeBoard', { y: 0.95, wide: 2.4, full: 0.9 }); // hung with the wall at its back
furnish(corridor, 'freeCanopy', { z: 14, wide: 5, deep: 4, rows: 3 }); // open on every side
furnish(corridor, 'doorCanopy', { z: 6, wide: 7, deep: 3, high: 3.1, posts: 3, shape: 'folded', soffit: 'plain', panels: 6, lamps: 4 });
```

- `seats` are where people sit, with the way they look; `speaker` is where one stands before them; `heightAt(x, z)` is the floor for whoever goes up an aisle. The rows bar the way, the aisles do not.
- `radius` bends the rows round their front, 0 leaves them straight. `aisles` are `[share of half the breadth, metres broad]`: `[[-1, 2.2], [1, 2.2]]` is a way of 1.1 m up each side.
- The rows by themselves are `raisedRows`; whatever takes `wide` and `radius` stands on its joint `rows`: `tipSeats`, `rowDesk`, pews of your own. `open: true` makes them boards on frames, for a stand out of doors.
- Give a cushion a separate band of cloth with `tipSeats(into, { filled: 'padded', cloth: 0x203358, welt: 0x4e64a3 })`. Leave out `welt` for one fabric. The band uses the existing corners. For a custom piece pass a linear RGB triple as `rim` to `flatPiece`.
- A raised stage has its own rectangular floor. `tieredHall` gives its centre across the hall in `stage.x` and its front edge in `stage.z`. Use `heightAt` for the whole floor and `rowsAt` for the rows alone. Set a wider front platform against the stage with a room's `raised` area, matching the height and the edges exactly.
- A canopy is `flat`, `sloped`, `folded`, `arched` or an `awning`; `glazed` makes it of panes on ribs; `posts`, `held: 'rods'` or `'brackets'` say what carries it, and `soffit` is `plain`, of `slats` or of `coffers`. For slats set `slatPitch` in metres (default 0.12). The spacing adjusts to fit a whole number of slats. Its joint `face` is for the letters of a name.
- Use `freeCanopy` for a shelter away from a wall. It uses `entranceCanopy` with `held: 'posts'`. At least two `rows` of at least two `posts` span the roof, set back by `inset` on all four sides. Only the posts block the walk.
- What hangs on a board or a wall is a `drawnSheet`: it `shows` a `plan`, `words`, a `sketch`, `fields` of color, `land` or a `poster`, another by each seed. Its `text`, rows parted by `\n`, makes it a notice to be read; a `noticeBoard` takes a list of them as `texts`, and one that `stands` in a hall hangs full on `both` its sides.

## A library

Use `readingRoom` for a hall of screened reading tables and stacks, with journals and returns at the sides. Its seats are `shellChair`s. A room with a [stock painter](catalogue/matter.md#shelves-full-of-goods-in-a-supermarket-or-a-shop-at-sixty-frames-a-second) draws the volumes together.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';

const library = startRoom('library', { x: 0, z: 0 });
furnishRoom(library, 'readingRoom', { wide: 9, deep: 8, style: { bookStack: { text: 'A - F' } } });
```

- `bookStack` uses `displayShelves` with `capped` for equal-depth boards under a lid. Each bay has a joint per shelf per side in `boards`. Each of its two `ends` takes a `shelfEnd` in `wood` with a card for `text`. Give the frame's `wide`, `high` up to the underside of the lid, `deep` per side, `sides` (one or two), `shelves` per side and approximate bay width `bays`.
- `bookCart` puts `cartShelves` on a `tubeFrame` with castors. It has two `grips` and boards on both sides on each of its `tiers`. On cart or stack, `bookRun` fills a share (`full`, varying between bays) of its board from the left. Give it `goods`, `colors` and `run` as on `shelfGoods`, or leave out the books with `volumes: null`.
- `journalRack` sets a `journalCover` on each of a `slopingRack`'s occupied `places`. Give it the number of `rows`, width of `each` place, share `full`, paper colours as `papers` and what the cover `shows` as on a `drawnSheet`.
- `readingTable` puts a `lowWall` on a `tubeTable` as its `divider`. Set `divider: { high: 0.4 }` for more privacy or `divider: null` for a shared table. For three carrels per side use `divider: { high: 0.45, stations: 3, wing: 0.48, power: true }`. On any `lowWall`, `stations` gives that many `places` joints on each face, at least 30 cm apart. Each faces out at the top of the kick. Optional fins in the `glass` colour project `wing` metres, limited by the supporting top. Set `power` to add a socket strip at each place.

## Rooms for sport, craft, trade and prayer

Whole rooms by their use, for `furnishRoom` and a plan's `use`: `drawingStudio`, `critiqueStudio`, `modelShop`, `paintingStudio`, `sculptureStudio`, `printShop`, `textileStudio`, `pottery`, `workshop`, `photoStudio`, `darkroom` and `supplyRoom` (`geometry/rooms/atelier-uses.js`), `gallery`, `studyCorridor`, `gym`, `exerciseStudio`, `clubRoom`, `changingRoom`, `shop`, `bookshop`, `cafe` and `shoePorch` (`geometry/rooms/gathering-uses.js`); the shops of a mall are `clothesShop`, `shoeShop`, `chemistShop`, `jewelShop`, `spectacleShop`, `phoneShop`, `toyShop`, `homeShop`, `hairdresser`, `foodCounter` and `eatingPlace` (`geometry/rooms/mall-uses.js`). The larger the room, the more of each.

A `foodCounter` stands in the open front of its shop and looks out at the walk. Any row can do that: give it `against: 'front'` and `closes: true`, and leave a gap for whoever serves. With `flat` and `up` as well it hangs over the counter, as a menu does.

An `eatingPlace` is a room of even rows. For a restaurant one should know again, tell its `things` in sets (`geometry/rooms/dining-sets.js`): `barLine` is a counter with its stools and what hangs over it, `wallBench` a bench with a table before every so many metres, `tables` the ones out in the room, `lampRow` the lamps. Their places are metres from the left and metres in from the front, and `fromFront` lays them in the plan. `roundBooth`, `barRack` and `canopyKitchen` (`geometry/props/dining-kinds.js`) are things for such a room. Behind the bar hang `goodsShelves`, a wall's shelves with rows of bottles, tins or packets in your `colors`. `geometry/rooms/dining-rooms.js` has the rest of such a room: `diningRoom` lays the rows in with whoever serves, `kitchenBehind` is a kitchen seen through a hatch, `cooksWall` the short one of a food counter, `seatsRound` puts seats about a round counter, `lozenges` lets tiles into the floor, and `buttonedChair` is a chair in cloth.

```js
import { barLine, fromFront, tables } from 'roamwright/geometry/rooms/dining-sets.js';

const area = [0, 0, 12, 14];
const things = fromFront({ area, towards: '-z' }, [
  ...barLine({ at: [6, 12], long: 6, stools: { high: 0.76 }, rack: { y: 4, drop: 1.9 } }),
  { thing: 'roundBooth', cloth: 0x9a6238, places: [[2, 5, Math.PI / 2]] },
  { thing: 'footTable', wide: 1, places: [[2, 5]] },
  ...tables({ places: [[7, 4], [9.5, 6]], wide: 1.2, deep: 0.8, chair: { thing: 'paddedChair' } }),
]);
```

A shop is told the same way, with the sets of `geometry/rooms/shop-sets.js`: `wallBays` is a wall of shelves whose goods take turns, `clothesWall` one of rails and piles, `islands` shelves to walk between, `goodsTables` tables with goods laid out on them, `figures` a pair on a block, `payDesk` a till before its panel and `fittingRooms` a row of curtains. `geometry/rooms/shop-fitouts.js` makes whole shops of them: `clothesHouse`, `shelfHouse` and `counterHouse` fill any size and keep the way in free, `sittingGroup` and `madeBed` furnish a shop for the home. Give each house its own colours, goods, metal and light; two shops with one fit-out should still not look alike.

```js
import { fromFront } from 'roamwright/geometry/rooms/dining-sets.js';
import { clothesHouse } from 'roamwright/geometry/rooms/shop-fitouts.js';
import { goodsTables } from 'roamwright/geometry/rooms/shop-sets.js';

const [wide, deep] = [12, 14];
const things = fromFront({ area: [0, 0, wide, deep], towards: '-z' }, [
  ...clothesHouse({ wide, deep, colors: [0x31405a, 0xe2dfd6], wears: [{ coat: 0x31405a, legs: 0x20242c }] }),
  ...goodsTables({ places: [[2.2, 1.6]], goods: 'books' }),
]);
```

In a `critiqueStudio` the jury faces plans on screens. Larger rooms fit models and an audience. For a textile review, change what hangs on the screens. For a public consultation, keep only the displays.

```js
import { ATELIER_USES } from 'roamwright/geometry/rooms/atelier-uses.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';

const [screens, ...rest] = ATELIER_USES.critiqueStudio;
const space = { wide: 14, deep: 12, doors: [[0, 6]] };
furnishRoom(startRoom('review', { x: 0, z: 0 }), 'critiqueStudio', space);
const samples = { ...screens, told: { ...screens.told, before: { shows: 'fields' } } };
furnishRoom(startRoom('textiles', { x: 20, z: 0 }), [samples, ...rest], space);
furnishRoom(startRoom('plans', { x: 40, z: 0 }), [{ ...screens, along: [0.5, 0.5], rows: [2, 3], aisle: 2 }], space);
```

What lies about in the studios are things like any other: `cuttingMat`, `pencilPot`, `brushPot`, `clayTools`, `paintKit` and `modelInMaking` for a table, `toolBoard` and `pinUpWall` for a wall, `drawingPlace` (a drafting table with its `armLamp`), `planChest`, `lightTable`, `widePrinter`, `laserCutter`; `floorLoom`, `sewingMachine`, `tailorsForm`, `drapedForm`, `clothRolls` and `yarnCones`; `etchingPress`, `screenTable`, `dryingRack` and `enlarger`; and in plaster `plasterHead`, `plasterHand`, `plasterSolids` and `castOnPlinth`, which a world with people may have cast from life (`castsFromLife`, `geometry/people/life-casts.js`).

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

const into = new GeometryBuilder();
buildThing(into, 'toolBoard', { wide: 2.4, gone: 0.3, seed: 8 }); // a third of its tools are in use: their outlines are left
buildThing(into, 'floorLoom', { warp: 0x8d8a80, wefts: [0x8a3b2a, 0xd2a23a] });
```

What such a room has is told by its size and its use; each thing gives the joints that people and goods go on.

```js
import { furnish } from 'roamwright/geometry/rooms/furnish.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';

const room = startRoom('hall', { x: 0, z: 0 });
furnish(room, 'ceilingTruss', { y: 8, long: 18, wide: 0.8, bays: 12 }); // across x, hanging down from y
furnish(room, 'courtLines', { court: 'basketball', floor: 0xb98a58, around: 1.5, runoff: 0x395a83, key: 0x3f6f8a });
furnish(room, 'courtLines', { court: 'volleyball', color: 0x2f5f9a, over: 0.012 }); // over the other's
furnish(room, 'wallHoop', { x: -15.6, yaw: Math.PI / 2, reach: 1.6 });
furnish(room, 'lockers', { x: 0, z: 20, across: 12, tiers: 2, doors: [0x4d6b86, 0x8a9aa2], ajar: 0.1 });
furnish(room, 'displayShelves', { x: 8, z: 20, sides: 2, goods: 'books' });
furnish(room, 'pointsBoard', { x: -15.7, y: 2.7, yaw: Math.PI / 2, home: 48, away: 52, left: '07:35' });
furnish(room, 'ballRack', { x: 12, z: 20, across: 5, down: 3, balls: [0xc4622d, 0xe6e2d4] }); // and `playBall`, one that was left lying
furnish(room, 'ballRack', { x: 4, caged: true }); // a wheeled rack with retaining bars
furnish(room, 'dayPack', { x: 2, z: 1, color: 0x2f4a6a }); // and `sportsBag`, `clothBag`: one part, `carriedBag`, by its measures
furnish(room, 'tapRow', { x: -8, z: 20, taps: 5, stools: true });
```

- `playingHall` (`geometry/rooms/playing-hall.js`) lays all of a sports hall at once: the lines of several `games`, `hoops`, a `net`, a `stand` one sits on, `bars` up a wall; and gives the `rings` and the `seats`.
- A court is one of `COURTS` (`basketball`, `volleyball`, `badminton`, `tennis`, `handball`), or `{ long, wide, lines }` of your own: a ring to fight in, a yard for a game nobody else plays. `courtPlan` gives the same lines as points.
- `shelfGoods` stands on any shelf's joint: `books`, `boxes`, `tins`, `bottles`, `cakes`, `shoes`, `folded` cloth, clothes that are `hung`, or a row of your own in the shape of `GOODS`, or a list of these. `layGoods` (`geometry/props/laid-goods.js`) heaps them in a crate, on ice, in a chest. Told `each`, one bed has several kinds beside each other. A shop with thousands of them wants [a painter for its goods](#a-shop-full-of-goods).
- A kiln, a showcase or a locker stands `open` or `ajar` as told; what is within has a joint.
- `rowedCarpet` lays a row for each line of people, with a `places` woven for each if told, and turns the rows by `aslant` within a carpet that still ends at the walls, for a house not built the way its people face; `wallNiche`, which takes `aslant` too, is `pointed`, `round` or `flat`, down to the floor or `up` a wall for a lamp or a statue.

| What for                  | Names                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| To draw, make and show in | `draftingTable`, `frameEasel`, `easelWithCanvas`, `backdrop`, `studioCamera`, `softLight`, `workBench`, `viceBench`, `columnDrill`, `bandSaw`, `kiln`, `topKiln`, `throwingWheel`, `plinth`, `glassCase`, `cardModel`, `modelOnPlinth`, `showcase`, `framedPicture`, `displayScreen`, `spotRail`                                                            |
| To play and train at      | `courtLines`, `wallHoop`, `postHoop`, `volleyballNet`, `tennisNet`, `wallBars`, `tableTennis`, `weightRack`, `pressBench`, `runningBelt`, `pedalBike`, `pullTower` (`seat: 0` to stand at), `matPile`, `layMat`, `wallMirror` (`panes`, `frame`; hang it with `y`), `wonCup`                                                                                |
| To change and wash at     | `lockers`, `changingBench`, `showerRow`, `tapRow`, `shoeRack`                                                                                                                                                                                                                                                                                               |
| In a shop or a café       | `shopCounter`, `cakeCounter`, `coffeeCounter`, `barCounter`, `chilledCase`, `espressoMachine`, `filterBrewer`, `orangePress`, `snackOven`, `cupStacks`, `mosaicPanel`, `displayShelves`, `bookDisplay`, `menuBoard`, `queueRail`, `rimmedTable`, `sofa`, `hoodedStove`, `ceilingCassette`, `footTable`, `highTable`, `tubChair`, `clubChair`, `sortingBins` |
| Clipped, in the ground    | `clippedBush`                                                                                                                                                                                                                                                                                                                                               |
| On a terrace              | `slatTable`, `wovenChair`, `patioHeater`, `glowBar`                                                                                                                                                                                                                                                                                                         |
| In a supermarket          | `longShelves`, `coolShelves`, `coolDoors`, `coolChest`, `fruitStand`, `breadStand`, `fishCounter`, `freshCounter`, `meatCounter`, `checkout`, `shoppingTrolley`, `trolleyRow`, `handBaskets`, `watchedWay`, `palletPile`, `aisleBoard`                                                                                                                      |
| In a hall of shops        | `shopFront`, `patchPanels`, `gridCeiling`, `glowBox`, `clothesRail`, `dressForm`                                                                                                                                                                                                                                                                            |
| In a hall of prayer       | `rowedCarpet`, `wallNiche`, `speakingSteps`, `frettedScreen`, `starRoundel`, `foldedPier`, `ringChandelier`, `bookRest`, `beadRow`                                                                                                                                                                                                                          |
| By a door of today        | `doormat`, `coolingBox`, `extinguisher`, `bendingPost`                                                                                                                                                                                                                                                                                                      |
| In every room of today    | `windowBlind`, `ceilingTruss`, `smokeDetector`, `domeCamera`, `radioPoint`, `ceilingGrille`, `hungProjector`, `wireDuct`, `airUnit`, `cardReader`, `wallSheet`, `wasteBin`                                                                                                                                                                                  |

Their parts, for things of your own:

| Module                             | Parts                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------ |
| `geometry/props/studio-parts.js`   | `draftingTable`, `frameEasel`, `backdropSweep`, `cameraBody`, `softLight`                  |
| `geometry/props/workshop-parts.js` | `workBench`, `benchVice`, `columnDrill`, `bandSaw`, `kiln`, `throwingWheel`                |
| `geometry/props/exhibit-parts.js`  | `plinth`, `vitrine`, `framedPicture`, `displayScreen`, `spotRail`                          |
| `geometry/props/card-models.js`    | `cardModel`: a model of a `house` or of a `quarter`, cut from card                         |
| `geometry/props/court-lines.js`    | `courtLines`                                                                               |
| `geometry/props/sport-parts.js`    | `ballHoop`, `courtNet`, `wallBars`, `playTable`, `weightRack`, `pressBench`, `runningBelt` |
| `geometry/props/gym-parts.js`      | `pedalBike`, `pullTower`, `pileOfMats`, `wallMirror`, `wonCup`                             |
| `geometry/props/gate-parts.js`     | `armGate`                                                                                  |
| `geometry/props/washroom-parts.js` | `lockers`, `changingBench`, `tapRow`, `showerRow`, `shoeRack`                              |
| `geometry/props/restroom-parts.js` | `basinRow`, `closet`, `cubicles`, `wallDispenser`                                          |
| `geometry/props/planter-parts.js`  | `planter`, `clippedPlant`                                                                  |
| `geometry/props/goods-shelves.js`  | `shelfGoods`, `displayShelves`                                                             |
| `geometry/props/laid-goods.js`     | `layGoods`, `leaningBeds`, `iceBed`, `pallet`                                              |
| `geometry/props/cold-parts.js`     | `coolWall`, `coolChest`                                                                    |
| `geometry/props/checkout-parts.js` | `beltCounter`, `laneSign`, `trolleys`, `handBaskets`, `watchedWay`                         |
| `geometry/props/arcade-parts.js`   | `shopFront`, `patchPanels`, `gridCeiling`, `glowBox`, `hungBoard`                          |
| `geometry/props/clothes-parts.js`  | `clothesRail`, `dressForm`                                                                 |
| `geometry/props/shop-parts.js`     | `menuBoard`, `queueRail`, `footTable`, `tubChair`, `sortingBins`, `coffeeMachine`          |
| `geometry/props/cafe-parts.js`     | `barCounter`, `chilledCase`, `cupStacks`, `rimmedTable`, `mosaicPanel`, `ceilingCassette`  |
| `geometry/props/bar-machines.js`   | `filterBrewer`, `orangePress`, `snackOven`                                                 |
| `geometry/props/club-chair.js`     | `clubChair`: square, in hide, its arms falling to the front                                |
| `geometry/props/sofa-parts.js`     | `sofa`                                                                                     |
| `geometry/props/tiled-stove.js`    | `slabbed`, `hoodedStove`                                                                   |
| `geometry/props/terrace-parts.js`  | `slatTable`, `patioHeater`, `glowBar`                                                      |
| `geometry/props/devotion-parts.js` | `rowedCarpet`, `wallNiche`, `speakingSteps`                                                |
| `geometry/props/star-work.js`      | `frettedScreen`, `starRoundel`                                                             |
| `geometry/props/folded-pier.js`    | `foldedPier`                                                                               |
| `geometry/props/ring-lights.js`    | `ringChandelier`                                                                           |
| `geometry/props/reading-rest.js`   | `bookRest`, `beadRow`                                                                      |
| `geometry/props/doorside-parts.js` | `doormat`, `coolingBox`, `extinguisher`, `bendingPost`                                     |
| `geometry/props/window-blind.js`   | `windowBlind`                                                                              |
| `geometry/props/service-parts.js`  | `ceilingTruss`, `ceilingHead`, `airGrille`, `wireDuct`, `airUnit`, `wasteBin`              |

A pedestal table takes the depth of its setting. Give `footTable` a rectangular top with `{ round: false, wide: 0.9, deep: 0.7 }`, or leave out `deep` for a square. In `tableWithChairs` give the dimensions to the group and set `table: { thing: 'footTable', round: false }`.

A wall-mounted `extinguisher` can hang on its hook or behind glass. Give it `cabinet: true` for a `wallCase`, with `enamel` for the colour of its frame. The case fits the bottle and its handle. The sign stays above the case unless `sign: 0` leaves it off. `extinguisherRoom({ cabinet: true })` from `geometry/props/doorside-parts.js` gives the space to reserve from the wall and floor in metres.

## A shop full of goods

A shelf draws its goods as it draws itself, which is right for one shelf in a room. A supermarket has thirty thousand. There a painter draws them: each shelf only tells its rows, a room's rows are one draw with their fronts painted, and within some metres of the eye the first goods of each row stand there as shapes.

```js
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';
import { createGoodsStock } from 'roamwright/rendering/props/goods-stock.js';

const labels = {
  honey: { title: 'Dere', words: 'pine honey', ground: 0xf2c14e, ink: 0x3b2412, band: 0x7a4a18, picture: 'drop', style: 'oval' },
  apple: { skin: [0xb3261e, 0xd8492c, 0xe0a83a] }, // what has no label
  price: { price: '24,90' },
};
const HONEY = { form: 'jar', wide: 0.08, high: 0.125, deep: 0.08, labels: ['honey'], color: 0xa8601c, lid: 0xd8b23a, layers: 2 },
  APPLES = { form: 'ball', wide: 0.075, high: 0.075, deep: 0.068, labels: ['apple'] };
const plan = {
  name: 'Shop',
  outline: [[0, 0], [0, 9], [14, 9], [14, 0]], // prettier-ignore
  storeys: [{ height: 3.4, rooms: { name: 'shop', doors: [{ at: [7, 9] }], things: [
    { thing: 'longShelves', wide: 8, places: [[7, 3]], shelves: { goods: [HONEY, 'tins'] }, tickets: ['price'] },
    { thing: 'fruitStand', places: [[2, 6, Math.PI / 2]], goods: { goods: [APPLES] } },
  ] } }], // prettier-ignore
};
const stock = createGoodsStock({ labels }),
  kit = createWalkInKit({ mirrored: skyTexture, stock }); // the painter of every building of this kit
// each frame, after the buildings: stock.update(camera). `standWorldPremises(world, { plans: [plan], kit: { stock } })` does it by itself
```

- A `form` is one of `STOCK_FORMS` (`geometry/props/stock-forms.js`): `carton`, `brick`, `tin`, `jar`, `bottle`, `jug`, `tub`, `mug`, `tumbler`, `tray`, `bag`, `pack`, `book`, `garment`, `shoe`, `ball`, `loaf`, `fish`, `head`. The far front and the near shape come from its one outline.
- A label is words and colours, in a `style` of `band`, `oval`, `halves` or `stripes`, with one of `LABEL_PICTURES`; a `skin` is what fruit and bread have, `fish: [back, belly, fins]` a fish on its side; a `price` is the ticket on a shelf's edge.
- `form: 'books'` is a shelf of books, each unlike the next: `GOODS.books` has them, and `GOODS.volumes` the thick works of many volumes of a reference shelf. They are of every breadth, height and colour, some in sets, here and there one missing, the last ones leaning, a pile lying beside them or a bookend. `labels` (0 to 1) is how many have a library's call label, `colors` their bindings (`BOOK_CLOTHS`, `geometry/props/shelved-books.js`). A shelf is one block of the draw however many stand on it, and its books keep their thickness as one walks past. `form: 'book'` is one flat book or pad with a printed label.
- `createGoodsStock({ reach: { near: 3, most: 1400, sides: 8 } })` is for a phone: how near goods are shapes, how many, how round.
- Your own part tells a row with `tellRow` (`geometry/props/stock-rows.js`) where `into.stock` is there, and draws it otherwise.

`test/market-hall.html` has a supermarket, a greengrocer's and a hall of shops.

## A hall of many storeys

What a tall hall under a glass roof is put together from: the entrance of a school or a hotel, a library, a cloister, a market.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { Matrix4 } from 'three';
import { stepOfRoundStair } from 'roamwright/geometry/props/round-stair.js';

const hall = new GeometryBuilder(),
  on = (...place) => new Matrix4().makeTranslation(...place),
  stair = { high: 4, well: 0.6, wide: 1.2, turn: 4.7 },
  tiers = [
    { foot: 0, high: 3.1 }, // arches one goes through
    { foot: 4.4, high: 2.6 },
  ];
buildThing(hall, 'piercedWall', { wide: 16, high: 8, across: 4, ribs: 0.4, tiers });
buildThing(hall, 'galleryEdge', { at: on(0, 4, 2), line: [[-8, 0, 0], [8, 0, 0], [8, 0, 6]] }); // round a corner
buildThing(hall, 'barrelSkylight', { at: on(0, 8, 6), wide: 6, long: 12 });
buildThing(hall, 'roundStair', { at: on(4, 0, 6), ...stair });
stepOfRoundStair(stair, 0.2, 1.1); // how high whoever climbs it stands there, or null
```

- `piercedWall` has a row of openings for each of its `tiers`. Their `head` is `'round'`, `'pointed'`, `'bowed'` or `'flat'`, `bars` glazes them, and its joints `openings` are where doors, rails and curtains go. Its `top` is one of the same four: `'round'` ends the whole wall in a half round, `high` at its crown; with `tiers: []` and a great `thick` that is a vault.
- `galleryEdge` follows any `line`, up a stair too. `edge: { make }` is `'solid'`, `'rails'`, `'bars'` or `'glass'`.
- `barrelSkylight` is round, or `pitched`; `ends: 'open'` for a walk between two houses.
- `roundStair` winds the other way with `turn` under nought. With a broad `well` it is the grand stair of an entrance.
- `plantWall` is a wall of living plants, with its back at the joint: `kinds` of `broad`, `fern`, `grass` and `trailing` in patches about `drift` metres broad, `full` for how much of it grows
  and `grown` for how long the leaves are. `kinds: ['trailing'], grown: 0.5` is a low creeper, `kinds: ['grass', 'fern'], grown: 1.8` a wild bank.
- `hoopLamp` is wound of loose strips. One clean band of metal is `hoop: { strips: 1, strip: 0.07, thick: 0.02, loose: 0, of: 'iron' }` with a `color`; `bulbHoop` has small bulbs round its rim, `candleHoop` candles.
- `bulbString` hangs level at the height it is set at, `wide` from hook to hook along its own x, `sag` how slack, a bulb `every` so far; each bulb lights what stands under it, in a room and in a court.
- `wallRelief` is a great round relief against a wall, as in the hall of an old bank or a temple: `relief: { wide: 2.5, thick, blocks, ring, rays, boss, color, ground }`, of `'cloth'` (cast bronze gone dull, clay, stone) or another stuff by `of`.
- `pottedPlant` takes `plant: { high, leaves, stalk, broad, leaf }`: with `stalk: 0` and narrow leaves it is a tuft of blades. `hangingIvy` hangs from the height it is set at, `wide` along the edge and `long` at most.

## A style and a kind of your own

A thing is a _recipe_: its parts by name, each with the joint it stands on. A kind of your own is one of the engine's recipes with a part changed (`null` for one left out), or a new one, and its name then works wherever a thing is named. A use of your own is a list of what stands where.

```js
import { Matrix4 } from 'three';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { cushion, legs } from 'roamwright/geometry/props/furniture-parts.js';
import { plankTop } from 'roamwright/geometry/props/plank-top.js';
import { THINGS, buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('thing', 'teaTable', { ...THINGS.roundTable, title: 'Tea table', usual: { wide: 0.9, deep: 0.9, high: 0.34 } });
defineKind('thing', 'divan', {
  title: 'Divan',
  usual: { wide: 2, deep: 0.8, high: 0.24 },
  recipe: {
    legs: { part: legs, shape: 'turned', rails: 'none' },
    seat: { part: plankTop, on: 'legs.top' },
    mattress: { part: cushion, on: 'seat.top', wide: null, deep: null, thick: 0.16 },
  },
});

const teaRoom = [
  { thing: 'rug', along: [0.5, 0.5], flat: true },
  { thing: 'teaTable', along: [0.5, 0.5], bears: [['jug', 0, 0], ['cup', 0.5, 0.3], ['cup', -0.5, 0.2]] },
  { thing: 'divan', against: 'back' },
  { thing: 'divan', against: 'left' },
  { thing: 'scrollRack', against: 'right', least: 12 }, // only in a room of 12 square metres or more
];
const room = startRoom('tea', { x: 0, z: 0 });
furnishRoom(room, teaRoom, { wide: 5, deep: 4, style: { wood: 0x2c1c16, cloth: 0x2f5a5e } });
buildThing(room.B, 'divan', { at: new Matrix4().makeTranslation(8, 0, 0) }); // and one alone, outside
```

Its rows take `against` a wall (or a list of walls: the first with a free place, as for a cabinet too tall for a window) or a place in the room, `along` it from 0 to 1, `seats` (what people sit on round it; with words of its own, `['chair', { wood: 0x222222 }]`) with `sides` and `many`, and `tuck`, how many metres they are pushed in under it (`0.1` for deep armchairs at a dining table), `rows` (`[across, down]`: so many of it in ranks, as many as go in, with `aisle` and `beside` between them; `way: 0.9` keeps so many metres free along their right, for whoever goes to the rows behind; `strewn: 0.7` moves each out of its line and turns it, `joined: 0.3` pushes three of ten pairs together, `fewer: 0.1` has a tenth of the chairs carried off; for a wall, `{ against: 'long', every: 1.9, of: [row, row, ...] }` sets the rows of `of` in turn along it, `'long'` being the two longer walls, and none before a door; `laid: 0.3` lets the things of `bears` stand on three of ten of them, as meals on the tables of a canteen), `next` (metres from the thing told before it, in one line with it: counters, stoves, cupboards), `told` (words for this one alone: `{ wide: 3 }`) `bears` (what stands on its top, as shares of its half breadth and depth), `down` (likewise what lies on the floor by its seats, `many` for each seat: `{ many: 0.3, of: [['dayPack'], ['clothBag']] }`), `left` (what people have left on it, by chance: `{ many: 0.7, of: [['teaGlass'], ['usedTray'], ['waterBottle', { full: 0.3 }]] }`, `many` in the mean on one table) and `askew` (0 to 1, how its chairs were pushed back). Rows of tables stand as far apart as their chairs need, whatever `aisle` says. What hangs on a wall (`against` with `up`) keeps clear of the room's `openings`, its windows and what is glass or open, which a plan tells by itself (alone: `openings: [{ x: 0, z: -2, hx: 1, hz: 0.1, y0: 0.9, y1: 2.2 }]`): it moves along the wall or is left out, but for a row with `anyway: true`, as the board of a class, which then hangs before the windows. `ROOM_USES` in `geometry/rooms/room-uses.js` has the engine's own to begin from.

A kind of yours whose first part has no `wide` and `deep` that are its whole floor says the room it takes: `takesRoom: ({ count = 4, each = 0.5 }) => ({ wide: count * each, deep: 0.4, high: 1.8, back: 0 })`. `back` is how far it reaches behind its joint: 0 for what hangs on a wall or has its back at it; half its depth, if not said.

## The parts

| Module                                    | Parts                                                                                                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `geometry/props/furniture-parts.js`       | `legs`, `trestles`, `backrest`, `armrests`, `cushion`                                                                                          |
| `geometry/props/raised-rows.js`           | `raisedRows` (`rowsPlan` tells its heights without drawing it)                                                                                 |
| `geometry/props/hall-seat-parts.js`       | `tipSeats`, `rowDesk`                                                                                                                          |
| `geometry/props/writing-board.js`         | `writingBoard`                                                                                                                                 |
| `geometry/props/notice-parts.js`          | `noticeBoard`                                                                                                                                  |
| `geometry/props/drawn-sheet.js`           | `drawnSheet`                                                                                                                                   |
| `geometry/props/canopy-parts.js`          | `entranceCanopy`                                                                                                                               |
| `geometry/props/plank-top.js`             | `plankTop`                                                                                                                                     |
| `geometry/props/box-parts.js`             | `boardBox`, `lid`, `lidHandle`, `ironBands`                                                                                                    |
| `geometry/props/door-leaf.js`             | `plankLeaf`                                                                                                                                    |
| `geometry/props/hung-doors.js`            | `doorCase`, `hungLeaf`                                                                                                                         |
| `geometry/props/glazed-front.js`          | `glazedFront`                                                                                                                                  |
| `geometry/props/stroke-letters.js`        | `letterRow`                                                                                                                                    |
| `geometry/props/telling-parts.js`         | `wayBoard`, `floorsBoard`, `clockFace`, `pointsBoard`                                                                                          |
| `geometry/props/facade-parts.js`          | `downPipe`, `roofUnit`, `ventHood`                                                                                                             |
| `geometry/props/fire-stair.js`            | `fireStair`                                                                                                                                    |
| `geometry/props/parcel-lockers.js`        | `parcelLockers`                                                                                                                                |
| `geometry/props/shade-parts.js`           | `roundPavilion`, `shadeSail`                                                                                                                   |
| `geometry/props/carried-bags.js`          | `carriedBag`: a pack, a bag for sport, a bag of cloth by its measures                                                                          |
| `geometry/props/ball-parts.js`            | `playBall`, `ballRack`                                                                                                                         |
| `geometry/props/wall-fittings.js`         | `radiatorBody`, `wallCase`, `wallBox`, `wallPlate`                                                                                             |
| `geometry/props/tube-parts.js`            | `tubeFrame`, `shellSeat`, `writingArm`, `sheetTop`                                                                                             |
| `geometry/props/beam-seats.js`            | `seatBeam`                                                                                                                                     |
| `geometry/props/desk-parts.js`            | `panelEnds`, `steelCase`, `uprightShelving`                                                                                                    |
| `geometry/props/lab-parts.js`             | `serviceShelf`, `serviceTaps`, `drawnCabinet`, `tubeRack`, `drenchShower`                                                                      |
| `geometry/props/optics-parts.js`          | `holedSlab`, `stoutLegs`, `rodMount`, `microscopeBody`                                                                                         |
| `geometry/props/sickroom-parts.js`        | `paddedTop`, `curtainRail`, `standingScales`, `dripStand`                                                                                      |
| `geometry/props/hall-parts.js`            | `piercedWall`, `barrelSkylight`, `edgeRail`                                                                                                    |
| `geometry/props/round-stair.js`           | `roundStair` (`stepOfRoundStair` tells how high its steps are)                                                                                 |
| `geometry/props/house-plant.js`           | `archingLeaves`, `hangingStems`                                                                                                                |
| `geometry/props/wall-creeper.js`          | `wallCreeper`                                                                                                                                  |
| `geometry/props/screen-parts.js`          | `flatScreen`, `keyPad`, `mouseOnPad`, `laptopBody`, `towerCase`, `deskTelephone`, `projectorBody`, `rollSheet`                                 |
| `geometry/props/electric-parts.js`        | `lightCase`, `spotCan`, `cordShade`, `litSign`                                                                                                 |
| `geometry/props/casework-parts.js`        | `doors`, `drawers`                                                                                                                             |
| `geometry/props/shelf-parts.js`           | `shelving`, `panelling`, `heldRail`                                                                                                            |
| `geometry/props/revolving-parts.js`       | `doorDrum`, `revolvingWings`, and `drumWalls` for what stops a visitor                                                                         |
| `geometry/props/serving-parts.js`         | `counterCase`, `sunkPans`, `glassGuard`, `trayRail`, `heatLamps`                                                                               |
| `geometry/props/paper-cup.js`             | `cupSleeve`, `cupLid`, and `cupHeld` for where a hand takes such a cup                                                                         |
| `geometry/props/tray-parts.js`            | `tray`, `cutlery`, `looseCutlery`, `trayTrolley`                                                                                               |
| `geometry/props/kitchen-parts.js`         | `legTable`, `stoveBody`, `burners`, `extractHood`, `sinkTop`, `wireShelving`, `uprightCabinet`                                                 |
| `geometry/props/canteen-machine-parts.js` | `tiltKettle`, `steamOven`, `hoodWasher`, `drinksTap`, `airDuct`, `floorDrain`                                                                  |
| `geometry/props/cookware-parts.js`        | `hookRail`, `knifeRack`, `choppingBoard`, `dishPile`, `glassRack`, `caddy`, `bottleRows`, `napkinBox`, `standingCard`                          |
| `geometry/props/cleaning-parts.js`        | `lidBin`, `foldedSign`, `mopBucket`, `barredCage`                                                                                              |
| `geometry/props/room-divider-parts.js`    | `lowWall`                                                                                                                                      |
| `geometry/props/meeting-parts.js`         | `shapedTable`, `longBench`, `receptionFront`, `till`                                                                                           |
| `geometry/props/strung-line.js`           | `strungLine`: a slack line with places to hang bulbs, lanterns or flags on                                                                     |
| `geometry/props/hoop-parts.js`            | `hangingHoop`                                                                                                                                  |
| `geometry/props/instrument-parts.js`      | `instrumentCase`, `equipmentFrame`, `rackUnit`, `sliderDesk`, `armMicrophone`                                                                  |
| `geometry/props/electronics-parts.js`     | `circuitBoard`, `solderStation`, `smallDrawers`, `magnifierLamp`, `wheeledRobot`, `multicopter`                                                |
| `geometry/props/machine-tool-parts.js`    | `turningLathe`, `uprightMill`, `postGrinder`                                                                                                   |
| `geometry/props/lift-parts.js`            | `liftFront`, `liftButtons`                                                                                                                     |
| `geometry/props/woven-seat.js`            | `wovenChair`                                                                                                                                   |
| `geometry/props/slat-parts.js`            | `slatPanel`                                                                                                                                    |
| `geometry/props/deck-tiles.js`            | `deckTiles`                                                                                                                                    |
| `geometry/props/pebble-bed.js`            | `pebbleBed`                                                                                                                                    |
| `geometry/props/court-parts.js`           | `drumSeat`, `brimBasin`                                                                                                                        |
| `geometry/props/ceiling-parts.js`         | `tileCeiling`, `boardCeiling`                                                                                                                  |
| `geometry/props/bed-parts.js`             | `bedstead`, `sling`, `bedding`, `bedroll`                                                                                                      |
| `geometry/props/vessel-parts.js`          | `vessel` (from an outline), `staveBody`, `bail`                                                                                                |
| `geometry/props/ware-parts.js`            | `wickerBody`, `loopHandle`, `panHandle`, `afloat`, `stopper`                                                                                   |
| `geometry/props/book-parts.js`            | `book`, `bookRow`, `openBook`, `scroll`, `papers`, `quills`                                                                                    |
| `geometry/props/chart-part.js`            | `chart`                                                                                                                                        |
| `geometry/props/small-parts.js`           | `loaf`, `cheese`, `candle`, `firewood`                                                                                                         |
| `geometry/props/round-food.js`            | `roundFood`                                                                                                                                    |
| `geometry/props/cloth-parts.js`           | `rug`, `heapedCloth`, `tableCloth`                                                                                                             |
| `geometry/props/sacking.js`               | `foldedCloth`, `sack`                                                                                                                          |
| `geometry/props/ornament-parts.js`        | `sunburst`, `postBands`, `wheelToken`, `roundRelief`, `spreadWings`                                                                            |
| `geometry/props/light-parts.js`           | `bracket`, `lanternBody`, `fireBasket`, `wick`, `branches`                                                                                     |
| `geometry/props/fire-parts.js`            | `splayedLegs`, `chain`, `coals`, `torchStave`                                                                                                  |
| `geometry/props/chain-heap.js`            | `chainHeap`                                                                                                                                    |
| `geometry/props/pieced-blade.js`          | `piecedBlade` (shards run together, frosted or spotted)                                                                                        |
| `geometry/props/hearth-parts.js`          | `stoneHearth`, `trunk`                                                                                                                         |
| `geometry/props/ring-seat.js`             | `ringSeat`                                                                                                                                     |
| `geometry/props/dressed-parts.js`         | `dressed` (squared stone), `hewnSeat`                                                                                                          |
| `geometry/props/rock-parts.js`            | `stone`, `ledgedStone`, `stones` (`strewn`, `heaped` or in a `ring`)                                                                           |
| `geometry/props/crag-part.js`             | `crag`                                                                                                                                         |
| `geometry/props/growth-parts.js`          | `bole`, `bough`, `root`, `rootPlate`, `stalk`, `cap`                                                                                           |
| `geometry/props/moss-part.js`             | `mossCushions`                                                                                                                                 |
| `geometry/props/silk-nest-part.js`        | `silkNest`                                                                                                                                     |
| `geometry/props/ground-parts.js`          | `sward`, `antNest`, `mudPile`                                                                                                                  |
| `geometry/props/laid-stones.js`           | `stoneLine`, `stoneVein`, `dryWall`: along a line, on the ground wherever it goes                                                              |
| `geometry/props/line-parts.js`            | `bentLimbs`, `slungThreads`: roots, withies and webs told by their lines alone                                                                 |
| `geometry/props/grasping-roots.js`        | `graspingRoots`, `burntRemains`: roots that seize a place or a man, and a burnt body                                                           |
| `geometry/props/beaten-way.js`            | `beatenWay`, `wayRags`: the way an army has trodden, and what it has let fall                                                                  |
| `geometry/props/distant-figure.js`        | `distantFigure`: one of a host, by the thousand                                                                                                |
| `geometry/props/hoop-tent.js`             | `hoopTent`: a round tent of hides, whole, burnt or fallen                                                                                      |
| `geometry/props/plains-tents.js`          | `feltTent` (a yurt)                                                                                                                            |
| `geometry/props/bark-canoe.js`            | `barkCanoe`: ashore, whole or stove in                                                                                                         |
| `geometry/towns/earthwork-parts.js`       | `earthBank`, `craterRim`, `blastPit`, `dugTrench`, `holeMouth`                                                                                 |
| `geometry/props/footing-parts.js`         | `wallFeet`, `wornPaving`                                                                                                                       |
| `geometry/towns/ship-bones.js`            | `shipBones`                                                                                                                                    |
| `geometry/props/boarding-parts.js`        | `gangplank`, `boardSteps`                                                                                                                      |
| `geometry/props/leaf-parts.js`            | `leafClump`, `palmFrond`                                                                                                                       |
| `geometry/props/hanging-parts.js`         | `hanging`, `flag`, `pole`, `polePair`, `curtainRod`, `postFrame`, `pegs`                                                                       |
| `geometry/props/rope-parts.js`            | `rope`, `hangingRope`, `ropeCoil`, `net`, `netHeap`, `strayRopes`, `ropeTurns`                                                                 |
| `geometry/props/plait-parts.js`           | `plait`, `wrap`                                                                                                                                |
| `geometry/props/round-paint.js`           | `roundPaint`                                                                                                                                   |
| `geometry/props/laid-cloth.js`            | `laidCloth`                                                                                                                                    |
| `geometry/props/blanket-over.js`          | `blanketOver`                                                                                                                                  |
| `geometry/props/hung-thing.js`            | `hungThing` hangs any thing by any end                                                                                                         |
| `geometry/props/strap-part.js`            | `strapThrough`, `rodThrough`: leather and metal through the places you tell                                                                    |
| `geometry/props/bound-cloth.js`           | `boundCloth`, `cover`                                                                                                                          |
| `geometry/props/standing-bones.js`        | `standingBones`                                                                                                                                |
| `geometry/props/ruined-seats.js`          | `steppedDais`, `smashedThrone`, `ringInstrument`, `clawScores`                                                                                 |
| `geometry/props/ragged-figure.js`         | `raggedFigure`                                                                                                                                 |
| `geometry/props/held-captive.js`          | `heldCaptive`                                                                                                                                  |
| `geometry/props/wind-drift.js`            | `windDrift`                                                                                                                                    |
| `geometry/props/metal-dome.js`            | `metalDome`, `wroughtCrown`                                                                                                                    |
| `geometry/props/bone-parts.js`            | `skull`, `beastSkull`                                                                                                                          |
| `geometry/props/bone-throne.js`           | `boneThrone`                                                                                                                                   |
| `geometry/props/skeleton-parts.js`        | `longBone`, `ribcage`, `hipBones`, `limbBones`, `barbedSpine`                                                                                  |
| `geometry/props/grave-parts.js`           | `graveMound`                                                                                                                                   |
| `geometry/props/ruin-parts.js`            | `brokenWall`, `houseShell`, `brokenColumn`, `fallenDrums`, `beamHeap`                                                                          |
| `geometry/props/tent-parts.js`            | `ridgeCanvas`, `hideTent`                                                                                                                      |
| `geometry/props/stall-parts.js`           | `stallFrame`, `awning`                                                                                                                         |
| `geometry/props/cookshop-parts.js`        | `ridgeFrame`, `builtHearth`, `skewer`                                                                                                          |
| `geometry/props/flat-boat.js`             | `flatBoat`                                                                                                                                     |
| `geometry/props/farmyard-parts.js`        | `wellCurb`, `windlass`, `trough`, `bale`, `strewnStraw`, `plough`                                                                              |
| `geometry/props/shield-parts.js`          | `shield`                                                                                                                                       |
| `geometry/props/spread.js`                | `spread` sets any things out on a joint: in a `row`, `strewn`, `heaped` or in `courses`; `gone` leaves places empty                            |
| `geometry/props/folding-parts.js`         | `crossedLegs`, `slungCloth`                                                                                                                    |
| `geometry/props/atelier-parts.js`         | `toolBoard`, `planChest`, `cuttingSheet`, `pencilPot`, `paintKit`, `lightTable`, `armLamp`                                                     |
| `geometry/props/print-parts.js`           | `etchingPress`, `screenTable`, `dryingRack`, `widePrinter`, `laserCutter`, `enlarger`                                                          |
| `geometry/props/textile-parts.js`         | `floorLoom`, `tailorsForm`, `sewingMachine`, `clothRolls`, `yarnCones`                                                                         |
| `geometry/props/plaster-parts.js`         | `plasterCast`: a head, a hand or solids to draw after                                                                                          |
| `geometry/people/life-casts.js`           | `lifeCast`: a head or a hand taken from life; `castsFromLife` for `defineKind`                                                                 |
| `geometry/props/writing-parts.js`         | `clayTablet`, `rodBundle`                                                                                                                      |
| `geometry/props/meal-parts.js`            | `fish`, `roastFowl`, `slicedMeat`, `meatOnBone`, `drumstick`, `driedMeat`, `clayCrust`, `inside`, `meatFork`                                   |
| `geometry/props/game-parts.js`            | `pitBoard`, `counters`, `card`, `cardSpill`, `knucklebone`                                                                                     |
| `geometry/props/worn-parts.js`            | `faceMask`, `woundBand`, `goredCap`, `dressing`, `soakedStain`, `brokenSkull`                                                                  |
| `geometry/props/easel-parts.js`           | `easel`, `paintedBoard`                                                                                                                        |
| `geometry/props/toy-parts.js`             | `clothDoll`, `ragBeast`                                                                                                                        |
| `geometry/props/flake-part.js`            | `flake`                                                                                                                                        |
| `geometry/props/reaping-parts.js`         | `sweptBlade`, `shaftPegs`                                                                                                                      |
| `geometry/props/satchel-part.js`          | `openSatchel`                                                                                                                                  |
| `geometry/props/carried-parts.js`         | `clayBomb`, `breachingCharge`, `boneWhistle`, `eel`, `carriedChild`, `swaddledChild`                                                           |
| `geometry/props/quiver-part.js`           | `quiver`                                                                                                                                       |
| `geometry/props/painted-card.js`          | `paintedCard`, `cardDeck`: with a sign by its name or a drawer of your own                                                                     |
| `geometry/props/waterskin-part.js`        | `waterskin`                                                                                                                                    |
| `geometry/props/tassel-parts.js`          | `tassel`                                                                                                                                       |
| `geometry/props/stretcher-parts.js`       | `carryingPoles`, `underBlanket`                                                                                                                |
| `geometry/props/wall-hole.js`             | `holeThrough`                                                                                                                                  |
| `geometry/props/litter-parts.js`          | `woodLitter`: splinters, torn twigs and dry needles on the ground of a wood                                                                    |
| `geometry/props/plank-door.js`            | `plankDoor`, `roundLight`: a door shut in its frame, and a round window with a metal rim                                                       |
| `geometry/people/shrouded-figure.js`      | `shroudedFigure`: one of the risen dead or a mourner, stooped in a torn shroud, its arms held out, for a crowd of copies                       |
| `geometry/props/lashed-cover.js`          | `lashedCover`: cloth over cargo, corded down, with a fringe                                                                                    |
| `geometry/props/tiered-heap.js`           | `tieredHeap`: fruit, shot or shellfish piled in rings, whole or split                                                                          |
| `geometry/props/broken-tiles.js`          | `brokenTiles`: a floor heaved up and cracked, some of it gone                                                                                  |
| `geometry/props/scales-part.js`           | `pairOfScales`: a merchant's scales, which tip                                                                                                 |
| `geometry/props/stick-nest.js`            | `stickNest`: a great bird's nest of sticks                                                                                                     |
| `geometry/props/hung-bark.js`             | `hungBark`: strips of bark that hang from a bole                                                                                               |
| `geometry/props/creeping-vine.js`         | `creepingVine`: runners over the ground with their fruit; it gives back where its leaves stand                                                 |
| `geometry/props/splintered-mass.js`       | `splinteredMass`: what hangs in the air of a giant, a moon or a berg that burst                                                                |
| `geometry/props/bone-arch.js`             | `buildBoneArch`: a gate heaped of bones, by its `archLine`; `archSeat`: how a body, a vine or a carving lies on it; bones loose about its feet |
| `geometry/props/bone-field.js`            | `strewSplinters`, `strewBones`: bones and their splinters over a stretch of ground                                                             |

`buildThing` brings every recipe with it. A module of a page's first load takes `buildFrom(recipes, into, name, options)` (`geometry/props/barrel-kind.js`) with only the recipes it needs: the house kit its `BARREL`, the builders of towns and camps the short list `STREET` (`geometry/props/street-kinds.js`: casks, crates, a stall and its goods, sacks, tents, a cookfire, a brazier). `standFrom(recipes, kit, name, options)` (`geometry/props/stand-from.js`) is `standOnGround` with such a list. The rest is fetched with the first place that has any.

A kind may say two things more of itself: `flame`, how large its flame is, how brightly it shines and in what `tint` (`{ size, light, siteLight, lift, tint, lit }`), and `bars: false` for one that nobody walks round, whatever its size. `thins: true` is for a thing of thousands of leaves: in a room it is a mesh of its own, of which less is drawn the farther one stands from it (`thinWithDistance`, `rendering/premises/thin-with-distance.js`); its part lays its leaves so that every first part of them is spread over the whole. `shades: false` is for one so close to a wall that its shade would only stain it.

Each part's own table of parameters says what it takes, with its default, its least and its most: `plankTop.takes`.

To make a part of your own, write it with the same tools: `timber` and `flatPiece` (`geometry/props/timber.js`) for sawn wood with worn edges, `turned`, `staved` and `bentRod` (`geometry/props/turned.js`) for what is round, `limb` and `bentLine` (`geometry/props/limb.js`) for what grows, `paintedLine` (`geometry/props/painted-line.js`) for lines on a floor, a board or a page, and `within` and `standAt` (`geometry/props/craft.js`) for the frame it stands in and the joints it gives back.
