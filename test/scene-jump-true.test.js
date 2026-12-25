import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  createCastManager,
  createFigureAssembler,
  createFigureBuilder,
  createFigurePose,
  createSceneCombat,
  createScenePerformer,
  createSceneProps,
  createSceneStage,
  geometryOf,
  rigHorse,
} from '../index.js';
import { horseParts } from '../geometry/animals/animal-horse-body.js';
import { horseBuild } from '../geometry/animals/horse-breeds.js';
import { POSE_LIE } from '../motion/bodies/figure-pose-table.js';
import { CueCursor } from '../runtime/films/cue-cursor.js';
import { createSceneSeek } from '../runtime/films/scene-seek.js';

const PLAY_RATE = 60;
const FILM_LENGTH = 30;
const MOMENTS = [2.2, 7, 14, 21, 25];

const CAST_DEFS = {
  scout: {
    id: 'scout',
    look: { garb: 'tunic', item: 'sword', sheath: 'hip', grip: true, leftGrip: true },
  },
  warden: {
    id: 'warden',
    look: { garb: 'tunic', item: 'spear', grip: true, leftGrip: true },
  },
  envoy: {
    id: 'envoy',
    look: { garb: 'robe', grip: true, leftGrip: true },
  },
  rider: {
    id: 'rider',
    look: { garb: 'tunic', horse: 0x6a4a30, grip: true, leftGrip: true },
  },
  guard: {
    id: 'guard',
    look: { garb: 'tunic', item: 'sword', sheath: 'hip', grip: true, leftGrip: true },
  },
};

const FILM = {
  id: 'jump_true_generic',
  n: 1,
  dur: FILM_LENGTH,
  space: 'yard',
  cast: {
    scout: { p: [-4, 0], yaw: 0.4 },
    warden: { p: [0, 0], yaw: -0.3 },
    envoy: { p: [3, 1], yaw: Math.PI },
    rider: { p: [-2, -5], yaw: 0.2 },
    guard: { p: [5, -2], yaw: -1.1, hide: true },
  },
  steps: [
    [1.0, 'act', 'scout', 'draw'],
    [1.2, 'move', 'rider', 2, -5, 4.0],
    [2.0, 'pose', 'envoy', 'sit', 0.45],
    [2.0, 'act', 'warden', 'putDown'],
    [2.6, 'act', 'scout', 'sheathe'],
    [3.0, 'prop', 'lantern', 'hand', 'envoy'],
    [4.0, 'pose', 'scout', 'prone'],
    [5.0, 'show', 'guard'],
    [5.2, 'move', 'guard', 3, -1, 1.4],
    [5.4, 'pose', 'warden', 'kneel'],
    [9.5, 'dismount', 'rider'],
    [10.5, 'move', 'rider', 3, -4, 1.5],
    [11.0, 'prop', 'lantern', 'lay', 3.4, 0.45, 0.8, 0.2, 0.6],
    [11.5, 'pose', 'warden', 'lie'],
    [15.5, 'pose', 'warden', 'idle', 'rise'],
    [16.2, 'act', 'warden', 'pickUp'],
    [16.5, 'mount', 'rider'],
    [17.5, 'move', 'rider', 5, -5, 2.0],
    [18.0, 'pose', 'guard', 'dead', 'forward'],
    [19.0, 'pose', 'envoy', 'idle', 'rise'],
    [19.5, 'move', 'envoy', 1, 2, 1.5],
    [20.0, 'prop', 'lantern', 'hide'],
    [22.5, 'hide', 'guard'],
    [23.0, 'take', 'envoy', 'warden'],
  ],
};

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const { buildBody } = createFigureBuilder();
const material = new THREE.MeshStandardMaterial();
const sharedHorseParts = [
  horseParts(0x6a4a30, { cloth: 0x6a2a26, tack: true, build: horseBuild('horse', {}), detail: 2, marked: true, kit: {}, barding: null }),
  null,
];
const { assembleFigure } = createFigureAssembler({
  material,
  head: () => [],
  mount: () =>
    rigHorse(material, {
      hex: 0x6a4a30,
      cloth: 0x6a2a26,
      tack: true,
      build: 'horse',
      marked: true,
      detail: [2, 2],
      parts: sharedHorseParts,
      options: {},
    }),
});

