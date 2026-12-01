import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import { Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../context/AuthContext";
import { useLayout } from "../../theme/useLayout";

export const unstable_settings = {
  anchor: "home",
};

function TabLabel({ focused, color, children }: { focused: boolean; color: string; children: string }) {
  return (
    <View style={{ alignItems: "center", minWidth: 48 }}>
      <Text style={{ color, fontSize: 11, fontWeight: "600" }}>{children}</Text>
      <View style={{ marginTop: 3, height: 3, width: focused ? 16 : 0, borderRadius: 2, backgroundColor: "#4C8DEF" }} />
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
              height: 64,
              paddingBottom: 6,
              paddingTop: 6,
              left: side + 16,
              right: side + 16,
              bottom: Math.max(insets.bottom, 12),
              borderRadius: 28,
              shadowColor: "#7BA4D4",
              shadowOpacity: 0.22,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
              elevation: 8,
            },
        tabBarBackground: () => null,
        tabBarActiveTintColor: "#4C8DEF",
        tabBarInactiveTintColor: "#9BB0C3",
        tabBarItemStyle: { overflow: "visible" },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          tabBarLabel: ({ focused, color }) => <TabLabel focused={focused} color={color as string}>Home</TabLabel>,
          sceneStyle: { marginHorizontal: 0 },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "home" : "home-outline"} color={color as string} size={layout.icon} />
          ),
        }}
      />

      <Tabs.Screen
        name="maps"
        options={{
          tabBarLabel: ({ focused, color }) => <TabLabel focused={focused} color={color as string}>Maps</TabLabel>,
          sceneStyle: { marginHorizontal: 0 },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "map" : "map-outline"} color={color as string} size={layout.icon} />
          ),
        }}
      />

    <Tabs.Screen
        name="wallet"
        options={{
          sceneStyle: { marginHorizontal: 0 },
          tabBarLabel: ({ focused, color }) => <TabLabel focused={focused} color={color as string}>Wallet</TabLabel>,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "wallet" : "wallet-outline"} color={color as string} size={layout.icon} />
          ),
        }}
      />

      <Tabs.Screen
        name="pass"
        options={{
          sceneStyle: { marginHorizontal: 0 },
          tabBarLabel: ({ focused, color }) => <TabLabel focused={focused} color={color as string}>Pass</TabLabel>,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "ticket" : "ticket-outline"} color={color as string} size={layout.icon} />
          ),
        }}
      />

      <Tabs.Screen
        name="account"
        options={{
          sceneStyle: { marginHorizontal: 0 },
          tabBarLabel: ({ focused, color }) => <TabLabel focused={focused} color={color as string}>Account</TabLabel>,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "person" : "person-outline"} color={color as string} size={layout.icon} />
          ),
        }}
      />
    </Tabs>
  );
}
