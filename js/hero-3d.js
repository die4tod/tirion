/* =====================================================================
   TIRION — Real-Time 60fps WebGL Starry Night Sky & Dynamic Ink-Light Hero
   Starts in crisp moonlit silver on a deep starry night sky, then
   organically flows through celestial watchtower color themes (or on tap).
   ===================================================================== */
(function (global) {
  'use strict';

  const glassStage = document.getElementById('glassStage');
  const glassCanvas = document.getElementById('glassCanvas');
  const glassFallback = document.getElementById('glassFallback');

  if (!glassStage || !glassCanvas) return;

  const ART_SRC = './images/hero-tirion.jpg?v=4';

  /* 5 curated nocturnal celestial themes for TIRION body & typography.
     Theme 0 is crisp Moonlit Silver (Start state). */
  const NIGHT_THEMES = [
    {
      /* 0: Cahaya Bulan (Moonlit Silver — Start) */
      core: [0.97, 0.96, 0.94],
      mid:  [0.78, 0.83, 0.91],
      wash: [0.36, 0.45, 0.62],
      neb:  [0.10, 0.15, 0.28],
      b1: [44, 58, 86],
      b2: [78, 98, 138]
    },
    {
      /* 1: Safir Malam (Midnight Sapphire) */
      core: [0.96, 0.98, 1.00],
      mid:  [0.42, 0.72, 1.00],
      wash: [0.12, 0.39, 0.92],
      neb:  [0.06, 0.18, 0.45],
      b1: [16, 86, 196],
      b2: [52, 142, 248]
    },
    {
      /* 2: Aurora Giok (Starlight Jade) */
      core: [0.94, 1.00, 0.98],
      mid:  [0.30, 0.89, 0.69],
      wash: [0.07, 0.56, 0.42],
      neb:  [0.04, 0.24, 0.20],
      b1: [14, 122, 92],
      b2: [38, 178, 136]
    },
    {
      /* 3: Emas Menara (Watchtower Gold) */
      core: [1.00, 0.98, 0.92],
      mid:  [0.98, 0.76, 0.40],
      wash: [0.78, 0.42, 0.14],
      neb:  [0.28, 0.15, 0.05],
      b1: [182, 92, 26],
      b2: [228, 140, 56]
    },
    {
      /* 4: Ametis Senja (Twilight Amethyst) */
      core: [0.98, 0.96, 1.00],
      mid:  [0.72, 0.54, 1.00],
      wash: [0.42, 0.22, 0.78],
      neb:  [0.18, 0.09, 0.36],
      b1: [98, 52, 174],
      b2: [148, 96, 224]
    }
  ];

  /* Independent contrasting gemstone color cycle for the owl's eyes
     (runs on its own phase & rhythm so the eyes always stand out from the body) */
  const EYE_THEMES = [
    /* 0: Emas Amber (Piercing Golden Owl Eyes — Start) */
    { iris: [1.00, 0.66, 0.12], glow: [1.00, 0.86, 0.42] },
    /* 1: Zamrud Malam (Luminous Emerald) */
    { iris: [0.10, 0.92, 0.60], glow: [0.58, 1.00, 0.84] },
    /* 2: Rubi Bara (Deep Crimson Ember) */
    { iris: [1.00, 0.26, 0.34], glow: [1.00, 0.64, 0.68] },
    /* 3: Safir Es (Electric Cyan-Sapphire) */
    { iris: [0.18, 0.78, 1.00], glow: [0.68, 0.94, 1.00] },
    /* 4: Ametis Bintang (Radiant Violet) */
    { iris: [0.74, 0.38, 1.00], glow: [0.90, 0.76, 1.00] }
  ];

  const heroHost = glassStage.closest('.hero-glass');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Hold pure Moonlit Silver cleanly at start (~2.8s), then gently flow colors */
  const HOLD_START_SEC = 2.8;
  const FLOW_SPEED = 0.11;
  const EYE_FLOW_SPEED = 0.165; /* Independent cycle speed for owl eyes */

  let themeOffset = 0;
  let themeOffsetTarget = 0;
  let eyeOffset = 0;
  let eyeOffsetTarget = 0;
  let cssFrame = 0;
  let t = 0;
  let lastTs = 0;
  let stageVisible = true;
  let rafId = 0;
  let glLost = false;
  let texReady = false;
  let imgAspect = 2.0;

  function mix3(p, q, u) {
    return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
  }

  function sampleThemeAt(phase) {
    const n = NIGHT_THEMES.length;
    const pos = ((phase % n) + n) % n;
    const i0 = Math.floor(pos);
    const i1 = (i0 + 1) % n;
    const frac = pos - i0;
    const sm = frac * frac * (3 - 2 * frac);
    const a = NIGHT_THEMES[i0];
    const b = NIGHT_THEMES[i1];
    return {
      core: mix3(a.core, b.core, sm),
      mid:  mix3(a.mid,  b.mid,  sm),
      wash: mix3(a.wash, b.wash, sm),
      neb:  mix3(a.neb,  b.neb,  sm),
      b1:   mix3(a.b1,   b.b1,   sm),
      b2:   mix3(a.b2,   b.b2,   sm)
    };
  }

  function sampleEyeAt(phase) {
    const n = EYE_THEMES.length;
    const pos = ((phase % n) + n) % n;
    const i0 = Math.floor(pos);
    const i1 = (i0 + 1) % n;
    const frac = pos - i0;
    const sm = frac * frac * (3 - 2 * frac);
    const a = EYE_THEMES[i0];
    const b = EYE_THEMES[i1];
    return {
      iris: mix3(a.iris, b.iris, sm),
      glow: mix3(a.glow, b.glow, sm)
    };
  }

  function currentBasePhase() {
    const auto = Math.max(0, t - HOLD_START_SEC) * FLOW_SPEED;
    return auto + themeOffset;
  }

  function syncThemeCss(forceCss) {
    themeOffset += (themeOffsetTarget - themeOffset) * 0.075;
    eyeOffset += (eyeOffsetTarget - eyeOffset) * 0.09;
    const base = currentBasePhase();
    const eyePhase = Math.max(0, t - 2.0) * EYE_FLOW_SPEED + eyeOffset;
    const cur = sampleThemeAt(base);
    const eye = sampleEyeAt(eyePhase);
    if (heroHost && (forceCss || (cssFrame++ % 4 === 0))) {
      heroHost.style.setProperty('--g-c1', `${Math.round(cur.mid[0] * 255)},${Math.round(cur.mid[1] * 255)},${Math.round(cur.mid[2] * 255)}`);
      heroHost.style.setProperty('--g-c2', `${Math.round(cur.wash[0] * 255)},${Math.round(cur.wash[1] * 255)},${Math.round(cur.wash[2] * 255)}`);
      heroHost.style.setProperty('--g-btn1', `${Math.round(cur.b1[0])},${Math.round(cur.b1[1])},${Math.round(cur.b1[2])}`);
      heroHost.style.setProperty('--g-btn2', `${Math.round(cur.b2[0])},${Math.round(cur.b2[1])},${Math.round(cur.b2[2])}`);
    }
    const spread = Math.min(0.26, Math.max(0, base) * 0.78);
    const lead = sampleThemeAt(base + spread);
    const trail = sampleThemeAt(Math.max(0, base - spread));
    return { cur, lead, trail, eye };
  }

  function showFallbackMode() {
    glLost = true;
    glassCanvas.hidden = true;
    if (glassFallback) glassFallback.hidden = false;
  }

  function showWebGLMode() {
    glLost = false;
    glassCanvas.hidden = false;
    if (glassFallback) glassFallback.hidden = true;
  }

  function hasOpenOverlay() {
    return Boolean(global.Tirion && typeof global.Tirion.hasOpenOverlay === 'function' && global.Tirion.hasOpenOverlay());
  }

  const gl = glassCanvas.getContext('webgl', {
    alpha: false,
    antialias: true,
    depth: false,
    powerPreference: 'default'
  });

  if (!gl || gl.isContextLost()) {
    showFallbackMode();
    syncThemeCss(true);
    return;
  }

  const VS = `
    attribute vec2 aPos;
    varying vec2 vScreenUv;
    void main() {
      vScreenUv = aPos * 0.5 + 0.5;
      vScreenUv.y = 1.0 - vScreenUv.y;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
    #else
      precision mediump float;
    #endif
    uniform sampler2D uTex;
    uniform vec2 uCanvasSize;
    uniform float uDpr;
    uniform float uImgAspect;
    uniform float uTime;
    uniform vec2 uTilt;
    uniform vec3 uCoreA;
    uniform vec3 uMidA;
    uniform vec3 uWashA;
    uniform vec3 uCoreB;
    uniform vec3 uMidB;
    uniform vec3 uWashB;
    uniform vec3 uNeb;
    uniform vec3 uEyeIris;
    uniform vec3 uEyeGlow;
    uniform float uMotion;
    varying vec2 vScreenUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.53);
      return fract(p.x * p.y);
    }

    vec2 hash22(vec2 p) {
      return vec2(hash21(p), hash21(p + vec2(41.7, 29.3)));
    }

    /* Crisp multi-layer twinkling starfield (pinpoint sharp on both phone & desktop) */
    vec3 starLayer(vec2 fragPx, float cellPx, float density, float sizePx, float time, vec3 tint) {
      vec2 grid = fragPx / cellPx;
      vec2 id = floor(grid);
      vec2 f = fract(grid);
      float rnd = hash21(id);
      if (rnd > density) return vec3(0.0);

      vec2 jitter = 0.16 + 0.68 * hash22(id + 7.1);
      float d = length((f - jitter) * cellPx);
      float core = smoothstep(sizePx, 0.0, d);
      float halo = smoothstep(sizePx * 3.4, 0.0, d) * 0.26;

      float phase = rnd * 62.83 + id.x * 1.7 + id.y * 2.3;
      float twinkle = 0.68 + 0.32 * sin(time * (0.75 + fract(rnd * 17.3) * 0.9) + phase);
      float bright = (0.45 + 0.55 * fract(rnd * 91.7)) * twinkle;

      vec3 starCol = mix(vec3(0.95, 0.97, 1.0), tint, fract(rnd * 37.1) * 0.45);
      return starCol * (core + halo) * bright;
    }

    float sampleInk(vec2 uv) {
      float inside = smoothstep(0.0, 0.025, uv.x) * smoothstep(1.0, 0.975, uv.x)
                   * smoothstep(0.0, 0.025, uv.y) * smoothstep(1.0, 0.975, uv.y);
      if (inside <= 0.001) return 0.0;
      vec3 src = texture2D(uTex, clamp(uv, 0.001, 0.999)).rgb;
      float lum = dot(src, vec3(0.299, 0.587, 0.114));
      return clamp((0.865 - lum) / 0.81, 0.0, 1.0) * inside;
    }

    void main() {
      vec2 fragPx = vScreenUv * uCanvasSize / max(1.0, uDpr);

      /* 1. Deep nocturnal watchtower night sky gradient + subtle celestial nebula */
      vec3 zenith = vec3(0.014, 0.020, 0.040);
      vec3 horizon = vec3(0.032, 0.048, 0.092);
      vec3 sky = mix(zenith, horizon, smoothstep(0.0, 1.0, vScreenUv.y));

      /* Soft atmospheric aurora/mist glow behind the owl emblem */
      vec2 ctr = vScreenUv - vec2(0.5, 0.48) - uTilt * 0.015;
      float nebMask = exp(-dot(ctr * vec2(1.45, 2.2), ctr * vec2(1.45, 2.2)) * 2.2);
      float nebWave = 0.85 + 0.15 * sin(vScreenUv.x * 4.5 + uTime * 0.35);
      sky += uNeb * nebMask * nebWave * 0.65;

      /* Subtle horizon moon-mist veil */
      float lowMist = smoothstep(0.58, 1.0, vScreenUv.y) * 0.18;
      sky += uNeb * lowMist;

      /* 2. Twinkling 2-layer starfield with opposite parallax */
      vec2 starShift = uTilt * vec2(7.0, 5.0) + vec2(uTime * 0.45 * uMotion, 0.0);
      vec3 stars = vec3(0.0);
      stars += starLayer(fragPx + starShift * 0.45, 24.0, 0.22, 1.05, uTime, uMidA) * 0.72;
      stars += starLayer(fragPx + starShift,        58.0, 0.18, 1.65, uTime, uMidB) * 1.05;
      sky += stars;

      /* 3. Responsive centered TIRION emblem (Owl-T + IRION) */
      float cssW = uCanvasSize.x / max(1.0, uDpr);
      float cssH = uCanvasSize.y / max(1.0, uDpr);
      float targetW = min(cssW * 0.90, 680.0);
      float targetH = targetW / uImgAspect;
      if (targetH > cssH * 0.82) {
        targetH = cssH * 0.82;
        targetW = targetH * uImgAspect;
      }

      vec2 boxOrigin = vec2((cssW - targetW) * 0.5, (cssH - targetH) * 0.5);
      vec2 uv = (fragPx - boxOrigin) / vec2(targetW, targetH);
      uv -= uTilt * 0.008;

      /* Subtle living owl wing-lift & flowing tail sway (keeps IRION letters rock-steady) */
      float edgeSafe = smoothstep(0.01, 0.06, uv.x) * smoothstep(0.99, 0.94, uv.x)
                     * smoothstep(0.01, 0.06, uv.y) * smoothstep(0.99, 0.94, uv.y);
      float wingZone = smoothstep(0.56, 0.42, uv.x) * smoothstep(0.49, 0.34, uv.y);
      float wingSpan = clamp(abs(uv.x - 0.28) / 0.24, 0.0, 1.0);
      float wingFlapY = sin(uTime * 1.35) * 0.0065 * wingSpan * wingSpan * wingZone * edgeSafe * uMotion;

      float tailZone = smoothstep(0.14, 0.22, uv.x) * smoothstep(0.36, 0.30, uv.x)
                     * smoothstep(0.46, 0.62, uv.y);
      float tailSwayX = sin(uv.y * 9.0 - uTime * 1.55) * 0.0040 * tailZone * edgeSafe * uMotion;

      vec2 suv = uv + vec2(tailSwayX, wingFlapY);

      float ink = sampleInk(suv);

      /* Soft 4-tap starlight aura bloom around owl feathers & IRION letters */
      vec2 pxOff = vec2(2.6 / max(1.0, targetW), 2.6 / max(1.0, targetH));
      float glow = 0.25 * (
        sampleInk(suv + vec2( pxOff.x,  pxOff.y)) +
        sampleInk(suv + vec2(-pxOff.x,  pxOff.y)) +
        sampleInk(suv + vec2( pxOff.x, -pxOff.y)) +
        sampleInk(suv + vec2(-pxOff.x, -pxOff.y))
      );

      /* Organic dynamic pigment flow wave across Owl-T -> IRION */
      float flowGrad = clamp(
        suv.x * 0.94 + sin(suv.y * 5.0 - uTime * 0.65) * 0.10 + cos(suv.x * 4.2 + uTime * 0.45) * 0.05,
        0.0, 1.0
      );
      vec3 coreCol = mix(uCoreA, uCoreB, flowGrad);
      vec3 midCol  = mix(uMidA,  uMidB,  flowGrad);
      vec3 washCol = mix(uWashA, uWashB, flowGrad);

      /* Nocturnal celestial ink-light tone map:
         feathered wash edges -> radiant theme midtones -> crisp moonlit core */
      vec3 emblemCol = mix(washCol, midCol, smoothstep(0.08, 0.48, ink));
      emblemCol = mix(emblemCol, coreCol, smoothstep(0.46, 0.90, ink));

      /* Composite soft nocturnal aura + crisp luminous TIRION emblem over starry sky */
      vec3 col = sky;
      col += mix(washCol, midCol, 0.55) * glow * 0.34;
      float alpha = clamp(smoothstep(0.025, 0.10, ink) * pow(ink, 0.80), 0.0, 1.0);
      col = mix(col, emblemCol, alpha);

      /* 4. Sharp predatory lock-on owl eyes with independent dynamic gemstone color */
      vec2 eyeRad = vec2(0.0086, 0.0172);
      vec2 dL = (suv - vec2(0.2746, 0.2356)) / eyeRad;
      vec2 dR = (suv - vec2(0.3013, 0.2353)) / eyeRad;
      float rL = length(dL);
      float rR = length(dR);
      float rEye = min(rL, rR);
      float sideSign = rL < rR ? -1.0 : 1.0;
      vec2 dEye = rL < rR ? dL : dR;

      if (rEye < 2.15) {
        /* Predatory focus rhythm: subtle pupil lock-on constriction + rare dignified blink every ~7.5s */
        float focusLock = 0.5 + 0.5 * sin(uTime * 0.85);
        float eyePulse = 0.90 + 0.10 * focusLock;
        float bCyc = mod(uTime, 7.5);
        float blink = smoothstep(7.28, 7.37, bCyc) * (1.0 - smoothstep(7.37, 7.46, bCyc)) * uMotion;

        /* Subtle gaze tracking (slight downward watchtower lock + gentle scan & pointer follow) */
        vec2 gaze = clamp(
          uTilt * vec2(0.18, 0.12) + vec2(sin(uTime * 0.48) * 0.08 * uMotion, 0.045),
          vec2(-0.20, -0.14),
          vec2(0.20, 0.16)
        );
        vec2 pOff = dEye - gaze;
        float rPupil = length(pOff);

        /* Subtle soft colored glow aura around both sockets (restrained, sharp focus) */
        float softHalo = exp(-rEye * rEye * 1.35) * 0.30 * eyePulse * (1.0 - blink * 0.7);
        col += uEyeIris * softHalo;

        /* Fierce inward-angled raptor hunting brow + subtle lower-lid squint */
        float browY = -0.34 - sideSign * dEye.x * 0.25 + blink * 1.15;
        float upperHood = smoothstep(browY - 0.08, browY + 0.09, dEye.y);
        float lowerSquint = 1.0 - smoothstep(0.68, 0.88, dEye.y - blink * 0.25);
        float eyeDisc = smoothstep(1.03, 0.85, rEye);
        float browInk = 1.0 - smoothstep(-0.28, -0.58, dEye.y) * smoothstep(0.50, 0.82, ink);
        float irisArea = eyeDisc * upperHood * lowerSquint * browInk;

        if (irisArea > 0.001) {
          /* Fierce radial predator iris fibers + blazing inner focus ring + dark outer limbal rim */
          float ang = atan(pOff.y, pOff.x);
          float fibers = 0.82 + 0.18 * sin(ang * 18.0 + rPupil * 5.0);
          float pupilR = mix(0.41, 0.30, focusLock); /* Constricts sharply when locking onto prey */
          float innerRing = exp(-pow((rPupil - (pupilR + 0.14)) / 0.16, 2.0));
          float limbalDark = smoothstep(0.72, 0.98, rEye);

          vec3 irisCol = mix(uEyeIris * 0.78, uEyeGlow * 1.18, innerRing * 0.78) * fibers * eyePulse;
          irisCol *= (1.0 - limbalDark * 0.72);

          /* Realistic cast shadow from the hooded raptor brow over the upper edge of the iris */
          float hoodShadow = smoothstep(browY + 0.04, browY + 0.32, dEye.y);
          irisCol *= (0.48 + 0.52 * hoodShadow);

          /* Razor-sharp pitch-black constricted predator pupil */
          float pupilMask = smoothstep(pupilR + 0.07, pupilR - 0.04, rPupil);
          vec3 eyeFinal = mix(irisCol, vec3(0.012, 0.016, 0.025), pupilMask * 0.98);

          /* Crisp primary glassy catchlight + subtle lower crescent reflection */
          float catch1 = smoothstep(0.21, 0.04, length(pOff - vec2(-0.20, -0.18)));
          float catch2 = smoothstep(0.14, 0.03, length(pOff - vec2(0.22, 0.26))) * 0.38;
          eyeFinal += vec3(1.0, 0.99, 0.96) * (catch1 * 0.95 + catch2) * hoodShadow;

          col = mix(col, eyeFinal, irisArea);
        }
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  }

  let prog = null;
  let quadBuf = null;
  let tex = null;
  let locPos = -1;
  let uTex = null, uCanvasSize = null, uDpr = null, uImgAspect = null, uTime = null, uTilt = null;
  let uCoreA = null, uMidA = null, uWashA = null;
  let uCoreB = null, uMidB = null, uWashB = null, uNeb = null;
  let uEyeIris = null, uEyeGlow = null, uMotion = null;
  let loadedImg = null;
  let curDpr = 1;

  function uploadTexture(img) {
    if (!gl || gl.isContextLost() || !img) return;
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    imgAspect = (img.naturalWidth || 1180) / Math.max(1, img.naturalHeight || 590);
    texReady = true;
  }

  function initGL() {
    if (gl.isContextLost()) return false;
    prog = gl.createProgram();
    const vs = compile(gl.VERTEX_SHADER, VS);
    const fs = compile(gl.FRAGMENT_SHADER, FS);
    if (!prog || !vs || !fs) return false;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);

    quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    locPos = gl.getAttribLocation(prog, 'aPos');
    uTex = gl.getUniformLocation(prog, 'uTex');
    uCanvasSize = gl.getUniformLocation(prog, 'uCanvasSize');
    uDpr = gl.getUniformLocation(prog, 'uDpr');
    uImgAspect = gl.getUniformLocation(prog, 'uImgAspect');
    uTime = gl.getUniformLocation(prog, 'uTime');
    uTilt = gl.getUniformLocation(prog, 'uTilt');
    uCoreA = gl.getUniformLocation(prog, 'uCoreA');
    uMidA = gl.getUniformLocation(prog, 'uMidA');
    uWashA = gl.getUniformLocation(prog, 'uWashA');
    uCoreB = gl.getUniformLocation(prog, 'uCoreB');
    uMidB = gl.getUniformLocation(prog, 'uMidB');
    uWashB = gl.getUniformLocation(prog, 'uWashB');
    uNeb = gl.getUniformLocation(prog, 'uNeb');
    uEyeIris = gl.getUniformLocation(prog, 'uEyeIris');
    uEyeGlow = gl.getUniformLocation(prog, 'uEyeGlow');
    uMotion = gl.getUniformLocation(prog, 'uMotion');

    if (loadedImg) uploadTexture(loadedImg);
    return true;
  }

  if (!initGL()) {
    showFallbackMode();
    syncThemeCss(true);
    return;
  }

  let targetTiltX = 0;
  let targetTiltY = 0;
  let tiltX = 0;
  let tiltY = 0;

  function resize() {
    if (glLost || gl.isContextLost()) return;
    const rect = glassStage.getBoundingClientRect();
    curDpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * curDpr));
    const h = Math.max(1, Math.round(rect.height * curDpr));
    if (glassCanvas.width !== w || glassCanvas.height !== h) {
      glassCanvas.width = w;
      glassCanvas.height = h;
    }
    gl.viewport(0, 0, w, h);
  }

  function render(now) {
    if (!lastTs) lastTs = now;
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    if (!reducedMotion) t += dt;

    const { cur, lead, trail, eye } = syncThemeCss(false);

    if (glLost || gl.isContextLost()) {
      if (!glLost) showFallbackMode();
      return;
    }
    if (!texReady) return;

    tiltX += (targetTiltX - tiltX) * 0.08;
    tiltY += (targetTiltY - tiltY) * 0.08;

    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(uTex, 0);
    gl.uniform2f(uCanvasSize, glassCanvas.width, glassCanvas.height);
    gl.uniform1f(uDpr, curDpr);
    gl.uniform1f(uImgAspect, imgAspect);
    gl.uniform1f(uTime, t);
    gl.uniform2f(uTilt, tiltX, tiltY);
    gl.uniform3f(uCoreA, lead.core[0], lead.core[1], lead.core[2]);
    gl.uniform3f(uMidA,  lead.mid[0],  lead.mid[1],  lead.mid[2]);
    gl.uniform3f(uWashA, lead.wash[0], lead.wash[1], lead.wash[2]);
    gl.uniform3f(uCoreB, trail.core[0], trail.core[1], trail.core[2]);
    gl.uniform3f(uMidB,  trail.mid[0],  trail.mid[1],  trail.mid[2]);
    gl.uniform3f(uWashB, trail.wash[0], trail.wash[1], trail.wash[2]);
    gl.uniform3f(uNeb,   cur.neb[0],    cur.neb[1],    cur.neb[2]);
    gl.uniform3f(uEyeIris, eye.iris[0], eye.iris[1], eye.iris[2]);
    gl.uniform3f(uEyeGlow, eye.glow[0], eye.glow[1], eye.glow[2]);
    gl.uniform1f(uMotion, reducedMotion ? 0.0 : 1.0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function shouldRun() {
    return texReady && !reducedMotion && stageVisible && !document.hidden && !hasOpenOverlay();
  }
  function tick(now) {
    rafId = 0;
    if (!shouldRun()) return;
    render(now);
    rafId = requestAnimationFrame(tick);
  }
  function syncLoop() {
    if (shouldRun()) {
      if (!rafId) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  if (glassFallback) glassFallback.hidden = false;
  syncThemeCss(true);

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    loadedImg = img;
    uploadTexture(img);
    showWebGLMode();
    resize();
    render(performance.now());
    syncLoop();
  };
  img.onerror = () => {
    showFallbackMode();
  };
  img.src = ART_SRC;

  let tapX = 0;
  let tapY = 0;
  glassStage.addEventListener('pointerdown', (e) => {
    tapX = e.clientX;
    tapY = e.clientY;
  }, { passive: true });
  glassStage.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - tapX, e.clientY - tapY) < 12) {
      themeOffsetTarget += 1;
      eyeOffsetTarget += 1;
      if (reducedMotion && texReady) {
        themeOffset = themeOffsetTarget;
        eyeOffset = eyeOffsetTarget;
        cssFrame = 0;
        render(performance.now());
      }
    }
  }, { passive: true });
  glassStage.addEventListener('pointermove', (e) => {
    const r = glassStage.getBoundingClientRect();
    targetTiltX = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
    targetTiltY = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
  }, { passive: true });
  glassStage.addEventListener('pointerleave', () => {
    targetTiltX = 0;
    targetTiltY = 0;
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    const ioHero = new IntersectionObserver((entries) => {
      stageVisible = entries[0].isIntersecting;
      syncLoop();
    }, { threshold: 0.05 });
    ioHero.observe(glassStage);
  }

  glassCanvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showFallbackMode();
  }, false);

  glassCanvas.addEventListener('webglcontextrestored', () => {
    if (initGL() && texReady) {
      showWebGLMode();
      resize();
      render(performance.now());
      syncLoop();
    }
  }, false);

  window.addEventListener('pageshow', () => {
    if (gl.isContextLost()) {
      showFallbackMode();
    } else if (glLost && initGL() && texReady) {
      showWebGLMode();
      resize();
      render(performance.now());
    }
    syncLoop();
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && gl.isContextLost()) {
      showFallbackMode();
    }
    syncLoop();
  });

  const bodyMut = new MutationObserver(syncLoop);
  bodyMut.observe(document.body, { attributes: true, attributeFilter: ['style'] });
  window.addEventListener('resize', () => {
    resize();
    render(performance.now());
  }, { passive: true });
})(window);
