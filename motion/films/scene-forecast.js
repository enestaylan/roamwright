/**
 * Where a scripted scene's cast will be: the script is walked through once, ahead of the picture, by stand-ins that hold no
 * bodies. They walk by the same locomotion as the cast (figure-locomotion.js: curved ways, the ramp of a walk, people stepped
 * round), fight by the same blows (melee-combat.js) and are kept from passing through each other as it is (body-spacing.js),
 * always in the same fixed steps, so what is foretold depends on the script and the ground alone and never on the frames a
 * visitor is shown.
 *
 * What a script leaves to others is not foretold: whoever a set moves by itself at a cue.
 *
 * Works on numbers alone: it draws nothing and asks nothing of the picture. Places and heights are metres, headings radians, times seconds.
 *
 * ```js
 * const forecast = createSceneForecast({ ground: groundAt, heightAt: () => 0, actors: { keeper: actor } });
 * const script = { dur: 8, cast: { keeper: { p: [0, 0] } }, steps: [[1, 'move', 'keeper', 0, 6, 2]] };
 * const { x, z } = forecast.open(script, { x: 0, y: 0, z: 0 }).at(3).cast.keeper; // at the third second
 * ```
 *
 * @level world
 * @need where everybody of a film will stand at any second, for the camera
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { isSceneSeat, sceneSeat, stepMounts, stepWalksOn } from '../../runtime/films/scene-script.js';
import { createBodySpacing } from '../crowds/body-spacing.js';
import { createFigureContact } from '../people/figure-contact.js';
import { createActTable } from '../people/act-table.js';
import { actOf } from '../people/figure-acts.js';
import { createFeetForecast, createStageLog } from './gaze-forecast.js';
import { FIGURE_POSES, POSE_LIE } from '../bodies/figure-pose-table.js';
import { sideToMount } from '../walking/figure-round-horse.js';
import { createFigureLocomotion } from '../walking/figure-locomotion.js';
import { createSceneCombat } from '../fights/melee-combat.js';
import { groundWayOf, walksAfter } from './ground-forecast.js';
import { createPropForecast } from './prop-forecast.js';
import { PLAIN_MOODS, WALK_WORTH_SEEING } from './scene-performer.js';
import { setFigurePose } from '../bodies/figure-support.js';
import { COUPLINGS, comeToHold } from '../people/figure-couplings.js';
import { createSaddleForecast } from './saddle-forecast.js';
import { SWAY_PARTS, keepSway, swayAt } from './sway-forecast.js';
import { risesFor } from '../people/posture-change.js';
import { changeOf, past, standInFor, whatOf } from './scene-stand-in.js';

/** Seconds between two steps the stand-ins take, and between two places kept of them. */
const FORECAST_STEP = 1 / 20;
const KEPT_EVERY = 2; // steps between two kept places
const SWAY = 4; // where the sway stands in a kept place, after x, y, z and heading
const PLACE_PARTS = SWAY + SWAY_PARTS;
const FALL_TIME = 0.9; // seconds someone who falls takes to reach the place they fall to
// Metres ahead of the one who bears them (behind, below nought) that someone is borne, by how they are held; others stand by themselves.
const BORNE_AT = { carry: 0.3, jaw: 1.4, cradle: 0.3, shoulderCarry: 0.1, rideBack: -0.45, pillion: -0.45, drag: -1, travois: -2.4 };

const SENDS = new Set(['move', 'back', 'place', 'deck', 'fall']);
const FIGHTS = new Set(['attack', 'spring', 'duel']);

const turnTo = (x0, z0, x1, z1) => Math.atan2(x1 - x0, z1 - z0);

