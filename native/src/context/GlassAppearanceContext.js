// Persists tint settings separately for each glass frame.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { parseToneColor } from "./AppearanceContext";

const storageKey = "laundry-loop-mark6-glass-v1";
const GlassAppearanceContext = createContext(null);
export const GlassFrameScope = createContext(true);
export const initialGlassTint = { color: "#A5C7FF", intensity: 45 };

function validateTint(tint) {
  const color = parseToneColor(tint?.color);
  if (!color || !Number.isFinite(tint?.intensity)) return null;
  return { color, intensity: Math.max(0, Math.min(100, Math.round(tint.intensity))) };
}

export function GlassAppearanceProvider({ children }) {
  const [stored, setStored] = useState({});
  const [frames, setFrames] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const modified = useRef(new Set());

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(storageKey).then(raw => {
      if (!mounted || !raw) return;
      const entries = Object.entries(JSON.parse(raw) || {}).flatMap(([id, value]) => {
        const tint = validateTint(value);
        return tint && !modified.current.has(id) ? [[id, tint]] : [];
      });
      setStored(current => ({ ...Object.fromEntries(entries), ...current }));
    }).catch(() => {}).finally(() => { if (mounted) setLoaded(true); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(storageKey, JSON.stringify(stored)).catch(() => {});
  }, [loaded, stored]);

  const updateTint = useCallback((id, patch) => {
    modified.current.add(id);
    setStored(current => {
      const next = validateTint({ ...initialGlassTint, ...current[id], ...patch });
      return next ? { ...current, [id]: next } : current;
    });
  }, []);

  const resetTint = useCallback(id => {
    modified.current.add(id);
    setStored(current => {
      if (!Object.hasOwn(current, id)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);

  const registerFrame = useCallback((id, label) => {
    const frame = { id, label };
    setFrames(current => [...current, frame]);
    return () => setFrames(current => current.filter(candidate => candidate !== frame));
  }, []);

  const context = useMemo(() => ({ frames, selected, setSelected, stored, registerFrame, updateTint, resetTint }),
    [frames, selected, stored, registerFrame, updateTint, resetTint]);
  return <GlassAppearanceContext.Provider value={context}>{children}</GlassAppearanceContext.Provider>;
}

export function useGlassAppearance() {
  return useContext(GlassAppearanceContext);
}

export function useGlassFrame(id, label) {
  const enabled = useContext(GlassFrameScope);
  const { registerFrame, stored, selected } = useGlassAppearance();
  useEffect(() => {
    if (enabled && id && label) return registerFrame(id, label);
  }, [enabled, id, label, registerFrame]);
  return { tint: id && stored[id], selected: enabled && id && id === selected };
}
