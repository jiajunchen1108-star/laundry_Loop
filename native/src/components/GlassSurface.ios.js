// Renders glass panels and their tint on iOS.
import { requireNativeView, requireOptionalNativeModule } from "expo";
import { Image, StyleSheet, View } from "react-native";
import { theme } from "../theme";
import { glassMaterial } from "./GlassMaterial";
import { GlassFrameTint } from "./GlassFrameTint";

const nativeEffect = requireOptionalNativeModule("ExpoGlassEffect");
const NativeGlassView = nativeEffect?.isLiquidGlassAvailable && nativeEffect.isGlassEffectAPIAvailable
  ? requireNativeView("ExpoGlassEffect", "GlassView")
  : null;

const nativeTint = {
  light: "#E3EDF0A0",
  dark: "#1E303C91",
  button: "#CBD9DF85",
  dock: "#43596849",
  dialog: "#DDE5E9D6",
};

export function GlassSurface({ variant, radius, frameId, frameLabel, tintTone = variant }) {
  const tintColor = nativeTint[variant];
  const live = Boolean(NativeGlassView && tintColor);
  const rounded = { borderRadius: radius };
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, variant === "dialog" && !live && { borderRadius: radius, backgroundColor: theme.colors.modalBg }]}>
      {live && <NativeGlassView glassEffectStyle="clear" tintColor={tintColor} style={[StyleSheet.absoluteFill, rounded]} />}
      <Image source={glassMaterial[variant]} accessible={false} resizeMode="stretch"
        style={[styles.image, rounded, live && styles.originalRim]} />
      {frameId && <GlassFrameTint id={frameId} label={frameLabel} variant={tintTone} radius={radius} />}
    </View>
  );
}

const styles = StyleSheet.create({
  image: { width: "100%", height: "100%" },
  originalRim: { opacity: 0.36 },
});
