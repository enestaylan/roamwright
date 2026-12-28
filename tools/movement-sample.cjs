// Reads the bodies in view of a running page, one frame at a time, for movement-check.cjs to judge. Runs in the page (look-run.cjs
// puts it there) on the page contract's own handles: actors with their bones, crowds with their members' places, the space's
// ground and the camera. It changes nothing.
'use strict';

/** The joints of a figure that are read, by the names of its bones. */
const JOINTS = ['pelvis', 'chest', 'head', ...['arm', 'fore', 'hand', 'leg', 'shin', 'foot', 'toes'].flatMap(n => [n + 'L', n + 'R'])]; // prettier-ignore
const FEET = ['footL', 'footR', 'toesL', 'toesR'];

/**
 * How far bodies are read, in metres; from how many pixels tall one farther off than that still fills a picture taken through a long
 * lens (`seen`); and when the camera has cut rather than moved.
 */
const SAMPLE = Object.freeze({ gaze: 0.1, far: 90, seen: 24, crowdNear: 25, crowdMost: 60, cutMove: 1.5, cutTurn: 0.26 });

/** Whether something is the skeleton of an animal on four legs. */
const isRig = rig => rig?.legs?.length === 4 && rig.bones?.length > 0 && rig.legs[0].fx !== undefined;

/** Poses in which a body is off its feet. */
const DOWN = new Set(
  'dead lie prone supine sit sittalk crouch kneel cower slump fold wounded bound rest perch crawl climb swim fly skim suspended crucified'.split(' '), // prettier-ignore
);

/**
 * Makes a reader of the page's bodies.
 *
 * @param {object} app The page contract (`actors` or `actorList`, `crowds`, `space`, `camera`, `director`).
 * @param {object} [options]
 * @param {() => ([number, number, number, number] | null)} [options.caption] The shown caption's box in pixels.
 * @param {{ width: number, height: number }} [options.screen] The picture's size in pixels.
 * @param {string[]} [options.down] More pose names in which a body is off its feet.
 * @returns {(t: number, dt: number) => object} One frame for `createMovementJudge`.
 */
