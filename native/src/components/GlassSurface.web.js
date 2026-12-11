// Connects browser glass surfaces to the scene renderer.
import { Image, StyleSheet } from "react-native";
import { glassMaterial } from "./GlassMaterial";
import { GlassFrameTint } from "./GlassFrameTint";
import "./glass-surface.css";

const optics = {
  light: "card",
  dark: "card",
  button: "control",
  dock: "dock",
  dialog: "dialog",
};

export function GlassSurface({ variant, radius, frameId, frameLabel, tintTone = variant }) {
  return (
    <div
      aria-hidden="true"
      className="expo-glass-surface"
      data-live-glass={optics[variant]}
      data-surface-tone={variant}
      data-glass-frame={frameId}
      style={{ borderRadius: radius }}
    >
      <div className="expo-glass-material">
        <Image source={glassMaterial[variant]} accessible={false} resizeMode="stretch" style={styles.image} />
      </div>
      {frameId && <GlassFrameTint id={frameId} label={frameLabel} variant={tintTone} radius={radius} />}
    </div>
  );
}

const styles = StyleSheet.create({
  image: { width: "100%", height: "100%" },
});
