// Build the icons, controls, washer artwork and status indicators shared by resident views.
(() => {
  "use strict";
  const { formatClockHHmm, formatCountdownMMSS } = window.LaundryLoop;
  const { evaluateSessionOutcome } = window.LaundryLoop;
  const clock = formatClockHHmm;
  const countdown = formatCountdownMMSS;
  const outcome = evaluateSessionOutcome;
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => entities[char]);
  }
  function frame(key, label) {
    return ` data-frame="${esc(key)}" data-frame-label="${esc(label)}"`;
  }

  const paths = {
    room: "M4 20V4h12v16M2 20h20M16 10h4v10M8 8h1M12 8h1M8 12h1M12 12h1M9 20v-4h3v4",
    my: "M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M4 8h16M7 5.5h2M15.5 5.5h.5M16.6 14.2a4.6 4.6 0 1 1-9.2 0 4.6 4.6 0 0 1 9.2 0z",
    history: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0z M12 6.5V12l4 2",
    clock: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0z M12 6.5V12l4 2",
    bell: "M5 16h14l-2-3v-3a5 5 0 0 0-10 0v3z M10 19a2 2 0 0 0 4 0",
    pin: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0z M14.1 10a2.1 2.1 0 1 1-4.2 0 2.1 2.1 0 0 1 4.2 0z",
    score: "m12 2 8 3v6c0 4.4-4 8.1-8 10-4-1.9-8-5.6-8-10V5z m-3.5 9.5 2.5 2.5 4.5-5",
    arrow: "M3 12h16m-6-6 6 6-6 6",
    back: "M21 12H5m6-6-6 6 6 6",
    chevron: "m9 5 7 7-7 7",
    check: "m4 12 5 5L20 6",
    tone: "M4 6h7m4 0h5M4 12h13m4 0h1M4 18h2m4 0h10M11 3v6m6 0v6M6 15v6",
    close: "m6 6 12 12M18 6 6 18",
  };
  function icon(name) {
    return '<svg class="icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[name] || paths.arrow)+'"/></svg>';
  }
  function button(label, action, options = {}) {
    const { id, kind = "primary", icon: glyph, leadingIcon, disabled = false, accessibleName } = options;
    const text = leadingIcon ? '<span class="action-label">'+icon(leadingIcon)+esc(label)+'</span>' : '<span>'+esc(label)+'</span>';
    return '<button type="button" class="button '+esc(kind)+'" data-action="'+esc(action)+'"'+(id == null ? "" : ' data-id="'+esc(id)+'"')+(accessibleName ? ' aria-label="'+esc(accessibleName)+'"' : "")+(disabled ? " disabled" : "")+'>'+text+(glyph ? icon(glyph) : "")+'</button>';
  }
  function statusOf(washer) {
    if (!washer.online) return "offline";
    if (washer.status === "Available") return "available";
    if (washer.status === "Checked in") return "checked-in";
    if (washer.status === "Unavailable") return "unavailable";
    if (washer.status === "Washing") return "washing";
    return washer.isOverdue ? "overdue" : "awaiting";
  }

  function statusTitle(washer, t) {
    if (!washer.online) return t.status.Offline;
    if (washer.isMine && washer.status === "Checked in" && window.LaundryLoop.expoSource) return t.live.waitingForStart;
    return washer.isOverdue ? t.status.Overdue : t.status[washer.status];
  }

  const glassGradients = ["green", "yellow", "red"].map(color => `
    <linearGradient id="phase-glass-${color}" x1=".14" y1="0" x2=".63" y2="1">
      <stop stop-color="var(--phase-${color}-light)"/>
      <stop offset=".21" stop-color="var(--phase-${color})"/>
      <stop offset=".54" stop-color="var(--phase-${color}-deep)"/>
      <stop offset=".79" stop-color="var(--phase-${color})"/>
      <stop offset="1" stop-color="var(--phase-${color}-light)"/>
    </linearGradient>`).join("");
  document.body.insertAdjacentHTML("afterbegin", `<svg class="phase-palette" width="0" height="0" aria-hidden="true" focusable="false"><defs>
    <linearGradient id="phase-rim-light" x1=".14" y1="0" x2=".63" y2="1">
      <stop stop-color="#FFFFFF" stop-opacity=".95"/><stop offset=".32" stop-color="#F8FAFC" stop-opacity=".77"/>
      <stop offset=".65" stop-color="#EFF3F8" stop-opacity=".27"/><stop offset="1" stop-color="#FFFFFF" stop-opacity=".64"/>
    </linearGradient>${glassGradients}</defs></svg>`);

  function phaseTone(washer) {
    if (!washer.online) return "offline";
    if (washer.phaseProgress.phase === "wash") return "green";
    return washer.phaseProgress.urgent ? "red" : "yellow";
  }

  function phaseRing(washer, rx, ry, stroke, { t, glass = true } = {}) {
    const progress = washer.phaseProgress;
    if (!progress || !Number.isFinite(progress.fraction)) return "";
    const fraction = Math.min(1, Math.max(0, progress.fraction));
    const color = phaseTone(washer);
    const path = "M0 -1000A1000 1000 0 1 1 0 1000A1000 1000 0 1 1 0 -1000Z";
    const pen = stroke * 1000 / rx;
    const timedPath = `d="${path}" pathLength="100" data-washer-id="${esc(washer.washerId)}" data-phase="${esc(progress.phase)}"
      stroke-dasharray="100 200" stroke-dashoffset="${(100 * (1 - fraction)).toFixed(4)}"`;
    const rimScale = `scale(${1 + stroke * .27 / rx} ${1 + stroke * .27 / ry})`;
    const endpoint = !progress.canAnimate && (fraction === 0 || fraction === 1) ? ` data-endpoint="${fraction}"` : "";
    const description = t ? ` role="progressbar" aria-label="${esc(washer.washerId)} · ${esc(statusTitle(washer, t))}"
      aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(fraction * 100)}"
      aria-description="${esc(progress.phase === "wash" ? t.my.washingTimerTitle : t.my.pickupTimerTitle)} ${countdown(progress.remainingSeconds)}"` : "";
    const cap = glass || fraction === 0 ? "butt" : "round";
    return `<g class="phase-ring"${endpoint}${description} transform="scale(${rx / 1000} ${ry / 1000})" fill="none" stroke-linecap="${cap}">
      <path class="phase-arc phase-${color}" ${timedPath} stroke-width="${pen}"/>
      ${glass ? `<path class="phase-glint" ${timedPath} stroke-width="${pen * .24}" transform="${rimScale}"/>` : ""}</g>`;
  }

  function reminderRing(washers) {
    const timedWashers = washers.filter(washer => Number.isFinite(washer.phaseProgress?.fraction));
    if (!timedWashers.length) return "";

    const multiple = timedWashers.length > 1;
    const stroke = multiple ? 1.8 : 2;
    const dividerWidth = .45;
    const step = stroke + dividerWidth;
    const firstRadius = Math.min(21, 24 - (timedWashers.length - 1) * step);
    const rings = timedWashers.map((washer, index) => {
      const radius = firstRadius + index * step;
      const divider = index === 0 ? "" : `<circle class="bell-divider" r="${radius - step / 2}" stroke-width="${dividerWidth}"/>`;
      const track = multiple ? `<circle class="bell-track" r="${radius}" stroke-width="${stroke}"/>` : "";
      return divider + track + phaseRing(washer, radius, radius, stroke, { glass: false });
    });
    return `<svg class="bell-phase" viewBox="-22 -22 44 44" fill="none" aria-hidden="true" focusable="false">
      ${rings.join("")}</svg>`;
  }

  function indicatorLamp(washer, radius) {
    return `<circle class="panel-light phase-lamp ${statusOf(washer)}" r="${radius}" aria-hidden="true"/>`;
  }

  function statusIndicator(washer) {
    return `<svg class="status-indicator" width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true" focusable="false">
      ${indicatorLamp(washer, 4.5)}</svg>`;
  }

  const roomGlassCenters = [57, 165, 273];

  function artwork(kind, data, model) {
    const room = kind === "room";
    const washers = room ? data.slice(0, roomGlassCenters.length) : [data];
    const { language, t } = model;
    const labels = [];
    const overlays = [];
    for (const [index, washer] of washers.entries()) {
      if (!washer) continue;
      const status = statusOf(washer);
      labels.push(`${washer.washerId} ${statusTitle(washer, t)}`);
      const center = roomGlassCenters[index];
      const lamp = room ? [center + 32.8, 46.8, 3.27] : [91.35, 25.7, 2.23];
      overlays.push(`<g transform="translate(${lamp[0]} ${lamp[1]})">${indicatorLamp(washer, lamp[2])}</g>`);
      if (status === "washing") {
        const [x, y, width, height] = room ? [center - 19.2, 61.1, 38.4, 38.4] : [26.644, 45.22, 49.352, 50.592];
        overlays.push(`<image class="drum-glass" aria-hidden="true" href="assets/drum-light.svg" x="${x}" y="${y}" width="${width}" height="${height}"/>`);
      }
      const door = room ? [center, 80.3, 22.3, 22.3, 1.35] : [51.32, 70.39, 29.8, 30.4, 1.65];
      const doorArc = phaseRing(washer, door[2], door[3], door[4], { t });
      if (doorArc) overlays.push(`<g transform="translate(${door[0]} ${door[1]})">${doorArc}</g>`);
    }
    const desc = labels.join(" · ") || (language === "zh" ? "洗衣机插图" : "Washer illustration");
    const size = room ? "330 124" : "120 135";
    return `<svg class="artwork ${kind}" role="group" aria-label="${esc(desc)}" viewBox="0 0 ${size}"><image aria-hidden="true" href="assets/blue-${kind}.svg" width="100%" height="100%"/>${overlays.join("")}</svg>`;
  }

  Object.assign(window.LaundryLoop, { clock, countdown, outcome, esc, frame, icon, button, artwork, phaseTone, reminderRing, statusIndicator, statusOf, statusTitle });
})();
