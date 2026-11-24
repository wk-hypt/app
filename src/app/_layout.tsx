import { Stack } from "expo-router";
import { StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ToastHost } from '../component/Toast';
import { AuthProvider, useAuth } from '../context/AuthContext';

export const unstable_settings = {
  anchor: 'index',
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootNavigator />
        <ToastHost />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { currentUser, currentUserRole, ready } = useAuth();

  if (!ready) return null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={!currentUser}>
          <Stack.Screen name="login" />
        </Stack.Protected>
        <Stack.Protected guard={currentUserRole === 'student'}>
          <Stack.Screen name="(student)" />
        </Stack.Protected>
        <Stack.Protected guard={currentUserRole === 'staff'}>
          <Stack.Screen name="(staff)" />
        </Stack.Protected>
      </Stack>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
});
