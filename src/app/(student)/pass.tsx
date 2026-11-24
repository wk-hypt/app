import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DbPicker } from '../../component/DbPicker';
import { showToast } from '../../component/Toast';
import { ThemedDatePicker } from '../../component/ThemedDatePicker';
import { useAuth } from '../../context/AuthContext';
import { passController } from '../../controllers/passController';
import { ParkingPasses, PassType } from '../../models/parking_passes';
import { Vehicles } from '../../models/vehicles';
import { MONTHLY_PASS_FEE, semesterPassFee, YEARLY_PASS_FEE } from '../../rules/parkingFees';
import { studentTheme as theme } from '../../theme/palette';
import { useLayout } from '../../theme/useLayout';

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

function semesterQuote(from: string, until: string) {
  try {
    const fee = semesterPassFee(from.trim(), until.trim());
    return `RM ${fee.toFixed(2)} · RM 20 for every 30 days`;
  } catch {
    return 'Enter both dates. RM 20 for every 30 days.';
  }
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
      setPasses(data.passes);
      setCars(data.cars);
      setQuota(await passController.campusPassQuota());
      setSelectedPlate((current) => current || data.cars[0]?.plate_number || '');
    } catch (error: any) {
      showToast(error.message || 'Could not load passes.', 'error');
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
      showToast('Add a vehicle on Account before applying for a pass.', 'error');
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
      showToast('Pass submitted. It stays pending until staff approve it. The wallet is charged only then.');
      await load();
    } catch (error: any) {
      console.error(error);
      showToast(error.message || 'Application failed.', 'error');
      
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
      ? `Starts on approval · 365 days · RM ${YEARLY_PASS_FEE.toFixed(2)}`
      : `Starts on approval · 30 days · RM ${MONTHLY_PASS_FEE.toFixed(2)}`;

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
        {cars.length === 0 ? <Text style={styles.hint}>Add a vehicle from Account first.</Text> : null}
      </View>

      {selectedType === 'Semester' ? (
        <View style={[styles.card, layout.tablet && styles.datePair]}>
          <View style={layout.tablet ? styles.dateHalf : undefined}>
            <Text style={styles.fieldLabel}>Semester start</Text>
            <TouchableOpacity style={styles.dateField} onPress={() => { setDraft(parseDateKey(semesterFrom)); setPicking('from'); }}>
              <MaterialIcons name="calendar-today" color={theme.hero} size={18} />
              <Text style={[styles.dateText, !semesterFrom && styles.datePlaceholder]}>
                {semesterFrom ? parseDateKey(semesterFrom).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' }) : 'Choose start date'}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={layout.tablet ? styles.dateHalf : undefined}>
            <Text style={styles.fieldLabel}>Semester end</Text>
            <TouchableOpacity style={styles.dateField} onPress={() => { setDraft(parseDateKey(semesterUntil)); setPicking('until'); }}>
              <MaterialIcons name="calendar-today" color={theme.hero} size={18} />
              <Text style={[styles.dateText, !semesterUntil && styles.datePlaceholder]}>
                {semesterUntil ? parseDateKey(semesterUntil).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' }) : 'Choose end date'}
              </Text>
            </TouchableOpacity>
          </View>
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

      <Modal visible={picking !== null} transparent animationType="fade" onRequestClose={() => setPicking(null)}>
        <View style={[styles.backdrop, (layout.tablet || layout.landscape) && styles.backdropCenter]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPicking(null)} />
          <View style={[styles.sheet, (layout.tablet || layout.landscape) && styles.sheetWide]}>
            <Text style={styles.sectionTitle}>{picking === 'until' ? 'Semester end' : 'Semester start'}</Text>
            <View style={styles.calendar}>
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
            </View>
            <TouchableOpacity style={styles.primary} onPress={() => setPicking(null)}>
              <Text style={styles.primaryText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
            {item.status === 'Pending' || item.status === 'Approved & Active' ? (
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
                          showToast('Pass cancelled. It no longer counts toward the campus quota.');
                        } catch (error: any) {
                          showToast(error.message || 'Could not cancel the pass.', 'error');
                        }
                      },
                    },
                  ]);
                }}
              >
                <Text style={[styles.status, { color: item.status === 'Approved & Active' ? theme.success : '#D97706' }]}>{item.status}</Text>
              </TouchableOpacity>
            ) : (
              <Text style={[styles.status, { color: item.status === 'Cancelled' ? theme.muted : theme.danger }]}>{item.status}</Text>
            )}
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
  fieldLabel: { fontSize: 14, fontWeight: '700', color: theme.ink },
  datePair: { flexDirection: 'row', alignItems: 'flex-start' },
  dateHalf: { flex: 1, gap: 8 },
  dateField: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: theme.line, paddingHorizontal: 14, minHeight: 52 },
  dateText: { flex: 1, color: theme.hero, fontSize: 16, fontWeight: '700' },
  datePlaceholder: { color: theme.muted, fontWeight: '600' },
  backdrop: { flex: 1, backgroundColor: 'rgba(22, 50, 79, 0.45)', justifyContent: 'flex-end' },
  backdropCenter: { justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: 28 },
  sheetWide: { width: '100%', maxWidth: 520, alignSelf: 'center', borderRadius: 24 },
  calendar: { backgroundColor: '#FFFFFF', borderRadius: 18 },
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
