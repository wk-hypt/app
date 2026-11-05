import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Redirect, Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';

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
      screenOptions={{
        headerShown: false,
        tabBarStyle:{
            position: 'absolute',
            borderTopWidth: 1,
            borderTopColor: 'rgba(255, 255, 255, 0.8)',
            elevation: 0,
            backgroundColor: 'transparent',
            height: insets.bottom + 60,
            paddingBottom: insets.bottom > 0 ? insets.bottom : 10,
            paddingTop: 8,
        },  
        tabBarBackground: () => (
          <BlurView intensity={50} tint="light" style={StyleSheet.absoluteFill} />
        ),
        tabBarActiveTintColor: '#2563EB',
        tabBarInactiveTintColor: '#64748B',
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'speedometer' : 'speedometer-outline'} size={24} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="slot"
        options={{
          title: 'Slot',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={24} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="approvals"
        options={{
          title: 'Approvals',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'document-text' : 'document-text-outline'} size={24} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={24} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}