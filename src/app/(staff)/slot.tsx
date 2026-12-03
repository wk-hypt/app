import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, InputAccessoryView, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PurpleScene, SceneBody } from '../../component/Scene';
import { ScreenHeader } from '../../component/ScreenHeader';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { zoneController, ZoneOccupancy } from '../../controllers/staff/zone';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { clip, fieldMax, limitError } from '../../rules/fields';
import ZoneScreen from '../../screens/zone';
import { staffTheme as theme } from '../../theme/palette';

const zonePadId = 'zone-number-pad';

function AddZonePage({ onClose }: { onClose: () => void }) {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [zoneId, setZoneId] = useState('');
  const [name, setName] = useState('');
  const [slots, setSlots] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [photoUri, setPhotoUri] = useState('');
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string | null>(null);

  const create = async () => {
    const id = zoneId.trim();
    const zoneName = name.trim();
    const slotCount = Number(slots);
    const lat = Number(latitude);
    const lng = Number(longitude);
    const problem = limitError('zoneId', zoneId) || limitError('count', slots) || limitError('coord', latitude) || limitError('coord', longitude);
    if (problem) {
      Alert.alert('Check the zone', problem);
      return;
    }
    if (!id || !zoneName || !slots.trim() || !latitude.trim() || !longitude.trim()) {
      Alert.alert('Missing details', 'Fill in every field.');
      return;
    }
    if (!Number.isInteger(slotCount) || slotCount < 1) {
      Alert.alert('Slots', 'Enter a whole number of slots, at least 1.');
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      Alert.alert('Location', 'Latitude must be between -90 and 90, and longitude between -180 and 180.');
      return;
    }
    try {
      await zoneController.create({
        id,
        zone_name: zoneName,
        total_slots: slotCount,
        latitude: lat,
        longitude: lng,
        photo: photoUri ? { uri: photoUri, base64: photoBase64, mimeType: photoMime } : undefined,
      }, staffId);
      showToast(`${zoneName} added.`);
      setZoneId('');
      setName('');
      setSlots('');
      setLatitude('');
      setLongitude('');
      setPhotoUri('');
      setPhotoBase64(null);
      setPhotoMime(null);
      onClose();
    } catch (error: unknown) {
      Alert.alert('Could not create the zone', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.7, base64: true });
    const asset = result.canceled ? null : result.assets[0];
    if (asset?.uri && asset.base64) {
      setPhotoUri(asset.uri);
      setPhotoBase64(asset.base64);
      setPhotoMime(asset.mimeType ?? null);
    }
  };

  return (
    <PurpleScene>
    <SceneBody>
    <ScrollView style={styles.clear} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <ScreenHeader onBack={onClose} title="Add a zone" fallback="/slot" />
      <View style={styles.formCard}>
        <View style={styles.fieldBlock}>
          <Text style={styles.fieldLabel}>Zone ID</Text>
          <TextInput placeholder="WESTK" placeholderTextColor="#C4B8D4" value={zoneId} onChangeText={(text) => setZoneId(clip('zoneId', text))} maxLength={fieldMax('zoneId')} autoCapitalize="characters" autoCorrect={false} style={styles.fieldInput} />
        </View>
        <View style={styles.fieldBlock}>
          <Text style={styles.fieldLabel}>Zone name</Text>
          <TextInput placeholder="Block K Parking" placeholderTextColor="#C4B8D4" value={name} onChangeText={setName} style={styles.fieldInput} />
        </View>
        <View style={styles.fieldBlock}>
          <Text style={styles.fieldLabel}>Total slots</Text>
          <TextInput placeholder="40" placeholderTextColor="#C4B8D4" value={slots} onChangeText={(text) => setSlots(clip('count', text))} maxLength={fieldMax('count')} keyboardType="number-pad" inputAccessoryViewID={zonePadId} style={styles.fieldInput} />
        </View>
        <View style={styles.pair}>
          <View style={[styles.fieldBlock, styles.pairItem]}>
            <Text style={styles.fieldLabel}>Latitude</Text>
            <TextInput placeholder="3.217146" placeholderTextColor="#C4B8D4" value={latitude} onChangeText={(text) => setLatitude(clip('coord', text))} maxLength={fieldMax('coord')} keyboardType="decimal-pad" inputAccessoryViewID={zonePadId} style={styles.fieldInput} />
          </View>
          <View style={[styles.fieldBlock, styles.pairItem]}>
            <Text style={styles.fieldLabel}>Longitude</Text>
            <TextInput placeholder="101.725182" placeholderTextColor="#C4B8D4" value={longitude} onChangeText={(text) => setLongitude(clip('coord', text))} maxLength={fieldMax('coord')} keyboardType="decimal-pad" inputAccessoryViewID={zonePadId} style={styles.fieldInput} />
          </View>
        </View>
        <Pressable onPress={pickPhoto} style={({ pressed }) => [styles.photoTile, pressed ? { opacity: 0.85 } : null]}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.sheetPhoto} contentFit="cover" />
          ) : (
            <View style={styles.photoEmpty}>
              <View style={styles.photoIcon}><Ionicons name="image-outline" size={22} color={theme.accent} /></View>
              <Text style={styles.photoTitle}>Upload zone photo</Text>
              <Text style={styles.photoHint}>Optional</Text>
            </View>
          )}
        </Pressable>
        {photoUri ? (
          <Pressable onPress={pickPhoto} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
            <Text style={styles.sheetLink}>Change zone photo</Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable style={({ pressed }) => [styles.sheetButton, pressed ? { opacity: 0.7 } : null]} onPress={create}>
        <Ionicons name="add-circle" size={18} color="#FFFFFF" />
        <Text style={styles.sheetButtonText}>Create zone</Text>
      </Pressable>
      {Platform.OS === 'ios' ? (
        <InputAccessoryView nativeID={zonePadId}>
          <View style={styles.accessory}>
            <Pressable onPress={() => Keyboard.dismiss()} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
              <Text style={styles.accessoryText}>Done</Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      ) : null}
    </ScrollView>
    </SceneBody>
    </PurpleScene>
  );
}

