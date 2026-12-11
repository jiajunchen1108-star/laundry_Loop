// Manage background colors, gradients and glass tint preferences.
(() => {
  "use strict";

  const { icon, esc } = window.LaundryLoop;
  const key = "laundry-loop-mark6-background";
  const frameKey = "laundry-loop-mark6-frames";
  const defaultFrame = { color: "#FFFFFF", strength: 45 };
  const frameID = /^[a-z0-9-]{1,120}$/;
  const presets = [
    { color: "#FFFFFF", strength: 0, brightness: 100 },
    { color: "#FFFFFF", strength: 100, brightness: 100 },
    { color: "#A5C7FF", strength: 46, brightness: 100 },
    { color: "#F0C192", strength: 41, brightness: 100 },
    { color: "#9ACAB3", strength: 43, brightness: 100 },
    { color: "#C6AFE8", strength: 43, brightness: 100 },
  ];
  const original = {
    top: { color: "#F5F8FB", strength: 0, brightness: 100 },
    bottom: { color: "#A4B6C8", strength: 0, brightness: 100 },
    position: 50,
    range: 56,
  };
  const zones = ["top", "bottom"];
  const copy = {
    zh: {
      title: "背景调色", presets: "色调预设", colors: ["原版", "亮白", "冰蓝", "琥珀", "松绿", "暮紫"],
      zone: "调色区域", top: "顶部", bottom: "底部",
      color: "自定义颜色", hex: "十六进制颜色值", strength: "着色强度", brightness: "区域亮度",
      gradient: "上下渐变", position: "渐变位置", range: "过渡范围",
      reset: "恢复默认配色", close: "关闭调色面板",
      frameTitle: "玻璃框调色", background: "背景", frames: "玻璃框", mode: "调色对象",
      chooseFrame: "选择框架", frameColor: "框架颜色", resetFrame: "恢复此框默认",
      dialogTint: "调节弹窗颜色",
    },
    en: {
      title: "Background tint", presets: "Tint presets", colors: ["Original", "White", "Ice blue", "Amber", "Pine", "Violet"],
      zone: "Background area", top: "Top", bottom: "Bottom",
      color: "Custom color", hex: "Hex color value", strength: "Tint strength", brightness: "Area brightness",
      gradient: "Vertical gradient", position: "Gradient position", range: "Transition width",
      reset: "Reset to defaults", close: "Close background tuner",
      frameTitle: "Glass frame tint", background: "Background", frames: "Glass frames", mode: "Tint target",
      chooseFrame: "Select frame", frameColor: "Frame color", resetFrame: "Reset this frame",
      dialogTint: "Tint this dialog",
    },
  };
  const root = document.documentElement;
  const bridge = window.webkit?.messageHandlers?.offlineStorage;
  const wallpaper = document.createElement("div");
  wallpaper.className = "tone-wallpaper";
  wallpaper.setAttribute("aria-hidden", "true");
  wallpaper.innerHTML = '<div class="tone-wallpaper-bottom"></div><div class="tone-wallpaper-top"></div>';
  document.body.prepend(wallpaper);
  const panel = document.createElement("aside");
  panel.id = "background-tuner";
  panel.className = "tone-panel";
  panel.setAttribute("aria-labelledby", "tone-title");
  panel.hidden = true;
  document.body.append(panel);

  let language = "zh";
  let controls;
  let edited = false;
  let lastSaved;
  let tone = original;
  let activeZone = "top";
  let mode = "background";
  let frameTints = new Map();
  let activeFrame = "";
  let savedFrames;
  let framesEdited = false;

  function readColor(value) {
    const match = /^#?([0-9a-f]{6})$/i.exec(String(value ?? "").trim());
    return match ? "#" + match[1].toUpperCase() : null;
  }

  function normalizeZone(raw, fallback) {
    const color = readColor(raw?.color);
    const strength = raw?.strength;
    const brightness = raw?.brightness;
    if (!color || !Number.isInteger(strength) || strength < 0 || strength > 100 ||
        !Number.isInteger(brightness) || brightness < 80 || brightness > 120) return fallback;
    return { color, strength, brightness };
  }

  function normalize(raw) {
    const percentage = (value, fallback) => Number.isInteger(value) && value >= 0 && value <= 100 ? value : fallback;
    return {
      top: normalizeZone(raw?.top, original.top),
      bottom: normalizeZone(raw?.bottom, original.bottom),
      position: percentage(raw?.position, original.position),
      range: percentage(raw?.range, original.range),
    };
  }

  function decode(json) {
    try { return normalize(JSON.parse(json)); }
    catch { return original; }
  }

  function colorChannels(color) {
    return color.slice(1).match(/.{2}/g).map(channel => parseInt(channel, 16));
  }

  function luminance(channels) {
    const [r, g, b] = channels.map(value => {
      const s = value / 255;
      return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
    });
    return r * .2126 + g * .7152 + b * .0722;
  }

  function grade(zone, source) {
    const { color, strength, brightness } = tone[zone];
    const alpha = strength / 100;
    return colorChannels(color).map((channel, index) =>
      Math.min(255, (source[index] * (1 - alpha) + channel * alpha) * brightness / 100));
  }

  function colorAt(percent, source) {
    const start = tone.position - tone.range / 2;
    const mix = tone.range ? Math.max(0, Math.min(1, (percent - start) / tone.range)) : Number(percent >= start);
    const bottom = grade("bottom", source);
    return grade("top", source).map((channel, index) => channel * (1 - mix) + bottom[index] * mix);
  }

  function colorString(channels) {
    return "#" + channels.map(channel => Math.round(channel).toString(16).padStart(2, "0")).join("");
  }

  function apply(value) {
    tone = normalize(value);
    let active = false;
    for (const zone of zones) {
      const { color, strength, brightness } = tone[zone];
      const prefix = zone === "top" ? "toneTop" : "toneBottom";
      root.dataset[prefix + "Color"] = color;
      root.dataset[prefix + "Strength"] = strength;
      root.dataset[prefix + "Brightness"] = brightness;
      root.style.setProperty(`--tone-${zone}-rgb`, colorChannels(color).join(" "));
      root.style.setProperty(`--tone-${zone}-opacity`, String(strength / 100));
      root.style.setProperty(`--tone-${zone}-brightness`, String(brightness / 100));
      active ||= strength !== 0 || brightness !== 100;
    }
    root.toggleAttribute("data-tone-active", active);
    root.dataset.toneMode = "color";
    root.dataset.tonePosition = tone.position;
    root.dataset.toneRange = tone.range;
    root.style.setProperty("--tone-start", (tone.position - tone.range / 2) + "%");
    root.style.setProperty("--tone-end", (tone.position + tone.range / 2) + "%");
    root.style.setProperty("--preview-top", colorString(grade("top", [245, 248, 251])));
    root.style.setProperty("--preview-bottom", colorString(grade("bottom", [164, 182, 200])));

    const inkContrast = (luminance(colorAt(14, [229, 237, 244])) + .05) /
      (luminance([41, 57, 73]) + .05);
    root.toggleAttribute("data-tone-dark", active && inkContrast < 4.6);
    root.toggleAttribute("data-tone-light-main", active && luminance(colorAt(38, [202, 217, 230])) > .28);
    root.toggleAttribute("data-tone-light-bottom", active && luminance(colorAt(94, [164, 182, 200])) > .28);
    document.querySelector('meta[name="theme-color"]').content = colorString(colorAt(0, [245, 248, 251]));

    document.dispatchEvent(new CustomEvent("laundry:tonechange", {
      detail: { ...tone, top: { ...tone.top }, bottom: { ...tone.bottom }, mode: "color" },
    }));
    previewSafeArea();
    refreshFrames();
  }

  let chromeFrame = 0;
  function previewSafeArea() {
    if (!bridge || chromeFrame) return;
    chromeFrame = requestAnimationFrame(() => {
      chromeFrame = 0;
      bridge.postMessage({
        action: "previewTone",
        top: colorString(colorAt(0, [245, 248, 251])),
        bottom: colorString(colorAt(100, [164, 182, 200])),
      }).catch(() => {});
    });
  }

  function persist() {
    const json = JSON.stringify(tone);
    if (json === lastSaved) return;
    lastSaved = json;
    if (bridge) {
      bridge.postMessage({ action: "saveTone", data: json }).catch(() => {
        if (lastSaved === json) lastSaved = undefined;
      });
      return;
    }
    try { localStorage.setItem(key, json); } catch {}
  }

  function decodeFrames(json) {
    try {
      const entries = Object.entries(JSON.parse(json) ?? {}).filter(([id, value]) =>
        frameID.test(id) && readColor(value?.color) &&
        Number.isInteger(value?.strength) && value.strength >= 0 && value.strength <= 100);
      return new Map(entries.map(([id, value]) => [id, {
        color: readColor(value.color), strength: value.strength,
      }]));
    } catch { return new Map(); }
  }

  function persistFrames() {
    const json = JSON.stringify(Object.fromEntries(frameTints));
    if (json === savedFrames) return;
    savedFrames = json;
    if (bridge) {
      bridge.postMessage({ action: "saveFrames", data: json }).catch(() => {
        if (savedFrames === json) savedFrames = undefined;
      });
      return;
    }
    try { localStorage.setItem(frameKey, json); } catch {}
  }

  function applyFrame(element, tint, backdrop) {
    const { style } = element;
    const selected = !panel.hidden && mode === "frames" && element.dataset.frame === activeFrame;
    element.toggleAttribute("data-frame-selected", selected && !element.matches("dialog"));
    element.toggleAttribute("data-frame-tinted", Boolean(tint?.strength));
    if (!tint?.strength) {
      if (style.getPropertyValue("--frame-tint-rgb")) {
        for (const variable of ["--frame-tint-rgb", "--frame-tint-strength", "--frame-ink",
          "--frame-muted", "--frame-late", "--frame-success"]) style.removeProperty(variable);
      }
      element.removeAttribute("data-frame-light");
      return null;
    }

    const color = colorChannels(tint.color);
    const strength = tint.strength * .008;
    const base = getComputedStyle(element).backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    const opacity = base[3] ?? 1;
    const parent = element.parentElement?.closest("[data-frame]");
    const parentColor = backdrop.get(parent) ?? colorAt(
      (element.getBoundingClientRect().top + 25) / Math.max(1, innerHeight) * 100, [190, 205, 219]);
    const visible = color.map((channel, index) =>
      channel * strength + (1 - strength) * (base[index] * opacity + parentColor[index] * (1 - opacity)));
    const light = luminance(visible) >= .19;
    style.setProperty("--frame-tint-rgb", color.join(" "));
    style.setProperty("--frame-tint-strength", strength);
    style.setProperty("--frame-ink", light ? "#101B21" : "#FAFEFF");
    style.setProperty("--frame-muted", light ? "#213841" : "#F0F7F8");
    style.setProperty("--frame-late", light ? "#681B16" : "#FFE5DD");
    style.setProperty("--frame-success", light ? "#123E32" : "#DBF8EA");
    element.toggleAttribute("data-frame-light", light);
    return visible;
  }

  function refreshFrames() {
    const dialog = panel.closest("dialog");
    const frames = [...document.querySelectorAll("[data-frame]")];
    if (controls?.picker && !panel.hidden) {
      const previous = activeFrame;
      const candidates = dialog ? [dialog] : frames.filter(element => !element.matches("dialog"));
      if (!candidates.some(element => element.dataset.frame === activeFrame)) activeFrame = candidates[0]?.dataset.frame ?? "";
      const options = candidates.map(element => {
        const id = element.dataset.frame;
        const name = element.dataset.frameLabel;
        const tint = frameTints.get(id);
        return `<option value="${esc(id)}">${esc(name)}${tint?.strength ? " •" : ""}</option>`;
      }).join("");
      if (options !== controls.optionMarkup) {
        controls.picker.innerHTML = options;
        controls.optionMarkup = options;
      }
      controls.picker.value = activeFrame;
      panel.toggleAttribute("data-preview-dock", activeFrame.startsWith("nav-"));
      if (previous !== activeFrame) syncControls();
    }
    const backdrop = new Map();
    for (const element of frames) {
      const visible = applyFrame(element, frameTints.get(element.dataset.frame), backdrop);
      if (visible) backdrop.set(element, visible);
      else if (element.matches(".tabs, .room-directory")) {
        backdrop.set(element, [194, 213, 228]);
      }
    }
  }

  function editFrame(value, skipHex = false) {
    if (!activeFrame) return;
    framesEdited = true;
    if (value) frameTints.set(activeFrame, value);
    else frameTints.delete(activeFrame);
    refreshFrames();
    syncControls(skipHex);
  }

  function rangeControl(id, label, min, max) {
    return `<div class="tone-range"><div><label for="tone-${id}">${label}</label>
      <output id="tone-${id}-value" for="tone-${id}"></output></div>
      <input id="tone-${id}" type="range" min="${min}" max="${max}" step="1"></div>`;
  }

  function paint() {
    const labels = copy[language];
    const frames = mode === "frames";
    if (!frames) panel.removeAttribute("data-preview-dock");
    panel.innerHTML = `<div class="tone-head">
        <h2 id="tone-title">${frames ? labels.frameTitle : labels.title}</h2>
        <button class="tone-close" type="button" data-tone-close aria-label="${labels.close}">${icon("close")}</button>
      </div>
      ${panel.closest("dialog") ? "" : `<div class="tone-zones tone-modes" role="group" aria-label="${labels.mode}">
        ${["background", "frames"].map(view => `<button type="button" data-tone-mode="${view}"
          aria-pressed="${view === mode}">${labels[view]}</button>`).join("")}
      </div>`}
      ${frames ? `<div class="tone-frame-picker"><label for="tone-frame">${labels.chooseFrame}</label>
        <select id="tone-frame"></select></div>` : `<div class="tone-zones" role="group" aria-label="${labels.zone}">
        ${zones.map(zone => `<button type="button" data-tone-zone="${zone}" aria-pressed="false"><span aria-hidden="true"></span>${labels[zone]}</button>`).join("")}
      </div>
      <fieldset class="tone-presets"><legend>${labels.presets}</legend>
        <div class="tone-swatches">${presets.map((_, index) =>
          `<button type="button" data-tone-preset="${index}" aria-pressed="false"><span class="tone-swatch" aria-hidden="true"></span>${labels.colors[index]}</button>`).join("")}</div>
      </fieldset>`}
      <div class="tone-custom">
        <label for="tone-color">${frames ? labels.frameColor : labels.color}</label>
        <div class="tone-color-controls">
          <input id="tone-color" type="color">
          <input id="tone-hex" type="text" aria-label="${labels.hex}" maxlength="7" spellcheck="false" autocomplete="off" autocapitalize="characters">
        </div>
      </div>
      ${frames ? rangeControl("strength", labels.strength, 0, 100) : `<div class="tone-slider-pair">
        ${rangeControl("strength", labels.strength, 0, 100)}
        ${rangeControl("brightness", labels.brightness, 80, 120)}
      </div>
      <fieldset class="tone-gradient">
        <legend>${labels.gradient}</legend>
        <div class="tone-gradient-preview" aria-hidden="true"></div>
        <div class="tone-slider-pair">
          ${rangeControl("position", labels.position, 0, 100)}
          ${rangeControl("range", labels.range, 0, 100)}
        </div>
      </fieldset>`}
      <button class="tone-reset" type="button" data-tone-reset>${frames ? labels.resetFrame : labels.reset}</button>`;
    controls = {
      color: panel.querySelector("#tone-color"),
      hex: panel.querySelector("#tone-hex"),
      picker: panel.querySelector("#tone-frame"),
      ranges: Object.fromEntries((frames ? ["strength"] : ["strength", "brightness", "position", "range"]).map(id => [id, {
        input: panel.querySelector(`#tone-${id}`),
        value: panel.querySelector(`#tone-${id}-value`),
      }])),
      presets: panel.querySelectorAll("[data-tone-preset]"),
      zones: panel.querySelectorAll("[data-tone-zone]"),
    };
    controls.presets.forEach((button, index) => {
      const first = index === 0 ? "#F2F2F0" : presets[index].color;
      button.querySelector(".tone-swatch").style.setProperty("--swatch-color", first);
    });
    refreshFrames();
    syncControls();
  }

  function syncControls(skipHex = false) {
    if (!controls) return;
    const { color, strength, brightness } = mode === "frames"
      ? frameTints.get(activeFrame) ?? defaultFrame : tone[activeZone];
    if (controls.picker) panel.querySelector("[data-tone-reset]").disabled = !frameTints.has(activeFrame);
    controls.zones.forEach(button => {
      const zone = button.dataset.toneZone;
      const source = zone === "top" ? [245, 248, 251] : [43, 58, 66];
      button.style.setProperty("--zone-color", colorString(grade(zone, source)));
      button.setAttribute("aria-pressed", String(zone === activeZone));
    });
    controls.color.value = color;
    if (!skipHex) controls.hex.value = color;
    const numbers = { strength, brightness, position: tone.position, range: tone.range };
    for (const [id, control] of Object.entries(controls.ranges)) {
      control.input.value = numbers[id];
      control.value.textContent = numbers[id] + "%";
    }
    controls.presets.forEach((button, index) => {
      const preset = presets[index];
      const matches = strength === preset.strength && brightness === preset.brightness &&
        (index === 0 || color === preset.color);
      button.setAttribute("aria-pressed", String(matches));
    });
  }

  function edit(value, skipHex = false) {
    edited = true;
    apply(value);
    syncControls(skipHex);
  }

  function editZone(value, skipHex = false) {
    edit({ ...tone, [activeZone]: value }, skipHex);
  }

  function setOpen(open, restoreFocus = false, dialog = null) {
    const wasInDialog = Boolean(panel.closest("dialog"));
    const trigger = document.querySelector(dialog || wasInDialog ? "[data-dialog-tone]" : "[data-tone-toggle]");
    panel.hidden = !open;
    if (open && dialog) {
      dialog.append(panel);
      mode = "frames";
    } else if (wasInDialog) {
      document.body.append(panel);
      mode = "background";
    }
    document.querySelectorAll("[data-tone-toggle], [data-dialog-tone]").forEach(button =>
      button.setAttribute("aria-expanded", String(open && button === trigger)));
    if (open) {
      paint();
      panel.querySelector("[data-tone-close]").focus({ preventScroll: !dialog });
    } else {
      persist();
      persistFrames();
      refreshFrames();
      if (restoreFocus) trigger?.focus({ preventScroll: true });
    }
  }

  function leaveDialog() {
    if (panel.closest("dialog")) setOpen(false);
  }

  function revealFrame() {
    const element = document.querySelector(`[data-frame="${CSS.escape(activeFrame)}"]`);
    if (!element || element.closest(".site-footer, dialog")) return;
    const scroll = document.querySelector(".page-scroll");
    const bounds = element.getBoundingClientRect();
    const toolbar = panel.getBoundingClientRect();
    if (matchMedia("(max-width: 650px) and (orientation: portrait)").matches &&
        toolbar.top > 95 && bounds.top + Math.min(bounds.height, 75) > toolbar.top) {
      scroll.scrollBy({ top: bounds.top - Math.max(14, toolbar.top - 110), behavior: "instant" });
    } else element.scrollIntoView({ block: "nearest" });
  }

  function trigger(nextLanguage) {
    const updateLanguage = nextLanguage !== language;
    language = nextLanguage;
    if (updateLanguage || !controls) paint();
    const title = esc(copy[language].title);
    return `<button class="icon-button tone-trigger" type="button" data-tone-toggle aria-label="${title}" title="${title}"
      aria-controls="background-tuner" aria-expanded="${!panel.hidden && !panel.closest("dialog")}">${icon("tone")}</button>`;
  }

  function dialogTrigger(nextLanguage) {
    const title = esc(copy[nextLanguage].dialogTint);
    return `<button class="icon-button tone-trigger" type="button" data-dialog-tone aria-label="${title}" title="${title}"
      aria-controls="background-tuner" aria-expanded="${!panel.hidden && Boolean(panel.closest("dialog"))}">${icon("tone")}</button>`;
  }

  document.addEventListener("click", event => {
    if (event.target.closest("[data-tone-toggle]")) setOpen(panel.hidden);
    const dialog = event.target.closest("[data-dialog-tone]")?.closest("dialog");
    if (dialog) setOpen(panel.hidden || !panel.closest("dialog"), false, dialog);
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || panel.hidden) return;
    if (!document.querySelector("dialog[open]") || panel.closest("dialog")) {
      event.preventDefault();
      setOpen(false, true);
    }
  });
  panel.addEventListener("click", event => {
    const view = event.target.closest("button[data-tone-mode]");
    const zone = event.target.closest("[data-tone-zone]");
    const preset = event.target.closest("[data-tone-preset]");
    if (view && mode !== view.dataset.toneMode) {
      mode = view.dataset.toneMode;
      panel.scrollTop = 0;
      paint();
      panel.querySelector(`[data-tone-mode="${mode}"]`).focus({ preventScroll: true });
    } else if (zone) {
      activeZone = zone.dataset.toneZone;
      syncControls();
    } else if (preset) {
      editZone(presets[Number(preset.dataset.tonePreset)]);
      persist();
    } else if (event.target.closest("[data-tone-reset]")) {
      if (mode === "frames") {
        editFrame(null);
        persistFrames();
        controls.picker.focus({ preventScroll: true });
      } else {
        edit(original);
        persist();
      }
    } else if (event.target.closest("[data-tone-close]")) {
      setOpen(false, true);
    }
  });
  panel.addEventListener("input", event => {
    const { target } = event;
    if (mode === "frames") {
      const current = frameTints.get(activeFrame) ?? defaultFrame;
      if (target === controls.color || target === controls.hex) {
        const color = readColor(target.value);
        if (color) editFrame({ color, strength: current.strength || defaultFrame.strength }, target === controls.hex);
      } else if (target === controls.ranges.strength.input) {
        editFrame({ ...current, strength: Number(target.value) });
      }
      return;
    }
    const current = tone[activeZone];
    if (target === controls.color || target === controls.hex) {
      const color = readColor(target.value);
      if (color) editZone({ ...current, color, strength: current.strength || 48 }, target === controls.hex);
    } else if (target.type === "range") {
      const field = target.id.slice("tone-".length);
      const value = Number(target.value);
      if (field === "position" || field === "range") edit({ ...tone, [field]: value });
      else if (field === "strength" || field === "brightness") editZone({ ...current, [field]: value });
    }
  });
  panel.addEventListener("change", event => {
    if (event.target === controls.picker) {
      activeFrame = controls.picker.value;
      refreshFrames();
      syncControls();
      if (!panel.closest("dialog")) revealFrame();
    } else {
      if (event.target === controls.hex) syncControls();
      if (mode === "frames") persistFrames();
      else persist();
    }
  });
  panel.addEventListener("keydown", event => {
    if (event.target === controls.hex && event.key === "Enter") {
      event.preventDefault();
      syncControls();
      if (mode === "frames") persistFrames();
      else persist();
    }
  });
  window.addEventListener("pagehide", () => {
    persist();
    persistFrames();
  });

  if (bridge) {
    apply(original);
    bridge.postMessage({ action: "loadTone" }).then(json => {
      if (!edited) {
        apply(decode(json));
        lastSaved = JSON.stringify(tone);
        syncControls();
      }
    }).catch(() => {});
    bridge.postMessage({ action: "loadFrames" }).then(json => {
      if (!framesEdited) {
        frameTints = decodeFrames(json);
        savedFrames = JSON.stringify(Object.fromEntries(frameTints));
        refreshFrames();
        syncControls();
      }
    }).catch(() => {});
  } else {
    let saved;
    try {
      saved = localStorage.getItem(key);
      frameTints = decodeFrames(localStorage.getItem(frameKey));
    } catch {}
    savedFrames = JSON.stringify(Object.fromEntries(frameTints));
    apply(decode(saved));
    lastSaved = JSON.stringify(tone);
  }

  window.LaundryBackground = { trigger, dialogTrigger, leaveDialog, refreshFrames };
})();
