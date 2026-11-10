import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import { Pressable, PressableProps, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../context/AuthContext";
import { studentTheme } from "../../theme/palette";

export const unstable_settings = {
  anchor: "home",
};

function WalletTabButton({
  onPress,
  onLongPress,
  accessibilityState,
  style,
}: {
  onPress?: PressableProps["onPress"];
  onLongPress?: PressableProps["onLongPress"];
  accessibilityState?: { selected?: boolean };
  style?: StyleProp<ViewStyle>;
}) {
  const selected = accessibilityState?.selected;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Wallet"
      accessibilityState={accessibilityState}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[style, styles.walletSlot]}
    >
      <View style={[styles.walletCircle, selected && styles.walletCircleOn]}>
        <Ionicons name="wallet" size={26} color={selected ? '#FFFFFF' : '#1668A8'} />
      </View>
      <Text style={[styles.walletLabel, selected && styles.walletLabelOn]}>Wallet</Text>
    </Pressable>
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
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          borderTopWidth: 0,
          backgroundColor: studentTheme.surface,
          height: insets.bottom + 68,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
          paddingTop: 8,
          overflow: "visible",
          boxShadow: "0 -4px 16px rgba(75, 163, 232, 0.12)",
        },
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
          tabBarShowLabel: false,
          tabBarButton: (props) => (
            <WalletTabButton
              onPress={props.onPress}
              onLongPress={props.onLongPress ?? undefined}
              accessibilityState={props.accessibilityState}
              style={props.style}
            />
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
  walletSlot: {
    alignItems: "center",
    justifyContent: "flex-end",
    overflow: "visible",
    top: -16,
  },
  walletCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: studentTheme.circle,
    borderWidth: 4,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 8px 16px rgba(75, 163, 232, 0.38)",
  },
  walletCircleOn: {
    backgroundColor: studentTheme.accent,
  },
  walletLabel: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: "600",
    color: studentTheme.tabInactive,
  },
  walletLabelOn: {
    color: studentTheme.accentDeep,
  },
});
