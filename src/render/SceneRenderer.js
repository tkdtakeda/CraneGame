import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CABINET, GROUP, groups } from '../config/machine.js';
import { CabinetView } from './CabinetView.js';
import { ClawView } from './ClawView.js';
import { SquishDeformer } from './SquishDeformer.js';
import { createPrizeView } from './PrizeViews.js';
import { OrbitCamera } from './OrbitCamera.js';

export { CAMERA_VIEWS } from './OrbitCamera.js';

const QUERY_GROUPS = groups(0xffff, GROUP.STATIC | GROUP.PRIZE);

/**
 * Graphics quality levels (resolution and shadows are the main GPU costs).
 * Physics is unaffected: the game plays the same at every level.
 */
export const QUALITY_LEVELS = Object.freeze({
  high: { label: '高', pixelRatio: 2, shadowMap: 2048, shadows: true },
  medium: { label: '標準', pixelRatio: 1, shadowMap: 1024, shadows: true },
  low: { label: '軽量', pixelRatio: 0.75, shadowMap: 512, shadows: false },
});

/**
 * Owns the Three.js renderer, scene, cameras (main + picture-in-picture
 * side view) and the mapping from physics bodies to meshes.
 */
export class SceneRenderer {
  constructor(container, physics) {
    this.container = container;
    this.physics = physics;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setScissorTest(true);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#eef3f9');
    this.scene.fog = new THREE.Fog('#eef3f9', 3, 7);
    // Image-based lighting so chrome and plastic get believable reflections.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();
    this.setupLights();
    this.setupRoom();

    this.mainCamera = new THREE.PerspectiveCamera(42, 1, 0.02, 20);
    this.pipCamera = new THREE.PerspectiveCamera(38, 1, 0.02, 20);
    this.orbit = new OrbitCamera(this.mainCamera);
    this.pipEnabled = true;
    this.pipRect = { x: 0, y: 0, w: 0, h: 0 };
    this.pipLabel = '';
    this.onViewChanged = null; // (label, presetId|null) => void

    this.cabinetView = new CabinetView(this.scene);
    this.clawView = new ClawView(this.scene);
    /** @type {Map<number, {prize, bindings:{body, obj}[]}>} */
    this.prizeViews = new Map();
    this.guide = this.createGuide();

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.setupDragOrbit();
  }

