---
title: math/plane
---

# math/plane

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `math/plane/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A crack, a root or a trail that winds along

`wanderingPath` of `math/plane/wandering-path.js` ([Matter and motion](matter.md)). Paths that wander: a winding line from a start and a heading, for cracks, roots, rivulets and trails.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { wanderingPath } from 'roamwright/math/plane/wandering-path.js';

const path = wanderingPath(mulberry32(5), [0, 0, 0], [1, 0, 0], 12, { step: 0.5, curl: 0.4 });
```

## A line or an outline with fewer points

`leanLine` of `math/plane/lean-line.js` ([Matter and motion](matter.md)). A line with the points it can do without: what is drawn along a finely cut curve seldom needs every point of it.

```js
import { leanLine } from 'roamwright/math/plane/lean-line.js';

leanLine([[0, 0], [5, 0.01], [10, 0]], 0.02); // [[0, 0], [10, 0]]
```

**Gives back:** Points of the line, its two ends among them.

## A point so far along a street and so far to its side, with the height of the ground there

`sidedWay` of `math/plane/sided-way.js` ([Parts](part.md)). A street's middle line with the ground's height along it, asked for any point beside it: a lane's, a gutter's, a landing place to its right.

```js
import { sidedWay } from 'roamwright/math/plane/sided-way.js';

const street = sidedWay([[0, 0], [60, 0], [80, 30]], [2, 3.5, 3]);
street.at(20, 2.5); // [20, -2.5, 2.5]: 20 m along it, 2.5 m to its right, and the ground there
```

**Gives back:** `[u, v, height]` so many metres along it and `side` metres to the right of its way, u to the right of v as x is of y; past either end it runs on as its last leg does, at that end's height.

## A point so many metres along a road, and which way the road goes there

`stripBeside` of `math/plane/ways.js` ([Matter and motion](matter.md)). Ways something moves along, sampled by distance (roads through their points, smooth closed courses, passages between two places), the point and heading at so many metres along one, places by turns on either side of a line, and a line read as a graph. Pure arithmetic in metres on the ground plane, [x, z].

```js
import { stripBeside, wayThrough } from 'roamwright/math/plane/ways.js';

const road = wayThrough([[0, 0], [40, 5], [90, -10]]);
const strip = stripBeside([[0, 0], [40, 5], [90, -10]], 3); // the ground along its right side
const line = [[0, 0], [2, 1], [4, 1]];
const border = stripBeside(line, 1.5, { from: 1, smooth: true }); // half a metre of flowers
```

**Gives back:** The first and the other edge, back to its beginning. **Shown by:** [bilkent/green/planting.js](../../examples/bilkent/green/planting.js), [istanbul-today/streets.js](../../examples/istanbul-today/streets.js).

## A smooth road, river or wall through a few points

`spacedCurve` of `math/plane/curve.js` ([Matter and motion](matter.md)). A smooth curve through a line of [x, z] points: a centripetal Catmull-Rom spline, walked at even steps of its length.

```js
import { spacedCurve } from 'roamwright/math/plane/curve.js';

const line = spacedCurve([[0, 0, 0], [40, 2, 10], [60, 1, 50]], 2); // a point every two metres
```

**Gives back:** The points, both ends included. **Shown by:** [bilkent/buildings/sb.js](../../examples/bilkent/buildings/sb.js), [bilkent/data/avenue.js](../../examples/bilkent/data/avenue.js).

## A surface cut into convex pieces that has no more of them than it needs

`joinPieces` of `math/plane/join-pieces.js` ([Parts](part.md)). Pieces of a plane that were cut from one another, put together again where they make a convex whole: what is cut by a few lines falls into many splinters, and each costs its corners.

```js
import { joinPieces } from 'roamwright/math/plane/join-pieces.js';

joinPieces([
  [[0, 0], [1, 0], [1, 1], [0, 1]],
  [[1, 0], [3, 0], [3, 1], [1, 1]],
]); // one, from 0 to 3
```

**Gives back:** The same ground in as many pieces or fewer.

## A temple or a guildhall set beside its street, and the ground of a town's plan that no house may take

