import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ScreenHeader } from '../component/ScreenHeader';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { staffController, ZoneOccupancy } from '../controllers/staffController';
import { ZONE_STATUSES } from '../models/parking_zones';
import { staffTheme as theme } from '../theme/palette';

function ZoneDetail() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [zone, setZone] = useState<ZoneOccupancy | null>(null);
  const [name, setName] = useState('');
  const [slots, setSlots] = useState('');
  const [status, setStatus] = useState('Open');
  const [eventTitle, setEventTitle] = useState('');
  const [eventStart, setEventStart] = useState('');
  const [eventEnd, setEventEnd] = useState('');
  const [eventQty, setEventQty] = useState('1');

  const load = useCallback(async () => {
    const overview = await staffController.getZoneOverview();
    const found = overview.find((item) => item.id === id) || null;
    setZone(found);
    if (found) {
      setName(found.name);
      setSlots(String(found.totalSlots));
      setStatus(ZONE_STATUSES.includes(found.status as (typeof ZONE_STATUSES)[number]) ? found.status : 'Open');
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => { void load().catch(() => showToast('Could not load this zone.', 'error')); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const save = async () => {
    if (!zone) return;
    try {
      await staffController.updateZone(zone.id, { zone_name: name, total_slots: Number(slots), status }, staffId);
      showToast('Zone details updated.');
      await load();
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Could not update the zone.', 'error');
    }
  };

  const adjust = async (delta: number) => {
    if (!zone) return;
    try {
      await staffController.adjustOccupancy(zone, delta, staffId);
      await load();
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Cannot update the slot count.', 'error');
    }
  };

  const hold = async () => {
    if (!zone) return;
    try {
      await staffController.holdSlots(staffId, zone.id, eventTitle, eventStart, eventEnd, Number(eventQty));
      setEventTitle('');
      showToast('Those slots are now occupied. Passes and the VIP count are unchanged.');
      await load();
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Could not hold the slots.', 'error');
    }
  };

  const remove = () => {
    if (!zone) return;
    Alert.alert('Delete zone', `Remove ${zone.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await staffController.deleteZone(zone.id, staffId);
            showToast(`${zone.name} was removed.`);
            router.setParams({ section: '', id: '' });
          } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : 'Could not delete the zone.', 'error');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <ScreenHeader onBack={() => router.setParams({ section: '', id: '' })} title={zone?.name || 'Zone'} subtitle="Update status, hold slots, or delete" fallback="/slot" />
      {zone ? (
        <>
          <View style={styles.summaryRow}>
            <View style={styles.summary}><Text style={styles.value}>{zone.availableSlots}</Text><Text style={styles.caption}>Available</Text></View>
            <View style={styles.summary}><Text style={styles.value}>{zone.occupiedSlots}</Text><Text style={styles.caption}>Occupied</Text></View>
            <View style={styles.summary}><Text style={styles.value}>{zone.totalSlots}</Text><Text style={styles.caption}>Capacity</Text></View>
          </View>
          <Text style={styles.section}>Update this zone</Text>
          <TextInput value={name} onChangeText={setName} placeholder="Zone name" placeholderTextColor={theme.muted} style={styles.input} />
          <TextInput value={slots} onChangeText={setSlots} placeholder="Total capacity" placeholderTextColor={theme.muted} keyboardType="number-pad" style={styles.input} />
          <View style={styles.chips}>
            {ZONE_STATUSES.map((item) => (
              <TouchableOpacity key={item} style={[styles.chip, status === item && styles.chipOn]} onPress={() => setStatus(item)}>
                <Text style={[styles.chipText, status === item && styles.chipTextOn]}>{item}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.primary} onPress={save}><Text style={styles.primaryText}>Save zone details</Text></TouchableOpacity>
          <View style={styles.counterRow}>
            <Text style={styles.caption}>Occupied</Text>
            <View style={styles.counter}>
              <TouchableOpacity style={styles.counterBtn} onPress={() => adjust(-1)}><Ionicons name="remove" size={16} color={theme.ink} /></TouchableOpacity>
              <Text style={styles.rowTitle}>{zone.occupiedSlots}</Text>
              <TouchableOpacity style={styles.counterBtn} onPress={() => adjust(1)}><Ionicons name="add" size={16} color={theme.ink} /></TouchableOpacity>
            </View>
          </View>
          <Text style={styles.section}>Hold slots for an event</Text>
          <TextInput value={eventTitle} onChangeText={setEventTitle} placeholder="Event title" placeholderTextColor={theme.muted} style={styles.input} />
          <TextInput value={eventStart} onChangeText={setEventStart} placeholder="Start YYYY-MM-DD" placeholderTextColor={theme.muted} autoCapitalize="none" style={styles.input} />
          <TextInput value={eventEnd} onChangeText={setEventEnd} placeholder="End YYYY-MM-DD" placeholderTextColor={theme.muted} autoCapitalize="none" style={styles.input} />
          <TextInput value={eventQty} onChangeText={setEventQty} placeholder="Number of slots" placeholderTextColor={theme.muted} keyboardType="number-pad" style={styles.input} />
          <TouchableOpacity style={styles.primary} onPress={hold}><Text style={styles.primaryText}>Hold slots</Text></TouchableOpacity>
          <TouchableOpacity onPress={remove}><Text style={styles.danger}>Delete zone</Text></TouchableOpacity>
        </>
      ) : <Text style={styles.caption}>This zone is no longer listed.</Text>}
    </ScrollView>
  );
}

export default function ZoneScreen() {
  return <ZoneDetail />;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 48 },
  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  summary: { flex: 1, backgroundColor: theme.surface, borderRadius: 16, padding: 12, alignItems: 'center' },
  value: { fontSize: 22, fontWeight: '800', color: theme.ink },
  caption: { color: theme.muted, fontSize: 12, marginBottom: 8 },
  section: { fontSize: 17, fontWeight: '800', color: theme.ink, marginTop: 8, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: theme.surface, borderRadius: 16, padding: 12, marginBottom: 8 },
  rowTitle: { fontWeight: '800', color: theme.ink },
  input: { backgroundColor: theme.surface, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, marginBottom: 8, color: theme.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { backgroundColor: theme.surface, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: theme.accent },
  chipText: { color: theme.ink, fontWeight: '700', fontSize: 12 },
  chipTextOn: { color: '#FFFFFF' },
  primary: { backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginBottom: 12 },
  primaryText: { color: '#FFFFFF', fontWeight: '800' },
  counterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  counter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  counterBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  danger: { color: '#DC2626', fontWeight: '700', textAlign: 'center', marginBottom: 20 },
});
