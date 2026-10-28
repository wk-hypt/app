import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function StudentLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#e91e63",
        tabBarInactiveTintColor: "gray",
        headerShown: false,
        tabBarStyle: {
          backgroundColor: "#ffffff",
          borderTopWidth: 1,
          borderTopColor: "#E2E8F0",
          height: insets.bottom + 60,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 10,
          paddingTop: 8,
        }
      }}>
        <Tabs.Screen
          name="home"
          options={{
            tabBarLabel: "Home",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="home" color={color as string} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="maps"
          options={{
            tabBarLabel: "Maps",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="map" color={color as string} size={size} />
            ),
          }}
        />
        
        <Tabs.Screen
          name="pass"
          options={{
            tabBarLabel: "Pass",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="ticket" color={color as string} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="account"
          options={{
            tabBarLabel: "Account",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person" color={color as string} size={size} />
            ),
          }}
        />
    </Tabs>
  );
}