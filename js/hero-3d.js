/* =====================================================================
   WearAll.id — Real-Time 60fps WebGL Dynamic Sumi-e Ink-Wash 'W' Hero
   Starts in authentic black-and-white Sumi-e ink, then organically
   diffuses through curated watercolor ink pigments over time (or on tap).
   ===================================================================== */
(function (global) {
  'use strict';

  const glassStage = document.getElementById('glassStage');
  const glassCanvas = document.getElementById('glassCanvas');
  const glassFallback = document.getElementById('glassFallback');

  if (!glassStage || !glassCanvas) return;

  const ART_SRC = './images/hero-sumie-w.jpg?v=31';

  /* Exact warm rice-paper ground sampled from hero-sumie-w.jpg (#f1ece2) */
  const PAPER_RGB = [0.945, 0.925, 0.886];

  /* 5 curated Sumi-e ink-wash pigment themes.
     Theme 0 is pure authentic Sumi-e black/charcoal (identical to initial artwork). */
  const INK_THEMES = [
    {
      /* 0: Sumi-e Charcoal Black (Start state) */
      deep: [0.06, 0.06, 0.07],
      mid:  [0.24, 0.25, 0.27],
      wash: [0.46, 0.45, 0.43],
      b1: [29, 29, 31],
      b2: [66, 66, 72]
    },
    {
      /* 1: Indigo Sapphire Ink (Ai-zome) */
      deep: [0.04, 0.11, 0.28],
      mid:  [0.09, 0.35, 0.74],
      wash: [0.24, 0.57, 0.96],
      b1: [16, 78, 174],
      b2: [45, 128, 240]
    },
    {
      /* 2: Jade Emerald Ink (Rokusho) */
      deep: [0.03, 0.18, 0.14],
      mid:  [0.07, 0.49, 0.37],
      wash: [0.20, 0.72, 0.56],
      b1: [14, 110, 84],
      b2: [36, 160, 124]
    },
    {
      /* 3: Cinnabar / Warm Amber Ink (Shu-iro) */
      deep: [0.24, 0.07, 0.04],
      mid:  [0.72, 0.24, 0.12],
      wash: [0.90, 0.49, 0.22],
      b1: [168, 52, 26],
      b2: [216, 102, 46]
    },
    {
      /* 4: Plum Amethyst Ink (Murasaki) */
      deep: [0.15, 0.07, 0.24],
      mid:  [0.44, 0.24, 0.65],
      wash: [0.64, 0.43, 0.88],
      b1: [96, 52, 148],
      b2: [142, 90, 204]
    }
  ];

  const heroHost = glassStage.closest('.hero-glass');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Hold pure black Sumi-e cleanly at start (~2.8s), then gently flow colors */
  const HOLD_START_SEC = 2.8;
  const FLOW_SPEED = 0.11; /* themes per second (~9s per pigment wash) */

  let themeOffset = 0;
  let themeOffsetTarget = 0;
  let cssFrame = 0;
  let t = 0;
  let lastTs = 0;
  let stageVisible = true;
  let rafId = 0;
  let glLost = false;
  let texReady = false;
  let imgAspect = 1344 / 756;

  function mix3(p, q, u) {
    return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
  }

  function sampleThemeAt(phase) {
    const n = INK_THEMES.length;
    const pos = ((phase % n) + n) % n;
    const i0 = Math.floor(pos);
    const i1 = (i0 + 1) % n;
    const frac = pos - i0;
    const sm = frac * frac * (3 - 2 * frac);
    const a = INK_THEMES[i0];
    const b = INK_THEMES[i1];
    return {
      deep: mix3(a.deep, b.deep, sm),
      mid: mix3(a.mid, b.mid, sm),
      wash: mix3(a.wash, b.wash, sm),
      b1: mix3(a.b1, b.b1, sm),
      b2: mix3(a.b2, b.b2, sm)
    };
  }

  function currentBasePhase() {
    const auto = Math.max(0, t - HOLD_START_SEC) * FLOW_SPEED;
    return auto + themeOffset;
  }

  function syncThemeCss(forceCss) {
    themeOffset += (themeOffsetTarget - themeOffset) * 0.075;
    const base = currentBasePhase();
    const cur = sampleThemeAt(base);
    if (heroHost && (forceCss || (cssFrame++ % 4 === 0))) {
      heroHost.style.setProperty('--g-c1', `${Math.round(cur.deep[0] * 255)},${Math.round(cur.deep[1] * 255)},${Math.round(cur.deep[2] * 255)}`);
      heroHost.style.setProperty('--g-c2', `${Math.round(cur.mid[0] * 255)},${Math.round(cur.mid[1] * 255)},${Math.round(cur.mid[2] * 255)}`);
      heroHost.style.setProperty('--g-btn1', `${Math.round(cur.b1[0])},${Math.round(cur.b1[1])},${Math.round(cur.b1[2])}`);
      heroHost.style.setProperty('--g-btn2', `${Math.round(cur.b2[0])},${Math.round(cur.b2[1])},${Math.round(cur.b2[2])}`);
    }
    /* Pure monochrome at start (base = 0), then smooth flowing wave head -> tail without wrapping backwards */
    const spread = Math.min(0.22, Math.max(0, base) * 0.75);
    const lead = sampleThemeAt(base + spread);
    const trail = sampleThemeAt(Math.max(0, base - spread));
    return { cur, lead, trail };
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
    uniform float uImgAspect;
    uniform float uTime;
    uniform vec2 uTilt;
    uniform vec3 uPaper;
    uniform vec3 uDeepA;
    uniform vec3 uMidA;
    uniform vec3 uWashA;
    uniform vec3 uDeepB;
    uniform vec3 uMidB;
    uniform vec3 uWashB;
    uniform float uMotion;
    varying vec2 vScreenUv;

    /* Subtle washi paper fiber texture so margins blend seamlessly with artwork */
    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      float stageAspect = uCanvasSize.x / max(1.0, uCanvasSize.y);

      /* Aspect-fit the 16:9 artwork inside the stage with clean breathing margin on all phones & desktop */
      vec2 scale;
      if (stageAspect > uImgAspect) {
        scale = vec2(stageAspect / uImgAspect, 1.0);
      } else {
        scale = vec2(1.0, uImgAspect / stageAspect);
      }
      /* Slight zoom-in on narrow portrait phones so the W fills the width dramatically without clipping */
      float fitZoom = stageAspect < 1.05 ? 0.96 : 1.02;
      vec2 uv = (vScreenUv - 0.5) * scale * fitZoom + 0.5;

      /* Subtle interactive pointer parallax */
      uv -= uTilt * 0.012;

      /* Subtle organic breathing & slither motion (strictly grounded at bottom valleys) */
      float edgeSafe = smoothstep(0.02, 0.14, uv.x) * smoothstep(0.98, 0.86, uv.x)
                     * smoothstep(0.02, 0.14, uv.y) * smoothstep(0.98, 0.86, uv.y);
      float groundPin = 1.0 - smoothstep(0.68, 0.84, uv.y);
      float bodyWaveX = sin(uv.y * 7.5 - uTime * 1.15) * 0.0022 * groundPin * edgeSafe * uMotion;
      float bodyWaveY = sin(uv.x * 6.0 - uTime * 0.95) * 0.0026 * groundPin * edgeSafe * uMotion;

      /* Delicate localized flick on the left forked tongue */
      float tongueMask = smoothstep(0.24, 0.15, uv.x) * smoothstep(0.10, 0.15, uv.x)
                       * smoothstep(0.20, 0.27, uv.y) * smoothstep(0.39, 0.31, uv.y);
      float flickPulse = pow(max(0.0, sin(uTime * 0.85)), 12.0);
      float tongueWaveY = sin(uTime * 18.0 + uv.x * 38.0) * 0.0042 * flickPulse * tongueMask * uMotion;

      vec2 suv = uv + vec2(bodyWaveX, bodyWaveY + tongueWaveY);

      /* Seamless paper grain outside/around texture bounds */
      float grain = (hash21(floor(vScreenUv * uCanvasSize * 0.6)) - 0.5) * 0.016;
      vec3 paperBase = uPaper + vec3(grain);

      float inside = smoothstep(0.0, 0.035, suv.x) * smoothstep(1.0, 0.965, suv.x)
                   * smoothstep(0.0, 0.035, suv.y) * smoothstep(1.0, 0.965, suv.y);

      vec3 src = texture2D(uTex, clamp(suv, 0.001, 0.999)).rgb;
      src = mix(paperBase, src, inside);

      /* Separate ink density cleanly from warm rice paper */
      float lum = dot(src, vec3(0.299, 0.587, 0.114));
      float paperLum = dot(uPaper, vec3(0.299, 0.587, 0.114));
      float ink = clamp((paperLum - lum) / max(0.01, paperLum - 0.04), 0.0, 1.0);

      /* Organic pigment flow gradient across head -> coils -> tail */
      float flowGrad = clamp(
        suv.x * 0.92 + sin(suv.y * 5.2 - uTime * 0.65) * 0.12 + cos(suv.x * 4.0 + uTime * 0.45) * 0.06,
        0.0, 1.0
      );
      vec3 deepCol = mix(uDeepA, uDeepB, flowGrad);
      vec3 midCol  = mix(uMidA,  uMidB,  flowGrad);
      vec3 washCol = mix(uWashA, uWashB, flowGrad);

      /* Three-stop authentic Sumi-e ink-wash tonal curve:
         light wash (splatters/edges) -> mid pigment (shaded scales) -> deep ink (bold spine) */
      vec3 pigment = mix(washCol, midCol, smoothstep(0.08, 0.48, ink));
      pigment = mix(pigment, deepCol, smoothstep(0.45, 0.92, ink));

      /* Preserve original paper texture & subtle warm glow behind the ink */
      float inkAlpha = pow(ink, 0.94);
      vec3 col = mix(src, pigment, inkAlpha);

      /* Very gentle watercolor bleed halo on medium/high ink edges when colored */
      float colorSat = length(midCol - vec3(dot(midCol, vec3(0.333))));
      float rimBloom = smoothstep(0.06, 0.36, ink) * (1.0 - smoothstep(0.42, 0.85, ink));
      col = mix(col, mix(paperBase, washCol, 0.52), rimBloom * clamp(colorSat * 0.55, 0.0, 0.28));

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
  let uTex = null, uCanvasSize = null, uImgAspect = null, uTime = null, uTilt = null;
  let uPaper = null, uDeepA = null, uMidA = null, uWashA = null;
  let uDeepB = null, uMidB = null, uWashB = null, uMotion = null;
  let loadedImg = null;

  function uploadTexture(img) {
    if (!gl || gl.isContextLost() || !img) return;
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    imgAspect = (img.naturalWidth || 1344) / Math.max(1, img.naturalHeight || 756);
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
    uImgAspect = gl.getUniformLocation(prog, 'uImgAspect');
    uTime = gl.getUniformLocation(prog, 'uTime');
    uTilt = gl.getUniformLocation(prog, 'uTilt');
    uPaper = gl.getUniformLocation(prog, 'uPaper');
    uDeepA = gl.getUniformLocation(prog, 'uDeepA');
    uMidA = gl.getUniformLocation(prog, 'uMidA');
    uWashA = gl.getUniformLocation(prog, 'uWashA');
    uDeepB = gl.getUniformLocation(prog, 'uDeepB');
    uMidB = gl.getUniformLocation(prog, 'uMidB');
    uWashB = gl.getUniformLocation(prog, 'uWashB');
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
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

    const { lead, trail } = syncThemeCss(false);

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
    gl.uniform1f(uImgAspect, imgAspect);
    gl.uniform1f(uTime, t);
    gl.uniform2f(uTilt, tiltX, tiltY);
    gl.uniform3f(uPaper, PAPER_RGB[0], PAPER_RGB[1], PAPER_RGB[2]);
    gl.uniform3f(uDeepA, lead.deep[0], lead.deep[1], lead.deep[2]);
    gl.uniform3f(uMidA,  lead.mid[0],  lead.mid[1],  lead.mid[2]);
    gl.uniform3f(uWashA, lead.wash[0], lead.wash[1], lead.wash[2]);
    gl.uniform3f(uDeepB, trail.deep[0], trail.deep[1], trail.deep[2]);
    gl.uniform3f(uMidB,  trail.mid[0],  trail.mid[1],  trail.mid[2]);
    gl.uniform3f(uWashB, trail.wash[0], trail.wash[1], trail.wash[2]);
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

  /* Keep fallback visible until image + WebGL texture are ready (zero flash on first paint) */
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
      if (reducedMotion && texReady) {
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
