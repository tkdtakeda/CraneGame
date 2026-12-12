import { MATERIAL } from '../../config/machine.js';

/**
 * Plush toys: a stuffed core (torso + head + ears, one rigid compound),
 * four limbs on spring-loaded ball joints (they flop and spring back like
 * stuffing) and a ball-chain loop on the head that the claw toes can hook.
 *
 * The geometry description below is shared by the physics builder and the
 * view builder so the visuals always match the colliders.
 */

export const PLUSH_VARIANTS = Object.freeze({
  bear: { label: 'くまのぬいぐるみ', scale: 1.0, mass: 0.09, color: '#b07a4f', accent: '#e9cfb4', ears: 'round' },
  bunny: { label: 'うさぎのぬいぐるみ', scale: 0.95, mass: 0.08, color: '#f1ece4', accent: '#f4b6c2', ears: 'long' },
  cat: { label: 'ねこのぬいぐるみ', scale: 0.95, mass: 0.085, color: '#9aa3ad', accent: '#f2f2f2', ears: 'pointy' },
  chick: { label: 'ひよこのぬいぐるみ', scale: 0.85, mass: 0.06, color: '#f6d55c', accent: '#f39c34', ears: 'none' },
  jumbo: { label: 'ジャンボくま', scale: 1.4, mass: 0.32, color: '#7d5136', accent: '#e3c6a8', ears: 'round' },
});

const LIMB_SPECS = [
  // key, hinge (local, unit scale), direction of the limb
  { key: 'armL', hinge: [-0.04, 0.022, 0.006], dir: [-0.55, -0.8, 0.25], halfHeight: 0.014, r: 0.013 },
  { key: 'armR', hinge: [0.04, 0.022, 0.006], dir: [0.55, -0.8, 0.25], halfHeight: 0.014, r: 0.013 },
  { key: 'legL', hinge: [-0.022, -0.026, 0.022], dir: [-0.15, -0.35, 1], halfHeight: 0.012, r: 0.015 },
  { key: 'legR', hinge: [0.022, -0.026, 0.022], dir: [0.15, -0.35, 1], halfHeight: 0.012, r: 0.015 },
];

const RING = { radius: 0.017, segments: 8, wire: 0.0028, mass: 0.006, attachY: 0.106 };

const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Euler rotation that turns the +Y axis onto direction d. */
function eulerYTo(d) {
  // XYZ order: Rx(p)·Rz(r)·(0,1,0) = (-sin r, cos r·cos p, cos r·sin p)
  const [x, y, z] = d;
  return [Math.atan2(z, y), 0, -Math.asin(x)];
}

/**
 * Geometry description (unit-scaled by variant.scale).
 * Shapes use the same vocabulary as PrizeBuilder.collider.
 */
export function plushGeometry(v) {
  const s = v.scale;
  const core = [
    // Rounded-box torso: a plush sits on a flat-ish bottom instead of rolling like a ball.
    { role: 'torso', shape: { kind: 'roundCuboid', hx: 0.027 * s, hy: 0.026 * s, hz: 0.023 * s, round: 0.016 * s }, at: [0, 0, 0] },
    { role: 'head', shape: { kind: 'ball', r: 0.04 * s }, at: [0, 0.066 * s, 0] },
    { role: 'muzzle', shape: { kind: 'ball', r: 0.016 * s }, at: [0, 0.058 * s, 0.033 * s], accent: true },
    { role: 'belly', shape: { kind: 'ball', r: 0.026 * s }, at: [0, -0.004 * s, 0.022 * s], accent: true },
  ];
  if (v.ears === 'round') {
    core.push({ role: 'ear', shape: { kind: 'ball', r: 0.014 * s }, at: [-0.03 * s, 0.098 * s, -0.004 * s] });
    core.push({ role: 'ear', shape: { kind: 'ball', r: 0.014 * s }, at: [0.03 * s, 0.098 * s, -0.004 * s] });
  } else if (v.ears === 'long') {
    core.push({ role: 'ear', shape: { kind: 'capsule', halfHeight: 0.024 * s, r: 0.01 * s }, at: [-0.016 * s, 0.128 * s, -0.006 * s], rot: [0, 0, 0.18] });
    core.push({ role: 'ear', shape: { kind: 'capsule', halfHeight: 0.024 * s, r: 0.01 * s }, at: [0.016 * s, 0.128 * s, -0.006 * s], rot: [0, 0, -0.18] });
  } else if (v.ears === 'pointy') {
    core.push({ role: 'ear', shape: { kind: 'cuboid', hx: 0.011 * s, hy: 0.011 * s, hz: 0.004 * s }, at: [-0.024 * s, 0.1 * s, 0], rot: [0, 0, Math.PI / 4] });
    core.push({ role: 'ear', shape: { kind: 'cuboid', hx: 0.011 * s, hy: 0.011 * s, hz: 0.004 * s }, at: [0.024 * s, 0.1 * s, 0], rot: [0, 0, Math.PI / 4] });
  } else {
    core.push({ role: 'tuft', shape: { kind: 'ball', r: 0.008 * s }, at: [0, 0.108 * s, 0.004 * s], accent: true });
  }

  const limbs = LIMB_SPECS.map((l) => {
    const d = norm(l.dir);
    const len = (l.halfHeight + l.r) * s;
    return {
      key: l.key,
      hinge: l.hinge.map((c) => c * s),
      shape: { kind: 'capsule', halfHeight: l.halfHeight * s, r: l.r * s },
      at: [d[0] * len, d[1] * len, d[2] * len],
      rot: eulerYTo(d),
    };
  });

  // Ball-chain loop standing on top of the head (in the XY plane).
  const ringCenterY = RING.attachY * s + RING.radius;
  const ring = [];
  const segLen = 2 * RING.radius * Math.sin(Math.PI / RING.segments);
  for (let i = 0; i < RING.segments; i++) {
    const a = ((i + 0.5) / RING.segments) * Math.PI * 2;
    ring.push({
      shape: { kind: 'capsule', halfHeight: segLen / 2, r: RING.wire },
      at: [Math.sin(a) * RING.radius, -Math.cos(a) * RING.radius, 0],
      rot: [0, 0, a - Math.PI / 2], // capsule axis along the tangent
    });
  }

  return {
    core, limbs,
    ring: { center: [0, ringCenterY, 0], anchor: [0, RING.attachY * s, 0], radius: RING.radius, wire: RING.wire, segments: ring },
  };
}

