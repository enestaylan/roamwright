/**
 * Energy beam controller: manages cast-point gathering, arcing/writhing energy ribbons, rival
 * counter-beams meeting mid-air between casters, impact splashes, defensive wards, bloom boost,
 * and optional short-shot delegation to physical projectiles.
 * @module
 */

import * as THREE from 'three';
import { clamp, lerp } from '../math/scalar.js';
import { createEnergyStreamPool } from './energy-stream.js';

const GATHER = 0.35, // seconds energy draws in before leaving the caster (capped at 25% of duration)
  NEAR_GROUND = 3, // impact height below which ground dust is raised (metres)
  WINGED_BREATH = 1.7, // beam girth multiplier for winged/dragon casters
  SHADOW_RATE = 0.6; // particle emission share for dark-smoke streams

/**
 * Default beam kinematics by kind: head speed (m/s), arc height share, lateral writhe (m), and flame flag.
 */
export const DEFAULT_BEAM_STYLES = Object.freeze({
  fire: { speed: 75, arc: 0.03, writhe: 0.45, flame: true },
  ice: { speed: 130, arc: 0, writhe: 0.1 },
  dark: { speed: 65, arc: -0.02, writhe: 0.8 },
  violet: { speed: 80, arc: 0.02, writhe: 0.6 },
  gold: { speed: 110, arc: 0.015, writhe: 0.25 },
  shadow: { speed: 30, arc: 0.04, writhe: 0.5 },
  earth: { speed: 22, arc: 0, writhe: 0.3 },
});

/**
 * Fallback kinematics when a beam kind is not listed in `styles`.
 */
export const DEFAULT_BEAM_STYLE = Object.freeze({ speed: 95, arc: 0.02, writhe: 0.35 });

/**
 * Generic linear RGB beam colour palette used when a world supplies no custom colour table.
 */
export const DEFAULT_BEAM_COLORS = Object.freeze({
  white: [1.0, 0.96, 0.9],
  fire: [1.0, 0.55, 0.16],
  ice: [0.65, 0.88, 1.0],
  dark: [0.35, 0.16, 0.55],
  violet: [0.72, 0.34, 0.95],
  gold: [1.0, 0.82, 0.32],
  shadow: [0.055, 0.062, 0.09],
  earth: [0.65, 0.52, 0.36],
});

/**
 * Creates a pooled energy-beam manager bound to `scene`.
 * @param {object} options
 * @param {THREE.Object3D} options.scene Scene receiving the pre-allocated energy ribbon group.
 * @param {Record<string, object>} [options.actors] Actor table keyed by id.
 * @param {(spec: any, out: THREE.Vector3) => THREE.Vector3} [options.resolvePos] Resolves non-actor target specs into `out`.
 * @param {(x: number, z: number) => number} [options.groundAt] Ground height sampler.
 * @param {() => number} [options.getQualityFx] Returns current particle density multiplier (`0..1`).
 * @param {Record<string, object>} [options.styles] Kinematics table per beam kind.
 * @param {object} [options.defaultStyle] Fallback beam kinematics.
 * @param {Record<string, [number, number, number]>} [options.colors] RGB colour table per beam kind.
 * @param {[number, number, number]} [options.darkTint] Ribbon tint for `darkKind` beams.
 * @param {string} [options.darkKind] Beam kind rendered as dark smoke rather than additive light (default `'shadow'`).
 * @param {string} [options.wingedKind] Actor `kind` that breathes from its neck bone and widens the stream (default `'dragon'`).
 * @param {number} [options.capacity] Ribbon pool capacity (default `8`).
 * @param {number} [options.segments] Ribbon segment count (default `32`).
 * @param {(r: number, g: number, b: number) => { move: Function, release: Function } | null} [options.acquireLight] Optional travelling light-spill allocator.
 * @param {(from: any, to: any, dur: number) => boolean} [options.routeShortBeam] Optional delegate for short `'white'` projectile shots.
 * @param {(dt: number) => void} [options.onBeforeUpdate] Hook invoked at the start of `update(dt)`.
 * @param {Function} [options.onGatherDark] Emits one dark-smoke gather puff.
 * @param {Function} [options.onGatherParticle] Emits one additive gather mote.
 * @param {Function} [options.onSplashDark] Emits one dark-smoke splash puff.
 * @param {Function} [options.onSplashParticle] Emits one additive splash spark.
 * @param {Function} [options.onStreamDark] Emits one dark-smoke stream puff.
 * @param {Function} [options.onStreamParticle] Emits one additive stream mote.
 * @param {Function} [options.onWardParticle] Emits one additive defensive-ward spark.
 * @param {Function} [options.onHeadParticle] Emits one additive beam-head spark.
 * @param {Function} [options.onLand] Called once when the beam head arrives on target or meets a rival beam.
 * @param {Function} [options.onScar] Called when a non-dark beam expires on its target, as `(kind, x, y, z, size, burns)`:
 *   the beam's blow lands, so it burns (ground-marks.js `addMark`).
 * @param {(x: number, z: number, radius: number) => void} [options.onAlarm] Crowd alarm callback.
 * @param {(actor: object, dust: number, sweat: number, blood: number, scorch: number) => void} [options.onWear] Progressive battle-wear callback.
 * @param {(actor: object, dirX: number, dirZ: number) => void} [options.onBrace] Applies directional brace state to a warding or straining actor.
 * @param {(boost: number) => void} [options.onBloomBoost] Receives the eased bloom boost level each frame.
 * @param {() => number} [options.onClear] Optional hook invoked on `clear()`.
 * @param {() => number} [options.random] Random source in `[0, 1)` (defaults to live `Math.random`).
 * @returns {{ start: Function, update: (dt: number) => void, clear: () => void, dispose: () => void, beams: object[], ribbons: object }}
 */
