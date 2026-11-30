import { BottomSheet } from '@expo/ui';
import { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

export function EntrySheet({
  open,
  onClose,
  title,
  subtitle,
  snapPoints = ['half', 'full'],
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  snapPoints?: ('half' | 'full' | { fraction: number } | { height: number })[];
  children: ReactNode;
}) {
  return (
    <BottomSheet isPresented={open} onDismiss={onClose} snapPoints={snapPoints} containerColor="#FFFFFF">
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {children}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: 28, gap: 12 },
  title: { fontSize: 22, fontWeight: '800', color: '#16324F' },
  subtitle: { color: '#6B8499', marginTop: -6 },
});