/** Physics builder registered in PrizeRegistry. */
export function buildPlush(builder, prize) {
  const v = prize.variant;
  const geo = plushGeometry(v);
  const R = builder.R;
  const m = v.mass;
  const mat = MATERIAL.fabric;

  // Core compound.
  const core = builder.body({ x: 0, y: 0, z: 0 }, { angularDamping: 0.6, linearDamping: 0.1 });
  const coreMass = m * 0.74;
  const totalVol = geo.core.reduce((a, c) => a + approxVolume(c.shape), 0);
  for (const c of geo.core) {
    builder.collider(core, c.shape, { mass: (coreMass * approxVolume(c.shape)) / totalVol, material: mat, at: c.at, rot: c.rot });
  }
  prize.addPart('core', core, true);

  // Limbs on spring-loaded spherical joints.
  const limbMass = m * 0.06;
  for (const l of geo.limbs) {
    const hinge = { x: l.hinge[0], y: l.hinge[1], z: l.hinge[2] };
    const body = builder.body(hinge, { angularDamping: 1.5, linearDamping: 0.1 });
    builder.collider(body, l.shape, { mass: limbMass, material: mat, at: l.at, rot: l.rot });
    const joint = builder.physics.createJoint(R.JointData.spherical(hinge, { x: 0, y: 0, z: 0 }), core, body);
    joint.setContactsEnabled(false);
    // Rapier 0.21 returns spherical joints untyped; call the typed method explicitly.
    const motor = R.SphericalImpulseJoint.prototype.configureMotorPosition;
    for (const axis of [R.JointAxis.AngX, R.JointAxis.AngY, R.JointAxis.AngZ]) {
      motor.call(joint, axis, 0, 60, 4); // stuffing springs the limb back
    }
    prize.addPart(l.key, body);
    prize.addJoint(joint);
  }

  // Ball-chain loop (free to swing; this is what toes can hook).
  const rc = { x: geo.ring.center[0], y: geo.ring.center[1], z: geo.ring.center[2] };
  const ring = builder.body(rc, { angularDamping: 0.8, ccd: true });
  const segMass = 0.006 / geo.ring.segments.length;
  for (const seg of geo.ring.segments) {
    builder.collider(ring, seg.shape, { mass: segMass, material: MATERIAL.plastic, at: seg.at, rot: seg.rot });
  }
  const anchorCore = { x: geo.ring.anchor[0], y: geo.ring.anchor[1], z: geo.ring.anchor[2] };
  const anchorRing = { x: 0, y: -geo.ring.radius, z: 0 };
  const ringJoint = builder.physics.createJoint(R.JointData.spherical(anchorCore, anchorRing), core, ring);
  ringJoint.setContactsEnabled(false);
  prize.addPart('ring', ring);
  prize.addJoint(ringJoint);
}

function approxVolume(shape) {
  switch (shape.kind) {
    case 'ball': return (4 / 3) * Math.PI * shape.r ** 3;
    case 'capsule': return Math.PI * shape.r ** 2 * (2 * shape.halfHeight + (4 / 3) * shape.r);
    case 'cylinder': return Math.PI * shape.r ** 2 * 2 * shape.halfHeight;
    default: return 8 * shape.hx * shape.hy * shape.hz;
  }
}

/** Rough bounding radius used for pile placement. */
export const plushRadius = (v) => 0.075 * v.scale;
