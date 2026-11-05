import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { passController } from '../../controllers/passController';
import { Pass, PassType } from '../../types/parking_passes';
import { Car } from '../../types/vehicles';

const PASS_TYPES: PassType[] = ['Monthly Pass', 'Semester Pass', 'Yearly Pass'];

export default function StudentPassScreen() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [passes, setPasses] = useState<Pass[]>([]);
  const [cars, setCars] = useState<Car[]>([]);
  const [activePass, setActivePass] = useState<Pass | null>(null);
  const [selectedType, setSelectedType] = useState<PassType>('Monthly Pass');
  const [selectedPlate, setSelectedPlate] = useState('');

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
      await passController.applyPass(studentId, selectedPlate, selectedType);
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
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  const linkedCar = cars.find((car) => car.plate_number === activePass?.plate_number) ?? cars[0];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      <View style={styles.headerContainer}>
        <Text style={styles.headerTitle}>Digital Parking Pass</Text>
        <Text style={styles.headerSubtitle}>Apply, renew, and track your campus parking permit</Text>
      </View>

      {activePass ? (
        <LinearGradient
          colors={activePass.status === 'Active' ? ['#2563EB', '#1D4ED8'] : ['#64748B', '#475569']}
          style={styles.passCard}
        >
          <View style={styles.passTopRow}>
            <View style={styles.badgeActive}>
              <Ionicons
                name={activePass.status === 'Active' ? 'checkmark-circle' : 'time'}
                size={14}
                color={activePass.status === 'Active' ? '#16A34A' : '#D97706'}
              />
              <Text style={styles.badgeText}>{activePass.status}</Text>
            </View>
            <Text style={styles.passIdText}>{activePass.id.slice(0, 8).toUpperCase()}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.passDetailsGrid}>
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>Vehicle Number</Text>
              <Text style={styles.gridValue}>{activePass.plate_number}</Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>Start Date</Text>
              <Text style={styles.gridValue}>{activePass.start_date}</Text>
            </View>
          </View>

          <View style={styles.validityRow}>
            <Ionicons name="time-outline" size={16} color="#93C5FD" />
            <Text style={styles.validityText}>
              {passController.remainingTime(activePass.end_date)} • until {activePass.end_date}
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
                <View style={[styles.historyIconBox, { backgroundColor: item.status === 'Active' ? '#DCFCE7' : '#F1F5F9' }]}>
                  <Ionicons
                    name={item.status === 'Active' ? 'checkmark-done' : 'document-text'}
                    size={18}
                    color={item.status === 'Active' ? '#16A34A' : '#64748B'}
                  />
                </View>
                <View>
                  <Text style={styles.historyZone}>{item.pass_type}</Text>
                  <Text style={styles.historyDate}>{item.plate_number} • {item.start_date} – {item.end_date}</Text>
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
                <Text style={[styles.historyStatus, { color: item.status === 'Active' ? '#16A34A' : '#D97706' }]}>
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
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  contentContainer: { padding: 20, paddingBottom: 100 },
  headerContainer: { marginBottom: 20 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1E293B' },
  headerSubtitle: { fontSize: 14, color: '#64748B', marginTop: 2 },
  passCard: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#2563EB',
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
  passIdText: { color: '#E0E7FF', fontSize: 13, fontWeight: '600' },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 16 },
  passDetailsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  gridItem: { flex: 1 },
  gridLabel: { color: '#93C5FD', fontSize: 12, marginBottom: 4 },
  gridValue: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  validityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.15)',
    padding: 10,
    borderRadius: 12,
  },
  validityText: { color: '#E0E7FF', fontSize: 13 },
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
  chipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#FFFFFF' },
  renewButton: {
    flexDirection: 'row',
    backgroundColor: '#2563EB',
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
