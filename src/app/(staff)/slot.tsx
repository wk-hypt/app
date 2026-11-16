import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { staffController, ZoneOccupancy } from '../../controllers/staffController';
import { staffTheme as theme } from '../../theme/palette';
import { ZONE_STATUSES } from '../../models/parking_zones';

type SlotTone = 'Available' | 'Occupied' | 'Reserved' | 'Maintenance';

const toneStyle: Record<SlotTone, { icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }> = {
  Available: { icon: 'checkmark-circle', color: '#16A34A', bg: '#DCFCE7' },
  Occupied: { icon: 'car', color: '#E11D48', bg: '#FFE4E6' },
  Reserved: { icon: 'time', color: '#D97706', bg: '#FEF3C7' },
  Maintenance: { icon: 'construct', color: '#64748B', bg: '#F1F5F9' },
};

function heat(percent: number) {
  if (percent >= 85) return '#F43F5E';
  if (percent >= 70) return '#F59E0B';
  return '#22C55E';
}

function slotRows(zone: ZoneOccupancy, count: number) {
  const total = Math.max(0, zone.totalSlots);
  const limit = Math.min(total, count);
  const rows: { label: string; tone: SlotTone }[] = [];
  let occupied = zone.occupiedSlots;
  let reserved = zone.reservedSlots;
  let maintenance = zone.maintenanceSlots;
  for (let index = 1; index <= limit; index += 1) {
    let tone: SlotTone = 'Available';
    if (occupied > 0) {
      tone = 'Occupied';
      occupied -= 1;
    } else if (reserved > 0) {
      tone = 'Reserved';
      reserved -= 1;
    } else if (maintenance > 0) {
      tone = 'Maintenance';
      maintenance -= 1;
    }
    rows.push({ label: String(index).padStart(2, '0'), tone });
  }
  return rows;
}

