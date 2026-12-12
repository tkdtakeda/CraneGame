import * as THREE from 'three';

const HALF_PI = Math.PI / 2;
const DEG = Math.PI / 180;

/**
 * Camera presets as orbit coordinates around the cabinet.
 * az: azimuth (0 = in front, +90° = right side, -90° = left side)
 * el: elevation above the horizon, dist: distance to the target.
 */
export const CAMERA_VIEWS = Object.freeze({
  front: { label: '正面', az: 0, el: 0.46, dist: 1.6 },
  right: { label: '右側面', az: 90 * DEG, el: 0.4, dist: 1.6 },
  left: { label: '左側面', az: -90 * DEG, el: 0.4, dist: 1.6 },
  top: { label: '真上', az: 0, el: 1.42, dist: 1.75 },
});

/** The back of the cabinet stands against a wall: you can walk around to either side, not behind. */
const AZ_LIMIT = 100 * DEG;
const EL_MIN = 0.12;
const EL_MAX = 1.45;

/**
 * Orbit-style "walk around the machine" camera.
 * - Presets animate smoothly; drag / keys move the target orbit freely.
 * - Control axes snap to the nearest side of the cabinet so the stick
 *   always moves the gantry along screen-aligned machine axes.
 */
export class OrbitCamera {
  constructor(camera, target = new THREE.Vector3(0, 0.27, 0)) {
    this.camera = camera;
    this.target = target;
    this.current = { ...CAMERA_VIEWS.front };
    this.goal = { ...CAMERA_VIEWS.front };
    this.preset = 'front';
    this.apply();
  }

  /** Jump or glide to a preset. */
  setPreset(id, instant = false) {
    const v = CAMERA_VIEWS[id];
    if (!v) return;
    this.preset = id;
    this.goal = { az: v.az, el: v.el, dist: v.dist };
    if (instant) { this.current = { ...this.goal }; this.apply(); }
  }

  /** Free orbit by a delta (radians). Leaves preset mode. */
  orbitBy(dAz, dEl = 0) {
    this.goal.az = THREE.MathUtils.clamp(this.goal.az + dAz, -AZ_LIMIT, AZ_LIMIT);
    this.goal.el = THREE.MathUtils.clamp(this.goal.el + dEl, EL_MIN, EL_MAX);
    this.goal.dist = Math.max(this.goal.dist, 1.55);
    this.preset = this.matchPreset();
  }

  matchPreset() {
    for (const [id, v] of Object.entries(CAMERA_VIEWS)) {
      if (Math.abs(v.az - this.goal.az) < 4 * DEG && Math.abs(v.el - this.goal.el) < 0.08) return id;
    }
    return null;
  }

  update(dt) {
    const k = 1 - Math.exp(-dt * 7); // critically damped-ish smoothing
    for (const key of ['az', 'el', 'dist']) this.current[key] += (this.goal[key] - this.current[key]) * k;
    this.apply();
  }

  apply() {
    const { az, el, dist } = this.current;
    this.camera.position.set(
      this.target.x + dist * Math.sin(az) * Math.cos(el),
      this.target.y + dist * Math.sin(el),
      this.target.z + dist * Math.cos(az) * Math.cos(el),
    );
    this.camera.lookAt(this.target);
  }

  /** Azimuth snapped to the nearest cabinet side (0, ±90°). */
  snappedAzimuth() {
    return Math.round(this.current.az / HALF_PI) * HALF_PI;
  }

  /** Screen-relative control axes in world XZ: right and "up" (= away from the viewer). */
  controlAxes() {
    const s = this.snappedAzimuth();
    const r = (v) => Math.round(v); // exact 0/±1 after snapping
    return { right: [r(Math.cos(s)), r(-Math.sin(s))], up: [r(-Math.sin(s)), r(-Math.cos(s))] };
  }

  /** Perpendicular view for the picture-in-picture camera. */
  pipOrbit() {
    const az = this.snappedAzimuth();
    const pipAz = az === 0 ? HALF_PI : 0;
    return { az: pipAz, el: 0.4, dist: 1.6, label: pipAz === 0 ? '正面' : '右側面' };
  }

  /** Human readable description of where the viewer stands. */
  label() {
    if (this.preset) return CAMERA_VIEWS[this.preset].label;
    const deg = Math.round(this.current.az / DEG);
    if (Math.abs(deg) < 8) return '正面';
    return `${deg > 0 ? '右' : '左'}へ ${Math.abs(deg)}°`;
  }

  /** Place another camera on an orbit (used for PiP). */
  static place(camera, target, { az, el, dist }) {
    camera.position.set(
      target.x + dist * Math.sin(az) * Math.cos(el),
      target.y + dist * Math.sin(el),
      target.z + dist * Math.cos(az) * Math.cos(el),
    );
    camera.lookAt(target);
  }
}
