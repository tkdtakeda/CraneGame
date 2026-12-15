/**
 * Sample stages (the "sample data" of this app). Each stage is pure data:
 * cabinet layout (drop zones, guards, bridge bars, claw home) + prizes.
 * Prizes loaded from here are tagged source:'sample', so they can be
 * removed in one action without touching user-added prizes.
 *
 * Coordinates: metres. X: left(-)/right(+), Z: back(-)/front(+), Y: up.
 * Cabinet interior spans x ∈ [-0.4, 0.4], z ∈ [-0.3, 0.3]. Pile areas stay within
 * x ∈ [-0.3, 0.3], z ∈ [-0.23, 0.23]: the open claw stops short of the glass,
 * so prizes further out could only be reached with a toe (see StaffService).
 */

const GUARD_H = 0.075;
const GUARD_T = 0.006;

/** Front-left chute with acrylic guards on its two inner sides. */
function frontLeftChute(size = 0.24) {
  const zone = { x0: -0.4, x1: -0.4 + size, z0: 0.3 - size, z1: 0.3 };
  return {
    zone,
    guards: [
      { x0: zone.x1, x1: zone.x1 + GUARD_T, z0: zone.z0, z1: zone.z1, h: GUARD_H },
      { x0: zone.x0, x1: zone.x1 + GUARD_T, z0: zone.z0 - GUARD_T, z1: zone.z0, h: GUARD_H },
    ],
    home: { x: (zone.x0 + zone.x1) / 2 + 0.02, z: (zone.z0 + zone.z1) / 2 - 0.02 },
  };
}

function frontRightChute(size = 0.24) {
  const zone = { x0: 0.4 - size, x1: 0.4, z0: 0.3 - size, z1: 0.3 };
  return {
    zone,
    guards: [
      { x0: zone.x0 - GUARD_T, x1: zone.x0, z0: zone.z0, z1: zone.z1, h: GUARD_H },
      { x0: zone.x0 - GUARD_T, x1: zone.x1, z0: zone.z0 - GUARD_T, z1: zone.z0, h: GUARD_H },
    ],
    home: { x: (zone.x0 + zone.x1) / 2 - 0.02, z: (zone.z0 + zone.z1) / 2 - 0.02 },
  };
}

const leftChute = frontLeftChute();
const rightChute = frontRightChute();