export default function StaffSlotScreen() {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [zones, setZones] = useState<ZoneOccupancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneSlots, setNewZoneSlots] = useState('20');
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState('All Zones');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(6);
  const [managing, setManaging] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventStart, setEventStart] = useState('');
  const [eventEnd, setEventEnd] = useState('');
  const [eventQty, setEventQty] = useState('1');
  const [edits, setEdits] = useState<Record<string, { name: string; slots: string; status: string }>>({});

  const load = useCallback(async () => {
    try {
      setZones(await staffController.getZoneOverview());
    } catch (error: any) {
      Alert.alert('Could not load zones', error.message || 'Check parking_zones.');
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

  useEffect(() => {
    if (selectedId || zones.length === 0) return;
    const timer = setTimeout(() => setSelectedId(zones[0].id), 0);
    return () => clearTimeout(timer);
  }, [selectedId, zones]);

  const updateOccupancy = async (zone: ZoneOccupancy, delta: number) => {
    try {
      await staffController.adjustOccupancy(zone, delta, staffId);
      await load();
    } catch (error: any) {
      Alert.alert('Cannot update slot', error.message || 'Please try again.');
    }
  };

  const needle = query.trim().toLowerCase();
  const shown = zones.filter((zone) => {
    const matchesChip = chip === 'All Zones' || zone.name === chip;
    const matchesQuery = !needle || zone.name.toLowerCase().includes(needle);
    return matchesChip && matchesQuery;
  });
  const selected = zones.find((zone) => zone.id === selectedId) || shown[0];
  const rows = selected ? slotRows(selected, visibleCount) : [];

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
        <TouchableOpacity style={styles.headerBtn} onPress={() => setCreating((open) => !open)}>
          <Ionicons name={creating ? 'close' : 'add'} size={20} color={theme.accent} />
        </TouchableOpacity>
      </View>

      <View style={styles.search}>
        <Ionicons name="search" size={18} color={theme.muted} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Search by zone..." placeholderTextColor={theme.muted} style={styles.searchInput} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {['All Zones', ...zones.map((zone) => zone.name)].map((name) => {
          const on = chip === name;
          return (
            <TouchableOpacity key={name} style={[styles.chip, on && styles.chipOn]} onPress={() => setChip(name)}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {creating ? (
        <View style={styles.card}>
          <TextInput placeholder="New zone name" placeholderTextColor={theme.muted} value={newZoneName} onChangeText={setNewZoneName} style={styles.input} />
          <TextInput placeholder="Total slots" placeholderTextColor={theme.muted} value={newZoneSlots} onChangeText={setNewZoneSlots} keyboardType="number-pad" style={styles.input} />
          <TouchableOpacity
            style={styles.primary}
            onPress={async () => {
              if (!newZoneName.trim()) return;
              try {
                await staffController.createZone({
                  zone_name: newZoneName.trim(),
                  total_slots: Number(newZoneSlots) || 20,
                  latitude: 3.2144,
                  longitude: 101.7288,
                  description: 'Staff-created campus zone',
                }, staffId);
                setNewZoneName('');
                setCreating(false);
                load();
              } catch (error: any) {
                Alert.alert('Could not create zone', error.message || 'Check parking_zones.');
              }
            }}
          >
            <Text style={styles.primaryText}>Create zone</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.grid}>
        {shown.map((zone) => {
          const percent = zone.totalSlots > 0 ? Math.round((zone.occupiedSlots / zone.totalSlots) * 100) : 0;
          const color = heat(percent);
          const on = selected?.id === zone.id;
          return (
            <TouchableOpacity key={zone.id} style={[styles.zoneCard, on && styles.zoneOn]} onPress={() => { setSelectedId(zone.id); setVisibleCount(6); }}>
              <View style={styles.zoneTop}>
                <Text style={styles.zoneName} numberOfLines={1}>{zone.name}</Text>
                <View style={styles.carBubble}><Ionicons name="car-sport" size={16} color={color} /></View>
              </View>
              <Text style={styles.zoneCount}>{zone.occupiedSlots}/{zone.totalSlots}</Text>
              <View style={styles.track}><View style={[styles.fill, { width: `${percent}%`, backgroundColor: color }]} /></View>
              <Text style={[styles.percent, { color }]}>{percent}%</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {selected ? (
        <>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Slot List – {selected.name}</Text>
          </View>
          <Text style={styles.caption}>Positions follow this zone total: occupied, reserved, then open.</Text>
          {rows.map((row) => {
            const tone = toneStyle[row.tone];
            return (
              <View key={row.label} style={styles.slotRow}>
                <View style={[styles.slotIcon, { backgroundColor: tone.bg }]}>
                  <Ionicons name={tone.icon} size={16} color={tone.color} />
                </View>
                <Text style={styles.slotLabel}>{row.label}</Text>
                <Text style={[styles.slotTone, { color: tone.color }]}>{row.tone}</Text>
              </View>
            );
          })}
          {selected.totalSlots > rows.length ? (
            <TouchableOpacity style={styles.more} onPress={() => setVisibleCount((count) => count + 6)}>
              <Text style={styles.moreText}>Load more ({selected.totalSlots - rows.length} more)</Text>
              <Ionicons name="chevron-down" size={16} color={theme.accent} />
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity style={styles.manageToggle} onPress={() => setManaging((open) => !open)}>
            <Text style={styles.sectionTitle}>Manage this zone</Text>
            <Ionicons name={managing ? 'chevron-up' : 'chevron-down'} size={18} color={theme.muted} />
          </TouchableOpacity>
          {managing ? (
            <View style={styles.card}>
              <TextInput
                defaultValue={selected.name}
                placeholder="Zone name"
                placeholderTextColor={theme.muted}
                style={styles.input}
                onChangeText={(text) => setEdits((current) => ({
                  ...current,
                  [selected.id]: { name: text, slots: current[selected.id]?.slots ?? String(selected.totalSlots), status: current[selected.id]?.status ?? selected.status },
                }))}
              />
              <TextInput
                defaultValue={String(selected.totalSlots)}
                placeholder="Total capacity"
                placeholderTextColor={theme.muted}
                keyboardType="number-pad"
                style={styles.input}
                onChangeText={(text) => setEdits((current) => ({
                  ...current,
                  [selected.id]: { name: current[selected.id]?.name ?? selected.name, slots: text, status: current[selected.id]?.status ?? selected.status },
                }))}
              />
              <View style={[styles.chips, { flexDirection: 'row', flexWrap: 'wrap' }]}>
                {ZONE_STATUSES.map((status) => {
                  const current = edits[selected.id]?.status ?? (ZONE_STATUSES.includes(selected.status as (typeof ZONE_STATUSES)[number]) ? selected.status : 'Open');
                  const on = current === status;
                  return (
                    <TouchableOpacity
                      key={status}
                      style={[styles.chip, on && styles.chipOn]}
                      onPress={() => setEdits((draft) => ({
                        ...draft,
                        [selected.id]: { name: draft[selected.id]?.name ?? selected.name, slots: draft[selected.id]?.slots ?? String(selected.totalSlots), status },
                      }))}
                    >
                      <Text style={[styles.chipText, on && styles.chipTextOn]}>{status}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TouchableOpacity
                style={styles.primary}
                onPress={async () => {
                  const draft = edits[selected.id];
                  try {
                    await staffController.updateZone(selected.id, {
                      zone_name: draft?.name ?? selected.name,
                      total_slots: Number(draft?.slots ?? selected.totalSlots),
                      status: draft?.status ?? (ZONE_STATUSES.includes(selected.status as (typeof ZONE_STATUSES)[number]) ? selected.status : 'Open'),
                    }, staffId);
                    load();
                    Alert.alert('Saved', 'Zone details updated.');
                  } catch (error: any) {
                    Alert.alert('Update failed', error.message || 'Please try again.');
                  }
                }}
              >
                <Text style={styles.primaryText}>Save zone details</Text>
              </TouchableOpacity>
              <View style={styles.counterRow}>
                <Text style={styles.caption}>Occupied</Text>
                <View style={styles.counter}>
                  <TouchableOpacity style={styles.counterBtn} onPress={() => updateOccupancy(selected, -1)}>
                    <Ionicons name="remove" size={16} color={theme.ink} />
                  </TouchableOpacity>
                  <Text style={styles.counterText}>{selected.occupiedSlots}</Text>
                  <TouchableOpacity style={styles.counterBtn} onPress={() => updateOccupancy(selected, 1)}>
                    <Ionicons name="add" size={16} color={theme.ink} />
                  </TouchableOpacity>
                </View>
              </View>
              <Text style={styles.sectionTitle}>Hold slots for an event</Text>
              <TextInput value={eventTitle} onChangeText={setEventTitle} placeholder="Event title" placeholderTextColor={theme.muted} style={styles.input} />
              <TextInput value={eventStart} onChangeText={setEventStart} placeholder="Start YYYY-MM-DD" placeholderTextColor={theme.muted} autoCapitalize="none" style={styles.input} />
              <TextInput value={eventEnd} onChangeText={setEventEnd} placeholder="End YYYY-MM-DD" placeholderTextColor={theme.muted} autoCapitalize="none" style={styles.input} />
              <TextInput value={eventQty} onChangeText={setEventQty} placeholder="Number of slots" placeholderTextColor={theme.muted} keyboardType="number-pad" style={styles.input} />
              <TouchableOpacity
                style={styles.primary}
                onPress={async () => {
                  try {
                    await staffController.holdSlots(staffId, selected.id, eventTitle, eventStart, eventEnd, Number(eventQty));
                    setEventTitle('');
                    load();
                    Alert.alert('Held', 'Those slots are now occupied. This does not change passes or the VIP count.');
                  } catch (error: any) {
                    Alert.alert('Could not hold slots', error.message || 'Please try again.');
                  }
                }}
              >
                <Text style={styles.primaryText}>Hold slots</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  Alert.alert('Delete zone', `Remove ${selected.name}?`, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: async () => { await staffController.deleteZone(selected.id, staffId); setSelectedId(null); load(); } },
                  ]);
                }}
              >
                <Text style={styles.danger}>Delete zone</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </>
      ) : (
        <Text style={styles.caption}>No parking zones yet. Use + to add one.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 120 },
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
});