function heat(percent: number) {
  if (percent >= 85) return '#F43F5E';
  if (percent >= 70) return '#F59E0B';
  return '#22C55E';
}

export default function StaffSlotScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const [zones, setZones] = useState<ZoneOccupancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      setZones(await zoneController.overview());
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Could not load zones.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  useLiveRefresh(load);

  const needle = query.trim().toLowerCase();
  const shown = zones.filter((zone) => !needle || zone.name.toLowerCase().includes(needle));

  if (section === 'zone') return <ZoneScreen />;
  if (section === 'add') return <AddZonePage onClose={() => { router.setParams({ section: '' }); void load(); }} />;

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.title}>Parking Slots</Text>
        <Pressable style={({ pressed }) => [styles.headerBtn, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'add' })}>
          <Ionicons name="add" size={20} color={theme.accent} />
        </Pressable>
      </View>

      <View style={styles.search}>
        <Ionicons name="search" size={18} color={theme.muted} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Search by zone..." placeholderTextColor={theme.muted} style={styles.searchInput} />
      </View>

      <View style={styles.grid}>
        {shown.map((zone) => {
          const used = zone.occupiedSlots + zone.heldSlots;
          const percent = zone.totalSlots > 0 ? Math.round((used / zone.totalSlots) * 100) : 0;
          const closed = zone.status === 'Under Maintenance' || zone.status === 'Closed';
          const color = closed ? '#64748B' : heat(percent);
          return (
            <Pressable key={zone.id} style={({ pressed }) => [styles.zoneCard, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'zone', id: zone.id })}>
              <View style={styles.zoneTop}>
                <Text style={styles.zoneName} numberOfLines={1}>{zone.name}</Text>
                <View style={styles.carBubble}><Ionicons name="car-sport" size={16} color={color} /></View>
              </View>
              <Text style={styles.zoneCount}>{used}/{zone.totalSlots}</Text>
              <View style={styles.track}><View style={[styles.fill, { width: `${Math.min(percent, 100)}%`, backgroundColor: color }]} /></View>
              <Text style={[styles.percent, { color }]}>{closed ? zone.status : `${percent}%`}</Text>
            </Pressable>
          );
        })}
      </View>
      {shown.length === 0 ? <Text style={styles.caption}>No zones yet.</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  clear: { flex: 1, backgroundColor: 'transparent' },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 150 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { fontSize: 20, fontWeight: '800', color: theme.ink },
  headerBtn: { position: 'absolute', right: 0, width: 36, height: 36, borderRadius: 18, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.surface, borderRadius: 16, paddingHorizontal: 14, marginBottom: 12 },
  searchInput: { flex: 1, paddingVertical: 12, color: theme.ink },
  chips: { gap: 8, paddingBottom: 14 },
  chip: { backgroundColor: theme.surface, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: theme.accent },
  chipText: { color: theme.ink, fontWeight: '700', fontSize: 12 },
  chipTextOn: { color: '#FFFFFF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  zoneCard: { width: '48%', backgroundColor: theme.surface, borderRadius: 18, padding: 14, borderWidth: 1.5, borderColor: 'transparent' },
  zoneOn: { borderColor: theme.accent },
  zoneTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  zoneName: { flex: 1, fontWeight: '800', color: theme.ink },
  carBubble: { width: 28, height: 28, borderRadius: 14, backgroundColor: theme.page, alignItems: 'center', justifyContent: 'center' },
  zoneCount: { marginTop: 10, fontWeight: '800', color: theme.ink, fontSize: 16 },
  track: { height: 6, borderRadius: 3, backgroundColor: '#EDE9FE', marginTop: 8, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  percent: { marginTop: 6, fontWeight: '800', fontSize: 12 },
  sectionRow: { marginTop: 18, marginBottom: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: theme.ink },
  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  summary: { flex: 1, backgroundColor: theme.surface, borderRadius: 16, padding: 12, alignItems: 'center' },
  summaryValue: { fontSize: 22, fontWeight: '800', color: theme.ink },
  caption: { color: theme.muted, fontSize: 12, marginBottom: 10 },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: 16, padding: 12, marginBottom: 8 },
  slotIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  slotLabel: { flex: 1, fontWeight: '800', color: theme.ink },
  slotTone: { fontWeight: '700' },
  more: { marginTop: 4, borderWidth: 1, borderColor: theme.line, borderRadius: 16, paddingVertical: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6, backgroundColor: theme.surface },
  moreText: { color: theme.accent, fontWeight: '700' },
  manageToggle: { marginTop: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: { backgroundColor: theme.surface, borderRadius: 18, padding: 14, marginBottom: 12 },
  input: { backgroundColor: theme.page, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, marginBottom: 8, color: theme.ink },
  primary: { backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginBottom: 12 },
  primaryText: { color: '#FFFFFF', fontWeight: '800' },
  counterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  counter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  counterBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: theme.page, alignItems: 'center', justifyContent: 'center' },
  counterText: { fontWeight: '800', color: theme.ink, minWidth: 24, textAlign: 'center' },
  danger: { color: '#DC2626', fontWeight: '700', textAlign: 'center' },
  formCard: { backgroundColor: theme.surface, borderRadius: 22, padding: 16, gap: 14 },
  fieldBlock: { gap: 6 },
  fieldLabel: { color: theme.ink, fontSize: 13, fontWeight: '700' },
  fieldInput: { backgroundColor: theme.page, borderRadius: 14, paddingHorizontal: 14, minHeight: 52, color: theme.ink, fontSize: 16 },
  pair: { flexDirection: 'row', gap: 10 },
  pairItem: { flex: 1 },
  photoTile: { borderRadius: 16, overflow: 'hidden', backgroundColor: theme.soft, minHeight: 148 },
  photoEmpty: { alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 28 },
  photoIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  photoTitle: { color: theme.accent, fontWeight: '800' },
  photoHint: { color: theme.muted, fontSize: 12 },
  sheetButton: { marginTop: 16, backgroundColor: theme.accent, borderRadius: 16, paddingVertical: 16, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 },
  sheetButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  sheetPhoto: { width: '100%', height: 168, backgroundColor: theme.page },
  sheetLink: { color: theme.accent, fontWeight: '700', textAlign: 'center' },
  accessory: { backgroundColor: '#F8FAFC', borderTopWidth: 1, borderTopColor: theme.line, alignItems: 'flex-end', paddingHorizontal: 16, paddingVertical: 10 },
  accessoryText: { color: theme.accent, fontWeight: '800', fontSize: 16 },
});
