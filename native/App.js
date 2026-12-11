// Registers the room, personal laundry and history tabs with their shared providers.
import { DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Platform, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { enableScreens } from "react-native-screens";
import { AdaptiveBackground } from "./src/components/AdaptiveBackground";
import { AppearanceProvider } from "./src/context/AppearanceContext";
import { GlassAppearanceProvider } from "./src/context/GlassAppearanceContext";
import { LaundryProvider } from "./src/context/LaundryContext";
import { theme } from "./src/theme";
import { GlassTabBar } from "./src/navigation/GlassTabBar";
import { RoomStackNavigator, MyLaundryStackNavigator, HistoryStackNavigator } from "./src/navigation/Stacks";
import { webLinking } from "./src/navigation/webLinking";
const Tab = createBottomTabNavigator();
if (Platform.OS === "web") enableScreens(true);

const transparentNavTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: "transparent",
    card: "transparent",
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppearanceProvider>
        <GlassAppearanceProvider>
          <LaundryProvider>
            <View nativeID="laundry-glass-root" style={styles.appRoot}>
              <AdaptiveBackground />
              <NavigationContainer
                documentTitle={{ enabled: false }}
                theme={transparentNavTheme}
                linking={Platform.OS === "web" ? webLinking : undefined}
              >
                <Tab.Navigator
                  backBehavior={Platform.OS === "web" ? "fullHistory" : "history"}
                  screenOptions={{
                    headerShown: false,
                    sceneStyle: { backgroundColor: "transparent" },
                  }}
                  tabBar={(props) => <GlassTabBar {...props} />}
                >
                  <Tab.Screen name="LaundryRoom" component={RoomStackNavigator} options={{ popToTopOnBlur: true }} />
                  <Tab.Screen name="MyLaundryTab" component={MyLaundryStackNavigator} />
                  <Tab.Screen name="HistoryTab" component={HistoryStackNavigator} />
                </Tab.Navigator>
              </NavigationContainer>
            </View>
          </LaundryProvider>
        </GlassAppearanceProvider>
      </AppearanceProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  appRoot: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
  },
});
