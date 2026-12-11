// Lists the washers in the room and links to each machine.
import { GlassSurface } from "../components/GlassSurface";
import { SegmentedGlassFrameTint } from "../components/GlassFrameTint";
import { useEffect, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LaundryArtwork } from "../components/LaundryArtwork";
import { AppShell } from "../components/AppShell";
import { usePageLayout } from "../components/PageColumns";
import { GlassCard } from "../components/GlassCard";
import { getWasherDotColor } from "../components/StatusBadge";
import { useLaundry } from "../context/LaundryContext";
import { CYCLES, formatClockHHmm } from "../data/mock";
import { theme } from "../theme";
import { WasherRow } from "../components/laundry/WasherRow";
export function LaundryRoomScreen({ navigation }) {
  const {
    t,
    language,
    appState,
    readOnlyRoom, residentMode, residentBusy, openResidentDialog, roomSnapshotPending,
    myActiveWasher,
    startWash,
    syncStatus,
  } = useLaundry();

  const { wide } = usePageLayout();
  const compact = !wide;
  const [selectedWasherId, setSelectedWasherId] = useState(null);

  const isFocused = useIsFocused();
  const pendingStart = useRef(null);
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);

  function closePicker() {
    pendingStart.current = null;
    setStarting(false);
    setStartFailed(false);
    setSelectedWasherId(null);
  }

  useEffect(() => {
    if (!isFocused) closePicker();
  }, [isFocused]);

  function openMyLaundry(washerId) {
    navigation.navigate("MyLaundryTab", { screen: "MyLaundry", params: { washerId } });
  }

  async function chooseCycle(cycleKey) {
    if (readOnlyRoom || pendingStart.current || selectedWasherId === null) return;
    const request = {};
    pendingStart.current = request;
    setStarting(true);
    setStartFailed(false);

    const started = await startWash(selectedWasherId, cycleKey);
    if (pendingStart.current !== request || !navigation.isFocused()) return;
    pendingStart.current = null;
    setStarting(false);
    if (started) {
      closePicker();
      openMyLaundry(selectedWasherId);
    } else {
      setStartFailed(true);
    }
  }

  const washers = appState.washers || [];
  const availableCount = washers.filter(w => w.online !== false && w.status === "Available").length;
  const latestReport = Math.max(0, ...washers.map(w => w.lastSeenAt ?? 0));
  const updatedTime = formatClockHHmm(latestReport || appState.updatedAt || Date.now());

  const ctaLabel = myActiveWasher?.status === "Awaiting pickup" ? t.room.ctaPickupReminder : t.room.ctaMyWash;

  const hero = (
    <GlassCard variant="light" frameId="room-overview" frameLabel={language === "zh" ? "洗衣房概览" : "Room overview"}
      style={styles.heroCard}>
      <View style={styles.heroTopRow}>
        <View style={styles.countRow}>
          <Text style={styles.availableNumber}>{availableCount}</Text>
          <Text style={styles.availableLabel}>{t.room.availableSuffix}</Text>
        </View>
        <Text style={styles.capacityText}>{t.room.totalCapacity(washers.length)}</Text>
      </View>

      <View>
        <LaundryArtwork roomWashers={washers} language={language} style={styles.roomArtwork} />
        <View style={styles.floorDotsRow}>
          {washers.map(w => (
            <View key={w.washerId} style={styles.floorDotItem}>
              <View style={[styles.floorDot, { backgroundColor: getWasherDotColor(w) }]} />
              <Text style={styles.floorDotText}>{w.washerId}</Text>
            </View>
          ))}
        </View>
      </View>
    </GlassCard>
  );


  return (
    <>
      <AppShell title={t.room.title} locationText={t.locationRoom} listAside={hero}
        list={{
          testID: "washer-list",
          keyboardShouldPersistTaps: "handled",
          data: washers,
          keyExtractor: washer => washer.washerId,
          renderItem: ({ item, index }) => (
            <WasherRow washer={item} index={index} count={washers.length} t={t} compact={compact}
              syncStatus={syncStatus} residentMode={residentMode} residentBusy={residentBusy} readOnlyRoom={readOnlyRoom}
              onDetails={washerId => navigation.navigate("WasherDetails", { washerId })}
              onWash={openMyLaundry}
              onReserve={washerId => residentMode ? openResidentDialog("reserve", washerId) : setSelectedWasherId(washerId)} />
          ),
          ListEmptyComponent: (
            <View style={[styles.listSegment, styles.firstRow, styles.listEnd]}>
              <SegmentedGlassFrameTint id="room-status" edge="bottom" />
              <Text style={styles.rowSubline}>{roomSnapshotPending ? (syncStatus.ok ? t.loadingPersonal : t.personalSyncFailed) : t.room.emptyRoom}</Text>
            </View>
          ),
          ListFooterComponent: myActiveWasher ? (
            <Pressable accessibilityRole="button" onPress={() => openMyLaundry(myActiveWasher.washerId)} style={styles.ctaButton}>
              <GlassSurface variant="button" radius={theme.radius.button} frameId="room-my-wash" frameLabel={ctaLabel} />
              <Text style={styles.ctaText}>{ctaLabel}</Text><Text style={styles.ctaArrow}>→</Text>
            </Pressable>
          ) : null,
        }}>
        <View style={[styles.directoryHeading, compact && styles.compactListTop]}>
          <View style={styles.desktopListHeading}>
            <Text style={styles.sectionTitle}>{t.room.statusHeader}</Text>
            <Text style={styles.updatedText}>{language === "zh" ? updatedTime + " " + t.room.updatedAt : t.room.updatedAt + " " + updatedTime}</Text>
          </View>
        </View>
      </AppShell>
      <Modal
        visible={!readOnlyRoom && isFocused && selectedWasherId !== null}
        transparent
        animationType="fade"
        onRequestClose={closePicker}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <GlassSurface variant="dialog" radius={22} />
            <ScrollView contentContainerStyle={styles.modalContent}>
              <Text style={styles.modalTitle}>
                {t.room.chooseCycleTitle} · #{selectedWasherId}
              </Text>
              <Text style={styles.modalSub}>{t.room.chooseCycleSub}</Text>

              <View style={styles.cycleList}>
                {CYCLES.map((cycle) => {
                  const durText =
                    cycle.durationSec < 60
                      ? `${cycle.durationSec} ${t.room.secUnit}`
                      : `${cycle.displayMinutes} ${t.room.minUnit}`;
                  return (
                    <Pressable
                      key={cycle.key}
                      style={styles.cycleItem}
                      accessibilityRole="button"
                      disabled={starting}
                      onPress={() => chooseCycle(cycle.key)}
                    >
                      <Text style={styles.cycleName}>{t.cycles[cycle.key]}</Text>
                      <Text style={styles.cycleDur}>{durText}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {startFailed && (
                <Text accessibilityRole="alert" style={styles.startError}>
                  {syncStatus.error || t.room.washerUnavailable}
                </Text>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={closePicker}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelText}>{t.room.cancel}</Text>
              </Pressable>
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  listSegment: { backgroundColor: "rgba(170,191,211,.54)", paddingHorizontal: 16, borderColor: "#A8BACB", borderLeftWidth: 1, borderRightWidth: 1 },
  firstRow: { borderTopWidth: 1, borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  listEnd: { borderBottomWidth: 1, borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  directoryHeading: { paddingHorizontal: 3, paddingBottom: 8 },
  compactListTop: { marginTop: 16 },
  desktopListHeading: { flex: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  heroCard: {
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  countRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  availableNumber: {
    fontSize: 38,
    fontWeight: "800",
    color: theme.colors.inkStrong,
    lineHeight: 42,
  },
  availableLabel: {
    fontSize: 19,
    fontWeight: "700",
    color: theme.colors.ink,
  },
  capacityText: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.inkMuted,
  },
  roomArtwork: {
    width: "100%",
    marginVertical: 4,
  },
  floorDotsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: 8,
    paddingHorizontal: 14,
  },
  floorDotItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  floorDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
  },
  floorDotText: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.ink,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: theme.colors.inkStrong,
  },
  updatedText: {
    fontSize: 12.5,
    fontWeight: "500",
    color: theme.colors.inkMuted,
  },
  rowSubline: {
    fontSize: 13,
    color: theme.colors.inkMuted,
  },
  ctaButton: {
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: theme.radius.button,
    borderWidth: 1,
    borderColor: "transparent",
  },
  ctaText: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "700",
    color: theme.colors.inkStrong,
  },
  ctaArrow: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.inkStrong,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: theme.colors.modalBackdrop,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 370,
    borderRadius: 22,
    maxHeight: "100%",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#FFFFFF",
  },
  modalContent: {
    padding: 20,
  },
  startError: {
    color: theme.colors.badgeOverdueText,
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: theme.colors.inkStrong,
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 13.5,
    color: theme.colors.inkMuted,
    marginBottom: 14,
  },
  cycleList: {
    gap: 10,
    marginBottom: 14,
  },
  cycleItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 15,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(21, 36, 45, 0.1)",
  },
  cycleName: {
    fontSize: 15,
    fontWeight: "700",
    color: theme.colors.ink,
  },
  cycleDur: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.brand,
  },
  cancelBtn: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "rgba(21, 36, 45, 0.08)",
  },
  cancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.ink,
  },
});
