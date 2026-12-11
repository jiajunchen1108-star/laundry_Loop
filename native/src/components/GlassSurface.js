// Renders the shared glass surface on supported native platforms.
import { Image, StyleSheet, View } from "react-native";
import { theme } from "../theme";
import { glassMaterial } from "./GlassMaterial";
import { GlassFrameTint } from "./GlassFrameTint";

export function GlassSurface({ variant, radius, frameId, frameLabel, tintTone = variant }) {
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, variant === "dialog" && { borderRadius: radius, backgroundColor: theme.colors.modalBg }]}>
      <Image source={glassMaterial[variant]} accessible={false} resizeMode="stretch" style={[styles.image, { borderRadius: radius }]} />
      {frameId && <GlassFrameTint id={frameId} label={frameLabel} variant={tintTone} radius={radius} />}
    </View>
  );
}

const styles = StyleSheet.create({
  image: { width: "100%", height: "100%" },
});
