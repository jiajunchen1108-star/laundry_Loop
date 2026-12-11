// Select the resident view for the current route.
(() => {
  "use strict";
  const { room, myLaundry, washerInspector, history, score } = window.LaundryLoop.views;
  const { esc, frame, button } = window.LaundryLoop;

  function renderScreen(route, model) {
    if (model.sync !== "online" && !model.state.now) return "";
    if (route === "washer") return washerInspector(model);
    if (route !== "room" && !window.LaundryLoop.browserIdentity && !model.state.username) {
      return `<section class="card pale empty-state"${frame("sign-in-" + route, model.t.live.signIn)}><p>${esc(model.t.live.signInPrompt)}</p>${button(model.t.live.signIn, "login")}</section>`;
    }
    if (route === "my") return myLaundry(model);
    if (route === "history") return history(model);
    if (route === "score") return score(model);
    return room(model);
  }
  Object.assign(window.LaundryLoop, { renderScreen });
})();
