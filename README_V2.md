# DJ Performance Engine v2 — Context-Aware Procedural VJ Rig

Isolated v2 workspace built from `DJ-Performance-Engine` with **zero remote pointing to the original repository** so your live rig stays 100% untouched.

## What's New in v2 (Step 0 + Step 1 MVP)
- **100% Offline Boot:** Three.js vendored locally at `vendor/three.min.js` (no CDN required at venues).
- **Fixed Audit Bugs:** Live `midLevel` audio band (`src/audio.js`), fixed Pass 2 ILDA Laser MIDI bindings (`src/three-engine.js`), HTTP `206 Partial Content` byte-range streaming & shader/media MIME types (`serve.py`), and automatic flat `assets/` fallback scanning.
- **Engine Shader Shell (`src/vj-shell.js`):** Immutable Pass-1 safety wrapper enforcing sample-accurate Pad 4 DROP SLAM blackout, NaN/Inf sanitization (protecting Pass 2 ping-pong trails), all 4 Concert Riser Archetypes, Hue Shift, Negative Invert, and Framing Modes.
- **Pre-Compiled Archetype Pool (`src/vj-archetypes.js`):** Compiles once at boot for **0.0 ms shader-compile stutter** on live drops (`architectural_tunnel`, `radial_mechanism`, `fluid_advection`, `legacy`).
- **Byte-Budgeted VRAM Cache (`src/bundle-cache.js`):** Hard **256 MB** GPU memory ceiling with atomic multi-texture `.dispose()` designed for RTX 3050 4 GB Laptop + OBS Studio + Rekordbox.
- **Compiled Starter Bundles (`assets/_compiled/`):**
  - **Ferrofluid (`assets/_compiled/ferro-fluid/`):** `ferro_magnetic` archetype (`10.33 MB` VRAM) — physical 3D normal-guided magnetic spike bristling on kicks, elastic central web recoil, slow viscous 4-beat liquid breathing, and realistic 3D Blinn-Phong + subtle oil-slick Fresnel studio chrome relighting over pure `#000000` obsidian void (`Magnetic Pulse`, `Subwoofer Surge`, `Zero-G Mercury`, `Classic 3D Ripple`).
  - **Taj Mahal (`assets/_compiled/taj-mahal/`):** `architectural_tunnel` archetype (`9.33 MB` VRAM) — `control.png` (Vault Depth, Gold Filigree, Cobalt Ribs + Oculus, Motion Weight).

## Running Locally
```bash
python3 serve.py
# Open http://localhost:8000 (or ?clean=1 for OBS projection)
```

## Offline Asset Compilation & WebGL Verification
```bash
python3 tools/compile_ferro_fluid.py
python3 tools/verify_ferro_fluid.py
```
