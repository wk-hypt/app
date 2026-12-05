import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BluePill, BlueScene, PassEmptyArt } from '../../component/Scene';
import { useAuth } from '../../context/AuthContext';
import { showToast } from '../../component/Toast';
import { passController } from '../../controllers/student/pass';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { ParkingPasses } from '../../models/parking_passes';
import { Vehicles } from '../../models/vehicles';
import ApplyPassScreen from '../../screens/apply-pass';
import PassDetailScreen from '../../screens/pass-detail';
import { formatPassDate } from '../../rules/parkingFees';
import { studentTheme as theme } from '../../theme/palette';

function PassGroup({ title, empty, items, cars }: { title: string; empty?: string; items: ParkingPasses[]; cars: Vehicles[] }) {
  if (!items.length && !empty) return null;
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      {!items.length ? <Text style={styles.hint}>{empty}</Text> : null}
      {items.map((item) => {
        const active = item.status === 'Approved & Active';
        const pending = item.status === 'Pending';
        return (
          <Pressable key={item.id} style={({ pressed }) => [styles.passRow, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'detail', id: item.id })}>
            <View style={[styles.passIcon, { backgroundColor: active ? '#E8F8EF' : '#E7F1FF' }]}>
              <MaterialIcons name={active ? 'check-circle' : 'schedule'} color={active ? theme.success : '#4C8DEF'} size={18} />
            </View>
            <View style={styles.passBody}>
              <Text style={styles.passTitle}>{item.pass_type}</Text>
              <Text style={styles.hint}>{cars.find((car) => car.id === item.vehicle_id)?.plate_number || '—'} · {formatPassDate(item.valid_from)} – {formatPassDate(item.valid_until)}</Text>
            </View>
            <Text style={[styles.status, active && styles.holding, pending && styles.pending]}>{active ? 'Holding' : pending ? 'Pending' : item.status}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function StudentPassScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const { currentUser } = useAuth();
  const insets = useSafeAreaInsets();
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
      setPasses(data.passes.filter((pass) => !pass.hidden_from_student));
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
    return <BlueScene style={styles.loader}><ActivityIndicator size="large" color={theme.hero} /></BlueScene>;
  }

  return (
    <BlueScene>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.heading}>
          <MaterialIcons name="confirmation-number" color="#4C8DEF" size={28} />
          <View>
            <Text style={styles.title}>My Passes</Text>
            <Text style={styles.subtitle}>View and manage your passes</Text>
          </View>
        </View>
        <BluePill label="Apply for a pass" onPress={() => {
          if (passes.some((item) => item.status === 'Approved & Active')) {
            showToast('You already hold a pass.', 'error');
            return;
          }
          router.setParams({ section: 'apply', id: '' });
        }} />
        {passes.length === 0 ? <PassEmptyArt /> : (
          <>
            <PassGroup title="Current pass" empty="No active pass." items={passes.filter((item) => item.status === 'Approved & Active')} cars={cars} />
            <PassGroup title="Applications" empty="No pending application." items={passes.filter((item) => item.status === 'Pending')} cars={cars} />
            <PassGroup title="Earlier passes" items={passes.filter((item) => item.status !== 'Approved & Active' && item.status !== 'Pending')} cars={cars} />
          </>
        )}
      </ScrollView>
    </BlueScene>
  );
}

const styles = StyleSheet.create({
  loader: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 22, paddingBottom: 140 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 22 },
  title: { fontSize: 28, fontWeight: '800', color: '#1E3A5F' },
  subtitle: { color: '#8AA0B8', fontSize: 14, marginTop: 2 },
  hint: { color: '#8AA0B8', fontSize: 12, marginTop: 2 },
  group: { marginTop: 22 },
  groupTitle: { color: '#1E3A5F', fontSize: 15, fontWeight: '800' },
  holding: { color: theme.success },
  pending: { color: '#4C8DEF' },
  passRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 22, padding: 14, marginTop: 12, gap: 12, shadowColor: '#8FB4DE', shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  passIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  passBody: { flex: 1 },
  passTitle: { fontWeight: '800', color: '#1E3A5F', fontSize: 16 },
  status: { fontSize: 11, fontWeight: '700', maxWidth: 90, textAlign: 'right', color: '#1E3A5F' },
});
