import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { MapController } from '../../controllers/student_page_Controller/MapController';
import { parkingController } from '../../controllers/student_page_Controller/parkingController';
import { CampusParkingLot } from '../../models/parking_zones';
import ParkSession from '../../screens/park';

export default function StudentMapScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  if (section === 'park') return <ParkSession />;
  return <WebParking />;
}

function WebParking() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [zones, setZones] = useState<CampusParkingLot[]>([]);
  const [parkedZoneId, setParkedZoneId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const rows = await MapController.loadAllZonesWithAvailability().catch(() => [] as CampusParkingLot[]);
    const open = studentId ? await parkingController.openSession(studentId).catch(() => null) : null;
    setZones(rows);
    setParkedZoneId(open?.zone_id ?? null);
    setLoading(false);
  }, [studentId]);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const openParking = (zoneId: string) => {
    router.setParams({ section: 'park', zone: zoneId });
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Ionicons name="map-outline" size={36} color="#2E8AD4" />
        <Text style={styles.title}>This website is unable to open the map</Text>
      </View>

      {loading ? <ActivityIndicator color="#2E8AD4" style={{ marginTop: 24 }} /> : null}

      {parkedZoneId ? (
        <Pressable style={({ pressed }) => [styles.session, pressed ? { opacity: 0.7 } : null]} onPress={() => openParking(parkedZoneId)}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sessionTitle}>Parking session</Text>
            <Text style={styles.sessionMeta}>View, cancel within 15 minutes, or exit and pay.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#2E8AD4" />
        </Pressable>
      ) : null}

      <Text style={styles.heading}>Register parking</Text>
      {zones.map((zone) => {
        const closed = zone.status === 'Under Maintenance' || zone.status === 'Closed';
        return (
          <Pressable key={zone.id} style={({ pressed }) => [styles.zone, pressed ? { opacity: 0.7 } : null]} onPress={() => openParking(zone.id)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.zoneName}>{zone.zone_name}</Text>
              <Text style={styles.zoneMeta}>
                {closed ? zone.status : `${zone.availableSlot} / ${zone.total_slots} spaces left`}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#8AA4B8" />
          </Pressable>
        );
      })}
      {!loading && zones.length === 0 ? <Text style={styles.zoneMeta}>No parking zones were returned.</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F4F9FD' },
  content: { padding: 24, paddingBottom: 48, alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 640,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D7E8F5',
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  title: {
    color: '#16324F',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  session: {
    width: '100%',
    maxWidth: 640,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#E7F4FC',
    borderRadius: 16,
    padding: 16,
    marginBottom: 18,
  },
  sessionTitle: { color: '#16324F', fontSize: 16, fontWeight: '800' },
  sessionMeta: { color: '#6B8499', marginTop: 4, fontSize: 13 },
  heading: {
    width: '100%',
    maxWidth: 640,
    color: '#16324F',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 10,
  },
  zone: {
    width: '100%',
    maxWidth: 640,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 8,
  },
  zoneName: { color: '#16324F', fontSize: 15, fontWeight: '700' },
  zoneMeta: { color: '#6B8499', marginTop: 2, fontSize: 13 },
});
