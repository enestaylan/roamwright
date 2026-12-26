// The ready tools that measure: frames, memory, how a page loads and what it compiles, and the checks of what a visitor's browser keeps.
// A line of the table is told of in tool-table.cjs.
'use strict';
const { num, numbers, option, plain } = require('./tool-words.cjs');

const toBoth = (argv, { env }) => ({ argv, base2: env('BASE2') });

const frames = {
  'builds-ab': {
    about: "two builds by turns: the page's own performance test at 3456 x 2234, the least of each view",
    use: '[rounds=3]',
    kind: 'measure',
    second: true,
    long: 3600,
    from: 'build-checks.cjs',
    run: 'runBuildAb',
    take: ([rounds], { env, driver }) => ({ rounds: num(rounds), bases: [driver.BASE, env('BASE2')] }),
  },
  'walk-ride': {
    about: 'the frames a visitor sees walking, riding or flying, each long one with what held it and what the grass uploaded meanwhile',
    use: "[walk | ride | fly] ['x,z' | 'x,z;x,z;...' | here] [quality=high] [address] [hour, 0 to 1]",
    from: 'walk-ride.cjs',
    run: 'runWalkRide',
    take: ([mode, at, quality, address, hour]) => ({ mode, at, quality, address, hour: num(hour) }),
  },
  'map-open': {
    about: 'how long the map holds a frame as it opens, the first time and the second',
    use:
      '<address> ... [--rounds=3] [--wait=2.5] [--limit=33] [--no-fail] [--quality=high] [--width=1920] [--dsf=2] ' +
      '[--trigger=key | button] [--trace=<file>] [--stills=<prefix>] | --phone-script=<file> [--wait=3]',
    second: true,
    from: 'map-open.cjs',
    run: 'runMapOpen',
    take: toBoth,
    passed: Boolean,
  },
  'opening-bench': {
    about: 'the opening view: what a frame costs, and what each stage of its making',
    use: '[quality=high]',
    from: 'build-checks.cjs',
    run: 'runOpeningBench',
    given: { quality: 'high' },
    take: ([quality]) => ({ quality }),
  },
  'frame-parts': {
    about: 'what a frame costs at held points, and which parts of the picture the cost belongs to',
    use: "<address> <'x,z,metres up,yaw,pitch' ... | route> [--layers] [--overdraw] [--whole] [--passes [--every]] [--moving] [--cut=...] [--phone]",
    kind: 'measure',
    from: 'frame-parts.cjs',
    run: 'measureFrameParts',
    // `routes`, the world's: by address, the middle of a flight there, `[x, z]`, for the word `route`
    take: (argv, { env, given }) =>
      require('./frame-parts.cjs').parseFramePartsArgs(argv, {
        routes: given.routes,
        envQuality: env('QUALITY') ?? '',
        envSize: env('SIZE') ?? '',
      }),
  },
  'herd-bench': {
    about: 'what a herd costs a frame; with a second build, both by turns in one browser',
    use: '<address> <build> ... [--rounds=4] [--size=3840x2160] [--quality=high]',
    second: true,
    from: 'herd-bench.cjs',
    run: 'runHerdBench',
    take: (argv, { env }) => ({ argv, other: env('BASE2') }),
  },
  'phone-cost': {
    about: "what a view costs at a phone's size, each quality in turn: frame time, draw calls, triangles, memory of the card",
    use: "<address> ['x,z,metres up,yaw,pitch' ...] [--presets=medium,high] [--stills=<name>]",
    kind: 'measure',
    from: 'frame-bench.cjs',
    run: 'runPhoneCost',
    take(words) {
      const [address, ...points] = plain(words);
      return { address, points: points.map(numbers), presets: option(words, 'presets')?.split(','), stills: option(words, 'stills') };
    },
    given: { address: '', presets: ['medium', 'high'], stills: '' },
  },
  'places-ab': {
    about: 'what a frame costs at held places in two builds, turn by turn, the least of all rounds',
    use: "<address> <quality> <w,h,ratio> <rounds> '<x,z,metres up,yaw,pitch>' ...",
    kind: 'measure',
    second: true,
    long: 1800,
    from: 'places-ab.cjs',
    run: 'runPlacesAB',
    take: ([address, quality, size, rounds, ...places], { env }) => ({
      address,
      quality,
      size: numbers(size),
      rounds: num(rounds),
      places: places.map(numbers),
      base2: env('BASE2'),
    }),
  },
  'preset-parts': {
    about: 'which figure of a quality costs what at a point: each of High is set to that of Medium in turn',
    use: "<address> '<x,z,metres up,yaw,pitch>'",
    kind: 'measure',
    from: 'frame-bench.cjs',
    run: 'runPresetParts',
    take: ([address, point]) => ({ address, point: numbers(point) }),
  },
  'tree-bench': {
    about: 'what a dense wood of one kind of tree costs a frame',
    use: '<name> [kind=1] [quality=high]',
    kind: 'measure',
    from: 'tree-inspect.cjs',
    run: 'runTreeBench',
  },
  'speed-guard': {
    about:
      'how fast fixed views are, how long each place takes to load and what it holds, written for speed-verdict (speed-guard.sh does both)',
    use: '[commit] [rounds=3]',
    from: 'speed-guard.cjs',
    run: 'runSpeedGuard',
    given: { commit: '', rounds: 3 },
    // `addresses`, the world's: `[{ name, memory, view }]`, or what finds them, `driver => addresses`
    take: async ([commit, rounds], { given, driver }) => ({
      commit,
      rounds: num(rounds),
      addresses: typeof given.addresses === 'function' ? await given.addresses(driver) : given.addresses,
    }),
  },
  uncapped: {
    about: "the page's own loop with the limit of the display off: frames a second, presentation included",
    use: '[pixels to a point]',
    from: 'frame-bench.cjs',
    run: 'runUncapped',
    take: ([dsf]) => ({ dsfs: dsf && [Number(dsf)] }),
  },
};

