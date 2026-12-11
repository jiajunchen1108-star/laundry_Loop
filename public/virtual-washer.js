// Subscribe to room changes and wire up pickup controls for simulated washers.
(() => {
  "use strict";
  const app = window.LaundryLoop;
  const { translations, button, esc, renderScreen, store } = app;
  const resident = /^\/(test[12])\//.exec(location.pathname)?.[1] ?? "tester";
  const sharedRoom = document.documentElement.hasAttribute("data-shared-test-room");
  const classroom = Boolean(app.expoSource);
  const phoneJoin = sharedRoom && location.pathname.startsWith("/phone/");
  const phoneAccounts = ["test1", "test2"];
  const copy = {
    zh: {
      signInPrompt: phoneJoin ? "请输入首次收到的账号和密码，或你后来修改的信息。" : `已填好演示账号 ${resident}。也可以输入自己的账号和密码。`,
      reservationPrompt: "测试机会自动洗涤 10 秒。洗完后，你有 1 分 30 秒取衣。",
      startAtMachine: "测试机即将自动启动，洗涤用时 10 秒。",
      waitingForStart: "等待测试机自动启动",
      confirmCheckIn: "开始演示",
      idle: "选一台空闲测试机，体验 10 秒洗涤。",
      pickup: "我已取走衣物",
      pickupRule: "取走衣物后，请确认取衣，机位将恢复空闲。",
      pickupUnavailable: "机位状态已更新，请查看当前洗衣进度。",
    },
    en: {
      signInPrompt: phoneJoin ? "Sign in with your issued credentials or the ones you set later." : `The ${resident} demo account is filled in. You can also enter your own credentials.`,
      reservationPrompt: "The test wash takes 10 seconds. After it finishes, you have 90 seconds to collect your laundry.",
      startAtMachine: "The test washer will start its 10-second cycle automatically.",
      waitingForStart: "Waiting for the test cycle to start",
      confirmCheckIn: "Start demo",
      idle: "Reserve an available test washer for a 10-second wash.",
      pickup: "I've collected my laundry",
      pickupRule: "After collecting your laundry, confirm pickup to release the washer.",
      pickupUnavailable: "The washer status has changed. Check the current wash.",
    },
  };

  if (classroom) {
    Object.assign(copy.zh, { signInPrompt: "请输入洗衣房账号和密码。", reservationPrompt: "确认后，这台洗衣机将为你预留五分钟。",
      startAtMachine: "机位为你保留，等待启动。", waitingForStart: "本人已预留", confirmCheckIn: "确认预约", idle: "选一台空闲洗衣机开始预约。" });
    Object.assign(copy.en, { signInPrompt: "Sign in with your laundry room account.", reservationPrompt: "Confirm to hold this washer for five minutes.",
      startAtMachine: "Your washer is reserved and waiting to start.", waitingForStart: "Reserved by you", confirmCheckIn: "Confirm reservation", idle: "Choose an available washer to reserve it." });
  }

  for (const [language, labels] of Object.entries(copy)) {
    const t = translations[language];
    for (const key of ["signInPrompt", "reservationPrompt", "startAtMachine", "waitingForStart", "confirmCheckIn"]) t.live[key] = labels[key];
    t.my.idleSubtitle = labels.idle;
    t.sensor.rule = labels.pickupRule;
    t.errors.pickupUnavailable = labels.pickupUnavailable;
  }

  if ((sharedRoom || classroom) && "EventSource" in window) {
    let events;
    function connect() {
      if (events) return;
      events = new EventSource("events");
      events.addEventListener("open", store.refresh);
      events.addEventListener("room-changed", store.refresh);
    }
    window.addEventListener("pagehide", () => { events?.close(); events = null; });
    window.addEventListener("pageshow", connect);
    connect();
  }

  function residentLinks(language) {
    const nav = document.createElement("nav");
    nav.className = "row test-residents";
    nav.setAttribute("aria-label", language === "zh" ? "双人测试" : "Two-user test");
    for (const name of phoneAccounts) {
      const link = document.createElement("a");
      link.href = "/" + name + "/" + location.search;
      link.className = "button light";
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = language === "zh" ? "打开 " + name : "Open " + name;
      nav.append(link);
    }
    return nav;
  }

  const dialog = document.getElementById("dialog");
  const initialized = new WeakSet();
  new MutationObserver(() => {
    const form = dialog.querySelector("#login-form");
    if (form && !phoneJoin && !classroom && !initialized.has(form)) {
      initialized.add(form);
      form.elements.namedItem("username").value = resident;
      form.elements.namedItem("password").value = "laundry-test-only";
    }
    if (sharedRoom && !phoneJoin && !classroom && (form || dialog.querySelector('[data-action="logout"]')) && !dialog.querySelector(".test-residents")) {
      dialog.querySelector(".dialog-body").append(residentLinks(store.getModel().language));
    }
  }).observe(dialog, { subtree: true, childList: true });

  let pendingSession = null;
  let failure = null;
  app.renderScreen = (route, model) => {
    if (resident !== "tester" || (phoneJoin && model.state.username)) {
      document.title = `${model.state.username ?? resident} · ${document.title}`;
    }
    if (route !== "my" && route !== "washer") return renderScreen(route, model);
    function pickupControl(washer) {
      if (washer.hardware || washer.status !== "Awaiting pickup" || !washer.sessionId) return "";
      const confirm = button(copy[model.language].pickup, "test-pickup", {
        id: washer.sessionId, leadingIcon: "check", icon: "arrow", disabled: model.sync !== "online" || pendingSession !== null,
      });
      const error = failure?.sessionId === washer.sessionId ? model.t.errors[failure.code] : "";
      return confirm + (error ? `<p class="error" role="alert">${esc(error)}</p>` : "");
    }
    return renderScreen(route, { ...model, pickupControl });
  };

  document.addEventListener("click", async event => {
    const control = event.target.closest('[data-action="test-pickup"]');
    if (!control || control.disabled || pendingSession !== null) return;
    const sessionId = control.dataset.id;
    const washer = store.getModel().myWashers.find(w => w.sessionId === sessionId && w.status === "Awaiting pickup");
    if (!washer || washer.hardware) return;
    const id = washer.washerId;
    pendingSession = sessionId;
    failure = null;
    store.redraw();
    try {
      const code = await store.perform(() => app.api.confirmSimulatedPickup(id, sessionId));
      if (code) failure = { sessionId, code };
    } finally {
      pendingSession = null;
      store.redraw();
    }
  });
})();
