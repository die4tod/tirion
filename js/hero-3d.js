/* =====================================================================
   WearAll.id — Real-Time 60fps WebGL 3D Sculpted Liquid-Chrome 'W' Hero
   ===================================================================== */
(function (global) {
  'use strict';

  const glassStage = document.getElementById('glassStage');
  const glassCanvas = document.getElementById('glassCanvas');
  const glassFallback = document.getElementById('glassFallback');

  if (!glassStage || !glassCanvas) return;

  /* 4 curated dynamic WearAll.id accent aura themes (starts in Electric Sapphire Chrome) */
  const HERO_THEMES = [
    { a: [0.34, 0.66, 1.00], b: [0.12, 0.40, 0.98], c: [0.96, 0.98, 1.00], b1: [0, 113, 227],   b2: [41, 151, 255] },
    { a: [0.24, 0.88, 0.68], b: [0.08, 0.62, 0.46], c: [0.94, 0.99, 0.97], b1: [15, 138, 98],   b2: [40, 184, 136] },
    { a: [0.98, 0.72, 0.38], b: [0.84, 0.42, 0.14], c: [1.00, 0.96, 0.92], b1: [196, 82, 24],   b2: [235, 122, 58] },
    { a: [0.42, 0.86, 1.00], b: [0.34, 0.52, 0.98], c: [0.96, 0.99, 1.00], b1: [10, 125, 184],  b2: [56, 182, 235] }
  ];
  const heroHost = glassStage.closest('.hero-glass');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let themeOffset = 0;
  let themeOffsetTarget = 0;
  let cssFrame = 0;
  let t = 0;
  let lastTs = 0;
  let stageVisible = true;
  let rafId = 0;
  let glLost = false;

  function mix3(p, q, u) {
    return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
  }

  function computePalette(forceCss) {
    themeOffset += (themeOffsetTarget - themeOffset) * 0.065;
    const pos = ((t * 0.075 + themeOffset) % HERO_THEMES.length + HERO_THEMES.length) % HERO_THEMES.length;
    const i0 = Math.floor(pos);
    const i1 = (i0 + 1) % HERO_THEMES.length;
    const frac = pos - i0;
    const sm = frac * frac * (3 - 2 * frac);
    const th0 = HERO_THEMES[i0];
    const th1 = HERO_THEMES[i1];
    const colA = mix3(th0.a, th1.a, sm);
    const colB = mix3(th0.b, th1.b, sm);
    const colC = mix3(th0.c, th1.c, sm);
    if (heroHost && (forceCss || (cssFrame++ % 4 === 0))) {
      const b1 = mix3(th0.b1, th1.b1, sm);
      const b2 = mix3(th0.b2, th1.b2, sm);
      heroHost.style.setProperty('--g-c1', `${Math.round(colA[0] * 255)},${Math.round(colA[1] * 255)},${Math.round(colA[2] * 255)}`);
      heroHost.style.setProperty('--g-c2', `${Math.round(colB[0] * 255)},${Math.round(colB[1] * 255)},${Math.round(colB[2] * 255)}`);
      heroHost.style.setProperty('--g-btn1', `${Math.round(b1[0])},${Math.round(b1[1])},${Math.round(b1[2])}`);
      heroHost.style.setProperty('--g-btn2', `${Math.round(b2[0])},${Math.round(b2[1])},${Math.round(b2[2])}`);
    }
    return { colA, colB, colC };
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
    return Boolean(global.WearAll && typeof global.WearAll.hasOpenOverlay === 'function' && global.WearAll.hasOpenOverlay());
  }

  const gl = glassCanvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    depth: true,
    powerPreference: 'default'
  });

  if (!gl || gl.isContextLost()) {
    showFallbackMode();
    computePalette(true);
    return;
  }

  const VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec2 aUv;
    uniform mat4 uProj;
    uniform mat4 uModel;
    uniform float uMirrorY;
    uniform float uIsMirror;
    uniform float uIsGlow;
    uniform float uIsEye;
    uniform float uTime;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUv;
    varying float vFloorDist;
    void main() {
      vec3 p = aPos;
      if (uIsGlow > 0.5) {
        p += aNorm * (uIsEye > 0.5 ? 0.014 : 0.032);
      }
      vec4 wp = uModel * vec4(p, 1.0);
      vec3 wn = normalize(mat3(uModel) * aNorm);
      if (uIsMirror > 0.5) {
        vFloorDist = max(0.0, wp.y - uMirrorY);
        wp.y = 2.0 * uMirrorY - wp.y;
        wn.y = -wn.y;
      } else {
        vFloorDist = 0.0;
      }
      vWorldPos = wp.xyz;
      vNormal = wn;
      vUv = aUv;
      gl_Position = uProj * wp;
    }
  `;

  const FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
    #else
      precision mediump float;
    #endif
    uniform vec3 uCamPos;
    uniform float uTime;
    uniform float uIsMirror;
    uniform float uIsGlow;
    uniform float uIsEye;
    uniform float uMirrorY;
    uniform vec3 uColA;
    uniform vec3 uColB;
    uniform vec3 uColC;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUv;
    varying float vFloorDist;

    /* Analytical dark-studio liquid-chrome softbox environment */
    vec3 studioEnv(vec3 R, float time) {
      float drift = sin(R.x * 1.8 + time * 0.45) * 0.04;
      float ry = R.y + drift;

      /* Deep obsidian studio backdrop */
      vec3 env = vec3(0.012, 0.015, 0.022);

      /* Overhead bright chrome softbox strip (creates sleek flowing silver highlights) */
      float topBand = smoothstep(0.30, 0.52, ry) * (1.0 - smoothstep(0.68, 0.88, ry));
      float topZenith = smoothstep(0.74, 0.96, ry);
      float xMod = 0.72 + 0.28 * cos(R.x * 2.4 - time * 0.35);
      env += uColC * (topBand * 1.15 * xMod + topZenith * 0.55);

      /* Crisp high-contrast dark equatorial stripe right across the chrome core */
      float darkBelt = 1.0 - smoothstep(0.02, 0.26, abs(ry - 0.02));
      env *= (1.0 - darkBelt * 0.88);

      /* Secondary lower silver reflection ribbon */
      float lowBand = smoothstep(-0.62, -0.36, ry) * (1.0 - smoothstep(-0.22, -0.06, ry));
      env += mix(uColC, uColA, 0.38) * lowBand * 0.78;

      /* Subtle dynamic floor bounce glow on underside */
      float floorBounce = smoothstep(-0.35, -0.92, ry);
      env += mix(uColB, uColA, 0.6) * floorBounce * 0.45;

      return env;
    }

    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(uCamPos - vWorldPos);
      float NdotV = max(abs(dot(N, V)), 0.0);
      float fresnel = pow(1.0 - NdotV, 2.7);

      /* Pass 3: Soft electric outer silhouette aura + restrained eye glow (additive) */
      if (uIsGlow > 0.5) {
        if (uIsEye > 0.5) {
          float pulse = 0.94 + 0.06 * sin(uTime * 1.8);
          float halo = pow(NdotV, 2.6) * 0.22 * pulse;
          vec3 glowCol = mix(uColB, uColA, 0.75);
          gl_FragColor = vec4(glowCol, halo);
          return;
        }
        float rimGlow = pow(1.0 - NdotV, 2.5) * 0.56;
        vec3 glowCol = mix(uColB, uColA, 0.58) * rimGlow;
        gl_FragColor = vec4(glowCol, rimGlow);
        return;
      }

      /* Sculpted snake eye: dark almond rim, luminous theme-colored iris, sharp vertical slit pupil, crisp catchlight */
      if (uIsEye > 0.5) {
        vec2 ep = vUv;
        float r2 = dot(ep, ep);
        float irisRing = smoothstep(1.05, 0.35, r2);
        float pulse = 0.94 + 0.06 * sin(uTime * 1.8);

        /* Vivid translucent jewel iris (restrained brightness, no white blowout) */
        vec3 deepIris = uColB * 0.65;
        vec3 midIris = mix(uColB, uColA, 0.85) * 1.25;
        vec3 innerGlow = mix(uColA, uColC, 0.42) * 1.18;
        vec3 eyeCol = mix(deepIris, midIris, smoothstep(0.92, 0.32, r2));
        eyeCol = mix(eyeCol, innerGlow, smoothstep(0.42, 0.08, r2)) * pulse;

        /* Crisp dark almond eyelid border for clear eye definition */
        float borderDark = smoothstep(0.68, 0.98, r2);
        eyeCol *= (1.0 - borderDark * 0.82);

        /* Sleek vertical reptile slit pupil in center */
        float slitHalfW = 0.145 * max(0.0, 1.0 - 0.88 * ep.y * ep.y);
        float pupilMask = (1.0 - smoothstep(slitHalfW * 0.55, slitHalfW + 0.055, abs(ep.x)))
                        * (1.0 - smoothstep(0.68, 0.86, abs(ep.y)));
        eyeCol = mix(eyeCol, vec3(0.015, 0.02, 0.03), pupilMask * 0.96);

        /* Subtle glossy dome reflection & single pinpoint crystal catchlight */
        vec3 Leye = normalize(vec3(-0.38, 0.82, 0.92));
        float glint = pow(max(dot(N, normalize(Leye + V)), 0.0), 96.0);
        float catchDot = smoothstep(0.18, 0.04, length(ep - vec2(-0.22, 0.24)));
        eyeCol += uColC * (glint * 0.72 + catchDot * 0.85);
        eyeCol += uColA * pow(1.0 - NdotV, 2.8) * 0.25 * irisRing;

        float alpha = 1.0;
        if (uIsMirror > 0.5) {
          float fade = exp(-vFloorDist * 2.05) * 0.45;
          eyeCol *= fade;
          alpha = clamp(fade * 1.25, 0.0, 0.55);
        }
        gl_FragColor = vec4(eyeCol, alpha);
        return;
      }

      vec3 R = reflect(-V, N);
      vec3 env = studioEnv(R, uTime);

      /* Precision 3-point liquid-chrome specular streaks */
      vec3 L1 = normalize(vec3(-0.42, 0.84, 0.88));
      vec3 L2 = normalize(vec3(0.48, 0.78, 0.86));
      vec3 L3 = normalize(vec3(0.00, -0.82, 0.64));

      vec3 H1 = normalize(L1 + V);
      vec3 H2 = normalize(L2 + V);
      vec3 H3 = normalize(L3 + V);

      float sharp = uIsMirror > 0.5 ? 18.0 : 92.0;
      float spec1 = pow(max(dot(N, H1), 0.0), sharp);
      float spec2 = pow(max(dot(N, H2), 0.0), sharp * 0.72);
      float spec3 = pow(max(dot(N, H3), 0.0), 22.0);

      /* Pure liquid-chrome base + blazing specular glints */
      vec3 col = env * 0.92;
      col += uColC * (spec1 * 1.15 + spec2 * 0.95);
      col += mix(uColA, uColC, 0.45) * spec3 * 0.48;

      /* Electric dynamic rim light hugging the outer edges */
      vec3 rimTint = mix(uColB, uColA, 0.55 + 0.35 * sin(vUv.x * 6.283 - uTime * 0.55));
      col += rimTint * fresnel * 1.08;
      col += uColC * pow(1.0 - NdotV, 5.2) * 0.72;

      /* Subtle floor horizon glow reflected onto lower valleys */
      float nearFloor = smoothstep(0.42, 0.0, abs(vWorldPos.y - uMirrorY));
      float downFacing = smoothstep(0.25, -0.85, N.y);
      col += uColA * nearFloor * downFacing * 0.55;

      float alpha = 1.0;
      if (uIsMirror > 0.5) {
        float fade = exp(-vFloorDist * 2.05) * 0.48;
        col *= fade;
        alpha = clamp(fade * 1.25, 0.0, 0.58);
      }

      gl_FragColor = vec4(col, alpha);
    }
  `;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  }

  let prog = null;
  let ribbonMesh = null;
  let eyeMesh = null;
  let locPos = -1, locNor = -1, locUv = -1;
  let uProj = null, uModel = null, uCamPos = null, uTime = null;
  let uMirrorY = null, uIsMirror = null, uIsGlow = null, uIsEye = null;
  let uColA = null, uColB = null, uColC = null;

  /* Sculpted chrome 'W' emblem: stylized head on left, sleek liquid-chrome 'W' body, tapered tail on right */
  const CTRL = [
    [-1.36,  0.41,  0.19],
    [-1.14,  0.51,  0.07],
    [-0.95,  0.50,  0.00],
    [-0.78,  0.04,  0.04],
    [-0.62, -0.46,  0.08],
    [-0.38, -0.46,  0.08],
    [-0.22,  0.02,  0.01],
    [-0.10,  0.36, -0.04],
    [ 0.10,  0.36, -0.04],
    [ 0.22,  0.02,  0.01],
    [ 0.38, -0.46,  0.08],
    [ 0.62, -0.46,  0.08],
    [ 0.78,  0.04,  0.04],
    [ 0.96,  0.50,  0.00],
    [ 1.15,  0.48,  0.01],
    [ 1.32,  0.30,  0.03]
  ];

  /* Centripetal Catmull-Rom (alpha = 0.5) + arc-length resampling + Gaussian fairing (min R/r = 1.28) */
  function lerp3(a, b, f) {
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  function dist3(a, b) {
    return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  function catmullCentripetal(p0, p1, p2, p3, u) {
    const t0 = 0;
    const t1 = t0 + Math.pow(Math.max(dist3(p0, p1), 1e-4), 0.5);
    const t2 = t1 + Math.pow(Math.max(dist3(p1, p2), 1e-4), 0.5);
    const t3 = t2 + Math.pow(Math.max(dist3(p2, p3), 1e-4), 0.5);
    const tVal = t1 + u * (t2 - t1);
    const A1 = lerp3(p0, p1, (tVal - t0) / (t1 - t0));
    const A2 = lerp3(p1, p2, (tVal - t1) / (t2 - t1));
    const A3 = lerp3(p2, p3, (tVal - t2) / (t3 - t2));
    const B1 = lerp3(A1, A2, (tVal - t0) / (t2 - t0));
    const B2 = lerp3(A2, A3, (tVal - t1) / (t3 - t1));
    return lerp3(B1, B2, (tVal - t1) / (t2 - t1));
  }

  function sampleSpineUniform(steps) {
    const segs = CTRL.length - 1;
    const pStart = [2 * CTRL[0][0] - CTRL[1][0], 2 * CTRL[0][1] - CTRL[1][1], 2 * CTRL[0][2] - CTRL[1][2]];
    const pEnd = [2 * CTRL[segs][0] - CTRL[segs - 1][0], 2 * CTRL[segs][1] - CTRL[segs - 1][1], 2 * CTRL[segs][2] - CTRL[segs - 1][2]];
    const dense = [];
    const densePerSeg = 48;
    for (let i = 0; i < segs; i++) {
      const p0 = i === 0 ? pStart : CTRL[i - 1];
      const p1 = CTRL[i];
      const p2 = CTRL[i + 1];
      const p3 = i + 2 > segs ? pEnd : CTRL[i + 2];
      for (let k = 0; k < densePerSeg; k++) {
        dense.push(catmullCentripetal(p0, p1, p2, p3, k / densePerSeg));
      }
    }
    dense.push(CTRL[segs]);

    const cum = [0];
    for (let i = 1; i < dense.length; i++) {
      cum.push(cum[i - 1] + dist3(dense[i - 1], dense[i]));
    }
    const totalLen = cum[cum.length - 1];
    let pts = [];
    let cursor = 0;
    for (let i = 0; i <= steps; i++) {
      const target = (i / steps) * totalLen;
      while (cursor < cum.length - 2 && cum[cursor + 1] < target) cursor++;
      const span = Math.max(1e-6, cum[cursor + 1] - cum[cursor]);
      pts.push(lerp3(dense[cursor], dense[cursor + 1], (target - cum[cursor]) / span));
    }

    for (let pass = 0; pass < 14; pass++) {
      const nxt = [pts[0].slice()];
      for (let i = 1; i < steps; i++) {
        nxt.push([
          0.25 * pts[i - 1][0] + 0.5 * pts[i][0] + 0.25 * pts[i + 1][0],
          0.25 * pts[i - 1][1] + 0.5 * pts[i][1] + 0.25 * pts[i + 1][1],
          0.25 * pts[i - 1][2] + 0.5 * pts[i][2] + 0.25 * pts[i + 1][2]
        ]);
      }
      nxt.push(pts[steps].slice());
      pts = nxt;
    }
    return pts;
  }

  function norm3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function cross3(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }

  function profileAt(u) {
    /* Base W body with subtle center refinement + sleek right tail taper */
    const tailT = Math.min(1, (1 - u) / 0.16);
    const tailEase = tailT * tailT * (3 - 2 * tailT);
    const centerDip = 1 - 0.13 * Math.exp(-Math.pow((u - 0.5) / 0.11, 2));
    const baseR = (0.015 + 0.097 * tailEase) * centerDip;

    /* Sculpted diamond head (u in [0..0.10]) + sleek neck taper around u=0.098 */
    const snoutT = Math.min(1, u / 0.048);
    const snoutEase = snoutT * snoutT * (3 - 2 * snoutT);
    const cheek = Math.exp(-Math.pow((u - 0.050) / 0.023, 2));
    const neckDip = Math.exp(-Math.pow((u - 0.098) / 0.026, 2));
    const headMask = Math.exp(-Math.pow((u - 0.036) / 0.046, 2));

    const rUp = baseR * (0.28 + 0.72 * snoutEase) * (1 - 0.22 * headMask - 0.24 * neckDip);
    const rSide = baseR * (0.38 + 0.62 * snoutEase) * (1 + 0.38 * cheek - 0.28 * neckDip);
    return { rUp, rSide, headMask };
  }

  function computeFrames(spine) {
    const N = spine.length;
    const tangents = [];
    const normals = [];
    const binormals = [];
    for (let i = 0; i < N; i++) {
      const prev = spine[Math.max(0, i - 1)];
      const next = spine[Math.min(N - 1, i + 1)];
      tangents.push(norm3([next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]]));
    }
    const t0 = tangents[0];
    let nVec = norm3([-t0[1] * t0[0], 1 - t0[1] * t0[1], -t0[1] * t0[2]]);
    for (let i = 0; i < N; i++) {
      const T = tangents[i];
      const dot = nVec[0] * T[0] + nVec[1] * T[1] + nVec[2] * T[2];
      nVec = norm3([nVec[0] - dot * T[0], nVec[1] - dot * T[1], nVec[2] - dot * T[2]]);
      const B = norm3(cross3(T, nVec));
      normals.push(nVec);
      binormals.push(B);
    }
    return { tangents, normals, binormals };
  }

  function surfacePoint(c, Nf, Bf, prof, ang) {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const jawFlat = ca < 0 ? (1 - 0.24 * prof.headMask) : (1 + 0.06 * prof.headMask * Math.pow(ca, 2));
    const browSculpt = 1 + 0.08 * prof.headMask * Math.cos(2 * ang);
    const upOff = ca * prof.rUp * jawFlat;
    const sideOff = sa * prof.rSide * browSculpt;
    return [
      c[0] + Nf[0] * upOff + Bf[0] * sideOff,
      c[1] + Nf[1] * upOff + Bf[1] * sideOff,
      c[2] + Nf[2] * upOff + Bf[2] * sideOff
    ];
  }

  function makeBuf(arr, target) {
    const buf = gl.createBuffer();
    gl.bindBuffer(target, buf);
    gl.bufferData(target, target === gl.ELEMENT_ARRAY_BUFFER ? new Uint16Array(arr) : new Float32Array(arr), gl.STATIC_DRAW);
    return buf;
  }

  function buildLiquidChromeMesh(spine, frames, radialSegs) {
    const N = spine.length;
    const { normals, binormals } = frames;
    const profs = [];
    for (let i = 0; i < N; i++) profs.push(profileAt(i / (N - 1)));

    const stride = radialSegs + 1;
    const grid = new Array(N * stride);
    for (let i = 0; i < N; i++) {
      const c = spine[i];
      const Nf = normals[i];
      const Bf = binormals[i];
      const pr = profs[i];
      for (let j = 0; j <= radialSegs; j++) {
        const ang = (j / radialSegs) * Math.PI * 2;
        grid[i * stride + j] = surfacePoint(c, Nf, Bf, pr, ang);
      }
    }

    const pos = [];
    const nor = [];
    const uv = [];
    const idx = [];

    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const iPrev = Math.max(0, i - 1);
      const iNext = Math.min(N - 1, i + 1);
      for (let j = 0; j <= radialSegs; j++) {
        const v = j / radialSegs;
        const p = grid[i * stride + j];
        const pU0 = grid[iPrev * stride + j];
        const pU1 = grid[iNext * stride + j];
        const jPrev = (j - 1 + radialSegs) % radialSegs;
        const jNext = (j + 1) % radialSegs;
        const pV0 = grid[i * stride + jPrev];
        const pV1 = grid[i * stride + jNext];
        const dU = [pU1[0] - pU0[0], pU1[1] - pU0[1], pU1[2] - pU0[2]];
        const dV = [pV1[0] - pV0[0], pV1[1] - pV0[1], pV1[2] - pV0[2]];
        let sn = norm3(cross3(dV, dU));
        const out = [p[0] - spine[i][0], p[1] - spine[i][1], p[2] - spine[i][2]];
        if (sn[0] * out[0] + sn[1] * out[1] + sn[2] * out[2] < 0) sn = [-sn[0], -sn[1], -sn[2]];
        pos.push(p[0], p[1], p[2]);
        nor.push(sn[0], sn[1], sn[2]);
        uv.push(u, v);
      }
    }
    for (let i = 0; i < N - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * stride + j;
        const b = a + stride;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }

    function appendEllipsoidCap(center, T, Nf, Bf, rLong, rUp, rSide, uVal, dirSign) {
      const rings = 10;
      const segs = 20;
      const base = pos.length / 3;
      for (let ri = 0; ri <= rings; ri++) {
        const phi = (ri / rings) * Math.PI * 0.5;
        const cp = Math.cos(phi);
        const sp = Math.sin(phi);
        for (let si = 0; si <= segs; si++) {
          const th = (si / segs) * Math.PI * 2;
          const ct = Math.cos(th);
          const st = Math.sin(th);
          const dT = dirSign * sp * rLong;
          const dN = cp * ct * rUp;
          const dB = cp * st * rSide;
          const px = center[0] + T[0] * dT + Nf[0] * dN + Bf[0] * dB;
          const py = center[1] + T[1] * dT + Nf[1] * dN + Bf[1] * dB;
          const pz = center[2] + T[2] * dT + Nf[2] * dN + Bf[2] * dB;
          const nx = T[0] * (dirSign * sp / Math.max(rLong, 1e-4)) + Nf[0] * (cp * ct / Math.max(rUp, 1e-4)) + Bf[0] * (cp * st / Math.max(rSide, 1e-4));
          const ny = T[1] * (dirSign * sp / Math.max(rLong, 1e-4)) + Nf[1] * (cp * ct / Math.max(rUp, 1e-4)) + Bf[1] * (cp * st / Math.max(rSide, 1e-4));
          const nz = T[2] * (dirSign * sp / Math.max(rLong, 1e-4)) + Nf[2] * (cp * ct / Math.max(rUp, 1e-4)) + Bf[2] * (cp * st / Math.max(rSide, 1e-4));
          const nn = norm3([nx, ny, nz]);
          pos.push(px, py, pz);
          nor.push(nn[0], nn[1], nn[2]);
          uv.push(uVal, si / segs);
        }
      }
      const sStride = segs + 1;
      for (let ri = 0; ri < rings; ri++) {
        for (let si = 0; si < segs; si++) {
          const a = base + ri * sStride + si;
          const b = a + sStride;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    const p0 = profs[0];
    appendEllipsoidCap(spine[0], frames.tangents[0], normals[0], binormals[0], 0.036, p0.rUp, p0.rSide, 0.0, -1);
    const pEnd = profs[N - 1];
    appendEllipsoidCap(spine[N - 1], frames.tangents[N - 1], normals[N - 1], binormals[N - 1], pEnd.rUp * 1.4, pEnd.rUp, pEnd.rSide, 1.0, 1);

    return {
      pos: makeBuf(pos, gl.ARRAY_BUFFER),
      nor: makeBuf(nor, gl.ARRAY_BUFFER),
      uv: makeBuf(uv, gl.ARRAY_BUFFER),
      idx: makeBuf(idx, gl.ELEMENT_ARRAY_BUFFER),
      count: idx.length
    };
  }

  function buildEmblemEyesMesh(spine, frames) {
    /* 2 sleek almond crystal eyes set symmetrically along the upper brow temples */
    const N = spine.length;
    const uEye = 0.052;
    const iEye = Math.round(uEye * (N - 1));
    const c = spine[iEye];
    const T = frames.tangents[iEye];
    const Nf = frames.normals[iEye];
    const Bf = frames.binormals[iEye];
    const pr = profileAt(uEye);

    const pos = [];
    const nor = [];
    const uv = [];
    const idx = [];

    function addEye(sideSign) {
      /* Set right on the dark obsidian temple cheek for maximum luminous contrast */
      const ang = sideSign * (86 * Math.PI / 180);
      const surf = surfacePoint(c, Nf, Bf, pr, ang);
      const outDir = norm3([surf[0] - c[0], surf[1] - c[1], surf[2] - c[2]]);
      const ec = [
        surf[0] + outDir[0] * 0.005,
        surf[1] + outDir[1] * 0.005,
        surf[2] + outDir[2] * 0.005
      ];
      /* Sleek almond slanted ~12 deg toward snout for fierce sculpted gaze */
      const eZ = outDir;
      const eX0 = T;
      const eY0 = norm3(cross3(eZ, eX0));
      const sl = sideSign * 0.20;
      const cs = Math.cos(sl), sn = Math.sin(sl);
      const eX = norm3([eX0[0] * cs + eY0[0] * sn, eX0[1] * cs + eY0[1] * sn, eX0[2] * cs + eY0[2] * sn]);
      const eY = norm3(cross3(eZ, eX));
      const rX = 0.046;
      const rY = 0.0185;
      const rZ = 0.019;

      const rings = 12;
      const segs = 20;
      const base = pos.length / 3;
      for (let ri = 0; ri <= rings; ri++) {
        const phi = (ri / rings) * Math.PI;
        const sp = Math.sin(phi);
        const cp = Math.cos(phi);
        for (let si = 0; si <= segs; si++) {
          const th = (si / segs) * Math.PI * 2;
          const ct = Math.cos(th);
          const st = Math.sin(th);
          const lx = sp * ct * rX;
          const ly = cp * rY;
          const lz = sp * st * rZ;
          pos.push(
            ec[0] + eX[0] * lx + eY[0] * ly + eZ[0] * lz,
            ec[1] + eX[1] * lx + eY[1] * ly + eZ[1] * lz,
            ec[2] + eX[2] * lx + eY[2] * ly + eZ[2] * lz
          );
          const nn = norm3([
            eX[0] * (sp * ct / rX) + eY[0] * (cp / rY) + eZ[0] * (sp * st / rZ),
            eX[1] * (sp * ct / rX) + eY[1] * (cp / rY) + eZ[1] * (sp * st / rZ),
            eX[2] * (sp * ct / rX) + eY[2] * (cp / rY) + eZ[2] * (sp * st / rZ)
          ]);
          nor.push(nn[0], nn[1], nn[2]);
          /* Pass normalized local almond eye coords (ex, ey) for crisp iris + vertical slit pupil */
          uv.push(sp * ct, cp);
        }
      }
      const sStride = segs + 1;
      for (let ri = 0; ri < rings; ri++) {
        for (let si = 0; si < segs; si++) {
          const a = base + ri * sStride + si;
          const b = a + sStride;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    addEye(1);
    addEye(-1);

    return {
      pos: makeBuf(pos, gl.ARRAY_BUFFER),
      nor: makeBuf(nor, gl.ARRAY_BUFFER),
      uv: makeBuf(uv, gl.ARRAY_BUFFER),
      idx: makeBuf(idx, gl.ELEMENT_ARRAY_BUFFER),
      count: idx.length
    };
  }

  const spine = sampleSpineUniform(360);
  const frames = computeFrames(spine);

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

    ribbonMesh = buildLiquidChromeMesh(spine, frames, 48);
    eyeMesh = buildEmblemEyesMesh(spine, frames);

    locPos = gl.getAttribLocation(prog, 'aPos');
    locNor = gl.getAttribLocation(prog, 'aNorm');
    locUv = gl.getAttribLocation(prog, 'aUv');
    uProj = gl.getUniformLocation(prog, 'uProj');
    uModel = gl.getUniformLocation(prog, 'uModel');
    uCamPos = gl.getUniformLocation(prog, 'uCamPos');
    uTime = gl.getUniformLocation(prog, 'uTime');
    uMirrorY = gl.getUniformLocation(prog, 'uMirrorY');
    uIsMirror = gl.getUniformLocation(prog, 'uIsMirror');
    uIsGlow = gl.getUniformLocation(prog, 'uIsGlow');
    uIsEye = gl.getUniformLocation(prog, 'uIsEye');
    uColA = gl.getUniformLocation(prog, 'uColA');
    uColB = gl.getUniformLocation(prog, 'uColB');
    uColC = gl.getUniformLocation(prog, 'uColC');
    return true;
  }

  if (!initGL()) {
    showFallbackMode();
    computePalette(true);
    return;
  }

  showWebGLMode();

  function bindMesh(m) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.pos);
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, m.nor);
    gl.enableVertexAttribArray(locNor);
    gl.vertexAttribPointer(locNor, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, m.uv);
    gl.enableVertexAttribArray(locUv);
    gl.vertexAttribPointer(locUv, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx);
  }

  function perspective(fovRad, aspectRatio, near, far) {
    const f = 1 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspectRatio, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function modelMatrix(tx, ty, tz, rx, ry, rz) {
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const cz = Math.cos(rz), sz = Math.sin(rz);
    return new Float32Array([
      cy * cz, cy * sz, -sy, 0,
      sx * sy * cz - cx * sz, sx * sy * sz + cx * cz, sx * cy, 0,
      cx * sy * cz + sx * sz, cx * sy * sz - sx * cz, cx * cy, 0,
      tx, ty, tz, 1
    ]);
  }

  const FOV_RAD = 36 * Math.PI / 180;
  const MIRROR_Y = -0.455;
  let aspect = 1.6;
  let camZ = 3.75;
  let targetTiltX = 0;
  let targetTiltY = 0;
  let tiltX = 0;
  let tiltY = 0;

  function resize() {
    if (glLost || gl.isContextLost()) return;
    const rect = glassStage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (glassCanvas.width !== w || glassCanvas.height !== h) {
      glassCanvas.width = w;
      glassCanvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    aspect = rect.width / Math.max(1, rect.height);
    camZ = Math.max(3.65, 5.25 / Math.max(aspect, 0.55));
    const f = 1 / Math.tan(FOV_RAD / 2);
    const yNdc = (f * MIRROR_Y) / camZ;
    const horizonPct = (0.5 * (1 - yNdc)) * 100;
    glassStage.style.setProperty('--horizon-y', `${horizonPct.toFixed(2)}%`);
  }

  function render(now) {
    if (!lastTs) lastTs = now;
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    if (!reducedMotion) t += dt;

    const { colA, colB, colC } = computePalette(false);

    if (glLost || gl.isContextLost()) {
      if (!glLost) showFallbackMode();
      return;
    }

    tiltX += (targetTiltX - tiltX) * 0.08;
    tiltY += (targetTiltY - tiltY) * 0.08;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);

    const proj = perspective(FOV_RAD, aspect, 0.1, 30.0);
    const floatY = 0.160 + Math.sin(t * 0.72) * 0.010;
    const rx = Math.sin(t * 0.44) * 0.035 + tiltY * 0.16;
    const ry = Math.sin(t * 0.34) * 0.10 + tiltX * 0.24;
    const model = modelMatrix(0, floatY, -camZ, rx, ry, 0.0);

    gl.uniformMatrix4fv(uProj, false, proj);
    gl.uniformMatrix4fv(uModel, false, model);
    gl.uniform3f(uCamPos, 0, 0.05, 0);
    gl.uniform1f(uTime, t);
    gl.uniform1f(uMirrorY, MIRROR_Y);
    gl.uniform3f(uColA, colA[0], colA[1], colA[2]);
    gl.uniform3f(uColB, colB[0], colB[1], colB[2]);
    gl.uniform3f(uColC, colC[0], colC[1], colC[2]);

    bindMesh(ribbonMesh);

    /* Pass 1: Glossy studio floor mirror reflection below MIRROR_Y */
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(uIsMirror, 1.0);
    gl.uniform1f(uIsGlow, 0.0);
    gl.uniform1f(uIsEye, 0.0);
    gl.depthMask(false);
    gl.drawElements(gl.TRIANGLES, ribbonMesh.count, gl.UNSIGNED_SHORT, 0);
    bindMesh(eyeMesh);
    gl.uniform1f(uIsEye, 1.0);
    gl.drawElements(gl.TRIANGLES, eyeMesh.count, gl.UNSIGNED_SHORT, 0);

    /* Pass 2: Main solid sculpted liquid-chrome 'W' + inlaid crystal eyes */
    bindMesh(ribbonMesh);
    gl.uniform1f(uIsMirror, 0.0);
    gl.uniform1f(uIsGlow, 0.0);
    gl.uniform1f(uIsEye, 0.0);
    gl.depthMask(true);
    gl.drawElements(gl.TRIANGLES, ribbonMesh.count, gl.UNSIGNED_SHORT, 0);

    bindMesh(eyeMesh);
    gl.uniform1f(uIsEye, 1.0);
    gl.drawElements(gl.TRIANGLES, eyeMesh.count, gl.UNSIGNED_SHORT, 0);

    /* Pass 3: Soft electric silhouette rim aura + subtle eye gleam (additive) */
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.uniform1f(uIsMirror, 0.0);
    gl.uniform1f(uIsGlow, 1.0);
    gl.depthMask(false);
    bindMesh(ribbonMesh);
    gl.uniform1f(uIsEye, 0.0);
    gl.drawElements(gl.TRIANGLES, ribbonMesh.count, gl.UNSIGNED_SHORT, 0);
    bindMesh(eyeMesh);
    gl.uniform1f(uIsEye, 1.0);
    gl.drawElements(gl.TRIANGLES, eyeMesh.count, gl.UNSIGNED_SHORT, 0);
    gl.depthMask(true);
  }

  function shouldRun() {
    return !reducedMotion && stageVisible && !document.hidden && !hasOpenOverlay();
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

  let tapX = 0;
  let tapY = 0;
  glassStage.addEventListener('pointerdown', (e) => {
    tapX = e.clientX;
    tapY = e.clientY;
  }, { passive: true });
  glassStage.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - tapX, e.clientY - tapY) < 12) {
      themeOffsetTarget += 1;
      if (reducedMotion) {
        themeOffset = themeOffsetTarget;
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
    if (initGL()) {
      showWebGLMode();
      resize();
      render(performance.now());
      syncLoop();
    }
  }, false);

  window.addEventListener('pageshow', () => {
    if (gl.isContextLost()) {
      showFallbackMode();
    } else if (glLost && initGL()) {
      showWebGLMode();
      resize();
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

  resize();
  render(performance.now());
  syncLoop();
})(window);
