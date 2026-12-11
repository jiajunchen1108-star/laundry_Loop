// Arranges page content into responsive columns.
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { theme } from "../theme";

export function usePageLayout() {
  const { width, height } = useWindowDimensions();
  const short = height < 500;
  const wide = width >= 760 && !short;
  return { width, short, wide, statusPanelStyle: styles.statusPanel };
}

export function PageColumns({ primary, children }) {
  const { wide } = usePageLayout();

  return (
    <View style={wide ? styles.row : styles.stack}>
      <View style={wide && styles.column}>{primary}</View>
      <View style={wide && styles.column}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  statusPanel: { backgroundColor: theme.colors.panelSurface },
  stack: {
    gap: 14,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 24,
  },
  column: {
    flex: 1,
    minWidth: 0,
  },
});