const bodyCache = new Map();
function buildFigure(def) {
  const look = {
    skin: 0xb98f6e,
    hair: 0x2a2018,
    c1: 0x445566,
    c2: 0x332211,
    hairStyle: 'short',
    h: 1,
    w: 1,
    ...def.look,
  };
  const key = JSON.stringify({ garb: look.garb, item: look.item, sheath: look.sheath });
  if (!bodyCache.has(key)) {
    const geo = b => ({ ...b, geo: geometryOf(b.parts) });
    const built = geo(buildBody(look, 7, 1));
    bodyCache.set(key, [built, built]);
  }
  const [far, near] = bodyCache.get(key);
  return assembleFigure(look, 'human', far, near);
}

function makeWorld() {
  const scene = new THREE.Scene();
  const playback = {
    ev: null,
    A: { x: 0, y: 0, z: 0 },
    t: 0,
    cap: -1,
    spaceState: null,
    away: [],
    cut: true,
    blend: 1,
    ready: true,
    ending: false,
    held: false,
  };
  const cues = new CueCursor();
  const clock = { elapsed: 50 };
  const air = {
    time: 12,
    override: -1,
    ovTarget: -1,
    ovPace: 0,
    wet: 0,
    rain: 0,
    damp: 0,
    gust: 0,
    dustStorm: 0,
    sceneDust: 0,
    sceneRain: 0,
    sceneCalm: false,
    sceneRainComes: 0,
    sceneOvercast: 0,
    sceneSnow: 0,
  };
  const camera = { position: new THREE.Vector3(0, 2, 10) };
  const motion = createFigurePose({
    groundAt: () => 0,
    waterLevel: () => -100,
    heightAt: () => 0,
    isDark: () => false,
    inScene: () => true,
    acts: {},
    getSpace: () => ({ id: 'yard', ground: () => 0 }),
    getSpaceId: () => 'yard',
    getElapsed: () => clock.elapsed,
    camera,
    getPropCarrier: () => null,
    spawnDust: () => {},
  });
  const cast = createCastManager({
    scene,
    camera,
    groundAt: () => 0,
    waterLevel: () => -100,
    getElapsed: () => clock.elapsed,
    getSpaceId: () => 'yard',
    getSpace: () => ({ id: 'yard', ground: () => 0, origin: { x: 0, y: 0, z: 0 } }),
    resolvePlace: () => ({ x: 0, y: 0, z: 0 }),
    motion: {
      applyActorLinks: motion.applyActorLinks,
      clearActorLinks: motion.clearActorLinks,
      faceTo: motion.faceTo,
      newMove: motion.newMove,
      poseActor: motion.poseActor,
      setAfoot: motion.setAfoot,
      takePose: motion.takePose,
      travel: motion.travel,
    },
  });
  cast.buildActors(CAST_DEFS);
  for (const id of Object.keys(FILM.cast)) {
    const a = cast.actors[id];
    const fig = buildFigure(a.def);
    Object.assign(a, fig, {
      built: true,
      nearBuilt: true,
      mount: fig.mount ? { y: fig.mount.seat, H: fig.mount } : null,
    });
    scene.add(a.group);
  }
  const props = createSceneProps({
    scene,
    makers: {
      lantern: () => {
        const g = new THREE.Group();
        g.name = 'lantern';
        return g;
      },
    },
    closeHand: motion.closeHand,
    openHand: motion.openHand,
    inHand: motion.inHand,
    reachArm: motion.reachArm,
  });
  const combat = createSceneCombat({
    actors: cast.actors,
    actorList: cast.actorList,
    getSpaceId: () => 'yard',
    getElapsed: () => clock.elapsed,
    hash: hash2,
    reachArm: motion.reachArm,
  });
  const performer = createScenePerformer({
    playback,
    actors: cast.actors,
    points: {
      position: (spec, out) => (Array.isArray(spec) ? out.set(spec[0] || 0, spec[1] || 0, spec[2] || 0) : out.set(0, 0, 0)),
      height: h => (typeof h === 'number' ? h : 0),
      anchorAt: (_ev, _k, out) => Object.assign(out, { x: 0, y: 0, z: 0 }),
    },
    figures: {
      turnActor: motion.faceTo,
      actorMoveTo: cast.actorMoveTo,
      actorPlace: cast.actorPlace,
      startAct: motion.startAct,
      getDown: motion.getDown,
      getUp: motion.getUp,
      giveGear: motion.giveGear,
      takeGear: motion.takeGear,
      gripAt: motion.gripAt,
      releaseGrip: motion.releaseGrip,
      horseCue: motion.horseCue,
      linkActors: motion.linkActors,
      unlinkActor: motion.unlinkActor,
      setDown: motion.setDown,
      setCarrier: motion.setCarrier,
      heed: motion.heed,
    },
    props: {
      show: props.show,
      wear: props.wear,
      inHand: props.inHand,
      lay: props.lay,
      roll: props.roll,
      throwProp: props.throwProp,
      tie: props.tie,
      hide: props.hide,
      leave: props.leave,
      moveTo: props.moveTo,
      carrierPosition: props.carrierPosition,
    },
    coverage: { coverArrival: () => {}, coverCue: () => {}, coverPose: () => {}, coverQuiet: () => {} },
    combat: { combat: combat.combat, startAttack: combat.startAttack, startDuel: combat.startDuel },
    effects: {
      burst: () => {},
      scar: () => {},
      wear: () => {},
      beam: () => {},
      projectile: () => {},
      blade: () => {},
      flash: () => {},
      impulse: () => {},
      boom: () => {},
      fade: () => {},
      shaken: {},
      sites: [],
    },
    air,
    getSpace: () => ({ id: 'yard' }),
  });
  const stage = createSceneStage({
    playback,
    cues,
    runStep: performer.runStep,
    anchorAt: (_ev, _k, out) => Object.assign(out, { x: 0, y: 0, z: 0 }),
    heightAt: h => (typeof h === 'number' ? h : 0),
    actors: cast.actors,
    figures: {
      raiseActor: () => {},
      actorPlace: cast.actorPlace,
      actorHome: cast.actorHome,
      settlePose: cast.settlePose,
      releaseCast: () => {},
      giveGear: motion.giveGear,
      setAfoot: motion.setAfoot,
      setCarrier: motion.setCarrier,
      linkActors: motion.linkActors,
      clearLinks: motion.clearActorLinks,
      resetWear: () => {},
      motionOf: motion.motionOf,
      rememberPoseTurn: cast.rememberPoseTurn,
    },
    air,
    clock,
    getSpace: () => ({ id: 'yard' }),
    onPlaced: () => combat.clearCombat(),
    onClear: () => {
      props.clear();
      combat.clearCombat();
      performer.clearColumns();
    },
  });
  playback.ev = FILM;
  stage.stage(FILM, false);

  function step(dt, intermediate = false) {
    clock.elapsed += dt;
    if (playback.t === 0) stage.rememberOpening();
    playback.t += dt;
    cues.advance(FILM.steps, playback.t, performer.runStep);
    props.advanceCarriers(dt);
    combat.updateCombat(dt);
    cast.updateActors(dt, intermediate);
    props.update(dt);
    if (!intermediate) scene.updateMatrixWorld(true);
  }

  return { scene, playback, cast, props, stage, step };
}

