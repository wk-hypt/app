import { MaterialIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ScreenHeader } from '../../component/ScreenHeader';
import { useAuth } from '../../context/AuthContext';
import { ParkingLog } from '../../models/parking_logs';
import { api } from '../../services/api';
import { studentTheme as theme } from '../../theme/palette';

interface HistoryRow {
  log: ParkingLog;
  plate: string;
  zone: string;
}

export default function ParkingHistoryScreen() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : '';
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    if (!studentId) return;
    try {
      const [logs, zones, cars] = await Promise.all([
        api.parking_logs.getByStudent(studentId),
        api.parking_zones.getAll(),
        api.vehicles.getByUserId(studentId),
      ]);
      setRows(logs.map((log) => ({
        log,
        plate: cars.find((car) => car.id === log.vehicle_id)?.plate_number || 'Vehicle',
        zone: zones.find((zone) => zone.id === log.zone_id)?.zone_name || 'Campus zone',
      })));
      setNote('');
    } catch (error: unknown) {
      setNote(error instanceof Error ? error.message : 'Could not load parking history.');
    }
  }, [studentId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenHeader title="Parking history" subtitle="Every session saved on your account" fallback="/account" tint={theme.hero} />
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {rows.length === 0 && !note ? <Text style={styles.note}>No parking sessions yet. Register on the map after you park.</Text> : null}
      {rows.map(({ log, plate, zone }) => {
        const open = log.status === 'parked';
        return (
          <View key={log.id} style={styles.card}>
            <View style={[styles.icon, { backgroundColor: open ? '#E8F8EF' : theme.soft }]}>
              <MaterialIcons name={open ? 'local-parking' : 'history'} color={open ? theme.success : theme.hero} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.zone}>{zone}</Text>
              <Text style={styles.plate}>{plate}</Text>
              <Text style={styles.meta}>In {new Date(log.parked_at).toLocaleString()}</Text>
              <Text style={styles.meta}>{log.exited_at ? `Out ${new Date(log.exited_at).toLocaleString()}` : 'Still on campus'}</Text>
            </View>
            <View style={styles.side}>
              <Text style={[styles.status, { color: open ? theme.success : theme.muted }]}>{open ? 'Parked' : 'Exited'}</Text>
              <Text style={styles.fee}>{log.fee != null ? `RM ${Number(log.fee).toFixed(2)}` : '—'}</Text>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.canvas },
  content: { padding: 20, paddingBottom: 120 },
  note: { color: theme.muted, marginBottom: 12 },
  card: { flexDirection: 'row', gap: 12, backgroundColor: theme.surface, borderRadius: 20, padding: 14, marginBottom: 12, alignItems: 'flex-start' },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  zone: { fontWeight: '800', color: theme.ink, fontSize: 16 },
  plate: { color: theme.hero, fontWeight: '700', marginTop: 2 },
  meta: { color: theme.muted, fontSize: 12, marginTop: 4 },
  side: { alignItems: 'flex-end' },
  status: { fontWeight: '800', fontSize: 12 },
  fee: { marginTop: 8, fontWeight: '800', color: theme.ink },
});
