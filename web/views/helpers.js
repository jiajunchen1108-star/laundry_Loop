// Format washer readings, dates and shared view elements.
(() => {
  "use strict";
  const { esc, roomNavigation } = window.LaundryLoop;

  function washerName(id, language) {
    return language === "zh" ? `${id} 号洗衣机` : `Washer ${id}`;
  }

  function weightText(washer, t) {
    const grams = washer?.loadWeightGrams;
    return Number.isSafeInteger(grams) && grams >= 0 ? `${grams} g` : t.sensor.unknown;
  }

  function dateOf(timestamp, language) {
    if (!Number.isFinite(timestamp)) return "—";
    return new Intl.DateTimeFormat(language === "zh" ? "zh-CN" : "en-US", { month: "short", day: "numeric" }).format(timestamp);
  }

  function minutes(value, model) {
    return `${value} ${model.t.my.minLabel}`;
  }

  function washDurationMs(load) {
    const end = load.finishedAt ?? load.washEndsAt;
    if (Number.isFinite(load.startedAt) && Number.isFinite(end)) return Math.max(0, end - load.startedAt);
    return Number.isFinite(load.durationMinutes) ? load.durationMinutes * 60000 : null;
  }

  function durationText(ms, model) {
    if (ms === null) return "—";
    if (ms === 0 || ms >= 60000) return minutes(Math.ceil(ms / 60000), model);
    return `${Math.ceil(ms / 1000)} ${model.language === "zh" ? "秒" : "sec"}`;
  }

  function pickupTime(session, model) {
    if (!Number.isFinite(session.confirmedAt)) return "—";
    const elapsed = Math.max(0, session.confirmedAt - session.finishedAt);
    if (elapsed < 60000) return model.language === "zh" ? "不足 1 分钟" : "<1 min";
    return minutes(Math.round(elapsed / 60000), model);
  }

  function item(label, value) {
    return `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
  }

  function columns(left, right) {
    return `<div class="columns"><div class="column">${left}</div><div class="column">${right}</div></div>`;
  }

  function detailsLink(id, language, from) {
    const labels = roomNavigation.labels[language];
    const href = esc(roomNavigation.detailHref(id, from));
    const label = esc(labels.view(washerName(id, language)));
    if (from === "my") return '<a class="washer-detail-link" href="' + href + '" aria-label="' + label + '">' + labels.details + '</a>';
    return '<a class="washer-detail-entry" href="' + href + '" aria-label="' + label + '">' +
      '<span data-morph-number>' + esc(id) + '</span></a>';
  }

  function washerMorph(id) {
    return roomNavigation.washerDetailsEnabled ? ' data-washer-morph="' + esc(id) + '"' : "";
  }

  window.LaundryLoop.views = { washerName, weightText, dateOf, minutes, washDurationMs, durationText, pickupTime, item, columns, detailsLink, washerMorph };
})();
