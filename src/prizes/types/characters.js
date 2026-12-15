import { capsuleLimb, eyes, cheeks, eulerYTo, scaleSpec } from './softToy.js';

/**
 * Original character prizes (all designs are this game's own).
 * Each entry: { label, mass (kg), spec } — see softToy.js for the spec format.
 * Grouped by collection category; PrizeRegistry registers each group.
 */

const PI = Math.PI;
const SKIN = '#f6dcc5';

/* ---------------- 人形 ---------------- */
export const DOLL_VARIANTS = Object.freeze({
  yarnDoll: {
    label: '毛糸の髪の布人形', mass: 0.065,
    spec: {
      material: 'fabric', radius: 0.07,
      core: [
        { shape: { kind: 'cone', halfHeight: 0.035, r: 0.038 }, at: [0, -0.01, 0], color: '#7aa6d6' }, // dress
        { shape: { kind: 'ball', r: 0.03 }, at: [0, 0.055, 0], color: SKIN },                         // head
        { shape: { kind: 'ball', r: 0.032 }, at: [0, 0.061, -0.007], color: '#8a4b2f' },              // hair
        { shape: { kind: 'ball', r: 0.012 }, at: [-0.033, 0.05, -0.004], color: '#8a4b2f' },          // pigtails
        { shape: { kind: 'ball', r: 0.012 }, at: [0.033, 0.05, -0.004], color: '#8a4b2f' },
      ],
      details: [
        ...eyes(0.011, 0.056, 0.028, 0.0038),
        ...cheeks(0.018, 0.046, 0.025, 0.005),
        { shape: { kind: 'cylinder', halfHeight: 0.003, r: 0.017 }, at: [0, 0.026, 0], color: '#ffffff' }, // collar
        { shape: { kind: 'ball', r: 0.006 }, at: [0.022, 0.074, 0.014], color: '#f48fb1' },                // hair clip
      ],
      limbs: [
        capsuleLimb('armL', [-0.018, 0.022, 0], [-0.5, -0.85, 0.15], 0.012, 0.0075, SKIN),
        capsuleLimb('armR', [0.018, 0.022, 0], [0.5, -0.85, 0.15], 0.012, 0.0075, SKIN),
        capsuleLimb('legL', [-0.012, -0.04, 0.008], [-0.1, -0.3, 1], 0.014, 0.0085, '#ffffff'),
        capsuleLimb('legR', [0.012, -0.04, 0.008], [0.1, -0.3, 1], 0.014, 0.0085, '#ffffff'),
      ],
      ring: { attach: [0, 0.092, -0.004] },
    },
  },
  kokeshi: {
    label: '木のこけし', mass: 0.12,
    spec: {
      material: 'wood', radius: 0.06,
      core: [
        { shape: { kind: 'cylinder', halfHeight: 0.045, r: 0.024 }, at: [0, 0, 0], color: '#e9cf9f', look: 'wood' },
        { shape: { kind: 'ball', r: 0.03 }, at: [0, 0.07, 0], color: '#f3e1c2', look: 'wood' },
        { shape: { kind: 'ball', r: 0.0305 }, at: [0, 0.077, -0.005], color: '#222222', look: 'wood' },
      ],
      details: [
        { shape: { kind: 'cylinder', halfHeight: 0.0012, r: 0.009 }, at: [0, 0.014, 0.0242], rot: [PI / 2, 0, 0], color: '#c8475a' },
        { shape: { kind: 'cylinder', halfHeight: 0.0012, r: 0.007 }, at: [-0.012, -0.018, 0.021], rot: [PI / 2, -0.5, 0], color: '#c8475a' },
        { shape: { kind: 'cylinder', halfHeight: 0.0012, r: 0.007 }, at: [0.012, -0.018, 0.021], rot: [PI / 2, 0.5, 0], color: '#2e8b57' },
        { shape: { kind: 'cuboid', hx: 0.005, hy: 0.0009, hz: 0.001 }, at: [-0.01, 0.07, 0.0292], look: 'eye' },
        { shape: { kind: 'cuboid', hx: 0.005, hy: 0.0009, hz: 0.001 }, at: [0.01, 0.07, 0.0292], look: 'eye' },
        { shape: { kind: 'ball', r: 0.0022 }, at: [0, 0.058, 0.028], color: '#c8475a' },
      ],
      ring: null,
    },
  },
});


/* ---------------- ネコメカ（オリジナル：角ばった頭・金属の三角耳・LED顔・ばねしっぽ・車輪） ---------------- */
const MECHA_PALETTES = Object.freeze({
  silver: { body: '#b9c2cc', head: '#d4dae0', accent: '#ff8a3d', bodyLook: 'tin', led: '#7dffd0' },
  mint: { body: '#a8e0cf', head: '#fff4dc', accent: '#3f9f86', bodyLook: 'vinyl', led: '#ffd24d' },
  pink: { body: '#ffffff', head: '#fafafa', accent: '#f48fb1', bodyLook: 'vinyl', led: '#ff9ccf' },
});

