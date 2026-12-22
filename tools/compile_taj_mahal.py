#!/usr/bin/env python3
"""
DJ Performance Engine v2 — Offline Asset Compiler (Taj Mahal Starter Bundle)
Extracts a pixel-aligned 1024x1024 channel-packed control map (4.0 MB VRAM)
and writes the verified manifest.json for assets/taj mahal.png.

Channel Packing (control.png — RGBA8, 1024x1024 POT):
  R: Vault Depth Map (0.0 = deep central oculus, 1.0 = foreground scalloped arches)
  G: Gold-Leaf Filigree Emissive Mask (warm metallic trim only, zero marble bleed)
  B: Dual-Band Feature Mask:
       0.00..0.55 = Cobalt-Blue Scalloped Arch Ribs (melody/snare luminescence)
       0.78..1.00 = Central Radiant Skylight Oculus (sub-bass heartbeat bloom)
  A: Motion / Parallax Weight (0.0 at oculus core so skylight stays centered, 1.0 on vault)
"""

import hashlib
import json
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_PATH = os.path.join(ROOT_DIR, 'assets', 'taj mahal.png')
OUT_DIR = os.path.join(ROOT_DIR, 'assets', '_compiled', 'taj-mahal')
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


def rgb_to_hsv(r, g, b):
    cmax = np.maximum(np.maximum(r, g), b)
    cmin = np.minimum(np.minimum(r, g), b)
    delta = cmax - cmin
    sat = np.where(cmax > 1e-4, delta / (cmax + 1e-6), 0.0)
    hue = np.zeros_like(r)
    nz = delta > 1e-5
    mr = nz & (cmax == r)
    mg = nz & (cmax == g)
    mb = nz & (cmax == b)
    hue[mr] = ((g[mr] - b[mr]) / (delta[mr] + 1e-6)) % 6.0
    hue[mg] = ((b[mg] - r[mg]) / (delta[mg] + 1e-6)) + 2.0
    hue[mb] = ((r[mb] - g[mb]) / (delta[mb] + 1e-6)) + 4.0
    hue = (hue * 60.0) % 360.0
    return hue, sat, cmax


