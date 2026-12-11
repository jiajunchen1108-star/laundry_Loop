// Selects a data source and exposes washer simulation controls.
import { GlassSurface } from "./GlassSurface";
import { DrumSimulator } from "./DrumSimulator";
import { useEffect, useRef, useState } from "react";
import { useNavigation } from "@react-navigation/native";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLaundry } from "../context/LaundryContext";
import { theme } from "../theme";

export function DemoControlModal({ visible, onClose }) {
  const navigation = useNavigation();
  const {
    t,
    dataSource,
    setDataSource,
    serverUrl,
    setServerUrl,
    syncStatus,
    appState,
    readOnlyRoom, residentMode,
    resetScenario,
    testConnection,
  } = useLaundry();

  const [pending, setPending] = useState(null);
  const working = pending !== null;
  const [testResult, setTestResult] = useState("");
  const requestId = useRef(0);

  useEffect(() => {
    setPending(null);
    setTestResult("");
    return () => { requestId.current += 1; };
  }, [visible]);

  function close() {
    requestId.current += 1;
    onClose();
  }

  async function runAction(action, destination, params) {
    const id = ++requestId.current;
    setPending("scenario");
    setTestResult("");
    const ok = await action();
    if (id !== requestId.current) return;
    setPending(null);
    if (ok && navigation.isFocused()) {
      close();
      navigation.navigate(destination, params);
    }
  }

  async function handleTest() {
    const id = ++requestId.current;
    setPending("test");
    setTestResult("");
    const result = await testConnection(serverUrl);
    if (id !== requestId.current) return;
    setPending(null);
    setTestResult(result.ok ? t.demo.connectedOk : result.error || t.demo.offlineBanner);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <SafeAreaView style={styles.backdrop}>
        <View style={styles.sheet}>
          <GlassSurface variant="dialog" radius={24} />
          <View style={styles.header}>
            <Text style={styles.title}>{t.demo.modalTitle}</Text>
            <Pressable accessibilityRole="button" onPress={close} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>{t.demo.close}</Text>
            </Pressable>
          </View>

          <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {residentMode ? (
              <Text style={styles.sectionTitle}>{t.resident.liveRoom} · {serverUrl}</Text>
            ) : <>
            <Text style={styles.sectionTitle}>{t.demo.scenariosTitle}</Text>
            <View style={styles.group}>
              <Pressable
                accessibilityRole="button"
                style={styles.presetBtn}
                disabled={working || readOnlyRoom}
                onPress={() => runAction(() => resetScenario("ontime"), "MyLaundryTab", { screen: "MyLaundry" })}
              >
                <Text style={styles.presetBtnText}>{t.demo.scenarioA}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                style={styles.presetBtn}
                disabled={working || readOnlyRoom}
                onPress={() => runAction(() => resetScenario("overdue15s"), "MyLaundryTab", { screen: "MyLaundry" })}
              >
                <Text style={styles.presetBtnText}>{t.demo.scenarioB}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                style={styles.presetBtn}
                disabled={working || readOnlyRoom}
                onPress={() => runAction(() => resetScenario("washing10s"), "LaundryRoom")}
              >
                <Text style={styles.presetBtnText}>{t.demo.scenarioC}</Text>
              </Pressable>

            </View>

            <Text style={styles.sectionTitle}>{t.demo.sourceTitle}</Text>
            <View style={styles.segmentRow}>
              <Pressable
                accessibilityRole="button"
                disabled={working}
                style={[styles.segment, dataSource === "local" && styles.segmentActive]}
                onPress={() => setDataSource("local")}
              >
                <Text
                  style={[
                    styles.segmentText,
                    dataSource === "local" && styles.segmentTextActive,
                  ]}
                >
                  {t.demo.localMode}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={working}
                style={[styles.segment, dataSource === "nodered" && styles.segmentActive]}
                onPress={() => setDataSource("nodered")}
              >
                <Text
                  style={[
                    styles.segmentText,
                    dataSource === "nodered" && styles.segmentTextActive,
                  ]}
                >
                  {t.demo.nodeRedMode}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.inputLabel}>{t.demo.serverUrlLabel}</Text>
            <TextInput
              value={serverUrl}
              editable={!working}
              accessibilityLabel={t.demo.serverUrlLabel}
              onChangeText={setServerUrl}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://192.168.1.23:8096"
              placeholderTextColor={theme.colors.inkMuted}
              style={styles.input}
            />

            <View style={styles.testRow}>
              <Pressable accessibilityRole="button" style={styles.testBtn} onPress={handleTest} disabled={working}>
                <Text style={styles.testBtnText}>
                  {pending === "test" ? t.demo.testing : t.demo.testConnBtn}
                </Text>
              </Pressable>
              {(testResult !== "" || (dataSource === "nodered" && !syncStatus.ok)) && (
                <Text
                  style={[
                    styles.statusMsg,
                    testResult === t.demo.connectedOk ? styles.statusOk : styles.statusErr,
                  ]}
                >
                  {testResult || syncStatus.error}
                </Text>
              )}
            </View>
            <View style={styles.group}>
              {!readOnlyRoom && appState.washers.filter(washer => washer.status === "Washing" || washer.status === "Awaiting pickup").map(washer => (
                <DrumSimulator key={washer.washerId} washer={washer} />
              ))}
            </View>
            </>}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: theme.colors.modalBackdrop,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  sheet: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "100%",
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.ink,
    flex: 1,
  },
  closeBtn: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: theme.colors.brandPale,
  },
  closeBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.ink,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.inkMuted,
    marginTop: 8,
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  group: {
    gap: 8,
    marginBottom: 14,
  },
  presetBtn: {
    minHeight: 44,
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: theme.colors.dividerLight,
  },
  presetBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.ink,
  },
  segmentRow: {
    flexDirection: "row",
    backgroundColor: theme.colors.brandPale,
    borderRadius: 14,
    padding: 3,
    marginBottom: 12,
  },
  segment: {
    minHeight: 44,
    justifyContent: "center",
    flex: 1,
    paddingVertical: 9,
    alignItems: "center",
    borderRadius: 11,
  },
  segmentActive: {
    backgroundColor: theme.colors.brandDark,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.inkMuted,
  },
  segmentTextActive: {
    color: "#FFFFFF",
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: theme.colors.inkMuted,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: theme.colors.dividerLight,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: theme.colors.ink,
    marginBottom: 12,
  },
  testRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  testBtn: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: theme.colors.brand,
  },
  testBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  statusMsg: {
    fontSize: 13,
    fontWeight: "600",
    flexShrink: 1,
  },
  statusOk: {
    color: theme.colors.badgeOnTimeText,
  },
  statusErr: {
    color: theme.colors.badgeOverdueText,
  },
});
