import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayout } from '../theme/useLayout';

export type ToastTone = 'success' | 'error' | 'info';

type ToastItem = { id: number; message: string; tone: ToastTone };

type Listener = (toast: ToastItem) => void;

let listener: Listener | null = null;
let nextId = 1;

export function showToast(message: string, tone: ToastTone = 'success') {
  listener?.({ id: nextId++, message, tone });
}

const TONE = {
  success: { icon: 'checkmark-circle' as const, color: '#4ADE80' },
  error: { icon: 'alert-circle' as const, color: '#FB7185' },
  info: { icon: 'information-circle' as const, color: '#7DD3FC' },
};

export function ToastHost() {
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const reduced = useReducedMotion();
  const [toast, setToast] = useState<ToastItem | null>(null);

  useEffect(() => {
    listener = (item) => {
      setToast(item);
      if (Platform.OS === 'web' || item.tone === 'info') return;
      const type = item.tone === 'error'
        ? Haptics.NotificationFeedbackType.Error
        : Haptics.NotificationFeedbackType.Success;
      void Haptics.notificationAsync(type).catch(() => undefined);
    };
    return () => {
      listener = null;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const visibleFor = Math.min(6000, 2400 + toast.message.length * 28);
    const timer = setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, visibleFor);
    return () => clearTimeout(timer);
  }, [toast]);

  const entering = reduced ? FadeIn.duration(160) : FadeInDown.duration(280);
  const exiting = reduced ? FadeOut.duration(140) : FadeOutDown.duration(180);

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {toast ? (
        <Animated.View
          key={toast.id}
          entering={entering}
          exiting={exiting}
          style={[styles.dock, { paddingBottom: insets.bottom + layout.tabHeight + 12 }]}
          pointerEvents="box-none"
        >
          <Pressable
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            accessibilityLabel={toast.message}
            onPress={() => setToast(null)}
            style={styles.bar}
          >
            <Ionicons name={TONE[toast.tone].icon} size={20} color={TONE[toast.tone].color} />
            <Text style={styles.text}>{toast.message}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#16324F',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  text: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 20,
  },
});
