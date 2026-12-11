// Provides the shared page header, scrolling region and alerts button.
import { useEffect, useRef, useState } from "react";
import { useIsFocused, useNavigation, useScrollToTop } from "@react-navigation/native";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import {
  BackHandler,
  FlatList,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppearance } from "../context/AppearanceContext";
import { GlassFrameScope } from "../context/GlassAppearanceContext";
import { useLaundry } from "../context/LaundryContext";
import { formatShortDate } from "../i18n";
import { theme } from "../theme";
import { usePageLayout } from "./PageColumns";
import { locationPin } from "../data/artwork";
import { BackgroundToneButton, BackgroundToneTool } from "./BackgroundToneTool";
import { ResidentAccount } from "./ResidentAccount";
import { DemoControlModal } from "./DemoControlModal";

const glassViewport = Platform.OS === "web" ? { dataSet: { glassViewport: "" } } : {};
const webToolbar = Platform.OS === "web" ? { dataSet: { expoToolbar: "" } } : {};
const webSignInIcon = Platform.OS === "web" ? require("../../../web/assets/sign-in.svg").uri : null;

function BellIcon() {
  return (
    <View style={bellStyles.wrap}>
      <View style={bellStyles.dome} />
      <View style={bellStyles.base} />
      <View style={bellStyles.clapper} />
    </View>
  );
}

const bellStyles = StyleSheet.create({
  wrap: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  dome: {
    width: 11,
    height: 10,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderWidth: 1.8,
    borderBottomWidth: 0,
    borderColor: theme.colors.ink,
  },
  base: {
    width: 15,
    height: 2,
    borderRadius: 1,
    backgroundColor: theme.colors.ink,
  },
  clapper: {
    width: 4,
    height: 2.5,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    backgroundColor: theme.colors.ink,
    marginTop: 1,
  },
});