function nekoMechaSpec(pal, { armStiffness = 140, tailStiffness = 30 } = {}) {
  const metal = '#8f9aa5';
  const tailDir = [0, 0.55, -1];
  const tailRot = eulerYTo(tailDir);
  const n = Math.hypot(...tailDir);
  const along = (t) => tailDir.map((c) => (c / n) * t);
  return {
    material: 'vinyl', radius: 0.07,
    core: [
      { shape: { kind: 'roundCuboid', hx: 0.026, hy: 0.026, hz: 0.02, round: 0.008 }, at: [0, 0, 0], color: pal.body, look: pal.bodyLook },
      { shape: { kind: 'roundCuboid', hx: 0.032, hy: 0.025, hz: 0.026, round: 0.008 }, at: [0, 0.058, 0], color: pal.head, look: pal.bodyLook },
      // Metal triangle ears: rigid, so claw toes can hook them.
      { shape: { kind: 'cone', halfHeight: 0.011, r: 0.011 }, at: [-0.022, 0.096, 0], rot: [0, 0, 0.35], color: metal, look: 'tin' },
      { shape: { kind: 'cone', halfHeight: 0.011, r: 0.011 }, at: [0.022, 0.096, 0], rot: [0, 0, -0.35], color: metal, look: 'tin' },
      // Wheels instead of feet keep it upright.
      { shape: { kind: 'cylinder', halfHeight: 0.007, r: 0.012 }, at: [-0.018, -0.04, 0], rot: [0, 0, PI / 2], color: '#4a5560', look: 'vinyl' },
      { shape: { kind: 'cylinder', halfHeight: 0.007, r: 0.012 }, at: [0.018, -0.04, 0], rot: [0, 0, PI / 2], color: '#4a5560', look: 'vinyl' },
    ],
    details: [
      // LED face screen.
      { shape: { kind: 'cuboid', hx: 0.025, hy: 0.017, hz: 0.001 }, at: [0, 0.058, 0.0345], color: '#1d2b3a', look: 'vinyl' },
      ...[-1, 1].map((sx) => ({ shape: { kind: 'ellipsoid', rx: 0.0045, ry: 0.006, rz: 0.0015 }, at: [sx * 0.011, 0.062, 0.0356], color: pal.led, look: 'lamp' })),
      ...[-1, 1].map((sx) => ({ shape: { kind: 'cuboid', hx: 0.0035, hy: 0.0008, hz: 0.001 }, at: [sx * 0.003, 0.05, 0.0358], rot: [0, 0, sx * 0.6], color: pal.led, look: 'lamp' })),
      // Inner ear plates.
      { shape: { kind: 'cone', halfHeight: 0.007, r: 0.006 }, at: [-0.022, 0.094, 0.007], rot: [0, 0, 0.35], color: pal.accent, look: 'vinyl' },
      { shape: { kind: 'cone', halfHeight: 0.007, r: 0.006 }, at: [0.022, 0.094, 0.007], rot: [0, 0, -0.35], color: pal.accent, look: 'vinyl' },
      // Antenna.
      { shape: { kind: 'cylinder', halfHeight: 0.008, r: 0.0018 }, at: [0, 0.1, 0], color: metal, look: 'tin' },
      { shape: { kind: 'ball', r: 0.0045 }, at: [0, 0.11, 0], color: pal.accent, look: 'lamp' },
      // Chest control panel.
      { shape: { kind: 'cuboid', hx: 0.015, hy: 0.01, hz: 0.001 }, at: [0, 0.004, 0.0285], color: pal.accent, look: 'vinyl' },
      ...['#ffd24d', '#7dffd0', '#ff6b6b'].map((c, i) => ({ shape: { kind: 'ball', r: 0.0025 }, at: [(i - 1) * 0.008, 0.004, 0.0298], color: c, look: 'lamp' })),
      // Wheel hubs.
      ...[-1, 1].map((sx) => ({ shape: { kind: 'cylinder', halfHeight: 0.0075, r: 0.005 }, at: [sx * 0.018, -0.04, 0], rot: [0, 0, PI / 2], color: pal.accent, look: 'vinyl' })),
      // Spring tail coils and tip.
      ...[0.008, 0.016, 0.024, 0.032].map((t) => ({ shape: { kind: 'cylinder', halfHeight: 0.0014, r: 0.0085 }, at: along(t), rot: tailRot, color: metal, look: 'tin', part: 'tail' })),
      { shape: { kind: 'ball', r: 0.0075 }, at: along(0.044), color: pal.accent, look: 'lamp', part: 'tail' },
    ],
    limbs: [
      capsuleLimb('armL', [-0.034, 0.012, 0], [-0.8, -0.6, 0.15], 0.012, 0.009, pal.accent, { stiffness: armStiffness, massRatio: 0.07 }),
      capsuleLimb('armR', [0.034, 0.012, 0], [0.8, -0.6, 0.15], 0.012, 0.009, pal.accent, { stiffness: armStiffness, massRatio: 0.07 }),
      capsuleLimb('tail', [0, -0.012, -0.028], tailDir, 0.018, 0.006, metal, { stiffness: tailStiffness, massRatio: 0.05 }),
    ],
    ring: null,
  };
}

