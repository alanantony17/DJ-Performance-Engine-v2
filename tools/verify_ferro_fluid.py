#!/usr/bin/env python3
"""
DJ Performance Engine v2 — Ferrofluid 128 BPM WebGL Verification & True-Tempo Preview Renderer
Verifies compiled bundle discovery, zero JS/WebGL errors, 100% pure-black Pad 4 blackout,
and renders an EXACT 128 BPM true-tempo animated GIF (2 full beats @ ~25.6 fps) so the user
sees the real musical weight, magnetic spike bristling, and liquid-mercury lighting at true speed.
"""

import json
import math
import os
import subprocess
import sys
import time
import urllib.request
import numpy as np
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT_DIR, 'assets', '_compiled', 'ferro-fluid', 'qa_renders')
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
        with urllib.request.urlopen('http://127.0.0.1:8000/api/assets') as resp:
            api_data = json.loads(resp.read().decode('utf-8'))

        ferro = next((a for a in api_data['assets'] if 'ferro' in a['name'].lower()), None)
        assert ferro is not None, "Ferro Fluid not found in /api/assets!"
        assert ferro.get('compiled') is True, f"Ferro Fluid not marked compiled: {ferro}"
        assert ferro.get('archetype') == 'ferro_magnetic', f"Unexpected archetype: {ferro}"
        print(f"[Gate 1] PASS — Ferro Fluid id={ferro['id']} compiled=True badge='{ferro['badge']}'.")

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

            state = page.evaluate("""async (ferroId) => {
                window.engageEngine();
                window.audio.setBpm(128.0, true);
                window.audio.togglePulseMode(true);
                window.selectAsset(ferroId, false);
                const deadline = performance.now() + 8000;
                while (performance.now() < deadline) {
                    if (window.threeEngine.activeArchetype === 'ferro_magnetic' &&
                        window.threeEngine.uniforms.uHasControl.value > 0.5 &&
                        window.threeEngine.uniforms.uHasFlow.value > 0.5 &&
                        window.threeEngine.currentTexture) {
                        break;
                    }
                    await new Promise(r => setTimeout(r, 80));
                }
                return {
                    activeArchetype: window.threeEngine.activeArchetype,
                    hasControl: window.threeEngine.uniforms.uHasControl.value,
                    hasFlow: window.threeEngine.uniforms.uHasFlow.value,
                    vramStats: window.threeEngine.getVramStats(),
                    variation: window.threeEngine.getActiveVariationInfo(),
                };
            }""", ferro['id'])

            print(f"[Gate 2] Engine State: {json.dumps(state)}")
            assert state['activeArchetype'] == 'ferro_magnetic'
            assert state['hasControl'] == 1.0 and state['hasFlow'] == 1.0
            assert state['vramStats']['vramUsedMB'] < 256

            # Render a TRUE-TEMPO 128 BPM 4-beat (1 full musical bar = 1.875 seconds) loop!
            # 32 frames across 4 beats -> 58.6 ms/frame -> exact 128 BPM (468.75 ms per beat)!
            # We drive exact beatPhase, kick envelope, backbeat snare/hat on Beats 2 & 4, and smooth melody.
            gif_frames = []
            num_frames = 32
            total_beats = 4.0
            bpm = 128.0
            frame_dur_ms = round((total_beats * (60000.0 / bpm)) / num_frames)  # 59 ms -> exact 128 BPM!

            # Helper inside browser to render one exact deterministic musical instant cleanly
            page.evaluate("""() => {
                window.__origThreeUpdate = window.threeEngine.update.bind(window.threeEngine);
                window.threeEngine.update = () => {}; // Freeze live rAF while stepping exact 128 BPM frames
                window.__renderMusicalBeat = function(beatTimeVal, variationIdx, dropVal) {
                    const te = window.threeEngine;
                    te.setVariation(variationIdx);
                    const beatIdx = Math.floor(beatTimeVal) % 4;
                    const beatPhase = beatTimeVal - Math.floor(beatTimeVal);
                    // Crisp 128 BPM kick envelope (peaks at 0.0, heavy viscous exponential settle)
                    const kickEnv = Math.pow(Math.max(0.0, 1.0 - beatPhase), 2.8);
                    const kickPunch = Math.min(1.4, Math.pow(kickEnv, 1.7) * (1.0 + dropVal * 0.45));
                    // Backbeat snare/hi-hat shimmer on beats 2 & 4 + subtle 8th-note hats
                    const isBackbeat = (beatIdx === 1 || beatIdx === 3);
                    const snareEnv = isBackbeat ? Math.pow(Math.max(0.0, 1.0 - beatPhase * 1.4), 2.5) : 0.0;
                    const offbeatHat = Math.pow(Math.max(0.0, 1.0 - Math.abs(beatPhase - 0.5) * 4.5), 2.0) * 0.35;
                    const highLevel = Math.min(1.0, snareEnv * 0.78 + offbeatHat);
                    const melodyLevel = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(beatTimeVal * Math.PI * 0.5));
                    const midLevel = 0.22 + 0.40 * kickEnv + 0.18 * snareEnv;

                    // Lock deterministic uniforms directly & execute the real 2-pass WebGL pipeline!
                    te.beatTime = beatTimeVal;
                    te.dropIntensity = dropVal;
                    te.mesh.scale.set(1.0 + kickEnv * 0.018, 1.0 + kickEnv * 0.018, 1.0);
                    te.mesh.position.y = Math.sin(beatTimeVal * Math.PI * 0.5) * 0.008;
                    te.camera.position.set(0, 0, 6.2 - kickEnv * 0.06);

                    const u = te.uniforms;
                    u.uTime.value = beatTimeVal * (60.0 / 128.0);
                    u.uBeatTime.value = beatTimeVal;
                    u.uBeatPhase.value = beatPhase;
                    u.uBeatIndex.value = beatIdx;
                    u.uBpm.value = 128.0;
                    u.uBass.value = kickPunch;
                    u.uKickLevel.value = kickEnv;
                    u.uMid.value = midLevel;
                    u.uMelody.value = melodyLevel;
                    u.uHigh.value = highLevel;
                    u.uEnergy.value = kickEnv * 0.5 + highLevel * 0.3;
                    u.uDrop.value = dropVal;
                    u.uReactivity.value = 1.5;
                    u.uMotionSpeed.value = 1.0;
                    u.uJoystick.value.set(Math.sin(beatTimeVal * Math.PI * 0.5) * 0.08, 0.0);
                    u.uPadSlam.value = 0.0;
                    u.uMasterBlackout.value = 0.0;
                    u.uBuildupActive.value = 0.0;

                    te.feedbackMaterial.uniforms.uTime.value = u.uTime.value;
                    te.feedbackMaterial.uniforms.uKick.value = kickPunch;
                    te.feedbackMaterial.uniforms.uPadSlam.value = 0.0;
                    te.feedbackMaterial.uniforms.uMasterBlackout.value = 0.0;
                    te.feedbackMaterial.uniforms.uBuildupActive.value = 0.0;

                    te.renderer.setRenderTarget(te.renderTargetA);
                    te.renderer.clear();
                    te.renderer.render(te.scene, te.camera);

                    te.feedbackMaterial.uniforms.uCurrentScene.value = te.renderTargetA.texture;
                    te.feedbackMaterial.uniforms.uPrevFeedback.value = te.renderTargetB.texture;
                    te.renderer.setRenderTarget(null);
                    te.renderer.render(te.feedbackScene, te.feedbackCamera);

                    const tmp = te.renderTargetA;
                    te.renderTargetA = te.renderTargetB;
                    te.renderTargetB = tmp;
                };
            }""")

            # Capture exact 128 BPM 4-beat Magnetic Pulse loop (Variation 0)
            for i in range(num_frames):
                bt = (i / float(num_frames)) * total_beats
                page.evaluate(f"window.__renderMusicalBeat({bt:.5f}, 0, 0.65);")
                raw = page.locator('#three-canvas').screenshot()
                fp = os.path.join(OUT_DIR, f'ferro_{i:02d}.png')
                with open(fp, 'wb') as f:
                    f.write(raw)
                gif_frames.append(Image.open(fp).convert('RGB').resize((640, 360), Image.Resampling.LANCZOS))

            # Capture peak kick (beatPhase=0.04) vs settled rest (beatPhase=0.72) comparison shots!
            shots = [
                ('v0_kick.png', 0.04, 0, 0.65),
                ('v0_settle.png', 0.72, 0, 0.65),
                ('v1_surge_kick.png', 1.04, 1, 1.00),
                ('v2_zerog.png', 2.35, 2, 0.25),
            ]
            shot_paths = {}
            for fn, bt, var_idx, drv in shots:
                page.evaluate(f"window.__renderMusicalBeat({bt:.5f}, {var_idx}, {drv:.2f});")
                out_p = os.path.join(OUT_DIR, fn)
                page.locator('#three-canvas').screenshot(path=out_p)
                shot_paths[fn] = out_p

            # Measure actual pixel motion between Kick Peak (beat 0.04) and Settle (beat 0.72)
            a_kick = np.asarray(Image.open(shot_paths['v0_kick.png']).convert('RGB'), dtype=np.float32)
            a_rest = np.asarray(Image.open(shot_paths['v0_settle.png']).convert('RGB'), dtype=np.float32)
            mean_diff = float(np.abs(a_kick - a_rest).mean())
            max_diff = float(np.abs(a_kick - a_rest).max())
            black_ratio = float((a_rest.max(axis=-1) < 12).mean() * 100.0)
            print(f"[Gate 3] Kick vs Settle delta: mean={mean_diff:.2f}, max={max_diff:.1f} | Pure Obsidian Black area={black_ratio:.1f}%")
            assert mean_diff > 1.2, f"Motion too subtle! mean_diff={mean_diff}"
            assert black_ratio > 45.0, f"Obsidian void washed out! black_ratio={black_ratio:.1f}%"

            # Restore live rAF loop before live Variation 3 & Pad 4 DROP SLAM blackout test!
            page.evaluate("() => { window.threeEngine.update = window.__origThreeUpdate; }")

            # Verify Variation 3 falls back to legacy
            v3_arch = page.evaluate("window.threeEngine.setVariation(3); window.threeEngine.activeArchetype;")
            assert v3_arch == 'legacy', f"Expected legacy fallback, got {v3_arch}"

            # Verify Pad 4 DROP SLAM Blackout is 100% pure #000000
            page.evaluate("window.threeEngine.setVariation(0); window.midi.triggerPad('pad4', true, 1.0);")
            page.wait_for_timeout(160)
            bo_path = os.path.join(OUT_DIR, 'pad4_blackout.png')
            page.locator('#three-canvas').screenshot(path=bo_path)
            max_bo = int(np.asarray(Image.open(bo_path).convert('RGB')).max())
            print(f"[Gate 4] Pad 4 DROP SLAM Blackout max RGB pixel = {max_bo} (required == 0)")
            assert max_bo == 0, f"BLACKOUT FAILED! max={max_bo}"

            final_errors = page.evaluate("window.__errors || []")
            browser.close()

        real_console_errors = [e for e in console_errors if 'Permission to use Web MIDI API' not in e]
        assert len(page_errors) == 0, f"Page errors: {page_errors}"
        assert len(real_console_errors) == 0, f"Console errors: {real_console_errors}"
        assert len(final_errors) == 0, f"Window errors: {final_errors}"

        # Save TRUE-TEMPO 128 BPM GIF (4 beats = 1.875s exact!)
        gif_out = os.path.join(ARTIFACT_DIR, 'ferro_fluid_128bpm.gif')
        gif_frames[0].save(
            gif_out,
            save_all=True,
            append_images=gif_frames[1:],
            duration=frame_dur_ms,
            loop=0,
            optimize=True,
        )

        # Save 2x2 Showcase Grid
        grid = Image.new('RGB', (1280, 720), (4, 5, 8))
        tiles = [
            (shot_paths['v0_kick.png'], (0, 0), 'MAGNETIC PULSE — ON KICK (128 BPM Beat 1: Spikes Bristle + Core Swells)'),
            (shot_paths['v0_settle.png'], (640, 0), 'MAGNETIC PULSE — BETWEEN BEATS (Heavy Viscous Settle + Moving Rim Light)'),
            (shot_paths['v1_surge_kick.png'], (0, 360), 'PAD 5 [2/4]: SUBWOOFER SURGE (Deep Drop Spike Extension + Chrome Glint)'),
            (shot_paths['v2_zerog.png'], (640, 360), 'PAD 5 [3/4]: ZERO-G MERCURY (Slow 2-Bar Liquid Breathing Over Obsidian)'),
        ]
        draw = ImageDraw.Draw(grid)
        for pth, (gx, gy), title in tiles:
            im_t = Image.open(pth).convert('RGB').resize((640, 360), Image.Resampling.LANCZOS)
            grid.paste(im_t, (gx, gy))
            draw.rectangle([gx + 10, gy + 10, gx + 540, gy + 32], fill=(4, 6, 12))
            draw.text((gx + 18, gy + 15), title, fill=(226, 232, 240))
        grid_out = os.path.join(ARTIFACT_DIR, 'ferro_fluid_variations.png')
        grid.save(grid_out, optimize=True)

        # Copy QA channels strip to artifact dir
        qa_src = os.path.join(ROOT_DIR, 'assets', '_compiled', 'ferro-fluid', 'qa_channels.jpg')
        if os.path.isfile(qa_src):
            Image.open(qa_src).save(os.path.join(ARTIFACT_DIR, 'ferro_fluid_channels.jpg'), quality=92)

        print(f"[QA] Saved TRUE 128 BPM GIF -> {gif_out} ({frame_dur_ms}ms/frame, 4 beats = 1.88s)")
        print(f"[QA] Saved 4-panel showcase -> {grid_out}")
        print("[ALL GATES PASSED] Ferrofluid verified!")

    finally:
        server.terminate()
        try:
            server.wait(timeout=3)
        except Exception:
            server.kill()


if __name__ == '__main__':
    main()