export function AppShell({
  title,
  locationText,
  hideAlertBanner = false,
  privatePage = false,
  listAside,
  list,
  children,
}) {
  const { width, wide } = usePageLayout();
  const horizontalPad = wide ? 32 : width < 360 ? 14 : theme.spacing.pageX;
  const compactBrand = width < 390;
  const { lightHeader } = useAppearance();
  const isFocused = useIsFocused();
  const navigation = useNavigation();
  const scrollRef = useRef(null);
  useScrollToTop(scrollRef);

  const {
    language,
    setLanguage,
    t,
    nowMs,
    dataSource,
    syncStatus,
    refreshRoom,
    roomSnapshotPending,
    readOnlyRoom, residentMode, residentDialog, openResidentDialog,
    appState,
    activeAlert,
    dismissActiveAlert,
  } = useLaundry();

  const [toneVisible, setToneVisible] = useState(false);
  const [demoVisible, setDemoVisible] = useState(false);

  useEffect(() => {
    if (isFocused) refreshRoom();
    else {
      setDemoVisible(false);
      setToneVisible(false);
    }
  }, [isFocused, refreshRoom]);

  useEffect(() => {
    if (Platform.OS !== "android" || !toneVisible) return;
    const subscriber = BackHandler.addEventListener("hardwareBackPress", () => {
      setToneVisible(false);
      return true;
    });
    return () => subscriber.remove();
  }, [toneVisible]);

  useEffect(() => {
    if (isFocused && typeof document !== "undefined") {
      document.title = title + " · Laundry Loop";
    }
  }, [isFocused, title, language]);

  const tabBarHeight = useBottomTabBarHeight();
  const contentStyle = [styles.scrollContent, { paddingHorizontal: horizontalPad, paddingBottom: tabBarHeight + 12 }];
  const metaChipStyle = [styles.metaChip, !wide && styles.mobileMetaChip];
  const metaTextStyle = [styles.metaText, !wide && styles.mobileMetaText, lightHeader && styles.lightHeaderText];
  const showAlertBanner =
    !hideAlertBanner && activeAlert && !activeAlert.dismissed;

  const headerContent = (
    <>
      <View style={[styles.brandRow, !wide && styles.mobileBrandRow]}>
        <View style={[styles.brandLeft, compactBrand && styles.compactBrandLeft]}>
          <Image
            source={require("../../assets/loop-logo.png")}
            style={[styles.logo, compactBrand && styles.compactLogo, lightHeader && styles.lightHeaderIcon]}
            resizeMode="contain"
          />
          <Text numberOfLines={1} style={[styles.brandText, compactBrand && styles.compactBrandText, lightHeader && styles.lightHeaderText]}>{t.brand}</Text>
        </View>

        <View {...webToolbar} style={[styles.brandRight, compactBrand && styles.compactBrandRight]}>
          <View style={styles.langSwitch}>
            <Pressable
              accessibilityRole="button"
              aria-pressed={Platform.OS === "web" ? language === "zh" : undefined}
              onPress={() => setLanguage("zh")}
              style={[styles.langOption, compactBrand && styles.compactLangOption, language === "zh" && styles.langOptionActive]}
            >
              <Text
                style={[styles.langText, language === "zh" && styles.langTextActive]}
              >
                中
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              aria-pressed={Platform.OS === "web" ? language === "en" : undefined}
              onPress={() => setLanguage("en")}
              style={[styles.langOption, compactBrand && styles.compactLangOption, language === "en" && styles.langOptionActive]}
            >
              <Text
                style={[styles.langText, language === "en" && styles.langTextActive]}
              >
                EN
              </Text>
            </Pressable>
          </View>

          <BackgroundToneButton language={language} style={styles.bellBtn} expanded={toneVisible}
            onPress={() => setToneVisible(open => !open)} />
          {residentMode ? (
            <Pressable accessibilityRole="button" accessibilityLabel={appState.username ? t.resident.account : t.resident.signIn}
              aria-expanded={Platform.OS === "web" ? residentDialog?.kind === "account" : undefined}
              onPress={() => openResidentDialog("account")} style={appState.username ? styles.bellBtn : styles.signInBtn}>
              {appState.username ? <BellIcon /> : <>
                {webSignInIcon && <span aria-hidden="true" className="expo-desktop-sign-in"
                  title={t.resident.signIn} style={{ "--sign-in-icon": `url("${webSignInIcon}")` }} />}
                <Text style={styles.signInText}>{t.resident.signIn}</Text>
              </>}
            </Pressable>
          ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Demo and sync settings"
            aria-expanded={Platform.OS === "web" ? demoVisible : undefined}
            onPress={() => {
              setToneVisible(false);
              setDemoVisible(true);
            }}
            style={styles.bellBtn}
          >
            <BellIcon />
            {activeAlert && (
              <View
                style={[
                  styles.bellDot,
                  {
                    backgroundColor: activeAlert.isOverdue
                      ? theme.colors.dotOverdue
                      : theme.colors.dotAwaiting,
                  },
                ]}
              />
            )}
          </Pressable>
          )}
        </View>
      </View>

      <Text style={[styles.screenTitle, !wide && styles.mobileTitle, lightHeader && styles.lightHeaderText]}>{title}</Text>

      <View style={[styles.metaRow, !wide && styles.mobileMetaRow]}>
        <View style={[metaChipStyle, styles.location]}>
          <Image source={locationPin} resizeMode="contain" accessible={false} aria-hidden style={[styles.locationPin, lightHeader && styles.lightHeaderIcon]} />
          <Text style={metaTextStyle}>{locationText}</Text>
        </View>
        <Text style={[metaChipStyle, metaTextStyle]}>{formatShortDate(nowMs, language)}</Text>
      </View>

      {dataSource === "nodered" && !syncStatus.ok && (
        <Pressable
          onPress={() => setDemoVisible(true)}
          style={[styles.banner, styles.bannerWarn]}
        >
          <Text style={styles.bannerText}>
            {syncStatus.error === "nodeRedUnavailable" ? t.resident.nodeRedUnavailable : t.demo.offlineBanner}
          </Text>
        </Pressable>
      )}

      {showAlertBanner && (
        <View
          style={[
            styles.banner,
            activeAlert.isOverdue ? styles.bannerOverdue : styles.bannerReady,
          ]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("MyLaundryTab", {
              screen: "MyLaundry",
              params: { washerId: activeAlert.washerId },
            })}
            style={styles.bannerMain}
          >
            <View
              style={[
                styles.bannerDot,
                {
                  backgroundColor: activeAlert.isOverdue
                    ? theme.colors.dotOverdue
                    : theme.colors.dotAwaiting,
                },
              ]}
            />
            <Text style={styles.bannerText}>
              {wide
                ? (activeAlert.isOverdue ? t.alerts.overdueBanner : t.alerts.cycleDoneBanner)
                : (language === "zh" ? activeAlert.washerId + " 号机" : "Washer " + activeAlert.washerId)
                  + " · " + (activeAlert.isOverdue ? t.room.overdueNotice : t.status["Awaiting pickup"])}
            </Text>
            <Text style={styles.bannerAction}>{wide ? t.alerts.tapToOpen + " →" : "›"}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={language === "zh" ? "关闭取衣提醒" : "Dismiss pickup reminder"}
            onPress={dismissActiveAlert}
            style={styles.bannerClose}
          >
            <Text style={styles.bannerCloseText}>×</Text>
          </Pressable>
        </View>
      )}
    </>
  );

  let privateNotice = "";
  if (privatePage && roomSnapshotPending) {
    privateNotice = syncStatus.ok ? t.loadingPersonal : t.personalSyncFailed;
  } else if (privatePage && readOnlyRoom && appState.username === null) {
    privateNotice = residentMode ? t.resident.signInHint : t.publicRoomNotice;
  }
  const splitList = Boolean(!privateNotice && listAside && wide);
  const listContent = !privateNotice && list && (
    <FlatList
      {...list}
      {...glassViewport}
      ref={scrollRef}
      style={splitList ? styles.listColumn : undefined}
      contentContainerStyle={splitList ? { paddingBottom: tabBarHeight + 12 } : contentStyle}
      ListHeaderComponent={<>{!splitList && headerContent}{!splitList && listAside}{children}</>}
      showsVerticalScrollIndicator={false}
    />
  );

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <GlassFrameScope.Provider value={isFocused}>
          <View style={[styles.viewport, !wide && styles.singleColumn]}>
            {splitList ? (
              <View style={[styles.splitList, { paddingHorizontal: horizontalPad }]}>
                {headerContent}
                <View style={styles.splitListBody}>
                  <ScrollView {...glassViewport} style={styles.listColumn} contentContainerStyle={{ paddingBottom: tabBarHeight + 12 }}>
                    {listAside}
                  </ScrollView>
                  {listContent}
                </View>
              </View>
            ) : listContent || (
              <ScrollView {...glassViewport} ref={scrollRef} contentContainerStyle={contentStyle} showsVerticalScrollIndicator={false}>
                {headerContent}
                {privateNotice ? (
                  <Text testID="private-page-notice" accessibilityLiveRegion="polite" style={styles.privateNotice}>{privateNotice}</Text>
                ) : children}
              </ScrollView>
            )}
          </View>
        </GlassFrameScope.Provider>
      </SafeAreaView>

      {isFocused && toneVisible && <BackgroundToneTool language={language} onClose={() => setToneVisible(false)} />}
      {isFocused && residentMode && residentDialog && <ResidentAccount />}
      <DemoControlModal visible={isFocused && demoVisible} onClose={() => setDemoVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "transparent",
    alignItems: "center",
  },
  safeArea: {
    flex: 1,
    width: "100%",
    alignItems: "center",
  },
  viewport: {
    flex: 1,
    minHeight: 0,
    maxWidth: 1200,
    width: "100%",
  },
  splitList: { flex: 1, paddingTop: 10 },
  splitListBody: { flex: 1, flexDirection: "row", gap: 24, minHeight: 0 },
  listColumn: { flex: 1, minWidth: 0 },
  privateNotice: { color: theme.colors.ink, fontSize: 16, lineHeight: 24, padding: 12, borderRadius: theme.radius.card, backgroundColor: theme.colors.modalBg },
  singleColumn: {
    maxWidth: 600,
  },
  scrollContent: {
    paddingTop: 10,
    flexGrow: 1,
  },
  mobileBrandRow: { marginBottom: 5 },
  mobileTitle: { fontSize: 30, lineHeight: 36, marginBottom: 1 },
  mobileMetaChip: { paddingHorizontal: 0, backgroundColor: "transparent" },
  mobileMetaText: { color: theme.colors.inkMuted, fontSize: 12.5 },
  mobileMetaRow: { flexWrap: "wrap", rowGap: 2, marginBottom: 10 },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  compactBrandLeft: { flexShrink: 1, minWidth: 0, gap: 5 },
  signInBtn: { minHeight: 44, paddingHorizontal: 11, backgroundColor: theme.colors.brand, borderRadius: 12, justifyContent: "center" },
  signInText: { color: theme.colors.white, fontWeight: "700", fontSize: 14 },
  compactBrandRight: { gap: 5 },
  compactBrandText: { fontSize: 14, flexShrink: 1 },
  compactLogo: { width: 18, height: 18 },
  compactLangOption: { minWidth: 35, paddingHorizontal: 5 },
  lightHeaderText: { color: theme.colors.panelText },
  lightHeaderIcon: { tintColor: theme.colors.panelText },
  brandLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  logo: {
    width: 22,
    height: 22,
  },
  brandText: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.ink,
    letterSpacing: -0.2,
  },
  brandRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  langSwitch: {
    flexDirection: "row",
    padding: 2,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.78)",
    backgroundColor: "rgba(227, 233, 233, 0.74)",
  },
  langOption: {
    minWidth: 44,
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
  },
  langOptionActive: {
    backgroundColor: theme.colors.brand,
  },
  langText: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.inkMuted,
  },
  langTextActive: {
    color: theme.colors.white,
  },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 99,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.65)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.85)",
  },
  bellDot: {
    position: "absolute",
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  screenTitle: {
    fontSize: 32,
    fontWeight: "800",
    color: theme.colors.inkStrong,
    letterSpacing: -0.6,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  location: {
    flexDirection: "row",
    alignItems: "center",
    columnGap: 4,
    flexShrink: 1,
    marginRight: 12,
  },
  locationPin: { width: 16, height: 16, flexShrink: 0 },
  metaText: {
    fontSize: 13,
    fontWeight: "500",
    color: theme.colors.ink,
    flexShrink: 1,
  },
  metaChip: {
    backgroundColor: theme.colors.glassLightBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  banner: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 0,
    marginBottom: 12,
    borderWidth: 1,
  },
  bannerReady: {
    backgroundColor: theme.colors.warningBg,
    borderColor: theme.colors.warningBorder,
  },
  bannerOverdue: {
    backgroundColor: theme.colors.badgeOverdueBg,
    borderColor: theme.colors.badgeOverdueBorder,
  },
  bannerWarn: {
    backgroundColor: theme.colors.warningBg,
    borderColor: theme.colors.warningBorder,
  },
  bannerMain: {
    minHeight: 44,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bannerDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
  },
  bannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: theme.colors.ink,
  },
  bannerAction: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.ink,
  },
  bannerClose: {
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
    width: 44,
    paddingVertical: 2,
  },
  bannerCloseText: {
    fontSize: 18,
    lineHeight: 18,
    color: theme.colors.inkMuted,
    fontWeight: "600",
  },
});
