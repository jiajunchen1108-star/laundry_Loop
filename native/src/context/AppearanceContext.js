// Persists background colors, brightness and gradient settings.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";

const storageKey = "laundry-loop-mark6-tone-v1";
const AppearanceContext = createContext(null);

export const defaultAppearance = {
  top: { color: "#F5F8FB", strength: 0, brightness: 100 },
  bottom: { color: "#A4B6C8", strength: 0, brightness: 100 },
  position: 50,
  range: 56,
};
const regions = ["top", "bottom"];
export const tonePresets = [
  { id: "white", color: "#FFFFFF", strength: 100 },
  { id: "silver", color: "#FFFFFF", swatch: "#C6D7E5", strength: 0 },
  { id: "blue", color: "#A5C7FF", strength: 46 },
  { id: "warm", color: "#F0C192", strength: 41 },
  { id: "green", color: "#9ACAB3", strength: 43 },
  { id: "violet", color: "#C6AFE8", strength: 43 },
];

const clampNumber = (value, min, max, fallback) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : fallback;

export function parseToneColor(value) {
  const raw = typeof value === "string" ? value.trim().replace(/^#/, "") : "";
  return /^[\da-f]{6}$/i.test(raw) ? "#" + raw.toUpperCase() : null;
}

function validateTone(tone, fallback) {
  return {
    color: parseToneColor(tone?.color) || fallback.color,
    strength: clampNumber(tone?.strength, 0, 100, fallback.strength),
    brightness: clampNumber(tone?.brightness, 80, 120, fallback.brightness),
  };
}

function validateAppearance(saved) {
  return {
    top: validateTone(saved?.top, defaultAppearance.top),
    bottom: validateTone(saved?.bottom, defaultAppearance.bottom),
    position: clampNumber(saved?.position, 0, 100, defaultAppearance.position),
    range: clampNumber(saved?.range, 0, 100, defaultAppearance.range),
  };
}

function toneProjection({ top, bottom, position, range }) {
  const factor = Math.max(top.brightness, bottom.brightness) / 100;
  const start = position - range / 2;
  const end = position + range / 2;

  function overlay(tone) {
    const brightness = tone.brightness / 100;
    const strength = tone.strength / 100;
    const wallpaper = brightness * (1 - strength) / factor;
    const tint = tone.color.slice(1).match(/../g).map(channel => parseInt(channel, 16) * brightness * strength / factor);
    return { wallpaper, tint };
  }

  const upper = overlay(top);
  const lower = overlay(bottom);
  const blendAt = y => range ? Math.max(0, Math.min(1, (y - start) / range)) : Number(y >= start);
  const interpolate = (from, to, amount) => from + (to - from) * amount;

  function stopColor(stop, otherStop) {
    const alpha = 1 - stop.wallpaper;
    const source = alpha ? stop : otherStop;
    const denominator = 1 - source.wallpaper;
    const color = source.tint.map(channel => denominator ? Math.round(channel / denominator) : 0);
    return `rgba(${color.join(", ")}, ${Number(alpha.toFixed(5))})`;
  }

  function clippedStop(y) {
    const mix = blendAt(y);
    return {
      wallpaper: interpolate(upper.wallpaper, lower.wallpaper, mix),
      tint: upper.tint.map((channel, index) => interpolate(channel, lower.tint[index], mix)),
    };
  }

  const first = start < 0 && Platform.OS !== "web" ? { stop: clippedStop(0), y: 0 } : { stop: upper, y: start };
  const last = end > 100 && Platform.OS !== "web" ? { stop: clippedStop(100), y: 100 } : { stop: lower, y: end };

  function luminanceAt(source, y) {
    const mix = blendAt(y);
    return source.reduce((result, channel, index) => {
      const grade = stop => Math.min(1, factor * (channel * stop.wallpaper + stop.tint[index]) / 255);
      const pixel = interpolate(grade(upper), grade(lower), mix);
      const linear = pixel <= 0.04045 ? pixel / 12.92 : ((pixel + .055) / 1.055) ** 2.4;
      return result + linear * [0.2126, 0.7152, 0.0722][index];
    }, 0);
  }

  return {
    factor,
    gradient: `linear-gradient(180deg, ${stopColor(first.stop, last.stop)} ${first.y}%, ${stopColor(last.stop, first.stop)} ${last.y}%)`,
    lightHeader: luminanceAt([229, 237, 244], 13) < .22,
    darkDockText: luminanceAt([164, 182, 200], 95) > .48,
  };
}

export function AppearanceProvider({ children }) {
  const [appearance, setAppearance] = useState(defaultAppearance);
  const [loaded, setLoaded] = useState(false);
  const modified = useRef(false);
  const projection = useMemo(() => toneProjection(appearance), [appearance]);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(storageKey)
      .then(saved => {
        if (mounted && !modified.current && saved) setAppearance(validateAppearance(JSON.parse(saved)));
      })
      .catch(() => {})
      .finally(() => { if (mounted) setLoaded(true); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(storageKey, JSON.stringify(appearance)).catch(() => {});
    if (Platform.OS !== "web" || typeof document === "undefined") return;

    const root = document.documentElement;
    for (const region of regions) {
      const prefix = region === "top" ? "toneTop" : "toneBottom";
      const { color, strength, brightness } = appearance[region];
      root.dataset[prefix + "Color"] = color;
      root.dataset[prefix + "Strength"] = String(strength);
      root.dataset[prefix + "Brightness"] = String(brightness);
    }
    root.dataset.tonePosition = String(appearance.position);
    root.dataset.toneRange = String(appearance.range);
    root.dataset.toneMode = "color";
    root.style.setProperty("--classroom-tone-gradient", projection.gradient);
    root.style.setProperty("--classroom-tone-brightness", String(projection.factor));
    document.dispatchEvent(new CustomEvent("laundry:tonechange", { detail: { ...appearance, mode: "color" } }));
  }, [loaded, projection, appearance]);

  const updateTone = useCallback((region, update) => {
    modified.current = true;
    setAppearance(previous => {
      const tone = previous[region];
      const next = validateTone({ ...tone, ...(typeof update === "function" ? update(tone) : update) }, tone);
      return next.color === tone.color && next.strength === tone.strength && next.brightness === tone.brightness
        ? previous
        : { ...previous, [region]: next };
    });
  }, []);
  const updateGradient = useCallback((update) => {
    modified.current = true;
    setAppearance(previous => {
      const position = clampNumber(update.position, 0, 100, previous.position);
      const range = clampNumber(update.range, 0, 100, previous.range);
      return position === previous.position && range === previous.range ? previous : { ...previous, position, range };
    });
  }, []);
  const resetAppearance = useCallback(() => {
    modified.current = true;
    setAppearance(defaultAppearance);
  }, []);

  const value = useMemo(() => ({ appearance, updateTone, updateGradient, resetAppearance, ...projection }),
    [appearance, updateTone, updateGradient, resetAppearance, projection]);
  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  return useContext(AppearanceContext);
}