`plotOnStreet` of `math/plane/plots.js` ([Parts](part.md)). The plots of a town's plan: a building set beside its street and turned to it, the ground each one keeps free of houses, and the ground a town gained when a stretch of its wall was moved. Plain arithmetic with no state, so that a world's data hold the few measures and take the rest from here. A plan's points are `[u, v]`, u east and v north; a building's `rot` turns it from facing south.

```js
import { groundGained, plotGround, plotOnStreet } from 'roamwright/math/plane/plots.js';

const street = [[0, 0], [40, 60]];
const shrine = { id: 'shrine', ...plotOnStreet(street, { along: 30, side: 'left', back: 14 }), w: 12, d: 16, garden: [-30, 20, 14, 10] };
const kept = plotGround([shrine]); // its own ground, paved, and its garden's
const outline = [[0, 0], [90, 0], [90, 80], [0, 80]];
const strips = groundGained({ outline, earlier: [[90, 0], [70, 30], [90, 80]] }); // what the wall took in there
```

**Gives back:** `u`, `v`, `rot`.

## A way on foot across a square or a room round the tables, stands and trees that are in it

`wayRound` of `math/plane/way-round.js` ([Parts](part.md)). The shortest way over open ground round what stands on it: straight on where nothing is between, else past the edges of the round things in the way, as somebody goes who walks round a table and not over it. Pure, worker-safe.

```js
import { wayRound } from 'roamwright/math/plane/way-round.js';

const table = [{ x: -0.4, z: 0, r: 0.6 }, { x: 0.4, z: 0, r: 0.6 }];
wayRound([0, 2], [0, -2], table); // about one of its ends: [[-1.05, 0.27], [-1.05, -0.27], [0, -2]]
wayRound([3, 2], [3, -2], table); // [[3, -2]]
```

**Gives back:** The places one goes by, `to` the last; `[to]` alone where the straight way is free, and also where there is none.

## A way round what lies between two places

`openWay` of `math/plane/open-way.js` ([Matter and motion](matter.md)). The shortest way from place to place over ground that is open only here and there: round an island of a junction, about a pond, between beds. It keeps off the edge where there is room and bends softly.

```js
import { openWay } from 'roamwright/math/plane/open-way.js';

const isOpen = ([x, z]) => Math.hypot(x, z) > 3 && Math.hypot(x, z) < 12; // a ring of road
openWay({ from: [-8, 0], to: [8, 0.5], isOpen }); // points round it, from the one to the other; null where there is no way
```

**Gives back:** Its points about a metre apart, `from` and `to` with them.

## An outline cut into convex pieces, or by another outline

`convexParts` of `math/plane/polygon-cut.js` ([Matter and motion](matter.md)). Polygons cut by one another into convex pieces: a floor round a stair's hole, a square of ground along the edge of a path. Points are `[x, z]`, metres, and every outline given back runs counter-clockwise seen from above, as `polygon.js` has it. Pure arithmetic, worker-safe.

```js
import { convexParts, cutBy } from 'roamwright/math/plane/polygon-cut.js';

const parts = convexParts([[0, 0], [8, 0], [8, 6], [4, 3], [0, 6]]); // a hollow outline as convex ones
const { inside, outside } = cutBy([[0, 0], [2, 0], [2, 2], [0, 2]], parts[0]);
```

**Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js).

## Lines worked out beforehand kept in a data file

`packLines` of `math/plane/packed-lines.js` ([Matter and motion](matter.md)). Lines written as short text, for what a place has worked out once and never changes: the way from each point to the next in whole steps, a figure or two for each number. A tenth of the same lines as numbers of a script, and read in no time. Pure arithmetic, worker-safe.

```js
import { packLines, readPackedLines } from 'roamwright/math/plane/packed-lines.js';

const text = packLines([[[0, 0], [1.25, 0.5]]]); // two points, to the millimetre
const [line] = readPackedLines(text); // [[0, 0], [1.25, 0.5]]
```

**Gives back:** The lines one after another, a space between them. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js), [bilkent/levels.js](../../examples/bilkent/levels.js).

## Posts, people or trees at even or uneven steps along a line

`placesAlong` of `math/plane/along-line.js` ([Parts](part.md)). Places along a drawn line, one after another: posts on a kerb, people in a queue. Free of three.

