// Route user actions, subscribe to room changes and render the active resident screen.
(() => {
  "use strict";

  const { api, createDialogs, openLive, syncPhaseAnimations, store, renderScreen, esc, frame, icon, button, reminderRing, formatShortDate, browserIdentity, roomNavigation } = window.LaundryLoop;
  const offline = Boolean(openLive);
  const byId = id => document.getElementById(id);
  const scrollArea = document.querySelector(".page-scroll");
  const routePaths = { room: "/", my: "/my-laundry", history: "/history", score: "/history/score" };
  if (roomNavigation.washerDetailsEnabled) routePaths.washer = "/washer";
  let currentRoute;
  let pageError;
  let linkedWasher = null;

  function routeFromUrl() {
    const path = location.hash.slice(1).split("?")[0] || "/";
    return Object.keys(routePaths).find(key => routePaths[key] === path) || "room";
  }

  function routePath(route, washerId) {
    return route === "my" && washerId ? routePaths.my + "?washerId=" + encodeURIComponent(washerId) : routePaths[route];
  }

  function go(route, washerId) {
    const hash = routePath(route, washerId);
    if (hash === (location.hash.slice(1) || "/")) scrollArea.scrollTo(0, 0);
    else location.hash = hash;
  }

  function patchChildren(parent, template) {
    for (const [index, fresh] of Array.from(template.childNodes).entries()) {
      const old = parent.childNodes[index];
      if (!old) { parent.append(fresh.cloneNode(true)); continue; }
      if (old.isEqualNode(fresh)) continue;
      if (old.nodeName !== fresh.nodeName || old.namespaceURI !== fresh.namespaceURI) {
        old.replaceWith(fresh.cloneNode(true));
        continue;
      }
      if (old.nodeType !== Node.ELEMENT_NODE) { old.nodeValue = fresh.nodeValue; continue; }
      for (const attr of Array.from(old.attributes)) if (!fresh.hasAttribute(attr.name)) old.removeAttribute(attr.name);
      for (const attr of fresh.attributes) if (old.getAttribute(attr.name) !== attr.value) old.setAttribute(attr.name, attr.value);
      patchChildren(old, fresh);
    }
    while (parent.childNodes.length > template.childNodes.length) parent.lastChild.remove();
  }

  const previousMarkup = new WeakMap();
  function paint(id, markup) {
    const target = byId(id);
    if (previousMarkup.get(target) === markup) return;
    const template = document.createElement("template");
    template.innerHTML = markup;
    patchChildren(target, template.content);
    previousMarkup.set(target, markup);
  }

  function header({ language, t, now, myWashers, state }, title) {
    const languageButtons = [["zh", "中文", "中文"], ["en", "EN", "English"]].map(([key, label, name]) =>
      `<button type="button" data-action="lang" data-id="${key}" aria-label="${name}" aria-pressed="${language === key}">${label}</button>`).join("");
    const accountLabel = browserIdentity ? t.live.reminders : t.live.account;
    const pickup = myWashers.some(washer => washer.online && washer.status === "Awaiting pickup");
    return `<div class="brand-row">
      <a class="brand" href="#/" aria-label="Laundry Loop"><span class="brand-icon" aria-hidden="true"></span> Laundry Loop</a>
      <div class="header-actions"><div class="lang-switch">${languageButtons}</div>
        ${window.LaundryBackground.trigger(language)}
        ${browserIdentity || state.username
          ? `<button class="icon-button${pickup ? " pickup-bell" : ""}" data-action="account" type="button" aria-label="${esc(accountLabel)}" title="${esc(accountLabel)}">${icon("bell")}${reminderRing(myWashers)}</button>`
          : `<button class="icon-button sign-in" data-action="login" type="button" aria-label="${esc(t.live.signIn)}" title="${esc(t.live.signIn)}"><span>${esc(t.live.signIn)}</span></button>`}</div>
      </div><h1>${esc(title)}</h1><div class="meta-row"><span>${icon("pin")}${esc(t.locationRoom)}</span><span>${esc(formatShortDate(now, language))}</span></div>`;
  }

  function noticeText(model, alert) {
    const { t } = model;
    const message = alert.isOverdue ? t.alerts.overdueBanner : alert.urgent ? t.live.pickupLastMinute : t.alerts.cycleDoneBanner;
    return `${alert.washerId} · ${message}`;
  }

  function notices(model) {
    const { activeAlert, sync, syncError, state, t, pickupScoreBlocked, blockedUntil, scoreSummary, minimumToReserve, language } = model;
    const parts = [];
    const status = syncError ? t.errors[syncError] : sync === "loading" ? t.live.loading
      : sync === "offline" ? (state.now ? t.live.stale : t.live.disconnected) : "";
    if (status) parts.push(`<p class="notice connection-notice" role="status">${esc(status)}</p>`);
    if (pageError) parts.push(`<p class="notice connection-notice" role="alert">${esc(t.errors[pageError])}</p>`);
    if ((currentRoute === "room" || currentRoute === "score") && pickupScoreBlocked) {
      const message = blockedUntil
        ? t.live.unlockAt(new Intl.DateTimeFormat(language === "zh" ? "zh-CN" : "en", {
            month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit",
          }).format(blockedUntil))
        : t.live.reservationScore(scoreSummary.score, minimumToReserve);
      parts.push(`<div class="notice connection-notice score-notice">
        <p>${esc(message)}</p>
        ${currentRoute === "room" ? `<a href="#/history/score">${esc(t.history.viewScoreBtn)}</a>` : ""}
      </div>`);
    }
    if (currentRoute !== "my" && activeAlert) {
      parts.push(`<div class="notice${activeAlert.urgent ? " pickup-notice-urgent" : ""}">
        <button class="notice-open" type="button" data-action="select-washer" data-id="${esc(activeAlert.washerId)}"><span>${esc(noticeText(model, activeAlert))}</span>${icon("arrow")}</button>
        <button type="button" class="notice-dismiss" data-action="dismiss" data-id="${esc(activeAlert.key)}" aria-label="${esc(t.live.dismiss)}">${icon("close")}</button>
      </div>`);
    }
    return parts.join("");
  }

  function draw(model) {
    const next = routeFromUrl();
    if (model.detailId && model.sync === "online" && model.state.username) {
      const visibleId = (model.myActiveWasher ?? model.lastCompletedSession)?.washerId;
      if (visibleId !== model.detailId) {
        history.replaceState(history.state, "", "#" + routePath("my", visibleId));
        model = store.getModel();
      }
    }
    const moved = currentRoute !== next;
    currentRoute = next;
    const { language, t } = model;
    const title = { room: t.room.title, my: t.my.title, history: t.history.title, score: t.score.title,
      washer: roomNavigation.labels[language].title }[next];
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
    document.title = title + " · Laundry Loop";
    paint("header", header(model, title));
    paint("notice-region", notices(model));
    paint("screen", renderScreen(next, model));
    syncPhaseAnimations(model);
    const active = next === "score" ? "history" : next === "washer" ? roomNavigation.origin() : next;
    byId("tabs").setAttribute("aria-label", language === "zh" ? "页面导航" : "Main navigation");
    byId("tabs").dataset.frame = "nav-dock";
    byId("tabs").dataset.frameLabel = language === "zh" ? "底部导航框" : "Navigation dock";
    paint("tabs", ["room", "my", "history"].map(key => `<a class="tab"${frame("nav-" + key, t.tabs[key])} href="#${routePaths[key]}"${key === active ? ' aria-current="page"' : ""}>${icon(key)}<span>${esc(t.tabs[key])}</span></a>`).join(""));
    const panel = model.detailId ? byId("my-washer-" + model.detailId) : null;
    const washerId = panel?.dataset.washerId ?? null;
    if (moved || linkedWasher !== washerId) {
      linkedWasher = washerId;
      if (panel && panel !== byId("screen").querySelector(".washer-window")) {
        panel.scrollIntoView({ block: "start" });
      } else {
        scrollArea.scrollTo(0, 0);
      }
    }
    afterPaint(model);
    window.LaundryBackground.refreshFrames();
  }

  const { openModal, closeModal, submitModal, afterPaint, currentId } = createDialogs({
    paint, clearPaint: element => previousMarkup.delete(element), noticeText,
  });

  document.addEventListener("click", async event => {
    const control = event.target.closest("[data-action]");
    if (!control || control.disabled) return;
    const { action, id } = control.dataset;
    if (Object.hasOwn(routePaths, action)) go(action);
    else if (action === "lang") store.setLanguage(id);
    else if (["account", "check-in", "login", "profile", "demo-reset"].includes(action)) openModal(action, id);
    else if (action === "close") closeModal();
    else if (action === "dismiss") store.dismissAlert(id);
    else if (action === "select-washer") {
      closeModal();
      store.selectWasher(id);
      go("my", id);
    } else if (action === "confirm-check-in") {
      const washerId = currentId();
      submitModal(() => store.checkIn(washerId), () => go("my", washerId));
    } else if (offline && action === "open-live") {
      closeModal();
      openLive(store.getModel().language);
    } else if (offline && action === "offline-pickup") {
      control.disabled = true;
      pageError = await store.perform(() => api.pickup(id));
      control.disabled = false;
      draw(store.getModel());
    } else if (offline && action === "demo-advance") {
      submitModal(() => store.perform(api.advance));
    } else if (offline && action === "demo-confirm-reset") {
      submitModal(() => store.perform(api.reset, null), () => go("room"));
    } else if (action === "logout") {
      submitModal(store.logout, () => go("room"));
    } else if (action === "cancel-check-in") {
      control.disabled = true;
      pageError = await store.checkIn(id, true);
      control.disabled = false;
      draw(store.getModel());
    }
  });

  window.addEventListener("hashchange", () => {
    if (!offline) store.refresh();
    const model = store.getModel();
    roomNavigation.change(currentRoute, routeFromUrl(), model.myActiveWasher?.washerId,
      () => {
        pageError = null;
        closeModal();
        draw(store.getModel());
      }, () => draw(store.getModel()));
  });
  store.subscribe(model => {
    if (!roomNavigation.updating && (!currentRoute || currentRoute === routeFromUrl())) draw(model);
  });
  if (document.documentElement.hasAttribute("data-phone-enrollment")) {
    store.enrollPhone().then(({ credentials, error }) => {
      if (error) {
        pageError = error;
        draw(store.getModel());
      } else if (credentials) openModal("enrollment", credentials);
      else if (!store.getModel().state.username) openModal("login");
    });
  }
})();
