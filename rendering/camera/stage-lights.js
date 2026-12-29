/**
 * The lights and the framing of a played scene: faces that can be read by night, edges that stand out, and the same shot on a narrow
 * screen.
 *
 * ```js
 * const lights = createStageLights({ fill: new THREE.SpotLight(), rim: new THREE.SpotLight(), bounce: new THREE.PointLight() });
 * lights.update(new THREE.Vector3(0, 1.7, 4), new THREE.Vector3(0, 1.5, 0), false, 0, dt); // the camera, what it looks at, indoors, the share of day
 * ```
 *
 * @level world
 * @need faces that can be seen when a film's scene plays at night
 * @module
 */

import * as THREE from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * Lights for a filmed stage, moved with its camera each frame: a fill over the stage by night that becomes a key beside the lens
 * for a closer shot (and for a near shot by day, so a face with the sun behind it is read). By night the key stands well to one
 * side, as the moon or a lamp would, in every shot near enough to know a face in: light from overhead shows the paving and leaves
 * the people on it black. A rim behind the players by night, low and to the other side, so dark clothes against dark ground keep
 * an edge; and the warm light a fire behind the players throws back at them from the lens's side. Each keeps its strength on the
 * subject whatever the lens's distance. A jump of the lens is a cut, where the lights take their new strength and side at once.
 *
 * @param {object} options
 * @param {THREE.SpotLight} options.fill The fill and key (a spot whose cone becomes a half-sphere when it is a fill).
 * @param {THREE.SpotLight} options.rim The rim.
 * @param {THREE.PointLight} options.bounce The fire's bounce.
 * @param {{ position: THREE.Vector3, intensity: number, on: boolean }} [options.fire] The brightest fire near the stage.
 * @param {THREE.ColorRepresentation} [options.moonColor=0xa9bfe6] The colour of the fill, the rim and the key by night; a fire near the players warms it.
 * @param {THREE.ColorRepresentation} [options.cloudFill=0x202226] The fill's and the rim's under a closed sky: no moonlight pools on a stage that
 *   has none, its floor left to the windows and fires,
 * @param {THREE.ColorRepresentation} [options.cloudKey=0x8d949e] and the key's, which only greys: a face is read under a closed sky too.
 * @param {() => number} [options.nightStrength] How strong this place's key is by night, 1 as tuned.
 * @param {() => (THREE.Vector3|null)} [options.sunDirection] The way to the sun, null where it does not shine (a room): a lens that looks towards it by day has a stronger key, from further off.
 * @param {THREE.Color} [options.dayColor] The key's colour by day.
 * @param {object} [options.tuning] Overrides of the constants below.
 * @param {THREE.Color} [options.flameColor] The fire's colour, where the fire names none.
 */