function createMovementSampler(app, { caption = () => null, screen = { width: innerWidth, height: innerHeight }, down = [] } = {}) {
  const off = new Set([...DOWN, ...down]),
    { camera } = app,
    eye = [0, 0, 0],
    view = [0, 0, 0],
    heights = new Map(); // what height each body was last held at
  let started = false;

  const placeOf = bone => {
    const e = bone.matrixWorld.elements;
    return [e[12], e[13], e[14]];
  };

  // Where a point falls on the screen, `[x, y, metres ahead]`.
  function onScreen([x, y, z]) {
    const v = camera.matrixWorldInverse.elements,
      p = camera.projectionMatrix.elements,
      cx = v[0] * x + v[4] * y + v[8] * z + v[12],
      cy = v[1] * x + v[5] * y + v[9] * z + v[13],
      cz = v[2] * x + v[6] * y + v[10] * z + v[14];
    return [((p[0] * cx + p[8] * cz) / -cz + 1) * 0.5 * screen.width, (1 - (p[5] * cy + p[9] * cz) / -cz) * 0.5 * screen.height, -cz];
  }
  const inPicture = ([x, y, ahead]) => ahead > 0.1 && x > 0 && x < screen.width && y > 0 && y < screen.height;
  const tallAt = (metres, ahead) => (metres * camera.projectionMatrix.elements[5] * screen.height) / 2 / Math.max(ahead, 0.1);

  // Whether a head is turned to the camera: seen from behind it hides no face.
  function turnedHere(head) {
    const e = head.matrixWorld.elements;
    return e[8] * (eye[0] - e[12]) + e[9] * (eye[1] - e[13]) + e[10] * (eye[2] - e[14]) > 0;
  }

  // True when the camera is somewhere else, or looks elsewhere, than it can have gone in a frame.
  function cutTo(dt) {
    const e = camera.matrixWorld.elements,
      went = Math.hypot(e[12] - eye[0], e[13] - eye[1], e[14] - eye[2]),
      along = -(e[8] * view[0] + e[9] * view[1] + e[10] * view[2]),
      frames = Math.max(1, dt * 30);
    eye[0] = e[12];
    eye[1] = e[13];
    eye[2] = e[14];
    view[0] = -e[8];
    view[1] = -e[9];
    view[2] = -e[10];
    const cut = started && (went > SAMPLE.cutMove * frames || Math.acos(Math.min(1, along)) > SAMPLE.cutTurn * frames);
    started = true;
    return cut;
  }

  function actorBody(actor, ground) {
    actor.group.updateWorldMatrix(true, true);
    const joints = { root: [actor.x, actor.y, actor.z] };
    if (actor.root) joints.root = placeOf(actor.root);
    for (const name of JOINTS) if (actor[name]?.matrixWorld) joints[name] = placeOf(actor[name]);
    // a head turns about its own joint, which stays where it is: a point before it tells that (a bird on the ground moves little else)
    if (joints.head) {
      const e = actor.head.matrixWorld.elements,
        before = SAMPLE.gaze / (Math.hypot(e[8], e[9], e[10]) || 1);
      joints.gaze = [joints.head[0] + e[8] * before, joints.head[1] + e[9] * before, joints.head[2] + e[10] * before];
    }
    const middle = joints.chest ?? [joints.root[0], joints.root[1] + actor.height / 2, joints.root[2]],
      face = joints.head && onScreen([joints.head[0], joints.head[1] + 0.08, joints.head[2]]),
      at = onScreen(middle),
      feet = onScreen(joints.root);
    if (!inPicture(at) && !(face && inPicture(face)) && !inPicture(feet)) return null;
    // One held at a height stands on a level floor there (a deck, a storey, a dais), whose mesh the page does not tell; while that
    // height changes it climbs, falls or flies, and while it rides, what it stands on goes with it.
    const floor = actor.fixY ?? null,
      rises = floor !== null && heights.has(actor.id) && Math.abs(floor - heights.get(actor.id)) > 1e-4,
      rides = app.director?.ev?.carriedBy || actor.aboard || (floor !== null && actor.move?.ride);
    heights.set(actor.id, floor);
    const under = {};
    for (const name of FEET) if (joints[name]) under[name] = floor ?? ground(joints[name][0], joints[name][2]);
    const link = actor.link ?? actor.hosting,
      held = [actor.mount, actor.beside, link?.host, link?.subject, link?.partner]
        .map(o => o?.id ?? o)
        .filter(id => typeof id === 'string'),
      swarm = typeof actor.rig?.settled === 'number', // it has no trunk: it flies round one (rendering/animals/swarm-actor.js)
      dead = Boolean(actor.unconscious) || actor.pose === 'dead';
    return {
      id: actor.id,
      tall: tallAt(actor.height || 1.7, at[2]),
      joints,
      ground: under,
      face: face && face[2] > 0.1 && turnedHere(actor.head) ? face : null,
      faceTall: tallAt(0.23, face?.[2] ?? at[2]),
      loose: !link && !actor.mount && !actor.seat && !rises && !rides,
      upright: !dead && !swarm && !off.has(actor.pose) && !off.has(actor.support),
      living: !dead,
      still: Boolean(actor.def?.look?.skull), // the unliving draw no breath and look round at nothing (motion/people/figure-pose-frame.js)
      lame: Boolean(actor.uneven),
      unmirrored: actor.rightHanded === false, // the bones named L are on its right (motion/bodies/body-side.js)
      onGuard: actor.pose === 'guard', // the knees kept bent, on whatever way
      fights: Boolean(actor.act?.A.blow || actor.act?.A.hurls || actor.fx_?.busy || actor.strikeTime), // a cut at nobody is a blow too
      with: held,
    };
  }

  // The legs of a four-legged animal, an actor's own or its mount's, by the bones of its rig (motion/animals/quadruped.js).
  function beastOf(actor, ground) {
    const own = [actor.rig, actor.rig?.H?.rig, actor.H?.rig].find(isRig),
      rig = own ?? (isRig(actor.mount?.H?.rig) ? actor.mount.H.rig : null);
    if (!rig) return null;
    const root = placeOf(rig.bones[0]),
      e = rig.bones[0].matrixWorld.elements,
      leg = rig.leg * Math.hypot(e[0], e[1], e[2]),
      at = onScreen(root);
    if (!inPicture(at)) return null;
    const dead = Boolean(actor.unconscious) || actor.pose === 'dead',
      floor = actor.fixY ?? null,
      legs = rig.legs.map(({ bone, fx, fz }) => {
        const places = [0, 1, 2, 3].map(n => placeOf(rig.bones[bone + n])),
          m = rig.bones[bone + 3].matrixWorld.elements,
          foot = rig.joints[bone + 3],
          x = fx - foot[0],
          y = -foot[1],
          z = fz - foot[2],
          sole = [0, 1, 2].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
        return { places: [...places, sole], ground: floor ?? ground(sole[0], sole[2]) };
      });
    return {
      id: own ? actor.id : `${actor.id}'s mount`,
      tall: tallAt(leg * 1.3, at[2]),
      leg,
      root,
      legs,
      loose: !dead && !off.has(actor.pose) && !(own && actor.link) && !actor.aboard && !app.director?.ev?.carriedBy && !actor.move?.ride,
      living: !dead,
    };
  }

  function crowdBodies(ground, out) {
    let people = 0;
    for (const crowd of app.crowds ?? []) {
      if (crowd.space !== undefined && crowd.space !== app.space.id && crowd.space !== app.space) continue;
      const list = crowd.list ?? [];
      for (let i = 0; i < list.length; i++) {
        const one = list[i],
          x = Number.isFinite(one.gx) ? one.gx : one.ax,
          z = Number.isFinite(one.gz) ? one.gz : one.az;
        if (!Number.isFinite(x) || !Number.isFinite(z) || (one.out !== undefined && one.out <= 0) || one.home < 0) continue;
        const far = Math.hypot(x - eye[0], z - eye[2]);
        if (far > SAMPLE.far) continue;
        const y = Number.isFinite(one.gy) ? one.gy : ground(x, z),
          at = onScreen([x, y + 1, z]);
        if (!inPicture(at)) continue;
        people++;
        if (far > SAMPLE.crowdNear || out.length >= SAMPLE.crowdMost) continue;
        out.push({ id: `${crowd.kind ?? 'crowd'} ${i}`, tall: 0, joints: { root: [x, y, z] }, ground: {}, face: null, loose: false, upright: !one.fall, living: false }); // prettier-ignore
      }
    }
    return people;
  }

  return function read(t, dt) {
    camera.updateMatrixWorld();
    const cut = cutTo(dt),
      ground = app.space.ground.bind(app.space),
      bodies = [],
      beasts = [];
    let people = 0;
    // the whole list where the page gives one: a place's own people may stand in it beside the cast known by id
    for (const actor of app.actorList ?? Object.values(app.actors ?? {})) {
      if (!actor?.active || (actor.space ?? app.space.id) !== app.space.id || !actor.group?.visible || (app.director?.ev && !actor.inScene))
        continue;
      if (Math.hypot(actor.x - eye[0], actor.z - eye[2]) > SAMPLE.far) {
        // too far to be judged, but the picture is not empty of one a long lens brings near
        const tall = actor.height || 1.7,
          at = onScreen([actor.x, actor.y + tall / 2, actor.z]);
        if (inPicture(at) && tallAt(tall, at[2]) >= SAMPLE.seen) people++;
        continue;
      }
      const body = actorBody(actor, ground);
      if (body) bodies.push(body);
      const beast = beastOf(actor, ground);
      if (beast) beasts.push(beast);
    }
    people += bodies.length;
    people += crowdBodies(ground, bodies);
    return { t, dt, cut, people, caption: caption(), bodies, beasts };
  };
}

module.exports = { JOINTS, SAMPLE, createMovementSampler };
