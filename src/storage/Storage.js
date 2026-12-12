/**
 * Namespaced localStorage wrapper. Works when the page is opened directly
 * from disk (file://). Failures (private mode, quota) degrade to memory.
 */
export class Storage {
  constructor(namespace = 'craneGame') {
    this.ns = namespace;
    this.memory = new Map();
  }

  key(k) { return `${this.ns}:${k}`; }

  get(k, fallback) {
    try {
      const raw = window.localStorage.getItem(this.key(k));
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return this.memory.has(k) ? this.memory.get(k) : fallback;
    }
  }

  set(k, value) {
    this.memory.set(k, value);
    try {
      window.localStorage.setItem(this.key(k), JSON.stringify(value));
    } catch {
      /* memory fallback already updated */
    }
  }

  remove(k) {
    this.memory.delete(k);
    try { window.localStorage.removeItem(this.key(k)); } catch { /* ignore */ }
  }
}
