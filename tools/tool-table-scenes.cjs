// The ready tools for films: stills, strips, walks through them and what a beat of one costs. A line of the table is told of in
// tool-table.cjs. `routeFor` is the world's: from a scene `{ id, space, group }` to the address it is raised from; without it a scene is
// raised from where the title leads.
'use strict';
const { num, option, plain } = require('./tool-words.cjs');

const routed = (argv, { driver }) => ({ argv, routeFor: driver.routeForScene });
const passed = ok => !!ok;

/** @type {Record<string, import('./tool-table.cjs').ToolLine>} */
module.exports = {
  'beasts-near': {
    about: 'the animals of the world close by, from the height of the eye: side, front and three-quarter',
    use: '[kind ...] [--scene <id> --at <seconds>] [--hour=0.42] [--prefix=beasts-near] [--sheet] [--list]',
    kind: 'look',
    from: 'beasts-near.cjs',
    run: 'runBeastsNear',
    given: { catalog: {} },
    // `catalog` and `defaultKinds`, the world's: where each of its kinds lives
    take: (argv, { driver }) => ({ argv, routeForScene: driver.routeForScene }),
  },
  'face-light': {
    about: 'how well the faces of a film are read: each beside the brightness of its ground, by numbers, with a few stills',
    use: '[--moments=10] [--stills=3] <id> ...',
    kind: 'look',
    from: 'face-light.cjs',
    run: 'runFaceLight',
    take: (words, { driver }) => ({
      ids: plain(words),
      moments: num(option(words, 'moments')),
      stills: num(option(words, 'stills')),
      routeFor: driver.routeForScene,
    }),
    passed,
  },
  'lens-scan': {
    about: 'what stands before the camera in a film: ropes, walls, ground, shoulders; with --beside the same on a second build first',
    use: "[--part=1/3] [--only=id,id] [--step=0.1] [--times=1] [--why] [--beside] | --stills='[{ film, t, label }]' [--sheet=lens-sheet.jpg]",
    kind: 'look',
    second: true,
    from: 'lens-scan.cjs',
    run: 'runLensLook',
    take: (argv, { driver, env }) => ({ argv, routeFor: driver.routeForScene, base2: env('BASE2') }),
  },
  'motion-lab': {
    about: 'how a figure moves, step by step on open ground: walks, runs, gifts, blows, poses, a horse',
    use: "<scenario | '{ cast, steps, dur, view }'> ... [--trace] | --list",
    kind: 'look',
    from: 'motion-lab.cjs',
    run: 'runLab',
    // `primary`, `partner`, `rider` and what they hand over, and the `stage` they stand on, are the world's
    take: argv => ({ argv }),
    passed: status => !status,
  },
  scene: {
    about: 'stills of one scene at given seconds',
    use: '<address> <id or words of its title> <second> ...',
    kind: 'look',
    from: 'scene-run.cjs',
    run: 'captureSceneStills',
    take: ([address, id, ...times]) => ({ address, id, times }),
  },
  'scene-batch': {
    about: 'many scenes, each at its beats: stills, a sheet, what the page said',
    use: '[--fast] [--sheet[=<name.jpg>]] [--stills] [--phone | --upright | --hud] <id[:t1,t2,...]> ...',
    kind: 'look',
    from: 'scene-batch.cjs',
    run: 'runSceneBatch',
    take: routed,
    passed,
  },
  'scene-bench': {
    about: 'what the frame costs at beats of scenes, at 3840 x 2160, each frame waited for',
    use: '<id:t1,t2> ...',
    kind: 'measure',
    from: 'scene-bench.cjs',
    run: 'runSceneBench',
    take: routed,
  },
  'scene-cost': {
    about: 'the same, and what each part of the picture costs there, one part hidden at a time',
    use: '<id:t1,t2> ...',
    kind: 'measure',
    from: 'scene-bench.cjs',
    run: 'runSceneBench',
    given: { includeCosts: true },
    take: routed,
  },
  'scene-cpu': {
    about: "where the script's time goes at a moment of a scene, function by function",
    use: '<id> [second=20] [quality=high]',
    from: 'scene-bench.cjs',
    run: 'runSceneCpu',
    given: { at: 20, quality: 'high' },
    take: ([id, at, quality]) => ({ id, at: num(at), quality }),
  },
  'scene-shadow': {
    about: 'the half-width of the shadow map of the sun, each second of a scene',
    use: '<address> <id> [seconds=40]',
    kind: 'look',
    from: 'scene-run.cjs',
    run: 'measureSceneShadow',
    given: { seconds: 40 },
    take: ([address, id, seconds]) => ({ address, id, seconds: num(seconds) }),
  },
  'scene-watch': {
    about: 'scenes from their first second to their last, a strip of stills each',
    use: '[--fast] [--step=2] [--cols=4] [--from=<s>] [--to=<s>] [--group=<n>] [--part=1/3] [--repeat=2] [id ...]',
    kind: 'look',
    from: 'scene-run.cjs',
    run: 'watchScenes',
    take: routed,
    passed,
  },
  'set-cost': {
    about: 'which story sets hold a frame as they are raised; it fails when one does for longer than the limit (40 ms)',
    use: '[address,...] [id,id,...] [--spaces=id,...] [--own=id,...] [--order=reverse | <seed>] [--compare=<address>:id,...]',
    kind: 'measure',
    from: 'set-cost.cjs',
    run: 'runSetCost',
    passed,
  },
  strip: {
    about: 'a scene as motion: stills at even steps on one sheet',
    use: '<address> <id or words of its title> <from s> <to s> <step s> [columns=4]',
    kind: 'look',
    from: 'stills.cjs',
    run: 'captureStrip',
    take: ([address, id, from, to, step, columns]) => ({ address, id, from, to, step, columns }),
  },
  'scrub-clear': {
    about: 'whether a bush of the ground cover leaves the clearing of a scene; it fails when one stands',
    use: '[land]',
    kind: 'look',
    from: 'scrub-clear.cjs',
    run: 'runScrubClear',
    passed: result => result.passed,
  },
  'travel-free': {
    about: 'whether a visitor who only walks or flies loads no scene, and one who steps onto a marker does',
    use: '[markers to stand near=6]',
    kind: 'look',
    from: 'travel-free.cjs',
    run: 'runTravelFree',
    take: ([markers]) => ({ maxMarkers: num(markers) }),
    passed,
  },
};
