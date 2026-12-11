// Draws the icons used in the bottom navigation.
import { StyleSheet, View } from "react-native";

export function TabIcon({ name, stroke }) {
  if (name === "LaundryRoom") {
    return (
      <View style={[iconStyles.box, { borderColor: stroke }]}>
        <View style={[iconStyles.buildingBar, { backgroundColor: stroke }]} />
        <View style={[iconStyles.buildingBarShort, { backgroundColor: stroke }]} />
      </View>
    );
  }
  if (name === "MyLaundryTab") {
    return (
      <View style={[iconStyles.box, { borderColor: stroke, borderRadius: 4 }]}>
        <View style={[iconStyles.drum, { borderColor: stroke }]} />
      </View>
    );
  }
  return (
    <View style={[iconStyles.clockCircle, { borderColor: stroke }]}>
      <View style={[iconStyles.clockHandV, { backgroundColor: stroke }]} />
      <View style={[iconStyles.clockHandH, { backgroundColor: stroke }]} />
    </View>
  );
}

const iconStyles = StyleSheet.create({
  box: {
    width: 18,
    height: 18,
    borderWidth: 1.7,
    borderRadius: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  buildingBar: {
    width: 4,
    height: 9,
    borderRadius: 1,
    position: "absolute",
    left: 3,
    bottom: 2,
  },
  buildingBarShort: {
    width: 4,
    height: 6,
    borderRadius: 1,
    position: "absolute",
    right: 3,
    bottom: 2,
  },
  drum: {
    width: 9,
    height: 9,
    borderRadius: 99,
    borderWidth: 1.6,
    marginTop: 2,
  },
  clockCircle: {
    width: 18,
    height: 18,
    borderRadius: 99,
    borderWidth: 1.7,
    alignItems: "center",
    justifyContent: "center",
  },
  clockHandV: {
    width: 1.6,
    height: 5,
    position: "absolute",
    top: 3,
  },
  clockHandH: {
    width: 4,
    height: 1.6,
    position: "absolute",
    right: 4,
    top: 7,
  },
});
