"""
DJ Performance Engine v2 — Blender Studio Scene: Black Hole (Tilted 3D Lensed Singularity)
Approved Still 2 upgraded into a mathematically seamless 4-bar 128 BPM (7.5s) 3D Cycles loop.

Seamless Loop Math (phase in [0, 1), phase=0 == phase=1):
 - Periodic integer-harmonic curl turbulence (th * 2*pi * phase)
 - Full 360-degree counter-clockwise Keplerian orbit of filaments & volumetric gas (+2*pi * phase)
 - World-space relativistic Doppler beaming computed AFTER rotation (approaching left limb always glows hotter!)
 - Subtle 4-bar harmonic orbital camera breathing & roll returning identically to frame 0
"""

import math
import numpy as np
import bpy
from mathutils import Vector

TWO_PI = 2.0 * math.pi

SCENE_META = {
    "slug": "blackhole",
    "title": "Black Hole — Tilted Lensed Singularity",
    "sourceAsset": "blackhole.png",
    "badge": "3D CYCLES LOOP",
    "nativeBpm": 128.0,
    "bars": 4,
    "durationSec": 7.5,
    "defaultFps": 24,
    "defaultSamples": 12,
    "defaultFraming": "world",
    "engineMotion": {
        "meshScaleGain": 0.0,
        "camKickGain": 0.0,
        "floatGain": 0.0,
        "meshWaveScale": 0.0,
        "lockCamera": True,
    },
    "params": {
        "kickZoomGain": 0.022,
        "highlightPunch": 0.16,
        "chromaKickGain": 0.0,
        "contrastGain": 1.03,
        "saturationGain": 1.04,
        "joyPanGain": 1.0,
        "vignetteAmt": 0.10,
        "bloomTint": [1.0, 0.62, 0.22],
    },
    "variations": [
        {
            "name": "Beat-Locked Singularity",
            "desc": "Razor-clean 1080p 3D Cycles loop synced to live BPM with subtle bass highlight punch",
            "mode": "video_loop",
            "modeId": 0,
            "playbackRate": 1.0,
            "dropSpeedBoost": 0.14,
            "kickZoomGain": 0.020,
            "highlightPunch": 0.16,
            "chromaKickGain": 0.0,
        },
        {
            "name": "Drop Surge & Prism Punch",
            "desc": "Peak-time club grade: 1.3x Drop acceleration, sub-bass kick zoom & radial prism flash",
            "mode": "video_loop",
            "modeId": 1,
            "playbackRate": 1.05,
            "dropSpeedBoost": 0.30,
            "kickZoomGain": 0.044,
            "highlightPunch": 0.28,
            "chromaKickGain": 0.011,
            "contrastGain": 1.12,
            "saturationGain": 1.10,
        },
        {
            "name": "Half-Time Event Horizon",
            "desc": "Hypnotic 0.5x slow-motion drift with warm golden bloom for breakdowns & intros",
            "mode": "video_loop",
            "modeId": 2,
            "playbackRate": 0.50,
            "dropSpeedBoost": 0.08,
            "kickZoomGain": 0.012,
            "highlightPunch": 0.14,
            "chromaKickGain": 0.0,
        },
        {
            "name": "Sacred Mirror Kaleidoscope",
            "desc": "Razor-sharp 4-way symmetrical black hole cathedral driven by live beats",
            "mode": "video_loop",
            "modeId": 3,
            "playbackRate": 1.0,
            "dropSpeedBoost": 0.18,
            "kickZoomGain": 0.026,
            "highlightPunch": 0.22,
            "chromaKickGain": 0.005,
        },
    ],
}


