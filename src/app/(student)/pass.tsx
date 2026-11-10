import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { semesterPassFee } from '../../constants/parkingFees';
import { useAuth } from '../../context/AuthContext';
import { passController } from '../../controllers/passController';
import { ParkingPasses, PassType } from '../../models/parking_passes';
import { Vehicles } from '../../models/vehicles';

const PASS_TYPES: PassType[] = ['Monthly', 'Yearly', 'Semester'];

function semesterQuote(from: string, until: string) {
  try {
    const fee = semesterPassFee(from.trim(), until.trim());
    return `Semester fee RM ${fee.toFixed(2)} (RM 20 for every 30 days).`;
  } catch {
    return 'Enter both dates. Fee is RM 20 for every 30 days.';
  }
}

export default function StudentPassScreen() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [passes, setPasses] = useState<ParkingPasses[]>([]);
  const [cars, setCars] = useState<Vehicles[]>([]);
  const [activePass, setActivePass] = useState<ParkingPasses | null>(null);
  const [selectedType, setSelectedType] = useState<PassType>('Semester');
  const [selectedPlate, setSelectedPlate] = useState('');
  const [semesterFrom, setSemesterFrom] = useState('');
  const [semesterUntil, setSemesterUntil] = useState('');

  const load = useCallback(async () => {
    if (!studentId) {
      setLoading(false);
      return;
    }
    try {
      const data = await passController.getStudentPasses(studentId);
      setPasses(data.passes);
      setCars(data.cars);
      setActivePass(data.activePass);
      setSelectedPlate((current) => current || data.cars[0]?.plate_number || '');
    } catch (error: any) {
      Alert.alert('Could not load passes', error.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleApply = async () => {
    if (!studentId) return;
    if (!selectedPlate) {
      Alert.alert('Register a vehicle first', 'Add a vehicle on Home before applying for a pass.');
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
      Alert.alert('Submitted', 'Your pass application is pending staff approval.');
      await load();
    } catch (error: any) {
      Alert.alert('Application failed', error.message || 'Please try again.');
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#2E8AD4" />
      </View>
    );
  }

  const linkedCar = cars.find((car) => car.id === activePass?.vehicle_id) ?? cars[0];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      <View style={styles.headerContainer}>
        <Text style={styles.headerTitle}>Digital Parking Pass</Text>
        <Text style={styles.headerSubtitle}>Apply, renew, and track your campus parking permit</Text>
      </View>

      {activePass ? (
        <LinearGradient
          colors={activePass.status === 'Approved & Active' ? ['#3B9FE0', '#1D74B8'] : ['#94A3B8', '#64748B']}
          style={styles.passCard}
        >
          <View style={styles.passTopRow}>
            <View style={styles.badgeActive}>
              <Ionicons
                name={activePass.status === 'Approved & Active' ? 'checkmark-circle' : 'time'}
                size={14}
                color={activePass.status === 'Approved & Active' ? '#16A34A' : '#D97706'}
              />
              <Text style={styles.badgeText}>{activePass.status}</Text>
            </View>
            <Text style={styles.passIdText}>{activePass.id}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.passDetailsGrid}>
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>Vehicle Number</Text>
              <Text style={styles.gridValue}>{linkedCar?.plate_number}</Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>Start Date</Text>
              <Text style={styles.gridValue}>{activePass.valid_from}</Text>
            </View>
          </View>

          <View style={styles.validityRow}>
            <Ionicons name="time-outline" size={16} color="#E8F6FF" />
            <Text style={styles.validityText}>
              {passController.remainingTime(activePass.valid_until)} • until {activePass.valid_until}
            </Text>
          </View>
        </LinearGradient>
      ) : (
        <View style={styles.infoBox}>
          <Text style={styles.sectionTitle}>No pass on file</Text>
          <Text style={{ color: '#64748B' }}>Apply below. Staff will approve it from the Approvals tab.</Text>
        </View>
      )}

      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Vehicle & Account Details</Text>
        <View style={styles.infoBox}>
          <View style={styles.infoRow}>
            <Ionicons name="car-sport" size={20} color="#64748B" />
            <Text style={styles.infoLabel}>Vehicle Model:</Text>
            <Text style={styles.infoVal}>
              {linkedCar ? `${linkedCar.car_model}${linkedCar.color ? ` (${linkedCar.color})` : ''}` : 'No vehicle registered'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="person" size={20} color="#64748B" />
            <Text style={styles.infoLabel}>Student ID:</Text>
            <Text style={styles.infoVal}>{studentId || '—'}</Text>
          </View>
        </View>
      </View>

      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Apply / Renew Pass</Text>
        <Text style={{ color: '#64748B', marginBottom: 10 }}>Choose a pass type and a registered plate.</Text>
        <View style={styles.chipRow}>
          {PASS_TYPES.map((type) => (
            <TouchableOpacity
              key={type}
              style={[styles.chip, selectedType === type && styles.chipActive]}
              onPress={() => setSelectedType(type)}
            >
              <Text style={[styles.chipText, selectedType === type && styles.chipTextActive]}>{type}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.chipRow}>
          {cars.map((car) => (
            <TouchableOpacity
              key={car.id}
              style={[styles.chip, selectedPlate === car.plate_number && styles.chipActive]}
              onPress={() => setSelectedPlate(car.plate_number)}
            >
              <Text style={[styles.chipText, selectedPlate === car.plate_number && styles.chipTextActive]}>
                {car.plate_number}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {selectedType === 'Semester' && (
          <View style={{ gap: 8, marginBottom: 12 }}>
            <TextInput
              value={semesterFrom}
              onChangeText={setSemesterFrom}
              placeholder="Start date YYYY-MM-DD"
              autoCapitalize="none"
              style={styles.dateInput}
            />
            <TextInput
              value={semesterUntil}
              onChangeText={setSemesterUntil}
              placeholder="End date YYYY-MM-DD"
              autoCapitalize="none"
              style={styles.dateInput}
            />
            <Text style={{ color: '#1E293B', fontWeight: '600' }}>
              {semesterQuote(semesterFrom, semesterUntil)}
            </Text>
          </View>
        )}
        <TouchableOpacity style={styles.renewButton} onPress={handleApply} disabled={applying}>
          <Ionicons name="send" size={18} color="#FFFFFF" />
          <Text style={styles.renewButtonText}>{applying ? 'Submitting...' : 'Submit Pass Application'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Application History</Text>
        {passes.length === 0 ? (
          <Text style={{ color: '#64748B' }}>No applications yet.</Text>
        ) : (
          passes.map((item) => (
            <View key={item.id} style={styles.historyCard}>
              <View style={styles.historyLeft}>
                <View style={[styles.historyIconBox, { backgroundColor: item.status === 'Approved & Active' ? '#DCFCE7' : '#F1F5F9' }]}>
                  <Ionicons
                    name={item.status === 'Approved & Active' ? 'checkmark-done' : 'document-text'}
                    size={18}
                    color={item.status === 'Approved & Active' ? '#16A34A' : '#64748B'}
                  />
                </View>
                <View>
                  <Text style={styles.historyZone}>{item.pass_type}</Text>
                  <Text style={styles.historyDate}>{cars.find((car) => car.id === item.vehicle_id)?.plate_number || '—'} • {item.valid_from?.slice(0, 10)} – {item.valid_until?.slice(0, 10)}</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => {
                  Alert.alert('Remove application', 'Delete this pass record?', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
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
                <Text style={[styles.historyStatus, { color: item.status === 'Approved & Active' ? '#16A34A' : '#D97706' }]}>
                  {item.status} • Del
                </Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F9FD' },
  contentContainer: { padding: 20, paddingBottom: 120 },
  headerContainer: { marginBottom: 20 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1E293B' },
  headerSubtitle: { fontSize: 14, color: '#64748B', marginTop: 2 },
  passCard: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#2E8AD4',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  passTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeActive: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 4,
  },
  badgeText: { color: '#16A34A', fontSize: 12, fontWeight: '700' },
  passIdText: { color: '#E8F6FF', fontSize: 13, fontWeight: '600' },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 16 },
  passDetailsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  gridItem: { flex: 1 },
  gridLabel: { color: '#E8F6FF', fontSize: 12, marginBottom: 4 },
  gridValue: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  validityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.15)',
    padding: 10,
    borderRadius: 12,
  },
  validityText: { color: '#E8F6FF', fontSize: 13 },
  sectionContainer: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 12 },
  infoBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoLabel: { fontSize: 14, color: '#64748B', width: 110 },
  infoVal: { fontSize: 14, fontWeight: '600', color: '#1E293B', flex: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: '#2E8AD4', borderColor: '#2E8AD4' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#FFFFFF' },
  dateInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#1E293B',
  },
  renewButton: {
    flexDirection: 'row',
    backgroundColor: '#2E8AD4',
    paddingVertical: 14,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  renewButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  historyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  historyIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  historyZone: { fontSize: 14, fontWeight: '600', color: '#1E293B', marginBottom: 2 },
  historyDate: { fontSize: 12, color: '#64748B' },
  historyStatus: { fontSize: 13, fontWeight: '600' },
});
