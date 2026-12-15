/**
 * Physical dimensions of the cabinet and crane, in SI units
 * (metres, kilograms, seconds). Values approximate a typical
 * single-player prize crane.
 */
export const CABINET = Object.freeze({
  width: 0.8,       // X  (left ↔ right as seen by the player)
  depth: 0.6,       // Z  (back ↔ front, +Z is toward the player)
  height: 0.85,     // clear height above the prize floor
  wallThickness: 0.02,
  pitDepth: 0.35,   // how far below the floor the prize pit / drop chute goes
});

export const CRANE = Object.freeze({
  moveSpeed: 0.15,      // gantry speed m/s
  moveAccel: 0.9,       // m/s² (the gantry ramps up/down, which makes the claw sway)
  dropSpeed: 0.2,       // winch lowering speed m/s
  liftSpeed: 0.15,      // winch raising speed m/s
  returnSpeed: 0.17,    // speed when carrying the prize home
  winchTopY: 0.74,      // winch (rope top) height at rest
  marginX: 0.06,        // gantry travel margin from the side walls
  marginZ: 0.06,
  wallClearance: 0.008, // gap kept between the open claw and the glass (travel limit)
  slackTolerance: 0.006, // rope slack (m) that the winch interprets as "landed"
  settleTime: 0.25,     // pause after landing before the arms close
  closeTime: 1.1,       // time allotted for the arms to close
  releaseTime: 1.4,     // time the arms stay open above the chute
  liftHoldTime: 0.35,   // pause at the top before returning
});

/** Collision membership bits (Rapier interaction groups). */
export const GROUP = Object.freeze({
  STATIC: 0x0001,
  PRIZE: 0x0002,
  CLAW: 0x0004,
});

/** Pack Rapier interaction groups: membership in high 16 bits, filter in low 16 bits. */
export const groups = (membership, filter) => ((membership & 0xffff) << 16) | (filter & 0xffff);

/** Surface friction coefficients for the materials used. */
export const MATERIAL = Object.freeze({
  fabric: { friction: 0.9, restitution: 0.02 },
  cardboard: { friction: 0.55, restitution: 0.05 },
  tin: { friction: 0.35, restitution: 0.15 },
  wood: { friction: 0.42, restitution: 0.12 },   // lacquered wood: hard and slippery
  vinyl: { friction: 0.6, restitution: 0.15 },   // soft vinyl figures
  plastic: { friction: 0.4, restitution: 0.25 },
  clawMetal: { friction: 0.6, restitution: 0.0 }, // rubber coated tips
  floor: { friction: 0.6, restitution: 0.02 },
  acrylic: { friction: 0.3, restitution: 0.05 },
  steelBar: { friction: 0.25, restitution: 0.05 },
});

/** Fixed physics time step. 120 Hz keeps small claw tips stable. */
export const PHYSICS = Object.freeze({
  dt: 1 / 120,
  maxSubSteps: 6,
  solverIterations: 8,
  /**
   * Rapier's inner PGS passes per solver iteration (its default is 1). Light
   * limbs and ball chains wedged in a pile chattered at ~40 Hz with one pass
   * and kept the pile awake; two passes cut that chatter about 3-5x and
   * let piles fall asleep sooner, which more than pays for the extra work.
   */
  internalPgsIterations: 2,
  gravity: -9.81,
});