/* ---------------- ロボット ---------------- */
export const ROBOT_VARIANTS = Object.freeze({
  tinRobot: {
    label: 'ブリキ風ロボット', mass: 0.17,
    spec: {
      material: 'tin', radius: 0.065,
      core: [
        { shape: { kind: 'cuboid', hx: 0.032, hy: 0.036, hz: 0.022 }, at: [0, 0, 0], color: '#c0c7cf', look: 'tin' },
        { shape: { kind: 'cuboid', hx: 0.024, hy: 0.02, hz: 0.02 }, at: [0, 0.058, 0], color: '#d4dae0', look: 'tin' },
        { shape: { kind: 'cuboid', hx: 0.008, hy: 0.026, hz: 0.008 }, at: [-0.042, 0.004, 0], color: '#9aa4ae', look: 'tin' },
        { shape: { kind: 'cuboid', hx: 0.008, hy: 0.026, hz: 0.008 }, at: [0.042, 0.004, 0], color: '#9aa4ae', look: 'tin' },
        { shape: { kind: 'cuboid', hx: 0.011, hy: 0.014, hz: 0.013 }, at: [-0.016, -0.05, 0.002], color: '#7d8892', look: 'tin' },
        { shape: { kind: 'cuboid', hx: 0.011, hy: 0.014, hz: 0.013 }, at: [0.016, -0.05, 0.002], color: '#7d8892', look: 'tin' },
        { shape: { kind: 'cylinder', halfHeight: 0.009, r: 0.0025 }, at: [0, 0.087, 0], color: '#7d8892', look: 'tin' },
      ],
      details: [
        { shape: { kind: 'ball', r: 0.005 }, at: [0, 0.098, 0], color: '#e05a4f', look: 'lamp' },
        { shape: { kind: 'cylinder', halfHeight: 0.0012, r: 0.006 }, at: [-0.01, 0.062, 0.0205], rot: [PI / 2, 0, 0], color: '#ffd24d', look: 'lamp' },
        { shape: { kind: 'cylinder', halfHeight: 0.0012, r: 0.006 }, at: [0.01, 0.062, 0.0205], rot: [PI / 2, 0, 0], color: '#ffd24d', look: 'lamp' },
        { shape: { kind: 'cuboid', hx: 0.012, hy: 0.0025, hz: 0.001 }, at: [0, 0.048, 0.0205], color: '#2b3442' },
        { shape: { kind: 'cuboid', hx: 0.018, hy: 0.014, hz: 0.001 }, at: [0, 0.006, 0.0225], color: '#e8a33d' },
        { shape: { kind: 'cylinder', halfHeight: 0.0012, r: 0.004 }, at: [-0.008, 0.008, 0.024], rot: [PI / 2, 0, 0], color: '#2f5d8c', look: 'lamp' },
        { shape: { kind: 'cylinder', halfHeight: 0.0012, r: 0.004 }, at: [0.008, 0.008, 0.024], rot: [PI / 2, 0, 0], color: '#2e8b57', look: 'lamp' },
      ],
      ring: null,
    },
  },
  roundRobot: {
    label: 'まんまるロボット', mass: 0.2,
    spec: {
      material: 'vinyl', radius: 0.07,
      core: [
        { shape: { kind: 'ball', r: 0.048 }, at: [0, 0, 0], color: '#f2f2f2', look: 'vinyl' },
        { shape: { kind: 'ball', r: 0.034 }, at: [0, 0.058, 0], color: '#ff8a5b', look: 'vinyl' },
        { shape: { kind: 'ball', r: 0.018 }, at: [-0.022, -0.046, 0.01], color: '#9aa4ae', look: 'vinyl' }, // feet keep it upright
        { shape: { kind: 'ball', r: 0.018 }, at: [0.022, -0.046, 0.01], color: '#9aa4ae', look: 'vinyl' },
      ],
      details: [
        { shape: { kind: 'ellipsoid', rx: 0.024, ry: 0.011, rz: 0.009 }, at: [0, 0.061, 0.027], color: '#1e3a5f', look: 'vinyl' },
        { shape: { kind: 'ball', r: 0.004 }, at: [-0.009, 0.062, 0.035], color: '#7fe3ff', look: 'lamp' },
        { shape: { kind: 'ball', r: 0.004 }, at: [0.009, 0.062, 0.035], color: '#7fe3ff', look: 'lamp' },
        { shape: { kind: 'cylinder', halfHeight: 0.002, r: 0.014 }, at: [0, 0.004, 0.047], rot: [PI / 2, 0, 0], color: '#ff8a5b', look: 'vinyl' },
      ],
      limbs: [
        capsuleLimb('armL', [-0.046, 0.008, 0], [-0.9, -0.45, 0.1], 0.012, 0.011, '#ff8a5b', { stiffness: 140, massRatio: 0.07 }),
        capsuleLimb('armR', [0.046, 0.008, 0], [0.9, -0.45, 0.1], 0.012, 0.011, '#ff8a5b', { stiffness: 140, massRatio: 0.07 }),
      ],
      ring: null,
    },
  },
  nekoMechaSilver: { label: 'ネコメカ（シルバー）', mass: 0.09, spec: nekoMechaSpec(MECHA_PALETTES.silver) },
  nekoMechaMint: { label: 'ネコメカ（ミント）', mass: 0.09, spec: nekoMechaSpec(MECHA_PALETTES.mint) },
  nekoMechaPink: { label: 'ネコメカ（ピンク）', mass: 0.09, spec: nekoMechaSpec(MECHA_PALETTES.pink) },
});

