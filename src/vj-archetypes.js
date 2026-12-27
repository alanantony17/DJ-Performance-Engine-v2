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
// KERNEL 4: FERRO MAGNETIC 3D MONOLITH (Pure 3D Raymarched Mainstage World)
//   True real-time 3D SDF liquid-chrome ferrofluid — zero flat PNG warping,
//   zero control/flow texture VRAM overhead, locked 60 FPS on RTX 3050!
//
//   CPU-Precomputed Uniform Packing (updated once/frame by updateFerro3DUniforms):
//     uParams0 = (effCoreRad, kBlend, spikeAmp, spikeFreq)
//     uParams1 = (boundRadius, splitHoleR, morphPhase, oilSheen)
//     uParams2 = (kickSnap, snareSnap, grooveAmt, hazeAmt)
//     uParams3 = (floorEnabled, strobeEnabled, modeIdFloat, 0.0)
//     uAccentA = LightPrimary, uAccentB = LightAccent, uAccentC = LightStrobe
//     uOrbs[6], uSpikeRot1, uSpikeRot2, uStudioRot, uCamPos/Right/Up/Fwd, uCoreScale, uRigStyle
// =========================================================================
const KERNEL_FERRO_MAGNETIC = `
  float fmSmin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / max(k, 0.0001);
    return min(a, b) - h * h * h * k * 0.1666667;
  }

  float fmBccSpike(vec3 q) {
    vec3 a = q - floor(q + 0.5);
    vec3 b = (q - 0.5) - floor(q);
    float wa = max(0.0, 1.0 - dot(a, a) * 3.75);
    float wb = max(0.0, 1.0 - dot(b, b) * 3.75);
    wa *= wa; wa *= wa;
    wb *= wb; wb *= wb;
    return wa + wb;
  }

  float fmEvalSpikes(vec3 p) {
    float r = length(p);
    if (r < 0.001) return 0.0;
    vec3 d = p / r;
    float morphPh = uParams1.z;
    float spikeFreq = uParams0.w;

    vec3 d1 = uSpikeRot1 * d;
    float t = morphPh * 0.42;

    vec3 warp = vec3(
      sin(d1.y * 3.1 + t),
      sin(d1.z * 3.3 - t * 0.85),
      sin(d1.x * 2.9 + t * 0.92)
    ) * 0.15;

    float s1 = fmBccSpike((d1 + warp) * spikeFreq);

    float s2 = 0.0;
    if (uDrop > 0.12) {
      vec3 d2 = uSpikeRot2 * d;
      s2 = fmBccSpike((d2 - warp * 0.65) * (spikeFreq * 1.36)) * (0.28 + 0.44 * uDrop);
    }

    float raw = s1 + s2;
    float cone = raw * sqrt(max(raw, 0.0001)) * 0.68;
    float magWave = 0.64 + 0.36 * sin(d1.y * 4.2 - morphPh * 1.7 + d1.x * 2.1);
    return cone * magWave;
  }

  float fmMapBase(vec3 p) {
    vec3 coreP = p * uCoreScale;
    float d = length(coreP) - uParams0.x;

    vec3 q = p * 1.95;
    float ph = uParams1.z;
    float grooveAmt = uParams2.z;
    float und = dot(sin(q + vec3(ph * 0.75, -ph * 0.55, ph * 0.65)), cos(q.yzx * 1.12 - ph * 0.42));
    d += und * (0.062 + 0.038 * grooveAmt);

    float splitHoleR = uParams1.y;
    if (splitHoleR > 0.03) {
      float cyl = length(p.xy) - splitHoleR;
      d = max(d, -fmSmin(-d, cyl, 0.26));
    }

    float k = uParams0.y;
    d = fmSmin(d, length(p - uOrbs[0].xyz) - uOrbs[0].w, k);
    d = fmSmin(d, length(p - uOrbs[1].xyz) - uOrbs[1].w, k);
    d = fmSmin(d, length(p - uOrbs[2].xyz) - uOrbs[2].w, k);
    d = fmSmin(d, length(p - uOrbs[3].xyz) - uOrbs[3].w, k);
    d = fmSmin(d, length(p - uOrbs[4].xyz) - uOrbs[4].w, k);
    d = fmSmin(d, length(p - uOrbs[5].xyz) - uOrbs[5].w, k);

    return d;
  }

  float fmMapFullFromBase(vec3 p, float dBase) {
    float spikeAmp = uParams0.z;
    if (spikeAmp > 0.005) {
      float spikes = fmEvalSpikes(p);
      float coreZone = 1.0 - smoothstep(1.05, 1.95, length(p));
      return (dBase - spikes * spikeAmp * (0.28 + 0.72 * coreZone)) * 0.46;
    }
    return dBase * 0.85;
  }

  float fmMapFull(vec3 p) {
    float dBase = fmMapBase(p);
    float spikeAmp = uParams0.z;
    if (spikeAmp > 0.005 && dBase < spikeAmp + 0.18) {
      return fmMapFullFromBase(p, dBase);
    }
    return dBase * 0.85;
  }

  vec3 fmCalcNormal(vec3 p) {
    const vec2 e = vec2(0.0016, -0.0016);
    return normalize(
      e.xyy * fmMapFull(p + e.xyy) +
      e.yyx * fmMapFull(p + e.yyx) +
      e.yxy * fmMapFull(p + e.yxy) +
      e.xxx * fmMapFull(p + e.xxx)
    );
  }

  float fmCalcAO(vec3 pos, vec3 nor) {
    float occ = 0.0;
    occ += (0.030 - fmMapFull(pos + 0.030 * nor)) * 1.00;
    occ += (0.105 - fmMapFull(pos + 0.105 * nor)) * 0.68;
    occ += (0.215 - fmMapFull(pos + 0.215 * nor)) * 0.42;
    return clamp(1.0 - 2.60 * occ, 0.02, 1.0);
  }

  vec3 fmSampleStageEnv(vec3 R) {
    vec3 d = uStudioRot * normalize(R);
    float kickSnap = uParams2.x;
    float snareSnap = uParams2.y;
    float grooveAmt = uParams2.z;
    float strobeEn = uParams3.y;

    vec3 env = vec3(0.003, 0.004, 0.006);
    float kickFlash = strobeEn * kickSnap * (0.35 + 0.85 * uDrop);
    float snareFlash = strobeEn * snareSnap * (0.45 + 0.75 * grooveAmt);

    float topBand = smoothstep(0.76, 0.84, d.y) * smoothstep(0.32, 0.18, abs(d.z));
    float topHalo = smoothstep(0.55, 0.90, d.y) * smoothstep(0.54, 0.14, abs(d.z)) * 0.30;
    env += mix(uAccentA, uAccentC, 0.55) * (topBand * (3.1 + kickFlash * 1.6) + topHalo);

    float leftTube = smoothstep(0.77, 0.85, -d.x) * smoothstep(0.22, 0.10, abs(d.z - 0.16)) * smoothstep(-0.55, 0.65, d.y);
    float lg = max(0.0, dot(d, vec3(-0.858, 0.339, 0.379)));
    float lg2 = lg * lg; float lg4 = lg2 * lg2; float lg16 = lg4 * lg4 * lg4 * lg4;
    env += uAccentA * (leftTube * 2.7 + lg16 * lg16 * 3.0);

    float rightTube = smoothstep(0.78, 0.86, d.x) * smoothstep(0.22, 0.10, abs(d.y + 0.08)) * smoothstep(-0.35, 0.8, d.z + 0.35);
    float rg = max(0.0, dot(d, vec3(0.854, -0.141, 0.502)));
    float rg2 = rg * rg; float rg4 = rg2 * rg2; float rg16 = rg4 * rg4 * rg4 * rg4;
    env += mix(uAccentC, uAccentB, 0.25) * (rightTube * 2.2 + rg16 * rg16 * 2.5) * (0.65 + snareFlash * 1.35 + uHigh * 0.65);

    float horizonLine = smoothstep(0.065, 0.012, abs(d.y + 0.16)) * smoothstep(-0.1, 0.55, d.z);
    env += uAccentB * horizonLine * (1.25 + uMid * 0.8);

    float underFill = smoothstep(-0.52, -0.78, d.y) * smoothstep(0.50, 0.18, abs(d.x)) * 0.70;
    env += mix(uAccentB, uAccentA, 0.45) * underFill;
    return env;
  }

  vec3 fmEvalBacklight(vec2 sp, float hazeGain) {
    if (uRigStyle == 3) return vec3(0.0);

    float kickSnap = uParams2.x;
    float snareSnap = uParams2.y;
    float grooveAmt = uParams2.z;
    float strobeEn = uParams3.y;
    float morphPh = uParams1.z;

    float kickGlow = 0.55 + 0.45 * grooveAmt + kickSnap * (0.45 + 0.95 * uDrop) * (0.4 + 0.6 * strobeEn);
    vec3 col = vec3(0.0);

    if (uRigStyle == 0) {
      float r = length(sp);
      float ringRad = 0.335 + kickSnap * 0.014 * grooveAmt;
      float dRing = abs(r - ringRad);

      float coreRing = exp(-dRing * dRing * 5200.0) * 1.95;
      float softRing = exp(-dRing * 17.5) * 0.34;
      float outerCorona = exp(-max(0.0, r - ringRad) * 4.5) * smoothstep(ringRad - 0.12, ringRad + 0.05, r) * 0.16;

      col += mix(uAccentA, uAccentC, 0.38) * coreRing * kickGlow;
      col += uAccentA * softRing * kickGlow * hazeGain;
      col += uAccentB * outerCorona * (0.55 + 0.65 * uDrop) * hazeGain;

      float anamorphic = exp(-abs(sp.y) * 62.0) * exp(-abs(sp.x) * 2.4) * (0.14 + kickSnap * 0.54 * uDrop) * hazeGain;
      col += mix(uAccentA, uAccentC, 0.4) * anamorphic;
    } else if (uRigStyle == 1) {
      float slitW = 0.022 + kickSnap * 0.012 * uDrop;
      float dx = abs(sp.x);
      float coreSlit = smoothstep(slitW, slitW * 0.25, dx) * 1.45;
      float beamHalo = exp(-dx * 11.5) * 0.34;
      float wideWash = exp(-dx * 3.2) * 0.14;
      float vFade = smoothstep(0.62, 0.15, abs(sp.y));

      col += mix(uAccentA, uAccentC, 0.4) * coreSlit * vFade * kickGlow;
      col += uAccentA * beamHalo * kickGlow * hazeGain;
      col += uAccentB * wideWash * (0.45 + 0.65 * uDrop) * hazeGain;
    } else if (uRigStyle == 2) {
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float barY = 0.42 - fi * 0.095;
        float barHalfW = 0.56 - fi * 0.07;
        float dy = abs(sp.y - barY);
        float inX = smoothstep(barHalfW, barHalfW - 0.05, abs(sp.x));
        float beatMatch = 1.0 - min(1.0, abs(mod(uBeatIndex, 3.0) - fi));
        float barPulse = (0.30 + 0.70 * beatMatch * (0.4 + 0.6 * kickSnap)) * (0.45 + 0.65 * grooveAmt);
        float tube = exp(-dy * dy * 9000.0) * inX * 1.75;
        float wash = exp(-dy * 18.0) * inX * 0.22 * hazeGain;
        col += mix(uAccentA, uAccentC, beatMatch * 0.6) * (tube + wash) * barPulse;
      }
      float curtain = smoothstep(-0.35, 0.45, sp.y) * exp(-abs(sp.x) * 2.2) * 0.12 * hazeGain * (0.4 + 0.6 * grooveAmt);
      col += uAccentB * curtain;
    }

    if (hazeGain > 0.05 && grooveAmt > 0.05) {
      float sw = sin(morphPh * 0.38) * 0.35;
      vec2 originL = vec2(-0.78, 0.58);
      vec2 originR = vec2( 0.78, 0.58);
      vec2 dirL = normalize(vec2( 0.62 + sw, -0.78));
      vec2 dirR = normalize(vec2(-0.62 + sw, -0.78));

      vec2 vL = sp - originL;
      vec2 vR = sp - originR;
      float projL = max(0.0, dot(vL, dirL));
      float projR = max(0.0, dot(vR, dirR));
      float perpL = length(vL - dirL * projL);
      float perpR = length(vR - dirR * projR);

      float coneW = 0.03 + 0.11 * projL;
      float beamL = exp(-(perpL * perpL) / (coneW * coneW)) * exp(-projL * 1.15);
      float coneWR = 0.03 + 0.11 * projR;
      float beamR = exp(-(perpR * perpR) / (coneWR * coneWR)) * exp(-projR * 1.15);

      float beamEnergy = (0.06 + 0.10 * uDrop + snareSnap * 0.12 * strobeEn) * grooveAmt * hazeGain;
      col += mix(uAccentB, uAccentA, 0.45) * (beamL + beamR) * beamEnergy;
    }

    return col;
  }

  vec3 fmEvalWetFloor(vec3 ro, vec3 rd, float hazeGain) {
    if (uParams3.x < 0.5 || rd.y >= -0.025) return vec3(0.0);

    float floorY = -1.92;
    float tFloor = (floorY - ro.y) / rd.y;
    if (tFloor <= 0.0 || tFloor > 24.0) return vec3(0.0);

    vec3 fp = ro + rd * tFloor;
    float horizonFade = smoothstep(0.025, 0.22, -rd.y);
    float distFade = exp(-tFloor * 0.22) * horizonFade;

    float rFloor = length(fp.xz);
    float kickSnap = uParams2.x;
    float grooveAmt = uParams2.z;
    float morphPh = uParams1.z;

    float radialRipple = sin(rFloor * 5.2 - morphPh * 2.4) * exp(-rFloor * 0.55) * (0.006 + 0.010 * kickSnap);
    float concrete = sin(fp.x * 2.7 + sin(fp.z * 1.9 + 0.8)) * 0.0035 + sin(fp.z * 4.3 - fp.x * 1.3) * 0.0025;
    vec3 fN = normalize(vec3(radialRipple + concrete, 1.0, radialRipple - concrete * 0.7));

    vec3 reflRd = reflect(rd, fN);
    vec2 reflSp = vec2(dot(reflRd, uCamRight), dot(reflRd, uCamUp)) / max(0.38, dot(reflRd, uCamFwd)) * 0.58;
    vec3 floorRefl = fmEvalBacklight(reflSp, hazeGain) * 0.44;

    float shadow = smoothstep(0.55, 1.95, rFloor);
    float coreGlow = exp(-rFloor * rFloor * 0.38) * (0.035 + 0.048 * kickSnap * grooveAmt) * hazeGain;

    float fresnelFloor = pow(1.0 - max(0.0, dot(-rd, fN)), 2.8);
    return (floorRefl * (0.22 + 0.78 * fresnelFloor) + uAccentB * coreGlow) * shadow * distFade;
  }

  vec3 fmThinFilm(float ndotv, float phase, float oilSheen) {
    float film = (1.0 - ndotv) * 4.8 + phase * 0.35;
    vec3 spec = 0.64 + 0.36 * cos(film + vec3(0.05, 1.85, 3.75));
    return mix(vec3(1.0), spec, clamp(oilSheen, 0.0, 0.65));
  }

  vec3 fmAces(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  vec2 fmIntersectSphere(vec3 ro, vec3 rd, float rad) {
    float b = dot(ro, rd);
    float c = dot(ro, ro) - rad * rad;
    float h = b * b - c;
    if (h < 0.0) return vec2(-1.0);
    h = sqrt(h);
    return vec2(-b - h, -b + h);
  }

  float fmHash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec4 evaluateAsset(vec2 isoUv, float r, float angle, vec2 baseUv) {
    // Compensate for Pass-1 World-Field plane overscan so full sculpture, halo & wet floor frame cleanly in 16:9
    vec2 p = isoUv * 1.28;
    vec3 ro = uCamPos;
    vec3 rd = normalize(p.x * uCamRight + p.y * uCamUp + 1.72 * uCamFwd);

    float boundRadius = max(1.2, uParams1.x);
    float spikeAmp = uParams0.z;
    float hazeAmt = uParams2.w;

    vec2 hitBounds = fmIntersectSphere(ro, rd, boundRadius);
    bool hit = false;
    float t = 0.0;

    if (hitBounds.y >= 0.0) {
      t = max(0.0, hitBounds.x);
      float tMax = hitBounds.y;
      float spikeShell = spikeAmp + 0.14;

      for (int i = 0; i < 66; i++) {
        vec3 pos = ro + rd * t;
        float dBase = fmMapBase(pos);
        float eps = 0.0013 * (1.0 + t * 0.30);

        if (spikeAmp > 0.005 && dBase < spikeShell) {
          float d = fmMapFullFromBase(pos, dBase);
          if (d < eps) { hit = true; break; }
          t += d;
        } else {
          if (dBase < eps) { hit = true; break; }
          t += max(0.025, (dBase - spikeAmp) * 0.82);
        }
        if (t > tMax) break;
      }
    }

    vec3 col = vec3(0.0);

    if (!hit) {
      col = fmEvalBacklight(p, hazeAmt) + fmEvalWetFloor(ro, rd, hazeAmt);
    } else {
      vec3 pos = ro + rd * t;
      vec3 N = fmCalcNormal(pos);
      vec3 V = -rd;
      vec3 R = reflect(-V, N);

      float ndotv = clamp(dot(N, V), 0.0, 1.0);
      float invN = 1.0 - ndotv;
      float invN2 = invN * invN;
      float fresnel = invN2 * invN2;
      float ao = fmCalcAO(pos, N);

      vec3 envMirror = fmSampleStageEnv(R);
      vec3 film = fmThinFilm(ndotv, uParams1.z, uParams1.w);

      vec3 baseCol = vec3(0.005, 0.006, 0.009);
      vec3 refl = envMirror * mix(vec3(1.0), film, 0.28 + 0.72 * fresnel);

      float metalF0 = mix(0.24, 1.00, invN2);
      col = baseCol * ao + refl * metalF0 * (0.16 + 0.84 * ao);

      float kickSnap = uParams2.x;
      float strobeEn = uParams3.y;
      float kickStrobe = (0.35 + kickSnap * (0.75 + 0.65 * uDrop) * (0.45 + 0.55 * strobeEn));
      vec3 rimCol = mix(uAccentA, uAccentC, 0.35) * film;
      col += rimCol * fresnel * ao * kickStrobe * 0.92;

      if (uRigStyle != 3 && hazeAmt > 0.05) {
        float edgeBleed = exp(-length(p) * 3.2) * fresnel * 0.22 * hazeAmt;
        col += uAccentB * edgeBleed * (0.4 + 0.6 * kickSnap);
      }
    }

    float vig = 1.0 - dot(p * vec2(0.45, 0.62), p * vec2(0.45, 0.62));
    col *= clamp(vig, 0.35, 1.0);

    float grain = (fmHash12(baseUv * 960.0 + fract(uTime * 17.3) * 100.0) - 0.5) * 0.012;
    col = fmAces(col * 1.15);
    col = clamp(pow(max(col, vec3(0.0)), vec3(0.454545)) + grain, 0.0, 1.0);

    return vec4(col, 1.0);
  }
`;

