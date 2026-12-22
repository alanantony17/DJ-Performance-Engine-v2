/**
 * DJ Performance Engine v2 — Pre-Compiled Context-Aware Archetype Kernels
 *
 * Compiled ONCE at boot while #start-overlay is shown -> 0.0 ms shader-compile
 * stutter when switching visuals live on Beat 1 of a drop!
 *
 * Included Kernels:
 *  - legacy               : Original Sacred Totem UV rotation & bass scale
 *  - architectural_tunnel : Seamless dual-phase logarithmic vault dive, 3D depth
 *                           parallax tilt, gold filigree beat waves, cobalt rib
 *                           melodic glow & central oculus heartbeat bloom (Taj Mahal, Skyline)
 *  - radial_mechanism     : Multi-zone counter-rotating rings + upright center lock
 *                           + localized emissive core/flame pulse (Diya, Wheel, Peacock)
 *  - fluid_advection      : Valve dual-phase flow-map liquid motion + metallic ridge sheen
 */

import { VJ_VERTEX_SHADER, buildShelledFragmentShader } from './vj-shell.js';

// =========================================================================
// KERNEL 0: LEGACY UNIVERSAL TOTEM (100% Backward Compatible Fallback)
// =========================================================================
const KERNEL_LEGACY = `
  vec4 evaluateAsset(vec2 isoUv, float r, float angle, vec2 baseUv) {
    vec2 rotP = isoUv;
    if (uFramingMode == 0 || uFramingMode == 1) {
      rotP = vjRot2D(uUvRotation) * isoUv;
    }
    float uvScale = 1.0 + (uMid * 0.12);
    vec2 finalUv = rotP * uvScale + 0.5;
    return vjSampleAlbedo(finalUv);
  }
`;

