import { Ionicons } from '@expo/vector-icons';
import { Href, router } from 'expo-router';
import { StyleSheet, Text, Pressable, View } from 'react-native';

export function ScreenHeader({
  title,
  subtitle,
  fallback,
  tint = '#7C3AED',
  onBack,
}: {
  title: string;
  subtitle?: string;
  fallback: string;
  tint?: string;
  onBack?: () => void;
}) {
  return (
    <View style={styles.row}>
      <Pressable
        style={({ pressed }) => [[styles.back, { backgroundColor: `${tint}18` }], pressed ? { opacity: 0.7 } : null]}
        onPress={() => {
          if (onBack) onBack();
          else if (router.canGoBack()) router.back();
          else router.replace(fallback as Href);
        }}
      >
        <Ionicons name="chevron-back" size={22} color={tint} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  back: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: '#1E1B4B' },
  subtitle: { color: '#7C7390', marginTop: 2, fontSize: 13 },
});
