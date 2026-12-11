// Shows the stages of a washer cycle.
import { StyleSheet, Text, View } from "react-native";
import { theme } from "../theme";
import { GlassCard } from "./GlassCard";

function NodeDot({ mode }) {
  if (mode === "done") {
    return (
      <View style={[styles.dotBase, styles.dotDone]}>
        <Text style={styles.checkMark}>✓</Text>
      </View>
    );
  }
  if (mode === "active") {
    return (
      <View style={[styles.dotBase, styles.dotActiveRing]}>
        <View style={styles.dotActiveCore} />
      </View>
    );
  }
  if (mode === "overdue") {
    return (
      <View style={[styles.dotBase, styles.dotOverdueRing]}>
        <View style={styles.dotOverdueCore} />
      </View>
    );
  }
  return <View style={[styles.dotBase, styles.dotPending]} />;
}

export function WasherTimeline({ title, steps, frameId, frameLabel }) {
  const leftDone = steps[1]?.mode !== "pending";
  const rightDone = steps[2]?.mode === "done";

  return (
    <GlassCard variant="dark" style={styles.container} frameId={frameId} frameLabel={frameLabel}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.trackRow}>
        <NodeDot mode={steps[0]?.mode || "done"} />
        <View style={[styles.connector, leftDone ? styles.connectorSolid : styles.connectorDashed]} />
        <NodeDot mode={steps[1]?.mode || "pending"} />
        <View style={[styles.connector, rightDone ? styles.connectorSolid : styles.connectorDashed]} />
        <NodeDot mode={steps[2]?.mode || "pending"} />
      </View>
      <View style={styles.labelsRow}>
        {steps.map((step, index) => {
          const alignStyle =
            index === 0
              ? styles.alignLeft
              : index === 2
                ? styles.alignRight
                : styles.alignCenter;
          return (
            <View key={index} style={[styles.stepCol, alignStyle]}>
              <Text
                style={[
                  styles.stepLabel,
                  alignStyle,
                  step.mode === "overdue" && styles.overdueText,
                ]}
              >
                {step.label}
              </Text>
              <Text
                style={[
                  styles.stepTime,
                  alignStyle,
                  step.mode === "overdue" && styles.overdueText,
                ]}
              >
                {step.timeText}
              </Text>
            </View>
          );
        })}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    marginTop: 14,
    marginBottom: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.panelText,
    marginBottom: 14,
  },
  trackRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  connector: {
    flex: 1,
    height: 1.5,
    marginHorizontal: 4,
  },
  connectorSolid: {
    backgroundColor: theme.colors.panelMuted,
  },
  connectorDashed: {
    borderBottomWidth: 1.5,
    borderStyle: "dashed",
    borderColor: theme.colors.panelMuted,
    backgroundColor: "transparent",
  },
  dotBase: {
    width: 18,
    height: 18,
    borderRadius: 99,
    alignItems: "center",
    justifyContent: "center",
  },
  dotDone: {
    backgroundColor: theme.colors.panelDivider,
  },
  checkMark: {
    fontSize: 11,
    fontWeight: "800",
    color: theme.colors.white,
    lineHeight: 13,
  },
  dotActiveRing: {
    borderWidth: 2,
    borderColor: theme.colors.dotAwaiting,
    backgroundColor: theme.colors.warningBg,
  },
  dotActiveCore: {
    width: 7,
    height: 7,
    borderRadius: 99,
    backgroundColor: theme.colors.dotAwaiting,
  },
  dotOverdueRing: {
    borderWidth: 2,
    borderColor: theme.colors.dotOverdue,
    backgroundColor: theme.colors.badgeOverdueBg,
  },
  dotOverdueCore: {
    width: 7,
    height: 7,
    borderRadius: 99,
    backgroundColor: theme.colors.dotOverdue,
  },
  dotPending: {
    borderWidth: 1.5,
    borderColor: theme.colors.panelMuted,
    backgroundColor: "transparent",
  },
  labelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  stepCol: {
    flex: 1,
  },
  alignLeft: {
    alignItems: "flex-start",
    textAlign: "left",
  },
  alignCenter: {
    alignItems: "center",
    textAlign: "center",
  },
  alignRight: {
    alignItems: "flex-end",
    textAlign: "right",
  },
  stepLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.panelText,
  },
  stepTime: {
    fontSize: 12,
    color: theme.colors.panelMuted,
    marginTop: 2,
  },
  overdueText: {
    color: theme.colors.panelNegative,
  },
});
