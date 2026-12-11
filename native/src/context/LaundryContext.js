// Coordinates washer state, session actions, remote updates and the simulation clock.
import { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  SIMULATED_LOAD_GRAMS,
  CYCLES,
  createInitialState,
} from "../data/mock";
import { advanceStateByClock, applyDrumWeight, mark1RoomView, restoreDrumWeights } from "../logic/laundryState";
import { translations } from "../i18n";
import { pickupScore } from "../logic/pickupScore";
import {
  fetchServerState,
  isMark1State,
  normalizeBaseUrl,
  postDrumWeight,
  postFinishWash,
  postResetDemo,
  postStartWash,
} from "../services/api";
import { useRemoteRoomSync } from "../hooks/useRemoteRoomSync";
import { useResidentSession } from "../hooks/useResidentSession";
import { RoomTimeContext, roomTimeAt, subscribeWallClock, updateWallClock } from "../hooks/useWallClock";

const residentEndpoint = typeof document !== "undefined" && document.documentElement?.hasAttribute("data-mark6-classroom")
  ? document.location.origin : normalizeBaseUrl(process.env.EXPO_PUBLIC_LAUNDRY_RESIDENT_URL);
const residentMode = Boolean(residentEndpoint);
const STORAGE_KEY = residentMode ? "laundry_loop_resident_prefs_v1" : "laundry_loop_app_state_v1";
const DEFAULT_SERVER_URL = "http://127.0.0.1:1886/laundry/state";

const launchStateUrl = normalizeBaseUrl(process.env.EXPO_PUBLIC_LAUNDRY_STATE_URL);
const emptyRoom = { washers: [], sessions: [] };

const LaundryContext = createContext(null);

