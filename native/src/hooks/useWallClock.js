// Shares the current display time across countdown subscribers.
import { createContext, useContext, useSyncExternalStore } from "react";

let now = Date.now();
let timer;
const listeners = new Set();

function getTime() {
  return now;
}

export function updateWallClock(value = Date.now()) {
  now = value;
  for (const listener of listeners) listener();
}

export function subscribeWallClock(listener) {
  if (listeners.size === 0) {
    now = Date.now();
    timer = setInterval(updateWallClock, 1000);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) clearInterval(timer);
  };
}

export const RoomTimeContext = createContext(null);

export function roomTimeAt(room, observedAt) {
  return room
    ? room.state.now + Math.max(0, (room.frozenAt ?? observedAt) - room.receivedAt)
    : observedAt;
}

export function useWallClock() {
  const room = useContext(RoomTimeContext);
  const observedAt = useSyncExternalStore(subscribeWallClock, getTime, getTime);
  return roomTimeAt(room, observedAt);
}