export function createStageLights({
  fill,
  rim,
  bounce,
  fire = { position: new THREE.Vector3(), intensity: 0, on: false, color: null, flicker: 1 },
  moonColor = 0xa9bfe6,
  cloudFill = 0x202226,
  cloudKey = 0x8d949e,
  nightStrength = () => 1,
  sunDirection = () => null,
  dayColor = new THREE.Color(0xfff0dc),
  flameColor = new THREE.Color(0xffa654),
  tuning = {},
}) {
  const settings = {
    key: 0.42, // a closer shot's key light: its strength where the subject stands (gentle enough to preserve facial relief)
    keyNear: 5, // a near shot has the key too, in full at keyNear metres from its aim, none past keyFar, by day
    keyFar: 9,
    keyDay: [0.6, 0.9], // from this daylight to this one
    sunAhead: [0.25, 0.8], // how squarely the lens looks into the sun, from where the people before it turn dark to where they are black,
    againstSun: 9, // and how much stronger the key then is: no further off than ever, or its cone shows as a disc on the rock behind them
    nightFill: 1.2, // the fill over a night stage: its strength where the camera looks,
    duskKey: 0.78, // and how much stronger a closer shot's key is as the daylight goes,
    nightKey: 7, // and the key of any shot by night,
    nightFrom: [0.7, 0.35], // coming in from this daylight to this one,
    nightNear: 15, // in full for a lens this near its aim, none past nightFar
    nightFar: 27,
    nightAside: 0.95, // it stands this far to the side, as a share of its way towards the lens,
    nightUp: 0.5, // and this far up: under the brow, and grazing the ground
    nightReach: 0.6, // as far from the subject as this share of the lens's distance, and at least keyReach,
    nightSpread: 0.95, // its cone taking in this share of the lens's distance round the aim: whoever the picture holds,
    nightCut: 2.2, // and it reaches this many times the subject's distance, so that the ground behind them is no black hole
    lampSide: 0.2, // a fire at least this near, as a share of bounceReach, has the key come from its side
    lampWarm: 0.55, // and lends it up to this share of its colour
    fillUp: 4.5, // the fill hangs at least this far above the stage, and higher by this share of the lens's distance
    fillRise: 0.3,
    fillRoom: 12, // a lens nearer its aim than this hangs the fill lower in step, down to this share of fillUp
    fillLowest: 0.3,
    fillWide: 0.65, // over a stage of players who stand fillFor metres and more to either side it hangs this share of the way to the lens, to light
    fillFor: 6, // the side of them that is seen, and not their backs
    decay: 1.2, // how the lights fall off with distance
    keyUp: 1.05, // how far above the lens the key hangs, and how far to one side, in metres
    keyAside: 1.55,
    keySide: 0.8, // the key stands this share of the way from the subject to the lens,
    keyReach: 4.8, // but never further from the subject than this many metres
    keyTop: 3.6, // held in close, it rises in step, up to this many metres over the lens
    keySpread: 1.75, // its cone takes in this many metres round the aim at the subject's distance,
    pictured: 0.3, // tangent of the angle from the middle of the picture within which somebody counts as looked at,
    aimedAt: [0.72, 1.5], // and the shares of the way to the aim between which they stand at it,
    before: 0.3, // or before it, from this share on
    keySoft: 0.72, // its outer part, by this share of the cone's angle, fading softly across cheekbones and brow
    keyCut: 1.5, // and it reaches this many times the subject's distance, fading before
    fillRange: 48, // the fill by night reaches this many metres,
    fillCone: Math.PI / 2, // pointing straight down with its cone opened to a half-sphere
    fillSoft: 0.05,
    rim: 6, // the rim's strength where the players stand
    rimBack: 0.35, // how far behind them, as a share of the lens's distance, between these many metres,
    rimNearest: 3,
    rimFurthest: 12,
    rimUp: 1.2, // how far above the aim, and higher by this share of the lens's distance
    rimRise: 0.05, // (held low, it catches those who stand and passes over the ground between them)
    rimStage: 0.6, // players no further from the aim than this share of the lens's distance are lit by it too, wherever between them the lens looks,
    rimStanding: 1, // the cone twice as wide as they stand and this many metres more, for its outer part is soft
    rimLift: 0.5, // and aimed over their heads by this share of how wide they stand, so that the ground before the lamp lies outside it
    rimSpread: 0.35, // the width its cone takes in at the players, as a share of the lens's distance, at least rimLeast metres
    rimLeast: 1.6,
    rimSoft: 0.9, // its cone fading out over this share of its angle, so the pool it throws on the ground past them has no edge
    rimAside: 0.7, // and to one side, as a share of how far behind
    rimCut: 1.4, // it reaches this many times its distance to them, fading before
    bounce: 0.45, // the warm light thrown back by a fire behind the players: this share of the fire's own light on them,
    bounceAt: 0.45, // from this share of the way from them to the lens, at most bounceNearest metres off
    bounceNearest: 3,
    bounceUp: 0.6, // and this far above the aim
    bounceClear: 1.8, // minimum distance in metres between the bounce fill and any active cast actor's head/shoulders
    bounceReach: 14, // a fire further than this from the players throws nothing back
    cutJump: 2.5, // metres the lens moves in one frame that make a cut
    ...tuning,
  };
  const keyAtSubject = (1 - settings.keyCut ** -4) ** 2, // the share of its strength the fading leaves it at the subject
    nightAtSubject = (1 - settings.nightCut ** -4) ** 2;
  const back = new THREE.Vector3(),
    key = new THREE.Vector3(),
    lastLens = new THREE.Vector3(),
    stood = new THREE.Vector3(), // where the players stand on the way to the aim
    toFire = new THREE.Vector3(),
    stage = new THREE.Vector3(), // the middle of those the rim lights,
    rimTint = new THREE.Color(),
    nightTint = new THREE.Color(),
    bounceTint = new THREE.Color(),
    moonlight = new THREE.Color(moonColor), // the fill's and the rim's colour under the sky there is now,
    keyLight = new THREE.Color(moonColor), // and the key's
    closedFill = new THREE.Color(cloudFill),
    closedKey = new THREE.Color(cloudKey);
  let clock = 0,
    stageWide = 0, // and how far from it the outermost stands
    keySide = 1, // which side of the lens the key stands on, and the rim: kept from one cut to the next
    rimSide = 1,
    depth = 1; // how far along the lens's look the players stand, as a share of the way to its aim: read at a cut

  // Points a light standing where it is: at `subject` as a key, its cone taking in `spread` metres round it; with none, straight
  // down as a fill. `share`: how much of a key it is, between the two, so that a lens coming in by night opens no hole in the fill.
  function aim(light, subject, spread = settings.keySpread, share = 1, cut = settings.keyCut) {
    light.target.position.copy(light.position);
    light.target.position.y -= 1;
    light.angle = settings.fillCone;
    light.penumbra = settings.fillSoft;
    light.distance = settings.fillRange;
    if (!subject) return;
    const reach = light.position.distanceTo(subject);
    light.target.position.lerp(subject, share);
    light.angle = lerp(light.angle, Math.atan(spread / reach), share);
    light.penumbra = lerp(light.penumbra, settings.keySoft, share);
    light.distance = lerp(light.distance, reach * cut, share);
  }
  // The side the light comes from is the near fire's, else the one across from the rim. By day both stand where they always do.
  function takeSides(lens, look, night) {
    keySide = rimSide = 1;
    if (night <= 0) return;
    toFire.subVectors(fire.position, look);
    const lit = fire.on && 1 - toFire.length() / settings.bounceReach > settings.lampSide;
    keySide = lit && toFire.x * (lens.z - look.z) + toFire.z * (look.x - lens.x) > 0 ? 1 : -1;
    rimSide = -keySide;
  }
  // A lens that looks past somebody's shoulder at a wall or the ground has nobody at its aim: a key set for that would light the
  // stone and leave the person black before it, so it is set for the last one who stands before the aim.
  function takeDepth(lens, aimed, actors) {
    const long = lens.distanceTo(aimed);
    depth = 1;
    if (!actors || long < 0.5) return;
    let last = 0;
    back.subVectors(aimed, lens).divideScalar(long);
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a || !a.active) continue;
      const x = a.x - lens.x,
        y = a.y + (a.height || 1.8) * 0.7 - lens.y,
        z = a.z - lens.z,
        far = x * back.x + y * back.y + z * back.z;
      if (far <= 0 || x * x + y * y + z * z > far * far * (1 + settings.pictured * settings.pictured)) continue;
      const share = far / long;
      if (share >= settings.aimedAt[0] && share <= settings.aimedAt[1]) return;
      if (share < settings.aimedAt[0] && share >= settings.before) last = Math.max(last, share);
    }
    if (last) depth = last;
  }
  // The middle of the players round the aim, and how far apart they stand across the view, from `back` (from the lens to its aim, level).
  function findStage(subject, reach, actors, ease) {
    const most = settings.rimStage * reach;
    let left = 0,
      right = 0,
      near = 0,
      far = 0;
    if (actors)
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        if (!a || !a.active || a.pose === 'dead') continue;
        const dx = a.x - subject.x,
          dz = a.z - subject.z;
        if (dx * dx + dz * dz > most * most) continue;
        const across = dx * back.z - dz * back.x,
          along = dx * back.x + dz * back.z;
        left = Math.min(left, across);
        right = Math.max(right, across);
        near = Math.min(near, along);
        far = Math.max(far, along);
      }
    const across = (left + right) / 2,
      along = (near + far) / 2;
    toFire.set(subject.x + across * back.z + along * back.x, subject.y, subject.z - across * back.x + along * back.z);
    stage.lerp(toFire, ease);
    stageWide += ((right - left) / 2 - stageWide) * ease;
  }
  function lightRim(eye, look, reach, night, flameRim, ease) {
    const behind = clamp(reach * settings.rimBack, settings.rimNearest, settings.rimFurthest) + stageWide; // the wider they stand, the further off, to reach them all alike
    back.set(look.x - eye.x, 0, look.z - eye.z).normalize();
    rim.position.copy(look).addScaledVector(back, behind);
    rim.position.x -= back.z * behind * settings.rimAside * rimSide;
    rim.position.z += back.x * behind * settings.rimAside * rimSide;
    rim.position.y += settings.rimUp + settings.rimRise * reach;
    rim.target.position.copy(look);
    rim.target.position.y += settings.rimLift * stageWide;
    const dist = rim.position.distanceTo(look);
    rim.angle = Math.atan(Math.max(settings.rimLeast, reach * settings.rimSpread, 2 * stageWide + settings.rimStanding) / dist);
    rim.penumbra = settings.rimSoft;
    rim.distance = Math.hypot(dist, stageWide) * settings.rimCut;
    const reaches = (1 - (dist / rim.distance) ** 4) ** 2; // the share of its strength the fading leaves it there
    const warmShare = clamp(flameRim * 1.15, 0, 0.85);
    rimTint.copy(moonlight).lerp(fire.color || flameColor, warmShare);
    rim.color.copy(rimTint);
    const rimDrive = Math.max(night, flameRim * 0.65);
    rim.intensity += ((settings.rim * rimDrive * dist ** settings.decay) / reaches - rim.intensity) * ease;
  }
  function lightBounce(eye, look, reach, ease, actors) {
    toFire.subVectors(fire.position, look);
    const rawDist = toFire.length(),
      fireDist = Math.max(1.1, rawDist),
      proximity = fire.on ? 1 - clamp(rawDist / settings.bounceReach, 0, 1) : 0;
    if (rawDist > 1e-3) toFire.divideScalar(rawDist);
    else toFire.set(0, 1, 0);
    // A practical flame beside or in front of the players throws warm key-side fill onto their faces; one behind them throws warm bounce back.
    const facingAlign = toFire.dot(back),
      directionalShare = facingAlign >= 0 ? 0.42 + 0.58 * facingAlign : 0.68 + 0.32 * -facingAlign,
      flicker =
        fire.flicker ?? 1 + 0.11 * Math.sin(clock * 7.3 + fire.position.x * 1.7) + 0.06 * Math.sin(clock * 17.9 + fire.position.z * 2.3);
    bounce.position.copy(look).lerp(eye, Math.min(settings.bounceAt, settings.bounceNearest / Math.max(reach, 0.01)));
    if (proximity > 0) {
      bounce.position.x += toFire.x * Math.min(1.1, rawDist * 0.28);
      bounce.position.z += toFire.z * Math.min(1.1, rawDist * 0.28);
    }
    bounce.position.y += settings.bounceUp;
    // Never park the bounce point light centimetres from a foreground actor's head or shoulders: pull it back toward the
    // lens when an active actor sits within bounceClear so inverse-distance falloff cannot blow out their skin or armour.
    if (actors && actors.length && reach > 0.5) {
      const clearSq = settings.bounceClear * settings.bounceClear,
        invReach = 1 / reach,
        toCamX = (eye.x - look.x) * invReach,
        toCamY = (eye.y - look.y) * invReach,
        toCamZ = (eye.z - look.z) * invReach,
        maxY = Math.max(bounce.position.y, eye.y + 0.4);
      for (let step = 0; step < 3; step++) {
        let tooClose = false;
        for (let i = 0; i < actors.length; i++) {
          const a = actors[i];
          if (!a || !a.active || a.pose === 'dead') continue;
          const dx = bounce.position.x - a.x,
            dy = bounce.position.y - (a.y + (a.height || 1.8) * 0.85),
            dz = bounce.position.z - a.z;
          if (dx * dx + dy * dy + dz * dz < clearSq) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) break;
        bounce.position.x += toCamX * settings.bounceClear;
        bounce.position.y = Math.min(maxY, bounce.position.y + Math.max(0.25, toCamY * settings.bounceClear));
        bounce.position.z += toCamZ * settings.bounceClear;
      }
    }
    bounceTint.copy(fire.color || flameColor);
    bounce.color.copy(bounceTint);
    const near = Math.max(0.5, bounce.position.distanceTo(look)),
      decay = bounce.decay ?? 2,
      target =
        (settings.bounce * proximity * directionalShare * fire.intensity * flicker * near ** Math.max(0, decay - 0.35)) / fireDist ** 1.65;
    bounce.distance = near * 2.8;
    bounce.intensity += (target - bounce.intensity) * ease;
    return proximity * clamp(0.35 + 0.65 * Math.max(0, facingAlign), 0, 1) * clamp(fire.intensity / 6, 0, 1.2);
  }

  /**
   * Places and sets the lights for a lens at `lens` looking at `aimed` this frame. `closer`: a closer shot (a key in full, and eased in
   * faster); `day`: the share of daylight, 0 to 1; `dt`: seconds since the last frame; `actors`: optional active cast list kept
   * clear of the fire-bounce point light. Returns whether the lens jumped (a cut).
   */
  function update(lens, aimed, closer, day, dt, actors = null) {
    const cut = lastLens.distanceToSquared(lens) > settings.cutJump * settings.cutJump,
      night = 1 - day,
      dark = sstep(settings.nightFrom[0], settings.nightFrom[1], day); // how much of a night's key it is
    lastLens.copy(lens);
    if (cut) takeDepth(lens, aimed, dark > 0 ? actors : null);
    const subject = stood.copy(lens).lerp(aimed, lerp(1, depth, dark));
    if (cut) takeSides(lens, subject, dark);
    back.set(subject.x - lens.x, 0, subject.z - lens.z).normalize();
    const reach = lens.distanceTo(subject),
      sun = sunDirection(),
      facesSun = sun ? day * sstep(settings.sunAhead[0], settings.sunAhead[1], back.dot(sun)) : 0,
      room = 1 - clamp(reach / settings.fillRoom, 0, 1) ** 2,
      held = Math.max(1, (settings.keySide * reach) / Math.max(settings.keyReach, settings.nightReach * reach * dark)), // how many times nearer the subject the key is held than its share
      keyOut = (settings.keySide * reach) / held,
      keyUp = lerp(Math.min(settings.keyUp * held, settings.keyTop), settings.nightUp * keyOut, dark),
      keyAside = lerp(settings.keyAside * clamp(reach / 3.0, 0.52, 1), settings.nightAside * keyOut, dark),
      keyed = closer
        ? 1
        : Math.max(
            sstep(settings.keyFar, settings.keyNear, reach) * sstep(settings.keyDay[0], settings.keyDay[1], day),
            sstep(settings.nightFar, settings.nightNear, reach) * dark,
          ),
      ease = cut ? 1 : Math.min(1, dt * (closer ? 12 : 2.6));
    findStage(subject, reach, actors, ease);
    // where the key stands beside the lens, and where the fill hangs over the stage: the light moves between them as the shot
    // comes in, and by day is aimed at the subject as soon as it is any part a key
    key.copy(subject).lerp(lens, settings.keySide / held);
    key.y += keyUp;
    key.addScaledVector(back.set(lens.z - subject.z, 0, subject.x - lens.x).normalize(), keyAside * keySide);
    fill.position.copy(subject).lerp(lens, Math.max(lerp(0.3, 0.85, room), settings.fillWide * clamp(stageWide / settings.fillFor, 0, 1)));
    fill.position.y += Math.max(settings.fillUp * clamp(reach / settings.fillRoom, settings.fillLowest, 1), settings.fillRise * reach);
    fill.position.lerp(key, keyed);
    aim(
      fill,
      keyed > 0 ? subject : null,
      Math.max(settings.keySpread, settings.nightSpread * reach * dark),
      closer ? 1 : lerp(1, keyed, dark),
      lerp(settings.keyCut, settings.nightCut, dark),
    );
    const byDay = (reach / held) * Math.sqrt((keyOut * keyOut + keyUp * keyUp) / (keyOut * keyOut + settings.keyUp * settings.keyUp)),
      keyReach = lerp(byDay, fill.position.distanceTo(subject), dark),
      strength =
        settings.nightFill * night * (1 - keyed * dark) * fill.position.distanceTo(subject) ** settings.decay +
        (keyed *
          settings.key *
          (1 + night * lerp(settings.duskKey, settings.nightKey * nightStrength(), dark) + facesSun * settings.againstSun) *
          keyReach ** settings.decay) /
          lerp(keyAtSubject, nightAtSubject, dark);
    clock += Math.max(0, Math.min(dt, 0.1));
    fill.intensity += (strength - fill.intensity) * ease;
    back.set(subject.x - lens.x, 0, subject.z - lens.z).normalize();
    const flameRim = lightBounce(lens, subject, reach, cut ? 1 : Math.min(1, dt * 9), actors);
    nightTint
      .copy(moonlight)
      .lerp(keyLight, keyed * dark)
      .lerp(fire.color || flameColor, clamp(flameRim, 0, 1) * settings.lampWarm * keyed * dark);
    fill.color.lerpColors(nightTint, dayColor, day);
    lightRim(lens, stage, reach, night, flameRim, ease);
    return cut;
  }

  function overcast(share) {
    moonlight.set(moonColor).lerp(closedFill, share);
    keyLight.set(moonColor).lerp(closedKey, share);
  }

  return { update, aim, overcast };
}

