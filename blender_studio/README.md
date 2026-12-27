# Blender Studio — Hands-Free 3D VJ Loop Renderer

Render mathematically seamless, beat-locked **1080p H.264** VJ loops on your **NVIDIA RTX 3050** without ever touching Blender's UI.

## 3-Step Quickstart (Windows)

1. **Install free Blender** (one-time, ~1.1 GB):  
   Download the Windows installer from https://www.blender.org/download/ and click Next → Finish.  
   *(You do **not** need to install Python or FFmpeg — Blender includes both!)*
2. **Render your first visual (Black Hole):**  
   Open a terminal in `blender_studio/` (or double-click `render.bat`) and run:
   ```bat
   render.bat blackhole
   ```
   - Automatically enables **NVIDIA OptiX GPU raytracing** on your RTX 3050.
   - Renders a seamless **4-bar / 7.5-second (128 BPM)** `1920×1080` loop (`30 FPS` = 225 frames, ~8–15 min on RTX 3050).
   - **Safe Pause & Resume:** If you close the window halfway through, running `render.bat blackhole` later resumes from the exact frame where you stopped.
   - Automatically encodes `assets/_compiled/blackhole/loop.mp4`, writes `manifest.json`, and deletes temporary PNG frames.
3. **Perform Live:**  
   Run `serve.py` and select **Black Hole** in `DJ-Performance-Engine-v2` — it loads on the Dual-Deck hardware video decoder (`NVDEC`, `< 2%` GPU) at a locked 60 FPS with BPM speed sync, **Pad 5** video modes, **AKAI Knob 1** speed control, lasers, and **Pad 4** Blackout!

## Useful Options
- `render.bat --list` — See all available scenes and whether they are compiled.
- `render.bat blackhole --fps 60` — Ultra-silky native 60 FPS render (450 frames).
- `render.bat blackhole --preview-still` — Fast single-frame preview check (`blender_studio/.work/blackhole/preview.png`).
- `render.bat --all` — Batch-render all scenes in `scenes/` overnight.