const loading = {
  'arrival-probe': {
    about: 'frame times and the work of the processor as a visitor arrives, by address or by a jump on the map',
    use: '[--rounds=3] [--fresh] [--stills] [--stills-only] [--quality=high] <address | from->to> ... | --phone-script <file> [--jump <address>]',
    second: true,
    from: 'arrival-probe.cjs',
    run: 'runArrivalProbe',
    take: toBoth,
  },
  'arrival-held': {
    about: 'the long frames after a place is entered, each with the pipelines first drawn in it and the script that held it',
    use:
      '<address> [--rounds=3] [--over=30] [--watch=6] [--quality=high] [--fresh[=n]] [--draws[=all]] [--marks=1] [--groups=1] ' +
      '[--culled=<group>] [--trace=<file>]',
    from: 'arrival-held.cjs',
    run: 'runArrivalHeld',
  },
  'loading-gaps': {
    about:
      'whether a visitor who waits always sees the loading bar with its words, by the title, by an address and by the ways a world names',
    use:
      '[<address> ...] [--phone] [--gate] [--only=a,b] [--part=1/4] [--back] [--tries=1] [--at-once=2] [--max-gap=300] [--fps=2] ' +
      '[--require-step] [--sample=8 --seed=<word> [--reached=a,b]] [--prefix=desk] [--stills=<dir>] [--json=<file>] [--phone-script=<file>]',
    kind: 'look',
    long: 1800,
    // `arrivals`, `slowest` and `waiting`, the world's: its own ways in, those that take longest, and what its wiki says at first
    from: 'loading-gaps.cjs',
    run: 'runLoadingGaps',
    take: argv => ({ argv }),
    passed: Boolean,
  },
  'cold-set': {
    about: "a scene's set fetched for the first time over a slow line",
    use: '<address> <fast4g | slow4g | none> <set> ...',
    from: 'load-audit.cjs',
    run: 'runColdSetFetch',
  },
  'first-draws': {
    about: 'what the card is first asked to draw after entry that nothing drew before, beside how long each frame took',
    use: '[address] [seconds after entry=4] [--fresh] [--screen=WxH] [--all-pairs] [--finish] [--profile] [--trace] [--outputs]',
    from: 'first-draws.cjs',
    run: 'runFirstDraws',
  },
  'late-compiles': {
    about: 'the programs linked while the page draws, and those made ready before, on a first visit and the next',
    use: "[address] ['<script>'] [seconds=6]",
    from: 'shader-arrival.cjs',
    run: 'runLateCompiles',
    take: ([address, script, seconds]) => ({ address, script, seconds: num(seconds) }),
  },
  'quiet-bench': {
    about: 'on a quiet machine: loads, memory and fixed views of the given places; with --visit, the memory a visit leaves behind',
    use: '[--quality=high | medium] [--memory-only] [--visit]',
    from: 'quiet-bench.cjs',
    run: 'runQuietBench',
  },
  'load-diag': {
    about: 'how a load went, told even when the land never stood',
    use: '[address] [seconds to wait=90] [quality=high]',
    from: 'load-audit.cjs',
    run: 'runLoadDiag',
    take: ([address, waitSeconds, quality]) => ({ address, waitSeconds: num(waitSeconds), quality }),
  },
  'load-twice': {
    about: 'an address loaded twice in one browser, so that the second finds what the first kept, and the times of both',
    use: '<address> ...',
    from: 'build-checks.cjs',
    run: 'runLoadTwice',
    take: argv => argv,
  },
  'page-open': {
    about: 'how long a page round the world takes to open, cold and warm',
    use: '<rounds> <address> ... [--stills] [--phone | --width=1920] | --phone-script <file>',
    second: true,
    from: 'page-open.cjs',
    run: 'runPageOpen',
    take: toBoth,
  },
  programs: {
    about: 'every program a first visit links: in which step, what draws with it, and what keeps it from being the same as another',
    use: '[address] [lines of twins=14] [seconds=4] [--full] [--fresh=<n>] [--parallel] [--eager[=<ms>]]',
    kind: 'look',
    from: 'program-census.cjs',
    run: 'runProgramCensus',
    take: (argv, { env }) => ({ argv, envFull: !!env('FULL') }),
  },
  ready: {
    about: 'how long a visitor waits, from the button of the title and from an address, and the longest gaps between frames after it',
    use: '<rounds> <address> ... [--button=<id>] [--fresh] [--parallel] [--stills]',
    second: true,
    from: 'load-audit.cjs',
    run: 'runReady',
    take: (argv, { env }) => ({ argv, base2: env('BASE2'), quality: env('QUALITY') }),
  },
  'shader-compile': {
    about: 'whether every program of a place links: as a desk and as a phone, at each quality, in each variant its meshes ask for',
    use: '[address ...] [--every]',
    kind: 'look',
    from: 'shader-compile.cjs',
    run: 'runShaderCompile',
    take: words => ({ addresses: plain(words).length ? plain(words) : undefined, every: words.includes('--every') }),
    passed: Boolean,
  },
  'shader-arrival': {
    about: 'the programs linked, and those missed at the first draw, on first and later visits to the published page',
    use: '[rounds=3] [seconds=10] [place ...]',
    second: true,
    from: 'shader-arrival.cjs',
    run: 'runShaderArrival',
    // `cities`, the world's: the places looked at when none is named, or what finds them, `driver => places`
    take: async ([rounds, seconds, ...places], { env, given, driver }) => ({
      rounds: num(rounds),
      seconds: num(seconds),
      cities: places.length ? places : typeof given.cities === 'function' ? await given.cities(driver) : given.cities,
      base2: env('BASE2'),
    }),
  },
  'shape-times': {
    about: 'how long the ground takes to shape on a first visit',
    use: '<rounds> <address> ...',
    from: 'load-audit.cjs',
    run: 'runShapeTiming',
  },
};

