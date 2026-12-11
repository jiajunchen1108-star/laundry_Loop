// Initialize browser entry settings and shared time formatting.
(() => {
  "use strict";
  const app = window.LaundryLoop;
  const formatClock = app.formatClockHHmm;
  app.formatClockHHmm = timestamp => formatClock(timestamp, "—");
  app.browserIdentity = document.documentElement.dataset.access === "browser";
})();
