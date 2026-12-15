import { MATERIAL } from '../../config/machine.js';
import { buildSquish } from '../squish.js';

/**
 * Generic, data-driven builder for character prizes (plush, dolls, robots,
 * food mascots, animals ...). A variant carries a `spec`:
 *
 * {
 *   material: 'fabric' | 'wood' | 'tin' | 'vinyl' | 'plastic',   // physics material
 *   core:    [{ shape, at, rot, color, look?, squish? }],   // one rigid compound body
 *   limbs:   [{ key, hinge, parts:[{shape,at,rot,color,squish?}], massRatio?, stiffness?, dampingRatio? }],
 *            // squish: true | {...}: the part is a real soft body (see ../squish.js);
 *            //   kinds softBox, ball, capsule
 *            // stiffness = natural frequency² (rad²/s²) of the limb on its seam,
 *            // dampingRatio ζ of the stuffing/seam friction (default 0.7)
 *   details: [{ shape, at, rot, color, look?, part? }],  // visual only (eyes, prints ...)
 *   ring:    { attach:[x,y,z], radius?, wire? } | null, // ball-chain loop to hook
 *   radius:  number,  // rough size for pile placement
 *   flat:    boolean, // rests lying down by design (don't tip at spawn)
 * }
 *
 * The same spec drives the view (render/SoftToyView.js), so colliders and
 * visuals can never drift apart.
 */

export const RING_DEFAULT = { radius: 0.017, wire: 0.0028, segments: 8, mass: 0.006 };

/* ---------- spec helper functions (used by variant definitions) ---------- */

const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Euler rotation (XYZ order) that turns +Y onto direction d. */
export function eulerYTo(d) {
  const [x, y, z] = norm(d);
  return [Math.atan2(z, y), 0, -Math.asin(x)];
}

/** A capsule limb hanging from `hinge` along direction `dir`. */
export function capsuleLimb(key, hinge, dir, halfHeight, r, color, opts = {}) {
  const d = norm(dir);
  const len = halfHeight + r;
  return {
    key,
    hinge,
    parts: [{ shape: { kind: 'capsule', halfHeight, r }, at: [d[0] * len, d[1] * len, d[2] * len], rot: eulerYTo(d), color }],
    ...opts,
  };
}

/** A pair of eyes as visual details. */
export function eyes(x, y, z, r = 0.0045, part) {
  return [-1, 1].map((s) => ({ shape: { kind: 'ball', r }, at: [s * x, y, z], look: 'eye', part }));
}

/** Pink cheeks as visual details. */
export function cheeks(x, y, z, r = 0.006, color = '#f6a5b5') {
  return [-1, 1].map((s) => ({ shape: { kind: 'ellipsoid', rx: r, ry: r * 0.7, rz: r * 0.35 }, at: [s * x, y, z], color, look: 'felt' }));
}

/** Ring segments (capsules around a circle in the XY plane). */
export function ringSegments(radius, wire, segments = RING_DEFAULT.segments) {
  const segLen = 2 * radius * Math.sin(Math.PI / segments);
  const list = [];
  for (let i = 0; i < segments; i++) {
    const a = ((i + 0.5) / segments) * Math.PI * 2;
    list.push({
      shape: { kind: 'capsule', halfHeight: segLen / 2, r: wire },
      at: [Math.sin(a) * radius, -Math.cos(a) * radius, 0],
      rot: [0, 0, a - Math.PI / 2], // capsule axis along the tangent
    });
  }
  return list;
}

const SCALED_KEYS = ['r', 'halfHeight', 'hx', 'hy', 'hz', 'round', 'radius', 'tube', 'rx', 'ry', 'rz'];

/**
 * Uniformly scale a spec (shapes, positions, hinges, ring attach point).
 * Ball-chain loops keep their real-world size.
 */
/** Scale one shape's dimensions (not its placement). */
export function scaleShape(sh, s) {
  const o = { ...sh };
  for (const k of SCALED_KEYS) if (o[k] != null) o[k] *= s;
  if (o.points) o.points = o.points.map((pt) => pt.map((x) => x * s));
  return o;
}

/**
 * Stuffed fabric gives under a claw toe or a neighbour's weight. A rigid
 * engine can't squash, so fabric colliders are slightly smaller than the
 * cloth you see: toes sink in a little instead of catching the outer fuzz,
 * and plush in a pile nests rather than locking together edge to edge.
 */