def compile_taj_mahal():
    os.makedirs(OUT_DIR, exist_ok=True)

    im = Image.open(SOURCE_PATH).convert('RGBA')
    orig_w, orig_h = im.size
    target_size = 1024
    if (orig_w, orig_h) != (target_size, target_size):
        im_work = im.resize((target_size, target_size), Image.Resampling.LANCZOS)
    else:
        im_work = im

    arr = np.asarray(im_work, dtype=np.float32) / 255.0
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    H, W = r.shape

    hue, sat, val = rgb_to_hsv(r, g, b)
    lum = 0.299 * r + 0.587 * g + 0.114 * b

    # Locate exact central oculus in image space (top-down y)
    yy, xx = np.mgrid[0:H, 0:W]
    rad_raw = np.sqrt(((xx - W * 0.5) / W) ** 2 + ((yy - H * 0.5) / H) ** 2)
    oc_cand = (rad_raw < 0.08) & (val > 0.90) & (sat < 0.15)
    ys, xs = np.where(oc_cand)
    cx_img = float(xs.mean() / W) if len(xs) else 0.5
    cy_img = float(ys.mean() / H) if len(ys) else 0.5
    # WebGL UV space has y=0 at bottom, y=1 at top
    cx_uv = cx_img
    cy_uv = 1.0 - cy_img

    rad = np.sqrt(((xx / W) - cx_img) ** 2 + ((yy / H) - cy_img) ** 2)

    # --- 1. RED CHANNEL: Vault Depth Map (0.0 deep oculus -> 1.0 near foreground) ---
    # Perspective depth rises smoothly with radial distance from the vanishing oculus,
    # accented by subtle marble tier relief so 3D parallax feels architectural & crisp.
    base_depth = np.power(np.clip(rad / 0.54, 0.0, 1.0), 0.76)
    local_relief = gaussian_filter(lum * a, sigma=2.5) - gaussian_filter(lum * a, sigma=14.0)
    vault_depth = np.clip(base_depth + local_relief * 0.14, 0.0, 1.0)
    # Keep dark arch voids deeper than marble ribs for extra dimensionality
    dark_void = smoothstep(0.12, 0.02, val) * smoothstep(0.25, 0.45, rad) * a
    vault_depth = np.clip(vault_depth - dark_void * 0.18, 0.0, 1.0)
    vault_depth = gaussian_filter(vault_depth, sigma=1.8)
    vault_depth = np.clip(vault_depth, 0.0, 1.0)

    # --- 2. GREEN CHANNEL: Gold-Leaf Filigree Emissive Mask ---
    # Warm gold sits between hue 18..62 deg with strong saturation & luminance
    gold_hue = smoothstep(14.0, 24.0, hue) * (1.0 - smoothstep(56.0, 68.0, hue))
    gold_sat = smoothstep(0.20, 0.42, sat)
    gold_val = smoothstep(0.12, 0.30, val)
    gold_mask = gold_hue * gold_sat * gold_val * smoothstep(0.3, 0.8, a)
    # Exclude center oculus so gold waves never tint the pure white skylight
    gold_mask *= smoothstep(0.035, 0.065, rad)
    # Gentle halo bloom (0.9px) keeps intricate filigree continuous during zoom
    gold_mask = np.clip(np.maximum(gold_mask, gaussian_filter(gold_mask, sigma=1.1) * 0.85), 0.0, 1.0)

    # --- 3. BLUE CHANNEL: Cobalt Arch Ribs (0..0.55) + Central Oculus (0.78..1.0) ---
    cobalt_hue = smoothstep(195.0, 210.0, hue) * (1.0 - smoothstep(248.0, 265.0, hue))
    cobalt_sat = smoothstep(0.28, 0.52, sat)
    cobalt_val = smoothstep(0.06, 0.22, val)
    cobalt_mask = cobalt_hue * cobalt_sat * cobalt_val * smoothstep(0.3, 0.8, a)
    cobalt_mask *= smoothstep(0.04, 0.07, rad)
    cobalt_mask = np.clip(np.maximum(cobalt_mask, gaussian_filter(cobalt_mask, sigma=1.0) * 0.8), 0.0, 1.0)

    # Central glowing oculus skylight
    oculus_core = (1.0 - smoothstep(0.022, 0.052, rad)) * smoothstep(0.55, 0.92, val)
    oculus_halo = (1.0 - smoothstep(0.026, 0.095, rad)) * 0.35
    oculus_mask = np.clip(oculus_core + oculus_halo, 0.0, 1.0)

    # Pack cleanly into non-overlapping ranges of Blue channel:
    #   Cobalt sits strictly in [0.0, 0.55]
    #   Oculus sits strictly in [0.78, 1.00] where oculus_mask > 0.15
    blue_channel = np.where(
        oculus_mask > 0.12,
        0.78 + oculus_mask * 0.22,
        cobalt_mask * 0.55
    )
    blue_channel = np.clip(blue_channel, 0.0, 1.0)

    # --- 4. ALPHA CHANNEL: Motion / Parallax Weight ---
    # 0.0 right at the skylight core (locks oculus center), ramping to 1.0 across the vault
    motion_weight = smoothstep(0.028, 0.088, rad)
    motion_weight = np.clip(motion_weight, 0.0, 1.0)

    # Pack into RGBA8 1024x1024 control.png
    ctrl_rgba = np.stack([
        (vault_depth * 255.0).round().astype(np.uint8),
        (gold_mask * 255.0).round().astype(np.uint8),
        (blue_channel * 255.0).round().astype(np.uint8),
        (motion_weight * 255.0).round().astype(np.uint8),
    ], axis=-1)

    ctrl_path = os.path.join(OUT_DIR, 'control.png')
    Image.fromarray(ctrl_rgba, mode='RGBA').save(ctrl_path, optimize=True)

    # Save a side-by-side QA diagnostic strip (512x512 x 4 panels -> 2048x512)
    def to_rgb_panel(gray, tint=(1.0, 1.0, 1.0)):
        g_u8 = np.clip(gray, 0.0, 1.0)
        rgb = np.stack([g_u8 * tint[0], g_u8 * tint[1], g_u8 * tint[2]], axis=-1)
        return Image.fromarray((rgb * 255.0).round().astype(np.uint8)).resize((512, 512), Image.Resampling.BILINEAR)

    p_depth = to_rgb_panel(vault_depth, (0.95, 0.95, 1.0))
    p_gold = to_rgb_panel(gold_mask, (1.0, 0.80, 0.25))
    p_cobalt = to_rgb_panel(cobalt_mask, (0.20, 0.55, 1.0))
    p_oculus = to_rgb_panel(oculus_mask, (1.0, 0.96, 0.85))
    qa_strip = Image.new('RGB', (2048, 512))
    qa_strip.paste(p_depth, (0, 0))
    qa_strip.paste(p_gold, (512, 0))
    qa_strip.paste(p_cobalt, (1024, 0))
    qa_strip.paste(p_oculus, (1536, 0))
    qa_strip.save(QA_PATH, quality=90)

    # Estimate GPU VRAM: albedo 1024^2 RGBA + mipmaps (~5.59 MB) + control 1024^2 RGBA no-mip (4.19 MB)
    albedo_bytes = int(orig_w * orig_h * 4 * 1.333)
    control_bytes = int(target_size * target_size * 4)

    manifest = {
        "schemaVersion": "1.0",
        "status": "verified",
        "sourceFile": "assets/taj mahal.png",
        "sourceSha256": sha256_file(SOURCE_PATH),
        "runtimeMode": "shader_archetype",
        "archetype": "architectural_tunnel",
        "badge": "VAULT TUNNEL",
        "defaultFraming": "world",
        "maps": {
            "control": "control.png"
        },
        "vramEstimateBytes": albedo_bytes + control_bytes,
        "anatomy": {
            "summary": "8-fold symmetric white veined marble Mughal cathedral vault converging into a glowing central circular oculus, edged with deep cobalt blue scalloped ribs, gold-leaf filigree, and transparent outer arch cutouts.",
            "symmetryFold": 8,
            "vanishingPointUv": [round(cx_uv, 4), round(cy_uv, 4)],
            "transparentOuterCutouts": True
        },
        "params": {
            "vanishingPoint": [round(cx_uv, 4), round(cy_uv, 4)],
            "tunnelZoomSpeed": 0.24,
            "tunnelZoomAudioGain": 0.30,
            "tunnelScaleSpan": 1.58,
            "parallaxStrength": 0.065,
            "baseRotationGain": 0.12,
            "goldWaveFreq": 9.0,
            "goldEmissiveGain": 1.25,
            "cobaltEmissiveGain": 1.05,
            "oculusBloomGain": 0.90,
            "goldColor": [1.0, 0.78, 0.26],
            "cobaltColor": [0.22, 0.58, 1.0],
            "twistGain": 0.08
        },
        "variations": [
            {
                "id": 0,
                "name": "Cathedral Dive",
                "mode": "tunnel",
                "desc": "Seamless infinite marble vault dive, beat-synced gold filigree waves & bass oculus bloom",
                "tunnelZoomSpeed": 0.24,
                "tunnelZoomAudioGain": 0.30,
                "parallaxStrength": 0.065,
                "baseRotationGain": 0.12,
                "goldEmissiveGain": 1.25,
                "cobaltEmissiveGain": 1.05,
                "oculusBloomGain": 0.90,
                "twistGain": 0.06
            },
            {
                "id": 1,
                "name": "Hyper-Vault Drop",
                "mode": "hyper",
                "desc": "High-speed cathedral plunge, kick-driven architectural torque & radiant gold rib surges",
                "tunnelZoomSpeed": 0.55,
                "tunnelZoomAudioGain": 0.55,
                "parallaxStrength": 0.095,
                "baseRotationGain": 0.32,
                "goldEmissiveGain": 1.75,
                "cobaltEmissiveGain": 1.45,
                "oculusBloomGain": 1.25,
                "twistGain": 0.20
            },
            {
                "id": 2,
                "name": "Sacred Breath",
                "mode": "breath",
                "desc": "Floating 3D depth parallax inside the dome with melodic cobalt shimmer & gentle gold breath",
                "tunnelZoomSpeed": 0.0,
                "tunnelZoomAudioGain": 0.08,
                "parallaxStrength": 0.11,
                "baseRotationGain": 0.06,
                "goldEmissiveGain": 0.85,
                "cobaltEmissiveGain": 1.25,
                "oculusBloomGain": 0.75,
                "twistGain": 0.04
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
    print(f"[Compile] Wrote {manifest_path}")
    print(f"[Compile] Wrote {QA_PATH}")
    print(f"[Compile] Estimated GPU VRAM: {(albedo_bytes + control_bytes)/1024/1024:.2f} MB")
    print(f"[Compile] Oculus UV: ({cx_uv:.4f}, {cy_uv:.4f}) | Gold cov: {(gold_mask>0.25).mean()*100:.1f}% | Cobalt cov: {(cobalt_mask>0.25).mean()*100:.1f}%")


if __name__ == '__main__':
    compile_taj_mahal()