```js
import { placesAlong } from 'roamwright/math/plane/along-line.js';

placesAlong([[0, 0], [0, 8]], 1.6).length; // 6: both ends and what lies between
placesAlong([[0, 0], [3, 0], [3, 3]], i => 1 + i * 0.1)[1]; // { x: 1, z: 0, yaw: ... }: the way back along the line
```

**Gives back:** Each place, and the way to look, radians from +z towards +x, for whoever faces the line's beginning. **Shown by:** [bilkent/center/avenue.js](../../examples/bilkent/center/avenue.js), [bilkent/center/hill-trees.js](../../examples/bilkent/center/hill-trees.js).

## Put a printed map's coast, roads and mountains into a land's metres

`createMapWindow` of `math/plane/map-window.js` ([Matter and motion](matter.md)). A window of a map, laid out as a square of ground: what turns the map's own units into that land's metres, so that a coast, a road or a mountain is written down as it is read off the map. North is -z, and up on the map.

```js
import { createMapWindow } from 'roamwright/math/plane/map-window.js';

const { at, anchor, path, metres } = createMapWindow({ x: 100, y: 40, span: 200 }, { size: 4000, centre: { x: 0, z: 0 } });
at(200, 140); // [0, 0], the middle
metres(5); // 100
```

## Seats, doors or guards at even distances round a hall or a fire

`placesOnArc` of `math/plane/arc-places.js` ([Parts](part.md)). Places at even distances round an arc: the seats of a tier, the doors of a round hall, those who stand about a fire.

```js
import { placesOnArc } from 'roamwright/math/plane/arc-places.js';

const seats = placesOnArc({ count: 14, radius: 11, from: Math.PI, to: 2 * Math.PI }); // fourteen, on the north half
```

**Gives back:** Each `[x, z]`. **Shown by:** [bilkent/data/ff-hall.js](../../examples/bilkent/data/ff-hall.js).

## Tents, trees or people spaced so that none touches another

`circleClearances` of `math/plane/circle-clearances.js` ([Matter and motion](matter.md)). How large the circles round a group of points may be before they meet, for spacing people, trees or tents once as they are laid out.

```js
import { circleClearances } from 'roamwright/math/plane/circle-clearances.js';

const radii = circleClearances([{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 0, z: 7 }], 0.1);
```

**Gives back:** A radius for each centre, in their order. Every pair is compared, so it is for groups of hundreds, not thousands.

## The corners of a block, a lawn or a plaza rounded off

`softCorners` of `math/plane/soft-corners.js` ([Parts](part.md)). An outline with its corners rounded off, as kerbs are laid and worn: a map gives a corner by two or three points, a wheel or a foot goes round it on a curve.

```js
import { softCorners } from 'roamwright/math/plane/soft-corners.js';

const lawn = softCorners([[0, 0], [30, 0], [30, 20], [0, 20]], 3); // its corners now go round over the last 3 m
const island = softCorners([[0, 0], [8, 0], [3, 5]], 0.7); // a traffic island
const pool = softCorners([[0, 0], [5, 0], [6, 0.2], [7, 0.8], [8, 2], [8, 4], [0, 4]], Infinity, { upTo: 0.7 });
const top = softCorners([[0, 0], [2, 0], [2, 1], [0, 1]], 0.05, { bend: 0.05 }); // a table top
```

**Gives back:** The outline, going the same way round. Corners that hardly turn stay as they are. **Shown by:** [bilkent/coffee-house/grounds.js](../../examples/bilkent/coffee-house/grounds.js), [bilkent/coffee-house/inside.js](../../examples/bilkent/coffee-house/inside.js).

## The houses of a street from where its fronts begin and end

`frontageBays` of `math/plane/frontage.js` ([Matter and motion](matter.md)). Street fronts cut into bays: a plan says where each unbroken front begins and ends, and this shares it out among houses as near to a wished breadth as fills it. What each bay is, a house, a store or a yard, is the plan's own.

```js
import { frontageBays } from 'roamwright/math/plane/frontage.js';

frontageBays([-40, -15, -11, 9], 8.5); // three houses, a lane of four metres, two houses
```

**Gives back:** The bays: the middle and breadth of each, where its front begins and ends, and whether it is the first or the last of that. **Shown by:** [bilkent/buildings/center.js](../../examples/bilkent/buildings/center.js).

## The outline a belt, a rope or a cloth pulled tight makes round something

