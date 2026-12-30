// The ready tools that look: stills, sheets and strips of a page, and checks that read it and time nothing. A line of the table is told
// of in tool-table.cjs.
'use strict';
const { num, numbers, option, plain } = require('./tool-words.cjs');

/** @type {Record<string, import('./tool-table.cjs').ToolLine>} */
module.exports = {
  ab: {
    about: 'the same frame drawn two ways: a still of each, how many pixels differ and the largest difference',
    use: "<name> '<script that sets the view>' '<script that switches the setting>' [address] [--quality=high] [--hour=0.5] ['--cut=<what the shader holds>|<where>|<GLSL with CUT>' ...]",
    kind: 'look',
    from: 'look-compare.cjs',
    run: 'runAB',
    given: { address: '', quality: 'high', hour: '' },
    take(words, { env }) {
      const [name, view, change, address] = words.filter(word => !/^--(?:cut|quality|hour)=/.test(word));
      return {
        name,
        view,
        change,
        address,
        cuts: words.filter(word => word.startsWith('--cut=')).map(word => word.slice(6).split('|')),
        quality: option(words, 'quality') ?? env('QUALITY'),
        hour: option(words, 'hour') ?? env('HOUR'),
      };
    },
  },
  'arrival-card': {
    about: 'enters from the title and follows the card of the place: where the visitor came down, and its name every quarter of a second',
    use: '[button] [seconds=9]',
    kind: 'look',
    from: 'arrival-card.cjs',
    run: 'followArrivalCard',
    take: ([button, seconds]) => ({ button, seconds: num(seconds) }),
  },
  bearer: {
    about: 'the standard-bearer of a troop at a beat of a scene, from several sides',
    use: '<address> <scene> <second> <name> [which] [hour] [views] [still]',
    kind: 'look',
    from: 'scene-detail.cjs',
    run: 'runBearerLook',
  },
  'beast-hash': {
    about: 'hashes of every body of a cast, animals and mounts too',
    use: '<address> <scene> [second]',
    kind: 'look',
    from: 'geometry-hash.cjs',
    run: 'runBeastHash',
  },
  'crowd-hash': {
    about: 'hashes of what the crowds draw',
    use: '<address> [scene] [second]',
    kind: 'look',
    from: 'geometry-hash.cjs',
    run: 'runCrowdHash',
  },
  'crowd-look': {
    about: 'a crowd from walking height; with frames, a burst of them as they come by',
    use: '<name> <address> <kind> <member | company> <hour> [metres] [width] [height] [fov] [frames] [gap]',
    kind: 'look',
    from: 'figure-inspect.cjs',
    run: 'runCrowdLook',
  },
  eval: {
    about: 'runs a script in the page once the world is entered, the view held still, and prints what it gives',
    use: "'<script>' [address] [quality=high] [pixels to a point=2]",
    kind: 'look',
    from: 'stills.cjs',
    run: 'evalInPage',
    given: { address: '', quality: 'high', dsf: 2 },
    take: ([script, address, quality, dsf]) => ({ script, address, quality, dsf }),
  },
  'figure-hash': {
    about: 'hashes of the near and the far bodies of a cast',
    use: '<address> <scene> [second]',
    kind: 'look',
    from: 'geometry-hash.cjs',
    run: 'runFigureHash',
  },
  rooms: {
    about: 'the rooms behind the doors, each by day and by night, opened by its own address',
    use: "<prefix> [width=932] [height=430] [quality=medium] ['<room>,<room>'] ['<hour>,<hour>', 0 to 1]",
    kind: 'look',
    from: 'room-stills.cjs',
    run: 'runRoomStills',
    // `listRooms` and `folder`, the world's: what finds every room in the page, and what stands before a room's id in its address
    take: ([prefix, width, height, quality, rooms, hours]) => ({
      prefix,
      width: num(width),
      height: num(height),
      quality,
      rooms: rooms?.split(',').filter(Boolean),
      hours,
    }),
  },
  'sound-levels': {
    about: "how loud the engine's voices and beds are, each alone, from its source modules with no build",
    use: `'[{"voice":"low","strength":2.2,"metres":60},{"bed":"wind","level":0.03}]' [takes=6]`,
    kind: 'look',
    from: 'sound-levels.cjs',
    run: 'runSoundLevels',
    take: ([sounds, takes]) => ({ sounds: sounds && JSON.parse(sounds), takes: num(takes) }),
  },
  lab: {
    about:
      'one thing alone on a page of its own (a person, a ship, a tree; the page things.html here draws furniture by its names), from the source modules with no build',
    use: "<page> <name> [width height] '<query>' ... | '[{ n, ... }]' | @<shots.json> [--engine=<path of another engine, from the page>]",
    kind: 'look',
    from: 'lab-stills.cjs',
    run: 'runLabStills',
    // `folder` and `pages`, the world's: where the pages lie, and the size and the chance each is laid out for
    take: words => require('./lab-stills.cjs').parseLabWords(words),
  },
  'fly-at': {
    about: "flies the page's own visitor at solids from all sides, and says where each flight ended",
    use: "'<json: { address: [[name, x, y, z], ...], ... }>' [folder for the stills]",
    kind: 'look',
    from: 'fly-at.cjs',
    run: 'runFlyAt',
    take: ([places, folder]) => ({ places: JSON.parse(places), folder }),
  },
  'gl-watch': {
    about: 'where the page asks WebGL about a program that is gone',
    use: '[address] [ms after entering=8000]',
    kind: 'look',
    from: 'load-audit.cjs',
    run: 'runGlWatch',
    take: ([address, waitMs]) => ({ address, waitMs: num(waitMs) }),
  },
  'ground-cover-strip': {
    about: 'the ground cover close to the camera, a tenth of a second between frames, to judge how it sways',
    use: '<name> <address> <x,z> [hour=0.5] [gust=0|1] [frames=8] [metres over the ground=0.7]',
    kind: 'look',
    from: 'ground-cover-strip.cjs',
    run: 'captureCoverStrip',
    take([name, address, at, ...rest]) {
      const [hour, gust, stills, height] = rest.map(num);
      return { name, address, at: numbers(at), hour, gust, stills, height };
    },
  },
  'ground-hash': {
    about: 'hashes of the ground as it was baked, with workers',
    use: '[address ...]',
    kind: 'look',
    from: 'geometry-hash.cjs',
    run: 'runGroundHash',
  },
  hand: {
    about: 'the hand of one of a cast close up, at a beat of a scene',
    use: '<address> <scene> <second> <actor> <name> [views] [hour] [metres] [eased] [hand]',
    kind: 'look',
    from: 'scene-detail.cjs',
    run: 'runHandLook',
  },
  heads: {
    about: 'the heads of named people on one sheet',
    use: '<name> <address> <id,id> <time> <distance> <angle> [where] [script] [options]',
    kind: 'look',
    from: 'figure-inspect.cjs',
    run: 'runHeadSheet',
  },
  'herd-walk': {
    about: 'a beast of a herd filmed frame by frame as it walks, and a sheet of them; with a second build, both',
    use: '<name> <address> <build> [--frames=60] [--metres=6] [--after=0.4] [--every=1] [--columns=4]',
    kind: 'look',
    from: 'herd-walk.cjs',
    run: 'runHerdWalk',
    second: true,
    take: (argv, { env }) => ({ argv, other: env('BASE2') }),
  },
  'image-diff': {
    about: 'two saved stills by their pixels; it fails when they differ',
    use: '<first.jpg> <second.jpg>',
    kind: 'look',
    from: 'look-compare.cjs',
    run: 'runImageDiff',
    passed: ({ differ }) => !differ,
  },
  'natural-forms': {
    about:
      'what looks geometric near the visitor, by the thing it belongs to, the worst first: unworn edges, few-sided rounds, facets, kinks',
    use: "['<address>;<address>'] [--hour=0.4] [--name=natural-forms]",
    kind: 'look',
    from: 'natural-forms.cjs',
    run: 'runNaturalForms',
    take: words => ({ addresses: plain(words)[0]?.split(';'), hour: num(option(words, 'hour')), name: option(words, 'name') }),
  },
  'person-look': {
    about: 'one of the people where they live: front, three quarters, side, back and face',
    use: '<name> <id> [hour=0.4] [width=1400] [height=1000] [address]',
    kind: 'look',
    from: 'figure-inspect.cjs',
    run: 'runPersonLook',
  },
  phone: {
    about: "one still of the page at a phone's size, after a script or some taps",
    use: "<name> ['<script>'] [address] [upright: 1] ['x,y;x,y' taps]",
    kind: 'look',
    from: 'stills.cjs',
    run: 'emulatePhone',
    take: ([name, script, address, upright, taps]) => ({ name, script, address, upright: !!upright, taps }),
  },
  'quarter-same': {
    about: 'whether the near quarter of a town comes out the same whatever the machine; it fails when it does not',
    use: '<name> <address> [runs: cores[xthrottle][wseconds],...] [quality] [ahead]',
    from: 'quarter-same.cjs',
    run: 'runQuarterSame',
    kind: 'counts',
    take: ([name, address, runs, quality, ahead]) => ({
      name,
      address,
      runs: runs && require('./quarter-same.cjs').parseRuns(runs),
      quality,
      ahead: num(ahead),
    }),
    passed: same => same,
  },
  'rooms-in-solids': {
    about: 'the large solids that can be entered from outside where nothing should be',
    use: '<address,address,...>',
    kind: 'look',
    from: 'rooms-in-solids.cjs',
    run: 'listRoomsInSolids',
    take: ([addresses]) => ({ addresses: addresses?.split(',') }),
  },
  seat: {
    about: 'those who sit at a beat of a scene, the seat and both feet in the picture, and what each was given to sit on',
    use: '<address> <scene> <second> <actor,actor> <name> [views=side,front,quarter] [hour] [metres=2.6]',
    kind: 'look',
    from: 'scene-detail.cjs',
    run: 'runSeatLook',
  },
  shot: {
    about: 'one still of a place',
    use: "<name> [address] [width=1728] [height=1117] ['<script that runs in the page first>']",
    kind: 'look',
    from: 'stills.cjs',
    run: 'takeShot',
    take: ([name, address, width, height, script]) => ({ name, address, width, height, script }),
  },
  steady: {
    about: 'whether a view holds still: the pixels of a rectangle that flicker, shimmer or crawl',
    use: "<address> '<script that sets the view>' '<x0,y0,x1,y1 as shares of the picture>' [frames=6] [still | drift] [name of the map]",
    from: 'look-compare.cjs',
    run: 'runSteady',
    kind: 'counts',
    take: ([address, view, rect, frames, still, mapName]) => ({
      address,
      view,
      rect,
      frames: num(frames),
      still: still === 'still',
      mapName,
    }),
  },
  sweep: {
    about: 'a land near, at middle distance and far, to the four quarters and toward the sun, on one sheet',
    use: '[address] [--at=x,z] [--hour=0.5] [--name=sweep.jpg] [--stands=ground,low,high,top] [--sample=<kind> --turn=<n>]',
    kind: 'look',
    from: 'stills.cjs',
    run: 'sweepLand',
    // `samplePoint(page, { sample, turn, address })` is the world's: a point of that kind on the land the address opens, `{ x, z }`
    take(words, { given }) {
      const { SWEEP_STANDS } = require('./stills.cjs'),
        address = words.find(word => !word.startsWith('--')) || '',
        sample = option(words, 'sample'),
        turn = option(words, 'turn') || undefined,
        asked = option(words, 'stands'),
        stands = asked && SWEEP_STANDS.filter(({ name }) => asked.split(',').includes(name));
      if (stands && !stands.length) throw new Error(`--stands=${asked} names none of ${SWEEP_STANDS.map(({ name }) => name).join(', ')}`);
      if (sample && !given.samplePoint) throw new Error('this world names no samplePoint for sweep: stand it with --at=x,z');
      const sampled = async page => {
        const point = await given.samplePoint(page, { sample, turn, address });
        if (!point) throw new Error(`the land ${address || 'the title opens'} has no ${sample} point to sweep`);
        console.log(`sweep: ${sample} point (${Math.round(point.x)}, ${Math.round(point.z)}) of turn ${turn ?? 'today'}`);
        return [point.x, point.z];
      };
      return {
        address,
        at: sample ? sampled : option(words, 'at'),
        hour: option(words, 'hour'),
        sheetName: option(words, 'name'),
        stands: stands || undefined,
      };
    },
  },
  'title-idle': {
    about: 'opens the page and touches nothing: does the title enter the world by itself?',
    use: '',
    kind: 'look',
    from: 'build-checks.cjs',
    run: 'runTitleIdle',
    take: () => ({}),
  },
  'tree-look': {
    about: 'the nearest tree of a kind, from the eye, above, at middle distance and far',
    use: '<name> [kind=1] [x,z] [hour=0.42] [width] [height]',
    kind: 'look',
    from: 'tree-inspect.cjs',
    run: 'runTreeLook',
  },
  views: {
    about: 'several stills of one land from cameras set by hand',
    use: "<name> <address> <width> <height> '<json: [{ n, p: [x, y, z], at: [x, y, z], t: hour, g: true for metres over the ground, go: [x, z] }]>' ['<json storage>']",
    kind: 'look',
    from: 'stills.cjs',
    run: 'captureViews',
    take: ([prefix, address, width, height, views, storage]) => ({
      prefix,
      address,
      width,
      height,
      views: JSON.parse(views),
      storage: storage && JSON.parse(storage),
    }),
  },
  viewport: {
    about: 'the picture, its targets and the panels after the window changes size, and the quality a small screen is fitted to',
    use: '',
    kind: 'look',
    from: 'viewport-check.cjs',
    run: 'runViewportCheck',
    take: () => ({}),
  },
  visitor: {
    about:
      'the lands as one who comes by chance sees them: stands drawn at random, by day, dusk, night and rain, on one sheet; or one held, to see what moves',
    use: "[--seed=1] [--lands=a,b] [--each=2] [--only=3,7] [--name=visitor] | '--at=[{ land, x, z, up, yaw, pitch, hour, rain }]' [--still=120]",
    kind: 'look',
    second: true,
    long: 1500,
    from: 'visitor.cjs',
    run: 'runVisitor',
    // `routes`, the world's: the address each of its lands is opened at
    take: (argv, { env }) => ({ argv, base2: env('BASE2') }),
    passed: Boolean,
  },
  'warm-light': {
    about: 'the warm light in night stills: lanterns, fires and lit windows',
    use: '<still.jpg> ...',
    kind: 'look',
    from: 'warm-light.cjs',
    run: 'runWarmLight',
  },
  'world-tour': {
    about: 'every place, room and film the world names for it in one run, to catch what breaks only somewhere (long)',
    use: '',
    kind: 'counts',
    from: 'world-tour.cjs',
    run: 'runWorldTour',
    take: () => ({}),
  },
};