export function LaundryProvider({ children }) {
  const [language, setLanguage] = useState(() => residentMode && globalThis.navigator?.language?.startsWith("zh") ? "zh" : "en");
  const [dataSource, setDataSource] = useState("local");
  const [serverUrl, setServerUrl] = useState(DEFAULT_SERVER_URL);
  const [localState, setLocalState] = useState(() => createInitialState({ demoMode: "ontime" }));
  const [dismissedAlertKey, setDismissedAlertKey] = useState("");
  const [selectedWasherId, selectMyWasher] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const t = translations[language] || translations.en;

  const remoteMode = dataSource === "nodered";
  const endpoint = normalizeBaseUrl(serverUrl);
  const { syncStatus, setSyncStatus, remoteRoom, refreshRoom, commitServerRequest } =
    useRemoteRoomSync({ hydrated, dataSource, endpoint, residentMode });
  const residentSession = useResidentSession(endpoint, commitServerRequest);
  const [, setRuleTime] = useState(null);
  const currentRemote = remoteMode && remoteRoom?.endpoint === endpoint ? remoteRoom : null;
  const mark1 = isMark1State(currentRemote?.state);
  const readOnlyRoom = remoteMode && (!currentRemote || mark1);

  const clockRoom = mark1 ? currentRemote : null;
  const nowMs = roomTimeAt(clockRoom, Date.now());
  const remoteState = currentRemote?.state ?? emptyRoom;
  const roomState = mark1 && endpoint === "mock" ? advanceStateByClock(remoteState, nowMs) : remoteState;
  const appState = mark1 ? mark1RoomView(roomState, nowMs) : remoteMode ? roomState : localState;

  useEffect(() => {
    let active = true;
    const location = typeof document !== "undefined" ? document.location : null;
    const sharedLaunch = location && ["http:", "https:"].includes(location.protocol)
      && new URLSearchParams(location.search).get("demo") === "shared";
    const launchEndpoint = residentEndpoint || launchStateUrl || (sharedLaunch ? location.origin : null);
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const saved = JSON.parse(raw);
        if (saved.language === "zh" || saved.language === "en") setLanguage(saved.language);
        if (!launchEndpoint) {
          if (saved.dataSource === "local" || saved.dataSource === "nodered") setDataSource(saved.dataSource);
          if (typeof saved.serverUrl === "string" && saved.serverUrl.trim()) setServerUrl(saved.serverUrl);
        }
        if (typeof saved.selectedWasherId === "string") selectMyWasher(saved.selectedWasherId);
        const local = saved.localState ?? (saved.dataSource !== "nodered" ? saved.appState : null);
        if (Array.isArray(local?.washers) && Array.isArray(local?.sessions)) {
          setLocalState(advanceStateByClock(restoreDrumWeights(local), Date.now()));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!active) return;
        if (launchEndpoint) {
          setServerUrl(launchEndpoint);
          setDataSource("nodered");
        }
        setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(residentMode ? { language, selectedWasherId } : { language, dataSource, serverUrl, selectedWasherId, localState })
    ).catch(() => {});
  }, [hydrated, language, dataSource, serverUrl, selectedWasherId, localState]);

  useEffect(() => {
    if (!hydrated || dataSource !== "local") return;
    return subscribeWallClock(() => {
      const now = Date.now();
      setLocalState(previous => advanceStateByClock(previous, now, { trackSeconds: false }));
    });
  }, [dataSource, hydrated]);

  useEffect(() => {
    if (!clockRoom || clockRoom.frozenAt) return;
    const now = roomTimeAt(clockRoom, Date.now());
    const times = [
      ...roomState.washers.flatMap(washer => [
        endpoint === "mock" ? washer.washEndsAt : null,
        Number.isFinite(washer.deadlineAt) ? washer.deadlineAt + 1 : null,
      ]),
      ...roomState.sessions.map(session => session.confirmedAt),
    ];
    const next = Math.min(...times.filter(time => Number.isFinite(time) && time > now));
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => setRuleTime(Date.now()), next - now);
    return () => clearTimeout(timer);
  }, [clockRoom, endpoint, nowMs, roomState]);

  async function runServerAction(request) {
    try {
      await commitServerRequest(request, false);
      return true;
    } catch {
      return false;
    }
  }

  async function testConnection(customUrl) {
    const target = normalizeBaseUrl(customUrl || serverUrl);
    try {
      await fetchServerState(target);
      return { ok: true, error: "" };
    } catch (err) {
      const msg = err?.message || "Connection failed";
      return { ok: false, error: msg };
    }
  }

  async function startWash(washerId, cycleKey = "standard") {
    if (readOnlyRoom) return false;
    const target = appState.washers.find((w) => w.washerId === washerId);
    if (target?.status !== "Available") {
      setSyncStatus({ ok: false, error: t.room.washerUnavailable });
      return false;
    }
    const cycle = CYCLES.find((c) => c.key === cycleKey) || CYCLES[0];
    const now = Date.now();
    updateWallClock(now);
    setDismissedAlertKey("");

    if (dataSource === "nodered") {
      const ok = await runServerAction(() => postStartWash(serverUrl, washerId, {
        cycleKey: cycle.key,
        durationSec: cycle.durationSec,
        displayMinutes: cycle.displayMinutes,
      }));
      if (ok) selectMyWasher(washerId);
      return ok;
    }

    setLocalState((prev) => {
      if (!prev.washers.some((w) => w.washerId === washerId && w.status === "Available")) return prev;
      const washEndsAt = now + cycle.durationSec * 1000;
      const sessionId = `session-${washerId}-${now}-${prev.sessions.length}`;
      return {
        ...prev,
        updatedAt: now,
        activeWasherId: washerId,
        lastCompletedSessionId: null,
        washers: prev.washers.map((w) =>
          w.washerId === washerId
            ? {
                ...w,
                loadWeightGrams: SIMULATED_LOAD_GRAMS,
                status: "Washing",
                pickupDeadline: "",
                minutesLeft: 0,
                secondsLeft: 0,
                isMine: true,
                isOverdue: false,
                cycleKey: cycle.key,
                durationMinutes: cycle.displayMinutes,
                startedAt: now,
                washEndsAt,
                finishedAt: null,
                deadlineAt: null,
                ownerName: "Me",
                sessionId,
              }
            : w
        ),
      };
    });
    setSyncStatus({ ok: true, error: "" });
    selectMyWasher(washerId);
    return true;
  }

  async function simulateWashFinished(washerId) {
    const washer = appState.washers.find(item => item.washerId === washerId);
    if (!washer || washer.status !== "Washing") return false;
    if (dataSource === "nodered") {
      return runServerAction(() => postFinishWash(serverUrl, washerId, washer.sessionId));
    }

    const now = Date.now();
    updateWallClock(now);
    setLocalState(prev => {
      const current = prev.washers.find(item => item.washerId === washerId);
      if (current?.status !== "Washing" || current.sessionId !== washer.sessionId) return prev;
      const washers = prev.washers.map(item => item === current
        ? { ...item, washEndsAt: Math.min(now, item.washEndsAt ?? now) }
        : item);
      return advanceStateByClock({ ...prev, washers }, now);
    });
    return true;
  }

  async function simulateDrumWeight(washerId, grams) {
    const washer = appState.washers.find(item => item.washerId === washerId);
    if (!washer || washer.status === "Available" || !Number.isSafeInteger(grams) || grams < 0) return false;
    if (dataSource === "nodered") {
      const ok = await runServerAction(() => postDrumWeight(serverUrl, washerId, grams, washer.sessionId));
      if (!ok) return false;
    } else {
      const now = Date.now();
      updateWallClock(now);
      setLocalState(prev => applyDrumWeight(prev, washerId, washer.sessionId, grams, now));
    }
    if (washer.isMine && washer.status === "Awaiting pickup" && grams === 0) selectMyWasher(washerId);
    return true;
  }

  async function resetScenario(demoMode = "ontime") {
    if (readOnlyRoom) return false;
    const now = Date.now();
    updateWallClock(now);
    setDismissedAlertKey("");

    if (dataSource === "nodered") {
      const ok = await runServerAction(() => postResetDemo(serverUrl, { demoMode }));
      if (ok) selectMyWasher(null);
      return ok;
    }

    setLocalState(createInitialState({ now, demoMode }));
    selectMyWasher(null);
    return true;
  }

  if (!hydrated) return null;
  const scoreSummary = pickupScore(appState.sessions, nowMs);
  const lastCompletedSession = appState.lastCompletedSessionId
    ? appState.sessions.find((s) => s.id === appState.lastCompletedSessionId) || null
    : null;
  const myWashers = appState.washers.filter((w) => w.isMine && w.status !== "Available");
  const showPickupResult = selectedWasherId && lastCompletedSession?.washerId === selectedWasherId;
  const myActiveWasher = myWashers.find((w) => w.washerId === selectedWasherId)
    || (!showPickupResult && (myWashers.find((w) => w.washerId === appState.activeWasherId) || myWashers[0]))
    || null;

  const waitingWashers = myWashers.filter((w) => w.status === "Awaiting pickup");
  const reminder = waitingWashers.sort((a, b) => a.deadlineAt - b.deadlineAt)[0];
  let activeAlert = null;
  if (reminder) {
    const key = `${reminder.sessionId || reminder.washerId}-${
      reminder.isOverdue ? "overdue" : "ready"
    }`;
    activeAlert = {
      key,
      isOverdue: Boolean(reminder.isOverdue),
      washerId: reminder.washerId,
      dismissed: dismissedAlertKey === key,
    };
  }

  return (
    <LaundryContext.Provider
      value={{
        language,
        setLanguage,
        t,
        dataSource,
        setDataSource,
        serverUrl,
        setServerUrl,
        syncStatus,
        refreshRoom,
        readOnlyRoom,
        residentMode,
        ...residentSession,
        residentSnapshot: currentRemote?.state,
        roomSnapshotPending: remoteMode && !currentRemote,
        appState,
        nowMs,
        scoreSummary,
        myWashers,
        myActiveWasher,
        selectMyWasher,
        lastCompletedSession,
        activeAlert,
        dismissActiveAlert: () => activeAlert && setDismissedAlertKey(activeAlert.key),
        startWash,
        simulateWashFinished,
        simulateDrumWeight,
        resetScenario,
        testConnection,
      }}
    >
      <RoomTimeContext.Provider value={clockRoom}>{children}</RoomTimeContext.Provider>
    </LaundryContext.Provider>
  );
}

export function useLaundry() {
  const ctx = useContext(LaundryContext);
  if (!ctx) throw new Error("useLaundry must be used inside LaundryProvider");
  return ctx;
}