// =========================================================================
// KERNEL 1: ARCHITECTURAL TUNNEL (Flagship: Taj Mahal, Skyline, Vaults)
//
// Parameter Packing:
//   uParams0 = (vanishingX, vanishingY, tunnelZoomSpeed, tunnelZoomAudioGain)
//   uParams1 = (tunnelScaleSpan, parallaxStrength, baseRotationGain, goldWaveFreq)
//   uParams2 = (goldEmissiveGain, cobaltEmissiveGain, oculusBloomGain, twistGain)
//   uAccentA = Gold / Primary Emissive RGB (e.g. molten gold 1.0, 0.78, 0.26)
//   uAccentB = Cobalt / Secondary Emissive RGB (e.g. sapphire 0.22, 0.58, 1.0)
//
// Control Map Channels (uTexControl):
//   R = Vault Depth (0.0 deep oculus -> 1.0 near foreground arches)
//   G = Primary Filigree / Edge Emissive Mask (Gold Leaf)
//   B = Secondary Mask: [0.0..0.55] = Cobalt Arch Ribs, [0.78..1.0] = Central Oculus
//   A = Motion / Parallax Weight (0.0 locked center -> 1.0 vault walls)
// =========================================================================
const KERNEL_ARCHITECTURAL_TUNNEL = `
  // Helper: evaluate a single zoomed vault layer with rigid architectural rotation,
  // 3D depth parallax tilt, and dual-band emissive gold/cobalt/oculus lighting
  vec4 evalVaultLayer(vec2 p, vec2 vp, float zoomScale, float rigidRot, float boundedTwist, float wavePhase, float kickWavePulse) {
    // 1. Scale around exact vanishing point; rigidRot keeps marble arches razor-straight!
    vec2 q = p * zoomScale;
    float qr = length(q);
    float totalRot = rigidRot + boundedTwist * smoothstep(0.10, 0.48, qr);
    q = vjRot2D(totalRot) * q;

    vec2 uv0 = q + vp;

    // 2. First control lookup for 3D depth parallax (Joystick + gentle architectural sway)
    vec4 ctrl0 = texture2D(uTexControl, uv0);
    float depth = mix(clamp(qr * 1.8, 0.0, 1.0), ctrl0.r, uHasControl);
    float motionW = mix(1.0, ctrl0.a, uHasControl);

    // Organic floating camera look-around + live AKAI Joystick 3D depth tilt
    float parallaxAmt = uParams1.y * (0.65 + (uSpread - 1.8) * 0.35);
    vec2 sway = vec2(sin(uTime * 0.42), cos(uTime * 0.34)) * 0.09;
    vec2 lookVec = (uJoystick * 1.35 + sway);
    // Near foreground arches shift opposite to deep oculus for true 3D depth perception
    vec2 parallaxOffset = lookVec * (depth - 0.35) * parallaxAmt * motionW;
    vec2 finalUv = uv0 + parallaxOffset;

    // 3. Sample native artwork & control map at parallax-corrected UV
    vec4 tex = vjSampleAlbedo(finalUv);
    vec4 ctrl = texture2D(uTexControl, finalUv);

    float goldMask = ctrl.g * uHasControl;
    // Unpack Blue dual-band: Cobalt ribs live in [0.06..0.58], Central Oculus lives in [0.75..1.0]
    float cobaltMask = smoothstep(0.06, 0.42, ctrl.b) * (1.0 - smoothstep(0.60, 0.72, ctrl.b)) * uHasControl;
    float oculusMask = smoothstep(0.75, 0.96, ctrl.b) * uHasControl;

    vec3 col = tex.rgb;

    // 4. Beat-Synced Molten Gold Filigree Energy Waves (sweeping outward from oculus!)
    float goldWaveFreq = max(3.0, uParams1.w * (0.75 + (uSpread - 1.8) * 0.22));
    float radialWave = 0.5 + 0.5 * sin(depth * goldWaveFreq * 3.14159 - wavePhase * 6.28318);
    float sharpCrest = pow(radialWave, 2.2);
    float goldEnergy = (0.28 + sharpCrest * 1.05 + kickWavePulse * 0.95) * (0.45 + uBass * 0.85 + uDrop * 0.55);
    float goldGain = uParams2.x * (0.45 + uReactivity * 0.38);
    col += uAccentA * goldMask * goldEnergy * goldGain * tex.a;

    // Subtle specular shimmer along gold filigree driven by highs & melody
    float sparkle = pow(0.5 + 0.5 * sin(atan(q.y, q.x) * 8.0 + depth * 18.0 - uTime * 3.5), 3.0);
    col += vec3(1.0, 0.92, 0.65) * goldMask * sparkle * (uHigh * 0.55 + uMelody * 0.32) * tex.a;

    // 5. Electric Sapphire Luminescence on Cobalt Arch Ribs (driven by melody, mids & snares!)
    float cobaltWave = 0.5 + 0.5 * sin(depth * (goldWaveFreq * 0.65) * 3.14159 + wavePhase * 3.14159);
    float cobaltEnergy = (0.24 + cobaltWave * 0.75) * (0.35 + uMelody * 1.05 + uMid * 0.75 + uHigh * 0.65);
    float cobaltGain = uParams2.y * (0.45 + uReactivity * 0.38);
    col += uAccentB * cobaltMask * cobaltEnergy * cobaltGain * tex.a;

    // 6. Central Radiant Oculus Heartbeat Bloom (sub-bass skylight breathing)
    float oculusPulse = (0.35 + uBass * 1.15 + uDrop * 0.60) * uParams2.z;
    vec3 oculusTint = mix(vec3(1.0, 0.97, 0.90), uAccentA * 1.25, 0.32);
    col += oculusTint * oculusMask * oculusPulse * 0.65;

    // Subtle warm oculus backlight kissing the inner marble tiers on kicks
    float innerWarmth = (1.0 - smoothstep(0.04, 0.42, depth)) * (uBass * 0.20 + uDrop * 0.14);
    col += uAccentA * innerWarmth * tex.a * 0.32;

    return vec4(col, tex.a);
  }

  vec4 evaluateAsset(vec2 isoUv, float r, float angle, vec2 baseUv) {
    vec2 vp = uParams0.xy;
    float zoomSpeed = uParams0.z;
    float zoomAudioGain = uParams0.w;
    float scaleSpan = clamp(uParams1.x, 1.25, 1.85);
    float rotGain = uParams1.z;
    float twistGain = uParams2.w;

    // Fit square Taj Mahal vault cleanly in 16:9 widescreen (0.72 shows full scalloped arches)
    float frameScale = (uFramingMode == 0) ? 0.72 : 0.96;
    vec2 p = isoUv * frameScale;

    float kickPulse = clamp(uKickRings[0].y + uKickRings[1].y * 0.7, 0.0, 1.5);
    float wavePhase = uBeatTime * 0.50;

    // Uniform rigid dome rotation (slow, regal, architectural) + tiny bounded kick torque
    float rigidRot = uUvRotation * rotGain;
    float boundedTwist = sin(uBeatPhase * 6.28318) * (uBass * twistGain * (0.25 + uDrop * 0.45));

    // Mode A: Meditative Sacred Breath (zoomSpeed near 0 -> single ultra-crisp vault breathing!)
    if (zoomSpeed < 0.01) {
      float breath = 1.0 - sin(uBeatTime * 1.57079) * (0.045 + uBass * 0.055) - uBass * zoomAudioGain * 0.08;
      vec4 single = evalVaultLayer(p, vp, breath, rigidRot, 0.0, wavePhase, kickPulse);
      // Warm 8-fold skylight rays radiating out of central oculus on beats
      float rayAng = atan(p.y, p.x) - rigidRot;
      float rays = pow(0.5 + 0.5 * cos(rayAng * 8.0), 3.0);
      float rayEnv = exp(-length(p) * 4.8) * (0.14 + uBass * 0.34 + uDrop * 0.22);
      single.rgb += mix(vec3(1.0, 0.94, 0.80), uAccentA, 0.42) * rays * rayEnv * single.a;
      return single;
    }

    // Mode B: Seamless Infinite Dual-Phase Logarithmic Cathedral Dive!
    // Aligned to the Mughal vault's concentric tier ratio (~1.58) so arches stay crisp & recognizable!
    float effSpeed = zoomSpeed * (0.45 + uMotionSpeed * 0.55) * (1.0 + uDrop * 0.40);
    float flowPhase = uBeatTime * effSpeed * 0.22 + uBass * zoomAudioGain * 0.03;

    float phaseA = fract(flowPhase);
    float phaseB = fract(flowPhase + 0.5);

    float logSpan = log2(scaleSpan);
    float scaleA = exp2(mix(logSpan * 0.55, -logSpan * 0.55, phaseA));
    float scaleB = exp2(mix(logSpan * 0.55, -logSpan * 0.55, phaseB));

    // Smooth raised-cosine crossfade window (weightA + weightB == 1.0 everywhere)
    float weightA = 0.5 - 0.5 * cos(phaseA * 6.2831853);
    float weightB = 1.0 - weightA;

    float bassZoom = 1.0 - uBass * (0.035 + uDrop * 0.045);

    vec4 layerA = evalVaultLayer(p, vp, scaleA * bassZoom, rigidRot, boundedTwist, wavePhase, kickPulse);
    vec4 layerB = evalVaultLayer(p, vp, scaleB * bassZoom, rigidRot, boundedTwist, wavePhase, kickPulse);

    // Premultiplied alpha blend prevents dark fringes across Taj Mahal's transparent arch cutouts
    vec3 blendedRgb = layerA.rgb * layerA.a * weightA + layerB.rgb * layerB.a * weightB;
    float blendedA = clamp(layerA.a * weightA + layerB.a * weightB, 0.0, 1.0);
    vec3 outRgb = (blendedA > 0.002) ? (blendedRgb / blendedA) : vec3(0.0);

    // Keep central skylight crisp and luminous through the crossfade
    float centerDist = length(p);
    float oculusAnchor = exp(-centerDist * centerDist * 300.0) * (0.40 + uBass * 0.60 + uDrop * 0.35) * uParams2.z;
    outRgb += mix(vec3(1.0, 0.97, 0.92), uAccentA, 0.25) * oculusAnchor;

    return vec4(outRgb, blendedA);
  }
`;

