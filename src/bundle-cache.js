/**
 * DJ Performance Engine v2 — Byte-Budgeted VRAM Asset Bundle Cache
 *
 * Designed specifically for 4 GB VRAM GPUs (NVIDIA RTX 3050 Laptop running
 * Chrome + OBS Studio + Rekordbox concurrently):
 *  - Enforces a strict GPU byte ceiling (default 256 MB) across all cached
 *    raw textures and multi-map compiled bundles.
 *  - Atomically disposes ALL GPU textures belonging to an evicted bundle.
 *  - Supplies 1x1 neutral fallback textures so unbound samplers stay safe.
 */

export function estimateTextureVramBytes(texture) {
  if (!texture || !texture.image) return 0;
  const w = texture.image.naturalWidth || texture.image.width || 1024;
  const h = texture.image.naturalHeight || texture.image.height || 1024;
  const base = w * h * 4;
  return texture.generateMipmaps ? Math.round(base * 1.333) : base;
}

export function createNeutralTexture(r = 128, g = 0, b = 0, a = 255) {
  const data = new Uint8Array([r, g, b, a]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export class AssetBundleCache {
  constructor(options = {}) {
    this.maxVramBytes = options.maxVramBytes || (256 * 1024 * 1024); // 256 MB hard GPU ceiling
    this.maxEntries = options.maxEntries || 10;
    this.entries = new Map();
    this.totalVramBytes = 0;

    // Shared 1x1 fallback textures (zero VRAM overhead)
    this.neutralControlTex = createNeutralTexture(128, 0, 0, 255);
    this.neutralFlowTex = createNeutralTexture(128, 128, 128, 255);
  }

  get size() {
    return this.entries.size;
  }

  has(key) {
    return this.entries.has(key);
  }

  get(key) {
    return this.entries.get(key) || null;
  }

  touch(key) {
    if (!this.entries.has(key)) return null;
    const entry = this.entries.get(key);
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry;
  }

  set(key, entry, protectedKey = null, protectedTexture = null) {
    if (this.entries.has(key)) {
      const prev = this.entries.get(key);
      if (prev && prev !== entry) {
        this._disposeEntry(prev, protectedTexture);
      }
      this.totalVramBytes = Math.max(0, this.totalVramBytes - (prev?.vramBytes || 0));
      this.entries.delete(key);
    }

    const bytes = entry.vramBytes || this._computeEntryBytes(entry);
    entry.vramBytes = bytes;
    this.entries.set(key, entry);
    this.totalVramBytes += bytes;

    this._evictIfNeeded(protectedKey, protectedTexture);
  }

  _computeEntryBytes(entry) {
    let total = 0;
    if (entry.texture) total += estimateTextureVramBytes(entry.texture);
    if (entry.controlTexture) total += estimateTextureVramBytes(entry.controlTexture);
    if (entry.flowTexture) total += estimateTextureVramBytes(entry.flowTexture);
    return total;
  }

  _disposeEntry(entry, protectedTexture = null) {
    if (!entry) return;
    const textures = [entry.texture, entry.controlTexture, entry.flowTexture];
    for (const tex of textures) {
      if (tex && tex !== protectedTexture && tex !== this.neutralControlTex && tex !== this.neutralFlowTex) {
        try { tex.dispose(); } catch (_) {}
      }
    }
  }

  _evictIfNeeded(protectedKey = null, protectedTexture = null) {
    for (const [k, val] of this.entries.entries()) {
      if (this.totalVramBytes <= this.maxVramBytes && this.entries.size <= this.maxEntries) {
        break;
      }
      if (k === protectedKey || (val && val.texture === protectedTexture)) {
        continue;
      }
      this._disposeEntry(val, protectedTexture);
      this.totalVramBytes = Math.max(0, this.totalVramBytes - (val?.vramBytes || 0));
      this.entries.delete(k);
    }
  }

  clear(keepKey = null, keepTexture = null) {
    for (const [k, val] of this.entries.entries()) {
      if (keepKey && (k === keepKey || (val && val.texture === keepTexture))) {
        continue;
      }
      this._disposeEntry(val, keepTexture);
      this.totalVramBytes = Math.max(0, this.totalVramBytes - (val?.vramBytes || 0));
      this.entries.delete(k);
    }
  }

  getStats() {
    return {
      count: this.entries.size,
      vramUsedMB: Math.round((this.totalVramBytes / (1024 * 1024)) * 10) / 10,
      vramBudgetMB: Math.round(this.maxVramBytes / (1024 * 1024)),
    };
  }

  disposeAll() {
    this.clear(null, null);
    try { this.neutralControlTex.dispose(); } catch (_) {}
    try { this.neutralFlowTex.dispose(); } catch (_) {}
  }
}
