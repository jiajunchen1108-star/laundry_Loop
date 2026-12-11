// Provides a browser range control for background color adjustments.
import { theme } from "../theme";

export function BackgroundToneSlider({ label, minimum, maximum, value, onValueChange }) {
  return (
    <input
      aria-label={label}
      type="range"
      min={minimum}
      max={maximum}
      step={1}
      value={value}
      onChange={event => onValueChange(Number(event.currentTarget.value))}
      style={{ width: "100%", height: 34, margin: 0, accentColor: theme.colors.brand, cursor: "pointer" }}
    />
  );
}