// =========================================================================
// KERNEL 2: RADIAL MECHANISM (Ready for Diya, Wheel, Peacock, Mandalas)
//   uParams0 = (zoneR1, zoneR2, zoneR3, centerLockWeight)
//   uParams1 = (speed0, speed1, speed2, speed3)
//   uParams2 = (emissiveGain, breathGain, kickTorqueGain, sparkleGain)
// =========================================================================
const KERNEL_RADIAL_MECHANISM = `
  vec4 evaluateAsset(vec2 isoUv, float r, float angle, vec2 baseUv) {
    float r1 = uParams0.x;
    float r2 = uParams0.y;
    float r3 = uParams0.z;

    // Smooth concentric ring weights (0 = core, 1 = inner ring, 2 = mid ring, 3 = outer ring)
    float w1 = smoothstep(r1 - 0.03, r1 + 0.03, r);
    float w2 = smoothstep(r2 - 0.03, r2 + 0.03, r);
    float w3 = smoothstep(r3 - 0.03, r3 + 0.03, r);

    float zoneSpeed = mix(uParams1.x, uParams1.y, w1);
    zoneSpeed = mix(zoneSpeed, uParams1.z, w2);
    zoneSpeed = mix(zoneSpeed, uParams1.w, w3);

    float rotAmt = uUvRotation * zoneSpeed + sin(uBeatPhase * 6.28318) * uBass * uParams2.z * w1;
    vec2 p = vjRot2D(rotAmt) * isoUv;
    float breath = 1.0 - uBass * uParams2.y * (0.4 + uDrop * 0.7);
    vec2 finalUv = p * breath + 0.5;

    vec4 tex = vjSampleAlbedo(finalUv);
    vec4 ctrl = texture2D(uTexControl, finalUv);
    float emissive = ctrl.g * uHasControl;
    float pulse = (0.35 + uMelody * 0.95 + uBass * 0.65) * uParams2.x;
    vec3 col = tex.rgb + uAccentA * emissive * pulse * tex.a;

    return vec4(col, tex.a);
  }
`;