# ---------------------------------------------------------------------------
# Periodic Curl Turbulence Field (100% Seamless over phase 0 -> 1)
# ---------------------------------------------------------------------------
class DiskCurlField:
    def __init__(self, seed=77):
        rng = np.random.default_rng(seed)
        configs = [
            (12, 0.45, 0.85, 0.42, 1),
            (16, 1.05, 1.95, 0.25, 1),
            (20, 2.20, 4.10, 0.12, 2),
            (20, 4.50, 7.80, 0.048, 2),
        ]
        kx, ky, amp, phi, th = [], [], [], [], []
        for count, fmin, fmax, a, t_h in configs:
            ang = rng.uniform(0, TWO_PI, count)
            frq = rng.uniform(fmin, fmax, count)
            kx.append(np.cos(ang) * frq)
            ky.append(np.sin(ang) * frq)
            amp.append(np.full(count, a / math.sqrt(count)))
            phi.append(rng.uniform(0, TWO_PI, count))
            th.append(rng.choice([-t_h, t_h], size=count))
        self.kx = np.concatenate(kx)
        self.ky = np.concatenate(ky)
        self.amp = np.concatenate(amp)
        self.phi = np.concatenate(phi)
        self.th = np.concatenate(th)

    def velocity(self, x, y, phase_val, curl_mul=1.0):
        arg = (
            x[:, None] * self.kx[None, :]
            + y[:, None] * self.ky[None, :]
            + self.phi[None, :]
            + self.th[None, :] * (TWO_PI * phase_val)
        )
        c = np.cos(arg) * self.amp[None, :]
        vx_c = np.sum(c * self.ky[None, :], axis=1)
        vy_c = -np.sum(c * self.kx[None, :], axis=1)

        r = np.sqrt(x * x + y * y + 1e-6)
        omega = 4.6 / (r ** 1.35 + 0.35)
        vx_s = -y * omega
        vy_s = x * omega

        c_mod = curl_mul * np.clip((r - 2.1) / 2.2, 0.25, 1.15)
        return vx_s + vx_c * c_mod, vy_s + vy_c * c_mod


def _compute_camera_pose(phase):
    """Smooth 4-bar harmonic camera breathing & subtle orbital drift (identical at phase 0 and 1)."""
    a = TWO_PI * phase
    yaw = math.sin(a) * 0.045
    dist = 16.8 + math.sin(a) * 0.28
    elev = 2.55 + math.cos(a) * 0.12 - 0.12  # starts at exact 2.55 when phase=0
    cx = math.sin(yaw) * dist
    cy = -math.cos(yaw) * dist
    cz = elev
    roll_deg = -9.0 + math.sin(a) * 1.1
    return np.array([cx, cy, cz], dtype=np.float64), roll_deg


