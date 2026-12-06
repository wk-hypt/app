import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { passController } from '../../controllers/staff/pass';
import { staffTheme } from '../../theme/palette';
import { useLayout } from '../../theme/useLayout';

function ApprovalsIcon({ color, focused, size, count }: { color: string; focused: boolean; size: number; count: number }) {
  const label = count > 99 ? '99+' : String(count);
  return (
    <View>
      <Ionicons name={focused ? 'checkmark-circle' : 'checkmark-circle-outline'} size={size} color={color} />
      {count > 0 ? (
        <View style={{ position: 'absolute', top: -6, right: -12, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>{label}</Text>
        </View>
      ) : null}
    </View>
  );
}

export const unstable_settings = {
  anchor: 'dashboard',
};

export default function StaffLayout() {
  const { currentUser, currentUserRole } = useAuth();
  const staff = currentUser?.user_type === 'staff';
  const [pendingCount, setPendingCount] = useState(0);
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const side = Math.max(layout.gutter, insets.left, insets.right);
  const web = Platform.OS === 'web';

  useEffect(() => {
    if (!staff) {
      setPendingCount(0);
      return;
    }
    let stopped = false;
    const load = () => {
      passController.pendingCount().then((count) => {
        if (!stopped) setPendingCount(count);
      }).catch(() => {
        if (!stopped) setPendingCount(0);
      });
    };
    load();
    const timer = setInterval(load, 2000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [staff]);

  if (currentUserRole === 'student') {
    return <Redirect href="/(student)/home" />;
  }

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        sceneStyle: web ? { marginHorizontal: 0 } : { marginHorizontal: side },
        tabBarPosition: web ? 'left' : 'bottom',
        tabBarVariant: web ? 'material' : 'uikit',
        tabBarLabelPosition: web ? 'beside-icon' : 'below-icon',
        tabBarStyle: web
          ? {
              backgroundColor: staffTheme.surface,
              borderTopWidth: 0,
              width: 232,
            }
          : {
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
        tabBarItemStyle: { overflow: 'visible' },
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
            <ApprovalsIcon color={color as string} focused={focused} size={layout.icon} count={pendingCount} />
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
    </Tabs>
  );
}