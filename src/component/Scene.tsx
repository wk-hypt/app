import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { LinearGradient } from 'expo-linear-gradient'
import { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const tones = {
  blue: {
    root: '#EAF3FF',
    colors: ['#F7FBFF', '#E7F2FF', '#D5E7FF'] as const,
    blobMid: 'rgba(190,216,247,0.45)',
  },
  purple: {
    root: '#F6F1FF',
    colors: ['#FBF8FF', '#F3E9FF', '#E6D4FF'] as const,
    blobMid: 'rgba(196,170,232,0.42)',
  },
}

function Scene({ tone, children, style }: { tone: keyof typeof tones; children: ReactNode; style?: ViewStyle }) {
  const paint = tones[tone]
  return (
    <View style={[styles.root, { backgroundColor: paint.root }, style]}>
      <LinearGradient colors={paint.colors} style={StyleSheet.absoluteFill} />
      <View style={styles.blobTop} />
      <View style={[styles.blobMid, { backgroundColor: paint.blobMid }]} />
      <View style={styles.blobLow} />
      {children}
    </View>
  )
}

export function BlueScene({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <Scene tone="blue" style={style}>{children}</Scene>
}

export function PurpleScene({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <Scene tone="purple" style={style}>{children}</Scene>
}

export function SceneBody({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()
  return <View style={{ flex: 1, paddingTop: insets.top }}>{children}</View>
}

export function BluePill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.pill, pressed ? { opacity: 0.86 } : null]}>
      <View style={styles.pillSide} />
      <View style={styles.pillLabel}>
        <MaterialIcons name="add" color="#FFFFFF" size={18} />
        <Text style={styles.pillText}>{label}</Text>
      </View>
      <View style={styles.pillSide}>
        <MaterialIcons name="chevron-right" color="#FFFFFF" size={22} />
      </View>
    </Pressable>
  )
}

export function PassEmptyArt() {
  return (
    <View style={styles.empty}>
      <View style={styles.ticket}>
        <View style={styles.notchLeft} />
        <View style={styles.notchRight} />
        <MaterialIcons name="star" color="#6FA8F5" size={30} />
        <View style={styles.spark} />
      </View>
      <Text style={styles.emptyTitle}>No applications yet.</Text>
      <Text style={styles.emptyBody}>Apply for a pass to get started!</Text>
    </View>
  )
}

function Tower({ height, tint }: { height: number; tint: string }) {
  const rows = Math.max(2, Math.floor((height - 16) / 14))
  return (
    <View style={[styles.tower, { height, backgroundColor: tint }]}>
      {Array.from({ length: rows }, (_, row) => (
        <View key={row} style={styles.windowRow}>
          <View style={styles.window} />
          <View style={styles.window} />
        </View>
      ))}
    </View>
  )
}

export function CampusArt() {
  return (
    <View style={styles.art} pointerEvents="none">
      <View style={styles.skyline}>
        <Tower height={54} tint="#D5E6FA" />
        <Tower height={86} tint="#C5DBF6" />
        <Tower height={68} tint="#DCEAFB" />
        <View style={{ width: 36 }} />
        <Tower height={74} tint="#C9DFF8" />
        <Tower height={48} tint="#E3EEFB" />
      </View>
      <View style={styles.hillBack} />
      <View style={styles.hillFront} />
      <View style={[styles.canopy, { left: 36 }]} />
      <View style={[styles.trunk, { left: 48 }]} />
      <View style={[styles.canopy, { left: 58, width: 22, height: 22 }]} />
      <View style={[styles.trunk, { left: 66 }]} />
      <View style={styles.carBody}>
        <View style={styles.carRoof} />
        <View style={styles.carGlass} />
      </View>
      <View style={[styles.wheel, { left: '38%' }]} />
      <View style={[styles.wheel, { left: '54%' }]} />
      <View style={styles.pole} />
      <View style={styles.sign}>
        <Text style={styles.signText}>P</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#EAF3FF' },
  blobTop: { position: 'absolute', top: -80, right: -70, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.55)' },
  blobMid: { position: 'absolute', top: 180, left: -90, width: 240, height: 140, borderRadius: 80, backgroundColor: 'rgba(190,216,247,0.45)' },
  blobLow: { position: 'absolute', bottom: 40, right: -40, width: 280, height: 160, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.35)' },
  pill: { height: 52, borderRadius: 26, backgroundColor: '#4C8DEF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, shadowColor: '#4C8DEF', shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  pillSide: { width: 28, alignItems: 'flex-end' },
  pillLabel: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  pillText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  empty: { alignItems: 'center', marginTop: 72 },
  ticket: { width: 118, height: 76, borderRadius: 18, backgroundColor: '#D5E6FB', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }], marginBottom: 28 },
  notchLeft: { position: 'absolute', left: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: '#E7F2FF' },
  notchRight: { position: 'absolute', right: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: '#E7F2FF' },
  spark: { position: 'absolute', top: 8, right: 16, width: 8, height: 8, borderRadius: 4, backgroundColor: '#8EBCF8' },
  emptyTitle: { color: '#7E93A8', fontSize: 15, fontWeight: '600' },
  emptyBody: { color: '#9AADC0', fontSize: 14, marginTop: 4 },
  art: { height: 210, marginTop: 8, overflow: 'hidden' },
  skyline: { position: 'absolute', left: 24, right: 24, bottom: 78, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  tower: { width: 34, borderTopLeftRadius: 8, borderTopRightRadius: 8, paddingTop: 8, paddingHorizontal: 6, gap: 5 },
  windowRow: { flexDirection: 'row', justifyContent: 'space-between' },
  window: { width: 7, height: 7, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.85)' },
  hillBack: { position: 'absolute', left: -30, right: -30, bottom: 28, height: 78, borderTopLeftRadius: 120, borderTopRightRadius: 120, backgroundColor: 'rgba(255,255,255,0.42)' },
  hillFront: { position: 'absolute', left: -10, right: 40, bottom: 16, height: 52, borderTopLeftRadius: 90, borderTopRightRadius: 90, backgroundColor: 'rgba(255,255,255,0.72)' },
  canopy: { position: 'absolute', left: 36, bottom: 58, width: 28, height: 28, borderRadius: 14, backgroundColor: '#A9CFF3' },
  trunk: { position: 'absolute', left: 48, bottom: 40, width: 4, height: 22, borderRadius: 2, backgroundColor: '#8FB6E4' },
  carBody: { position: 'absolute', left: '32%', bottom: 34, width: 118, height: 32, borderRadius: 12, backgroundColor: '#4C8DEF' },
  carRoof: { position: 'absolute', left: 28, top: -16, width: 52, height: 22, borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: '#4C8DEF' },
  carGlass: { position: 'absolute', left: 34, top: -12, width: 22, height: 12, borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: '#E7F3FF' },
  wheel: { position: 'absolute', bottom: 24, width: 16, height: 16, borderRadius: 8, backgroundColor: '#1E3A5F', borderWidth: 3, borderColor: '#D6E6FA' },
  pole: { position: 'absolute', right: 72, bottom: 46, width: 4, height: 46, borderRadius: 2, backgroundColor: '#8FB4DE' },
  sign: { position: 'absolute', right: 56, bottom: 84, width: 36, height: 36, borderRadius: 10, backgroundColor: '#4C8DEF', alignItems: 'center', justifyContent: 'center' },
  signText: { color: '#FFFFFF', fontWeight: '800', fontSize: 18 },
})