/* ---------------- 食べ物キャラ ---------------- */

/** Puffy rounded triangle (rice ball) as convex hull points. */
function riceBallPoints() {
  const corners = [[0, 0.045], [-0.045, -0.03], [0.045, -0.03]];
  const r = 0.014;
  const pts = [];
  for (const [z, scale] of [[0.018, 1], [-0.018, 1], [0.03, 0.8], [-0.03, 0.8]]) {
    for (const [cx, cy] of corners) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2;
        pts.push([(cx + Math.cos(a) * r) * scale, (cy + Math.sin(a) * r) * scale, z]);
      }
    }
  }
  return pts;
}

/** Ring of balls lying flat: the hole lets claw toes hook through. */
function donutCore(color) {
  const list = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    list.push({ shape: { kind: 'ball', r: 0.017 }, at: [Math.cos(a) * 0.032, 0, Math.sin(a) * 0.032], color, look: 'hidden' });
  }
  return list;
}

function sprinkles() {
  const colors = ['#ffffff', '#5bc0de', '#f6d55c', '#7bc96f'];
  const list = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2 + 0.2;
    const rr = 0.032 + ((i % 3) - 1) * 0.006;
    list.push({
      shape: { kind: 'capsule', halfHeight: 0.003, r: 0.0012 },
      at: [Math.cos(a) * rr, 0.0175, Math.sin(a) * rr],
      rot: [PI / 2, 0, a * 1.7], color: colors[i % colors.length], look: 'vinyl',
    });
  }
  return list;
}


/** Cream crumb face of a bread slice (front: side=1, back: side=-1). */
function sliceFace(z, side) {
  const zz = z + side * 0.0012;
  return [
    { shape: { kind: 'cuboid', hx: 0.034, hy: 0.027, hz: 0.001 }, at: [0, -0.009, z], color: '#fff2d6', look: 'felt' },
    { shape: { kind: 'cylinder', halfHeight: 0.001, r: 0.021 }, at: [-0.017, 0.026, z], rot: [PI / 2, 0, 0], color: '#fff2d6', look: 'felt' },
    { shape: { kind: 'cylinder', halfHeight: 0.001, r: 0.021 }, at: [0.017, 0.026, z], rot: [PI / 2, 0, 0], color: '#fff2d6', look: 'felt' },
    ...eyes(0.013, 0.01, zz + side * 0.002, 0.0055),
    ...cheeks(0.024, -0.001, zz, 0.006),
    { shape: { kind: 'ellipsoid', rx: 0.005, ry: 0.003, rz: 0.0015 }, at: [0, -0.001, zz], color: '#c8475a', look: 'felt' },
  ];
}

/** Toasted top/bottom of a lying slice, with a face (top: side=1). */
function toastFace(side) {
  const y = side * 0.0083;
  const yy = side * 0.0092;
  return [
    { shape: { kind: 'cuboid', hx: 0.03, hy: 0.0006, hz: 0.021 }, at: [0, y, 0.008], color: '#e3a95f', look: 'felt' },
    { shape: { kind: 'cylinder', halfHeight: 0.0006, r: 0.021 }, at: [-0.016, y, -0.016], color: '#e3a95f', look: 'felt' },
    { shape: { kind: 'cylinder', halfHeight: 0.0006, r: 0.021 }, at: [0.016, y, -0.016], color: '#e3a95f', look: 'felt' },
    ...eyes(0.012, yy, 0.012, 0.0048),
    ...[-1, 1].map((sx) => ({ shape: { kind: 'ellipsoid', rx: 0.0055, ry: 0.0012, rz: 0.004 }, at: [sx * 0.022, y + side * 0.0006, 0.019], color: '#f6a5b5', look: 'felt' })),
    { shape: { kind: 'ellipsoid', rx: 0.004, ry: 0.0012, rz: 0.0028 }, at: [0, y + side * 0.0006, 0.02], color: '#c8475a', look: 'felt' },
  ];
}

