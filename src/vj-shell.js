/**
 * DJ Performance Engine v2 — Immutable Engine Shader Shell & Uniform Contract v1.0
 *
 * Every context-aware Archetype Kernel (and future sandboxed custom GLSL) executes
 * strictly inside this shell's evaluateAsset() hook, guaranteeing:
 *  1. Sample-accurate Pad 4 DROP SLAM & Remote Master Blackout (Line 1 gate)
 *  2. Zero NaN / Infinity poisoning of Pass 2 ping-pong feedback buffers
 *  3. 100% compatibility with AKAI Knobs 1-5, Joystick, Pad 6 Hue, Pad 8 Invert,
 *     Framing Modes (World / Portal / Classic), and all 4 Concert Riser Archetypes.
 */

export const VJ_VERTEX_SHADER = `
  uniform vec3 uKickRings[4];
  uniform vec3 uSnareRings[2];
  uniform float uMelody;
  uniform float uBeatPhase;
  uniform float uTime;
  uniform float uBass;
  uniform float uAmp;
  uniform float uSpread;
  uniform float uDrop;
  uniform int uPreset;
  uniform float uMeshWaveScale;

  varying vec2 vUv;
  varying float vZ;

  void main() {
    vUv = uv;
    vec3 pos = position;

    float r = length(pos.xy);
    float rMod = r;

    // Subtle radial breathing on X/Y: gentle in verse, amplified in drop
    if (r > 0.0001) {
      vec2 dir = pos.xy / r;
      float expandAmount = mix(0.010, 0.11, uDrop) * uMeshWaveScale;
      float expand = sin(uBeatPhase * 6.28318) * (uBass * expandAmount + uMelody * 0.020 * uMeshWaveScale);
      pos.xy += dir * expand;
    }

    // 1. Kick Shockwave Rings (Expanding outward on each kick drum strike)
    float kickWave = 0.0;
    for (int i = 0; i < 4; i++) {
      if (uKickRings[i].y > 0.005) {
        float rDist = abs(rMod - uKickRings[i].x);
        float width = uKickRings[i].z;
        if (rDist < width * 2.2) {
          float wave = sin((uKickRings[i].x - rMod) / width * 3.14159);
          float env = exp(-rDist * rDist / (width * width * 0.85));
          kickWave += wave * env * uKickRings[i].y;
        }
      }
    }

    // 2. Snare Wave Rings (Rippling inward on each snare hit)
    float snareWave = 0.0;
    for (int i = 0; i < 2; i++) {
      if (uSnareRings[i].y > 0.005) {
        float rDist = abs(rMod - uSnareRings[i].x);
        float width = uSnareRings[i].z;
        if (rDist < width * 2.2) {
          float wave = sin((rMod - uSnareRings[i].x) / width * 3.14159);
          float env = exp(-rDist * rDist / (width * width * 0.85));
          snareWave += wave * env * uSnareRings[i].y;
        }
      }
    }

    // 3. Melody Fluid Harmonics
    float melodyWave = 0.0;
    float angle = (uMelody > 0.015 || uPreset == 2) ? atan(pos.y, pos.x) : 0.0;
    if (uMelody > 0.015) {
      float harm = sin(rMod * uSpread * 1.15 - uBeatPhase * 6.28318) * cos(angle * 4.0 + uTime * 0.85);
      melodyWave = harm * uMelody * 0.44;
    }

    float z = 0.0;
    if (uPreset == 0) {
      z = (kickWave * 0.95 + snareWave * 0.65 + melodyWave) * uAmp;
    } else if (uPreset == 1) {
      float centerPunch = exp(-rMod * 1.6) * sin(uBeatPhase * 6.28318) * uBass * 0.7;
      z = (kickWave * 1.35 + centerPunch) * uAmp;
    } else if (uPreset == 2) {
      float standing = sin(rMod * uSpread - uBeatPhase * 6.28318) * cos(angle * 8.0);
      z = (melodyWave * 1.35 + standing * (uMelody * 0.5 + 0.12)) * uAmp;
    } else if (uPreset == 3) {
      z = (kickWave * 1.15 + snareWave * 1.15) * uAmp;
    }

    pos.z += z * uMeshWaveScale;
    vZ = pos.z;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const VJ_SHELL_PRELUDE = `
  // --- 1. Pixel-Aligned Texture Samplers (Slot-Fixed, Channel-Packed) ---
  uniform sampler2D uTexture;       // Native artwork albedo (alias of uTexAlbedo)
  uniform sampler2D uTexControl;    // 1024^2: R=Depth, G=Emissive/Gold, B=Zone/Cobalt+Oculus, A=MotionWeight
  uniform sampler2D uTexFlow;       // 512^2:  RG=FlowVector/NormalXY, B=Aux, A=Sheen
  uniform float uHasControl;
  uniform float uHasFlow;

  // --- 2. Audio & Musical Clock Bus ---
  uniform float uTime;
  uniform float uBeatTime;
  uniform float uBeatPhase;
  uniform float uBeatIndex;
  uniform float uBpm;
  uniform float uBass;
  uniform float uKickLevel;
  uniform float uMid;
  uniform float uMelody;
  uniform float uHigh;
  uniform float uEnergy;
  uniform float uDrop;
  uniform float uAmp;
  uniform float uSpread;
  uniform vec3 uKickRings[4];
  uniform vec3 uSnareRings[2];

  // --- 3. AKAI MPK Mini 3 & Remote Live Control Bus ---
  uniform float uMotionSpeed;
  uniform float uUvRotation;
  uniform float uHue;
  uniform float uReactivity;
  uniform vec2 uJoystick;
  uniform int uPreset;
  uniform int uVariation;
  uniform int uFramingMode;
  uniform float uMeshAspect;

  // --- 4. Parameterized Archetype Vectors (Zero Recompile on Asset Swap) ---
  uniform vec4 uParams0;
  uniform vec4 uParams1;
  uniform vec4 uParams2;
  uniform vec4 uParams3;
  uniform vec3 uAccentA;
  uniform vec3 uAccentB;
  uniform vec3 uAccentC;

  // --- 4B. Pure 3D Procedural World Uniforms (CPU-Precomputed Once Per Frame) ---
  uniform vec4 uOrbs[6];
  uniform mat3 uSpikeRot1;
  uniform mat3 uSpikeRot2;
  uniform mat3 uStudioRot;
  uniform vec3 uCamPos;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform vec3 uCamFwd;
  uniform vec3 uCoreScale;
  uniform int  uRigStyle;

  // --- 5. Immutable Engine Shell Stage Overrides ---
  uniform float uPadSlam;
  uniform float uMasterBlackout;
  uniform float uBuildupActive;
  uniform float uStrobePulse;
  uniform float uSlicer;
  uniform int uSlicerStyle;
  uniform float uSlicerAngle;
  uniform float uSlicerDensity;
  uniform float uNegative;
  uniform float uBlinder;
  uniform float uGlitch;
  uniform int uRiserType;
  uniform float uRiserProgress;

  varying vec2 vUv;
  varying float vZ;

  vec3 rgb2hsv(vec3 c) {
    vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    float e = 1.0e-10;
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
  }

  vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
  }

  mat2 vjRot2D(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  // Shared Prism Overdrive (Riser 2) RGB split sampler helper for kernels
  vec4 vjSampleAlbedo(vec2 sampleUv) {
    if (uBuildupActive > 0.5 && uRiserType == 2) {
      float chromOffset = pow(uRiserProgress, 1.4) * 0.045;
      float rVal = texture2D(uTexture, sampleUv + vec2(chromOffset, 0.0)).r;
      float gVal = texture2D(uTexture, sampleUv).g;
      float bVal = texture2D(uTexture, sampleUv - vec2(chromOffset, 0.0)).b;
      float aVal = texture2D(uTexture, sampleUv).a;
      return vec4(rVal, gVal, bVal, aVal);
    }
    return texture2D(uTexture, sampleUv);
  }
`;

export const VJ_SHELL_EPILOGUE = `
  void main() {
    // 1. IMMUTABLE MASTER BLACKOUT GATE (Pad 4 DROP SLAM or Remote Blackout)
    if (uPadSlam > 0.5 || uMasterBlackout > 0.5) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    vec2 uv = vUv;

    // 2. Shared In-Shader Glitch Tear (Pre-Drop Riser Climax)
    if (uGlitch > 0.001) {
      float slice = floor(uv.y * 32.0);
      float hash = fract(sin(slice * 12.9898) * 43758.5453);
      if (hash < uGlitch * 0.75) {
        uv.x += (fract(hash * 43.12) - 0.5) * uGlitch * 0.16;
      }
    }

    // 3. Aspect-Corrected Isotropic Coordinates (centered at 0,0)
    vec2 centeredUv = uv - 0.5;
    vec2 isotropicUv = vec2(centeredUv.x * uMeshAspect, centeredUv.y);

    // Singularity Void (Riser 1): Centered Event Horizon Gravitational Pinch
    vec2 evalIso = isotropicUv;
    if (uBuildupActive > 0.5 && uRiserType == 1) {
      float pinch = 1.0 + pow(uRiserProgress, 2.4) * 2.2;
      evalIso *= pinch;
    }

    float r = length(evalIso);
    float angle = atan(evalIso.y, evalIso.x);

    // 4. Evaluate Context-Aware Asset Kernel
    vec4 assetOut = evaluateAsset(evalIso, r, angle, uv);

    // 5. STRICT NaN / Inf / Range Sanitizer (Protects Pass 2 Feedback Forever!)
    vec3 col = clamp(max(assetOut.rgb, vec3(0.0)), vec3(0.0), vec3(2.8));
    if (!(col.r >= 0.0 && col.g >= 0.0 && col.b >= 0.0)) {
      col = vec3(0.0);
    }
    float alpha = clamp(assetOut.a, 0.0, 1.0);
    if (!(alpha >= 0.0)) {
      alpha = 1.0;
    }

    // 6. Subtle Physical Wave Depth Shading & Sub-Bass Warm Punch
    float shadeDepth = mix(0.08, 0.24, uDrop);
    float waveShade = 1.0 + clamp(vZ * shadeDepth, -0.18, 0.18);
    col *= waveShade;
    float bassGlow = mix(0.015, 0.11, uDrop);
    col += col * (uBass * bassGlow);

    // 7. Global Color Hue Shift (AKAI Knob 2 + Pad 6 Auto-Hue Flow)
    if (uHue > 0.001) {
      vec3 hsv = rgb2hsv(clamp(col, 0.0, 1.0));
      hsv.x = fract(hsv.x + uHue);
      vec3 shifted = hsv2rgb(hsv);
      // Preserve emissive headroom above 1.0 when hue-shifting bright highlights
      float over = max(0.0, max(col.r, max(col.g, col.b)) - 1.0);
      col = shifted * (1.0 + over);
    }

    // 8. All 4 Concert Riser Archetype Color Trajectories
    if (uBuildupActive > 0.5) {
      if (uRiserType == 0) {
        vec3 hyperCyan = vec3(0.65, 0.92, 1.15);
        col = mix(col, col * hyperCyan * 1.35, clamp(pow(uRiserProgress, 1.2) * 0.85, 0.0, 1.0));
      } else if (uRiserType == 1) {
        float gray = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 cobaltTint = vec3(gray * 0.60, gray * 0.75, gray * 1.15);
        col = mix(col, cobaltTint, clamp(uRiserProgress * 1.25, 0.0, 1.0));
        if (uRiserProgress > 0.90) {
          col *= (1.0 - smoothstep(0.90, 0.99, uRiserProgress));
        }
      } else if (uRiserType == 2) {
        vec3 acidShift = mix(vec3(0.0, 1.0, 0.92), vec3(1.0, 0.15, 0.75), sin(vUv.y * 32.0 + uTime * 16.0) * 0.5 + 0.5);
        col = mix(col, col * acidShift * 1.45, clamp(pow(uRiserProgress, 1.25) * 0.90, 0.0, 1.0));
      } else if (uRiserType == 3) {
        vec3 moltenAmber = vec3(1.0, 0.62, 0.20) * 1.6;
        vec3 plasmaMagenta = vec3(1.0, 0.18, 0.78) * 2.1;
        vec3 solarColor = mix(moltenAmber, plasmaMagenta, smoothstep(0.30, 0.80, uRiserProgress));
        col += solarColor * pow(uRiserProgress, 1.35);
      }
    }

    // 9. Legacy Physical Slicer Compatibility
    if (uSlicer > 0.001) {
      float mask = 1.0;
      if (uSlicerStyle == 0) {
        float s = sin(uSlicerAngle);
        float c = cos(uSlicerAngle);
        vec2 rotUv = vec2(c * centeredUv.x - s * centeredUv.y, s * centeredUv.x + c * centeredUv.y);
        mask = smoothstep(-0.12, 0.12, sin(rotUv.x * uSlicerDensity * 6.28318));
      } else if (uSlicerStyle == 1) {
        float a = atan(centeredUv.y, centeredUv.x) + uSlicerAngle;
        float rad = length(centeredUv);
        float blades = max(4.0, floor(uSlicerDensity * 0.65));
        mask = mix(1.0, smoothstep(-0.15, 0.15, sin(a * blades)), smoothstep(0.04, 0.10, rad));
      } else if (uSlicerStyle == 2) {
        mask = smoothstep(-0.14, 0.14, sin(length(centeredUv) * uSlicerDensity * 12.0 - uSlicerAngle * 2.5));
      } else if (uSlicerStyle == 3) {
        float s = sin(uSlicerAngle * 0.5);
        float c = cos(uSlicerAngle * 0.5);
        vec2 rotUv = vec2(c * centeredUv.x - s * centeredUv.y, s * centeredUv.x + c * centeredUv.y);
        mask = smoothstep(-0.10, 0.10, sin(rotUv.x * uSlicerDensity * 3.14159) * sin(rotUv.y * uSlicerDensity * 3.14159));
      }
      col *= mix(1.0, mask, uSlicer);
    }

    // 10. Pad 8 Negative X-Ray Invert
    if (uNegative > 0.5) {
      col = vec3(1.0) - clamp(col, 0.0, 1.0);
    }

    // 11. Climax Blinder Overexposure
    if (uBlinder > 0.001) {
      if (uBuildupActive > 0.5 && uRiserType == 3) {
        vec3 climaxColor = mix(vec3(1.0, 0.75, 0.40), vec3(1.0, 0.92, 1.0), uBlinder);
        col = mix(col, climaxColor, clamp(uBlinder * 0.95, 0.0, 1.0));
      } else if (uBuildupActive > 0.5 && uRiserType == 1) {
        col *= 0.0;
      } else if (uBuildupActive > 0.5 && uRiserType == 2) {
        col = mix(col, vec3(1.0), clamp(uBlinder * 0.75, 0.0, 1.0));
      } else {
        col = mix(col, vec3(1.0), clamp(uBlinder, 0.0, 1.0));
      }
    }

    // 12. Immutable Framing Mode Alpha (World-Field / Radial Portal / Classic Totem)
    if (uFramingMode == 1) {
      float rDist = length(isotropicUv);
      float portalAlpha = 1.0 - smoothstep(0.40, 0.48, rDist);
      alpha *= portalAlpha;
    } else if (uFramingMode == 2) {
      vec2 edgeUv = evalIso + 0.5;
      float edgeDist = min(min(edgeUv.x, 1.0 - edgeUv.x), min(edgeUv.y, 1.0 - edgeUv.y));
      alpha *= smoothstep(0.001, 0.035, edgeDist);
    }

    gl_FragColor = vec4(col, alpha);
  }
`;

export function buildShelledFragmentShader(kernelSource) {
  return `${VJ_SHELL_PRELUDE}\n${kernelSource}\n${VJ_SHELL_EPILOGUE}`;
}

export function createSharedVjUniforms(neutralControlTex, neutralFlowTex) {
  return {
    // Samplers
    uTexture: { value: null },
    uTexControl: { value: neutralControlTex || null },
    uTexFlow: { value: neutralFlowTex || null },
    uHasControl: { value: 0.0 },
    uHasFlow: { value: 0.0 },

    // Audio & Musical Clock
    uTime: { value: 0.0 },
    uBeatTime: { value: 0.0 },
    uBeatPhase: { value: 0.0 },
    uBeatIndex: { value: 0.0 },
    uBpm: { value: 128.0 },
    uBass: { value: 0.0 },
    uKickLevel: { value: 0.0 },
    uMid: { value: 0.0 },
    uMelody: { value: 0.0 },
    uHigh: { value: 0.0 },
    uEnergy: { value: 0.0 },
    uDrop: { value: 0.0 },
    uAmp: { value: 1.0 },
    uSpread: { value: 2.5 },
    uMeshWaveScale: { value: 1.0 },
    uKickRings: {
      value: [
        new THREE.Vector3(0, 0, 0.75),
        new THREE.Vector3(0, 0, 0.75),
        new THREE.Vector3(0, 0, 0.75),
        new THREE.Vector3(0, 0, 0.75),
      ],
    },
    uSnareRings: {
      value: [
        new THREE.Vector3(4.2, 0, 0.60),
        new THREE.Vector3(4.2, 0, 0.60),
      ],
    },

    // MIDI & Live Controls
    uMotionSpeed: { value: 1.0 },
    uUvRotation: { value: 0.0 },
    uHue: { value: 0.0 },
    uReactivity: { value: 1.5 },
    uJoystick: { value: new THREE.Vector2(0.0, 0.0) },
    uPreset: { value: 0 },
    uVariation: { value: 0 },
    uFramingMode: { value: 0 },
    uMeshAspect: { value: 16.0 / 9.0 },

    // Parameterized Archetype Vectors
    uParams0: { value: new THREE.Vector4(0.5, 0.5, 0.25, 0.35) },
    uParams1: { value: new THREE.Vector4(1.85, 0.065, 0.14, 9.0) },
    uParams2: { value: new THREE.Vector4(1.15, 0.95, 0.90, 0.16) },
    uParams3: { value: new THREE.Vector4(0.0, 0.0, 0.0, 0.0) },
    uAccentA: { value: new THREE.Vector3(1.0, 0.78, 0.26) },
    uAccentB: { value: new THREE.Vector3(0.22, 0.58, 1.0) },
    uAccentC: { value: new THREE.Vector3(1.0, 1.0, 1.0) },

    // Pure 3D Procedural World Uniforms (CPU-Precomputed Once Per Frame)
    uOrbs: {
      value: [
        new THREE.Vector4(0, 0, 0, 0.2),
        new THREE.Vector4(0, 0, 0, 0.2),
        new THREE.Vector4(0, 0, 0, 0.2),
        new THREE.Vector4(0, 0, 0, 0.2),
        new THREE.Vector4(0, 0, 0, 0.2),
        new THREE.Vector4(0, 0, 0, 0.2),
      ],
    },
    uSpikeRot1: { value: new THREE.Matrix3() },
    uSpikeRot2: { value: new THREE.Matrix3() },
    uStudioRot: { value: new THREE.Matrix3() },
    uCamPos: { value: new THREE.Vector3(0, 0, 4.8) },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
    uCoreScale: { value: new THREE.Vector3(1, 1, 1) },
    uRigStyle: { value: 0 },

    // Stage Overrides
    uPadSlam: { value: 0.0 },
    uMasterBlackout: { value: 0.0 },
    uBuildupActive: { value: 0.0 },
    uStrobePulse: { value: 1.0 },
    uSlicer: { value: 0.0 },
    uSlicerStyle: { value: 0 },
    uSlicerAngle: { value: 0.785398 },
    uSlicerDensity: { value: 16.0 },
    uNegative: { value: 0.0 },
    uBlinder: { value: 0.0 },
    uGlitch: { value: 0.0 },
    uRiserType: { value: 0 },
    uRiserProgress: { value: 0.0 },
  };
}
