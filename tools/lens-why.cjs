// Says why a camera that steps aside (rendering/camera/shot-sight.js) still had something in its way: at each frame with a covered target it
// holds what the camera's forecast has at that second (`director.sight.foretold(t)`) against what is really there.
// Runs inside the page beside lens-sample.cjs (`lens-scan.cjs --why`). Changes nothing in the world.
'use strict';

const LENS_WHY = Object.freeze({
  camera: 0.25, // metres the camera, a face or a body may be off its foretold place before that is given as the cause
  face: 0.15,
  body: 0.15,
  mostNotes: 400, // frames kept of one film
  strays: 0.25, // metres somebody's feet or face may be off the foretold before it is told of them, though nobody is hidden by it
  straysFor: 0.3, // and seconds
  turned: 30, // degrees a face may look off the way it is foretold to
});

const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const medianOf = list => (list.length ? [...list].sort((a, b) => a - b)[list.length >> 1] : null);
const round = v => (v === null || v === undefined ? null : +v.toFixed(2));

/** The middle of a body's parts of one name, or null. */
function middleOf(body, part) {
  const found = body?.parts?.find(p => p.part === part);
  return found ? found.a.map((v, k) => (v + found.b[k]) / 2) : null;
}

/** How far what stands in the way is from the foretold: over the ground, and in how it is held. */
function offOf(live, own, invert) {
  if (live.kind === 'mesh') {
    const originOf = o => (o.invMatrix ? invert(o.invMatrix).slice(12, 15) : [0, 0, 0]),
      at = originOf(live);
    return { place: Math.min(...own.map(o => apart(at, originOf(o)))), shape: 0 };
  }
  const low = o => middleOf(o, 'legs') ?? middleOf(o, 'torso'),
    high = o => middleOf(o, 'shoulder') ?? middleOf(o, 'head'),
    [a, b] = [low(live), low(own[0])];
  return { place: Math.hypot(a[0] - b[0], a[2] - b[2]), shape: apart(high(live), high(own[0])) };
}

/** How far a point is from a stretch between two others. */
function besideStretch(p, a, b) {
  const way = b.map((v, k) => v - a[k]),
    long = way.reduce((sum, v) => sum + v * v, 0),
    share = long ? Math.max(0, Math.min(1, way.reduce((sum, v, k) => sum + v * (p[k] - a[k]), 0) / long)) : 0;
  return apart(
    p,
    a.map((v, k) => v + way[k] * share),
  );
}

/** Metres free between a body and the cone from an eye to a face; below nought where it covers some of the face. */
function gapOf(eye, point, body, faceRadius = 0.1) {
  const reach = apart(eye, point);
  let least = Infinity;
  for (let along = 0; along <= reach - Math.min(0.22, reach * 0.2); along += 0.05) {
    const at = eye.map((v, k) => v + ((point[k] - v) * along) / reach);
    for (const { a, b, radius } of body.parts) least = Math.min(least, besideStretch(at, a, b) - radius - (faceRadius * along) / reach);
  }
  return least;
}

/** What is nearest in the way at a frame, as a cause in a word: which of the forecast's figures was off, or none of them. */
function causeOf({ camera, face, body, foretold, seen, counted }, limits = LENS_WHY) {
  if (camera > limits.camera) return 'camera elsewhere';
  if (foretold === false) return 'not in the forecast';
  if (body?.place > limits.body) return 'blocker elsewhere';
  if (body?.shape > limits.body) return 'blocker held otherwise';
  if (face > limits.face) return 'face elsewhere';
  if (counted === false) return 'nobody the forecast has the shot about';
  return seen ? 'as foretold, and seen' : 'as foretold, and not seen';
}

/**
 * Notes, frame by frame, how far a film's camera, faces and blockers are from where its forecast has them.
 *
 * @param {object} app Page contract (`director`, `actors`).
 * @param {{ invertMatrix4: Function }} lens Exports of `lens-sample.cjs`.
 * @returns {{ note: (frame: object) => void, explain: (faults: object[]) => object[], strays: () => object[],
 *   faces: () => object[] }} `note` takes each frame
 *   of the sampler; `explain` gives each fault of the film a `why`: its `cause`, and the figures' medians over the fault; `strays`
 *   tells who was elsewhere than foretold, from when to when, how far at the most, what they did as it began, and
 *   how they stood then, live and told; `faces`, by what people did, how many degrees off the foretold way they looked.
 */
