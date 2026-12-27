"""
DJ Performance Engine v2 — Hands-Free Blender Studio Render Queue
Runs inside Blender's own bundled Python (zero extra Python/FFmpeg installs required!).

Features:
  - Auto-detects NVIDIA RTX 3050 (OPTIX / CUDA), falling back cleanly to CPU
  - Crash-proof Pause & Resume (skips already-rendered PNG frames)
  - Encodes NVDEC-ready 1080p H.264 MP4 via system FFmpeg or Blender's built-in H.264 encoder
  - Automatically writes assets/_compiled/<slug>/manifest.json and cleans up temp PNG frames

Usage (via render.bat or directly):
  blender --background --python blender_studio/render_queue.py -- --list
  blender --background --python blender_studio/render_queue.py -- blackhole
  blender --background --python blender_studio/render_queue.py -- blackhole --fps 60 --samples 32
  blender --background --python blender_studio/render_queue.py -- --all
"""

import os
import sys
import time
import json
import math
import shutil
import argparse
import importlib.util
import subprocess
import bpy

STUDIO_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(STUDIO_DIR)
SCENES_DIR = os.path.join(STUDIO_DIR, "scenes")
WORK_DIR = os.path.join(STUDIO_DIR, ".work")
COMPILED_DIR = os.path.join(REPO_ROOT, "assets", "_compiled")


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []

    p = argparse.ArgumentParser(description="DJ Performance Engine v2 — Blender Studio Render Queue")
    p.add_argument("scenes", nargs="*", help="Scene slug(s) to render (e.g. blackhole)")
    p.add_argument("--all", action="store_true", help="Render all available scenes")
    p.add_argument("--list", action="store_true", help="List available scenes and compiled status")
    p.add_argument("--fps", type=int, default=0, help="Override FPS (30 or 60; 0 = scene default)")
    p.add_argument("--res", choices=["1080p", "720p", "480p"], default="1080p", help="Output resolution (default: 1080p)")
    p.add_argument("--samples", type=int, default=0, help="Override Cycles samples (0 = scene default)")
    p.add_argument("--preview-still", action="store_true", help="Render only Frame 0 as a fast still preview")
    p.add_argument("--frames-override", type=int, default=0, help="Override total frames (for quick smoke tests)")
    p.add_argument("--cpu", action="store_true", help="Force CPU rendering instead of GPU OptiX/CUDA")
    p.add_argument("--keep-frames", action="store_true", help="Keep temporary PNG frames after MP4 encoding")
    p.add_argument("--force", action="store_true", help="Re-render from scratch even if frames/MP4 already exist")
    return p.parse_args(argv)


def discover_scenes():
    found = {}
    if not os.path.isdir(SCENES_DIR):
        return found
    for fn in sorted(os.listdir(SCENES_DIR)):
        if not fn.endswith(".py") or fn.startswith("_"):
            continue
        slug = os.path.splitext(fn)[0]
        found[slug] = os.path.join(SCENES_DIR, fn)
    return found


