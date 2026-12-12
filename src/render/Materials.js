import * as THREE from 'three';

/**
 * Shared materials and procedural canvas textures. Caching avoids
 * creating duplicate GPU resources for every prize.
 */
const cache = new Map();

function cached(key, factory) {
  if (!cache.has(key)) cache.set(key, factory());
  return cache.get(key);
}

export const Materials = {
  fabric(color) {
    return cached(`fabric:${color}`, () => new THREE.MeshPhysicalMaterial({
      color, roughness: 0.92, metalness: 0,
      sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.5),
    }));
  },
  plastic(color, opacity = 1) {
    return cached(`plastic:${color}:${opacity}`, () => new THREE.MeshStandardMaterial({
      color, roughness: 0.25, metalness: 0, transparent: opacity < 1, opacity,
    }));
  },
  clearPlastic() {
    return cached('clear', () => new THREE.MeshPhysicalMaterial({
      color: '#e8f4ff', roughness: 0.1, transparent: true, opacity: 0.45, clearcoat: 1,
    }));
  },
  metal(color) {
    return cached(`metal:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.75 }));
  },
  chrome() {
    return cached('chrome', () => new THREE.MeshStandardMaterial({ color: '#d7dde5', roughness: 0.22, metalness: 0.95 }));
  },
  darkMetal() {
    return cached('darkMetal', () => new THREE.MeshStandardMaterial({ color: '#2b3442', roughness: 0.45, metalness: 0.7 }));
  },
  eye() {
    return cached('eye', () => new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.15 }));
  },
  glass() {
    return cached('glass', () => new THREE.MeshPhysicalMaterial({
      color: '#dfefff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.08,
      depthWrite: false, side: THREE.DoubleSide,
    }));
  },
  acrylic() {
    return cached('acrylic', () => new THREE.MeshPhysicalMaterial({
      color: '#cfe6ff', roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false, clearcoat: 1,
    }));
  },
  painted(color, roughness = 0.6) {
    return cached(`painted:${color}:${roughness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05 }));
  },
  emissive(color, intensity = 1.5) {
    return cached(`emissive:${color}:${intensity}`, () => new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: intensity,
    }));
  },
  canvasTexture(key, width, height, draw) {
    return cached(`tex:${key}`, () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      draw(canvas.getContext('2d'), width, height);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    });
  },
  textured(key, texture, opts = {}) {
    return cached(`textured:${key}`, () => new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, ...opts }));
  },
};

/** Generic helpers for drawing package art on canvas. */
export const Draw = {
  stripes(ctx, w, h, color, count = 8, alpha = 0.18) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const step = w / count;
    for (let i = -count; i < count * 2; i += 2) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo((i + 1) * step, 0);
      ctx.lineTo((i + 1) * step - h * 0.6, h);
      ctx.lineTo(i * step - h * 0.6, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  },
  title(ctx, text, x, y, size, color, stroke) {
    ctx.save();
    ctx.font = `900 ${size}px "Segoe UI", "Hiragino Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (stroke) {
      ctx.lineWidth = size * 0.14;
      ctx.strokeStyle = stroke;
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  },
  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },
};
