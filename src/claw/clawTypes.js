/**
 * Claw geometry definitions (data only). Adding a new claw type means
 * adding an entry here; ClawRig and ClawView consume it generically.
 *
 * Arm profile coordinates are given in the arm's own plane:
 *   x = radial (outward from the head axis), y = vertical (relative to hinge).
 * Each polyline segment becomes a cuboid collider (and a matching mesh).
 */
export const CLAW_TYPES = Object.freeze({
  tri: {
    label: '3本爪',
    head: { radius: 0.045, halfHeight: 0.035, mass: 0.45 },
    hingeRadius: 0.038,
    hingeY: -0.03,
    armYaws: [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3],
    armMass: 0.04,
    armHalfWidth: 0.009,   // half size along the hinge axis
    armThickness: 0.008,
    profile: [
      [0.0, 0.0],
      [0.026, -0.07],
      [0.006, -0.116],
      [-0.019, -0.124],    // toe pointing inward (hooks tags and loops)
    ],
    angles: { open: 0.95, rest: 0.05, closed: -0.32, min: -0.32, max: 1.0 },
    stiffness: 6,          // N·m/rad, motor spring (force capped by grip torque)
    damping: 0.08,
    openTorque: 0.12,      // N·m, opening is done by a return spring, not by the grip coil
  },
  duo: {
    label: '2本アーム',
    head: { radius: 0.05, halfHeight: 0.035, mass: 0.5 },
    hingeRadius: 0.05,
    hingeY: -0.03,
    armYaws: [0, Math.PI],
    armMass: 0.06,
    armHalfWidth: 0.026,   // wide paddles push boxes reliably
    armThickness: 0.008,
    profile: [
      [0.0, 0.0],
      [0.016, -0.085],
      [0.002, -0.135],
      [-0.022, -0.141],
    ],
    angles: { open: 0.85, rest: 0.05, closed: -0.38, min: -0.38, max: 0.9 },
    stiffness: 7,
    damping: 0.1,
    openTorque: 0.15,
  },
});

/** Total length from hinge to toe tip (used for guides and reach checks). */
export function armReach(type) {
  const p = type.profile[type.profile.length - 1];
  return Math.hypot(p[0], p[1]);
}

/** Vertical distance from the head centre to the lowest toe point at rest. */
export function clawBottomOffset(type) {
  const lowest = Math.min(...type.profile.map((p) => p[1]));
  return -type.hingeY - lowest;
}

/**
 * Half-size of the claw's footprint (x, z) around the head axis with the
 * arms fully open. Real machines limit gantry travel so the open claw
 * clears the glass; ClawController derives its travel bounds from this.
 */
export function openFootprint(type) {
  const th = type.angles.open;
  const c = Math.cos(th), s = Math.sin(th);
  const pad = type.armThickness / 2 + 0.003; // segment thickness + toe cap
  let hx = type.head.radius, hz = type.head.radius;
  for (const yaw of type.armYaws) {
    const rad = [Math.cos(yaw), -Math.sin(yaw)]; // matches ClawRig: yaw rotation of +X
    const tan = [Math.sin(yaw), Math.cos(yaw)];
    for (const [x, y] of type.profile) {
      const r = type.hingeRadius + x * c - y * s + pad;
      for (const w of [-type.armHalfWidth, type.armHalfWidth]) {
        hx = Math.max(hx, Math.abs(r * rad[0] + w * tan[0]));
        hz = Math.max(hz, Math.abs(r * rad[1] + w * tan[1]));
      }
    }
  }
  return { hx, hz };
}