`hullOf` of `math/plane/taut-line.js` ([Matter and motion](matter.md)). A line drawn taut round points in a plane: what a belt, or cloth thrown over someone, first touches.

```js
import { hullOf, reachOut } from 'roamwright/math/plane/taut-line.js';

const line = hullOf([[0, 0], [2, 0.2], [1, 1], [1, 0.4]]);
const far = reachOut(line, [1, 0.5], [1, 0]);
```

## The outline of a mesa, a cliff's edge or a shore that wanders, or a fan of scree, from a few points

`wanderedRing` of `math/plane/drawn-edges.js` ([Parts](part.md)). Lines and rings of a map given the wander of real ones, from a few points and a seed: a shore, a cliff's rim, the outline of a mesa with its buttresses and bays; what fell from them, fanned out below; and a line cut into even steps or an oval into slices. Plain arithmetic with no state, so that a world's data may hold the few points and take the rest from here, the same in a page, a worker and Node.

```js
import { fannedSpots, steppedLine, wanderedLine, wanderedRing } from 'roamwright/math/plane/drawn-edges.js';

const rim = wanderedLine([[0, 0], [60, 10], [90, 60]], { step: 2, reach: 4, seed: 41 });
const mesa = wanderedRing({ x: 40, y: 80, rx: 18, ry: 11, turn: 0.4, seed: 3 });
const scree = fannedSpots({ x: 60, y: 10, turn: 1.2, long: 20, head: 4, foot: 12, seed: 7 });
const posts = steppedLine(rim, 7);
```

**Gives back:** `[x, y]`, not closed. **Shown by:** [bilkent/coffee-house/grounds.js](../../examples/bilkent/coffee-house/grounds.js).

## The place of a door or a chair told from the house it belongs to, however that is turned

`turnedAbout` of `math/plane/turned.js` ([Matter and motion](matter.md)). Places told from another place: a point of a frame turned about a spot of the ground, and the ground read from a spot of its own. Pure and worker-safe.

```js
import { turnedAbout } from 'roamwright/math/plane/turned.js';

const ofHouse = turnedAbout(40, -12, 0.6);
const [x, z] = ofHouse(2, 4); // two metres along its front and four out
```

**Gives back:** Where a point of the frame lies, `[x, z]`. **Shown by:** [bilkent/data/food-terrace.js](../../examples/bilkent/data/food-terrace.js), [bilkent/data/sports-garden.js](../../examples/bilkent/data/sports-garden.js).

## The plan of a maze, whole or in ruins, for hedges or walls

`mazeWalls` of `math/plane/maze.js` ([Matter and motion](matter.md)). The plan of a maze: the walls left standing between the cells of a grid, every cell reached by one way and as many blind ends as the carving leaves; or of its ruin, where time has breached some of them. What the walls are, hedges, courses of stone or ditches, is for whoever builds it.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { mazeWalls } from 'roamwright/math/plane/maze.js';

const hedges = mazeWalls({ cols: 14, rows: 9, cell: 3, random: mulberry32(8) }); // [[x0, z0, x1, z1], ...]
const ruin = mazeWalls({ x0: -20, z0: 5, cols: 12, rows: 6, cell: 5, breach: 0.15, mouth: 0.3, random: mulberry32(8) });
```

**Gives back:** Each wall that stands, one cell long: `[x0, z0, x1, z1]`. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## The plane of a roof that people, rain or birds come down on

`planeThrough` of `math/plane/slopes.js` ([Matter and motion](matter.md)). Slopes over a ground plan, as roofs have them: the plane through three points, and the long thin block that rides a ridge, each in the form that `solidUnder` (motion/solids/sloped-solid.js) takes. Points are `[x, y, z]`, metres.

```js
import { barOver, planeThrough } from 'roamwright/math/plane/slopes.js';

