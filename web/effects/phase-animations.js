// Synchronize progress animations and countdowns with the wash cycle.
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const phaseAnimations = new Map();
  const countdownAnimations = new Map();
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function syncCountdown() {
    const active = new Set();
    if (!reducedMotion.matches && !document.hidden) {
      for (const timer of byId("screen").querySelectorAll(".countdown-urgent[data-tick]")) {
        active.add(timer);
        const tick = timer.dataset.tick;
        const key = timer.getAttribute("aria-labelledby") + ":" + tick;
        const previous = countdownAnimations.get(timer);
        if (previous?.key === key) continue;
        previous?.animation.cancel();
        const finalSeconds = Number(tick) <= 10;
        const transform = finalSeconds
          ? ["none", "translateX(-1.5px) scale(1.045)", "translateX(1.5px) scale(1.025)", "none"]
          : ["none", "translateY(-1px) scale(1.03)", "none"];
        const animation = timer.animate({ transform }, { duration: finalSeconds ? 220 : 260, easing: "ease-out" });
        countdownAnimations.set(timer, { key, animation });
      }
    }
    for (const [timer, { animation }] of countdownAnimations) {
      if (active.has(timer)) continue;
      animation.cancel();
      countdownAnimations.delete(timer);
    }
  }

  function syncPhaseProgress(model) {
    const active = new Set();
    if (!reducedMotion.matches && !document.hidden) {
      const byWasher = new Map(model.state.washers.map(w => [w.washerId, w.phaseProgress]));
      for (const el of byId("main").querySelectorAll(".phase-ring [data-washer-id], .wash-fill[data-washer-id]")) {
        const progress = byWasher.get(el.dataset.washerId);
        if (!progress?.canAnimate) continue;
        active.add(el);
        const duration = progress.end - progress.start;
        let animation = phaseAnimations.get(el);
        if (animation?.id !== progress.phase || animation.effect.getTiming().duration !== duration) {
          animation?.cancel();
          const washing = progress.phase === "wash";
          const frames = el.classList.contains("wash-fill")
            ? { width: washing ? ["0%", "100%"] : ["100%", "0%"] }
            : { strokeDashoffset: washing ? ["100", "0"] : ["0", "100"] };
          animation = el.animate(frames, { duration, fill: "both" });
          animation.id = progress.phase;
          phaseAnimations.set(el, animation);
        }
        animation.currentTime = Math.max(0, Math.min(model.now - progress.start, duration));
      }
    }
    for (const [el, animation] of phaseAnimations) {
      if (active.has(el)) continue;
      animation.cancel();
      phaseAnimations.delete(el);
    }
  }

  window.LaundryLoop.syncPhaseAnimations = model => {
    syncPhaseProgress(model);
    syncCountdown();
  };
})();
