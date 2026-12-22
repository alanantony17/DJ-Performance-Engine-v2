#!/usr/bin/env python3
"""
DJ Performance Engine v2 — Headless Chrome WebGL Verification Gate & Visual QA Renderer
Spins up serve.py, verifies /api/assets compiled bundle discovery + 206 Range requests,
compiles & renders the Taj Mahal bundle in real Chrome WebGL, asserts zero JS/GLSL errors
and 100% pure-black Pad 4 DROP SLAM blackout, and captures visual QA frames + animated GIF.
"""

import json
import os
import subprocess
import sys
import time
import urllib.request
import numpy as np
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT_DIR, 'assets', '_compiled', 'taj-mahal', 'qa_renders')
ARTIFACT_DIR = sys.argv[1] if len(sys.argv) > 1 else OUT_DIR


def wait_for_server(url, timeout=10.0):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.2)
    return False


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(ARTIFACT_DIR, exist_ok=True)

    server = subprocess.Popen(
        [sys.executable, 'serve.py'],
        cwd=ROOT_DIR,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    try:
        assert wait_for_server('http://127.0.0.1:8000/api/assets'), "serve.py failed to start"
        print("[Gate 1] serve.py online.")

        # 1. Verify /api/assets discovery
        with urllib.request.urlopen('http://127.0.0.1:8000/api/assets') as resp:
            api_data = json.loads(resp.read().decode('utf-8'))

        taj = next((a for a in api_data['assets'] if 'taj' in a['name'].lower()), None)
        assert taj is not None, "Taj Mahal not found in /api/assets!"
        assert taj.get('compiled') is True, f"Taj Mahal not marked compiled: {taj}"
        assert taj.get('archetype') == 'architectural_tunnel', f"Unexpected archetype: {taj}"
        print(f"[Gate 1] PASS — Discovered {len(api_data['assets'])} assets; Taj Mahal id={taj['id']} compiled=True badge='{taj['badge']}'.")

        # 2. Verify HTTP 206 Byte-Range support
        req = urllib.request.Request('http://127.0.0.1:8000/vendor/three.min.js', headers={'Range': 'bytes=0-1023'})
        with urllib.request.urlopen(req) as r206:
            assert r206.status == 206, f"Expected 206, got {r206.status}"
            chunk = r206.read()
            assert len(chunk) == 1024, f"Expected 1024 bytes, got {len(chunk)}"
        print("[Gate 2] PASS — HTTP 206 Partial Content Range requests verified & Three.js vendored locally.")

        # 3. Real Headless Chrome WebGL Compile, Blackout & Render Verification
        console_errors = []
        page_errors = []

        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path='/usr/bin/google-chrome',
                headless=True,
                args=[
                    '--use-gl=angle',
                    '--use-angle=swiftshader',
                    '--enable-webgl',
                    '--ignore-gpu-blocklist',
                    '--no-sandbox',
                    '--autoplay-policy=no-user-gesture-required',
                ],
            )
            page = browser.new_page(viewport={'width': 1280, 'height': 720})
            page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
            page.on('pageerror', lambda e: page_errors.append(str(e)))

            page.goto('http://127.0.0.1:8000/?clean=1', wait_until='domcontentloaded')
            page.wait_for_function('() => window.threeEngine && window.CONFIG && window.CONFIG.assets.list.length > 0', timeout=15000)

            # Engage engine, enable BPM Pulse Mode (128 BPM) + Forced Drop so audio reactivity is blazing!
            state = page.evaluate("""async (tajId) => {
                window.engageEngine();
                window.audio.setBpm(128.0, true);
                window.audio.togglePulseMode(true);
                window.audio.toggleDropOverride(true);
                window.selectAsset(tajId, false);
                // Wait until compiled Taj Mahal bundle is active
                const deadline = performance.now() + 8000;
                while (performance.now() < deadline) {
                    if (window.threeEngine.activeArchetype === 'architectural_tunnel' &&
                        window.threeEngine.uniforms.uHasControl.value > 0.5 &&
                        window.threeEngine.currentTexture) {
                        break;
                    }
                    await new Promise(r => setTimeout(r, 80));
                }
                return {
                    activeArchetype: window.threeEngine.activeArchetype,
                    hasControl: window.threeEngine.uniforms.uHasControl.value,
                    vramStats: window.threeEngine.getVramStats(),
                    variation: window.threeEngine.getActiveVariationInfo(),
                    windowErrors: window.__errors || [],
                };
            }""", taj['id'])

            print(f"[Gate 3] Engine State: {json.dumps(state)}")
            assert state['activeArchetype'] == 'architectural_tunnel', f"Expected architectural_tunnel, got {state['activeArchetype']}"
            assert state['hasControl'] == 1.0, "Control map failed to bind!"
            assert state['vramStats']['vramUsedMB'] < 256, "VRAM exceeded budget!"

            # Let a few frames render & capture Variation 0: Cathedral Dive (with animated GIF sequence!)
            gif_frames = []
            for i in range(18):
                # Gently sweep joystick tilt & advance musical frames for preview GIF
                pan = 0.5 + 0.14 * np.sin(i / 18.0 * 2.0 * np.pi)
                page.evaluate(f"window.midi.state.joystick.pan = {pan:.4f};")
                page.wait_for_timeout(95)
                raw = page.locator('#three-canvas').screenshot()
                frame_path = os.path.join(OUT_DIR, f'frame_{i:02d}.png')
                with open(frame_path, 'wb') as f:
                    f.write(raw)
                im_f = Image.open(frame_path).convert('RGB')
                gif_frames.append(im_f.resize((640, 360), Image.Resampling.LANCZOS))

            # Reset joystick centered for clean variation comparison shots
            page.evaluate("window.midi.state.joystick.pan = 0.5; window.midi.state.joystick.aperture = 0.5;")

            # Capture Variation 0 (Cathedral Dive)
            page.evaluate("window.threeEngine.setVariation(0);")
            page.wait_for_timeout(280)
            v0_path = os.path.join(OUT_DIR, 'var0_cathedral_dive.png')
            page.locator('#three-canvas').screenshot(path=v0_path)

            # Capture Variation 1 (Hyper-Vault Drop)
            page.evaluate("window.threeEngine.setVariation(1);")
            page.wait_for_timeout(320)
            v1_path = os.path.join(OUT_DIR, 'var1_hyper_vault.png')
            page.locator('#three-canvas').screenshot(path=v1_path)

            # Capture Variation 2 (Sacred Breath)
            page.evaluate("window.threeEngine.setVariation(2);")
            page.wait_for_timeout(280)
            v2_path = os.path.join(OUT_DIR, 'var2_sacred_breath.png')
            page.locator('#three-canvas').screenshot(path=v2_path)

            # Capture Variation 0 + ILDA Laser Vectorizer (proves Pass 2 stage FX work seamlessly!)
            page.evaluate("window.threeEngine.setVariation(0); window.threeEngine.toggleLaserPunch();")
            page.wait_for_timeout(260)
            laser_path = os.path.join(OUT_DIR, 'var0_ilda_laser.png')
            page.locator('#three-canvas').screenshot(path=laser_path)
            page.evaluate("window.threeEngine.resetLaser();")

            # Capture Variation 3 (Classic 3D Ripple Fallback)
            v3_info = page.evaluate("window.threeEngine.setVariation(3);")
            page.wait_for_timeout(220)
            v3_arch = page.evaluate("window.threeEngine.activeArchetype")
            assert v3_arch == 'legacy', f"Variation 3 should fall back to legacy, got {v3_arch}"

            # 4. CRITICAL LIVE-SAFETY CHECK: Pad 4 DROP SLAM Blackout MUST be 100% pure #000000!
            page.evaluate("window.threeEngine.setVariation(0); window.midi.triggerPad('pad4', true, 1.0);")
            page.wait_for_timeout(180)
            blackout_path = os.path.join(OUT_DIR, 'pad4_blackout.png')
            page.locator('#three-canvas').screenshot(path=blackout_path)
            bo_arr = np.asarray(Image.open(blackout_path).convert('RGB'))
            max_pixel = int(bo_arr.max())
            print(f"[Gate 4] Pad 4 DROP SLAM Blackout max RGB pixel = {max_pixel} (required == 0)")
            assert max_pixel == 0, f"BLACKOUT FAILED! Max pixel value was {max_pixel}"

            # Release Pad 4 & verify non-blank active render
            page.evaluate("window.midi.triggerPad('pad4', false, 0.0);")
            page.wait_for_timeout(250)

            final_errors = page.evaluate("window.__errors || []")
            browser.close()

        # Verify non-blank / non-NaN renders on all variations
        for label, pth in [('Cathedral Dive', v0_path), ('Hyper-Vault Drop', v1_path), ('Sacred Breath', v2_path), ('ILDA Laser', laser_path)]:
            arr = np.asarray(Image.open(pth).convert('RGB'), dtype=np.float32)
            mean_luma = float(arr.mean())
            assert 8.0 < mean_luma < 245.0, f"{label} failed brightness sanity check (mean={mean_luma:.1f})"
            print(f"[Gate 5] PASS — {label}: mean brightness {mean_luma:.1f}/255")

        real_console_errors = [
            e for e in console_errors
            if 'Permission to use Web MIDI API' not in e
        ]
        assert len(page_errors) == 0, f"Page errors detected: {page_errors}"
        assert len(real_console_errors) == 0, f"Console errors detected: {real_console_errors}"
        assert len(final_errors) == 0, f"Window __errors detected: {final_errors}"

        # Save animated GIF + 2x2 showcase grid to ARTIFACT_DIR so user can preview it!
        gif_out = os.path.join(ARTIFACT_DIR, 'taj_mahal_preview.gif')
        gif_frames[0].save(
            gif_out,
            save_all=True,
            append_images=gif_frames[1:],
            duration=85,
            loop=0,
            optimize=True,
        )

        # Build 2x2 showcase grid (1280x720)
        grid = Image.new('RGB', (1280, 720), (8, 10, 16))
        tiles = [
            (v0_path, (0, 0), 'PAD 5 [1/4]: CATHEDRAL DIVE (Vault Tunnel + Gold/Cobalt Waves)'),
            (v1_path, (640, 0), 'PAD 5 [2/4]: HYPER-VAULT DROP (High-Speed Plunge + 8-Fold Torque)'),
            (v2_path, (0, 360), 'PAD 5 [3/4]: SACRED BREATH (3D Depth Parallax + Oculus Rays)'),
            (laser_path, (640, 360), 'PASS 2 LIVE FX: ILDA LASER + VAULT TUNNEL (Auto-Inherited)'),
        ]
        draw = ImageDraw.Draw(grid)
        for pth, (gx, gy), title in tiles:
            tile_im = Image.open(pth).convert('RGB').resize((640, 360), Image.Resampling.LANCZOS)
            grid.paste(tile_im, (gx, gy))
            draw.rectangle([gx + 10, gy + 10, gx + 490, gy + 34], fill=(5, 8, 16))
            draw.text((gx + 18, gy + 16), title, fill=(250, 204, 21))

        grid_out = os.path.join(ARTIFACT_DIR, 'taj_mahal_variations.png')
        grid.save(grid_out, optimize=True)
        print(f"[QA] Saved showcase grid -> {grid_out}")
        print(f"[QA] Saved animated GIF  -> {gif_out}")
        print("[ALL GATES PASSED] Zero JS/WebGL errors, 100% Pad 4 Blackout, VRAM safe!")

    finally:
        server.terminate()
        try:
            server.wait(timeout=3)
        except Exception:
            server.kill()


if __name__ == '__main__':
    main()