// =========================================================================
// KERNEL 5: PHASE 2 BEAT-LOCKED CINEMA VIDEO LOOP (Blender Cycles / Veo MP4)
//
// Parameter Packing:
//   uParams0 = (videoAspect, kickZoomGain, highlightPunch, chromaKickGain)
//   uParams1 = (contrastGain, saturationGain, joyPanGain, vignetteAmt)
//   uParams3.z = modeId (0=Beat-Locked Cinema, 1=Drop Surge & Punch,
//                        2=Half-Time Dream Drift, 3=Sacred Mirror Kaleidoscope)
// =========================================================================
const KERNEL_VIDEO_LOOP = `
  vec4 evaluateAsset(vec2 isoUv, float r, float angle, vec2 baseUv) {
    int modeId = int(uParams3.z + 0.5);
    float vAspect = max(0.5, uParams0.x);
    float kickZoomGain = uParams0.y;
    float highlightPunch = uParams0.z;
    float chromaGain = uParams0.w;

    float contrastGain = max(0.7, uParams1.x);
    float satGain = max(0.0, uParams1.y);
    float joyPanGain = uParams1.z;
    float vignetteAmt = uParams1.w;

    // 1. Exact 1:1 Aspect-Correct Cover Mapping + Pass-1 World-Field Frustum Compensation
    //    (Pass-1 PlaneGeometry 16x9 at z=6.2 overscans 60deg FOV by 9.0 / 7.16 = 1.257x)
    float fit = (uMeshAspect > vAspect) ? (vAspect / uMeshAspect) : 1.0;
    float frustumComp = (uFramingMode == 0) ? 1.255 : 1.0;
    vec2 vp = vec2(isoUv.x / vAspect, isoUv.y) * (fit * frustumComp);

    // 2. Audio-reactive micro-zoom & AKAI Joystick gentle parallax pan/zoom
    float kickEnv = clamp(uKickLevel * 0.70 + uBass * 0.55 + uKickRings[0].y * 0.45, 0.0, 1.6);
    float dropScale = mix(0.45, 1.25, uDrop);
    float zoomAmt = 1.0 - kickEnv * kickZoomGain * dropScale;

    if (modeId == 2) {
      // Half-Time Dream Drift: slow hypnotic breath
      zoomAmt -= 0.025 * sin(uBeatTime * 0.785398);
    }

    // AKAI Joystick: Y = gentle zoom-in/out, X = smooth lateral framing drift
    float joyZoom = 1.0 - clamp(uJoystick.y, -0.5, 0.5) * 0.24 * joyPanGain;
    vec2 joyOffset = vec2(-uJoystick.x, -uJoystick.y * 0.5) * 0.12 * joyPanGain;
    vp = vp * (zoomAmt * joyZoom) + joyOffset;

    // 3. Mode 3: Sacred Mirror Kaleidoscope (clean 4-way symmetry, razor sharp!)
    if (modeId == 3) {
      float kRot = sin(uBeatTime * 0.392699) * 0.12 + uUvRotation * 0.08;
      vp = vjRot2D(kRot) * vp;
      vp = abs(vp) * 1.12 - vec2(0.06);
    }

    vec2 sampleUv = clamp(vp + 0.5, vec2(0.001), vec2(0.999));

    // 4. Sample NVDEC Hardware Video Texture (with optional Drop Kick radial prism split)
    vec3 col;
    float radialSplit = chromaGain * kickEnv * (0.25 + uDrop * 0.95) * length(vp);
    if (radialSplit > 0.0008 && !(uBuildupActive > 0.5 && uRiserType == 2)) {
      vec2 dir = (length(vp) > 0.001) ? normalize(vp) : vec2(1.0, 0.0);
      vec2 off = dir * radialSplit;
      float rCh = texture2D(uTexture, clamp(sampleUv + off, vec2(0.001), vec2(0.999))).r;
      float gCh = texture2D(uTexture, sampleUv).g;
      float bCh = texture2D(uTexture, clamp(sampleUv - off, vec2(0.001), vec2(0.999))).b;
      col = vec3(rCh, gCh, bCh);
    } else {
      col = vjSampleAlbedo(sampleUv).rgb;
    }

    // 5. Obsidian-Preserving Club Grade (keeps pure #000000 space dead black on LED walls!)
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    // Contrast pivot around dark-midtone so highlights pop without lifting blacks
    col = mix(vec3(luma), col, satGain);
    col = pow(max(col, vec3(0.0)), vec3(1.0 / contrastGain)) * mix(1.0, 1.06, clamp(contrastGain - 1.0, 0.0, 1.0));

    // Highlight-only sub-bass & snare luminous punch (zero black-floor lift!)
    float brightMask = smoothstep(0.08, 0.52, luma);
    float punch = (kickEnv * highlightPunch * (0.55 + uDrop * 0.75) + uHigh * 0.14) * brightMask;
    col += col * punch;

    // Mode 2 subtle warm velvet bloom lift
    if (modeId == 2) {
      col += uAccentA * (luma * luma) * (0.12 + uMelody * 0.22);
    }

    // Subtle cinema edge vignette (keeps edges clean on widescreen stages)
    if (vignetteAmt > 0.001) {
      float vig = 1.0 - smoothstep(0.45, 0.92, length(vp * vec2(1.25, 1.15))) * vignetteAmt;
      col *= vig;
    }

    return vec4(col, 1.0);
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
  video_loop: {
    id: 'video_loop',
    name: 'Beat-Locked Cinema Loop',
    badge: '3D VIDEO LOOP',
    kernel: KERNEL_VIDEO_LOOP,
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
    const pCol = Array.isArray(merged.lightPrimary) ? merged.lightPrimary : [0.92, 0.96, 1.00];
    const aCol = Array.isArray(merged.lightAccent)  ? merged.lightAccent  : [0.52, 0.74, 0.98];
    const sCol = Array.isArray(merged.lightStrobe)  ? merged.lightStrobe  : [1.00, 1.00, 1.00];
    uniforms.uAccentA.value.set(pCol[0], pCol[1], pCol[2]);
    uniforms.uAccentB.value.set(aCol[0], aCol[1], aCol[2]);
    uniforms.uAccentC.value.set(sCol[0], sCol[1], sCol[2]);
    uniforms.uRigStyle.value = Number(merged.rigStyle ?? 0);
    uniforms.uParams1.value.w = Number(merged.oilSheen ?? 0.14);
    uniforms.uParams2.value.w = Number(merged.hazeAmt ?? 0.90);
    uniforms.uParams3.value.set(
      merged.floorEnabled === false ? 0.0 : 1.0,
      merged.strobeEnabled === false ? 0.0 : 1.0,
      Number(merged.modeId ?? 0),
      0.0
    );
    uniforms.uMeshWaveScale.value = Number(em.meshWaveScale ?? 0.0);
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

  if (archetype === 'video_loop' || manifest.runtimeMode === 'video_loop') {
    const modeId = Number(merged.modeId ?? varIdx ?? 0);
    const vAspect = Number(merged.videoAspect ?? manifest.video?.aspect ?? (16.0 / 9.0));
    const kickZoom = Number(merged.kickZoomGain ?? (modeId === 1 ? 0.042 : (modeId === 2 ? 0.012 : 0.022)));
    const hiPunch = Number(merged.highlightPunch ?? (modeId === 1 ? 0.28 : (modeId === 2 ? 0.14 : 0.16)));
    const chroma = Number(merged.chromaKickGain ?? (modeId === 1 ? 0.012 : 0.0));

    uniforms.uParams0.value.set(vAspect, kickZoom, hiPunch, chroma);
    uniforms.uParams1.value.set(
      Number(merged.contrastGain ?? (modeId === 1 ? 1.12 : 1.02)),
      Number(merged.saturationGain ?? (modeId === 1 ? 1.10 : 1.03)),
      Number(merged.joyPanGain ?? 1.0),
      Number(merged.vignetteAmt ?? 0.12)
    );
    uniforms.uParams3.value.set(0.0, 0.0, modeId, 0.0);
    const accA = Array.isArray(merged.bloomTint) ? merged.bloomTint : [1.0, 0.65, 0.25];
    uniforms.uAccentA.value.set(accA[0], accA[1], accA[2]);
    uniforms.uMeshWaveScale.value = Number(em.meshWaveScale ?? 0.0);
    return { archetypeKey: 'video_loop', meshWaveScale: uniforms.uMeshWaveScale.value, activeVariation: activeVar };
  }

  uniforms.uMeshWaveScale.value = 1.0;
  return { archetypeKey: 'legacy', meshWaveScale: 1.0, activeVariation: activeVar };
}

// =========================================================================
// CPU-PRECOMPUTED 3D FERROFLUID MONOLITH UPDATER (0.01 ms/frame -> 60 FPS!)
// Eliminates ~3,700 trig ops/pixel inside the GPU raymarch loop!
// =========================================================================
function _mat3RotXZ(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, 0, s,  0, 1, 0,  -s, 0, c];
}
function _mat3RotXY(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, s, 0,  -s, c, 0,  0, 0, 1];
}
function _mat3RotYZ(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [1, 0, 0,  0, c, s,  0, -s, c];
}
function _mat3Mul(A, B) {
  const out = new Array(9);
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 3; row++) {
      out[col * 3 + row] =
        A[0 * 3 + row] * B[col * 3 + 0] +
        A[1 * 3 + row] * B[col * 3 + 1] +
        A[2 * 3 + row] * B[col * 3 + 2];
    }
  }
  return out;
}

export function createFerro3DState() {
  return {
    morphPhase: 0.0,
    lightPhase: 0.0,
    kickSnap: 0.0,
    snareSnap: 0.0,
    grooveAmt: 1.0,
    currentSpikeAmp: 0.08,
    orbitX: 0.0,
    orbitY: 0.08,
  };
}

export function updateFerro3DUniforms(dt, audioState, computedMidi, uniforms, manifest, variationIndex, st) {
  if (!uniforms || !st) return;

  const variations = Array.isArray(manifest?.variations) ? manifest.variations : [];
  const activeVar = variations.length ? variations[variationIndex % variations.length] : null;
  const merged = { ...(manifest?.params || {}), ...(activeVar || {}) };

  const modeId       = Number(merged.modeId ?? 0);
  const coreRadius   = Number(merged.coreRadius ?? 0.78);
  const orbitSpread  = Number(merged.orbitSpread ?? 1.02);
  const blendK       = Number(merged.blendK ?? 0.50);
  const spikeScale   = Number(merged.spikeScale ?? 1.08);
  const spikeFreq    = Number(merged.spikeFreq ?? 3.45);
  const morphGain    = Number(merged.morphGain ?? 1.0);
  const camDist      = Number(merged.camDist ?? 4.80);

  const bpm = Math.max(60.0, Math.min(220.0, uniforms.uBpm.value || 128.0));
  const bps = bpm / 60.0;
  const bass = uniforms.uBass.value || 0.0;
  const high = uniforms.uHigh.value || 0.0;
  const energy = uniforms.uEnergy.value || 0.0;
  const dropAmt = uniforms.uDrop.value || 0.0;
  const sens = uniforms.uReactivity.value || 1.5;
  const speedScale = Math.max(0.25, Math.min(2.2, uniforms.uMotionSpeed.value || 1.0));

  // AKAI Knob 3 (uSpread: 1.8..3.6) drives Magnetic Spike Field intensity (0.35x..1.55x)!
  const spreadVal = uniforms.uSpread.value || 2.5;
  const spikeKnob = Math.max(0.20, Math.min(1.65, 0.35 + ((spreadVal - 1.8) / 1.8) * 1.25));

  // Smooth Breakdown / Groove / Drop physics state from live audio energy + dropFactor
  const targetGroove = (bass < 0.12 && energy < 0.16 && dropAmt < 0.15) ? 0.0 : 1.0;
  st.grooveAmt += (targetGroove - st.grooveAmt) * Math.min(1, dt * 1.8);

  // Fast-attack / heavy-mercury-decay kick & snare impulse envelopes
  const beatPhase = uniforms.uBeatPhase.value || 0.0;
  const beatDecay = Math.pow(Math.max(0.0, 1.0 - beatPhase), 3.4);
  const rawKick = Math.min(1.25, (bass * 0.72 + (audioState?.kickPunch || 0) * 0.45) * (0.55 + 0.45 * beatDecay));
  st.kickSnap = rawKick > st.kickSnap
    ? st.kickSnap * 0.35 + rawKick * 0.65
    : st.kickSnap * Math.pow(0.014, dt);

  const rawSnare = Math.min(1.15, high * 0.95 + (audioState?.highTrigger ? 0.55 : 0.0));
  st.snareSnap = rawSnare > st.snareSnap
    ? st.snareSnap * 0.30 + rawSnare * 0.70
    : st.snareSnap * Math.pow(0.012, dt);

  // Beat-locked morph speed + subtle audio surge (AKAI Knob 1 modulates tempo feel!)
  const baseSpeed = (0.28 + 0.45 * st.grooveAmt + 0.42 * dropAmt) * morphGain * (0.65 + 0.35 * speedScale);
  const audioSurge = 1.0 + bass * 0.45 * st.grooveAmt;
  st.morphPhase += dt * bps * 0.55 * baseSpeed * audioSurge;
  st.lightPhase += dt * bps * 0.16 * (0.55 + 0.45 * st.grooveAmt + high * 0.35) * (0.65 + 0.35 * speedScale);

  // Magnetic Spike Height Envelope
  const targetSpike = (0.01 + 0.16 * dropAmt + st.kickSnap * (0.12 + 0.26 * dropAmt))
    * spikeScale * spikeKnob * (0.55 + 0.45 * Math.min(1.8, sens / 1.2));
  const atk = targetSpike > st.currentSpikeAmp ? 18.0 : 5.5;
  st.currentSpikeAmp += (targetSpike - st.currentSpikeAmp) * Math.min(1, dt * atk);
  const spikeAmp = Math.min(0.68, st.currentSpikeAmp);

  const ph = st.morphPhase;
  const coreBreath = 1.0 + st.kickSnap * 0.065 + Math.sin(ph * 0.70) * 0.035;
  const effCoreRad = coreRadius * coreBreath;
  const squash = 1.0 + 0.14 * Math.sin(ph * 0.55) * (0.45 + 0.55 * st.grooveAmt);
  const sq = Math.sqrt(squash);

  // Precompute all 6 orbiting chrome droplets + tight bounding sphere
  const pullEnv = (0.72 + 0.28 * st.grooveAmt) * orbitSpread;
  const kBlend = blendK * (1.22 - 0.44 * dropAmt);
  let maxReach = effCoreRad * squash + 0.18;

  for (let i = 0; i < 6; i++) {
    const seed = i * 1.0471975;
    const radialCycle = 0.5 + 0.5 * Math.sin(ph * (0.52 + (i % 3) * 0.13) + seed * 2.1);
    const kickTug = st.kickSnap * (0.16 + 0.08 * (i % 2)) * st.grooveAmt;
    const orbitR = (0.36 + radialCycle * 0.92) * pullEnv + kickTug;

    const az = ph * (0.34 + 0.07 * (i % 2)) * ((i % 2) === 0 ? 1.0 : -1.0) + seed;
    const el = Math.sin(ph * (0.40 + i * 0.06) + seed * 1.65) * 0.85;
    const cel = Math.cos(el);

    const ox = Math.cos(az) * cel * orbitR;
    const oy = Math.sin(el) * orbitR;
    const oz = Math.sin(az) * cel * orbitR;
    const orad = (modeId === 2 ? 0.32 : 0.24) * (0.76 + 0.32 * Math.sin(i * 2.3 + ph * 0.48));

    uniforms.uOrbs.value[i].set(ox, oy, oz, orad);
    const reach = orbitR + orad + 0.14;
    if (reach > maxReach) maxReach = reach;
  }
  const boundRadius = Math.min(3.05, maxReach + spikeAmp * 1.12 + 0.10);

  // Precompute 3x3 rotation matrices
  const stT = ph * 0.42;
  const spikeRot1 = _mat3Mul(_mat3RotXY(Math.sin(stT * 0.48) * 0.30), _mat3RotXZ(stT * 0.55));
  const spikeRot2 = _mat3Mul(_mat3RotYZ(0.6155), _mat3Mul(_mat3RotXZ(0.7854), spikeRot1));
  const studioRot = _mat3Mul(_mat3RotYZ(Math.sin(st.lightPhase * 0.42) * 0.24), _mat3RotXZ(st.lightPhase));

  uniforms.uSpikeRot1.value.fromArray(spikeRot1);
  uniforms.uSpikeRot2.value.fromArray(spikeRot2);
  uniforms.uStudioRot.value.fromArray(studioRot);

  // AKAI Joystick -> Live 3D Camera Orbit around the levitating sculpture!
  const joyX = ((computedMidi?.panX !== undefined ? computedMidi.panX : 0.5) - 0.5) * 2.0;
  const joyY = ((computedMidi?.aperture !== undefined ? computedMidi.aperture : 0.5) - 0.5) * 2.0;
  st.orbitX += (joyX - st.orbitX) * Math.min(1, dt * 6.0);
  st.orbitY += (joyY * 0.65 - st.orbitY) * Math.min(1, dt * 6.0);

  const yaw = st.orbitX * 2.1 + Math.sin(ph * 0.22) * 0.26;
  const pitch = Math.max(-0.52, Math.min(1.05, st.orbitY * 1.15 - 0.04 + Math.cos(ph * 0.18) * 0.08));
  const camR = camDist - st.kickSnap * 0.10 - dropAmt * 0.14;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const roX = camR * Math.sin(yaw) * cp;
  const roY = camR * sp;
  const roZ = camR * Math.cos(yaw) * cp;

  const wLen = Math.hypot(roX, roY, roZ) || 1;
  const wwX = -roX / wLen, wwY = -roY / wLen, wwZ = -roZ / wLen;
  const uLen = Math.hypot(-wwZ, wwX) || 1;
  const uuX = -wwZ / uLen, uuY = 0, uuZ = wwX / uLen;
  const vvX = uuY * wwZ - uuZ * wwY;
  const vvY = uuZ * wwX - uuX * wwZ;
  const vvZ = uuX * wwY - uuY * wwX;

  uniforms.uCamPos.value.set(roX, roY, roZ);
  uniforms.uCamRight.value.set(uuX, uuY, uuZ);
  uniforms.uCamUp.value.set(vvX, vvY, vvZ);
  uniforms.uCamFwd.value.set(wwX, wwY, wwZ);
  uniforms.uCoreScale.value.set(sq, 1.0 / squash, sq);

  const splitHoleR = modeId === 2
    ? 0.34 * (0.55 + 0.45 * Math.sin(ph * 0.42)) * (0.45 + 0.55 * st.grooveAmt)
    : 0.0;

  uniforms.uParams0.value.set(effCoreRad, kBlend, spikeAmp, spikeFreq);
  uniforms.uParams1.value.set(boundRadius, splitHoleR, ph, Number(merged.oilSheen ?? 0.14));
  uniforms.uParams2.value.set(st.kickSnap, st.snareSnap, st.grooveAmt, Number(merged.hazeAmt ?? 0.90));
}