const _fwd = new THREE.Vector3(),
  _up = new THREE.Vector3(),
  _item = new THREE.Vector3();

function snapshot(w) {
  w.scene.updateMatrixWorld(true);
  const cast = {},
    props = {};
  for (const id of Object.keys(FILM.cast)) {
    const a = w.cast.actors[id];
    const q = a.group.quaternion;
    _fwd.set(0, 0, 1).applyQuaternion(q);
    _up.set(0, 1, 0).applyQuaternion(q);
    const horse = a.mount || a.beside || a.loose;
    let gearWhere = 'none',
      gearPos = null,
      itemScale = 0,
      sheathScale = 0;
    if (a.itemR) {
      itemScale = a.itemR.scale.x;
      sheathScale = a.sheath ? a.sheath.scale.x : 0;
      if (a.gearTaken) gearWhere = 'taken';
      else if (a.drop) gearWhere = 'dropped';
      else if (a.away) gearWhere = a.away.to;
      else if (a.hold?.stow && !a.armed) gearWhere = 'sheathed';
      else if (a.itemR.visible && itemScale > 0.05) gearWhere = 'hand';
      else gearWhere = 'stowed';
      a.itemR.getWorldPosition(_item);
      gearPos = [_item.x, _item.y, _item.z];
    }
    cast[id] = {
      active: !!a.active,
      visible: !!a.group.visible,
      pos: [a.x, a.y, a.z],
      groupPos: [a.group.position.x, a.group.position.y, a.group.position.z],
      yaw: a.yaw,
      pose: a.pose,
      fall: a.fall,
      lie: a.cur?.[POSE_LIE] ?? 0,
      hipsY: a.hips?.position?.y ?? 0,
      fwd: [_fwd.x, _fwd.y, _fwd.z],
      up: [_up.x, _up.y, _up.z],
      mounted: !!a.mount,
      beside: !!a.beside,
      horseVisible: horse?.H?.mesh ? !!horse.H.mesh.visible : null,
      gearWhere,
      gearPos,
      itemScale,
      sheathScale,
      away: a.away ? a.away.to : null,
      armed: !!a.armed,
    };
  }
  for (const [name, p] of Object.entries(w.props.props)) {
    props[name] = {
      visible: !!p.obj.visible,
      hand: p.hand?.id ?? null,
      pos: [p.obj.position.x, p.obj.position.y, p.obj.position.z],
    };
  }
  return { t: +w.playback.t.toFixed(4), cast, props };
}

const angleDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function compare(label, expected, actual) {
  const diffs = [];
  for (const id of Object.keys(expected.cast)) {
    const r = expected.cast[id],
      g = actual.cast[id];
    if (r.active !== g.active || r.visible !== g.visible)
      diffs.push(`${label} t=${expected.t} ${id} presence: active=${r.active}/${g.active} visible=${r.visible}/${g.visible}`);
    if (!r.active && !g.active) continue;
    if (dist3(r.pos, g.pos) > 0.02 || dist3(r.groupPos, g.groupPos) > 0.03)
      diffs.push(
        `${label} t=${expected.t} ${id} position: d=${dist3(r.pos, g.pos).toFixed(3)} dg=${dist3(r.groupPos, g.groupPos).toFixed(3)}`,
      );
    if (angleDiff(r.yaw, g.yaw) > 0.03) diffs.push(`${label} t=${expected.t} ${id} heading: dYaw=${angleDiff(r.yaw, g.yaw).toFixed(3)}`);
    if (r.pose !== g.pose) diffs.push(`${label} t=${expected.t} ${id} pose: ${r.pose}/${g.pose}`);
    if ((r.lie > 0.2 || g.lie > 0.2) && r.fall !== g.fall)
      diffs.push(`${label} t=${expected.t} ${id} lying side: fall=${r.fall}/${g.fall} fwdY=${r.fwd[1].toFixed(2)}/${g.fwd[1].toFixed(2)}`);
    if (Math.abs(r.lie - g.lie) > 0.05) diffs.push(`${label} t=${expected.t} ${id} lie: ${r.lie.toFixed(2)}/${g.lie.toFixed(2)}`);
    if (Math.abs(r.hipsY - g.hipsY) > 0.03) diffs.push(`${label} t=${expected.t} ${id} hipsY: ${r.hipsY.toFixed(3)}/${g.hipsY.toFixed(3)}`);
    if (dist3(r.fwd, g.fwd) > 0.08 || dist3(r.up, g.up) > 0.08)
      diffs.push(`${label} t=${expected.t} ${id} orientation: fwd=${dist3(r.fwd, g.fwd).toFixed(2)} up=${dist3(r.up, g.up).toFixed(2)}`);
    if (r.mounted !== g.mounted || r.beside !== g.beside || r.horseVisible !== g.horseVisible)
      diffs.push(`${label} t=${expected.t} ${id} mount: mounted=${r.mounted}/${g.mounted} beside=${r.beside}/${g.beside}`);
    if (
      r.gearWhere !== g.gearWhere ||
      r.away !== g.away ||
      r.armed !== g.armed ||
      Math.abs(r.itemScale - g.itemScale) > 0.05 ||
      Math.abs(r.sheathScale - g.sheathScale) > 0.05
    )
      diffs.push(
        `${label} t=${expected.t} ${id} gear: where=${r.gearWhere}/${g.gearWhere} away=${r.away}/${g.away} armed=${r.armed}/${g.armed} itemS=${r.itemScale.toFixed(2)}/${g.itemScale.toFixed(2)}`,
      );
    if (r.gearWhere !== 'taken' && r.gearWhere !== 'stowed' && r.gearPos && g.gearPos && dist3(r.gearPos, g.gearPos) > 0.08)
      diffs.push(`${label} t=${expected.t} ${id} gearPos: d=${dist3(r.gearPos, g.gearPos).toFixed(3)}`);
  }
  for (const name of new Set([...Object.keys(expected.props), ...Object.keys(actual.props)])) {
    const r = expected.props[name] ?? { visible: false, hand: null, pos: [0, 0, 0] };
    const g = actual.props[name] ?? { visible: false, hand: null, pos: [0, 0, 0] };
    if (r.visible !== g.visible || r.hand !== g.hand)
      diffs.push(`${label} t=${expected.t} prop ${name}: visible=${r.visible}/${g.visible} hand=${r.hand}/${g.hand}`);
    if (r.visible && g.visible && dist3(r.pos, g.pos) > 0.05)
      diffs.push(`${label} t=${expected.t} prop ${name} pos: d=${dist3(r.pos, g.pos).toFixed(3)}`);
  }
  return diffs;
}

