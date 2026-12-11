// Render active cycles, washer details and pickup actions.
(() => {
  "use strict";
  const app = window.LaundryLoop;
  const { esc, frame, artwork, button, icon, clock, countdown, outcome, phaseTone, statusOf, statusTitle, statusIndicator, roomNavigation } = app;
  const { washerName, weightText, durationText, washDurationMs, pickupTime, item, columns, detailsLink, washerMorph } = app.views;

  function timeline(steps, t, washerId, headingTag = "h2", label = t.my.timelineTitle) {
    const markers = steps.map(([label, when, phase]) => [
      `<li class="${phase}"><span class="step-dot" aria-hidden="true">${phase === "done" ? "✓" : ""}</span>`,
      `<strong>${esc(label)}</strong><small>${esc(when)}</small></li>`,
    ].join("")).join("");
    return `<section class="card mist"${frame("laundry-timeline-" + washerId, label)}><${headingTag} class="section-title">${esc(t.my.timelineTitle)}</${headingTag}><ol class="timeline">${markers}</ol></section>`;
  }

  function washerHero(model, load, heading, detail, liveWasher, grouped = false) {
    const { t, language } = model;
    const cycle = t.cycles[load.cycleKey] ?? "—";
    const title = grouped ? `<h3>${esc(heading)}</h3>`
      : `<small class="eyebrow">${esc(washerName(load.washerId, language))}</small><h2>${esc(heading)}</h2>`;
    return [
      `<section class="card pale washer-hero"${frame("laundry-details-" + load.washerId, grouped
        ? `${washerName(load.washerId, language)} · ${heading}` : heading)}><div class="washer-intro"><div>`,
      title,
      `<p class="muted">${statusIndicator(liveWasher)}${esc(detail)}</p><p class="muted">${esc(t.sensor.label)} · ${esc(liveWasher.online ? weightText(liveWasher, t) : "—")}</p></div>`,
      artwork("washer", liveWasher, model),
      '</div><dl class="facts">',
      item(t.my.cycleLabel, cycle),
      item(load.status === "Washing" ? t.live.minutesEstimated : t.my.durationLabel,
        durationText(washDurationMs(load), model)),
      "</dl></section>",
    ].join("");
  }

  function emptyLaundry(model) {
    const { t } = model;
    const available = model.state.washers.find(w => w.online && w.status === "Available");
    const card = `<section class="card pale empty-state"${frame("laundry-empty", t.my.idleTitle)}>${artwork("washer", available, model)}<h2>${esc(t.my.idleTitle)}</h2><p class="muted">${esc(t.my.idleSubtitle)}</p></section>`;
    return columns(card, button(t.my.idleAction, "room", { kind: "primary", leadingIcon: "room", icon: "arrow" }));
  }

  function completedLaundry(model, load) {
    const { t, now } = model;
    const onTime = outcome(load, now).status === "onTime";
    const result = onTime ? t.my.onTimeResult : t.my.lateResult;
    const heading = `${t.my.confirmedAt} · ${clock(load.confirmedAt)}`;
    const released = { washerId: load.washerId, status: "Available", online: true, loadWeightGrams: 0 };
    const hero = washerHero(model, load, t.status.PickedUp, heading, released);
    const facts = item(t.my.pickupResultLabel, result) + item(t.my.timeToPickupLabel, pickupTime(load, model));
    const resultCard = `<section class="card mist"${frame("laundry-result-" + load.washerId, t.my.pickupResultLabel)}><h2 class="section-title">${esc(t.my.pickupResultLabel)}</h2><dl class="facts">${facts}</dl><p class="muted">${esc(t.my.savedToHistory)}</p></section>`;
    const steps = [[t.my.stepStarted, clock(load.startedAt), "done"], [t.my.stepFinished, clock(load.finishedAt), "done"], [t.my.stepPickedUp, clock(load.confirmedAt), "done"]];
    return columns(hero, resultCard + timeline(steps, t, load.washerId));
  }

  function phaseBar(washer, label) {
    const { fraction, phase, canAnimate } = washer.phaseProgress;
    const percent = fraction * 100;
    const id = encodeURIComponent(washer.washerId);
    return `<svg class="track wash-track phase-bar tone-${phaseTone(washer)}${canAnimate ? " running" : ""}" role="progressbar"
      aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(percent)}">
      <defs>
        <linearGradient id="bar-depth-${id}" x2="0" y2="1">
          <stop class="bar-light"/><stop offset=".32" class="bar-color"/><stop offset=".75" class="bar-color"/><stop offset="1" class="bar-shade"/>
        </linearGradient>
        <linearGradient id="bar-sheen-${id}" gradientUnits="userSpaceOnUse" x2="104" y2="0" spreadMethod="repeat">
          <stop stop-color="white" stop-opacity="0"/><stop offset=".44" stop-color="white" stop-opacity="0"/>
          <stop offset=".68" stop-color="white" stop-opacity=".32"/><stop offset=".9" stop-color="white" stop-opacity="0"/>
          ${canAnimate ? `<animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="${phase === "wash" ? 104 : -104} 0" dur="2.2s" repeatCount="indefinite"/>` : ""}
        </linearGradient>
        <pattern id="bar-glass-${id}" patternUnits="userSpaceOnUse" width="104" height="5">
          <rect width="104" height="5" fill="url(#bar-depth-${id})"/>
          <rect class="bar-shine" width="104" height="5" fill="url(#bar-sheen-${id})"/>
        </pattern>
      </defs>
      <rect class="wash-fill" data-washer-id="${esc(washer.washerId)}" width="${percent.toFixed(3)}%" height="100%" rx="2.5" fill="url(#bar-glass-${id})"/>
    </svg>`;
  }

  function activeLaundry(model, washer) {
    const { t } = model;
    const washing = washer.status === "Washing";
    const overdue = !washing && washer.isOverdue;
    const phase = washing ? t.status.Washing : overdue ? t.status.Overdue : t.status.ReadyForPickup;
    const heading = washer.online ? phase : t.status.Offline;
    const detail = !washer.online ? `${t.live.lastWashState} · ${phase}`
      : washing ? t.my.washingDesc : t.my.collectLaundry;
    const hero = washerHero(model, washer, heading, detail, washer, true);
    const { end, remainingSeconds: seconds, urgent, fraction } = washer.phaseProgress;
    const timerLabel = washing ? t.my.washingTimerTitle : t.my.pickupTimerTitle;
    const endLabel = washing ? t.my.washingUntil : t.my.pickUpBy;
    const pickupFinalMinute = urgent && seconds > 0 && washer.online && model.sync === "online";
    const countdownId = "countdown-label-" + encodeURIComponent(washer.washerId);
    const washerLabel = washerName(washer.washerId, model.language);
    const timerFrame = frame("laundry-timer-" + washer.washerId, washerLabel + " · " + timerLabel);
    const timer = fraction !== null ? [
      `<section class="card mist time-card${urgent && washer.online ? " pickup-urgent" : ""}"${timerFrame}><h3 id="${countdownId}" class="section-title">${icon("clock")} ${esc(timerLabel)}</h3>`,
      `<div class="spread"><strong role="timer" aria-labelledby="${countdownId}" class="metric${overdue ? " negative" : ""}${pickupFinalMinute ? " countdown-urgent" : ""}"${pickupFinalMinute ? ` data-tick="${seconds}"` : ""}>${esc(countdown(seconds))}</strong><span>${esc(endLabel)} <b>${esc(clock(end))}</b></span></div>`,
      phaseBar(washer, timerLabel),
      "</section>",
    ].join("") : `<section class="card mist time-card"${timerFrame}><h3 class="section-title">${esc(timerLabel)}</h3><p>${esc(t.live.durationUnknown)}</p></section>`;
    const warning = overdue ? `<aside class="card alert"><strong>${esc(t.my.overdueBannerTitle)}</strong><p>${esc(t.my.overdueBannerBody)}</p></aside>` : "";
    const steps = [
      [t.my.stepStarted, clock(washer.startedAt), "done"],
      [t.my.stepFinished, clock(washing ? end : washer.finishedAt), washing ? "current" : "done"],
      [t.my.stepPickup, overdue ? t.my.stepOverdue : t.my.stepPending, overdue ? "late" : washing ? "later" : "current"],
    ];
    const note = !washer.online ? t.live.deviceOffline : washing ? "" : (washer.hardware ? t.live.hardwarePickup : t.sensor.rule);
    const guidance = note ? `<p class="muted">${esc(note)}</p>` : "";
    const actions = warning + guidance + (model.pickupControl?.(washer) ?? "");
    return `<div class="washer-window-details">${hero}${timer}${timeline(steps, t, washer.washerId, "h3", washerLabel + " · " + t.my.timelineTitle)}</div>
      ${actions ? `<div class="washer-window-actions">${actions}</div>` : ""}`;
  }

  function checkedInLaundry(model, washer) {
    const { t, sync } = model;
    const title = washer.hardware ? t.live.hardwareWaiting : t.live.waitingForStart;
    const start = washer.hardware ? t.live.hardwareStart : t.live.startAtMachine;
    const control = button(t.live.cancelCheckIn, "cancel-check-in", { id: washer.washerId, kind: "light", disabled: sync !== "online" });
    return `<div class="washer-window-details"><section class="card pale washer-hero"${frame("laundry-details-" + washer.washerId,
      washerName(washer.washerId, model.language) + " · " + title)}>
      <h3 class="section-title">${esc(title)}</h3>
      <p>${esc(washer.online ? start : t.live.deviceOffline)}</p>
      <dl class="facts">${item(t.live.checkInExpires, clock(washer.checkInExpiresAt))}</dl>
    </section></div><div class="washer-window-actions">${control}</div>`;
  }

  function washerWindow(model, washer, inspector = false) {
    const { language } = model;
    const id = esc(washer.washerId);
    const name = esc(washerName(washer.washerId, language));
    const detail = washer.status === "Checked in" ? checkedInLaundry(model, washer) : activeLaundry(model, washer);
    const title = '<h2 class="washer-window-title" id="my-washer-title-' + id + '" data-morph-number>' + name + '</h2>';
    const header = roomNavigation.washerDetailsEnabled && !inspector
      ? '<div class="washer-detail-tools">' + title + detailsLink(washer.washerId, language, "my") + '</div>'
      : title;
    return '<section class="washer-window" id="my-washer-' + id + '" data-washer-id="' + id + '"' +
      washerMorph(washer.washerId) + frame("laundry-washer-" + id, name) + ' aria-labelledby="my-washer-title-' + id + '">' +
      header + detail + '</section>';
  }

  function myLaundry(model) {
    const { myWashers, lastCompletedSession } = model;
    if (!myWashers.length) return lastCompletedSession ? completedLaundry(model, lastCompletedSession) : emptyLaundry(model);
    return '<div class="stack">' + myWashers.map(washer => washerWindow(model, washer)).join("") + '</div>';
  }

  function washerInspector(model) {
    const { state, t, language, sync, pickupScoreBlocked } = model;
    const id = roomNavigation.washerId();
    const from = roomNavigation.origin();
    const labels = roomNavigation.labels[language];
    const backHref = from === "my" ? "#/my-laundry" : "#/";
    const back = '<a class="washer-detail-back" href="' + backHref + '">' + icon("arrow") + esc(labels.back(t.tabs[from])) + '</a>';
    const washer = state.washers.find(item => item.washerId === id);
    if (!washer) return '<div class="stack">' + back + '<p class="card pale">' + esc(t.live.noDevices) + '</p></div>';

    let content;
    if (washer.isMine && model.myWashers.some(item => item.washerId === id)) {
      content = washerWindow(model, washer, true);
    } else {
      const name = washerName(id, language);
      const status = statusTitle(washer, t);
      const weight = washer.online ? weightText(washer, t) : "—";
      const details = '<div class="washer-intro"><div><h2 data-morph-number>' + esc(name) + '</h2>' +
        '<p class="muted">' + statusIndicator(washer) + esc(status) + '</p>' +
        '<p class="muted">' + esc(t.sensor.label) + ' · ' + esc(weight) + '</p></div>' +
        artwork("washer", washer, model) + '</div>';
      const control = statusOf(washer) === "available" ? button(
        pickupScoreBlocked ? t.room.scoreBlocked : t.room.checkInPill, "check-in", {
          id, kind: "light", disabled: pickupScoreBlocked || sync !== "online",
          accessibleName: (pickupScoreBlocked ? t.room.scoreBlocked : t.room.checkInPill) + " · " + id,
        }) : "";
      content = '<section class="card pale"' + washerMorph(id) + frame("washer-inspector-" + id, name) + '>' + details +
        (control ? '<div class="washer-detail-actions">' + control + '</div>' : '') + '</section>';
    }
    return '<div class="washer-inspector stack" data-washer-inspector="' + esc(id) + '">' + back + content + '</div>';
  }


  Object.assign(app.views, { myLaundry, washerInspector });
})();