export const SOFT_SHRINK = 0.92;

export function scaleSpec(spec, s) {
  const sv = (a) => a && a.map((x) => x * s);
  const shape = (sh) => scaleShape(sh, s);
  const part = (p) => ({ ...p, shape: shape(p.shape), at: sv(p.at) });
  return {
    ...spec,
    radius: (spec.radius ?? 0.075) * s,
    core: spec.core.map(part),
    details: (spec.details || []).map(part),
    limbs: (spec.limbs || []).map((l) => ({ ...l, hinge: sv(l.hinge), parts: l.parts.map(part) })),
    ring: spec.ring ? { ...spec.ring, attach: sv(spec.ring.attach) } : null,
  };
}

export function approxVolume(shape) {
  switch (shape.kind) {
    case 'ball': return (4 / 3) * Math.PI * shape.r ** 3;
    case 'capsule': return Math.PI * shape.r ** 2 * (2 * shape.halfHeight + (4 / 3) * shape.r);
    case 'cylinder': return Math.PI * shape.r ** 2 * 2 * shape.halfHeight;
    case 'cone': return (Math.PI * shape.r ** 2 * 2 * shape.halfHeight) / 3;
    case 'hull': {
      const xs = shape.points.map((p) => p[0]), ys = shape.points.map((p) => p[1]), zs = shape.points.map((p) => p[2]);
      const span = (a) => Math.max(...a) - Math.min(...a);
      return span(xs) * span(ys) * span(zs) * 0.55;
    }
    case 'softBox':
    case 'roundCuboid': return 8 * (shape.hx + shape.round) * (shape.hy + shape.round) * (shape.hz + shape.round) * 0.8;
    default: return 8 * shape.hx * shape.hy * shape.hz;
  }
}

/* ---------- joint dynamics (physically scaled) ---------- */

const GRAVITY = 9.81;
/** Seam + stuffing friction of plush limbs: near critical damping (a few small wobbles). */
export const LIMB_DAMPING_RATIO = 0.7;
/** Ball-chain friction (beads rubbing in the eyelet): a hanging tag settles in a few swings. */
export const CHAIN_DAMPING_RATIO = 0.3;

/** Rough half-extent of a shape (for its own moment of inertia). */
function halfExtent(shape) {
  switch (shape.kind) {
    case 'ball': return shape.r;
    case 'capsule': return shape.halfHeight + shape.r;
    case 'cylinder':
    case 'cone': return Math.max(shape.halfHeight, shape.r);
    case 'hull': return Math.max(...shape.points.map((p) => Math.hypot(p[0], p[1], p[2])));
    default: return Math.max(shape.hx, shape.hy, shape.hz) + (shape.round || 0);
  }
}

/** Moment of inertia of a limb about its hinge (parallel-axis theorem). */
export function inertiaAboutHinge(parts, mass) {
  const vol = parts.reduce((a, p) => a + approxVolume(p.shape), 0);
  let I = 0;
  for (const p of parts) {
    const m = (mass * approxVolume(p.shape)) / vol;
    const d2 = p.at[0] ** 2 + p.at[1] ** 2 + p.at[2] ** 2;
    I += m * (d2 + halfExtent(p.shape) ** 2 / 3);
  }
  return I;
}

/**
 * Spring-damper of a joint as real torques (N·m/rad, N·m·s/rad):
 * k = I·ω², c = 2·ζ·I·ω. Force-based, so heavier/longer limbs swing slower
 * and every swing loses energy — a damped oscillation under gravity.
 */
export function jointSpring(I, omega, zeta) {
  return { stiffness: I * omega * omega, damping: 2 * zeta * I * omega };
}

/** Configure the three angular motors of a spherical joint. */
function setSphericalSpring(R, joint, { stiffness, damping }) {
  const proto = R.SphericalImpulseJoint.prototype; // Rapier 0.21 returns spherical joints untyped
  for (const axis of [R.JointAxis.AngX, R.JointAxis.AngY, R.JointAxis.AngZ]) {
    proto.configureMotorModel.call(joint, axis, R.MotorModel.ForceBased);
    proto.configureMotorPosition.call(joint, axis, 0, stiffness, damping);
  }
}

/* ---------- physics builder (registered in PrizeRegistry) ---------- */

const vec = (a) => ({ x: a[0], y: a[1], z: a[2] });

/** Shared key between a squishy part's physics skin and its view mesh. */
export const squishId = (partKey, index) => `${partKey}#${index}`;

