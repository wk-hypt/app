// src/app/_layout.tsx
import { Stack } from "expo-router";
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import Auth from '../component/Auth'; // Adjust path if needed

// Set the animation options. This is optional.
SplashScreen.setOptions({
  duration: 1000,
  fade: true,
});

export default function RootLayout() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Check current logged-in user on app start
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setUserId(user.id);
        setEmail(user.email);
      }
      setLoading(false);
    });

    // 2. Listen for login/logout changes dynamically
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUserId(session.user.id);
        setEmail(session.user.email);
      } else {
        setUserId(null);
        setEmail(undefined);
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Show loading indicator while checking auth state
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6244BB" />
      </View>
    );
  }

  // If user is not logged in, show the Auth screen
  if (!userId) {
    return <Auth />;
  }

  // If user is logged in, render the main app navigation stack
  return <Stack screenOptions={{ headerShown: false }} />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});