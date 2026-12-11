// Defines the list and detail routes under each tab.
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { HistoryScreen } from "../screens/HistoryScreen";
import { LaundryRoomScreen } from "../screens/LaundryRoomScreen";
import { WasherDetailsScreen } from "../screens/WasherDetailsScreen";
import { MyLaundryScreen } from "../screens/MyLaundryScreen";
import { ScoreDetailsScreen } from "../screens/ScoreDetailsScreen";

const RoomStack = createNativeStackNavigator();
const MyLaundryStack = createNativeStackNavigator();
const HistoryStack = createNativeStackNavigator();

export function RoomStackNavigator() {
  return (
    <RoomStack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "transparent" } }}>
      <RoomStack.Screen name="RoomMain" component={LaundryRoomScreen} />
      <RoomStack.Screen name="WasherDetails" component={WasherDetailsScreen} />
    </RoomStack.Navigator>
  );
}

export function MyLaundryStackNavigator() {
  return (
    <MyLaundryStack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "transparent" } }}>
      <MyLaundryStack.Screen name="MyLaundry" component={MyLaundryScreen} />
    </MyLaundryStack.Navigator>
  );
}

export function HistoryStackNavigator() {
  return (
    <HistoryStack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "transparent" },
      }}
    >
      <HistoryStack.Screen name="HistoryMain" component={HistoryScreen} />
      <HistoryStack.Screen name="ScoreDetails" component={ScoreDetailsScreen} />
    </HistoryStack.Navigator>
  );
}
