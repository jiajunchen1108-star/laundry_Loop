// Manage sign-in, reservation, settings and offline demo dialogs.
(() => {
  "use strict";
  const app = window.LaundryLoop;
  const { browserIdentity, store, esc, button, icon } = app;

  app.createDialogs = ({ paint, clearPaint, noticeText }) => {
    const byId = id => document.getElementById(id);
    const dialog = byId("dialog");
    const dialogContent = byId("dialog-content");
    const offlineDialogs = app.offlineDialogs;
    let modal;

    function openModal(kind, id) {
      const model = store.getModel();
      if ((kind === "check-in" || kind === "profile") && !browserIdentity && !model.state.username) kind = "login";
      modal = { kind, id, username: model.state.username, busy: false };
      window.LaundryBackground.leaveDialog();
      dialogContent.replaceChildren();
      clearPaint(dialogContent);
      renderModal(model);
      if (!dialog.open) dialog.showModal();
      window.LaundryBackground.refreshFrames();
      if (kind === "login") dialog.querySelector("[name=username]").focus();
    }

    function renderModal(model) {
      const { t, state, sync, reminders, pickupScoreBlocked, language } = model;
      const { kind, id } = modal;
      let title, content;
      const demo = offlineDialogs?.(kind, model, noticeText);
      if (demo) ({ title, content } = demo);
      else if (kind === "login") {
        title = t.live.signIn;
        const join = document.documentElement.hasAttribute("data-mark6-classroom")
          ? `<p><a href="/join">${esc(t.live.joinAsNewResident)}</a></p>` : "";
        content = `<form id="login-form" class="stack"><p>${esc(t.live.signInPrompt)}</p>
          <label class="field">${esc(t.live.username)}<input name="username" type="text" autocomplete="username" autocapitalize="off" maxlength="32" required></label>
          <label class="field">${esc(t.live.password)}<input name="password" type="password" autocomplete="current-password" maxlength="128" required></label>
          <div class="dialog-actions"><button type="submit" class="button primary">${esc(t.live.signIn)}</button></div>
        </form>${join}`;
      } else if (kind === "enrollment") {
        title = t.live.enrolled;
        content = `<p>${esc(t.live.keepCredentials)}</p>
          <dl class="enrollment-credentials">
            <dt>${esc(t.live.username)}</dt><dd data-credential="username">${esc(id.username)}</dd>
            <dt>${esc(t.live.password)}</dt><dd data-credential="password">${esc(id.password)}</dd>
          </dl><div class="dialog-actions">${button(t.live.savedCredentials, "close")}</div>`;
      } else if (kind === "profile") {
        title = t.live.profile;
        content = `<form id="profile-form" class="stack">
          <label class="field">${esc(t.live.username)}<input name="username" type="text" value="${esc(state.username)}" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="32" aria-describedby="username-rule" required></label>
          <small id="username-rule" class="muted">${esc(t.live.usernameRule)}</small>
          <label class="field">${esc(t.live.currentPassword)}<input name="currentPassword" type="password" autocomplete="current-password" maxlength="128" required></label>
          <label class="field">${esc(t.live.newPassword)}<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" aria-describedby="password-rule"></label>
          <small id="password-rule" class="muted">${esc(t.live.passwordRule)}</small>
          <div class="dialog-actions"><button type="submit" class="button primary">${esc(t.live.saveProfile)}</button></div></form>`;
      } else if (kind === "check-in") {
        title = t.live.reservationTitle(id);
        const washer = state.washers.find(w => w.washerId === id);
        const available = !pickupScoreBlocked && sync === "online" && washer?.online && washer.status === "Available";
        const hint = pickupScoreBlocked ? (model.blockedUntil ? t.errors.reservationBlocked : t.errors.pickupScoreTooLow) : sync !== "online" ? t.live.disconnected
          : available ? (washer.hardware ? t.live.hardwareReservationPrompt : t.live.reservationPrompt) : t.errors.washerUnavailable;
        const confirm = washer?.hardware ? t.live.hardwareConfirmCheckIn : t.live.confirmCheckIn;
        content = `<p>${esc(hint)}</p><div class="dialog-actions">${button(confirm, "confirm-check-in", { disabled: !available })}</div>`;
      } else {
        title = browserIdentity ? t.live.reminders : t.live.account;
        const edit = document.documentElement.hasAttribute("data-account-settings") ? button(t.live.profile, "profile", { kind: "light" }) : "";
        const actions = browserIdentity ? "" : state.username ? edit + button(t.live.signOut, "logout", { kind: "light" }) : button(t.live.signIn, "login");
        content = `${!browserIdentity && state.username ? `<p><strong>${esc(state.username)}</strong></p>` : ""}
          ${id === "saved" ? `<p role="status">${esc(t.live.profileSaved)}</p>` : ""}
          ${reminders.length ? reminders.map(alert => button(noticeText(model, alert), "select-washer",
            { id: alert.washerId, kind: "light", icon: "arrow" })).join("") : `<p>${esc(t.live.noReminders)}</p>`}
          ${actions ? `<div class="dialog-actions">${actions}</div>` : ""}`;
      }
      dialog.dataset.frame = "dialog-" + kind;
      dialog.dataset.frameLabel = title;
      paint("dialog-content", `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2>
        <div class="dialog-head-actions">${window.LaundryBackground.dialogTrigger(language)}
        <button type="button" class="icon-button" data-action="close" aria-label="${esc(t.live.close)}">${icon("close")}</button></div></div>
        <div class="dialog-body stack">${content}<p class="error" id="dialog-feedback" role="alert" hidden></p></div>`);
    }

    function closeModal() {
      modal = null;
      window.LaundryBackground.leaveDialog();
      if (dialog.open) dialog.close();
      dialogContent.replaceChildren();
      clearPaint(dialogContent);
      window.LaundryBackground.refreshFrames();
    }

    async function submitModal(request, done) {
      const view = modal;
      if (!view || view.busy) return;
      view.busy = true;
      const feedback = byId("dialog-feedback");
      const controls = dialog.querySelectorAll("button:not([data-action=close]), input, select");
      feedback.hidden = true;
      controls.forEach(control => control.disabled = true);
      const error = await request();
      if (modal !== view) return;
      view.busy = false;
      controls.forEach(control => control.disabled = false);
      if (!browserIdentity && error === "loginRequired" && (view.kind === "check-in" || view.kind === "profile")) {
        openModal("login", view.id);
      } else if (error) {
        feedback.textContent = store.getModel().t.errors[browserIdentity && error === "loginRequired" ? "browserSession" : error] || store.getModel().t.errors.serverError;
        feedback.hidden = false;
      } else {
        closeModal();
        done?.(view);
      }
    }

    dialog.addEventListener("submit", event => {
      event.preventDefault();
      const form = new FormData(event.target);
      if (event.target.id === "profile-form") {
        submitModal(() => store.updateProfile(Object.fromEntries(form)), () => openModal("account", "saved"));
      } else if (event.target.id === "login-form") {
        submitModal(() => store.login(form.get("username"), form.get("password")), view => {
          if (view.id) openModal("check-in", view.id);
        });
      }
    });

    function afterPaint(model) {
      if (!dialog.open || !modal || modal.busy) return;
      if (model.state.username !== modal.username && modal.kind !== "login") closeModal();
      else if (offlineDialogs || modal.kind === "check-in" || modal.kind === "account") renderModal(model);
    }

    dialog.addEventListener("close", () => { if (!dialog.open) closeModal(); });
    window.addEventListener("pagehide", closeModal);

    return { openModal, closeModal, submitModal, afterPaint, currentId: () => modal?.id };
  };
})();
