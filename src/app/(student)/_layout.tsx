import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { Redirect, Tabs } from "expo-router";
import { StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../context/AuthContext";

export const unstable_settings = {
  anchor: "home",
};

export default function StudentLayout() {
  const { currentUserRole } = useAuth();
  const insets = useSafeAreaInsets();

  if (currentUserRole === "staff") {
    return <Redirect href="/(staff)/dashboard" />;
  }

  return (
    <Tabs
    screenOptions={{
      headerShown: false,
      tabBarStyle:{
          position: 'absolute',
          borderTopWidth: 1,
          borderTopColor: 'E2E8F0',
          elevation: 0,
          backgroundColor: '#ffffff',
          height: insets.bottom + 60,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 10,
          paddingTop: 8,
      },  
      tabBarBackground: () => (
        <BlurView intensity={50} tint="light" style={StyleSheet.absoluteFill} />
      ),
      tabBarActiveTintColor: '#e91e63',
      tabBarInactiveTintColor: 'gray',
    }}
    >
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