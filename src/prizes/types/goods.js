import { MATERIAL } from '../../config/machine.js';

/**
 * Rigid goods: boxed toys (optionally with a hanger loop), tins and
 * capsule balls. Masses follow what the item would weigh in real life.
 */

export const BOX_VARIANTS = Object.freeze({
  smallBox: {
    label: 'ミニカーの箱', size: [0.12, 0.08, 0.06], mass: 0.16, hanger: true,
    colors: ['#2f6fb0', '#f2b33d'], title: 'MINI CAR',
  },
  figureBox: {
    label: 'フィギュアの箱', size: [0.10, 0.15, 0.07], mass: 0.22, hanger: true,
    colors: ['#c8475a', '#ffffff'], title: 'FIGURE', window: true,
  },
  robotBox: {
    label: 'ロボットキットの箱', size: [0.2, 0.12, 0.1], mass: 0.55, hanger: false,
    colors: ['#3b4a6b', '#e8a33d'], title: 'ROBO KIT',
  },
  blockBox: {
    label: 'ブロックセットの箱', size: [0.22, 0.13, 0.08], mass: 0.7, hanger: false,
    colors: ['#2e8b57', '#f6d55c'], title: 'BLOCKS',
  },
});

/** Flat bagged rubber mascots with a hanger tab (light, hook the tab). */
export const BAG_VARIANTS = Object.freeze({
  rubberBag: {
    label: 'ラバーマスコット（袋入り）', size: [0.08, 0.11, 0.012], mass: 0.02, hanger: true,
    colors: ['#eef4fb', '#5bc0de'], title: 'MASCOT', window: true,
  },
});

export const TIN_VARIANTS = Object.freeze({
  candyTin: { label: 'キャンディ缶', r: 0.036, height: 0.1, mass: 0.26, colors: ['#d9534f', '#ffffff'] },
});

export const BALL_VARIANTS = Object.freeze({
  capsule: { label: 'カプセルトイ', r: 0.034, mass: 0.045, colors: ['#5bc0de', '#f8f8f8'] },
  capsulePink: { label: 'カプセルトイ', r: 0.034, mass: 0.045, colors: ['#f48fb1', '#f8f8f8'] },
});

/** Hanger loop dimensions (clear plastic tab above the box). */
export function hangerGeometry(v) {
  const hy = v.size[1] / 2;
  const w = 0.016, h = 0.022, t = 0.0035, d = 0.004;
  return [
    { shape: { kind: 'cuboid', hx: t / 2, hy: h / 2, hz: d / 2 }, at: [-w, hy + h / 2, 0] },
    { shape: { kind: 'cuboid', hx: t / 2, hy: h / 2, hz: d / 2 }, at: [w, hy + h / 2, 0] },
    { shape: { kind: 'cuboid', hx: w + t / 2, hy: t / 2, hz: d / 2 }, at: [0, hy + h, 0] },
  ];
}

export function buildBox(builder, prize) {
  const v = prize.variant;
  const [sx, sy, sz] = v.size;
  const round = 0.003;
  const body = builder.body({ x: 0, y: 0, z: 0 }, { angularDamping: 0.3, ccd: true });
  const hangerMass = v.hanger ? 0.004 : 0;
  builder.collider(body, { kind: 'roundCuboid', hx: sx / 2 - round, hy: sy / 2 - round, hz: sz / 2 - round, round },
    { mass: v.mass - hangerMass, material: MATERIAL.cardboard });
  if (v.hanger) {
    for (const part of hangerGeometry(v)) {
      builder.collider(body, part.shape, { mass: hangerMass / 3, material: MATERIAL.plastic, at: part.at });
    }
  }
  prize.addPart('core', body, true);
}

/**
 * Rapier has no rolling resistance, so a ball or a can on its side would roll
 * across the felt floor mat almost forever. Angular damping stands in for it
 * (a plastic ball on felt stops within about a second).
 */
const ROLLING_RESISTANCE = { ball: 3, tin: 1.5 };

export function buildTin(builder, prize) {
  const v = prize.variant;
  const body = builder.body({ x: 0, y: 0, z: 0 }, { angularDamping: ROLLING_RESISTANCE.tin, ccd: true });
  builder.collider(body, { kind: 'cylinder', halfHeight: v.height / 2, r: v.r }, { mass: v.mass, material: MATERIAL.tin });
  prize.addPart('core', body, true);
}

export function buildBall(builder, prize) {
  const v = prize.variant;
  const body = builder.body({ x: 0, y: 0, z: 0 }, { angularDamping: ROLLING_RESISTANCE.ball, ccd: true });
  builder.collider(body, { kind: 'ball', r: v.r }, { mass: v.mass, material: MATERIAL.plastic });
  prize.addPart('core', body, true);
}

export const boxRadius = (v) => Math.hypot(v.size[0], v.size[1], v.size[2]) / 2;
export const tinRadius = (v) => Math.hypot(v.r * 2, v.height) / 2;
export const ballRadius = (v) => v.r;
