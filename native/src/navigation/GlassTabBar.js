// Renders the bottom navigation tabs and handles selection.
import { BottomTabBarHeightCallbackContext } from "@react-navigation/bottom-tabs";
import { useContext } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlassSurface } from "../components/GlassSurface";
import { useAppearance } from "../context/AppearanceContext";
import { useLaundry } from "../context/LaundryContext";
import { theme } from "../theme";
import { usePageLayout } from "../components/PageColumns";
import { TabIcon } from "./TabIcon";
export function GlassTabBar({ state, navigation }) {
  const { short, wide } = usePageLayout();
  const insets = useSafeAreaInsets();
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  const { t, activeAlert, language } = useLaundry();
  const { darkDockText } = useAppearance();

  const labels = {
    LaundryRoom: t.tabs.room,
    MyLaundryTab: t.tabs.my,
    HistoryTab: t.tabs.history,
  };

  return (
    <View
      pointerEvents="box-none"
      onLayout={({ nativeEvent }) => reportHeight?.(nativeEvent.layout.height)}
      style={[
        styles.tabBarHost,
        {
          paddingLeft: Math.max(theme.spacing.pageX, insets.left),
          paddingRight: Math.max(theme.spacing.pageX, insets.right),
          paddingBottom: Math.max(12, insets.bottom),
        },
      ]}
    >
      <View accessibilityRole="tablist" style={styles.tabBarGlass}>
        <GlassSurface variant="dock" radius={theme.radius.tabBar} tintTone={darkDockText ? "light" : "dark"}
          frameId="dock" frameLabel={language === "zh" ? "底部导航" : "Bottom navigation"} />
        {darkDockText && <View aria-hidden pointerEvents="none" style={styles.lightDockTint} />}
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const color = isFocused ? theme.colors.white : theme.colors.inkStrong;
          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              if (route.name === "HistoryTab") {
                navigation.navigate("HistoryTab", { screen: "HistoryMain", pop: true });
              } else if (route.name === "MyLaundryTab") {
                navigation.navigate("MyLaundryTab", { screen: "MyLaundry" });
              } else {
                navigation.navigate(route.name);
              }
            }
          };

          const showDot =
            route.name === "MyLaundryTab" && activeAlert && !isFocused;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={labels[route.name]}
              accessibilityState={{ selected: isFocused }}
              onPress={onPress}
              style={[styles.tabItem, !wide && styles.mobileTabItem, short && styles.tabItemShort]}
            >
              {isFocused && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.selectedTab]} />}
              <View>
                <TabIcon name={route.name} stroke={color} />
                {showDot && (
                  <View
                    style={[
                      styles.tabAlertDot,
                      {
                        backgroundColor: activeAlert.isOverdue
                          ? theme.colors.dotOverdue
                          : theme.colors.dotAwaiting,
                      },
                    ]}
                  />
                )}
              </View>
              <Text
                style={[styles.tabLabel, { color }, isFocused && styles.tabLabelActive]}
                numberOfLines={1}
              >
                {labels[route.name]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBarHost: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
    alignItems: "center",
    paddingTop: 4,
  },
  tabBarGlass: {
    width: "100%",
    maxWidth: 460,
    flexDirection: "row",
    borderRadius: theme.radius.tabBar,
    borderWidth: 1,
    borderColor: "transparent",
    padding: 4,
    shadowColor: theme.colors.brandDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 10,
  },
  lightDockTint: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: theme.radius.tabBar - 1,
    backgroundColor: "rgba(241, 247, 250, .32)",
  },
  selectedTab: { backgroundColor: theme.colors.brand, borderRadius: theme.radius.innerTab },
  tabItem: {
    minHeight: 44,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    borderRadius: theme.radius.innerTab,
    gap: 5,
  },
  mobileTabItem: { minHeight: 48, paddingVertical: 5, gap: 3 },
  tabItemShort: {
    minHeight: 44,
    flexDirection: "row",
    paddingVertical: 5,
  },
  tabLabel: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  tabLabelActive: {
    fontWeight: "700",
  },
  tabAlertDot: {
    position: "absolute",
    top: -2,
    right: -5,
    width: 7,
    height: 7,
    borderRadius: 99,
  },
});
