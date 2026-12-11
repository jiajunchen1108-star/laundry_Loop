// Turn server snapshots into resident views and synchronize changes to the room.
(() => {
  "use strict";
  const { api, translations, pickupScore, pickupScorePolicy } = window.LaundryLoop;
  const offline = document.documentElement.hasAttribute("data-offline-demo");
  const expoSource = window.LaundryLoop.expoSource;
  const languageKey = "laundry-loop-live.language";
  const emptyState = { username: null, washers: [], sessions: [], roomName: "" };
  let state = emptyState;
  let language = offline || navigator.language?.toLowerCase().startsWith("zh") ? "zh" : "en";
  try {
    const savedLanguage = localStorage.getItem(languageKey);
    if (!offline && Object.hasOwn(translations, savedLanguage)) language = savedLanguage;
  } catch {}
  let selectedId = null;
  const dismissedAlerts = new Set();
  let serverTime = Date.now();
  let receivedAt = performance.now();
  let sync = "loading";
  let syncError = null;
  let nextPoll = 0;
  let refreshPending = false;
  let revision = 0;
  let polling = false;
  let writing = false;
  let onChange;

  function phaseProgress(washer, now) {
    const washing = washer.status === "Washing";
    if (!washing && washer.status !== "Awaiting pickup") return null;
    const start = washing ? washer.startedAt : washer.finishedAt;
    const end = washing ? washer.washEndsAt : washer.deadlineAt;
    const at = washer.online ? now : Number.isFinite(washer.lastSeenAt) ? Math.min(now, washer.lastSeenAt) : null;
    const timed = at !== null && Number.isFinite(start) && Number.isFinite(end) && end > start;
    const elapsed = timed ? Math.min(1, Math.max(0, (at - start) / (end - start))) : null;
    const remainingSeconds = timed ? Math.max(0, Math.ceil((end - at) / 1000)) : null;
    return {
      phase: washing ? "wash" : "pickup", start, end,
      fraction: timed && !washing ? 1 - elapsed : elapsed,
      remainingSeconds,
      urgent: !washing && remainingSeconds !== null && remainingSeconds <= 60,
      overdue: !washing && timed && at > end,
      canAnimate: timed && washer.online && sync === "online" && at >= start && at < end,
    };
  }

  function getModel() {
    const [path, query] = location.hash.slice(1).split("?");
    const detailId = path === "/my-laundry" ? new URLSearchParams(query).get("washerId") : null;
    const now = sync === "offline" ? serverTime : serverTime + Math.floor(performance.now() - receivedAt);
    const washers = state.washers.map(w => {
      const progress = phaseProgress(w, now);
      return { ...w, phaseProgress: progress, isOverdue: progress?.overdue ?? false };
    });
    const own = washers.filter(w => w.isMine);
    const completed = state.sessions.filter(s => s.confirmedAt !== null).sort((a, b) => b.confirmedAt - a.confirmedAt);
    const selected = own.find(w => w.washerId === (detailId || selectedId));
    const receipt = detailId ? completed.find(s => s.washerId === detailId) : null;
    const myActiveWasher = selected ?? own[0] ?? null;
    const reminders = own.filter(w => w.status === "Awaiting pickup").sort((a, b) => a.deadlineAt - b.deadlineAt)
      .map(w => ({ key: `${w.sessionId}-${w.isOverdue}`, washerId: w.washerId, isOverdue: w.isOverdue, urgent: w.phaseProgress.urgent }));
    const activeAlert = reminders.find(reminder => !dismissedAlerts.has(reminder.key));
    const scoreSummary = pickupScore(state.sessions, now);
    const { minimumToReserve } = pickupScorePolicy;
    const blockedUntil = state.reservationBlockedUntil ?? null;
    const pickupScoreBlocked = state.username !== null && (Object.hasOwn(state, "reservationBlockedUntil")
      ? Number.isFinite(blockedUntil) && blockedUntil > now
      : scoreSummary.score < minimumToReserve);
    return {
      state: { ...state, washers }, offline, now, language, sync, syncError,
      t: translations[language], myWashers: own, myActiveWasher, detailId, activeAlert, reminders,
      lastCompletedSession: receipt ?? completed[0] ?? null,
      scoreSummary, minimumToReserve, blockedUntil, pickupScoreBlocked,
    };
  }

  function update(data) {
    if (state.username !== data.username) {
      selectedId = null;
      dismissedAlerts.clear();
    }
    state = data;
    if (offline && Object.hasOwn(translations, data.language)) language = data.language;
    serverTime = data.now;
    receivedAt = performance.now();
    sync = "online";
    syncError = null;
  }

  function redraw() {
    onChange?.(getModel());
  }

  async function poll() {
    if (writing || polling || (!offline && document.hidden) || (!refreshPending && performance.now() < nextPoll)) return;
    refreshPending = false;
    const atStart = revision;
    polling = true;
    try {
      const data = await api.state();
      if (atStart === revision) update(data);
    } catch (error) {
      if (atStart === revision) {
        sync = "offline";
        syncError = ["cookiesRequired", "nodeRedUnavailable"].includes(error.message) ? error.message : null;
      }
    } finally {
      polling = false;
      nextPoll = performance.now() + 1500;
      redraw();
      if (refreshPending) poll();
    }
  }

  async function write(request, selection) {
    if (writing) return "busy";
    revision++;
    writing = true;
    try {
      update(await (expoSource ? expoSource.commit(request) : request()));
      if (selection !== undefined) selectedId = selection;
      return null;
    } catch (error) {
      if (error.message === "loginRequired") update({ ...state, username: null, sessions: [],
        washers: state.washers.map(w => ({ ...w, isMine: false, sessionId: null })) });
      return Object.hasOwn(translations[language].errors, error.message) ? error.message : "serverError";
    } finally {
      writing = false;
      nextPoll = 0;
      redraw();
      if (refreshPending) poll();
    }
  }

  function tick() {
    if (document.hidden) return;
    poll();
    redraw();
  }

  window.LaundryLoop.store = {
    getModel,
    redraw,
    renderExpo(snapshot, status, error) {
      if (!expoSource) return;
      if (snapshot && snapshot !== state) update(snapshot);
      sync = status;
      syncError = error === "nodeRedUnavailable" ? error : null;
      redraw();
    },
    perform: write,
    refresh() {
      if (expoSource) return expoSource.refresh();
      refreshPending = true;
      return poll();
    },
    subscribe(handler) {
      onChange = handler;
      redraw();
      if (expoSource) return;
      setInterval(tick, 1000);
      document.addEventListener("visibilitychange", tick);
      window.addEventListener("focus", tick);
      poll();
    },
    setLanguage(value) {
      if (!Object.hasOwn(translations, value)) return;
      if (offline) return write(() => api.setLanguage(value));
      language = value;
      try { localStorage.setItem(languageKey, language); } catch {}
      redraw();
    },
    selectWasher(id) { selectedId = id; redraw(); },
    dismissAlert(key) { dismissedAlerts.add(key); redraw(); },
    login: (username, password) => write(() => api.login(username, password)),
    async enrollPhone() {
      let credentials = null;
      const error = await write(async () => {
        const { credentials: issued, ...room } = await api.enrollPhone();
        credentials = issued;
        return room;
      });
      return { credentials, error };
    },
    logout: () => write(api.logout),
    updateProfile: profile => write(() => api.updateProfile(profile)),
    checkIn: (id, cancel = false) => write(() => api.checkIn(id, cancel), cancel ? null : id),
  };
})();
