import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { passController } from '../../controllers/student_page_Controller/passController';
import { ParkingPasses } from '../../models/parking_passes';
import { Vehicles } from '../../models/vehicles';
import ApplyPassScreen from '../../screens/apply-pass';
import PassDetailScreen from '../../screens/pass-detail';
import { studentTheme as theme } from '../../theme/palette';

export default function StudentPassScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [loading, setLoading] = useState(true);
  const [passes, setPasses] = useState<ParkingPasses[]>([]);
  const [cars, setCars] = useState<Vehicles[]>([]);

  const load = useCallback(async () => {
    if (!studentId) {
      setLoading(false);
      return;
    }
    try {
      const data = await passController.getStudentPasses(studentId);
      setPasses(data.passes);
      setCars(data.cars);
    } catch {
      setPasses([]);
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useLiveRefresh(load);

  if (section === 'apply') return <ApplyPassScreen />;
  if (section === 'detail') return <PassDetailScreen />;

  if (loading) {
    return <View style={styles.loader}><ActivityIndicator size="large" color={theme.hero} /></View>;
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>My passes</Text>
      <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'apply', id: '' })}>
        <Text style={styles.primaryText}>Apply for a pass</Text>
        <MaterialIcons name="arrow-forward" color="#FFFFFF" size={18} />
      </Pressable>
      {passes.length === 0 ? <Text style={styles.hint}>No applications yet.</Text> : null}
      {passes.map((item) => {
        const active = item.status === 'Approved & Active';
        return (
          <Pressable key={item.id} style={({ pressed }) => [styles.passRow, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'detail', id: item.id })}>
            <View style={[styles.passIcon, { backgroundColor: active ? '#E8F8EF' : theme.soft }]}>
              <MaterialIcons name={active ? 'check-circle' : 'schedule'} color={active ? theme.success : theme.hero} size={18} />
            </View>
            <View style={styles.passBody}>
              <Text style={styles.passTitle}>{item.pass_type}</Text>
              <Text style={styles.hint}>{cars.find((car) => car.id === item.vehicle_id)?.plate_number || '—'} · {item.valid_from?.slice(0, 10)} – {item.valid_until?.slice(0, 10)}</Text>
            </View>
            <Text style={styles.status}>{item.status}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.canvas },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.canvas },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 150 },
  title: { fontSize: 20, fontWeight: '800', color: theme.ink, textAlign: 'center', marginBottom: 16 },
  primary: { backgroundColor: theme.hero, borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 16 },
  primaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  hint: { color: theme.muted, fontSize: 12 },
  passRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface, borderRadius: 18, padding: 12, marginBottom: 10, gap: 10 },
  passIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  passBody: { flex: 1 },
  passTitle: { fontWeight: '800', color: theme.ink },
  status: { fontSize: 11, fontWeight: '700', maxWidth: 90, textAlign: 'right', color: theme.ink },
});