def _compute_filament_geometry(field, phase, cam_pos, seed=202):
    """
    Compute billboarded 3D ribbon vertices & corner PlasmaData colors for `phase`.
    Returns (verts_flat_f32, loop_colors_f32, faces_i32).
    """
    rng = np.random.default_rng(seed)
    orbit_ang = TWO_PI * phase
    cos_o = math.cos(orbit_ang)
    sin_o = math.sin(orbit_ang)

    def trace_zone(n_clusters, per_c, r_min, r_max, r_pow, spread_r, spread_a,
                   steps, dt, curl_mul, base_w, heat_mul, temp_bias, z_thick):
        c_ang = rng.uniform(0.0, TWO_PI, n_clusters)
        c_r = r_min + (r_max - r_min) * (rng.uniform(0.0, 1.0, n_clusters) ** r_pow)

        ang = np.repeat(c_ang, per_c) + rng.normal(0.0, spread_a, n_clusters * per_c)
        rad = np.repeat(c_r, per_c) + rng.normal(0.0, spread_r, n_clusters * per_c)
        rad = np.clip(rad, 2.25, 11.5)

        S = len(ang)
        x = rad * np.cos(ang)
        y = rad * np.sin(ang)

        half = steps // 2
        px = np.zeros((S, steps), dtype=np.float64)
        py = np.zeros((S, steps), dtype=np.float64)
        px[:, half] = x
        py[:, half] = y

        cx, cy = x.copy(), y.copy()
        for i in range(half + 1, steps):
            vx1, vy1 = field.velocity(cx, cy, phase, curl_mul)
            vx2, vy2 = field.velocity(cx + 0.5 * dt * vx1, cy + 0.5 * dt * vy1, phase, curl_mul)
            cx += dt * vx2
            cy += dt * vy2
            rr = np.sqrt(cx * cx + cy * cy) + 1e-6
            m = rr < 2.18
            if np.any(m):
                cx[m] *= 2.18 / rr[m]
                cy[m] *= 2.18 / rr[m]
            px[:, i] = cx
            py[:, i] = cy

        cx, cy = x.copy(), y.copy()
        for i in range(half - 1, -1, -1):
            vx1, vy1 = field.velocity(cx, cy, phase, curl_mul)
            vx2, vy2 = field.velocity(cx - 0.5 * dt * vx1, cy - 0.5 * dt * vy1, phase, curl_mul)
            cx -= dt * vx2
            cy -= dt * vy2
            rr = np.sqrt(cx * cx + cy * cy) + 1e-6
            m = rr < 2.18
            if np.any(m):
                cx[m] *= 2.18 / rr[m]
                cy[m] *= 2.18 / rr[m]
            px[:, i] = cx
            py[:, i] = cy

        rr_all = np.sqrt(px * px + py * py) + 1e-6
        ang_all = np.arctan2(py, px)

        flare = np.clip((rr_all - 2.1) / 5.5, 0.12, 1.45)
        z_jit = rng.normal(0.0, z_thick, (S, 1))
        pz = z_jit * flare + 0.08 * np.sin(3.0 * ang_all + rr_all * 0.9) * flare

        # Rotate the entire disk smoothly around Z by +2*pi*phase (1 exact seamless orbit!)
        wx = px * cos_o - py * sin_o
        wy = px * sin_o + py * cos_o

        # Relativistic Doppler beaming in WORLD/CAMERA space AFTER rotation:
        # approaching left limb (-X) stays blazing hot white-gold while plasma streams past!
        doppler_dir = -wx / rr_all
        doppler = np.clip(1.0 + 0.62 * doppler_dir * np.exp(-((rr_all - 3.6) / 4.2) ** 2), 0.38, 1.85)

        u_param = np.linspace(0.0, 1.0, steps)[None, :]
        tip_env = np.sin(math.pi * u_param) ** 1.4

        rings = 0.62 + 0.38 * np.sin(rr_all * 2.6 + 0.6 * np.sin(2.0 * ang_all))
        inner_hot = 3.8 * np.exp(-((rr_all - 2.45) / 0.85) ** 2)
        mid_band = 1.45 * np.exp(-((rr_all - 4.8) / 2.2) ** 2)
        outer_fade = np.clip((10.8 - rr_all) / 3.4, 0.0, 1.0)

        strand_gain = np.clip(rng.lognormal(-0.1, 0.45, (S, 1)), 0.3, 2.6)
        # Subtle 4-beat gravitational pulse breathing on inner core
        beat_pulse = 1.0 + 0.07 * math.sin(TWO_PI * phase * 4.0)
        intensity = (inner_hot * beat_pulse + mid_band) * rings * outer_fade * doppler * strand_gain * heat_mul

        temp = np.clip(
            temp_bias
            + 0.58 * np.exp(-((rr_all - 2.45) / 1.1) ** 2)
            + 0.28 * doppler_dir
            + 0.15 * (strand_gain - 1.0),
            0.0, 1.0
        )

        w = base_w * rng.uniform(0.6, 1.5, (S, 1)) * (0.35 + 0.65 * np.sin(math.pi * u_param))
        xyz = np.stack([wx, wy, pz], axis=-1)
        rgba = np.stack([
            np.clip(intensity, 0.0, 18.0),
            np.broadcast_to(tip_env, intensity.shape),
            temp,
            np.ones_like(intensity),
        ], axis=-1)
        return xyz, w, rgba

    px_l, pw_l, pc_l = [], [], []
    a, b, c = trace_zone(130, 8, 2.25, 4.2, 1.5, 0.09, 0.05, 36, 0.032, 0.85, 0.028, 0.72, 0.45, 0.07)
    px_l.append(a); pw_l.append(b); pc_l.append(c)
    a, b, c = trace_zone(240, 9, 2.8, 9.6, 0.85, 0.16, 0.05, 36, 0.055, 1.35, 0.036, 0.34, 0.22, 0.16)
    px_l.append(a); pw_l.append(b); pc_l.append(c)
    a, b, c = trace_zone(110, 5, 2.35, 8.2, 1.0, 0.07, 0.03, 36, 0.048, 1.20, 0.015, 0.85, 0.72, 0.10)
    px_l.append(a); pw_l.append(b); pc_l.append(c)

    xyz = np.concatenate(px_l, axis=0)
    widths = np.concatenate(pw_l, axis=0)
    rgba = np.concatenate(pc_l, axis=0)

    S, P, _ = xyz.shape
    tang = np.zeros_like(xyz)
    tang[:, 1:-1, :] = xyz[:, 2:, :] - xyz[:, :-2, :]
    tang[:, 0, :] = xyz[:, 1, :] - xyz[:, 0, :]
    tang[:, -1, :] = xyz[:, -1, :] - xyz[:, -2, :]

    view = cam_pos[None, None, :] - xyz
    side = np.cross(tang, view)
    slen = np.sqrt(np.sum(side * side, axis=-1, keepdims=True)) + 1e-7
    side /= slen

    off = side * widths[:, :, None]
    verts = np.stack([xyz - off, xyz, xyz + off], axis=2).reshape(-1, 3).astype(np.float32)

    c_l = rgba.copy(); c_l[:, :, 1] = 0.0
    c_m = rgba.copy()
    c_r = rgba.copy(); c_r[:, :, 1] = 0.0
    colors = np.stack([c_l, c_m, c_r], axis=2).reshape(-1, 4).astype(np.float32)

    s_idx = np.arange(S, dtype=np.int32)[:, None, None]
    p_idx = np.arange(P - 1, dtype=np.int32)[None, :, None]
    k_idx = np.arange(2, dtype=np.int32)[None, None, :]
    base = s_idx * (P * 3) + p_idx * 3 + k_idx
    faces = np.stack([base, base + 1, base + 4, base + 3], axis=-1).reshape(-1, 4)

    return verts, colors[faces.ravel()], faces


