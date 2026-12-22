#!/usr/bin/env python3
"""
DJ Performance Engine v2 — Offline Asset Compiler (Ferrofluid Magnetic Sculpture)
Extracts pixel-aligned physical maps for assets/ferro fluid.png:
  1. control.png (1024x1024 RGBA8, 4.0 MB VRAM):
       R: Smooth 3D Liquid Height / Elevation Field (0.0 void -> 1.0 chrome crest)
       G: Magnetic Spike Crown Mask (spiky boundary teeth + central web strands)
       B: Central Magnetic Cavity Mask (soft radial weight for core elastic recoil)
       A: Liquid Fluid Body Mask (0.0 pure obsidian void -> 1.0 liquid chrome)
  2. flow.png (512x512 RGBA8, 1.0 MB VRAM):
       RG: Smooth 3D Outward Surface Normals (nx, ny) encoded in [0..1]
           -> Drives BOTH outward magnetic spike bristling AND realistic 3D liquid-mercury
              Blinn-Phong / Fresnel studio relighting!
       B:  Normal Z component (nz) encoded in [0..1]
       A:  Slow spatial phase gradient along chrome filaments

Total Bundle VRAM: ~10.3 MB (1024^2 albedo + 1024^2 control + 512^2 flow).
"""

import hashlib
import json
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, sobel

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_PATH = os.path.join(ROOT_DIR, 'assets', 'ferro fluid.png')
OUT_DIR = os.path.join(ROOT_DIR, 'assets', '_compiled', 'ferro-fluid')
QA_PATH = os.path.join(OUT_DIR, 'qa_channels.jpg')


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0 + 1e-8), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def compile_ferro_fluid():
    os.makedirs(OUT_DIR, exist_ok=True)

    im = Image.open(SOURCE_PATH).convert('RGBA')
    orig_w, orig_h = im.size
    ctrl_size = 1024
    flow_size = 512

    im_work = im.resize((ctrl_size, ctrl_size), Image.Resampling.LANCZOS) if (orig_w, orig_h) != (ctrl_size, ctrl_size) else im
    arr = np.asarray(im_work, dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    H, W = r.shape

    lum = 0.299 * r + 0.587 * g + 0.114 * b

    # --- 1. ALPHA CHANNEL: Clean Liquid Metal Body Mask (obsidian void stays strictly 0.0) ---
    fluid_raw = smoothstep(0.032, 0.135, lum)
    fluid_mask = np.clip(gaussian_filter(fluid_raw, sigma=1.0), 0.0, 1.0)

    # Signed-distance rounded dome height inside the fluid body
    binary_fluid = lum > 0.055
    dist_inside = distance_transform_edt(binary_fluid)
    dist_outside = distance_transform_edt(~binary_fluid)
    # Smoothly rounded meniscus height (rises quickly from edges like real surface tension!)
    meniscus = np.tanh(dist_inside / 26.0)
    smooth_lum = gaussian_filter(lum, sigma=2.2)
    height_field = np.clip((meniscus * 0.62 + smooth_lum * 0.52) * fluid_mask, 0.0, 1.0)
    height_smooth = gaussian_filter(height_field, sigma=3.0)

    # --- 2. GREEN CHANNEL: Magnetic Spike Crown & Fine Filament Mask ---
    # Real ferrofluid spikes have high local frequency right along the cavity rims!
    high_pass = np.abs(lum - gaussian_filter(lum, sigma=5.5))
    gx = sobel(lum, axis=1)
    gy = sobel(lum, axis=0)
    grad_mag = np.sqrt(gx * gx + gy * gy)
    # Band around the liquid-void interface (where the spiky crowns actually live)
    rim_band = np.exp(-((dist_inside - 8.0) ** 2) / (2.0 * 14.0 ** 2)) * (dist_outside < 14.0)
    spike_raw = (smoothstep(0.04, 0.24, high_pass) * 0.70 + smoothstep(0.15, 0.95, grad_mag) * 0.55) * (0.35 + 0.65 * rim_band)
    # Also softly include the fine central web filaments
    yy, xx = np.mgrid[0:H, 0:W]
    rad_center = np.sqrt(((xx / W) - 0.50) ** 2 + ((yy / H) - 0.50) ** 2)
    center_web = (1.0 - smoothstep(0.14, 0.27, rad_center)) * smoothstep(0.06, 0.35, lum)
    spike_mask = np.clip(np.maximum(spike_raw, center_web * 0.75), 0.0, 1.0)
    spike_mask = np.clip(gaussian_filter(spike_mask, sigma=1.2) * 1.25, 0.0, 1.0)

    # --- 3. BLUE CHANNEL: Central Magnetic Cavity / Core Mask ---
    # Smooth radial zone centered on the main ferrofluid web (0.50, 0.50)
    cavity_mask = (1.0 - smoothstep(0.15, 0.32, rad_center))
    cavity_mask = np.clip(cavity_mask, 0.0, 1.0)

    # Pack control.png (1024x1024 RGBA8)
    ctrl_rgba = np.stack([
        (height_smooth * 255.0).round().astype(np.uint8),
        (spike_mask * 255.0).round().astype(np.uint8),
        (cavity_mask * 255.0).round().astype(np.uint8),
        (fluid_mask * 255.0).round().astype(np.uint8),
    ], axis=-1)
    ctrl_path = os.path.join(OUT_DIR, 'control.png')
    Image.fromarray(ctrl_rgba, mode='RGBA').save(ctrl_path, optimize=True)

    # --- 4. FLOW / NORMAL MAP (512x512 RGBA8, 1.0 MB VRAM) ---
    # Compute smooth outward 3D surface normals from the blurred liquid height field.
    # Remember WebGL UV Y points UP while image Y points DOWN -> invert ny!
    h_for_norm = gaussian_filter(height_field * 0.75 + meniscus * 0.35, sigma=5.0)
    dh_dx = sobel(h_for_norm, axis=1)
    dh_dy = sobel(h_for_norm, axis=0)
    # Outward normal points DOWN the height slope (from bright fluid out into dark void)
    nx = -dh_dx * 2.8
    ny = dh_dy * 2.8  # Flipped for WebGL bottom-up UV space!
    nz = np.ones_like(nx) * 0.45
    n_len = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    nx_n = nx / n_len
    ny_n = ny / n_len
    nz_n = nz / n_len

    # Smooth spatial phase along fluid arms for slow viscous breathing
    arm_angle = (np.arctan2((yy / H) - 0.5, (xx / W) - 0.5) / (2.0 * np.pi)) % 1.0
    spatial_phase = np.clip(0.5 + 0.5 * np.sin(rad_center * 14.0 + arm_angle * 6.28318), 0.0, 1.0)

    flow_full = np.stack([
        ((nx_n * 0.5 + 0.5) * 255.0).round().astype(np.uint8),
        ((ny_n * 0.5 + 0.5) * 255.0).round().astype(np.uint8),
        ((nz_n * 0.5 + 0.5) * 255.0).round().astype(np.uint8),
        (spatial_phase * 255.0).round().astype(np.uint8),
    ], axis=-1)
    flow_im = Image.fromarray(flow_full, mode='RGBA').resize((flow_size, flow_size), Image.Resampling.BILINEAR)
    flow_path = os.path.join(OUT_DIR, 'flow.png')
    flow_im.save(flow_path, optimize=True)

    # Save 4-panel QA diagnostic strip
    def to_panel(gray, tint=(1.0, 1.0, 1.0)):
        g_u8 = np.clip(gray, 0.0, 1.0)
        rgb = np.stack([g_u8 * tint[0], g_u8 * tint[1], g_u8 * tint[2]], axis=-1)
        return Image.fromarray((rgb * 255.0).round().astype(np.uint8)).resize((512, 512), Image.Resampling.BILINEAR)

    norm_vis = Image.fromarray(flow_full[:, :, :3], mode='RGB').resize((512, 512), Image.Resampling.BILINEAR)
    qa_strip = Image.new('RGB', (2048, 512))
    qa_strip.paste(to_panel(height_smooth, (0.92, 0.95, 1.0)), (0, 0))
    qa_strip.paste(to_panel(spike_mask, (0.85, 0.92, 1.0)), (512, 0))
    qa_strip.paste(norm_vis, (1024, 0))
    qa_strip.paste(to_panel(fluid_mask, (0.95, 0.95, 0.95)), (1536, 0))
    qa_strip.save(QA_PATH, quality=92)

    albedo_bytes = int(orig_w * orig_h * 4 * 1.333)
    control_bytes = int(ctrl_size * ctrl_size * 4)
    flow_bytes = int(flow_size * flow_size * 4)

    manifest = {
        "schemaVersion": "1.0",
        "status": "verified",
        "sourceFile": "assets/ferro fluid.png",
        "sourceSha256": sha256_file(SOURCE_PATH),
        "runtimeMode": "shader_archetype",
        "archetype": "ferro_magnetic",
        "badge": "FERRO MAGNETIC",
        "defaultFraming": "world",
        "maps": {
            "control": "control.png",
            "flow": "flow.png"
        },
        "vramEstimateBytes": albedo_bytes + control_bytes + flow_bytes,
        "engineMotion": {
            "meshScaleGain": 0.14,
            "camKickGain": 0.18,
            "floatGain": 0.20,
            "meshWaveScale": 0.06
        },
        "anatomy": {
            "summary": "Sculptural liquid chrome ferrofluid bridges and spiky magnetic rings suspended in pitch-black obsidian void, with delicate central magnetic web and subtle oil-slick metallic reflections.",
            "voidCoveragePct": round(float((lum < 0.04).mean() * 100.0), 1),
            "spikeCoveragePct": round(float((spike_mask > 0.25).mean() * 100.0), 1)
        },
        "params": {
            "spikeBristleAmp": 0.0085,
            "cavityPulseAmp": 0.011,
            "viscousDriftAmp": 0.0055,
            "viscousBeatsPerCycle": 4.0,
            "specularStrength": 0.52,
            "iridescenceStrength": 0.18,
            "lightOrbitBeats": 8.0,
            "parallaxStrength": 0.028,
            "blackFloorClamp": 0.024
        },
        "variations": [
            {
                "id": 0,
                "name": "Magnetic Pulse",
                "mode": "magnetic",
                "desc": "Heavy 128 BPM electromagnet — taut elastic core tension, crisp spike bristling & gliding liquid-mercury studio light",
                "spikeBristleAmp": 0.0085,
                "cavityPulseAmp": 0.011,
                "viscousDriftAmp": 0.0055,
                "viscousBeatsPerCycle": 4.0,
                "specularStrength": 0.52,
                "iridescenceStrength": 0.18,
                "lightOrbitBeats": 8.0,
                "parallaxStrength": 0.028
            },
            {
                "id": 1,
                "name": "Subwoofer Surge",
                "mode": "surge",
                "desc": "Deep club drop field — stronger magnetic spike pull, taut web expansion & crisp chrome Fresnel flash on kicks",
                "spikeBristleAmp": 0.014,
                "cavityPulseAmp": 0.018,
                "viscousDriftAmp": 0.0085,
                "viscousBeatsPerCycle": 2.0,
                "specularStrength": 0.72,
                "iridescenceStrength": 0.30,
                "lightOrbitBeats": 4.0,
                "parallaxStrength": 0.036
            },
            {
                "id": 2,
                "name": "Zero-G Mercury",
                "mode": "zero-g",
                "desc": "Slow, hypnotic museum sculpture — minimal 2-bar liquid breathing with gliding silver softbox reflections over obsidian",
                "spikeBristleAmp": 0.0045,
                "cavityPulseAmp": 0.006,
                "viscousDriftAmp": 0.0045,
                "viscousBeatsPerCycle": 8.0,
                "specularStrength": 0.44,
                "iridescenceStrength": 0.12,
                "lightOrbitBeats": 16.0,
                "parallaxStrength": 0.032
            },
            {
                "id": 3,
                "name": "Classic 3D Ripple",
                "mode": "legacy",
                "desc": "Original universal 3D mesh wave displacement fallback",
                "useLegacyFallback": True
            }
        ]
    }

    manifest_path = os.path.join(OUT_DIR, 'manifest.json')
    with open(manifest_path, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=2)

    print(f"[Compile] Wrote {ctrl_path} ({os.path.getsize(ctrl_path)/1024:.1f} KB)")
    print(f"[Compile] Wrote {flow_path} ({os.path.getsize(flow_path)/1024:.1f} KB)")
    print(f"[Compile] Wrote {manifest_path}")
    print(f"[Compile] Estimated GPU VRAM: {(albedo_bytes + control_bytes + flow_bytes)/1024/1024:.2f} MB")


if __name__ == '__main__':
    compile_ferro_fluid()