export const FOOD_VARIANTS = Object.freeze({
  onigiri: {
    label: 'おにぎりくん', mass: 0.05,
    spec: {
      material: 'fabric', radius: 0.06,
      core: [{ shape: { kind: 'hull', points: riceBallPoints() }, at: [0, 0, 0], color: '#fbfbf7' }],
      details: [
        { shape: { kind: 'cuboid', hx: 0.03, hy: 0.016, hz: 0.031 }, at: [0, -0.024, 0], color: '#1f2a24', look: 'felt' },
        ...eyes(0.012, 0.012, 0.029, 0.004),
        ...cheeks(0.022, 0.003, 0.028, 0.005),
        { shape: { kind: 'ellipsoid', rx: 0.004, ry: 0.0025, rz: 0.002 }, at: [0, 0.003, 0.03], color: '#c8475a', look: 'felt' },
      ],
      ring: { attach: [0, 0.058, 0] },
    },
  },
  shokupan: {
    label: '食パンちゃん', mass: 0.055,
    spec: {
      material: 'fabric', radius: 0.065,
      core: [
        { shape: { kind: 'roundCuboid', hx: 0.034, hy: 0.026, hz: 0.012, round: 0.006 }, at: [0, -0.008, 0], color: '#d9984f' },
        { shape: { kind: 'cylinder', halfHeight: 0.018, r: 0.025 }, at: [-0.017, 0.026, 0], rot: [PI / 2, 0, 0], color: '#d9984f' },
        { shape: { kind: 'cylinder', halfHeight: 0.018, r: 0.025 }, at: [0.017, 0.026, 0], rot: [PI / 2, 0, 0], color: '#d9984f' },
      ],
      details: [
        ...sliceFace(0.0185, 1),
        ...sliceFace(-0.0185, -1),
      ],
      ring: { attach: [0, 0.05, 0] },
    },
  },
  loafBread: {
    label: '山型食パンくん', mass: 0.07,
    spec: {
      material: 'fabric', radius: 0.07,
      core: [
        { shape: { kind: 'roundCuboid', hx: 0.03, hy: 0.022, hz: 0.034, round: 0.008 }, at: [0, -0.012, 0], color: '#c98a45' },
        { shape: { kind: 'cylinder', halfHeight: 0.0415, r: 0.02 }, at: [-0.017, 0.016, 0], rot: [PI / 2, 0, 0], color: '#c98a45' },
        { shape: { kind: 'cylinder', halfHeight: 0.0415, r: 0.02 }, at: [0.017, 0.016, 0], rot: [PI / 2, 0, 0], color: '#c98a45' },
      ],
      details: [
        { shape: { kind: 'cuboid', hx: 0.032, hy: 0.024, hz: 0.0008 }, at: [0, -0.012, 0.0423], color: '#fff2d6', look: 'felt' },
        { shape: { kind: 'cylinder', halfHeight: 0.0008, r: 0.0165 }, at: [-0.017, 0.016, 0.0423], rot: [PI / 2, 0, 0], color: '#fff2d6', look: 'felt' },
        { shape: { kind: 'cylinder', halfHeight: 0.0008, r: 0.0165 }, at: [0.017, 0.016, 0.0423], rot: [PI / 2, 0, 0], color: '#fff2d6', look: 'felt' },
        ...eyes(0.013, 0.004, 0.044, 0.0058),
        ...cheeks(0.023, -0.008, 0.0432, 0.0065),
        { shape: { kind: 'ellipsoid', rx: 0.0055, ry: 0.0035, rz: 0.0015 }, at: [0, -0.008, 0.0435], color: '#c8475a', look: 'felt' },
      ],
      limbs: [
        capsuleLimb('armL', [-0.038, -0.008, 0.012], [-1, -0.6, 0.25], 0.01, 0.008, '#c98a45'),
        capsuleLimb('armR', [0.038, -0.008, 0.012], [1, -0.6, 0.25], 0.01, 0.008, '#c98a45'),
        capsuleLimb('legL', [-0.018, -0.042, 0.024], [-0.1, -0.3, 1], 0.009, 0.009, '#b97a38'),
        capsuleLimb('legR', [0.018, -0.042, 0.024], [0.1, -0.3, 1], 0.009, 0.009, '#b97a38'),
      ],
      ring: { attach: [0, 0.04, 0] },
    },
  },
  toast: {
    label: 'トーストちゃん', mass: 0.04,
    spec: {
      material: 'fabric', radius: 0.06, flat: true,
      core: [
        { shape: { kind: 'roundCuboid', hx: 0.033, hy: 0.005, hz: 0.024, round: 0.003 }, at: [0, 0, 0.008], color: '#b8692c' },
        { shape: { kind: 'cylinder', halfHeight: 0.008, r: 0.024 }, at: [-0.016, 0, -0.016], color: '#b8692c' },
        { shape: { kind: 'cylinder', halfHeight: 0.008, r: 0.024 }, at: [0.016, 0, -0.016], color: '#b8692c' },
      ],
      details: [
        ...toastFace(1),
        ...toastFace(-1),
        { shape: { kind: 'roundCuboid', hx: 0.011, hy: 0.0028, hz: 0.011, round: 0.0018 }, at: [0.004, 0.0115, -0.014], rot: [0, 0.4, 0], color: '#ffe680', look: 'vinyl' },
      ],
      ring: null,
    },
  },
  donut: {
    label: 'ドーナツちゃん', mass: 0.045,
    spec: {
      material: 'fabric', radius: 0.055, flat: true,
      core: donutCore('#d9a066'),
      details: [
        { shape: { kind: 'torus', radius: 0.032, tube: 0.0172 }, at: [0, 0, 0], rot: [PI / 2, 0, 0], color: '#d9a066' },
        { shape: { kind: 'torus', radius: 0.032, tube: 0.0145 }, at: [0, 0.006, 0], rot: [PI / 2, 0, 0], scale: [1, 1, 0.55], color: '#f48fb1' },
        ...sprinkles(),
        ...eyes(0.01, 0.004, 0.048, 0.0035),
      ],
      ring: null,
    },
  },
  ebiFry: {
    label: 'エビフライくん', mass: 0.055,
    spec: {
      material: 'fabric', radius: 0.1, flat: true,
      core: [
        { shape: { kind: 'capsule', halfHeight: 0.055, r: 0.022 }, at: [0, 0, 0], rot: [0, 0, PI / 2], color: '#d99a3e' },
        { shape: { kind: 'cuboid', hx: 0.013, hy: 0.017, hz: 0.005 }, at: [0.086, 0.008, 0], rot: [0, 0, 0.35], color: '#e2553f' },
        { shape: { kind: 'cuboid', hx: 0.013, hy: 0.017, hz: 0.005 }, at: [0.086, -0.008, 0], rot: [0, 0, -0.35], color: '#e2553f' },
      ],
      details: [
        ...[-0.045, -0.02, 0.005, 0.03, 0.05].map((x) => ({ shape: { kind: 'ball', r: 0.0045 }, at: [x, 0.021, 0.002], color: '#c9852f' })),
        { shape: { kind: 'ball', r: 0.0042 }, at: [-0.05, 0.007, 0.0205], look: 'eye' },
        { shape: { kind: 'ball', r: 0.0042 }, at: [-0.035, 0.007, 0.021], look: 'eye' },
        { shape: { kind: 'ellipsoid', rx: 0.005, ry: 0.0035, rz: 0.002 }, at: [-0.042, -0.004, 0.021], color: '#f6a5b5', look: 'felt' },
      ],
      ring: { attach: [-0.02, 0.022, 0] },
    },
  },
});

