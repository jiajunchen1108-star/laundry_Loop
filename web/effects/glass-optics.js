// Apply optical effects to glass controls using their shape and accessibility settings.
(() => {
  "use strict";

  if (typeof document === "undefined") return;

  const svgNamespace = "http://www.w3.org/2000/svg";
  const selector = [
    "[data-live-glass]", ".site .card:not(.alert)", ".site .dialog", ".site .tabs",
    ".site .column > .button", ".site .washer-window-actions > .button",
  ].join(", ");
  const preference = matchMedia("(prefers-reduced-transparency: reduce)");
  const glass = {
    card: { bevel: 15, angle: 32, blur: 1.3 },
    control: { bevel: 11, angle: 33, blur: 1 },
    dialog: { bevel: 17, angle: 31, blur: 2 },
    dock: { bevel: 17, angle: 41, blur: 0.85 },
  };
  let stop = null;

  function svg(name, attributes) {
    const node = document.createElementNS(svgNamespace, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  function kindOf(element) {
    return element.dataset.liveGlass || (element.matches(".tabs") ? "dock"
      : element.matches(".dialog") ? "dialog" : element.matches(".button") ? "control" : "card");
  }

  function radiusOf(element, width, height) {
    const value = getComputedStyle(element).borderTopLeftRadius;
    const radius = parseFloat(value) || 0;
    return Math.round(Math.min(width / 2, height / 2, value.endsWith("%") ? width * radius / 100 : radius));
  }

  function displacementMap(width, height, radius, bevel) {
    const resolution = Math.min(1, 480 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(width * resolution));
    canvas.height = Math.max(1, Math.ceil(height * resolution));
    const context = canvas.getContext("2d");
    const map = context.createImageData(canvas.width, canvas.height);
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    for (let row = 0; row < canvas.height; row++) {
      const y = (row + .5) * height / canvas.height - halfHeight;
      const innerY = Math.abs(y) - halfHeight + radius;
      for (let col = 0; col < canvas.width; col++) {
        const x = (col + .5) * width / canvas.width - halfWidth;
        const innerX = Math.abs(x) - halfWidth + radius;
        const cornerX = Math.max(0, innerX);
        const cornerY = Math.max(0, innerY);
        const cornerDistance = Math.hypot(cornerX, cornerY);
        const edgeDistance = radius - cornerDistance - Math.min(0, Math.max(innerX, innerY));
        const index = (row * canvas.width + col) * 4;
        let horizontal = 0;
        let vertical = 0;
        if (edgeDistance > 0 && edgeDistance < bevel) {
          const depth = edgeDistance / bevel;
          const slope = Math.pow(Math.sin(Math.PI * depth), .85) * .40;
          horizontal = slope * Math.sign(x) * (cornerDistance ? cornerX / cornerDistance : Number(innerX > innerY));
          vertical = slope * Math.sign(y) * (cornerDistance ? cornerY / cornerDistance : Number(innerX <= innerY));
        }
        map.data[index] = Math.round(127.5 - horizontal * 255);
        map.data[index + 1] = Math.round(127.5 - vertical * 255);
        map.data[index + 2] = 128;
        map.data[index + 3] = 255;
      }
    }
    context.putImageData(map, 0, 0);
    return canvas.toDataURL("image/png");
  }

  function cssRefraction() {
    const defs = svg("defs", {});
    const container = svg("svg", { class: "glass-filter-definitions", width: 0, height: 0, "aria-hidden": "true", focusable: "false" });
    container.style.position = "absolute";
    container.style.pointerEvents = "none";
    container.append(defs);
    document.body.prepend(container);

    const filters = new Map();
    const active = new Map();
    let sequence = 0;
    let frame = 0;

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function update() {
      frame = 0;
      const current = new Set(document.querySelectorAll(selector));
      for (const [element] of active) {
        if (current.has(element)) continue;
        sizes.unobserve(element);
        active.delete(element);
        element.style.removeProperty("--glass-backdrop");
        delete element.dataset.glassBackend;
      }
      const used = new Set();
      for (const element of current) {
        if (!active.has(element)) {
          active.set(element, "");
          sizes.observe(element);
        }
        const { width, height } = element.getBoundingClientRect();
        if (width < 8 || height < 8) continue;
        const w = Math.round(width);
        const h = Math.round(height);
        const radius = radiusOf(element, w, h);
        const kind = kindOf(element);
        const strength = glass[kind] || glass.card;
        const key = [kind, w, h, radius].join("/");
        used.add(key);
        if (active.get(element) === key) continue;

        if (!filters.has(key)) {
          const id = "laundry-glass-" + ++sequence;
          const bevel = Math.min(strength.bevel, w / 4, h / 4);
          const filter = svg("filter", {
            id, x: "-12%", y: "-12%", width: "124%", height: "124%",
            primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB",
          });
          const map = svg("feImage", {
            href: displacementMap(w, h, radius, bevel),
            x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none", result: "normals",
          });
          const displacement = svg("feDisplacementMap", {
            in: "SourceGraphic", in2: "normals", xChannelSelector: "R", yChannelSelector: "G",
            scale: strength.angle,
          });
          filter.append(map, displacement);
          defs.append(filter);
          filters.set(key, filter);
        }
        const filter = filters.get(key);
        element.style.setProperty("--glass-backdrop", `url("#${filter.id}") blur(${strength.blur}px)`);
        element.dataset.glassBackend = "svg";
        active.set(element, key);
      }
      for (const [key, filter] of filters) {
        if (used.has(key)) continue;
        filter.remove();
        filters.delete(key);
      }
    }

    const sizes = new ResizeObserver(schedule);
    const changes = new MutationObserver(schedule);
    changes.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "data-live-glass"] });
    document.documentElement.dataset.glassBackend = "svg";
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      changes.disconnect();
      sizes.disconnect();
      container.remove();
      for (const element of active.keys()) {
        element.style.removeProperty("--glass-backdrop");
        delete element.dataset.glassBackend;
      }
    };
  }

  function start() {
    stop?.();
    stop = null;
    const root = document.documentElement;
    delete root.dataset.glassBackend;
    document.body.classList.toggle("live-glass-enabled", !preference.matches);
    if (preference.matches) return;

    const chromium = Boolean(navigator.userAgentData?.brands?.some(item => item.brand === "Chromium")) ||
      (/\bChrome\//.test(navigator.userAgent) && !/\b(?:CriOS|FxiOS|EdgiOS)\//.test(navigator.userAgent));
    const supportsBackdrop = CSS.supports("backdrop-filter", 'url("#glass")');
    if (chromium && supportsBackdrop && typeof ResizeObserver === "function") {
      stop = cssRefraction();
    } else {
      const imageUrl = root.dataset.glassImage || "assets/blue-background.svg";
      root.dataset.glassBackend = "blur";
      const scene = root.dataset.glassScene ? document.getElementById(root.dataset.glassScene) : undefined;
      const backdrop = window.LaundryGlassBackdrop?.start({ selector, imageUrl, scene: scene || undefined });
      stop = backdrop ? () => backdrop.destroy() : null;
    }
  }

  function initialize() {
    start();
    preference.addEventListener?.("change", start);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, { once: true });
  else initialize();
})();
