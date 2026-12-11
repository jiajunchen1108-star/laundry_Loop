// Maps touch positions to the background color controls.
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { theme } from "../theme";

export function BackgroundToneSlider({ label, minimum, maximum, value, onValueChange }) {
  const [width, setWidth] = useState(0);
  const left = useRef(0);
  const ratio = (value - minimum) / (maximum - minimum);

  function update(pageX) {
    if (width <= 20) return;
    const offset = Math.max(0, Math.min(1, (pageX - left.current - 10) / (width - 20)));
    onValueChange(Math.round(minimum + offset * (maximum - minimum)));
  }

  return (
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label}
      accessibilityValue={{ min: minimum, max: maximum, now: value }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) => {
        const delta = nativeEvent.actionName === "increment" ? 1 : -1;
        onValueChange(Math.max(minimum, Math.min(maximum, value + delta)));
      }}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={({ nativeEvent }) => {
        left.current = nativeEvent.pageX - nativeEvent.locationX;
        update(nativeEvent.pageX);
      }}
      onResponderMove={({ nativeEvent }) => update(nativeEvent.pageX)}
      onResponderTerminationRequest={() => false}
      style={styles.hit}
    >
      <View pointerEvents="none" style={styles.track}>
        <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
        <View style={[styles.thumb, { left: `${ratio * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { height: 44, paddingHorizontal: 10, justifyContent: "center" },
  track: { height: 4, borderRadius: 2, backgroundColor: "rgba(38, 54, 64, .2)", justifyContent: "center" },
  fill: { height: 4, borderRadius: 2, backgroundColor: theme.colors.brand },
  thumb: {
    position: "absolute", marginLeft: -8, width: 16, height: 16, borderRadius: 8,
    borderWidth: 1, borderColor: theme.colors.brand, backgroundColor: theme.colors.white,
  },
});
