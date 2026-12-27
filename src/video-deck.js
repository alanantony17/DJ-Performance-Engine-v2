/**
 * DJ Performance Engine v2 — Phase 2 Dual-Deck Beat-Locked Video Loop Pool
 *
 * Designed specifically for 4 GB VRAM GPUs (NVIDIA RTX 3050 Laptop running
 * Chrome + Rekordbox + OBS Studio simultaneously):
 *  - Hard cap of exactly TWO <video> elements (Active Deck + Standby/Cue Deck)
 *    so hardware NVDEC + GPU texture overhead stays under ~16 MB VRAM total.
 *  - Atomic 0.0 ms deck swap when the cued asset is pre-buffered in Standby.
 *  - Immediately pauses NVDEC decoding when switching to non-video assets
 *    (3D Code Worlds, Shader Archetypes, or Legacy PNGs).
 *  - Beat-locked playbackRate sync against live Rekordbox / Tap BPM, Drop
 *    energy, Pad-5 Video Modes, and AKAI Knob 1 speed control.
 */

function createVideoDeckSlot(slotName) {
  const video = document.createElement('video');
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.crossOrigin = 'anonymous';
  video.preload = 'auto';
  video.disableRemotePlayback = true;

  const texture = new THREE.VideoTexture(video);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.format = THREE.RGBAFormat;

  return {
    name: slotName,
    video,
    texture,
    url: null,
    ready: false,
    aspect: 16.0 / 9.0,
    loadToken: 0,
    inFlightPromise: null,
  };
}

export class DualDeckVideoPool {
  constructor() {
    this.decks = [createVideoDeckSlot('DeckA'), createVideoDeckSlot('DeckB')];
    this.activeIdx = 0;
    this.isActivePlaying = false;
    this.smoothedRate = 1.0;
    this._playRetryCooldown = 0;
  }

  get activeDeck() {
    return this.decks[this.activeIdx];
  }

  get standbyDeck() {
    return this.decks[1 - this.activeIdx];
  }

  _findDeckByUrl(url) {
    if (!url) return -1;
    for (let i = 0; i < this.decks.length; i++) {
      if (this.decks[i].url === url) return i;
    }
    return -1;
  }

  _teardownSlot(slot) {
    slot.loadToken++;
    slot.inFlightPromise = null;
    slot.ready = false;
    slot.url = null;
    try {
      slot.video.pause();
      slot.video.removeAttribute('src');
      slot.video.load();
    } catch (_) {}
  }

  /**
   * Pre-buffer a video loop URL into the Standby deck (or return immediately if already warm).
   * Rejects cleanly on 404 / decode error so the caller can fall back to static artwork.
   */
  prepare(url, timeoutMs = 12000) {
    if (!url) return Promise.reject(new Error('Missing video URL'));

    const existingIdx = this._findDeckByUrl(url);
    if (existingIdx >= 0) {
      const slot = this.decks[existingIdx];
      if (slot.ready && slot.video.readyState >= 2) {
        return Promise.resolve({
          slot,
          texture: slot.texture,
          aspect: slot.aspect,
        });
      }
      if (slot.inFlightPromise) {
        return slot.inFlightPromise;
      }
    }

    // Never disrupt the currently playing deck while pre-buffering
    const target = this.isActivePlaying ? this.standbyDeck : this.activeDeck;
    this._teardownSlot(target);

    const token = ++target.loadToken;
    target.url = url;

    const promise = new Promise((resolve, reject) => {
      let settled = false;
      let timer = null;

      const cleanupListeners = () => {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        target.video.removeEventListener('loadeddata', onReady);
        target.video.removeEventListener('canplay', onReady);
        target.video.removeEventListener('error', onError);
      };

      const finishReject = (err) => {
        if (settled) return;
        settled = true;
        cleanupListeners();
        if (target.loadToken === token) {
          this._teardownSlot(target);
        }
        reject(err);
      };

      const onReady = () => {
        if (settled) return;
        if (target.loadToken !== token) {
          cleanupListeners();
          return;
        }
        settled = true;
        cleanupListeners();
        target.ready = true;
        target.inFlightPromise = null;
        const vw = target.video.videoWidth || 1920;
        const vh = target.video.videoHeight || 1080;
        target.aspect = vh > 0 ? (vw / vh) : (16.0 / 9.0);
        target.texture.needsUpdate = true;
        resolve({
          slot: target,
          texture: target.texture,
          aspect: target.aspect,
        });
      };

      const onError = () => {
        const mediaErr = target.video.error;
        const code = mediaErr ? mediaErr.code : 'unknown';
        finishReject(new Error(`Video load/decode error (code ${code}) for ${url}`));
      };

      timer = setTimeout(() => {
        finishReject(new Error(`Video load timeout (${timeoutMs}ms) for ${url}`));
      }, timeoutMs);

      target.video.addEventListener('loadeddata', onReady);
      target.video.addEventListener('canplay', onReady);
      target.video.addEventListener('error', onError);

      try {
        target.video.src = url;
        target.video.load();
      } catch (e) {
        finishReject(e);
      }
    });

    target.inFlightPromise = promise;
    return promise;
  }