/* ---------------- どうぶつ ---------------- */
export const ANIMAL_VARIANTS = Object.freeze({
  penguin: {
    label: 'ペンギン', mass: 0.08,
    spec: {
      material: 'fabric', radius: 0.07,
      core: [
        { shape: { kind: 'softBox', hx: 0.022, hy: 0.034, hz: 0.02, round: 0.016 }, at: [0, 0, 0], color: '#2c3e5c' },
        { shape: { kind: 'ball', r: 0.032 }, at: [0, 0.058, 0], color: '#2c3e5c' },
      ],
      details: [
        { shape: { kind: 'ellipsoid', rx: 0.027, ry: 0.036, rz: 0.014 }, at: [0, -0.004, 0.024], color: '#ffffff' },
        { shape: { kind: 'ellipsoid', rx: 0.024, ry: 0.019, rz: 0.016 }, at: [0, 0.054, 0.019], color: '#ffffff' },
        { shape: { kind: 'cone', halfHeight: 0.008, r: 0.007 }, at: [0, 0.05, 0.039], rot: [PI / 2, 0, 0], color: '#f39c34' },
        { shape: { kind: 'ellipsoid', rx: 0.01, ry: 0.004, rz: 0.014 }, at: [-0.013, -0.05, 0.016], color: '#f39c34' },
        { shape: { kind: 'ellipsoid', rx: 0.01, ry: 0.004, rz: 0.014 }, at: [0.013, -0.05, 0.016], color: '#f39c34' },
        ...eyes(0.011, 0.062, 0.031, 0.0042),
        ...cheeks(0.02, 0.05, 0.029, 0.005),
      ],
      limbs: [
        capsuleLimb('armL', [-0.036, 0.014, 0], [-0.35, -1, 0], 0.016, 0.008, '#2c3e5c'),
        capsuleLimb('armR', [0.036, 0.014, 0], [0.35, -1, 0], 0.016, 0.008, '#2c3e5c'),
      ],
      ring: { attach: [0, 0.089, 0] },
    },
  },
  dino: {
    label: 'きょうりゅう', mass: 0.11,
    spec: {
      material: 'fabric', radius: 0.085,
      core: [
        { shape: { kind: 'softBox', hx: 0.026, hy: 0.024, hz: 0.036, round: 0.016 }, at: [0, 0, 0], color: '#6cbf72' },
        { shape: { kind: 'ball', r: 0.03 }, at: [0, 0.046, 0.042], color: '#6cbf72' },
        { shape: { kind: 'ball', r: 0.02 }, at: [0, 0.038, 0.066], color: '#6cbf72' },
      ],
      details: [
        { shape: { kind: 'ellipsoid', rx: 0.026, ry: 0.024, rz: 0.012 }, at: [0, -0.008, 0.044], color: '#d8f0c0' },
        ...[[0.046, -0.012], [0.044, -0.036], [0.072, 0.03]].map(([y, z]) => ({ shape: { kind: 'cone', halfHeight: 0.008, r: 0.008 }, at: [0, y, z], color: '#f6d55c' })),
        ...eyes(0.016, 0.056, 0.063, 0.0045),
        { shape: { kind: 'ball', r: 0.0022 }, at: [-0.007, 0.042, 0.085], look: 'eye' },
        { shape: { kind: 'ball', r: 0.0022 }, at: [0.007, 0.042, 0.085], look: 'eye' },
      ],
      limbs: [
        capsuleLimb('legFL', [-0.024, -0.028, 0.024], [-0.1, -1, 0.15], 0.007, 0.012, '#5aa860'),
        capsuleLimb('legFR', [0.024, -0.028, 0.024], [0.1, -1, 0.15], 0.007, 0.012, '#5aa860'),
        capsuleLimb('legBL', [-0.024, -0.028, -0.024], [-0.1, -1, -0.1], 0.007, 0.012, '#5aa860'),
        capsuleLimb('legBR', [0.024, -0.028, -0.024], [0.1, -1, -0.1], 0.007, 0.012, '#5aa860'),
        capsuleLimb('tail', [0, -0.002, -0.048], [0, -0.3, -1], 0.024, 0.013, '#6cbf72', { stiffness: 40, massRatio: 0.08 }),
      ],
      ring: { attach: [0, 0.075, 0.042] },
    },
  },
  seal: {
    label: 'ねそべりアザラシ', mass: 0.12,
    spec: {
      material: 'fabric', radius: 0.11, flat: true,
      core: [
        { shape: { kind: 'capsule', halfHeight: 0.055, r: 0.038 }, at: [0, 0, 0], rot: [PI / 2, 0, 0], color: '#d9dde3' },
        { shape: { kind: 'ball', r: 0.037 }, at: [0, 0.01, 0.072], color: '#d9dde3' },
      ],
      details: [
        ...eyes(0.014, 0.02, 0.104, 0.0045),
        { shape: { kind: 'ball', r: 0.004 }, at: [0, 0.011, 0.109], look: 'eye' },
        { shape: { kind: 'ellipsoid', rx: 0.008, ry: 0.005, rz: 0.003 }, at: [-0.008, 0.003, 0.106], color: '#ffffff' },
        { shape: { kind: 'ellipsoid', rx: 0.008, ry: 0.005, rz: 0.003 }, at: [0.008, 0.003, 0.106], color: '#ffffff' },
        ...[[-0.015, -0.02], [0.012, 0.01], [-0.006, 0.04], [0.016, -0.045]].map(([x, z]) => ({
          shape: { kind: 'ellipsoid', rx: 0.006, ry: 0.002, rz: 0.004 }, at: [x, 0.037, z], color: '#aab2bd', look: 'felt',
        })),
      ],
      limbs: [
        {
          key: 'tail', hinge: [0, -0.01, -0.088], stiffness: 50,
          parts: [{ shape: { kind: 'roundCuboid', hx: 0.026, hy: 0.005, hz: 0.014, round: 0.004 }, at: [0, 0, -0.016], color: '#c3c9d1' }],
        },
        capsuleLimb('finL', [-0.034, -0.018, 0.04], [-1, -0.5, 0.3], 0.011, 0.008, '#c3c9d1'),
        capsuleLimb('finR', [0.034, -0.018, 0.04], [1, -0.5, 0.3], 0.011, 0.008, '#c3c9d1'),
      ],
      ring: { attach: [0, 0.046, 0.07] },
    },
  },
  frog: {
    label: 'カエル', mass: 0.07,
    spec: {
      material: 'fabric', radius: 0.07, flat: true,
      core: [
        { shape: { kind: 'softBox', hx: 0.026, hy: 0.008, hz: 0.018, round: 0.014 }, at: [0, 0, 0], color: '#7bc96f' },
        { shape: { kind: 'ball', r: 0.015 }, at: [-0.022, 0.024, 0.014], color: '#7bc96f' },
        { shape: { kind: 'ball', r: 0.015 }, at: [0.022, 0.024, 0.014], color: '#7bc96f' },
      ],
      details: [
        { shape: { kind: 'ball', r: 0.0105 }, at: [-0.022, 0.027, 0.022], color: '#ffffff' },
        { shape: { kind: 'ball', r: 0.0105 }, at: [0.022, 0.027, 0.022], color: '#ffffff' },
        { shape: { kind: 'ball', r: 0.0055 }, at: [-0.022, 0.028, 0.031], look: 'eye' },
        { shape: { kind: 'ball', r: 0.0055 }, at: [0.022, 0.028, 0.031], look: 'eye' },
        { shape: { kind: 'ellipsoid', rx: 0.03, ry: 0.012, rz: 0.018 }, at: [0, -0.006, 0.008], color: '#e9f5c9' },
        { shape: { kind: 'cuboid', hx: 0.016, hy: 0.0012, hz: 0.001 }, at: [0, 0.004, 0.032], color: '#2b4a2b' },
        ...cheeks(0.028, 0.006, 0.029, 0.005),
      ],
      limbs: [
        capsuleLimb('legBL', [-0.034, -0.008, -0.012], [-1, -0.3, 0.5], 0.014, 0.01, '#6ab45f'),
        capsuleLimb('legBR', [0.034, -0.008, -0.012], [1, -0.3, 0.5], 0.014, 0.01, '#6ab45f'),
        capsuleLimb('legFL', [-0.026, -0.01, 0.02], [-0.3, -1, 0.4], 0.008, 0.008, '#6ab45f'),
        capsuleLimb('legFR', [0.026, -0.01, 0.02], [0.3, -1, 0.4], 0.008, 0.008, '#6ab45f'),
      ],
      ring: { attach: [0, 0.022, -0.012] },
    },
  },
});