function createLensReasons(app, { invertMatrix4 }) {
  const notes = [],
    astray = new Map(), // by actor, the stretch under way
    stretches = [],
    looks = new Map(); // by what somebody does, how far their face is turned from the foretold way: `[frames, degrees in all, frames past the most]`

  const doingOf = actor =>
    actor ? `${actor.pose}${actor.move ? ' walking' : ''}${actor.act ? ' acting' : ''}${actor.fx_?.w > 0.01 ? ' fighting' : ''}` : '';

  // Which way somebody faces, and where their face is from where they stand: `[yaw, x, y, z]`.
  const faceAt = (who, at) => {
    const [x, y, z] = at.length === 16 ? [at[12], at[13] + 0.08, at[14]] : at;
    return [who.yaw, x - who.x, y - who.y, z - who.z].map(round);
  };

  function followFace(actor, bone, told) {
    const facing = told.heads.find(h => h.id === actor.id)?.facing;
    if (!facing) return;
    const long = Math.hypot(bone[8], bone[9], bone[10]) || 1,
      dot = (bone[8] * facing[0] + bone[9] * facing[1] + bone[10] * facing[2]) / long,
      off = (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI,
      key = `${doingOf(actor)}${actor.watch ? ' watching' : ''}`,
      seen = looks.get(key) ?? [0, 0, 0];
    looks.set(key, [seen[0] + 1, seen[1] + off, seen[2] + (off > LENS_WHY.turned ? 1 : 0)]);
  }

  function follow(told, t) {
    for (const body of told.obstacles) {
      const actor = body.kind === 'body' ? app.actors?.[body.actorId] : null;
      if (!actor?.active || !actor.head) continue;
      const [x, y, z] = body.parts.find(p => p.part === 'head').a,
        [fx, , fz] = body.parts.find(p => p.part === 'legs').a,
        bone = actor.head.matrixWorld.elements,
        feet = Math.hypot(actor.x - fx, actor.z - fz),
        face = apart([bone[12], bone[13] + 0.08, bone[14]], [x, y, z]);
      followFace(actor, bone, told);
      let stretch = astray.get(actor.id);
      if (Math.max(feet, face) <= LENS_WHY.strays) {
        astray.delete(actor.id);
        continue;
      }
      if (!stretch) {
        astray.set(
          actor.id,
          (stretch = {
            id: actor.id,
            from: t,
            to: t,
            feet: 0,
            face: 0,
            doing: doingOf(actor),
            lives: faceAt(actor, bone),
            told: faceAt(told.cast[actor.id], [x, y, z]),
          }),
        );
        stretches.push(stretch);
      }
      stretch.to = t;
      stretch.feet = Math.max(stretch.feet, feet);
      stretch.face = Math.max(stretch.face, face);
    }
  }

  // What a piece of the set in the way is, and where the line of sight meets it.
  function thingAt({ blockerId, dist }, eye, target) {
    const mesh = app.scene?.getObjectById?.(blockerId),
      reach = target ? apart(eye, target.point) : 0;
    if (!mesh || !reach) return null;
    const { index, attributes } = mesh.geometry;
    return {
      at: eye.map((v, k) => round(v + ((target.point[k] - v) * dist) / reach)),
      kind: mesh.isPieceBatch ? 'batch' : mesh.isInstancedMesh ? `${mesh.count} copies` : 'mesh',
      triangles: Math.round((index?.count ?? attributes.position.count) / 3),
      of: [mesh.parent?.name, mesh.parent?.parent?.name].filter(Boolean).join(' < '),
      copies: told => told.filter(o => o.id === blockerId).length,
    };
  }

  function note(frame) {
    const told = app.director.sight?.foretold?.(frame.t);
    if (!told) return;
    follow(told, frame.t);
    const hits = frame.lens?.hits ?? [];
    if (!hits.length || notes.length >= LENS_WHY.mostNotes) return;
    const { eye, targets, obstacles } = frame.live;
    for (const hit of hits) {
      const target = targets.find(o => o.id === hit.targetId),
        head = told.heads.find(o => o.id === hit.targetId),
        live = obstacles.filter(o => (o.actorId ?? o.objectId) === hit.blockerId),
        own = told.obstacles.filter(o => (o.actorId ?? o.id) === hit.blockerId),
        actor = app.actors?.[hit.blockerId];
      const thing = hit.blockerKind === 'mesh' ? thingAt(hit, eye, target) : null;
      if (thing) thing.copies = thing.copies(told.obstacles);
      notes.push({
        thing,
        t: frame.t,
        key: `${hit.targetId}:${hit.blocker}`,
        status: told.status,
        camera: apart(eye, told.eye),
        face: target?.kind === 'head' && head ? apart(target.point, head.point) : 0,
        body: live.length && own.length ? offOf(live[0], own, invertMatrix4) : null,
        gaps:
          live[0]?.parts && own[0]?.parts && target && head
            ? [gapOf(eye, target.point, live[0]), gapOf(told.eye, head.point, own[0])]
            : null,
        foretold: own.length > 0 || hit.blockerKind === 'ground',
        counted: told.counted.includes(hit.targetId),
        seen: told.hides.some(([target, by]) => target === hit.targetId && (by === hit.blockerId || hit.blockerKind === 'ground')),
        doing: doingOf(actor),
      });
    }
  }

  function explain(faults) {
    return faults.map(fault => {
      const key = `${fault.targetId}:${fault.blocker}`,
        of = notes.filter(n => n.key === key && n.t >= fault.t - 0.01 && n.t <= fault.t + fault.duration + 0.01);
      if (!of.length) return fault;
      const why = {
        status: of[0].status,
        camera: round(medianOf(of.map(n => n.camera))),
        face: round(medianOf(of.map(n => n.face))),
        body: of[0].body && {
          place: round(medianOf(of.filter(n => n.body).map(n => n.body.place))),
          shape: round(medianOf(of.filter(n => n.body).map(n => n.body.shape))),
        },
        gaps: of[0].gaps && [0, 1].map(k => round(medianOf(of.filter(n => n.gaps).map(n => n.gaps[k])))),
        foretold: of[0].foretold,
        counted: of.filter(n => n.counted).length * 2 > of.length,
        seen: of.filter(n => n.seen).length * 2 > of.length,
        doing: of[0].doing,
        thing: of[0].thing,
      };
      return { ...fault, why: { cause: causeOf(why), ...why } };
    });
  }

  const strays = () =>
    stretches
      .filter(s => s.to - s.from >= LENS_WHY.straysFor)
      .map(s => ({ ...s, from: round(s.from), to: round(s.to), feet: round(s.feet), face: round(s.face) }));

  const faces = () => [...looks].map(([doing, [frames, sum, past]]) => ({ doing, frames, off: Math.round(sum / frames), past }));

  return { note, explain, strays, faces };
}

module.exports = { LENS_WHY, causeOf, createLensReasons };
