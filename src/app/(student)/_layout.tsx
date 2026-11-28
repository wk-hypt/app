import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../context/AuthContext";
import { studentTheme } from "../../theme/palette";
import { useLayout } from "../../theme/useLayout";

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
  const layout = useLayout();
  const side = Math.max(layout.gutter, insets.left, insets.right);
  const web = Platform.OS === "web";

  if (currentUserRole === "staff") {
    return <Redirect href="/(staff)/dashboard" />;
  }

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        sceneStyle: web ? { marginHorizontal: 0 } : { marginHorizontal: side },
        tabBarPosition: web ? "left" : "bottom",
        tabBarVariant: web ? "material" : "uikit",
        tabBarLabelPosition: web ? "beside-icon" : "below-icon",
        tabBarStyle: web
          ? {
              backgroundColor: "#FFFFFF",
              borderTopWidth: 0,
              width: 232,
            }
          : {
              position: "absolute",
              borderTopWidth: 0,
              backgroundColor: "#FFFFFF",
              height: insets.bottom + layout.tabHeight,
              paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
              paddingTop: layout.tablet ? 10 : 0,
              left: side,
              right: side,
              borderRadius: layout.tablet ? 24 : 0,
              marginBottom: layout.tablet ? 10 : 0,
              overflow: layout.tablet ? "hidden" : "visible",
            },
        tabBarBackground: web ? undefined : () => <TabBarBackground />,
        tabBarActiveTintColor: studentTheme.accentDeep,
        tabBarInactiveTintColor: studentTheme.tabInactive,
        tabBarItemStyle: { overflow: "visible" },
        tabBarLabelStyle: { fontSize: layout.label, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          tabBarLabel: "Home",
          sceneStyle: { marginHorizontal: 0 },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "home" : "home-outline"} color={color as string} size={layout.icon} />
          ),
        }}
      />

      <Tabs.Screen
        name="maps"
        options={{
          tabBarLabel: "Maps",
          sceneStyle: { marginHorizontal: 0 },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "map" : "map-outline"} color={color as string} size={layout.icon} />
          ),
        }}
      />

    <Tabs.Screen
        name="wallet"
        options={{
          tabBarLabel: "Wallet",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "wallet" : "wallet-outline"} color={color as string} size={layout.icon} />
          ),
        }}
      />

      <Tabs.Screen
        name="pass"
        options={{
          tabBarLabel: "Pass",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "ticket" : "ticket-outline"} color={color as string} size={layout.icon} />
          ),
        }}
      />

      <Tabs.Screen
        name="account"
        options={{
          tabBarLabel: "Account",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "person" : "person-outline"} color={color as string} size={layout.icon} />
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