/* ---------------- 大型 ---------------- */
function pillowStripes(x0, part) {
  return [0, 1, 2].map((i) => ({
    shape: { kind: 'cylinder', halfHeight: 0.005, r: 0.0425 }, at: [x0 + i * 0.03, 0, 0], rot: [0, 0, PI / 2], color: '#d89a4c', part,
  }));
}


export const BIG_VARIANTS = Object.freeze({
  pillowCat: {
    label: 'ながーいねこ抱き枕', mass: 0.26,
    spec: {
      material: 'fabric', radius: 0.2, flat: true,
      core: [
        { shape: { kind: 'capsule', halfHeight: 0.05, r: 0.042 }, at: [-0.09, 0, 0], rot: [0, 0, PI / 2], color: '#f0c27b', squish: true },
        { shape: { kind: 'ball', r: 0.047 }, at: [-0.15, 0.006, 0], color: '#f0c27b', squish: true },
        { shape: { kind: 'cuboid', hx: 0.011, hy: 0.011, hz: 0.004 }, at: [-0.155, 0.05, -0.02], rot: [0, 0, PI / 4], color: '#f0c27b' },
        { shape: { kind: 'cuboid', hx: 0.011, hy: 0.011, hz: 0.004 }, at: [-0.155, 0.05, 0.02], rot: [0, 0, PI / 4], color: '#f0c27b' },
      ],
      details: [
        ...pillowStripes(-0.11),
        { shape: { kind: 'cuboid', hx: 0.005, hy: 0.0009, hz: 0.001 }, at: [-0.165, 0.016, 0.046], look: 'eye' },
        { shape: { kind: 'cuboid', hx: 0.005, hy: 0.0009, hz: 0.001 }, at: [-0.14, 0.016, 0.046], look: 'eye' },
        { shape: { kind: 'ball', r: 0.0035 }, at: [-0.152, 0.006, 0.048], color: '#f48fb1' },
        ...pillowStripes(0.06, 'tailHalf'),
        { shape: { kind: 'capsule', halfHeight: 0.02, r: 0.01 }, at: [0.2, 0.012, 0], rot: [0, 0, PI / 2 - 0.5], color: '#d89a4c', part: 'tailHalf' },
      ],
      limbs: [
        {
          key: 'tailHalf', hinge: [-0.002, 0, 0], massRatio: 0.45, stiffness: 25,
          parts: [{ shape: { kind: 'capsule', halfHeight: 0.05, r: 0.042 }, at: [0.092, 0, 0], rot: [0, 0, PI / 2], color: '#f0c27b', squish: true }],
        },
      ],
      ring: { attach: [-0.15, 0.053, 0] },
    },
  },
  nekoMechaBig: {
    label: 'でかネコメカ', mass: 0.32,
    spec: scaleSpec(nekoMechaSpec(MECHA_PALETTES.silver, { armStiffness: 450, tailStiffness: 110 }), 1.5),
  },
});