// =========================================================================
// KERNEL 3: FLUID ADVECTION (Ready for Ferro Fluid, Slime, Fluid Ink)
//   uParams0 = (flowSpeed, flowStrength, chromaticSplit, ridgeGlowGain)
// =========================================================================
const KERNEL_FLUID_ADVECTION = `
  vec4 evaluateAsset(vec2 isoUv, float r, float angle, vec2 baseUv) {
    vec2 uv = isoUv + 0.5;
    vec4 flowTex = texture2D(uTexFlow, uv);
    vec2 flowDir = mix(vec2(-isoUv.y, isoUv.x), (flowTex.rg * 2.0 - 1.0), uHasFlow);

    float speed = max(0.05, uParams0.x) * (0.45 + uMotionSpeed * 0.55);
    float strength = max(0.01, uParams0.y) * (0.7 + uBass * 0.9 + uDrop * 0.5);
    float t = uBeatTime * speed * 0.35;

    float phase0 = fract(t);
    float phase1 = fract(t + 0.5);
    float blend = abs(2.0 * phase0 - 1.0);

    vec2 uv0 = uv - flowDir * (phase0 - 0.5) * strength;
    vec2 uv1 = uv - flowDir * (phase1 - 0.5) * strength;

    vec4 c0 = vjSampleAlbedo(uv0);
    vec4 c1 = vjSampleAlbedo(uv1);
    vec4 tex = mix(c0, c1, blend);

    vec4 ctrl = texture2D(uTexControl, mix(uv0, uv1, blend));
    float ridge = ctrl.g * uHasControl;
    vec3 sheen = mix(uAccentA, uAccentB, 0.5 + 0.5 * sin(uTime * 2.0 + r * 8.0));
    tex.rgb += sheen * ridge * (0.3 + uHigh * 1.1 + uBass * 0.6) * uParams0.w * tex.a;

    return tex;
  }
`;

