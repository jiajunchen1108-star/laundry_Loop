// Coordinate navigation and shared-element transitions between room and washer views.
(() => {
  "use strict";

  const root = document.documentElement;
  const iphone = root.hasAttribute("data-iphone-app") || window.laundryIPhone === true;
  const washerDetailsEnabled = iphone || root.hasAttribute("data-mark6-classroom");
  if (iphone) root.setAttribute("data-iphone-app", "");

  const washerPages = new Set(["room", "washer", "my"]);
  const pageOrder = { room: 0, washer: 1, my: 2, history: 3, score: 4 };
  const scoreFrames = { history: "history-summary", score: "score-current" };
  const screen = document.getElementById("screen");
  const scroll = document.querySelector(".page-scroll");
  const dock = document.querySelector(".site-footer");

  if ("ResizeObserver" in window) {
    const tabs = dock.querySelector(".tabs");
    new ResizeObserver(() => {
      document.body.style.setProperty("--dock-height", tabs.offsetHeight + "px");
    }).observe(tabs, { box: "border-box" });
  }
  const ease = "cubic-bezier(.23, .79, .19, 1)";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const labels = {
    zh: { title: "洗衣机详情", details: "详情", view: name => `查看 ${name}详情`, back: name => `返回${name}` },
    en: { title: "Washer details", details: "Details", view: name => `View ${name} details`, back: name => `Back to ${name}` },
  };
  let running;
  let entrance;
  let parts = [];

  const params = () => new URLSearchParams(location.hash.split("?")[1]);
  const washerId = () => params().get("washerId");
  const origin = () => params().get("from") === "my" ? "my" : "room";
  const detailHref = (id, from) => `#/washer?${new URLSearchParams({ washerId: id, from })}`;

  function visible(element) {
    const box = element.getBoundingClientRect();
    const viewport = scroll.getBoundingClientRect();
    const bottom = Math.min(viewport.bottom, dock.getBoundingClientRect().top);
    return box.width > 0 && box.bottom > viewport.top && box.top < bottom;
  }

  function cardFor(page, other, id) {
    if (scoreFrames[page] && scoreFrames[other]) {
      const card = screen.querySelector(`[data-frame="${scoreFrames[page]}"]`);
      return card && visible(card) ? card : null;
    }
    if (!washerPages.has(page) || !washerPages.has(other)) return null;
    const cards = [...screen.querySelectorAll("[data-washer-morph]")];
    return cards.find(card => card.dataset.washerMorph === id && visible(card)) ||
      [...screen.querySelectorAll(".room-hero, .washer-hero, .empty-state")].find(visible) ||
      cards.find(visible);
  }

  function clearParts() {
    for (const element of parts) element.removeAttribute("data-route-part");
    parts = [];
  }

  function markParts(card) {
    clearParts();
    if (!card) return;
    const entries = [[card, "card"], [card.querySelector("[data-morph-number], .score-value"), "number"],
      [card.querySelector(".artwork"), "image"]];
    for (const [element, part] of entries) {
      if (!element) continue;
      element.dataset.routePart = part;
      parts.push(element);
    }
  }

  function pageDirection(from, to) {
    if (to === "washer") return 1;
    if (from === "washer" && washerPages.has(to)) return -1;
    return pageOrder[to] >= pageOrder[from] ? 1 : -1;
  }

  function change(from, to, activeId, render, refresh) {
    const id = to === "washer" ? washerId() :
      from === "washer" ? screen.querySelector("[data-washer-inspector]")?.dataset.washerInspector : activeId;
    if (to === "washer" && from && from !== "washer") entrance = { view: from, top: scroll.scrollTop };
    const returnTop = from === "washer" && to === entrance?.view ? entrance.top : null;
    const switching = Boolean(from) && from !== to;
    const focus = () => {
      const heading = document.querySelector("#header h1");
      if (!switching || !heading) return;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    };
    const update = () => {
      render();
      if (returnTop !== null) scroll.scrollTop = returnTop;
    };

    if (running) {
      const previous = running;
      running = null;
      previous.cancel?.();
      clearParts();
      root.removeAttribute("data-room-transition");
      update();
      focus();
      return;
    }
    if (!switching || reducedMotion.matches || document.hidden) {
      update();
      focus();
      return;
    }

    const direction = pageDirection(from, to);
    const oldCard = cardFor(from, to, id);
    const token = {};
    running = token;
    const finished = () => {
      if (running !== token) return;
      running = null;
      clearParts();
      root.removeAttribute("data-room-transition");
      refresh();
      focus();
    };

    if (document.startViewTransition) {
      root.dataset.roomTransition = direction > 0 ? "forward" : "back";
      markParts(oldCard);
      let transition;
      try {
        transition = document.startViewTransition(() => {
          if (running !== token) return;
          clearParts();
          update();
          markParts(cardFor(to, from, id));
        });
      } catch {
        update();
        finished();
        return;
      }
      token.cancel = () => transition.skipTransition();
      transition.ready.catch(() => {});
      transition.finished.then(finished, finished);
      return;
    }

    const before = oldCard?.getBoundingClientRect();
    update();
    const card = cardFor(to, from, id);
    const after = card?.getBoundingClientRect();
    const shift = 32 * direction;
    const animations = [
      scroll.animate?.([
        { opacity: 0.15, transform: `translateX(${shift}px)` },
        { opacity: 1, transform: "none" },
      ], { duration: 470, easing: ease }),
      dock.animate?.([
        { opacity: 0.62, transform: "translateY(7px)" },
        { opacity: 1, transform: "none" },
      ], { duration: 310, easing: ease }),
    ];
    if (before && after && card.animate) {
      const x = before.x - after.x - shift;
      const y = before.y - after.y;
      animations.push(card.animate([
        { opacity: 0.45, transform: `translate(${x}px, ${y}px) scale(${before.width / after.width}, ${before.height / after.height})`, transformOrigin: "top left" },
        { opacity: 1, transform: "none", transformOrigin: "top left" },
      ], { duration: 750, easing: ease }));
    }
    const active = animations.filter(Boolean);
    token.cancel = () => active.forEach(animation => animation.cancel());
    Promise.allSettled(active.map(animation => animation.finished)).then(finished);
  }

  reducedMotion.addEventListener("change", event => {
    if (event.matches) running?.cancel?.();
  });

  window.LaundryLoop.roomNavigation = {
    washerDetailsEnabled, labels, washerId, origin, detailHref, change,
    get updating() { return Boolean(running); },
  };
})();
