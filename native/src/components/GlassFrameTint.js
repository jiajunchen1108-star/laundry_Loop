// Draws the saved tint on an individual glass frame.
import { StyleSheet, View } from "react-native";
import { useGlassFrame } from "../context/GlassAppearanceContext";
import { theme } from "../theme";

export function GlassFrameTint({ id, label, variant, radius, corners, outlineEdges }) {
  const { selected, tint } = useGlassFrame(id, label);
  if (!selected && !tint?.intensity) return null;

  const cornerStyle = corners || { borderRadius: radius };
  return (
    <View aria-hidden pointerEvents="none" style={[StyleSheet.absoluteFill, cornerStyle,
      tint?.intensity && { backgroundColor: tintColor(tint, variant) }, selected && [styles.selected, outlineEdges]]} />
  );
}

export function SegmentedGlassFrameTint({ id, label, edge, variant = "dark" }) {
  const top = edge === "top";
  const bottom = edge === "bottom";
  const radius = theme.radius.card - 1;
  return <GlassFrameTint id={id} label={label} variant={variant} corners={{
    borderTopLeftRadius: top ? radius : 0, borderTopRightRadius: top ? radius : 0,
    borderBottomLeftRadius: bottom ? radius : 0, borderBottomRightRadius: bottom ? radius : 0,
  }} outlineEdges={{ borderTopWidth: top ? 2 : 0, borderBottomWidth: bottom ? 2 : 0 }} />;
}

function tintColor({ color, intensity }, variant) {
  const [red, green, blue] = color.slice(1).match(/../g).map(channel => parseInt(channel, 16));
  const luma = .2126 * red + .7152 * green + .0722 * blue;
  const limit = variant === "dark"
    ? Math.min(.8, 38 / Math.max(1, luma - 66))
    : Math.min(.8, 42 / Math.max(1, 232 - luma));
  const alpha = Math.round(intensity * limit * 100) / 10000;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

const styles = StyleSheet.create({
  selected: { borderColor: "#5C9DD4", borderWidth: 2 },
});