def load_scene_module(slug, path):
    spec = importlib.util.spec_from_file_location(f"blender_studio_scene_{slug}", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def configure_cycles_device(scene, force_cpu=False):
    scene.render.engine = 'CYCLES'
    if force_cpu:
        scene.cycles.device = 'CPU'
        return "CPU (forced)"

    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
    except Exception:
        scene.cycles.device = 'CPU'
        return "CPU (Cycles prefs unavailable)"

    for backend in ('OPTIX', 'CUDA', 'HIP', 'METAL'):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            gpu_devices = [d for d in prefs.devices if d.type == backend]
            if gpu_devices:
                for d in prefs.devices:
                    d.use = (d.type == backend)
                scene.cycles.device = 'GPU'
                names = ", ".join(d.name for d in gpu_devices)
                return f"GPU [{backend}]: {names}"
        except Exception:
            continue

    scene.cycles.device = 'CPU'
    return "CPU (no supported GPU found)"


def encode_mp4_system_ffmpeg(frames_dir, out_mp4, fps):
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        return False

    pattern = os.path.join(frames_dir, "frame_%04d.png")
    cmd = [
        ffmpeg_bin,
        "-y",
        "-hide_banner",
        "-loglevel", "warning",
        "-framerate", str(fps),
        "-start_number", "0",
        "-i", pattern,
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-profile:v", "high",
        "-level", "4.2",
        "-crf", "18",
        "-preset", "medium",
        "-movflags", "+faststart",
        "-an",
        out_mp4,
    ]
    print(f"[Encode] Using system FFmpeg -> {out_mp4}")
    res = subprocess.run(cmd, check=False)
    return res.returncode == 0 and os.path.isfile(out_mp4) and os.path.getsize(out_mp4) > 1024


def encode_mp4_blender_vse(frames_dir, total_frames, out_mp4, res_x, res_y, fps):
    """Fallback H.264 encoder using Blender's built-in FFmpeg/VSE (zero external tools needed!)."""
    print(f"[Encode] Using Blender built-in H.264 encoder -> {out_mp4}")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    vse_scene = bpy.context.scene
    vse_scene.render.resolution_x = res_x
    vse_scene.render.resolution_y = res_y
    vse_scene.render.resolution_percentage = 100
    vse_scene.render.fps = fps
    vse_scene.render.fps_base = 1.0
    vse_scene.frame_start = 1
    vse_scene.frame_end = total_frames

    # Linear/standard pass-through so already-AgX PNGs are NOT double tone-mapped!
    try:
        vse_scene.view_settings.view_transform = 'Standard'
        vse_scene.view_settings.look = 'None'
    except Exception:
        pass

    if not vse_scene.sequence_editor:
        vse_scene.sequence_editor_create()
    seq_ed = vse_scene.sequence_editor
    strips = seq_ed.strips if hasattr(seq_ed, "strips") else seq_ed.sequences
    first_frame = os.path.join(frames_dir, "frame_0000.png")
    strip = strips.new_image(
        name="RenderedFrames",
        filepath=first_frame,
        channel=1,
        frame_start=1,
    )
    for i in range(1, total_frames):
        strip.elements.append(f"frame_{i:04d}.png")

    if hasattr(vse_scene.render.image_settings, "media_type"):
        vse_scene.render.image_settings.media_type = 'VIDEO'
    else:
        vse_scene.render.image_settings.file_format = 'FFMPEG'
    vse_scene.render.image_settings.color_mode = 'RGB'
    vse_scene.render.ffmpeg.format = 'MPEG4'
    vse_scene.render.ffmpeg.codec = 'H264'
    vse_scene.render.ffmpeg.constant_rate_factor = 'HIGH'
    vse_scene.render.ffmpeg.ffmpeg_preset = 'GOOD'
    vse_scene.render.ffmpeg.gopsize = max(12, fps)
    vse_scene.render.ffmpeg.audio_codec = 'NONE'
    vse_scene.render.use_file_extension = False
    vse_scene.render.filepath = out_mp4

    bpy.ops.render.render(animation=True)
    return os.path.isfile(out_mp4) and os.path.getsize(out_mp4) > 1024


def write_compiled_manifest(meta, out_dir, res_x, res_y, fps, total_frames):
    duration = round(total_frames / float(fps), 4)
    manifest = {
        "schemaVersion": "2.0",
        "status": "verified",
        "runtimeMode": "video_loop",
        "archetype": "video_loop",
        "assetName": meta.get("title", meta["slug"]),
        "sourceAsset": meta.get("sourceAsset", f"{meta['slug']}.png"),
        "badge": meta.get("badge", "3D CYCLES LOOP"),
        "defaultFraming": meta.get("defaultFraming", "world"),
        "video": {
            "src": "loop.mp4",
            "width": res_x,
            "height": res_y,
            "aspect": round(res_x / float(res_y), 5),
            "fps": fps,
            "frames": total_frames,
            "durationSec": duration,
            "nativeBpm": float(meta.get("nativeBpm", 128.0)),
            "bars": int(meta.get("bars", 4)),
            "seamless": True,
            "codec": "h264",
        },
        "engineMotion": meta.get("engineMotion", {
            "meshScaleGain": 0.0,
            "camKickGain": 0.0,
            "floatGain": 0.0,
            "meshWaveScale": 0.0,
            "lockCamera": True,
        }),
        "params": meta.get("params", {}),
        "variations": meta.get("variations", []),
        "generatedBy": "DJ-Performance-Engine-v2/blender_studio",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
    manifest_path = os.path.join(out_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    return manifest_path


def fmt_eta(seconds):
    s = max(0, int(round(seconds)))
    m, sec = divmod(s, 60)
    h, m = divmod(m, 60)
    if h > 0:
        return f"{h}h {m:02d}m {sec:02d}s"
    return f"{m}m {sec:02d}s"


def render_scene(slug, scene_path, args):
    mod = load_scene_module(slug, scene_path)
    meta = mod.SCENE_META

    res_map = {"1080p": (1920, 1080), "720p": (1280, 720), "480p": (854, 480)}
    res_x, res_y = res_map[args.res]
    fps = args.fps if args.fps > 0 else int(meta.get("defaultFps", 30))
    samples = args.samples if args.samples > 0 else int(meta.get("defaultSamples", 28))
    duration_sec = float(meta.get("durationSec", 7.5))
    total_frames = args.frames_override if args.frames_override > 0 else int(round(duration_sec * fps))

    work_scene_dir = os.path.join(WORK_DIR, slug)
    frames_dir = os.path.join(work_scene_dir, "frames")
    out_dir = os.path.join(COMPILED_DIR, slug)
    out_mp4 = os.path.join(out_dir, "loop.mp4")

    os.makedirs(frames_dir, exist_ok=True)
    os.makedirs(out_dir, exist_ok=True)

    if args.force and not args.preview_still:
        shutil.rmtree(frames_dir, ignore_errors=True)
        os.makedirs(frames_dir, exist_ok=True)
    elif not args.preview_still:
        meta_file = os.path.join(work_scene_dir, ".job_meta.json")
        sig = {"res_x": res_x, "res_y": res_y, "fps": fps, "total_frames": total_frames}
        prev_sig = None
        if os.path.isfile(meta_file):
            try:
                with open(meta_file, "r", encoding="utf-8") as mf:
                    prev_sig = json.load(mf)
            except Exception:
                prev_sig = None
        if prev_sig != sig:
            shutil.rmtree(frames_dir, ignore_errors=True)
            os.makedirs(frames_dir, exist_ok=True)
            with open(meta_file, "w", encoding="utf-8") as mf:
                json.dump(sig, mf)

    # Clean factory scene & build controller once
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    device_desc = configure_cycles_device(scene, force_cpu=args.cpu)
    controller = mod.create_controller(scene)

    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.035
    scene.render.use_persistent_data = True
    denoise_desc = "None"
    try:
        scene.cycles.use_denoising = True
        if scene.cycles.device == 'GPU' and 'OPTIX' in device_desc:
            try:
                scene.cycles.denoiser = 'OPTIX'
                denoise_desc = "OptiX GPU"
            except Exception:
                scene.cycles.denoiser = 'OPENIMAGEDENOISE'
                if hasattr(scene.cycles, 'denoising_use_gpu'):
                    scene.cycles.denoising_use_gpu = True
                denoise_desc = "OpenImageDenoise (GPU)"
        else:
            scene.cycles.denoiser = 'OPENIMAGEDENOISE'
            denoise_desc = "OpenImageDenoise"
    except Exception:
        scene.cycles.use_denoising = False

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    if hasattr(scene.render.image_settings, "media_type"):
        scene.render.image_settings.media_type = 'IMAGE'
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'

    print("=" * 72)
    print(f"  SCENE   : {meta.get('title', slug)} ({slug})")
    print(f"  DEVICE  : {device_desc}")
    print(f"  FORMAT  : {res_x}x{res_y} @ {fps} FPS | {total_frames} frames ({duration_sec:.2f}s / {meta.get('nativeBpm', 128)} BPM)")
    print(f"  QUALITY : Cycles {samples} samples + {denoise_desc} + AgX")
    print("=" * 72)

    if args.preview_still:
        preview_out = os.path.join(work_scene_dir, "preview.png")
        controller.update_frame(0.0)
        scene.render.filepath = preview_out
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"[{slug}] Preview still saved -> {preview_out} ({time.time() - t0:.1f}s)")
        return True

    # Count already rendered frames (Safe Resume!)
    existing = sum(
        1 for i in range(total_frames)
        if os.path.isfile(os.path.join(frames_dir, f"frame_{i:04d}.png"))
        and os.path.getsize(os.path.join(frames_dir, f"frame_{i:04d}.png")) > 2048
    )
    if existing > 0:
        print(f"[{slug}] Resuming render: {existing}/{total_frames} frames already complete.")

    rendered_now = 0
    render_time_sum = 0.0
    job_t0 = time.time()

    for idx in range(total_frames):
        frame_path = os.path.join(frames_dir, f"frame_{idx:04d}.png")
        if os.path.isfile(frame_path) and os.path.getsize(frame_path) > 2048:
            continue

        phase = idx / float(total_frames)
        t_f0 = time.time()
        controller.update_frame(phase)
        scene.render.filepath = frame_path
        bpy.ops.render.render(write_still=True)
        dt_frame = time.time() - t_f0

        rendered_now += 1
        render_time_sum += dt_frame
        avg_s = render_time_sum / rendered_now
        remaining = total_frames - (idx + 1)
        pct = ((idx + 1) / float(total_frames)) * 100.0
        print(f"[{slug}] Frame {idx + 1:03d}/{total_frames} ({pct:5.1f}%) | {dt_frame:.1f}s | ETA {fmt_eta(remaining * avg_s)}", flush=True)

    # Encode MP4 (prefer system FFmpeg, fallback to Blender built-in VSE H.264!)
    ok = encode_mp4_system_ffmpeg(frames_dir, out_mp4, fps)
    if not ok:
        ok = encode_mp4_blender_vse(frames_dir, total_frames, out_mp4, res_x, res_y, fps)
    if not ok:
        raise RuntimeError(f"Failed to encode {out_mp4}")

    manifest_path = write_compiled_manifest(meta, out_dir, res_x, res_y, fps, total_frames)
    size_mb = os.path.getsize(out_mp4) / (1024.0 * 1024.0)

    if not args.keep_frames:
        shutil.rmtree(frames_dir, ignore_errors=True)
        print(f"[{slug}] Cleaned up temporary PNG frames.")

    print("=" * 72)
    print(f"  DONE! {slug} compiled in {fmt_eta(time.time() - job_t0)}")
    print(f"  VIDEO    : {out_mp4} ({size_mb:.2f} MB)")
    print(f"  MANIFEST : {manifest_path}")
    print("  Launch serve.py and select this visual in DJ-Performance-Engine-v2!")
    print("=" * 72)
    return True


def main():
    args = parse_args()
    scenes = discover_scenes()

    if args.list or (not args.all and not args.scenes):
        print("\nAvailable Blender Studio Scenes:")
        print("-" * 64)
        for slug, path in scenes.items():
            mp4 = os.path.join(COMPILED_DIR, slug, "loop.mp4")
            status = f"COMPILED ({os.path.getsize(mp4)/(1024*1024):.1f} MB)" if os.path.isfile(mp4) else "Not rendered yet"
            print(f"  {slug:<18} | {status}")
        print("-" * 64)
        print("Usage: render.bat blackhole   (or: render.bat --all)\n")
        return

    targets = list(scenes.keys()) if args.all else args.scenes
    for slug in targets:
        if slug not in scenes:
            print(f"[ERROR] Unknown scene '{slug}'. Available: {', '.join(scenes.keys())}")
            sys.exit(1)
        render_scene(slug, scenes[slug], args)


if __name__ == "__main__":
    main()