# ---------------------------------------------------------------------------
# Cycles Materials
# ---------------------------------------------------------------------------
def _make_filament_material():
    mat = bpy.data.materials.new("DiskFilamentMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "PlasmaData"
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(attr.outputs["Color"], sep.inputs["Color"])

    pow_env = nt.nodes.new("ShaderNodeMath")
    pow_env.operation = 'POWER'
    pow_env.inputs[1].default_value = 1.6
    nt.links.new(sep.outputs["Green"], pow_env.inputs[0])

    coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.6
    noise.inputs["Detail"].default_value = 6.0
    nt.links.new(coord.outputs["Object"], noise.inputs["Vector"])

    nmap = nt.nodes.new("ShaderNodeMapRange")
    nmap.inputs["From Min"].default_value = 0.22
    nmap.inputs["From Max"].default_value = 0.80
    nmap.inputs["To Min"].default_value = 0.35
    nmap.inputs["To Max"].default_value = 1.65
    nt.links.new(noise.outputs["Fac"], nmap.inputs["Value"])

    m1 = nt.nodes.new("ShaderNodeMath"); m1.operation = 'MULTIPLY'
    nt.links.new(sep.outputs["Red"], m1.inputs[0])
    nt.links.new(pow_env.outputs["Value"], m1.inputs[1])

    m2 = nt.nodes.new("ShaderNodeMath"); m2.operation = 'MULTIPLY'
    nt.links.new(m1.outputs["Value"], m2.inputs[0])
    nt.links.new(nmap.outputs["Result"], m2.inputs[1])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = 'B_SPLINE'
    cr.elements[0].position = 0.00; cr.elements[0].color = (0.30, 0.05, 0.008, 1.0)
    cr.elements[1].position = 0.36; cr.elements[1].color = (0.92, 0.32, 0.04, 1.0)
    e2 = cr.elements.new(0.68); e2.color = (1.00, 0.72, 0.34, 1.0)
    e3 = cr.elements.new(0.92); e3.color = (1.00, 0.96, 0.90, 1.0)
    nt.links.new(sep.outputs["Blue"], ramp.inputs["Fac"])

    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(ramp.outputs["Color"], emit.inputs["Color"])
    nt.links.new(m2.outputs["Value"], emit.inputs["Strength"])

    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    add_sh = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(transp.outputs["BSDF"], add_sh.inputs[0])
    nt.links.new(emit.outputs["Emission"], add_sh.inputs[1])
    nt.links.new(add_sh.outputs["Shader"], out.inputs["Surface"])
    try:
        mat.cycles.emission_sampling = 'NONE'
    except Exception:
        pass
    return mat


def _make_event_horizon_material():
    mat = bpy.data.materials.new("SingularityCoreMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1.0)
    emit.inputs["Strength"].default_value = 0.0
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
    try:
        mat.cycles.emission_sampling = 'NONE'
    except Exception:
        pass
    return mat


def _make_gravitational_lens_material():
    mat = bpy.data.materials.new("GravLensMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.5

    inv = nt.nodes.new("ShaderNodeMath")
    inv.operation = 'SUBTRACT'
    inv.inputs[0].default_value = 1.0
    nt.links.new(lw.outputs["Facing"], inv.inputs[1])

    pwr = nt.nodes.new("ShaderNodeMath")
    pwr.operation = 'POWER'
    pwr.inputs[1].default_value = 3.8
    nt.links.new(inv.outputs["Value"], pwr.inputs[0])

    ior_map = nt.nodes.new("ShaderNodeMapRange")
    ior_map.clamp = True
    ior_map.inputs["From Min"].default_value = 0.02
    ior_map.inputs["From Max"].default_value = 0.85
    ior_map.inputs["To Min"].default_value = 1.00
    ior_map.inputs["To Max"].default_value = 1.88
    nt.links.new(pwr.outputs["Value"], ior_map.inputs["Value"])

    refr = nt.nodes.new("ShaderNodeBsdfRefraction")
    refr.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    refr.inputs["Roughness"].default_value = 0.0
    nt.links.new(ior_map.outputs["Result"], refr.inputs["IOR"])

    transp = nt.nodes.new("ShaderNodeBsdfTransparent")

    edge_fade = nt.nodes.new("ShaderNodeMapRange")
    edge_fade.clamp = True
    edge_fade.interpolation_type = 'SMOOTHSTEP'
    edge_fade.inputs["From Min"].default_value = 0.52
    edge_fade.inputs["From Max"].default_value = 0.86
    edge_fade.inputs["To Min"].default_value = 0.0
    edge_fade.inputs["To Max"].default_value = 1.0
    nt.links.new(lw.outputs["Facing"], edge_fade.inputs["Value"])

    geom = nt.nodes.new("ShaderNodeNewGeometry")
    max_t = nt.nodes.new("ShaderNodeMath")
    max_t.operation = 'MAXIMUM'
    nt.links.new(geom.outputs["Backfacing"], max_t.inputs[0])
    nt.links.new(edge_fade.outputs["Result"], max_t.inputs[1])

    mix_bf = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(max_t.outputs["Value"], mix_bf.inputs["Fac"])
    nt.links.new(refr.outputs["BSDF"], mix_bf.inputs[1])
    nt.links.new(transp.outputs["BSDF"], mix_bf.inputs[2])
    nt.links.new(mix_bf.outputs["Shader"], out.inputs["Surface"])
    return mat


def _make_volumetric_disk_material():
    mat = bpy.data.materials.new("VolumetricDiskMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(coord.outputs["Object"], sep.inputs["Vector"])

    comb_xy = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(sep.outputs["X"], comb_xy.inputs["X"])
    nt.links.new(sep.outputs["Y"], comb_xy.inputs["Y"])
    r_len = nt.nodes.new("ShaderNodeVectorMath")
    r_len.operation = 'LENGTH'
    nt.links.new(comb_xy.outputs["Vector"], r_len.inputs[0])

    r_map = nt.nodes.new("ShaderNodeMapRange")
    r_map.clamp = True
    r_map.inputs["From Min"].default_value = 2.08
    r_map.inputs["From Max"].default_value = 10.5
    nt.links.new(r_len.outputs["Value"], r_map.inputs["Value"])

    r_ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = r_ramp.color_ramp
    cr.interpolation = 'B_SPLINE'
    cr.elements[0].position = 0.00; cr.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    e1 = cr.elements.new(0.07); e1.color = (1.0, 1.0, 1.0, 1.0)
    e2 = cr.elements.new(0.38); e2.color = (0.42, 0.42, 0.42, 1.0)
    cr.elements[-1].position = 1.00; cr.elements[-1].color = (0.0, 0.0, 0.0, 1.0)
    nt.links.new(r_map.outputs["Result"], r_ramp.inputs["Fac"])

    abs_z = nt.nodes.new("ShaderNodeMath"); abs_z.operation = 'ABSOLUTE'
    nt.links.new(sep.outputs["Z"], abs_z.inputs[0])
    z_map = nt.nodes.new("ShaderNodeMapRange")
    z_map.clamp = True
    z_map.inputs["From Min"].default_value = 0.0
    z_map.inputs["From Max"].default_value = 0.42
    z_map.inputs["To Min"].default_value = 1.0
    z_map.inputs["To Max"].default_value = 0.0
    nt.links.new(abs_z.outputs["Value"], z_map.inputs["Value"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.05
    noise.inputs["Detail"].default_value = 4.0
    noise.inputs["Roughness"].default_value = 0.62
    noise.inputs["Distortion"].default_value = 2.6
    nt.links.new(coord.outputs["Object"], noise.inputs["Vector"])

    n_ramp = nt.nodes.new("ShaderNodeValToRGB")
    ncr = n_ramp.color_ramp
    ncr.elements[0].position = 0.30; ncr.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ncr.elements[1].position = 0.75; ncr.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(noise.outputs["Fac"], n_ramp.inputs["Fac"])

    m1 = nt.nodes.new("ShaderNodeMath"); m1.operation = 'MULTIPLY'
    nt.links.new(r_ramp.outputs["Color"], m1.inputs[0])
    nt.links.new(z_map.outputs["Result"], m1.inputs[1])

    m2 = nt.nodes.new("ShaderNodeMath"); m2.operation = 'MULTIPLY'
    nt.links.new(m1.outputs["Value"], m2.inputs[0])
    nt.links.new(n_ramp.outputs["Color"], m2.inputs[1])

    col_ramp = nt.nodes.new("ShaderNodeValToRGB")
    ccr = col_ramp.color_ramp
    ccr.elements[0].position = 0.0; ccr.elements[0].color = (1.0, 0.66, 0.25, 1.0)
    ce1 = ccr.elements.new(0.35); ce1.color = (0.80, 0.22, 0.025, 1.0)
    ccr.elements[-1].position = 0.85; ccr.elements[-1].color = (0.24, 0.04, 0.008, 1.0)
    nt.links.new(r_map.outputs["Result"], col_ramp.inputs["Fac"])

    pvol = nt.nodes.new("ShaderNodeVolumePrincipled")
    pvol.inputs["Color"].default_value = (0.15, 0.045, 0.012, 1.0)
    pvol.inputs["Anisotropy"].default_value = 0.45

    dens_mul = nt.nodes.new("ShaderNodeMath"); dens_mul.operation = 'MULTIPLY'
    dens_mul.inputs[1].default_value = 0.42
    nt.links.new(m2.outputs["Value"], dens_mul.inputs[0])
    nt.links.new(dens_mul.outputs["Value"], pvol.inputs["Density"])

    emit_mul = nt.nodes.new("ShaderNodeMath"); emit_mul.operation = 'MULTIPLY'
    emit_mul.inputs[1].default_value = 1.55
    nt.links.new(m2.outputs["Value"], emit_mul.inputs[0])
    nt.links.new(col_ramp.outputs["Color"], pvol.inputs["Emission Color"])
    nt.links.new(emit_mul.outputs["Value"], pvol.inputs["Emission Strength"])

    nt.links.new(pvol.outputs["Volume"], out.inputs["Volume"])
    try:
        mat.cycles.emission_sampling = 'NONE'
    except Exception:
        pass
    return mat


def _make_starfield_world(scene):
    world = bpy.data.worlds.new("DeepCosmosWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")

    coord = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 155.0
    nt.links.new(coord.outputs["Generated"], vor.inputs["Vector"])

    star_ramp = nt.nodes.new("ShaderNodeValToRGB")
    sr = star_ramp.color_ramp
    sr.elements[0].position = 0.0; sr.elements[0].color = (1.0, 0.92, 0.82, 1.0)
    sr.elements[1].position = 0.035; sr.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    nt.links.new(vor.outputs["Distance"], star_ramp.inputs["Fac"])

    nt.links.new(star_ramp.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1.4
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    try:
        world.cycles.sampling_method = 'NONE'
    except Exception:
        pass


# ---------------------------------------------------------------------------
# Fast Scene Controller (Build Once, Update Per Frame in ~0.15s!)
# ---------------------------------------------------------------------------
class BlackHoleSceneController:
    def __init__(self, scene):
        self.scene = scene
        self.field = DiskCurlField(seed=77)
        self.cam_obj = None
        self.vdisk = None
        self.fil_obj = None
        self.fil_mesh = None
        self._build_base()

    def _build_base(self):
        scene = self.scene
        cam_pos, roll_deg = _compute_camera_pose(0.0)

        # 1. Camera
        cam_data = bpy.data.cameras.new("MainCamera")
        cam_data.lens = 40.0
        self.cam_obj = bpy.data.objects.new("MainCamera", cam_data)
        scene.collection.objects.link(self.cam_obj)
        self._apply_camera(cam_pos, roll_deg)
        scene.camera = self.cam_obj

        # 2. Pure obsidian Event Horizon sphere
        bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1.62, location=(0, 0, 0))
        eh = bpy.context.active_object
        eh.name = "EventHorizon"
        bpy.ops.object.shade_smooth()
        eh.data.materials.append(_make_event_horizon_material())
        eh.visible_shadow = False

        # 3. Seamless Gravitational Lensing shell
        bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=5.8, location=(0, 0, 0))
        lens = bpy.context.active_object
        lens.name = "GravitationalLens"
        bpy.ops.object.shade_smooth()
        lens.data.materials.append(_make_gravitational_lens_material())
        lens.visible_shadow = False
        lens.visible_diffuse = False
        lens.visible_glossy = False

        # 4. 3D Volumetric Accretion Disk (rotates seamlessly 0 -> 2*pi across the loop)
        bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=10.8, depth=0.95, location=(0, 0, 0))
        self.vdisk = bpy.context.active_object
        self.vdisk.name = "VolumetricAccretionDisk"
        self.vdisk.data.materials.append(_make_volumetric_disk_material())
        self.vdisk.visible_shadow = False

        # 5. Pre-allocate 3D Plasma Filaments mesh topology once (vertices + colors updated per frame!)
        verts, loop_colors, faces = _compute_filament_geometry(self.field, 0.0, cam_pos, seed=202)
        mesh = bpy.data.meshes.new("AccretionFilaments")
        mesh.vertices.add(len(verts))
        mesh.vertices.foreach_set("co", verts.ravel())
        nf = len(faces)
        mesh.loops.add(nf * 4)
        mesh.loops.foreach_set("vertex_index", faces.ravel().astype(np.int32))
        mesh.polygons.add(nf)
        mesh.polygons.foreach_set("loop_start", np.arange(0, nf * 4, 4, dtype=np.int32))
        mesh.polygons.foreach_set("loop_total", np.full(nf, 4, dtype=np.int32))
        ca = mesh.color_attributes.new(name="PlasmaData", type='FLOAT_COLOR', domain='CORNER')
        ca.data.foreach_set("color", loop_colors.ravel())
        mesh.update()

        self.fil_mesh = mesh
        self.fil_obj = bpy.data.objects.new("AccretionFilaments", mesh)
        scene.collection.objects.link(self.fil_obj)
        self.fil_obj.data.materials.append(_make_filament_material())
        self.fil_obj.visible_diffuse = False
        self.fil_obj.visible_glossy = False
        self.fil_obj.visible_shadow = False
        self.fil_obj.visible_volume_scatter = False

        _make_starfield_world(scene)

        # Cycles GPU-optimized emission/volume defaults (5x faster on RTX 3050 OptiX!)
        scene.cycles.use_light_tree = False
        scene.cycles.max_bounces = 4
        scene.cycles.diffuse_bounces = 0
        scene.cycles.glossy_bounces = 0
        scene.cycles.transmission_bounces = 3
        scene.cycles.volume_bounces = 0
        scene.cycles.transparent_max_bounces = 16
        scene.cycles.volume_step_rate = 5.5
        scene.cycles.volume_max_steps = 16
        scene.render.use_persistent_data = True

        # AgX Cinema Color Management
        try:
            scene.view_settings.view_transform = 'AgX'
            scene.view_settings.look = 'AgX - High Contrast'
        except Exception:
            scene.view_settings.view_transform = 'Filmic'
        scene.view_settings.exposure = 0.08

        # Clean Optical Fog Glow Compositor (Blender 4.x AND Blender 5.0-5.3+ compatible!)
        try:
            scene.render.compositor_device = 'CPU'
        except Exception:
            pass
        try:
            scene.render.use_compositing = True
        except Exception:
            pass

        if hasattr(scene, "compositing_node_group"):
            # Blender 5.0-5.3+ Compositor Node Group API
            cnt = bpy.data.node_groups.new("BlackHoleComp", "CompositorNodeTree")
            scene.compositing_node_group = cnt
            cnt.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
            rl = cnt.nodes.new("CompositorNodeRLayers")
            comp = cnt.nodes.new("NodeGroupOutput")
            rl_out = rl.outputs["Image"] if "Image" in rl.outputs else rl.outputs[0]
            comp_in = comp.inputs["Image"] if "Image" in comp.inputs else comp.inputs[0]
            try:
                glare = cnt.nodes.new("CompositorNodeGlare")
                for sock_name, val in (
                    ("Type", "Fog Glow"),
                    ("Quality", "High"),
                    ("Threshold", 1.9),
                    ("Size", 0.7),
                    ("Strength", 0.65),
                ):
                    if sock_name in glare.inputs:
                        try:
                            glare.inputs[sock_name].default_value = val
                        except Exception:
                            pass
                glare_in = glare.inputs["Image"] if "Image" in glare.inputs else glare.inputs[0]
                glare_out = glare.outputs["Image"] if "Image" in glare.outputs else glare.outputs[0]
                cnt.links.new(rl_out, glare_in)
                cnt.links.new(glare_out, comp_in)
            except Exception as e:
                print(f"[BlackHole] Compositor Glare fallback ({e}); linking clean AgX pass.")
                cnt.links.new(rl_out, comp_in)
        elif hasattr(scene, "node_tree"):
            # Blender 4.x Compositor API
            scene.use_nodes = True
            cnt = scene.node_tree
            cnt.nodes.clear()
            rl = cnt.nodes.new("CompositorNodeRLayers")
            glare = cnt.nodes.new("CompositorNodeGlare")
            glare.glare_type = 'FOG_GLOW'
            glare.quality = 'HIGH'
            glare.threshold = 1.9
            glare.size = 7
            glare.mix = -0.35
            comp = cnt.nodes.new("CompositorNodeComposite")
            cnt.links.new(rl.outputs["Image"], glare.inputs["Image"])
            cnt.links.new(glare.outputs["Image"], comp.inputs["Image"])

    def _apply_camera(self, cam_pos, roll_deg):
        self.cam_obj.location = tuple(cam_pos)
        look_dir = Vector((0.0, 0.0, 0.0)) - self.cam_obj.location
        rot_q = look_dir.to_track_quat('-Z', 'Y')
        self.cam_obj.rotation_euler = rot_q.to_euler()
        self.cam_obj.rotation_euler.rotate_axis('Z', math.radians(roll_deg))

    def update_frame(self, phase):
        """Fast in-place update for seamless animation at `phase` in [0, 1)."""
        phase = phase % 1.0
        cam_pos, roll_deg = _compute_camera_pose(phase)
        self._apply_camera(cam_pos, roll_deg)

        # Rotate volumetric accretion disk seamlessly 0 -> 2*pi
        self.vdisk.rotation_euler = (0.0, 0.0, TWO_PI * phase)

        # Update filament vertices & world-space Doppler colors in place
        verts, loop_colors, _ = _compute_filament_geometry(self.field, phase, cam_pos, seed=202)
        self.fil_mesh.vertices.foreach_set("co", verts.ravel())
        self.fil_mesh.color_attributes["PlasmaData"].data.foreach_set("color", loop_colors.ravel())
        self.fil_mesh.update()


def create_controller(scene):
    return BlackHoleSceneController(scene)