export function createEnergyBeams({
  scene,
  actors = {},
  resolvePos = (spec, out) => (Array.isArray(spec) ? out.set(spec[0], spec[1], spec[2]) : out.set(0, 0, 0)),
  groundAt = () => 0,
  getQualityFx = () => 1,
  styles = DEFAULT_BEAM_STYLES,
  defaultStyle = DEFAULT_BEAM_STYLE,
  colors = DEFAULT_BEAM_COLORS,
  darkTint = DEFAULT_BEAM_COLORS.shadow,
  darkKind = 'shadow',
  wingedKind = 'dragon',
  capacity = 8,
  segments = 32,
  acquireLight = null,
  routeShortBeam = null,
  onBeforeUpdate = null,
  onGatherDark = null,
  onGatherParticle = null,
  onSplashDark = null,
  onSplashParticle = null,
  onStreamDark = null,
  onStreamParticle = null,
  onWardParticle = null,
  onHeadParticle = null,
  onLand = null,
  onScar = null,
  onAlarm = null,
  onWear = null,
  onBrace = null,
  onBloomBoost = null,
  onClear = null,
  random = () => Math.random(),
} = {}) {
  const ribbons = createEnergyStreamPool({ capacity, segments });
  scene?.add(ribbons.group);
  const beams = [];
  const _from = new THREE.Vector3(),
    _to = new THREE.Vector3(),
    _other = new THREE.Vector3(),
    _dir = new THREE.Vector3(),
    _side = new THREE.Vector3(),
    _up = new THREE.Vector3(),
    _p = new THREE.Vector3();
  let clock = 0,
    bloomBoost = 0;

  const actorOf = spec => (typeof spec === 'string' && spec[0] !== '@' ? actors[spec] : null);

  function castFrom(spec, out) {
    const a = actorOf(spec);
    if (a && a.kind === wingedKind && a.neck) return a.neck[2].localToWorld(out.set(0, 2.45, 3.3));
    if (a && a.handR && a.pose !== 'dead') {
      a.handR.getWorldPosition(out);
      return a.pose === 'cast' ? out.lerp(a.handL.getWorldPosition(_p), 0.5) : out;
    }
    return resolvePos(spec, out);
  }

  function strikeAt(spec, out) {
    const a = actorOf(spec);
    return a && a.kind === wingedKind ? out.copy(a.group.position) : resolvePos(spec, out);
  }

  function answering(b) {
    if (typeof b.from !== 'string' || typeof b.to !== 'string') return null;
    for (let i = 0; i < beams.length; i++) {
      const o = beams[i];
      if (o !== b && o.from === b.to && o.to === b.from && o.t > o.gather && o.t < o.dur) return o;
    }
    return null;
  }

  function onPath(b, S, u, len, out) {
    const pinned = Math.sin(Math.PI * u),
      lift = S.arc * len * 4 * u * (1 - u),
      w = S.writhe * pinned * Math.min(1, len / 20);
    return out
      .copy(_from)
      .addScaledVector(_dir, u * len)
      .addScaledVector(_up, lift + Math.sin(u * 9 - b.t * 11 + b.seed) * w * 0.6)
      .addScaledVector(_side, Math.sin(u * 7 + b.t * 8 + b.seed * 2) * w);
  }

  function start(kind, from, to, dur) {
    if (kind === 'white' && routeShortBeam?.(from, to, dur)) return;
    const color = kind === darkKind ? darkTint : colors[kind] || colors.white || DEFAULT_BEAM_COLORS.white;
    const peak = Math.max(color[0], color[1], color[2]);
    const ribbon = ribbons.acquire();
    ribbon?.color.setRGB(color[0], color[1], color[2]);
    const spill = kind === darkKind || !acquireLight ? null : acquireLight(color[0] / peak, color[1] / peak, color[2] / peak);
    const beam = {
      kind,
      from,
      to,
      dur,
      t: 0,
      acc: 0,
      seed: random() * Math.PI * 2,
      gather: Math.min(GATHER, dur * 0.25),
      kick: false,
      landed: false,
      ribbon,
      spill,
      length: 0,
      style: styles[kind] || defaultStyle,
      sample: (u, out) => onPath(beam, beam.style, u, beam.length, out),
    };
    beams.push(beam);
  }

  function releaseBeam(beam) {
    beam.ribbon?.release();
    beam.spill?.release();
  }

  function clear() {
    for (let i = 0; i < beams.length; i++) releaseBeam(beams[i]);
    beams.length = 0;
    bloomBoost = 0;
    onBloomBoost?.(0);
    onClear?.();
  }

  function gather(b, c, dt, q) {
    const build = b.t / b.gather;
    for (let n = Math.round((6 + 20 * build) * dt * 24 * q); n > 0; n--) {
      const r = 0.5 + random() * 0.9,
        ux = random() * 2 - 1,
        uy = random() * 2 - 1,
        uz = random() * 2 - 1,
        life = 0.14 + random() * 0.14,
        k = (0.25 + 0.5 * build) * (0.6 + random() * 0.6);
      if (b.kind === darkKind) {
        onGatherDark?.(
          _from.x + ux * r,
          _from.y + uy * r,
          _from.z + uz * r,
          (-ux * r) / life,
          (-uy * r) / life,
          (-uz * r) / life,
          0.08 + random() * 0.1,
          life,
          0.3 + 0.3 * build,
        );
        continue;
      }
      onGatherParticle?.(
        _from.x + ux * r,
        _from.y + uy * r,
        _from.z + uz * r,
        (-ux * r) / life,
        (-uy * r) / life,
        (-uz * r) / life,
        life,
        0.1 + random() * 0.14,
        c[0] * k,
        c[1] * k,
        c[2] * k,
      );
    }
  }

  function land(b, sc, met) {
    const over = _to.y - groundAt(_to.x, _to.z),
      tg = actorOf(b.to);
    onLand?.(b.kind, _to, sc, met, over < NEAR_GROUND ? over : Infinity);
    if (tg && !met) {
      if (tg.kind === wingedKind) tg.jolt = 1;
      if (b.kind === 'fire' || b.kind === 'dark' || b.kind === 'violet') onWear?.(tg, 0.08, 0.05, 0, 0.24);
      else if (b.kind === 'earth') onWear?.(tg, 0.26, 0.04, 0, 0.06);
    }
  }

  function splash(b, c, sc, dt, q, met) {
    for (let n = Math.round((met ? 16 : 7) * dt * 24 * q); n > 0; n--) {
      const back = met ? random() * 2 - 1 : -(0.2 + random() * 0.9),
        a = random() * Math.PI * 2,
        out = (met ? 1.3 : 0.9) * (0.4 + random()),
        sp = (met ? 7 : 4.5) * sc,
        k = 0.4 + random() * 0.6;
      _p.copy(_dir)
        .multiplyScalar(back)
        .addScaledVector(_side, Math.cos(a) * out)
        .addScaledVector(_up, Math.sin(a) * out)
        .multiplyScalar(sp);
      if (b.kind === darkKind) {
        onSplashDark?.(_to.x, _to.y, _to.z, _p.x * 0.3, _p.y * 0.3, _p.z * 0.3, 0.22 + random() * 0.12, 0.8 + random() * 0.5, 0.3);
      } else {
        onSplashParticle?.(
          _to.x,
          _to.y,
          _to.z,
          _p.x,
          _p.y + 1.2,
          _p.z,
          0.25 + random() * 0.4,
          (0.045 + random() * 0.075) * sc,
          c[0] * k,
          c[1] * k,
          c[2] * k,
        );
      }
    }
  }

  function ward(b, tg, c, dt, q) {
    const l = Math.hypot(_dir.x, _dir.z) || 1;
    onBrace?.(tg, _dir.x / l, _dir.z / l);
    onWear?.(
      tg,
      b.kind === 'earth' ? dt * 0.16 : dt * 0.02,
      dt * 0.07,
      0,
      b.kind === 'fire' || b.kind === 'dark' || b.kind === 'violet' ? dt * 0.18 : 0,
    );
    for (let n = Math.round(10 * dt * 24 * q); n > 0; n--) {
      let ux = random() * 2 - 1,
        uy = random() * 2 - 1,
        uz = random() * 2 - 1;
      const m = Math.hypot(ux, uy, uz) || 1;
      ux /= m;
      uy /= m;
      uz /= m;
      if (ux * _dir.x + uy * _dir.y + uz * _dir.z > 0) {
        ux = -ux;
        uy = -uy;
        uz = -uz;
      }
      const r = 1.05,
        k = 0.25 + random() * 0.35;
      onWardParticle?.(
        _to.x + ux * r,
        _to.y + uy * r * 0.9,
        _to.z + uz * r,
        ux * 0.6,
        uy * 0.6,
        uz * 0.6,
        0.18 + random() * 0.2,
        0.045 + random() * 0.065,
        c[0] * k,
        c[1] * k,
        c[2] * k,
      );
    }
  }

  function strain(caster, dt) {
    const l = Math.hypot(_dir.x, _dir.z) || 1;
    onBrace?.(caster, -_dir.x / l, -_dir.z / l);
    onWear?.(caster, dt * 0.02, dt * 0.065, 0, 0);
  }

  function stream(b, S, c, len, sc, girth, tail, head, dt, q) {
    const isDark = b.kind === darkKind,
      dimmed = 0.75 / Math.sqrt(sc);
    b.length = len;
    b.ribbon?.update(b.sample, tail, head, sc * girth * (S.flame ? 0.58 : 0.38), b.t + b.seed);
    if (b.spill) {
      const wave = b.landed ? 0.5 - 0.5 * Math.cos((b.t - b.gather) * 4) : head;
      onPath(b, S, lerp(tail, head, b.landed ? 0.25 + 0.75 * wave : 1), len, _p);
      b.spill.move(_p, 50 * sc * girth * (1 - tail));
    }
    b.acc += (len * 0.15 + 4) * dt * 7 * q * (head - tail) * (0.5 + 0.5 * girth) * (isDark ? SHADOW_RATE : 1);
    while (b.acc >= 1) {
      b.acc -= 1;
      const u = lerp(tail, head, random()),
        j = 0.16 * sc * girth * (S.flame ? 0.6 + 2 * u : 1);
      onPath(b, S, u, len, _p);
      _p.x += (random() - 0.5) * j;
      _p.y += (random() - 0.5) * j;
      _p.z += (random() - 0.5) * j;
      if (isDark) {
        onStreamDark?.(
          _p.x,
          _p.y,
          _p.z,
          random() - 0.5,
          random() - 0.5,
          random() - 0.5,
          (0.2 + random() * 0.2) * girth,
          0.6 + random() * 0.6,
          0.32,
        );
        continue;
      }
      const k = (0.3 + random() * 0.45) * dimmed,
        run = S.speed * 0.06;
      onStreamParticle?.(
        _p.x,
        _p.y,
        _p.z,
        _dir.x * run + (random() - 0.5) * 1.2,
        _dir.y * run + (random() - 0.5) * 1.2 + (S.flame ? 1.5 * u : 0),
        _dir.z * run + (random() - 0.5) * 1.2,
        0.2 + random() * 0.34,
        (0.055 + random() * 0.12) * sc * girth * (S.flame ? 0.7 + 0.9 * u : 1),
        c[0] * k,
        c[1] * k,
        c[2] * k,
        !!S.flame,
      );
    }
    if (head < 1 && !isDark) {
      onPath(b, S, head, len, _p);
      for (let n = Math.round(5 * dt * 24 * q); n > 0; n--) {
        onHeadParticle?.(
          _p.x,
          _p.y,
          _p.z,
          random() - 0.5,
          random() - 0.5,
          random() - 0.5,
          0.1 + random() * 0.1,
          (0.12 + random() * 0.14) * sc,
          c[0],
          c[1],
          c[2],
        );
      }
    }
  }

  function update(dt) {
    onBeforeUpdate?.(dt);
    const q = getQualityFx();
    clock += dt;
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i];
      b.t += dt;
      const S = b.style,
        c = colors[b.kind] || colors.white || DEFAULT_BEAM_COLORS.white,
        caster = actorOf(b.from),
        tg = actorOf(b.to),
        rival = answering(b);
      castFrom(b.from, _from);
      strikeAt(b.to, _to);
      if (caster && caster.kind === wingedKind) {
        if (!caster.aim) caster.aim = _to.clone();
        else caster.aim.copy(_to);
        caster.aiming = 0.3;
      }
      if (rival) _to.copy(_from).lerp(castFrom(rival.from, _other), 0.5 + 0.1 * Math.sin(clock * 2.3) * (b.from < b.to ? 1 : -1));
      const len = _from.distanceTo(_to) || 1,
        sc = clamp(len / 60, 0.6, 2.6),
        run = Math.min(clamp(len / S.speed, 0.1, 0.9), b.dur * 0.4),
        head = clamp((b.t - b.gather) / run, 0, 1),
        tail = clamp((b.t - b.dur) / run, 0, 1);
      _dir.subVectors(_to, _from).divideScalar(len);
      _side.set(_dir.z, 0, -_dir.x);
      if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
      _side.normalize();
      _up.crossVectors(_side, _dir);
      if (tail >= 1) {
        if (b.kind !== darkKind && b.kind !== 'gold' && !rival) {
          onScar?.(b.kind === 'violet' || b.kind === 'dark' ? 'dark' : 'fire', _to.x, _to.y, _to.z, 0.7, true);
        }
        releaseBeam(b);
        beams[i] = beams[beams.length - 1];
        beams.pop();
        continue;
      }
      if (b.t < b.gather) {
        b.spill?.move(_from, (25 * b.t) / b.gather);
        gather(b, c, dt, q);
        continue;
      }
      if (!b.kick) {
        b.kick = true;
        if (caster) {
          caster.recoil = 1;
          onWear?.(caster, 0, 0.04, 0, 0);
        }
      }
      stream(b, S, c, len, sc, caster && caster.kind === wingedKind ? WINGED_BREATH * caster.group.scale.y : 1, tail, head, dt, q);
      if (head < 1) continue;
      if (!b.landed) {
        b.landed = true;
        land(b, sc, !!rival);
      }
      if (b.kind !== 'gold') onAlarm?.(_to.x, _to.z, 18);
      splash(b, c, sc, dt, q, !!rival);
      if (rival && caster && caster.kind === 'human' && caster.pose !== 'dead') strain(caster, dt);
      if (rival || b.kind === darkKind || !tg) continue;
      if (tg.kind === wingedKind) tg.jolt = Math.max(tg.jolt || 0, 0.45);
      else if (tg.kind === 'human' && tg.pose !== 'dead') ward(b, tg, c, dt, q);
    }
    let brightBeams = 0;
    for (let i = 0; i < beams.length; i++) if (beams[i].kind !== darkKind) brightBeams++;
    const targetBoost = brightBeams > 0 ? Math.min(24, 12 + brightBeams * 6) : 0;
    bloomBoost += (targetBoost - bloomBoost) * Math.min(1, dt * 10);
    onBloomBoost?.(bloomBoost);
  }

  function dispose() {
    clear();
    ribbons.dispose();
  }

  return { start, update, clear, dispose, beams, ribbons };
}
