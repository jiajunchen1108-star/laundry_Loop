// Render laundry history and reliability scores.
(() => {
  "use strict";
  const app = window.LaundryLoop;
  const { esc, frame, icon, button, clock, outcome } = app;
  const { washerName, dateOf, washDurationMs, durationText, pickupTime, item, columns } = app.views;

  function record(session, model, delta) {
    const { t, now, language } = model;
    const result = outcome(session, now);
    let tag = t.history.activeTag;
    if (Number.isFinite(delta)) {
      const reason = result.status === "onTime" ? t.score.onTimeTitle : t.score.overdueTitle;
      tag = `${reason} ${delta > 0 ? "+" : ""}${delta}`;
    }
    const cycle = t.cycles[session.cycleKey] ?? "—";
    const subtitle = `${dateOf(session.finishedAt, language)} · ${cycle} · ${durationText(washDurationMs(session), model)}`;
    return [
      `<article class="card mist record"${frame("history-session-" + session.id,
        `${washerName(session.washerId, language)} · ${dateOf(session.finishedAt, language)} ${clock(session.finishedAt)}`)}><div class="spread"><div>`,
      `<h3>${esc(washerName(session.washerId, language))}</h3><p class="muted">${esc(subtitle)}</p></div>`,
      `<span class="pill ${result.status === "onTime" ? "positive" : result.status === "overdue" ? "negative" : ""}">${esc(tag)}</span></div>`,
      '<dl class="details-list">',
      item(t.history.startedRow, clock(session.startedAt)),
      item(t.history.finishedRow, clock(session.finishedAt)),
      item(t.history.confirmedRow, Number.isFinite(session.confirmedAt) ? clock(session.confirmedAt) : t.history.pendingConfirm),
      '</dl><dl class="facts">',
      item(t.history.timeToPickup, pickupTime(session, model)),
      item(t.history.pickupDeadline, clock(session.deadline)),
      "</dl></article>",
    ].join("");
  }

  function scoreValue(value) {
    return `<p class="score-value"><strong class="metric">${esc(value)}</strong><span class="score-max"> / 100</span></p>`;
  }

  function history(model) {
    const { t, now, language, state, scoreSummary } = model;
    const today = new Date(now);
    const start = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
    const next = new Date(today.getFullYear(), today.getMonth() + 1, 1).getTime();
    const sessions = [...state.sessions].sort((a, b) => b.finishedAt - a.finishedAt);
    const completed = sessions.filter((s) => Number.isFinite(s.confirmedAt) && s.confirmedAt >= start && s.confirmedAt < next);
    const duration = completed.reduce((sum, s) => sum + (washDurationMs(s) ?? 0), 0);
    const latest = scoreSummary.ledger.at(-1);
    let scoreHint = t.history.scoreDeltaOpening;
    if (latest) {
      const reason = latest.reason === "onTime" ? t.score.onTimeTitle : t.score.overdueTitle;
      scoreHint = `${latest.delta > 0 ? "+" : ""}${latest.delta} · ${reason}`;
    }
    const summary = [
      `<section class="card pale summary-card"${frame("history-summary", t.history.overviewLabel)}><div class="facts">`,
      `<a href="#/history/score" aria-label="${esc(t.history.viewScoreBtn)}"><strong class="summary-heading">${esc(t.history.scoreLabel)}${icon("chevron")}</strong>${scoreValue(scoreSummary.score)}<small>${esc(scoreHint)}</small></a>`,
      `<div><strong class="summary-heading">${esc(t.history.overviewLabel)}</strong><dl class="details-list">${item(t.history.washesLabel, completed.length)}${item(t.history.washTimeLabel, durationText(duration, model))}</dl></div></div></section>`,
    ].join("");
    const count = sessions.length === 1 ? t.history.recordCountOne : `${sessions.length} ${t.history.recordCount}`;
    const heading = `<div class="spread"><h2 class="section-title wash-records-heading">${esc(t.history.recordsHeading)}</h2><small class="muted">${esc(count)}</small></div>`;
    const empty = `<section class="card mist empty-state"${frame("history-empty", t.history.emptyTitle)}><h3>${esc(t.history.emptyTitle)}</h3><p>${esc(t.history.emptySub)}</p></section>`;
    const deltas = new Map(scoreSummary.ledger.map((event) => [event.id, event.delta]));
    const records = sessions.length ? sessions.map((s) => record(s, model, deltas.get(s.id))).join("") : empty;
    return columns(summary, heading + records + button(t.history.viewScoreBtn, "score", { kind: "light", leadingIcon: "score", icon: "arrow" }));
  }

  function score(model) {
    const { t, language, scoreSummary, minimumToReserve } = model;
    const value = Math.max(0, Math.min(100, Number(scoreSummary.score) || 0));
    const current = `<section class="card pale"${frame("score-current", t.score.currentScore)}><div class="spread"><h2 class="section-title">${esc(t.score.currentScore)}</h2><small class="muted">${esc(t.score.rangeHint)}</small></div>${scoreValue(value)}<progress class="track" value="${value}" max="100" aria-label="${esc(t.score.currentScore)}">${value}%</progress></section>`;
    const ledger = [...scoreSummary.ledger].reverse();
    const count = language === "en" && ledger.length === 1 ? "1 entry" : `${ledger.length} ${t.score.entriesUnit}`;
    const rows = ledger.map((event) => {
      const title = event.reason === "onTime" ? t.score.onTimeTitle : t.score.overdueTitle;
      const details = `${dateOf(event.at, language)} ${clock(event.at)} · ${washerName(event.washerId, language)}`;
      const delta = `${event.delta > 0 ? "+" : ""}${event.delta}`;
      return `<li class="spread"><div><strong>${esc(title)}</strong><small class="muted">${esc(details)}</small></div><b class="${event.delta < 0 ? "negative" : "positive"}">${esc(delta)}</b></li>`;
    }).join("");
    const activity = `<section class="card mist"${frame("score-activity", t.score.activityTitle)}><div class="spread"><h2 class="section-title">${esc(t.score.activityTitle)}</h2><small>${esc(count)}</small></div><ol class="ledger-list">${rows}</ol><dl class="details-list">${item(t.score.openingBalance, 80)}</dl></section>`;
    const rules = `<section class="card mist"${frame("score-rules", t.score.rulesTitle)}><h2 class="section-title">${esc(t.score.rulesTitle)}</h2><dl class="details-list">${item(t.score.rule1Label, "+2")}${item(t.score.rule2Label, "−3")}</dl><p class="muted">${esc(t.score.ruleNote1)} ${esc(t.score.ruleNote2)}</p><p class="muted score-limit">${esc(t.score.reservationMinimum(minimumToReserve))}</p></section>`;
    return columns(current, activity + rules + button(t.score.backBtn, "history", { kind: "light", leadingIcon: "history", icon: "arrow" }));
  }


  Object.assign(app.views, { history, score });
})();
