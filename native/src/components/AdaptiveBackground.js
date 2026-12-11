// Combines the room wallpaper, saved tint and platform status bar.
import { StatusBar } from "expo-status-bar";
import { Image, Platform, StyleSheet, View } from "react-native";
import { useAppearance } from "../context/AppearanceContext";
import { roomBackground } from "../data/artwork";
import { theme } from "../theme";
import { registerGlassScene } from "./registerGlassScene";

const watermark = require("../../../public/watermark-glow.png");

export function AdaptiveBackground() {
  const { factor, gradient, lightHeader } = useAppearance();
  const filter = Platform.OS === "web" ? `brightness(${factor})` : [{ brightness: factor }];
  const tintStyle = Platform.OS === "web" ? { backgroundImage: gradient } : { experimental_backgroundImage: gradient };

  return (
    <>
      <View nativeID="laundry-glass-backdrop" pointerEvents="none" aria-hidden
        importantForAccessibility="no-hide-descendants" style={[styles.background, factor !== 1 && { filter }]}>
        <Image ref={registerGlassScene} nativeID="laundry-glass-scene" source={roomBackground} accessible={false}
          resizeMode="stretch" style={styles.image} />
        <View style={styles.watermarkFrame}>
          <Image source={watermark} resizeMode="contain" accessible={false} style={styles.image} />
        </View>
        <View style={[StyleSheet.absoluteFillObject, tintStyle]} />
      </View>
      <StatusBar style={lightHeader ? "light" : "dark"} />
    </>
  );
}

const styles = StyleSheet.create({
  background: {
    ...StyleSheet.absoluteFillObject, backgroundColor: theme.colors.canvas, isolation: "isolate",
  },
  watermarkFrame: { position: "absolute", width: "100%", maxWidth: 760, height: "100%", alignSelf: "center" },
  image: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
});