test('jumping forward and back matches playing at 60 FPS for posture, gear, mounts and presence', async () => {
  const realRandom = Math.random;
  try {
    const playRng = seededRandom(1337);
    Math.random = () => playRng();
    const played = makeWorld();
    const expected = [];
    let tick = 0;
    for (const m of MOMENTS) {
      while (played.playback.t < m - 1e-6) {
        const next = Math.min(m, ++tick / PLAY_RATE);
        played.step(next - played.playback.t, false);
      }
      expected.push(snapshot(played));
    }

    // Confirm the played film itself reached every tested state (drawn blade, sheathed blade, face-down prone and dead,
    // face-up lie, kneel, sit, mounted, dismounted, put down, picked up, taken gear, held/laid prop, and presence changes).
    assert.equal(expected[0].cast.scout.gearWhere, 'hand', 'blade is drawn into the hand');
    assert.equal(expected[0].cast.scout.armed, true);
    assert.equal(expected[0].cast.guard.active, false, 'guard is hidden before entering');

    assert.equal(expected[1].cast.scout.pose, 'prone');
    assert.equal(expected[1].cast.scout.fall, -1, 'prone figure lies face down');
    assert.ok(expected[1].cast.scout.fwd[1] < -0.8, 'prone forward vector points into the ground');
    assert.equal(expected[1].cast.scout.gearWhere, 'sheathed', 'blade was drawn and sheathed again');
    assert.equal(expected[1].cast.warden.pose, 'kneel');
    assert.equal(expected[1].cast.warden.gearWhere, 'ground', 'spear was put down on the ground');
    assert.equal(expected[1].cast.envoy.pose, 'sit');
    assert.equal(expected[1].props.lantern.hand, 'envoy', 'prop is held in hand');
    assert.equal(expected[1].cast.rider.mounted, true);
    assert.equal(expected[1].cast.guard.active, true);

    assert.equal(expected[2].cast.warden.pose, 'lie');
    assert.equal(expected[2].cast.warden.fall, 1, 'lie figure lies face up');
    assert.ok(expected[2].cast.warden.fwd[1] > 0.8, 'face-up forward vector points skyward');
    assert.equal(expected[2].cast.rider.mounted, false);
    assert.equal(expected[2].cast.rider.beside, true);
    assert.equal(expected[2].props.lantern.visible, true);
    assert.equal(expected[2].props.lantern.hand, null, 'prop was laid down');

    assert.equal(expected[3].cast.warden.gearWhere, 'hand', 'spear was picked back up');
    assert.equal(expected[3].cast.rider.mounted, true, 'rider remounted');
    assert.equal(expected[3].cast.guard.pose, 'dead');
    assert.equal(expected[3].cast.guard.fall, -1, 'forward death lies face down');
    assert.equal(expected[3].props.lantern.visible, false);

    assert.equal(expected[4].cast.guard.active, false, 'guard was hidden');
    assert.equal(expected[4].cast.warden.gearWhere, 'taken', 'taken gear is stowed');

    // Jump forward through the same moments, then jump to near the end and back through them in reverse.
    const seekRng = seededRandom(1337);
    Math.random = () => seekRng();
    const sought = makeWorld();
    const seeker = createSceneSeek({
      now: () => sought.playback.t,
      duration: () => FILM_LENGTH,
      restage: () => sought.stage.rewind(),
      advance: (dt, intermediate) => sought.step(dt, intermediate),
      yieldSlice: () => Promise.resolve(),
      sliceMs: 1e9,
    });

    const diffs = [];
    for (let i = 0; i < MOMENTS.length; i++) {
      assert.equal(await seeker.seek(MOMENTS[i]), true);
      diffs.push(...compare('forward jump', expected[i], snapshot(sought)));
    }
    assert.equal(await seeker.seek(FILM_LENGTH - 0.1), true);
    for (let i = MOMENTS.length - 1; i >= 0; i--) {
      assert.equal(await seeker.seek(MOMENTS[i]), true);
      diffs.push(...compare('backward jump', expected[i], snapshot(sought)));
    }
    assert.deepEqual(diffs, [], 'jumped states must match played states');
  } finally {
    Math.random = realRandom;
  }
});
