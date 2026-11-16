import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { passController } from '../../controllers/passController';
import { ParkingPasses, PassType } from '../../models/parking_passes';
import { Vehicles } from '../../models/vehicles';
import { PASS_FEE, semesterPassFee } from '../../rules/parkingFees';
import { studentTheme as theme } from '../../theme/palette';

const PASS_TYPES: PassType[] = ['Monthly', 'Yearly', 'Semester'];

function semesterQuote(from: string, until: string) {
  try {
    const fee = semesterPassFee(from.trim(), until.trim());
    return `RM ${fee.toFixed(2)} · RM 20 for every 30 days`;
  } catch {
    return 'Enter both dates. RM 20 for every 30 days.';
  }
}

function addDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export default function StudentPassScreen() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [passes, setPasses] = useState<ParkingPasses[]>([]);
  const [cars, setCars] = useState<Vehicles[]>([]);
  const [selectedType, setSelectedType] = useState<PassType>('Monthly');
  const [selectedPlate, setSelectedPlate] = useState('');
  const [semesterFrom, setSemesterFrom] = useState('');
  const [semesterUntil, setSemesterUntil] = useState('');
  const [quota, setQuota] = useState({ used: 0, limit: 500 });

  const load = useCallback(async () => {
    if (!studentId) {
      setLoading(false);
      return;
    }
    try {
      const data = await passController.getStudentPasses(studentId);
      setPasses(data.passes);
      setCars(data.cars);
      setQuota(await passController.campusPassQuota());
      setSelectedPlate((current) => current || data.cars[0]?.plate_number || '');
    } catch (error: any) {
      Alert.alert('Could not load passes', error.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleApply = async () => {
    if (!studentId) return;
    if (!selectedPlate) {
      Alert.alert('Register a vehicle first', 'Add a vehicle on Account before applying for a pass.');
      return;
    }
    try {
      setApplying(true);
      await passController.applyPass(
        studentId,
        selectedPlate,
        selectedType,
        selectedType === 'Semester' ? { from: semesterFrom.trim(), until: semesterUntil.trim() } : undefined,
      );
      Alert.alert('Submitted', 'Your pass stays pending until staff approve it. The wallet is charged only after approval.');
      await load();
    } catch (error: any) {
      Alert.alert('Application failed', error.message || 'Please try again.');
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={theme.hero} />
      </View>
    );
  }

  const validity = selectedType === 'Semester'
    ? semesterQuote(semesterFrom, semesterUntil)
    : selectedType === 'Yearly'
      ? `Today – ${addDays(365)} · RM ${PASS_FEE.toFixed(2)}`
      : `Today – ${addDays(30)} · RM ${PASS_FEE.toFixed(2)}`;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.title}>Register Pass</Text>
      </View>
      <Text style={styles.hint}>Approved passes {quota.used} / {quota.limit}. Monthly, yearly, and semester share this quota.</Text>

      <Text style={styles.label}>Pass type</Text>
      <View style={styles.card}>
        <View style={styles.chips}>
          {PASS_TYPES.map((type) => {
            const on = selectedType === type;
            return (
              <TouchableOpacity key={type} style={[styles.chip, on && styles.chipOn]} onPress={() => setSelectedType(type)}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{type}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <Text style={styles.label}>Vehicle plate</Text>
      <View style={styles.card}>
        <View style={styles.plateRow}>
          <MaterialIcons name="directions-car" color={theme.hero} size={18} />
          <Text style={styles.plateValue}>{selectedPlate || 'No vehicle yet'}</Text>
        </View>
        <View style={styles.chips}>
          {cars.map((car) => {
            const on = selectedPlate === car.plate_number;
            return (
              <TouchableOpacity key={car.id} style={[styles.chip, on && styles.chipOn]} onPress={() => setSelectedPlate(car.plate_number)}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{car.plate_number}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {cars.length === 0 ? <Text style={styles.hint}>Add a vehicle from Account first.</Text> : null}
      </View>

      {selectedType === 'Semester' ? (
        <View style={styles.card}>
          <TextInput value={semesterFrom} onChangeText={setSemesterFrom} placeholder="Start date YYYY-MM-DD" placeholderTextColor={theme.muted} autoCapitalize="none" style={styles.input} />
          <TextInput value={semesterUntil} onChangeText={setSemesterUntil} placeholder="End date YYYY-MM-DD" placeholderTextColor={theme.muted} autoCapitalize="none" style={styles.input} />
        </View>
      ) : null}

      <Text style={styles.label}>Pass validity</Text>
      <View style={styles.card}>
        <Text style={styles.validity}>{validity}</Text>
        <Text style={styles.hint}>Staff approval keeps a semester’s dates and charges the wallet. Monthly and yearly start on the approval day.</Text>
      </View>

      <TouchableOpacity style={styles.primary} onPress={handleApply} disabled={applying}>
        <Text style={styles.primaryText}>{applying ? 'Submitting...' : 'Submit application'}</Text>
        <MaterialIcons name="arrow-forward" color="#FFFFFF" size={18} />
      </TouchableOpacity>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>My passes</Text>
      </View>
      {passes.length === 0 ? <Text style={styles.hint}>No applications yet.</Text> : null}
      {passes.map((item) => {
        const active = item.status === 'Approved & Active';
        return (
          <View key={item.id} style={styles.passRow}>
            <View style={[styles.passIcon, { backgroundColor: active ? '#E8F8EF' : theme.soft }]}>
              <MaterialIcons name={active ? 'check-circle' : 'schedule'} color={active ? theme.success : theme.hero} size={18} />
            </View>
            <View style={styles.passBody}>
              <Text style={styles.passTitle}>{item.pass_type}</Text>
              <Text style={styles.hint}>{cars.find((car) => car.id === item.vehicle_id)?.plate_number || '—'} · {item.valid_from?.slice(0, 10)} – {item.valid_until?.slice(0, 10)}</Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                Alert.alert('Cancel pass', 'Set this pass to Cancelled? It leaves the 500 quota. The vehicle stays.', [
                  { text: 'Back', style: 'cancel' },
                  {
                    text: 'Cancel pass',
                    style: 'destructive',
                    onPress: async () => {
                      try {
                        await passController.cancelPass(item.id);
                        load();
                      } catch (error: any) {
                        Alert.alert('Could not delete', error.message || 'Please try again.');
                      }
                    },
                  },
                ]);
              }}
            >
              <Text style={[styles.status, { color: active ? theme.success : '#D97706' }]}>{item.status}</Text>
            </TouchableOpacity>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.canvas },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.canvas },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 150 },
  header: { alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 20, fontWeight: '800', color: theme.ink },
  label: { fontSize: 14, fontWeight: '700', color: theme.ink, marginBottom: 8, marginTop: 8 },
  card: { backgroundColor: theme.surface, borderRadius: 18, padding: 14, marginBottom: 12, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: theme.soft },
  chipOn: { backgroundColor: theme.hero },
  chipText: { color: theme.ink, fontWeight: '700' },
  chipTextOn: { color: '#FFFFFF' },
  plateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  plateValue: { fontSize: 18, fontWeight: '800', color: theme.ink },
  hint: { color: theme.muted, fontSize: 12 },
  input: { backgroundColor: theme.canvas, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, color: theme.ink },
  validity: { fontSize: 16, fontWeight: '700', color: theme.ink },
  primary: { marginTop: 8, backgroundColor: theme.hero, borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  primaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  sectionRow: { marginTop: 22, marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: theme.ink },
  passRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface, borderRadius: 18, padding: 12, marginBottom: 10, gap: 10 },
  passIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  passBody: { flex: 1 },
  passTitle: { fontWeight: '800', color: theme.ink },
  status: { fontSize: 11, fontWeight: '700', maxWidth: 90, textAlign: 'right' },
});