/**
 * Binds the forecast to a world.
 * @param {object} world
 * @param {(x: number, z: number) => number} world.ground - The ground's height.
 * @param {(x: number, z: number, radius: number) => boolean} [world.collide] - Whether a body there meets a wall.
 * @param {(height: unknown, x: number, z: number, anchorY: number) => number} world.heightAt - Reads a script's height.
 * @param {(event: object, key: string | null, out: object) => void} [world.anchorAt] - Finds the place a script's `anchor` names.
 * @param {Record<string, object>} world.actors - The live cast by id, for each one's size, kind and seed.
 * @param {object} [world.locomotion] - More options of `createFigureLocomotion` (`topPace`, `kinds`).
 * @param {object} [world.combat] - Options of `createSceneCombat` this world's fights are had by (`hash`, `cuts`);
 *   without them its fighters stand where they are, and without `hash` nobody's feet follow their head.
 * @returns {{ open: (event: object, anchor: { x: number, y: number, z: number }) => object }} `open` begins the forecast of one
 *   scene: `run(until, deadline)` walks it on and says whether it got there, `at(t)` answers who stands where, `propAt` where a
 *   prop that stands is and `propLegs` all a prop does (prop-forecast.js), of what was walked to already.
 */
export function createSceneForecast({ ground, collide, heightAt, anchorAt = null, actors, locomotion = {}, combat = null }) {
  const { startAct } = createActTable(locomotion.kinds);
  function open(event, opening) {
    const steps = [...(event.steps ?? [])].sort((a, b) => a[0] - b[0]);
    const lasts = Math.max(event.dur ?? 0, steps.length ? steps[steps.length - 1][0] : 0) + FORECAST_STEP;
    const count = Math.ceil(lasts / (FORECAST_STEP * KEPT_EVERY)) + 2;
    const anchor = { x: opening.x, y: opening.y, z: opening.z };
    const anchors = [[-Infinity, { ...anchor }]];
    const people = {},
      list = [];
    const walk = createFigureLocomotion({ ground, collide, ...locomotion });
    const spacing = createBodySpacing();
    const perform = createFigureContact({
      turnActor: walk.faceTo,
      actorMoveTo: (a, x, z, dur, y, how) => (a.move = walk.newMove(a, x, z, dur, y, how)),
      startAct,
    });
    const fights =
      combat && steps.some(s => FIGHTS.has(s[1]))
        ? createSceneCombat({
            ...combat,
            actors: people,
            actorList: list,
            getSpaceId: () => event.space,
            getElapsed: () => now,
            collide,
            groundAt: ground,
          })
        : null;
    let now = 0,
      tick = 0,
      kept = 0,
      next = 0;

    const props = createPropForecast(heightAt),
      stage = createStageLog(),
      feet = combat?.hash ? createFeetForecast(combat.hash) : null, // who turns after their head
      saddles = createSaddleForecast(ground);
    const pairUp = (a, b, t) => {
      if (b) stage.heed(b.id, t);
      stage.heed(a.id, t);
    };
    const carrier = { x: 0, y: 0, z: 0, s: 1 }; // the prop that carries the scene (a boat, a wagon), where it is now
    const carrierAt = t => Boolean(event.carriedBy) && props.at(event.carriedBy, t, carrier);
    const note = (a, t) => {
      const what = whatOf(a);
      a.laid = what.laid;
      a.told = a.pose;
      a.held = a.support;
      a.rode = Boolean(a.mount);
      a.stoodBy = a.beside;
      if (a.log.length && a.log[a.log.length - 1][0] === t) a.log[a.log.length - 1][1] = what;
      else a.log.push([t, what]);
    };

    function setDown(a, x, z, yaw, y) {
      a.x = a.px = x;
      a.z = a.pz = z;
      if (yaw !== undefined) a.yaw = yaw;
      a.fixY = y === undefined ? null : y;
      a.y = a.fixY ?? ground(x, z) - a.sinkIn;
      a.move = null;
      a.turn = NaN;
      a.spin = a.speed = a.fwd = a.side = a.slope = 0;
      a.settled = false;
      a.support = null;
    }

    function goTo(a, x, z, seconds, height, how) {
      const y = height === undefined ? undefined : heightAt(height, x, z, anchor.y);
      if (how.ride) how.back = false;
      a.move = walk.newMove(a, x, z, seconds || 0, y, how);
    }

    const verbs = {
      anchor(s) {
        anchorAt?.(event, s[2], anchor);
        anchors.push([s[0], { ...anchor }]);
      },
      prop: s => props.tell(s, anchor, people),
      show: (_s, a) => (a.active = true),
      hide: (_s, a) => (a.active = false),
      pose(s, a) {
        setFigurePose(a, s[3], s[4]);
        if (isSceneSeat(s[4])) a.seat = sceneSeat(s[4], event.space);
        stage.heed(a.id, s[0]);
      },
      mood: (s, a) => PLAIN_MOODS.has(s[3]) || stage.heed(a.id, s[0]),
      face: (s, a) => walk.faceTo(a, turnTo(a.x, a.z, anchor.x + s[3], anchor.z + s[4])),
      look(s, a) {
        a.watch = typeof s[3] === 'string' && people[s[3]] ? s[3] : null;
        if (!Array.isArray(s[3])) return;
        const x = anchor.x + s[3][0],
          z = anchor.z + s[3][2];
        a.watch = { x, y: heightAt(s[3][1], x, z, anchor.y), z };
      },
      horse: (s, a) => saddles.tell(s, a, anchor, people),
      mount: (_s, a) => saddles.getUp(a),
      dismount: (_s, a) => saddles.getDown(a),
      act(s, a) {
        const other = typeof s[4] === 'string' ? people[s[4]] : null;
        if (perform(a, s[3], other)) pairUp(a, other, s[0]);
      },
      place(step, a) {
        const x = anchor.x + step[3],
          z = anchor.z + step[4];
        setDown(
          a,
          x,
          z,
          step[6] === undefined ? undefined : Math.atan2(step[6] - step[3], step[7] - step[4]),
          step[5] == null ? undefined : heightAt(step[5], x, z, anchor.y),
        );
        a.active = true;
        if (carrierAt(step[0])) walk.setCarrier(a, carrier);
        setFigurePose(a, 'idle', 'rise');
      },
      deck(s, a) {
        if (carrierAt(s[0])) goTo(a, carrier.x + s[3], carrier.z + s[4], s[5], undefined, {});
      },
      move(s, a) {
        let x = anchor.x + s[3],
          z = anchor.z + s[4];
        if (a.beside && stepMounts(steps, next, s)) [x, z] = sideToMount(a.beside, x, z);
        const far = Math.hypot(x - a.x, z - a.z);
        if (far >= WALK_WORTH_SEEING && s[7] !== 'ride') stage.heed(a.id, s[0]);
        goTo(a, x, z, s[5], s[6], {
          on: stepWalksOn(steps, next, s),
          back: s[1] === 'back',
          ride: s[7] === 'ride',
        });
      },
      fall(s, a) {
        const how = s[4] ?? {};
        stage.heed(a.id, s[0]);
        if (a.link || a.heldBy) verbs.uncouple(s, a); // who falls is let go of (figure-fall.js)
        if (how.to) {
          a.move = walk.newMove(
            a,
            anchor.x + how.to[0],
            anchor.z + how.to[1],
            FALL_TIME,
            how.y === undefined ? undefined : heightAt(how.y, a.x, a.z, anchor.y),
            { back: true },
          );
        }
        a.pose = how.awake ? 'lie' : 'dead';
        a.support = null;
      },
      couple(s, a) {
        const host = people[s[3]];
        if (!host) return;
        a.coupled.push(host.id);
        host.coupled.push(a.id);
        if (s[4] in BORNE_AT) a.link = { host, ahead: BORNE_AT[s[4]] };
        if (s[4] === 'jaw') a.move = null;
        if (COUPLINGS[s[4]]?.standing) a.heldBy = { host, since: s[0] };
        note(host, s[0]);
      },
      uncouple(s, a) {
        a.link = a.heldBy = null;
        for (const id of a.coupled) {
          people[id].coupled = people[id].coupled.filter(other => other !== a.id);
          note(people[id], s[0]);
        }
        a.coupled = [];
      },
    };
    verbs.back = verbs.move;
    if (fights) {
      const guards = b => setFigurePose(b, 'guard', 'rise');
      verbs.attack = verbs.spring = (s, a) => {
        const b = people[s[3]];
        if (!b) return;
        fights.startAttack(a, b, s[4] || 'parry', s[5]);
        pairUp(a, b, s[0]);
      };
      verbs.duel = (s, a) => {
        const b = people[s[3]];
        if (!b) return;
        guards(a);
        guards(b);
        fights.startDuel(a, b, s[4], s[5], s[6], (event.n ?? 1) * 13 + fights.combat.duels.length);
      };
    }

    for (const id in event.cast) {
      const role = event.cast[id],
        live = actors[id],
        a = (people[id] = standInFor(id, live));
      const [dx = 0, dz = 0] = role.p ?? [];
      const x = anchor.x + dx,
        z = anchor.z + dz;
      a.sinkIn = role.sink ?? 0;
      a.mount = live?.mount && !role.afoot ? {} : null;
      a.space = event.space;
      setDown(
        a,
        x,
        z,
        role.face ? Math.atan2(role.face[0] - dx, role.face[1] - dz) : role.yaw || 0,
        role.y === undefined ? undefined : heightAt(role.y, x, z, anchor.y),
      );
      if (role.afoot === 'beside') saddles.standBy(a);
      a.pose = role.pose || 'idle';
      a.awake = Boolean(role.awake);
      a.seat = isSceneSeat(role.seat) ? sceneSeat(role.seat, event.space) : null;
      a.active = !role.hide;
      a.places = new Float32Array(count * PLACE_PARTS);
      list.push(a);
    }
    for (const a of list) {
      const couple = event.cast[a.id].couple;
      if (couple) verbs.couple([0, 'couple', a.id, couple[0], couple[1]], a);
      note(a, 0);
    }

    function runDue() {
      while (next < steps.length && steps[next][0] <= now + 1e-6) {
        const step = steps[next++],
          verb = verbs[step[1]];
        if (!verb) continue;
        if (step[1] === 'anchor' || step[1] === 'prop') verb(step);
        else {
          const a = people[step[2]];
          if (!a) continue;
          verb(step, a);
          if (SENDS.has(step[1])) a.sentAt = step[0];
          note(a, step[0]);
        }
      }
    }
    // Seconds until whoever takes a pose may walk off in it.
    const upAfter = (a, pose) =>
      a.lay && !a.laid ? walksAfter(groundWayOf(a.lay, pose, { hastes: Boolean(a.move) })) : risesFor(a.wasIn, pose);
    function keep() {
      const o = kept++ * PLACE_PARTS;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (o >= a.places.length) return;
        a.places[o] = a.x - opening.x;
        a.places[o + 1] = a.y;
        a.places[o + 2] = a.z - opening.z;
        a.places[o + 3] = a.yaw;
        keepSway(a.doing, a.fx_, a.places, o + SWAY);
      }
    }
    runDue();
    keep();

    function stepOn() {
      now = ++tick * FORECAST_STEP;
      carrierAt(now);
      runDue();
      fights?.updateCombat(FORECAST_STEP);
      spacing.space(list, FORECAST_STEP);
      saddles.step(FORECAST_STEP);
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        a.cur = FIGURE_POSES[a.pose]?.[POSE_LIE] ? FIGURE_POSES.lie : null;
        const pose = a.support ?? a.pose;
        if (pose !== a.wasIn) a.risenAt = a.wasIn && a.kind === 'human' && !a.mount ? now + upAfter(a, pose) : -Infinity;
        a.lay = a.laid;
        a.wasIn = pose;
        a.rising = now < a.risenAt;
        if (a.active) walk.travel(a, FORECAST_STEP);
        const parts = a.act ? actOf(a, FORECAST_STEP) : null; // a blade drawn or something put down has them on their feet from then on
        a.doing = parts && parts.slice(); // they are given in an array all share
        // a walk begun from a seat or a knee has them on their feet, a blow on guard or down
        if (a.pose !== a.told || a.support !== a.held || Boolean(a.mount) !== a.rode || a.beside !== a.stoodBy) note(a, now);
      }
      for (let i = 0; i < list.length; i++) {
        const a = list[i],
          host = a.link?.host;
        if (a.heldBy) comeToHold(a.heldBy.host, a, now - a.heldBy.since, FORECAST_STEP);
        if (!host) continue;
        a.x = host.x + Math.sin(host.yaw) * a.link.ahead;
        a.z = host.z + Math.cos(host.yaw) * a.link.ahead;
        a.y = host.y;
      }
      feet?.(people, stage.at(now), FORECAST_STEP);
      if (tick % KEPT_EVERY === 0) keep();
    }

    /**
     * Walks the scene on.
     * @param {number} until - The scene's second to reach.
     * @param {number} [deadline=Infinity] - `performance.now()` past which it stops where it is.
     * @returns {boolean} Whether it has got there.
     */
    function run(until, deadline = Infinity) {
      const goal = Math.min(until + FORECAST_STEP * KEPT_EVERY, lasts);
      while (now < goal) {
        stepOn();
        if (deadline < Infinity && performance.now() >= deadline) return now >= goal;
      }
      return true;
    }

    /**
     * What stands where at a second of the scene (walked to first, if it was not yet).
     * @param {number} t
     * @returns {{ anchor: object, cast: Record<string, object>, stage: { who: string | null, was: string | null } }}
     */
    function at(t) {
      run(t);
      const k = clamp(t / (FORECAST_STEP * KEPT_EVERY), 0, kept - 1),
        earlier = Math.floor(k),
        later = Math.min(kept - 1, earlier + 1),
        u = k - earlier;
      const cast = {};
      for (let i = 0; i < list.length; i++) {
        const a = list[i],
          places = a.places,
          before = earlier * PLACE_PARTS,
          after = later * PLACE_PARTS,
          whole = Math.hypot(places[after] - places[before], places[after + 2] - places[before + 2]) > 2 ? Math.round(u) : u; // set down elsewhere, not walked there
        const turned = Math.atan2(Math.sin(places[after + 3] - places[before + 3]), Math.cos(places[after + 3] - places[before + 3]));
        const walked = since => {
          const from = Math.round(clamp(since / (FORECAST_STEP * KEPT_EVERY), 0, earlier)) * PLACE_PARTS;
          return Math.hypot(places[before] - places[from], places[before + 2] - places[from + 2]);
        };
        cast[a.id] = {
          id: a.id,
          kind: a.kind,
          space: a.space,
          size: a.group.scale.y,
          height: a.height,
          breadth: a.breadth,
          headSize: a.headSize,
          item: a.item,
          couched: !!a.hold?.couched,
          humanSized: a.humanSized,
          x: opening.x + lerp(places[before], places[after], whole),
          y: lerp(places[before + 1], places[after + 1], whole),
          z: opening.z + lerp(places[before + 2], places[after + 2], whole),
          yaw: places[before + 3] + turned * u,
          ...a.log[Math.max(0, past(a.log, t) - 1)][1],
          change: a.kind === 'human' ? changeOf(a, t, walked) : null,
          sway: a.kind === 'human' ? swayAt(places, before + SWAY, after + SWAY, whole) : null,
        };
      }
      return { anchor: anchors[past(anchors, t) - 1][1], cast, stage: stage.at(t) };
    }

    return { run, at, propAt: props.at, propLegs: props.legsOf };
  }

  return { open };
}
