// Connect offline demo controls to the resident screens.
(() => {
  "use strict";

  const app = window.LaundryLoop;
  const renderScreen = app.renderScreen;
  const text = {
    zh: {
      start: "开始演示",
      reserve: "演示洗涤用时 10 秒。洗完后有 90 秒可以取衣。",
      idle: "在洗衣房选一台空闲机位，开始模拟洗衣。",
      pickup: "我已取走衣物",
      pickupRule: "点击确认取衣后，机位将恢复空闲。",
      pickupUnavailable: "这次洗衣尚未进入待取衣状态。",
      controls: "离线演示",
      advance: "快进 2 分钟",
      reset: "重置演示",
      resetPrompt: "清空本机的演示任务和洗衣记录，恢复初始积分？",
      confirmReset: "确认重置",
    },
    en: {
      start: "Start demo",
      reserve: "This demo wash takes 10 seconds. You have 90 seconds to collect it after it finishes.",
      idle: "Choose an available washer to start a demo wash.",
      pickup: "I've collected my laundry",
      pickupRule: "Confirm pickup to make the washer available again.",
      pickupUnavailable: "This wash is not ready for pickup.",
      controls: "Offline demo",
      advance: "Advance 2 minutes",
      reset: "Reset demo",
      resetPrompt: "Clear the local demo washes and history and restore the starting score?",
      confirmReset: "Confirm reset",
    },
  };

  for (const [language, copy] of Object.entries(text)) {
    const t = app.translations[language];
    t.live.confirmCheckIn = copy.start;
    t.live.reservationPrompt = copy.reserve;
    t.my.idleSubtitle = copy.idle;
    t.sensor.rule = copy.pickupRule;
    t.errors.pickupUnavailable = copy.pickupUnavailable;
    t.demo = copy;
  }

  app.renderScreen = (route, model) => {
    if (route !== "my" && route !== "washer") return renderScreen(route, model);
    const pickupControl = washer => {
      if (washer.status !== "Awaiting pickup" || !washer.sessionId) return "";
      return app.button(model.t.demo.pickup, "offline-pickup", {
        id: washer.sessionId,
        accessibleName: model.t.demo.pickup + " · " + washer.washerId,
        leadingIcon: "check",
        icon: "arrow",
        disabled: model.sync !== "online",
      });
    };
    return renderScreen(route, { ...model, pickupControl });
  };
  app.offlineDialogs = (kind, model, noticeText) => {
    const { t } = model;
    const { esc, button } = app;
    let title, content;
    if (kind === "demo-reset") {
      title = t.demo.reset;
      content = `<p>${esc(t.demo.resetPrompt)}</p><div class="dialog-actions">${button(t.demo.confirmReset, "demo-confirm-reset")}</div>`;
    } else if (kind === "account") {
      title = t.live.reminders;
      const { language, reminders } = model;
      const messages = reminders.length
        ? reminders.map(alert => button(noticeText(model, alert), "select-washer",
          { id: alert.washerId, kind: "light", icon: "arrow" })).join("")
        : `<p>${esc(t.live.noReminders)}</p>`;
      content = `${messages}<h3 class="section-title">${esc(t.demo.controls)}</h3>
        ${button(t.demo.advance, "demo-advance", { kind: "light" })}
        ${button(t.demo.reset, "demo-reset", { kind: "light" })}
        ${button(language === "en" ? "Live connection" : "实时连接", "open-live", { kind: "light" })}`;
    }
    return title ? { title, content } : null;
  };

  app.openLive = language => window.webkit.messageHandlers.offlineStorage
    .postMessage({ action: "openLive", language }).catch(console.error);
})();
