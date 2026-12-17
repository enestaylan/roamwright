import * as THREE from 'three';
import { GeometryBuilder, buildLooseGarment, createSceneProps } from 'roamwright';

/** Plays the selected movement with its partner and props, building each on first use. */
export function figureStudies({ actor, motion, buildArcher, stage, material, ground }) {
  let archer, seat, study, elapsed, released;
  const props = createSceneProps({
    scene: stage,
    groundAt: ground,
    ...motion,
    makers: {
      cloak: () => {
        const cloth = new GeometryBuilder();
        buildLooseGarment(cloth, 'cloak', 0x817658);
        const obj = new THREE.Mesh(cloth.build(), material);
        obj.userData.wearOffset = [0, 0.41, 0];
        obj.userData.foldOnLanding = true;
        return obj;
      },
      cup: () => {
        const points = [
          [0.015, -0.08],
          [0.036, -0.075],
          [0.045, 0.015],
          [0.044, 0.023],
          [0.04, 0.023],
          [0.032, -0.069],
        ];
        const obj = new THREE.Mesh(
          new THREE.LatheGeometry(
            points.map(([x, y]) => new THREE.Vector2(x, y)),
            16,
          ),
          new THREE.MeshStandardMaterial({ color: 0x966c48 }),
        );
        obj.userData.vessel = { wide: 0.045, thin: 0.027, tall: 0.083 };
        return obj;
      },
      cord: () => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(),
          new THREE.Vector3(0, -0.26, 0.04),
          new THREE.Vector3(0.06, -0.52, 0.15),
          new THREE.Vector3(0.19, -0.61, 0.38),
        ]);
        return new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.006, 5, false), new THREE.MeshStandardMaterial({ color: 0x594d3d }));
      },
    },
  });

  function clear() {
    if (!study) return;
    motion.clearActorLinks();
    props.clear();
    if (archer) archer.group.visible = false;
    actor.drawn = false;
    actor.pose = 'idle';
    actor.act = actor.move = null;
    motion.setAfoot(actor, 'beside');
    actor.inScene = false;
    study = null;
  }

  function start(kind) {
    clear();
    study = kind;
    elapsed = 0;
    released = false;
    actor.move = actor.act = null;
    actor.pose = 'idle';
    const mounted = kind === 'drink' || kind === 'kick' || kind === 'beheading';
    motion.setAfoot(actor, mounted ? false : 'beside');
    if (
      kind === 'holdBow' ||
      kind === 'shoulderCarry' ||
      kind === 'drag' ||
      kind === 'ankleDrag' ||
      kind === 'armDrag' ||
      kind === 'rideBack'
    ) {
      archer ??= buildArcher();
      archer.active = true;
      archer.group.visible = true;
      archer.x = actor.x - 0.65;
      archer.z = actor.z + (kind === 'ankleDrag' || kind === 'armDrag' ? -0.9 : 0.3);
      archer.yaw = actor.yaw;
      archer.pose = kind === 'holdBow' ? 'shoot' : kind === 'rideBack' ? 'sit' : 'lie';
      motion.takePose(archer);
      motion.travel(archer, 0);
      motion.poseActor(archer, 1, 0, 0);
      if (kind === 'rideBack') {
        const horse = actor.beside;
        if (!seat) {
          seat = new THREE.Object3D();
          seat.position.y = horse.y;
          horse.H.mesh.add(seat);
        }
        motion.linkActors(archer, { active: true, built: true, space: archer.space, yaw: horse.yaw, backSeat: seat }, kind, 2);
      } else if (kind !== 'holdBow') {
        actor.pose = kind === 'drag' ? 'crouch' : 'idle';
        if (kind === 'ankleDrag') actor.drawn = true;
        motion.linkActors(archer, actor, kind, 1.25);
      }
      return;
    }
    if (kind === 'beheading') {
      actor.inScene = true;
      motion.horseCue(actor, 'body', { headless: true });
      actor.pose = 'dead';
      return;
    }
    if (kind === 'castOffCloak') props.wear('cloak', actor, 'chest');
    if (kind === 'drink') props.inHand('cup', actor);
    if (kind === 'pullCord') props.inHand('cord', actor);
    motion.startAct(actor, kind);
  }

  function update(dt, t) {
    if (!study) return;
    elapsed += dt;
    if (archer?.group.visible) {
      motion.travel(archer, dt);
      motion.poseActor(archer, 1, dt, t);
      motion.applyActorLinks(dt);
    }
    if (!released && study === 'castOffCloak' && elapsed >= 0.96) {
      released = true;
      props.throwProp('cloak', actor.x + 0.95, ground(actor.x, actor.z) + 0.1, actor.z, 0.65);
    }
    if (!released && (study === 'drag' || study === 'ankleDrag' || study === 'armDrag' || study === 'shoulderCarry') && elapsed >= 1.4) {
      released = true;
      const back = study === 'drag',
        distance = back ? -1.8 : 2.4;
      actor.move = motion.newMove(
        actor,
        actor.x + distance * Math.sin(actor.yaw),
        actor.z + distance * Math.cos(actor.yaw),
        2.8,
        undefined,
        { back },
      );
    }
    props.update(dt);
  }
  return { clear, start, update };
}