const processor = {
  'inclusive-profile': {
    about: "start-up on the page's own thread: the time inside each function whose name fits, and the functions with the most of their own",
    use: "[address] ['<pattern>'] [rounds=1]",
    from: 'cpu-profile.cjs',
    run: 'runInclusiveProfile',
    take: ([address, pattern, rounds]) => ({ address, pattern: pattern && new RegExp(pattern), rounds: num(rounds) }),
  },
  'jump-profile': {
    about: 'the busiest stretches after a sudden change, or after an arrival',
    use: "<address> <'<script>' | arrive> [seconds] [stretches]",
    from: 'cpu-profile.cjs',
    run: 'runJumpProfile',
  },
  'startup-profile': {
    about: 'the functions with the most time of their own as the page starts, and those under a caller',
    use: '[url] [caller]',
    from: 'cpu-profile.cjs',
    run: 'runStartupProfile',
    take: ([url, under]) => ({ url, under }),
  },
};

const memory = {
  heap: {
    about: 'the memory of the objects a page holds after its start, several times in new pages',
    use: '[address] [runs=4] [seconds=5,15]',
    from: 'memory-audit.cjs',
    run: 'runHeapRuns',
    given: { address: '', runs: 4, seconds: [5, 15] },
    take: ([address, runs, seconds]) => ({ address, runs: num(runs), seconds: numbers(seconds) }),
  },
  'heap-who': {
    about: 'which functions made the objects a page still holds after its start',
    use: '[address] [seconds in the world=8] [lines=25]',
    from: 'memory-audit.cjs',
    run: 'runHeapWho',
    given: { address: '', waitSeconds: 8, top: 25 },
    take: ([address, waitSeconds, top]) => ({ address, waitSeconds: num(waitSeconds), top: num(top) }),
  },
  'held-arrays': {
    about: 'the arrays of 64 KB and more still alive after the start, by who made them',
    use: '[address] [seconds in the world=3]',
    from: 'memory-audit.cjs',
    run: 'runHeldArrays',
    take: ([address, seconds]) => ({ address, seconds: num(seconds) }),
  },
  'worker-memory': {
    about: 'the memory each worker holds while a page starts, every tenth of a second',
    use: '[address] [quality=high]',
    from: 'memory-audit.cjs',
    run: 'runWorkerMemory',
    given: { address: '', quality: 'high' },
    take: ([address, quality]) => ({ address, quality }),
  },
};

