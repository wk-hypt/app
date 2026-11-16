import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { staffTheme } from '../../theme/palette';

export const unstable_settings = {
  anchor: 'dashboard',
};

export default function StaffLayout() {
  const { currentUserRole } = useAuth();
  const insets = useSafeAreaInsets();

  if (currentUserRole === 'student') {
    return <Redirect href="/(student)/home" />;
  }

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
            position: 'absolute',
            borderTopWidth: 0,
            backgroundColor: staffTheme.surface,
            height: insets.bottom + 64,
            paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
            paddingTop: 8,
            boxShadow: '0 -4px 16px rgba(124, 58, 237, 0.12)',
        },
        tabBarActiveTintColor: staffTheme.accent,
        tabBarInactiveTintColor: staffTheme.tabInactive,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={22} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="slot"
        options={{
          title: 'Slot',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={22} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="approvals"
        options={{
          title: 'Approvals',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'checkmark-circle' : 'checkmark-circle-outline'} size={22} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="penalty"
        options={{
          title: 'Penalty',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'warning' : 'warning-outline'} size={22} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}