// =========================================================================
// KERNEL 4: FERRO MAGNETIC (Liquid Chrome Sculpture — Ferrofluid)
//   Pure physical motion & studio relighting — ZERO double-exposure ghosting,
//   ZERO tacky neon paint, ZERO fast screensaver spinning!
//
//   Control Map (uTexControl):
//     R = 3D Liquid Surface Height, G = Magnetic Spike Crown Mask,
//     B = Central Web Cavity Mask,  A = Liquid Body Mask (0.0 = obsidian void)
//   Flow Map (uTexFlow):
//     RG = Smooth 3D Outward Surface Normal (nx, ny), B = nz, A = spatial phase
//
//   uParams0 = (spikeBristleAmp, cavityPulseAmp, viscousDriftAmp, viscousBeatsPerCycle)
//   uParams1 = (specularStrength, iridescenceStrength, lightOrbitBeats, parallaxStrength)
//   uParams2 = (blackFloorClamp, 0, 0, 0)
// =========================================================================
const KERNEL_FERRO_MAGNETIC = `
  vec4 evaluateAsset(vec2 isoUv, float r, float angle, vec2 baseUv) {
    // Frame 1024x1024 sculpture cleanly inside 16:9 widescreen without cropping the oval rings
    float frameScale = (uFramingMode == 0) ? 0.78 : 0.96;
    vec2 p = isoUv * frameScale;
    vec2 uv0 = p + 0.5;

    // 1. Sample initial physical maps (height, spikes, cavity, fluid body, 3D outward normals)
    vec4 ctrl0 = texture2D(uTexControl, uv0);
    vec4 flow0 = texture2D(uTexFlow, uv0);

    float height0 = mix(0.5, ctrl0.r, uHasControl);
    float spike0  = ctrl0.g * uHasControl;
    float cavity0 = ctrl0.b * uHasControl;
    float body0   = mix(1.0, ctrl0.a, uHasControl);
    float phase0  = flow0.a;

    // Decode 3D surface normal (outward XY points from liquid crest into black void)
    vec3 N0 = normalize(vec3(
      (flow0.r * 2.0 - 1.0),
      (flow0.g * 2.0 - 1.0),
      max(0.18, flow0.b * 2.0 - 1.0)
    ));
    vec2 outNormal = N0.xy;

    // 2. Music-Driven Electromagnet Force Envelopes (100% locked to live audio / 128 BPM!)
    // Fast attack on Beat 1-2-3-4 -> heavy viscous mercury settle between beats
    float beatSnap = pow(max(0.0, 1.0 - uBeatPhase), 3.0);
    float kickRaw = clamp(uBass * 0.65 + uKickLevel * 0.50, 0.0, 1.35);
    // When audio is quiet (breakdown), magnetic force eases down cleanly to still liquid tension
    float magPulse = kickRaw * (0.45 + 0.55 * beatSnap) * (0.55 + uReactivity * 0.30);
    // Subtle heavy bar-downbeat emphasis (Beat 1 feels slightly deeper than Beats 2-4)
    float downbeatBoost = (uBeatIndex < 0.5) ? 1.18 : 1.0;
    float magForce = magPulse * downbeatBoost * (0.75 + uDrop * 0.45);

    // 3. Physical Deformations (Single ultra-crisp sample — ZERO ghosting!)
    float spikeAmp   = uParams0.x * (0.70 + (uSpread - 1.8) * 0.25);
    float cavityAmp  = uParams0.y;
    float viscousAmp = uParams0.z;
    float viscousPeriod = max(1.0, uParams0.w);

    // A) Magnetic Spike Bristling:
    //    Pulling UV along -outNormal physically extends every spiky tooth OUTWARD into the black void!
    vec2 spikeDisp = -outNormal * (spike0 * spikeAmp * magForce);

    // B) Central Magnetic Web Elastic Recoil:
    //    Core spiderweb cavity expands outward on kicks and snaps elastically back
    float pLen = length(p);
    vec2 radialDir = (pLen > 0.0005) ? (p / pLen) : vec2(0.0);
    vec2 cavityDisp = -radialDir * (cavity0 * cavityAmp * magForce * smoothstep(0.015, 0.14, pLen));

    // C) Slow Viscous Liquid-Mercury Breathing (1 full cycle every 4-8 beats — heavy, never jittery!)
    float slowWave = sin((uBeatTime / viscousPeriod) * 6.2831853 + phase0 * 6.2831853);
    float melodyBreath = 0.30 + uMelody * 0.65 + uMid * 0.40;
    // Tangent vector perpendicular to normal lets thick mercury glide subtly along the chrome arms
    vec2 tangentDir = vec2(-outNormal.y, outNormal.x);
    vec2 viscousDisp = (tangentDir * slowWave + outNormal * (slowWave * 0.35)) * (viscousAmp * body0 * melodyBreath);

    // D) Subtle 3D Relief Parallax Tilt from AKAI Joystick
    vec2 parallaxDisp = uJoystick * (height0 * uParams1.w * body0);

    vec2 finalUv = clamp(uv0 + spikeDisp + cavityDisp + viscousDisp + parallaxDisp, 0.001, 0.999);

    // 4. Sample Crisp Native Artwork + Displaced 3D Normal & Masks
    vec4 tex = vjSampleAlbedo(finalUv);
    vec4 ctrl = texture2D(uTexControl, finalUv);
    vec4 flow = texture2D(uTexFlow, finalUv);

    float bodyMask = mix(1.0, ctrl.a, uHasControl);
    float spikeMask = ctrl.g * uHasControl;
    vec3 N = normalize(vec3(
      (flow.r * 2.0 - 1.0),
      (flow.g * 2.0 - 1.0),
      max(0.20, flow.b * 2.0 - 1.0)
    ));
    vec3 V = vec3(0.0, 0.0, 1.0);

    // 5. Realistic 3D Liquid-Mercury Studio Relighting (Blinn-Phong + Subtle Oil-Slick Fresnel)
    float orbitBeats = max(2.0, uParams1.z);
    float lightAngle = (uBeatTime / orbitBeats) * 6.2831853 * (0.55 + uMotionSpeed * 0.30);
    vec3 L1 = normalize(vec3(cos(lightAngle) * 0.78, sin(lightAngle) * 0.62, 0.72));
    vec3 H1 = normalize(L1 + V);
    float spec1 = pow(max(0.0, dot(N, H1)), 26.0);

    // Secondary opposing rim light responds crisply to hi-hats / snares & kick onset
    vec3 L2 = normalize(vec3(-cos(lightAngle * 0.5) * 0.85, -sin(lightAngle * 0.5) * 0.65, 0.55));
    vec3 H2 = normalize(L2 + V);
    float spec2 = pow(max(0.0, dot(N, H2)), 18.0) * (0.25 + uHigh * 0.90 + beatSnap * kickRaw * 0.60);

    // Grazing Fresnel rim along curved chrome edges
    float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.8);

    // Natural thin-film oil-slick metallic tint (restrained & authentic to the artwork's chrome!)
    float filmPhase = dot(N, L1) * 3.8 + uBeatTime * 0.25;
    vec3 oilTint = 0.76 + 0.24 * cos(filmPhase + vec3(0.0, 2.094, 4.188));
    vec3 chromeTint = mix(vec3(0.96, 0.98, 1.0), oilTint, clamp(uParams1.y, 0.0, 0.65));

    float specStr = uParams1.x * (0.55 + uReactivity * 0.30);
    float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    // Restrict relighting strictly to actual metallic fluid surfaces (obsidian void stays pure #000000!)
    float metalSurface = bodyMask * smoothstep(0.03, 0.22, lum + spikeMask * 0.25);

    vec3 col = tex.rgb;
    // Deep, sculptural liquid contrast on kicks (darkens shadows slightly while bright ridges gleam)
    col *= (1.0 - 0.10 * magForce * (1.0 - smoothstep(0.15, 0.65, lum)));
    // Add crisp silver-chrome specular glide + rim catchlight
    col += chromeTint * (spec1 * 0.75 + spec2 * 0.65) * specStr * metalSurface;
    col += chromeTint * fresnel * (0.14 + magForce * 0.26 + uHigh * 0.22) * specStr * spikeMask;

    // Preserve pure pitch-black obsidian void
    float blackFloor = uParams2.x;
    col *= smoothstep(blackFloor * 0.4, blackFloor * 2.4, max(lum, bodyMask * 0.12));

    return vec4(col, tex.a);
  }
`;

