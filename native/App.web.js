// Connects the classroom web page to its live Expo state and resident actions.
import { useLayoutEffect } from "react";
import { useWallClock } from "./src/hooks/useWallClock";
import ClassroomApp from "./App.js";
import { LaundryProvider, useLaundry } from "./src/context/LaundryContext";
import { checkInResident, confirmSimulatedPickup, fetchResidentState, loginResident, logoutResident, updateResidentProfile } from "./src/services/api";

function initializeResidentWeb(app) {
  if (app.store) return;

  const endpoint = window.location.origin;
  Object.assign(app, require("../shared/pickupTiming"), {
    roomConstants: require("../shared/constants"),
    i18nBase: require("../shared/i18n/base"),
  });
  require("../web/data/common");
  require("../web/data/i18n");
  Object.assign(app, require("../shared/pickupScore"));
  require("../web/adapters/live-api");
  Object.assign(app.api, {
    state: () => fetchResidentState(endpoint),
    login: (username, password) => loginResident(endpoint, username, password),
    logout: () => logoutResident(endpoint),
    updateProfile: profile => updateResidentProfile(endpoint, profile),
    checkIn: (id, cancel) => checkInResident(endpoint, id, cancel),
    confirmSimulatedPickup: (id, sessionId) => confirmSimulatedPickup(endpoint, id, sessionId),
  });
  require("../web/core/store");
  require("../web/views/ui");
  require("../web/core/room-navigation");
  require("../web/views/helpers");
  require("../web/views/room");
  require("../web/views/laundry");
  require("../web/views/history");
  require("../web/views/screens");
  require("../web/views/dialogs");
  require("../web/effects/background-tuner");
  require("../web/effects/glass-scene");
  require("../web/effects/glass-optics");
  require("../web/effects/phase-animations");
  require("../public/virtual-washer");
  require("../web/script");
}

function ResidentWeb() {
  const { residentSnapshot, syncStatus, commitResidentRequest, refreshRoom } = useLaundry();
  const now = useWallClock();

  useLayoutEffect(() => {
    const app = (window.LaundryLoop ??= {});
    const source = (app.expoSource ??= {});
    source.commit = commitResidentRequest;
    source.refresh = refreshRoom;
    initializeResidentWeb(app);
    return () => {
      if (source.commit !== commitResidentRequest) return;
      source.commit = () => { throw new Error("serverError"); };
      source.refresh = () => {};
    };
  }, [commitResidentRequest, refreshRoom]);

  useLayoutEffect(() => {
    const status = !syncStatus.ok ? "offline" : residentSnapshot ? "online" : "loading";
    window.LaundryLoop.store.renderExpo(residentSnapshot, status, syncStatus.error);
  }, [residentSnapshot, syncStatus, now]);
  return null;
}

export default function App() {
  if (document.documentElement.hasAttribute("data-mark6-classroom")) {
    return <LaundryProvider><ResidentWeb /></LaundryProvider>;
  }
  return <ClassroomApp />;
}
