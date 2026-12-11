// Shares layout and typography across the laundry cards.
import { StyleSheet } from "react-native";
import { theme } from "../../theme";

export const laundryCardStyles = StyleSheet.create({
  heroCard: {
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  heroMain: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroLeft: {
    flex: 1,
    paddingRight: 10,
    gap: 8,
  },
  washerTag: {
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: theme.colors.inkMuted,
  },
  heroStatusTitle: {
    fontSize: 27,
    fontWeight: "800",
    color: theme.colors.inkStrong,
    lineHeight: 31,
  },
  heroSub: {
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.inkMuted,
    marginTop: 2,
  },
  washerArtwork: {
    width: "32%",
    maxWidth: 134,
  },
  washerArtworkWide: {
    maxWidth: 190,
  },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.dividerLight,
  },
  footerPair: {
    flex: 1,
    alignItems: "flex-start",
    gap: 3,
  },
  footerDivider: {
    width: 1,
    height: 14,
    backgroundColor: theme.colors.dividerLight,
    marginHorizontal: 14,
  },
  footerLabel: {
    fontSize: 12.5,
    color: theme.colors.inkSoft,
    fontWeight: "500",
  },
  footerVal: {
    fontSize: 13.5,
    fontWeight: "700",
    color: theme.colors.ink,
  },
  middleCard: {
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  middleLabel: { color: theme.colors.panelText, fontSize: 14, fontWeight: "700" },
});