const [a, b, c] = planeThrough([0, 5, 0], [8, 5, 0], [0, 7, 3]); // a roof's slope, up from z = 0
console.log(a * 4 + b * 1.5 + c); // 6, halfway up
const ridge = barOver([0, 7, 3], [8, 7, 3], { half: 0.1, over: 0.07 }); // its ridge tiles
console.log(ridge.points.length);
```

**Gives back:** `[a, b, c]`: its height is a x + b z + c; `null` for one that stands upright.

## The slopes, hips, valleys and ridges of a roof over any outline

`roofOnOutline` of `math/plane/roof-on-outline.js` ([Matter and motion](matter.md)). A hipped roof as a plan: which side of an outline each piece of it drains to, and how far that lies from its eaves. Any outline that does not cross itself, hollow corners, wings and crosses too: at a corner that juts out two slopes meet in a hip, in a hollow one in a valley, over the middle in a ridge. Pure arithmetic, worker-safe.

```js
import { roofOnOutline } from 'roamwright/math/plane/roof-on-outline.js';

const { slopes, ridges } = roofOnOutline([[0, 0], [0, 20], [8, 20], [8, 8], [20, 8], [20, 0]]); // an L
slopes[0]; // { side, points: [[x, z, metres in from the eaves], ...] }; times the slope, how high
```

**Gives back:** Convex pieces, counter-clockwise, which together cover the outline once: a side may have several, all in one plane. A point is `[x, z, in]`, `in` its metres in from the eaves of its side. `flat` is what lies deeper than `deepest`; `ridges` the lines, two such points each, from which it falls to both hands: hips and ridges, and no valley.

## The strips of a grid that lie in one outline and not in another

`cellRuns` of `math/plane/cell-runs.js` ([Parts](part.md)). The ground between two outlines of one place, as rows of unit cells: what a town gained when its wall was moved, a field a river took. Each run is a strip one cell deep, so that a plan laid on a grid can keep those cells for something, or free of it.

```js
import { cellRuns } from 'roamwright/math/plane/cell-runs.js';

const now = [[0, 0], [12, 0], [12, 8], [0, 8]];
const before = [[0, 0], [9, 0], [9, 8], [0, 8]];
const gained = cellRuns({ within: now, without: before, area: [0, 0, 12, 8] });
// [{ x: 10.5, y: 0.5, wide: 3 }, ...], eight of them
```

**Gives back:** The runs, row by row: a run's middle and how many cells it is wide.

## The wall between two rooms of a plan, or the outline of several pieces together

`overlapsOf` of `math/plane/shared-edges.js` ([Matter and motion](matter.md)). Where outlines that lie side by side touch: the wall two rooms share, what is left of an edge once its neighbours are known, the outline round several pieces. Outlines run counter-clockwise seen from above, as `polygon.js` has it, so that two neighbours go along a shared edge opposite ways. Pure arithmetic, worker-safe.

```js
import { outlineRound, overlapsOf } from 'roamwright/math/plane/shared-edges.js';

const left = [[0, 0], [0, 4], [5, 4], [5, 0]],
  right = [[5, 1], [5, 6], [9, 6], [9, 1]];
overlapsOf([left[2], left[3]], right); // [{ from: 0, to: 3, side: 0 }]: metres along the edge
outlineRound([left, right]); // the one or more lines round both
```

**Gives back:** Metres along the edge, in order, and which of the outline's sides it is.

## The walls round a house or a yard from its corners, with a gap for its door

`outlineWalls` of `math/plane/outline-walls.js` ([Matter and motion](matter.md)). The plan of the walls round a house, a yard or a precinct: one stretch from each corner of its outline to the next, and two where a door stands in the middle of a side. What the walls are, courses of stone, planks or thorn, is for whoever builds them.

```js
import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';
import { outlineWalls } from 'roamwright/math/plane/outline-walls.js';

const shed = outlineWalls(rectangleCorners(0, 0, 6, 4, 0.2), { door: 1, gap: 1.4 }); // [{ from: [x, z], to: [x, z], side: 0 }, ...]
const jambs = shed.filter(({ jamb }) => jamb !== undefined); // the two pieces beside its door
```

**Gives back:** Each stretch: the side it stands in and, beside the door, whether it comes before it (0) or after it (1).

## The wings of an outline with many corners, for a roof over each

`wingsOf` of `math/plane/wings.js` ([Matter and motion](matter.md)). The wings of a house: the rectangles its outline is made of, each as long and as broad as goes into it, lying into each other as wings do. A roof hipped over each of them meets the others in valleys. The house may be turned any way. Worker-safe.

```js
import { wingsOf } from 'roamwright/math/plane/wings.js';

