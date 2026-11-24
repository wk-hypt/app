import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { DbPicker } from '../../component/DbPicker';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { staffController, ZoneOccupancy } from '../../controllers/staffController';
import { staffTheme as theme } from '../../theme/palette';
import { ZONE_STATUSES } from '../../models/parking_zones';

function heat(percent: number) {
  if (percent >= 85) return '#F43F5E';
  if (percent >= 70) return '#F59E0B';
  return '#22C55E';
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
  const [managing, setManaging] = useState(false);
  const [sessions, setSessions] = useState<{ id: string; plate: string; zone: string; parkedAt: string }[]>([]);
  const [eventTitle, setEventTitle] = useState('');
  const [eventStart, setEventStart] = useState('');
  const [eventEnd, setEventEnd] = useState('');
  const [eventQty, setEventQty] = useState('1');
  const [edits, setEdits] = useState<Record<string, { name: string; slots: string; status: string }>>({});

  const load = useCallback(async () => {
    try {
      const [overview, parked] = await Promise.all([
        staffController.getZoneOverview(),
        staffController.currentSessions(),
      ]);
      setZones(overview);
      setSessions(parked);
    } catch (error: any) {
      showToast(error.message || 'Could not load zones.', 'error');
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
      showToast(error.message || 'Cannot update the slot count.', 'error');
    }
  };

  const needle = query.trim().toLowerCase();
  const shown = zones.filter((zone) => !needle || zone.name.toLowerCase().includes(needle));
  const selected = zones.find((zone) => zone.id === selectedId) || shown[0];
  const parkedHere = sessions.filter((session) => session.zone === selected?.name);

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

      <DbPicker
        label="Zone"
        tint={theme.accent}
        ink={theme.ink}
        muted={theme.muted}
        field={theme.page}
        surface={theme.surface}
        value={chip === 'All Zones' ? (zones[0]?.id || '') : (zones.find((zone) => zone.name === chip)?.id || zones[0]?.id || '')}
        options={zones.map((zone) => ({ value: zone.id, label: zone.name }))}
        onChange={(id) => {
          const zone = zones.find((item) => item.id === id);
          if (!zone) return;
          setChip(zone.name);
          setSelectedId(zone.id);
        }}
      />

      {creating ? (
        <View style={styles.card}>
          <TextInput placeholder="New zone name" placeholderTextColor={theme.muted} value={newZoneName} onChangeText={setNewZoneName} style={styles.input} />
          <TextInput placeholder="Total slots" placeholderTextColor={theme.muted} value={newZoneSlots} onChangeText={setNewZoneSlots} keyboardType="number-pad" style={styles.input} />
          <TouchableOpacity
            style={styles.primary}
            onPress={async () => {
              const name = newZoneName.trim();
              if (!name) return;
              try {
                await staffController.createZone({
                  zone_name: name,
                  total_slots: Number(newZoneSlots) || 20,
                  latitude: 3.2144,
                  longitude: 101.7288,
                  description: 'Staff-created campus zone',
                }, staffId);
                setNewZoneName('');
                setCreating(false);
                load();
                showToast(`${name} is open and will appear on the student map.`);
              } catch (error: any) {
                showToast(error.message || 'Could not create the zone.', 'error');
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
          const closed = zone.status === 'Under Maintenance' || zone.status === 'Closed';
          const color = closed ? '#64748B' : heat(percent);
          const on = selected?.id === zone.id;
          return (
            <TouchableOpacity key={zone.id} style={[styles.zoneCard, on && styles.zoneOn]} onPress={() => { setSelectedId(zone.id); setChip(zone.name); }}>
              <View style={styles.zoneTop}>
                <Text style={styles.zoneName} numberOfLines={1}>{zone.name}</Text>
                <View style={styles.carBubble}><Ionicons name="car-sport" size={16} color={color} /></View>
              </View>
              <Text style={styles.zoneCount}>{zone.occupiedSlots}/{zone.totalSlots}</Text>
              <View style={styles.track}><View style={[styles.fill, { width: `${percent}%`, backgroundColor: color }]} /></View>
              <Text style={[styles.percent, { color }]}>{closed ? zone.status : `${percent}%`}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {selected ? (
        <>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>{selected.name}</Text>
          </View>
          <Text style={styles.caption}>Sessions are stored by zone. A log does not include a bay number, so this page shows the zone count and who is parked there.</Text>
          <View style={styles.summaryRow}>
            <View style={styles.summary}><Text style={styles.summaryValue}>{selected.availableSlots}</Text><Text style={styles.caption}>Available</Text></View>
            <View style={styles.summary}><Text style={styles.summaryValue}>{selected.occupiedSlots}</Text><Text style={styles.caption}>Occupied</Text></View>
            <View style={styles.summary}><Text style={styles.summaryValue}>{selected.totalSlots}</Text><Text style={styles.caption}>Capacity</Text></View>
          </View>
          <Text style={styles.sectionTitle}>Parked now</Text>
          {parkedHere.length === 0 ? <Text style={styles.caption}>No open session in this zone.</Text> : null}
          {parkedHere.map((session) => (
            <View key={session.id} style={styles.slotRow}>
              <View style={styles.slotIcon}><Ionicons name="car" size={16} color={theme.accent} /></View>
              <Text style={styles.slotLabel}>{session.plate}</Text>
              <Text style={styles.slotTone}>{new Date(session.parkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
            </View>
          ))}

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
                    showToast('Zone details updated.');
                  } catch (error: any) {
                    showToast(error.message || 'Could not update the zone.', 'error');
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
                    showToast('Those slots are now occupied. Passes and the VIP count are unchanged.');
                  } catch (error: any) {
                    showToast(error.message || 'Could not hold the slots.', 'error');
                  }
                }}
              >
                <Text style={styles.primaryText}>Hold slots</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  Alert.alert('Delete zone', `Remove ${selected.name}?`, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: async () => {
                      try {
                        await staffController.deleteZone(selected.id, staffId);
                        setSelectedId(null);
                        load();
                        showToast(`${selected.name} was removed.`);
                      } catch (error: any) {
                        showToast(error.message || 'Could not delete the zone.', 'error');
                      }
                    } },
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
});
