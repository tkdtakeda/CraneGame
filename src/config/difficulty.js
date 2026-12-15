/**
 * Difficulty presets. Real machines differ mainly by arm power (grip torque),
 * "power drop" after lifting, claw sway and play time.
 * No payout-probability logic exists: results depend purely on physics.
 */
export const DIFFICULTY_PRESETS = Object.freeze({
  real: {
    label: '実機相当',
    gripTorque: 0.32,     // N·m max motor torque per arm
    postLiftRatio: 0.55,  // fraction of grip kept after reaching the top
    ropeLength: 0.11,     // longer rope → more sway
    timeLimit: 15,
  },
  easy: {
    label: 'やや易しめ',
    gripTorque: 0.5,
    postLiftRatio: 0.8,
    ropeLength: 0.08,
    timeLimit: 20,
  },
  practice: {
    label: '練習',
    gripTorque: 0.8,
    postLiftRatio: 1.0,
    ropeLength: 0.06,
    timeLimit: 0, // 0 = unlimited
  },
});

export const DEFAULT_SETTINGS = Object.freeze({
  difficulty: 'easy',
  clawType: 'tri',       // 'tri' (3 claws) | 'duo' (2 arms)
  gripTorque: DIFFICULTY_PRESETS.easy.gripTorque,
  postLiftRatio: DIFFICULTY_PRESETS.easy.postLiftRatio,
  ropeLength: DIFFICULTY_PRESETS.easy.ropeLength,
  timeLimit: DIFFICULTY_PRESETS.easy.timeLimit,
  dropGuide: true,
  sideView: true,
  sound: true,
  stage: 'pile',
  pricePerPlay: 100,
  cameraView: 'front',
  graphicsQuality: 'auto', // 'auto' | 'high' | 'medium' | 'low'
});

/** Slider ranges used by the settings UI. */
export const SETTING_RANGES = Object.freeze({
  gripTorque: { min: 0.15, max: 1.0, step: 0.01, unit: 'N·m' },
  postLiftRatio: { min: 0.3, max: 1.0, step: 0.05, unit: '' },
  ropeLength: { min: 0.05, max: 0.16, step: 0.01, unit: 'm' },
  timeLimit: { min: 0, max: 60, step: 5, unit: '秒' },
});