export const wings = wingsOf([[0, 0], [0, 20], [8, 20], [8, 8], [24, 8], [24, 0]]); // two: 8 x 20 and 24 x 8, both over the corner
```

**Gives back:** An outline of four corners for each, those that cover most first, turned the way `outline` is after `cleanOutline`.

## Things strewn at random that must not lie on each other

`placesApart` of `math/plane/apart.js` ([Parts](part.md)). Places by chance over a rectangle, none nearer another than it is told: wrecks over a battlefield, tents about a well, trees of an orchard gone wild.

```js
import { mulberry32, placesApart } from 'roamwright';

const places = placesApart({ count: 20, wide: 700, deep: 500, apart: 34, random: mulberry32(7), keeps: (x, z) => Math.hypot(x, z) > 50 });
console.log(places.length); // 20: fewer where there is no room for so many
```

**Gives back:** `[x, z]` of each.

## To find what stands near a place without looking at everything

`cellKey` of `math/plane/cell-key.js` ([Matter and motion](matter.md)). One key for a cell of a grid, for a Map of what stands in each cell (colliders, buckets of points).

```js
import { cellKey } from 'roamwright/math/plane/cell-key.js';

const cells = new Map([[cellKey(3, -2), ['a tree']]]);
const here = cells.get(cellKey(Math.floor(15 / 4), Math.floor(-7 / 4)));
```

**Gives back:** A number for rows from -2048 to 2047, which is quick to look up; text for any farther away.

## To know whether a point lies in a field, how large it is, or its outline drawn in by a metre

`insidePolygon` of `math/plane/polygon.js` ([Matter and motion](matter.md)). Outlines on the ground plan: how large one is, whether a point lies in it, where two lines cross, and the same outline drawn in or out by a distance to each side. For plots, blocks, houses and the storeys that step back above them.

```js
import { insetPolygon, insidePolygon } from 'roamwright/math/plane/polygon.js';

const field = [[0, 0], [0, 20], [30, 20], [30, 0]];
const isInside = insidePolygon(field, 12, 5);
const inner = insetPolygon(field, 1); // told the other way round, it is drawn out
```

**Gives back:** True inside; either on the line itself. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/center/avenue.js](../../examples/bilkent/center/avenue.js).

## To know whether two houses or carts, turned as they stand, overlap

`rectangleCorners` of `math/plane/rectangles.js` ([Matter and motion](matter.md)). Turned rectangles on the ground plan: how far a point is from one, where its corners are, and whether two overlap. For houses, carts and anything else that is placed as a box seen from above.

```js
import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';

const corners = rectangleCorners(4, -2, 8, 6, 0.4); // its middle, its breadth and depth, its turn
```

**Gives back:** The corners as [x, z], in order round it. **Shown by:** [bilkent/planting-places.js](../../examples/bilkent/planting-places.js).

## Triangles between scattered points: a net, a ground, a map

`delaunay` of `math/plane/delaunay.js` ([Matter and motion](matter.md)). A Delaunay triangulation of points in the plane: the triangles whose circumscribed circles hold no other point, which are the best shaped the points allow. Points are added one at a time, each found by walking from the last one's triangle, so points near one another in the list are quick to add.

```js
import { delaunay } from 'roamwright/math/plane/delaunay.js';

const triangles = delaunay([0, 0, 10, 0, 10, 8, 0, 8, 4, 5]); // x and y of each point
```

**Gives back:** Three point numbers a triangle, counter-clockwise.

## Whether a place lies in any of a town's houses, blocks or squares, asked thousands of times

`createOutlineField` of `math/plane/outline-field.js` ([Matter and motion](matter.md)). Which of many outlines a place lies in: the houses of a town, the blocks and squares of a map. Asked of each outline in turn, a town of two hundred houses takes a crowd's planning most of a second; here only those near by are asked.

```js
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';

const over = createOutlineField([[[0, 0], [10, 0], [10, 10], [0, 10]]]);
over(5, 5); // 0: the first of them
over(20, 5); // -1: none
```

**Gives back:** The number of the first outline that the place lies in, -1 for none. **Shown by:** [bilkent/estates/streets.js](../../examples/bilkent/estates/streets.js), [bilkent/green/planting.js](../../examples/bilkent/green/planting.js).

## Inner parts that several share

- `math/plane/map-projection.js`: Places on the globe to metres of a world and back.