export const ARCHETYPE_DEFINITIONS = {
  legacy: {
    id: 'legacy',
    name: 'Classic Sacred Totem',
    badge: 'CLASSIC',
    kernel: KERNEL_LEGACY,
  },
  architectural_tunnel: {
    id: 'architectural_tunnel',
    name: 'Architectural Vault Tunnel',
    badge: 'VAULT TUNNEL',
    kernel: KERNEL_ARCHITECTURAL_TUNNEL,
  },
  radial_mechanism: {
    id: 'radial_mechanism',
    name: 'Radial Mechanism',
    badge: 'RADIAL',
    kernel: KERNEL_RADIAL_MECHANISM,
  },
  fluid_advection: {
    id: 'fluid_advection',
    name: 'Seamless Fluid Advection',
    badge: 'FLUID',
    kernel: KERNEL_FLUID_ADVECTION,
  },
  ferro_magnetic: {
    id: 'ferro_magnetic',
    name: 'Ferrofluid Magnetic Sculpture',
    badge: 'FERRO MAGNETIC',
    kernel: KERNEL_FERRO_MAGNETIC,
  },
};

/**
 * Create the complete pool of pre-compiled ShaderMaterials sharing ONE uniforms object.
 * Every material compiles once at boot -> 0.0 ms compile stall during live drops!
 */
