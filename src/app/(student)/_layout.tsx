import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../context/AuthContext";
import { studentTheme } from "../../theme/palette";

export const unstable_settings = {
  anchor: "home",
};

function TabBarBackground() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.bar} />
    </View>
  );
}

export default function StudentLayout() {
  const { currentUserRole } = useAuth();
  const insets = useSafeAreaInsets();

  if (currentUserRole === "staff") {
    return <Redirect href="/(staff)/dashboard" />;
  }

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          borderTopWidth: 0,
          backgroundColor: "#FFFFFF",
          height: insets.bottom + 64 ,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
          overflow: "visible",
        },
        tabBarBackground: () => <TabBarBackground />,
        tabBarActiveTintColor: studentTheme.accentDeep,
        tabBarInactiveTintColor: studentTheme.tabInactive,
        tabBarItemStyle: { overflow: "visible" },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "home" : "home-outline"} color={color as string} size={23} />
          ),
        }}
      />

      <Tabs.Screen
        name="maps"
        options={{
          tabBarLabel: "Maps",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "map" : "map-outline"} color={color as string} size={23} />
          ),
        }}
      />

    <Tabs.Screen
        name="wallet"
        options={{
          tabBarLabel: "Wallet",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "wallet" : "wallet-outline"} color={color as string} size={23} />
          ),
        }}
      />

      <Tabs.Screen
        name="pass"
        options={{
          tabBarLabel: "Pass",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "ticket" : "ticket-outline"} color={color as string} size={23} />
          ),
        }}
      />

      <Tabs.Screen
        name="account"
        options={{
          tabBarLabel: "Account",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "person" : "person-outline"} color={color as string} size={23} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    flex: 1,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#FFFFFF",
  },
});