export const STAGE_PRESETS = Object.freeze({
  pile: {
    id: 'pile',
    label: 'キャラクター山積み',
    description: 'ぬいぐるみ・人形・ロボ・食べ物キャラなど全種類から毎回ランダムに山積み。',
    icon: 'fa-mountain',
    seed: 1201,
    layout: {
      dropZones: [leftChute.zone],
      guards: leftChute.guards,
      bars: [],
      home: leftChute.home,
      recoverPoint: { x: 0.15, z: -0.1 },
    },
    pile: {
      // Piled toward the back/right so prizes overlap and lean on each other.
      // 26 prizes drawn from the whole character pool: "並べ直す" changes the line-up.
      area: { x0: -0.3, x1: 0.3, z0: -0.23, z1: 0.2 },
      cell: 0.12,
      lyingRatio: 0.35,
      total: 26,
      pool: [
        { ref: 'plush:bear', weight: 2 }, { ref: 'plush:bunny', weight: 2 }, { ref: 'plush:cat', weight: 2 },
        { ref: 'plush:chick' }, { ref: 'plush:panda', weight: 2 }, { ref: 'plush:jumbo', weight: 0.6 },
        { ref: 'animal:penguin', weight: 1.5 }, { ref: 'animal:dino' }, { ref: 'animal:seal' }, { ref: 'animal:frog' },
        { ref: 'doll:yarnDoll' }, { ref: 'doll:kokeshi' },
        { ref: 'robot:tinRobot' }, { ref: 'robot:roundRobot' },
        { ref: 'robot:nekoMechaSilver', weight: 0.8 }, { ref: 'robot:nekoMechaMint', weight: 0.8 }, { ref: 'robot:nekoMechaPink', weight: 0.8 },
        { ref: 'food:onigiri' }, { ref: 'food:shokupan' }, { ref: 'food:loafBread' }, { ref: 'food:toast' },
        { ref: 'food:donut' }, { ref: 'food:ebiFry' },
        { ref: 'big:pillowCat', weight: 0.5 }, { ref: 'big:nekoMechaBig', weight: 0.4 },
        { ref: 'mascot:keychain', weight: 1.5 }, { ref: 'bag:rubberBag' },
        { ref: 'ball:capsule' }, { ref: 'ball:capsulePink' },
        { ref: 'box:smallBox', weight: 0.7 }, { ref: 'tin:candyTin', weight: 0.5 },
      ],
    },
  },

  bridge: {
    id: 'bridge',
    label: '橋渡し（箱）',
    description: '2本の棒に渡した重い箱。ずらして傾け、棒の間から落とします。',
    icon: 'fa-grip-lines-vertical',
    seed: 77,
    layout: {
      dropZones: [leftChute.zone, { x0: -0.02, x1: 0.28, z0: -0.2, z1: 0.2 }],
      guards: leftChute.guards,
      bars: [
        { x: 0.06, y: 0.08, z0: -0.27, z1: 0.27, r: 0.012 },
        { x: 0.2, y: 0.08, z0: -0.27, z1: 0.27, r: 0.012 },
      ],
      home: leftChute.home,
      recoverPoint: { x: -0.2, z: -0.15 },
    },
    placements: [
      { ref: 'box:robotBox', x: 0.13, y: 0.16, z: 0.0, ry: 0.04 },
    ],
    pile: {
      area: { x0: -0.3, x1: -0.08, z0: -0.23, z1: 0.0 },
      cell: 0.12,
      items: [
        { ref: 'ball:capsule', count: 2 },
        { ref: 'plush:chick', count: 1 },
      ],
    },
  },

  tags: {
    id: 'tags',
    label: 'タグ引っ掛け練習',
    description: '頭のボールチェーンを爪で引っ掛ける練習用。数は少なめです。',
    icon: 'fa-link',
    seed: 5,
    layout: {
      dropZones: [leftChute.zone],
      guards: leftChute.guards,
      bars: [],
      home: leftChute.home,
      recoverPoint: { x: 0.1, z: -0.1 },
    },
    placements: [
      { ref: 'plush:bear', x: -0.08, y: 0.06, z: 0.12, ry: 0.4 },
      { ref: 'plush:bunny', x: 0.08, y: 0.06, z: 0.1, ry: -0.3 },
      { ref: 'plush:cat', x: -0.1, y: 0.06, z: -0.12, ry: 0.1 },
      { ref: 'plush:jumbo', x: 0.2, y: 0.08, z: -0.1, ry: -0.5 },
      { ref: 'box:figureBox', x: 0.25, y: 0.09, z: 0.15, ry: 0.2 },
    ],
  },

  mixed: {
    id: 'mixed',
    label: 'ミックス（右落とし口）',
    description: '箱・缶・ぬいぐるみの混在。右手前の落とし口を狙います。',
    icon: 'fa-shapes',
    seed: 314,
    layout: {
      dropZones: [rightChute.zone],
      guards: rightChute.guards,
      bars: [],
      home: rightChute.home,
      recoverPoint: { x: -0.15, z: -0.1 },
    },
    pile: {
      area: { x0: -0.3, x1: 0.3, z0: -0.23, z1: 0.23 },
      cell: 0.14,
      lyingRatio: 0.25,
      items: [
        { ref: 'box:smallBox', count: 2 },
        { ref: 'box:figureBox', count: 2 },
        { ref: 'tin:candyTin', count: 2 },
        { ref: 'plush:bear', count: 2 },
        { ref: 'plush:cat', count: 2 },
        { ref: 'plush:chick', count: 1 },
        { ref: 'ball:capsule', count: 2 },
      ],
    },
  },
});

export const DEFAULT_STAGE = 'pile';