  /**
   * Atomically make `url` the active playing video deck.
   * Pauses the previous active deck immediately to free NVDEC bandwidth.
   */
  activate(url, resetToStart = false) {
    const idx = this._findDeckByUrl(url);
    if (idx < 0 || !this.decks[idx].ready) {
      return null;
    }

    const prevIdx = this.activeIdx;
    const deckChanged = prevIdx !== idx || !this.isActivePlaying;
    if (prevIdx !== idx) {
      try { this.decks[prevIdx].video.pause(); } catch (_) {}
      this.activeIdx = idx;
    }

    const deck = this.activeDeck;
    if (resetToStart) {
      try { deck.video.currentTime = 0; } catch (_) {}
    }

    deck.video.loop = true;
    deck.video.muted = true;
    this.isActivePlaying = true;
    if (deckChanged) {
      this.smoothedRate = 1.0;
    }

    try {
      const p = deck.video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch (_) {}

    deck.texture.needsUpdate = true;
    return {
      texture: deck.texture,
      video: deck.video,
      aspect: deck.aspect,
      deckName: deck.name,
    };
  }

  /**
   * Pause all decks when switching to a non-video asset (3D World / Shader / PNG).
   */
  pauseAll() {
    this.isActivePlaying = false;
    for (const d of this.decks) {
      try { d.video.pause(); } catch (_) {}
    }
  }

  /**
   * Beat-locked playbackRate controller called once per frame while a video_loop is active.
   */
  updatePlayback(dt, audioState, computedMidi, manifest, variationIndex = 0) {
    if (!this.isActivePlaying) return;
    const deck = this.activeDeck;
    if (!deck || !deck.ready) return;

    const video = deck.video;

    // Auto-resume if Chrome paused muted playback (e.g. after background tab return)
    this._playRetryCooldown = Math.max(0, this._playRetryCooldown - dt);
    if (video.paused && video.readyState >= 2 && this._playRetryCooldown <= 0) {
      this._playRetryCooldown = 0.5;
      try {
        const p = video.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) {}
    }

    const vMeta = (manifest && manifest.video) || {};
    const variations = Array.isArray(manifest?.variations) ? manifest.variations : [];
    const activeVar = variations.length ? variations[variationIndex % variations.length] : null;
    const merged = activeVar ? { ...(manifest?.params || {}), ...activeVar } : (manifest?.params || {});

    const nativeBpm = Math.max(60.0, Number(vMeta.nativeBpm || 128.0));
    const liveBpm = Math.max(60.0, Math.min(220.0, Number(audioState?.bpm || 128.0)));
    const bpmRatio = Math.max(0.5, Math.min(1.8, liveBpm / nativeBpm));

    const dropFactor = Number(audioState?.dropFactor || 0.0);
    const energy = Number(audioState?.energyLevel || 0.0);
    const modeId = Number(merged.modeId ?? variationIndex ?? 0);
    const baseRate = Number(merged.playbackRate ?? (modeId === 2 ? 0.50 : 1.0));
    const dropBoost = Number(merged.dropSpeedBoost ?? (modeId === 1 ? 0.30 : (modeId === 2 ? 0.08 : 0.14)));

    // AKAI Knob 1 (strobeLfoHz ranges 2..50, default 8.0 -> knobNorm = 0.125 -> exact 1.00x!)
    const k1Hz = computedMidi && computedMidi.strobeLfoHz !== undefined ? computedMidi.strobeLfoHz : 8.0;
    const knobNorm = Math.max(0.0, Math.min(1.0, (k1Hz - 2.0) / 48.0));
    const neutralNorm = 0.125; // CONFIG.midi.knobs.knob1.default = 8.0
    const knobSpeed = knobNorm <= neutralNorm
      ? 0.50 + (knobNorm / neutralNorm) * 0.50
      : 1.00 + ((knobNorm - neutralNorm) / (1.0 - neutralNorm)) * 1.00;

    // Gentle breakdown breath slowdown when energy is quiet & not in Drop
    const breakdownDip = (energy < 0.15 && dropFactor < 0.15 && modeId !== 2) ? 0.86 : 1.0;

    let targetRate = bpmRatio * baseRate * knobSpeed * breakdownDip * (1.0 + dropFactor * dropBoost);
    targetRate = Math.max(0.25, Math.min(2.4, targetRate));

    const alpha = Math.min(1.0, dt * 6.5);
    this.smoothedRate += (targetRate - this.smoothedRate) * alpha;

    // Only write playbackRate when delta > 0.015 to keep Chrome's hardware clock jitter-free
    if (Math.abs(video.playbackRate - this.smoothedRate) > 0.015) {
      try {
        video.playbackRate = this.smoothedRate;
      } catch (_) {}
    }
  }

  getStats() {
    let vramBytes = 0;
    for (const d of this.decks) {
      if (d.ready) {
        const w = d.video.videoWidth || 1920;
        const h = d.video.videoHeight || 1080;
        vramBytes += w * h * 4;
      }
    }
    return {
      activeDeck: this.activeDeck.name,
      activeUrl: this.activeDeck.url,
      standbyUrl: this.standbyDeck.url,
      playing: this.isActivePlaying,
      playbackRate: Math.round(this.smoothedRate * 100) / 100,
      vramUsedMB: Math.round((vramBytes / (1024 * 1024)) * 10) / 10,
    };
  }

  disposeAll() {
    this.isActivePlaying = false;
    for (const d of this.decks) {
      this._teardownSlot(d);
      try { d.texture.dispose(); } catch (_) {}
    }
  }
}
