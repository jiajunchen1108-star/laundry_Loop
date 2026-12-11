// Shows the resident’s active washes, pickup deadlines and receipts.
import { GlassSurface } from "../components/GlassSurface";
import { useEffect } from "react";
import { useIsFocused } from "@react-navigation/native";
import { Pressable, StyleSheet, Text } from "react-native";
import { LaundryArtwork } from "../components/LaundryArtwork";
import { AppShell } from "../components/AppShell";
import { usePageLayout } from "../components/PageColumns";
import { GlassCard } from "../components/GlassCard";
import { useLaundry } from "../context/LaundryContext";
import { getMyLaundryForWasher } from "../logic/laundryState";
import { theme } from "../theme";
import { ActiveLaundryCard } from "../components/laundry/ActiveLaundryCard";
import { PickupReceipt } from "../components/laundry/PickupReceipt";
export function MyLaundryScreen({ navigation, route }) {
  const { t, language, appState, myWashers, lastCompletedSession, selectMyWasher } = useLaundry();
  const washerId = route.params?.washerId;
  const selection = washerId == null ? null : getMyLaundryForWasher(appState, washerId);
  const selectedWasher = selection?.myActiveWasher;
  const receipt = selection?.lastCompletedSession
    ?? (washerId == null && myWashers.length === 0 ? lastCompletedSession : null);
  const displayedWasherId = selectedWasher?.washerId ?? receipt?.washerId;
  const activeWashers = selectedWasher
    ? [selectedWasher, ...myWashers.filter(washer => washer.washerId !== washerId)]
    : myWashers;
  const isFocused = useIsFocused();
  const { wide } = usePageLayout();

  useEffect(() => {
    if (isFocused && washerId != null && displayedWasherId === washerId) selectMyWasher(washerId);
  }, [isFocused, washerId, displayedWasherId, selectMyWasher]);

  if (activeWashers.length === 0 && !receipt) {
    return (
      <AppShell title={t.my.title} locationText={t.locationRoom} privatePage hideAlertBanner>
        <GlassCard variant="light" frameId="my-empty" frameLabel={t.my.idleTitle} style={styles.emptyCard}>
          <LaundryArtwork
            language={language}
            style={styles.emptyArtwork}
          />
          <Text style={styles.emptyTitle}>{washerId == null ? t.my.idleTitle : t.my.noWashForWasher}</Text>
          <Text style={styles.emptySub}>{t.my.idleSubtitle}</Text>
        </GlassCard>

        <Pressable
          onPress={() => navigation.navigate("LaundryRoom")}
          style={[styles.ctaButton, wide && styles.emptyActionWide]}
        >
          <GlassSurface variant="button" radius={theme.radius.button} frameId="my-room-link" frameLabel={t.my.idleAction} />
          <Text style={styles.ctaText}>{t.my.idleAction}</Text>
          <Text style={styles.ctaArrow}>→</Text>
        </Pressable>
      </AppShell>
    );
  }

  return (
    <AppShell title={t.my.title} locationText={t.locationRoom} privatePage hideAlertBanner>
      {washerId != null && !displayedWasherId && (
        <Text accessibilityRole="alert" style={styles.emptySub}>{t.my.noWashForWasher}</Text>
      )}
      {receipt && <PickupReceipt session={receipt} />}
      {activeWashers.map(washer => <ActiveLaundryCard key={washer.washerId} washer={washer} />)}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    alignItems: "center",
    paddingVertical: 28,
    gap: 10,
  },
  emptyArtwork: {
    width: 112,
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: theme.colors.inkStrong,
    textAlign: "center",
  },
  emptySub: {
    fontSize: 13.5,
    lineHeight: 19,
    color: theme.colors.inkMuted,
    textAlign: "center",
    paddingHorizontal: 12,
  },
  ctaButton: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: theme.radius.button,
    borderWidth: 1,
    borderColor: "transparent",
  },
  emptyActionWide: {
    width: "100%",
    maxWidth: 500,
    alignSelf: "center",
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
});