  /** Drag on the 3D view to walk around the cabinet (mouse and touch). */
  setupDragOrbit() {
    const el = this.renderer.domElement;
    let last = null;
    el.addEventListener('pointerdown', (e) => {
      last = { x: e.clientX, y: e.clientY, id: e.pointerId };
      el.setPointerCapture(e.pointerId);
      el.classList.add('is-dragging');
    });
    el.addEventListener('pointermove', (e) => {
      if (!last || e.pointerId !== last.id) return;
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      last.x = e.clientX; last.y = e.clientY;
      this.orbitBy(-dx * 0.006, dy * 0.004);
    });
    const end = () => { last = null; el.classList.remove('is-dragging'); };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('dblclick', () => this.setView('front'));
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight('#ffffff', '#b8c6d8', 0.7);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight('#fff8ee', 2.2);
    key.position.set(0.4, 1.6, 0.6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    this.keyLight = key;
    const s = 0.6;
    Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.2, far: 3 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.01;
    this.scene.add(key);
    const fill = new THREE.PointLight('#dbe8ff', 0.6, 2.5);
    fill.position.set(-0.3, 0.7, 0.5);
    this.scene.add(fill);
  }

  setupRoom() {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: '#d5dde8', roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -CABINET.pitDepth - 0.32;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  /** Landing guide: vertical dashed line and a ring where the claw will touch down. */
  createGuide() {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.03, 0.038, 40),
      // Depth-tested so the guide never shows through the canopy, frame or prizes in front of it;
      // polygonOffset keeps it on top of the surface it lies on.
      new THREE.MeshBasicMaterial({
        color: '#e8a33d', transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 10;
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.006, 16),
      new THREE.MeshBasicMaterial({ color: '#e8a33d', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    );
    dot.rotation.x = -Math.PI / 2;
    dot.renderOrder = 10;
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3));
    const line = new THREE.Line(lineGeo, new THREE.LineDashedMaterial({
      color: '#e8a33d', dashSize: 0.015, gapSize: 0.01, transparent: true, opacity: 0.8,
    }));
    line.renderOrder = 10;
    group.add(ring, dot, line);
    group.visible = false;
    this.scene.add(group);
    return { group, ring, dot, line };
  }

  updateGuide(visible) {
    const g = this.guide;
    const rig = this.clawView.rig;
    if (!visible || !rig) { g.group.visible = false; return; }
    const h = rig.head.translation();
    // Claw colliders are excluded by the query groups, so cast from the head.
    const hitY = this.physics.raycastDown(h.x, h.y, h.z, 1.5, QUERY_GROUPS);
    const y = hitY ?? 0;
    g.group.visible = true;
    g.ring.position.set(h.x, y + 0.003, h.z);
    g.dot.position.set(h.x, y + 0.003, h.z);
    const pos = g.line.geometry.attributes.position;
    pos.setXYZ(0, h.x, y, h.z);
    pos.setXYZ(1, h.x, h.y - rig.type.head.halfHeight, h.z);
    pos.needsUpdate = true;
    g.line.computeLineDistances();
  }

  setLayout(layout) {
    this.cabinetView.build(layout);
  }

  bindClaw(rig) {
    this.clawView.bind(rig);
  }

  addPrize(prize) {
    const views = createPrizeView(prize);
    const bindings = [];
    for (const { key, body } of prize.parts) {
      const obj = views.get(key);
      if (!obj) continue;
      this.scene.add(obj);
      bindings.push({ body, obj });
    }
    const deformers = [];
    const extra = [];
    for (const skin of prize.squish || []) {
      let mesh = null;
      for (const obj of views.values()) obj.traverse((o) => { if (o.userData.squishId === skin.id) mesh = o; });
      if (!mesh) continue;
      deformers.push(new SquishDeformer(mesh, skin));
      // The deformer writes world positions: take the mesh out of its part.
      mesh.removeFromParent();
      mesh.position.set(0, 0, 0);
      mesh.rotation.set(0, 0, 0);
      mesh.scale.set(1, 1, 1);
      this.scene.add(mesh);
      extra.push(mesh);
    }
    this.prizeViews.set(prize.id, { prize, bindings, deformers, extra });
  }

  removePrize(prize) {
    const entry = this.prizeViews.get(prize.id);
    if (!entry) return;
    for (const { obj } of entry.bindings) this.scene.remove(obj);
    for (const obj of entry.extra) this.scene.remove(obj);
    this.prizeViews.delete(prize.id);
  }

  /** Copy physics poses to meshes. */
  sync() {
    for (const { bindings, deformers } of this.prizeViews.values()) {
      for (const { body, obj } of bindings) {
        const p = body.translation();
        const q = body.rotation();
        obj.position.set(p.x, p.y, p.z);
        obj.quaternion.set(q.x, q.y, q.z, q.w);
      }
      for (const d of deformers) d.update();
    }
    this.clawView.sync();
  }

  /** Glide to a camera preset. */
  setView(id, instant = false) {
    this.orbit.setPreset(id, instant);
    this.notifyView();
  }

  /** Free orbit (drag / keys). */
  orbitBy(dAz, dEl = 0) {
    this.orbit.orbitBy(dAz, dEl);
    this.notifyView();
  }

  get view() { return this.orbit.preset; }

  notifyView() {
    this.onViewChanged?.(this.orbit.label(), this.orbit.preset);
  }

  /** Screen-relative control axes for the current viewpoint. */
  controlAxes() {
    return this.orbit.controlAxes();
  }

  updateCameras(dt) {
    this.orbit.update(dt);
    const pip = this.orbit.pipOrbit();
    OrbitCamera.place(this.pipCamera, this.orbit.target, pip);
    if (pip.label !== this.pipLabel) {
      this.pipLabel = pip.label;
      this.onPipLabel?.(pip.label);
    }
  }

  /** Apply a quality level ('high' | 'medium' | 'low'). */
  setQuality(level) {
    const q = QUALITY_LEVELS[level] || QUALITY_LEVELS.high;
    this.quality = level;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    const key = this.keyLight;
    key.castShadow = q.shadows;
    if (key.shadow.mapSize.x !== q.shadowMap) {
      key.shadow.mapSize.set(q.shadowMap, q.shadowMap);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.mainCamera.aspect = w / h;
    // Keep the whole cabinet visible on narrow screens.
    this.mainCamera.fov = w / h < 1 ? 58 : 38;
    this.mainCamera.updateProjectionMatrix();
    const pw = Math.round(Math.min(320, Math.max(160, w * 0.22)));
    const ph = Math.round(pw * 0.75);
    this.pipRect = { x: 16, y: 16, w: pw, h: ph };
    this.pipCamera.aspect = pw / ph;
    this.pipCamera.updateProjectionMatrix();
    this.onResize?.(this.pipRect);
  }

  render(dt) {
    this.updateCameras(dt);
    const r = this.renderer;
    const size = r.getSize(new THREE.Vector2());
    r.setViewport(0, 0, size.x, size.y);
    r.setScissor(0, 0, size.x, size.y);
    this.cabinetView.adaptTo(this.mainCamera);
    r.render(this.scene, this.mainCamera);
    if (this.pipEnabled) {
      this.cabinetView.adaptTo(this.pipCamera);
      const { x, y, w, h } = this.pipRect;
      r.setViewport(x, y, w, h);
      r.setScissor(x, y, w, h);
      r.render(this.scene, this.pipCamera);
    }
  }
}