/**
 * Frames a shot made for a wide screen on a narrower one: the camera draws back along its line of sight until about the same width
 * of the stage is in view, as far as it can go before `blocked(x, y, z)`; what width that leaves out, a wider lens takes in.
 * The returned function moves `shot.p` (from its aim `shot.l`), eases `shot.drawn` (set it to -1 as a film begins; none is the same) and returns the lens in degrees.
 *
 * @param {object} [options]
 * @param {(x: number, y: number, z: number) => boolean} options.blocked Whether the camera cannot stand there.
 * @param {number} [options.stageAspect=1.5] Width over height of the screen the shots were made for.
 * @param {number} [options.keepWidth=0.85] The share of that width to keep in view.
 * @param {number} [options.keepLens=0.55] The share of a long lens that is kept.
 * @param {number} [options.maxDrawBack=2.2] Times farther than the shot the camera may go.
 * @param {number} [options.drawStep=0.5] Metres between two places tried.
 * @param {number} [options.widestLens=94] The widest lens, degrees.
 */
export function createNarrowFraming({
  blocked,
  stageAspect = 1.5,
  keepWidth = 0.85,
  keepLens = 0.55,
  maxDrawBack = 2.2,
  drawStep = 0.5,
  widestLens = 94,
} = {}) {
  const back = new THREE.Vector3();
  return function frameNarrow(shot, longLens, dt, baseFov, wideFov, aspect) {
    const lens = baseFov - longLens * keepLens,
      framed = Math.tan(((wideFov - longLens) * Math.PI) / 360) * stageAspect,
      seen = Math.tan((lens * Math.PI) / 360) * aspect,
      need = (keepWidth * framed) / seen, // how many times wider the view must be
      reach = back.subVectors(shot.p, shot.l).length();
    if (need <= 1 || reach < 1e-3) return lens;
    back.divideScalar(reach);
    const want = reach * (Math.min(maxDrawBack, need) - 1);
    let free = 0;
    while (free < want) {
      const s = Math.min(want, free + drawStep);
      if (blocked(shot.p.x + back.x * s, shot.p.y + back.y * s, shot.p.z + back.z * s)) break;
      free = s;
    }
    shot.drawn = shot.drawn >= 0 ? shot.drawn + (free - shot.drawn) * Math.min(1, dt * 4) : free;
    shot.p.addScaledVector(back, shot.drawn);
    const left = need / (1 + shot.drawn / reach);
    return left <= 1 ? lens : Math.min(widestLens, (Math.atan(Math.tan((lens * Math.PI) / 360) * left) * 360) / Math.PI);
  };
}