export function buildSoftToy(builder, prize) {
  const v = prize.variant;
  const spec = v.spec;
  const R = builder.R;
  const mat = MATERIAL[spec.material] || MATERIAL.fabric;
  const m = v.mass;
  const soft = spec.material === 'fabric';
  const solid = (sh) => (soft ? scaleShape(sh, SOFT_SHRINK) : sh);

  const limbs = spec.limbs || [];
  const limbMassTotal = limbs.reduce((a, l) => a + m * (l.massRatio ?? 0.06), 0);
  const coreMass = Math.max(m * 0.2, m - limbMassTotal);

  // Core compound.
  const core = builder.body({ x: 0, y: 0, z: 0 }, {
    angularDamping: soft ? 0.6 : 0.3, linearDamping: soft ? 0.1 : 0.05, ccd: !soft,
  });
  const totalVol = spec.core.reduce((a, c) => a + approxVolume(c.shape), 0);
  spec.core.forEach((c, i) => {
    const mass = (coreMass * approxVolume(c.shape)) / totalVol;
    if (c.squish) {
      buildSquish(builder, prize, { id: squishId('core', i), owner: core, shape: c.shape, rigidShape: solid(c.shape), at: c.at, rot: c.rot, mass, material: mat, opts: c.squish });
    } else {
      builder.collider(core, solid(c.shape), { mass, material: mat, at: c.at, rot: c.rot });
    }
  });
  prize.addPart('core', core, true);

  // Limbs on spring-loaded ball joints (stuffing / soft vinyl springs back).
  for (const l of limbs) {
    const hinge = vec(l.hinge);
    // Air drag only; energy loss of the swing comes from the joint friction below.
    const body = builder.body(hinge, { angularDamping: 0.05, linearDamping: 0.05 });
    const limbMass = m * (l.massRatio ?? 0.06);
    const vol = l.parts.reduce((a, p) => a + approxVolume(p.shape), 0);
    l.parts.forEach((p, i) => {
      const mass = (limbMass * approxVolume(p.shape)) / vol;
      if (p.squish) {
        buildSquish(builder, prize, { id: squishId(l.key, i), owner: body, shape: p.shape, rigidShape: solid(p.shape), at: p.at, rot: p.rot, mass, material: mat, opts: p.squish });
      } else {
        builder.collider(body, solid(p.shape), { mass, material: mat, at: p.at, rot: p.rot });
      }
    });
    const joint = builder.physics.createJoint(R.JointData.spherical(hinge, { x: 0, y: 0, z: 0 }), core, body);
    joint.setContactsEnabled(false);
    const I = inertiaAboutHinge(l.parts, limbMass);
    setSphericalSpring(R, joint, jointSpring(I, Math.sqrt(l.stiffness ?? 60), l.dampingRatio ?? LIMB_DAMPING_RATIO));
    prize.addPart(l.key, body);
    prize.addJoint(joint);
  }

  // Ball-chain loop: swings freely; claw toes can hook it.
  if (spec.ring) {
    const radius = spec.ring.radius ?? RING_DEFAULT.radius;
    const wire = spec.ring.wire ?? RING_DEFAULT.wire;
    const a = spec.ring.attach;
    const ring = builder.body({ x: a[0], y: a[1] + radius, z: a[2] }, { angularDamping: 0.05, linearDamping: 0.05, ccd: true });
    const segs = ringSegments(radius, wire);
    for (const seg of segs) {
      builder.collider(ring, seg.shape, { mass: RING_DEFAULT.mass / segs.length, material: MATERIAL.plastic, at: seg.at, rot: seg.rot });
    }
    const joint = builder.physics.createJoint(R.JointData.spherical(vec(a), { x: 0, y: -radius, z: 0 }), core, ring);
    joint.setContactsEnabled(false);
    // A ball chain hangs freely (no spring); bead friction damps its pendulum swing.
    // Pendulum about the eyelet: I = 2·m·r², ω = √(g / 2r).
    const I = 2 * RING_DEFAULT.mass * radius * radius;
    const { damping } = jointSpring(I, Math.sqrt(GRAVITY / (2 * radius)), CHAIN_DAMPING_RATIO);
    setSphericalSpring(R, joint, { stiffness: 0, damping });
    prize.addPart('ring', ring);
    prize.addJoint(joint);
  }
}

export const softToyRadius = (v) => v.spec.radius ?? 0.075;