// These want the published page, and the last three two builds of it, as each file says.
const kept = {
  'bake-publish': {
    about: 'whether the ground a browser kept outlives a new build, and is made again when it must be',
    use: '<folder of the builds> <rounds> <old-A> <old-B> <new-A> <new-B> <new-C>',
    from: 'bake-publish.cjs',
    run: 'runBakePublishCheck',
  },
  'build-fresh': {
    about: 'an open page when a newer build goes out: it stays where the visitor is, and tells them once',
    use: '',
    kind: 'look',
    from: 'build-freshness.cjs',
    run: 'runFreshnessCheck',
    take: () => ({}),
  },
  'build-renew': {
    about: 'a page that is behind renews itself where the visitor stands',
    use: '',
    kind: 'look',
    from: 'build-freshness.cjs',
    run: 'runRenewalCheck',
    take: () => ({}),
  },
  'service-worker': {
    about: 'the service worker takes the page over, answers a second visit from its store, and opens the page with no network',
    use: '',
    kind: 'look',
    from: 'service-worker-check.cjs',
    run: 'runServiceWorkerCheck',
    take: () => ({}),
  },
  'service-worker-sets': {
    about: 'a set played once opens with no network, one never played does not, and a new build keeps that so',
    use: '',
    kind: 'look',
    from: 'service-worker-check.cjs',
    run: 'runServiceWorkerSetsCheck',
    take: () => ({}),
  },
};

// Two files compared, with no browser. `--say=<command>` is what the reader is told keeps a new baseline.
const compared = (from, run) => ({
  use: '<measured.yaml> <baseline.yaml> [keep | --strict] [--say=<command that keeps a new baseline>]',
  kind: 'files',
  from,
  run,
  take(words) {
    const [measuredPath, baselinePath, mode = ''] = words.filter(word => !word.startsWith('--say='));
    if (!measuredPath || !baselinePath) throw new Error('name the measured file and the baseline');
    return { measuredPath, baselinePath, mode, updateCmd: option(words, 'say') };
  },
  tell: ({ lines }) => lines.forEach(line => console.log(line)),
  passed: ({ exitCode }) => exitCode === 0,
});
const verdicts = {
  'speed-verdict': {
    about: 'a measurement of speed-guard held to its floor and its baseline',
    ...compared('speed-guard.cjs', 'compareSpeedGuardFiles'),
  },
  'look-verdict': {
    about: 'the figures of look-guard held to their limits and their baseline',
    ...compared('look-guard.cjs', 'compareLookFiles'),
  },
};

/** @type {Record<string, import('./tool-table.cjs').ToolLine>} */
module.exports = { ...frames, ...loading, ...processor, ...memory, ...kept, ...verdicts };
