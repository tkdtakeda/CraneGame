import { capsuleLimb, eyes } from './softToy.js';

/**
 * Classic plush animals, expressed as soft-toy specs (see softToy.js):
 * a stuffed core (torso + head + ears), four floppy limbs on spring joints
 * and a ball-chain loop on the head.
 */

const BASE = {
  bear: { label: 'くまのぬいぐるみ', scale: 1.0, mass: 0.09, color: '#b07a4f', accent: '#e9cfb4', ears: 'round', squish: true },
  bunny: { label: 'うさぎのぬいぐるみ', scale: 0.95, mass: 0.08, color: '#f1ece4', accent: '#f4b6c2', ears: 'long' },
  cat: { label: 'ねこのぬいぐるみ', scale: 0.95, mass: 0.085, color: '#9aa3ad', accent: '#f2f2f2', ears: 'pointy' },
  chick: { label: 'ひよこのぬいぐるみ', scale: 0.85, mass: 0.06, color: '#f6d55c', accent: '#f39c34', ears: 'none' },
  panda: {
    label: 'パンダのぬいぐるみ', scale: 1.0, mass: 0.095, color: '#f7f7f4', accent: '#ffffff', ears: 'round',
    limbColor: '#2b2b2b', earColor: '#2b2b2b', eyePatch: '#2b2b2b',
  },
  jumbo: { label: 'ジャンボくま', scale: 1.4, mass: 0.32, color: '#7d5136', accent: '#e3c6a8', ears: 'round' },
};

const LIMBS = [
  { key: 'armL', hinge: [-0.04, 0.022, 0.006], dir: [-0.55, -0.8, 0.25], halfHeight: 0.014, r: 0.013 },
  { key: 'armR', hinge: [0.04, 0.022, 0.006], dir: [0.55, -0.8, 0.25], halfHeight: 0.014, r: 0.013 },
  { key: 'legL', hinge: [-0.022, -0.026, 0.022], dir: [-0.15, -0.35, 1], halfHeight: 0.012, r: 0.015 },
  { key: 'legR', hinge: [0.022, -0.026, 0.022], dir: [0.15, -0.35, 1], halfHeight: 0.012, r: 0.015 },
];

function plushSpec(v) {
  const s = v.scale;
  const S = (a) => a.map((c) => c * s);
  const ear = v.earColor || v.color;
  const core = [
    // Rounded-box torso: sits on a flat-ish bottom instead of rolling like a ball.
    { shape: { kind: 'softBox', hx: 0.027 * s, hy: 0.026 * s, hz: 0.023 * s, round: 0.016 * s }, at: [0, 0, 0], color: v.color, squish: v.squish },
    { shape: { kind: 'ball', r: 0.04 * s }, at: S([0, 0.066, 0]), color: v.color, squish: v.squish },
    { shape: { kind: 'ball', r: 0.016 * s }, at: S([0, 0.058, 0.033]), color: v.accent },
    { shape: { kind: 'ball', r: 0.026 * s }, at: S([0, -0.004, 0.022]), color: v.accent },
  ];
  const details = [];
  if (v.ears === 'round') {
    for (const sx of [-1, 1]) {
      core.push({ shape: { kind: 'ball', r: 0.014 * s }, at: S([sx * 0.03, 0.098, -0.004]), color: ear });
      details.push({ shape: { kind: 'ball', r: 0.0085 * s }, at: S([sx * 0.03, 0.098, 0.002]), color: v.earColor ? ear : v.accent });
    }
  } else if (v.ears === 'long') {
    for (const sx of [-1, 1]) {
      core.push({ shape: { kind: 'capsule', halfHeight: 0.024 * s, r: 0.01 * s }, at: S([sx * 0.016, 0.128, -0.006]), rot: [0, 0, -sx * 0.18], color: v.color });
      details.push({ shape: { kind: 'capsule', halfHeight: 0.02 * s, r: 0.006 * s }, at: S([sx * 0.016, 0.128, -0.001]), rot: [0, 0, -sx * 0.18], color: v.accent });
    }
  } else if (v.ears === 'pointy') {
    for (const sx of [-1, 1]) {
      core.push({ shape: { kind: 'cuboid', hx: 0.011 * s, hy: 0.011 * s, hz: 0.004 * s }, at: S([sx * 0.024, 0.1, 0]), rot: [0, 0, Math.PI / 4], color: v.color });
    }
  } else {
    core.push({ shape: { kind: 'ball', r: 0.008 * s }, at: S([0, 0.108, 0.004]), color: v.accent });
  }

  // Face.
  if (v.eyePatch) {
    for (const sx of [-1, 1]) {
      details.push({ shape: { kind: 'ellipsoid', rx: 0.009 * s, ry: 0.012 * s, rz: 0.004 * s }, at: S([sx * 0.015, 0.073, 0.034]), rot: [0, 0, sx * 0.5], color: v.eyePatch, look: 'felt' });
    }
  }
  details.push(...eyes(0.015 * s, 0.075 * s, 0.037 * s, 0.0055 * s));
  if (v.ears === 'none') {
    details.push({ shape: { kind: 'cone', halfHeight: 0.008 * s, r: 0.008 * s }, at: S([0, 0.06, 0.05]), rot: [Math.PI / 2, 0, 0], color: v.accent });
  } else {
    details.push({ shape: { kind: 'ball', r: 0.006 * s }, at: S([0, 0.062, 0.049]), look: 'eye' });
  }

  const limbs = LIMBS.map((l) => capsuleLimb(l.key, S(l.hinge), l.dir, l.halfHeight * s, l.r * s, v.limbColor || v.color));
  return { material: 'fabric', core, limbs, details, ring: { attach: S([0, 0.106, 0]) }, radius: 0.075 * s };
}

export const PLUSH_VARIANTS = Object.freeze(
  Object.fromEntries(Object.entries(BASE).map(([id, v]) => [id, { label: v.label, mass: v.mass, spec: plushSpec(v) }])),
);
