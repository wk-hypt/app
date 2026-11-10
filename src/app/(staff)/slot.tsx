import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { staffController, ZoneOccupancy } from '../../controllers/staffController';

export default function StaffSlotScreen() {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [zones, setZones] = useState<ZoneOccupancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneSlots, setNewZoneSlots] = useState('20');
  const [edits, setEdits] = useState<Record<string, { name: string; slots: string; status: string }>>({});

  const load = useCallback(async () => {
    try {
      setZones(await staffController.getZoneOverview());
    } catch (error: any) {
      Alert.alert('Could not load zones', error.message || 'Check parking_zones and parking_slots.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateOccupancy = async (zone: ZoneOccupancy, delta: number) => {
    try {
      await staffController.adjustOccupancy(zone, delta, staffId);
      await load();
    } catch (error: any) {
      Alert.alert('Cannot update slot', error.message || 'Need real parking_slots rows for this zone.');
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#7C3AED" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      <Text style={styles.headerTitle}>Slot & Zone Management</Text>
      <Text style={styles.headerSubtitle}>{zones.length} parking zone{zones.length === 1 ? '' : 's'} from Supabase</Text>

      <TextInput placeholder="New zone name" value={newZoneName} onChangeText={setNewZoneName} style={styles.input} />
      <TextInput placeholder="Total slots" value={newZoneSlots} onChangeText={setNewZoneSlots} keyboardType="number-pad" style={styles.input} />
      <TouchableOpacity
        style={styles.addBtn}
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
            load();
          } catch (error: any) {
            Alert.alert('Could not create zone', error.message || 'Check parking_zones table.');
          }
        }}
      >
        <Text style={styles.addBtnText}>Create Zone</Text>
      </TouchableOpacity>

      {zones.length === 0 ? (
        <Text style={{ color: '#64748B' }}>No parking zones found. Add rows in parking_zones.</Text>
      ) : (
        zones.map((zone) => {
          const percent = zone.totalSlots > 0 ? Math.round((zone.occupiedSlots / zone.totalSlots) * 100) : 0;
          const isCritical = percent >= 90;

          return (
            <View key={zone.id} style={styles.zoneCard}>
              <View style={styles.cardHeader}>
                <View>
                  <View style={styles.codeRow}>
                    <Text style={styles.zoneCode}>{zone.id}</Text>
                  </View>
                  <Text style={styles.zoneName}>{zone.name}</Text>
                  <Text style={styles.subLabel}>
                    {zone.latitude ?? '-'}, {zone.longitude ?? '-'} · {zone.status}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: isCritical ? '#FEF3C7' : '#DCFCE7' },
                  ]}
                >
                  <Text style={[styles.statusBadgeText, { color: isCritical ? '#B45309' : '#16A34A' }]}>
                    {isCritical ? 'High Occupancy' : 'Normal'}
                  </Text>
                </View>
              </View>

              <TextInput
                defaultValue={zone.name}
                placeholder="Zone name"
                style={styles.input}
                onChangeText={(text) =>
                  setEdits((current) => ({
                    ...current,
                    [zone.id]: {
                      name: text,
                      slots: current[zone.id]?.slots ?? String(zone.totalSlots),
                      status: current[zone.id]?.status ?? zone.status,
                    },
                  }))
                }
              />
              <TextInput
                defaultValue={String(zone.totalSlots)}
                placeholder="Total capacity"
                keyboardType="number-pad"
                style={styles.input}
                onChangeText={(text) =>
                  setEdits((current) => ({
                    ...current,
                    [zone.id]: {
                      name: current[zone.id]?.name ?? zone.name,
                      slots: text,
                      status: current[zone.id]?.status ?? zone.status,
                    },
                  }))
                }
              />
              <TextInput
                defaultValue={zone.status}
                placeholder="Status"
                style={styles.input}
                onChangeText={(text) =>
                  setEdits((current) => ({
                    ...current,
                    [zone.id]: {
                      name: current[zone.id]?.name ?? zone.name,
                      slots: current[zone.id]?.slots ?? String(zone.totalSlots),
                      status: text,
                    },
                  }))
                }
              />
              <TouchableOpacity
                style={[styles.addBtn, { marginBottom: 12 }]}
                onPress={async () => {
                  const draft = edits[zone.id];
                  try {
                    await staffController.updateZone(zone.id, {
                      zone_name: draft?.name ?? zone.name,
                      total_slots: Number(draft?.slots ?? zone.totalSlots),
                      status: draft?.status ?? zone.status,
                    }, staffId);
                    load();
                    Alert.alert('Saved', 'Zone details updated.');
                  } catch (error: any) {
                    Alert.alert('Update failed', error.message || 'Please try again.');
                  }
                }}
              >
                <Text style={styles.addBtnText}>Save zone details</Text>
              </TouchableOpacity>

              <View style={styles.gaugeContainer}>
                <View style={styles.gaugeTextRow}>
                  <Text style={styles.gaugeLabel}>Capacity Usage</Text>
                  <Text style={styles.gaugeValue}>
                    {zone.occupiedSlots} / <Text style={{ color: '#64748B' }}>{zone.totalSlots}</Text> ({percent}%)
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${percent}%`,
                        backgroundColor: percent > 90 ? '#DC2626' : percent > 75 ? '#F59E0B' : '#7C3AED',
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.subZoneBox}>
                <Text style={styles.subZoneTitle}>Slot Status Breakdown</Text>
                <View style={styles.subRow}>
                  <Text style={styles.subLabel}>Available</Text>
                  <Text style={styles.subVal}>{zone.availableSlots}</Text>
                </View>
                <View style={styles.subRow}>
                  <Text style={styles.subLabel}>Occupied</Text>
                  <Text style={styles.subVal}>{zone.occupiedSlots}</Text>
                </View>
                <View style={styles.subRow}>
                  <Text style={styles.subLabel}>Reserved</Text>
                  <Text style={styles.subVal}>{zone.reservedSlots}</Text>
                </View>
                <View style={styles.subRow}>
                  <Text style={styles.subLabel}>Maintenance</Text>
                  <Text style={styles.subVal}>{zone.maintenanceSlots}</Text>
                </View>
              </View>

              <View style={styles.controlRow}>
                <Text style={styles.controlTitle}>Mark slot occupied / free:</Text>
                <View style={styles.counterGroup}>
                  <TouchableOpacity style={styles.counterBtn} onPress={() => updateOccupancy(zone, -1)}>
                    <Ionicons name="remove" size={16} color="#1E293B" />
                  </TouchableOpacity>
                  <Text style={styles.counterText}>{zone.occupiedSlots}</Text>
                  <TouchableOpacity style={styles.counterBtn} onPress={() => updateOccupancy(zone, 1)}>
                    <Ionicons name="add" size={16} color="#1E293B" />
                  </TouchableOpacity>
                </View>
              </View>
              <View style={[styles.controlRow, { marginTop: 10 }]}>
                <TouchableOpacity onPress={() => {
                  Alert.alert('Delete zone', `Remove ${zone.name}?`, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: async () => {
                      await staffController.deleteZone(zone.id, staffId);
                      load();
                    } },
                  ]);
                }}>
                  <Text style={{ color: '#94A3B8', fontWeight: '700' }}>Delete zone</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F5FB' },
  contentContainer: { padding: 20, paddingBottom: 100 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1E293B' },
  headerSubtitle: { fontSize: 14, color: '#64748B', marginTop: 2, marginBottom: 20 },
  zoneCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  zoneCode: { fontSize: 12, fontWeight: '700', color: '#7C3AED' },
  zoneName: { fontSize: 17, fontWeight: '700', color: '#1E293B', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  statusBadgeText: { fontSize: 12, fontWeight: '700' },
  gaugeContainer: { marginBottom: 16 },
  gaugeTextRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  gaugeLabel: { fontSize: 13, color: '#64748B' },
  gaugeValue: { fontSize: 14, fontWeight: '700', color: '#1E293B' },
  track: { height: 10, backgroundColor: '#F1F5F9', borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  subZoneBox: { backgroundColor: '#F8FAFC', padding: 12, borderRadius: 12, marginBottom: 14, gap: 6 },
  subZoneTitle: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 },
  subRow: { flexDirection: 'row', justifyContent: 'space-between' },
  subLabel: { fontSize: 13, color: '#64748B' },
  subVal: { fontSize: 13, fontWeight: '600', color: '#1E293B' },
  controlRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTopWidth: 1, borderColor: '#F1F5F9' },
  controlTitle: { fontSize: 13, color: '#64748B', fontWeight: '500' },
  counterGroup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  counterBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  counterText: { fontSize: 14, fontWeight: '700', color: '#1E293B', minWidth: 28, textAlign: 'center' },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  addBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  addBtnText: { color: '#FFFFFF', fontWeight: '700' },
});
