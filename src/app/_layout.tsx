import { Stack } from "expo-router";
import { useState } from 'react';
import Auth from '../component/Auth';

export default function RootLayout() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentUserRole, setCurrentUserRole] = useState<'student' | 'staff' | null>(null);

  if (!currentUser) {
    return <Auth onLoginSuccess={(user, role) => {
      setCurrentUser(user);
      setCurrentUserRole(role);
    }} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {currentUserRole === 'student' ? (<Stack.Screen name="(student)" />) : (<Stack.Screen name="(staff)" />)}
    </Stack>);
}