/* ---------------- マスコット ---------------- */
export const MASCOT_VARIANTS = Object.freeze({
  keychain: {
    label: 'まるどりキーホルダー', mass: 0.025,
    spec: {
      material: 'fabric', radius: 0.045,
      core: [
        { shape: { kind: 'ball', r: 0.026 }, at: [0, 0, 0], color: '#9ad0f5' },
        { shape: { kind: 'ball', r: 0.007 }, at: [0, 0.028, -0.004], color: '#9ad0f5' },
      ],
      details: [
        { shape: { kind: 'ellipsoid', rx: 0.006, ry: 0.012, rz: 0.004 }, at: [-0.025, -0.002, 0.002], rot: [0, 0, 0.4], color: '#7bb8e0' },
        { shape: { kind: 'ellipsoid', rx: 0.006, ry: 0.012, rz: 0.004 }, at: [0.025, -0.002, 0.002], rot: [0, 0, -0.4], color: '#7bb8e0' },
        { shape: { kind: 'ellipsoid', rx: 0.016, ry: 0.014, rz: 0.008 }, at: [0, -0.008, 0.02], color: '#ffffff' },
        { shape: { kind: 'cone', halfHeight: 0.005, r: 0.0045 }, at: [0, 0.004, 0.027], rot: [PI / 2, 0, 0], color: '#f39c34' },
        ...eyes(0.009, 0.009, 0.023, 0.0035),
      ],
      ring: { attach: [0, 0.033, -0.004], radius: 0.021, wire: 0.003 },
    },
  },
});