export function createArchetypeMaterialPool(sharedUniforms) {
  const pool = {};
  for (const [key, def] of Object.entries(ARCHETYPE_DEFINITIONS)) {
    pool[key] = new THREE.ShaderMaterial({
      vertexShader: VJ_VERTEX_SHADER,
      fragmentShader: buildShelledFragmentShader(def.kernel),
      uniforms: sharedUniforms,
      side: THREE.DoubleSide,
      transparent: true,
    });
    pool[key].userData.archetypeId = key;
  }
  return pool;
}

/**
 * Unpack a compiled bundle's manifest + active Pad 5 variation into the shared uniforms
 * in < 0.01 ms with zero GPU recompilation.
 */
export function applyManifestToUniforms(manifest, variationIndex, uniforms) {
  if (!manifest || !uniforms) return { archetypeKey: 'legacy', meshWaveScale: 1.0, activeVariation: null };

  const variations = Array.isArray(manifest.variations) ? manifest.variations : [];
  const varIdx = variations.length ? (variationIndex % variations.length) : 0;
  const activeVar = variations[varIdx] || null;

  // Variation explicitly requesting classic legacy 3D ripple fallback (Pad 5 slot 4!)
  if (activeVar && activeVar.useLegacyFallback) {
    uniforms.uMeshWaveScale.value = 1.0;
    return { archetypeKey: 'legacy', meshWaveScale: 1.0, activeVariation: activeVar };
  }

  const base = manifest.params || {};
  const merged = activeVar ? { ...base, ...activeVar } : base;
  const archetype = manifest.archetype || 'legacy';
  const em = manifest.engineMotion || {};

  if (archetype === 'architectural_tunnel') {
    const vp = Array.isArray(merged.vanishingPoint) ? merged.vanishingPoint : [0.5, 0.5];
    uniforms.uParams0.value.set(
      Number(vp[0] ?? 0.5),
      Number(vp[1] ?? 0.5),
      Number(merged.tunnelZoomSpeed ?? 0.24),
      Number(merged.tunnelZoomAudioGain ?? 0.34)
    );
    uniforms.uParams1.value.set(
      Number(merged.tunnelScaleSpan ?? 1.58),
      Number(merged.parallaxStrength ?? 0.065),
      Number(merged.baseRotationGain ?? 0.12),
      Number(merged.goldWaveFreq ?? 9.0)
    );
    uniforms.uParams2.value.set(
      Number(merged.goldEmissiveGain ?? 1.25),
      Number(merged.cobaltEmissiveGain ?? 1.05),
      Number(merged.oculusBloomGain ?? 0.90),
      Number(merged.twistGain ?? 0.08)
    );
    const goldCol = Array.isArray(merged.goldColor) ? merged.goldColor : [1.0, 0.78, 0.26];
    const cobaltCol = Array.isArray(merged.cobaltColor) ? merged.cobaltColor : [0.22, 0.58, 1.0];
    uniforms.uAccentA.value.set(goldCol[0], goldCol[1], goldCol[2]);
    uniforms.uAccentB.value.set(cobaltCol[0], cobaltCol[1], cobaltCol[2]);
    uniforms.uMeshWaveScale.value = Number(em.meshWaveScale ?? 0.22);
    return { archetypeKey: 'architectural_tunnel', meshWaveScale: uniforms.uMeshWaveScale.value, activeVariation: activeVar };
  }

  if (archetype === 'ferro_magnetic') {
    uniforms.uParams0.value.set(
      Number(merged.spikeBristleAmp ?? 0.018),
      Number(merged.cavityPulseAmp ?? 0.032),
      Number(merged.viscousDriftAmp ?? 0.008),
      Number(merged.viscousBeatsPerCycle ?? 4.0)
    );
    uniforms.uParams1.value.set(
      Number(merged.specularStrength ?? 0.58),
      Number(merged.iridescenceStrength ?? 0.22),
      Number(merged.lightOrbitBeats ?? 8.0),
      Number(merged.parallaxStrength ?? 0.038)
    );
    uniforms.uParams2.value.set(
      Number(merged.blackFloorClamp ?? 0.025),
      0.0,
      0.0,
      0.0
    );
    uniforms.uMeshWaveScale.value = Number(em.meshWaveScale ?? 0.06);
    return { archetypeKey: 'ferro_magnetic', meshWaveScale: uniforms.uMeshWaveScale.value, activeVariation: activeVar };
  }

  if (archetype === 'radial_mechanism') {
    const zr = Array.isArray(merged.zoneRadii) ? merged.zoneRadii : [0.18, 0.32, 0.44];
    const zs = Array.isArray(merged.zoneSpeeds) ? merged.zoneSpeeds : [0.0, 0.75, -0.55, 0.40];
    uniforms.uParams0.value.set(zr[0] ?? 0.18, zr[1] ?? 0.32, zr[2] ?? 0.44, Number(merged.centerLockWeight ?? 1.0));
    uniforms.uParams1.value.set(zs[0] ?? 0.0, zs[1] ?? 0.75, zs[2] ?? -0.55, zs[3] ?? 0.40);
    uniforms.uParams2.value.set(
      Number(merged.emissiveGain ?? 1.0),
      Number(merged.breathGain ?? 0.05),
      Number(merged.kickTorqueGain ?? 0.20),
      Number(merged.sparkleGain ?? 0.5)
    );
    const accA = Array.isArray(merged.emissiveColor) ? merged.emissiveColor : [1.0, 0.75, 0.25];
    uniforms.uAccentA.value.set(accA[0], accA[1], accA[2]);
    uniforms.uMeshWaveScale.value = Number(em.meshWaveScale ?? 0.45);
    return { archetypeKey: 'radial_mechanism', meshWaveScale: uniforms.uMeshWaveScale.value, activeVariation: activeVar };
  }

  if (archetype === 'fluid_advection') {
    uniforms.uParams0.value.set(
      Number(merged.flowSpeed ?? 0.45),
      Number(merged.flowStrength ?? 0.08),
      Number(merged.chromaticSplit ?? 0.01),
      Number(merged.ridgeGlowGain ?? 0.9)
    );
    const accA = Array.isArray(merged.primarySheen) ? merged.primarySheen : [0.75, 0.90, 1.0];
    const accB = Array.isArray(merged.secondarySheen) ? merged.secondarySheen : [0.95, 0.65, 1.0];
    uniforms.uAccentA.value.set(accA[0], accA[1], accA[2]);
    uniforms.uAccentB.value.set(accB[0], accB[1], accB[2]);
    uniforms.uMeshWaveScale.value = Number(em.meshWaveScale ?? 0.60);
    return { archetypeKey: 'fluid_advection', meshWaveScale: uniforms.uMeshWaveScale.value, activeVariation: activeVar };
  }

  uniforms.uMeshWaveScale.value = 1.0;
  return { archetypeKey: 'legacy', meshWaveScale: 1.0, activeVariation: activeVar };
}
