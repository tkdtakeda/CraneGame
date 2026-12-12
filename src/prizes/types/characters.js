import { capsuleLimb, eyes, cheeks } from './softToy.js';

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
        { shape: { kind: 'cuboid', hx: 0.034, hy: 0.027, hz: 0.001 }, at: [0, -0.009, 0.0185], color: '#fff2d6', look: 'felt' },
        { shape: { kind: 'cylinder', halfHeight: 0.001, r: 0.021 }, at: [-0.017, 0.026, 0.0185], rot: [PI / 2, 0, 0], color: '#fff2d6', look: 'felt' },
        { shape: { kind: 'cylinder', halfHeight: 0.001, r: 0.021 }, at: [0.017, 0.026, 0.0185], rot: [PI / 2, 0, 0], color: '#fff2d6', look: 'felt' },
        ...eyes(0.012, 0.008, 0.02, 0.0042),
        ...cheeks(0.022, -0.002, 0.0195, 0.005),
      ],
      ring: { attach: [0, 0.05, 0] },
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
        { shape: { kind: 'capsule', halfHeight: 0.05, r: 0.042 }, at: [-0.09, 0, 0], rot: [0, 0, PI / 2], color: '#f0c27b' },
        { shape: { kind: 'ball', r: 0.047 }, at: [-0.15, 0.006, 0], color: '#f0c27b' },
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
          key: 'tailHalf', hinge: [-0.002, 0, 0], massRatio: 0.45, stiffness: 25, damping: 3,
          parts: [{ shape: { kind: 'capsule', halfHeight: 0.05, r: 0.042 }, at: [0.092, 0, 0], rot: [0, 0, PI / 2], color: '#f0c27b' }],
        },
      ],
      ring: { attach: [-0.15, 0.053, 0] },
    },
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
