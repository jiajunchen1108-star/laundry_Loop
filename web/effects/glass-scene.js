// Render the refracted background at glass edges with WebGL.
(() => {
  "use strict";

  if (typeof document === "undefined") return;

  const vertex = `
    attribute vec2 corner;
    void main() {
      gl_Position = vec4(corner, 0.0, 1.0);
    }`;

  const fragment = `
    precision highp float;
    uniform sampler2D backdrop;
    uniform vec2 pixelToPoint;
    uniform float viewportHeight;
    uniform vec4 backgroundBox;
    uniform vec4 lens;
    uniform vec3 optics;
    uniform vec3 toneTop;
    uniform vec3 toneBottom;
    uniform vec3 toneTopOffset;
    uniform vec3 toneBottomOffset;
    uniform vec2 toneGradient;

    void main() {
      vec2 point = gl_FragCoord.xy * pixelToPoint;
      point.y = viewportHeight - point.y;
      vec2 halfSize = lens.zw * 0.5;
      vec2 relative = point - lens.xy - halfSize;
      float radius = min(optics.x, min(halfSize.x, halfSize.y));
      vec2 edge = abs(relative) - halfSize + radius;
      vec2 corner = max(edge, 0.0);
      float distance = length(corner) + min(max(edge.x, edge.y), 0.0) - radius;
      float depth = max(0.0, -distance);
      float remaining = clamp(1.0 - depth / optics.y, 0.0, 1.0);
      float strength = pow(remaining, 1.85);
      float coverage = 1.0 - smoothstep(-0.8, 0.3, distance);
      if (strength * coverage < 0.003) discard;

      vec2 side = edge.x > edge.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
      vec2 normal = (dot(corner, corner) > 0.001 ? normalize(corner) : side) * sign(relative);
      vec2 bentPoint = point - normal * optics.z * strength;
      vec2 samplePoint = (bentPoint - backgroundBox.xy) / backgroundBox.zw;
      vec3 sampledColor = texture2D(backdrop, samplePoint).rgb;
      vec3 upper = clamp(sampledColor * toneTop + toneTopOffset, 0.0, 1.0);
      vec3 lower = clamp(sampledColor * toneBottom + toneBottomOffset, 0.0, 1.0);
      float sampleY = clamp(samplePoint.y, 0.0, 1.0);
      float zoneBlend = toneGradient.y > 0.0
        ? clamp((sampleY - toneGradient.x) / toneGradient.y, 0.0, 1.0)
        : step(toneGradient.x, sampleY);
      vec3 color = mix(upper, lower, zoneBlend);
      float alpha = coverage * strength * 0.8;
      gl_FragColor = vec4(color * alpha, alpha);
    }`;

  const bundledWallpaper = `<svg xmlns="http://www.w3.org/2000/svg" width="402" height="874" viewBox="0 0 402 874" preserveAspectRatio="none">
  <!-- Cool daylight over low-saturation mist blue. -->
  <defs>
    <linearGradient id="silver-to-mist" x1="100" y1="0" x2="320" y2="874" gradientUnits="userSpaceOnUse">
      <stop stop-color="#F5F8FB"/>
      <stop offset=".16" stop-color="#E5EDF4"/>
      <stop offset=".29" stop-color="#D7E3ED"/>
      <stop offset=".42" stop-color="#CAD9E6"/>
      <stop offset=".6" stop-color="#BECFDF"/>
      <stop offset=".82" stop-color="#AFBED0"/>
      <stop offset="1" stop-color="#A4B6C8"/>
    </linearGradient>
    <radialGradient id="top-light" cx="-7" cy="138" r="310" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FBFDFF" stop-opacity=".64"/>
      <stop offset="1" stop-color="#FBFDFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="lower-glow" cx="407" cy="660" r="235" gradientUnits="userSpaceOnUse">
      <stop stop-color="#87A4BE" stop-opacity=".20"/>
      <stop offset="1" stop-color="#87A4BE" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="reflected-arc" cx="109%" cy="24%" r="63%">
      <stop offset=".65" stop-color="#C5D9EA" stop-opacity="0"/>
      <stop offset=".76" stop-color="#EAF4FD" stop-opacity=".04"/>
      <stop offset=".84" stop-color="#D2E5F3" stop-opacity=".13"/>
      <stop offset=".89" stop-color="#E8F4FB" stop-opacity=".22"/>
      <stop offset=".923" stop-color="#D7E9F6" stop-opacity=".10"/>
      <stop offset=".99" stop-color="#C3D8E8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="402" height="874" fill="url(#silver-to-mist)"/>
  <rect width="402" height="874" fill="url(#top-light)"/>
  <rect width="402" height="874" fill="url(#lower-glow)"/>
  <rect width="402" height="874" fill="url(#reflected-arc)"/>
</svg>`;

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  }

  function createRenderer(gl, image) {
    const v = compile(gl, gl.VERTEX_SHADER, vertex);
    const f = compile(gl, gl.FRAGMENT_SHADER, fragment);
    if (!v || !f) {
      gl.deleteShader(v);
      gl.deleteShader(f);
      return null;
    }
    const program = gl.createProgram();
    gl.attachShader(program, v);
    gl.attachShader(program, f);
    gl.linkProgram(program);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }

    gl.useProgram(program);
    const positions = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positions);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();
    function dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(positions);
      gl.deleteProgram(program);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (gl.getError() !== gl.NO_ERROR) {
      dispose();
      return null;
    }

    gl.uniform1i(gl.getUniformLocation(program, "backdrop"), 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    const uniforms = Object.fromEntries([
      "pixelToPoint", "viewportHeight", "backgroundBox", "lens", "optics", "toneTop", "toneBottom",
      "toneTopOffset", "toneBottomOffset", "toneGradient",
    ]
      .map(name => [name, gl.getUniformLocation(program, name)]));
    return { uniforms, dispose };
  }

  function unitPercent(value, fallback, min = 0, max = 100) {
    const number = Number(value ?? fallback);
    return (Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback) / 100;
  }

  function readTone({ color, strength, brightness }, mode) {
    const hex = typeof color === "string" && /^#[\da-f]{6}$/i.test(color) ? color.slice(1) : "FFFFFF";
    const tint = hex.match(/../g).map(channel => parseInt(channel, 16) / 255);
    const amount = unitPercent(strength, 0);
    const gain = unitPercent(brightness, 100, 80, 120);
    const original = (1 - amount) * gain;
    if (mode === "color") {
      return { scale: [original, original, original], offset: tint.map(channel => amount * gain * channel) };
    }
    return { scale: tint.map(channel => original + amount * gain * channel), offset: [0, 0, 0] };
  }

  function storedTone(dataset, zone) {
    return {
      color: dataset[`tone${zone}Color`] ?? dataset.toneColor,
      strength: dataset[`tone${zone}Strength`] ?? dataset.toneStrength,
      brightness: dataset[`tone${zone}Brightness`] ?? dataset.toneBrightness,
    };
  }

  function readTones(detail) {
    const { top, bottom, mode } = detail;
    const range = unitPercent(detail.range, 56);
    return {
      top: readTone(top ?? detail, mode),
      bottom: readTone(bottom ?? detail, mode),
      start: unitPercent(detail.position, 50) - range / 2,
      range,
    };
  }

  let controller;

  function start({ selector, imageUrl, scene = document.body }) {
    if (controller) return controller;
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", {
      alpha: true, depth: false, stencil: false, antialias: false, powerPreference: "low-power",
    });
    if (!gl) return null;

    const root = document.documentElement;
    let tones = readTones({
      top: storedTone(root.dataset, "Top"),
      bottom: storedTone(root.dataset, "Bottom"),
      position: root.dataset.tonePosition,
      range: root.dataset.toneRange,
      mode: root.dataset.toneMode,
    });
    const reducedTransparency = matchMedia("(prefers-reduced-transparency: reduce)");
    const image = new Image();
    const events = new AbortController();
    const { signal } = events;
    let renderer;
    let uniforms;
    let frame = 0;
    let observed = new Set();
    const sizes = new ResizeObserver(schedule);

    function render() {
      frame = 0;
      if (!uniforms || reducedTransparency.matches || gl.isContextLost()) return;

      const { width, height } = canvas.getBoundingClientRect();
      const background = scene.getBoundingClientRect();
      if (!width || !height || !background.width || !background.height) return;
      const scale = Math.min(devicePixelRatio || 1, 1.7, Math.sqrt(2400000 / (width * height)));
      const pixelWidth = Math.max(1, Math.round(width * scale));
      const pixelHeight = Math.max(1, Math.round(height * scale));
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

      const scaleX = pixelWidth / width;
      const scaleY = pixelHeight / height;
      gl.viewport(0, 0, pixelWidth, pixelHeight);
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      gl.uniform2f(uniforms.pixelToPoint, 1 / scaleX, 1 / scaleY);
      gl.uniform1f(uniforms.viewportHeight, height);
      gl.uniform4f(uniforms.backgroundBox, background.left, background.top, background.width, background.height);
      gl.uniform3fv(uniforms.toneTop, tones.top.scale);
      gl.uniform3fv(uniforms.toneBottom, tones.bottom.scale);
      gl.uniform3fv(uniforms.toneTopOffset, tones.top.offset);
      gl.uniform3fv(uniforms.toneBottomOffset, tones.bottom.offset);
      gl.uniform2f(uniforms.toneGradient, tones.start, tones.range);

      const lenses = new Set(document.querySelectorAll(selector));
      for (const lens of observed) {
        if (!lenses.has(lens)) sizes.unobserve(lens);
      }
      for (const lens of lenses) {
        if (!observed.has(lens)) sizes.observe(lens);
        drawLens(lens, width, height, scaleX, scaleY);
      }
      observed = lenses;
    }

    function drawLens(lens, width, height, scaleX, scaleY) {
      const box = lens.getBoundingClientRect();
      const scrollBox = lens.closest(".page-scroll, [data-glass-viewport]")?.getBoundingClientRect();
      const x = Math.max(0, box.left, scrollBox?.left ?? 0);
      const y = Math.max(0, box.top, scrollBox?.top ?? 0);
      const right = Math.min(width, box.right, scrollBox?.right ?? width);
      const bottom = Math.min(height, box.bottom, scrollBox?.bottom ?? height);
      if (right <= x || bottom <= y) return;

      const corner = getComputedStyle(lens).borderTopLeftRadius;
      const rawRadius = parseFloat(corner) || 0;
      const radius = corner.endsWith("%") ? Math.min(box.width, box.height) * rawRadius / 100 : rawRadius;
      const dock = lens.matches(".tabs, [data-live-glass=dock]");
      const shortSide = Math.min(box.height, box.width);
      const rim = Math.min(shortSide * 0.27, dock ? 18 : 16);
      const travel = Math.min(shortSide * 0.32, dock ? 26 : 22);

      const scissorX = Math.floor(x * scaleX);
      const scissorY = Math.floor((height - bottom) * scaleY);
      gl.scissor(scissorX, scissorY, Math.ceil(right * scaleX) - scissorX,
        Math.ceil((height - y) * scaleY) - scissorY);
      gl.uniform4f(uniforms.lens, box.left, box.top, box.width, box.height);
      gl.uniform3f(uniforms.optics, radius, rim, travel);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function schedule() {
      if (!frame && uniforms && !document.hidden && !reducedTransparency.matches) {
        frame = requestAnimationFrame(render);
      }
    }

    function syncPreference() {
      canvas.hidden = !uniforms || reducedTransparency.matches;
      if (!canvas.hidden) {
        root.dataset.glassBackend = "scene";
        schedule();
      } else if (root.dataset.glassBackend === "scene") {
        delete root.dataset.glassBackend;
      }
    }

    function initialize() {
      if (signal.aborted || !image.naturalWidth) return;
      try {
        renderer = createRenderer(gl, image);
      } catch {
        renderer = null;
      }
      uniforms = renderer?.uniforms;
      syncPreference();
    }

    function destroy() {
      events.abort();
      cancelAnimationFrame(frame);
      sizes.disconnect();
      layout.disconnect();
      image.onload = null;
      image.onerror = null;
      renderer?.dispose();
      renderer = null;
      uniforms = null;
      canvas.remove();
      if (controller === active) {
        controller = null;
        if (root.dataset.glassBackend === "scene") delete root.dataset.glassBackend;
      }
    }

    canvas.className = "glass-scene";
    canvas.setAttribute("aria-hidden", "true");
    canvas.hidden = true;
    Object.assign(canvas.style, {
      position: "fixed", inset: "0", width: "100%", height: "100%",
      zIndex: "-1", pointerEvents: "none",
    });
    document.body.prepend(canvas);
    canvas.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      uniforms = null;
      renderer = null;
      syncPreference();
    }, { signal });
    canvas.addEventListener("webglcontextrestored", initialize, { signal });
    document.addEventListener("scroll", schedule, { capture: true, passive: true, signal });
    document.addEventListener("visibilitychange", schedule, { signal });
    document.addEventListener("laundry:tonechange", event => {
      tones = readTones(event.detail ?? {});
      schedule();
    }, { signal });
    window.addEventListener("resize", schedule, { signal });
    window.visualViewport?.addEventListener("resize", schedule, { signal });
    reducedTransparency.addEventListener("change", syncPreference, { signal });
    sizes.observe(scene);
    const layout = new MutationObserver(schedule);
    layout.observe(document.body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ["class", "hidden", "open", "data-live-glass"] });

    const active = { refresh: schedule, destroy };
    controller = active;
    image.onload = initialize;
    image.onerror = destroy;
    image.src = location.protocol === "file:"
      ? "data:image/svg+xml," + encodeURIComponent(bundledWallpaper)
      : imageUrl;
    return active;
  }

  window.LaundryGlassBackdrop = { start };
})();
