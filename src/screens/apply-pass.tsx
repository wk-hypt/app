import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DbPicker } from '../component/DbPicker';
import { ScreenHeader } from '../component/ScreenHeader';
import { ThemedDatePicker } from '../component/ThemedDatePicker';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { passController } from '../controllers/student/pass';
import { PassType } from '../models/parking_passes';
import { Vehicles } from '../models/vehicles';
import { MONTHLY_PASS_FEE, semesterPassFee, YEARLY_PASS_FEE } from '../rules/parkingFees';
import { studentTheme as theme } from '../theme/palette';
import { useLayout } from '../theme/useLayout';

const PASS_TYPES: PassType[] = ['Monthly', 'Yearly', 'Semester'];

function dateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function parseDateKey(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return startOfDay(new Date());
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export default function ApplyPassScreen() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [cars, setCars] = useState<Vehicles[]>([]);
  const [selectedType, setSelectedType] = useState<PassType>('Monthly');
  const [selectedPlate, setSelectedPlate] = useState('');
  const [semesterFrom, setSemesterFrom] = useState(() => dateKey(startOfDay(new Date())));
  const [semesterUntil, setSemesterUntil] = useState('');
  const [picking, setPicking] = useState<'from' | 'until' | null>(null);
  const [draft, setDraft] = useState<Date | null>(null);
  const [quota, setQuota] = useState({ used: 0, limit: 500 });
  const layout = useLayout();

  const load = useCallback(async () => {
    if (!studentId) {
      setLoading(false);
      return;
    }
    try {
      const data = await passController.getStudentPasses(studentId);
      if (data.passes.some((pass) => pass.status === 'Approved & Active')) {
        showToast('You already hold a pass.', 'error');
        router.setParams({ section: '', id: '' });
        return;
      }
      setCars(data.cars);
      setQuota(await passController.campusPassQuota());
      setSelectedPlate((current) => current || data.cars[0]?.plate_number || '');
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Could not load vehicles.', 'error');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const handleApply = async () => {
    if (!studentId || applying) return;
    if (!selectedPlate) {
      showToast('Add a vehicle first.', 'error');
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
      showToast('Submitted.');
      router.setParams({ section: '', id: '' });
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Application failed.', 'error');
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return <View style={styles.loader}><ActivityIndicator size="large" color={theme.hero} /></View>;
  }

  const validity = selectedType === 'Semester'
    ? (() => {
      try {
        return `RM ${semesterPassFee(semesterFrom.trim(), semesterUntil.trim()).toFixed(2)}`;
      } catch {
        return 'Total: 0.00';
      }
    })()
    : selectedType === 'Yearly'
      ? `RM ${YEARLY_PASS_FEE.toFixed(2)} · 365 days`
      : `RM ${MONTHLY_PASS_FEE.toFixed(2)} · 30 days`;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <ScreenHeader onBack={() => router.setParams({ section: '', id: '' })} title="Apply for a pass" subtitle={`Approved passes ${quota.used} / ${quota.limit}`} fallback="/pass" tint={theme.hero} />
      <Text style={styles.label}>Pass type</Text>
      <View style={styles.chips}>
        {PASS_TYPES.map((type) => {
          const on = selectedType === type;
          return (
            <Pressable key={type} style={({ pressed }) => [[styles.chip, on && styles.chipOn], pressed ? { opacity: 0.7 } : null]} onPress={() => setSelectedType(type)}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{type}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.label}>Vehicle plate</Text>
      <View style={styles.card}>
        {cars.length === 0 ? (
          <Pressable style={({ pressed }) => [styles.dateField, pressed ? { opacity: 0.7 } : null]} onPress={() => {
            Alert.alert('No vehicle', 'Add a vehicle?', [
              { text: 'No', style: 'cancel' },
              { text: 'Yes', onPress: () => router.navigate({ pathname: '/account', params: { section: 'vehicle' } }) },
            ]);
          }}>
            <Text style={styles.dateText}>No vehicle</Text>
          </Pressable>
        ) : (
          <DbPicker
            label="Registered vehicles"
            tint={theme.hero}
            ink={theme.ink}
            muted={theme.muted}
            field={theme.canvas}
            surface={theme.surface}
            value={selectedPlate}
            options={cars.map((car) => ({ value: car.plate_number, label: `${car.plate_number} · ${car.car_model}` }))}
            onChange={setSelectedPlate}
          />
        )}
      </View>
      {selectedType === 'Semester' ? (
        <View style={styles.card}>
          <Text style={styles.label}>Semester start</Text>
          <Pressable style={({ pressed }) => [styles.dateField, pressed ? { opacity: 0.7 } : null]} onPress={() => { setDraft(parseDateKey(semesterFrom)); setPicking('from'); }}>
            <MaterialIcons name="calendar-today" color={theme.hero} size={18} />
            <Text style={styles.dateText}>{semesterFrom || 'Choose start date'}</Text>
          </Pressable>
          <Text style={styles.label}>Semester end</Text>
          <Pressable style={({ pressed }) => [styles.dateField, pressed ? { opacity: 0.7 } : null]} onPress={() => { setDraft(parseDateKey(semesterUntil)); setPicking('until'); }}>
            <MaterialIcons name="calendar-today" color={theme.hero} size={18} />
            <Text style={styles.dateText}>{semesterUntil || 'Choose end date'}</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={styles.card}>
        <Text style={styles.validity}>{validity}</Text>
      </View>
      <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={handleApply} disabled={applying}>
        <Text style={styles.primaryText}>{applying ? 'Submitting...' : 'Submit application'}</Text>
      </Pressable>
      <Modal visible={picking !== null} transparent animationType="fade" onRequestClose={() => setPicking(null)}>
        <View style={[styles.backdrop, (layout.tablet || layout.landscape) && styles.backdropCenter]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPicking(null)} />
          <View style={[styles.sheet, (layout.tablet || layout.landscape) && styles.sheetWide]}>
            <Text style={styles.label}>{picking === 'until' ? 'Semester end' : 'Semester start'}</Text>
            {draft ? (
              <ThemedDatePicker
                mode="date"
                tint={theme.hero}
                value={draft}
                minimumDate={picking === 'until' && semesterFrom ? new Date(Math.max(parseDateKey(semesterFrom).getTime(), startOfDay(new Date()).getTime())) : startOfDay(new Date())}
                onChange={(date) => {
                  const day = startOfDay(date);
                  setDraft(day);
                  const key = dateKey(day);
                  if (picking === 'until') setSemesterUntil(key);
                  else {
                    setSemesterFrom(key);
                    if (semesterUntil && semesterUntil < key) setSemesterUntil(key);
                  }
                }}
              />
            ) : null}
            <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={() => setPicking(null)}>
              <Text style={styles.primaryText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.canvas },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.canvas },
  content: { padding: 20, paddingBottom: 150 },
  label: { fontSize: 14, fontWeight: '700', color: theme.ink, marginBottom: 8, marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: theme.soft },
  chipOn: { backgroundColor: theme.hero },
  chipText: { color: theme.ink, fontWeight: '700' },
  chipTextOn: { color: '#FFFFFF' },
  card: { backgroundColor: theme.surface, borderRadius: 18, padding: 14, marginBottom: 12, gap: 8 },
  hint: { color: theme.muted, fontSize: 12 },
  dateField: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: theme.line, paddingHorizontal: 14, minHeight: 52 },
  dateText: { flex: 1, color: theme.hero, fontSize: 16, fontWeight: '700' },
  validity: { fontSize: 16, fontWeight: '700', color: theme.ink },
  primary: { marginTop: 8, backgroundColor: theme.hero, borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  backdrop: { flex: 1, backgroundColor: 'rgba(22, 50, 79, 0.45)', justifyContent: 'flex-end' },
  backdropCenter: { justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: 28 },
  sheetWide: { width: '100%', maxWidth: 520, alignSelf: 'center', borderRadius: 24 },
});
