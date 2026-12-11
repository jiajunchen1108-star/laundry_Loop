// Render the shared laundry room and each washer’s availability.
(() => {
  "use strict";
  const app = window.LaundryLoop;
  const { esc, frame, artwork, button, clock, statusOf, statusTitle, statusIndicator, roomNavigation } = app;
  const { washerName, weightText, columns, detailsLink, washerMorph } = app.views;

  function roomRow(washer, model) {
    const { t, language, sync, pickupScoreBlocked } = model;
    const status = statusOf(washer);
    const title = statusTitle(washer, t);
    const weight = washer.online && washer.loadWeightGrams !== null ? weightText(washer, t) : "—";
    const description = {
      offline: t.live.deviceOffline,
      unavailable: washer.loadWeightGrams > 0 ? t.live.occupied : t.live.unavailable,
      "checked-in": washer.isMine ? (washer.hardware ? t.live.hardwareStart : t.live.waitingForStart) : null,
      washing: washer.washEndsAt !== null ? `${t.room.cycleEndsAt} ${clock(washer.washEndsAt)}` : t.my.washingDesc,
      awaiting: washer.phaseProgress?.urgent ? t.live.pickupLastMinute : null,
      overdue: t.room.overdueNotice,
    }[status];
    let control = "";
    if (washer.isMine) control = button(t.room.myWashPill, "select-washer", { id: washer.washerId, kind: "plain" });
    else if (status === "available") {
      control = button(pickupScoreBlocked ? t.room.scoreBlocked : t.room.checkInPill, "check-in", {
        id: washer.washerId, kind: "light", disabled: pickupScoreBlocked || sync !== "online",
        accessibleName: model.offline ? (pickupScoreBlocked ? t.room.scoreBlocked : t.room.checkInPill) + " · " + washer.washerId : undefined,
      });
    }
    return `<li class="machine-row blue-row"${washerMorph(washer.washerId)}${frame("room-washer-" + washer.washerId, washerName(washer.washerId, language))}>
      ${roomNavigation.washerDetailsEnabled
        ? '<strong class="machine-no">' + detailsLink(washer.washerId, language, "room") + '</strong>'
        : '<strong class="machine-no" aria-label="' + esc(washerName(washer.washerId, language)) + '">' + esc(washer.washerId) + '</strong>'}
      <div class="machine-info"><strong>${statusIndicator(washer)}${esc(title)}</strong>${description ? `<small class="muted">${esc(description)}</small>` : ""}
        <small class="muted">${esc(t.sensor.label)} · ${esc(weight)}</small></div>
      ${control}
    </li>`;
  }

  function room(model) {
    const { state, t, language, myActiveWasher } = model;
    const washers = state.washers;
    const available = washers.filter(washer => washer.online && washer.status === "Available").length;
    const capacity = language === "zh" ? `共 ${washers.length} 台洗衣机` : `${washers.length} ${washers.length === 1 ? "washer" : "washers"} in total`;
    const keys = washers.slice(0, 3).map(washer => `<span>${statusIndicator(washer)}${esc(washer.washerId)}</span>`).join("");
    const overview = `<section class="card pale room-hero"${frame("room-overview", language === "zh" ? "洗衣房概览" : "Room overview")}>
      <div class="spread"><h2><span class="metric">${available}</span> ${esc(t.room.availableSuffix)}</h2><small class="muted">${esc(capacity)}</small></div>
      ${artwork("room", washers, model)}
      <div class="machine-key">${keys}</div>
    </section>`;
    const mostRecent = washers.reduce((recent, washer) => Math.max(recent, washer.lastSeenAt ?? 0), 0);
    const updated = !mostRecent ? "" : language === "zh" ? `${clock(mostRecent)} 更新` : `Updated ${clock(mostRecent)}`;
    const rows = washers.map(w => roomRow(w, model)).join("");
    const list = rows ? `<ul class="machine-list">${rows}</ul>` : `<p class="empty-machines muted">${esc(t.live.noDevices)}</p>`;
    const directory = `<section class="directory-group"><div class="spread directory-heading">
      <h2 class="section-title">${esc(t.room.statusHeader)}</h2><small class="muted">${esc(updated)}</small>
      </div><div class="card mist room-directory"${frame("room-directory", t.room.statusHeader)}>${list}</div></section>`;
    let action = "";
    if (myActiveWasher) {
      const label = myActiveWasher.status === "Awaiting pickup" ? t.room.ctaPickupReminder : t.room.ctaMyWash;
      action = button(label, "select-washer", { id: myActiveWasher.washerId, kind: "light", leadingIcon: "bell", icon: "arrow" });
    }
    return columns(overview, directory + action);
  }


  Object.assign(app.views, { room });
})();
