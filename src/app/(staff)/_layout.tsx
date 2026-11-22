import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { staffTheme } from '../../theme/palette';
import { useLayout } from '../../theme/useLayout';

export const unstable_settings = {
  anchor: 'dashboard',
};

export default function StaffLayout() {
  const { currentUserRole } = useAuth();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const side = Math.max(layout.gutter, insets.left, insets.right);

  if (currentUserRole === 'student') {
    return <Redirect href="/(student)/home" />;
  }

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        sceneStyle: { marginHorizontal: side },
        tabBarStyle: {
            position: 'absolute',
            borderTopWidth: 0,
            backgroundColor: staffTheme.surface,
            height: insets.bottom + layout.tabHeight,
            paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
            paddingTop: layout.tablet ? 10 : 8,
            left: side,
            right: side,
            borderRadius: layout.tablet ? 24 : 0,
            marginBottom: layout.tablet ? 10 : 0,
            boxShadow: '0 -4px 16px rgba(124, 58, 237, 0.12)',
        },
        tabBarActiveTintColor: staffTheme.accent,
        tabBarInactiveTintColor: staffTheme.tabInactive,
        tabBarLabelStyle: { fontSize: layout.label, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={layout.icon} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="slot"
        options={{
          title: 'Slot',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={layout.icon} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="approvals"
        options={{
          title: 'Approvals',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'checkmark-circle' : 'checkmark-circle-outline'} size={layout.icon} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="penalty"
        options={{
          title: 'Penalty',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'warning' : 'warning-outline'} size={layout.icon} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={layout.icon} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="audit"
        options={{
          tabBarButton: () => null,
          tabBarItemStyle: { display: 'none' },
          tabBarStyle: { display: 'none' },
        }}
      />
      <Tabs.Screen
        name="notices"
        options={{
          tabBarButton: () => null,
          tabBarItemStyle: { display: 'none' },
          tabBarStyle: { display: 'none' },
        }}
      />
    </Tabs>
  );
}